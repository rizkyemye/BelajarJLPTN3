// Widget lock screen: kosakata JLPT N3 (untuk aplikasi Scriptable di iPhone, iOS 16+)
//
// Pasang:
//   1. Scriptable → tanda + → tempel semua isi file ini → beri nama "Kosakata N3".
//   2. Jalankan sekali di dalam aplikasi (butuh internet) supaya data terunduh.
//   3. Tahan lock screen → Sesuaikan → tambah widget Scriptable → ketuk widget →
//      Script: "Kosakata N3".
//
// Parameter widget (opsional): hari yang mau dipakai, misalnya  5  atau  1-10.
// Kosong = semua hari.

const SITUS = 'https://rizkyemye.github.io/BelajarJLPTN3';
const GANTI_MENIT = 30;     // kata berganti tiap sekian menit (iOS bisa menunda)
const SEGARKAN_HARI = 7;    // unduh ulang data setelah sekian hari

const fm = FileManager.local();
const FILE = fm.joinPath(fm.documentsDirectory(), 'kosakata-n3.json');

function bacaSimpanan() {
  try { return JSON.parse(fm.readString(FILE)); } catch (e) { return null; }
}

async function ambilData(paksa) {
  const lama = fm.fileExists(FILE) ? bacaSimpanan() : null;
  if (lama && !paksa) {
    const umur = Date.now() - fm.modificationDate(FILE).getTime();
    if (umur < SEGARKAN_HARI * 86400000) return lama;
  }
  try {
    const req = new Request(`${SITUS}/aset/data.json`);
    req.timeoutInterval = 10;
    const baru = (await req.loadJSON())
      .map(({ kanji, yomi, arti, hari }) => ({ kanji, yomi, arti, hari }));
    if (!baru.length) throw new Error('data kosong');
    fm.writeString(FILE, JSON.stringify(baru));
    return baru;
  } catch (e) {
    return lama;            // offline: pakai simpanan lama kalau ada
  }
}

function saringHari(data, param) {
  const m = String(param || '').trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if (!m) return data;
  const a = Number(m[1]);
  const b = Number(m[2] || m[1]);
  const hasil = data.filter((k) => k.hari >= Math.min(a, b) && k.hari <= Math.max(a, b));
  return hasil.length ? hasil : data;
}

const fpb = (a, b) => (b ? fpb(b, a % b) : a);

// Melompat dengan langkah yang relatif prima terhadap jumlah kata: urutannya
// terasa acak, tapi semua kata pasti muncul sekali sebelum ada yang terulang.
function pilihKata(data, slot) {
  const n = data.length;
  let langkah = Math.max(1, Math.floor(n * 0.618));
  while (fpb(langkah, n) !== 1) langkah++;
  return data[((slot % n) * langkah) % n];
}

function teks(w, isi, font, redup) {
  const t = w.addText(isi);
  t.font = font;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  if (redup) t.textOpacity = 0.75;
  return t;
}

function buatWidget(kata, jenis) {
  const w = new ListWidget();
  if (!kata) {
    teks(w, 'Buka Scriptable sekali', Font.systemFont(12));
    return w;
  }
  const adaYomi = kata.yomi && kata.yomi !== kata.kanji;

  if (jenis === 'accessoryInline') {
    w.addText(`${kata.kanji} ${kata.arti}`);
  } else if (jenis === 'accessoryCircular') {
    w.addAccessoryWidgetBackground = true;
    teks(w, kata.kanji, Font.boldSystemFont(18)).centerAlignText();
    if (adaYomi) teks(w, kata.yomi, Font.systemFont(9)).centerAlignText();
  } else {
    teks(w, kata.kanji, Font.boldSystemFont(22));
    if (adaYomi) teks(w, kata.yomi, Font.systemFont(12), true);
    teks(w, kata.arti, Font.mediumSystemFont(13));
  }
  w.url = `${SITUS}/n3/belajar.html?hari=${kata.hari}`;
  return w;
}

const jeda = GANTI_MENIT * 60000;
const slot = Math.floor(Date.now() / jeda);
const semua = await ambilData(!config.runsInWidget);
const kata = semua && pilihKata(saringHari(semua, args.widgetParameter), slot);
const widget = buatWidget(kata, config.widgetFamily);
widget.refreshAfterDate = new Date((slot + 1) * jeda);

if (config.runsInWidget) {
  Script.setWidget(widget);
} else if (kata) {
  await widget.presentAccessoryRectangular();
} else {
  const a = new Alert();
  a.title = 'Data belum terunduh';
  a.message = 'Cek koneksi internet, lalu jalankan lagi.';
  a.addAction('OK');
  await a.present();
}
Script.complete();
