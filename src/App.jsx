import { useCallback, useReducer, useState } from 'react';
import Header, { MemoHeader } from './components/Header';
import Navbar, { MemoNavbar } from './components/Navbar';
import Section, { MemoSection } from './components/Section';
import Footer, { MemoFooter } from './components/Footer';
import RenderMonitor from './components/RenderMonitor';
import ControlPanel from './components/ControlPanel';
import { useRenderCount } from './hooks/useRenderCount';
import { useFlashOnRender } from './hooks/useFlashOnRender';
import RenderBadge from './components/RenderBadge';

/**
 * App — owner of ALL the state in this lab.
 *
 * [CONCEPT: the render cascade]
 * Every keystroke in the form calls a setState that lives HERE. React then
 * re-runs App, producing a fresh Virtual DOM tree for the entire page. What
 * happens to each child is the lesson:
 *   - Unoptimized: React re-runs every child, diffs their output, and finds
 *     (for Header/Navbar/Footer) nothing to change in the real DOM. Wasted
 *     CPU, zero DOM writes — the Virtual DOM saved the DOM, not the CPU.
 *   - Optimized: memo() compares props first and skips children whose props
 *     are identical, so the cascade stops one level down.
 */
export default function App() {
  const renders = useRenderCount('App');
  const flashRef = useFlashOnRender();

  const [optimized, setOptimized] = useState(false);
  const [activeLink, setActiveLink] = useState('home');
  const [form, setForm] = useState({ name: '', email: '', topic: 'virtual-dom', message: '' });
  const [query, setQuery] = useState('');
  const [sortAsc, setSortAsc] = useState(true);

  // A state value nobody renders — exists only so the "Force App re-render"
  // button can prove that React re-renders on ANY state change, visible or not.
  const [, forceRender] = useReducer((n) => n + 1, 0);

  /**
   * [CONCEPT: useCallback]
   * Two versions of every handler:
   *   - "unstable": a fresh function object each App render. Passing it to a
   *     memo() child silently breaks the memo (new reference → props differ).
   *   - "stable": useCallback returns the SAME reference across renders
   *     (empty deps + functional setState updates, so it never goes stale).
   * Hooks must be called unconditionally, so both versions always exist and
   * the mode decides which one is passed down.
   */
  const handleFieldChangeUnstable = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const handleFieldChangeStable = useCallback(
    (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value })),
    []
  );

  const handleNavigateUnstable = (link) => setActiveLink(link);
  const handleNavigateStable = useCallback((link) => setActiveLink(link), []);

  const handleQueryChangeUnstable = (e) => setQuery(e.target.value);
  const handleQueryChangeStable = useCallback((e) => setQuery(e.target.value), []);

  const handleSortToggleUnstable = () => setSortAsc((s) => !s);
  const handleSortToggleStable = useCallback(() => setSortAsc((s) => !s), []);

  const onFieldChange = optimized ? handleFieldChangeStable : handleFieldChangeUnstable;
  const onNavigate = optimized ? handleNavigateStable : handleNavigateUnstable;
  const onQueryChange = optimized ? handleQueryChangeStable : handleQueryChangeUnstable;
  const onSortToggle = optimized ? handleSortToggleStable : handleSortToggleUnstable;

  /**
   * [CONCEPT: element type drives reconciliation]
   * Header and memo(Header) are DIFFERENT component types. When the switch
   * flips, the diffing algorithm sees a type change at these positions and
   * unmounts/remounts the subtree instead of updating it — watch every
   * card's local "renders" badge reset to 1 while the RenderMonitor's
   * cumulative counters keep counting.
   */
  const H = optimized ? MemoHeader : Header;
  const N = optimized ? MemoNavbar : Navbar;
  const S = optimized ? MemoSection : Section;
  const F = optimized ? MemoFooter : Footer;

  return (
    <div className={optimized ? 'app mode-optimized' : 'app mode-unoptimized'}>
      <main ref={flashRef} className="app-main component-card card-app">
        <div className="app-toolbar">
          <RenderBadge name="App" renders={renders} />
          <ControlPanel
            optimized={optimized}
            onToggleMode={() => setOptimized((o) => !o)}
            onForceRender={forceRender}
          />
        </div>

        <H
          title="React Rendering Lab"
          subtitle="Type, click, toggle — every flash below is one component re-rendering."
        />
        <N activeLink={activeLink} onNavigate={onNavigate} />
        <S
          form={form}
          onFieldChange={onFieldChange}
          query={query}
          sortAsc={sortAsc}
          onQueryChange={onQueryChange}
          onSortToggle={onSortToggle}
          optimized={optimized}
        />
        <F appName="React Rendering Lab" />
      </main>

      <RenderMonitor />
    </div>
  );
}
