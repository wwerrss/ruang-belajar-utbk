#!/usr/bin/env python3
"""Generator Bank Drill Parametrik Terverifikasi Ruang Belajar (CC-BY-SA-4.0).

Menghasilkan tepat 9.770 soal drill terverifikasi matematis & logis dalam 20 shard JSON
ringkas (lazy-loaded) di static/data/drills/:
  - PU : 3.770 soal (8 shard: drill-pu-01..08)
  - PK : 3.000 soal (6 shard: drill-pk-01..06)
  - PM : 3.000 soal (6 shard: drill-pm-01..06)

Dipadukan dengan 230 soal kurasi editorial (70 inti + 160 TO Orisinal SNBT #1),
total bank soal menjadi tepat 10.000 soal orisinal CC-BY-SA-4.0.
"""

from __future__ import annotations

import json
import math
import random
from collections import Counter
from datetime import datetime, timezone
from fractions import Fraction
from itertools import permutations
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DRILLS_DIR = ROOT / "static/data/drills"
SHARD_SIZE = 500
TARGETS = {"pu": 3770, "pk": 3000, "pm": 3000}

RNG = random.Random(20261224)

NAMES = [
    "Adi", "Bima", "Citra", "Dini", "Eka", "Fani", "Guntur", "Hani", "Intan", "Jaka",
    "Kirana", "Laras", "Mahesa", "Nadia", "Oka", "Putri", "Raka", "Sari", "Tari", "Umar",
    "Vina", "Wulan", "Yogi", "Zahra", "Arif", "Bagas", "Dewi", "Fajar", "Gita", "Hendra",
    "Ilham", "Jihan", "Kamil", "Luthfi", "Maya", "Naufal", "Qori", "Rama", "Sinta", "Tio",
]

TOWNS = [
    "Lembah Sari", "Sukamaju", "Arjuna", "Tanjung Biru", "Karang Indah", "Cempaka",
    "Surya Jaya", "Mekar Baru", "Pantai Harapan", "Batu Putih", "Rimba Asri", "Senja",
    "Melati", "Kenanga", "Mawar", "Anggrek", "Damar", "Cendana", "Flamboyan", "Puspita",
]

CLUBS = [
    ("klub robotik", "menguasai pemrograman dasar"),
    ("tim debat", "rutin berlatih argumentasi"),
    ("paduan suara", "mengikuti latihan vokal mingguan"),
    ("kelompok karya ilmiah", "menulis laporan riset"),
    ("klub fotografi", "memahami komposisi pencahayaan"),
    ("tim basket", "mengikuti latihan fisik pagi"),
    ("klub astronomi", "mencatat jadwal pengamatan langit"),
    ("komunitas literasi", "merangkum satu buku per bulan"),
    ("klub desain grafis", "menggunakan perangkat tata letak"),
    ("palang merah remaja", "menguasai pertolongan pertama"),
    ("ekskul jurnalistik", "menyunting artikel buletin sekolah"),
    ("klub catur", "menganalisis strategi pembukaan"),
    ("tim olimpiade sains", "menyelesaikan latihan mingguan"),
    ("kelompok teater", "mengikuti sesi olah vokal"),
    ("klub bahasa Jepang", "menghafal kosakata dasar mingguan"),
    ("komunitas lingkungan", "memilah sampah terpadu"),
]

CAUSAL_PAIRS = [
    ("suhu ruang server melebihi batas aman", "alarm pendingin berbunyi", "teknisi jaga memeriksa unit AC"),
    ("curah hujan melebihi 80 mm", "pintu air utara dibuka", "peringatan siaga warga dikirimkan"),
    ("listrik utama padam", "genset cadangan menyala", "lampu koridor darurat aktif"),
    ("tingkat debu PM2.5 meningkat", "sensor udara menyala merah", "imbauan masker diumumkan"),
    ("kadar garam tambak turun drastis", "pompa aerator dijalankan", "petugas mengecek saluran masuk"),
    ("stok bahan baku kurang dari 20%", "surat pemesanan dikirim", "bagian gudang menyiapkan rak"),
    ("tekanan pipa utama melemah", "katup cadangan dibuka", "jadwal pengisian tandon dipercepat"),
    ("suhu oven melebihi 200 °C", "lampu indikator berkedip", "operator menurunkan pengatur panas"),
    ("kelembapan lumbung naik", "kipas ventilasi aktif", "pengurus memeriksa atap kayu"),
    ("jadwal kereta mengalami keterlambatan", "pengumuman di peron diperbarui", "petugas mengarahkan penumpang transit"),
    ("baterai panel surya penuh", "daya dialihkan ke jaringan cadangan", "meteran ekspor mencatat surplus"),
    ("kualitas air kolam keruh", "filter pasir dicuci ulang", "penambahan air bersih dilakukan"),
    ("antrean loket melebihi 25 orang", "loket tambahan dibuka", "waktu tunggu pelanggan turun"),
    ("kecepatan angin melampaui 50 km/jam", "dermaga wisata ditutup sementara", "kapal kecil ditambatkan di teluk"),
    ("nilai pH tanah terlalu asam", "kapur pertanian ditaburkan", "pengukuran ulang dijadwalkan seminggu kemudian"),
    ("koneksi serat optik terputus", "jalur cadangan satelit aktif", "layanan pesan tetap berjalan"),
    ("volume limbah padat melonjak", "mesin pencacah dijalankan dua shift", "laporan harian dikirim ke pengawas"),
    ("tekanan ban kendaraan turun", "indikator dasbor menyala", "pengemudi berhenti di bengkel terdekat"),
    ("penerangan lorong sekolah redup", "sensor cahaya menyalakan lampu tambahan", "aktivitas baca siswa tetap nyaman"),
    ("kadar oksigen akuarium berkurang", "batu aerasi tambahan dipasang", "gerakan ikan kembali stabil"),
    ("suara mesin pompa terdengar kasar", "jadwal pelumasan dipercepat", "teknisi mengganti bantalan aus"),
    ("daya tampung ruang kelas penuh", "kelas paralel tambahan dibuka", "daftar hadir dibagi dua kelompok"),
    ("berat paket melebihi 10 kg", "kurir memakai troli dorong", "biaya pengiriman dihitung tarif kargo"),
    ("jarak pandang jalan raya berkabut", "lampu kabut dinyalakan", "batas kecepatan diturunkan sementara"),
]

NEG_IMPLIES = [
    ("siswa lolos seleksi administrasi", "mengikuti tes tulis", "mengikuti wawancara"),
    ("pelamar diterima magang", "mengikuti orientasi daring", "menandatangani pakta kerja"),
    ("tim meraih medali emas", "mencapai skor akhir di atas 90", "memenangkan babak tambahan"),
    ("peserta mendapat sertifikat", "menuntaskan modul inti", "mengumpulkan proyek akhir"),
    ("pengunjung masuk ruang arsip", "menunjukkan kartu peneliti", "memakai sarung tangan katun"),
    ("produk lolos uji mutu", "lulus uji ketahanan panas", "lulus uji kelembapan"),
    ("kapal berlayar ke pulau luar", "membawa pelampung standar", "mendapat izin syahbandar"),
    ("mahasiswa lulus praktikum", "hadir minimal 80%", "menyerahkan laporan akhir"),
    ("pelanggan mendapat potongan ongkir", "berbelanja minimal Rp150.000", "memakai kode promo aktif"),
    ("peminjam menerima dana hibah", "memiliki rencana usaha jelas", "lulus peninjauan lapangan"),
    ("relawan bertugas di posko", "mengikuti pelatihan dasar", "mendaftar di koordinator wilayah"),
    ("sekolah meraih predikat hijau", "memiliki bank sampah aktif", "menekan plastik sekali pakai"),
    ("penulis diterbitkan di jurnal", "lulus penyuntingan bahasa", "lulus tinjauan sejawat"),
    ("warga mendapat akses air gratis", "terdaftar di RT setempat", "menggunakan tangki komunal"),
    ("atlet ikut kejuaraan nasional", "lulus batas catatan waktu", "mendapat rekomendasi pelatih"),
]

QUANT_NOUNS = [
    ("buku di rak perpustakaan", "berbahasa Indonesia"),
    ("siswa di kelas tersebut", "membawa kalkulator"),
    ("sepeda di area parkir", "dilengkapi lampu malam"),
    ("produk di etalase utama", "berbahan daur ulang"),
    ("surat di meja administrasi", "ditandatangani kepala bagian"),
    ("komputer di laboratorium", "terhubung ke pencetak warna"),
    ("tanaman di kebun sekolah", "tumbuh di pot tanah liat"),
    ("peserta seminar pagi", "menerima modul cetak"),
    ("lampu di taman kota", "menggunakan tenaga surya"),
    ("keranjang buah di pasar", "berasal dari kebun lokal"),
    ("dokumen di map biru", "memiliki stempel resmi"),
    ("bangku di ruang baca", "berdekatan dengan stopkontak"),
    ("botol minuman di rak dingin", "bebas pemanis buatan"),
    ("kaos tim olahraga", "berukuran besar"),
    ("lukisan di dinding aula", "berbingkai kayu jati"),
    ("jurnal ilmiah di repositori", "tersedia untuk umum"),
]

GROUPS = [
    "siswa kelas XII", "anggota komunitas baca", "peserta pelatihan daring",
    "mahasiswa tingkat pertama", "warga blok timur", "relawan taman kota",
    "karyawan divisi logistik", "pengunjung pameran sains", "guru mata pelajaran sains",
    "anggota koperasi pemuda", "alumni tahun lalu", "penghuni asrama utara",
    "peserta lokakarya desain", "petani kelompok tani", "pengurus OSIS",
]

ITEMS_SHOP = [
    "tas sekolah", "sepatu olahraga", "jaket hujan", "modem internet", "lampu belajar",
    "papan ketik", "headset kabel", "kalkulator ilmiah", "kursi belajar", "ransel gunung",
    "botol termos", "jam tangan", "kipas meja", "blender rumah", "helm standar",
    "meja lipat", "kompor portabel", "lampu darurat", "dispenser mini", "speaker portabel",
]

LIQUIDS = [
    ("larutan sirup", "kadar gula"),
    ("larutan garam", "kadar garam"),
    ("campuran pupuk cair", "kadar nutrisi"),
    ("larutan asam cuka", "kadar asam"),
    ("minuman jus buah", "konsentrasi sari buah"),
    ("cairan pembersih", "kadar zat aktif"),
    ("campuran kopi susu", "kadar susu"),
    ("larutan antiseptik", "kadar bahan aktif"),
]

def fmt_rp(n: int) -> str:
    return "Rp" + f"{int(n):,}".replace(",", ".")

def fmt_num(x: float | int) -> str:
    if isinstance(x, int) or abs(x - round(x)) < 1e-9:
        return str(int(round(x)))
    return f"{x:.2f}".rstrip("0").rstrip(".").replace(".", ",")

def fmt_frac(f: Fraction) -> str:
    if f.denominator == 1:
        return str(f.numerator)
    return f"$\\frac{{{f.numerator}}}{{{f.denominator}}}$"

class _SkipCandidate(Exception):
    pass


def make_sc_options(correct_text: str, distractors: list[str], feedback_map: dict[str, str], rng: random.Random):
    seen = {correct_text}
    uniq_d = []
    for d in distractors:
        if d not in seen:
            seen.add(d)
            uniq_d.append(d)
    if len(uniq_d) < 4:
        raise _SkipCandidate("colliding distractors")
    picked_d = uniq_d[:4]
    all_items = [(correct_text, True, "")] + [(d, False, feedback_map.get(d, "Hasil tidak sesuai dengan perhitungan atau aturan logika yang tepat.")) for d in picked_d]
    rng.shuffle(all_items)
    letters = ["A", "B", "C", "D", "E"]
    options = []
    key = "A"
    opt_fb = {}
    for ltr, (txt, is_ok, fb) in zip(letters, all_items):
        options.append({"id": ltr, "text": txt})
        if is_ok:
            key = ltr
        else:
            opt_fb[ltr] = fb
    return options, key, opt_fb

def base_q(qid, subtest, shard_id, topic, comps, diff, qtype, stim_content, prompt, answer_key, hints, concept, steps,
           options=None, opt_fb=None, columns=None, statements=None, stmt_fb=None,
           svg=None, table=None, sub_type=None, input_placeholder=None, acceptable_answers=None, family=""):
    stim = {"type": "text", "content": stim_content}
    if svg:
        stim["type"] = "text_svg"
        stim["svg"] = svg
    if table:
        stim["type"] = "text_table"
        stim["table"] = table
    if len(hints) < 2:
        assert "Opsi " not in concept, f"Hint leak in {qid}: {concept}"
        hints = [*hints, f"Prinsip kunci: {concept}"]
    exp = {"concept": concept, "steps": steps}
    if qtype == "complex_table":
        exp["statement_feedback"] = stmt_fb
    elif qtype in ("single_choice", "multi_select"):
        exp["option_feedback"] = opt_fb
    q = {
        "id": qid,
        "pack_id": f"drill-{subtest}",
        "pack_title": f"Bank Drill {subtest.upper()} (Terverifikasi)",
        "drill_shard_id": shard_id,
        "family": family,
        "version": 1,
        "status": "published",
        "type": qtype,
        "subtest_id": subtest,
        "topic_id": topic,
        "competency_ids": comps,
        "difficulty_editorial": diff,
        "stimulus": stim,
        "prompt": prompt,
        "answer_key": answer_key,
        "hints": hints,
        "explanation": exp,
        "source": {"type": "parametric_verified", "reference": "Generator Parametrik Ruang Belajar (Verifikasi Python)"},
        "license": "CC-BY-SA-4.0",
        "review": {"author": "generator-ruangbelajar", "reviewer": "verifikasi-python", "reviewed_at": "2026-12-24"},
    }
    if sub_type:
        q["sub_type"] = sub_type
    if qtype in ("single_choice", "multi_select"):
        q["options"] = options
    elif qtype == "complex_table":
        q["columns"] = columns
        q["statements"] = [{"id": s, "text": t} for s, t in statements]
    elif qtype == "short_answer":
        if input_placeholder:
            q["input_placeholder"] = input_placeholder
        if acceptable_answers:
            q["acceptable_answers"] = acceptable_answers
    return q

# ==============================================================================
# PU GENERATORS (target: 3,770)
# ==============================================================================
def gen_pu_syllogism_tollens(idx, rng):
    p, q_s, r = CAUSAL_PAIRS[idx % len(CAUSAL_PAIRS)]
    day = ["pagi ini", "siang ini", "sore ini", "kemarin", "pekan ini", "malam ini"][idx % 6]
    loc = TOWNS[(idx * 3) % len(TOWNS)]
    unit_id = (idx // len(CAUSAL_PAIRS)) + 1
    stim = f"Pada fasilitas di kawasan {loc} (unit #{unit_id}), jika {p}, maka {q_s}. Jika {q_s}, maka {r}. Tercatat {day}, tidak benar bahwa {r}."
    correct = f"Tidak benar bahwa {p}."
    dists = [
        f"Tetap benar bahwa {q_s}, tetapi sistem mengabaikannya.",
        f"Semua unit di {loc} mengalami gangguan permanen.",
        f"Hanya unit #{unit_id} yang sedang diperbaiki.",
        f"Jika {p}, maka unit #{unit_id} pasti ditutup.",
    ]
    res = make_sc_options(correct, dists, {
        dists[0]: f"Bertentangan dengan premis kedua: jika {q_s}, maka {r}.",
        dists[1]: "Premis tidak menyebut unit lain mengalami gangguan permanen.",
        dists[2]: "Status perbaikan unit tidak disebutkan dalam premis.",
        dists[3]: "Penutupan unit adalah asumsi di luar premis.",
    }, rng)
    opts, key, fb = res
    return dict(
        topic="pu-logika-deduktif", comps=["pu-deduktif"], diff="dasar", qtype="single_choice",
        stim_content=stim, prompt="Simpulan yang **PASTI benar** berdasarkan premis tersebut adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Rangkai implikasi $P \\to Q$ dan $Q \\to R$ menjadi $P \\to R$.", "Terapkan modus tollens pada fakta $\\neg R$."],
        concept="Silogisme hipotetis digabung modus tollens: $(P \\to Q) \\land (Q \\to R) \\land \\neg R \\Rightarrow \\neg P$.",
        steps=[f"Fakta $\\neg R$ (tidak benar bahwa {r}) mematahkan $Q$, lalu mematahkan $P$ (Opsi {key})."],
        family="pu_syllogism_tollens"
    )

def gen_pu_contrapositive(idx, rng):
    p, q_s, _ = CAUSAL_PAIRS[(idx * 5) % len(CAUSAL_PAIRS)]
    unit = (idx % 90) + 10
    tag = f"sesi uji ke-{unit}"
    stim = f"Pada {tag}: \"Jika {p}, maka {q_s}.\""
    correct = f"Jika tidak benar bahwa {q_s}, maka tidak benar bahwa {p}."
    dists = [
        f"Jika tidak benar bahwa {p}, maka tidak benar bahwa {q_s}.",
        f"Jika {q_s}, maka {p}.",
        f"Benar bahwa {p} dan tidak benar bahwa {q_s}.",
        f"Jika {q_s}, maka tidak benar bahwa {p}.",
    ]
    opts, key, fb = make_sc_options(correct, dists, {
        dists[0]: "Ini bentuk invers ($\\neg P \\to \\neg Q$), tidak ekuivalen dengan implikasi awal.",
        dists[1]: "Ini bentuk konvers ($Q \\to P$), tidak ekuivalen dengan implikasi awal.",
        dists[2]: "Ini justru bentuk negasi ($P \\land \\neg Q$), bukan ekuivalensi.",
        dists[3]: "Berlawanan dengan syarat implikasi awal.",
    }, rng)
    return dict(
        topic="pu-logika-deduktif", comps=["pu-deduktif"], diff="dasar", qtype="single_choice",
        stim_content=stim, prompt="Pernyataan manakah yang secara logika **ekuivalen** dengan pernyataan tersebut?",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Ubah $P \\to Q$ menjadi kontraposisinya: $\\neg Q \\to \\neg P$.", "Jangan tertukar dengan konvers ($Q \\to P$) atau invers ($\\neg P \\to \\neg Q$)."],
        concept="Kontraposisi selalu memiliki nilai kebenaran sama persis dengan implikasi aslinya: $P \\to Q \\equiv \\neg Q \\to \\neg P$.",
        steps=[f"Balik posisi dan ingkari kedua klausa: jika tidak benar bahwa {q_s}, maka tidak benar bahwa {p} (Opsi {key})."],
        family="pu_contrapositive"
    )

def gen_pu_neg_implies_demorgan(idx, rng):
    p, q_s, r = NEG_IMPLIES[idx % len(NEG_IMPLIES)]
    cohort = 2020 + (idx % 30) + ((idx // 450) * 30)
    sub = GROUPS[(idx * 7) % len(GROUPS)]
    stim = f"Pada program #{cohort} bagi {sub}: \"Jika {p}, maka ia {q_s} atau {r}.\""
    correct = f"Subjek {p}, tetapi tidak {q_s} dan tidak {r}."
    dists = [
        f"Subjek tidak {p} atau tidak {q_s}.",
        f"Jika subjek tidak {p}, maka ia tidak {q_s} dan tidak {r}.",
        f"Subjek {p}, serta ia {q_s}.",
        f"Subjek tidak {q_s} atau tidak {r}.",
    ]
    opts, key, fb = make_sc_options(correct, dists, {
        dists[0]: "Negasi implikasi selalu berupa konjungsi (DAN), bukan disjungsi (ATAU).",
        dists[1]: "Ini menyerupai invers, bukan negasi.",
        dists[2]: "Pernyataan ini justru selaras dengan implikasi semula.",
        dists[3]: "Tidak menyertakan syarat bahwa premis depan benar terjadi.",
    }, rng)
    return dict(
        topic="pu-logika-deduktif", comps=["pu-deduktif"], diff="menengah", qtype="single_choice",
        stim_content=stim, prompt="Ingkaran (negasi) yang tepat dari pernyataan tersebut adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["$\\neg(P \\to (Q \\lor R)) \\equiv P \\land \\neg(Q \\lor R)$.", "Terapkan De Morgan: $\\neg(Q \\lor R) \\equiv \\neg Q \\land \\neg R$."],
        concept="Negasi implikasi $P \\to S$ adalah $P \\land \\neg S$; dengan De Morgan, ingkaran 'atau' menjadi 'dan'.",
        steps=[f"Bagian depan ($P$) tetap benar, lalu kedua pilihan belakang diingkari dengan kata 'dan' (Opsi {key})."],
        family="pu_neg_implies_demorgan"
    )

def gen_pu_quantifier_neg(idx, rng):
    noun, pred = QUANT_NOUNS[idx % len(QUANT_NOUNS)]
    tag = f"blok {chr(65 + (idx % 26))}-{idx // 26 + 1}"
    stim = f"Pada {tag}, diketahui pernyataan: \"Tidak benar bahwa semua {noun} bersifat {pred}.\""
    correct = f"Ada minimal satu {noun} yang tidak {pred}."
    dists = [
        f"Tidak ada satu pun {noun} yang {pred}.",
        f"Semua {noun} pasti tidak {pred}.",
        f"Hanya tepat satu {noun} yang {pred}.",
        f"Sebagian besar {noun} pasti tidak {pred}.",
    ]
    opts, key, fb = make_sc_options(correct, dists, {
        dists[0]: "Terlalu kuat; masih mungkin sebagian besar memenuhi sifat tersebut.",
        dists[1]: "Sama dengan klaim universal negatif yang melampaui negasi.",
        dists[2]: "Jumlah pasti satu tidak dapat dipastikan.",
        dists[3]: "'Sebagian/ada' dalam logika berarti minimal satu, bukan mayoritas.",
    }, rng)
    return dict(
        topic="pu-logika-deduktif", comps=["pu-deduktif"], diff="dasar", qtype="single_choice",
        stim_content=stim, prompt="Pernyataan yang **setara** dengan kalimat tersebut adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Negasi dari 'semua $x$ adalah $P$' ialah 'ada $x$ yang bukan $P$'."],
        concept="Hukum negasi kuantor: $\\neg(\\forall x, P(x)) \\equiv \\exists x, \\neg P(x)$.",
        steps=[f"Untuk membantah klaim 'semua', cukup terdapat minimal satu {noun} yang tidak {pred} (Opsi {key})."],
        family="pu_quantifier_neg"
    )

def gen_pu_categorical(idx, rng):
    club, req = CLUBS[idx % len(CLUBS)]
    grp = GROUPS[(idx * 3 + 1) % len(GROUPS)]
    yr = 2021 + (idx // (len(CLUBS) * 2)) % 20
    city = TOWNS[(idx * 2) % len(TOWNS)]
    stim = f"Di sekolah {city} angkatan {yr}, semua anggota {club} {req}. Sebagian {grp} adalah anggota {club}."
    correct = f"Sebagian {grp} {req}."
    dists = [
        f"Semua {grp} {req}.",
        f"Semua yang {req} pasti anggota {club}.",
        f"Tidak ada anggota {club} yang bukan {grp}.",
        f"Semua {grp} bukan anggota {club}.",
    ]
    opts, key, fb = make_sc_options(correct, dists, {
        dists[0]: "Premis kedua hanya mencakup sebagian kelompok.",
        dists[1]: "Membalik premis universal (kesalahan konvers).",
        dists[2]: "Tidak ada pembatasan keanggotaan klub hanya untuk kelompok tersebut.",
        dists[3]: "Bertentangan langsung dengan premis kedua.",
    }, rng)
    return dict(
        topic="pu-logika-deduktif", comps=["pu-deduktif"], diff="dasar", qtype="single_choice",
        stim_content=stim, prompt="Simpulan yang **PASTI benar** adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Fokus pada irisan antara {grp} dan anggota {club}."],
        concept="Silogisme kategoris 'Semua A adalah B' dan 'Sebagian C adalah A' menghasilkan 'Sebagian C adalah B'.",
        steps=[f"Irisan {grp} yang masuk {club} otomatis memenuhi sifat {req} (Opsi {key})."],
        family="pu_categorical"
    )

def gen_pu_disjunctive(idx, rng):
    n1, n2, n3 = rng.sample(NAMES, 3)
    days = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]
    d = days[idx % 6]
    task = ["piket laboratorium", "rapat anggaran", "liputan acara", "cek inventaris", "sesi evaluasi", "penjagaan stan"][(idx // 6) % 6]
    stim = f"Pada {task} hari {d} (regu #{idx % 50 + 1}), minimal satu dari {n1} atau {n2} wajib hadir. Jika {n2} hadir, maka {n3} juga hadir. Ternyata pada {d} tersebut, {n3} tidak hadir."
    correct = f"{n1} pasti hadir."
    dists = [
        f"{n2} hadir tetapi {n1} tidak hadir.",
        f"Baik {n1} maupun {n2} tidak hadir.",
        f"{n3} pasti hadir menggantikan {n1}.",
        f"Jadwal {task} dibatalkan seluruhnya.",
    ]
    opts, key, fb = make_sc_options(correct, dists, {
        dists[0]: f"Jika {n2} hadir, {n3} seharusnya ikut hadir (kontradiksi).",
        dists[1]: "Melanggar syarat minimal satu dari keduanya wajib hadir.",
        dists[2]: f"Fakta menyatakan {n3} tidak hadir.",
        dists[3]: "Premis tidak menyatakan pembatalan.",
    }, rng)
    return dict(
        topic="pu-analitik-argumen", comps=["pu-deduktif"], diff="menengah", qtype="single_choice",
        stim_content=stim, prompt="Manakah simpulan yang **PASTI benar**?",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Gunakan modus tollens: {n3} tidak hadir $\\Rightarrow$ {n2} tidak hadir.", "Lalu terapkan silogisme disjungtif."],
        concept="Silogisme disjungtif: $(A \\lor B) \\land \\neg B \\Rightarrow A$.",
        steps=[f"Karena {n3} tidak hadir maka {n2} tidak hadir. Agar syarat minimal terpenuhi, {n1} pasti hadir (Opsi {key})."],
        family="pu_disjunctive"
    )

def gen_pu_ordering(idx, rng):
    # Brute-force guaranteed UNIQUE permutation of 5 items
    people = rng.sample(NAMES, 5)
    a, b, c, d, e = people
    # Choose one deterministic unique template pattern randomized over seat 1..5
    variant = idx % 3
    if variant == 0:
        # d fixed at 2, b immediately right of e, e != 1, a left of c, e left of c -> unique (a,d,e,b,c)
        sols = [p for p in permutations(people) if p[1] == d and p.index(b) == p.index(e) + 1 and p.index(e) != 0 and p.index(a) < p.index(c) and p.index(e) < p.index(c)]
        assert len(sols) == 1
        rules = [
            f"{d} menempati urutan ke-2.",
            f"{b} tepat di sebelah kanan (sesudah) {e}.",
            f"{e} tidak berada di urutan ke-1.",
            f"{a} berada di kiri {c}, dan {e} juga berada di kiri {c}.",
        ]
    elif variant == 1:
        # a fixed at 4, c immediately left of b, e left of c, d right of a -> unique (e,c,b,a,d)
        sols = [p for p in permutations(people) if p[3] == a and p.index(c) + 1 == p.index(b) and p.index(e) < p.index(c) and p.index(d) > p.index(a)]
        assert len(sols) == 1
        rules = [
            f"{a} menempati urutan ke-4.",
            f"{c} tepat di sebelah kiri (sebelum) {b}.",
            f"{e} berada di kiri {c}.",
            f"{d} berada di kanan {a}.",
        ]
    else:
        # e fixed at 3, a fixed left of e and d left of a (so {d,a} in 1,2), b immediately left of c (in 4,5) -> unique (d,a,e,b,c)
        sols = [p for p in permutations(people) if p[2] == e and p.index(d) < p.index(a) < p.index(e) and p.index(b) + 1 == p.index(c)]
        assert len(sols) == 1
        rules = [
            f"{e} menempati urutan ke-3.",
            f"{d} berada di kiri {a}, dan {a} berada di kiri {e}.",
            f"{b} tepat di sebelah kiri (sebelum) {c}.",
        ]
    sol = sols[0]
    ask_pos = idx % 5  # 0..4
    correct = sol[ask_pos]
    ctx_word = ["antrean loket", "urutan presentasi", "deret bangku ujian", "jadwal giliran jaga", "rak penyimpanan arsip"][(idx // 3) % 5]
    stim = f"Lima peserta ({', '.join(people)}) disusun berurutan dari posisi 1 sampai 5 pada {ctx_word} dengan syarat:\n" + "\n".join(f"- {r}" for r in rules)
    dists = [p for p in people if p != correct]
    opts, key, fb = make_sc_options(correct, dists, {p: f"Pada susunan tunggal {' – '.join(sol)}, {p} berada di posisi ke-{sol.index(p)+1}." for p in dists}, rng)
    return dict(
        topic="pu-analitik-argumen", comps=["pu-deduktif"], diff="lanjut", qtype="single_choice",
        stim_content=stim, prompt=f"Siapakah yang menempati **posisi ke-{ask_pos + 1}**?",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Tempatkan peserta yang posisinya sudah tetap terlebih dahulu.", "Sisakan ruang berurutan untuk pasangan yang harus berdampingan."],
        concept="Penalaran analitik urutan menghasilkan susunan tunggal ketika syarat posisi dikombinasikan secara konsisten.",
        steps=[f"Satu-satunya urutan yang memenuhi semua syarat: **{' – '.join(sol)}**.", f"Posisi ke-{ask_pos + 1} ditempati oleh {correct} (Opsi {key})."],
        family="pu_ordering"
    )

def gen_pu_seq_level2(idx, rng):
    a1 = rng.randint(1, 25)
    d1 = rng.randint(2, 9)
    inc = rng.randint(1, 5)
    seq = [a1]
    for k in range(5):
        seq.append(seq[-1] + d1 + k * inc)
    ans = seq[-1] + d1 + 5 * inc
    assert ans == seq[-1] + (seq[-1] - seq[-2]) + inc
    stim = f"Perhatikan barisan bilangan berikut:\n$${', \\; '.join(map(str, seq))}, \\; \\ldots$$"
    if idx % 4 == 0:
        return dict(
            topic="pu-logika-deduktif", comps=["pu-induktif-kuantitatif"], diff="menengah", qtype="short_answer",
            stim_content=stim, prompt="Tentukan suku ketujuh (bilangan berikutnya) pada barisan tersebut!",
            answer_key=str(ans), input_placeholder=f"Contoh: {ans}", acceptable_answers=[str(ans)],
            hints=["Hitung selisih antarsuku berurutan lalu amati pertambahan selisihnya."],
            concept="Barisan aritmetika tingkat dua memiliki selisih tingkat pertama yang bertambah konstan.",
            steps=[f"Selisih: {', '.join(str(seq[i+1]-seq[i]) for i in range(5))}, berikutnya {d1+5*inc}.", f"${seq[-1]} + {d1+5*inc} = {ans}$."],
            family="pu_seq_level2"
        )
    dists = [str(ans - inc), str(ans + inc), str(seq[-1] + d1 + 3 * inc), str(ans + 2 * inc)]
    opts, key, fb = make_sc_options(str(ans), dists, {d: f"Beda terakhir yang dipakai tidak mengikuti pertambahan $+{inc}$." for d in dists}, rng)
    return dict(
        topic="pu-logika-deduktif", comps=["pu-induktif-kuantitatif"], diff="dasar", qtype="single_choice",
        stim_content=stim, prompt="Bilangan berikutnya pada barisan tersebut adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Selisih antarsuku berurutan membentuk barisan aritmetika dengan beda tetap $+{inc}$."],
        concept="Barisan aritmetika tingkat dua: selisih berikutnya = selisih sebelumnya + beda tingkat kedua.",
        steps=[f"Selisih terakhir = {seq[-1]-seq[-2]}, berikutnya = {d1+5*inc}.", f"${seq[-1]} + {d1+5*inc} = {ans}$ (Opsi {key})."],
        family="pu_seq_level2"
    )

def gen_pu_seq_alt(idx, rng):
    a = rng.randint(2, 30)
    da = rng.randint(2, 8)
    b = rng.randint(20, 60)
    db = -rng.randint(2, 7)
    seq = [a, b, a + da, b + db, a + 2 * da, b + 2 * db]
    ans = a + 3 * da
    stim = f"Perhatikan barisan selang-seling berikut:\n$${', \\; '.join(map(str, seq))}, \\; \\ldots$$"
    dists = [str(b + 3 * db), str(ans + 1), str(ans - da), str(ans + da)]
    opts, key, fb = make_sc_options(str(ans), dists, {
        str(b + 3 * db): "Itu suku ke-8 (posisi genap), bukan suku ke-7.",
    }, rng)
    return dict(
        topic="pu-logika-deduktif", comps=["pu-induktif-kuantitatif"], diff="menengah", qtype="single_choice",
        stim_content=stim, prompt="Suku ketujuh barisan tersebut adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Pisahkan suku posisi ganjil (1, 3, 5, 7) dari posisi genap (2, 4, 6)."],
        concept="Barisan larik memadukan dua pola terpisah pada indeks ganjil dan indeks genap.",
        steps=[f"Posisi ganjil bertambah $+{da}$: {a}, {a+da}, {a+2*da}, {ans} (Opsi {key})."],
        family="pu_seq_alt"
    )

def gen_pu_seq_rec(idx, rng):
    a1 = rng.randint(1, 7)
    k = rng.choice([2, 3])
    c = rng.choice([-3, -2, -1, 1, 2, 3, 4])
    seq = [a1]
    for _ in range(4):
        seq.append(seq[-1] * k + c)
    if len(set(seq)) < 4 or seq[-1] > 900 or seq[-1] < -200:
        return None
    ans = seq[-1] * k + c
    stim = f"Perhatikan pola bilangan rekursif berikut:\n$${', \\; '.join(map(str, seq))}, \\; \\ldots$$"
    dists = [str(seq[-1] * k), str(ans - c if c != 0 else ans + 2), str(ans + k), str(seq[-1] * k - c if c != 0 else ans - 2)]
    opts, key, fb = make_sc_options(str(ans), dists, {}, rng)
    return dict(
        topic="pu-logika-deduktif", comps=["pu-induktif-kuantitatif"], diff="menengah", qtype="single_choice",
        stim_content=stim, prompt="Bilangan berikutnya yang mengikuti pola adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Uji aturan perkalian diikuti penjumlahan/pengurangan konstan: $U_{{n+1}} = {k} U_n {'+' if c >= 0 else ''}{c}$."],
        concept="Barisan linear rekursif menerapkan pengali tetap dan penambah tetap tiap langkah.",
        steps=[f"${seq[-1]} \\times {k} {'+' if c >= 0 else ''}{c} = {ans}$ (Opsi {key})."],
        family="pu_seq_rec"
    )

def gen_pu_matrix_svg(idx, rng):
    rule = idx % 3
    rows = []
    for _ in range(3):
        a = rng.randint(2, 9)
        b = rng.randint(2, 9)
        if rule == 0:
            c = a * b + a
            desc = "a \\times (b + 1)"
        elif rule == 1:
            c = a * a + b
            desc = "a^2 + b"
        else:
            c = (a + b) * 2
            desc = "2(a + b)"
        rows.append((a, b, c))
    ans = rows[2][2]
    svg = (
        '<svg viewBox="0 0 260 144" role="img" aria-label="Matriks pola bilangan 3x3" style="max-width:260px;height:auto;">'
        '<rect width="260" height="144" rx="8" fill="#ffffff"/>'
        '<g stroke="#1e293b" stroke-width="1.6" fill="#f8fafc">'
        '<rect x="35" y="16" width="60" height="36"/><rect x="95" y="16" width="60" height="36"/><rect x="155" y="16" width="60" height="36" fill="#eff6ff"/>'
        '<rect x="35" y="52" width="60" height="36"/><rect x="95" y="52" width="60" height="36"/><rect x="155" y="52" width="60" height="36" fill="#eff6ff"/>'
        '<rect x="35" y="88" width="60" height="36"/><rect x="95" y="88" width="60" height="36"/><rect x="155" y="88" width="60" height="36" fill="#fef3c7"/>'
        '</g>'
        '<g font-size="14" font-weight="700" text-anchor="middle" fill="#1e293b">'
        f'<text x="65" y="39">{rows[0][0]}</text><text x="125" y="39">{rows[0][1]}</text><text x="185" y="39">{rows[0][2]}</text>'
        f'<text x="65" y="75">{rows[1][0]}</text><text x="125" y="75">{rows[1][1]}</text><text x="185" y="75">{rows[1][2]}</text>'
        f'<text x="65" y="111">{rows[2][0]}</text><text x="125" y="111">{rows[2][1]}</text><text x="185" y="111" fill="#b45309">?</text>'
        '</g></svg>'
    )
    if idx % 2 == 0:
        return dict(
            topic="pu-logika-deduktif", comps=["pu-induktif-kuantitatif"], diff="lanjut", qtype="short_answer",
            stim_content="Setiap baris pada matriks $3 \\times 3$ berikut memakai aturan aritmetika yang sama untuk menghasilkan kolom ketiga.",
            prompt="Nilai pengganti tanda **?** adalah ....", answer_key=str(ans),
            input_placeholder=f"Contoh: {ans}", acceptable_answers=[str(ans)], svg=svg,
            hints=[f"Uji rumus kolom ketiga sebagai fungsi dari kolom pertama ($a$) dan kedua ($b$)."],
            concept=f"Pola konsisten pada setiap baris: $c = {desc}$.",
            steps=[f"Baris 1: ${rows[0][0]}, {rows[0][1]} \\to {rows[0][2]}$; Baris 2: ${rows[1][0]}, {rows[1][1]} \\to {rows[1][2]}$.", f"Baris 3: ${ans}$."],
            family="pu_matrix_svg"
        )
    dists = [str(ans + rows[2][0]), str(abs(ans - rows[2][1]) + 1), str(rows[2][0] * rows[2][1]), str(ans + 3)]
    opts, key, fb = make_sc_options(str(ans), dists, {}, rng)
    return dict(
        topic="pu-logika-deduktif", comps=["pu-induktif-kuantitatif"], diff="lanjut", qtype="single_choice",
        stim_content="Amati matriks $3 \\times 3$ berikut. Setiap baris mengikuti aturan aritmetika yang sama.",
        prompt="Nilai pengganti tanda **?** adalah ....", answer_key=key, options=opts, opt_fb=fb, svg=svg,
        hints=["Uji aturan yang bekerja pada baris pertama dan kedua sekaligus."],
        concept=f"Pola baris matriks: $c = {desc}$.",
        steps=[f"Baris 3 dengan pola ${desc}$ menghasilkan ${ans}$ (Opsi {key})."],
        family="pu_matrix_svg"
    )

def gen_pu_table_yield(idx, rng):
    towns = rng.sample(TOWNS, 4)
    # Generate strictly distinct integer yields per hectare
    yields = rng.sample(range(4, 14), 4)
    areas = [rng.randint(2, 7) for _ in range(4)]
    totals = [y * a for y, a in zip(yields, areas)]
    best_i = yields.index(max(yields))
    table = {
        "headers": ["Desa", "Luas Lahan (ha)", "Total Panen (ton)"],
        "rows": [[towns[i], str(areas[i]), str(totals[i])] for i in range(4)],
    }
    correct = f"Desa {towns[best_i]}"
    dists = [f"Desa {towns[i]}" for i in range(4) if i != best_i] + ["Semua desa sama tinggi"]
    opts, key, fb = make_sc_options(correct, dists, {
        f"Desa {towns[i]}": f"Produktivitasnya {totals[i]}/{areas[i]} = {yields[i]} ton/ha, lebih rendah dari {yields[best_i]} ton/ha."
        for i in range(4) if i != best_i
    }, rng)
    return dict(
        topic="pu-analitik-argumen", comps=["pu-induktif-kuantitatif"], diff="menengah", qtype="single_choice",
        stim_content="Tabel berikut memuat luas lahan dan total panen empat desa.",
        prompt="Desa manakah yang memiliki **produktivitas** (ton per hektare) **tertinggi**?",
        answer_key=key, options=opts, opt_fb=fb, table=table,
        hints=["Bagi total panen dengan luas lahan untuk setiap desa."],
        concept="Produktivitas = Total panen ÷ Luas lahan.",
        steps=[", ".join(f"{towns[i]}: {yields[i]}" for i in range(4)) + f" → tertinggi {correct} (Opsi {key})."],
        family="pu_table_yield"
    )

def gen_pu_discount_compare(idx, rng):
    item = ITEMS_SHOP[idx % len(ITEMS_SHOP)]
    d1 = rng.choice([10, 15, 20, 25, 30])
    d2 = rng.choice([5, 10, 15, 20])
    single = d1 + d2
    eff_a = 100 - (100 - d1) * (100 - d2) / 100
    diff_pct = single - eff_a
    correct = f"Toko B lebih murah {fmt_num(diff_pct)}% dari harga awal."
    dists = [
        "Harga akhir di Toko A dan Toko B sama persis.",
        f"Toko A lebih murah {fmt_num(diff_pct)}% dari harga awal.",
        f"Diskon efektif Toko A sebesar {fmt_num(single + diff_pct)}%.",
        f"Harga akhir di Toko A sebesar {fmt_num(100 - single)}% dari harga awal.",
    ]
    opts, key, fb = make_sc_options(correct, dists, {
        dists[0]: "Diskon bertingkat selalu menghasilkan diskon efektif lebih kecil daripada penjumlahan langsung.",
        dists[1]: "Terbalik; Toko B memberi diskon tunggal lebih besar.",
    }, rng)
    return dict(
        topic="pu-analitik-argumen", comps=["pu-induktif-kuantitatif"], diff="dasar", qtype="single_choice",
        stim_content=f"Untuk harga awal {item} yang sama, Toko A memberi diskon bertingkat **{d1}% lalu {d2}%**, sedangkan Toko B memberi diskon tunggal **{single}%**.",
        prompt="Simpulan perbandingan harga akhir yang benar adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Uji dengan harga awal 100: Toko A = $(1-d_1)(1-d_2) \\times 100$."],
        concept="Diskon bertingkat tidak dijumlahkan langsung; persentase bayar = $(1-d_1)(1-d_2)$.",
        steps=[f"Diskon efektif Toko A = {fmt_num(eff_a)}%, Toko B = {single}% → selisih {fmt_num(diff_pct)}% lebih murah di Toko B (Opsi {key})."],
        family="pu_discount_compare"
    )

def gen_pu_inverse_work(idx, rng):
    w1 = rng.randint(3, 12)
    t2 = rng.randint(3, 14)
    k = rng.randint(2, 6)
    # Choose w2 so w1*t1 = w2*t2 with clean ints: set w2 != w1
    w2 = w1 + rng.choice([2, 3, 4, 6])
    lcm = math.lcm(w1, w2)
    work = lcm * rng.randint(1, 3)
    t1 = work // w1
    t2_exact = work // w2
    if t1 > 40 or t2_exact > 40 or t1 == t2_exact:
        return None
    dists = [str(t2_exact - 1), str(t2_exact + 1), str(t2_exact + 2), str(int(round(t1 * w2 / w1)))]
    opts, key, fb = make_sc_options(f"{t2_exact} hari", [f"{d} hari" for d in dists if int(d) > 0], {}, rng) if len({d for d in dists if int(d) > 0 and d != str(t2_exact)}) >= 4 else (None, None, None)
    if opts is None:
        return None
    return dict(
        topic="pu-analitik-argumen", comps=["pu-induktif-kuantitatif"], diff="dasar", qtype="single_choice",
        stim_content=f"Suatu pekerjaan pengecatan dapat diselesaikan **{w1} pekerja** dalam **{t1} hari** dengan laju kerja sama.",
        prompt=f"Berapa hari waktu penyelesaian jika dikerjakan **{w2} pekerja**?",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Gunakan perbandingan berbalik nilai: $n_1 \\cdot t_1 = n_2 \\cdot t_2$."],
        concept="Semakin banyak pekerja dengan laju sama, semakin singkat waktu selesai ($n \\times t$ konstan).",
        steps=[f"Total beban kerja = ${w1} \\times {t1} = {work}$ hari-orang.", f"$t_2 = {work} \\div {w2} = {t2_exact}$ hari (Opsi {key})."],
        family="pu_inverse_work"
    )

def gen_pu_ratio_split(idx, rng):
    r1, r2, r3 = rng.sample(range(2, 9), 3)
    unit = rng.randint(5, 35)
    total = (r1 + r2 + r3) * unit
    diff_ca = abs(r3 - r1) * unit
    ctx = ["paket buku", "bibit tanaman", "lembar kertas", "kotak makanan", "masker medis", "botol air"][idx % 6]
    dists = [str(r1 * unit), str(r2 * unit), str(r3 * unit), str(diff_ca + unit)]
    opts, key, fb = make_sc_options(f"{diff_ca} {ctx}", [f"{d} {ctx}" for d in dists], {}, rng)
    return dict(
        topic="pu-analitik-argumen", comps=["pu-induktif-kuantitatif"], diff="dasar", qtype="single_choice",
        stim_content=f"Sebanyak **{total} {ctx}** dibagikan ke pos A, B, dan C dengan rasio ${r1} : {r2} : {r3}$.",
        prompt=f"Selisih jumlah {ctx} yang diterima pos C dan pos A adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"1 bagian = {total} ÷ ({r1}+{r2}+{r3}) = {unit}."],
        concept="Selisih proporsi = $\\frac{|r_C - r_A|}{r_A + r_B + r_C} \\times \\text{Total}$.",
        steps=[f"Total rasio = {r1+r2+r3}, 1 bagian = {unit}.", f"Selisih = $|{r3}-{r1}| \\times {unit} = {diff_ca}$ {ctx} (Opsi {key})."],
        family="pu_ratio_split"
    )

def gen_pu_price_recover(idx, rng):
    r_pct, drop_pct = rng.choice([(25, 20), (100, 50), (20, 16.67), (60, 37.5), (50, 33.33), (25, 20), (150, 60), (40, 28.57)])
    item = ITEMS_SHOP[idx % len(ITEMS_SHOP)]
    if r_pct not in (25, 100, 60, 150):
        # Generate arbitrary exact integer recovery pair? Use r = 100*k/(100-k) where drop=k clean
        k = rng.choice([10, 20, 30, 40, 50, 60])
        # drop by k% -> must rise by k/(100-k)
        rise_frac = Fraction(k, 100 - k) * 100
        if rise_frac.denominator != 1:
            r_pct, drop_pct = 25, 20
        else:
            stim = f"Harga sebuah {item} (kode #{idx}) **turun {k}%**. Agar kembali ke harga semula, berapa persen kenaikan yang diperlukan dari harga baru?"
            ans = int(rise_frac)
            dists = [f"{k}%", f"{ans + 5}%", f"{max(5, ans - 5)}%", f"{ans + 10}%"]
            opts, key, fb = make_sc_options(f"{ans}%", dists, {f"{k}%": "Basis harga baru lebih kecil dari harga awal."}, rng)
            return dict(
                topic="pu-analitik-argumen", comps=["pu-induktif-kuantitatif"], diff="menengah", qtype="single_choice",
                stim_content=stim, prompt="Persentase kenaikan yang tepat adalah ....",
                answer_key=key, options=opts, opt_fb=fb,
                hints=[f"Uji harga awal 100 → turun menjadi {100-k}."],
                concept="Pemulihan setelah turun $d$ adalah $\\frac{d}{1-d}$.",
                steps=[f"$({k}) \\div ({100-k}) \\times 100\\% = {ans}\\%$ (Opsi {key})."],
                family="pu_price_recover"
            )
    ans = int(drop_pct)
    base = rng.choice([100000, 200000, 250000, 400000, 500000, 800000, 1000000])
    new_p = int(base * (100 + r_pct) // 100)
    stim = f"Harga sebuah {item} awalnya {fmt_rp(base)}, lalu **naik {r_pct}%** menjadi {fmt_rp(new_p)}."
    dists = [f"{r_pct}%", f"{ans + 5}%", f"{max(5, ans - 5)}%", f"{ans + 10}%"]
    opts, key, fb = make_sc_options(f"{ans}%", dists, {f"{r_pct}%": "Salah memakai basis harga awal, bukan harga baru."}, rng)
    return dict(
        topic="pu-analitik-argumen", comps=["pu-induktif-kuantitatif"], diff="menengah", qtype="single_choice",
        stim_content=stim, prompt="Berapa persen penurunan dari harga **baru** agar kembali ke harga awal?",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Hitung selisih {fmt_rp(new_p - base)} dibagi harga baru {fmt_rp(new_p)}."],
        concept="Persentase penurunan dihitung terhadap harga terbaru: $\\frac{\\text{baru}-\\text{awal}}{\\text{baru}} \\times 100\\%$.",
        steps=[f"({fmt_rp(new_p - base)} ÷ {fmt_rp(new_p)}) × 100% = {ans}% (Opsi {key})."],
        family="pu_price_recover"
    )

def gen_pu_mixture(idx, rng):
    liq, label = LIQUIDS[idx % len(LIQUIDS)]
    v1 = rng.randint(2, 8)
    v2 = rng.randint(2, 8)
    c1 = rng.randint(10, 35)
    c2 = rng.randint(c1 + 5, 75)
    if (v1 * c1 + v2 * c2) % (v1 + v2) != 0:
        return None
    ans = (v1 * c1 + v2 * c2) // (v1 + v2)
    simple_avg = (c1 + c2) / 2
    if abs(simple_avg - ans) < 0.1:
        return None
    dists = [f"{fmt_num(simple_avg)}%", f"{ans - 2}%", f"{ans + 2}%", f"{ans + 4}%"]
    opts, key, fb = make_sc_options(f"{ans}%", dists, {f"{fmt_num(simple_avg)}%": "Jebakan rata-rata sederhana tanpa bobot volume."}, rng)
    return dict(
        topic="pu-analitik-argumen", comps=["pu-induktif-kuantitatif"], diff="menengah", qtype="single_choice",
        stim_content=f"Sebanyak **{v1} liter** {liq} dengan {label} **{c1}%** dicampur dengan **{v2} liter** {liq} dengan {label} **{c2}%**.",
        prompt=f"Berapa {label} pada larutan campuran tersebut?",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Gunakan rata-rata berbobot: $\\frac{{{v1}\\cdot{c1} + {v2}\\cdot{c2}}}{{{v1}+{v2}}}$."],
        concept="Konsentrasi campuran merupakan rata-rata berbobot terhadap volume masing-masing wadah.",
        steps=[f"$({v1}\\times{c1} + {v2}\\times{c2}) \\div ({v1}+{v2}) = {v1*c1+v2*c2} \\div {v1+v2} = {ans}\\%$ (Opsi {key})."],
        family="pu_mixture"
    )

def gen_pu_complex_logic(idx, rng):
    p, q_s, r = CAUSAL_PAIRS[(idx * 3 + 2) % len(CAUSAL_PAIRS)]
    nm = NAMES[idx % len(NAMES)]
    s_id = (idx % 99) + 1
    stim = f"Catatan evaluasi #{s_id} ({nm}): Apabila {p}, maka {q_s}. Apabila tidak benar bahwa {q_s}, maka sistem aman. Siang ini terpantau tidak benar bahwa {q_s}."
    return dict(
        topic="pu-logika-deduktif", comps=["pu-deduktif"], diff="menengah", qtype="complex_table",
        stim_content=stim, prompt="Tentukan status kebenaran setiap simpulan berikut (**Pasti Benar** atau **Tidak Pasti Benar**).",
        answer_key={"s1": "Pasti Benar", "s2": "Pasti Benar", "s3": "Tidak Pasti Benar"},
        columns=["Pasti Benar", "Tidak Pasti Benar"],
        statements=[
            ("s1", f"Tidak benar bahwa {p}."),
            ("s2", "Sistem berada dalam kondisi aman."),
            ("s3", f"Pada malam hari nanti, {r}."),
        ],
        stmt_fb={
            "s1": "Benar lewat modus tollens pada implikasi pertama.",
            "s2": "Benar lewat modus ponens pada implikasi kedua.",
            "s3": "Kondisi malam hari nanti belum disebutkan dalam premis.",
        },
        hints=["Cocokkan fakta 'tidak benar bahwa Q' ke masing-masing premis secara terpisah."],
        concept="Evaluasi majemuk memisahkan simpulan deduktif pasti dari prediksi tanpa dasar premis.",
        steps=["s1: Modus tollens → Pasti Benar.", "s2: Modus ponens → Pasti Benar.", "s3: Tidak ada informasi jadwal malam → Tidak Pasti Benar."],
        family="pu_complex_logic"
    )

# ==============================================================================
# PK GENERATORS (target: 3,000)
# ==============================================================================
def gen_pk_spldv(idx, rng):
    a1 = rng.randint(1, 5)
    b1 = rng.randint(1, 5)
    a2 = rng.randint(1, 5)
    b2 = rng.randint(-5, -1)
    if a1 * b2 - a2 * b1 == 0:
        return None
    x = rng.randint(-4, 10)
    y = rng.randint(-4, 10)
    c1 = a1 * x + b1 * y
    c2 = a2 * x + b2 * y
    px = rng.randint(1, 5)
    py = rng.randint(1, 5)
    ans = px * x + py * y
    sign_b2 = f"- {abs(b2)}"
    stim = f"Diketahui sistem persamaan linear:\n$${a1}x + {b1}y = {c1}$$\n$${a2}x {sign_b2}y = {c2}$$"
    if idx % 3 == 0:
        return dict(
            topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="dasar", qtype="short_answer",
            stim_content=stim, prompt=f"Nilai dari ${px}x + {py}y$ adalah ....",
            answer_key=str(ans), input_placeholder=f"Contoh: {ans}", acceptable_answers=[str(ans)],
            hints=["Eliminasi $x$ atau $y$ untuk memperoleh solusi unik $(x, y)$."],
            concept="Eliminasi/substitusi SPLDV non-singular menentukan nilai unik pasangan $(x, y)$.",
            steps=[f"Solusi sistem: $x = {x}, y = {y}$.", f"${px}({x}) + {py}({y}) = {ans}$."],
            family="pk_spldv"
        )
    dists = [str(ans + px), str(ans - py), str(px * y + py * x), str(ans + 2)]
    opts, key, fb = make_sc_options(str(ans), dists, {}, rng)
    return dict(
        topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="dasar", qtype="single_choice",
        stim_content=stim, prompt=f"Nilai dari ${px}x + {py}y$ adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Eliminasi salah satu variabel lalu substitusi balik."],
        concept="Penyelesaian SPLDV determinan tak nol memberikan nilai unik $x$ dan $y$.",
        steps=[f"$x = {x}, y = {y} \\Rightarrow {px}x + {py}y = {ans}$ (Opsi {key})."],
        family="pk_spldv"
    )

def gen_pk_vieta(idx, rng):
    r1 = rng.randint(-6, 9)
    r2 = rng.randint(-6, 9)
    if r1 == 0 or r2 == 0:
        return None
    b = -(r1 + r2)
    c = r1 * r2
    ans = r1**2 + r2**2
    b_str = f"+ {b}x" if b > 0 else (f"- {abs(b)}x" if b < 0 else "")
    c_str = f"+ {c}" if c > 0 else f"- {abs(c)}"
    stim = f"Akar-akar persamaan kuadrat $x^2 {b_str} {c_str} = 0$ adalah $p$ dan $q$."
    dists = [str((r1 + r2)**2), str(ans + c), str(abs(r1**2 - r2**2)), str(ans - 2)]
    opts, key, fb = make_sc_options(str(ans), dists, {str((r1+r2)**2): "Ini nilai $(p+q)^2$, belum dikurangi $2pq$."}, rng)
    return dict(
        topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="menengah", qtype="single_choice",
        stim_content=stim, prompt="Nilai dari $p^2 + q^2$ adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Gunakan $p + q = -b$ dan $pq = c$, lalu $p^2 + q^2 = (p+q)^2 - 2pq$."],
        concept="Identitas simetri akar kuadrat melalui teorema Vieta.",
        steps=[f"$p+q = {r1+r2}, pq = {c} \\Rightarrow p^2+q^2 = {(r1+r2)**2} - 2({c}) = {ans}$ (Opsi {key})."],
        family="pk_vieta"
    )

def gen_pk_func_comp(idx, rng):
    a = rng.choice([-3, -2, 2, 3, 4, 5])
    b = rng.randint(-7, 7)
    c = rng.choice([1, 2])
    d = rng.randint(-5, 5)
    x0 = rng.randint(-3, 5)
    gx0 = c * x0 * x0 + d
    ans = a * gx0 + b
    dists = [str(c * (a * x0 + b)**2 + d), str(gx0), str(ans + a), str(ans - b if b != 0 else ans + 3)]
    opts, key, fb = make_sc_options(str(ans), dists, {str(c * (a * x0 + b)**2 + d): "Urutan komposisi terbalik (menghitung $g(f(x_0))$)."}, rng)
    b_s = f"+ {b}" if b >= 0 else f"- {abs(b)}"
    d_s = f"+ {d}" if d >= 0 else f"- {abs(d)}"
    return dict(
        topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="dasar", qtype="single_choice",
        stim_content=f"Diketahui fungsi $f(x) = {a}x {b_s}$ dan $g(x) = {'' if c == 1 else c}x^2 {d_s}$.",
        prompt=f"Nilai dari $(f \\circ g)({x0})$ adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Hitung $g({x0})$ terlebih dahulu, lalu substitusikan hasilnya ke $f$."],
        concept="Komposisi fungsi $(f \\circ g)(x) = f(g(x))$ dikerjakan dari dalam ke luar.",
        steps=[f"$g({x0}) = {gx0}$, lalu $f({gx0}) = {ans}$ (Opsi {key})."],
        family="pk_func_comp"
    )

def gen_pk_matrix_det(idx, rng):
    a, b, c, d = [rng.randint(-5, 7) for _ in range(4)]
    det = a * d - b * c
    if det == 0:
        return None
    k = rng.choice([2, 3, -2])
    ans = (k * k) * det
    assert (k * a) * (k * d) - (k * b) * (k * c) == ans
    stim = f"Diketahui matriks $A = \\begin{{pmatrix}} {a} & {b} \\\\ {c} & {d} \\end{{pmatrix}}$."
    dists = [str(k * det), str(det), str((k**3) * det), str(-ans)]
    opts, key, fb = make_sc_options(str(ans), dists, {
        str(k * det): f"Salah memakai $k \\det(A)$; untuk matriks $2 \\times 2$ berlaku $k^2 \\det(A)$.",
        str(det): "Ini baru $\\det(A)$, belum dikalikan $k^2$.",
    }, rng)
    return dict(
        topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="menengah", qtype="single_choice",
        stim_content=stim, prompt=f"Nilai $\\det({k}A)$ adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Untuk matriks $2 \\times 2$, $\\det(kA) = k^2 \\det(A)$."],
        concept="Perkalian skalar matriks ordo $n \\times n$ memangkatkan skalar dengan $n$: $\\det(kA) = k^n \\det(A)$.",
        steps=[f"$\\det(A) = ({a})({d}) - ({b})({c}) = {det}$.", f"$\\det({k}A) = ({k})^2 \\times ({det}) = {ans}$ (Opsi {key})."],
        family="pk_matrix_det"
    )

def gen_pk_modulo(idx, rng):
    mod = rng.choice([5, 7, 9, 11])
    base = rng.choice([2, 3, 4, 5, 6, 7])
    if math.gcd(base, mod) != 1:
        return None
    exp = rng.randint(101, 2099)
    ans = pow(base, exp, mod)
    if idx % 2 == 0:
        return dict(
            topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="lanjut", qtype="short_answer",
            stim_content=f"Tinjau sisa pembagian perpangkatan bilangan ${base}^n$ oleh ${mod}$.",
            prompt=f"Sisa pembagian ${base}^{{{exp}}}$ oleh ${mod}$ adalah ....",
            answer_key=str(ans), input_placeholder=f"Contoh: {ans}", acceptable_answers=[str(ans)],
            hints=[f"Cari pangkat terkecil $k$ sehingga sisa ${base}^k$ dibagi ${mod}$ bernilai $1$."],
            concept="Aritmetika modular memanfaatkan siklus berulang dari sisa perpangkatan.",
            steps=[f"Perhitungan langsung modular: sisa ${base}^{{{exp}}}$ dibagi ${mod}$ adalah ${ans}$."],
            family="pk_modulo"
        )
    dists = [str((ans + i) % mod) for i in range(1, 5)]
    opts, key, fb = make_sc_options(str(ans), dists, {}, rng)
    return dict(
        topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="lanjut", qtype="single_choice",
        stim_content=f"Perhatikan pola sisa pembagian ${base}^n$ oleh ${mod}$.",
        prompt=f"Sisa pembagian ${base}^{{{exp}}}$ oleh ${mod}$ adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Daftar sisa ${base}^1, {base}^2, \\ldots$ dibagi ${mod}$ sampai menemukan pola berulang."],
        concept="Siklus sisa perpangkatan modulo menyederhanakan eksponen besar.",
        steps=[f"Menggunakan periodisitas sisa, diperoleh sisa = ${ans}$ (Opsi {key})."],
        family="pk_modulo"
    )

def gen_pk_arith_series(idx, rng):
    a = rng.randint(1, 20)
    d = rng.randint(2, 9)
    n = rng.randint(8, 22)
    un = a + (n - 1) * d
    sn = n * (a + un) // 2
    assert sn == sum(a + i * d for i in range(n))
    dists = [str(sn - d), str(sn + d), str(un), str(sn + n)]
    opts, key, fb = make_sc_options(str(sn), dists, {str(un): f"Itu baru suku ke-{n} ($U_{{{n}}}$), bukan jumlah $S_{{{n}}}$."}, rng)
    return dict(
        topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="dasar", qtype="single_choice",
        stim_content=f"Suatu barisan aritmetika memiliki suku pertama $a = {a}$ dan beda $b = {d}$.",
        prompt=f"Jumlah ${n}$ suku pertama ($S_{{{n}}}$) adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Hitung $U_{{{n}}} = a + {n-1}b$, lalu $S_{{{n}}} = \\frac{{{n}}}{{2}}(a + U_{{{n}}})$."],
        concept="Rumus jumlah deret aritmetika: $S_n = \\frac{n}{2}(2a + (n-1)b)$.",
        steps=[f"$U_{{{n}}} = {un}$, sehingga $S_{{{n}}} = \\frac{{{n}}}{{2}}({a} + {un}) = {sn}$ (Opsi {key})."],
        family="pk_arith_series"
    )

def gen_pk_venn(idx, rng):
    total = rng.randint(30, 80)
    neither = rng.randint(2, 12)
    union = total - neither
    both = rng.randint(4, min(20, union - 4))
    only_a = rng.randint(2, union - both - 2)
    only_b = union - both - only_a
    na = only_a + both
    nb = only_b + both
    assert na + nb - both + neither == total
    s1, s2 = rng.sample(["basket", "futsal", "musik", "renang", "catur", "tari", "robotik", "debat"], 2)
    dists = [str(both + neither), str(max(1, both - 2)), str(both + 2), str(only_a)]
    opts, key, fb = make_sc_options(str(both), dists, {str(both+neither): "Lupa mengurangi siswa yang tidak gemar keduanya."}, rng)
    return dict(
        topic="pk-aljabar-statistika-inti", comps=["pk-geometri-statistika"], diff="dasar", qtype="single_choice",
        stim_content=f"Dari {total} siswa, {na} gemar {s1}, {nb} gemar {s2}, dan {neither} tidak gemar keduanya.",
        prompt="Banyak siswa yang gemar **kedua** kegiatan tersebut adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["$|A \\cap B| = |A| + |B| - (\\text{Total} - \\text{tidak keduanya})$."],
        concept="Prinsip inklusi-eksklusi dua himpunan.",
        steps=[f"$|A \\cap B| = {na} + {nb} - ({total} - {neither}) = {both}$ (Opsi {key})."],
        family="pk_venn"
    )

def gen_pk_tri_alt_svg(idx, rng):
    triples = [(3, 4, 5), (6, 8, 10), (5, 12, 13), (8, 15, 17), (9, 12, 15), (12, 16, 20), (15, 20, 25), (10, 24, 26), (7, 24, 25), (18, 24, 30)]
    ab, bc, ac = triples[idx % len(triples)]
    scale = rng.randint(1, 5)
    ab *= scale; bc *= scale; ac *= scale
    t_frac = Fraction(ab * bc, ac)
    t_val = float(t_frac)
    t_str = fmt_num(t_val)
    svg = (
        '<svg viewBox="0 0 230 155" role="img" aria-label="Segitiga siku-siku dengan garis tinggi ke hipotenusa" style="max-width:250px;height:auto;">'
        '<rect width="230" height="155" rx="8" fill="#ffffff"/>'
        '<polygon points="45,25 45,125 185,125" fill="#eff6ff" stroke="#1e293b" stroke-width="2.2"/>'
        '<polyline points="45,113 57,113 57,125" fill="none" stroke="#1e293b" stroke-width="1.6"/>'
        '<line x1="45" y1="125" x2="96" y2="62" stroke="#dc2626" stroke-width="2" stroke-dasharray="4 3"/>'
        f'<text x="20" y="79" font-size="11" fill="#0f766e" font-weight="600">{ab}</text>'
        f'<text x="112" y="142" font-size="11" fill="#0f766e" font-weight="600">{bc}</text>'
        f'<text x="122" y="70" font-size="11" fill="#1e293b" font-weight="600">{ac}</text>'
        '<text x="72" y="102" font-size="11" fill="#dc2626" font-weight="700">t</text>'
        '</svg>'
    )
    if t_frac.denominator == 1:
        dists = [str(int(t_val) + 2), str(max(1, int(t_val) - 2)), str(ac // 2), str(int(t_val) + 4)]
        opts, key, fb = make_sc_options(f"{int(t_val)} cm", [f"{d} cm" for d in dists], {}, rng)
    else:
        dists = [f"{fmt_num(t_val + 0.6)} cm", f"{fmt_num(max(0.5, t_val - 0.6))} cm", f"{fmt_num(ac / 2)} cm", f"{fmt_num(t_val + 1.2)} cm"]
        opts, key, fb = make_sc_options(f"{t_str} cm", dists, {}, rng)
    return dict(
        topic="pk-geometri-kecukupan-data", comps=["pk-geometri-statistika"], diff="menengah", qtype="single_choice",
        stim_content=f"Segitiga siku-siku memiliki kaki-kaki ${ab}$ cm dan ${bc}$ cm serta sisi miring ${ac}$ cm.",
        prompt="Panjang garis tinggi $t$ yang ditarik ke sisi miring adalah ....",
        answer_key=key, options=opts, opt_fb=fb, svg=svg,
        hints=[f"Samakan dua cara menghitung luas: $\\frac{{1}}{{2}}({ab})({bc}) = \\frac{{1}}{{2}}({ac})t$."],
        concept="Kekekalan luas segitiga siku-siku memberi $t = \\frac{ab \\cdot bc}{ac}$.",
        steps=[f"$t = \\frac{{{ab} \\times {bc}}}{{{ac}}} = {t_str}$ cm (Opsi {key})."],
        family="pk_tri_alt_svg"
    )

def gen_pk_sq_circle_svg(idx, rng):
    k = rng.randint(1, 150)
    r = 7 * k
    s = 2 * r
    sq = s * s
    circ = 22 * 7 * k * k  # (22/7) * (7k)^2 = 154 k^2
    assert sq - circ == 42 * k * k
    ans = sq - circ
    svg = (
        '<svg viewBox="0 0 210 170" role="img" aria-label="Persegi dengan lingkaran dalam menyinggung keempat sisi" style="max-width:220px;height:auto;">'
        '<rect width="210" height="170" rx="8" fill="#ffffff"/>'
        '<rect x="45" y="18" width="120" height="120" fill="#cbd5e1" stroke="#1e293b" stroke-width="2.2"/>'
        '<circle cx="105" cy="78" r="60" fill="#ffffff" stroke="#0f766e" stroke-width="2.2"/>'
        f'<text x="105" y="156" text-anchor="middle" font-size="11" fill="#1e293b" font-weight="600">s = {s} cm</text>'
        f'<text x="132" y="74" font-size="11" fill="#dc2626" font-weight="600">r = {r}</text>'
        '</svg>'
    )
    return dict(
        topic="pk-geometri-kecukupan-data", comps=["pk-geometri-statistika"], diff="dasar", qtype="short_answer",
        stim_content=f"Lingkaran berjari-jari $r = {r}$ cm menyinggung keempat sisi persegi bersisi $s = {s}$ cm ($\\pi = \\frac{{22}}{{7}}$).",
        prompt="Luas daerah abu-abu di luar lingkaran namun di dalam persegi adalah .... (cm²)",
        answer_key=str(ans), input_placeholder=f"Contoh: {ans}", acceptable_answers=[str(ans)], svg=svg,
        hints=[f"Luas persegi = ${s}^2$, luas lingkaran = $\\frac{{22}}{{7}} \\times {r}^2$."],
        concept="Luas daerah arsir = Luas persegi − Luas lingkaran dalam.",
        steps=[f"${sq} - {circ} = {ans}$ cm²."],
        family="pk_sq_circle_svg"
    )

def gen_pk_parallel_svg(idx, rng):
    x_ans = rng.randint(12, 48)
    a1 = rng.randint(2, 4)
    a2 = rng.randint(1, 3)
    # (a1*x + b1) + (a2*x + b2) = 180, both angles strictly in (25, 155)
    tot_a = a1 + a2
    rem = 180 - tot_a * x_ans
    b1 = rng.randint(-15, 25)
    b2 = rem - b1
    ang1 = a1 * x_ans + b1
    ang2 = a2 * x_ans + b2
    if not (25 < ang1 < 155 and 25 < ang2 < 155 and ang1 != ang2):
        return None
    l1 = f"{a1}x {'+' if b1 >= 0 else '-'} {abs(b1)}"
    l2 = f"{a2}x {'+' if b2 >= 0 else '-'} {abs(b2)}"
    svg = (
        '<svg viewBox="0 0 250 140" role="img" aria-label="Dua garis sejajar dipotong transversal" style="max-width:260px;height:auto;">'
        '<rect width="250" height="140" rx="8" fill="#ffffff"/>'
        '<line x1="20" y1="45" x2="230" y2="45" stroke="#1e293b" stroke-width="2.2"/>'
        '<line x1="20" y1="100" x2="230" y2="100" stroke="#1e293b" stroke-width="2.2"/>'
        '<line x1="80" y1="12" x2="175" y2="128" stroke="#0f766e" stroke-width="2.2"/>'
        f'<text x="122" y="38" font-size="11" fill="#dc2626" font-weight="600">({l1})°</text>'
        f'<text x="157" y="93" font-size="11" fill="#1d4ed8" font-weight="600">({l2})°</text>'
        '</svg>'
    )
    dists = [str(x_ans - 5), str(x_ans + 5), str(x_ans + 10), str(max(2, x_ans - 3))]
    opts, key, fb = make_sc_options(str(x_ans), dists, {}, rng)
    return dict(
        topic="pk-geometri-kecukupan-data", comps=["pk-geometri-statistika"], diff="menengah", qtype="single_choice",
        stim_content=f"Dua garis sejajar dipotong garis transversal membentuk sepasang sudut sepihak yang saling berpelurus: $({l1})^\\circ$ dan $({l2})^\\circ$.",
        prompt="Nilai $x$ adalah ....", answer_key=key, options=opts, opt_fb=fb, svg=svg,
        hints=[f"Jumlahkan kedua sudut menjadi $180^\\circ$."],
        concept="Sudut dalam sepihak pada dua garis sejajar berjumlah $180^\\circ$.",
        steps=[f"${tot_a}x {'+' if rem >= 0 else '-'} {abs(rem)} = 180 \\Rightarrow x = {x_ans}$ (Opsi {key})."],
        family="pk_parallel_svg"
    )

def gen_pk_pq(idx, rng):
    pq_opts = [
        ("A", "Kuantitas P lebih besar daripada Q"),
        ("B", "Kuantitas Q lebih besar daripada P"),
        ("C", "Kuantitas P sama dengan Q"),
        ("D", "Informasi tidak cukup untuk memutuskan hubungan P dan Q"),
        ("E", "Hubungan P dan Q tidak terdefinisi dalam bilangan real"),
    ]
    kind = idx % 3
    if kind == 0:
        d = rng.randint(2, 12)
        ab = rng.randint(3, 25)
        p_val = d * d + 2 * ab
        q_val = p_val + rng.choice([-4, -2, 0, 2, 4])
        ans = "A" if p_val > q_val else ("B" if q_val > p_val else "C")
        stim = f"Diketahui $(a - b)^2 = {d*d}$ dan $ab = {ab}$.\n- $P = a^2 + b^2$\n- $Q = {q_val}$"
        steps = [f"$P = (a-b)^2 + 2ab = {d*d} + 2({ab}) = {p_val}$.", f"Bandingkan dengan $Q = {q_val}$ → Opsi {ans}."]
    elif kind == 1:
        n1 = rng.randint(3, 9)
        mean = rng.randint(5, 20)
        vals = [rng.randint(mean - 4, mean + 4) for _ in range(n1 - 1)]
        x_val = mean * n1 - sum(vals)
        q_val = x_val + rng.choice([-3, 0, 3])
        ans = "A" if x_val > q_val else ("B" if q_val > x_val else "C")
        stim = f"Data $\\{{{', '.join(map(str, vals))}, x\\}}$ memiliki rata-rata ${mean}$.\n- $P = x$\n- $Q = {q_val}$"
        steps = [f"Total = ${n1} \\times {mean} = {n1*mean}$, maka $x = {x_val}$.", f"Bandingkan dengan $Q = {q_val}$ → Opsi {ans}."]
    else:
        c = rng.randint(2, 10)
        # x^2 = c^2 -> P = x, Q = c -> D! (since x can be +c or -c)
        ans = "D"
        stim = f"Bilangan real $x$ memenuhi $x^2 = {c*c}$.\n- $P = x$\n- $Q = {c}$"
        steps = [f"$x$ bisa bernilai ${c}$ ($P = Q$) atau $-{c}$ ($P < Q$), sehingga tidak cukup menentukan hubungan (Opsi D)."]
    opts = [{"id": k, "text": v} for k, v in pq_opts]
    fb = {k: ("Berlawanan dengan hasil perbandingan." if k != "D" else "Nilai P dapat dihitung atau tidak unik sesuai syarat.") for k, _ in pq_opts if k != ans}
    return dict(
        topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="menengah", qtype="single_choice",
        sub_type="perbandingan_pq", stim_content=stim, prompt="Manakah hubungan yang benar antara $P$ dan $Q$?",
        answer_key=ans, options=opts, opt_fb=fb,
        hints=["Sederhanakan nilai $P$ berdasarkan syarat soal, periksa apakah ada lebih dari satu kemungkinan nilai."],
        concept="Perbandingan kuantitas P vs Q menuntut kepastian di seluruh kemungkinan nilai variabel.",
        steps=steps, family="pk_pq"
    )

def gen_pk_kd(idx, rng):
    kd_opts = [
        ("A", "Pernyataan (1) SAJA cukup, tetapi (2) SAJA tidak cukup."),
        ("B", "Pernyataan (2) SAJA cukup, tetapi (1) SAJA tidak cukup."),
        ("C", "DUA pernyataan BERSAMA-SAMA cukup, tetapi SATU saja tidak cukup."),
        ("D", "Pernyataan (1) SAJA cukup dan (2) SAJA cukup."),
        ("E", "Pernyataan (1) dan (2) tidak cukup."),
    ]
    kind = idx % 3
    if kind == 0:
        a, b = rng.randint(2, 5), rng.randint(1, 5)
        m_val = rng.randint(2, 12)
        c = rng.randint(10, 40)
        mult = rng.choice([2, 3])
        ans = "A"
        stim = f"Berapakah nilai $k$ jika ${a}k - {b}m = {c}$?\n\n(1) $m = {m_val}$\n(2) ${a*mult}k - {b*mult}m = {c*mult}$"
        steps = [f"(1) Substitusi $m={m_val}$ memberi nilai $k$ tunggal (cukup).", f"(2) Hanya kelipatan ${mult}\\times$ persamaan awal (tidak cukup) → Opsi A."]
    elif kind == 1:
        # Rectangle area from perimeter + diagonal
        triples = [(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (6, 8, 10), (9, 12, 15), (12, 16, 20)]
        l, w, d = triples[idx % len(triples)]
        sc = rng.randint(1, 10)
        l *= sc; w *= sc; d *= sc
        perim = 2 * (l + w)
        ans = "C"
        stim = f"Berapakah luas suatu persegi panjang?\n\n(1) Kelilingnya ${perim}$ cm.\n(2) Panjang diagonalnya ${d}$ cm."
        steps = [f"(1) dan (2) masing-masing tidak cukup. Bersama-sama: $2lw = ({l+w})^2 - {d}^2 \\Rightarrow lw = {l*w}$ cm² (Opsi C)."]
    else:
        c = rng.randint(2, 15)
        ans = "E"
        stim = f"Apakah hasil kali $xy > {c}$ untuk bilangan real $x, y$?\n\n(1) $x + y > {c}$\n(2) $x^2 y > 0$"
        steps = [f"Dari (2) hanya diketahui $y > 0$ dan $x \\neq 0$; tanda $x$ bisa negatif sehingga $xy$ bisa negatif (Tidak) maupun $> {c}$ (Ya). Opsi E."]
    opts = [{"id": k, "text": v} for k, v in kd_opts]
    fb = {k: "Tidak sesuai analisis kecukupan masing-masing pernyataan." for k, _ in kd_opts if k != ans}
    return dict(
        topic="pk-geometri-kecukupan-data", comps=["pk-aljabar-bilangan", "pk-geometri-statistika"], diff="lanjut", qtype="single_choice",
        sub_type="kecukupan_data", stim_content=stim, prompt="Putuskan apakah pernyataan (1) dan (2) cukup untuk menjawab pertanyaan!",
        answer_key=ans, options=opts, opt_fb=fb,
        hints=["Uji (1) secara terpisah, uji (2) secara terpisah, baru gabungkan jika keduanya belum cukup."],
        concept="Kecukupan data menentukan apakah nilai/status pertanyaan terkunci secara tunggal.",
        steps=steps, family="pk_kd"
    )

def gen_pk_prob_balls(idx, rng):
    r = rng.randint(3, 9)
    b = rng.randint(2, 8)
    g = rng.randint(1, 6)
    tot = r + b + g
    f = Fraction(math.comb(r, 2), math.comb(tot, 2))
    ans = fmt_frac(f)
    wr_rep = Fraction(r * r, tot * tot)
    dists = [fmt_frac(wr_rep), fmt_frac(Fraction(r, tot)), fmt_frac(Fraction(math.comb(b, 2), math.comb(tot, 2))), fmt_frac(Fraction(r * b, math.comb(tot, 2)))]
    opts, key, fb = make_sc_options(ans, dists, {fmt_frac(wr_rep): "Keliru memakai pengembalian bola."}, rng)
    if opts is None:
        return None
    return dict(
        topic="pk-geometri-kecukupan-data", comps=["pk-geometri-statistika"], diff="menengah", qtype="single_choice",
        stim_content=f"Sebuah kotak berisi **{r} bola merah**, **{b} bola biru**, dan **{g} bola hijau**. Dua bola diambil sekaligus tanpa pengembalian.",
        prompt="Peluang terambilnya **kedua bola berwarna merah** adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Hitung $\\frac{{{r}}}{{{tot}}} \\times \\frac{{{r-1}}}{{{tot-1}}}$."],
        concept="Pengambilan tanpa pengembalian mengurangi ruang sampel pada tarikan kedua.",
        steps=[f"$P(\\text{{MM}}) = \\frac{{{r}}}{{{tot}}} \\times \\frac{{{r-1}}}{{{tot-1}}} =$ {ans} (Opsi {key})."],
        family="pk_prob_balls"
    )

def gen_pk_abs_multi(idx, rng):
    a = rng.choice([1, 2, 3])
    center = rng.randint(-4, 6)
    rad = rng.randint(2, 5)
    b = a * center
    c = a * rad
    lo, hi = center - rad, center + rad
    candidates = sorted(rng.sample(range(lo - 3, hi + 4), 5))
    valid = [x for x in candidates if abs(a * x - b) <= c]
    if len(valid) < 2 or len(valid) == 5:
        return None
    letters = ["A", "B", "C", "D", "E"]
    opts = [{"id": ltr, "text": f"${x}$"} for ltr, x in zip(letters, candidates)]
    keys = [ltr for ltr, x in zip(letters, candidates) if abs(a * x - b) <= c]
    fb = {ltr: (f"$|{a}({x}) - ({b})| = {abs(a*x-b)} \\leq {c}$ (memenuhi)." if abs(a*x-b) <= c else f"$|{a}({x}) - ({b})| = {abs(a*x-b)} > {c}$ (tidak memenuhi).") for ltr, x in zip(letters, candidates)}
    b_s = f"- {b}" if b >= 0 else f"+ {abs(b)}"
    return dict(
        topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="menengah", qtype="multi_select",
        stim_content=f"Diketahui pertidaksamaan nilai mutlak $|{'' if a==1 else a}x {b_s}| \\leq {c}$.",
        prompt="Pilih **semua** nilai $x$ yang memenuhi pertidaksamaan tersebut!",
        answer_key=keys, options=opts, opt_fb=fb,
        hints=[f"Ubah menjadi $-{c} \\leq {'' if a==1 else a}x {b_s} \\leq {c}$."],
        concept="Penyelesaian $|u| \\leq c$ setara dengan interval tertutup $-c \\leq u \\leq c$.",
        steps=[f"Interval solusi: ${lo} \\leq x \\leq {hi}$ → pilihan tepat: {', '.join(keys)}."],
        family="pk_abs_multi"
    )

def gen_pk_geom_table(idx, rng):
    r1 = rng.randint(1, 6)
    r2 = r1 + rng.randint(1, 5)
    # (x - r1)(x - r2) = x^2 - (r1+r2)x + r1*r2
    b = -(r1 + r2)
    c = r1 * r2
    sym = Fraction(r1 + r2, 2)
    ymin = float((sym - r1) * (sym - r2))
    wrong_min = ymin - 1
    return dict(
        topic="pk-aljabar-statistika-inti", comps=["pk-aljabar-bilangan"], diff="menengah", qtype="complex_table",
        stim_content=f"Diberikan fungsi kuadrat $f(x) = x^2 - {r1+r2}x + {c}$.",
        prompt="Tentukan kebenaran setiap pernyataan berikut (**Benar** atau **Salah**).",
        answer_key={"s1": "Benar", "s2": "Salah", "s3": "Benar"},
        columns=["Benar", "Salah"],
        statements=[
            ("s1", f"Grafik memotong sumbu-$x$ di $({r1}, 0)$ dan $({r2}, 0)$."),
            ("s2", f"Nilai minimum fungsi adalah ${fmt_num(wrong_min)}$."),
            ("s3", f"Sumbu simetri parabola adalah garis $x = {fmt_num(float(sym))}$."),
        ],
        stmt_fb={
            "s1": f"Benar, $(x-{r1})(x-{r2}) = 0$.",
            "s2": f"Salah, nilai minimumnya adalah $f({fmt_num(float(sym))}) = {fmt_num(ymin)}$.",
            "s3": f"Benar, $x = \\frac{{{r1}+{r2}}}{{2}} = {fmt_num(float(sym))}$.",
        },
        hints=["Faktorkan $f(x)$ untuk akar dan hitung rata-rata akar untuk sumbu simetri."],
        concept="Akar, sumbu simetri, dan nilai ekstrem parabola.",
        steps=[f"s1 Benar, s3 Benar, s2 Salah (minimum={fmt_num(ymin)})."],
        family="pk_geom_table"
    )

def gen_pk_comb(idx, rng):
    n = rng.randint(6, 15)
    k = rng.choice([2, 3])
    ans = math.comb(n, k)
    dists = [str(math.perm(n, k)), str(ans + n), str(max(1, ans - n)), str(ans + k)]
    opts, key, fb = make_sc_options(str(ans), dists, {str(math.perm(n, k)): "Keliru memakai permutasi (urutan diperhatikan)."}, rng)
    return dict(
        topic="pk-geometri-kecukupan-data", comps=["pk-geometri-statistika"], diff="dasar", qtype="single_choice",
        stim_content=f"Dari **{n} kandidat** yang tersedia, akan dipilih **{k} perwakilan** tanpa memperhatikan urutan jabatan.",
        prompt="Banyak cara pemilihan yang mungkin adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Gunakan kombinasi $\\binom{{{n}}}{{{k}}}$ karena urutan tidak diperhatikan."],
        concept="Kombinasi: $\\binom{n}{k} = \\frac{n!}{k!(n-k)!}$.",
        steps=[f"$\\binom{{{n}}}{{{k}}} = {ans}$ cara (Opsi {key})."],
        family="pk_comb"
    )

def gen_pk_line_dist(idx, rng):
    triples = [(3, 4, 5), (5, 12, 13), (6, 8, 10), (8, 15, 17), (9, 12, 15), (7, 24, 25)]
    dx, dy, dist = triples[idx % len(triples)]
    x1 = rng.randint(-10, 10)
    y1 = rng.randint(-10, 10)
    sx = rng.choice([-1, 1]); sy = rng.choice([-1, 1])
    x2, y2 = x1 + sx * dx, y1 + sy * dy
    dists = [str(dx + dy), str(dist + 2), str(max(1, dist - 2)), str(abs(dx - dy))]
    opts, key, fb = make_sc_options(str(dist), dists, {str(dx+dy): "Menjumlahkan selisih $|\\Delta x| + |\\Delta y|$, bukan jarak Euclidean."}, rng)
    return dict(
        topic="pk-geometri-kecukupan-data", comps=["pk-geometri-statistika"], diff="dasar", qtype="single_choice",
        stim_content=f"Dua titik berada pada bidang Cartesius di $P({x1}, {y1})$ dan $Q({x2}, {y2})$.",
        prompt="Jarak lurus antara titik $P$ dan $Q$ adalah .... satuan",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Gunakan rumus jarak $\\sqrt{{(\\Delta x)^2 + (\\Delta y)^2}}$."],
        concept="Teorema Pythagoras pada bidang koordinat Cartesius.",
        steps=[f"$\\sqrt{{({dx})^2 + ({dy})^2}} = \\sqrt{{{dist*dist}}} = {dist}$ (Opsi {key})."],
        family="pk_line_dist"
    )

# ==============================================================================
# PM GENERATORS (target: 3,000)
# ==============================================================================
def gen_pm_water_tariff(idx, rng):
    admin = rng.choice([10000, 12000, 15000, 20000, 25000])
    t1 = rng.choice([2500, 3000, 3500, 4000])
    t2 = t1 + rng.choice([1500, 2000, 2500])
    t3 = t2 + rng.choice([2000, 3000, 4000])
    m3 = rng.randint(12, 34)
    bill = admin + min(m3, 10) * t1 + max(0, min(m3 - 10, 10)) * t2 + max(0, m3 - 20) * t3
    table = {
        "headers": ["Kuota Pemakaian", "Tarif / m³"],
        "rows": [["1–10 m³ pertama", fmt_rp(t1)], ["11–20 m³ berikutnya", fmt_rp(t2)], ["Di atas 20 m³", fmt_rp(t3)]],
    }
    town = TOWNS[idx % len(TOWNS)]
    stim = f"PDAM {town} menerapkan biaya admin tetap **{fmt_rp(admin)}** serta tarif progresif berikut."
    if idx % 3 == 0:
        return dict(
            topic="pm-pemodelan-masalah-nyata", comps=["pm-pemodelan-nyata"], diff="menengah", qtype="short_answer",
            stim_content=stim, prompt=f"Jika total tagihan bulan ini **{fmt_rp(bill)}**, berapa m³ air yang digunakan?",
            answer_key=str(m3), input_placeholder=f"Contoh: {m3}", acceptable_answers=[str(m3)], table=table,
            hints=[f"Kurangkan admin {fmt_rp(admin)} lalu kurangkan lapisan kuota 10 m³ secara berurutan."],
            concept="Invers tarif progresif menguraikan sisa biaya tiap lapisan kuota.",
            steps=[f"Pemakaian tepat = ${m3}\\text{{ m}}^3$ (tagihan {fmt_rp(bill)})."],
            family="pm_water_tariff"
        )
    dists = [fmt_rp(admin + m3 * t1), fmt_rp(admin + m3 * t2), fmt_rp(bill + t2), fmt_rp(max(10000, bill - t1))]
    opts, key, fb = make_sc_options(fmt_rp(bill), dists, {fmt_rp(admin+m3*t1): "Keliru mengalikan seluruh volume dengan tarif terendah."}, rng)
    return dict(
        topic="pm-pemodelan-masalah-nyata", comps=["pm-pemodelan-nyata"], diff="dasar", qtype="single_choice",
        stim_content=stim, prompt=f"Total tagihan untuk pemakaian **{m3} m³** adalah ....",
        answer_key=key, options=opts, opt_fb=fb, table=table,
        hints=["Hitung per lapisan: 10 m³ pertama, 10 m³ kedua, dan sisanya di atas 20 m³."],
        concept="Tarif progresif menghitung biaya marginal tiap blok pemakaian.",
        steps=[f"Total = {fmt_rp(admin)} + blok kuota = {fmt_rp(bill)} (Opsi {key})."],
        family="pm_water_tariff"
    )

def gen_pm_pool_tiles(idx, rng):
    L = rng.randint(10, 26)
    W = rng.randint(8, min(18, L - 2))
    pl = L - rng.choice([4, 6])
    pw = W - rng.choice([4, 6])
    if pl <= 2 or pw <= 2:
        return None
    area = L * W - pl * pw
    tile_cm = rng.choice([20, 25, 40, 50])
    tile_m2 = Fraction(tile_cm * tile_cm, 10000)
    tiles_f = Fraction(area, 1) / tile_m2
    if tiles_f.denominator != 1:
        return None
    tiles = int(tiles_f)
    svg = (
        '<svg viewBox="0 0 260 165" role="img" aria-label="Denah taman persegi panjang dengan kolam di tengah" style="max-width:270px;height:auto;">'
        '<rect width="260" height="165" rx="8" fill="#ffffff"/>'
        '<rect x="35" y="20" width="190" height="110" fill="#cbd5e1" stroke="#1e293b" stroke-width="2.2"/>'
        '<rect x="70" y="45" width="120" height="60" fill="#bae6fd" stroke="#0369a1" stroke-width="1.8"/>'
        f'<text x="130" y="79" text-anchor="middle" font-size="11" fill="#0c4a6e" font-weight="700">{pl}m × {pw}m</text>'
        f'<text x="130" y="148" text-anchor="middle" font-size="11" fill="#1e293b" font-weight="600">{L} m</text>'
        f'<text x="18" y="79" text-anchor="middle" font-size="11" fill="#1e293b" font-weight="600">{W} m</text>'
        '</svg>'
    )
    if idx % 2 == 0:
        return dict(
            topic="pm-geometri-peluang-grafik", comps=["pm-geometri-peluang-data"], diff="menengah", qtype="short_answer",
            stim_content=f"Taman ${L}\\text{{ m}} \\times {W}\\text{{ m}}$ memiliki kolam ${pl}\\text{{ m}} \\times {pw}\\text{{ m}}$ di tengah. Area abu-abu dipasang keramik ${tile_cm}\\text{{ cm}} \\times {tile_cm}\\text{{ cm}}$.",
            prompt="Berapa minimal keping keramik yang dibutuhkan?",
            answer_key=str(tiles), input_placeholder=f"Contoh: {tiles}", acceptable_answers=[str(tiles)], svg=svg,
            hints=[f"Luas area = ${L*W} - {pl*pw} = {area}\\text{{ m}}^2$."],
            concept="Jumlah ubin = Luas bidang ÷ Luas 1 ubin dalam satuan sama (m²).",
            steps=[f"Luas 1 ubin = ${fmt_num(float(tile_m2))}\\text{{ m}}^2 \\Rightarrow {area} \\div {fmt_num(float(tile_m2))} = {tiles}$ keping."],
            family="pm_pool_tiles"
        )
    dists = [str(tiles + 20), str(max(10, tiles - 20)), str(int(Fraction(L * W, 1) / tile_m2)), str(tiles + 50)]
    opts, key, fb = make_sc_options(f"{tiles} keping", [f"{d} keping" for d in dists], {}, rng)
    return dict(
        topic="pm-geometri-peluang-grafik", comps=["pm-geometri-peluang-data"], diff="menengah", qtype="single_choice",
        stim_content=f"Taman ${L}\\text{{ m}} \\times {W}\\text{{ m}}$ memiliki kolam ${pl}\\text{{ m}} \\times {pw}\\text{{ m}}$ di tengah. Area abu-abu dipasang keramik ${tile_cm}\\text{{ cm}} \\times {tile_cm}\\text{{ cm}}$.",
        prompt="Banyak keramik minimal yang dibutuhkan adalah ....",
        answer_key=key, options=opts, opt_fb=fb, svg=svg,
        hints=["Ubah ukuran keramik dari cm ke m sebelum menghitung luas satu keping."],
        concept="Konversi satuan luas dan selisih bangun datar.",
        steps=[f"$({L*W} - {pl*pw}) \\div {fmt_num(float(tile_m2))} = {tiles}$ keping (Opsi {key})."],
        family="pm_pool_tiles"
    )

def gen_pm_pump_time(idx, rng):
    l = rng.randint(4, 15)
    w = rng.randint(3, 10)
    h_tenths = rng.choice([10, 12, 15, 20, 25])
    vol_l = l * w * h_tenths * 100
    debit = rng.choice([50, 60, 80, 100, 120, 150, 200])
    if vol_l % (debit * 60) != 0:
        return None
    hours = vol_l // (debit * 60)
    if hours > 30:
        return None
    dists = [f"{hours + 1} jam", f"{hours + 2} jam", f"{max(1, hours - 1)} jam", f"{hours * 2} jam"]
    opts, key, fb = make_sc_options(f"{hours} jam", dists, {}, rng)
    return dict(
        topic="pm-geometri-peluang-grafik", comps=["pm-geometri-peluang-data"], diff="dasar", qtype="single_choice",
        stim_content=f"Sebuah tangki balok berukuran ${l}\\text{{ m}} \\times {w}\\text{{ m}} \\times {fmt_num(h_tenths/10)}\\text{{ m}}$ kosong diisi pompa berdebit **{debit} liter/menit**.",
        prompt="Waktu yang dibutuhkan hingga tangki terisi penuh adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Ingat $1\\text{ m}^3 = 1.000$ liter dan $1$ jam $= 60$ menit."],
        concept="Waktu = Volume ÷ Debit.",
        steps=[f"Volume = {vol_l:,} L. Waktu = {vol_l} ÷ {debit} = {vol_l//debit} menit = {hours} jam (Opsi {key}).".replace(",", ".")],
        family="pm_pump_time"
    )

def gen_pm_bep(idx, rng):
    cv = rng.choice([15000, 20000, 25000, 30000, 35000])
    margin = rng.choice([10000, 15000, 20000, 25000, 30000])
    p = cv + margin
    q_bep = rng.randint(25, 180)
    cf = margin * q_bep
    prod = ["kopi sangrai", "sabun herbal", "roti kemasan", "buku catatan", "madu hutan", "tas kanvas", "kaus sablon", "keripik pisang"][idx % 8]
    if idx % 2 == 0:
        return dict(
            topic="pm-pemodelan-masalah-nyata", comps=["pm-pemodelan-nyata"], diff="dasar", qtype="short_answer",
            stim_content=f"Usaha {prod} memiliki biaya tetap **{fmt_rp(cf)}/bulan**, biaya variabel **{fmt_rp(cv)}/unit**, dan harga jual **{fmt_rp(p)}/unit**.",
            prompt="Berapa unit minimal yang harus terjual agar mencapai titik impas (BEP)?",
            answer_key=str(q_bep), input_placeholder=f"Contoh: {q_bep}", acceptable_answers=[str(q_bep)],
            hints=[f"Margin per unit = {fmt_rp(margin)}."],
            concept="BEP: $Q = \\frac{\\text{Biaya Tetap}}{p - c_v}$.",
            steps=[f"${cf} \\div {margin} = {q_bep}$ unit."],
            family="pm_bep"
        )
    q_sold = q_bep + rng.randint(15, 90)
    profit = margin * q_sold - cf
    dists = [fmt_rp(margin * q_sold), fmt_rp(profit + margin * 5), fmt_rp(max(0, profit - margin * 5)), fmt_rp(cf)]
    opts, key, fb = make_sc_options(fmt_rp(profit), dists, {fmt_rp(margin*q_sold): "Belum dikurangi biaya tetap bulanan."}, rng)
    return dict(
        topic="pm-pemodelan-masalah-nyata", comps=["pm-pemodelan-nyata"], diff="menengah", qtype="single_choice",
        stim_content=f"Usaha {prod} memiliki biaya tetap **{fmt_rp(cf)}/bulan**, biaya variabel **{fmt_rp(cv)}/unit**, dan harga jual **{fmt_rp(p)}/unit**.",
        prompt=f"Laba bersih jika terjual **{q_sold} unit** dalam sebulan adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Laba = ({q_sold} × {fmt_rp(margin)}) − {fmt_rp(cf)}."],
        concept="Fungsi laba linear: $\\pi(x) = (p - c_v)x - c_f$.",
        steps=[f"Laba = {fmt_rp(margin*q_sold)} − {fmt_rp(cf)} = {fmt_rp(profit)} (Opsi {key})."],
        family="pm_bep"
    )

def gen_pm_lcm_schedule(idx, rng):
    a, b, c = rng.choice([(6, 8, 12), (8, 12, 16), (10, 15, 20), (12, 18, 24), (15, 20, 30), (12, 15, 20), (10, 12, 15), (9, 12, 18), (14, 21, 42), (16, 24, 32)])
    h0 = rng.randint(5, 11)
    m0 = rng.choice([0, 15, 30])
    step = math.lcm(a, b, c)
    # Ask k-th time together (2nd or 3rd)
    k = rng.choice([1, 2])
    tot_min = h0 * 60 + m0 + k * step
    hh = (tot_min // 60) % 24
    mm = tot_min % 60
    ans = f"{hh:02d}.{mm:02d}"
    t0 = f"{h0:02d}.{m0:02d}"
    dists = [f"{((tot_min-12)//60)%24:02d}.{(tot_min-12)%60:02d}", f"{((tot_min+12)//60)%24:02d}.{(tot_min+12)%60:02d}", f"{((tot_min+step//2)//60)%24:02d}.{(tot_min+step//2)%60:02d}", f"{((tot_min+20)//60)%24:02d}.{(tot_min+20)%60:02d}"]
    opts, key, fb = make_sc_options(ans, dists, {}, rng)
    ord_lbl = "berikutnya" if k == 1 else "ketiga kalinya"
    return dict(
        topic="pm-geometri-peluang-grafik", comps=["pm-geometri-peluang-data"], diff="dasar", qtype="single_choice",
        stim_content=f"Tiga rute armada di Terminal {TOWNS[idx % len(TOWNS)]} berangkat bersama pada pukul **{t0}**. Rute A tiap **{a} menit**, B tiap **{b} menit**, dan C tiap **{c} menit**.",
        prompt=f"Pukul berapa ketiganya berangkat serentak lagi untuk {ord_lbl}?",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Cari KPK({a}, {b}, {c}) = {step} menit."],
        concept="Pertemuan jadwal periodik serentak ditentukan oleh KPK.",
        steps=[f"KPK({a}, {b}, {c}) = {step} mnt; {k} × {step} = {k*step} mnt setelah {t0} → **{ans}** (Opsi {key})."],
        family="pm_lcm_schedule"
    )

def gen_pm_meeting(idx, rng):
    v1 = rng.choice([40, 45, 50, 55, 60, 65, 70, 75])
    v2 = rng.choice([50, 60, 65, 70, 75, 80, 85, 90])
    half_hrs = rng.choice([2, 3, 4, 5, 6])  # t = half_hrs * 0.5 h
    t_h = half_hrs / 2
    dist = int((v1 + v2) * t_h)
    if (v1 + v2) * half_hrs % 2 != 0:
        return None
    d_from_a = int(v1 * t_h)
    if v1 * half_hrs % 2 != 0:
        return None
    dists = [f"{d_from_a + 10} km", f"{max(5, d_from_a - 10)} km", f"{dist // 2} km", f"{dist - d_from_a} km"]
    opts, key, fb = make_sc_options(f"{d_from_a} km", dists, {f"{dist-d_from_a} km": "Ini jarak dari kota kedua, bukan kota A."}, rng)
    if opts is None:
        return None
    return dict(
        topic="pm-pemodelan-masalah-nyata", comps=["pm-pemodelan-nyata"], diff="menengah", qtype="single_choice",
        stim_content=f"Kota A dan B berjarak **{dist} km**. Bus dari A melaju **{v1} km/jam** dan bus dari B melaju **{v2} km/jam**, berangkat serentak saling mendekat.",
        prompt="Pada jarak berapa kilometer dari **Kota A** kedua bus berpapasan?",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Waktu papasan $t = \\frac{{{dist}}}{{{v1}+{v2}}} = {fmt_num(t_h)}$ jam."],
        concept="Kecepatan relatif saling mendekat adalah $v_1 + v_2$.",
        steps=[f"$t = {fmt_num(t_h)}$ jam → jarak dari A = ${v1} \\times {fmt_num(t_h)} = {d_from_a}$ km (Opsi {key})."],
        family="pm_meeting"
    )

def gen_pm_harmonic_speed(idx, rng):
    pairs = [(30, 60, 40), (40, 60, 48), (30, 45, 36), (20, 30, 24), (20, 60, 30), (60, 90, 72), (50, 75, 60), (40, 120, 60), (35, 70, 46.67)]
    v1, v2, v_avg = pairs[idx % 8]
    dist = rng.choice([60, 90, 120, 150, 180, 240, 300, 360])
    arith = (v1 + v2) / 2
    dists = [f"{fmt_num(arith)} km/jam", f"{v_avg - 3} km/jam", f"{v_avg + 3} km/jam", f"{v_avg - 6} km/jam"]
    opts, key, fb = make_sc_options(f"{v_avg} km/jam", dists, {f"{fmt_num(arith)} km/jam": "Keliru mengambil rata-rata aritmetika; gunakan rata-rata harmonik."}, rng)
    return dict(
        topic="pm-pemodelan-masalah-nyata", comps=["pm-pemodelan-nyata"], diff="lanjut", qtype="single_choice",
        stim_content=f"Kurir menempuh perjalanan pulang-pergi rute **{dist} km**: berangkat **{v1} km/jam** dan kembali **{v2} km/jam**.",
        prompt="Kecepatan rata-rata keseluruhan perjalanan pulang-pergi adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["Gunakan $\\frac{2v_1 v_2}{v_1 + v_2}$ karena jarak berangkat dan pulang sama."],
        concept="Kecepatan rata-rata jarak sama mengikuti rata-rata harmonik: Total jarak ÷ Total waktu.",
        steps=[f"$\\frac{{2 \\times {v1} \\times {v2}}}{{{v1}+{v2}}} = {v_avg}$ km/jam (Opsi {key})."],
        family="pm_harmonic_speed"
    )

def gen_pm_contingency(idx, rng):
    a = rng.randint(15, 70)
    b = rng.randint(10, 45)
    c = rng.randint(10, 45)
    d = rng.randint(15, 70)
    row1, row2 = a + b, c + d
    col1, col2 = a + c, b + d
    tot = row1 + row2
    table = {
        "headers": ["Kelompok", "Memenuhi", "Belum Memenuhi", "Total"],
        "rows": [["Program Rutin", str(a), str(b), str(row1)], ["Nonrutin", str(c), str(d), str(row2)], ["Total", str(col1), str(col2), str(tot)]],
    }
    f_cond = Fraction(a, row1)
    ans = fmt_frac(f_cond)
    dists = [fmt_frac(Fraction(a, tot)), fmt_frac(Fraction(a, col1)), fmt_frac(Fraction(col1, tot)), fmt_frac(Fraction(b, row1))]
    opts, key, fb = make_sc_options(ans, dists, {
        fmt_frac(Fraction(a, tot)): "Itu peluang gabungan dari total populasi, bukan bersyarat.",
        fmt_frac(Fraction(a, col1)): "Syaratnya terbalik ($P(\\text{Rutin} \\mid \\text{Memenuhi})$).",
    }, rng)
    if opts is None:
        return None
    return dict(
        topic="pm-geometri-peluang-grafik", comps=["pm-geometri-peluang-data"], diff="menengah", qtype="single_choice",
        stim_content=f"Survei #{idx} terhadap **{tot} peserta** menunjukkan distribusi hasil berikut.",
        prompt="Jika dipilih satu peserta secara acak dari kelompok **Program Rutin**, peluang ia **Memenuhi** target adalah ....",
        answer_key=key, options=opts, opt_fb=fb, table=table,
        hints=[f"Ruang sampel bersyarat adalah total baris Program Rutin ({row1})."],
        concept="Peluang bersyarat: $P(M \\mid R) = \\frac{n(M \\cap R)}{n(R)}$.",
        steps=[f"$\\frac{{{a}}}{{{row1}}} =$ {ans} (Opsi {key})."],
        family="pm_contingency"
    )

def gen_pm_growth(idx, rng):
    p0 = rng.choice([200, 400, 500, 800, 1000, 1200, 1500, 2000, 2500, 4000])
    r = rng.choice([10, 20, 25, 50])
    yrs = rng.choice([2, 3])
    val = Fraction(p0) * (Fraction(100 + r, 100) ** yrs)
    if val.denominator != 1:
        return None
    ans = int(val)
    simple = p0 + int(p0 * r * yrs // 100)
    dists = [str(simple), str(ans + p0 // 10), str(max(10, ans - p0 // 10)), str(ans + r * 2)]
    opts, key, fb = make_sc_options(str(ans), dists, {str(simple): "Keliru memakai bunga/pertumbuhan tunggal, bukan majemuk."}, rng)
    return dict(
        topic="pm-pemodelan-masalah-nyata", comps=["pm-pemodelan-nyata"], diff="menengah", qtype="single_choice",
        stim_content=f"Jumlah awal anggota/tabungan/koloni adalah **{p0}**. Nilainya tumbuh majemuk sebesar **{r}% per periode** selama **{yrs} periode**.",
        prompt=f"Berapa nilai akhirnya setelah {yrs} periode?",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Gunakan rumus majemuk $P_t = {p0} \\times (1 + {r/100})^{{{yrs}}}$."],
        concept="Pertumbuhan persentase berulang bersifat eksponensial (majemuk).",
        steps=[f"${p0} \\times ({100+r}/100)^{{{yrs}}} = {ans}$ (Opsi {key})."],
        family="pm_growth"
    )

def gen_pm_bar_chart_svg(idx, rng):
    vals = [rng.randint(20, 120) for _ in range(4)]
    vals[2] = vals[0] + rng.randint(10, 60)
    pct_diff = round((vals[3] - vals[0]) / vals[0] * 100, 1)
    max_v = max(vals)
    bars = []
    labels = ["Triw. 1", "Triw. 2", "Triw. 3", "Triw. 4"]
    for i, v in enumerate(vals):
        bh = int(round(v / max_v * 90))
        y = 115 - bh
        x = 42 + i * 52
        bars.append(f'<rect x="{x}" y="{y}" width="32" height="{bh}" rx="3" fill="#0f766e"/>')
        bars.append(f'<text x="{x+16}" y="{y-4}" text-anchor="middle" font-size="10" fill="#1e293b" font-weight="600">{v}</text>')
        bars.append(f'<text x="{x+16}" y="132" text-anchor="middle" font-size="10" fill="#475569">{labels[i]}</text>')
    svg = (
        '<svg viewBox="0 0 265 148" role="img" aria-label="Diagram batang produksi empat triwulan" style="max-width:290px;height:auto;">'
        '<rect width="265" height="148" rx="8" fill="#ffffff"/>'
        '<line x1="28" y1="115" x2="250" y2="115" stroke="#64748b" stroke-width="1.5"/>'
        + "".join(bars) + '</svg>'
    )
    tot = sum(vals)
    avg = tot / 4
    return dict(
        topic="pm-geometri-peluang-grafik", comps=["pm-geometri-peluang-data"], diff="menengah", qtype="complex_table",
        stim_content=f"Grafik berikut menyajikan volume produksi (ribu unit) koperasi {TOWNS[idx % len(TOWNS)]} selama empat triwulan.",
        prompt="Tentukan kebenaran setiap pernyataan berikut (**Benar** atau **Salah**).",
        answer_key={
            "s1": "Benar" if vals[3] > vals[0] else "Salah",
            "s2": "Benar" if avg >= 50 else "Salah",
            "s3": "Benar" if vals[2] == max_v else "Salah",
        },
        columns=["Benar", "Salah"],
        statements=[
            ("s1", "Produksi Triwulan 4 lebih tinggi daripada Triwulan 1."),
            ("s2", "Rata-rata produksi per triwulan minimal 50 ribu unit."),
            ("s3", "Produksi tertinggi dicapai pada Triwulan 3."),
        ],
        stmt_fb={
            "s1": f"Triwulan 4 = {vals[3]} vs Triwulan 1 = {vals[0]}.",
            "s2": f"Rata-rata = {tot}/4 = {fmt_num(avg)} ribu unit.",
            "s3": f"Nilai tertinggi grafik adalah {max_v} (Triwulan 3 = {vals[2]}).",
        },
        svg=svg,
        hints=["Baca angka di puncak tiap batang dan hitung rata-rata keempatnya."],
        concept="Interpretasi grafik batang dan perhitungan rata-rata.",
        steps=[f"Total = {tot}, rata-rata = {fmt_num(avg)}, maks = {max_v}."],
        family="pm_bar_chart_svg"
    )

def gen_pm_map_scale(idx, rng):
    scale_cm = rng.choice([50000, 100000, 200000, 250000, 500000])
    d_cm = rng.randint(3, 28)
    real_km = Fraction(d_cm * scale_cm, 100000)
    ans = fmt_num(float(real_km))
    dists = [fmt_num(float(real_km * 10)), fmt_num(float(real_km / 2)), fmt_num(float(real_km + 5)), fmt_num(float(real_km * 2))]
    opts, key, fb = make_sc_options(f"{ans} km", [f"{d} km" for d in dists], {}, rng)
    scale_lbl = f"1 : {scale_cm:,}".replace(",", ".")
    return dict(
        topic="pm-geometri-peluang-grafik", comps=["pm-geometri-peluang-data"], diff="dasar", qtype="single_choice",
        stim_content=f"Sebuah peta menggunakan skala **{scale_lbl}**. Jarak dua titik pada peta terukur **{d_cm} cm**.",
        prompt="Jarak sebenarnya antara kedua titik tersebut adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=["$1\\text{ km} = 100.000\\text{ cm}$."],
        concept="Jarak sebenarnya = Jarak peta × Penyebut skala (konversi cm ke km dibagi 100.000).",
        steps=[f"${d_cm} \\times {scale_cm} \\div 100.000 = {ans}$ km (Opsi {key})."],
        family="pm_map_scale"
    )

def gen_pm_discount_tax(idx, rng):
    base = rng.choice([100000, 150000, 200000, 250000, 300000, 400000, 500000, 600000, 800000, 1000000, 1200000])
    disc = rng.choice([5, 10, 15, 20, 25, 30])
    tax = rng.choice([10, 11, 12])
    after_d = Fraction(base * (100 - disc), 100)
    final_f = after_d * Fraction(100 + tax, 100)
    if final_f.denominator != 1:
        return None
    final_p = int(final_f)
    naive = int(base * (100 - disc + tax) // 100)
    item = ITEMS_SHOP[idx % len(ITEMS_SHOP)]
    dists = [fmt_rp(naive), fmt_rp(int(after_d)), fmt_rp(final_p + 10000), fmt_rp(max(10000, final_p - 10000))]
    opts, key, fb = make_sc_options(fmt_rp(final_p), dists, {fmt_rp(naive): "Salah menjumlah persen diskon dan pajak pada basis awal."}, rng)
    return dict(
        topic="pm-pemodelan-masalah-nyata", comps=["pm-pemodelan-nyata"], diff="menengah", qtype="single_choice",
        stim_content=f"Harga awal {item} adalah **{fmt_rp(base)}**. Toko memberi diskon **{disc}%**, lalu mengenakan pajak **{tax}%** dari harga setelah diskon.",
        prompt="Harga akhir yang harus dibayar adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Harga setelah diskon = {fmt_rp(int(after_d))}."],
        concept="Diskon dan pajak berurutan mengalikan faktor harga berjalan.",
        steps=[f"{fmt_rp(int(after_d))} × (1 + {tax}%) = {fmt_rp(final_p)} (Opsi {key})."],
        family="pm_discount_tax"
    )

def gen_pm_weighted_grade(idx, rng):
    w1, w2, w3 = rng.choice([(20, 30, 50), (25, 25, 50), (30, 30, 40), (10, 30, 60), (20, 20, 60)])
    s1 = rng.randint(60, 100)
    s2 = rng.randint(60, 100)
    s3 = rng.randint(60, 100)
    tot_f = Fraction(w1 * s1 + w2 * s2 + w3 * s3, 100)
    if tot_f.denominator != 1:
        return None
    ans = int(tot_f)
    simple = round((s1 + s2 + s3) / 3, 1)
    dists = [fmt_num(simple), str(ans + 2), str(max(0, ans - 2)), str(ans + 5)]
    opts, key, fb = make_sc_options(str(ans), dists, {fmt_num(simple): "Keliru memakai rata-rata tanpa bobot."}, rng)
    return dict(
        topic="pm-pemodelan-masalah-nyata", comps=["pm-pemodelan-nyata"], diff="dasar", qtype="single_choice",
        stim_content=f"Nilai akhir mata pelajaran dihitung dari Tugas ({w1}%), UTS ({w2}%), dan UAS ({w3}%). {NAMES[idx % len(NAMES)]} memperoleh Tugas = **{s1}**, UTS = **{s2}**, dan UAS = **{s3}**.",
        prompt="Nilai akhir yang diperoleh adalah ....",
        answer_key=key, options=opts, opt_fb=fb,
        hints=[f"Kalikan tiap skor dengan bobot desimalnya lalu jumlahkan."],
        concept="Rata-rata berbobot: $\\sum w_i x_i$.",
        steps=[f"${w1/100}({s1}) + {w2/100}({s2}) + {w3/100}({s3}) = {ans}$ (Opsi {key})."],
        family="pm_weighted_grade"
    )

PU_FAMS = [
    gen_pu_syllogism_tollens, gen_pu_contrapositive, gen_pu_neg_implies_demorgan,
    gen_pu_quantifier_neg, gen_pu_categorical, gen_pu_disjunctive,
    gen_pu_ordering, gen_pu_seq_level2, gen_pu_seq_alt, gen_pu_seq_rec,
    gen_pu_matrix_svg, gen_pu_table_yield, gen_pu_discount_compare,
    gen_pu_inverse_work, gen_pu_ratio_split, gen_pu_price_recover,
    gen_pu_mixture, gen_pu_complex_logic,
]

PK_FAMS = [
    gen_pk_spldv, gen_pk_vieta, gen_pk_func_comp, gen_pk_matrix_det,
    gen_pk_modulo, gen_pk_arith_series, gen_pk_venn, gen_pk_tri_alt_svg,
    gen_pk_sq_circle_svg, gen_pk_parallel_svg, gen_pk_pq, gen_pk_kd,
    gen_pk_prob_balls, gen_pk_abs_multi, gen_pk_geom_table, gen_pk_comb,
    gen_pk_line_dist,
]

PM_FAMS = [
    gen_pm_water_tariff, gen_pm_pool_tiles, gen_pm_pump_time, gen_pm_bep,
    gen_pm_lcm_schedule, gen_pm_meeting, gen_pm_harmonic_speed, gen_pm_contingency,
    gen_pm_growth, gen_pm_bar_chart_svg, gen_pm_map_scale, gen_pm_discount_tax,
    gen_pm_weighted_grade,
]

def generate_subtest(subtest: str, target: int, fams: list, rng: random.Random) -> list[dict]:
    items: list[dict] = []
    seen_sigs: set[tuple] = set()
    # Balanced round-robin across families with safety cap
    attempts = 0
    fam_counts = Counter()
    max_attempts = target * 25
    while len(items) < target and attempts < max_attempts:
        fam_idx = attempts % len(fams)
        fam_fn = fams[fam_idx]
        # Give each family a soft cap so distribution stays reasonably balanced
        attempts += 1
        try:
            spec = fam_fn(attempts, rng)
        except (AssertionError, _SkipCandidate):
            continue
        if not spec:
            continue
        sig = (
            spec["family"],
            spec["stim_content"],
            spec["prompt"],
            json.dumps(spec.get("table"), sort_keys=True) if spec.get("table") else "",
            spec.get("svg") or "",
            json.dumps(spec["answer_key"], sort_keys=True),
        )
        if sig in seen_sigs:
            continue
        seen_sigs.add(sig)
        num = len(items) + 1
        shard_num = (num - 1) // SHARD_SIZE + 1
        shard_id = f"drill-{subtest}-{shard_num:02d}"
        qid = f"q-{subtest}-d{num:04d}"
        q = base_q(qid=qid, subtest=subtest, shard_id=shard_id, **spec)
        items.append(q)
        fam_counts[spec["family"]] += 1
    assert len(items) == target, f"Subtest {subtest}: generated only {len(items)} / {target} (attempts={attempts}, fam_counts={dict(fam_counts)})"
    print(f"  {subtest.upper()}: {len(items)} unique verified items across {len(fam_counts)} families")
    return items

def main() -> None:
    if DRILLS_DIR.exists():
        for f in DRILLS_DIR.glob("*.json"):
            f.unlink()
    DRILLS_DIR.mkdir(parents=True, exist_ok=True)

    built_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    manifest_shards = []
    total_count = 0
    total_bytes = 0

    for subtest, fams in [("pu", PU_FAMS), ("pk", PK_FAMS), ("pm", PM_FAMS)]:
        qs = generate_subtest(subtest, TARGETS[subtest], fams, RNG)
        for start in range(0, len(qs), SHARD_SIZE):
            chunk = qs[start : start + SHARD_SIZE]
            shard_num = start // SHARD_SIZE + 1
            shard_id = f"drill-{subtest}-{shard_num:02d}"
            payload = {
                "schema_version": 2,
                "shard_id": shard_id,
                "subtest_id": subtest,
                "built_at": built_at,
                "count": len(chunk),
                "questions": chunk,
            }
            raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
            # Control char safety check
            raw_str = raw.decode("utf-8")
            assert "\x08" not in raw_str and "\x0c" not in raw_str and "\t" not in raw_str
            out_path = DRILLS_DIR / f"{shard_id}.json"
            out_path.write_bytes(raw)
            manifest_shards.append({
                "id": shard_id,
                "subtest_id": subtest,
                "title": f"Drill {subtest.upper()} #{shard_num:02d}",
                "url": f"./static/data/drills/{shard_id}.json",
                "size_bytes": len(raw),
                "question_count": len(chunk),
                "first_id": chunk[0]["id"],
                "last_id": chunk[-1]["id"],
                "types": dict(Counter(q["type"] for q in chunk)),
            })
            total_count += len(chunk)
            total_bytes += len(raw)

    manifest = {
        "schema_version": 2,
        "built_at": built_at,
        "total_questions": total_count,
        "total_bytes": total_bytes,
        "counts_by_subtest": TARGETS,
        "shards": manifest_shards,
    }
    (DRILLS_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    print(f"DONE: {total_count} drill questions across {len(manifest_shards)} shards ({total_bytes / 1024 / 1024:.2f} MB raw).")

if __name__ == "__main__":
    main()
