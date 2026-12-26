import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const EXCLUDE_FILES = new Set(["index.html", "404.html"]);
const BLOCKED_PATHS = /^\/(?:node_modules(?:\/|$)|\.git(?:\/|$)|\.env|package(?:-lock)?\.json$|server\.js$|metadata\.json$)/i;

// List local HTML files so the hub works even if the GitHub API is rate-limited
app.get("/api/files", async (_req, res) => {
  try {
    const entries = await fs.readdir(__dirname, { withFileTypes: true });
    const files = entries
      .filter((entry) => entry.isFile() && /\.html?$/i.test(entry.name) && !EXCLUDE_FILES.has(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));
    res.json({ files });
  } catch (err) {
    res.status(500).json({ error: "Failed to list local HTML files" });
  }
});

// Prevent exposing server/config files from root static hosting
app.use((req, res, next) => {
  let decodedPath = req.path;
  try {
    decodedPath = decodeURIComponent(req.path);
  } catch {
    return res.status(400).send("Bad Request");
  }
  if (decodedPath.includes("..") || BLOCKED_PATHS.test(decodedPath) || /^\/\./.test(decodedPath)) {
    return res.status(404).send("Not Found");
  }
  next();
});

app.use(express.static(__dirname, { dotfiles: "ignore", index: ["index.html"] }));

app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
