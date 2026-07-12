import { useCallback, useEffect, useRef, useState } from "react";
import type { ContentEvent, Guide, GuideProgress, GuideStep } from "../types";
import { guideSupportsUrl, guides } from "../guides";
import {
  back,
  createProgress,
  currentStep,
  isFirstStep,
  next,
  progressPercent,
  restart,
  skip,
  totalSteps,
} from "../services/step-engine";
import { loadProgress, recordFailure, saveProgress } from "../services/storage";
import { isSpeechSupported, speak, stopSpeaking } from "../services/speech";
import {
  ensureContentInjected,
  getActiveTab,
  onContentEvent,
  sendToContent,
} from "../messaging";

type Screen = "home" | "running";

function hasTarget(step: GuideStep): boolean {
  const t = step.target;
  return Boolean(
    t.ariaLabels?.length ||
      t.visibleTexts?.length ||
      t.roles?.length ||
      t.selectors?.length ||
      t.nearbyTexts?.length ||
      (t.dataAttributes && Object.keys(t.dataAttributes).length),
  );
}

export function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [guide, setGuide] = useState<Guide | null>(null);
  const [progress, setProgress] = useState<GuideProgress | null>(null);
  const [currentUrl, setCurrentUrl] = useState<string>("");
  const [notFound, setNotFound] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [injectFailed, setInjectFailed] = useState(false);
  const [autoRead, setAutoRead] = useState(false);

  const tabIdRef = useRef<number | null>(null);
  const guideRef = useRef<Guide | null>(null);
  const progressRef = useRef<GuideProgress | null>(null);
  guideRef.current = guide;
  progressRef.current = progress;

  const step = guide && progress ? currentStep(guide, progress) : null;
  const done = progress?.done ?? false;

  // --- persistence -------------------------------------------------------
  const persist = useCallback((p: GuideProgress) => {
    setProgress(p);
    void saveProgress(p);
  }, []);

  // --- content-script plumbing for the active step -----------------------
  const refreshTab = useCallback(async () => {
    const tab = await getActiveTab();
    tabIdRef.current = tab?.id ?? null;
    setCurrentUrl(tab?.url ?? "");
    return tab;
  }, []);

  const clearHighlight = useCallback(async () => {
    const tabId = tabIdRef.current;
    if (tabId != null) await sendToContent(tabId, { type: "CLEAR_HIGHLIGHT" });
  }, []);

  // When the active step changes, inject (if needed) and start watching it.
  useEffect(() => {
    if (screen !== "running" || !guide || !step) return;
    let cancelled = false;
    setNotFound(false);
    setNudge(false);
    (async () => {
      const tab = await refreshTab();
      if (cancelled || !tab?.id) return;
      const injected = await ensureContentInjected(tab.id);
      setInjectFailed(!injected);
      if (!injected) return;
      await sendToContent(tab.id, { type: "CLEAR_HIGHLIGHT" });
      await sendToContent(tab.id, { type: "WATCH_STEP", step });
      if (autoRead) speak(step.spokenInstruction ?? step.instruction);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, guide?.id, step?.id]);

  // --- completion events from the page -----------------------------------
  useEffect(() => {
    const unsubscribe = onContentEvent((event: ContentEvent) => {
      const g = guideRef.current;
      const p = progressRef.current;
      if (!g || !p) return;
      const active = currentStep(g, p);
      if (!active) return;

      if (event.type === "URL_CHANGED") {
        setCurrentUrl(event.url);
        return;
      }
      if (event.type === "STEP_COMPLETED" && event.stepId === active.id) {
        const check = active.completionCheck?.type;
        // Only auto-advance on reliable URL signals. For everything else we
        // never move on our own — we just nudge the user to press Next.
        if (check === "url_contains" || check === "url_not_contains") {
          advance();
        } else {
          setNudge(true);
        }
      }
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- controls ----------------------------------------------------------
  const startGuide = useCallback(
    async (g: Guide) => {
      stopSpeaking();
      const saved = await loadProgress(g.id);
      const p = saved && !saved.done ? saved : createProgress(g);
      setGuide(g);
      persist(p);
      setScreen("running");
      await refreshTab();
    },
    [persist, refreshTab],
  );

  const advance = useCallback(() => {
    const g = guideRef.current;
    const p = progressRef.current;
    if (!g || !p) return;
    stopSpeaking();
    void clearHighlight();
    persist(next(g, p));
    setNudge(false);
  }, [clearHighlight, persist]);

  const goBack = useCallback(() => {
    const g = guideRef.current;
    const p = progressRef.current;
    if (!g || !p) return;
    stopSpeaking();
    void clearHighlight();
    persist(back(g, p));
  }, [clearHighlight, persist]);

  const doSkip = useCallback(() => {
    const g = guideRef.current;
    const p = progressRef.current;
    if (!g || !p) return;
    stopSpeaking();
    void clearHighlight();
    persist(skip(g, p));
  }, [clearHighlight, persist]);

  const doRestart = useCallback(() => {
    const g = guideRef.current;
    if (!g) return;
    stopSpeaking();
    void clearHighlight();
    persist(restart(g));
  }, [clearHighlight, persist]);

  const stopGuide = useCallback(() => {
    stopSpeaking();
    void clearHighlight();
    const tabId = tabIdRef.current;
    if (tabId != null) void sendToContent(tabId, { type: "STOP_WATCH" });
    setScreen("home");
  }, [clearHighlight]);

  const showMe = useCallback(async () => {
    if (!step) return;
    const tab = await refreshTab();
    if (!tab?.id) return;
    const injected = await ensureContentInjected(tab.id);
    setInjectFailed(!injected);
    if (!injected) return;
    const label = step.expectedAction === "type" ? "Type here" : "Click here";
    const res = await sendToContent(tab.id, { type: "HIGHLIGHT", target: step.target, label });
    if (res.ok) {
      setNotFound(false);
    } else {
      setNotFound(true);
      void recordFailure({
        guideId: guide!.id,
        stepId: step.id,
        reason: res.ok ? "unknown" : res.error,
        url: tab.url ?? "",
        at: Date.now(),
      });
    }
  }, [step, guide, refreshTab]);

  const readAloud = useCallback(() => {
    if (!step) return;
    speak(step.spokenInstruction ?? step.instruction);
  }, [step]);

  // --- render ------------------------------------------------------------
  if (screen === "home") {
    return <HomeScreen onStart={startGuide} />;
  }

  if (!guide || !progress) return null;

  const percent = progressPercent(guide, progress);
  const stepNumber = Math.min(progress.currentStepIndex + 1, totalSteps(guide));
  const onSupportedPage =
    guide.supportedDomains.includes("*") || (!!currentUrl && guideSupportsUrl(guide, currentUrl));

  return (
    <main className="sg-panel" aria-label={guide.title}>
      <header className="sg-header">
        <h1 className="sg-title">{guide.title}</h1>
        <button className="sg-link" onClick={stopGuide} aria-label="Stop guide and go back to the list">
          Stop
        </button>
      </header>

      <div className="sg-progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="sg-progress__bar" style={{ width: `${percent}%` }} />
      </div>

      {done ? (
        <section className="sg-step">
          <p className="sg-stepcount">All steps done</p>
          <h2 className="sg-instruction" aria-live="polite">
            🎉 You finished “{guide.title}”. Well done!
          </h2>
          <div className="sg-actions">
            <button className="sg-btn sg-btn--primary" onClick={doRestart}>
              Start again
            </button>
            <button className="sg-btn" onClick={stopGuide}>
              Back to guides
            </button>
          </div>
        </section>
      ) : step ? (
        <section className="sg-step">
          <p className="sg-stepcount">
            Step {stepNumber} of {totalSteps(guide)}
          </p>
          <h2 className="sg-instruction" aria-live="polite">
            {step.instruction}
          </h2>

          {!onSupportedPage && !guide.supportedDomains.includes("*") && (
            <p className="sg-notice">
              Open <strong>{guide.supportedDomains[0]}</strong> in this tab to follow this guide.
            </p>
          )}

          {injectFailed && (
            <p className="sg-notice">
              I can’t work on this page. Open a normal website (like LinkedIn) and try again.
            </p>
          )}

          {notFound && (
            <div className="sg-fallback" role="alert">
              <p className="sg-fallback__title">I cannot find that button on this version of the page.</p>
              <p className="sg-fallback__body">{step.fallbackInstruction}</p>
              <div className="sg-actions">
                <button className="sg-btn" onClick={showMe}>
                  Try again
                </button>
                <button className="sg-btn" onClick={doSkip}>
                  Skip step
                </button>
              </div>
            </div>
          )}

          {nudge && !notFound && (
            <p className="sg-nudge" role="status">
              It looks like you did it. Press <strong>Next</strong> to continue.
            </p>
          )}

          {hasTarget(step) && (
            <button className="sg-btn sg-btn--show" onClick={showMe}>
              👁️ Show me
            </button>
          )}

          <div className="sg-controls">
            <button className="sg-btn" onClick={goBack} disabled={isFirstStep(progress)}>
              ◀ Back
            </button>
            <button className={`sg-btn sg-btn--primary${nudge ? " sg-btn--ready" : ""}`} onClick={advance}>
              Next ▶
            </button>
          </div>

          <div className="sg-controls sg-controls--secondary">
            <button className="sg-btn sg-btn--small" onClick={readAloud} disabled={!isSpeechSupported()}>
              🔊 Read aloud
            </button>
            <button className="sg-btn sg-btn--small" onClick={readAloud}>
              🔁 Repeat
            </button>
            <button className="sg-btn sg-btn--small" onClick={doSkip}>
              Skip
            </button>
          </div>

          <label className="sg-autoread">
            <input type="checkbox" checked={autoRead} onChange={(e) => setAutoRead(e.target.checked)} />
            Read each step out loud automatically
          </label>
        </section>
      ) : null}
    </main>
  );
}

function HomeScreen({ onStart }: { onStart: (g: Guide) => void }) {
  return (
    <main className="sg-panel sg-home">
      <h1 className="sg-title">StepGuide</h1>
      <p className="sg-subtitle">Pick a guide. I’ll show you one small step at a time.</p>
      <ul className="sg-guidelist">
        {guides.map((g) => (
          <li key={g.id}>
            <button className="sg-guidecard" onClick={() => onStart(g)}>
              <span className="sg-guidecard__title">{g.title}</span>
              <span className="sg-guidecard__desc">{g.description}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="sg-privacy">
        StepGuide never clicks, types, or sends anything for you. Everything stays on your device.
      </p>
    </main>
  );
}
