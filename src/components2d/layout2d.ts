import { getComponentDef, getTerminalDef } from '../core/components';
import { COMPONENT_FOOTPRINTS } from '../core/circuit/layout';
import type {
  CameraPresetDef,
  ComponentInstance,
  TerminalDef,
  TerminalId,
} from '../core/types';

export const WORLD_TO_PX = 140;

export interface ComponentRect2D {
  id: string;
  cx: number;
  cy: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TerminalPos2D {
  terminalId: TerminalId;
  name: string;
  label: string;
  x: number;
  y: number;
  rowIndex: number;
  rowCount: number;
}

export interface StageBounds2D {
  minX: number;
  minY: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Computes the 2D card rectangle for a component instance.
 * Multi-row 3-phase apparatus get slightly taller cards so stacked terminal rows fit cleanly.
 */
export function getComponentRect2D(comp: ComponentInstance): ComponentRect2D {
  const [fw, , fd] = COMPONENT_FOOTPRINTS[comp.type];
  const def = getComponentDef(comp.type);
  const yTiers = getDistinctYTiers(def.terminals);
  const extraRowHeight = Math.max(0, yTiers.length - 1) * 26;

  const w = Math.max(fw * WORLD_TO_PX, 132);
  const h = Math.max(fd * WORLD_TO_PX + extraRowHeight, 124);
  const cx = comp.position[0] * WORLD_TO_PX;
  const cy = comp.position[2] * WORLD_TO_PX;

  return {
    id: comp.id,
    cx,
    cy,
    x: cx - w / 2,
    y: cy - h / 2,
    w,
    h,
  };
}

function getDistinctYTiers(terminals: TerminalDef[]): number[] {
  const seen: number[] = [];
  for (const t of terminals) {
    const y = t.localPos[1];
    if (!seen.some((existing) => Math.abs(existing - y) < 0.05)) {
      seen.push(y);
    }
  }
  // Highest y first (top row -> bottom row)
  seen.sort((a, b) => b - a);
  return seen;
}

/**
 * Computes 2D positions for all terminals of a component instance.
 */
export function getComponentTerminals2D(
  comp: ComponentInstance,
): TerminalPos2D[] {
  const rect = getComponentRect2D(comp);
  const def = getComponentDef(comp.type);
  const tiers = getDistinctYTiers(def.terminals);
  const rowCount = Math.max(1, tiers.length);
  const rowSpacing = 26;
  const bottomMargin = 16;

  return def.terminals.map((term) => {
    const rowIndex = Math.max(
      0,
      tiers.findIndex((y) => Math.abs(y - term.localPos[1]) < 0.05),
    );
    const px = clamp(
      rect.cx + term.localPos[0] * WORLD_TO_PX,
      rect.x + 16,
      rect.x + rect.w - 16,
    );
    const py =
      rect.y +
      rect.h -
      bottomMargin -
      (rowCount - 1 - rowIndex) * rowSpacing;

    return {
      terminalId: `${comp.id}.${term.name}`,
      name: term.name,
      label: term.label,
      x: px,
      y: py,
      rowIndex,
      rowCount,
    };
  });
}

/**
 * Resolves a single terminal's 2D coordinates on the bench.
 */
export function getTerminal2DPos(
  components: ComponentInstance[],
  terminalId: TerminalId,
): { x: number; y: number } | null {
  const dotIdx = terminalId.indexOf('.');
  if (dotIdx <= 0) return null;
  const compId = terminalId.slice(0, dotIdx);
  const termName = terminalId.slice(dotIdx + 1);
  const comp = components.find((c) => c.id === compId);
  if (!comp) return null;
  if (!getTerminalDef(comp.type, termName)) return null;

  const list = getComponentTerminals2D(comp);
  const found = list.find((t) => t.name === termName);
  return found ? { x: found.x, y: found.y } : null;
}

/**
 * Computes the bounding box of all components in a stage with generous margins
 * for top/bottom floating UI bars.
 */
export function computeStageBounds2D(
  components: ComponentInstance[],
): StageBounds2D {
  if (components.length === 0) {
    return { minX: -800, minY: -360, width: 1600, height: 720, cx: 0, cy: 0 };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const comp of components) {
    const r = getComponentRect2D(comp);
    if (r.x < minX) minX = r.x;
    if (r.x + r.w > maxX) maxX = r.x + r.w;
    if (r.y < minY) minY = r.y;
    if (r.y + r.h > maxY) maxY = r.y + r.h;
  }

  const padX = 110;
  const padTop = 120;
  const padBottom = 140;

  const x0 = minX - padX;
  const y0 = minY - padTop;
  const width = maxX - minX + padX * 2;
  const height = maxY - minY + padTop + padBottom;

  return {
    minX: x0,
    minY: y0,
    width,
    height,
    cx: x0 + width / 2,
    cy: y0 + height / 2,
  };
}

/**
 * Maps a 3D camera preset to a 2D pan/zoom target relative to the stage bounds center.
 */
export function getPresetTransform2D(
  presets: CameraPresetDef[],
  presetId: string | null,
  bounds: StageBounds2D,
  baseScale = 1,
): { panX: number; panY: number; zoom: number } {
  if (!presetId || presetId === 'overview') {
    return { panX: 0, panY: 0, zoom: 1 };
  }
  const preset = presets.find((p) => p.id === presetId);
  if (!preset) {
    return { panX: 0, panY: 0, zoom: 1 };
  }

  const targetX = preset.target[0] * WORLD_TO_PX;
  const targetY = preset.target[2] * WORLD_TO_PX;
  const dist = Math.hypot(
    preset.pos[0] - preset.target[0],
    preset.pos[1] - preset.target[1],
    preset.pos[2] - preset.target[2],
  );
  // Closer camera presets zoom in moderately, capped to keep context visible
  const zoom = clamp(8.5 / Math.max(dist, 3.2), 1.15, 2.0);
  const effectiveScale = baseScale * zoom;
  return {
    panX: (bounds.cx - targetX) * effectiveScale,
    panY: (bounds.cy - targetY) * effectiveScale,
    zoom,
  };
}

export const MIN_ZOOM_2D = 0.5;
export const MAX_ZOOM_2D = 4;

export function clampZoom2D(zoom: number): number {
  return clamp(zoom, MIN_ZOOM_2D, MAX_ZOOM_2D);
}

export interface PinchTransformInput {
  startDist: number;
  currDist: number;
  startMidX: number;
  startMidY: number;
  currMidX: number;
  currMidY: number;
  origZoom: number;
  origPanX: number;
  origPanY: number;
  baseScale: number;
  viewportWidth: number;
  viewportHeight: number;
  boundsCx: number;
  boundsCy: number;
}

/**
 * Computes the updated zoom and pan for a 2-finger pinch gesture so the bench
 * point under the initial midpoint remains anchored under the current midpoint.
 */
export function computePinchTransform2D(
  input: PinchTransformInput,
): { zoom: number; panX: number; panY: number } {
  const safeStartDist = Math.max(1, input.startDist);
  const safeCurrDist = Math.max(1, input.currDist);
  const zoom = clampZoom2D(input.origZoom * (safeCurrDist / safeStartDist));
  const scale0 = input.baseScale * input.origZoom;
  const scale1 = input.baseScale * zoom;

  const translateX0 =
    input.viewportWidth / 2 - input.boundsCx * scale0 + input.origPanX;
  const translateY0 =
    input.viewportHeight / 2 - input.boundsCy * scale0 + input.origPanY;

  const benchX = (input.startMidX - translateX0) / scale0;
  const benchY = (input.startMidY - translateY0) / scale0;

  const panX =
    input.currMidX -
    benchX * scale1 -
    (input.viewportWidth / 2 - input.boundsCx * scale1);
  const panY =
    input.currMidY -
    benchY * scale1 -
    (input.viewportHeight / 2 - input.boundsCy * scale1);

  return { zoom, panX, panY };
}
