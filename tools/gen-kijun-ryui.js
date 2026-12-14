/* 「不動産鑑定評価基準運用上の留意事項」（国土交通省 平成26年5月1日一部改正）の
   公式PDFから kijun-ryui.js を生成する。基準本文（gen-kijun-text.js）とは別告示。

   使い方:
     curl -o /tmp/ryui.pdf https://www.mlit.go.jp/common/001204077.pdf
     pdftotext -layout -enc UTF-8 /tmp/ryui.pdf /tmp/ryui.txt
     node tools/gen-kijun-ryui.js /tmp/ryui.txt

   出力は Ⅰ〜Ⅹ の各項が基準のどの章についてのものかを part/ch で持つ。 */
'use strict';
const fs = require('fs');
const path = require('path');

const SRC = process.argv[2] || '/tmp/ryui.txt';
const OUT = path.join(__dirname, '..', 'kijun-ryui.js');
const raw = fs.readFileSync(SRC, 'utf8').split('\n');

/* 目次（リーダー付き）を読み飛ばす */
let start = 0;
raw.forEach((l, i) => { if (/\.{5,}/.test(l)) start = i + 1; });
const lines = raw.slice(start);

const Z2H = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
const indentOf = s => s.replace(/\f/g, ' ').match(/^ */)[0].length;
const trim = s => s.replace(/\f/g, '').trim();
const colOf = s => [...s.replace(/\f/g, ' ').replace(/\s+$/, '')]
  .reduce((a, c) => a + (/[\x00-\xff]/.test(c) ? 0.5 : 1), 0);
const FULL = 36;

const RE = {
  top:    /^([Ⅰ-Ⅻ])\s{2,}「(総論|各論)第([０-９0-9]+)章\s*(\S.*?)」(について|に)?\s*$/,
  sub:    /^([0-9０-９]{1,2})．\s*(\S.*?について)\s*$/,
  fusoku: /^附\s+則(（.+）)?$/,
  pageNo: /^[0-9０-９]{1,3}$/
};

const items = [];          // 留意事項の大項目（Ⅰ…）
const lead  = {n:'', p:'', ch:0, t:'前文', c:[]};   // Ⅰより前の書き出し
let cur = null, node = null, run = [], pendingTitle = null, expectTail = false;

function flushRun(){
  const target = node || cur || lead;
  if (!run.length || !target) { run = []; return; }
  const MARK = /^([0-9０-９]{1,2}．|（[0-9０-９]{1,2}）|[①-⑳]|[ア-ヺ][\s　]{2,})/;
  const width = s => [...s].reduce((a, c) => a + (/[\x00-\xff]/.test(c) ? 0.5 : 1), 0);
  const byInd = {};
  run.forEach(r => { byInd[r.ind] = Math.max(byInd[r.ind] || 0, width(r.text)); });
  const WRUN = Math.max(...run.map(r => width(r.text)));

  /* 「①○○について」のような見出し行、および記号で始まる短い行
     （（２）建物の用途毎に特に留意すべき個別的要因 など）は、
     前後の本文とつなげない */
  const HEAD = t => MARK.test(t) &&
    (/について$/.test(t) ? t.length <= 60 && width(t) <= FULL - 2
                         : !/[。）]$/.test(t) && width(t) <= FULL - 6);
  const paras = [];
  let kind = null, headInd = 0, prevFull = false, prevHead = false;
  run.forEach(r => {
    const mark = MARK.test(r.text);
    const last = paras.length ? paras[paras.length - 1] : '';
    let cont;
    if (!paras.length || mark || !prevFull || prevHead || HEAD(r.text)) cont = false;
    /* 列挙のぶら下げ。ただし「③ 定期借地権…留意すべき事／項は次のとおりである。」
       のように下がらずに折り返す場所があるので、前の行が文の途中で終わって
       いれば、同じ字下げでもつなぐ */
    else if (kind === 'item')
      cont = r.ind >= headInd + 2 || (r.ind >= headInd && !/[。）」』]$/.test(last));
    else cont = r.ind < headInd || (r.ind === headInd && !/[。）」』]$/.test(last));
    if (cont) paras[paras.length - 1] += r.text;
    else { paras.push(r.text); kind = mark ? 'item' : 'body'; headInd = r.ind; }
    const w = width(r.text);
    prevFull = w >= (byInd[r.ind] || 0) - 3 && w >= WRUN * 0.6;
    prevHead = HEAD(r.text);
  });
  const c = target.c;
  paras.forEach((p, i) => {
    const prev = c.length ? c[c.length - 1] : null;
    /* 記号で始まる行でも、紙面の右端まで届いていれば折り返しの途中。
       改ページで切れた「②…行う義／務が発生している…」をつなぐ */
    const wrapped = typeof prev === 'string' && !/[。）」』：]$/.test(prev) &&
                    prev.length > 20 && !HEAD(p) && !HEAD(prev);
    if (i === 0 && wrapped) c[c.length - 1] = prev + p;
    else c.push(p);
  });
  run = [];
}

lines.forEach(line => {
  const t = trim(line);
  if (!t) { flushRun(); return; }
  if (RE.pageNo.test(t)) { flushRun(); return; }

  /* 大項目の「…」について が行末で折り返した場合の残り */
  if (expectTail) { expectTail = false; if (/^(に)?ついて$/.test(t)) return; }

  if (pendingTitle) {
    const cont = colOf(line) < FULL && !/[。）]$/.test(t) &&
                 !RE.top.test(t) && !RE.sub.test(t) && !RE.fusoku.test(t);
    const n = pendingTitle; pendingTitle = null;
    if (cont) { n.t += t; return; }
  }

  let m;
  if ((m = RE.top.exec(t))) {
    flushRun();
    cur = {n:m[1], p:m[2], ch:+Z2H(m[3]), t:m[4].trim(), c:[]};
    items.push(cur); node = null;
    expectTail = m[5] !== 'について';
    return;
  }
  if ((m = RE.fusoku.exec(t))) {
    flushRun();
    cur = {n:'附則', p:'附則', ch:0, t:(m[1] || '').replace(/[（）]/g, ''), c:[]};
    items.push(cur); node = null;
    return;
  }
  const ind = indentOf(line);
  if (!cur) { run.push({ind:ind, text:t}); return; }
  if ((m = RE.sub.exec(t)) && ind <= 4) {
    flushRun();
    node = {n:Z2H(m[1]) + '．', t:m[2].trim(), c:[]};
    cur.c.push(node);
    if (colOf(line) >= FULL) pendingTitle = node;
    return;
  }
  run.push({ind:ind, text:t});
});
flushRun();

/* 半角数字まわりの余分な空白を詰める */
const tidy = s => s.replace(/(?<=[^\x00-\xff])[ 　]+(?=[0-9])|(?<=[0-9])[ 　]+(?=[^\x00-\xff])/g, '');
(function norm(list){
  list.forEach((e, i) => {
    if (typeof e === 'string') { list[i] = tidy(e); return; }
    e.t = tidy(e.t); norm(e.c);
  });
})(items);
lead.c = lead.c.map(tidy);

let paras = 0, nodes = 0, chars = 0;
(function count(list){
  list.forEach(e => {
    if (typeof e === 'string') { paras++; chars += e.length; }
    else { nodes++; chars += (e.n + e.t).length; count(e.c); }
  });
})(items);
console.log('大項目:', items.length, '／ 小項目:', nodes - items.length, '／ 段落:', paras);
console.log('取り込んだ文字数:', chars, '／ PDF本文:',
            lines.join('').replace(/[\s\f]/g, '').length);
items.forEach(i => console.log('  ' + i.n + ' ' + (i.ch ? i.p + '第' + i.ch + '章 ' : '') + i.t +
  '  [' + i.c.filter(x => typeof x !== 'string').length + '項/' +
  i.c.filter(x => typeof x === 'string').length + '段]'));

fs.writeFileSync(OUT,
  '/* 不動産鑑定評価基準運用上の留意事項（国土交通省・平成26年5月1日一部改正）全文。\n' +
  '   https://www.mlit.go.jp/common/001204077.pdf から自動生成。手で編集しない。\n' +
  '   生成元: tools/gen-kijun-ryui.js */\n' +
  'window.KIJUN_RYUI_LEAD = ' + JSON.stringify(lead.c) + ';\n' +
  'window.KIJUN_RYUI = ' + JSON.stringify(items) + ';\n');
console.log('→ ' + OUT + ' (' + Math.round(fs.statSync(OUT).size / 1024) + ' KB)');
