import { describe, expect, it } from "@jest/globals";
import { tryCatch } from "./tryCatch";

describe("tryCatch", () => {
  it("returns the value of synchronous work", () => {
    expect(tryCatch(() => 42)).toEqual([42, null]);
  });

  it("returns a thrown error from synchronous work", () => {
    const error = new Error("boom");

    expect(
      tryCatch(() => {
        throw error;
      }),
    ).toEqual([null, error]);
  });

  it("wraps a thrown non-error value and keeps it as the cause", () => {
    const [data, error] = tryCatch((): number => {
      throw "nope";
    });

    expect(data).toBeNull();
    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toBe("nope");
    expect(error?.cause).toBe("nope");
  });

  it("resolves the value of asynchronous work", async () => {
    await expect(tryCatch(async () => "done")).resolves.toEqual(["done", null]);
  });

  it("resolves a rejection as an error", async () => {
    const error = new Error("rejected");

    await expect(tryCatch(() => Promise.reject(error))).resolves.toEqual([
      null,
      error,
    ]);
  });

  it("wraps a non-error rejection", async () => {
    const [, error] = await tryCatch(() => Promise.reject(7));

    expect(error).toBeInstanceOf(Error);
    expect(error?.message).toBe("7");
  });
});
