// Enjin tukar Jawi <-> Rumi (kamus + peraturan). Berfungsi dalam pelayar dan Node.
(function (root) {
  'use strict';

  let J2R = {}, R2J = {}, LOOSE = {}, LOOSEK = {}, RANK = {}, BYLEN = [];

  const CANON = { 'ک': 'ك', 'ی': 'ي', 'ى': 'ي', 'ݢ': 'ڬ', 'گ': 'ڬ', 'ڨ': 'ڤ', 'ڦ': 'ڤ', 'ۃ': 'ة', 'ې': 'ي', 'ێ': 'ي', 'ہ': 'ه', 'ھ': 'ه',
    'ٹ': 'ث', 'ډ': 'د', 'ڈ': 'د', 'ڼ': 'ن', 'ۆ': 'و', 'ۇ': 'و', 'ۈ': 'و', 'ښ': 'س', 'ٱ': 'ا', 'ړ': 'ر', 'ڕ': 'ر', 'ټ': 'ت', 'ڵ': 'ل' };

  // Ejaan Jawi lama (kitab) dan ungkapan Arab yang biasa
  const LAMA = {
    'برغسياف': 'barangsiapa', 'برڠسياڤ': 'barangsiapa', 'نسچاي': 'niscaya', 'نسچايا': 'niscaya',
    'ارتيث': 'ertinya', 'ارتيڽ': 'ertinya', 'سبد': 'sabda', 'لاك': 'lagi', 'لاڬ': 'lagi', 'مك': 'maka',
    'سؤله': 'seolah', 'سءوله': 'seolah', 'سولهسوله': 'seolah-olah', 'سكال': 'sekali', 'سكالي': 'sekali',
    'سفرتي': 'seperti', 'سفرت': 'seperti', 'سڤرت': 'seperti', 'سفرتيكان': 'sepertiga', 'سفرتيڬ': 'sepertiga',
    'تمفت': 'tempat', 'يغ': 'yang', 'ددالم': 'di dalam', 'كدفد': 'kepada', 'كفد': 'kepada', 'درفد': 'daripada',
    'فد': 'pada', 'اكندي': 'akan dia', 'فدكتيك': 'pada ketika', 'فهلا': 'pahala', 'سكلين': 'sekalian', 'سكليان': 'sekalian',
    'ممبري': 'memberi', 'منفعة': 'manfaat', 'منفعه': 'manfaat', 'تعالي': "Ta'ala", 'اوله': 'oleh', 'تياد': 'tiada',
    'اداڤون': 'adapun', 'ادافون': 'adapun', 'برمول': 'bermula', 'شهدان': 'syahadan', 'سفاي': 'supaya', 'سڤاي': 'supaya',
    'دغن': 'dengan', 'كات': 'kata', 'ايت': 'itu', 'اين': 'ini', 'سبدانبي': 'sabda Nabi', 'انبي': 'Nabi', 'نبي': 'Nabi',
    'صلي': 'salla', 'عليه': "'alaihi", 'وسلم': 'wasallam', 'رضي': 'radiya', 'عنه': "'anhu",
    'قل': 'qul', 'هو': 'huwa', 'هوالله': 'huwallahu', 'احد': 'ahad', 'قران': "Qur'an", 'القران': "al-Qur'an",
    'فردوس': 'Firdaus', 'شرك': 'syurga', 'شرڬ': 'syurga', 'سوركا': 'syurga', 'ممباچ': 'membaca', 'مباچ': 'membaca',
    'ماسق': 'masuk', 'رومه': 'rumah', 'تيك': 'tiga', 'تيڬ': 'tiga', 'دوا': 'dua', 'مراة': 'kali', 'سراتس': 'seratus',
    'دسورتكن': 'disuratkan', 'دسوراتكن': 'disuratkan', 'لفس': 'lepas', 'اف': 'api', 'ناراك': 'neraka', 'نارك': 'neraka',
    'دسوركن': 'disuruhkan', 'ڤكرجاءن': 'pekerjaan', 'سكمفن': 'sekampung', 'سكمفڠ': 'sekampung', 'هيلغ': 'hilang', 'كال': 'kali', 'اي': 'ia', 'ثلاث': 'tiga'
  };
  function canon(s) {
    s = s.replace(/[\u064B-\u065F\u0670\u0640\u200c\u200d]/g, '');
    let o = '';
    for (const ch of s) o += CANON[ch] || ch;
    return o;
  }

  // Huruf yang selalu tersilap baca oleh OCR digabungkan supaya kamus masih jumpa.
  const LOOSE_MAP = {
    'ف': 'F', 'ق': 'F', 'ڤ': 'F',
    'غ': 'G', 'ڠ': 'G', 'څ': 'G', 'ث': 'G', 'ٹ': 'G', 'ع': 'G',
    'ج': 'J', 'چ': 'J',
    'ك': 'K', 'ڬ': 'K',
    'ن': 'N', 'ڽ': 'N',
    'ه': 'H', 'ة': 'H', 'ہ': 'H', 'ھ': 'H',
    'و': 'W', 'ۏ': 'W', 'ؤ': 'W',
    'ي': 'Y', 'ئ': 'Y', 'ء': 'Y',
    'ا': 'A', 'أ': 'A', 'إ': 'A', 'آ': 'A'
  };
  function looseKey(s) {
    let o = '';
    for (const ch of s) o += LOOSE_MAP[ch] || ch;
    return o;
  }

  function load(j2r, r2j) {
    J2R = j2r || {}; R2J = r2j || {}; LOOSE = {};
    // Kamus disusun ikut kekerapan; yang pertama = paling kerap.
    BYLEN = []; LOOSEK = {}; RANK = {};
    let i = 0;
    for (const k in J2R) {
      RANK[k] = i++;
      const l = looseKey(k);
      if (!(l in LOOSE)) { LOOSE[l] = J2R[k]; LOOSEK[l] = k; const n = [...l].length; (BYLEN[n] = BYLEN[n] || []).push(l); }
    }
  }

  // ---------- Jawi -> Rumi ----------
  const J_LET = {
    'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ة': 'h', 'ث': 's', 'ج': 'j', 'چ': 'c', 'ح': 'h',
    'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sy', 'ص': 's', 'ض': 'd', 'ط': 't',
    'ظ': 'z', 'ع': '', 'غ': 'gh', 'ڠ': 'ng', 'ف': 'f', 'ڤ': 'p', 'ق': 'k', 'ك': 'k', 'ڬ': 'g', 'ل': 'l',
    'م': 'm', 'ن': 'n', 'ڽ': 'ny', 'څ': 'ng', 'ٹ': 'ng', 'و': 'u', 'ۏ': 'v', 'ؤ': 'u', 'ه': 'h', 'ء': '', 'ي': 'i', 'ئ': 'i'
  };
  const VOW = new Set(['a', 'i', 'u']);
  function ruleJ2R(w) {
    const out = [];
    const chars = [...w];
    chars.forEach((ch, i) => {
      let t = J_LET[ch];
      if (t === undefined) t = ch;
      if (ch === 'ي' && (i === 0 || (i < chars.length - 1 && chars[i + 1] === 'ا'))) t = 'y';
      if (ch === 'و' && (i === 0 || (i < chars.length - 1 && chars[i + 1] === 'ا'))) t = 'w';
      if (ch === 'ا' && i === 0 && (chars[1] === 'و' || chars[1] === 'ي')) t = '';
      out.push(t);
    });
    // Sisip vokal antara konsonan berturut-turut supaya boleh dibaca.
    let s = '';
    for (let i = 0; i < out.length; i++) {
      const cur = out[i];
      s += cur;
      const nxt = out[i + 1];
      if (cur && nxt && !VOW.has(cur.slice(-1)) && !VOW.has(nxt[0])) s += (i === out.length - 2 ? 'a' : 'e');
    }
    return s;
  }

  // Jarak edit <= 1 (untuk kesilapan OCR satu huruf)
  function within1(a, b) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    let i = 0, j = 0, diff = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++diff > 1) return false;
      if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
    }
    return diff + (la - i) + (lb - j) <= 1;
  }
  function fuzzyJ(w) {
    const l = [...looseKey(w)];
    if (l.length < 5) return null;
    for (const n of [l.length, l.length - 1, l.length + 1]) {
      const arr = BYLEN[n]; if (!arr) continue;
      for (const k of arr) if (within1(l, [...k]) && !/^[A-Z]/.test(LOOSE[k])) return LOOSE[k];
    }
    return null;
  }

  function lookJ(w) {
    if (LAMA[w]) return LAMA[w];
    const r = lookJ1(w);
    if (r || w.indexOf('ث') < 0) return r;
    // Jawi lama: ث = ny
    return lookJ1(w.replace(/ث/g, 'ڽ'));
  }
  function lookJ1(w) {
    const lk = looseKey(w);
    if (J2R[w]) {
      // Jika ejaan tepat jarang digunakan tetapi ada ejaan hampir sama yang jauh lebih biasa,
      // kemungkinan besar OCR tersilap titik (cth. ك/ڬ, ف/ڤ).
      const alt = LOOSEK[lk];
      if (alt && alt !== w && RANK[w] > 10000 && RANK[alt] * 30 < RANK[w] && /^[a-z]{3,}/.test(J2R[alt])) return J2R[alt];
      return J2R[w];
    }
    return LOOSE[lk] || null;
  }

  // Dua perkataan yang tercantum (OCR terlepas jarak)
  function pecahDua(w) {
    const ch = [...w];
    let best = null;
    if (ch.length < 5) return null;
    const ok = k => { const e = J2R[k] ? k : LOOSEK[looseKey(k)]; return e && RANK[e] < 20000 && /^[a-z]{2,}/i.test(J2R[e]) ? e : null; };
    for (let i = 1; i < ch.length - 1; i++) {
      const a = ch.slice(0, i).join(''), b = ch.slice(i).join('');
      if (a.length < 2 && a !== 'د' && a !== 'ك') continue;
      if (b.length < 2) continue;
      const ea = ok(a), eb = ok(b);
      if (!ea || !eb) continue;
      const skor = RANK[ea] + RANK[eb];
      if (!best || skor < best.skor) best = { skor, t: J2R[ea] + ' ' + J2R[eb] };
    }
    return best ? best.t : null;
  }

  const J_SUF = [['ڽ', 'nya'], ['له', 'lah'], ['كه', 'kah'], ['كن', 'kan'], ['ڤون', 'pun'], ['ن', 'an'], ['مو', 'mu'], ['كو', 'ku'], ['ي', 'i']];
  const J_PRE = [['د', 'di'], ['تر', 'ter'], ['بر', 'ber'], ['ك', 'ke'], ['س', 'se'], ['ڤر', 'per'], ['مڠ', 'meng'], ['مم', 'mem'], ['من', 'men'], ['ڤڠ', 'peng'], ['ڤم', 'pem'], ['ڤن', 'pen']];

  function j2rWord(raw) {
    let w = canon(raw);
    let redup = false;
    if (/[٢2]$/.test(w)) { redup = true; w = w.replace(/[٢2]+$/, ''); }
    const done = (t, known) => ({ text: redup ? t + '-' + t : t, known });
    if (!w) return done('', true);
    let r = lookJ(w);
    if (r) return done(r, true);
    // pecah awalan/akhiran
    const tries = [];
    for (const [js, rs] of J_SUF) if (w.endsWith(js) && w.length - js.length >= 2) tries.push(['', '', w.slice(0, -js.length), rs]);
    for (const [jp, rp] of J_PRE) {
      if (!w.startsWith(jp) || w.length - jp.length < 2) continue;
      const rest = w.slice(jp.length);
      tries.push([rp, '', rest, '']);
      for (const [js, rs] of J_SUF) if (rest.endsWith(js) && rest.length - js.length >= 2) tries.push([rp, '', rest.slice(0, -js.length), rs]);
    }
    for (const [p, , root, s] of tries) {
      let rr = lookJ(root);
      if (rr) { if (p) rr = rr.toLowerCase(); return done(p + rr + s, true); }
    }
    const dua = pecahDua(w);
    if (dua) return done(dua, 'fuzzy');
    const fz = fuzzyJ(w);
    if (fz) return done(fz, 'fuzzy');
    return done(ruleJ2R(w), false);
  }

  const AR_DIG = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };
  const AR_PUN = { '،': ',', '؟': '?', '؛': ';', '٫': ',', '۔': '.', '«': '"', '»': '"', '﴾': '(', '﴿': ')' };

  // Hasil: senarai baris; setiap baris senarai token {jawi, rumi, known, pre, post}
  function jawiToRumi(text) {
    const lines = text.replace(/\r/g, '').split('\n');
    let capNext = true;
    return lines.map(line => {
      const toks = line.split(/\s+/).filter(Boolean);
      return toks.map(tok => {
        if ((tok.match(/[\u064B-\u0652]/g) || []).length >= 2) return { jawi: tok, rumi: tok, known: true, word: false, arab: true };
        const m = tok.replace(/\u06D4$/, '.').match(/^([^\u0621-\u06FF]*)([\u0621-\u06FF](?:.*[\u0621-\u06FF])?)([^\u0621-\u06FF]*)$/);
        const conv = s => [...s].map(c => AR_DIG[c] || AR_PUN[c] || c).join('');
        if (m && /^[٠-٩۰-۹]+$/.test(m[2])) { const t = conv(tok); return { jawi: tok, rumi: t, known: true, word: false }; }
        if (!m) { const t = conv(tok); if (/[.?!]$/.test(t)) capNext = true; return { jawi: tok, rumi: t, known: true, word: false }; }
        const pre = conv(m[1]), post = conv(m[3]);
        const r = j2rWord(m[2]);
        let rumi = r.text;
        if (capNext && rumi) { rumi = rumi[0].toUpperCase() + rumi.slice(1); capNext = false; }
        if (/[.?!]$/.test(post)) capNext = true;
        return { jawi: m[2], rumi: pre + rumi + post, known: r.known, word: true };
      });
    });
  }

  // Buang "sampah" OCR: baris tanpa huruf Jawi, token Latin/nombor yang tersesat
  function bersihOCR(text) {
    const AR = /[\u0621-\u063A\u0641-\u064A\u0671-\u06D3]/g;
    return text.replace(/\r/g, '').split('\n').map(line => {
      let toks = line.replace(/[\u200e\u200f\u202a-\u202e]/g, '').split(/\s+/).filter(Boolean)
        .filter(t => (t.match(AR) || []).length > 0)
        .map(t => t.replace(/^[A-Za-z0-9|\\/@#*%^&_=+~`<>\[\]{}()°¥$“”"“—–-]+/, '').replace(/[A-Za-z0-9|\\/@#*%^&_=+~`<>\[\]{}()°¥$“”"—–-]+$/, ''));
      // huruf tunggal di hujung baris biasanya bintik/garisan bingkai
      const tunggal = t => [...t.replace(/[^\u0621-\u06FF]/g, '')].length <= 1 && !/^[دك]$/.test(t);
      while (toks.length && tunggal(toks[0])) toks.shift();
      while (toks.length && tunggal(toks[toks.length - 1])) toks.pop();
      const n = toks.join('').match(AR) || [];
      return n.length >= 4 ? toks.join(' ') : '';
    }).filter(Boolean).join('\n');
  }

  function jawiToRumiText(text) {
    return jawiToRumi(text).map(l => l.map(t => t.rumi).join(' ')).join('\n');
  }

  // ---------- Rumi -> Jawi ----------
  const R_SUF = [['nya', 'ڽ'], ['lah', 'له'], ['kah', 'كه'], ['kan', 'كن'], ['pun', 'ڤون'], ['an', 'ن'], ['mu', 'مو'], ['ku', 'كو'], ['i', 'ي']];
  const R_PRE = [['di', 'د'], ['ter', 'تر'], ['ber', 'بر'], ['ke', 'ك'], ['se', 'س'], ['per', 'ڤر'], ['meng', 'مڠ'], ['mem', 'مم'], ['men', 'من'], ['me', 'م'], ['peng', 'ڤڠ'], ['pem', 'ڤم'], ['pen', 'ڤن'], ['pe', 'ڤ']];
  const R_DI = { ng: 'ڠ', ny: 'ڽ', sy: 'ش', kh: 'خ', gh: 'غ' };
  const R_LET = { b: 'ب', c: 'چ', d: 'د', f: 'ف', g: 'ڬ', h: 'ه', j: 'ج', k: 'ك', l: 'ل', m: 'م', n: 'ن', p: 'ڤ', q: 'ق', r: 'ر', s: 'س', t: 'ت', v: 'ۏ', w: 'و', x: 'كس', y: 'ي', z: 'ز' };
  const RV = new Set(['a', 'e', 'i', 'o', 'u']);

  function ruleR2J(w) {
    // pecah kepada unit huruf
    const u = [];
    for (let i = 0; i < w.length;) {
      const two = w.slice(i, i + 2);
      if (R_DI[two]) { u.push(two); i += 2; } else { u.push(w[i]); i++; }
    }
    let s = '';
    for (let i = 0; i < u.length; i++) {
      const c = u[i];
      const last = i === u.length - 1;
      if (RV.has(c)) {
        if (i === 0) { s += c === 'a' || c === 'e' ? 'ا' : c === 'i' ? 'اي' : 'او'; continue; }
        if (RV.has(u[i - 1])) { s += c === 'a' || c === 'e' ? 'ا' : c === 'i' ? 'ئ' : 'ؤ'; continue; }
        const closedFinal = i === u.length - 2 && !RV.has(u[i + 1]);
        if (c === 'a') { if (!last && !closedFinal) s += 'ا'; }
        else if (c === 'i' || c === 'é') s += 'ي';
        else if (c === 'u' || c === 'o') s += 'و';
        // 'e' pepet: tiada huruf
        continue;
      }
      if (R_DI[c]) { s += R_DI[c]; continue; }
      if (c === 'k' && last) { s += 'ق'; continue; }
      s += R_LET[c] || c;
    }
    return s;
  }

  function r2jWord(raw) {
    const w = raw.toLowerCase();
    const m = w.match(/^([a-z]+)-\1$/);
    if (m) { const b = r2jWord(m[1]); return { text: b.text + '٢', known: b.known }; }
    if (R2J[w]) return { text: R2J[w], known: true };
    const m2 = w.match(/^([a-z]+)-([a-z]+)$/);
    if (m2) { const a = r2jWord(m2[1]), b = r2jWord(m2[2]); return { text: a.text + '-' + b.text, known: a.known && b.known }; }
    const tries = [];
    for (const [rs, js] of R_SUF) if (w.endsWith(rs) && w.length - rs.length >= 2) tries.push(['', w.slice(0, -rs.length), js]);
    for (const [rp, jp] of R_PRE) {
      if (!w.startsWith(rp) || w.length - rp.length < 2) continue;
      const rest = w.slice(rp.length);
      tries.push([jp, rest, '']);
      for (const [rs, js] of R_SUF) if (rest.endsWith(rs) && rest.length - rs.length >= 2) tries.push([jp, rest.slice(0, -rs.length), js]);
    }
    for (const [p, root, s] of tries) if (R2J[root]) return { text: p + R2J[root] + s, known: true };
    return { text: ruleR2J(w), known: false };
  }

  const R_PUN = { ',': '،', '?': '؟', ';': '؛' };
  function rumiToJawi(text) {
    return text.replace(/\r/g, '').split('\n').map(line =>
      line.split(/\s+/).filter(Boolean).map(tok => {
        const m = tok.match(/^([^A-Za-z]*)([A-Za-z][A-Za-z'\-]*[A-Za-z]|[A-Za-z])([^A-Za-z]*)$/);
        const conv = s => [...s].map(c => R_PUN[c] || c).join('');
        if (!m) return { rumi: tok, jawi: conv(tok), known: true, word: false };
        const r = r2jWord(m[2]);
        return { rumi: m[2], jawi: conv(m[1]) + r.text + conv(m[3]), known: r.known, word: true };
      })
    );
  }
  function rumiToJawiText(text) {
    return rumiToJawi(text).map(l => l.map(t => t.jawi).join(' ')).join('\n');
  }

  const api = { load, bersihOCR, canon, looseKey, jawiToRumi, jawiToRumiText, rumiToJawi, rumiToJawiText, j2rWord, r2jWord };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Translit = api;
})(this);
