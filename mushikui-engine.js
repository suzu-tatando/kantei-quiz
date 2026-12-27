/* 虫食い（キーワード空欄化）エンジン
   checkbook-data.js の body（HTML）から，重要語を自動で空欄にする。
   - 辞書（teigi-data.js の用語＋下の EXTRA）に載る語を最優先で空欄にする
   - 残りは漢字・カタカナの連続（複合名詞）を候補にし，重要度の高い順に選ぶ
   - レベル（1=やさしい／2=ふつう／3=むずかしい）で空欄の量を変える
   - 同じ問題なら毎回同じ位置が空欄になる（乱数を使わない） */
(function(global){
"use strict";

/* ---------- 空欄にしても意味がない語（候補から除く） ---------- */
var STOP = ("場合 以下 以上 以外 以内 当該 前記 上記 下記 同様 通常 一般 必要 可能 不可 適切 適宜 "
+"適正 程度 内容 範囲 部分 関係 関連 対応 状況 状態 留意 考慮 存在 一定 具体的 相当 十分 充分 "
+"我々 全て 各々 多数 複数 同一 両者 三者 二者 自体 以来 結果 もの 事項 上述 次 等 他 "
+"他の 当初 現在 今日 昨日 明日 近時 今後 一方 他方 及 又 若 並 乃至").split(/\s+/);

/* ---------- 空欄にはできるが価値が低い語（点数を下げる） ---------- */
var SOFT = ("決定 判定 判断 把握 形成 影響 分析 検討 確認 確定 想定 設定 選択 適用 使用 活用 "
+"考量 反映 対象 期間 方法 手法 目的 有無 一致 将来 過去 観点 前提 表示 記載 明示 考察 "
+"場所 時期 時点 内外 性質 特性 条件 事情 資料 事例 費用 価格 土地 建物 地域 市場 権利 "
+"成立 変化 変動 増加 減少 上昇 下落 加算 控除 比較 把握 帰属 即応 付着 発生 取得 提供 "
+"要求 要請 必須 中心 周辺 全体 個別 標準 平均 水準 規模 構成 機能 効果 作用 傾向 方向 "
+"不動産 対象不動産 鑑定評価 賃料 敷地 当該 経験 保持 社会一般").split(/\s+/);

/* ---------- 辞書に足しておきたい語（teigi-data.js に無い／仮名を含む語） ---------- */
var EXTRA = ("効用 相対的稀少性 有効需要 貨幣額 経済価値 最有効使用 地域の特性 標準的使用 "
+"自然的 社会的 経済的 行政的 不動性 非移動性 永続性 不増性 個別性 非同質性 非代替性 "
+"用途の多様性 併合 分割 可変的 伸縮的 硬直的 固定的 地理的位置の固定性 "
+"利回り 元本 果実 正の相関関係 長期的 動態的 専門家 不動産鑑定士 鑑定評価額 "
+"現況 更地価格 底地価格 建付減価 増分価値 限定価格 特定価格 特殊価格 正常価格 "
+"試算価格 試算賃料 比準価格 積算価格 収益価格 原価法 取引事例比較法 収益還元法 "
+"直接還元法 ＤＣＦ法 開発法 配分法 割引率 還元利回り 期待利回り 必要諸経費等 "
+"実質賃料 支払賃料 継続賃料 新規賃料 正常賃料 限定賃料 差額配分法 利回り法 スライド法 "
+"賃貸事例比較法 積算法 収益分析法 基礎価格 時点修正 事情補正 地域要因 個別的要因 "
+"一般的要因 地域分析 個別分析 近隣地域 類似地域 同一需給圏 代替競争不動産 "
+"再調達原価 置換原価 減価修正 耐用年数 経済的残存耐用年数 観察減価法 物理的 機能的 経済的 "
+"純収益 復帰価格 運営純収益 総収益 総費用 空室等損失 貸倒れ損失 資本的支出 "
+"不動産鑑定評価基準 運用上の留意事項 鑑定評価報告書 価格時点 対象確定条件 調査範囲等条件 "
+"独立鑑定評価 部分鑑定評価 併合鑑定評価 分割鑑定評価 未竣工建物等鑑定評価 "
+"エンジニアリング・レポート 証券化対象不動産 依頼者 利害関係 専門職業家 "
+"実現性 合法性 効率的 競争力 市場参加者 需給 価格水準 規範性 検証 "
+"所有権 賃借権 借地権 底地 建付地 更地 貸家 区分所有建物 自用 "
+"有形的利用 権利関係 種別 類型 宅地 農地 林地 見込地 移行地 "
+"予測の原則 変動の原則 代替の原則 需要と供給の原則 競争の原則 均衡の原則 "
+"収益逓増及び逓減の原則 収益配分の原則 寄与の原則 適合の原則 最有効使用の原則 "
+"客観的 主観的 合理的 的確 公平妥当 誠実 不断の勉強と研鑽 判断力 "
+"試算価格又は試算賃料の調整 多面的 再吟味 単価 総額 比較考量 関連づけ").split(/\s+/);

/* ---------- 辞書を組み立てる ---------- */
var dictMap=null, dictList=null, maxDictLen=1;
function buildDict(){
  if(dictMap) return;
  dictMap={};
  var add=function(w,lv){
    w=String(w||"").trim();
    if(!w) return;
    /* 括弧つきの見出しは括弧の前も登録する（例：エンジニアリング・レポート（ＥＲ）） */
    var m=/^(.+?)[（(]/.exec(w);
    if(m) add(m[1],lv);
    if(w.length<2 || w.length>12) return;
    if(/[。、，．]/.test(w)) return;
    if(dictMap[w]===undefined || lv==="A") dictMap[w]=lv||"B";
  };
  (global.TEIGI_DATA||[]).forEach(function(t){ if(t&&t.k&&!t.li) add(t.k, t.was||t.lv); });
  EXTRA.forEach(function(w){ add(w,"A"); });
  dictList=Object.keys(dictMap);
  dictList.forEach(function(w){ if(w.length>maxDictLen) maxDictLen=w.length; });
}

/* ---------- 文字種 ---------- */
function isKanji(ch){ return /[々〇一-龥]/.test(ch); }
function isKata(ch){ return /[ァ-ヶー・]/.test(ch); }
function isAlnum(ch){ return /[0-9A-Za-z０-９Ａ-Ｚａ-ｚ]/.test(ch); }

var STOPSET={}, SOFTSET={};
STOP.forEach(function(w){STOPSET[w]=1});
SOFT.forEach(function(w){SOFTSET[w]=1});

/* 「及び」「又は」などの接続語の頭が混ざった連続を整える */
function trimRun(s){
  var prev=null;
  while(s!==prev){
    prev=s;
    if(s.length>1 && /[及又若並乃]$/.test(s)) s=s.slice(0,-1);
    if(s.length>1 && /^[及又若並乃]/.test(s)) s=s.slice(1);
    if(s.length>2 && /[等他]$/.test(s)) s=s.slice(0,-1);
    if(s.length>2 && /^(我々|各々|全て|以下|以上|当該|該当)/.test(s)) s=s.replace(/^(我々|各々|全て|以下|以上|当該|該当)/,"");
  }
  return s;
}

/* text 内の候補を列挙する（重なりなし・辞書優先） */
function candidatesIn(text){
  buildDict();
  var out=[], used=new Array(text.length+1).join("0").split("");
  var i, j, w;
  /* 1) 辞書（長い語から） */
  for(i=0;i<text.length;i++){
    if(used[i]==="1") continue;
    var hit=null;
    for(j=Math.min(maxDictLen, text.length-i); j>=2; j--){
      w=text.substr(i,j);
      if(dictMap[w]!==undefined){ hit=w; break; }
    }
    if(hit){
      var free=true;
      for(j=0;j<hit.length;j++) if(used[i+j]==="1") free=false;
      if(free){
        out.push({s:i, e:i+hit.length, str:hit, dict:true, lv:dictMap[hit]});
        for(j=0;j<hit.length;j++) used[i+j]="1";
        i+=hit.length-1;
      }
    }
  }
  /* 2) 漢字／カタカナ／英数字の連続 */
  var re=/[々〇一-龥]{2,}|[ァ-ヶー・]{2,}|[0-9A-Za-z０-９Ａ-Ｚａ-ｚ]{2,}/g, m;
  while((m=re.exec(text))){
    var s=m.index, e=s+m[0].length;
    var free=true;
    for(j=s;j<e;j++) if(used[j]==="1"){ free=false; break; }
    if(!free) continue;
    var str=m[0];
    /* 「利回り」など送り仮名を伴う語を拾う */
    if(/回$/.test(str) && text.charAt(e)==="り"){ str+="り"; e++; }
    var t=trimRun(str);
    if(t!==str){
      var off=str.indexOf(t);
      s+=off; e=s+t.length; str=t;
    }
    if(str.length<2) continue;
    if(STOPSET[str]) continue;
    out.push({s:s, e:e, str:str, dict:false, lv:null});
    for(j=s;j<e;j++) used[j]="1";
  }
  out.sort(function(a,b){return a.s-b.s});
  return out;
}

/* ---------- HTML を「タグ」と「文字」に分ける ---------- */
function splitHtml(html){
  var parts=[], re=/<[^>]+>/g, last=0, m;
  while((m=re.exec(html))){
    if(m.index>last) parts.push({tag:false, str:html.slice(last,m.index)});
    parts.push({tag:true, str:m[0]});
    last=m.index+m[0].length;
  }
  if(last<html.length) parts.push({tag:false, str:html.slice(last)});
  return parts;
}
function unesc(s){
  return s.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&");
}
function escAttr(s){
  return String(s).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

/* ---------- 出題頻度（珍しい語をやや優先する） ---------- */
var dfMap=null, dfTotal=0;
function buildDf(items){
  if(dfMap) return;
  dfMap={}; dfTotal=(items&&items.length)||0;
  (items||[]).forEach(function(c){
    var plain=unesc(String(c.body||"").replace(/<[^>]+>/g,""));
    var seen={};
    candidatesIn(plain).forEach(function(k){ seen[k.str]=1; });
    Object.keys(seen).forEach(function(w){ dfMap[w]=(dfMap[w]||0)+1; });
  });
}
function rarity(str){
  if(!dfMap || !dfTotal) return 0;
  var df=dfMap[str]||1;
  return (1-Math.min(1,df/dfTotal))*10;
}

var LEVELS={
  1:{ratio:0.10, gap:5, perPara:1.6, max:8},
  2:{ratio:0.17, gap:3, perPara:2.6, max:14},
  3:{ratio:0.28, gap:2, perPara:4.2, max:26}
};

/* ---------- 本体 ----------
   build(bodyHtml, {level, title, all}) -> {html, count, answers} */
function build(bodyHtml, opt){
  opt=opt||{};
  var L=LEVELS[opt.level]||LEVELS[2];
  if(opt.all) buildDf(opt.all);
  var title=String(opt.title||"");
  var parts=splitHtml(String(bodyHtml||""));

  /* 文字部分ごとに候補を集める */
  var segs=[], para=0, ustack=[], totalChars=0, paraLen={};
  parts.forEach(function(p,pi){
    if(p.tag){
      if(/^<p/i.test(p.str)) para++;
      if(/^<u/i.test(p.str)) ustack.push(/class="d"/.test(p.str)?"d":"s");
      else if(/^<\/u/i.test(p.str)) ustack.pop();
      return;
    }
    var plain=unesc(p.str);
    var u=ustack.length?ustack[ustack.length-1]:null;
    totalChars+=plain.length;
    paraLen[para]=(paraLen[para]||0)+plain.length;
    segs.push({pi:pi, para:para, u:u, plain:plain, raw:p.str, cands:candidatesIn(plain)});
  });

  /* 点数づけ */
  var all=[];
  segs.forEach(function(sg,si){
    sg.cands.forEach(function(c){
      var sc=0;
      if(c.dict) sc+=60+(c.lv==="A"?15:0);
      if(sg.u) sc+=12;
      sc+=Math.min(c.str.length,8)*4;
      if(SOFTSET[c.str]) sc-=45;
      if(title.indexOf(c.str)>=0) sc-=35;
      sc+=rarity(c.str);
      all.push({si:si, para:sg.para, s:c.s, e:c.e, str:c.str, score:sc});
    });
  });

  /* 選ぶ：点数の高い順。同じ語の繰り返しと，近すぎる空欄は避ける */
  var budget=Math.max(1, Math.round(totalChars*L.ratio));
  var paraQuota={};
  Object.keys(paraLen).forEach(function(k){
    paraQuota[k]=Math.max(1, Math.round(paraLen[k]/120*L.perPara*2));
  });
  var picked=[], usedChars=0, seenStr={}, byPara={};
  var order=all.slice().sort(function(a,b){
    if(b.score!==a.score) return b.score-a.score;
    if(a.si!==b.si) return a.si-b.si;
    return a.s-b.s;
  });
  function tooClose(c){
    for(var i=0;i<picked.length;i++){
      var p=picked[i];
      if(p.si!==c.si) continue;
      if(c.s - p.e < L.gap && p.s - c.e < L.gap) return true;
    }
    return false;
  }
  order.forEach(function(c){
    if(picked.length>=L.max) return;
    if(usedChars>=budget) return;
    var rep=seenStr[c.str]||0;
    if(rep>=2) return;
    if(rep && c.score-rep*25<0) return;
    if((byPara[c.para]||0)>=paraQuota[c.para]) return;
    if(tooClose(c)) return;
    picked.push(c);
    usedChars+=c.str.length;
    seenStr[c.str]=rep+1;
    byPara[c.para]=(byPara[c.para]||0)+1;
  });
  /* 1つも選べなかったときは一番点数の高いものを入れる */
  if(!picked.length && order.length) picked.push(order[0]);

  /* HTML を組み立てる */
  var bySeg={};
  picked.forEach(function(c){ (bySeg[c.si]=bySeg[c.si]||[]).push(c); });
  Object.keys(bySeg).forEach(function(k){ bySeg[k].sort(function(a,b){return a.s-b.s}); });

  var answers=[], n=0, out="";
  var segIdx=0;
  parts.forEach(function(p){
    if(p.tag){ out+=p.str; return; }
    var sg=segs[segIdx], list=bySeg[segIdx]||[];
    segIdx++;
    if(!list.length){ out+=p.str; return; }
    var plain=sg.plain, cur=0, buf="";
    list.forEach(function(c){
      buf+=escAttr(plain.slice(cur,c.s));
      buf+='<span class="blk" data-i="'+n+'" data-a="'+escAttr(c.str)+'" data-len="'+c.str.length+'">'
         + '<i class="ph">'+new Array(c.str.length+1).join("＿")+'</i>'
         + '<i class="an">'+escAttr(c.str)+'</i></span>';
      answers.push(c.str);
      n++;
      cur=c.e;
    });
    buf+=escAttr(plain.slice(cur));
    out+=buf;
  });
  return {html:out, count:n, answers:answers};
}

global.MUSHIKUI={ build:build, _candidates:candidatesIn };
})(typeof window!=="undefined"?window:global);
