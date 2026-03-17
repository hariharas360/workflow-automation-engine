const express = require("express");
const Rule = require("../models/Rule");
const Step = require("../models/Step");
const { buildError, validateRule } = require("../middleware/validation");

const router = express.Router();

router.get("/steps/:id/rules", async (req, res) => {
  try {
    const step = await Step.findById(req.params.id);
    if (!step) {
      return res.status(404).json({ message: "Step not found" });
    }

    const rules = await Rule.find({ step_id: req.params.id }).sort({ priority: 1, createdAt: 1 });
    return res.json(rules);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});

router.post("/steps/:id/rules", validateRule, async (req, res) => {
  try {
    const step = await Step.findById(req.params.id);
    if (!step) {
      return res.status(404).json({ message: "Step not found" });
    }

    const rule = await Rule.create({
      ...req.body,
      step_id: req.params.id
    });

    return res.status(201).json(rule);
  } catch (error) {
    return res.status(400).json(buildError(error.message));
  }
});

router.put("/rules/:id", validateRule, async (req, res) => {
  try {
    const rule = await Rule.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    if (!rule) {
      return res.status(404).json({ message: "Rule not found" });
    }

    return res.json(rule);
  } catch (error) {
    return res.status(400).json(buildError(error.message));
  }
});

router.delete("/rules/:id", async (req, res) => {
  try {
    const rule = await Rule.findByIdAndDelete(req.params.id);
    if (!rule) {
      return res.status(404).json({ message: "Rule not found" });
    }

    return res.json({ message: "Rule deleted" });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
});

module.exports = router;
