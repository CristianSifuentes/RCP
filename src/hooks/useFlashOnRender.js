import { useEffect, useRef } from 'react';

/**
 * useFlashOnRender — makes a component visibly flash every time it renders.
 * Attach the returned ref to the component's root DOM node.
 *
 * [CONCEPT: making re-renders visible]
 * The effect has no dependency array, so it runs after EVERY commit of this
 * component. If React skipped the component (e.g. React.memo found identical
 * props), the effect does not run and the card stays quiet — the flash is
 * therefore an honest, at-a-glance signal of "React re-ran this component
 * and committed it".
 *
 * Implementation detail: removing the CSS class, forcing a reflow with
 * offsetWidth, and re-adding the class restarts the CSS animation even when
 * renders arrive faster than the animation duration (e.g. fast typing).
 */
export function useFlashOnRender() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove('render-flash');
    void el.offsetWidth; // force reflow so the animation restarts from 0
    el.classList.add('render-flash');
  });

  return ref;
}
