import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import type { PublishedPost } from "../lib/state.js";

interface SitemapEntry {
  es: string;
  en?: string;
  fileEs: string;
  fileEn?: string;
}

const STATIC_ENTRIES: SitemapEntry[] = [
  { es: "/", fileEs: "index.html" },
  { es: "/pulse", en: "/en/pulse", fileEs: "pulse.html", fileEn: "en/pulse.html" },
  { es: "/reportes", fileEs: "reportes.html" },
  { es: "/blog", en: "/en/blog", fileEs: "blog/index.html", fileEn: "en/blog/index.html" },
  { es: "/pulse/blog", en: "/en/pulse/blog", fileEs: "blog/pulse.html", fileEn: "en/blog/pulse.html" },
  { es: "/autores/mateo-zuluaga", en: "/en/authors/mateo-zuluaga", fileEs: "autores/mateo-zuluaga.html", fileEn: "en/authors/mateo-zuluaga.html" },
  { es: "/autores/ignacio-aranciaga", en: "/en/authors/ignacio-aranciaga", fileEs: "autores/ignacio-aranciaga.html", fileEn: "en/authors/ignacio-aranciaga.html" },
  { es: "/pulse/privacidad", fileEs: "pulse-privacidad.html" },
  { es: "/pulse/terminos", fileEs: "pulse-terminos.html" },
  { es: "/reportes/privacidad", fileEs: "reportes-privacidad.html" },
];

function gitLastMod(relFile: string, fallback: string): string {
  try {
    const abs = resolve(process.cwd(), relFile);
    if (!existsSync(abs)) return fallback;
    const out = execSync(`git log -1 --format=%cs -- "${relFile}"`, { encoding: "utf8" }).trim();
    return out || fallback;
  } catch {
    return fallback;
  }
}

/** Genera sitemap.xml con lastmod real por archivo y xhtml:link hreflang ES/EN. */
export function renderSitemap(posts: PublishedPost[], siteUrl: string): string {
  const base = siteUrl.replace(/\/$/, "");
  const today = new Date().toISOString().slice(0, 10);
  const rows: string[] = [];

  const pushUrl = (path: string, file: string, esPath?: string, enPath?: string, fallbackDate?: string) => {
    const loc = `${base}${path === "/" ? "/" : path}`;
    const lastmod = gitLastMod(file, fallbackDate || today);
    const links =
      esPath && enPath
        ? `\n    <xhtml:link rel="alternate" hreflang="es" href="${base}${esPath}" />` +
          `\n    <xhtml:link rel="alternate" hreflang="en" href="${base}${enPath}" />` +
          `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${base}${esPath}" />`
        : "";
    rows.push(`  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>${links}\n  </url>`);
  };

  for (const e of STATIC_ENTRIES) {
    pushUrl(e.es, e.fileEs, e.en ? e.es : undefined, e.en);
    if (e.en && e.fileEn) {
      pushUrl(e.en, e.fileEn, e.es, e.en);
    }
  }

  for (const post of posts) {
    const fileEs = `${post.path.replace(/^\//, "")}.html`;
    const fileEn = post.pathEn ? `${post.pathEn.replace(/^\//, "")}.html` : undefined;
    pushUrl(post.path, fileEs, post.pathEn ? post.path : undefined, post.pathEn, post.date);
    if (post.pathEn && fileEn) {
      pushUrl(post.pathEn, fileEn, post.path, post.pathEn, post.date);
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${rows.join("\n")}
</urlset>
`;
}
