import type { IFormMessages } from "../forms/Form";

/** Wording shared by every form that writes household data. */
export const householdFormMessages: IFormMessages = {
  failed: {
    key: "household-write-failed",
    title: "Household change failed",
    body: "Please check your details and permissions, then try again.",
    error: "The change could not be saved. Please try again.",
  },
  stale: {
    key: "household-context-changed",
    title: "Household changed",
    body: "Your household changed. The change was not saved; review the refreshed household before trying again.",
  },
};
