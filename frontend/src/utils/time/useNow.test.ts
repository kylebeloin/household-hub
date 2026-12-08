import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { useNow } from "./useNow";

describe("useNow", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("returns the current time in the given zone", () => {
    jest.useFakeTimers({ now: new Date("2026-12-08T17:30:15Z") });

    const { result } = renderHook(() => useNow("America/New_York"));

    expect(result.current.timeZoneId).toBe("America/New_York");
    expect(result.current.toPlainDateTime().toString()).toBe(
      "2026-12-08T12:30:15",
    );
  });

  it("updates on the next minute boundary, then every minute", () => {
    jest.useFakeTimers({ now: new Date("2026-12-08T17:30:15Z") });
    const { result } = renderHook(() => useNow("UTC"));

    act(() => jest.advanceTimersByTime(44_999));
    expect(result.current.minute).toBe(30);

    act(() => jest.advanceTimersByTime(1));
    expect(result.current.toPlainTime().toString()).toBe("17:31:00");

    act(() => jest.advanceTimersByTime(60_000));
    expect(result.current.toPlainTime().toString()).toBe("17:32:00");
  });

  it("follows a change of zone", () => {
    jest.useFakeTimers({ now: new Date("2026-12-08T17:30:00Z") });
    const { result, rerender } = renderHook(({ zone }) => useNow(zone), {
      initialProps: { zone: "UTC" },
    });

    rerender({ zone: "Asia/Tokyo" });

    expect(result.current.timeZoneId).toBe("Asia/Tokyo");
    expect(result.current.hour).toBe(2);
  });
});
