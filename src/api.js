
const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  "http://127.0.0.1:5000/api"
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status, code = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest(
  endpoint,
  {
    method = "GET",
    token = null,
    body = null,
    responseType = "json",
    signal,
  } = {},
) {
  const headers = new Headers();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let requestBody;

  if (body instanceof FormData) {
    requestBody = body;
  } else if (body !== null) {
    headers.set("Content-Type", "application/json");
    requestBody = JSON.stringify(body);
  }

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      body: requestBody,
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw error;
    }

    throw new ApiError(
      "Unable to connect to the server.",
      0,
      "network_error",
    );
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));

    throw new ApiError(
      data.error || data.msg || "Request failed.",
      response.status,
      data.code || null,
    );
  }

  if (responseType === "blob") {
    return response.blob();
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export const authApi = {
  register: (data) =>
    apiRequest("/auth/register", {
      method: "POST",
      body: data,
    }),

  login: (data) =>
    apiRequest("/auth/login", {
      method: "POST",
      body: data,
    }),

  me: (token) =>
    apiRequest("/auth/me", { token }),

  logout: (token) =>
    apiRequest("/auth/logout", {
      method: "POST",
      token,
    }),
};
