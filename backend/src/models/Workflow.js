const mongoose = require('mongoose');

const workflowSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    version: {
      type: Number,
      required: true,
      default: 1,
      min: 1
    },
    is_active: {
      type: Boolean,
      required: true,
      default: true
    },
    input_schema: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    start_step_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Step',
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Workflow', workflowSchema);
