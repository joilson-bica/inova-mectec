import { build } from "esbuild";
import { cpSync, rmSync, writeFileSync } from "node:fs";
rmSync("dist", { recursive: true, force: true });
cpSync("assets", "dist", { recursive: true });
await build({
  entryPoints: ["ui/index.tsx"],
  outfile: "dist/app.js",
  bundle: true,
  minify: true,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
});
writeFileSync(
  "dist/index.html",
  '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>INOVA + MECTEC | Central de manuais</title><link rel="stylesheet" href="/app.css"><div id="app"></div><script src="/app.js" defer></script></html>',
);
