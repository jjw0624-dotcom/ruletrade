import { describe, expect, it } from "vitest";
import type { CanonicalStrategyV2 } from "./canonicalV2";
import { groupUsage, nextGroupIdentity, parseGroupAssets } from "./canvasGroups";

export const empty: CanonicalStrategyV2 = {
  api_version: "ruletrade.dev/strategy/v2", semantic_profile: "profile-a/daily-compositional-core@1",
  metadata: { name: "Canvas", description: "", tags: [] }, operator_lock: {}, selection: null, predicate: null,
  definitions: { asset_sets: [{ id: "assets", assets: [] }], groups: [], asset_axis: { name: "asset", domain_id: "assets", coordinate_policy: "member_identity" } },
  program: { semantic_id: "program", clocks: [], initial_state: {}, statements: [] },
};

describe("Canvas groups", () => {
  it("parses a pasted ticker list without silently rewriting invalid tickers", () => {
    expect(parseGroupAssets(" qqq, spy\nIEF; BRK.B BTC:USD ")).toEqual({ assets: ["QQQ", "SPY", "IEF", "BRK.B", "BTC:USD"], error: null });
    expect(parseGroupAssets("QQQ, qqq").error).toContain("more than once");
    expect(parseGroupAssets("S&P").error).toContain("Invalid ticker");
    expect(parseGroupAssets("")).toEqual({ assets: [], error: null });
  });
  it("finds unique group and asset-list ids independently", () => {
    const strategy = structuredClone(empty);
    strategy.definitions.groups.push({ id: "group-1", name: "First", asset_set_ref: "assets", description: "" });
    strategy.definitions.asset_sets.push({ id: "group-assets-2", assets: [] });
    expect(nextGroupIdentity(strategy)).toEqual({ groupId: "group-3", assetSetId: "group-assets-3" });
  });
  it("finds group references nested inside event and control blocks", () => {
    const strategy = structuredClone(empty);
    strategy.program!.statements = [{ kind: "on_event", semantic_id: "event", event: { semantic_id: "scheduled", clock_id: "daily", condition: null, trigger: "scheduled", occurrence: "every", ordinal: null }, statements: [{ kind: "allocate", semantic_id: "invest", method: "equal", legs: [{ semantic_id: "leg", target: { semantic_id: "target", kind: "group", ref: "g" }, weight: null }], clock_id: null, minimum_weight: null, maximum_weight: null, cash_remainder_asset: null }] }];
    expect(groupUsage(strategy, "g")).toEqual(["Investment · invest"]);
    expect(groupUsage(strategy, "other")).toEqual([]);
  });
});
