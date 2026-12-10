import { useEffect, useState } from 'react';
import type { LearnConditionStatus } from '../core/circuit/learn';
import {
  resolvePublicAssetUrl,
  type DiagramAsset,
} from '../core/experiments/assets';
import type { LearnStep } from '../core/types';

interface LearnPlayerProps {
  experimentTitle: string;
  stageTitle?: string;
  step: LearnStep;
  stepIndex: number;
  totalSteps: number;
  conditionStatus: LearnConditionStatus;
  showNumericReadouts: boolean;
  onToggleNumericReadouts: () => void;
  diagrams: DiagramAsset[];
  diagramPanelOpen: boolean;
  onToggleDiagram: () => void;
  learnFinished: boolean;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  onGotIt: () => void;
  onDoItForMe: () => void;
  onFinish: () => void;
  onReplay: () => void;
  onObserve: () => void;
  onTryYourself: () => void;
  onExit: () => void;
}

function EndCircuitDiagramPreview({
  diagrams,
  diagramPanelOpen,
  onToggleDiagram,
}: {
  diagrams: DiagramAsset[];
  diagramPanelOpen: boolean;
  onToggleDiagram: () => void;
}) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [diagrams]);

  if (diagrams.length === 0) return null;
  const safeIdx = Math.min(idx, diagrams.length - 1);
  const current = diagrams[safeIdx];

  return (
    <div
      className="space-y-1.5 rounded-xl p-2 text-xs"
      style={{
        backgroundColor: 'var(--vml-panel-hover)',
        border: '1px solid var(--vml-border)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold">
          This is the circuit diagram that we have built.
        </span>
        <button
          type="button"
          onClick={onToggleDiagram}
          className="shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold underline"
          style={{ color: 'var(--vml-accent)' }}
        >
          {diagramPanelOpen ? 'Hide viewer' : 'Expand (D)'}
        </button>
      </div>

      <div className="overflow-hidden rounded-lg bg-white/95 p-1">
        <img
          src={resolvePublicAssetUrl(current.src, import.meta.env.BASE_URL)}
          alt={current.alt}
          className="max-h-36 w-full object-contain"
        />
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span
          className="min-w-0 truncate"
          style={{ color: 'var(--vml-text-muted)' }}
          title={current.caption}
        >
          {current.caption}
        </span>
        {diagrams.length > 1 && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setIdx((i) => (i - 1 + diagrams.length) % diagrams.length)
              }
              aria-label="Previous circuit diagram"
              className="rounded px-1.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--vml-panel)',
                border: '1px solid var(--vml-border)',
              }}
            >
              ‹
            </button>
            <span className="font-mono text-[10px]">
              {safeIdx + 1}/{diagrams.length}
            </span>
            <button
              type="button"
              onClick={() => setIdx((i) => (i + 1) % diagrams.length)}
              aria-label="Next circuit diagram"
              className="rounded px-1.5 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--vml-panel)',
                border: '1px solid var(--vml-border)',
              }}
            >
              ›
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function LearnPlayer({
  experimentTitle,
  stageTitle,
  step,
  stepIndex,
  totalSteps,
  conditionStatus,
  showNumericReadouts,
  onToggleNumericReadouts,
  diagrams,
  diagramPanelOpen,
  onToggleDiagram,
  learnFinished,
  onNext,
  onBack,
  onSkip,
  onGotIt,
  onDoItForMe,
  onFinish,
  onReplay,
  onObserve,
  onTryYourself,
  onExit,
}: LearnPlayerProps) {
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;
  const showHiddenNumbersNote =
    !showNumericReadouts &&
    (step.completionCondition?.kind === 'no-load-ack' ||
      step.focus.includes('wm'));
  const nextDisabled = conditionStatus.hasCondition && !conditionStatus.met;

  return (
    <section
      aria-label="Guided walkthrough"
      className="pointer-events-auto absolute right-2 bottom-14 left-2 z-20 max-w-[calc(100%-1rem)] rounded-2xl p-3.5 shadow-2xl backdrop-blur-md md:right-auto md:bottom-3 md:left-3 md:w-[360px] md:max-w-[calc(100%-1.5rem)] md:p-4 dark:shadow-[0_0_28px_-8px_rgba(0,242,254,0.22)]"
      style={{
        backgroundColor: 'var(--vml-panel)',
        border: '1px solid var(--vml-border)',
        color: 'var(--vml-text)',
      }}
    >
      {learnFinished ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
              Walkthrough Complete
            </span>
            <button
              type="button"
              onClick={onExit}
              className="rounded-lg px-2 py-1 text-xs font-semibold opacity-80 hover:opacity-100"
            >
              Exit
            </button>
          </div>
          <h2 className="font-space text-sm font-bold md:text-base">
            {experimentTitle} Walkthrough Complete
          </h2>
          <p
            className="text-xs leading-relaxed"
            style={{ color: 'var(--vml-text-muted)' }}
          >
            You have completed the guided wiring, live instrument checks, and
            result calculations for this experiment.
          </p>
          <EndCircuitDiagramPreview
            diagrams={diagrams}
            diagramPanelOpen={diagramPanelOpen}
            onToggleDiagram={onToggleDiagram}
          />
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onObserve}
                className="rounded-lg px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--vml-panel-hover)',
                  border: '1px solid var(--vml-border)',
                }}
              >
                Observation mode
              </button>
              <button
                type="button"
                onClick={onTryYourself}
                className="rounded-lg px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--vml-accent)',
                  color: 'var(--vml-accent-text)',
                }}
              >
                Do it yourself (Self)
              </button>
            </div>
            <button
              type="button"
              onClick={onReplay}
              className="w-full rounded-lg px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--vml-panel-hover)',
                border: '1px solid var(--vml-border)',
              }}
            >
              Replay
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Header: progress + stage badge + exit */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span
                className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--vml-panel-hover)',
                  color: 'var(--vml-accent)',
                  border: '1px solid var(--vml-border)',
                }}
              >
                Step {stepIndex + 1} of {totalSteps}
              </span>
              {stageTitle && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--vml-panel-hover)',
                    color: 'var(--vml-text-muted)',
                  }}
                >
                  {stageTitle}
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {diagrams.length > 0 && (
                <button
                  type="button"
                  onClick={onToggleDiagram}
                  aria-pressed={diagramPanelOpen}
                  className="rounded-lg px-2 py-0.5 text-[11px] font-semibold transition"
                  style={{
                    backgroundColor: diagramPanelOpen
                      ? 'var(--vml-accent)'
                      : 'var(--vml-panel-hover)',
                    color: diagramPanelOpen
                      ? 'var(--vml-accent-text)'
                      : 'var(--vml-text)',
                    border: '1px solid var(--vml-border)',
                  }}
                >
                  Diagram (D)
                </button>
              )}
              <button
                type="button"
                onClick={onExit}
                className="rounded-lg px-2 py-0.5 text-xs font-semibold opacity-80 hover:opacity-100"
              >
                Exit (Esc)
              </button>
            </div>
          </div>

          <h2 className="font-space text-sm font-bold leading-snug md:text-base">
            {step.title}
          </h2>

          <p
            className="max-h-24 overflow-y-auto text-xs leading-relaxed md:max-h-32"
            style={{ color: 'var(--vml-text-muted)' }}
          >
            {step.why}
          </p>

          {isLast && (
            <EndCircuitDiagramPreview
              diagrams={diagrams}
              diagramPanelOpen={diagramPanelOpen}
              onToggleDiagram={onToggleDiagram}
            />
          )}

          {showHiddenNumbersNote && (
            <div
              className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[11px]"
              style={{
                backgroundColor: 'var(--vml-panel-hover)',
                border: '1px solid var(--vml-border)',
              }}
            >
              <span>Numeric readouts are currently hidden.</span>
              <button
                type="button"
                onClick={onToggleNumericReadouts}
                className="shrink-0 font-semibold underline"
                style={{ color: 'var(--vml-accent)' }}
              >
                Show numbers
              </button>
            </div>
          )}

          {conditionStatus.hasCondition && (
            <div
              className="space-y-2 rounded-xl p-2.5 text-xs"
              style={{
                backgroundColor: 'var(--vml-panel-hover)',
                border: conditionStatus.met
                  ? '1px solid #16a34a'
                  : '1px solid var(--vml-border)',
              }}
            >
              <div
                className={`text-[11px] leading-snug font-medium ${
                  conditionStatus.met ? 'text-emerald-400' : ''
                }`}
              >
                {conditionStatus.hint}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {step.completionCondition?.kind === 'no-load-ack' && (
                  <button
                    type="button"
                    disabled={!conditionStatus.canAcknowledge}
                    onClick={onGotIt}
                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Got it
                  </button>
                )}
                {!conditionStatus.met && (
                  <button
                    type="button"
                    onClick={onDoItForMe}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--vml-panel)',
                      border: '1px solid var(--vml-border)',
                    }}
                  >
                    Do it for me
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={isFirst}
                onClick={onBack}
                className="rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--vml-panel-hover)',
                  border: '1px solid var(--vml-border)',
                }}
              >
                ← Back
              </button>

              {!isLast && (
                <button
                  type="button"
                  onClick={onSkip}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--vml-panel-hover)',
                    border: '1px solid var(--vml-border)',
                  }}
                >
                  Skip step
                </button>
              )}
            </div>

            {isLast ? (
              <button
                type="button"
                onClick={onFinish}
                className="rounded-lg px-3.5 py-1.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--vml-accent)',
                  color: 'var(--vml-accent-text)',
                }}
              >
                Finish
              </button>
            ) : (
              <button
                type="button"
                disabled={nextDisabled}
                onClick={onNext}
                className="rounded-lg px-3.5 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--vml-accent)',
                  color: 'var(--vml-accent-text)',
                }}
              >
                Next →
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
