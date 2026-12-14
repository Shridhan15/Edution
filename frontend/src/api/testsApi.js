import { apiFetch } from "./apiClient";

async function handleResponse(res) {
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Request failed (${res.status})`);
  }
  return res.json();
}

export async function fetchBatchTests(batchId) {
  const res = await apiFetch(`/tests/batch/${batchId}`);
  return handleResponse(res);
}

export async function fetchTestDetail(testId) {
  const res = await apiFetch(`/tests/${testId}`);
  return handleResponse(res);
}

export async function generateBatchTest({ batchId, payload }) {
  const res = await apiFetch(`/tests/batch/${batchId}/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function updateTestQuestion({ testId, questionId, payload }) {
  const res = await apiFetch(`/tests/${testId}/questions/${questionId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function reviseTestQuestion({ testId, questionId, instruction }) {
  const res = await apiFetch(
    `/tests/${testId}/questions/${questionId}/revise`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ instruction }),
    }
  );
  return handleResponse(res);
}

export async function deleteTestQuestion({ testId, questionId }) {
  const res = await apiFetch(`/tests/${testId}/questions/${questionId}`, {
    method: "DELETE",
  });
  return handleResponse(res);
}

export async function publishTest(testId) {
  const res = await apiFetch(`/tests/${testId}/publish`, {
    method: "POST",
  });
  return handleResponse(res);
}

export async function fetchTestResults(testId) {
  const res = await apiFetch(`/tests/${testId}/results`);
  return handleResponse(res);
}

export async function saveTestResults({ testId, results }) {
  const res = await apiFetch(`/tests/${testId}/results`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ results }),
  });
  return handleResponse(res);
}

export async function deleteTest(testId) {
  const res = await apiFetch(`/tests/${testId}`, {
    method: "DELETE",
  });
  return handleResponse(res);
}

export async function fetchStudentTestResults(studentId) {
  const res = await apiFetch(`/tests/student/${studentId}`);
  return handleResponse(res);
}

export async function generateStudentRemedialSheet(testId, studentId) {
  const res = await apiFetch(`/tests/${testId}/results/${studentId}/remedial`, {
    method: "POST",
  });
  return handleResponse(res);
}
