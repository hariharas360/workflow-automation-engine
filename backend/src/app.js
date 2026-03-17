const express = require("express");
const cors = require("cors");

const workflowRoutes = require("./routes/workflowRoutes");
const ruleRoutes = require("./routes/ruleRoutes");
const executionRoutes = require("./routes/executionRoutes");

const app = express();

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:5174",
      "http://127.0.0.1:5174",
      "http://localhost:5175",
      "http://127.0.0.1:5175"
    ],
    credentials: true
  })
);
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use(workflowRoutes);
app.use(ruleRoutes);
app.use(executionRoutes);

module.exports = app;
