import { useState } from "react";
import Shell from "./components/Shell";
import WorkflowListPage from "./pages/WorkflowListPage";
import WorkflowEditorPage from "./pages/WorkflowEditorPage";
import RuleEditorPage from "./pages/RuleEditorPage";
import ExecutionMonitorPage from "./pages/ExecutionMonitorPage";
import AuditLogPage from "./pages/AuditLogPage";

const tabs = [
  { id: "workflows", label: "Workflow List" },
  { id: "editor", label: "Workflow Editor" },
  { id: "rules", label: "Rule Editor" },
  { id: "executions", label: "Execution Monitor" },
  { id: "audit", label: "Audit Log" }
];

export default function App() {
  const [activeTab, setActiveTab] = useState("workflows");
  const [selectedWorkflow, setSelectedWorkflow] = useState(null);
  const [selectedStep, setSelectedStep] = useState(null);

  return (
    <Shell
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      selectedWorkflow={selectedWorkflow}
      selectedStep={selectedStep}
    >
      {activeTab === "workflows" && (
        <WorkflowListPage
          onCreateWorkflow={() => {
            setSelectedWorkflow(null);
            setSelectedStep(null);
            setActiveTab("editor");
          }}
          onEditWorkflow={(workflow) => {
            setSelectedWorkflow(workflow);
            setSelectedStep(null);
            setActiveTab("editor");
          }}
          onManageRules={(workflow) => {
            setSelectedWorkflow(workflow);
            setSelectedStep(null);
            setActiveTab("rules");
          }}
          onExecuteWorkflow={(workflow) => {
            setSelectedWorkflow(workflow);
            setSelectedStep(null);
            setActiveTab("executions");
          }}
        />
      )}

      {activeTab === "editor" && (
        <WorkflowEditorPage
          selectedWorkflow={selectedWorkflow}
          onWorkflowSaved={setSelectedWorkflow}
          onStepSelected={setSelectedStep}
          onOpenRules={(step, workflow) => {
            setSelectedStep(step);
            setSelectedWorkflow(workflow);
            setActiveTab("rules");
          }}
        />
      )}

      {activeTab === "rules" && (
        <RuleEditorPage
          selectedWorkflow={selectedWorkflow}
          selectedStep={selectedStep}
          onBackToEditor={() => setActiveTab("editor")}
        />
      )}

      {activeTab === "executions" && <ExecutionMonitorPage selectedWorkflow={selectedWorkflow} />}

      {activeTab === "audit" && <AuditLogPage />}
    </Shell>
  );
}
