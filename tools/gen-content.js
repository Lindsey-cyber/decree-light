#!/usr/bin/env node
// Content generator: asks DeepSeek to write prose for js/content/*.
// Usage: node tools/gen-content.js <step> [outDir]
// Steps: core, decrees, ev_p1..ev_p5, ev_npc, ev_taihou, bq_p1..bq_p5, north, end_crown, end_misc
// Raw JSON drafts go to outDir (default $CONTENT_DRAFTS or ./.drafts). The API key is injected by a proxy;
// this script only ever sends the literal placeholder "dummy".
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const OUT = process.argv[3] || process.env.CONTENT_DRAFTS || path.join(process.cwd(), '.drafts');
fs.mkdirSync(OUT, { recursive: true });

const SYSTEM = `你是一位擅长唐宋宫闱题材的中文小说家，为一款手机网页宫斗小游戏《懿旨·一局七夜》写文案。
世界：架空王朝大胤。老皇帝病重只剩七夜；储君未立，太后半掌朝政。玩家是太后的心腹女官，在五位争储皇子之间周旋。
文风要求：
- 唐宋宫闱气质：克制、暗香、灯影。写潜台词，写具体物件（一枚缺角的玉扣、袖口洗白的旧补丁、账册边上的指甲印），用动作代替形容。
- 人物说话要像活人：话里有话、会打岔、会冷笑、会沉默。对白短。
- 严禁AI腔：不要"命运的齿轮""空气仿佛凝固""眼中闪过一丝""嘴角勾起一抹""不禁""仿佛整个世界""心中一凛""意味深长"之类套话；不要排比抒情，不要总结式感悟，不要四字成语堆砌；不要现代词汇（不要"压力""信息""效率""团队"等）。
- 不要波斯风、不要金碧辉煌。色调是旧木、灯油、霜、墨、褪色的绯。
- 太后的懿旨原文要用她的口吻：短、冷、含刀，不点名，让女官自己挑人。
- 称呼玩家为"你"（第二人称）。皇子称玩家可用"姑姑""女官""你"等。
你只输出一个合法的 JSON 对象，不要任何解释，不要代码块标记。字符串里不要出现未转义的英文双引号，需要引号时用「」。`;

const SKELETON = `五位皇子骨架（id 固定）：
p1 长子，军功出身，北境旧部拥戴，京中没钱没人缘。与 p2（钱）死敌，看不起 p5（北境血统），与 p4 不和。
p2 母族掌户部，钱袋子，会收买人；户部账目有窟窿。与 p1 死敌，与 p3（清流要查账）对立，与 p4 暗中结盟。
p3 清流文名，翰林拥戴，要查户部、要削外戚。与 p2 对立，与 p4（太后党）死敌，同情 p5。
p4 太后亲手抚养长大，表面最像"自己人"，太后心头肉。与 p3 死敌，与 p1、p5 不和，与 p2 结盟。
p5 最小的皇子，生母是北境和亲来的公主，人人看轻。被 p1 敌视，与 p3 亲近，与 p4 不和。
宫中他人（NPC）：
n1 小内侍，宫里消息集散地，靠山 p5，话最多。
n2 浣衣局宫女，靠山 p3。
n3 御膳房管事，靠山 p2。
n4 尚宫局尚宫，太后的眼睛，靠山 p4（太后党）。
n5 禁军副统领，靠山 p1。
n6 户部郎中，管账的人，靠山 p2。
n7 翰林学士，清流笔杆子，靠山 p3。`;

const EFFECT_DSL = `效果对象 effects 只能用这些键：
trust(太后信任) fear(朝臣忌惮) ears(宫人耳目) silver(私库银两) —— 数字增减；
favor: {p1..p5 或 n1..n7: 数字} 好感增减；prospect: {p1..p5: 数字} 储望增减；
flags: ['snake_case'] 设标记；lever: 'pX' 获得对他的把柄；pretext: 'pX' 获得遣走他的由头；
reveal: {pX: 'weak' 或 'secret'} 揭开软肋/秘密；
memory: {tag, subject:'pX或nX', witnesses:['pX','nX',...]}，tag 只能是 gift tryst punish exile cover_for betray bribe affair plot side_with north；
disappoint: 1 太后记一道失望（慎用）；addDecree: 'en'|'chong'|'fa'|'qian' 太后加一道旨。
数值量级：小 ±3~5，中 ±8~12，大 ±15~25。每个选项都必须有得有失：至少一项收益（某数值上升、某人好感上升、拿到把柄/由头/揭秘）和至少一项代价（某数值下降、某人好感下降、太后失望、加旨）。不要出现纯收益选项。`;

function brief(core) {
  if (!core) return '';
  const lines = [];
  lines.push(`太后：${core.world.taihou.name}——${core.world.taihou.desc}`);
  lines.push(`玩家：${core.world.player.title}——${core.world.player.desc}`);
  for (const id of ['p1', 'p2', 'p3', 'p4', 'p5']) {
    const p = core.princes[id];
    lines.push(`${id} ${p.name}（${p.short}，${p.age}岁）生母：${p.mother} 身份：${p.identity} 外貌：${p.look} 物件：${p.item} 说话：${p.voice} 软肋：${p.weak.text} 野心：${p.ambition} 秘密：${p.secret.text} 对玩家：${p.attitude}`);
  }
  for (const id of ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7']) {
    const n = core.world.npcs[id];
    lines.push(`${id} ${n.name}（${n.role}，靠山${n.patron}）${n.desc} 说话：${n.voice}`);
  }
  return '人物设定（必须严格一致，名字不要改）：\n' + lines.join('\n');
}

function loadCore() {
  const f = path.join(OUT, 'core.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
}

// ---------------- event slot plans (mechanics are designed here, prose by DeepSeek) ----------------
const EV = {
  ev_p1: [
    { id: 'ev_p1_guard_roster', who: 'p1', cond: { night: [1, 3], present: ['p1'] }, req: '禁军值房里多出几个北境口音的生面孔。某个选项给 pretext:\'p1\'（私调兵卒的由头），代价是 p1 或 n5 好感下降。' },
    { id: 'ev_p1_old_letter', who: 'p1', cond: { night: [1, 2], present: ['p1'] }, req: '故事链起点：你截到/看到北境旧部写给 p1 的一封密信。某个选项设 flags:[\'p1_old_letter\']（你留下了这封信或抄本），代价合理。' },
    { id: 'ev_p1_letter_seal', who: 'p1', cond: { night: [2, 5], flags: ['p1_old_letter'], present: ['p1'] }, req: '故事链后续：那封旧部密信的封蜡/内容被证实牵涉调兵。某个选项给 lever:\'p1\'，另一个选项把信还他（favor p1 大涨 + memory {tag:\'cover_for\', subject:\'p1\', witnesses:[\'n5\']}，代价 trust 下降）。' },
    { id: 'ev_p1_horse_debt', who: 'p1', cond: { night: [1, 4], present: ['p1'] }, req: 'p1 没钱：他为旧部抚恤当掉了东西/欠下马料钱。某个选项是你掏私库银两替他垫（silver 下降，favor p1 上升，memory {tag:\'gift\', subject:\'p1\', witnesses:[\'p2\']}）。' },
    { id: 'ev_p1_vs_p5', who: 'p1', cond: { night: [1, 3], present: ['p1', 'p5'] }, req: '校场或廊下，p1 当众羞辱 p5 的北境血统。一个选项站 p1 一边（memory {tag:\'side_with\', subject:\'p1\', witnesses:[\'p5\',\'n1\']}），一个替 p5 解围（favor p5 上，favor p1 下）。' },
    { id: 'ev_p1_army_gate', who: 'p1', cond: { night: [6, 7], flags: ['p1_army'] }, req: '北境大胜后 p1 的兵马驻在城外，城门口的情景。选项涉及是否替他去太后面前说情、是否给他开城门，有得有失；某个选项 fear 上升 favor p1 上升。' },
    { id: 'ev_p1_night_whetstone', who: 'p1', cond: { night: [4, 7], present: ['p1'] }, req: '深夜，你撞见 p1 一个人磨刀/擦甲，他说了些平时不说的话。某个选项给 reveal:{p1:\'weak\'}，代价是好感或耳目。' },
  ],
  ev_p2: [
    { id: 'ev_p2_ledger_ink', who: 'p2', cond: { night: [1, 3], present: ['p2'] }, req: '故事链起点：一本墨迹未干的户部账册被送错到你手上。一个选项按住不报替他遮掩（flags:[\'p2_ledger_hidden\'], memory {tag:\'cover_for\', subject:\'p2\', witnesses:[\'n6\']}，favor p2 上升，代价 trust 下降），一个选项抄录一页留着（lever:\'p2\'，代价 favor p2 或 n6 下降）。' },
    { id: 'ev_p2_ledger_hunt', who: 'p2', cond: { night: [3, 6], flags: ['p2_ledger_hidden'] }, req: '故事链后续：清流（p3 或 n7）在查那本被你压下的账册，派人问到你这里。选项：继续瞒（fear 上升、favor p3 下降）或者把账交出（出卖 p2：memory {tag:\'betray\', subject:\'p2\', witnesses:[\'p3\',\'n7\']}，favor p2 大降，prospect p2 下降）。' },
    { id: 'ev_p2_gift_box', who: 'p2', cond: { night: [1, 4], present: ['p2'] }, req: 'p2 差人送来一只食盒，夹层里是银票。一个选项收下（silver 大涨，memory {tag:\'bribe\', subject:\'p2\', witnesses:[\'n3\']}，代价 trust 或 fear），一个退回（favor p2 下降，trust 小涨）。' },
    { id: 'ev_p2_buy_vote', who: 'p2', cond: { night: [2, 5], present: ['p2'] }, req: 'p2 托你在太后跟前替他递一句话/说一个人情。某个选项给 pretext:\'p2\'（你掌握了他私下串联外臣的由头）。' },
    { id: 'ev_p2_mother_clan', who: 'p2', cond: { night: [1, 5], present: ['p2'] }, req: 'p2 的母族/生母在宫里的一桩小事，暴露了他在母族面前的处境。某个选项 reveal:{p2:\'weak\'}。' },
    { id: 'ev_p2_paid_hole', who: 'n6', cond: { night: [4, 7], flags: ['p2_paid'] }, req: '北境 p2 花钱买和之后，户部亏空开始露馅：管账的郎中 n6 深夜来找你，账上对不上的那笔钱就是买和的钱。选项：帮着填（silver 大降，favor p2 上升）或者拿到证据（lever:\'p2\'，fear 上升）。' },
    { id: 'ev_p2_returns_gold', who: 'p2', cond: { night: [5, 7], flags: ['p2_paid'], present: ['p2'] }, req: 'p2 自北境回京后，满城都说是他花钱换的太平，他却来找你，想让你替他压住风声。选项有得有失，有一个 memory {tag:\'side_with\', subject:\'p2\', witnesses:[\'p1\']}。' },
  ],
  ev_p3: [
    { id: 'ev_p3_impeach_draft', who: 'p3', cond: { night: [1, 2], present: ['p3'] }, req: '故事链起点：p3 写了一道弹劾户部/外戚的奏疏草稿，墨还没干就被你看到。一个选项替他把草稿藏起来（flags:[\'p3_draft_kept\']，favor p3 上升，代价 trust 下降），一个选项抄送太后（trust 上升，favor p3 大降，memory {tag:\'betray\', subject:\'p3\', witnesses:[\'n7\']}）。' },
    { id: 'ev_p3_draft_out', who: 'p3', cond: { night: [3, 6], flags: ['p3_draft_kept'], present: ['p3'] }, req: '故事链后续：被你藏起的奏疏草稿，p3 来讨回，说要在朝上递。选项：还他（prospect p3 上升、favor p2 下降、fear 上升）或者劝他暂缓并留下一份抄件（lever:\'p3\'，favor p3 下降）。' },
    { id: 'ev_p3_poor_scholars', who: 'p3', cond: { night: [1, 4], present: ['p3'] }, req: 'p3 在接济落第寒士，钱从哪来不清不楚。某个选项给 pretext:\'p3\'（结党由头）。' },
    { id: 'ev_p3_visit_p5', who: 'p3', cond: { night: [1, 4], present: ['p3', 'p5'] }, req: 'p3 夜里去看 p5，带了药/书。你撞见。一个选项替他们瞒下（memory {tag:\'cover_for\', subject:\'p3\', witnesses:[\'p5\',\'n1\']}），一个报给尚宫 n4（trust 上升、favor p3 p5 下降）。' },
    { id: 'ev_p3_vs_p4', who: 'p3', cond: { night: [1, 5], present: ['p3', 'p4'] }, req: '经筵或御书房里 p3 与 p4 当面冲突。一个选项站 p3（memory {tag:\'side_with\', subject:\'p3\', witnesses:[\'p4\',\'n4\']}），一个站 p4。' },
    { id: 'ev_p3_secret_inkstone', who: 'p3', cond: { night: [2, 6], present: ['p3'] }, req: 'p3 书房里的一方旧砚台/一卷不该有的书牵出他的秘密。某个选项 reveal:{p3:\'secret\'}，代价 favor p3 或 ears。' },
    { id: 'ev_p3_dead_ink', who: 'n7', cond: { night: [4, 7], flags: ['p3_dead'] }, req: 'p3 战死北境后，翰林学士 n7 送来他留下的一卷手稿/遗物，清流群情激愤，矛头指向派他出征的你。选项都要有代价（fear 上升、favor n7 下降或 trust 下降等）。' },
  ],
  ev_p4: [
    { id: 'ev_p4_medicine', who: 'p4', cond: { night: [1, 2], present: ['p4'] }, req: '故事链起点：p4 亲手给太后煎药，药渣里有一味你不认得的东西。一个选项悄悄收起药渣（flags:[\'p4_dregs\']，ears 下降或 silver 下降），一个选项当没看见（favor p4 上升、ears 下降）。' },
    { id: 'ev_p4_dregs_doctor', who: 'p4', cond: { night: [3, 6], flags: ['p4_dregs'] }, req: '故事链后续：太医辨出药渣里那味东西。选项：拿住 p4（lever:\'p4\'，代价 favor p4 下降）；或者把事情烂在肚子里（memory {tag:\'cover_for\', subject:\'p4\', witnesses:[\'n4\']}，trust 下降）。' },
    { id: 'ev_p4_lamp_oil', who: 'p4', cond: { night: [1, 4], present: ['p4'] }, req: 'p4 在太后宫里像儿子一样随意出入，提醒你谁才是自己人。某个选项给 pretext:\'p4\'。' },
    { id: 'ev_p4_with_p2', who: 'p4', cond: { night: [1, 5], present: ['p4', 'p2'] }, req: '你撞见 p4 与 p2 私下交接一只匣子。一个选项假装没看见；一个选项去告诉 p3（favor p3 上升，memory {tag:\'betray\', subject:\'p4\', witnesses:[\'p3\']}）。' },
    { id: 'ev_p4_childhood', who: 'p4', cond: { night: [2, 6], present: ['p4'] }, req: 'p4 拿出小时候太后给他的一件旧物，在你面前流露真心或者演戏。某个选项 reveal:{p4:\'weak\'}。' },
    { id: 'ev_p4_tryst', who: 'p4', cond: { night: [2, 6], present: ['p4'], favor: { p4: '>=50' } }, req: 'p4 约你在偏殿说话，灯只点一盏，暧昧。一个选项赴约（favor p4 大涨，memory {tag:\'tryst\', subject:\'p4\', witnesses:[\'n4\']}，trust 下降），一个婉拒。' },
    { id: 'ev_p4_back_cold', who: 'p4', cond: { night: [5, 7], flags: ['north_p4'], present: ['p4'] }, req: '被你送去北境的 p4 回京了，太后还在气头上，他来找你，话里带刺。选项有得有失。' },
  ],
  ev_p5: [
    { id: 'ev_p5_wolf_token', who: 'p5', cond: { night: [1, 2], present: ['p5'] }, req: '故事链起点：p5 遗落了一枚北境样式的狼骨牌/母亲遗物，被你拾到。一个选项收着不还（flags:[\'p5_token_kept\']，ears 上升，favor p5 下降），一个选项还给他（favor p5 上升，代价 silver 或 ears）。' },
    { id: 'ev_p5_token_meaning', who: 'p5', cond: { night: [2, 5], flags: ['p5_token_kept'] }, req: '故事链后续：有人认出那枚骨牌是北境王帐的信物，p5 与北境母族还有往来。选项：拿住（lever:\'p5\'，favor p5 下降）；或者还给 p5 并替他遮掩（memory {tag:\'cover_for\', subject:\'p5\', witnesses:[\'n1\']}，favor p5 大涨，trust 下降）。' },
    { id: 'ev_p5_cold_room', who: 'p5', cond: { night: [1, 4], present: ['p5'] }, req: 'p5 的住处冬天连炭都不够，宫人克扣。一个选项用私库给他送炭（memory {tag:\'gift\', subject:\'p5\', witnesses:[\'n1\',\'p1\']}，silver 下降，favor p5 上升）。' },
    { id: 'ev_p5_language', who: 'p5', cond: { night: [1, 5], present: ['p5'] }, req: '你听见 p5 用北境话低声唱一首歌。某个选项 reveal:{p5:\'weak\'}，另一个选项给 pretext:\'p5\'（他私通北境语书信的由头）。' },
    { id: 'ev_p5_affair', who: 'p5', cond: { night: [3, 6], present: ['p5'], favor: { p5: '>=55' } }, req: 'p5 在雪地里等你，把母亲的一件东西塞给你。一个选项收下并留下（flags:[\'affair_p5\']，favor p5 大涨，memory {tag:\'affair\', subject:\'p5\', witnesses:[\'n1\']}，trust 下降），一个选项推回去。' },
    { id: 'ev_p5_defected_ash', who: 'p1', cond: { night: [4, 7], flags: ['p5_defected'] }, req: 'p5 投敌的消息传回京城后，p1 在你面前烧掉 p5 留下的一样东西/或者要你表态。选项有得有失（例如 favor p1 上升 trust 下降，或 fear 上升）。' },
    { id: 'ev_p5_peace_letter', who: 'n1', cond: { night: [4, 7], flags: ['p5_peace'] }, req: 'p5 在北境议和成功，小内侍 n1 偷偷递来 p5 从北境捎回的一封短信/一样小东西。选项有得有失（例如 prospect p5 上升 favor p1 下降）。' },
  ],
  ev_npc: [
    { id: 'ev_n1_gossip_price', who: 'n1', cond: { night: [1, 7] }, req: '小内侍 n1 卖消息，开了价。一个选项付银子买（silver 下降，ears 上升，reveal 某位皇子的 weak），一个选项吓唬他（fear 上升，favor n1 下降）。' },
    { id: 'ev_n1_wrong_ear', who: 'n1', cond: { night: [2, 6] }, req: 'n1 把一句你说过的话传歪了，已经到了 p2 耳朵里。选项有得有失。' },
    { id: 'ev_n2_blood_sleeve', who: 'n2', cond: { night: [1, 5] }, req: '浣衣局宫女 n2 洗出一件带血的袖子，袖口是 p4 宫里的绣样。某个选项给 lever:\'p4\'（代价 favor n2 下降或 ears 下降）。' },
    { id: 'ev_n3_soup', who: 'n3', cond: { night: [1, 5] }, req: '御膳房管事 n3 给 p1 的食盒被换过，是 p2 授意的小手脚。一个选项揭发（pretext:\'p2\'，favor n3 下降），一个选项收了 n3 的孝敬（silver 上升，memory {tag:\'bribe\', subject:\'n3\', witnesses:[\'p2\']}）。' },
    { id: 'ev_n4_watch', who: 'n4', cond: { night: [1, 4] }, req: '尚宫 n4 查你的出入簿子，话里有话。一个选项讨好她（silver 下降，favor n4 上升，trust 上升），一个顶回去（favor n4 下降，fear 上升）。' },
    { id: 'ev_n4_whisper', who: 'n4', cond: { night: [3, 7] }, req: 'n4 告诉你太后最近在问你的事，暗示她可以替你挡一挡，要你拿一个皇子的把柄去换。选项有得有失，某个选项 memory {tag:\'plot\', subject:\'p3\', witnesses:[\'n4\']}。' },
    { id: 'ev_n5_gate_key', who: 'n5', cond: { night: [1, 5] }, req: '禁军副统领 n5 私下多配了一把宫门钥匙，说是 p1 吩咐的。某个选项给 pretext:\'p1\'，代价 favor n5 下降。' },
    { id: 'ev_n6_two_books', who: 'n6', cond: { night: [1, 4] }, req: '户部郎中 n6 手上有两本账，一本给太后看，一本给 p2 看。某个选项给 lever:\'p2\'，代价 fear 上升或 favor n6 下降；另一个选项收他的好处。' },
    { id: 'ev_n7_poem', who: 'n7', cond: { night: [1, 5] }, req: '翰林学士 n7 写了一首讽刺外戚的诗，正在宫里传抄。选项：压下（favor n7 下降、favor p2 上升）；或者递给太后（pretext:\'p3\'，favor p3 下降）。' },
    { id: 'ev_n2_laundry_note', who: 'n2', cond: { night: [2, 6] }, req: 'n2 在一件 p3 的旧衣里摸到一张纸条，拿来问你怎么办。选项有得有失，其中一个是 memory {tag:\'punish\', subject:\'n2\', witnesses:[\'n4\']}（你把她送去慎刑司）。' },
  ],
  ev_taihou: [
    { id: 'ev_th_tea', who: 'taihou', cond: { night: [1, 3] }, req: '太后召你喝茶，一盏茶的工夫里问你五位皇子谁最像先帝。选项：说实话/拍马/装糊涂，各有得失；某个选项 addDecree:\'fa\'。' },
    { id: 'ev_th_hairpin', who: 'taihou', cond: { night: [2, 6] }, req: '太后让你给她篦头，镜子里她忽然问起你私库的银子从哪来。选项有得有失，某个选项 disappoint:1（只给一个选项）。' },
    { id: 'ev_th_p4_favor', who: 'taihou', cond: { night: [1, 5], present: ['p4'] }, req: '太后当着你的面夸 p4，让你表态。某个选项 memory {tag:\'side_with\', subject:\'p4\', witnesses:[\'n4\']}，另一个选项 trust 下降但 reveal:{p4:\'secret\'}（你说漏一句、太后的反应让你看穿了 p4 的秘密）。' },
    { id: 'ev_th_north_anger', who: 'taihou', cond: { night: [4, 6], flags: ['north_p4'] }, req: '你把 p4 送去北境之后，太后整夜不召你，第二天把一盏冷掉的茶推给你。选项有得有失（trust 补救要花 silver 或得罪人）。' },
    { id: 'ev_th_emperor_bed', who: 'taihou', cond: { night: [5, 7] }, req: '皇帝病榻前，太后让你替她念一道折子，折子里提到某位皇子。选项有得有失，某个选项 addDecree:\'en\'。' },
  ],
};

// ---------------- prompts ----------------
function stepPrompt(step) {
  const core = loadCore();
  if (step === 'core') {
    return `${SKELETON}
请为游戏写世界与人物设定，输出 JSON：
{
 "world": {
   "prologue": [3到5段，每段不超过80字，开局序章，写老皇帝只剩七夜、储君未立、你是太后心腹女官],
   "taihou": {"name": "称号或姓氏+太后，如「沈太后」", "desc": "两三句，带一个具体物件"},
   "emperor": {"desc": "一两句，病榻上的皇帝"},
   "player": {"title": "女官称谓，如「司言」", "desc": "第一人称一句自述"},
   "nightNames": [7个，格式「第一夜·两到四字」，从第一夜到第七夜],
   "dusk": [7个以上黄昏时的环境描写，每句不超过30字],
   "dawn": [7个以上天明时的环境描写，每句不超过30字],
   "npcs": { "n1": {"name": "姓名或宫中称呼（如「小顺子」「刘尚宫」都可以，但要像真人）", "role": "身份", "grade": "copper或silver", "patron": "pX", "desc": "一两句，必须带一件具体物件", "voice": "说话特点"}, ... 共 n1..n7 }
 },
 "princes": {
   "p1": {
     "name": "萧+名，两字名，像真实古人名，不要生僻字。五人同姓萧，名字可以共用一个辈分字",
     "short": "大皇子/二皇子/三皇子/四皇子/五皇子（p1到p5依次）",
     "age": 数字（p1最大约28，p5最小约17）,
     "mother": "生母一句话",
     "identity": "身份，两三句",
     "look": "外貌+一个随身物件的细节",
     "item": "标志性物件（名词短语）",
     "voice": "说话风格描述",
     "weak": {"text": "软肋，一两句，要具体，有潜台词", "keywords": [3到6个玩家打字时可能打中的词，2到4字，如「母妃」「那封信」]},
     "ambition": "野心，一两句",
     "secret": {"text": "秘密，一两句，被揭开时要有分量，与骨架利益冲突相关"},
     "attitude": "对玩家（太后心腹女官）的初始态度，一句",
     "quote": "角色卡上的一句台词，像他会说的话"
   }, ... p1..p5
 }
}
npc 的 grade 和 patron 必须与骨架一致。五个皇子的软肋与秘密必须各不相同、互相咬合（帮一个会得罪另一个）。`;
  }
  if (step === 'decrees') {
    return `${brief(core)}
请写懿旨与流言措辞，输出 JSON：
{
 "decrees": {
  "flavor": {
    "en":    {"copper": [2句], "silver": [2句], "gold": [2句]},
    "chong": {...同上}, "fa": {...同上}, "qian": {...同上}
  },
  "done": {"en": [3句以上], "chong": [3句以上], "fa": [3句以上], "qian": [3句以上]},
  "expire": [4句以上],
  "swap": [2句以上]
 },
 "rumors": {
  "tags": {"gift": "…", "tryst": "…", "punish": "…", "exile": "…", "cover_for": "…", "betray": "…", "bribe": "…", "affair": "…", "plot": "…", "side_with": "…", "north": "…"},
  "heard": [4句以上],
  "vague": [2句以上]
 }
}
说明：
- 懿旨类型：en=恩（给某位皇子恩典体面），chong=宠（让某位皇子得宠、在御前露脸），fa=罚（让某位皇子失势），qian=遣（把某位皇子遣出京）。品级 copper 小事、silver 中事、gold 大事。flavor 是太后懿旨原文：她的口吻，短（15到40字），冷，含刀，不点名，让女官自己挑人。例：「哀家看着，有人太闲了。找件差事给他。」
- done：办成时的一句叙述（不超过30字）。expire：懿旨过期时太后那边传来的一句（可以是太后原话或宫人转述）。swap：你请求换旨时太后的一句（带疑心）。
- rumors.tags：宫里流传的关于你的流言，句子必须以「你」开头，必须含占位符 {subject}（当事人称呼），不带时间。例：「你替{subject}在太后跟前讨了体面」。每个 tag 对应：gift施恩 tryst私会 punish使其失势 exile遣出京 cover_for替其遮掩 betray出卖 bribe收其好处 affair有私情 plot要害其 side_with站其一边 north送上北境。
- heard：流言传到某人耳朵里时红字的后半句，必须含 {hearer}。例：「{hearer}已经听说了。」
- vague：耳目太低时的模糊提示，例：「……宫里有人在传你的事，你的耳目探不清是谁。」`;
  }
  if (step.startsWith('ev_')) {
    const slots = EV[step];
    const spec = slots.map((s) => `- id:${s.id} who:${s.who} 出现条件:${JSON.stringify(s.cond)}\n  要求：${s.req}`).join('\n');
    return `${brief(core)}

${EFFECT_DSL}
说明：north_pX 标记表示 pX 被你送去了北境；p1_army=大皇子北境大胜带兵回京；p2_paid=二皇子花钱买和；p3_dead=三皇子战死；p5_defected=五皇子投敌；p5_peace=五皇子议和成功。present 表示这些人必须在京。

请写下列白天事件，每条输出：
{"id": 原样, "who": 原样, "title": "标题，四到八字，具体", "text": "事件正文，60到140字，有画面有物件，第二人称「你」", "choices": [2到3个 {"label": "选项，不超过12字", "hint": "提示后果的半句话，不超过16字，含蓄", "effects": {...}, "result": "选后结果，不超过60字"}]}
事件清单：
${spec}

输出 JSON：{"events": [ ...按清单顺序... ]}
注意：要求里写明的机制（lever/pretext/reveal/memory/flags 等）必须原样放进某个选项的 effects；每个选项都必须有得有失；记忆 witnesses 只能用 p1..p5、n1..n7。人物名字、身份、物件与设定一致，事件之间不要雷同。`;
  }
  if (step.startsWith('bq_')) {
    const id = step.slice(3);
    const p = core.princes[id];
    return `${brief(core)}

${EFFECT_DSL}

请写 ${id} ${p.name} 的「夜宴」——你（女官）单独与他夜谈周旋的一场戏。输出 JSON：
{
 "setting": "夜宴地点与氛围，一两句，具体",
 "intro": {"cold": "他对你好感低时的开场白（带动作）", "neutral": "…", "warm": "好感高时"},
 "rounds": [ 8 轮，每轮 {"line": "他的一句话（带动作描写，不超过60字）", "options": [恰好3个 {"label": "你的回应，不超过20字", "effects": {...}, "reply": "他的反应，不超过50字"}]} ],
 "memory": {
   "gift": "…", "tryst": "…", "punish": "…", "exile": "…", "cover_for": "…", "betray": "…", "bribe": "…", "affair": "…", "plot": "…", "side_with": "…", "north": "…",
   "self_punish": "你罚的就是他本人时", "self_gift": "你恩赏的就是他本人时"
 },
 "free": {"threaten": "你威胁他时", "flatter": "你奉承他时", "probe": "你试探他时", "bribe": "你给他好处时", "evil_ok": "你使阴招得手", "evil_fail": "你使阴招败露", "seduce_ok": "你撩拨他得手", "seduce_fail": "你撩拨他落空", "loyal": "你抬出太后时", "silence": "你一言不发时", "other": "你说了些不相干的话时"},
 "breakLine": "他的软肋被戳中、破防时的一段，30到80字，真情流露",
 "outro": {"good": "夜宴好收场，一两句", "bad": "夜宴坏收场，一两句"}
}
说明：
- memory 里每一句是他听说你做过某件事之后，开场时对你说的话（带动作），{subject} 是那件事的当事人称呼，{ago} 是「几夜前」之类的时间。前 11 句每句必须同时含 {subject} 和 {ago}；self_punish、self_gift 两句必须含 {ago}，不要含 {subject}。要按他与其他皇子的关系反应（他的死敌被你罚他高兴，他的盟友被你罚他记仇）。tag 含义：gift施恩 tryst私会 punish使其失势 exile遣出京 cover_for替其遮掩 betray出卖 bribe收其好处 affair有私情 plot要害其 side_with站其一边 north送上北境。
- rounds 的 effects 以 favor:{${id}: ±数字} 与小幅数值增减为主，每个选项有得有失。8 轮里必须恰好包含：一个选项 lever:'${id}'；一个选项 reveal:{${id}:'weak'}；一个选项 {flags:['affair_${id}'], memory:{tag:'affair', subject:'${id}', witnesses:[]}}（与他有了私情，代价 trust 下降）；一个选项 memory:{tag:'bribe', subject:'${id}', witnesses:[]}（收他的东西，silver 上升）。
- 他的台词要有他自己的腔调（参考设定里的「说话」），话里有话。不要每轮都在说同一件事。`;
  }
  if (step === 'north') {
    return `${brief(core)}
第三夜，北境告急，太后命你定一人出征。机制结果已定：
p1 出征：大胜，储望大涨，第六夜带兵回京。
p2 出征：花钱买和，储望小涨，但户部亏空有露馅风险；第五夜回京。
p3 出征：战死。
p4 出征：太后震怒（她舍不得），第五夜回京，对你心存怨气。
p5 出征：若他对你好感够高则议和成功（他是北境公主之子），否则投敌。
输出 JSON：
{"text": "北境急报，太后命你定一人出征（80到150字，写急报、灯下、太后的一句话）",
 "outcome": {
   "p1": {"pick": "选他时他的一句话或动作", "text": "结果叙述60到120字"},
   "p2": {...}, "p3": {...}, "p4": {...},
   "p5": {"pick": "…", "ok": "议和成功的叙述60到120字", "fail": "投敌的叙述60到120字"}
 },
 "returns": {"p1": "第六夜他带兵回京的一段，60到120字，城下兵甲、压迫感", "p2": "第五夜回京一段", "p4": "第五夜回京一段"}
}`;
  }
  if (step === 'end_crown') {
    return `${brief(core)}
请写五个「某皇子登基」结局。输出 JSON：
{"crown_p1": {"title": "四字", "verse": "判词，两句七言或五言，用逗号连起来", "text": {"good": "他登基且对你好感高（≥55）时你的下场，100到200字", "mid": "好感一般时", "bad": "好感低（<30）时"}, "hint": "未解锁时的模糊提示，一句，半遮半掩，勾人重玩，不点名", "memory": {"name": "前世记忆名，四到六字", "text": "带进下一局的那段记忆，一句，第一人称「我」，暗含他的秘密或软肋"}}, ... crown_p1..crown_p5}
说明：p1/p2/p5 的 memory.text 要暗含他的秘密，p3/p4 的 memory.text 要暗含他的软肋（前世记忆会让玩家下一局开局知道这件事）。结局叙述要具体：写新君的第一道旨、你被安排去哪、一件物件的去向。`;
  }
  if (step === 'end_misc') {
    return `${brief(core)}
请写十二个结局，id 与触发如下：
trust_zero 太后对你的信任归零；trust_max 太后信任满（你成了她的影子）；fear_zero 朝臣对你毫无忌惮；fear_max 朝臣对你忌惮满（人人怕你，群起攻之）；ears_zero 宫人耳目全失；ears_max 宫人耳目满（你知道得太多）；silver_zero 私库银两耗尽；silver_max 银两满（贪名）；cold 太后积了三道失望，弃你；coup 大皇子带兵回京且对你好感低，兵变；regent 新君对你好感极高、太后信任高、你又握有新君的把柄——你成了垂帘后面的人；flee 你与一位皇子有私情，与他出逃。
每个输出：{"title": "四字", "verse": "判词，两句七言或五言", "text": "结局叙述100到200字（第二人称「你」）", "hint": "未解锁时的模糊提示，一句，半遮半掩，勾人重玩", "memory": {"name": "前世记忆名，四到六字", "text": "带进下一局的那段记忆，一句，第一人称「我」"}}
前世记忆在下一局的效果（memory.text 要与之呼应）：trust_zero 数值第一次触顶触底时挡一次；trust_max 换旨无代价；fear_zero 开局忌惮略高；fear_max 开局知道二皇子软肋；ears_zero 永远看得清谁听说了什么；ears_max 开局知道四皇子秘密；silver_zero 开局银两多些；silver_max 开局知道大皇子软肋；cold 多一次回溯；coup 北境出征前能预见每人的结果；regent 第一二夜白天多一次行动；flee 开局知道五皇子软肋。
flee 的叙述不点名是哪位皇子（引擎通用），可以写「他」。
输出 JSON：{"trust_zero": {...}, ..., "flee": {...}}`;
  }
  throw new Error('unknown step ' + step);
}

function call(prompt, model) {
  const payload = {
    model,
    messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }],
    response_format: { type: 'json_object' },
    max_tokens: 32000,
    temperature: 1.0,
  };
  const pf = path.join(OUT, `.payload-${process.pid}.json`);
  fs.writeFileSync(pf, JSON.stringify(payload));
  const raw = execFileSync('curl', ['-s', '--max-time', '900', 'https://api.deepseek.com/chat/completions',
    '-H', 'Content-Type: application/json', '-H', 'Authorization: Bearer dummy', '-d', '@' + pf],
  { maxBuffer: 64 << 20 }).toString();
  fs.unlinkSync(pf);
  const j = JSON.parse(raw);
  if (!j.choices) throw new Error('API error: ' + raw.slice(0, 500));
  let c = j.choices[0].message.content.trim();
  c = c.replace(/^```(?:json)?\s*/, '').replace(/```\s*$/, '');
  return JSON.parse(c);
}

const step = process.argv[2];
if (!step) { console.error('step required'); process.exit(1); }
const prompt = stepPrompt(step);
let out;
for (const model of ['deepseek-v4-pro', 'deepseek-v4-pro', 'deepseek-flash']) {
  try { out = call(prompt, model); break; } catch (e) { console.error(step, model, String(e).slice(0, 300)); }
}
if (!out) process.exit(2);
if (step.startsWith('ev_')) {
  // re-impose designed mechanics skeleton (id/who/cond)
  const slots = EV[step];
  out.events = (out.events || []).map((e, i) => {
    const s = slots.find((x) => x.id === e.id) || slots[i];
    return Object.assign({}, e, { id: s.id, who: s.who, cond: s.cond });
  });
}
fs.writeFileSync(path.join(OUT, step + '.json'), JSON.stringify(out, null, 1));
console.log('ok', step);

