/* 懿旨·一局七夜 —— 界面 */
(function () {
  'use strict';
  const E = window.Engine;
  const DATA = window.DATA = window.DATA || {};
  const $app = document.getElementById('app');
  const $sheet = document.getElementById('sheet');
  const $toast = document.getElementById('toast');
  const sfx = (n, a) => { try { if (window.SFX && SFX[n]) SFX[n](a); } catch (e) { /* ignore */ } };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const P = (id) => (DATA.princes || {})[id] || { name: id, short: id };
  const W = () => DATA.world || {};
  const STAT_GLYPH = { trust: '信', fear: '忌', ears: '耳', silver: '银' };
  const TIER_NAMES = { cold: '冷', neutral: '平', warm: '暖' };

  // ---------- 立绘：先找 public/images/<id>.(png|webp|jpg)，没有就用 SVG ----------
  const IMG = {};
  function probeImages() {
    const ids = E.PRINCES.concat(E.NPCS, ['taihou', 'decree_en', 'decree_chong', 'decree_fa', 'decree_qian', 'seal']);
    ids.forEach((id) => {
      const exts = ['png'];
      (function tryNext(i) {
        if (i >= exts.length) return;
        const im = new Image();
        im.onload = () => { IMG[id] = im.src; document.querySelectorAll(`[data-emb="${id}"]`).forEach((el) => { el.innerHTML = `<img src="${im.src}" alt="">`; }); };
        im.onerror = () => tryNext(i + 1);
        im.src = `public/images/${id}.${exts[i]}`;
      })(0);
    });
  }
  function emb(id, cls) {
    const inner = IMG[id] ? `<img src="${IMG[id]}" alt="">` : ((DATA.emblems || {})[id] || `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" stroke-width="2"/><text x="60" y="74" font-size="40" text-anchor="middle" fill="currentColor">${esc(E.nameOf(id)).slice(0, 1)}</text></svg>`);
    return `<span class="emb ${cls || ''}" data-emb="${id}">${inner}</span>`;
  }

  // ---------- 小工具 ----------
  let toastTimer = null;
  function toast(msg, cls) {
    $toast.innerHTML = `<div class="t ${cls || ''}">${msg}</div>`;
    $toast.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $toast.classList.remove('on'), 2600);
  }
  function openSheet(html, cls) {
    $sheet.className = 'sheet ' + (cls || '');
    $sheet.innerHTML = `<div class="sheet-bg" data-act="closeSheet"></div><div class="sheet-body">${html}</div>`;
    requestAnimationFrame(() => $sheet.classList.add('on'));
  }
  function closeSheet() { $sheet.classList.remove('on'); setTimeout(() => { if (!$sheet.classList.contains('on')) $sheet.className = 'sheet hidden'; }, 250); }

  function fxDots(fx) {
    if (!fx) return '';
    const out = [];
    E.STATS.forEach((k) => { if (fx[k]) out.push(`<i class="dot ${Math.abs(fx[k]) >= 12 ? 'big' : ''}" title="${E.STAT_NAMES[k]}">${STAT_GLYPH[k]}</i>`); });
    if (fx.favor) Object.keys(fx.favor).forEach((id) => { if (E.PRINCES.indexOf(id) >= 0) out.push(`<i class="dot who">${esc(P(id).short || id).slice(0, 1)}</i>`); });
    if (fx.lever || fx.pretext) out.push('<i class="dot key">柄</i>');
    if (fx.memory) out.push('<i class="dot mem">传</i>');
    return out.length ? `<span class="dots">${out.join('')}</span>` : '';
  }
  function changeLine(ch) {
    if (!ch || !ch.length) return '';
    const parts = [];
    ch.forEach((c) => {
      if (c.k === 'lever') parts.push(`<b class="key">得${esc(E.nameOf(c.who))}的把柄</b>`);
      else if (c.k === 'pretext') parts.push(`<b class="key">得遣走${esc(E.nameOf(c.who))}的由头</b>`);
      else if (c.k === 'reveal') parts.push(`<b class="key">看清了${esc(E.nameOf(c.who))}的${c.what === 'weak' ? '软肋' : '秘密'}</b>`);
      else if (c.d) {
        const name = c.who === 'player' ? E.STAT_NAMES[c.k] : `${E.nameOf(c.who)}${c.k === 'favor' ? '好感' : '储望'}`;
        parts.push(`<span class="${c.d > 0 ? 'up' : 'down'}">${esc(name)} ${c.d > 0 ? '+' : ''}${Math.round(c.d)}</span>`);
      }
    });
    return `<div class="changes">${parts.join('')}</div>`;
  }

  // ---------- 引擎事件 -> 手感 ----------
  E.on((type, d) => {
    if (type === 'open') sfx('open');
    if (type === 'done') { sfx('done'); stampFx(); }
    if (type === 'expire') { sfx('expire'); }
    if (type === 'warned') toast(`前世的记忆挡了一下：${E.STAT_NAMES[d]}险些失控。`, 'warn');
    if (type === 'changes') {
      const up = d.some((c) => c.who === 'player' && c.d > 0); const down = d.some((c) => c.who === 'player' && c.d < 0);
      if (up || down) sfx('stat', up && !down);
      flashStats(d);
    }
  });
  function stampFx() {
    const el = document.createElement('div');
    el.className = 'stamp-fx';
    el.innerHTML = emb('seal');
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }
  let pendingFlash = [];
  function flashStats(ch) { pendingFlash = pendingFlash.concat(ch.filter((c) => c.who === 'player' && c.d)); }
  function applyFlash() {
    pendingFlash.forEach((c) => {
      const el = document.querySelector(`.stat[data-k="${c.k}"]`);
      if (!el) return;
      const f = document.createElement('span');
      f.className = 'float ' + (c.d > 0 ? 'up' : 'down');
      f.textContent = (c.d > 0 ? '+' : '') + Math.round(c.d);
      el.appendChild(f);
      el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
      setTimeout(() => f.remove(), 1500);
    });
    pendingFlash = [];
  }

  // ---------- 视图状态 ----------
  const V = { screen: 'title', sub: null, evResult: null, banq: null, decreeOpened: false, northRes: null };

  function render() {
    const G = E.G;
    if (V.screen === 'title' || !G) return renderTitle();
    if (V.screen === 'prologue') return renderPrologue();
    if ((G.phase === 'ended' || G.ending) && !V.hold) { G.phase = 'ended'; return renderEnding(); }
    $app.innerHTML = `<div class="game night-${G.night} ph-${V.hold || G.phase}">${topBar()}${handBar()}<main class="stage">${stage()}</main>${court()}</div>`;
    applyFlash();
    const inp = document.getElementById('freeInput');
    if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); act('free'); } });
    const log = document.querySelector('.dialog');
    if (log) log.scrollTop = log.scrollHeight;
  }

  function topBar() {
    const G = E.G;
    const lamps = Array.from({ length: 7 }, (_, i) => `<i class="lamp ${i + 1 < G.night ? 'past' : i + 1 === G.night ? 'now' : ''}"></i>`).join('');
    const stats = E.STATS.map((k) => {
      const v = G.stats[k];
      const danger = v <= 15 || v >= 85 ? 'danger' : '';
      return `<div class="stat ${danger}" data-k="${k}" data-act="statInfo" data-arg="${k}"><span class="g">${STAT_GLYPH[k]}</span><span class="bar"><span style="height:${v}%"></span></span><span class="v">${v}</span></div>`;
    }).join('');
    const dis = Array.from({ length: 3 }, (_, i) => `<i class="${i < G.disappoint ? 'on' : ''}"></i>`).join('');
    const nn = (W().nightNames || [])[G.night - 1] || `第${'一二三四五六七'[G.night - 1]}夜`;
    return `<header class="top">
      <div class="row1"><div class="lamps">${lamps}</div><div class="nname">${esc(nn)}</div><button class="icon" data-act="menu" aria-label="菜单">≡</button></div>
      <div class="row2"><div class="stats">${stats}</div>
        <div class="meta">
          <div class="dis" title="太后的失望，三道出局"><span>失望</span>${dis}</div>
          <button class="mini ${G.rewindsLeft ? '' : 'off'}" data-act="rewind">回溯 ${G.rewindsLeft}</button>
        </div></div></header>`;
  }
  function decreeCard(d, small) {
    const G = E.G;
    const left = d.deadline - G.night;
    const due = left <= 0 ? '<b class="due">限今夜</b>' : '限明夜';
    const chong = G.chongTarget && G.chongTarget.uid === d.uid ? `<em>已约${esc(E.nameOf(G.chongTarget.who))}</em>` : '';
    return `<div class="dcard t-${d.type} g-${d.grade} ${small ? 'small' : ''}" data-act="decree" data-arg="${d.uid}">
      ${emb('decree_' + d.type, 'dicon')}
      <div class="dtxt"><b>${E.TYPE_NAMES[d.type]}</b><span class="grade">${E.GRADE_NAMES[d.grade]}</span>${due}${chong}</div></div>`;
  }
  function handBar() {
    const G = E.G;
    const cards = G.hand.map((d) => decreeCard(d, true)).join('');
    const slots = G.hand.length < 2 ? Array.from({ length: 2 - G.hand.length }, () => '<div class="dcard empty">空</div>').join('') : '';
    return `<section class="hand">${cards}${slots}<button class="mini swap ${G.swapsLeft ? '' : 'off'}" data-act="swapPick">换旨 ${G.swapsLeft}</button></section>`;
  }
  function court() {
    const G = E.G;
    const chips = E.PRINCES.map((id) => {
      const c = G.chars[id];
      const hints = E.hintsFor(id);
      const st = { away: '离京', front: '出征', dead: '殁', defected: '叛' }[c.status] || '';
      return `<button class="chip ${c.status} ${hints.length ? 'has-hint' : ''}" data-act="who" data-arg="${id}">
        ${emb(id, 'cemb')}<span class="cn">${esc(P(id).short || id)}</span>
        <span class="bars"><span class="fav" style="width:${c.favor}%"></span></span>
        <span class="bars pro"><span style="width:${c.prospect}%"></span></span>
        ${st ? `<span class="st">${st}</span>` : ''}${hints.length ? '<span class="red">●</span>' : ''}</button>`;
    }).join('');
    return `<nav class="court">${chips}<button class="chip npc" data-act="npcs">${emb('n1', 'cemb')}<span class="cn">宫人</span></button></nav>`;
  }

  // ---------- 舞台 ----------
  function stage() {
    const G = E.G;
    switch (V.hold || G.phase) {
      case 'dusk': return stageDusk();
      case 'north': return stageNorth();
      case 'day': return V.sub === 'event' ? stageEvent() : V.sub === 'pickBanquet' ? stagePickBanquet() : stageDay();
      case 'banquet': return stageBanquet();
      case 'nightEnd': return stageNightEnd();
      default: return '';
    }
  }
  function stageDusk() {
    const G = E.G;
    const notes = (G.duskNotes || []).map((n) => n.kind === 'expire'
      ? `<p class="note bad">「${E.TYPE_NAMES[n.decree.type]}」旨过期未办。${esc(n.text)}</p>`
      : `<p class="note">${esc(n.text)}</p>`).join('');
    const dusk = (W().dusk || [])[(G.night - 1) % Math.max(1, (W().dusk || []).length)] || '';
    if (G.pending) {
      const d = G.pending;
      return `<div class="phase-title">酉时 · 拆旨</div><p class="mood">${esc(dusk)}</p>${notes}
        <div class="scroll sealed g-${d.grade}" data-act="open">
          <div class="rod top"></div>
          <div class="paper"><div class="seal-wrap">${emb('seal', 'sealemb')}</div><div class="hint">慈宁宫来人，${E.GRADE_NAMES[d.grade]}封<br>点按，拆开</div></div>
          <div class="rod bottom"></div></div>`;
    }
    return '';
  }
  function decreeFull(d, opening) {
    return `<div class="scroll open ${opening ? 'opening' : ''} t-${d.type} g-${d.grade}">
      <div class="rod top"></div>
      <div class="paper">
        <div class="dhead">${emb('decree_' + d.type, 'dbig')}<div><div class="dtype">${E.TYPE_NAMES[d.type]}<small>${E.GRADE_NAMES[d.grade]}</small></div><div class="ddesc">${E.TYPE_DESC[d.type]}；对象须${E.GRADE_NAMES[d.grade]}品以上</div></div></div>
        <p class="dtext">${esc(d.text)}</p>
        <div class="dfoot">限 ${d.deadline - E.G.night <= 0 ? '今夜' : '明夜'} 子时前办成 ${emb('seal', 'sealsm')}</div>
      </div><div class="rod bottom"></div></div>`;
  }
  function stageNorth() {
    const N = DATA.north || {};
    let pre = '';
    if (V.openedForNorth) { pre = decreeFull(V.openedForNorth, true); V.openedForNorth = null; }
    if (V.northRes) {
      const r = V.northRes;
      return `<div class="phase-title">北境 · 点将</div>${r.pick ? `<p class="say">${esc(r.pick)}</p>` : ''}<p class="narr">${esc(r.text)}</p>${changeLine(r.changes)}
        <button class="primary" data-act="northDone">退下</button>`;
    }
    const opts = E.northOptions().map((o) => `<button class="choice" data-act="north" data-arg="${o.id}">${emb(o.id, 'cemb')}<span><b>${esc(E.fullName(o.id))}</b>${o.foresee ? `<small class="foresee">前世所见：${esc(o.foresee)}</small>` : `<small>${esc(P(o.id).item || '')}</small>`}</span></button>`).join('');
    return `${pre}<div class="phase-title alarm">第三夜 · 北境告急</div><p class="narr">${esc(N.text || '北境急报。太后命你定一人出征。')}</p>
      <p class="tip">必须派一人。派谁，后果完全不同。</p><div class="choices">${opts || '<p>京中已无皇子可派。</p><button class="primary" data-act="northSkip">只好空着</button>'}</div>`;
  }
  function stageDay() {
    const G = E.G;
    const pips = Array.from({ length: Math.max(G.actionsLeft, 0) }, () => '<i class="pip"></i>').join('');
    let html = '';
    if (V.justOpened) {
      html += decreeFull(V.justOpened, true);
      V.justOpened = null;
    }
    html += `<div class="phase-title">戌时 · 行事 <span class="pips">${pips || '<small>时辰已尽</small>'}</span></div>`;
    // 懿旨
    const decs = G.hand.map((d) => {
      const isChong = G.chongTarget && G.chongTarget.uid === d.uid;
      return `<button class="act decree t-${d.type}" data-act="decree" data-arg="${d.uid}">${emb('decree_' + d.type, 'aemb')}
        <span><b>办旨 · ${E.TYPE_NAMES[d.type]}${E.GRADE_NAMES[d.grade]}</b><small>${isChong ? `今夜与${esc(E.nameOf(G.chongTarget.who))}夜宴时办成` : esc(d.text).slice(0, 26) + '…'}</small></span>
        <em class="due">${d.deadline - G.night <= 0 ? '限今夜' : '限明夜'}</em></button>`;
    }).join('');
    const evs = G.offered.map((id) => {
      const e = E.eventById(id); if (!e) return '';
      return `<button class="act ev ${G.actionsLeft <= 0 ? 'off' : ''}" data-act="event" data-arg="${id}">${emb(e.who || 'taihou', 'aemb')}
        <span><b>${esc(e.title)}</b><small>${esc(E.nameOf(e.who))} · ${esc(e.text).slice(0, 22)}…</small></span></button>`;
    }).join('');
    html += `<div class="acts">${decs}${evs || '<p class="tip">今日宫中无事可做——这本身就不寻常。</p>'}</div>`;
    html += `<button class="primary night" data-act="toBanquet">${G.actionsLeft > 0 ? '不等了，' : ''}入夜 · 赴宴</button>`;
    return html;
  }
  function stageEvent() {
    const G = E.G;
    const e = E.eventById(V.evId);
    if (!e) { V.sub = null; return stageDay(); }
    if (V.evResult) {
      return `<div class="evcard">${emb(e.who || 'taihou', 'evemb')}<h3>${esc(e.title)}</h3>
        <p class="narr">${esc(V.evResult.result || '')}</p>${changeLine(V.evResult.changes)}
        <button class="primary" data-act="evBack">${G.ending ? '……' : '退下'}</button></div>`;
    }
    const ch = e.choices.map((c, i) => `<button class="choice" data-act="evChoose" data-arg="${i}"><span><b>${esc(c.label)}</b>${c.hint ? `<small>${esc(c.hint)}</small>` : ''}</span>${fxDots(c.effects)}</button>`).join('');
    return `<div class="evcard">${emb(e.who || 'taihou', 'evemb')}<h3>${esc(e.title)}</h3><div class="who">${esc(E.fullName(e.who))}</div>
      <p class="narr">${esc(e.text)}</p><div class="choices">${ch}</div>
      <button class="ghost" data-act="evCancel">先不理会</button></div>`;
  }
  function stagePickBanquet() {
    const G = E.G;
    const cands = E.banquetCandidates();
    const forced = G.chongTarget && G.chongTarget.who;
    const list = cands.map((id) => {
      const c = G.chars[id];
      const dis = forced && forced !== id;
      return `<button class="choice banq ${dis ? 'off' : ''}" data-act="${dis ? '' : 'banquet'}" data-arg="${id}">${emb(id, 'cemb')}
        <span><b>${esc(E.fullName(id))}</b><small>${esc((DATA.banquets || {})[id] ? DATA.banquets[id].setting : '')}</small></span>
        <em class="tier ${E.tier(id)}">${TIER_NAMES[E.tier(id)]}</em></button>`;
    }).join('');
    return `<div class="phase-title">子时 · 夜宴</div>
      <p class="tip">${forced ? `宠旨在身：今夜须与${esc(E.nameOf(forced))}相对。` : '今夜，见谁？'}</p>
      <div class="choices">${list || '<p class="tip">京中已无人可见。</p>'}</div>
      <div class="row-btns"><button class="ghost" data-act="evCancel">回去再办点事</button>${forced ? '<button class="ghost" data-act="cancelChong">另择他人（宠旨暂缓）</button>' : '<button class="ghost" data-act="skipBanquet">独坐，不赴宴</button>'}</div>`;
  }
  function stageBanquet() {
    const G = E.G; const b = G.banquet; const B = (DATA.banquets || {})[b.who] || {};
    const lines = [];
    lines.push(`<p class="setting">${esc(B.setting || '')}</p>`);
    if (b.intro) lines.push(`<p class="line them">${esc(b.intro)}</p>`);
    if (b.memLine) lines.push(`<p class="line them memline">${esc(b.memLine)}</p>`);
    b.transcript.forEach((t) => { lines.push(`<p class="line them">${esc(t.q)}</p><p class="line me">${esc(t.a)}</p><p class="line them reply">${esc(t.r)}</p>`); });
    if (V.banq && V.banq.changes) lines.push(changeLine(V.banq.changes));
    if (V.banq && V.banq.broke) lines.push('<p class="broke">——破防——</p>');
    let ctrl;
    if (V.banqEnd) {
      const r = V.banqEnd;
      lines.push(`<p class="line outro">${esc(r.outro)}</p>`);
      if (r.chong) lines.push(r.chong.ok ? `<p class="note good">宠旨办成。${esc(r.chong.line || '')}</p>` : '<p class="note bad">夜宴不欢，宠旨没办成。</p>');
      ctrl = `<button class="primary" data-act="toNight">${G.ending ? '……' : '散席 · 入夜'}</button>`;
    } else if (V.thinking) {
      ctrl = '<div class="thinking">他在斟酌你的话……</div>';
    } else {
      const r = E.currentRound();
      if (r) {
        lines.push(`<p class="line them now">${esc(r.line)}</p>`);
        const opts = r.options.map((o, i) => `<button class="choice" data-act="banqChoose" data-arg="${i}"><span><b>${esc(o.label)}</b></span>${fxDots(o.effects)}</button>`).join('');
        ctrl = `<div class="choices">${opts}</div>
          <div class="free"><input id="freeInput" maxlength="60" placeholder="或者，说你自己的话……" autocomplete="off"><button data-act="free">说</button></div>
          <div class="round">第 ${b.i + 1} / ${b.rounds.length} 轮${window.AI && AI.enabled() ? ' · AI 在听' : ''}</div>`;
      } else ctrl = '<button class="primary" data-act="banqEnd">散席</button>';
    }
    return `<div class="banquet">
      <div class="bhead">${emb(b.who, 'bemb')}<div><b>${esc(E.fullName(b.who))}</b><small>好感 ${G.chars[b.who].favor} · 储望 ${G.chars[b.who].prospect}</small></div></div>
      <div class="dialog">${lines.join('')}</div>${ctrl}</div>`;
  }
  const TAG_SHORT = { gift: '施恩', tryst: '私会', punish: '使其失势', exile: '遣其出京', cover_for: '替其遮掩', betray: '出卖', bribe: '收其好处', affair: '私情', plot: '谋害', side_with: '站队', north: '送上北境' };
  function stageNightEnd() {
    const G = E.G; const r = G.nightReport || { spread: [], drift: [] };
    const see = E.canSee();
    const items = r.spread.filter((s) => s.to !== 'taihou' || true).slice(0, 8).map((s) => {
      if (!see) return '';
      const dist = s.tag !== s.orig;
      return `<li class="${dist ? 'dist' : ''}">${esc(E.nameOf(s.from))} → <b>${esc(E.nameOf(s.to))}</b>：你${esc(TAG_SHORT[s.orig])}${esc(E.nameOf(s.subject))}${dist ? `，传成了「${esc(TAG_SHORT[s.tag])}」` : ''}</li>`;
    }).join('');
    const vague = !see && r.spread.length ? `<p class="note bad">${esc(((DATA.rumors || {}).vague || ['宫里有人在传你的事。'])[0])}</p>` : '';
    const dawn = (W().dawn || [])[(G.night - 1) % Math.max(1, (W().dawn || []).length)] || '';
    return `<div class="phase-title">丑时 · 流言</div>${items ? `<ul class="rumors">${items}</ul>` : vague || '<p class="tip">今夜宫里很静。</p>'}
      <p class="tip small">宫中用度：银两 −1，耳目 −1；朝臣健忘，忌惮 −2；圣躬不豫，储望各有浮动。</p>
      <p class="mood">${esc(dawn)}</p>
      <button class="primary" data-act="next">${G.night >= 7 ? '天明 · 大行' : '天明 · 下一夜'}</button>`;
  }

  // ---------- 人物卡 ----------
  function whoSheet(id) {
    const G = E.G; const c = G.chars[id]; const p = P(id);
    const rv = G.revealed[id] || {};
    const hints = E.hintsFor(id).map((h) => `<p class="redhint ${h.vague ? 'vague' : ''}">${esc(h.text)}</p>`).join('');
    const rel = E.REL[id] || {};
    const foes = Object.keys(rel).filter((k) => rel[k] <= -0.5).map((k) => P(k).short).join('、');
    const friends = Object.keys(rel).filter((k) => rel[k] > 0).map((k) => P(k).short).join('、');
    const lev = G.levers[id] ? '<span class="tag key">握有把柄</span>' : '';
    const pre = G.pretexts[id] ? '<span class="tag key">有遣走的由头</span>' : '';
    openSheet(`<div class="who-card">
      <div class="whead">${emb(id, 'wemb')}<div><h3>${esc(p.name)}</h3><div class="sub">${esc(p.short)} · ${p.age || ''}岁 · ${{ here: '在京', away: '已离京', front: '在北境', dead: '已殁', defected: '已叛' }[c.status]}</div>${lev}${pre}</div></div>
      <p class="quote">「${esc(p.quote || '')}」</p>
      <div class="meters"><label>对你的好感<span class="m"><span style="width:${c.favor}%"></span></span><b>${c.favor}</b></label>
      <label>储望<span class="m pro"><span style="width:${c.prospect}%"></span></span><b>${c.prospect}</b></label></div>
      ${hints ? `<div class="hints">${hints}</div>` : ''}
      <dl><dt>身份</dt><dd>${esc(p.identity)}</dd><dt>其人</dt><dd>${esc(p.look)}</dd><dt>态度</dt><dd>${esc(p.attitude)}</dd><dt>野心</dt><dd>${esc(p.ambition)}</dd>
      <dt>软肋</dt><dd>${rv.weak ? esc(p.weak && p.weak.text) + `<br><small class="kw">也许可以提起：${esc(((p.weak && p.weak.keywords) || []).join('、'))}</small>` : '<span class="locked">尚未看清。夜宴里，也许一句话就能戳中。</span>'}</dd>
      <dt>秘密</dt><dd>${rv.secret ? esc(p.secret && p.secret.text) : '<span class="locked">不知道。</span>'}</dd>
      <dt>利害</dt><dd>${foes ? `与${esc(foes)}不共戴天` : ''}${friends ? `；与${esc(friends)}走得近` : ''}。帮他，便是得罪他们。</dd></dl>
      <button class="ghost" data-act="closeSheet">合上</button></div>`);
  }
  function npcSheet() {
    const G = E.G;
    const list = E.NPCS.map((id) => {
      const n = (W().npcs || {})[id] || {}; const c = G.chars[id];
      const hints = E.hintsFor(id).slice(0, 1).map((h) => `<p class="redhint">${esc(h.text)}</p>`).join('');
      return `<div class="npc">${emb(id, 'nemb')}<div><b>${esc(n.name || id)}</b><small>${esc(n.role || '')} · ${E.GRADE_NAMES[E.gradeOf(id)]}品 · 靠山${esc(E.nameOf(E.patronOf(id)))}${c.status !== 'here' ? ' · 已离宫' : ''}${G.levers[id] ? ' · 握有把柄' : ''}</small><p>${esc(n.desc || '')}</p>${hints}</div></div>`;
    }).join('');
    openSheet(`<h3 class="sh">宫中人</h3><div class="npcs">${list}</div><button class="ghost" data-act="closeSheet">合上</button>`);
  }
  function decreeSheet(uid) {
    const G = E.G; const d = G.hand.find((x) => x.uid === uid); if (!d) return;
    const canAct = G.phase === 'day';
    const ts = E.targetsFor(d);
    const rows = ts.map((t) => `<button class="target ${t.ok && canAct ? '' : 'off'}" data-act="${t.ok && canAct ? 'doDecree' : ''}" data-arg="${uid}|${t.id}">${emb(t.id, 'temb')}<span><b>${esc(E.fullName(t.id))}</b><small>${esc(t.need)}</small></span></button>`).join('');
    const tip = d.type === 'chong' ? '宠旨若落在皇子身上，须在今夜夜宴中与他相对，且不欢而散则不算办成。' : '每办一道旨，花一次行事。';
    openSheet(`${decreeFull(d)}${canAct ? `<p class="tip">${tip}${G.actionsLeft <= 0 && d.type !== 'chong' ? '<br><b class="due">今日行事已尽。</b>' : ''}</p><div class="targets">${rows}</div>` : '<p class="tip">白日行事时方可办旨。</p>'}<button class="ghost" data-act="closeSheet">合上</button>`, 'tall');
  }
  function swapSheet() {
    const G = E.G;
    if (!G.swapsLeft) return toast('本局的换旨已经用过了。');
    if (!G.hand.length) return toast('手上没有可换的旨。');
    const cost = E.hasFx('free_swap') ? '前世记忆：此番无代价' : '代价：太后信任 −8';
    openSheet(`<h3 class="sh">换旨</h3><p class="tip">一局只有一次。递回一道旨，太后另拟一道。${cost}。</p><div class="acts">${G.hand.map((d) => `<button class="act" data-act="doSwap" data-arg="${d.uid}">${emb('decree_' + d.type, 'aemb')}<span><b>${E.TYPE_NAMES[d.type]}·${E.GRADE_NAMES[d.grade]}</b><small>${esc(d.text).slice(0, 30)}</small></span></button>`).join('')}</div><button class="ghost" data-act="closeSheet">算了</button>`);
  }
  function statInfo(k) {
    const desc = {
      trust: '太后待你几分真心。归零，你是弃子；满了，她要你陪她一路走到底。',
      fear: '朝臣怕你几分。归零，谁都敢踩你；满了，群臣要清君侧。',
      ears: '宫人耳目。决定你能看清多少流言、白日能撞见几件事。归零，你成了瞎子；满了，皇城司盯上你。',
      silver: '私库银两。恩旨要花钱。归零，亏空下狱；满了，就是贪墨。',
    }[k];
    openSheet(`<h3 class="sh">${E.STAT_NAMES[k]} · ${E.G.stats[k]}</h3><p class="narr">${desc}</p><p class="tip">任何一项触到 0 或 100，都会出事。</p><button class="ghost" data-act="closeSheet">知道了</button>`);
  }

  // ---------- 菜单、图鉴、设置、开发者 ----------
  function menuSheet() {
    const inGame = !!E.G && V.screen === 'game';
    openSheet(`<h3 class="sh">${esc(W().title || '懿旨·一局七夜')}</h3><div class="menu">
      ${inGame ? '<button data-act="log">本局起居注</button>' : ''}
      <button data-act="codex">结局图鉴（${Object.keys(E.META.endings).length}/${E.ENDING_IDS.length}）</button>
      <button data-act="settings">设置 · AI 裁判</button>
      <button data-act="mute">${window.SFX && SFX.muted ? '开启声音' : '静音'}</button>
      ${inGame ? '<button data-act="restart" class="danger">重开一局</button>' : ''}
      <button data-act="devPanel" class="dev">开发者面板</button>
      ${inGame ? '<button data-act="toTitle">回到题签</button>' : ''}
      </div><button class="ghost" data-act="closeSheet">合上</button>`);
  }
  function codexHTML() {
    const EN = DATA.endings || {};
    return E.ENDING_IDS.map((id) => {
      const e = EN[id] || {}; const got = E.META.endings[id];
      return got ? `<div class="codex got"><b>${esc(e.title || id)}</b><small>${esc(e.verse || '')}</small><em>前世记忆 · ${esc((e.memory || {}).name || '')}</em></div>`
        : `<div class="codex"><b class="blur">${esc(e.title || '????')}</b><small>${esc(e.hint || '……')}</small></div>`;
    }).join('');
  }
  function codexSheet() {
    openSheet(`<h3 class="sh">结局图鉴 · ${Object.keys(E.META.endings).length}/${E.ENDING_IDS.length}</h3><div class="codexes">${codexHTML()}</div><button class="ghost" data-act="closeSheet">合上</button>`, 'tall');
  }
  function logSheet() {
    const G = E.G;
    const rows = G.log.slice().reverse().map((l) => `<li><em>第${'一二三四五六七'[l.night - 1] || l.night}夜</em>${esc(l.text)}</li>`).join('');
    openSheet(`<h3 class="sh">起居注</h3><ul class="log">${rows || '<li>尚无记载。</li>'}</ul><button class="ghost" data-act="closeSheet">合上</button>`, 'tall');
  }
  function settingsSheet() {
    const a = E.META.ai;
    openSheet(`<h3 class="sh">AI 裁判（可选）</h3>
      <p class="tip">不填也能完整玩通：自由输入由本地规则裁判判断。填了之后，AI 只负责判断你那句话的意图、并让皇子即兴回一句；数值与结局仍由本地规则决定。兼容 OpenAI / DeepSeek 的 /chat/completions 接口。Key 只存在本机浏览器里。</p>
      <label class="f"><input type="checkbox" id="aiOn" ${a.enabled ? 'checked' : ''}> 启用 AI 裁判</label>
      <label class="f">接口地址<input id="aiUrl" value="${esc(a.baseUrl)}" placeholder="https://api.deepseek.com"></label>
      <label class="f">模型<input id="aiModel" value="${esc(a.model)}" placeholder="deepseek-chat"></label>
      <label class="f">API Key<input id="aiKey" type="password" value="${esc(a.key)}" placeholder="sk-..."></label>
      <div class="row-btns"><button class="primary" data-act="aiSave">保存</button><button class="ghost" data-act="aiTest">测试连接</button></div>
      <p id="aiMsg" class="tip"></p><button class="ghost" data-act="closeSheet">合上</button>`);
  }
  function devSheet() {
    const G = E.G;
    if (!G) { openSheet('<h3 class="sh">开发者面板</h3><p class="tip">先开一局。</p><button data-act="devUnlock" class="ghost">解锁全部结局</button><button data-act="devResetMeta" class="ghost">清空图鉴与记忆</button><button class="ghost" data-act="closeSheet">合上</button>'); return; }
    const stats = E.STATS.map((k) => `<label>${E.STAT_NAMES[k]}<input type="number" data-dev="${k}" value="${G.stats[k]}"></label>`).join('');
    const ps = E.PRINCES.map((id) => `<div class="devp"><b>${esc(P(id).short)}</b><label>好感<input type="number" data-dev="${id}.favor" value="${G.chars[id].favor}"></label><label>储望<input type="number" data-dev="${id}.prospect" value="${G.chars[id].prospect}"></label>
      <select data-dev="${id}.status">${['here', 'away', 'front', 'dead', 'defected'].map((s) => `<option ${G.chars[id].status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <button data-act="devLever" data-arg="${id}">把柄</button><button data-act="devReveal" data-arg="${id}">看透</button></div>`).join('');
    const ends = E.ENDING_IDS.map((id) => `<option>${id}</option>`).join('');
    openSheet(`<h3 class="sh">开发者面板</h3>
      <div class="dev-row">跳到第 ${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button data-act="devJump" data-arg="${n}">${n}</button>`).join('')} 夜</div>
      <div class="dev-grid">${stats}</div>${ps}
      <div class="dev-row"><button data-act="devApply" class="primary">应用数值</button><button data-act="devActions">行事+3</button><button data-act="devRewind">回溯+2</button></div>
      <div class="dev-row"><select id="devEnd">${ends}</select><button data-act="devEnding">直达结局</button></div>
      <div class="dev-row"><input id="devFlag" placeholder="flag 名"><button data-act="devFlag">设 flag</button></div>
      <div class="dev-row"><button data-act="devUnlock">解锁全部结局</button><button data-act="devResetMeta">清空图鉴</button></div>
      <p class="tip small">种子 ${G.seed} · flags: ${esc(Object.keys(G.flags).join(', ') || '无')}</p>
      <button class="ghost" data-act="closeSheet">合上</button>`, 'tall');
  }

  // ---------- 题签 / 序章 / 记忆选择 ----------
  function renderTitle() {
    const has = E.loadSave();
    const n = Object.keys(E.META.endings).length;
    $app.innerHTML = `<div class="title-screen">
      <div class="moon"></div>
      <h1><span>懿</span><span>旨</span></h1><div class="subtitle">一局七夜</div>
      <p class="lede">老皇帝只剩七夜。你是太后的心腹女官。<br>五位皇子，七道懿旨，一个人登基。</p>
      <div class="tbtns">
        ${has && has.phase !== 'ended' ? `<button class="primary" data-act="continue">续局 · 第${'一二三四五六七'[has.night - 1]}夜</button>` : ''}
        <button class="${has && has.phase !== 'ended' ? 'ghost' : 'primary'}" data-act="newRun">${E.META.runs ? '再开一局' : '开局'}</button>
        <button class="ghost" data-act="codex">结局图鉴 ${n}/${E.ENDING_IDS.length}</button>
        <button class="ghost" data-act="settings">设置</button>
      </div>
      <div class="foot">已历 ${E.META.runs} 局 <button class="link" data-act="devPanel">·</button></div></div>`;
  }
  function memoryPick() {
    const got = E.ENDING_IDS.filter((id) => E.META.endings[id]);
    if (!got.length) return startRun([]);
    V.carry = (E.META.lastCarried || []).filter((id) => E.META.endings[id]).slice(0, 2);
    renderMemoryPick();
  }
  function fxDesc(id) {
    const fx = E.MEMORY_FX[id] || {};
    if (fx.reveal) return `开局便看清${P(fx.reveal[0]).short || fx.reveal[0]}的${fx.reveal[1] === 'weak' ? '软肋' : '秘密'}`;
    if (fx.stat) return Object.keys(fx.stat).map((k) => `开局${E.STAT_NAMES[k]} +${fx.stat[k]}`).join('，');
    const k = Object.keys(fx)[0];
    return E.MEMORY_FX_DESC[k] || '';
  }
  function renderMemoryPick() {
    const EN = DATA.endings || {};
    const got = E.ENDING_IDS.filter((id) => E.META.endings[id]);
    const list = got.map((id) => {
      const m = (EN[id] || {}).memory || {}; const on = V.carry.indexOf(id) >= 0;
      return `<button class="mem ${on ? 'on' : ''}" data-act="toggleMem" data-arg="${id}"><b>${esc(m.name || id)}</b><small>「${esc(m.text || '')}」</small><em>${esc(fxDesc(id))}</em></button>`;
    }).join('');
    $app.innerHTML = `<div class="mempick"><h2>前世记忆</h2><p class="tip">你好像已经活过这七夜。带上至多两段记忆，再来一次。</p><div class="mems">${list}</div>
      <button class="primary" data-act="startWithMem">带着 ${V.carry.length} 段记忆入宫</button></div>`;
  }
  function startRun(carry) {
    E.newRun(carry);
    V.screen = E.META.seenPrologue ? 'game' : 'prologue';
    V.sub = null; V.evResult = null; V.banq = null; V.banqEnd = null; V.northRes = null; V.pIdx = 0;
    render();
  }
  function renderPrologue() {
    const ps = W().prologue || ['大胤。'];
    const i = V.pIdx || 0;
    $app.innerHTML = `<div class="prologue" data-act="prologueNext"><div class="pp">${ps.slice(0, i + 1).map((p, k) => `<p class="${k === i ? 'fresh' : ''}">${esc(p)}</p>`).join('')}</div>
      <div class="ptap">${i < ps.length - 1 ? '点按继续' : '点按入宫'}</div><button class="link skip" data-act="prologueSkip">跳过</button></div>`;
  }

  // ---------- 结局 ----------
  function endingData() {
    const G = E.G; const en = G.ending; const e = (DATA.endings || {})[en.id] || {};
    let text = e.text;
    if (text && typeof text === 'object') text = text[en.tier || 'mid'] || text.mid || '';
    return { G, en, e, text: text || '' };
  }
  // 差一点：离另一个结局只差几步，引人再来
  function nearMiss() {
    const G = E.G; const en = G.ending; const out = [];
    const alive = E.PRINCES.filter((id) => ['dead', 'defected'].indexOf(G.chars[id].status) < 0);
    const byPro = alive.slice().sort((a, b) => G.chars[b].prospect - G.chars[a].prospect);
    if (/^crown_|^regent|^flee/.test(en.id) && byPro.length > 1) {
      const top = en.id.indexOf('crown_') === 0 ? en.id.slice(6) : byPro[0];
      const second = byPro.find((id) => id !== top);
      const gap = G.chars[top].prospect - G.chars[second].prospect;
      if (second && gap <= 12) out.push(`${P(second).short}的储望只差 ${gap}。再推一把，坐上去的就是他。`);
    }
    const crown = en.who;
    if (crown && /^crown_/.test(en.id)) {
      const c = G.chars[crown]; const miss = [];
      if (c.favor < 80) miss.push(`他对你的好感还差 ${80 - c.favor}`);
      if (G.stats.trust < 60) miss.push(`太后信任还差 ${60 - G.stats.trust}`);
      if (!G.levers[crown]) miss.push('你手里没有他的把柄');
      if (miss.length <= 2) out.push(`离「垂帘」只差：${miss.join('，')}。`);
    }
    if (!/flee/.test(en.id)) {
      const lov = E.PRINCES.find((id) => G.flags['affair_' + id]);
      if (lov && G.chars[lov].favor < 75) out.push(`你和${P(lov).short}之间，还差一点。好感 ${G.chars[lov].favor}/75。`);
    }
    if (/_zero$|_max$|^cold$/.test(en.id) && G.rewindsLeft > 0) out.push(`止于第${'一二三四五六七'[Math.min(en.night, 7) - 1]}夜。你还有 ${G.rewindsLeft} 次回溯。`);
    if (/_zero$|_max$/.test(en.id)) {
      const k = en.id.split('_')[0];
      out.push(`${E.STAT_NAMES[k]}是这一局的死穴。下一局，盯住它。`);
    }
    return out.slice(0, 2);
  }
  function unknownSecret() {
    const G = E.G;
    const ids = E.PRINCES.filter((id) => !(G.revealed[id] || {}).secret);
    if (!ids.length) return null;
    const id = ids[(G.seed + G.night) % ids.length];
    const s = (P(id).secret || {}).text || '';
    return { id, head: s.slice(0, 7), tail: s.slice(7) };
  }
  function renderEnding() {
    const { G, en, e, text } = endingData();
    const n = Object.keys(E.META.endings).length;
    const crownName = en.who ? E.fullName(en.who) : '';
    const sec = unknownSecret();
    const good = /crown|regent|flee/.test(en.id) && en.tier !== 'bad';
    if (V.endingPlayed !== G.seed + en.id) { V.endingPlayed = G.seed + en.id; sfx('ending', good); }
    $app.innerHTML = `<div class="ending">
      <div class="ecard" id="ecard">
        <div class="ec-top"><span>懿旨 · 一局七夜</span><span>第${E.META.runs}局</span></div>
        <div class="ec-body">
          <h1 class="etitle">${esc(e.title || en.id)}</h1>
          <p class="verse">${esc(e.verse || '').replace(/[，,；;]/g, '$&<br>')}</p>
          <p class="etext">${esc(text)}</p>
        </div>
        <div class="ec-foot">
          <div class="who">${en.who ? emb(en.who, 'cemb') : ''}<span>${/crown|regent|coup/.test(en.id) ? '新君 ' : en.id === 'flee' ? '同行 ' : '彼时储望最高 '}${esc(crownName)}</span></div>
          <div class="estats">${E.STATS.map((k) => `<span>${STAT_GLYPH[k]}${G.stats[k]}</span>`).join('')}<span>止于第${'一二三四五六七'[Math.min(en.night, 7) - 1]}夜</span></div>
          ${emb('seal', 'esealemb')}
        </div>
      </div>
      ${en.isNew ? `<div class="newmem"><b>解锁前世记忆 · ${esc((e.memory || {}).name || '')}</b><p>「${esc((e.memory || {}).text || '')}」</p><small>${esc(fxDesc(en.id))}，可带入下一局</small></div>` : '<div class="newmem old">这个结局，你从前见过。</div>'}
      ${nearMiss().map((t) => `<div class="near">${esc(t)}</div>`).join('')}
      ${sec ? `<div class="unknown">你始终不知道——${esc(P(sec.id).short)}的秘密：${esc(sec.head)}<span class="blur">${esc(sec.tail)}</span></div>` : ''}
      <div class="progress">结局图鉴 ${n}/${E.ENDING_IDS.length}<span class="pbar"><span style="width:${n / E.ENDING_IDS.length * 100}%"></span></span></div>
      <button class="primary big" data-act="newRun">再开一局</button>
      <div class="row-btns">
        ${G.rewindsLeft > 0 ? `<button class="ghost" data-act="rewind">回溯到当夜黄昏（余 ${G.rewindsLeft}）</button>` : ''}
        <button class="ghost" data-act="shareImg">存为图片</button>
        <button class="ghost" data-act="codex">图鉴</button>
      </div></div>`;
  }

  // ---------- 动作分发 ----------
  async function act(name, arg, el) {
    const G = E.G;
    sfx('click');
    switch (name) {
      case 'closeSheet': closeSheet(); return;
      case 'menu': menuSheet(); return;
      case 'statInfo': statInfo(arg); return;
      case 'who': whoSheet(arg); return;
      case 'npcs': npcSheet(); return;
      case 'codex': codexSheet(); return;
      case 'log': logSheet(); return;
      case 'settings': settingsSheet(); return;
      case 'devPanel': devSheet(); return;
      case 'mute': if (window.SFX) { SFX.muted = !SFX.muted; try { localStorage.setItem('yz_muted', SFX.muted ? '1' : '0'); } catch (e) { /* */ } } closeSheet(); return;
      case 'toTitle': closeSheet(); V.screen = 'title'; render(); return;
      case 'restart':
        closeSheet();
        if (confirm('放弃这一局，重开？')) { E.quit(); memoryPick(); }
        return;
      case 'newRun': closeSheet(); memoryPick(); return;
      case 'continue': { const s = E.loadSave(); if (s) { E.resume(s); V.screen = 'game'; V.sub = null; render(); } return; }
      case 'toggleMem': {
        const i = V.carry.indexOf(arg);
        if (i >= 0) V.carry.splice(i, 1); else { if (V.carry.length >= 2) V.carry.shift(); V.carry.push(arg); }
        renderMemoryPick(); return;
      }
      case 'startWithMem': startRun(V.carry); return;
      case 'prologueNext': {
        const ps = W().prologue || [];
        sfx('page');
        if ((V.pIdx || 0) < ps.length - 1) { V.pIdx = (V.pIdx || 0) + 1; renderPrologue(); }
        else { E.META.seenPrologue = true; E.saveMeta(); V.screen = 'game'; render(); }
        return;
      }
      case 'prologueSkip': E.META.seenPrologue = true; E.saveMeta(); V.screen = 'game'; render(); return;
      case 'open': {
        const d = G.pending;
        const el2 = document.querySelector('.scroll.sealed');
        if (el2) { el2.classList.add('breaking'); await wait(520); }
        E.openDecree();
        V.justOpened = G.phase === 'day' ? d : null;
        V.openedForNorth = G.phase === 'north' ? d : null;
        render();
        return;
      }
      case 'north': {
        const r = E.sendNorth(arg); if (!r) return;
        sfx('bell');
        if (G.ending) V.hold = 'north'; else G.phase = 'north'; // 先停在结果页
        V.northRes = r; render(); return;
      }
      case 'northDone': V.northRes = null; V.hold = null; if (!G.ending) G.phase = 'day'; E.save(); render(); return;
      case 'northSkip': G.flags.north_done = 3; E.save(); G.phase = 'day'; G.actionsLeft = 3; G.offered = []; render(); return;
      case 'decree': decreeSheet(+arg); return;
      case 'doDecree': {
        const [uid, tid] = String(arg).split('|');
        const r = E.doDecree(+uid, tid);
        closeSheet();
        if (!r) { toast(G.actionsLeft <= 0 ? '今日行事已尽。' : '办不成。'); return; }
        if (r.deferred) toast(`已约${E.nameOf(tid)}今夜相见。宠旨要在夜宴上办成。`);
        else { if (G.ending) V.hold = 'day'; V.sub = 'event'; V.evId = null; showResult(`旨意办成：${E.fullName(tid)}`, r.line, r.changes); return; }
        render(); return;
      }
      case 'swapPick': swapSheet(); return;
      case 'doSwap': closeSheet(); if (E.swapDecree(+arg)) toast('旨意换过了。太后那边，记下了这一笔。'); render(); return;
      case 'rewind': {
        if (!G || G.rewindsLeft <= 0) { toast('回溯已用尽。'); return; }
        if (!confirm(`回溯到第${'一二三四五六七'[G.night - 1]}夜黄昏？（余 ${G.rewindsLeft} 次）`)) return;
        if (E.rewind()) { sfx('bell'); V.hold = null; V.thinking = false; V.justOpened = null; V.openedForNorth = null; V.sub = null; V.evResult = null; V.banq = null; V.banqEnd = null; V.northRes = null; V.screen = 'game'; toast('灯影一晃，又回到了黄昏。'); render(); }
        return;
      }
      case 'event': if (G.actionsLeft <= 0) { toast('今日行事已尽，入夜吧。'); return; } V.sub = 'event'; V.evId = arg; V.evResult = null; sfx('page'); render(); return;
      case 'evChoose': {
        const r = E.chooseEvent(V.evId, +arg); if (!r) return;
        if (G.ending) V.hold = 'day';
        V.evResult = r; render(); return;
      }
      case 'evBack': case 'evCancel': V.hold = null; V.sub = null; V.evResult = null; render(); return;
      case 'toBanquet': V.sub = 'pickBanquet'; render(); return;
      case 'cancelChong': E.cancelChong(); toast('宠旨暂缓。别忘了期限。'); render(); return;
      case 'skipBanquet': E.skipBanquet(); V.sub = null; sfx('bell'); render(); return;
      case 'banquet': if (E.startBanquet(arg)) { V.banq = null; V.banqEnd = null; V.sub = null; sfx('bell'); render(); } return;
      case 'banqChoose': { const r = E.banquetChoose(+arg); if (G.ending) V.hold = 'banquet'; V.banq = r; afterRound(r); return; }
      case 'free': {
        const inp = document.getElementById('freeInput');
        const text = (inp && inp.value || '').trim();
        V.thinking = true; render();
        let ai = null;
        if (window.AI && AI.enabled()) ai = await AI.judge(text, G.banquet.who);
        V.thinking = false;
        const r = E.banquetFree(text, ai);
        if (r && r.broke) sfx('break');
        if (G.ending) V.hold = 'banquet';
        V.banq = r; afterRound(r); return;
      }
      case 'banqEnd': V.banqEnd = E.endBanquet(); render(); return;
      case 'toNight': V.hold = null; V.banq = null; V.banqEnd = null; if (G.ending) { render(); return; } E.endNight(); sfx('tick'); render(); return;
      case 'next': E.nextNight(); V.sub = null; render(); return;
      case 'shareImg': if (window.Share) Share.save(endingData()); return;
      // AI 设置
      case 'aiSave': case 'aiTest': {
        const a = E.META.ai;
        a.enabled = document.getElementById('aiOn').checked;
        a.baseUrl = document.getElementById('aiUrl').value.trim() || 'https://api.deepseek.com';
        a.model = document.getElementById('aiModel').value.trim() || 'deepseek-chat';
        a.key = document.getElementById('aiKey').value.trim();
        E.saveMeta();
        const msg = document.getElementById('aiMsg');
        if (name === 'aiSave') { msg.textContent = '已保存。'; return; }
        msg.textContent = '连接中……';
        try { await AI.test(); msg.textContent = '连上了。'; } catch (e) { msg.textContent = '连不上：' + e.message + '（若是浏览器跨域限制，可换用支持 CORS 的中转地址）'; }
        return;
      }
      // 开发者
      case 'devJump': E.dev.jumpNight(+arg); V.sub = null; V.banq = null; V.banqEnd = null; V.screen = 'game'; closeSheet(); render(); return;
      case 'devApply':
        document.querySelectorAll('[data-dev]').forEach((i) => E.dev.set(i.getAttribute('data-dev'), i.value));
        closeSheet(); render(); return;
      case 'devActions': E.dev.actions(G.actionsLeft + 3); closeSheet(); render(); return;
      case 'devRewind': G.rewindsLeft += 2; E.save(); closeSheet(); render(); return;
      case 'devLever': E.dev.lever(arg); toast('已得把柄'); return;
      case 'devReveal': E.dev.reveal(arg); toast('已看透'); return;
      case 'devEnding': E.dev.ending(document.getElementById('devEnd').value); closeSheet(); V.screen = 'game'; render(); return;
      case 'devFlag': E.dev.flag(document.getElementById('devFlag').value.trim()); toast('flag 已设'); return;
      case 'devUnlock': E.dev.unlockAll(); toast('图鉴全开'); closeSheet(); render(); return;
      case 'devResetMeta': if (confirm('清空全部图鉴与前世记忆？')) { E.dev.resetMeta(); closeSheet(); render(); } return;
      default:
    }
  }
  function showResult(title, line, changes) {
    V.evResult = { result: line || '', changes };
    V.evId = '__decree__';
    V.decreeTitle = title;
    render();
  }
  // 懿旨结果借用事件卡
  const _eventById = E.eventById;
  E.eventById = function (id) {
    if (id === '__decree__') return { id, who: 'seal', title: V.decreeTitle || '旨意办成', text: '', choices: [] };
    return _eventById(id);
  };
  function afterRound(r) {
    if (!r) { render(); return; }
    if (r.over) V.banqEnd = E.endBanquet();
    render();
  }
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));

  document.addEventListener('click', (ev) => {
    if (window.SFX && SFX.unlock) SFX.unlock();
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const name = el.getAttribute('data-act');
    if (!name) return;
    if (el.classList.contains('off') && name !== 'event') return;
    ev.preventDefault();
    act(name, el.getAttribute('data-arg'), el);
  });
  E.on((type) => { if (type === 'ending') { closeSheet(); } });

  // ---------- 启动 ----------
  function boot() {
    try { if (window.SFX) SFX.muted = localStorage.getItem('yz_muted') === '1'; } catch (e) { /* */ }
    probeImages();
    const s = E.loadSave();
    if (s && s.phase === 'ended') { E.resume(s); V.screen = 'game'; }
    V.screen = 'title';
    if (/[?&]dev=1/.test(location.search)) setTimeout(devSheet, 300);
    render();
  }
  window.UI = { render, act, V };
  if (document.fonts && document.fonts.load) {
    Promise.race([document.fonts.load('16px "LXGW WenKai Screen"', '懿旨一局七夜'), wait(1500)]).then(boot, boot);
  } else boot();
})();
