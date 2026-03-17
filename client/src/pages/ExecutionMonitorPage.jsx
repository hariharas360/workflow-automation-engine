import { useEffect, useState } from "react";
import {
  cancelExecution,
  fetchExecution,
  fetchExecutions,
  retryExecution,
  startExecution
} from "../api/executions";
import { fetchWorkflows } from "../api/workflows";
import EmptyState from "../components/EmptyState";
import FeedbackBanner from "../components/FeedbackBanner";
import SectionHeader from "../components/SectionHeader";

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback;
}

export default function ExecutionMonitorPage({ selectedWorkflow }) {
  const [workflowId, setWorkflowId] = useState("");
  const [payload, setPayload] = useState('{\n  "amount": 250,\n  "country": "US",\n  "priority": "High"\n}');
  const [executions, setExecutions] = useState([]);
  const [selectedExecution, setSelectedExecution] = useState(null);
  const [status, setStatus] = useState({ type: "info", message: "" });
  const [loading, setLoading] = useState(true);
  const [workflows, setWorkflows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  useEffect(() => {
    loadDashboardData(pagination.page);
  }, [pagination.page]);

  useEffect(() => {
    if (selectedWorkflow?._id) {
      setWorkflowId(selectedWorkflow._id);
    }
  }, [selectedWorkflow]);

  async function loadDashboardData(page = 1) {
    setLoading(true);

    try {
      const [workflowList, executionResponse] = await Promise.all([
        fetchWorkflows(),
        fetchExecutions(page, pagination.limit)
      ]);
      setWorkflows(Array.isArray(workflowList?.items) ? workflowList.items : []);
      setExecutions(Array.isArray(executionResponse?.items) ? executionResponse.items : []);
      setPagination((current) => ({
        ...current,
        ...(executionResponse?.pagination || current),
        page
      }));
      setStatus({ type: "info", message: "" });
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to load executions.")
      });
    } finally {
      setLoading(false);
    }
  }

  function parseJson(value) {
    return value ? JSON.parse(value) : {};
  }

  async function handleExecute(event) {
    event.preventDefault();

    try {
      if (!workflowId) {
        setStatus({ type: "error", message: "Please select a workflow." });
        return;
      }

      const execution = await startExecution(workflowId, {
        input: parseJson(payload),
        triggered_by: "frontend-user"
      });

      setSelectedExecution(execution);
      setStatus({ type: "success", message: "Workflow execution started." });
      await loadDashboardData(pagination.page);
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to execute workflow.")
      });
    }
  }

  async function handleSelectExecution(id) {
    try {
      const execution = await fetchExecution(id);
      setSelectedExecution(execution);
      setStatus({ type: "success", message: "Execution details loaded." });
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to fetch execution.")
      });
    }
  }

  async function handleCancel(id) {
    try {
      const execution = await cancelExecution(id);
      setSelectedExecution(execution);
      setStatus({ type: "success", message: "Execution canceled." });
      await loadDashboardData(pagination.page);
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to cancel execution.")
      });
    }
  }

  async function handleRetry(id) {
    try {
      const execution = await retryExecution(id, {
        input: parseJson(payload)
      });
      setSelectedExecution(execution);
      setStatus({ type: "success", message: "Execution retried." });
      await loadDashboardData(pagination.page);
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to retry execution.")
      });
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel border border-white/10 bg-white/90">
        <SectionHeader
          title="Execution Monitor"
          subtitle="Start workflow runs, inspect status, and review the full execution history from one place."
        />
        <FeedbackBanner type={status.type} message={status.message} />

        <form className="mt-5 grid gap-4 lg:grid-cols-[0.9fr_1.1fr_auto]" onSubmit={handleExecute}>
          <label>
            <span className="mb-2 block text-sm font-medium text-ink-900">Workflow</span>
            <select value={workflowId} onChange={(event) => setWorkflowId(event.target.value)}>
              <option value="">Select workflow</option>
              {workflows.map((workflow) => (
                <option key={workflow._id} value={workflow._id}>
                  {workflow.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-ink-900">Execution input</span>
            <textarea value={payload} onChange={(event) => setPayload(event.target.value)} />
          </label>

          <div className="flex items-end">
            <button type="submit" className="btn-primary w-full">
              Start Execution
            </button>
          </div>
        </form>
      </section>

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <section className="panel border border-white/10 bg-white/90">
          <SectionHeader
            title="Executions"
            subtitle="Browse every run, then drill into the one you want to inspect."
            action={
              <button type="button" className="btn-secondary" onClick={() => loadDashboardData(pagination.page)}>
                Refresh
              </button>
            }
          />

          {loading ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-ink-900">Loading executions...</p>
              {[1, 2, 3].map((item) => (
                <div key={item} className="h-36 animate-pulse rounded-3xl bg-slate-200" />
              ))}
            </div>
          ) : !executions.length ? (
            <EmptyState
              title="No executions yet"
              description="Start a workflow run to populate the execution monitor and history cards."
            />
          ) : (
            <div className="grid gap-4">
              {executions.map((execution) => (
                <article key={execution._id} className="rounded-3xl border border-sand-200 bg-sand-50 p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-ink-900">
                        {execution.workflow_id?.name || "Workflow"}
                      </h3>
                      <p className="mt-1 text-sm text-ink-700">
                        Version: {execution.workflow_version}
                      </p>
                      <p className="mt-1 text-sm text-ink-700">
                        Current step: {execution.current_step?.name || "Completed"}
                      </p>
                      <p className="mt-1 text-sm text-ink-700">
                        Started: {new Date(execution.started_at || execution.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <span
                      className={
                        execution.status === "completed"
                          ? "tag bg-emerald-100 text-emerald-700"
                          : execution.status === "in_progress"
                            ? "tag bg-cyan-100 text-cyan-700"
                            : execution.status === "canceled"
                              ? "tag bg-slate-200 text-slate-700"
                              : "tag bg-rose-100 text-rose-700"
                      }
                    >
                      {execution.status}
                    </span>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <button type="button" className="btn-primary" onClick={() => handleSelectExecution(execution._id)}>
                      View History
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={execution.status !== "in_progress"}
                      onClick={() => handleCancel(execution._id)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={execution.status !== "failed"}
                      onClick={() => handleRetry(execution._id)}
                    >
                      Retry
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {!loading && pagination.totalPages > 1 ? (
            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                className="btn-secondary"
                disabled={pagination.page <= 1}
                onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}
              >
                Previous
              </button>
              <p className="text-sm text-ink-700">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <button
                type="button"
                className="btn-secondary"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}
              >
                Next
              </button>
            </div>
          ) : null}
        </section>

        <section className="panel border border-white/10 bg-white/90">
          <SectionHeader
            title="Execution History"
            subtitle="Review step progression, rule checks, and the final routing decisions emitted by the engine."
          />

          {!selectedExecution ? (
            <EmptyState
              title="No execution selected"
              description="Pick an execution from the list to inspect workflow name, current step, status, and full history."
            />
          ) : (
            <div className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-3xl bg-sand-50 p-5">
                  <p className="text-sm text-ink-700">Workflow</p>
                  <p className="mt-2 text-xl font-bold text-ink-900">
                    {selectedExecution.workflow_id?.name || "Workflow"}
                  </p>
                </div>
                <div className="rounded-3xl bg-sand-50 p-5">
                  <p className="text-sm text-ink-700">Current step</p>
                  <p className="mt-2 text-xl font-bold text-ink-900">
                    {selectedExecution.current_step?.name || "Completed"}
                  </p>
                </div>
              </div>

              <div className="rounded-3xl bg-sand-50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-ink-700">Status</p>
                    <p className="mt-2 text-xl font-bold text-ink-900">{selectedExecution.status}</p>
                    <p className="mt-1 text-sm text-ink-700">
                      Triggered by {selectedExecution.triggered_by || "system"} - version {selectedExecution.workflow_version}
                    </p>
                  </div>
                  <div className="text-sm text-ink-700">
                    Started {new Date(selectedExecution.started_at || selectedExecution.createdAt).toLocaleString()}
                    {selectedExecution.ended_at ? ` | Ended ${new Date(selectedExecution.ended_at).toLocaleString()}` : ""}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {(selectedExecution.history || []).map((entry, index) => (
                  <div key={`${entry.timestamp}-${index}`} className="rounded-3xl border border-sand-200 bg-white p-5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
                      <span className="tag bg-ink-900/5 text-ink-900">{entry.action}</span>
                      <span className="text-xs uppercase tracking-[0.25em] text-ink-700/60">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm text-ink-900">{entry.message}</p>
                    {entry.rule_condition ? (
                      <p className="mt-2 text-xs text-ink-700">Condition: {entry.rule_condition}</p>
                    ) : null}
                    {entry.step_name ? (
                      <p className="mt-1 text-xs text-ink-700">Step: {entry.step_name}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
