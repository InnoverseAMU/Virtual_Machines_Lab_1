import { findMeterReading, isSupplySwitchOn } from '../core/physics/evaluate';
import { resolveScrambledTerminalLabels } from '../core/phasor/ex3_5Scramble';
import type {
  BaseConnectionState,
  ComponentInstance,
  ComponentType,
  ControlDef,
  MeterReading,
  PhysicsSolveOutput,
  TerminalId,
} from '../core/types';
import { useControlsStore } from '../stores/controlsStore';
import { useSessionStore } from '../stores/sessionStore';
import { useThemeStore } from '../stores/themeStore';
import { getComponentRect2D, getComponentTerminals2D } from './layout2d';
import { Terminal2D } from './Terminal2D';

interface ComponentCard2DProps {
  instance: ComponentInstance;
  controlsDef: ControlDef[];
  labOutput?: PhysicsSolveOutput;
  connectionState?: BaseConnectionState;
  controlsLocked?: boolean;
  isFocused?: boolean;
  highlightedNetTerminals: Set<TerminalId> | null;
}

const TYPE_BADGES: Record<ComponentType, string> = {
  acSupply: '1φ AC',
  acSupply3ph: '3φ AC',
  dcSupply: 'DC',
  potDivider: 'POT DIV',
  variac1ph: '1φ VARIAC',
  variac3ph: '3φ VARIAC',
  wattmeter: 'WATTMETER',
  transformer1ph: '1φ XFMR',
  transformer3ph: '3φ XFMR',
  transformer3phTrue: '3φ XFMR',
  transformerCenterTap: 'CT XFMR',
  transformerTeaser: 'TEASER',
  inductionMotor3ph: '3φ MOTOR',
  currentTransformer: 'CT',
  selectorSwitch: 'SELECTOR',
  voltmeter: 'VOLTMETER',
  probeVoltmeter: 'DMM PROBE',
  ammeter: 'AMMETER',
  lampLoad: 'LAMP BANK',
  rheostat: 'RHEOSTAT',
};

function AnalogGauge2D({
  value,
  max,
  unit,
  isDark,
}: {
  value: number;
  max: number;
  unit: string;
  isDark: boolean;
}) {
  const safeMax = Math.max(1, max);
  const ratio = Math.max(-0.08, Math.min(1.08, value / safeMax));
  const angleDeg = -55 + ratio * 110;

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 100 56" className="h-10 w-20 overflow-visible">
        <path
          d="M 12 48 A 38 38 0 0 1 88 48"
          fill="none"
          stroke={isDark ? '#334155' : '#cbd5e1'}
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M 12 48 A 38 38 0 0 1 88 48"
          fill="none"
          stroke={isDark ? '#38bdf8' : '#0284c7'}
          strokeWidth="2"
          strokeDasharray="3 5"
        />
        <g transform={`translate(50, 48) rotate(${angleDeg})`}>
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="-34"
            stroke="#ef4444"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="0" cy="0" r="3.5" fill={isDark ? '#e2e8f0' : '#1e293b'} />
        </g>
      </svg>
      <div
        className=" -mt-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
        style={{
          backgroundColor: isDark ? 'rgba(15,23,42,0.8)' : 'rgba(241,245,249,0.95)',
          color: isDark ? '#38bdf8' : '#0369a1',
        }}
      >
        {Number.isFinite(value) ? value.toFixed(value >= 100 ? 1 : 2) : '0.00'} {unit}
      </div>
    </div>
  );
}

export function ComponentCard2D({
  instance,
  controlsDef,
  labOutput,
  connectionState,
  controlsLocked = false,
  isFocused = false,
  highlightedNetTerminals,
}: ComponentCard2DProps) {
  const values = useControlsStore((s) => s.values);
  const mcbTripped = useControlsStore((s) => s.mcbTripped);
  const lampStates = useControlsStore((s) => s.lampStates);
  const setControlValue = useControlsStore((s) => s.setControlValue);
  const toggleLampIndex = useControlsStore((s) => s.toggleLampIndex);
  const sessionSeed = useSessionStore((s) => s.sessionSeed);
  const identifiedPairs = useSessionStore((s) => s.identifiedPairs);
  const identifiedPhases = useSessionStore((s) => s.identifiedPhases);
  const activeProbeLead = useSessionStore((s) => s.activeProbeLead);
  const setActiveProbeLead = useSessionStore((s) => s.setActiveProbeLead);
  const mode = useSessionStore((s) => s.mode);
  const resolvedTheme = useThemeStore((s) => s.resolved);

  const isDark = resolvedTheme === 'dark';
  const rect = getComponentRect2D(instance);
  const terminals = getComponentTerminals2D(instance);
  const supplyIsOn = isSupplySwitchOn(values);

  const scrambledMap =
    instance.type === 'transformer3ph'
      ? resolveScrambledTerminalLabels(
          sessionSeed,
          identifiedPairs,
          identifiedPhases.length === 3,
        )
      : undefined;

  const terminalBottomReserve =
    terminals.length === 0
      ? 8
      : (terminals[0]?.rowCount ?? 1) * 26 + 18;

  const renderBody = () => {
    switch (instance.type) {
      case 'acSupply':
      case 'acSupply3ph':
      case 'dcSupply': {
        const swDef = controlsDef.find(
          (c) => c.componentId === instance.id && c.kind === 'switch',
        );
        const swId =
          swDef?.id ??
          (instance.type === 'acSupply3ph'
            ? 'sup3.switch'
            : instance.type === 'dcSupply'
              ? 'dcSupply.switch'
              : 'sup.switch');
        const on = Boolean(values[swId]);
        return (
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              disabled={controlsLocked}
              onClick={() => setControlValue(swId, !on)}
              className="rounded-md px-3 py-1 text-[11px] font-bold shadow transition disabled:cursor-not-allowed disabled:opacity-50"
              style={{
                backgroundColor: mcbTripped
                  ? '#dc2626'
                  : on
                    ? '#16a34a'
                    : isDark
                      ? '#334155'
                      : '#e2e8f0',
                color: mcbTripped || on ? '#ffffff' : 'var(--vml-text)',
              }}
            >
              {mcbTripped ? 'TRIPPED (Reset)' : on ? 'MCB ON' : 'MCB OFF'}
            </button>
          </div>
        );
      }

      case 'variac1ph':
      case 'variac3ph': {
        const knobDef = controlsDef.find(
          (c) => c.componentId === instance.id && c.kind === 'knob',
        );
        const controlId = knobDef?.id ?? `${instance.id}.knob`;
        const minV = knobDef?.kind === 'knob' ? knobDef.min : 0;
        const maxV = knobDef?.kind === 'knob' ? knobDef.max : 270;
        const stepV = knobDef?.kind === 'knob' ? knobDef.step : 1;
        const v = Number(values[controlId] ?? 0);
        return (
          <div className="flex w-full flex-col items-center gap-1 px-2">
            <div className="font-mono text-xs font-bold text-sky-400">
              {v.toFixed(1)} V
            </div>
            <input
              type="range"
              min={minV}
              max={maxV}
              step={stepV}
              value={v}
              disabled={controlsLocked}
              onChange={(e) => setControlValue(controlId, Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
        );
      }

      case 'potDivider': {
        const pDef = controlsDef.find(
          (c) => c.componentId === instance.id && c.kind === 'knob',
        );
        const pId = pDef?.id ?? 'pot.p';
        const p = Number(values[pId] ?? 0);
        const damaged = Boolean(labOutput?.outputs?.potDamaged);
        return (
          <div className="flex w-full flex-col items-center gap-1 px-2">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold">
              <span>Tap: {(p * 100).toFixed(0)}%</span>
              {damaged && (
                <span className="rounded bg-red-600 px-1 text-[9px] text-white">
                  OVERLOAD
                </span>
              )}
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={p}
              disabled={controlsLocked}
              onChange={(e) => setControlValue(pId, Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
        );
      }

      case 'voltmeter':
      case 'ammeter': {
        const reading: MeterReading | undefined = findMeterReading(
          labOutput,
          instance.id,
        );
        const rangeDef = controlsDef.find(
          (c) => c.id === `${instance.id}.range` && c.kind === 'selector',
        );
        const activeRange =
          rangeDef && values[rangeDef.id] !== undefined
            ? Number(values[rangeDef.id])
            : Number(instance.params.range ?? (instance.type === 'voltmeter' ? 300 : 10));
        const val = reading?.shownValue ?? 0;
        const unit = reading?.unit ?? (instance.type === 'voltmeter' ? 'V' : 'A');
        return (
          <AnalogGauge2D
            value={val}
            max={activeRange}
            unit={unit}
            isDark={isDark}
          />
        );
      }

      case 'wattmeter': {
        const reading = findMeterReading(labOutput, instance.id);
        const vRange = Number(
          values[`${instance.id}.vRange`] ?? instance.params.vRange ?? 300,
        );
        const iRange = Number(
          values[`${instance.id}.iRange`] ?? instance.params.iRange ?? 10,
        );
        const pf = Number(instance.params.pf ?? 1.0);
        const maxW = Math.max(100, vRange * iRange * pf);
        return (
          <div className="flex flex-col items-center gap-0.5">
            <AnalogGauge2D
              value={reading?.shownValue ?? 0}
              max={maxW}
              unit={reading?.unit ?? 'W'}
              isDark={isDark}
            />
            <div className="text-[9px] opacity-70">
              {vRange}V / {iRange}A
            </div>
          </div>
        );
      }

      case 'probeVoltmeter': {
        const reading = findMeterReading(labOutput, instance.id);
        const val = reading?.shownValue ?? 0;
        const canPlace = mode !== 'learn';
        return (
          <div className="flex flex-col items-center gap-1">
            <div
              className="rounded px-2 py-0.5 font-mono text-xs font-bold"
              style={{
                backgroundColor: isDark ? '#020617' : '#e2e8f0',
                color: isDark ? '#22d3ee' : '#0369a1',
              }}
            >
              {val.toFixed(1)} V
            </div>
            {canPlace && (
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setActiveProbeLead(activeProbeLead === 'a' ? null : 'a')
                  }
                  className="rounded px-1.5 py-0.5 text-[9px] font-bold transition"
                  style={{
                    backgroundColor:
                      activeProbeLead === 'a' ? '#dc2626' : 'rgba(220,38,38,0.18)',
                    color: activeProbeLead === 'a' ? '#fff' : '#ef4444',
                  }}
                >
                  P+
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveProbeLead(activeProbeLead === 'b' ? null : 'b')
                  }
                  className="rounded px-1.5 py-0.5 text-[9px] font-bold transition"
                  style={{
                    backgroundColor:
                      activeProbeLead === 'b' ? '#334155' : 'rgba(100,116,139,0.2)',
                    color: activeProbeLead === 'b' ? '#fff' : 'var(--vml-text)',
                  }}
                >
                  P−
                </button>
              </div>
            )}
          </div>
        );
      }

      case 'lampLoad': {
        const stepsDef = controlsDef.find(
          (c) => c.componentId === instance.id && c.kind === 'steps',
        );
        const stepsId = stepsDef?.id ?? `${instance.id}.lamps`;
        const swDef = controlsDef.find(
          (c) => c.componentId === instance.id && c.kind === 'switch',
        );
        const swOn = supplyIsOn && (swDef ? Boolean(values[swDef.id]) : true);
        const maxLamps =
          stepsDef?.kind === 'steps' ? stepsDef.max : lampStates.length || 12;
        const lit = swOn && Boolean(connectionState?.loadConnected);
        return (
          <div className="grid grid-cols-6 gap-1 px-2">
            {Array.from({ length: Math.min(maxLamps, 12) }).map((_, idx) => {
              const on = Boolean(lampStates[idx]);
              const glowing = on && lit;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={controlsLocked}
                  onClick={() => toggleLampIndex(idx, stepsId)}
                  title={`Lamp ${idx + 1}: ${on ? 'ON' : 'OFF'}`}
                  className="h-3.5 w-3.5 rounded-full border transition disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: glowing
                      ? '#facc15'
                      : on
                        ? '#ca8a04'
                        : isDark
                          ? '#1e293b'
                          : '#e2e8f0',
                    borderColor: glowing
                      ? '#fef08a'
                      : isDark
                        ? '#475569'
                        : '#94a3b8',
                    boxShadow: glowing
                      ? '0 0 8px rgba(250, 204, 21, 0.85)'
                      : undefined,
                  }}
                />
              );
            })}
          </div>
        );
      }

      case 'rheostat': {
        const swDef = controlsDef.find(
          (c) => c.componentId === instance.id && c.kind === 'switch',
        );
        const rDef = controlsDef.find(
          (c) => c.componentId === instance.id && c.kind === 'knob',
        );
        const swId = swDef?.id ?? `${instance.id}.switch`;
        const rId = rDef?.id ?? `${instance.id}.R`;
        const minR = rDef?.kind === 'knob' ? rDef.min : 3;
        const maxR = rDef?.kind === 'knob' ? rDef.max : 100;
        const stepR = rDef?.kind === 'knob' ? rDef.step : 0.5;
        const rVal = Number(values[rId] ?? 100);
        const on = Boolean(values[swId]);
        return (
          <div className="flex w-full flex-col items-center gap-1 px-2">
            <div className="flex w-full items-center justify-between text-[10px] font-bold">
              <button
                type="button"
                disabled={controlsLocked}
                onClick={() => setControlValue(swId, !on)}
                className="rounded px-1.5 py-0.5 text-[9px] text-white"
                style={{ backgroundColor: on ? '#16a34a' : '#475569' }}
              >
                {on ? 'IN' : 'OUT'}
              </button>
              <span className="font-mono">{rVal.toFixed(1)} Ω</span>
            </div>
            <input
              type="range"
              min={minR}
              max={maxR}
              step={stepR}
              value={rVal}
              disabled={controlsLocked}
              onChange={(e) => setControlValue(rId, Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
        );
      }

      case 'selectorSwitch': {
        const selDef = controlsDef.find(
          (c) => c.componentId === instance.id && c.kind === 'selector',
        );
        const ctrlId = selDef?.id ?? `${instance.id}.pos`;
        const posVal = String(values[ctrlId] ?? 'B');
        const opts =
          selDef?.kind === 'selector' ? selDef.options.map(String) : ['B', 'C'];
        const lockedBySupply = false;
        return (
          <div className="flex items-center gap-1">
            {opts.map((opt) => {
              const active = posVal === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={controlsLocked || lockedBySupply}
                  onClick={() => setControlValue(ctrlId, opt)}
                  className="rounded px-2 py-0.5 text-[10px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50"
                  style={{
                    backgroundColor: active
                      ? 'var(--vml-accent)'
                      : isDark
                        ? '#1e293b'
                        : '#e2e8f0',
                    color: active ? 'var(--vml-accent-text)' : 'var(--vml-text)',
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        );
      }

      case 'inductionMotor3ph': {
        const rpm = labOutput?.outputs?.n ?? 0;
        const lockDef = controlsDef.find(
          (c) => c.componentId === instance.id && c.kind === 'switch',
        );
        const rotorBlocked = lockDef ? Boolean(values[lockDef.id]) : false;
        return (
          <div className="flex items-center gap-2">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-full border-2 text-[10px] font-bold"
              style={{
                borderColor: rpm > 1 ? '#10b981' : '#64748b',
                color: rpm > 1 ? '#10b981' : 'var(--vml-text-muted)',
              }}
            >
              M
            </div>
            <div className="text-left">
              <div className="font-mono text-[11px] font-bold">
                {Math.round(rpm)} RPM
              </div>
              {rotorBlocked && (
                <div className="text-[9px] font-bold text-amber-400">
                  LOCKED
                </div>
              )}
            </div>
          </div>
        );
      }

      default: {
        // Transformers & CT: clean winding schematic icon
        return (
          <svg viewBox="0 0 80 30" className="h-7 w-20 opacity-80">
            <path
              d="M 10 8 Q 16 2 22 8 Q 28 2 34 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            <line
              x1="39"
              y1="3"
              x2="39"
              y2="27"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <line
              x1="43"
              y1="3"
              x2="43"
              y2="27"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <path
              d="M 48 22 Q 54 28 60 22 Q 66 28 72 22"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
        );
      }
    }
  };

  return (
    <>
      <div
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          left: rect.x,
          top: rect.y,
          width: rect.w,
          height: rect.h,
          backgroundColor: isDark
            ? 'rgba(15, 23, 42, 0.94)'
            : 'rgba(255, 255, 255, 0.96)',
          border: isFocused
            ? '2px solid #00f2fe'
            : isDark
              ? '1.5px solid rgba(56, 189, 248, 0.35)'
              : '1.5px solid rgba(100, 116, 139, 0.4)',
          boxShadow: isFocused
            ? '0 0 0 4px rgba(0, 242, 254, 0.25), 0 8px 20px rgba(0,0,0,0.28)'
            : '0 6px 16px rgba(0,0,0,0.18)',
          color: 'var(--vml-text)',
        }}
        className="flex flex-col justify-between rounded-xl p-2 select-none"
      >
        {/* Top label & type badge */}
        <div className="flex items-start justify-between gap-1">
          <span className="truncate text-[11px] font-bold leading-tight">
            {instance.label}
          </span>
          <span
            className="shrink-0 rounded px-1 py-0.5 text-[8px] font-bold tracking-wide"
            style={{
              backgroundColor: isDark
                ? 'rgba(56, 189, 248, 0.14)'
                : 'rgba(2, 132, 199, 0.1)',
              color: isDark ? '#38bdf8' : '#0369a1',
            }}
          >
            {TYPE_BADGES[instance.type]}
          </span>
        </div>

        {/* Center interactive body */}
        <div
          className="flex flex-1 items-center justify-center"
          style={{ paddingBottom: terminalBottomReserve - 8 }}
        >
          {renderBody()}
        </div>
      </div>

      {/* Terminals positioned at exact world-mapped coordinates */}
      {terminals.map((term) => (
        <Terminal2D
          key={term.terminalId}
          componentId={instance.id}
          componentLabel={instance.label}
          terminal={term}
          displayLabel={scrambledMap?.[term.name]}
          highlightedNetTerminals={highlightedNetTerminals}
        />
      ))}
    </>
  );
}
