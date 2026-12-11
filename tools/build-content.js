#!/usr/bin/env node
// Assemble DeepSeek JSON drafts (see gen-content.js) into js/content/*.js.
// Usage: node tools/build-content.js <draftDir>
'use strict';
const fs = require('fs');
const path = require('path');

const D = process.argv[2] || process.env.CONTENT_DRAFTS || path.join(process.cwd(), '.drafts');
const OUT = path.join(__dirname, '..', 'js', 'content');
const rd = (n) => JSON.parse(fs.readFileSync(path.join(D, n + '.json'), 'utf8'));

function lit(v, ind) {
  ind = ind || '';
  const ni = ind + '  ';
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== 'object' || x === null) && JSON.stringify(v).length < 90) return '[' + v.map((x) => lit(x)).join(', ') + ']';
    return '[\n' + v.map((x) => ni + lit(x, ni)).join(',\n') + ',\n' + ind + ']';
  }
  if (v && typeof v === 'object') {
    const keys = Object.keys(v);
    if (!keys.length) return '{}';
    const flat = keys.every((k) => typeof v[k] !== 'object' || v[k] === null || (Array.isArray(v[k]) && v[k].every((x) => typeof x !== 'object')));
    const key = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));
    const one = '{ ' + keys.map((k) => key(k) + ': ' + lit(v[k])).join(', ') + ' }';
    if (flat && one.length < 100) return one;
    return '{\n' + keys.map((k) => ni + key(k) + ': ' + lit(v[k], ni)).join(',\n') + ',\n' + ind + '}';
  }
  if (typeof v === 'string') return "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
  return String(v);
}

function write(file, name, value, header) {
  value = deid(value);
  const src = `// ${header}\n// Prose drafted with DeepSeek; mechanics designed/edited by hand. See docs/SPEC.md.\nwindow.DATA = window.DATA || {};\nDATA.${name} = ${lit(value)};\n`;
  fs.writeFileSync(path.join(OUT, file), src);
}

const core = rd('core');
// DeepSeek sometimes writes raw ids (p3, n7) inside prose; replace them with names.
const NAMES = {};
for (const id of ['p1', 'p2', 'p3', 'p4', 'p5']) NAMES[id] = core.princes[id].short;
for (const id of ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7']) NAMES[id] = core.world.npcs[id].name;
const SKIP = new Set(['effects', 'cond', 'id', 'who', 'grade', 'patron']);
function deid(o) {
  if (typeof o === 'string') return o.replace(/(?<![A-Za-z_{])([pn][1-7])(?![0-9A-Za-z_])/g, (m) => NAMES[m] || m);
  if (Array.isArray(o)) return o.map(deid);
  if (o && typeof o === 'object') { const r = {}; for (const k in o) r[k] = SKIP.has(k) ? o[k] : deid(o[k]); return r; }
  return o;
}
const world = Object.assign({ title: '懿旨·一局七夜' }, core.world);
write('world.js', 'world', world, '世界、序章、宫中他人');
write('princes.js', 'princes', core.princes, '五位皇子');

const dr = rd('decrees');
write('decrees.js', 'decrees', dr.decrees, '太后懿旨措辞');
write('rumors.js', 'rumors', dr.rumors, '流言措辞');

let events = [];
for (const s of ['ev_p1', 'ev_p2', 'ev_p3', 'ev_p4', 'ev_p5', 'ev_npc', 'ev_taihou']) events = events.concat(rd(s).events);
events = events.map((e) => ({ id: e.id, who: e.who, title: e.title, cond: e.cond, once: e.once !== undefined ? e.once : true, weight: e.weight || 1, text: e.text, choices: e.choices.map((c) => ({ label: c.label, hint: c.hint, effects: c.effects, result: c.result })) }));
write('events.js', 'events', events, '白天事件');

const bq = {};
for (const p of ['p1', 'p2', 'p3', 'p4', 'p5']) {
  const b = rd('bq_' + p);
  bq[p] = { setting: b.setting, intro: b.intro, rounds: b.rounds, memory: b.memory, free: b.free, breakLine: b.breakLine, outro: b.outro };
}
write('banquets.js', 'banquets', bq, '夜宴');

write('north.js', 'north', rd('north'), '第三夜·北境告急');

const ends = Object.assign({}, rd('end_misc'), rd('end_crown'));
const order = ['trust_zero', 'trust_max', 'fear_zero', 'fear_max', 'ears_zero', 'ears_max', 'silver_zero', 'silver_max', 'cold', 'coup', 'regent', 'flee', 'crown_p1', 'crown_p2', 'crown_p3', 'crown_p4', 'crown_p5'];
const endings = {};
for (const k of order) endings[k] = ends[k];
write('endings.js', 'endings', endings, '结局');
console.log('built into', OUT);
