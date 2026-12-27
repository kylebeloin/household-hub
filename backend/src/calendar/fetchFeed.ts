import { lookup, type LookupAddress } from "node:dns";
import { request } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { FeedError, FeedErrorKind } from "./FeedError";

const maxRedirects = 3;
// Google's feeds carry the calendar's whole history, often tens of megabytes.
const maxBytes = 32 * 1024 * 1024;
const idleTimeoutMs = 20_000;
const totalTimeoutMs = 90_000;
const tooSlow = "The calendar server took too long to answer.";

// Loopback, private, link-local, carrier-grade NAT (including Tailscale), multicast and reserved ranges.
const blocked = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [
  ["::", 127],
  ["64:ff9b::", 96],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blocked.addSubnet(network, prefix, "ipv6");
}

export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (!family) return true;
  return blocked.check(address, family === 6 ? "ipv6" : "ipv4");
}

const notAllowed = () =>
  new FeedError(
    "That address points to a private network.",
    FeedErrorKind.blockedAddress,
  );

// Checking the resolved address at connect time also stops DNS rebinding.
const safeLookup = ((hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) {
      callback(
        new FeedError(
          "The calendar server could not be found.",
          FeedErrorKind.notFound,
        ),
        [],
      );
      return;
    }
    const all = addresses as LookupAddress[];
    if (!all.length || all.some(({ address }) => isBlockedAddress(address))) {
      callback(notAllowed(), []);
      return;
    }
    if (options.all) callback(null, all);
    else callback(null, all[0].address, all[0].family);
  });
}) as LookupFunction;

interface IResponse {
  status: number;
  location?: string;
  body: string;
}

function get(url: URL, signal: AbortSignal): Promise<IResponse> {
  return new Promise((resolve, reject) => {
    let idle = false;
    const fail = (error: unknown) =>
      reject(
        error instanceof FeedError
          ? error
          : idle || signal.aborted
            ? new FeedError(tooSlow, FeedErrorKind.timeout)
            : new FeedError(
                "The calendar server could not be reached.",
                FeedErrorKind.unreachable,
              ),
      );
    const outgoing = request(
      url,
      {
        method: "GET",
        lookup: safeLookup,
        signal,
        headers: {
          accept: "text/calendar, */*;q=0.5",
          "user-agent": "HouseholdHub/1.0",
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status !== 200) {
          response.resume();
          resolve({ status, location: response.headers.location, body: "" });
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) {
            response.destroy(
              new FeedError(
                "The calendar is too large.",
                FeedErrorKind.tooLarge,
              ),
            );
            return;
          }
          chunks.push(chunk);
        });
        response.on("error", fail);
        response.on("end", () =>
          resolve({ status, body: Buffer.concat(chunks).toString("utf8") }),
        );
      },
    );
    outgoing.setTimeout(idleTimeoutMs, () => {
      idle = true;
      outgoing.destroy(new FeedError(tooSlow, FeedErrorKind.timeout));
    });
    outgoing.on("error", fail);
    outgoing.end();
  });
}

/** Turns a pasted `webcal://` or `https://` address into the URL to fetch. */
export function feedUrl(address: string): URL | null {
  // URL's protocol setter cannot turn the non-special webcal: into https:.
  const text = address.trim().replace(/^webcal:/i, "https:");
  const parsed = URL.canParse(text) ? new URL(text) : null;
  if (!parsed) return null;
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    return null;
  }
  return parsed;
}

/** Downloads an iCalendar feed over HTTPS from a public address only. */
export async function fetchFeed(url: URL): Promise<string> {
  const signal = AbortSignal.timeout(totalTimeoutMs);
  let current = url;
  for (let redirects = 0; ; redirects++) {
    if (current.protocol !== "https:") {
      throw new FeedError(
        "Only https calendar addresses are supported.",
        FeedErrorKind.notHttps,
      );
    }
    const host = current.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && isBlockedAddress(host)) throw notAllowed();
    const response = await get(current, signal);
    if (response.status === 200) {
      if (!response.body.includes("BEGIN:VCALENDAR")) {
        throw new FeedError(
          "That address is not an iCalendar feed.",
          FeedErrorKind.notCalendar,
        );
      }
      return response.body;
    }
    const isRedirect = response.status >= 300 && response.status < 400;
    if (!isRedirect || !response.location || redirects >= maxRedirects) {
      throw new FeedError(
        `The calendar server answered with status ${response.status}.`,
        FeedErrorKind.httpStatus,
        response.status,
      );
    }
    current = new URL(response.location, current);
  }
}
