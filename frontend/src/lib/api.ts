// A small fetch wrapper. 422 responses become field errors the forms show beside each field.
// Every call carries the signed-in person's token (R53); a 401 ends the session (R51).

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const GENERIC = "Something went wrong and nothing was saved. Try again.";

interface Credentials {
  getToken: () => string | null;
  onUnauthorized: () => void;
}

let credentials: Credentials = {
  getToken: () => null,
  onUnauthorized: () => {},
};

/** The auth provider says where the token is and what to do when the API refuses it. */
export function setCredentials(next: Credentials) {
  credentials = next;
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  let response: Response;
  try {
    const token = credentials.getToken();
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      "Accountable's server isn't answering. Check it's running, then try again.",
    );
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // The sign-in check answers `{ error }` (R53); everything else `{ detail }`.
    const message = [data?.detail, data?.error].find(
      (m) => typeof m === "string",
    );
    if (response.status === 401) credentials.onUnauthorized();
    throw new ApiError(response.status, message ?? GENERIC, data?.errors ?? {});
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) =>
    request<T>("POST", path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};

export function queryString(
  params: Record<string, string | number | boolean | null | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "")
      search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : GENERIC;
}
