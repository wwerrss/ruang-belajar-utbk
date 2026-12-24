import { esc, QUESTION_TYPE_LABELS } from '../learning/engine.js';
import { renderRichText } from './math-render.js';
import { getScratchpadMarkup } from './scratchpad.js';

/**
 * Merender stimulus soal secara seragam (teks dengan math renderer, tabel, dan diagram SVG)
 * lengkap dengan penyorot kata kunci (passage highlighter) yang aman.
 */
export function renderStimulusBox(q, { highlights = [], highlightMode = false, small = false } = {}) {
  const stim = q?.stimulus;
  if (!stim || (!stim.content && !stim.table && !stim.svg && !stim.image && !(Array.isArray(stim.images) && stim.images.length))) return '';

  let contentHtml = stim.content ? renderRichText(stim.content) : '';
  if (contentHtml && Array.isArray(highlights) && highlights.length > 0) {
    for (const phrase of highlights) {
      if (!phrase || phrase.length < 3) continue;
      const safePhrase = esc(phrase);
      if (contentHtml.includes(safePhrase)) {
        contentHtml = contentHtml.replaceAll(safePhrase, `<mark class="passage-mark">${safePhrase}</mark>`);
      }
    }
  }

  const imageList = [
    ...(stim.image ? [{ src: stim.image, alt: stim.image_alt || 'Gambar atau grafik pendukung soal' }] : []),
    ...(Array.isArray(stim.images) ? stim.images.map((im) => typeof im === 'string' ? { src: im, alt: 'Gambar pendukung soal' } : im) : [])
  ];

  return `
    <div class="stimulus-box ${small ? 'small' : ''}" data-stimulus-qid="${esc(q.id)}">
      ${contentHtml ? `<div class="stimulus-text">${contentHtml}</div>` : ''}
      ${imageList.map((im) => `
        <div class="stimulus-media">
          <img src="./${esc(String(im.src || '').replace(/^\.\//, ''))}" alt="${esc(im.alt || 'Gambar pendukung soal')}" class="stimulus-img" loading="lazy">
        </div>
      `).join('')}
      ${stim.table ? `
        <div style="overflow-x:auto;margin-top:10px;">
          <table class="data-table small">
            <thead>
              <tr>${(stim.table.headers || []).map((h) => `<th>${renderRichText(h)}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${(stim.table.rows || []).map((row) => `<tr>${row.map((cell) => `<td>${renderRichText(cell)}</td>`).join('')}</tr>`).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}
      ${stim.svg ? `<div class="stimulus-svg">${stim.svg}</div>` : ''}
      ${highlightMode ? `
        <div class="row" style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border);">
          <button type="button" class="btn btn-sm" data-action="highlight-selection" data-qid="${esc(q.id)}">&#128397; Sorot Teks</button>
          ${highlights.length > 0 ? `<button type="button" class="btn btn-sm" data-action="highlight-clear" data-qid="${esc(q.id)}">Hapus Sorotan (${highlights.length})</button>` : ''}
        </div>
      ` : ''}
    </div>
  `;
}

/**
 * Merender kontrol input jawaban untuk ke-4 format resmi UTBK-SNBT:
 * single_choice, complex_table, multi_select, dan short_answer.
 */
export function renderQuestionInput(q, {
  userAnswer = null,
  checked = false,
  mode = 'practice', // 'practice' | 'diagnostic' | 'tryout'
  attemptId = '',
  crossedOptions = []
}) {
  const qType = q.type || 'single_choice';
  const selectAction = mode === 'diagnostic' ? 'diag-select' : mode === 'tryout' ? 'tryout-select' : 'select-option';
  const attemptAttr = attemptId ? `data-attempt-id="${esc(attemptId)}"` : '';
  const crossedSet = new Set(crossedOptions || []);

  if (qType === 'single_choice') {
    return `
      <div class="option-list" role="radiogroup" aria-label="Pilihan jawaban">
        ${(q.options || []).map((opt) => {
          let cls = 'option-btn';
          let statusIcon = '';
          const isCrossed = !checked && crossedSet.has(opt.id);
          if (isCrossed) cls += ' is-crossed';
          if (checked) {
            if (opt.id === q.answer_key) {
              cls += ' is-correct';
              statusIcon = ' (✓ Kunci)';
            } else if (opt.id === userAnswer) {
              cls += ' is-wrong';
              statusIcon = ' (✕ Pilihanmu)';
            }
          } else if (userAnswer === opt.id) {
            cls += ' is-selected';
          }
          return `
            <div class="option-row">
              <button type="button" class="${cls}" data-action="${selectAction}" ${attemptAttr} data-qid="${esc(q.id)}" data-option="${esc(opt.id)}" ${checked ? 'disabled' : ''}>
                <span class="option-key">${esc(opt.id)}</span>
                <span class="option-label">${renderRichText(opt.text)}<strong>${statusIcon}</strong></span>
              </button>
              ${!checked ? `
                <button type="button" class="strike-btn ${isCrossed ? 'is-active' : ''}" data-action="toggle-strike" data-qid="${esc(q.id)}" data-option="${esc(opt.id)}" title="Coret / eliminasi opsi ${esc(opt.id)}" aria-label="Coret opsi ${esc(opt.id)}">
                  ${isCrossed ? 'Batal' : '✕'}
                </button>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  if (qType === 'multi_select') {
    const selectedArr = Array.isArray(userAnswer) ? userAnswer : [];
    const expectedArr = Array.isArray(q.answer_key) ? q.answer_key : [];
    return `
      <div class="stack" style="gap:8px;">
        <span class="small muted">Pilih semua jawaban yang benar (bisa lebih dari satu):</span>
        <div class="option-list" role="group" aria-label="Pilihan ganda kompleks">
          ${(q.options || []).map((opt) => {
            const isSel = selectedArr.includes(opt.id);
            const isKey = expectedArr.includes(opt.id);
            let cls = 'option-btn';
            let statusIcon = '';
            if (checked) {
              if (isKey && isSel) {
                cls += ' is-correct';
                statusIcon = ' (✓ Tepat)';
              } else if (isKey && !isSel) {
                cls += ' is-correct';
                statusIcon = ' (✓ Seharusnya dipilih)';
              } else if (!isKey && isSel) {
                cls += ' is-wrong';
                statusIcon = ' (✕ Salah pilih)';
              }
            } else if (isSel) {
              cls += ' is-selected';
            }
            return `
              <button type="button" class="${cls}" data-action="${selectAction}" ${attemptAttr} data-qtype="multi_select" data-qid="${esc(q.id)}" data-option="${esc(opt.id)}" ${checked ? 'disabled' : ''} aria-pressed="${isSel}">
                <span class="option-key">${isSel ? '☑' : '☐'}</span>
                <span class="option-label"><strong>${esc(opt.id)}.</strong> ${renderRichText(opt.text)}<strong>${statusIcon}</strong></span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (qType === 'complex_table') {
    const ansObj = userAnswer && typeof userAnswer === 'object' ? userAnswer : {};
    const cols = q.columns || ['Benar', 'Salah'];
    const stmts = q.statements || [];
    return `
      <div style="overflow-x:auto;">
        <table class="complex-table" role="table" aria-label="Tabel pernyataan kompleks">
          <thead>
            <tr>
              <th>Pernyataan</th>
              ${cols.map((c) => `<th style="text-align:center;">${esc(c)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${stmts.map((st, sIdx) => {
              const chosen = ansObj[st.id] || '';
              const expected = q.answer_key?.[st.id];
              const rowOk = checked && chosen === expected;
              const rowCls = checked ? (rowOk ? 'is-row-correct' : 'is-row-wrong') : '';
              return `
                <tr class="${rowCls}">
                  <td>
                    <span class="badge" style="margin-right:6px;">${sIdx + 1}</span>
                    ${renderRichText(st.text)}
                    ${checked ? `<div class="small" style="margin-top:4px;"><strong>Kunci: ${esc(expected)}</strong></div>` : ''}
                  </td>
                  ${cols.map((c) => {
                    const isPicked = chosen === c;
                    return `
                      <td style="text-align:center;">
                        <button type="button" class="table-choice-btn ${isPicked ? 'is-selected' : ''}" data-action="${selectAction}" ${attemptAttr} data-qtype="complex_table" data-qid="${esc(q.id)}" data-stmt="${esc(st.id)}" data-option="${esc(c)}" ${checked ? 'disabled' : ''} aria-pressed="${isPicked}">
                          ${isPicked ? '● ' : '○ '}${esc(c)}
                        </button>
                      </td>
                    `;
                  }).join('')}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  if (qType === 'short_answer') {
    const val = userAnswer ?? '';
    return `
      <div class="card-muted stack" style="gap:8px;">
        <label for="short-input-${esc(q.id)}" class="small"><strong>Jawaban Singkat</strong></label>
        <input id="short-input-${esc(q.id)}" type="text" class="input short-answer-input" data-action="short-answer-input" data-mode="${esc(mode)}" ${attemptAttr} data-qid="${esc(q.id)}" value="${esc(val)}" placeholder="${esc(q.input_placeholder || 'Ketik jawaban...')}" ${checked ? 'disabled' : ''} autocomplete="off">
      </div>
    `;
  }

  return '';
}

export function getQuestionFormatBadge(q) {
  if (q?.sub_type === 'kecukupan_data') return 'Kecukupan Data';
  if (q?.sub_type === 'perbandingan_pq' || q?.sub_type === 'perbandingan_kuantitas') return 'Perbandingan P vs Q';
  if (q?.sub_type === 'paired_passage') return 'Paired Passages';
  return QUESTION_TYPE_LABELS[q?.type || 'single_choice'] || 'Pilihan Ganda';
}

export function renderExplanationFeedback(q) {
  const exp = q?.explanation || {};
  const qType = q?.type || 'single_choice';
  const fbEntries = qType === 'complex_table'
    ? Object.entries(exp.statement_feedback || exp.option_feedback || {})
    : Object.entries(exp.option_feedback || {});

  return `
    <p style="margin:0;"><strong>Konsep Inti:</strong> ${renderRichText(exp.concept || '')}</p>
    <div>
      <strong>Langkah Penyelesaian:</strong>
      <ol style="margin:6px 0 0;padding-left:20px;">
        ${(exp.steps || []).map((step) => `<li>${renderRichText(step)}</li>`).join('')}
      </ol>
    </div>
    ${fbEntries.length > 0 ? `
      <div>
        <strong>${qType === 'complex_table' ? 'Analisis Tiap Pernyataan:' : 'Analisis Tiap Opsi:'}</strong>
        <ul class="small" style="margin:6px 0 0;padding-left:18px;">
          ${fbEntries.map(([k, v]) => `<li><strong>${esc(k)}:</strong> ${renderRichText(v)}</li>`).join('')}
        </ul>
      </div>
    ` : ''}
  `;
}

export function renderScratchpadToolbar(qid, isPadOpen) {
  return `
    <button type="button" class="btn btn-sm ${isPadOpen ? 'btn-accent' : ''}" data-action="toggle-scratchpad" data-qid="${esc(qid)}" title="Buka papan coret-coretan hitung (Tombol S)">
      &#9998; ${isPadOpen ? 'Tutup Coretan' : 'Papan Coretan'}
    </button>
  `;
}

export { getScratchpadMarkup };
