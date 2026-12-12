/**
 * Keep native controls in the Tab order on every engine.
 *
 * Safari and macOS WebKit leave buttons and links out of sequential focus navigation unless the user turns on
 * "Press Tab to highlight each item", so a keyboard user cannot reach a list row or an action. An explicit tabindex
 * puts an element in the order everywhere. This gives every native button, link and summary under `root` that has no
 * tabindex of its own `tabindex="0"`, now and as the app renders more. Elements an app gives a tabindex (such as
 * `-1` for a heading it focuses in code, or a roving tab list) are left alone.
 */
const CONTROLS = 'button, a[href], summary';

function admit(element: Element) {
  if (!element.hasAttribute('tabindex')) element.setAttribute('tabindex', '0');
}

function admitWithin(node: Node) {
  if (!(node instanceof Element)) return;
  if (node.matches(CONTROLS)) admit(node);
  for (const element of node.querySelectorAll(CONTROLS)) admit(element);
}

export function keepControlsInTabOrder(root: Element | Document = document): () => void {
  const target = root instanceof Document ? root.documentElement : root;
  admitWithin(target);
  const view = target.ownerDocument.defaultView;
  if (!view) return () => {};
  const observer = new view.MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') admitWithin(record.target);
      else for (const node of record.addedNodes) admitWithin(node);
    }
  });
  // An app that clears its own tabindex (a roving tab list giving the stop back) gets 0 again.
  observer.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['tabindex', 'href'] });
  return () => observer.disconnect();
}
