import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { runEngineeringAnalysis, type ThinkingMode } from "./server/gemini.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === "production";

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "64kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/analyze", async (req, res) => {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      res.status(400).json({ error: "Invalid request payload." });
      return;
    }

    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (prompt.length < 4) {
      res
        .status(400)
        .json({ error: "Please enter a question of at least 4 characters." });
      return;
    }
    if (prompt.length > 12000) {
      res
        .status(400)
        .json({ error: "Query exceeds the 12,000-character limit." });
      return;
    }

    const mode: ThinkingMode = body.mode === "quick" ? "quick" : "deep";
    const contextTitle =
      typeof body.contextTitle === "string"
        ? body.contextTitle.slice(0, 240)
        : undefined;
    const contextDetails =
      typeof body.contextDetails === "string"
        ? body.contextDetails.slice(0, 8000)
        : undefined;

    try {
      const result = await runEngineeringAnalysis({
        prompt,
        mode,
        contextTitle,
        contextDetails,
      });
      res.json(result);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to run analysis.";
      const lower = message.toLowerCase();

      if (
        lower.includes("permission_denied") ||
        lower.includes("api_key_invalid") ||
        lower.includes("api key")
      ) {
        res.status(403).json({
          error:
            "Gemini API authorization failed. Check your key in Settings > Secrets.",
        });
        return;
      }

      if (lower.includes("resource_exhausted") || lower.includes("429")) {
        res.status(429).json({
          error:
            "Gemini API quota or rate limit exceeded. Wait a moment or review your billing tier in Settings > Secrets.",
        });
        return;
      }

      console.error("[api/analyze] failed:", message);
      res.status(500).json({ error: message });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
