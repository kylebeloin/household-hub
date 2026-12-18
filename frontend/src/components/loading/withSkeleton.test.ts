import { describe, expect, it } from "@jest/globals";
import { createElement } from "react";
import { render, screen } from "@testing-library/react";
import { LoadingContext } from "./LoadingRegion/LoadingContext";
import { withSkeleton } from "./withSkeleton";

function Content({ value }: { value: string }) {
  return createElement("p", null, value);
}

function Placeholder({ "aria-hidden": ariaHidden }: { "aria-hidden": true }) {
  return createElement("p", { "aria-hidden": ariaHidden }, "Loading");
}

const ContentWithSkeleton = withSkeleton(Content, Placeholder, "value");

function RenderContent({ loading }: { loading: boolean }) {
  return createElement(LoadingContext.Provider, {
    value: loading,
    children: createElement(
      ContentWithSkeleton,
      loading ? {} : { value: "Calendar" },
    ),
  });
}

describe("withSkeleton", () => {
  it("uses loading context without requiring content props", () => {
    const { rerender } = render(
      createElement(RenderContent, { loading: true }),
    );

    expect(screen.getByText("Loading").textContent).toBe("Loading");
    rerender(createElement(RenderContent, { loading: false }));
    expect(screen.getByText("Calendar").textContent).toBe("Calendar");
    expect(screen.queryByText("Loading")).toBeNull();
  });

  it("fails explicitly if content props are missing outside a loading region", () => {
    expect(() => render(createElement(ContentWithSkeleton))).toThrow(
      'Missing "value" prop outside a LoadingRegion.',
    );
  });
});
