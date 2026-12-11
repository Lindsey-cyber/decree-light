/* 可选的大模型裁判（OpenAI / DeepSeek 兼容接口）。
 * 它只做两件事：判断玩家自由输入的"意图"，以及让皇子即兴回一句话。
 * 数值、结局、规则全部由 engine.js 本地决定；AI 返回的任何其他字段都会被忽略。
 */
(function () {
  'use strict';
  const INTENT_DESC = {
    weak: '戳中了这位皇子的软肋（必须真的触及下面给出的软肋）',
    evil: '邪道：下毒、栽赃、伪造、刺杀、矫诏之类的阴招',
    threaten: '威胁、要挟、拿把柄压人',
    seduce: '示爱、调情、暗许私情',
    bribe: '许以钱财',
    loyal: '抬出太后、懿旨压人或表忠于太后',
    flatter: '奉承、投靠、表示愿辅佐他',
    probe: '试探、打听、追问秘密',
    silence: '沉默、不接话',
    other: '其他',
  };

  function cfg() { return (window.Engine && Engine.META.ai) || {}; }
  function enabled() { const c = cfg(); return !!(c.enabled && c.baseUrl && c.model); }

  async function judge(text, who) {
    if (!enabled()) return null;
    const c = cfg();
    const P = (window.DATA.princes || {})[who] || {};
    const G = Engine.G;
    const tr = (G.banquet && G.banquet.transcript || []).slice(-3).map((t) => `他：${t.q}\n我：${t.a}\n他：${t.r}`).join('\n');
    const round = Engine.currentRound();
    const sys = [
      '你是古风宫廷叙事游戏《懿旨·一局七夜》的意图裁判兼台词写手。架空王朝大胤，老皇帝只剩七夜，玩家是太后的心腹女官。',
      '你只能输出 JSON：{"intent": 意图, "weakHit": 布尔, "reply": "皇子的一句回应"}。不得输出其他字段，不得宣布任何数值变化或结局。',
      '意图只能是以下之一：' + Object.keys(INTENT_DESC).map((k) => `${k}（${INTENT_DESC[k]}）`).join('；'),
      'reply 要求：用这位皇子的口吻，40 字以内，克制、有潜台词、可带一个小动作，不要 AI 腔（不要"眼中闪过一丝""嘴角勾起"之类），不要现代词。',
    ].join('\n');
    const user = [
      `皇子：${P.short || ''}${P.name || who}。身份：${P.identity || ''}`,
      `说话风格：${P.voice || ''}`,
      `软肋：${P.weak ? P.weak.text : ''}`,
      `他对你的好感：${G.chars[who].favor}/100`,
      tr ? `此前对话：\n${tr}` : '',
      round ? `他刚才说：${round.line}` : '',
      `玩家（女官）说：${text}`,
    ].filter(Boolean).join('\n');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(c.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
        method: 'POST',
        signal: ctrl.signal,
        headers: Object.assign({ 'Content-Type': 'application/json' }, c.key ? { Authorization: 'Bearer ' + c.key } : {}),
        body: JSON.stringify({
          model: c.model,
          messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
          temperature: 0.8,
          max_tokens: 200,
          response_format: { type: 'json_object' },
        }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const j = await res.json();
      let s = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      s = s.replace(/^```(json)?/i, '').replace(/```$/, '').trim();
      const o = JSON.parse(s);
      // 只取白名单字段
      return {
        intent: Engine.INTENTS.indexOf(o.intent) >= 0 ? o.intent : 'other',
        weakHit: o.weakHit === true,
        reply: typeof o.reply === 'string' ? o.reply.slice(0, 80) : '',
      };
    } catch (e) {
      console.warn('[AI] 回落本地裁判：', e.message);
      return null;
    } finally { clearTimeout(timer); }
  }

  async function test() {
    const c = cfg();
    const res = await fetch(c.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, c.key ? { Authorization: 'Bearer ' + c.key } : {}),
      body: JSON.stringify({ model: c.model, messages: [{ role: 'user', content: '回一个字：在' }], max_tokens: 5 }),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + (await res.text()).slice(0, 120));
    return true;
  }

  window.AI = { judge, test, enabled };
})();
