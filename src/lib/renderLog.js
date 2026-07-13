/**
 * renderLog.js — a tiny external store that collects "who rendered, when"
 * events from every component in the app.
 *
 * [CONCEPT: observing renders without causing renders]
 * This store lives OUTSIDE React on purpose. If render counts were kept in
 * React state, writing "Header rendered" would itself trigger a re-render,
 * which would log another event... an infinite feedback loop. Instead,
 * components push events here (from useEffect, i.e. AFTER React committed
 * the real DOM mutations), and only <RenderMonitor /> subscribes to it via
 * useSyncExternalStore.
 */

let nextId = 1;
let entries = [];        // newest first, capped so the panel stays fast
let counts = {};         // cumulative renders per component since page load
let listeners = new Set();

// Immutable snapshot: useSyncExternalStore compares snapshots by reference,
// so we rebuild this object only when the data actually changes.
let snapshot = { entries, counts };

const MAX_ENTRIES = 200;

/** hh:mm:ss.mmm — millisecond precision so you can see that a whole
 *  cascade of child re-renders happens within the SAME few milliseconds
 *  (one reconciliation pass), not spread over time. */
function formatTime(date = new Date()) {
  return (
    date.toTimeString().slice(0, 8) +
    '.' +
    String(date.getMilliseconds()).padStart(3, '0')
  );
}

function emit() {
  snapshot = { entries, counts };
  listeners.forEach((l) => l());
}

/** Called by useRenderCount after every committed render of a component. */
export function logRender(name, localCount) {
  counts = { ...counts, [name]: (counts[name] ?? 0) + 1 };
  entries = [
    { id: nextId++, kind: 'render', name, count: counts[name], localCount, time: formatTime() },
    ...entries.slice(0, MAX_ENTRIES - 1),
  ];
  emit();
}

/** Free-form events (e.g. "ExpensiveList recomputed in 14ms"). */
export function logEvent(name, note) {
  entries = [
    { id: nextId++, kind: 'event', name, note, time: formatTime() },
    ...entries.slice(0, MAX_ENTRIES - 1),
  ];
  emit();
}

export function clearLog() {
  entries = [];
  counts = {};
  emit();
}

// ---- useSyncExternalStore contract -------------------------------------
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSnapshot() {
  return snapshot;
}
