import { esc } from '../learning/engine.js';

export const FLASHCARDS = [
  { id: 'fc-pu-1', subtest: 'pu', front: 'Ekuivalen pasti dari pernyataan "Jika P, maka Q" (P → Q)?', back: 'Kontraposisinya: "Jika bukan Q, maka bukan P" (¬Q → ¬P). Hati-hati: Konvers (Q → P) dan Invers (¬P → ¬Q) TIDAK pasti benar!' },
  { id: 'fc-pu-2', subtest: 'pu', front: 'Kapan suatu simpulan dinilai "Informasi Tidak Cukup" pada UTBK PU?', back: 'Ketika ada syarat eksplisit pada premis (mis. durasi minimal, kuota, status khusus) yang tidak disebutkan sama sekali pada subjek simpulan.' },
  { id: 'fc-pu-3', subtest: 'pu', front: 'Bagaimana cara paling cepat melemahkan argumen sebab-akibat A → B?', back: 'Tunjukkan ada penyebab alternatif lain yang terjadi bersamaan, atau di kelompok kontrol tanpa A ternyata B tetap terjadi.' },
  { id: 'fc-ppu-1', subtest: 'ppu', front: 'Perbedaan makna imbuhan ke-an pada "kegigihan" vs "kehujanan"?', back: '"Kegigihan" = hal/sifat gigih (nomina abstrak). "Kehujanan" = terkena/mengalami hujan.' },
  { id: 'fc-ppu-2', subtest: 'ppu', front: 'Bagaimana mengekstrak Kalimat Inti dari kalimat panjang?', back: 'Coret frasa berpreposisi (di, pada, dalam, untuk), klausa perluasan ("yang..."), dan keterangan aposisi antara dua koma. Sisanya S + P (+ O).' },
  { id: 'fc-ppu-3', subtest: 'ppu', front: 'Fungsi konjungsi "Kendati demikian" dan "Meskipun demikian"?', back: 'Menandai hubungan pertentangan/konsesif antarkalimat (mirip dengan "Namun," atau "Akan tetapi,").' },
  { id: 'fc-pbm-1', subtest: 'pbm', front: 'Mengapa kalimat "Dalam laporan ini membahas..." TIDAK EFEKTIF?', back: 'Karena diawali preposisi "Dalam", calon Subjek berubah menjadi Keterangan, sehingga kalimat kehilangan Subjek. Perbaiki: "Laporan ini membahas...".' },
  { id: 'fc-pbm-2', subtest: 'pbm', front: 'Pasangan konjungsi korelatif yang BAKU: "tidak" vs "bukan"?', back: '"tidak ... , tetapi ..." (untuk verba/adjektiva) dan "bukan ... , melainkan ..." (untuk nomina). Jangan dicampur!' },
  { id: 'fc-pbm-3', subtest: 'pbm', front: 'Daftar kata baku KBBI yang sering dijebak di PBM UTBK?', back: 'apotek (bukan apotik), atlet (bukan atlit), analisis (bukan analisa), praktik (bukan praktek), risiko (bukan resiko), aktivitas (bukan aktifitas).' },
  { id: 'fc-pbm-4', subtest: 'pbm', front: 'Bagaimana membedakan Objek (O) dan Pelengkap (Pel)?', back: 'Uji pasif dengan "di-": jika bisa dipindahkan menjadi subjek kalimat pasif, ia Objek. Jika tidak bisa dipasifkan (mis. setelah "merupakan" / verba "ber-"), ia Pelengkap.' },
  { id: 'fc-pk-1', subtest: 'pk', front: 'Identitas aljabar paling sering menghemat waktu hitung di PK?', back: 'Selisih kuadrat: a² − b² = (a − b)(a + b). Berguna untuk pecahan desimal maupun soal Kecukupan Data!' },
  { id: 'fc-pk-2', subtest: 'pk', front: 'Urutan algoritma soal Kecukupan Data Pernyataan (1) & (2)?', back: '1) Uji (1) SAJA. 2) Uji (2) SAJA (lupakan 1!). 3) Jika keduanya gagal sendiri-sendiri, baru gabungkan (1)+(2) untuk cek C vs E.' },
  { id: 'fc-pk-3', subtest: 'pk', front: 'Angka uji wajib pada soal Perbandingan Kuantitatif P vs Q?', back: 'Jangan cuma pakai x = 2! Uji: bilangan negatif (−2), nol (0), pecahan 0 < x < 1 (½), dan positif besar (5).' },
  { id: 'fc-pk-4', subtest: 'pk', front: 'Rumus rata-rata gabungan dua kelompok berbobot beda?', back: 'x̄_gab = (n₁·x̄₁ + n₂·x̄₂) / (n₁ + n₂). Tidak boleh langsung (x̄₁ + x̄₂)/2 kecuali n₁ = n₂!' },
  { id: 'fc-lbi-1', subtest: 'lbi', front: 'Uji 3 Saringan untuk memverifikasi simpulan teks LBI?', back: '1) Saringan Cakupan (sebagian ≠ semua). 2) Saringan Kausalitas (korelasi ≠ sebab-akibat). 3) Saringan Bukti (harus tertulis di teks).' },
  { id: 'fc-lbi-2', subtest: 'lbi', front: 'Jebakan angka persentase vs nilai absolut pada tabel LBI?', back: 'Persentase kenaikan tertinggi (mis. dari 10 → 19 = +90%) tidak berarti penambahan jumlah absolut terbesar (+9 vs +32).' },
  { id: 'fc-lbe-1', subtest: 'lbe', front: 'Cara mengenali Author\'s Tone "Cautiously Optimistic"?', back: 'Penulis menyebut hasil positif ("encouraging", "promising"), lalu menambahkan penanda kehati-hatian ("However", "caution", "requires further study").' },
  { id: 'fc-lbe-2', subtest: 'lbe', front: 'Strategi jitu menghadapi soal Paired Passages (Text 1 & Text 2)?', back: 'Ringkas sikap inti masing-masing teks dalam 5 kata lebih dulu, lalu cek apakah Text 2 menentang total, melengkapi, atau memberi batasan praktis.' },
  { id: 'fc-pm-1', subtest: 'pm', front: 'Rumus laju kerja gabungan dua pipa atau dua pekerja?', back: '1/t_gab = 1/t₁ + 1/t₂ (jumlahkan kecepatannya, BUKAN rata-rata waktunya!).' },
  { id: 'fc-pm-2', subtest: 'pm', front: 'Aturan pembulatan konteks nyata pada soal PM (bus, kardus, jam parkir)?', back: 'Sisa desimal pada kapasitas kendaraan, kardus keramik, atau aturan "sebagian jam dihitung penuh" hampir selalu dibulatkan KE ATAS (ceiling).' },
  { id: 'fc-pm-3', subtest: 'pm', front: 'Rumus resmi tingkat Keketatan prodi SNBT (Sidata SNPMB)?', back: 'Keketatan (%) = (Daya Tampung / Jumlah Peminat) × 100%. Makin kecil persentasenya, makin ketat persaingannya!' }
];

const SENTENCE_CHALLENGES = [
  {
    id: 'sc-1',
    sentence: 'Dalam laporan tahunan itu menjelaskan berbagai upaya sekolah meningkatkan literasi.',
    tokens: ['Dalam', 'laporan tahunan itu', 'menjelaskan', 'berbagai upaya sekolah', 'meningkatkan literasi.'],
    wrongIndex: 0,
    rule: 'Preposisi di awal kalimat ("Dalam") mengubah calon Subjek menjadi Keterangan, sehingga kalimat tidak punya Subjek.',
    fixed: 'Laporan tahunan itu menjelaskan berbagai upaya sekolah meningkatkan literasi.'
  },
  {
    id: 'sc-2',
    sentence: 'Para hadirin sekalian dimohon berdiri sebelum acara pembukaan dimulai.',
    tokens: ['Para hadirin sekalian', 'dimohon', 'berdiri', 'sebelum acara pembukaan', 'dimulai.'],
    wrongIndex: 0,
    rule: 'Pleonasme (pemborosan kata jamak): "para", "hadirin" (sudah jamak), dan "sekalian" bertumpuk.',
    fixed: 'Hadirin dimohon berdiri sebelum acara pembukaan dimulai.'
  },
  {
    id: 'sc-3',
    sentence: 'Tugas panitia adalah mencatat data peserta, menyusun jadwal, dan pengiriman sertifikat.',
    tokens: ['Tugas panitia', 'adalah', 'mencatat data peserta,', 'menyusun jadwal,', 'dan pengiriman sertifikat.'],
    wrongIndex: 4,
    rule: 'Ketidaksejajaran bentuk kata: dua unsur sebelumnya memakai verba me- (mencatat, menyusun), sedangkan unsur ketiga memakai peN-an (pengiriman).',
    fixed: 'Tugas panitia adalah mencatat data peserta, menyusun jadwal, dan mengirimkan sertifikat.'
  },
  {
    id: 'sc-4',
    sentence: 'Karena cuaca mendung acara diskusi dipindahkan ke dalam aula sekolah.',
    tokens: ['Karena cuaca mendung', 'acara diskusi', 'dipindahkan', 'ke dalam', 'aula sekolah.'],
    wrongIndex: 0,
    rule: 'Sesuai EYD V, anak kalimat yang mendahului induk kalimat ("Karena cuaca mendung") wajib diikuti tanda koma (,).',
    fixed: 'Karena cuaca mendung, acara diskusi dipindahkan ke dalam aula sekolah.'
  }
];

export function getSentenceChallenges() {
  return SENTENCE_CHALLENGES;
}

export function renderLogicLabWidget(labState) {
  const pTrue = labState.logicP !== false;
  const qTrue = labState.logicQ !== false;
  const ruleHolds = !(pTrue && !qTrue);

  return `
    <div class="card stack" style="gap:14px;">
      <div class="row-between">
        <div>
          <span class="badge badge-brand">Lab Interaktif PU</span>
          <h3 style="margin:6px 0 2px;">Simulator Logika Implikasi &amp; Kontraposisi</h3>
        </div>
        <span class="badge ${ruleHolds ? 'badge-success' : 'badge-danger'}">${ruleHolds ? 'Premis P → Q Terpenuhi' : 'Premis P → Q Terlanggar!'}</span>
      </div>
      <p class="small muted" style="margin:0;">Aturan premis: <strong>"Jika lolos seleksi wawancara (P), maka wajib mengikuti pembekalan (Q)."</strong> Klik kondisi P dan Q di bawah untuk menguji simpulan mana yang pasti sah vs jebakan!</p>
      <div class="grid-2">
        <button type="button" class="option-btn ${pTrue ? 'is-selected' : ''}" data-action="lab-toggle-p">
          <span class="option-key">P</span>
          <span><strong>Lolos Wawancara (P):</strong> ${pTrue ? 'BENAR (Terjadi)' : 'SALAH (¬P)'}</span>
        </button>
        <button type="button" class="option-btn ${qTrue ? 'is-selected' : ''}" data-action="lab-toggle-q">
          <span class="option-key">Q</span>
          <span><strong>Ikut Pembekalan (Q):</strong> ${qTrue ? 'BENAR (Terjadi)' : 'SALAH (¬Q)'}</span>
        </button>
      </div>
      <div class="grid-2">
        <div class="card-muted">
          <span class="badge badge-success">Pasti Sah (Ekuivalen)</span>
          <ul class="small" style="margin:8px 0 0;padding-left:18px;">
            <li><strong>Modus Ponens:</strong> ${pTrue
              ? `P benar, maka Q wajib benar (${qTrue ? 'Terpenuhi ✓' : 'Pelanggaran! ✕'}).`
              : 'P salah sehingga premis mayor tidak terpicu — Q boleh benar maupun salah (Tidak melanggar aturan ✓).'}</li>
            <li><strong>Kontraposisi (¬Q → ¬P):</strong> ${!qTrue
              ? `Karena ¬Q (tidak ikut pembekalan), maka pasti ¬P (${!pTrue ? 'Terpenuhi ✓' : 'Pelanggaran! ✕'}).`
              : 'Jika ¬Q terjadi, pasti ¬P. Saat Q benar, kondisi P bebas (sah secara logika).'}</li>
          </ul>
        </div>
        <div class="card-muted">
          <span class="badge badge-warning">Jebakan UTBK (Tidak Sah)</span>
          <ul class="small" style="margin:8px 0 0;padding-left:18px;">
            <li><strong>Konvers (Q → P):</strong> Saat P=Salah dan Q=Benar, premis P → Q tetap sah! (Panitia bisa ikut pembekalan tanpa harus jadi peserta lolos).</li>
            <li><strong>Invers (¬P → ¬Q):</strong> Tidak lolos wawancara tidak otomatis melarang seseorang menghadiri pembekalan umum.</li>
          </ul>
        </div>
      </div>
    </div>
  `;
}

export function renderBalanceLabWidget(labState) {
  const n1 = Number(labState.n1 ?? 12);
  const x1 = Number(labState.x1 ?? 75);
  const n2 = Number(labState.n2 ?? 8);
  const x2 = Number(labState.x2 ?? 85);
  const weighted = (n1 * x1 + n2 * x2) / (n1 + n2);
  const naive = (x1 + x2) / 2;
  const diff = Math.abs(weighted - naive);
  // Map weighted average relative position between x1 and x2 for fulcrum visual
  const span = x2 === x1 ? 0.5 : (weighted - Math.min(x1, x2)) / Math.abs(x2 - x1);
  const posPct = x1 <= x2 ? span : 1 - span;
  const fulcrumX = Math.round(50 + posPct * 220);

  return `
    <div class="card stack" style="gap:14px;">
      <div class="row-between">
        <div>
          <span class="badge badge-brand">Lab Interaktif PK &amp; PM</span>
          <h3 style="margin:6px 0 2px;">Timbangan Rata-Rata Gabungan Berbobot</h3>
        </div>
        <span class="badge badge-brand">Selisih vs Rata-rata Polos: ${diff.toFixed(2)} poin</span>
      </div>
      <p class="small muted" style="margin:0;">Geser jumlah siswa (<span class="math-inline">n</span>) dan nilai rata-rata (<span class="math-inline"><span class="math-bar">x</span></span>) untuk melihat bagaimana titik tumpu rata-rata gabungan tertarik ke kelompok dengan jumlah anggota lebih besar.</p>
      <div class="grid-2">
        <div class="card-muted stack" style="gap:8px;">
          <strong>Kelompok A (kiri)</strong>
          <label class="small">Jumlah siswa n₁: <strong>${n1}</strong>
            <input type="range" min="2" max="30" value="${n1}" data-action="lab-slider" data-field="n1" style="width:100%;">
          </label>
          <label class="small">Rata-rata x̄₁: <strong>${x1}</strong>
            <input type="range" min="50" max="100" value="${x1}" data-action="lab-slider" data-field="x1" style="width:100%;">
          </label>
        </div>
        <div class="card-muted stack" style="gap:8px;">
          <strong>Kelompok B (kanan)</strong>
          <label class="small">Jumlah siswa n₂: <strong>${n2}</strong>
            <input type="range" min="2" max="30" value="${n2}" data-action="lab-slider" data-field="n2" style="width:100%;">
          </label>
          <label class="small">Rata-rata x̄₂: <strong>${x2}</strong>
            <input type="range" min="50" max="100" value="${x2}" data-action="lab-slider" data-field="x2" style="width:100%;">
          </label>
        </div>
      </div>

      <div class="card-muted" style="text-align:center;">
        <svg viewBox="0 0 320 95" role="img" aria-label="Visualisasi timbangan rata-rata gabungan" style="max-width:360px;width:100%;height:auto;">
          <line x1="50" y1="42" x2="270" y2="42" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
          <circle cx="50" cy="42" r="${Math.min(18, 6 + n1 * 0.4)}" fill="#235c4e"/>
          <text x="50" y="20" text-anchor="middle" fill="currentColor" font-size="11" font-weight="700">A: ${x1} (${n1})</text>
          <circle cx="270" cy="42" r="${Math.min(18, 6 + n2 * 0.4)}" fill="#0f766e"/>
          <text x="270" y="20" text-anchor="middle" fill="currentColor" font-size="11" font-weight="700">B: ${x2} (${n2})</text>
          <polygon points="${fulcrumX},45 ${fulcrumX - 10},68 ${fulcrumX + 10},68" fill="#d97706"/>
          <text x="${fulcrumX}" y="86" text-anchor="middle" fill="currentColor" font-size="12" font-weight="800">Gabungan: ${weighted.toFixed(2)}</text>
        </svg>
        <div class="row" style="justify-content:center;gap:16px;">
          <span class="badge badge-success">Benar (Berbobot): <strong>${weighted.toFixed(2)}</strong></span>
          <span class="badge badge-danger">Jebakan (x̄₁+x̄₂)/2: <strong>${naive.toFixed(2)}</strong></span>
        </div>
      </div>
    </div>
  `;
}

export function renderSentenceLabWidget(labState) {
  const idx = (labState.sentenceIdx || 0) % SENTENCE_CHALLENGES.length;
  const ch = SENTENCE_CHALLENGES[idx];
  const picked = labState.sentencePicked ?? null;
  const isRight = picked === ch.wrongIndex;

  return `
    <div class="card stack" style="gap:14px;">
      <div class="row-between">
        <div>
          <span class="badge badge-brand">Lab Interaktif PBM &amp; EYD V</span>
          <h3 style="margin:6px 0 2px;">Pemburu Kalimat Tidak Efektif (${idx + 1}/${SENTENCE_CHALLENGES.length})</h3>
        </div>
        <button type="button" class="btn btn-sm" data-action="lab-next-sentence">Kalimat Berikutnya &rarr;</button>
      </div>
      <p class="small muted" style="margin:0;">Klik bagian kalimat yang membuat kalimat di bawah ini melanggar kaidah kalimat efektif atau EYD V!</p>
      <div class="row" style="gap:8px;">
        ${ch.tokens.map((tok, i) => {
          let cls = 'chip';
          if (picked !== null) {
            if (i === ch.wrongIndex) cls += ' is-active';
            else if (i === picked) cls += ' is-wrong-chip';
          }
          return `<button type="button" class="${cls}" data-action="lab-pick-token" data-index="${i}">${esc(tok)}</button>`;
        }).join('')}
      </div>
      ${picked !== null ? `
        <div class="feedback-panel ${isRight ? 'is-correct' : 'is-wrong'} stack" style="gap:6px;">
          <strong>${isRight ? '✓ Tepat sekali!' : '✕ Belum tepat — bagian bermasalah ada di "' + esc(ch.tokens[ch.wrongIndex]) + '"'}</strong>
          <p class="small" style="margin:0;">${esc(ch.rule)}</p>
          <p class="small" style="margin:0;"><strong>Perbaikan Baku:</strong> ${esc(ch.fixed)}</p>
        </div>
      ` : ''}
    </div>
  `;
}

export function renderInteractiveLabPage(ctx) {
  const { ui, flashcardStates } = ctx;
  const lab = ui.lab || {};
  const fcSubtest = lab.fcSubtest || 'all';
  const filteredCards = FLASHCARDS.filter((c) => fcSubtest === 'all' || c.subtest === fcSubtest);
  const cardIdx = Math.min(Math.max(0, lab.fcIndex || 0), Math.max(0, filteredCards.length - 1));
  const card = filteredCards[cardIdx] || FLASHCARDS[0];
  const cardFlipped = Boolean(lab.fcFlipped);
  const fcMap = new Map((flashcardStates || []).map((f) => [f.id, f.status]));
  const masteredCount = FLASHCARDS.filter((c) => fcMap.get(c.id) === 'hafal').length;

  const pomoSec = Number(lab.pomoRemaining ?? 1500);
  const pomoMin = String(Math.floor(pomoSec / 60)).padStart(2, '0');
  const pomoS = String(pomoSec % 60).padStart(2, '0');

  return `
    <div class="stack-lg">
      <div class="row-between">
        <div class="page-header">
          <h1>Lab Interaktif</h1>
          <p class="muted" style="margin:0;">Flashcard Active Recall dan simulasi konsep visual.</p>
        </div>
        <div class="card-muted row" style="gap:10px;padding:8px 12px;">
          <span class="timer-clock" id="pomo-clock">${pomoMin}:${pomoS}</span>
          <div class="row" style="gap:6px;">
            <button type="button" class="btn btn-sm btn-primary" data-action="pomo-toggle">${lab.pomoRunning ? 'Jeda' : 'Fokus 25m'}</button>
            <button type="button" class="btn btn-sm" data-action="pomo-reset">Reset</button>
          </div>
        </div>
      </div>

      <section class="card stack" style="gap:14px;">
        <div class="row-between">
          <h2 style="margin:0;">Flashcard (${masteredCount}/${FLASHCARDS.length} Hafal)</h2>
          <div class="chip-group">
            ${['all', 'pu', 'ppu', 'pbm', 'pk', 'lbi', 'lbe', 'pm'].map((s) => `
              <button type="button" class="chip chip-sm ${fcSubtest === s ? 'is-active' : ''}" data-action="fc-filter" data-value="${s}">${s === 'all' ? 'Semua' : s.toUpperCase()}</button>
            `).join('')}
          </div>
        </div>

        <button type="button" class="flashcard-box ${cardFlipped ? 'is-flipped' : ''}" data-action="fc-flip" aria-label="Klik untuk membalik kartu flashcard">
          <div class="row-between" style="width:100%;">
            <span class="badge badge-brand">${esc(card.subtest.toUpperCase())} &bull; Kartu ${cardIdx + 1}/${filteredCards.length}</span>
            <span class="badge ${fcMap.get(card.id) === 'hafal' ? 'badge-success' : 'badge-warning'}">${fcMap.get(card.id) === 'hafal' ? '✓ Sudah Hafal' : 'Klik kartu untuk balik'}</span>
          </div>
          <div class="flashcard-body">
            ${cardFlipped
              ? `<p style="margin:0;font-weight:600;">${esc(card.back)}</p>`
              : `<h3 style="margin:0;font-size:1.15rem;">${esc(card.front)}</h3>`}
          </div>
          <span class="small muted">${cardFlipped ? 'Jawaban / Konsep Inti' : 'Pertanyaan Active Recall (klik untuk buka jawaban)'}</span>
        </button>

        <div class="row-between">
          <div class="row">
            <button type="button" class="btn btn-sm" data-action="fc-mark" data-card-id="${esc(card.id)}" data-status="ulang">Masih Ragu (Ulangi)</button>
            <button type="button" class="btn btn-sm btn-primary" data-action="fc-mark" data-card-id="${esc(card.id)}" data-status="hafal">Sudah Hafal ✓</button>
          </div>
          <div class="row">
            <button type="button" class="btn btn-sm" data-action="fc-nav" data-dir="-1" ${cardIdx === 0 ? 'disabled' : ''}>&larr; Sebelumnya</button>
            <button type="button" class="btn btn-sm btn-primary" data-action="fc-nav" data-dir="1">Kartu Berikutnya &rarr;</button>
          </div>
        </div>
      </section>

      ${renderLogicLabWidget(lab)}
      ${renderBalanceLabWidget(lab)}
      ${renderSentenceLabWidget(lab)}
    </div>
  `;
}
