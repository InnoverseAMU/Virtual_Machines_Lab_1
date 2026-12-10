import { describe, expect, it } from 'vitest';
import {
  buildRouteState,
  formatPathRoute,
  parsePathRoute,
} from '../stores/navigation';

describe('Path-based navigation routing', () => {
  it('parses root or unknown paths as picker', () => {
    expect(parsePathRoute('')).toEqual({ screen: 'picker' });
    expect(parsePathRoute('/')).toEqual({ screen: 'picker' });
    expect(parsePathRoute('/unknown/path')).toEqual({ screen: 'picker' });
    expect(parsePathRoute('/ex/nonexistent')).toEqual({ screen: 'picker' });
  });

  it('parses valid experiment mode selection paths', () => {
    expect(parsePathRoute('/ex/ex3.1')).toEqual({
      screen: 'mode',
      experimentId: 'ex3.1',
    });
    expect(parsePathRoute('/ex/ex3.1/invalid-mode')).toEqual({
      screen: 'mode',
      experimentId: 'ex3.1',
    });
  });

  it('parses valid lab mode paths', () => {
    expect(parsePathRoute('/ex/ex3.1/learn')).toEqual({
      screen: 'lab',
      experimentId: 'ex3.1',
      mode: 'learn',
    });
    expect(parsePathRoute('/ex/ex3.2/observe')).toEqual({
      screen: 'lab',
      experimentId: 'ex3.2',
      mode: 'observe',
    });
    expect(parsePathRoute('/ex/ex4.1/self')).toEqual({
      screen: 'lab',
      experimentId: 'ex4.1',
      mode: 'self',
    });
  });

  it('formats and round-trips all route states including subpaths', () => {
    const picker = buildRouteState('picker', 'ex3.1', 'self');
    expect(formatPathRoute(picker)).toBe('/');
    expect(parsePathRoute(formatPathRoute(picker))).toEqual(picker);

    const mode = buildRouteState('mode', 'ex3.1', 'self');
    expect(formatPathRoute(mode)).toBe('/ex/ex3.1');
    expect(parsePathRoute(formatPathRoute(mode))).toEqual(mode);

    const lab = buildRouteState('lab', 'ex3.1', 'observe');
    expect(formatPathRoute(lab)).toBe('/ex/ex3.1/observe');
    expect(parsePathRoute(formatPathRoute(lab))).toEqual(lab);

    const sub = '/Virtual_Machines_Lab_1/';
    expect(formatPathRoute(lab, sub)).toBe('/Virtual_Machines_Lab_1/ex/ex3.1/observe');
    expect(parsePathRoute('/Virtual_Machines_Lab_1/ex/ex3.1/observe', sub)).toEqual(lab);
  });
});
