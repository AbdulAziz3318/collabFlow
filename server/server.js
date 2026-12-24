require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const projectRoutes = require("./routes/projectRoutes");
const taskRoutes = require("./routes/taskRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const teamRoutes = require("./routes/teamRoutes");
const userRoutes = require("./routes/userRoutes");
const assistantRoutes =
  require("./routes/assistantRoutes");
const profileRoutes =
  require("./routes/profileRoutes");
const catalogRoutes =
  require("./routes/catalogRoutes");

const app = express();

app.use(cors());

app.use(express.json());

app.get("/", (req, res) => {
  res.send("CollabFlow API is running");
});

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/team", teamRoutes);
app.use("/api/users", userRoutes);
app.use(
  "/api/assistant",
  assistantRoutes
);
app.use("/api/profile", profileRoutes);
app.use("/api/catalog", catalogRoutes);
const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  await connectDB();

  app.listen(PORT, () => {
    console.log(
      `✅ Server running on http://localhost:${PORT}`
    );
  });
}

startServer().catch((error) => {
  console.error("❌ Server startup failed:", error.message);
  process.exitCode = 1;
});
