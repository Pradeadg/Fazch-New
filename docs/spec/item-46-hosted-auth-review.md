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
