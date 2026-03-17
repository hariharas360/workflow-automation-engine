const mongoose = require('mongoose');

const executionHistorySchema = new mongoose.Schema(
  {
    step_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Step',
      default: null
    },
    step_name: {
      type: String,
      default: ''
    },
    action: {
      type: String,
      required: true
    },
    status: {
      type: String,
      default: 'info'
    },
    rule_condition: String,
    next_step_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Step',
      default: null
    },
    message: {
      type: String,
      required: true
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const executionSchema = new mongoose.Schema(
  {
    workflow_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workflow',
      required: true,
      index: true
    },
    workflow_version: {
      type: Number,
      required: true,
      min: 1
    },
    current_step: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Step',
      default: null
    },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'failed', 'canceled'],
      required: true,
      default: 'pending'
    },
    input: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    history: {
      type: [executionHistorySchema],
      default: []
    },
    started_at: {
      type: Date,
      default: Date.now
    },
    ended_at: {
      type: Date,
      default: null
    },
    cancelled_at: {
      type: Date,
      default: null
    },
    failed_at: {
      type: Date,
      default: null
    },
    retry_count: {
      type: Number,
      default: 0,
      min: 0
    },
    triggered_by: {
      type: String,
      default: 'system',
      trim: true
    },
    max_iterations: {
      type: Number,
      default: 50,
      min: 1
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Execution', executionSchema);
