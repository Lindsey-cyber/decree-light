/* 结局卡 -> PNG（纯 Canvas 绘制，不依赖第三方库） */
(function () {
  'use strict';
  const FONT = '"LXGW WenKai Screen", "Noto Serif SC", serif';
  function wrap(ctx, text, x, y, maxW, lh, maxLines) {
    const chars = Array.from(String(text || ''));
    let line = ''; let lines = 0;
    for (let i = 0; i < chars.length; i++) {
      const t = line + chars[i];
      if (ctx.measureText(t).width > maxW && line) {
        ctx.fillText(line, x, y); y += lh; line = chars[i]; lines++;
        if (maxLines && lines >= maxLines - 1 && i < chars.length - 1) {
          const rest = chars.slice(i).join('');
          let l = rest; while (ctx.measureText(l + '……').width > maxW && l.length) l = l.slice(0, -1);
          ctx.fillText(l + (l.length < rest.length ? '……' : ''), x, y); return y + lh;
        }
      } else line = t;
    }
    if (line) { ctx.fillText(line, x, y); y += lh; }
    return y;
  }
  function svgImage(svg) {
    return new Promise((res) => {
      if (!svg) return res(null);
      const im = new Image();
      im.onload = () => res(im); im.onerror = () => res(null);
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.indexOf('xmlns') < 0 ? svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"') : svg);
    });
  }
  async function save(d) {
    const { G, en, e, text } = d;
    const W = 1080; const H = 1500;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    try { await document.fonts.load('40px "LXGW WenKai Screen"', (e.title || '') + (e.verse || '') + text); } catch (er) { /* */ }
    // 底：夜色
    ctx.fillStyle = '#15120f'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, 380, 40, W / 2, 380, 900);
    g.addColorStop(0, 'rgba(184,155,98,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 纸
    const px = 70, py = 70, pw = W - 140, ph = H - 140;
    ctx.fillStyle = '#ebe1cc'; ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(28,26,23,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(px + 22, py + 22, pw - 44, ph - 44);
    ctx.strokeStyle = 'rgba(184,155,98,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(px + 32, py + 32, pw - 64, ph - 64);
    ctx.fillStyle = '#1c1a17'; ctx.textBaseline = 'top';
    ctx.font = `28px ${FONT}`; ctx.fillStyle = 'rgba(28,26,23,0.55)';
    ctx.fillText('懿旨 · 一局七夜', px + 70, py + 70);
    ctx.textAlign = 'right'; ctx.fillText(`第 ${window.Engine.META.runs} 局`, px + pw - 70, py + 70); ctx.textAlign = 'left';
    // 标题
    ctx.fillStyle = '#1c1a17'; ctx.font = `bold 120px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(e.title || en.id, W / 2, py + 170);
    ctx.font = `40px ${FONT}`; ctx.fillStyle = '#a33a2c';
    const vs = String(e.verse || '').split(/[，,；;。]/).filter(Boolean);
    let y = py + 340;
    vs.forEach((v) => { ctx.fillText(v, W / 2, y); y += 62; });
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(28,26,23,0.25)'; ctx.fillRect(px + 140, y + 20, pw - 280, 1);
    ctx.fillStyle = '#2a2622'; ctx.font = `36px ${FONT}`;
    y = wrap(ctx, text, px + 100, y + 60, pw - 200, 60, 10);
    // 落款
    const fy = py + ph - 260;
    ctx.fillStyle = 'rgba(28,26,23,0.25)'; ctx.fillRect(px + 70, fy, pw - 140, 1);
    const who = en.who ? window.Engine.fullName(en.who) : '';
    const emb = en.who ? await svgImage((window.DATA.emblems || {})[en.who]) : null;
    if (emb) ctx.drawImage(emb, px + 80, fy + 40, 130, 130);
    ctx.fillStyle = '#1c1a17'; ctx.font = `38px ${FONT}`;
    ctx.fillText(who, px + 240, fy + 60);
    ctx.font = `30px ${FONT}`; ctx.fillStyle = 'rgba(28,26,23,0.65)';
    const st = window.Engine.STATS.map((k) => ({ trust: '信', fear: '忌', ears: '耳', silver: '银' }[k] + G.stats[k])).join('  ');
    ctx.fillText(st, px + 240, fy + 120);
    const seal = await svgImage((window.DATA.emblems || {}).seal);
    if (seal) { ctx.globalAlpha = 0.9; ctx.drawImage(seal, px + pw - 250, fy + 30, 170, 170); ctx.globalAlpha = 1; }
    // 输出
    c.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `懿旨-${e.title || en.id}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      // 手机上下载不一定生效：同时在新层里展示，长按保存
      const ov = document.createElement('div');
      ov.className = 'share-ov';
      ov.innerHTML = `<img src="${url}" alt=""><p>长按图片保存，或截图分享</p>`;
      ov.addEventListener('click', () => { ov.remove(); });
      document.body.appendChild(ov);
    }, 'image/png');
  }
  window.Share = { save };
})();
