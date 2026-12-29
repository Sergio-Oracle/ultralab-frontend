// Serveur HTTPS statique minimal pour tester la build sur un VPS (la caméra exige HTTPS).
// Usage : CERT=/chemin/cert.pem KEY=/chemin/key.pem ROOT=out PORT=8443 node scripts/serve-static.mjs
// Ne sert que le contenu de ROOT, en lecture seule, sans liste de dossiers.
import { createServer } from "node:https";
import { request as httpRequest } from "node:http";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { gzipSync } from "node:zlib";

const ROOT = resolve(process.env.ROOT ?? "out");
const PORT = Number(process.env.PORT ?? 8443);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".wasm": "application/wasm", ".task": "application/octet-stream",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".ico": "image/x-icon", ".map": "application/json",
};
const COMPRESSIBLE = new Set([".html", ".js", ".mjs", ".css", ".json", ".wasm", ".task", ".svg", ".map"]);

/** Charge tout en mémoire au démarrage (la build fait quelques dizaines de Mo) : aucune lecture disque par requête. */
const files = new Map();
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    const ext = extname(p);
    const raw = readFileSync(p);
    files.set("/" + p.slice(ROOT.length + 1).split(sep).join("/"), {
      type: TYPES[ext] ?? "application/octet-stream",
      raw,
      gz: COMPRESSIBLE.has(ext) ? gzipSync(raw, { level: 9 }) : null,
    });
  }
})(ROOT);

const HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
  "X-Frame-Options": "DENY",
};

// Comptes : /api/auth/* est transmis au service d'authentification (même origine : le cookie de session reste simple).
const GATEWAY_PORT = Number(process.env.GATEWAY_PORT ?? 8090);
function proxyAuth(req, res) {
  const headers = { "content-type": req.headers["content-type"] ?? "", "content-length": req.headers["content-length"] ?? "0", cookie: req.headers.cookie ?? "", "x-forwarded-for": req.socket.remoteAddress ?? "" };
  // Comptes : 4 Ko ; classes, devoirs et rendus (cahier de mesures, journal) : 256 Ko
  const limit = /^\/api\/(classes|assignments|submissions)/.test(req.url ?? "") ? 262144 : req.url?.startsWith("/lti/") ? 65536 : 4096;
  if (Number(headers["content-length"]) > limit) { res.writeHead(413, HEADERS).end(); return; }
  const up = httpRequest({ host: "127.0.0.1", port: GATEWAY_PORT, path: req.url, method: req.method, headers }, (r) => {
    const out = { ...HEADERS, "Content-Type": r.headers["content-type"] ?? "application/json", "Cache-Control": "no-store", "X-Accel-Buffering": "no" };
    if (r.headers["set-cookie"]) out["Set-Cookie"] = r.headers["set-cookie"];
    // LTI : redirections vers l'application et pages HTML de la passerelle (avec leur politique de sécurité)
    if (r.headers.location) out.Location = r.headers.location;
    if (r.headers["content-security-policy"]) out["Content-Security-Policy"] = r.headers["content-security-policy"];
    res.writeHead(r.statusCode ?? 502, out);
    r.pipe(res);
  });
  up.on("error", () => { res.writeHead(503, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...HEADERS }).end(JSON.stringify({ error: "Service de comptes indisponible" })); });
  // Flux continus (salle de TP) : si le navigateur part, on coupe aussi la connexion vers la passerelle.
  res.on("close", () => { if (!up.destroyed) up.destroy(); });
  req.pipe(up);
}

createServer({ cert: readFileSync(process.env.CERT), key: readFileSync(process.env.KEY) }, (req, res) => {
  if (/^\/api\/(auth|classes|assignments|submissions|rooms)(\/|$|\?)/.test(req.url ?? "") || req.url?.startsWith("/lti/")) { proxyAuth(req, res); return; }
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD", ...HEADERS }).end();
    return;
  }
  let path;
  try { path = decodeURIComponent(new URL(req.url, "https://x").pathname); } catch { path = "/"; }
  if (path.endsWith("/")) path += "index.html";
  // Export Next.js : /lab est servi par lab.html
  const f = files.get(path) ?? files.get(path + ".html");
  if (!f) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...HEADERS }).end("Introuvable"); return; }
  const useGz = f.gz && /\bgzip\b/.test(req.headers["accept-encoding"] ?? "");
  const body = useGz ? f.gz : f.raw;
  res.writeHead(200, {
    "Content-Type": f.type,
    "Content-Length": body.length,
    "Cache-Control": (path.startsWith("/_next/static/") || path.startsWith("/img/")) ? "public, max-age=31536000, immutable" : "no-cache",
    Vary: "Accept-Encoding",
    ...(useGz ? { "Content-Encoding": "gzip" } : {}),
    ...HEADERS,
  });
  res.end(req.method === "HEAD" ? undefined : body);
}).listen(PORT, () => console.log(`UltraLab aperçu : https://0.0.0.0:${PORT} (${files.size} fichiers depuis ${ROOT})`));
