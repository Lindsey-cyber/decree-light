// 无头模拟：随机/贪心策略打很多局，统计结局分布、平均存活夜数、报错。
// 用法：node tools/sim.js [局数=2000] [策略=random|smart]
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const N = +(process.argv[2] || 2000);
const STRAT = process.argv[3] || 'random';

const store = {};
const ctx = {
  console, Math, JSON, Date, setTimeout, clearTimeout,
  localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
};
ctx.window = ctx;
vm.createContext(ctx);
const files = ['world', 'princes', 'decrees', 'events', 'banquets', 'north', 'endings', 'rumors'].map((f) => `js/content/${f}.js`).concat(['js/engine.js']);
files.forEach((f) => vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f }));
const E = ctx.Engine;

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const dist = {}; const nights = []; const errors = {}; let decreesDone = 0; let decreesExpired = 0; let evUsed = {};
E.on((t) => { if (t === 'done') decreesDone++; if (t === 'expire') decreesExpired++; });

function score(fx) {
  // smart：避免把数值推向边缘
  const G = E.G; let s = Math.random() * 4;
  ['trust', 'fear', 'ears', 'silver'].forEach((k) => {
    if (!fx || !fx[k]) return;
    const v = G.stats[k] + fx[k];
    s -= Math.abs(v - 50) / 10;
    if (v <= 4 || v >= 96) s -= 50;
  });
  return s;
}
function best(list, fxOf) { return list.map((x, i) => ({ i, s: STRAT === 'smart' ? score(fxOf(x)) : Math.random() })).sort((a, b) => b.s - a.s)[0].i; }

for (let g = 0; g < N; g++) {
  try {
    E.newRun([]);
    let guard = 0;
    while (!E.G.ending && guard++ < 200) {
      const G = E.G;
      if (G.phase === 'dusk') { E.openDecree(); continue; }
      if (G.phase === 'north') { const o = E.northOptions(); if (o.length) E.sendNorth(pick(o).id); else { G.flags.north_done = 3; G.phase = 'day'; } continue; }
      if (G.phase === 'day') {
        // 办旨
        for (const d of G.hand.slice()) {
          if (G.actionsLeft <= 0) break;
          const ts = E.targetsFor(d).filter((t) => t.ok);
          if (ts.length && (STRAT === 'smart' || Math.random() < 0.6)) {
            const t = d.type === 'chong' ? pick(ts) : pick(ts);
            if (d.type === 'chong' && G.chongTarget) continue;
            E.doDecree(d.uid, t.id);
            if (E.G.ending) break;
          }
        }
        while (!E.G.ending && E.G.phase === 'day' && E.G.actionsLeft > 0 && E.G.offered.length) {
          const id = pick(E.G.offered); const e = E.eventById(id);
          evUsed[id] = (evUsed[id] || 0) + 1;
          E.chooseEvent(id, best(e.choices, (c) => c.effects));
        }
        if (E.G.ending) break;
        const cands = E.banquetCandidates();
        const who = E.G.chongTarget ? E.G.chongTarget.who : pick(cands);
        if (!who || !cands.includes(who)) { E.skipBanquet(); continue; }
        E.startBanquet(who);
        let r; let k = 0;
        while (!E.G.ending && k++ < 10) {
          const rd = E.currentRound(); if (!rd) break;
          if (Math.random() < 0.15) r = E.banquetFree(pick(['你若不从，我便告诉太后', '殿下英明', '听说你有秘密？', '我心悦你', '下毒', '……', (E.G && ctx.DATA.princes[who].weak.keywords[0]) || '']), null);
          else r = E.banquetChoose(best(rd.options, (o) => o.effects));
          if (r && r.over) break;
        }
        if (E.G.ending) break;
        E.endBanquet();
        E.endNight();
        continue;
      }
      if (G.phase === 'nightEnd') { E.nextNight(); continue; }
      if (G.phase === 'banquet') { E.endBanquet(); E.endNight(); continue; }
    }
    const en = E.G.ending;
    if (en && E.G.phase !== 'ended') { errors['PHASE MISMATCH ' + en.id + ' ' + E.G.phase] = (errors['PHASE MISMATCH ' + en.id + ' ' + E.G.phase] || 0) + 1; }
    const key = en ? en.id : 'NO_END';
    dist[key] = (dist[key] || 0) + 1;
    nights.push(en ? en.night : 0);
  } catch (e) {
    const k = e.message + ' @ ' + (e.stack.split('\n')[1] || '').trim();
    errors[k] = (errors[k] || 0) + 1;
  }
}
console.log(`策略 ${STRAT}，${N} 局`);
Object.keys(dist).sort((a, b) => dist[b] - dist[a]).forEach((k) => console.log(k.padEnd(14), String(dist[k]).padStart(5), (dist[k] / N * 100).toFixed(1) + '%'));
console.log('平均止于第', (nights.reduce((a, b) => a + b, 0) / nights.length).toFixed(2), '夜');
console.log('懿旨办成', decreesDone, '过期/作废', decreesExpired);
const allEv = (ctx.DATA.events || []).map((e) => e.id); const never = allEv.filter((id) => !evUsed[id]);
console.log('从未出现的事件', never.length, never.slice(0, 12).join(' '));
if (Object.keys(errors).length) { console.log('报错：'); Object.entries(errors).forEach(([k, v]) => console.log(v, k)); }
