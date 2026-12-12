// Prepara il sito ufficiale per una prova: base, attributo data-prova e CSS.
// Uso: node applica.mjs <cartella-sito> <nome-prova>
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
const [dir, nome] = process.argv.slice(2);
const edit = (f, fn) => writeFileSync(join(dir, f), fn(readFileSync(join(dir, f), "utf8")));
edit("astro.config.mjs", (s) =>
  s.replace(/site:\s*"[^"]*"/, 'site: "https://giojo07.github.io"').replace(/base:\s*"[^"]*"/, `base: "/xrora-prove/${nome}"`),
);
edit("src/layouts/BaseLayout.astro", (s) =>
  s
    .replace("<html lang={lang}>", `<html lang={lang} data-prova="${nome}">`)
    // Le prove riguardano il tema scuro: si parte sempre da quello.
    .replace('saved === "dark" || (!saved && prefersDark)', 'saved !== "light"'),
);
copyFileSync(new URL("./prove.css", import.meta.url), join(dir, "src/styles/prove.css"));
edit("src/styles/global.css", (s) => s.replace('@import "./tokens.css";', '@import "./tokens.css";\n@import "./prove.css";'));
console.log("prova pronta:", nome);
