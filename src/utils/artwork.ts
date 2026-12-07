export function makeCoverDataUrl(
  title: string,
  subtitle: string,
  bgColor: string,
  accentColor: string,
  isSquare = false
): string {
  const w = isSquare ? 300 : 260;
  const h = isSquare ? 300 : 390;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.fillStyle = accentColor;
  ctx.fillRect(28, 34, 34, 3);

  ctx.fillStyle = '#e6eaf0';
  ctx.font = '600 20px Georgia, serif';
  const words = String(title || 'Untitled').split(/\s+/);
  let line = '';
  let y = 78;

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > w - 58) {
      if (line) ctx.fillText(line, 28, y);
      line = word;
      y += 26;
      if (y > h - 88) break;
    } else {
      line = test;
    }
  }
  if (line && y <= h - 68) {
    ctx.fillText(line, 28, y);
  }

  ctx.fillStyle = '#9aa5b8';
  ctx.font = '500 13px sans-serif';
  ctx.fillText(String(subtitle || '').slice(0, 32), 28, h - 34);

  return canvas.toDataURL('image/png');
}
