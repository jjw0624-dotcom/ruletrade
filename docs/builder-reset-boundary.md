# Builder reset boundary

**Status: ACTIVE PRODUCT RESET**

The current multi-perspective Builder is frozen as legacy implementation. It remains in the repository for semantic regression evidence, but it is no longer the product authoring path.

## Preserved authority

- `CanonicalStrategyV2` and typed authoring operations;
- immutable Strategy Revision and CAS conflict handling;
- validation, execution capability, Quick Test, LEAN lowering, Runs and Decision Evidence;
- saved strategy and Research navigation;
- semantic projections as read models.

## Disconnected legacy ownership

The new product path does not mount or persist the old Flow/Blocky connection translators, Blockly workspace, perspective drafts, or cross-perspective editing state. Those modules must not be imported by the new canvas.

## New canvas contract

1. The canvas is the only Builder authoring surface.
2. The left Library creates explicit canvas objects; it does not mutate Canonical.
3. The right Inspector edits the selected canvas object's explicit fields.
4. A canvas command is compiled into exactly one typed V2 operation and submitted through the existing CAS authoring boundary.
5. Canonical returned by the backend is the only committed truth. The canvas reprojects from it.
6. Layout and selection are presentation state. They never become financial meaning.
7. Quick Test runs only a saved Revision.
8. Flow, Rules, and future views are projection plugins, not peer editors.
9. Unsupported objects remain local drafts with an explicit reason; they are never approximated.
10. Legacy Builder code can be removed only after the new canvas covers create, edit, save/reopen, Quick Test, and Result-to-object navigation.

## First restart slice

The first product slice mounts a clean Figma-like frame with Library, Canvas, Inspector, and top-level Save/Test controls. It renders existing Canonical objects as read-only cards and deliberately exposes no old connection gestures. Authoring commands are added one coherent object family at a time.

## Canvas Group editing

The Group library item opens a local draft. Explicit Create submits
`add_program_group`; editing any group submits `update_program_group` with its
name and ordered member list in one command. Empty groups are allowed. Invalid
and duplicate tickers remain visible for correction. Group edits preserve the
program, clocks, allocation rules, IDs and descriptions. A shared member list is
copied only when its membership changes. Creating a group preserves the existing
asset axis. Group cards display definitions, not implied capital exposure.

The Inspector shows direct Choose/Investment references, supports guarded group
deletion, and can be collapsed. Definitions-only Undo/Redo submits the exact
previous definitions through `set_program_definitions`, including shared lists
and the asset axis. The same source-hash check and full strategy validation apply.
The persisted Revision/CAS boundary and saved-only Quick Test path are unchanged.
The complete Single asset intent is offered only on an empty canvas because that
intent replaces the complete strategy. Existing single-member groups use the
same non-destructive Group editor as other groups.

Regression coverage: `tests/test_canvas_group_authoring.py`,
`frontend/src/domain/canvasGroups.test.ts`, and
`frontend/src/components/CanvasGroupInspector.test.tsx`.
