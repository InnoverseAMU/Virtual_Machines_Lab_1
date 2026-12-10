import { EXPERIMENT_SUMMARIES } from '../core/experiments/registry';
import type { AppScreen, LabMode } from './sessionStore';

export type RouteState =
  | { screen: 'picker' }
  | { screen: 'mode'; experimentId: string }
  | { screen: 'lab'; experimentId: string; mode: LabMode };

const VALID_MODES = new Set<LabMode>(['self', 'learn', 'observe']);

function isAvailableExperiment(id: string): boolean {
  return EXPERIMENT_SUMMARIES.some((e) => e.id === id && e.available);
}

function normalizeBase(baseUrl = '/'): string {
  const trimmed = baseUrl.replace(/\/+$/, '');
  return trimmed === '' ? '' : trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function getBaseUrl(): string {
  return (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
}

/**
 * Parses a URL pathname (e.g. `/ex/ex3.1/observe`) into a validated app route,
 * falling back to `{ screen: 'picker' }` for root or unknown paths.
 */
export function parsePathRoute(pathname: string, baseUrl = '/'): RouteState {
  const base = normalizeBase(baseUrl);
  let relative = pathname;
  if (base && relative.startsWith(base)) {
    relative = relative.slice(base.length);
  }
  const parts = relative.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (parts.length === 0 || parts[0] !== 'ex' || !parts[1]) {
    return { screen: 'picker' };
  }

  let experimentId: string;
  try {
    experimentId = decodeURIComponent(parts[1]);
  } catch {
    return { screen: 'picker' };
  }

  if (!isAvailableExperiment(experimentId)) {
    return { screen: 'picker' };
  }

  const rawMode = parts[2] as LabMode | undefined;
  if (rawMode && VALID_MODES.has(rawMode)) {
    return { screen: 'lab', experimentId, mode: rawMode };
  }

  return { screen: 'mode', experimentId };
}

/**
 * Formats an app route into a clean path URL without `#`.
 */
export function formatPathRoute(route: RouteState, baseUrl = '/'): string {
  const base = normalizeBase(baseUrl);
  if (route.screen === 'picker') return `${base}/`;
  const encodedId = encodeURIComponent(route.experimentId);
  if (route.screen === 'mode') return `${base}/ex/${encodedId}`;
  return `${base}/ex/${encodedId}/${route.mode}`;
}

export function buildRouteState(
  screen: AppScreen,
  experimentId: string,
  mode: LabMode,
): RouteState {
  if (screen === 'picker') return { screen: 'picker' };
  if (screen === 'mode') return { screen: 'mode', experimentId };
  return { screen: 'lab', experimentId, mode };
}

export function syncBrowserHistory(route: RouteState, replace = false): void {
  if (typeof window === 'undefined' || !window.history) return;
  const targetPath = formatPathRoute(route, getBaseUrl());
  if (replace) {
    if (window.location.pathname !== targetPath) {
      window.history.replaceState(route, '', targetPath);
    }
    return;
  }
  if (window.location.pathname !== targetPath) {
    window.history.pushState(route, '', targetPath);
  }
}
