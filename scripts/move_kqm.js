#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..');
const srcDir = path.join(base, 'src', 'database', 'library.keqingmains.com');
const targetBase = path.join(base, 'src', 'data');

if (!fs.existsSync(srcDir)) {
  console.error('Source directory not found:', srcDir);
  process.exit(1);
}

const files = fs.readdirSync(srcDir).filter(f => f.endsWith('.md'));
let moved = 0, skipped = 0, errors = 0;

for (const f of files) {
  try {
    const src = path.join(srcDir, f);
    let name = f.replace(/^library\.keqingmains\.com_?/, '');
    if (!name || name === '_.md') name = 'index.md';
    const segments = name.split('_').filter(Boolean);
    // ensure the last segment keeps its extension
    const targetPath = path.join(targetBase, ...segments);
    const targetDir = path.dirname(targetPath);
    fs.mkdirSync(targetDir, { recursive: true });
    if (fs.existsSync(targetPath)) {
      console.log('SKIP (exists):', path.relative(base, targetPath));
      skipped++;
      continue;
    }
    fs.renameSync(src, targetPath);
    console.log('MOVED:', f, '->', path.relative(base, targetPath));
    moved++;
  } catch (err) {
    console.error('ERROR moving', f, err.message);
    errors++;
  }
}

console.log(`Done. moved=${moved} skipped=${skipped} errors=${errors}`);
