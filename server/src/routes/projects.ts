import { Router } from "express";
import { store } from "../storage/store.js";

export const projectsRouter = Router();

projectsRouter.get("/", (req, res) => {
  const page = Number(req.query.page ?? 1);
  const pageSize = Math.min(Number(req.query.page_size ?? 20), 100);
  const all = store.listProjects();
  const start = (page - 1) * pageSize;
  res.json({ items: all.slice(start, start + pageSize), page, page_size: pageSize, total: all.length });
});

projectsRouter.post("/", (req, res) => {
  const { name, trinitycore_version, repository_url } = req.body ?? {};
  if (!name || !trinitycore_version) {
    res.status(400).json({ error: { code: "VALIDATION", message: "name and trinitycore_version are required" } });
    return;
  }
  const project = store.createProject({ name, trinitycore_version, repository_url });
  res.status(201).json(project);
});

projectsRouter.get("/:projectId", (req, res) => {
  const project = store.getProject(req.params.projectId);
  if (!project) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Project not found" } });
    return;
  }
  res.json(project);
});

projectsRouter.patch("/:projectId", (req, res) => {
  const { name, trinitycore_version, repository_url } = req.body ?? {};
  const project = store.updateProject(req.params.projectId, {
    ...(name !== undefined ? { name } : {}),
    ...(trinitycore_version !== undefined ? { trinitycore_version } : {}),
    ...(repository_url !== undefined ? { repository_url } : {}),
  });
  if (!project) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Project not found" } });
    return;
  }
  res.json(project);
});
