/** The nearest ancestor that scrolls vertically, or the document's scrolling element. */
export function scrollContainer(element: Element): Element {
  for (
    let parent = element.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    const { overflowY } = getComputedStyle(parent);
    if (overflowY === "auto" || overflowY === "scroll") return parent;
  }
  return document.scrollingElement ?? document.documentElement;
}
