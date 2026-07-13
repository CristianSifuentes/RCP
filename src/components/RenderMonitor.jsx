import { useRef, useSyncExternalStore } from 'react';
import { subscribe, getSnapshot, clearLog } from '../lib/renderLog';

const COMPONENT_ORDER = ['App', 'Header', 'Navbar', 'Section', 'ExpensiveList', 'Footer'];

/**
 * RenderMonitor — a live console showing every committed render in the app:
 * which component, its cumulative count, and a millisecond timestamp.
 *
 * [CONCEPT: useSyncExternalStore]
 * The render log lives outside React (src/lib/renderLog.js). This hook is
 * React's official bridge to external stores: it subscribes once and
 * re-renders the monitor whenever the store emits.
 *
 * The monitor deliberately does NOT call useRenderCount on itself — the
 * observer can't publish to the store it observes without creating an
 * infinite loop (log → store emits → monitor re-renders → log → …).
 * Its own render count is kept in a private ref instead.
 */
export default function RenderMonitor() {
  const { entries, counts } = useSyncExternalStore(subscribe, getSnapshot);

  const selfRenders = useRef(0);
  selfRenders.current += 1;

  return (
    <aside className="render-monitor">
      <div className="monitor-header">
        <h2>⚡ Render Monitor</h2>
        <button type="button" onClick={clearLog}>Clear</button>
      </div>

      {/* Cumulative renders per component since page load. These survive the
          mode switch (unlike each card's local badge, which resets because
          switching mode remounts the component — see useRenderCount.js). */}
      <div className="monitor-counts">
        {COMPONENT_ORDER.map((name) => (
          <div key={name} className={`count-chip chip-${name.toLowerCase()}`}>
            <span>{name}</span>
            <strong>{counts[name] ?? 0}</strong>
          </div>
        ))}
      </div>

      <ol className="monitor-log">
        {entries.length === 0 && (
          <li className="log-empty">Interact with the app — renders will appear here.</li>
        )}
        {entries.map((e) => (
          <li key={e.id} className={`log-entry entry-${e.name.toLowerCase()}`}>
            <span className="log-time">{e.time}</span>
            <span className="log-name">{e.name}</span>
            {e.kind === 'render' ? (
              <span className="log-detail">render #{e.count}</span>
            ) : (
              <span className="log-detail log-note">{e.note}</span>
            )}
          </li>
        ))}
      </ol>

      <p className="monitor-self muted small">
        monitor renders (kept out of the log): {selfRenders.current}
      </p>
    </aside>
  );
}
