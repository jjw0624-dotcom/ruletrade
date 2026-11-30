// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CanonicalStrategyV2 } from "../domain/canonicalV2";
import { CanvasGroupInspector } from "./CanvasGroupInspector";

const base: CanonicalStrategyV2 = {
  api_version: "ruletrade.dev/strategy/v2", semantic_profile: "profile-a/daily-compositional-core@1",
  metadata: { name: "Canvas", description: "", tags: [] }, operator_lock: {}, selection: null, predicate: null,
  definitions: { asset_sets: [{ id: "assets", assets: ["QQQ"] }], groups: [{ id: "g", name: "Original", asset_set_ref: "assets", description: "" }], asset_axis: { name: "asset", domain_id: "g", coordinate_policy: "member_identity" } },
  program: { semantic_id: "program", clocks: [], initial_state: {}, statements: [] },
};

describe("Canvas Group Inspector", () => {
  let container: HTMLDivElement; let root: Root;
  beforeEach(() => { container = document.createElement("div"); document.body.append(container); root = createRoot(container); });
  afterEach(() => { act(() => root.unmount()); container.remove(); });
  const change = (label: string, value: string) => act(() => {
    const input = container.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[aria-label="${label}"]`)!;
    const prototype = input.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const submit = () => act(async () => { container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });

  it("applies name and membership as one command and preserves input on rejection", async () => {
    const apply = vi.fn().mockResolvedValue(false); const committed = vi.fn();
    await act(async () => root.render(<CanvasGroupInspector canonical={base} group={base.definitions.groups[0]} busy={false} apply={apply} onCommitted={committed} onCancel={() => undefined} />));
    change("Group name", "Renamed"); change("Group asset tickers", "spy, IEF");
    await submit();
    expect(apply).toHaveBeenCalledExactlyOnceWith({ kind: "update_program_group", group_id: "g", name: "Renamed", assets: ["SPY", "IEF"] });
    expect(committed).not.toHaveBeenCalled();
    expect(container.querySelector<HTMLInputElement>('[aria-label="Group name"]')!.value).toBe("Renamed");
    apply.mockResolvedValue(true); await submit();
    expect(committed).toHaveBeenCalledWith("g");
  });

  it("validates duplicates and creates groups only after an explicit submit", async () => {
    const apply = vi.fn().mockResolvedValue(true); const committed = vi.fn();
    await act(async () => root.render(<CanvasGroupInspector canonical={base} busy={false} apply={apply} onCommitted={committed} onCancel={() => undefined} />));
    change("Group asset tickers", "qqq, QQQ"); await submit();
    expect(container.querySelector('[role="alert"]')!.textContent).toContain("more than once");
    expect(apply).not.toHaveBeenCalled();
    change("Group asset tickers", "qqq\nspy"); await submit();
    expect(apply).toHaveBeenCalledExactlyOnceWith({ kind: "add_program_group", group_id: "group-1", asset_set_id: "group-assets-1", name: "New group", assets: ["QQQ", "SPY"] });
    expect(committed).toHaveBeenCalledWith("group-1");
  });

  it("blocks double submission while awaiting Canonical", async () => {
    let finish!: (value: boolean) => void;
    const apply = vi.fn(() => new Promise<boolean>((resolve) => { finish = resolve; }));
    await act(async () => root.render(<CanvasGroupInspector canonical={base} busy={false} apply={apply} onCommitted={() => undefined} onCancel={() => undefined} />));
    await submit(); await submit();
    expect(apply).toHaveBeenCalledTimes(1);
    expect(container.querySelector("fieldset")!.disabled).toBe(true);
    await act(async () => finish(true));
    expect(container.querySelector("fieldset")!.disabled).toBe(false);
  });
});
