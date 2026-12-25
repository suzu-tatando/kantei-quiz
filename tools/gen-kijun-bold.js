#!/usr/bin/env node
/* 教材（鑑定理論の教科書）で太字に組まれている箇所を、画面でも太字にするための
   対応表 kijun-bold.js を作る。

     node tools/gen-kijun-bold.js <太文字一覧のテキスト>

   入力は、教科書の左ページ（基準・留意事項の側）の太字をページ順に書き出した
   覚え書き（Notion の「基準本文の太文字一覧（教科書左ページ）」を書き出したもの）。
   「- 強調太字: ○○」「- 本文中の強調太字:」の下の箇条書きを拾い、
   「判別不明」「備考」の行は書いた人自身が推測と断っているので使わない。

   どの段落のどこを太字にするかは、kijun.html をそのまま開いて画面に出る順で
   読み取る。留意事項を基準のどこに置くかは kijun.html 側が決めているので、
   並び順はその結果に従うのが確かだという考え。
   出力の kijun-bold.js は手で編集しない。 */

const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const src = process.argv[2];
if (!src) { console.error('使い方: node tools/gen-kijun-bold.js <太文字一覧のテキスト>'); process.exit(1); }

/* ---------- 覚え書きを項目に分ける ---------- */
const BOLD = /^(見出し太字|本文中の強調太字|強調太字|太文字)/;
const ITEM = /^(\s*)(?:-|\d+\.)\s+(.*)$/;
function readNote(file){
  const out = [], hints = {};
  let page = null, mode = null, sec = 0;
  fs.readFileSync(file, 'utf8').split('\n').forEach(raw => {
    const h = /^##\s+(.*)$/.exec(raw);
    if (h) { page = h[1].trim(); sec++; mode = null; hints[sec] = []; return; }
    /* ページ番号の分からない節は、節のどこかに書かれているかぎ括弧の文言を
       手掛かりにして、基準のどの辺りの話かを決める */
    if (sec) [...raw.matchAll(/「([^「」]{6,})」/g)].forEach(m => hints[sec].push(m[1]));
    const b = ITEM.exec(raw);
    if (!b) { if (!/^\s/.test(raw)) mode = null; return; }
    const t = b[2].trim();
    if (b[1].length === 0) {
      mode = null;
      const m = /^([^:：]{1,60})[:：]\s*(.*)$/.exec(t);
      if (!m || !BOLD.test(m[1].trim())) return;
      const kind = /見出し/.test(m[1]) ? 'head' : 'body';
      if (m[2] && !/^なし/.test(m[2])) out.push({page, sec, kind, text:m[2].trim()});
      else if (!m[2]) mode = kind;
      return;
    }
    if (mode && !/^なし/.test(t)) out.push({page, sec, kind:mode, text:t});
  });
  out.hints = hints;
  return out;
}

/* ---------- 項目の書きぶりから、太字にする文言を取り出す ---------- */
/* 「Ｘ」から「Ｙ」まで → ＸからＹまでの範囲。「Ｘ…Ｙ」も同じ。
   「Ｘ」 → その文言。かぎ括弧の無い説明だけのものは文言が決まらない */
/* かぎ括弧の入れ子に気をつけて、いちばん外側の「…」を取り出す */
function quotes(t){
  const out = []; let d = 0, st = -1;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '「') { if (d++ === 0) st = i + 1; }
    else if (t[i] === '」' && d) { if (--d === 0) out.push({s:st, e:i, t:t.slice(st, i)}); }
  }
  return out;
}
function specOf(text){
  let t = text.trim();
  if (/太文字なし|太字なし|太字でない/.test(t) && !/「/.test(t)) return [];
  /* 末尾の「（…全体）」などは説明なので落とす。かぎ括弧の外側にあるものだけ */
  const q0 = quotes(t);
  const tailParen = /（[^（）]*(全体|のみ|まで|範囲|判別|太字)[^（）]*）\s*$/.exec(t);
  if (q0.length && tailParen && !q0.some(q => tailParen.index < q.e))
    t = t.slice(0, tailParen.index).trim();

  const q = quotes(t);
  /* 「Ｘ」から「Ｙ」まで、冒頭「Ｘ」…末尾「Ｙ」、「Ｘ…」〜「…Ｙ」 */
  const between = (a, b) => t.slice(q[a].e + 1, q[b].s - 1);
  const cut = x => x.replace(/^[…‥\s]+|[…‥\s]+$/g, '').trim();
  const pick = x => { const p = x.split(/…|‥|\.\.\./).map(cut).filter(Boolean);
                      return p.length > 1 ? {from:p[0], to:p[p.length - 1]} : {from:p[0] || '', to:null}; };
  for (let i = 0; i + 1 < q.length; i++) {
    const mid = between(i, i + 1);
    if (/^から.{0,4}まで/.test(mid) || /^\s*[〜～]\s*$/.test(mid)) {
      const a = pick(q[i].t), b = pick(q[i + 1].t);
      return [{from:a.from, to:b.to || b.from}];
    }
  }
  const m = /冒頭「([^「」]+)」[^「」]*末尾「([^「」]+)」/.exec(t);
  if (m) return [{from:m[1], to:m[2]}];

  const src = q.length ? q.map(x => x.t)
            : (/全体|段落|枠内|説明文|の文|導入文|冒頭|末尾|図中/.test(t) ? [] : [t]);
  return src.map(pick).filter(x => x.from);
}

/* ---------- 照合用の正規化 ---------- */
/* 教材と告示で字体や約物の違うものは、どちらかに寄せてから比べる */
const SAME = {'鑽':'鑚', '働':'動', '壌':'壤', '『':'「', '』':'」'};
function norm(s){
  const out = [], map = [];
  for (let i = 0; i < s.length; i++) {
    let c = s[i];
    if (/[\s\u3000]/.test(c)) continue;
    if (c === '．' || c === '.') continue;      /* 「ア．」と「ア　」をそろえる */
    if (c === '，') c = '、';                   /* 教材の読点は全角コンマ */
    const u = c.charCodeAt(0);
    if (u >= 0xFF01 && u <= 0xFF5E) c = String.fromCharCode(u - 0xFEE0);
    if (SAME[c]) c = SAME[c];
    out.push(c); map.push(i);
  }
  return {s: out.join(''), map};
}
const NS = t => norm(t).s;

/* ---------- 画面に出る順で、見出しと段落を読み取る ---------- */
async function readScreen(){
  const {chromium} = require('playwright');
  const b = await chromium.launch({args:['--no-sandbox', '--allow-file-access-from-files']});
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  const url = 'file://' + path.join(ROOT, 'kijun.html');
  await p.goto(url);
  const n = await p.$$eval('#chapterList .chrow', a => a.length);
  const all = [];
  for (let i = 0; i < n; i++) {
    await p.goto(url + '#c' + i);
    await p.waitForTimeout(100);
    const rows = await p.evaluate(() => {
      const out = [];
      document.querySelectorAll('#tree .hd2 .t, #tree .text p').forEach(el => {
        const no = el.tagName === 'P' ? ''
                 : (el.parentElement.querySelector('.no') || {textContent:''}).textContent;
        out.push({t: el.textContent, head: el.tagName !== 'P', no: no.trim()});
      });
      return out;
    });
    rows.forEach(r => all.push(r));
  }
  await b.close();
  if (errs.length) { console.error('画面でエラー:', errs.join(' / ')); process.exit(1); }
  return all;
}

(async () => {
  const note  = readNote(src);
  const specs = [];
  note.forEach(e => {
    if (e.page === null || e.kind !== 'body') return;
    const s = specOf(e.text);
    if (!s.length) { specs.push({...e, spec:null}); return; }
    s.forEach(x => specs.push({...e, spec:x}));
  });
  const HINT = note.hints;

  const screen = await readScreen();
  /* 段落をつないだ一本の文字列。告示の列挙には段落の途中で行が分かれている
     箇所があるので、つなぎ目は入れずにつなぐ */
  let S = '';
  const own = [];
  screen.forEach((r, pi) => {
    const n = norm(r.t);
    for (let k = 0; k < n.s.length; k++) own.push({pi, off:n.map[k]});
    S += n.s;
  });

  /* ---------- 文言の居場所をさがす ---------- */
  const A = 12;            /* 手掛かりにする字数 */
  const places = (sub, pos) => {
    const a = [], b = [];
    for (let i = S.indexOf(sub); i >= 0; i = S.indexOf(sub, i + 1)) (i >= pos ? a : b).push(i);
    return a.concat(b);    /* いま読んでいる所から後ろを先に、無ければ前に戻る */
  };
  /* 文言のあちこち A 字分を手掛かりに、居場所の候補を集める。
     教材が途中を端折っている場合に備え、頭の方だけでなく後ろの方も手掛かりにする */
  function heads(P, pos){
    if (P.length <= A) return places(P, pos).map(i => ({i, s:0}));
    const out = [];
    for (let s = 0; s + A <= P.length && out.length < 12; s += Math.max(1, Math.floor(A / 2)))
      places(P.slice(s, s + A), pos).slice(0, 4).forEach(i => out.push({i, s}));
    if (!out.length)
      for (let s = 0; s + A <= P.length; s++) {
        const c = places(P.slice(s, s + A), pos);
        if (c.length) { c.slice(0, 4).forEach(i => out.push({i, s})); break; }
      }
    return out;
  }
  /* 二つの文字列を頭からなぞって、どこまで合っているかを見る。
     教材と告示では言い回しの違う所があるので、少しの食い違いは飛び越える */
  function walk(a, b){
    let i = 0, k = 0, len = 0, matched = 0;
    while (k < b.length && i < a.length) {
      if (a[i] === b[k]) { i++; k++; len = i; matched++; continue; }
      let f = null;
      for (let d = 1; d <= 24 && !f; d++)
        for (let di = 0; di <= d && !f; di++) {
          const dk = d - di, w = b.substr(k + dk, 5);
          if (w.length === 5 && a.substr(i + di, 5) === w) f = {di, dk};
        }
      if (!f) break;
      i += f.di; k += f.dk;
    }
    return {len, matched};
  }
  const rev = x => x.split('').reverse().join('');
  /* 手掛かりの位置を起点に、前へも後ろへもなぞって文言の居場所を決める */
  function spread(P, c){
    const lim = P.length * 2 + 40;
    const f = walk(S.slice(c.i, Math.min(S.length, c.i + lim)), P.slice(c.s));
    const b = c.s ? walk(rev(S.slice(Math.max(0, c.i - lim), c.i)), rev(P.slice(0, c.s)))
                  : {len:0, matched:0};
    return {a: c.i - b.len, b: c.i + f.len,
            cover: (f.matched + b.matched) / P.length};
  }
  /* 末尾から A 字ずつ縮めて、頭から程々の範囲に収まる所をその文言の尻とする */
  function tail(Q, from, span){
    if (Q.length <= A) {
      const i = S.indexOf(Q, from);
      return i >= 0 && i + Q.length <= from + span ? i + Q.length : null;
    }
    for (let e = Q.length; e - A >= 0; e--) {
      const i = S.indexOf(Q.slice(e - A, e), from);
      if (i >= 0 && i + A <= from + span) return i + A;
    }
    return null;
  }

  /* ---------- 「①の説明文全体」のように番号で場所だけを指す書き方 ---------- */
  /* その番号の行を見つけ、次の番号の行の手前までを太字にする */
  const NE = screen.map(r => NS(r.t));
  const head0 = [];
  { let i = 0; screen.forEach((r, k) => { head0[k] = i; i += NE[k].length; }); }
  const MARK = /^([0-9]{1,2}[．.]|（[0-9]{1,2}）|\([0-9]{1,2}\)|（[ア-ン]）|\([ア-ン]\)|[①-⑳]|[ア-ヺ][\s　]|[ａ-ｚ][\s　])/;
  const DESC = /^[・]?([（(]?(?:[ア-ン]|[①-⑳]|[0-9]{1,2})[）)]?)[．.、]?\s*([^（）「」]{0,24}?)\s*(?:の|に関する|に係る)(説明文|留意文|文|段落)全体/;
  const NK = screen.map(r => NS((r.no || '') + r.t));   /* 見出しは番号を付けて照合する */
  function descSpan(text, pos){
    const m = DESC.exec(text.trim());
    if (!m) return null;
    const key = NS(m[1] + m[2]);
    const bare = key.length <= 2;      /* 「①の説明文全体」のように番号だけのもの */
    let i0 = -1;
    for (let k = 0; k < screen.length; k++) {
      const t = NK[k].startsWith(key) ? NK[k] : (NE[k].startsWith(key) ? NE[k] : null);
      if (!t) continue;
      if (bare && t.length <= key + 2) continue;   /* 番号だけの行は本文でない */
      if (head0[k] >= pos) { i0 = k; break; }
      if (i0 < 0) i0 = k;                       /* 後ろに無ければ前に戻る */
    }
    if (i0 < 0) return null;
    let a = Math.max(NE[i0].length, NK[i0].length) <= key.length + 2 ? i0 + 1 : i0;
    if (a >= screen.length) return null;
    let b = a;
    for (let k = a + 1; k < screen.length; k++) {
      if (screen[k].head || MARK.test(screen[k].t.trim())) break;
      b = k;
    }
    return {a: head0[a], b: head0[b] + NE[b].length};
  }

  let pos = 0, sec = null;
  const hit = [], miss = [];
  specs.forEach(sp => {
    /* 節が変わったとき、ページ番号の分からない節は手掛かりの文言で位置を決め直す */
    if (sp.sec !== sec) {
      sec = sp.sec;
      if (!/^p\.\d+$/.test(sp.page)) {
        pos = 0;
        for (const h of (HINT[sec] || [])) {
          const i = S.indexOf(NS(h.replace(/^[0-9'\-]+\s*/, '')));
          if (i >= 0) { pos = i; break; }
        }
      }
    }
    if (!sp.spec) {
      const d = descSpan(sp.text, pos);
      if (d) { hit.push({sp, a:d.a, b:d.b, cover:1, desc:true}); pos = d.b; return; }
      miss.push(sp); return;
    }
    let P = NS(sp.spec.from);
    const Q = sp.spec.to ? NS(sp.spec.to) : null;
    let cand = heads(P, pos);
    /* 見つからないときは、教材が読みやすさのために足したもの
       （末尾の注記や、条文には無い丸数字）を外してもう一度さがす */
    if (!cand.length) {
      const vs = [NS(sp.spec.from.replace(/（[^（）]{1,12}）\s*$/, '')),
                  P.replace(/[①-⑳]/g, ''),
                  NS(sp.spec.from.replace(/（[^（）]{1,12}）\s*$/, '')).replace(/[①-⑳]/g, '')];
      for (const g of vs) {
        if (!g || g === P) continue;
        const c = heads(g, pos);
        if (c.length) { P = g; cand = c; break; }
      }
    }
    /* 候補のうち、文言がいちばんよく合っている所を採る。
       同じくらい合っているなら、短く収まる方と、見出しから始まらない方を選ぶ */
    let got = null;
    for (const c of cand) {
      const al = spread(P, c);
      let b = al.b;
      if (Q) {
        b = tail(Q, al.b > al.a ? al.b - 1 : al.a, (P.length + Q.length) * 6 + 4000);
        if (b === null) continue;
      }
      if (b <= al.a) continue;
      const here = {a:al.a, b, cover:al.cover,
                    head: screen[own[al.a].pi].head ? 1 : 0};
      if (!got) { got = here; continue; }
      const d = Math.round(here.cover * 50) - Math.round(got.cover * 50);
      if (d > 0 ||
          (d === 0 && here.head < got.head) ||
          (d === 0 && here.head === got.head && here.b - here.a < got.b - got.a)) got = here;
    }
    if (!got) { miss.push(sp); return; }
    hit.push({sp, a:got.a, b:got.b, cover:got.cover});
    pos = got.b;
  });

  /* ---------- 見出し・段落ごとの範囲にばらす ---------- */
  const ranges = new Map();      /* 画面の要素ごと（通し番号）→ [[始め, 終わり], …] */
  hit.forEach(h => {
    for (let i = h.a; i < h.b; ) {
      const pi = own[i].pi;
      let j = i;
      while (j < h.b && own[j].pi === pi) j++;
      const s = own[i].off, e = own[j - 1].off + 1;
      if (!ranges.has(pi)) ranges.set(pi, []);
      ranges.get(pi).push([s, e]);
      i = j;
    }
  });

  /* 同じ文言の要素は画面のどこでも同じように太字にしたいので、
     文言そのものを見出しにした表にまとめる */
  const byText = new Map();
  ranges.forEach((rs, pi) => {
    const key = screen[pi].t;
    const cur = byText.get(key) || [];
    byText.set(key, cur.concat(rs));
  });
  const table = {};
  byText.forEach((rs, key) => {
    rs.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const out = [];
    rs.forEach(r => {
      const last = out[out.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
      else out.push([r[0], r[1]]);
    });
    table[key] = out;
  });

  const body = '/* 教材で太字に組まれている箇所の表。「段落（または見出し）の文言」→\n' +
               '   「その中で太字にする範囲」の並び。文字数は先頭からの位置。\n' +
               '   生成元: tools/gen-kijun-bold.js（手で編集しない） */\n' +
               'window.KIJUN_BOLD = ' + JSON.stringify(table) + ';\n';
  fs.writeFileSync(path.join(ROOT, 'kijun-bold.js'), body);

  console.log('太字の指定:', specs.filter(s => s.spec).length,
              '＋番号で示したもの:', hit.filter(h => h.desc).length,
              '／場所が決まったもの:', hit.length,
              '／決まらないもの:', miss.filter(m => m.spec).length,
              '／文言の取れない書きぶり:', miss.filter(m => !m.spec).length);
  console.log('表に載った要素:', Object.keys(table).length,
              '／太字の範囲:', Object.values(table).reduce((a, r) => a + r.length, 0));
  miss.filter(m => m.spec).forEach(m => console.log('  決まらない: ' + m.page + ' | ' + m.text.slice(0, 70)));
  if (process.env.KIJUN_BOLD_VAGUE)
    miss.filter(m => !m.spec && !/太文字なし|太字なし|太字でない/.test(m.text))
        .forEach(m => console.log('  文言が書かれていない: ' + m.page + ' | ' + m.text.slice(0, 80)));
  if (process.env.KIJUN_BOLD_REPORT) {
    const rep = hit.map(h => ({page:h.sp.page, text:h.sp.text, got:S.slice(h.a, h.b),
                               cover:h.cover,
                               want:h.sp.spec ? NS(h.sp.spec.from) + (h.sp.spec.to ? '…' + NS(h.sp.spec.to) : '')
                                              : '（番号で示されたもの）'}));
    fs.writeFileSync(process.env.KIJUN_BOLD_REPORT, JSON.stringify(rep, null, 1));
  }
})();
