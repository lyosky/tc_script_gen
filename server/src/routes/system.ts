import { Router } from "express";
import { getAdapter } from "../llm/index.js";

export const systemRouter = Router();

const SUPPORTED_VERSIONS = [
  { version: "3.3.5", display_name: "Wrath of the Lich King (3.3.5a)", status: "supported" },
  { version: "master", display_name: "Master (retail-style)", status: "experimental" },
  { version: "custom", display_name: "Custom fork / branch", status: "experimental" },
];

systemRouter.get("/versions", (_req, res) => {
  res.json(SUPPORTED_VERSIONS);
});

systemRouter.get("/health", (_req, res) => {
  res.json({ status: "ok", provider: getAdapter().provider.name });
});
