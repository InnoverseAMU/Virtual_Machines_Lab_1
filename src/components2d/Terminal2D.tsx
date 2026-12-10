import { useRef, useState } from 'react';
import { findStageTerminalNetInfo, getStage } from '../core/circuit/stages';
import { getExperiment } from '../core/experiments/registry';
import type { TerminalId } from '../core/types';
import { useControlsStore } from '../stores/controlsStore';
import { useSessionStore } from '../stores/sessionStore';
import { useThemeStore } from '../stores/themeStore';
import { useWiringStore } from '../stores/wiringStore';
import { TERMINAL_SELECTED_COLOR } from '../theme/tokens';
import type { TerminalPos2D } from './layout2d';

interface Terminal2DProps {
  componentId: string;
  componentLabel: string;
  terminal: TerminalPos2D;
  displayLabel?: string;
  highlightedNetTerminals: Set<TerminalId> | null;
}

export function Terminal2D({
  componentId,
  componentLabel,
  terminal,
  displayLabel,
  highlightedNetTerminals,
}: Terminal2DProps) {
  const fullId = terminal.terminalId;
  const [hovered, setHovered] = useState(false);
  const lastPointerTypeRef = useRef<string>('mouse');

  const selectedTerminal = useWiringStore((s) => s.selectedTerminal);
  const hoveredTerminal = useWiringStore((s) => s.hoveredTerminal);
  const clickTerminal = useWiringStore((s) => s.clickTerminal);
  const setHoveredTerminal = useWiringStore((s) => s.setHoveredTerminal);
  const showTerminalLabels = useSessionStore((s) => s.showTerminalLabels);
  const experimentId = useSessionStore((s) => s.experimentId);
  const currentStageIndex = useSessionStore((s) => s.currentStageIndex);
  const mode = useSessionStore((s) => s.mode);
  const activeProbeLead = useSessionStore((s) => s.activeProbeLead);
  const placeProbeLead = useSessionStore((s) => s.placeProbeLead);
  const highlightedNetPinned = useSessionStore((s) => s.highlightedNetPinned);
  const setHighlightedNetIndex = useSessionStore((s) => s.setHighlightedNetIndex);
  const clearHighlightedNet = useSessionStore((s) => s.clearHighlightedNet);
  const resolvedTheme = useThemeStore((s) => s.resolved);
  const supplyOn = useControlsStore((s) => s.supplyOn);
  const controlValues = useControlsStore((s) => s.values);

  const isLearnMode = mode === 'learn';
  const isObserveMode = mode === 'observe';
  const isSelected = !isLearnMode && !isObserveMode && selectedTerminal === fullId;
  const isProbeA = controlValues['probe.a'] === fullId;
  const isProbeB = controlValues['probe.b'] === fullId;
  const isInspected = hovered || hoveredTerminal === fullId;

  const currentStage = getStage(getExperiment(experimentId), currentStageIndex);
  const isProbeClickActive = Boolean(
    currentStage.probeEnabled && activeProbeLead && !isLearnMode,
  );
  const shownLabel = displayLabel ?? terminal.name;
  const observeNetInfo = isObserveMode
    ? findStageTerminalNetInfo(currentStage, fullId)
    : null;

  const isNetHighlighted =
    highlightedNetTerminals !== null && highlightedNetTerminals.has(fullId);
  const isNetDimmed =
    highlightedNetTerminals !== null && !isNetHighlighted;

  const highlightColor = resolvedTheme === 'dark' ? '#38bdf8' : '#0284c7';

  let ringColor = resolvedTheme === 'dark' ? '#64748b' : '#475569';
  let fillColor = resolvedTheme === 'dark' ? '#0f172a' : '#ffffff';
  if (isSelected) {
    ringColor = TERMINAL_SELECTED_COLOR;
    fillColor = '#38bdf8';
  } else if (isProbeA) {
    ringColor = '#dc2626';
    fillColor = '#ef4444';
  } else if (isProbeB) {
    ringColor = '#1e293b';
    fillColor = '#64748b';
  } else if (isNetHighlighted || isInspected) {
    ringColor = highlightColor;
    fillColor = resolvedTheme === 'dark' ? '#0c4a6e' : '#e0f2fe';
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: terminal.x,
        top: terminal.y,
        transform: 'translate(-50%, -50%)',
        opacity: isNetDimmed ? 0.35 : 1,
        zIndex: isInspected || isSelected ? 30 : 20,
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        lastPointerTypeRef.current = e.pointerType;
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
      }}
    >
      <button
        type="button"
        aria-label={`${componentLabel} terminal ${shownLabel} (${terminal.label})`}
        onMouseEnter={() => {
          setHovered(true);
          setHoveredTerminal(fullId);
          if (isObserveMode && observeNetInfo && !highlightedNetPinned) {
            setHighlightedNetIndex(observeNetInfo.netIndex, false);
          }
        }}
        onMouseLeave={() => {
          setHovered(false);
          if (hoveredTerminal === fullId) {
            setHoveredTerminal(null);
          }
          if (isObserveMode && !highlightedNetPinned) {
            clearHighlightedNet();
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          const isTouch = lastPointerTypeRef.current !== 'mouse';
          if (isLearnMode) {
            if (isTouch) {
              setHoveredTerminal(hoveredTerminal === fullId ? null : fullId);
            }
            return;
          }
          if (isProbeClickActive && activeProbeLead) {
            placeProbeLead(activeProbeLead, fullId);
            if (isTouch) setHoveredTerminal(fullId);
            return;
          }
          if (isObserveMode) {
            if (observeNetInfo) {
              setHighlightedNetIndex(observeNetInfo.netIndex, true);
            }
            if (isTouch) {
              setHoveredTerminal(hoveredTerminal === fullId ? null : fullId);
            }
            return;
          }
          clickTerminal(fullId, supplyOn);
        }}
        className="group relative flex h-5 w-5 items-center justify-center rounded-full transition-transform hover:scale-125 focus:outline-none focus:ring-2 focus:ring-sky-400"
        style={{
          backgroundColor: fillColor,
          border: `2.5px solid ${ringColor}`,
          boxShadow: isSelected
            ? '0 0 0 3px rgba(56, 189, 248, 0.35)'
            : isNetHighlighted
              ? '0 0 0 3px rgba(56, 189, 248, 0.25)'
              : '0 1px 3px rgba(0,0,0,0.35)',
        }}
      >
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{
            backgroundColor:
              isSelected || isProbeA || isProbeB ? '#ffffff' : ringColor,
          }}
        />
      </button>

      {/* Probe badge */}
      {(isProbeA || isProbeB) && (
        <span
          className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 rounded px-1 text-[9px] font-bold text-white shadow"
          style={{ backgroundColor: isProbeA ? '#dc2626' : '#334155' }}
        >
          {isProbeA ? 'P+' : 'P−'}
        </span>
      )}

      {/* Persistent terminal label when Labels (L) is active */}
      {showTerminalLabels && !isInspected && (
        <span
          className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-1 py-0.25 text-[9px] font-bold shadow"
          style={{
            backgroundColor: 'var(--vml-tooltip-bg)',
            border: '1px solid var(--vml-tooltip-border)',
            color: 'var(--vml-tooltip-text)',
          }}
        >
          {shownLabel}
        </span>
      )}

      {/* Hover / selected tooltip */}
      {(isInspected || isSelected) && (
        <div
          className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md px-2 py-1 text-[10px] font-semibold shadow-lg"
          style={{
            backgroundColor: 'var(--vml-tooltip-bg)',
            border: '1px solid var(--vml-tooltip-border)',
            color: 'var(--vml-tooltip-text)',
          }}
        >
          <div>
            {componentId}.{shownLabel}
          </div>
          {terminal.label !== shownLabel && (
            <div className="text-[9px] font-normal opacity-80">
              {terminal.label}
            </div>
          )}
          {observeNetInfo && (
            <div className="text-[9px] font-normal text-sky-400">
              Net {observeNetInfo.netIndex + 1}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
