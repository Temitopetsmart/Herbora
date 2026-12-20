import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ignored = new Set([".git", "node_modules", ".github"]);
const files = [];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (ignored.has(entry.name)) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(absolute);
    else files.push(absolute);
  }
}
walk(root);

const relative = (file) => path.relative(root, file).replaceAll(path.sep, "/");
const errors = [];
const javascript = files.filter((file) => file.endsWith(".js") || file.endsWith(".mjs"));
const html = files.filter((file) => file.endsWith(".html"));

for (const file of javascript) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    errors.push(`JavaScript syntax error in ${relative(file)}\n${result.stderr || result.stdout}`);
  }
}

for (const file of html) {
  const source = fs.readFileSync(file, "utf8");
  const ids = [...source.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (duplicates.length) {
    errors.push(`Duplicate HTML id(s) in ${relative(file)}: ${[...new Set(duplicates)].join(", ")}`);
  }

  const vendorTags = [...source.matchAll(/<(?:script|link)\b[^>]*>/gis)].map((match) => match[0]);
  for (const tag of vendorTags) {
    const vendorUrl = tag.match(/\b(?:src|href)\s*=\s*["'](https:\/\/(?:cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com)\/[^"']+)["']/i)?.[1];
    if (!vendorUrl) continue;
    if (!/\bintegrity\s*=\s*["'][^"']+["']/i.test(tag)) {
      errors.push("Missing Subresource Integrity on vendor asset in " + relative(file) + ": " + vendorUrl);
    }
    if (!/\bcrossorigin\s*=\s*["']anonymous["']/i.test(tag)) {
      errors.push('Missing crossorigin="anonymous" on vendor asset in ' + relative(file) + ": " + vendorUrl);
    }
  }
  if (/sweetalert2@11(?:["'/]|$)/i.test(source)) {
    errors.push("Floating SweetAlert2 major-version CDN reference in " + relative(file) + ".");
  }
  const expectedSweetAlertUrl = "https://cdn.jsdelivr.net/npm/sweetalert2@11.26.25/dist/sweetalert2.all.min.js";
  const sweetalertUrls = [...source.matchAll(/https:\/\/[^\s"']*sweetalert2[^\s"']*/gi)].map((match) => match[0]);
  for (const url of sweetalertUrls) {
    if (url !== expectedSweetAlertUrl) {
      errors.push("Unexpected or malformed SweetAlert2 URL in " + relative(file) + ": " + url);
    }
  }

  const scriptSources = [...source.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi)].map((match) => match[1]);
  const dataScriptIndex = scriptSources.findIndex((src) => /\/assets\/js\/data\.js$/.test(src));
  const contractsScriptIndex = scriptSources.findIndex((src) => /\/assets\/js\/core\/contracts\.js$/.test(src));
  if (dataScriptIndex >= 0 && (contractsScriptIndex < 0 || contractsScriptIndex > dataScriptIndex)) {
    errors.push("Canonical contracts must load before data.js in " + relative(file));
  }
  const repositoryScriptIndex = scriptSources.findIndex((src) => /\/assets\/js\/core\/repository\.js$/.test(src));
  const authScriptIndex = scriptSources.findIndex((src) => /\/assets\/js\/auth\.js$/.test(src));
  const apiScriptIndex = scriptSources.findIndex((src) => /\/assets\/js\/api\.js$/.test(src));
  if (apiScriptIndex >= 0 && (repositoryScriptIndex < 0 || repositoryScriptIndex > apiScriptIndex)) {
    errors.push("The async API adapter must load after the repository in " + relative(file));
  }
  if (apiScriptIndex >= 0 && authScriptIndex >= 0 && authScriptIndex > apiScriptIndex) {
    errors.push("The async API adapter must load after auth.js when auth.js is present in " + relative(file));
  }

  const references = [
    ...source.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi),
  ].map((match) => match[1]);

  for (const reference of references) {
    if (/^(?:https?:|mailto:|tel:|data:|javascript:|#)/i.test(reference)) continue;
    let clean = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
    if (!clean) continue;
    // GitHub Pages project sites serve this repository under /Herbora/.
    if (clean.startsWith("/Herbora/")) clean = clean.slice("/Herbora/".length);
    const target = clean.startsWith("/")
      ? path.join(root, clean.slice(1))
      : path.resolve(path.dirname(file), clean);
    if (!fs.existsSync(target)) {
      errors.push(`Missing local asset in ${relative(file)}: ${reference}`);
    }
  }
}

if (errors.length) {
  console.error(`Frontend checks failed with ${errors.length} issue(s):\n\n${errors.join("\n\n")}`);
  process.exitCode = 1;
} else {
  console.log(`Frontend checks passed: ${javascript.length} JavaScript files and ${html.length} HTML pages checked.`);
}
