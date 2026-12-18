import { NetworkError } from "./NetworkError";

export async function fetchWithNetworkError(
  path: string,
  init: RequestInit,
): Promise<Response> {
  try {
    return await fetch(path, init);
  } catch (error) {
    if (error instanceof TypeError && !init.signal?.aborted)
      throw new NetworkError(`Could not connect to ${path}`, { cause: error });
    throw error;
  }
}
