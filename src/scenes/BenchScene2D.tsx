import { useEffect, useMemo, useRef, useState } from 'react';
import { ComponentCard2D } from '../components2d/ComponentCard2D';
import {
  clampZoom2D,
  computePinchTransform2D,
  computeStageBounds2D,
  getPresetTransform2D,
  getTerminal2DPos,
  MAX_ZOOM_2D,
  MIN_ZOOM_2D,
} from '../components2d/layout2d';
import { Wire2D } from '../components2d/Wire2D';
import { computeWireCurrentFlows } from '../core/circuit/flow';
import {
  buildNets,
  collectInternalLinks,
  getConnectedNetTerminals,
} from '../core/circuit/nets';
import {
  getStage,
  getStageCameraPresets,
  getStageComponents,
} from '../core/circuit/stages';
import { getExperiment, netlistToWirePairs } from '../core/experiments/registry';
import type {
  BaseConnectionState,
  PhysicsSolveOutput,
  Wire,
} from '../core/types';
import { useControlsStore } from '../stores/controlsStore';
import { useSessionStore } from '../stores/sessionStore';
import { useThemeStore } from '../stores/themeStore';
import { useWiringStore } from '../stores/wiringStore';

interface BenchScene2DProps {
  labOutput?: PhysicsSolveOutput;
  connectionState?: BaseConnectionState;
  focusIds?: string[];
  controlsLocked?: boolean;
}

export function BenchScene2D({
  labOutput,
  connectionState,
  focusIds = [],
  controlsLocked = false,
}: BenchScene2DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomControlsRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 1200, height: 760 });
  const [userZoom, setUserZoom] = useState(1);
  const [userPan, setUserPan] = useState({ x: 0, y: 0 });
  const [pointerBenchPos, setPointerBenchPos] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
    moved: false,
  });
  const activeTouchPointersRef = useRef<Map<number, { x: number; y: number }>>(
    new Map(),
  );
  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startMidX: number;
    startMidY: number;
    origZoom: number;
    origPanX: number;
    origPanY: number;
  }>({
    active: false,
    startDist: 1,
    startMidX: 0,
    startMidY: 0,
    origZoom: 1,
    origPanX: 0,
    origPanY: 0,
  });

  const experimentId = useSessionStore((s) => s.experimentId);
  const currentStageIndex = useSessionStore((s) => s.currentStageIndex);
  const mode = useSessionStore((s) => s.mode);
  const cameraPreset = useSessionStore((s) => s.cameraPreset);
  const setCameraPreset = useSessionStore((s) => s.setCameraPreset);
  const showingSolution = useSessionStore((s) => s.showingSolution);
  const highlightedNetIndex = useSessionStore((s) => s.highlightedNetIndex);
  const clearHighlightedNet = useSessionStore((s) => s.clearHighlightedNet);

  const wires = useWiringStore((s) => s.wires);
  const hoveredTerminal = useWiringStore((s) => s.hoveredTerminal);
  const selectedTerminal = useWiringStore((s) => s.selectedTerminal);
  const clearSelectedTerminal = useWiringStore((s) => s.clearSelectedTerminal);
  const setHoveredTerminal = useWiringStore((s) => s.setHoveredTerminal);
  const controlValues = useControlsStore((s) => s.values);
  const resolvedTheme = useThemeStore((s) => s.resolved);

  const isDark = resolvedTheme === 'dark';

  const experiment = useMemo(() => getExperiment(experimentId), [experimentId]);
  const stage = useMemo(
    () => getStage(experiment, currentStageIndex),
    [experiment, currentStageIndex],
  );
  const stageComponents = useMemo(
    () => getStageComponents(experiment, stage),
    [experiment, stage],
  );
  const cameraPresets = useMemo(() => getStageCameraPresets(stage), [stage]);
  const stageBounds = useMemo(
    () => computeStageBounds2D(stageComponents),
    [stageComponents],
  );

  // Measure container for responsive fit-to-screen
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setViewport({
        width: Math.max(320, el.clientWidth),
        height: Math.max(320, el.clientHeight),
      });
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const baseScale = useMemo(() => {
    const sx = (viewport.width - 32) / stageBounds.width;
    const sy = (viewport.height - 32) / stageBounds.height;
    return Math.max(0.28, Math.min(1.35, Math.min(sx, sy)));
  }, [viewport.width, viewport.height, stageBounds.width, stageBounds.height]);

  // Sync camera preset changes into 2D pan/zoom
  useEffect(() => {
    if (!cameraPreset) return;
    const next = getPresetTransform2D(
      cameraPresets,
      cameraPreset,
      stageBounds,
      baseScale,
    );
    setUserZoom(next.zoom);
    setUserPan({ x: next.panX, y: next.panY });
  }, [cameraPreset, cameraPresets, stageBounds, baseScale]);

  // Reset view when switching stage or experiment (unless a non-overview preset is active)
  useEffect(() => {
    if (cameraPreset && cameraPreset !== 'overview') return;
    setUserZoom(1);
    setUserPan({ x: 0, y: 0 });
  }, [experimentId, currentStageIndex, cameraPreset]);

  const effectiveScale = baseScale * userZoom;
  const translateX =
    viewport.width / 2 - stageBounds.cx * effectiveScale + userPan.x;
  const translateY =
    viewport.height / 2 - stageBounds.cy * effectiveScale + userPan.y;

  const netGraph = useMemo(
    () => buildNets(stageComponents, wires, controlValues),
    [stageComponents, wires, controlValues],
  );

  const wireMeta = useMemo(() => {
    const netCountByIdx = new Map<number, number>();
    return wires.map((wire) => {
      const resolvedIdx = netGraph.terminalToNetIndex.get(wire.a) ?? 0;
      const count = netCountByIdx.get(resolvedIdx) ?? 0;
      netCountByIdx.set(resolvedIdx, count + 1);
      return { wire, netIdx: resolvedIdx, idxInNet: count };
    });
  }, [wires, netGraph]);

  const wireFlows = useMemo(() => {
    return computeWireCurrentFlows(
      stageComponents,
      wires,
      controlValues,
      labOutput,
      connectionState,
    );
  }, [
    stageComponents,
    wires,
    controlValues,
    labOutput,
    connectionState,
  ]);

  const ghostWireMeta = useMemo(() => {
    if (!showingSolution) return [];
    const pairs = netlistToWirePairs(
      stage.acceptedNetlists[0],
      collectInternalLinks(stageComponents, controlValues),
    );
    const ghostWires: Wire[] = pairs.map(([a, b], idx) => ({
      id: `ghost-${idx}`,
      a,
      b,
    }));
    const ghostGraph = buildNets(stageComponents, ghostWires, controlValues);
    const netCountByIdx = new Map<number, number>();
    return ghostWires.map((wire) => {
      const resolvedIdx = ghostGraph.terminalToNetIndex.get(wire.a) ?? 0;
      const count = netCountByIdx.get(resolvedIdx) ?? 0;
      netCountByIdx.set(resolvedIdx, count + 1);
      return { wire, netIdx: resolvedIdx, idxInNet: count };
    });
  }, [showingSolution, stage, stageComponents, controlValues]);

  const highlightedNetTerminals = useMemo(() => {
    if (mode === 'observe') {
      if (highlightedNetIndex === null) return null;
      const net = stage.acceptedNetlists[0]?.[highlightedNetIndex];
      return net ? new Set(net) : null;
    }
    return getConnectedNetTerminals(netGraph, hoveredTerminal);
  }, [mode, highlightedNetIndex, stage, netGraph, hoveredTerminal]);

  const selectedTermPos = useMemo(() => {
    if (!selectedTerminal || mode !== 'self') return null;
    return getTerminal2DPos(stageComponents, selectedTerminal);
  }, [selectedTerminal, mode, stageComponents]);

  const clientToBench = (clientX: number, clientY: number) => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: (clientX - rect.left - translateX) / effectiveScale,
      y: (clientY - rect.top - translateY) / effectiveScale,
    };
  };

  const handleFitView = () => {
    setCameraPreset('overview');
    setUserZoom(1);
    setUserPan({ x: 0, y: 0 });
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden select-none"
      style={{
        backgroundColor: isDark ? '#060c16' : '#e8eff7',
        backgroundImage: isDark
          ? 'radial-gradient(rgba(56, 189, 248, 0.14) 1px, transparent 1px)'
          : 'radial-gradient(rgba(15, 23, 42, 0.12) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
        cursor: dragRef.current.active ? 'grabbing' : 'grab',
        touchAction: 'none',
      }}
      onPointerDownCapture={(e) => {
        if (e.pointerType !== 'touch') return;
        if (zoomControlsRef.current?.contains(e.target as Node)) return;
        activeTouchPointersRef.current.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
        });
        if (activeTouchPointersRef.current.size === 2) {
          dragRef.current.active = false;
          const [p1, p2] = Array.from(activeTouchPointersRef.current.values());
          const rect = containerRef.current?.getBoundingClientRect();
          const left = rect?.left ?? 0;
          const top = rect?.top ?? 0;
          pinchRef.current = {
            active: true,
            startDist: Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
            startMidX: (p1.x + p2.x) / 2 - left,
            startMidY: (p1.y + p2.y) / 2 - top,
            origZoom: userZoom,
            origPanX: userPan.x,
            origPanY: userPan.y,
          };
          if (cameraPreset !== null) setCameraPreset(null);
        }
      }}
      onPointerMoveCapture={(e) => {
        if (e.pointerType !== 'touch') return;
        if (!activeTouchPointersRef.current.has(e.pointerId)) return;
        activeTouchPointersRef.current.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
        });
        if (!pinchRef.current.active || activeTouchPointersRef.current.size < 2) {
          return;
        }
        e.stopPropagation();
        const [p1, p2] = Array.from(activeTouchPointersRef.current.values());
        const rect = containerRef.current?.getBoundingClientRect();
        const left = rect?.left ?? 0;
        const top = rect?.top ?? 0;
        const next = computePinchTransform2D({
          startDist: pinchRef.current.startDist,
          currDist: Math.hypot(p2.x - p1.x, p2.y - p1.y),
          startMidX: pinchRef.current.startMidX,
          startMidY: pinchRef.current.startMidY,
          currMidX: (p1.x + p2.x) / 2 - left,
          currMidY: (p1.y + p2.y) / 2 - top,
          origZoom: pinchRef.current.origZoom,
          origPanX: pinchRef.current.origPanX,
          origPanY: pinchRef.current.origPanY,
          baseScale,
          viewportWidth: viewport.width,
          viewportHeight: viewport.height,
          boundsCx: stageBounds.cx,
          boundsCy: stageBounds.cy,
        });
        setUserZoom(next.zoom);
        setUserPan({ x: next.panX, y: next.panY });
      }}
      onPointerUpCapture={(e) => {
        if (e.pointerType !== 'touch') return;
        activeTouchPointersRef.current.delete(e.pointerId);
        if (activeTouchPointersRef.current.size < 2) {
          pinchRef.current.active = false;
        }
      }}
      onPointerCancelCapture={(e) => {
        if (e.pointerType !== 'touch') return;
        activeTouchPointersRef.current.delete(e.pointerId);
        if (activeTouchPointersRef.current.size < 2) {
          pinchRef.current.active = false;
        }
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        if (pinchRef.current.active || activeTouchPointersRef.current.size >= 2) {
          return;
        }
        dragRef.current = {
          active: true,
          startX: e.clientX,
          startY: e.clientY,
          origPanX: userPan.x,
          origPanY: userPan.y,
          moved: false,
        };
      }}
      onPointerMove={(e) => {
        if (pinchRef.current.active || activeTouchPointersRef.current.size >= 2) {
          return;
        }
        if (selectedTerminal && mode === 'self') {
          const pt = clientToBench(e.clientX, e.clientY);
          if (pt) setPointerBenchPos(pt);
        }
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 4) {
          dragRef.current.moved = true;
          if (cameraPreset !== null) setCameraPreset(null);
        }
        setUserPan({
          x: dragRef.current.origPanX + dx,
          y: dragRef.current.origPanY + dy,
        });
      }}
      onPointerUp={() => {
        if (!dragRef.current.active) return;
        const wasMoved = dragRef.current.moved;
        dragRef.current.active = false;
        if (!wasMoved) {
          clearSelectedTerminal();
          setHoveredTerminal(null);
          clearHighlightedNet();
        }
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
        setPointerBenchPos(null);
      }}
      onWheel={(e) => {
        // Gentle zoom only with Ctrl/Cmd/pinch, or regular wheel on canvas
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
        }
        const factor = e.deltaY < 0 ? 1.09 : 0.92;
        setUserZoom((z) => clampZoom2D(z * factor));
        if (cameraPreset !== null) setCameraPreset(null);
      }}
    >
      {/* Transformed 2D Bench Surface */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: `translate(${translateX}px, ${translateY}px) scale(${effectiveScale})`,
          transformOrigin: '0 0',
          willChange: 'transform',
        }}
      >
        {/* ESD Benchtop Mat */}
        <div
          style={{
            position: 'absolute',
            left: stageBounds.minX + 24,
            top: stageBounds.minY + 32,
            width: stageBounds.width - 48,
            height: stageBounds.height - 64,
            backgroundColor: isDark
              ? 'rgba(11, 20, 36, 0.85)'
              : 'rgba(248, 250, 252, 0.88)',
            border: isDark
              ? '2px solid rgba(56, 189, 248, 0.25)'
              : '2px solid rgba(100, 116, 139, 0.35)',
            borderRadius: 20,
            boxShadow: isDark
              ? '0 24px 60px rgba(0, 0, 0, 0.55)'
              : '0 20px 50px rgba(15, 23, 42, 0.12)',
          }}
        />

        {/* Component Cards + Terminals */}
        {stageComponents.map((comp) => (
          <ComponentCard2D
            key={comp.id}
            instance={comp}
            controlsDef={stage.controls}
            labOutput={labOutput}
            connectionState={connectionState}
            controlsLocked={controlsLocked}
            isFocused={mode === 'learn' && focusIds.includes(comp.id)}
            highlightedNetTerminals={highlightedNetTerminals}
          />
        ))}

        {/* SVG Wire Layer */}
        <svg
          width={stageBounds.width}
          height={stageBounds.height}
          viewBox={`${stageBounds.minX} ${stageBounds.minY} ${stageBounds.width} ${stageBounds.height}`}
          style={{
            position: 'absolute',
            left: stageBounds.minX,
            top: stageBounds.minY,
            overflow: 'visible',
            pointerEvents: 'none',
            zIndex: 15,
          }}
        >
          {wireMeta.map(({ wire, netIdx, idxInNet }) => {
            const isWireHighlighted =
              highlightedNetTerminals !== null &&
              highlightedNetTerminals.has(wire.a) &&
              highlightedNetTerminals.has(wire.b);
            const isWireDimmed =
              highlightedNetTerminals !== null && !isWireHighlighted;
            const flow = wireFlows.get(wire.id);
            return (
              <Wire2D
                key={wire.id}
                wire={wire}
                components={stageComponents}
                netIndex={netIdx}
                wireIndexInNet={idxInNet}
                highlighted={isWireHighlighted}
                dimmed={isWireDimmed}
                flowDirection={flow?.direction ?? 0}
                flowCurrentA={flow?.currentA ?? 0}
              />
            );
          })}

          {ghostWireMeta.map(({ wire, netIdx, idxInNet }) => (
            <Wire2D
              key={wire.id}
              wire={wire}
              components={stageComponents}
              netIndex={netIdx}
              wireIndexInNet={idxInNet}
              ghost
              readOnly
            />
          ))}

          {/* Live rubber-band wire preview while connecting */}
          {selectedTermPos && pointerBenchPos && (
            <line
              x1={selectedTermPos.x}
              y1={selectedTermPos.y}
              x2={pointerBenchPos.x}
              y2={pointerBenchPos.y}
              stroke="#38bdf8"
              strokeWidth={3}
              strokeDasharray="6 6"
              strokeLinecap="round"
            />
          )}
        </svg>
      </div>

      {/* Bottom-right 2D Zoom & Fit Controls */}
      <div
        ref={zoomControlsRef}
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto absolute right-3 bottom-16 z-[15] flex items-center gap-1.5 rounded-full px-2 py-1.5 shadow-lg backdrop-blur sm:gap-1 sm:p-1 md:bottom-3 md:z-20"
        style={{
          backgroundColor: 'var(--vml-panel)',
          border: '1px solid var(--vml-border)',
          color: 'var(--vml-text)',
        }}
      >
        <button
          type="button"
          onClick={() => {
            setUserZoom((z) => Math.max(MIN_ZOOM_2D, z * 0.85));
            setCameraPreset(null);
          }}
          aria-label="Zoom out 2D bench"
          className="h-8 w-8 rounded-full text-sm font-bold transition hover:opacity-80 sm:h-7 sm:w-7"
        >
          −
        </button>
        <button
          type="button"
          onClick={handleFitView}
          aria-label="Fit 2D bench to screen"
          className="h-8 rounded-full px-2.5 text-xs font-semibold transition hover:opacity-80 sm:h-7"
        >
          Fit ({Math.round(userZoom * 100)}%)
        </button>
        <button
          type="button"
          onClick={() => {
            setUserZoom((z) => Math.min(MAX_ZOOM_2D, z * 1.18));
            setCameraPreset(null);
          }}
          aria-label="Zoom in 2D bench"
          className="h-8 w-8 rounded-full text-sm font-bold transition hover:opacity-80 sm:h-7 sm:w-7"
        >
          +
        </button>
      </div>
    </div>
  );
}
