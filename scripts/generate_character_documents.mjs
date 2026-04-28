import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import * as cheerio from 'cheerio';

const baseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const charactersDir = path.join(baseDir, 'src', 'data', 'characters');
const typesImport = path.join(baseDir, 'src', 'types', 'kqm.ts');

const args = process.argv.slice(2);
const onlyPaths = [];
let limit = Number.POSITIVE_INFINITY;
let force = false;

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--only' && args[i + 1]) {
    onlyPaths.push(path.resolve(args[i + 1]));
    i += 1;
  } else if (arg === '--limit' && args[i + 1]) {
    limit = Number.parseInt(args[i + 1], 10);
    i += 1;
  } else if (arg === '--force') {
    force = true;
  } else if (arg === '--force' && args[i + 1]) {
    // support both --force and --force true/false (ignore extra value)
    force = true;
    i += 1;
  }
}

function normalize(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function parseNumber(value) {
  const cleaned = normalize(String(value)).replace(/,/g, '');
  const number = Number.parseFloat(cleaned.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(number) ? number : 0;
}

function parsePercent(value) {
  const cleaned = normalize(String(value)).replace(/,/g, '');
  const number = Number.parseFloat(cleaned.replace('%', ''));
  return Number.isFinite(number) ? number : 0;
}

function headingText($, element) {
  return normalize($(element).clone().children('a.hash-link').remove().end().text());
}

function getHeadingByText($, level, label) {
  return $(`${level}`).filter((_, element) => headingText($, element).toLowerCase().startsWith(label.toLowerCase())).first();
}

function getSectionNodes($, heading) {
  if (!heading || !heading.length) return [];
  const nodes = [];
  for (let node = heading[0].nextSibling; node; node = node.nextSibling) {
    if (node.type === 'tag' && node.name === 'h2') break;
    nodes.push(node);
  }
  return nodes;
}

function nodeTag(node) {
  return node && node.type === 'tag' ? node.name : null;
}

function parseTable($, table, defaultTitle) {
  const headers = $(table)
    .find('thead th')
    .map((_, th) => normalize($(th).text()))
    .get();

  const rows = $(table)
    .find('tbody tr')
    .map((_, tr) => {
      const cells = $(tr).find('td').map((_, td) => normalize($(td).text())).get();
      if (!cells.length) return null;
      const label = cells[0];
      const values = {};
      for (let i = 1; i < cells.length; i += 1) {
        const header = headers[i] || `Column ${i + 1}`;
        values[header] = cells[i];
      }
      return { label, values };
    })
    .get()
    .filter(Boolean);

  return {
    title: defaultTitle,
    headers,
    rows,
  };
}

function parseBaseStats($, sectionHeading) {
  const sectionNodes = getSectionNodes($, sectionHeading);
  const tableNode = sectionNodes.find((node) => nodeTag(node) === 'table');
  if (!tableNode) return [];

  const headers = $(tableNode)
    .find('thead th')
    .map((_, th) => normalize($(th).text()))
    .get();

  const rows = [];
  $(tableNode)
    .find('tbody tr')
    .each((_, tr) => {
      const cells = $(tr).find('td').map((_, td) => normalize($(td).text())).get();
      if (cells.length < 7) return;

      const row = {
        ascension: cells[0].replace(/\s+/g, ''),
        level: parseNumber(cells[1]),
        hp: parseNumber(cells[2]),
        atk: parseNumber(cells[3]),
        def: parseNumber(cells[4]),
        critRate: parsePercent(cells[5]),
        critDamage: parsePercent(cells[6]),
      };

      if (headers[7] && cells[7]) {
        row.specialStat = {
          name: headers[7],
          value: parsePercent(cells[7]),
        };
      }

      rows.push(row);
    });

  return rows;
}

function inferRarity(baseStats) {
  const firstRow = baseStats[0];
  if (!firstRow) return 4;
  return firstRow.hp >= 900 ? 5 : 4;
}

function inferWeaponType($) {
  const weaponSrc = $('img[src*="img/characters/icons/Common/"]')
    .map((_, img) => $(img).attr('src') || '')
    .get()
    .find((src) => /\/Common\/[A-Za-z]+\.png$/.test(src));

  if (!weaponSrc) return 'unknown';
  const match = weaponSrc.match(/\/Common\/([A-Za-z]+)\.png$/);
  return match ? match[1].toLowerCase() : 'unknown';
}

function parseBlocks($, sectionHeading) {
  const sectionNodes = getSectionNodes($, sectionHeading);
  if (!sectionNodes.length) return [];

  const blocks = [];
  let current = null;

  const pushCurrent = () => {
    if (!current) return;
    current.summary = normalize(current.summary);
    current.notes = current.notes.filter(Boolean).map(normalize);
    current.tables = current.tables.filter(Boolean);
    if (!current.summary && !current.tables.length && !current.notes.length) {
      current = null;
      return;
    }
    blocks.push(current);
    current = null;
  };

  const startBlock = (name) => {
    pushCurrent();
    current = {
      name,
      summary: '',
      tables: [],
      notes: [],
    };
  };

  startBlock(headingText($, sectionHeading) || 'Section');

  for (const node of sectionNodes) {
    const tag = nodeTag(node);
    if (tag === 'h3' || tag === 'h4' || tag === 'h5') {
      startBlock(headingText($, node));
      continue;
    }

    if (!current) {
      continue;
    }

    if (tag === 'table') {
      const title = current.tables.length === 0 ? current.name : `${current.name} Table ${current.tables.length + 1}`;
      current.tables.push(parseTable($, node, title));
      continue;
    }

    if (tag === 'ul' || tag === 'ol') {
      const items = $(node)
        .find('li')
        .map((_, li) => normalize($(li).text()))
        .get()
        .filter(Boolean);
      current.notes.push(...items);
      continue;
    }

    const text = normalize($(node).text());
    if (!text) {
      continue;
    }

    if (!current.summary) {
      current.summary = text;
    } else {
      current.notes.push(text);
    }
  }

  pushCurrent();
  return blocks;
}

function parseFrames($, sectionHeading) {
  const sectionNodes = getSectionNodes($, sectionHeading);
  const frames = [];

  for (const node of sectionNodes) {
    if (nodeTag(node) !== 'table') continue;
    const headers = $(node)
      .find('thead th')
      .map((_, th) => normalize($(th).text()))
      .get();

    const rows = $(node)
      .find('tbody tr')
      .map((_, tr) => {
        const cells = $(tr).find('td').map((_, td) => normalize($(td).text())).get();
        if (!cells.length) return null;

        const name = cells[0];
        const timings = {};
        const notes = [];

        for (let i = 1; i < cells.length; i += 1) {
          const header = headers[i] || `Field ${i}`;
          const value = parseNumber(cells[i]);
          if (Number.isFinite(value) && value > 0) {
            timings[header] = value;
          } else if (cells[i]) {
            notes.push(`${header}: ${cells[i]}`);
          }
        }

        const category = /plunge/i.test(name)
          ? 'plunge'
          : /charged|ca/i.test(name)
            ? 'charged'
            : /skill|\bE\b/i.test(name)
              ? 'skill'
              : /burst|\bQ\b/i.test(name)
                ? 'burst'
                : 'normal';

        return {
          name,
          category,
          timings,
          notes,
        };
      })
      .get()
      .filter(Boolean);

    frames.push(...rows);
  }

  return frames;
}

function parseIcd($, sectionHeading, attacksText) {
  const sectionNodes = getSectionNodes($, sectionHeading);
  const text = normalize(sectionNodes.map((node) => $(node).text()).join(' '));
  const matches = [...new Set((`${text} ${attacksText}`.match(/[^.]*\bICD\b[^.]*\./gi) || []).map(normalize))];
  if (!matches.length) return [];

  return matches.map((entry, index) => ({
    name: index === 0 ? 'ICD' : `ICD ${index + 1}`,
    pattern: 'See notes',
    notes: [entry],
  }));
}

function serializeDocument(document) {
  return `${JSON.stringify(document, null, 2)}\n`;
}

function extractSummary($) {
  const description = $('meta[name="description"]').attr('content');
  return description ? normalize(description) : '';
}

async function loadCharacterFiles() {
  const files = [];

  async function walk(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile() && fullPath.endsWith('.ts') && /[\\/]characters[\\/].+\.ts$/.test(fullPath)) {
        files.push(fullPath);
      }
    }
  }

  await walk(charactersDir);
  return files.sort();
}

async function generateCharacterDocument(tsPath) {
  const content = await fs.readFile(tsPath, 'utf8');
  if (!force && !/TODO: populate more fields|\/\/ TODO:/.test(content)) {
    return null;
  }
  const urlMatch = content.match(/url:\s*"([^"]+)"/);
  const titleMatch = content.match(/title:\s*"([^"]+)"/);
  const relativePath = path.relative(charactersDir, tsPath).replace(/\\/g, '/');
  const pathParts = relativePath.split('/');

  if (pathParts.length < 2) {
    return null;
  }

  const element = pathParts[0];
  const id = pathParts[pathParts.length - 1].replace(/\.ts$/, '');
  const url = urlMatch?.[1] || `https://library.keqingmains.com/characters/${element}/${id}`;
  const title = titleMatch?.[1] || `${id} | KQM TCL`;
  const response = await fetch(url, {
    headers: {
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
  }

  const html = await response.text();
  const $ = cheerio.load(html);

  const baseStatsHeading = getHeadingByText($, 'h2', 'Base Stats');
  const attacksHeading = getHeadingByText($, 'h2', 'Attacks');
  const framesHeading = getHeadingByText($, 'h2', 'Frames');
  const ascensionHeading = getHeadingByText($, 'h2', 'Ascension Passives');
  const constellationsHeading = getHeadingByText($, 'h2', 'Constellations');
  const icdHeading = getHeadingByText($, 'h2', 'ICD');

  const baseStats = parseBaseStats($, baseStatsHeading);
  const summary = extractSummary($);
  const weaponType = inferWeaponType($);
  const rarity = inferRarity(baseStats);

  const attackBlocks = parseBlocks($, attacksHeading);
  const attackText = attackBlocks.map((block) => [block.summary, ...block.notes].join(' ')).join(' ');
  const frameBlocks = parseFrames($, framesHeading);
  const ascensionPassives = parseBlocks($, ascensionHeading).map((block) => ({
    name: block.name,
    description: block.summary,
    notes: block.notes,
  }));
  const constellations = parseBlocks($, constellationsHeading).map((block) => ({
    name: block.name,
    description: block.summary,
    notes: block.notes,
  }));
  const icd = parseIcd($, icdHeading, attackText);

  const generated = {
    meta: {
      url,
      title,
      sourceFile: path.relative(baseDir, tsPath).replace(/\\/g, '/').replace(/\.ts$/, '.md'),
    },
    id,
    name: normalize($('h1').first().text()) || id,
    element,
    weaponType,
    rarity,
    summary: summary || undefined,
    baseStats,
    attacks: attackBlocks.map((block) => ({
      name: block.name,
      attackType: /burst/i.test(block.name) ? 'burst' : /skill/i.test(block.name) ? 'skill' : /charge|aim|normal|plunge/i.test(block.name) ? 'normal' : 'mixed',
      summary: block.summary,
      tables: block.tables,
      notes: block.notes,
    })),
    frames: frameBlocks,
    icd,
    ascensionPassives,
    constellations,
  };

  const importPath = path.relative(path.dirname(tsPath), typesImport).replace(/\\/g, '/');
  const exportName = `${id.replace(/-/g, '_')}Document`;
  const body = `import type { KqmCharacterDocument } from "${importPath}";\n\nexport const ${exportName}: KqmCharacterDocument = ${serializeDocument(generated)};`;

  await fs.writeFile(tsPath, body, 'utf8');
  return { id, weaponType, rarity, baseStats: baseStats.length };
}

async function main() {
  const allFiles = await loadCharacterFiles();
  const filtered = onlyPaths.length
    ? allFiles.filter((file) => onlyPaths.some((onlyPath) => path.resolve(file) === path.resolve(onlyPath)))
    : allFiles;

  const targets = filtered.slice(0, Number.isFinite(limit) ? limit : filtered.length);
  let processed = 0;

  for (const file of targets) {
    const result = await generateCharacterDocument(file);
    if (result) {
      processed += 1;
      console.log(`Generated ${result.id} (${result.weaponType}, rarity ${result.rarity}, ${result.baseStats} base rows)`);
    }
  }

  console.log(`Done. Processed ${processed} character document(s).`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});