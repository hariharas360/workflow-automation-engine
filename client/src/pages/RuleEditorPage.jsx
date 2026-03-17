import { useEffect, useState } from "react";
import {
  createRule,
  deleteRule,
  fetchRules,
  fetchSteps,
  updateRule
} from "../api/workflows";
import EmptyState from "../components/EmptyState";
import FeedbackBanner from "../components/FeedbackBanner";
import SectionHeader from "../components/SectionHeader";

const initialRuleForm = {
  condition: "",
  next_step_id: "",
  priority: 100
};

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || error?.message || fallback;
}

export default function RuleEditorPage({ selectedWorkflow, selectedStep, onBackToEditor }) {
  const [rules, setRules] = useState([]);
  const [steps, setSteps] = useState([]);
  const [ruleForm, setRuleForm] = useState(initialRuleForm);
  const [editingRuleId, setEditingRuleId] = useState(null);
  const [status, setStatus] = useState({ type: "info", message: "" });
  const [loadingRules, setLoadingRules] = useState(false);

  useEffect(() => {
    if (!selectedWorkflow?._id) {
      setSteps([]);
      return;
    }

    fetchSteps(selectedWorkflow._id)
      .then((data) => setSteps(Array.isArray(data) ? data : []))
      .catch((error) =>
        setStatus({
          type: "error",
          message: getErrorMessage(error, "Unable to load steps for rules.")
        })
      );
  }, [selectedWorkflow]);

  useEffect(() => {
    if (!selectedStep?._id) {
      setRules([]);
      return;
    }

    loadRules(selectedStep._id);
  }, [selectedStep]);

  async function loadRules(stepId) {
    setLoadingRules(true);

    try {
      const data = await fetchRules(stepId);
      setRules(Array.isArray(data) ? data : []);
      setStatus({ type: "info", message: "" });
    } catch (error) {
      setRules([]);
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to load rules.")
      });
    } finally {
      setLoadingRules(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!selectedStep?._id) {
      setStatus({ type: "error", message: "Choose a step from the workflow editor first." });
      return;
    }

    if (!ruleForm.condition.trim()) {
      setStatus({ type: "error", message: "Rule condition is required." });
      return;
    }

    try {
      const payload = {
        condition: ruleForm.condition,
        next_step_id: ruleForm.next_step_id || null,
        priority: Number(ruleForm.priority)
      };

      if (editingRuleId) {
        await updateRule(editingRuleId, payload);
        setStatus({ type: "success", message: "Rule updated." });
      } else {
        await createRule(selectedStep._id, payload);
        setStatus({ type: "success", message: "Rule created." });
      }

      setRuleForm(initialRuleForm);
      setEditingRuleId(null);
      await loadRules(selectedStep._id);
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to save rule.")
      });
    }
  }

  function beginEdit(rule) {
    setEditingRuleId(rule._id);
    setRuleForm({
      condition: rule.condition,
      next_step_id: rule.next_step_id || "",
      priority: rule.priority
    });
  }

  async function handleDelete(id) {
    try {
      await deleteRule(id);
      setStatus({ type: "success", message: "Rule deleted." });
      await loadRules(selectedStep._id);
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to delete rule.")
      });
    }
  }

  async function reorderRule(rule, direction) {
    const sortedRules = rules.slice().sort((a, b) => a.priority - b.priority);
    const currentIndex = sortedRules.findIndex((item) => item._id === rule._id);
    const targetIndex = currentIndex + direction;

    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= sortedRules.length) {
      return;
    }

    const targetRule = sortedRules[targetIndex];

    try {
      await Promise.all([
        updateRule(rule._id, {
          condition: rule.condition,
          next_step_id: rule.next_step_id || null,
          priority: targetRule.priority
        }),
        updateRule(targetRule._id, {
          condition: targetRule.condition,
          next_step_id: targetRule.next_step_id || null,
          priority: rule.priority
        })
      ]);
      setStatus({ type: "success", message: "Rule order updated." });
      await loadRules(selectedStep._id);
    } catch (error) {
      setStatus({
        type: "error",
        message: getErrorMessage(error, "Unable to reorder rules.")
      });
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
      <section className="panel border border-white/10 bg-white/90">
        <SectionHeader
          title="Rule Editor"
          subtitle={
            selectedStep
              ? `Build branching logic for ${selectedStep.name}. The lowest priority number is evaluated first.`
              : "Choose a step from the workflow editor to attach branching logic."
          }
          action={
            <button type="button" className="btn-secondary" onClick={onBackToEditor}>
              Back to Editor
            </button>
          }
        />
        <FeedbackBanner type={status.type} message={status.message} />

        {!selectedStep ? (
          <EmptyState
            title="No step selected"
            description="Open a workflow, choose a step, and jump here to define branching conditions."
          />
        ) : (
          <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
            <label>
              <span className="mb-2 block text-sm font-medium text-ink-900">Condition</span>
              <textarea
                value={ruleForm.condition}
                onChange={(event) =>
                  setRuleForm((current) => ({ ...current, condition: event.target.value }))
                }
                placeholder='amount > 10000 && country == "US"'
              />
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label>
                <span className="mb-2 block text-sm font-medium text-ink-900">Next step</span>
                <select
                  value={ruleForm.next_step_id}
                  onChange={(event) =>
                    setRuleForm((current) => ({ ...current, next_step_id: event.target.value }))
                  }
                >
                  <option value="">End workflow</option>
                  {steps
                    .filter((step) => step._id !== selectedStep._id)
                    .map((step) => (
                      <option key={step._id} value={step._id}>
                        {step.order}. {step.name}
                      </option>
                    ))}
                </select>
              </label>

              <label>
                <span className="mb-2 block text-sm font-medium text-ink-900">Priority</span>
                <input
                  type="number"
                  min="1"
                  value={ruleForm.priority}
                  onChange={(event) =>
                    setRuleForm((current) => ({ ...current, priority: event.target.value }))
                  }
                />
              </label>
            </div>

            <div className="rounded-2xl bg-sand-50 p-4 text-sm text-ink-700">
              Use simple conditions like <code>amount &gt; 10000</code> or <code>priority == "High"</code>.
              For a fallback rule, use <code>DEFAULT</code>. Choose <code>End workflow</code> when a rule should terminate the flow.
            </div>

            <div className="flex flex-wrap gap-3">
              <button type="submit" className="btn-primary">
                {editingRuleId ? "Update Rule" : "Add Rule"}
              </button>
              {editingRuleId && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setEditingRuleId(null);
                    setRuleForm(initialRuleForm);
                  }}
                >
                  Reset
                </button>
              )}
            </div>
          </form>
        )}
      </section>

      <section className="panel border border-white/10 bg-white/90">
        <SectionHeader
          title="Active Rules"
          subtitle="Review evaluation order, inspect conditions, and tune priorities before the engine executes them."
        />

        {loadingRules ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-ink-900">Loading rules...</p>
            {[1, 2].map((item) => (
              <div key={item} className="h-28 animate-pulse rounded-3xl bg-slate-200" />
            ))}
          </div>
        ) : !rules.length ? (
          <EmptyState
            title="No rules yet"
            description="Add a rule and point it at the next step. The lowest priority number matching rule wins."
          />
        ) : (
          <div className="space-y-4">
            {rules
              .slice()
              .sort((a, b) => a.priority - b.priority)
              .map((rule) => (
                <div key={rule._id} className="rounded-3xl border border-sand-200 bg-sand-50 p-5">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <span className="tag bg-gold/15 text-ink-900">Priority {rule.priority}</span>
                    <div className="flex gap-3">
                      <button type="button" className="btn-secondary" onClick={() => beginEdit(rule)}>
                        Edit
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => reorderRule(rule, -1)}>
                        Move Up
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => reorderRule(rule, 1)}>
                        Move Down
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => handleDelete(rule._id)}>
                        Delete
                      </button>
                    </div>
                  </div>
                  <pre className="overflow-auto rounded-2xl bg-white p-4 text-xs text-ink-700">
                    {rule.condition}
                  </pre>
                  <p className="mt-3 text-sm text-ink-700">
                    Next step: {rule.next_step_id
                      ? steps.find((step) => step._id === rule.next_step_id)?.name || rule.next_step_id
                      : "End workflow"}
                  </p>
                </div>
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
