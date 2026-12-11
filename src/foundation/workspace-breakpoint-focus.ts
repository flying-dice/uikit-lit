export interface WorkspaceBreakpointFocusOptions {
  breakpoints: readonly MediaQueryList[];
  onChange?: (breakpoint: MediaQueryList) => void;
  fallback: (previousFocus: Element) => HTMLElement | null;
}

function isVisible(element: Element): boolean {
  return element.isConnected && !element.closest('[inert]') &&
    element.getClientRects().length > 0 &&
    element.ownerDocument.defaultView?.getComputedStyle(element).visibility === 'visible';
}

/**
 * Retain keyboard focus when a workspace breakpoint hides a control or pane.
 * Run the app's state update first, then resolve its focus fallback after layout.
 */
export function observeWorkspaceBreakpointFocus(
  workspace: HTMLElement,
  { breakpoints, onChange, fallback }: WorkspaceBreakpointFocusOptions,
): () => void {
  const document = workspace.ownerDocument;
  const view = document.defaultView;
  if (!view) return () => {};

  let lastFocus: Element | null = null;
  let frame: number | undefined;
  let previousMatches = breakpoints.map(breakpoint => breakpoint.matches);

  function rememberFocus() {
    const active = document.activeElement;
    lastFocus = workspace.contains(active) ? active : null;
  }
  function forgetBlurredFocus(event: FocusEvent) {
    if (!lastFocus || event.target !== lastFocus) return;
    const changingLayout = frame !== undefined ||
      breakpoints.some((breakpoint, index) => breakpoint.matches !== previousMatches[index]);
    // A browser may blur the hidden element before dispatching the media change.
    if (event.relatedTarget || !changingLayout || isVisible(lastFocus)) lastFocus = null;
  }
  function forgetOutsideFocus(event: PointerEvent) {
    if (!event.composedPath().includes(workspace)) lastFocus = null;
  }
  function restoreFocus() {
    frame = undefined;
    previousMatches = breakpoints.map(breakpoint => breakpoint.matches);
    const previous = lastFocus;
    const active = document.activeElement;
    if (!previous || !workspace.isConnected || !document.hasFocus()) return;
    if (active && active !== previous && active !== document.body && active !== document.documentElement) return;
    const previousVisible = isVisible(previous);
    if (active === previous && previousVisible) return;

    lastFocus = null;
    const target = previousVisible && previous instanceof HTMLElement ? previous : fallback(previous);
    if (target && workspace.contains(target) && isVisible(target)) target.focus({ preventScroll: true });
  }
  rememberFocus();
  document.addEventListener('focusin', rememberFocus, true);
  document.addEventListener('focusout', forgetBlurredFocus, true);
  document.addEventListener('pointerdown', forgetOutsideFocus, true);
  const removeBreakpointListeners = breakpoints.map(breakpoint => {
    const changed = () => {
      if (frame === undefined && lastFocus && !lastFocus.isConnected) lastFocus = null;
      frame ??= view.requestAnimationFrame(restoreFocus);
      onChange?.(breakpoint);
    };
    breakpoint.addEventListener('change', changed);
    return () => breakpoint.removeEventListener('change', changed);
  });
  return () => {
    document.removeEventListener('focusin', rememberFocus, true);
    document.removeEventListener('focusout', forgetBlurredFocus, true);
    document.removeEventListener('pointerdown', forgetOutsideFocus, true);
    for (const removeListener of removeBreakpointListeners) removeListener();
    if (frame !== undefined) view.cancelAnimationFrame(frame);
  };
}
