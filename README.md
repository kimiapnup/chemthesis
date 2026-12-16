# ChemThesis — Pembimbing & Penguji Tugas Akhir

Jurusan Teknik Kimia PNUP · Prodi Analisis Kimia, TKI, TRKB

Tampilan aplikasi dibuka dari **GitHub Pages**. Data tersimpan di **Google Sheets**, dan logikanya berjalan di **Google Apps Script**.

```
Browser ──► GitHub Pages (index.html)
              │  fetch POST {fn, args}
              ▼
        Apps Script Web App (/exec)  ──►  Google Sheets (database)
```

## Alur singkat

1. **Koordinator** menetapkan daftar pembimbing beserta kuotanya, lalu memilih mode pembentukan kelompok dan batas pengajuan per periode (tab *Pembimbing & Tim*).
2. **Mahasiswa** (login NIM + PIN) membentuk kelompok berisi 1–2 orang. Anggota ke-2 harus menerima undangan. Mahasiswa mengisi judul sementara dan 3 pilihan pembimbing.
3. **Ketua kelas** memeriksa rekap kelasnya, mengembalikan kelompok yang perlu diperbaiki, lalu menekan **Ajukan kelas**.
4. **Koordinator** menetapkan pembimbing di tab *Pengajuan*, dengan klik pilihan 1/2/3 atau **Tetapkan otomatis**.
5. **Bimbingan:** logbook dan progres tahapan diisi mahasiswa lalu diparaf/disetujui pembimbing. Perubahan judul tercatat otomatis.
6. **Koordinator** menetapkan tim penguji dan jadwal langsung di tab *Penjadwalan*, tanpa pengajuan.

Mode lain, yaitu kelompok dibentuk koordinator lewat tempel Excel, tetap tersedia per periode.

### Unggah & unduh Excel

Setiap tombol berwarna emas membuka jendela Excel: **Unduh template** (berisi lembar Petunjuk & Referensi), **Unduh berisi data saat ini**, lalu **Unggah** file yang sudah diisi. Data dicek per baris sebelum disimpan.

| Role | Template |
|---|---|
| Admin & Koordinator | Mahasiswa & Kelompok · Dosen · Penetapan Pembimbing & Kuota · Jadwal & Tim Penguji · Akun |
| Ketua Kelas | Usulan Kelompok Kelas |
| Mahasiswa | Logbook Bimbingan |
| Dosen | Unduh rekap bimbingan & jadwal menguji |

Fitur Excel memakai pustaka SheetJS dari `cdnjs.cloudflare.com`, jadi perangkat pengguna perlu terhubung ke internet. Unduhan paling lancar bila aplikasi dibuka dari GitHub Pages.

## Isi repository

| File | Fungsi |
|---|---|
| `index.html` | Tampilan aplikasi yang dibuka dari GitHub Pages |
| `apps-script/Code.gs` | Kode server: tempel ke proyek Apps Script |
| `apps-script/Index.html` | Salinan tampilan untuk dibuka langsung dari Apps Script (cadangan, isinya sama dengan `index.html`) |
| `apps-script/appsscript.json` | Manifest Apps Script (zona waktu, akses web app) |
| `Panduan ChemThesis.pdf` | Panduan pengguna per peran (41 halaman, termasuk sisipan pembaruan 16 Desember 2026) |
| `.nojekyll` | Supaya GitHub Pages menyajikan file apa adanya (file kosong) |
| `.gitignore` | Mencegah kredensial clasp/Google ikut ter-*commit* |

> Saat mengunggah lewat situs GitHub, pastikan nama `.nojekyll` dan `.gitignore` tetap diawali titik. Jika browser mengubahnya menjadi `download`, ganti namanya kembali di GitHub.

## Pembaruan 16 Desember 2026

- **Tema Biasa & Signature.** Mode *Ketua Kelas* dan *Koordinator* memakai tema gelap elegan (latar hitam pekat, tulisan gading, aksen emas sampanye); mode *Mahasiswa*, *Dosen*, dan akun *Admin* tetap terang. Tema berganti seketika saat pindah mode. Dokumen cetak tetap putih.
- **Reset PIN satuan** (tombol 🔑 di tiap baris, aksi server `resetPinSatu`):

  | Peran | PIN mahasiswa | PIN dosen |
  |---|---|---|
  | Admin | semua | semua, termasuk koordinator |
  | Koordinator | prodinya, termasuk ketua kelas | dosen homebase prodinya, kecuali dirinya |
  | Ketua kelas | teman sekelas, kecuali dirinya | – |

  PIN baru tampil sekali. Setiap reset tercatat di sheet **Log Reset PIN** (dibuat otomatis). Hak akses diperiksa di server, bukan hanya disembunyikan di tampilan.
- **Tombol konfirmasi** kini sesuai tindakannya: *Tunjuk/Pulihkan/Ajukan* (teal), *Hapus/Cabut/Batalkan/Reset* (merah), *Kunci & umumkan* (emas). Sebelumnya menunjuk ketua kelas atau koordinator menampilkan tombol merah "Hapus".

---

## Penilaian & cetak dokumen

- **Pembimbing 1 & 2.** Mahasiswa memilih 3 calon Pembimbing 1 dan 2 calon Pembimbing 2 (tidak boleh sama). Koordinator mengatur Kuota P1 dan Kuota P2 per dosen. "Tetapkan otomatis" mengisi P1 dulu, lalu P2.
- **Rubrik per periode.** Tab *Penilaian* koordinator memuat rubrik Pembimbing dan Penguji. Total bobot tiap rubrik harus 100%. Rubrik terkunci bila ada nilai yang sudah diumumkan.
- **Pengisian nilai.** Pembimbing mengisi setelah kelompok diverifikasi. Penguji mengisi mulai hari seminar. Skor tiap aspek 0–100.
- **Rumus.** Nilai akhir = 45% × rata-rata (P1, P2) + 55% × rata-rata seluruh tim penguji, dihitung per mahasiswa. Huruf mutu memakai `CONFIG.SKALA_HURUF` (sesuaikan dengan pedoman PNUP).
- **Kunci & umumkan.** Koordinator mengunci nilai yang sudah lengkap. Setelah itu mahasiswa dapat melihat dan mencetak nilainya.
- **Dokumen cetak.** Ada empat dokumen: Kartu Bimbingan (status paraf, progres, syarat minimal 8 bimbingan), Lembar Nilai Saya (dosen), Hasil Nilai Seminar (per kelompok), dan Rekap Nilai (koordinator, termasuk Excel).

## Skema: Bimbingan → Seminar Proposal → Seminar Hasil

- **Saklar Proposal/Hasil** di header menentukan seminar yang dikelola di Penjadwalan, Kalender, Jadwal Menguji, Penilaian, dan Laporan PDF.
- **Tim penguji.** Seminar hasil memakai tim proposal secara otomatis. Koordinator dapat menggantinya; kolom *Penguji Hasil* yang kosong berarti sama dengan proposal.
- **Syarat seminar hasil.** Nilai seminar proposal sudah dikunci dan minimal 8 bimbingan sudah diparaf (`CONFIG.MIN_BIMBINGAN`). Bentrok jadwal diperiksa lintas kedua seminar.
- **Nilai.** Kedua seminar masing-masing memakai rumus 45% pembimbing + 55% penguji.
- **Berita acara per mahasiswa.** Diisi oleh Ketua/Sekretaris penguji atau koordinator, berisi judul yang diterima dan keputusan Lulus atau Ujian Ulang. Nilai baru bisa dikunci setelah berita acara diisi.
- **Tanda tangan elektronik.** Tim penguji dan pembimbing menekan *Hadir & tanda tangani* (daftar hadir). Ketua, Sekretaris, P1, dan P2 menekan *Tanda tangani berita acara*. Jika isi berita acara diubah, tanda tangannya dibatalkan. Gambar tanda tangan dosen (digambar atau diunggah di *Profil saya*, disimpan berversi di sheet *Spesimen TTD*) dicetak di samping QR. Jika belum ada, ruangnya dikosongkan untuk tanda tangan basah.
- **Profil saya.** Dosen dapat memperbarui sendiri nama bergelar, NIP, email, dan jabatan fungsional dari menu akun. NIP koordinator otomatis dicetak di kolom tanda tangan rekap nilai dan laporan jadwal PDF.
- **QR verifikasi.** Setiap tanda tangan dan dokumen punya kode QR yang mengarah ke `URL_WEB_APP?verif=KODE`, yaitu halaman verifikasi dari Apps Script.
- **Skala huruf mutu** diatur koordinator per prodi dan periode di tab Penilaian (sheet *Skala Nilai*). Jika belum diatur, dipakai `CONFIG.SKALA_HURUF`. Skala terkunci bila ada nilai yang sudah diumumkan.
- Sheet baru: *Berita Acara*, *Tanda Tangan*, dan *Spesimen TTD* (dibuat otomatis).
- **Hapus atau batalkan kelompok.** Kelompok yang belum berjalan dapat dihapus. Kelompok yang sudah diverifikasi atau terjadwal dibatalkan dengan alasan (status *Dibatalkan*) dan dapat dipulihkan.
- **PIN** harus tepat 6 angka, bukan 123456. PIN mahasiswa dapat direset satu per satu oleh ketua kelas (teman sekelas), koordinator, atau admin; PIN dosen oleh koordinator (homebase prodinya) atau admin.
- **Laporan PDF** langsung diunduh dan tidak disimpan di Google Drive, sehingga aplikasi tidak meminta izin Drive.

## Unggah Excel

- **Daftar Mahasiswa** (tab Mahasiswa): satu baris = satu mahasiswa. Kolomnya NIM, Nama, Kelas, Angkatan, dan Ketua Kelas (Ya/Tidak).
- **Kelompok Bimbingan** (tombol Bentuk Kelompok), format menurun: satu baris = satu mahasiswa dengan kolom Kelompok, NIM, Nama Mahasiswa, Pembimbing, dan Judul TA. Baris pertama kelompok menjadi Pembimbing 1 dan baris kedua menjadi Pembimbing 2. Nama dicocokkan dengan NIM. Jika judul terisi, kelompok langsung Diverifikasi.
- **Usulan Kelompok** (ketua kelas), format menurun: Kelompok, NIM, Nama Mahasiswa, Judul Sementara, Calon Pembimbing 1, Calon Pembimbing 2. Urutan baris menjadi urutan pilihan (P1 paling banyak 3, P2 paling banyak 2).
- **Tim Penguji & Jadwal**, format menurun per NIM: kolom Penguji dibaca sesuai susunan tim prodi (Ketua, Sekretaris, Anggota), ditambah Seminar, Tanggal, Jam Mulai, Jam Selesai, dan Tempat di baris pertama.
- Sel yang kosong ikut baris di atasnya, jadi sel yang digabung (*merge*) tetap terbaca. Format lama satu baris per kelompok tetap diterima.
- Semua template juga bisa **ditempel** langsung dari Excel atau Google Sheets. Pratinjau menampilkan nama dosen hasil terjemahan inisial. NIP pada dokumen diambil dari sheet *Dosen* (kolom NIP).

## Langkah 1 — Siapkan Apps Script (server & database)

1. Buat **Google Sheets** baru, misalnya `Database ChemThesis`.
2. Buka menu **Extensions → Apps Script**.
3. Tempel isi `apps-script/Code.gs` ke file `Code.gs`.
4. Klik **+ → HTML**, beri nama `Index` (tanpa .html), lalu tempel isi `apps-script/Index.html`.
5. *(Opsional)* Di **Project Settings**, centang *Show "appsscript.json"*, lalu samakan isinya dengan `apps-script/appsscript.json`. Zona waktunya `Asia/Makassar` (WITA).
6. Pilih fungsi **`setupAwal`** di toolbar, klik **Run**, lalu izinkan akses. Langkah ini membuat semua sheet, akun awal, dan data contoh.

## Langkah 2 — Deploy sebagai Web App (API)

1. Klik **Deploy → New deployment**, lalu pada ikon ⚙ pilih **Web app**.
2. Isi:
   - **Execute as:** `Me`
   - **Who has access:** **`Anyone`**. Harus *Anyone*, bukan *Anyone with Google account*, karena pilihan kedua membuat GitHub Pages tidak bisa memanggil API.
3. Klik **Deploy**, lalu salin **Web app URL** yang berakhiran `/exec`.
4. Uji URL tersebut dengan menambahkan `?api=ping` di belakangnya dan membukanya di browser. Hasilnya harus `{"ok":true,"app":"ChemThesis",...}`.

> Akses *Anyone* aman di sini. Semua fungsi (kecuali `login`) mewajibkan token sesi dari login PIN dan memeriksa hak akses setiap role. PIN disimpan dalam bentuk hash.

## Langkah 3 — Hubungkan tampilan ke API

Buka `index.html`, cari baris berikut di awal bagian `<script>`:

```js
const API_URL = 'https://script.google.com/macros/s/GANTI_DENGAN_ID_DEPLOYMENT/exec';
```

Ganti dengan Web app URL dari Langkah 2.

## Langkah 4 — Unggah ke GitHub & aktifkan GitHub Pages

**Lewat situs GitHub (tanpa perintah):**

1. Masuk ke github.com, lalu klik **New repository**. Beri nama misalnya `chemthesis` dan pilih **Public**. GitHub Pages gratis hanya untuk repository publik; tidak ada kata sandi atau data mahasiswa di dalam kode.
2. Klik **Add file → Upload files** dan seret semua isi folder ini, termasuk folder `apps-script` dan file `.nojekyll`. Lalu klik **Commit changes**.
3. Buka **Settings → Pages**:
   - Source: **Deploy from a branch**
   - Branch: **main** · folder **/ (root)**, lalu klik **Save**.
4. Tunggu 1–2 menit. Aplikasi tersedia di
   `https://<username>.github.io/chemthesis/`

**Atau lewat Git:**

```bash
git init
git add .
git commit -m "ChemThesis awal"
git branch -M main
git remote add origin https://github.com/<username>/chemthesis.git
git push -u origin main
```

## Langkah 5 — Mulai digunakan

1. Buka alamat GitHub Pages, lalu masuk sebagai `admin` dengan PIN `123456`. **Segera ganti PIN** lewat menu nama di kanan atas. Koordinator program studi adalah **dosen yang ditunjuk admin** di tab **Dosen** (tombol ☆ Koordinator). Koordinator masuk dengan NIP/inisial dan PIN-nya, lalu bisa beralih antara mode **Dosen** dan **Koordinator** di header. Data contoh: AFZ (Analisis Kimia), SWH (TKI), FRM (TRKB), PIN 123456.
   Ketua kelas adalah mahasiswa yang ditunjuk koordinator di tab **Mahasiswa** (tombol ☆ Ketua). Ia masuk dengan NIM dan PIN-nya sendiri, lalu memilih mode **Ketua Kelas** di header.
2. Hapus data contoh langsung di Google Sheets bila tidak diperlukan. Header di baris pertama setiap sheet jangan dihapus.
3. Koordinator mengisi daftar mahasiswa dan membagi kelompok (tab **Mahasiswa → Tempel dari Excel**), lalu membuat PIN login mahasiswa dan dosen.

---

## Memperbarui aplikasi

| Yang diubah | Yang dilakukan |
|---|---|
| Tampilan (`index.html`) | Commit/push ke GitHub; Pages otomatis diperbarui dalam 1–2 menit |
| Server (`Code.gs`) | Tempel ke Apps Script, lalu **Deploy → Manage deployments → ✏ Edit → Version: New version → Deploy**. URL `/exec` **tetap sama**, jadi `API_URL` tidak perlu diganti |

Bila Anda memilih *New deployment* (bukan *Manage deployments*), URL akan berubah dan `API_URL` di `index.html` harus diperbarui.

## Mengatasi masalah

| Gejala | Penyebab & solusi |
|---|---|
| "API_URL di index.html belum diisi" | Lakukan Langkah 3 |
| "Tidak dapat menghubungi server" | URL salah, atau akses deployment bukan *Anyone*. Cek dengan `.../exec?api=ping` |
| Muncul halaman login Google / error 401–403 | Akses deployment masih *Only myself* atau *Anyone with Google account* |
| Perubahan Code.gs tidak berpengaruh | Belum membuat *New version* di Manage deployments |
| Tombol 🔑 menampilkan "Fungsi tidak dikenal: resetPinSatu" | `index.html` sudah baru tetapi `Code.gs` di Apps Script belum diganti atau belum dibuat *New version* |
| Jam/tanggal bergeser | Samakan zona waktu Spreadsheet (**File → Settings**) dan Apps Script dengan `Asia/Makassar` |

## Domain sendiri (opsional)

Di **Settings → Pages → Custom domain**, isi misalnya `chemthesis.tekkim.pnup.ac.id`. Lalu minta pengelola DNS kampus menambahkan **CNAME** ke `<username>.github.io`.

## Panduan pengguna
Lihat `Panduan ChemThesis.pdf` (41 halaman) untuk panduan lengkap per peran. Halaman sisipan **P1–P4** (setelah Daftar Isi) menjelaskan pembaruan 16 Desember 2026 dan menggantikan jawaban "Lupa PIN" di Bab 12.
