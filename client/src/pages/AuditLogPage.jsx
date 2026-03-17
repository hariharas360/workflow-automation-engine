import { useEffect, useState } from "react";
import { fetchExecution, fetchExecutions } from "../api/executions";
import EmptyState from "../components/EmptyState";
import FeedbackBanner from "../components/FeedbackBanner";
import SectionHeader from "../components/SectionHeader";

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback;
}

export default function AuditLogPage() {
  const [executions, setExecutions] = useState([]);
  const [selectedExecution, setSelectedExecution] = useState(null);
  const [status, setStatus] = useState({ type: "info", message: "" });
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });

  useEffect(() => {
    loadAuditPage(pagination.page);
  }, [pagination.page]);

  async function loadAuditPage(page = 1) {
    setLoading(true);

    try {
      const response = await fetchExecutions(page, pagination.limit);
      setExecutions(Array.isArray(response?.items) ? response.items : []);
      setPagination((current) => ({
        ...current,
        ...(response?.pagination || current),
        page
      }));
      setStatus({ type: "info", message: "" });
    } catch (error) {
      setExecutions([]);
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to load audit logs.")
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectExecution(id) {
    try {
      const execution = await fetchExecution(id);
      setSelectedExecution(execution);
      setStatus({ type: "success", message: "Audit log loaded." });
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to load execution logs.")
      });
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel border border-white/10 bg-white/90">
        <SectionHeader
          title="Audit Log"
          subtitle="Track workflow runs for compliance, troubleshooting, and operational review."
          action={
            <button type="button" className="btn-secondary" onClick={() => loadAuditPage(pagination.page)}>
              Refresh
            </button>
          }
        />
        <FeedbackBanner type={status.type} message={status.message} />

        {loading ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-ink-900">Loading audit logs...</p>
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-24 animate-pulse rounded-3xl bg-slate-200" />
            ))}
          </div>
        ) : !executions.length ? (
          <EmptyState
            title="No audit entries yet"
            description="Run a workflow to populate the audit log with execution summaries and timestamps."
          />
        ) : (
          <div className="overflow-hidden rounded-3xl border border-sand-200">
            <div className="grid grid-cols-[1.1fr_0.7fr_0.6fr_0.8fr_1fr_auto] gap-3 bg-sand-100 px-5 py-4 text-xs font-semibold uppercase tracking-[0.15em] text-ink-700">
              <span>Workflow</span>
              <span>Version</span>
              <span>Status</span>
              <span>Started By</span>
              <span>Time</span>
              <span>Action</span>
            </div>
            <div className="divide-y divide-sand-200 bg-white">
              {executions.map((execution) => (
                <div
                  key={execution._id}
                  className="grid grid-cols-[1.1fr_0.7fr_0.6fr_0.8fr_1fr_auto] gap-3 px-5 py-4 text-sm text-ink-900"
                >
                  <div>
                    <p className="font-semibold">{execution.workflow_id?.name || "Workflow"}</p>
                    <p className="mt-1 text-xs text-ink-700">{execution._id}</p>
                  </div>
                  <span>{execution.workflow_version}</span>
                  <span>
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
                  </span>
                  <span>{execution.triggered_by || "system"}</span>
                  <div className="text-xs text-ink-700">
                    <p>{new Date(execution.started_at || execution.createdAt).toLocaleString()}</p>
                    <p>{execution.ended_at ? new Date(execution.ended_at).toLocaleString() : "In progress"}</p>
                  </div>
                  <button type="button" className="btn-secondary" onClick={() => handleSelectExecution(execution._id)}>
                    View Logs
                  </button>
                </div>
              ))}
            </div>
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
          title="Execution Logs"
          subtitle="Review the full timeline for a selected execution, including routing decisions and errors."
        />

        {!selectedExecution ? (
          <EmptyState
            title="No audit item selected"
            description="Choose a workflow execution from the audit log table to inspect its detailed history."
          />
        ) : (
          <div className="space-y-4">
            {(selectedExecution.history || []).map((entry, index) => (
              <div key={`${entry.timestamp}-${index}`} className="rounded-3xl border border-sand-200 bg-sand-50 p-5">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="tag bg-ink-900/10 text-ink-900">{entry.action}</span>
                  <span className="text-xs uppercase tracking-[0.2em] text-ink-700/60">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-ink-900">{entry.message}</p>
                {entry.step_name ? <p className="mt-1 text-xs text-ink-700">Step: {entry.step_name}</p> : null}
                {entry.rule_condition ? (
                  <p className="mt-1 text-xs text-ink-700">Condition: {entry.rule_condition}</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
