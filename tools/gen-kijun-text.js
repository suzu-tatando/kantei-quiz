/* 不動産鑑定評価基準（国土交通省 平成26年5月1日一部改正）の公式PDFから
   章・節・Ⅰ・１．の階層つき全文データ kijun-text.js を生成する。

   使い方:
     curl -o /tmp/kijun.pdf https://www.mlit.go.jp/common/001204083.pdf
     pdftotext -layout -enc UTF-8 /tmp/kijun.pdf /tmp/kijun.txt
     node tools/gen-kijun-text.js /tmp/kijun.txt

   pdftotext -layout は行頭の字下げを残すので、段落の先頭（1字下げ）と
   折り返しの続き行を字下げの深さで見分けられる。 */
'use strict';
const fs = require('fs');
const path = require('path');

const SRC = process.argv[2] || '/tmp/kijun.txt';
const OUT = path.join(__dirname, '..', 'kijun-text.js');

const raw = fs.readFileSync(SRC, 'utf8').split('\n');

/* ---------- 目次を読み飛ばし、本文（「総　論」の扉）から始める ---------- */
/* 目次の行は「……… 12」とリーダーが入る。最後のリーダー行より後ろが本文。 */
let start = 0;
raw.forEach((l, i) => { if (/\.{5,}/.test(l)) start = i + 1; });
const lines = raw.slice(start);

/* ---------- 行の種類 ---------- */
const Z2H = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
const indentOf = s => s.replace(/\f/g, ' ').match(/^ */)[0].length;
/* 全角1・半角0.5で数えた行幅。1行は約46桁で折り返される。 */
const colOf = s => [...s.replace(/\f/g, ' ').replace(/\s+$/, '')]
  .reduce((a, c) => a + (/[\x00-\xff]/.test(c) ? 0.5 : 1), 0);
const FULL = 36;        /* これ以上の行は右端まで達している＝次行へ続く */
const trim = s => s.replace(/\f/g, '').trim();

const RE = {
  part:    /^([総各])\s+論$/,
  chapter: /^第([０-９]+)章\s{2,}(\S.*)$/,
  section: /^第([０-９]+)節\s{1,}(\S.*)$/,
  roman:   /^(Ⅰ|Ⅱ|Ⅲ|Ⅳ|Ⅴ|Ⅵ|Ⅶ|Ⅷ|Ⅸ|Ⅹ|Ⅺ|Ⅻ|ⅩⅠ|ⅩⅡ)\s{2,}(\S.*)$/,
  num:     /^([0-9０-９]{1,2})．\s*(\S.*)$/,
  fusoku:  /^附\s+則(（.+）)?$/,
  pageNo:  /^[0-9０-９]{1,3}$/
};

/* ---------- 木を組む ---------- */
const book = [];                       // 章の配列
let part = '総論', chapter = null, fusoku = null;
const stack = [];                      // [{lv, node}] lv: 2=節 3=Ⅰ 4=１．
let run = [];                          // 連続する本文行

function container(){ return stack.length ? stack[stack.length - 1].node : chapter; }

function flushRun(){
  if (!run.length || !container()) { run = []; return; }
  const base = Math.min(...run.map(r => r.ind));
  /* 「１．…」が中身の無い列挙として続いている最中の本文（列挙のあとの
     「なお書き」など）は、その項目ではなく親に属する */
  const bare = x => x && typeof x === 'object' && /^[0-9]+．$/.test(x.n) && !x.c.length;
  let depth = stack.length;
  while (depth > 0) {
    const top = stack[depth - 1].node;
    if (!bare(top)) break;                       /* 中身がある項目なら、そこに入れる */
    const sibs = (depth > 1 ? stack[depth - 2].node : chapter).c;
    if (!bare(sibs[sibs.indexOf(top) - 1])) break;   /* 直前も空の列挙なら、列挙の続きではなく親の本文 */
    depth--;
  }
  const target = depth ? stack[depth - 1].node : chapter;
  /* 段落の切れ目。
     本文  … 書き出しが1字下がり、折り返しはそれより浅い位置。
     列挙  … 「（１）」「①」が浅い位置から始まり、折り返しは深く下がる。
     どちらも、前の行が右端まで達していなければそこで段落は終わり。 */
  const MARK = /^([0-9０-９]{1,2}．|（[0-9０-９]{1,2}）|[①-⑳]|[ア-ヺ][\s　]{2,})/;
  const width = s => [...s].reduce((a, c) => a + (/[\x00-\xff]/.test(c) ? 0.5 : 1), 0);
  const byInd = {};
  run.forEach(r => { byInd[r.ind] = Math.max(byInd[r.ind] || 0, width(r.text)); });
  const WRUN = Math.max(...run.map(r => width(r.text)));

  const paras = [];
  let kind = null, headInd = 0, prevFull = false;
  run.forEach(r => {
    const mark = MARK.test(r.text);
    const last = paras.length ? paras[paras.length - 1] : '';
    let cont;
    if (!paras.length || mark || !prevFull) cont = false;
    else if (kind === 'item') cont = r.ind >= headInd + 2;              /* 列挙のぶら下げ */
    else cont = r.ind < headInd || (r.ind === headInd && !/[。）」』]$/.test(last));
    if (cont) paras[paras.length - 1] += r.text;
    else { paras.push(r.text); kind = mark ? 'item' : 'body'; headInd = r.ind; }
    const w = width(r.text);
    prevFull = w >= (byInd[r.ind] || 0) - 3 && w >= WRUN * 0.6;
    /* 「（３）直接還元法及びＤＣＦ法の適用のあり方」のように、右端まで届いていない
       （１）…の行は見出し。次の行が下がっていても、そこで段落を切る */
    if (/^（[0-9０-９]{1,2}）/.test(r.text) && !/[。]$/.test(r.text) && w <= WRUN - 6)
      prevFull = false;
  });
  const c = target.c;
  paras.forEach((p, i) => {
    const prev = c.length ? c[c.length - 1] : null;
    /* 改ページ等で切れた文は前の段落につなぐ */
    const wrapped = typeof prev === 'string' && !/[。）」』：]$/.test(prev) &&
                    prev.length > 20 && !/^[・①-⑳（(アイウエオ]/.test(prev);
    if (i === 0 && wrapped) c[c.length - 1] = prev + p;
    else c.push(p);
  });
  run = [];
}
let pendingTitle = null;   /* 見出しが右端で折り返しているときの続き待ち */
function push(lv, node, ind){
  flushRun();
  while (stack.length && stack[stack.length - 1].lv >= lv) stack.pop();
  (container() || chapter).c.push(node);
  stack.push({lv, node, ind});
}

function pushHead(lv, node, ind, line){
  push(lv, node, ind);
  if (colOf(line) >= FULL) pendingTitle = node;   /* 行末で切れている見出し */
}

/* 次の空でない行の字下げ */
function nextIndent(i){
  for (let j = i + 1; j < lines.length; j++) if (trim(lines[j])) return indentOf(lines[j]);
  return -1;
}

lines.forEach((line, li) => {
  const t = trim(line);
  if (!t) { flushRun(); return; }
  if (RE.pageNo.test(t)) { flushRun(); return; }

  /* 直前の見出しが行末で切れている場合、続きの短い行は見出しの一部 */
  if (pendingTitle) {
    const cont = colOf(line) < FULL && !/[。）]$/.test(t) &&
                 !RE.section.test(t) && !RE.roman.test(t) && !RE.num.test(t) &&
                 !RE.chapter.test(t) && !RE.part.test(t) && !RE.fusoku.test(t);
    const node = pendingTitle; pendingTitle = null;
    if (cont) { node.t += t; return; }
  }

  let m;
  if ((m = RE.part.exec(t))) { flushRun(); part = m[1] === '総' ? '総論' : '各論'; stack.length = 0; return; }
  if ((m = RE.fusoku.exec(t))) {
    flushRun(); stack.length = 0;
    if (!fusoku) { fusoku = {p:'附則', n:'附則', t:'', c:[]}; book.push(fusoku); }
    chapter = fusoku;
    push(2, {n:'附則', t:(m[1] || '').replace(/[（）]/g, ''), c:[]}, 0);
    return;
  }
  if ((m = RE.chapter.exec(t))) {
    flushRun(); stack.length = 0;
    chapter = {p:part, n:'第' + Z2H(m[1]) + '章', t:m[2].trim(), c:[]};
    book.push(chapter); return;
  }
  if (!chapter) return;
  const ind = indentOf(line);
  if ((m = RE.section.exec(t))) { pushHead(2, {n:'第' + Z2H(m[1]) + '節', t:m[2].trim(), c:[]}, ind, line); return; }
  if ((m = RE.roman.exec(t)))   { pushHead(3, {n:m[1],                   t:m[2].trim(), c:[]}, ind, line); return; }
  if ((m = RE.num.exec(t))) {
    const title = m[2].trim();
    /* 見出しの行は右端まで届かない。行末まで続くものは条文の項番
       （「１．…という。」）だが、右端まで届く長い見出しもあるので、
       次の行が見出し文と同じ桁から始まる＝新しい段落のときは見出しとみなす */
    const col = line.replace(/\f/g, ' ').indexOf(title.slice(0, 6));
    const isHead = !/[。）]$/.test(title) &&
                   (colOf(line) < FULL || nextIndent(li) === col);
    if (isHead) {
      pushHead(4, {n:Z2H(m[1]) + '．', t:title, c:[]}, ind, line); return;
    }
  }

  run.push({ind:ind, text:t});
});
flushRun();

/* ---------- 「１．」の列挙が見出しと本文に分かれた箇所を揃える ----------
   改ページや括弧での折り返しのせいで、同じ列挙の中に見出しになったものと
   本文のまま残ったものが混ざることがある（第9章Ⅶの5．6．、各論第1章Ⅱの
   1．〜4．6．）。番号が1から連番で揃う列挙だけを対象に、多数派へ寄せる。 */
const NUMLINE = /^([0-9０-９]{1,2})[．.]\s*(\S.*)$/;
const titleish = t => !/。$/.test(t);

/* ① 次の番号の項目が前の項目の本文に飲み込まれていたら、親へ戻す */
function unswallow(node){
  node.c.forEach(e => { if (typeof e !== 'string') unswallow(e); });
  const out = [];
  node.c.forEach(e => {
    out.push(e);
    const m = typeof e === 'object' && /^([0-9]+)．$/.exec(e.n || '');
    if (!m) return;
    const k = e.c.findIndex(x => {
      if (typeof x !== 'string') return false;
      const q = NUMLINE.exec(x);
      return q && Number(Z2H(q[1])) === Number(m[1]) + 1;
    });
    if (k < 0) return;
    const moved = e.c.splice(k);
    /* 括弧が閉じていない見出しは次の行へ続いている */
    while (moved.length > 1 && typeof moved[1] === 'string' &&
           moved[0].split('（').length > moved[0].split('）').length) {
      moved[0] += moved.splice(1, 1)[0];
    }
    moved.forEach(x => out.push(x));
    console.log('  ・' + (node.n || '') + (node.t || '') + ' の ' + e.n + ' から '
                + String(moved[0]).slice(0, 18) + '… を取り出した');
  });
  node.c = out;
}

/* ② 見出しと本文が混ざった列挙を、多数派に合わせて揃える */
function alignRun(node){
  node.c.forEach(e => { if (typeof e !== 'string') alignRun(e); });
  const c = node.c, items = [];
  c.forEach((e, i) => {
    if (typeof e !== 'string') {
      const m = /^([0-9]+)．$/.exec(e.n || '');
      if (m) items.push({i:i, num:Number(m[1]), node:e});
    } else {
      const m = NUMLINE.exec(e);
      if (m && titleish(m[2])) items.push({i:i, num:Number(Z2H(m[1])), title:m[2].trim()});
    }
  });
  if (items.length < 2) return;
  if (!items.every((x, k) => x.num === k + 1)) return;   /* 1 からの連番でなければ触らない */
  const heads = items.filter(x => x.node).length;
  if (!heads || heads === items.length) return;          /* 混ざっていなければ何もしない */
  const endOf = k => k + 1 < items.length ? items[k + 1].i : c.length;
  const hasBody = (x, k) => x.node ? x.node.c.length > 0 : endOf(k) - x.i > 1;
  const promote = items.filter(hasBody).length * 2 >= items.length;
  console.log('  ・' + (node.n || '') + (node.t || '') + ' の列挙 1．〜' + items.length
              + '． を' + (promote ? '見出し' : '本文') + 'に揃えた');
  const out = c.slice(0, items[0].i);
  items.forEach((x, k) => {
    const body = c.slice(x.i + 1, endOf(k));
    if (promote) {
      const n = {n:x.num + '．', t:x.node ? x.node.t : x.title,
                 c:x.node ? x.node.c.concat(body) : body};
      out.push(n);
    } else {
      out.push(x.node ? x.node.n + ' ' + x.node.t : x.num + '． ' + x.title);
      (x.node ? x.node.c : []).forEach(b => out.push(b));
      body.forEach(b => out.push(b));
    }
  });
  node.c = out;
}
console.log('列挙の整え直し:');
book.forEach(unswallow);
book.forEach(alignRun);

/* ③ 列挙の途中に親の本文として残ってしまった段落を、直前の項目へ戻す */
function reattach(node){
  node.c.forEach(e => { if (typeof e !== 'string') reattach(e); });
  const num = e => typeof e === 'object' && /^[0-9]+．$/.test(e.n || '');
  const last = node.c.reduce((a, e, i) => num(e) ? i : a, -1);
  if (last < 0) return;
  const out = [];
  let cur = null;
  node.c.forEach((e, i) => {
    if (num(e)) { cur = e; out.push(e); return; }
    if (cur && typeof e === 'string' && i < last) {
      cur.c.push(e);
      console.log('  ・' + (node.n || '') + (node.t || '') + ' の ' + cur.n + ' へ '
                  + e.slice(0, 16) + '… を戻した');
      return;
    }
    out.push(e); cur = null;
  });
  node.c = out;
}
book.forEach(reattach);

/* ---------- 中身の無い見出し（列挙）は親の本文に戻す ---------- */
function collapse(node){
  const num = e => typeof e === 'object' && /^[0-9]+．$/.test(e.n || '');
  /* 同じ親の「１．」のうち一つでも中身があれば、空のものも見出しのまま残す
     （第9章Ⅶの5．6．のように、見出しだけで本文が無い項目があるため）。
     どれにも中身が無ければ、ただの列挙なので親の本文に戻す。 */
  const keep = node.c.some(e => num(e) && e.c.length);
  const out = [];
  node.c.forEach(e => {
    if (typeof e === 'string') { out.push(e); return; }
    collapse(e);
    if (!keep && !e.c.length && num(e)) out.push((e.n ? e.n + ' ' : '') + e.t);
    else out.push(e);
  });
  node.c = out;
}
book.forEach(collapse);

/* ---------- 「（１）…」「①…」のうち、見出しとして働いているものを節にする ----------
   告示には、ただ並べただけの列挙（「（１）その不動産に対してわれわれが認める効用」
   のように、前後の文と続けて一つの文になるもの）と、その下に本文が続く見出し
   （取引事例比較法の「（１）事例の収集及び選択」など）が、どちらも同じ記号で
   書かれている。番号が１から続き、どの項目にも中身が続くものだけを節に起こす。 */
const ZEN  = t => t.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
const CIRC = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
const KINDS = [
  {name:'（１）…', read:t => { const m = /^（([0-9０-９]{1,2})）[\s　]*(.*)$/.exec(t);
     return m && {no:'（' + m[1] + '）', num:+ZEN(m[1]), t:m[2]}; }},
  {name:'①…',    read:t => { const m = /^([①-⑳])[\s　]*(.*)$/.exec(t);
     return m && {no:m[1], num:CIRC.indexOf(m[1]) + 1, t:m[2]}; }}
];
KINDS.forEach(kind => {
  let split = 0;
  (function deepen(node){
    node.c.forEach(e => { if (typeof e !== 'string') deepen(e); });
    const runs = [];
    let run = null;
    node.c.forEach((e, i) => {
      if (typeof e !== 'string') { run = null; return; }   /* 節が挟まるところで切る */
      const m = kind.read(e);
      if (m) {
        if (!run) { run = []; runs.push(run); }
        run.push({at:i, no:m.no, num:m.num, t:m.t,
                  ok:!!m.t && m.t.length <= 30 && !/[。]$/.test(e), body:false});
      } else if (run) run[run.length - 1].body = true;     /* 項目に続く中身 */
    });
    const live = runs.filter(r => r.length > 1 &&
                                  r.every((x, i) => x.ok && x.body && x.num === i + 1));
    if (!live.length) return;
    const open = new Map();
    live.forEach(r => r.forEach(x => open.set(x.at, {n:x.no, t:x.t, c:[]})));
    const out = [];
    let cur = null;
    node.c.forEach((e, i) => {
      if (open.has(i)) { cur = open.get(i); out.push(cur); split++; return; }
      if (cur && typeof e === 'string') { cur.c.push(e); return; }
      cur = null; out.push(e);
    });
    node.c = out;
  })({c:book});
  console.log(kind.name + ' を見出しに起こした数:', split);
});

/* ---------- 半角数字まわりの余分な空白を詰める（「第 3 章」→「第3章」） ---------- */
const tidy = s => s.replace(/(?<=[^\x00-\xff])[ \u3000]+(?=[0-9])|(?<=[0-9])[ \u3000]+(?=[^\x00-\xff])/g, '');
(function norm(list){
  list.forEach((e, i) => {
    if (typeof e === 'string') { list[i] = tidy(e); return; }
    e.t = tidy(e.t); norm(e.c);
  });
})(book);

/* ---------- 検算 ---------- */
let chars = 0, nodes = 0, paras = 0;
(function count(list){
  list.forEach(e => {
    if (typeof e === 'string') { chars += e.length; paras++; }
    else { nodes++; chars += (e.n + e.t).length; count(e.c); }
  });
})(book);
const srcChars = lines.join('').replace(/[\s\f]/g, '').length;
console.log('章:', book.length, '／ 見出し:', nodes, '／ 段落:', paras);
console.log('取り込んだ文字数:', chars, '／ PDF本文の文字数:', srcChars,
            '（' + Math.round(chars / srcChars * 100) + '%）');
book.forEach(c => console.log('  ' + c.p + ' ' + c.n + ' ' + c.t));

fs.writeFileSync(OUT,
  '/* 不動産鑑定評価基準（国土交通省・平成26年5月1日一部改正）全文。\n' +
  '   https://www.mlit.go.jp/common/001204083.pdf から自動生成。手で編集しない。\n' +
  '   生成元: tools/gen-kijun-text.js */\n' +
  'window.KIJUN_TEXT = ' + JSON.stringify(book) + ';\n');
console.log('→ ' + OUT + ' (' + Math.round(fs.statSync(OUT).size / 1024) + ' KB)');
