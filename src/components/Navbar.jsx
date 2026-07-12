import { memo } from 'react';
import { useRenderCount } from '../hooks/useRenderCount';
import { useFlashOnRender } from '../hooks/useFlashOnRender';
import RenderBadge from './RenderBadge';

const LINKS = ['home', 'docs', 'lab', 'about'];

/**
 * Navbar receives a string (activeLink) and a FUNCTION (onNavigate).
 *
 * [CONCEPT: memo + function props]
 * Functions are compared by reference. If App recreates onNavigate on every
 * render (a plain inline function), then memo(Navbar) sees a "new" prop
 * every time and re-renders anyway — memo becomes useless. That is why
 * Optimized mode pairs React.memo with useCallback in App.jsx: useCallback
 * hands the memoized child the SAME function reference across renders.
 *
 * Clicking a link is the counter-example: activeLink genuinely changes, so
 * Navbar re-renders in BOTH modes. memo skips unnecessary renders — it never
 * skips necessary ones.
 */
function Navbar({ activeLink, onNavigate }) {
  const renders = useRenderCount('Navbar');
  const flashRef = useFlashOnRender();

  return (
    <nav ref={flashRef} className="component-card card-navbar">
      <RenderBadge name="Navbar" renders={renders} />
      <ul>
        {LINKS.map((link) => (
          // [CONCEPT: reconciliation of lists] stable keys let the diffing
          // algorithm match old and new <li> elements one-to-one.
          <li key={link}>
            <button
              className={link === activeLink ? 'nav-link active' : 'nav-link'}
              onClick={() => onNavigate(link)}
            >
              {link}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default Navbar;

/** Same component, shallow-comparing its props before rendering. */
export const MemoNavbar = memo(Navbar);
