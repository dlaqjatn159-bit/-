(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['room3d-input.js']='20261537';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// room3d-input.js — 입체 방 손 조작 묶음(코드 정리 4단계 · 문서 #1021 · AI 할 일 #274)
//  room3d.js 엔진에서 손 조작 함수 36개(누르기 · 끌기 · 손잡이 옮기기 · 1 cm 단추 · 두 손가락 · 글쇠 · 고르기 · 다음 차례 · 되돌리기)를 옮겨 왔습니다. 함수 글은 그대로입니다.
//  상태 값은 엔진에 그대로 있고, 여기서는 R3E.이름으로 읽고 씁니다(R3E = 엔진이 넘겨주는 창구 — 다른 묶음의 함수도 R3E로 부릅니다).
//  엔진에 남은 함수(clamp · invalidate 등)는 맨 위에서 같은 이름으로 받아 둡니다. 누르기 · 끌기를 받는 이벤트 문장은 엔진에 그대로 있고, 여기 함수를 부릅니다.
(function () {
  'use strict';
  window.RedamRoom3DInput = function (R3E) {
  var $ = R3E.$, answered = R3E.answered, boxSeg = R3E.boxSeg, builtEnd = R3E.builtEnd, canStep = R3E.canStep, clamp = R3E.clamp, finish = R3E.finish, firstOpen = R3E.firstOpen, flrNow = R3E.flrNow, invalidate = R3E.invalidate, isNightNow = R3E.isNightNow, kindNow = R3E.kindNow, magnet = R3E.magnet, pack = R3E.pack, paintRoom = R3E.paintRoom, pre = R3E.pre, render = R3E.render, sashHexNow = R3E.sashHexNow, scnNow = R3E.scnNow, selItem = R3E.selItem, sizeNow = R3E.sizeNow, skip = R3E.skip, snap = R3E.snap, track = R3E.track, tween = R3E.tween, unpack = R3E.unpack, wallsUsed = R3E.wallsUsed, wlen = R3E.wlen;

  function keep() { var s = pack(); if (R3E.UNDO[R3E.UNDO.length - 1] !== s) R3E.UNDO.push(s); if (R3E.UNDO.length > 60) { R3E.UNDO.shift(); if (R3E.UB > 0) R3E.UB--; } }      // 361번: 맨 앞을 버리면 단계 표시도 한 칸 앞으로
  function settleStep() { while (R3E.STEPS.indexOf(R3E.S.step) > 0 && !canStep(R3E.S.step)) R3E.S.step = R3E.STEPS[R3E.STEPS.indexOf(R3E.S.step) - 1]; }
  function undo() {
    var now = pack(), s; do { s = R3E.UNDO.pop(); } while (s && s === now); if (!s) { R3E.paintUI(); return; }
    unpack(s); R3E.SCN_FLR[scnNow()] = flrNow(); R3E.applySash(); R3E.syncOutside(true); settleStep(); R3E.S.q = firstOpen(R3E.S.step);
    R3E.refit(); R3E.layout(); R3E.sharesDirty = true; render();
  }
  function curNext() {      // 고르기의 다음 — 이중 커튼은 겉커튼 → 속커튼, 비교 모드(500번)는 원터치 즉시 확정
    if (!R3E.partDone()) return;
    if (!(R3E.CMP && R3E.CMP.on) && kindNow() === 'double' && R3E.S.part === 'drape') { keep(); R3E.S.part = 'sheer'; R3E.S.cmp = false; R3E.S.night = false; render(); return; }
    finish(true);      // 258·500번: 완료 — 앱의 공간 화면으로
  }
  // ───── 보는 자리 ─────
  function boxWall() {      // 손잡이를 붙일 커튼박스의 벽 — 재기에서는 고른 창의 벽, 고르기에서는 고른 커튼(블라인드)의 벽
    if (!R3E.WINS.length) return null;
    if (R3E.S.step === 'cur' && kindNow()) return kindNow() === 'blind' ? R3E.BB().wall : R3E.CB().wall;
    var w = R3E.WINS[R3E.S.wsel] || R3E.WINS[0]; if (R3E.bx(w.wall).on) return w.wall;
    var us = wallsUsed(); for (var i = 0; i < us.length; i++) if (R3E.bx(us[i]).on && !boxSeg(us[i]).full) return us[i];
    return w.wall;
  }
  function aim(e) { var r = R3E.stage.getBoundingClientRect(); R3E.ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); R3E.ray.setFromCamera(R3E.ndc, R3E.cam); }
  function planeAt(e, n, c) { aim(e); return R3E.ray.ray.intersectPlane(new R3E.THREE.Plane(n, c), R3E.hitV) ? { x: R3E.hitV.x, y: R3E.hitV.y, z: R3E.hitV.z } : null; }
  function floorAt(e, y) { return planeAt(e, R3E.UP, -(y || 0)); }
  function wallHit(e, wall, off) {      // 그 벽 앞 off만큼 떨어진 면에서 손가락이 닿는 자리(벽 기준)
    var n = R3E.WALLS[wall].n, p0 = R3E.WALLS[wall].pos, l; aim(e);
    if (!R3E.ray.ray.intersectPlane(new R3E.THREE.Plane(n, -(n.x * (p0.x + n.x * off) + n.z * (p0.z + n.z * off))), R3E.hitV)) return null;
    R3E.WG[wall].updateMatrixWorld(); l = R3E.WG[wall].worldToLocal(R3E.hitV.clone()); return { x: l.x, y: l.y };
  }
  function thingAt(e) {      // 가구 · 커튼 · 창 가운데 눈에 가장 가까운 것을 집는다
    aim(e); var list = [], key, o;
    function add(m) { if (m.visible && m.parent && m.parent.visible) list.push(m); }
    if (R3E.S.hideFur !== 2) R3E.S.items.forEach(function (it) { list = list.concat(it.meshes || []); });      // 342번: 안 보이는 가구는 눌리지 않음(뒤의 커튼 · 창이 눌림)
    for (key in R3E.POOL) { o = R3E.POOL[key]; if (o.kind === 'glass') add(o.m); else if (o.kind === 'set') { add(o.l.m); add(o.r.m); add(o.sh); } else if (o.kind === 'blind') add(o.hit); }      // 블라인드는 판 전체가 누르는 자리(살 사이로 창이 눌리지 않게)
    var hit = R3E.ray.intersectObjects(list, false); if (!hit.length) return null;
    o = hit[0].object; return o.userData.fur != null ? { fur: o.userData.fur } : o.userData.hit;
  }
  function winMove(e) {      // 창을 끌어 벽을 따라 옮긴다 — 모서리를 넘기면 옆 벽으로
    var w = R3E.WINS[R3E.drag.j], order = [w.wall, 0, 1, 3], i, wl, h, L;
    for (i = 0; i < order.length; i++) {
      wl = order[i]; if ((i > 0 && wl === w.wall) || !R3E.WG[wl].visible) continue;
      h = wallHit(e, wl, 0); L = wlen(wl);
      if (!h || Math.abs(h.x) > L / 2 + (i === 0 ? 0.25 : 0) || h.y < -0.4 || h.y > R3E.R.H + 0.4) continue;
      if (wl !== w.wall) {
        if (!R3E.WINS.some(function (o) { return o !== w && o.wall === wl; })) { var bs = R3E.BOXES[w.wall], bt = R3E.BOXES[wl]; bt.tk++; bt.on = bs.on; bt.k = bs.on ? 1 : 0; bt.h = bs.h; bt.d = bs.d; bt.len = null; bt.at = null; }      // 창이 없던 벽으로 넘어가면 떠난 벽의 커튼박스를 물려받는다(ㄱ자 박스는 이어져 있다) — 다르면 커튼박스 물음에서 벽마다 고친다
        w.wall = wl; R3E.drag.ox = 0; w.w = Math.min(w.w, L - 0.3);
      }
      var wpe = Math.max(0, (L - w.w) / 2 - 0.02); w.x = magnet(snap(h.x - R3E.drag.ox, 0.01), [-wpe, 0, wpe]); break;      // 451번: 벽 끝 · 가운데에 붙음
    }
    R3E.layout(); render(false);
  }
  function select(s) { R3E.S.sel = s; R3E.buildFurs(); R3E.paintUI(); invalidate(); }
  // 순서 옮기기 — 머리의 순서 · 뒤로 · 다음으로 옮기면 보는 자리도 따라간다(재기는 위에서, 고르기는 눈높이). 방 안의 것을 눌러 옮기면 보는 자리는 그대로
  // 순서 옮기기 — 머리의 순서 · 뒤로 · 다음으로 옮기면 보는 자리도 따라간다(측정은 위에서, 선택은 눈높이)
  function goStep(st, nav, q) {
    if (!canStep(st)) return;
    if (R3E.BLD && st === 'cur') return;      // 263번: 짓기에는 선택이 없다(측정이 끝나면 닫힘)
    var into = st === 'cur' && R3E.S.step !== 'cur';
    R3E.S.step = st; R3E.S.kopen = false; if (st !== 'measure') R3E.S.sel = null;
    R3E.S.q = q || firstOpen(st);
    if (into) { R3E.S.part = kindNow() === 'sheer' ? 'sheer' : 'drape'; R3E.S.cmp = false; if (R3E.S.part === 'sheer') R3E.S.night = false; }
    if (nav) { var v = st === 'measure' ? 'top' : 'eye'; if (v !== R3E.S.view && !((R3E.S.view === 'hem' || R3E.S.view === 'corner') && st === 'cur')) R3E.setView(v); }
    R3E.buildFurs(); R3E.sharesDirty = true;
    render();
  }
  function advance(fresh) {      // 답 하나를 듣고 다음 물음으로 — 처음 답한 것이면 순서 끝에서 다음 순서로, 다시 답한 것이면 그 자리에 머문다
    var k = R3E.S.q, ses = R3E.SESSION; clearTimeout(R3E.advT);
    R3E.advT = setTimeout(function () {
      if (ses !== R3E.SESSION || R3E.S.q !== k) return;
      var nx = firstOpen(R3E.S.step);
      if (nx) { R3E.S.q = nx; render(); } else if (fresh) { R3E.S.q = null; nextStep(); } else { R3E.S.q = null; render(); }
    }, R3E.CALM ? 0 : 320);
  }
  function nextStep() { if (R3E.BLD && R3E.S.step === 'measure') { if (!R3E.ENDV) { R3E.ENDV = true; R3E.S.q = null; R3E.setView('eye'); R3E.sharesDirty = true; render(); return; } builtEnd(); return; } var si = R3E.STEPS.indexOf(R3E.S.step); if (si >= 0 && si < R3E.STEPS.length - 1) goStep(R3E.STEPS[si + 1], true); }      // 263번: 짓기는 측정 끝 = 닫기 · 267번: 그 전에 한 번 눈높이로 내려와 '다 지었습니다'
  function setBox(i, on) {
    var bq = R3E.BOXES[i]; if (bq.on === on) return;
    bq.on = on; var a = bq.k, b = on ? 1 : 0, id = ++bq.tk;
    tween(R3E.BMS || 520, function (k) { if (bq.tk !== id) return; bq.k = a + (b - a) * k; R3E.layout(); }      // 263번: 짓기는 0.9초
     , function () { if (bq.tk !== id) return; R3E.sharesDirty = true; render(); });
  }
  function pickOpt(k, v) {
    var fresh = !answered(k), d, i, opp = { '동': '서', '서': '동', '남': '북', '북': '남' };
    if (k === 'box') {      // 벽마다 있음 · 없음 — 모두 없음이면 바로 닫히고, 있음이 있으면 값을 확인하고 다음
      if (R3E.NUM.key !== 'box') return;
      d = String(v).split(':'); R3E.NUM.pick[+d[1]] = d[0]; R3E.NUM.i = -1; R3E.NUM.buf = '';
      for (i = 0; i < R3E.WINS.length; i++) if (R3E.WINS[i].wall === R3E.NUM.walls[+d[1]]) { R3E.S.wsel = i; break; }
      if (R3E.NUM.pick.every(function (p) { return p === 'n'; })) finishNum(); else { R3E.paintPanel(); invalidate(); }
      return;
    }
    keep();
    if (k === 'type') { R3E.A.type = v; }
    else if (k === 'dir') {      // 둘까지 — 마주 보는 쪽은 함께 고를 수 없다
      d = (R3E.A.dir || (R3E.P && R3E.P.dir) || []).slice(); i = d.indexOf(v);
      if (i >= 0) d.splice(i, 1); else { d = d.filter(function (x) { return x !== opp[v]; }); d.push(v); if (d.length > 2) d.shift(); }
      R3E.A.dir = d;
      R3E.layout(); render(); if (R3E.SUNK.k < 0.001 && d.length) R3E.sunIn(); return;      // 263·420번
    }
    else if (k === 'dtex' || k === 'stex') { R3E.HOUSE[k] = v; if (R3E.HOUSE[k + 'At'] == null) R3E.HOUSE[k + 'At'] = R3E.SI; }      // 질감은 집에 한 번 — 물은 공간을 적어 둔다
    else if (k === 'feel') { R3E.A.feel = v; R3E.S.cand = null; R3E.S.candName = null; R3E.S.fabric = null; R3E.S.settled = false; }
    else R3E.A[k] = v;
    R3E.sharesDirty = true; render(); advance(fresh);
  }
  function panelNext() {
    var k = R3E.S.q, nx;
    if (R3E.isNum(k) && R3E.NUM.key === k && R3E.NUM.sub != null && R3E.NUM.sub < 2 && R3E.NUM.i < 0) { buildSub(R3E.NUM.sub); R3E.NUM.sub++; R3E.paintPanel(); return; }      // 263번: 다음 한 번에 한 칸 — 가로 → 세로, 높이에서 벽이 선다
    if (R3E.isNum(k) && R3E.NUM.key === k) { commitNumBuf(); if (k !== 'box' || R3E.NUM.pick.every(function (p) { return p != null; })) finishNum(); return; }      // 407번: 다음 누를 때 입력 중인 숫자 확정
    if (R3E.BEAT) return;
    if (k && pre(k)) {      // 폰에서 잰 값을 그대로 받는다
      keep();
      if (k === 'dir') { R3E.A.dir = R3E.P.dir.slice(); R3E.layout(); R3E.sunIn(); }      // 263·420번: 확인하면 빛이 들고 바깥 해 자리 맞춤
      else if (k === 'color' && R3E.BLD) {      // 263번: 짓기는 '다음' 한 번에 하나 — 벽, 다음에 바닥(11-25 사장님 '나누자')
        if (R3E.S.wall == null) { R3E.S.wall = R3E.P.wall; R3E.sharesDirty = true; render(); return; }
        R3E.S.floor = R3E.P.floor; R3E.sharesDirty = true;
      }
      else if (k === 'color') {      // 벽이 먼저, 이어서 바닥 — 우리 집 색이 들어가는 것이 보이게 두 박자로
        var si0 = R3E.SESSION, wait = R3E.CALM ? 0 : 420;
        R3E.BEAT = true; R3E.S.wall = R3E.P.wall; R3E.sharesDirty = true; render();
        setTimeout(function () {
          if (R3E.SESSION !== si0 || R3E.S.q !== 'color') { R3E.BEAT = false; return; }
          R3E.S.floor = R3E.P.floor; R3E.sharesDirty = true; render();
          setTimeout(function () { R3E.BEAT = false; if (R3E.SESSION !== si0 || R3E.S.q !== 'color') return; R3E.S.q = firstOpen(R3E.S.step); R3E.sharesDirty = true; render(); if (!R3E.S.q) nextStep(); }, wait);
        }, wait);
        return;
      }
    }
    if (k === 'dir' && R3E.A.dir == null) { keep(); R3E.A.dir = []; R3E.sunIn(); }      // 263번
    if (k === 'fur' && R3E.BLD && R3E.P && R3E.P.furs && !R3E.A.fur) { keep(); var fz = R3E.P.furs; R3E.P.furs = null; fz.forEach(function (t) { var it = R3E.addFur(t.t, null, null, t.w && t.d && t.h ? t : null); if (t.hex && !it.hex) { it.hex = t.hex; it.cn = t.cn || '측정한 색'; } }); R3E.buildFurs(); R3E.sharesDirty = true; render(); return; }      // 263번: 짓기 — 폰에서 잰 가구는 '다음'을 누르면 솟아오르고, 한 번 더 누르면 마침
    if (k === 'view' && !R3E.A.view) { keep(); R3E.A.view = true; R3E.houseSyncOut(scnNow(), flrNow(), sashHexNow()); }
    if (k === 'fur' && !R3E.A.fur) { keep(); R3E.A.fur = true; }
    if (k && !answered(k)) return;      // 답이 있어야 넘어간다
    nx = firstOpen(R3E.S.step);
    if (nx) { R3E.S.q = nx; R3E.sharesDirty = true; render(); } else { R3E.S.q = null; R3E.sharesDirty = true; render(); nextStep(); }
  }
  function buildSub(j) {      // 263번: 공간 크기 한 칸을 확인 — 가로면 점이 선으로, 세로면 선이 바닥으로 펴진다
    var e = R3E.NUM.ent, a, key = j === 0 ? 'w' : 'd';
    if (j === 0) R3E.R.W = e[0] = clamp(e[0], 1.5, R3E.RMAX[0]); else R3E.R.D = e[1] = clamp(e[1], 1.0, R3E.RMAX[1]);
    R3E.layout(); a = R3E.FL[key]; tween(R3E.BMS, function (t) { R3E.FL[key] = a + (1 - a) * t; });
  }
  function finishNum() {      // 숫자 물음을 닫는다 — 방이 그 크기로 부드럽게 바뀐다
    var key = R3E.NUM.key, first = !answered(key), from;
    keep(); from = R3E.glideStart(); R3E.applyNum(); R3E.NUM.key = null;
    if (key === 'box') R3E.A.box = R3E.NUM.pick.indexOf('y') >= 0 ? 'y' : 'n'; else R3E.A[key] = true;
    if (first && key === 'room') { var fw = R3E.FL.w, fd = R3E.FL.d; tween(R3E.BMS || 700, function (t) { R3E.RISE.k = t; R3E.FL.w = fw + (1 - fw) * t; R3E.FL.d = fd + (1 - fd) * t; }, function () { R3E.RISE.k = 1; R3E.FL.w = R3E.FL.d = 1; }); }      // 263번: 짓기는 0.9초 · 못 펴진 바닥도 함께
    if (first && key === 'win') tween(R3E.BMS || 450, function (t) {      // 263번: 짓기는 0.9초
      R3E.GLS.k = t; R3E.layout(); paintRoom(false); }, function () { R3E.GLS.k = 1; R3E.layout(); paintRoom(false); });      // 창이 벽을 뚫고 올라온다
    R3E.S.q = firstOpen(R3E.S.step);
    R3E.refit(); R3E.glideGo(from); R3E.sharesDirty = true; render();
  }
  function commitNumBuf() {      // 407번: 숫자 칸을 옮기거나 완료할 때 방금 적은 숫자를 버리지 않고 확정
    if (!R3E.NUM.key || R3E.NUM.i < 0 || !R3E.NUM.buf) return;
    var v = +R3E.NUM.buf; if (v >= (R3E.NUM.key === 'room' && R3E.NUM.i < 2 ? 2000 : 1000)) v /= 10;
    R3E.NUM.ent[R3E.NUM.i] = v / 100;
    R3E.NUM.buf = '';
    if (!R3E.NUM.seq && R3E.NUM.key === 'room' && R3E.NUM.sub != null && R3E.NUM.i < R3E.NUM.sub) { var fr = R3E.glideStart(); if (R3E.NUM.i === 0) R3E.R.W = R3E.NUM.ent[0] = clamp(R3E.NUM.ent[0], 1.5, R3E.RMAX[0]); else R3E.R.D = R3E.NUM.ent[1] = clamp(R3E.NUM.ent[1], 1.0, R3E.RMAX[1]); R3E.glideGo(fr); }
  }
  function keyPress(k) {      // 숫자판 — cm로 적는다. 비워 두고 다음이면 깔려 있는 값 그대로. 1000이 넘으면 mm로 잰 것(공간 가로 · 세로는 2000부터)
    if (!R3E.NUM.key || R3E.NUM.i < 0) return;
    if (k === 'del') { if (R3E.NUM.buf) R3E.NUM.buf = R3E.NUM.buf.slice(0, -1); else if (!R3E.NUM.seq) R3E.NUM.i = -1; else if (R3E.NUM.i > 0) R3E.NUM.i--; R3E.paintPanel(); return; }
    if (k !== 'go') { if (R3E.NUM.buf.length < 5) R3E.NUM.buf += k; R3E.paintPanel(); return; }
    commitNumBuf();
    if (!R3E.NUM.seq) { R3E.NUM.i = -1; R3E.paintPanel(); return; }      // 한 칸만 고친 것 — 확인으로 돌아간다
    R3E.NUM.i++;
    if (R3E.NUM.key === 'room' && R3E.BUILD && !answered('room') && R3E.NUM.i <= 2) buildSub(R3E.NUM.i - 1);      // 263번: 칸마다 적는 공간 — 적은 칸만큼 바닥이 펴진다
    if (R3E.NUM.i >= R3E.NUM.ent.length) finishNum(); else R3E.paintPanel();
  }
  function place(kind, key, e) {
    keep();
    var a;
    if (kind !== 'kind') R3E.S.kopen = false;
    if (kind === 'kind') {      // 구성 바꾸기(17판, 결정 #404 · 500번) — 네 구성 가운데 하나. 고른 원단은 구성을 바꿔도 남는다(결정 #395). 새로 걸린 겹을 고르게 된다
      var k0 = kindNow(); R3E.S.kopen = false;
      if (key !== k0) { R3E.A.kind = key; R3E.S.part = key === 'sheer' || (key === 'double' && k0 === 'drape') ? 'sheer' : 'drape'; if (R3E.S.part === 'sheer') { R3E.S.cmp = R3E.C.sf == null; R3E.S.night = false; } if (R3E.CMP && R3E.CMP.on) R3E.cmpSyncComp(key); }
    }
    else if (kind === 'bkind') { R3E.A.bkind = key; if (R3E.BK[key].band) R3E.C.slit = R3E.C.slit > 0.01 && R3E.C.slit < 1.99 ? 1 : 0; else if (!R3E.SLAT[key]) R3E.C.slit = Math.min(R3E.C.slit, 1); R3E.SLID++; R3E.SLV = R3E.C.slit; R3E.layout(); }      // 블라인드 종류 — 방의 블라인드가 그 종류로 다시 그려진다(콤비에는 '반쯤'이 없다)
    else if (kind === 'slit') { R3E.C.slit = +key; R3E.slitGo(); }      // 빛 조절(18판) — 살이 돌아가고 · 띠가 밀려 간다
    else if (kind === 'hem') { if (R3E.sheerMode()) R3E.C.lead = key === 'lead'; else R3E.C.dlead = key === 'lead'; R3E.hemGo(); }      // 밑단 — 고르고 있는 겹(겉지 · 속지)의 것
    else if (kind === 'tape') { R3E.C.tape = key === 'band'; R3E.layout(); }
    else if (kind === 'slat35') { R3E.C.slat35 = key === '35'; R3E.layout(); }      // 415번: 우드 날개 폭(50mm · 35mm)
    else if (kind === 'wround') { R3E.C.wround = key === 'rd'; R3E.layout(); }      // 415번: 우드 모서리(직각 · 라운드)
    else if (kind === 'lamp') R3E.C.lamp = key;      // 실내등 — 옮겨 가는 일은 render()의 lampGo가      // 속지 밑단 — 시접 · 리드밴드      // 블라인드 종류 — 방의 블라인드가 그 종류로 다시 그려진다
    else if (kind === 'surf') { a = String(key).split(':'); R3E.S[a[0]] = +a[1]; R3E.sharesDirty = true; render(); return; }
    else if (kind === 'type') { var p = e ? floorAt(e) : null, it = R3E.addFur(key, p && p.x, p && p.z); R3E.S.sel = { fur: it.id }; R3E.buildFurs(); }
    else if (kind === 'shape') { var fs = selItem(); if (fs) R3E.setShape(fs, +key); }      // 352번: 모양 칩(되돌리기는 place 맨 앞 keep이 남김)
    else if (kind === 'turn') { var ft = selItem(); if (ft) R3E.turnFur(ft); }      // 344번: 돌리기(되돌리기는 place 맨 앞 keep이 남김)
    else if (kind === 'size' && key === 'm') { var fm = selItem(); if (fm && fm.m0) { var fm0 = R3E.furNow(fm); fm.m = fm.m0; fm.hc = null; R3E.settleFur(fm); R3E.furGlide(fm, fm0); } }
    else if (kind === 'size') { a = String(key).split(':'); var f = selItem(); if (f) { var f0 = R3E.furNow(f); if (f.m) { f.m0 = f.m; f.m = null; } f.si[+a[0]] = +a[1]; if (R3E.sizesOf(f)[+a[0]][+a[1]].h != null) f.hc = null; R3E.settleFur(f); R3E.furGlide(f, f0); } }
    else if (kind === 'fin') R3E.finTap(key);      // 296번
    else if (kind === 'spleat') { R3E.C.spleat = key === 'wave' ? 'wave' : 'nabi'; R3E.layout(); }      // 373번: 속지 주름 — 양(폭 수)은 그대로
    else if (kind === 'openDir') { R3E.C.openDir = (key === 'left' || key === 'right') ? key : 'both'; R3E.runnerReset(); if (R3E.FIN) R3E.FIN.hand = true; R3E.layout(); }      // 396번: 한 장 커튼 여는 방식 전환 + 러너 초기화
    else if (kind === 'pleat') { R3E.C.pleat = key; if (R3E.FIN) R3E.FIN.hand = true; R3E.layout(); }      // 370·396번
    else if (kind === 'bat') { var sBat = sizeNow(); R3E.C.bat = key; track(sBat); R3E.layout(); }      // 417번: 창틀/천장/박스 전환 시 세로 기장 견적 연동
    else if (kind === 'cwm' || kind === 'chm') {      // 266번(결정 #414): 커튼 가로 [벽에서 벽 · 창 기준 · 직접] · 기장 [바닥까지 · 창 아래] — 바뀐 크기는 손으로 바꾼 것처럼 견적에 들어간다
      var s1 = sizeNow(), cb1 = R3E.CB(), zz = R3E.szOf(cb1.key);
      if (kind === 'cwm') {      // 직접: 지금 크기 그대로에서 시작 · 창 기준: 앞서 고친 여유가 있으면 그것(양쪽 다 벽 끝이면 25 cm씩)
        if (key === 'free') { zz.w = cb1.cw; zz.cx = cb1.cx; }
        if (key === 'win' && cb1.mode !== 'win' && zz.ml != null && zz.mr != null && zz.ml >= cb1.mlMax - 0.0005 && zz.mr >= cb1.mrMax - 0.0005) zz.ml = zz.mr = 0.25;
        zz.mode = key; zz.full = key === 'wall';
      }
      else {      // 바닥까지: 바닥 위 1 cm로(이미 바닥까지면 그대로) · 창 아래: 앞서 고친 길이(처음 20 cm)
        if (key === 'floor') zz.gap = 0.01;      // 422번(결정 #679): 바닥까지 기준은 항상 바닥에서 1cm 뜨는 기본값
        zz.hem = key; zz.bot = null; if (key === 'win' && R3E.S.view === 'hem') R3E.setView('eye');      // 밑단 가까이 보기 줄이 '창 아래' 줄로 바뀌므로 눈높이로
      }
      track(s1); R3E.layout();
    }
    else if (kind === 'join') { R3E.C.join = key === 'y'; R3E.S.csel = 0; R3E.layout(); }
    else if (kind === 'layer') {      // 장 머리의 걸린 것 — 안 걸린 것을 누르면 걸리고, 걸린 것을 누르면 그것을 고른다. 블라인드와 커튼은 서로 바꿔 걸린다(고른 원단은 남는다 — 결정 #395)
      var kn = kindNow(), hasD = kn === 'double' || kn === 'drape', hasS = kn === 'double' || kn === 'sheer';
      if (key === 'blind') { if (kn !== 'blind') R3E.A.kind = 'blind'; R3E.S.part = 'drape'; }
      else if (key === 'drape') { if (!hasD) R3E.A.kind = hasS ? 'double' : 'drape'; R3E.S.part = 'drape'; }
      else { if (!hasS) R3E.A.kind = hasD ? 'double' : 'sheer'; R3E.S.part = 'sheer'; R3E.S.cmp = R3E.C.sf == null; R3E.S.night = false; }      // 속커튼은 낮에 본다 — 밤은 겉커튼의 몫(사장님 원칙)
      if (R3E.CMP && R3E.CMP.on && kindNow() !== kn) R3E.cmpSyncComp(kindNow());      // 500번
    }
    R3E.sharesDirty = true; render();
  }
  function gripMove(e) {
    var id = R3E.drag.id, p, b, CM = 0.01, s0 = id === 'ct' || id === 'cb' || id === 'cs' || id === 'cr' ? sizeNow() : null;      // 크기는 1 cm 단위로 — 실제로는 1 cm가 큰 차이를 만든다 · 258번: s0 — 손으로 바꾼 크기를 세려고
    if (id === 'fh') {      // 가구 높이는 자유롭게 — 가구를 지나는 세로 면 위에서 손가락 높이를 읽는다
      var fit = selItem(); if (!fit) return;
      var fn = new R3E.THREE.Vector3(R3E.cam.position.x - fit.x, 0, R3E.cam.position.z - fit.z).normalize();
      p = planeAt(e, fn, -(fn.x * fit.x + fn.z * fit.z)); if (!p) return;
      fit.hc = clamp(snap(p.y, CM), 0.2, R3E.R.H - 0.05);
    } else if (id === 'bx') {      // 커튼박스를 벽을 따라 옆으로 — 벽 끝 · 창 가장자리 · 창 가운데에 붙는다. 커튼 · 박스 안 블라인드가 따라온다
      var bwl = boxWall(), bb0 = R3E.BOXES[bwl], sg0 = boxSeg(bwl), Lb = wlen(bwl), nb = sg0.b - sg0.a; p = wallHit(e, bwl, bb0.d); if (!p) return;
      if (R3E.drag.bo == null) { R3E.drag.bo = p.x - (sg0.a + sg0.b) / 2; R3E.drag.ride = []; R3E.WINS.forEach(function (w, j) { if (w.wall === bwl && w.x - w.w / 2 >= sg0.a - 0.005 && w.x + w.w / 2 <= sg0.b + 0.005) R3E.drag.ride.push([j, w.x - sg0.a]); }); }      // 박스 밑의 창은 박스와 함께 옮겨진다(창은 늘 박스 밑에 있다) — 박스 안에서 창 자리는 창을 끌어 맞춘다
      var cx0 = p.x - R3E.drag.bo, marks = [-Lb / 2 + nb / 2, Lb / 2 - nb / 2];      // 벽 끝 · 따라오지 않는 창의 가장자리에 붙는다
      R3E.WINS.forEach(function (w, j) { if (w.wall === bwl && !R3E.drag.ride.some(function (r) { return r[0] === j; })) marks.push(w.x - w.w / 2 + nb / 2, w.x + w.w / 2 - nb / 2); });
      var best = cx0, dm = 0.05; marks.forEach(function (m) { if (Math.abs(cx0 - m) < dm) { dm = Math.abs(cx0 - m); best = m; } });
      bb0.at = clamp(snap(best - nb / 2, CM), -Lb / 2, Lb / 2 - nb);
      R3E.drag.ride.forEach(function (r) { R3E.WINS[r[0]].x = snap(bb0.at + r[1], 0.001); });
    } else if (id === 'rw' || id === 'rd') {
      p = floorAt(e); if (!p) return;
      if (id === 'rw') R3E.R.W = clamp(snap(2 * Math.abs(p.x) - R3E.R.T, CM), 1.5, R3E.RMAX[0]); else R3E.R.D = clamp(snap(2 * Math.abs(p.z) - R3E.R.T, CM), 1.0, R3E.RMAX[1]);
    } else if (id.charAt(0) === 'w') {      // 고른 창 — 가운데를 두고 양쪽으로 넓어진다
      var sw = R3E.WINS[R3E.S.wsel] || R3E.WINS[0]; p = wallHit(e, sw.wall, 0); if (!p) return;
      if (id === 'wl' || id === 'wr') sw.w = clamp(snap(2 * Math.abs(p.x - sw.x), CM), R3E.WMIN, wlen(sw.wall) - 0.3);
      else if (id === 'wt') sw.top = clamp(snap(p.y, CM), sw.sill + R3E.WMIN, R3E.R.H - 0.03);
      else sw.sill = clamp(snap(p.y, CM), 0, sw.top - R3E.WMIN);
    } else if (kindNow() === 'blind') {
      b = R3E.BB(); p = wallHit(e, b.wall, b.zo); if (!p) return; if (R3E.drag.hof) { p.x += R3E.drag.hof.x; p.y += R3E.drag.hof.y; }      // 292번
      if (id === 'co') R3E.C.open = clamp(1 - (b.top - p.y - b.minH) / (b.full - b.minH), 0, 1);      // 블라인드는 아랫단을 잡고 올리고 내린다
      else if (id === 'cs' || id === 'cr') R3E.blOf(b.j).w = magnet(clamp(snap(2 * (id === 'cr' ? p.x - b.wx : b.wx - p.x), CM), b.minW, b.maxW), [b.recW]);      // 옆을 잡고 가로를 — 창 가운데에서 양옆으로
      else return;
    } else {      // 고른 커튼 한 벌 — 다는 높이 · 아랫단 · 가로를 1 cm 단위로. 손댄 값은 창이 바뀌어도 남는다
      b = R3E.CB(); p = wallHit(e, b.wall, b.zd); if (!p) return; if (R3E.drag.hof) { p.x += R3E.drag.hof.x; p.y += R3E.drag.hof.y; } if (id === 'cl') { p.x = 2 * b.cx - p.x; id = 'co'; }      // 292번
      var z = R3E.szOf(b.key);
      if (id === 'ct') z.top = magnet(clamp(snap(p.y + 0.03, CM), Math.min(R3E.R.H, b.utop + 0.05), R3E.R.H), [b.ceilY, b.frameY]);      // 천장 … 창틀 위
      else if (id === 'cb') {      // 바닥 … 창 아래 — 266번: 바닥에서 10 cm 안이면 '바닥까지', 그 위는 '창 아래 ○ cm'(바닥까지 오는 창은 늘 '바닥까지')
        var yb = magnet(clamp(snap(p.y, CM), 0, b.botMax), b.usill >= 0.4 ? [b.floorY, b.sillY] : [b.floorY]); z.bot = null;
        if (b.sillOK && yb >= 0.1) { z.hem = 'win'; z.below = b.usill - yb; } else { z.hem = 'floor'; z.gap = yb; }
      }
      else if ((id === 'cs' || id === 'cr') && b.mode !== 'free') {      // 266번: 벽에서 벽 · 창 기준 — 잡은 쪽 끝만 움직이고 '창 기준'이 된다(양쪽 다 벽 끝이면 '벽에서 벽'). 25 cm · 벽 끝에 붙는다
        var lft = id === 'cs', mx = lft ? b.mlMax : b.mrMax, mv = magnet(clamp(snap(lft ? b.ua - p.x : p.x - b.ub, CM), 0, mx), [0.25, mx]);
        z.ml = lft ? mv : b.ml; z.mr = lft ? b.mr : mv;
        z.mode = z.ml >= b.mlMax - 0.0005 && z.mr >= b.mrMax - 0.0005 ? 'wall' : 'win';
      }
      else if (id === 'cs' || id === 'cr') {      // '직접' — 가운데를 두고 양옆으로. 한쪽이 벽에 닿아 있으면 잡은 쪽만 늘어난다(266번: 오른쪽 끝도 같게)
        var c0 = z.cx == null ? b.ucx : z.cx, lf = id === 'cs', far = lf ? p.x <= b.lo + 0.03 : p.x >= b.hi - 0.03, hx = lf ? c0 - p.x : p.x - c0;
        var w2 = far ? b.maxW : hx <= (lf ? b.hi - c0 : c0 - b.lo) ? 2 * hx : lf ? b.hi - p.x : p.x - b.lo;
        w2 = magnet(clamp(snap(w2, CM), b.minW, b.maxW), [b.recW, b.maxW]); z.w = w2; z.full = w2 >= b.maxW - 0.0005;      // 벽 끝까지 가도 '직접' 그대로
      }
      else if (kindNow() === 'sheer' || R3E.S.part === 'sheer') {
        if (b.one) { var ds1 = b.openDir === 'left' ? (p.x - (b.cx - b.cw / 2)) : (b.cx + b.cw / 2 - p.x); R3E.C.sopen = 1 - (clamp(ds1, b.smin, b.cw) - b.smin) / Math.max(0.001, b.cw - b.smin); }
        else R3E.C.sopen = 1 - (clamp(b.cx + b.cw / 2 - p.x, b.smin, b.cw / 2) - b.smin) / Math.max(0.001, b.cw / 2 - b.smin);
        if (R3E.C.sopen < 0.035) R3E.C.sopen = 0;      // 419번: 속지 닫힘 근처 자석 스냅(덜 닫힘 방지)
      } else {
        if (b.one) { var dd1 = b.openDir === 'left' ? (p.x - (b.cx - b.cw / 2)) : (b.cx + b.cw / 2 - p.x); R3E.C.open = 1 - (clamp(dd1, b.dmin, b.cw) - b.dmin) / Math.max(0.001, b.cw - b.dmin); }
        else R3E.C.open = 1 - (clamp(b.cx + b.cw / 2 - p.x, b.dmin, b.cw / 2) - b.dmin) / Math.max(0.001, b.cw / 2 - b.dmin);
      }
    }
    if (s0) track(s0);
    if (id === 'co') { openSoon(); return; }      // 381번: 여닫기만 바뀜 — 다음 화면 한 장에 한 번 커튼만(단추줄 · 막대도 같이 — 손을 떼면 pointerup이 render)
    R3E.layout(); render(false);
  }
  function openSoon() { R3E.OPDUE = true; invalidate(); }      // 381번: 다음 그리기 맨 앞에서 한 번(frame) — 손가락 움직임이 여러 번이어도 화면 한 장에 한 번
  function nudge(k, d) {
    var b, z, v, s0 = sizeNow();
    if (kindNow() === 'blind') { b = R3E.BB(); z = R3E.blOf(b.j); if (k === 'w') z.w = clamp(Math.round((b.w + d * 0.01) * 100) / 100, b.minW, b.maxW); else z.bot = clamp(Math.round((b.bot - d * 0.01) * 100) / 100, 0, b.botMax); }
    else {
      b = R3E.CB(); z = R3E.szOf(b.key);
      if (k === 'w') { v = clamp(Math.round((b.cw + d * 0.01) * 100) / 100, b.minW, b.maxW); z.w = v; z.cx = b.cx; z.mode = 'free'; z.full = v >= b.maxW - 0.0005; }      // 266번: 가로 숫자를 바꾸면 '직접'(가운데는 그대로)
      else if (k === 'ml' || k === 'mr') { z.mode = 'win'; z.ml = b.ml; z.mr = b.mr; z[k] = clamp(Math.round((b[k] + d * 0.01) * 100) / 100, 0, k === 'ml' ? b.mlMax : b.mrMax); }      // 266번: 창 기준 — 그쪽 여유만
      else if (k === 'bw' || (k === 'h' && b.hem === 'win')) { z.hem = 'win'; z.bot = null; z.below = clamp(Math.round((b.below + d * 0.01) * 100) / 100, 0, b.usill); }      // 266번: 창 아래 ○ cm — 높이 단추도 창 아래 길이를 바꾼다
      else { z.hem = 'floor'; z.bot = null; z.gap = clamp(Math.round((b.botY - d * 0.01) * 100) / 100, 0, b.botMax); }      // 높이는 아랫단이 움직인다(다는 높이는 방에서 위 손잡이로) — 266번: 바닥까지면 바닥에서 뜬 거리      // 세로는 아랫단이 움직인다(다는 높이는 방에서 위 손잡이로)
    }
    track(s0); R3E.layout(); R3E.sharesDirty = true; render(false);
  }
  function nudgeStop() { if (!R3E.NUDGE) return; clearTimeout(R3E.NUDGE.t); R3E.NUDGE = null; R3E.hgNu(null); R3E.traySig = ''; R3E.paintUI(); }
  function nudgeStart(k, d) {
    nudgeStop(); keep(); R3E.NUDGE = { t: 0 }; R3E.hgNu(k); nudge(k, d);
    R3E.NUDGE.t = setTimeout(function again() { if (!R3E.NUDGE) return; nudge(k, d); R3E.NUDGE.t = setTimeout(again, 70); }, 420);
  }
  function pinchDist() { var it = R3E.PINCH.values(), a = it.next().value, b = it.next().value; return a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0; }
  function endDrag() { try { endDrag0(); } finally { R3E.drag = null; } }      // 369번: 뒷정리가 어긋나도 붙잡은 손가락은 꼭 놓는다
  function endDrag0() {
    var wasLook = !!(R3E.drag && R3E.drag.type === 'look');      // 507번(4층): 회전 종료 시 정밀 속지 배경 즉시 복원
    if (R3E.drag && (R3E.drag.type === 'fur' || R3E.drag.type === 'rot' || R3E.drag.type === 'grip')) R3E.PBR_OPT.markBounceDirty();
    if (R3E.drag && R3E.drag.type === 'grip') {
      R3E.hgAct(''); R3E.hgWake(1400); R3E.PBR_OPT.markShadowDirty();
      if ((R3E.drag.id === 'co' || R3E.drag.id === 'cl') && R3E.flushCurtFast) R3E.flushCurtFast();
    }
    R3E.PBR_OPT.setDragging(false);
    if (R3E.ghost) { R3E.ghost.remove(); R3E.ghost = null; }
    R3E.stage.classList.remove('aim');
    if (R3E.drag && R3E.drag.chip) R3E.drag.chip.classList.remove('lifted');
    R3E.canvas.style.cursor = '';
    R3E.drag = null;
    if (wasLook) invalidate();
  }
  // 293번 · 390번: 빛 조절 — 막대는 손가락을 그대로 따라오고, 달·해 캡슐은 누르면 즉시 · 잡고 옆으로 밀면 스르르 흐름
  function dnTarget(dx, btnKey) {      // 미는 방향 우선(왼쪽=밤 · 오른쪽=낮), 이미 그 상태면 잡은 단추 쪽으로
    var curN = isNightNow(), wantN = dx < 0;
    if (wantN === curN) wantN = (btnKey === 'min');
    return wantN;
  }
  function dnClear() {
    var dn = $('ltdn'); if (dn) { dn.classList.remove('drag'); var ng = $('ltng'), dy = $('ltdy'); if (ng) ng.classList.remove('hint'); if (dy) dy.classList.remove('hint'); }
  }
  function onKey(e) {      // 자판으로도 숫자를 적는다 — 숫자판이 열려 있을 때만(앱의 다른 자판은 건드리지 않는다)
    if (!R3E.ALIVE || !R3E.NUM.key) return;
    if (R3E.NUM.i < 0) { if (e.key === 'Enter') { e.preventDefault(); panelNext(); } return; }
    if (/^[0-9]$/.test(e.key)) keyPress(e.key); else if (e.key === 'Backspace') keyPress('del'); else if (e.key === 'Enter') { e.preventDefault(); keyPress('go'); }
  }
  function goBack() {
    if (R3E.GUEST) { R3E.guestEnd({ ok: false }); return; }      // 260번      // 앱의 ← · 머리의 '뒤로' — 끌던 것 → 펼친 것 → 숫자 칸 → 밑단 보기 → 속지 → 겉지 → 측정 → 닫기(고친 것은 room3d에 남는다)
    if (!R3E.ALIVE) return;
    if (R3E.drag) { var d0 = R3E.drag; endDrag(); if (d0.type === 'fur') { d0.it.ghost = false; d0.it.gx = d0.it.gz = null; R3E.buildFurs(); } render(); return; }
    if (R3E.S.kopen) { R3E.S.kopen = false; R3E.paintUI(); return; }
    if (R3E.NUM.key && R3E.NUM.i >= 0 && !R3E.NUM.seq) { R3E.NUM.i = -1; R3E.NUM.buf = ''; R3E.paintPanel(); return; }
    if (R3E.S.view === 'hem' || R3E.S.view === 'corner') { R3E.setView('eye'); return; }
    if (!R3E.BLD && R3E.UNDO.length > R3E.UB) { undo(); return; }      // 361번(결정 #570): 이 단계에 들어온 뒤 바꾼 것을 하나씩 되돌리고, 들어올 때 모습이 되면 아래 줄로 앞 단계(속커튼 → 겉커튼 → 측정 → 닫기). 짓기는 341번 그대로(backBuild)
    if (R3E.S.step === 'cur' && R3E.S.part === 'sheer' && kindNow() === 'double') { keep(); R3E.S.part = 'drape'; render(); return; }
    if (R3E.S.step === 'cur') { if (R3E.FIN) { finish(false); return; } goStep('measure', true); return; }      // 296번: 마무리면 닫고 원단 고르기로
    if (R3E.BLD && backBuild()) return;      // 341번: 공간 짓기 중에는 한 단계 앞으로
    finish(false);
  }
  // 341번: 공간 짓기 중 뒤로(탭의 뒤로 · 머리의 '뒤로') = 한 단계 앞으로. 전에는 측정에서 뒤로가 곧장 닫혀, 앱이 지은 값을 못 받고 짓던 공간을 통째로 버렸음
  //  다 지은 장면 → 마지막 물음으로 · 숫자를 한 칸씩 넣는 중 → 앞 칸 · 가로 → 세로로 펴진 바닥 → 한 칸 접음 · 그 밖 → 되돌리기 한 번(되돌리기 단추와 같음)
  //  되돌릴 것이 없을 때(아직 아무것도 짓지 않음)만 전처럼 닫힘
  function backBuild() {
    if (R3E.ENDV) { var l = R3E.Q.measure.filter(function (k) { return !skip(k); }); R3E.ENDV = false; R3E.S.q = l[l.length - 1] || null; R3E.setView('top'); R3E.sharesDirty = true; render(); return true; }
    if (R3E.NUM.key && R3E.NUM.seq && R3E.NUM.i > 0) { R3E.NUM.buf = ''; R3E.NUM.i--; R3E.paintPanel(); return true; }
    if (R3E.NUM.key && R3E.NUM.sub != null && R3E.NUM.sub > 0 && R3E.NUM.i < 0) { R3E.NUM.sub--; var fk = R3E.NUM.sub === 0 ? 'w' : 'd', fa = R3E.FL[fk]; tween(R3E.BMS || 450, function (t) { R3E.FL[fk] = fa + (0.03 - fa) * t; }); R3E.paintPanel(); return true; }
    var now = pack(); if (R3E.UNDO.some(function (u) { return u !== now; })) { undo(); return true; }
    return false;
  }

  return { keep: keep, settleStep: settleStep, undo: undo, curNext: curNext, boxWall: boxWall, aim: aim, planeAt: planeAt, floorAt: floorAt, wallHit: wallHit, thingAt: thingAt, winMove: winMove, select: select, goStep: goStep, advance: advance, nextStep: nextStep, setBox: setBox, pickOpt: pickOpt, panelNext: panelNext, buildSub: buildSub, finishNum: finishNum, commitNumBuf: commitNumBuf, keyPress: keyPress, place: place, gripMove: gripMove, openSoon: openSoon, nudge: nudge, nudgeStop: nudgeStop, nudgeStart: nudgeStart, pinchDist: pinchDist, endDrag: endDrag, endDrag0: endDrag0, dnTarget: dnTarget, dnClear: dnClear, onKey: onKey, goBack: goBack, backBuild: backBuild };
  };
})();
