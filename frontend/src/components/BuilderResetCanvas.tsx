import { useMemo, useState, type ReactNode } from "react";
import type { CanonicalStrategyV2 } from "../domain/canonicalV2";
import { describeProgramStatement } from "../domain/v2Semantics";
import { isProgramBootstrap } from "../domain/productSemantics";

interface ResetCanvasProps {
  canonical: CanonicalStrategyV2;
  dirty: boolean;
  status: "saved" | "updating" | "invalid" | "unfinished";
  message: string;
  onHome: () => void;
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
  | { kind: "statement"; id: string };

export function BuilderResetCanvas({ canonical, dirty, status, message, onHome, save, undo, redo, canUndo, canRedo, run, testPanel, onCloseTestPanel }: ResetCanvasProps) {
  const [selected, setSelected] = useState<CanvasSelection>({ kind: "portfolio", id: "portfolio" });
  const statements = (canonical.program?.statements ?? []).filter((statement) => !isProgramBootstrap(statement));
  const selectedGroup = selected.kind === "group" ? canonical.definitions.groups.find((item) => item.id === selected.id) : null;
  const selectedStatement = selected.kind === "statement" ? statements.find((item) => item.semantic_id === selected.id) : null;
  const assetsById = useMemo(() => new Map(canonical.definitions.asset_sets.map((item) => [item.id, item.assets])), [canonical.definitions.asset_sets]);

  return <section className="builder-reset-shell" data-builder-generation="canvas-v1" data-production-builder-shell="true">
    <header className="builder-reset-toolbar">
      <button type="button" className="builder-brand" aria-label="Back to Home" onClick={onHome}><span className="brand-mark">R</span></button>
      <div className="builder-reset-identity"><strong>{canonical.metadata.name}</strong><small>{dirty ? "Unsaved changes" : status === "saved" ? "Saved" : message}</small></div>
      <div className="builder-reset-history">
        <button type="button" className="secondary-button" disabled={!canUndo} onClick={undo}>Undo</button>
        <button type="button" className="secondary-button" disabled={!canRedo} onClick={redo}>Redo</button>
      </div>
      <div className="builder-reset-actions builder-actions">
        <button type="button" className="secondary-button" disabled={!dirty || status === "updating"} onClick={save}>{status === "updating" ? "Saving…" : "Save"}</button>
        <button type="button" className="primary-button" disabled={status !== "saved" || dirty} onClick={run}>Test <span aria-hidden="true">▶</span></button>
      </div>
    </header>
    <div className="builder-reset-body">
      <aside className="builder-reset-library" aria-label="Object library">
        <span className="eyebrow">Library</span><h2>Strategy objects</h2>
        <p>The previous Flow and Blocky editors are disconnected. New objects will enter through this library.</p>
        <button type="button" className="reset-library-item" disabled>Asset group <small>next slice</small></button>
        <button type="button" className="reset-library-item" disabled>Rule <small>next slice</small></button>
        <button type="button" className="reset-library-item" disabled>Investment <small>next slice</small></button>
      </aside>
      <main className="builder-reset-canvas" aria-label="Strategy canvas">
        <div className="builder-reset-canvas-grid" />
        <button type="button" className={`reset-canvas-card portfolio ${selected.kind === "portfolio" ? "selected" : ""}`} onClick={() => setSelected({ kind: "portfolio", id: "portfolio" })}><span>Portfolio</span><small>Capital root</small></button>
        <div className="builder-reset-object-row">
          {canonical.definitions.groups.map((group) => <button type="button" key={group.id} className={`reset-canvas-card ${selected.kind === "group" && selected.id === group.id ? "selected" : ""}`} onClick={() => setSelected({ kind: "group", id: group.id })}><span>{group.name}</span><small>Group · {(assetsById.get(group.asset_set_ref) ?? []).length} assets</small></button>)}
          {statements.map((statement) => <button type="button" key={statement.semantic_id} className={`reset-canvas-card ${selected.kind === "statement" && selected.id === statement.semantic_id ? "selected" : ""}`} onClick={() => setSelected({ kind: "statement", id: statement.semantic_id })}><span>{describeProgramStatement(statement)}</span><small>{statement.kind.replaceAll("_", " ")}</small></button>)}
        </div>
        {!canonical.definitions.groups.length && !statements.length && <div className="builder-reset-empty"><strong>Empty strategy canvas</strong><p>The semantic engine is still connected. Authoring gestures will be rebuilt here without the old connection model.</p></div>}
      </main>
      <aside className="builder-reset-inspector" aria-label="Inspector">
        <span className="eyebrow">Inspector</span>
        {selectedGroup ? <><h2>{selectedGroup.name}</h2><p>Reusable Group</p><dl><div><dt>Semantic ID</dt><dd>{selectedGroup.id}</dd></div><div><dt>Assets</dt><dd>{(assetsById.get(selectedGroup.asset_set_ref) ?? []).join(", ") || "None"}</dd></div></dl></>
          : selectedStatement ? <><h2>{describeProgramStatement(selectedStatement)}</h2><p>Committed Canonical statement</p><dl><div><dt>Kind</dt><dd>{selectedStatement.kind}</dd></div><div><dt>Semantic ID</dt><dd>{selectedStatement.semantic_id}</dd></div></dl></>
            : <><h2>Portfolio</h2><p>The root object for capital routing. Canvas fields are read-only in this reset slice.</p></>}
      </aside>
    </div>
    {testPanel && <section className="builder-reset-test-panel quick-test-dashboard"><button type="button" aria-label="Close Quick Test Dashboard" onClick={onCloseTestPanel}>×</button>{testPanel}</section>}
  </section>;
}
