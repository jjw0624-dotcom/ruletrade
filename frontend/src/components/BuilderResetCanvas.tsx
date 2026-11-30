import { useMemo, useState, type ReactNode } from "react";
import type { CanonicalStrategyV2 } from "../domain/canonicalV2";
import { describeProgramStatement } from "../domain/v2Semantics";
import { CanvasGroupInspector, type CanvasApply } from "./CanvasGroupInspector";
import { isProgramBootstrap } from "../domain/productSemantics";

interface ResetCanvasProps {
  canonical: CanonicalStrategyV2;
  dirty: boolean;
  status: "saved" | "updating" | "invalid" | "unfinished";
  message: string;
  onHome: () => void;
  apply: CanvasApply;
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
  | { kind: "new-group"; id: "new-group" }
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
  const statements = (canonical.program?.statements ?? []).filter((statement) => !isProgramBootstrap(statement));
  const busy = status === "updating";
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const selectedGroup = selected.kind === "group" ? canonical.definitions.groups.find((item) => item.id === selected.id) : null;
  const selectedStatement = selected.kind === "statement" ? statements.find((item) => item.semantic_id === selected.id) : null;
  const assetsById = useMemo(() => new Map(canonical.definitions.asset_sets.map((item) => [item.id, item.assets])), [canonical.definitions.asset_sets]);
  const selectedAssets = selectedGroup ? assetsById.get(selectedGroup.asset_set_ref) ?? [] : [];
  const [draft, setDraft] = useState<SingleAssetDraft>({ name: "My investment", asset: "QQQ", timeframe: "monthly" });

  const beginSingleAsset = () => {
    setDraft({ name: "My investment", asset: "QQQ", timeframe: "monthly" });
    setSelected({ kind: "new-single-asset", id: "new-single-asset" });
  };

  const commitSingleAsset = async () => {
    const asset = cleanTicker(draft.asset);
    if (!asset || busy || canonical.definitions.groups.length || statements.length) return;
    const existing = selectedGroup;
    const success = await apply({
      kind: "commit_single_asset_intent",
      investment_id: existing?.id ?? "investment-main",
      investment_name: draft.name.trim() || asset,
      asset_set_id: existing?.asset_set_ref ?? "assets-main",
      asset,
      timeframe: draft.timeframe,
      timing_meaning: "rebalance",
    });
    if (success !== false) setSelected({ kind: "group", id: existing?.id ?? "investment-main" });
  };

  const singleAssetEditor = (mode: "create" | "edit") => <form className="reset-object-form" onSubmit={(event) => { event.preventDefault(); void commitSingleAsset(); }}>
    <h2>{mode === "create" ? "Single asset" : draft.name}</h2>
    <p>{mode === "create" ? "Create the smallest complete strategy object." : "Edit this complete strategy through one explicit Canonical command."}</p>
    <label>Investment name<input aria-label="Investment name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
    <label>Asset ticker<input aria-label="Asset ticker" value={draft.asset} onChange={(event) => setDraft({ ...draft, asset: event.target.value })} placeholder="QQQ" /></label>
    <label>Rebalance<select aria-label="Rebalance timeframe" value={draft.timeframe} onChange={(event) => setDraft({ ...draft, timeframe: event.target.value as SingleAssetDraft["timeframe"] })}><option value="daily">Every daily close</option><option value="monthly">Every monthly close</option></select></label>
    <div className="reset-form-note"><strong>Meaning preview</strong><span>At every {draft.timeframe} close, allocate the portfolio to {cleanTicker(draft.asset) || "the selected asset"}.</span></div>
    <button type="submit" className="primary-button" disabled={busy || !cleanTicker(draft.asset)}>{mode === "create" ? "Create strategy object" : "Apply changes"}</button>
    <small>This command updates meaning, not canvas geometry. Save remains a separate versioning action.</small>
  </form>;

  return <section className={`builder-reset-shell ${inspectorOpen ? "" : "inspector-collapsed"}`} data-builder-generation="canvas-v1" data-production-builder-shell="true">
    <header className="builder-reset-toolbar">
      <button type="button" className="builder-brand" aria-label="Back to Home" onClick={onHome}><span className="brand-mark">R</span></button>
      <div className="builder-reset-identity"><strong>{canonical.metadata.name}</strong><small>{status !== "saved" ? message : dirty ? "Unsaved changes" : "Saved"}</small></div>
      <div className="builder-reset-history"><button type="button" className="secondary-button" disabled={!canUndo || busy} onClick={undo}>Undo</button><button type="button" className="secondary-button" disabled={!canRedo || busy} onClick={redo}>Redo</button></div>
      <div className="builder-reset-actions builder-actions"><button type="button" className="secondary-button" aria-expanded={inspectorOpen} onClick={() => setInspectorOpen(!inspectorOpen)}>Inspector</button><button type="button" className="secondary-button" disabled={!dirty || status === "updating"} onClick={save}>{status === "updating" ? "Saving…" : "Save"}</button><button type="button" className="primary-button" disabled={status !== "saved" || dirty} onClick={run}>Test <span aria-hidden="true">▶</span></button></div>
    </header>
    <div className="builder-reset-body">
      <aside className="builder-reset-library" aria-label="Object library">
        <span className="eyebrow">Library</span><h2>Strategy objects</h2>
        <p>Define candidate groups, then build investment ideas from them.</p>
        <button type="button" className="reset-library-item available" disabled={busy || !!canonical.definitions.groups.length || !!statements.length} onClick={() => { beginSingleAsset(); setInspectorOpen(true); }}><span>Single asset</span><small>Asset + timing · empty canvas</small></button>
        <button type="button" className="reset-library-item available" disabled={busy} onClick={() => { setSelected({ kind: "new-group", id: "new-group" }); setInspectorOpen(true); }}><span>Group</span><small>Reusable candidate assets</small></button>
        <button type="button" className="reset-library-item" disabled>Rotation <small>planned</small></button>
        <button type="button" className="reset-library-item" disabled>Split portfolio <small>planned</small></button>
      </aside>
      <main className="builder-reset-canvas" aria-label="Strategy canvas">
        <div className="builder-reset-canvas-grid" />
        <button type="button" disabled={busy} className={`reset-canvas-card portfolio ${selected.kind === "portfolio" ? "selected" : ""}`} onClick={() => setSelected({ kind: "portfolio", id: "portfolio" })}><span>Portfolio</span><small>Capital root</small></button>
        <div className="builder-reset-object-row">
          {canonical.definitions.groups.map((group) => <button type="button" key={group.id} disabled={busy} className={`reset-canvas-card ${selected.kind === "group" && selected.id === group.id ? "selected" : ""}`} aria-pressed={selected.kind === "group" && selected.id === group.id} onClick={() => { setSelected({ kind: "group", id: group.id }); setInspectorOpen(true); }}><span>{group.name}</span><small>Group · {(assetsById.get(group.asset_set_ref) ?? []).length} assets</small><small>{(assetsById.get(group.asset_set_ref) ?? []).join(", ") || "Empty group"}</small></button>)}
          {statements.map((statement) => <button type="button" key={statement.semantic_id} disabled={busy} className={`reset-canvas-card semantic ${selected.kind === "statement" && selected.id === statement.semantic_id ? "selected" : ""}`} onClick={() => setSelected({ kind: "statement", id: statement.semantic_id })}><span>{describeProgramStatement(statement)}</span><small>{statement.kind.replaceAll("_", " ")}</small></button>)}
        </div>
        {!canonical.definitions.groups.length && !statements.length && <div className="builder-reset-empty"><strong>Start with a strategy object</strong><p>Choose Single asset in the Library. Or add a Group to define candidate assets.</p><button type="button" className="primary-button" onClick={beginSingleAsset}>Add Single asset</button></div>}
      </main>
      {inspectorOpen && <aside className="builder-reset-inspector" aria-label="Inspector">
        <span className="eyebrow">Inspector</span>
        {selected.kind === "new-group" || selectedGroup ? <CanvasGroupInspector key={selectedGroup ? JSON.stringify([selectedGroup, selectedAssets]) : "new-group"} canonical={canonical} group={selectedGroup ?? undefined} busy={busy} apply={apply} onCommitted={(id) => setSelected({ kind: "group", id })} onCancel={() => setSelected({ kind: "portfolio", id: "portfolio" })} />
          : selected.kind === "new-single-asset" ? singleAssetEditor("create")
          : selectedStatement ? <><h2>{describeProgramStatement(selectedStatement)}</h2><p>Derived execution meaning. Edit the owning strategy object instead of low-level statements.</p><dl><div><dt>Kind</dt><dd>{selectedStatement.kind}</dd></div><div><dt>Semantic ID</dt><dd>{selectedStatement.semantic_id}</dd></div></dl></>
          : <><h2>Portfolio</h2><p>The root of the strategy. Add complete objects from the Library, then inspect and edit them here.</p></>}
        <p role="status" className="reset-canvas-status">{message}</p>
      </aside>}
    </div>
    {testPanel && <section className="builder-reset-test-panel quick-test-dashboard"><button type="button" aria-label="Close Quick Test Dashboard" onClick={onCloseTestPanel}>×</button>{testPanel}</section>}
  </section>;
}
