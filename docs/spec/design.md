# FAZCH — design.md

Turunan dari `requirements.md`. Setiap bagian menyebut requirement yang dipenuhi (R#).

## 1. Ringkasan Arsitektur

- **Target & implementasi deployment produksi saat ini:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4 (SPA statis disajikan via Vercel CDN dengan aset publik di `public/assets/images/...`) + Express (`server.ts`) yang diekspor melalui Vercel Serverless Function (`api/index.ts` + `vercel.json` rewrites `/api/(.*)`).
- **Database & Persistensi Hybrid:** Supabase (Postgres + Auth + RLS) via adapter `src/server/supabase.ts` dan `src/server/store.ts`. Ketika `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` (atau `SUPABASE_ANON_KEY`) tersedia di environment variable, operasi baca/tulis data disinkronkan ke Postgres Supabase (`supabase/migrations/20261201_init.sql`); bila belum dikonfigurasi, server jatuh kembali (graceful fallback) ke `data/fazch-store.json` / in-memory store.
- **Media Storage & CDN (Supabase Storage / Cloudflare R2):** Gambar katalog dan video editorial (`mp4`/`webm`) mendukung URL absolut HTTPS dari **Cloudflare R2** (S3-compatible object storage tanpa biaya egress, via `R2_PUBLIC_URL`) atau **Supabase Storage** (`product-media`, `editorial-media`, dan bucket publik **`avatars`** untuk foto profil pengguna maks. 5 MB via `supabase/migrations/20261202_avatars_storage.sql`), dengan aset bawaan studio di `public/assets/images/` (`/assets/images/...`) dan fallback upload lokal `/uploads/` (`data/uploads/avatars`) di mode dev.
- **Ongkir & area:** adapter `ShippingProvider` (`src/server/shipping.ts`), default konfigurasi via `site_settings` (`D3`, saat ini menggunakan `IndonesiaShippingProvider` mock adapter yang siap ditukar ke Biteship / RajaOngkir).
- **State klien & Transisi:** React Context (`StoreContext`, `RouterContext`) + hook `useLocalStore` (`fazch:v1:*`) + `motion/react` (`MotionConfig reducedMotion="user"`, `AnimatePresence`) untuk transisi halaman ≤ 200 ms, reset gulir pasca-render (`pathname`, `popstate`, paginasi, & `#hash`), serta focus trap di seluruh dialog/drawer.

```mermaid
flowchart LR
  U[Browser] -->|Static SPA + /assets/images/*| V[Vercel Edge CDN]
  U -->|/api/* Serverless Rewrite| N[api/index.ts -> Express server.ts]
  N -->|service role / anon key| S[(Supabase Postgres + RLS)]
  N -.->|fallback tanpa env Supabase| J[(JSON / In-Memory Store)]
  N -->|media upload / CDN URL| R2[Cloudflare R2 / Supabase Storage]
  N -->|Snap API, server key| M[Midtrans]
  M -->|webhook + signature| N
  N -->|adapter| SH[Shipping Provider]
  S -->|Polling / Realtime order status| U
```

Prinsip: **server menghitung harga/total/ongkir**, client hanya menampilkan (R19.6).

## 2. Design Tokens (dari token inventory, dinormalisasi)

Nama token di inventory adalah usulan dokumentasi. Nilai asli dipertahankan; nilai ganjil dirapikan ke skala 4/8 untuk implementasi. Berlaku seragam untuk **Storefront** maupun **Admin Panel** (monokrom ketat).

### 2.1 Warna (monokrom)

| Token (CSS var) | Hex | Peran |
|---|---|---|
| `--text-primary` / `--action-primary` | `#1F1F1F` | Teks utama, tombol utama, fokus |
| `--text-section` | `#403F3F` | Judul seksi |
| `--text-body-strong` | `#4B4B4B` | Body penekanan |
| `--text-supporting` | `#707070` | Teks pendukung (kontras ≈ 4,9:1 di putih) |
| `--text-secondary` | `#8E8E8E` | Hanya dekoratif/teks besar (kontras ≈ 3,3:1, **tidak** untuk body kecil) |
| `--text-disabled` | `#CACACA` | Nonaktif |
| `--text-inverse` | `#FAFAFA` | Teks di atas gelap |
| `--surface-canvas` | `#FFFFFF` | Latar halaman & kartu |
| `--surface-subtle` | `#F5F5F5` | Seksi alternatif & sidebar admin |
| `--surface-elevated` | `#FAFAFA` | Panel lembut & footer permukaan (menggantikan aksen kebiruan `#F7F9FB` agar monokrom bersih) |
| `--surface-control` | `#EEEEEE` | Kontrol/input |
| `--surface-placeholder` | `#EFEFF0` | Skeleton |
| `--surface-media` | `#D9D9D9` | Placeholder gambar |
| `--border-default` | `#E1E1E1` | Divider & garis kartu |
| `--rating-star` | `#DDC018` | Bintang ulasan terverifikasi |
| `--product-brown/purple/green/red` | `#96734F / #7054F1 / #58BD7F / #F46A6C` | **Hanya swatch warna produk** (tidak dipakai untuk UI chrome/admin) |
| `--status-success/warning/danger` | `#2E7D5B` / `#B26A00` / `#C62828` | Status sukses, peringatan, error, dan delta KPI positif/negatif |

Catatan: `#000000` (95×) dan `#1E1E1E`, `#181A2F`, `#111827` ada di inventory. Implementasi memakai `--text-primary #1F1F1F` sebagai standar dan hitam murni hanya untuk tombol hitam yang sudah ada di desain. Tidak ada warna aksen biru/ungu SaaS (konflik dokumen & referensi FLUX diselesaikan: **monokrom FAZCH menang**).

### 2.2 Tipografi
Headline, judul produk, dan angka KPI besar: **Urbanist**. Body, tabel, & label: **DM Sans**.

| Token | Font | Size / LH | Weight | Pakai untuk |
|---|---|---|---|---|
| `display` | Urbanist | 52 / 56 | 400–600 | Hero |
| `h1` | Urbanist | 40 / 48 | 600 | Harga PDP, judul halaman |
| `h2` | Urbanist | 32 / 40 | 600 | Judul seksi |
| `h3` | Urbanist | 24 / 32 | 600–700 | Judul card besar, nilai KPI admin |
| `h4` | Urbanist | 20 / 28 | 600–700 | Subjudul, CTA |
| `body-lg` | DM Sans | 18 / 28 | 400–600 | Paragraf utama |
| `body` | DM Sans | 16 / 24 | 400–500 | Paragraf, input |
| `label` | DM Sans | 16 / 18 | 500–600 | Label, tombol, nama produk |
| `small` | DM Sans | 14 / 16–20 | 500–600 | Meta, helper, sel tabel |
| `caption` | DM Sans | 12 / 14–18 | 500 | Qty, catatan, micro-label |

Hero 404 (124 px) khusus halaman 404. Letter-spacing `0.02em` pada judul (sesuai inventory). Minimum teks body mobile 14 px. Angka harga, tanggal, dan metrik memakai `tabular-nums`.

### 2.3 Spacing, radius, stroke, elevation, motion
- **Spacing:** `4, 8, 12, 16, 24, 32, 48, 64, 80` (nilai inventory 3/7/9/10/14/22/30/36/37/52/63 dibulatkan ke terdekat). Gutter halaman desktop 48–80 (`max-w-7xl px-4 md:px-8 lg:px-12`), mobile 16.
- **Radius:** `0` (frame, default), `8` (input kecil, thumbnail, item sidebar), `16` (media/card/panel), `pill` (tombol, chip, badge, avatar).
- **Stroke:** 1 (divider), 1.5 (ikon), 2 (outline/fokus).
- **Elevation:** `popover` = `0 8px 12px rgba(9,30,66,.10)`; `media` = shadow berlapis ringan dari inventory (dipakai hemat, hanya card media/overlay).
- **Fokus:** outline 2px `--text-primary` offset 2px pada semua elemen interaktif.
- **Motion:** transisi ≤ 200 ms menggunakan kurva deselerasi `[0.16, 1, 0.3, 1]` (`MotionConfig reducedMotion="user"`), mencakup 4 lapis terkoordinasi: (1) transisi halaman ~180 ms, (2) indikator tab/navigasi geser `layoutId`, (3) flyout/drawer/accordion halus, dan (4) umpan balik taktil (`scale: 0.98`, zoom kartu `1.03×`, denyut wishlist). Wajib menghormati `@media (prefers-reduced-motion: reduce)`.

## 3. Komponen

### 3.1 Komponen Storefront

| Komponen | Req | Varian / state | Catatan |
|---|---|---|---|
| `AnnouncementBar` | R1.1 | default, dismissed | Bar tipis `#1F1F1F` di atas header; baca `site_settings.announcementText` atau fallback ambang free ongkir `D1` |
| `Header` | R1 | default, scrolled, mobile, mega-menu, search-dialog | Desktop (`> 768px`): Logo, Beranda, dropdown *Belanja* (`Muslim Pria`, `Muslim Anak`, `Moment` dengan `ChevronRight` yang membuka submenu 4 momen **flyout ke sisi kanan** `150 ms` `x: -6 → 0`, dan `Lihat semua` `/katalog` — juga aktif di `/produk/:slug`), Tentang Kami, Kontak Kami, Blog, indikator garis bawah aktif `layoutId`, search, ikon **Lacak Pesanan** icon-only (`/lacak`, `>= 44×44 px`), akun (dropdown ke `/akun?tab=profile\|orders\|wishlist\|password` tanpa Lacak Pesanan), cart badge. Mobile (`≤ 768px`): logo `FAZCH` kiri, Search + burger toggle kanan (dot/badge jumlah keranjang bila `cartCount > 0`). Mobile drawer (`h-dvh max-h-dvh overscroll-contain`, menyertakan `Lihat semua` & `Moment` nested disclosure) & Search Overlay (`role="dialog"`, `bg-black/50 backdrop-blur-[2px]`, `focus-visible:outline-none`, 4 kartu produk unggulan aktif saat kosong) dirender **di luar** `<header className="... backdrop-blur">` |
| `CartPanel` | R9 | empty, loading, filled, error | Dropdown/drawer desktop, full drawer mobile (`h-dvh max-h-dvh overscroll-contain`, kontrol `>= 44×44 px`) dengan focus trap & animasi `motion/react`; header `"Keranjang ({N})"`, permukaan `#F5F5F5`/`#FAFAFA` bersih tanpa tumpukan pembatas/kotak bersarang, rincian potongan bundle (`R5.3`, `R19.6`), & CTA `"Lanjut ke Checkout"` |
| `CategoryTile` | R2 | default, hover, focus, video | Label selalu tampil di atas scrim bawah halus tanpa border kotak berulang; mendukung `imageUrl` (poster) + `videoUrl` opsional dari DB |
| `VideoBannerMedia` | R1, R2, R4, R5.4, R20 | image-only, playing, paused, reduced-motion, error-fallback | Komponen media monokrom: `<video playsInline muted loop preload="metadata" poster={imageUrl}>` saat `videoUrl` tersedia; patuh `prefers-reduced-motion`, tombol Play/Pause `≥ 44×44 px` (`aria-label`), fallback bersih ke `SafeImage` (`width`/`height` eksplisit) |
| `ProductCard` | R3 | default, hover(quick checkout), wishlisted, sold-out, loading | Kartu bersih berasio `5:7` tanpa dot swatch warna maupun badge berlebih, ikon cart + heart (`≥ 44×44px`), popup hitam "Checkout"; juga dipakai di `AccountPage` (`tab=wishlist`), `WishlistPage`, & live preview Admin |
| `MaterialCraftsmanshipSplit` | R5.1, R17.2 | editorial split | 2-kolom keunggulan bahan & jahitan FAZCH dari `site_settings.materialHighlight`, ditempatkan di halaman **Tentang Kami** (`/tentang`) di antara seksi alasan dan FAQ |
| `OccasionTabsSection` | R5.2 | `harian`, `shalat`, `formal`, `couple` | Tab filter dengan indikator pil geser `layoutId` tanpa reload penuh berdasarkan `Product.occasions`, horizontal snap-scroll di mobile (`overflow-x-auto snap-x flex-nowrap`), serta tombol CTA pill taktil kontras tinggi (`min-h-[44px]`, ikon panah geser) |
| `BundleBuilderSection` | R5.3 | showcase, configurator-modal | Banner editorial lebar penuh bergaya Athora + tab selector berindikator geser `layoutId` horizontal snap-scroll di mobile (`overflow-x-auto snap-x flex-nowrap`) yang membuka modal konfigurasi warna/ukuran tiap item (`>= 44×44 px`) + tautan **Panduan Ukuran** + 1-klik tambah ke keranjang |
| `LookbookSection` / `LookbookDrawer` | R5.4 | grid, drawer/modal open, video | Seksi **Inspirasi Gaya** berisi 3–4 entri editorial bersih tanpa pill badge clutter di atas foto; klik look membuka drawer/modal (`overscroll-contain`, `max-h-dvh`) ber-focus-trap dengan tombol pilihan `>= 44×44 px` |
| `WishlistButton` | R3, R15 | off, on, pending | Optimistic update |
| `PromoBanner` | R4 | single, carousel, campaign-2up, video | Jadwal & slot dari DB (`slot = 'promo'`); mendukung `videoUrl` opsional + komposisi asimetris `#1F1F1F` dan kartu kampanye 2-kolom |
| `RecommendationRow` | R5 | personalized, fallback | Maks. 6 (dipakai di PDP Produk Terkait / Home) |
| `BlogCard` | R6 | default | Thumbnail, kategori, tanggal |
| `FilterBar` / `SortSelect` | R7 | default, active | State di URL |
| `Swatch` / `SizeChip` | R8 | default, selected, disabled(sold out), error | Tercoret bila habis |
| `SizeGuideModal` | R8 | table, fit-finder | Teks, bukan gambar |
| `ShippingProgress` | R9 | below, reached | Bar + copy dinamis |
| `AreaSearchInput` | R10 | idle, typing, results, selected, error, loading | 1 kolom, baris hasil ≥ 44px |
| `ShippingOption` | R10 | default, selected, unavailable | Tarif + tanggal tiba |
| `PaymentStatus` | R12 | waiting, success, expired, failed | `aria-live` |
| `OrderTimeline` | R13 | per status | Timestamp + tombol salin resi |
| `Toast` / `OfflineBanner` | R16 | info, success, error | Auto-dismiss 2–4 dtk |
| `EmptyState` | R16 | cart, wishlist, search | Selalu ada CTA |
| `Accordion` | R17 | closed, open, card-variant | Header kontras jelas, target ≥ 48px, `aria-controls` + panel `id`, dukungan varian kartu `#FFFFFF` di atas latar `#F5F5F5` (aktif `border-[#1F1F1F]`), transisi tinggi & opasitas halus berbasis `AnimatePresence` + `motion.div` |

Tombol: **primary** = hitam `#1F1F1F` teks `#FAFAFA` pill; **secondary** = outline 1.5px; **disabled** = `#EEEEEE`/`#CACACA`; **loading** = spinner + label "Memproses…".

### 3.2 Komponen Admin Panel (Terinspirasi FLUX, Monokrom)

| Komponen | Req | Fungsi & Perilaku |
|---|---|---|
| `AdminShell` | R18.1 | Sidebar kiri collapsible (260px ↔ 76px di desktop, drawer di mobile) dengan 5 grup berbahasa Indonesia alami (*Ringkasan*, *Penjualan*, *Katalog*, *Konten*, *Pengaturan*), sticky top bar (`h-16`), sinkronisasi query URL (`?tab=` / `?order=`), dan nol `font-mono` (DM Sans + `tabular-nums`) |
| `CommandPaletteModal` | R18.1 | Shortcut `⌘K` / `Ctrl+K` & klik input cari di top bar; navigasi halaman, cari pesanan/produk/paket/inspirasi gaya, dan aksi cepat |
| `AdminNotificationsPopover` | R18.1 | Lonceng top bar dengan indikator pesanan menunggu diproses & varian stok menipis (≤ 3), menampilkan status dalam Bahasa Indonesia alami |
| `AdminMediaUploader` | R18.3–18.4 | Komposer unggah media bergaya media sosial: zona drag-and-drop, pratinjau langsung sesuai rasio target (`16:9` / `5:7` / `4:3` / `1:1`), dukungan multi-file untuk produk, dukungan video MP4/WebM (maks. 15 MB), tombol *"Potong Gambar"* (membuka `ImageCropModal`), dan panel lipat opsional *"Atau tempel link / pilih dari galeri"* |
| `ImageCropModal` | R18.3–18.4 | Modal pemotong gambar manual berbasis HTML5 Canvas: geser posisi gambar (*drag-to-pan*), slider zoom (`1×–3×`), kunci rasio aspek target (`16:9`, `5:7`, `4:3`, `1:1`), dan ekspor blob JPEG/WebP terkompresi langsung ke `/api/admin/upload` |
| `KpiStatCard` | R21.2 | Kartu metrik monokrom operasional (**Total Pendapatan**, **Pesanan Masuk**, **Tingkat Konversi**, **Rata-Rata Belanja**) dengan angka `tabular-nums` Urbanist |
| `ConversionFunnelCard` | R21.2 | Grafik batang horizontal interaktif berbasis **Recharts** (`ResponsiveContainer` + `BarChart`, palet monokrom `#1F1F1F`/`#4B4B4B`) + ringkasan konversi antar-tahap |
| `RevenueTrendChart` | R21.2 | Grafik **Recharts** (`ResponsiveContainer` + `ComposedChart`, monokrom `#1F1F1F` / `#8E8E8E` / `#E1E1E1`) tren pesanan & pendapatan harian untuk rentang `7 Hari / 30 Hari / 90 Hari` |
| `RegionalDistributionCard` | R21.2 | Daftar progress bar distribusi kota tujuan pengiriman tanpa data pribadi |
| `OrderDetailDrawer` | R18.2 | Detail item, alamat, status Bahasa Indonesia, form update status & resi (tulis Riwayat Pengiriman), tombol "Hubungi via WhatsApp" (`wa.me`), dan cetak Invoice/Slip Pengemasan |
| `PrintableInvoiceSlip` | R18.2 | Tampilan faktur & slip pengemasan monokrom dengan `@media print` langsung di dalam detail pesanan |
| `AdminProductEditor` | R18.3 | Editor produk alur media-first: `AdminMediaUploader` multi-foto + `ImageCropModal` (`5:7`) + susun ulang, info dasar, multi-select momen, bahan & perawatan, pembuat varian (chip warna klik-langsung + swatch picker, ukuran, SKU, harga, stok), *Pengaturan Lanjutan (Opsional)* (slug otomatis, berat, alt gambar), dan pratinjau kartu produk langsung |
| `AdminBundles` | R18.3 | CRUD Paket Hemat: `AdminMediaUploader` + crop manual + pratinjau langsung, pilih produk & qty, atur diskon `%` atau harga paket `Rp`, pratinjau hemat, dan *Pengaturan Lanjutan* |
| `AdminLookbook` | R18.4 | CRUD Inspirasi Gaya: `AdminMediaUploader` foto (`5:7`/`4:3`) + crop manual & video opsional dengan pratinjau di awal form, tag multi-produk, dan *Pengaturan Lanjutan* |
| `AdminBanners` | R1, R2, R4, R18.4 | Editor terpadu per slot (`Hero Utama`, `Banner Promo`, `Kartu Kategori`) dengan pratinjau live teks-di-atas-media, `AdminMediaUploader` + crop manual (`16:9`/`4:3`) + upload video, dan *Pengaturan Lanjutan* untuk jadwal & urutan |
| `AdminBlog` | R6.4, R18.4 | Editor artikel dengan bilah alat format ringkas (Tebal, Miring, Subjudul, Daftar, Tautan) + pratinjau langsung, `AdminMediaUploader` sampul `16:9` + crop manual, status Bahasa Indonesia (`Terbit`/`Terjadwal`/`Draf`), dan *Pengaturan Lanjutan* (slug & meta SEO) |

## 4. Spesifikasi Halaman

### 4.1 Home (R1–R6, R17 — Alur 8 Blok Terinspirasi Athora, Monokrom Ketat)
Urutan seksi (dioptimalkan untuk LCP mobile ≤ 2,5s):
- **Top Chrome:** `AnnouncementBar` tipis `#1F1F1F` (`site_settings.announcementText` / ambang free ongkir `D1`), Skip Link aksesibel ke `#main-content`, + `Header` (sticky frosted white `#FFFFFF/95`, border `#EEEEEE`, dropdown *Belanja* ramping: `Muslim Pria`, `Muslim Anak`, expandable `Moment`; Mobile Drawer & Search Overlay dirender di luar `<header className="... backdrop-blur">`)
1. **Blok 1 — Full-Bleed Editorial Hero (`slot = 'hero'`):** dari DB dengan fallback aman:
   - **Komposisi Full-Bleed & Video Showcase:** foto studio atau video editorial (`videoUrl` MP4/WebM opsional dengan `imageUrl` sebagai `poster` wajib & `fetchPriority="high"` untuk LCP `R20.4`) memenuhi lebar viewport (`min-h-[76vh] lg:min-h-[86vh]`) tanpa bingkai samping, dengan framing wajah/subjek rapi (`object-[70%_18%]` / `object-top` aman). Video memakai `muted`, `loop`, `playsInline`, `preload="metadata"`, tidak autoplay saat `prefers-reduced-motion: reduce`, dan menyediakan tombol Play/Pause aksesibel (`≥ 44×44 px`, `aria-label`).
   - **Kontras & Scrim Minimal:** scrim tunggal tipis (`≤ 15%` atau gradien sudut teks bawah-kiri halus) sehingga fotografi busana dan model tetap tajam dan dominan, tanpa 3 lapis overlay gelap pekat.
   - **Tipografi & CTA:** headline **Urbanist** dominan skala `display`, subheadline **DM Sans** ringkas, serta satu `<Link>` CTA pill utama kontras tinggi (`#FAFAFA` teks `#1F1F1F`, `min-h-[48px]`) tanpa tombol sekunder "Lacak Pesanan" di Hero.
   - **Multi-Slide Crossfade:** saat `heroSlides.length > 1`, transisi crossfade halus (`≤ 200 ms`, menghormati `prefers-reduced-motion`), pause saat hover/focus, dengan tombol Pause/Play eksplisit, indikator slide minimal, & tombol navigasi prev/next (`≥ 44×44 px`).
2. **Blok 2 — Shop by Category (`slot = 'category_tile'`):** Pria / Anak / opsional Couple (`R2` — rasio 4:3, framing tanpa border kotak berulang, mendukung `videoUrl` + poster `imageUrl` via `VideoBannerMedia`, scrim bawah ringan, label + CTA selalu tampil, zoom halus `≤ 200 ms`).
3. **Blok 3 — Produk Terbaru:** grid 3 kolom desktop, 2 mobile dengan gutter lega (`20–32 px`) (`ProductCard` rasio `aspect-[5/7]` bersih tanpa swatch dot di kartu, zoom hover `scale-[1.03]` `≤ 200 ms`, tombol cepat keranjang/wishlist `≥ 44×44 px`, tombol popup hitam "Checkout", serta `<Link>` `Lihat Semua` & `Jelajahi Semua Koleksi`).
4. **Blok 4 — Banner Visual Promo/Video Kampanye FAZCH (`aspect-video` `16:9` Bersih):** bingkai video/media kampanye rasio murni `16:9` (`aspect-video`) agar video `1920×1080` tampil utuh tanpa terpotong/gepeng dan **100% bersih** tanpa teks/CTA overlay maupun blok headline/deskripsi/CTA di bawah video sehingga pengunjung fokus menonton video (`slot = 'promo'` atau fallback kampanye FAZCH) — sementara blok Material berada di `/tentang`.
5. **Blok 5 — Koleksi per Momen & Multi-Banner Editorial (`slot = 'promo'`):** tab filter momen (`Harian`, `Shalat & Kajian`, `Formal / Hari Raya`, `Ayah & Anak`) dengan indikator pil geser `layoutId` dan horizontal snap-scroll di mobile (`overflow-x-auto snap-x flex-nowrap`) berdasarkan `Product.occasions` tanpa reload penuh, dilengkapi tombol CTA pill taktil (`min-h-[44px]`, fill/outline `#1F1F1F`), diikuti **Promo & Campaign Banners** (`R4`, `slot = 'promo'`, kondisional sesuai jadwal, dilengkapi kontrol Pause/Play carousel).
6. **Blok 6 — Bundle Ayah & Anak / Paket Hemat (`Bundle`):** judul terpusat ringkas + tab selector horizontal snap-scroll di mobile + banner showcase editorial lebar penuh dengan ringkasan harga hemat & CTA "Pilih Warna & Ukuran" yang membuka modal konfigurasi warna/ukuran tiap item (`>= 44×44 px`, termasuk akses **Panduan Ukuran**) + 1-klik tambah seluruh item ke keranjang (`R19.6`).
7. **Blok 7 — Inspirasi Gaya (`Lookbook`):** grid 3–4 kartu editorial bersih tanpa pill badge berlebih di atas foto; klik look membuka drawer/modal (`overscroll-contain`) ber-focus-trap untuk memilih varian (`>= 44×44 px`) dan menambahkan produk yang di-tag langsung ke keranjang / beli langsung.
8. **Blok 8 — Ulasan Terverifikasi (`D7` kondisional), Jurnal & Panduan (`Blog` 3 artikel `R6`), Trust Band (`R17`), & Footer (`R17.5`):** ulasan hanya tampil bila ada ulasan terverifikasi (`D7`), 3 artikel terbaru, Trust band `#1F1F1F`, dan Footer + newsletter (`>= 44×44 px`).

#### 4.1A Pedoman Ritme Editorial & Card Breathing Room (Desktop & Responsif)
- **Ritme Seksi (`§2.3`):** seluruh seksi utama di Home memakai padding vertikal `64 px` (`py-16`) hingga `80 px` (`lg:py-20`) di desktop dengan gutter grid bersih (`gap-x-5 gap-y-10 md:gap-x-8 md:gap-y-12`).
- **Proporsi `ProductCard`:** rasio gambar studio potret tinggi (`aspect-[5/7]` untuk komposisi editorial yang lega), permukaan `#F5F5F5`/`#EAEAEA` dengan border hairline `#E1E1E1`, zoom gambar halus `scale-[1.03]` (`≤ 200 ms`), floating quick-checkout pill `#1F1F1F` pada hover/focus desktop, serta kontras jelas antara micro-label **DM Sans** (`11 px` uppercase tracked) dan judul produk **Urbanist** (`15–16 px` semibold).
- **Konsistensi Permukaan & Border:** kartu Category Tiles, Material Split, Occasion Tabs, Bundle, Lookbook, Blog, Katalog, Header, dan Primitives memakai border `#E1E1E1`, permukaan `#FFFFFF`/`#F5F5F5`, serta garis fokus `#1F1F1F` secara seragam tanpa warna di luar palet monokrom `§2.1`.

### 4.2 Katalog (R7)
Bilah kontrol atas bergaya Nike: judul kategori + jumlah produk di kiri, tombol **"Tampilkan Filter" / "Sembunyikan Filter"** (`>= 44px`) dan dropdown **Urutkan** di kanan; drawer filter monokrom geser/collapsible berbasis `motion/react` (Kategori, Momen Pemakaian, Warna swatch, Ukuran chip, Rentang Harga) di desktop maupun slide-over sheet di mobile, sehingga grid produk (menggunakan `ProductCard` bersih tanpa swatch warna) melebar penuh 3–4 kolom saat filter ditutup; state tetap tersimpan di URL (`kategori`, `momen`, `warna`, `ukuran`, `harga`, `urut`, `hal`); paginasi; EmptyState + tombol "Hapus Filter" bila 0 hasil.

### 4.3 PDP (R8)
Kiri: galeri gambar (utama rasio 3:4 + thumbnail strip dengan border aktif `#1F1F1F`, otomatis sinkron saat swatch warna diganti). Kanan: breadcrumb/collection label, nama produk, rating terverifikasi (disembunyikan bila 0 ulasan sesuai D7), harga `h1` + `compare_price` coret, swatch warna, size chips (tercoret bila stok 0, label "Sisa N" bila ≤ 3), link "Panduan Ukuran" (membuka tabel teks responsif), badge kebijakan tukar ukuran (kondisional `site_settings.exchange_policy_enabled`), qty stepper, **Beli Langsung** (primary penuh) + **Tambah ke Keranjang** (secondary outline), serta accordion Detail Bahan (`material`), Perawatan (`care`), & Pengiriman. Bawah: Produk Terkait + Seksi **Ulasan & Komentar Pembeli** (ringkasan bintang + daftar ulasan tampil bila `count > 0` sesuai `D7`, disertai formulir tulis ulasan langsung `Nama`, `Rating 1–5` ≥ 44 px, `Komentar` lewat `POST /api/products/:id/reviews` yang selalu tersedia untuk tamu maupun pengguna masuk). Mobile: sticky bottom action bar.

**Perbaikan mobile (R8.11–8.12, R20.9).** Izinkan kolom PDP menyusut mengikuti lebar konten. Bungkus kelompok kontrol bila diperlukan dan batasi gulir mendatar thumbnail pada strip galeri. Sediakan padding safe area pada sisi yang relevan di bilah transaksi dan ruang gulir bawah yang mengikuti tinggi bilah termasuk padding tersebut. Gunakan ruang itu juga saat kontrol menerima fokus atau digulir ke tampilan, agar indikator fokus dan target tap dapat dijangkau. Jaga dua CTA tetap utuh saat label status ukuran atau harga membutuhkan ruang tambahan.

### 4.4 Cart Panel (R9)
Header ringkas `"Keranjang ({cartCount})"`, daftar item bersih dengan kontrol qty & hapus tanpa kotak bersarang berlebihan, `ShippingProgress` di atas permukaan `#F5F5F5`/`#FAFAFA` (dari `site_settings`), quick add-on pelengkap (R5.6), pemilih kota/kecamatan tujuan + estimasi ongkir real-time, hierarki jelas Subtotal / Diskon Paket / Estimasi Ongkir (atau "Pilih tujuan di atas") / Total Sementara, dan CTA `"Lanjut ke Checkout"`.

### 4.5 Checkout (R10–R12)
Satu halaman dua kolom (desktop) / bertumpuk (mobile, form di atas ringkasan): **Detail Informasi** (nama, WA + microcopy privasi, `AreaSearchInput` 1 kolom, alamat lengkap `textarea` dengan bentuk radius & jarak seragam tanpa chip kota/kecamatan duplikat, checkbox "Ingat data saya" + tautan "Hapus data tersimpan" dengan dialog konfirmasi), **Metode Pengiriman** (kartu seragam dengan satu harga bersih per opsi + tanggal tiba estimasi), **Metode Pembayaran** (QRIS, VA BCA/Mandiri/BRI/BNI, GoPay/ShopeePay/DANA + panduan ringkas alur bayar); serta **Ringkasan Pesanan** sticky (item, Subtotal, Ongkir, Total identik dengan Cart Panel) + "Pesan Sekarang".

### 4.6 Pembayaran & Sukses (R12)
Layar status `PaymentStatus` bebas tumpukan kotak wireframe: (1) **Pending**: panel tagihan editorial monokrom dengan countdown timer 15 menit, nominal + kode QRIS/VA jelas, serta kontrol simulasi sandbox dev yang ditempatkan ringan/tersembunyi dari fokus utama pembeli; (2) **Verified/Paid (`settlement`)**: layar konfirmasi monokrom tegas (`#1F1F1F` + `#2E7D5B` check), nomor pesanan, ringkasan, tautan Track Order, dan kartu opsional "Simpan riwayat pesanan" (`bg-[#F5F5F5]`, input selaras, toggle kata sandi `≥ 44×44 px`, R14.6); (3) **Expired (`expired`)**: penanda amber hangat `#B26A00` / `#FFF8EB` (bukan merah error), buat kode baru 1 ketukan, ganti metode, plus tautan ke `/katalog` & CS WhatsApp; (4) **Failed (`failed`)**: penanda error `#C62828` / `#FDECEC`, coba ulang / ganti metode, plus tautan ke `/katalog` & CS WhatsApp.

### 4.7 Track Order (R13)
Form (no. pesanan + WA) → stepper status 4 tahap + info kurir & tombol salin nomor resi + Riwayat Pengiriman bertimestamp terbalik + tombol kontak CS WA (+ pengajuan tukar ukuran bila diaktifkan D2).

### 4.8 Akun (R14, R15) & Wishlist
- **Belum Login (Masuk / Buat Akun):** tampilan minimal D2C dalam monokrom ketat FAZCH (`#1F1F1F`, **Urbanist + DM Sans**): kolom editorial terpusat (`max-w-[440px]`), tanpa kotak border luar yang berat, logo `FAZCH` + judul dinamis ringkas (`"Masuk"` / `"Buat Akun"`) dengan 1 baris deskripsi singkat tanpa pengulangan copy, peralihan mode halus (`Masuk` / `Buat Akun`), grid 2-kolom `sm:grid-cols-2` untuk Nama Lengkap & Nomor WhatsApp saat mode daftar, input `h-11` rapi, tombol submit pill penuh `#1F1F1F`, tombol mata tampil/sembunyi kata sandi (`≥ 44×44 px`), dan pesan validasi inline bersih.
- **Sudah Login:** Sidebar (atau horizontal scrollable pill tabs berindikator geser `layoutId` di mobile `< lg`) tersinkron ke URL `?tab=profile|password|orders|wishlist`: **Profil** (foto avatar maks. 5 MB via Supabase Storage bucket `avatars` dengan preview/unggah/hapus + nama, email, no. telp, CRUD alamat dengan konfirmasi hapus), **Ubah Kata Sandi**, **Pesanan Saya** (skeleton loading & error retry UI; tombol "Lacak" mengarah ke `/lacak?orderNo=...`), **Wishlist Saya** (render inline `ProductCard` di dalam area konten utama), dan **Keluar**. Tab `Lacak Pesanan` dihapus dari Profil & dropdown akun Header; pelacakan tetap diakses dari ikon Navbar & `/lacak`. Seluruh input kata sandi (Masuk, Daftar, Ubah Kata Sandi, Admin Login) memakai tombol tampil/sembunyi mata (`≥ 44×44 px`). `/wishlist` dan `/lacak` tetap berfungsi sebagai halaman standalone dan `WishlistPage` menggunakan `ProductCard` secara konsisten.

### 4.9 Blog (R6), About, Kontak, Privasi, 404 (R17)
- `/blog`: header editorial + filter kategori berindikator geser `layoutId` horizontal snap-scroll di mobile + **featured lead editorial split** untuk artikel terbaru + grid 2–3 kolom artikel berikutnya tanpa rantai titik metadata + paginasi (tersinkron ke URL `?kategori=&hal=`); `/blog/[slug]`: wadah luar lapang `max-w-5xl` (header judul, sampul 16:9, grid 3-kolom produk terkait, daftar artikel lainnya) dengan **hanya kolom prosa baca** yang dibatasi `max-w-2xl` (~65–72ch), estimasi waktu baca, dan SEO meta tags.
- `/tentang`: komposisi luxury-minimalist monokrom dengan hero editorial asimetris Urbanist tegas, integrasi bersih 4 alasan utama (`bg-[#F5F5F5]`) + **Value & Material Craftsmanship** (`site_settings.materialHighlight`, `bg-white`) tanpa kotak border berulang, dan seksi FAQ (`#faq` dengan `scroll-mt-28`, `bg-[#F5F5F5]` agar kontras terpisah dari Material) berisi kartu accordion `#FFFFFF` interaktif beranimasi halus (sorotan aktif `border-[#1F1F1F]`, `aria-controls`) dari DB.
- `/kontak`: tata letak editorial monokrom eksklusif berisi grid info kontak berlabel (WA, email, alamat, jam kerja), **formulir pesan cepat menuju WhatsApp** (`Nama`, `Topik/Pesan` tervalidasi yang membuka `wa.me` pre-filled), dan kartu lokasi studio yang rapi (plus tautan Google Maps).
- `/privasi` (R19.9–19.10, R20.9): penjelasan penyimpanan lokal & penggunaan nomor WhatsApp. Batasi lebar CTA hapus data pada wadah konten dan izinkan label membungkus sambil mempertahankan target sentuh sesuai R20.9. Gunakan `ConfirmDialog` dan alur hapus data lokal yang sudah ada.
- `404`: angka display `124px` "404" + "Page not Found" + tombol Back To Home & akses pencarian.

### 4.10 Admin Panel Monokrom Terstruktur (Operate Mode, Nol `font-mono`)
Didesain sesuai prinsip presisi & kesederhanaan antarmuka operasional (*Operate mode*) dalam palet monokrom FAZCH (`#FFFFFF` / `#F5F5F5` / `#E1E1E1` / `#1F1F1F`, status `#2E7D5B` / `#B26A00` / `#C62828` saja) dengan tipografi **Urbanist + DM Sans** (`tabular-nums` untuk metrik/kode/harga, **nol `font-mono`**) dan salinan Bahasa Indonesia yang alami tanpa jargon pengembang:

1. **Struktur Navigasi Sidebar (5 grup berbahasa Indonesia, sinkron URL `?tab=` & `?order=`):**
   - **Ringkasan:** `Ringkasan Toko` (`/admin?tab=overview`)
   - **Penjualan:** `Pesanan` (badge jumlah pesanan perlu diproses), `Pelanggan`
   - **Katalog:** `Produk`, `Paket Hemat`, `Kategori`
   - **Konten:** `Hero & Banner`, `Inspirasi Gaya`, `Artikel Blog`
   - **Pengaturan:** `Pengaturan Toko` (sub-tab: *Toko & Ongkir*, *Pengumuman & Material*, *FAQ*). Akses Pemilik Toko mengikuti §15.2.
2. **Top Bar & Pencarian Cepat (`⌘K`):**
   - Input `⌘K` untuk membuka pencarian cepat (lompat ke menu, cari nomor pesanan/produk/paket/inspirasi gaya, atau buat produk baru) dengan fokus ring terlihat (`focus-visible:ring-2`).
   - Tombol `+ Tambah Produk`, notifikasi pesanan menunggu proses/stok menipis (status berbahasa Indonesia), dan menu profil admin + keluar.
3. **Alur & Pengunggah Media Bergaya Media Sosial:**
   - Seluruh form pembuatan/pembaruan konten (*Produk*, *Paket Hemat*, *Kategori*, *Hero & Banner*, *Inspirasi Gaya*, *Artikel Blog*, *Material*) memakai `AdminMediaUploader` (drag-and-drop, pratinjau langsung sesuai rasio target, *"Potong Gambar"* manual via `ImageCropModal` Canvas, opsi lipat *"Atau tempel link / pilih dari galeri"*) dan mengelompokkan kolom teknis (*Slug tautan otomatis*, *Urutan tampil*, *Meta SEO*, *Alt gambar*, *Jadwal tayang*) ke dalam akordeon **"Pengaturan Lanjutan (Opsional)"**.
4. **Ringkasan Tiap Halaman Admin:**
   - **Ringkasan Toko:** Header operasional ringkas + pemilih periode (`7 Hari` / `30 Hari` / `90 Hari`), 4 kartu metrik (`Total Pendapatan`, `Pesanan Masuk`, `Tingkat Konversi`, `Rata-Rata Belanja`), grafik Recharts Alur Konversi & Tren Harian, Produk Terlaris, Distribusi Wilayah, dan Aktivitas Pengunjung berlabel Bahasa Indonesia.
   - **Pesanan & Pelanggan:** Filter status berbahasa Indonesia, keyboard row access, drawer detail pesanan dengan *Riwayat Pengiriman*, cetak Invoice/Slip Pengemasan, dan WA; serta daftar pelanggan dengan label *Pembeli Tamu* & *Total Belanja*.
   - **Produk, Paket Hemat, Kategori, Hero & Banner, Inspirasi Gaya, Artikel Blog & Pengaturan:** Seluruh label, badge, placeholder, dan pesan sistem bersih dari istilah teknis/kode spesifikasi.

## 5. Data Model (Supabase / Postgres)

Skema awal didefinisikan di `supabase/migrations/20261201_init.sql` (beserta migrasi lanjutan `20261202_avatars_storage.sql`, `20261204_public_reviews.sql`, dan data awal di `supabase/seed.sql`). Seluruh primary key memakai `text default gen_random_uuid()::text` agar kompatibel 1:1 dengan ID seed deterministik (`cat-pria`, `prod-arkan`, `ord-demo-1`) maupun ID dinamis server. Kolom `profiles.role` di bawah mencatat skema legacy. Sumber otorisasi target mengikuti §15.2.3.

```sql
-- Katalog
create table categories (
  id text primary key default gen_random_uuid()::text,
  slug text unique not null,
  name text not null,
  description text not null default '',
  image_url text not null default '',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table products (
  id text primary key default gen_random_uuid()::text,
  category_id text references categories(id) on delete set null,
  category_slug text not null default '',
  slug text unique not null,
  name text not null,
  collection_label text not null default '',
  description text not null default '',
  material text not null default '',
  care text not null default '',
  model_note text,
  base_price int not null check (base_price >= 0),
  compare_price int check (compare_price is null or compare_price >= 0),
  weight_grams int not null default 300,
  occasions text[] not null default '{}', -- ('harian' | 'shalat' | 'formal' | 'couple')
  sold_count int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table product_images (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references products(id) on delete cascade,
  url text not null,
  alt text not null default '',
  sort_order int not null default 0
);

create table product_variants (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references products(id) on delete cascade,
  color_name text not null,
  color_hex text not null,
  size text not null,
  sku text unique not null,
  price int check (price is null or price >= 0),
  stock int not null default 0 check (stock >= 0),
  reserved int not null default 0 check (reserved >= 0)
);

create table size_charts (
  id text primary key default gen_random_uuid()::text,
  category_id text references categories(id) on delete set null,
  category_slug text unique not null,
  title text not null,
  note text not null default '',
  rows jsonb not null default '[]'::jsonb
);

create table reviews (
  id text primary key default gen_random_uuid()::text,
  product_id text not null references products(id) on delete cascade,
  order_item_id text,
  author_name text not null,
  verified boolean not null default true,
  rating int not null check (rating between 1 and 5),
  body text not null,
  variant_label text not null default '',
  status text not null default 'published' check (status in ('pending', 'published', 'hidden')),
  created_at timestamptz not null default now()
);

-- Transaksi
create table orders (
  id text primary key default gen_random_uuid()::text,
  order_no text unique not null,
  user_id text,
  customer_name text not null,
  customer_phone text not null,
  shipping_address jsonb not null,
  area_code text not null default '',
  courier text not null,
  service text not null,
  estimated_arrival text not null default '',
  shipping_cost int not null default 0,
  free_shipping_applied boolean not null default false,
  bundle_discount int not null default 0,
  applied_bundles jsonb not null default '[]'::jsonb,
  subtotal int not null,
  total int not null,
  status text not null,
  payment_status text not null,
  payment_method text not null,
  payment_code text not null default '',
  midtrans_order_id text unique not null,
  expires_at timestamptz not null,
  tracking_no text,
  created_at timestamptz not null default now()
);

create table order_items (
  id text primary key default gen_random_uuid()::text,
  order_id text not null references orders(id) on delete cascade,
  variant_id text references product_variants(id) on delete set null,
  product_id text not null default '',
  product_slug text not null default '',
  name_snapshot text not null,
  color_name text not null default '',
  size text not null default '',
  image_url text not null default '',
  price_snapshot int not null,
  qty int not null check (qty > 0)
);

create table order_events (
  id text primary key default gen_random_uuid()::text,
  order_id text not null references orders(id) on delete cascade,
  status text not null,
  title text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

create table payment_events (
  id text primary key default gen_random_uuid()::text,
  order_id text references orders(id) on delete cascade,
  idempotency_key text unique,
  raw jsonb not null default '{}'::jsonb,
  signature_ok boolean not null default false,
  created_at timestamptz not null default now()
);

-- Pengguna
create table profiles (
  id text primary key default gen_random_uuid()::text,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  email text unique,
  full_name text not null default '',
  phone text not null default '',
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  password_hash text,
  cart_items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table addresses (
  id text primary key default gen_random_uuid()::text,
  user_id text not null references profiles(id) on delete cascade,
  label text not null,
  recipient_name text not null default '',
  phone text not null default '',
  area_code text not null default '',
  area_label text not null default '',
  city text not null default '',
  district text not null default '',
  postal_code text not null default '',
  street_address text not null default '',
  address jsonb not null default '{}'::jsonb,
  is_default boolean not null default false
);

create table wishlists (
  user_id text not null references profiles(id) on delete cascade,
  product_id text not null references products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- Konten, Banner Slot & Pengaturan
create table banners (
  id text primary key default gen_random_uuid()::text,
  slot text not null default 'promo' check (slot in ('hero', 'promo', 'category_tile')),
  eyebrow text default '',
  title text not null,
  subtitle text not null default '',
  image_url text not null,
  video_url text,
  cta_label text not null default '',
  cta_url text not null default '/katalog',
  metadata jsonb not null default '{}'::jsonb,
  starts_at timestamptz,
  ends_at timestamptz,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table posts (
  id text primary key default gen_random_uuid()::text,
  slug text unique not null,
  title text not null,
  excerpt text not null default '',
  body_md text not null,
  cover_url text not null default '',
  category text not null default '',
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published')),
  published_at timestamptz,
  meta_title text not null default '',
  meta_desc text not null default '',
  related_product_slugs text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table faqs (
  id text primary key default gen_random_uuid()::text,
  question text not null,
  answer text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table bundles (
  id text primary key default gen_random_uuid()::text,
  slug text unique not null,
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  image_url text not null default '',
  items jsonb not null default '[]'::jsonb, -- [{productId, qty}]
  discount_percent int check (discount_percent is null or (discount_percent between 1 and 80)),
  bundle_price int check (bundle_price is null or bundle_price >= 0),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table lookbooks (
  id text primary key default gen_random_uuid()::text,
  title text not null,
  caption text not null default '',
  image_url text not null,
  video_url text,
  product_ids text[] not null default '{}',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table site_settings (
  key text primary key,
  value jsonb not null
);

-- Analitik Funnel (tanpa PII — R21.3) & Newsletter
create table analytics_events (
  id text primary key default gen_random_uuid()::text,
  event_name text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table newsletter_subscribers (
  email text primary key,
  created_at timestamptz not null default now()
);

-- Indeks performa
create index idx_products_category_active on products (category_id, is_active, created_at desc);
create index idx_variants_product on product_variants (product_id);
create index idx_orders_status_created on orders (status, created_at desc);
create index idx_orders_phone on orders (customer_phone);
create index idx_order_events_order on order_events (order_id, created_at desc);
create index idx_banners_slot_active on banners (slot, is_active, sort_order);
create index idx_posts_status_pub on posts (status, published_at desc);
create index idx_analytics_event_created on analytics_events (event_name, created_at desc);
```

Status order: `pending_payment → paid → processing → shipped → delivered → completed`; cabang: `expired`, `cancelled`, `failed`, `exchange_requested` (opsional).

Kunci `site_settings` standar:
- `free_shipping`: `{ enabled: boolean, threshold: number }` (`D1`)
- `announcement`: `{ announcementText?: string }`
- `material_highlight`: `{ eyebrow: string, title: string, subtitle: string, body: string, imageUrl: string, highlights: string[], ctaLabel: string, ctaUrl: string }`
- `exchange_policy`: `{ enabled: boolean, days: number, summary: string, terms: string }` (`D2`)
- `contact`: `{ whatsapp: string, email: string, address: string, hours: string, mapEmbedUrl?: string }`
- `shipping_provider`: `{ mode: 'mock' | 'biteship' | 'rajaongkir' }` (`D3`)

## 6. API / Route Handlers

| Route | Metode | Fungsi | Req |
|---|---|---|---|
| `/api/bootstrap` | GET | Muat kategori, produk, slot banner (`hero`/`promo`/`category_tile`), bundles aktif, lookbooks aktif, artikel, FAQ, settings | R1–R6, R17 |
| `/api/products/[id]/reviews` | POST | Tambah ulasan/komentar produk langsung (rate-limited, Zod `reviewCreateSchema`, simpan ke store/Supabase) | R8.10, R19.7 |
| `/api/shipping/areas?q=` | GET | Pencarian area 1 kolom | R10 |
| `/api/shipping/rates` | POST | Tarif per layanan (area + berat) | R9, R10 |
| `/api/cart/validate` | POST | Validasi stok, hitung ulang harga + diskon bundle server-side | R5.3, R9, R10, R19.6 |
| `/api/orders` | POST | Buat order + reservasi stok + hitung ulang harga/bundle/ongkir + Snap token | R12, R19.6 |
| `/api/payments/notify` | POST | Webhook Midtrans (verifikasi signature, idempoten) | R12 |
| `/api/orders/[no]/status` | GET | Status untuk polling/realtime (butuh no + WA) | R12, R13 |
| `/api/track` | POST | Track order (no + WA, rate limited) | R13 |
| `/api/recommendations` | GET | Rekomendasi (riwayat + fallback) | R5 |
| `/api/analytics` | POST | Catat event funnel tanpa PII | R21 |
| `/api/admin/overview?period=7d\|30d\|90d` | GET | KPI, funnel, tren, top products, wilayah, orders, produk, bundles, lookbooks, kategori, pelanggan, konten | R18, R21 |
| `/api/admin/products` / `[id]` | POST / PATCH / DELETE | CRUD lengkap produk, `occasions`, gambar, & varian + inline stok | R18.3 |
| `/api/admin/bundles` / `[id]` | POST / PATCH / DELETE | CRUD paket hemat / Bundle Ayah & Anak | R5.3, R18.3 |
| `/api/admin/lookbooks` / `[id]` | POST / PATCH / DELETE | CRUD editorial Lookbook ("Shop the Look") | R5.4, R18.4 |
| `/api/admin/categories` / `[id]` | POST / PATCH / DELETE | CRUD kategori | R18.3 |
| `/api/admin/orders/[id]` | PATCH | Update status + resi → tulis `order_events`; efek stok lewat mesin state fase `reserved/committed/released` (§7A); transisi dari fase `released` ditolak `409` | R18.2, R22.1 |
| `/api/admin/banners` / `[id]` | POST / PATCH / DELETE | Kelola slot `hero`, `promo`, `category_tile` | R1, R2, R4, R18.4 |
| `/api/admin/posts` / `[id]` | POST / PATCH / DELETE | Kelola artikel Markdown (`draft`/`scheduled`/`published`) | R6.4, R18.4 |
| `/api/admin/faqs` / `[id]` | POST / PATCH / DELETE | Kelola FAQ | R17.3, R18.4 |
| `/api/admin/settings` | PATCH | Kelola `site_settings` (`D1–D3`, announcement, material highlight, kontak) | R18.4 |
| `/api/admin/users` / `[id]/role` | GET / PATCH | Kontrak legacy daftar akun dan perubahan `profiles.role` (`user`/`admin`). Jalur perubahan role ditutup pada target satu pemilik. | R23.6, R23.12 |
| `/api/admin/upload` | POST | Upload media tervalidasi (gambar JPEG/PNG/WebP maks. 5 MB & video MP4/WebM maks. 15 MB, validasi MIME + magic-byte/header) ke Storage / folder media | R18.3, R18.4 |
| `/api/auth/avatar` | POST / DELETE | Unggah/hapus foto profil avatar pengguna (JPEG/PNG/WebP maks. 5 MB, magic-byte check) ke Supabase Storage bucket `avatars` atau fallback lokal | R14.3 |

Validasi skema (Zod) di semua handler; respon error seragam `{code, message, fields?}`.

## 7. Alur Pembayaran

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as App Server
  participant S as Supabase / Store
  participant M as Midtrans
  B->>N: POST /api/orders (cart, alamat, kurir)
  N->>N: Hitung ulang harga + ongkir
  N->>S: Buat order pending + reservasi stok
  N->>M: Buat transaksi Snap
  M-->>N: token / redirect_url
  N-->>B: token
  B->>M: Bayar (QRIS / VA / e-wallet)
  M->>N: Webhook (signature_key)
  N->>N: Verifikasi + idempoten
  N->>S: order = paid, tulis order_events
  S-->>B: Realtime / polling status → layar sukses
```

Expired: job terjadwal (Supabase cron / Vercel cron / sweeper server) melepas reservasi dan menandai `expired`. Webhook yang datang terlambat diproses idempoten.

## 7A. Mesin State Stok & Nomor Pesanan (R12.6, R22.1–22.2)

Satu helper murni `stockPhaseOf(status)` + `applyOrderStatusTransition(order, nextStatus)` di `src/server/store.ts` dipakai oleh **semua** jalur perubahan status (webhook `/api/payments/notify`, `sandbox-action`, `sweepExpiredOrders`, dan `PATCH /api/admin/orders/:id`) agar tidak ada logika stok yang tersebar.

| Status | Fase stok |
|---|---|
| `pending_payment` | `reserved` |
| `paid`, `processing`, `shipped`, `delivered`, `completed` | `committed` |
| `expired`, `cancelled`, `failed` | `released` |

| Fase lama → baru | Efek | Contoh |
|---|---|---|
| `reserved → committed` | `commitOrderStock`: `reserved -= qty`, `stock -= qty`, `soldCount += qty` | Admin lompat `pending_payment → shipped` |
| `reserved → released` | `releaseOrderStock`: `reserved -= qty` | Expired / batal sebelum bayar |
| `committed → released` | `restockOrder`: `stock += qty`, `soldCount -= qty` (min 0) | Batal dari `paid`/`processing` |
| sama → sama | Tanpa efek (idempoten) | `paid → processing → shipped` |
| `released → *` (Admin) | Tolak `409 ORDER_CLOSED` | Menghidupkan ulang pesanan batal |

`order_events` mencatat setiap transisi; event restock menulis catatan `"Stok dikembalikan ke inventori."`.

**`orderNo`:** `nextOrderNo(date)` memindai pesanan dengan prefiks `FZC-YYYYMMDD-`, mengambil sekuens numerik tertinggi + 1 (padding 3 digit, boleh > 999), lalu memastikan tidak ada duplikat sebelum dipakai. Karena store berjalan single-thread per proses, pembuatan nomor + insert dilakukan dalam satu langkah sinkron tanpa `await` di antaranya; di Supabase kolom `order_no` tetap `unique` sebagai pengaman terakhir.

## 8. Persistensi Lokal (R11)

Kunci `fazch:v1:*`, nilai JSON dengan `{version, updatedAt, data}`:

| Kunci | Isi |
|---|---|
| `cart` | `[{variantId, qty}]` (harga selalu diambil ulang dari server) |
| `wishlist` | `[productId]` |
| `recent` | `[productId]` maks. 12 |
| `checkout` | `{name, phone, areaCode, areaLabel, city, district, postalCode, streetAddress, shippingRateId, paymentMethod, remember}` |

Aturan: tulis dengan debounce 500 ms; bungkus try/catch; skema usang → migrasi atau dibuang; tidak ada data pembayaran; tersedia aksi "Hapus data tersimpan". Merge saat login: gabungkan berdasarkan `variantId`/`productId`, ambil qty terbesar.

## 9. Error Handling & Edge Case (R16)

| Kondisi | Deteksi | UI | Pemulihan |
|---|---|---|---|
| EC-1 empty | list.length = 0 | EmptyState | CTA katalog |
| EC-2 offline | `navigator.onLine` / fetch timeout > 8s | OfflineBanner | Draf lokal; auto-retry pada event `online`; tombol manual |
| EC-3 expired/gagal | status webhook / `expires_at` | PaymentStatus expired | Buat ulang transaksi 1 ketukan; ganti metode |
| EC-4 lokasi ditolak | Geolocation error | Toast ringan | Fokus ke AreaSearchInput |
| EC-5 validasi | Skema Zod | Pesan inline | Pertahankan data; scroll ke error pertama |
| EC-6 404 | `notFound()` | Halaman 404 | Back To Home + search |
| EC-7 stok berubah | `/cart/validate` | Pesan per item | Kurangi/hapus, lanjut |
| EC-8 area di luar jangkauan | Rate API kosong | Pesan + layanan lain | Pilih layanan reguler |
| EC-9 mutasi gagal (R22.5) | `catch` pada setiap `fetch`/aksi | Toast `aria-live` error + pesan inline bila ada field | Tombol kembali aktif, data form utuh, opsi `Coba Lagi` |
| EC-10 perubahan belum disimpan (R22.10) | Form Admin `isDirty` | `ConfirmDialog` "Buang perubahan?" + `beforeunload` | `Lanjut Mengedit` / `Buang` |
| EC-11 token teks panjang (R22.4) | — | `break-words [overflow-wrap:anywhere]` | Tidak ada overflow horizontal |

Aturan error UI: dilarang `try { ... } finally { ... }` tanpa `catch` pada mutasi. Pola standar:

```ts
setBusy(true);
try { await action(); showToast('Berhasil disimpan.'); }
catch (err) { showToast(getErrorMessage(err, 'Gagal menyimpan. Periksa koneksi lalu coba lagi.'), 'error'); }
finally { setBusy(false); }
```

## 10. Keamanan (R19)

Catatan RLS dan autentikasi di bawah merekam rancangan awal. Untuk akses admin target, sumber otorisasi tunggal dan persyaratan guard mengikuti §15.2 dan §15.2.3, termasuk saat meninjau ulang kebijakan RLS legacy.

- **RLS default deny.** Kebijakan ringkas di `supabase/migrations/20261201_init.sql`:
  - `categories/products/product_images/product_variants/size_charts/reviews(published)/banners/bundles/lookbooks/posts(published)/faqs/site_settings`: `select` publik (`anon`, `authenticated`); tulis hanya `role='admin'` (via `is_admin()` helper) atau `service_role`.
  - `orders/order_items/order_events`: `select` untuk pemilik (`user_id = auth.uid()::text`) atau admin; **tamu mengakses lewat route server** (`service_role` pada `/api/track` dan `/api/orders/:no/status`), tidak langsung ke tabel.
  - `profiles/addresses/wishlists`: hanya pemilik (`auth_user_id = auth.uid()` / `id = auth.uid()::text`); admin baca/ubah `profiles.role` via service-guarded admin route dengan proteksi anti-self-demotion & anti-last-admin removal.
  - `payment_events`, `analytics_events`, & `newsletter_subscribers`: insert server/service role (atau insert terkontrol di route API); select hanya admin / `service_role`.
- Admin = Supabase Auth + kolom `role` (atau password ter-hash `scrypt` berbasis `ADMIN_PASSWORD` env / first-run bootstrap pada mode Express); cek role di server dan di RLS. Tidak ada PIN hardcoded.
- Secret hanya di env server Vercel (`MIDTRANS_SERVER_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `ADMIN_PASSWORD`, `SHIPPING_API_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`); `VITE_*` hanya untuk nilai publik (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_MIDTRANS_CLIENT_KEY`).
- Rate limit pada `/api/track`, `/api/orders`, login user, dan login admin. Header keamanan (`X-Content-Type-Options`, `Referrer-Policy`, CSP, HSTS).
- Upload media: validasi MIME + magic-byte/header container untuk gambar (`image/jpeg`, `image/png`, `image/webp`, maks. 5 MB) dan video showcase (`video/mp4` dengan box `ftyp`, `video/webm` dengan header EBML `0x1A45DFA3`, maks. 15 MB), sanitasi/generate nama file baru, simpan ke **Cloudflare R2** (via URL publik HTTPS) atau Supabase Storage bucket publik-baca / admin-tulis (`product-media`, `editorial-media`), dengan fallback lokal `/uploads/` di dev.

## 11. Performa & Aksesibilitas (R20)

- RSC + ISR untuk katalog/blog/home di target Next.js; PDP revalidate saat stok berubah (on-demand).
- `next/image` / `SafeImage` + `sizes` + `loading="lazy"`; font Urbanist & DM Sans dengan `display: swap`.
- Skeleton memakai `--surface-placeholder`. Sistem gerak 4 lapis (`motion/react` + `MotionConfig reducedMotion="user"`, kurva `[0.16, 1, 0.3, 1]`, durasi ≤ 200 ms): (1) transisi halaman ~180 ms (`AnimatePresence` + `opacity` / `y: 6→0`), (2) indikator tab & navigasi geser (`layoutId`), (3) animasi flyout, drawer, dialog, & accordion halus, dan (4) mikro-interaksi taktil (`whileTap={{ scale: 0.98 }}`, zoom gambar `1.03×`, denyut ikon hati wishlist). Seluruh animasi menghormati `prefers-reduced-motion`.
- Semantik HTML, label form, `aria-live` untuk toast/timer/status, `aria-expanded` untuk accordion/dropdown, urutan fokus logis, kontras ≥ 4,5:1.
- **Code-splitting (R22.6):** `const AdminPage = React.lazy(() => import('./pages/AdminPage'))` di `App.tsx` dibungkus `<Suspense fallback={<AdminLoadingSkeleton />}>`; Recharts hanya ikut di chunk Admin. Target bundel awal Storefront `< 500 kB` minified.
- **Fokus (R22.7):** pengganti `outline-none` = `focus-visible:ring-2 focus-visible:ring-[#1F1F1F] focus-visible:ring-offset-2`; di dalam `overflow-hidden` pakai `focus-visible:ring-inset`; input di dalam pembungkus pill pakai `focus-within:ring-2` pada pembungkus.
- **ARIA (R22.8):** tab/segmented = `role="tablist"` > `role="tab"` + `aria-selected` + `aria-controls`; toggle filter = `aria-pressed`; rating = `<div role="img" aria-label="Rating 4,5 dari 5">` dengan ikon `aria-hidden`; baris tabel pesanan: `<tr>` tidak fokusabel, cukup satu tombol/tautan `Lihat detail` per baris (klik baris tetap membuka drawer untuk mouse).
- **Touch target (R22.11):** utilitas `.hit-44` (`position: relative` + `::after { inset: min(0px, calc((44px - 100%) / 2)) }`) atau `min-h-11 min-w-11` agar area sentuh ≥ 44×44 px tanpa memperbesar visual.
- **Tipografi (R22.12):** ukuran minimum `text-xs` (12px) — hapus `text-[11px]`/`text-[10px]`; overlay teks di atas gambar memakai gradien lokal `bg-gradient-to-t from-black/60` pada pembungkus berwarna dasar `#1F1F1F` (bukan `#efeff0`) sehingga teks putih tetap terbaca saat gambar gagal; `p { text-wrap: pretty }` di `index.css`.

## 12. Analytics (R21)

Event dikirim lewat util tunggal `track(event, payload)` (`src/utils/analytics.ts`) tanpa data pribadi (strip key PII). Funnel utama yang dihitung: `view_item` → `add_to_cart` → `begin_checkout` → `payment_initiated` → `payment_success`. Abandonment = `begin_checkout` tanpa `payment_success`. Admin Overview menampilkan filter `7d / 30d / 90d`, KPI (Pendapatan, Total Pesanan, Conversion Rate, AOV), visualisasi funnel, tren harian, top products, dan distribusi wilayah.

## 13. Strategi Pengujian

| Level | Cakupan | Alat |
|---|---|---|
| Unit | Kalkulasi total/ongkir, validasi WA, migrasi skema lokal, rekomendasi, agregasi funnel/customer, `stockPhaseOf`/`applyOrderStatusTransition`, `nextOrderNo` | Node test (`tsx --test`) |
| Integrasi | `POST /api/cart/validate` & `POST /api/orders` (harga server, reservasi), webhook Midtrans (signature valid/invalid, idempoten), `sandbox-action`, `PATCH /api/admin/orders/:id` (seluruh transisi fase + `409` dari `released`), sweeper expired, login admin + rate limit + `requireAdmin`, upload media (MIME/magic-byte/ukuran), RLS (target Supabase) | `node:test` + `createApp()` di port acak, store di `FAZCH_DATA_DIR` sementara (`fs.mkdtempSync(os.tmpdir())`), tanpa menyentuh `data/fazch-store.json` |
| E2E | Tamu: katalog → PDP → cart → checkout → bayar (sandbox) → track; wishlist; EC-2/3/5; Admin CRUD & order status | Playwright |
| A11y | Axe pada halaman utama & admin, navigasi keyboard (`⌘K`, modal, focus ring) | axe + manual |
| Uji pengguna nyata | 5 pengguna per putaran setelah staging siap, task = alur beli tamu | Moderated, skrip dari dokumen Phase 5 |

Metrik uji pengguna (SEQ, SUS, TCR) hanya dilaporkan dari **sesi nyata**, bukan dari dokumen simulasi.

### 13.1 Regresi mobile batch 2 (R8.11–8.12, R19.10, R20.9)

- Jalankan matriks lebar 320, 375, dan 390 px CSS pada Chromium dengan emulasi mobile dan input sentuh. Gunakan tinggi 740, 812, dan 844 px sebagai pasangan awal. Ulangi di Safari iOS pada perangkat atau simulator yang tersedia. Catat versi, ukuran aktual, mode perangkat, dan kasus yang belum tercakup. Gunakan Safari iOS dengan safe area bawah nonnol untuk memeriksa jarak CTA dari indikator Home bila tersedia.
- Buka Arkan (`/produk/koko-kurta-linen-arkan`), Peci Sulaiman (`/produk/peci-mikihat-katun-sulaiman`), dan `/privasi` pada setiap lebar. Setelah konten termuat, ukur `document.documentElement.scrollWidth` dan `clientWidth`, lalu coba geser mendatar dan catat `scrollX`. Ulangi setelah gulir vertikal ke bawah. Pada PDP, ulangi setelah memilih foto dan varian serta saat menampilkan validasi pilihan. Pada Privasi, ulangi saat dialog terbuka.
- Pada kedua PDP, rekam `getBoundingClientRect()` untuk bilah transaksi dan kedua CTA di bagian atas, area varian, dan akhir halaman. Bandingkan keempat tepi dengan batas dari `visualViewport.offsetLeft`, `offsetTop`, `width`, dan `height`. Periksa tepi CTA terhadap inset safe area yang aktif. Ulangi dengan bilah browser terbuka dan diciutkan jika lingkungan mendukung. Simpan tangkapan layar bersama ukuran agar CTA yang terpotong dapat dikenali.
- Pada setiap PDP, tap **Beli** dan **Keranjang** sebelum pilihan lengkap untuk melihat validasi inline. Pilih warna dan ukuran yang tersedia, lalu uji ulang tiap CTA dari kondisi awal keranjang yang setara. Cocokkan varian dan jumlah di checkout atau panel keranjang yang terbuka. Pada Arkan, ganti foto dengan kontrol galeri. Pada Peci Sulaiman, cek foto tetap terlihat saat warna berganti karena fixture memakai satu foto. Buka dan tutup Panduan Ukuran bila tersedia, lalu tap wishlist dua kali untuk melihat status simpan dan hapus. Ulangi navigasi dengan Tab/Shift+Tab dan aktivasi keyboard untuk memeriksa fokus dan akses kontrol saat halaman digulir.
- Pada Privasi, gunakan profil uji berisi data lokal. Tap CTA dan batalkan konfirmasi, lalu periksa data masih tersedia dan fokus kembali ke CTA. Buka kembali dengan keyboard, konfirmasi, lalu periksa dialog tertutup serta keranjang, wishlist, riwayat produk dan draf checkout kosong setelah muat ulang.
- Ukur lebar dan tinggi area hit efektif kontrol terdampak pada kedua halaman, termasuk perluasan hit area jika digunakan. Periksa dengan tap di tepi target dan di antara kontrol yang berdekatan untuk memastikan target berukuran ≥ 44×44 px dan tidak bertumpuk. Catat hasil per rute, viewport, dan browser, termasuk kondisi yang belum terverifikasi.

## 14. Jejak Dokumen Design Thinking → Spec

| Dari dokumen | Dipakai | Diubah / dibuang |
|---|---|---|
| 4 pilar friksi (pembayaran, ongkir, akun paksa, kepercayaan ukuran) | R9, R10, R12, R8.6–8.9 | Angka persentase dianggap hipotesis |
| Express Guest Checkout | R10, R11 | Tidak butuh WA Magic Token di MVP |
| Cart Drawer + progress free ongkir | R9 | Jadi dropdown/drawer di desktop |
| 1-field address + localStorage | R10.3, R11 | — |
| Dynamic QRIS & webhook | R12 | Lewat Midtrans Snap, bukan integrasi custom |
| Fit Finder, return portal | R8.8–9, R13.6 | SHOULD/COULD; kebijakan tukar = D2 |
| Plus/Delta Phase 5 (quick add-on, microcopy WA, toast salin, auto-retry, accordion kontras) | R5.6, R10.8, R12 (toast), R16 EC-2, Accordion | — |
| FLUX Dashboard Reference | R18, R21 (shell collapsible, `⌘K`, KPI/funnel/trend/regional cards, order drawer) | Dibuang aksen biru/gradien SaaS & modul non-e-commerce (CRM, Mail, Chat, Files, Kanban, Dev Tools, Billing/Invoices terpisah) |
| Bottom nav 4 tab, bottom sheet, token biru, 2 font weight | — | Dibuang (desktop-first, monokrom) |
| Copy streetwear (Boxy Tee, Cargo Pants) | — | Diganti produk busana muslim pria/anak |

## 15. Desain Draft Opsi A

### 15.1 Baseline implementasi

Audit awal Opsi A memakai baseline `b4d4180e821763585a49b0381929289b956dadc8`. Implementasi lokal Batch 1 untuk review berada di `842df77a7383e7d58690ac6743bbe618acf72c64` dan memakai fixture admin sesuai [panduan preview Batch 1](batch-1-local.md). Target satu Pemilik Toko pada §15.2.3 masih berupa spec.

| Area | Perilaku baseline | Perubahan target |
|---|---|---|
| Masuk | `Header.tsx` menautkan akun ke `/akun`. `AccountPage.tsx` punya Masuk/Buat Akun, dan `StoreContext.tsx` menyimpan bearer akun di memori serta mengirim keranjang/wishlist saat login. `CheckoutPage.tsx` punya draf checkout lokal dan prefill profil. Registrasi langsung menerbitkan token. | Satu formulir, tujuan kembali, verifikasi email, reset, dan dua mode umur sesi pelanggan. |
| Admin | SPA `App.tsx` merender `AdminPage.tsx` di `/admin`. Halaman punya form kata sandi admin/bootstrap. `server.ts` memeriksa role dari bearer bertanda tangan pada endpoint Admin, dan login akun juga menandatangani role tersimpan. `vercel.json` me-rewrite rute halaman ke SPA. | Gate server untuk akses langsung dan API, role terkini, tantangan faktor tambahan, serta cutover identitas admin legacy. |
| Ulasan | `ProductDetailPage.tsx` menerima nama yang bisa diedit, rating awal 5 dan komentar. `server.ts` langsung menyimpan ulasan, mencocokkan pesanan settlement lewat user ID atau WA, dan menyajikan produk lewat bootstrap. `format.ts` merata-ratakan array ulasan. Migrasi `20261204_public_reviews.sql` mengizinkan insert publik tertentu. | Nama ditetapkan server, bukti pesanan lebih ketat, foto dengan status publikasi, filter dan suara, serta DTO publik dan agregasi konsisten. |
| Wishlist | `ProductCard.tsx` sudah memakai hati solid monokrom dan animasi. PDP memakai hati isi monokrom. `StoreContext.tsx` menangani toggle, penyimpanan lokal, sinkron, dan toast. | Hati merah dan status konsisten, termasuk saat penghapusan dan reduced motion. |
| Quick view dan galeri | Kartu memiliki aksi keranjang serta popup **Checkout** dengan cabang menuju checkout, langsung atau lewat `VariantPickerModal.tsx`. PDP sudah punya foto aktif, thumbnail, dan pemilihan foto berdasarkan warna. | **Lihat cepat** pada kartu, dengan overlay responsif dan validasi varian. Galeri PDP dapat dibuka layar penuh. |

### 15.2 Masuk, pemulihan & otorisasi (R23)

```mermaid
flowchart TD
    A["Header / checkout / akses langsung admin"] --> B["Masuk dengan email dan kata sandi"]
    B --> C{"Identitas terverifikasi dan hak pada toko ini"}
    C -->|Pelanggan terverifikasi| D["Pulihkan tujuan storefront atau Akun Saya"]
    C -->|Email belum terverifikasi| E["Periksa email dan verifikasi"]
    C -->|Pemilik Toko aktif| F["Verifikasi admin: passkey atau aplikasi autentikator"]
    F -->|Lolos| G["Sesi admin baru dan Dashboard Admin"]
    F -->|Faktor hilang| H["Pemulihan admin dengan verifikasi identitas"]
    B --> I["Lupa kata sandi"]
    I --> J["Tautan email dan buat kata sandi baru"]
    J --> B
```

- **Tujuan dan state.** Bawa tujuan storefront di state sementara yang divalidasi server sebelum navigasi. Izinkan path relatif origin yang cocok dengan daftar rute storefront dan parameter yang dikenali, termasuk filter katalog, anchor PDP, tab akun dan `/checkout`. Kembalikan tujuan eksternal, `/admin`, loop autentikasi atau tujuan tidak dikenal ke `/akun`. State kembali menyimpan tujuan saja. Keranjang dan draf memakai store yang sudah ada, dengan kuantitas per varian `max(lokal, akun)` serta union wishlist. Jalankan merge secara idempoten setelah autentikasi pelanggan. Untuk draf checkout, pertahankan isian yang sudah ada, isi bidang kosong dari profil, dan minta pilihan ongkir lagi ketika tarif/area berubah sesuai R9–R10. Kembali dari layar reset masih bisa melanjutkan tujuan pada perangkat yang menyimpannya.
- **Sesi dan guard.** Server menyimpan sesi pelanggan, tantangan dan admin secara terpisah, dengan pencabutan di server. Gunakan cookie `HttpOnly`, `Secure`, `SameSite` serta proteksi CSRF untuk mutasi. Rotasi sesi setelah autentikasi atau verifikasi tambahan dan tegakkan batas idle dan absolut di server. Polling tidak memperpanjang idle. Sesi admin terbit hanya dari Masuk baru milik Pemilik Toko aktif diikuti faktor terdaftar. Tantangan admin berlaku 5 menit dan hanya memberi akses ke verifikasi. Jalankan guard sebelum penyajian rute Admin, termasuk via Vercel, dan di semua API istimewa. Tamu diarahkan ke Masuk, pelanggan mendapat penolakan dan tautan **Akun Saya**, dan Pemilik Toko yang masih bertantangan dapat melanjutkan verifikasi. Setiap permintaan istimewa memeriksa apakah sesi dan faktor masih sah serta akun masih menjadi Pemilik Toko pada pemasangan ini. Sesi atau grant persiapan tidak dapat diteruskan menjadi sesi admin. Cabut sesi admin ketika faktor berubah atau kepemilikan beralih.
- **Email dan transaksi.** Reset dan verifikasi email menggunakan tujuan terpisah, token acak tersimpan sebagai digest, masa berlaku dan konsumsi atomik. Tautan dibuka untuk menampilkan layar konfirmasi; pengambilan otomatis email tidak menebus token. Untuk reset, konsumsi token, ubah sandi dan cabut sesi pada transaksi yang sama. URL dibangun dari origin HTTPS terkonfigurasi, beri `no-store` dan `no-referrer` pada layar bertoken; token dan sandi dikeluarkan dari log/analytics. Kembalikan respons generik yang sama untuk permintaan reset berformat sah, dengan pengiriman asinkron dan pembatasan laju yang konsisten. Terapkan hal serupa pada kirim ulang verifikasi. Batas idle sesi normal 30 menit tetap berlaku sekalipun browser memulihkan cookie sesi setelah restart.
- Item 60. Batasi waktu tunggu tampilan sesi dan inspeksi masing-masing 15 detik. Hanya respons 400 dari inspeksi menandakan tautan tidak sah. Legacy tetap tanpa inspeksi.
- **Prasyarat.** Siapkan domain HTTPS dengan origin/RP ID stabil untuk WebAuthn, sender email terverifikasi (SPF/DKIM/DMARC sesuai layanan), antrean pengiriman dengan retry dan observabilitas tanpa token, serta penyimpanan transaksi yang bisa diakses semua instance dalam satu pemasangan. Tetapkan penyedia berdasarkan dukungan fitur, portabilitas identitas dan biaya operasi. Adapter JSON untuk fixture lokal dibuat untuk satu proses. Pengujian konkurensi lintas instance memerlukan penyimpanan bersama dalam pemasangan uji yang sama. Bila memakai Supabase, audit RLS dan akses data langsung untuk memastikan kolom role legacy maupun klaim lama tidak dapat memberi hak admin. Uji fail-closed saat pemeriksaan otorisasi gagal. Uji adapter Express dan permukaan Vercel karena `api/index.js` dibangun dari `src/server/vercelHandler.ts` dan `server.ts`. Lihat §15.2.3 untuk aktivasi, cutover, serah terima dan recovery.

Rujukan untuk respons generik, token sekali pakai dan siklus sesi. [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

| Layar/status | Copy Indonesia |
|---|---|
| Masuk | **Masuk** · **Email** · **Kata sandi** · **Tetap masuk di perangkat ini** · **Lupa kata sandi?** · **Buat akun** |
| Gagal masuk | Email atau kata sandi salah. Coba lagi. |
| Permintaan reset | **Atur ulang kata sandi** · Masukkan email yang kamu gunakan untuk akun FAZCH. · **Kirim tautan reset** |
| Respons pengiriman | Jika email terdaftar, kami akan mengirim tautan untuk mengatur ulang kata sandi. Periksa kotak masuk dan folder spam. |
| Email reset | Subjek **Atur ulang kata sandi FAZCH** · Tautan berlaku 30 menit. Abaikan email ini jika kamu tidak meminta pengaturan ulang. · **Atur ulang kata sandi** |
| Tautan sah | **Buat kata sandi baru** · **Kata sandi baru** · **Ulangi kata sandi baru** · **Simpan kata sandi** |
| Tautan invalid/expired/terpakai | Tautan ini tidak valid atau sudah kedaluwarsa. · **Minta tautan baru** · **Kembali ke Masuk** |
| Reset sukses | Kata sandi berhasil diperbarui. Silakan masuk kembali. · **Kembali ke Masuk** |
| Registrasi | **Verifikasi email kamu** · Buka tautan di email untuk mengaktifkan akun. Tautan berlaku 24 jam. · **Kirim ulang tautan** · **Lanjut sebagai tamu** dari checkout |
| Verifikasi email | Email berhasil diverifikasi. · **Kembali ke Masuk**. Jika gagal, gunakan pesan tautan di atas dan arahkan **Minta tautan baru** ke verifikasi email. |
| Admin | **Verifikasi akses admin** · **Gunakan passkey** · **Gunakan aplikasi autentikator** · **Butuh bantuan akses?** |
| Faktor gagal | Verifikasi belum berhasil. Coba lagi atau gunakan metode yang sudah kamu daftarkan. |

#### 15.2.1 Navigasi Dashboard Admin dan storefront (R23.7–R23.9)

Pada baseline yang dibaca, `App.tsx` merender Admin sebagai permukaan terpisah, dan `AdminPage.tsx` menyimpan bagian terpilih melalui `?tab=`. Gunakan kunci bagian ini untuk tujuan kembali. Perpindahan memakai guard navigasi perubahan belum disimpan yang sudah ada (R22.10).

| Langkah | Perilaku dan copy |
|---|---|
| Dashboard → toko | Top bar Dashboard menampilkan tautan **Lihat toko**. Aktivasi membuka Beranda storefront di tab yang sama sesudah konfirmasi perubahan belum disimpan bila diperlukan. |
| Toko → Dashboard | Header desktop dan menu mobile menampilkan **Kembali ke Dashboard** hanya setelah server memastikan sesi admin terverifikasi masih valid. Satu aktivasi membuka bagian terakhir yang diizinkan atau **Ringkasan**. Tautan punya fokus terlihat, dapat diaktifkan dengan keyboard, dan memenuhi target sentuh R20.2. |
| Sesi habis saat di toko | Storefront tetap bisa dipakai dan menghapus tautan admin. Jika admin mencoba kembali melalui klik yang sudah terlanjur dimulai, riwayat, atau deep link, tampilkan **Sesi admin berakhir. Masuk lagi untuk melanjutkan.** pada formulir **Masuk**. Sesudah kata sandi dan verifikasi tambahan berhasil, pulihkan tujuan admin yang valid atau buka **Ringkasan**. |
| Keluar atau kepemilikan beralih | Hapus kontrol admin dan tujuan tersimpan untuk sesi yang berakhir atau dicabut. Guard menolak akses Dashboard/API. Pengunjung, pelanggan, dan sesi yang masih menunggu faktor melihat navigasi storefront biasa. |

- Simpan kunci bagian terakhir yang berhasil diotorisasi, misalnya `orders`, pada state sesi admin di server. Representasi tujuan untuk pemulihan terbatas pada rute Dashboard dan parameter navigasi yang diizinkan. Simpan hanya kunci bagian untuk perjalanan Dashboard → toko → Dashboard. Jangan salin query mentah, data pesanan, info pelanggan, draf, kredensial, atau token autentikasi ke tujuan.
- Jika sesi kedaluwarsa, pertahankan referensi tujuan yang telah dinormalisasi sebagai state pemulihan terbatas waktu di server, terikat pada sesi asal dan hanya dapat ditebus oleh akun Pemilik Toko yang sama setelah verifikasi tambahan. Server membedakan sesi kedaluwarsa dari sesi yang sengaja diakhiri atau dicabut. State pemulihan tidak memberi otorisasi dan dihapus saat dipakai, habis masa berlaku, logout, atau kepemilikan beralih. Untuk deep link, cek tujuan internal yang diminta melalui guard yang sama. Setelah login, validasi kembali tujuan yang akan dibuka dan cek kepemilikan terkini. Jika state pemulihan tidak tersedia, sudah kedaluwarsa, tujuan tidak diizinkan atau tidak tersedia, gunakan `/admin?tab=overview` (**Ringkasan**). Tujuan eksternal, path di luar dashboard, dan parameter di luar daftar izin tidak menjadi tujuan pemulihan.
- Status untuk navigasi storefront hanya mengungkap apakah kontrol admin dapat ditampilkan. Mulai dengan kontrol tersembunyi. Periksa ulang status secara berkala saat storefront terlihat, ketika masuk rute atau membuka menu mobile, saat halaman kembali dari riwayat/fokus tab, dan saat batas sesi tercapai. Hapus kontrol setelah logout atau segera saat server menyatakan akses berhenti. Sembunyikan kontrol bila status tidak dapat dipastikan. Saat klik, server memvalidasi sesi, faktor, kepemilikan serta tujuan lagi sebelum merender Dashboard. Respons status dan halaman terbatas sesi tidak dibagikan lewat cache publik. Pemeriksaan status, navigasi storefront dan penyimpanan tujuan tidak memperpanjang idle maupun masa berlaku absolut R23.4.

#### 15.2.2 Keputusan lokal Batch 1 (OA1–OA2)

Catatan ini merekam keputusan dan batas simulasi pada Batch 1 lokal. Role admin fixture, grant operator dan persetujuan simulasi menjadi bukti untuk alur lokal. §15.2.3 mendefinisikan perilaku target dan OA2 mencatat keputusan produksi.

- Pertahankan durasi R23.3–R23.5 dan tantangan admin 5 menit. Batas berlaku eksklusif, termasuk bukti baru pada 5 menit. Untuk perjalanan kembali admin, simpan konteks kedaluwarsa selama 15 menit setelah batas sesi dan ikat ke cookie sesi asal serta identitas yang sama. Status storefront dan pencatatan tab tidak menyentuh waktu aktivitas. Akses Dashboard/API selalu mengecek ulang peran dari penyimpanan server.
- Pelanggan lama tanpa bukti email masuk melalui verifikasi pada login pertama. Jangan menganggap hash sandi atau akun lama sebagai bukti verifikasi. Pertahankan ID, profil, dan data checkout. Login pelanggan menggunakan daftar path dan parameter yang eksplisit. Uji batas waktu dengan jam fixture, dan tebus tautan paralel pada server yang sama.
- Gunakan origin loopback terkonfigurasi untuk preview, dengan RP ID hostname dari origin yang sama. Di luar loopback, browser memerlukan origin HTTPS dan cookie Secure. Pengiriman pengujian ditampung pada file privat di direktori fixture, di luar permukaan HTTP. Data pengujian tidak memakai kredensial atau sender produksi. Mutasi browser memerlukan Origin yang sesuai.
- Untuk fixture cutover dan recovery, operator yang berwenang memetakan akun individual berperan admin dan memberi grant enrollment setelah dua persetujuan tercatat. Grant bersifat sementara, sekali pakai, dan hanya membuka enrollment sesudah kata sandi benar. Recovery mencabut faktor dan sesi sebelumnya, mencatat audit, dan mengirim pemberitahuan melalui sink. Enrollment menguji kepemilikan faktor. Setelah itu, login baru dengan faktor wajib. Passkey didahulukan bila tersedia dan TOTP terdaftar menjadi pilihan kompatibilitas. Dua passkey independen dicatat sebagai usulan cadangan untuk cutover nyata.
- Simulasikan cutover dengan fixture. Login/bootstrap legacy dan bearer lama tidak membuka rute atau API admin. Untuk rollback, tutup akses admin dan pertahankan guard sampai kepemilikan akun, faktor, dan data pulih. Jangan aktifkan kembali bootstrap legacy.
- Deploy autentikasi memerlukan store transaksi bersama, role terkini dari sumber otoritatif, audit RLS, antrean email dengan retry, verifikasi sender dan uji origin/RP ID deployment. Adapter JSON dengan penulis tunggal dipakai untuk pembuktian lokal. Adapter deployment yang belum memenuhi syarat harus menutup akses akun/admin. Guest checkout diuji terpisah. Catat integrasi hosted, email eksternal, dan perangkat fisik yang belum dijalankan sebagai `NOT RUN`.

#### 15.2.3 Satu Pemilik Toko per pemasangan (R23.5–R23.6, R23.10–R23.13)

- **Pemasangan dan otorisasi.** Setiap toko menjalankan salinan template dengan nama, domain dan penyimpanan sendiri. Akun, data toko, sesi, faktor, grant dan audit hanya berlaku pada pemasangan asal. Simpan penetapan tunggal Pemilik Toko di penyimpanan server, terikat ke ID akun dan email terverifikasi. Sebelum aktivasi pertama belum ada pemilik aktif. Sesudah aktivasi, transaksi dan kendala penyimpanan menjaga tepat satu pemilik aktif, termasuk saat sesi berakhir atau akses harus dibekukan untuk recovery. Operator pemasangan mengelola setup terotorisasi tanpa memperoleh akses Dashboard. Perubahan profil, penghapusan akun dan jalur perubahan role legacy tidak boleh mengganti atau mengosongkan penetapan pemilik.
- **Setup pertama.** Operator yang berwenang mencatat nama toko dan email pemilik pada konfigurasi privat pemasangan. Alamat berasal dari konfigurasi pemasangan, sehingga template tidak memuat email owner Fazch. Setup terproteksi memakai grant terbatas waktu, sekali pakai, terikat ke email yang dikonfigurasi, pemasangan dan tujuan aktivasi. Pemegang email menebus verifikasi, menyiapkan kredensial dan membuktikan kepemilikan faktor yang didaftarkan. Penyelesaian secara atomik menetapkan akun itu sebagai Pemilik Toko dan menutup klaim pertama, termasuk grant lama serta permintaan paralel. Pemilik lalu menggunakan Masuk dan faktor untuk membuka Dashboard. Verifikasi email pelanggan dan payload dari pendaftaran publik tidak dapat menebus grant, mengganti konfigurasi, atau memberi hak owner. Jika email itu sudah dipakai akun pelanggan, penyelesaian setup juga memerlukan bukti kendali atas akun yang akan dipetakan.
- **Serah terima sukarela.** Pemilik aktif mengonfirmasi pengalihan ke email tujuan dengan kata sandi dan faktor yang masih baru. Calon pemilik memverifikasi email tujuan, membuktikan kendali akun yang dipilih, dan menyiapkan faktor pada pemasangan yang sama. Grant calon hanya boleh digunakan untuk persiapan. Saat pengalihan, transaksi memeriksa ulang identitas pemilik asal, bukti konfirmasi, status grant dan kesiapan calon, mengganti pemilik, mencabut semua sesi/tantangan admin pemilik lama beserta tujuan kembali, menutup grant pengalihan, dan mencatat audit. Audit mencatat pemasangan, waktu, ID akun lama/baru dan hasil tanpa rahasia. Jika terjadi kegagalan sebelum commit, pemilik lama tetap aktif. Percobaan paralel, replay dan grant batal/kedaluwarsa tidak memberi akses. Calon masuk sebagai pemilik melalui Masuk baru dan faktor setelah commit. Akun lama kehilangan akses admin seketika.
- **Pemulihan faktor.** Gunakan faktor cadangan terdaftar bila tersedia. Jika semua faktor hilang, verifikasi identitas pemilik secara independen dan dapatkan otorisasi sesuai kebijakan recovery sebelum membuka enrollment terbatas waktu pada akun yang sama. Cabut faktor dan sesi lama, audit proses, dan beri tahu pemilik. Setelah membuktikan faktor pengganti, pemilik masuk lagi dengan kata sandi dan faktor. Saat bukti atau persetujuan belum terpenuhi, akses tetap tertutup dan penetapan pemilik tetap sama. Persetujuan independen kedua oleh kustodian dan dua passkey independen adalah usulan yang perlu ditetapkan di OA2. Recovery tidak mengalihkan kepemilikan dan tidak membuka kembali klaim pertama.
- **Mapping legacy.** Inventarisasi `admin-root`, `ADMIN_PASSWORD`/bootstrap, akun dengan role admin, sesi, serta jalur akses langsung dan RLS. Operator berwenang mencatat satu pemetaan yang disahkan untuk pemasangan itu. Gunakan akun yang bisa dibuktikan pemiliknya atau siapkan satu akun yang emailnya diverifikasi dan faktornya sudah didaftarkan. Jangan menggabungkan akun lama yang identitasnya belum terbukti. Dalam fixture terisolasi, uji pemetaan dan pemulihan, catat perlakuan hak setiap akun lama, serta verifikasi data pelanggan dan toko. Cutover yang kelak diotorisasi menetapkan pemilik tunggal dan menutup akses lama, termasuk token, sesi, bootstrap, dan jalur perubahan role. Jika validasi gagal, tahan cutover. Jika pemulihan diperlukan setelah cutover, tahan akses admin hingga identitas, faktor, dan data dapat dipastikan tanpa menghidupkan kembali bootstrap legacy.

##### Default OA2 untuk fixture lokal

- Proses loopback memakai satu origin yang ditetapkan untuk direktori data khusus. Operator lokal memegang kunci acak dalam file privat fixture. Operator memasukkan nama toko dan alamat email sintetis, dan dapat menerbitkan ulang undangan sebelum aktivasi. Undangan berdurasi 30 menit. Setelah dibuka, bukti email ditukar sekali dengan sesi persiapan hingga 15 menit. Untuk undangan yang masih berlaku, sesi persiapan juga berakhir saat undangannya kedaluwarsa. Tautan dikirim ke sink lokal.
- Untuk serah terima, undangan berlaku 24 jam. Calon menyiapkan faktor, lalu pemilik mengonfirmasi commit di Dashboard dengan bukti kata sandi dan faktor berusia kurang dari lima menit. Pemilik dapat membatalkan atau mengganti undangan sebelum commit.
- Untuk kehilangan semua faktor, fixture menyimulasikan pemeriksaan identitas di luar aplikasi dengan satu referensi kasus dan dua referensi persetujuan berbeda yang dicatat oleh operator. Setelah otorisasi, akses dibekukan sampai akun pemilik yang sama membuktikan kendali email, kata sandi, dan faktor pengganti. Jika grant kedaluwarsa, operator dapat menerbitkan grant recovery baru setelah otorisasi ulang. Persetujuan fixture dan sink email hanya membuktikan alur lokal.
- Untuk fixture legacy, operator menyertakan persetujuan pemetaan dan daftar lengkap ID legacy yang telah ditinjau untuk satu alamat tujuan. Aktivasi, penonaktifan kredensial/hak legacy dan audit ditulis bersama. Hentikan akses admin bila validasi data gagal. Ketentuan OA2 produksi dan persetujuan cutover di R23.6 tetap berlaku.

##### Item 46 — kesiapan Vercel dan Supabase

Satu pemasangan memakai satu proyek Vercel, domain HTTPS kanonik, dan proyek Supabase khusus toko. Simpan identitas pemasangan dan origin secara tetap di Supabase. Aplikasi memvalidasi kecocokan konfigurasi server, pemasangan DB dan host permintaan sebelum memakai sesi. RP ID adalah hostname origin kanonik. Cookie sesi hosted memakai awalan `__Host-`, Secure, HttpOnly, SameSite=Lax, dan path `/`. Tautan email dan verifikasi WebAuthn memakai origin kanonik tersebut. Preview loopback tetap memakai adapter lokal.

Auth hosted memakai transaksi Postgres via koneksi TLS khusus dengan role runtime terbatas. Satu baris agregat per pemasangan mengunci snapshot akun, sesi, faktor, grant dan audit agar keputusan dari instance berbeda terserialisasi. Semua penjagaan otorisasi membaca snapshot terbaru. Konsumsi token, pembuktian faktor, aktivasi pertama, recovery dan pengalihan memakai transaksi yang sama dengan pencabutan serta audit terkait. Response yang membawa cookie atau hasil persisten dikirim sesudah commit. Akun hosted tidak memakai hash, metadata atau role dari `public.profiles`; import legacy hanya melalui rencana cutover yang ditinjau. Uji dampak serialisasi dan kapasitas penyimpanan sebelum penerimaan hosted.

Skema auth privat memakai RLS dan grant terbatas untuk role khusus runtime. Role akses data storefront tetap terpisah. Pada target, jalur langsung yang memakai `public.is_admin()` ditutup sebelum hosted auth dapat aktif. Siapkan SQL penutupan tersendiri untuk fixture atau cutover yang sudah diotorisasi. Setup pertama dan recovery tanpa faktor menggunakan jalur operator berotorisasi. Recovery tetap dibatasi oleh keputusan bukti identitas dan kustodian OA2. Tidak ada jalur setup publik yang dapat menerbitkan undangan.

Penerbitan grant atau token dan pencatatan outbox terenkripsi berada dalam transaksi yang sama. Pengirim memakai lease, expiry, percobaan ulang terbatas, dan kunci idempotensi per pesan. Adapter provider diuji dengan transport fixture. Operator meninjau keputusan provider, sender, dan eksekusi pengiriman terjadwal sebelum aktivasi produksi.

| Fixture | Bukti kesiapan |
|---|---|
| Express loopback dan Vercel handler lokal | T23.1–T23.5 dan T23.7–T23.9, ketidakcocokan host/origin/RP, cookie, konfigurasi tidak lengkap, akses dan checkout tamu. |
| Postgres sementara, dua instance dan dua pemasangan | T23.10–T23.13, role/RLS langsung, setup, reset/replay, pemindahan, revokasi, rollback, restart dan isolasi antar toko. |
| Transport email fixture | Pengiriman, retry, lease, deduplikasi, expiry, dan rollback dibandingkan dengan state autentikasi. |
| Fixture warisan | T23.6, inventaris pemetaan dan simulasi rollback yang mempertahankan guard. |
| Verifikasi lokal dan produksi terotorisasi | Uji passkey dan regresi storefront lokal. Periksa metadata domain HTTPS dan binding role production secara baca-saja. Uji pengiriman eksternal atau alur aktif produksi memerlukan izin terpisah. Catat `NOT RUN` jika sarana tidak tersedia. |

Kesiapan Item 46 mencakup kode, migrasi dan verifikasi lokal yang dapat ditinjau. Pemilik masih perlu menyetujui domain/RP ID, akun operator dan kustodian, bukti identitas dan faktor cadangan, penyedia dan sender email, alamat pemilik terverifikasi, inventaris pemetaan, prosedur pemulihan, jadwal serta persetujuan cutover. Setelah penerimaan lokal, verifikasi prasyarat produksi, dan persetujuan cutover, operator dapat menutup hak legacy dan mengaktifkan konfigurasi per toko. Hingga saat itu akses hosted tetap tertutup ketika prasyarat belum lengkap, dan checkout tamu tetap tersedia.

### 15.3 Ulasan (R24)

Keputusan lokal OA3/OA4 untuk fixture Batch 2/3. Badge memakai bukti akun yang direkam server saat checkout dan pesanan lunas yang memuat produk. Klaim pesanan tamu menunggu prosedur pembuktian. Migrasi mempertahankan rating, teks dan tanggal publik yang sah serta menerbitkan alias dan menghitung ulang badge dari bukti tepercaya yang tersedia. Pemilik aktif dengan sesi Dashboard terverifikasi menangani semua foto hingga diputuskan. Foto ditinjau tanpa tenggat otomatis pada fixture, dan keputusan tolak atau tarik mengakhiri publikasi. Tamu memakai cookie perangkat acak dan suara digabung saat masuk. Batas unggah tiga foto JPEG/PNG/WebP, maksimal 5 MB per foto. Merge keranjang tetap memakai maksimum kuantitas per varian. Lihat cepat tetap terbuka untuk produk habis dengan akses ke PDP. Adapter hosted memerlukan penyimpanan transaksi bersama, media privat, dan penerimaan operator untuk retensi/SLA sebelum aktivasi tulis.

Nama profil yang ditampilkan pada pratinjau adalah bidang publik untuk ulasan R24.1. Batasi publikasi identitas pada nama yang diperlihatkan di form, sesuai tujuan publikasi ini. Email, WA, alamat dan bukti order tetap mengikuti R19.8.

- **Alur.** PDP → **Tulis ulasan** → pilih **Bintang**, isi **Topik (opsional)**, **Tulis pengalaman kamu (opsional)** atau **Tambah foto (opsional)** → tinjau **Nama yang tampil** → **Kirim ulasan**. Form tetap tersedia saat daftar kosong. Tampilkan **Ulasan berhasil dikirim.** atau **Ulasan berhasil dikirim. Foto kamu sedang ditinjau.** setelah server mengonfirmasi. Ketika unggah gagal, pertahankan draf dengan opsi ganti/hapus foto dan kirim ulang. Nama pelanggan adalah snapshot nama profil yang ditetapkan server. Untuk tamu, server menghasilkan alias acak dengan empat karakter kapital/angka pada contoh dan memperpanjang sufiks bila perlu untuk keunikan. Jika alias dipratinjau sebelum submit, gunakan reservasi sementara yang divalidasi server agar alias yang dilihat sama dengan yang diterbitkan.
- **Bukti pembelian dan migrasi.** Cocokkan ID produk pada baris pesanan lunas dan pemilik akun yang tervalidasi. Turunkan varian publik dari pesanan bila dapat dibuktikan. Validasi asal pengaitan pesanan lama. ID akun hasil pengaitan otomatis hanya dari WA tetap memerlukan bukti tambahan; tunda klaim pesanan tamu sampai bukti klaim disepakati sehingga ulasan tamu tanpa bukti tampil tanpa badge. Backfill data lama secara idempoten. Pertahankan ulasan publik berbintang valid dan tanggalnya, pakai snapshot nama profil bila ada tautan yang tepercaya atau berikan alias acak bila asal nama lama tak terbukti. Hitung ulang badge dari bukti yang sah. Topik, media, dan suara yang tak ada di data lama mulai kosong. Ulasan tersembunyi/pending dan nilai bintang di luar 1–5 dikeluarkan dari ringkasan dan daftar publik. Gunakan backup dan perbandingan jumlah sebelum/sesudah serta sampel badge dan nama untuk review migrasi.
- **Kontrak data.** Gunakan endpoint ulasan produk yang ada untuk submit setelah memperbarui skema, dengan daftar topik enum (nol atau lebih, unik), body teks biasa kosong atau 5–1.000 karakter setelah sanitasi, dan batas usulan 3 foto JPEG/PNG/WebP ≤ 5 MB per foto. Pisahkan identitas internal/bukti order, status publikasi ulasan, dan status foto `pending/approved/rejected`. Validasi konten gambar, buang metadata dan simpan staging secara privat. Default draft semua foto ditinjau, termasuk foto pelanggan. Moderasi memerlukan guard admin R23.2 dan audit hasil. Foto baru tersedia di endpoint/media publik dan **Foto pembeli** setelah lolos, dengan tindakan tarik saat publikasi dibatalkan. Perbarui kebijakan Supabase agar submit dan moderasi melewati server yang menerapkan aturan ini. Gunakan proyeksi publik yang sama pada API ulasan, bootstrap, dan galeri. Receipt pengiriman cukup memberikan status yang diperlukan form.
- **Daftar dan suara.** Filter menggunakan AND antardimensi dan OR antarpilihan dalam dimensi bintang/topik. Pilihan media **Semua ulasan** atau **Dengan foto**. Kontrol filter memuat **N hasil** dan **Reset filter** yang mengosongkan pilihan dan kembali ke halaman pertama; urutan tetap pada pilihan pengguna. Galeri memakai foto publik produk, dengan tautan ke ulasan asal. Jika hasil kosong, tampilkan **Tidak ada ulasan yang cocok.** dan aksi reset. Urutan default **Paling membantu** menggunakan jumlah suara turun, kemudian terbaru; **Rating tertinggi** turun, **Rating terendah** naik, keduanya juga memakai terbaru saat seri. Gunakan ID stabil sebagai pemecah seri terakhir. Suara **Membantu** memakai status pilih/batal, satu per pasangan ulasan dan identitas pemilih (akun atau ID perangkat tamu acak), dengan pembatasan laju dan mutasi idempoten. Gabungkan duplikasi suara perangkat yang sama saat masuk. Muat total hasil sebelum paginasi, dan ganti state saat hasil baru diterima.
- **Ringkasan.** Gunakan himpunan ulasan publik valid yang sama untuk rata-rata, jumlah, distribusi bintang dan persentase. Rata-rata dibulatkan satu desimal, 0,05 ke atas. Contoh 10 ulasan dengan tujuh bintang 5, dua bintang 4 dan satu bintang 1 tampil **4,4 dari 5 · 10 ulasan**, **Persentase ulasan berbintang 4–5: 90%**, **Kategori kepuasan: Sangat puas**. Persentase mendeskripsikan proporsi rating 4–5 dan kategori mendeskripsikan rentang persentase. Saat moderasi foto berubah, filter dan galeri diperbarui tanpa mengubah agregat bintang selama status ulasan tetap publik.

### 15.4 Wishlist, Lihat Cepat & Galeri (R25–R27)

- **Wishlist.** Gunakan sumber state di `StoreContext` untuk kartu, PDP, dan halaman/tab wishlist. Hati tersimpan menggunakan token merah `#C62828`, dan perubahan bentuk plus `aria-pressed` menyampaikan status. Denyut sekali sekitar 160 ms, lalu pulih ke ukuran semula. Hormati preferensi reduced motion. Gunakan **Disimpan ke wishlist.** dan **Dihapus dari wishlist.** Jika item yang sedang fokus terhapus dari daftar, pindah ke aksi setara pada item berikutnya/sebelumnya atau CTA empty state. Bila sinkron akun gagal, tampilkan kegagalan dan jalur ulang, atau pulihkan status terakhir yang berhasil disimpan.
- **Lihat cepat.** Pada seluruh `ProductCard`, CTA pengganti Checkout terlihat dan dapat difokuskan tanpa hover. Tampilan desktop mulai 769 px berupa modal, mobile ≤ 768 px berupa panel bawah dengan safe area. Letakkan foto, nama/harga, warna/ukuran, **Sisa N** atau **Habis**, **Tambah ke keranjang**, dan tautan **Lihat detail lengkap** pada permukaan yang sama. Ikon keranjang kartu boleh mempertahankan intent keranjang yang ada; arahkan jalur bersama ke pemilih varian bila pilihan diperlukan. Reuse data/media dan logika varian PDP/variant picker, dengan jalur CTA Checkout kartu dinonaktifkan. Produk satu varian boleh terpilih otomatis. Untuk multi-varian, pilihan yang belum lengkap menampilkan **Pilih warna dan ukuran dulu.** atau field yang masih kurang. Pilihan yang habis dinonaktifkan dan ditandai. Stok usang menampilkan **Stok berubah. Pilih varian lain.**. Produk habis tetap dapat dilihat detailnya. Jalankan satu aksi penambahan efektif per klik, umumkan sukses dengan **Ditambahkan ke keranjang.**, dan pertahankan panel serta tautan detail. Saat tutup, buka kembali scroll latar pada posisi yang direkam dan fokuskan pemicu, atau heading/kontrol stabil terdekat bila pemicu sudah hilang.
- **Galeri PDP.** Foto aktif berperan sebagai tombol **Buka galeri foto**. Dialog layar penuh dimulai dari foto aktif, menampilkan thumbnail, alt foto, **Foto N dari M**, dan kontrol **Foto sebelumnya**, **Foto berikutnya**, **Perbesar**, **Perkecil**, **Atur ulang zoom**, serta **Tutup galeri**. Zoom usulan 1×–3×, reset saat berganti foto atau tutup. Pada mobile, swipe berpindah foto saat skala 1× dan geser memindah area gambar saat diperbesar; pinch mengubah skala. Sediakan tombol dan pan arah sebagai padanan untuk gesture dan dukung keyboard (panah untuk navigasi saat skala 1×, pan saat diperbesar, Escape untuk tutup). Pada satu foto, sembunyikan kontrol pindah foto. Jika gambar detail gagal, tampilkan versi fallback yang tersedia dan kontrol tutup tetap dapat digunakan. Saat keluar, pulihkan fokus dan gulir ke tempat semula dengan foto aktif serta pilihan varian PDP terjaga. Galeri ulasan bisa memakai dialog yang sama dengan sumber foto publik terpisah.
- **Overlay bersama.** Ikuti R20.2, R20.5 dan R20.9 untuk label, target sentuh, pengumuman, fokus dan viewport. Gunakan satu overlay interaktif per waktu, latar inert dan scroll lokal. Sesudah navigasi ke detail gunakan perilaku navigasi PDP biasa.

### 15.5 Matriks penerimaan dan integrasi

Kasus di bawah adalah rencana pengujian implementasi. Gunakan fixture (akun, pesanan, email sink, media, database dan jam uji), penyimpanan sementara `FAZCH_DATA_DIR` atau database uji terisolasi, serta browser desktop dan mobile termasuk iOS Safari untuk safe area, passkey dan gesture. Catat versi perangkat, hasil aktual dan cakupan yang tertunda.

Kasus baru dan perubahan ekspektasi untuk model Pemilik Toko berstatus **NOT RUN** pada review dokumen ini. Bukti fixture Batch 1 terdahulu berlaku untuk implementasi lokal pada §15.1.

| ID | Req | Level | Kasus dan hasil yang harus terlihat |
|---|---|---|---|
| T23.1 | R23.1 | E2E/API | Header desktop/mobile, katalog dengan filter, PDP dengan anchor, checkout berisi beberapa varian dan draf, serta kunjungan tanpa tujuan. Form sama; target pulih, fallback ke Akun Saya, varian gabung pakai maksimum satu baris per ID, draf tetap terisi, tarif/stok usang minta validasi. Tujuan eksternal dan admin ditolak untuk pelanggan. Guest checkout masih dapat selesai di sandbox. |
| T23.2 | R23.2 | API/E2E | Gunakan Masuk yang sama untuk pelanggan dan Pemilik Toko. Buka `/admin` langsung dan minta data sebagai tamu, pelanggan, pemilik dengan email belum sah saat setup, peserta persiapan, pemilik dalam tantangan, pemilik dengan faktor selesai, dan pemilik lama setelah transfer. Hanya pemilik aktif dengan sesi admin terverifikasi menerima permukaan/data admin. Passkey didahulukan, TOTP terdaftar bekerja, dan faktor salah/kedaluwarsa atau tantangan terpakai ditolak. Uji guard Express, routing Vercel dan akses data langsung sesuai adapter. |
| T23.3 | R23.3 | API/E2E | Email terdaftar vs tidak terdaftar memberi status/copy sama. Coba tautan valid sebelum 30 menit, tepat 30 menit, invalid, dan tebus paralel; tepat satu perubahan boleh berhasil. Respons sukses mengarahkan ke Masuk, sesi lama dan tautan lain berhenti, admin tetap menghadapi faktor. |
| T23.4 | R23.4 | API/E2E | Checkbox default kosong, mode sesi/persisten sesuai pilihan, uji tepat pada setiap batas idle dan absolut, reload/restart serta beberapa perangkat. Logout hanya perangkat aktif, ubah/reset sandi mencabut semua. Aksi sensitif meminta bukti baru setelah 5 menit. Admin tidak mendapat sesi persisten. Keluar atau kedaluwarsa mengakhiri sesi dan identitas pemilik tetap sama. Coba ganti email atau hapus akun melalui profil, lalu pastikan penetapan pemilik tetap utuh. |
| T23.5 | R23.5 | API/E2E | Pendaftaran pelanggan tersedia sebelum dan sesudah setup. Verifikasi email valid sebelum 24 jam, ditolak pada 24 jam dan replay, serta kirim ulang membatalkan tautan lama. Daftar dengan payload role owner/admin atau email pemilik yang dikonfigurasi. Jika pendaftaran berhasil, akses berhenti pada pelanggan walau email berhasil diverifikasi. Coba buka Dashboard dan API serta ubah role melalui profil atau endpoint legacy. Checkout tamu tetap tersedia. |
| T23.6 | R23.6 | Integrasi/review | Dalam fixture, inventarisasi admin legacy dan uji mapping dengan satu atau beberapa admin lama, termasuk `admin-root` dan bootstrap. Coba pemetaan ambigu atau akun tanpa email/faktor yang tervalidasi. Cutover simulasi hanya dapat selesai dengan satu akun siap, audit tercatat dan akses dari token, sesi, bootstrap, role legacy dan akses langsung lama tertutup. Bandingkan data toko dan pelanggan sebelum/sesudah dan uji jalur pemulihan T23.13. |
| T23.7 | R23.7 | E2E desktop/mobile | Selesaikan Masuk dan faktor, buka Pesanan melalui deep link `/admin?tab=orders`, lalu pilih **Lihat toko**. Tab yang sama membuka Beranda. Aktifkan **Kembali ke Dashboard** dari header desktop dengan keyboard dan dari menu mobile dengan tap. Tujuan kembali Pesanan dalam satu aktivasi tanpa prompt. Ulangi dengan tujuan kosong, tab dihapus dan tab tak diizinkan. Ketiganya membuka Ringkasan. |
| T23.8 | R23.8 | API/E2E desktop/mobile | Dengan jam uji, biarkan sesi habis di toko dan ulangi saat klik sedang diproses. Toko tetap dapat dipakai dan kontrol hilang. Percobaan kembali melalui klik, riwayat atau deep link `/admin?tab=orders` menampilkan copy kedaluwarsa dan menahan akses sampai kata sandi serta faktor sah. Tujuan valid pulih untuk admin yang sama. State pemulihan kosong/kedaluwarsa atau tujuan yang dihapus, tidak diizinkan, atau eksternal membuka Ringkasan setelah login admin berhasil. |
| T23.9 | R23.9 | API/E2E desktop/mobile | Bandingkan header desktop dan menu mobile untuk tamu, pelanggan, sesi menunggu faktor, pemilik logout, dan pemilik lama yang masih melihat toko ketika transfer selesai. Setelah reevaluasi status, kontrol hilang dan akses langsung, riwayat dan API tetap ditolak. Klik kontrol lama sebelum reevaluasi untuk membuktikan penolakan server. Verifikasi bahwa navigasi/pemeriksaan status toko tidak memperpanjang batas idle atau absolut. |
| T23.10 | R23.10 | Integrasi/E2E | Pasang template yang sama pada dua domain dan store terpisah dengan nama toko, email pemilik dan katalog berbeda. Selesaikan setup di keduanya. Uji kredensial, cookie sesi, tautan setup/recovery dan faktor dari A pada B dan sebaliknya. Keduanya menolak artefak dari toko lain. Pembaruan konfigurasi, katalog, pelanggan, audit, dan kepemilikan di A hanya terlihat di A. |
| T23.11 | R23.11 | Integrasi/API/E2E | Pada pemasangan baru, pastikan operator berwenang dapat mengatur nama toko dan email, sedangkan operator tanpa otorisasi ditolak. Sebelum aktivasi, uji akses Dashboard, klaim lewat email lain, tautan kedaluwarsa/replay dan setup tanpa faktor. Untuk email sah, verifikasi dan daftarkan faktor lalu masuk melalui T23.2. Uji dua penyelesaian paralel, percobaan setup ulang dengan email sama/berbeda dan tautan lama setelah aktivasi, termasuk setelah restart. Tepat satu aktivasi berhasil dan konfigurasi pemilik tetap terikat pada akun itu. |
| T23.12 | R23.12 | Integrasi/API/E2E | Pemilik A mengonfirmasi serah terima ke B. Uji penolakan tanpa bukti baru, email tujuan keliru, faktor belum siap, grant kedaluwarsa/batal, replay, kegagalan transaksi dan dua penyelesaian bersamaan. Selama persiapan A tetap aktif dan B ditolak Dashboard/API. Cek satu pemilik pada commit, pencabutan sesi A pada semua perangkat termasuk tujuan kembali dan tantangan tertunda, serta satu audit pengalihan. B berhasil lewat Masuk baru dan faktor. Ulangi T23.7–T23.9 untuk B dan pastikan akses A tetap ditolak. |
| T23.13 | R23.13 | Integrasi/API/review | Uji login dengan faktor cadangan terdaftar dan kehilangan semua faktor. Untuk kasus kehilangan semua faktor, reset email saja, klaim ulang dan otorisasi belum lengkap ditolak. Setelah prosedur sah, coba faktor/sesi lama dan grant enrollment yang dipakai ulang. Semuanya ditolak. Pemilik yang sama mendaftarkan faktor baru dan masuk lagi. Audit dan pemberitahuan terbit, tanpa pengalihan kepemilikan. |
| T24.1 | R24.1 | API/E2E | Bandingkan nama terlihat dan nama hasil simpan untuk akun dan dua ulasan tamu. Hanya pesanan lunas milik akun dengan produk cocok memperoleh badge; WA sama tanpa bukti, produk salah, pesanan belum lunas, dan badge lama tanpa bukti tetap tanpa badge. |
| T24.2 | R24.2 | API/E2E/a11y | Radio bintang kosong ditolak, 1 dan 5 dapat dipilih dengan keyboard. Kirim bintang saja, topik/teks/foto opsional, batas ukuran/jumlah dan error unggah. Foto tamu pending/rejected tidak termuat di URL/daftar/bootstrap/galeri; approved tampil, penarikan menghapus visibilitas. |
| T24.3 | R24.3 | Unit/E2E | Uji setiap topik, nilai bintang serta foto publik vs pending, OR dalam kategori dan AND lintas kategori. Jumlah hasil cocok sebelum paginasi, status 0 dan reset benar, ringkasan produk tetap sama. |
| T24.4 | R24.4 | Unit/API/E2E | Keempat urutan, fallback terbaru tanpa suara, pemecah seri deterministik. Ulang/permintaan paralel dari pemilih yang sama hanya menghasilkan satu suara. Uji batal, dua pemilih berbeda dan deduplikasi tamu saat login. |
| T24.5 | R24.5 | Unit/API | Uji 0%, 29%, 30%, 39%, 40%, 54%, 55%, 69%, 70%, 89%, 90%, 100%. Uji 179/200 = 89,5% → 90% dan 178/200 → 89%. Bandingkan skor contoh 4,4 dan label di layar. Produk kosong hanya menampilkan empty state; ulasan lama publik sah ikut, nonpublik dan bintang invalid dikeluarkan. |
| T25.1 | R25.1 | E2E/a11y | Toggle kartu, PDP dan wishlist tersinkron, reload tamu dan sinkron akun. Hati merah solid hanya saat tersimpan, hapus melepas item dan memulihkan fokus. Uji gagal sinkron, dua aktivasi berurutan, motion ≤ 200 ms dan perubahan langsung saat reduced motion. |
| T26.1 | R26.1 | E2E/a11y | Kartu Home, katalog dan wishlist via mouse, keyboard, sentuh di 320/375/390/768/769/1280 px. Panel tepat breakpoint dan aman terhadap safe area. Foto, harga, varian, stok dan kedua aksi terlihat. Nama/gambar dan Lihat detail lengkap mencapai PDP, termasuk saat habis. |
| T26.2 | R26.2 | API/E2E | Satu/multi-varian, pilihan kosong, habis, stok berkurang setelah dibuka, sukses dan klik ganda saat pending. Validasi tampil inline dan diumumkan; penambahan sah persis satu tanpa navigasi checkout, tidak ada toast sukses jika jumlah keranjang tidak berubah. |
| T26.3 | R26.3 | E2E/a11y | Buka dari katalog terfilter pada halaman lanjut dan posisi gulir nonnol. Tutup via tombol/Escape dan cek filter, urutan, halaman, posisi gulir dan fokus. Uji fokus terkurung, pemicu hilang, dan tidak ada panel bertumpuk. |
| T27.1 | R27.1 | E2E/a11y | Arkan dan Peci Sulaiman, warna/foto bersama, asset gagal, satu dan banyak foto. Foto aktif saat buka cocok, thumbnail/panah/sentuh/keyboard dapat dipakai. Uji swipe di 1×, pinch dan pan saat zoom, reset/tutup, indeks posisi, fokus kembali dan regresi bar transaksi mobile §13.1. |
| T-INT | R23.1, R23.2, R23.7–R23.9, R24.1, R24.2, R25.1, R26.2, R27.1 | E2E lintas batch | Katalog terfilter → Lihat cepat → tambah varian → checkout → Masuk → keranjang dan draf pulih → beli sandbox → ulasan produk cocok mendapat badge. Pisah sesi untuk moderasi foto di Admin, cek publik setelah approve, serta uji kembali galeri, wishlist dan navigasi fokus. Dari sesi admin, buka toko dan kembali ke Dashboard. Ulangi setelah kedaluwarsa dan setelah serah terima untuk membuktikan alur Masuk ulang dan penolakan bagi pemilik lama. |

---

## 16. Desain Audit Fazch-New UI (Item 41 — R28)

### 16.1 PDP Ulasan: Klasifikasi Topik Lokal, Kontrak Request & Tata Letak (R28.1)

- **Formulir & kontrak request (`ProductReviews.tsx`, `schemas.ts`, `reviews.ts`):**
  - Hapus `<fieldset>Topik (opsional)</fieldset>` dari `ReviewForm`. Client hanya mengirim `{ preview, rating, body, photos }`.
  - `reviewCreateSchema` tetap memakai `.strict()` untuk menolak field terlarang (`authorName`, `verified`, `status`, `helpful`). Field `topics` opsional (`z.unknown().optional()`) boleh diterima hanya untuk **diabaikan** sepenuhnya agar klien lama tidak gagal sekaligus memastikan klien tidak pernah dapat menyuntikkan topik manual.
  - Server selalu menetapkan `topics = classifyReviewTopics(body)` dari teks yang sudah disanitasi.
- **Klasifikasi topik lokal Bahasa Indonesia (`classifyReviewTopics` di `src/utils/reviews.ts`):**
  - Fungsi murni deterministik berbasis pencocokan frasa/kata Bahasa Indonesia ternormalisasi (tanpa panggilan AI/jaringan eksternal) terhadap tepat 5 topik kanonik `REVIEW_TOPICS`:
    1. `Kualitas barang` — bahan/kain (katun, linen, toyobo, madinah, adem, sejuk, gerah, panas, tipis, tebal, menerawang), jahitan/kancing/kerah, kenyamanan pakai, luntur/susut/cacat.
    2. `Pelayanan penjual` — penjual/admin/CS, respons/balasan/chat (ramah, cepat tanggap, slow respon, cuek), proses tukar ukuran/retur/amanah.
    3. `Kemasan barang` — kemasan/packaging/packing, dus/kardus/box/plastik/bubble wrap/segel, penyok/sobek pada bungkus, hangtag/label.
    4. `Sesuai deskripsi` — kesesuaian dengan foto/deskripsi/iklannya/ekspektasi/pesanan (real pict, beda warna, salah ukuran/kirim, ukuran pas/kebesaran/kekecilan, panduan ukuran).
    5. `Pengiriman` — kurir/ekspedisi (JNE/JNT/SiCepat/AnterAja/GoSend/dll.), ongkir/resi, kecepatan/keterlambatan sampai (`kurir cepat`, `sampai cepat`, `paket telat`, `lama sampai`).
  - Pembahasan bernada negatif tetap memetakan ke topik terkait (mis. `"kurir lambat paket telat"` → `['Pengiriman']`, `"bahan panas dan menerawang"` → `['Kualitas barang']`).
  - Teks kosong atau ungkapan umum yang tidak merujuk topik spesifik (mis. `"Mantap"`, `"Oke"`, `"Ulasan sintetis"`) mengembalikan `[]` dan tetap tampil di filter **Semua ulasan**.
  - **Kompatibilitas data lama (`reviewData.ts`):** Ulasan lama yang sudah termigrasi mempertahankan `topics` kanoniknya yang sudah tersimpan; data legacy tak dikenal tetap aman difilter terhadap `REVIEW_TOPICS`.
- **Tata letak Tokopedia-style dengan token FAZCH:**
  - **Atas:** Header `Ulasan Pembeli` + CTA `Tulis ulasan` (dan formulir lipat di bawahnya) + panel ringkasan (rating 1 desimal, bintang, jumlah, persentase 4–5 bintang, kategori kepuasan, serta distribusi 5 batang bintang).
  - **Bawah — Desktop (`≥ 1024 px`):** Grid 12 kolom dengan sidebar filter terpisah di kiri (`lg:col-span-4`, sticky, latar `#FAFAFA`, border `#E1E1E1`: `Media`, `Filter bintang`, `Filter topik`, `Reset filter`) dan daftar ulasan di kanan (`lg:col-span-8`: galeri **Foto pembeli**, bar jumlah hasil + `Urutkan`, daftar ulasan, paginasi).
  - **Bawah — Mobile (`< 1024 px`):** Galeri **Foto pembeli** + bar kontrol ringkas berisi **satu tombol pemicu `Filter`** (dengan badge jumlah filter aktif, `min-h-11`, membuka `StoreDialog` `mode="sheet"` untuk Media, Bintang, Topik, dan Reset filter) + dropdown `Urutkan` + jumlah hasil, sehingga daftar ulasan tetap lega.

### 16.2 Wishlist Tamu → Masuk & Catatan Privasi (R28.2)

- **Aksi tamu (`WishlistButton.tsx`, `SignInPage.tsx`, `StoreContext.tsx`, `auth.ts`):**
  - Ikon wishlist tetap dirender untuk tamu dan pelanggan.
  - Bila `!userProfile` saat ikon wishlist ditekan, komponen TIDAK mengubah `wishlist` maupun `localStorage`, melainkan menavigasi ke `/masuk?next=${encodeURIComponent(origin)}&wishlist=${encodeURIComponent(product.id)}` (dengan `origin = pathname + search + hash` divalidasi `storefrontDestination`, termasuk filter katalog dan `#hash` yang didukung pada `/`, `/katalog`, `/produk/:slug`, `/blog/:slug`, `/tentang`).
  - `/masuk` mempertahankan `pendingWishlistId` selama berada di alur autentikasi (`/masuk`, `/verifikasi-email`, `/atur-ulang-sandi`). Bila pengguna menavigasi ke rute storefront di luar alur autentikasi atau mengklik **Lanjut sebagai tamu**, `pendingWishlistId` langsung dihapus sehingga pembatalan tidak pernah menyimpan item.
  - Pada `POST /api/auth/login`, `pendingWishlistProductId` hanya digabungkan secara idempoten (`mergeLocalAndServerWishlist`) bila kredensial valid, email terverifikasi, dan akun adalah pelanggan (`!isAdmin`). Gagal sandi, belum verifikasi email, atau tantangan admin tidak menyimpan wishlist.
  - **Data wishlist lokal lama & logout:** `fazch:v1:wishlist` lama yang sudah ada tetap dibaca aman (`parseVersionedPayload`), digabungkan tanpa duplikasi saat login, dan dibersihkan oleh `clearSavedDeviceData` maupun saat `logoutUser()` agar sesi tamu berikutnya bersih. Halaman `/privasi` (`PrivacyPage`) memperbarui penjelasan bahwa wishlist baru tersimpan di akun setelah Masuk sementara data lokal lama tetap aman digabungkan/dihapus.

### 16.3 Footer & Peta Lokasi Kontak (R28.3)

- **Footer (`Footer.tsx`):** Hapus tautan/badge `Admin` dari baris hak cipta footer; baris hak cipta tetap rapi dengan grid terpusat.
- **Peta Lokasi Kontak (`resolveContactMapEmbed` di `src/utils/format.ts` & `ContactPage` di `InfoPages.tsx`):**
  - Validasi URL peta hanya menerima protokol `https:` dan host Google Maps yang diizinkan (`google.com`, `www.google.com`, `maps.google.com`, `maps.google.co.id`, plus tautan pendek `maps.app.goo.gl`/`goo.gl` khusus untuk `openUrl`). URL berbahaya (`javascript:`, `http:`, host tak dikenal) ditolak.
  - Sumber `embedUrl` diturunkan **hanya** dari `contactMapUrl` valid atau `contactAddress` terkonfigurasi (`https://www.google.com/maps?q=...&output=embed` atau URL `/maps/embed` valid tanpa API key produksi). Jika `contactMapUrl` eksplisit tidak valid atau kedua konfigurasi kosong/offline, `embedUrl = null` (tidak pernah menebak lokasi) dan kartu menampilkan fallback alamat + tautan **Buka Google Maps** (bila `openUrl` aman tersedia) tetap di dalam kartu lokasi.
  - `AdminSettings` & `PATCH /api/admin/settings` memvalidasi `contactMapUrl` agar hanya menerima string kosong atau URL Google Maps HTTPS yang valid.

### 16.4 Admin Katalog: Toggle Daftar / Kartu (R28.4)

- **Komponen `AdminProducts.tsx`, `AdminBundles.tsx`, `AdminCategories.tsx`:**
  - Setiap halaman memiliki segmented toggle **Daftar** / **Kartu** (`min-h-11`, `aria-pressed`) dengan default `list` (`Daftar`) dan state tampilan terpisah dari data/mutasi.
  - Mode `Daftar` mempertahankan baris horizontal dan seluruh aksi existing (termasuk stok cepat varian per produk).
  - Mode `Kartu` memakai grid responsif `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5` bergaya kartu katalog FAZCH (`aspect-[5/7]` untuk Produk, `aspect-[4/3]` untuk Paket Hemat dan Kategori) dengan info penting (badge status, harga/hemat/urutan, stok/terjual) serta tombol aksi existing (`Ubah`, toggle aktif, `Hapus`). Pada Paket Hemat & Kategori, mode Kartu memakai lebar penuh untuk grid 4 kolom dan menampilkan form editor di atas/panel saat **Buat/Tambah** atau **Ubah** aktif sambil tetap menjaga `isDirty` dan filter saat toggle.

### 16.5 Admin Konten: Daftar Ringkas & Editor Bertahap Fokus (R28.5)

- **List-first di `AdminBanners.tsx`, `AdminLookbook.tsx`, `AdminBlog.tsx`:**
  - Saat dibuka, hanya daftar ringkas (thumbnail, judul, badge status, aksi toggle/Ubah/Hapus) yang tampil beserta CTA header (**+ Tambah ...** / **+ Tulis Artikel Baru**). `editorOpen` bernilai `false` secara default; `isDirty` hanya aktif ketika `editorOpen === true`.
  - Editor dibuka hanya melalui **Tambah** atau **Ubah** dan menampilkan indikator progres langkah lokal (*stepper*), tombol **Kembali ke Daftar** / **Batal** ber-guard `confirmDiscard`, tombol **Kembali** (mundur ke tahap sebelumnya tanpa kehilangan isian dan tanpa memicu dialog buang), serta tombol **Lanjut** / **Simpan** utama yang mudah dijangkau (sticky bar di mobile).
  - Setiap tahap hanya merender kontrol yang relevan dengan tahap aktif di dalam wadah fokus terpusat (bukan beberapa panel tahap paralel sekaligus), disertai validasi eksplisit per tahap sebelum maju dan validasi penuh saat simpan:
    - *Hero & Banner (`AdminBanners`):*
      1. **Tahap 1 — Pilih Posisi Tayang:** hanya pemilihan slot form (`formSlot`: `Hero Utama` / `Banner Promo` / `Kartu Kategori`) beserta deskripsi lokasi tayang dan rasio media yang disarankan (`16:9` / `4:3`). Terpisah dari sub-navbar navigasi daftar `activeSlot`.
      2. **Tahap 2 — Unggah & Potong Media:** hanya `AdminMediaUploader` + `ImageCropModal` (`16:9` atau `4:3` untuk `category_tile`, `allowAspectSwitch`, `allowVideo` MP4/WebM). Memvalidasi `imageUrl` sebelum lanjut.
      3. **Tahap 3 — Teks, Pratinjau & Simpan:** pratinjau langsung teks-di-atas-media (`VideoBannerMedia` live overlay), kolom teks (`Judul Utama`, `Subjudul`, `Teks Tombol`, `Halaman Tujuan`, `Tautkan ke Kategori` khusus `category_tile`), serta `AdvancedSettingsAccordion` (`Label Kecil Atas`, `Mulai Tayang`, `Selesai Tayang`, `Urutan Tampil`, `Tampilkan di Toko`), lalu **Simpan Banner** / **Simpan Perubahan**.
    - *Inspirasi Gaya (`AdminLookbook`):*
      1. **Tahap 1 — Unggah Media & Preview:** hanya `AdminMediaUploader` + `ImageCropModal` (`5:7`, `allowAspectSwitch`, `allowVideo`) dan pratinjau kartu gaya (`VideoBannerMedia` `5:7`). Memvalidasi `imageUrl` sebelum lanjut.
      2. **Tahap 2 — Tandai Produk, Rincian & Simpan:** checklist penandaan produk (`productIds`, min. 1), `Judul Gaya`, `Keterangan Gaya`, serta `AdvancedSettingsAccordion` (`Urutan Tampil`, `Tampilkan di Beranda`), lalu **Simpan Inspirasi Gaya** / **Simpan Perubahan**.
    - *Artikel Blog (`AdminBlog`):*
      1. **Tahap 1 — Tulis Judul & Isi:** `Judul Artikel`, `Isi Artikel` dengan bilah alat format (`Subjudul`, `Tebal`, `Miring`, `Daftar Poin`, `Tautan`), serta tombol pratinjau langsung (`SafeMarkdown`) sesuai kebutuhan. Memvalidasi `title` dan `bodyMd` sebelum lanjut.
      2. **Tahap 2 — Sampul, Status & Terbit:** `Status Terbit` (**Draf** / **Terjadwal** / **Terbit**), `Waktu Terbit`, `Topik / Kategori`, `Ringkasan Singkat`, `Foto Sampul Artikel` (`AdminMediaUploader` `16:9` + `ImageCropModal`), pratinjau artikel sesuai kebutuhan, dan `AdvancedSettingsAccordion` (`Tautan Artikel`, `Judul Pencarian Google`, `Deskripsi Pencarian Google`), lalu **Simpan Artikel** / **Simpan Perubahan**.

### 16.6 Shell Admin: Sub-Navbar Kontekstual, Drawer Mobile & Inventaris Audit Navigasi (R28.6)

- **Arsitektur Shell Desktop (`AdminShell.tsx`, `AdminPage.tsx`):**
  - Tata letak desktop (`≥ 1024 px`) memakai container `flex min-h-screen`:
    1. **Navbar Utama (paling kiri):** `<aside>` `sticky top-0 h-screen shrink-0` (`w-[260px]` terbuka / `w-[76px]` diciutkan) dengan tombol *collapse* (`h-11 w-11`) di tepi kanan header tanpa menutupi konten subnav (`pl-6` pada header subnav).
    2. **Sub-Navbar Kontekstual (langsung di kanan Navbar Utama):** `<aside>` `sticky top-0 h-screen shrink-0 w-[220px] xl:w-[244px] border-r border-[#E1E1E1] bg-[#FAFAFA]` — tampil hanya saat `activeView` memiliki subbagian (`settings` atau `banners`), sejajar setinggi navbar utama (`h-screen`), bergulir mandiri bila item panjang, dan otomatis mengikuti perpindahan lebar saat navbar utama diciutkan. Di dalamnya terdapat `<div role="tablist" aria-orientation="vertical">` dengan tombol `min-h-11` (`≥ 44×44 px`), roving `tabIndex`, serta navigasi keyboard `ArrowUp`, `ArrowDown`, `Home`, `End` + manajemen fokus.
    3. **Area Konten (`flex-1 min-w-0`):** topbar sticky (`h-16`) + `<main>`. Grid 2-kolom internal di `AdminSettings` memakai `xl:grid-cols-12` (bukan `lg:grid-cols-12`) agar pada lebar desktop sempit (`1024 px`, saat kedua sidebar terbuka) form tidak terhimpit dan nol overflow horizontal.
- **Drawer Mobile (`< 1024 px`):**
  - Subbagian kontekstual untuk **Hero & Banner** (`Hero Utama`, `Banner Promo`, `Kartu Kategori`) dan **Pengaturan Toko** (`Toko & Ongkir`, `Pengumuman & Bahan`, `Tanya Jawab`, `Akses Pemilik`) ditempatkan bersarang (*indented*) langsung di bawah item induknya pada drawer navigasi utama (`min-h-11`, `aria-current="page"` pada subbagian aktif), sehingga `<select>` subnav mobile di `AdminSettings` maupun bar tab slot di `AdminBanners` dihapus dari area konten.
- **URL / Deep Link & Dirty Guard:**
  - Deep link existing dipertahankan penuh: `/admin?tab=settings#akses-pemilik` langsung membuka **Akses Pemilik** (`users`), dan query `?bagian=<id>` (plus alias `?slot=` pada `banners`) menyimpan subbagian aktif pada URL (`?tab=settings&bagian=editorial`, `?tab=banners&bagian=promo`).
  - Perpindahan antarsubbagian melalui subnav desktop, keyboard, maupun drawer mobile melewati `confirmNavigate` (`useNavigationGuard`) bila form aktif kotor; pembatalan mempertahankan isian dan fokus pada tab aktif, sedangkan konfirmasi buang mereset draft form yang ditinggalkan dan memindahkan fokus ke subbagian tujuan bila dipicu lewat keyboard.
- **Inventaris Audit Navigasi Admin & Alasannya:**

| Bagian Admin (`tab`) | Kontrol yang diaudit | Keputusan | Alasan |
|---|---|---|---|
| `overview` (Ringkasan Toko) | Pill rentang waktu `7 Hari` / `30 Hari` / `90 Hari` | Tetap lokal | Filter rentang metrik dalam satu halaman yang sama, bukan perpindahan subhalaman. |
| `orders` (Pesanan) | Tab status pesanan & input cari | Tetap lokal | Filter status dan pencarian daftar pesanan (`Semua`, `Perlu Diproses`, dll.). |
| `customers` (Pelanggan) | Filter segmen `Semua` / `Pembeli Tamu` / `Akun Terdaftar` & cari | Tetap lokal | Filter segmen tabel pelanggan pada satu halaman. |
| `review-photos` (Foto Ulasan) | Tombol `Perbarui antrean`, `Setujui`, `Tolak`/`Tarik` | Tetap lokal | Aksi moderasi dan refresh antrean pada satu halaman. |
| `products` (Produk) | Filter kategori, status, cari, toggle `Daftar`/`Kartu`, stok cepat | Tetap lokal | Filter data, mode tampilan kartu/daftar, dan aksi katalog lokal. |
| `bundles` (Paket Hemat) | Toggle `Daftar`/`Kartu`, mode diskon `%`/`Rp` di form | Tetap lokal | Pilihan tampilan daftar/kartu dan kontrol input dalam form. |
| `categories` (Kategori) | Toggle `Daftar`/`Kartu`, tombol aksi form | Tetap lokal | Pilihan tampilan daftar/kartu dan kontrol aksi lokal. |
| `banners` (Hero & Banner, di Konten) | **Selector slot `Hero Utama` / `Banner Promo` / `Kartu Kategori`** vs pilihan slot dalam form | **Dipindah ke sub-navbar kontekstual shell (+ drawer mobile); dipisah dari `formSlot` di Tahap 1 editor** | Selector daftar memindahkan antar-subhalaman slot konten yang memiliki judul, daftar, dan CTA tambah masing-masing; memisahkannya dari `formSlot` mencegah perubahan input form memicu perpindahan navigasi dan memungkinkan guard dirty yang bersih. |
| `lookbooks` (Inspirasi Gaya, di Konten) | Stepper editor 2 tahap & tombol aksi | Tetap di sidebar utama (`Konten`) & stepper lokal | Sudah menjadi item langsung di grup `Konten`; langkah editor adalah alur form lokal. |
| `blog` (Artikel Blog, di Konten) | Stepper editor 2 tahap, toolbar format, toggle pratinjau | Tetap di sidebar utama (`Konten`) & stepper lokal | Sudah menjadi item langsung di grup `Konten`; langkah editor dan pratinjau adalah kontrol form lokal. |
| `settings` (Pengaturan Toko) | **4 subbagian `Toko & Ongkir`, `Pengumuman & Bahan`, `Tanya Jawab`, `Akses Pemilik`** | **Dipindah dari kartu kanan / dropdown konten ke sub-navbar kontekstual shell (+ drawer mobile)** | Merupakan perpindahan antar-subhalaman pengaturan yang terpisah; penempatan di sebelah kiri tepat di kanan navbar utama menyatukan seluruh navigasi shell Admin. |

### 16.7 Matriks Penerimaan & Pengujian Item 41 & Koreksi Item 44 (T28.1–T28.6)

| ID | Req | Level | Kriteria terukur yang diverifikasi |
|---|---|---|---|
| T28.1 | R28.1 | Unit/API/E2E desktop+mobile | Form tidak punya checkbox topik; request dengan manual `topics` diabaikan server; frasa Indonesia positif/negatif (`bahan adem`, `kurir cepat`, `kurir lambat`, `packing penyok`, `beda foto`, `admin ramah`) terpetakan ke topik kanonik; teks tidak yakin/kosong menghasilkan `[]` dan muncul di `Semua ulasan`; ulasan lama tetap kompatibel; desktop menampilkan ringkasan di atas + filter kiri terpisah dari daftar kanan; mobile menampilkan 1 tombol `Filter` + sheet tanpa overflow. |
| T28.2 | R28.2 | API/E2E desktop+mobile | Tamu melihat ikon wishlist, klik mengarah ke `/masuk?next=...&wishlist=...` tanpa menyimpan; batal/gagal/unverified tidak menyimpan; login pelanggan menyimpan produk target tepat sekali (idempoten, termasuk jika sudah tersimpan) dan kembali ke URL asal dengan filter/anchor; retry & hati merah akun bekerja; data lokal lama tergabung aman saat login dan terhapus saat clear/logout; copy `/privasi` sesuai. |
| T28.3 | R28.3 | Unit/API/E2E | Footer bebas link `Admin`; jalur `/masuk` & `Kembali ke Dashboard` pemilik tetap bekerja; `/kontak` merender peta di dalam kartu lokasi dan tombol `Buka Google Maps` di dalam kartu; URL non-HTTPS/non-Google-Maps ditolak validasi dan fallback alamat/tautan muncul saat peta tidak tersedia tanpa menebak lokasi atau meminta API key. |
| T28.4 | R28.4 | E2E desktop+mobile | Produk, Paket Hemat, Kategori memiliki toggle `Daftar`/`Kartu` (`>= 44×44 px`); mode Kartu 4 kolom pada desktop `1440×900` dan responsif tanpa overflow di `375×812`; pencarian/filter/state tetap terjaga saat toggle dan tidak memicu mutasi API. |
| T28.5 | R28.5 | E2E desktop+mobile | Hero & Banner, Inspirasi Gaya, Artikel Blog terbuka sebagai daftar ringkas tanpa form terbuka; klik Tambah/Ubah membuka editor fokus bertahap yang hanya menampilkan kontrol tahap aktif (Banner: pilih posisi→media→teks+pratinjau→simpan; Lookbook: media+preview→tag produk+rincian→simpan; Blog: judul/isi+toolbar→sampul/status Draf/Terjadwal/Terbit→simpan); tombol `Lanjut` memvalidasi tahap aktif, `Kembali` mundur tanpa kehilangan isian, `AdvancedSettingsAccordion` & exit `confirmDiscard` bekerja pada jalur Tambah & Ubah, serta zero overflow di mobile (`375×812` & `320×740`) dengan tombol simpan mudah dijangkau. |
| T28.6 | R28.6 | E2E desktop+mobile | Pada desktop (`1440×900` & `1024×768`), `Pengaturan Toko` dan `Hero & Banner` menampilkan sub-navbar kontekstual di shell langsung di kanan navbar utama dan sejajar tinggi penuh (`h-screen`), tidak menempel di kanan halaman atau berupa kartu di dalam konten, mengikuti *collapse* navbar utama dan scroll konten panjang tanpa overflow; tombol pilihan slot di dalam editor Banner terpisah dari navigasi sub-navbar; pada mobile (`375×812`), subbagian berada di drawer utama tanpa dropdown/tab duplikat di konten; seluruh target `≥ 44×44 px`, navigasi keyboard (`ArrowUp`/`ArrowDown`/`Home`/`End`), deep link (`#akses-pemilik`, `&bagian=`), fokus, dan guard belum disimpan (`confirmDiscard`) bekerja. |
### Penerimaan koreksi defensif Item 46

| Skenario | Bukti penerimaan lokal |
|---|---|
| T23.6 persiapan dan cutover | Fixture PostgreSQL membuktikan admin legacy tetap berfungsi saat tidak ada bukti dan selama calon memverifikasi email/faktor. Kontrol persiapan DB hanya membuka jalur undangan, enrollment, dan drain yang diperlukan. Cutover mengunci state dan inventaris, menolak mapping usang, dan mengikat audit, akun/faktor, dan gate dalam satu commit. Profil, ID akun dan relasi pesanan yang dipetakan dipertahankan. |
| T23.1/T23.2 commerce | Kandidat hosted menolak write snapshot, checkout dan pembayaran sebelum mutasi lokal/remote atau panggilan provider. Saat gate aktif, startup, refresh, dan akses snapshot melewati sweep pesanan. Pembacaan menampilkan status, event, dan stok sebagaimana tercatat di penyimpanan, termasuk saat batas pembayaran sudah berlalu. Uji fixture hosted memeriksa hasil baca dan penolakan write. Penerimaan commerce hosted memerlukan persetujuan pemilik atas perluasan scope untuk commit atomik order, item, event pembayaran dan stok lintas instance, termasuk expiry dan pelepasan reservasi. |
| T23.3 delivery | Fixture memaksa insert outbox gagal. Status dan body reset untuk dua kelas alamat tetap identik, token yang gagal tidak dapat dipakai, dan server mencatat kegagalan tanpa payload. |
| T23.10 bootstrap | Dua binding toko menyajikan nama dan katalog masing-masing lewat API storefront. Email, ID pemasangan dan state auth tidak diproyeksikan. |
| T23.11–T23.13 email dan rollback | Penerbit undangan hosted mengembalikan queued. Worker menyimpan kode gagal terminal yang tidak mengandung alamat atau token dan membuang payload gagal. Prosedur rollback menutup ingress dan worker, menunggu request/pengiriman yang telah berjalan, memeriksa sesi/faktor dan membuka kembali hanya jalur hosted. |

### Item 57
Header mengikuti izin admin-navigation dan memakai logout sesi server. Formulir reset dan ingat perangkat menunggu konfirmasi dukungan dari auth/session. Rute permintaan mempertahankan tujuan Masuk. Galeri PhotoGallery tetap mengikuti R27.1. Rilis legacy tidak mengaktifkan mode pemilik.

## Item 62
Menggantikan Item 58/59. Gambar ulang foto aktif object-cover object-top pada kanvas bundar 2x di dalam tombol PDP. Batasi posisi lingkaran dan pertahankan titik di bawah mouse, tanpa transisi atau tangkapan klik. Gunakan PhotoGallery untuk lightbox.

Pada backend lokal terisolasi, simpan tantangan pelanggan setelah pemeriksaan sandi, verifikasi email dan role server. Ikat tujuan dan pilihan persistensi, batasi kirim serta percobaan, ganti kode saat kirim ulang tanpa memperpanjang batas absolut. Konsumsi sebelum menerbitkan cookie dan menggabungkan cart. Sesi onboarding tidak mempunyai bukti login baru. Sink hanya lokal. Hosted tetap pada kontrak lama sampai integrasi Supabase, isolasi bearer, transaksi dan cutover disetujui.

OTP lokal berlaku lima menit, dengan batas sepuluh menit sejak sandi, lima percobaan per tantangan termasuk kirim ulang dan lima kiriman per pengguna per sepuluh menit. Tantangan hanya di memori satu proses. Kiriman masuk ke inbox sintetis yang sama dengan tautan. Penggantian sandi dari akun memerlukan bukti OTP berusia kurang dari lima menit dan sandi saat ini. Reset tetap memakai jalur terpisah.

Server lokal mengirim customerOtp untuk tamu dan pelanggan. Setelah keluar, formulir tetap mengikuti kemampuan server. Saat tautan yang sama dibuka ulang sebelum kedaluwarsa, hanya sesi onboarding yang menyimpan hash tautan tersebut dapat kembali ke Akun Saya tanpa penerbitan sesi baru. Sesi akun lain harus keluar dahulu dan membuka ulang tautan dari inbox. Konflik tidak mengonsumsi tautan.

Inbox, memori tantangan, dan berkas sesi lokal tidak berada dalam satu transaksi. Jika penulisan inbox gagal setelah rotasi atau penyimpanan sesi gagal setelah verifikasi, kode sebelumnya tetap batal. Pengguna kembali ke Masuk dan memulai ulang dengan sandi. Kegagalan tidak menerbitkan cookie atau mengembalikan kuota kirim.

### Dependensi hosted Item 62 (HOLD)

- [Konfirmasi email Supabase](https://supabase.com/docs/guides/auth/passwords) dan [template TokenHash](https://supabase.com/docs/guides/auth/auth-email-templates) membutuhkan konfigurasi provider serta callback server yang mengikat identitas, tujuan dan pemasangan. Verifikasi harus menghasilkan sesi aplikasi onboarding saja. Batasi pengalihan dan cegah paparan token dalam log.
- [OTP tanpa sandi](https://supabase.com/docs/reference/javascript/auth-signinwithotp) adalah jalur masuk tersendiri. [MFA Supabase](https://supabase.com/docs/guides/auth/auth-mfa) mendokumentasikan autentikator dan telepon. [Sesi Supabase](https://supabase.com/docs/guides/auth/sessions) membawa akses JWT dan refresh token. Jangan aktifkan sampai terbukti jalur langsung provider tidak menerbitkan sesi akun sebelum OTP. Wajib isolasi kredensial aplikasi dari login publik provider serta kebijakan akses tabel, RPC dan Storage yang menolak bearer langsung. Tinjau juga jalur reset dan refresh.
- Rancang skema terpisah untuk pemetaan identitas per instalasi, status onboarding, bukti sesi, tantangan berumur pendek dengan verifier terlindungi, batas percobaan dan pengiriman lintas instance, konsumsi atomik, pencabutan, serta outbox terenkripsi. Uji konkurensi dan pengiriman ulang secara lokal dengan beberapa instance, PostgreSQL lokal, serta email sintetis. Pertahankan PREPARING/ACTIVE dan jalur legacy hingga acceptance, termasuk prasyarat transaksi commerce.

### Item 63 — Verifikasi lokal dan rilis Fazch-New

1. Jalankan acceptance dari checkout repository Fazch-New dengan Supabase/PostgreSQL lokal, data sintetis, kotak masuk uji dan layanan pembayaran simulasi. Uji callback dengan konfigurasi lokal yang terpisah dari konfigurasi produksi. Buktikan kaitan bukti pembuatan identitas dengan intent, replay, pemisahan JWT provider, konsumsi OTP dan pembuatan sesi atomik, kirim ulang, reset, serta regresi Owner dan checkout.
2. Setelah review, rilis commit dari `Pradeadg/Fazch-New@main` langsung melalui integrasi Git Vercel ke proyek `pradea/fazchnew`. Pastikan metadata deployment target `production` berstatus `READY`, SHA cocok dengan GitHub, dan domain `fazchnew.vercel.app` mengarah ke deployment tersebut. Proyek dan domain Auth Staging tidak termasuk jalur rilis.
3. Sebelum aktivasi, verifikasi binding backend terhadap ref Supabase produksi `bnyxvlgcvnxyvigmhobz`, role, skema, transaksi auth/commerce, dan pemulihan. Rencanakan origin callback `https://fazchnew.vercel.app` dengan allowlist path yang tepat setelah route disepakati. Tinjau status SMTP/Send Email Hook dan dampaknya pada reset. Pertahankan guard serta alur legacy yang berlaku selama prasyarat masih terbuka. Perubahan konfigurasi, migrasi, pengiriman email uji produksi dan aktivasi membutuhkan persetujuan sesuai scope masing-masing.
