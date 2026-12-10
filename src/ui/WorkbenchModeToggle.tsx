import { useSessionStore } from '../stores/sessionStore';

export function WorkbenchModeToggle() {
  const workbenchMode = useSessionStore((s) => s.workbenchMode);
  const setWorkbenchMode = useSessionStore((s) => s.setWorkbenchMode);

  return (
    <div
      role="group"
      aria-label="Workbench view mode"
      title="Switch between 3D and 2D workbench (use 2D if 3D scrolling or orbiting is difficult)"
      className="pointer-events-auto inline-flex h-10 items-center gap-1 rounded-full p-1 shadow-xl backdrop-blur"
      style={{
        backgroundColor: 'var(--vml-panel)',
        border: '1.5px solid var(--vml-border)',
        color: 'var(--vml-text)',
      }}
    >
      <button
        type="button"
        onClick={() => setWorkbenchMode('3d')}
        aria-pressed={workbenchMode === '3d'}
        className="inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-sm font-bold tracking-wide transition"
        style={{
          backgroundColor:
            workbenchMode === '3d' ? 'var(--vml-accent)' : 'transparent',
          color:
            workbenchMode === '3d'
              ? 'var(--vml-accent-text)'
              : 'var(--vml-text)',
        }}
      >
        <span>3D</span>
      </button>
      <button
        type="button"
        onClick={() => setWorkbenchMode('2d')}
        aria-pressed={workbenchMode === '2d'}
        className="inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-sm font-bold tracking-wide transition"
        style={{
          backgroundColor:
            workbenchMode === '2d' ? 'var(--vml-accent)' : 'transparent',
          color:
            workbenchMode === '2d'
              ? 'var(--vml-accent-text)'
              : 'var(--vml-text)',
        }}
      >
        <span>2D</span>
      </button>
    </div>
  );
}

export function ScrollTrouble2DHint({ inline = false }: { inline?: boolean }) {
  const workbenchMode = useSessionStore((s) => s.workbenchMode);
  const dismissed = useSessionStore((s) => s.dismissed3dScrollHint);
  const setWorkbenchMode = useSessionStore((s) => s.setWorkbenchMode);
  const dismiss = useSessionStore((s) => s.dismiss3dScrollHint);

  if (workbenchMode !== '3d' || dismissed) return null;

  return (
    <div
      className={
        inline
          ? 'pointer-events-auto flex w-full max-w-sm items-center gap-2.5 rounded-2xl px-4 py-2.5 text-xs shadow-xl backdrop-blur-md'
          : 'pointer-events-auto absolute right-3 bottom-3 z-20 hidden max-w-xs items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md md:flex'
      }
      style={{
        backgroundColor: 'var(--vml-panel)',
        border: '1px solid var(--vml-border)',
        color: 'var(--vml-text)',
      }}
    >
      <span className="flex-1 leading-snug">
        Having trouble scrolling or controlling in 3D?
      </span>
      <button
        type="button"
        onClick={() => setWorkbenchMode('2d')}
        className="shrink-0 rounded-full px-3 py-1 text-xs font-bold shadow transition hover:opacity-90"
        style={{
          backgroundColor: 'var(--vml-accent)',
          color: 'var(--vml-accent-text)',
        }}
      >
        Switch to 2D
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss 2D workbench suggestion"
        className="rounded px-1.5 py-0.5 text-sm leading-none opacity-70 hover:opacity-100"
      >
        ×
      </button>
    </div>
  );
}
