import { Router } from "express";
import { KNOWLEDGE_CHUNKS, searchKnowledge } from "../knowledge/index.js";

export const knowledgeRouter = Router();

knowledgeRouter.get("/search", (req, res) => {
  const q = String(req.query.q ?? "");
  if (!q.trim()) {
    res.status(400).json({ error: { code: "VALIDATION", message: "q is required" } });
    return;
  }
  const version = req.query.version ? String(req.query.version) : undefined;
  const type = req.query.type ? String(req.query.type) : undefined;
  const limit = Number(req.query.limit ?? 8);

  const results = searchKnowledge({ q, trinitycore_version: version, script_type: type, limit });
  res.json({
    query: q,
    results: results.map((r) => ({
      id: r.chunk_id,
      title: r.chunk.title,
      type: r.chunk.knowledge_type,
      version: r.chunk.version.trinitycore_version,
      source: r.chunk.source.path ?? r.chunk.source.repository ?? "",
      content: r.chunk.content,
      score: r.rerank_score,
      relevance: r.relevance,
      reason: r.reason,
    })),
  });
});

knowledgeRouter.get("/chunks", (_req, res) => {
  res.json({ items: KNOWLEDGE_CHUNKS, total: KNOWLEDGE_CHUNKS.length });
});
