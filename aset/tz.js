/* ============================================================================
   tz.js — util bersama app N3: data JSON, localStorage, suara, waktu belajar,
   dan navigasi bawah (dibuat di sini supaya sama di semua halaman).
   ============================================================================ */
const TZ = (() => {
  const kunci = (k) => 'tz:' + k;
  const cacheData = {};
  function data(nama) {
    if (!cacheData[nama]) {
      cacheData[nama] = fetch((location.pathname.includes('/n3/') ? '../aset/' : 'aset/') + nama)
        .then((r) => { if (!r.ok) throw new Error(nama + ' ' + r.status); return r.json(); });
    }
    return cacheData[nama];
  }
  function simpan(k, v) { try { localStorage.setItem(kunci(k), JSON.stringify(v)); } catch (e) {} }
  function baca(k, d) {
    try { const v = localStorage.getItem(kunci(k)); return v ? JSON.parse(v) : d; }
    catch (e) { return d; }
  }
  function ucap(teks) {
    if (!teks || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(teks);
    u.lang = 'ja-JP'; u.rate = .9;
    speechSynthesis.speak(u);
  }
  function furi(teks) { return teks; }
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function gelap(nyala) {
    document.documentElement.classList.toggle('mode-gelap', !!nyala);
    simpan('gelap', !!nyala);
  }
  if (baca('gelap', false)) document.documentElement.classList.add('mode-gelap');

  /* ---- kuis: ambil n jawaban salah yang unik & tidak kosong ---- */
  function acak(a) { return a[Math.floor(Math.random() * a.length)]; }
  function kocok(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  }
  function pengecoh(pool, benar, ambil, n = 3) {
    const hasil = new Set();
    for (let coba = 0; hasil.size < n && coba < 200; coba++) {
      const v = ambil(acak(pool));
      if (v && v !== benar) hasil.add(v);
    }
    return [...hasil];
  }

  /* ---- lacak waktu belajar ---- */
  const kunciTgl = (d) => d.toLocaleDateString('sv-SE');
  function logMenit() { return baca('logMenit', {}); }
  function tambahMenit(detik) {
    if (!detik || detik < 5) return;
    const lg = logMenit();
    const t = kunciTgl(new Date());
    lg[t] = Math.round(((lg[t] || 0) + detik / 60) * 10) / 10;
    simpan('logMenit', lg);
  }
  /* hari beruntun: dihitung dari log menit, bukan disimpan terpisah */
  function streak() {
    const lg = logMenit();
    const d = new Date();
    if (!lg[kunciTgl(d)]) d.setDate(d.getDate() - 1);   // hari ini belum belajar: hitung sampai kemarin
    let n = 0;
    while (lg[kunciTgl(d)] > 0) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  let mulai = Date.now();
  function flush() { tambahMenit((Date.now() - mulai) / 1000); mulai = Date.now(); }
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else mulai = Date.now(); });
  setInterval(() => { if (!document.hidden) flush(); }, 60000);

  /* ---- navigasi bawah ---- */
  const IKON = {
    rumah: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/>',
    buku: '<path d="M12 6.5C10 5 7.5 4.6 4 4.8v13c3.5-.2 6 .2 8 1.7"/><path d="M12 6.5C14 5 16.5 4.6 20 4.8v13c-3.5-.2-6 .2-8 1.7"/><path d="M12 6.5v13"/>',
    lapis: '<path d="M3.5 8L12 4.2 20.5 8 12 11.8z"/><path d="M3.5 13L12 16.8 20.5 13"/><path d="M3.5 17.6L12 21.4 20.5 17.6"/>',
    bicara: '<path d="M20.5 12.2c0 4-3.8 7.2-8.5 7.2-1 0-2-.2-2.9-.5L4 20.8l1.2-3.5C4.1 15.9 3.5 14.1 3.5 12.2c0-4 3.8-7.2 8.5-7.2s8.5 3.2 8.5 7.2z"/><path d="M8.6 12h6.8M8.6 9.3h4.4"/>',
    target: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4.4"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>'
  };
  const MENU = [
    ['index.html', 'Beranda', 'rumah', ['index.html', '']],
    ['belajar.html', 'Kosakata', 'buku', ['belajar.html', 'kartu.html', 'review.html', 'salah.html']],
    ['kanji-daftar.html', 'Kanji', 'lapis', ['kanji-daftar.html', 'kanji-review.html']],
    ['bunpou.html', 'Bunpou', 'bicara', ['bunpou.html', 'keigo.html']],
    ['tryout.html', 'Uji', 'target', ['tryout.html', 'moshii.html', 'nilai.html']]
  ];
  function nav() {
    if (!location.pathname.includes('/n3/')) return;
    document.querySelectorAll('nav.nav').forEach((n) => n.remove());
    const file = location.pathname.split('/').pop();
    const bar = document.createElement('nav');
    bar.className = 'nav';
    bar.setAttribute('aria-label', 'Menu utama');
    bar.innerHTML = MENU.map(([href, nama, ik, untuk]) =>
      `<a href="${href}"${untuk.includes(file) ? ' class="aktif" aria-current="page"' : ''}>` +
      `<span class="ik" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ` +
      `stroke-linecap="round" stroke-linejoin="round">${IKON[ik]}</svg></span><em>${nama}</em></a>`).join('');
    document.body.appendChild(bar);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', nav);
  else nav();

  return { data, simpan, baca, ucap, esc, gelap, furi, logMenit, tambahMenit, streak, acak, kocok, pengecoh };
})();
