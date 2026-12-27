/* teigi-kijun.js を生成する。
   76語は定義原文を checkbook-data.js の設問本文と機械照合して part/ch/sec を取得。
   残り37語は照合できなかったので，基準上の条文位置から手当てした（HAND）。 */
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
global.window = {};
require(path.join(ROOT, "checkbook-data.js"));
require(path.join(ROOT, "teigi-data.js"));
const QS = global.window.CHECKBOOK_DATA;
/* 照合には，書き出し（「原価法は，」など pf）を除いた本文を使う */
const TG = (global.window.TEIGI_DATA).map(e => Object.assign({}, e, { d: e.pf ? e.d.slice(e.pf.length) : e.k === '標準的使用' ? e.d.replace(/^近隣/, '') : e.d }));
const fs = require('fs');

function norm(s) {
  return String(s || '')
    .replace(/<[^>]*>/g, '')
    .replace(/[，、]/g, ',').replace(/[．。]/g, '.')
    .replace(/[（(]/g, '(').replace(/[）)]/g, ')')
    .replace(/[「」『』]/g, '')
    .replace(/[\s　]+/g, '')
    .replace(/[・･]/g, '');
}
const qn = QS.map(q => ({ q, body: norm(q.body), title: norm(q.title) }));

/* 章の並び（チェックブックの出現順） */
const CH_ORDER = [];
QS.forEach(q => { if (CH_ORDER.indexOf(q.ch) < 0) CH_ORDER.push(q.ch); });
/* 節の並び（章ごと，チェックブックの出現順） */
const SEC_ORDER = {};
QS.forEach(q => {
  const a = SEC_ORDER[q.ch] = SEC_ORDER[q.ch] || [];
  const s = q.sec || '';
  if (a.indexOf(s) < 0) a.push(s);
});
/* 基準にはあるがチェックブックに設問がない節を補う */
function addSec(ch, sec, after) {
  const a = SEC_ORDER[ch] = SEC_ORDER[ch] || [];
  if (a.indexOf(sec) >= 0) return;
  const i = a.indexOf(after);
  if (i >= 0) a.splice(i + 1, 0, sec); else a.push(sec);
}
addSec('第2章 不動産の種別及び類型', 'Ⅱ．種別／2．土地の種別', 'Ⅱ．種別／1．地域の種別');

const C2 = '第2章 不動産の種別及び類型';
const C4 = '第4章 不動産の価格に関する諸原則';
const C5 = '第5章 鑑定評価の基本的事項';
const C71 = '第7章-1 試算価格を求める場合の一般的留意事項';
const C72 = '第7章-2 原価法';
const C73 = '第7章-3 取引事例比較法';
const C74 = '第7章-4 収益還元法';
const C75 = '第7章-5 賃料を求める場合の一般留意事項';
const C76 = '第7章-6 新規賃料を求める手法';
const C8 = '第8章 鑑定評価の手順';
const C9 = '第9章 鑑定評価報告書';
const K11 = '各論第1章-1 更地の鑑定評価';
const K3 = '各論第3章 証券化対象不動産の価格に関する鑑定評価';

/* 照合できなかった37語。[部, 章, 節] */
const HAND = {
  /* 総論第2章 */
  '移行地':   ['総論', C2, 'Ⅱ．種別／1．地域の種別'],
  '見込地':   ['総論', C2, 'Ⅱ．種別／1．地域の種別'],
  '宅地地域': ['総論', C2, 'Ⅱ．種別／1．地域の種別'],
  '農地地域': ['総論', C2, 'Ⅱ．種別／1．地域の種別'],
  '林地地域': ['総論', C2, 'Ⅱ．種別／1．地域の種別'],
  '宅地':     ['総論', C2, 'Ⅱ．種別／2．土地の種別'],
  '農地':     ['総論', C2, 'Ⅱ．種別／2．土地の種別'],
  '借家権':   ['総論', C2, 'Ⅲ．類型／2．建物及びその敷地の類型'],
  /* 総論第4章 */
  '競争の原則':     ['総論', C4, 'Ⅰ．価格諸原則の意義'],
  '需要と供給の原則': ['総論', C4, 'Ⅰ．価格諸原則の意義'],
  '収益配分の原則':  ['総論', C4, 'Ⅰ．価格諸原則の意義'],
  '代替の原則':     ['総論', C4, 'Ⅰ．価格諸原則の意義'],
  '変動の原則':     ['総論', C4, 'Ⅰ．価格諸原則の意義'],
  '予測の原則':     ['総論', C4, 'Ⅰ．価格諸原則の意義'],
  /* 総論第5章 */
  '価格時点': ['総論', C5, 'Ⅱ．価格時点'],
  '合法性':   ['総論', C5, 'Ⅰ．対象不動産'],
  '実現性':   ['総論', C5, 'Ⅰ．対象不動産'],
  '鑑定評価書の利用者の利益を害するおそれがある場合': ['総論', C5, 'Ⅰ．対象不動産'],
  '現実の社会経済情勢の下で合理的と考えられる条件を満たす市場': ['総論', C5, 'Ⅲ．価格又は賃料の種類／1．価格の種類'],
  '法令等':   ['総論', C5, ''],
  /* 総論第7章 */
  '試算価格又は試算賃料': ['総論', C71, ''],
  '資金調達費用':      ['総論', C72, 'Ⅱ．適用方法／1．再調達原価'],
  '置換原価':          ['総論', C72, 'Ⅱ．適用方法／1．再調達原価'],
  '経済的残存耐用年数':  ['総論', C72, 'Ⅱ．適用方法／2．減価修正'],
  '配分法':            ['総論', C73, 'Ⅱ．適用方法'],
  '復帰価格':          ['総論', C74, 'Ⅰ．意義'],
  '純収益':            ['総論', C74, 'Ⅱ．適用方法／1．純収益'],
  '土地残余法':        ['総論', C74, 'Ⅱ．適用方法／1．純収益'],
  '支払賃料':          ['総論', C75, ''],
  '実際実質賃料':      ['総論', C75, ''],
  '基礎価格':          ['総論', C76, 'Ⅰ．積算法'],
  '期待利回り':        ['総論', C76, 'Ⅰ．積算法'],
  /* 総論第8・9章 */
  '関与不動産鑑定士':   ['総論', C8, 'Ⅱ．各手順における留意点等'],
  '関与不動産鑑定業者': ['総論', C8, 'Ⅱ．各手順における留意点等'],
  '鑑定評価報告書の必須記載事項': ['総論', C9, 'Ⅱ．記載事項'],
  '各試算価格又は試算賃料の再吟味': ['総論', C8, 'Ⅱ．各手順における留意点等'],
  '各試算価格又は試算賃料が有する説得力に係る判断': ['総論', C8, 'Ⅱ．各手順における留意点等'],
  '鑑定評価の手順':     ['総論', C8, 'Ⅰ．鑑定評価の手順'],
  '鑑定評価報告書':     ['総論', C9, 'Ⅰ．鑑定評価報告書の作成指針'],
  /* 各論 */
  '開発法':           ['各論', K11, ''],
  '証券化対象不動産':  ['各論', K3, 'Ⅰ．証券化対象不動産の鑑定評価の基本的姿勢'],
};

/* gen-teigi-add.js で追加した項目。[部, 章, 節, 直前に置く用語（省略時は本文の位置）] */
const C1 = '第1章 不動産の鑑定評価に関する基本的考察', C3 = '第3章 不動産の価格を形成する要因', C6 = '第6章 地域分析及び個別分析';
const K13 = '各論第1章-3 借地権と底地', K12 = '各論第1章-2 建付地の鑑定評価', K110 = '各論第1章-10 区分所有建物及びその敷地', K21 = '各論第2章-1 宅地の賃料（地代）';
const ADD = {
  '不動産の価格': ['総論', C1, 'Ⅰ．不動産とその価格'],
  '土地の自然的特性': ['総論', C1, 'Ⅱ．不動産とその価格の特徴'],
  '土地の人文的特性': ['総論', C1, 'Ⅱ．不動産とその価格の特徴'],
  '不動産の地域性': ['総論', C1, 'Ⅱ．不動産とその価格の特徴'],
  '地域の特性': ['総論', C1, 'Ⅱ．不動産とその価格の特徴'],
  '不動産鑑定士の責務': ['総論', C1, 'Ⅳ．不動産鑑定士の責務'],
  '対比：更地／建付地': ['総論', C2, 'Ⅲ．類型／1．宅地の類型', '建付地'],
  '建物の個別的要因': ['総論', C3, 'Ⅳ．個別的要因', '個別的要因'],
  '基本的事項': ['総論', C5, ''],
  '要因想定条件': ['総論', C5, 'Ⅰ．対象不動産'],
  '対比：限定価格／特定価格': ['総論', C5, 'Ⅲ．価格又は賃料の種類／1．価格の種類', '特定価格'],
  '市場分析': ['総論', C6, 'Ⅲ．市場分析', '個別分析'],
  '減価の3要因': ['総論', C72, 'Ⅱ．適用方法／2．減価修正', '減価修正'],
  '対比：還元利回り／割引率': ['総論', C74, 'Ⅱ．適用方法／2．還元利回り及び割引率', '割引率'],
  '対比：実質賃料／支払賃料': ['総論', C75, '', '支払賃料'],
  '更地の鑑定評価額の求め方': ['各論', K11, ''],
  '建付地の鑑定評価額の求め方': ['各論', K12, ''],
  '割合法': ['各論', K12, '', '建付地の鑑定評価額の求め方'],
  '控除法': ['各論', K12, '', '割合法'],
  '借地権取引の態様': ['各論', K13, 'Ⅰ．共通事項'],
  '借地権の態様': ['各論', K13, 'Ⅰ．共通事項'],
  '借地権の鑑定評価額の求め方（取引慣行の成熟の程度の高い地域）': ['各論', K13, 'Ⅱ．借地権'],
  '借地権の総合的勘案事項': ['各論', K13, 'Ⅱ．借地権'],
  '借地権の鑑定評価額の求め方（取引慣行の成熟の程度の低い地域）': ['各論', K13, 'Ⅱ．借地権'],
  '底地の鑑定評価額の求め方': ['各論', K13, 'Ⅲ．底地'],
  '宅地見込地': ['各論', '各論第1章-6 宅地見込地', '', '底地の鑑定評価額の求め方'],
  '自用の建物及びその敷地の鑑定評価額の求め方': ['各論', '各論第1章-7 自用の建物及びその敷地', ''],
  '貸家及びその敷地の鑑定評価額の求め方': ['各論', '各論第1章-8 貸家及びその敷地', ''],
  '貸家及びその敷地の総合的勘案事項': ['各論', '各論第1章-8 貸家及びその敷地', '', '貸家及びその敷地の鑑定評価額の求め方'],
  '区分所有建物及びその敷地の鑑定評価額の求め方（専有部分が自用の場合）': ['各論', K110, ''],
  '配分率': ['各論', K110, ''],
  '区分所有建物及びその敷地の鑑定評価額の求め方（専有部分が賃貸されている場合）': ['各論', K110, ''],
  '賃料差額': ['各論', K21, 'Ⅰ．新規賃料'],
  '賃料の遅行性': ['各論', K21, 'Ⅰ．新規賃料', '賃料差額'],
  '投資採算価値': ['各論', K3, 'Ⅰ．証券化対象不動産の鑑定評価の基本的姿勢', '証券化対象不動産'],
  '運営純収益': ['各論', K3, 'Ⅳ．ＤＣＦ法の適用等'],
};

function chNum(ch) {
  let m = /^各論第(\d+)章/.exec(ch); if (m) return '各論' + m[1];
  m = /^第(\d+)章/.exec(ch); if (m) return '総論' + m[1];
  return null;
}

/* 各用語が属する基準上の章（総論第n章／各論第n章）。照合候補が複数ある場合の絞り込みに使う。 */
const FINAL = {"鑑定評価の手順":"総論第8章","各試算価格又は試算賃料の再吟味":"総論第8章","各試算価格又は試算賃料が有する説得力に係る判断":"総論第8章","鑑定評価報告書の必須記載事項":"総論第9章",
  "ＤＣＦ法":"総論第7章",
  "エンジニアリング・レポート（ＥＲ）":"各論第3章",
  "スライド法":"総論第7章",
  "移行地":"総論第2章",
  "一般的要因":"総論第3章",
  "価格形成要因":"総論第3章",
  "価格時点":"総論第5章",
  "価格諸原則の意義":"総論第4章",
  "開発法":"各論第1章",
  "確認資料":"総論第8章",
  "割引率":"総論第7章",
  "観察減価法":"総論第7章",
  "還元利回り":"総論第7章",
  "鑑定評価の条件":"総論第5章",
  "鑑定評価書の利用者の利益を害するおそれがある場合":"総論第5章",
  "鑑定評価報告書":"総論第9章",
  "関与不動産鑑定業者":"総論第8章",
  "関与不動産鑑定士":"総論第8章",
  "基礎価格":"総論第7章",
  "寄与の原則":"総論第4章",
  "期待利回り":"総論第7章",
  "競争の原則":"総論第4章",
  "均衡の原則":"総論第4章",
  "近隣地域":"総論第6章",
  "区分所有建物及びその敷地":"総論第2章",
  "区分地上権":"総論第2章",
  "経済的残存耐用年数":"総論第7章",
  "継続賃料":"総論第5章",
  "建付地":"総論第2章",
  "建物残余法":"総論第7章",
  "見込地":"総論第2章",
  "原価法":"総論第7章",
  "減価修正":"総論第7章",
  "現実の社会経済情勢の下で合理的と考えられる条件を満たす市場":"総論第5章",
  "限定価格":"総論第5章",
  "限定賃料":"総論第5章",
  "個別的要因":"総論第3章",
  "個別分析":"総論第6章",
  "更地":"総論第2章",
  "合法性":"総論第5章",
  "差額配分法":"総論第7章",
  "再調達原価":"総論第7章",
  "最有効使用の原則":"総論第4章",
  "支払賃料":"総論第7章",
  "試算価格又は試算賃料":"総論第7章",
  "試算価格又は試算賃料の調整":"総論第8章",
  "資金調達費用":"総論第7章",
  "資本的支出":"各論第3章",
  "事情補正":"総論第7章",
  "事例資料":"総論第8章",
  "時点修正":"総論第7章",
  "自用の建物及びその敷地":"総論第2章",
  "実現性":"総論第5章",
  "実際実質賃料":"総論第7章",
  "実質賃料":"総論第7章",
  "借家権":"総論第2章",
  "借地権":"総論第2章",
  "借地権の価格":"各論第1章",
  "借地権設定者に帰属する経済的利益":"各論第1章",
  "借地権付建物":"総論第2章",
  "取引事例比較法":"総論第7章",
  "需要と供給の原則":"総論第4章",
  "収益還元法":"総論第7章",
  "収益逓増及び逓減の原則":"総論第4章",
  "収益配分の原則":"総論第4章",
  "収益分析法":"総論第7章",
  "純収益":"総論第7章",
  "証券化対象不動産":"各論第3章",
  "正常価格":"総論第5章",
  "正常賃料":"総論第5章",
  "積算法":"総論第7章",
  "相当の期間":"総論第5章",
  "対象確定条件":"総論第5章",
  "対象不動産の確定":"総論第5章",
  "耐用年数に基づく方法":"総論第7章",
  "貸家及びその敷地":"総論第2章",
  "代替の原則":"総論第4章",
  "宅地":"総論第2章",
  "宅地地域":"総論第2章",
  "地域分析":"総論第6章",
  "地域要因":"総論第3章",
  "置換原価":"総論第7章",
  "調査範囲等条件":"総論第5章",
  "直接還元法":"総論第7章",
  "賃貸事例比較法":"総論第7章",
  "通常の資金調達能力":"総論第5章",
  "底地":"総論第2章",
  "適合の原則":"総論第4章",
  "土地残余法":"総論第7章",
  "同一需給圏":"総論第6章",
  "同一需給圏内の代替競争不動産":"総論第7章",
  "特殊価格":"総論第5章",
  "特定価格":"総論第5章",
  "独立鑑定評価":"総論第5章",
  "農地":"総論第2章",
  "農地地域":"総論第2章",
  "配分法":"総論第7章",
  "必要諸経費等":"総論第7章",
  "標準的使用":"総論第6章",
  "不動産の鑑定評価":"総論第1章",
  "不動産の種別":"総論第2章",
  "不動産の類型":"総論第2章",
  "部分鑑定評価":"総論第5章",
  "復帰価格":"総論第7章",
  "併合鑑定評価又は分割鑑定評価":"総論第5章",
  "変動の原則":"総論第4章",
  "法令等":"総論第5章",
  "未竣工建物等鑑定評価":"総論第5章",
  "予測の原則":"総論第4章",
  "要因資料":"総論第8章",
  "利回り法":"総論第7章",
  "林地地域":"総論第2章",
  "類似地域":"総論第6章"};
function chNum0(term) {
  const v = FINAL[term] || '';
  let m = /^各論第(\d+)章$/.exec(v); if (m) return '各論' + m[1];
  m = /^総論第(\d+)章$/.exec(v); if (m) return '総論' + m[1];
  return null;
}

const rows = [];
const problems = [];
TG.forEach((t, ti) => {
  const d = norm(t.d), k = norm(t.k);
  let cands = qn.filter(x => x.body.indexOf(d) >= 0);
  if (!cands.length && d.length > 34) { const p = d.slice(0, 30); cands = qn.filter(x => x.body.indexOf(p) >= 0); }
  if (!cands.length && d.length > 24) { const p = d.slice(0, 20); cands = qn.filter(x => x.body.indexOf(p) >= 0); }
  let pick = null;
  if (cands.length) {
    const inCh = cands.filter(x => chNum(x.q.ch) === chNum0(t.k));
    const pool = inCh.length ? inCh : cands;
    pick = pool.find(x => x.title.indexOf(k) >= 0) || pool[0];
  }
  let part, ch, sec, q;
  if (t.add) {
    const a = ADD[t.k]; if (!a) { problems.push(t.k); return; }
    part = a[0]; ch = a[1]; sec = a[2]; q = t.q || '';
  } else if (pick) { part = pick.q.part; ch = pick.q.ch; sec = pick.q.sec || ''; q = pick.q.id; }
  else if (HAND[t.k]) { part = HAND[t.k][0]; ch = HAND[t.k][1]; sec = HAND[t.k][2]; q = ''; }
  else { problems.push(t.k); return; }
  rows.push({ k: t.k, p: part, c: ch, s: sec, q: q, ti: ti });
});

/* 並び順 */
function qnum(id) { const m = /(\d+)/.exec(id || ''); return m ? +m[1] : 9999; }
rows.sort((a, b) => {
  const ca = CH_ORDER.indexOf(a.c), cb = CH_ORDER.indexOf(b.c);
  if (ca !== cb) return ca - cb;
  const sa = (SEC_ORDER[a.c] || []).indexOf(a.s), sb = (SEC_ORDER[b.c] || []).indexOf(b.s);
  if (sa !== sb) return sa - sb;
  const qa = qnum(a.q), qb = qnum(b.q);
  if (qa !== qb) return qa - qb;
  return a.ti - b.ti;
});

if (problems.length) { console.error('MAPPED NOWHERE:', problems); process.exit(1); }
if (rows.length !== TG.length) { console.error('count mismatch', rows.length, TG.length); process.exit(1); }

/* ---------- 記録番号（o） ----------
   端末間の同期・共有リンクは o の順に記録を並べて送る。一度決めた番号は変えない。
   既存の teigi-kijun.js の番号を引き継ぎ，新しい用語は末尾の番号にする。 */
const OUT = path.join(ROOT, 'teigi-kijun.js');
rows.forEach((r, i) => { r.o = i + 1; });
if (fs.existsSync(OUT)) {
  require(OUT);
  const old = {};
  /* 削除した用語の番号。空き番号のまま残し，別の用語に使い回さない（同期の記録が混ざるため） */
  const RETIRED = { 積算価格: 130, 比準価格: 132, 収益価格: 133, 純賃料: 135, 新規賃料: 155 };
  let max = Math.max(...Object.values(RETIRED));
  global.window.TEIGI_KIJUN.forEach(m => { old[m.k] = m.o; max = Math.max(max, m.o); });
  rows.forEach(r => { r.o = old[r.k] || ++max; });
}

/* ---------- 章・節の手直し（定義の原文が実際に置かれている場所に合わせる） ---------- */
const FIX = {
  '借家権':       ['各論', '各論第1章-11 建物', 'Ⅲ．借家権'],                 /* 各論第1章第3節Ⅲ */
  '実際実質賃料':  ['総論', C76, 'Ⅱ．賃貸事例比較法'],                       /* 総論第7章第2節Ⅱ2．（１） */
  '法令等':       ['総論', C5, 'Ⅲ．価格又は賃料の種類／1．価格の種類'],      /* 特定価格についての留意事項 */
  '見込地':       ['総論', C2, 'Ⅱ．種別／2．土地の種別'],
  '移行地':       ['総論', C2, 'Ⅱ．種別／2．土地の種別'],
  '土地残余法':    ['総論', C74, 'Ⅱ．適用方法／直接還元法の適用'],              /* 留意Ⅴ1．（４）① */
  '建物残余法':    ['総論', C74, 'Ⅱ．適用方法／直接還元法の適用'],
};
rows.forEach(r => {
  if (FIX[r.k]) { r.p = FIX[r.k][0]; r.c = FIX[r.k][1]; r.s = FIX[r.k][2]; }
  if (r.c === C4) r.s = '';   /* 諸原則は基準のⅠ〜ⅩⅠの順に続けて並べる */
});

/* ---------- 出題順（x） ----------
   基準の全文（kijun-text.js）の中で，定義の原文が出てくる位置の順。
   留意事項にだけ定義がある用語は，対応する基準の箇所（AFTER の用語）の直後に置く。 */
require(path.join(ROOT, 'kijun-text.js'));
const nx = s => String(s).replace(/[，、,．。.（(）)「」『』\s　・･]/g, '')
  .replace(/[Ａ-Ｚａ-ｚ０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
let full = '';
(function walk(a) {
  a.forEach(x => {
    if (typeof x === 'string') full += nx(x);
    else { full += nx(x.t || ''); walk(x.c || []); }
  });
})(global.window.KIJUN_TEXT);
const AFTER = {
  '鑑定評価の条件': '対象不動産の確定',                                        /* 留意Ⅲ1．（１） */
  '鑑定評価書の利用者の利益を害するおそれがある場合': '未竣工建物等鑑定評価',   /* 留意Ⅲ1．（２）① */
  '実現性': '要因想定条件',                                                   /* 留意Ⅲ1．（２）②イ */
  '合法性': '実現性',                                                         /* 留意Ⅲ1．（２）②ウ */
  '通常の資金調達能力': '現実の社会経済情勢の下で合理的と考えられる条件を満たす市場', /* 留意Ⅲ3．（１）① */
  '相当の期間': '通常の資金調達能力',                                          /* 留意Ⅲ3．（１）② */
  '法令等': '特定価格',                                                       /* 留意Ⅲ3．（２）① */
  '資金調達費用': '置換原価',                                                  /* 留意Ⅴ1．（２）①イ */
  '土地残余法': '割引率',                                                     /* 留意Ⅴ1．（４）①イ */
  '建物残余法': '土地残余法',                                                  /* 留意Ⅴ1．（４）①イ */
};
Object.keys(ADD).forEach(k => { if (ADD[k][3]) AFTER[k] = ADD[k][3]; });
/* 基準の本文に用語が出てくる箇所（見出し・初出）を位置にするもの */
const AT = { '関与不動産鑑定士': '関与不動産鑑定士及び', '関与不動産鑑定業者': '関与不動産鑑定業者に係る', '開発法': 'この手法を開発法という',
  '鑑定評価報告書の必須記載事項': '鑑定評価報告書には、少なくともⅠからⅫまで',
  '賃料差額': '新規賃料固有の価格形成要因の主なものは' };
const SRC = {}; TG.forEach(t => { SRC[t.k] = t; });
const posOf = {}, lost = [];
rows.forEach(r => {
  if (AFTER[r.k]) return;
  const d = nx(SRC[r.k].d);
  let i = -1;
  if (AT[r.k]) i = full.indexOf(nx(AT[r.k]));
  else if (SRC[r.k].src === '基準' || !SRC[r.k].src) {
    /* 全文 → 先頭40・30・22・16・12字の順に探す。「用語とは，」に続く箇所を優先する */
    for (const L of [d.length, 40, 30, 22, 16, 12]) {
      if (L > d.length) continue;
      const h = d.slice(0, L), j = full.indexOf(nx(r.k) + 'とは' + h);
      i = j >= 0 ? j : full.indexOf(h);
      if (i >= 0) break;
    }
  }
  if (i < 0) lost.push(r.k); else posOf[r.k] = i;
});
if (lost.length) { console.error('基準の本文に見つからない用語（AFTER か AT に追加する）:', lost); process.exit(1); }
const ordered = rows.filter(r => !AFTER[r.k]).sort((a, b) => posOf[a.k] - posOf[b.k]);
Object.keys(AFTER).forEach(k => {
  const r = rows.find(x => x.k === k), i = ordered.findIndex(x => x.k === AFTER[k]);
  if (!r || i < 0) { console.error('AFTER の対応が見つからない:', k); process.exit(1); }
  ordered.splice(i + 1, 0, r);
});
rows.splice(0, rows.length, ...ordered);
/* 章・節が飛び飛びになっていないか（なっていれば FIX の見直しが必要） */
['c', 's'].forEach(f => {
  const seen = {}; let prev = null;
  rows.forEach(r => {
    const key = f === 'c' ? r.c : r.c + '｜' + r.s;
    if (key !== prev && seen[key]) { console.error('飛び地:', key, r.k); process.exit(1); }
    seen[key] = 1; prev = key;
  });
});

/* ---------- 出典（z） ：本文が実際に載っている見出し ---------- */
require(path.join(ROOT, 'kijun-ryui.js'));
function index(tree) {
  let t = ''; const h = [];
  (function walk(a, p) {
    a.forEach(x => {
      if (typeof x === 'string') { t += nx(x); return; }
      const lab = (x.p && x.n && /^第.章/.test(x.n) ? x.p + x.n : x.p && x.n ? x.p + x.n : (x.n || '') + (/^第.+節|^[Ⅰ-Ⅻ]+$/.test(x.n || '') ? '' : (x.t || '')));
      const q = p.concat(lab); h.push([t.length, q]); t += nx(x.t || ''); walk(x.c || [], q);
      h.push([t.length, p]);
    });
  })(tree, []);
  return { t, h };
}
const IX = { '基準': index(global.window.KIJUN_TEXT), '留意事項': index(global.window.KIJUN_RYUI) };
function where(src, i) { let p = []; IX[src].h.forEach(x => { if (x[0] <= i) p = x[1]; }); return p.join(' '); }
rows.forEach(r => {
  const e = SRC[r.k], one = (en) => {
    const X = IX[en.src || '基準'], out = [];
    (en.add || en.l ? en.d.split('\n').filter((x, i, a) => i === 0 || en.t === 'def') : [en.d]).forEach(x => {
      const d = nx(x); let i = -1;
      for (const L of [d.length, 40, 30, 22, 16, 12]) {
        if (L > d.length) continue;
        const h = d.slice(0, L), j = X.t.indexOf(nx(en.k) + 'とは' + h);
        i = j >= 0 ? j : X.t.indexOf(h); if (i >= 0) break;
      }
      if (i >= 0) { const w = where(en.src || '基準', i); if (w && out.indexOf(w) < 0) out.push(w); }
    });
    return out;
  };
  let w = e.pr ? [].concat(one(SRC[e.pr[0]]), one(SRC[e.pr[1]])) : one(e);
  if (r.k === '貸家及びその敷地の総合的勘案事項') w = one(SRC['貸家及びその敷地の鑑定評価額の求め方']);
  if (r.k === '鑑定評価報告書の必須記載事項') w = ['総論第9章 第2節'];
  if (!w.length) { console.error('出典なし:', r.k); process.exit(1); }
  r.z = w.filter((x, i) => w.indexOf(x) === i).join("／").replace(/、/g, "，");
});

/* ---------- 基準アコーディオン（kijun.html）で開く場所（g） ----------
   [表示名, 場所, 目印]。場所は基準なら kijun.html の #c章.枝番，留意事項は 'r'（目印の文から探す）。
   目印は該当する段落に含まれる文言で，開いた先で色を付けるのに使う。 */
function paraIndex(tree, ryui) {
  const out = [];
  tree.forEach((ch, ci) => (function walk(n, path, lab) {
    let k = 0;
    n.c.forEach(x => {
      if (typeof x === 'string') out.push({ t: nx(x), at: ryui ? 'r' : 'c' + ci + '.' + (path.length ? path.join('.') : 'x'), lab: lab.join(' ') });
      else walk(x, path.concat(k++), lab.concat((x.n || '') + (/^第.+節$|^[Ⅰ-Ⅻ]+$/.test(x.n || '') ? '' : x.t || '')));
    });
  })(ch, [], [ch.p + ch.n]));
  return out;
}
const PX = { '基準': paraIndex(global.window.KIJUN_TEXT, false), '留意事項': paraIndex(global.window.KIJUN_RYUI, true) };
function places(en) {
  const src = en.src || '基準', X = PX[src];
  const ls = en.k === '鑑定評価報告書の必須記載事項' ? ['鑑定評価報告書には、少なくとも'] : en.d.split('\n');
  const hits = ls.map((x, li) => {
    const d = nx(x);
    for (const L of [d.length, 40, 30, 22, 16, 12, 9]) {
      if (L > d.length) continue;
      const h = d.slice(0, L);
      let m = li ? [] : X.filter(p => p.t.includes(nx(en.k) + 'とは' + h));
      if (!m.length) m = X.filter(p => p.t.includes(h));
      if (m.length) return { h: h.slice(0, 40), m };
    }
    return null;
  }).filter(Boolean);
  const out = []; let rest = hits;
  while (rest.length) {
    const key = p => p.at + '|' + p.lab, c = {};
    rest.forEach(x => new Set(x.m.map(key)).forEach(k => { c[k] = (c[k] || 0) + 1; }));
    const top = Math.max(...Object.values(c));
    const best = rest[0].m.map(key).concat(Object.keys(c)).find(k => c[k] === top);
    const got = rest.filter(x => x.m.some(p => key(p) === best));
    out.push([src + ' ' + best.split('|')[1], best.split('|')[0], got.map(x => x.h)]);
    rest = rest.filter(x => got.indexOf(x) < 0);
  }
  return en.t === 'list' ? out.slice(0, 1) : out;
}
rows.forEach(r => {
  const e = SRC[r.k], g = [];
  (e.pr ? places(SRC[e.pr[0]]).concat(places(SRC[e.pr[1]])) : places(e)).forEach(x => {
    const s = g.find(y => y[0] === x[0] && y[1] === x[1]);
    if (s) s[2] = s[2].concat(x[2]); else g.push(x);
  });
  if (!g.length) { console.error('基準の場所なし:', r.k); process.exit(1); }
  r.g = g.map(x => [x[0].replace(/、/g, '，'), x[1], x[2]]);
});

const body = rows.map((r, i) =>
  '{"k":' + JSON.stringify(r.k) + ',"p":' + JSON.stringify(r.p) + ',"c":' + JSON.stringify(r.c) +
  ',"s":' + JSON.stringify(r.s) + ',"q":' + JSON.stringify(r.q) + ',"o":' + r.o + ',"x":' + (i + 1) + ',"z":' + JSON.stringify(r.z) + ',"g":' + JSON.stringify(r.g) + '}'
).join(',\n');

const header =
`/* 自動生成ファイル — teigi-data.js の各用語が「不動産鑑定評価基準」のどの章・節に置かれているかの対応表。
   章・節の名前は checkbook-data.js（暗記チェックブック）と同じ表記にそろえてある。
   q ＝ 定義の原文が載っている暗記チェックブックの設問。空欄は，チェックブックに原文が無く
   基準の条文位置から割り当てたもの。x ＝ 基準の本文に定義が出てくる順（出題順）。
   g ＝ 基準アコーディオン（kijun.html）で開く場所 [表示名, 場所, 目印]。
   z ＝ 出典（本文が実際に載っている見出し）。
   o ＝ 記録番号（端末間の同期・共有リンクで使う。変えると記録がずれる）。手で編集しない。生成元: tools/gen-teigi-kijun.js */
window.TEIGI_KIJUN = [
`;
fs.writeFileSync(path.join(ROOT, 'teigi-kijun.js'), header + body + '\n];\n');
console.log('wrote', rows.length, 'rows');
const byq = rows.filter(r => r.q).length;
console.log('照合でQ特定:', byq, '/ 条文位置から割当:', rows.length - byq);
const g = {};
rows.forEach(r => { const key = r.p + ' | ' + r.c; g[key] = (g[key] || 0) + 1; });
Object.keys(g).forEach(key => console.log('  ' + key + ' : ' + g[key]));
