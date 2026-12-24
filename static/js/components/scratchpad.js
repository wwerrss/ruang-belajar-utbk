import { esc } from '../learning/engine.js';

const padDrawings = new Map();
const padNotes = new Map();
let currentColor = '#184239';
let isErasing = false;

export function getScratchpadMarkup(qid, isOpen) {
  if (!isOpen) return '';
  const noteVal = padNotes.get(qid) || '';
  return `
    <section class="scratchpad-panel card-muted stack" data-scratchpad-qid="${esc(qid)}" aria-label="Papan coret-coretan digital">
      <div class="row-between">
        <strong class="small">&#9998; Papan Coret-Coretan Digital</strong>
        <div class="row" style="gap:6px;">
          <button type="button" class="chip chip-sm ${!isErasing && currentColor === '#184239' ? 'is-active' : ''}" data-action="pad-color" data-color="#184239" title="Tinta Hijau Gelap">Tinta</button>
          <button type="button" class="chip chip-sm ${!isErasing && currentColor === '#dc2626' ? 'is-active' : ''}" data-action="pad-color" data-color="#dc2626" title="Tinta Merah">Merah</button>
          <button type="button" class="chip chip-sm ${!isErasing && currentColor === '#2563eb' ? 'is-active' : ''}" data-action="pad-color" data-color="#2563eb" title="Tinta Biru">Biru</button>
          <button type="button" class="chip chip-sm ${isErasing ? 'is-active' : ''}" data-action="pad-eraser" title="Penghapus">Hapus Garis</button>
          <button type="button" class="btn btn-sm" data-action="pad-clear" data-qid="${esc(qid)}">Bersihkan</button>
        </div>
      </div>
      <div class="scratchpad-grid">
        <div class="scratchpad-canvas-wrap">
          <canvas id="scratchpad-canvas" width="600" height="230" data-qid="${esc(qid)}" aria-label="Kanvas coretan tangan"></canvas>
        </div>
        <div class="field" style="margin:0;">
          <label for="scratchpad-note-${esc(qid)}" class="small">Catatan / Rumus Hitung Cepat</label>
          <textarea id="scratchpad-note-${esc(qid)}" class="textarea scratchpad-textarea" data-action="pad-note" data-qid="${esc(qid)}" placeholder="Contoh: 2x + 3y = 19 ... atau urutan A > B > C">${esc(noteVal)}</textarea>
        </div>
      </div>
    </section>
  `;
}

export function setScratchpadColor(color) {
  currentColor = color || '#184239';
  isErasing = false;
}

export function setScratchpadEraser(active) {
  isErasing = Boolean(active);
}

export function clearScratchpad(qid) {
  padDrawings.delete(qid);
  padNotes.delete(qid);
}

export function setScratchpadNote(qid, text) {
  padNotes.set(qid, text);
}

export function mountScratchpadCanvas() {
  const canvas = document.getElementById('scratchpad-canvas');
  if (!canvas) return;
  const qid = canvas.dataset.qid;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Adjust stroke color for dark mode readability
  const isDark = document.documentElement.dataset.theme === 'dark';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Restore saved drawing for this question
  const saved = padDrawings.get(qid);
  if (saved) {
    const img = new Image();
    img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.src = saved;
  }

  let drawing = false;
  let lastX = 0;
  let lastY = 0;

  const getCoords = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (ev.clientX - rect.left) * scaleX,
      y: (ev.clientY - rect.top) * scaleY
    };
  };

  canvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    canvas.setPointerCapture(ev.pointerId);
    drawing = true;
    const pt = getCoords(ev);
    lastX = pt.x;
    lastY = pt.y;
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!drawing) return;
    ev.preventDefault();
    const pt = getCoords(ev);
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(pt.x, pt.y);
    if (isErasing) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = 18;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = isDark && currentColor === '#184239' ? '#d9ef9f' : currentColor;
      ctx.lineWidth = 2.6;
    }
    ctx.stroke();
    lastX = pt.x;
    lastY = pt.y;
  });

  const stopDraw = () => {
    if (!drawing) return;
    drawing = false;
    ctx.globalCompositeOperation = 'source-over';
    try {
      padDrawings.set(qid, canvas.toDataURL('image/png'));
    } catch { /* ignore */ }
  };

  canvas.addEventListener('pointerup', stopDraw);
  canvas.addEventListener('pointercancel', stopDraw);
}
