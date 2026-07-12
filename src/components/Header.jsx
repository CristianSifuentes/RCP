import { memo } from 'react';
import { useRenderCount } from '../hooks/useRenderCount';
import { useFlashOnRender } from '../hooks/useFlashOnRender';
import RenderBadge from './RenderBadge';

/**
 * Header receives only two strings. They NEVER change while you type in the
 * form — and yet, in Unoptimized mode, Header re-renders on every keystroke.
 *
 * [CONCEPT: why parents cascade renders]
 * When App's state changes, React re-runs App. App's JSX produces a NEW
 * <Header title="..." /> element object (elements are plain objects,
 * recreated every render). By default React re-renders the child to find
 * out whether its output changed — it does NOT compare props for you.
 * Reconciliation then diffs Header's output and finds zero DOM changes,
 * so the real DOM is untouched... but the render work still happened.
 */
function Header({ title, subtitle }) {
  const renders = useRenderCount('Header');
  const flashRef = useFlashOnRender();

  return (
    <header ref={flashRef} className="component-card card-header">
      <RenderBadge name="Header" renders={renders} />
      <h1>{title}</h1>
      <p className="muted">{subtitle}</p>
    </header>
  );
}

export default Header;

/**
 * [CONCEPT: React.memo]
 * memo() wraps the component with a shallow prop comparison. If every prop
 * is === to the previous one, React SKIPS rendering this subtree entirely
 * and reuses the previous Virtual DOM. Strings compare by value, so
 * MemoHeader goes silent in Optimized mode while you type.
 */
export const MemoHeader = memo(Header);
