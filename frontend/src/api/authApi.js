// frontend/src/api/authApi.js

import { apiFetch } from "./apiClient";

export async function loginUser(email, password) {
    const response = await apiFetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || "Invalid email or password");
    }
    return response.json();
}

export async function fetchCurrentUser() {
    const response = await apiFetch("/auth/me");
    if (response.status === 401) {
        return null;
    }
    if (!response.ok) {
        throw new Error("Failed to verify session");
    }
    return response.json();
}

export async function logoutUser() {
    await apiFetch("/auth/logout", { method: "POST" });
}

export async function changePassword(currentPassword, newPassword) {
    const response = await apiFetch("/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            current_password: currentPassword,
            new_password: newPassword,
        }),
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.detail || "Failed to update password");
    }
    return response.json();
}
