const Step = require('../models/Step');
const Rule = require('../models/Rule');

async function createRule(req, res) {
  try {
    const step = await Step.findById(req.params.step_id);
    if (!step) {
      return res.status(404).json({ message: 'Step not found' });
    }

    const rule = await Rule.create({
      ...req.body,
      step_id: req.params.step_id
    });

    return res.status(201).json(rule);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

async function getRulesByStep(req, res) {
  try {
    const step = await Step.findById(req.params.step_id);
    if (!step) {
      return res.status(404).json({ message: 'Step not found' });
    }

    const rules = await Rule.find({ step_id: req.params.step_id }).sort({ priority: -1, createdAt: 1 });
    return res.json(rules);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

async function updateRule(req, res) {
  try {
    const rule = await Rule.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!rule) {
      return res.status(404).json({ message: 'Rule not found' });
    }

    return res.json(rule);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

async function deleteRule(req, res) {
  try {
    const rule = await Rule.findByIdAndDelete(req.params.id);
    if (!rule) {
      return res.status(404).json({ message: 'Rule not found' });
    }

    return res.json({ message: 'Rule deleted successfully' });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

module.exports = {
  createRule,
  getRulesByStep,
  updateRule,
  deleteRule
};
