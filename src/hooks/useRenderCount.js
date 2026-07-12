import { useEffect, useRef } from 'react';
import { logRender } from '../lib/renderLog';

/**
 * useRenderCount — counts how many times the calling component has rendered
 * and reports each render to the RenderMonitor.
 *
 * [CONCEPT: render vs. commit]
 * A "render" is React calling your component function to produce a new
 * Virtual DOM tree. We count it with a ref (refs survive re-renders without
 * causing them). We *report* it from useEffect with NO dependency array:
 * such an effect runs after EVERY commit, which makes it a perfect
 * "this component just rendered and React flushed the result to the real
 * DOM" signal.
 *
 * [CONCEPT: reconciliation / remounting]
 * The ref-based counter resets to 1 if the component is UNMOUNTED and
 * mounted again. That is exactly what happens when you flip the
 * Unoptimized/Optimized switch: App swaps <Header /> for <MemoHeader />,
 * the element *type* changes, and React's diffing algorithm does not try
 * to match the old subtree — it tears it down and builds a new one.
 * Watching the local counter reset while the RenderMonitor's cumulative
 * counter keeps growing makes that teardown visible.
 */
export function useRenderCount(name) {
  const renders = useRef(0);
  renders.current += 1; // incremented during render — cheap and ref-safe

  useEffect(() => {
    // Runs after every commit (no dependency array on purpose).
    logRender(name, renders.current);
  });

  return renders.current;
}
