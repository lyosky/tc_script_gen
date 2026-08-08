import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import dotenv from "dotenv";
import express, { type NextFunction, type Request, type Response } from "express";
import { projectsRouter } from "./routes/projects.js";
import { generationsRouter } from "./routes/generations.js";
import { knowledgeRouter } from "./routes/knowledge.js";
import { systemRouter } from "./routes/system.js";
import { getAdapter } from "./llm/index.js";

// 加载 <repo-root>/.env（在读取任何 process.env 之前）
const envPath = resolve(dirname(fileURLToPath(import.meta.url)), "../../.env");
dotenv.config({ path: envPath });

const PORT = Number(process.env.PORT ?? 3001);

const app = express();
app.disable("x-powered-by");

// 简单 CORS（支持 Vite dev server 跨域）
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Expose-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use(express.json({ limit: "1mb" }));

app.use("/api/v1/projects", projectsRouter);
app.use("/api/v1/generations", generationsRouter);
app.use("/api/v1/knowledge", knowledgeRouter);
app.use("/api/v1/system", systemRouter);

app.get("/api/v1", (_req, res) => {
  res.json({
    name: "TC ScriptGen API",
    version: "1.0.0",
    provider: getAdapter().provider.name,
    docs: "See openapi.yaml",
  });
});

app.use((_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[api] error:", err);
  res.status(500).json({ error: { code: "INTERNAL", message: err.message } });
});

app.listen(PORT, () => {
  console.log(`[tc-scriptgen] API listening on http://localhost:${PORT}/api/v1 (provider: ${getAdapter().provider.name})`);
});
