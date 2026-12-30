import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const entries = readdirSync(root, { withFileTypes: true });
const jsFiles = [
  "site/site.js",
  ...entries.filter((e) => e.isFile() && [".js", ".mjs"].includes(extname(e.name))).map((e) => e.name),
  ...readdirSync(join(root, "tools")).filter((f) => [".js", ".mjs"].includes(extname(f))).map((f) => join("tools", f)),
];

// 1. Static JS syntax check (zero external dependencies)
for (const file of jsFiles) {
  execFileSync(process.execPath, ["--check", join(root, file)], { stdio: "inherit" });
}
console.log(`Syntax OK (${jsFiles.length} JS/MJS files)`);

// 2. Anti-rot marker check across source and tests
const rotPattern = /\b(?:TODO|FIXME|HACK|XXX)\b|@ts-(?:ignore|expect-error)|eslint-disable|\b(?:test|it)\.skip\b/;
const scanFiles = [
  "site/index.html", "site/site.js",
  ...entries.filter((e) => e.isFile() && [".js", ".mjs", ".html"].includes(extname(e.name))).map((e) => e.name),
  ...readdirSync(join(root, "tools")).filter((f) => [".js", ".mjs", ".py"].includes(extname(f))).map((f) => join("tools", f)),
  ...readdirSync(join(root, "tests")).filter((f) => [".mjs", ".py"].includes(extname(f))).map((f) => join("tests", f)),
];
const rotHits = [];
for (const file of scanFiles) {
  if (file === join("tools", "check.mjs")) continue;
  const lines = readFileSync(join(root, file), "utf8").split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (rotPattern.test(line)) rotHits.push(`${file}:${idx + 1}: ${line.trim()}`);
  });
}
if (rotHits.length) {
  throw new Error("Anti-rot markers detected:\n" + rotHits.join("\n"));
}
console.log(`Anti-rot OK (${scanFiles.length} files scanned)`);

// 2.5. Harness hardening: edition consistency & inline-script safety
const pkgVer = readFileSync(join(root, "tools", "package.py"), "utf8").match(/^VERSION\s*=\s*"([^"]+)"/m)?.[1];
if (!pkgVer) throw new Error("Missing VERSION in tools/package.py");
for (const file of ["README.md", "README.en.md", "site/index.html"]) {
  const doc = readFileSync(join(root, file), "utf8");
  for (const edition of ["Classroom", "Student", "Print", "Knowledge"]) {
    const tag = ["Classroom", "Student"].includes(edition) ? "web-v1.1.0" : `v${pkgVer}`;
    const asset = `/releases/download/${tag}/OCC-${edition}-${pkgVer}.zip`;
    if (!doc.includes(asset)) throw new Error(`Missing download in ${file}: ${asset}`);
  }
}
for (const [file, pattern] of [
  ["MANUAL.md", new RegExp(`OCC 教学手册与项目章程 ${pkgVer.replaceAll(".", "\\.")}\\*\\*`)],
  ["index.html", new RegExp(`Open Computational Classroom[\\s\\u3000·]+${pkgVer.replaceAll(".", "\\.")}`)],
  ["classroom.js", new RegExp(`const printEdition\\s*=\\s*"${pkgVer.replaceAll(".", "\\.")}"`)],
  ["zome-reader.js", new RegExp(`OCC Geometry fieldbook ${pkgVer.replaceAll(".", "\\.")}`)],
]) {
  if (!pattern.test(readFileSync(join(root, file), "utf8"))) {
    throw new Error(`Version mismatch: expected ${pkgVer} in ${file}`);
  }
}
const bareVmFiles = new Set([
  "coordinates.js", "universe-space.js", "universe-arena.js",
  "universe-shader.js", "universe-atlas.js", "universe-session.js", "universe-bridge.js", "universe-parallel.js", "universe-information.js", "tour.js",
]);
for (const file of entries.filter((e) => e.isFile() && extname(e.name) === ".js").map((e) => e.name)) {
  const code = readFileSync(join(root, file), "utf8");
  if (/<\/script/i.test(code)) {
    throw new Error(`Unsafe literal </script in inlineable script: ${file}`);
  }
  if (bareVmFiles.has(file) && /\bstructuredClone\s*\(/.test(code)) {
    throw new Error(`Avoid structuredClone in bare node:vm model script: ${file}`);
  }
  const lineCount = code.split(/\r?\n/).length;
  if (lineCount > 1200) {
    console.log(`Size note: ${file} (${lineCount} lines > 1200)`);
  }
}
console.log(`Harness OK (edition ${pkgVer}, inline-script safety)`);

// 3. Full Node test suite
execFileSync(process.execPath, ["--test", ...readdirSync(join(root, "tests")).filter((f) => f.endsWith(".test.mjs")).sort().map((f) => join("tests", f))], {
  cwd: root,
  stdio: "inherit",
});

// 4. Python tool & packaging test suite (bytecode disabled)
execFileSync("python", ["-B", "-m", "unittest", "discover", "-s", "tests", "-p", "test_*.py"], {
  cwd: root,
  stdio: "inherit",
});
