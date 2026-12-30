import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const PORT = Number(process.env.E2E_PORT || "4173");
const OUT_DIR = path.resolve(process.cwd(), "out");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

function resolveFile(urlPath) {
  const clean = decodeURIComponent(urlPath.split("?")[0] || "/");
  const candidate = path.join(OUT_DIR, clean);
  if (!candidate.startsWith(OUT_DIR)) return null;

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }
  const indexFile = path.join(candidate, "index.html");
  if (fs.existsSync(indexFile) && fs.statSync(indexFile).isFile()) {
    return indexFile;
  }
  const htmlFile = `${candidate}.html`;
  if (fs.existsSync(htmlFile) && fs.statSync(htmlFile).isFile()) {
    return htmlFile;
  }
  return null;
}

const server = http.createServer((req, res) => {
  const target = resolveFile(req.url || "/");
  if (target) {
    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
    fs.createReadStream(target).pipe(res);
    return;
  }
  const notFound = path.join(OUT_DIR, "404", "index.html");
  const fallback = path.join(OUT_DIR, "404.html");
  const file = fs.existsSync(notFound) ? notFound : fs.existsSync(fallback) ? fallback : null;
  if (file) {
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    fs.createReadStream(file).pipe(res);
    return;
  }
  res.writeHead(404);
  res.end("Not Found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Static export server listening on http://127.0.0.1:${PORT}`);
});
