/**
 * Describes a collection of todo items within a household.
 */
export interface ITodoList {
  id: string;
  householdId: string;
  name: string;
  /**
   * Indicates whether this list is the default list for the household.
   */
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}
