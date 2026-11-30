import { useEffect, useMemo, useState } from "react";

import {
  researchExperimentApi,
  type ResearchExperimentRecord,
} from "../researchExperimentApi";

type ResearchAction = "detail" | "hidden" | "tests" | "forward";

const labels: Record<ResearchExperimentRecord["kind"], string> = {
  detail: "Detailed BT",
  hidden: "Hidden BT",
  robustness: "Robustness test",
  random_baseline: "Random baseline",
  forward: "Forward",
};

const purposes: Record<ResearchExperimentRecord["kind"], string> = {
  detail: "One accurate backtest with an explicit execution environment.",
  hidden: "Tune on visible calibration data, then evaluate one winner on held-out data.",
  robustness: "Measure sensitivity to timing and nearby assumptions.",
  random_baseline: "Separate strategy skill from luck under matched constraints.",
  forward: "Track what this saved version would have done after activation.",
};

const runIds = (experiment: ResearchExperimentRecord) =>
  experiment.candidates.flatMap((candidate) => candidate.run_id ? [candidate.run_id] : []);

export function StrategyResearchHub({ strategyId, currentRevisionId, onClose, onEditStrategy, onStart, onOpenRun, onOpenDetail, onOpenHidden, onOpenTest, presentation = "dialog" }: {
  strategyId: string;
  currentRevisionId: string;
  onClose: () => void;
  onEditStrategy?: () => void;
  onStart: (action: ResearchAction) => void;
  onOpenRun?: (runId: string) => void;
  onOpenDetail?: (experimentId: string) => void;
  onOpenHidden?: (experimentId: string) => void;
  onOpenTest?: (experimentId: string) => void;
  presentation?: "dialog" | "page";
}) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [experiments, setExperiments] = useState<ResearchExperimentRecord[]>([]);

  useEffect(() => {
    let active = true;
    void researchExperimentApi.listForStrategy(strategyId).then(({ items }) => {
      if (!active) return;
      setExperiments(items);
      setState("ready");
    }).catch((reason) => {
      if (!active) return;
      setError(reason instanceof Error ? reason.message : "Strategy research could not be loaded.");
      setState("error");
    });
    return () => { active = false; };
  }, [strategyId]);

  const officialRunCount = useMemo(
    () => experiments.reduce((total, experiment) => total + runIds(experiment).length, 0),
    [experiments],
  );
  const activeForward = experiments.find((experiment) =>
    experiment.kind === "forward" && experiment.revision_id === currentRevisionId
  );

  const start = (action: ResearchAction) => {
    if (presentation === "dialog") onClose();
    onStart(action);
  };

  const openExperiment = (experiment: ResearchExperimentRecord) => {
    if (experiment.kind === "detail" && onOpenDetail) return onOpenDetail(experiment.id);
    if (experiment.kind === "hidden" && onOpenHidden) return onOpenHidden(experiment.id);
    if ((experiment.kind === "robustness" || experiment.kind === "random_baseline") && onOpenTest) return onOpenTest(experiment.id);
    if (experiment.kind === "forward" && experiment.revision_id === currentRevisionId) return start("forward");
    const latestRunId = runIds(experiment).at(-1);
    if (latestRunId && onOpenRun) onOpenRun(latestRunId);
  };

  return <div className={presentation === "page" ? "strategy-research-page" : "modal-backdrop detail-bt-backdrop"} role={presentation === "page" ? undefined : "presentation"}>
    <section className={presentation === "page" ? "page research-portfolio" : "creation-picker detail-bt-dialog"} role={presentation === "page" ? "main" : "dialog"} aria-modal={presentation === "page" ? undefined : true} aria-labelledby="strategy-research-title">
      <header>
        <div><span className="eyebrow">Strategy research</span><h2 id="strategy-research-title">Evaluate, learn, improve</h2><p>Builder authors the strategy. Research tests a saved version. Every result should lead back to the rule or parameter you want to improve.</p></div>
        <button type="button" className={presentation === "page" ? "text-button" : "close-button"} aria-label="Close Research" onClick={onClose}>{presentation === "page" ? "← Strategy" : "×"}</button>
      </header>

      <section className="research-status" aria-label="Research status">
        <div><span className="eyebrow">Current saved version</span><strong>{currentRevisionId.slice(0, 8)}…</strong><small>New evaluations start here. Earlier evidence stays attached to the version that produced it.</small></div>
        <div><span className="eyebrow">Research history</span><strong>{experiments.length} saved studies · {officialRunCount} official Runs</strong><small>Quick Test stays in Builder and is not counted as durable research.</small></div>
        {onEditStrategy && <button type="button" className="secondary-button" onClick={onEditStrategy}>Edit strategy</button>}
      </section>

      <section aria-label="Research tools">
        <div className="research-section-heading"><div><span className="eyebrow">Choose the question</span><h3>What do you need to learn?</h3></div><p>The tools share LEAN and immutable Revisions, but they answer different questions.</p></div>
        <div className="research-tool-grid">
          <button type="button" className="research-tool-card" onClick={() => start("detail")}><span className="eyebrow">Execution</span><strong>Detailed BT</strong><p>How did this exact version perform under one explicit, realistic backtest configuration?</p><small>One Revision · one environment · one official Run</small></button>
          <button type="button" className="research-tool-card" onClick={() => start("hidden")}><span className="eyebrow">Overfitting control</span><strong>Hidden BT</strong><p>Which bounded parameter choice survives data that was withheld while tuning?</p><small>Visible calibration · one selected winner · hidden evaluation</small></button>
          <button type="button" className="research-tool-card" onClick={() => start("tests")}><span className="eyebrow">Causal confidence</span><strong>Tests</strong><p>Does the result depend on timing, nearby parameters, a particular asset, or luck?</p><small>Distributions, failure cases, and seeded random baselines</small></button>
          <button type="button" className="research-tool-card" onClick={() => start("forward")}><span className="eyebrow">After activation</span><strong>{activeForward ? "Open Forward" : "Activate Forward"}</strong><p>What would this pinned version have done using only observations available afterward?</p><small>Paper tracking · dated state · history is never rewritten</small></button>
        </div>
      </section>

      <section aria-label="Saved strategy research">
        <div className="research-section-heading"><div><span className="eyebrow">Versioned evidence</span><h3>Saved research</h3></div><p>Open a study to inspect its configuration, evidence, and source version.</p></div>
        {state === "loading" && <p role="status">Loading research history…</p>}
        {state === "error" && <p className="form-error" role="alert">{error}</p>}
        {state === "ready" && experiments.length === 0 && <div className="empty-state"><h3>No durable research yet</h3><p>Use Quick Test while editing. Start Detailed BT when you want a saved, reproducible evaluation.</p></div>}
        {state === "ready" && experiments.length > 0 && <div className="experiment-table research-history"><table><thead><tr><th>Study</th><th>Question</th><th>Strategy version</th><th>Official Runs</th><th></th></tr></thead><tbody>{experiments.map((experiment) => {
          const runs = runIds(experiment);
          const canOpen = experiment.kind !== "forward" || experiment.revision_id === currentRevisionId || runs.length > 0;
          return <tr key={experiment.id}>
            <td><strong>{experiment.name}</strong><br/><small>{labels[experiment.kind]}</small></td>
            <td><small>{purposes[experiment.kind]}</small></td>
            <td>{experiment.revision_id.slice(0, 8)}{experiment.revision_id === currentRevisionId ? " · current" : " · historical"}</td>
            <td>{runs.length}</td>
            <td>{canOpen ? <button type="button" className="text-button" onClick={() => openExperiment(experiment)}>{experiment.kind === "forward" ? "Open tracking" : "Open study"}</button> : <span className="muted-text">No observation yet</span>}</td>
          </tr>;
        })}</tbody></table></div>}
      </section>

      <aside className="research-loop" aria-label="Research feedback loop">
        <div><span className="eyebrow">Research feedback loop</span><strong>Result → Evidence → responsible rule → Builder → new saved version</strong><p>A good result is not the endpoint. Use its decisions and failure cases to make one supported change, then evaluate the new Revision without rewriting the old evidence.</p></div>
        {onEditStrategy && <button type="button" className="primary-button" onClick={onEditStrategy}>Return to Builder</button>}
      </aside>
      {presentation === "dialog" && <footer><button type="button" className="secondary-button" onClick={onClose}>Done</button></footer>}
    </section>
  </div>;
}
