const { Parser } = require("expr-eval");
const Rule = require("../models/Rule");
const Step = require("../models/Step");
const Workflow = require("../models/Workflow");
const Execution = require("../models/Execution");

const DEFAULT_RULE = "DEFAULT";

const parser = new Parser({
  operators: {
    logical: true,
    comparison: true,
    conditional: false,
    assignment: false,
    in: false
  }
});

parser.functions.contains = (value, fragment) => String(value ?? "").includes(String(fragment ?? ""));
parser.functions.startsWith = (value, prefix) => String(value ?? "").startsWith(String(prefix ?? ""));
parser.functions.endsWith = (value, suffix) => String(value ?? "").endsWith(String(suffix ?? ""));

function sortRulesByPriority(rules) {
  return [...rules].sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }

    return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
  });
}

function normalizeCondition(condition) {
  return String(condition || "false")
    .replace(/&&/g, " and ")
    .replace(/\|\|/g, " or ");
}

function isDefaultCondition(condition) {
  const normalized = String(condition || "").trim().toUpperCase();
  return normalized === DEFAULT_RULE || normalized === "TRUE";
}

async function logExecution(execution, entry) {
  execution.history.push({
    step_id: entry.step_id || null,
    step_name: entry.step_name || "",
    action: entry.action,
    status: entry.status || "info",
    rule_condition: entry.rule_condition || undefined,
    next_step_id: typeof entry.next_step_id === "undefined" ? null : entry.next_step_id,
    message: entry.message,
    metadata: entry.metadata || {},
    timestamp: entry.timestamp || new Date()
  });
}

function evaluateRules(rules, input) {
  const orderedRules = sortRulesByPriority(rules);

  return orderedRules.map((rule) => {
    if (isDefaultCondition(rule.condition)) {
      return {
        ...rule,
        matched: true,
        isDefault: true,
        error: null
      };
    }

    try {
      const parsedCondition = normalizeCondition(rule.condition);
      return {
        ...rule,
        matched: Boolean(parser.evaluate(parsedCondition, input || {})),
        isDefault: false,
        error: null
      };
    } catch (error) {
      return {
        ...rule,
        matched: false,
        isDefault: false,
        error: error.message
      };
    }
  });
}

async function getNextStep(stepId, input, execution) {
  const rules = await Rule.find({ step_id: stepId }).lean();
  if (!rules.length) {
    await logExecution(execution, {
      action: "rule_evaluation",
      status: "info",
      step_id: stepId,
      message: "No rules found. Workflow will terminate after this step."
    });
    return {
      nextStepId: null,
      matchedRule: null,
      hadRuleErrors: false
    };
  }

  const evaluations = evaluateRules(rules, input);
  let matchedRule = null;
  let hadRuleErrors = false;

  for (const evaluation of evaluations) {
    const ruleLabel = isDefaultCondition(evaluation.condition) ? DEFAULT_RULE : evaluation.condition;

    if (evaluation.error) {
      hadRuleErrors = true;
      await logExecution(execution, {
        action: "rule_evaluation_error",
        status: "failed",
        step_id: stepId,
        rule_condition: evaluation.condition,
        next_step_id: evaluation.next_step_id,
        message: `Rule ${ruleLabel} is invalid: ${evaluation.error}`
      });
      continue;
    }

    await logExecution(execution, {
      action: "rule_evaluation",
      status: evaluation.matched ? "matched" : "not_matched",
      step_id: stepId,
      rule_condition: evaluation.condition,
      next_step_id: evaluation.next_step_id,
      message: evaluation.isDefault
        ? `Rule ${DEFAULT_RULE} selected as fallback`
        : `Rule ${evaluation.condition} => ${evaluation.matched}`
    });

    if (evaluation.matched) {
      matchedRule = evaluation;
      break;
    }
  }

  if (hadRuleErrors) {
    await logExecution(execution, {
      action: "step_rule_error",
      status: "failed",
      step_id: stepId,
      message: "One or more rules were invalid for this step. Fallback matching continued."
    });
  }

  return {
    nextStepId: matchedRule ? matchedRule.next_step_id : null,
    matchedRule,
    hadRuleErrors
  };
}

async function hydrateExecution(executionId) {
  return Execution.findById(executionId)
    .populate("workflow_id")
    .populate("current_step")
    .populate("history.step_id")
    .populate("history.next_step_id");
}

async function failExecution(execution, message, metadata = {}) {
  execution.status = "failed";
  execution.failed_at = new Date();
  execution.ended_at = new Date();
  await logExecution(execution, {
    action: "execution_failed",
    status: "failed",
    step_id: execution.current_step,
    message,
    metadata
  });
  await execution.save();
  return hydrateExecution(execution._id);
}

async function startExecution({ workflow_id, input = {}, triggered_by = "system", max_iterations = 50 }) {
  const workflow = await Workflow.findById(workflow_id);
  if (!workflow) {
    throw new Error("Workflow not found");
  }

  if (!workflow.start_step_id) {
    throw new Error("Workflow start_step_id is not configured");
  }

  const startStep = await Step.findById(workflow.start_step_id);
  if (!startStep) {
    throw new Error("Workflow start step not found");
  }

  const execution = await Execution.create({
    workflow_id: workflow._id,
    workflow_version: workflow.version,
    current_step: startStep._id,
    status: "in_progress",
    input,
    triggered_by,
    started_at: new Date(),
    max_iterations: Number(max_iterations) || 50,
    history: []
  });

  await logExecution(execution, {
    action: "execution_started",
    status: "in_progress",
    step_id: startStep._id,
    step_name: startStep.name,
    message: `Execution started at ${startStep.name}`
  });
  await execution.save();

  return moveToNextStep(execution._id);
}

async function moveToNextStep(executionId) {
  const execution = await Execution.findById(executionId);
  if (!execution) {
    throw new Error("Execution not found");
  }

  if (execution.status === "canceled") {
    throw new Error("Execution is canceled");
  }

  if (execution.status === "completed") {
    return hydrateExecution(executionId);
  }

  let iterations = 0;

  while (execution.status === "in_progress" && execution.current_step) {
    iterations += 1;

    if (iterations > execution.max_iterations) {
      return failExecution(
        execution,
        `Maximum iteration limit of ${execution.max_iterations} reached. Execution stopped to prevent an infinite loop.`
      );
    }

    const currentStep = await Step.findById(execution.current_step);
    if (!currentStep) {
      return failExecution(execution, "Current step not found.");
    }

    await logExecution(execution, {
      action: "step_started",
      status: "in_progress",
      step_id: currentStep._id,
      step_name: currentStep.name,
      message: `Step started: ${currentStep.name}`
    });

    await logExecution(execution, {
      action: "step_completed",
      status: "completed",
      step_id: currentStep._id,
      step_name: currentStep.name,
      message: `Step completed: ${currentStep.name}`
    });

    const { nextStepId, matchedRule } = await getNextStep(currentStep._id, execution.input, execution);

    if (!matchedRule) {
      execution.current_step = null;
      execution.status = "completed";
      execution.ended_at = new Date();
      await logExecution(execution, {
        action: "execution_completed",
        status: "completed",
        step_id: currentStep._id,
        step_name: currentStep.name,
        message: `Execution completed after ${currentStep.name}`
      });
      await execution.save();
      return hydrateExecution(execution._id);
    }

    if (!nextStepId) {
      execution.current_step = null;
      execution.status = "completed";
      execution.ended_at = new Date();
      await logExecution(execution, {
        action: "next_step_selected",
        status: "info",
        step_id: currentStep._id,
        step_name: currentStep.name,
        message: "Next step selected: END"
      });
      await logExecution(execution, {
        action: "execution_completed",
        status: "completed",
        step_id: currentStep._id,
        step_name: currentStep.name,
        message: `Execution completed after ${currentStep.name}`
      });
      await execution.save();
      return hydrateExecution(execution._id);
    }

    const nextStep = await Step.findById(nextStepId);
    if (!nextStep) {
      return failExecution(execution, "Selected next step does not exist.", {
        next_step_id: nextStepId
      });
    }

    execution.current_step = nextStepId;
    await logExecution(execution, {
      action: "next_step_selected",
      status: "info",
      step_id: currentStep._id,
      step_name: currentStep.name,
      next_step_id: nextStepId,
      message: `Next step selected: ${nextStep.name}`
    });
    await execution.save();
  }

  if (!execution.current_step && execution.status === "in_progress") {
    execution.status = "completed";
    execution.ended_at = new Date();
    await logExecution(execution, {
      action: "execution_completed",
      status: "completed",
      message: "Execution completed with no remaining steps."
    });
    await execution.save();
  }

  return hydrateExecution(execution._id);
}

async function cancelExecution(executionId) {
  const execution = await Execution.findById(executionId);
  if (!execution) {
    throw new Error("Execution not found");
  }

  if (execution.status === "completed") {
    throw new Error("Completed execution cannot be canceled");
  }

  execution.status = "canceled";
  execution.cancelled_at = new Date();
  execution.ended_at = new Date();
  await logExecution(execution, {
    action: "execution_canceled",
    status: "canceled",
    step_id: execution.current_step,
    message: "Execution canceled by user"
  });
  await execution.save();

  return hydrateExecution(executionId);
}

async function retryExecution(executionId, inputPatch = {}) {
  const execution = await Execution.findById(executionId);
  if (!execution) {
    throw new Error("Execution not found");
  }

  if (execution.status !== "failed") {
    throw new Error("Only failed executions can be retried");
  }

  if (!execution.current_step) {
    throw new Error("Failed step is not available for retry");
  }

  execution.retry_count += 1;
  execution.status = "in_progress";
  execution.failed_at = null;
  execution.ended_at = null;
  execution.input = {
    ...(execution.input || {}),
    ...(inputPatch || {})
  };

  await logExecution(execution, {
    action: "execution_retried",
    status: "in_progress",
    step_id: execution.current_step,
    message: `Execution retried from failed step (attempt ${execution.retry_count})`
  });
  await execution.save();

  return moveToNextStep(execution._id);
}

module.exports = {
  evaluateRules,
  getNextStep,
  startExecution,
  moveToNextStep,
  logExecution,
  cancelExecution,
  retryExecution
};
