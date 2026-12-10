import { fetchFeed } from "./fetchFeed";
import type { ICalendarFeedReader } from "./ICalendarFeedReader";
import type { IImportedEvent } from "./IImportedEvent";
import { parseIcs, type IImportRange } from "./parseIcs";

export class IcsFeedReader implements ICalendarFeedReader {
  async read(
    url: URL,
    range: IImportRange,
    fallbackZone: string,
  ): Promise<IImportedEvent[]> {
    return parseIcs(await fetchFeed(url), range, fallbackZone);
  }
}
