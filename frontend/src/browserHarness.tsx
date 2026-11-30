import React, { useState } from "react";
import { createRoot } from "react-dom/client";

import "./styles.css";
import type { CanonicalStrategyV2, V2AuthoringOperation } from "./domain/canonicalV2";
import { emptyProgramWorkingDraft, type ProgramWorkingDraft } from "./domain/programWorkingDraft";
import { SemanticProgramBuilderAdapter } from "./components/SemanticProgramBuilderAdapter";
import { V2StrategyEditor } from "./components/V2StrategyEditor";
import { ResultWorkspace } from "./components/ResultWorkspace";
import App from "./App";
import type { StrategyDetailV2 } from "./strategyApi";
import type { BacktestRunRecord } from "./backtestRunApi";
import equivalenceFixture from "../../corpus/ui-authored-execution-equivalence.json";
import advancedEquivalenceFixture from "../../corpus/advanced-ui-authored-execution-equivalence.json";

const browserParams = new URLSearchParams(window.location.search);
const journey = browserParams.get("journey");
const advancedCaseId = browserParams.get("case");
const advancedCase = advancedEquivalenceFixture.cases.find((item) => item.id === advancedCaseId) ?? null;
const stableJson = (value: unknown): string => JSON.stringify(value, (_key, child) => {
  if (!child || typeof child !== "object" || Array.isArray(child)) return child;
  return Object.fromEntries(Object.entries(child as Record<string, unknown>).sort(([left], [right]) => left.localeCompare(right)));
});

const assets = [
  ["QQQ", "Invesco QQQ Trust", "ETF"], ["VGT", "Vanguard Information Technology ETF", "ETF"],
  ["SOXX", "iShares Semiconductor ETF", "ETF"], ["SCHG", "Schwab U.S. Large-Cap Growth ETF", "ETF"],
  ["TLT", "iShares 20+ Year Treasury Bond ETF", "ETF"], ["AAPL", "Apple Inc.", "Equity"],
] as const;

const originalFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input);
  const browserWindow = window as typeof window & { __RULETRADE_BROWSER_REQUESTS__?: Array<{ url: string; method: string }> };
  browserWindow.__RULETRADE_BROWSER_REQUESTS__ = [...(browserWindow.__RULETRADE_BROWSER_REQUESTS__ ?? []), { url, method: init?.method ?? "GET" }];
  if (journey === "catalog-mvp") {
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    if (url === "/api/v1/strategies" && init?.method !== "POST") {
      const state = window as typeof window & { __RULETRADE_CATALOG_CREATED__?: boolean };
      return json({ items: state.__RULETRADE_CATALOG_CREATED__ ? [catalogDetail.strategy] : [] });
    }
    if (url === "/api/v2/challenge-submissions/submission-browser") return json({
      id: "submission-browser", challenge_id: "learn-monthly-single-asset-v1",
      challenge_version: 1, policy_version: 1,
      revision_id: "revision-catalog-mvp", strategy_id: "strategy-catalog-mvp",
      run_id: "run-catalog-mvp", catalog_id: "single_asset_periodic",
      catalog_parameters: { asset: "QQQ", timeframe: "monthly" },
      eligible: true, violations: [], feedback: [], score: "0.1",
      objective: { metric: "total_return", direction: "maximize" },
      created_at: "2026-11-20T00:00:00Z",
    });
    if (url === "/api/v2/challenges/learn-monthly-single-asset-v1") return json({
      id: "learn-monthly-single-asset-v1", version: 1, kind: "learning",
      title: "Monthly allocation fundamentals",
      description: "Create a constrained monthly single-asset strategy.",
      difficulty: "beginner",
      policy: {
        version: 1,
        config: { start_date: "2024-01-02", end_date: "2024-12-31", initial_cash: "100000", dataset_id: "filter-synthetic" },
        objective: { metric: "total_return", direction: "maximize" },
        constraints: { allowed_catalog_ids: ["single_asset_periodic"], allowed_assets: ["QQQ", "SPY"], required_parameters: { timeframe: "monthly" }, max_total_orders: 24 },
      },
    });
    if (url === "/api/v2/challenges") return json({ items: [{
      id: "learn-monthly-single-asset-v1", version: 1, kind: "learning",
      title: "Monthly allocation fundamentals",
      description: "Create a constrained monthly single-asset strategy.",
      difficulty: "beginner",
      policy: {
        version: 1,
        config: { start_date: "2024-01-02", end_date: "2024-12-31", initial_cash: "100000", dataset_id: "filter-synthetic" },
        objective: { metric: "total_return", direction: "maximize" },
        constraints: {
          allowed_catalog_ids: ["single_asset_periodic"],
          allowed_assets: ["QQQ", "SPY"],
          required_parameters: { timeframe: "monthly" },
          max_total_orders: 24,
        },
      },
    }] });
    if (url === "/api/v2/challenges/learn-monthly-single-asset-v1/submissions" && init?.method !== "POST") return json({ items: [] });
    if (url === "/api/v2/challenges/learn-monthly-single-asset-v1/attempts" && init?.method === "POST") {
      const request = JSON.parse(String(init.body ?? "{}"));
      if (request.strategy_id !== "strategy-catalog-mvp") return json({ detail: { message: "Unexpected attempt strategy." } }, 422);
      return json({
        id: "attempt-browser", challenge_id: "learn-monthly-single-asset-v1",
        challenge_version: 1, strategy_id: "strategy-catalog-mvp", status: "active",
        latest_submission_id: null,
        created_at: "2026-11-20T00:00:00Z", updated_at: "2026-11-20T00:00:00Z",
      }, 201);
    }
    if (url === "/api/v2/challenges/learn-monthly-single-asset-v1/attempts") {
      const state = window as typeof window & { __RULETRADE_CATALOG_CREATED__?: boolean };
      return json({ items: state.__RULETRADE_CATALOG_CREATED__ ? [{
        id: "attempt-browser", challenge_id: "learn-monthly-single-asset-v1",
        challenge_version: 1, strategy_id: "strategy-catalog-mvp", status: "active",
        latest_submission_id: null,
        created_at: "2026-11-20T00:00:00Z", updated_at: "2026-11-20T00:00:00Z",
      }] : [] });
    }
    if (url === "/api/v2/strategy-catalog") return json([{
      id: "single_asset_periodic", version: 1, name: "Single asset periodic",
      description: "Hold one asset and rebalance on a fixed schedule.",
      parameters: [
        { id: "name", label: "Strategy name", kind: "policy", required: true },
        { id: "asset", label: "Asset", kind: "asset", required: true },
        { id: "timeframe", label: "Rebalance", kind: "timeframe", required: true },
      ],
    }]);
    if (url === "/api/v2/strategy-catalog/create" && init?.method === "POST") {
      const request = JSON.parse(String(init.body ?? "{}"));
      if (request.catalog_id !== "single_asset_periodic" || request.version !== 1 || request.asset !== "QQQ" || request.timeframe !== "monthly") return json({ detail: { message: "Unexpected catalog request." } }, 422);
      return json({ catalog_id: request.catalog_id, catalog_version: 1, strategy: catalogCanonical, source_hash: "sha256:catalog-mvp" }, 201);
    }
    if (url === "/api/v1/strategies" && init?.method === "POST") {
      const request = JSON.parse(String(init.body ?? "{}"));
      if (request.name !== "QQQ monthly" || stableJson(request.canonical_strategy) !== stableJson(catalogCanonical)) return json({ detail: { message: "Catalog Canonical was not persisted unchanged." } }, 422);
      (window as typeof window & { __RULETRADE_CATALOG_CREATED__?: boolean }).__RULETRADE_CATALOG_CREATED__ = true;
      return json(catalogDetail, 201);
    }
    if (url === "/api/v1/strategies/strategy-catalog-mvp") return json(catalogDetail);
    if (url === "/api/v2/strategies/strategy-catalog-mvp/research-experiments") return json({ items: [] });
    if (url.startsWith("/api/v1/editor/bootstrap?")) return json(catalogBootstrap);
    if (url === "/api/v2/revisions/revision-catalog-mvp/research-experiments/detail" && init?.method === "POST") {
      const request = JSON.parse(String(init.body ?? "{}"));
      if (request.dimensions || request.base) return json({ detail: { message: "Detailed BT must run the unchanged Revision." } }, 422);
      const run = { ...catalogRun, id: "run-detail-1", result: { ...catalogRun.result!, final_value: "110000", total_return: "0.1" } };
      return json({ experiment: { id: "experiment-detail-browser", revision_id: "revision-catalog-mvp", kind: "detail", name: request.name, spec: { config: request.config, mode: "single_revision" }, created_at: "2026-11-19T00:00:00Z", candidates: [
        { id: "candidate-detail-1", experiment_id: "experiment-detail-browser", ordinal: 1, parameters: { role: "detailed" }, canonical_strategy: catalogCanonical, source_hash: "sha256:catalog-mvp", run_id: run.id, created_at: "2026-11-19T00:00:00Z" },
      ] }, runs: [run] }, 201);
    }
    if (url === "/api/v2/research-experiments/hidden-policies") return json({ items: [{
      id: "synthetic-holdout-v1", name: "Synthetic chronological holdout",
      description: "Tune on the first half of 2024, then evaluate only the selected candidate on the server-owned holdout.",
      calibration: { start_date: "2024-01-02", end_date: "2024-06-28" },
      evaluation: { start_date: "2024-07-01", end_date: "2024-12-31" },
      dataset_id: "filter-synthetic", initial_cash: "100000",
    }] });
    if (url === "/api/v2/revisions/revision-catalog-mvp/research-experiments/hidden" && init?.method === "POST") {
      const request = JSON.parse(String(init.body ?? "{}"));
      if (request.policy_id !== "synthetic-holdout-v1" || request.dimensions?.[0]?.parameter_id !== "asset" || stableJson(request.dimensions[0].values) !== stableJson(["QQQ", "SPY"]) || Object.keys(request).some((key) => ["start_date", "end_date", "dataset_id"].includes(key))) return json({ detail: { message: "Unexpected Hidden BT selection request." } }, 422);
      const policy = {
        id: "synthetic-holdout-v1", name: "Synthetic chronological holdout",
        description: "Server-owned chronological holdout.",
        calibration: { start_date: "2024-01-02", end_date: "2024-06-28" },
        evaluation: { start_date: "2024-07-01", end_date: "2024-12-31" },
        dataset_id: "filter-synthetic", initial_cash: "100000",
      };
      const calibration_runs = ["0.10", "0.08"].map((total_return, index) => ({ ...catalogRun, id: `run-hidden-calibration-${index + 1}`, result: { ...catalogRun.result!, final_value: index ? "108000" : "110000", total_return } }));
      const hidden_run = { ...catalogRun, id: "run-hidden-evaluation", result: { ...catalogRun.result!, final_value: "106000", total_return: "0.06" } };
      return json({
        experiment: { id: "experiment-hidden-browser", revision_id: "revision-catalog-mvp", kind: "hidden", name: request.name, spec: { policy_id: request.policy_id }, created_at: "2026-11-19T00:00:00Z", candidates: ["QQQ", "SPY"].map((asset, index) => (
          { id: `candidate-hidden-${index + 1}`, experiment_id: "experiment-hidden-browser", ordinal: index + 1, parameters: { asset }, canonical_strategy: catalogCanonical, source_hash: `sha256:hidden-${asset}`, run_id: calibration_runs[index].id, created_at: "2026-11-19T00:00:00Z" }
        )) },
        policy, calibration_runs, selected_candidate_ordinal: 1, hidden_run, generalization_gap: "0.04",
      }, 201);
    }
    if (url === "/api/v2/research-experiments/robustness-policies") return json({ items: [{ id: "start-date-offset-v1", name: "Start-date sensitivity", description: "Shift the initial observation window.", start_date_offsets: [0, 1, 3, 5] }] });
    if (url === "/api/v2/revisions/revision-catalog-mvp/research-experiments/robustness" && init?.method === "POST") {
      const request = JSON.parse(String(init.body ?? "{}"));
      const offsets = [0, 1, 3, 5]; const returns = ["0.10", "0.09", "0.07", "0.11"];
      const runs = offsets.map((offset, index) => ({ ...catalogRun, id: `run-robust-${offset}`, result: { ...catalogRun.result!, total_return: returns[index], final_value: String(100000 + Number(returns[index]) * 100000) } }));
      return json({ experiment: { id: "experiment-robust-browser", revision_id: "revision-catalog-mvp", kind: "robustness", name: request.name, spec: request, created_at: "2026-11-19T00:00:00Z", candidates: offsets.map((offset, index) => ({ id: `candidate-robust-${offset}`, experiment_id: "experiment-robust-browser", ordinal: index + 1, parameters: { start_date_offset_days: offset }, canonical_strategy: catalogCanonical, source_hash: "sha256:catalog-mvp", run_id: runs[index].id, created_at: "2026-11-19T00:00:00Z" })) }, runs }, 201);
    }
    if (url === "/api/v2/revisions/revision-catalog-mvp/research-experiments/random-baseline" && init?.method === "POST") {
      const request = JSON.parse(String(init.body ?? "{}"));
      const seeds = request.seeds ?? []; const returns = ["0.10", "0.04", "0.08", "0.12"];
      const parameters = [{ baseline_type: "strategy_reference" }, ...seeds.map((seed: number) => ({ baseline_type: "seeded_random_asset", seed, selected_asset: "QQQ" }))];
      const runs = parameters.map((_, index) => ({ ...catalogRun, id: `run-random-${index}`, result: { ...catalogRun.result!, total_return: returns[index], final_value: String(100000 + Number(returns[index]) * 100000) } }));
      return json({ experiment: { id: "experiment-random-browser", revision_id: "revision-catalog-mvp", kind: "random_baseline", name: request.name, spec: request, created_at: "2026-11-19T00:00:00Z", candidates: parameters.map((candidate, index) => ({ id: `candidate-random-${index}`, experiment_id: "experiment-random-browser", ordinal: index + 1, parameters: candidate, canonical_strategy: catalogCanonical, source_hash: "sha256:catalog-mvp", run_id: runs[index].id, created_at: "2026-11-19T00:00:00Z" })) }, runs }, 201);
    }
    if (url === "/api/v2/revisions/revision-catalog-mvp/backtest-runs") return json(init?.method === "POST" ? catalogRun : { items: [] }, init?.method === "POST" ? 201 : 200);
    if (url === "/api/v2/backtest-runs/run-catalog-mvp/decision-events") return json({ items: [] });
  }
  if (url === "/api/v2/canonical/authoring/apply") {
    const request = JSON.parse(String(init?.body ?? "{}")) as { operation?: V2AuthoringOperation; strategy?: CanonicalStrategyV2 };
    if (journey === "persisted-v2" && request.strategy && request.operation) {
      const strategy = structuredClone(request.strategy);
      const operation = request.operation;
      if (operation.kind === "update_program_group") {
        const group = strategy.definitions.groups.find((item) => item.id === operation.group_id)!;
        group.name = operation.name;
        strategy.definitions.asset_sets.find((item) => item.id === group.asset_set_ref)!.assets = operation.assets;
      } else if (operation.kind === "add_program_group") {
        strategy.definitions.groups.push({ id: operation.group_id, name: operation.name, asset_set_ref: operation.asset_set_id, description: "" });
        strategy.definitions.asset_sets.push({ id: operation.asset_set_id, assets: operation.assets });
      } else if (operation.kind === "remove_program_group") {
        const group = strategy.definitions.groups.find((item) => item.id === operation.group_id)!;
        strategy.definitions.groups = strategy.definitions.groups.filter((item) => item.id !== group.id);
        strategy.definitions.asset_sets = strategy.definitions.asset_sets.filter((item) => item.id !== group.asset_set_ref);
      } else if (operation.kind === "set_program_definitions") {
        strategy.definitions = operation.definitions;
      } else {
        return new Response(JSON.stringify({ detail: { code: "unexpected_operation", message: "Canvas group editing must use a group command." } }), { status: 422 });
      }
      if (stableJson(strategy.program) !== stableJson(persistedCanonical.program)) throw new Error("Canvas Group command replaced execution meaning.");
      const state = window as typeof window & { __RULETRADE_CANVAS_AUTHORING__?: Record<string, unknown> };
      state.__RULETRADE_CANVAS_AUTHORING__ = { operation, strategy };
      return new Response(JSON.stringify({ strategy, source_hash: `sha256:canvas-${++canvasOperationCount}` }), { headers: { "content-type": "application/json" } });
    }
    if (journey === "ui-authored-advanced" && advancedCase) {
      if (stableJson(request.operation) !== stableJson(advancedCase.operation)) return new Response(JSON.stringify({ detail: { code: "unexpected_operation", message: `The ${advancedCase.id} browser gesture produced a different operation.` } }), { status: 422, headers: { "content-type": "application/json" } });
      const state = window as typeof window & { __RULETRADE_ADVANCED_EQUIVALENCE__?: Record<string, unknown> };
      state.__RULETRADE_ADVANCED_EQUIVALENCE__ = { ...(state.__RULETRADE_ADVANCED_EQUIVALENCE__ ?? {}), caseId: advancedCase.id, operation: request.operation, appliedCanonical: advancedCase.expected_canonical };
      return new Response(JSON.stringify({ strategy: advancedCase.expected_canonical, source_hash: `sha256:${advancedCase.id}` }), { headers: { "content-type": "application/json" } });
    }
    const initialCommit = stableJson(request.operation) === stableJson(uiEquivalenceCase.operation);
    const rulesEdit = stableJson(request.operation) === stableJson(uiRulesEditOperation);
    if (!initialCommit && !rulesEdit) return new Response(JSON.stringify({ detail: { code: "unexpected_operation", message: "The browser gesture produced a different operation." } }), { status: 422, headers: { "content-type": "application/json" } });
    const state = window as typeof window & { __RULETRADE_UI_EQUIVALENCE__?: Record<string, unknown> };
    const appliedCanonical = rulesEdit ? uiRulesEditedCanonical : uiExpectedCanonical;
    state.__RULETRADE_UI_EQUIVALENCE__ = {
      ...(state.__RULETRADE_UI_EQUIVALENCE__ ?? {}),
      ...(rulesEdit ? { rulesOperation: request.operation, rulesAppliedCanonical: appliedCanonical } : { operation: request.operation, appliedCanonical }),
    };
    return new Response(JSON.stringify({ strategy: appliedCanonical, source_hash: rulesEdit ? "sha256:ui-rules-edited" : "sha256:ui-authored" }), { headers: { "content-type": "application/json" } });
  }
  if (journey === "persisted-v2" && url === "/api/v1/strategies/strategy-v2-browser/revisions" && init?.method === "POST") {
    const request = JSON.parse(String(init.body)) as { canonical_strategy: CanonicalStrategyV2; expected_parent_revision_id: string };
    const parent = canvasSavedDetail ?? persistedDetail;
    if (request.expected_parent_revision_id !== parent.current_revision.id) return new Response(JSON.stringify({ detail: { code: "stale_revision", message: "Stale Canvas revision." } }), { status: 409 });
    canvasSavedDetail = {
      strategy: { ...parent.strategy, current_revision_id: "revision-canvas-saved" },
      current_revision: { ...parent.current_revision, id: "revision-canvas-saved", parent_revision_id: parent.current_revision.id, canonical_strategy: request.canonical_strategy, source_hash: `sha256:canvas-${canvasOperationCount}` },
    };
    (window as typeof window & { __RULETRADE_CANVAS_SAVED__?: StrategyDetailV2 }).__RULETRADE_CANVAS_SAVED__ = canvasSavedDetail;
    return new Response(JSON.stringify({ created: true, strategy: canvasSavedDetail.strategy, revision: canvasSavedDetail.current_revision }), { status: 201, headers: { "content-type": "application/json" } });
  }
  if (journey === "persisted-v2" && url === "/api/v2/revisions/revision-canvas-saved/backtest-runs") return new Response(JSON.stringify({ items: [] }), { headers: { "content-type": "application/json" } });
  if (url === "/api/v1/strategies/strategy-ui-authored/revisions" && init?.method === "POST") {
    const request = JSON.parse(String(init.body ?? "{}")) as { canonical_strategy?: CanonicalStrategyV2 };
    const isInitial = stableJson(request.canonical_strategy) === stableJson(uiExpectedCanonical);
    const isRulesEdited = stableJson(request.canonical_strategy) === stableJson(uiRulesEditedCanonical);
    if (!isInitial && !isRulesEdited) return new Response(JSON.stringify({ detail: { code: "canonical_mismatch", message: "Saved Canonical differs from the UI equivalence fixture." } }), { status: 422, headers: { "content-type": "application/json" } });
    const revisionId = isRulesEdited ? "revision-ui-authored-3" : "revision-ui-authored-2";
    const sourceHash = isRulesEdited ? "sha256:ui-rules-edited" : "sha256:ui-authored";
    uiSavedDetail = uiPersistedDetail(revisionId, request.canonical_strategy!, sourceHash);
    const state = window as typeof window & { __RULETRADE_UI_EQUIVALENCE__?: Record<string, unknown> };
    state.__RULETRADE_UI_EQUIVALENCE__ = { ...(state.__RULETRADE_UI_EQUIVALENCE__ ?? {}), savedCanonical: request.canonical_strategy, savedRevision: revisionId };
    return new Response(JSON.stringify({ created: true, strategy: uiSavedDetail.strategy, revision: uiSavedDetail.current_revision }), { status: 201, headers: { "content-type": "application/json" } });
  }
  if (advancedCase && url === `/api/v1/strategies/strategy-advanced-${advancedCase.id}/revisions` && init?.method === "POST") {
    const request = JSON.parse(String(init.body ?? "{}")) as { canonical_strategy?: CanonicalStrategyV2 };
    if (stableJson(request.canonical_strategy) !== stableJson(advancedCase.expected_canonical)) return new Response(JSON.stringify({ detail: { code: "canonical_mismatch", message: `Saved ${advancedCase.id} Canonical differs from the backend fixture.` } }), { status: 422, headers: { "content-type": "application/json" } });
    advancedSavedDetail = advancedPersistedDetail(advancedCase.id, "revision-advanced-2", advancedCase.expected_canonical as unknown as CanonicalStrategyV2, `sha256:${advancedCase.id}`);
    const state = window as typeof window & { __RULETRADE_ADVANCED_EQUIVALENCE__?: Record<string, unknown> };
    state.__RULETRADE_ADVANCED_EQUIVALENCE__ = { ...(state.__RULETRADE_ADVANCED_EQUIVALENCE__ ?? {}), savedCanonical: request.canonical_strategy, savedRevision: "revision-advanced-2" };
    return new Response(JSON.stringify({ created: true, strategy: advancedSavedDetail.strategy, revision: advancedSavedDetail.current_revision }), { status: 201, headers: { "content-type": "application/json" } });
  }
  const uiRunMatch = url.match(/^\/api\/v2\/revisions\/(revision-ui-authored-[23])\/backtest-runs$/);
  if (uiRunMatch) {
    const run = { ...uiAuthoredRun, revision_id: uiRunMatch[1]! };
    return new Response(JSON.stringify(init?.method === "POST" ? run : { items: [] }), { status: init?.method === "POST" ? 201 : 200, headers: { "content-type": "application/json" } });
  }
  if (advancedCase && url === "/api/v2/revisions/revision-advanced-2/backtest-runs") return new Response(JSON.stringify(init?.method === "POST" ? advancedRun(advancedCase.id) : { items: [] }), { status: init?.method === "POST" ? 201 : 200, headers: { "content-type": "application/json" } });
  if (url.startsWith("/api/v2/canonical/strategies/execution-capability")) return new Response(JSON.stringify({ authoring_state: "committed", semantic_state: "valid", execution_state: "executable", provider_state: "available", runtime_state: "available", product_message: "Ready to test.", technical_detail: null, authorable: true, reference_valid: true, backend_lowerable: true, production_executable: true, reason: null }), { headers: { "content-type": "application/json" } });
  if (url === `/api/v2/revisions/${persistedRun.revision_id}/backtest-runs`) return new Response(JSON.stringify(init?.method === "POST" ? persistedRun : { items: [persistedRun] }), { status: init?.method === "POST" ? 201 : 200, headers: { "content-type": "application/json" } });
  if (url === `/api/v2/backtest-runs/${uiAuthoredRun.id}/decision-events`) return new Response(JSON.stringify({ items: [uiEvidenceSummary] }), { headers: { "content-type": "application/json" } });
  if (url === `/api/v2/backtest-runs/${uiAuthoredRun.id}/decision-events/${uiEvidenceSummary.id}`) return new Response(JSON.stringify({ ...uiEvidenceSummary, evidence: { kind: "final_targets", selected: ["QQQ"], targets: { QQQ: "1" } } }), { headers: { "content-type": "application/json" } });
  if (url === `/api/v2/backtest-runs/${persistedRun.id}/decision-events`) return new Response(JSON.stringify({ items: [evidenceSummary] }), { headers: { "content-type": "application/json" } });
  if (url === `/api/v2/backtest-runs/${persistedRun.id}/decision-events/${evidenceSummary.id}`) return new Response(JSON.stringify({ ...evidenceSummary, evidence: { kind: "final_targets", selected: ["QQQ"], targets: { QQQ: "1" } } }), { headers: { "content-type": "application/json" } });
  if (url.startsWith("/api/v1/assets/compare")) return new Response(JSON.stringify({ as_of: "2026-10-24", items: [] }), { headers: { "content-type": "application/json" } });
  if (url.startsWith("/api/v1/assets/")) {
    const symbol = decodeURIComponent(url.split("/api/v1/assets/")[1]!.split("?")[0]!);
    const row = assets.find((item) => item[0] === symbol) ?? assets[0];
    const series = Array.from({ length: 40 }, (_, index) => { const day = new Date(Date.UTC(2026, 8, 1 + index)); return { date: day.toISOString().slice(0, 10), adjusted_close: String(100 + index) }; });
    return new Response(JSON.stringify({ asset: { symbol: row[0], name: row[1], asset_type: row[2], data_status: "available", available_from: "2025-01-01", available_to: "2026-10-24" }, as_of: "2026-10-24", mode: "current", series, metrics: [{ id: "price", label: "Adjusted close", status: "available", value: "139", value_type: "money.usd" }, { id: "return", label: "126-observation return", status: "insufficient_history", reason: "Harness history is intentionally bounded." }], memberships: [], capabilities: [] }), { headers: { "content-type": "application/json" } });
  }
  if (url.startsWith("/api/v1/assets")) return new Response(JSON.stringify({ items: assets.map(([symbol, name, asset_type]) => ({ symbol, name, asset_type, data_status: "available", available_from: "2025-01-01", available_to: "2026-10-24" })) }), { headers: { "content-type": "application/json" } });
  return originalFetch(input, init);
};

const blank: CanonicalStrategyV2 = {
  api_version: "ruletrade.dev/strategy/v2", semantic_profile: "profile-a/daily-compositional-core@1",
  metadata: { name: "Browser Acceptance", description: "", tags: [] },
  definitions: { asset_sets: [{ id: "initial-assets", assets: [] }], groups: [], asset_axis: { name: "asset", domain_id: "initial-assets", coordinate_policy: "member_identity" } },
  operator_lock: {}, selection: null, predicate: null,
  program: { semantic_id: "program", clocks: [], initial_state: {}, formalizations: [], statements: [] },
};

const uiEquivalenceCase = equivalenceFixture.case;
const uiExpectedCanonical = uiEquivalenceCase.expected_canonical as CanonicalStrategyV2;
const uiRulesEditOperation: V2AuthoringOperation = {
  kind: "commit_single_asset_intent",
  investment_id: "investment-1",
  investment_name: "Investment",
  asset_set_id: "investment-1-assets",
  asset: "QQQ",
  timeframe: "daily",
  timing_meaning: "rebalance",
};
const uiExpectedProgram = uiExpectedCanonical.program!;
const uiRulesEditedCanonical: CanonicalStrategyV2 = {
  ...uiExpectedCanonical,
  program: {
    ...uiExpectedProgram,
    clocks: [{ ...uiExpectedProgram.clocks[0]!, id: "daily-close", timeframe: "daily" }],
    statements: uiExpectedProgram.statements.map((statement) => statement.kind === "allocate"
      ? { ...statement, clock_id: "daily-close" }
      : statement),
  },
};
const uiAuthoringBlank: CanonicalStrategyV2 = {
  ...blank,
  metadata: { name: "UI Authored Monthly QQQ", description: "", tags: [] },
  operator_lock: { compare: "1" },
  program: {
    semantic_id: "program",
    clocks: [{ id: "daily-close", timeframe: "daily", boundary: "close", timezone: "UTC", completed_only: true, terminal_boundary_policy: "not_due" }],
    initial_state: {}, formalizations: [],
    statements: [{ kind: "allocate", semantic_id: "initial-retain-allocation", method: "equal", clock_id: "daily-close", legs: [{ semantic_id: "initial-retain-leg", target: { semantic_id: "initial-retain-target", kind: "retain", ref: null }, weight: null }], minimum_weight: null, maximum_weight: null, cash_remainder_asset: null }],
  },
};

function uiPersistedDetail(revisionId: string, canonical: CanonicalStrategyV2, sourceHash: string): StrategyDetailV2 {
  return {
    strategy: { id: "strategy-ui-authored", name: canonical.metadata.name, created_at: "2026-11-05T00:00:00Z", updated_at: "2026-11-05T00:00:00Z", current_revision_id: revisionId, archived_at: null },
    current_revision: { id: revisionId, strategy_id: "strategy-ui-authored", parent_revision_id: revisionId === "revision-ui-authored-1" ? null : "revision-ui-authored-1", canonical_strategy: canonical, source_hash: sourceHash, schema_version: canonical.api_version, created_at: "2026-11-05T00:00:00Z" },
  };
}

const uiInitialDetail = uiPersistedDetail("revision-ui-authored-1", uiAuthoringBlank, "sha256:ui-blank");
let uiSavedDetail: StrategyDetailV2 | null = null;

function advancedPersistedDetail(caseId: string, revisionId: string, canonical: CanonicalStrategyV2, sourceHash: string): StrategyDetailV2 {
  return {
    strategy: { id: `strategy-advanced-${caseId}`, name: canonical.metadata.name, created_at: "2026-11-05T00:00:00Z", updated_at: "2026-11-05T00:00:00Z", current_revision_id: revisionId, archived_at: null },
    current_revision: { id: revisionId, strategy_id: `strategy-advanced-${caseId}`, parent_revision_id: revisionId === "revision-advanced-1" ? null : "revision-advanced-1", canonical_strategy: canonical, source_hash: sourceHash, schema_version: canonical.api_version, created_at: "2026-11-05T00:00:00Z" },
  };
}

const advancedAuthoringBlank: CanonicalStrategyV2 = {
  ...blank,
  metadata: { name: "Advanced UI Authored", description: "", tags: [] },
};
const advancedInitialDetail = (caseId: string) => advancedPersistedDetail(caseId, "revision-advanced-1", advancedAuthoringBlank, "sha256:advanced-blank");
let advancedSavedDetail: StrategyDetailV2 | null = null;

const persistedCanonical: CanonicalStrategyV2 = {
  ...blank,
  metadata: { ...blank.metadata, name: "Persisted V2 Journey" },
  definitions: {
    ...blank.definitions,
    asset_sets: [{ id: "growth-assets", assets: ["QQQ"] }],
    groups: [{ id: "growth", name: "Growth", asset_set_ref: "growth-assets", description: "" }],
    asset_axis: { name: "asset", domain_id: "growth", coordinate_policy: "member_identity" },
  },
  program: {
    semantic_id: "program", initial_state: {}, formalizations: [],
    clocks: [{ id: "monthly-close", timeframe: "monthly", boundary: "close", timezone: "UTC", completed_only: true }],
    statements: [{ kind: "allocate", semantic_id: "growth-allocation", method: "fixed", clock_id: "monthly-close", legs: [{ semantic_id: "growth-leg", target: { semantic_id: "growth-target", kind: "asset", ref: "QQQ" }, weight: 1 }], minimum_weight: null, maximum_weight: null, cash_remainder_asset: null }],
  },
};

const persistedDetail: StrategyDetailV2 = {
  strategy: { id: "strategy-v2-browser", name: "Persisted V2 Journey", created_at: "2026-11-02T00:00:00Z", updated_at: "2026-11-02T00:00:00Z", current_revision_id: "revision-v2-browser", archived_at: null },
  current_revision: { id: "revision-v2-browser", strategy_id: "strategy-v2-browser", parent_revision_id: null, canonical_strategy: persistedCanonical, source_hash: "sha256:browser-v2", schema_version: persistedCanonical.api_version, created_at: "2026-11-02T00:00:00Z" },
};

let canvasOperationCount = 0;
let canvasSavedDetail: StrategyDetailV2 | null = null;

const catalogCanonical: CanonicalStrategyV2 = {
  ...persistedCanonical,
  metadata: { ...persistedCanonical.metadata, name: "QQQ monthly", tags: ['ruletrade.catalog.v1:{"asset":"QQQ","catalog_id":"single_asset_periodic","name":"QQQ monthly","timeframe":"monthly","version":1}'] },
};
const catalogDetail: StrategyDetailV2 = {
  strategy: { id: "strategy-catalog-mvp", name: "QQQ monthly", created_at: "2026-11-18T00:00:00Z", updated_at: "2026-11-18T00:00:00Z", current_revision_id: "revision-catalog-mvp", archived_at: null },
  current_revision: { id: "revision-catalog-mvp", strategy_id: "strategy-catalog-mvp", parent_revision_id: null, canonical_strategy: catalogCanonical, source_hash: "sha256:catalog-mvp", schema_version: catalogCanonical.api_version, created_at: "2026-11-18T00:00:00Z" },
};
const catalogBootstrap = {
  strategy: {
    api_version: "ruletrade.dev/strategy/v1", metadata: { name: "Registry", description: "", tags: [] }, random_seed: 1,
    definitions: { asset_sets: [], groups: [], universes: [], parameters: [], state: [] },
    graph: { components: [], connections: [] }, entrypoints: [],
  },
  registry: { primitives: [] },
  validation: { valid: true, issues: [] },
};

const persistedRun: BacktestRunRecord = {
  id: "run-v2-browser", revision_id: "revision-v2-browser", status: "succeeded", run_config: { start_date: "2024-01-01", end_date: "2024-02-29", initial_cash: "100000", dataset_id: "filter-synthetic" },
  result: { initial_value: "100000", final_value: "110000", total_return: "0.1", total_orders: 1, total_fees: "1", equity_curve: [{ timestamp: "2024-01-01T00:00:00Z", value: "100000" }, { timestamp: "2024-02-29T00:00:00Z", value: "110000" }] }, error: null,
  provenance: { source_hash: "sha256:browser-v2", strategy_schema_version: persistedCanonical.api_version, application_version: "browser", build_commit: "browser-head", backend_id: "lean", engine_image: "lean:browser", dataset_id: "filter-synthetic", dataset_version: "browser-v1" },
  timings: { source_load_ms: 1, validation_ms: 1, compiler_ms: 1, codegen_ms: 1, csharp_compile_ms: 1, lean_execution_ms: 1, result_load_ms: 1, normalization_ms: 1, total_ms: 8 }, created_at: "2026-11-02T00:00:00Z", started_at: "2026-11-02T00:00:01Z", completed_at: "2026-11-02T00:00:08Z",
};

const catalogRun: BacktestRunRecord = {
  ...persistedRun,
  id: "run-catalog-mvp",
  revision_id: "revision-catalog-mvp",
  provenance: { ...persistedRun.provenance, source_hash: "sha256:catalog-mvp" },
};

const uiAuthoredRun: BacktestRunRecord = {
  ...persistedRun,
  id: "run-ui-authored",
  revision_id: "revision-ui-authored-2",
  provenance: { ...persistedRun.provenance, source_hash: "sha256:ui-authored" },
};

const advancedRun = (caseId: string): BacktestRunRecord => ({
  ...persistedRun,
  id: `run-advanced-${caseId}`,
  revision_id: "revision-advanced-2",
  provenance: { ...persistedRun.provenance, source_hash: `sha256:${caseId}` },
});

const evidenceSummary = { id: "decision-v2-browser", run_id: persistedRun.id, ordinal: 1, schema_version: 2 as const, session_id: "2024-02-29", phase: "portfolio_execution", kind: "final_targets", source_components: [{ role: "rebalance", component_id: "growth-allocation" }] };
const uiEvidenceSummary = { ...evidenceSummary, id: "decision-ui-authored", run_id: uiAuthoredRun.id, source_components: [{ role: "rebalance", component_id: "single-asset-allocation" }] };

function Harness() {
  const [canonical, setCanonical] = useState<CanonicalStrategyV2>(blank);
  const [draft, setDraft] = useState<ProgramWorkingDraft>(() => emptyProgramWorkingDraft("browser-acceptance"));
  const apply = (operation: V2AuthoringOperation) => {
    if (operation.kind !== "add_program_group") return;
    setCanonical((current) => ({
      ...current,
      definitions: {
        ...current.definitions,
        asset_sets: [...current.definitions.asset_sets.filter((item) => item.id !== operation.asset_set_id), { id: operation.asset_set_id, assets: operation.assets }],
        groups: [...current.definitions.groups.filter((item) => item.id !== operation.group_id), { id: operation.group_id, name: operation.name, asset_set_ref: operation.asset_set_id, description: "" }],
      },
    }));
  };
  return <SemanticProgramBuilderAdapter canonical={canonical} dirty={false} status="saved" message="Saved" initialView="blocky"
    onHome={() => undefined} apply={apply} save={() => undefined} undo={() => undefined} redo={() => undefined}
    canUndo={false} canRedo={false} working={() => undefined} run={() => undefined} executionCapability={null}
    workingDraft={draft} onWorkingDraftChange={(next) => { (window as typeof window & { __RULETRADE_BROWSER_DRAFT__?: ProgramWorkingDraft }).__RULETRADE_BROWSER_DRAFT__ = next; setDraft(next); }} />;
}

const blockyGroupHandoffCanonical: CanonicalStrategyV2 = {
  ...blank,
  metadata: { ...blank.metadata, name: "Blocky Group Handoff" },
  definitions: {
    asset_sets: [{ id: "group-1-assets", assets: ["QQQ", "VOO"] }],
    groups: [{ id: "group-1", name: "Group 1", asset_set_ref: "group-1-assets", description: "" }],
    asset_axis: { name: "asset", domain_id: "group-1-assets", coordinate_policy: "member_identity" },
  },
  program: {
    semantic_id: "program",
    clocks: [{ id: "daily-close", timeframe: "daily", boundary: "close", timezone: "UTC", completed_only: true }],
    initial_state: {},
    formalizations: [],
    statements: [],
  },
};

function BlockyGroupHandoffHarness() {
  const [canonical, setCanonical] = useState(blockyGroupHandoffCanonical);
  const [draft, setDraft] = useState<ProgramWorkingDraft>(() => ({
    ...emptyProgramWorkingDraft("blocky-group-handoff"),
    canvasBlocks: {
      "draft:start": { id: "draft:start", definitionId: "start-daily", label: "Every daily close", active: false, createdAt: "2026-11-08T00:00:00Z" },
      "draft:rebalance": { id: "draft:rebalance", definitionId: "rebalance", label: "Rebalance", active: false, createdAt: "2026-11-08T00:00:00Z" },
      "draft:group": { id: "draft:group", definitionId: "group-reference", label: "Group 1", active: false, objectRef: "group-1", createdAt: "2026-11-08T00:00:00Z" },
      "draft:weight": { id: "draft:weight", definitionId: "percentage", label: "100%", active: false, fieldValues: { VALUE: 100 }, createdAt: "2026-11-08T00:00:00Z" },
    },
    blockConnections: {
      "draft:start": { childId: "draft:start", parentId: null, inputName: null },
      "draft:rebalance": { childId: "draft:rebalance", parentId: "draft:start", inputName: "NEXT" },
      "draft:group": { childId: "draft:group", parentId: "draft:rebalance", inputName: "TARGET" },
      "draft:weight": { childId: "draft:weight", parentId: "draft:rebalance", inputName: "WEIGHT" },
    },
    blockPositions: {
      "draft:start": { x: 320, y: 160 },
      "draft:rebalance": { x: 320, y: 250 },
      "draft:group": { x: 560, y: 250 },
      "draft:weight": { x: 700, y: 250 },
    },
    blocklyWorkspace: {
      blocks: {
        languageVersion: 0,
        blocks: [{
          type: "rt_entry_start_daily",
          id: "native-start",
          x: 320,
          y: 160,
          data: JSON.stringify({ productId: "draft:start", definitionId: "start-daily" }),
          next: {
            block: {
                type: "rt_entry_rebalance",
                id: "native-rebalance",
                data: JSON.stringify({ productId: "draft:rebalance", definitionId: "rebalance" }),
                inputs: {
                  TARGET: {
                    block: {
                      type: "rt_entry_group_reference",
                      id: "native-group",
                      data: JSON.stringify({ productId: "draft:group", definitionId: "group-reference", objectRef: "group-1" }),
                    },
                  },
                  WEIGHT: {
                    block: {
                      type: "rt_entry_percentage",
                      id: "native-weight",
                      fields: { VALUE: 100 },
                      data: JSON.stringify({ productId: "draft:weight", definitionId: "percentage" }),
                    },
                  },
                },
              },
          },
        }],
      },
    },
  }));
  (window as typeof window & { __RULETRADE_BROWSER_DRAFT__?: ProgramWorkingDraft }).__RULETRADE_BROWSER_DRAFT__ = draft;
  (window as typeof window & { __RULETRADE_BROWSER_CANONICAL__?: CanonicalStrategyV2 }).__RULETRADE_BROWSER_CANONICAL__ = canonical;
  const prepareTest = (operation: V2AuthoringOperation | null) => {
    (window as typeof window & { __RULETRADE_BLOCKY_GROUP_HANDOFF__?: { operation: V2AuthoringOperation | null } }).__RULETRADE_BLOCKY_GROUP_HANDOFF__ = { operation };
    if (operation?.kind !== "set_program_investment") return;
    setCanonical((current) => ({
      ...current,
      program: current.program ? {
        ...current.program,
        statements: [{
          kind: "allocate",
          semantic_id: operation.semantic_id,
          method: operation.internal_allocation,
          clock_id: operation.clock_id,
          legs: [{ semantic_id: `${operation.semantic_id}-leg`, target: { semantic_id: `${operation.semantic_id}-target`, kind: operation.target_kind, ref: operation.target_ref }, weight: null }],
          minimum_weight: null,
          maximum_weight: null,
          cash_remainder_asset: null,
        }],
      } : null,
    }));
  };
  return <SemanticProgramBuilderAdapter canonical={canonical} dirty={false} status="saved" message="Saved" initialView="blocky"
    onHome={() => undefined} apply={() => undefined} save={() => undefined} undo={() => undefined} redo={() => undefined}
    canUndo={false} canRedo={false} working={() => undefined} run={() => undefined} prepareTest={prepareTest} executionCapability={null}
    workingDraft={draft} onWorkingDraftChange={(next) => setDraft(next)} />;
}


function BlockyFilterChooseBuyHarness() {
  const [canonical, setCanonical] = useState(blockyGroupHandoffCanonical);
  const filterSpec = JSON.stringify({
    version: 1,
    combination: "all",
    missingPolicy: "exclude",
    conditions: [{ id: "positive-126", metric: "trailing_return", lookbackObservations: 126, operator: "gt", value: 0, unit: "percent" }],
  });
  const [draft, setDraft] = useState<ProgramWorkingDraft>(() => {
    const blocks = {
      "draft:start-pipeline": { id: "draft:start-pipeline", definitionId: "start-daily", label: "Every daily close", active: false, createdAt: "2026-11-18T00:00:00Z" },
      "draft:buy-pipeline": { id: "draft:buy-pipeline", definitionId: "invest", label: "Buy", active: false, createdAt: "2026-11-18T00:00:00Z" },
      "draft:choose": { id: "draft:choose", definitionId: "top-n-assets", label: "Choose top N", active: false, fieldValues: { SHORTAGE: "CHOOSE_ALL" }, createdAt: "2026-11-18T00:00:00Z" },
      "draft:filter": { id: "draft:filter", definitionId: "filter-assets", label: "Filter to Subgroup", active: false, fieldValues: { FILTER_SPEC: filterSpec }, createdAt: "2026-11-18T00:00:00Z" },
      "draft:source": { id: "draft:source", definitionId: "group-reference", label: "Group 1", active: false, objectRef: "group-1", createdAt: "2026-11-18T00:00:00Z" },
      "draft:score": { id: "draft:score", definitionId: "candidate-return", label: "Candidate return", active: false, createdAt: "2026-11-18T00:00:00Z" },
      "draft:lookback": { id: "draft:lookback", definitionId: "trading-days", label: "63 trading days", active: false, fieldValues: { VALUE: 63 }, createdAt: "2026-11-18T00:00:00Z" },
      "draft:count": { id: "draft:count", definitionId: "number", label: "1", active: false, fieldValues: { VALUE: 1 }, createdAt: "2026-11-18T00:00:00Z" },
      "draft:amount": { id: "draft:amount", definitionId: "units-each", label: "1 unit each", active: false, fieldValues: { VALUE: 1 }, createdAt: "2026-11-18T00:00:00Z" },
    } satisfies ProgramWorkingDraft["canvasBlocks"];
    return {
      ...emptyProgramWorkingDraft("blocky-filter-choose-buy"),
      canvasBlocks: blocks,
      blockConnections: {
        "draft:start-pipeline": { childId: "draft:start-pipeline", parentId: null, inputName: null },
        "draft:buy-pipeline": { childId: "draft:buy-pipeline", parentId: "draft:start-pipeline", inputName: "NEXT" },
        "draft:choose": { childId: "draft:choose", parentId: "draft:buy-pipeline", inputName: "TARGET" },
        "draft:amount": { childId: "draft:amount", parentId: "draft:buy-pipeline", inputName: "AMOUNT" },
        "draft:filter": { childId: "draft:filter", parentId: "draft:choose", inputName: "ASSETS" },
        "draft:score": { childId: "draft:score", parentId: "draft:choose", inputName: "SCORE" },
        "draft:count": { childId: "draft:count", parentId: "draft:choose", inputName: "COUNT" },
        "draft:source": { childId: "draft:source", parentId: "draft:filter", inputName: "ASSETS" },
        "draft:lookback": { childId: "draft:lookback", parentId: "draft:score", inputName: "DURATION" },
      },
      blockPositions: Object.fromEntries(Object.keys(blocks).map((id, index) => [id, { x: 300 + index * 35, y: 130 + index * 40 }])),
      blocklyWorkspace: {
        blocks: {
          languageVersion: 0,
          blocks: [{
            type: "rt_entry_start_daily",
            id: "native-start-pipeline",
            x: 300,
            y: 130,
            data: JSON.stringify({ productId: "draft:start-pipeline", definitionId: "start-daily" }),
            next: { block: {
              type: "rt_entry_invest",
              id: "native-buy-pipeline",
              data: JSON.stringify({ productId: "draft:buy-pipeline", definitionId: "invest" }),
              inputs: {
                TARGET: { block: {
                  type: "rt_entry_top_n_assets",
                  id: "native-choose",
                  data: JSON.stringify({ productId: "draft:choose", definitionId: "top-n-assets", fieldValues: { SHORTAGE: "CHOOSE_ALL" } }),
                  inputs: {
                    ASSETS: { block: {
                      type: "rt_entry_filter_assets",
                      id: "native-filter",
                      data: JSON.stringify({ productId: "draft:filter", definitionId: "filter-assets", fieldValues: { FILTER_SPEC: filterSpec } }),
                      inputs: { ASSETS: { block: {
                        type: "rt_entry_group_reference",
                        id: "native-source",
                        data: JSON.stringify({ productId: "draft:source", definitionId: "group-reference", objectRef: "group-1" }),
                      } } },
                    } },
                    SCORE: { block: {
                      type: "rt_entry_candidate_return",
                      id: "native-score",
                      data: JSON.stringify({ productId: "draft:score", definitionId: "candidate-return" }),
                      inputs: { DURATION: { block: {
                        type: "rt_entry_trading_days",
                        id: "native-lookback",
                        fields: { VALUE: 63 },
                        data: JSON.stringify({ productId: "draft:lookback", definitionId: "trading-days" }),
                      } } },
                    } },
                    COUNT: { block: {
                      type: "math_number",
                      id: "native-count",
                      fields: { NUM: 1 },
                      data: JSON.stringify({ productId: "draft:count", definitionId: "number" }),
                    } },
                  },
                } },
                AMOUNT: { block: {
                  type: "rt_entry_units_each",
                  id: "native-amount",
                  fields: { VALUE: 1 },
                  data: JSON.stringify({ productId: "draft:amount", definitionId: "units-each" }),
                } },
              },
            } },
          }],
        },
      },
    };
  });
  (window as typeof window & { __RULETRADE_BROWSER_DRAFT__?: ProgramWorkingDraft }).__RULETRADE_BROWSER_DRAFT__ = draft;
  (window as typeof window & { __RULETRADE_BROWSER_CANONICAL__?: CanonicalStrategyV2 }).__RULETRADE_BROWSER_CANONICAL__ = canonical;
  const prepareTest = (operation: V2AuthoringOperation | null) => {
    (window as typeof window & { __RULETRADE_V2B02_HANDOFF__?: { operation: V2AuthoringOperation | null } }).__RULETRADE_V2B02_HANDOFF__ = { operation };
    if (operation?.kind !== "insert_program_statement") return;
    setCanonical((current) => ({
      ...current,
      program: current.program ? { ...current.program, statements: [...current.program.statements, operation.statement] } : null,
    }));
  };
  return <SemanticProgramBuilderAdapter canonical={canonical} dirty={false} status="saved" message="Saved" initialView="blocky"
    onHome={() => undefined} apply={() => undefined} save={() => undefined} undo={() => undefined} redo={() => undefined}
    canUndo={false} canRedo={false} working={() => undefined} run={() => undefined} prepareTest={prepareTest} executionCapability={null}
    workingDraft={draft} onWorkingDraftChange={(next) => setDraft(next)} />;
}


const branchFallbackCanonical: CanonicalStrategyV2 = {
  ...blank,
  metadata: { ...blank.metadata, name: "Branch and fallback distinction" },
  definitions: {
    ...blank.definitions,
    asset_sets: [{ id: "growth-assets", assets: ["QQQ", "SPY", "TLT", "IEF"] }],
    groups: [{ id: "growth", name: "Growth", asset_set_ref: "growth-assets", description: "" }],
  },
  program: {
    semantic_id: "program", initial_state: { regime: "active" }, formalizations: [],
    clocks: [{ id: "daily-close", timeframe: "daily", boundary: "close", timezone: "UTC", completed_only: true }],
    statements: [{
      kind: "select", semantic_id: "choose-growth", output_id: "selected-growth", clock_id: "daily-close",
      selection: {
        semantic_id: "growth-selection", universe_id: "growth", binding: { id: "candidate", domain_id: "growth" },
        eligibility: null,
        ranking: { semantic_id: "candidate-close", kind: "observe", operands: [], subject_kind: "candidate", binding_id: "candidate", subject_id: null, field: "close", basis: "adjusted", skip: 0, missing_policy: "require_all", minimum_count: 1, minimum_fraction: 1 },
        direction: "descending", count: 2, shortage_policy: "require_full", fallback_asset: "TLT",
      },
    }, {
      kind: "control", semantic_id: "explicit-control", clock_id: "daily-close",
      condition: { kind: "state_equals", semantic_id: "explicit-condition", state_key: "regime", expected: "active" },
      then_statements: [{ kind: "buy", semantic_id: "explicit-do", target: { semantic_id: "explicit-do-target", kind: "asset", ref: "QQQ" }, amount: { kind: "units_each", units: 1 }, clock_id: "daily-close" }],
      otherwise_statements: [{ kind: "buy", semantic_id: "explicit-otherwise", target: { semantic_id: "explicit-otherwise-target", kind: "asset", ref: "TLT" }, amount: { kind: "units_each", units: 1 }, clock_id: "daily-close" }],
      unknown_policy: "otherwise",
    }, {
      kind: "control", semantic_id: "omitted-control", clock_id: "daily-close",
      condition: { kind: "state_equals", semantic_id: "omitted-condition", state_key: "regime", expected: "waiting" },
      then_statements: [{ kind: "buy", semantic_id: "omitted-do", target: { semantic_id: "omitted-do-target", kind: "asset", ref: "SPY" }, amount: { kind: "units_each", units: 1 }, clock_id: "daily-close" }],
      otherwise_statements: [], unknown_policy: "retain",
    }, {
      kind: "allocate", semantic_id: "selected-allocation", method: "equal", clock_id: "daily-close",
      legs: [{ semantic_id: "selected-leg", target: { semantic_id: "selected-target", kind: "selection", ref: "selected-growth" }, weight: null }],
      minimum_weight: null, maximum_weight: null, cash_remainder_asset: null,
    }],
  },
};

function BranchFallbackHarness() {
  const [canonical, setCanonical] = useState(branchFallbackCanonical);
  const [draft, setDraft] = useState(() => emptyProgramWorkingDraft("browser-branch-fallback"));
  (window as typeof window & { __RULETRADE_BROWSER_CANONICAL__?: CanonicalStrategyV2 }).__RULETRADE_BROWSER_CANONICAL__ = canonical;
  const apply = (operation: V2AuthoringOperation) => {
    (window as typeof window & { __RULETRADE_V2B03_OPERATION__?: V2AuthoringOperation }).__RULETRADE_V2B03_OPERATION__ = operation;
    if (operation.kind !== "set_program_fallback") return;
    const update = (statements: NonNullable<CanonicalStrategyV2["program"]>["statements"]): NonNullable<CanonicalStrategyV2["program"]>["statements"] => statements.map((statement) => {
      if (statement.kind === "select" && statement.semantic_id === operation.semantic_id) return { ...statement, selection: { ...statement.selection, fallback_asset: operation.fallback_asset } };
      if (statement.kind === "control") return { ...statement, then_statements: update(statement.then_statements), otherwise_statements: update(statement.otherwise_statements) };
      if (statement.kind === "on_event") return { ...statement, statements: update(statement.statements) };
      return statement;
    });
    setCanonical((current) => ({ ...current, program: current.program ? { ...current.program, statements: update(current.program.statements) } : null }));
  };
  return <SemanticProgramBuilderAdapter canonical={canonical} dirty={false} status="saved" message="Saved" initialView="rules"
    onHome={() => undefined} apply={apply} save={() => undefined} undo={() => undefined} redo={() => undefined}
    canUndo={false} canRedo={false} working={() => undefined} run={() => undefined} executionCapability={null}
    workingDraft={draft} onWorkingDraftChange={setDraft} />;
}

const flowRemovalCanonical: CanonicalStrategyV2 = {
  ...blank,
  metadata: { ...blank.metadata, name: "Flow Removal" },
  definitions: {
    ...blank.definitions,
    asset_sets: [{ id: "growth-assets", assets: ["QQQ"] }, { id: "defense-assets", assets: ["TLT"] }],
    groups: [{ id: "growth", name: "Growth", asset_set_ref: "growth-assets", description: "" }, { id: "defense", name: "Defensive", asset_set_ref: "defense-assets", description: "" }],
  },
  program: { semantic_id: "program", initial_state: {}, formalizations: [], clocks: [{ id: "monthly-close", timeframe: "monthly", boundary: "close", timezone: "UTC", completed_only: true }], statements: [{
    kind: "allocate", semantic_id: "browser-split", method: "fixed", clock_id: "monthly-close", minimum_weight: null, maximum_weight: null, cash_remainder_asset: null,
    legs: [{ semantic_id: "growth-leg", target: { semantic_id: "growth-target", kind: "group", ref: "growth" }, weight: .7 }, { semantic_id: "defense-leg", target: { semantic_id: "defense-target", kind: "group", ref: "defense" }, weight: .3 }],
  }] },
};

function FlowRemovalHarness() {
  const [canonical, setCanonical] = useState(flowRemovalCanonical);
  const [draft, setDraft] = useState(() => emptyProgramWorkingDraft("browser-flow-removal"));
  (window as typeof window & { __RULETRADE_BROWSER_CANONICAL__?: CanonicalStrategyV2 }).__RULETRADE_BROWSER_CANONICAL__ = canonical;
  const apply = (operation: V2AuthoringOperation) => {
    if (operation.kind === "remove_program_investment_allocation") setCanonical((current) => ({ ...current, program: current.program ? { ...current.program, statements: current.program.statements.filter((statement) => statement.semantic_id !== operation.semantic_id) } : null }));
  };
  return <SemanticProgramBuilderAdapter canonical={canonical} dirty={false} status="saved" message="Saved" initialView="flow"
    onHome={() => undefined} apply={apply} save={() => undefined} undo={() => undefined} redo={() => undefined}
    canUndo={false} canRedo={false} working={() => undefined} run={() => undefined} executionCapability={null}
    workingDraft={draft} onWorkingDraftChange={(next) => { (window as typeof window & { __RULETRADE_BROWSER_DRAFT__?: ProgramWorkingDraft }).__RULETRADE_BROWSER_DRAFT__ = next; setDraft(next); }} />;
}

function PersistedJourneyHarness() {
  const [closed, setClosed] = useState(false);
  const [run, setRun] = useState<BacktestRunRecord | null>(null);
  if (run) return <ResultWorkspace run={run} strategyName="Persisted V2 Journey" onBack={() => setRun(null)} />;
  if (closed) return <button type="button" onClick={() => setClosed(false)}>Reopen Canvas</button>;
  return <V2StrategyEditor persisted={canvasSavedDetail ?? persistedDetail} onHome={() => setClosed(true)} onOpenRun={() => setRun(persistedRun)} />;
}

function UiAuthoredEquivalenceHarness() {
  const [open, setOpen] = useState(true);
  const [generation, setGeneration] = useState(0);
  if (!open) return <main aria-label="Strategy home"><h1>Strategies</h1><button type="button" onClick={() => { setGeneration((value) => value + 1); setOpen(true); }}>Reopen saved strategy</button></main>;
  return <V2StrategyEditor key={`${uiSavedDetail?.current_revision.id ?? "initial"}-${generation}`} persisted={uiSavedDetail ?? uiInitialDetail} onHome={() => setOpen(false)} />;
}

function AdvancedUiAuthoredEquivalenceHarness({ caseId }: { caseId: string }) {
  const [open, setOpen] = useState(true);
  const [generation, setGeneration] = useState(0);
  if (!open) return <main aria-label="Strategy home"><h1>Strategies</h1><button type="button" onClick={() => { setGeneration((value) => value + 1); setOpen(true); }}>Reopen saved strategy</button></main>;
  return <V2StrategyEditor key={`${advancedSavedDetail?.current_revision.id ?? "initial"}-${generation}`} persisted={advancedSavedDetail ?? advancedInitialDetail(caseId)} onHome={() => setOpen(false)} />;
}

if (journey === "catalog-mvp") window.history.replaceState(null, "", "/home");

createRoot(document.getElementById("root")!).render(journey === "catalog-mvp" ? <App /> : journey === "ui-authored-advanced" && advancedCase ? <AdvancedUiAuthoredEquivalenceHarness caseId={advancedCase.id} /> : journey === "ui-authored-equivalence" ? <UiAuthoredEquivalenceHarness /> : journey === "persisted-v2" ? <PersistedJourneyHarness /> : journey === "flow-removal" ? <FlowRemovalHarness /> : journey === "branch-fallback" ? <BranchFallbackHarness /> : journey === "blocky-filter-choose-buy" ? <BlockyFilterChooseBuyHarness /> : journey === "blocky-group-handoff" ? <BlockyGroupHandoffHarness /> : <Harness />);
