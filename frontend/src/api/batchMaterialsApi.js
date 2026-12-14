import { apiFetch } from "./apiClient";

export async function fetchBatchMaterials(batchId) {
  const res = await apiFetch(`/batches/${batchId}/materials`);
  if (!res.ok) throw new Error("Failed to fetch batch materials");
  return res.json();
}

export async function fetchAllReadyMaterials() {
  const res = await apiFetch("/batches/ready-materials");
  if (!res.ok) throw new Error("Failed to fetch curriculum materials");
  return res.json();
}

export async function assignBatchMaterials({ batchId, materialIds }) {
  const res = await apiFetch(`/batches/${batchId}/materials`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ material_ids: materialIds }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to assign materials");
  }
  return res.json();
}

export async function unassignBatchMaterial({ batchId, materialId }) {
  const res = await apiFetch(`/batches/${batchId}/materials/${materialId}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to unassign material");
  }
  return res.json();
}
