(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const base = new URL('./', location.href).href;

  // ---------- Kamus ----------
  let kamusSedia = false;
  const kamusJanji = Promise.all([
    fetch('j2r.json').then(r => r.json()),
    fetch('r2j.json').then(r => r.json())
  ]).then(([a, b]) => {
    Translit.load(a, b);
    kamusSedia = true;
    $('statusKamus').textContent = 'Kamus sedia (' + Object.keys(a).length.toLocaleString('ms') + ' perkataan).';
    kemaskiniTaip();
  }).catch(e => { $('statusKamus').textContent = 'Gagal muat kamus. Sila buka semula dengan internet.'; console.error(e); });

  // ---------- Tab ----------
  function tunjukTab(t) {
    $('popup').style.display = 'none';
    $('tabGambar').classList.toggle('on', t === 'g');
    $('tabTaip').classList.toggle('on', t === 't');
    $('pGambar').classList.toggle('tersembunyi', t !== 'g');
    $('pTaip').classList.toggle('tersembunyi', t !== 't');
  }
  $('tabGambar').onclick = () => tunjukTab('g');
  $('tabTaip').onclick = () => tunjukTab('t');

  // ---------- Saiz huruf ----------
  let fs = parseInt(localStorage.getItem('fs') || '22', 10);
  const setFs = () => { document.documentElement.style.setProperty('--fs', fs + 'px'); localStorage.setItem('fs', fs); };
  setFs();
  document.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { fs = Math.max(14, Math.min(44, fs + parseInt(b.dataset.fs, 10))); setFs(); });

  // ---------- Papar hasil berperkataan ----------
  function papar(el, lines, arah) {
    el.innerHTML = '';
    el.classList.toggle('jawi', arah === 'r2j');
    el.dir = arah === 'r2j' ? 'rtl' : 'ltr';
    for (const line of lines) {
      if (!line.length) continue;
      const p = document.createElement('p');
      line.forEach((t, i) => {
        const s = document.createElement('span');
        s.textContent = arah === 'r2j' ? t.jawi : t.rumi;
        if (t.word) {
          s.className = 'w' + (t.known === false ? ' x' : t.known === 'fuzzy' ? ' f' : '');
          s.onclick = () => bukaPopup(s, t);
        }
        p.appendChild(s);
        if (i < line.length - 1) p.appendChild(document.createTextNode(' '));
      });
      el.appendChild(p);
    }
  }
  let dipilih = null;
  function bukaPopup(span, t) {
    if (dipilih) dipilih.classList.remove('pilih');
    dipilih = span; span.classList.add('pilih');
    $('popJawi').textContent = t.jawi;
    $('popRumi').textContent = t.rumi + (t.known === false ? '  (tidak pasti)' : t.known === 'fuzzy' ? '  (tekaan)' : '');
    $('popup').style.display = 'block';
  }
  $('popTutup').onclick = () => { $('popup').style.display = 'none'; if (dipilih) dipilih.classList.remove('pilih'); };

  async function salin(teks, btn) {
    try { await navigator.clipboard.writeText(teks); } catch (e) {
      const ta = document.createElement('textarea'); ta.value = teks; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    const asal = btn.textContent; btn.textContent = '✓ Disalin'; setTimeout(() => btn.textContent = asal, 1500);
  }
  const teksDari = el => [...el.querySelectorAll('p')].map(p => p.textContent).join('\n');
  $('btnSalinR').onclick = e => salin(teksDari($('hasilRumi')), e.target);
  $('btnSalinT').onclick = e => salin(teksDari($('output')), e.target);

  // ---------- TAIP ----------
  let arah = localStorage.getItem('arah') || 'j2r';
  function setArah() {
    const j = arah === 'j2r';
    $('lblDari').textContent = j ? 'Jawi' : 'Rumi';
    $('lblKe').textContent = j ? 'Rumi' : 'Jawi';
    $('lblHasil').textContent = j ? 'Rumi' : 'Jawi';
    const inp = $('input');
    inp.dir = j ? 'rtl' : 'ltr';
    inp.classList.toggle('jawi', j);
    inp.placeholder = j ? 'Tampal atau taip tulisan Jawi di sini…' : 'Taip tulisan Rumi di sini…';
    localStorage.setItem('arah', arah);
    kemaskiniTaip();
  }
  $('tukarArah').onclick = () => {
    const out = teksDari($('output'));
    arah = arah === 'j2r' ? 'r2j' : 'j2r';
    if (out.trim()) $('input').value = out;
    setArah();
  };
  let pemasa = null;
  function kemaskiniTaip() {
    if (!kamusSedia) return;
    const v = $('input').value;
    const lines = arah === 'j2r' ? Translit.jawiToRumi(v) : Translit.rumiToJawi(v);
    papar($('output'), lines, arah);
    localStorage.setItem('input', v);
  }
  $('input').addEventListener('input', () => { clearTimeout(pemasa); pemasa = setTimeout(kemaskiniTaip, 150); });
  $('input').value = localStorage.getItem('input') || '';
  $('btnPadam').onclick = () => { $('input').value = ''; kemaskiniTaip(); $('input').focus(); };
  $('btnTampal').onclick = async () => {
    try { $('input').value = await navigator.clipboard.readText(); kemaskiniTaip(); }
    catch (e) { $('input').focus(); alert('Tekan lama di dalam kotak, kemudian pilih "Tampal".'); }
  };
  setArah();

  // ---------- GAMBAR ----------
  const kanvas = $('kanvas'), ctx = kanvas.getContext('2d');
  let gambar = null, putaran = 0, pilihan = null; // pilihan dalam koordinat kanvas

  $('btnKamera').onclick = () => $('fKamera').click();
  $('btnGaleri').onclick = () => $('fGaleri').click();
  $('fKamera').onchange = e => muatFail(e.target.files[0]);
  $('fGaleri').onchange = e => muatFail(e.target.files[0]);

  function muatFail(f) {
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      gambar = img; putaran = 0; pilihan = null;
      lukis();
      $('kadGambar').classList.remove('tersembunyi');
      $('kadHasil').classList.add('tersembunyi');
      $('kadGambar').scrollIntoView({ behavior: 'smooth' });
      if (window.__autoBaca) window.__autoBaca();
    };
    img.onerror = () => alert('Gambar tidak dapat dibuka. Cuba gambar lain.');
    img.src = url;
  }

  function lukis() {
    const MAX = 2400;
    const w0 = gambar.naturalWidth, h0 = gambar.naturalHeight;
    const sk = Math.min(1, MAX / Math.max(w0, h0));
    const w = Math.round(w0 * sk), h = Math.round(h0 * sk);
    const tegak = putaran % 180 !== 0;
    kanvas.width = tegak ? h : w; kanvas.height = tegak ? w : h;
    ctx.save();
    ctx.translate(kanvas.width / 2, kanvas.height / 2);
    ctx.rotate(putaran * Math.PI / 180);
    ctx.drawImage(gambar, -w / 2, -h / 2, w, h);
    ctx.restore();
    pilihan = null; kemaskiniKotak();
  }
  $('btnPusing').onclick = () => { if (!gambar) return; putaran = (putaran + 90) % 360; lukis(); };
  $('btnSemua').onclick = () => { pilihan = null; kemaskiniKotak(); };

  // Leret untuk pilih kawasan
  let mula = null;
  const balut = $('kanvasBalut');
  function titik(e) {
    const r = kanvas.getBoundingClientRect();
    const sx = kanvas.width / r.width;
    return { x: Math.max(0, Math.min(kanvas.width, (e.clientX - r.left) * sx)), y: Math.max(0, Math.min(kanvas.height, (e.clientY - r.top) * sx)) };
  }
  balut.addEventListener('pointerdown', e => { mula = titik(e); balut.setPointerCapture(e.pointerId); });
  balut.addEventListener('pointermove', e => {
    if (!mula) return;
    const t = titik(e);
    pilihan = { x: Math.min(mula.x, t.x), y: Math.min(mula.y, t.y), w: Math.abs(t.x - mula.x), h: Math.abs(t.y - mula.y) };
    kemaskiniKotak();
  });
  const tamat = () => { mula = null; if (pilihan && (pilihan.w < 30 || pilihan.h < 20)) { pilihan = null; kemaskiniKotak(); } };
  balut.addEventListener('pointerup', tamat);
  balut.addEventListener('pointercancel', tamat);
  function kemaskiniKotak() {
    const k = $('kotak');
    if (!pilihan) { k.style.display = 'none'; return; }
    const sk = kanvas.getBoundingClientRect().width / kanvas.width;
    Object.assign(k.style, { display: 'block', left: pilihan.x * sk + 'px', top: pilihan.y * sk + 'px', width: pilihan.w * sk + 'px', height: pilihan.h * sk + 'px' });
  }

  // Sediakan imej untuk OCR: potong, besarkan teks kecil, kelabu + kontras
  function imejOCR() {
    const p = pilihan || { x: 0, y: 0, w: kanvas.width, h: kanvas.height };
    let sk = 1;
    if (p.w < 700) sk = 2; // besarkan hanya bila kawasan sangat kecil
    const c = document.createElement('canvas');
    c.width = Math.round(p.w * sk); c.height = Math.round(p.h * sk);
    const cx = c.getContext('2d');
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(kanvas, p.x, p.y, p.w, p.h, 0, 0, c.width, c.height);
    const d = cx.getImageData(0, 0, c.width, c.height), a = d.data;
    let min = 255, max = 0;
    const g = new Uint8ClampedArray(a.length / 4);
    for (let i = 0, j = 0; i < a.length; i += 4, j++) {
      const v = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2];
      g[j] = v; if (v < min) min = v; if (v > max) max = v;
    }
    const julat = Math.max(1, max - min);
    for (let i = 0, j = 0; i < a.length; i += 4, j++) {
      const v = (g[j] - min) * 255 / julat;
      a[i] = a[i + 1] = a[i + 2] = v;
    }
    cx.putImageData(d, 0, 0);
    return c;
  }

  let pekerja = null;
  async function dapatPekerja() {
    if (pekerja) return pekerja;
    pekerja = await Tesseract.createWorker('Arabic', 1, {
      workerPath: base + 'worker.min.js',
      corePath: base.replace(/\/$/, ''),
      langPath: base.replace(/\/$/, ''),
      gzip: true,
      logger: m => {
        if (m.status === 'recognizing text') { $('statusTeks').textContent = 'Sedang membaca tulisan…'; $('bar').value = Math.round(m.progress * 100); }
        else if (/load|initializ/.test(m.status)) { $('statusTeks').textContent = 'Menyediakan pembaca (kali pertama agak lama)…'; $('bar').value = Math.round((m.progress || 0) * 100); }
      }
    });
    await pekerja.setParameters({ preserve_interword_spaces: '1' });
    return pekerja;
  }

  // ---------- MOD PINTAR (Google Gemini, kunci API percuma milik pengguna) ----------
  const GKEY = 'gemini_key';
  // Kunci boleh dihantar sekali melalui link: .../#kunci=XXXX
  (function () {
    const m = location.hash.match(/kunci=([A-Za-z0-9_.\-]+)/);
    if (m) { localStorage.setItem(GKEY, m[1]); localStorage.removeItem('gemini_senarai'); history.replaceState(null, '', location.pathname); }
  })();
  const kunci = () => localStorage.getItem(GKEY) || '';
  function kemaskiniPintar() {
    const ada = !!kunci();
    $('statusPintar').textContent = ada ? '✅ Mod Pintar AKTIF — gambar dibaca dengan tepat (perlu internet).' : 'Mod Pintar belum aktif — guna pembaca biasa (tanpa internet, kurang tepat).';
    $('inKunci').value = ada ? '••••••••' + kunci().slice(-4) : '';
  }
  $('btnSimpanKunci').onclick = async () => {
    const v = $('inKunci').value.trim();
    if (!v || v.startsWith('••')) return;
    localStorage.setItem(GKEY, v); localStorage.removeItem('gemini_senarai');
    localStorage.removeItem('gemini_senarai');
    try { await pilihModel(); alert('Berjaya! Mod Pintar aktif.'); }
    catch (e) { localStorage.removeItem(GKEY); alert('Kunci tidak sah: ' + e.message); }
    kemaskiniPintar();
  };
  $('btnPadamKunci').onclick = () => { localStorage.removeItem(GKEY); localStorage.removeItem('gemini_senarai'); kemaskiniPintar(); };
  kemaskiniPintar();

  const API = 'https://generativelanguage.googleapis.com/v1beta/';
  // Senarai model ikut keutamaan: laju + tepat dahulu, "lite" (sangat laju, kurang tepat) sebagai sandaran
  const DIUJI = ['gemini-3.7-flash'];
  async function senaraiModel() {
    const simpan = JSON.parse(localStorage.getItem('gemini_senarai') || 'null');
    if (simpan && Date.now() - simpan.t < 86400000) return simpan.m;
    const r = await fetch(API + 'models?pageSize=300', { headers: { 'x-goog-api-key': kunci() } });
    const j = await r.json();
    if (!r.ok) throw new Error((j.error && j.error.message) || r.status);
    const ada = (j.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map(m => m.name.replace('models/', ''));
    const ver = n => { const v = n.match(/gemini-(\d+(?:\.\d+)?)/); return v ? parseFloat(v[1]) : 0; };
    const flash = ada.filter(n => /^gemini-\d+(\.\d+)?-flash$/.test(n) && !DIUJI.includes(n)).sort((x, y) => ver(y) - ver(x));
    const lite = ada.filter(n => /^gemini-\d+(\.\d+)?-flash-lite$/.test(n)).sort((x, y) => ver(y) - ver(x));
    const m = [...DIUJI.filter(n => ada.includes(n)), ...flash.slice(0, 2), ...lite.slice(0, 2)];
    if (!m.length) m.push(...ada.filter(n => /flash/.test(n) && !/tts|image|live|audio/.test(n)).slice(0, 3));
    localStorage.setItem('gemini_senarai', JSON.stringify({ t: Date.now(), m }));
    return m;
  }
  const pilihModel = async () => (await senaraiModel())[0];

  const ARAHAN = `Gambar ini ialah muka surat buku atau kitab bertulisan Jawi (bahasa Melayu dalam huruf Arab), mungkin ejaan Jawi lama, mungkin bercampur ayat Arab (al-Quran/hadis).
Baca HANYA muka surat utama (abaikan halaman sebelah yang terpotong, bingkai, nombor muka surat).
Tukarkan ke tulisan Rumi bahasa Melayu (transliterasi, BUKAN terjemahan), ikut ejaan Rumi moden yang betul dan mudah dibaca.
Untuk ayat Arab (Quran/hadis/doa), tulis bunyinya dalam Rumi di dalam kurungan siku, contoh [Qul huwallahu ahad]. "صلى الله عليه وسلم" ditulis "sallallahu 'alaihi wasallam".
Keluarkan teks Rumi SAHAJA, dalam perenggan, tanpa tajuk atau penjelasan.`;

  function imejJPEG() {
    const p = pilihan || { x: 0, y: 0, w: kanvas.width, h: kanvas.height };
    const sk = Math.min(1, 1600 / Math.max(p.w, p.h));
    const c = document.createElement('canvas');
    c.width = Math.round(p.w * sk); c.height = Math.round(p.h * sk);
    c.getContext('2d').drawImage(kanvas, p.x, p.y, p.w, p.h, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85).split(',')[1];
  }

  async function panggil(model, gambarB64, think, had) {
    const gc = { temperature: 0 };
    if (think) gc.thinkingConfig = { thinkingLevel: 'low' };
    const ctl = new AbortController();
    const pemasa = setTimeout(() => ctl.abort(), had);
    try {
      const r = await fetch(API + 'models/' + model + ':generateContent', {
        method: 'POST', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': kunci() },
        body: JSON.stringify({ contents: [{ parts: [{ text: ARAHAN }, { inline_data: { mime_type: 'image/jpeg', data: gambarB64 } }] }], generationConfig: gc })
      });
      const j = await r.json();
      if (!r.ok) { const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
      const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
      return parts.filter(x => !x.thought).map(x => x.text || '').join('').trim();
    } finally { clearTimeout(pemasa); }
  }

  async function bacaPintar() {
    const gambarB64 = imejJPEG();
    const senarai = await senaraiModel();
    const mula = Date.now();
    const jam = setInterval(() => { $('statusTeks').textContent = 'Sedang membaca dengan Mod Pintar… ' + Math.round((Date.now() - mula) / 1000) + ' saat'; }, 500);
    let ralat = null;
    try {
      for (let i = 0; i < senarai.length; i++) {
        const model = senarai[i];
        const akhir = i === senarai.length - 1;
        const had = akhir ? 90000 : 30000; // jika model lambat, beralih ke model seterusnya
        try {
          let t;
          try { t = await panggil(model, gambarB64, true, had); }
          catch (e) { if (e.status === 400 && /think/i.test(e.message)) t = await panggil(model, gambarB64, false, had); else throw e; }
          if (t) return { jawi: '', rumi: t.replace(/^```\w*\n?|```$/g, '').trim() };
        } catch (e) {
          ralat = e.name === 'AbortError' ? new Error('terlalu lambat') : e;
          console.warn(model, ralat.message);
          if (e.status === 401 || e.status === 403 || (e.status === 400 && /key/i.test(e.message))) break;
          if (e.status === 404) localStorage.removeItem('gemini_senarai');
        }
      }
    } finally { clearInterval(jam); }
    throw ralat || new Error('tiada teks');
  }

  function paparTeksBiasa(el, teks) {
    el.innerHTML = ''; el.classList.remove('jawi'); el.dir = 'ltr';
    teks.split(/\n+/).filter(s => s.trim()).forEach(l => { const p = document.createElement('p'); p.textContent = l; el.appendChild(p); });
  }

  async function bacaBiasa() {
    await kamusJanji;
    const w = await dapatPekerja();
    const { data } = await w.recognize(imejOCR());
    return Translit.bersihOCR(data.text || '');
  }

  async function mulaBaca() {
    if (!gambar) return;
    const btn = $('btnBaca');
    btn.disabled = true;
    $('kemajuan').classList.remove('tersembunyi');
    $('bar').value = 0;
    try {
      if (kunci() && navigator.onLine !== false) {
        try {
          const h = await bacaPintar();
          if (!h.rumi) throw new Error('tiada teks');
          $('jawiOCR').value = h.jawi;
          $('kadHasil').querySelector('details').classList.add('tersembunyi'); $('kadHasil').querySelector('.legenda').classList.add('tersembunyi');
          paparTeksBiasa($('hasilRumi'), h.rumi);
          $('kadHasil').classList.remove('tersembunyi');
          $('kadHasil').scrollIntoView({ behavior: 'smooth' });
          return;
        } catch (e) {
          console.error(e);
          $('statusTeks').textContent = 'Mod Pintar gagal (' + e.message + '). Guna pembaca biasa…';
        }
      }
      const teks = await bacaBiasa();
      if (!teks) { alert('Tiada tulisan dijumpai. Cuba ambil gambar lebih dekat dan terang.'); return; }
      $('jawiOCR').value = teks;
      $('kadHasil').querySelector('details').classList.remove('tersembunyi'); $('kadHasil').querySelector('.legenda').classList.remove('tersembunyi');
      tunjukHasil(teks);
    } catch (e) {
      console.error(e);
      alert('Maaf, ada masalah membaca gambar: ' + (e && e.message ? e.message : e));
    } finally {
      btn.disabled = false;
      $('kemajuan').classList.add('tersembunyi');
      $('bar').value = 0;
    }
  }
  $('btnBaca').onclick = mulaBaca;
  window.__autoBaca = () => { if (kunci()) mulaBaca(); };
  function tunjukHasil(teks) {
    papar($('hasilRumi'), Translit.jawiToRumi(teks), 'j2r');
    $('kadHasil').classList.remove('tersembunyi');
    $('kadHasil').scrollIntoView({ behavior: 'smooth' });
  }
  $('btnTukarSemula').onclick = () => tunjukHasil($('jawiOCR').value);

  // ---------- Pasang (PWA) ----------
  let promptPasang = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptPasang = e; $('pasang').classList.remove('tersembunyi'); });
  $('pasang').onclick = async () => { if (!promptPasang) return; promptPasang.prompt(); await promptPasang.userChoice; promptPasang = null; $('pasang').classList.add('tersembunyi'); };
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});

  window.__app = { tunjukHasil, muatFail };
})();
