import type { IFormMessages } from "../forms/Form";

export const householdStaleMessage = {
  key: "household-context-changed",
  message:
    "Your household changed. The change was not saved; review the refreshed household before trying again.",
};

/** Wording shared by every form that writes household data. */
export const householdFormMessages: IFormMessages = {
  failed: {
    key: "household-write-failed",
    message:
      "The change could not be saved. Check your details and permissions, then try again.",
  },
  stale: householdStaleMessage,
};
