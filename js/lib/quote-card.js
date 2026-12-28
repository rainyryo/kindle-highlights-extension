/** Local canvas quote card; no network fonts or images. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HighlightZenQuoteCard = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const serif = '"Shippori Mincho", "Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", serif';
  const forbiddenStart = /^[、。，．！？）」』】〉》ぁぃぅぇぉゃゅょっー]/;
  const forbiddenEnd = /[（「『【〈《]$/;
  function wrap(ctx, text, width) {
    const lines = [];
    for (const paragraph of String(text || '').split(/\r?\n/)) {
      let line = '';
      for (const char of Array.from(paragraph)) {
        if (line && ctx.measureText(line + char).width > width && !forbiddenStart.test(char)) {
          if (forbiddenEnd.test(line)) {
            const tail = line.slice(-1);
            lines.push(line.slice(0, -1));
            line = tail + char;
          } else { lines.push(line); line = char; }
        } else line += char;
      }
      lines.push(line);
    }
    return lines;
  }
  function render(highlight, theme = 'light') {
    const text = String(highlight.text || '').trim();
    const dark = theme === 'dark';
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    let width = 1200;
    let height = 675;
    let fontSize = 42;
    let lines = [];
    for (; fontSize >= 26; fontSize -= 2) {
      ctx.font = `${fontSize}px ${serif}`;
      lines = wrap(ctx, text, width - 200);
      if (lines.length * fontSize * 1.6 <= 390) break;
    }
    fontSize = Math.max(26, fontSize);
    if (lines.length * fontSize * 1.6 > 390) {
      width = 1080; height = 1350; fontSize = 34;
      for (; fontSize >= 22; fontSize -= 2) {
        ctx.font = `${fontSize}px ${serif}`;
        lines = wrap(ctx, text, width - 180);
        if (lines.length * fontSize * 1.6 <= 1010) break;
      }
    }
    fontSize = Math.max(22, fontSize);
    canvas.width = width * 2;
    canvas.height = height * 2;
    ctx.scale(2, 2);
    ctx.fillStyle = dark ? '#141413' : '#F7F5F0';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = dark ? '#ECEAE4' : '#1E1D1B';
    ctx.textBaseline = 'top';
    ctx.font = `${fontSize}px ${serif}`;
    const lineHeight = fontSize * 1.6;
    const maxLines = Math.floor((height - 275) / lineHeight);
    if (lines.length > maxLines) lines = [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1].slice(0, -1)}…`];
    const startY = Math.max(90, (height - 120 - lines.length * lineHeight) / 2);
    lines.forEach((line, i) => ctx.fillText(line, 90, startY + i * lineHeight, width - 180));
    const ruleY = height - 115;
    ctx.strokeStyle = dark ? '#68655f' : '#b9b5ac';
    ctx.beginPath(); ctx.moveTo(90, ruleY); ctx.lineTo(width - 90, ruleY); ctx.stroke();
    ctx.font = `24px ${serif}`;
    ctx.fillText(String(highlight.book || ''), 90, ruleY + 18, width - 310);
    ctx.font = '19px sans-serif';
    ctx.fillStyle = dark ? '#B9B6AF' : '#59564F';
    if (highlight.author) ctx.fillText(String(highlight.author), 90, ruleY + 52, width - 310);
    ctx.textAlign = 'right';
    ctx.fillText('Highlight Zen', width - 90, height - 38);
    return canvas;
  }
  function download(highlight, theme) {
    const canvas = render(highlight, theme);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `highlight-zen-${Date.now()}.png`;
    link.click();
  }
  return { wrap, render, download };
});
