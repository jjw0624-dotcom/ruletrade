import type { CanonicalStrategyV2, ProgramStatementV2 } from "./canonicalV2";

export function parseGroupAssets(text: string): { assets: string[]; error: string | null } {
  const assets = text.trim() ? text.trim().split(/[\s,;]+/).filter(Boolean).map((asset) => asset.toUpperCase()) : [];
  if (assets.length > 500) return { assets, error: "A Group can contain at most 500 assets." };
  const invalid = assets.find((asset) => !/^[A-Z0-9._:-]{1,32}$/.test(asset));
  if (invalid) return { assets, error: `Invalid ticker: ${invalid}. Use letters, numbers, dots, colons, underscores or hyphens.` };
  const duplicate = assets.find((asset, index) => assets.indexOf(asset) !== index);
  return { assets, error: duplicate ? `${duplicate} appears more than once.` : null };
}

export function nextGroupIdentity(canonical: CanonicalStrategyV2) {
  const used = new Set([...canonical.definitions.groups.map((item) => item.id), ...canonical.definitions.asset_sets.map((item) => item.id)]);
  let index = 1;
  while (used.has(`group-${index}`) || used.has(`group-assets-${index}`)) index++;
  return { groupId: `group-${index}`, assetSetId: `group-assets-${index}` };
}

export function groupUsage(canonical: CanonicalStrategyV2, groupId: string): string[] {
  const uses = new Set<string>();
  const visit = (items: ProgramStatementV2[]) => items.forEach((item) => {
    if (item.kind === "random_select" && item.universe_id === groupId) uses.add(`Random choose · ${item.semantic_id}`);
    if (item.kind === "buy" && item.target.kind === "group" && item.target.ref === groupId) uses.add(`Buy · ${item.semantic_id}`);
    if (item.kind === "select" && item.selection.universe_id === groupId) uses.add(`Choose · ${item.semantic_id}`);
    if (item.kind === "allocate" && item.legs.some((leg) => leg.target.kind === "group" && leg.target.ref === groupId)) uses.add(`Investment · ${item.semantic_id}`);
    if (item.kind === "control") { visit(item.then_statements); visit(item.otherwise_statements); }
    if (item.kind === "on_event") visit(item.statements);
    if (item.kind === "guarded_allocation") { visit([item.primary, ...item.overrides.map((rule) => rule.action)]); if (item.fallback) visit([item.fallback]); }
  });
  visit(canonical.program?.statements ?? []);
  if (canonical.selection?.universe_id === groupId) uses.add("Strategy selection");
  return [...uses];
}
