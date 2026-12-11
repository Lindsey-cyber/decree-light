#!/usr/bin/env node
// Validate js/content/*.js against docs/SPEC.md. No dependencies.
// Usage: node tools/validate-content.js   (exit code 1 on any error)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '..', 'js', 'content');
const FILES = ['world', 'princes', 'decrees', 'events', 'banquets', 'north', 'endings', 'rumors'];
const errors = [];
const warns = [];
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);

// Browser-like global: window starts as {} and is the global object, so bare `DATA` resolves like in a page.
const ctx = {};
vm.createContext(ctx);
ctx.window = ctx;
for (const f of FILES) {
  const p = path.join(DIR, f + '.js');
  if (!fs.existsSync(p)) { err(`missing file ${f}.js`); continue; }
  const src = fs.readFileSync(p, 'utf8');
  if (!/^(\/\/[^\n]*\n)*window\.DATA = window\.DATA \|\| \{\};/.test(src)) err(`${f}.js must start with window.DATA = window.DATA || {};`);
  try { vm.runInContext(src, ctx, { filename: p }); } catch (e) { err(`${f}.js: ${e.message}`); }
}
const DATA = ctx.window.DATA || {};

const P = ['p1', 'p2', 'p3', 'p4', 'p5'];
const N = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'];
const PEOPLE = P.concat(N);
const TAGS = ['gift', 'tryst', 'punish', 'exile', 'cover_for', 'betray', 'bribe', 'affair', 'plot', 'side_with', 'north'];
const EFFECT_KEYS = ['trust', 'fear', 'ears', 'silver', 'favor', 'prospect', 'flags', 'unflags', 'lever', 'pretext', 'reveal', 'memory', 'disappoint', 'addDecree'];
const COND_KEYS = ['night', 'flags', 'notFlags', 'present', 'stat', 'favor', 'prospect', 'lever', 'noLever'];
const STATS = ['trust', 'fear', 'ears', 'silver'];
const DTYPES = ['en', 'chong', 'fa', 'qian'];
const GRADES = ['copper', 'silver', 'gold'];
const NORTH_FLAGS = ['p1_army', 'p2_paid', 'p5_defected', 'p5_peace', 'p3_dead'].concat(P.map((p) => 'north_' + p));

const isStr = (s) => typeof s === 'string' && s.trim().length > 0;
const isNum = (n) => typeof n === 'number' && isFinite(n);
const len = (s) => [...String(s)].length;
const cmpRe = /^(>=|<=|>|<|==|=)\s*-?\d+$/;

// banned AI-isms (warn only)
const CLICHE = ['命运的齿轮', '空气仿佛凝固', '眼中闪过一丝', '嘴角勾起一抹', '不禁', '仿佛整个世界', '心中一凛', '意味深长'];
function scanCliche(where, s) { for (const c of CLICHE) if (String(s).includes(c)) warn(`${where}: cliche「${c}」`); }
function walkStrings(o, where, fn) {
  if (typeof o === 'string') fn(where, o);
  else if (Array.isArray(o)) o.forEach((x, i) => walkStrings(x, `${where}[${i}]`, fn));
  else if (o && typeof o === 'object') for (const k in o) walkStrings(o[k], `${where}.${k}`, fn);
}

const flagsSet = new Set();      // flags set by any effects
const flagsUsed = [];            // [where, flag] used in cond

function checkEffects(e, where, opts) {
  opts = opts || {};
  if (!e || typeof e !== 'object' || Array.isArray(e)) { err(`${where}: effects must be object`); return { gain: 0, cost: 0 }; }
  let gain = 0; let cost = 0;
  for (const k of Object.keys(e)) {
    if (!EFFECT_KEYS.includes(k)) { err(`${where}: unknown effect key "${k}"`); continue; }
    const v = e[k];
    if (STATS.includes(k)) {
      if (!isNum(v)) err(`${where}.${k}: must be number`);
      else if (Math.abs(v) > 25) err(`${where}.${k}: magnitude ${v} > 25`);
      else if (k === 'fear') { gain++; cost++; } else if (v > 0) gain++; else if (v < 0) cost++;
    } else if (k === 'favor' || k === 'prospect') {
      if (!v || typeof v !== 'object') { err(`${where}.${k}: must be object`); continue; }
      for (const id of Object.keys(v)) {
        if (!(k === 'favor' ? PEOPLE : P).includes(id)) err(`${where}.${k}: bad id ${id}`);
        if (!isNum(v[id])) err(`${where}.${k}.${id}: must be number`);
        else if (Math.abs(v[id]) > 25) err(`${where}.${k}.${id}: magnitude > 25`);
        else if (v[id] > 0) gain++; else if (v[id] < 0) cost++;
      }
    } else if (k === 'flags' || k === 'unflags') {
      if (!Array.isArray(v) || !v.every((f) => /^[a-z0-9_]+$/.test(f))) err(`${where}.${k}: must be snake_case string array`);
      else if (k === 'flags') v.forEach((f) => flagsSet.add(f));
    } else if (k === 'lever' || k === 'pretext') {
      if (!P.includes(v)) err(`${where}.${k}: bad prince id ${v}`); else gain++;
    } else if (k === 'reveal') {
      if (!v || typeof v !== 'object') { err(`${where}.reveal: must be object`); continue; }
      for (const id of Object.keys(v)) {
        if (!P.includes(id)) err(`${where}.reveal: bad id ${id}`);
        if (!['weak', 'secret'].includes(v[id])) err(`${where}.reveal.${id}: must be weak|secret`);
      }
      gain++;
    } else if (k === 'memory') {
      if (!v || !TAGS.includes(v.tag)) err(`${where}.memory: bad tag ${v && v.tag}`);
      if (!v || !PEOPLE.includes(v.subject)) err(`${where}.memory: bad subject ${v && v.subject}`);
      if (!v || !Array.isArray(v.witnesses) || !v.witnesses.every((w) => PEOPLE.includes(w))) err(`${where}.memory: bad witnesses`);
    } else if (k === 'disappoint') {
      if (v !== 1) err(`${where}.disappoint must be 1`); cost++;
    } else if (k === 'addDecree') {
      if (!DTYPES.includes(v)) err(`${where}.addDecree: bad type ${v}`); cost++;
    }
  }
  if (opts.balanced && (!gain || !cost)) err(`${where}: choice needs both a gain and a cost (gain=${gain}, cost=${cost})`);
  return { gain, cost };
}

function checkCond(c, where) {
  if (!c || typeof c !== 'object') { err(`${where}: cond must be object`); return; }
  for (const k of Object.keys(c)) {
    if (!COND_KEYS.includes(k)) { err(`${where}: unknown cond key "${k}"`); continue; }
    const v = c[k];
    if (k === 'night') { if (!Array.isArray(v) || v.length !== 2 || !(v[0] >= 1 && v[1] <= 7 && v[0] <= v[1])) err(`${where}.night: must be [a,b] within 1..7`); }
    else if (k === 'flags' || k === 'notFlags') { if (!Array.isArray(v)) err(`${where}.${k}: array`); else if (k === 'flags') v.forEach((f) => flagsUsed.push([where, f])); }
    else if (k === 'present') { if (!Array.isArray(v) || !v.every((x) => PEOPLE.includes(x))) err(`${where}.present: bad ids`); }
    else if (k === 'stat') { for (const s in v) { if (!STATS.includes(s)) err(`${where}.stat: bad stat ${s}`); if (!cmpRe.test(String(v[s]))) err(`${where}.stat.${s}: bad comparator ${v[s]}`); } }
    else if (k === 'favor' || k === 'prospect') { for (const id in v) { if (!(k === 'favor' ? PEOPLE : P).includes(id)) err(`${where}.${k}: bad id ${id}`); if (!cmpRe.test(String(v[id]))) err(`${where}.${k}.${id}: bad comparator`); } }
    else if (k === 'lever' || k === 'noLever') { if (!P.includes(v)) err(`${where}.${k}: bad id`); }
  }
}

// ---------- world ----------
const W = DATA.world;
if (!W) err('DATA.world missing');
else {
  if (W.title !== '懿旨·一局七夜') err('world.title');
  if (!Array.isArray(W.prologue) || W.prologue.length < 3 || W.prologue.length > 5) err('world.prologue must have 3–5 paragraphs');
  else W.prologue.forEach((s, i) => { if (!isStr(s)) err(`prologue[${i}] empty`); else if (len(s) > 80) err(`prologue[${i}] > 80 chars (${len(s)})`); });
  if (!W.taihou || !isStr(W.taihou.name) || !isStr(W.taihou.desc)) err('world.taihou');
  if (!W.emperor || !isStr(W.emperor.desc)) err('world.emperor');
  if (!W.player || !isStr(W.player.title) || !isStr(W.player.desc)) err('world.player');
  if (!Array.isArray(W.nightNames) || W.nightNames.length !== 7) err('world.nightNames must have 7');
  if (!Array.isArray(W.dusk) || W.dusk.length < 7) err('world.dusk ≥7');
  if (!Array.isArray(W.dawn) || W.dawn.length < 7) err('world.dawn ≥7');
  const NPC_SK = { n1: ['copper', 'p5'], n2: ['copper', 'p3'], n3: ['copper', 'p2'], n4: ['silver', 'p4'], n5: ['silver', 'p1'], n6: ['silver', 'p2'], n7: ['silver', 'p3'] };
  for (const id of N) {
    const n = W.npcs && W.npcs[id];
    if (!n) { err(`world.npcs.${id} missing`); continue; }
    for (const k of ['name', 'role', 'desc', 'voice']) if (!isStr(n[k])) err(`world.npcs.${id}.${k}`);
    if (n.grade !== NPC_SK[id][0]) err(`world.npcs.${id}.grade must be ${NPC_SK[id][0]}`);
    if (n.patron !== NPC_SK[id][1]) err(`world.npcs.${id}.patron must be ${NPC_SK[id][1]}`);
  }
}

// ---------- princes ----------
const PR = DATA.princes;
if (!PR) err('DATA.princes missing');
else {
  const surnames = new Set();
  for (const id of P) {
    const p = PR[id];
    if (!p) { err(`princes.${id} missing`); continue; }
    for (const k of ['name', 'short', 'mother', 'identity', 'look', 'item', 'voice', 'ambition', 'attitude', 'quote']) if (!isStr(p[k])) err(`princes.${id}.${k}`);
    if (isStr(p.name)) surnames.add(p.name[0]);
    if (!isNum(p.age)) err(`princes.${id}.age`);
    if (!p.weak || !isStr(p.weak.text)) err(`princes.${id}.weak.text`);
    if (!p.weak || !Array.isArray(p.weak.keywords) || p.weak.keywords.length < 3 || p.weak.keywords.length > 6 || !p.weak.keywords.every(isStr)) err(`princes.${id}.weak.keywords must be 3–6 strings`);
    if (!p.secret || !isStr(p.secret.text)) err(`princes.${id}.secret.text`);
    const r = (a) => Array.isArray(a) && a.length === 2 && a.every(isNum) && a[0] <= a[1] && a[0] >= 0 && a[1] <= 100;
    if (!p.init || !r(p.init.favor) || !r(p.init.prospect)) err(`princes.${id}.init ranges`);
  }
  if (surnames.size !== 1) err('princes must share one surname');
}

// ---------- decrees ----------
const DC = DATA.decrees;
if (!DC) err('DATA.decrees missing');
else {
  for (const t of DTYPES) for (const g of GRADES) {
    const a = DC.flavor && DC.flavor[t] && DC.flavor[t][g];
    if (!Array.isArray(a) || a.length < 2 || !a.every(isStr)) err(`decrees.flavor.${t}.${g} needs ≥2 lines`);
  }
  for (const t of DTYPES) if (!DC.done || !Array.isArray(DC.done[t]) || DC.done[t].length < 3) err(`decrees.done.${t} ≥3`);
  if (!Array.isArray(DC.expire) || DC.expire.length < 4) err('decrees.expire ≥4');
  if (!Array.isArray(DC.swap) || DC.swap.length < 2) err('decrees.swap ≥2');
}

// ---------- events ----------
const EVS = DATA.events;
const stats = { per: {}, lever: 0, memory: 0, chain: 0, north: 0 };
if (!Array.isArray(EVS)) err('DATA.events must be array');
else {
  const ids = new Set();
  for (const ev of EVS) {
    const w = `event ${ev.id}`;
    if (!isStr(ev.id) || ids.has(ev.id)) err(`${w}: missing/duplicate id`); ids.add(ev.id);
    if (!PEOPLE.includes(ev.who) && ev.who !== 'taihou') err(`${w}: bad who ${ev.who}`);
    stats.per[ev.who] = (stats.per[ev.who] || 0) + 1;
    if (!isStr(ev.title)) err(`${w}: title`);
    if (!isStr(ev.text)) err(`${w}: text`); else if (len(ev.text) < 60 || len(ev.text) > 140) warn(`${w}: text length ${len(ev.text)} (spec 60–140)`);
    checkCond(ev.cond || {}, `${w}.cond`);
    if (!Array.isArray(ev.choices) || ev.choices.length < 2 || ev.choices.length > 3) { err(`${w}: needs 2–3 choices`); continue; }
    let hasLever = false; let hasMem = false;
    ev.choices.forEach((c, i) => {
      const cw = `${w}.choices[${i}]`;
      if (!isStr(c.label)) err(`${cw}.label`);
      if (!isStr(c.hint)) err(`${cw}.hint`);
      if (!isStr(c.result)) err(`${cw}.result`); else if (len(c.result) > 60) warn(`${cw}.result ${len(c.result)} chars (spec ≤60)`);
      checkEffects(c.effects, `${cw}.effects`, { balanced: true });
      if (c.effects && (c.effects.lever || c.effects.pretext)) hasLever = true;
      if (c.effects && c.effects.memory) hasMem = true;
    });
    if (hasLever) stats.lever++;
    if (hasMem) stats.memory++;
    const cf = (ev.cond && ev.cond.flags) || [];
    if (cf.some((f) => NORTH_FLAGS.includes(f))) {
      stats.north++;
      if (!ev.cond.night || ev.cond.night[0] < 4) err(`${w}: north-gated event must have night ≥4`);
    } else if (cf.length) stats.chain++;
  }
  for (const id of P) if ((stats.per[id] || 0) < 5) err(`events: ${id} has ${stats.per[id] || 0} (<5)`);
  const npcN = N.reduce((s, id) => s + (stats.per[id] || 0), 0);
  if (npcN < 8) err(`events: NPCs total ${npcN} (<8)`);
  if ((stats.per.taihou || 0) < 3) err('events: taihou <3');
  if (EVS.length < 40) err(`events: ${EVS.length} (<40)`);
  if (stats.lever < 10) err(`events: only ${stats.lever} give lever/pretext (<10)`);
  if (stats.memory < 8) err(`events: only ${stats.memory} create memory (<8)`);
  if (stats.chain < 4 || stats.chain > 6) err(`events: ${stats.chain} flag-chain events (need 4–6)`);
  if (stats.north < 3) err(`events: only ${stats.north} north-gated events`);
}

// ---------- banquets ----------
const BQ = DATA.banquets;
const MEM_KEYS = TAGS.concat(['self_punish', 'self_gift']);
const FREE_KEYS = ['threaten', 'flatter', 'probe', 'bribe', 'evil_ok', 'evil_fail', 'seduce_ok', 'seduce_fail', 'loyal', 'silence', 'other'];
const rounds = {};
if (!BQ) err('DATA.banquets missing');
else for (const id of P) {
  const b = BQ[id]; const w = `banquets.${id}`;
  if (!b) { err(`${w} missing`); continue; }
  if (!isStr(b.setting)) err(`${w}.setting`);
  for (const k of ['cold', 'neutral', 'warm']) if (!b.intro || !isStr(b.intro[k])) err(`${w}.intro.${k}`);
  if (!Array.isArray(b.rounds) || b.rounds.length < 7) err(`${w}.rounds ≥7`);
  rounds[id] = (b.rounds || []).length;
  (b.rounds || []).forEach((r, i) => {
    if (!isStr(r.line)) err(`${w}.rounds[${i}].line`);
    if (!Array.isArray(r.options) || r.options.length !== 3) { err(`${w}.rounds[${i}] needs exactly 3 options`); return; }
    r.options.forEach((o, j) => {
      const ow = `${w}.rounds[${i}].options[${j}]`;
      if (!isStr(o.label)) err(`${ow}.label`); else if (len(o.label) > 20) err(`${ow}.label > 20 chars`);
      if (!isStr(o.reply)) err(`${ow}.reply`);
      checkEffects(o.effects, `${ow}.effects`, { balanced: true });
    });
  });
  for (const k of MEM_KEYS) {
    const s = b.memory && b.memory[k];
    if (!isStr(s)) { err(`${w}.memory.${k} missing`); continue; }
    if (TAGS.includes(k) && !s.includes('{subject}')) err(`${w}.memory.${k} lacks {subject}`);
    if (!s.includes('{ago}')) err(`${w}.memory.${k} lacks {ago}`);
    const bad = s.match(/\{(?!subject\}|ago\})[^}]*\}/); if (bad) err(`${w}.memory.${k}: unknown placeholder ${bad[0]}`);
  }
  for (const k of FREE_KEYS) if (!b.free || !isStr(b.free[k])) err(`${w}.free.${k}`);
  if (!isStr(b.breakLine)) err(`${w}.breakLine`); else if (len(b.breakLine) < 30 || len(b.breakLine) > 90) warn(`${w}.breakLine length ${len(b.breakLine)}`);
  if (!b.outro || !isStr(b.outro.good) || !isStr(b.outro.bad)) err(`${w}.outro`);
}

// ---------- north ----------
const NO = DATA.north;
if (!NO) err('DATA.north missing');
else {
  if (!isStr(NO.text)) err('north.text');
  for (const id of ['p1', 'p2', 'p3', 'p4']) { const o = NO.outcome && NO.outcome[id]; if (!o || !isStr(o.pick) || !isStr(o.text)) err(`north.outcome.${id}`); }
  const o5 = NO.outcome && NO.outcome.p5;
  if (!o5 || !isStr(o5.pick) || !isStr(o5.ok) || !isStr(o5.fail)) err('north.outcome.p5 needs pick/ok/fail');
  for (const id of ['p1', 'p2', 'p4']) if (!NO.returns || !isStr(NO.returns[id])) err(`north.returns.${id}`);
}

// ---------- endings ----------
const END_IDS = ['trust_zero', 'trust_max', 'fear_zero', 'fear_max', 'ears_zero', 'ears_max', 'silver_zero', 'silver_max', 'cold', 'coup', 'regent', 'flee', 'crown_p1', 'crown_p2', 'crown_p3', 'crown_p4', 'crown_p5'];
const EN = DATA.endings;
if (!EN) err('DATA.endings missing');
else {
  for (const k of Object.keys(EN)) if (!END_IDS.includes(k)) err(`endings: unexpected id ${k}`);
  for (const k of END_IDS) {
    const e = EN[k]; const w = `endings.${k}`;
    if (!e) { err(`${w} missing`); continue; }
    if (!isStr(e.title) || len(e.title) !== 4) err(`${w}.title must be 4 chars`);
    if (!isStr(e.verse)) err(`${w}.verse`);
    if (!isStr(e.hint)) err(`${w}.hint`);
    if (!e.memory || !isStr(e.memory.name) || !isStr(e.memory.text)) err(`${w}.memory`);
    if (k.startsWith('crown_')) {
      if (!e.text || typeof e.text !== 'object' || !['good', 'mid', 'bad'].every((x) => isStr(e.text[x]))) err(`${w}.text needs good/mid/bad`);
    } else if (!isStr(e.text)) err(`${w}.text`);
  }
}

// ---------- rumors ----------
const RU = DATA.rumors;
if (!RU) err('DATA.rumors missing');
else {
  for (const t of TAGS) {
    const s = RU.tags && RU.tags[t];
    if (!isStr(s)) { err(`rumors.tags.${t} missing`); continue; }
    if (!s.includes('{subject}')) err(`rumors.tags.${t} lacks {subject}`);
    if (!s.startsWith('你')) err(`rumors.tags.${t} must start with 你`);
  }
  if (!Array.isArray(RU.heard) || RU.heard.length < 4 || !RU.heard.every((s) => isStr(s) && s.includes('{hearer}'))) err('rumors.heard ≥4, each with {hearer}');
  if (!Array.isArray(RU.vague) || RU.vague.length < 2) err('rumors.vague ≥2');
}

// ---------- cross refs ----------
for (const [w, f] of flagsUsed) if (!NORTH_FLAGS.includes(f) && !flagsSet.has(f)) err(`${w}: cond flag "${f}" is never set by any effect`);
for (const p of P) if (!flagsSet.has('affair_' + p)) warn(`no effect sets affair_${p} (flee ending unreachable for ${p})`);
walkStrings(DATA, 'DATA', scanCliche);

// ---------- report ----------
console.log('events:', EVS && EVS.length, 'per who:', JSON.stringify(stats.per));
console.log(`lever/pretext events: ${stats.lever}, memory events: ${stats.memory}, chain events: ${stats.chain}, north-gated: ${stats.north}`);
console.log('banquet rounds:', JSON.stringify(rounds));
warns.forEach((m) => console.log('WARN', m));
errors.forEach((m) => console.log('ERROR', m));
console.log(`${errors.length} error(s), ${warns.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
