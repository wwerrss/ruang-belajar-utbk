import { esc } from '../learning/engine.js';

const SYMBOL_MAP = [
  ['\\Rightarrow', '⇒'],
  ['\\implies', '⇒'],
  ['\\Leftrightarrow', '⇔'],
  ['\\iff', '⇔'],
  ['\\rightarrow', '→'],
  ['\\to', '→'],
  ['\\leftrightarrow', '↔'],
  ['\\leftarrow', '←'],
  ['\\parallel', '∥'],
  ['\\perp', '⊥'],
  ['\\triangle', '△'],
  ['\\angle', '∠'],
  ['\\equiv', '≡'],
  ['\\sim', '∼'],
  ['\\neg', '¬'],
  ['\\land', '∧'],
  ['\\lor', '∨'],
  ['\\times', '×'],
  ['\\div', '÷'],
  ['\\cdot', '·'],
  ['\\pm', '±'],
  ['\\leq', '≤'],
  ['\\le', '≤'],
  ['\\geq', '≥'],
  ['\\ge', '≥'],
  ['\\neq', '≠'],
  ['\\ne', '≠'],
  ['\\approx', '≈'],
  ['\\infty', '∞'],
  ['\\circ', '°'],
  ['\\degree', '°'],
  ['\\notin', '∉'],
  ['\\in', '∈'],
  ['\\subseteq', '⊆'],
  ['\\subset', '⊂'],
  ['\\cup', '∪'],
  ['\\cap', '∩'],
  ['\\emptyset', '∅'],
  ['\\forall', '∀'],
  ['\\exists', '∃'],
  ['\\pi', 'π'],
  ['\\theta', 'θ'],
  ['\\alpha', 'α'],
  ['\\beta', 'β'],
  ['\\gamma', 'γ'],
  ['\\Delta', 'Δ'],
  ['\\lambda', 'λ'],
  ['\\rho', 'ρ'],
  ['\\sigma', 'σ'],
  ['\\eta', 'η'],
  ['\\propto', '∝'],
  ['\\vdash', '⊢'],
  ['\\lfloor', '⌊'],
  ['\\rfloor', '⌋'],
  ['\\lceil', '⌈'],
  ['\\rceil', '⌉'],
  ['\\llbracket', '⟦'],
  ['\\rrbracket', '⟧'],
  ['\\blacksquare', '■'],
  ['\\otimes', '⊗'],
  ['\\boxminus', '⊟'],
  ['\\Sigma', '∑'],
  ['\\sum', '∑'],
  ['\\int', '∫'],
  ['\\ldots', '…'],
  ['\\dots', '…'],
  ['\\cdots', '⋯'],
  ['\\{', '{'],
  ['\\}', '}'],
  ['\\%', '%'],
  ['\\#', '#'],
  ['\\left', ''],
  ['\\right', ''],
  ['\\big', ''],
  ['\\;', ' '],
  ['\\,', ' '],
  ['\\ ', ' '],
  ['\\sin', 'sin'],
  ['\\cos', 'cos'],
  ['\\tan', 'tan'],
  ['\\log', 'log'],
  ['\\ln', 'ln'],
  ['\\lim', 'lim'],
  ['\\det', 'det']
];

function extractBraced(str, startIdx) {
  if (str[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < str.length; i++) {
    if (str[i] === '{') depth += 1;
    else if (str[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        return { content: str.slice(startIdx + 1, i), nextIdx: i + 1 };
      }
    }
  }
  return null;
}

function replaceCommandWithArg(input, cmd, renderFn) {
  let out = input;
  let safety = 0;
  while (out.includes(cmd) && safety < 30) {
    safety += 1;
    const idx = out.indexOf(cmd);
    let cursor = idx + cmd.length;
    while (cursor < out.length && out[cursor] === ' ') cursor += 1;
    const arg = extractBraced(out, cursor);
    if (!arg) break;
    out = out.slice(0, idx) + renderFn(arg.content) + out.slice(arg.nextIdx);
  }
  return out;
}

function replaceFrac(input) {
  let out = input;
  let safety = 0;
  while (out.includes('\\frac') && safety < 30) {
    safety += 1;
    const idx = out.indexOf('\\frac');
    let cursor = idx + 5;
    while (cursor < out.length && out[cursor] === ' ') cursor += 1;
    const num = extractBraced(out, cursor);
    if (!num) break;
    cursor = num.nextIdx;
    while (cursor < out.length && out[cursor] === ' ') cursor += 1;
    const den = extractBraced(out, cursor);
    if (!den) break;
    const html = `<span class="math-frac"><span class="math-num">${renderMathEscaped(num.content)}</span><span class="math-den">${renderMathEscaped(den.content)}</span></span>`;
    out = out.slice(0, idx) + html + out.slice(den.nextIdx);
  }
  return out;
}

function renderMatrixEnv(body, kind) {
  const rows = body
    .split('\\\\')
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => r.split('&amp;').map((c) => c.trim()));
  if (kind === 'cases') {
    const lines = rows.map((cols) => `<span>${cols.map((c) => renderMathEscaped(c)).join(' , ')}</span>`).join('');
    return `<span class="math-cases">${lines}</span>`;
  }
  const colCount = Math.max(1, ...rows.map((r) => r.length));
  const cells = rows
    .flatMap((r) => {
      const padded = [...r];
      while (padded.length < colCount) padded.push('');
      return padded.map((c) => `<span>${renderMathEscaped(c)}</span>`);
    })
    .join('');
  return `<span class="math-matrix" style="grid-template-columns:repeat(${colCount}, auto);">${cells}</span>`;
}

function replaceMatrixAndCases(input) {
  return input.replace(/\\begin\{(pmatrix|bmatrix|cases)\}([\s\S]*?)\\end\{\1\}/g, (_, kind, body) =>
    renderMatrixEnv(body, kind)
  );
}

function replaceBinom(input) {
  let out = input;
  let safety = 0;
  while (out.includes('\\binom') && safety < 20) {
    safety += 1;
    const idx = out.indexOf('\\binom');
    let cursor = idx + 6;
    while (cursor < out.length && out[cursor] === ' ') cursor += 1;
    const top = extractBraced(out, cursor);
    if (!top) break;
    cursor = top.nextIdx;
    while (cursor < out.length && out[cursor] === ' ') cursor += 1;
    const bot = extractBraced(out, cursor);
    if (!bot) break;
    const html = `<span class="math-binom">(<span class="math-binom-inner"><span>${renderMathEscaped(top.content)}</span><span>${renderMathEscaped(bot.content)}</span></span>)</span>`;
    out = out.slice(0, idx) + html + out.slice(bot.nextIdx);
  }
  return out;
}

function replaceNthSqrt(input) {
  let out = input;
  let safety = 0;
  while (out.includes('\\sqrt[') && safety < 20) {
    safety += 1;
    const idx = out.indexOf('\\sqrt[');
    const closeBr = out.indexOf(']', idx + 6);
    if (closeBr === -1) break;
    const rootDeg = out.slice(idx + 6, closeBr);
    let cursor = closeBr + 1;
    while (cursor < out.length && out[cursor] === ' ') cursor += 1;
    const arg = extractBraced(out, cursor);
    if (!arg) break;
    const html = `<span class="math-sqrt"><sup class="math-root-deg">${renderMathEscaped(rootDeg)}</sup>√<span class="math-rad">${renderMathEscaped(arg.content)}</span></span>`;
    out = out.slice(0, idx) + html + out.slice(arg.nextIdx);
  }
  return out;
}

/**
 * Internal helper operating on already HTML-escaped TeX strings so recursive
 * replacements never double-escape HTML tags like <span class="math-bar">.
 */
function renderMathEscaped(escapedTex) {
  let s = escapedTex;
  s = replaceMatrixAndCases(s);
  s = replaceFrac(s);
  s = replaceBinom(s);
  s = replaceNthSqrt(s);
  s = replaceCommandWithArg(s, '\\sqrt', (c) => `<span class="math-sqrt">√<span class="math-rad">${renderMathEscaped(c)}</span></span>`);
  s = replaceCommandWithArg(s, '\\xrightarrow', (c) => `<span class="math-xarrow"><sup>${renderMathEscaped(c)}</sup>→</span>`);
  s = replaceCommandWithArg(s, '\\overline', (c) => `<span class="math-bar">${renderMathEscaped(c)}</span>`);
  s = replaceCommandWithArg(s, '\\bar', (c) => `<span class="math-bar">${renderMathEscaped(c)}</span>`);
  s = replaceCommandWithArg(s, '\\text', (c) => `<span class="math-text">${c}</span>`);

  for (const [cmd, sym] of SYMBOL_MAP) {
    s = s.split(cmd).join(sym);
  }

  s = s.replace(/\^\{([^}]+)\}/g, '<sup>$1</sup>');
  s = s.replace(/\^([A-Za-z0-9°'′]+)/g, '<sup>$1</sup>');
  s = s.replace(/_\{([^}]+)\}/g, '<sub>$1</sub>');
  s = s.replace(/_([A-Za-z0-9]+)/g, '<sub>$1</sub>');
  return s;
}

export function renderMathBody(rawTex) {
  return renderMathEscaped(esc(String(rawTex || '').trim()));
}

/**
 * Safely renders plain/question text that may contain inline $...$ or block $$...$$ math
 * and **bold** / *italic* / [u]underline[/u] / `code` / line breaks without external CDN.
 */
export function renderRichText(raw) {
  const str = String(raw ?? '');
  if (!str) return '';
  const blocks = [];
  let work = str.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
    const token = `@@MATHBLK_${blocks.length}@@`;
    blocks.push(`<span class="math-block">${renderMathBody(tex)}</span>`);
    return token;
  });
  work = work.replace(/(?<![A-Za-z])\$([^$\n]+?)\$/g, (_, tex) => {
    const token = `@@MATHINL_${blocks.length}@@`;
    blocks.push(`<span class="math-inline">${renderMathBody(tex)}</span>`);
    return token;
  });

  let safe = esc(work);
  safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  safe = safe.replace(/\[u\](.+?)\[\/u\]/g, '<u class="q-underline">$1</u>');
  safe = safe.replace(/(?<!\*)\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g, '<em>$1</em>');
  safe = safe.replace(/`([^`]+?)`/g, '<code>$1</code>');
  safe = safe.replace(/\n/g, '<br>');

  safe = safe.replace(/@@MATH(?:BLK|INL)_(\d+)@@/g, (_, idx) => blocks[Number(idx)] || '');
  return safe;
}
