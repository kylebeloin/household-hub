import { NetworkError } from "./NetworkError";
import { errorFields, LogService, routeTemplate } from "../logging";

export async function fetchWithNetworkError(
  path: string,
  init: RequestInit,
): Promise<Response> {
  const origin =
    typeof location === "undefined" ? "http://localhost" : location.origin;
  try {
    const response = await fetch(path, init);
    const requestId = response.headers.get("X-Request-Id");
    LogService.instance.setRequestId(requestId);
    const route = routeTemplate(new URL(path, origin).pathname);
    if (response.status === 401)
      LogService.instance.info("session.expired", {
        "http.route": route,
        "http.response.status_code": response.status,
        "client.origin_request_id": requestId ?? undefined,
      });
    else if (response.status >= 500)
      LogService.instance.error("http.client_error", {
        "http.route": route,
        "http.response.status_code": response.status,
        "client.origin_request_id": requestId ?? undefined,
      });
    return response;
  } catch (error) {
    if (error instanceof TypeError && !init.signal?.aborted) {
      LogService.instance.warn("network.error", {
        "http.route": routeTemplate(new URL(path, origin).pathname),
        ...errorFields(error),
      });
      throw new NetworkError("Could not connect to the API", { cause: error });
    }
    throw error;
  }
}
