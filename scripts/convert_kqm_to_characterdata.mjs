import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const baseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const charactersDir = path.join(baseDir, 'src', 'data', 'characters');
const outDir = path.join(baseDir, 'src', 'data', 'characters_converted');
const typesImport = path.join(baseDir, 'src', 'types', 'genshin.ts');
const TCL_RAW_BASE = 'https://raw.githubusercontent.com/KQM-git/TCL/master';

function normalize(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function sanitize(text) {
  if (!text) return '';
  let s = String(text);
  s = s.replace(/\[Details[^\]]*\][\s\S]*?\[\/Details\]/gi, '');
  s = s.replace(/\*\*/g, '');
  s = s.replace(/`/g, '');
  s = s.replace(/Click to expand/gi, '');
  s = s.replace(/https?:\/\/[\w\-./?=&%#]+/gi, '');
  s = s.replace(/\[[^\]]+\]\([^)]*\)/g, '');
  s = s.replace(/\(https?:[^)]+\)/gi, '');
  s = s.replace(/[•·]/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

function parseNumber(value) {
  const cleaned = normalize(String(value)).replace(/,/g, '');
  const number = Number.parseFloat(cleaned.replace(/[^0-9.-]/g, ''));
  return Number.isFinite(number) ? number : 0;
}

function parsePercentToDecimal(value) {
  const cleaned = normalize(String(value)).replace(/,/g, '');
  const number = Number.parseFloat(cleaned.replace('%', ''));
  return Number.isFinite(number) ? number / 100 : 0;
}

function toKey(value) {
  return sanitize(value)
    .replace(/[^a-z0-9]+/gi, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
}

function parseCompositeValue(raw) {
  const value = sanitize(raw);
  const parts = value.split('+').map((x) => x.trim()).filter(Boolean);
  let multiplier = 0;
  let flatValue;

  for (const part of parts) {
    if (/%/.test(part)) {
      multiplier += parsePercentToDecimal(part);
      continue;
    }
    const n = parseNumber(part);
    if (!Number.isFinite(n)) continue;
    if (flatValue === undefined) flatValue = n;
    else flatValue += n;
  }

  if (!parts.length) {
    if (/%/.test(value)) multiplier = parsePercentToDecimal(value);
    else flatValue = parseNumber(value);
  }

  return { multiplier, flatValue };
}

function getScalingFromText(label, talentDesc = '') {
  const s = `${sanitize(label)} ${sanitize(talentDesc)}`.toLowerCase();
  if (/max hp|\bhp\b/.test(s)) return 'hp';
  if (/\bdef\b/.test(s)) return 'def';
  if (/elemental mastery|\bem\b/.test(s)) return 'em';
  return 'atk';
}

function pickLevelIndex(values) {
  if (!Array.isArray(values) || values.length === 0) return -1;
  if (values.length >= 9) return 8;
  return values.length - 1;
}

function rowsToTalentRecord(talentTable, talentDesc = '') {
  const record = {};
  for (const row of talentTable || []) {
    const label = row?.name || 'value';
    const values = Array.isArray(row?.values) ? row.values : [];
    const idx = pickLevelIndex(values);
    if (idx < 0) continue;

    const raw = values[idx];
    const parsed = parseCompositeValue(raw);
    const key = toKey(label) || 'value';
    const scalingStat = getScalingFromText(label, talentDesc);

    const out = {
      multiplier: Number(parsed.multiplier.toFixed(6)),
      scalingStat,
    };

    if (parsed.flatValue !== undefined && parsed.flatValue !== 0) {
      out.flatValue = parsed.flatValue;
    }

    record[key] = out;
  }
  return record;
}

function parsePassiveEffects(text, name = '') {
  const t = sanitize(text);
  const effects = [];

  const findMaxPercent = () => {
    const maxMatch = t.match(/up to\s*(?:a\s*maximum\s*of\s*)?([0-9]+(?:\.[0-9]+)?)%/i);
    return maxMatch ? Number(maxMatch[1]) / 100 : undefined;
  };

  const perHp = t.match(/([0-9]+(?:\.[0-9]+)?)%\s*(?:per|for)\s*([0-9,\.]+)\s*(?:max\s*)?hp/i);
  if (perHp) {
    const pct = Number(perHp[1]) / 100;
    const unit = Number(perHp[2].replace(/,/g, '')) || 1;
    const ratio = pct / unit;
    const max = findMaxPercent();
    const target = /atk spd|atk speed|attack speed/i.test(t)
      ? 'atkSpeed'
      : /atk(?!\s*spd)/i.test(t)
      ? 'atk'
      : /shield/i.test(t)
      ? 'shield'
      : 'unknown';
    effects.push({ type: 'dynamic_buff', target, scalingSource: 'maxHp', ratio, unit, max });
  }

  const everyHp = t.match(/every\s*([0-9,\.]+)\s*(?:max\s*)?hp[\s\S]{0,40}?([0-9]+(?:\.[0-9]+)?)%/i);
  if (everyHp) {
    const unit = Number(everyHp[1].replace(/,/g, '')) || 1;
    const pct = Number(everyHp[2]) / 100;
    const ratio = pct / unit;
    const max = findMaxPercent();
    const target = /atk spd|atk speed|attack speed/i.test(t)
      ? 'atkSpeed'
      : /atk(?!\s*spd)/i.test(t)
      ? 'atk'
      : /shield/i.test(t)
      ? 'shield'
      : 'unknown';
    effects.push({ type: 'dynamic_buff', target, scalingSource: 'maxHp', ratio, unit, max });
  }

  const energy = t.match(/regain\s*([0-9]+(?:\.[0-9]+)?)\s*elemental\s*energy|gain[s]?\s*([0-9]+(?:\.[0-9]+)?)\s*energy/i);
  if (energy) effects.push({ type: 'energy_gain', value: Number(energy[1] || energy[2]) });

  const dur = t.match(/increase[s]?\s+(?:duration|duration of [^\s]+)\s+by\s*([0-9]+(?:\.[0-9]+)?)s/i);
  if (dur) effects.push({ type: 'duration_increase', seconds: Number(dur[1]) });

  const shield = t.match(/shield[^\d]*by\s*([0-9]+(?:\.[0-9]+)?)%/i);
  if (shield) effects.push({ type: 'shield_increase', value: Number(shield[1]) / 100 });

  const movement = t.match(/movement\s*spd\s*increased\s*by\s*([0-9]+(?:\.[0-9]+)?)%/i);
  if (movement) effects.push({ type: 'buff', target: 'movementSpeed', value: Number(movement[1]) / 100 });

  if (/benison/i.test(t)) {
    const stack = t.match(/grant\s+[^\d]*([0-9]+(?:\.[0-9]+)?)\s*benison\s*stacks?/i);
    const cd = t.match(/once every\s*([0-9]+(?:\.[0-9]+)?)s/i);
    if (stack) {
      effects.push({ type: 'stack_gain', stack: 'benison', value: Number(stack[1]), cooldown: cd ? Number(cd[1]) : undefined });
    }
  }

  if (!effects.length && t) effects.push({ type: 'note', name: sanitize(name), text: t });
  return effects;
}

function mapBuffTarget(text) {
  const t = sanitize(text).toLowerCase();
  if (/critical\s*rate|crit\s*rate/.test(t)) return 'crit_rate';
  if (/critical\s*dmg|crit\s*dmg|crit\s*damage/.test(t)) return 'crit_dmg';
  if (/energy\s*recharge/.test(t)) return 'energy_regen';
  if (/flat\s*atk|base\s*atk/.test(t)) return 'flat_atk';
  if (/flat\s*hp/.test(t)) return 'flat_hp';
  if (/\bhp\b|max\s*hp/.test(t)) return 'hp_p';
  if (/\bdef\b/.test(t)) return 'def_p';
  if (/\batk\b/.test(t)) return 'atk_p';
  if (/all\s*elemental\s*dmg|dmg\s*bonus|damage\s*bonus|increased\s*dmg/.test(t)) return 'dmg_bonus_all';
  if (/pyro\s*dmg|hydro\s*dmg|electro\s*dmg|cryo\s*dmg|anemo\s*dmg|geo\s*dmg|dendro\s*dmg/.test(t)) return 'elemental_dmg_bonus';
  return null;
}

function mapElement(text) {
  const t = sanitize(text).toLowerCase();
  if (/pyro/.test(t)) return 'pyro';
  if (/hydro/.test(t)) return 'hydro';
  if (/electro/.test(t)) return 'electro';
  if (/cryo/.test(t)) return 'cryo';
  if (/anemo/.test(t)) return 'anemo';
  if (/geo/.test(t)) return 'geo';
  if (/dendro/.test(t)) return 'dendro';
  return null;
}

function parseConstellationEffects(text, level) {
  const t = sanitize(text);
  const effects = [];

  const fanfareGain = t.match(/gain\s*([0-9]+(?:\.[0-9]+)?)\s*fanfare/i);
  const fanfareLimit = t.match(/fanfare\s*limit\s*(?:is\s*)?(?:increased\s*by|to)\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (fanfareGain || fanfareLimit) {
    effects.push({
      type: 'resource_bonus',
      target: 'dmg_bonus_all',
      value: Number(fanfareGain?.[1] || 0),
      cap: Number(fanfareLimit?.[1] || 0),
      resource: 'fanfare',
    });
  }

  if (level === 3 || level === 5) {
    const talentTarget = /let the people rejoice|hour of burning skies|radiant psalter|elemental burst/i.test(t)
      ? 'burst'
      : 'skill';
    return [{ type: 'talent_level_boost', value: 3, target: talentTarget }];
  }

  const energy = t.match(/restore\s*([0-9]+(?:\.[0-9]+)?)\s*energy|regain\s*([0-9]+(?:\.[0-9]+)?)\s*elemental\s*energy|(\d+(?:\.[0-9]+)?)\s*energy/i);
  if (energy) {
    effects.push({ type: 'energy_restore', value: Number(energy[1] || energy[2] || energy[3]) });
  }

  const flatAtk = t.match(/base\s*atk\s*(?:is\s*)?(?:increased|increase[sd]?)\s*by\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (flatAtk) {
    effects.push({ type: 'buff', target: 'flat_atk', value: Number(flatAtk[1]) });
  }

  const dynamicFromAtkRegex = /([0-9]+(?:\.[0-9]+)?)%\s*of\s*(?:her\s*|their\s*|[a-z]+'s\s*)?atk[\s\S]{0,48}?(?:dmg|damage)/gi;
  for (const m of t.matchAll(dynamicFromAtkRegex)) {
    effects.push({
      type: 'dynamic_buff',
      target: 'dmg_bonus_all',
      scalingSource: 'atk',
      ratio: Number(m[1]) / 100,
      unit: 1,
      max: null,
    });
  }

  const atkPercent = t.match(/(?:gains?|gain|increased?|increase[sd]?)\s*([0-9]+(?:\.[0-9]+)?)%\s*atk|atk\s*(?:is\s*)?(?:increased|increase[sd]?)\s*by\s*([0-9]+(?:\.[0-9]+)?)%/i);
  if (atkPercent) {
    effects.push({ type: 'buff', target: 'atk_p', value: Number(atkPercent[1] || atkPercent[2]) / 100 });
  }

  const defShred = t.match(/(?:opponents'?\s*)?def\s*(?:is\s*)?(?:decreased|decrease[sd]?)\s*by\s*([0-9]+(?:\.[0-9]+)?)%/i);
  if (defShred) {
    effects.push({ type: 'buff', target: 'def_p', value: -Number(defShred[1]) / 100 });
  }

  const dur = t.match(/increase[s]?\s+duration\s+by\s*([0-9]+(?:\.[0-9]+)?)s/i);
  if (dur) effects.push({ type: 'duration_increase', seconds: Number(dur[1]) });
  const lasts = t.match(/lasts\s*([0-9]+(?:\.[0-9]+)?)\s*(?:more\s*)?seconds?/i);
  if (lasts) effects.push({ type: 'duration_increase', seconds: Number(lasts[1]) });

  const atkSpeed = t.match(/atk\s*spd[^\d]*([0-9]+(?:\.[0-9]+)?)%/i);
  if (atkSpeed) effects.push({ type: 'buff', target: 'dmg_bonus_all', value: Number(atkSpeed[1]) / 100 });

  const shieldStrength = t.match(/([0-9]+(?:\.[0-9]+)?)%\s*increased\s*shield\s*strength/i);
  if (shieldStrength) effects.push({ type: 'buff', target: 'dmg_bonus_all', value: Number(shieldStrength[1]) / 100 });

  const resShred = t.match(/(?:decrease|reduce)\s*(?:the\s*)?(pyro|hydro|electro|cryo|anemo|geo|dendro)\s*res(?:istance)?\s*by\s*([0-9]+(?:\.[0-9]+)?)%/i);
  if (resShred) {
    effects.push({ type: 'res_shred', element: resShred[1].toLowerCase(), value: Number(resShred[2]) / 100 });
  }

  const hpRestore = t.match(/restore\s+their\s+hp\s+to\s+([0-9]+(?:\.[0-9]+)?)%/i);
  if (hpRestore) effects.push({ type: 'heal', mode: 'max_percent', value: Number(hpRestore[1]) / 100 });

  if (/revive/i.test(t)) effects.push({ type: 'revive', value: true });

  const dynamicDamage = t.match(/(?:damage|dmg)\s*(?:is\s*)?(?:also\s*)?(?:increased|increase[sd]?|further increased)\s*by\s*(?:an\s*amount\s*equivalent\s*to\s*)?([0-9]+(?:\.[0-9]+)?)%\s*of\s*(?:her\s*|their\s*|[a-z]+'s\s*)?(max\s*hp|atk|def)/i);
  if (dynamicDamage) {
    const source = /hp/i.test(dynamicDamage[2]) ? 'max_hp' : /def/i.test(dynamicDamage[2]) ? 'def' : 'atk';
    effects.push({
      type: 'dynamic_buff',
      target: 'dmg_bonus_all',
      scalingSource: source,
      ratio: Number(dynamicDamage[1]) / 100,
      unit: 1,
      max: null,
    });
  }

  const fanfareDynamic = t.match(/each\s*point\s*of\s*fanfare[\s\S]*?increase\s*[^.]*max\s*hp\s*by\s*([0-9]+(?:\.[0-9]+)?)%[\s\S]*?maximum\s*max\s*hp\s*increase\s*is\s*([0-9]+(?:\.[0-9]+)?)%/i);
  if (fanfareDynamic) {
    effects.push({
      type: 'dynamic_buff',
      target: 'hp_p',
      scalingSource: 'max_hp',
      ratio: Number(fanfareDynamic[1]) / 100,
      unit: 1,
      max: Number(fanfareDynamic[2]) / 100,
    });
  }

  const genericPct = t.match(/([0-9]+(?:\.[0-9]+)?)%/);
  if (genericPct && !effects.some((e) => e.type === 'dynamic_buff')) {
    const target = mapBuffTarget(t);
    if (target && !effects.some((e) => (e.type === 'buff' || e.type === 'dynamic_buff') && e.target === target)) {
      const pctValue = Number(genericPct[1]) / 100;
      if (pctValue > 1 && target !== 'dmg_bonus_all') return effects;
      const element = mapElement(t);
      if (target === 'elemental_dmg_bonus' && element) {
        effects.push({ type: 'buff', target, element, value: pctValue });
      } else {
        effects.push({ type: 'buff', target, value: pctValue });
      }
    }
  }

  if (!effects.length) {
    const unresolvedPercent = t.match(/([0-9]+(?:\.[0-9]+)?)%/);
    if (unresolvedPercent) {
      effects.push({ type: 'buff', target: 'dmg_bonus_all', value: Number(unresolvedPercent[1]) / 100 });
    } else {
      const unresolvedNumber = t.match(/([0-9]+(?:\.[0-9]+)?)/);
      if (unresolvedNumber) {
        effects.push({ type: 'buff', target: 'flat_atk', value: Number(unresolvedNumber[1]) });
      } else {
        effects.push({ type: 'note', text: t });
      }
    }
  }
  return effects;
}

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (entry.isFile() && full.endsWith('.ts')) files.push(full);
  }
  return files;
}

function extractJsonFromTs(content) {
  const m = content.match(/=\s*(\{[\s\S]*\})\s*;?\s*$/m);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    try {
      const cleaned = m[1]
        .replace(/\/\/.*$/gm, '')
        .replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}

function pickBaseStats(baseStats) {
  if (!Array.isArray(baseStats) || !baseStats.length) return null;
  const first = baseStats[0] || {};
  const row = baseStats.find((r) => r.level >= 90) || baseStats[baseStats.length - 1];

  let ascensionStat = row.specialStat?.name || '';
  let ascensionValue = row.specialStat?.value ? Number(row.specialStat.value) / 100 : 0;

  if (!ascensionStat) {
    const critRateDelta = Number(row.critRate || 0) - Number(first.critRate || 0);
    const critDmgDelta = Number(row.critDamage || 0) - Number(first.critDamage || 0);
    if (critRateDelta > 0) {
      ascensionStat = 'CRIT Rate';
      ascensionValue = critRateDelta / 100;
    } else if (critDmgDelta > 0) {
      ascensionStat = 'CRIT DMG';
      ascensionValue = critDmgDelta / 100;
    }
  }

  return {
    hp: Number(row.hp || 0),
    atk: Number(row.atk || 0),
    def: Number(row.def || 0),
    ascensionStat,
    ascensionValue,
  };
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function fetchTclCharacterJson(metaUrl) {
  const pagePath = String(metaUrl || '').replace(/^https:\/\/library\.keqingmains\.com\//, '');
  if (!pagePath) return null;

  const mdRes = await fetch(`${TCL_RAW_BASE}/docs/${pagePath}.md`);
  if (!mdRes.ok) return null;
  const markdown = await mdRes.text();
  const importMatch = markdown.match(/import\s+char\s+from\s+'@site\/src\/data\/characters\/([^']+)\.json'/i);
  if (!importMatch) return null;

  const charJsonPath = importMatch[1];
  const jsonRes = await fetch(`${TCL_RAW_BASE}/src/data/characters/${charJsonPath}.json`);
  if (!jsonRes.ok) return null;
  return jsonRes.json();
}

function buildTalentsFromTcl(tclJson, fallbackDocAttacks = []) {
  const talents = { normal: {}, skill: {}, burst: {} };
  const skill = tclJson?.skill || {};

  for (const block of Array.isArray(skill.talents) ? skill.talents : []) {
    const desc = sanitize(block?.desc || '');
    const target = /normal attack/i.test(desc) ? 'normal' : 'skill';
    Object.assign(talents[target], rowsToTalentRecord(block?.talentTable || [], desc));
  }

  if (skill.ult) {
    Object.assign(talents.burst, rowsToTalentRecord(skill.ult.talentTable || [], skill.ult.desc || ''));
  }

  if (Object.keys(talents.normal).length || Object.keys(talents.skill).length || Object.keys(talents.burst).length) {
    return talents;
  }

  for (const block of fallbackDocAttacks || []) {
    for (const table of block.tables || []) {
      const headers = table.headers || [];
      const chosenHeader = headers.find((h) => /lv\.?\s*9/i.test(h)) || headers[headers.length - 1];
      for (const row of table.rows || []) {
        const label = row.label || 'value';
        const raw = chosenHeader ? row.values?.[chosenHeader] : Object.values(row.values || {}).pop();
        if (!raw) continue;
        const parsed = parseCompositeValue(raw);
        talents.normal[toKey(label) || 'value'] = {
          multiplier: Number(parsed.multiplier.toFixed(6)),
          scalingStat: getScalingFromText(label),
          ...(parsed.flatValue ? { flatValue: parsed.flatValue } : {}),
        };
      }
    }
  }

  return talents;
}

function buildPassivesFromTcl(tclJson, fallback = []) {
  const raw = Array.isArray(tclJson?.skill?.passive) ? tclJson.skill.passive : [];
  if (!raw.length) {
    return Array.isArray(fallback)
      ? fallback.map((p) => ({
          name: sanitize(p?.name || 'Passive'),
          type: 'ascension',
          description: sanitize((p?.description || '') + ' ' + ((p?.notes || []).join(' ')),
          ),
          effects: parsePassiveEffects((p?.description || '') + ' ' + ((p?.notes || []).join(' ')), p?.name || 'Passive'),
        }))
      : [];
  }

  return raw.map((p) => ({
    name: sanitize(p?.name || 'Passive'),
    type: p?.minAscension === 0 ? 'utility' : 'ascension',
    description: sanitize(p?.desc || ''),
    effects: parsePassiveEffects(p?.desc || '', p?.name || 'Passive'),
  }));
}

function buildConstellationsFromTcl(tclJson, fallback = []) {
  const raw = Array.isArray(tclJson?.skill?.constellations) ? tclJson.skill.constellations : [];
  const list = raw.length
    ? raw.map((c, idx) => ({
        level: idx + 1,
        name: sanitize(c?.name || `C${idx + 1}`),
        description: sanitize(c?.desc || ''),
      }))
    : Array.isArray(fallback)
    ? fallback.map((c, idx) => ({
        level: idx + 1,
        name: sanitize(c?.name || `C${idx + 1}`),
        description: sanitize((c?.description || '') + ' ' + ((c?.notes || []).join(' ')),
        ),
      }))
    : [];

  return list.map((c) => ({
    level: c.level,
    name: c.name,
    effects: parseConstellationEffects(c.description, c.level),
  }));
}

function toTsExport(symbolName, obj, importPath) {
  return `import type { CharacterData } from "${importPath}";\n\nexport const ${symbolName}: CharacterData = ${JSON.stringify(obj, null, 2)};\n`;
}

async function main() {
  const files = await walk(charactersDir);
  await ensureDir(outDir);

  const report = [];
  const duplicateCandidates = [];

  for (const file of files) {
    try {
      const rel = path.relative(charactersDir, file).replace(/\\/g, '/');
      const parts = rel.split('/');
      if (parts.length < 2) continue;

      const element = parts[0];
      const id = parts[parts.length - 1].replace(/\.ts$/, '');
      const content = await fs.readFile(file, 'utf8');
      const doc = extractJsonFromTs(content);

      if (!doc) {
        report.push({ file: rel, status: 'failed_parse' });
        continue;
      }

      const isKqmShape = Boolean(doc?.meta?.url) || Array.isArray(doc?.baseStats) || Array.isArray(doc?.attacks);
      if (!isKqmShape) {
        report.push({ file: rel, status: 'skipped_non_kqm' });
        continue;
      }

      let tclJson = null;
      try {
        tclJson = await fetchTclCharacterJson(doc.meta?.url || '');
      } catch {
        tclJson = null;
      }

      const out = {
        id: doc.id || id,
        name: doc.name || id,
        element: doc.element || element,
        weaponType: doc.weaponType || doc.weapon || 'unknown',
        rarity: (tclJson?.star || doc.rarity || 5) === 4 ? 4 : 5,
        baseStats: pickBaseStats(doc.baseStats || []) || { hp: 0, atk: 0, def: 0, ascensionStat: '', ascensionValue: 0 },
        talents: buildTalentsFromTcl(tclJson, doc.attacks || []),
        passives: buildPassivesFromTcl(tclJson, doc.ascensionPassives || []),
        constellations: buildConstellationsFromTcl(tclJson, doc.constellations || []),
      };

      const outDirForFile = path.dirname(file);
      await ensureDir(outDirForFile);
      const symbolName = `${id.replace(/-/g, '_')}Data`;
      const importPath = path.relative(outDirForFile, typesImport).replace(/\\/g, '/');
      const ts = toTsExport(symbolName, out, importPath);

      await fs.writeFile(file, ts, 'utf8');
      report.push({ file: rel, status: 'converted_overwritten', out: path.relative(baseDir, file) });
      console.log(`Converted and overwrote ${rel} -> ${path.relative(baseDir, file)}`);

      const duplicateFlat = path.join(charactersDir, element, `${id}.ts`);
      if (duplicateFlat !== file) duplicateCandidates.push(duplicateFlat);
    } catch (error) {
      report.push({ file, status: 'error', error: String(error) });
      console.error('Error converting', file, error);
    }
  }

  for (const duplicateFlat of [...new Set(duplicateCandidates)]) {
    try {
      await fs.unlink(duplicateFlat);
      console.log(`Removed duplicate file ${path.relative(baseDir, duplicateFlat)}`);
    } catch {
      // ignore
    }
  }

  const reportPath = path.join(outDir, 'conversion_report.json');
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2), 'utf8');
  console.log(`Conversion complete. Report: ${path.relative(baseDir, reportPath)}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
