import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { CanonicalStrategyV2, V2AuthoringOperation } from "../domain/canonicalV2";
import { describeProgramStatement } from "../domain/v2Semantics";
import { isProgramBootstrap } from "../domain/productSemantics";

interface ResetCanvasProps {
  canonical: CanonicalStrategyV2;
  dirty: boolean;
  status: "saved" | "updating" | "invalid" | "unfinished";
  message: string;
  onHome: () => void;
  apply: (operation: V2AuthoringOperation) => void;
  save: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  run: () => void;
  testPanel?: ReactNode;
  onCloseTestPanel?: () => void;
}

type CanvasSelection =
  | { kind: "portfolio"; id: "portfolio" }
  | { kind: "group"; id: string }
  | { kind: "statement"; id: string }
  | { kind: "new-single-asset"; id: "new-single-asset" };

interface SingleAssetDraft {
  name: string;
  asset: string;
  timeframe: "daily" | "monthly";
}

function cleanTicker(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9._-]/g, "");
}

export function BuilderResetCanvas({ canonical, dirty, status, message, onHome, apply, save, undo, redo, canUndo, canRedo, run, testPanel, onCloseTestPanel }: ResetCanvasProps) {
  const [selected, setSelected] = useState<CanvasSelection>({ kind: "portfolio", id: "portfolio" });
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [zoom, setZoom] = useState(1);
  const statements = (canonical.program?.statements ?? []).filter((statement) => !isProgramBootstrap(statement));
  const selectedGroup = selected.kind === "group" ? canonical.definitions.groups.find((item) => item.id === selected.id) : null;
  const selectedStatement = selected.kind === "statement" ? statements.find((item) => item.semantic_id === selected.id) : null;
  const assetsById = useMemo(() => new Map(canonical.definitions.asset_sets.map((item) => [item.id, item.assets])), [canonical.definitions.asset_sets]);
  const selectedAssets = selectedGroup ? assetsById.get(selectedGroup.asset_set_ref) ?? [] : [];
  const clockTimeframe = canonical.program?.clocks[0]?.timeframe === "daily" ? "daily" : "monthly";
  const [draft, setDraft] = useState<SingleAssetDraft>({ name: "My investment", asset: "QQQ", timeframe: "monthly" });

  useEffect(() => {
    if (!selectedGroup || selectedAssets.length !== 1) return;
    setDraft({ name: selectedGroup.name, asset: selectedAssets[0], timeframe: clockTimeframe });
  }, [selectedGroup?.id, selectedAssets.join("|"), clockTimeframe]);

  const canEditSingleAsset = canonical.definitions.groups.length <= 1 && statements.length <= 1 && statements.every((item) => item.kind === "allocate");

  const beginSingleAsset = () => {
    setInspectorOpen(true);
    setDraft({ name: "My investment", asset: "QQQ", timeframe: "monthly" });
    setSelected({ kind: "new-single-asset", id: "new-single-asset" });
  };

  const commitSingleAsset = () => {
    const asset = cleanTicker(draft.asset);
    if (!asset || !canEditSingleAsset) return;
    const existing = selectedGroup;
    apply({
      kind: "commit_single_asset_intent",
      investment_id: existing?.id ?? "investment-main",
      investment_name: draft.name.trim() || asset,
      asset_set_id: existing?.asset_set_ref ?? "assets-main",
      asset,
      timeframe: draft.timeframe,
      timing_meaning: "rebalance",
    });
    setSelected({ kind: "group", id: existing?.id ?? "investment-main" });
  };

  const singleAssetEditor = (mode: "create" | "edit") => <form className="reset-object-form" onSubmit={(event) => { event.preventDefault(); commitSingleAsset(); }}>
    <h2>{mode === "create" ? "Single asset" : draft.name}</h2>
    <p>{mode === "create" ? "Create the smallest complete strategy object." : "Choose the asset and when to rebalance."}</p>
    <label>Investment name<input aria-label="Investment name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
    <label>Asset ticker<input aria-label="Asset ticker" value={draft.asset} onChange={(event) => setDraft({ ...draft, asset: event.target.value })} placeholder="QQQ" /></label>
    <label>Rebalance<select aria-label="Rebalance timeframe" value={draft.timeframe} onChange={(event) => setDraft({ ...draft, timeframe: event.target.value as SingleAssetDraft["timeframe"] })}><option value="daily">Every daily close</option><option value="monthly">Every monthly close</option></select></label>
    <div className="reset-form-note"><strong>Meaning preview</strong><span>At every {draft.timeframe} close, allocate the portfolio to {cleanTicker(draft.asset) || "the selected asset"}.</span></div>
    <button type="submit" className="primary-button" disabled={!cleanTicker(draft.asset)}>{mode === "create" ? "Create strategy object" : "Apply changes"}</button>
    <small>Apply your edits, then Save to keep a new strategy version.</small>
  </form>;

  return <section className="builder-reset-shell" data-builder-generation="canvas-v1" data-production-builder-shell="true">
    <header className="builder-reset-toolbar">
      <button type="button" className="builder-brand" aria-label="Back to Home" onClick={onHome}><span className="brand-mark">R</span></button>
      <div className="builder-reset-identity"><strong>{canonical.metadata.name}</strong><small>{dirty ? "Unsaved changes" : status === "saved" ? "Saved" : message}</small></div>
      <div className="builder-reset-history"><button type="button" className="secondary-button" disabled={!canUndo} onClick={undo}>Undo</button><button type="button" className="secondary-button" disabled={!canRedo} onClick={redo}>Redo</button></div>
      <div className="builder-reset-actions builder-actions"><button type="button" className="secondary-button" disabled={!dirty || status === "updating"} onClick={save}>{status === "updating" ? "Saving…" : "Save"}</button><button type="button" className="primary-button" disabled={status !== "saved" || dirty} onClick={run}>Test <span aria-hidden="true">▶</span></button></div>
    </header>
    <div className={`builder-reset-body ${libraryOpen ? "" : "library-collapsed"} ${inspectorOpen ? "" : "inspector-collapsed"}`}>
      <aside className="builder-reset-library" aria-label="Object library">
        <span className="eyebrow">Library</span><h2>Strategy objects</h2>
        <p>Choose an investment idea, then configure it in the Inspector.</p>
        <button type="button" className="reset-library-item available" disabled={!canEditSingleAsset} onClick={beginSingleAsset}><span>Single asset</span><small>Asset + timing</small></button>
        <button type="button" className="reset-library-item" disabled>Rotation <small>planned</small></button>
        <button type="button" className="reset-library-item" disabled>Split portfolio <small>planned</small></button>
      </aside>
      <main className="builder-reset-canvas" aria-label="Strategy canvas">
        <nav className="reset-canvas-controls" aria-label="Canvas controls"><button type="button" aria-pressed={libraryOpen} onClick={() => setLibraryOpen(!libraryOpen)}>Library</button><button type="button" aria-label="Zoom out" onClick={() => setZoom(Math.max(.5, zoom - .1))}>−</button><button type="button" aria-label="Reset zoom" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button><button type="button" aria-label="Zoom in" onClick={() => setZoom(Math.min(1.5, zoom + .1))}>+</button><button type="button" aria-pressed={inspectorOpen} onClick={() => setInspectorOpen(!inspectorOpen)}>Inspector</button></nav>
        <div className="reset-canvas-scene" style={{ zoom }}>
        <div className="builder-reset-canvas-grid" />
        <button type="button" className={`reset-canvas-card portfolio ${selected.kind === "portfolio" ? "selected" : ""}`} onClick={() => setSelected({ kind: "portfolio", id: "portfolio" })}><span>Portfolio</span><small>Capital root</small></button>
        <div className="builder-reset-object-row">
          {canonical.definitions.groups.map((group) => <button type="button" key={group.id} className={`reset-canvas-card ${selected.kind === "group" && selected.id === group.id ? "selected" : ""}`} onClick={() => setSelected({ kind: "group", id: group.id })}><span>{group.name}</span><small>Investment · {(assetsById.get(group.asset_set_ref) ?? []).join(", ") || "No assets"}</small></button>)}
          {statements.map((statement) => <button type="button" key={statement.semantic_id} className={`reset-canvas-card semantic ${selected.kind === "statement" && selected.id === statement.semantic_id ? "selected" : ""}`} onClick={() => setSelected({ kind: "statement", id: statement.semantic_id })}><span>{describeProgramStatement(statement)}</span><small>{statement.kind.replaceAll("_", " ")}</small></button>)}
        </div>
        {!canonical.definitions.groups.length && !statements.length && <div className="builder-reset-empty"><strong>Start with a strategy object</strong><p>Choose Single asset in the Library. It creates an executable meaning, not a disconnected drawing.</p><button type="button" className="primary-button" onClick={beginSingleAsset}>Add Single asset</button></div>}
        </div>
      </main>
      <aside className="builder-reset-inspector" aria-label="Inspector">
        <span className="eyebrow">Inspector</span>
        {selected.kind === "new-single-asset" ? singleAssetEditor("create")
          : selectedGroup && selectedAssets.length === 1 && canEditSingleAsset ? singleAssetEditor("edit")
          : selectedGroup ? <><h2>{selectedGroup.name}</h2><p>This strategy has multiple parts. Its dedicated editor is coming next; you can inspect its assets here.</p><dl><div><dt>Semantic ID</dt><dd>{selectedGroup.id}</dd></div><div><dt>Assets</dt><dd>{selectedAssets.join(", ") || "None"}</dd></div></dl></>
          : selectedStatement ? <><h2>{describeProgramStatement(selectedStatement)}</h2><p>Select an investment card to edit its settings.</p><dl><div><dt>Kind</dt><dd>{selectedStatement.kind}</dd></div><div><dt>Semantic ID</dt><dd>{selectedStatement.semantic_id}</dd></div></dl></>
          : <><h2>Portfolio</h2><p>The root of the strategy. Add complete objects from the Library, then inspect and edit them here.</p></>}
      </aside>
    </div>
    {testPanel && <section className="builder-reset-test-panel quick-test-dashboard"><button type="button" aria-label="Close Quick Test Dashboard" onClick={onCloseTestPanel}>×</button>{testPanel}</section>}
  </section>;
}
