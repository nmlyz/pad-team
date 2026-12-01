'use strict';
/* パズドラ テンプレ自動編成 - ロジック部 (pad_team.py の判定を移植) */

var ATTR_NAME = {1:'火',2:'水',3:'木',4:'光',5:'闇',7:'なし'};
var ATTR_COLOR = {1:'#e5484d',2:'#3e8fdd',3:'#46a758',4:'#d9a92c',5:'#8e6cc8',7:'#888'};

var TEMPLATES = [
  {rank:'SSS', name:'マグナード編成',
   members:['マグナード','キャンティ','ラピア','ヴォルケン','リップル','マグナード']},
  {rank:'SSS', name:'ハロウィンヴァルキリーCIEL編成',
   members:['黒崎一護','更木剣八','ユークス&ミヤ','ハロウィンユーピリス','ハロウィン赤ずきん','ハロウィンヴァルキリーCIEL']},
  {rank:'SSS', name:'猫猫編成',
   members:['猫猫','エリル','猫猫&壬氏','猫猫&壬氏','壬氏','ノスフェラード']},
  {rank:'SSS', name:'石田雨竜編成',
   members:['石田雨竜','四楓院夜一','卯ノ花烈','ハッシュヴァルト','朽木白哉','朽木白哉']},
  {rank:'SS', name:'ユイリン編成',
   members:['ユイリン','猫猫&子翠','キャンティ','ロッカ','美樹さやか','ユイリン']},
  {rank:'SS', name:'執事クロトビ編成',
   members:['執事クロトビ','日番谷冬獅郎','イズナ','インドラ','黒崎一護&井上織姫','執事クロトビ']},
  {rank:'SS', name:'ユニクス編成',
   members:['ユニクス','ユニクス','ユニクス','北条加蓮','猫猫&子翠','ハピハピツイン']},
  {rank:'SS', name:'巴マミ編成',
   members:['百江なぎさ','鹿目まどか','佐倉杏子','美樹さやか','暁美ほむら','巴マミ']}
];

var LEADER_TIERS = ['マグナード','ハロウィンヴァルキリーCIEL','猫猫','石田雨竜','黒崎一護',
  'ユイリン','執事クロトビ','ユニクス','巴マミ','猫猫&壬氏','ノスフェラード'];

var STRIP_WORDS = ['究極','転生','超転生','試練','極醒','超究極'];

function normalize(name){
  if(!name) return '';
  var n = String(name).replace(/[【（(].*?[】）)]/g, '');
  for(var i=0;i<STRIP_WORDS.length;i++) n = n.split(STRIP_WORDS[i]).join('');
  n = n.replace(/[\s　・\/／]/g, '').split('＆').join('&').split('.').join('');
  n = n.replace(/[Ａ-Ｚａ-ｚ０-９]/g, function(c){
    return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
  });
  return n.trim();
}

/* 出典サイトの略称表記 (ハロウィンロザリン等) を実名に寄せる緩い解決。
   接頭辞を落として末尾一致で探し、イベント/属性のヒントで絞る */
var LOOSE_PREFIXES = ['ハロウィン','クリスマス','バレンタイン','水着','学園','花嫁','正月',
                      '光','闇','火','水','木'];
function looseResolve(map, wantName){
  var hit = findInMap(map, wantName);
  if(hit) return hit;
  function endsWithPick(core, usedPrefix){
    if(core.length < 2) return null;
    var cands = [];
    map.forEach(function(v, key){
      if(key.length >= core.length && key.slice(-core.length) === core) cands.push(v);
    });
    if(!cands.length) return null;
    var filt = null;
    if(usedPrefix === 'ハロウィン') filt = cands.filter(function(v){ return v.name.indexOf('仮装祭') >= 0 || v.name.indexOf('ハロウィン') >= 0; });
    else if(usedPrefix === '水着') filt = cands.filter(function(v){ return v.name.indexOf('水着') >= 0 || v.name.indexOf('海中') >= 0 || v.name.indexOf('真夏') >= 0 || v.name.indexOf('渚') >= 0; });
    else if(usedPrefix === '花嫁') filt = cands.filter(function(v){ return v.name.indexOf('花嫁') >= 0; });
    else if(usedPrefix === '学園') filt = cands.filter(function(v){ return v.name.indexOf('学園') >= 0; });
    else if(usedPrefix === '正月') filt = cands.filter(function(v){ return v.name.indexOf('正月') >= 0; });
    else if(usedPrefix && '光闇火水木'.indexOf(usedPrefix) >= 0){
      var am = {'火':1,'水':2,'木':3,'光':4,'闇':5};
      filt = cands.filter(function(v){ return v.attr === am[usedPrefix]; });
    }
    if(filt && filt.length) cands = filt;
    cands.sort(function(x, y){ return y.rare - x.rare || y.no - x.no; });
    return cands[0];
  }
  var w = normalize(wantName);
  var direct = endsWithPick(w, '');
  if(direct) return direct;
  /* ペア表記 (A&B / AX B): 先頭要素を含み末尾要素で終わる名前 */
  var parts = w.split('&');
  if(parts.length === 2 && parts[0].length >= 2 && parts[1].length >= 2){
    var pc = [];
    map.forEach(function(v, key){
      if(key.indexOf(parts[0]) >= 0 &&
         key.slice(-parts[1].length) === parts[1]) pc.push(v);
    });
    if(pc.length){
      pc.sort(function(x, y){ return y.rare - x.rare || y.no - x.no; });
      return pc[0];
    }
  }
  var core = w, usedPrefix = '', changed = true;
  while(changed){
    changed = false;
    for(var i=0;i<LOOSE_PREFIXES.length;i++){
      var p = LOOSE_PREFIXES[i];
      if(core.indexOf(p) === 0 && core.length - p.length >= 2){
        usedPrefix = p; core = core.slice(p.length); changed = true; break;
      }
    }
  }
  if(core === w) return null;
  return endsWithPick(core, usedPrefix);
}

/* cards.json -> master {byId:Map, byName:Map(normalized->info)} */
function buildMaster(data){
  var byId = new Map(), byName = new Map();
  data.cards.forEach(function(c){
    var info = {no:c[0], name:c[1], attr:c[2], subAttr:c[3],
                series:data.series[c[4]] || '', rare:c[5], awk:c[6] || []};
    byId.set(info.no, info);
    var key = normalize(info.name);
    if(!byName.has(key)) byName.set(key, info);
  });
  return {byId:byId, byName:byName};
}

/* ownedIds {no:count} -> box Map(normalizedName -> info+count) */
function buildBox(ownedIds, master){
  var box = new Map();
  Object.keys(ownedIds).forEach(function(k){
    var cnt = ownedIds[k];
    if(!(cnt > 0)) return;
    var info = master.byId.get(Number(k));
    if(!info) return;
    var key = normalize(info.name);
    if(box.has(key)) box.get(key).count += cnt;
    else box.set(key, {no:info.no, name:info.name, series:info.series,
                       attr:info.attr, subAttr:info.subAttr, rare:info.rare, count:cnt,
                       awk:info.awk || []});
  });
  return box;
}

function findInMap(map, wantName){
  var wn = normalize(wantName);
  if(!wn) return null;
  if(map.has(wn)) return map.get(wn);
  if(wn.indexOf('&') >= 0) return null;
  var found = null;
  map.forEach(function(v, key){
    if(found) return;
    if(key.length >= 3 && wn.length >= 3 && (key.indexOf(wn) >= 0 || wn.indexOf(key) >= 0)) found = v;
  });
  return found;
}
function findOwned(box, wantName){ return findInMap(box, wantName); }
function findMaster(master, wantName){ return findInMap(master.byName, wantName); }

/* アイコン画像: 公式サムネイル (dl.padsv) — hash_keys は mno インデックス */
var ICONS = {};
function iconUrl(no){
  if(!no) return '';
  var mno = no >= 10000 ? no - 100 : no;
  var h = ICONS[mno];
  if(!h) return '';
  return 'https://dl.padsv.gungho.jp/thumbnail/m' + ('0000' + mno).slice(-5) + '_' + h + '.jpg';
}

/* テンプレ詳細 (出典サイト準拠): {テンプレ名: {assists, superAwakenings, substitutes, source}} */
var TPL_DETAILS = {};
function detailFor(t){ return TPL_DETAILS[t.name] || null; }
function detailList(detail, kind, memberName, preferSuffix){
  if(!detail || !detail[kind]) return null;
  var keys = Object.keys(detail[kind]);
  var i;
  if(preferSuffix){
    for(i=0;i<keys.length;i++){
      if(keys[i].indexOf(preferSuffix) >= 0 &&
         normalize(keys[i]) === normalize(memberName)) return detail[kind][keys[i]];
    }
  }
  for(i=0;i<keys.length;i++){
    if(normalize(keys[i]) === normalize(memberName)) return detail[kind][keys[i]];
  }
  return null;
}

function isMaterial(e){ return e.name.indexOf('希石') >= 0 || e.name.indexOf('たまドラ') >= 0; }

/* pad_team.py judge() の移植: [{ok,total,tpl,missing:[[name,lack]],subs:[text]}] */
function judge(box, master){
  var results = [];
  TEMPLATES.forEach(function(t){
    var need = {}, order = [];
    t.members.slice(0,5).forEach(function(n){
      if(!(n in need)){ need[n] = 0; order.push(n); }
      need[n]++;
    });
    var missing = [], ok = 0, usedKeys = new Set();
    order.forEach(function(n){
      var got = findOwned(box, n);
      var have = got ? got.count : 0;
      if(got) usedKeys.add(normalize(got.name));
      if(have >= need[n]) ok += need[n];
      else { ok += have; missing.push([n, need[n] - have]); }
    });
    var taken = new Set(usedKeys), subs = [];
    var detail = (typeof TPL_DETAILS !== 'undefined') ? TPL_DETAILS[t.name] : null;
    missing.forEach(function(pair){
      var name = pair[0];
      if(normalize(name) === normalize(t.members[0])) return;
      var sourced = detailList(detail, 'substitutes', name);
      if(sourced && sourced.length){
        var parts = sourced.slice(0, 6).map(function(sn){
          return sn + (looseResolve(box, sn) ? '（所持）' : '');
        });
        var srcLabel = (detail.subSrc && detail.subSrc[name]) || 'GameWith';
        subs.push(name + ' の代用（出典: ' + srcLabel + '）: ' + parts.join(' / '));
        return;
      }
      var minfo = findMaster(master, name);
      var cands = [];
      if(minfo){
        var pool = [];
        box.forEach(function(e, k){
          if(!taken.has(k) && e.count > 0 && !isMaterial(e)) pool.push(e);
        });
        var sameSeries = pool.filter(function(e){ return e.series && e.series === minfo.series; });
        sameSeries.sort(function(a,b){
          var am = (a.attr !== minfo.attr) ? 1 : 0, bm = (b.attr !== minfo.attr) ? 1 : 0;
          return am - bm || b.rare - a.rare;
        });
        var sameAttr = pool.filter(function(e){ return e.attr === minfo.attr; });
        sameAttr.sort(function(a,b){ return b.rare - a.rare; });
        sameSeries.forEach(function(e){
          if(cands.length >= 3) return;
          cands.push(e.name + '(同シリーズ)'); taken.add(normalize(e.name));
        });
        sameAttr.forEach(function(e){
          if(cands.length >= 3) return;
          if(!taken.has(normalize(e.name))){ cands.push(e.name + '(同属性)'); taken.add(normalize(e.name)); }
        });
      }
      if(cands.length) subs.push(name + ' の代用: ' + cands.slice(0,3).join(' / '));
    });
    results.push({ok:ok, total:5, tpl:t, missing:missing, subs:subs});
  });
  results.sort(function(a,b){ return b.ok - a.ok; });
  return results;
}

/* 代用候補ランキングの中身: 出典サイトの代用 (記事の掲載順) → 自動選出 (同シリーズ→同属性) */
function subRankItems(box, master, t, wantName){
  var detail = detailFor(t);
  var items = [], seen = new Set();
  var sourced = detailList(detail, 'substitutes', wantName) || [];
  sourced.forEach(function(sn){
    var key = normalize(sn);
    if(seen.has(key)) return;
    seen.add(key);
    var mi = looseResolve(master.byName, sn);
    items.push({name:sn, no:mi ? mi.no : null,
                owned:!!looseResolve(box, sn), src:'GameWith'});
  });
  var minfo = findMaster(master, wantName);
  if(minfo && box){
    var memberNames = new Set();
    t.members.forEach(function(mn){
      var mm = findMaster(master, mn);
      if(mm) memberNames.add(normalize(mm.name));
    });
    var pool = [];
    box.forEach(function(e, k){
      if(memberNames.has(k) || isMaterial(e) || seen.has(k)) return;
      pool.push(e);
    });
    var ss = pool.filter(function(e){ return e.series && e.series === minfo.series; });
    ss.sort(function(a, b){
      var am = (a.attr !== minfo.attr) ? 1 : 0, bm = (b.attr !== minfo.attr) ? 1 : 0;
      return am - bm || b.rare - a.rare;
    });
    var sa = pool.filter(function(e){
      return e.attr === minfo.attr && !(e.series && e.series === minfo.series);
    });
    sa.sort(function(a, b){ return b.rare - a.rare; });
    ss.concat(sa).slice(0, 5).forEach(function(e){
      items.push({name:e.name, no:e.no, owned:true, src:'自動選出'});
    });
  }
  return items;
}

/* 自動編成: リーダー所持が前提。サブは所持→代用(同シリーズ/同属性)の順で埋める */
function buildAutoTeam(box, master, t, ownedIds){
  var remaining = new Map();
  box.forEach(function(e, k){ remaining.set(k, e.count); });
  /* No単位の残数 (アシストの形態別所持判定用)。ownedIds があるときだけ使う */
  var noRem = null;
  if(ownedIds){
    noRem = new Map();
    Object.keys(ownedIds).forEach(function(k){
      if(ownedIds[k] > 0) noRem.set(Number(k), ownedIds[k]);
    });
  }
  function takeNo(no){
    if(noRem && no && (noRem.get(no) || 0) > 0) noRem.set(no, noRem.get(no) - 1);
  }
  function takeOriginal(wantName){
    var got = findOwned(box, wantName);
    if(!got) return null;
    var key = normalize(got.name);
    if((remaining.get(key) || 0) <= 0) return null;
    remaining.set(key, remaining.get(key) - 1);
    takeNo(got.no);
    return got;
  }
  function pickSubstitute(wantName){
    var detail = detailFor(t);
    var sourced = detailList(detail, 'substitutes', wantName);
    if(sourced){
      for(var si=0; si<sourced.length; si++){
        var sg = looseResolve(box, sourced[si]);
        if(sg && (remaining.get(normalize(sg.name)) || 0) > 0){
          remaining.set(normalize(sg.name), remaining.get(normalize(sg.name)) - 1);
          takeNo(sg.no);
          return sg;
        }
      }
    }
    var minfo = findMaster(master, wantName);
    if(!minfo) return null;
    var pool = [];
    box.forEach(function(e, k){
      if((remaining.get(k) || 0) > 0 && !isMaterial(e)) pool.push(e);
    });
    var groups = [
      pool.filter(function(e){ return e.series && e.series === minfo.series && e.attr === minfo.attr; }),
      pool.filter(function(e){ return e.series && e.series === minfo.series; }),
      pool.filter(function(e){ return e.attr === minfo.attr; })
    ];
    for(var g=0; g<groups.length; g++){
      if(!groups[g].length) continue;
      groups[g].sort(function(a,b){ return b.rare - a.rare || b.no - a.no; });
      var pick = groups[g][0];
      remaining.set(normalize(pick.name), remaining.get(normalize(pick.name)) - 1);
      takeNo(pick.no);
      return pick;
    }
    return null;
  }
  var leaderWant = t.members[0];
  var leader = takeOriginal(leaderWant);
  var slots = [{slot:'L', want:leaderWant, assigned:leader, kind:leader ? 'own' : 'none'}];
  var i;
  for(i=1;i<5;i++){
    var own = takeOriginal(t.members[i]);
    slots.push({slot:'S', want:t.members[i], assigned:own, kind:own ? 'own' : 'none'});
  }
  /* 1体しかいないキャラを2枠で使う場合: 2枠目に dup フラグ (代用で埋まっても残す) */
  slots.forEach(function(s){
    if(s.kind === 'none' && findOwned(box, s.want)) s.dup = true;
  });
  if(leader){
    for(i=1;i<5;i++){
      if(slots[i].kind === 'none'){
        var sub = pickSubstitute(slots[i].want);
        if(sub){ slots[i].assigned = sub; slots[i].kind = 'sub'; }
      }
    }
  }
  var ownCount = slots.filter(function(s){ return s.kind === 'own'; }).length;
  var filled = slots.filter(function(s){ return s.kind !== 'none'; }).length;
  /* アシスト: 出典の指定があれば所持判定し、不足なら代用候補 (覚醒の重なり+同属性) を出す。
     同じアシストを複数枠で使う場合は所持数で消費する (1体を2枠に付けられない) */
  var usedNames = new Set();
  slots.forEach(function(s){ if(s.assigned) usedNames.add(normalize(s.assigned.name)); });
  var assistRemaining = new Map();
  box.forEach(function(e, k){ assistRemaining.set(k, e.count); });
  function assistPlan(idx, wantName, isFriend){
    var detail = detailFor(t);
    var key = (detail && detail.slotKeys) ? detail.slotKeys[idx] : null;
    var sinfo = (key && detail.slotInfo) ? detail.slotInfo[key] : null;
    var spec = key ? (detail.assists || {})[key]
                   : detailList(detail, 'assists', wantName, isFriend ? '助っ人' : null);
    if(!spec && !sinfo) return null;
    if(!spec) spec = sinfo.assistFormal;
    var specInfo = (sinfo && sinfo.assistNo && master.byId.get(sinfo.assistNo)) ||
                   looseResolve(master.byName, spec);
    var owned = false, groupReady = false, exhausted = false;
    if(sinfo && noRem){
      /* 形態 (No) 単位で判定: その形態を持っているか / 同キャラの別形態で進化用意できるか */
      var ano = sinfo.assistNo;
      if((noRem.get(ano) || 0) > 0){
        owned = true;
        noRem.set(ano, noRem.get(ano) - 1);
      } else if((ownedIds[ano] || 0) > 0){
        exhausted = true;
      }
      if(!owned && !exhausted && sinfo.group){
        for(var gi=0; gi<sinfo.group.length; gi++){
          var gno = sinfo.group[gi];
          if(gno !== ano && (noRem.get(gno) || 0) > 0){
            groupReady = true;
            noRem.set(gno, noRem.get(gno) - 1);
            break;
          }
        }
      }
    } else {
      var ownEntry = looseResolve(box, spec);
      if(ownEntry){
        var okey = normalize(ownEntry.name);
        if((assistRemaining.get(okey) || 0) > 0){
          owned = true;
          assistRemaining.set(okey, assistRemaining.get(okey) - 1);
        }
      }
      exhausted = !!ownEntry && !owned;
    }
    var plan = {spec:spec, specNo:specInfo ? specInfo.no : null, owned:owned,
                groupReady:groupReady, exhausted:exhausted,
                formal:sinfo ? sinfo.assistFormal : null,
                form:sinfo ? sinfo.assistForm : null, cands:[]};
    if(!owned && !groupReady && specInfo){
      var specAwk = {};
      (specInfo.awk || []).forEach(function(x){ specAwk[x] = 1; });
      var pool = [];
      box.forEach(function(e, k){
        if(usedNames.has(k) || isMaterial(e) || !(e.count > 0)) return;
        var ov = 0;
        (e.awk || []).forEach(function(x){ if(specAwk[x]) ov++; });
        if(ov === 0 && e.attr !== specInfo.attr) return;
        var score = ov * 10 + (e.attr === specInfo.attr ? 3 : 0) +
                    Math.min((e.awk || []).length, 9);
        pool.push({e:e, score:score});
      });
      pool.sort(function(a, b){ return b.score - a.score || b.e.rare - a.e.rare; });
      plan.cands = pool.slice(0, 3).map(function(p){ return p.e; });
    }
    return plan;
  }
  var assists = slots.map(function(s, i){ return assistPlan(i, s.want, false); });
  var friendAssist = assistPlan(5, t.members[5], true);
  return {possible: !!leader, slots:slots, friend:t.members[5], ownCount:ownCount,
          filled:filled, assists:assists, friendAssist:friendAssist};
}

/* 取り込み入力のパース: HTML(user_cards) / JSON({no:count}) / user_box形式 / 配列 */
function parseBoxInput(text){
  if(!text) return null;
  var m = text.match(/let user_cards = \[([^\]]*)\];/);
  if(m){
    var out = {};
    m[1].split(',').forEach(function(x, i){
      var v = parseInt(x, 10);
      if(v > 0) out[i] = v;
    });
    return out;
  }
  try {
    var j = JSON.parse(text);
    if(Array.isArray(j)){
      var o1 = {};
      j.forEach(function(v, i){ if(v > 0) o1[i] = v; });
      return o1;
    }
    if(j && typeof j === 'object'){
      var keys = Object.keys(j);
      if(!keys.length) return null;
      var first = j[keys[0]];
      var o2 = {};
      if(typeof first === 'number'){
        keys.forEach(function(k){ if(j[k] > 0) o2[k] = j[k]; });
        return o2;
      }
      if(first && typeof first === 'object' && 'no' in first){
        keys.forEach(function(k){
          var e = j[k];
          if(e && e.no != null && e.count > 0) o2[e.no] = (o2[e.no] || 0) + e.count;
        });
        return o2;
      }
    }
  } catch(e) { /* fallthrough */ }
  return null;
}

/* ID変換: フレンドIDは内部IDの桁並べ替え (実データ2ペアで検証済み) */
var ID_PERM = [0, 4, 8, 5, 2, 7, 1, 3, 6];
function isIdStr(s){ return /^[0-9]{9}$/.test(String(s || '')); }
function toFriendId(pid){
  if(!isIdStr(pid)) return null;
  var s = String(pid), out = '';
  for(var i=0;i<9;i++) out += s[ID_PERM[i]];
  return out;
}
function toPid(fr){
  if(!isIdStr(fr)) return null;
  var s = String(fr), out = ['','','','','','','','',''];
  for(var i=0;i<9;i++) out[ID_PERM[i]] = s[i];
  return out.join('');
}

/* 連結JSON (login応答 + get_player_data応答など) を分割してパース */
function splitJsonObjects(text){
  var objs = [], depth = 0, start = -1, inStr = false, escCh = false;
  for(var i=0;i<text.length;i++){
    var c = text[i];
    if(inStr){
      if(escCh) escCh = false;
      else if(c === '\\') escCh = true;
      else if(c === '"') inStr = false;
      continue;
    }
    if(c === '"'){ if(depth > 0) inStr = true; continue; }
    if(c === '{'){ if(depth === 0) start = i; depth++; }
    else if(c === '}'){
      depth--;
      if(depth === 0 && start >= 0){
        try { objs.push(JSON.parse(text.slice(start, i + 1))); } catch(e) {}
        start = -1;
      }
    }
  }
  return objs;
}

/* get_player_data の friends 要素を構造化する
   entry: [?, pid, 名前, ランク, ?, 最終ログイン(YYMMDDHHMMSS), ...,
           以後15要素ごとに (リーダー8要素 + アシスト7要素) x4 ] */
function parseFriendEntry(e){
  if(!Array.isArray(e) || e.length < 12) return null;
  var leaders = [];
  for(var k=0;k<4;k++){
    var base = 12 + k * 15;
    var no = e[base];
    if(!(no > 0)) continue;
    var aNo = e[base + 8];
    leaders.push({no:no, lv:e[base + 1],
                  assistNo:(aNo > 0 ? aNo : null),
                  assistLv:(aNo > 0 ? e[base + 10] : null)});
  }
  return {pid:e[1], name:e[2], rank:e[3], lastLogin:e[5], leaders:leaders};
}

function parsePlayerData(text){
  if(!text) return null;
  var objs = splitJsonObjects(text), ownPid = null, friends = null;
  objs.forEach(function(o){
    if(o && o.id && o.sid) ownPid = String(o.id);
    if(o && Array.isArray(o.friends)){
      friends = o.friends.map(parseFriendEntry).filter(function(f){ return !!(f && f.pid); });
    }
  });
  if(!friends) return null;
  return {ownPid:ownPid, friends:friends};
}

function formatLastLogin(s){
  if(!s || String(s).length < 12) return '';
  var t = String(s);
  return '20' + t.slice(0,2) + '/' + t.slice(2,4) + '/' + t.slice(4,6) +
         ' ' + t.slice(6,8) + ':' + t.slice(8,10);
}

if(typeof module !== 'undefined' && module.exports){
  module.exports = {normalize:normalize, buildMaster:buildMaster, buildBox:buildBox,
    findOwned:findOwned, findMaster:findMaster, judge:judge, buildAutoTeam:buildAutoTeam,
    parseBoxInput:parseBoxInput, TEMPLATES:TEMPLATES, LEADER_TIERS:LEADER_TIERS,
    toFriendId:toFriendId, toPid:toPid, isIdStr:isIdStr,
    parsePlayerData:parsePlayerData, formatLastLogin:formatLastLogin, ID_PERM:ID_PERM,
    ICONS:ICONS, TPL_DETAILS:TPL_DETAILS, iconUrl:iconUrl, detailList:detailList,
    looseResolve:looseResolve, subRankItems:subRankItems};
}

/* ---------------- UI部 (ブラウザのみ) ---------------- */
if(typeof document !== 'undefined'){
  var LS_KEY = 'padteam_box_v1';
  var master = null, box = null;
  var ownedIdsRaw = null, boxFetchedAt = '';

  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }

  function setStatus(msg, isErr){
    var s = el('boxStatus');
    s.textContent = msg;
    s.className = 'status' + (isErr ? ' err' : '');
  }

  function saveBox(ownedIds){
    try { localStorage.setItem(LS_KEY, JSON.stringify(ownedIds)); } catch(e) {}
  }
  function loadSavedBox(){
    try {
      var t = localStorage.getItem(LS_KEY);
      return t ? JSON.parse(t) : null;
    } catch(e) { return null; }
  }

  function applyBox(ownedIds, sourceLabel, fetchedAt){
    box = buildBox(ownedIds, master);
    ownedIdsRaw = ownedIds;
    if(fetchedAt) boxFetchedAt = fetchedAt;
    saveBox(ownedIds);
    var kinds = box.size, total = 0;
    box.forEach(function(e){ total += e.count; });
    setStatus(sourceLabel + '： 所持 ' + kinds + '種 / ' + total + '体を取り込みました', false);
    renderAll();
  }

  function iconImg(no){
    var u = iconUrl(no);
    return u ? '<img class="icon" src="' + u + '" loading="lazy" alt="">' : '';
  }

  function chipHtml(entry, tagText, cls, slotLabel){
    var dot = '<span class="dot" style="background:' + ATTR_COLOR[entry.attr] + '"></span>';
    var slot = slotLabel ? '<span class="slot">' + slotLabel + '</span>' : '';
    var tag = tagText ? '<span class="tag">' + esc(tagText) + '</span>' : '';
    return '<span class="chip ' + cls + '">' + dot + slot + iconImg(entry.no) + esc(entry.name) + tag + '</span>';
  }

  /* テンプレ1枠分: 本体+アシスト+超覚醒 (出典サイトの指定があれば) */
  /* 代用候補ランキング表示: 計算は共有スコープの subRankItems */
  function rankedSubs(t, wantName, assignedName){
    var items = subRankItems(box, master, t, wantName);
    if(!items.length) return '';
    var rows = items.slice(0, 8).map(function(it, i){
      var use = assignedName && normalize(it.name) === normalize(assignedName);
      return '<div class="srow"><span class="rk">' + (i + 1) + '</span>' + iconImg(it.no) +
        '<span class="sname">' + esc(it.name) + '</span>' +
        (use ? '<span class="stag use">採用中</span>' : '') +
        '<span class="stag ' + (it.owned ? 'ok' : 'ng') + '">' + (it.owned ? '所持' : '不足') + '</span>' +
        '<span class="stag src">' + it.src + '</span></div>';
    }).join('');
    return '<div class="subrank"><div class="phead">' + esc(wantName) + ' の代用候補（サブ）</div>' + rows + '</div>';
  }

  function unitHtml(t, slotLabel, wantName, assigned, kind, plan, dupFlag, sd){
    var detail = detailFor(t);
    var info = assigned || (sd && sd.memberNo && master.byId.get(sd.memberNo)) ||
               findMaster(master, wantName) || {name:wantName, attr:7};
    var tag, cls;
    if(slotLabel === 'F'){ tag = 'フレンド'; cls = ''; }
    else if(kind === 'own'){ tag = '所持'; cls = 'own'; }
    else if(kind === 'sub'){ tag = dupFlag ? '代用（1体のみ）' : wantName + 'の代用'; cls = 'subst'; }
    else { tag = dupFlag ? '1体のみ（不足）' : '不足'; cls = 'miss'; }
    /* サブの代用: そのキャラのアイコン+名前をタップで開く (パネルはキャラ行の直下) */
    var mPanel = (slotLabel === 'S' && kind !== 'own')
      ? rankedSubs(t, wantName, assigned ? assigned.name : null) : '';
    var canM = !!mPanel;
    var h = '<div class="unit ' + cls + '"><div class="urow">' +
      (slotLabel ? '<span class="slot">' + slotLabel + '</span>' : '');
    if(canM){
      h += '<span class="tap" onclick="var u=this.closest(\'.unit\');u.classList.toggle(\'openM\');u.classList.toggle(\'open\')">' +
        iconImg(info.no) + '<span class="mname">' + esc(info.name) + '</span></span>' +
        '<span class="thint">代用▼</span>';
    } else {
      h += iconImg(info.no) + '<span class="mname">' + esc(info.name) + '</span>';
    }
    h += '<span class="tag">' + esc(tag) + '</span></div>';
    if(mPanel) h += mPanel;
    var aName = plan ? (plan.formal || plan.spec) : detailList(detail, 'assists', wantName, slotLabel === 'F' ? '助っ人' : null);
    if(aName){
      var aInfo = (plan && plan.specNo && master.byId.get(plan.specNo)) || findMaster(master, aName);
      var aOwn = plan ? plan.owned : (box ? !!findOwned(box, aName) : false);
      var aTag = aOwn ? '所持' : ((plan && plan.groupReady) ? '進化で用意可' :
                 ((plan && plan.exhausted) ? '不足（1体のみ）' : '不足'));
      var aCls = aOwn ? 'ok' : ((plan && plan.groupReady) ? 'mid' : 'ng');
      var formLabel = plan && plan.form ? {equip:'アシスト進化', assistonly:'アシスト専用',
                        base:'そのまま', evo:'進化形'}[plan.form] : null;
      var formHtml = formLabel ? '<span class="ftag">' + formLabel + '</span>' : '';
      /* アシストの代用: アシストのアイコンをタップで開く (フレンド枠は付け替え不可なので出さない) */
      var canA = !!(plan && !plan.owned && plan.cands.length && slotLabel !== 'F');
      h += '<div class="arow">';
      if(canA){
        h += '<span class="tap" onclick="this.closest(\'.unit\').classList.toggle(\'openA\')">' +
          iconImg(aInfo ? aInfo.no : null) + '<span>アシスト: ' + esc(aName) + '</span></span>' +
          '<span class="thint">代用▼</span>';
      } else {
        h += iconImg(aInfo ? aInfo.no : null) + '<span>アシスト: ' + esc(aName) + '</span>';
      }
      h += formHtml;
      h += '<span class="atag ' + aCls + '">' + aTag + '</span></div>';
      if(canA){
        h += '<div class="arank"><div class="phead">アシストの代用候補</div>' + plan.cands.map(function(e, i){
          return '<div class="srow"><span class="rk">' + (i + 1) + '</span>' + iconImg(e.no) +
            '<span class="sname">' + esc(e.name) + '</span>' +
            '<span class="stag ok">所持</span></div>';
        }).join('') + '</div>';
      }
    }
    var sa = (sd && sd.sa) || detailList(detail, 'superAwakenings', wantName);
    if(sa) h += '<div class="sarow">超覚醒: ' + esc(sa) + '</div>';
    if(sd && sd.latents && sd.latents.length){
      h += '<div class="latrow">潜在: ' + sd.latents.map(function(L){
        return esc(L.name) + (L.count > 1 ? '×' + L.count : '');
      }).join(' / ') + '</div>';
    }
    return h + '</div>';
  }

  function renderAll(){
    if(!box) return;
    /* リーダー */
    var leaders = [];
    LEADER_TIERS.forEach(function(ln){
      var got = findOwned(box, ln);
      if(got) leaders.push(got);
    });
    var ls = el('leaderSection'), ll = el('leaderList');
    if(leaders.length){
      ls.classList.remove('hidden');
      ll.innerHTML = leaders.map(function(e){
        return chipHtml(e, 'x' + e.count, 'own', '');
      }).join('');
    } else {
      ls.classList.remove('hidden');
      ll.innerHTML = '<span class="muted">テンプレ対象リーダーの所持なし</span>';
    }
    /* テンプレ */
    el('tplSection').classList.remove('hidden');
    var results = judge(box, master);
    el('tplList').innerHTML = results.map(function(r){
      var t = r.tpl;
      var team = buildAutoTeam(box, master, t, ownedIdsRaw);
      var pct = Math.round(r.ok / r.total * 100);
      var head = '<div class="tpl"><div class="tpl-head">' +
        '<span class="rank' + (t.rank === 'SS' ? ' ss' : '') + '">' + t.rank + '</span>' +
        '<span class="tpl-name">' + esc(t.name) + '</span>' +
        '<span class="score' + (r.ok === r.total ? ' full' : '') + '">' + r.ok + '/' + r.total + '</span></div>' +
        '<div class="bar"><i class="' + (r.ok === r.total ? 'full' : '') + '" style="width:' + pct + '%"></i></div>';
      var detSd = detailFor(t);
      function slotSd(idx){
        if(!detSd || !detSd.slotKeys) return null;
        var k = detSd.slotKeys[idx];
        return (k && detSd.slotInfo) ? (detSd.slotInfo[k] || null) : null;
      }
      var units = team.slots.map(function(s, i){
        return unitHtml(t, s.slot, s.want, s.assigned, s.kind, team.assists ? team.assists[i] : null, s.dup, slotSd(i));
      });
      units.push(unitHtml(t, 'F', team.friend, findMaster(master, team.friend), 'friend', team.friendAssist || null, false, slotSd(5)));
      var body = '<div class="teamlabel">自動編成（L＋サブ4＋F）</div><div class="members">' + units.join('') + '</div>';
      var notes = '';
      if(!team.possible) notes += '<p class="note"><span class="warn">リーダー（' + esc(t.members[0]) + '）が不在</span>のため、この編成は組めません。</p>';
      else if(r.ok === r.total) notes += '<p class="note"><b>★ テンプレ通りそのまま組めます</b></p>';
      else if(team.filled === 5) notes += '<p class="note">代用込みで5枠すべて埋まります（本物 ' + team.ownCount + '/5）。</p>';
      if(r.missing.length){
        notes += '<p class="note">不足： ' + r.missing.map(function(p){
          return esc(p[0]) + '（あと' + p[1] + '）'; }).join('、') + '</p>';
      }
      var detB = detailFor(t);
      if(detB && detB.badges && detB.badges.length){
        notes += '<p class="note">覚醒バッジ（GameWith）: ' + detB.badges.map(esc).join(' / ') + '</p>';
      }
      r.subs.forEach(function(s){ notes += '<p class="note">' + esc(s) + '</p>'; });
      var detG8 = detailFor(t);
      if(detG8 && detG8.g8subs && detG8.g8subs.length){
        notes += '<p class="note">Game8の編成サブ（別ビルド）: ' + detG8.g8subs.map(esc).join(' / ') + '</p>';
      }
      var det = detailFor(t);
      if(det && (det.source || det.sourceG8)){
        var links = [];
        if(det.source) links.push('<a href="' + esc(det.source) + '" target="_blank" rel="noopener" style="color:var(--accent)">GameWith テンプレ記事</a>');
        if(det.sourceG8) links.push('<a href="' + esc(det.sourceG8) + '" target="_blank" rel="noopener" style="color:var(--accent)">Game8 編成記事</a>');
        notes += '<p class="note">編成・代用・アシストの出典: ' + links.join(' / ') + '</p>';
      }
      return head + body + notes + '</div>';
    }).join('');
  }

  /* ---------------- フレンド情報 ---------------- */
  var LS_FRIENDS = 'padteam_friends_v1';
  var friendsData = null;

  function saveFriends(){
    try { localStorage.setItem(LS_FRIENDS, JSON.stringify(friendsData)); } catch(e) {}
  }
  function loadSavedFriends(){
    try {
      var t = localStorage.getItem(LS_FRIENDS);
      return t ? JSON.parse(t) : null;
    } catch(e) { return null; }
  }
  function friendByPid(pid){
    if(!friendsData) return null;
    var found = null;
    friendsData.friends.forEach(function(f){
      if(String(f.pid) === String(pid)) found = f;
    });
    return found;
  }
  function monsterLabel(no, lv){
    var info = master ? master.byId.get(no) : null;
    return (info ? info.name : ('No.' + no)) + (lv ? ' Lv' + lv : '');
  }
  function showFriend(f){
    var d = el('friendDetail');
    if(!f){
      d.innerHTML = '<span class="muted">フレンド一覧に見つかりませんでした</span>';
      return;
    }
    var html = '<p class="note"><b>' + esc(f.name) + '</b>（ランク ' + f.rank + '）<br>' +
      'フレンドID: <b>' + (toFriendId(String(f.pid)) || '-') + '</b> / 内部ID: ' + f.pid + '<br>' +
      '最終ログイン: ' + esc(formatLastLogin(f.lastLogin)) + '</p>';
    if(f.leaders && f.leaders.length){
      html += '<div class="teamlabel">リーダー（フレンド情報で見える範囲）</div><div class="members">';
      html += f.leaders.map(function(L, i){
        var info = master ? master.byId.get(L.no) : null;
        var tag = '';
        if(info){
          LEADER_TIERS.forEach(function(t){
            if(normalize(t) === normalize(info.name)) tag = '環境リーダー';
          });
        }
        var label = monsterLabel(L.no, L.lv) +
          (L.assistNo ? '（アシスト: ' + monsterLabel(L.assistNo, L.assistLv) + '）' : '');
        return chipHtml({name:label, no:L.no, attr:info ? info.attr : 7}, tag, 'own', 'L' + (i + 1));
      }).join('');
      html += '</div>';
    }
    html += '<p class="note">※相手のボックスは本人のセッションがないと見られません。</p>';
    d.innerHTML = html;
  }
  function renderFriendList(){
    var wrap = el('friendList');
    if(!wrap) return;
    if(!friendsData){ wrap.innerHTML = ''; return; }
    var fs = friendsData.friends.slice().sort(function(a, b){ return b.rank - a.rank; });
    wrap.innerHTML = '<div class="teamlabel">フレンド ' + fs.length + '人（ランク順・タップで詳細）</div>' +
      fs.map(function(f){
        return '<div class="frow" data-pid="' + f.pid + '"><b>' + esc(f.name) + '</b>' +
          '<span class="muted"> ランク' + f.rank + ' / ID ' + (toFriendId(String(f.pid)) || '') + '</span></div>';
      }).join('');
    Array.prototype.forEach.call(wrap.querySelectorAll('.frow'), function(row){
      row.addEventListener('click', function(){
        showFriend(friendByPid(row.getAttribute('data-pid')));
      });
    });
  }
  function doIdConvert(){
    var v = el('idInput').value.trim();
    var out = el('idResult');
    if(!isIdStr(v)){
      out.innerHTML = '<span class="muted">9桁の数字を入れてください</span>';
      return;
    }
    var html = '内部ID <b>' + v + '</b> → フレンドID <b>' + toFriendId(v) + '</b><br>' +
               'フレンドID <b>' + v + '</b> → 内部ID <b>' + toPid(v) + '</b>';
    if(friendsData && friendsData.ownPid &&
       (v === friendsData.ownPid || v === toFriendId(friendsData.ownPid))){
      html += '<br>これはあなた本人のIDです（ボックスは上の取り込み分が使えます）。';
    } else if(friendsData){
      var f = friendByPid(toPid(v));
      if(f) html += '<br>フレンドIDの相手は「' + esc(f.name) + '」（ランク' + f.rank + '）。下のフレンド情報に詳細が出ます。';
    }
    out.innerHTML = html;
    var f2 = friendsData ? (friendByPid(toPid(v)) || friendByPid(v)) : null;
    if(f2) showFriend(f2);
  }
  function doFriendSearch(){
    var v = el('friendSearchInput').value.trim();
    if(!friendsData){
      el('friendDetail').innerHTML = '<span class="muted">先にプレイヤーデータを取り込んでください</span>';
      return;
    }
    var f = null;
    if(isIdStr(v)) f = friendByPid(toPid(v)) || friendByPid(v);
    if(!f && v){
      friendsData.friends.forEach(function(x){
        if(!f && x.name && x.name.indexOf(v) >= 0) f = x;
      });
    }
    showFriend(f);
  }

  document.addEventListener('DOMContentLoaded', function(){
    setStatus('読み込み中…', false);
    fetch('data/cards.json', {cache:'no-store'}).then(function(r){ return r.json(); }).then(function(data){
      master = buildMaster(data);
      fetch('data/icons.json', {cache:'no-store'}).then(function(r){ return r.json(); }).then(function(ic){
        Object.keys(ic).forEach(function(k){ ICONS[k] = ic[k]; });
        if(box) renderAll();
      }).catch(function(){});
      fetch('data/templates.json', {cache:'no-store'}).then(function(r){ return r.json(); }).then(function(tj){
        Object.keys(tj || {}).forEach(function(k){ TPL_DETAILS[k] = tj[k]; });
        if(box) renderAll();
      }).catch(function(){});
      fetch('data/box.json', {cache:'no-store'}).then(function(r){
        if(!r.ok) throw new Error('nf');
        return r.json();
      }).then(function(bj){
        applyBox(bj.owned || bj, 'ボックス（' + (bj.fetchedAt || '') + ' 取得）', bj.fetchedAt || '');
      }).catch(function(){
        var saved = loadSavedBox();
        if(saved && Object.keys(saved).length) applyBox(saved, '保存済みボックス');
        else setStatus('ボックスデータがまだありません。', true);
      });
      fetch('data/friends.json', {cache:'no-store'}).then(function(r){
        if(!r.ok) throw new Error('nf');
        return r.json();
      }).then(function(fj){
        friendsData = {ownPid: fj.ownPid, friends: fj.friends};
        el('friendStatus').textContent = 'フレンド情報は ' + (fj.fetchedAt || '') + ' 取得分です';
        renderFriendList();
      }).catch(function(){
        friendsData = loadSavedFriends();
        if(friendsData) renderFriendList();
      });
    }).catch(function(){
      setStatus('マスターデータの読み込みに失敗しました。通信環境を確認してください。', true);
    });

    function doSearch(){
      if(!master) return;
      var q = el('searchInput').value.trim();
      var out = el('searchResult');
      if(!q){ out.innerHTML = ''; return; }
      var info = findMaster(master, q);
      if(!info){ out.innerHTML = '<span class="muted">見つかりませんでした</span>'; return; }
      var own = box ? findOwned(box, info.name) : null;
      out.innerHTML = iconImg(info.no) + ' ' + esc(info.name) + '（No.' + info.no + ' / ' +
        ATTR_NAME[info.attr] + (info.subAttr && info.subAttr !== 7 ? '・' + ATTR_NAME[info.subAttr] : '') +
        ' / ' + esc(info.series || 'シリーズなし') + '）' +
        (box ? (own ? ' … <b>所持 x' + own.count + '</b>' : ' … 未所持') : '');
    }
    el('btnSearch').addEventListener('click', doSearch);
    el('searchInput').addEventListener('keydown', function(ev){ if(ev.key === 'Enter') doSearch(); });

    el('btnIdConvert').addEventListener('click', doIdConvert);
    el('idInput').addEventListener('keydown', function(ev){ if(ev.key === 'Enter') doIdConvert(); });
    el('btnFriendSearch').addEventListener('click', doFriendSearch);
    el('friendSearchInput').addEventListener('keydown', function(ev){ if(ev.key === 'Enter') doFriendSearch(); });

    /* データ更新ボタン: サイトに載っている最新データ (box/friends/templates) を読み直す */
    var btnR = el('btnRefresh');
    if(btnR) btnR.addEventListener('click', function(){
      btnR.disabled = true;
      var note = el('refreshNote');
      if(note) note.textContent = '更新中…';
      fetch('data/templates.json', {cache:'no-store'}).then(function(r){ return r.json(); }).then(function(tj){
        Object.keys(TPL_DETAILS).forEach(function(k){ delete TPL_DETAILS[k]; });
        Object.keys(tj || {}).forEach(function(k){ TPL_DETAILS[k] = tj[k]; });
      }).catch(function(){}).then(function(){
        return fetch('data/friends.json', {cache:'no-store'});
      }).then(function(r){
        if(!r.ok) throw new Error('nf');
        return r.json();
      }).then(function(fj){
        friendsData = {ownPid: fj.ownPid, friends: fj.friends};
        el('friendStatus').textContent = 'フレンド情報は ' + (fj.fetchedAt || '') + ' 取得分です';
        renderFriendList();
      }).catch(function(){}).then(function(){
        return fetch('data/box.json', {cache:'no-store'});
      }).then(function(r){
        if(!r.ok) throw new Error('nf');
        return r.json();
      }).then(function(bj){
        var fa = bj.fetchedAt || '';
        if(fa && fa === boxFetchedAt){
          if(note) note.textContent = '新しいデータはまだありません（現在 ' + fa + ' 取得分を表示中）';
          renderAll();
        } else {
          applyBox(bj.owned || bj, 'ボックス（' + fa + ' 取得）', fa);
          if(note) note.textContent = '更新しました（' + fa + ' 取得分）';
        }
      }).catch(function(){
        if(note) note.textContent = '更新に失敗しました。通信環境を確認してください';
      }).then(function(){ btnR.disabled = false; });
    });
  });
}
