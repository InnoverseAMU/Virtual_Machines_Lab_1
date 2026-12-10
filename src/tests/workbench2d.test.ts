import { describe, expect, it } from 'vitest';
import {
  computePinchTransform2D,
  computeStageBounds2D,
  getComponentTerminals2D,
  getPresetTransform2D,
  getTerminal2DPos,
  MAX_ZOOM_2D,
  MIN_ZOOM_2D,
  WORLD_TO_PX,
} from '../components2d/layout2d';
import { getStageCameraPresets, getStageComponents } from '../core/circuit/stages';
import { EXPERIMENTS } from '../core/experiments/registry';
import { useSessionStore } from '../stores/sessionStore';

describe('workbenchMode store state', () => {
  it('defaults to 3d and switches cleanly between 3d and 2d', () => {
    const store = useSessionStore.getState();
    expect(store.workbenchMode).toBe('3d');
    expect(store.dismissed3dScrollHint).toBe(false);

    store.setWorkbenchMode('2d');
    expect(useSessionStore.getState().workbenchMode).toBe('2d');

    store.toggleWorkbenchMode();
    expect(useSessionStore.getState().workbenchMode).toBe('3d');

    store.dismiss3dScrollHint();
    expect(useSessionStore.getState().dismissed3dScrollHint).toBe(true);
  });
});

describe('2D layout projection', () => {
  it('separates multi-row terminals (variac3ph / transformer3ph) without overlap', () => {
    for (const exp of Object.values(EXPERIMENTS)) {
      for (const stage of exp.stages) {
        const comps = getStageComponents(exp, stage);
        for (const comp of comps) {
          const terms = getComponentTerminals2D(comp);
          for (let i = 0; i < terms.length; i++) {
            for (let j = i + 1; j < terms.length; j++) {
              const dist = Math.hypot(
                terms[i].x - terms[j].x,
                terms[i].y - terms[j].y,
              );
              expect(
                dist,
                `${exp.id}/${stage.id} ${terms[i].terminalId} vs ${terms[j].terminalId}`,
              ).toBeGreaterThan(12);
            }
          }
        }
      }
    }
  });

  it('resolves terminal positions and preset transforms for every stage', () => {
    for (const exp of Object.values(EXPERIMENTS)) {
      for (const stage of exp.stages) {
        const comps = getStageComponents(exp, stage);
        const bounds = computeStageBounds2D(comps);
        expect(bounds.width).toBeGreaterThan(0);
        expect(bounds.height).toBeGreaterThan(0);

        for (const comp of comps) {
          const terms = getComponentTerminals2D(comp);
          for (const t of terms) {
            const pos = getTerminal2DPos(comps, t.terminalId);
            expect(pos).not.toBeNull();
            expect(pos!.x).toBe(t.x);
            expect(pos!.y).toBe(t.y);
          }
        }

        const presets = getStageCameraPresets(stage);
        const overview = getPresetTransform2D(presets, 'overview', bounds);
        expect(overview).toEqual({ panX: 0, panY: 0, zoom: 1 });

        const viewportWidth = 1000;
        const viewportHeight = 700;
        const baseScale = Math.max(
          0.28,
          Math.min(
            1.35,
            Math.min(
              (viewportWidth - 32) / bounds.width,
              (viewportHeight - 32) / bounds.height,
            ),
          ),
        );
        for (const preset of presets) {
          if (preset.id === 'overview') continue;
          const tr = getPresetTransform2D(presets, preset.id, bounds, baseScale);
          const effectiveScale = baseScale * tr.zoom;
          const tx = viewportWidth / 2 - bounds.cx * effectiveScale + tr.panX;
          const ty = viewportHeight / 2 - bounds.cy * effectiveScale + tr.panY;
          const screenX = preset.target[0] * WORLD_TO_PX * effectiveScale + tx;
          const screenY = preset.target[2] * WORLD_TO_PX * effectiveScale + ty;
          expect(screenX).toBeCloseTo(viewportWidth / 2, 5);
          expect(screenY).toBeCloseTo(viewportHeight / 2, 5);
        }
      }
    }
  });

  it('computes pinch-to-zoom transform anchored at the pinch midpoint', () => {
    const baseScale = 0.5;
    const viewportWidth = 400;
    const viewportHeight = 700;
    const boundsCx = 500;
    const boundsCy = 400;

    // 2x pinch spread around (180, 320)
    const next = computePinchTransform2D({
      startDist: 100,
      currDist: 200,
      startMidX: 180,
      startMidY: 320,
      currMidX: 180,
      currMidY: 320,
      origZoom: 1,
      origPanX: 0,
      origPanY: 0,
      baseScale,
      viewportWidth,
      viewportHeight,
      boundsCx,
      boundsCy,
    });
    expect(next.zoom).toBe(2);

    // Bench point under (180, 320) before and after pinch should match
    const scale0 = baseScale * 1;
    const tx0 = viewportWidth / 2 - boundsCx * scale0;
    const ty0 = viewportHeight / 2 - boundsCy * scale0;
    const bx0 = (180 - tx0) / scale0;
    const by0 = (320 - ty0) / scale0;

    const scale1 = baseScale * next.zoom;
    const tx1 = viewportWidth / 2 - boundsCx * scale1 + next.panX;
    const ty1 = viewportHeight / 2 - boundsCy * scale1 + next.panY;
    const bx1 = (180 - tx1) / scale1;
    const by1 = (320 - ty1) / scale1;

    expect(bx1).toBeCloseTo(bx0, 6);
    expect(by1).toBeCloseTo(by0, 6);

    // Clamps extreme pinch ratios
    const maxClamped = computePinchTransform2D({
      startDist: 20,
      currDist: 500,
      startMidX: 200,
      startMidY: 350,
      currMidX: 200,
      currMidY: 350,
      origZoom: 1,
      origPanX: 0,
      origPanY: 0,
      baseScale,
      viewportWidth,
      viewportHeight,
      boundsCx,
      boundsCy,
    });
    expect(maxClamped.zoom).toBe(MAX_ZOOM_2D);

    const minClamped = computePinchTransform2D({
      startDist: 400,
      currDist: 20,
      startMidX: 200,
      startMidY: 350,
      currMidX: 200,
      currMidY: 350,
      origZoom: 1,
      origPanX: 0,
      origPanY: 0,
      baseScale,
      viewportWidth,
      viewportHeight,
      boundsCx,
      boundsCy,
    });
    expect(minClamped.zoom).toBe(MIN_ZOOM_2D);
  });
});
