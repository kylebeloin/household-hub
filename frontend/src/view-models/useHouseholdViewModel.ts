import { useState } from "react";
import { useHousehold, useHouseholdStore } from "../contexts/household";
import { useSignedInUser, useUserStore } from "../contexts/user";
import type {
  IHouseholdInput,
  IHouseholdMemberInput,
  IHouseholdMemberUpdate,
} from "../models";
import { StaleContextError } from "../services/errors";
import { tryCatch } from "../utils/tryCatch";

/** Presentation state and commands for the household page. */
export function useHouseholdViewModel() {
  const user = useSignedInUser();
  const household = useHousehold();
  const store = useHouseholdStore();
  const { isRefreshing: isUserRefreshing } = useUserStore();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [changed, setChanged] = useState(false);

  const isAdmin = user?.role === "admin";
  const canManage = isAdmin || (!!user && household?.ownerUserId === user.id);
  const busy = pending || store.isRefreshing || isUserRefreshing;

  // A failure rethrows to the Form, which owns the toast and inline error.
  async function run(work: () => Promise<void>, success: string) {
    setPending(true);
    setMessage("");
    setChanged(false);
    const [, error] = await tryCatch(work);
    setPending(false);
    if (error) throw error;
    setMessage(success);
  }

  function loadedId(): string {
    if (!household) throw new Error("No household is loaded");
    return household.id;
  }

  return {
    household,
    user,
    isAdmin,
    canManage,
    busy,
    message,
    /** The server rejected a write because the household changed under us. */
    changed,
    create: (input: IHouseholdInput) =>
      run(() => store.create(input), "Household created."),
    update: (input: IHouseholdInput) =>
      run(() => store.update(loadedId(), input), "Household updated."),
    addMember: (input: IHouseholdMemberInput) =>
      run(() => store.addMember(loadedId(), input), "Member added."),
    updateMember: (id: string, input: IHouseholdMemberUpdate) =>
      run(() => store.updateMember(loadedId(), id, input), "Member updated."),
    resetMemberPassword: (id: string, password: string) =>
      run(
        () => store.resetMemberPassword(loadedId(), id, password),
        "Password reset; their sessions were signed out.",
      ),
    removeMember: async (id: string): Promise<string | null> => {
      const [, error] = await tryCatch(() =>
        run(() => store.removeMember(loadedId(), id), "Member removed."),
      );
      if (!error) return null;
      if (error instanceof StaleContextError) {
        setChanged(true);
        return "Your household changed, so the member was not removed.";
      }
      return "The member could not be removed. Check permissions and try again.";
    },
    remove: async (): Promise<string | null> => {
      const [, error] = await tryCatch(() =>
        run(() => store.deleteHousehold(loadedId()), "Household deleted."),
      );
      if (!error) return null;
      if (error instanceof StaleContextError) {
        setChanged(true);
        return "Your household changed, so it was not deleted.";
      }
      return "We couldn't delete the household. Please try again.";
    },
    handleStale: () => setChanged(true),
  };
}
