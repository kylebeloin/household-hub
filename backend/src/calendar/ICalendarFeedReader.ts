import type { IImportedEvent } from "./IImportedEvent";
import type { IImportRange } from "./parseIcs";

/** Reads a subscribed calendar's events; throws `FeedError` with a message safe to show. */
export interface ICalendarFeedReader {
  read(
    url: URL,
    range: IImportRange,
    fallbackZone: string,
  ): Promise<IImportedEvent[]>;
}
