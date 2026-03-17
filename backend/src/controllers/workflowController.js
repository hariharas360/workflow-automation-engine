const Workflow = require('../models/Workflow');

async function createWorkflow(req, res) {
  try {
    const workflow = await Workflow.create(req.body);
    return res.status(201).json(workflow);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

async function getWorkflows(_req, res) {
  try {
    const workflows = await Workflow.find().sort({ createdAt: -1 });
    return res.json(workflows);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

async function getWorkflowById(req, res) {
  try {
    const workflow = await Workflow.findById(req.params.id);
    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    return res.json(workflow);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

async function updateWorkflow(req, res) {
  try {
    const workflow = await Workflow.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    return res.json(workflow);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

async function deleteWorkflow(req, res) {
  try {
    const workflow = await Workflow.findByIdAndDelete(req.params.id);
    if (!workflow) {
      return res.status(404).json({ message: 'Workflow not found' });
    }

    return res.json({ message: 'Workflow deleted successfully' });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

module.exports = {
  createWorkflow,
  getWorkflows,
  getWorkflowById,
  updateWorkflow,
  deleteWorkflow
};
