import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { env } from "../config/env.js";
import { log } from "../lib/logger.js";
import { anthropic, MODEL, parseStructured } from "../lib/anthropic.js";
import { loadState, saveState } from "../lib/state.js";

// Reescribe solo el <title> y la meta description de los artículos del blog que
// salen mucho en Google pero reciben pocos clics (CTR bajo para su posición),
// según Search Console. No toca URLs, H1 ni el cuerpo del artículo.
// Límites: pocas páginas por semana, 4 semanas sin volver a tocar la misma
// página, y cada cambio queda en motor/data/title-rewrites.json para revertir.

const here = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(here, "..", "..", "..");
const LOG_FILE = join(here, "..", "..", "data", "title-rewrites.json");

const WINDOW_DAYS = 28; // ventana de Search Console
const MIN_IMPRESSIONS = 50; // en la ventana
const MAX_POSITION = 20; // si no sale en las 2 primeras páginas, el título no es el problema
const CTR_FACTOR = 0.5; // CTR por debajo de la mitad de lo esperado para su posición
const MAX_PER_RUN = 3;
const COOLDOWN_DAYS = 28;
const TITLE_MAX = 60;
const META_MIN = 110;
const META_MAX = 160;

interface Metrics {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

interface LogEntry {
  date: string;
  url: string;
  file: string;
  old_title: string;
  new_title: string;
  old_description: string;
  new_description: string;
  reason: string;
  metrics: Metrics;
  top_queries: string[];
}

interface Candidate {
  url: string;
  file: string;
  lang: "es" | "en";
  m: Metrics;
  expected: number;
  queries: { query: string; impressions: number; clicks: number; position: number }[];
}

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
}

/** CTR orgánico típico por posición (aproximado, conservador). */
function expectedCtr(pos: number): number {
  if (pos < 1.5) return 0.25;
  if (pos < 2.5) return 0.14;
  if (pos < 3.5) return 0.1;
  if (pos < 5.5) return 0.06;
  if (pos < 10.5) return 0.03;
  return 0.01;
}

async function getToken(): Promise<string | null> {
  const raw = process.env.GSC_SERVICE_ACCOUNT_JSON;
  const adc = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if ((!raw || !raw.trim()) && !adc) return null;
  const { JWT, GoogleAuth } = await import("google-auth-library");
  const scopes = ["https://www.googleapis.com/auth/webmasters.readonly"];
  if (raw && raw.trim()) {
    const creds = JSON.parse(raw);
    const client = new JWT({ email: creds.client_email, key: creds.private_key, scopes });
    return (await client.getAccessToken()).token ?? null;
  }
  return (await new GoogleAuth({ scopes }).getAccessToken()) ?? null;
}

async function gsc(token: string, dimensions: string[]): Promise<({ keys: string[] } & Metrics)[]> {
  const url = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(env.GSC_SITE_URL)}/searchAnalytics/query`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      startDate: daysAgo(WINDOW_DAYS + 2),
      endDate: daysAgo(2),
      dimensions,
      rowLimit: 1000,
    }),
  });
  if (!res.ok) throw new Error(`Search Console API ${res.status}: ${(await res.text()).slice(0, 160)}`);
  const data = (await res.json()) as { rows?: ({ keys: string[] } & Metrics)[] };
  return data.rows ?? [];
}

/** URL pública → archivo del repo. Solo artículos del blog (no índices). */
function fileForUrl(url: string): { file: string; lang: "es" | "en" } | null {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return null;
  }
  path = path.replace(/\/$/, "").replace(/\.html$/, "");
  const m = path.match(/^\/(en\/)?(pulse\/)?blog\/([a-z0-9-]+)$/);
  if (!m || m[3] === "index" || m[3] === "pulse") return null;
  const file = join(REPO_ROOT, `${path.slice(1)}.html`);
  if (!existsSync(file)) return null;
  return { file, lang: m[1] ? "en" : "es" };
}

function unesc(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function readMeta(html: string): { title: string; description: string; h1: string; text: string } {
  const title = unesc(html.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? "");
  const description = unesc(html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1] ?? "");
  const h1 = unesc((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "").replace(/<[^>]+>/g, "").trim());
  const body = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ");
  const text = unesc(body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
  return { title, description, h1, text };
}

/** Cambia title/description en <head> (title, meta, og, twitter) y en el JSON-LD. */
export function applyMeta(html: string, oldDesc: string, title: string, description: string): string {
  const t = esc(title);
  const d = esc(description);
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${t}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${d}$2`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${t}$2`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${d}$2`)
    .replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, `$1${t}$2`)
    .replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, `$1${d}$2`);
  // JSON-LD: solo el "description" que era igual a la meta anterior.
  out = out.replace(/("description"\s*:\s*)("(?:[^"\\]|\\.)*")/g, (all, k: string, v: string) => {
    try {
      return JSON.parse(v) === oldDesc ? `${k}${JSON.stringify(description)}` : all;
    } catch {
      return all;
    }
  });
  return out;
}

function loadLog(): LogEntry[] {
  if (!existsSync(LOG_FILE)) return [];
  try {
    return JSON.parse(readFileSync(LOG_FILE, "utf8")) as LogEntry[];
  } catch {
    return [];
  }
}

async function findCandidates(token: string): Promise<{ picked: Candidate[]; checked: number }> {
  const pages = await gsc(token, ["page"]);
  const pq = await gsc(token, ["page", "query"]);
  const recent = new Set(
    loadLog()
      .filter((e) => Date.now() - Date.parse(e.date) < COOLDOWN_DAYS * 86400000)
      .map((e) => e.url),
  );
  const out: Candidate[] = [];
  let checked = 0;
  for (const r of pages) {
    const url = r.keys[0];
    const f = fileForUrl(url);
    if (!f) continue;
    checked++;
    const expected = expectedCtr(r.position);
    const queries = pq
      .filter((q) => q.keys[0] === url)
      .sort((a, b) => b.impressions - a.impressions)
      .slice(0, 8)
      .map((q) => ({ query: q.keys[1], impressions: q.impressions, clicks: q.clicks, position: Math.round(q.position * 10) / 10 }));
    const c: Candidate = { url, ...f, m: { clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position }, expected, queries };
    const ok =
      r.impressions >= MIN_IMPRESSIONS &&
      r.position <= MAX_POSITION &&
      r.ctr < expected * CTR_FACTOR &&
      !recent.has(url);
    const tag = ok ? "candidata" : recent.has(url) ? "reescrita hace <4 semanas" : "no aplica";
    log.info(
      `Títulos: ${url} — ${r.impressions} impr., ${r.clicks} clics, CTR ${(r.ctr * 100).toFixed(1)}% (esperado ~${(expected * 100).toFixed(0)}%), pos ${r.position.toFixed(1)} → ${tag}`,
    );
    if (ok) out.push(c);
  }
  // Más impresiones perdidas primero.
  out.sort((a, b) => b.m.impressions * (b.expected - b.m.ctr) - a.m.impressions * (a.expected - a.m.ctr));
  return { picked: out.slice(0, MAX_PER_RUN), checked };
}

const SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    meta_description: { type: "string" },
    reason: { type: "string" },
  },
  required: ["title", "meta_description", "reason"],
  additionalProperties: false,
} as const;

async function propose(c: Candidate, cur: ReturnType<typeof readMeta>) {
  const es = c.lang === "es";
  const sys = es
    ? `Eres el editor SEO de Picante Studio. Reescribes SOLO el <title> y la meta description de un artículo que sale en Google pero casi no recibe clics. Reglas: title de máximo ${TITLE_MAX} caracteres, con la búsqueda principal al inicio y una promesa concreta que el artículo sí cumple; meta description de ${META_MIN} a ${META_MAX} caracteres que responda la intención y dé razón para hacer clic. No inventes cifras, datos, nombres de clientes ni promesas que el texto no respalde: usa solo lo que dice el artículo. Sin clickbait, sin mayúsculas sostenidas, sin emojis. Español neutro.`
    : `You are Picante Studio's SEO editor. Rewrite ONLY the <title> and meta description of an article that shows up on Google but gets few clicks. Rules: title of at most ${TITLE_MAX} characters, main query near the start and a concrete promise the article actually delivers; meta description of ${META_MIN}-${META_MAX} characters that answers the intent and gives a reason to click. Do not invent figures, data, client names or promises the text does not support: use only what the article says. No clickbait, no all caps, no emojis. English.`;
  const user = [
    `URL: ${c.url}`,
    `Últimos ${WINDOW_DAYS} días: ${c.m.impressions} impresiones, ${c.m.clicks} clics, CTR ${(c.m.ctr * 100).toFixed(1)}%, posición media ${c.m.position.toFixed(1)}.`,
    `Búsquedas con las que sale (impresiones, posición):`,
    ...c.queries.map((q) => `- "${q.query}" (${q.impressions}, pos ${q.position})`),
    `Title actual: ${cur.title}`,
    `Meta actual: ${cur.description}`,
    `H1 (no cambia): ${cur.h1}`,
    `Inicio del artículo:\n${cur.text.slice(0, 3000)}`,
    `Devuelve JSON con title, meta_description y reason (una frase de por qué cambia).`,
  ].join("\n");
  const msg = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 4000,
    output_config: { format: { type: "json_schema", schema: SCHEMA } },
    system: sys,
    messages: [{ role: "user", content: user }],
  });
  return parseStructured<{ title: string; meta_description: string; reason: string }>(msg.content);
}

/** Rechaza propuestas que no cumplen las reglas (largo, cifras inventadas, sin cambio). */
function validate(p: { title: string; meta_description: string }, cur: ReturnType<typeof readMeta>): string | null {
  const title = p.title.trim();
  const desc = p.meta_description.trim();
  if (!title || title.length > TITLE_MAX) return `title de ${title.length} caracteres`;
  if (desc.length < META_MIN - 20 || desc.length > META_MAX) return `meta de ${desc.length} caracteres`;
  if (title === cur.title && desc === cur.description) return "sin cambios";
  const source = `${cur.text} ${cur.title} ${cur.description}`;
  for (const n of `${title} ${desc}`.match(/\d+(?:[.,]\d+)?/g) ?? []) {
    if (!source.includes(n)) return `cifra "${n}" que no está en el artículo`;
  }
  return null;
}

/**
 * Reescribe title + meta de las páginas con CTR bajo. Con dryRun solo muestra
 * qué cambiaría, sin escribir archivos ni log.
 */
export async function rewriteLowCtrTitles(dryRun: boolean): Promise<void> {
  const token = await getToken();
  if (!token) {
    log.warn("Títulos: sin credenciales de Search Console; se omite.");
    return;
  }
  const { picked, checked } = await findCandidates(token);
  log.info(`Títulos: ${checked} artículos con datos, ${picked.length} para reescribir (máx. ${MAX_PER_RUN}).`);
  if (picked.length === 0) return;

  const history = loadLog();
  const state = loadState();
  let changed = 0;
  for (const c of picked) {
    const html = readFileSync(c.file, "utf8");
    const cur = readMeta(html);
    let p;
    try {
      p = await propose(c, cur);
    } catch (err) {
      log.warn(`Títulos: ${c.url} — no se pudo proponer: ${(err as Error).message}`);
      continue;
    }
    p.title = p.title.trim();
    p.meta_description = p.meta_description.trim();
    const bad = validate(p, cur);
    if (bad) {
      log.warn(`Títulos: ${c.url} — propuesta descartada (${bad}).`);
      continue;
    }
    log.info(`Títulos: ${c.url}\n  antes:  ${cur.title}\n  ahora:  ${p.title}\n  meta antes: ${cur.description}\n  meta ahora: ${p.meta_description}\n  por qué: ${p.reason}`);
    if (dryRun) continue;

    writeFileSync(c.file, applyMeta(html, cur.description, p.title, p.meta_description), "utf8");
    history.push({
      date: new Date().toISOString(),
      url: c.url,
      file: c.file.slice(REPO_ROOT.length + 1),
      old_title: cur.title,
      new_title: p.title,
      old_description: cur.description,
      new_description: p.meta_description,
      reason: p.reason,
      metrics: c.m,
      top_queries: c.queries.map((q) => q.query),
    });
    // Mantiene índices y tarjetas del blog en línea con el nuevo título.
    const path = new URL(c.url).pathname.replace(/\/$/, "").replace(/\.html$/, "");
    const slug = path.split("/").pop();
    for (const post of state.published) {
      if (c.lang === "es" && post.slug === slug) {
        post.title = p.title;
        post.description = p.meta_description;
      } else if (c.lang === "en" && post.pathEn?.endsWith(`/${slug}`)) {
        post.titleEn = p.title;
        post.descriptionEn = p.meta_description;
      }
    }
    changed++;
  }
  if (dryRun || changed === 0) return;
  mkdirSync(dirname(LOG_FILE), { recursive: true });
  writeFileSync(LOG_FILE, JSON.stringify(history, null, 2) + "\n", "utf8");
  saveState(state);
  log.ok(`Títulos: ${changed} página(s) reescrita(s). Anterior guardado en motor/data/title-rewrites.json.`);
}
