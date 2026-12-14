// frontend/src/api/apiClient.js

export const BASE_URL =
    import.meta.env.VITE_API_URL || "http://localhost:8000/api";

let refreshPromise = null;

async function refreshAccessToken() {
    if (!refreshPromise) {
        refreshPromise = fetch(`${BASE_URL}/auth/refresh`, {
            method: "POST",
            credentials: "include",
        })
            .then((res) => res.ok)
            .catch(() => false)
            .finally(() => {
                refreshPromise = null;
            });
    }
    return refreshPromise;
}

export async function apiFetch(endpoint, options = {}) {
    const { skipAuthRefresh = false, ...fetchOptions } = options;

    const config = {
        ...fetchOptions,
        credentials: "include",
    };

    let response = await fetch(`${BASE_URL}${endpoint}`, config);

    const isAuthEndpoint =
        endpoint.startsWith("/auth/login") ||
        endpoint.startsWith("/auth/refresh") ||
        endpoint.startsWith("/auth/logout");

    if (response.status === 401 && !skipAuthRefresh && !isAuthEndpoint) {
        const refreshed = await refreshAccessToken();
        if (refreshed) {
            response = await fetch(`${BASE_URL}${endpoint}`, config);
        }
    }

    return response;
}
