/* 留意事項を基準のどの見出しの下に出すかの対応表 kijun-ryuimap.js を作る。

   基準と運用上の留意事項は別々の告示で、留意事項のどの項目が基準の
   どこに係るかは見出しの文言だけでは決まらない。そこで、基準の条文に
   留意事項を枠囲みで本来の位置へ組み込んである資料（教材）の行を、
   告示の基準の本文・留意事項の本文の双方に突き合わせ、どの枠がどの
   条文のあとに置かれているかを機械的に読み取る。

   出来上がる表には番号と枝番号しか入らない（教材の文章は持ち込まない）。

   使い方: node tools/gen-kijun-ryuimap.js <教材のテキスト>           */
'use strict';
const fs = require('fs');
const path = require('path');
const SRC = process.argv[2];
if (!SRC) { console.error('教材のテキストファイルを引数で渡してください'); process.exit(1); }
const OUT = path.join(__dirname, '..', 'kijun-ryuimap.js');
const load = p => { const w = {}; new Function('window', fs.readFileSync(p, 'utf8'))(w); return w; };
const T  = load(path.join(__dirname, '..', 'kijun-text.js')).KIJUN_TEXT;
const RY = load(path.join(__dirname, '..', 'kijun-ryui.js')).KIJUN_RYUI;

/* 半角・全角の揺れと空白を均す */
/* 教材は見出しを「Ⅳ．区分所有建物…」と書き、告示は「Ⅳ 区分所有建物…」と
   書くので、読点の「．」は落として比べる */
const N = s => s.replace(/[\s　]/g, '')
                .replace(/[!-~]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xFEE0))
                .replace(/．/g, '');
const subs  = n => (n.c || []).filter(x => typeof x !== 'string');
const paras = n => (n.c || []).filter(x => typeof x === 'string');

/* ---------- 基準: 段落ごとに、その段落を持つ見出しの枝番号 ---------- */
const K = [];
T.forEach((ch, ci) => (function w(n, p){
  if (p.length) K.push({s:N((n.n || '') + (n.t || '')), ci:ci, path:p.slice()});
  paras(n).forEach(t => K.push({s:N(t), ci:ci, path:p.slice()}));
  subs(n).forEach((k, i) => w(k, p.concat(i)));
})(ch, []));

/* ---------- 留意事項: 段落ごとに、その段落の番号（Ⅴ1．（３）② など） ---------- */
const MK     = /^(（[0-9０-９]{1,2}）|[①-⑳][\s　]|（[ア-ン]）|[ア-ン][\s　])/;
const LVL    = t => /^（[0-9０-９]{1,2}）/.test(t) ? 2 : /^[①-⑳]/.test(t) ? 3
                  : /^[ア-ン][\s　]/.test(t) ? 4 : /^（[ア-ン]）/.test(t) ? 5 : 0;
const MARKER = t => (t.match(/^(（[0-9０-９]{1,2}）|[①-⑳]|（[ア-ン]）|[ア-ン])/) || [''])[0];
const TITLE  = t => t.replace(/^(（[0-9０-９]{1,2}）|[①-⑳]|（[ア-ン]）|[ア-ン])[\s　]*/, '').trim();
const R = [];
function walk(ps, base){
  const stack = [{lv:1, ref:base}];
  ps.forEach(t => {
    const lv = LVL(t), head = lv && MK.test(t) && TITLE(t).length <= 45 && !/[。）]$/.test(t);
    if (head) { while (stack.length > 1 && stack[stack.length - 1].lv >= lv) stack.pop();
      stack.push({lv:lv, ref:stack[stack.length - 1].ref + MARKER(t)}); }
    R.push({s:N(t), ref:stack[stack.length - 1].ref});
  });
}
RY.forEach(it => { walk(paras(it), it.n); subs(it).forEach(s => walk(paras(s), it.n + s.n)); });

/* ---------- 連結した文字列と、位置から段落を引く表 ---------- */
const corpus = arr => { let s = ''; const pos = [];
  arr.forEach(e => { pos.push({at:s.length, e:e}); s += e.s + '\u0001'; });
  return {s:s, pos:pos}; };
R.forEach((e, i) => { e.i = i; });
const first = {};
R.forEach(e => { if (first[e.ref] === undefined) first[e.ref] = e.i; });
const KC = corpus(K), RC = corpus(R);
const at = (c, i) => { let lo = 0, hi = c.pos.length - 1, r = c.pos[0];
  while (lo <= hi) { const m = (lo + hi) >> 1;
    if (c.pos[m].at <= i) { r = c.pos[m]; lo = m + 1; } else hi = m - 1; }
  return r.e; };
const all = (s, t) => { const o = []; let i = s.indexOf(t);
  while (i >= 0) { o.push(i); i = s.indexOf(t, i + 1); } return o; };

/* ---------- 教材を頭から読み、枠の位置を拾う ---------- */
const WIN = 3000;
const lines = fs.readFileSync(SRC, 'utf8').split('\n');
const blocks = [];
let kp = 0, host = null, box = null;
lines.forEach((raw, ln) => {
  const t = N(raw);
  if (!t || /^会員番/.test(t) || /^[０-９]+$/.test(t)) return;
  if (/^（留意事項/.test(t)) { box = {line:ln + 1, host:host, hits:[], refs:new Map()};
    blocks.push(box); return; }
  if (box) { const h = all(RC.s, t); if (h.length) { box.hits.push(h); return; } }
  /* よくある言い回しの短い行は、どこの条文か決まらないので位置合わせに使わない */
  const h = all(KC.s, t);
  if (h.length > 3 || t.length < 8) return;
  /* 同じ言い回しが別の条文にも出てくることがある。いま読んでいる条文の
     中に候補があれば、少し前に戻ってでもそちらを採る */
  const near = h.filter(x => x >= kp - 2000 && x - kp < WIN);
  const key = e => e ? e.ci + ':' + e.path.join('.') : '';
  const same = near.find(x => key(at(KC, x)) === key(host));
  const i = same !== undefined ? same : near.find(x => x >= kp);
  if (i !== undefined) { kp = Math.max(kp, i + t.length); host = at(KC, i); box = null; }
});

/* 枠の中の行は、留意事項の原文でひとかたまりに、順に並んでいるはず。
   先頭の行の候補それぞれを起点に、後ろの行がどれだけ順につながるかを数える */
blocks.forEach(b => {
  const hs = b.hits.filter(h => h.length);
  if (!hs.length) return;
  const run = seed => { let pos = seed, n = 0; const got = [];
    hs.forEach(c => { const x = c.find(v => v >= pos && v <= pos + 800);
      if (x === undefined) return; pos = x; n++; got.push(x); });
    return {n:n, got:got}; };
  let best = null;
  hs.forEach(c => { if (c.length > 5) return;
    c.forEach(seed => { const r = run(seed); if (!best || r.n > best.n) best = r; }); });
  if (!best) best = run(hs[0][0]);
  best.got.forEach(x => { const e = at(RC, x);
    /* その番号の最初の段落を含む枠を、その番号の本来の置き場所とみなす */
    const w = (e.i === first[e.ref] ? 1000 : 0) + 1;
    b.refs.set(e.ref, (b.refs.get(e.ref) || 0) + w); });
});

/* ---------- 同じ番号が複数の枠に出たら、行数の多いほうを採る ---------- */
const AT = {}, score = {};
blocks.forEach(b => {
  if (!b.host) { console.log('⚠ 行' + b.line + ' の枠は、前の条文が分からない'); return; }
  if (!b.refs.size) { console.log('⚠ 行' + b.line + ' の枠は、留意事項の原文に当たらない'); return; }
  b.refs.forEach((n, ref) => {
    /* 同じ番号が複数の枠に顔を出したら、当たった行の多いほうを採る。
       同じなら後ろの枠（番号の順に並んでいるので、後ろが本来の置き場所） */
    if (score[ref] === undefined || n >= score[ref]) { score[ref] = n; AT[ref] = [b.host.ci, b.host.path]; }
  });
});

/* ---------- 教材が枠を置いていない項目の補い ----------
   教材に枠が無くても、留意事項の本文が係り先の条文を名指ししているものは、
   そこに置く。見出しの道筋で書き、見つからなければ中止する。 */
const EXTRA = {
  /* 「総論第９章第２節ⅨからⅪまでに定める事項を鑑定評価報告書に記載する
     場合においては…」とあるので、記載事項のⅨ */
  'Ⅶ1．': '総論第9章 ＞ 第2節記載事項 ＞ Ⅸ関与不動産鑑定士及び関与不動産鑑定業者に係る利害関係等'
};

/* ---------- 検算 ---------- */
const name = (ci, p) => { let n = T[ci], s = (T[ci].p || '') + (T[ci].n || '');
  p.forEach(i => { n = subs(n)[i]; s += ' ＞ ' + (n.n || '') + (n.t || ''); }); return s; };
Object.keys(EXTRA).forEach(ref => {
  let hit = null;
  T.forEach((ch, ci) => (function w(n, p){
    if (name(ci, p) === EXTRA[ref]) hit = [ci, p.slice()];
    subs(n).forEach((k, i) => w(k, p.concat(i)));
  })(ch, []));
  if (!hit) { console.error('補いの見出しが見つからない: ' + EXTRA[ref]); process.exit(1); }
  if (!AT[ref]) AT[ref] = hit;
});
const refs = Object.keys(AT);
const dead = blocks.filter(b => !b.host || !b.refs.size).length;
console.log('枠: ' + blocks.length + ' ／ 読み取れなかった枠: ' + dead);
console.log('対応表: ' + refs.length + ' 件');
refs.forEach(r => console.log('  ' + r + '  →  ' + name(AT[r][0], AT[r][1])));
if (dead) { console.error('読み取れない枠があるので中止する'); process.exit(1); }

fs.writeFileSync(OUT,
  '/* 留意事項を基準のどの見出しの下に出すかの対応表。\n' +
  '   「留意事項の番号」→「基準の章番号と見出しの枝番号」。\n' +
  '   生成元: tools/gen-kijun-ryuimap.js（手で編集しない） */\n' +
  'window.KIJUN_RYUI_AT = ' + JSON.stringify(AT) + ';\n');
console.log('→ ' + OUT + ' (' + Math.round(fs.statSync(OUT).size / 1024) + ' KB)');
