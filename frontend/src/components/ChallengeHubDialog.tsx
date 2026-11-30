import { useEffect, useMemo, useState } from "react";

import { ChallengeApiError, challengeApi, type ChallengeAttemptRecord, type ChallengeDefinition, type ChallengeFeedback, type ChallengeSubmissionRecord } from "../challengeApi";
import type { StrategyRecord } from "../strategyApi";
import { challengeProgress } from "../challengeProgress";
import {
  challengeActivityLabel,
  summarizeChallengeActivity,
  type ChallengeActivity,
} from "../challengeActivity";

const percent = (value: string | number) => new Intl.NumberFormat("en-US", {
  style: "percent", maximumFractionDigits: 2,
}).format(Number(value));

function constraintSummary(challenge: ChallengeDefinition): string[] {
  const constraints = challenge.policy.constraints;
  const items = [
    `Strategy families: ${constraints.allowed_catalog_ids.join(", ")}`,
  ];
  if (constraints.allowed_assets.length) items.push(`Assets: ${constraints.allowed_assets.join(", ")}`);
  for (const [key, value] of Object.entries(constraints.required_parameters)) {
    items.push(`${key}: ${String(value)}`);
  }
  if (constraints.max_total_orders !== null) items.push(`Maximum orders: ${constraints.max_total_orders}`);
  return items;
}

export function ChallengeHubDialog({ strategies, onClose, onCreateStrategy, onOpenStrategy, onOpenRun, onOpenSubmission, onReviseStrategy, onSelectChallenge, initialChallengeId = "", initialStrategyId = "", initialAttemptId = "", presentation = "dialog", kind, listOnly = false }: {
  strategies: StrategyRecord[];
  onClose: () => void;
  onCreateStrategy: (challenge: ChallengeDefinition) => void;
  onOpenStrategy: (strategyId: string) => void;
  onOpenRun: (runId: string) => void;
  onOpenSubmission: (submissionId: string) => void;
  onReviseStrategy: (strategyId: string, challengeId: string, feedback: string[]) => void;
  onSelectChallenge?: (challenge: ChallengeDefinition) => void;
  initialChallengeId?: string;
  initialStrategyId?: string;
  initialAttemptId?: string;
  presentation?: "dialog" | "page";
  kind?: "learning" | "competition";
  listOnly?: boolean;
}) {
  const [challenges, setChallenges] = useState<ChallengeDefinition[]>([]);
  const [selectedId, setSelectedId] = useState(initialChallengeId);
  const [revisionId, setRevisionId] = useState(() => strategies.find((item) => item.id === initialStrategyId)?.current_revision_id ?? strategies[0]?.current_revision_id ?? "");
  const [submissions, setSubmissions] = useState<ChallengeSubmissionRecord[]>([]);
  const [attempts, setAttempts] = useState<ChallengeAttemptRecord[]>([]);
  const [activity, setActivity] = useState<Record<string, ChallengeActivity>>({});
  const [state, setState] = useState<"loading" | "ready" | "submitting" | "error">("loading");
  const [error, setError] = useState("");
  const [latest, setLatest] = useState<ChallengeSubmissionRecord | null>(null);
  const [feedback, setFeedback] = useState<ChallengeFeedback[]>([]);

  useEffect(() => {
    let active = true;
    void challengeApi.list().then(({ items }) => {
      if (!active) return;
      const visible = kind ? items.filter((item) => item.kind === kind) : items;
      setChallenges(visible); setSelectedId((current) => visible.some((item) => item.id === current) ? current : visible[0]?.id ?? ""); setState("ready");
      void Promise.all(visible.map(async (challenge) => {
        const [submissionList, attemptList] = await Promise.all([
          challengeApi.submissions(challenge.id),
          challengeApi.attempts(challenge.id),
        ]);
        return [challenge.id, summarizeChallengeActivity(attemptList.items, submissionList.items)] as const;
      })).then((entries) => {
        if (active) setActivity(Object.fromEntries(entries));
      }).catch(() => {
        // Problem details remain usable even when an index progress summary cannot be loaded.
      });
    }).catch((reason) => {
      if (active) { setError(reason instanceof Error ? reason.message : "Challenges could not be loaded."); setState("error"); }
    });
    return () => { active = false; };
  }, [kind, listOnly]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    setLatest(null); setFeedback([]);
    void Promise.all([
      challengeApi.submissions(selectedId),
      challengeApi.attempts(selectedId),
    ]).then(([submissionList, attemptList]) => {
      if (!active) return;
      setSubmissions(submissionList.items);
      setAttempts(attemptList.items);
      setActivity((current) => ({
        ...current,
        [selectedId]: summarizeChallengeActivity(attemptList.items, submissionList.items),
      }));
    }).catch((reason) => {
      if (active) { setError(reason instanceof Error ? reason.message : "Challenge progress could not be loaded."); setState("error"); }
    });
    return () => { active = false; };
  }, [selectedId, listOnly, initialAttemptId]);

  useEffect(() => {
    const preferred = strategies.find((item) => item.id === initialStrategyId);
    if (preferred) setRevisionId(preferred.current_revision_id);
  }, [initialStrategyId, strategies]);

  const challenge = useMemo(
    () => challenges.find((item) => item.id === selectedId) ?? null,
    [challenges, selectedId],
  );
  const selectedStrategy = strategies.find((item) => item.current_revision_id === revisionId) ?? null;
  const latestStrategy = latest ? strategies.find((item) => item.current_revision_id === latest.revision_id) ?? null : null;
  const activeAttempt = selectedStrategy
    ? attempts.find((item) => item.id === initialAttemptId && item.strategy_id === selectedStrategy.id && item.status === "active")
      ?? attempts.find((item) => item.strategy_id === selectedStrategy.id && item.status === "active")
      ?? null
    : null;
  const progress = useMemo(
    () => latest ? challengeProgress(latest, submissions) : null,
    [latest, submissions],
  );

  const submit = async () => {
    if (!challenge || !revisionId) return;
    setState("submitting"); setError(""); setFeedback([]);
    try {
      const strategy = strategies.find((item) => item.current_revision_id === revisionId);
      const attemptId = activeAttempt?.id || (strategy
        ? (await challengeApi.startAttempt(challenge.id, strategy.id)).id
        : undefined);
      const execution = await challengeApi.submit(challenge.id, revisionId, attemptId);
      setLatest(execution.submission);
      setFeedback(execution.submission.feedback ?? []);
      const [refreshed, refreshedAttempts] = await Promise.all([
        challengeApi.submissions(challenge.id),
        challengeApi.attempts(challenge.id),
      ]);
      setSubmissions(refreshed.items);
      setAttempts(refreshedAttempts.items);
      setActivity((current) => ({
        ...current,
        [challenge.id]: summarizeChallengeActivity(refreshedAttempts.items, refreshed.items),
      }));
      setState("ready");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Submission could not be evaluated.");
      setFeedback(reason instanceof ChallengeApiError ? reason.feedback : []);
      setState("error");
    }
  };

  const pageTitle = kind === "learning" ? "Learning" : kind === "competition" ? "Competitions" : "Learning & Competition";
  const objectiveLabel = challenge
    ? `${challenge.policy.objective.direction} ${challenge.policy.objective.metric.replace("_", " ")}`
    : "";
  const challengeLabel = challenge?.kind === "competition" ? "Competition" : "Learning";

  return <div className={presentation === "page" ? "challenge-page" : "modal-backdrop detail-bt-backdrop"} role={presentation === "page" ? undefined : "presentation"}>
    <section className={presentation === "page" ? "page challenge-workspace problem-first-workspace" : "creation-picker detail-bt-dialog problem-first-workspace"} role={presentation === "page" ? "main" : "dialog"} aria-modal={presentation === "page" ? undefined : true} aria-labelledby="challenge-hub-title">
      <header className="problem-first-header">
        <div><span className="eyebrow">Problem-first strategy research</span><h2 id="challenge-hub-title">{pageTitle}</h2><p>Read the specification, build in the separate Builder, then submit one immutable saved version.</p></div>
        <button type="button" className={presentation === "page" ? "text-button" : "close-button"} aria-label={`Close ${pageTitle}`} onClick={onClose}>{presentation === "page" ? "← Home" : "×"}</button>
      </header>

      {state === "loading" ? <div className="page-state" role="status"><span className="loading-spinner" /><h3>Loading challenges…</h3></div> : <>
        {listOnly ? <section className="problem-index" aria-label="Problem selection">
          <div className="problem-index-heading"><div><span className="eyebrow">{kind === "competition" ? "Official events" : "Practice set"}</span><h3>{kind === "competition" ? "Choose a competition" : "Choose a problem"}</h3></div><p>{kind === "competition" ? "Each event fixes the objective, limits, dataset policy, and eligible strategy families." : "Each problem teaches one strategy concept through enforced constraints and reproducible evaluation."}</p></div>
          <div className="challenge-problem-list problem-card-grid">{challenges.map((item, index) => {
            const itemActivity = activity[item.id];
            return <button type="button" key={item.id} onClick={() => { if (onSelectChallenge) onSelectChallenge(item); else { setSelectedId(item.id); setState("ready"); setError(""); } }}>
              <span className="problem-number">{String(index + 1).padStart(3, "0")}</span>
              <span>{item.kind === "learning" ? "Learning problem" : "Competition"}</span>
              <strong>{item.title}</strong>
              <small>{item.description}</small>
              <footer><small>{item.difficulty}</small><small className={`challenge-activity ${itemActivity?.status ?? "loading"}`}>{itemActivity ? challengeActivityLabel(itemActivity) : "Loading progress…"}</small></footer>
            </button>;
          })}</div>
          {challenges.length === 0 && <div className="empty-state"><h3>No problems are available</h3><p>There is no active problem in this collection yet.</p></div>}
        </section> : challenge && <div className="problem-detail-layout">
          <main className="problem-specification">
            <nav className="problem-breadcrumb" aria-label="Problem location"><button type="button" className="text-button" onClick={onClose}>← {pageTitle}</button><span>/</span><span>{challenge.title}</span></nav>
            <section className="problem-title-block">
              <span className="eyebrow">{challenge.kind} · {challenge.difficulty} · policy v{challenge.policy.version}</span>
              <h1>{challenge.title}</h1>
              <p>{challenge.description}</p>
            </section>
            <section className="problem-section" aria-label="Challenge objective"><span className="eyebrow">Objective</span><h3>{objectiveLabel}</h3><p>Your submitted Revision is evaluated once through the official LEAN pipeline. The evaluation policy is not part of your strategy.</p></section>
            <section className="problem-section" aria-label="Challenge policy"><span className="eyebrow">Rules and constraints</span><ul>{constraintSummary(challenge).map((item) => <li key={item}>{item}</li>)}</ul></section>
            <section className="problem-section"><span className="eyebrow">Evaluation environment</span><dl className="problem-facts"><div><dt>Period</dt><dd>{challenge.policy.config.start_date} – {challenge.policy.config.end_date}</dd></div><div><dt>Dataset</dt><dd>{challenge.policy.config.dataset_id}</dd></div><div><dt>Policy</dt><dd>v{challenge.policy.version}</dd></div></dl></section>
          </main>

          <aside className="submission-studio" aria-label="Submission workspace">
            <div className="submission-studio-heading"><span className="eyebrow">Submission studio</span><h3>Build, save, submit</h3><p>Builder edits the strategy. This page only selects and evaluates a saved Revision.</p></div>
            {strategies.length ? <label className="submission-strategy-picker">Saved strategy<select aria-label="Challenge strategy" value={revisionId} onChange={(event) => setRevisionId(event.target.value)}>{strategies.map((item) => <option key={item.id} value={item.current_revision_id}>{item.name} · {item.current_revision_id.slice(0, 8)}</option>)}</select><small>Unsaved Builder work is never submitted.</small></label> : <section className="submission-step"><span>1</span><div><h4>Create a compliant strategy</h4><p>Start from the strategy families allowed by this problem.</p><button type="button" className="primary-button" onClick={() => onCreateStrategy(challenge)}>Create constrained strategy</button></div></section>}
            {strategies.length > 0 && <section className="submission-step"><span>1</span><div><h4>Prepare the strategy</h4><p>Create a constrained strategy or continue editing the selected one.</p><div className="dialog-actions"><button type="button" className="secondary-button" onClick={() => onCreateStrategy(challenge)}>Create for this problem</button>{selectedStrategy && <button type="button" className="text-button" onClick={() => onReviseStrategy(selectedStrategy.id, challenge.id, [])}>Edit in Builder</button>}</div></div></section>}
            {activeAttempt && selectedStrategy && <section className="attempt-resume-card" aria-label="Active challenge attempt"><span className="eyebrow">Work in progress</span><strong>{selectedStrategy.name}</strong><small>Attempt {activeAttempt.id.slice(0, 8)} · updated {new Date(activeAttempt.updated_at).toLocaleString()}</small><button type="button" className="text-button" onClick={() => onReviseStrategy(selectedStrategy.id, challenge.id, [])}>Resume saved attempt</button></section>}
            <section className="submission-step"><span>2</span><div><h4>Submit a saved version</h4><p>The exact Revision and policy version remain attached to the result.</p><button type="button" className="primary-button" disabled={!selectedStrategy || state === "submitting"} onClick={() => void submit()}>{state === "submitting" ? "Evaluating with LEAN…" : `Submit to ${challengeLabel}`}</button></div></section>

            {latest && <section className="submission-result" aria-label="Latest challenge result"><span className="eyebrow">Submission recorded</span><h3>{latest.eligible && latest.score !== null ? percent(latest.score) : "Not eligible"}</h3><p>{latest.eligible ? `Official score · Run ${latest.run_id.slice(0, 8)}` : latest.violations.join(" ")}</p>{progress && <div className={`challenge-progress ${progress.outcome}`}><strong>{progress.outcome === "improved" ? "Improved" : progress.outcome === "declined" ? "Moved away from the objective" : "Unchanged"} · {progress.delta > 0 ? "+" : ""}{percent(progress.delta)}</strong><small>Compared with Revision {progress.previous.revision_id.slice(0, 8)} of this same Strategy.</small>{progress.changes.length > 0 && <ul>{progress.changes.map((change) => <li key={change.parameter}>{change.parameter}: {JSON.stringify(change.before)} → {JSON.stringify(change.after)}</li>)}</ul>}</div>}<div className="dialog-actions"><button type="button" className="text-button" onClick={() => onOpenSubmission(latest.id)}>Open submission</button><button type="button" className="text-button" onClick={() => onOpenRun(latest.run_id)}>Open full result</button>{latestStrategy && <button type="button" className="primary-button" onClick={() => onReviseStrategy(latestStrategy.id, latest.challenge_id, feedback.map((item) => item.message))}>Revise and resubmit</button>}</div></section>}
            {feedback.length > 0 && <section className="challenge-feedback" aria-label="Challenge feedback"><span className="eyebrow">What to change next</span><h3>{feedback.some((item) => item.target === "execution" || item.target === "result") ? "Review execution constraints" : "Update the strategy inputs"}</h3><ul>{feedback.map((item, index) => <li key={`${item.code}-${item.parameter ?? index}`}><strong>{item.parameter ? `${item.parameter}: ` : ""}{item.message}</strong>{item.expected !== null && <small>Required: {JSON.stringify(item.expected)}{item.actual !== null ? ` · Submitted: ${JSON.stringify(item.actual)}` : ""}</small>}</li>)}</ul>{!latest && selectedStrategy && <button type="button" className="primary-button" onClick={() => onReviseStrategy(selectedStrategy.id, challenge.id, feedback.map((item) => item.message))}>Revise to qualify</button>}</section>}
            {error && <p className="form-error" role="alert">{error}</p>}
          </aside>

          {submissions.length > 0 && <section className="submission-history"><div className="problem-index-heading"><div><span className="eyebrow">Immutable history</span><h3>{challenge.kind === "competition" ? "Leaderboard" : "Attempts"}</h3></div><p>Every row remains pinned to its submitted Revision and official Run.</p></div><div className="experiment-table"><table><thead><tr><th>Rank</th><th>Revision</th><th>Score</th><th>Change</th><th>Eligible</th><th>Submission</th><th>Run</th></tr></thead><tbody>{submissions.map((item, index) => { const itemProgress = challengeProgress(item, submissions); return <tr key={item.id}><td>{item.eligible ? index + 1 : "—"}</td><td>{item.revision_id.slice(0, 8)}</td><td>{item.score === null ? "—" : percent(item.score)}</td><td>{itemProgress ? <span className={`attempt-change ${itemProgress.outcome}`}>{itemProgress.delta > 0 ? "+" : ""}{percent(itemProgress.delta)}</span> : "—"}</td><td>{item.eligible ? "Yes" : "No"}</td><td><button type="button" className="text-button" onClick={() => onOpenSubmission(item.id)}>{item.id.slice(0, 8)}</button></td><td><button type="button" className="text-button" onClick={() => onOpenRun(item.run_id)}>{item.run_id.slice(0, 8)}</button></td></tr>; })}</tbody></table></div></section>}
        </div>}
        {!listOnly && !challenge && <div className="empty-state"><h3>Problem not found</h3><p>This problem is unavailable or has been removed.</p></div>}
        {presentation === "dialog" && <footer><button type="button" className="secondary-button" onClick={onClose}>Close</button></footer>}
      </>}
    </section>
  </div>;
}
