import { memo } from 'react';
import { useRenderCount } from '../hooks/useRenderCount';
import { useFlashOnRender } from '../hooks/useFlashOnRender';
import RenderBadge from './RenderBadge';

/**
 * [CONCEPT: referential identity of non-primitive props]
 * This array lives at module level, so it is created ONCE. If App instead
 * passed links={['GitHub', 'Docs']} inline, a brand-new array would be born
 * on every App render, memo's shallow comparison ([] !== []) would fail,
 * and MemoFooter would re-render every time despite "identical" content.
 * Stable references are what make React.memo effective.
 */
const FOOTER_LINKS = ['GitHub', 'Docs', 'React DevTools'];

function Footer({ appName }) {
  const renders = useRenderCount('Footer');
  const flashRef = useFlashOnRender();

  return (
    <footer ref={flashRef} className="component-card card-footer">
      <RenderBadge name="Footer" renders={renders} />
      <p>
        {appName} · {new Date().getFullYear()} ·{' '}
        {FOOTER_LINKS.map((l, i) => (
          <span key={l} className="footer-link">
            {l}
            {i < FOOTER_LINKS.length - 1 ? ' / ' : ''}
          </span>
        ))}
      </p>
    </footer>
  );
}

export default Footer;

export const MemoFooter = memo(Footer);
