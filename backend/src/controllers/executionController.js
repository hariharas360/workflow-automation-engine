const {
  startWorkflowExecution,
  cancelExecution,
  getExecutionById,
  retryExecution
} = require('../services/workflowExecutionService');

async function startExecution(req, res) {
  try {
    const execution = await startWorkflowExecution(
      req.params.workflow_id,
      req.body.data || {},
      req.body.triggered_by || 'system'
    );
    res.status(201).json(execution);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
}

async function cancelWorkflowExecution(req, res) {
  try {
    const execution = await cancelExecution(req.params.id);
    res.json(execution);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
}

async function retryWorkflowExecution(req, res) {
  try {
    const execution = await retryExecution(req.params.id, req.body.data || {});
    res.json(execution);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
}

async function getExecution(req, res) {
  try {
    const execution = await getExecutionById(req.params.id);
    if (!execution) {
      return res.status(404).json({ message: 'Execution not found' });
    }

    return res.json(execution);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

module.exports = {
  startExecution,
  getExecution,
  cancelWorkflowExecution,
  retryWorkflowExecution
};
