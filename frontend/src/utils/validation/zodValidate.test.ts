import { describe, expect, it } from "@jest/globals";
import { z, ZodError } from "zod";
import { zodValidate } from "./zodValidate";

const schema = z.object({ name: z.string() });

describe("zodValidate", () => {
  it("returns the original object, keeping unchecked properties", () => {
    const input = { name: "Alex", extra: 1 };
    const [data, error] = zodValidate(input, schema);

    expect(error).toBeNull();
    expect(data).toBe(input);
    expect(data).toEqual({ name: "Alex", extra: 1 });
  });

  it("returns the zod error when the object does not match", () => {
    const [data, error] = zodValidate({ name: 3 }, schema);

    expect(data).toBeNull();
    expect(error).toBeInstanceOf(ZodError);
    expect((error as ZodError).issues[0].path).toEqual(["name"]);
  });
});
