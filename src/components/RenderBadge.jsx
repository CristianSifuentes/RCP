/**
 * RenderBadge — small presentational label shown on every card:
 * component name + how many times it has rendered since it mounted.
 * Purely visual; the interesting logic lives in useRenderCount.
 */
export default function RenderBadge({ name, renders }) {
  return (
    <span className="render-badge">
      <span className="render-badge-name">{name}</span>
      <span className="render-badge-count">renders: {renders}</span>
    </span>
  );
}
