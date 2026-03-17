import api from "./client";

function normalizeWorkflowList(payload) {
  if (Array.isArray(payload)) {
    return {
      items: payload,
      pagination: null
    };
  }

  if (Array.isArray(payload?.items)) {
    return {
      items: payload.items,
      pagination: payload.pagination || null
    };
  }

  if (Array.isArray(payload?.workflows)) {
    return {
      items: payload.workflows,
      pagination: payload.pagination || null
    };
  }

  return {
    items: [],
    pagination: null
  };
}

export async function fetchWorkflows(params = {}) {
  const { data } = await api.get("/workflows", { params });
  return normalizeWorkflowList(data);
}

export async function fetchWorkflow(id) {
  const { data } = await api.get(`/workflows/${id}`);
  return data;
}

export async function createWorkflow(payload) {
  const { data } = await api.post("/workflows", payload);
  return data;
}

export async function updateWorkflow(id, payload) {
  const { data } = await api.put(`/workflows/${id}`, payload);
  return data;
}

export async function deleteWorkflow(id) {
  const { data } = await api.delete(`/workflows/${id}`);
  return data;
}

export async function fetchSteps(workflowId) {
  const { data } = await api.get(`/workflows/${workflowId}/steps`);
  return data;
}

export async function createStep(workflowId, payload) {
  const { data } = await api.post(`/workflows/${workflowId}/steps`, payload);
  return data;
}

export async function updateStep(id, payload) {
  const { data } = await api.put(`/steps/${id}`, payload);
  return data;
}

export async function deleteStep(id) {
  const { data } = await api.delete(`/steps/${id}`);
  return data;
}

export async function fetchRules(stepId) {
  const { data } = await api.get(`/steps/${stepId}/rules`);
  return data;
}

export async function createRule(stepId, payload) {
  const { data } = await api.post(`/steps/${stepId}/rules`, payload);
  return data;
}

export async function updateRule(id, payload) {
  const { data } = await api.put(`/rules/${id}`, payload);
  return data;
}

export async function deleteRule(id) {
  const { data } = await api.delete(`/rules/${id}`);
  return data;
}
