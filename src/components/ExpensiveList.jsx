import { memo, useEffect, useMemo, useRef } from 'react';
import { useRenderCount } from '../hooks/useRenderCount';
import { useFlashOnRender } from '../hooks/useFlashOnRender';
import RenderBadge from './RenderBadge';
import { logEvent } from '../lib/renderLog';

/**
 * [CONCEPT: stable data references]
 * 2,000 items generated ONCE at module load. Because the array reference
 * never changes, it can safely sit in useMemo's dependency list without
 * ever invalidating the cache.
 */
const ADJECTIVES = ['quantum', 'atomic', 'lunar', 'solar', 'crimson', 'hollow', 'rapid', 'silent', 'golden', 'frozen'];
const NOUNS = ['widget', 'reactor', 'sensor', 'module', 'gizmo', 'engine', 'crystal', 'beacon', 'circuit', 'droid'];

const ITEMS = Array.from({ length: 2000 }, (_, i) => ({
  id: i,
  name: `${ADJECTIVES[i % ADJECTIVES.length]} ${NOUNS[Math.floor(i / 10) % NOUNS.length]} #${i}`,
  price: Math.round(((i * 9973) % 100000)) / 100,
  rating: ((i * 37) % 50) / 10,
}));

/** Deliberately wasteful per-item work so the cost of recomputing is
 *  measurable (a few ms), making cache hits vs. recomputes obvious. */
function burnCpu(seed) {
  let x = seed;
  for (let i = 0; i < 2500; i++) x = (x * 31 + 7) % 1000003;
  return x;
}

/**
 * ExpensiveList — the useMemo showcase.
 *
 * [CONCEPT: useMemo]
 * Filtering + sorting 2,000 items with artificial CPU weight is expensive.
 * useMemo caches the RESULT and only re-runs the computation when a
 * dependency (query, sortAsc) changes. On every other render — e.g. the
 * parent re-rendered because you typed your name in the form — React
 * returns the cached array without executing the function at all.
 */
function ExpensiveList({ query, sortAsc }) {
  const renders = useRenderCount('ExpensiveList');
  const flashRef = useFlashOnRender();

  // Instrumentation refs: refs let us record facts about the computation
  // without triggering extra renders.
  const stats = useRef({ computes: 0, lastMs: 0 });
  const reportedComputes = useRef(0);

  const visibleItems = useMemo(() => {
    const t0 = performance.now();
    const q = query.trim().toLowerCase();
    const filtered = ITEMS.filter((item) => {
      burnCpu(item.id); // artificial weight — this is the "expensive" part
      return item.name.includes(q);
    });
    filtered.sort((a, b) => (sortAsc ? a.price - b.price : b.price - a.price));
    stats.current.computes += 1;
    stats.current.lastMs = performance.now() - t0;
    return filtered;
  }, [query, sortAsc]); // ← the cache key. Nothing else can invalidate it.

  // After each commit, report whether this render recomputed or reused the
  // cache, so the RenderMonitor tells the story in real time.
  useEffect(() => {
    if (stats.current.computes > reportedComputes.current) {
      reportedComputes.current = stats.current.computes;
      logEvent(
        'ExpensiveList',
        `RECOMPUTED ${visibleItems.length} items in ${stats.current.lastMs.toFixed(1)}ms (deps changed)`
      );
    } else {
      logEvent('ExpensiveList', 'render, but useMemo CACHE HIT (deps unchanged)');
    }
  });

  const recomputed = stats.current.computes > reportedComputes.current;

  return (
    <div ref={flashRef} className="component-card card-list">
      <RenderBadge name="ExpensiveList" renders={renders} />
      <div className="list-stats">
        <span className={recomputed ? 'stat stat-hot' : 'stat'}>
          computed {stats.current.computes}× / rendered {renders}×
        </span>
        <span className="stat">last compute: {stats.current.lastMs.toFixed(1)}ms</span>
        <span className="stat">{visibleItems.length} matches</span>
      </div>
      <ul className="big-list">
        {/*
          [CONCEPT: keyed list diffing] Only the first 40 matches reach the
          real DOM. Stable keys (item.id) let reconciliation reorder/reuse
          existing <li> nodes when the sort flips, instead of recreating all
          of them.
        */}
        {visibleItems.slice(0, 40).map((item) => (
          <li key={item.id}>
            <span className="item-name">{item.name}</span>
            <span className="item-price">${item.price.toFixed(2)}</span>
            <span className="item-rating">★ {item.rating.toFixed(1)}</span>
          </li>
        ))}
      </ul>
      {visibleItems.length > 40 && (
        <p className="muted small">…showing 40 of {visibleItems.length} (keeps the DOM diff small)</p>
      )}
    </div>
  );
}

export default ExpensiveList;

/**
 * [CONCEPT: memo + useMemo are different layers]
 * memo() can skip the WHOLE component when props are unchanged — in
 * Optimized mode, typing your name doesn't even reach ExpensiveList, so you
 * won't see "cache hit" lines: there was no render at all. useMemo only
 * helps once the component is already rendering.
 */
export const MemoExpensiveList = memo(ExpensiveList);
