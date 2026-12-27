/* teigi-data.js に項目を追加し，全項目に区分・重要度・読点の統一を施す。
   使い方: node tools/gen-teigi-add.js のあとに node tools/gen-teigi-kijun.js
   本文は kijun-text.js（基準）・kijun-ryui.js（留意事項）から切り出す。書き写しや要約はしない。
   何度実行しても同じ結果になる（追加分は作り直す）。
   t: def＝定義 / wt＝重みづけ / list＝列挙事項   l: 列挙の項目（順序どおり）
   w: 重みづけの [価格, 役割]   pr: 対比カードの2語   nt: 原文外の注記   m: 四択で用語を伏せる   nq: 四択に出さない */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'teigi-data.js');
global.window = {};
['teigi-data.js', 'kijun-text.js', 'kijun-ryui.js', 'ronbun-data.js'].forEach(f => require(path.join(ROOT, f)));
const lines = a => { const o = []; (function g(x) { x.forEach(y => typeof y === 'string' ? o.push(y) : (o.push('#' + (y.t || '')), g(y.c || []))); })(a); return o; };
const KL = lines(window.KIJUN_TEXT), RL = lines(window.KIJUN_RYUI);
const clean = s => s.replace(/^([①-⑳]|[ア-ン]|[0-9]．|（[ァ-ンア-ン]）)[\s　]+/, '$1　').replace(/\s*\n\s*/g, '').trim();
/* 書き出し s で始まる（またはそれを含む）行から，n 行分をつなげずに返す。同じ文が複数あるときは near の後ろを探す */
function at(L, s, near) {
  let from = 0;
  if (near) { from = L.findIndex(x => x.indexOf(near) >= 0); if (from < 0) throw new Error('near: ' + near); }
  const i = L.findIndex((x, j) => j >= from && x.indexOf(s) >= 0);
  if (i < 0) throw new Error('原文なし: ' + s);
  return i;
}
/* 行の中から a で始まり b で終わる部分を切り出す */
function cut(L, a, b, near) {
  const x = L[at(L, a, near)], i = x.indexOf(a), j = b ? x.indexOf(b, i) : x.length - 1;
  if (j < 0) throw new Error('終わりなし: ' + b);
  return clean(b ? x.slice(i, j + b.length) : x.slice(i));
}
const strip = s => s.replace(/^([①-⑳]|[ア-ン]|[0-9]．|（[ァ-ンア-ン]）|（[０-９]）)[\s　]*/, '').replace(/。$/, '');
/* a を含む行から n 項目。途中で改行された項目は次の番号までつなぐ */
function items(L, a, n, near) {
  const o = [], re = /^([①-⑳]|[ア-ン][\s　]|[0-9]．|（[ァ-ンア-ン０-９]）)/;
  for (let i = at(L, a, near); o.length <= n && i < L.length; i++) {
    let x = L[i]; if (x[0] === '#' || /^(また|なお|この場合)、/.test(x)) break;
    x.split(/(?=（[ア-ン]）)/).forEach(y => { if (re.test(y) || !o.length) o.push(y); else o[o.length - 1] += y; });
  }
  return o.slice(0, n).map(clean);
}
const listOf = (its, head) => ({ d: (head ? [head] : []).concat(its).join('\n'), l: its.map(strip) });
const H = '標準', R = '関連づけ', C = '比較考量';
const V = [];
const add = (k, lv, t, o) => V.push(Object.assign({ k, src: '基準', lv, t, li: 1, add: 1 }, o));

/* ---- 優先度：高（必須） ---- */
{ const i = at(KL, '不動産の価格は、一般に、');
  add('不動産の価格', 'A', 'def', { d: KL.slice(i, i + 4).map(clean).join('\n') + '\n' + cut(KL, 'の三者の相関結合', 'ものである。'), q: 'Q1', card: '1-1', m: 1 }); }
add('不動産の地域性', 'A', 'def', { d: cut(KL, '不動産は、また、その自然的条件'), q: 'Q3', card: '1-3', m: 1 });
add('地域の特性', 'A', 'def', { d: cut(KL, 'このような地域には、その規模'), q: 'Q3', card: '1-3', m: 1 });
add('市場分析', 'A', 'def', { d: cut(KL, '地域分析における対象不動産に係る市場の特性の把握') + '\n' + cut(KL, '個別的要因は、対象不動産の市場価値を個別的に形成'), q: 'Q78', card: '6-3', nq: 1,
  nt: '「市場分析」という語は基準・留意事項の本文にありません。本文は、これに当たる「対象不動産に係る市場の特性」（地域分析）と「個別的要因の分析上の留意点」（個別分析）の原文です。' });
add('要因想定条件', 'A', 'def', { d: cut(KL, '対象不動産について、依頼目的に応じ対象不動産に係る価格形成要因'), q: 'Q53', card: '5-2', nq: 1,
  nt: '基準での呼び方は「地域要因又は個別的要因についての想定上の条件」です。' });
add('基本的事項', 'A', 'list', { d: cut(KL, '不動産の鑑定評価に当たっては、基本的事項として'), l: ['対象不動産', '価格時点', '価格又は賃料の種類'], q: 'Q46', card: '5-0' });
add('借地権の総合的勘案事項', 'A', 'list', Object.assign(listOf(items(KL, '（ア）将来における賃料の改定', 9), clean(KL.slice(at(KL, 'この場合においては、次の（ア）から（キ）'), at(KL, 'この場合においては、次の（ア）から（キ）') + 2).join(''))),
  { q: 'Q159', card: 'k1-2', cn: '定期借地権の評価の場合', nt: '（ク）と（ケ）は、定期借地権の評価の場合に加わる事項です（通常の借地権は（ア）から（キ）までの7つ）。' }));
add('貸家及びその敷地の総合的勘案事項', 'A', 'list', Object.assign(listOf(items(KL, '将来における賃料の改定の実現性とその程度', 7, '貸家及びその敷地の鑑定評価額は、'), 'この場合において、次に掲げる事項を総合的に勘案するものとする。'), { q: 'Q172', card: 'k1-4' }));
add('借地権取引の態様', 'A', 'list', Object.assign(listOf(items(KL, '借地権が一般に有償で創設', 6)), { card: 'k1-2' }));
add('借地権の態様', 'A', 'list', Object.assign(listOf(items(KL, '創設されたものか継承されたものか', 10)), { q: 'Q155', card: 'k1-2' }));
const w = (k, lv, d, q, card, ws, o) => add(k, lv, 'wt', Object.assign({ d, q, card, w: ws }, o));
w('更地の鑑定評価額の求め方', 'A', cut(KL, '更地の鑑定評価額は、更地並びに') + '\n' + cut(KL, '（１）一体利用をすること') + '\n' + cut(KL, '（２）分割利用をすること', '控除して得た価格'), 'Q149', 'k1-1',
  [['更地並びに配分法が適用できる場合における建物及びその敷地の取引事例に基づく比準価格', R], ['土地残余法による収益価格', R], ['積算価格（再調達原価が把握できる場合）', R], ['開発法による価格（面積が近隣地域の標準的な土地に比べて大きい場合等）', C]]);
w('建付地の鑑定評価額の求め方', 'A', cut(KL, '建付地の鑑定評価額は、更地の価格をもとに') + '\n' + cut(KL, 'ただし、建物及びその敷地としての価格（以下「複合不動産価格」'), 'Q152', 'k1-1',
  [['更地の価格をもとに当該建付地の更地としての最有効使用との格差、更地化の難易の程度等敷地と建物等との関連性を考慮して求めた価格', H], ['配分法に基づく比準価格', C], ['土地残余法による収益価格', C]]);
w('借地権の鑑定評価額の求め方（取引慣行の成熟の程度の高い地域）', 'A', cut(KL, '借地権の鑑定評価額は、借地権及び借地権を含む'), 'Q158', 'k1-2',
  [['借地権及び借地権を含む複合不動産の取引事例に基づく比準価格', R], ['土地残余法による収益価格', R], ['当該借地権の設定契約に基づく賃料差額のうち取引の対象となっている部分を還元して得た価格', R], ['借地権取引が慣行として成熟している場合における当該地域の借地権割合により求めた価格', R]]);
w('借地権の鑑定評価額の求め方（取引慣行の成熟の程度の低い地域）', 'A', cut(KL, '借地権の鑑定評価額は、土地残余法による収益価格'), 'Q158', 'k1-2',
  [['土地残余法による収益価格', R], ['当該借地権の設定契約に基づく賃料差額のうち取引の対象となっている部分を還元して得た価格', R], ['当該借地権の存する土地に係る更地又は建付地としての価格から底地価格を控除して得た価格', R]]);
w('底地の鑑定評価額の求め方', 'A', cut(KL, '底地の鑑定評価額は、実際支払賃料', '決定するものとする。'), 'Q162', 'k1-2',
  [['実際支払賃料に基づく純収益等の現在価値の総和を求めることにより得た収益価格', R], ['比準価格', R]]);
w('自用の建物及びその敷地の鑑定評価額の求め方', 'A', cut(KL, '自用の建物及びその敷地の鑑定評価額は、積算価格'), 'Q168', 'k1-4', [['積算価格', R], ['比準価格', R], ['収益価格', R]]);
w('貸家及びその敷地の鑑定評価額の求め方', 'A', cut(KL, '貸家及びその敷地の鑑定評価額は、実際実質賃料', '決定するものとする。'), 'Q171', 'k1-4',
  [['実際実質賃料に基づく純収益等の現在価値の総和を求めることにより得た収益価格', H], ['積算価格', C], ['比準価格', C]]);
w('区分所有建物及びその敷地の鑑定評価額の求め方（専有部分が自用の場合）', 'A', cut(KL, '区分所有建物及びその敷地で、専有部分を区分所有者が使用'), 'Q176', 'k1-5', [['積算価格', R], ['比準価格', R], ['収益価格', R]]);
w('区分所有建物及びその敷地の鑑定評価額の求め方（専有部分が賃貸されている場合）', 'A', cut(KL, '区分所有建物及びその敷地で、専有部分が賃貸されている'), 'Q178', 'k1-5',
  [['実際実質賃料に基づく純収益等の現在価値の総和を求めることにより得た収益価格', H], ['積算価格', C], ['比準価格', C]]);

/* ---- 優先度：中（重要） ---- */
add('賃料差額', 'B', 'def', { d: cut(KL, '借地権の付着している宅地の経済価値に即応した適正な賃料と'), q: 'Q157', card: 'k1-2', m: 1 });
add('賃料の遅行性', 'B', 'def', { d: cut(RL, 'また、期待利回りの判定に当たっては'), src: '留意事項', card: 'k2-1', m: 1, nt: '用語そのものを定義した文はありません。本文は、この語が出てくる留意事項の原文です。' });
add('割合法', 'B', 'def', { d: cut(RL, '割合法とは、'), src: '留意事項', card: 'k1-1', m: 1 });
add('控除法', 'B', 'def', { d: cut(RL, '控除法とは、'), src: '留意事項', card: 'k1-1', m: 1 });
add('宅地見込地', 'B', 'def', { d: cut(KL, '見込地とは、宅地地域') + '\n' + cut(KL, '宅地見込地の鑑定評価額は、', '決定するものとする。') + '\n' + cut(KL, 'また、熟成度の低い宅地見込地'), q: 'Q165', card: 'k1-3', nq: 1,
  nt: '1段落目は総論第2章の見込地の定義（宅地見込地はその細分）、2段落目以降は各論第1章の鑑定評価額の求め方です。' });
add('配分率', 'B', 'def', { d: cut(KL, '積算価格は、区分所有建物の対象'), q: 'Q177', card: 'k1-5', m: 1 });
add('減価の3要因', 'B', 'list', { d: [cut(KL, '減価の要因は、物理的要因'), cut(KL, '物理的要因としては'), cut(KL, '機能的要因としては'), cut(KL, '経済的要因としては')].join('\n'), l: ['物理的要因', '機能的要因', '経済的要因'], q: 'Q93', card: '7-2' });
add('建物の個別的要因', 'B', 'list', Object.assign(listOf(items(KL, '建築（新築、増改築等又は移転）の年次', 9, '建物の各用途に共通する'), cut(KL, '建物の各用途に共通する')), { q: 'Q31', card: '3-4' }));
add('土地の自然的特性', 'B', 'list', { d: cut(KL, '（１）自然的特性として'), l: ['地理的位置の固定性', '不動性（非移動性）', '永続性（不変性）', '不増性', '個別性（非同質性、非代替性）'], q: 'Q2', card: '1-2' });
{ const i = at(KL, '（２）人文的特性として');
  add('土地の人文的特性', 'B', 'list', { d: clean(KL[i] + KL[i + 1]), l: ['用途の多様性（用途の競合、転換及び併存の可能性）', '併合及び分割の可能性', '社会的及び経済的位置の可変性'], q: 'Q2', card: '1-2' }); }
{ const i = at(KL, '不動産鑑定士は、不動産の鑑定評価を担当する者として');
  add('不動産鑑定士の責務', 'B', 'def', { d: KL.slice(i, i + 7).map(clean).join('\n'), q: 'Q8', card: '1-5', nq: 1 }); }
add('投資採算価値', 'B', 'def', { d: cut(RL, 'この場合は、投資法人、投資信託'), src: '留意事項', card: 'k1-6', m: 1, nt: '「投資採算価値とは」と定義した文はありません。本文は、特定価格の例のうち証券化対象不動産について、この語を使って説明している留意事項の原文です。' });
add('運営純収益', 'B', 'def', { d: cut(KL, '運営収益から運営費用を控除して得た額', '得た額'), q: 'Q197', card: 'k3-3', nt: '総論ではなく各論第3章の収益費用項目の表にある定義です。' });
/* 積算価格・比準価格・収益価格・新規賃料・純賃料は，既存項目（原価法・取引事例比較法・収益還元法・
   正常賃料と限定賃料・実質賃料）と本文が同じなので置かない。 */
const T = {}, cm0 = s => s.replace(/、/g, '，');
const FIX_LIST = ['鑑定評価の手順', '各試算価格又は試算賃料の再吟味', '各試算価格又は試算賃料が有する説得力に係る判断', '鑑定評価報告書の必須記載事項'];
const old = window.TEIGI_DATA.filter(e => !e.add);
old.forEach(e => { T[e.k] = e; });
/* 純賃料の項目を統合したので，構成要素まで含む一文全体を載せる */
T['実質賃料'].d = cut(KL, '賃料の種類の如何を問わず');

/* ---- 書き出し ----
   原文が「原価法は，」「正常価格とは，」のように用語から始まる定義には，その書き出しを付ける（pf）。
   原文に無いもの（「…この方法を〜という」など）には付けない。四択では pm を出して用語を伏せる。 */
{
  const zs = c => /[，、,．。.（(）)「」『』\s　・･]/.test(c) ? '' : c.replace(/[Ａ-Ｚａ-ｚ０-９]/, x => String.fromCharCode(x.charCodeAt(0) - 0xFEE0));
  const flat = p => { let t = ''; const m = []; [...p].forEach((c, i) => { const x = zs(c); if (x) { t += x; m.push(i); } }); return { p, t, m }; };
  const LS = { '基準': KL.filter(x => x[0] !== '#').map(flat), '留意事項': RL.filter(x => x[0] !== '#').map(flat) };
  const n0 = s => [...s].map(zs).join('');
  /* 原文の文末に合わせる（「〜は，…をいう」では文にならないもの） */
  const END = ['割引率', '還元利回り', '観察減価法', '耐用年数に基づく方法', '鑑定評価報告書'];
  T['標準的使用'].d = T['標準的使用'].d.replace(/^地域の特性は/, '近隣地域の特性は');
  old.forEach(e => {
    if (FIX_LIST.indexOf(e.k) >= 0) return;
    if (e.pf && cm0(e.d).indexOf(e.pf) === 0) e.d = e.d.slice(e.pf.length);
    delete e.pf; delete e.pm; delete e.m;
    const d = n0(e.d); let pf = '';
    for (const L of [d.length, 40, 30, 22, 16, 12]) {
      if (L > d.length || pf) continue;
      for (const x of LS[e.src]) {
        for (let i = x.t.indexOf(d.slice(0, L)); i >= 0 && !pf; i = x.t.indexOf(d.slice(0, L), i + 1)) {
          const b = x.p.slice(0, x.m[i]);
          if (e.k === '価格形成要因') { const j = b.lastIndexOf('不動産の価格を形成する要因（以下'); if (j >= 0 && /とは、$/.test(b)) pf = b.slice(j); continue; }
          for (const h of ['この章において「' + e.k + '」とは、', e.k + 'の目的は、', e.k + 'とは、', e.k + 'は、'])
            if (!pf && b.endsWith(h)) pf = h;
        }
        if (pf) break;
      }
    }
    if (!pf) return;
    e.pf = cm0(pf);
    e.pm = e.k === '価格形成要因' ? '〔　？　〕とは，' : e.pf.replace(e.k, '〔　？　〕');
    if (END.indexOf(e.k) >= 0) e.d = e.d.replace(/をいう。$/, 'である。');
    e.d = pf + e.d;
  });
}
[['更地', '建付地', '2-3', 'Q16'], ['限定価格', '特定価格', '5-5', 'Q61'], ['還元利回り', '割引率', '7-4', 'Q108'], ['実質賃料', '支払賃料', '7-5', 'Q113']].forEach(([a, b, card, q]) =>
  add('対比：' + a + '／' + b, 'B', 'def', { d: a + '：' + T[a].d + '\n' + b + '：' + T[b].d, pr: [a, b], card, q }));

/* ---- 既存項目 ---- */
/* 重要度 ＝ 配点(1〜3) × 出題頻度(1〜3) ＋ 誤った場合の印象(0〜2)。8点以上を必須とする。
   出題頻度は ronbun-data.js（論文問題110問）で用語が使われている問題数から自動計算。
   配点と印象は暫定の判断なので，見直すときはここを直す。 */
const P = {}, I = {};
const set = (o, n, s) => s.split('、').forEach(k => { if (!T[k]) throw new Error('用語なし: ' + k); o[k] = n; });
set(P, 3, '不動産の鑑定評価、更地、建付地、借地権、底地、貸家及びその敷地、価格形成要因、個別的要因、最有効使用の原則、対象不動産の確定、対象確定条件、価格時点、正常価格、限定価格、特定価格、正常賃料、継続賃料、地域分析、個別分析、近隣地域、同一需給圏、原価法、再調達原価、減価修正、取引事例比較法、収益還元法、直接還元法、ＤＣＦ法、還元利回り、割引率、純収益、実質賃料、支払賃料、試算価格又は試算賃料の調整');
set(P, 1, '農地、法令等、資金調達費用、関与不動産鑑定士、関与不動産鑑定業者、宅地、農地地域、林地地域、移行地');
set(I, 2, '不動産の鑑定評価、不動産の種別、不動産の類型、更地、建付地、借地権、底地、価格形成要因、最有効使用の原則、対象不動産の確定、対象確定条件、価格時点、正常価格、限定価格、特定価格、正常賃料、継続賃料、地域分析、個別分析、近隣地域、同一需給圏、原価法、再調達原価、減価修正、取引事例比較法、収益還元法、直接還元法、ＤＣＦ法、還元利回り、割引率、純収益、実質賃料、支払賃料、試算価格又は試算賃料の調整');
const st = s => String(s || '').replace(/<[^>]*>/g, '').replace(/\s+/g, '').replace(/、/g, '，');
const RB = window.RONBUN_DATA.map(r => [st(r.title + r.q), st(r.title + r.q + r.k + r.a)]);
const FIX4 = { '鑑定評価の手順': 1, '各試算価格又は試算賃料の再吟味': 1, '各試算価格又は試算賃料が有する説得力に係る判断': 1, '鑑定評価報告書の必須記載事項': 1 };
{ const heads = window.KIJUN_TEXT.find(x => x.p === '総論' && x.n === '第9章').c.find(x => x.n === '第2節').c.filter(x => x.t);
  if (heads.length !== 12) throw new Error('記載事項が12でない');
  const e = T['鑑定評価報告書の必須記載事項'];
  e.d = heads.map((x, i) => '①②③④⑤⑥⑦⑧⑨⑩⑪⑫'[i] + x.t).join('\n'); e.src = '基準'; e.nt = '基準ではⅠからⅫまでの番号で示されています。'; }
old.forEach(e => {
  e.t = FIX4[e.k] ? 'list' : 'def';
  if (e.t === 'list') {
    e.l = e.k === '鑑定評価の手順'
      ? e.d.split(/[①-⑩]/).slice(1).map((x, i, a) => i === a.length - 1 ? x.split('の作業から')[0] : x.replace(/(、|，|並びに)$/, ''))
      : e.d.split('\n').map(x => x.replace(/^([①-⑫]|[１-９]．)/, ''));
    return;
  }
  const k = st(e.k), a = RB.filter(r => r[0].includes(k)).length, b = RB.filter(r => r[1].includes(k)).length;
  const f = (a >= 3 || b >= 20) ? 3 : (a >= 2 || b >= 8) ? 2 : 1, p = P[e.k] || 2, i = I[e.k] || 1;
  e.sc = [p, f, P[e.k] === 1 ? 0 : i];
  const s = e.sc[0] * e.sc[1] + e.sc[2];
  if (e.lv === 'A' || e.was === 'A') { e.was = 'A'; e.lv = s >= 8 ? 'A' : 'B'; }
});

/* 入れ子の用語（追加分は本文に出てくる既存の用語から自動で付ける） */
const names = old.filter(e => e.t === 'def' && e.k.length >= 3).map(e => e.k).sort((a, b) => b.length - a.length);
V.forEach(e => { let r = e.d; e.n = [];
  if (e.pr) { e.n = []; return; }
  names.forEach(k => { if (e.n.length < 6 && k !== e.k && r.includes(k)) { e.n.push(k); r = r.split(k).join('□'); } }); });

/* 原文との照合（追加分は1行ずつ，全文一致） */
const nx = s => String(s).replace(/[，、,．。.（(）)「」『』\s　・･]/g, '').replace(/[Ａ-Ｚａ-ｚ０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
const F = { '基準': nx(KL.map(x => x.replace(/^#/, '')).join('')), '留意事項': nx(RL.map(x => x.replace(/^#/, '')).join('')) };
let bad = 0;
V.forEach(e => {
  if (e.pr) return;
  e.d.split('\n').forEach(x => { if (!F[e.src].includes(nx(x))) { bad++; console.error('原文と不一致:', e.k, x); } });
  (e.l || []).forEach(x => { if (!nx(e.d).includes(nx(x))) { bad++; console.error('項目が本文にない:', e.k, x); } });
});
T['鑑定評価報告書の必須記載事項'].l.forEach(x => { if (!F['基準'].includes(nx(x))) { bad++; console.error('不一致', x); } });
if (bad) process.exit(1);

/* 読点は「，」に統一 */
const all = old.concat(V), cm = s => s.replace(/、/g, '，');
all.forEach(e => { e.d = cm(e.d); if (e.l) e.l = e.l.map(cm); if (e.w) e.w = e.w.map(x => [cm(x[0]), x[1]]); if (e.nt) e.nt = cm(e.nt); });
const head = `/* 定義・重みづけ・列挙事項のデータ。本文は国土交通省「不動産鑑定評価基準」「運用上の留意事項」の原文（読点だけ「，」に統一）。
   lv「A」必須・「B」重要・「C」参考   t「def」定義・「wt」重みづけ・「list」列挙事項   nt＝原文ではない注記
   項目の追加と重要度の計算: tools/gen-teigi-add.js */
`;
fs.writeFileSync(OUT, head + 'window.TEIGI_DATA = [\n' + all.map(e => JSON.stringify(e)).join(',\n') + '\n];\n');
const cnt = f => all.reduce((o, e) => { o[e[f]] = (o[e[f]] || 0) + 1; return o; }, {});
console.log('計', all.length, cnt('lv'), cnt('t'), '追加', V.length);
module.exports = all;
