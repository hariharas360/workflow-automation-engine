const mongoose = require("mongoose");

function buildError(message) {
  return {
    error: "VALIDATION_ERROR",
    message
  };
}

function validateObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

function validateWorkflow(req, res, next) {
  const { name, version, is_active, input_schema, start_step_id } = req.body;

  if (req.method === "POST" || Object.prototype.hasOwnProperty.call(req.body, "name")) {
    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json(buildError("Workflow name is required"));
    }
  }

  if (Object.prototype.hasOwnProperty.call(req.body, "version")) {
    if (!Number.isInteger(Number(version)) || Number(version) < 1) {
      return res.status(400).json(buildError("Workflow version must be a positive integer"));
    }
  }

  if (Object.prototype.hasOwnProperty.call(req.body, "is_active") && typeof is_active !== "boolean") {
    return res.status(400).json(buildError("Workflow is_active must be a boolean"));
  }

  if (Object.prototype.hasOwnProperty.call(req.body, "input_schema")) {
    if (typeof input_schema !== "object" || input_schema === null || Array.isArray(input_schema)) {
      return res.status(400).json(buildError("Workflow input_schema must be an object"));
    }
  }

  if (Object.prototype.hasOwnProperty.call(req.body, "start_step_id")) {
    if (start_step_id !== null && start_step_id !== "" && !validateObjectId(start_step_id)) {
      return res.status(400).json(buildError("Workflow start_step_id must be a valid step id"));
    }
  }

  return next();
}

function validateStep(req, res, next) {
  const { name, step_type, order, metadata } = req.body;
  const allowedTypes = ["task", "approval", "notification"];

  if (req.method === "POST" || Object.prototype.hasOwnProperty.call(req.body, "name")) {
    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json(buildError("Step name is required"));
    }
  }

  if (req.method === "POST" || Object.prototype.hasOwnProperty.call(req.body, "step_type")) {
    if (!allowedTypes.includes(step_type)) {
      return res.status(400).json(buildError("Step type must be task, approval, or notification"));
    }
  }

  if (req.method === "POST" || Object.prototype.hasOwnProperty.call(req.body, "order")) {
    if (!Number.isInteger(Number(order)) || Number(order) < 1) {
      return res.status(400).json(buildError("Step order must be a positive integer"));
    }
  }

  if (Object.prototype.hasOwnProperty.call(req.body, "metadata")) {
    if (typeof metadata !== "object" || metadata === null || Array.isArray(metadata)) {
      return res.status(400).json(buildError("Step metadata must be an object"));
    }
  }

  return next();
}

function validateRule(req, res, next) {
  const { condition, next_step_id, priority } = req.body;

  if (req.method === "POST" || Object.prototype.hasOwnProperty.call(req.body, "condition")) {
    if (!condition || typeof condition !== "string" || !condition.trim()) {
      return res.status(400).json(buildError("Rule condition is required"));
    }
  }

  if (req.method === "POST" || Object.prototype.hasOwnProperty.call(req.body, "next_step_id")) {
    if (next_step_id !== null && next_step_id !== "" && typeof next_step_id !== "undefined" && !validateObjectId(next_step_id)) {
      return res.status(400).json(buildError("Rule next_step_id must be a valid step id or null"));
    }
  }

  if (req.method === "POST" || Object.prototype.hasOwnProperty.call(req.body, "priority")) {
    if (!Number.isInteger(Number(priority)) || Number(priority) < 1) {
      return res.status(400).json(buildError("Rule priority must be a positive integer"));
    }
  }

  return next();
}

function validateExecution(req, res, next) {
  const { workflow_id, input, triggered_by, max_iterations } = req.body;

  if (!workflow_id || !validateObjectId(workflow_id)) {
    return res.status(400).json(buildError("Execution workflow_id must be a valid workflow id"));
  }

  if (Object.prototype.hasOwnProperty.call(req.body, "input")) {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return res.status(400).json(buildError("Execution input must be an object"));
    }
  }

  if (Object.prototype.hasOwnProperty.call(req.body, "triggered_by")) {
    if (typeof triggered_by !== "string" || !triggered_by.trim()) {
      return res.status(400).json(buildError("Execution triggered_by must be a non-empty string"));
    }
  }

  if (Object.prototype.hasOwnProperty.call(req.body, "max_iterations")) {
    if (!Number.isInteger(Number(max_iterations)) || Number(max_iterations) < 1) {
      return res.status(400).json(buildError("Execution max_iterations must be a positive integer"));
    }
  }

  return next();
}

function validateRetryExecution(req, res, next) {
  const { input } = req.body;

  if (Object.prototype.hasOwnProperty.call(req.body, "input")) {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return res.status(400).json(buildError("Execution input must be an object"));
    }
  }

  return next();
}

module.exports = {
  buildError,
  validateWorkflow,
  validateStep,
  validateRule,
  validateExecution,
  validateRetryExecution
};
