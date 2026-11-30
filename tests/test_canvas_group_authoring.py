"""Canvas group edits preserve execution meaning and support exact history."""
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from ruletrade.hashing import strategy_hash
from ruletrade.strategy.common import GroupDefinition
from ruletrade.strategy.v2.authoring import (
    AddProgramGroup,
    ApplyV2AuthoringRequest,
    CommitSingleAssetIntent,
    ProgramStrategyTemplateRequest,
    RemoveProgramGroup,
    SetProgramDefinitions,
    UpdateProgramGroup,
    V2AuthoringError,
    apply_v2_authoring,
    create_program_strategy_template,
)


def apply(strategy, operation, source_hash=None):
    return apply_v2_authoring(ApplyV2AuthoringRequest(
        strategy=strategy,
        expected_source_hash=source_hash or strategy_hash(strategy),
        operation=operation,
    )).strategy


def blank():
    return create_program_strategy_template(ProgramStrategyTemplateRequest(name="Canvas groups"))


def add(strategy, group_id="candidates", asset_set_id="candidate-assets"):
    return apply(strategy, AddProgramGroup(
        kind="add_program_group", group_id=group_id, asset_set_id=asset_set_id,
        name="Candidates", assets=("QQQ", "IEF"),
    ))


class TestCanvasGroupAuthoring(unittest.TestCase):
    def test_create_and_atomic_edit_preserve_program_and_axis(self):
        initial = blank()
        created = add(initial)
        assert created.program == initial.program
        assert created.definitions.asset_axis == initial.definitions.asset_axis
        updated = apply(created, UpdateProgramGroup(
            kind="update_program_group", group_id="candidates", name="New name", assets=("spy", "TLT"),
        ))
        assert updated.definitions.groups[0].name == "New name"
        assert updated.definitions.groups[0].id == "candidates"
        assert updated.definitions.asset_sets[-1].assets == ["SPY", "TLT"]
        assert updated.program == initial.program
        assert created.definitions.asset_sets[-1].assets == ["QQQ", "IEF"]


    def test_shared_asset_list_is_isolated_and_history_restores_exact_definitions(self):
        original = add(blank())
        definitions = original.definitions.model_copy(update={"groups": original.definitions.groups + (
            GroupDefinition(id="other", name="Other", asset_set_ref="candidate-assets"),
        )})
        original = original.model_copy(update={"definitions": definitions})
        renamed = apply(original, UpdateProgramGroup(
            kind="update_program_group", group_id="candidates", name="Renamed", assets=("QQQ", "IEF"),
        ))
        assert renamed.definitions.groups[0].asset_set_ref == "candidate-assets"
        assert len(renamed.definitions.asset_sets) == len(original.definitions.asset_sets)
        updated = apply(original, UpdateProgramGroup(
            kind="update_program_group", group_id="candidates", name="Renamed", assets=("SPY",),
        ))
        assert updated.definitions.groups[0].asset_set_ref != "candidate-assets"
        assert updated.definitions.groups[1].asset_set_ref == "candidate-assets"
        assert next(item for item in updated.definitions.asset_sets if item.id == "candidate-assets").assets == ["QQQ", "IEF"]
        undone = apply(updated, SetProgramDefinitions(kind="set_program_definitions", definitions=original.definitions))
        assert undone == original
        redone = apply(undone, SetProgramDefinitions(kind="set_program_definitions", definitions=updated.definitions))
        assert redone == updated


    def test_empty_group_delete_and_creation_history(self):
        original = blank()
        created = add(original)
        emptied = apply(created, UpdateProgramGroup(
            kind="update_program_group", group_id="candidates", name="Empty", assets=(),
        ))
        assert emptied.definitions.asset_sets[-1].assets == []
        deleted = apply(emptied, RemoveProgramGroup(kind="remove_program_group", group_id="candidates"))
        assert deleted.definitions.groups == ()
        restored = apply(deleted, SetProgramDefinitions(kind="set_program_definitions", definitions=created.definitions))
        assert restored == created


    def test_invalid_update_leaves_original_unchanged(self):
        original = add(blank())
        for assets in [("QQQ", "QQQ"), ("qqq", "QQQ")]:
            with self.assertRaises(V2AuthoringError):
                apply(original, UpdateProgramGroup(kind="update_program_group", group_id="candidates", name="Bad", assets=assets))
            assert original.definitions.groups[0].name == "Candidates"


    def test_missing_group_and_stale_source_are_rejected(self):
        original = blank()
        operation = UpdateProgramGroup(kind="update_program_group", group_id="missing", name="Missing", assets=())
        with self.assertRaises(V2AuthoringError):
            apply(original, operation)
        with self.assertRaises(V2AuthoringError):
            apply(original, operation, source_hash="stale")


    def test_editing_invested_group_does_not_replace_timing_or_allocation(self):
        original = apply(blank(), CommitSingleAssetIntent(
            kind="commit_single_asset_intent", investment_id="invested", investment_name="Investment",
            asset_set_id="invested-assets", asset="QQQ", timeframe="monthly", timing_meaning="rebalance",
        ))
        updated = apply(original, UpdateProgramGroup(
            kind="update_program_group", group_id="invested", name="Two assets", assets=("QQQ", "IEF"),
        ))
        assert updated.program == original.program
        assert updated.operator_lock == original.operator_lock
        assert updated.definitions.groups[0].id == original.definitions.groups[0].id

    def test_history_snapshot_cannot_remove_a_referenced_group(self):
        from ruletrade.strategy.v2.models import AllocationStatementV2
        original = add(blank())
        allocation = AllocationStatementV2.model_validate({
            "semantic_id": "group-investment", "method": "equal", "clock_id": "daily-close",
            "legs": [{"semantic_id": "leg", "target": {
                "semantic_id": "target", "kind": "group", "ref": "candidates",
            }}],
        })
        original = original.model_copy(update={"program": original.program.model_copy(update={"statements": (allocation,)})})
        with self.assertRaises(V2AuthoringError):
            apply(original, SetProgramDefinitions(kind="set_program_definitions", definitions=blank().definitions))

    def test_save_reopen_and_stale_revision(self):
        from ruletrade.persistence.sqlite_strategies import SQLiteStrategyRepository
        from ruletrade.strategies.service import StrategyService
        from ruletrade.strategies.errors import StaleRevisionError
        with TemporaryDirectory() as directory:
            path = Path(directory) / "canvas.sqlite3"
            service = StrategyService(SQLiteStrategyRepository(path))
            original = add(blank())
            detail = service.create_strategy("Canvas groups", original)
            updated = apply(original, UpdateProgramGroup(
                kind="update_program_group", group_id="candidates", name="Saved edit", assets=("SPY", "IEF"),
            ))
            saved = service.save_revision(detail.strategy.id, detail.current_revision.id, updated)
            reopened = StrategyService(SQLiteStrategyRepository(path)).get_strategy(detail.strategy.id)
            assert reopened.current_revision.canonical_strategy == updated
            assert reopened.current_revision.source_hash == strategy_hash(updated)
            assert reopened.current_revision.id == saved.revision.id
            with self.assertRaises(StaleRevisionError):
                service.save_revision(detail.strategy.id, detail.current_revision.id, original)
            assert service.get_revision(detail.strategy.id, detail.current_revision.id).canonical_strategy == original


if __name__ == "__main__":
    unittest.main()
