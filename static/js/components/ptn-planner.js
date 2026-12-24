import { esc } from '../learning/engine.js';

/**
 * Dataset kurasi edukatif ilustratif untuk latihan analisis keketatan & strategi Pilihan 1-2 SNBT.
 * Angka daya tampung & estimasi rentang skor BUKAN angka resmi SNPMB dan wajib dicek ulang di snpmb.id.
 */
export const SAMPLE_PRODI_DIRECTORY = [
  { id: 'ui-ilkom', ptn: 'Universitas Indonesia', prodi: 'Ilmu Komputer', rumpun: 'Saintek / Teknologi', daya_tampung: 80, peminat: 2400, ref_score_min: 715 },
  { id: 'ui-fk', ptn: 'Universitas Indonesia', prodi: 'Pendidikan Dokter', rumpun: 'Kesehatan', daya_tampung: 90, peminat: 3200, ref_score_min: 740 },
  { id: 'ui-manajemen', ptn: 'Universitas Indonesia', prodi: 'Manajemen', rumpun: 'Soshum / Ekonomi', daya_tampung: 120, peminat: 2900, ref_score_min: 695 },
  { id: 'itb-stei', ptn: 'Institut Teknologi Bandung', prodi: 'STEI - Komputasi', rumpun: 'Saintek / Teknologi', daya_tampung: 110, peminat: 2800, ref_score_min: 725 },
  { id: 'itb-ftmd', ptn: 'Institut Teknologi Bandung', prodi: 'Teknik Mesin & Dirgantara (FTMD)', rumpun: 'Teknik', daya_tampung: 120, peminat: 1950, ref_score_min: 685 },
  { id: 'ugm-ti', ptn: 'Universitas Gadjah Mada', prodi: 'Teknologi Informasi', rumpun: 'Saintek / Teknologi', daya_tampung: 55, peminat: 1850, ref_score_min: 710 },
  { id: 'ugm-hukum', ptn: 'Universitas Gadjah Mada', prodi: 'Ilmu Hukum', rumpun: 'Soshum / Hukum', daya_tampung: 115, peminat: 2600, ref_score_min: 675 },
  { id: 'ugm-psi', ptn: 'Universitas Gadjah Mada', prodi: 'Psikologi', rumpun: 'Soshum / Sosial', daya_tampung: 90, peminat: 2700, ref_score_min: 685 },
  { id: 'its-if', ptn: 'Institut Teknologi Sepuluh Nopember', prodi: 'Teknik Informatika', rumpun: 'Saintek / Teknologi', daya_tampung: 95, peminat: 2200, ref_score_min: 675 },
  { id: 'ipb-stat', ptn: 'IPB University', prodi: 'Statistika dan Sains Data', rumpun: 'Saintek / Data', daya_tampung: 50, peminat: 1100, ref_score_min: 655 },
  { id: 'unair-akuntansi', ptn: 'Universitas Airlangga', prodi: 'Akuntansi', rumpun: 'Soshum / Ekonomi', daya_tampung: 100, peminat: 1650, ref_score_min: 645 },
  { id: 'unpad-kom', ptn: 'Universitas Padjadjaran', prodi: 'Ilmu Komunikasi', rumpun: 'Soshum / Sosial', daya_tampung: 75, peminat: 2100, ref_score_min: 660 },
  { id: 'undip-sipil', ptn: 'Universitas Diponegoro', prodi: 'Teknik Sipil', rumpun: 'Teknik', daya_tampung: 95, peminat: 1400, ref_score_min: 635 },
  { id: 'ub-agro', ptn: 'Universitas Brawijaya', prodi: 'Agroekoteknologi', rumpun: 'Pertanian / Sains', daya_tampung: 240, peminat: 1500, ref_score_min: 575 },
  { id: 'ub-si', ptn: 'Universitas Brawijaya', prodi: 'Sistem Informasi', rumpun: 'Saintek / Teknologi', daya_tampung: 100, peminat: 1900, ref_score_min: 640 },
  { id: 'upi-pend-mtk', ptn: 'Universitas Pendidikan Indonesia', prodi: 'Pendidikan Matematika', rumpun: 'Pendidikan', daya_tampung: 55, peminat: 620, ref_score_min: 590 },
  { id: 'uny-pend-b-ing', ptn: 'Universitas Negeri Yogyakarta', prodi: 'Pendidikan Bahasa Inggris', rumpun: 'Pendidikan', daya_tampung: 70, peminat: 980, ref_score_min: 595 },
  { id: 'unhas-kesmas', ptn: 'Universitas Hasanuddin', prodi: 'Kesehatan Masyarakat', rumpun: 'Kesehatan', daya_tampung: 110, peminat: 1450, ref_score_min: 585 },
  { id: 'usu-farmasi', ptn: 'Universitas Sumatera Utara', prodi: 'Farmasi', rumpun: 'Kesehatan', daya_tampung: 85, peminat: 1550, ref_score_min: 605 },
  { id: 'polban-ti', ptn: 'Politeknik Negeri Bandung', prodi: 'D4 Teknik Informatika', rumpun: 'Vokasi / Teknologi', daya_tampung: 48, peminat: 1150, ref_score_min: 605 },
  { id: 'uns-dkv', ptn: 'Universitas Sebelas Maret', prodi: 'Desain Komunikasi Visual', rumpun: 'Seni / Desain', daya_tampung: 60, peminat: 1200, ref_score_min: 610 },
  { id: 'unnes-gizi', ptn: 'Universitas Negeri Semarang', prodi: 'Gizi', rumpun: 'Kesehatan', daya_tampung: 65, peminat: 1150, ref_score_min: 590 },
  { id: 'unand-hukum', ptn: 'Universitas Andalas', prodi: 'Ilmu Hukum', rumpun: 'Soshum / Hukum', daya_tampung: 180, peminat: 1650, ref_score_min: 570 },
  { id: 'udayana-pariwisata', ptn: 'Universitas Udayana', prodi: 'Industri Perjalanan Wisata', rumpun: 'Vokasi / Pariwisata', daya_tampung: 90, peminat: 780, ref_score_min: 555 }
];

export function computeKeketatan(dayaTampung, peminat) {
  const dt = Math.max(0, Number(dayaTampung || 0));
  const pm = Math.max(0, Number(peminat || 0));
  if (dt <= 0 || pm <= 0) {
    return { percent: 0, ratio: 0, label: 'Data belum lengkap', badgeClass: 'badge' };
  }
  const percent = (dt / pm) * 100;
  const ratio = Math.max(1, Math.round(pm / dt));
  let label = 'Peluang Lebih Longgar';
  let badgeClass = 'badge badge-success';
  if (percent < 3) {
    label = 'Sangat Ketat (< 3%)';
    badgeClass = 'badge badge-danger';
  } else if (percent < 8) {
    label = 'Ketat (3–8%)';
    badgeClass = 'badge badge-warning';
  } else if (percent < 15) {
    label = 'Kompetitif (8–15%)';
    badgeClass = 'badge badge-brand';
  }
  return { percent, ratio, label, badgeClass };
}

export function evaluatePtnStrategy({ score, choice1, choice2 }) {
  const alerts = [];
  if (!choice1 || !choice2) return alerts;

  const k1 = computeKeketatan(choice1.daya_tampung, choice1.peminat);
  const k2 = computeKeketatan(choice2.daya_tampung, choice2.peminat);

  if (choice1.id === choice2.id) {
    alerts.push({ level: 'warning', text: 'Pilihan 1 dan Pilihan 2 sama persis. Sebaiknya pilih prodi pengaman berbeda pada Pilihan 2.' });
  }
  if (choice2.ref_score_min > choice1.ref_score_min || k2.percent < k1.percent * 0.85) {
    alerts.push({
      level: 'warning',
      text: 'Piramida terbalik: Pilihan 2 tampak lebih ketat atau butuh skor acuan lebih tinggi daripada Pilihan 1. Idealnya Pilihan 2 lebih aman daripada Pilihan 1.'
    });
  }
  if (score >= choice1.ref_score_min) {
    alerts.push({ level: 'success', text: `Skor simulasi (${score}) sudah berada di atas rentang referensi ilustratif Pilihan 1 (${choice1.ref_score_min}). Pertahankan konsistensi!` });
  } else {
    const gap = choice1.ref_score_min - score;
    alerts.push({ level: 'brand', text: `Selisih ${gap} poin dari rentang ilustratif Pilihan 1 (${choice1.ref_score_min}). Fokus perbaiki subtes yang akurasinya masih di bawah 70%.` });
  }
  if (score >= choice2.ref_score_min) {
    alerts.push({ level: 'success', text: `Pilihan 2 (${choice2.ptn} — ${choice2.prodi}) berfungsi baik sebagai jaring pengaman realistis.` });
  } else {
    alerts.push({ level: 'warning', text: `Skor simulasi (${score}) masih di bawah referensi Pilihan 2 (${choice2.ref_score_min}). Pertimbangkan prodi dengan daya tampung lebih besar untuk Pilihan 2.` });
  }
  return alerts;
}

export function renderKeketatanResult(calcDt, calcPeminat) {
  const kek = computeKeketatan(calcDt, calcPeminat);
  return `
    <div>
      <span class="small muted">Tingkat Keketatan</span>
      <h3 style="margin:2px 0 0;font-size:1.35rem;">${kek.percent.toFixed(2)}% <small class="muted">(~ 1 : ${kek.ratio})</small></h3>
    </div>
    <span class="${kek.badgeClass}">${esc(kek.label)}</span>
  `;
}

export function renderPtnStrategyResult(score, c1Id, c2Id) {
  const choice1 = SAMPLE_PRODI_DIRECTORY.find((p) => p.id === c1Id) || SAMPLE_PRODI_DIRECTORY[0];
  const choice2 = SAMPLE_PRODI_DIRECTORY.find((p) => p.id === c2Id) || SAMPLE_PRODI_DIRECTORY[1];
  const strategyNotes = evaluatePtnStrategy({ score, choice1, choice2 });
  return strategyNotes.map((n) => `
    <div class="card-muted" style="border-left:4px solid var(--${n.level === 'success' ? 'success' : n.level === 'warning' ? 'warning' : 'brand'});padding:10px 12px;">
      <p class="small" style="margin:0;">${esc(n.text)}</p>
    </div>
  `).join('');
}

export function renderPtnPlanner(ctx) {
  const { tryouts, ptnPlan, ui } = ctx;
  const submittedTryouts = (tryouts || []).filter((t) => t.status === 'submitted' && t.result?.simulated_score);
  const latestTryoutScore = submittedTryouts[0]?.result?.simulated_score || 580;

  const calcDt = ui.ptnCalcDt ?? 80;
  const calcPeminat = ui.ptnCalcPeminat ?? 2000;

  const searchQ = (ui.ptnSearch || '').trim().toLowerCase();
  const filteredProdi = SAMPLE_PRODI_DIRECTORY.filter((p) => {
    if (!searchQ) return true;
    return `${p.ptn} ${p.prodi} ${p.rumpun}`.toLowerCase().includes(searchQ);
  });

  const simScore = Number(ptnPlan?.sim_score ?? latestTryoutScore);
  const c1Id = ptnPlan?.choice1_id || 'ui-ilkom';
  const c2Id = ptnPlan?.choice2_id || 'ub-si';

  return `
    <div class="stack-lg">
      <div class="page-header">
        <h1>Rasionalisasi PTN</h1>
        <p class="muted" style="margin:0;">Hitung keketatan prodi dan susun strategi Pilihan 1 &amp; 2 SNBT.</p>
      </div>

      <section class="grid-2">
        <div class="card stack">
          <h2>Kalkulator Keketatan</h2>
          <p class="small muted" style="margin:0;"><code>(Daya Tampung &divide; Peminat) &times; 100%</code></p>
          <div class="grid-2">
            <div class="field">
              <label for="ptn-calc-dt">Daya Tampung (Kursi)</label>
              <input id="ptn-calc-dt" type="number" min="1" max="2000" class="input" value="${esc(calcDt)}">
            </div>
            <div class="field">
              <label for="ptn-calc-pm">Peminat Tahun Lalu</label>
              <input id="ptn-calc-pm" type="number" min="1" max="50000" class="input" value="${esc(calcPeminat)}">
            </div>
          </div>
          <div id="ptn-calc-result" class="card-muted row-between">
            ${renderKeketatanResult(calcDt, calcPeminat)}
          </div>
        </div>

        <div class="card stack">
          <h2>Piramida Pilihan 1 &amp; 2</h2>
          <div class="field">
            <label for="ptn-sim-score">Skor Simulasi: <strong id="ptn-sim-score-val">${simScore}</strong></label>
            <input id="ptn-sim-score" type="range" min="350" max="820" step="5" value="${simScore}">
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="ptn-choice-1">Pilihan 1</label>
              <select id="ptn-choice-1" class="select">
                ${SAMPLE_PRODI_DIRECTORY.map((p) => `<option value="${esc(p.id)}" ${p.id === c1Id ? 'selected' : ''}>${esc(p.ptn)} — ${esc(p.prodi)} (~${p.ref_score_min})</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="ptn-choice-2">Pilihan 2</label>
              <select id="ptn-choice-2" class="select">
                ${SAMPLE_PRODI_DIRECTORY.map((p) => `<option value="${esc(p.id)}" ${p.id === c2Id ? 'selected' : ''}>${esc(p.ptn)} — ${esc(p.prodi)} (~${p.ref_score_min})</option>`).join('')}
              </select>
            </div>
          </div>
          <div id="ptn-strategy-output" class="stack" style="gap:8px;">
            ${renderPtnStrategyResult(simScore, c1Id, c2Id)}
          </div>
        </div>
      </section>

      <section class="card stack">
        <div class="row-between">
          <h2 style="margin:0;">Referensi Prodi PTN</h2>
          <input id="ptn-search" type="search" class="input" style="max-width:260px;" placeholder="Cari PTN / Prodi..." value="${esc(ui.ptnSearch || '')}">
        </div>
        <div style="overflow-x:auto;">
          <table class="data-table small">
            <thead>
              <tr>
                <th>PTN &amp; Program Studi</th>
                <th>Rumpun</th>
                <th>Daya Tampung</th>
                <th>Peminat (Ilustratif)</th>
                <th>Keketatan</th>
                <th>Skor Ref.</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${filteredProdi.map((p) => {
                const pk = computeKeketatan(p.daya_tampung, p.peminat);
                return `
                  <tr>
                    <td><strong>${esc(p.ptn)}</strong><br><span class="muted">${esc(p.prodi)}</span></td>
                    <td>${esc(p.rumpun)}</td>
                    <td>${p.daya_tampung}</td>
                    <td>${p.peminat}</td>
                    <td><span class="${pk.badgeClass}">${pk.percent.toFixed(1)}%</span></td>
                    <td>~${p.ref_score_min}</td>
                    <td><button type="button" class="btn btn-sm" data-action="ptn-load-calc" data-dt="${p.daya_tampung}" data-pm="${p.peminat}">Pakai</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>
      <p class="footnote">Data prodi di atas bersifat ilustratif. Cek daya tampung &amp; peminat resmi di <a href="https://snpmb.id/" target="_blank" rel="noopener">snpmb.id</a>.</p>
    </div>
  `;
}
