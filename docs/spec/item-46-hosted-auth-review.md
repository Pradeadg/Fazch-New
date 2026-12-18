# Item 46 — kesiapan login Admin di Vercel

| Revisi | SHA |
|---|---|
| Baseline glassfish | `9f5de92` |
| Commit khusus spesifikasi | `5acbcad1e4c6f90f999e20ec924e37da2103b362` |
| Implementasi dan fixture | `af6b376459e00328ef0ea5c78b170db380361683` |

## Ruang lingkup yang dapat ditinjau

- Alur **Masuk → verifikasi faktor → Dashboard** memakai frontend R23 yang sudah ada. Handler Vercel hanya menyajikan shell Dashboard setelah guard memeriksa sesi, faktor, pemilik aktif, dan tujuan. Setup operator, verifikasi email, reset, rotasi/revokasi sesi, persiapan calon, konfirmasi transfer, serta recovery akun yang sama memakai snapshot auth dari Postgres. Role akun warisan tidak memberi hak admin.
- Satu proyek Supabase khusus per toko memiliki satu baris konfigurasi privat dan satu penetapan pemilik setelah aktivasi. Role `fazch_auth_runtime` memakai TLS, RLS, dan akses kolom terbatas. Baris auth dikunci per permintaan yang memerlukan keputusan autentikasi. Hasil HTTP dan cookie baru keluar setelah commit. Akses API admin ke data toko juga memeriksa kredensial commerce dan pembacaan data Supabase. Perubahan ini mempertahankan adapter checkout dan preview lokal.
- Host permintaan harus cocok dengan domain HTTPS kanonik, dengan RP ID sama dengan hostname. Mutasi berautentikasi harus membawa Origin kanonik. Cookie hosted terikat ke host dengan atribut `Secure`, `HttpOnly`, `SameSite=Lax`, dan path `/`. Email dibangun dari origin yang dikonfigurasi. [Vercel request headers](https://vercel.com/docs/headers/request-headers)
- Token atau grant dan outbox terenkripsi commit bersama. Endpoint worker `POST /api/operator/mail/drain` membutuhkan bearer terpisah serta Origin kanonik. Satu pemanggilan mengambil satu pesan dengan lease. Percobaan ulang menggunakan ID idempotensi tetap dan berhenti ketika jatah percobaan atau masa berlaku habis. Resend adalah adapter kandidat. Hasil `sent` menunjukkan penerimaan oleh provider. [Resend email API](https://resend.com/features/email-api)
- `supabase/migrations/20261217_hosted_auth.sql` menyiapkan skema privat. `supabase/cutover/hosted_auth_close_legacy.sql` terpisah dari direktori migrasi. Di fixture, skrip kedua menutup `public.is_admin()`, melindungi kolom profil legacy, dan membuka gate DB. Aplikasi menutup akses hosted saat konfigurasi tidak lengkap, binding toko tidak cocok, atau fungsi admin lama kembali aktif.

## Verifikasi lokal

| Pemeriksaan | Hasil |
|---|---|
| `npm run lint` dan `npm run build` | Lulus. Build mencakup bundle Vercel yang dilacak Git. |
| `npm test` dengan PostgreSQL 17.9 sementara | 52 lulus. Dua cluster loopback berisi fixture sintetis. Dua instance Express memakai pool independen pada toko A, dan toko B memakai DB serta binding yang berbeda. |
| Transaksi hosted dalam `npm test` | Lulus. Aktivasi, verifikasi email, reset, dan transfer paralel masing-masing hanya menghasilkan satu commit yang sah. Uji juga mencakup pembatalan atomik bila outbox gagal ditulis, sesi/role lama, recovery, kebocoran izin RLS, replay lintas toko, konfigurasi kosong, host/origin/RP ID, cookie, dan checkout tamu. |
| Adapter email dalam `npm test` | Lulus. Transport fixture menguji request Resend, kelas kegagalan, antrean terenkripsi, lease bersamaan, retry, dan ID idempotensi. |
| `npm run test:auth` | 9 lulus. Chromium lokal menguji WebAuthn virtual, TOTP, verifikasi/reset, checkout tamu, transfer, recovery, dan regresi storefront. |
| `npm run test:checkout` | 3 lulus. |
| `npm run test:mobile-layout` | 11 lulus. |
| `npm run test:audit41` | 5 lulus, termasuk editor Dasbor dan simulasi round-trip Supabase untuk jadwal konten. |

Untuk mengulang fixture Postgres, arahkan `FAZCH_TEST_PG_BIN` ke direktori `bin` PostgreSQL 17+ yang memuat `initdb` dan `pg_ctl`, lalu jalankan `npm test`. Fixture membuat dan menghentikan dua cluster sementara di loopback. Tanpa direktori `bin`, satu skenario integrasi hosted dilaporkan sebagai skip dan uji konfigurasi serta transport tetap berjalan.

## Batas kesiapan dan keputusan OA2

- **NOT RUN** pada Vercel/Supabase staging yang diotorisasi. Verifikasi yang tersisa mencakup rewrite dan cookie di domain HTTPS aktual, TLS pooler dan role runtime, reload skema PostgREST dan akses `service_role`, pengiriman Resend nyata dari sender terverifikasi, passkey perangkat fisik, dan uji beban lock/pool. Fixture menguji skema PostgreSQL dan mensimulasikan bagian Supabase Auth/Storage yang diperlukan migrasi. [Koneksi Supabase Postgres](https://supabase.com/docs/guides/database/connecting-to-postgres)
- Pemilik perlu menyetujui domain/RP ID, email pemilik yang dibuktikan, operator setup dan pemegang otorisasi recovery, bukti identitas independen dan cadangan faktor, serta provider, sender dan eksekusi worker. `FAZCH_AUTH_RECOVERY_DIGEST` membuka perintah recovery hosted hanya setelah kewenangan tersebut ditetapkan. Prosedur fixture memakai satu referensi bukti dan dua referensi persetujuan.
- Pemetaan akun dan pesanan legacy nyata memerlukan inventaris, persetujuan pemilik dan validasi identitas per pemasangan. Suite lokal mensimulasikan pemetaan legacy dan fixture hosted membuktikan penutupan akses SQL. Setup hosted saat ini melayani pemasangan bersih. Pesanan akun hosted ditautkan dengan ID akun. Jalur pelacakan tamu tetap memakai nomor pesanan dan telepon.
- Cutover aktual memerlukan persetujuan tersendiri setelah penerimaan staging. Operator menyelesaikan pemetaan dan memverifikasi cadangan serta prosedur pemulihan sebelum membuka gate. Pada rollback, tahan akses hosted dengan menonaktifkan `FAZCH_HOSTED_AUTH` atau menutup gate DB, lalu validasi pemilik dan faktor sebelum membuka akses kembali. Pertahankan penutupan bootstrap legacy.

Seluruh perubahan berada di branch kerja lokal. Verifikasi memakai fixture dan direktori sementara. Tidak ada push, merge, deployment, perubahan live database/Vercel, atau penggantian akses produksi.

## Runbook koreksi defensif

Bagian ini menggantikan prosedur setup, cutover, rollback dan status email pada laporan awal di atas. Jalankan hanya pada fixture atau lingkungan yang disetujui untuk tahap terkait. Kandidat Vercel menerima konfigurasi hosted pada Preview. Aktivasi produksi membutuhkan penyelesaian transaksi commerce, penerimaan staging dan persetujuan OA2.

### Persiapan pemilik

1. Custodian DB menerapkan migrasi auth dan readiness, memeriksa binding tunggal serta cadangan, lalu mencatat inventaris profil dengan `role = 'admin'` atau ID `admin-root`, termasuk keberadaan key `admin_credential`. Periksa juga jalur admin dan kredensial deployment lama, keterkaitan akun/pesanan dan prosedur pemulihan. Catat hasil dan referensi persetujuan dari pemilik. Migrasi readiness tidak memberikan bukti baru untuk gate yang dibuat skrip lama. Pemasangan yang sudah memakai gate lama memerlukan peninjauan data sebelum pemulihan.
2. Untuk pemasangan yang belum pernah cutover, custodian mengatur `setup_preparation_open = true` pada binding yang disetujui. `legacy_closed_at` dan `legacy_retired_at` harus kosong. Di fase ini, hanya endpoint persiapan dan worker mail yang diterima oleh auth hosted. Jalur admin lama tetap tersedia dan Dashboard hosted masih tertutup.
3. Operator mengirim `POST /api/operator/setup` dengan `name`, `email` dan `legacy` berisi `ids` sesuai inventaris, `bootstrap` berupa boolean, dan `approval` berupa referensi yang disetujui. Sertakan `profileId` bila alamat tujuan sudah punya satu profil legacy yang cocok, agar akun hosted memakai ID yang sama. Pemasangan bersih memakai daftar kosong dan `bootstrap: false`. Profil dengan email ambigu atau konflik ID harus diselesaikan sebelum penutupan. Cocokkan juga pesanan yang memakai alias seperti `auth_user_id` berbeda dari ID profil. Rekonsiliasi alias dan migrasi login pelanggan legacy lainnya memerlukan keputusan data terpisah.
4. Respons `202 queued` mengonfirmasi penyimpanan antrean. Worker berotorisasi mengirim undangan, calon membuktikan kepemilikan email lewat tautan, membuktikan atau menetapkan kata sandi, lalu membuktikan faktor. Verifikasi persiapan selesai, faktor cadangan dan jalur pemulihan sesuai OA2. Audit `legacy_owner_prepared` merekam identitas, referensi persetujuan, inventaris dan profil yang dipilih. Bukti persiapan disimpan privat tanpa mengaktifkan akun pemilik. Operator dapat mengulang persiapan lengkap dengan referensi persetujuan baru sebelum cutover bila pemetaan perlu diperbaiki.

### Cutover

1. Hentikan ingress write dan akses admin deployment legacy, termasuk jalur langsung yang relevan, lalu tunggu request lama dan worker pengiriman yang sudah berjalan sesuai prosedur drain. Tutup akses ke deployment dan kredensial bootstrap lama sesuai OA2. Siapkan perbandingan profil, pesanan, item pesanan dan relasi akun sebelum/sesudah. Konfirmasi persetujuan khusus cutover.
2. Jalankan `supabase/cutover/hosted_auth_close_legacy.sql` sebagai custodian DB. SQL mengunci state dan inventaris, memastikan persiapan dan mapping masih cocok, memasang tepat satu owner, membersihkan otorisasi hosted sebelum aktivasi, menonaktifkan role dan bootstrap legacy, serta mengikat audit dan gate dalam satu commit. Jika bukti atau inventaris berubah, rollback transaksi dan tinjau kembali pemetaan. Profil, kata sandi profil legacy yang tersimpan dan data pesanan tetap berada di tempatnya. Pengguna legacy kehilangan hak admin melalui SQL dan hosted auth.
3. Uji Masuk dan faktor pemilik melalui pemasangan yang benar. Verifikasi audit `legacy_owner_mapped`, data akun/pesanan tetap terhubung, akses langsung legacy ditolak, dan route verifikasi dasar bekerja. Pertahankan akses produksi tertutup sampai seluruh gate penerimaan terpenuhi.

### Drain dan rollback

1. Tutup ingress admin, operator, enrollment, serta endpoint delivery di lapisan routing untuk semua instance. Hentikan semua jadwal dan retry worker. Bila perlu, tutup penerimaan hosted dengan menonaktifkan `FAZCH_HOSTED_AUTH` atau mengosongkan `legacy_closed_at` pada binding. Catat waktu penutupan. Gate menghentikan keputusan baru dan scope DB runtime setelah penutupan. Request yang sudah lolos dan mail yang sudah diklaim masih dapat selesai.
2. Tunggu sampai request yang masuk sebelum penutupan selesai pada seluruh instance, transaksi runtime selesai di PostgreSQL, dan worker/provider menyelesaikan klaim yang sedang berjalan. Tinjau log request, status lease dan hasil provider. Lease satu menit adalah waktu maksimal sebelum pesan dapat diklaim ulang. Lease bukan konfirmasi delivery. Jika status provider tidak pasti, rekonsiliasi dengan ID idempotensi dan anggap link lama bisa tiba setelah ingress ditutup.
3. Dengan ingress dan worker tertahan, custodian memverifikasi satu owner dan audit, mencabut sesi dan grant yang berisiko, menghapus pesan yang tautannya dicabut dan memeriksa faktor atau jalur pemulihan yang disetujui. Biarkan `legacy_retired_at` terisi, persiapan tertutup, `public.is_admin()` mengembalikan false serta izin profil terbatas. Jika email/faktor/pemulihan belum tervalidasi, pertahankan gate tertutup.
4. Setelah persetujuan pemulihan, custodian membuka kembali `legacy_closed_at` hanya pada binding yang sudah punya bukti retirement dan telah ditinjau. Buka ingress secara bertahap. Buktikan cookie lama ditolak dan pemilik dapat masuk menggunakan kata sandi dan faktor. Jalankan worker kembali setelah memeriksa outbox dan sumber pemantauan. Gunakan pemulihan maju bila data tetap konsisten.

### Delivery dan batas commerce

- Worker mengirim maksimal satu payload per panggilan. Status `sent` berasal dari penerimaan provider. Kegagalan terminal dan kedaluwarsa membuang payload dan menambah total harian UTC di `fazch_auth.mail_failure` berdasarkan kode alasan. Tabel tidak mencatat alamat, token atau ID pesan. Pantau total dan keterlambatan antrean melalui custodian yang disetujui. Worker terjadwal, sender, alert, penyimpanan log dan penanganan kasus recovery nyata mengikuti OA2.
- Respons reset alamat valid tetap generik jika penyimpanan outbox gagal. Savepoint membatalkan perubahan tautan dan email bersama sambil mempertahankan penghitung rate limit yang sama.
- Kandidat ini terbatas pada staging autentikasi terisolasi dengan data sintetis dan commerce read-only setelah persetujuan. Gate HTTP 503 menahan checkout tamu, notifikasi pembayaran, review, unggahan terkait dan perubahan admin sebelum panggilan provider atau penulisan snapshot. Pembacaan commerce memakai status, event dan stok dari snapshot penyimpanan tanpa sweep. Jauhkan traffic checkout dan webhook aktif dari kandidat.
- Penulisan commerce atomik menunggu keputusan pemilik atas perluasan scope. Penerimaan staging commerce fungsional membutuhkan commit order, item, event pembayaran dan stok lintas instance, expiry sekaligus pelepasan reservasi, penanganan kegagalan serta replay webhook idempoten. Pending payment lama membutuhkan drain webhook dan rekonsiliasi sebelum pengalihan. Checkout dan expiry lokal tetap memakai adapter lokal.
