/**
 * Put a stylesheet where it applies to `node`: in its shadow root when it is in one (a document's
 * styles don't reach into a shadow tree), otherwise in its document's head. Once per root and key.
 * A node not yet in a document or shadow root gets it in its owner document.
 */
const added = new WeakMap<Node, Set<string>>();

export function addStyle(node: Node, key: string, css: string) {
  const root = node.getRootNode();
  const doc = node.ownerDocument ?? document;
  const shadow = typeof ShadowRoot !== 'undefined' && root instanceof ShadowRoot;
  const target: ParentNode = shadow ? root : doc.head;
  // Called on every frame: remembered, and checked in the tree only the first time
  const keys = added.get(target) ?? new Set<string>();
  added.set(target, keys);
  if (keys.has(key)) return;
  keys.add(key);
  if (target.querySelector(`style[data-bookturn-style="${key}"]`)) return;
  const style = doc.createElement('style');
  style.dataset.bookturnStyle = key;
  style.textContent = css;
  target.append(style);
}

/** The element focused in `node`'s document or shadow root */
export function activeIn(node: Node) {
  const root = node.getRootNode() as Document | ShadowRoot;
  return 'activeElement' in root ? root.activeElement : (node.ownerDocument ?? document).activeElement;
}
