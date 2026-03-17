const Workflow = require('../models/Workflow');
const Step = require('../models/Step');

async function createStep(req, res) {
  try {
    const workflow = await Workflow.findById(req.params.workflow_id);
    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    const step = await Step.create({
      ...req.body,
      workflow_id: req.params.workflow_id
    });

    if (!workflow.start_step_id) {
      workflow.start_step_id = step._id;
      await workflow.save();
    }

    return res.status(201).json(step);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

async function getStepsByWorkflow(req, res) {
  try {
    const workflow = await Workflow.findById(req.params.workflow_id);
    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    const steps = await Step.find({ workflow_id: req.params.workflow_id }).sort({ order: 1 });
    return res.json(steps);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

async function updateStep(req, res) {
  try {
    const step = await Step.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!step) {
      return res.status(404).json({ message: 'Step not found' });
    }

    return res.json(step);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

async function deleteStep(req, res) {
  try {
    const step = await Step.findByIdAndDelete(req.params.id);
    if (!step) {
      return res.status(404).json({ message: 'Step not found' });
    }

    return res.json({ message: 'Step deleted successfully' });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

module.exports = {
  createStep,
  getStepsByWorkflow,
  updateStep,
  deleteStep
};
