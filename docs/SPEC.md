# 《懿旨·一局七夜》数据契约（SPEC）

本文件是引擎（js/engine.js、js/ui.js）与内容文件（js/content/*.js）、美术音频（js/art/*.js、js/audio.js）之间的**唯一契约**。
所有脚本都是经典 `<script>`（不是 ES module），以便 `file://` 双击打开也能运行。所有内容挂在全局 `window.DATA` 上：

```js
window.DATA = window.DATA || {};
DATA.princes = {...};
```

## 0. 固定 ID（不可更改）

- 皇子：`p1` `p2` `p3` `p4` `p5`，品级都是金（`gold`）。
- 宫中他人（NPC）：`n1`…`n7`。
- 懿旨类型：`en`(恩) `chong`(宠) `fa`(罚) `qian`(遣)。品级：`copper` `silver` `gold`。
- 玩家数值：`trust`(太后信任) `fear`(朝臣忌惮) `ears`(宫人耳目) `silver`(私库银两)，0–100，触 0 或 100 立刻结局。
- 皇子数值：`favor`(对玩家好感) `prospect`(储望)，0–100。

### 皇子机制骨架（人设由内容作者写，但必须贴合这个骨架）

| id | 骨架 | 利益冲突 | 北境出征（第三夜）机制结果 |
|---|---|---|---|
| p1 | 长子，军功出身，北境旧部拥戴，京中没钱没人缘 | 与 p2（钱）死敌，看不起 p5（北境血统），与 p4 不和 | 大胜。储望 +20，第六夜带兵回京（flag `p1_army`）。若终局时对玩家好感 <35 → 兵变结局 |
| p2 | 母族掌户部，钱袋子，会收买人；户部账目有窟窿 | 与 p1 死敌，与 p3（清流要查账）对立，与 p4 暗中结盟 | 花钱买和，储望 +5，但户部亏空露馅风险（flag `p2_paid`）；第五夜回京 |
| p3 | 清流文名，翰林拥戴，要查户部、要削外戚 | 与 p2 对立，与 p4（太后党）死敌，同情 p5 | 战死。移出局；p5 好感 −15，朝臣忌惮 +10 |
| p4 | 太后亲手抚养长大，表面最像"自己人"，太后心头肉 | 与 p3 死敌，与 p1、p5 不和，与 p2 结盟 | 太后震怒：信任 −20；p4 好感 −20、储望 −5；第五夜回京 |
| p5 | 最小的皇子，生母是北境和亲来的公主，人人看轻 | 被 p1 敌视，与 p3 亲近，与 p4 不和 | 好感≥45：议和成功，储望 +35；否则投敌（flag `p5_defected`，移出局） |

关系矩阵（引擎内置，`-1` 死敌，正数为盟）：
```
p1: {p2:-1, p3:0, p4:-0.5, p5:-0.8}
p2: {p1:-1, p3:-0.8, p4:0.3, p5:0}
p3: {p1:0, p2:-0.8, p4:-1, p5:0.5}
p4: {p1:-0.5, p2:0.3, p3:-1, p5:-0.5}
p5: {p1:-0.8, p2:0, p3:0.5, p4:-0.5}
```
引擎在玩家**明显帮助**某皇子时（储望上升 ≥5 或施恩/宠），自动让其对立皇子好感下降（按矩阵权重）。内容作者不需要手写这部分连带，只写直接效果。

### NPC 骨架（名字、人设由内容作者写）

| id | 品级 | 身份方向 | 靠山（patron） | 传话 |
|---|---|---|---|---|
| n1 | copper | 小内侍，宫里消息集散地 | p5 | 话最多的枢纽 |
| n2 | copper | 浣衣局宫女 | p3 | |
| n3 | copper | 御膳房管事 | p2 | |
| n4 | silver | 尚宫局尚宫，太后的眼睛 | p4（太后党） | 她听到的流言会传进太后耳朵：失真流言 → 太后信任下降 |
| n5 | silver | 禁军副统领 | p1 | |
| n6 | silver | 户部郎中，管账的人 | p2 | |
| n7 | silver | 翰林学士，清流笔杆子 | p3 | |

## 1. 效果 DSL（effects）

所有"选择会带来什么"都用这个对象描述，引擎统一执行：

```js
{
  trust: +5, fear: -3, ears: +2, silver: -10,   // 玩家数值增减
  favor:    { p1: +10, p2: -5 },               // 皇子好感增减（也可以写 n1..n7，NPC 也有好感）
  prospect: { p1: +5 },                        // 皇子储望增减
  flags: ['p2_ledger_hidden'],                 // 设置剧情标记（自由命名，snake_case）
  unflags: ['xxx'],
  lever: 'p2',          // 获得对 p2 的"把柄"（罚旨可凭把柄办成；夜宴威胁更有效）
  pretext: 'p3',        // 获得遣走 p3 的"由头"（遣旨可凭由头办成）
  reveal: { p2: 'weak' },      // 揭开 p2 的软肋（'weak'）或秘密（'secret'）
  memory: { tag: 'cover_for', subject: 'p3', witnesses: ['p2', 'n4'] },
       // 生成一条"世界记忆"：玩家对 subject 做了 tag 这件事，witnesses 当场知道，之后沿关系网传播
  disappoint: 1,        // 太后记一道失望（慎用）
  addDecree: 'fa',      // 太后加一道旨（类型，可选 grade 由引擎随机）
}
```
数值量级参考：小 ±3~5，中 ±8~12，大 ±15~25。每个选项都应该**有得有失**（王权式平衡），不要出现纯收益选项。

### 记忆标签 tag（固定列表）
`gift`(施恩) `tryst`(私会) `punish`(使其失势) `exile`(遣出京) `cover_for`(替其遮掩) `betray`(出卖) `bribe`(收其好处) `affair`(有私情) `plot`(要害其) `side_with`(站其一边) `north`(送上北境)

## 2. 条件 DSL（cond）

```js
{
  night: [1, 3],              // 只在第 1–3 夜出现（含端点）
  flags: ['a'], notFlags: ['b'],
  present: ['p2'],            // 这些人必须在京且在局中（未遣、未出征、未死）
  stat: { trust: '>40', silver: '<30' },
  favor: { p2: '>=50' }, prospect: { p1: '<40' },
  lever: 'p2',  noLever: 'p2',
}
```

## 3. 内容文件清单与结构

### js/content/world.js
```js
DATA.world = {
  title: '懿旨·一局七夜',
  prologue: ['段落1', '段落2', ...],          // 开局序章，3–5 段，每段 ≤80 字
  taihou: { name: '…', desc: '…' },           // 太后
  emperor: { desc: '…' },
  player: { title: '…', desc: '…' },          // 玩家女官的身份称谓与一句自述
  nightNames: ['第一夜·…', …7 个],              // 每夜的小标题
  dusk: ['黄昏时的一句环境描写', …≥7],
  dawn: ['天明时的一句', …≥7],
  npcs: {
    n1: { name, role, grade:'copper', patron:'p5', desc:'一两句，带一件具体物件', voice:'说话特点' },
    … n7
  },
};
```

### js/content/princes.js
```js
DATA.princes = {
  p1: {
    name: '萧…',           // 全名
    short: '大皇子',        // 排行称呼（给 UI 和流言用）
    age: 28,
    mother: '生母一句话',
    identity: '身份，两三句',
    look: '外貌+一个随身物件的细节',
    item: '标志性物件（名词短语，例如"一柄缠着旧麻绳的短刀"）',
    voice: '说话风格（给 AI 即兴回应用）',
    weak:   { text: '软肋（一两句，要具体，有潜台词）', keywords: ['3–6 个玩家自由输入时可能打中的词'] },
    ambition: '野心，一两句',
    secret: { text: '秘密，一两句，被揭开时要有分量' },
    attitude: '对玩家的初始态度，一句',
    init: { favor: [30, 45], prospect: [40, 55] },   // 初始随机区间
    quote: '角色卡上的一句台词',
  },
  … p5
};
```

### js/content/decrees.js
```js
DATA.decrees = {
  flavor: {          // 太后懿旨原文（她的口吻，含潜台词，不点名，让玩家自己挑人）
    en:    { copper: ['…','…'], silver: ['…','…'], gold: ['…','…'] },
    chong: { … }, fa: { … }, qian: { … },
  },
  done:   { en: ['办成时的一句', …≥3], chong: […], fa: […], qian: […] },
  expire: ['懿旨过期时太后那边传来的一句', …≥4],
  swap:   ['换旨时的一句（代价：太后疑心）', …≥2],
};
```

### js/content/events.js —— 白天事件（≥40 条）
```js
DATA.events = [
  {
    id: 'ev_ledger_ink',        // 唯一
    who: 'p2',                  // 主角色（p1..p5 / n1..n7 / 'taihou'），决定卡面徽记
    title: '墨迹未干的账册',
    cond: { night: [1, 4], present: ['p2'] },
    once: true,                 // 默认 true
    weight: 1,                  // 默认 1
    text: '事件正文，60–140 字，有画面有物件',
    choices: [                  // 2–3 个
      { label: '按住不报', hint: '二皇子欠你一份人情', effects: {...}, result: '选后结果，≤60 字' },
      …
    ],
  },
];
```
要求：每位皇子 ≥5 条、NPC 合计 ≥8 条、太后 ≥3 条；至少 10 条提供 `lever` 或 `pretext`（为懿旨铺路）；至少 8 条产生 `memory`（让世界记忆有料）；有 4–6 条依赖前面事件的 `flags` 形成小故事链；有若干条只在 `p1_army`、`p2_paid`、`p5_defected` 等北境结果之后出现（night ≥4）。

### js/content/banquets.js —— 夜宴
```js
DATA.banquets = {
  p1: {
    setting: '夜宴地点与氛围，一两句',
    intro: { cold: '好感<35 时的开场白', neutral: '…', warm: '好感≥65' },
    rounds: [            // ≥7 轮，引擎每次抽 3–5 轮
      { line: '皇子的一句话（带动作描写）',
        options: [       // 恰好 3 个
          { label: '玩家回应（≤20 字）', effects: {...}, reply: '皇子的反应' },
          …
        ] },
      …
    ],
    memory: {            // 皇子听说了玩家的某事后，开场会这样说。{subject}=当事人称呼, {ago}=几夜前
      gift: '…', tryst: '…', punish: '…', exile: '…', cover_for: '…', betray: '…',
      bribe: '…', affair: '…', plot: '…', side_with: '…', north: '…',
      self_punish: '玩家罚的就是他本人时', self_gift: '玩家恩赏的就是他本人时',
    },
    free: {              // 玩家自由输入后，本地裁判判定意图后的回应
      threaten: '…', flatter: '…', probe: '…', bribe: '…', evil_ok: '邪道得手', evil_fail: '邪道败露',
      seduce_ok: '…', seduce_fail: '…', loyal: '玩家抬出太后时', silence: '…', other: '…',
    },
    breakLine: '软肋被戳中、破防时的一段（30–80 字，真情流露）',
    outro: { good: '夜宴收场·好', bad: '夜宴收场·坏' },
  },
  … p5
};
```

### js/content/north.js —— 第三夜北境告急
```js
DATA.north = {
  text: '北境急报，太后命你定一人出征（80–150 字）',
  outcome: {
    p1: { pick: '选他时的一句', text: '结果叙述 60–120 字' },
    p2: {...}, p3: {...}, p4: {...},
    p5: { pick: '…', ok: '议和成功', fail: '投敌' },
  },
  returns: { p1: '第六夜带兵回京的一段', p2: '…', p4: '…' },
};
```

### js/content/endings.js —— 结局（17 个，ID 固定）
```js
DATA.endings = {
  trust_zero: { title: '四字', verse: '判词，两句七言或五言', text: '结局叙述 100–200 字', hint: '未解锁时的模糊提示，一句，半遮半掩',
                memory: { name: '前世记忆名', text: '带进下一局的那段记忆，一句，第一人称' } },
  …
};
```
ID 与触发（引擎负责判定，内容只写文字）：

| id | 触发 | 前世记忆效果（引擎实现） |
|---|---|---|
| trust_zero | 太后信任归零 | 数值第一次触顶/触底时挡一次 |
| trust_max | 太后信任满 | 换旨无代价 |
| fear_zero | 朝臣忌惮归零 | 开局忌惮 +10 |
| fear_max | 朝臣忌惮满 | 开局知道 p2 软肋 |
| ears_zero | 耳目归零 | 永远看得清谁听说了什么 |
| ears_max | 耳目满 | 开局知道 p4 秘密 |
| silver_zero | 银两归零 | 开局银两 +15 |
| silver_max | 银两满 | 开局知道 p1 软肋 |
| cold | 三道失望 | 回溯次数 +1 |
| coup | p1 带兵回京且好感 <35 | 北境出征前能预见每人的结果 |
| regent | 登基者好感≥80、太后信任≥60、且握有他的把柄 | 第一、二夜白天多一次行动 |
| flee | 与某位未登基皇子有私情（flag `affair_pX`）且其好感≥75 | 开局知道 p5 软肋 |
| crown_p1..crown_p5 | 储望最高者登基 | p1/p2/p5 秘密、p3/p4 软肋 |

`crown_pX` 额外需要分档文字：`text` 改为 `{ good: '好感≥55', mid: '…', bad: '好感<30' }`。

### js/content/rumors.js —— 流言措辞
```js
DATA.rumors = {
  tags: {   // {subject}=当事人短称，句子以"你"开头，不带时间
    gift: '你替{subject}在太后跟前讨了体面',
    …全部 11 个 tag
  },
  heard: ['{hearer}已经听说了。', '{hearer}那边，已经有人递了话。', …≥4],  // 红字后半句
  vague: ['……宫里有人在传你的事，你的耳目探不清是谁。', …≥2],            // 耳目太低时
};
```

## 4. 美术与音频

### js/art/emblems.js
```js
DATA.emblems = {
  p1: '<svg viewBox="0 0 120 120" …>…</svg>', … p5,
  n1..n7, taihou,
  decree_en, decree_chong, decree_fa, decree_qian,
  seal: '…',   // 太后印（拆旨、结局卡用）
};
```
引擎渲染时先尝试 `public/images/<id>.png`（以及 .webp .jpg），加载失败才用 SVG。所以图片命名：`p1.png`、`n4.png`、`taihou.png`、`decree_fa.png`。

### js/audio.js
```js
window.SFX = { unlock(), open(), done(), expire(), click(), page(), tick(), stat(up), ending(good), bell(), break() };
```
全部 Web Audio 合成，首次用户交互后 `SFX.unlock()`；`SFX.muted` 布尔开关。
