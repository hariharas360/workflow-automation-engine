import { useEffect, useState } from "react";
import {
  createStep,
  createWorkflow,
  deleteStep,
  fetchSteps,
  updateStep,
  updateWorkflow
} from "../api/workflows";
import EmptyState from "../components/EmptyState";
import FeedbackBanner from "../components/FeedbackBanner";
import SectionHeader from "../components/SectionHeader";

const initialWorkflowForm = {
  name: "",
  version: 1,
  is_active: true,
  start_step_id: "",
  input_schema: '{\n  "amount": "number",\n  "country": "string",\n  "priority": "string"\n}'
};

const initialStepForm = {
  name: "",
  step_type: "task",
  order: 1,
  metadata: '{\n  "owner": "ops"\n}'
};

function parseJson(text) {
  return text ? JSON.parse(text) : {};
}

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback;
}

export default function WorkflowEditorPage({
  selectedWorkflow,
  onWorkflowSaved,
  onStepSelected,
  onOpenRules
}) {
  const [workflowForm, setWorkflowForm] = useState(initialWorkflowForm);
  const [stepForm, setStepForm] = useState(initialStepForm);
  const [steps, setSteps] = useState([]);
  const [editingStepId, setEditingStepId] = useState(null);
  const [status, setStatus] = useState({ type: "info", message: "" });
  const [loadingSteps, setLoadingSteps] = useState(false);

  function validateWorkflowForm() {
    if (!workflowForm.name.trim()) {
      return "Workflow name is required.";
    }

    if (!Number.isInteger(Number(workflowForm.version)) || Number(workflowForm.version) < 1) {
      return "Workflow version must be a positive integer.";
    }

    try {
      parseJson(workflowForm.input_schema);
    } catch (_error) {
      return "Input schema must be valid JSON.";
    }

    return "";
  }

  function validateStepForm() {
    if (!stepForm.name.trim()) {
      return "Step name is required.";
    }

    if (!Number.isInteger(Number(stepForm.order)) || Number(stepForm.order) < 1) {
      return "Step order must be a positive integer.";
    }

    try {
      parseJson(stepForm.metadata);
    } catch (_error) {
      return "Step metadata must be valid JSON.";
    }

    return "";
  }

  useEffect(() => {
    if (!selectedWorkflow) {
      setWorkflowForm(initialWorkflowForm);
      setStepForm(initialStepForm);
      setSteps([]);
      setEditingStepId(null);
      return;
    }

    setWorkflowForm({
      name: selectedWorkflow.name || "",
      version: selectedWorkflow.version || 1,
      is_active: selectedWorkflow.is_active ?? true,
      start_step_id: selectedWorkflow.start_step_id || "",
      input_schema: JSON.stringify(selectedWorkflow.input_schema || {}, null, 2)
    });

    loadSteps(selectedWorkflow._id);
  }, [selectedWorkflow]);

  async function loadSteps(workflowId) {
    setLoadingSteps(true);
    setStatus({ type: "info", message: "" });

    try {
      const data = await fetchSteps(workflowId);
      setSteps(Array.isArray(data) ? data : []);
    } catch (error) {
      setSteps([]);
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to load steps.")
      });
    } finally {
      setLoadingSteps(false);
    }
  }

  async function handleWorkflowSubmit(event) {
    event.preventDefault();
    const validationMessage = validateWorkflowForm();

    if (validationMessage) {
      setStatus({ type: "error", message: validationMessage });
      return;
    }

    try {
      const payload = {
        name: workflowForm.name,
        version: Number(workflowForm.version),
        is_active: workflowForm.is_active,
        input_schema: parseJson(workflowForm.input_schema),
        start_step_id: workflowForm.start_step_id || null
      };

      const savedWorkflow = selectedWorkflow?._id
        ? await updateWorkflow(selectedWorkflow._id, payload)
        : await createWorkflow(payload);

      onWorkflowSaved(savedWorkflow);
      setStatus({
        type: "success",
        message: selectedWorkflow?._id ? "Workflow updated." : "Workflow created."
      });

      if (savedWorkflow?._id) {
        await loadSteps(savedWorkflow._id);
      }
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to save workflow.")
      });
    }
  }

  async function handleStepSubmit(event) {
    event.preventDefault();

    if (!selectedWorkflow?._id) {
      setStatus({ type: "error", message: "Save the workflow before adding steps." });
      return;
    }

    const validationMessage = validateStepForm();
    if (validationMessage) {
      setStatus({ type: "error", message: validationMessage });
      return;
    }

    try {
      let savedStep;
      const payload = {
        name: stepForm.name,
        step_type: stepForm.step_type,
        order: Number(stepForm.order),
        metadata: parseJson(stepForm.metadata)
      };

      if (editingStepId) {
        savedStep = await updateStep(editingStepId, payload);
        setStatus({ type: "success", message: "Step updated." });
      } else {
        savedStep = await createStep(selectedWorkflow._id, payload);
        setStatus({ type: "success", message: "Step created." });
      }

      if (!workflowForm.start_step_id && savedStep?._id) {
        setWorkflowForm((current) => ({ ...current, start_step_id: savedStep._id }));
        onWorkflowSaved({
          ...selectedWorkflow,
          start_step_id: savedStep._id
        });
      }

      setEditingStepId(null);
      setStepForm(initialStepForm);
      await loadSteps(selectedWorkflow._id);
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to save step.")
      });
    }
  }

  async function handleDeleteStep(stepId) {
    try {
      await deleteStep(stepId);
      setStatus({ type: "success", message: "Step deleted." });
      if (workflowForm.start_step_id === stepId) {
        setWorkflowForm((current) => ({ ...current, start_step_id: "" }));
        onWorkflowSaved({
          ...selectedWorkflow,
          start_step_id: null
        });
      }
      await loadSteps(selectedWorkflow._id);
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to delete step.")
      });
    }
  }

  function beginEditStep(step) {
    setEditingStepId(step._id);
    setStepForm({
      name: step.name,
      step_type: step.step_type,
      order: step.order,
      metadata: JSON.stringify(step.metadata || {}, null, 2)
    });
    onStepSelected(step);
  }

  async function updateStartStep(startStepId) {
    if (!selectedWorkflow?._id) {
      return;
    }

    try {
      const savedWorkflow = await updateWorkflow(selectedWorkflow._id, {
        start_step_id: startStepId || null
      });
      onWorkflowSaved(savedWorkflow);
      setWorkflowForm((current) => ({ ...current, start_step_id: startStepId }));
      setStatus({ type: "success", message: "Start step updated." });
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to update start step.")
      });
    }
  }

  async function reorderStep(step, direction) {
    const sortedSteps = steps.slice().sort((a, b) => a.order - b.order);
    const currentIndex = sortedSteps.findIndex((item) => item._id === step._id);
    const targetIndex = currentIndex + direction;

    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= sortedSteps.length) {
      return;
    }

    const targetStep = sortedSteps[targetIndex];

    try {
      await Promise.all([
        updateStep(step._id, {
          name: step.name,
          step_type: step.step_type,
          order: targetStep.order,
          metadata: step.metadata || {}
        }),
        updateStep(targetStep._id, {
          name: targetStep.name,
          step_type: targetStep.step_type,
          order: step.order,
          metadata: targetStep.metadata || {}
        })
      ]);
      setStatus({ type: "success", message: "Step order updated." });
      await loadSteps(selectedWorkflow._id);
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to reorder steps.")
      });
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
      <section className="panel border border-white/10 bg-white/90">
        <SectionHeader
          title="Workflow Editor"
          subtitle="Create the workflow shell, define the input contract, and choose the starting point for execution."
        />
        <FeedbackBanner type={status.type} message={status.message} />

        <form className="mt-5 space-y-4" onSubmit={handleWorkflowSubmit}>
          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className="mb-2 block text-sm font-medium text-ink-900">Workflow name</span>
              <input
                value={workflowForm.name}
                onChange={(event) => setWorkflowForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Expense Approval"
              />
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium text-ink-900">Version</span>
              <input
                type="number"
                min="1"
                value={workflowForm.version}
                onChange={(event) => setWorkflowForm((current) => ({ ...current, version: event.target.value }))}
              />
            </label>
          </div>

          <label className="flex items-center gap-3 rounded-2xl border border-sand-200 bg-sand-50 px-4 py-3">
            <input
              className="h-4 w-4"
              type="checkbox"
              checked={workflowForm.is_active}
              onChange={(event) =>
                setWorkflowForm((current) => ({ ...current, is_active: event.target.checked }))
              }
            />
            <span className="text-sm font-medium text-ink-900">Workflow is active</span>
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-ink-900">Input schema</span>
            <textarea
              value={workflowForm.input_schema}
              onChange={(event) =>
                setWorkflowForm((current) => ({ ...current, input_schema: event.target.value }))
              }
            />
          </label>

          <label>
            <span className="mb-2 block text-sm font-medium text-ink-900">Start step</span>
            <select
              value={workflowForm.start_step_id}
              onChange={(event) =>
                setWorkflowForm((current) => ({ ...current, start_step_id: event.target.value }))
              }
            >
              <option value="">Select start step</option>
              {steps.map((step) => (
                <option key={step._id} value={step._id}>
                  {step.order}. {step.name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn-primary">
              {selectedWorkflow?._id ? "Save Workflow" : "Create Workflow"}
            </button>
            {selectedWorkflow?._id && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => updateStartStep(workflowForm.start_step_id)}
              >
                Update Start Step
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="panel border border-white/10 bg-white/90">
        <SectionHeader
          title="Step Builder"
          subtitle="Add ordered steps, select the start step, and jump directly to rule authoring."
        />

        <form className="space-y-4" onSubmit={handleStepSubmit}>
          <label>
            <span className="mb-2 block text-sm font-medium text-ink-900">Step name</span>
            <input
              value={stepForm.name}
              onChange={(event) => setStepForm((current) => ({ ...current, name: event.target.value }))}
              placeholder="Manager Approval"
            />
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label>
              <span className="mb-2 block text-sm font-medium text-ink-900">Step type</span>
              <select
                value={stepForm.step_type}
                onChange={(event) =>
                  setStepForm((current) => ({ ...current, step_type: event.target.value }))
                }
              >
                <option value="task">Task</option>
                <option value="approval">Approval</option>
                <option value="notification">Notification</option>
              </select>
            </label>
            <label>
              <span className="mb-2 block text-sm font-medium text-ink-900">Order</span>
              <input
                type="number"
                min="1"
                value={stepForm.order}
                onChange={(event) => setStepForm((current) => ({ ...current, order: event.target.value }))}
              />
            </label>
          </div>

          <label>
            <span className="mb-2 block text-sm font-medium text-ink-900">Metadata</span>
            <textarea
              value={stepForm.metadata}
              onChange={(event) => setStepForm((current) => ({ ...current, metadata: event.target.value }))}
            />
          </label>

          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn-primary">
              {editingStepId ? "Update Step" : "Add Step"}
            </button>
            {editingStepId && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setEditingStepId(null);
                  setStepForm(initialStepForm);
                }}
              >
                Reset
              </button>
            )}
          </div>
        </form>

        <div className="mt-8 space-y-4">
          {loadingSteps ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-ink-900">Loading steps...</p>
              {[1, 2].map((item) => (
                <div key={item} className="h-28 animate-pulse rounded-3xl bg-slate-200" />
              ))}
            </div>
          ) : !steps.length ? (
            <EmptyState
              title="No steps yet"
              description="Once the workflow is saved, add task, approval, or notification steps here."
            />
          ) : (
            steps
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((step) => (
                <div key={step._id} className="rounded-3xl border border-sand-200 bg-sand-50 p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="tag bg-ink-900/10 text-ink-900">#{step.order}</span>
                        {workflowForm.start_step_id === step._id && (
                          <span className="tag bg-moss/15 text-moss">Start Step</span>
                        )}
                      </div>
                      <h3 className="mt-3 text-lg font-bold text-ink-900">{step.name}</h3>
                      <p className="mt-1 text-sm text-ink-700">
                        {step.step_type} - order {step.order}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button type="button" className="btn-secondary" onClick={() => beginEditStep(step)}>
                        Edit
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => reorderStep(step, -1)}>
                        Move Up
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => reorderStep(step, 1)}>
                        Move Down
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => updateStartStep(step._id)}>
                        Set Start
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => onOpenRules(step, selectedWorkflow)}
                      >
                        Rules
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => handleDeleteStep(step._id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))
          )}
        </div>
      </section>
    </div>
  );
}
