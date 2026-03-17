# Workflow Automation Engine

**[🎥 Watch the Demo Video](https://drive.google.com/file/d/1ew53YKtrx5B8VYuhTnitdymsn_wfzVdG/view?usp=drive_link)**

Workflow Automation Engine is a MERN-style full stack project for designing workflows, attaching conditional routing rules, executing workflow runs, and auditing every step of execution.

This project was built for the **Halleyx Full Stack Engineer - Challenge I - 2026**.

## What It Does

The system allows a user to:

- create workflows
- add ordered steps to a workflow
- define rules that decide the next step at runtime
- execute a workflow with input data
- monitor execution progress and logs
- review execution history in an audit-style view

Supported step types:

- `task`
- `approval`
- `notification`

Supported rule behavior:

- dynamic condition evaluation with `expr-eval`
- first matching rule wins
- `DEFAULT` fallback rule support
- explicit end-of-workflow rules with `next_step_id = null`
- loop protection with a max-iteration limit

## Tech Stack

### Frontend

- React
- Vite
- Axios
- Tailwind CSS

### Backend

- Node.js
- Express
- MongoDB with Mongoose
- `expr-eval` for safe rule parsing

## Project Structure

```text
backend/
  src/
    app.js
    server.js
    config/
      db.js
    middleware/
      validation.js
    models/
      Workflow.js
      Step.js
      Rule.js
      Execution.js
    routes/
      workflowRoutes.js
      ruleRoutes.js
      executionRoutes.js
    services/
      workflowEngine.js
    seeds/
      seedExpenseApprovalWorkflow.js

client/
  src/
    api/
      client.js
      workflows.js
      executions.js
    components/
      Shell.jsx
      EmptyState.jsx
      SectionHeader.jsx
      FeedbackBanner.jsx
    pages/
      WorkflowListPage.jsx
      WorkflowEditorPage.jsx
      RuleEditorPage.jsx
      ExecutionMonitorPage.jsx
      AuditLogPage.jsx
    App.jsx
    main.jsx
    styles.css
```

## Core Concepts

### Workflow

A workflow is the container for the process definition.

Main fields:

- `name`
- `version`
- `is_active`
- `input_schema`
- `start_step_id`

### Step

A step is a single workflow unit.

Main fields:

- `workflow_id`
- `name`
- `step_type`
- `order`
- `metadata`

### Rule

A rule decides the next step based on execution input.

Main fields:

- `step_id`
- `condition`
- `next_step_id`
- `priority`

Priority behavior:

- lower number = higher priority
- first matching rule wins
- `DEFAULT` acts as fallback

### Execution

An execution is created every time a workflow runs.

Main fields:

- `workflow_id`
- `workflow_version`
- `current_step`
- `status`
- `input`
- `history`
- `triggered_by`
- `started_at`
- `ended_at`
- `retry_count`

## Implemented Features

### Backend

- workflow CRUD
- step CRUD
- rule CRUD
- workflow execution start
- execution fetch by id
- execution listing with pagination
- execution cancel
- execution retry from failed step
- structured validation errors
- aggregated workflow detail response with steps and rules
- workflow version cloning on update

### Rule Engine

- comparison operators:
  - `==`
  - `!=`
  - `<`
  - `>`
  - `<=`
  - `>=`
- logical operators:
  - `&&`
  - `||`
- string helper functions:
  - `contains(field, "value")`
  - `startsWith(field, "prefix")`
  - `endsWith(field, "suffix")`
- fallback rule:
  - `DEFAULT`
- loop protection:
  - `max_iterations`

### Frontend

- SaaS-style dashboard shell
- workflow list with search and pagination
- workflow editor with step management
- rule editor with rule ordering controls
- execution monitor with timeline/history
- audit log page
- loading states
- empty states
- error banners

## API Summary

### Workflows

- `POST /workflows`
- `GET /workflows?page=1&limit=10&search=expense`
- `GET /workflows/:id`
- `PUT /workflows/:id`
- `DELETE /workflows/:id`

### Steps

- `POST /workflows/:id/steps`
- `GET /workflows/:id/steps`
- `PUT /steps/:id`
- `DELETE /steps/:id`

### Rules

- `POST /steps/:id/rules`
- `GET /steps/:id/rules`
- `PUT /rules/:id`
- `DELETE /rules/:id`

### Executions

- `POST /workflows/:workflow_id/execute`
- `GET /executions?page=1&limit=20`
- `GET /executions/:id`
- `POST /executions/:id/cancel`
- `POST /executions/:id/retry`

## Validation Error Format

The backend returns structured validation errors in this format:

```json
{
  "error": "VALIDATION_ERROR",
  "message": "Workflow name is required"
}
```

## Workflow Engine Design

The execution engine lives in `backend/src/services/workflowEngine.js`.

High-level flow:

1. A workflow execution starts from `start_step_id`.
2. The current step is logged as started and completed.
3. Rules attached to that step are loaded and sorted by ascending priority.
4. Conditions are evaluated against runtime input.
5. The first matching rule decides the next step.
6. If `next_step_id` is `null`, the workflow ends.
7. Every decision is appended to execution history.
8. Retry resumes from the failed step.
9. A max-iteration safeguard prevents infinite loops.

## Sample Workflow

Included seed:

- `Expense Approval`

Suggested logical flow:

1. `Manager Approval`
2. `Finance Notification`
3. `CEO Approval`
4. `Task Rejection`

Example manager approval rules:

```text
1  amount > 100 && country == 'US' && priority == 'High' -> Finance Notification
2  amount <= 100 -> CEO Approval
3  priority == 'Low' && country != 'US' -> Task Rejection
4  DEFAULT -> Task Rejection
```

## Example Execution Input

```json
{
  "amount": 250,
  "country": "US",
  "priority": "High"
}
```

## Example Execution Log Flow

```text
execution_started -> Execution started at Manager Approval
step_started -> Step started: Manager Approval
step_completed -> Step completed: Manager Approval
rule_evaluation -> Rule amount > 100 && country == 'US' && priority == 'High' => true
next_step_selected -> Next step selected: Finance Notification
step_started -> Step started: Finance Notification
step_completed -> Step completed: Finance Notification
execution_completed -> Execution completed after Finance Notification
```

## Project Guide / How to Use

### 1. Workflows

- Navigate to the **Workflows** list in the Dashboard.
- You can create a new workflow by clicking **New Workflow**.
- Each workflow has an "Input Schema" (a list of fields expected at execution time) and starts at a "Start Step".

### 2. Steps

- Click on a workflow to open the **Workflow Editor**.
- Add steps (e.g., `task`, `approval`, `notification`) and order them.
- The execution engine relies on rules, but visualizing steps in a sequence is helpful.

### 3. Rules

- On each step, click the **Rules** button to manage branching.
- The workflow engine evaluates rules in priority order (`1` is highest).
- Add conditions like `amount > 100`.
- The first rule that evaluates to `true` determines the next step.
- Include a `DEFAULT` rule to act as a fallback.
- If a rule routes to `null` (No Next Step), the workflow ends.

### 4. Execution

- Go back to the **Workflows** list and click **Execute** on a workflow.
- Provide the input data as JSON (e.g., `{"amount": 250, "country": "US"}`).
- The system will run the workflow state machine, evaluating rules at each step.

### 5. Monitoring & Audit

- Go to the **Executions** tab to see running or completed workflows.
- View the detailed execution timeline to see exactly which step ran, how rules evaluated the input, and what step was chosen next.
- The **Audit Log** provides a high-level summary of historical runs.

## Setup

### Prerequisites

- Node.js 18+
- npm
- MongoDB Atlas or local MongoDB
  - **Important:** If using MongoDB Atlas, make sure to whitelist your current IP address in the Network Access configuration. Connection errors often indicate an IP restriction.

### Environment

Create `backend/.env` with values similar to:

```env
PORT=3000
MONGODB_URI=your_mongodb_connection_string
```

The frontend API client points to:

```js
http://localhost:3000
```

If you change the backend port, update `client/src/api/client.js`.

## Install

From the project root:

```bash
npm install
cd client
npm install
cd ..
cd backend
npm install
cd ..
```

## Run

### Backend

From the root:

```bash
npm run dev
```

Or directly from `backend/`:

```bash
npm run dev
```

### Frontend

From the root:

```bash
npm run client:dev
```

Or directly from `client/`:

```bash
npm run dev
```

### Production Build Check

```bash
npm run client:build
```

## Seed Sample Data

From `backend/`:

```bash
npm run seed:expense-approval
```

## UI Pages

### Workflow List

- view workflow cards
- search workflows
- page through results
- open editor
- open rules
- execute workflow

### Workflow Editor

- create and update workflows
- edit input schema
- set start step
- add, edit, delete, reorder steps

### Rule Editor

- create and edit rules
- set condition
- set next step
- use end-of-workflow rules
- reorder priorities

### Execution Monitor

- start workflow execution
- inspect execution details
- cancel in-progress executions
- retry failed executions

### Audit Log

- view execution summaries
- inspect detailed logs for compliance/troubleshooting

## Submission Notes

This project covers the major challenge requirements:

- workflow design
- step management
- rule-based routing
- execution engine
- execution logs
- monitoring UI
- audit-style history

Remaining non-code submission items:

- [x] record a 3 to 5 minute demo video
- publish the repository link
- optionally expand screenshots in this README

## Suggested Demo Flow

Use this order for the challenge demo:

1. Open Workflow List
2. Create or edit `Expense Approval`
3. Show steps in Workflow Editor
4. Show branching rules in Rule Editor
5. Start an execution with sample input
6. Open Execution Monitor and inspect routing
7. Open Audit Log and review final execution history

## Known Simplifications

- step types are modeled distinctly, but runtime behavior is still mostly auto-progressed
- rule reordering is implemented with move controls, not drag-and-drop
- README does not include screenshots yet

## License

This repository is for technical evaluation/demo purposes.
