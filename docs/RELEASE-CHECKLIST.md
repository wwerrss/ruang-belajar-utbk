# Checklist Uji Sebelum Rilis

- [x] `npm run check` lulus 100% (`validate-content.py`, `build-question-index.py`, `build-dist.py`, Python content tests, Node unit tests).
- [x] `dist/` hanya memuat aset runtime bersih (tanpa `workers/`, `db/`, `scripts/`, `tests/`, `docs/`, `*.bat`, atau file mentah `static/data/questions/`).
- [x] `wrangler.jsonc` menggunakan `compatibility_date` terbaru, `observability` (logs + traces), `run_worker_first: ["/api/*"]`, dan binding D1 `ruang-belajar-db` aktif.
- [ ] Navigasi keyboard (`Tab`, `Enter`, `Skip to content`) diuji di browser.
- [ ] Sesi latihan & timer Tryout pulih setelah reload browser; single-submit terkunci.
- [ ] Paket offline tetap berfungsi saat jaringan diputus; hapus paket tidak menghapus progres.
- [ ] Tampilan diuji pada mobile (360–390 px) dan desktop (1280+ px) tanpa horizontal overflow.
- [ ] Tidak ada kredensial, API key, atau data pribadi sensitif di dalam repository.
