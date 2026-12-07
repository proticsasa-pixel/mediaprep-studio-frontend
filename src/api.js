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

export const profilesApi = {
  groups: token => apiRequest("/profile-groups", { token }),
  list: token => apiRequest("/profiles", { token }),
  saveGroup: (token, id, body) => apiRequest(id ? `/profile-groups/${id}` : "/profile-groups", { token, method: id ? "PUT" : "POST", body }),
  deleteGroup: (token, id) => apiRequest(`/profile-groups/${id}`, { token, method: "DELETE" }),
  saveProfile: (token, id, body) => apiRequest(id ? `/profiles/${id}` : "/profiles", { token, method: id ? "PUT" : "POST", body }),
  deleteProfile: (token, id) => apiRequest(`/profiles/${id}`, { token, method: "DELETE" }),
  duplicate: (token, id) => apiRequest(`/profiles/${id}/duplicate`, { token, method: "POST" }),
};

export const projectsApi = {
  list: token => apiRequest("/projects", { token }),
  save: (token, id, body) => apiRequest(id ? `/projects/${id}` : "/projects", { token, method: id ? "PUT" : "POST", body }),
  remove: (token, id) => apiRequest(`/projects/${id}`, { token, method: "DELETE" }),
};
export const assetsApi = {
  list: (token, projectId, signal) => apiRequest(`/projects/${projectId}/assets`, {token, signal}),
  upload: (token, projectId, file) => {
    const body = new FormData();
    body.append("file", file);
    return apiRequest(`/projects/${projectId}/assets`, {token, method:"POST", body});
  },
  file: (token, id, signal) => apiRequest(`/assets/${id}/file`, {token, signal, responseType:"blob"}),
  remove: (token, id) => apiRequest(`/assets/${id}`, {token, method:"DELETE"}),
  versionFile: (token, id, signal) => apiRequest(`/versions/${id}/file`, {token, signal, responseType:"blob"}),
};

export const versionsApi = {
  upload: (token, assetId, blob, name) => {
    const body = new FormData();
    body.append("file", blob, name);
    return apiRequest(`/assets/${assetId}/versions`, {token, method:"POST", body});
  },
  remove: (token, id) => apiRequest(`/versions/${id}`, {token, method:"DELETE"}),
};
