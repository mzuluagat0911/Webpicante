import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

let cached: Map<string, string> | null = null;

/** Redirects de ruta en vercel.json (sin reglas de host ni archivos .html). */
export function loadPathRedirects(): Map<string, string> {
  if (cached) return cached;
  const raw = JSON.parse(readFileSync(join(REPO_ROOT, "vercel.json"), "utf8")) as {
    redirects?: { source: string; destination: string; has?: unknown }[];
  };
  const map = new Map<string, string>();
  for (const rule of raw.redirects ?? []) {
    if (rule.has) continue;
    if (!rule.source.startsWith("/") || rule.source.includes(":") || rule.source.endsWith(".html")) continue;
    if (!rule.destination.startsWith("/")) continue;
    map.set(rule.source.replace(/\/$/, "") || "/", rule.destination);
  }
  cached = map;
  return map;
}

export function finalPath(path: string, redirects = loadPathRedirects()): string {
  let current = path;
  const seen = new Set<string>();
  while (redirects.has(current) && !seen.has(current)) {
    seen.add(current);
    current = redirects.get(current) as string;
  }
  return current;
}
