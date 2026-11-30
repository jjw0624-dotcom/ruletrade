import { useState } from "react";
import type { CanonicalStrategyV2, V2AuthoringOperation } from "../domain/canonicalV2";
import { groupUsage, nextGroupIdentity, parseGroupAssets } from "../domain/canvasGroups";

type Group = CanonicalStrategyV2["definitions"]["groups"][number];
export type CanvasApply = (operation: V2AuthoringOperation) => void | boolean | Promise<void | boolean>;

export function CanvasGroupInspector({ canonical, group, busy, apply, onCommitted, onCancel }: {
  canonical: CanonicalStrategyV2; group?: Group; busy: boolean; apply: CanvasApply;
  onCommitted: (id: string) => void; onCancel: () => void;
}) {
  const initialAssets = group ? canonical.definitions.asset_sets.find((item) => item.id === group.asset_set_ref)?.assets ?? [] : [];
  const [name, setName] = useState(group?.name ?? "New group");
  const [text, setText] = useState(initialAssets.join(", "));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, setPending] = useState(false);
  const parsed = parseGroupAssets(text);
  const nameError = !name.trim() ? "Enter a Group name." : name.trim().length > 100 ? "Use at most 100 characters for the name." : null;
  const changed = !group || name.trim() !== group.name || JSON.stringify(parsed.assets) !== JSON.stringify(initialAssets);
  const usage = group ? groupUsage(canonical, group.id) : [];
  const lastAssetList = !!group && canonical.definitions.asset_sets.length === 1 && canonical.definitions.groups.length === 1;
  const shared = group && canonical.definitions.groups.some((item) => item.id !== group.id && item.asset_set_ref === group.asset_set_ref);
  const submit = async () => {
    if (busy || pending || nameError || parsed.error || !changed) return;
    const identity = nextGroupIdentity(canonical);
    setPending(true);
    try {
      const success = await apply(group
        ? { kind: "update_program_group", group_id: group.id, name: name.trim(), assets: parsed.assets }
        : { kind: "add_program_group", group_id: identity.groupId, asset_set_id: identity.assetSetId, name: name.trim(), assets: parsed.assets });
      if (success !== false) onCommitted(group?.id ?? identity.groupId);
    } finally { setPending(false); }
  };
  return <form className="reset-object-form" aria-label="Group editor" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
    <h2>{group ? "Edit group" : "New group"}</h2>
    <p>A reusable set of candidate assets. Choose and Investment rules can use this group.</p>
    <fieldset disabled={busy || pending} className="reset-group-fields">
      <label>Group name<input aria-label="Group name" value={name} maxLength={100} onChange={(event) => setName(event.target.value)} /></label>
      <label>Asset tickers<textarea aria-label="Group asset tickers" rows={5} value={text} onChange={(event) => setText(event.target.value)} placeholder="QQQ, SPY, IEF" aria-invalid={!!parsed.error} aria-describedby="group-assets-help" /></label>
      <small id="group-assets-help">Separate tickers with commas, spaces or new lines. Order is preserved.</small>
      {(nameError || parsed.error) && <p role="alert">{nameError || parsed.error}</p>}
      <div className="reset-form-note"><strong>{parsed.assets.length} assets</strong><div className="reset-group-tickers">{parsed.assets.slice(0, 30).map((asset, index) => <span key={`${asset}-${index}`}>{asset}</span>)}{parsed.assets.length > 30 && <span>+{parsed.assets.length - 30}</span>}</div><span>{parsed.assets.length ? "This defines candidates. It does not allocate money or change timing." : "An empty group can be saved. Add assets before using it in an investment."}</span></div>
      {shared && <small>This group shares an asset list. Editing its assets creates a separate list so other groups keep their assets.</small>}
      <div className="reset-group-actions"><button type="submit" className="primary-button" disabled={!changed || !!nameError || !!parsed.error}>{pending ? "Applying…" : group ? "Apply group changes" : "Create group"}</button><button type="button" className="secondary-button" onClick={onCancel}>Cancel</button></div>
    </fieldset>
    {group && <div className="reset-form-note"><button type="button" className="secondary-button" disabled={busy || pending || !!usage.length || lastAssetList} onClick={async () => {
      if (!confirmDelete) { setConfirmDelete(true); return; }
      setPending(true);
      try { if (await apply({ kind: "remove_program_group", group_id: group.id }) !== false) onCancel(); }
      finally { setPending(false); }
    }}>{confirmDelete ? "Confirm delete group" : "Delete group"}</button>{confirmDelete && <button type="button" className="text-button" onClick={() => setConfirmDelete(false)}>Keep group</button>}{lastAssetList && <small>The strategy must retain one asset list. Clear the assets or add another group first.</small>}{!!usage.length && <small>Remove the rules using this group before deleting it.</small>}</div>}
    {!!usage.length && <div className="reset-form-note"><strong>Used by</strong>{usage.map((use) => <span key={use}>{use}</span>)}<small>These references keep the same group identity after editing.</small></div>}
  </form>;
}
