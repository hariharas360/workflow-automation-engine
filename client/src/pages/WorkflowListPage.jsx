import { useEffect, useState } from "react";
import { deleteWorkflow, fetchWorkflows } from "../api/workflows";

function getErrorMessage(error) {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }

  if (error?.message) {
    return error.message;
  }

  return "Unable to load workflows.";
}

export default function WorkflowListPage({
  onCreateWorkflow,
  onEditWorkflow,
  onManageRules,
  onExecuteWorkflow
}) {
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 1
  });

  useEffect(() => {
    loadWorkflows(1, search);
  }, []);

  async function loadWorkflows(page = pagination.page, searchValue = search) {
    setLoading(true);
    setError("");

    try {
      const response = await fetchWorkflows({
        page,
        limit: pagination.limit,
        search: searchValue || undefined
      });
      setWorkflows(Array.isArray(response.items) ? response.items : []);
      setPagination((current) => ({
        ...current,
        ...(response.pagination || current),
        page
      }));
    } catch (err) {
      setWorkflows([]);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id) {
    try {
      await deleteWorkflow(id);
      await loadWorkflows(pagination.page, search);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    loadWorkflows(1, search);
  }

  return (
    <section className="space-y-6">
      <div className="panel">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.03em] text-slate-900">Workflow List</h2>
            <p className="mt-2 text-sm text-slate-600">
              Search workflow versions, inspect step counts, and jump into editing or rule design from one place.
            </p>
          </div>
          <button type="button" onClick={onCreateWorkflow} className="btn-primary inline-flex items-center justify-center">
            Create Workflow
          </button>
        </div>

        <form className="grid gap-3 md:grid-cols-[1fr_auto]" onSubmit={handleSearchSubmit}>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search workflows by name"
          />
          <button type="submit" className="btn-secondary">
            Search
          </button>
        </form>
      </div>

      {error ? (
        <div className="rounded-[1.5rem] border border-rose-200/70 bg-rose-50/70 px-4 py-3 text-sm text-rose-800 backdrop-blur-[14px]">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-4">
          <p className="text-sm font-medium text-slate-700">Loading workflows...</p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-52 animate-pulse rounded-[1.75rem] border border-white/40 bg-white/30 backdrop-blur-[18px]"
              />
            ))}
          </div>
        </div>
      ) : workflows.length === 0 ? (
        <div className="panel px-8 py-16 text-center">
          <h3 className="text-xl font-semibold tracking-[-0.03em] text-slate-900">No workflows yet</h3>
          <p className="mt-3 text-sm text-slate-600">
            Create the first workflow to start designing approvals, notifications, and branching logic.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {workflows.map((workflow) => (
              <article
                key={workflow._id}
                className="group relative overflow-hidden rounded-[2rem] border border-white/50 bg-[linear-gradient(180deg,rgba(255,255,255,0.56),rgba(255,255,255,0.24))] p-6 shadow-[0_18px_42px_rgba(31,41,55,0.08)] backdrop-blur-[22px] transition hover:-translate-y-1 hover:border-white/70"
              >
                <div className="pointer-events-none absolute right-[-2rem] top-[-2rem] h-20 w-20 rounded-full bg-sky-100/40 blur-2xl" />
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-semibold tracking-[-0.03em] text-slate-900">{workflow.name}</h3>
                    <p className="mt-2 text-sm text-slate-600">Version {workflow.version ?? 1}</p>
                    <p className="mt-1 text-sm text-slate-600">Steps {workflow.step_count ?? 0}</p>
                  </div>
                  <span
                    className={
                      workflow.is_active
                        ? "tag bg-emerald-100/75 text-emerald-800"
                        : "tag bg-slate-200/75 text-slate-700"
                    }
                  >
                    {workflow.is_active ? "Active" : "Inactive"}
                  </span>
                </div>

                <div className="mt-6 rounded-[1.4rem] border border-white/50 bg-white/36 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.68)]">
                  <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500/80">
                    Workflow ID
                  </p>
                  <p className="mt-2 break-all text-sm text-slate-700">{workflow._id}</p>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onEditWorkflow?.(workflow)}
                    className="btn-primary"
                  >
                    Open Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => onManageRules?.(workflow)}
                    className="btn-secondary"
                  >
                    Rules
                  </button>
                  <button
                    type="button"
                    onClick={() => onExecuteWorkflow?.(workflow)}
                    className="btn-secondary"
                  >
                    Execute
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(workflow._id)}
                    className="btn-secondary"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>

          {pagination.totalPages > 1 ? (
            <div className="panel flex items-center justify-between gap-3 px-5 py-4">
              <button
                type="button"
                className="btn-secondary"
                disabled={pagination.page <= 1}
                onClick={() => loadWorkflows(pagination.page - 1, search)}
              >
                Previous
              </button>
              <p className="text-sm text-slate-700">
                Page {pagination.page} of {pagination.totalPages}
              </p>
              <button
                type="button"
                className="btn-secondary"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadWorkflows(pagination.page + 1, search)}
              >
                Next
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
