#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..');
const dataDir = path.join(base, 'src', 'data');
const indexFile = path.join(base, 'src', 'database', 'KQM-WIKI-INDEX.md');
const removedDir = path.join(dataDir, 'removed_irrelevant');

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let files = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files = files.concat(walk(full));
    else files.push(full);
  }
  return files;
}

function ensure(dir) { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }); }
ensure(removedDir);

const allMd = walk(dataDir).filter(f => f.endsWith('.md'));
let processed = 0;

for (const mdPath of allMd) {
  // skip files already inside per-character folders (we'll still process)
  const rel = path.relative(dataDir, mdPath).replace(/\\/g, '/');
  // Identify character pages: path starts with characters/
  if (!rel.startsWith('characters/')) continue;
  const parts = rel.split('/');
  // expect characters/<element>/file.md
  if (parts.length < 2) continue;
  const element = parts[1];
  const filename = parts[parts.length - 1];
  const id = path.basename(filename, '.md');

  const content = fs.readFileSync(mdPath, 'utf8');
  // Remove repeated nav/header content before the "On this page" marker
  const marker = '\nOn this page\n';
  let cleaned = content;
  const idx = content.indexOf('\nOn this page');
  if (idx !== -1) {
    // keep from 'On this page' onward
    cleaned = content.slice(idx + 1);
  } else {
    // Fallback: find first H1 (\n# ) and keep from that H1
    const h1 = content.indexOf('\n# ');
    if (h1 !== -1) cleaned = content.slice(h1 + 1);
  }

  // Remove newsletter or TCG blocks if present anywhere (simple heuristics)
  cleaned = cleaned.replace(/\n- \[Newsletter\][^\n]*(?:\n|)/g, '\n');

  // Create character folder: src/data/characters/<element>/<id>/
  const charDir = path.join(dataDir, 'characters', element, id);
  ensure(charDir);
  const newMdPath = path.join(charDir, `${id}.md`);
  fs.writeFileSync(newMdPath, cleaned, 'utf8');

  // Create a basic TS document modeled after faruzan.ts
  const nameMatch = cleaned.match(/\n#\s+(.+)\n/);
  const name = nameMatch ? nameMatch[1].trim() : id;
  const url = `https://library.keqingmains.com/characters/${element}/${id}`;
  const tsPath = path.join(charDir, `${id}.ts`);
  if (!fs.existsSync(tsPath)) {
    const tsContent = `import type { KqmCharacterDocument } from "../../../../types/kqm";

export const ${id}Document: KqmCharacterDocument = {
  meta: {
    url: "${url}",
    title: "${name} | KQM TCL",
    sourceFile: "${path.relative(base, mdPath).replace(/\\\\/g, '/')}"
  },
  id: "${id}",
  name: "${name}",
  element: "${element}",
  // TODO: populate more fields by parsing tables (baseStats, attacks, frames, etc.)
};
`;
    fs.writeFileSync(tsPath, tsContent, 'utf8');
  }

  // Remove the original only when the cleaned copy lives in a different path.
  if (path.resolve(mdPath) !== path.resolve(newMdPath)) {
    try { fs.unlinkSync(mdPath); } catch (e) {}
  }
  processed++;
}

// Move top-level irrelevant files (newsletter, search, sitemap, tcg) to removed dir
const topMd = fs.readdirSync(dataDir).filter(f => f.endsWith('.md'));
for (const f of topMd) {
  const l = f.toLowerCase();
  if (l.includes('newsletter') || l.includes('search') || l.includes('sitemap') || l.includes('tcg')) {
    const src = path.join(dataDir, f);
    const dst = path.join(removedDir, f);
    fs.renameSync(src, dst);
  }
}

// Update KQM-WIKI-INDEX.md: replace occurrences of library.keqingmains.com_... with new src/data paths
if (fs.existsSync(indexFile)) {
  let idxContent = fs.readFileSync(indexFile, 'utf8');
  idxContent = idxContent.replace(/library\.keqingmains\.com_\.md/g, 'src/data/index.md');
  // match library.keqingmains.com_ followed by anything ending in .md
  idxContent = idxContent.replace(/library\.keqingmains\.com_([a-zA-Z0-9_\-\/\.]+)\.md/g, (m, p1) => {
    const newRel = p1.replace(/_/g, '/');
    const newPath = path.posix.join('src', 'data', `${newRel}.md`);
    return newPath;
  });
  idxContent = idxContent.replace(/\\/g, '/');
  fs.writeFileSync(indexFile, idxContent, 'utf8');
}

// Create README in data folder
const readmePath = path.join(dataDir, 'README.md');
fs.writeFileSync(readmePath, `This folder contains parsed KQM data.

- characters/: character folders — each has <id>.md (cleaned) and <id>.ts (basic document template).
- combat-mechanics/, enemy-data/, equipment/, etc.: cleaned topic pages.
- removed_irrelevant/: moved newsletter/search/tcg/sitemap files.

Run scripts/clean_and_generate_kqm.cjs to regenerate templates.
`,'utf8');

console.log('Processed characters:', processed);
console.log('Done.');
