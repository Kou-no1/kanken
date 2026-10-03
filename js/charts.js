// 漢検まなび帖 — 記録画面用の依存なしCanvasグラフ
function setupCanvas(canvas, height) {
  const width = Math.max(280, canvas.getBoundingClientRect().width || 600);
  const ratio = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.height = `${height}px`;
  const context = canvas.getContext('2d');
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { context, width, height };
}

function chartColors(canvas) {
  const styles = getComputedStyle(canvas);
  return {
    ink: styles.getPropertyValue('--ink').trim() || '#24323a',
    muted: styles.getPropertyValue('--muted').trim() || '#68777e',
    line: styles.getPropertyValue('--line').trim() || '#d8d6cb',
    indigo: styles.getPropertyValue('--indigo-800').trim() || '#1e557a',
    green: styles.getPropertyValue('--green').trim() || '#3e775f',
    vermillion: styles.getPropertyValue('--vermillion').trim() || '#b84a3d'
  };
}

function scoreTicks(maxScore, passScore) {
  const quarters = [0, .25, .5, .75, 1].map((ratio) => Math.round(maxScore * ratio));
  return [...new Set([...quarters, passScore])].filter((value) => value >= 0 && value <= maxScore).sort((a, b) => a - b);
}

export function drawScoreLine(canvas, scores, options = {}) {
  const { context, width, height } = setupCanvas(canvas, 260);
  const colors = chartColors(canvas);
  const formalScores = (Array.isArray(scores) ? scores : []).filter((score) => score?.complete !== false);
  const maxScore = Math.max(1, Number(options.maxScore) || 200);
  const passScore = Math.min(maxScore, Math.max(0, Number(options.passScore) || Math.round(maxScore * .7)));
  const padding = { top: 24, right: 24, bottom: 44, left: 42 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;
  context.clearRect(0, 0, width, height);
  context.font = '12px system-ui, sans-serif';
  context.textAlign = 'right';
  context.textBaseline = 'middle';

  scoreTicks(maxScore, passScore).forEach((value) => {
    const y = padding.top + graphHeight * (1 - value / maxScore);
    context.beginPath();
    context.strokeStyle = value === passScore ? colors.vermillion : colors.line;
    context.lineWidth = value === passScore ? 2 : 1;
    context.setLineDash(value === passScore ? [6, 5] : []);
    context.moveTo(padding.left, y);
    context.lineTo(width - padding.right, y);
    context.stroke();
    context.fillStyle = value === passScore ? colors.vermillion : colors.muted;
    context.fillText(String(value), padding.left - 8, y);
  });
  context.setLineDash([]);

  if (!formalScores.length) {
    context.fillStyle = colors.muted;
    context.textAlign = 'center';
    context.font = '14px system-ui, sans-serif';
    context.fillText('模擬検定を受けると推移が表示されます', width / 2, height / 2);
    return;
  }

  const points = formalScores.map((score, index) => ({
    x: formalScores.length === 1 ? padding.left + graphWidth / 2 : padding.left + graphWidth * index / (formalScores.length - 1),
    y: padding.top + graphHeight * (1 - Math.min(maxScore, Math.max(0, Number(score.total) || 0)) / maxScore),
    value: Number(score.total) || 0,
    label: score.date ? score.date.slice(5).replace('-', '/') : String(index + 1)
  }));
  context.beginPath();
  context.strokeStyle = colors.indigo;
  context.lineWidth = 4;
  points.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y));
  context.stroke();
  points.forEach((point) => {
    context.beginPath();
    context.fillStyle = colors.green;
    context.arc(point.x, point.y, 6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = colors.ink;
    context.textAlign = 'center';
    context.fillText(String(point.value), point.x, point.y - 15);
    context.fillStyle = colors.muted;
    context.fillText(point.label, point.x, height - 18);
  });
}

export function drawRadar(canvas, fields, values) {
  const { context, width, height } = setupCanvas(canvas, 330);
  const colors = chartColors(canvas);
  const centerX = width / 2;
  const centerY = height / 2 + 3;
  const radius = Math.min(width * 0.32, height * 0.34);
  const count = fields.length;
  const pointAt = (index, scale) => {
    const angle = -Math.PI / 2 + (Math.PI * 2 * index / count);
    return { x: centerX + Math.cos(angle) * radius * scale, y: centerY + Math.sin(angle) * radius * scale };
  };
  context.clearRect(0, 0, width, height);

  [0.25, 0.5, 0.75, 1].forEach((scale) => {
    context.beginPath();
    fields.forEach((_field, index) => {
      const point = pointAt(index, scale);
      if (index) context.lineTo(point.x, point.y); else context.moveTo(point.x, point.y);
    });
    context.closePath();
    context.strokeStyle = colors.line;
    context.lineWidth = 1;
    context.stroke();
  });

  fields.forEach((field, index) => {
    const outer = pointAt(index, 1);
    const label = pointAt(index, 1.2);
    context.beginPath();
    context.strokeStyle = colors.line;
    context.moveTo(centerX, centerY);
    context.lineTo(outer.x, outer.y);
    context.stroke();
    context.fillStyle = colors.muted;
    context.font = '11px system-ui, sans-serif';
    context.textAlign = label.x < centerX - 8 ? 'right' : label.x > centerX + 8 ? 'left' : 'center';
    context.textBaseline = label.y < centerY ? 'bottom' : 'top';
    context.fillText(field, label.x, label.y);
  });

  context.beginPath();
  values.forEach((value, index) => {
    const point = pointAt(index, Math.min(1, Math.max(0, Number(value) || 0)));
    if (index) context.lineTo(point.x, point.y); else context.moveTo(point.x, point.y);
  });
  context.closePath();
  context.fillStyle = 'rgba(30, 85, 122, 0.24)';
  context.strokeStyle = colors.indigo;
  context.lineWidth = 3;
  context.fill();
  context.stroke();
}

export function observeChart(canvas, draw) {
  let frame = 0;
  const redraw = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(redraw) : null;
  if (observer) observer.observe(canvas);
  else window.addEventListener('resize', redraw);
  redraw();
  return () => {
    cancelAnimationFrame(frame);
    if (observer) observer.disconnect();
    else window.removeEventListener('resize', redraw);
  };
}
