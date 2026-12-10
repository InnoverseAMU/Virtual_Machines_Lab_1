import { describe, expect, it } from 'vitest';
import {
  computeStageBounds2D,
  getComponentTerminals2D,
  getPresetTransform2D,
  getTerminal2DPos,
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
      }
    }
  });
});
