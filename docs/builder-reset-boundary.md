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
