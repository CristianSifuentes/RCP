import { memo } from 'react';
import { useRenderCount } from '../hooks/useRenderCount';
import { useFlashOnRender } from '../hooks/useFlashOnRender';
import RenderBadge from './RenderBadge';
import ExpensiveList, { MemoExpensiveList } from './ExpensiveList';

/**
 * Section holds the controlled form. Its state lives in App (lifted up) so
 * that every keystroke re-renders the PARENT — that is what lets you watch
 * the render cascade reach (or not reach) Header, Navbar and Footer.
 *
 * [CONCEPT: memo can't help a component whose props really change]
 * Section is also wrapped in memo() in Optimized mode, but typing changes
 * `form`, so its props are genuinely different on every keystroke and it
 * re-renders in both modes. Correct behavior: it displays the input values,
 * so it MUST re-render. Memoization skips redundant work, never real work.
 *
 * [CONCEPT: controlled inputs & the Virtual DOM diff]
 * Each keystroke: setState → App renders → Section renders → new Virtual
 * DOM where only ONE attribute changed (this input's `value`). The diffing
 * algorithm walks both trees, sees that <h2>, <label>s and the other
 * <input>s produced identical elements, and mutates just the single real
 * DOM property that differs. Check the "paint flashing" of your browser
 * DevTools if you want the browser-level proof.
 */
function Section({ form, onFieldChange, query, sortAsc, onQueryChange, onSortToggle, optimized }) {
  const renders = useRenderCount('Section');
  const flashRef = useFlashOnRender();

  // Same swap trick App uses for Header/Navbar/Footer, one level deeper.
  const List = optimized ? MemoExpensiveList : ExpensiveList;

  return (
    <section ref={flashRef} className="component-card card-section">
      <RenderBadge name="Section" renders={renders} />
      <h2>Live form — every keystroke is a state change in App</h2>

      <form className="lab-form" onSubmit={(e) => e.preventDefault()}>
        <label>
          Name
          <input name="name" value={form.name} onChange={onFieldChange} placeholder="Ada Lovelace" />
        </label>
        <label>
          Email
          <input name="email" value={form.email} onChange={onFieldChange} placeholder="ada@lab.dev" />
        </label>
        <label>
          Topic
          <select name="topic" value={form.topic} onChange={onFieldChange}>
            <option value="virtual-dom">Virtual DOM</option>
            <option value="reconciliation">Reconciliation</option>
            <option value="memoization">Memoization</option>
          </select>
        </label>
        <label>
          Message
          <textarea name="message" value={form.message} onChange={onFieldChange} rows={2}
            placeholder="Type here and watch which cards flash…" />
        </label>
      </form>

      <div className="list-controls">
        <label>
          Filter the big list
          <input value={query} onChange={onQueryChange} placeholder="e.g. quantum" />
        </label>
        <button type="button" onClick={onSortToggle}>
          Sort by price: {sortAsc ? 'ascending ↑' : 'descending ↓'}
        </button>
      </div>

      {/*
        [CONCEPT: useMemo scope] Typing in the fields above re-renders
        Section, and therefore ExpensiveList (in Unoptimized mode). Watch its
        badge: it renders, but reports "cache hit" because its useMemo deps
        (query, sortAsc) did not change. Only the two controls right above
        actually invalidate the cache.
      */}
      <List query={query} sortAsc={sortAsc} />
    </section>
  );
}

export default Section;

export const MemoSection = memo(Section);
