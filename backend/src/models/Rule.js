const mongoose = require('mongoose');

const ruleSchema = new mongoose.Schema(
  {
    step_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Step',
      required: true,
      index: true
    },
    condition: {
      type: String,
      required: true
    },
    next_step_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Step',
      default: null
    },
    priority: {
      type: Number,
      required: true,
      default: 100,
      min: 1
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Rule', ruleSchema);
