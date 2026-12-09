// 漢検4級アプリ — 指とApple Pencilに対応する手書きキャンバス
export function createHandwriteCanvas(canvas, options = {}) {
  const context = canvas.getContext('2d');
  const strokes = [];
  let currentStroke = null;
  let activePointerId = null;
  let answer = '';
  let cssWidth = 0;
  let cssHeight = 0;
  const lineWidth = Number(options.lineWidth) || 6;

  function configureContext() {
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = options.color || '#172126';
    context.lineWidth = lineWidth;
  }

  function drawGuide() {
    context.save();
    context.strokeStyle = 'rgba(79, 100, 106, 0.25)';
    context.lineWidth = 1;
    context.setLineDash([7, 7]);
    context.beginPath();
    context.moveTo(cssWidth / 2, 8);
    context.lineTo(cssWidth / 2, cssHeight - 8);
    context.moveTo(8, cssHeight / 2);
    context.lineTo(cssWidth - 8, cssHeight / 2);
    context.stroke();
    context.restore();
  }

  function drawAnswer() {
    if (!answer) return;
    const characters = Array.from(answer);
    const heightSize = Math.min(cssWidth, cssHeight) * 0.72;
    const widthSize = cssWidth / Math.max(1, characters.length * 0.92);
    const size = Math.floor(Math.min(heightSize, widthSize));
    context.save();
    context.fillStyle = 'rgba(80, 90, 92, 0.16)';
    context.font = `700 ${size}px "Yu Mincho", "Hiragino Mincho ProN", serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(answer, cssWidth / 2, cssHeight / 2 + size * 0.04);
    context.restore();
  }

  function drawStroke(stroke) {
    if (!stroke.length) return;
    context.beginPath();
    context.moveTo(stroke[0].x, stroke[0].y);
    if (stroke.length === 1) {
      context.lineTo(stroke[0].x + 0.1, stroke[0].y + 0.1);
    } else {
      stroke.slice(1).forEach((point) => context.lineTo(point.x, point.y));
    }
    context.stroke();
  }

  function redraw() {
    context.clearRect(0, 0, cssWidth, cssHeight);
    drawGuide();
    drawAnswer();
    configureContext();
    strokes.forEach(drawStroke);
    if (currentStroke) drawStroke(currentStroke);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const nextWidth = Math.max(1, bounds.width);
    const nextHeight = Math.max(1, bounds.height);
    const scaleX = cssWidth ? nextWidth / cssWidth : 1;
    const scaleY = cssHeight ? nextHeight / cssHeight : 1;
    const pending = currentStroke ? [...strokes, currentStroke] : strokes;
    pending.forEach((stroke) => stroke.forEach((point) => {
      point.x *= scaleX;
      point.y *= scaleY;
    }));
    cssWidth = nextWidth;
    cssHeight = nextHeight;
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssWidth * ratio);
    canvas.height = Math.round(cssHeight * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    configureContext();
    redraw();
  }

  function eventPoint(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  // 1本の指・ペンを追跡し、別の指やパームタッチで途中の線を上書きしない。
  function beginStroke(event) {
    if (activePointerId !== null || event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
    event.preventDefault();
    activePointerId = event.pointerId;
    currentStroke = [eventPoint(event)];
    try { canvas.setPointerCapture(event.pointerId); } catch (_error) { /* キャプチャ未対応でも描画を試みる */ }
    redraw();
  }

  function continueStroke(event) {
    if (!currentStroke || event.pointerId !== activePointerId) return;
    event.preventDefault();
    const coalesced = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [];
    (coalesced.length ? coalesced : [event]).forEach((item) => currentStroke.push(eventPoint(item)));
    redraw();
  }

  function finishStroke(event, keep) {
    if (!currentStroke || event.pointerId !== activePointerId) return;
    event.preventDefault();
    if (keep) {
      currentStroke.push(eventPoint(event));
      strokes.push(currentStroke);
    }
    currentStroke = null;
    activePointerId = null;
    redraw();
  }
  function endStroke(event) { finishStroke(event, true); }
  function cancelStroke(event) { finishStroke(event, false); }
  function abandonStroke() {
    const id = activePointerId;
    currentStroke = null;
    activePointerId = null;
    if (id !== null && canvas.hasPointerCapture?.(id)) {
      try { canvas.releasePointerCapture(id); } catch (_error) { /* 既に解放された場合 */ }
    }
  }

  canvas.addEventListener('pointerdown', beginStroke);
  canvas.addEventListener('pointermove', continueStroke);
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', cancelStroke);
  canvas.addEventListener('lostpointercapture', cancelStroke);
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(canvas);
  else window.addEventListener('resize', resize);
  resize();

  return {
    undo() {
      strokes.pop();
      redraw();
    },
    clear() {
      strokes.length = 0;
      abandonStroke();
      answer = '';
      redraw();
    },
    showAnswer(char) {
      answer = String(char || '');
      redraw();
    },
    hasInk() {
      return strokes.length > 0;
    },
    destroy() {
      canvas.removeEventListener('pointerdown', beginStroke);
      canvas.removeEventListener('pointermove', continueStroke);
      canvas.removeEventListener('pointerup', endStroke);
      canvas.removeEventListener('pointercancel', cancelStroke);
      canvas.removeEventListener('lostpointercapture', cancelStroke);
      abandonStroke();
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener('resize', resize);
    }
  };
}
