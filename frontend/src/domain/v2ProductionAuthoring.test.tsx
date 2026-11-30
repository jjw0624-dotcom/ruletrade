import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { V2StrategyEditor, V2TestResultPanel } from "../components/V2StrategyEditor";
import { CreationPicker } from "../components/CreationPicker";
import { v2AuthoringApi } from "../v2AuthoringApi";
import type { CanonicalStrategyV2, DailyValueNode, ProgramStatementV2 } from "./canonicalV2";
import { describeConditionV2, describeDailyValue } from "./v2Semantics";
import type { StrategyDetailV2 } from "../strategyApi";
import { compileControlDraft, programAllocationToolDescription, programFlowGeometry, programFlowManifest, projectProgramFlowCanvas, projectProgramProductFlow, projectProgramProductFlowGraph, projectProgramProductStructure, SemanticProgramBuilderAdapter } from "../components/SemanticProgramBuilderAdapter";
import { V2ConditionComposer } from "../components/V2SemanticComposer";
import { adaptV1ProductOperation, adaptV2ProductOperation, type BuilderProductOperation } from "./builderProductOperations";
import { productBlockLabel } from "../components/ProductBlockyProjection";
import { SemanticProgramToolbox, type ProductAddAction } from "../components/WorkspaceLeftPanel";
import { projectConceptualFlow } from "./conceptualFlow";
import { fallbackBootstrap } from "../test/fixture";
import { projectProductionFlowCanvas } from "../views/FlowView";
import { programBlockConnectionManifest, projectProgramBlocky, projectProgramCapitalFlow, projectProgramRules, projectProgramSummary } from "./programProjections";
import type { BacktestRunRecord } from "../backtestRunApi";

const close: DailyValueNode = {
  semantic_id: "candidate-close", kind: "observe", operands: [],
  subject_kind: "candidate", binding_id: "candidate", subject_id: null,
  field: "close", basis: "adjusted", skip: 0,
  missing_policy: "require_all", minimum_count: 1, minimum_fraction: 1,
};

const candidateReturn: DailyValueNode = {
  semantic_id: "candidate-return", kind: "trailing_return", operands: [close],
  observations: 126, skip: 0, missing_policy: "require_all",
  minimum_count: 1, minimum_fraction: 1,
};

const strategy: CanonicalStrategyV2 = {
  api_version: "ruletrade.dev/strategy/v2",
  semantic_profile: "profile-a/daily-compositional-core@1",
  metadata: { name: "Profile A selection", description: "", tags: [] },
  definitions: {
    asset_sets: [{ id: "growth_assets", assets: ["QQQ", "VGT", "SOXX"] }],
    groups: [{ id: "growth", name: "Growth", asset_set_ref: "growth_assets", description: "" }],
    asset_axis: { name: "asset", domain_id: "growth", coordinate_policy: "member_identity" },
  },
  operator_lock: { compare: "1", "daily.trailing_return": "1" },
  selection: {
    semantic_id: "selection",
    universe_id: "growth",
    binding: { id: "candidate", domain_id: "growth" },
    eligibility: {
      kind: "all", semantic_id: "all", children: [{
        kind: "comparison", semantic_id: "positive", operator: "gt",
        left: candidateReturn,
        right: {
          semantic_id: "zero", kind: "literal", operands: [], quantity: "return",
          unit: "ratio", refinement: "trailing_return:adjusted_close", value: 0,
          skip: 0, missing_policy: "require_all", minimum_count: 1, minimum_fraction: 1,
        },
      }],
    },
    ranking: candidateReturn,
    direction: "descending",
    count: 2,
    shortage_policy: "require_full",
    fallback_asset: "TLT",
  },
  predicate: null,
};

const detail: StrategyDetailV2 = {
  strategy: {
    id: "strategy-v2", name: "Profile A selection",
    created_at: "2026-10-07T00:00:00Z", updated_at: "2026-10-07T00:00:00Z",
    current_revision_id: "revision-v2", archived_at: null,
  },
  current_revision: {
    id: "revision-v2", strategy_id: "strategy-v2", parent_revision_id: null,
    canonical_strategy: strategy, source_hash: "sha256:v2",
    schema_version: "ruletrade.dev/strategy/v2", created_at: "2026-10-07T00:00:00Z",
  },
};

describe("mounted v2 production editor", () => {
  it("presents Docker unavailability as runtime diagnostics, not a semantic error", () => {
    const markup = renderToStaticMarkup(<V2TestResultPanel state={{ status: "failure", message: "The testing runtime is unavailable. Try again when Docker is running.", technicalDetail: "Docker daemon is unavailable." }} />);
    expect(markup).toContain("Test unavailable");
    expect(markup).toContain("testing runtime is unavailable");
    expect(markup).toContain("Technical diagnostics");
    expect(markup).toContain("Docker daemon is unavailable");
    expect(markup).not.toContain("semantic invalid");
  });
  it("renders a persisted V2 Run with revision and execution provenance", () => {
    const run = {
      id: "run-v2", revision_id: "revision-v2", status: "succeeded",
      result: { initial_value: "100000", final_value: "112500", total_return: "0.125", total_orders: 4, total_fees: "2", equity_curve: [] },
      error: null, provenance: { source_hash: "sha256:v2", strategy_schema_version: "ruletrade.dev/strategy/v2", application_version: "0.1.0", build_commit: null, backend_id: "lean", engine_image: "lean:test", dataset_id: "filter-synthetic", dataset_version: "v1" },
      run_config: { start_date: "2024-01-01", end_date: "2024-02-29", initial_cash: "100000", dataset_id: "filter-synthetic" },
      timings: { source_load_ms: 1, validation_ms: 1, compiler_ms: 1, codegen_ms: 1, csharp_compile_ms: 1, lean_execution_ms: 1, result_load_ms: 1, normalization_ms: 1, total_ms: 8 },
      created_at: "2026-10-07T00:00:00Z", started_at: "2026-10-07T00:00:01Z", completed_at: "2026-10-07T00:00:08Z",
    } as BacktestRunRecord;
    const markup = renderToStaticMarkup(<V2TestResultPanel state={{ status: "success", result: run }} onOpenRun={() => undefined} />);
    expect(markup).toContain("Saved Run");
    expect(markup).toContain("revision-v2");
    expect(markup).toContain("Execution provenance");
    expect(markup).toContain("sha256:v2");
    expect(markup).toContain("Open result and decision evidence");
  });
  it("offers tested Rules first and isolates the unfinished blank Builder as a Lab", () => {
    const markup = renderToStaticMarkup(<CreationPicker onChoose={() => undefined} onCatalog={() => undefined} onProgram={() => undefined} onClose={() => undefined} />);
    expect(markup).toContain("Choose a strategy rule");
    expect(markup).toContain("continue directly to testing and research");
    expect(markup).toContain("Builder Lab");
    expect(markup).toContain("Experimental blank Builder");
    expect(markup).not.toContain("Blank Program");
    expect(markup).not.toContain("typed Values, Conditions, Events, State, Selection, and Allocation");
  });

  it("requests a backend-authoritative Program template instead of synthesizing Selection", async () => {
    let body = "";
    const fetcher = (async (_url: string | URL | Request, init?: RequestInit) => {
      body = String(init?.body ?? "");
      return new Response(JSON.stringify({ ...strategy, selection: null, program: { semantic_id: "program", clocks: [], initial_state: {}, statements: [] } }), { status: 200, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;
    const created = await v2AuthoringApi.programTemplate("New Program", ["SPY", "TLT"], fetcher);
    expect(JSON.parse(body)).toEqual({ name: "New Program", assets: ["SPY", "TLT"] });
    expect(created.selection).toBeNull();
    expect(created.program?.semantic_id).toBe("program");
  });

  it("requests a semantically empty Blank template without an implicit asset", async () => {
    let body = "";
    const fetcher = (async (_url: string | URL | Request, init?: RequestInit) => {
      body = String(init?.body ?? "");
      return new Response(JSON.stringify({ ...strategy, definitions: { ...strategy.definitions, asset_sets: [{ id: "initial-assets", assets: [] }], groups: [] }, selection: null, program: { semantic_id: "program", clocks: [], initial_state: {}, statements: [] } }), { status: 200, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;
    await v2AuthoringApi.programTemplate("Blank", undefined, fetcher);
    expect(JSON.parse(body)).toEqual({ name: "Blank", assets: [] });
    expect(body).not.toContain("SPY");
  });
  it("keeps the compatibility Selection Inspector explicitly closable", () => {
    const markup = renderToStaticMarkup(<V2StrategyEditor persisted={detail} onHome={() => undefined} />);
    expect(markup).toContain('aria-label="Semantic Inspector"');
    expect(markup).toContain('aria-label="Close Inspector"');
    expect(markup).toContain("Choose 2 assets");
    expect(markup).toContain("126-observation return");
  });

  it("uses the shared semantic formatter for Value and nested Condition summaries", () => {
    expect(describeDailyValue(candidateReturn)).toContain("126-observation return");
    expect(describeConditionV2(strategy.selection!.eligibility!)).toBe("ALL · 1 conditions");
    const conditionEditor = renderToStaticMarkup(<V2ConditionComposer condition={strategy.selection!.eligibility!} strategy={strategy} role="eligibility" onChange={() => undefined} />);
    expect(conditionEditor).toContain("ANY");
    expect(conditionEditor).toContain("N-of-M");
  });

  it("opens Program-native revisions without assuming a compatibility Selection", () => {
    const programStrategy: CanonicalStrategyV2 = {
      ...strategy,
      selection: null,
      program: {
        semantic_id: "program",
        clocks: [{
          id: "daily-close",
          timeframe: "daily",
          boundary: "close",
          timezone: "UTC",
          completed_only: true,
        }],
        initial_state: {},
        formalizations: [{ source_phrase: "positive momentum", status: "formalized", semantic_ids: ["program-selection"], interpretation: "Rank the configured candidates by 126-observation return." }],
        statements: [{
          kind: "select", semantic_id: "program-selection", output_id: "selected-growth", clock_id: "daily-close",
          selection: { ...strategy.selection!, semantic_id: "program-selection-definition" },
        }, {
          kind: "allocate", semantic_id: "allocate", method: "equal", clock_id: "daily-close",
          legs: [{ semantic_id: "retain-leg", target: { semantic_id: "retain-target", kind: "retain", ref: null }, weight: null }],
          minimum_weight: null, maximum_weight: null, cash_remainder_asset: null,
        }],
      },
    };
    const markup = renderToStaticMarkup(<V2StrategyEditor
      persisted={{
        ...detail,
        current_revision: {
          ...detail.current_revision,
          canonical_strategy: programStrategy,
        },
      }}
      onHome={() => undefined}
    />);
    expect(markup).not.toContain("builder-adapter");
    expect(markup).toContain('data-production-builder-shell="true"');
    expect(markup).toContain('data-builder-generation="canvas-v1"');
    expect(markup).toContain("Choose 2 assets");
    expect(markup).toContain("Group · 3 assets");
    expect(markup).toContain("QQQ, VGT, SOXX");
    expect(markup).toContain("Single asset");
    expect(markup).toContain("Asset + timing");
    expect(markup).not.toContain('aria-label="Semantic Inspector"');
    expect(markup).not.toContain("Event semantics");
    expect(markup).not.toContain("State semantics");
    expect(markup).not.toContain("program-selection-definition");
    expect(markup).not.toContain("initial-retain-allocation");
    expect(markup).not.toContain("ANY and nested conditions remain unavailable");
    expect(markup).not.toContain("Generalized Program authoring is intentionally deferred");
  });

  it("projects Group and Subgroup without fabricating a capital route", () => {
    const programStrategy: CanonicalStrategyV2 = {
      ...strategy,
      selection: null,
      program: {
        semantic_id: "program",
        clocks: [{ id: "daily-close", timeframe: "daily", boundary: "close", timezone: "UTC", completed_only: true }],
        initial_state: {}, formalizations: [],
        statements: [{ kind: "select", semantic_id: "program-selection", output_id: "selected", clock_id: "daily-close", selection: strategy.selection! }],
      },
    };
    const structure = projectProgramProductStructure(programStrategy);
    expect(structure.label).toBe("Portfolio");
    expect(structure.children[0]).toMatchObject({ concept: "group", label: "Group · Growth" });
    expect(structure.children[0]?.children.map((item) => item.label)).toEqual(["Assets", "Subgroup · Selected"]);
    expect(structure.children[0]?.children[1]?.children.map((item) => item.label)).toEqual(["Qualification", "Shortage fallback"]);
    expect(JSON.stringify(structure)).not.toContain("semantic_id");
    expect(projectProgramProductFlow(programStrategy).map((item) => item.label)).toEqual(["Portfolio"]);
    const graph = projectProgramProductFlowGraph(programStrategy);
    expect(graph.edges).toEqual([]);
    expect(programFlowGeometry(projectProgramFlowCanvas(graph))).toEqual({ nodeCount: 1, edgeCount: 0, finitePositions: true });
    const markup = renderToStaticMarkup(<SemanticProgramBuilderAdapter canonical={programStrategy} dirty={false} status="saved" message="Saved" onHome={() => undefined} apply={() => undefined} save={() => undefined} undo={() => undefined} redo={() => undefined} canUndo={false} canRedo={false} working={() => undefined} run={() => undefined} executionCapability={null} initialView="flow" />);
    expect(markup).toContain("No capital route has been defined yet");
    expect(markup).toContain('data-flow-canvas-mounted="true"');
    expect(markup).toContain('data-flow-projected-node-count="1"');
    expect(markup).toContain('data-flow-supplied-node-count="1"');
    expect(markup).toContain('data-flow-finite-positions="true"');
    expect(markup).toContain('data-flow-fit-view="true"');
    expect(markup).toContain("data-flow-reactflow-boundary");
    expect(markup).not.toContain("program-selection-&gt;selected:program-selection");
  });

  it("keeps fallback membership out of Flow until an Investment consumes the Subgroup", () => {
    const withFallback = { ...strategy, selection: null, program: {
      semantic_id: "program", clocks: [{ id: "daily-close", timeframe: "monthly" as const, boundary: "close" as const, timezone: "UTC", completed_only: true as const }], initial_state: {}, formalizations: [],
      statements: [{ kind: "select" as const, semantic_id: "selection-bil", output_id: "selected-bil", clock_id: "daily-close", selection: { ...strategy.selection!, fallback_asset: "BIL" } }],
    } } satisfies CanonicalStrategyV2;
    const fallbackGraph = projectProgramProductFlowGraph(withFallback);
    expect(fallbackGraph.nodes.map((node) => node.label)).toEqual(["Portfolio"]);
    expect(programFlowManifest(fallbackGraph)).not.toContain("BIL");

    const withoutFallback = { ...withFallback, program: { ...withFallback.program!, statements: [{ ...withFallback.program!.statements[0]!, selection: { ...strategy.selection!, fallback_asset: null } }] } } satisfies CanonicalStrategyV2;
    const concise = projectProgramProductFlowGraph(withoutFallback);
    expect(concise.nodes.map((node) => node.label)).not.toContain("Selected assets");
    expect(concise.nodes.some((node) => node.id.startsWith("fallback:"))).toBe(false);
    expect(concise.edges).toEqual([]);
  });

  it("does not claim historical capital routing for an uninvested V2 Subgroup", () => {
    const v1 = projectProductionFlowCanvas(projectConceptualFlow(fallbackBootstrap.strategy, fallbackBootstrap.registry));
    const v1Routes = v1.edges.map((edge) => `${edge.source}->${edge.target}`);
    expect(v1Routes).toEqual(expect.arrayContaining([
      "selection:fallback->selected-target:fallback",
      "selection:fallback->fallback:fallback",
      "selected-target:fallback->action:portfolio",
      "fallback:fallback->action:portfolio",
    ]));

    const v2Strategy = { ...strategy, selection: null, program: {
      semantic_id: "program", clocks: [{ id: "daily-close", timeframe: "monthly" as const, boundary: "close" as const, timezone: "UTC", completed_only: true as const }], initial_state: {}, formalizations: [],
      statements: [{ kind: "select" as const, semantic_id: "program-selection", output_id: "selected-growth", clock_id: "daily-close", selection: strategy.selection! }],
    } } satisfies CanonicalStrategyV2;
    const v2 = projectProgramProductFlowGraph(v2Strategy);
    const v2Routes = v2.edges.map((edge) => `${edge.source}->${edge.target}`);
    expect(v2.nodes.map((node) => node.label)).toEqual(["Portfolio"]);
    expect(v2Routes).toEqual([]);
  });

  it("treats the valid retain bootstrap as a user-facing empty Builder", () => {
    const blank = {
      ...strategy,
      definitions: { ...strategy.definitions, groups: [], asset_axis: { ...strategy.definitions.asset_axis, domain_id: "growth_assets" } },
      selection: null,
      program: {
        semantic_id: "program",
        clocks: [{ id: "daily-close", timeframe: "daily", boundary: "close", timezone: "UTC", completed_only: true }],
        initial_state: {},
        formalizations: [],
        statements: [{
          kind: "allocate" as const,
          semantic_id: "initial-retain-allocation",
          method: "equal" as const,
          clock_id: "daily-close",
          legs: [{ semantic_id: "initial-retain-leg", target: { semantic_id: "initial-retain-target", kind: "retain" as const, ref: null }, weight: null }],
          minimum_weight: null,
          maximum_weight: null,
          cash_remainder_asset: null,
        }],
      },
    } satisfies CanonicalStrategyV2;
    const markup = renderToStaticMarkup(<V2StrategyEditor persisted={{ ...detail, current_revision: { ...detail.current_revision, canonical_strategy: blank } }} onHome={() => undefined} />);
    expect(projectProgramBlocky(blank).some((item) => item.role === "trigger")).toBe(false);
    expect(markup).toContain("Portfolio");
    expect(markup).toContain('aria-label="Object library"');
    expect(markup).toContain('aria-label="Strategy canvas"');
    expect(markup).toContain('aria-label="Inspector"');
    expect(markup).not.toContain("Start building your strategy");
    expect(markup).not.toContain("initial-retain-allocation");
    expect(markup).not.toContain("Allocate equally");
    expect(markup).not.toContain("Move up");
    expect(markup).not.toContain("Move down");
    expect(markup).not.toContain('aria-label="Availability status"');
    expect(markup).not.toContain("production Program lowering");
    expect(markup).not.toContain("exactly one Selection");
    expect(markup).not.toContain('class="builder-messages"');

    const capability = {
      authoring_state: "empty" as const, semantic_state: "valid" as const,
      execution_state: "incomplete" as const, provider_state: "not_checked" as const,
      runtime_state: "not_checked" as const,
      product_message: "Add an investment and choose assets before testing.",
      technical_detail: "production Program lowering currently requires exactly one Selection",
      authorable: true, reference_valid: true, backend_lowerable: false,
      production_executable: false, required_symbols: [],
      reason: "Add an investment and choose assets before testing.",
    };
    const expected = {
      overview: "A portfolio ready for its first investment.",
      guided: "One investment",
      flow: "No capital route has been defined yet.",
      blocky: "Portfolio",
      rules: "No strategy logic has been added yet.",
    } as const;
    for (const [view, copy] of Object.entries(expected)) {
      const representation = renderToStaticMarkup(<SemanticProgramBuilderAdapter
        canonical={blank} dirty={false} status="saved" message="Saved"
        onHome={() => undefined} apply={() => undefined} save={() => undefined}
        undo={() => undefined} redo={() => undefined} canUndo={false} canRedo={false}
        working={() => undefined} run={() => undefined} executionCapability={capability}
        initialView={view as keyof typeof expected}
      />);
      expect(representation).toContain(copy);
      expect(representation).not.toContain("production Program lowering");
      expect(representation).not.toContain("exactly one Selection");
      expect(representation).not.toContain('class="builder-messages"');
    }
  });

  it("dispatches one stable product operation through both canonical adapters", () => {
    const assets: BuilderProductOperation = { kind: "setAssets", assets: ["QQQ", "VGT", "SOXX", "SCHG"] };
    expect(adaptV1ProductOperation(assets, { assetSetId: "growth-assets" })).toEqual([{
      kind: "update_asset_set", asset_set_id: "growth-assets", assets: assets.assets,
    }]);
    const programStrategy = { ...strategy, selection: null, program: {
      semantic_id: "program", clocks: [{ id: "daily-close", timeframe: "daily" as const, boundary: "close" as const, timezone: "UTC", completed_only: true as const }], initial_state: {}, formalizations: [],
      statements: [{ kind: "allocate" as const, semantic_id: "initial-retain-allocation", method: "equal" as const, clock_id: "daily-close", legs: [{ semantic_id: "leg", target: { semantic_id: "target", kind: "retain" as const, ref: null }, weight: null }], minimum_weight: null, maximum_weight: null, cash_remainder_asset: null }],
    } } satisfies CanonicalStrategyV2;
    expect(adaptV2ProductOperation(programStrategy, assets, { assetSetId: "growth_assets" })[0]).toEqual({
      kind: "set_program_asset_set", asset_set_id: "growth_assets", assets: assets.assets,
    });
    const rebalance: BuilderProductOperation = { kind: "setRebalance", cadence: "monthly" };
    expect(adaptV1ProductOperation(rebalance, { scheduleComponentId: "schedule" })[0]?.kind).toBe("update_schedule");
    expect(adaptV2ProductOperation(programStrategy, rebalance, { clockId: "daily-close" })[0]).toEqual({ kind: "set_program_schedule", clock_id: "daily-close", timeframe: "monthly" });
    expect(adaptV2ProductOperation(programStrategy, { kind: "setAllocation", method: "fixed", investments: [{ id: "growth", weight: .7 }, { id: "defensive", weight: .3 }] }, {})[0]).toEqual({ kind: "set_program_split", investments: [["growth", .7], ["defensive", .3]] });
    const selection: BuilderProductOperation = { kind: "setSelection", lookback: 126, direction: "highest", take: 2, shortage: "require_full", qualification: { lookback: 126, operator: "gt", threshold: 0 } };
    expect(adaptV2ProductOperation(programStrategy, selection, { investmentId: "growth", clockId: "daily-close" })[0]).toMatchObject({
      kind: "create_program_selection", investment_id: "growth", lookback: 126,
      count: 2, qualification_lookback: 126, qualification_operator: "gt",
    });
  });

  it("projects a Group without presenting it as an Investment", () => {
    const blankInvestment = { ...strategy, selection: null, program: {
      semantic_id: "program", clocks: [{ id: "daily-close", timeframe: "monthly" as const, boundary: "close" as const, timezone: "UTC", completed_only: true as const }], initial_state: {}, formalizations: [],
      statements: [{ kind: "allocate" as const, semantic_id: "initial-retain-allocation", method: "equal" as const, clock_id: "daily-close", legs: [{ semantic_id: "leg", target: { semantic_id: "target", kind: "retain" as const, ref: null }, weight: null }], minimum_weight: null, maximum_weight: null, cash_remainder_asset: null }],
    } } satisfies CanonicalStrategyV2;
    const structure = projectProgramProductStructure(blankInvestment);
    expect(structure.children[0]).toMatchObject({ concept: "group", label: "Group · Growth", children: [{ label: "Assets" }] });
    expect(structure.children[0]?.capital).toBeUndefined();
    expect(structure.children.map((item) => item.label)).toEqual(["Group · Growth"]);
    expect(projectProgramProductFlow(blankInvestment).map((item) => item.label)).toEqual(["Portfolio"]);
  });

  it("keeps Portfolio routing shares distinct from internal Selection allocation", () => {
    const splitStrategy = {
      ...strategy,
      selection: null,
      definitions: {
        ...strategy.definitions,
        asset_sets: [
          ...strategy.definitions.asset_sets,
          { id: "defensive-assets", assets: ["TLT", "IEF"] },
        ],
        groups: [
          strategy.definitions.groups[0]!,
          { id: "defensive", name: "Defensive", asset_set_ref: "defensive-assets", description: "" },
        ],
      },
      program: {
        semantic_id: "program", clocks: [{ id: "monthly-close", timeframe: "monthly" as const, boundary: "close" as const, timezone: "UTC", completed_only: true as const }], initial_state: {}, formalizations: [],
        statements: [
          { kind: "select" as const, semantic_id: "growth-selection", output_id: "selected-growth", clock_id: "monthly-close", selection: strategy.selection! },
          { kind: "allocate" as const, semantic_id: "growth-equal", method: "equal" as const, clock_id: "monthly-close", legs: [{ semantic_id: "growth-equal-leg", target: { semantic_id: "growth-equal-target", kind: "selection" as const, ref: "selected-growth" }, weight: null }], minimum_weight: null, maximum_weight: null, cash_remainder_asset: null },
          { kind: "allocate" as const, semantic_id: "portfolio-split", method: "fixed" as const, clock_id: "monthly-close", legs: [
            { semantic_id: "growth-leg", target: { semantic_id: "growth-target", kind: "group" as const, ref: "growth" }, weight: .5 },
            { semantic_id: "defensive-leg", target: { semantic_id: "defensive-target", kind: "group" as const, ref: "defensive" }, weight: .5 },
          ], minimum_weight: null, maximum_weight: null, cash_remainder_asset: null },
        ],
      },
    } satisfies CanonicalStrategyV2;
    const structure = projectProgramProductStructure(splitStrategy);
    const split = structure.children.find((item) => item.concept === "split")!;
    expect(split).toMatchObject({ label: "Split", detail: "50% / 50%" });
    expect(split.children.map((item) => [item.label, item.detail, item.capital?.portfolioShare])).toEqual([
      ["Investment · Growth", "50% of Portfolio · Equal within target", { value: .5, source: "v2_fixed_group_leg" }],
      ["Investment · Defensive", "50% of Portfolio · Equal within target", { value: .5, source: "v2_fixed_group_leg" }],
    ]);
    expect(split.children[0]?.capital?.selectedAssetAllocation).toEqual({ method: "equal", normalizedTotal: 1, sourceSemanticId: "portfolio-split" });
    expect(split.children[1]?.capital?.selectedAssetAllocation).toEqual({ method: "equal", normalizedTotal: 1, sourceSemanticId: "portfolio-split" });
    expect(projectProgramProductFlow(splitStrategy).filter((item) => item.role === "capital").some((item) => item.detail?.includes("50% of Portfolio"))).toBe(true);
    const splitFlow = projectProgramProductFlowGraph(splitStrategy);
    const splitEdges = splitFlow.edges.map((edge) => `${edge.source}->${edge.target}`);
    expect(splitEdges).toEqual(expect.arrayContaining([
      "split->investment:portfolio-split:growth-leg",
      "split->investment:portfolio-split:defensive-leg",
      "investment:portfolio-split:growth-leg->rebalance",
      "investment:portfolio-split:defensive-leg->rebalance",
    ]));
    expect(splitEdges.some((edge) => edge.includes("growth-selection"))).toBe(false);
    expect(productBlockLabel(split.children[0]!)).toBe("Investment · Growth · 50% of Portfolio · Equal within target");

    for (const initialView of ["overview", "flow", "rules"] as const) {
      const markup = renderToStaticMarkup(<SemanticProgramBuilderAdapter canonical={splitStrategy} dirty={false} status="saved" message="Saved" onHome={() => undefined} apply={() => undefined} save={() => undefined} undo={() => undefined} redo={() => undefined} canUndo={false} canRedo={false} working={() => undefined} run={() => undefined} executionCapability={null} initialView={initialView} />);
      expect(markup).toContain("50%");
      expect(markup).not.toContain("Growth<!-- --> · <!-- -->100%");
      expect(markup).not.toContain("Defensive<!-- --> · <!-- -->100%");
      if (initialView === "flow") {
        expect(markup).toContain("data-flow-reactflow-boundary");
        expect(markup).toContain("Investment · Growth");
      }
    }
    expect(programAllocationToolDescription(splitStrategy)).toBe("Selected assets are weighted equally within their Investment.");
    expect(programAllocationToolDescription(splitStrategy)).not.toBe("Equal allocation is configured.");
  });
});

describe("perspective-specific SemanticProgramV2 projections", () => {
  const programStrategy = (): CanonicalStrategyV2 => ({
    ...strategy,
    selection: null,
    program: {
      semantic_id: "program",
      clocks: [{ id: "daily-close", timeframe: "daily", boundary: "close", timezone: "UTC", completed_only: true }],
      initial_state: { regime: "waiting" }, formalizations: [],
      statements: [{ kind: "select", semantic_id: "program-selection", output_id: "selected-growth", clock_id: "daily-close", selection: strategy.selection! }, {
        kind: "allocate", semantic_id: "selected-allocation", method: "equal", clock_id: "daily-close",
        legs: [{ semantic_id: "selected-leg", target: { semantic_id: "selected-target", kind: "selection", ref: "selected-growth" }, weight: null }],
        minimum_weight: null, maximum_weight: null, cash_remainder_asset: null,
      }, {
        kind: "on_event", semantic_id: "risk-event-statement",
        event: { semantic_id: "risk-event", clock_id: "daily-close", trigger: "rising_edge", occurrence: "every", ordinal: null, condition: { kind: "state_equals", semantic_id: "risk-waiting", state_key: "regime", expected: "waiting" } },
        statements: [{ kind: "transition", semantic_id: "activate-statement", transition: { semantic_id: "activate", state_key: "regime", from_value: "waiting", to_value: "active", clock_id: "daily-close", when: { kind: "state_equals", semantic_id: "still-waiting", state_key: "regime", expected: "waiting" } } }],
      }],
    },
  });

  it("does not derive Blocky, Rules, or Summary from the Structure tree", () => {
    const value = programStrategy();
    const structure = projectProgramProductStructure(value);
    const blocky = projectProgramBlocky(value);
    const rules = projectProgramRules(value);
    const summary = projectProgramSummary(value);
    expect(structure.children[0]?.children.map((item) => item.label)).toContain("Assets");
    expect(blocky.map((item) => item.role)).toEqual(expect.arrayContaining(["context", "trigger", "selection", "condition", "value", "event", "state"]));
    expect(blocky.some((item) => item.label === "Assets")).toBe(false);
    expect(rules.some((item) => item.text.includes("On rising edge"))).toBe(true);
    expect(summary).toMatchObject({ title: "Profile A selection" });
    expect(summary.description).toContain("Choose 2");
    expect(summary.sections.map((section) => section.label)).toEqual(expect.arrayContaining(["Universe", "Timing", "Selection and conditions", "Capital allocation", "State and behavior"]));
    expect(summary.missingInputs).toEqual([]);
  });

  it.each(["overview", "guided", "rules", "code"] as const)("renders complete %s meaning without production lowering", (initialView) => {
    const latestRun = {
      id: "run-v2", revision_id: "revision-v2", status: "succeeded",
      result: { initial_value: "100000", final_value: "112500", total_return: "0.125", total_orders: 4, total_fees: "2", equity_curve: [] },
      error: null, provenance: { source_hash: "sha256:v2", strategy_schema_version: "ruletrade.dev/strategy/v2", application_version: "0.1.0", build_commit: null, backend_id: "lean", engine_image: "lean:test", dataset_id: "filter-synthetic", dataset_version: "v1" },
      run_config: { start_date: "2024-01-01", end_date: "2024-02-29", initial_cash: "100000", dataset_id: "filter-synthetic" },
      timings: { source_load_ms: 1, validation_ms: 1, compiler_ms: 1, codegen_ms: 1, csharp_compile_ms: 1, lean_execution_ms: 1, result_load_ms: 1, normalization_ms: 1, total_ms: 8 },
      created_at: "2026-10-07T00:00:00Z", started_at: "2026-10-07T00:00:01Z", completed_at: "2026-10-07T00:00:08Z",
    } satisfies BacktestRunRecord;
    const markup = renderToStaticMarkup(<SemanticProgramBuilderAdapter canonical={programStrategy()} dirty={false} status="saved" message="Saved" onHome={() => undefined} apply={() => undefined} save={() => undefined} undo={() => undefined} redo={() => undefined} canUndo={false} canRedo={false} working={() => undefined} run={() => undefined}
      executionCapability={{ authoring_state: "committed", semantic_state: "valid", execution_state: "executable", provider_state: "available", runtime_state: "available", product_message: "Ready to test.", technical_detail: null, authorable: true, reference_valid: true, backend_lowerable: true, production_executable: true, reason: null }}
      revisionContext={{ revisionId: "revision-v2", sourceHash: "sha256:v2", schemaVersion: "ruletrade.dev/strategy/v2", latestRun }} onOpenLatestRun={() => undefined} initialView={initialView} />);
    expect(markup).not.toContain("production Program lowering");
    if (initialView === "overview") {
      expect(markup).toContain("Selection and conditions");
      expect(markup).toContain("Latest saved test");
      expect(markup).toContain("12.50% total return");
      expect(markup).toContain("View saved result");
    }
    if (initialView === "guided") {
      expect(markup).toContain("Reusable Group");
      expect(markup).toContain("Completed-observation timing");
      expect(markup).toContain('data-semantic-address="risk-event-statement"');
    }
    if (initialView === "rules") expect(markup).toContain("Ready to test");
    if (initialView === "code") {
      expect(markup).toContain("revision-v2");
      expect(markup).toContain("sha256:v2");
      expect(markup).toContain("canonical_strategy");
      expect(markup).toContain("latest_run");
    }
  });

  it("projects explicit connected Blocky composition without duplicated trigger copy", () => {
    const blocky = projectProgramBlocky(programStrategy());
    expect(blocky.find((item) => item.role === "trigger")).toMatchObject({
      label: "Daily close",
      address: { focusId: "clock:daily-close", semanticId: "daily-close" },
    });
    expect(blocky.some((item) => item.label.includes("Every Every"))).toBe(false);
    expect(programBlockConnectionManifest(blocky)).toEqual(expect.arrayContaining([
      "clock:daily-close:NEXT->statement:program-selection",
      "statement:program-selection:ELIGIBILITY->condition:all",
      "statement:program-selection:RANKING->value:candidate-return",
      "statement:program-selection:FALLBACK->fallback:program-selection",
      "statement:program-selection:NEXT->statement:selected-allocation",
      "statement:selected-allocation:NEXT->statement:risk-event-statement",
      "statement:risk-event-statement:CONDITION->condition:risk-waiting",
      "statement:risk-event-statement:DO->statement:activate-statement",
    ]));
  });

  it("keeps DO, explicit OTHERWISE, omitted OTHERWISE, and selection fallback visibly distinct", () => {
    const allocation = (semanticId: string, asset: string): Extract<ProgramStatementV2, { kind: "allocate" }> => ({
      kind: "allocate", semantic_id: semanticId, method: "equal", clock_id: "daily-close",
      legs: [{ semantic_id: `${semanticId}-leg`, target: { semantic_id: `${semanticId}-target`, kind: "asset", ref: asset }, weight: null }],
      minimum_weight: null, maximum_weight: null, cash_remainder_asset: null,
    });
    const value = programStrategy();
    value.program!.statements.push({
      kind: "control", semantic_id: "explicit-control", clock_id: "daily-close",
      condition: { kind: "state_equals", semantic_id: "explicit-condition", state_key: "regime", expected: "active" },
      then_statements: [allocation("explicit-do", "QQQ")],
      otherwise_statements: [allocation("explicit-otherwise", "TLT")],
      unknown_policy: "otherwise",
    }, {
      kind: "control", semantic_id: "omitted-control", clock_id: "daily-close",
      condition: { kind: "state_equals", semantic_id: "omitted-condition", state_key: "regime", expected: "waiting" },
      then_statements: [allocation("omitted-do", "SPY")],
      otherwise_statements: [],
      unknown_policy: "retain",
    });
    const lines = projectProgramRules(value);
    expect(lines.find((line) => line.id === "rule:program-selection")?.text).toContain("if incomplete, use TLT");
    expect(lines.find((line) => line.id === "rule:explicit-control:then")?.text).toBe("DO:");
    expect(lines.find((line) => line.id === "rule:explicit-control:otherwise")?.text).toBe("OTHERWISE (when False or Unknown):");
    expect(lines.find((line) => line.id === "rule:omitted-control:otherwise-omitted")?.text).toBe("OTHERWISE omitted; when False or Unknown, retain current holdings.");
    expect(lines.find((line) => line.id === "rule:explicit-do")?.depth).toBe(2);
    expect(lines.find((line) => line.id === "rule:explicit-otherwise")?.depth).toBe(2);
  });

  it("compiles a connected unfinished IF through the same validated Program operation boundary", () => {
    const value = programStrategy();
    const operation = compileControlDraft(value, {
      kind: "control", semanticId: "risk-control", condition: {
        kind: "state_equals", semantic_id: "risk-is-active", state_key: "regime", expected: "active",
      },
    }, {
      "statement:program-selection": { childId: "statement:program-selection", parentId: "draft:risk-control", inputName: "THEN" },
    });
    expect(operation?.kind).toBe("set_semantic_program");
    if (operation?.kind !== "set_semantic_program") throw new Error("expected program operation");
    expect(operation.program.statements[0]).toMatchObject({
      kind: "control", semantic_id: "risk-control", then_statements: [{ semantic_id: "program-selection" }],
      otherwise_statements: [], unknown_policy: "retain",
    });
    expect(operation.program.statements.filter((item) => item.semantic_id === "program-selection")).toEqual([]);
  });

  it("keeps toolbox label, availability, and description as separate elements", () => {
    const tools: ProductAddAction[] = [
      { id: "investment", category: "Capital", label: "Investment", description: "A capital path backed by assets.", disabled: false, availability: "ready", onAdd: () => undefined },
      { id: "split", category: "Capital", label: "Split", description: "Split capital across two investments.", disabled: true, availability: "needs_context", onAdd: () => undefined },
    ];
    const markup = renderToStaticMarkup(<SemanticProgramToolbox tools={tools} categories={["Capital"]} />);
    expect(markup).toContain("<strong>Investment</strong>");
    expect(markup).toContain('<small aria-label="Availability status">Ready</small>');
    expect(markup).toContain('<p id="investment-description">A capital path backed by assets.</p>');
    expect(markup).toContain('draggable="true"');
    expect(markup).not.toContain("InvestmentReady");
    expect(markup).not.toContain("SplitSplit capital");
  });

  it("keeps Flow capital-first and omits Event/State internals", () => {
    const flow = projectProgramCapitalFlow(programStrategy());
    expect(flow.nodes.map((item) => item.label)).toEqual(["Portfolio", "Investment · Selected Growth", "Choose · Selected Growth", "Selected Growth", "TLT", "Rebalance"]);
    expect(flow.nodes.some((item) => item.label.includes("regime"))).toBe(false);
    expect(flow.edges.map((item) => `${item.source}->${item.target}`)).toEqual(expect.arrayContaining([
      "portfolio->investment:selected-allocation:selected-allocation",
      "investment:selected-allocation:selected-allocation->choose:program-selection:investment:selected-allocation:selected-allocation",
      "choose:program-selection:investment:selected-allocation:selected-allocation->selected:program-selection:investment:selected-allocation:selected-allocation",
      "selected:program-selection:investment:selected-allocation:selected-allocation->rebalance",
    ]));
  });
});
