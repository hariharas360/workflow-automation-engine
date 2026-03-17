const connectDB = require('../config/db');
const Workflow = require('../models/Workflow');
const Step = require('../models/Step');
const Rule = require('../models/Rule');

async function seedExpenseApprovalWorkflow() {
  await connectDB();

  const workflowName = 'Expense Approval';
  const existingWorkflows = await Workflow.find({ name: workflowName }).select('_id');
  const existingWorkflowIds = existingWorkflows.map((workflow) => workflow._id);

  if (existingWorkflowIds.length) {
    const existingSteps = await Step.find({ workflow_id: { $in: existingWorkflowIds } }).select('_id');
    const existingStepIds = existingSteps.map((step) => step._id);

    if (existingStepIds.length) {
      await Rule.deleteMany({ step_id: { $in: existingStepIds } });
    }

    await Step.deleteMany({ workflow_id: { $in: existingWorkflowIds } });
    await Workflow.deleteMany({ _id: { $in: existingWorkflowIds } });
  }

  const workflow = await Workflow.create({
    name: workflowName,
    version: 1,
    is_active: true,
    input_schema: {
      amount: 'number',
      country: 'string',
      priority: 'string'
    }
  });

  const managerApproval = await Step.create({
    workflow_id: workflow._id,
    name: 'Manager Approval',
    step_type: 'approval',
    order: 1,
    metadata: {
      role: 'manager'
    }
  });

  const financeNotification = await Step.create({
    workflow_id: workflow._id,
    name: 'Finance Notification',
    step_type: 'notification',
    order: 2,
    metadata: {
      channel: 'email',
      recipient_group: 'finance'
    }
  });

  const ceoApproval = await Step.create({
    workflow_id: workflow._id,
    name: 'CEO Approval',
    step_type: 'approval',
    order: 3,
    metadata: {
      role: 'ceo'
    }
  });

  const taskRejection = await Step.create({
    workflow_id: workflow._id,
    name: 'Task Rejection',
    step_type: 'task',
    order: 4,
    metadata: {
      outcome: 'rejected'
    }
  });

  workflow.start_step_id = managerApproval._id;
  await workflow.save();

  await Rule.insertMany([
    {
      step_id: managerApproval._id,
      condition: "amount > 100 && country == 'US' && priority == 'High'",
      next_step_id: financeNotification._id,
      priority: 100
    },
    {
      step_id: managerApproval._id,
      condition: 'amount <= 100',
      next_step_id: ceoApproval._id,
      priority: 90
    },
    {
      step_id: managerApproval._id,
      condition: "priority == 'Low' && country != 'US'",
      next_step_id: taskRejection._id,
      priority: 80
    },
    {
      step_id: managerApproval._id,
      condition: 'true',
      next_step_id: taskRejection._id,
      priority: 0
    }
  ]);

  console.log('Expense Approval workflow created successfully');
  console.log(`Workflow ID: ${workflow._id}`);
  console.log(`Start Step ID: ${managerApproval._id}`);
}

seedExpenseApprovalWorkflow()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Failed to seed Expense Approval workflow:', error);
    process.exit(1);
  });
