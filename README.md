# ⚡ React Rendering Lab

An interactive lab to **see** — not just read about — how React's rendering engine works: the Virtual DOM, reconciliation (the diffing algorithm), render cascades, and the memoization tools (`React.memo`, `useMemo`, `useCallback`) that tame them.

Every component on screen **flashes with an amber ring the instant it re-renders**, carries a live render counter, and reports to an on-screen **Render Monitor** (a console with millisecond timestamps). Flip one switch and watch the exact same UI go from "everything re-renders on every keystroke" to "only what changed re-renders."

## Quick start

```bash
npm install
npm run dev      # → http://localhost:5173
```

No backend, no state libraries — just React 18 + Vite, so what you observe is React's native behavior with zero noise.

## Component architecture

```
App  (owns ALL state: mode switch, form, filter, sort, active nav link)
├── ControlPanel     Unoptimized/Optimized switch + "Force re-render" button
├── Header           receives 2 strings that never change
├── Navbar           receives a string + a FUNCTION (the useCallback lesson)
├── Section          the controlled form (its props change on every keystroke)
│   └── ExpensiveList   2,000 items filtered + sorted inside useMemo
├── Footer           receives 1 string that never changes
└── RenderMonitor    live console — subscribes to an external render log
```

## The 5-minute guided tour

1. **Type your name** in the form (mode: *Unoptimized*). Every card flashes — Header, Navbar, Footer included — even though their props are byte-for-byte identical. The monitor shows the whole cascade landing within the same few milliseconds: one reconciliation pass.
2. **Press "Force App re-render"**. The bumped counter isn't displayed anywhere, yet every card flashes. React can't know a render is pointless until it runs it.
3. **Flip the switch to *Optimized*** and type again. Only App and Section flash. Header, Navbar and Footer stay dark — `React.memo` compared their props, found them identical, and skipped their entire subtrees.
4. **Click a nav link** while still Optimized. Navbar flashes! Memo is not a freezer: its `activeLink` prop *really* changed, so it *really* re-rendered. Header and Footer stay quiet.
5. **Type in "Filter the big list"** vs. **type in "Message"** (mode: *Unoptimized*). Both re-render ExpensiveList, but the monitor tells two different stories: `RECOMPUTED … in Nms (deps changed)` vs. `useMemo CACHE HIT (deps unchanged)`. Same render, different cost — that's `useMemo`.

## Concept → exact file & line

| Concept | Where to see it | What to look for |
|---|---|---|
| **Virtual DOM** — why it exists | `src/main.jsx:6` | React owns one real DOM node; your components only produce JS objects. |
| **Why parents cascade renders to children** | `src/components/Header.jsx:10` | Header's props never change, yet it re-renders on every keystroke in Unoptimized mode. |
| **The render cascade, from the parent's side** | `src/App.jsx:15` | All state lives here; every setState re-runs App and (by default) every child. |
| **Reconciliation / diffing on a keystroke** | `src/components/Section.jsx:18` | One keystroke → new Virtual DOM tree → diff finds ONE changed attribute → one real DOM write. |
| **Keyed list diffing** | `src/components/Navbar.jsx:31` and `src/components/ExpensiveList.jsx:91` | Stable `key`s let the diff match old/new list items instead of recreating them. |
| **Element type drives reconciliation (remount)** | `src/App.jsx:71` and `src/hooks/useRenderCount.js:16` | Flipping the mode swaps `Header` ↔ `memo(Header)` — a *type* change, so React tears down and remounts. Watch each card's local badge reset to 1 while the monitor's cumulative chips keep counting. |
| **`React.memo`** | `src/components/Header.jsx:34` | Shallow prop comparison; identical props → subtree skipped entirely. |
| **memo needs stable references (arrays/objects)** | `src/components/Footer.jsx:7` | Module-level `FOOTER_LINKS`; an inline array literal would break memo silently. |
| **memo + function props → `useCallback`** | `src/components/Navbar.jsx:11` and `src/App.jsx:40` | The same handler exists in "unstable" and "stable" (useCallback) versions; the mode decides which one children get. |
| **memo can't skip real changes** | `src/components/Section.jsx:12` | Section is memoized too, but its props genuinely change per keystroke — so it renders. Correctly. |
| **`useMemo` — caching an expensive computation** | `src/components/ExpensiveList.jsx:34` | Filter+sort of 2,000 items with artificial CPU weight; `[query, sortAsc]` is the cache key. |
| **useMemo cache hit vs. recompute, live** | `src/components/ExpensiveList.jsx:66` and `src/components/Section.jsx:73` | The monitor prints `CACHE HIT` or `RECOMPUTED … ms` after every list render. |
| **memo and useMemo are different layers** | `src/components/ExpensiveList.jsx:114` | memo skips the whole render; useMemo only skips work *inside* a render that already happened. |
| **State change ≠ visual change** | `src/components/ControlPanel.jsx:26` | The force-render button bumps a value nobody displays — React still re-renders. |
| **Render vs. commit; counting honestly** | `src/hooks/useRenderCount.js:8` | Ref counts the render; an effect with no dep array reports each *committed* render. |
| **Making renders visible** | `src/hooks/useFlashOnRender.js:7` | An every-commit effect restarts a CSS animation; no render → no effect → no flash. |
| **Observing renders without causing renders** | `src/lib/renderLog.js:5` and `src/components/RenderMonitor.jsx:10` | The log lives *outside* React; only the monitor subscribes, via `useSyncExternalStore` — anything else would loop forever. |

All of these anchors are marked in the source with `[CONCEPT: …]` comments — `grep -rn "CONCEPT" src/` lists every one.

## The mental model, in four sentences

1. The **Virtual DOM** exists because your components describe the *entire* UI on every render, and something has to figure out the minimal set of real DOM mutations — real DOM writes are slow, JS object comparisons are cheap.
2. **Reconciliation** is that figuring-out: React walks old and new element trees together; same type → update in place, different type → tear down and rebuild, lists → match by `key`.
3. A parent's state change re-renders **all** its children by default — not because their props changed, but because React must re-run them to *find out* if their output changed; the Virtual DOM protects the real DOM from waste, not your CPU.
4. `React.memo` (skip the component if props are `===`), `useCallback` (keep function props `===`), and `useMemo` (skip a computation if its deps are `===`) are how you tell React "you don't need to run this to know nothing changed" — worth it for expensive subtrees and hot paths, pure overhead for a cheap `<Footer>` in an app that renders twice a minute.

## Notes on the instrumentation

- **StrictMode is intentionally off** (`src/main.jsx`) — its deliberate double-rendering in dev would show 2× counts and muddy the lesson. Keep it on in real apps.
- The **local badge** on each card counts renders *since mount*; the **monitor chips** count *since page load*. When they disagree after flipping the mode, you've just witnessed a remount.
- The monitor itself re-renders on every log entry (that's its job) but keeps itself out of the log to avoid an infinite feedback loop.

## Self-check questions

After playing with the lab, you should be able to answer these the way a senior React engineer would:

1. In *Unoptimized* mode, typing one character makes Header, Navbar and Footer flash — yet if you inspect the real DOM, none of their nodes were touched. Explain what React actually did with those three components, and why "the Virtual DOM makes React fast" is only half true here.
2. You flip the switch to *Optimized* and Navbar stops flashing while you type — but if `onNavigate` were passed as a plain inline arrow function instead of the `useCallback` version, Navbar would flash on every keystroke again *despite* being wrapped in `React.memo`. Why, exactly?
3. When you flip the mode switch, every card's local render badge resets to 1, but the Render Monitor's cumulative counters keep growing. What did the reconciliation algorithm decide at that moment, and what triggered that decision?
4. Typing in the **Message** field re-renders `ExpensiveList` (in Unoptimized mode) but the monitor reports a *cache hit*, while typing in the **filter** field reports *recomputed in N ms*. What is `useMemo` comparing to tell the two situations apart — and why doesn't `React.memo` on `MemoExpensiveList` make `useMemo` redundant?
5. Your teammate proposes wrapping every component in the codebase in `React.memo` "for performance." Using Footer (one string prop, trivial output) and Section (props change on every keystroke) as your two examples from this lab, argue when memo pays for itself and when it's just extra comparison work.

## Phase 2 (not included yet)

This same architecture is designed to later compare **local vs. global state** strategies (prop drilling vs. Context API vs. external stores) with the identical render instrumentation. For now, the lab focuses exclusively on the rendering engine.
