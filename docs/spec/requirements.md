# FAZCH — requirements.md

> Spec-driven development (format Kiro): `requirements.md` → `design.md` → `tasks.md`.
> Produk: toko online busana muslim pria & anak (D2C), desktop-first + responsif, visual monokrom editorial.

## 0. Konteks & Sumber Kebenaran

| Hal | Sumber yang dipakai |
|---|---|
| Alur, prinsip UX, edge case | 5 dokumen design thinking (empathy → test) |
| Visual (warna, tipografi, spacing, radius) | `FAZCH – Design token inventory` + frame desain (arahan visual saja) |
| Admin UX & layout shell | Referensi struktur FLUX Dashboard (hanya shell, command palette, analitik & commerce widgets; **monokrom ketat**, tanpa aksen biru/gradien SaaS) |
| Brand & produk | Busana muslim pria & anak (BUKAN streetwear seperti di dokumen) |
| Stack target produksi | Next.js (App Router) / React 19, Tailwind CSS, Supabase (Postgres, Auth, Storage, Realtime), Midtrans, deploy Vercel |
| Stack prototipe repo saat ini | React 19 + Vite 8 + Tailwind CSS v4 + Express (`server.ts`) + JSON store (`data/fazch-store.json`), dengan kontrak API & skema yang sejajar menuju Supabase |

**Catatan integritas data.** Angka di dokumen design thinking (84,8% cart abandonment, SUS 83,5, TCR 100%, dst.) berasal dari riset AI dan simulasi, **bukan** pengujian pengguna nyata. Di spec ini semuanya diperlakukan sebagai **hipotesis desain**. Baseline nyata baru diukur setelah launch (lihat R21).

**Konvensi.** Acceptance criteria memakai notasi EARS: `WHEN <kondisi> THEN sistem SHALL <perilaku>`. Prioritas: **[MUST]** MVP, **[SHOULD]** rilis berikutnya, **[COULD]** jika sempat.

---

## R1 — Navigasi, Announcement Bar & Hero Home [MUST]
**User story:** Sebagai pengunjung, saya ingin langsung paham FAZCH menjual apa, melihat promo/ongkir gratis aktif, dan bisa menuju koleksi dengan cepat.

1. WHEN halaman Home dimuat THEN sistem SHALL menampilkan Announcement Bar tipis (`#1F1F1F`) di atas header yang membaca teks pengumuman dinamis dari `site_settings` (`announcement_text`) atau otomatis dari ambang free ongkir aktif (`D1`), diikuti skip link aksesibel ke `#main-content` dan header (logo, Beranda, Mega Menu *Belanja* yang juga aktif di `/produk/:slug`, Tentang Kami, Kontak Kami, Blog, search, ikon **Lacak Pesanan** icon-only di desktop `> 768px` tanpa label teks terlihat `>= 44×44 px` dengan `aria-label="Lacak Pesanan"` & `title="Lacak Pesanan"`, akun, dan cart dengan badge jumlah) serta hero editorial dengan headline, subheadline, gambar/video dominan, kontrol Pause/Play carousel (`≥ 44×44 px`), dan CTA `<Link>` utama saja (tanpa tombol "Lacak Pesanan" di dalam hero, serta scrim minimal `≤ 15%` atau scrim sudut teks halus agar fotografi busana tetap tajam).
2. WHEN pengunjung membuka dropdown *Belanja* THEN sistem SHALL menampilkan dropdown bersih yang berisi: **Muslim Pria** (`/katalog?kategori=muslim-pria`), **Muslim Anak** (`/katalog?kategori=muslim-anak`), **Moment** (pada desktop `> 768px`, hover atau klik `Moment` dengan ikon `ChevronRight` membuka submenu 4 momen pemakaian secara **flyout ke sisi kanan** sejajar panel *Belanja* dengan fade + geser horizontal `150 ms`, bukan mengembang ke bawah; mendukung fokus keyboard & `Escape`), dan **Lihat semua** (`/katalog`), tanpa kolom *Kurasi* maupun kartu *Sorotan Pilihan*.
3. WHEN pengunjung menekan CTA hero THEN sistem SHALL membawa ke URL tujuan hero (default halaman katalog semua produk).
4. WHILE viewport ≤ 768px THEN sistem SHALL menampilkan logo `FAZCH` di kiri serta tombol **Search** dan tombol **hamburger** di sisi **kanan** header mobile (area sentuh `≥ 44×44 px`, dengan dot/badge jumlah keranjang bila `cartCount > 0`), merender drawer hamburger khusus mobile (`≤ 768px`) dan Search Overlay **di luar** `<header className="... backdrop-blur">` (sebagai sibling atau portal ke `document.body`) dengan `h-dvh max-h-dvh overscroll-contain` agar `backdrop-filter` tidak menjebak `fixed inset-0`, serta merender isi drawer yang bersih, lapang, dan cerminan langsung navbar desktop (`Beranda`, `Belanja` → `Muslim Pria`, `Muslim Anak`, `Moment` nested disclosure, `Lihat semua`, `Tentang Kami`, `Kontak Kami`, `Blog`) beserta baris aksi bersih untuk `Keranjang (N)`, `Lacak Pesanan` (`/lacak`), dan `Akun / Masuk`, yang dapat ditutup bersih dengan tombol `Escape` atau klik backdrop.
5. WHEN data slot hero (`banners` dengan `slot = 'hero'`) tersedia dan aktif THEN Home SHALL merender slide hero dari database secara dinamis (termasuk dukungan multi-slide, tombol Pause/Play, & pause saat hover/focus) tanpa memerlukan perubahan kode.
6. WHEN banner hero memiliki `videoUrl` opsional (MP4/WebM) THEN sistem SHALL merender video latar `<video>` bisu (`muted`, `loop`, `playsInline`, `preload="metadata"`) dengan `imageUrl` sebagai poster/fallback wajib (`R20.4` LCP), menghormati `prefers-reduced-motion` (tidak autoplay saat reduced motion aktif), menyediakan tombol Play/Pause aksesibel (`≥ 44×44 px`, `aria-label`), dan fallback bersih ke `SafeImage` bila gagal muat.
7. WHEN tombol Search ditekan THEN sistem SHALL membuka Search Overlay (`role="dialog"`, `aria-modal="true"`, `useFocusTrap`, `overscroll-contain`) dengan backdrop gelap penuh viewport (`bg-black/50 backdrop-blur-[2px]`), input bebas outline hitam (`focus-visible:outline-none appearance-none`), saran produk aktif (`p.isActive`) saat mengetik ≥ 2 karakter, reset query saat tutup/buka ulang, dan grid 4 kartu produk unggulan aktif (`grid-cols-2 sm:grid-cols-4`) saat query kosong.

## R2 — Kartu Kategori Pria / Anak (di bawah hero) [MUST]
**User story:** Sebagai pengunjung, saya ingin memilih koleksi pria atau anak dengan satu klik.

1. WHEN Home dimuat THEN sistem SHALL menampilkan dua kartu gambar besar: "Busana Muslim Pria" dan "Busana Muslim Anak" tepat di bawah hero.
2. Label kategori dan CTA kecil ("Lihat Koleksi →") SHALL selalu terlihat (bukan hover-only) dengan kontras ≥ 4,5:1 di atas scrim bawah sehingga wajah model tetap bersih.
3. WHEN kursor berada di atas kartu (perangkat hover) THEN sistem SHALL menampilkan efek tambahan halus (zoom gambar ≤ 5%, panah bergeser, durasi ≤ 200 ms) tanpa menyembunyikan label.
4. WHEN kartu ditekan THEN sistem SHALL membuka katalog dengan filter kategori terpilih.
5. WHERE perangkat tidak mendukung hover THEN sistem SHALL berperilaku identik (label tetap tampil).
6. WHERE kategori "Couple Ayah & Anak" diaktifkan di admin THEN sistem SHALL menampilkan kartu ketiga. [COULD]
7. WHEN admin memperbarui gambar, `videoUrl` opsional, atau metadata pada `categories` atau `banners` dengan `slot = 'category_tile'` THEN sistem SHALL memperbarui media kartu kategori di Home (mendukung showcase video `muted`/`loop`/`playsInline` dengan poster `imageUrl` dan kontrol Play/Pause aksesibel `≥ 44×44 px`) tanpa perubahan kode.

## R3 — Product Card: Tampilan Bersih, Cart, Quick Checkout, Wishlist [MUST]
**User story:** Sebagai pembeli, saya ingin melihat kartu produk yang bersih serta menyimpan atau membeli produk dengan cepat, lalu memilih warna dan ukuran di PDP atau pemilih varian.

1. Setiap product card SHALL menampilkan gambar studio berasio seragam (`aspect-[5/7]`), label koleksi, nama, harga (format `Rp 125.000`), ikon keranjang, dan ikon hati (wishlist), tanpa dot swatch warna di kartu (`ProductCard` tetap bersih; pemilihan warna dilakukan di PDP atau `VariantPickerModal`).
2. WHEN ikon keranjang atau tombol Checkout ditekan pada `ProductCard` dengan banyak varian THEN `VariantPickerModal` SHALL membuka pemilih warna + ukuran beserta akses ke **Panduan Ukuran**.
3. WHEN kursor berada di atas card (perangkat hover) THEN sistem SHALL menampilkan tombol popup hitam "Checkout".
4. WHERE perangkat touch THEN tombol aksi SHALL selalu terlihat dalam bentuk ikon (tanpa hover).
5. WHEN ikon hati ditekan THEN sistem SHALL menambah/menghapus produk dari wishlist, mengubah ikon (outline ↔ terisi), dan menampilkan toast singkat tanpa reload halaman.
6. Halaman Wishlist (`WishlistPage`) SHALL memakai komponen `ProductCard` yang sama secara konsisten.
7. WHEN stok semua varian = 0 THEN card SHALL menampilkan label "Habis" dan menonaktifkan tombol beli.
8. Area sentuh setiap ikon SHALL ≥ 44×44 px.

## R4 — In-Page Promotional Banner & Slot Manager [MUST]
**User story:** Sebagai pemilik toko, saya ingin menampilkan promo dan mengelola visual hero serta tile kategori di Home tanpa mengubah kode.

1. WHEN terdapat banner aktif pada `slot = 'promo'` THEN Home SHALL menampilkan banner promosi (gambar/poster wajib + `videoUrl` opsional, judul, subjudul, CTA) dengan komposisi editorial asimetris (`#1F1F1F`) dan dukungan kartu kampanye editorial 2-kolom (*2-up campaign banner cards*) yang memiliki efek zoom/indikator putar halus (`≤ 200 ms`).
2. Banner SHALL dikelola dari admin dengan dukungan `slot` (`hero` | `promo` | `category_tile`), `imageUrl` (poster/fallback wajib), `videoUrl` opsional (`.mp4`/`.webm`), teks/headline/subheadline, CTA label & URL tujuan, metadata opsional, tanggal mulai/selesai, urutan, dan status aktif.
3. WHEN tanggal sekarang di luar rentang jadwal (`starts_at`..`ends_at`) THEN sistem SHALL menyembunyikan banner promo secara otomatis.
4. WHEN tidak ada banner promo aktif THEN seksi promo SHALL tidak dirender (tanpa ruang kosong).
5. WHEN lebih dari satu banner aktif pada slot yang sama THEN sistem SHALL menampilkan carousel atau komposisi multi-banner editorial dengan kontrol manual, pause saat hover/focus, serta menghormati `prefers-reduced-motion` (termasuk tombol Play/Pause `≥ 44×44 px` bila menggunakan video).
6. WHEN banner ditekan THEN sistem SHALL mencatat event `promo_banner_click`.

## R5 — Recommendation, Value & Material Split, Occasion Tabs, Bundle & Lookbook [MUST/SHOULD]
**User story:** Sebagai pengunjung, saya ingin memahami kualitas bahan FAZCH, menyaring koleksi sesuai momen pemakaian, merakit paket hemat Ayah & Anak, dan berbelanja langsung dari inspirasi lookbook.

1. WHEN Home dimuat THEN Blok 4 SHALL menampilkan **Banner Visual Promo/Video Kampanye FAZCH** (`VideoBannerMedia` / slot `banners` promo dinamis) dalam bingkai berasio **`aspect-video` (`16:9`)** agar video `1920×1080` tampil utuh tanpa terpotong/gepeng dan **100% bersih** tanpa teks/headline/deskripsi/CTA overlay maupun di bawah bingkai video (penonton fokus penuh menonton video), sedangkan blok **Value & Material Craftsmanship** (`site_settings.materialHighlight`) berada di halaman **Tentang Kami** (`/tentang`) di antara seksi alasan dan FAQ. [MUST]
2. WHEN Home dimuat THEN sistem SHALL menampilkan blok **Koleksi per Momen** dengan tab filter (`Harian`, `Shalat & Kajian`, `Formal / Hari Raya`, `Ayah & Anak`) berindikator geser halus (`layoutId`) yang dapat digulir horizontal di mobile (`overflow-x-auto snap-x flex-nowrap`) berdasarkan tag `Product.occasions` tanpa full page reload, serta dilengkapi tombol CTA pill taktil kontras tinggi (`min-h-[44px]`, bukan sekadar tautan teks biasa). [MUST]
3. WHEN Home dimuat THEN sistem SHALL menampilkan blok **Bundle Ayah & Anak / Paket Hemat** bergaya editorial Athora (judul terpusat ringkas, tab selector yang dapat digulir horizontal di mobile `overflow-x-auto snap-x flex-nowrap`, + banner editorial lebar penuh dengan ringkasan harga hemat) yang membuka modal/drawer konfigurasi cepat untuk memilih warna & ukuran tiap item (dilengkapi **Panduan Ukuran**) dan menambahkan seluruh item paket ke keranjang dalam 1 klik dengan perhitungan ulang diskon di server (`R19.6`). [MUST]
4. WHEN Home dimuat THEN sistem SHALL menampilkan blok **Inspirasi Gaya** berisi 3–4 entri editorial terkurasi (mendukung `imageUrl` poster wajib + `videoUrl` MP4/WebM opsional dengan autoplay patuh `prefers-reduced-motion` & kontrol Play/Pause `≥ 44×44 px`, tanpa tumpukan pill dekoratif berlebih di atas foto); WHEN kartu look ditekan THEN sistem SHALL membuka drawer/modal monokrom ber-focus-trap berisi pratinjau media editorial dan daftar produk yang di-tag lengkap dengan pemilih varian langsung (`≥ 44×44 px`) & tombol Tambah ke Keranjang / Beli Langsung. [MUST]
5. WHEN PDP dibuka THEN sistem SHALL menampilkan "Produk Terkait" (sekategori, bukan produk yang sedang dibuka). [MUST]
6. WHEN produk di keranjang THEN rekomendasi di PDP/Home SHALL tidak memprioritaskan produk yang sama. [SHOULD]
7. Rekomendasi di Cart SHALL memprioritaskan produk harga rendah yang membantu menutup selisih free ongkir (lihat R9). [SHOULD]

## R6 — Blog [SHOULD]
**User story:** Sebagai pengunjung, saya ingin membaca konten (tips styling, perawatan bahan, panduan ukuran). Sebagai pemilik, saya ingin konten membantu SEO.

1. WHEN Home dimuat THEN sistem SHALL menampilkan seksi "Blog" berisi 3 artikel terbaru (thumbnail, kategori, judul, ringkasan, tanggal).
2. Halaman `/blog` SHALL menampilkan artikel utama (*featured lead editorial split* untuk artikel terbaru) dan grid artikel editorial 2–3 kolom di bawahnya, paginasi, serta filter kategori berindikator geser halus yang dapat digulir horizontal di mobile (`overflow-x-auto snap-x flex-nowrap`) tanpa rantai titik metadata dekoratif, tersinkron ke URL (`?kategori=&hal=`).
3. Halaman `/blog/[slug]` SHALL menampilkan tata letak editorial berwadah luar lapang (`max-w-5xl` untuk header judul, gambar sampul 16:9, grid 3 kolom produk terkait, dan daftar artikel lainnya), dengan **hanya kolom isi artikel (prosa)** yang dijaga pada lebar baca nyaman (`max-w-2xl`, ~65–72 karakter per baris), estimasi waktu baca, serta metadata SEO.
4. Admin SHALL dapat membuat/mengedit/menjadwalkan/menyembunyikan artikel (editor Markdown dengan pratinjau, cover, kategori, slug, status `draft` / `scheduled` / `published`, `published_at`, meta title/description, dan produk terkait).
5. WHEN artikel berstatus `draft` atau jadwal (`published_at`) belum tiba THEN sistem SHALL tidak menampilkannya ke publik.
6. WHEN slug tidak ditemukan THEN sistem SHALL menampilkan halaman 404 (R16).
7. Setiap artikel SHALL memiliki metadata SEO (title, description, OG image).

## R7 — Katalog, Filter, Search [MUST]
1. Halaman kategori (Muslim Pria / Muslim Anak / Semua) SHALL menampilkan kontrol atas bergaya editorial Nike (judul kategori + jumlah produk + tombol toggle **"Tampilkan / Sembunyikan Filter"** + dropdown urutan Paling Populer, Terbaru, Paling Murah, Paling Mahal) beserta drawer filter geser/collapsible (`motion`) untuk filter (kategori, momen pemakaian `harian`/`shalat`/`formal`/`couple`, warna, ukuran, harga), sehingga grid produk (tanpa swatch dot di `ProductCard`) dapat melebar bersih 3–4 kolom saat filter ditutup.
2. WHEN filter/urutan diubah THEN sistem SHALL memperbarui hasil tanpa reload penuh dan mencerminkan state di URL (`kategori`, `momen`, `warna`, `ukuran`, `harga`, `urut`, `hal` — shareable).
3. Paginasi SHALL tersedia (Kembali, 1 2 3 …, Selanjutnya).
4. WHEN pengunjung mengetik ≥ 2 karakter di search THEN sistem SHALL menampilkan saran produk (debounce ≤ 300 ms).
5. WHEN hasil kosong THEN sistem SHALL menampilkan empty state dengan tombol "Hapus Filter" dan saran kategori (EC-1).

## R8 — Product Detail Page (PDP) [MUST]
1. PDP SHALL menampilkan galeri gambar, nama, harga (serta `compare_price` coret bila ada), rating & jumlah ulasan (bila ada ulasan nyata), pilihan warna (swatch yang otomatis mengganti foto galeri aktif sesuai warna terpilih), pilihan ukuran (S M L XL, atau ukuran anak, target `≥ 44×44 px`), deskripsi, detail bahan (`material`) & perawatan (`care`), serta tombol "Beli Langsung" dan "Tambah ke Keranjang".
2. "Beli Langsung" SHALL dominan secara visual (tombol hitam penuh); "Tambah ke Keranjang" sekunder.
3. WHEN ukuran/warna belum dipilih dan tombol ditekan THEN sistem SHALL menandai pilihan yang kurang (inline error) tanpa menutup halaman.
4. WHEN varian stok = 0 THEN sistem SHALL menampilkan ukuran itu nonaktif/tercoret.
5. WHEN stok ≤ 3 THEN sistem SHALL menampilkan "Sisa N".
6. WHERE kebijakan tukar ukuran diaktifkan di settings THEN PDP SHALL menampilkan badge kebijakan tepat di bawah pilihan ukuran, dengan link ke syarat klaim yang jelas. (Lihat Open Decision D2.)
7. WHEN "Panduan Ukuran" ditekan THEN sistem SHALL membuka tabel ukuran teks (bukan gambar) yang bisa di-zoom/scroll di mobile. [MUST]
8. WHERE data tinggi/berat model tersedia THEN PDP SHALL menampilkan "Model TB … / BB … memakai size …". [SHOULD]
9. WHEN pengguna memasukkan TB/BB di Fit Finder THEN sistem SHALL merekomendasikan ukuran dari tabel ukuran. [COULD]
10. PDP SHALL menampilkan seksi "Terlaris" / "Produk Terkait" serta seksi "Ulasan Pembeli": daftar ulasan & ringkasan distribusi bintang ditampilkan bila sudah ada ulasan (`count > 0`, sesuai `D7`), dan **formulir tulis ulasan/komentar langsung** (`Nama`, `Rating 1–5` bintang dengan target sentuh `≥ 44×44 px`, `Komentar`) SHALL selalu tersedia di PDP untuk pembeli tamu maupun pengguna masuk sehingga ulasan baru tersimpan lewat server (`POST /api/products/:id/reviews`) dan memperbarui daftar & rata-rata rating secara langsung.
11. WHILE PDP tampil dan digulir di mobile THEN seluruh bilah transaksi sticky (harga, status ukuran, dan CTA **Beli**/**Keranjang**) SHALL berada di dalam visual viewport saat bilah browser terbuka maupun diciutkan. Kedua CTA SHALL terlihat utuh di dalam safe area dan dapat ditap saat stok tersedia. WHEN CTA ditap sebelum pilihan warna/ukuran lengkap THEN sistem SHALL menampilkan validasi inline sesuai R8.3. WHEN pilihan valid THEN **Beli** SHALL membuka checkout dengan varian terpilih dan **Keranjang** SHALL menambahkan varian terpilih serta membuka panel keranjang.
12. WHILE bilah transaksi mobile tampil THEN pemilih warna, ukuran, Panduan Ukuran, kontrol galeri dan wishlist SHALL tetap dapat dijangkau dengan gulir vertikal atau gulir lokal galeri. Kontrol yang aktif SHALL bisa ditap dan mengikuti urutan Tab/Shift+Tab yang logis, dengan indikator fokus terlihat utuh di luar bilah transaksi.

## R9 — Cart & Transparansi Ongkir [MUST]
**User story:** Sebagai pembeli, saya ingin tahu total termasuk ongkir sebelum checkout supaya tidak kaget.

1. WHEN ikon cart ditekan THEN sistem SHALL membuka panel keranjang (dropdown/drawer bersih di desktop dan drawer penuh di mobile) tanpa meninggalkan halaman.
2. Panel SHALL memuat header ringkas `"Keranjang ({N})"`, daftar item rapi (gambar, nama, warna, ukuran, qty, harga, hapus) tanpa tumpukan pembatas/kotak bersarang berlebihan, `ShippingProgress` di atas permukaan monokrom `#F5F5F5`/`#FAFAFA` (tanpa aksen kebiruan `#F7F9FB`), pemilih tujuan ongkir, hierarki jelas Subtotal / Diskon Paket / Estimasi Ongkir / Total Sementara, dan CTA utama `"Lanjut ke Checkout"`.
3. WHEN pengguna memilih kota/kecamatan tujuan di panel THEN sistem SHALL menampilkan estimasi ongkir dalam ≤ 2 detik.
4. WHEN tujuan belum dipilih THEN sistem SHALL menampilkan "Ongkir dihitung setelah pilih tujuan" (bukan Rp 0).
5. WHERE ambang free ongkir diaktifkan THEN panel SHALL menampilkan progress bar "Tambah Rp X lagi untuk GRATIS ONGKIR".
6. WHEN qty diubah atau item dihapus THEN sistem SHALL menghitung ulang total secara real-time.
7. WHEN qty melebihi stok THEN sistem SHALL membatasi pada stok dan menampilkan pesan.
8. WHEN keranjang kosong THEN sistem SHALL menampilkan empty state dengan CTA "Mulai Belanja" (EC-1).
9. Keranjang SHALL tersimpan di perangkat (R11) dan disinkronkan ke akun saat login.
10. Total di panel SHALL sama dengan total di checkout dan pembayaran (tidak ada biaya baru yang muncul belakangan, termasuk biaya admin gateway).

## R10 — Guest Checkout [MUST]
**User story:** Sebagai pembeli, saya ingin menyelesaikan pesanan tanpa membuat akun.

1. WHEN "Lanjut ke Checkout" ditekan THEN sistem SHALL membuka checkout dalam mode tamu; sistem SHALL NOT mewajibkan registrasi/password.
2. Checkout SHALL memuat: Detail Informasi (nama, nomor WhatsApp, area 1 kolom, dan alamat lengkap dengan bentuk & jarak input yang seragam termasuk `textarea`, tanpa chip kota/kecamatan duplikat — tampil di atas Ringkasan Pesanan pada mobile `< lg`), Pilih Metode Pengiriman (satu harga bersih per opsi kurir), Metode Pembayaran (kartu pilihan seragam dengan panduan singkat alur bayar QRIS / Virtual Account / e-wallet), Ringkasan Pesanan (kontrol qty `≥ 44×44 px`), dan tombol "Pesan Sekarang".
3. Form alamat SHALL memakai **satu kolom pencarian** (kelurahan/kecamatan/kota/kode pos) + satu kolom alamat lengkap; total input utama ≤ 4 (nama, WA, area, alamat lengkap).
4. WHEN pengguna memilih area THEN sistem SHALL mengisi kota, kecamatan, kode pos otomatis dan menghitung ulang ongkir.
5. Opsi pengiriman SHALL menampilkan nama kurir/layanan, tarif, dan estimasi tiba (tanggal, bukan hanya "2–3 hari").
6. Validasi SHALL inline per kolom; WHEN validasi gagal THEN sistem SHALL mempertahankan semua isian lain (tidak boleh reset). (EC-5)
7. Nomor WhatsApp SHALL divalidasi format Indonesia (10–13 digit, awalan 08 / +62 dinormalisasi).
8. Di bawah kolom WhatsApp SHALL ada microcopy: "Hanya untuk update pesanan & resi. Tanpa pesan promosi."
9. WHEN item di keranjang sudah tidak tersedia/harga berubah saat checkout THEN sistem SHALL memberi tahu per item dan mengizinkan lanjut tanpa kehilangan data.
10. Dari keranjang ke pembayaran SHALL ≤ 3 interaksi utama pada alur normal dengan data tersimpan.
11. Pengguna SHALL dapat kembali ke keranjang kapan saja tanpa kehilangan data.
12. WHEN pengguna sudah login THEN form SHALL terisi dari profil/alamat tersimpan.

## R11 — Persistensi Data Lokal (Tamu) [MUST]
**User story:** Sebagai pembeli tamu yang kembali, saya ingin data saya terisi otomatis.

1. Sistem SHALL menyimpan di perangkat (localStorage): keranjang, wishlist, produk terakhir dilihat, dan draf checkout (nama, WA, area, alamat lengkap, pilihan kurir).
2. WHEN pengguna kembali berkunjung THEN sistem SHALL mengisi otomatis form checkout dari data tersimpan.
3. WHEN pengguna mengetik di form THEN sistem SHALL menyimpan draf secara berkala (debounce ≤ 500 ms), sehingga data tidak hilang saat tab tertutup atau koneksi putus.
4. Sistem SHALL NOT menyimpan data pembayaran (nomor kartu, PIN, token pembayaran) di perangkat.
5. Pengguna SHALL dapat menghapus semua data tersimpan lewat tautan "Hapus data tersimpan di perangkat ini".
6. WHEN pesanan sukses dibayar THEN draf checkout SHALL dibersihkan, sedangkan nama/WA/alamat tetap tersimpan hanya jika pengguna mencentang "Ingat data saya di perangkat ini" (default aktif, dapat dimatikan).
7. WHERE localStorage tidak tersedia THEN sistem SHALL tetap berfungsi tanpa persistensi (graceful degradation).
8. Data lokal SHALL punya versi skema; WHEN skema usang THEN sistem SHALL bermigrasi atau membuang tanpa error.

## R12 — Pembayaran (Midtrans) [MUST]
1. WHEN "Order Sekarang" ditekan THEN server SHALL membuat order berstatus `pending_payment`, membuat transaksi Midtrans (Snap), dan menampilkan pembayaran.
2. Metode SHALL mencakup QRIS, Virtual Account (BCA/Mandiri/BRI/BNI), dan e-wallet (GoPay, ShopeePay, DANA) sesuai ketersediaan akun Midtrans. Transfer manual + unggah struk SHALL NOT menjadi opsi.
3. WHEN Midtrans mengirim notifikasi (webhook) THEN server SHALL memverifikasi `signature_key`, lalu memperbarui status order secara idempoten.
4. WHEN pembayaran berhasil THEN halaman SHALL berganti ke layar sukses otomatis (realtime/polling) tanpa pengguna reload.
5. WHEN batas waktu pembayaran habis (`expired`) THEN sistem SHALL menampilkan status kedaluwarsa dengan penanda amber hangat `#B26A00` (bukan merah error `#C62828`), opsi "Buat kode bayar baru" 1 ketukan, ganti metode, serta tautan kembali ke `/katalog` dan CS WhatsApp tanpa mengisi ulang data (EC-3).
6. Stok SHALL ditahan selama pembayaran berlangsung (reservasi) dan dilepas saat expired/dibatalkan; setiap perubahan status pesanan (webhook, sandbox, sweeper, maupun Admin) SHALL mengikuti mesin state stok tunggal pada R22.1 sehingga stok tidak pernah bocor di `reserved` atau hilang tanpa restock.
7. WHEN pembayaran gagal/ditolak (`failed`) THEN sistem SHALL menampilkan status error `#C62828` dengan alasan yang dapat dipahami, opsi coba ulang/ganti metode, tautan kembali ke `/katalog`, dan CS WhatsApp.
8. Server key SHALL hanya ada di server; client hanya memakai client key.
9. Halaman sukses (`settlement`) SHALL menampilkan konfirmasi monokrom yang tegas, nomor pesanan, ringkasan, tautan Track Order, serta kartu opsional "Simpan riwayat pesanan" dengan input yang konsisten (`#F5F5F5` / `#FAFAFA`, tanpa `#F7F9FB`); WHERE WA notifikasi aktif THEN faktur & resi dikirim ke WhatsApp. [SHOULD]
10. Selama status `pending_payment`, layar pembayaran SHALL menampilkan panel tagihan editorial monokrom yang bersih dengan kode QRIS/VA jelas, sedangkan kontrol simulasi webhook sandbox ditampilkan secara ringan dan tersembunyi/tidak menonjol dari alur utama pelanggan.

## R13 — Track Order [MUST]
1. Halaman Track Order SHALL dapat diakses tanpa login dengan input **nomor pesanan + nomor WhatsApp**.
2. Hasil SHALL menampilkan status 4 tahap (Menunggu Konfirmasi, Pesanan Diproses, Sedang Dikirim, Sampai Tujuan), kurir, nomor resi (dengan tombol salin + toast konfirmasi), dan Track History bertimestamp.
3. WHEN kombinasi tidak cocok THEN sistem SHALL menampilkan pesan generik "Pesanan tidak ditemukan" (tanpa membocorkan mana yang salah) dan memberi opsi hubungi CS.
4. Sistem SHALL membatasi percobaan (rate limit) untuk mencegah enumerasi.
5. WHEN pengguna login THEN daftar pesanannya SHALL muncul di akun.
6. WHERE kebijakan tukar ukuran aktif THEN tombol "Ajukan Tukar Ukuran" SHALL muncul selama jendela klaim berlaku setelah status Sampai Tujuan. [SHOULD]

## R14 — Akun (Opsional) [SHOULD]
1. Pengguna SHALL dapat mendaftar/login (email+password) sebagai opsi, bukan syarat checkout, dengan tampilan autentikasi minimal D2C dalam palet monokrom FAZCH (kolom editorial terpusat `max-w-[440px]` tanpa kotak border luar yang berat, logo `FAZCH`, judul dinamis ringkas `"Masuk"` / `"Buat Akun"` dengan 1 baris keterangan singkat tanpa pengulangan copy, mode switch `Masuk` / `Buat Akun`, grid 2-kolom `sm:grid-cols-2` untuk Nama Lengkap + Nomor WhatsApp pada mode daftar, input `h-11` rapi, tombol CTA pill penuh `#1F1F1F`, dan validasi inline bersih); seluruh input kata sandi (Masuk, Daftar, Ubah Kata Sandi, Simpan Akun Pembayaran, Login Admin) SHALL menyediakan tombol tampil/sembunyikan kata sandi (`≥ 44×44 px`).
2. Menu akun SHALL mencakup **Profil**, **Ubah Kata Sandi**, **Pesanan Saya**, **Wishlist Saya**, dan **Keluar** yang seluruhnya dirender **inline** di dalam area konten utama `AccountPage` dan tersinkron ke parameter URL `?tab=profile|password|orders|wishlist` (dengan navigasi tab horizontal scrollable di mobile `< lg`), serta tautan dropdown akun di `Header` menuju `/akun?tab=profile|orders|wishlist|password` (tanpa tab/menu `Lacak Pesanan` di dalam Profil maupun dropdown akun; pelacakan pesanan tetap tersedia melalui ikon **Lacak Pesanan** di Navbar dan rute `/lacak`).
3. Profil SHALL memuat foto avatar (unggah/ubah/hapus gambar JPEG/PNG/WebP maks. 5 MB ke Supabase Storage bucket `avatars` dengan fallback lokal di mode dev), nama, email, nomor telepon, dan alamat (CRUD dengan konfirmasi sebelum hapus alamat).
4. Ubah Kata Sandi SHALL meminta password lama, baru, dan konfirmasi; validasi inline.
5. WHEN login THEN sistem SHALL menggabungkan (merge) keranjang & wishlist lokal dengan data akun tanpa duplikasi.
6. WHEN pengguna selesai checkout sebagai tamu THEN sistem SHALL menawarkan "Simpan riwayat pesanan" (satu kali, dapat dilewati, tanpa memblokir). [COULD]
7. WHEN memuat riwayat pesanan akun THEN sistem SHALL menampilkan skeleton loading dan pesan error beserta tombol "Coba Lagi" bila permintaan gagal.

## R15 — Wishlist [MUST]
1. Halaman My Wishlist SHALL menampilkan produk tersimpan dengan tombol pindah ke keranjang dan hapus.
2. Tamu: wishlist tersimpan lokal (R11). Login: disimpan di database dan sinkron antar-perangkat.
3. WHEN produk di wishlist habis stok THEN card SHALL menandai "Habis" dan opsi "Kabari saya" tidak wajib di MVP.
4. WHEN wishlist kosong THEN sistem SHALL menampilkan empty state dengan CTA ke katalog (EC-1).

## R16 — Kondisi Batas & Error (Zero Dead-End) [MUST]
| ID | Kondisi | Perilaku wajib |
|---|---|---|
| EC-1 | Empty: cart/wishlist/search kosong | Ilustrasi sederhana, pesan jelas, CTA pemulihan |
| EC-2 | Jaringan putus / timeout API | Banner offline, draf tersimpan, tombol coba lagi, auto-retry saat `online` |
| EC-3 | Pembayaran expired/gagal | Buat kode baru 1 ketukan, ganti metode, data tetap utuh, info reservasi stok |
| EC-4 | Izin lokasi ditolak (jika fitur deteksi lokasi dipakai) | Fokus otomatis ke pencarian area manual, tanpa dialog penghalang |
| EC-5 | Input tidak valid | Pesan inline di bawah kolom, tidak ada reset, auto-scroll ke kolom pertama yang salah |
| EC-6 | 404 | Halaman "Page not Found" dengan tombol Back To Home + search |
| EC-7 | Stok berubah saat checkout | Pesan per item, opsi hapus/kurangi qty |
| EC-8 | Area di luar jangkauan kurir | Tawarkan layanan alternatif, tanpa memblokir |

Setiap layar/modal SHALL memiliki jalur keluar (tutup, kembali, atau batal), fokus keyboard terperangkap di dalam dialog/drawer (focus trap + kembalikan fokus saat ditutup), serta dialog konfirmasi sebelum aksi destruktif (hapus alamat, hapus data tersimpan di perangkat, dan hapus data di Admin).

## R17 — Konten Kepercayaan, About, Kontak, FAQ [MUST]
1. Trust band ("Kami Membangun Produk Yang Terpercaya": Check Ekspedisi, Dikirim dalam 24 Jam, Amanah) SHALL tampil di halaman utama; untuk halaman lain boleh disingkat agar tidak berulang berlebihan.
2. About (`/tentang`) SHALL memuat komposisi editorial luxury-minimalist monokrom: hero editorial asimetris dengan hierarki Urbanist kuat, "Alasan Kenapa Kamu Harus Pakai Fazch" (4 poin terintegrasi bersih tanpa kotak border berulang), seksi **Value & Material Craftsmanship** (`site_settings.materialHighlight`, latar `#FFFFFF`), dan seksi FAQ (`#faq` dengan `scroll-mt-28`, latar `#F5F5F5` yang memisahkan tegas dari seksi Material) berisi kartu FAQ `#FFFFFF` interaktif beranimasi halus dengan sorotan aktif `border-[#1F1F1F]`, `aria-controls`, dan indikator buka/tutup yang jelas.
3. FAQ SHALL dikelola dari admin dan memuat jawaban final untuk: bahan, ukuran, COD, cara membeli, retur/tukar.
4. Kontak (`/kontak`) SHALL memuat tata letak editorial monokrom eksklusif berisi info kontak studio berlabel jelas (WhatsApp, email, alamat, jam operasional), **formulir pesan cepat WhatsApp** (`Nama`, `Topik / Pesan` dengan validasi inline yang membuka tautan `wa.me` terisi otomatis), serta kartu lokasi studio yang rapi (termasuk tautan Google Maps).
5. Footer SHALL memuat navigasi, kontak, tautan sosial, dan form newsletter ("Jangan Ketinggalan").
6. Tidak boleh ada teks placeholder (lorem ipsum, `Youremailhere@gmail.com`, `125.000.00,-`, "Cek Ekspedisi/ C e kou") di produksi.
7. Format harga SHALL konsisten: `Rp 125.000`.

## R18 — Admin Panel Monokrom Terstruktur (di Next.js/React + Supabase) [MUST]
**User story:** Sebagai Pemilik Toko, saya ingin panel operasional yang cepat, rapi, dan lengkap untuk memantau penjualan, memproses pesanan, dan mengelola seluruh konten toko tanpa menyentuh kode.

### 18.1 Autentikasi, Shell Navigasi & Bahasa Operasional
1. Akses Dashboard Admin SHALL mengikuti R23. Kata sandi admin konfigurasi server dan role admin yang dapat dikelola pada prototipe sebelumnya dicatat sebagai riwayat di design §10 dan tasks 9.9. Teks antarmuka SHALL memakai istilah operasional yang mudah dipahami.
2. Admin Panel SHALL menggunakan shell sidebar kiri yang dapat diciutkan (*collapsible* di desktop, *drawer* di mobile) dengan pengelompokan dan label berbahasa Indonesia yang alami dan konsisten: **Ringkasan** (*Ringkasan Toko*), **Penjualan** (*Pesanan*, *Pelanggan*), **Katalog** (*Produk*, *Paket Hemat*, *Kategori*), **Konten** (*Hero & Banner*, *Inspirasi Gaya*, *Artikel Blog*), dan **Pengaturan** (*Toko & Ongkir*, *FAQ*) — **strictly monochrome** sesuai token `design.md §2` (tanpa aksen biru/gradien SaaS) serta **tanpa `font-mono`** di seluruh Admin (memakai **DM Sans** dengan `tabular-nums` untuk angka, SKU, dan nomor pesanan).
3. Top bar Admin SHALL menyediakan **Pencarian Cepat (`⌘K` / `Ctrl+K`)** untuk navigasi cepat halaman, pesanan, produk, dan aksi cepat; tombol CTA cepat (*Tambah Produk*); indikator notifikasi (pesanan menunggu proses & stok menipis); menu profil admin & keluar; serta sinkronisasi parameter URL (`?tab=` / `?order=`) agar tab dan detail pesanan bertahan saat muat ulang.
4. Modul SaaS/DevTools/Apps di luar e-commerce (CRM, Mail, Chat, Files, Kanban, Calendar, Wizard, Roadmap, Feature Flags, Deployments, Sprints, Changelog, serta menu Finance/Billing/Invoices terpisah) SHALL NOT dimasukkan ke Admin Panel.

### 18.2 Manajemen Pesanan, Pelanggan & Invoice
5. Halaman **Pesanan** SHALL menyediakan tab filter cepat status (`Semua`, `Menunggu Pembayaran`, `Perlu Diproses`, `Dikirim`, `Selesai`, `Kadaluarsa / Batal`), pencarian berlabel aksesibel, baris tabel yang mendukung keyboard (`Enter`/`Space`), serta drawer detail pesanan.
6. WHEN admin memperbarui status pesanan atau nomor resi (`tracking_no`) THEN sistem SHALL menulis entri baru ke **Riwayat Pengiriman** (`order_events`) secara otomatis dengan timestamp dan menampilkan seluruh label status/metode pembayaran dalam Bahasa Indonesia yang mudah dipahami (`Menunggu Pembayaran`, `Dibayar`, `Diproses`, `Dikirim`, `Sampai`, `Selesai`, `Kadaluarsa`, `Dibatalkan`, `Gagal`).
7. Di dalam detail pesanan SHALL tersedia tampilan **Invoice / Slip Pengemasan siap cetak** (`@media print` bersih) dan tombol **"Hubungi via WhatsApp"** (`https://wa.me/...`) dengan template pesan otomatis berisi nomor pesanan, status, dan resi.
8. Halaman **Pelanggan** SHALL menampilkan daftar pelanggan dari pesanan dan akun terdaftar (menggunakan istilah **Pembeli Tamu** dan **Total Belanja** yang jelas tanpa singkatan teknis), jumlah pesanan, tanggal pesanan terakhir, serta riwayat pesanan pelanggan.

### 18.3 Manajemen Produk, Varian, Paket Hemat, Kategori & Upload Media + Cropper
9. Admin SHALL dapat membuat, mengedit, mengaktifkan/menjadikan draf, dan menghapus produk lengkap dengan info dasar (nama, kategori, label koleksi, momen pemakaian, harga, harga coret, catatan model, deskripsi, **bahan** & **perawatan**), sedangkan pengaturan teknis opsional (*Slug tautan otomatis*, *Berat*, *Urutan tampil*) dirapikan di bagian **"Pengaturan Lanjutan (Opsional)"** dengan pembuatan slug otomatis dari nama.
10. Editor produk dan seluruh pengelola media Admin SHALL menyediakan **pengunggah media bergaya media sosial** (`AdminMediaUploader` dengan drag-and-drop, pratinjau visual sesuai rasio target `16:9` / `5:7` / `4:3` / `1:1`, multi-upload untuk galeri produk + susun ulang urutan, serta panel lipat opsional *"Atau tempel link / pilih dari galeri"*) dan **alat potong gambar manual** (`ImageCropModal` berbasis HTML5 Canvas: geser posisi gambar, slider zoom `1×–3×`, kunci rasio aspek target, lalu unggah hasil JPEG/WebP ke `/api/admin/upload`), ditambah **pembuat varian warna & ukuran** dengan chip preset warna yang dapat diklik langsung serta pratinjau kartu produk langsung.
11. Daftar produk SHALL menampilkan nama kategori yang terbaca manusia, mendukung **edit stok cepat** per varian, dan membersihkan draf stok yang tersimpan setelah berhasil disimpan.
12. Halaman **Kategori** SHALL menyediakan CRUD kategori dengan pratinjau gambar langsung, `AdminMediaUploader` + potong manual rasio `4:3`, dan slug/urutan otomatis di *Pengaturan Lanjutan*.
13. Halaman **Paket Hemat** (*Bundles*) SHALL menyediakan CRUD paket hemat dengan `AdminMediaUploader` + potong manual, pemilihan produk & qty, diskon `%` atau harga paket `Rp`, pratinjau nominal hemat, dan *Pengaturan Lanjutan*.

### 18.4 Hero & Banner, Inspirasi Gaya, Artikel Blog, FAQ & Pengaturan Toko
14. Halaman **Hero & Banner** SHALL mengelola slot **Hero Utama**, **Banner Promo**, dan **Kartu Kategori** dengan pratinjau live teks-di-atas-media, `AdminMediaUploader` (`16:9` / `4:3`) + potong gambar manual + unggah video MP4/WebM (maks. 15 MB), serta *Pengaturan Lanjutan* untuk jadwal tayang, urutan, dan label kecil atas.
15. Halaman **Inspirasi Gaya** (*Lookbook*) SHALL menyediakan pengunggah foto/video bergaya media sosial dengan pratinjau rasio `5:7`/`4:3` di awal alur, potong gambar manual, penandaan multi-produk dari katalog, serta *Pengaturan Lanjutan*.
16. Halaman **Artikel Blog** SHALL menyediakan editor artikel dengan bilah alat format teks ringkas (Tebal, Miring, Subjudul, Daftar, Tautan) plus pratinjau langsung tanpa istilah teknis *"Markdown"*, `AdminMediaUploader` + potong gambar sampul `16:9`, status terbit berbahasa Indonesia (`Terbit`, `Terjadwal`, `Draf`), serta *Pengaturan Lanjutan* untuk slug dan meta SEO.
17. Halaman **Pengaturan** SHALL mengelola FAQ (dengan label aksesibel pada seluruh kolom), **Toko & Ongkir** (ongkir gratis, kebijakan tukar ukuran, penyedia kurir tanpa istilah teknis/kode `D1–D3`/`Adapter`), serta **Pengumuman & Material** (teks bilah pengumuman & sorotan bahan). Pengelolaan akses Pemilik Toko mengikuti R23.11–R23.13.

## R19 — Keamanan & Privasi [MUST]
1. Semua tabel SHALL memakai Row Level Security; kebijakan default adalah menolak.
2. Pengguna biasa SHALL hanya dapat membaca/mengubah datanya sendiri; katalog publik hanya baca.
3. Kunci rahasia (Midtrans server key, Supabase service role, session secret) SHALL hanya di environment server dan tidak pernah dikirim ke client atau ditaruh di repo.
4. Webhook SHALL memverifikasi signature dan menolak payload tidak valid.
5. Endpoint Track Order, login (termasuk login admin), dan pembuatan order SHALL memiliki rate limiting.
6. Harga dan total SHALL dihitung ulang di server; client tidak dipercaya.
7. Input SHALL divalidasi server-side (skema) dan output di-escape (cegah XSS).
8. Data pribadi (nama, WA, alamat) SHALL tersedia hanya untuk pemilik order dan admin; log dan analitik tidak boleh memuat data pribadi.
9. Situs SHALL menyediakan halaman Kebijakan Privasi yang menjelaskan penggunaan data lokal & nomor WhatsApp.
10. WHEN pengguna membuka `/privasi` pada lebar uji R20.9 THEN CTA hapus data perangkat SHALL muat di area konten dengan label utuh dan target sentuh sesuai R20.9. WHEN CTA ditap atau diaktifkan lewat keyboard THEN dialog konfirmasi SHALL terbuka. WHEN pengguna membatalkan THEN data SHALL tetap tersimpan dan fokus kembali ke CTA. WHEN pengguna mengonfirmasi THEN data lokal SHALL dihapus sesuai R11.5 dan dialog ditutup.

## R20 — Responsif, Aksesibilitas, Performa & Estetika Editorial [MUST]
1. Breakpoint: mobile ≤ 768, tablet 769–1024, desktop > 1024.
2. Area sentuh seluruh kontrol interaktif SHALL ≥ 44×44 px (`touch-action: manipulation`); fokus keyboard terlihat (`outline: 2px solid #1F1F1F`); `overscroll-contain` pada seluruh modal/drawer; kontras teks ≥ 4,5:1; navigasi antar-rute memakai `<Link>` semantik; form memakai `name`, `spellCheck={false}` pada email/kode, `inputMode`, `autoComplete`, `<label>`, dan `aria-invalid`/`aria-describedby`; `ToastViewport` tidak menabrak sticky action bar mobile PDP.
3. Gambar SHALL memakai `next/image` (atau komponen `SafeImage` responsif dengan `loading="lazy"`, `width`/`height` eksplisit untuk CLS, & `alt` bermakna).
4. Target Core Web Vitals (mobile, 4G): LCP ≤ 2,5 s, CLS ≤ 0,1, INP ≤ 200 ms pada Home & PDP.
5. Seluruh status dinamis (error, toast, timer) SHALL diumumkan via `aria-live`.
6. Seluruh teks UI dalam Bahasa Indonesia yang konsisten (termasuk `Beranda`, `Tentang Kami`, `Lihat Semua`, `Simpan`, `Ringkasan Pesanan`, `Riwayat Pengiriman`, `Ulasan`, `Profil`, `Wishlist Saya`, `Lacak Pesanan`).
7. Seluruh halaman storefront (Home, Katalog, PDP, Cart, Checkout, Track Order, Blog, About, Kontak, 404) SHALL mematuhi palet monokrom editorial pada `design.md §2` (`#1F1F1F` primary/action, skala `#403F3F`–`#F5F5F5` + `#FFFFFF`/`#FAFAFA` tanpa aksen kebiruan `#F7F9FB`, warna status `#2E7D5B`/`#B26A00`/`#C62828`, dan swatch produk `#96734F`/`#7054F1`/`#58BD7F`/`#F46A6C` khusus varian produk di PDP/modal), tipografi **Urbanist** + **DM Sans**, skala spacing `4..80`, dan radius `0 / 8 / 16 / pill` dengan estetika editorial bersih terinspirasi Athora (tanpa kartu kotak berulang, pill buram berlebihan, atau scrim gelap pekat).
8. Seluruh transisi dan mikro-interaksi UI (`motion/react` dengan `MotionConfig reducedMotion="user"` dan kurva deselerasi `[0.16, 1, 0.3, 1]`) SHALL berdurasi ≤ 200 ms dan menghormati `prefers-reduced-motion: reduce` — meliputi transisi halaman ~180 ms, indikator tab/navigasi geser (`layoutId`), animasi flyout/drawer/accordion yang halus, serta umpan balik taktil (`scale: 0.98` saat tekan, zoom kartu `1.03×`, dan denyut ikon hati wishlist) — serta perpindahan rute/paginasi/`popstate` SHALL mengembalikan posisi gulir ke atas halaman (atau menggulir halus ke target `#hash` seperti `/tentang#faq`) setelah DOM ter-render.
9. WHERE PDP atau `/privasi` dirender pada lebar mobile 320, 375, atau 390 px CSS THEN `document.documentElement.scrollWidth` SHALL sama dengan `document.documentElement.clientWidth` dan halaman SHALL tetap pada `scrollX === 0` saat digeser mendatar. Kontrol yang terdampak di kedua halaman SHALL memenuhi R20.2 dan R22.11 dengan area sentuh efektif ≥ 44×44 px CSS yang tidak bertumpuk. Cakupan batch 2 meliputi bilah transaksi, varian/ukuran, Panduan Ukuran, galeri, dan wishlist pada PDP, CTA hapus data dan aksi konfirmasinya pada Privasi, serta breadcrumb dan tautan footer yang terdampak pada halaman yang sama. Sumber: `audit-fazch-ui-ux.md`, P1-3, P2-3, dan urutan perbaikan 2.

## R21 — Analytics & Pengukuran [SHOULD]
1. Sistem SHALL mencatat event funnel: `view_item`, `add_to_cart`, `wishlist_add`, `view_cart`, `begin_checkout`, `add_shipping_info`, `payment_initiated`, `payment_success`, `payment_expired`, `promo_banner_click`, `blog_view`.
2. Dashboard Admin **Ringkasan Toko** SHALL menyediakan pemilih periode (`7 Hari` / `30 Hari` / `90 Hari`), kartu metrik ringkas (**Total Pendapatan**, **Pesanan Masuk**, **Tingkat Konversi**, **Rata-Rata Belanja**), serta grafik interaktif monokrom berbasis **Recharts** untuk **Alur Konversi** (*Lihat Produk → Tambah ke Keranjang → Mulai Checkout → Pembayaran Berhasil*) dan tren pesanan/pendapatan, daftar produk terlaris, ringkasan aktivitas pengunjung berlabel Bahasa Indonesia yang mudah dibaca, dan distribusi wilayah (kota/provinsi) tanpa data pribadi.
3. Analytics SHALL tidak mengirim atau menyimpan data pribadi (nama, WA, alamat).

## R22 — Perbaikan Audit Menyeluruh 2026-12-05 (Nielsen 29/40 → Target ≥ 36/40) [MUST]
**User story:** Sebagai pemilik toko, saya ingin seluruh temuan audit (Critical, Major, Minor) diperbaiki agar stok akurat, konten bersih, error terlihat jelas, dan situs nyaman dipakai di mobile maupun keyboard sebelum rilis.

Sumber: laporan audit `audit-fazch-2026-12-05.md` (Item #19). Prioritas: **Critical** (22.1–22.5) wajib sebelum rilis, **Major** (22.6–22.10), **Minor** (22.11–22.14).

### 22A Critical
1. **Mesin state stok pesanan.** Setiap status pesanan SHALL dipetakan ke satu fase stok: `reserved` (`pending_payment`), `committed` (`paid`, `processing`, `shipped`, `delivered`, `completed`), atau `released` (`expired`, `cancelled`, `failed`). WHEN status berubah THEN server SHALL menerapkan efek stok berdasarkan perpindahan fase (bukan nilai status tunggal): `reserved → committed` = commit (kurangi `reserved` & `stock`, tambah `soldCount`); `reserved → released` = lepas reservasi; `committed → released` = restock (tambah `stock`, kurangi `soldCount`); fase sama = tanpa efek stok (idempoten). Perpindahan dari fase `released` ke fase lain melalui `PATCH /api/admin/orders/:id` SHALL ditolak `409` dengan pesan Bahasa Indonesia yang jelas (pesanan tertutup dibuat ulang lewat alur pembayaran, bukan dihidupkan ulang).
2. **Nomor pesanan tahan tabrakan.** `orderNo` SHALL tetap berformat `FZC-YYYYMMDD-NNN` dengan urutan harian dihitung dari **nomor tertinggi pada tanggal yang sama + 1** (bukan `orders.length + 1`) dan diverifikasi unik sebelum disimpan, sehingga penghapusan/sweep pesanan tidak pernah menghasilkan nomor ganda.
3. **Konten uji tidak boleh tayang.** Artikel uji `post-21a9e088` (`"wfssfdfdsfds"`) SHALL dihapus dari data/seed yang tayang; seluruh konten publik SHALL bebas teks acak/placeholder (R17.6).
4. **Prosa aman dari overflow.** Renderer `SafeMarkdown` (`BlogPages.tsx`) dan seluruh teks bebas kiriman admin/pengguna (judul artikel, ulasan, catatan pesanan) SHALL memakai `break-words [overflow-wrap:anywhere]` sehingga token panjang tanpa spasi tidak pernah membuat halaman lebih lebar dari viewport `375px`.
5. **Konfirmasi & error eksplisit.** Pembatalan pesanan di Admin (`AdminOrders.tsx`) SHALL memakai `ConfirmDialog` (judul, dampak stok/pelanggan, tombol `Batalkan Pesanan` destruktif + `Kembali`). Setiap mutasi jaringan di `AccountPage.tsx`, `PaymentPage.tsx`, `AdminPage.tsx`, dan komponen Admin SHALL memiliki blok `catch` yang menampilkan pesan error Bahasa Indonesia yang dapat ditindaklanjuti (toast `aria-live` atau pesan inline) dan memulihkan state tombol; tidak boleh ada `try/finally` tanpa `catch` yang menelan error.

### 22B Major
6. **Code-splitting Admin.** `AdminPage` (beserta Recharts) SHALL dimuat lewat `React.lazy` + `Suspense` (fallback skeleton monokrom) sehingga bundel awal Storefront turun di bawah ambang peringatan `500 kB` minified tanpa mengubah perilaku `/admin`.
7. **Fokus keyboard terlihat.** Input yang memakai `outline-none` (`Header.tsx`, `Footer.tsx`, `AccountPage.tsx`, dll.) SHALL punya pengganti fokus terlihat (`focus-visible:ring-2` atau `focus-within` pada pembungkus); kartu/tautan di dalam wadah `overflow-hidden` (`HomePage.tsx`, `LookbookSection.tsx`) SHALL memakai `focus-visible:ring-inset` agar cincin fokus tidak terpotong.
8. **Semantik ARIA.** Kontrol tab/segmented di Storefront & Admin SHALL memakai `role="tablist"`/`role="tab"` + `aria-selected` (atau `aria-pressed` untuk toggle), rating bintang SHALL memakai `role="img"` + `aria-label` (mis. `"Rating 4,5 dari 5"`), dan baris tabel pesanan SHALL memiliki tepat satu elemen fokus (tanpa `tabIndex={0}` ganda pada `<tr>` dan tombol di dalamnya).
9. **Tes integrasi kritis.** Suite test SHALL mencakup: validasi keranjang & pembuatan order (harga dihitung ulang server, reservasi), webhook Midtrans (signature valid/invalid, idempoten), seluruh transisi mesin state stok R22.1 + keunikan `orderNo` R22.2, sweeper expired, auth admin & rate limit, serta validasi upload media (MIME/magic-byte/ukuran). Test yang memakai store SHALL berjalan di direktori data sementara terisolasi (env `FAZCH_DATA_DIR` atau setara) dan **tidak pernah menulis** ke `data/fazch-store.json` workspace.
10. **Guard perubahan belum disimpan.** Editor/drawer Admin (Produk, Pesanan, Konten/Blog/Banner, Paket Hemat, Pengaturan) SHALL meminta konfirmasi (`ConfirmDialog`: `Buang perubahan?`) saat ditutup, berpindah tab, atau berpindah rute ketika form kotor, serta memasang `beforeunload` selama form kotor.

### 22C Minor
11. **Touch target.** Seluruh kontrol interaktif yang teridentifikasi `< 44×44 px` (tombol `Panduan Ukuran`, swatch warna PDP, breadcrumbs, tautan footer, tombol ikon `AdminShell`, input stok cepat `AdminProducts`, aksi galeri `AdminMediaUploader`, filter/periode Admin) SHALL memiliki area sentuh efektif `≥ 44×44 px` (padding/`min-h`/pseudo-element hit area) tanpa mengubah ukuran visual yang tidak perlu (R20.2).
12. **Tipografi & kontras.** Teks UI minimal `12px` (badge countdown, `Pembeli Terverifikasi`, dll.); teks di atas gambar SHALL punya dasar gelap (gradien/scrim lokal) sehingga kontras tetap ≥ 4,5:1 bahkan saat gambar gagal dimuat (fallback `#efeff0`/`#eaeaea`); paragraf pendek memakai `text-wrap: pretty` untuk menghindari kata yatim (*straggler*).
13. **Sapaan konsisten.** Copy Storefront SHALL memakai sapaan **"Kamu"** secara konsisten (termasuk `Footer`, `AccountPage`, `OrderTrackingPanel`, `InfoPages`); ganti seluruh kemunculan "Anda" menjadi "Kamu" kecuali istilah formal yang tidak alami diubah (mis. label hukum/privasi baku).
14. **Foto warna bersama.** WHEN beberapa varian warna berbagi foto yang sama (pemilihan swatch tidak mengubah gambar) THEN PDP SHALL menampilkan keterangan singkat (mis. `"Foto menampilkan warna Hitam Arang; warna lain memiliki model yang sama."`).

### 22D Kriteria Penerimaan Audit
- `npm run lint`, `npm test` (termasuk test integrasi baru), dan `npm run build` lulus; bundel awal Storefront `< 500 kB` minified.
- Playwright Desktop `1440×900` & Mobile `375×812`: 0 overflow horizontal, 0 `console.error`/`pageerror`, 0 respons HTTP `>= 400` di seluruh rute utama; kontrol yang diaudit `≥ 44×44 px`.
- `impeccable detect` pada `src/` bersih dan temuan live (`tiny-text`, kontras overlay) tertangani.
- Nol `font-mono` di Admin tetap terjaga; palet monokrom (`#1F1F1F`, Urbanist + DM Sans) tidak berubah (eksplorasi palet baru masih di-hold).

---

## Draft Opsi A — Akses Akun, Ulasan & Interaksi Produk

Status **untuk review pemilik**. Pemilik memilih Opsi A dan menyetujui model satu Pemilik Toko per pemasangan. R23–R27 mendeskripsikan perilaku target. R23 menjadi acuan untuk Masuk pada R1.1/R1.4 dan R14.1 serta akses Admin pada R18.1 dan R18.17. R24 menggantikan bagian ulasan R8.10 dan memperjelas D7, R25 memperinci R3.5/R15, R26 menggantikan CTA Checkout pada R3.2–R3.4, dan R27 memperinci galeri R8.1. Lihat [desain dan matriks pengujian](design.md#15-desain-draft-opsi-a) serta [urutan pekerjaan](tasks.md#fase-9k--draft-opsi-a).

## R23 — Masuk, Verifikasi Email & Pemulihan Akses [MUST]

**User story.** Sebagai pelanggan atau Pemilik Toko, saya ingin menggunakan satu pintu **Masuk** dan melanjutkan sesuai akses saya. Sebagai Pemilik Toko, saya ingin mengaktifkan, memulihkan, atau menyerahkan akses toko secara aman.

1. **R23.1** WHEN pengunjung memilih **Masuk** di header desktop/mobile atau di checkout THEN sistem SHALL membuka formulir email dan kata sandi yang sama, tanpa pilihan peran. Login pelanggan SHALL kembali ke tujuan storefront yang sah, dengan query/hash yang diizinkan, atau ke **Akun Saya** bila tujuan kosong atau ditolak. Checkout SHALL tetap dapat digunakan sebagai tamu. Login dari checkout SHALL mempertahankan varian, jumlah, dan isian draf pada perangkat yang sama, menggabungkan keranjang/wishlist sekali tanpa duplikasi sesuai R14.5, dan memvalidasi kembali stok serta ongkir sebelum transaksi.
2. **R23.2** WHEN email dan kata sandi cocok dengan akun terverifikasi Pemilik Toko aktif pada pemasangan itu THEN sistem SHALL menampilkan verifikasi tambahan, mengutamakan **Gunakan passkey**, dengan **Gunakan aplikasi autentikator** sebagai alternatif yang sudah terdaftar. Setelah faktor sah, Pemilik Toko SHALL masuk ke **Dashboard Admin**. Akses langsung ke `/admin` dan seluruh baca/tulis data admin SHALL mensyaratkan akun Pemilik Toko yang masih aktif dan sesi admin dengan verifikasi tambahan yang masih berlaku di server. Sesi pelanggan, setup, enrollment, atau tantangan SHALL gagal mengakses data admin. Status Pemilik Toko melekat pada akun terverifikasi di pemasangan tersebut dan tetap berlaku saat sesi habis atau pengguna keluar.
3. **R23.3** WHEN permintaan reset dikirim dengan email berformat sah THEN sistem SHALL memberi status dan pesan generik yang sama untuk alamat terdaftar dan tidak terdaftar. Tautan reset SHALL berlaku 30 menit, dapat ditebus sekali secara atomik, dan hanya memberi akses mengatur kata sandi. Setelah reset berhasil, sistem SHALL mencabut sesi dan tautan reset lain untuk akun itu serta menawarkan **Kembali ke Masuk**. Tautan salah, terpakai, atau kedaluwarsa SHALL menawarkan **Minta tautan baru**. Admin SHALL tetap menyelesaikan faktor terdaftar saat masuk kembali.
   - Item 60 (R23.3 dan R23.5). Jika sesi atau pemeriksaan tautan reset/verifikasi gagal karena gangguan layanan, tampilkan pesan gangguan dan Kembali ke Masuk tanpa menyatakan tautan kedaluwarsa.
4. **R23.4** WHEN formulir masuk dibuka THEN **Tetap masuk di perangkat ini** SHALL kosong secara default. Untuk pelanggan, mode biasa berakhir setelah 30 menit tanpa aktivitas atau 12 jam absolut, dan memakai cookie sesi browser. Mode dipilih berakhir setelah 7 hari tanpa aktivitas atau 30 hari absolut. **Keluar** mencabut sesi perangkat itu, reset/perubahan kata sandi mencabut semua sesi. Perubahan email, kata sandi, atau penghapusan akun SHALL memerlukan autentikasi ulang bila bukti terakhir lebih dari 5 menit. Sesi admin tanpa opsi persisten berakhir setelah 15 menit tanpa aktivitas atau 8 jam absolut. Perubahan faktor dan konfirmasi serah terima SHALL memerlukan bukti kata sandi dan faktor yang masih baru (maks. 5 menit). Perubahan profil atau penghapusan akun SHALL menjaga identitas Pemilik Toko aktif. Penggantian pemilik mengikuti R23.12.
5. **R23.5** WHEN akun pelanggan baru dibuat THEN sistem SHALL mengirim tautan verifikasi email sekali pakai, berlaku 24 jam, dengan jalur kirim ulang dan penggantian tautan lama. Akun baru memperoleh sesi pelanggan hanya setelah email terverifikasi dan pengguna masuk kembali. Pendaftaran publik SHALL tetap tersedia sebelum dan sesudah setup serta hanya dapat memberikan akses pelanggan, termasuk saat email yang diajukan cocok dengan email Pemilik Toko. Pembatalan atau kedaluwarsa verifikasi SHALL tetap memberi jalan ke checkout tamu.
6. **R23.6** WHEN instalasi berisi admin legacy THEN migrasi SHALL memetakan akses lama ke tepat satu akun Pemilik Toko dengan email yang disahkan, diverifikasi, dan memiliki faktor terdaftar. Identitas yang dipilih, pemetaan hak lama, dan rencana pemulihan SHALL divalidasi di fixture sebelum cutover. Saat cutover seluruh sesi, klaim, dan jalur akses admin legacy SHALL dicabut atau dinonaktifkan serta keputusan pemetaan dicatat dalam audit. Kredensial atau role legacy sendiri SHALL gagal memberi akses pada model target.
7. **R23.7** WHILE sesi admin sudah melewati verifikasi tambahan dan masih valid menurut server THEN Dashboard Admin SHALL menyediakan **Lihat toko** yang membuka Beranda storefront di tab yang sama. Storefront SHALL menampilkan **Kembali ke Dashboard** pada header desktop dan di dalam menu mobile. Satu aktivasi tombol kembali SHALL membuka bagian Dashboard terakhir yang masih tersedia dan diizinkan pada sesi tersebut, tanpa mengulang kata sandi atau faktor. Jika tujuan belum ada, sudah tidak tersedia, atau tidak lagi diizinkan, sistem SHALL membuka **Ringkasan**.
8. **R23.8** WHEN admin mencoba kembali dari storefront atau membuka tautan langsung Dashboard setelah sesi admin kedaluwarsa THEN sistem SHALL menampilkan **Sesi admin berakhir. Masuk lagi untuk melanjutkan.** dan menjalankan alur Masuk Opsi A beserta verifikasi tambahan. Setelah keduanya berhasil, server SHALL membuka tujuan internal admin yang sah dan diizinkan atau **Ringkasan** bila tujuan tidak dapat dipulihkan. Selama pengguna tetap melihat toko tanpa mencoba kembali, storefront SHALL tetap dapat digunakan dan menghapus kontrol admin saat kedaluwarsa diketahui.
9. **R23.9** WHILE sesi belum terverifikasi, berakhir, dicabut, atau akun berhenti menjadi Pemilik Toko THEN storefront SHALL menggunakan navigasi biasa. Setelah logout atau serah terima, kontrol admin SHALL hilang dan akses langsung, riwayat browser serta permintaan API SHALL tetap tunduk pada guard R23.2. Navigasi toko dan pemeriksaan status dari storefront SHALL tidak mengubah aturan masa berlaku sesi R23.4.
10. **R23.10** WHEN template dipasang untuk beberapa toko THEN setiap toko SHALL memiliki pemasangan, domain dan penyimpanan terpisah, termasuk data, akun, faktor, sesi dan audit. Setiap pemasangan yang selesai diaktifkan SHALL memiliki tepat satu akun email terverifikasi **Pemilik Toko** sebagai satu-satunya akun admin aktif. Cakupan template mengecualikan akun staf, undangan staf, dan pengelolaan beberapa toko dalam satu pemasangan.
11. **R23.11** WHEN operator pemasangan yang berwenang menyiapkan toko baru THEN operator SHALL mencatat nama toko dan email Pemilik Toko di konfigurasi pemasangan. Template SHALL menerima email per pemasangan. Hanya pemegang email yang dikonfigurasi SHALL dapat mengaktifkan Pemilik Toko melalui setup terproteksi yang memverifikasi email dan mendaftarkan faktor perangkat. Sesudah aktivasi, pemilik SHALL dapat masuk Dashboard via R23.2 dan jalur klaim pertama SHALL tertutup, termasuk untuk permintaan ulang atau bersamaan.
12. **R23.12** WHEN Pemilik Toko secara sukarela menyerahkan akses THEN pemilik aktif SHALL memberikan konfirmasi dengan autentikasi ulang. Calon pemilik SHALL memverifikasi email dan menyiapkan kata sandi serta faktor terdaftar sebelum pengalihan. Sampai pengalihan berhasil, pemilik lama SHALL tetap aktif dan calon hanya punya akses persiapan. Pengalihan SHALL secara atomik mengganti satu pemilik dengan satu pemilik lain, mencabut seluruh sesi admin lama dan mencatat audit. Pemilik baru SHALL masuk melalui R23.2.
13. **R23.13** WHEN Pemilik Toko kehilangan perangkat faktor THEN sistem SHALL menggunakan jalur pemulihan untuk akun pemilik yang sama. Faktor cadangan yang masih terdaftar dapat dipakai melalui R23.2. Kehilangan semua faktor SHALL memerlukan bukti identitas independen dan otorisasi yang diaudit sebelum pendaftaran faktor pengganti, dengan pencabutan faktor/sesi lama dan pemberitahuan kepada pemilik. Reset kata sandi lewat email, akses CS, dan jalur klaim pertama SHALL gagal memberi pemulihan admin. Tanpa bukti dan otorisasi yang sah, akses admin SHALL tetap tertutup. Lihat OA2 untuk keputusan produksi.

## R24 — Identitas, Media, Penelusuran & Ringkasan Ulasan [MUST]

**User story.** Sebagai calon pembeli, saya ingin melihat pengalaman pembeli dengan konteks yang jelas dan dapat menulis ulasan sambil mengetahui nama yang akan tampil.

1. **R24.1** WHEN formulir **Tulis ulasan** dibuka THEN sistem SHALL menampilkan **Nama yang tampil** tanpa field edit. Server SHALL menetapkan nama profil saat pengiriman bagi pelanggan yang masuk, atau alias acak terpisah per ulasan tamu berformat **Anonim · FZ-7K4M** yang independen dari data pribadi. Badge **Pembelian terverifikasi** SHALL tampil hanya untuk produk yang tercantum pada pesanan lunas dengan kepemilikan yang bisa dibuktikan oleh server.
2. **R24.2** WHEN pengguna mengirim ulasan THEN sistem SHALL meminta tepat satu nilai bintang 1–5 dengan pilihan awal kosong, dan menerima topik, teks, dan foto sebagai isian opsional. Foto tamu SHALL masuk moderasi sebelum bisa dilihat publik, termasuk lewat URL dan galeri **Foto pembeli**. Ulasan bintang/teks yang diterima dapat langsung tampil tanpa fotonya. Galeri SHALL hanya menampilkan foto yang lolos aturan publikasi.
3. **R24.3** WHEN filter ulasan berubah THEN sistem SHALL menggabungkan filter media **Dengan foto**, nilai bintang, dan topik **Kualitas barang**, **Pelayanan penjual**, **Kemasan barang**, **Sesuai deskripsi**, atau **Pengiriman**. Sistem SHALL menampilkan jumlah hasil yang cocok, termasuk 0, dan menyediakan **Reset filter**. Filter media SHALL menghitung foto publik saja.
4. **R24.4** WHEN pengguna memilih urutan THEN daftar SHALL mendukung **Paling membantu**, **Terbaru**, **Rating tertinggi**, dan **Rating terendah**. Aksi **Membantu** SHALL menambah maksimal satu suara aktif per ulasan dan pemilih, dapat dibatalkan, serta menjaga jumlah saat permintaan diulang. Urutan **Paling membantu** SHALL memakai **Terbaru** saat kandidat belum memiliki suara dan untuk pemecah seri.
5. **R24.5** WHEN produk memiliki ulasan publik berbintang valid THEN sistem SHALL menampilkan rata-rata 1 desimal, jumlah ulasan, **Persentase ulasan berbintang 4–5**, dan **Kategori kepuasan** sebagai label terpisah. Persentase SHALL dihitung dari jumlah ulasan publik bintang 4–5 dibagi semua ulasan publik bintang 1–5 pada produk, dikali 100, dibulatkan ke bilangan bulat terdekat (0,5 ke atas), lalu dipetakan memakai angka yang sama dengan tampilan. Filter SHALL mengubah daftar dan jumlah hasil saja. Produk tanpa ulasan publik valid SHALL menampilkan **Belum ada ulasan** dan menyembunyikan rata-rata, persentase dan kategori. Data lama mengikuti aturan publikasi, identitas, dan bukti pembelian di desain §15.3.

| Persentase tampil | Kategori kepuasan |
|---|---|
| 90–100% | Sangat puas |
| 70–89% | Puas |
| 55–69% | Cukup puas |
| 40–54% | Tidak puas |
| 30–39% | Mengecewakan |
| 0–29% | Sangat mengecewakan |

## R25 — Wishlist [MUST]

**User story.** Sebagai pembeli, saya ingin mudah mengenali dan membatalkan penyimpanan produk.

1. **R25.1** WHEN produk disimpan atau dihapus dari wishlist THEN kartu produk, PDP, dan daftar tersimpan SHALL menggunakan status yang sama. Ikon outline SHALL menjadi hati merah solid ketika tersimpan, dengan animasi simpan ≤ 200 ms. Penghapusan SHALL mengembalikan outline dan mengeluarkan produk dari daftar tersimpan. Nama aksi, `aria-pressed`, dan pengumuman status SHALL mengikuti hasil aksi. Bila perangkat memilih reduced motion, perubahan status SHALL tampil seketika tanpa animasi.

## R26 — Lihat Cepat dari Kartu Produk [MUST]

**User story.** Sebagai pembeli, saya ingin memeriksa dan memilih varian dari daftar produk tanpa kehilangan tempat saya.

1. **R26.1** WHEN **Lihat cepat** di kartu diaktifkan THEN sistem SHALL membuka dialog desktop atau panel bawah mobile, termasuk untuk produk habis, dengan foto, harga, varian, stok, **Tambah ke keranjang** dan **Lihat detail lengkap**. Aksi harus dapat digunakan dengan keyboard dan sentuh. Gambar dan nama produk SHALL tetap menautkan ke PDP.
2. **R26.2** WHEN **Tambah ke keranjang** ditekan THEN sistem SHALL memvalidasi pilihan varian yang wajib dan stok yang dapat dijual. Pilihan belum lengkap atau stok berubah SHALL memunculkan pesan yang dapat ditindaklanjuti tanpa menutup panel atau memindahkan rute. Penambahan sukses SHALL memperbarui keranjang sekali dan mengumumkannya tanpa berpindah ke checkout.
3. **R26.3** WHEN panel ditutup tanpa navigasi THEN sistem SHALL memulihkan posisi gulir, filter, urutan/paginasi, dan fokus ke pemicu atau padanan logis jika pemicu hilang. Fokus SHALL tetap di dalam panel selama terbuka, dengan **Tutup** dan Escape yang bisa digunakan.

## R27 — Galeri Foto Detail [MUST]

**User story.** Sebagai pembeli, saya ingin melihat detail foto produk pada ukuran layar penuh dengan kontrol yang bisa saya gunakan.

1. **R27.1** WHEN foto PDP diklik, ditap atau diaktifkan lewat keyboard THEN galeri layar penuh SHALL dibuka pada foto aktif dengan thumbnail foto detail. Mobile SHALL mendukung swipe dan pinch. Semua perangkat SHALL menyediakan kontrol sebelumnya/berikutnya, perbesar/perkecil, reset zoom dan tutup yang berlabel, keyboard, indikator posisi dan pemulihan fokus. Kontrol tetangga dan area sentuh SHALL mengikuti R20.2/R20.9.

## Keputusan Terbuka Draft Opsi A (review pemilik)

| ID | Usulan dan hal yang perlu diputuskan |
|---|---|
| OA1 | Setujui durasi sesi/tautan dan kebijakan pelanggan lama. Usulan meminta verifikasi email pada login pertama pascamigrasi bila belum ada bukti terdahulu. Tinjau dampak akses akun dan kesiapan pengiriman email. |
| OA2 | Disetujui untuk spec: satu pemasangan per toko, satu Pemilik Toko terverifikasi dan setup oleh operator berwenang. Metode Masuk tetap mengikuti R23.2. Item 46 mengotorisasi fondasi Vercel dan Supabase beserta verifikasi fixture. Keputusan produksi: penugasan operator dan mekanisme otorisasinya, alamat email pemilik yang disahkan, penerimaan store transaksional dan integrasi akses data, domain/origin/RP ID tiap pemasangan, penyedia dan sender email, bukti identitas dan kustodian untuk recovery tanpa faktor, cadangan faktor, serta pemetaan aktual, jadwal dan persetujuan cutover legacy. Lihat design §15.2.3 untuk tahapan penerimaan. |
| OA3 | Setujui bukti yang dapat menautkan pesanan tamu, perlakuan nama/badge lama, pemilik antrean moderasi, SLA/retensi foto, dan pemilih Membantu per perangkat. |
| OA4 | Setujui batas unggah, aturan tabrakan kuantitas saat merge, dan perlakuan produk habis di Lihat cepat. Keputusan hover zoom PDP tercatat pada Item 62. |

## Open Decisions (asumsi default — mohon dikonfirmasi)

| ID | Keputusan | Asumsi default di spec |
|---|---|---|
| D1 | Ambang free ongkir | Dikonfigurasi di `site_settings` (`free_shipping_threshold`, `free_shipping_enabled`); nilai awal ditentukan klien dan dapat diubah dari Admin Settings (dokumen menyebut Rp 250.000 sebagai nilai awal contoh, bukan fakta permanen) |
| D2 | Kebijakan tukar ukuran (mis. 7 hari) | **Fitur dapat dimatikan** via `site_settings` (`exchange_policy_enabled`, `exchange_policy_days`, `exchange_policy_summary`, `exchange_policy_terms`); badge PDP hanya tampil bila diaktifkan |
| D3 | Penyedia tarif kurir & data area | Lewat adapter `ShippingProvider` (kandidat Biteship / RajaOngkir) dengan pilihan penyedia dikonfigurasi di `site_settings`; MVP/staging memakai mock adapter `IndonesiaShippingProvider` |
| D4 | Notifikasi WhatsApp otomatis | Pasca-MVP; MVP: halaman sukses + tombol pre-filled `wa.me` di Admin Orders & CS + Track Order |
| D5 | COD | Tidak tersedia di MVP; jawaban FAQ disesuaikan |
| D6 | Biaya admin gateway | Dimasukkan ke harga/total sejak keranjang atau ditanggung toko (tidak boleh muncul belakangan) |
| D7 | Konten ulasan & komentar live | Daftar ulasan & rating rata-rata hanya ditampilkan saat ada ulasan nyata (`count > 0`, bukan diisi dummy); formulir tulis ulasan/komentar langsung di PDP (`POST /api/products/:id/reviews`) selalu tersedia untuk tamu & pengguna masuk agar ulasan nyata dapat masuk secara langsung |

## Di Luar Cakupan
- Storefront: AR try-on, gamifikasi/roda diskon, sosial feed, poin loyalitas bertingkat, chatbot AI, aplikasi native.
- Admin: SaaS multi-tenant, akun/undangan staf, modul CRM, Mail, Chat, Files, Kanban, Calendar, Wizard, Dev Tools (Roadmap, Feature Flags, Deployments, Sprints, Changelog), serta menu Finance/Billing/Invoices terpisah di sidebar.

---

## R28 — Audit Fazch-New UI & Alur Item 41 [MUST]

Menindaklanjuti audit UI/UX Fazch-New (Item 41) dengan tetap mempertahankan palet monokrom editorial FAZCH (`design.md §2`), navbar, pola aksesibilitas (`R20.2`, `R20.9`), validasi, guard perubahan belum disimpan (`R22.10`), dan otorisasi Pemilik Toko (`R23`).

1. **R28.1 (PDP Ulasan — Topik Otomatis Server & Tata Letak)**
   - Formulir **Tulis ulasan** SHALL NOT menampilkan pilihan topik manual.
   - Server `POST /api/products/:id/reviews` SHALL menetapkan nol atau lebih dari lima topik kanonik (**Kualitas barang**, **Pelayanan penjual**, **Kemasan barang**, **Sesuai deskripsi**, **Pengiriman**) secara lokal dan deterministik dari frasa/konteks Bahasa Indonesia dalam teks ulasan (`body`) tanpa layanan AI eksternal; pembahasan negatif tetap dipetakan ke topik yang relevan, sedangkan teks kosong atau tidak yakin mendapat daftar topik kosong (`[]`) dan tetap tampil pada filter **Semua ulasan**.
   - Kontrak request SHALL mengabaikan topik manual yang dikirim klien (jangan mempercayai topik manual baru) sambil tetap menolak field terlarang dan menjaga kompatibilitas data ulasan lama yang sah.
   - Moderasi foto, ringkasan rating global, pengurutan, jumlah hasil dan **Reset filter**, badge **Pembelian terverifikasi**, suara **Membantu**, alias anonim, serta kombinasi filter AND/OR (R24) SHALL dipertahankan.
   - Tata letak ulasan mengikuti pola penempatan yang disetujui: ringkasan ulasan di bagian atas; pada desktop (`≥ 1024 px`), area filter terpisah di sisi kiri dari daftar ulasan di kanan; pada mobile (`< 1024 px`), satu tombol pemicu **Filter** (`≥ 44×44 px`) membuka panel filter agar daftar tetap lega.

2. **R28.2 (Wishlist — Alur Tamu ke Masuk, Simpan Idempoten & Privasi)**
   - Ikon wishlist pada kartu produk dan PDP SHALL tetap terlihat bagi tamu.
   - WHEN tamu mengaktifkan ikon wishlist THEN sistem SHALL mengarahkan ke `/masuk` dengan tujuan kembali ke halaman asal (`next`, termasuk filter/anchor yang didukung) dan parameter produk target tanpa menyimpan produk sebelum autentikasi berhasil.
   - WHEN autentikasi pelanggan berhasil THEN sistem SHALL menyimpan produk target tepat sekali secara idempoten ke wishlist akun, menyinkronkannya, dan mengembalikan pengguna ke halaman asal yang didukung.
   - WHEN autentikasi dibatalkan, ditinggalkan, gagal, email belum terverifikasi, atau memerlukan tantangan admin THEN produk target SHALL NOT disimpan.
   - State hati merah `#C62828` (R25.1), sinkron akun, pembersihan state saat keluar, dan penggabungan aman data wishlist lokal lama (`fazch:v1:wishlist`) saat login tetap dipertahankan. Halaman `/privasi` (R19.9) SHALL menjelaskan bahwa wishlist baru tersimpan di akun setelah Masuk sedangkan data lokal lama tetap aman digabungkan atau dihapus lewat kontrol perangkat.

3. **R28.3 (Footer & Peta Lokasi Kontak)**
   - Footer SHALL NOT menampilkan badge/tautan **Admin**; jalur Dashboard pemilik tetap tersedia melalui `/masuk`, `/admin`, `/admin/kembali`, dan kontrol header **Kembali ke Dashboard**.
   - Kartu lokasi pada `/kontak` SHALL menampilkan peta tertanam di dalam kartu dengan tombol **Buka Google Maps** tetap berada di dalam kartu, hanya berdasarkan lokasi toko yang sudah dikonfigurasi (`contactMapUrl` / `contactAddress`) tanpa menebak lokasi dan tanpa meminta kunci API produksi.
   - Sumber embed peta dan tautan eksternal SHALL divalidasi (`https:` dan domain Google Maps yang diizinkan); apabila lokasi belum dikonfigurasi, URL tidak valid, atau peta tidak tersedia/offline, kartu SHALL menampilkan fallback alamat dan tautan aman secara bersih.

4. **R28.4 (Admin Katalog — Toggle Daftar / Kartu)**
   - Halaman **Produk**, **Paket Hemat**, dan **Kategori** di Admin SHALL masing-masing menyediakan toggle tampilan **Daftar** / **Kartu** (`≥ 44×44 px`).
   - Tampilan **Daftar** mempertahankan baris horizontal dan seluruh aksi yang ada.
   - Tampilan **Kartu** mengikuti pola kartu katalog FAZCH dalam grid **4 kolom** pada desktop saat ruang cukup dan responsif tanpa overflow horizontal, menampilkan informasi utama serta akses ke aksi dan form yang ada.
   - Pencarian, filter, dan state form/stok tetap dipertahankan saat berganti tampilan; toggle tidak mengubah data.

5. **R28.5 (Admin Konten — Daftar Ringkas & Editor Bertahap Fokus)**
   - Halaman **Hero & Banner**, **Inspirasi Gaya**, dan **Artikel Blog** di Admin SHALL dibuka sebagai daftar ringkas (thumbnail, judul, status, aksi existing), dan editor fokus dibuka hanya lewat **Tambah** atau **Ubah**.
   - Editor SHALL menggunakan alur bertahap yang benar-benar memandu fokus dengan hanya menampilkan kontrol relevan pada tahap aktif (bukan beberapa panel paralel sekaligus), tombol **Lanjut**, **Kembali** (kembali ke tahap sebelumnya tanpa kehilangan isian), **Batal** / **Kembali ke Daftar**, serta tombol **Simpan** yang jelas dan mudah dijangkau (sticky di mobile):
     - **Hero & Banner:** pilih posisi tayang → unggah/potong media (`16:9` / `4:3`, gambar & video MP4/WebM) → isi teks & pratinjau teks-di-atas-media (serta *Pengaturan Lanjutan*) → Simpan Banner.
     - **Inspirasi Gaya:** unggah/potong media (`5:7` / `4:3`) & lihat preview → tandai produk & isi rincian (judul, keterangan, *Pengaturan Lanjutan*) → Simpan Inspirasi Gaya.
     - **Artikel Blog:** tulis judul & isi artikel dengan toolbar format (dan pratinjau sesuai kebutuhan) → sampul (`16:9`), ringkasan, topik & status **Draf** / **Terjadwal** / **Terbit** (pratinjau sesuai kebutuhan & *Pengaturan Lanjutan*) → Simpan Artikel.
   - Editor SHALL memvalidasi kolom wajib pada tahap aktif sebelum lanjut maupun saat simpan, mempertahankan seluruh field, tipe/rasio media, komponen (`AdminMediaUploader`, `ImageCropModal`, `VideoBannerMedia`, `SafeMarkdown`, `AdvancedSettingsAccordion`), serta exit dirty guard (R22.10).

6. **R28.6 (Shell Admin — Sub-Navbar Kontekstual Desktop & Drawer Mobile)**
   - Pada desktop (`≥ 1024 px`), shell Admin SHALL menempatkan **navbar utama** paling kiri, langsung bersebelahan dengan **sub-navbar kontekstual** di kanannya, lalu konten; sub-navbar terintegrasi ke shell setinggi navbar utama (bukan kartu di dalam konten dan bukan menempel di kanan halaman), mengikuti kondisi *collapse* navbar utama, tetap terjaga saat konten panjang digulir (*sticky* tinggi penuh), dan aman pada lebar sempit (`1024 px`).
   - Pada mobile (`< 1024 px`), subbagian kontekstual SHALL ditempatkan di dalam **drawer navigasi utama** yang sudah ada tanpa kontrol subnav terpisah di dalam konten.
   - **Pengaturan Toko** SHALL berisi empat subbagian existing: **Toko & Ongkir**, **Pengumuman & Bahan**, **Tanya Jawab**, dan **Akses Pemilik**.
   - **Hero & Banner** SHALL memindahkan navigasi antarsubhalaman slot (**Hero Utama**, **Banner Promo**, **Kartu Kategori**) ke sub-navbar kontekstual shell (dan drawer mobile), terpisah dari pilihan posisi tayang di dalam form editor; sedangkan filter, status, pilihan **Daftar/Kartu/Cari**, langkah editor, dan tombol aksi di seluruh Admin tetap lokal.
   - Sistem SHALL mempertahankan URL / deep link (`/admin?tab=...`, `&bagian=...`, `/admin?tab=settings#akses-pemilik`), navigasi keyboard (`ArrowUp`/`ArrowDown`/`Home`/`End`), target sentuh `≥ 44×44 px`, manajemen fokus, dan guard perubahan belum disimpan (`confirmDiscard`) ketika berpindah subbagian maupun halaman.
### Koreksi defensif Item 46

- R23.3 berlaku juga ketika penyimpanan delivery reset gagal. Respons publik untuk alamat valid tetap generik dan transaksi token serta outbox dibatalkan bersama.
- R23.6 mensyaratkan persiapan terisolasi sebelum cutover. Cutover hanya boleh menutup akses legacy setelah verifikasi email, pembuktian faktor, pemetaan terhadap inventaris DB terkini, dan audit yang merujuk persetujuan. ID profil dan pesanan lama dipertahankan. Bukti hilang atau berubah harus membatalkan seluruh cutover.
- R23.10 hanya memublikasikan nama toko dari binding hosted pada bootstrap. Konfigurasi privat pemasangan tetap privat.
- Mutasi commerce hosted hanya boleh melaporkan sukses setelah commit atomik. Sampai adapter transaksi yang mengunci reservasi stok lintas instance tersedia, kandidat hosted menolak mutasi commerce dan aktivasi produksi tetap tertahan. Checkout lokal tetap mengikuti R23.1.

### Item 57 ? keputusan R23 dan R27
- Sesi pemilik terverifikasi mendapat Kembali ke Dashboard dan Keluar langsung di header desktop atau menu mobile. Profil tetap untuk pelanggan.
- Dalam mode pemilik, satu Masuk mengikuti peran dari server dan faktor kedua R23.2. Tetap masuk hanya untuk pelanggan sesuai R23.4.
- Lupa kata sandi membuka halaman khusus /masuk?mode=reset dengan pesan generik, tautan sekali pakai 30 menit dan jalan kembali ke Masuk. Legacy tetap memakai akses admin terpisah tanpa menawarkan reset atau persistensi R23 sebelum cutover.
- R27.1 berlaku lewat klik, tap dan keyboard dengan kontrol galeri desktop/mobile. Tidak ada zoom hover tambahan.

## Item 62 (menggantikan syarat masuk ulang R23.5)
Menggantikan Item 58/59. Katalog dan Lihat cepat tanpa popup hover. Pada foto utama PDP, mouse presisi menampilkan lensa bundar mengikuti kursor hingga tepi untuk foto dan varian aktif. Tutup saat keluar, Escape, scroll atau kehilangan fokus. Tanpa animasi tambahan maupun hover sentuh. Tap, klik dan keyboard membuka galeri R27.1 dan memulihkan fokus serta posisi saat ditutup.

Pendaftaran Nama, Email, Kata Sandi. Tautan valid sekali pakai 24 jam mengaktifkan akun dan membuka Akun Saya dengan sesi onboarding tanpa bukti OTP. Setiap login pelanggan berikutnya memerlukan sandi dan OTP email enam digit sebelum sesi R23.4. Pertahankan R23.1-4, MFA pemilik dan akses Admin lama hingga acceptance.

## Item 63 — Target rilis login satu pintu dan OTP pelanggan

- Uji pengembangan dan penerimaan fitur dilakukan lokal, dengan data sintetis, database lokal, email uji dan simulasi pembayaran. Jangan membuat atau memakai proyek Auth Staging sebagai tahap rilis fitur ini.
- Satu-satunya target rilis adalah repository GitHub `Pradeadg/Fazch-New` branch `main` dan proyek production Vercel `pradea/fazchnew` di `https://fazchnew.vercel.app`, dengan proyek Supabase produksi Fazch New yang sudah ada.
- Pertahankan alur pendaftaran, sesi onboarding, OTP pelanggan, ingat perangkat, MFA Owner, dan kompatibilitas checkout serta Admin lama sesuai Item 62 dan R23. Publikasi spec atau deployment yang belum mengaktifkan fitur tidak menggantikan persetujuan aktivasi maupun bukti penerimaan.
