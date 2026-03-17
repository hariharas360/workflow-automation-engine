import api from './client';

export async function startExecution(workflowId, payload) {
  const { data } = await api.post(`/workflows/${workflowId}/execute`, payload);
  return data;
}

export async function fetchExecutions(page = 1, limit = 20) {
  const { data } = await api.get('/executions', {
    params: { page, limit }
  });
  return data;
}

export async function fetchExecution(id) {
  const { data } = await api.get(`/executions/${id}`);
  return data;
}

export async function cancelExecution(id) {
  const { data } = await api.post(`/executions/${id}/cancel`);
  return data;
}

export async function retryExecution(id, payload) {
  const { data } = await api.post(`/executions/${id}/retry`, payload);
  return data;
}
