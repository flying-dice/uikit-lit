export interface WorkspaceBreakpointFocusOptions {
  breakpoints: readonly MediaQueryList[];
  onChange?: (breakpoint: MediaQueryList) => void;
  fallback: (previousFocus: Element) => HTMLElement | null;
}

/** How many frames focus restoration waits for a breakpoint whose change has not been dispatched yet. */
const MAX_WAITED_FRAMES = 10;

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
  const win: Window = view;

  let lastFocus: Element | null = null;
  let frame: number | undefined;
  let waitedFrames = 0;
  // The remembered focus is one a breakpoint change hid or removed and nothing could take over yet: the next change retries.
  let awaitingFallback = false;
  let focusins = 0;
  // What each breakpoint's change listener last saw: a breakpoint that matches otherwise has a change still to come.
  const seen = breakpoints.map(breakpoint => breakpoint.matches);
  const changePending = () => breakpoints.some((breakpoint, index) => breakpoint.matches !== seen[index]);

  function rememberFocus() {
    focusins += 1;
    awaitingFallback = false;
    const active = document.activeElement;
    lastFocus = workspace.contains(active) ? active : null;
  }
  function forgetBlurredFocus(event: FocusEvent) {
    const blurred = lastFocus;
    if (!blurred || event.target !== blurred) return;
    const changingLayout = frame !== undefined || changePending();
    if (event.relatedTarget || !changingLayout) {
      lastFocus = null;
      return;
    }
    // A browser may blur the hidden element before dispatching the media change, and Chromium blurs an element the
    // app's onChange removes while it is still connected and laid out. Decide once the removal has happened: keep the
    // element unless it is still there to see, which is a purposeful blur.
    const focusinsAtBlur = focusins;
    queueMicrotask(() => {
      // Focus that came back in the meantime (an app moving the control and refocusing it) is a new record: keep it.
      if (focusins === focusinsAtBlur && lastFocus === blurred && isVisible(blurred)) lastFocus = null;
    });
  }
  function forgetOutsideFocus(event: PointerEvent) {
    if (!event.composedPath().includes(workspace)) lastFocus = null;
  }
  function restoreFocus() {
    frame = undefined;
    // One resize can cross two breakpoints and dispatch the second change after this frame: wait for it, so the app has
    // applied the whole layout before its fallback is asked for.
    if (changePending() && waitedFrames < MAX_WAITED_FRAMES) {
      waitedFrames += 1;
      frame = win.requestAnimationFrame(restoreFocus);
      return;
    }
    waitedFrames = 0;
    const previous = lastFocus;
    const active = document.activeElement;
    if (!previous || !workspace.isConnected || !document.hasFocus()) return;
    if (active && active !== previous && active !== document.body && active !== document.documentElement) return;
    const previousVisible = isVisible(previous);
    if (active === previous && previousVisible) return;

    // Focusing the target remembers it (focusin); with nothing to focus, the previous focus stays remembered for the
    // next change.
    const target = previousVisible && previous instanceof HTMLElement ? previous : fallback(previous);
    if (target && workspace.contains(target) && isVisible(target)) target.focus({ preventScroll: true });
    awaitingFallback = lastFocus === previous;
  }
  rememberFocus();
  document.addEventListener('focusin', rememberFocus, true);
  document.addEventListener('focusout', forgetBlurredFocus, true);
  document.addEventListener('pointerdown', forgetOutsideFocus, true);
  const removeBreakpointListeners = breakpoints.map((breakpoint, index) => {
    const changed = () => {
      seen[index] = breakpoint.matches;
      if (frame === undefined && !awaitingFallback && lastFocus && !lastFocus.isConnected) lastFocus = null;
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
