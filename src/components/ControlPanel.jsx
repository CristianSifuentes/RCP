/**
 * ControlPanel — the lab's instrument bench: the Unoptimized/Optimized
 * switch and a "force re-render" button.
 *
 * Purely presentational: state and handlers live in App so that pressing
 * these buttons exercises App's render cycle (which is the whole point).
 */
export default function ControlPanel({ optimized, onToggleMode, onForceRender }) {
  return (
    <div className="control-panel">
      <label className="mode-switch">
        <span className={optimized ? 'mode-label' : 'mode-label active-bad'}>Unoptimized</span>
        <input
          type="checkbox"
          role="switch"
          checked={optimized}
          onChange={onToggleMode}
          aria-label="Toggle between unoptimized and optimized mode"
        />
        <span className={optimized ? 'mode-label active-good' : 'mode-label'}>
          Optimized (memo + useCallback)
        </span>
      </label>

      {/*
        [CONCEPT: state change ≠ visual change]
        This button bumps a counter nobody displays. App still re-renders —
        React can't know the render output is identical until it runs the
        component and diffs. Unoptimized: every card flashes for nothing.
        Optimized: only App flashes; memo stops the cascade at each child.
      */}
      <button type="button" className="force-btn" onClick={onForceRender}>
        Force App re-render (no visible state changes)
      </button>
    </div>
  );
}
