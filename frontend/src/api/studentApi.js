// frontend/src/api/studentApi.js

import { apiFetch } from "./apiClient";

export async function fetchStudents() {
  const response = await apiFetch("/students/");
  if (!response.ok) {
    throw new Error("Failed to fetch students");
  }
  return response.json();
}

export async function createStudent(studentData) {
  const response = await apiFetch("/students/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(studentData),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to create student");
  }
  return response.json();
}

export async function fetchStudentById(studentId) {
  const response = await apiFetch(`/students/${studentId}`);
  if (!response.ok) {
    throw new Error("Failed to fetch student profile");
  }
  return response.json();
}

export async function updateStudent(studentId, studentData) {
  const response = await apiFetch(`/students/${studentId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(studentData),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to update student");
  }
  return response.json();
}

export async function uploadStudentPhoto(studentId, file) {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiFetch(`/students/${studentId}/photo`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to upload photo");
  }
  return response.json();
}

export async function enableStudentPortal(studentId, email) {
  const response = await apiFetch(`/students/${studentId}/enable-portal`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to enable portal access");
  }
  return response.json();
}

export async function deleteStudent(studentId) {
  const response = await apiFetch(`/students/${studentId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to delete student");
  }
}




export async function resetStudentPortalPassword(studentId) {
  const response = await apiFetch(`/students/${studentId}/reset-password`, {
    method: "POST",
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to reset password");
  }
  return response.json();
}

export async function toggleStudentPortalStatus(studentId, isActive) {
  const response = await apiFetch(`/students/${studentId}/portal-status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ is_active: isActive }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to update portal status");
  }
  return response.json();
}
