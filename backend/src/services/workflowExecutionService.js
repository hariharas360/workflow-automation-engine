const Workflow = require('../models/Workflow');
const Step = require('../models/Step');
const Rule = require('../models/Rule');
const Execution = require('../models/Execution');
const {
  evaluateRuleCondition,
  sortRulesByPriority
} = require('./ruleEvaluationService');

async function appendLog(execution, message, status = 'info', stepId = null) {
  execution.logs.push({
    step_id: stepId,
    message,
    status,
    timestamp: new Date()
  });
}

async function getSelectedNextStep(stepId, data, execution) {
  const rules = await Rule.find({ step_id: stepId }).lean();
  const sortedRules = sortRulesByPriority(rules);

  for (const rule of sortedRules) {
    const matched = evaluateRuleCondition(rule.condition, data);
    await appendLog(
      execution,
      `Rule evaluated for step ${stepId}: "${rule.condition}" => ${matched}`,
      matched ? 'matched' : 'not_matched',
      stepId
    );

    if (matched) {
      await appendLog(
        execution,
        `Selected next step: ${rule.next_step_id}`,
        'info',
        stepId
      );
      return rule.next_step_id;
    }
  }

  await appendLog(execution, 'Selected next step: null', 'info', stepId);
  return null;
}

async function createExecution(workflowId, data = {}, triggeredBy = 'system') {
  const workflow = await Workflow.findById(workflowId);
  if (!workflow) {
    throw new Error('Workflow not found');
  }

  if (!workflow.start_step_id) {
    throw new Error('Workflow start_step_id is not configured');
  }

  const startStep = await Step.findById(workflow.start_step_id);
  if (!startStep) {
    throw new Error('Workflow start step not found');
  }

  const execution = await Execution.create({
    workflow_id: workflow._id,
    workflow_version: workflow.version,
    status: 'running',
    data,
    current_step_id: startStep._id,
    retries: 0,
    triggered_by: triggeredBy,
    logs: [
      {
        step_id: startStep._id,
        message: `Workflow started at step "${startStep.name}"`,
        status: 'info',
        timestamp: new Date()
      }
    ]
  });

  return execution;
}

async function executeWorkflow(executionId, dataUpdate = {}) {
  const execution = await Execution.findById(executionId);
  if (!execution) {
    throw new Error('Execution not found');
  }

  if (execution.status === 'cancelled') {
    throw new Error('Execution is cancelled');
  }

  if (execution.status === 'completed') {
    return execution;
  }

  execution.status = 'running';

  execution.data = {
    ...execution.data,
    ...dataUpdate
  };

  try {
    while (execution.current_step_id) {
      const step = await Step.findById(execution.current_step_id);
      if (!step) {
        throw new Error('Current step not found');
      }

      const startedAt = new Date();
      await appendLog(
        execution,
        `Step "${step.name}" started at ${startedAt.toISOString()}`,
        'started',
        step._id
      );

      const completedAt = new Date();
      await appendLog(
        execution,
        `Step "${step.name}" completed at ${completedAt.toISOString()}`,
        'completed',
        step._id
      );

      const nextStepId = await getSelectedNextStep(step._id, execution.data, execution);
      execution.current_step_id = nextStepId;

      if (nextStepId) {
        const nextStep = await Step.findById(nextStepId).select('name');
        await appendLog(
          execution,
          `Moving to next step "${nextStep ? nextStep.name : nextStepId}"`,
          'info',
          nextStepId
        );
      } else {
        execution.status = 'completed';
        await appendLog(
          execution,
          'Workflow execution completed',
          'completed',
          step._id
        );
      }
    }
  } catch (error) {
    execution.status = 'failed';
    execution.retries += 1;
    await appendLog(
      execution,
      `Execution failed: ${error.message}`,
      'failed',
      execution.current_step_id
    );
    await execution.save();
    throw error;
  }

  await execution.save();
  return execution;
}

async function startWorkflowExecution(workflowId, data = {}, triggeredBy = 'system') {
  const execution = await createExecution(workflowId, data, triggeredBy);
  return executeWorkflow(execution._id);
}

async function getExecutionById(executionId) {
  return Execution.findById(executionId)
    .populate('workflow_id')
    .populate('current_step_id')
    .populate('logs.step_id');
}

async function cancelExecution(executionId) {
  const execution = await Execution.findById(executionId);
  if (!execution) {
    throw new Error('Execution not found');
  }

  if (execution.status === 'completed') {
    throw new Error('Completed execution cannot be cancelled');
  }

  execution.status = 'cancelled';
  await appendLog(execution, 'Execution cancelled', 'cancelled', execution.current_step_id);
  await execution.save();
  return execution;
}

async function retryExecution(executionId, dataUpdate = {}) {
  const execution = await Execution.findById(executionId);
  if (!execution) {
    throw new Error('Execution not found');
  }

  if (execution.status !== 'failed') {
    throw new Error('Only failed executions can be retried');
  }

  await appendLog(execution, 'Retrying failed execution', 'retry', execution.current_step_id);
  await execution.save();

  return executeWorkflow(executionId, dataUpdate);
}

module.exports = {
  createExecution,
  executeWorkflow,
  startWorkflowExecution,
  getExecutionById,
  cancelExecution,
  retryExecution
};
