// Editorial pass over DeepSeek drafts: prose fixes, schema fixes, balance. Usage: node tools/edit-drafts.js <draftDir>
// Editorial fixes applied to DeepSeek drafts (idempotent: reads *.json, writes *.json in place)
const fs = require('fs');
const D = process.argv[2];
const rd = (n) => JSON.parse(fs.readFileSync(`${D}/${n}.json`, 'utf8'));
const wr = (n, v) => fs.writeFileSync(`${D}/${n}.json`, JSON.stringify(v, null, 1));

// ---- generic prose normalisation ----
const SKIP = new Set(['effects', 'cond', 'id', 'who', 'grade', 'patron']);
function norm(s) {
  return s
    .replace(/“/g, '「').replace(/”/g, '」').replace(/『/g, '「').replace(/』/g, '」').replace(/‘/g, '『').replace(/’/g, '』')
    .replace(/[ 　]+(?=[一-鿿「」，。！？：；、])/g, '')
    .replace(/(?<=[一-鿿「」，。！？：；、])[ 　]+/g, '')
    .replace(/（意为[^）]*）/g, '')
    .replace(/（([^）]*)）/g, (m, x) => x + (/[。！？」]$/.test(x) ? '' : '。'))
    .replace(/詔/g, '诏');
}
function walk(o) {
  if (typeof o === 'string') return norm(o);
  if (Array.isArray(o)) return o.map(walk);
  if (o && typeof o === 'object') { for (const k in o) if (!SKIP.has(k)) o[k] = walk(o[k]); return o; }
  return o;
}

// ---- events ----
function evFix(step, fn) { const j = rd(step); j.events.forEach((e) => fn(e)); wr(step, walk(j)); }
const byId = (id, fn) => (e) => { if (e.id === id) fn(e); };
const all = (...fs) => (e) => fs.forEach((f) => f(e));

evFix('ev_p1', all(
  byId('ev_p1_old_letter', (e) => { e.text = '夹道拐角，一封折起的信卡在青石缝里，边角有北境军驿的戳。你认得那枚戳，是用旧箭头刻的。信口的封蜡被雪水泡软了，一挑就开。四周没有人，远处只有更鼓。'; }),
  byId('ev_p1_night_whetstone', (e) => { e.text = '深夜井台，大皇子就着一盏油灯磨一把旧刀，灯芯快烧尽了，他也没换。刀背上刻着几个歪斜的名字，有的已经磨平。你路过，脚步声让刀锋顿了顿，他没回头。'; }),
  byId('ev_p1_horse_debt', (e) => { e.choices[2] = { label: '请二皇子解囊', hint: '二皇子乐得做人情，大皇子难堪', effects: { favor: { p2: 5, p1: -10 }, ears: 3 }, result: '二皇子笑着叫人付了账，说「好说」。大皇子没接这份情，把旧革带重新扎紧，走了。' }; }),
  byId('ev_p1_vs_p5', (e) => { e.choices[0].effects.favor = { p5: -12, p1: 8 }; e.choices[1].effects.favor = { p1: -8, p5: 10 }; }),
));
evFix('ev_p2', () => {});
evFix('ev_p3', () => {});
evFix('ev_p4', all(
  byId('ev_p4_medicine', (e) => { e.choices[0].effects = { flags: ['p4_dregs'], ears: 3, favor: { p4: -5 } }; e.choices[0].hint = '药渣少了一撮，他未必察觉'; }),
  byId('ev_p4_dregs_doctor', (e) => { e.title = '太医认药'; e.choices[1].effects.favor = { p4: 10 }; }),
  byId('ev_p4_lamp_oil', (e) => { e.title = '自添灯油'; }),
  byId('ev_p4_with_p2', (e) => { e.title = '乌木匣子'; }),
  byId('ev_p4_tryst', (e) => { e.title = '偏殿一盏灯'; }),
  byId('ev_p4_back_cold', (e) => { e.title = '风沙未洗'; }),
));
evFix('ev_p5', all(
  byId('ev_p5_wolf_token', (e) => { e.text = e.text.replace('春夜露重', '夜里霜重'); }),
  byId('ev_p5_defected_ash', (e) => { e.cond = Object.assign({}, e.cond, { present: ['p1'] }); e.text = e.text.replace('北营偏厅', '校场边的值房'); }),
));
evFix('ev_npc', all(
  byId('ev_n2_blood_sleeve', (e) => { e.text = '浣衣局水汽里，阿浣从盆里拎起一只袖子，袖口绣的是四殿下宫里的云纹，湿了像墨。她把袖口折过来给你看，血已洇进线里，洗了三遍还在。你伸手碰了碰，那水凉得扎手。'; }),
  byId('ev_n3_soup', (e) => { e.choices[0].hint = '攥住二殿下的由头，刘全遭殃'; }),
  byId('ev_n5_gate_key', (e) => { e.choices[0].hint = '握住遣走大殿下的由头'; }),
  byId('ev_n7_poem', (e) => { e.choices[1].hint = '落下三殿下结党的由头'; }),
));
evFix('ev_taihou', all(
  byId('ev_th_p4_favor', (e) => { e.choices[1].effects.favor = { p4: -8, p3: 5 }; e.choices[1].hint = '拂了太后，清流倒会记你'; }),
));

// ---- banquets ----
function bq(id, fn) { const b = rd('bq_' + id); fn(b); wr('bq_' + id, walk(b)); }
bq('p1', (b) => {
  b.rounds[1].options[1].effects = { favor: { p1: 4, p2: -3 }, prospect: { p2: -2 }, trust: -2 };
  b.rounds[3].line = b.rounds[3].line.replace(/银裸子/g, '银锞子');
  b.rounds[3].options.forEach((o) => { o.reply = o.reply.replace(/银裸子/g, '银锞子'); o.label = o.label.replace(/银裸子/g, '银锞子'); });
  b.memory = {
    gift: '「听说{ago}你替{subject}讨了恩赏。」他指腹按了按刀茧，没抬头。',
    tryst: '「{ago}你夜里见了{subject}？」他把冷酒泼了半盏在地上。',
    punish: '「{ago}{subject}栽了，是你的手笔？」他把马鬃绳结松了半圈，替你倒了半盏冷酒。',
    exile: '「{ago}你把{subject}送出京了。」他指节在案上敲了一下，像一声鼓。',
    cover_for: '「{ago}你替{subject}遮掩过。」他点头，刀茧在旧革带上擦过，「记着了。」',
    betray: '「{ago}你把{subject}卖了。」他冷笑，把马鬃绳结又缠紧一圈。',
    bribe: '「{ago}你收了{subject}的东西。」他别开眼，「京里的人，都这样。」',
    affair: '「{ago}你和{subject}的事，我不问。」他给自己倒了杯酒，没喝。',
    plot: '「{ago}你想动{subject}？」他腕上的绳结勒进肉里，「要动就快，别拖。」',
    side_with: '「{ago}你站了{subject}那边。」他转过头，去看窗纸上的霜。',
    north: '「{ago}你把{subject}送去了北境。」他沉默很久，「北境不是赏人的地方，也不是罚人的地方。」',
    self_punish: '「{ago}那笔账，我记着。」他摩挲马鬃绳结，绳结已经起了毛。',
    self_gift: '「{ago}的赏，我收到了。」他把旧革带又束紧一格，像在勒住什么。',
  };
});
bq('p2', (b) => {
  b.breakLine = '他把金坠子捏得指节发白：「你懂什么。户部一掀开，崔氏满门，几百张等饭吃的嘴，都要填进去。我不补，谁补？」说完又笑，笑得眼眶发红。';
});
bq('p3', (b) => {
  b.rounds[4].options[1] = { label: '接过砚台，道声谢', effects: { silver: 12, favor: { p3: -3 }, trust: -4, memory: { tag: 'bribe', subject: 'p3', witnesses: [] } }, reply: '他松了手，砚台的缺角硌在你掌心：「当铺会收的。只是别说是我的。」' };
  b.outro.good = '他送你到檐下，夜风卷起他袖口的墨渍，低声说：「今晚的话，出了这门，便烂在风里。」';
});
bq('p4', (b) => {
  b.rounds[2].options[2].effects = { favor: { p4: -8, p1: 5 }, trust: -2 };
  b.rounds[6].options[0] = { label: '药里多一味少一味，你心里有数', effects: { lever: 'p4', favor: { p4: -8 }, ears: 3 }, reply: '他添油的手一抖，油滴在灯座上：「姑姑……看见什么了？」半晌，他把那句话咽了回去。' };
  b.breakLine = '玉蝉磕在案角，缺了一小块。他低头去捡，袖口的细毛乱糟糟立着：「我十四岁就懂了。我不是谁的骨肉，是太后手里一只玉蝉，不响，就得扔。」';
});
bq('p5', (b) => {
  b.rounds[2].line = '他忽然问你：「母妃走的那晚，你在不在？太后说是病逝，我不信。」';
  b.rounds[4] = {
    line: '他从怀里摸出一片薄金叶，边上錾着北境的纹，推到你面前：「母妃留下的。换你一句实话。」',
    options: [
      { label: '收下金叶', effects: { memory: { tag: 'bribe', subject: 'p5', witnesses: [] }, silver: 12, favor: { p5: -3 } }, reply: '他看也没看，只说：「收了，就别再问我。」' },
      { label: '我不收你的东西', effects: { favor: { p5: 3 }, trust: 5, silver: -2 }, reply: '他沉默，把金叶收回怀里：「随你。」' },
      { label: '这点东西，买不动我', effects: { favor: { p5: -10 }, fear: 8, prospect: { p5: -3 } }, reply: '他手顿住，把金叶塞回怀里：「是，买不动。」' },
    ],
  };
  b.rounds[6].options[1].reply = '他不再说话，把狼牙系回腰间：「果然。」';
  b.memory.cover_for = b.memory.cover_for.replace('唇边浮起一丝笑', '唇边动了动');
  b.memory.north = b.memory.north.replace('眼中有什么一闪，又暗下去', '把狼牙攥进掌心');
});

// ---- endings ----
const em = rd('end_misc');
em.ears_max.text = em.ears_max.text.replace('仿佛这样能', '像这样就能');
em.regent.text = '新君登基那日，你站在帘后，数他冠前的旒珠。他每说一句，便侧耳等帘后一声轻咳。太后只传来四个字：「你要拿稳。」退朝后他亲手替你研墨，袖口带落一本旧书，书里滑出一页纸——是你替他收着的那件东西的抄本。他看了你一眼，没有去捡。你把纸夹回书里。垂帘最难的不是遮脸，是遮手。';
wr('end_misc', walk(em));
const ec = rd('end_crown');
ec.crown_p1.verse = '三年欠饷三年雪，一骑回鞍一国寒';
ec.crown_p3.text.good = ec.crown_p3.text.good.replace('追赠杨简恩师为太傅', '追赠恩师为太傅');
ec.crown_p3.text.mid = ec.crown_p3.text.mid.replace('追赠杨简恩师为太傅', '追赠恩师为太傅');
ec.crown_p5.text.bad = '第一道旨是「查先帝末年宫档，凡太后近侍，一并拘问。」你在慈宁宫偏房等了三日，等来一只酒杯。他站在门外，解下北境狼牙，丢进杯里：「我母妃喝的，也是这样一杯。」';
wr('end_crown', walk(ec));

// ---- decrees / rumors / north ----
const dr = rd('decrees');
dr.rumors.tags.punish = '你在太后跟前给{subject}使了绊子。';
dr.rumors.tags.plot = '你在算计{subject}，要他再起不来。';
dr.rumors.heard[4] = '{hearer}那边，已经有人递了话。';
wr('decrees', walk(dr));
const no = rd('north');
no.outcome.p4.text = '太后闻讯，缺角玉扣磕在案上，裂出一道细纹。她只说：「哀家的儿子，不守边关。」萧承煜走到半路，就被太后八百里加急追了回来，第五夜才进宫门。他袖口的细毛更密了，见你，不再唤「姑姑」。';
no.returns.p4 = no.returns.p4.replace('他没回储秀宫', '他没回自己宫里');
wr('north', walk(no));
const core = rd('core');
wr('core', walk(core));
console.log('patched');

// ---- lengthen short event texts (round 2) ----
const LONG = {
  ev_p1_guard_roster: '你夜巡过禁军值房，油灯下多出几个生面孔，说话带北境口音，甲片边角沾着北地的锈。他们见你，手按刀柄，没人起身。周雄从里间出来，像堵墙，把门口挡了个严实。',
  ev_p1_letter_seal: '夜里，大皇子在宫巷拦住你，手一伸：「把信给我。」他腕上的马鬃绳结松了半圈，呼出的白气扑在你脸上。你袖里那封信的封蜡下，压着半枚虎符印，你已经看过了。',
  ev_p1_vs_p5: '校场边，大皇子当众把五皇子腰间的狼牙坠子拽下来，掂了掂，说：「蛮子的牙，不配挂在这里。」周围宫人跟着笑。五皇子没动，只看着那枚狼牙。小喜子缩在廊柱后。',
  ev_p1_army_gate: '城门口，大皇子的兵马驻在城外，铁甲上还挂着北境的霜。你没有令牌，守将不敢开门，只拿眼睛看你。大皇子骑在马上，一句话不说，风把马鬃绳结吹得紧贴手腕。',
  ev_p3_impeach_draft: '你替太后取一份旧档，推门进三皇子书房，见他提笔悬腕，案上一道奏疏，墨迹未干，一行「江南赈灾银」被涂了三次，又写了三次。他抬头看你，笔尖停在半空，一滴墨落在纸上。',
  ev_p3_poor_scholars: '宫外书铺旁，你见三皇子给几个穿破衫的读书人塞碎银，其中一个还抱着卷旧书，冻得直跺脚。他的袖口磨得发白，银钱却叮当作响，不像是他那点月俸能挤出来的。',
  ev_p3_secret_inkstone: '你替太后到三皇子书房取抄好的经卷。他不在，案上一方旧砚，缺了一角，底刻「诏狱遗墨」四字。砚下压着一卷祭文，纸背比纸面厚，像夹了什么，边角有干透的泪痕。',
  ev_p3_dead_ink: '三皇子战死北境的消息传回来，杨简抱着他那卷残破的《盐铁论》跪在宫门外，青衫被雨浸透，身后跟着一排翰林。见你出来，他抬头：「是你让他去的北境？」',
  ev_n1_gossip_price: '你夜里巡视，小喜子从阴影里钻出来，袖口的竹签别得齐整，脸上先堆了笑。「姑姑，一条消息，保您今晚睡个安稳。」他伸出两根手指，在灯笼底下比了个数。',
};
for (const st of ['ev_p1', 'ev_p3', 'ev_npc']) { const j = rd(st); j.events.forEach((e) => { if (LONG[e.id]) e.text = LONG[e.id]; }); wr(st, j); }
console.log('lengthened');

// ---- rebalance (lead engineer's simulation feedback): fear both ways, silver income ----
const EVSET = {
  // fear positive
  'ev_p1_guard_roster#2': { fear: 5 }, 'ev_p1_letter_seal#1': { fear: 5 }, 'ev_p1_army_gate#0': { fear: 10 }, 'ev_p1_army_gate#2': { fear: 6 },
  'ev_p2_ledger_hunt#0': { fear: 6 }, 'ev_p2_paid_hole#1': { fear: 6 }, 'ev_p3_draft_out#0': { fear: 5 }, 'ev_p3_dead_ink#0': { fear: 6 },
  'ev_p5_defected_ash#0': { fear: 6 }, 'ev_n1_gossip_price#1': { fear: 5 }, 'ev_n4_watch#1': { fear: 5 }, 'ev_n6_two_books#0': { fear: 4 },
  'ev_th_emperor_bed#0': { fear: 3 }, 'ev_p1_vs_p5#2': { fear: 4 }, 'ev_p2_returns_gold#0': { fear: 3, silver: 10 }, 'ev_n7_poem#1': { fear: 3 },
  // fear negative (yield, defer, keep low)
  'ev_p1_guard_roster#1': { fear: -4 }, 'ev_p1_horse_debt#1': { fear: -3 }, 'ev_p1_army_gate#1': { fear: -6 }, 'ev_p3_dead_ink#1': { fear: -5 },
  'ev_p3_dead_ink#2': { fear: -5 }, 'ev_th_hairpin#2': { fear: -5 }, 'ev_n4_whisper#1': { fear: -7 }, 'ev_th_tea#1': { fear: -5, silver: 6 },
  'ev_p4_back_cold#1': { fear: -4 }, 'ev_p3_vs_p4#1': { fear: -4 }, 'ev_p5_cold_room#1': { fear: -4 }, 'ev_n5_gate_key#1': { fear: -4 },
  'ev_th_north_anger#0': { fear: -7 },
  // silver income / softer drains
  'ev_p2_gift_box#0': { silver: 15 }, 'ev_p2_buy_vote#0': { silver: 8 }, 'ev_th_p4_favor#0': { silver: 6 }, 'ev_p4_with_p2#0': { silver: 8 },
  'ev_p2_paid_hole#0': { silver: -15 }, 'ev_th_north_anger#2': { silver: -12 }, 'ev_th_hairpin#1': { silver: -8 },
};
const EVRESULT = {
  'ev_p2_returns_gold#0': '你让宫人传话，说二殿下奉旨和谈。当夜一只食盒送到你房里，底下压着银子。大殿下朝你看过来，马鬃绳结勒进腕子。',
  'ev_th_tea#1': '太后笑了笑，低头看玉扣。四皇子当晚差人送来一盒新茶，茶叶底下压着一锭银子。',
  'ev_th_p4_favor#0': '四殿下低头笑了笑，指尖摸了摸玉蝉。太后赏你一匹缎子，崔尚宫在门边记下一笔。',
  'ev_p4_with_p2#0': '你退进树影里。四皇子似乎朝这边偏了偏头，终是没看。次日一包碎银悄悄搁在你窗台上，没有字。',
};
for (const st of ['ev_p1', 'ev_p2', 'ev_p3', 'ev_p4', 'ev_p5', 'ev_npc', 'ev_taihou']) {
  const j = rd(st);
  j.events.forEach((e) => e.choices.forEach((c, i) => {
    const k = `${e.id}#${i}`;
    if (EVSET[k]) Object.assign(c.effects, EVSET[k]);
    if (EVRESULT[k]) c.result = EVRESULT[k];
  }));
  wr(st, j);
}
const BQSET = {
  'p1.0.0': -3, 'p1.2.1': -3, 'p2.0.0': -3, 'p2.4.1': -4, 'p2.3.1': -3, 'p2.6.2': 3,
  'p3.0.1': -3, 'p3.7.0': -4, 'p4.0.0': -3, 'p4.4.1': -3, 'p4.7.2': -3,
  'p5.0.2': -3, 'p5.4.1': -3, 'p5.2.1': 4, 'p5.2.2': 6, 'p5.3.2': 3, 'p5.4.2': 4, 'p5.6.0': 3, 'p5.7.1': 6,
};
for (const p of ['p1', 'p2', 'p3', 'p4', 'p5']) {
  const b = rd('bq_' + p);
  b.rounds.forEach((r, i) => r.options.forEach((o, j) => { const k = `${p}.${i}.${j}`; if (k in BQSET) o.effects.fear = BQSET[k]; }));
  wr('bq_' + p, b);
}
console.log('rebalanced');
