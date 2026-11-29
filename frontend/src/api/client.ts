const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || "/api/v1";

const ACCESS_KEY = "inventory_pro_access";
const REFRESH_KEY = "inventory_pro_refresh";

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  setTokens: (access: string, refresh: string) => {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") {
    return fallback;
  }
  const data = payload as Record<string, unknown>;
  if (typeof data.detail === "string") {
    return data.detail;
  }
  const messages: string[] = [];
  for (const [key, val] of Object.entries(data)) {
    if (Array.isArray(val)) {
      messages.push(`${key}: ${val.join(", ")}`);
    } else if (typeof val === "string") {
      messages.push(`${key}: ${val}`);
    }
  }
  return messages.length > 0 ? messages.join(" | ") : fallback;
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) {
    return null;
  }
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh }),
        });
        if (!res.ok) {
          tokenStorage.clear();
          return null;
        }
        const data = (await res.json()) as { access: string; refresh?: string };
        tokenStorage.setTokens(data.access, data.refresh || refresh);
        return data.access;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth = false, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has("Content-Type") && !(rest.body instanceof FormData)) {
    reqHeaders.set("Content-Type", "application/json");
  }

  const access = tokenStorage.getAccess();
  if (!skipAuth && access) {
    reqHeaders.set("Authorization", `Bearer ${access}`);
  }

  let response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: reqHeaders,
  });

  if (response.status === 401 && !skipAuth && tokenStorage.getRefresh()) {
    const newAccess = await refreshAccessToken();
    if (newAccess) {
      reqHeaders.set("Authorization", `Bearer ${newAccess}`);
      response = await fetch(`${API_BASE}${path}`, {
        ...rest,
        headers: reqHeaders,
      });
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { detail: text };
    }
  }

  if (!response.ok) {
    throw new ApiError(
      extractErrorMessage(parsed, `Request failed with status ${response.status}`),
      response.status,
    );
  }

  return parsed as T;
}

export function buildQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") {
      qs.set(k, String(v));
    }
  }
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : "";
}
