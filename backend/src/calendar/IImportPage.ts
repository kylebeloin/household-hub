export interface IImportPage<T> {
  readonly items: readonly T[];
  readonly nextPageToken?: string;
}
