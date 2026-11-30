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
  n = n.replace(/[\s　・\/／]/g, '');
  return n.trim();
}

/* cards.json -> master {byId:Map, byName:Map(normalized->info)} */
function buildMaster(data){
  var byId = new Map(), byName = new Map();
  data.cards.forEach(function(c){
    var info = {no:c[0], name:c[1], attr:c[2], subAttr:c[3],
                series:data.series[c[4]] || '', rare:c[5]};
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
                       attr:info.attr, subAttr:info.subAttr, rare:info.rare, count:cnt});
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
    missing.forEach(function(pair){
      var name = pair[0];
      if(normalize(name) === normalize(t.members[0])) return;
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

/* 自動編成: リーダー所持が前提。サブは所持→代用(同シリーズ/同属性)の順で埋める */
function buildAutoTeam(box, master, t){
  var remaining = new Map();
  box.forEach(function(e, k){ remaining.set(k, e.count); });
  function takeOriginal(wantName){
    var got = findOwned(box, wantName);
    if(!got) return null;
    var key = normalize(got.name);
    if((remaining.get(key) || 0) <= 0) return null;
    remaining.set(key, remaining.get(key) - 1);
    return got;
  }
  function pickSubstitute(wantName){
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
  return {possible: !!leader, slots:slots, friend:t.members[5], ownCount:ownCount, filled:filled};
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

if(typeof module !== 'undefined' && module.exports){
  module.exports = {normalize:normalize, buildMaster:buildMaster, buildBox:buildBox,
    findOwned:findOwned, findMaster:findMaster, judge:judge, buildAutoTeam:buildAutoTeam,
    parseBoxInput:parseBoxInput, TEMPLATES:TEMPLATES, LEADER_TIERS:LEADER_TIERS};
}

/* ---------------- UI部 (ブラウザのみ) ---------------- */
if(typeof document !== 'undefined'){
  var LS_KEY = 'padteam_box_v1';
  var master = null, box = null;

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

  function applyBox(ownedIds, sourceLabel){
    box = buildBox(ownedIds, master);
    saveBox(ownedIds);
    var kinds = box.size, total = 0;
    box.forEach(function(e){ total += e.count; });
    setStatus(sourceLabel + '： 所持 ' + kinds + '種 / ' + total + '体を取り込みました', false);
    renderAll();
  }

  function chipHtml(entry, tagText, cls, slotLabel){
    var dot = '<span class="dot" style="background:' + ATTR_COLOR[entry.attr] + '"></span>';
    var slot = slotLabel ? '<span class="slot">' + slotLabel + '</span>' : '';
    var tag = tagText ? '<span class="tag">' + esc(tagText) + '</span>' : '';
    return '<span class="chip ' + cls + '">' + dot + slot + esc(entry.name) + tag + '</span>';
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
      var team = buildAutoTeam(box, master, t);
      var pct = Math.round(r.ok / r.total * 100);
      var head = '<div class="tpl"><div class="tpl-head">' +
        '<span class="rank' + (t.rank === 'SS' ? ' ss' : '') + '">' + t.rank + '</span>' +
        '<span class="tpl-name">' + esc(t.name) + '</span>' +
        '<span class="score' + (r.ok === r.total ? ' full' : '') + '">' + r.ok + '/' + r.total + '</span></div>' +
        '<div class="bar"><i class="' + (r.ok === r.total ? 'full' : '') + '" style="width:' + pct + '%"></i></div>';
      var chips = team.slots.map(function(s){
        if(s.kind === 'own') return chipHtml(s.assigned, '所持', 'own', s.slot);
        if(s.kind === 'sub') return chipHtml(s.assigned, s.want + 'の代用', 'subst', s.slot);
        var minfo = findMaster(master, s.want) || {name:s.want, attr:7};
        return chipHtml(minfo, '不足', 'miss', s.slot);
      });
      var finfo = findMaster(master, team.friend) || {name:team.friend, attr:7};
      chips.push(chipHtml(finfo, 'フレンド', '', 'F'));
      var body = '<div class="teamlabel">自動編成（L＋サブ4＋F）</div><div class="members">' + chips.join('') + '</div>';
      var notes = '';
      if(!team.possible) notes += '<p class="note"><span class="warn">リーダー（' + esc(t.members[0]) + '）が不在</span>のため、この編成は組めません。</p>';
      else if(r.ok === r.total) notes += '<p class="note"><b>★ テンプレ通りそのまま組めます</b></p>';
      else if(team.filled === 5) notes += '<p class="note">代用込みで5枠すべて埋まります（本物 ' + team.ownCount + '/5）。</p>';
      if(r.missing.length){
        notes += '<p class="note">不足： ' + r.missing.map(function(p){
          return esc(p[0]) + '（あと' + p[1] + '）'; }).join('、') + '</p>';
      }
      r.subs.forEach(function(s){ notes += '<p class="note">' + esc(s) + '</p>'; });
      return head + body + notes + '</div>';
    }).join('');
  }

  function importText(text, label){
    var owned = parseBoxInput(text);
    if(!owned || !Object.keys(owned).length){
      setStatus('取り込めませんでした。pad_box_raw.html の中身、ボックスコード、所持JSONのいずれかを入れてください。', true);
      return;
    }
    applyBox(owned, label);
  }

  document.addEventListener('DOMContentLoaded', function(){
    setStatus('マスターデータ読み込み中…', false);
    fetch('data/cards.json').then(function(r){ return r.json(); }).then(function(data){
      master = buildMaster(data);
      var saved = loadSavedBox();
      if(saved && Object.keys(saved).length){
        applyBox(saved, '保存済みボックス');
      } else {
        setStatus('ボックス未取り込み。上の手順で取り込んでください。', false);
      }
    }).catch(function(){
      setStatus('マスターデータの読み込みに失敗しました。通信環境を確認してください。', true);
    });

    el('btnFile').addEventListener('click', function(){ el('fileInput').click(); });
    el('fileInput').addEventListener('change', function(ev){
      var f = ev.target.files[0];
      if(!f) return;
      var reader = new FileReader();
      reader.onload = function(){ importText(String(reader.result), f.name); };
      reader.readAsText(f);
    });
    el('btnPaste').addEventListener('click', function(){
      importText(el('pasteBox').value, '貼り付け');
    });
    el('btnClear').addEventListener('click', function(){
      try { localStorage.removeItem(LS_KEY); } catch(e) {}
      box = null;
      el('leaderSection').classList.add('hidden');
      el('tplSection').classList.add('hidden');
      setStatus('ボックスを消しました。', false);
    });
    function doSearch(){
      if(!master) return;
      var q = el('searchInput').value.trim();
      var out = el('searchResult');
      if(!q){ out.innerHTML = ''; return; }
      var info = findMaster(master, q);
      if(!info){ out.innerHTML = '<span class="muted">見つかりませんでした</span>'; return; }
      var own = box ? findOwned(box, info.name) : null;
      out.innerHTML = esc(info.name) + '（No.' + info.no + ' / ' +
        ATTR_NAME[info.attr] + (info.subAttr && info.subAttr !== 7 ? '・' + ATTR_NAME[info.subAttr] : '') +
        ' / ' + esc(info.series || 'シリーズなし') + '）' +
        (box ? (own ? ' … <b>所持 x' + own.count + '</b>' : ' … 未所持') : '');
    }
    el('btnSearch').addEventListener('click', doSearch);
    el('searchInput').addEventListener('keydown', function(ev){ if(ev.key === 'Enter') doSearch(); });
  });
}
