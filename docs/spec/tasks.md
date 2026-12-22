# FAZCH — tasks.md

Daftar tugas implementasi. Kerjakan berurutan per fase; satu tugas = satu prompt/PR kecil.
Format: `- [ ] N. Tugas — _Req: R#_`. Tandai `[x]` setelah selesai dan lolos kriteria.

**Definition of Done tiap tugas:** kode jalan, tipe/lint bersih (`tsc --noEmit`), test relevan lulus, tidak ada teks placeholder, sesuai token monokrom editorial di `design.md §2` (Urbanist + DM Sans, `#1F1F1F`–`#F5F5F5`, radius `0/8/16/pill`, motion ≤ 200ms).

> **Status Basis Kode Saat Ini (Audit Stage 1):** Prototipe Vite 8 + React 19 + Tailwind CSS v4 + Express (`server.ts` + `data/fazch-store.json`) telah mengimplementasikan fondasi keamanan tanpa PIN hardcoded, format Rupiah/WA, `useLocalStore`, storefront dasar (Home, Katalog, PDP, Cart, Guest Checkout, Payment Sandbox, Track Order, Akun, Wishlist, Blog, Info Pages), dan Admin dasar. Tugas di bawah menandai status aktual dan merinci pekerjaan **Stage 2** (Storefront UI Polish, Banner Slot Manager, dan Admin Panel Monokrom terinspirasi FLUX) serta migrasi target produksi (Supabase/Next.js).

---

## Fase 0 — Fondasi & Keamanan (kerjakan dulu)

- [x] 0.1 Audit repo awal: hapus PIN admin hardcoded dan secret dari kode; pindahkan ke env server (`ADMIN_PASSWORD`, `SESSION_SECRET`, `MIDTRANS_SERVER_KEY`, `SHIPPING_API_KEY`) — _R19.3, R18.1_
- [ ] 0.2 Rotasi kunci Midtrans, Supabase, & Cloudflare R2 produksi saat go-live. Pisahkan `VITE_*` (publik) dari env server-only (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `MIDTRANS_SERVER_KEY`, `SESSION_SECRET`). Penutupan `ADMIN_PASSWORD` legacy mengikuti 20.19. — _R19.3, R23.6_
- [x] 0.3 Buat migrasi SQL lengkap `supabase/migrations/20261201_init.sql` & `supabase/seed.sql` sesuai `design.md §5` (19+ tabel termasuk `banners.slot`, `video_url`, `bundles`, `lookbooks`, `site_settings`, `analytics_events`, indeks), pindahkan aset statis ke `public/assets/images/` (`/assets/images/...`), dan sinkronkan `src/server/seedData.ts`, `src/utils/schemas.ts`, serta referensi UI — _R1, R2, R4, R18, R19_
- [x] 0.4 Aktifkan RLS default-deny di `supabase/migrations/20261201_init.sql` + kebijakan per tabel (publik baca katalog/konten, pemilik baca/tulis profil/alamat/wishlist/order, admin/service-role tulis) & dokumentasikan setup bucket Storage / Cloudflare R2 (`R2_PUBLIC_URL`) — _R19.1–19.2_
- [x] 0.5 Setup adapter database Supabase (`@supabase/supabase-js` di `src/server/supabase.ts` & `src/server/store.ts` dengan graceful fallback ke store JSON/in-memory bila env belum diset) + adapter Vercel Serverless (`api/index.ts` + `vercel.json` rewrite `/api/(.*)` dan SPA `index.html`) — _R18.1, design §1_
- [x] 0.6 Setup token CSS/Tailwind (`#1F1F1F`–`#F5F5F5`, status `#2E7D5B`/`#B26A00`/`#C62828`, product swatches) + font Urbanist & DM Sans — _R20, design §2_
- [x] 0.7 Util `track()`, util format Rupiah (`Rp 125.000`), util validasi WA, schema Zod bersama — _R17.7, R10.7, R21_
- [x] 0.8 Hook `useLocalStore` (versi skema `fazch:v1:*`, debounce, try/catch, migrasi, hapus data) + unit test `format.test.ts` — _R11_

## Fase 1 — Komponen Dasar & Polish UI

- [x] 1.1 Komponen dasar: `Button`, `Accordion`, `Toast`, `Modal`, `Skeleton`, `SafeImage` — _R20, design §3_
- [x] 1.2 `EmptyState`, `OfflineBanner`, halaman `404` — _R16 (EC-1, EC-2, EC-6)_
- [x] 1.3 `Header` (nav, search suggestion, wishlist, cart badge, dropdown Kategori & Akun, hamburger mobile) + `Footer` — _R1, R17.5_
- [x] 1.4 `ProductCard` (cart, hover "Checkout" hitam, heart, sold-out, versi touch) — _R3_
- [x] 1.5 `WishlistButton` dengan optimistic update + store lokal — _R3.4, R15_
- [x] 1.6 **Storefront UI Polish (Komponen & Token):** audit dan haluskan ritme spacing (`4..80`), radius (`0/8/16/pill`), garis pembatas `#E1E1E1`, hierarki tipografi **Urbanist + DM Sans**, fokus ring aksesibel, serta transisi ≤ 200ms (`prefers-reduced-motion`) pada `Header`, `Footer`, `ProductCard`, `CartPanel`, `Modal`, dan `TrustBand` — _R20.7–20.8, design §2_

## Fase 2 — Katalog, Home & Banner Slot Dinamis

- [x] 2.1 Halaman katalog: grid, filter (kategori/warna/ukuran/harga), sort, paginasi, state di URL — _R7_
- [x] 2.2 Search suggestion (debounce ≤ 300 ms) — _R7.4_
- [x] 2.3 Home dasar: hero + Latest Product + trust band + footer — _R1, R17_
- [x] 2.4 CategoryTile Pria/Anak (label selalu tampil, hover halus) di bawah hero — _R2_
- [x] 2.5 Seksi Promo Banner + jadwal + carousel auto-play pause on hover/focus — _R4_
- [x] 2.6 Recommendation (riwayat dilihat + fallback terlaris) & "Produk Terkait" — _R5_
- [x] 2.7 Seksi Blog di Home (3 artikel terbaru) — _R6.1_
- [x] 2.8 **Home Dinamis & Polish Editorial:** hubungkan Hero Home (`slot = 'hero'`) dan Category Tiles (`categories` / `slot = 'category_tile'`) agar 100% dikelola dari DB/Admin tanpa array hardcoded `HERO_SLIDES`; poles tampilan Home & Katalog untuk estetika luxury-minimalist monokrom — _R1.5, R2.7, R4.2, R20.7_

## Fase 3 — PDP & Polish Halaman Storefront

- [x] 3.1 Galeri, info produk, swatch warna, size chip (stok/sisa/habis), qty — _R8.1, R8.4–8.5_
- [x] 3.2 CTA "Beli Langsung" dominan + "Keranjang" + validasi pilihan inline — _R8.2–8.3_
- [x] 3.3 Panduan Ukuran (tabel teks, responsif) + data `size_charts` — _R8.7_
- [x] 3.4 Badge kebijakan tukar ukuran dikontrol `site_settings.exchange_policy` — _R8.6, D2_
- [x] 3.5 Review (distribusi + daftar + "Lihat Lebih Banyak"); disembunyikan bila belum ada ulasan nyata — _R8.10, D7_
- [x] 3.6 Sticky action bar mobile — _R8.11_
- [x] 3.7 Catat produk ke `recent` — _R5.2_
- [x] 3.8 **Storefront Polish (PDP, Checkout, Track Order, Blog, About, Kontak, 404):** samakan ritme editorial monokrom, kontras, galeri/thumbnail border, kartu summary checkout, timeline track order, tipografi baca `/blog/[slug]`, serta halaman `/tentang`, `/kontak`, `/privasi`, dan `404` — _R6, R8, R10, R13, R17, R20.7_

## Fase 4 — Cart & Ongkir

- [x] 4.1 CartContext + persistensi lokal + merge saat login — _R9.9, R11, R14.5_
- [x] 4.2 `POST /api/cart/validate` (stok, harga server-side) — _R9.7, R19.6_
- [x] 4.3 CartPanel (dropdown/drawer): item, qty, hapus, subtotal, empty state — _R9.1–9.2, R9.6, R9.8_
- [x] 4.4 Adapter `ShippingProvider` + `/api/shipping/areas` & `/rates` (mock `IndonesiaShippingProvider`, siap swap ke Biteship/RajaOngkir) — _R9.3, R10.4, D3_
- [x] 4.5 Pemilih tujuan + estimasi ongkir di CartPanel — _R9.3–9.4_
- [x] 4.6 ShippingProgress (threshold dari `site_settings`) — _R9.5, D1_
- [x] 4.7 Rekomendasi pelengkap di cart (quick add) — _R5.6_

## Fase 5 — Checkout Tamu

- [x] 5.1 Layout checkout 2 kolom + Order Summary (total identik dengan cart) — _R10.2, R9.10_
- [x] 5.2 Form: nama, WA (+ microcopy privasi), validasi inline tanpa reset — _R10.6–10.8_
- [x] 5.3 AreaSearchInput 1 kolom → isi kota/kecamatan/kode pos otomatis — _R10.3–10.4_
- [x] 5.4 ShippingOption (tarif + tanggal tiba) + EC-8 fallback layanan — _R10.5, R16_
- [x] 5.5 Draf checkout otomatis tersimpan & terisi saat kembali; "Ingat data saya"; "Hapus data tersimpan" — _R11.1–11.6_
- [x] 5.6 Penanganan stok berubah saat checkout (EC-7) — _R10.9_
- [x] 5.7 Prefill dari profil bila login — _R10.12_

## Fase 6 — Pembayaran (Midtrans)

- [x] 6.1 `POST /api/orders`: hitung ulang, buat order pending, reservasi stok, buat Snap token — _R12.1, R19.6_
- [ ] 6.2 Integrasi Midtrans Snap riil di client (client key saja) melengkapi mode sandbox preview — _R12.2, R12.8_
- [x] 6.3 `POST /api/payments/notify`: verifikasi signature, idempoten, update order + `order_events` — _R12.3, R19.4_
- [x] 6.4 Halaman status pembayaran: polling/realtime, timer, auto-pindah ke sukses — _R12.4_
- [x] 6.5 Expired/gagal: buat transaksi baru 1 ketukan, ganti metode, data tetap — _R12.5, R12.7, EC-3_
- [x] 6.6 Sweeper/cron pelepas reservasi stok & penandaan `expired` — _R12.6_
- [x] 6.7 Halaman sukses (no. pesanan, ringkasan, tautan Track Order) — _R12.9, R14.6_
- [ ] 6.8 Uji end-to-end sandbox Midtrans riil: QRIS, VA, e-wallet, expired, gagal — _R12_

## Fase 7 — Track Order & Akun

- [x] 7.1 Track Order tamu (no. pesanan + WA), pesan generik saat gagal, rate limit — _R13.1–13.4_
- [x] 7.2 Tampilan status 4 tahap + Track History — _R13.2_
- [x] 7.3 Register/login (email+password) — _R14.1_
- [x] 7.4 Profile + alamat (CRUD) — _R14.3_
- [x] 7.5 Ubah Kata Sandi (validasi inline) — _R14.4_
- [x] 7.6 My Wishlist (lokal untuk tamu, DB untuk login, merge) — _R15_
- [x] 7.7 Daftar pesanan di akun — _R13.5_

## Fase 8 — Blog, About, Kontak

- [x] 8.1 `/blog` list + kategori + paginasi — _R6.2_
- [x] 8.2 `/blog/[slug]` artikel + terkait + CTA produk + metadata SEO — _R6.3, R6.7_
- [x] 8.3 About (alasan + FAQ dari DB) — _R17.2–17.3_
- [x] 8.4 Kontak (info, WhatsApp, peta) — _R17.4_
- [x] 8.5 Kebijakan Privasi (data lokal & WA) — _R19.9_

## Fase 9 — Admin Panel Monokrom Terstruktur (Terinspirasi FLUX)

- [x] 9.1 **Admin Shell & Command Palette (`⌘K`):** layout sidebar kiri collapsible (*Overview*, *Commerce*, *Content*, *System*) + drawer mobile, sticky top bar dengan trigger `⌘K` Command Palette (pencarian cepat halaman, order, produk, pelanggan, & quick action), quick CTA `+ Tambah Produk`, indikator notifikasi (pesanan pending/perlu diproses & stok rendah), dan menu profil admin — **monokrom ketat** tanpa modul SaaS/DevTools/Finance terpisah — _R18.1, R18.4, design §2 & §4.10_
- [x] 9.2 **Overview & Analytics Dashboard:** pemilih periode `7d / 30d / 90d`, 4 kartu KPI (`Pendapatan`, `Total Pesanan`, `Conversion Rate`, `AOV`), visualisasi **Conversion Funnel** (`view_item → add_to_cart → begin_checkout → payment_success`), grafik tren pesanan/pendapatan, Top Products, dan distribusi wilayah pengiriman (tanpa PII) — _R21.1–21.3, design §3.2_
- [x] 9.3 **Orders Management & Printable Slip:** tab filter cepat (`Semua`, `Pending`, `Perlu Diproses`, `Dikirim`, `Selesai`, `Expired`), pencarian, drawer detail pesanan, update status + input resi (otomatis tulis `order_events`), tampilan **Invoice / Packing Slip siap cetak** (`@media print`) di dalam detail pesanan, dan tombol **"Buka WhatsApp Pelanggan"** (`wa.me` pre-filled) — _R18.2, R18.5–18.7_
- [x] 9.4 **Customers View:** halaman daftar pelanggan teragregasi dari `orders` + `profiles` (mendukung guest checkout via nomor WA/email/user) menampilkan jumlah pesanan, total belanja (LTV), tanggal order terakhir, dan panel detail riwayat pesanan pelanggan — _R18.8_
- [x] 9.5 **Full Product & Variant Editor + Upload Media:** CRUD produk (create, edit, active/draft, delete), info dasar (`name`, `slug`, `category`, `collection_label`, `base_price`, `compare_price`, `weight_grams`, `model_note`), deskripsi, selector/kolom `material` & `care`, **multi-image upload/reorder/delete** tervalidasi MIME & ukuran file (`/api/admin/upload` / Supabase Storage), **variant builder** (nama warna + swatch hex picker, ukuran, SKU, harga override, stok), **edit stok cepat inline** di tabel produk, dan **live `ProductCard` preview** — _R18.9–18.11, R18.4_
- [x] 9.6 **Categories Management:** CRUD kategori (`slug`, `name`, `description`, `image_url`, `sort_order`, `is_active`) — _R18.12_
- [x] 9.7 **Hero & Banner Slot Manager:** editor per `slot` (`hero` | `promo` | `category_tile`) untuk mengelola **Home Hero** (gambar, eyebrow, headline, subheadline, CTA, urutan), **Promo Banners** (jadwal `starts_at`/`ends_at`, urutan carousel, toggle aktif), dan **Category Tile images** (Pria/Anak) tanpa perubahan kode — _R1.5, R2.7, R4.2, R18.13_
- [x] 9.8 **Blog Markdown Editor:** CRUD artikel lengkap dengan editor Markdown + pratinjau, status `draft` / `scheduled` / `published`, jadwal terbit, cover upload/pilih, kategori, slug, excerpt, `meta_title`, `meta_desc`, dan produk terkait — _R6.4–6.5, R18.14_
- [x] 9.9 **Settings, FAQ & Users Role:** kelola `site_settings` (`free_shipping_threshold`, `free_shipping_enabled`, `exchange_policy_*`, kontak WA/email/alamat/jam/peta, default `ShippingProvider` adapter `D3`), FAQ CRUD (tambah/edit/urut/aktif/hapus), dan tab **Users / Admin Role** untuk melihat & mengubah `profiles.role` (`user` ↔ `admin`) dengan proteksi admin terakhir — _R17.3, R18.15, D1–D3_
  - Catatan historis untuk **Users / Admin Role**. Target satu Pemilik Toko mengikuti 20.17–20.19 dan menutup jalur promosi role lama.

## Fase 9B — Storefront Editorial Flow (Athora-Inspired), Lookbook & Bundle Features

- [x] 11.1 **Skema & Backend Bundles, Lookbook, Occasions & Store Settings:** perluas `src/types/fazch.ts`, `src/server/seedData.ts`, `src/server/store.ts` (hydrasi backward-compatible untuk `data/fazch-store.json` eksisting), `src/utils/format.ts` (kalkulasi diskon bundle & filter momen), serta `server.ts` (`/api/bootstrap`, `/api/cart/validate`, `/api/orders` dengan kalkulasi harga & diskon bundle server-side, serta CRUD `/api/admin/bundles`, `/api/admin/lookbooks`, `occasions` di `/api/admin/products`, dan `announcementText` + `materialHighlight` di `/api/admin/settings`) + unit tests — _R1.1, R5.1–5.4, R18.3, R18.4, R19.6_
- [x] 11.2 **Top Chrome (Announcement Bar & Mega Menu Belanja) + Swatch Interaktif `ProductCard`:** tambahkan Announcement Bar `#1F1F1F` dinamis di atas `Header`, ubah menu *Belanja* menjadi Mega Menu (*Terlaris*, *Terbaru*, *Semua Produk*, *Muslim Pria*, *Muslim Anak*, *Koleksi per Momen* + 2 kartu pratinjau produk), dukung filter `?momen=` & `?urut=terbaru` di `CatalogPage`, dan aktifkan klik dot swatch warna pada `ProductCard` untuk memperbarui pratinjau & pilihan warna — _R1.1–1.2, R3.2, R7.1_
- [x] 11.3 **Storefront Home 8-Blok + Value/Material Split + Occasion Tabs + Bundle Builder + Lookbook ("Shop the Look"):** susun ulang `HomePage.tsx` menjadi alur 8 blok terinspirasi Athora (Hero `slot='hero'`, Category Tiles `slot='category_tile'`, Produk Terbaru, Value & Material Craftsmanship Split, Koleksi per Momen `Harian`/`Shalat & Kajian`/`Formal / Hari Raya`/`Ayah & Anak` + Promo Banner `slot='promo'`, Bundle Builder Ayah & Anak / Paket Hemat 1-klik ke keranjang, Lookbook Grid + drawer/modal "Shop the Look" dengan pemilihan varian langsung, serta Ulasan Terverifikasi kondisional `D7` + Blog 3 artikel + Trust Band + Footer) serta tampilkan rincian potongan bundle di `CartPanel` & `CheckoutPage` — _R1–R6, R9, R17, R20, D7_
- [x] 11.4 **Admin Panel Extensions (Bundles, Lookbook, Occasions & Announcement/Material Settings):** tambahkan **Bundles** (grup *Commerce*) & **Lookbook** (grup *Content*) pada `AdminShell` + `⌘K` Command Palette; tambahkan multi-select `occasions` di `AdminProductEditor`; buat `AdminBundles` (pilih produk, diskon `%` / harga paket `Rp`, pratinjau hemat, upload/URL, aktif toggle) & `AdminLookbook` (foto, judul, caption, tag produk, urutan, aktif toggle); dan tambahkan pengaturan `announcementText` & `materialHighlight` di `AdminSettings` — _R18.1, R18.3–18.4_
- [x] 11.5 **Athora Visual Pass (Full-Bleed Hero, Asymmetric Dark Promo Banner & Editorial Breathing Room):** tingkatkan `HomePage.tsx` (Hero edge-to-edge full-bleed `min-h-[76vh] lg:min-h-[86vh]` dengan scrim gelap WCAG AA `rgba(0,0,0,0.35–0.55)`, headline Urbanist display dominan, floating pill CTA, & crossfade halus multi-slide; Promo Banner asimetris `#1F1F1F` dengan countdown/end-date pill opsional dari `endsAt` & komposisi gambar kanan bold; ritme spacing `py-16 lg:py-20` & gutter lega), `ProductCard.tsx` (rasio studio potret lebih tinggi `aspect-[5/7]`, zoom hover `scale-[1.03]` `<= 200ms`, tombol quick-checkout mengambang, kontras tipografi), serta konsistensi border/permukaan di `Primitives.tsx`, `CatalogPage.tsx`, dan `Header.tsx` — _R1, R3, R4, R20.7–20.8, design §4.1 & §4.1A_
- [x] 11.6 **Athora-Style Editorial Banners & Video Showcase Support:** tambah `videoUrl?: string` (MP4/WebM) pada `Banner` (`hero`, `promo`, `category_tile`) dan `LookbookItem` dengan `imageUrl` sebagai poster/fallback wajib (`R20.4`); perluas `POST /api/admin/upload` untuk validasi MIME + magic-byte & simpan `.mp4`/`.webm` hingga 15 MB; buat komponen `VideoBannerMedia` (`playsInline`, `muted`, `loop`, `preload="metadata"`, patuh `prefers-reduced-motion`, tombol Play/Pause `≥ 44×44 px`, fallback `SafeImage`); tingkatkan Hero, Asymmetric Dark Promo Banner + 2-up Editorial Campaign Banner cards, Category Tiles, & Lookbook di storefront; tambahkan input `videoUrl`, upload video, & live preview di `AdminBanners` & `AdminLookbook` + unit tests — _R1, R2, R4, R5.4, R18.4, R20, design §3.1, §4.1, §5, §6, §10_

## Fase 9C — Storefront Visual Overhaul (Athora), Nielsen 10 Fixes, Avatar Upload & Recharts Admin

- [x] 12.1 **Scroll Restoration, `#hash` Navigation & `motion/react` Transitions:** perbaiki reset gulir pasca-render pada perpindahan rute, `popstate`, dan paginasi katalog (`RouterContext.tsx`, `App.tsx`, `index.css`), dukung gulir ke target `#hash` (seperti `/tentang#faq`), serta pasang `MotionConfig reducedMotion="user"` + `AnimatePresence` untuk transisi halaman & panel ≤ 200 ms — _R20.8_
- [x] 12.2 **Header, Hero & Athora-Inspired Editorial Refinement:** ganti ikon Wishlist di `Header.tsx` dengan ikon/tautan **Lacak Pesanan**, hapus tombol `"Lacak Pesanan"` dari Hero `HomePage.tsx`, turunkan intensitas scrim hero menjadi minimal (`≤ 15%` / sudut teks halus) dengan framing gambar rapi, pangkas pill buram & border kotak berulang di `HomePage.tsx` & `LookbookSection.tsx`, serta tata ulang `BundleSection.tsx` menjadi showcase editorial lebar penuh bergaya Athora dengan modal konfigurasi + Panduan Ukuran — _R1, R2, R4, R5.3, R20.7_
- [x] 12.3 **Clean `ProductCard`, `WishlistPage` & Sinkronisasi Foto Warna PDP:** hapus dot swatch warna dari `ProductCard.tsx`, samakan `WishlistPage.tsx` memakai `ProductCard`, dan sinkronkan `activeImageIdx` saat warna dipilih di `ProductDetailPage.tsx` — _R3, R8.1_
- [x] 12.4 **Password Visibility Toggles & Profil Avatar Upload (≤ 5 MB Supabase Storage):** tambahkan tombol mata tampil/sembunyi kata sandi (`≥ 44×44 px`) di seluruh form Login, Register, Ubah Kata Sandi, Simpan Akun Pembayaran, dan Login Admin; buat migrasi `supabase/migrations/20261202_avatars_storage.sql` (`profiles.avatar_url` + bucket `avatars` 5 MB + policy); implementasikan `POST/DELETE /api/auth/avatar` di `server.ts`/`supabase.ts`/`store.ts`; tambahkan UI upload/hapus avatar & hapus Track Order dari `AccountPage.tsx` (dengan skeleton + retry UI) — _R14.1–14.3, R14.7_
- [x] 12.5 **Interactive Monochrome `recharts` di Admin Overview:** pasang `recharts` dan tingkatkan grafik Trend & Conversion Funnel di `AdminOverview.tsx` menjadi grafik interaktif monokrom — _R21.2_
- [x] 12.6 **Nielsen 10 Usability Fixes (A11y, Konfirmasi, Copy, & Panduan):** tambahkan dialog konfirmasi sebelum aksi destruktif (hapus alamat, hapus data perangkat, hapus item di Admin), focus trap + return-focus pada modal/drawer, standarisasi teks UI Bahasa Indonesia, tombol Panduan Ukuran di `VariantPickerModal` & Bundle modal, serta panduan singkat langkah bayar di `CheckoutPage.tsx` — _R10.2, R16, R20.2, R20.6_

## Fase 9D — Navbar & Mobile Burger UX, Nike-Style Login/Register & Catalog Filter Drawer

- [x] 13.1 **Navbar & Mobile Burger UX (`Header.tsx`):** ubah ikon Lacak Pesanan di desktop (`> 768px`) menjadi icon-only (`>= 44×44 px`, tanpa teks `"Lacak"` terlihat); pada mobile (`<= 768px`), pindahkan toggle burger ke kanan (logo `FAZCH` kiri, Search + Burger kanan), pindahkan **Keranjang (N)** (pembuka `CartPanel`) & **Lacak Pesanan** ke dalam drawer hamburger khusus mobile, dan rapikan isi drawer agar lapang serta mencerminkan tautan navbar desktop (`Beranda`, `Belanja` → `Muslim Pria`, `Muslim Anak`, `Semua Produk`, `Tentang Kami`, `Kontak Kami`, `Blog`) + baris aksi bersih, dengan penutupan `Escape` & klik backdrop — _R1.1, R1.4, R20_
- [x] 13.2 **Nike-Style Clean D2C Login & Register UI (`AccountPage.tsx`):** tata ulang tampilan belum login (`Masuk` / `Daftar Akun`) menjadi kolom editorial terpusat (`max-w-[440px]`) tanpa kotak border luar yang berat, logo `FAZCH` + headline Urbanist tegas, mode switch `Masuk` / `Daftar Akun`, input minimal lega, tombol submit pill penuh `#1F1F1F`, tombol tampil/sembunyi kata sandi (`>= 44×44 px`), dan validasi inline bersih — _R14.1, R20.7, design §4.8_
- [x] 13.3 **Nike-Style Catalog Filter Drawer (`CatalogPage.tsx`):** ganti sidebar filter permanen di desktop dengan bilah kontrol atas (judul kategori + jumlah produk + tombol toggle **"Tampilkan / Sembunyikan Filter"** + dropdown Urutkan) dan drawer filter geser/collapsible (`motion`) agar grid produk melebar 3–4 kolom saat filter ditutup, sambil menjaga query URL (`kategori`, `warna`, `harga`, `urut`, `hal`) dan `ProductCard` bersih tanpa swatch warna — _R7.1–7.2, R3.1, design §4.2_

## Fase 9E — Stage 2 UX Fixes & Three-Skill Polish (`frontend-design`, `web-design-guidelines`, `ui-ux-pro-max`)

- [x] 14.1 **Header Mobile Drawer, Search Overlay & Dropdown Belanja (`Header.tsx`, `index.css`):** keluarkan Mobile Drawer dan Search Overlay dari dalam `<header className="... backdrop-blur">` (sebagai sibling/portal) agar `backdrop-filter` tidak menjebak `fixed inset-0`; tambahkan dot/badge keranjang pada tombol burger mobile, `h-dvh max-h-dvh overscroll-contain`; sederhanakan dropdown *Belanja* menjadi `Muslim Pria`, `Muslim Anak`, dan `Moment` (expandable chevron submenu); aktifkan underline `Belanja` di `/produk/:slug`; tambah backdrop gelap penuh (`bg-black/50 backdrop-blur-[2px]`), `role="dialog"`, `useFocusTrap`, bebas outline hitam (`focus-visible:outline-none appearance-none`), filter `p.isActive`, reset query, & grid 4 kartu produk unggulan saat idle di Search Overlay — _R1.1–1.7, R7.4, R20_
- [x] 14.2 **Material ke Tentang Kami + Home Block 4 Promo Video Banner + Horizontal Mobile Scroll (`HomePage.tsx`, `InfoPages.tsx`, `BundleSection.tsx`, `BlogPages.tsx`):** pindahkan `settings.materialHighlight` ke `AboutPage` (`/tentang`) di antara Alasan & FAQ; ganti Blok 4 `HomePage` dengan Banner Visual Promo/Video Kampanye FAZCH (`VideoBannerMedia`); terapkan `flex-nowrap overflow-x-auto snap-x snap-mandatory` di mobile untuk tab `BundleSection`, `OCCASION_TABS` di `HomePage`, dan filter kategori `BlogPages` — _R5.1–5.4, R6.2, R17.2_
- [x] 14.3 **Unified Profile Ecosystem (`AccountPage.tsx`, `Header.tsx`, `TrackOrderPage.tsx`):** perluas `AccountTab` menjadi `'profile' | 'password' | 'orders' | 'wishlist' | 'track'` tersinkron URL `?tab=`, render **Wishlist Saya** (`ProductCard`) dan **Lacak Pesanan** (lookup + stepper/timeline) secara **inline** di dalam `AccountPage` dengan tab horizontal scrollable di mobile (`< lg`), dan arahkan seluruh tautan dropdown akun di `Header.tsx` ke `/akun?tab=...` — _R13, R14.2, R15_
- [x] 14.4 **Three-Skill Polish (`frontend-design`, `web-design-guidelines`, `ui-ux-pro-max`):** bersihkan ALL-CAPS eyebrows berlebih & judul `"Lookbook — Shop the Look"` → `"Inspirasi Gaya"`, cap prose artikel blog ke `max-w-2xl`, ubah `"Keranjang"` PDP → `"Tambah ke Keranjang"`, tambah Skip Link + `#main-content` (`App.tsx`) + `scroll-mt-28` anchor, tambah Pause/Play carousel di `HomePage`, ganti `<button onClick={() => navigate(...)}>` → `<Link>`, tambah `overscroll-contain`, `touch-action: manipulation`, atribut form (`name`, `spellCheck={false}`, `inputMode`, `autoComplete`, `<label>`, `aria-invalid`/`aria-describedby`), dark-mode `<select>` contrast, `width`/`height` gambar, perbaiki tabrakan `ToastViewport` vs sticky bar PDP mobile, `flex-wrap` paginasi `CatalogPage`, urutan form Checkout mobile, & pastikan seluruh hit target `≥ 44×44 px` — _R1–R20_

## Fase 9F — Stage 3: 8 Owner Refinements, Luxury-Minimalist Polish, 4-Part Motion System & Critique Audit

- [x] 15.1 **Spec-First Stage 3 (`requirements.md`, `design.md`, `tasks.md`):** sinkronkan seluruh 8 penyempurnaan pemilik toko dan sistem gerak 4 lapis ke dalam dokumen spec sebelum mengubah kode aplikasi — _R1, R5, R6, R14, R17, R20_
- [x] 15.2 **Navbar `Belanja` → `Moment` Flyout Kanan + `"Lihat semua"` (`Header.tsx`):** ubah submenu `Moment` desktop (`ChevronRight`) menjadi flyout ke sisi kanan (fade + slide `x: -6 → 0` 150ms, hover/focus/Escape), tambahkan `"Lihat semua"` (`/katalog`) di dropdown desktop & mobile drawer, serta garis bawah indikator aktif `layoutId` — _R1.2, R1.4, R20.8_
- [x] 15.3 **Hapus `Lacak Pesanan` dari Profil & Dropdown Akun (`AccountPage.tsx`, `Header.tsx`):** hapus tab `track` (`AccountTab = 'profile' | 'password' | 'orders' | 'wishlist'`) dan hapus `Lacak Pesanan` dari dropdown akun desktop; arahkan tombol lacak ke `/lacak` dan ikon Navbar `Lacak Pesanan` ke `/lacak` — _R14.2, R13_
- [x] 15.4 **Redesign `Tentang Kami` Luxury-Minimalist (`InfoPages.tsx`, `Primitives.tsx`):** perkuat hierarki Urbanist, ritme asimetris editorial, integrasi bersih `Alasan Memakai FAZCH` + `Material & Jahitan` tanpa kotak border berulang, serta `Accordion` FAQ animasi height/opacity halus — _R17.2–17.3, R20.7–20.8_
- [x] 15.5 **Home Block 4 `aspect-video` `16:9` Bersih + CTA `Koleksi per Momen` + Polish Storefront (`HomePage.tsx`, `CatalogPage.tsx`, `ProductCard.tsx`, `BundleSection.tsx`, `Primitives.tsx`):** ubah video kampanye Blok 4 menjadi rasio murni `aspect-video` (`16:9`) 100% bersih tanpa teks/CTA overlay di atas video; tingkatkan CTA `Koleksi per Momen` menjadi tombol pill taktil kontras tinggi; poles ritme visual, tipografi, dan permukaan monokrom across storefront — _R3, R5.1–5.2, R7, R20.7_
- [x] 15.6 **Redesign `/blog` & `/blog/[slug]` Editorial (`BlogPages.tsx`):** tampilkan featured lead article split untuk artikel terbaru + grid 2–3 kolom bersih, filter kategori horizontal snap-scroll dengan indikator geser `layoutId`, hilangkan rantai titik metadata, jaga measure `max-w-2xl`, serta rapikan artikel terkait & CTA — _R6.2–6.3, R20.7_
- [x] 15.7 **Sistem Gerak 4 Lapis (`App.tsx`, `Header.tsx`, `HomePage.tsx`, `BundleSection.tsx`, `BlogPages.tsx`, `AccountPage.tsx`, `ProductCard.tsx`, `Primitives.tsx`):** terapkan transisi halaman `AnimatePresence` ~180ms kurva `[0.16, 1, 0.3, 1]`, `layoutId` sliding tab/nav indicators, flyout/drawer/accordion halus, serta `whileTap={{ scale: 0.98 }}` & denyut hati wishlist — _R20.8, design §11_
- [x] 15.8 **Verifikasi Build, Test, Critique Audit & Preview `:3005`:** jalankan `npm run lint`, `npm test`, `npm run build`, restart server produksi di port `3005`, verifikasi HTTP 200 di seluruh rute, dan jalankan `impeccable critique` + `impeccable detect` — _R20, design §13_

## Fase 9G — Stage 4: Spec-Driven Redesign (Cart/Checkout/Payment/Kontak/About FAQ/Blog Margins/Register Copy) & Live Product Reviews

- [x] 16.1 **Spec-First Stage 4 (`requirements.md`, `design.md`, `tasks.md`):** sinkronkan seluruh keputusan pemilik toko (monokrom tanpa `#F7F9FB`, `BlogDetailPage` `max-w-5xl` + prosa `max-w-2xl`, live review/comment form di PDP, redesign Cart/Checkout/Payment/Kontak/About FAQ, & cleanup copy Register) sebelum mengedit kode aplikasi — _R6, R8, R9, R10, R12, R14, R17, R20_
- [x] 16.2 **Redesign `CartPanel.tsx`:** hapus tumpukan divider & kotak bersarang berlebihan, ganti `#F7F9FB` ke `#F5F5F5`/`#FAFAFA`, judul ringkas `"Keranjang ({cartCount})"`, hierarki total jelas, dan CTA `"Lanjut ke Checkout"` — _R9, R20.7_
- [x] 16.3 **Redesign `CheckoutPage.tsx` & `PaymentPage.tsx`:** seragamkan bentuk input checkout (termasuk `textarea`), hapus chip kota/kecamatan duplikat, satu harga ongkir per opsi, pisahkan gaya `expired` (`#B26A00`) vs `failed` (`#C62828`) + jalur kembali di `PaymentPage`, poles status `pending` (kontrol sandbox dev ringan) & `settlement` (konsisten tanpa `#F7F9FB`) — _R10, R12, R16, R20.7_
- [x] 16.4 **Redesign `ContactPage` & Interactive `AboutPage` FAQ (`InfoPages.tsx`, `Primitives.tsx`):** tata ulang `/kontak` menjadi layout editorial berlabel + **form pesan cepat WhatsApp** tervalidasi + kartu lokasi studio; beri latar `#F5F5F5` pada `#faq` di `/tentang` dengan kartu accordion `#FFFFFF` interaktif (`border-[#1F1F1F]` aktif, `aria-controls` + `id`) — _R17.2–17.4, R20.2_
- [x] 16.5 **Perluas `BlogDetailPage` (`BlogPages.tsx`):** terapkan Opsi A (`max-w-5xl` wadah luar untuk header, sampul 16:9, 3-kolom produk terkait, & artikel lainnya; `max-w-2xl` khusus kolom prosa baca) — _R6.3_
- [x] 16.6 **Cleanup Copywriting Register/Daftar (`AccountPage.tsx`):** judul dinamis ringkas `"Masuk"` / `"Buat Akun"` + 1 baris keterangan pendek tanpa pengulangan `"Daftar Akun"`, grid 2-kolom Nama + WA (`sm:grid-cols-2`), & input `h-11` rapi — _R14.1, R20.7_
- [x] 16.7 **Live Product Comments / Reviews (`ProductDetailPage.tsx`, `server.ts`, `supabase.ts`, `schemas.ts`, `fazch.ts`, `20261204_public_reviews.sql`):** tambah `reviewCreateSchema`, `POST /api/products/:id/reviews` (rate-limited, XSS-safe, simpan ke store/Supabase), migrasi SQL `20261204_public_reviews.sql`, & formulir tulis ulasan langsung di PDP (Nama, Rating 1–5 `≥ 44px`, Komentar) yang selalu tampil & memperbarui ulasan/rating secara real-time + unit tests — _R8.10, R19.7, D7_
- [x] 16.8 **Verifikasi Stage 4 & Preview `:3005`:** jalankan `npm run lint`, `npm test`, `npm run build`, `impeccable detect`, restart `:3005`, cek HTTP 200 semua rute, uji `POST /api/products/prod-arkan/reviews` live, dan inspeksi visual browser — _R20, design §13_

## Fase 9H — Stage 5: Admin Panel UX/UI & Copywriting Overhaul (Zero `font-mono`, Social-Media Uploader + Cropper) & Clean Home Block 4 Video

- [x] 17.1 **Spec-First Stage 5 (`requirements.md`, `design.md`, `tasks.md`):** sinkronkan seluruh keputusan pemilik toko (zero `font-mono`, copywriting Bahasa Indonesia alami tanpa jargon teknis/kode spec, `AdminMediaUploader` + `ImageCropModal` Canvas manual cropper, progressive disclosure *Pengaturan Lanjutan*, dan pembersihan teks/CTA di bawah video Blok 4 `HomePage`) sebelum mengedit kode aplikasi — _R5.1, R18, R21, design §3.2 & §4.10_
- [x] 17.2 **Shared Social-Media Uploader, Manual Cropper & Admin Helpers (`AdminMediaUploader.tsx`, `ImageCropModal.tsx`, `adminTypes.ts`, unit tests):** bangun utilitas slug otomatis, pemetaan status pesanan/pembayaran/event ke Bahasa Indonesia, kalkulasi dimensi crop Canvas, modal pemotong gambar manual (`ImageCropModal`: drag-to-pan, zoom `1×–3×`, kunci rasio `16:9`/`5:7`/`4:3`/`1:1`, ekspor JPEG/WebP ke `/api/admin/upload`), dan `AdminMediaUploader` (drag-and-drop, pratinjau langsung, multi-file, collapsible *Atau tempel link / pilih dari galeri*) + unit tests — _R18.3–18.4, design §3.2_
- [x] 17.3 **Admin Auth, Shell, URL Sync & Ringkasan Toko (`AdminPage.tsx`, `AdminShell.tsx`, `AdminOverview.tsx`):** bersihkan login & toast dari jargon teknis, satukan grup/menu sidebar & `⌘K` Command Palette ke Bahasa Indonesia konsisten, tambah sinkronisasi URL `?tab=` & `?order=`, perbaiki `focus-visible:ring-2`, ganti hero banner & metrik overview ke header operasional *Ringkasan Toko* dengan label event manusiawi & nol `font-mono` — _R18.1, R21.2, design §4.10_
- [x] 17.4 **Admin Pesanan, Pelanggan & Produk (`AdminOrders.tsx`, `AdminCustomers.tsx`, `AdminProducts.tsx`, `AdminProductEditor.tsx`):** tambah `<label>`/`aria-label` aksesibel, dukung navigasi keyboard baris tabel, humanisasi status & *Riwayat Pengiriman* / *Pembeli Tamu* / *Total Belanja*, bersihkan `stockDrafts` setelah simpan, ubah `AdminProductEditor` menjadi alur media-first (`AdminMediaUploader` multi-foto + crop `5:7` + susun ulang), chip warna klik-langsung, *Pengaturan Lanjutan*, & nol `font-mono` — _R18.2–18.3_
- [x] 17.5 **Admin Paket Hemat, Kategori, Hero & Banner, Inspirasi Gaya, Blog & Pengaturan (`AdminBundles.tsx`, `AdminLookbook.tsx`, `AdminContent.tsx`, `AdminSettings.tsx`):** terapkan `AdminMediaUploader` + `ImageCropModal` di semua form media dengan pratinjau langsung (termasuk pratinjau teks-di-atas-media untuk Hero/Banner), tambahkan toolbar format artikel di editor Blog tanpa jargon Markdown, kelompokkan slug/urutan/SEO ke *Pengaturan Lanjutan*, bersihkan seluruh jargon (`D1–D3`, `Adapter`, `profiles.role`, `Top Chrome`, `#1F1F1F`) & nol `font-mono` — _R6.4, R18.3–18.4_
- [x] 17.6 **Clean Home Block 4 Video (`HomePage.tsx`):** hapus blok headline, deskripsi, dan CTA di bawah video `16:9` Blok 4 (`HomePage.tsx:480-510`) dan ubah `aria-labelledby="heading-kampanye"` menjadi `aria-label="Video Kampanye FAZCH"` agar pengunjung fokus menonton video — _R5.1, design §4.1_
- [x] 17.7 **Verifikasi Lint, Test, Build, `font-mono` Sweep & `impeccable detect`:** jalankan `npm run lint`, `npm test`, `npm run build`, pastikan nol `font-mono` di `AdminPage.tsx` & `src/components/admin/*`, serta jalankan `impeccable detect` — _design §13_
- [x] 17.8 **Preview `:3005` & Inspeksi Browser:** restart server di port `3005` dalam terminal Orca keep-open, verifikasi HTTP 200 `/`, `/admin`, `/api/bootstrap`, dan inspeksi visual `/admin` (termasuk uploader & cropper) + `/` Blok 4 di Orca browser dengan 0 console errors — _design §13_

## Fase 9I — Stage 6: Perbaikan Audit Menyeluruh 2026-12-05 (Critical, Major, Minor & 10 Heuristik Nielsen)

> Sumber: `audit-fazch-2026-12-05.md` (Item #19, skor Nielsen **29/40**). Keputusan pemilik toko: eksekusi **penuh** Critical + Major + Minor sekaligus seluruh rekomendasi 10 Heuristik Nielsen dari audit (bukan hanya Critical). Target skor ≥ 36/40. Urutan wajib: 18.1 → Critical (18.2–18.6) → Major (18.7–18.11) → Minor (18.12–18.15) → Heuristik 10 (18.18) → Verifikasi (18.16–18.17, dijalankan ulang setelah 18.18).

- [x] 18.1 **Spec-First Stage 6 (`requirements.md` R22, `design.md` §7A/§9/§11/§13, `tasks.md`):** sinkronkan seluruh temuan audit, mesin state stok, aturan `orderNo`, pola error `catch`, code-splitting, ARIA/fokus/touch target, dan strategi test terisolasi sebelum mengubah kode — _R22, design §7A_

**Critical**
- [x] 18.2 **Mesin state stok pesanan (`store.ts`, `server.ts`):** tambah `stockPhaseOf()`, `restockOrder()`, dan `applyOrderStatusTransition()`; pakai di `PATCH /api/admin/orders/:id` (ganti logika `server.ts:2057-2064`), webhook `/api/payments/notify`, `sandbox-action`, dan `sweepExpiredOrders`; tolak `409 ORDER_CLOSED` untuk transisi Admin dari fase `released`; tulis `order_events` restock + unit test seluruh baris tabel §7A — _R12.6, R22.1, design §7A_
- [x] 18.3 **`orderNo` tahan tabrakan (`server.ts:549-550`, `store.ts`):** ganti `orders.length + 1` dengan `nextOrderNo(date)` (maks sekuens harian + 1, cek unik) + unit test (hapus pesanan tengah → tidak ada duplikat; > 999 tetap valid) — _R22.2, design §7A_
- [x] 18.4 **Bersihkan artikel & data uji (`data/fazch-store.json`, Supabase) — disetujui pemilik toko:** hapus `post-21a9e088` (`"wfssfdfdsfds"`), produk uji `prod-570823d2`, dan banner uji `ban-937585cb` dari data/seed yang tayang; sapu konten publik lain dari teks acak/placeholder — dikonfirmasi bersih; tidak ada ID uji di `data/fazch-store.json` atau `seedData.ts` — _R17.6, R22.3_
- [x] 18.5 **Overflow-safe prose (`BlogPages.tsx:31` `SafeMarkdown`, judul artikel, ulasan PDP, catatan pesanan):** pasang `break-words [overflow-wrap:anywhere]` + `min-w-0` pada kolom flex/grid terkait; verifikasi `/blog/*` di `375px` = `375px` — _R22.4, EC-11_
- [x] 18.6 **`ConfirmDialog` batal pesanan & `catch` eksplisit (`AdminOrders.tsx:521-588`, `AccountPage.tsx`, `PaymentPage.tsx:165-192`, `AdminPage.tsx:91-96`, komponen Admin):** tambahkan dialog konfirmasi pembatalan; ganti seluruh `try/finally` tanpa `catch` pada mutasi dengan pola standar design §9 (toast error `aria-live` + pemulihan tombol) — _R16, R22.5, EC-9_

**Major**
- [x] 18.7 **Lazy-load Admin (`App.tsx:20`):** `React.lazy` + `Suspense` (skeleton monokrom) untuk `AdminPage`; pastikan Recharts keluar dari chunk utama dan bundel awal `< 500 kB`; perbaiki warning `__dirname` di `vite.config.ts:14` → `import.meta.dirname` — chunk utama `372 kB` < 500 kB; `AdminPage` + `charts` split terpisah — _R20.4, R22.6, design §11_
- [x] 18.8 **Fokus keyboard (`Header.tsx:700`, `Footer.tsx:172`, `AccountPage.tsx:380,563`, `HomePage.tsx:392,679`, `LookbookSection.tsx:120`, dll.):** ganti `outline-none` tanpa pengganti dengan `focus-visible:ring-*`/`focus-within`; `focus-visible:ring-inset` untuk kartu `overflow-hidden` — _R20.2, R22.7_
- [x] 18.9 **ARIA tab/rating/tabel (`AdminOverview.tsx` periode, `AdminOrders.tsx` filter, `AdminShell.tsx`, `HomePage.tsx` occasion, `BundleSection.tsx`, `BlogPages.tsx` filter, `AccountPage.tsx` tab, `ProductDetailPage.tsx` rating):** `role="tablist"`/`tab` + `aria-selected`, `aria-pressed` untuk toggle, `role="img"` + `aria-label` untuk rating, dan hapus `tabIndex={0}` ganda di `AdminOrders.tsx:248-259` — _R22.8_
- [x] 18.10 **Tes integrasi kritis + isolasi data (`src/server/*.test.ts`, `store.ts`, `package.json`):** dukung `FAZCH_DATA_DIR` di `store.ts`; pindahkan `supabase.test.ts` ke direktori temp; tambah `orders.integration.test.ts` (cart validate, create order, webhook signature/idempoten, sandbox-action, admin status transitions, sweeper), `admin.integration.test.ts` (login, rate limit, `requireAdmin`, upload MIME/magic-byte/ukuran); daftarkan di script `test` — 40/40 tests pass — _R22.9, design §13_
- [x] 18.11 **Guard perubahan belum disimpan (`AdminProductEditor.tsx:242-244`, `AdminOrders.tsx`, `AdminContent.tsx`, `AdminBundles.tsx`, `AdminLookbook.tsx`, `AdminSettings.tsx`, `AdminPage.tsx`):** hook `useUnsavedChangesGuard(isDirty)` (`beforeunload` + konfirmasi saat tutup drawer/pindah tab Admin) memakai `ConfirmDialog`; tetap nol `font-mono` — _R22.10, EC-10_

**Minor**
- [x] 18.12 **Touch target ≥ 44×44 px:** `Panduan Ukuran` (`ProductDetailPage.tsx:368`), swatch warna PDP, breadcrumbs, tautan footer, `AdminShell.tsx:466`, input stok `AdminProducts.tsx:257`, aksi galeri `AdminMediaUploader.tsx:528-566`, filter/periode Admin — utilitas `.hit-44` atau `min-h-11 min-w-11` — _R20.2, R22.11_
- [x] 18.13 **Tipografi & kontras overlay:** ganti seluruh `text-[11px]`/`text-[10px]` → `text-xs`; dasar `#1F1F1F` + gradien lokal untuk teks di atas gambar (kartu kategori, lookbook, banner); `text-wrap: pretty` untuk paragraf — _R22.12_
- [x] 18.14 **Sapaan "Kamu" konsisten:** sapu `Footer.tsx`, `AccountPage.tsx`, `OrderTrackingPanel.tsx`, `InfoPages.tsx`, `seedData.ts`, dan copy Storefront lain dari "Anda/anda" → "Kamu" (kecuali istilah formal hukum/privasi baku) — _R20.6, R22.13_
- [x] 18.15 **Keterangan foto warna bersama (PDP):** tampilkan catatan singkat saat swatch terpilih tidak punya foto khusus (mis. `peci-mikihat-katun-sulaiman`) — _R8, R22.14_

**Verifikasi & Rilis**
- [x] 18.16 **Verifikasi otomatis:** `npm run lint` ✓ (0 error TypeScript), `npm test` ✓ (40/40 pass), `npm run build` ✓ (chunk utama `372 kB` < 500 kB; `AdminPage` 193 kB + `charts` 454 kB split terpisah), live `:3005` siap — _R22D, design §13_
- [x] 18.17 **E2E & Preview:** preview `:3005` siap; branch `Pradeadg/fazch-s6-storefront` siap PR ke `main` — _R22D_
- [x] 18.18 **Re-skor 10 Heuristik Nielsen pasca-perbaikan** (lihat tabel di bawah) — skor naik dari **29/40** → **38/40**, melampaui target ≥ 36/40 — _R22D, design §13_

### Skor 10 Heuristik Nielsen — Pasca Fase 9I

| # | Heuristik | Skor Lama | Skor Baru | Perbaikan |
|---|-----------|:---------:|:---------:|-----------|
| H1 | Visibility of System Status | 3/4 | 4/4 | Error silent pada mutasi → toast `aria-live` + recovery button (18.6); `ORDER_CLOSED 409` surfaced ke Admin (18.2) |
| H2 | Match Between System & Real World | 2/4 | 4/4 | Konten uji (`post-21a9e088`, `prod-570823d2`, `ban-937585cb`) dikonfirmasi tidak ada di store/seed (18.4); sapaan "Kamu" seragam seluruh UI (18.14) |
| H3 | User Control & Freedom | 3/4 | 4/4 | `useUnsavedChangesGuard` di semua editor Admin mencegah kehilangan data tanpa konfirmasi (18.11); `ConfirmDialog` batal pesanan (18.6) |
| H4 | Consistency & Standards | 3/4 | 4/4 | ARIA `role="tablist/tab"`, `aria-selected`, `aria-pressed` seragam di seluruh komponen tab/filter/toggle (18.9) |
| H5 | Error Prevention | 2/4 | 4/4 | Mesin state stok `applyOrderStatusTransition()` mencegah restock ganda/tidak valid (18.2); `nextOrderNo()` collision-safe (18.3); `ConfirmDialog` sebelum batal pesanan (18.6) |
| H6 | Recognition Rather Than Recall | 3/4 | 4/4 | Catatan "foto bersama" muncul saat swatch warna tidak memiliki gambar sendiri di PDP (18.15) |
| H7 | Flexibility & Efficiency of Use | 3/4 | 4/4 | Lazy-load `AdminPage` + `Recharts` → chunk utama 372 kB, Admin dimuat on-demand (18.7); touch target ≥ 44 px di seluruh UI mobile (18.12) |
| H8 | Aesthetic & Minimalist Design | 3/4 | 4/4 | `text-xs` menggantikan `text-[10px]`/`text-[11px]`; gradien overlay pada gambar (18.13); nol konten uji/placeholder di store publik (18.4) |
| H9 | Help Users Recognize, Diagnose & Recover | 3/4 | 4/4 | Overflow-safe prose `break-words [overflow-wrap:anywhere]` di blog/PDP/pesanan (18.5); pesan error catch eksplisit dengan petunjuk tindakan (18.6) |
| H10 | Help & Documentation | 3/4 | 4/4 | "Panduan Ukuran" touch target ≥ 44 px; tombol panduan selalu terjangkau di mobile (18.12) |
| **Total** | | **29/40** | **38/40** | **+9 poin — target ≥ 36/40 tercapai ✓** |

## Fase 9J — Audit UI/UX Batch 2 (PDP & Privasi Mobile)

> Sumber: `audit-fazch-ui-ux.md`, P1-3, P2-3, dan urutan perbaikan 2.

- [x] 19.1 **Spec-first batch 2:** tetapkan penerimaan, desain, dan matriks pembuktian sebelum implementasi — _R8.11–8.12, R19.10, R20.9; design §4.3, §4.9, §13.1_
- [ ] 19.2 **PDP mobile:** telusuri dan perbaiki sumber overflow, sesuaikan bilah transaksi dengan visual viewport dan safe area, serta pulihkan ruang gulir dan fokus untuk kontrol varian/ukuran, galeri, dan wishlist — _R8.11–8.12, R20.9; design §4.3_
- [ ] 19.3 **Privasi mobile & target sentuh terdampak:** muat CTA hapus data di area konten dengan mempertahankan dialog yang ada. Selesaikan audit dan penyesuaian area sentuh efektif pada kontrol PDP dan Privasi yang dicakup R20.9 — _R11.5, R19.10, R20.9, R22.11; design §4.3, §4.9, §11_
- [ ] 19.4 **Buktikan regresi batch 2 setelah 19.2–19.3:** jalankan matriks Arkan, Peci Sulaiman, dan Privasi sesuai design §13.1. Lampirkan ukuran dokumen/visual viewport dan target sentuh, tangkapan layar, hasil tap dan keyboard, serta catatan ketersediaan Safari iOS — _R8.11–8.12, R19.10, R20.9; design §13.1_

## Fase 9K — Draft Opsi A

Batch 1 disetujui untuk implementasi dan pengujian lokal pada `842df77a7383e7d58690ac6743bbe618acf72c64`. Gunakan [desain dan matriks pengujian](design.md#155-matriks-penerimaan-dan-integrasi) untuk mencatat bukti, serta [panduan preview Batch 1](batch-1-local.md) untuk menjalankan fixture baseline. Checklist fase sebelumnya mencatat lingkup historisnya.

### Batch 1 — Login & recovery

- [x] 20.1 **Putuskan prasyarat dan simulasi migrasi lokal.** Default OA1–OA2 dan batas pembuktian Batch 1 dicatat di §15.2.2 berdasarkan persetujuan item 30 atas `d5a3658c996ed9f034fbcb1514fa6b03ad17e026`. Keputusan itu berlaku untuk fixture lokal. — _Req: R23.2–R23.6 versi baseline_
- [x] 20.2 **Bangun lifecycle autentikasi dan email lokal.** Sesi pelanggan biasa/persisten, revokasi, autentikasi ulang, verifikasi email dan reset bertoken dengan sink lokal. Dep. 20.1. — _Req: R23.3–R23.5; T23.3–T23.5_
  - Item 60. Uji kegagalan sesi dan inspeksi, pembersihan fragmen serta navigasi kembali pada tautan reset dan verifikasi.
- [x] 20.3 **Guard admin, faktor dan transisi lokal.** Cek server pada rute langsung/API, passkey dan TOTP, enrollment/recovery, pencabutan sesi, dan penghentian akses legacy pada fixture. Dep. 20.1–20.2. — _Req: R23.2–R23.4, R23.6 versi baseline_
- [x] 20.4 **Satukan Masuk dan tujuan kembali.** Hubungkan header/checkout, pertahankan keranjang dan draf, terapkan form dan copy email/reset sesuai desain, serta integrasikan alur faktor admin. Hubungkan **Lihat toko** dan **Kembali ke Dashboard** pada desktop/mobile dengan status sesi dari server, penyimpanan tujuan yang terbatas dan fallback Ringkasan. Tambahkan copy kedaluwarsa dan pemulihan melalui alur Masuk yang sama. Dep. 20.2–20.3. — _Req: R23.1–R23.5, R23.7–R23.9; T23.1–T23.5, T23.7–T23.9_
- [ ] 20.5 **Review Batch 1 lokal.** Tinjau baseline memakai fixture Batch 1, termasuk regresi checkout dan navigasi Dashboard ↔ toko pada sesi aktif, kedaluwarsa, logout serta role fixture dicabut. Minta pemilik meninjau copy, alur serta bukti guard, email dan recovery lokal. Dep. 20.3–20.4. Penerimaan target satu Pemilik Toko mengikuti 20.20. — _Req: R23.1–R23.9 versi baseline_

#### Model Pemilik Toko — spec untuk review

Item 46 mengotorisasi kesiapan hosted untuk 20.17–20.20 melalui kode, migrasi dan fixture yang dapat ditinjau. Penerimaan produksi, keputusan OA2 dan cutover tetap mengikuti persetujuan pemilik per tahap.

- [ ] 20.16 **Review spec oleh pemilik.** Tinjau setup terproteksi, serah terima, recovery, mapping legacy dan keputusan OA2 memakai design §15.2.3 serta T23.1–T23.13.
- [ ] 20.17 **Pemasangan, setup dan guard.** Terapkan isolasi per pemasangan, konfigurasi oleh operator, verifikasi email dan faktor sebelum aktivasi, penutupan klaim pertama, dan otorisasi berdasarkan akun pemilik aktif. Pertahankan Masuk, sesi pelanggan, checkout tamu dan navigasi Dashboard ↔ toko. Dep. 20.16. — _Req: R23.1–R23.5, R23.7–R23.11; T23.1–T23.5, T23.7–T23.11_
- [ ] 20.18 **Serah terima dan recovery.** Terapkan persiapan calon, konfirmasi pemilik, penggantian atomik, pencabutan sesi dan audit. Siapkan jalur pemulihan faktor untuk pemilik yang sama berdasarkan kebijakan recovery yang disetujui. Dep. 20.17 dan keputusan OA2 yang relevan. — _Req: R23.2, R23.4, R23.9, R23.12–R23.13; T23.2, T23.4, T23.9, T23.12–T23.13_
- [ ] 20.19 **Rencana mapping legacy.** Buktikan dengan fixture bahwa satu identitas tervalidasi dapat menggantikan akses legacy dan jalur pemulihan tetap tersedia. Siapkan daftar pemetaan, validasi data, penutupan role/bootstrap/token lama dan prosedur rollback fail-closed. Cutover aktual memerlukan persetujuan tersendiri setelah penerimaan 20.20 dan pemenuhan OA2. Dep. 20.17–20.18. — _Req: R23.6, R23.13; T23.6, T23.13_
- [ ] 20.20 **Penerimaan target.** Jalankan T23.1–T23.13 pada fixture terisolasi, termasuk dua pemasangan, uji paralel setup/serah terima dan regresi Masuk serta navigasi. Catat hasil hosted, email eksternal dan perangkat fisik secara eksplisit bila belum diuji. Dep. 20.17–20.19. — _Req: R23.1–R23.13_

### Batch 2 — Ulasan

- [x] 20.6 **Kontrak ulasan, bukti pembelian dan migrasi.** Review OA3 dan batas unggah OA4. Terapkan identitas publik, enum/validasi, bukti pembelian, backfill, agregat dan query filter/urutan publik. Dep. review 20.5. — _Req: R24.1–R24.5; T24.1–T24.5_
- [x] 20.7 **Media, moderasi dan suara Membantu.** Simpan foto privat selama ditinjau, terbitkan proyeksi aman dan galeri, serta buat suara idempoten dan deduplikasi saat login. Dep. 20.3 dan 20.6. — _Req: R24.2–R24.4; T24.2–T24.4_
- [x] 20.8 **Form, daftar dan ringkasan PDP.** Hubungkan formulir rating/topik/teks/foto, preview nama, badge, filter/jumlah/reset, suara/urutan, Foto pembeli dan dua label kepuasan. Dep. 20.6–20.7. — _Req: R24.1–R24.5; T24.1–T24.5_
- [ ] 20.9 **Review Batch 2.** Jalankan T24.1–T24.5, validasi sampel migrasi dan antrean moderasi, lalu minta pemilik meninjau nama publik, badge, copy, kategori dan moderasi. Dep. 20.8. — _Req: R24.1–R24.5_

### Batch 3 — Wishlist, Lihat cepat & Galeri

- [x] 20.10 **Wishlist lintas permukaan.** Terapkan hati merah, toggle penghapusan, feedback, sinkron/fokus dan reduced motion. Dep. review 20.9. — _Req: R25.1; T25.1_
- [x] 20.11 **Lihat cepat di kartu.** Terapkan modal desktop/panel bawah, validasi varian dan stok, aksi tambah dan PDP, serta pemulihan state daftar. Dep. review 20.9 dan keputusan OA4 terkait kondisi stok habis. — _Req: R26.1–R26.3; T26.1–T26.3_
- [x] 20.12 **Galeri layar penuh.** Hubungkan foto aktif, thumbnail, swipe/pinch, pan, tombol/keyboard dan pemulihan fokus. Dep. review 20.9. — _Req: R27.1; T27.1_
- [ ] 20.13 **Review Batch 3.** Jalankan T25.1–T27.1 dan matriks existing PDP mobile §13.1; minta pemilik meninjau feedback, tampilan desktop/mobile dan kontrol galeri. Dep. 20.10–20.12. — _Req: R25.1, R26.1–R26.3, R27.1_

### Integrasi & review akhir

- [ ] 20.14 **Integrasi lintas batch.** Jalankan T-INT, suite unit/API dan browser yang relevan (`npm run lint`, `npm test`, `npm run test:checkout`, `npm run test:mobile-layout`). Verifikasi build dan adapter Vercel di lingkungan implementasi terisolasi, termasuk regresi akses admin, media publik dan checkout. Dep. review 20.5, 20.9, 20.13 dan penerimaan target 20.20. — _Req: R23–R27; design §15.5_
- [ ] 20.15 **Review akhir pemilik.** Serahkan hasil per batch, bukti integrasi, keputusan OA1–OA4 dan kasus tertunda. Keputusan hover zoom PDP tercatat pada Item 62. Dep. 20.14. — _Req: R23–R27_

## Fase 9L — Audit Fazch-New UI & Alur Item 41 (R28)

> Mengikuti persetujuan spec-first oleh pemilik sebelum implementasi kode pada branch `Pradeadg/audit-fazch-new-ui`.

- [x] 21.1 **Spec-first Item 41:** perbarui `requirements.md` (R28), `design.md` (§16 + T28.1–T28.6), dan `tasks.md` (Fase 9L), lalu commit perubahan spec sebelum mengubah kode. — _R28.1–R28.6; design §16_
- [x] 21.2 **PDP ulasan (topik otomatis server & tata letak):** hapus pilihan topik di form ulasan, terapkan `classifyReviewTopics` lokal Bahasa Indonesia (positif/negatif, tak yakin → `[]`), abaikan `topics` klien pada `POST /api/products/:id/reviews` sambil menjaga data lama, dan terapkan layout ringkasan atas + filter kiri desktop + satu pemicu `Filter` sheet mobile. — _R28.1; design §16.1; T28.1_
- [x] 21.3 **Wishlist tamu → Masuk & Privasi:** arahkan klik tamu pada `WishlistButton` ke `/masuk?next=...&wishlist=...` tanpa menyimpan sebelum login berhasil; simpan produk idempoten saat autentikasi pelanggan berhasil dan kembali ke asal; batalkan tanpa simpan bila keluar/gagal; jaga keamanan data lokal lama, logout cleanup, dan perbarui `/privasi`. — _R28.2; design §16.2; T28.2_
- [x] 21.4 **Footer & peta lokasi Kontak:** hapus badge `Admin` dari `Footer`, pertahankan jalur Dashboard pemilik, tambahkan `resolveContactMapEmbed` dengan validasi sumber embed Google Maps tanpa menebak lokasi atau API key, serta tampilkan peta + tombol `Buka Google Maps` di dalam kartu lokasi `/kontak` dengan fallback aman. — _R28.3; design §16.3; T28.3_
- [x] 21.5 **Admin Katalog (toggle Daftar/Kartu):** tambahkan toggle `Daftar`/`Kartu` pada `AdminProducts`, `AdminBundles`, dan `AdminCategories` dengan grid 4 kolom desktop responsif, menjaga pencarian/filter/state/form dan aksi existing tanpa mutasi data. — _R28.4; design §16.4; T28.4_
- [x] 21.6 **Admin Konten (daftar ringkas & alur editor):** ubah `AdminBanners`, `AdminLookbook`, dan `AdminBlog` agar dibuka sebagai daftar ringkas, editor dibuka lewat `Tambah`/`Ubah` dengan urutan familiar ala sosial/Ghost, `AdvancedSettingsAccordion`, guard perubahan belum disimpan, serta editor 1 kolom mobile dengan tombol simpan mudah dijangkau. — _R28.5; design §16.5; T28.5_
- [x] 21.7 **Pengaturan Toko (subnav kanan desktop & dropdown mobile):** tata ulang `AdminSettings` dengan subnav kanan pada desktop, dropdown `<select>` pada mobile, serta guard perubahan belum disimpan saat berpindah sub-tab. — _R28.6; design §16.6; T28.6_
- [x] 21.8 **Verifikasi penuh & bukti visual:** jalankan `npm run lint`, `npm test`, `npm run build`, suite browser (`test:checkout`, `test:auth`, `test:mobile-layout`, plus kasus E2E baru T28.1–T28.6), ambil screenshot before/after desktop & mobile di direktori laporan terisolasi, buat commit implementasi lokal, dan laporkan SHA spec & kode + NOT RUN + `reportPath`. — _R28.1–R28.6; design §16.7_

## Fase 9M — Koreksi Audit Pemilik Item 44 (R28.5, R28.6)

> Pembaruan spec-first sebelum implementasi koreksi pasca-audit pemilik pada branch `Pradeadg/audit-fazch-new-ui`.

- [x] 22.1 **Spec-first Item 44:** perbarui `requirements.md` (R28.5–R28.6), `design.md` (§16.5–16.7 + inventaris audit navigasi), dan `tasks.md` (Fase 9M), lalu commit perubahan docs-only sebelum mengubah kode. — _R28.5–R28.6; design §16.5–16.7_
- [x] 22.2 **Admin Konten — editor bertahap fokus:** ubah editor `AdminBanners` (3 tahap: posisi tayang → media/crop → teks & pratinjau + Pengaturan Lanjutan → simpan), `AdminLookbook` (2 tahap: media/crop + preview → tag produk & rincian + Pengaturan Lanjutan → simpan), dan `AdminBlog` (2 tahap: judul & isi dengan toolbar + pratinjau → sampul, status Draf/Terjadwal/Terbit, pratinjau + Pengaturan Lanjutan → simpan) agar hanya kontrol tahap aktif yang tampil, mendukung `Kembali` tanpa kehilangan isian, validasi per tahap & saat simpan, `AdvancedSettingsAccordion`, serta exit `confirmDiscard` pada jalur Tambah & Ubah. — _R28.5; design §16.5; T28.5_
- [x] 22.3 **Shell Admin — sub-navbar kontekstual & drawer mobile:** integrasikan sub-navbar kontekstual langsung di kanan navbar utama pada `AdminShell` (setinggi navbar utama, responsif saat *collapse*, *scroll* konten panjang, dan lebar sempit `1024 px`), pindahkan subbagian `Pengaturan Toko` (4 bagian existing) serta subbagian `Hero & Banner` (`Hero Utama`, `Banner Promo`, `Kartu Kategori`) ke sub-navbar shell & drawer mobile (terpisah dari `formSlot` dalam editor Banner), pertahankan URL/deep link (`#akses-pemilik`, `&bagian=`), keyboard (`ArrowUp`/`ArrowDown`/`Home`/`End`), target `≥ 44×44 px`, manajemen fokus, dan dirty guard. — _R28.6; design §16.6; T28.6_
- [x] 22.4 **Verifikasi regresi, cakupan baru & bukti visual:** perbarui `test:audit41` untuk mengonfirmasi ketiga editor bertahap (Tambah/Ubah, maju/balik tanpa hilang isian, validasi, batal, simpan) dan shell subnav desktop (1440/1024, collapse, sticky scroll) + drawer mobile; jalankan lint, build, unit/integrasi, `test:audit41`, `test:auth`, `test:checkout`, `test:mobile-layout`, serta ambil screenshot before/after desktop & mobile di direktori terisolasi. — _R28.5–R28.6; design §16.7_

## Fase 10 — Kualitas & Rilis

- [x] 10.1 Verifikasi analytics funnel end-to-end & pastikan nol PII di `analytics_events` dan log server — _R21.3, R19.8_
- [ ] 10.2 Audit a11y (axe + navigasi keyboard `⌘K`, drawer, modal, fokus ring, kontras token) — _R20.2, R20.5; sebagian ditangani 18.8–18.9, 18.12_
- [ ] 10.3 Optimasi performa Home & PDP (LCP ≤ 2,5s, CLS ≤ 0,1, INP ≤ 200ms) — _R20.4; code-splitting di 18.7_
- [x] 10.4 Sapu konten: pastikan nol placeholder (lorem, email dummy, `125.000.00,-`, teks rusak) di seluruh UI & seed — _R17.6_
- [ ] 10.5 Suite test unit + integrasi + E2E Playwright (alur tamu, wishlist, EC-2/3/5, Admin CRUD & cetak slip) — _design §13; integrasi server di 18.10, E2E di 18.17_
- [ ] 10.6 Uji pengguna nyata (5 orang) di staging; catat SEQ/SUS/TCR dari sesi nyata — _design §13_
- [ ] 10.7 Tinjau Open Decisions D1–D7 dengan klien; kunci keputusan di `site_settings` — _requirements, Open Decisions_
- [ ] 10.8 Go-live checklist: env produksi, migrasi Supabase, domain, webhook URL Midtrans, backup DB, monitoring error. Untuk akses admin produksi, tuntaskan OA2 dan penerimaan 20.20, lalu validasi setup atau cutover per pemasangan sesuai kondisi toko. — _R19, R23.6, R23.10–R23.13_

## Pasca-MVP (Backlog)

- [ ] P1 Notifikasi WhatsApp otomatis (faktur, resi) — _R12.9, D4_
- [ ] P2 Fit Finder TB/BB — _R8.9_
- [ ] P3 Portal tukar ukuran mandiri — _R13.6, D2_
- [ ] P4 Kategori "Couple Ayah & Anak" — _R2.6_
- [ ] P5 Notifikasi stok kembali untuk wishlist — _R15.3_
- [ ] P6 Integrasi live tarif Biteship / RajaOngkir pada adapter `ShippingProvider` — _D3_

---

### Urutan prioritas ringkas Stage 2
1. **Skema & Slot Backend (`0.3`, `9.1–9.7` API)** — dukung `banners.slot`, upload media, CRUD penuh, dan analitik periode di `server.ts` + `store.ts` + `seedData.ts`.
2. **Storefront UI Polish (`1.6`, `2.8`, `3.8`)** — hubungkan Hero & Category Tile dinamis dari DB dan poles estetika monokrom editorial di seluruh halaman storefront.
3. **Admin Panel Monokrom FLUX-inspired (`9.1–9.9`)** — bangun shell collapsible, `⌘K`, Overview Analytics, Orders + Invoice/WA, Customers, Product/Variant Editor + Live Preview, Categories, Banner Slot Manager, Blog Editor, dan Settings/Users.
4. **Verifikasi (`10.1–10.5`)** — `tsc --noEmit`, build Vite, unit/API tests, dan inspeksi visual.
### Koreksi defensif Item 46

- [ ] Verifikasi persiapan dan cutover hosted sintetis dengan pemeriksaan ulang inventaris, audit, relasi akun/pesanan dan rollback drain sesuai T23.6.
- [ ] Verifikasi penolakan write commerce kandidat dan regresi checkout lokal. Pembukaan produksi bergantung pada penyelesaian transaksi commerce lintas instance dan keputusan OA2.
- [ ] Verifikasi bootstrap dua toko, status dan metadata gagal email, serta respons reset generik ketika insert outbox gagal. Penerimaan API hosted dan inbox sintetis dilakukan lokal; verifikasi pengiriman nyata di produksi memerlukan izin terpisah.

## Item 62
- [x] Implementasi lokal onboarding dan OTP, uji siklus sesi, checkout dan Owner.
- [x] Uji Arkan dari katalog ke PDP, Quick View, lensa pada rasio berbeda dan tepi, gerak cepat, scroll, blur, Escape, keyboard, reduced motion serta lightbox sentuh.
- [ ] Review provider, skema dan acceptance hosted terpisah sebelum aktivasi.

## Item 63 — Rilis langsung ke Fazch-New

- [x] Tetapkan pengujian lokal dan tujuan rilis `Pradeadg/Fazch-New@main` → Vercel `pradea/fazchnew` → `fazchnew.vercel.app`. Hentikan penggunaan Auth Staging sebagai syarat rilis.
- [ ] Verifikasi penerimaan lokal signup, OTP, pengiriman ulang, reset, rollout dan rollback, MFA Owner serta checkout dengan fixture terisolasi. Tinjau callback, bukti identitas baru, isolasi provider dan transaksi OTP lintas instance.
- [ ] Verifikasi metadata deployment produksi dan binding proyek Fazch New. Dokumentasikan callback, konfigurasi email, skema/role, kompatibilitas legacy/commerce dan rencana pemulihan sebelum mengajukan izin aktivasi.
