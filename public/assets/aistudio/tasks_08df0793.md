# FAZCH — tasks.md

Daftar tugas implementasi. Kerjakan berurutan per fase; satu tugas = satu prompt/PR kecil.
Format: `- [ ] N. Tugas — _Req: R#_`. Tandai `[x]` setelah selesai dan lolos kriteria.

**Definition of Done tiap tugas:** kode jalan, tipe/lint bersih, test relevan lulus, tidak ada teks placeholder, sesuai token di `design.md`.

---

## Fase 0 — Fondasi & Keamanan (kerjakan dulu)

- [ ] 0.1 Audit repo: hapus PIN admin hardcoded dan semua secret dari kode/riwayat; pindahkan ke env — _R19.3, R18.1_
- [ ] 0.2 Rotasi kunci Midtrans & Supabase yang pernah terekspos; pisahkan `NEXT_PUBLIC_*` vs server-only — _R19.3_
- [ ] 0.3 Rapikan skema DB sesuai `design.md §5` (migrasi SQL versi-terkontrol) — _R18, R19_
- [ ] 0.4 Aktifkan RLS default-deny + kebijakan per tabel; tulis test RLS (user A ≠ order user B) — _R19.1–19.2_
- [ ] 0.5 Setup auth Supabase + kolom `role`; middleware proteksi `/admin` — _R18.1_
- [ ] 0.6 Setup token Tailwind (warna, tipografi, spacing, radius, elevation) + `next/font` Urbanist & DM Sans — _R20, design §2_
- [ ] 0.7 Util `track()`, util format Rupiah (`Rp 125.000`), util validasi WA, schema Zod bersama — _R17.7, R10.7, R21_
- [ ] 0.8 Hook `useLocalStore` (versi skema, debounce, try/catch, migrasi, hapus data) + unit test — _R11_

## Fase 1 — Komponen Dasar

- [ ] 1.1 Button, Input, Select, Chip/SizeChip, Swatch, Accordion, Toast, Modal/Sheet, Skeleton — _R20, design §3_
- [ ] 1.2 EmptyState, OfflineBanner, halaman 404 — _R16 (EC-1, EC-2, EC-6)_
- [ ] 1.3 Header (nav, search, wishlist, cart badge, dropdown Kategori & Akun, hamburger mobile) + Footer — _R1, R17.5_
- [ ] 1.4 ProductCard (cart, hover "Checkout" hitam, heart, sold-out, versi touch) — _R3_
- [ ] 1.5 WishlistButton dengan optimistic update + store lokal — _R3.4, R15_

## Fase 2 — Katalog & Home

- [ ] 2.1 Halaman katalog: grid, filter (kategori/warna/harga), sort, paginasi, state di URL — _R7_
- [ ] 2.2 Search suggestion (debounce 300 ms) — _R7.4_
- [ ] 2.3 Home: hero + Latest Product + trust band + footer (konten final, tanpa placeholder) — _R1, R17_
- [ ] 2.4 CategoryTile Pria/Anak (label selalu tampil, hover opsional) di bawah hero — _R2_
- [ ] 2.5 Seksi Promo Banner + tabel `banners` + render kondisional jadwal — _R4_
- [ ] 2.6 Recommendation (riwayat dilihat + fallback terlaris) & "Produk Terkait" — _R5_
- [ ] 2.7 Seksi Blog di Home (3 artikel terbaru) — _R6.1_

## Fase 3 — PDP

- [ ] 3.1 Galeri, info produk, swatch warna, size chip (stok/sisa/habis), qty — _R8.1, R8.4–8.5_
- [ ] 3.2 CTA "Beli Langsung" dominan + "Keranjang" + validasi pilihan inline — _R8.2–8.3_
- [ ] 3.3 Panduan Ukuran (tabel teks, responsif) + data `size_charts` — _R8.7_
- [ ] 3.4 Badge kebijakan tukar ukuran dikontrol `site_settings.exchange_policy` — _R8.6, D2_
- [ ] 3.5 Review (distribusi + daftar + "Lihat Lebih Banyak"); sembunyikan bila belum ada ulasan nyata — _R8.10, D7_
- [ ] 3.6 Sticky action bar mobile — _R8.11_
- [ ] 3.7 Catat produk ke `recent` — _R5.2_

## Fase 4 — Cart & Ongkir

- [ ] 4.1 CartContext + persistensi lokal + merge saat login — _R9.9, R11, R14.5_
- [ ] 4.2 `POST /api/cart/validate` (stok, harga server-side) — _R9.7, R19.6_
- [ ] 4.3 CartPanel (dropdown/drawer): item, qty, hapus, subtotal, empty state — _R9.1–9.2, R9.6, R9.8_
- [ ] 4.4 Adapter `ShippingProvider` + `/api/shipping/areas` & `/rates` (mulai dengan mock/implementasi pilihan D3) — _R9.3, R10.4_
- [ ] 4.5 Pemilih tujuan + estimasi ongkir di CartPanel — _R9.3–9.4_
- [ ] 4.6 ShippingProgress (threshold dari `site_settings`) — _R9.5, D1_
- [ ] 4.7 Rekomendasi pelengkap di cart (quick add) — _R5.6_

## Fase 5 — Checkout Tamu

- [ ] 5.1 Layout checkout 2 kolom + Order Summary (total identik dengan cart) — _R10.2, R9.10_
- [ ] 5.2 Form: nama, WA (+ microcopy privasi), validasi inline tanpa reset — _R10.6–10.8_
- [ ] 5.3 AreaSearchInput 1 kolom → isi kota/kecamatan/kode pos otomatis — _R10.3–10.4_
- [ ] 5.4 ShippingOption (tarif + tanggal tiba) + EC-8 fallback layanan — _R10.5, R16_
- [ ] 5.5 Draf checkout otomatis tersimpan & terisi saat kembali; "Ingat data saya"; "Hapus data tersimpan" — _R11.1–11.6_
- [ ] 5.6 Penanganan stok berubah saat checkout (EC-7) — _R10.9_
- [ ] 5.7 Prefill dari profil bila login — _R10.12_

## Fase 6 — Pembayaran (Midtrans)

- [ ] 6.1 `POST /api/orders`: hitung ulang, buat order pending, reservasi stok, buat Snap token — _R12.1, R19.6_
- [ ] 6.2 Integrasi Snap di client (client key saja) — _R12.2, R12.8_
- [ ] 6.3 `POST /api/payments/notify`: verifikasi signature, idempoten, update order + `order_events` — _R12.3, R19.4_
- [ ] 6.4 Halaman status pembayaran: realtime/polling, timer, auto-pindah ke sukses — _R12.4_
- [ ] 6.5 Expired/gagal: buat transaksi baru 1 ketukan, ganti metode, data tetap — _R12.5, R12.7, EC-3_
- [ ] 6.6 Cron pelepas reservasi stok & penandaan `expired` — _R12.6_
- [ ] 6.7 Halaman sukses (no. pesanan, ringkasan, tautan Track Order, tawaran simpan akun) — _R12.9, R14.6_
- [ ] 6.8 Uji end-to-end sandbox: QRIS, VA, e-wallet, expired, gagal — _R12_

## Fase 7 — Track Order & Akun

- [ ] 7.1 Track Order tamu (no. pesanan + WA), pesan generik saat gagal, rate limit — _R13.1–13.4_
- [ ] 7.2 Tampilan status 4 tahap + Track History — _R13.2_
- [ ] 7.3 Register/login (email+password / magic link) — _R14.1_
- [ ] 7.4 Profile + alamat (CRUD) — _R14.3_
- [ ] 7.5 Ubah Kata Sandi (validasi inline) — _R14.4_
- [ ] 7.6 My Wishlist (lokal untuk tamu, DB untuk login, merge) — _R15_
- [ ] 7.7 Daftar pesanan di akun — _R13.5_

## Fase 8 — Blog, About, Kontak

- [ ] 8.1 `/blog` list + kategori + paginasi — _R6.2_
- [ ] 8.2 `/blog/[slug]` artikel + terkait + CTA produk + metadata SEO — _R6.3, R6.7_
- [ ] 8.3 About (alasan + FAQ dari DB) — _R17.2–17.3_
- [ ] 8.4 Kontak (info, WhatsApp, peta) — _R17.4_
- [ ] 8.5 Kebijakan Privasi (data lokal & WA) — _R19.9_

## Fase 9 — Admin

- [ ] 9.1 CRUD produk + varian + upload gambar (validasi tipe/ukuran) — _R18.2, R18.4_
- [ ] 9.2 Manajemen pesanan: ubah status, input resi, tulis `order_events` — _R18.2–18.3_
- [ ] 9.3 Manajemen banner promo (jadwal, urutan, aktif) — _R4.2_
- [ ] 9.4 Editor blog Markdown (draft/jadwal/publish) — _R6.4_
- [ ] 9.5 Manajemen FAQ & `site_settings` (free ongkir, kebijakan tukar, kontak) — _R18.2_

## Fase 10 — Kualitas & Rilis

- [ ] 10.1 Analytics funnel + verifikasi tidak ada data pribadi — _R21_
- [ ] 10.2 Audit a11y (axe + keyboard), kontras token — _R20.2, R20.5_
- [ ] 10.3 Optimasi performa Home & PDP (LCP/CLS/INP) — _R20.4_
- [ ] 10.4 Sapu konten: hapus semua placeholder (lorem, email dummy, `125.000.00,-`, teks rusak) — _R17.6_
- [ ] 10.5 Suite E2E Playwright (alur tamu, wishlist, EC-2/3/5) — _design §13_
- [ ] 10.6 Uji pengguna nyata (5 orang) di staging; catat SEQ/SUS/TCR dari sesi nyata — _design §13_
- [ ] 10.7 Tinjau Open Decisions D1–D7 dengan klien; kunci keputusan — _requirements, Open Decisions_
- [ ] 10.8 Go-live checklist: env produksi, domain, webhook URL, backup DB, monitoring error — _R19_

## Pasca-MVP (Backlog)

- [ ] P1 Notifikasi WhatsApp otomatis (faktur, resi) — _R12.9, D4_
- [ ] P2 Fit Finder TB/BB — _R8.9_
- [ ] P3 Portal tukar ukuran mandiri — _R13.6, D2_
- [ ] P4 Kategori "Couple Ayah & Anak" — _R2.6_
- [ ] P5 Notifikasi stok kembali untuk wishlist — _R15.3_
- [ ] P6 Dashboard analitik di admin — _R21.2_

---

### Urutan prioritas ringkas
1. **Fase 0** (keamanan & fondasi) — wajib sebelum go-live.
2. **Fase 4–6** (cart → checkout → bayar) — inti konversi.
3. **Fase 2–3** (Home/PDP) bisa paralel dengan Fase 4.
4. **Fase 7–9** setelah alur beli stabil.
5. **Fase 10** sebelum rilis.
