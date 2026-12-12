/**
 * Keep the window above an on-screen keyboard.
 *
 * A touch keyboard shortens the visual viewport but not the layout viewport, so a window `100dvh` tall runs on under
 * the keyboard and hides what sits at its foot (a terminal's prompt and keys, a composer). This publishes the visual
 * viewport's height as `--ui-window-height` on `root` whenever it resizes; `.ui-workspace` (fleet-workspace) takes its
 * height from it. Until the visual viewport first resizes the property is unset and the window keeps `100dvh`.
 * Returns a stop function that removes the listener and the property.
 */
export function followVisualViewport(root: HTMLElement = document.documentElement): () => void {
  const viewport = root.ownerDocument.defaultView?.visualViewport;
  if (!viewport) return () => {};
  const update = () => root.style.setProperty('--ui-window-height', `${viewport.height}px`);
  viewport.addEventListener('resize', update);
  return () => {
    viewport.removeEventListener('resize', update);
    root.style.removeProperty('--ui-window-height');
  };
}
