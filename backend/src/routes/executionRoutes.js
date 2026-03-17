const express = require("express");
const Execution = require("../models/Execution");
const {
  startExecution,
  cancelExecution,
  retryExecution
} = require("../services/workflowEngine");
const {
  buildError,
  validateExecution,
  validateRetryExecution
} = require("../middleware/validation");

const router = express.Router();

router.post("/executions/start", validateExecution, async (req, res) => {
  try {
    const execution = await startExecution(req.body);
    return res.status(201).json(execution);
  } catch (error) {
    return res.status(400).json(buildError(error.message));
  }
});

router.get("/executions", async (req, res) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const skip = (page - 1) * limit;

    const [executions, total] = await Promise.all([
      Execution.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("workflow_id")
        .populate("current_step")
        .populate("history.step_id")
        .populate("history.next_step_id"),
      Execution.countDocuments()
    ]);

    return res.json({
      items: executions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1)
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.get("/executions/:id", async (req, res) => {
  try {
    const execution = await Execution.findById(req.params.id)
      .populate("workflow_id")
      .populate("current_step")
      .populate("history.step_id")
      .populate("history.next_step_id");

    if (!execution) {
      return res.status(404).json({ message: "Execution not found" });
    }

    return res.json(execution);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});

router.post("/executions/:id/cancel", async (req, res) => {
  try {
    const execution = await cancelExecution(req.params.id);
    return res.json(execution);
  } catch (error) {
    return res.status(400).json(buildError(error.message));
  }
});

router.post("/executions/:id/retry", validateRetryExecution, async (req, res) => {
  try {
    const execution = await retryExecution(req.params.id, req.body.input || {});
    return res.json(execution);
  } catch (error) {
    return res.status(400).json(buildError(error.message));
  }
});

module.exports = router;
