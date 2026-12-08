import { describe, expect, it, jest } from "@jest/globals";
import { ChoreService } from "../../services/chore";
import { occurrenceCommands } from "./occurrenceCommands";

describe("occurrenceCommands", () => {
  it.each(["complete", "skip", "reopen"] as const)(
    "%s runs the service call for the household as a write",
    async (command) => {
      const service = jest
        .spyOn(ChoreService, command)
        .mockResolvedValue(undefined as never);
      const write = jest.fn(async (work: () => Promise<unknown>) => {
        await work();
      });

      await occurrenceCommands("h1", write)[command]("occ-1");

      expect(write).toHaveBeenCalledTimes(1);
      expect(service).toHaveBeenCalledWith("h1", "occ-1");
    },
  );

  it("propagates a rejected write", async () => {
    const error = new Error("conflict");
    const write = jest.fn(() => Promise.reject(error));

    await expect(
      occurrenceCommands("h1", write).complete("occ-1"),
    ).rejects.toBe(error);
  });
});
