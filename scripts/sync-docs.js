#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const SOURCE = path.resolve(__dirname, "..", "..", "hpilot", "docs");
const DEST = path.resolve(__dirname, "..", "docs");

if (!fs.existsSync(SOURCE)) {
  if (fs.existsSync(path.join(DEST, "index.md"))) {
    console.log(
      `Local documentation source not found at ${SOURCE}; using the committed docs snapshot`
    );
    process.exit(0);
  }

  console.error(
    `Error: no documentation source found at ${SOURCE} and no committed docs snapshot is available`
  );
  process.exit(1);
}

function readdirRecursive(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...readdirRecursive(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

// VitePress resolves documentation links, including relative paths and heading fragments.
// Links to repository files outside docs need a published destination.
function rewriteRepositoryLinks(content, filePath) {
  return content.replace(
    /\]\(([^()\s:#?]+\.md)(#[^)\s]*)?\)/g,
    (match, href, fragment = "") => {
      const resolved = path.resolve(path.dirname(filePath), href);
      const fromDocs = path.relative(SOURCE, resolved);
      if (!fromDocs.startsWith(".." + path.sep)) return match;
      const fromRepo = path.relative(path.dirname(SOURCE), resolved).split(path.sep).join("/");
      const url = fromRepo === "README.md"
        ? "https://github.com/crzidea/hpilot"
        : "https://github.com/crzidea/hpilot/blob/main/" + fromRepo;
      return `](${url}${fragment})`;
    }
  );
}

const existingFiles = fs.existsSync(DEST)
  ? readdirRecursive(DEST).filter((f) => !f.includes(".vitepress"))
  : [];

const sourceFiles = readdirRecursive(SOURCE);
const sourceRels = new Set(sourceFiles.map((f) => path.relative(SOURCE, f)));

for (const existing of existingFiles) {
  const rel = path.relative(DEST, existing);
  if (!sourceRels.has(rel)) {
    fs.unlinkSync(existing);
  }
}

function removeEmptyDirs(dir) {
  if (!fs.existsSync(dir) || dir === path.join(DEST, ".vitepress")) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const sub = path.join(dir, entry.name);
      removeEmptyDirs(sub);
    }
  }
  const remaining = fs.readdirSync(dir).filter(
    (name) => name !== ".vitepress" || dir !== DEST
  );
  if (remaining.length === 0 && dir !== DEST) {
    fs.rmdirSync(dir);
  }
}

removeEmptyDirs(DEST);

for (const srcFile of sourceFiles) {
  const rel = path.relative(SOURCE, srcFile);
  const destFile = path.join(DEST, rel);

  const destDir = path.dirname(destFile);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  if (srcFile.endsWith(".md")) {
    const content = fs.readFileSync(srcFile, "utf8");
    fs.writeFileSync(destFile, rewriteRepositoryLinks(content, srcFile));
  } else {
    fs.writeFileSync(destFile, fs.readFileSync(srcFile));
  }
}

const sourceFilesList = sourceFiles
  .filter((f) => f.endsWith(".md"))
  .map((f) => path.relative(SOURCE, f));

console.log(`Synced ${sourceFilesList.length} docs files from ${SOURCE} to ${DEST}`);
console.log("Files:", sourceFilesList.join(", "));
