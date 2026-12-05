import "dotenv/config";
import authRoutes from "./routes/auth.routes";
import express from "express";
import cors from "cors";
import prisma from "./lib/prisma";
import teamRoutes from "./routes/team.routes";
import projectRoutes from "./routes/project.routes";
import taskRoutes from "./routes/task.routes";

export const app = express();

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173,http://127.0.0.1:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header are server-to-server or local health checks.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by TeamFlow CORS policy."));
  },
}));
app.use(express.json({ limit: "1mb" }));
app.use("/api/teams", teamRoutes);
app.use("/api/auth", authRoutes);
app.use("/api", projectRoutes);
app.use("/api", taskRoutes);

app.get("/", (_req, res) => {
  res.json({ message: "TeamFlow API is running" });
});

app.get("/api/health", (_req, res) => {
  res.status(200).json({ status: "ok", service: "teamflow-api" });
});

app.get("/api/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Database health check failed:", error);
    return res.status(503).json({
      status: "error",
      database: "disconnected",
      message: "Database connection is unavailable.",
    });
  }
});

// Do not expose a global user directory. User data is returned only through
// authenticated, team-scoped membership and account endpoints.

app.use((_req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled API error:", error);
  if (res.headersSent) return;
  res.status(500).json({ message: "Internal server error" });
});

export { prisma };
