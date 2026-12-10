/** Keep in step with the matching CSS @supports rules. */
export const supportsNestedViewTransitions =
  typeof CSS !== "undefined" &&
  CSS.supports?.("view-transition-group", "contain") === true &&
  CSS.supports("view-transition-name", "match-element");
