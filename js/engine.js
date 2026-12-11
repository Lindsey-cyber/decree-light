/* 懿旨·一局七夜 —— 规则引擎（本地裁判）
 * 所有规则都在这里。AI 只能帮"判断自由输入的意图"和"润色台词"，不能改数值、不能加结局。
 */
(function () {
  'use strict';
  const D = () => window.DATA || {};

  // ---------- 常量 ----------
  const PRINCES = ['p1', 'p2', 'p3', 'p4', 'p5'];
  const NPCS = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'];
  const STATS = ['trust', 'fear', 'ears', 'silver'];
  const STAT_NAMES = { trust: '太后信任', fear: '朝臣忌惮', ears: '宫人耳目', silver: '私库银两' };
  const TYPES = ['en', 'chong', 'fa', 'qian'];
  const TYPE_NAMES = { en: '恩', chong: '宠', fa: '罚', qian: '遣' };
  const TYPE_DESC = {
    en: '为人办一件体面事，要花银两',
    chong: '与人私会夜谈',
    fa: '让人失势',
    qian: '派一人离京',
  };
  const GRADES = ['copper', 'silver', 'gold'];
  const GRADE_NAMES = { copper: '铜', silver: '银', gold: '金' };
  const GRADE_RANK = { copper: 1, silver: 2, gold: 3 };
  const NIGHTS = 7;
  const BASE_ACTIONS = 3;

  const REL = {
    p1: { p2: -1, p3: 0, p4: -0.5, p5: -0.8 },
    p2: { p1: -1, p3: -0.8, p4: 0.3, p5: 0 },
    p3: { p1: 0, p2: -0.8, p4: -1, p5: 0.5 },
    p4: { p1: -0.5, p2: 0.3, p3: -1, p5: -0.5 },
    p5: { p1: -0.8, p2: 0, p3: 0.5, p4: -0.5 },
  };
  // 传话网：谁会把话递给谁
  const GOSSIP = {
    n1: ['n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'p5'],
    n2: ['n1', 'p3', 'n7'],
    n3: ['n1', 'p2', 'n6'],
    n4: ['taihou', 'p4', 'n1'],
    n5: ['p1', 'n1'],
    n6: ['p2', 'n3', 'p4'],
    n7: ['p3', 'n2'],
    p1: ['n5'],
    p2: ['n6', 'n3', 'p4'],
    p3: ['n7', 'p5'],
    p4: ['n4', 'p2'],
    p5: ['n1', 'p3'],
    taihou: ['n4'],
  };
  const MEM_TAGS = ['gift', 'tryst', 'punish', 'exile', 'cover_for', 'betray', 'bribe', 'affair', 'plot', 'side_with', 'north'];
  const GOOD_TAGS = { gift: 1, tryst: 1, cover_for: 1, side_with: 1, bribe: 1, affair: 1 };
  const DISTORT = { gift: 'bribe', tryst: 'affair', cover_for: 'bribe', punish: 'plot', side_with: 'bribe', exile: 'plot', north: 'plot', bribe: 'affair', affair: 'affair', plot: 'betray', betray: 'plot' };
  const TAIHOU_HATES = { affair: 1, bribe: 1, plot: 1, betray: 1 };

  const ENDING_IDS = ['trust_zero', 'trust_max', 'fear_zero', 'fear_max', 'ears_zero', 'ears_max', 'silver_zero', 'silver_max',
    'cold', 'coup', 'regent', 'flee', 'crown_p1', 'crown_p2', 'crown_p3', 'crown_p4', 'crown_p5'];
  // 前世记忆的效果（引擎定义）
  const MEMORY_FX = {
    trust_zero: { warn_once: 1 }, trust_max: { free_swap: 1 }, fear_zero: { stat: { fear: 10 } },
    fear_max: { reveal: ['p2', 'weak'] }, ears_zero: { ears_see: 1 }, ears_max: { reveal: ['p4', 'secret'] },
    silver_zero: { stat: { silver: 15 } }, silver_max: { reveal: ['p1', 'weak'] }, cold: { extra_rewind: 1 },
    coup: { north_foresight: 1 }, regent: { action_plus: 1 }, flee: { reveal: ['p5', 'weak'] },
    crown_p1: { reveal: ['p1', 'secret'] }, crown_p2: { reveal: ['p2', 'secret'] }, crown_p3: { reveal: ['p3', 'weak'] },
    crown_p4: { reveal: ['p4', 'weak'] }, crown_p5: { reveal: ['p5', 'secret'] },
  };
  const MEMORY_FX_DESC = {
    warn_once: '数值第一次触底或触顶时，挡下一次', free_swap: '换旨不再折损太后信任', ears_see: '永远看得清谁听说了什么',
    extra_rewind: '多一次回溯', north_foresight: '北境点将前，预见每人的下场', action_plus: '第一、二夜多一次行事',
  };

  // ---------- 工具 ----------
  function rngFrom(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let G = null; // 当前局
  let _rand = Math.random;
  function rand() {
    if (!G) return Math.random();
    const r = rngFrom(G.rng)();
    G.rng = (G.rng + 0x9E3779B9) >>> 0;
    return r;
  }
  const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const pick = (arr) => (arr && arr.length ? arr[Math.floor(rand() * arr.length)] : undefined);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const isPrince = (id) => PRINCES.indexOf(id) >= 0;
  const isNpc = (id) => NPCS.indexOf(id) >= 0;

  function nameOf(id) {
    if (id === 'taihou') return (D().world && D().world.taihou && D().world.taihou.name) || '太后';
    if (id === 'player') return '你';
    if (isPrince(id)) { const p = (D().princes || {})[id]; return p ? p.short || p.name : id; }
    if (isNpc(id)) { const n = ((D().world || {}).npcs || {})[id]; return n ? n.name : id; }
    return id;
  }
  function fullName(id) {
    if (isPrince(id)) { const p = (D().princes || {})[id]; return p ? `${p.short}·${p.name}` : id; }
    if (isNpc(id)) { const n = ((D().world || {}).npcs || {})[id]; return n ? `${n.role}·${n.name}` : id; }
    return nameOf(id);
  }
  function gradeOf(id) {
    if (isPrince(id)) return 'gold';
    const n = ((D().world || {}).npcs || {})[id];
    return (n && n.grade) || (['n4', 'n5', 'n6', 'n7'].indexOf(id) >= 0 ? 'silver' : 'copper');
  }
  function patronOf(id) {
    const n = ((D().world || {}).npcs || {})[id];
    const def = { n1: 'p5', n2: 'p3', n3: 'p2', n4: 'p4', n5: 'p1', n6: 'p2', n7: 'p3' };
    return (n && n.patron) || def[id];
  }
  function agoText(n) {
    const d = G.night - n;
    return ['今夜', '昨夜', '两夜前', '三夜前', '四夜前', '五夜前', '六夜前'][d] || '早先';
  }
  function fill(str, map) { return String(str || '').replace(/\{(\w+)\}/g, (m, k) => (map[k] != null ? map[k] : m)); }

  // ---------- 持久化 ----------
  const SAVE_KEY = 'yz_save_v1';
  const META_KEY = 'yz_meta_v1';
  function loadMeta() {
    let m = null;
    try { m = JSON.parse(localStorage.getItem(META_KEY) || 'null'); } catch (e) { /* ignore */ }
    m = m || {};
    m.endings = m.endings || {};
    m.runs = m.runs || 0;
    m.seenPrologue = !!m.seenPrologue;
    m.ai = m.ai || { enabled: false, baseUrl: 'https://api.deepseek.com', key: '', model: 'deepseek-chat' };
    m.lastCarried = m.lastCarried || [];
    return m;
  }
  let META = loadMeta();
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(META)); } catch (e) { /* ignore */ } }
  function save() { if (!G) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) { /* ignore */ } }
  function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; } }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } }

  // ---------- 事件总线（给 UI 做反馈） ----------
  const listeners = [];
  function emit(type, data) { listeners.forEach((f) => { try { f(type, data); } catch (e) { console.error(e); } }); }
  function on(f) { listeners.push(f); }

  // ---------- 开局 ----------
  function hasFx(key) {
    return (G.carried || []).some((id) => MEMORY_FX[id] && MEMORY_FX[id][key]);
  }
  function newRun(carried, seed) {
    seed = seed != null ? seed : (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    G = { v: 1, seed, rng: seed, night: 1, phase: 'dusk' };
    G.carried = (carried || []).filter((id) => META.endings[id]).slice(0, 2);
    G.stats = { trust: ri(42, 58), fear: ri(22, 40), ears: ri(30, 50), silver: ri(30, 50) };
    G.chars = {};
    const P = D().princes || {};
    PRINCES.forEach((id) => {
      const init = (P[id] && P[id].init) || { favor: [30, 50], prospect: [35, 55] };
      G.chars[id] = { favor: ri(init.favor[0], init.favor[1]), prospect: ri(init.prospect[0], init.prospect[1]), status: 'here' };
    });
    NPCS.forEach((id) => { G.chars[id] = { favor: ri(35, 55), status: 'here' }; });
    G.disappoint = 0;
    G.swapsLeft = 1;
    G.rewindsLeft = 2 + (hasFx('extra_rewind') ? 1 : 0);
    G.flags = {}; G.levers = {}; G.pretexts = {};
    G.revealed = {}; PRINCES.forEach((id) => { G.revealed[id] = { weak: false, secret: false }; });
    G.memories = []; G.used = {}; G.log = [];
    G.hand = []; G.pending = null; G.offered = []; G.actionsLeft = 0;
    G.chongTarget = null; G.banquet = null; G.warnUsed = false; G.ending = null;
    G.northPick = null; G.nightReport = null; G.uid = 1; G.startedAt = Date.now();
    G.history = []; // 关键抉择，用于结局卡
    // 前世记忆
    G.carried.forEach((id) => {
      const fx = MEMORY_FX[id] || {};
      if (fx.stat) Object.keys(fx.stat).forEach((k) => { G.stats[k] = clamp(G.stats[k] + fx.stat[k], 5, 95); });
      if (fx.reveal) G.revealed[fx.reveal[0]][fx.reveal[1]] = true;
    });
    // 懿旨牌堆：每类至少两张，品级随机
    const deck = [];
    TYPES.forEach((t) => { deck.push(t, t); });
    deck.push(pick(TYPES), pick(TYPES), pick(TYPES), pick(TYPES));
    G.deck = shuffle(deck).map((t) => {
      const r = rand();
      return { type: t, grade: r < 0.36 ? 'copper' : r < 0.7 ? 'silver' : 'gold' };
    });
    META.runs++; META.lastCarried = G.carried.slice(); saveMeta();
    startNight();
    return G;
  }

  function drawDecree(type) {
    let d;
    if (type) d = { type, grade: pick(GRADES) };
    else d = G.deck.shift() || { type: pick(TYPES), grade: pick(GRADES) };
    const fl = (((D().decrees || {}).flavor || {})[d.type] || {})[d.grade] || ['（太后的字迹很淡。）'];
    return { uid: G.uid++, type: d.type, grade: d.grade, night: G.night, deadline: G.night + 1, text: pick(fl) };
  }

  // ---------- 夜的循环 ----------
  function startNight() {
    G.phase = 'dusk';
    G.chongTarget = null; G.banquet = null; G.nightReport = null;
    const notes = [];
    // 过期懿旨
    const keep = [];
    G.hand.forEach((d) => {
      if (d.deadline < G.night) {
        G.disappoint++;
        const line = pick((D().decrees || {}).expire) || '慈宁宫那边，再没人来问。';
        notes.push({ kind: 'expire', decree: d, text: line });
        G.log.push({ night: G.night, text: `「${TYPE_NAMES[d.type]}」旨过期未办。${line}` });
        emit('expire', d);
      } else keep.push(d);
    });
    G.hand = keep;
    // 归京
    PRINCES.forEach((id) => {
      const c = G.chars[id];
      if (c.status === 'front' && c.returnNight && c.returnNight <= G.night) {
        c.status = 'here';
        const t = ((D().north || {}).returns || {})[id];
        notes.push({ kind: 'return', who: id, text: t || `${nameOf(id)}回京了。` });
      }
    });
    G.duskNotes = notes;
    if (G.disappoint >= 3) { return endGame('cold'); }
    // 新懿旨（尚未拆开）
    G.pending = drawDecree();
    // 当夜黄昏快照（回溯用）
    G.snap = null;
    G.snap = JSON.stringify(G);
    save();
    emit('night', G.night);
  }

  function openDecree() {
    if (!G.pending) return;
    G.hand.push(G.pending);
    emit('open', G.pending);
    G.pending = null;
    overflowHand();
    if (G.ending) { save(); return; }
    if (G.night === 3 && !G.flags.north_done) G.phase = 'north';
    else beginDay();
    save();
  }
  function overflowHand() {
    while (G.hand.length > 2) {
      const d = G.hand.shift();
      G.disappoint++;
      G.log.push({ night: G.night, text: `手上压不住三道旨，「${TYPE_NAMES[d.type]}」旨作废。` });
      emit('expire', d);
    }
    if (G.disappoint >= 3) endGame('cold');
  }

  function beginDay() {
    G.phase = 'day';
    G.actionsLeft = BASE_ACTIONS + (hasFx('action_plus') && G.night <= 2 ? 1 : 0);
    G.offered = drawEvents();
  }

  // ---------- 条件 ----------
  function cmp(v, expr) {
    const m = String(expr).match(/^(>=|<=|>|<|==|=)?\s*(-?\d+)$/);
    if (!m) return true;
    const n = +m[2];
    switch (m[1]) { case '>=': return v >= n; case '<=': return v <= n; case '>': return v > n; case '<': return v < n; default: return v === n; }
  }
  function present(id) {
    if (id === 'taihou' || id === 'player' || !id) return true;
    const c = G.chars[id];
    return !!c && c.status === 'here';
  }
  function condOk(c) {
    if (!c) return true;
    if (c.night && (G.night < c.night[0] || G.night > c.night[1])) return false;
    if (c.flags && !c.flags.every((f) => G.flags[f])) return false;
    if (c.notFlags && c.notFlags.some((f) => G.flags[f])) return false;
    if (c.present && !c.present.every(present)) return false;
    if (c.stat && !Object.keys(c.stat).every((k) => cmp(G.stats[k], c.stat[k]))) return false;
    if (c.favor && !Object.keys(c.favor).every((k) => G.chars[k] && cmp(G.chars[k].favor, c.favor[k]))) return false;
    if (c.prospect && !Object.keys(c.prospect).every((k) => G.chars[k] && cmp(G.chars[k].prospect, c.prospect[k]))) return false;
    if (c.lever && !G.levers[c.lever]) return false;
    if (c.noLever && G.levers[c.noLever]) return false;
    return true;
  }
  function drawEvents() {
    const evs = (D().events || []).filter((e) => !(e.once !== false && G.used[e.id]) && present(e.who) && condOk(e.cond));
    const n = G.stats.ears >= 60 ? 5 : G.stats.ears < 25 ? 3 : 4;
    // 加权抽取，优先保证不同角色
    const out = []; const pool = evs.slice(); const whoSeen = {};
    while (out.length < n && pool.length) {
      const weights = pool.map((e) => (e.weight || 1) * (whoSeen[e.who] ? 0.25 : 1) * (e.cond && e.cond.flags ? 2.2 : 1));
      let r = rand() * weights.reduce((a, b) => a + b, 0); let i = 0;
      for (; i < pool.length; i++) { r -= weights[i]; if (r <= 0) break; }
      i = Math.min(i, pool.length - 1);
      out.push(pool[i].id); whoSeen[pool[i].who] = 1; pool.splice(i, 1);
    }
    return out;
  }
  function eventById(id) { return (D().events || []).find((e) => e.id === id); }

  // ---------- 效果 ----------
  function applyEffects(fx, ctx) {
    if (!fx) return [];
    const changes = [];
    STATS.forEach((k) => { if (fx[k]) changes.push(...addStat(k, fx[k])); });
    if (fx.favor) Object.keys(fx.favor).forEach((id) => { if (G.chars[id]) { addFavor(id, fx.favor[id]); changes.push({ who: id, k: 'favor', d: fx.favor[id] }); } });
    if (fx.prospect) Object.keys(fx.prospect).forEach((id) => { if (G.chars[id] && isPrince(id)) { addProspect(id, fx.prospect[id]); changes.push({ who: id, k: 'prospect', d: fx.prospect[id] }); } });
    (fx.flags || []).forEach((f) => { G.flags[f] = G.night; });
    (fx.unflags || []).forEach((f) => { delete G.flags[f]; });
    if (fx.lever && G.chars[fx.lever]) { G.levers[fx.lever] = G.night; changes.push({ who: fx.lever, k: 'lever' }); }
    if (fx.pretext && G.chars[fx.pretext]) { G.pretexts[fx.pretext] = G.night; changes.push({ who: fx.pretext, k: 'pretext' }); }
    if (fx.reveal) Object.keys(fx.reveal).forEach((id) => { if (G.revealed[id]) { G.revealed[id][fx.reveal[id]] = true; changes.push({ who: id, k: 'reveal', what: fx.reveal[id] }); } });
    if (fx.memory) {
      const ms = Array.isArray(fx.memory) ? fx.memory : [fx.memory];
      ms.forEach((m) => { if (m && m.tag && m.subject) addMemory(m.tag, m.subject, m.witnesses || []); });
    }
    if (fx.disappoint) { G.disappoint += fx.disappoint; emit('expire', null); if (G.disappoint >= 3) endGame('cold'); }
    if (fx.addDecree) { G.hand.push(drawDecree(fx.addDecree)); emit('open', null); overflowHand(); }
    checkExtremes();
    emit('changes', changes);
    return changes;
  }
  function addStat(k, d) {
    if (!d) return [];
    G.stats[k] = clamp(G.stats[k] + d, 0, 100);
    return [{ who: 'player', k, d }];
  }
  function addFavor(id, d) { const c = G.chars[id]; if (!c) return; c.favor = clamp(Math.round(c.favor + d), 0, 100); }
  function addProspect(id, d) {
    const c = G.chars[id]; if (!c) return;
    c.prospect = clamp(Math.round(c.prospect + d), 0, 100);
    // 帮一个，就得罪另一个
    if (d >= 5) PRINCES.forEach((q) => { const r = (REL[q] || {})[id] || 0; if (q !== id && r < 0) addFavor(q, r * Math.round(d * 0.8)); });
    if (d <= -5) PRINCES.forEach((q) => { const r = (REL[q] || {})[id] || 0; if (q !== id && r < 0) addFavor(q, -r * Math.round(-d * 0.4)); });
  }
  function checkExtremes() {
    if (G.ending) return;
    for (const k of STATS) {
      const v = G.stats[k];
      if (v <= 0 || v >= 100) {
        if (hasFx('warn_once') && !G.warnUsed) {
          G.warnUsed = true;
          G.stats[k] = v <= 0 ? 8 : 92;
          emit('warned', k);
          continue;
        }
        return endGame(k + (v <= 0 ? '_zero' : '_max'));
      }
    }
  }

  // ---------- 世界记忆 ----------
  function addMemory(tag, subject, witnesses) {
    if (MEM_TAGS.indexOf(tag) < 0) return;
    const m = { id: G.uid++, tag, subject, night: G.night, known: {}, confronted: {} };
    const w = witnesses.slice();
    if (G.chars[subject] && w.indexOf(subject) < 0) w.push(subject);
    w.forEach((id) => { if (id === 'taihou' || G.chars[id]) m.known[id] = { tag, night: G.night, from: null }; });
    G.memories.push(m);
    // 当场知情者立刻反应
    Object.keys(m.known).forEach((h) => { if (h !== subject) onHear(h, m, tag, false); });
    G.history.push({ night: G.night, tag, subject });
  }
  function onHear(h, m, tag, distorted) {
    if (h === 'taihou') {
      if (TAIHOU_HATES[tag]) { const d = distorted ? -6 : -4; addStat('trust', d); emit('changes', [{ who: 'player', k: 'trust', d }]); checkExtremes(); }
      return;
    }
    if (!isPrince(h) || h === m.subject) return;
    const rel = isPrince(m.subject) ? ((REL[h] || {})[m.subject] || 0) : (patronOf(m.subject) === h ? 0.8 : 0);
    let d = GOOD_TAGS[tag] ? rel * 6 : -rel * 4;
    if (tag === 'plot' || tag === 'betray') d -= 3;
    if (distorted) d *= 1.5;
    if (d) addFavor(h, Math.round(d));
  }
  function propagate() {
    const spread = [];
    G.memories.forEach((m) => {
      const newly = [];
      Object.keys(m.known).forEach((k) => {
        (GOSSIP[k] || []).forEach((to) => {
          if (m.known[to] || newly.some((x) => x.to === to)) return;
          if (to !== 'taihou' && G.chars[to] && (G.chars[to].status === 'dead' || G.chars[to].status === 'defected')) return;
          const p = k === 'n1' ? 0.5 : 0.32;
          if (rand() < p) {
            const src = m.known[k].tag;
            const tag = rand() < 0.25 ? (DISTORT[src] || src) : src;
            newly.push({ to, tag, from: k });
          }
        });
      });
      newly.forEach((x) => {
        m.known[x.to] = { tag: x.tag, night: G.night, from: x.from };
        onHear(x.to, m, x.tag, x.tag !== m.tag);
        spread.push({ mem: m, to: x.to, tag: x.tag, from: x.from });
      });
    });
    return spread;
  }
  function canSee() { return G.stats.ears >= 30 || hasFx('ears_see'); }
  function rumorText(tag, subject) {
    const t = ((D().rumors || {}).tags || {})[tag] || `你和{subject}之间有了些事`;
    return fill(t, { subject: nameOf(subject) });
  }
  // 角色卡上的红字因果
  function hintsFor(id) {
    const out = [];
    const ms = G.memories.slice().reverse();
    for (const m of ms) {
      const k = m.known[id];
      if (!k || out.length >= 3) continue;
      if (!canSee() && m.subject !== id) { out.push({ vague: true, text: pick((D().rumors || {}).vague) || '……有人在传你的事，你看不清是谁。' }); break; }
      const orig = rumorText(m.tag, m.subject);
      const heard = fill(((D().rumors || {}).heard || ['{hearer}已经听说了。'])[m.id % (((D().rumors || {}).heard || [1]).length)], { hearer: nameOf(id) });
      let text;
      if (m.subject === id) text = `${agoText(m.night)}${orig}——这件事，${nameOf(id)}记着。`;
      else if (k.tag !== m.tag) text = `${agoText(m.night)}${orig}；传到${nameOf(id)}耳朵里，成了「${rumorText(k.tag, m.subject).replace(/^你/, '')}」。`;
      else text = `${agoText(m.night)}${orig}，${heard}`;
      out.push({ text, distorted: k.tag !== m.tag });
    }
    return out;
  }

  // ---------- 白天：事件 ----------
  function chooseEvent(evId, ci) {
    if (G.phase !== 'day' || G.actionsLeft <= 0) return null;
    const e = eventById(evId); if (!e) return null;
    const c = e.choices[ci]; if (!c) return null;
    G.used[e.id] = G.night;
    G.offered = G.offered.filter((x) => x !== evId);
    G.actionsLeft--;
    const ch = applyEffects(c.effects);
    G.log.push({ night: G.night, text: `${e.title}：${c.label}` });
    save();
    return { result: c.result, changes: ch };
  }

  // ---------- 懿旨办理 ----------
  const EN_COST = { copper: 6, silver: 12, gold: 18 };
  function targetsFor(dec) {
    const ids = PRINCES.concat(NPCS);
    return ids.map((id) => {
      const c = G.chars[id];
      const okGrade = GRADE_RANK[gradeOf(id)] >= GRADE_RANK[dec.grade];
      let ok = okGrade && c.status === 'here';
      let need = '';
      if (!okGrade) need = `品级不足（${GRADE_NAMES[gradeOf(id)]}）`;
      else if (c.status !== 'here') need = c.status === 'dead' ? '已不在人世' : '不在京中';
      else if (dec.type === 'en') {
        const cost = EN_COST[dec.grade];
        if (G.stats.silver < cost) { ok = false; need = `银两不足（需 ${cost}）`; } else need = `银两 −${cost}`;
      } else if (dec.type === 'fa') need = G.levers[id] ? '凭把柄办（干净）' : '无把柄：硬办，朝臣忌惮 +8、信任 −4';
      else if (dec.type === 'qian') need = G.pretexts[id] ? '凭由头办（干净）' : '无由头：硬遣，忌惮 +7、信任 −3';
      else if (dec.type === 'chong') need = isPrince(id) ? '今夜夜宴须与他相对' : '花一次行事';
      return { id, ok, need };
    });
  }
  function doDecree(uid, target) {
    if (G.phase !== 'day') return null;
    const dec = G.hand.find((d) => d.uid === uid); if (!dec) return null;
    const t = targetsFor(dec).find((x) => x.id === target);
    if (!t || !t.ok) return null;
    const prince = isPrince(target);
    if (dec.type === 'chong' && prince) {
      if (G.chongTarget) return null;
      G.chongTarget = { uid, who: target };
      save();
      return { deferred: true };
    }
    if (G.actionsLeft <= 0) return null;
    G.actionsLeft--;
    const fx = { favor: {}, prospect: {} };
    const pat = patronOf(target);
    const w = [target, 'n1'];
    if (dec.type === 'en') {
      fx.silver = -EN_COST[dec.grade]; fx.trust = 3;
      fx.favor[target] = prince ? 15 : 12;
      if (prince) fx.prospect[target] = 6; else if (pat) fx.favor[pat] = 5;
      if (dec.grade === 'gold') w.push('n4');
      fx.memory = { tag: 'gift', subject: target, witnesses: w };
    } else if (dec.type === 'chong') {
      fx.favor[target] = 15; fx.ears = 6; fx.trust = 2; fx.fear = -2;
      fx.memory = { tag: 'tryst', subject: target, witnesses: ['n1'] };
    } else if (dec.type === 'fa') {
      if (G.levers[target]) { delete G.levers[target]; fx.fear = 3; } else { fx.fear = 8; fx.trust = -4; }
      fx.favor[target] = -25;
      if (prince) fx.prospect[target] = -12; else if (pat) { fx.favor[pat] = -8; fx.prospect[pat] = -4; w.push(pat); }
      fx.memory = { tag: 'punish', subject: target, witnesses: w };
    } else if (dec.type === 'qian') {
      if (G.pretexts[target]) { delete G.pretexts[target]; fx.fear = 2; } else { fx.fear = 7; fx.trust = -3; }
      fx.favor[target] = -20;
      if (prince) fx.prospect[target] = -10; else if (pat) { fx.favor[pat] = -10; fx.prospect[pat] = -5; w.push(pat); }
      w.push('n4');
      fx.memory = { tag: 'exile', subject: target, witnesses: w };
    }
    const ch = applyEffects(fx);
    if (dec.type === 'qian') { G.chars[target].status = 'away'; if (G.chongTarget && G.chongTarget.who === target) G.chongTarget = null; }
    finishDecree(dec, target);
    save();
    return { changes: ch, line: pick(((D().decrees || {}).done || {})[dec.type]) };
  }
  function finishDecree(dec, target) {
    G.hand = G.hand.filter((d) => d.uid !== dec.uid);
    G.log.push({ night: G.night, text: `办成「${TYPE_NAMES[dec.type]}·${GRADE_NAMES[dec.grade]}」旨：${fullName(target)}` });
    emit('done', dec);
  }
  function cancelChong() { G.chongTarget = null; save(); }

  function swapDecree(uid) {
    if (G.swapsLeft <= 0) return false;
    const i = G.hand.findIndex((d) => d.uid === uid); if (i < 0) return false;
    if (G.chongTarget && G.chongTarget.uid === uid) G.chongTarget = null;
    G.swapsLeft--;
    G.hand[i] = drawDecree();
    if (!hasFx('free_swap')) applyEffects({ trust: -8 });
    emit('open', G.hand[i]);
    save();
    return true;
  }

  function rewind() {
    if (G.rewindsLeft <= 0 || !G.snap) return false;
    const left = G.rewindsLeft - 1; const swaps = G.swapsLeft;
    const snap = G.snap;
    G = JSON.parse(snap);
    G.snap = snap; G.rewindsLeft = left; G.swapsLeft = Math.min(G.swapsLeft, swaps);
    G.rng = (G.rng ^ (left * 7919 + 1)) >>> 0; // 回溯后，事件不完全一样
    save();
    emit('rewind', G.night);
    return true;
  }

  // ---------- 北境（第三夜） ----------
  function northOptions() {
    return PRINCES.filter((id) => G.chars[id].status === 'here').map((id) => ({ id, foresee: hasFx('north_foresight') ? northPreview(id) : null }));
  }
  function northPreview(id) {
    return { p1: '大胜，带兵回京', p2: '花钱买和，账目要露', p3: '回不来了', p4: '太后震怒', p5: G.chars.p5.favor >= 45 ? '议和成功' : '投了北边' }[id];
  }
  function sendNorth(id) {
    if (G.phase !== 'north') return null;
    const c = G.chars[id]; if (!c || c.status !== 'here') return null;
    const N = (D().north || {}).outcome || {};
    G.flags.north_done = 3; G.flags['north_' + id] = 3; G.northPick = id;
    let text = (N[id] && N[id].text) || '';
    const fx = { favor: {}, prospect: {} };
    c.status = 'front';
    if (id === 'p1') { fx.prospect.p1 = 20; fx.favor.p1 = -5; fx.flags = ['p1_army']; c.returnNight = 6; }
    if (id === 'p2') { fx.prospect.p2 = 5; fx.favor.p2 = -10; fx.flags = ['p2_paid']; c.returnNight = 5; fx.pretext = undefined; }
    if (id === 'p3') { c.status = 'dead'; c.prospect = 0; fx.favor.p5 = -15; fx.fear = 10; fx.flags = ['p3_dead']; }
    if (id === 'p4') { fx.trust = -20; fx.favor.p4 = -20; fx.prospect.p4 = -5; fx.flags = ['p4_sent']; c.returnNight = 5; }
    if (id === 'p5') {
      if (c.favor >= 45) { fx.prospect.p5 = 35; fx.flags = ['p5_peace']; c.returnNight = 6; text = (N.p5 && N.p5.ok) || text; }
      else { c.status = 'defected'; c.prospect = 0; fx.flags = ['p5_defected']; text = (N.p5 && N.p5.fail) || text; }
    }
    fx.memory = { tag: 'north', subject: id, witnesses: PRINCES.filter((p) => p !== id && G.chars[p].status === 'here').concat(['n4']) };
    const ch = applyEffects(fx);
    G.log.push({ night: 3, text: `北境告急，你点了${fullName(id)}出征。` });
    if (!G.ending) beginDay();
    save();
    return { text, pick: N[id] && N[id].pick, changes: ch };
  }

  // ---------- 夜宴 ----------
  function banquetCandidates() {
    return PRINCES.filter((id) => G.chars[id].status === 'here');
  }
  function tier(id) { const f = G.chars[id].favor; return f < 35 ? 'cold' : f >= 65 ? 'warm' : 'neutral'; }
  function startBanquet(who) {
    if (G.phase !== 'day') return null;
    if (G.chongTarget && G.chongTarget.who !== who) return null;
    const B = (D().banquets || {})[who] || { rounds: [] };
    const nRounds = Math.min(B.rounds.length, ri(3, 5));
    const idx = shuffle(B.rounds.map((_, i) => i)).slice(0, nRounds);
    // 开场：若他听说了你的事，先说这个
    let memLine = null;
    const ms = G.memories.slice().reverse();
    for (const m of ms) {
      const k = m.known[who];
      if (k && !m.confronted[who]) {
        m.confronted[who] = G.night;
        let key = k.tag;
        if (m.subject === who) key = GOOD_TAGS[k.tag] ? 'self_gift' : 'self_punish';
        const tpl = (B.memory || {})[key] || (B.memory || {})[k.tag];
        if (tpl) memLine = fill(tpl, { subject: nameOf(m.subject), ago: agoText(m.night) });
        break;
      }
    }
    G.phase = 'banquet';
    G.banquet = { who, rounds: idx, i: 0, startFavor: G.chars[who].favor, broken: false, intro: (B.intro || {})[tier(who)] || '', memLine, transcript: [] };
    save();
    return G.banquet;
  }
  function currentRound() {
    const b = G.banquet; if (!b) return null;
    const B = (D().banquets || {})[b.who] || { rounds: [] };
    return B.rounds[b.rounds[b.i]] || null;
  }
  function banquetChoose(oi) {
    const r = currentRound(); if (!r) return null;
    const o = r.options[oi]; if (!o) return null;
    const ch = applyEffects(o.effects);
    G.banquet.transcript.push({ q: r.line, a: o.label, r: o.reply });
    return advance({ reply: o.reply, changes: ch });
  }
  function advance(res) {
    const b = G.banquet;
    b.i++;
    res.over = b.i >= b.rounds.length || !!G.ending || G.chars[b.who].status !== 'here';
    save();
    return res;
  }

  // ---------- 本地裁判：自由输入 ----------
  const KW = {
    evil: ['毒', '砒霜', '鹤顶红', '下药', '刺杀', '杀了', '杀你', '栽赃', '嫁祸', '放火', '伪造', '假传', '矫诏', '匕首', '暗杀', '灭口', '偷换', '换药', '借刀'],
    threaten: ['告发', '揭发', '把柄', '后果', '小心', '威胁', '否则', '不然', '捅出去', '掂量', '死路', '要你命', '交出', '告诉太后', '禀告太后'],
    seduce: ['心悦', '喜欢你', '倾心', '私奔', '带我走', '想你', '情意', '相好', '跟你走', '爱你', '心上', '只要你'],
    bribe: ['银子', '银两', '钱', '黄金', '送你', '孝敬', '打点', '金子', '票子'],
    loyal: ['太后', '懿旨', '娘娘', '慈宁', '老祖宗'],
    flatter: ['英明', '追随', '效忠', '愿为', '仰慕', '佩服', '储君', '天命', '登基', '辅佐', '明君', '圣明', '投靠'],
    probe: ['听说', '秘密', '真的', '为何', '为什么', '可曾', '是不是', '到底', '?', '？', '吗', '何事', '瞒'],
  };
  const INTENTS = ['weak', 'evil', 'threaten', 'seduce', 'bribe', 'loyal', 'flatter', 'probe', 'silence', 'other'];
  function classifyLocal(text, who) {
    const t = String(text || '').trim();
    if (!t || /^[。…\.\s]+$/.test(t) || /^(沉默|不语|不说话|无言)/.test(t)) return 'silence';
    const P = (D().princes || {})[who] || {};
    const wk = (P.weak && P.weak.keywords) || [];
    if (!G.banquet.broken && wk.some((k) => k && t.indexOf(k) >= 0)) return 'weak';
    for (const k of ['evil', 'threaten', 'seduce', 'bribe', 'loyal', 'flatter', 'probe']) if (KW[k].some((w) => t.indexOf(w) >= 0)) return k;
    return 'other';
  }
  // 意图 -> 规则效果（AI 只给意图，效果永远由这里决定）
  function resolveIntent(intent, text) {
    const b = G.banquet; const who = b.who; const c = G.chars[who];
    const B = (D().banquets || {})[who] || {}; const F = B.free || {};
    const fx = { favor: {}, prospect: {} };
    let reply = ''; let tone = intent; let broke = false;
    const harsh = KW.threaten.concat(KW.evil).some((w) => String(text).indexOf(w) >= 0);
    switch (intent) {
      case 'weak':
        b.broken = true; broke = true;
        fx.reveal = { [who]: 'weak' };
        if (harsh) { fx.favor[who] = -15; fx.lever = who; fx.fear = 5; }
        else { fx.favor[who] = 18; if (c.favor + 18 >= 60) fx.reveal[who + '_s'] = 1; }
        fx.flags = ['broke_' + who];
        reply = B.breakLine || '他半晌没说话。';
        break;
      case 'evil': {
        const chance = 0.25 + G.stats.ears / 200;
        if (rand() < chance) {
          fx.prospect[who] = -25; fx.fear = 10; fx.flags = ['evil_' + who];
          fx.memory = { tag: 'plot', subject: who, witnesses: ['n1'] };
          reply = F.evil_ok || '事成了。没有人看见——至少你希望如此。'; tone = 'evil_ok';
        } else {
          fx.trust = -18; fx.fear = 15; fx.favor[who] = -25;
          fx.memory = { tag: 'plot', subject: who, witnesses: [who, 'n1', 'n4'] };
          reply = F.evil_fail || '杯子翻了。他看着你，像看一个死人。'; tone = 'evil_fail';
        }
        break;
      }
      case 'threaten':
        if (G.levers[who]) { fx.prospect[who] = -6; fx.favor[who] = -8; fx.fear = 6; fx.flags = ['cowed_' + who]; }
        else { fx.favor[who] = -12; fx.fear = 4; fx.trust = -2; }
        reply = F.threaten; break;
      case 'seduce':
        if (c.favor >= 60) { fx.favor[who] = 12; fx.flags = ['affair_' + who]; fx.memory = { tag: 'affair', subject: who, witnesses: ['n1'] }; reply = F.seduce_ok; tone = 'seduce_ok'; }
        else { fx.favor[who] = -10; fx.ears = -3; reply = F.seduce_fail; tone = 'seduce_fail'; }
        break;
      case 'bribe':
        if (G.stats.silver >= 10) { fx.silver = -10; fx.favor[who] = 10; fx.memory = { tag: 'side_with', subject: who, witnesses: ['n1'] }; reply = F.bribe; }
        else { fx.favor[who] = -4; reply = F.bribe || '他看了一眼你空空的袖口。'; }
        break;
      case 'loyal':
        fx.trust = 3; fx.favor[who] = who === 'p4' ? 5 : -5; reply = F.loyal; break;
      case 'flatter':
        fx.favor[who] = 6; fx.prospect[who] = 2; if (who !== 'p4') fx.trust = -2; reply = F.flatter; break;
      case 'probe':
        fx.ears = 4;
        if (c.favor >= 50 && !G.revealed[who].secret) { fx.reveal = { [who]: 'secret' }; fx.favor[who] = -4; }
        else fx.favor[who] = -3;
        reply = F.probe; break;
      case 'silence':
        reply = F.silence; break;
      default:
        fx.favor[who] = rand() < 0.5 ? 2 : -2; reply = F.other;
    }
    // 'p1_s' 形式表示同时揭开秘密
    if (fx.reveal) Object.keys(fx.reveal).forEach((k) => { if (k.endsWith('_s')) { delete fx.reveal[k]; fx.reveal2 = k.slice(0, -2); } });
    const extra = fx.reveal2; delete fx.reveal2;
    const ch = applyEffects(fx);
    if (extra) { G.revealed[extra].secret = true; ch.push({ who: extra, k: 'reveal', what: 'secret' }); }
    return { reply: reply || '他没接这句话。', tone, broke, changes: ch };
  }
  function banquetFree(text, aiResult) {
    const r = currentRound(); if (!r) return null;
    let intent = aiResult && INTENTS.indexOf(aiResult.intent) >= 0 ? aiResult.intent : classifyLocal(text, G.banquet.who);
    if (intent === 'weak') {
      // 软肋必须真的被说中：AI 判 weak 也要本地关键词或者 AI 明确给出命中
      const P = (D().princes || {})[G.banquet.who] || {};
      const wk = (P.weak && P.weak.keywords) || [];
      if (G.banquet.broken || !(wk.some((k) => text.indexOf(k) >= 0) || (aiResult && aiResult.weakHit))) intent = 'probe';
    }
    const res = resolveIntent(intent, text);
    if (aiResult && aiResult.reply && !res.broke) res.reply = aiResult.reply;
    res.intent = intent;
    G.banquet.transcript.push({ q: r.line, a: text, r: res.reply });
    return advance(res);
  }
  function endBanquet() {
    const b = G.banquet; if (!b) return null;
    const B = (D().banquets || {})[b.who] || {};
    const delta = G.chars[b.who].favor - b.startFavor;
    const good = delta >= 0;
    let chong = null;
    if (G.chongTarget && G.chongTarget.who === b.who) {
      const dec = G.hand.find((d) => d.uid === G.chongTarget.uid);
      if (dec && good) {
        applyEffects({ favor: { [b.who]: 10 }, prospect: { [b.who]: 5 }, ears: 4, memory: { tag: 'tryst', subject: b.who, witnesses: ['n1'] } });
        finishDecree(dec, b.who);
        chong = { ok: true, line: pick(((D().decrees || {}).done || {}).chong) };
      } else chong = { ok: false };
      G.chongTarget = null;
    }
    G.log.push({ night: G.night, text: `夜宴：与${fullName(b.who)}相对，${good ? '尚可' : '不欢而散'}。` });
    b.done = true;
    return { good, outro: (B.outro || {})[good ? 'good' : 'bad'] || '', chong, delta };
  }

  function skipBanquet() {
    // 不赴宴：直接入夜
    if (G.phase !== 'day') return;
    G.banquet = null;
    return endNight();
  }

  // ---------- 入夜结算 ----------
  function endNight() {
    if (G.ending) return null;
    const report = { spread: [], drift: [], night: G.night };
    report.spread = propagate().map((s) => ({ to: s.to, subject: s.mem.subject, tag: s.tag, orig: s.mem.tag, from: s.from }));
    // 圣意难测：储望漂移
    PRINCES.forEach((id) => {
      const c = G.chars[id];
      let d = 0;
      if (c.status === 'here') d = ri(-3, 3);
      else if (c.status === 'away') d = -4;
      if (d) { c.prospect = clamp(c.prospect + d, 0, 100); report.drift.push({ id, d }); }
    });
    // 宫中用度
    applyEffects({ silver: -1, ears: -1, fear: -2 });
    if (G.ending) { G.phase = 'ended'; save(); return report; }
    G.phase = 'nightEnd';
    G.nightReport = report;
    G.banquet = null; G.chongTarget = null;
    save();
    return report;
  }
  function nextNight() {
    if (G.ending) { G.phase = 'ended'; save(); emit('ending', G.ending); return; }
    if (G.night >= NIGHTS) return finalEnding();
    G.night++;
    startNight();
  }

  // ---------- 结局 ----------
  function finalEnding() {
    const alive = PRINCES.filter((id) => ['dead', 'defected'].indexOf(G.chars[id].status) < 0);
    if (G.flags.p1_army && G.chars.p1.status === 'here' && G.chars.p1.favor < 35) return endGame('coup', 'p1');
    let crown = alive.slice().sort((a, b) => G.chars[b].prospect - G.chars[a].prospect || (rand() - 0.5))[0] || 'p4';
    const cc = G.chars[crown];
    if (cc.favor >= 80 && G.stats.trust >= 60 && G.levers[crown]) return endGame('regent', crown);
    const lover = PRINCES.find((id) => id !== crown && G.flags['affair_' + id] && G.chars[id].favor >= 75 && ['dead', 'defected'].indexOf(G.chars[id].status) < 0);
    if (lover) return endGame('flee', lover);
    return endGame('crown_' + crown, crown);
  }
  function endGame(id, who) {
    if (G.ending) return;
    const isNew = !META.endings[id];
    META.endings[id] = META.endings[id] || { n: 0, first: Date.now() };
    META.endings[id].n++; META.endings[id].last = Date.now();
    saveMeta();
    let crown = who;
    if (!crown) {
      const alive = PRINCES.filter((p) => ['dead', 'defected'].indexOf(G.chars[p].status) < 0);
      crown = alive.sort((a, b) => G.chars[b].prospect - G.chars[a].prospect)[0];
    }
    let tierKey = null;
    if (id.indexOf('crown_') === 0) { const f = G.chars[crown].favor; tierKey = f >= 55 ? 'good' : f < 30 ? 'bad' : 'mid'; }
    G.ending = { id, who: crown, isNew, tier: tierKey, night: G.night };
    G.phase = 'ended';
    save();
    emit('ending', G.ending);
  }

  // ---------- 开发者 ----------
  const dev = {
    jumpNight(n) {
      n = clamp(n | 0, 1, 7);
      G.ending = null; G.night = n;
      if (n > 3 && !G.flags.north_done) G.flags.north_done = 3;
      G.hand = G.hand.filter((d) => d.deadline >= n);
      startNight();
    },
    set(path, v) {
      const [a, b] = path.split('.');
      if (STATS.indexOf(a) >= 0) G.stats[a] = clamp(+v, 1, 99);
      else if (G.chars[a] && b) G.chars[a][b] = b === 'status' ? v : clamp(+v, 0, 100);
      save();
    },
    lever(id) { G.levers[id] = G.night; save(); },
    pretext(id) { G.pretexts[id] = G.night; save(); },
    reveal(id) { G.revealed[id] = { weak: true, secret: true }; save(); },
    flag(f) { G.flags[f] = G.night; save(); },
    ending(id) { G.ending = null; endGame(id, /^crown_/.test(id) ? id.slice(6) : undefined); },
    unlockAll() { ENDING_IDS.forEach((id) => { META.endings[id] = META.endings[id] || { n: 1, first: Date.now() }; }); saveMeta(); },
    resetMeta() { localStorage.removeItem(META_KEY); META = loadMeta(); },
    actions(n) { G.actionsLeft = n; save(); },
  };

  window.Engine = {
    PRINCES, NPCS, STATS, STAT_NAMES, TYPES, TYPE_NAMES, TYPE_DESC, GRADE_NAMES, GRADE_RANK, NIGHTS, REL, ENDING_IDS, MEMORY_FX, MEMORY_FX_DESC, INTENTS, EN_COST,
    get G() { return G; }, get META() { return META; },
    on, newRun, openDecree, chooseEvent, eventById, targetsFor, doDecree, cancelChong, swapDecree, rewind,
    northOptions, sendNorth, banquetCandidates, startBanquet, currentRound, banquetChoose, banquetFree, endBanquet, skipBanquet,
    endNight, nextNight, hintsFor, nameOf, fullName, gradeOf, patronOf, tier, canSee, rumorText, agoText,
    save, saveMeta, loadSave, clearSave, resume(s) { G = s; return G; }, quit() { G = null; clearSave(); },
    classifyLocal, dev, hasFx: (k) => (G ? hasFx(k) : false), fill,
  };
})();
