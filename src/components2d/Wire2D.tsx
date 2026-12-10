import { useMemo, useState } from 'react';
import type { ComponentInstance, Wire } from '../core/types';
import { useControlsStore } from '../stores/controlsStore';
import { useSessionStore } from '../stores/sessionStore';
import { useWiringStore } from '../stores/wiringStore';
import { NET_WIRE_COLORS } from '../theme/tokens';
import { getTerminal2DPos } from './layout2d';

interface Wire2DProps {
  wire: Wire;
  components: ComponentInstance[];
  netIndex: number;
  wireIndexInNet: number;
  highlighted?: boolean;
  dimmed?: boolean;
  ghost?: boolean;
  readOnly?: boolean;
  flowDirection?: -1 | 0 | 1;
  flowCurrentA?: number;
}

export function Wire2D({
  wire,
  components,
  netIndex,
  wireIndexInNet,
  highlighted = false,
  dimmed = false,
  ghost = false,
  readOnly = false,
  flowDirection = 0,
  flowCurrentA = 0,
}: Wire2DProps) {
  const [hovered, setHovered] = useState(false);
  const removeWire = useWiringStore((s) => s.removeWire);
  const supplyOn = useControlsStore((s) => s.supplyOn);
  const mode = useSessionStore((s) => s.mode);
  const isLocked = readOnly || mode !== 'self';

  const startPos = useMemo(
    () => getTerminal2DPos(components, wire.a),
    [components, wire.a],
  );
  const endPos = useMemo(
    () => getTerminal2DPos(components, wire.b),
    [components, wire.b],
  );

  const pathData = useMemo(() => {
    if (!startPos || !endPos) return null;
    const dx = endPos.x - startPos.x;
    const dy = endPos.y - startPos.y;
    const dist = Math.hypot(dx, dy);
    // Gentle sag/arc offset by netIndex and wireIndexInNet so parallel wires stay visually distinct
    const arcDrop =
      Math.min(110, 26 + dist * 0.14 + (netIndex % 4) * 10) +
      (wireIndexInNet % 3) * 12;
    const midX = (startPos.x + endPos.x) / 2;
    const midY = Math.max(startPos.y, endPos.y) + arcDrop;
    return `M ${startPos.x} ${startPos.y} Q ${midX} ${midY} ${endPos.x} ${endPos.y}`;
  }, [startPos, endPos, netIndex, wireIndexInNet]);

  if (!pathData || !startPos || !endPos) return null;

  const wireColor = NET_WIRE_COLORS[Math.abs(netIndex) % NET_WIRE_COLORS.length];
  const strokeColor = ghost
    ? '#38bdf8'
    : hovered && !isLocked
      ? '#ffffff'
      : wireColor;

  const hasFlow = !ghost && flowDirection !== 0 && flowCurrentA > 0.01;
  const strokeWidth = highlighted ? 5 : hovered && !isLocked ? 5 : ghost ? 3 : 3.5;

  return (
    <g
      style={{
        opacity: dimmed ? 0.2 : ghost ? 0.55 : 1,
        pointerEvents: ghost ? 'none' : 'stroke',
        cursor: isLocked ? 'default' : 'pointer',
      }}
      onMouseEnter={() => {
        if (!isLocked) setHovered(true);
      }}
      onMouseLeave={() => setHovered(false)}
      onPointerDown={(e) => {
        if (!isLocked) e.stopPropagation();
      }}
      onPointerUp={(e) => {
        if (!isLocked) e.stopPropagation();
      }}
      onClick={(e) => {
        if (isLocked) return;
        e.stopPropagation();
        removeWire(wire.id, supplyOn);
      }}
    >
      {/* Wide invisible hit target for easy clicking/tapping */}
      {!ghost && (
        <path
          d={pathData}
          fill="none"
          stroke="transparent"
          strokeWidth={16}
        />
      )}

      {/* Subtle shadow/outline for contrast */}
      {!ghost && (
        <path
          d={pathData}
          fill="none"
          stroke="rgba(0,0,0,0.35)"
          strokeWidth={strokeWidth + 2}
          strokeLinecap="round"
        />
      )}

      {/* Main wire */}
      <path
        d={pathData}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={ghost ? '7 6' : undefined}
      />

      {/* Animated current-flow indicator when energised */}
      {hasFlow && (
        <path
          d={pathData}
          fill="none"
          stroke="#fef08a"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeDasharray="6 12"
          style={{
            animation: `vml-flow-2d ${Math.max(0.35, 1.4 - Math.min(flowCurrentA, 10) * 0.08)}s linear infinite`,
            animationDirection: flowDirection < 0 ? 'reverse' : 'normal',
          }}
        />
      )}
    </g>
  );
}
