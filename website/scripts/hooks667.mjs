// 667 — charge les VRAIS fichiers TypeScript du site dans les tests (imports « @/… » et sans extension).
import { createRequire, registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
export const REPO = join(SITE, "..");
const ts = createRequire(import.meta.url)(join(SITE, "node_modules", "typescript"));
export const LANGS = ["fr", "en", "es", "de", "it", "pt", "ko", "ja", "pl"];
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("@/")) spec = pathToFileURL(join(SITE, "src", spec.slice(2))).href;
    if ((spec.startsWith(".") || spec.startsWith("file:")) && !/\.[a-z]+$/i.test(spec)) {
      const base = spec.startsWith("file:") ? fileURLToPath(spec) : join(dirname(fileURLToPath(ctx.parentURL)), spec);
      for (const ext of [".ts", ".tsx"]) if (existsSync(base + ext)) return next(pathToFileURL(base + ext).href, ctx);
    }
    // Next importe « next/link » sans extension : Node a besoin du fichier.
    if (/^next\/[a-z-]+$/.test(spec)) return next(`${spec}.js`, ctx);
    return next(spec, ctx);
  },
  // TypeScript complet (classes, TSX) : les composants se rendent aussi dans les tests (react-dom/server).
  load(url, ctx, next) {
    if (!url.startsWith("file:") || !/\.tsx?$/.test(url) || url.includes("/node_modules/")) return next(url, ctx);
    const out = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  },
});
export const lib = (p) => import(pathToFileURL(join(SITE, "src", "lib", p)).href);
export const comp = (p) => import(pathToFileURL(join(SITE, "src", "components", p)).href);
