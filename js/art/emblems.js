/* 《懿旨·一局七夜》 SVG emblems — 唐宋宫闱，墨与矿物色，灯影暗香。
 * Classic script. Each DATA.emblems[key] is a self-contained SVG string
 * (viewBox 0 0 120 120, no width/height, ids prefixed by key).
 * Frames: 海棠 cartouche = 皇子/太后; round = 宫人; round + coloured ring = 懿旨; square = 印.
 */
window.DATA = window.DATA || {};
(function () {
  var INK = '#1c1a17', PAPER = '#efe6d4', CIN = '#a33a2c', QING = '#3d5a6c',
      ZHE = '#8a5a3c', OU = '#8f7a8a', GOLD = '#b89b62', JADE = '#7d958f', BONE = '#e7dcc6';

  // 海棠 four-lobed cartouche around (60,60)
  function haitang(d, r) {
    var a = 60 - d, b = 60 + d, A = ' A' + r + ' ' + r + ' 0 0 1 ';
    return 'M' + a + ' ' + a + A + b + ' ' + a + A + b + ' ' + b + A + a + ' ' + b + A + a + ' ' + a + 'Z';
  }

  function defs(k, accent, glowOp) {
    return '<defs>' +
      '<radialGradient id="' + k + '-bg" cx="50%" cy="44%" r="60%">' +
      '<stop offset="0" stop-color="#f4ede0"/><stop offset=".75" stop-color="#ebe1cc"/><stop offset="1" stop-color="#ddcfb2"/></radialGradient>' +
      '<radialGradient id="' + k + '-glow" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0" stop-color="' + accent + '" stop-opacity="' + (glowOp || 0.2) + '"/>' +
      '<stop offset="1" stop-color="' + accent + '" stop-opacity="0"/></radialGradient></defs>';
  }

  function svg(body) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' + body + '</svg>';
  }

  // 皇子 / 太后: 海棠 frame
  function framePrince(k, accent, motif, glowAt) {
    var g = glowAt || [60, 60, 30];
    return svg(defs(k, accent) +
      '<path d="' + haitang(34, 38) + '" fill="url(#' + k + '-bg)" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="' + haitang(29.5, 33) + '" fill="none" stroke="' + GOLD + '" stroke-width=".8"/>' +
      '<circle cx="' + g[0] + '" cy="' + g[1] + '" r="' + g[2] + '" fill="url(#' + k + '-glow)"/>' +
      motif);
  }

  // 宫人: round frame
  function frameNpc(k, accent, motif, glowAt) {
    var g = glowAt || [60, 60, 30];
    return svg(defs(k, accent) +
      '<circle cx="60" cy="60" r="54" fill="url(#' + k + '-bg)" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<circle cx="60" cy="60" r="49" fill="none" stroke="' + GOLD + '" stroke-width=".8"/>' +
      '<circle cx="' + g[0] + '" cy="' + g[1] + '" r="' + g[2] + '" fill="url(#' + k + '-glow)"/>' +
      motif);
  }

  // 懿旨: round frame with type-coloured ring + four 纹 marks
  function frameDecree(k, color, motif, glowAt) {
    var g = glowAt || [60, 60, 30];
    var marks = '';
    [0, 90, 180, 270].forEach(function (a) {
      marks += '<path transform="rotate(' + a + ' 60 60)" d="M60 4.5 L63.5 8 L60 11.5 L56.5 8Z" fill="' + color + '"/>';
    });
    return svg(defs(k, color, 0.24) +
      '<circle cx="60" cy="60" r="54" fill="url(#' + k + '-bg)" stroke="' + color + '" stroke-width="3.2"/>' +
      '<circle cx="60" cy="60" r="56.6" fill="none" stroke="' + INK + '" stroke-width=".9" opacity=".7"/>' +
      '<circle cx="60" cy="60" r="48.5" fill="none" stroke="' + GOLD + '" stroke-width=".8"/>' + marks +
      '<circle cx="' + g[0] + '" cy="' + g[1] + '" r="' + g[2] + '" fill="url(#' + k + '-glow)"/>' +
      motif);
  }

  function goose(x, y, s) {
    return '<path transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')" d="M-7 -1 Q-3.5 -4 0 0.6 Q3.5 -4 7 -1 Q3.5 -2 0 2.6 Q-3.5 -2 -7 -1Z" fill="' + INK + '"/>';
  }

  var E = {};

  /* ---------- 皇子 ---------- */

  // p1 长子·军功北境: 缠旧绳的短刀 + 雁阵
  E.p1 = framePrince('p1', ZHE,
    '<g transform="translate(60 64) rotate(-38) scale(1.1) translate(-60 -60)">' +
      '<path d="M44 66 q-3 9 3 15 q3 4 -1 9" fill="none" stroke="' + ZHE + '" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle cx="27" cy="60" r="4.5" fill="' + INK + '"/>' +
      '<rect x="28" y="55.5" width="22" height="9" rx="2" fill="' + INK + '"/>' +
      '<path d="M31 54.5 l3 11 M35.5 54.5 l3 11 M40 54.5 l3 11 M44.5 54.5 l3 11" stroke="' + ZHE + '" stroke-width="2.2"/>' +
      '<rect x="50" y="50" width="4.5" height="20" rx="1.2" fill="' + INK + '"/>' +
      '<path d="M54.5 56 L88 57.2 Q95 58.6 99 60 Q95 61.4 88 62.8 L54.5 64 Z" fill="' + INK + '"/>' +
      '<path d="M57 60 L88 60" stroke="' + PAPER + '" stroke-width=".9" opacity=".45"/>' +
    '</g>' +
    goose(34, 40, 0.9) + goose(45, 33, 1) + goose(56, 27, 0.8),
    [64, 58, 32]);

  // p2 户部钱袋: 算盘 (一档歪斜、缺珠) + 一串方孔钱
  (function () {
    var rods = '', beads = '', cols = [40, 50, 60, 70, 80];
    var top = [41, 45, 41, 41, 45], bot = [[52, 57], [61, 66], [52, 66], null, [57, 66]];
    cols.forEach(function (x, i) {
      if (i === 3) {
        rods += '<path d="M70 36 L70 50 L73.5 57 L70.5 70" fill="none" stroke="' + INK + '" stroke-width="1.3"/>';
        beads += '<ellipse cx="70" cy="41" rx="4.6" ry="2.8" fill="' + INK + '"/>' +
                 '<ellipse cx="71.2" cy="65" rx="4.6" ry="2.8" fill="' + INK + '"/>';
        return;
      }
      rods += '<line x1="' + x + '" y1="36" x2="' + x + '" y2="70" stroke="' + INK + '" stroke-width="1.3"/>';
      beads += '<ellipse cx="' + x + '" cy="' + top[i] + '" rx="4.6" ry="2.8" fill="' + INK + '"/>';
      bot[i].forEach(function (y) { beads += '<ellipse cx="' + x + '" cy="' + y + '" rx="4.6" ry="2.8" fill="' + INK + '"/>'; });
    });
    var coins = '';
    [[38, 84], [50, 87], [62, 88], [74, 86]].forEach(function (c) {
      coins += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="5.6" fill="' + ZHE + '" stroke="' + INK + '" stroke-width="1"/>' +
               '<rect x="' + (c[0] - 1.8) + '" y="' + (c[1] - 1.8) + '" width="3.6" height="3.6" fill="#efe6d4"/>';
    });
    E.p2 = framePrince('p2', ZHE,
      rods +
      '<rect x="33" y="33" width="54" height="40" rx="2.5" fill="none" stroke="' + ZHE + '" stroke-width="4"/>' +
      '<line x1="33" y1="47.5" x2="87" y2="47.5" stroke="' + ZHE + '" stroke-width="3"/>' +
      beads +
      '<path d="M28 80 Q50 92 82 84 Q90 82 92 76" fill="none" stroke="' + ZHE + '" stroke-width="1.2"/>' +
      coins,
      [60, 56, 32]);
  })();

  // p3 清流翰林: 笔搁砚上 + 竹叶
  E.p3 = framePrince('p3', QING,
    '<g fill="' + QING + '">' +
      '<path d="M66 44 Q78 30 92 30" fill="none" stroke="' + QING + '" stroke-width="1.4"/>' +
      '<path transform="translate(80 33) rotate(-28)" d="M0 0 Q9 -4.5 22 0 Q9 4.5 0 0Z"/>' +
      '<path transform="translate(76 35) rotate(18)" d="M0 0 Q8 -4 19 0 Q8 4 0 0Z"/>' +
      '<path transform="translate(71 39) rotate(62)" d="M0 0 Q7 -3.6 17 0 Q7 3.6 0 0Z"/>' +
      '<path transform="translate(88 30) rotate(-70)" d="M0 0 Q6 -3 13 0 Q6 3 0 0Z"/>' +
    '</g>' +
    '<path d="M32 74 Q32 70 36 70 L84 70 Q88 70 88 74 L88 84 Q88 88 84 88 L36 88 Q32 88 32 84Z" fill="' + INK + '"/>' +
    '<ellipse cx="49" cy="76.5" rx="10" ry="3.6" fill="' + QING + '"/>' +
    '<g transform="rotate(46 60 60)">' +
      '<rect x="26" y="57.8" width="46" height="4.4" rx="1.6" fill="' + ZHE + '"/>' +
      '<circle cx="24" cy="60" r="2.6" fill="none" stroke="' + INK + '" stroke-width="1.2"/>' +
      '<rect x="72" y="57.2" width="5" height="5.6" rx="1" fill="' + INK + '"/>' +
      '<path d="M77 57.2 Q90 57.6 97 60 Q90 62.4 77 62.8Z" fill="' + INK + '"/>' +
    '</g>',
    [58, 62, 32]);

  // p4 太后养大: 凤翼阴影下的玉佩与朱穗
  E.p4 = framePrince('p4', OU,
    '<path d="M94 24 C76 18 46 20 26 40 C34 38 40 38 44 40 C36 42 30 47 27 54 C35 50 42 49 48 50 C42 53 38 57 36 62 C46 56 56 52 64 46 C74 38 86 32 94 24Z" fill="' + OU + '" opacity=".62"/>' +
    '<path d="M38 41 C52 32 70 28 86 27 M42 50 C54 42 68 36 80 33" fill="none" stroke="' + PAPER + '" stroke-width=".9" opacity=".5"/>' +
    '<path d="M60 30 L60 46" stroke="' + INK + '" stroke-width="1.4"/>' +
    '<path d="M56 46 Q60 42 64 46 Q60 50 56 46Z" fill="' + CIN + '"/>' +
    '<circle cx="60" cy="63" r="14.5" fill="' + JADE + '" stroke="' + INK + '" stroke-width="1.4"/>' +
    '<circle cx="60" cy="63" r="11" fill="none" stroke="' + GOLD + '" stroke-width=".8"/>' +
    '<circle cx="60" cy="63" r="4.6" fill="#efe6d4" stroke="' + INK + '" stroke-width="1.2"/>' +
    '<path d="M51 57 Q55 53 60 53" fill="none" stroke="' + PAPER + '" stroke-width="1.2" opacity=".55"/>' +
    '<rect x="57.5" y="77.5" width="5" height="4" rx="1" fill="' + INK + '"/>' +
    '<path d="M57.5 81.5 L53 97 L67 97 L62.5 81.5Z" fill="' + CIN + '"/>' +
    '<path d="M57 86 L55.5 96 M60 86 L60 96 M63 86 L64.5 96" stroke="' + INK + '" stroke-width=".5" opacity=".45"/>',
    [60, 64, 30]);

  // p5 幼子·北境公主之子: 狼牙坠 + 孤月 + 草原线
  E.p5 = framePrince('p5', QING,
    '<path d="M86 30 A7.5 7.5 0 0 0 86 45 A9.2 9.2 0 0 1 86 30Z" fill="' + QING + '"/>' +
    '<path d="M34 34 Q42 52 60 52 Q72 52 78 44" fill="none" stroke="' + ZHE + '" stroke-width="1.8"/>' +
    '<circle cx="41" cy="44" r="2.3" fill="' + ZHE + '"/><circle cx="48" cy="49" r="2.3" fill="' + ZHE + '"/>' +
    '<circle cx="70" cy="50" r="2.3" fill="' + ZHE + '"/><circle cx="76" cy="46.5" r="2.3" fill="' + ZHE + '"/>' +
    '<rect x="55.5" y="50" width="9" height="6" rx="1.8" fill="' + INK + '"/>' +
    '<path d="M51 56 Q47 77 65 94 Q58 75 69.5 56Z" fill="' + INK + '"/>' +
    '<path d="M54.5 60 Q53.5 74 60 84" fill="none" stroke="' + PAPER + '" stroke-width="1" opacity=".45"/>' +
    '<path d="M22 90 Q34 86 46 89 M74 91 Q86 94 98 88" fill="none" stroke="' + ZHE + '" stroke-width="1.3"/>' +
    '<path d="M32 88 l-1.5 -4.5 M34.5 88 l1 -5 M84 92 l-1 -4.5 M86.5 92 l1.5 -4" stroke="' + ZHE + '" stroke-width="1.1"/>',
    [86, 37, 14]);

  /* ---------- 宫人 ---------- */

  // n1 小内侍: 挑灯
  E.n1 = frameNpc('n1', ZHE,
    '<path d="M28 34 Q50 20 64 30" fill="none" stroke="' + ZHE + '" stroke-width="2.4" stroke-linecap="round"/>' +
    '<line x1="62" y1="30" x2="62" y2="38" stroke="' + INK + '" stroke-width="1.2"/>' +
    '<rect x="53" y="38" width="18" height="4.5" rx="1" fill="' + INK + '"/>' +
    '<ellipse cx="62" cy="59" rx="15" ry="17" fill="' + ZHE + '"/>' +
    '<ellipse cx="62" cy="59" rx="8" ry="15" fill="#b57d50" opacity=".55"/>' +
    '<path d="M62 42 L62 76 M54.5 43.5 Q50 59 54.5 74.5 M69.5 43.5 Q74 59 69.5 74.5" fill="none" stroke="' + INK + '" stroke-width=".9" opacity=".55"/>' +
    '<rect x="53" y="75.5" width="18" height="4.5" rx="1" fill="' + INK + '"/>' +
    '<path d="M62 80 L62 85 M59 85 L65 85 L63.5 96 L60.5 96Z" fill="' + INK + '" stroke="' + INK + '" stroke-width="1"/>',
    [62, 59, 34]);

  // n2 浣衣宫女: 木盆与涟漪，搭一角布
  E.n2 = frameNpc('n2', QING,
    '<path d="M33 60 L87 60 L81 84 Q60 88 39 84Z" fill="' + ZHE + '"/>' +
    '<path d="M35.5 68 Q60 71 84.5 68 M37.6 77 Q60 80.5 82.4 77" fill="none" stroke="' + INK + '" stroke-width="2"/>' +
    '<ellipse cx="60" cy="60" rx="27" ry="6" fill="' + QING + '" stroke="' + INK + '" stroke-width="1.6"/>' +
    '<ellipse cx="64" cy="60" rx="13" ry="2.8" fill="none" stroke="' + PAPER + '" stroke-width=".9" opacity=".7"/>' +
    '<ellipse cx="64" cy="60" rx="6" ry="1.3" fill="none" stroke="' + PAPER + '" stroke-width=".9" opacity=".7"/>' +
    '<path d="M36 56 Q44 54 48 59 L44 74 Q40 72 37 75 Z" fill="' + OU + '"/>' +
    '<path d="M50 44 q3 -4 6 0 q3 4 6 0 M60 36 q3 -4 6 0 q3 4 6 0" fill="none" stroke="' + QING + '" stroke-width="1.5" stroke-linecap="round"/>',
    [60, 58, 32]);

  // n3 御膳房: 热汤碗
  E.n3 = frameNpc('n3', ZHE,
    '<path d="M30 60 L90 60 Q88 80 70 85 L50 85 Q32 80 30 60Z" fill="' + INK + '"/>' +
    '<path d="M34 67 Q60 71 86 67" fill="none" stroke="' + QING + '" stroke-width="2.2"/>' +
    '<path d="M42 74 q3 -3 6 0 M54 75.5 q3 -3 6 0 M66 74.5 q3 -3 6 0" fill="none" stroke="' + QING + '" stroke-width="1.3"/>' +
    '<rect x="49" y="85" width="22" height="4.5" rx="1.2" fill="' + INK + '"/>' +
    '<ellipse cx="60" cy="60" rx="30" ry="4.5" fill="' + ZHE + '" stroke="' + INK + '" stroke-width="1.4"/>' +
    '<path d="M48 53 q-5 -6 0 -12 q5 -6 0 -12 M60 52 q-5 -6 0 -12 q5 -6 0 -14 M72 53 q-5 -6 0 -12 q5 -6 0 -12" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round" opacity=".6"/>',
    [60, 52, 30]);

  // n4 尚宫: 钥匙串与量尺
  (function () {
    function key(x, y, rot) {
      return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')">' +
        '<circle cx="0" cy="3.5" r="3.5" fill="none" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<rect x="-1.5" y="6.5" width="3" height="24" fill="' + INK + '"/>' +
        '<path d="M1.5 21 h6 v3.4 h-3.5 v2.6 h3.5 v3.4 h-6Z" fill="' + INK + '"/></g>';
    }
    var ticks = '';
    for (var i = 0; i < 12; i++) ticks += '<line x1="' + (30 + i * 5.5) + '" y1="56" x2="' + (30 + i * 5.5) + '" y2="' + (i % 2 ? 59 : 61) + '" stroke="' + INK + '" stroke-width=".9"/>';
    E.n4 = frameNpc('n4', ZHE,
      '<g transform="rotate(-28 60 60)">' +
        '<rect x="24" y="55" width="72" height="10" rx="1" fill="' + ZHE + '"/>' + ticks +
      '</g>' +
      '<circle cx="54" cy="38" r="10" fill="none" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M51 26 Q54 22 57 26" fill="none" stroke="' + CIN + '" stroke-width="2"/>' +
      key(47, 46, 18) + key(56, 47, -4) + key(63, 44, -24),
      [56, 52, 30]);
  })();

  // n5 禁军: 戟头与红缨
  E.n5 = frameNpc('n5', ZHE,
    '<rect x="57.5" y="52" width="5" height="44" rx="1.5" fill="' + ZHE + '"/>' +
    '<path d="M60 16 L67 38 L63 47 L57 47 L53 38Z" fill="' + INK + '"/>' +
    '<path d="M62.5 41 Q80 38 92 26 Q86 46 62.5 50Z" fill="' + INK + '"/>' +
    '<path d="M60 20 L60 42" stroke="' + PAPER + '" stroke-width=".9" opacity=".4"/>' +
    '<rect x="55" y="47" width="10" height="6" rx="1" fill="' + INK + '"/>' +
    '<path d="M57 53 Q44 56 36 70 Q46 64 52 66 Q46 70 44 78 Q54 66 60 60Z" fill="' + CIN + '"/>',
    [64, 42, 30]);

  // n6 户部郎中: 账册与算筹
  E.n6 = frameNpc('n6', ZHE,
    '<g transform="rotate(-8 54 64)">' +
      '<rect x="34" y="38" width="40" height="52" rx="1.5" fill="' + ZHE + '" stroke="' + INK + '" stroke-width="1.4"/>' +
      '<path d="M39 42 v4 M39 52 v4 M39 62 v4 M39 72 v4 M39 82 v4" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<line x1="41.5" y1="38" x2="41.5" y2="90" stroke="' + INK + '" stroke-width="1"/>' +
      '<rect x="56" y="43" width="9" height="24" fill="' + PAPER + '" stroke="' + INK + '" stroke-width=".8"/>' +
      '<path d="M60.5 47 v4 M60.5 54 v4 M60.5 61 v3" stroke="' + INK + '" stroke-width="1.4"/>' +
    '</g>' +
    '<g stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round">' +
      '<line x1="54" y1="94" x2="94" y2="56"/><line x1="58" y1="95" x2="95" y2="61"/>' +
      '<line x1="50" y1="91" x2="91" y2="53"/><line x1="61" y1="97" x2="96" y2="66"/>' +
    '</g>' +
    '<path d="M70 84 L78 76" stroke="' + CIN + '" stroke-width="6"/>',
    [60, 62, 32]);

  // n7 翰林学士: 展开的手卷
  E.n7 = frameNpc('n7', QING,
    '<rect x="30" y="44" width="58" height="32" fill="#e6dbc3" stroke="' + INK + '" stroke-width="1.2"/>' +
    '<g stroke="' + INK + '" stroke-width="1.6" opacity=".7">' +
      '<path d="M80 50 v20 M75 50 v16 M70 50 v20 M65 50 v12 M60 50 v18 M55 50 v20 M50 50 v14"/>' +
    '</g>' +
    '<rect x="38" y="62" width="6" height="6" fill="' + CIN + '"/>' +
    '<rect x="24" y="40" width="6" height="40" rx="2" fill="' + INK + '"/>' +
    '<rect x="88" y="39" width="10" height="42" rx="3" fill="' + INK + '"/>' +
    '<path d="M93 81 Q92 90 86 94 M95 81 Q96 88 100 92" fill="none" stroke="' + QING + '" stroke-width="2" stroke-linecap="round"/>',
    [60, 60, 32]);

  /* ---------- 太后 ---------- */
  (function () {
    var beads = '';
    for (var i = 0; i < 22; i++) {
      var a = (i / 22) * Math.PI * 2 + Math.PI / 2 + Math.PI / 22;
      beads += '<circle cx="' + (60 + 33 * Math.cos(a)).toFixed(1) + '" cy="' + (59 + 33 * Math.sin(a)).toFixed(1) + '" r="2.6" fill="' + ZHE + '"/>';
    }
    E.taihou = svg(defs('taihou', OU, 0.26) +
      '<path d="' + haitang(36, 40) + '" fill="none" stroke="' + GOLD + '" stroke-width=".9" transform="translate(0 0)"/>' +
      '<path d="' + haitang(34, 38) + '" fill="url(#taihou-bg)" stroke="' + INK + '" stroke-width="2.6"/>' +
      '<path d="' + haitang(29.5, 33) + '" fill="none" stroke="' + GOLD + '" stroke-width=".8"/>' +
      '<circle cx="60" cy="58" r="30" fill="url(#taihou-glow)"/>' +
      beads +
      '<circle cx="60" cy="92" r="3.6" fill="' + INK + '"/>' +
      '<path d="M57.8 95 L56 104 L64 104 L62.2 95Z" fill="' + CIN + '"/>' +
      // 凤 (flying left, wing raised, three plumes)
      '<g fill="' + INK + '">' +
        '<path d="M40 45 L33 48 L40.5 49Z"/>' +
        '<circle cx="42.5" cy="46.5" r="4"/>' +
        '<path d="M43 43 Q41 35 47 30 Q45.5 37 46.8 42.6Z"/>' +
        '<path d="M45 43.5 Q48 36 55 34.5 Q50.5 38.5 48.6 44.4Z"/>' +
        '<path d="M40 50 Q46 52 50 58 Q55 67 64 67 Q72 67 77 60 Q70 62.5 64 60.5 Q57 57 54.5 50.5 Q51 43.5 45 43Z"/>' +
        '<path d="M55 54 Q55 40 69 33 Q76 29.5 87 29.5 Q81 33 80.5 35.5 Q86.5 35 90.5 37.5 Q83.5 40 82.5 43 Q87.5 44.5 89 48 Q80 48 75 51.5 Q69 56 63 60Z"/>' +
        '<path d="M63 64 Q59 76 49 82.5 Q43.5 85.5 41 81 Q46 82.5 49.5 78.5 Q57 71 60.5 62Z"/>' +
        '<path d="M66.5 65.5 Q70.5 77 66 88 Q63.6 83 63.8 77 Q64 70.5 63.5 64.5Z"/>' +
        '<path d="M70 63 Q83 65 87.5 76 Q83 74.2 79 72.5 Q72.5 69 67.5 65Z"/>' +
      '</g>' +
      '<path d="M60 52 Q68 42 82 35 M64 55 Q72 48 84 44" fill="none" stroke="' + PAPER + '" stroke-width=".8" opacity=".45"/>' +
      '<circle cx="41" cy="81" r="2.4" fill="' + CIN + '"/><circle cx="66" cy="88.5" r="2" fill="' + INK + '"/><circle cx="88" cy="76.5" r="2" fill="' + INK + '"/>' +
      '<circle cx="42" cy="45.8" r="1" fill="' + PAPER + '"/>');
  })();

  /* ---------- 懿旨 ---------- */

  // 恩: 莲 (石青)
  E.decree_en = frameDecree('decree_en', QING,
    '<g fill="' + QING + '">' +
      '<path transform="rotate(-62 60 74)" d="M60 46 Q68 60 60 74 Q52 60 60 46Z" opacity=".55"/>' +
      '<path transform="rotate(62 60 74)" d="M60 46 Q68 60 60 74 Q52 60 60 46Z" opacity=".55"/>' +
      '<path transform="rotate(-30 60 74)" d="M60 40 Q71 57 60 74 Q49 57 60 40Z" opacity=".8"/>' +
      '<path transform="rotate(30 60 74)" d="M60 40 Q71 57 60 74 Q49 57 60 40Z" opacity=".8"/>' +
      '<path d="M60 32 Q72 52 60 74 Q48 52 60 32Z"/>' +
    '</g>' +
    '<path d="M60 40 L60 68" stroke="' + PAPER + '" stroke-width=".8" opacity=".5"/>' +
    '<path d="M60 74 L60 92" stroke="' + INK + '" stroke-width="1.8"/>' +
    '<path d="M34 80 Q47 86 60 80 Q73 86 86 80" fill="none" stroke="' + INK + '" stroke-width="1.5"/>' +
    '<path d="M42 89 Q51 92 60 89 M64 91 Q72 93 80 89" fill="none" stroke="' + QING + '" stroke-width="1.2"/>',
    [60, 58, 30]);

  // 宠: 帘下一盏灯 (藕荷)
  E.decree_chong = frameDecree('decree_chong', OU,
    '<circle cx="60" cy="62" r="20" fill="url(#decree_chong-glow)"/>' +
    '<path d="M26 30 Q60 38 94 30 L94 38 Q60 46 26 38Z" fill="' + OU + '"/>' +
    '<path d="M30 30 Q60 37 90 30" fill="none" stroke="' + GOLD + '" stroke-width=".8"/>' +
    '<path d="M27 38 Q36 62 26 90 L40 92 Q42 62 46 41Z" fill="' + OU + '" opacity=".88"/>' +
    '<path d="M93 38 Q84 62 94 90 L80 92 Q78 62 74 41Z" fill="' + OU + '" opacity=".88"/>' +
    '<path d="M33 46 Q36 66 32 86 M87 46 Q84 66 88 86" fill="none" stroke="' + INK + '" stroke-width=".8" opacity=".35"/>' +
    '<path d="M60 52 Q66 60 60 67 Q54 60 60 52Z" fill="' + ZHE + '"/>' +
    '<path d="M60 58 Q62.5 62 60 66 Q57.5 62 60 58Z" fill="' + CIN + '"/>' +
    '<path d="M48 67 Q60 75 72 67Z" fill="' + INK + '"/>' +
    '<rect x="58.2" y="70" width="3.6" height="15" fill="' + INK + '"/>' +
    '<ellipse cx="60" cy="87" rx="9" ry="3" fill="' + INK + '"/>',
    [60, 62, 26]);

  // 罚: 戒尺与断簪 (朱砂)
  (function () {
    var ins = '';
    for (var i = 0; i < 5; i++) ins += '<line x1="' + (40 + i * 9) + '" y1="49" x2="' + (44 + i * 9) + '" y2="49" stroke="' + PAPER + '" stroke-width="1.2" opacity=".45"/>';
    E.decree_fa = frameDecree('decree_fa', CIN,
      '<g transform="rotate(-30 60 48)">' +
        '<rect x="27" y="42" width="66" height="12" rx="2" fill="' + INK + '"/>' + ins +
        '<line x1="27" y1="45.5" x2="93" y2="45.5" stroke="' + ZHE + '" stroke-width=".8" opacity=".7"/>' +
      '</g>' +
      // 断簪: flower head + two snapped pieces
      '<g fill="' + CIN + '">' +
        '<circle cx="34" cy="76" r="4"/><circle cx="40" cy="79.5" r="4"/><circle cx="38.5" cy="86" r="4"/><circle cx="31.5" cy="86" r="4"/><circle cx="29.5" cy="80" r="4"/>' +
      '</g>' +
      '<circle cx="34.7" cy="81.6" r="2.2" fill="' + PAPER + '"/>' +
      '<path d="M41 81 L60 79 L62 81.2 L59.6 82.4 L61 84 L41.5 85Z" fill="' + ZHE + '" stroke="' + INK + '" stroke-width=".6"/>' +
      '<path d="M66 75.6 L68.6 77.8 L66.8 79 L90 80 Q94 79.4 90 77.2Z" fill="' + ZHE + '" stroke="' + INK + '" stroke-width=".6"/>' +
      '<path d="M63 77 l1.2 -1.6 M63.6 81.5 l1.6 .8" stroke="' + INK + '" stroke-width="1" stroke-linecap="round"/>',
      [60, 64, 32]);
  })();

  // 遣: 月下孤舟 (墨/赭)
  E.decree_qian = frameDecree('decree_qian', ZHE,
    '<circle cx="78" cy="36" r="10" fill="#f6f0e3" stroke="' + GOLD + '" stroke-width=".9"/>' +
    '<path d="M22 64 Q34 50 44 58 Q52 46 64 60 Q72 54 80 60 L98 64Z" fill="' + INK + '" opacity=".22"/>' +
    '<path d="M54 76 Q57 62 66 58 Q64 66 69 75Z" fill="' + INK + '"/>' +
    '<path d="M34 74 Q60 82 88 72 Q82 82 60 83 Q42 82 34 74Z" fill="' + INK + '"/>' +
    '<line x1="82" y1="50" x2="74" y2="80" stroke="' + INK + '" stroke-width="1.3"/>' +
    '<path d="M30 88 Q38 86 46 88 M56 91 Q66 89 76 91 M70 86 Q76 85 82 86 M80 80 l6 0" fill="none" stroke="' + ZHE + '" stroke-width="1.4" stroke-linecap="round"/>' +
    '<path d="M74 88 l8 0 M76 92 l5 0" stroke="#d9cdb1" stroke-width="1.4" stroke-linecap="round"/>',
    [78, 36, 22]);

  /* ---------- 印 ---------- */
  // 白文方印「懿旨」，右起：右列懿，左列旨
  E.seal = svg('<defs>' +
      '<filter id="seal-rough" x="-5%" y="-5%" width="110%" height="110%">' +
      '<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.6"/></filter></defs>' +
    '<g filter="url(#seal-rough)">' +
      '<rect x="16" y="16" width="88" height="88" rx="5" fill="' + CIN + '"/>' +
      '<g fill="none" stroke="#f1e7d4" stroke-width="4" stroke-linecap="square" stroke-linejoin="miter">' +
        // 旨 (left column x 24..56)
        '<path d="M32 26 L32 46 Q32 51 37 51 L54 51"/>' +
        '<path d="M51 26 Q44 36 32 39"/>' +
        '<path d="M27 58 H53 V95 H27 Z"/>' +
        '<path d="M27 76.5 H53"/>' +
        // 懿 left part 壹 (x 63..77)
        '<path d="M63 26 H77 M70 26 V35 M62 35 H78"/>' +
        '<path d="M62 46 V41 H78 V46"/>' +
        '<path d="M65 51 H75 V61 H65 Z"/>' +
        '<path d="M62 67.5 H78 M66 73 L68 80 M74 73 L72 80 M62 86 H78 M70 67.5 V95 M62 95 H78"/>' +
        // 次 (x 82..97, top)
        '<path d="M82 29 L85 33 M82 44 L85 40"/>' +
        '<path d="M91 25 L88 33 M88 31 H97 L94 37 M92 35 Q91 47 85 55 M92 44 Q94 50 98 54"/>' +
        // 心 (bottom)
        '<path d="M83 67 Q81 85 87 94 Q93 96 97 91 M90 62 Q88 76 91 84 M96 66 L94 76"/>' +
      '</g>' +
    '</g>');

  window.DATA.emblems = E;
})();
