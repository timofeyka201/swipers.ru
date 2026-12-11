// Catalogue jobs use exactly the runtime classifier, compiled once per process.
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const file = path.join(__dirname, "../src/lib/item-type.ts");
const compiled = new Module(file, module);
compiled.filename = file;
compiled._compile(
  ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText,
  file,
);
module.exports = compiled.exports;
