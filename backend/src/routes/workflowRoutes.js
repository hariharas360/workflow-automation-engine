const express = require("express");
const Workflow = require("../models/Workflow");
const Step = require("../models/Step");
const Rule = require("../models/Rule");
const {
  buildError,
  validateExecution,
  validateStep,
  validateWorkflow
} = require("../middleware/validation");
const { startExecution } = require("../services/workflowEngine");

const router = express.Router();

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function findWorkflowByExactName(name) {
  return Workflow.findOne({
    name: {
      $regex: `^${escapeRegex(String(name).trim())}$`,
      $options: "i"
    }
  });
}

async function getWorkflowWithDetails(workflowId) {
  const workflow = await Workflow.findById(workflowId).lean();
  if (!workflow) {
    return null;
  }

  const steps = await Step.find({ workflow_id: workflowId }).sort({ order: 1, createdAt: 1 }).lean();
  const rules = await Rule.find({ step_id: { $in: steps.map((step) => step._id) } })
    .sort({ priority: 1, createdAt: 1 })
    .lean();

  const rulesByStepId = new Map();
  for (const rule of rules) {
    const key = String(rule.step_id);
    if (!rulesByStepId.has(key)) {
      rulesByStepId.set(key, []);
    }
    rulesByStepId.get(key).push(rule);
  }

  return {
    ...workflow,
    steps: steps.map((step) => ({
      ...step,
      rules: rulesByStepId.get(String(step._id)) || []
    }))
  };
}

async function cloneWorkflowVersion(existingWorkflow, updates) {
  const existingSteps = await Step.find({ workflow_id: existingWorkflow._id }).sort({ order: 1, createdAt: 1 }).lean();
  const existingStepIds = existingSteps.map((step) => step._id);
  const existingRules = await Rule.find({ step_id: { $in: existingStepIds } }).lean();

  const nextWorkflow = await Workflow.create({
    name: Object.prototype.hasOwnProperty.call(updates, "name") ? updates.name : existingWorkflow.name,
    version: existingWorkflow.version + 1,
    is_active: Object.prototype.hasOwnProperty.call(updates, "is_active") ? updates.is_active : existingWorkflow.is_active,
    input_schema: Object.prototype.hasOwnProperty.call(updates, "input_schema")
      ? updates.input_schema
      : existingWorkflow.input_schema,
    start_step_id: null
  });

  existingWorkflow.is_active = false;
  await existingWorkflow.save();

  const stepIdMap = new Map();

  for (const step of existingSteps) {
    const clonedStep = await Step.create({
      workflow_id: nextWorkflow._id,
      name: step.name,
      step_type: step.step_type,
      order: step.order,
      metadata: step.metadata || {}
    });
    stepIdMap.set(String(step._id), clonedStep._id);
  }

  for (const rule of existingRules) {
    await Rule.create({
      step_id: stepIdMap.get(String(rule.step_id)),
      condition: rule.condition,
      next_step_id: rule.next_step_id ? stepIdMap.get(String(rule.next_step_id)) || null : null,
      priority: rule.priority
    });
  }

  if (updates.start_step_id) {
    nextWorkflow.start_step_id = stepIdMap.get(String(updates.start_step_id)) || null;
  } else if (Object.prototype.hasOwnProperty.call(updates, "start_step_id")) {
    nextWorkflow.start_step_id = null;
  } else if (existingWorkflow.start_step_id) {
    nextWorkflow.start_step_id = stepIdMap.get(String(existingWorkflow.start_step_id)) || null;
  }

  await nextWorkflow.save();

  return getWorkflowWithDetails(nextWorkflow._id);
}

function attachWorkflowIdFromParams(req, _res, next) {
  req.body.workflow_id = req.params.workflow_id;
  next();
}

router.get("/workflows", async (req, res) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
    const skip = (page - 1) * limit;
    const search = String(req.query.search || "").trim();
    const filters = search
      ? {
          name: {
            $regex: search,
            $options: "i"
          }
        }
      : {};

    const [workflows, total] = await Promise.all([
      Workflow.find(filters).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
      Workflow.countDocuments(filters)
    ]);

    const stepCounts = await Step.aggregate([
      {
        $match: {
          workflow_id: {
            $in: workflows.map((workflow) => workflow._id)
          }
        }
      },
      {
        $group: {
          _id: "$workflow_id",
          count: { $sum: 1 }
        }
      }
    ]);

    const stepCountMap = new Map(stepCounts.map((entry) => [String(entry._id), entry.count]));

    return res.json({
      items: workflows.map((workflow) => ({
        ...workflow,
        step_count: stepCountMap.get(String(workflow._id)) || 0
      })),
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

router.post("/workflows", validateWorkflow, async (req, res) => {
  try {
    const existingWorkflow = await findWorkflowByExactName(req.body.name);
    if (existingWorkflow) {
      return res.status(400).json(buildError("A workflow with this name already exists"));
    }

    const workflow = await Workflow.create({
      ...req.body,
      version: req.body.version || 1
    });
    return res.status(201).json(workflow);
  } catch (error) {
    return res.status(400).json(buildError(error.message));
  }
});

router.get("/workflows/:id", async (req, res) => {
  try {
    const workflow = await getWorkflowWithDetails(req.params.id);
    if (!workflow) {
      return res.status(404).json({ message: "Workflow not found" });
    }

    return res.json(workflow);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});

router.put("/workflows/:id", validateWorkflow, async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id);
    if (!workflow) {
      return res.status(404).json({ message: "Workflow not found" });
    }

    const nextName = Object.prototype.hasOwnProperty.call(req.body, "name")
      ? String(req.body.name).trim()
      : workflow.name;

    if (nextName.toLowerCase() !== String(workflow.name).trim().toLowerCase()) {
      const conflictingWorkflow = await findWorkflowByExactName(nextName);
      if (conflictingWorkflow) {
        return res.status(400).json(buildError("A workflow with this name already exists"));
      }
    }

    const nextVersion = await cloneWorkflowVersion(workflow, req.body);
    return res.json(nextVersion);
  } catch (error) {
    return res.status(400).json(buildError(error.message));
  }
});

router.delete("/workflows/:id", async (req, res) => {
  try {
    const workflow = await Workflow.findByIdAndDelete(req.params.id);
    if (!workflow) {
      return res.status(404).json({ message: "Workflow not found" });
    }

    const steps = await Step.find({ workflow_id: req.params.id }).select("_id");
    const stepIds = steps.map((step) => step._id);
    if (stepIds.length) {
      await Rule.deleteMany({
        $or: [{ step_id: { $in: stepIds } }, { next_step_id: { $in: stepIds } }]
      });
    }
    await Step.deleteMany({ workflow_id: req.params.id });

    return res.json({ message: "Workflow deleted" });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});

router.get("/workflows/:id/steps", async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id);
    if (!workflow) {
      return res.status(404).json({ message: "Workflow not found" });
    }

    const steps = await Step.find({ workflow_id: req.params.id }).sort({ order: 1, createdAt: 1 });
    return res.json(steps);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});

router.post("/workflows/:id/steps", validateStep, async (req, res) => {
  try {
    const workflow = await Workflow.findById(req.params.id);
    if (!workflow) {
      return res.status(404).json({ message: "Workflow not found" });
    }

    const step = await Step.create({
      ...req.body,
      workflow_id: req.params.id
    });

    if (!workflow.start_step_id) {
      workflow.start_step_id = step._id;
      await workflow.save();
    }

    return res.status(201).json(step);
  } catch (error) {
    return res.status(400).json(buildError(error.message));
  }
});

router.put("/steps/:id", validateStep, async (req, res) => {
  try {
    const step = await Step.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!step) {
      return res.status(404).json({ message: "Step not found" });
    }

    return res.json(step);
  } catch (error) {
    return res.status(400).json(buildError(error.message));
  }
});

router.delete("/steps/:id", async (req, res) => {
  try {
    const step = await Step.findByIdAndDelete(req.params.id);
    if (!step) {
      return res.status(404).json({ message: "Step not found" });
    }

    await Rule.deleteMany({
      $or: [{ step_id: step._id }, { next_step_id: step._id }]
    });

    const workflow = await Workflow.findById(step.workflow_id);
    if (workflow && String(workflow.start_step_id || "") === String(step._id)) {
      const nextStep = await Step.findOne({ workflow_id: step.workflow_id }).sort({ order: 1, createdAt: 1 });
      workflow.start_step_id = nextStep ? nextStep._id : null;
      await workflow.save();
    }

    return res.json({ message: "Step deleted" });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});

router.post("/workflows/:workflow_id/execute", attachWorkflowIdFromParams, validateExecution, async (req, res) => {
  try {
    const execution = await startExecution(req.body);
    return res.status(201).json(execution);
  } catch (error) {
    return res.status(400).json(buildError(error.message));
  }
});

module.exports = router;
