/**
 * =====================================================================
 *  ChemThesis — Pembagian Pembimbing & Penguji Tugas Akhir
 *  Jurusan Teknik Kimia PNUP · Prodi: Analisis Kimia · TKI · TRKB
 * ---------------------------------------------------------------------
 *  File  : Code.gs (server)  +  Index.html (tampilan)
 *  Data  : Google Sheets — sheet "Jadwal", "Dosen", "Pengguna",
 *          "Pembimbing" (dibuat otomatis)
 *
 *  ROLE
 *   • Admin        : seluruh prodi, kelola semua akun & data.
 *   • Koordinator  : prodinya sendiri — tetapkan pembimbing + kuota,
 *                    verifikasi input ketua kelas, tetapkan penguji,
 *                    atur jadwal & tempat, kelola dosen, akun ketua
 *                    kelas, cetak laporan PDF.
 *   • Ketua Kelas  : melengkapi judul kelompok bimbingan yang dibentuk
 *                    koordinator, lalu mengajukannya; memantau kelasnya.
 *   • Mahasiswa    : login NIM + PIN — memantau kelompoknya (pembimbing,
 *                    tim penguji, jadwal), mengisi logbook bimbingan,
 *                    mengajukan progres tahapan TA.
 *   • Dosen        : login NIP atau inisial + PIN — agenda bimbingan
 *                    & menguji, paraf logbook, menyetujui progres.
 *
 *  ALUR STATUS KELOMPOK
 *   Dibentuk (koordinator) → Diajukan (ketua kelas isi judul)
 *   → (Dikembalikan ↺) → Diverifikasi → Terjadwal (otomatis
 *   bila penguji, tanggal, jam, dan tempat sudah lengkap).
 *
 *  TIM PENGUJI: bawaan Ketua, Sekretaris, 2 Anggota; koordinator dapat
 *  mengubah susunan per periode. Fitur "Bagi otomatis" menempatkan dosen
 *  berjenjang jabatan fungsional tertinggi sebagai Ketua, lalu
 *  Sekretaris, lalu Anggota (dengan pemerataan beban & cek bentrok).
 *  Setiap dosen memiliki inisial 3 huruf kapital (otomatis bila kosong).
 *
 *  ATURAN BENTROK: dosen yang sama tidak boleh dipetakan pada waktu
 *  yang bersamaan (sebagai pembimbing/penguji). Bila bentrok, muncul
 *  peringatan dan data tidak disimpan.
 *
 *  MULAI: jalankan fungsi setupAwal() sekali dari editor. Akun awal
 *  (PIN 123456 — segera ganti): admin; koordinator prodi = dosen yang ditunjuk admin (AFZ, SWH, FRM);
 *  ketua kelas = mahasiswa yang ditunjuk (NIM 2201022) · contoh mahasiswa NIM 2201001 ·
 *  contoh dosen RKR. PIN mahasiswa & dosen lain dibuat koordinator
 *  lewat tombol "Buat PIN" (tab Mahasiswa / Dosen).
 * =====================================================================
 */

const CONFIG = {
  APP_TITLE: 'ChemThesis · Pembimbing & Penguji Tugas Akhir',
  INSTANSI: 'Penjadwalan Seminar Tugas Akhir',
  JURUSAN: 'Jurusan Teknik Kimia PNUP',        // tampil di header aplikasi
  // ---- Identitas untuk laporan PDF ----
  NAMA_INSTITUSI: 'Jurusan Teknik Kimia PNUP',
  KOTA_TTD: 'Makassar',
  // Tautan bawaan berkas panduan pengguna (tombol Panduan di halaman masuk & menu akun). Admin dapat menggantinya di Akun admin.
  PANDUAN_URL: 'https://drive.google.com/file/d/1xAR-JhUCaQMkhIrPtP_sKujzEO400a-B/view?usp=sharing',
  // ketua & nipKetua: cadangan nama/NIP di tanda tangan laporan PDF bila prodi belum punya koordinator yang ditunjuk admin
  PRODI: [
    { kode: 'Analisis Kimia', simbol: 'Ak', nomor: 1, warna: '#0d9488', ketua: '', nipKetua: '' },
    { kode: 'TKI',            simbol: 'Tk', nomor: 2, warna: '#d97706', ketua: '', nipKetua: '' },
    { kode: 'TRKB',           simbol: 'Rb', nomor: 3, warna: '#7c3aed', ketua: '', nipKetua: '' }
  ],
  SHEET_JADWAL: 'Jadwal',
  SHEET_DOSEN: 'Dosen',
  SHEET_USER: 'Pengguna',
  SHEET_PEMB: 'Pembimbing',
  SHEET_KOMP: 'Tim Penguji',
  SHEET_MHS: 'Mahasiswa',
  SHEET_PER: 'Pengaturan Periode',
  // Pembentukan kelompok bawaan bila koordinator belum mengatur periode:
  //   'Mahasiswa'   = mahasiswa membentuk kelompok & memilih 3 pembimbing, ketua kelas mengajukan kolektif
  //   'Koordinator' = koordinator membentuk kelompok (tempel Excel), ketua kelas melengkapi judul
  MODE_DEFAULT: 'Mahasiswa',
  SHEET_LOG: 'Logbook',
  SHEET_PROG: 'Progres',
  // Tahapan progres tugas akhir (diajukan mahasiswa, disetujui pembimbing, berurutan)
  // ---- Penilaian ----
  BOBOT_PEMBIMBING: 45,          // % nilai akhir dari rata-rata Pembimbing 1 & 2
  BOBOT_PENGUJI: 55,             // % nilai akhir dari rata-rata seluruh tim penguji
  MIN_BIMBINGAN: 8,              // minimal bimbingan diparaf (total) sebelum Seminar Hasil dapat dijadwalkan
  // ---- Berita acara & daftar hadir ----
  ISTILAH: 'Skripsi',            // dipakai pada judul dokumen: "Ujian Sidang Proposal Skripsi"
  NAMA_JURUSAN: 'Teknik Kimia',  // baris "Jurusan" pada berita acara
  ZONA_WAKTU: 'WITA',
  SHEET_BA: 'Berita Acara',
  SHEET_TTD: 'Tanda Tangan',
  SHEET_SPES: 'Spesimen TTD',   // gambar tanda tangan dosen (berversi), disimpan di spreadsheet, bukan di Drive
  // Skala huruf mutu BAWAAN (nilai minimal → huruf). Koordinator dapat mengubahnya per prodi & periode
  // di tab Penilaian (disimpan di sheet "Skala Nilai").
  SHEET_SKALA: 'Skala Nilai',
  SKALA_HURUF: [[85, 'A'], [80, 'A-'], [75, 'B+'], [70, 'B'], [65, 'B-'], [60, 'C+'], [55, 'C'], [40, 'D'], [0, 'E']],
  // Rubrik bawaan (koordinator dapat mengubah per periode di tab Penilaian). Bobot per rubrik = 100.
  RUBRIK: {
    Pembimbing: [['Sikap & kedisiplinan bimbingan', 20], ['Metodologi & analisis', 30], ['Kualitas naskah', 30], ['Kemandirian', 20]],
    Penguji: [['Penyajian', 25], ['Penguasaan materi', 35], ['Kemampuan menjawab', 25], ['Kualitas naskah', 15]]
  },
  SHEET_RUB: 'Rubrik Nilai',
  SHEET_NIL: 'Nilai',
  TAHAPAN: ['Proposal disetujui pembimbing', 'Seminar proposal', 'Pengambilan data / penelitian', 'Penyusunan laporan TA', 'Seminar hasil', 'Revisi selesai'],
  // Susunan bawaan tim penguji (koordinator dapat mengubahnya per periode)
  SUSUNAN_DEFAULT: ['Ketua', 'Sekretaris', 'Anggota', 'Anggota'],
  // Jenjang jabatan fungsional dari tertinggi ke terendah (dipakai bagi otomatis: tertinggi = Ketua)
  JABATAN: ['Guru Besar', 'Lektor Kepala', 'Lektor', 'Asisten Ahli', 'Tenaga Pengajar'],
  DURASI_MENIT: 120,           // durasi default seminar (jam selesai terisi otomatis)
  KUOTA_DEFAULT: 4,            // kuota kelompok per pembimbing saat penetapan
  // Kalender akademik: bulan mulai semester (1 = Januari ... 12 = Desember)
  BULAN_MULAI_GANJIL: 8,       // Agustus–Januari = Ganjil
  BULAN_MULAI_GENAP: 2,        // Februari–Juli  = Genap
  CEK_BENTROK_RUANG: true,     // true = tempat yang sama di jam yang sama juga dicegah
  SESI_JAM: 6                  // lama sesi login (jam)
};

const ROLE = { ADMIN: 'Admin', KOOR: 'Koordinator', KETUA: 'Ketua Kelas', MHS: 'Mahasiswa', DOSEN: 'Dosen' };
const STATUS = { DRAF: 'Draf', UNDANG: 'Menunggu Anggota', SIAP: 'Siap Diajukan', BENTUK: 'Dibentuk', AJU: 'Diajukan',
  KEMBALI: 'Dikembalikan', VERIF: 'Diverifikasi', JADWAL: 'Terjadwal', BATAL: 'Dibatalkan' };
const PRA_AJU = ['Draf', 'Menunggu Anggota', 'Siap Diajukan', 'Dikembalikan'];   // masih dapat diubah mahasiswa

const H_JADWAL = ['ID', 'Prodi', 'NIM', 'Nama Mahasiswa', 'Judul', 'Pembimbing', 'Penguji',
  'Tanggal Seminar Proposal', 'Jam Mulai Proposal', 'Jam Selesai Proposal', 'Tempat Seminar Proposal', 'Dibuat', 'Diubah',
  'Tahun Akademik', 'Semester', 'NIM 2', 'Nama Mahasiswa 2', 'Kelas', 'Status', 'Catatan Koordinator', 'Diinput Oleh',
  'Pilihan Pembimbing 1', 'Pilihan Pembimbing 2', 'Pilihan Pembimbing 3', 'Status Anggota 2', 'Dibuat Oleh (NIM)', 'ID Pengajuan Kelas', 'Tanggal Diajukan',
  'Pembimbing 2', 'Pilihan P2-1', 'Pilihan P2-2', 'Nilai Proposal Dikunci', 'Tanggal Kunci Nilai Proposal',
  'Tanggal Seminar Hasil', 'Jam Mulai Hasil', 'Jam Selesai Hasil', 'Tempat Seminar Hasil', 'Penguji Hasil (kosong = sama dengan proposal)',
  'Nilai Hasil Dikunci', 'Tanggal Kunci Nilai Hasil'];
const H_RUB = ['Prodi', 'Tahun Akademik', 'Semester', 'Jenis', 'Aspek', 'Bobot'];
const H_SKALA = ['Prodi', 'Tahun Akademik', 'Semester', 'Huruf', 'Nilai Minimal'];
const H_NIL = ['ID Kelompok', 'NIM', 'Dosen', 'Peran', 'Skor Aspek', 'Nilai', 'Catatan', 'Diubah', 'Seminar'];
const H_BA = ['ID Kelompok', 'Seminar', 'NIM', 'Judul Diterima', 'Keputusan', 'Ulang Tanggal', 'Ulang Jam', 'Ulang Tempat', 'Diisi Oleh', 'Diubah'];
const H_TTD = ['ID Kelompok', 'Seminar', 'Dokumen', 'NIM', 'Dosen', 'Peran', 'Waktu', 'Kode', 'ID Spesimen'];
const H_SPES = ['ID', 'Dosen', 'Gambar', 'Dibuat', 'Aktif'];
const SEMINAR = ['Proposal', 'Hasil'];
const DOK = { HADIR: 'Daftar Hadir', BA: 'Berita Acara' };
const H_PER = ['Prodi', 'Tahun Akademik', 'Semester', 'Mode Pembentukan', 'Batas Pengajuan'];
const H_DOSEN = ['Nama Dosen', 'NIP', 'Prodi', 'Email', 'Inisial', 'Jabatan Fungsional', 'PIN Login', 'Koordinator Prodi'];
const H_MHS = ['NIM', 'Nama', 'Prodi', 'Kelas', 'Angkatan', 'PIN Login', 'Aktif', 'Ketua Kelas'];
const H_LOG = ['ID', 'ID Kelompok', 'Tanggal', 'Kegiatan Bimbingan', 'Catatan Mahasiswa', 'Ditulis Oleh (NIM)', 'Status', 'Catatan Dosen', 'Diparaf Oleh', 'Waktu Paraf', 'Dibuat'];
const H_PROG = ['ID Kelompok', 'Tahap', 'Status', 'Catatan Mahasiswa', 'Diajukan Oleh', 'Tanggal Ajuan', 'Catatan Dosen', 'Diputuskan Oleh', 'Tanggal Keputusan'];
const H_USER = ['Username', 'PIN', 'Nama', 'Role', 'Prodi', 'Kelas', 'Aktif'];
const H_PEMB = ['Prodi', 'Tahun Akademik', 'Semester', 'Nama Dosen', 'Kuota', 'Kuota P2'];
const H_KOMP = ['Prodi', 'Tahun Akademik', 'Semester', 'Susunan Tim Penguji'];

/* ============================ ENTRY POINT ============================ */

function doGet(e) {
  if (e && e.parameter && e.parameter.api === 'ping') {          // cek koneksi dari GitHub Pages
    return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'ChemThesis', waktu: new Date().toISOString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  if (e && e.parameter && e.parameter.verif) {                   // pindai QR tanda tangan elektronik
    return HtmlService.createHtmlOutput(htmlVerifikasi_(String(e.parameter.verif)))
      .setTitle('Verifikasi Dokumen · ChemThesis').addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(CONFIG.APP_TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ======================= API UNTUK GITHUB PAGES ======================= */
/**
 * Tampilan yang dibuka dari GitHub Pages memanggil fungsi server lewat POST:
 *   body (text/plain) = {"fn":"getData","args":["<token>"]}
 * Hanya fungsi di daftar ini yang boleh dipanggil dari luar. Setiap fungsi
 * (kecuali login) tetap memeriksa token sesi & hak akses role.
 * Deploy web app: Execute as = Me, Who has access = Anyone.
 */
function apiFungsi_() {
  return {
    login: login, logout: logout, getData: getData, infoPublik: infoPublik, simpanPengumuman: simpanPengumuman, simpanProfil: simpanProfil, simpanSpesimen: simpanSpesimen, ambilSpesimen: ambilSpesimen, batalkanKelompok: batalkanKelompok, pulihkanKelompok: pulihkanKelompok, gantiMode: gantiMode, setKetuaKelas: setKetuaKelas, setKoordinator: setKoordinator,
    saveKelompok: saveKelompok, deleteKelompok: deleteKelompok, saveJadwalBatch: saveJadwalBatch,
    saveKomposisi: saveKomposisi, savePenetapan: savePenetapan,
    saveDosen: saveDosen, deleteDosen: deleteDosen, saveAkun: saveAkun, gantiPin: gantiPin,
    saveMahasiswa: saveMahasiswa, deleteMahasiswa: deleteMahasiswa, importMahasiswa: importMahasiswa, importKelompok: importKelompok, buatPin: buatPin,
    saveLogbook: saveLogbook, deleteLogbook: deleteLogbook, parafLogbook: parafLogbook,
    ajukanTahap: ajukanTahap, putuskanTahap: putuskanTahap,
    isiDataContoh: isiDataContoh, buatLaporanPdf: buatLaporanPdf,
    simpanKelompokMhs: simpanKelompokMhs, jawabUndangan: jawabUndangan, bubarkanKelompok: bubarkanKelompok,
    ajukanKelas: ajukanKelas, kembalikanKeMhs: kembalikanKeMhs, tetapkanPembimbing: tetapkanPembimbing, savePengaturan: savePengaturan,
    importDosen: importDosen, importAkun: importAkun, importUsulan: importUsulan, importLogbook: importLogbook,
    simpanNilai: simpanNilai, kunciNilai: kunciNilai, saveRubrik: saveRubrik,
    simpanBA: simpanBA, saveSkala: saveSkala, tandaTangan: tandaTangan, verifikasiKode: verifikasiKode
  };
}

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const f = apiFungsi_()[req.fn];
    if (!f) throw new Error('Fungsi tidak dikenal: ' + req.fn);
    out = { ok: true, result: f.apply(null, Array.isArray(req.args) ? req.args : []) };
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('🧪 ChemThesis')
      .addItem('Buka aplikasi', 'bukaAplikasi')
      .addSeparator()
      .addItem('Siapkan sheet + akun & data contoh', 'setupAwal')
      .addToUi();
  } catch (e) { /* bukan dari spreadsheet */ }
}

function bukaAplikasi() {
  const html = HtmlService.createHtmlOutputFromFile('Index').setWidth(1320).setHeight(840);
  SpreadsheetApp.getUi().showModalDialog(html, CONFIG.APP_TITLE);
}

/** Jalankan sekali dari editor: membuat sheet, akun awal, dan data contoh. */
function setupAwal() {
  sheetJadwal_(); sheetDosen_(); sheetUser_(); sheetPemb_(); sheetKomp_(); sheetMhs_(); sheetLog_(); sheetProg_(); sheetPer_(); sheetRub_(); sheetNil_(); sheetBA_(); sheetTtd_(); sheetSkala_();
  isiContoh_();
  const url = getSS_().getUrl();
  const pesan = 'ChemThesis siap digunakan.\nDatabase: ' + url +
    '\n\nAkun awal (PIN 123456, segera ganti): admin' +
    '\nKoordinator prodi (dosen, login inisial): AFZ (Analisis Kimia) · SWH (TKI) · FRM (TRKB)' +
    '\nKetua kelas (mahasiswa, login NIM): 2201022 (AK 3A) · 2202014 (TKI 3A) · 2203007 (TRKB 4A)' +
    '\nContoh mahasiswa: NIM 2201001, 2201060, 2201061 · contoh dosen: RKR (PIN 123456)';
  Logger.log(pesan);
  try { SpreadsheetApp.getUi().alert(pesan); } catch (e) {}
  return url;
}

/* ============================ SPREADSHEET ============================ */

let _ss = null;
function getSS_() {
  if (_ss) return _ss;
  try { _ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { _ss = null; }
  if (_ss) return _ss;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SS_ID');
  if (id) { _ss = SpreadsheetApp.openById(id); return _ss; }
  _ss = SpreadsheetApp.create('Database ChemThesis — Jadwal Tugas Akhir');
  props.setProperty('SS_ID', _ss.getId());
  return _ss;
}
function tz_() { return getSS_().getSpreadsheetTimeZone() || Session.getScriptTimeZone(); }

/** Membuat sheet bila belum ada, dan melengkapi kolom yang belum ada (migrasi versi lama). */
function siapkanSheet_(name, headers, warna) {
  const ss = getSS_();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getMaxColumns() < headers.length) sh.insertColumnsAfter(sh.getMaxColumns(), headers.length - sh.getMaxColumns());
  const cur = sh.getRange(1, 1, 1, headers.length).getDisplayValues()[0];
  if (headers.some((h, i) => !cur[i])) {
    const mulai = cur.findIndex(c => !c) + 1;          // kolom baru → format teks
    if (mulai > 0) sh.getRange(1, mulai, sh.getMaxRows(), headers.length - mulai + 1).setNumberFormat('@');
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight('bold').setBackground(warna).setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}
function sheetJadwal_() { return siapkanSheet_(CONFIG.SHEET_JADWAL, H_JADWAL, '#0b2a5b'); }
function sheetDosen_()  { return siapkanSheet_(CONFIG.SHEET_DOSEN, H_DOSEN, '#065f46'); }
function sheetUser_()   { return siapkanSheet_(CONFIG.SHEET_USER, H_USER, '#7c2d12'); }
function sheetPemb_()   { return siapkanSheet_(CONFIG.SHEET_PEMB, H_PEMB, '#6d28d9'); }
function sheetKomp_()   { return siapkanSheet_(CONFIG.SHEET_KOMP, H_KOMP, '#9a3412'); }
function sheetRub_()    { return siapkanSheet_(CONFIG.SHEET_RUB, H_RUB, '#a16207'); }
function sheetNil_()    { return siapkanSheet_(CONFIG.SHEET_NIL, H_NIL, '#854d0e'); }
function sheetPer_()    { return siapkanSheet_(CONFIG.SHEET_PER, H_PER, '#1e3a8a'); }
function sheetMhs_()    { return siapkanSheet_(CONFIG.SHEET_MHS, H_MHS, '#0e7490'); }
function sheetLog_()    { return siapkanSheet_(CONFIG.SHEET_LOG, H_LOG, '#4d7c0f'); }
function sheetProg_()   { return siapkanSheet_(CONFIG.SHEET_PROG, H_PROG, '#be185d'); }
function sheetSkala_()  { return siapkanSheet_(CONFIG.SHEET_SKALA, H_SKALA, '#92400e'); }
function sheetBA_()     { return siapkanSheet_(CONFIG.SHEET_BA, H_BA, '#155e75'); }
function sheetTtd_()    { return siapkanSheet_(CONFIG.SHEET_TTD, H_TTD, '#3f6212'); }
function sheetSpes_()   { return siapkanSheet_(CONFIG.SHEET_SPES, H_SPES, '#0b2a5b'); }

function tulisBaris_(sh, row, values) {
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 100);
  const rg = sh.getRange(row, 1, 1, values.length);
  rg.setNumberFormat('@');
  rg.setValues([values.map(aman_)]);
}
function aman_(v) { const s = v == null ? '' : String(v); return /^[=+@]/.test(s) ? "'" + s : s; }
function teks_(v) { return v == null ? '' : String(v).trim(); }
function fmt_(v, pola, tz) { return v instanceof Date ? Utilities.formatDate(v, tz, pola) : teks_(v); }
function norm_(s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); }
function normJam_(v) {
  const m = String(v || '').trim().match(/^(\d{1,2})[:.](\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}
function normTgl_(v) {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return s;
}
function keMenit_(t) { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }
function stempel_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm:ss'); }

function periodeDari_(tgl) {
  const m = String(tgl || '').match(/^(\d{4})-(\d{2})/);
  if (!m) return { ta: '', semester: '' };
  const y = Number(m[1]), b = Number(m[2]);
  const G = CONFIG.BULAN_MULAI_GANJIL, E = CONFIG.BULAN_MULAI_GENAP;
  if (b >= G) return { ta: y + '/' + (y + 1), semester: 'Ganjil' };
  if (b >= E) return { ta: (y - 1) + '/' + y, semester: 'Genap' };
  return { ta: (y - 1) + '/' + y, semester: 'Ganjil' };
}
function periodeAktif_() { return periodeDari_(Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')); }
function normTA_(v) { const m = String(v || '').match(/(\d{4})\s*[\/\-]\s*(\d{4})/); return m ? m[1] + '/' + m[2] : ''; }
function normSem_(v) {
  const s = norm_(v);
  if (s.indexOf('ganjil') === 0 || s === 'gasal') return 'Ganjil';
  if (s.indexOf('genap') === 0) return 'Genap';
  return '';
}
function normStatus_(v) {
  const s = norm_(v);
  return Object.keys(STATUS).map(k => STATUS[k]).find(x => norm_(x) === s) || '';
}
/** Tim penguji disimpan di kolom "Penguji" sebagai teks: "Ketua: A; Sekretaris: B; Anggota: C; Anggota: D". */
function parseTim_(s) {
  s = teks_(s);
  if (!s) return [];
  if (s.indexOf(':') < 0) return [{ peran: CONFIG.SUSUNAN_DEFAULT[0], nama: s }];   // data versi lama (satu penguji)
  return s.split(';').map(x => {
    const i = x.indexOf(':');
    return i < 0 ? null : { peran: x.slice(0, i).trim(), nama: x.slice(i + 1).trim() };
  }).filter(x => x && x.peran);
}
function serTim_(tim) { return (tim || []).filter(t => t && t.peran).map(t => t.peran + ': ' + (t.nama || '')).join('; '); }
function namaTim_(o) { return (o.tim || []).map(t => t.nama).filter(Boolean); }
function susunanUntuk_(prodi, ta, sem, komp) {
  const k = (komp || readKomposisi_()).find(x => x.prodi === prodi && x.ta === ta && x.semester === sem);
  return k && k.susunan.length ? k.susunan : CONFIG.SUSUNAN_DEFAULT.slice();
}
function jadwalLengkap_(o, susunan) {
  const sus = susunan || CONFIG.SUSUNAN_DEFAULT;
  const tim = o.tim || [];
  return !!(o.tanggal && o.mulai && o.selesai && o.tempat && tim.length >= sus.length && tim.slice(0, sus.length).every(t => t.nama));
}

/* ============================== BACA DATA ============================ */

/** Membaca kelompok. Bawaan: kelompok berstatus Dibatalkan tidak ikut (tidak dihitung bentrok, beban, kuota, keanggotaan).
 *  semua = true: termasuk yang dibatalkan (verifikasi QR, riwayat, pemulihan). */
function readJadwal_(semua) {
  const sh = sheetJadwal_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const tz = tz_();
  const rows = sh.getRange(2, 1, n, H_JADWAL.length).getValues();
  const out = [], perbaiki = [];
  rows.forEach((r, i) => {
    const o = {
      row: i + 2, id: teks_(r[0]), prodi: teks_(r[1]), nim: teks_(r[2]), nama: teks_(r[3]), judul: teks_(r[4]),
      pembimbing: teks_(r[5]), penguji: teks_(r[6]),
      tanggal: normTgl_(fmt_(r[7], 'yyyy-MM-dd', tz)), mulai: normJam_(fmt_(r[8], 'HH:mm', tz)), selesai: normJam_(fmt_(r[9], 'HH:mm', tz)),
      tempat: teks_(r[10]), dibuat: fmt_(r[11], 'yyyy-MM-dd HH:mm:ss', tz), diubah: fmt_(r[12], 'yyyy-MM-dd HH:mm:ss', tz),
      ta: normTA_(r[13]), semester: normSem_(r[14]), nim2: teks_(r[15]), nama2: teks_(r[16]), kelas: teks_(r[17]),
      status: normStatus_(r[18]), catatan: teks_(r[19]), oleh: teks_(r[20]),
      pil1: teks_(r[21]), pil2: teks_(r[22]), pil3: teks_(r[23]), st2: teks_(r[24]), olehMhs: teks_(r[25]),
      idAju: teks_(r[26]), tglAju: fmt_(r[27], 'yyyy-MM-dd HH:mm', tz),
      pembimbing2: teks_(r[28]), pil21: teks_(r[29]), pil22: teks_(r[30]),
      kunci: /^(ya|y|true|1)$/i.test(teks_(r[31])), tglKunci: fmt_(r[32], 'yyyy-MM-dd HH:mm', tz)
    };
    o.tim = parseTim_(o.penguji);
    o.hasil = { tanggal: normTgl_(fmt_(r[33], 'yyyy-MM-dd', tz)), mulai: normJam_(fmt_(r[34], 'HH:mm', tz)), selesai: normJam_(fmt_(r[35], 'HH:mm', tz)),
      tempat: teks_(r[36]), tim: parseTim_(r[37]), timSendiri: !!teks_(r[37]),
      kunci: /^(ya|y|true|1)$/i.test(teks_(r[38])), tglKunci: fmt_(r[39], 'yyyy-MM-dd HH:mm', tz) };
    if (!o.id && !o.nim && !o.nama) return;
    let ubah = false;
    if (!o.id) { o.id = Utilities.getUuid(); ubah = true; }
    if ((!o.ta || !o.semester) && o.tanggal) { const p = periodeDari_(o.tanggal); o.ta = o.ta || p.ta; o.semester = o.semester || p.semester; ubah = true; }
    if (!o.status) { o.status = jadwalLengkap_(o) ? STATUS.JADWAL : STATUS.VERIF; ubah = true; }   // data versi lama
    if (ubah) perbaiki.push(o);
    out.push(o);
  });
  perbaiki.forEach(o => tulisBaris_(sh, o.row, barisJadwal_(o)));
  return semua ? out : out.filter(o => o.status !== STATUS.BATAL);
}
function barisJadwal_(d) {
  return [d.id, d.prodi, d.nim, d.nama, d.judul, d.pembimbing, serTim_(d.tim), d.tanggal, d.mulai, d.selesai, d.tempat,
    d.dibuat, d.diubah, d.ta, d.semester, d.nim2, d.nama2, d.kelas, d.status, d.catatan, d.oleh,
    d.pil1, d.pil2, d.pil3, d.st2, d.olehMhs, d.idAju, d.tglAju,
    d.pembimbing2, d.pil21, d.pil22, d.kunci ? 'Ya' : '', d.tglKunci].concat(barisHasil_(d.hasil));
}
function hasilKosong_() { return { tanggal: '', mulai: '', selesai: '', tempat: '', tim: [], timSendiri: false, kunci: false, tglKunci: '' }; }
function barisHasil_(x) {
  x = x || hasilKosong_();
  return [x.tanggal, x.mulai, x.selesai, x.tempat, x.timSendiri ? serTim_(x.tim) : '', x.kunci ? 'Ya' : '', x.tglKunci];
}

/* ====================== DUA SEMINAR: PROPOSAL & HASIL ====================== */
function normSeminar_(v) { return /^has/i.test(teks_(v)) ? 'Hasil' : 'Proposal'; }
/** Proyeksi kelompok ke satu seminar: tanggal/jam/tempat/tim/kunci diambil dari seminar tsb. */
function seminar_(o, sem) {
  sem = normSeminar_(sem);
  if (sem === 'Proposal') return Object.assign({}, o, { seminar: 'Proposal' });
  const x = o.hasil || hasilKosong_();
  return Object.assign({}, o, { seminar: 'Hasil', tanggal: x.tanggal, mulai: x.mulai, selesai: x.selesai, tempat: x.tempat,
    tim: x.timSendiri ? x.tim : (o.tim || []), kunci: x.kunci, tglKunci: x.tglKunci });
}
/** Menulis jadwal & tim hasil proyeksi kembali ke kelompok. */
function kembalikanSeminar_(o, sem, v) {
  if (normSeminar_(sem) === 'Proposal') { ['tanggal', 'mulai', 'selesai', 'tempat', 'tim'].forEach(k => { o[k] = v[k]; }); return o; }
  const x = Object.assign(hasilKosong_(), o.hasil || {});
  ['tanggal', 'mulai', 'selesai', 'tempat'].forEach(k => { x[k] = v[k]; });
  const sendiri = (v.tim || []).some(t => t.nama) && serTim_(v.tim) !== serTim_(o.tim);
  x.timSendiri = sendiri; x.tim = sendiri ? v.tim : [];
  o.hasil = x;
  return o;
}
function hitungParaf_(logs) { const m = {}; (logs || readLog_()).forEach(x => { if (x.status === 'Disetujui') m[x.idKel] = (m[x.idKel] || 0) + 1; }); return m; }
/** Syarat Seminar Hasil: nilai proposal dikunci & minimal bimbingan diparaf. '' = memenuhi. */
function alasanBelumHasil_(o, paraf) {
  const a = [];
  if (!o.kunci) a.push('nilai seminar proposal belum dikunci');
  const n = paraf[o.id] || 0;
  if (n < CONFIG.MIN_BIMBINGAN) a.push('bimbingan diparaf baru ' + n + ' dari ' + CONFIG.MIN_BIMBINGAN);
  return a.join('; ');
}

function readDosen_() {
  const sh = sheetDosen_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const list = sh.getRange(2, 1, n, H_DOSEN.length).getValues()
    .map((r, i) => ({ row: i + 2, nama: teks_(r[0]), nip: teks_(r[1]), prodi: teks_(r[2]), email: teks_(r[3]),
      inisial: teks_(r[4]).toUpperCase(), jabatan: normJabatan_(r[5]), pin: teks_(r[6]),
      koor: (CONFIG.PRODI.find(p => norm_(p.kode) === norm_(r[7])) || {}).kode || '' }))
    .filter(d => d.nama);
  const dipakai = {};
  list.forEach(d => { if (/^[A-Z]{3}$/.test(d.inisial) && !dipakai[d.inisial]) dipakai[d.inisial] = 1; else d.inisial = ''; });
  list.filter(d => !d.inisial).forEach(d => {                 // inisial kosong → dibuat otomatis lalu disimpan
    d.inisial = buatInisial_(d.nama, dipakai);
    dipakai[d.inisial] = 1;
    sh.getRange(d.row, 5).setNumberFormat('@').setValue(d.inisial);
  });
  return list;
}
function normJabatan_(v) { const s = norm_(v); return CONFIG.JABATAN.find(j => norm_(j) === s) || ''; }
function namaInti_(nama) {
  let s = String(nama || '').split(',')[0].trim();
  for (let i = 0; i < 4; i++) s = s.replace(/^(prof\.?|dr\.?|ir\.?|drs\.?|dra\.?|hj?\.?)\s+/i, '');
  return s.replace(/[^A-Za-z\s'-]/g, ' ').trim();
}
/** Inisial 3 huruf kapital, unik: huruf awal tiap kata, dilengkapi konsonan berikutnya dari kata terakhir. */
function buatInisial_(nama, dipakai) {
  const w = namaInti_(nama).toUpperCase().split(/\s+/).filter(Boolean);
  if (!w.length) w.push('DSN');
  let dasar = w.slice(0, 3).map(x => x[0]).join('');
  const sisa = (w.length < 3 ? w[w.length - 1].slice(1) : w[2].slice(1)).replace(/[^A-Z]/g, '');
  const kons = sisa.replace(/[AIUEO]/g, '') + sisa.replace(/[^AIUEO]/g, '') + 'XYZ';
  let i = 0;
  while (dasar.length < 3) dasar += kons[i++] || 'X';
  if (!dipakai[dasar]) return dasar;
  const pref = dasar.slice(0, 2);
  for (const ch of kons + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!dipakai[pref + ch]) return pref + ch;
  for (const a of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') for (const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!dipakai[dasar[0] + a + b]) return dasar[0] + a + b;
  return dasar;
}

function readPengguna_() {
  const sh = sheetUser_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, H_USER.length).getValues().map((r, i) => {
    const a = r[6];
    return {
      row: i + 2, username: norm_(r[0]), pin: teks_(r[1]), nama: teks_(r[2]),
      role: [ROLE.ADMIN, ROLE.KOOR, ROLE.KETUA].find(x => norm_(x) === norm_(r[3])) || '',
      prodi: teks_(r[4]), kelas: teks_(r[5]),
      aktif: a === true || /^(ya|y|true|1|aktif)$/i.test(String(a).trim()) || String(a).trim() === ''
    };
  }).filter(u => u.username && u.role);
}

function readPenetapan_() {
  const sh = sheetPemb_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, H_PEMB.length).getValues()
    .map(r => ({ prodi: teks_(r[0]), ta: normTA_(r[1]), semester: normSem_(r[2]), nama: teks_(r[3]), kuota: Number(r[4]) || 0,
      kuota2: r[5] === '' || r[5] == null ? (Number(r[4]) || 0) : Number(r[5]) || 0 }))
    .filter(x => x.prodi && x.ta && x.semester && x.nama);
}

function readKomposisi_() {
  const sh = sheetKomp_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, H_KOMP.length).getValues()
    .map(r => ({ prodi: teks_(r[0]), ta: normTA_(r[1]), semester: normSem_(r[2]),
      susunan: teks_(r[3]).split(/[;,]/).map(x => x.trim()).filter(Boolean) }))
    .filter(x => x.prodi && x.ta && x.semester);
}

function tanpaRow_(o) { const c = Object.assign({}, o); delete c.row; delete c.pin; return c; }
function tanpaPin_(o) { const c = tanpaRow_(o); c.punyaPin = !!o.pin; return c; }

function readMahasiswa_() {
  const sh = sheetMhs_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, H_MHS.length).getValues().map((r, i) => ({
    row: i + 2, nim: teks_(r[0]), nama: teks_(r[1]), prodi: teks_(r[2]), kelas: teks_(r[3]), angkatan: teks_(r[4]), pin: teks_(r[5]),
    aktif: r[6] === true || /^(ya|y|true|1|aktif)$/i.test(String(r[6]).trim()) || String(r[6]).trim() === '',
    ketua: r[7] === true || /^(ya|y|true|1)$/i.test(String(r[7]).trim())
  })).filter(m => m.nim && m.nama);
}
function readLog_() {
  const sh = sheetLog_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const tz = tz_();
  return sh.getRange(2, 1, n, H_LOG.length).getValues().map((r, i) => ({
    row: i + 2, id: teks_(r[0]), idKel: teks_(r[1]), tanggal: normTgl_(fmt_(r[2], 'yyyy-MM-dd', tz)), kegiatan: teks_(r[3]),
    catatan: teks_(r[4]), oleh: teks_(r[5]), status: teks_(r[6]) || 'Menunggu', catatanDosen: teks_(r[7]), paraf: teks_(r[8]),
    waktuParaf: fmt_(r[9], 'yyyy-MM-dd HH:mm', tz), dibuat: fmt_(r[10], 'yyyy-MM-dd HH:mm', tz)
  })).filter(x => x.id && x.idKel);
}
function readProg_() {
  const sh = sheetProg_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const tz = tz_();
  return sh.getRange(2, 1, n, H_PROG.length).getValues().map((r, i) => ({
    row: i + 2, idKel: teks_(r[0]), tahap: teks_(r[1]), status: teks_(r[2]), catatan: teks_(r[3]), oleh: teks_(r[4]),
    tglAjuan: fmt_(r[5], 'yyyy-MM-dd HH:mm', tz), catatanDosen: teks_(r[6]), diputus: teks_(r[7]), tglPutus: fmt_(r[8], 'yyyy-MM-dd HH:mm', tz)
  })).filter(x => x.idKel && x.tahap);
}

/* ============================== LOGIN ================================ */

function hashPin_(pin) {
  const p = PropertiesService.getScriptProperties();
  let s = p.getProperty('PIN_SALT');
  if (!s) { s = Utilities.getUuid(); p.setProperty('PIN_SALT', s); }
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s + '|' + String(pin), Utilities.Charset.UTF_8);
  return 'h:' + b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('');
}

/** Mencari akun: Pengguna (username) → Mahasiswa (NIM) → Dosen (NIP atau inisial). */
function cariAkun_(un) {
  const u = readPengguna_().find(x => x.username === un);
  if (u) return { kunci: 'u:' + u.username, pin: u.pin, aktif: u.aktif, sh: sheetUser_(), row: u.row, kol: 2 };
  const m = readMahasiswa_().find(x => norm_(x.nim) === un);
  if (m) return { kunci: 'm:' + m.nim, pin: m.pin, aktif: m.aktif, sh: sheetMhs_(), row: m.row, kol: 6 };
  const d = readDosen_().find(x => (x.nip && norm_(x.nip) === un) || norm_(x.inisial) === un);
  if (d) return { kunci: (d.koor ? 'c:' : 'd:') + d.nama, pin: d.pin, aktif: true, sh: sheetDosen_(), row: d.row, kol: 7 };   // koordinator masuk ke mode Koordinator
  return null;
}

/** PIN di sheet boleh diketik biasa; saat pertama dipakai otomatis diubah menjadi hash. */
function login(username, pin) {
  const un = norm_(username);
  const cache = CacheService.getScriptCache();
  const fk = 'F_' + un;
  const gagal = Number(cache.get(fk) || 0);
  if (gagal >= 5) return { ok: false, message: 'Terlalu banyak percobaan. Coba lagi 10 menit lagi.' };
  const a = cariAkun_(un);
  if (a && a.aktif && !a.pin) return { ok: false, message: 'PIN Anda belum dibuat. Hubungi koordinator program studi.' };
  let cocok = false;
  if (a && a.aktif && String(pin || '') !== '') {
    if (a.pin.indexOf('h:') === 0) cocok = a.pin === hashPin_(pin);
    else {
      cocok = String(pin).trim() === a.pin;
      if (cocok) a.sh.getRange(a.row, a.kol).setNumberFormat('@').setValue(hashPin_(pin));
    }
  }
  if (!cocok) {
    cache.put(fk, String(gagal + 1), 600);
    return { ok: false, message: a && !a.aktif ? 'Akun ini dinonaktifkan. Hubungi koordinator.' : 'Username/NIM/NIP atau PIN salah.' };
  }
  cache.remove(fk);
  const token = Utilities.getUuid();
  cache.put('S_' + token, a.kunci, CONFIG.SESI_JAM * 3600);
  return { ok: true, token: token };
}

/** Mahasiswa ketua kelas beralih antara mode 'Mahasiswa' dan 'Ketua Kelas'. */
function gantiMode(token, mode) {
  const u = auth_(token), c = CacheService.getScriptCache();
  if (u.src === 'd') {
    if (!u.koordinatorProdi) return { ok: false, message: 'Anda tidak ditunjuk sebagai koordinator program studi.' };
    c.put('S_' + token, (mode === 'koor' ? 'c:' : 'd:') + u.nama, CONFIG.SESI_JAM * 3600);
    return { ok: true, message: mode === 'koor' ? 'Mode Koordinator ' + u.koordinatorProdi : 'Mode Dosen', data: getData(token) };
  }
  if (u.src !== 'm' || !u.ketuaKelas) return { ok: false, message: 'Anda tidak ditunjuk sebagai ketua kelas.' };
  c.put('S_' + token, (mode === 'ketua' ? 'k:' : 'm:') + u.nim, CONFIG.SESI_JAM * 3600);
  return { ok: true, message: mode === 'ketua' ? 'Mode Ketua Kelas ' + u.kelas : 'Mode Mahasiswa', data: getData(token) };
}
/** Admin menunjuk dosen sebagai Koordinator Program Studi (satu per prodi). p = { nama, prodi } — prodi kosong = cabut. */
function setKoordinator(token, p) {
  const u = auth_(token);
  if (u.role !== ROLE.ADMIN) return { ok: false, message: 'Koordinator program studi ditunjuk oleh admin.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const list = readDosen_(), d = list.find(x => x.nama === teks_(p.nama));
    if (!d) return { ok: false, message: 'Dosen tidak ditemukan.' };
    const prodi = teks_(p.prodi);
    if (prodi && !CONFIG.PRODI.some(x => x.kode === prodi)) return { ok: false, message: 'Program studi tidak dikenal.' };
    const sh = sheetDosen_(), set = (x, v) => sh.getRange(x.row, 8).setNumberFormat('@').setValue(v);
    const lama = prodi ? list.filter(x => x.koor === prodi && x.nama !== d.nama) : [];
    lama.forEach(x => set(x, ''));
    set(d, prodi);
    return { ok: true, message: prodi ? d.nama + ' ditunjuk sebagai Koordinator ' + prodi + (lama.length ? ' (menggantikan ' + lama.map(x => x.nama).join(', ') + ')' : '') + '.' + (d.pin ? '' : ' Dosen ini belum punya PIN login.')
      : 'Penunjukan koordinator ' + d.nama + ' dicabut.', data: getData(token) };
  } finally { lock.releaseLock(); }
}
/** Koordinator menunjuk (atau mencabut) ketua kelas dari daftar mahasiswa. Satu ketua per kelas per prodi. */
function setKetuaKelas(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const list = readMahasiswa_(), m = list.find(x => x.nim === teks_(p.nim));
    if (!m || (u.role === ROLE.KOOR && m.prodi !== u.prodi)) return { ok: false, message: 'Mahasiswa tidak ditemukan.' };
    const sh = sheetMhs_(), set = (x, v) => sh.getRange(x.row, 8).setNumberFormat('@').setValue(v ? 'Ya' : '');
    let lama = [];
    if (p.ketua) {
      if (!m.aktif) return { ok: false, message: 'Mahasiswa nonaktif tidak dapat ditunjuk sebagai ketua kelas.' };
      lama = list.filter(x => x.ketua && x.nim !== m.nim && x.prodi === m.prodi && norm_(x.kelas) === norm_(m.kelas));
      lama.forEach(x => set(x, false));
    }
    set(m, !!p.ketua);
    return { ok: true, message: p.ketua ? m.nama + ' ditunjuk sebagai ketua kelas ' + m.kelas + (lama.length ? ' (menggantikan ' + lama.map(x => x.nama).join(', ') + ')' : '') + '.' : 'Ketua kelas ' + m.kelas + ' dicabut.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

function logout(token) { if (token) CacheService.getScriptCache().remove('S_' + token); return true; }

function auth_(token) {
  const cache = CacheService.getScriptCache();
  let k = token ? cache.get('S_' + token) : null;
  if (!k) throw new Error('SESI_HABIS: silakan masuk kembali.');
  if (!/^[umdkc]:/.test(k)) k = 'u:' + k;                      // sesi versi lama
  const id = k.slice(2);
  let u = null;
  if (k[0] === 'u') {
    const x = readPengguna_().find(z => z.username === id && z.aktif);
    if (x) u = Object.assign(x, { src: 'u', sh: sheetUser_(), kol: 2 });
  } else if (k[0] === 'm' || k[0] === 'k') {
    // 'k' = mahasiswa yang ditunjuk sebagai ketua kelas sedang memakai mode Ketua Kelas
    const m = readMahasiswa_().find(z => z.nim === id && z.aktif);
    if (m && k[0] === 'k' && !m.ketua) k = 'm:' + m.nim;
    if (m) u = { src: 'm', role: k[0] === 'k' ? ROLE.KETUA : ROLE.MHS, username: m.nim, nim: m.nim, nama: m.nama, prodi: m.prodi, kelas: m.kelas,
      ketuaKelas: m.ketua, pin: m.pin, row: m.row, sh: sheetMhs_(), kol: 6 };
  } else {
    // 'c' = dosen yang ditunjuk sebagai Koordinator Program Studi sedang memakai mode Koordinator
    const d = readDosen_().find(z => z.nama === id);
    if (d && k[0] === 'c' && !d.koor) k = 'd:' + d.nama;
    if (d) u = { src: 'd', role: k[0] === 'c' ? ROLE.KOOR : ROLE.DOSEN, username: d.nip || d.inisial, nama: d.nama, prodi: k[0] === 'c' ? d.koor : d.prodi,
      inisial: d.inisial, koordinatorProdi: d.koor, nip: d.nip, email: d.email, jabatan: d.jabatan, prodiDosen: d.prodi, pin: d.pin, row: d.row, sh: sheetDosen_(), kol: 7 };
  }
  if (!u) throw new Error('SESI_HABIS: akun tidak aktif.');
  cache.put('S_' + token, k, CONFIG.SESI_JAM * 3600);
  return u;
}
function pengelola_(u) { return u.role === ROLE.ADMIN || u.role === ROLE.KOOR; }
function wajibPengelola_(u) { if (!pengelola_(u)) throw new Error('Akses ditolak: fitur ini khusus koordinator/admin.'); }
function anggota_(u, o) { return u.role === ROLE.MHS && (o.nim === u.nim || o.nim2 === u.nim); }
function pembimbingKel_(u, o) { return u.role === ROLE.DOSEN && [o.pembimbing, o.pembimbing2].some(n => n && norm_(n) === norm_(u.nama)); }
function pengujiKel_(u, o) { return u.role === ROLE.DOSEN && namaTim_(o).concat(namaTim_(seminar_(o, 'Hasil'))).some(n => norm_(n) === norm_(u.nama)); }

function bisaLihat_(u, o) {
  if (u.role === ROLE.ADMIN) return true;
  if (u.role === ROLE.KOOR) return o.prodi === u.prodi;
  if (u.role === ROLE.KETUA) return o.prodi === u.prodi && norm_(o.kelas) === norm_(u.kelas);
  if (u.role === ROLE.MHS) return anggota_(u, o);
  if (u.role === ROLE.DOSEN) return pembimbingKel_(u, o) || pengujiKel_(u, o) || peminat_(u, o);
  return false;
}
/** Dosen dapat melihat kelompok yang sudah diajukan & memilihnya (belum ditetapkan). */
function peminat_(u, o) {
  return u.role === ROLE.DOSEN && o.status === STATUS.AJU && !o.pembimbing && [o.pil1, o.pil2, o.pil3, o.pil21, o.pil22].some(n => n && norm_(n) === norm_(u.nama));
}

/* ========================= PENGATURAN PERIODE ======================== */

function readPengaturan_() {
  const sh = sheetPer_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const tz = tz_();
  return sh.getRange(2, 1, n, H_PER.length).getValues().map(r => ({
    prodi: teks_(r[0]), ta: normTA_(r[1]), semester: normSem_(r[2]),
    mode: norm_(r[3]).indexOf('koor') === 0 ? 'Koordinator' : 'Mahasiswa', batas: normTgl_(fmt_(r[4], 'yyyy-MM-dd', tz))
  })).filter(x => x.prodi && x.ta && x.semester);
}
function pengaturanUntuk_(prodi, ta, sem, list) {
  return (list || readPengaturan_()).find(x => x.prodi === prodi && x.ta === ta && x.semester === sem) ||
    { prodi: prodi, ta: ta, semester: sem, mode: CONFIG.MODE_DEFAULT, batas: '' };
}
function lewatBatas_(set) {
  return !!set.batas && Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd') > set.batas;
}
function savePengaturan(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const prodi = u.role === ROLE.KOOR ? u.prodi : teks_(p.prodi);
    const ta = normTA_(p.ta), sem = normSem_(p.semester);
    if (!CONFIG.PRODI.some(x => x.kode === prodi)) return { ok: false, message: 'Pilih program studi.' };
    if (!ta || !sem) return { ok: false, message: 'Pilih tahun akademik dan semester.' };
    const mode = p.mode === 'Koordinator' ? 'Koordinator' : 'Mahasiswa';
    const batas = normTgl_(p.batas);
    const semua = readPengaturan_().filter(x => !(x.prodi === prodi && x.ta === ta && x.semester === sem));
    semua.push({ prodi: prodi, ta: ta, semester: sem, mode: mode, batas: batas });
    const sh = sheetPer_();
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, H_PER.length).clearContent();
    const rg = sh.getRange(2, 1, semua.length, H_PER.length);
    rg.setNumberFormat('@');
    rg.setValues(semua.map(x => [x.prodi, x.ta, x.semester, x.mode, x.batas]));
    return { ok: true, message: 'Pengaturan ' + prodi + ' · ' + ta + ' ' + sem + ' disimpan: kelompok dibentuk oleh ' + mode.toLowerCase() +
      (batas ? ', batas pengajuan ' + batas : '') + '.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/* ============================== GET DATA ============================= */

function getData(token) {
  const u = auth_(token);
  const semua = readJadwal_();
  const lihat = semua.filter(o => bisaLihat_(u, o));
  const ids = {}; lihat.forEach(o => { ids[o.id] = 1; });
  const slot = !pengelola_(u) ? [] : semua.filter(o => !ids[o.id] && ((o.tanggal && o.mulai) || (o.hasil.tanggal && o.hasil.mulai)))
    .map(o => ({ id: o.id, prodi: o.prodi, nim: o.nim, nama: o.nama, nama2: o.nama2, nim2: o.nim2, tanggal: o.tanggal, mulai: o.mulai,
      selesai: o.selesai, tempat: o.tempat, pembimbing: o.pembimbing, pembimbing2: o.pembimbing2, tim: o.tim, hasil: o.hasil, ta: o.ta, semester: o.semester }));
  const logAll = readLog_(), paraf = hitungParaf_(logAll);
  lihat.forEach(o => {
    o.hasil.alasan = alasanBelumHasil_(o, paraf); o.hasil.paraf = paraf[o.id] || 0;
    o.kodeDok = {};                                  // kode QR dokumen (daftar hadir & berita acara per mahasiswa)
    SEMINAR.forEach(sm => { if (!seminar_(o, sm).tanggal) return;
      [DOK.HADIR, DOK.BA].forEach(dk => [o.nim, o.nim2].filter(Boolean).forEach(n => { o.kodeDok[[sm, dk, n].join('|')] = kodeDok_(o.id, sm, dk, n); })); });
  });
  const kunciDari = (o, sem) => normSeminar_(sem) === 'Hasil' ? o.hasil.kunci : o.kunci;
  const penetapan = u.role === ROLE.DOSEN ? [] : readPenetapan_().filter(x => u.role === ROLE.ADMIN || x.prodi === u.prodi).map(x => {
    const sp = semua.filter(o => o.prodi === x.prodi && o.ta === x.ta && o.semester === x.semester);
    const pra = sp.filter(o => !o.pembimbing);
    return Object.assign(x, {
      terpakai: sp.filter(o => norm_(o.pembimbing) === norm_(x.nama)).length,
      terpakai2: sp.filter(o => norm_(o.pembimbing2) === norm_(x.nama)).length,
      peminat: [1, 2, 3].map(k => pra.filter(o => norm_(o['pil' + k]) === norm_(x.nama)).length),
      peminat2: [1, 2].map(k => pra.filter(o => norm_(o['pil2' + k]) === norm_(x.nama)).length)
    });
  });
  let sekelas = [];
  if (u.role === ROLE.MHS) {
    const akt = periodeAktif_();
    sekelas = readMahasiswa_().filter(m => m.prodi === u.prodi && norm_(m.kelas) === norm_(u.kelas) && m.aktif)
      .map(m => ({ nim: m.nim, nama: m.nama, kelas: m.kelas,
        sudah: semua.some(o => o.ta === akt.ta && o.semester === akt.semester && (o.nim === m.nim || o.nim2 === m.nim)) }));
  }
  let akun = [];
  if (u.role === ROLE.ADMIN) akun = readPengguna_();
  else if (u.role === ROLE.KOOR) akun = readPengguna_().filter(x => x.role === ROLE.KETUA && x.prodi === u.prodi);
  let mhs = [];
  if (u.role === ROLE.ADMIN) mhs = readMahasiswa_();
  else if (u.role === ROLE.KOOR) mhs = readMahasiswa_().filter(m => m.prodi === u.prodi);
  else if (u.role === ROLE.KETUA) mhs = readMahasiswa_().filter(m => m.prodi === u.prodi && norm_(m.kelas) === norm_(u.kelas));
  const logbook = logAll.filter(x => ids[x.idKel]).map(tanpaRow_);
  const progres = readProg_().filter(x => ids[x.idKel]).map(tanpaRow_);
  return {
    title: CONFIG.APP_TITLE, instansi: CONFIG.INSTANSI, jurusan: CONFIG.JURUSAN,
    prodi: CONFIG.PRODI, durasi: CONFIG.DURASI_MENIT, kuotaDefault: CONFIG.KUOTA_DEFAULT, cekRuang: CONFIG.CEK_BENTROK_RUANG,
    periodeAktif: periodeAktif_(), bulanGanjil: CONFIG.BULAN_MULAI_GANJIL, bulanGenap: CONFIG.BULAN_MULAI_GENAP,
    komposisi: readKomposisi_().filter(x => u.role === ROLE.ADMIN || x.prodi === u.prodi || !pengelola_(u)),
    susunanDefault: CONFIG.SUSUNAN_DEFAULT, jabatan: CONFIG.JABATAN, tahapan: CONFIG.TAHAPAN,
    user: { username: u.username, nama: u.nama, role: u.role, prodi: u.prodi, kelas: u.kelas, nim: u.nim || '', inisial: u.inisial || '', ketuaKelas: !!u.ketuaKelas, koordinatorProdi: u.koordinatorProdi || '',
      dosen: u.src === 'd', nip: u.nip || '', email: u.email || '', jabatan: u.jabatan || '', prodiDosen: u.prodiDosen || '',
      spes: u.src === 'd' ? ((spesAktif_(u.nama) || {}).id || '') : '' },
    jadwal: lihat.map(tanpaRow_), slot: slot,
    batal: !pengelola_(u) ? [] : readJadwal_(true).filter(o => o.status === STATUS.BATAL && bisaLihat_(u, o)).map(o => ({ id: o.id, prodi: o.prodi, nim: o.nim, nama: o.nama, nim2: o.nim2, nama2: o.nama2, kelas: o.kelas, judul: o.judul, pembimbing: o.pembimbing, pembimbing2: o.pembimbing2, ta: o.ta, semester: o.semester, catatan: o.catatan, diubah: o.diubah })), penetapan: penetapan, sekelas: sekelas,
    pengaturan: readPengaturan_().filter(x => u.role === ROLE.ADMIN || x.prodi === u.prodi), modeDefault: CONFIG.MODE_DEFAULT,
    hariIni: Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'),
    dosen: readDosen_().map(d => pengelola_(u) ? tanpaPin_(d) : { nama: d.nama, inisial: d.inisial, prodi: d.prodi, email: d.email, jabatan: d.jabatan }),
    akun: akun.map(tanpaRow_), mahasiswa: mhs.map(tanpaPin_), logbook: logbook, progres: progres,
    nilai: u.role === ROLE.KETUA ? [] : readNilai_().filter(x => ids[x.idKel] && (u.role !== ROLE.MHS || lihat.some(o => o.id === x.idKel && kunciDari(o, x.seminar)))).map(tanpaRow_),
    ba: readBA_().filter(x => ids[x.idKel]).map(tanpaRow_),
    ttd: readTtd_().filter(x => ids[x.idKel]).map(tanpaRow_),
    urlApp: urlApp_(), halamanMasuk: infoMasuk_(), istilah: CONFIG.ISTILAH, namaJurusan: CONFIG.NAMA_JURUSAN, zonaWaktu: CONFIG.ZONA_WAKTU, kotaTtd: CONFIG.KOTA_TTD,
    nipDosen: u.role === ROLE.KETUA ? {} : readDosen_().reduce((m, d) => { m[d.nama] = d.nip; return m; }, {}),
    rubrik: readRubrik_().filter(x => u.role === ROLE.ADMIN || x.prodi === u.prodi || u.role === ROLE.DOSEN),
    rubrikDefault: CONFIG.RUBRIK, skalaHuruf: CONFIG.SKALA_HURUF,
    skala: readSkala_().filter(x => u.role === ROLE.ADMIN || x.prodi === u.prodi || u.role === ROLE.DOSEN || u.role === ROLE.MHS), bobotPemb: CONFIG.BOBOT_PEMBIMBING, bobotUji: CONFIG.BOBOT_PENGUJI, minBimbingan: CONFIG.MIN_BIMBINGAN,
    ssUrl: u.role === ROLE.ADMIN ? getSS_().getUrl() : ''
  };
}

/* ========================== CEK BENTROK ============================== */

function cariBentrok_(item, list) {
  const out = [];
  const s = keMenit_(item.mulai), e = keMenit_(item.selesai);
  if (!item.tanggal || s == null || e == null) return out;
  const peranDari = x => [['Pembimbing', x.pembimbing], ['Pembimbing 2', x.pembimbing2]].concat((x.tim || []).map(t => ['Penguji (' + t.peran + ')', t.nama])).filter(z => z[1]);
  const peranItem = peranDari(item), semItem = normSeminar_(item.seminar);
  const slot = [];
  list.forEach(x => SEMINAR.forEach(sm => slot.push(seminar_(x, sm))));     // kedua seminar setiap kelompok
  slot.forEach(o => {
    if (item.id && o.id === item.id && o.seminar === semItem) return;
    if (o.tanggal !== item.tanggal) return;
    const os = keMenit_(o.mulai), oe = keMenit_(o.selesai);
    if (os == null || oe == null || !(s < oe && os < e)) return;
    const lawan = { id: o.id, nama: o.nama, nama2: o.nama2, nim: o.nim, prodi: o.prodi, tanggal: o.tanggal,
      mulai: o.mulai, selesai: o.selesai, tempat: o.tempat, seminar: o.seminar };
    peranItem.forEach(([peran, nm]) => {
      peranDari(o).forEach(([peranLain, nmLain]) => {
        if (nmLain && norm_(nmLain) === norm_(nm)) out.push({ tipe: 'dosen', nama: nm, peran: peran, peranLain: peranLain, lawan: lawan });
      });
    });
    if (CONFIG.CEK_BENTROK_RUANG && item.tempat && o.tempat && norm_(item.tempat) === norm_(o.tempat)) {
      out.push({ tipe: 'ruang', nama: item.tempat, lawan: lawan });
    }
  });
  return out;
}

/* ========================= SIMPAN KELOMPOK =========================== */

function bersihkan_(p) {
  p = p || {};
  return {
    id: teks_(p.id), prodi: teks_(p.prodi), kelas: teks_(p.kelas),
    nim: teks_(p.nim), nama: teks_(p.nama), nim2: teks_(p.nim2), nama2: teks_(p.nama2),
    judul: teks_(p.judul), pembimbing: teks_(p.pembimbing), pembimbing2: teks_(p.pembimbing2),
    tim: Array.isArray(p.tim) ? p.tim.map(t => ({ peran: teks_(t && t.peran), nama: teks_(t && t.nama) })).filter(t => t.peran) : [],
    tanggal: normTgl_(p.tanggal), mulai: normJam_(p.mulai), selesai: normJam_(p.selesai), tempat: teks_(p.tempat),
    ta: normTA_(p.ta), semester: normSem_(p.semester), status: normStatus_(p.status), catatan: teks_(p.catatan)
  };
}

function saveKelompok(token, p) {
  const u = auth_(token);
  if (!pengelola_(u) && u.role !== ROLE.KETUA) return { ok: false, message: 'Akses ditolak.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    let d = bersihkan_(p);
    const sem = normSeminar_(p && p.seminar);
    const list = readJadwal_();
    const ex = d.id ? list.find(o => o.id === d.id) : null;
    if (d.id && !ex) return { ok: false, message: 'Data tidak ditemukan (mungkin sudah dihapus).' };
    if (ex && !bisaLihat_(u, ex)) return { ok: false, message: 'Akses ditolak.' };
    const akt = periodeAktif_();

    if (u.role === ROLE.KETUA) {
      // Ketua kelas hanya melengkapi judul kelompok yang dibentuk koordinator, lalu mengajukannya.
      if (!ex) return { ok: false, message: 'Kelompok dibentuk oleh koordinator program studi.' };
      if (ex.olehMhs) return { ok: false, message: 'Kelompok bentukan mahasiswa diubah oleh mahasiswa sendiri; ketua kelas mengajukan atau mengembalikannya.' };
      if ([STATUS.BENTUK, STATUS.AJU, STATUS.KEMBALI].indexOf(ex.status) < 0) return { ok: false, message: 'Kelompok ini sudah diverifikasi koordinator sehingga tidak dapat diubah.' };
      if (!d.judul) return { ok: false, message: 'Judul tugas akhir wajib diisi.' };
      d = Object.assign({}, ex, { judul: d.judul, status: STATUS.AJU });
    } else {
      if (u.role === ROLE.KOOR) d.prodi = u.prodi;
      // anggota diambil dari daftar mahasiswa bila tersedia (nama & kelas mengikuti daftar)
      const daftar = readMahasiswa_().filter(m => m.prodi === d.prodi);
      if (daftar.length) {
        for (const k of [['nim', 'nama'], ['nim2', 'nama2']]) {
          if (!d[k[0]]) continue;
          const m = daftar.find(z => z.nim === d[k[0]]);
          if (!m) return { ok: false, message: 'NIM ' + d[k[0]] + ' tidak ada di daftar mahasiswa prodi ' + d.prodi + '.' };
          d[k[1]] = m.nama;
          if (k[0] === 'nim' && !d.kelas) d.kelas = m.kelas;
        }
      }
      if (ex) ['pil1', 'pil2', 'pil3', 'pil21', 'pil22', 'st2', 'olehMhs', 'idAju', 'tglAju', 'kunci', 'tglKunci'].forEach(k => { d[k] = ex[k]; });
      d.hasil = ex ? JSON.parse(JSON.stringify(ex.hasil)) : hasilKosong_();
      if (sem === 'Hasil') {
        // form dibuka pada mode Seminar Hasil: jadwal & tim yang dikirim milik seminar hasil
        if (!ex) return { ok: false, message: 'Kelompok baru dibentuk pada mode Seminar Proposal.' };
        const v = { tanggal: d.tanggal, mulai: d.mulai, selesai: d.selesai, tempat: d.tempat, tim: d.tim };
        ['tanggal', 'mulai', 'selesai', 'tempat', 'tim'].forEach(k => { d[k] = ex[k]; });
        kembalikanSeminar_(d, 'Hasil', v);
      }
      const pembUbah = ex && (norm_(ex.pembimbing) !== norm_(d.pembimbing) || norm_(ex.pembimbing2) !== norm_(d.pembimbing2));
      if (ex && ex.kunci && (pembUbah || serTim_(ex.tim) !== serTim_(d.tim)))
        return { ok: false, message: 'Nilai seminar proposal sudah dikunci; buka kunci dulu untuk mengubah pembimbing/tim penguji proposal.' };
      if (ex && ex.hasil.kunci && (pembUbah || serTim_(seminar_(ex, 'Hasil').tim) !== serTim_(seminar_(d, 'Hasil').tim)))
        return { ok: false, message: 'Nilai seminar hasil sudah dikunci; buka kunci dulu untuk mengubah pembimbing/tim penguji hasil.' };
      if (d.nim2 && (!ex || ex.nim2 !== d.nim2)) d.st2 = 'Diterima';     // anggota yang ditetapkan koordinator
      if (!d.nim2) d.st2 = '';
      if (!d.status) d.status = ex ? ex.status : (d.judul ? STATUS.VERIF : STATUS.BENTUK);
      if (d.status === STATUS.JADWAL) d.status = STATUS.VERIF;
      if (ex && ex.judul && d.judul && ex.judul !== d.judul && [STATUS.VERIF, STATUS.JADWAL].indexOf(ex.status) >= 0) catatJudul_(ex, d.judul, u.nama);
      if ((!d.ta || !d.semester) && d.tanggal) { const pr = periodeDari_(d.tanggal); d.ta = d.ta || pr.ta; d.semester = d.semester || pr.semester; }
      if (!d.ta || !d.semester) { d.ta = d.ta || akt.ta; d.semester = d.semester || akt.semester; }
    }

    // ---- validasi umum ----
    const wajib = [['nama', 'Nama mahasiswa'], ['nim', 'NIM'], ['kelas', 'Kelas']];
    if (PRA_AJU.concat([STATUS.AJU]).indexOf(d.status) < 0 || d.status === STATUS.KEMBALI && !d.olehMhs) wajib.push(['pembimbing', 'Pembimbing']);
    if (d.status !== STATUS.BENTUK && d.status !== STATUS.DRAF) wajib.push(['judul', 'Judul']);
    const kosong = wajib.filter(([k]) => !d[k]).map(([, l]) => l);
    if (kosong.length) return { ok: false, message: 'Lengkapi: ' + kosong.join(', ') };
    if (!CONFIG.PRODI.some(x => x.kode === d.prodi)) return { ok: false, message: 'Program studi tidak dikenal.' };
    if (!!d.nim2 !== !!d.nama2) return { ok: false, message: 'Anggota kedua: isi nama dan NIM sekaligus, atau kosongkan keduanya.' };
    if (d.nim2 && d.nim2 === d.nim) return { ok: false, message: 'NIM anggota 1 dan 2 tidak boleh sama.' };
    const t = d.ta.split('/');
    if (!d.ta || Number(t[1]) !== Number(t[0]) + 1) return { ok: false, message: 'Tahun akademik tidak valid (contoh: 2026/2027).' };
    if (!d.semester) return { ok: false, message: 'Semester wajib Ganjil atau Genap.' };
    const nimKu = [d.nim, d.nim2].filter(Boolean);
    const dobel = list.find(o => o.id !== d.id && o.ta === d.ta && o.semester === d.semester &&
      [o.nim, o.nim2].some(n => n && nimKu.indexOf(n) >= 0));
    if (dobel) return { ok: false, message: 'NIM ' + nimKu.filter(n => n === dobel.nim || n === dobel.nim2).join(', ') + ' sudah terdaftar di kelompok lain pada ' + d.ta + ' ' + d.semester + '.' };

    // ---- penjadwalan & tim penguji (koordinator/admin) ----
    if (pengelola_(u)) {
      for (const sm of SEMINAR) {
        const errJ = validasiJadwal_(seminar_(d, sm));
        if (errJ) return { ok: false, message: (sm === 'Hasil' ? 'Seminar hasil: ' : '') + errJ };
      }
      if (d.status === STATUS.KEMBALI && !d.catatan) return { ok: false, message: 'Tuliskan catatan alasan pengembalian untuk ketua kelas.' };
      if (d.hasil.tanggal && (!ex || ex.hasil.tanggal !== d.hasil.tanggal)) {
        const al = alasanBelumHasil_(d, hitungParaf_());
        if (al) return { ok: false, message: 'Seminar hasil belum dapat dijadwalkan: ' + al + '.' };
      }
      const bentrok = SEMINAR.reduce((a, sm) => a.concat(cariBentrok_(seminar_(d, sm), list)), []);
      if (bentrok.length) return { ok: false, message: 'Jadwal bentrok — data tidak disimpan.', conflicts: bentrok };
      if (d.status === STATUS.VERIF && jadwalLengkap_(d, susunanUntuk_(d.prodi, d.ta, d.semester))) d.status = STATUS.JADWAL;
    }

    const now = stempel_();
    d.dibuat = ex ? (ex.dibuat || now) : now;
    d.diubah = now;
    d.oleh = ex ? ex.oleh : u.username;
    const sh = sheetJadwal_();
    if (ex) tulisBaris_(sh, ex.row, barisJadwal_(d));
    else { d.id = Utilities.getUuid(); tulisBaris_(sh, sh.getLastRow() + 1, barisJadwal_(d)); }
    const msg = u.role === ROLE.KETUA ? 'Judul diajukan ke koordinator untuk diverifikasi.'
      : (ex ? 'Kelompok diperbarui (' + d.status + ').' : 'Kelompok dibentuk (' + d.status + ').');
    return { ok: true, message: msg, data: getData(token) };
  } finally {
    lock.releaseLock();
  }
}

/** Validasi jadwal & tim (jadwal boleh belum lengkap; status Terjadwal hanya bila lengkap). */
function validasiJadwal_(d) {
  if (d.mulai && d.selesai && keMenit_(d.mulai) >= keMenit_(d.selesai)) return 'Jam selesai harus setelah jam mulai.';
  const nm = (d.tim || []).map(t => t.nama).filter(Boolean);
  const dobel = nm.find((n, i) => nm.findIndex(x => norm_(x) === norm_(n)) !== i);
  if (dobel) return dobel + ' tercantum lebih dari sekali di tim penguji.';
  if (nm.some(n => norm_(n) === norm_(d.pembimbing) || (d.pembimbing2 && norm_(n) === norm_(d.pembimbing2)))) return 'Pembimbing 1/2 tidak boleh merangkap anggota tim penguji kelompoknya.';
  if (d.pembimbing && d.pembimbing2 && norm_(d.pembimbing) === norm_(d.pembimbing2)) return 'Pembimbing 1 dan 2 harus berbeda.';
  return '';
}

/**
 * Simpan banyak jadwal sekaligus (tampilan Penjadwalan, simpan otomatis).
 * items: [{ id, tanggal, mulai, selesai, tempat, tim:[{peran,nama}] }]
 * Hanya kelompok berstatus Diverifikasi/Terjadwal. Bentrok → item tsb tidak disimpan.
 */
function saveJadwalBatch(token, items) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const list = readJadwal_(), komp = readKomposisi_(), sh = sheetJadwal_(), now = stempel_();
    let paraf = null;
    const hasil = (items || []).map(p => {
      const ex = list.find(o => o.id === teks_(p.id));
      const sem = normSeminar_(p.seminar);
      if (!ex || !bisaLihat_(u, ex)) return { id: p.id, ok: false, message: 'Data tidak ditemukan.' };
      if (ex.status !== STATUS.VERIF && ex.status !== STATUS.JADWAL) return { id: p.id, ok: false, message: 'Kelompok belum diverifikasi.' };
      const lama = seminar_(ex, sem);
      const b = bersihkan_(Object.assign({}, lama, p, { status: ex.status }));
      const v = { tanggal: b.tanggal, mulai: b.mulai, selesai: b.selesai, tempat: b.tempat, tim: b.tim };
      if (lama.kunci && serTim_(lama.tim) !== serTim_(v.tim)) return { id: p.id, ok: false, message: 'Nilai seminar ' + sem.toLowerCase() + ' sudah dikunci; tim penguji tidak dapat diubah.' };
      if (sem === 'Hasil' && v.tanggal && v.tanggal !== lama.tanggal) {
        paraf = paraf || hitungParaf_();
        const al = alasanBelumHasil_(ex, paraf);
        if (al) return { id: p.id, ok: false, message: 'Belum memenuhi syarat seminar hasil: ' + al + '.' };
      }
      const d = kembalikanSeminar_(JSON.parse(JSON.stringify(ex)), sem, v);
      d.row = ex.row;
      if (sem === 'Proposal' && d.tanggal) { const pr = periodeDari_(d.tanggal); d.ta = pr.ta; d.semester = pr.semester; }
      const err = validasiJadwal_(seminar_(d, sem));
      if (err) return { id: p.id, ok: false, message: err };
      const bentrok = cariBentrok_(seminar_(d, sem), list);
      if (bentrok.length) return { id: p.id, ok: false, message: 'Jadwal bentrok — tidak disimpan.', conflicts: bentrok };
      d.status = jadwalLengkap_(d, susunanUntuk_(d.prodi, d.ta, d.semester, komp)) ? STATUS.JADWAL : STATUS.VERIF;
      d.diubah = now;
      tulisBaris_(sh, ex.row, barisJadwal_(d));
      Object.assign(ex, d);                                  // agar item berikutnya dicek terhadap data terbaru
      return { id: p.id, ok: true, item: tanpaRow_(d) };
    });
    return { ok: true, hasil: hasil, waktu: now.slice(11, 16) };
  } finally {
    lock.releaseLock();
  }
}

/** Susunan tim penguji per prodi & periode, mis. ['Ketua','Sekretaris','Anggota','Anggota']. */
function saveKomposisi(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const prodi = u.role === ROLE.KOOR ? u.prodi : teks_(p.prodi);
    const ta = normTA_(p.ta), sem = normSem_(p.semester);
    if (!CONFIG.PRODI.some(x => x.kode === prodi)) return { ok: false, message: 'Pilih program studi.' };
    if (!ta || !sem) return { ok: false, message: 'Pilih tahun akademik dan semester.' };
    const sus = (p.susunan || []).map(x => teks_(x).replace(/[;:,]/g, ' ').trim()).filter(Boolean);
    if (!sus.length || sus.length > 8) return { ok: false, message: 'Tim penguji terdiri dari 1 sampai 8 peran.' };
    const semua = readKomposisi_().filter(x => !(x.prodi === prodi && x.ta === ta && x.semester === sem));
    semua.push({ prodi: prodi, ta: ta, semester: sem, susunan: sus });
    const sh = sheetKomp_();
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, H_KOMP.length).clearContent();
    const rg = sh.getRange(2, 1, semua.length, H_KOMP.length);
    rg.setNumberFormat('@');
    rg.setValues(semua.map(x => [x.prodi, x.ta, x.semester, x.susunan.join('; ')]));
    return { ok: true, message: 'Susunan tim penguji ' + prodi + ' · ' + ta + ' ' + sem + ' disimpan (' + sus.join(', ') + ').', data: getData(token) };
  } finally {
    lock.releaseLock();
  }
}

const BELUM_JALAN = ['Draf', 'Menunggu Anggota', 'Siap Diajukan', 'Dibentuk', 'Diajukan', 'Dikembalikan'];
/** Hapus permanen hanya untuk kelompok yang belum berjalan (belum diverifikasi dan belum punya logbook berparaf). */
function deleteKelompok(token, id) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ex = readJadwal_().find(o => o.id === id);
    if (!ex || !bisaLihat_(u, ex)) return { ok: false, message: 'Data tidak ditemukan.' };
    if (!pengelola_(u)) return { ok: false, message: 'Kelompok hanya dapat dihapus oleh koordinator.' };
    if (BELUM_JALAN.indexOf(ex.status) < 0) return { ok: false, message: 'Kelompok yang sudah diverifikasi tidak dapat dihapus. Pakai Batalkan kelompok supaya riwayat dan dokumennya tetap tersimpan.' };
    if (readLog_().some(x => x.idKel === id && x.status === 'Disetujui')) return { ok: false, message: 'Kelompok ini sudah punya catatan bimbingan yang diparaf. Pakai Batalkan kelompok.' };
    sheetJadwal_().deleteRow(ex.row);
    return { ok: true, message: 'Kelompok ' + ex.nama + (ex.nama2 ? ' & ' + ex.nama2 : '') + ' dihapus.', data: getData(token) };
  } finally {
    lock.releaseLock();
  }
}
/**
 * Membatalkan kelompok yang sudah berjalan (Diverifikasi/Terjadwal). Riwayat, nilai, dan tanda tangan tetap tersimpan,
 * QR dokumen tetap dapat diverifikasi, tetapi kelompok keluar dari jadwal, beban, kuota, dan rekap. p = { id, alasan }
 */
function batalkanKelompok(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  p = p || {};
  const alasan = teks_(p.alasan).slice(0, 200);
  if (!alasan) return { ok: false, message: 'Tuliskan alasan pembatalan.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const o = readJadwal_().find(x => x.id === teks_(p.id));
    if (!o || !bisaLihat_(u, o)) return { ok: false, message: 'Kelompok tidak ditemukan.' };
    if ([STATUS.VERIF, STATUS.JADWAL].indexOf(o.status) < 0) return { ok: false, message: 'Kelompok yang belum diverifikasi cukup dihapus.' };
    if (o.kunci || o.hasil.kunci) return { ok: false, message: 'Nilai kelompok ini sudah dikunci. Buka kuncinya dulu jika memang harus dibatalkan.' };
    o.catatan = 'Dibatalkan ' + Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd') + ' oleh ' + (u.role === ROLE.ADMIN ? 'admin' : 'koordinator') + ': ' + alasan;
    o.status = STATUS.BATAL; o.diubah = stempel_();
    tulisBaris_(sheetJadwal_(), o.row, barisJadwal_(o));
    return { ok: true, message: 'Kelompok ' + o.nama + (o.nama2 ? ' & ' + o.nama2 : '') + ' dibatalkan.', data: getData(token) };
  } finally { lock.releaseLock(); }
}
/** Memulihkan kelompok yang dibatalkan, selama anggotanya belum masuk kelompok lain pada periode yang sama. */
function pulihkanKelompok(token, id) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const semua = readJadwal_(true), o = semua.find(x => x.id === teks_(id));
    if (!o || o.status !== STATUS.BATAL || !bisaLihat_(u, o)) return { ok: false, message: 'Kelompok dibatalkan tidak ditemukan.' };
    const nimKu = [o.nim, o.nim2].filter(Boolean);
    const lain = semua.find(x => x.id !== o.id && x.status !== STATUS.BATAL && x.ta === o.ta && x.semester === o.semester && [x.nim, x.nim2].some(n => n && nimKu.indexOf(n) >= 0));
    if (lain) return { ok: false, message: 'Tidak dapat dipulihkan: ' + nimKu.filter(n => n === lain.nim || n === lain.nim2).join(', ') + ' sudah masuk kelompok lain periode ini.' };
    o.status = jadwalLengkap_(o) ? STATUS.JADWAL : STATUS.VERIF; o.catatan = ''; o.diubah = stempel_();
    tulisBaris_(sheetJadwal_(), o.row, barisJadwal_(o));
    return { ok: true, message: 'Kelompok ' + o.nama + (o.nama2 ? ' & ' + o.nama2 : '') + ' dipulihkan (' + o.status + ').', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/* ===================== PENETAPAN PEMBIMBING ========================= */

/** p = { prodi, ta, semester, items: [{ nama, kuota }] } — mengganti seluruh penetapan prodi+periode tsb. */
function savePenetapan(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const prodi = u.role === ROLE.KOOR ? u.prodi : teks_(p.prodi);
    const ta = normTA_(p.ta), sem = normSem_(p.semester);
    if (!CONFIG.PRODI.some(x => x.kode === prodi)) return { ok: false, message: 'Pilih program studi.' };
    if (!ta || !sem) return { ok: false, message: 'Pilih tahun akademik dan semester.' };
    const kq = v => Math.max(0, Math.min(50, isNaN(Number(v)) || v === '' || v == null ? CONFIG.KUOTA_DEFAULT : Number(v)));
    const items = (p.items || []).map(x => ({ nama: teks_(x.nama), kuota: kq(x.kuota), kuota2: kq(x.kuota2 == null ? x.kuota : x.kuota2) })).filter(x => x.nama && (x.kuota + x.kuota2) > 0);
    const lain = readPenetapan_().filter(x => !(x.prodi === prodi && x.ta === ta && x.semester === sem));
    const semua = lain.concat(items.map(x => ({ prodi: prodi, ta: ta, semester: sem, nama: x.nama, kuota: x.kuota, kuota2: x.kuota2 })));
    const sh = sheetPemb_();
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, H_PEMB.length).clearContent();
    if (semua.length) {
      if (semua.length + 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), semua.length + 50);
      const rg = sh.getRange(2, 1, semua.length, H_PEMB.length);
      rg.setNumberFormat('@');
      rg.setValues(semua.map(x => [x.prodi, x.ta, x.semester, x.nama, String(x.kuota), String(x.kuota2)].map(aman_)));
    }
    return { ok: true, message: items.length + ' pembimbing ditetapkan untuk ' + prodi + ' · ' + ta + ' ' + sem + '.', data: getData(token) };
  } finally {
    lock.releaseLock();
  }
}

/* ============================== DOSEN =============================== */

function saveDosen(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = { nama: teks_(p.nama), nip: teks_(p.nip), prodi: teks_(p.prodi), email: teks_(p.email), old: teks_(p.old),
      inisial: teks_(p.inisial).toUpperCase(), jabatan: normJabatan_(p.jabatan) };
    if (!d.nama) return { ok: false, message: 'Nama dosen wajib diisi.' };
    if (/[;:]/.test(d.nama)) return { ok: false, message: 'Nama dosen tidak boleh mengandung tanda ; atau :' };
    if (d.inisial && !/^[A-Z]{3}$/.test(d.inisial)) return { ok: false, message: 'Inisial harus 3 huruf kapital, mis. RKS.' };
    const list = readDosen_();
    if (list.some(x => norm_(x.nama) === norm_(d.nama) && norm_(x.nama) !== norm_(d.old))) return { ok: false, message: 'Dosen "' + d.nama + '" sudah ada.' };
    const lain = list.filter(x => norm_(x.nama) !== norm_(d.old));
    if (d.inisial && lain.some(x => x.inisial === d.inisial)) return { ok: false, message: 'Inisial ' + d.inisial + ' sudah dipakai ' + lain.find(x => x.inisial === d.inisial).nama + '.' };
    if (!d.inisial) { const pakai = {}; lain.forEach(x => { pakai[x.inisial] = 1; }); d.inisial = buatInisial_(d.nama, pakai); }
    const sh = sheetDosen_();
    if (d.old) {
      const ex = list.find(x => norm_(x.nama) === norm_(d.old));
      if (!ex) return { ok: false, message: 'Dosen tidak ditemukan.' };
      tulisBaris_(sh, ex.row, [d.nama, d.nip, d.prodi, d.email, d.inisial, d.jabatan, ex.pin]);
      if (norm_(d.old) !== norm_(d.nama)) gantiNamaDosen_(d.old, d.nama);
    } else {
      tulisBaris_(sh, sh.getLastRow() + 1, [d.nama, d.nip, d.prodi, d.email, d.inisial, d.jabatan, '']);
    }
    return { ok: true, message: d.old ? 'Data dosen diperbarui.' : 'Dosen ditambahkan.', data: getData(token) };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Dosen (termasuk koordinator) memperbarui profilnya sendiri: nama bergelar, NIP, email, jabatan fungsional.
 * Prodi homebase dan inisial tetap diatur admin/koordinator karena dipakai sebagai kunci penugasan.
 */
function simpanProfil(token, p) {
  const u = auth_(token);
  if (u.src !== 'd') return { ok: false, message: 'Profil yang dapat diubah sendiri khusus akun dosen.' };
  p = p || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const list = readDosen_(), ex = list.find(x => x.row === u.row && x.nama === u.nama);
    if (!ex) return { ok: false, message: 'Data dosen tidak ditemukan. Muat ulang halaman.' };
    const d = { nama: teks_(p.nama) || ex.nama, nip: teks_(p.nip).replace(/\s+/g, ''), email: teks_(p.email), jabatan: p.jabatan === undefined ? ex.jabatan : normJabatan_(p.jabatan) };
    if (/[;:]/.test(d.nama)) return { ok: false, message: 'Nama tidak boleh mengandung tanda ; atau :' };
    if (d.nip && !/^[0-9]{8,20}$/.test(d.nip)) return { ok: false, message: 'NIP hanya berisi angka (8 sampai 20 digit).' };
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return { ok: false, message: 'Format email tidak valid.' };
    const lain = list.filter(x => x.row !== ex.row);
    if (lain.some(x => norm_(x.nama) === norm_(d.nama))) return { ok: false, message: 'Nama "' + d.nama + '" sudah dipakai dosen lain.' };
    if (d.nip && (lain.some(x => x.nip === d.nip) || readMahasiswa_().some(m => m.nim === d.nip) || readPengguna_().some(a => a.username === d.nip)))
      return { ok: false, message: 'NIP ' + d.nip + ' sudah dipakai akun lain.' };
    tulisBaris_(sheetDosen_(), ex.row, [d.nama, d.nip, ex.prodi, d.email, ex.inisial, d.jabatan, ex.pin]);
    if (norm_(ex.nama) !== norm_(d.nama)) {
      gantiNamaDosen_(ex.nama, d.nama);
      const cache = CacheService.getScriptCache(), k = cache.get('S_' + token);
      if (k) cache.put('S_' + token, k[0] + ':' + d.nama, CONFIG.SESI_JAM * 3600);
    }
    return { ok: true, message: 'Profil diperbarui.', data: getData(token) };
  } finally {
    lock.releaseLock();
  }
}

function gantiNamaDosen_(lama, baru) {
  const ganti = (sh, kol, jml) => {
    const n = sh.getLastRow() - 1;
    if (n < 1) return;
    const rg = sh.getRange(2, kol, n, jml);
    rg.setValues(rg.getValues().map(r => r.map(c => (norm_(c) === norm_(lama) ? baru : c))));
  };
  ganti(sheetJadwal_(), 6, 1);     // Pembimbing
  ganti(sheetJadwal_(), 29, 1);    // Pembimbing 2
  ganti(sheetPemb_(), 4, 1);       // Penetapan
  const sh = sheetJadwal_(), n = sh.getLastRow() - 1;   // Tim penguji (teks berperan)
  if (n > 0) {
    const rg = sh.getRange(2, 7, n, 1);
    rg.setValues(rg.getValues().map(r => [serTim_(parseTim_(r[0]).map(t => ({ peran: t.peran, nama: norm_(t.nama) === norm_(lama) ? baru : t.nama })))]));
    const rh = sh.getRange(2, 38, n, 1);                                     // Tim penguji seminar hasil
    rh.setValues(rh.getValues().map(r => [teks_(r[0]) ? serTim_(parseTim_(r[0]).map(t => ({ peran: t.peran, nama: norm_(t.nama) === norm_(lama) ? baru : t.nama }))) : '']));
  }
  ganti(sheetNil_(), 3, 1);        // Nilai
  ganti(sheetTtd_(), 5, 1);        // Tanda tangan
  ganti(sheetSpes_(), 2, 1);       // Spesimen tanda tangan
}

function deleteDosen(token, nama) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const dipakai = readJadwal_().filter(o => norm_(o.pembimbing) === norm_(nama) || norm_(o.pembimbing2) === norm_(nama) || namaTim_(o).concat(namaTim_(seminar_(o, 'Hasil'))).some(n => norm_(n) === norm_(nama)));
    if (dipakai.length) return { ok: false, message: nama + ' masih tercantum di ' + dipakai.length + ' kelompok. Ganti dulu dosennya.' };
    if (readPenetapan_().some(x => norm_(x.nama) === norm_(nama))) return { ok: false, message: nama + ' masih ada di penetapan pembimbing. Hapus dulu dari penetapan.' };
    const ex = readDosen_().find(x => norm_(x.nama) === norm_(nama));
    if (!ex) return { ok: false, message: 'Dosen tidak ditemukan.' };
    sheetDosen_().deleteRow(ex.row);
    return { ok: true, message: 'Dosen dihapus.', data: getData(token) };
  } finally {
    lock.releaseLock();
  }
}

/* ============================== AKUN ================================ */

/** p = { old, username, nama, role, prodi, kelas, pin, aktif } */
function saveAkun(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = {
      old: norm_(p.old), username: norm_(p.username), nama: teks_(p.nama),
      role: [ROLE.ADMIN, ROLE.KOOR, ROLE.KETUA].find(x => x === p.role) || '',
      prodi: teks_(p.prodi), kelas: teks_(p.kelas), pin: teks_(p.pin), aktif: p.aktif !== false
    };
    if (u.role === ROLE.KOOR) { d.role = ROLE.KETUA; d.prodi = u.prodi; }
    if (!/^[a-z0-9._-]{3,30}$/.test(d.username)) return { ok: false, message: 'Username 3–30 karakter: huruf kecil, angka, titik, minus, garis bawah.' };
    if (!d.nama) return { ok: false, message: 'Nama wajib diisi.' };
    if (!d.role) return { ok: false, message: 'Pilih role.' };
    if (d.role !== ROLE.ADMIN && !CONFIG.PRODI.some(x => x.kode === d.prodi)) return { ok: false, message: 'Pilih program studi.' };
    if (d.role === ROLE.KETUA && !d.kelas) return { ok: false, message: 'Kelas wajib diisi untuk ketua kelas.' };
    if (d.role === ROLE.ADMIN) d.prodi = '';
    if (d.role !== ROLE.KETUA) d.kelas = '';
    if (d.pin && !pinValid_(d.pin)) return { ok: false, message: 'PIN harus tepat 6 angka.' };

    const list = readPengguna_();
    if (list.some(x => x.username === d.username && x.username !== d.old)) return { ok: false, message: 'Username "' + d.username + '" sudah dipakai.' };
    const sh = sheetUser_();
    if (d.old) {
      const ex = list.find(x => x.username === d.old);
      if (!ex) return { ok: false, message: 'Akun tidak ditemukan.' };
      if (u.role === ROLE.KOOR && !(ex.role === ROLE.KETUA && ex.prodi === u.prodi)) return { ok: false, message: 'Akses ditolak.' };
      if (ex.username === u.username && (!d.aktif || d.role !== u.role)) return { ok: false, message: 'Anda tidak dapat menonaktifkan atau mengubah role akun sendiri.' };
      tulisBaris_(sh, ex.row, [d.username, d.pin ? hashPin_(d.pin) : ex.pin, d.nama, d.role, d.prodi, d.kelas, d.aktif ? 'Ya' : 'Tidak']);
    } else {
      if (!d.pin) return { ok: false, message: 'PIN wajib diisi untuk akun baru.' };
      tulisBaris_(sh, sh.getLastRow() + 1, [d.username, hashPin_(d.pin), d.nama, d.role, d.prodi, d.kelas, d.aktif ? 'Ya' : 'Tidak']);
    }
    return { ok: true, message: d.old ? 'Akun diperbarui.' : 'Akun ' + d.username + ' dibuat.', data: getData(token) };
  } finally {
    lock.releaseLock();
  }
}

/** Pengguna mengganti PIN-nya sendiri. */
/** PIN login: tepat 6 angka. */
function pinValid_(p) { return /^[0-9]{6}$/.test(teks_(p)); }
function gantiPin(token, lama, baru) {
  const u = auth_(token);
  const okLama = u.pin.indexOf('h:') === 0 ? u.pin === hashPin_(lama) : u.pin === teks_(lama);
  if (!okLama) return { ok: false, message: 'PIN lama salah.' };
  baru = teks_(baru);
  if (!pinValid_(baru)) return { ok: false, message: 'PIN baru harus tepat 6 angka.' };
  if (baru === '123456') return { ok: false, message: 'PIN baru tidak boleh sama dengan PIN bawaan 123456.' };
  if (baru === teks_(lama)) return { ok: false, message: 'PIN baru harus berbeda dari PIN lama.' };
  u.sh.getRange(u.row, u.kol).setNumberFormat('@').setValue(hashPin_(baru));
  return { ok: true, message: 'PIN berhasil diganti.' };
}

/* ================ PEMBENTUKAN KELOMPOK OLEH MAHASISWA ================= */

/** Status otomatis kelompok bentukan mahasiswa sebelum diajukan. */
function statusMhs_(d) {
  if (!d.judul || !d.pil1 || !d.pil21) return STATUS.DRAF;
  if (d.nim2 && d.st2 !== 'Diterima') return STATUS.UNDANG;
  return STATUS.SIAP;
}
/** Mencatat perubahan judul ke logbook (setelah pembimbing ditetapkan). */
function catatJudul_(o, judulBaru, oleh) {
  tulisBaris_(sheetLog_(), sheetLog_().getLastRow() + 1, [Utilities.getUuid(), o.id, Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'),
    'Perubahan judul', 'Dari: ' + o.judul + '\nMenjadi: ' + judulBaru, oleh, 'Info', '', '', '', stempel_()]);
}

/**
 * Mahasiswa membuat / mengubah kelompoknya.
 * p = { id?, judul, nim2, pil1, pil2, pil3 }
 * - Sebelum diajukan: semua isian dapat diubah (anggota ke-2 diundang & harus menerima).
 * - Sesudah diajukan s.d. sebelum Terjadwal: hanya judul (judul sementara).
 */
function simpanKelompokMhs(token, p) {
  const u = auth_(token);
  if (u.role !== ROLE.MHS) return { ok: false, message: 'Fitur ini khusus mahasiswa.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const list = readJadwal_();
    const akt = periodeAktif_();
    const ex = p.id ? list.find(o => o.id === teks_(p.id)) : null;
    if (p.id && (!ex || !anggota_(u, ex))) return { ok: false, message: 'Kelompok tidak ditemukan.' };
    const judul = teks_(p.judul);
    const sh = sheetJadwal_(), now = stempel_();

    // --- sudah diajukan: hanya judul sementara ---
    if (ex && PRA_AJU.indexOf(ex.status) < 0) {
      if (ex.status === STATUS.JADWAL) return { ok: false, message: 'Seminar sudah dijadwalkan; judul terkunci.' };
      if (!judul) return { ok: false, message: 'Judul tidak boleh kosong.' };
      if (judul === ex.judul) return { ok: true, message: 'Tidak ada perubahan.', data: getData(token) };
      if (ex.status === STATUS.VERIF) catatJudul_(ex, judul, u.nim);
      ex.judul = judul; ex.diubah = now;
      tulisBaris_(sh, ex.row, barisJadwal_(ex));
      return { ok: true, message: 'Judul diperbarui' + (ex.status === STATUS.VERIF ? ' dan tercatat di logbook.' : '.'), data: getData(token) };
    }

    const ta = ex ? ex.ta : akt.ta, sem = ex ? ex.semester : akt.semester;
    const set = pengaturanUntuk_(u.prodi, ta, sem);
    if (set.mode !== 'Mahasiswa') return { ok: false, message: 'Pada periode ini kelompok dibentuk oleh koordinator program studi.' };
    if (lewatBatas_(set)) return { ok: false, message: 'Batas waktu pengajuan (' + set.batas + ') sudah lewat. Hubungi koordinator.' };
    if (ex && ex.nim !== u.nim) return { ok: false, message: 'Hanya pembuat kelompok yang dapat mengubah isian. Anda dapat menerima/menolak undangan.' };

    // --- anggota ke-2 ---
    const nim2 = teks_(p.nim2);
    let nama2 = '';
    if (nim2) {
      if (nim2 === u.nim) return { ok: false, message: 'Anggota ke-2 tidak boleh diri sendiri.' };
      const m = readMahasiswa_().find(z => z.nim === nim2);
      if (!m || m.prodi !== u.prodi || norm_(m.kelas) !== norm_(u.kelas)) return { ok: false, message: 'NIM ' + nim2 + ' tidak ditemukan di kelas ' + u.kelas + ' prodi ' + u.prodi + '.' };
      const lain = list.find(o => o.id !== (ex && ex.id) && o.ta === ta && o.semester === sem && (o.nim === nim2 || o.nim2 === nim2));
      if (lain) return { ok: false, message: m.nama + ' sudah tergabung/diundang di kelompok lain.' };
      nama2 = m.nama;
    }
    const sayaLain = list.find(o => o.id !== (ex && ex.id) && o.ta === ta && o.semester === sem && (o.nim === u.nim || o.nim2 === u.nim));
    if (sayaLain) return { ok: false, message: 'Anda sudah tergabung/diundang di kelompok lain. Tolak undangannya dulu bila ingin membuat kelompok sendiri.' };

    // --- pilihan pembimbing ---
    const pil = [teks_(p.pil1), teks_(p.pil2), teks_(p.pil3)];
    const pen = readPenetapan_().filter(x => x.prodi === u.prodi && x.ta === ta && x.semester === sem);
    if (!pen.length) return { ok: false, message: 'Koordinator belum membuka daftar pembimbing untuk ' + ta + ' ' + sem + '.' };
    for (const n of pil.filter(Boolean)) if (!pen.some(x => norm_(x.nama) === norm_(n))) return { ok: false, message: n + ' tidak ada dalam daftar pembimbing periode ini.' };
    const isi = pil.filter(Boolean).map(norm_);
    if (isi.some((n, i) => isi.indexOf(n) !== i)) return { ok: false, message: 'Pilihan pembimbing 1, 2, dan 3 harus berbeda.' };
    const pil2 = [teks_(p.pil21), teks_(p.pil22)];
    for (const n of pil2.filter(Boolean)) {
      if (!pen.some(x => norm_(x.nama) === norm_(n))) return { ok: false, message: n + ' tidak ada dalam daftar pembimbing periode ini.' };
      if (isi.indexOf(norm_(n)) >= 0) return { ok: false, message: n + ' sudah dipilih sebagai calon Pembimbing 1; pilih dosen lain untuk Pembimbing 2.' };
    }
    if (pil2[0] && pil2[1] && norm_(pil2[0]) === norm_(pil2[1])) return { ok: false, message: 'Pilihan Pembimbing 2 harus berbeda.' };

    const d = Object.assign({}, ex || {
      id: Utilities.getUuid(), prodi: u.prodi, kelas: u.kelas, nim: u.nim, nama: u.nama, tim: [], tanggal: '', mulai: '', selesai: '', tempat: '',
      ta: ta, semester: sem, catatan: '', oleh: u.nim, olehMhs: u.nim, dibuat: now, pembimbing: '', idAju: '', tglAju: ''
    });
    const anggotaBaru = nim2 !== (ex ? ex.nim2 : '');
    d.judul = judul; d.pil1 = pil[0]; d.pil2 = pil[1]; d.pil3 = pil[2]; d.pil21 = pil2[0]; d.pil22 = pil2[1];
    d.nim2 = nim2; d.nama2 = nama2; d.st2 = nim2 ? (anggotaBaru ? 'Diundang' : (ex.st2 || 'Diundang')) : '';
    d.status = statusMhs_(d); d.diubah = now;
    if (ex) tulisBaris_(sh, ex.row, barisJadwal_(d)); else tulisBaris_(sh, sh.getLastRow() + 1, barisJadwal_(d));
    const pesan = { 'Draf': 'Tersimpan sebagai draf. Lengkapi judul sementara, pilihan Pembimbing 1, dan pilihan Pembimbing 2.',
      'Menunggu Anggota': 'Tersimpan. Menunggu ' + nama2 + ' menerima undangan.',
      'Siap Diajukan': 'Kelompok siap diajukan. Ketua kelas akan mengajukannya ke koordinator.' }[d.status];
    return { ok: true, message: pesan, data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Anggota ke-2 menerima / menolak undangan. p = { id, terima } */
function jawabUndangan(token, p) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const o = readJadwal_().find(x => x.id === teks_(p.id));
    if (!o || u.role !== ROLE.MHS || o.nim2 !== u.nim) return { ok: false, message: 'Undangan tidak ditemukan.' };
    if (PRA_AJU.indexOf(o.status) < 0) return { ok: false, message: 'Kelompok ini sudah diajukan.' };
    if (p.terima) { o.st2 = 'Diterima'; }
    else { o.catatan = u.nama + ' menolak undangan kelompok.'; o.nim2 = ''; o.nama2 = ''; o.st2 = ''; }
    o.status = o.status === STATUS.KEMBALI && p.terima ? STATUS.KEMBALI : statusMhs_(o);
    o.diubah = stempel_();
    tulisBaris_(sheetJadwal_(), o.row, barisJadwal_(o));
    return { ok: true, message: p.terima ? 'Anda bergabung dengan kelompok ' + o.nama + '.' : 'Undangan ditolak.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Pembuat kelompok membubarkan kelompok sebelum diajukan. */
function bubarkanKelompok(token, id) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const o = readJadwal_().find(x => x.id === id);
    if (!o || u.role !== ROLE.MHS || o.nim !== u.nim) return { ok: false, message: 'Hanya pembuat kelompok yang dapat membubarkannya.' };
    if (PRA_AJU.indexOf(o.status) < 0) return { ok: false, message: 'Kelompok yang sudah diajukan hanya dapat dihapus koordinator.' };
    sheetJadwal_().deleteRow(o.row);
    return { ok: true, message: 'Kelompok dibubarkan.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Ketua kelas mengajukan kelompok berstatus "Siap Diajukan" secara kolektif. p = { ids } */
function ajukanKelas(token, p) {
  const u = auth_(token);
  if (u.role !== ROLE.KETUA) return { ok: false, message: 'Fitur ini khusus ketua kelas.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const ids = (p && p.ids) || [];
    const list = readJadwal_().filter(o => ids.indexOf(o.id) >= 0 && bisaLihat_(u, o) && o.status === STATUS.SIAP);
    if (!list.length) return { ok: false, message: 'Tidak ada kelompok berstatus "Siap Diajukan".' };
    const set = pengaturanUntuk_(list[0].prodi, list[0].ta, list[0].semester);
    if (lewatBatas_(set)) return { ok: false, message: 'Batas waktu pengajuan (' + set.batas + ') sudah lewat. Hubungi koordinator.' };
    const idAju = 'AJU-' + Utilities.formatDate(new Date(), tz_(), 'yyyyMMdd-HHmm') + '-' + u.kelas, now = stempel_();
    const sh = sheetJadwal_();
    list.forEach(o => { o.status = STATUS.AJU; o.idAju = idAju; o.tglAju = now; o.catatan = ''; o.diubah = now; tulisBaris_(sh, o.row, barisJadwal_(o)); });
    return { ok: true, message: list.length + ' kelompok kelas ' + u.kelas + ' diajukan ke koordinator.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Ketua kelas mengembalikan kelompok ke mahasiswa sebelum diajukan. p = { id, catatan } */
function kembalikanKeMhs(token, p) {
  const u = auth_(token);
  if (u.role !== ROLE.KETUA) return { ok: false, message: 'Fitur ini khusus ketua kelas.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const o = readJadwal_().find(x => x.id === teks_(p.id));
    if (!o || !bisaLihat_(u, o) || !o.olehMhs) return { ok: false, message: 'Kelompok tidak ditemukan.' };
    if ([STATUS.DRAF, STATUS.UNDANG, STATUS.SIAP].indexOf(o.status) < 0) return { ok: false, message: 'Hanya kelompok yang belum diajukan yang dapat dikembalikan.' };
    if (!teks_(p.catatan)) return { ok: false, message: 'Tuliskan catatan perbaikan untuk mahasiswa.' };
    o.status = STATUS.KEMBALI; o.catatan = 'Ketua kelas: ' + teks_(p.catatan); o.diubah = stempel_();
    tulisBaris_(sheetJadwal_(), o.row, barisJadwal_(o));
    return { ok: true, message: 'Dikembalikan ke ' + o.nama + '.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/**
 * Koordinator menetapkan pembimbing untuk kelompok yang diajukan.
 * items = [{ id, pembimbing }] — status menjadi Diverifikasi (Terjadwal bila jadwal & tim lengkap).
 */
function tetapkanPembimbing(token, items) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const list = readJadwal_(), dosen = readDosen_(), sh = sheetJadwal_(), now = stempel_();
    let n = 0; const gagal = [];
    (items || []).forEach(it => {
      const o = list.find(x => x.id === teks_(it.id));
      if (!o || !bisaLihat_(u, o)) return gagal.push('Kelompok tidak ditemukan.');
      if ([STATUS.AJU, STATUS.VERIF, STATUS.KEMBALI, STATUS.JADWAL].indexOf(o.status) < 0) return gagal.push(o.nama + ': status ' + o.status + '.');
      if (o.kunci) return gagal.push(o.nama + ': nilai sudah dikunci.');
      const cari = v => dosen.find(x => norm_(x.nama) === norm_(v));
      const p1 = it.pembimbing != null ? cari(it.pembimbing) : cari(o.pembimbing);
      const p2 = it.pembimbing2 != null ? (teks_(it.pembimbing2) ? cari(it.pembimbing2) : '') : (o.pembimbing2 ? cari(o.pembimbing2) : '');
      if ((it.pembimbing != null && !p1) || (teks_(it.pembimbing2) && !p2)) return gagal.push(o.nama + ': dosen tidak ditemukan.');
      if (p1 && p2 && p1.nama === p2.nama) return gagal.push(o.nama + ': Pembimbing 1 dan 2 harus berbeda.');
      const bentrokTim = [p1, p2].filter(Boolean).find(d => namaTim_(o).some(x => norm_(x) === norm_(d.nama)));
      if (bentrokTim) return gagal.push(o.nama + ': ' + bentrokTim.nama + ' sudah ada di tim penguji.');
      o.pembimbing = p1 ? p1.nama : ''; o.pembimbing2 = p2 ? p2.nama : ''; o.catatan = '';
      if (!o.pembimbing) { o.status = STATUS.AJU; o.diubah = now; tulisBaris_(sh, o.row, barisJadwal_(o)); n++; return; }
      o.status = jadwalLengkap_(o, susunanUntuk_(o.prodi, o.ta, o.semester)) ? STATUS.JADWAL : STATUS.VERIF;
      o.diubah = now;
      tulisBaris_(sh, o.row, barisJadwal_(o)); n++;
    });
    return { ok: n > 0, message: n + ' kelompok diperbarui.' + (gagal.length ? ' ' + gagal.join(' ') : ''), data: getData(token) };
  } finally { lock.releaseLock(); }
}

/* ============================ MAHASISWA ============================= */

function saveMahasiswa(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = { old: teks_(p.old), nim: teks_(p.nim), nama: teks_(p.nama), prodi: u.role === ROLE.KOOR ? u.prodi : teks_(p.prodi),
      kelas: teks_(p.kelas), angkatan: teks_(p.angkatan), aktif: p.aktif !== false };
    if (!/^[A-Za-z0-9.\-]{3,20}$/.test(d.nim)) return { ok: false, message: 'NIM 3–20 karakter (huruf/angka).' };
    if (!d.nama || !d.kelas) return { ok: false, message: 'Nama dan kelas wajib diisi.' };
    if (!CONFIG.PRODI.some(x => x.kode === d.prodi)) return { ok: false, message: 'Pilih program studi.' };
    const list = readMahasiswa_();
    if (list.some(m => m.nim === d.nim && m.nim !== d.old)) return { ok: false, message: 'NIM ' + d.nim + ' sudah ada.' };
    const sh = sheetMhs_();
    if (d.old) {
      const ex = list.find(m => m.nim === d.old);
      if (!ex) return { ok: false, message: 'Mahasiswa tidak ditemukan.' };
      if (u.role === ROLE.KOOR && ex.prodi !== u.prodi) return { ok: false, message: 'Akses ditolak.' };
      if (d.old !== d.nim && readJadwal_(true).some(o => o.nim === d.old || o.nim2 === d.old)) return { ok: false, message: 'NIM yang sudah masuk kelompok tidak dapat diubah.' };
      const tetapKetua = ex.ketua && d.aktif && ex.prodi === d.prodi && norm_(ex.kelas) === norm_(d.kelas);
      tulisBaris_(sh, ex.row, [d.nim, d.nama, d.prodi, d.kelas, d.angkatan, ex.pin, d.aktif ? 'Ya' : 'Tidak', tetapKetua ? 'Ya' : '']);
      sinkronNamaMhs_(d.nim, d.nama);
    } else {
      tulisBaris_(sh, sh.getLastRow() + 1, [d.nim, d.nama, d.prodi, d.kelas, d.angkatan, '', d.aktif ? 'Ya' : 'Tidak']);
    }
    return { ok: true, message: d.old ? 'Data mahasiswa diperbarui.' : 'Mahasiswa ditambahkan.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Nama di kelompok mengikuti daftar mahasiswa. */
function sinkronNamaMhs_(nim, nama) {
  const sh = sheetJadwal_();
  readJadwal_(true).forEach(o => {
    let ubah = false;
    if (o.nim === nim && o.nama !== nama) { o.nama = nama; ubah = true; }
    if (o.nim2 === nim && o.nama2 !== nama) { o.nama2 = nama; ubah = true; }
    if (ubah) tulisBaris_(sh, o.row, barisJadwal_(o));
  });
}

function deleteMahasiswa(token, nim) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ex = readMahasiswa_().find(m => m.nim === nim);
    if (!ex || (u.role === ROLE.KOOR && ex.prodi !== u.prodi)) return { ok: false, message: 'Mahasiswa tidak ditemukan.' };
    if (readJadwal_(true).some(o => o.nim === nim || o.nim2 === nim)) return { ok: false, message: ex.nama + ' sudah masuk kelompok. Hapus/ubah kelompoknya dulu.' };
    sheetMhs_().deleteRow(ex.row);
    return { ok: true, message: 'Mahasiswa dihapus.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/**
 * Tempel dari Excel. rows: [{ nim, nama, kelas, angkatan, kelompok, pembimbing }]
 * - Mahasiswa ditambahkan/diperbarui di daftar.
 * - Baris dengan nomor kelompok yang sama (1–2 orang) dibentuk menjadi kelompok berstatus "Dibentuk"
 *   pada periode yang dipilih. Pembimbing dicocokkan dengan inisial atau nama dosen.
 */
function importMahasiswa(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const prodi = u.role === ROLE.KOOR ? u.prodi : teks_(p.prodi);
    if (!CONFIG.PRODI.some(x => x.kode === prodi)) return { ok: false, message: 'Pilih program studi tujuan.' };
    const ta = normTA_(p.ta), sem = normSem_(p.semester);
    const rows = (p.rows || []).map(r => ({ nim: teks_(r.nim), nama: teks_(r.nama), kelas: teks_(r.kelas), angkatan: teks_(r.angkatan),
      kelompok: teks_(r.kelompok), pembimbing: teks_(r.pembimbing), pembimbing2: teks_(r.pembimbing2), judul: teks_(r.judul), ketua: norm_(r.ketua) })).filter(r => r.nim);
    if (!rows.length) return { ok: false, message: 'Tidak ada baris yang terbaca.' };
    const galat = [];
    // ---- 1. daftar mahasiswa ----
    const shM = sheetMhs_();
    const mhs = readMahasiswa_();
    let baru = 0, ubah = 0;
    rows.forEach(r => {
      const ex = mhs.find(m => m.nim === r.nim);
      if (ex) {
        if (ex.prodi !== prodi && u.role === ROLE.KOOR) { galat.push('NIM ' + r.nim + ' terdaftar di prodi ' + ex.prodi + ' — dilewati.'); r.lewati = true; return; }
        ex.nama = r.nama || ex.nama; ex.kelas = r.kelas || ex.kelas; ex.angkatan = r.angkatan || ex.angkatan; ex.prodi = prodi; ex.ubah = true; ubah++;
      } else {
        if (!r.nama || !r.kelas) { galat.push('NIM ' + r.nim + ': nama/kelas kosong — dilewati.'); r.lewati = true; return; }
        mhs.push({ nim: r.nim, nama: r.nama, prodi: prodi, kelas: r.kelas, angkatan: r.angkatan, pin: '', aktif: true, baru: true }); baru++;
      }
    });
    mhs.filter(m => m.ubah).forEach(m => tulisBaris_(shM, m.row, [m.nim, m.nama, m.prodi, m.kelas, m.angkatan, m.pin, m.aktif ? 'Ya' : 'Tidak']));
    const tambahan = mhs.filter(m => m.baru);
    if (tambahan.length) {
      let r0 = shM.getLastRow() + 1;
      if (r0 + tambahan.length > shM.getMaxRows()) shM.insertRowsAfter(shM.getMaxRows(), tambahan.length + 100);
      const rg = shM.getRange(r0, 1, tambahan.length, H_MHS.length);
      rg.setNumberFormat('@');
      rg.setValues(tambahan.map(m => [m.nim, m.nama, m.prodi, m.kelas, m.angkatan, '', 'Ya', ''].map(aman_)));   // 8 kolom = H_MHS (Ketua Kelas kosong)
    }
    // ---- 1b. ketua kelas: 'Ya' = tunjuk (menggantikan ketua lama di kelas itu), 'Tidak' = cabut, kosong = tetap ----
    let nKetua = 0;
    if (rows.some(r => !r.lewati && /^(ya|y|tidak|t|no)$/.test(r.ketua))) {
      const M2 = readMahasiswa_(), set = (m, v) => shM.getRange(m.row, 8).setNumberFormat('@').setValue(v ? 'Ya' : '');
      rows.filter(r => !r.lewati && /^(tidak|t|no)$/.test(r.ketua)).forEach(r => { const m = M2.find(x => x.nim === r.nim); if (m && m.ketua) { set(m, false); m.ketua = false; } });
      rows.filter(r => !r.lewati && /^(ya|y)$/.test(r.ketua)).forEach(r => {
        const m = M2.find(x => x.nim === r.nim); if (!m) return;
        M2.filter(x => x.ketua && x.nim !== m.nim && x.prodi === m.prodi && norm_(x.kelas) === norm_(m.kelas)).forEach(x => { set(x, false); x.ketua = false; });
        if (!m.ketua) { set(m, true); m.ketua = true; } nKetua++;
      });
    }
    // ---- 2. kelompok (format lama: satu baris per mahasiswa + No. Kelompok) ----
    let kBaru = 0, kUbah = 0, kVerif = 0;
    const grup = {};
    rows.filter(r => !r.lewati && r.kelompok).forEach(r => { (grup[r.kelompok] = grup[r.kelompok] || []).push(r); });
    if (Object.keys(grup).length) {
      if (!ta || !sem) return { ok: false, message: 'Pilih periode (tahun akademik & semester) untuk membentuk kelompok.' };
      const dosen = readDosen_();
      const list = readJadwal_();
      const sh = sheetJadwal_();
      const now = stempel_();
      Object.keys(grup).forEach(no => {
        const g = grup[no];
        if (g.length > 2) { galat.push('Kelompok ' + no + ': lebih dari 2 mahasiswa — dilewati.'); return; }
        const pRaw = (g.find(r => r.pembimbing) || {}).pembimbing || '';
        const dsn = dosen.find(d => d.inisial === pRaw.toUpperCase() || norm_(d.nama) === norm_(pRaw) || (d.nip && d.nip === pRaw));
        if (!dsn) { galat.push('Kelompok ' + no + ': pembimbing "' + pRaw + '" tidak ditemukan (pakai inisial/nama dosen) — dilewati.'); return; }
        const p2Raw = (g.find(r => r.pembimbing2) || {}).pembimbing2 || '';
        const dsn2 = p2Raw ? dosen.find(d => d.inisial === p2Raw.toUpperCase() || norm_(d.nama) === norm_(p2Raw) || (d.nip && d.nip === p2Raw)) : null;
        if (p2Raw && !dsn2) { galat.push('Kelompok ' + no + ': pembimbing 2 "' + p2Raw + '" tidak ditemukan — dilewati.'); return; }
        if (dsn2 && dsn2.nama === dsn.nama) { galat.push('Kelompok ' + no + ': pembimbing 1 dan 2 sama — dilewati.'); return; }
        const m1 = mhs.find(m => m.nim === g[0].nim), m2 = g[1] ? mhs.find(m => m.nim === g[1].nim) : null;
        const judul = (g.find(r => r.judul) || {}).judul || '';   // judul terisi → langsung Diverifikasi
        const nimKu = g.map(r => r.nim);
        const sama = list.find(o => o.ta === ta && o.semester === sem && [o.nim, o.nim2].filter(Boolean).sort().join() === nimKu.slice().sort().join());
        if (sama) {
          if (sama.status === STATUS.BENTUK && (norm_(sama.pembimbing) !== norm_(dsn.nama) || norm_(sama.pembimbing2) !== norm_(dsn2 ? dsn2.nama : '') || judul)) {
            sama.pembimbing = dsn.nama; sama.pembimbing2 = dsn2 ? dsn2.nama : ''; sama.diubah = now;
            if (judul) { sama.judul = judul; sama.status = STATUS.VERIF; kVerif++; }
            tulisBaris_(sh, sama.row, barisJadwal_(sama)); kUbah++;
          }
          return;
        }
        const lain = list.find(o => o.ta === ta && o.semester === sem && [o.nim, o.nim2].some(n => n && nimKu.indexOf(n) >= 0));
        if (lain) { galat.push('Kelompok ' + no + ': ' + nimKu.join(', ') + ' sudah ada di kelompok lain periode ini — dilewati.'); return; }
        const d = { id: Utilities.getUuid(), prodi: prodi, kelas: m1.kelas, nim: m1.nim, nama: m1.nama, nim2: m2 ? m2.nim : '', nama2: m2 ? m2.nama : '',
          judul: judul, pembimbing: dsn.nama, pembimbing2: dsn2 ? dsn2.nama : '', tim: [], tanggal: '', mulai: '', selesai: '', tempat: '', ta: ta, semester: sem,
          status: judul ? STATUS.VERIF : STATUS.BENTUK, catatan: '', oleh: u.username, dibuat: now, diubah: now, st2: m2 ? 'Diterima' : '' };
        tulisBaris_(sh, sh.getLastRow() + 1, barisJadwal_(d));
        list.push(d); kBaru++; if (judul) kVerif++;
      });
    }
    const msg = 'Mahasiswa: ' + baru + ' baru, ' + ubah + ' diperbarui.' + (nKetua ? ' Ketua kelas: ' + nKetua + ' ditunjuk.' : '') +
      (kBaru || kUbah ? ' Kelompok: ' + kBaru + ' dibentuk' + (kUbah ? ', ' + kUbah + ' diperbarui' : '') + (kVerif ? ' (' + kVerif + ' langsung diverifikasi karena judul terisi)' : '') + '.' : '');
    return { ok: true, message: msg, galat: galat, data: getData(token) };
  } finally { lock.releaseLock(); }
}


/** Nama di file dianggap cocok bila hurufnya sama (abaikan spasi, tanda baca, huruf besar). */
function namaCocok_(a, b) { if (!teks_(a)) return true; const f = s => norm_(s).replace(/[^a-z]/g, ''); return f(a) === f(b); }
/**
 * Koordinator membentuk kelompok dari Excel: SATU BARIS = SATU KELOMPOK.
 * p = { prodi, ta, semester, rows: [{ nim1, nama1, nim2, nama2, p1, p2, judul }] }
 * Nama dipakai untuk memastikan NIM tidak salah ketik. Judul terisi → Diverifikasi, kosong → Dibentuk.
 */
function importKelompok(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const prodi = u.role === ROLE.KOOR ? u.prodi : teks_(p.prodi);
    if (!CONFIG.PRODI.some(x => x.kode === prodi)) return { ok: false, message: 'Pilih program studi tujuan.' };
    const ta = normTA_(p.ta), sem = normSem_(p.semester);
    if (!ta || !sem) return { ok: false, message: 'Pilih periode (tahun akademik & semester).' };
    const mhs = readMahasiswa_().filter(m => m.prodi === prodi), dosen = readDosen_(), list = readJadwal_(), sh = sheetJadwal_(), now = stempel_();
    const cari = v => { v = teks_(v); return v ? dosen.find(d => d.inisial === v.toUpperCase() || norm_(d.nama) === norm_(v) || (d.nip && d.nip === v)) : null; };
    let nBaru = 0, nUbah = 0;
    const hasil = (p.rows || []).map(r => {
      const bad = m => ({ ok: false, pesan: m });
      const n1 = teks_(r.nim1), n2 = teks_(r.nim2);
      if (!n1) return bad('NIM anggota 1 kosong');
      if (n2 && n2 === n1) return bad('NIM anggota 1 dan 2 sama');
      const m1 = mhs.find(m => m.nim === n1), m2 = n2 ? mhs.find(m => m.nim === n2) : null;
      if (!m1) return bad('NIM ' + n1 + ' tidak ada di daftar mahasiswa ' + prodi);
      if (n2 && !m2) return bad('NIM ' + n2 + ' tidak ada di daftar mahasiswa ' + prodi);
      if (!namaCocok_(r.nama1, m1.nama)) return bad('Nama "' + teks_(r.nama1) + '" tidak cocok dengan NIM ' + n1 + ' (terdaftar: ' + m1.nama + ')');
      if (m2 && !namaCocok_(r.nama2, m2.nama)) return bad('Nama "' + teks_(r.nama2) + '" tidak cocok dengan NIM ' + n2 + ' (terdaftar: ' + m2.nama + ')');
      if (!n2 && teks_(r.nama2)) return bad('Nama anggota 2 diisi tetapi NIM-nya kosong');
      const d1 = cari(r.p1), d2 = cari(r.p2);
      if (!d1) return bad(teks_(r.p1) ? 'Pembimbing 1 "' + teks_(r.p1) + '" tidak dikenal' : 'Pembimbing 1 kosong');
      if (teks_(r.p2) && !d2) return bad('Pembimbing 2 "' + teks_(r.p2) + '" tidak dikenal');
      if (d2 && d2.nama === d1.nama) return bad('Pembimbing 1 dan 2 sama');
      const judul = teks_(r.judul), nimKu = [n1, n2].filter(Boolean);
      const diPeriode = list.filter(o => o.ta === ta && o.semester === sem);
      const sama = diPeriode.find(o => [o.nim, o.nim2].filter(Boolean).sort().join() === nimKu.slice().sort().join());
      if (sama) {
        if ([STATUS.BENTUK, STATUS.VERIF].indexOf(sama.status) < 0 || sama.kunci || sama.tanggal)
          return bad('Kelompok ini sudah ' + (sama.tanggal ? 'dijadwalkan' : sama.status) + '; ubah lewat aplikasi');
        const d = Object.assign({}, sama, { pembimbing: d1.nama, pembimbing2: d2 ? d2.nama : '', diubah: now });
        if (judul) { d.judul = judul; d.status = STATUS.VERIF; }
        const err = validasiJadwal_(d); if (err) return bad(err);
        tulisBaris_(sh, sama.row, barisJadwal_(d)); Object.assign(sama, d); nUbah++;
        return { ok: true, pesan: 'Diperbarui (' + d.status + ')' };
      }
      const lain = diPeriode.find(o => [o.nim, o.nim2].some(n => n && nimKu.indexOf(n) >= 0));
      if (lain) return bad('NIM ' + nimKu.filter(n => n === lain.nim || n === lain.nim2).join(', ') + ' sudah di kelompok lain (' + lain.nama + (lain.nama2 ? ' & ' + lain.nama2 : '') + ')');
      const d = { id: Utilities.getUuid(), prodi: prodi, kelas: m1.kelas, nim: m1.nim, nama: m1.nama, nim2: m2 ? m2.nim : '', nama2: m2 ? m2.nama : '',
        judul: judul, pembimbing: d1.nama, pembimbing2: d2 ? d2.nama : '', tim: [], tanggal: '', mulai: '', selesai: '', tempat: '', ta: ta, semester: sem,
        status: judul ? STATUS.VERIF : STATUS.BENTUK, catatan: '', oleh: u.username, dibuat: now, diubah: now, st2: m2 ? 'Diterima' : '' };
      tulisBaris_(sh, sh.getLastRow() + 1, barisJadwal_(d));
      list.push(Object.assign(d, { hasil: hasilKosong_() })); nBaru++;
      return { ok: true, pesan: 'Dibentuk (' + d.status + ')' };
    });
    const tolak = hasil.filter(x => !x.ok).length;
    return { ok: true, message: 'Kelompok: ' + nBaru + ' dibentuk, ' + nUbah + ' diperbarui' + (tolak ? ', ' + tolak + ' ditolak' : '') + '.', hasil: hasil, data: getData(token) };
  } finally { lock.releaseLock(); }
}

/**
 * Membuat PIN login acak (6 angka) untuk mahasiswa atau dosen.
 * p = { tipe: 'mhs'|'dosen', ids: [NIM / nama dosen] (opsional), reset: true = ganti juga yang sudah punya PIN }
 * Mengembalikan daftar PIN (hanya tampil sekali; yang tersimpan berupa hash).
 */
function buatPin(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const pilih = Array.isArray(p.ids) && p.ids.length ? p.ids.map(teks_) : null;
    const acak = () => String(Math.floor(100000 + Math.random() * 900000));
    const hasil = [];
    if (p.tipe === 'dosen') {
      const sh = sheetDosen_();
      readDosen_().filter(d => (u.role === ROLE.ADMIN || d.prodi === u.prodi) && (pilih ? pilih.indexOf(d.nama) >= 0 : (p.reset || !d.pin)))
        .forEach(d => { const pin = acak(); sh.getRange(d.row, 7).setNumberFormat('@').setValue(hashPin_(pin));
          hasil.push({ id: d.nip || d.inisial, nama: d.nama, login: [d.nip, d.inisial].filter(Boolean).join(' / '), pin: pin }); });
    } else {
      const sh = sheetMhs_();
      readMahasiswa_().filter(m => (u.role === ROLE.ADMIN || m.prodi === u.prodi) && (pilih ? pilih.indexOf(m.nim) >= 0 : (p.reset || !m.pin)))
        .forEach(m => { const pin = acak(); sh.getRange(m.row, 6).setNumberFormat('@').setValue(hashPin_(pin));
          hasil.push({ id: m.nim, nama: m.nama, kelas: m.kelas, login: m.nim, pin: pin }); });
    }
    return { ok: true, message: hasil.length + ' PIN dibuat.', daftar: hasil, data: getData(token) };
  } finally { lock.releaseLock(); }
}

/* ============================ PENILAIAN ============================== */

function readRubrik_() {
  const sh = sheetRub_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, H_RUB.length).getValues()
    .map(r => ({ prodi: teks_(r[0]), ta: normTA_(r[1]), semester: normSem_(r[2]), jenis: norm_(r[3]).indexOf('peng') === 0 ? 'Penguji' : 'Pembimbing', aspek: teks_(r[4]), bobot: Number(r[5]) || 0 }))
    .filter(x => x.prodi && x.ta && x.semester && x.aspek);
}
/** { Pembimbing: [{aspek,bobot}], Penguji: [...] } untuk prodi & periode (bawaan bila belum diatur). */
function rubrikUntuk_(prodi, ta, sem, list) {
  const L = (list || readRubrik_()).filter(x => x.prodi === prodi && x.ta === ta && x.semester === sem);
  const ambil = j => { const a = L.filter(x => x.jenis === j); return a.length ? a.map(x => ({ aspek: x.aspek, bobot: x.bobot })) : CONFIG.RUBRIK[j].map(x => ({ aspek: x[0], bobot: x[1] })); };
  return { Pembimbing: ambil('Pembimbing'), Penguji: ambil('Penguji') };
}
function saveRubrik(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const prodi = u.role === ROLE.KOOR ? u.prodi : teks_(p.prodi);
    const ta = normTA_(p.ta), sem = normSem_(p.semester);
    if (!CONFIG.PRODI.some(x => x.kode === prodi)) return { ok: false, message: 'Pilih program studi.' };
    if (!ta || !sem) return { ok: false, message: 'Pilih tahun akademik dan semester.' };
    if (readJadwal_().some(o => o.prodi === prodi && o.ta === ta && o.semester === sem && (o.kunci || o.hasil.kunci))) return { ok: false, message: 'Sudah ada nilai yang dikunci pada periode ini; buka kunci dulu sebelum mengubah rubrik.' };
    const baris = [];
    for (const j of ['Pembimbing', 'Penguji']) {
      const a = (p[j] || []).map(x => ({ aspek: teks_(x.aspek).replace(/[;:]/g, ' '), bobot: Number(x.bobot) })).filter(x => x.aspek);
      if (!a.length || a.length > 10) return { ok: false, message: 'Rubrik ' + j + ' harus 1–10 aspek.' };
      if (a.some(x => !(x.bobot > 0))) return { ok: false, message: 'Bobot setiap aspek rubrik ' + j + ' harus lebih dari 0.' };
      const tot = Math.round(a.reduce((s, x) => s + x.bobot, 0) * 100) / 100;
      if (tot !== 100) return { ok: false, message: 'Total bobot rubrik ' + j + ' = ' + tot + '%, harus 100%.' };
      const nm = a.map(x => norm_(x.aspek));
      if (nm.some((x, i) => nm.indexOf(x) !== i)) return { ok: false, message: 'Nama aspek rubrik ' + j + ' tidak boleh sama.' };
      a.forEach(x => baris.push([prodi, ta, sem, j, x.aspek, String(x.bobot)]));
    }
    const semua = readRubrik_().filter(x => !(x.prodi === prodi && x.ta === ta && x.semester === sem)).map(x => [x.prodi, x.ta, x.semester, x.jenis, x.aspek, String(x.bobot)]).concat(baris);
    const sh = sheetRub_();
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, H_RUB.length).clearContent();
    if (semua.length + 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), semua.length + 50);
    const rg = sh.getRange(2, 1, semua.length, H_RUB.length);
    rg.setNumberFormat('@');
    rg.setValues(semua.map(r => r.map(aman_)));
    return { ok: true, message: 'Rubrik penilaian ' + prodi + ' · ' + ta + ' ' + sem + ' disimpan.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

function parseSkor_(s) {
  const o = {};
  teks_(s).split(';').forEach(x => { const i = x.lastIndexOf(':'); if (i > 0) o[x.slice(0, i).trim()] = Number(x.slice(i + 1)); });
  return o;
}
function readNilai_() {
  const sh = sheetNil_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const tz = tz_();
  return sh.getRange(2, 1, n, H_NIL.length).getValues().map((r, i) => ({
    row: i + 2, idKel: teks_(r[0]), nim: teks_(r[1]), dosen: teks_(r[2]), peran: teks_(r[3]), skor: parseSkor_(r[4]),
    nilai: Number(r[5]) || 0, catatan: teks_(r[6]), diubah: fmt_(r[7], 'yyyy-MM-dd HH:mm', tz), seminar: normSeminar_(r[8])
  })).filter(x => x.idKel && x.nim && x.dosen);
}
/** Peran dosen pada kelompok: 'Pembimbing 1' | 'Pembimbing 2' | peran tim (mis. 'Ketua') | ''. */
function peranDosen_(o, nama) {
  if (norm_(o.pembimbing) === norm_(nama)) return 'Pembimbing 1';
  if (o.pembimbing2 && norm_(o.pembimbing2) === norm_(nama)) return 'Pembimbing 2';
  const t = (o.tim || []).find(x => x.nama && norm_(x.nama) === norm_(nama));
  return t ? t.peran : '';
}
/** Menghitung nilai akhir per mahasiswa: 45% rata-rata pembimbing + 55% rata-rata penguji. */
function hitungNilai_(o0, nilai, sem) {
  sem = normSeminar_(sem || o0.seminar);
  const o = seminar_(o0, sem);
  const N = nilai.filter(x => x.idKel === o.id && x.seminar === sem);
  const nP = [o.pembimbing, o.pembimbing2].filter(Boolean).length, nU = namaTim_(o).length;
  return [[o.nim, o.nama], [o.nim2, o.nama2]].filter(x => x[0]).map(([nim, nama]) => {
    // hanya nilai dari dosen yang saat ini menjabat sebagai pembimbing/penguji kelompok
    const R = N.filter(x => x.nim === nim).map(x => Object.assign({}, x, { kini: peranDosen_(o, x.dosen) })).filter(x => x.kini);
    const pb = R.filter(x => /^Pembimbing/.test(x.kini)), pu = R.filter(x => !/^Pembimbing/.test(x.kini));
    const rata = a => a.length ? a.reduce((s, x) => s + x.nilai, 0) / a.length : null;
    const rp = rata(pb), ru = rata(pu);
    const akhir = rp != null && ru != null ? Math.round((rp * CONFIG.BOBOT_PEMBIMBING + ru * CONFIG.BOBOT_PENGUJI) / 100 * 100) / 100 : null;
    return { nim: nim, nama: nama, rataPemb: rp, rataUji: ru, akhir: akhir, huruf: akhir == null ? '' : hurufMutu_(akhir, skalaUntuk_(o.prodi, o.ta, o.semester)),
      lengkap: nP > 0 && nU > 0 && pb.length >= nP && pu.length >= nU, masukPemb: pb.length, perluPemb: nP, masukUji: pu.length, perluUji: nU };
  });
}
function hurufMutu_(v, skala) { const s = (skala || CONFIG.SKALA_HURUF).find(x => v >= x[0]); return s ? s[1] : ''; }

/* ------------------- skala huruf mutu per prodi & periode ------------------- */
let _skala = null;
function readSkala_() {
  if (_skala) return _skala;
  const sh = sheetSkala_(), n = sh.getLastRow() - 1;
  _skala = n < 1 ? [] : sh.getRange(2, 1, n, H_SKALA.length).getValues()
    .map(r => ({ prodi: teks_(r[0]), ta: normTA_(r[1]), semester: normSem_(r[2]), huruf: teks_(r[3]), min: Number(r[4]) }))
    .filter(x => x.prodi && x.ta && x.semester && x.huruf && !isNaN(x.min));
  return _skala;
}
/** [[nilaiMinimal, huruf], ...] urut dari tertinggi; bawaan CONFIG bila koordinator belum mengatur. */
function skalaUntuk_(prodi, ta, sem) {
  const L = readSkala_().filter(x => x.prodi === prodi && x.ta === ta && x.semester === sem);
  return (L.length ? L.map(x => [x.min, x.huruf]) : CONFIG.SKALA_HURUF.slice()).sort((a, b) => b[0] - a[0]);
}
/** p = { prodi, ta, semester, items: [{ huruf, min }] } — kosongkan items untuk kembali ke skala bawaan. */
function saveSkala(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const prodi = u.role === ROLE.KOOR ? u.prodi : teks_(p.prodi);
    const ta = normTA_(p.ta), sem = normSem_(p.semester);
    if (!CONFIG.PRODI.some(x => x.kode === prodi)) return { ok: false, message: 'Pilih program studi.' };
    if (!ta || !sem) return { ok: false, message: 'Pilih tahun akademik dan semester.' };
    if (readJadwal_().some(o => o.prodi === prodi && o.ta === ta && o.semester === sem && (o.kunci || o.hasil.kunci)))
      return { ok: false, message: 'Sudah ada nilai yang dikunci pada periode ini; buka kunci dulu sebelum mengubah skala huruf.' };
    const it = (p.items || []).map(x => ({ huruf: teks_(x.huruf).replace(/[;:=+@]/g, '').toUpperCase(), min: Number(x.min) })).filter(x => x.huruf);
    if (it.length) {
      if (it.length < 2 || it.length > 15) return { ok: false, message: 'Skala huruf harus 2–15 tingkat.' };
      if (it.some(x => x.huruf.length > 3)) return { ok: false, message: 'Huruf mutu maksimal 3 karakter (mis. A, A-, B+).' };
      if (it.some(x => isNaN(x.min) || x.min < 0 || x.min > 100)) return { ok: false, message: 'Nilai minimal harus 0–100.' };
      const H = it.map(x => x.huruf), M = it.map(x => x.min);
      if (H.some((x, i) => H.indexOf(x) !== i)) return { ok: false, message: 'Huruf mutu tidak boleh sama.' };
      if (M.some((x, i) => M.indexOf(x) !== i)) return { ok: false, message: 'Nilai minimal setiap huruf harus berbeda.' };
      if (Math.min.apply(null, M) !== 0) return { ok: false, message: 'Huruf terendah harus bernilai minimal 0 agar semua nilai mendapat huruf.' };
    }
    const semua = readSkala_().filter(x => !(x.prodi === prodi && x.ta === ta && x.semester === sem)).map(x => [x.prodi, x.ta, x.semester, x.huruf, String(x.min)])
      .concat(it.sort((a, b) => b.min - a.min).map(x => [prodi, ta, sem, x.huruf, String(x.min)]));
    tulisUlang_(sheetSkala_(), H_SKALA, semua);
    _skala = null;
    return { ok: true, message: it.length ? 'Skala huruf mutu ' + prodi + ' · ' + ta + ' ' + sem + ' disimpan.' : 'Skala huruf dikembalikan ke bawaan.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/**
 * Dosen (Pembimbing 1/2 atau anggota tim penguji) menyimpan nilai rubrik.
 * p = { idKel, items: [{ nim, skor: { 'Aspek': 0–100, ... }, catatan }] }
 */
function simpanNilai(token, p) {
  const u = auth_(token);
  if (u.role !== ROLE.DOSEN) return { ok: false, message: 'Penilaian diisi oleh dosen pembimbing/penguji.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const o0 = readJadwal_().find(x => x.id === teks_(p.idKel));
    if (!o0 || !bisaLihat_(u, o0)) return { ok: false, message: 'Kelompok tidak ditemukan.' };
    const sem = normSeminar_(p.seminar), o = seminar_(o0, sem);
    const peran = peranDosen_(o, u.nama);
    if (!peran) return { ok: false, message: 'Anda bukan pembimbing atau penguji seminar ' + sem.toLowerCase() + ' kelompok ini.' };
    if (o.kunci) return { ok: false, message: 'Nilai seminar ' + sem.toLowerCase() + ' kelompok ini sudah dikunci koordinator.' };
    const pemb = /^Pembimbing/.test(peran);
    if (pemb && [STATUS.VERIF, STATUS.JADWAL].indexOf(o.status) < 0) return { ok: false, message: 'Nilai pembimbing dapat diisi setelah kelompok diverifikasi.' };
    if (pemb && sem === 'Hasil' && !o0.kunci) return { ok: false, message: 'Nilai pembimbing untuk seminar hasil dapat diisi setelah nilai seminar proposal dikunci.' };
    const hariIni = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
    if (!pemb && (!o.tanggal || hariIni < o.tanggal)) return { ok: false, message: 'Nilai penguji dapat diisi mulai hari seminar' + (o.tanggal ? ' (' + o.tanggal + ').' : '; seminar belum dijadwalkan.') };
    const rub = rubrikUntuk_(o.prodi, o.ta, o.semester)[pemb ? 'Pembimbing' : 'Penguji'];
    const anggota = [o.nim, o.nim2].filter(Boolean);
    const ada = readNilai_();
    const sh = sheetNil_(), now = stempel_();
    let n = 0;
    for (const it of (p.items || [])) {
      const nim = teks_(it.nim);
      if (anggota.indexOf(nim) < 0) return { ok: false, message: 'NIM ' + nim + ' bukan anggota kelompok.' };
      const sk = {}; let total = 0;
      for (const a of rub) {
        const v = Number((it.skor || {})[a.aspek]);
        if (isNaN(v) || v < 0 || v > 100 || (it.skor || {})[a.aspek] === '' || (it.skor || {})[a.aspek] == null) return { ok: false, message: 'Skor "' + a.aspek + '" untuk NIM ' + nim + ' harus 0–100.' };
        sk[a.aspek] = v; total += v * a.bobot / 100;
      }
      const nilai = Math.round(total * 100) / 100;
      const baris = [o.id, nim, u.nama, peran, rub.map(a => a.aspek + ': ' + sk[a.aspek]).join('; '), String(nilai), teks_(it.catatan), now, sem];
      const ex = ada.find(x => x.idKel === o.id && x.nim === nim && x.seminar === sem && norm_(x.dosen) === norm_(u.nama));
      tulisBaris_(sh, ex ? ex.row : sh.getLastRow() + 1, baris);
      n++;
    }
    return { ok: true, message: 'Nilai ' + peran + ' (seminar ' + sem.toLowerCase() + ') untuk ' + n + ' mahasiswa tersimpan.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Koordinator mengunci & mengumumkan (atau membuka kunci) nilai. p = { ids, kunci: true|false } */
function kunciNilai(token, p) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const list = readJadwal_(), nilai = readNilai_(), sh = sheetJadwal_(), now = stempel_(), sem = normSeminar_(p.seminar);
    const BA = readBA_();
    let n = 0; const gagal = [];
    (p.ids || []).forEach(id => {
      const o = list.find(x => x.id === id);
      if (!o || !bisaLihat_(u, o)) return;
      const tgt = sem === 'Hasil' ? o.hasil : o;
      if (p.kunci) {
        const h = hitungNilai_(o, nilai, sem);
        if (!h.length || h.some(x => !x.lengkap)) return gagal.push(o.nama + ' (nilai belum lengkap)');
        if (h.some(x => !BA.some(z => z.idKel === o.id && z.seminar === sem && z.nim === x.nim && z.keputusan))) return gagal.push(o.nama + ' (berita acara belum diisi)');
        tgt.kunci = true; tgt.tglKunci = now;
      } else {
        if (sem === 'Proposal' && o.hasil.tanggal) return gagal.push(o.nama + ' (seminar hasil sudah dijadwalkan)');
        tgt.kunci = false; tgt.tglKunci = '';
      }
      tulisBaris_(sh, o.row, barisJadwal_(o)); n++;
    });
    const lbl = 'Nilai seminar ' + sem.toLowerCase() + ': ';
    return { ok: n > 0, message: lbl + (p.kunci ? n + ' kelompok dikunci & diumumkan.' : n + ' kelompok dibuka kuncinya.') + (gagal.length ? ' Dilewati: ' + gagal.join(', ') + '.' : ''), data: getData(token) };
  } finally { lock.releaseLock(); }
}


/* =================== BERITA ACARA & TANDA TANGAN ELEKTRONIK =================== */

function urlApp_() { try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; } }
let _salt = null;
function kode_(s) {
  if (!_salt) {
    const p = PropertiesService.getScriptProperties();
    _salt = p.getProperty('PIN_SALT');
    if (!_salt) { _salt = Utilities.getUuid(); p.setProperty('PIN_SALT', _salt); }
  }
  const salt = _salt;
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|ttd|' + s, Utilities.Charset.UTF_8);
  return b.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join('').slice(0, 12).toUpperCase();
}
/** Kode dokumen (satu per mahasiswa, per seminar, per jenis dokumen). */
function kodeDok_(idKel, sem, dok, nim) { return 'D' + kode_([idKel, sem, dok, nim].join('|')).slice(1); }
function readBA_() {
  const sh = sheetBA_(), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const tz = tz_();
  return sh.getRange(2, 1, n, H_BA.length).getValues().map((r, i) => ({
    row: i + 2, idKel: teks_(r[0]), seminar: normSeminar_(r[1]), nim: teks_(r[2]), judulDiterima: teks_(r[3]), keputusan: teks_(r[4]),
    ulangTanggal: normTgl_(fmt_(r[5], 'yyyy-MM-dd', tz)), ulangJam: teks_(r[6]), ulangTempat: teks_(r[7]), oleh: teks_(r[8]), diubah: fmt_(r[9], 'yyyy-MM-dd HH:mm', tz)
  })).filter(x => x.idKel && x.nim);
}
function readTtd_() {
  const sh = sheetTtd_(), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const tz = tz_();
  return sh.getRange(2, 1, n, H_TTD.length).getValues().map((r, i) => ({
    row: i + 2, idKel: teks_(r[0]), seminar: normSeminar_(r[1]), dokumen: teks_(r[2]) === DOK.BA ? DOK.BA : DOK.HADIR, nim: teks_(r[3]),
    dosen: teks_(r[4]), peran: teks_(r[5]), waktu: fmt_(r[6], 'yyyy-MM-dd HH:mm:ss', tz), kode: teks_(r[7]), sp: teks_(r[8])
  })).filter(x => x.idKel && x.dosen && x.kode);
}
function tulisUlang_(sh, H, rows) {
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, H.length).clearContent();
  if (!rows.length) return;
  if (rows.length + 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 50);
  const rg = sh.getRange(2, 1, rows.length, H.length);
  rg.setNumberFormat('@');
  rg.setValues(rows.map(r => r.map(aman_)));
}
const barisTtd_ = x => [x.idKel, x.seminar, x.dokumen, x.nim, x.dosen, x.peran, x.waktu, x.kode, x.sp || ''];
/** Penanda tangan berita acara: Ketua & Sekretaris tim (dua peran pertama) serta Pembimbing 1 & 2. */
function penandaBA_(o) {
  const tim = (o.tim || []).filter(t => t.nama);
  return [tim[0], tim[1]].filter(Boolean).map(t => ({ peran: t.peran, nama: t.nama }))
    .concat([['Pembimbing 1', o.pembimbing], ['Pembimbing 2', o.pembimbing2]].filter(x => x[1]).map(x => ({ peran: x[0], nama: x[1] })));
}

/**
 * Ketua/Sekretaris tim penguji (atau koordinator) mengisi berita acara per mahasiswa.
 * p = { idKel, seminar, nim, judulDiterima, keputusan: 'Lulus'|'Ujian Ulang', ulangTanggal, ulangJam, ulangTempat }
 */
function simpanBA(token, p) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const o0 = readJadwal_().find(x => x.id === teks_(p.idKel));
    if (!o0 || !bisaLihat_(u, o0)) return { ok: false, message: 'Kelompok tidak ditemukan.' };
    const sem = normSeminar_(p.seminar), o = seminar_(o0, sem);
    const tim = (o.tim || []).filter(t => t.nama);
    const boleh = pengelola_(u) || (u.role === ROLE.DOSEN && [tim[0], tim[1]].some(t => t && norm_(t.nama) === norm_(u.nama)));
    if (!boleh) return { ok: false, message: 'Berita acara diisi oleh Ketua/Sekretaris tim penguji atau koordinator.' };
    if (!o.tanggal) return { ok: false, message: 'Seminar ' + sem.toLowerCase() + ' belum dijadwalkan.' };
    if (!pengelola_(u) && Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd') < o.tanggal) return { ok: false, message: 'Berita acara dapat diisi mulai hari seminar (' + o.tanggal + ').' };
    if (o.kunci) return { ok: false, message: 'Nilai seminar ' + sem.toLowerCase() + ' sudah dikunci; berita acara tidak dapat diubah.' };
    const nim = teks_(p.nim);
    if ([o.nim, o.nim2].indexOf(nim) < 0 || !nim) return { ok: false, message: 'NIM bukan anggota kelompok.' };
    const kep = /ulang/i.test(teks_(p.keputusan)) ? 'Ujian Ulang' : /lulus/i.test(teks_(p.keputusan)) ? 'Lulus' : '';
    if (!kep) return { ok: false, message: 'Pilih keputusan: Lulus atau Ujian Ulang.' };
    const d = { idKel: o.id, seminar: sem, nim: nim, judulDiterima: teks_(p.judulDiterima) || o.judul, keputusan: kep,
      ulangTanggal: kep === 'Ujian Ulang' ? normTgl_(p.ulangTanggal) : '', ulangJam: kep === 'Ujian Ulang' ? teks_(p.ulangJam) : '', ulangTempat: kep === 'Ujian Ulang' ? teks_(p.ulangTempat) : '' };
    const semua = readBA_(), ex = semua.find(x => x.idKel === o.id && x.seminar === sem && x.nim === nim);
    const sama = ex && ['judulDiterima', 'keputusan', 'ulangTanggal', 'ulangJam', 'ulangTempat'].every(k => ex[k] === d[k]);
    if (sama) return { ok: true, message: 'Tidak ada perubahan.', data: getData(token) };
    const sh = sheetBA_();
    tulisBaris_(sh, ex ? ex.row : sh.getLastRow() + 1, [d.idKel, sem, nim, d.judulDiterima, kep, d.ulangTanggal, d.ulangJam, d.ulangTempat, u.nama, stempel_()]);
    // isi berubah → tanda tangan berita acara mahasiswa ini dibatalkan agar ditandatangani ulang
    const T = readTtd_(), sisa = T.filter(x => !(x.idKel === o.id && x.seminar === sem && x.dokumen === DOK.BA && x.nim === nim));
    const batal = T.length - sisa.length;
    if (batal) tulisUlang_(sheetTtd_(), H_TTD, sisa.map(barisTtd_));
    return { ok: true, message: 'Berita acara ' + nim + ' disimpan.' + (batal ? ' ' + batal + ' tanda tangan sebelumnya dibatalkan karena isi berubah.' : ''), data: getData(token) };
  } finally { lock.releaseLock(); }
}

/* ================== SPESIMEN TANDA TANGAN (gambar) ================== */
function readSpes_() {
  const sh = sheetSpes_(), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, H_SPES.length).getValues().map((r, i) => ({ row: i + 2, id: teks_(r[0]), dosen: teks_(r[1]), gambar: String(r[2] || ''), dibuat: teks_(r[3]), aktif: /^ya$/i.test(teks_(r[4])) }))
    .filter(x => x.id && x.dosen);
}
function spesAktif_(nama) { return readSpes_().filter(x => x.aktif && norm_(x.dosen) === norm_(nama)).pop() || null; }
/**
 * Dosen menyimpan (gambar PNG data URL) atau menghapus (kosong) contoh tanda tangannya.
 * Versi lama tidak dihapus supaya dokumen yang sudah ditandatangani tetap menampilkan tanda tangan saat itu.
 */
function simpanSpesimen(token, gambar) {
  const u = auth_(token);
  if (u.src !== 'd') return { ok: false, message: 'Contoh tanda tangan khusus akun dosen.' };
  gambar = String(gambar || '');
  if (gambar && !/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(gambar)) return { ok: false, message: 'Format gambar tanda tangan tidak dikenali.' };
  if (gambar.length > 48000) return { ok: false, message: 'Gambar tanda tangan terlalu besar. Coba gambar ulang dengan garis lebih sederhana.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheetSpes_();
    readSpes_().filter(x => x.aktif && norm_(x.dosen) === norm_(u.nama)).forEach(x => sh.getRange(x.row, 5).setValue(''));
    if (gambar) {
      const id = 'sp-' + Utilities.getUuid().slice(0, 8);
      const baris = sh.getLastRow() + 1;
      sh.getRange(baris, 1, 1, H_SPES.length).setNumberFormat('@').setValues([[id, u.nama, gambar, stempel_(), 'Ya']]);
    }
    return { ok: true, message: gambar ? 'Contoh tanda tangan disimpan. Tanda tangan berikutnya akan memakai gambar ini.' : 'Contoh tanda tangan dihapus. Dokumen yang sudah ditandatangani tidak berubah.', data: getData(token) };
  } finally { lock.releaseLock(); }
}
/** Mengambil gambar spesimen berdasarkan ID (untuk dicetak di samping QR). */
function ambilSpesimen(token, ids) {
  auth_(token);
  const mau = {}; (ids || []).slice(0, 300).forEach(i => { mau[teks_(i)] = 1; });
  const out = {}; readSpes_().forEach(x => { if (mau[x.id]) out[x.id] = x.gambar; });
  return { ok: true, data: out };
}

/**
 * Dosen menandatangani secara elektronik.
 * p = { idKel, seminar, dokumen: 'Daftar Hadir'|'Berita Acara', nim? (kosong = semua anggota), batal? }
 * Daftar hadir: seluruh tim penguji + pembimbing. Berita acara: Ketua, Sekretaris, Pembimbing 1 & 2, setelah berita acara diisi.
 */
function tandaTangan(token, p) {
  const u = auth_(token);
  if (u.role !== ROLE.DOSEN) return { ok: false, message: 'Tanda tangan elektronik dilakukan oleh dosen dari akunnya sendiri.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const o0 = readJadwal_().find(x => x.id === teks_(p.idKel));
    if (!o0 || !bisaLihat_(u, o0)) return { ok: false, message: 'Kelompok tidak ditemukan.' };
    const sem = normSeminar_(p.seminar), o = seminar_(o0, sem), dok = teks_(p.dokumen) === DOK.BA ? DOK.BA : DOK.HADIR;
    const peran = peranDosen_(o, u.nama);
    if (!peran) return { ok: false, message: 'Anda tidak bertugas pada seminar ' + sem.toLowerCase() + ' kelompok ini.' };
    if (!o.tanggal) return { ok: false, message: 'Seminar ' + sem.toLowerCase() + ' belum dijadwalkan.' };
    if (Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd') < o.tanggal) return { ok: false, message: 'Tanda tangan dapat dilakukan mulai hari seminar (' + o.tanggal + ').' };
    if (dok === DOK.BA && !penandaBA_(o).some(x => norm_(x.nama) === norm_(u.nama))) return { ok: false, message: 'Berita acara ditandatangani Ketua, Sekretaris, Pembimbing 1 dan Pembimbing 2.' };
    const nims = [o.nim, o.nim2].filter(Boolean).filter(n => !teks_(p.nim) || n === teks_(p.nim));
    if (!nims.length) return { ok: false, message: 'NIM bukan anggota kelompok.' };
    const T = readTtd_(), sh = sheetTtd_();
    const punya = n => T.find(x => x.idKel === o.id && x.seminar === sem && x.dokumen === dok && x.nim === n && norm_(x.dosen) === norm_(u.nama));
    if (p.batal) {
      if (o.kunci) return { ok: false, message: 'Nilai sudah dikunci; tanda tangan tidak dapat dibatalkan.' };
      const sisa = T.filter(x => !(x.idKel === o.id && x.seminar === sem && x.dokumen === dok && nims.indexOf(x.nim) >= 0 && norm_(x.dosen) === norm_(u.nama)));
      tulisUlang_(sh, H_TTD, sisa.map(barisTtd_));
      return { ok: true, message: 'Tanda tangan ' + dok.toLowerCase() + ' dibatalkan.', data: getData(token) };
    }
    const BA = readBA_(), lewat = [], sp = (spesAktif_(u.nama) || {}).id || '';
    let n = 0;
    nims.forEach(nim => {
      if (punya(nim)) return;
      if (dok === DOK.BA && !BA.some(x => x.idKel === o.id && x.seminar === sem && x.nim === nim && x.keputusan)) return lewat.push(nim);
      const waktu = stempel_();
      const kode = kode_([o.id, sem, dok, nim, u.nama, waktu].join('|'));
      tulisBaris_(sh, sh.getLastRow() + 1, barisTtd_({ idKel: o.id, seminar: sem, dokumen: dok, nim: nim, dosen: u.nama, peran: peran, waktu: waktu, kode: kode, sp: sp }));
      n++;
    });
    if (!n && lewat.length) return { ok: false, message: 'Berita acara ' + lewat.join(', ') + ' belum diisi Ketua/Sekretaris penguji.' };
    return { ok: true, message: n ? dok + ' seminar ' + sem.toLowerCase() + ' ditandatangani (' + n + ' mahasiswa).' + (lewat.length ? ' Belum: ' + lewat.join(', ') + ' (berita acara belum diisi).' : '') : 'Anda sudah menandatangani dokumen ini.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Mencari dokumen/tanda tangan dari kode QR. */
function cariKode_(kode) {
  kode = teks_(kode).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!kode) return null;
  const T = readTtd_();
  let t = T.find(x => x.kode === kode), dokKey = null;
  if (t) dokKey = [t.idKel, t.seminar, t.dokumen, t.nim];
  else {
    const set = {}; T.forEach(x => { set[[x.idKel, x.seminar, x.dokumen, x.nim].join('|')] = [x.idKel, x.seminar, x.dokumen, x.nim]; });
    // kode dokumen dapat dipindai sebelum ada tanda tangan: periksa juga seluruh kelompok
    readJadwal_(true).forEach(o => SEMINAR.forEach(sm => [DOK.HADIR, DOK.BA].forEach(dk => [o.nim, o.nim2].filter(Boolean).forEach(n => { set[[o.id, sm, dk, n].join('|')] = [o.id, sm, dk, n]; }))));
    const k = Object.keys(set).find(z => kodeDok_.apply(null, set[z]) === kode);
    if (k) dokKey = set[k];
  }
  if (!dokKey) return null;
  const [idKel, sem, dok, nim] = dokKey;
  const o0 = readJadwal_(true).find(x => x.id === idKel);
  if (!o0) return null;
  const o = seminar_(o0, sem);
  return { kode: kode, ttd: t || null, dokumen: dok, seminar: sem, nim: nim, nama: nim === o.nim ? o.nama : o.nama2, judul: o.judul, prodi: o.prodi,
    tanggal: o.tanggal, mulai: o.mulai, selesai: o.selesai, tempat: o.tempat, kodeDok: kodeDok_(idKel, sem, dok, nim),
    daftar: T.filter(x => x.idKel === idKel && x.seminar === sem && x.dokumen === dok && x.nim === nim).map(x => ({ dosen: x.dosen, peran: x.peran, waktu: x.waktu, kode: x.kode })),
    ba: dok === DOK.BA ? (readBA_().find(x => x.idKel === idKel && x.seminar === sem && x.nim === nim) || null) : null };
}
/* ============== HALAMAN MASUK: PENGUMUMAN & TAUTAN PANDUAN ============== */
function infoMasuk_() {
  const p = PropertiesService.getScriptProperties();
  let a = null;
  try { a = JSON.parse(p.getProperty('PENGUMUMAN') || 'null'); } catch (e) { a = null; }
  return { pengumuman: a, panduan: p.getProperty('PANDUAN_URL') || CONFIG.PANDUAN_URL || '' };
}
/** Data publik untuk halaman masuk (tanpa token): pengumuman yang masih berlaku dan tautan panduan. */
function infoPublik() {
  const i = infoMasuk_(), a = i.pengumuman, today = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  const aktif = a && a.judul && (!a.sampai || a.sampai >= today);
  return { ok: true, jurusan: CONFIG.JURUSAN, urlApp: urlApp_(), panduan: i.panduan,
    pengumuman: aktif ? { judul: a.judul, isi: a.isi || '', oleh: a.oleh || '', sampai: a.sampai || '' } : null };
}
/** Admin atau koordinator prodi mengisi pengumuman halaman masuk. Judul kosong = hapus pengumuman. Tautan panduan hanya oleh admin. */
function simpanPengumuman(token, p) {
  const u = auth_(token);
  if (!pengelola_(u)) return { ok: false, message: 'Pengumuman diisi oleh admin atau koordinator program studi.' };
  p = p || {};
  const judul = teks_(p.judul).slice(0, 120), isi = teks_(p.isi).slice(0, 240), sampai = teks_(p.sampai);
  if (sampai && !/^\d{4}-\d{2}-\d{2}$/.test(sampai)) return { ok: false, message: 'Tanggal berakhir tidak valid.' };
  const props = PropertiesService.getScriptProperties();
  if (judul) props.setProperty('PENGUMUMAN', JSON.stringify({ judul: judul, isi: isi, sampai: sampai,
    oleh: u.role === ROLE.ADMIN ? 'Admin jurusan' : 'Koordinator ' + (u.prodi || ''), waktu: new Date().toISOString() }));
  else props.setProperty('PENGUMUMAN', '');
  if (u.role === ROLE.ADMIN && p.panduan !== undefined) {
    const url = teks_(p.panduan);
    if (url && !/^https:\/\//i.test(url)) return { ok: false, message: 'Tautan panduan harus diawali https://' };
    props.setProperty('PANDUAN_URL', url);
  }
  return { ok: true, message: judul ? 'Pengumuman halaman masuk disimpan.' : 'Pengumuman halaman masuk dihapus.', data: getData(token) };
}

/** Untuk tampilan (tanpa token): hanya data publik dokumen. */
function verifikasiKode(kode) {
  const r = cariKode_(kode);
  if (!r) return { ok: false, message: 'Kode tidak dikenal.' };
  if (r.ba) r.ba = { judulDiterima: r.ba.judulDiterima, keputusan: r.ba.keputusan };
  return { ok: true, data: r };
}
function htmlVerifikasi_(kode) {
  const r = cariKode_(kode);
  const css = 'body{font-family:Arial,Helvetica,sans-serif;background:#eef2f7;margin:0;color:#0f172a}.k{background:linear-gradient(100deg,#0b2a5b,#065f46);color:#fff;padding:18px 20px;border-bottom:4px solid #f5c542}' +
    '.k small{color:#fde68a;letter-spacing:2px;font-size:11px}.k b{display:block;font-size:20px;margin-top:4px}.c{max-width:640px;margin:18px auto;background:#fff;border-radius:14px;padding:18px 20px;box-shadow:0 10px 30px rgba(0,0,0,.08)}' +
    '.ok{background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;padding:10px 12px;border-radius:10px;font-weight:bold}.no{background:#fff1f2;color:#be123c;border:1px solid #fecdd3;padding:10px 12px;border-radius:10px;font-weight:bold}' +
    'table{width:100%;border-collapse:collapse;margin-top:10px;font-size:13px}td,th{padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:left;vertical-align:top}th{color:#475569;font-weight:600;width:38%}.hl td{background:#fefce8}.m{font-family:monospace}';
  let isi;
  if (!r) isi = '<div class="no">✗ Kode ' + h_(kode) + ' tidak ditemukan. Dokumen ini tidak dapat diverifikasi.</div>';
  else {
    isi = '<div class="ok">✓ ' + (r.ttd ? 'Tanda tangan elektronik sah' : 'Dokumen terdaftar') + ' — ' + h_(r.dokumen) + ' Seminar ' + h_(r.seminar) + '</div><table>' +
      '<tr><th>Mahasiswa</th><td><b>' + h_(r.nama) + '</b> (' + h_(r.nim) + ')</td></tr><tr><th>Program studi</th><td>' + h_(r.prodi) + '</td></tr>' +
      '<tr><th>Judul</th><td>' + h_(r.ba && r.ba.judulDiterima || r.judul) + '</td></tr>' +
      '<tr><th>Seminar</th><td>' + h_(tglIndo_(r.tanggal, true)) + ', ' + h_(r.mulai + '–' + r.selesai) + ' · ' + h_(r.tempat) + '</td></tr>' +
      (r.ba ? '<tr><th>Keputusan</th><td><b>' + h_(r.ba.keputusan) + '</b></td></tr>' : '') +
      (r.ttd ? '<tr class="hl"><th>Ditandatangani oleh</th><td><b>' + h_(r.ttd.dosen) + '</b><br>' + h_(r.ttd.peran) + ' · ' + h_(r.ttd.waktu) + ' ' + h_(CONFIG.ZONA_WAKTU) + '</td></tr>' : '') +
      '<tr><th>Kode dokumen</th><td class="m">' + h_(r.kodeDok) + '</td></tr></table>' +
      '<h4 style="margin:16px 0 4px">Seluruh tanda tangan pada dokumen ini (' + r.daftar.length + ')</h4><table>' +
      (r.daftar.length ? r.daftar.map(x => '<tr' + (r.ttd && x.kode === r.ttd.kode ? ' class="hl"' : '') + '><th>' + h_(x.peran) + '</th><td>' + h_(x.dosen) + '<br><span class="m">' + h_(x.waktu) + ' · ' + h_(x.kode) + '</span></td></tr>').join('') : '<tr><td>Belum ada tanda tangan.</td></tr>') + '</table>';
  }
  return '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' + css + '</style></head><body><div class="k"><small>VERIFIKASI DOKUMEN</small><b>' + h_(CONFIG.JURUSAN) + ' · ChemThesis</b></div><div class="c">' + isi +
    '<p style="font-size:11px;color:#64748b;margin-top:14px">Diperiksa ' + h_(Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd HH:mm')) + ' ' + h_(CONFIG.ZONA_WAKTU) + '.</p></div></body></html>';
}

/* ======================= IMPOR DARI EXCEL ============================ */
// Setiap fungsi mengembalikan hasil per baris: [{ baris, ok, pesan }] agar pratinjau di tampilan dapat menandai baris.

/** rows: [{ nama, nip, inisial, jabatan, prodi, email }] — perbarui bila nama/NIP sudah ada, tambah bila belum. */
function importDosen(token, rows) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = sheetDosen_();
    const list = readDosen_();
    const pakai = {}; list.forEach(d => { pakai[d.inisial] = d.nama; });
    const hasil = [];
    (rows || []).forEach((r, i) => {
      const d = { nama: teks_(r.nama), nip: teks_(r.nip), inisial: teks_(r.inisial).toUpperCase(), jabatan: normJabatan_(r.jabatan), prodi: teks_(r.prodi), email: teks_(r.email) };
      const no = i + 2;
      if (!d.nama) return hasil.push({ baris: no, ok: false, pesan: 'Nama dosen kosong.' });
      if (/[;:]/.test(d.nama)) return hasil.push({ baris: no, ok: false, pesan: 'Nama tidak boleh mengandung ; atau :' });
      if (r.jabatan && !d.jabatan) return hasil.push({ baris: no, ok: false, pesan: 'Jabatan "' + r.jabatan + '" tidak dikenal.' });
      if (d.prodi && d.prodi !== 'Umum' && !CONFIG.PRODI.some(p => p.kode === d.prodi)) return hasil.push({ baris: no, ok: false, pesan: 'Prodi "' + d.prodi + '" tidak dikenal.' });
      if (d.inisial && !/^[A-Z]{3}$/.test(d.inisial)) return hasil.push({ baris: no, ok: false, pesan: 'Inisial harus 3 huruf kapital.' });
      const ex = list.find(x => norm_(x.nama) === norm_(d.nama) || (d.nip && x.nip && x.nip === d.nip));
      if (d.inisial && pakai[d.inisial] && (!ex || pakai[d.inisial] !== ex.nama)) return hasil.push({ baris: no, ok: false, pesan: 'Inisial ' + d.inisial + ' sudah dipakai ' + pakai[d.inisial] + '.' });
      if (ex) {
        if (u.role === ROLE.KOOR && ex.prodi && ex.prodi !== u.prodi && ex.prodi !== 'Umum') return hasil.push({ baris: no, ok: false, pesan: 'Dosen homebase prodi lain; hanya admin yang dapat mengubah.' });
        const lama = ex.nama;
        Object.assign(ex, { nama: d.nama, nip: d.nip || ex.nip, inisial: d.inisial || ex.inisial, jabatan: d.jabatan || ex.jabatan, prodi: d.prodi || ex.prodi, email: d.email || ex.email });
        delete pakai[Object.keys(pakai).find(k => pakai[k] === lama)];
        pakai[ex.inisial] = ex.nama;
        tulisBaris_(sh, ex.row, [ex.nama, ex.nip, ex.prodi, ex.email, ex.inisial, ex.jabatan, ex.pin]);
        if (norm_(lama) !== norm_(ex.nama)) gantiNamaDosen_(lama, ex.nama);
        hasil.push({ baris: no, ok: true, pesan: 'Diperbarui' });
      } else {
        if (!d.inisial) d.inisial = buatInisial_(d.nama, pakai);
        pakai[d.inisial] = d.nama;
        const row = sh.getLastRow() + 1;
        tulisBaris_(sh, row, [d.nama, d.nip, d.prodi || (u.role === ROLE.KOOR ? u.prodi : ''), d.email, d.inisial, d.jabatan, '']);
        list.push(Object.assign(d, { row: row, pin: '' }));
        hasil.push({ baris: no, ok: true, pesan: 'Ditambahkan (' + d.inisial + ')' });
      }
    });
    const n = hasil.filter(h => h.ok).length;
    return { ok: true, message: n + ' baris dosen diimpor, ' + (hasil.length - n) + ' ditolak.', hasil: hasil, data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** rows: [{ username, nama, role, prodi, kelas, pin }] — koordinator hanya akun Ketua Kelas prodinya. */
function importAkun(token, rows) {
  const u = auth_(token); wajibPengelola_(u);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = sheetUser_();
    const list = readPengguna_();
    const hasil = [];
    (rows || []).forEach((r, i) => {
      const no = i + 2;
      const d = { username: norm_(r.username), nama: teks_(r.nama), role: [ROLE.ADMIN, ROLE.KOOR, ROLE.KETUA].find(x => norm_(x) === norm_(r.role)) || '',
        prodi: teks_(r.prodi), kelas: teks_(r.kelas), pin: teks_(r.pin) };
      if (u.role === ROLE.KOOR) { d.role = ROLE.KETUA; d.prodi = u.prodi; }
      if (!/^[a-z0-9._-]{3,30}$/.test(d.username)) return hasil.push({ baris: no, ok: false, pesan: 'Username 3–30 karakter (huruf kecil, angka, . _ -).' });
      if (!d.nama) return hasil.push({ baris: no, ok: false, pesan: 'Nama kosong.' });
      if (!d.role) return hasil.push({ baris: no, ok: false, pesan: 'Role harus Admin, Koordinator, atau Ketua Kelas.' });
      if (d.role !== ROLE.ADMIN && !CONFIG.PRODI.some(p => p.kode === d.prodi)) return hasil.push({ baris: no, ok: false, pesan: 'Prodi tidak dikenal.' });
      if (d.role === ROLE.KETUA && !d.kelas) return hasil.push({ baris: no, ok: false, pesan: 'Kelas wajib untuk ketua kelas.' });
      if (d.pin && !pinValid_(d.pin)) return hasil.push({ baris: no, ok: false, pesan: 'PIN harus tepat 6 angka.' });
      if (d.role === ROLE.ADMIN) d.prodi = '';
      if (d.role !== ROLE.KETUA) d.kelas = '';
      const ex = list.find(x => x.username === d.username);
      if (ex) {
        if (u.role === ROLE.KOOR && !(ex.role === ROLE.KETUA && ex.prodi === u.prodi)) return hasil.push({ baris: no, ok: false, pesan: 'Username dipakai akun di luar wewenang Anda.' });
        if (ex.username === u.username) return hasil.push({ baris: no, ok: false, pesan: 'Akun sendiri tidak diubah lewat impor.' });
        tulisBaris_(sh, ex.row, [d.username, d.pin ? hashPin_(d.pin) : ex.pin, d.nama, d.role, d.prodi, d.kelas, ex.aktif ? 'Ya' : 'Tidak']);
        hasil.push({ baris: no, ok: true, pesan: 'Diperbarui' + (d.pin ? ' + PIN baru' : '') });
      } else {
        if (!d.pin) return hasil.push({ baris: no, ok: false, pesan: 'PIN awal wajib untuk akun baru.' });
        const row = sh.getLastRow() + 1;
        tulisBaris_(sh, row, [d.username, hashPin_(d.pin), d.nama, d.role, d.prodi, d.kelas, 'Ya']);
        list.push(Object.assign(d, { row: row, aktif: true }));
        hasil.push({ baris: no, ok: true, pesan: 'Akun dibuat' });
      }
    });
    const n = hasil.filter(h => h.ok).length;
    return { ok: true, message: n + ' akun diimpor, ' + (hasil.length - n) + ' ditolak.', hasil: hasil, data: getData(token) };
  } finally { lock.releaseLock(); }
}

/**
 * Ketua kelas mengunggah usulan kelompok kelasnya (mode "oleh mahasiswa").
 * rows: [{ nim1, nim2, judul, pil1, pil2, pil3 }] — pilihan boleh inisial atau nama dosen.
 * Kelompok langsung "Siap Diajukan"; anggota ke-2 dianggap sudah setuju.
 */
function importUsulan(token, p) {
  const u = auth_(token);
  if (u.role !== ROLE.KETUA) return { ok: false, message: 'Fitur ini khusus ketua kelas.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ta = normTA_(p.ta), sem = normSem_(p.semester);
    const set = pengaturanUntuk_(u.prodi, ta, sem);
    if (set.mode !== 'Mahasiswa') return { ok: false, message: 'Periode ini memakai mode pembentukan oleh koordinator.' };
    if (lewatBatas_(set)) return { ok: false, message: 'Batas pengajuan (' + set.batas + ') sudah lewat.' };
    const pen = readPenetapan_().filter(x => x.prodi === u.prodi && x.ta === ta && x.semester === sem);
    if (!pen.length) return { ok: false, message: 'Koordinator belum membuka daftar pembimbing periode ini.' };
    const dosen = readDosen_();
    const cariDsn = v => { const s = teks_(v); if (!s) return ''; const d = dosen.find(x => x.inisial === s.toUpperCase() || norm_(x.nama) === norm_(s)); return d ? d.nama : null; };
    const mhs = readMahasiswa_().filter(m => m.prodi === u.prodi && norm_(m.kelas) === norm_(u.kelas));
    const list = readJadwal_();
    const sh = sheetJadwal_(), now = stempel_();
    const hasil = [];
    (p.rows || []).forEach((r, i) => {
      const no = i + 2;
      const nim1 = teks_(r.nim1), nim2 = teks_(r.nim2), judul = teks_(r.judul);
      const m1 = mhs.find(m => m.nim === nim1), m2 = nim2 ? mhs.find(m => m.nim === nim2) : null;
      if (!m1) return hasil.push({ baris: no, ok: false, pesan: 'NIM ' + nim1 + ' tidak ada di kelas ' + u.kelas + '.' });
      if (nim2 && !m2) return hasil.push({ baris: no, ok: false, pesan: 'NIM ' + nim2 + ' tidak ada di kelas ' + u.kelas + '.' });
      if (nim2 === nim1) return hasil.push({ baris: no, ok: false, pesan: 'Anggota 1 dan 2 sama.' });
      const sudah = [nim1, nim2].filter(Boolean).find(n => list.some(o => o.ta === ta && o.semester === sem && (o.nim === n || o.nim2 === n)));
      if (sudah) return hasil.push({ baris: no, ok: false, pesan: 'NIM ' + sudah + ' sudah berkelompok/diundang.' });
      if (!judul) return hasil.push({ baris: no, ok: false, pesan: 'Judul sementara kosong.' });
      const pil = [cariDsn(r.pil1), cariDsn(r.pil2), cariDsn(r.pil3)];
      if (!pil[0]) return hasil.push({ baris: no, ok: false, pesan: 'Pilihan 1 kosong/tidak dikenal.' });
      const bad = pil.findIndex(n => n === null);
      if (bad >= 0) return hasil.push({ baris: no, ok: false, pesan: 'Pilihan ' + (bad + 1) + ' tidak dikenal.' });
      const luar = pil.filter(Boolean).find(n => !pen.some(x => norm_(x.nama) === norm_(n)));
      if (luar) return hasil.push({ baris: no, ok: false, pesan: luar + ' tidak ada di daftar pembimbing periode ini.' });
      const isi = pil.filter(Boolean).map(norm_);
      if (isi.some((n, k) => isi.indexOf(n) !== k)) return hasil.push({ baris: no, ok: false, pesan: 'Pilihan pembimbing harus berbeda.' });
      const pil2 = [cariDsn(r.pil21), cariDsn(r.pil22)];
      if (!pil2[0]) return hasil.push({ baris: no, ok: false, pesan: 'Pilihan Pembimbing 2 (ke-1) kosong/tidak dikenal.' });
      if (pil2[1] === null) return hasil.push({ baris: no, ok: false, pesan: 'Pilihan Pembimbing 2 (ke-2) tidak dikenal.' });
      const luar2 = pil2.filter(Boolean).find(n => !pen.some(x => norm_(x.nama) === norm_(n)) || isi.indexOf(norm_(n)) >= 0);
      if (luar2) return hasil.push({ baris: no, ok: false, pesan: luar2 + ' tidak valid untuk Pembimbing 2 (di luar daftar atau sudah jadi calon P1).' });
      const d = { id: Utilities.getUuid(), prodi: u.prodi, kelas: u.kelas, nim: m1.nim, nama: m1.nama, nim2: m2 ? m2.nim : '', nama2: m2 ? m2.nama : '',
        st2: m2 ? 'Diterima' : '', judul: judul, pil1: pil[0], pil2: pil[1] || '', pil3: pil[2] || '', pil21: pil2[0], pil22: pil2[1] || '', pembimbing: '', pembimbing2: '', tim: [],
        tanggal: '', mulai: '', selesai: '', tempat: '', ta: ta, semester: sem, catatan: '', oleh: u.username, olehMhs: m1.nim,
        dibuat: now, diubah: now, idAju: '', tglAju: '' };
      d.status = statusMhs_(d);
      tulisBaris_(sh, sh.getLastRow() + 1, barisJadwal_(d));
      list.push(d);
      hasil.push({ baris: no, ok: true, pesan: 'Kelompok dibuat (' + d.status + ')' });
    });
    const n = hasil.filter(h => h.ok).length;
    return { ok: true, message: n + ' kelompok dibuat, ' + (hasil.length - n) + ' ditolak. Periksa lalu klik "Ajukan kelas".', hasil: hasil, data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Mahasiswa mengunggah catatan logbook. p = { idKel, rows: [{ tanggal, kegiatan, catatan }] } */
function importLogbook(token, p) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const o = kelompokUntuk_(u, teks_(p.idKel));
    if (!anggota_(u, o)) return { ok: false, message: 'Hanya anggota kelompok yang dapat mengisi logbook.' };
    if (!o.pembimbing) return { ok: false, message: 'Logbook dapat diisi setelah pembimbing ditetapkan.' };
    const sh = sheetLog_(), now = stempel_();
    const ada = readLog_().filter(x => x.idKel === o.id);
    const hasil = [];
    (p.rows || []).forEach((r, i) => {
      const no = i + 2, tgl = normTgl_(r.tanggal), keg = teks_(r.kegiatan);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return hasil.push({ baris: no, ok: false, pesan: 'Tanggal tidak valid (gunakan format tanggal Excel atau yyyy-mm-dd).' });
      if (!keg) return hasil.push({ baris: no, ok: false, pesan: 'Kegiatan kosong.' });
      if (ada.some(x => x.tanggal === tgl && norm_(x.kegiatan) === norm_(keg))) return hasil.push({ baris: no, ok: false, pesan: 'Catatan yang sama sudah ada.' });
      tulisBaris_(sh, sh.getLastRow() + 1, [Utilities.getUuid(), o.id, tgl, keg, teks_(r.catatan), u.nim, 'Menunggu', '', '', '', now]);
      ada.push({ tanggal: tgl, kegiatan: keg });
      hasil.push({ baris: no, ok: true, pesan: 'Ditambahkan' });
    });
    const n = hasil.filter(h => h.ok).length;
    return { ok: true, message: n + ' catatan logbook diimpor, menunggu paraf pembimbing.', hasil: hasil, data: getData(token) };
  } finally { lock.releaseLock(); }
}

/* ======================= LOGBOOK & PROGRES ========================== */

function kelompokUntuk_(u, idKel) {
  const o = readJadwal_().find(x => x.id === idKel);
  if (!o || !bisaLihat_(u, o)) throw new Error('Kelompok tidak ditemukan atau Anda tidak memiliki akses.');
  return o;
}

/** Mahasiswa menambah/mengubah catatan bimbingan. p = { id?, idKel, tanggal, kegiatan, catatan } */
function saveLogbook(token, p) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const o = kelompokUntuk_(u, teks_(p.idKel));
    if (!anggota_(u, o)) return { ok: false, message: 'Hanya anggota kelompok yang dapat mengisi logbook.' };
    const d = { tanggal: normTgl_(p.tanggal), kegiatan: teks_(p.kegiatan), catatan: teks_(p.catatan) };
    if (!d.tanggal || !d.kegiatan) return { ok: false, message: 'Tanggal dan kegiatan bimbingan wajib diisi.' };
    const sh = sheetLog_(), now = stempel_();
    if (p.id) {
      const ex = readLog_().find(x => x.id === p.id && x.idKel === o.id);
      if (!ex) return { ok: false, message: 'Catatan tidak ditemukan.' };
      if (ex.status === 'Disetujui') return { ok: false, message: 'Catatan yang sudah diparaf tidak dapat diubah.' };
      tulisBaris_(sh, ex.row, [ex.id, o.id, d.tanggal, d.kegiatan, d.catatan, u.nim, 'Menunggu', ex.catatanDosen, '', '', ex.dibuat]);
    } else {
      tulisBaris_(sh, sh.getLastRow() + 1, [Utilities.getUuid(), o.id, d.tanggal, d.kegiatan, d.catatan, u.nim, 'Menunggu', '', '', '', now]);
    }
    return { ok: true, message: 'Logbook tersimpan, menunggu paraf pembimbing.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

function deleteLogbook(token, id) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ex = readLog_().find(x => x.id === id);
    if (!ex) return { ok: false, message: 'Catatan tidak ditemukan.' };
    const o = kelompokUntuk_(u, ex.idKel);
    if (!(anggota_(u, o) && ex.status !== 'Disetujui') && !pengelola_(u)) return { ok: false, message: 'Catatan yang sudah diparaf tidak dapat dihapus.' };
    sheetLog_().deleteRow(ex.row);
    return { ok: true, message: 'Catatan dihapus.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Pembimbing memaraf logbook. p = { id, status: 'Disetujui'|'Perlu revisi', catatan } */
function parafLogbook(token, p) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ex = readLog_().find(x => x.id === p.id);
    if (!ex) return { ok: false, message: 'Catatan tidak ditemukan.' };
    const o = kelompokUntuk_(u, ex.idKel);
    if (!pembimbingKel_(u, o)) return { ok: false, message: 'Hanya pembimbing kelompok yang dapat memaraf.' };
    const st = p.status === 'Disetujui' ? 'Disetujui' : 'Perlu revisi';
    if (st !== 'Disetujui' && !teks_(p.catatan)) return { ok: false, message: 'Tuliskan catatan revisi untuk mahasiswa.' };
    sheetLog_().getRange(ex.row, 7, 1, 4).setNumberFormat('@').setValues([[st, teks_(p.catatan), u.nama, stempel_()].map(aman_)]);
    return { ok: true, message: st === 'Disetujui' ? 'Logbook diparaf.' : 'Logbook dikembalikan untuk revisi.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Tahap seminar ditandai otomatis: true = selesai (nilai dikunci), false = belum, null = bukan tahap otomatis. */
function tahapOtomatis_(o, tahap) {
  if (/^seminar proposal$/i.test(teks_(tahap))) return !!o.kunci;
  if (/^seminar hasil$/i.test(teks_(tahap))) return !!seminar_(o, 'Hasil').kunci;
  return null;
}
/** Mahasiswa mengajukan tahap berikutnya. p = { idKel, tahap, catatan } */
function ajukanTahap(token, p) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const o = kelompokUntuk_(u, teks_(p.idKel));
    if (!anggota_(u, o)) return { ok: false, message: 'Hanya anggota kelompok yang dapat mengajukan progres.' };
    const i = CONFIG.TAHAPAN.indexOf(teks_(p.tahap));
    if (i < 0) return { ok: false, message: 'Tahap tidak dikenal.' };
    const prog = readProg_().filter(x => x.idKel === o.id);
    if (tahapOtomatis_(o, CONFIG.TAHAPAN[i]) !== null) return { ok: false, message: 'Tahap "' + CONFIG.TAHAPAN[i] + '" ditandai otomatis setelah nilai seminarnya dikunci koordinator.' };
    if (i > 0) {
      const auto = tahapOtomatis_(o, CONFIG.TAHAPAN[i - 1]);
      const seb = prog.find(x => x.tahap === CONFIG.TAHAPAN[i - 1]);
      if (auto === false) return { ok: false, message: 'Tahap sebelumnya ("' + CONFIG.TAHAPAN[i - 1] + '") belum selesai. Tahap itu ditandai otomatis setelah nilai seminarnya dikunci koordinator.' };
      if (auto === null && (!seb || seb.status !== 'Disetujui')) return { ok: false, message: 'Tahap sebelumnya ("' + CONFIG.TAHAPAN[i - 1] + '") belum disetujui pembimbing.' };
    }
    const ex = prog.find(x => x.tahap === CONFIG.TAHAPAN[i]);
    if (ex && ex.status === 'Disetujui') return { ok: false, message: 'Tahap ini sudah disetujui.' };
    const baris = [o.id, CONFIG.TAHAPAN[i], 'Diajukan', teks_(p.catatan), u.nim, stempel_(), ex ? ex.catatanDosen : '', '', ''];
    const sh = sheetProg_();
    tulisBaris_(sh, ex ? ex.row : sh.getLastRow() + 1, baris);
    return { ok: true, message: 'Tahap "' + CONFIG.TAHAPAN[i] + '" diajukan ke pembimbing.', data: getData(token) };
  } finally { lock.releaseLock(); }
}

/** Pembimbing menyetujui / menolak tahap. p = { idKel, tahap, status: 'Disetujui'|'Ditolak', catatan } */
function putuskanTahap(token, p) {
  const u = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const o = kelompokUntuk_(u, teks_(p.idKel));
    if (!pembimbingKel_(u, o)) return { ok: false, message: 'Hanya pembimbing kelompok yang dapat menyetujui progres.' };
    const ex = readProg_().find(x => x.idKel === o.id && x.tahap === teks_(p.tahap));
    if (!ex || ex.status !== 'Diajukan') return { ok: false, message: 'Tidak ada pengajuan pada tahap ini.' };
    const st = p.status === 'Disetujui' ? 'Disetujui' : 'Ditolak';
    if (st === 'Ditolak' && !teks_(p.catatan)) return { ok: false, message: 'Tuliskan alasan penolakan untuk mahasiswa.' };
    sheetProg_().getRange(ex.row, 3, 1, 1).setValue(st);
    sheetProg_().getRange(ex.row, 7, 1, 3).setNumberFormat('@').setValues([[teks_(p.catatan), u.nama, stempel_()].map(aman_)]);
    return { ok: true, message: 'Tahap "' + ex.tahap + '" ' + (st === 'Disetujui' ? 'disetujui.' : 'ditolak.'), data: getData(token) };
  } finally { lock.releaseLock(); }
}

/* =========================== DATA CONTOH ============================ */

function isiDataContoh(token) {
  const u = auth_(token);
  if (u.role !== ROLE.ADMIN) return { ok: false, message: 'Hanya admin yang dapat mengisi data contoh.' };
  isiContoh_();
  return { ok: true, message: 'Data contoh ditambahkan.', data: getData(token) };
}

function isiContoh_() {
  if (readPengguna_().length === 0) {
    const sh = sheetUser_();
    [['admin', '123456', 'Admin Jurusan Teknik Kimia', ROLE.ADMIN, '', '', 'Ya']
    ].forEach((r, i) => tulisBaris_(sh, 2 + i, r));
  }
  if (readDosen_().length === 0) {
    const sh = sheetDosen_();
    [['Dr. Rina Kartikasari, M.Si.', '', 'Analisis Kimia', '', '', 'Lektor Kepala'], ['Budi Santoso, M.Sc.', '', 'Analisis Kimia', '', '', 'Lektor'],
     ['Dr. Lestari Wulandari, M.Si.', '', 'Analisis Kimia', '', '', 'Lektor'], ['Ir. Agus Prasetyo, M.T.', '', 'TKI', '', '', 'Lektor Kepala'],
     ['Dewi Anggraini, M.T.', '', 'TKI', '', '', 'Asisten Ahli'], ['Dr. Hendra Gunawan, M.Eng.', '', 'TKI', '', '', 'Guru Besar'],
     ['Dr. Maya Puspitasari, M.T.', '', 'TRKB', '', '', 'Lektor Kepala'], ['Fajar Ramadhan, M.Sc.', '', 'TRKB', '', '', 'Asisten Ahli', '123456', 'TRKB'],
     ['Dr. Yudi Hartono, M.Si.', '', 'TRKB', '', '', 'Lektor'], ['Sri Wahyuni, M.T.', '', 'TKI', '', '', 'Lektor', '123456', 'TKI'],
     ['Ahmad Fauzi, M.Si.', '', 'Analisis Kimia', '', '', 'Asisten Ahli', '123456', 'Analisis Kimia'], ['Nurul Hidayah, M.Eng.', '', 'TRKB', '', '', 'Lektor']
    ].forEach((r, i) => tulisBaris_(sh, 2 + i, r));
    // Koordinator Program Studi = dosen yang ditunjuk admin (contoh: AFZ untuk Analisis Kimia, Sri Wahyuni untuk TKI, Fajar Ramadhan untuk TRKB)
    readDosen_();                                            // membuat inisial otomatis
  }
  if (readMahasiswa_().length === 0) {
    const sh = sheetMhs_();
    [['2201001', 'Nadia Putri', 'Analisis Kimia', '3A', '2022', '123456'], ['2201002', 'Aulia Rahma', 'Analisis Kimia', '3A', '2022', ''],
     ['2201022', 'Andi Pratama', 'Analisis Kimia', '3A', '2022', '123456', 'Ya'], ['2201030', 'Citra Lestari', 'Analisis Kimia', '3A', '2022', ''],
     ['2201031', 'Dimas Saputra', 'Analisis Kimia', '3A', '2022', ''], ['2201040', 'Gita Ramadhani', 'Analisis Kimia', '3A', '2022', ''],
     ['2201041', 'Hafiz Maulana', 'Analisis Kimia', '3A', '2022', ''], ['2201042', 'Intan Permata', 'Analisis Kimia', '3A', '2022', ''],
     ['2202014', 'Rizky Maulana', 'TKI', '3A', '2022', '123456', 'Ya'], ['2202015', 'Fikri Hidayat', 'TKI', '3A', '2022', ''],
     ['2203007', 'Salsabila Aulia', 'TRKB', '4A', '2021', '123456', 'Ya']
    ].forEach((r, i) => tulisBaris_(sh, 2 + i, [r[0], r[1], r[2], r[3], r[4], r[5], 'Ya', r[6] || '']));
  }
  // PIN contoh mahasiswa mode pembentukan oleh mahasiswa (Joko 2201060 & Kartika 2201061 belum berkelompok)
  if (!readMahasiswa_().some(m => m.nim === '2201060')) {
    const sh = sheetMhs_();
    [['2201060', 'Joko Susilo', 'Analisis Kimia', '3A', '2022', '123456'], ['2201061', 'Kartika Sari', 'Analisis Kimia', '3A', '2022', '123456'],
     ['2201062', 'Luthfi Akbar', 'Analisis Kimia', '3A', '2022', '123456']]
      .forEach(r => tulisBaris_(sh, sh.getLastRow() + 1, [r[0], r[1], r[2], r[3], r[4], r[5], 'Ya']));
  }
  // PIN contoh untuk dosen pembimbing Rina (login: RKR / 123456)
  readDosen_().filter(d => d.nama === 'Dr. Rina Kartikasari, M.Si.' && !d.pin).forEach(d => sheetDosen_().getRange(d.row, 7).setValue('123456'));
  const akt = periodeAktif_();
  if (readPenetapan_().length === 0) {
    const sh = sheetPemb_();
    const D = { 'Analisis Kimia': ['Dr. Rina Kartikasari, M.Si.', 'Budi Santoso, M.Sc.', 'Dr. Lestari Wulandari, M.Si.'],
      'TKI': ['Ir. Agus Prasetyo, M.T.', 'Dewi Anggraini, M.T.', 'Dr. Hendra Gunawan, M.Eng.'],
      'TRKB': ['Dr. Maya Puspitasari, M.T.', 'Fajar Ramadhan, M.Sc.', 'Dr. Yudi Hartono, M.Si.'] };
    let r = 2;
    Object.keys(D).forEach(pr => D[pr].forEach(n => tulisBaris_(sh, r++, [pr, akt.ta, akt.semester, n, String(CONFIG.KUOTA_DEFAULT)])));
  }
  if (readJadwal_(true).length === 0) {
    const tz = tz_();
    const tgl = h => Utilities.formatDate(new Date(Date.now() + h * 864e5), tz, 'yyyy-MM-dd');
    const now = stempel_();
    const sh = sheetJadwal_();
    const c = [
      // prodi, kelas, nim, nama, nim2, nama2, judul, pembimbing, penguji, tanggal, mulai, selesai, tempat, status, catatan, oleh
      ['Analisis Kimia', '3A', '2201001', 'Nadia Putri', '2201002', 'Aulia Rahma', 'Validasi Metode Penetapan Kadar Timbal dalam Air Minum secara AAS',
        'Dr. Rina Kartikasari, M.Si.', 'Ketua: Ir. Agus Prasetyo, M.T.; Sekretaris: Dr. Lestari Wulandari, M.Si.; Anggota: Budi Santoso, M.Sc.; Anggota: Ahmad Fauzi, M.Si.', tgl(7), '09:00', '11:00', 'Ruang Seminar 1', STATUS.JADWAL, '', 'ketua.ak'],
      ['Analisis Kimia', '3A', '2201022', 'Andi Pratama', '', '', 'Penentuan Kadar Vitamin C pada Jambu Biji secara Spektrofotometri UV-Vis',
        'Dr. Lestari Wulandari, M.Si.', '', '', '', '', '', STATUS.AJU, '', 'ketua.ak'],
      ['Analisis Kimia', '3A', '2201030', 'Citra Lestari', '2201031', 'Dimas Saputra', 'Analisis Residu Pestisida pada Sayuran',
        'Budi Santoso, M.Sc.', '', '', '', '', '', STATUS.KEMBALI, 'Judul terlalu umum, sebutkan metode dan jenis sayuran.', 'ketua.ak'],
      ['Analisis Kimia', '3A', '2201040', 'Gita Ramadhani', '2201041', 'Hafiz Maulana', '',
        'Dr. Rina Kartikasari, M.Si.', '', '', '', '', '', STATUS.BENTUK, '', 'koor.ak'],
      ['TKI', '3A', '2202014', 'Rizky Maulana', '2202015', 'Fikri Hidayat', 'Optimasi Proses Distilasi Bioetanol dari Molase',
        'Dewi Anggraini, M.T.', 'Ketua: Dr. Hendra Gunawan, M.Eng.; Sekretaris: Sri Wahyuni, M.T.; Anggota: Dr. Maya Puspitasari, M.T.; Anggota: Fajar Ramadhan, M.Sc.', tgl(7), '09:00', '11:00', 'Ruang Seminar 2', STATUS.JADWAL, '', 'ketua.tki'],
      ['TRKB', '4A', '2203007', 'Salsabila Aulia', '', '', 'Sintesis Bioplastik Berbasis Pati Singkong dengan Plasticizer Gliserol',
        'Dr. Maya Puspitasari, M.T.', 'Dr. Yudi Hartono, M.Si.', '', '', '', '', STATUS.VERIF, '', 'ketua.trkb']
    ];
    c.forEach((r, i) => {
      const pr = r[9] ? periodeDari_(r[9]) : akt;
      tulisBaris_(sh, 2 + i, barisJadwal_({ id: i === 0 ? 'contoh-nadia' : Utilities.getUuid(), prodi: r[0], kelas: r[1], nim: r[2], nama: r[3], nim2: r[4], nama2: r[5],
        judul: r[6], pembimbing: r[7], pembimbing2: i === 0 ? 'Dr. Yudi Hartono, M.Si.' : '', tim: parseTim_(r[8]), tanggal: r[9], mulai: r[10], selesai: r[11], tempat: r[12],
        status: r[13], catatan: r[14], oleh: r[15], dibuat: now, diubah: now, ta: pr.ta, semester: pr.semester }));
    });
    // contoh logbook & progres untuk kelompok Nadia
    const tglL = h => Utilities.formatDate(new Date(Date.now() + h * 864e5), tz, 'yyyy-MM-dd');
    [[ -40, 'Diskusi rancangan proposal & studi literatur', 'Disetujui', 'Perjelas batasan masalah.'],
     [ -21, 'Konsultasi validasi metode AAS (linearitas, LOD)', 'Disetujui', ''],
     [ -5, 'Pembahasan hasil uji presisi dan akurasi', 'Menunggu', '']
    ].forEach((r, i) => tulisBaris_(sheetLog_(), 2 + i, [Utilities.getUuid(), 'contoh-nadia', tglL(r[0]), r[1], '', '2201001', r[2], r[3],
      r[2] === 'Disetujui' ? 'Dr. Rina Kartikasari, M.Si.' : '', r[2] === 'Disetujui' ? now : '', now]));
    [[CONFIG.TAHAPAN[0], 'Disetujui'], [CONFIG.TAHAPAN[1], 'Disetujui'], [CONFIG.TAHAPAN[2], 'Diajukan']]
      .forEach((r, i) => tulisBaris_(sheetProg_(), 2 + i, ['contoh-nadia', r[0], r[1], '', '2201001', now, '', r[1] === 'Disetujui' ? 'Dr. Rina Kartikasari, M.Si.' : '', r[1] === 'Disetujui' ? now : '']));
  }
}

/* =========================== LAPORAN PDF ============================ */

const HARI_ = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_ = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function h_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function tglIndo_(t, pakaiHari) {
  const m = String(t || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '-';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return (pakaiHari ? HARI_[d.getDay()] + ', ' : '') + Number(m[3]) + ' ' + BULAN_[Number(m[2]) - 1] + ' ' + m[1];
}

/**
 * PDF jadwal seminar per program studi (hanya kelompok Diverifikasi/Terjadwal).
 * opt.periode: '2026/2027|Ganjil' atau 'ALL' · opt.prodi: kode prodi atau 'ALL' (khusus admin)
 */
function buatLaporanPdf(token, opt) {
  const u = auth_(token); wajibPengelola_(u);
  opt = opt || {};
  const semua = readJadwal_();
  const periode = opt.periode && opt.periode !== 'ALL' ? opt.periode : 'ALL';
  const [ta, sem] = periode === 'ALL' ? ['', ''] : periode.split('|');
  const semPdf = normSeminar_(opt.seminar);
  _labelSeminar = semPdf === 'Hasil' ? 'SEMINAR HASIL' : 'SEMINAR PROPOSAL';
  const data = semua.filter(o => (periode === 'ALL' || (o.ta === ta && o.semester === sem)) && (o.status === STATUS.VERIF || o.status === STATUS.JADWAL))
    .map(o => seminar_(o, semPdf)).filter(o => semPdf === 'Proposal' || o.tanggal);
  const pilih = u.role === ROLE.KOOR ? u.prodi : (opt.prodi || 'ALL');
  const prodiList = pilih === 'ALL' ? CONFIG.PRODI : CONFIG.PRODI.filter(p => p.kode === pilih);
  if (!prodiList.length) return { ok: false, message: 'Program studi tidak dikenal.' };
  const html = htmlLaporan_(prodiList, data, semua, ta, sem, u.src === 'd' ? u.nama : '');
  const label = (periode === 'ALL' ? 'Semua Periode' : ta.replace('/', '-') + ' ' + sem) + ' - ' + (prodiList.length > 1 ? 'Semua Prodi' : prodiList[0].kode);
  const nama = 'Jadwal Seminar ' + semPdf + ' - ' + label + '.pdf';
  const pdf = Utilities.newBlob(html, 'text/html', 'laporan.html').getAs('application/pdf').setName(nama);
  // Tidak disimpan ke Google Drive: PDF langsung dikirim ke peramban untuk diunduh.
  return { ok: true, name: nama, base64: Utilities.base64Encode(pdf.getBytes()) };
}

let _labelSeminar = 'SEMINAR PROPOSAL';
function htmlLaporan_(prodiList, data, semua, ta, sem, penyusun) {
  const tz = tz_(), DSN = readDosen_();
  const dicetak = tglIndo_(Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'), false);
  const jam = Utilities.formatDate(new Date(), tz, 'HH:mm');
  const teksPeriode = ta ? 'Tahun Akademik ' + ta + ' &middot; Semester ' + sem : 'Semua Tahun Akademik &amp; Semester';
  const css = `
    @page { size: A4 landscape; margin: 12mm 12mm 14mm 12mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; font-size: 9pt; margin: 0; }
    .hal { page-break-after: always; } .hal.akhir { page-break-after: auto; }
    table { border-collapse: collapse; width: 100%; }
    .kop td { vertical-align: middle; color: #ffffff; }
    .kop .biru { background: #0b2a5b; padding: 12px 16px; }
    .kop .hijau { background: #065f46; padding: 12px 16px; text-align: right; }
    .el { width: 58px; height: 58px; border: 2px solid #ffffff; text-align: center; }
    .el .no { font-size: 7pt; text-align: left; padding: 2px 4px 0 4px; }
    .el .sy { font-size: 22pt; font-weight: bold; line-height: 1; padding-bottom: 6px; }
    .judul1 { font-size: 8pt; letter-spacing: 2px; color: #a7f3d0; }
    .judul2 { font-size: 17pt; font-weight: bold; margin: 2px 0; }
    .judul3 { font-size: 9.5pt; color: #dbeafe; }
    .garis td { height: 4px; padding: 0; }
    .ring { margin: 12px 0 10px 0; }
    .ring td.box { border: 1px solid #cbd5e1; padding: 8px 12px; width: 22.5%; background: #f8fafc; }
    .ring .k { font-size: 7pt; color: #64748b; letter-spacing: 1px; }
    .ring .v { font-size: 15pt; font-weight: bold; color: #0b2a5b; }
    .ring .s { font-size: 7.5pt; color: #475569; }
    .sub { font-size: 10pt; font-weight: bold; color: #0b2a5b; margin: 12px 0 6px 0; border-left: 4px solid #065f46; padding-left: 8px; }
    .tbl th { background: #0b2a5b; color: #ffffff; font-size: 7.8pt; padding: 6px 5px; text-align: left; border: 1px solid #0b2a5b; }
    .tbl td { border: 1px solid #d5dde8; padding: 5px; vertical-align: top; font-size: 8.3pt; }
    .tbl tr.gnp td { background: #f1f7f5; } .tbl tr.cf td { background: #fff1f2; }
    .tgl { font-weight: bold; color: #0b2a5b; } .jam { color: #065f46; font-weight: bold; }
    .nim { color: #64748b; font-size: 7.5pt; } .mrh { color: #be123c; font-weight: bold; font-size: 7.5pt; }
    .blm { color: #b45309; font-style: italic; }
    .kosong { border: 1px dashed #94a3b8; padding: 24px; text-align: center; color: #64748b; margin-top: 10px; }
    .stamp { border: 1.5px solid #065f46; color: #065f46; padding: 2px 8px; font-weight: bold; font-size: 7.5pt; }
    .stamp.bad { border-color: #be123c; color: #be123c; }
    .ttd td { vertical-align: top; font-size: 9pt; }
    .ini { font-family: 'Courier New', monospace; font-size: 7pt; font-weight: bold; color: #0b2a5b; background: #e0ecff; padding: 0 3px; }
    .tim { margin-bottom: 2px; } .pr { font-size: 7pt; color: #065f46; font-weight: bold; }
    .kaki { margin-top: 10px; font-size: 7pt; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 4px; }`;

  const ini = {}; readDosen_().forEach(d => { ini[norm_(d.nama)] = d.inisial; });
  const dg = n => n ? h_(n) + (ini[norm_(n)] ? ' <span class="ini">' + ini[norm_(n)] + '</span>' : '') : '';
  const halaman = prodiList.map((p, idx) => {
    const kd = DSN.find(d => d.koor === p.kode), kp = kd ? { nama: kd.nama, nip: kd.nip } : { nama: p.ketua, nip: p.nipKetua };
    // gambar tanda tangan hanya jika laporan dibuat oleh koordinator itu sendiri
    const sg = kd && penyusun && norm_(penyusun) === norm_(kd.nama) ? (spesAktif_(kd.nama) || {}).gambar : '';
    const L = data.filter(o => o.prodi === p.kode)
      .sort((a, b) => ((a.tanggal || '9999') + a.mulai).localeCompare((b.tanggal || '9999') + b.mulai));
    const bentrok = {};
    L.forEach(o => { const c = cariBentrok_(o, semua); if (c.length) bentrok[o.id] = c; });
    const nCf = Object.keys(bentrok).length;
    const nMhs = L.reduce((s, o) => s + 1 + (o.nama2 ? 1 : 0), 0);
    const dosen = {};
    L.forEach(o => {
      [o.pembimbing, o.pembimbing2].filter(Boolean).forEach(n => { (dosen[n] = dosen[n] || { b: 0, u: 0, k: 0 }).b++; });
      (o.tim || []).forEach((t, i) => {
        if (!t.nama) return;
        const x = (dosen[t.nama] = dosen[t.nama] || { b: 0, u: 0, k: 0 }); x.u++; if (i === 0) x.k++;
      });
    });
    const hari = Array.from(new Set(L.map(o => o.tanggal).filter(Boolean))).sort();
    const rentang = hari.length ? tglIndo_(hari[0]) + (hari.length > 1 ? ' &ndash; ' + tglIndo_(hari[hari.length - 1]) : '') : 'belum ada';
    const blm = L.filter(o => !o.tanggal).length;

    const kop = `
      <table class="kop"><tr>
        <td class="biru" style="width:74px"><table class="el" style="background:${p.warna}"><tr><td class="no">${p.nomor}</td></tr><tr><td class="sy">${h_(p.simbol)}</td></tr></table></td>
        <td class="biru"><div class="judul1">JADWAL ${_labelSeminar} TUGAS AKHIR</div><div class="judul2">Program Studi ${h_(p.kode)}</div><div class="judul3">${teksPeriode}</div></td>
        <td class="hijau" style="width:34%"><div style="font-size:11pt;font-weight:bold">${h_(CONFIG.NAMA_INSTITUSI)}</div>
          <div style="font-size:8pt;color:#d1fae5;margin-top:3px">Pembagian Pembimbing &amp; Penguji</div>
          <div style="font-size:8pt;color:#d1fae5">Dicetak ${dicetak}, ${jam}</div></td>
      </tr></table>
      <table class="garis"><tr><td style="background:#0d9488"></td><td style="background:#2563eb"></td><td style="background:${p.warna}"></td></tr></table>`;

    const ring = `
      <table class="ring"><tr>
        <td class="box"><div class="k">KELOMPOK</div><div class="v">${L.length}</div><div class="s">${nMhs} mahasiswa</div></td><td style="width:8px"></td>
        <td class="box"><div class="k">HARI SEMINAR</div><div class="v">${hari.length}</div><div class="s">${rentang}${blm ? ' &middot; ' + blm + ' belum dijadwalkan' : ''}</div></td><td style="width:8px"></td>
        <td class="box"><div class="k">DOSEN TERLIBAT</div><div class="v">${Object.keys(dosen).length}</div><div class="s">sebagai pembimbing/penguji</div></td><td style="width:8px"></td>
        <td class="box"><div class="k">STATUS JADWAL</div><div class="v" style="color:${nCf ? '#be123c' : '#065f46'}">${nCf ? nCf + ' bentrok' : 'Aman'}</div>
          <div class="s">${nCf ? 'perlu ditinjau ulang' : 'tidak ada dosen/ruang bentrok'}</div></td>
      </tr></table>`;

    let isi;
    if (!L.length) {
      isi = '<div class="kosong">Belum ada kelompok terverifikasi untuk program studi ini pada periode yang dipilih.</div>';
    } else {
      let tglSebelum = null, grp = 0;
      const rows = L.map((o, i) => {
        if (o.tanggal !== tglSebelum) { grp++; tglSebelum = o.tanggal; }
        const c = bentrok[o.id];
        const mhs = `<b>${h_(o.nama)}</b><div class="nim">NIM ${h_(o.nim)}</div>` +
          (o.nama2 ? `<div style="margin-top:3px"><b>${h_(o.nama2)}</b></div><div class="nim">NIM ${h_(o.nim2)}</div>` : '') +
          `<div class="nim">Kelas ${h_(o.kelas)}</div>` + (c ? '<div class="mrh">(!) Jadwal bentrok</div>' : '');
        const waktu = o.tanggal ? `<div class="tgl">${tglIndo_(o.tanggal, true)}</div><div class="jam">${h_(o.mulai)} &ndash; ${h_(o.selesai)}</div>` : '<span class="blm">Belum dijadwalkan</span>';
        return `<tr class="${c ? 'cf' : (grp % 2 === 0 ? 'gnp' : '')}">
          <td style="text-align:center">${i + 1}</td><td>${waktu}</td><td>${mhs}</td><td>${h_(o.judul)}</td>
          <td>${dg(o.pembimbing)}${o.pembimbing2 ? '<div class="tim"><span class="pr">P2</span> ' + dg(o.pembimbing2) + '</div>' : ''}</td><td>${(o.tim || []).some(t => t.nama) ? o.tim.map(t => '<div class="tim"><span class="pr">' + h_(t.peran) + '</span> ' + (t.nama ? dg(t.nama) : '<span class="blm">-</span>') + '</div>').join('') : '<span class="blm">Belum ditetapkan</span>'}</td><td>${h_(o.tempat || '-')}</td></tr>`;
      }).join('');
      isi = `<div class="sub">Daftar Seminar</div>
        <table class="tbl"><thead><tr><th style="width:3%">No</th><th style="width:13%">Tanggal &amp; Jam</th><th style="width:16%">Kelompok Mahasiswa</th>
          <th style="width:22%">Judul Tugas Akhir</th><th style="width:13%">Pembimbing</th><th style="width:21%">Tim Penguji</th><th style="width:12%">Tempat Seminar</th></tr></thead>
        <tbody>${rows}</tbody></table>`;
      const rek = Object.keys(dosen).sort((a, b) => (dosen[b].b + dosen[b].u) - (dosen[a].b + dosen[a].u) || a.localeCompare(b))
        .map((n, i) => `<tr><td style="text-align:center">${i + 1}</td><td>${dg(n)}</td><td style="text-align:center">${dosen[n].b}</td><td style="text-align:center">${dosen[n].u}${dosen[n].k ? ' <span class="nim">(' + dosen[n].k + ' ketua)</span>' : ''}</td><td style="text-align:center"><b>${dosen[n].b + dosen[n].u}</b></td></tr>`).join('');
      isi += `<table style="margin-top:4px"><tr>
          <td style="width:56%;vertical-align:top;padding-right:16px"><div class="sub">Rekap Beban Dosen (kelompok)</div>
            <table class="tbl"><thead><tr><th style="width:7%">No</th><th>Nama Dosen</th><th style="width:15%;text-align:center">Membimbing</th><th style="width:13%;text-align:center">Menguji</th><th style="width:11%;text-align:center">Total</th></tr></thead>
            <tbody>${rek}</tbody></table></td>
          <td style="vertical-align:top"><div class="sub">Pengesahan</div>
            <div style="margin:4px 0 8px 0"><span class="stamp ${nCf ? 'bad' : ''}">${nCf ? 'TERDAPAT ' + nCf + ' JADWAL BENTROK' : 'BEBAS BENTROK DOSEN'}</span></div>
            <table class="ttd"><tr><td>${h_(CONFIG.KOTA_TTD)}, ${dicetak}<br>Koordinator Program Studi ${h_(p.kode)}<br>${sg ? '<img src="' + sg + '" style="height:54px;max-width:200px;display:block;margin:4px 0 2px">' : '<br><br><br><br>'}
              <b><u>${kp.nama ? h_(kp.nama) : '(.......................................................)'}</u></b><br>NIP. ${kp.nip ? h_(kp.nip) : '...................................'}</td></tr></table></td>
        </tr></table>`;
    }
    return `<div class="hal${idx === prodiList.length - 1 ? ' akhir' : ''}">${kop}${ring}${isi}
      <div class="kaki">ChemThesis &middot; ${h_(CONFIG.NAMA_INSTITUSI)} &middot; Program Studi ${h_(p.kode)} &middot; ${teksPeriode}</div></div>`;
  }).join('');
  return `<html><head><meta charset="utf-8"><style>${css}</style></head><body>${halaman}</body></html>`;
}
