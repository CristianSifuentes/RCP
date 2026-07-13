# React Rendering Lab (RCP)

An interactive, instrumented React 18 application that makes the renderer's invisible decisions visible: the Virtual DOM, reconciliation, the render cascade, and the exact mechanics of `React.memo`, `useCallback`, and `useMemo` — how performance works when rendering only specific components.

![Language](https://img.shields.io/badge/language-JavaScript-f7df1e)
![React](https://img.shields.io/badge/react-18.3-61dafb)
![Build](https://img.shields.io/badge/build-Vite-646cff)
![License](https://img.shields.io/badge/license-Apache--2.0-blue)

## Table of Contents

- [Overview](#overview)
- [Mental Model](#mental-model)
- [Repository Structure](#repository-structure)
- [Core Concepts / Deep Dive](#core-concepts--deep-dive)
  - [App.jsx — the single owner of state](#appjsx--the-single-owner-of-state)
  - [Header.jsx — the cascade, and React.memo](#headerjsx--the-cascade-and-reactmemo)
  - [Navbar.jsx — memo plus function props](#navbarjsx--memo-plus-function-props)
  - [Footer.jsx — referential identity of non-primitive props](#footerjsx--referential-identity-of-non-primitive-props)
  - [Section.jsx — memo cannot skip real work](#sectionjsx--memo-cannot-skip-real-work)
  - [ExpensiveList.jsx — useMemo as a computation cache](#expensivelistjsx--usememo-as-a-computation-cache)
  - [useRenderCount.js and useFlashOnRender.js — making renders observable](#userendercountjs-and-useflashonrenderjs--making-renders-observable)
  - [renderLog.js and RenderMonitor.jsx — an external store via useSyncExternalStore](#renderlogjs-and-rendermonitorjsx--an-external-store-via-usesyncexternalstore)
  - [main.jsx — why StrictMode is deliberately off](#mainjsx--why-strictmode-is-deliberately-off)
- [Getting Started](#getting-started)
- [React Compiler and the Future of Manual Memoization](#react-compiler-and-the-future-of-manual-memoization)
- [Further Reading / Related Repos](#further-reading--related-repos)

## Overview

Most explanations of React rendering performance are theoretical: a diagram of a fiber tree, a paragraph about "shallow comparison," a code snippet you're told to trust. This repository takes a different approach — every component on screen **flashes with an amber ring the instant it re-renders**, carries a live per-component render counter, and reports to an on-screen **Render Monitor** with millisecond-precision timestamps. A single switch (`optimized` state in `src/App.jsx`) swaps every top-level child between its plain version and its `React.memo`-wrapped counterpart, so you can toggle the exact same UI between "everything re-renders on every keystroke" and "only what actually changed re-renders" — and watch the difference happen in real time rather than reading about it.

Concretely, the app demonstrates:

- **The Virtual DOM and reconciliation** — why React diffs JS objects instead of touching the DOM directly, and how the diffing algorithm decides between updating a node in place, tearing it down and remounting, or matching list items by `key`.
- **The render cascade** — why children re-render by default whenever their parent re-renders, regardless of whether their own props changed.
- **`React.memo`** — a shallow prop-equality gate that can stop the cascade at a subtree boundary.
- **Referential equality traps** — how `useCallback`, module-level constant arrays, and unstable inline literals determine whether `memo` actually does anything.
- **`useMemo`** — caching an expensive computation's *result* inside a render that is already happening, as distinct from `memo`, which skips the render itself.
- **`useSyncExternalStore`** — the sanctioned way to observe renders (a render log) without the observation itself causing more renders.

There is no backend and no state management library — just React 18 and Vite — so everything you observe is React's native, un-abstracted behavior.

## Mental Model

The component tree is fixed; what changes between **Unoptimized** and **Optimized** mode is which element *type* each position in the tree holds (`Header` vs. `MemoHeader`, etc., swapped in `src/App.jsx`) and whether the handlers passed down are referentially stable (`useCallback`) or freshly created on every render.

```mermaid
flowchart TB
    subgraph State["App.jsx — owns ALL state"]
        S0["setForm / setQuery / setSortAsc /\nsetActiveLink / forceRender"]
    end

    S0 -->|"re-run App on every keystroke"| App["App()"]

    App --> CP["ControlPanel\n(always plain — presentational)"]
    App --> H["Header / MemoHeader\nprops: title, subtitle — NEVER change"]
    App --> N["Navbar / MemoNavbar\nprops: activeLink, onNavigate"]
    App --> SEC["Section / MemoSection\nprops: form, query, sortAsc — CHANGE every keystroke"]
    App --> F["Footer / MemoFooter\nprops: appName — NEVER changes"]
    App -.->|"external store, not props"| RM["RenderMonitor\nuseSyncExternalStore(renderLog)"]

    SEC --> EL["ExpensiveList / MemoExpensiveList\nuseMemo([query, sortAsc]) caches\nfilter+sort of 2,000 items"]

    classDef cascade fill:#ffdca8,stroke:#b8730a,color:#3a2100;
    classDef isolated fill:#c9f2d8,stroke:#1f9d55,color:#0b3a1f;
    classDef alwaysRenders fill:#ffd0d0,stroke:#c0392b,color:#4a0f0f;
    classDef store fill:#dcd6f7,stroke:#6c5ce7,color:#241b4d;

    class H,N,F cascade
    class SEC,EL alwaysRenders
    class RM store

    %% Optimized mode note
    note1["Optimized mode: memo() shallow-compares props.\nIdentical props -> subtree skipped entirely (green path).\nGenuinely changed props (Section's form/query, Navbar's\nactiveLink) still render (red path) — memo skips\nredundant work, never real work."]
```

Read the diagram as two overlaid worlds sharing one tree shape:

- **Unoptimized mode** — every keystroke in `Section`'s form re-runs `App`, and `App` re-runs *every* child unconditionally (the orange/red nodes all flash). React has to run `Header`, `Navbar`, and `Footer` to *discover* their output didn't change; the Virtual DOM diff then finds zero real-DOM mutations for them, but the render work already happened.
- **Optimized mode** — `Header`, `Navbar`, and `Footer` become their `memo()`-wrapped versions. Their props are unchanged (or, for `Footer`'s link array, a module-level constant with a stable reference), so `memo`'s shallow comparison short-circuits the render before it starts — the cascade stops one level below `App`. `Section` and `ExpensiveList` (red) render regardless of mode when their own props genuinely change, because `memo` cannot skip work that is actually necessary.

## Repository Structure

```
RCP/
├── index.html                    Vite entry HTML — mounts #root
├── package.json                  react-rendering-lab — scripts: dev / build / preview
├── vite.config.js                Vite + @vitejs/plugin-react
├── LICENSE                       Apache License 2.0
└── src/
    ├── main.jsx                  createRoot().render(<App />) — StrictMode intentionally OFF
    ├── App.jsx                   Owns ALL state; the optimized/unoptimized element-type swap
    ├── index.css                 Card layout, render-flash animation, monitor styling
    ├── components/
    │   ├── ControlPanel.jsx      Unoptimized/Optimized switch + "Force re-render" button
    │   ├── Header.jsx            memo() showcase — static props, exports Header + MemoHeader
    │   ├── Navbar.jsx            memo() + function-prop showcase, exports Navbar + MemoNavbar
    │   ├── Section.jsx           The controlled form; props change every keystroke by design
    │   ├── ExpensiveList.jsx     useMemo showcase — filters/sorts 2,000 synthetic items
    │   ├── Footer.jsx            Module-level constant array — stable reference for memo
    │   ├── RenderBadge.jsx       Presentational "renders: N" label used by every card
    │   └── RenderMonitor.jsx     Live console fed by useSyncExternalStore
    ├── hooks/
    │   ├── useRenderCount.js     Ref-based render counter + reports to the external log
    │   └── useFlashOnRender.js   Effect-with-no-deps that restarts a CSS flash on every commit
    └── lib/
        └── renderLog.js          The external store: subscribe / getSnapshot / logRender / logEvent
```

Every concept anchor in the source is tagged with a `[CONCEPT: …]` comment — `grep -rn "CONCEPT" src/` lists all of them in place.

## Core Concepts / Deep Dive

### App.jsx — the single owner of state

All state — `optimized`, `activeLink`, `form`, `query`, `sortAsc`, and an unused `forceRender` counter — lives in `App`. This is deliberate: every `setState` anywhere in the lab re-runs `App`, which is the trigger for the render cascade under discussion.

```jsx
const H = optimized ? MemoHeader : Header;
const N = optimized ? MemoNavbar : Navbar;
const S = optimized ? MemoSection : Section;
const F = optimized ? MemoFooter : Footer;
```

This is the mechanism behind the whole lab. `Header` and `MemoHeader` are **different component types** as far as React's reconciler is concerned (`memo()` returns a distinct object wrapping the original). Flipping the switch changes which type occupies each position in the tree, which is a *type* change during reconciliation — not a props update. React tears down the old subtree and mounts a fresh one, which is why each card's local render badge (backed by a `useRef` counter) resets to 1 on toggle, while the `RenderMonitor`'s cumulative counts (backed by the external store) keep climbing.

`App.jsx` also carries two versions of every event handler:

```jsx
const handleFieldChangeUnstable = (e) =>
  setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
const handleFieldChangeStable = useCallback(
  (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value })),
  []
);
```

The "unstable" version is a fresh function object on every `App` render — passing it to a `memo`-wrapped child breaks the memoization silently, because function props are compared by reference. The "stable" version, built with `useCallback` and an empty dependency array plus a functional `setState` updater (so it never closes over stale state), keeps the same reference across renders. `optimized` decides which one is actually wired up, letting you prove the difference by flipping one switch.

### Header.jsx — the cascade, and React.memo

```jsx
function Header({ title, subtitle }) {
  const renders = useRenderCount('Header');
  ...
}
export const MemoHeader = memo(Header);
```

`Header`'s props (`title`, `subtitle`) never change after mount. In Unoptimized mode it still re-renders on every keystroke in the form below, because React does not compare props on your behalf by default — a parent re-render unconditionally re-runs its children so that React can *discover* whether their output changed. Reconciliation then diffs `Header`'s output, finds it byte-for-byte identical, and performs zero real DOM writes — the render CPU cost is paid regardless.

`memo(Header)` inserts a shallow prop-equality check *before* the render call. Because `title` and `subtitle` are strings compared by value, `MemoHeader` sees `===` props on every subsequent `App` render and skips rendering the subtree entirely — no Virtual DOM produced, no diff performed, no wasted work.

### Navbar.jsx — memo plus function props

```jsx
function Navbar({ activeLink, onNavigate }) { ... }
export const MemoNavbar = memo(Navbar);
```

`Navbar` receives a string and a **function**. Functions are always compared by reference, so if `App` handed `MemoNavbar` a fresh inline arrow function every render, `memo` would see a "new" prop every time and re-render regardless of being wrapped — memo is defeated by an unstable callback. This is exactly why Optimized mode pairs `React.memo` on the child with `useCallback` on the parent: `useCallback` is what actually keeps the reference stable; `memo` is only as effective as the stability of what it's given.

Clicking a nav link is the necessary counter-example: `activeLink` genuinely changes, so `Navbar` re-renders in *both* modes — `memo` skips unnecessary renders, it never skips renders that are actually required by a real prop change.

### Footer.jsx — referential identity of non-primitive props

```jsx
const FOOTER_LINKS = ['GitHub', 'Docs', 'React DevTools'];

function Footer({ appName }) { ... }
export const MemoFooter = memo(Footer);
```

`FOOTER_LINKS` lives at module scope, created once when the module loads. If it were instead written inline as `links={['GitHub', 'Docs']}` inside JSX, a new array object would be born on every `App` render; `memo`'s `Object.is`-based shallow comparison (`[] !== []`) would fail even though the *contents* are identical, and `MemoFooter` would re-render every time despite looking "memoized." This is the single most common way engineers accidentally defeat `React.memo` in production code — passing array/object/function literals inline instead of holding stable references.

### Section.jsx — memo cannot skip real work

```jsx
function Section({ form, onFieldChange, query, sortAsc, onQueryChange, onSortToggle, optimized }) { ... }
export const MemoSection = memo(Section);
```

`Section` is memoized too, in Optimized mode — but typing in the form changes `form` on every keystroke, so its props are genuinely different each time and it re-renders in both modes. This is correct behavior, not a memo failure: `Section` displays the input values, so it *must* re-render for the UI to stay in sync. `React.memo` — like any memoization — only pays off when it's plausible for the inputs to repeat; it cannot and should not skip work the output actually depends on.

### ExpensiveList.jsx — useMemo as a computation cache

```jsx
const visibleItems = useMemo(() => {
  const t0 = performance.now();
  const q = query.trim().toLowerCase();
  const filtered = ITEMS.filter((item) => {
    burnCpu(item.id); // artificial weight — this is the "expensive" part
    return item.name.includes(q);
  });
  filtered.sort((a, b) => (sortAsc ? a.price - b.price : b.price - a.price));
  ...
  return filtered;
}, [query, sortAsc]); // ← the cache key. Nothing else can invalidate it.
```

`ExpensiveList` filters and sorts a 2,000-item array (`ITEMS`, generated once at module load) with an artificial CPU-burning step per item so the recompute cost is measurable in milliseconds. `useMemo` caches the *result* of this computation and keyed on `[query, sortAsc]`: on any other render — say, `Section` re-rendered only because the *Message* field changed — React returns the cached array without ever invoking the filter/sort function. An effect after every commit reports `RECOMPUTED … ms (deps changed)` or `useMemo CACHE HIT (deps unchanged)` to the render log, making the cache behavior observable rather than assumed.

This component is exported both plain and wrapped:

```jsx
export const MemoExpensiveList = memo(ExpensiveList);
```

`memo` and `useMemo` operate at different layers, and this file is the clearest place in the repo to see it: `memo` can skip the *entire render function call* when props are unchanged — in Optimized mode, typing your name in the form never even reaches `ExpensiveList`, so there is no "cache hit" log line, because there was no render at all. `useMemo` only ever helps *inside* a render that is already happening — it cannot prevent the render itself.

### useRenderCount.js and useFlashOnRender.js — making renders observable

```js
export function useRenderCount(name) {
  const renders = useRef(0);
  renders.current += 1; // incremented during render — cheap and ref-safe
  useEffect(() => {
    logRender(name, renders.current); // runs after every commit, no deps
  });
  return renders.current;
}
```

The counter increments synchronously during render (a `ref` mutation causes no re-render of its own), and is reported from a dependency-less `useEffect`, which React guarantees to run after *every* commit — an honest signal of "this component rendered and React flushed it to the DOM." Because the ref resets on unmount, flipping the optimized switch (a type change, see above) visibly resets each card's local badge to 1.

```js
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
```

Same dependency-less-effect trick drives the visual flash: if `React.memo` skipped a component, its effect never runs, and the card stays visually dark — the flash is therefore a faithful proxy for "React actually re-ran and committed this component," not just "time passed."

### renderLog.js and RenderMonitor.jsx — an external store via useSyncExternalStore

```js
// renderLog.js
export function subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); }
export function getSnapshot() { return snapshot; }
```

```jsx
// RenderMonitor.jsx
const { entries, counts } = useSyncExternalStore(subscribe, getSnapshot);
```

The render log is intentionally kept **outside** React state. If render counts were tracked with `useState`, writing "Header rendered" would itself trigger a re-render, which would log another event, in an infinite feedback loop. Instead, components push events into a plain module-scoped store from inside `useEffect` (i.e., after React has already committed), and only `RenderMonitor` subscribes to it, via `useSyncExternalStore` — React's sanctioned primitive for reading mutable external state safely (including under concurrent rendering, where a store could otherwise be read inconsistently mid-render). Note also that `RenderMonitor` deliberately does not call `useRenderCount` on itself, since it cannot observe the store it feeds into without recreating the same loop; its own render count is tracked in a private, unreported ref.

### main.jsx — why StrictMode is deliberately off

```jsx
// NOTE: We deliberately do NOT wrap the app in <React.StrictMode>.
createRoot(document.getElementById('root')).render(<App />);
```

`StrictMode` intentionally double-invokes render functions in development to help surface impure renders. In this lab, that would double every render counter and confuse the very lesson the counters exist to teach. It is off here for pedagogical clarity only — the repository is explicit that real applications should keep `StrictMode` on.

## Getting Started

The scripts below are copied directly from `package.json`:

```bash
npm install
npm run dev       # vite       → http://localhost:5173
npm run build     # vite build
npm run preview   # vite preview
```

No backend and no state-management library are involved — dependencies are limited to `react`, `react-dom`, `vite`, and `@vitejs/plugin-react` — so everything observed while running the app is React 18's native behavior.

A suggested walkthrough once the dev server is running:

1. Type in the form while in **Unoptimized** mode. `Header`, `Navbar`, and `Footer` all flash even though their props never change.
2. Click **Force App re-render**. Every card flashes again, even though the bumped state is never displayed — proof that React cannot know a render is pointless until it runs it.
3. Flip to **Optimized** and type again. Only `App` and `Section` flash; `memo` stopped the cascade at `Header`, `Navbar`, and `Footer`.
4. Click a nav link while still Optimized. `Navbar` flashes — its `activeLink` prop genuinely changed, so `memo` correctly lets it through.
5. Compare typing in the **filter** field vs. the **message** field: both re-render `ExpensiveList`, but the monitor reports `RECOMPUTED … ms` for one and `useMemo CACHE HIT` for the other.

## React Compiler and the Future of Manual Memoization

Every optimization demonstrated here — `React.memo`, `useCallback`, `useMemo`, and the discipline of holding stable references for arrays and objects — is manual: the engineer decides which boundaries are worth a memoization check and pays a small comparison cost at every one of them, even the ones (like `Footer`) that are cheap enough not to matter.

React Compiler changes that calculus. It statically analyzes component and hook code and inserts memoization automatically wherever it is safe and beneficial, effectively auto-generating the equivalent of `memo`/`useMemo`/`useCallback` boundaries without the developer writing them by hand. In a React-Compiler-compiled version of this lab, the "Unoptimized" and "Optimized" modes shown here would largely converge: the compiler would infer that `Header`'s and `Footer`'s props are unchanged and skip their re-renders, and it would stabilize `App`'s handlers automatically, without `useCallback` in sight.

That does not make this repository's lessons obsolete — it makes them more important to have internalized once, and less important to hand-apply forever:

- The **mental model** (why children re-render by default, what reconciliation actually diffs, why referential equality is the currency memoization spends) is exactly what the compiler is automating; understanding it is what lets you read compiler output, debug a case the compiler couldn't safely optimize (e.g., a ref mutated during render, or a component escaping the compiler's whitelisted patterns), or reason about performance in a codebase not yet on the compiler.
- The **instrumentation** in this repo (`useRenderCount`, `useFlashOnRender`, the `renderLog` external store) remains a valid, compiler-independent way to verify — rather than assume — that a memoization boundary (manual or compiler-inserted) is doing what you think it's doing.
- `useMemo`'s specific job — caching an *expensive computed value*, as opposed to skipping a *component render* — is a distinction the compiler also automates for eligible code, but the underlying reasoning (cache key correctness, when memoizing a computation is actually worth it) still needs a human decision at the boundary of what's "expensive."

In short: this lab teaches the primitives React Compiler exists to stop making you write by hand. Knowing them well is what will let you evaluate, trust, and eventually debug the compiler's output rather than treat it as a black box.

## Further Reading / Related Repos

Part of Cristian Sifuentes' series of focused, single-concept React repositories under [github.com/CristianSifuentes](https://github.com/CristianSifuentes):

- [ACHooks](https://github.com/CristianSifuentes/ACHooks) — Advanced/custom React hooks patterns.
- [CRUP](https://github.com/CristianSifuentes/CRUP) — Create, Read, Update, (Patch/Delete) patterns in React.
- [POptimizationCodeSplitting-](https://github.com/CristianSifuentes/POptimizationCodeSplitting-) — Performance optimization via code splitting.
- **RCP** — this repo: rendering performance, memoization boundaries, and the render cascade.
- [ILGState-](https://github.com/CristianSifuentes/ILGState-) — Local vs. global state strategies.
- [ATypeScript](https://github.com/CristianSifuentes/ATypeScript) — Advanced TypeScript patterns.
- [SAPatterns](https://github.com/CristianSifuentes/SAPatterns) — Software architecture patterns.
- [tsconfig_](https://github.com/CristianSifuentes/tsconfig_) — TypeScript configuration deep dives.
- [rxt-mastery_](https://github.com/CristianSifuentes/rxt-mastery_) — React + TypeScript mastery notes.
- [React-State-Data-Management](https://github.com/CristianSifuentes/React-State-Data-Management) — State and data management strategies in React.
- [Architectural-Server-Side-Paradigms](https://github.com/CristianSifuentes/Architectural-Server-Side-Paradigms) — Server-side architectural paradigms.
- [React-Essential-2026-Skills](https://github.com/CristianSifuentes/React-Essential-2026-Skills) — Essential React skills going into 2026.
- [React-Advanced-Patterns-Performance](https://github.com/CristianSifuentes/React-Advanced-Patterns-Performance) — Advanced React patterns focused on performance.
- [agentReact-](https://github.com/CristianSifuentes/agentReact-) — React in agent-driven / AI-assisted workflows.
- [_ReactHooks](https://github.com/CristianSifuentes/_ReactHooks) — Core React hooks reference.
- [_PropDrillingReact](https://github.com/CristianSifuentes/_PropDrillingReact) — Prop drilling: problems and alternatives.
- [ReactAdvancedConceptsStudio_](https://github.com/CristianSifuentes/ReactAdvancedConceptsStudio_) — Studio of advanced React concepts.
