(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['room3d-furniture.js']='20261512';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// room3d-furniture.js — 입체 방 가구 묶음(코드 정리 4단계 · 문서 #1021 · AI 할 일 #274)
//  room3d.js 엔진에서 가구 함수 80개(소파 · 침대 · 식탁 · 의자 · 책상 · 수납장 · 에어컨 · TV · 냉장고 · 스탠드 모양 만들기 · 놓기 · 돌리기 · 부딪힘)를 옮겨 왔습니다. 함수 글은 그대로입니다.
//  상태 값은 엔진에 그대로 있고, 여기서는 R3E.이름으로 읽고 씁니다(R3E = 엔진이 넘겨주는 창구 — 다른 묶음의 함수도 R3E로 부릅니다).
//  엔진에 남은 함수(clamp · invalidate 등)는 맨 위에서 같은 이름으로 받아 둡니다. 모양을 모으는 그릇 Acc(와 그 기능들)는 엔진 문장에 붙어 있어 엔진에 둡니다.
(function () {
  'use strict';
  window.RedamRoom3DFurniture = function (R3E) {
  var Acc = R3E.Acc, applySize = R3E.applySize, clamp = R3E.clamp, gshAt = R3E.gshAt, gshLegAt = R3E.gshLegAt, idMat = R3E.idMat, invalidate = R3E.invalidate, render = R3E.render, surfHex = R3E.surfHex, tween = R3E.tween, wlen = R3E.wlen;

  function gray(a) { var v = Math.round(clamp(a, 0, 1) * 255); return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  function furNow(it) { return { w: it.w, d: it.d, h: it.h, x: it.x, z: it.z }; }
  function furGlide(it, from) {      // 규격을 바꾸면 가구도 부드럽게 바뀐다
    var to = furNow(it), ks = ['w', 'd', 'h', 'x', 'z'], id = it.gl = (it.gl || 0) + 1;
    if (R3E.CALM) { buildFurs(); return; }
    ks.forEach(function (k) { it[k] = from[k]; }); buildFurs();
    tween(300, function (t) { if (it.gl !== id) return; ks.forEach(function (k) { it[k] = from[k] + (to[k] - from[k]) * t; }); buildFurs(); },
      function () { if (it.gl !== id) return; ks.forEach(function (k) { it[k] = to[k]; }); buildFurs(); R3E.sharesDirty = true; render(); });
  }
  function partsOf(it) {      // [너비, 높이, 깊이, x, y, z] — 등이 -z 쪽
    var w = it.w, h = it.h, d = it.d, sh, e;
    switch (it.type) {
      case 'sofa': sh = h * 0.5; return [[w, sh, d, 0, sh / 2, 0], [w, h - sh, 0.22, 0, sh + (h - sh) / 2, -d / 2 + 0.11], [0.18, (h - sh) * 0.5, d - 0.22, -(w / 2 - 0.09), sh + (h - sh) * 0.25, 0.11], [0.18, (h - sh) * 0.5, d - 0.22, w / 2 - 0.09, sh + (h - sh) * 0.25, 0.11]];
      case 'bed': sh = Math.min(0.5, h * 0.55); return [[w, sh, d - 0.08, 0, sh / 2, 0.04], [w, h, 0.08, 0, h / 2, -d / 2 + 0.04]];
      case 'table': e = 0.06; return [[w, 0.05, d, 0, h - 0.025, 0]].concat([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(function (s) { return [e, h - 0.05, e, s[0] * (w / 2 - e), (h - 0.05) / 2, s[1] * (d / 2 - e)]; }));
      case 'chair': sh = Math.min(0.45, h * 0.53); e = 0.04; return [[w, 0.05, d, 0, sh - 0.025, 0], [w, h - sh, e, 0, sh + (h - sh) / 2, -d / 2 + e / 2]].concat([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(function (s) { return [e, sh - 0.05, e, s[0] * (w / 2 - e), (sh - 0.05) / 2, s[1] * (d / 2 - e)]; }));
      case 'desk': return [[w, 0.04, d, 0, h - 0.02, 0], [0.04, h - 0.04, d - 0.04, -(w / 2 - 0.02), (h - 0.04) / 2, 0], [0.04, h - 0.04, d - 0.04, w / 2 - 0.02, (h - 0.04) / 2, 0], [w - 0.08, (h - 0.04) * 0.45, 0.02, 0, (h - 0.04) * 0.775, -d / 2 + 0.03]];
      case 'display': return [[w, h * 0.35, d, 0, h * 0.175, 0], [w, h * 0.65, d - 0.05, 0, h * 0.675, -0.025]];
      case 'sink': return sinkParts(it);      // 344번
      default: return [[w, h, d, 0, h / 2, 0]];
    }
  }
  // 344번: 싱크대 — 아래장(높이 it.h = 상판 높이, 처음 85 cm · 높이 손잡이로 고침) · 상판 · 개수대 자리 · 위장(바닥에서 1.5 m ~ 2.25 m, 깊이 35 cm, 시안 값).
  //  위장은 같은 벽의 창 자리(양옆 3 cm 더)를 비켜 그 양옆에만 — 창 밑 싱크대 · 위장과 아래장 사이에 낀 창이 그대로 그려짐. 위장은 높이(it.h)에 안 들어감 → 340번 '천 아랫단이 가구보다 높으면 밑으로'가 상판 높이로 셈
  function sinkParts(it) {
    var w = it.w, h = it.h, d = it.d, out = [[w, h - 0.04, d - 0.05, 0, (h - 0.04) / 2, -0.025], [w, 0.04, d, 0, h - 0.02, 0], [Math.min(0.8, w * 0.4), 0.012, d * 0.6, w * 0.15, h + 0.006, 0.02]];
    if (!(it.si && it.si[1] === 1)) return out;
    var y0 = 1.5, y1 = Math.min(R3E.R.H, 2.5) - 0.003 /* 363번(결정 #571): 천장까지 붙이되 천장이 2.5 m를 넘으면 2.5 m에서 멈춤 — 0.003은 천장 면과 겹쳐 깜빡이지 않게 */, ud = 0.35, uc = [it.x, it.z, -it.x, -it.z][it.wall || 0], segs = [[-w / 2, w / 2]];      // uc: 싱크대 가운데의 벽 위 자리(창 x와 같은 자)
    if (y1 - y0 < 0.2) return out;
    R3E.WINS.forEach(function (o) {
      if (o.wall !== it.wall || o.top <= y0) return;
      var a = o.x - o.w / 2 - 0.03 - uc, b = o.x + o.w / 2 + 0.03 - uc, nx = [];
      segs.forEach(function (sg) { if (b <= sg[0] || a >= sg[1]) { nx.push(sg); return; } if (a > sg[0]) nx.push([sg[0], a]); if (b < sg[1]) nx.push([b, sg[1]]); });
      segs = nx;
    });
    segs.forEach(function (sg) { if (sg[1] - sg[0] > 0.15) out.push([sg[1] - sg[0], y1 - y0, ud, (sg[0] + sg[1]) / 2, (y0 + y1) / 2, -d / 2 + ud / 2]); });
    return out;
  }
  function legs4(A, w, d, inX, inZ, h, r, o) { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.leg(s[0] * (w / 2 - inX), s[1] * (d / 2 - inZ), h, r, o); }); }
  function doorLines(A, w, y0, y1, z, n) { for (var i = 1; i < n; i++) { var x = -w / 2 + w / n * i; A.seam(x, y0, z, x, y1, z); } }
  function furMix(a, b, t) { return '#' + new R3E.THREE.Color(a).lerp(new R3E.THREE.Color(b), t).getHexString(); }
  function furCol(hex, c) {
    if (R3E.FURFIX[c]) return R3E.FURFIX[c];
    if (!hex) return null;      // 색을 안 잰 가구 — 빗금
    switch (c) { case 'leg': return furMix(hex, '#2a2723', 0.5); case 'soft': return furMix(hex, '#ffffff', 0.12); case 'back': return furMix(hex, '#2a2723', 0.12); case 'trim': return furMix(hex, '#2a2723', 0.1); case 'shade': return '#F3EFE7'; default: return hex; }
  }
  // 404번: 소파 등받이 쿠션 단면 — 뒷면은 등받이 틀에 수직 밀착(빈 삼각 틈 제거), 아랫면은 방석에 수평 밀착, 앞면은 허리 쪽이 도톰하고 위로 갈수록 자연스럽게 기운 둥근 쿠션
  function sofaBackGeo(w, h, db, dt) {
    w = Math.max(0.02, w); h = Math.max(0.04, h); db = Math.max(0.04, db); dt = clamp(dt, db * 0.45, db);
    var rb = Math.min(0.022, db * 0.16, h * 0.14), rt = Math.min(0.048, dt * 0.46, h * 0.28), rbk = Math.min(0.028, dt * 0.30, h * 0.18);
    var s = new R3E.THREE.Shape();
    s.moveTo(0, 0); s.lineTo(db - rb, 0); s.quadraticCurveTo(db, 0, db, rb);
    s.lineTo(dt, h - rt); s.quadraticCurveTo(dt, h, dt - rt, h);
    if (dt - rt > rbk + 0.002) s.lineTo(rbk, h);
    s.quadraticCurveTo(0, h, 0, h - rbk); s.lineTo(0, 0);
    var g = new R3E.THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals();
    return g;
  }
  // 소파 · 모던 다리형 — 다리 14.5 · 앉는 높이 43 · 팔걸이 폭 14 × 높이 63 · 전체 폭 수직 등받이 틀 + 밀착형 테이퍼 등받이 쿠션 (404번: 옆면 삼각 틈·뜬 모서리·단차 해소)
  function sofaLeg(A, it) {
    var w = it.w, d = it.d, h = it.h, sh = Math.min(0.43, h * 0.55), fr = Math.max(0.06, Math.min(0.3, sh - 0.08)), lg = Math.max(0.02, Math.min(0.145, fr - 0.06)), aw = Math.min(0.14, w * 0.12), ah = Math.max(fr + 0.04, Math.min(0.63, h - 0.1));
    var bt = Math.min(0.14, d * 0.16), zbf = -d / 2 + bt, bhTop = Math.min(h - 0.06, Math.max(ah + 0.04, sh + (h - sh) * 0.68)), bh = Math.max(0.04, bhTop - fr);
    var n = w > 2.5 ? 4 : w > 1.5 ? 3 : w > 1.1 ? 2 : 1, iw = w - 2 * aw, cw = iw / n, sd = Math.max(0.04, d - bt - 0.004);
    var ch = Math.max(0.05, h - sh - 0.001), cdb = Math.min(0.20, sd * 0.30), cdt = Math.max(0.07, cdb * 0.58), i, cx;
    A.box(w, Math.max(0.02, fr - lg), d, 0, (lg + fr) / 2, 0);
    A.box(w, bh, bt, 0, fr + bh / 2, -d / 2 + bt / 2);      // 404번: 뒷틀 전체 폭(팔걸이와 겹침·단차 없이 매끄럽게 이어짐)
    [-1, 1].forEach(function (s) { A.box(aw, Math.max(0.02, ah - fr), Math.max(0.04, d - bt), s * (w / 2 - aw / 2), fr + Math.max(0.02, ah - fr) / 2, zbf + Math.max(0.04, d - bt) / 2); });
    for (i = 0; i < n; i++) {
      cx = -iw / 2 + cw * (i + 0.5);
      A.box(cw - 0.012, Math.max(0.02, sh - fr), sd, cx, (fr + sh) / 2, zbf + 0.002 + sd / 2, { c: 'soft' });
      A.add(sofaBackGeo(cw - 0.014, ch, cdb, cdt), cx, sh + 0.001, zbf + 0.002, { c: 'soft' });
    }
    var lx = w / 2 - 0.07, lz = d / 2 - 0.07;
    [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].concat(w > 2.4 ? [[0, -lz], [0, lz]] : []).forEach(function (p) { A.leg(p[0], p[1], lg, 0.017); });
  }
  // 침대 · 모던 다리형 — 바닥에서 13.5 cm 띄운 틀 · 쿠션 머리판(조금 기움) · 베개 · 이불선 (시안 bedLeg — 머리판은 침대 폭 그대로, 낮은 침대는 높이로 줄임)
  function furPillows(A, w, d, y, n, back) {      // 358번: 베개는 머리판 쪽이 높게 기댐(전에는 반대로 기울어 머리 쪽이 낮고 매트리스에 7 cm 파묻혔음). back = 머리판 앞면, y = 매트리스 윗면
    var pw = n === 1 ? Math.min(0.7, w - 0.3) : Math.min(0.62, w / 2 - 0.1), a = 0.3, hy = 0.06, hz = 0.18, ca = Math.cos(a), sa = Math.sin(a);
    var yc = y + hy * ca + hz * sa - 0.01, zc = back + 0.01 + hy * sa + hz * ca;      // 가장 낮은 모서리가 매트리스에 1 cm만 눌림 · 머리판에서 1 cm 앞
    for (var i = 0; i < n; i++) { var x = n === 1 ? 0 : (i ? 1 : -1) * (pw / 2 + 0.04); A.box(pw, 2 * hy, 2 * hz, x, yc, zc, { rx: a, c: 'linen' }); }
  }
  function furDuvet(A, w, d, y) {
    var len = d - 0.62, z0 = d / 2 - len / 2 - 0.015;
    A.box(w + 0.03, 0.05, len, 0, y + 0.02, z0, { c: 'linen' });
    [-1, 1].forEach(function (s) { A.box(0.012, 0.16, len, s * (w / 2 + 0.021), y - 0.06, z0, { c: 'linen' }); });
    A.box(w + 0.03, 0.03, 0.28, 0, y + 0.06, z0 - len / 2 + 0.14, { c: 'linen' });      // 접어 내린 이불 윗단
    A.seam(-w / 2, y + 0.076, z0 - len / 2 + 0.28, w / 2, y + 0.076, z0 - len / 2 + 0.28);
  }
  function bedLeg(A, it) {
    var w = it.w, d = it.d, h = it.h, top = Math.min(0.5, h * 0.55), lg = Math.min(0.135, top * 0.27), fr = top - 0.2 > lg + 0.04 ? top - 0.2 : (lg + top) / 2;
    var hh = h - lg, ln = 0.07, zh = -d / 2 + 0.05 * Math.cos(ln) + hh / 2 * Math.sin(ln) + 0.002;      // 358번: 머리판이 뒤로 기운 만큼 앞으로 — 윗모서리가 등(벽 쪽 −d/2)을 넘지 않게(전에는 3 cm 벽 속으로 들어가 보였음)
    var back = zh + 0.05 * Math.cos(ln) - (top - lg - hh / 2) * Math.sin(ln);      // 358번: 매트리스 높이에서 머리판 앞면 — 베개가 여기에 기댐
    A.box(w, fr - lg, d - 0.08, 0, (lg + fr) / 2, 0.04);
    A.box(w - 0.04, top - fr, d - 0.14, 0, fr + (top - fr) / 2, 0.05, { c: 'linen' });
    A.box(w, hh, 0.1, 0, lg + hh / 2, zh, { rx: -ln, c: 'soft' });
    var zf = zh + 0.055;
    [0.72, 0.88].forEach(function (k) { var y = lg + (h - lg) * k; if (y < h - 0.04 && y > top + 0.04) A.seam(-w / 2, y, zf + (y - lg - (h - lg) / 2) * -0.07, w / 2, y, zf + (y - lg - (h - lg) / 2) * -0.07); });
    legs4(A, w, d - 0.08, 0.07, 0.07, lg, 0.018);
    furPillows(A, w, d, top, w > 1.3 ? 2 : 1, back);
    furDuvet(A, w - 0.04, d, top);
  }
  // 식탁 · 직사각 — 얇은 상판 2.4 cm · 안쪽으로 비스듬한 네 다리 (시안 tblRect)
  function tblRect(A, it) {
    var w = it.w, d = it.d, h = it.h, t = 0.024, ix = 0.13, iz = 0.1;
    A.box(w, t, d, 0, h - t / 2, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.rod(s[0] * (w / 2 - ix + 0.04), 0, s[1] * (d / 2 - iz + 0.03), s[0] * (w / 2 - ix), h - t, s[1] * (d / 2 - iz), 0.018, { c: 'leg' }); });
  }
  // 의자 · 식탁 의자 — 앉는 높이 44 · 뒷다리가 등받이까지 · 등살 두 줄 (시안 chDining)
  function chDining(A, it) {
    var w = it.w, d = it.d, h = it.h, sh = Math.min(0.44, h * 0.55), e = 0.022;
    A.box(w, 0.03, d, 0, sh - 0.015, 0, { c: 'soft' });
    [[-1, 1], [1, 1]].forEach(function (s) { A.leg(s[0] * (w / 2 - 0.03), s[1] * (d / 2 - 0.03), sh - 0.03, 0.014); });
    [-1, 1].forEach(function (s) { A.rod(s * (w / 2 - 0.03), 0, -d / 2 + 0.03, s * (w / 2 - 0.03), h, -d / 2 - 0.02, 0.014, { c: 'leg' }); });
    A.box(w - 0.05, 0.07, e, 0, h - 0.06, -d / 2 - 0.012, { rx: -0.1 });
    A.box(w - 0.05, 0.03, e, 0, sh + 0.17, -d / 2 + 0.003, { rx: -0.1 });
  }
  // 의자 · 사무 의자 — 가운데 기둥 · 다섯 발 · 팔걸이 (시안 chOffice — 지금 앱의 '사무 의자' 규격(높이 1 m 넘음)이면 이 모양)
  function chOffice(A, it) {
    var d = it.d, h = it.h, i;
    for (i = 0; i < 5; i++) { var a = i / 5 * Math.PI * 2; A.rod(0, 0.07, 0, Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3, 0.016, { c: 'leg' }); }
    A.cyl(0.025, 0.025, 0.34, 0, 0.07 + 0.17, 0, { c: 'leg' });
    A.box(0.5, 0.07, 0.48, 0, 0.435, 0.02, { c: 'soft' });
    A.box(0.46, h - 0.58, 0.05, 0, 0.58 + (h - 0.58) / 2, -d / 2 + 0.06, { rx: -0.12 });
    A.rod(0, 0.42, -0.12, 0, 0.62, -d / 2 + 0.07, 0.018, { c: 'leg' });
    [-1, 1].forEach(function (s) { A.box(0.025, 0.18, 0.025, s * 0.27, 0.56, 0.0, { c: 'leg' }); A.box(0.06, 0.025, 0.25, s * 0.27, 0.66, 0.02, { c: 'leg' }); });
    A.sh(0.62, 0.62, 0, 0, 0.8);
  }
  // 책상 · 가는 네 다리 — 상판 2.8 cm · 가는 철 다리 (시안 deskMin)
  function deskMin(A, it) {
    var w = it.w, d = it.d, h = it.h, t = 0.028;
    A.box(w, t, d, 0, h - t / 2, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.box(0.025, h - t, 0.025, s[0] * (w / 2 - 0.03), (h - t) / 2, s[1] * (d / 2 - 0.03), { c: 'leg' }); });
  }
  // 수납장 · 기본 — 몸통 + 안으로 들어간 받침 6 cm + 문 나눔선(50 cm마다), 낮은 장(90 cm 아래)은 위에 서랍선 (시안 붙박이장 모양을 높이 그대로 — 지금 앱의 낮은 장 · 높은 장 · 폰에서 잰 옷장 모두)
  function cabBase(A, it) {
    var w = it.w, d = it.d, h = it.h, z = d / 2 + 0.001, b = Math.min(0.06, h * 0.12), n = Math.max(2, Math.round(w / 0.5)), low = h <= 0.9, yd = h - 0.16;
    A.box(w, h - b, d, 0, b + (h - b) / 2, 0);
    A.box(w - 0.02, b, d - 0.04, 0, b / 2, -0.02, { c: 'back' });
    if (low && yd > b + 0.12) { doorLines(A, w, b + 0.01, yd, z, n); A.seam(-w / 2 + 0.005, yd, z, w / 2 - 0.005, yd, z); doorLines(A, w, yd, h - 0.008, z, Math.max(2, Math.round(w / 0.8))); }
    else doorLines(A, w, b + 0.01, h - 0.01, z, n);
  }
  // 장식장 · 열린 책장 — 옆판 · 위판 · 받침 · 뒤판 · 선반(높이에 따라 1~6단), 1 m 넘게 넓으면 가운데 칸막이 (시안 shelf)
  function dispShelf(A, it) {
    var w = it.w, d = it.d, h = it.h, t = 0.018, i, n = Math.max(1, Math.round((h - 0.08) / 0.32) - 1);
    [-1, 1].forEach(function (s) { A.box(t, h, d, s * (w / 2 - t / 2), h / 2, 0); });
    A.box(w - 2 * t, t, d, 0, h - t / 2, 0);
    A.box(w - 2 * t, 0.06, d - 0.02, 0, 0.03, 0.01);
    A.box(w - 2 * t, h - t - 0.06, 0.006, 0, 0.06 + (h - t - 0.06) / 2, -d / 2 + 0.003, { c: 'back' });
    for (i = 1; i <= n; i++) A.box(w - 2 * t, t, d - 0.01, 0, 0.06 + (h - t - 0.06) * i / (n + 1), 0.005);
    if (w > 1.0) A.box(t, h - t - 0.06, d - 0.01, 0, 0.06 + (h - t - 0.06) / 2, 0.005);
  }
  // 393번: 에어컨용 둥근 모서리 평면 도형(XY 중심 0)
  function acRR(w, h, r) {
    var s = new R3E.THREE.Shape(), hw = w / 2, hh = h / 2, rr = Math.min(r, hw * 0.46, hh * 0.46);
    s.moveTo(-hw + rr, -hh); s.lineTo(hw - rr, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
    s.lineTo(hw, hh - rr); s.quadraticCurveTo(hw, hh, hw - rr, hh);
    s.lineTo(-hw + rr, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
    s.lineTo(-hw, -hh + rr); s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
    return s;
  }
  // ───── 352번(결정 #562 · 화면 확인 #50 시안): 새 모양 — 시안 index.html의 '모양 만들기'를 그대로 옮김(치수 · 다리 굵기 · 나눔선 자리 모두 시안 값). 폰에서 잰 치수로 지어도 무너지지 않게 높이로 줄이는 곳만 더함 ─────
  function furOpt(it) { var r = sizesOf(it)[0]; return r ? (r[(it.si || [])[0]] || r[0]) : {}; }      // 고른 규격 칸(카우치 방향 · TV 종류 · 갓 모양을 읽음)
  function accInto(A, B, dz) {      // 다른 그릇에 지은 조각을 앞뒤로 dz만큼 옮겨 담음
    B.p.forEach(function (p) { p.z += dz; A.p.push(p); });
    for (var i = 0; i < B.s.length; i += 3) A.s.push(B.s[i], B.s[i + 1], B.s[i + 2] + dz);
    B.shs.forEach(function (s) { A.sh(s[0], s[1], s[2], s[3] + dz, s[4]); });
  }
  // 소파 · 카우치형 — 한쪽 자리가 앞으로 길게. 앱에서는 깊이(it.d)가 카우치 끝까지(시안 170 cm), 등받이 쪽 깊이는 98 cm(얕은 잰 소파면 깊이의 58%)
  function sofaCouch(A, it) {
    var o = furOpt(it), D = it.d, d = Math.min(0.98, D * 0.58), B = new Acc();
    sofaCouchAt(B, it.w, d, it.h, o.side || 1, D);
    accInto(A, B, -(D - d) / 2);
  }
  function sofaCouchAt(A, w, d, h, s, cd) {
    var cwid = Math.min(0.85, w * 0.35), sh = Math.min(0.43, h * 0.55), fr = Math.max(0.06, Math.min(0.3, sh - 0.08)), lg = Math.max(0.02, Math.min(0.145, fr - 0.06)), aw = Math.min(0.14, w * 0.12), ah = Math.max(fr + 0.04, Math.min(0.63, h - 0.1));
    var bt = Math.min(0.14, d * 0.16), zbf = -d / 2 + bt, bhTop = Math.min(h - 0.06, Math.max(ah + 0.04, sh + (h - sh) * 0.68)), bh = Math.max(0.04, bhTop - fr);      // 404번: 카우치형도 전체 폭 수직 뒷틀 + 밀착형 테이퍼 쿠션
    var cx0 = s * (w / 2 - cwid / 2), restW = Math.max(0.1, w - aw - cwid), n = restW > 1.6 ? 3 : restW > 0.7 ? 2 : 1, cw = restW / n, sd = Math.max(0.04, d - bt - 0.004);
    var ch = Math.max(0.05, h - sh - 0.001), cdb = Math.min(0.20, sd * 0.30), cdt = Math.max(0.07, cdb * 0.58), i;
    A.box(w, Math.max(0.02, fr - lg), d, 0, (lg + fr) / 2, 0);
    A.box(cwid, Math.max(0.02, fr - lg), cd - d, cx0, (lg + fr) / 2, d / 2 + (cd - d) / 2);
    A.box(w, bh, bt, 0, fr + bh / 2, -d / 2 + bt / 2);
    A.box(aw, Math.max(0.02, ah - fr), Math.max(0.04, d - bt), -s * (w / 2 - aw / 2), fr + Math.max(0.02, ah - fr) / 2, zbf + Math.max(0.04, d - bt) / 2);
    var x0 = -s * (w / 2 - aw);      // 팔걸이 안쪽에서 카우치 쪽으로
    for (i = 0; i < n; i++) {
      var cx = x0 + s * cw * (i + 0.5);
      A.box(cw - 0.012, Math.max(0.02, sh - fr), sd, cx, (fr + sh) / 2, zbf + 0.002 + sd / 2, { c: 'soft' });
      A.add(sofaBackGeo(cw - 0.014, ch, cdb, cdt), cx, sh + 0.001, zbf + 0.002, { c: 'soft' });
    }
    var csd = Math.max(0.04, cd - bt - 0.004);
    A.box(cwid - 0.012, Math.max(0.02, sh - fr), csd, cx0, (fr + sh) / 2, zbf + 0.002 + csd / 2, { c: 'soft' });
    A.add(sofaBackGeo(cwid - 0.014, ch, cdb, cdt), cx0, sh + 0.001, zbf + 0.002, { c: 'soft' });
    A.seam(cx0 - cwid / 2 + 0.01, sh + 0.001, d / 2 + 0.05, cx0 + cwid / 2 - 0.01, sh + 0.001, d / 2 + 0.05);      // 카우치 방석 이음선
    var lx = w / 2 - 0.07, lz = d / 2 - 0.07;
    [[-lx, -lz], [lx, -lz], [0, -lz], [-s * lx, lz], [s * (w / 2 - cwid + 0.07), lz], [s * lx, cd - d / 2 - 0.07], [s * (w / 2 - cwid + 0.07), cd - d / 2 - 0.07]].forEach(function (p) { A.leg(p[0], p[1], lg, 0.017); });
    A.sh(w, d, 0, 0).sh(cwid, cd - d, cx0, d / 2 + (cd - d) / 2);
  }
  // 소파 · 낮은 모듈형 — 바닥에 붙은 낮은 덩어리 · 밀착형 등받이 쿠션 (404번: 뒷틀 관통·방석 들뜸 해소)
  function sofaLow(A, it) {
    var w = it.w, d = it.d, h = it.h, aw = Math.min(0.22, w * 0.14), bt = Math.min(0.22, d * 0.24), ft = Math.min(0.6, h - 0.05), sh = Math.min(0.43, ft - 0.1), fr = Math.min(0.3, sh - 0.06), n = w > 2.5 ? 4 : w > 1.6 ? 3 : 2, iw = w - 2 * aw, cw = iw / n, zbf = -d / 2 + bt, sd = Math.max(0.04, d - bt - 0.004), ch = Math.max(0.05, h - sh - 0.001), cdb = Math.min(0.21, sd * 0.30), cdt = Math.max(0.09, cdb * 0.64), i, cx;
    A.box(w - 0.1, 0.025, d - 0.1, 0, 0.0125, 0, { c: 'leg' });
    A.box(w, fr - 0.025, d, 0, 0.025 + (fr - 0.025) / 2, 0, { c: 'back' });
    A.box(w, ft - fr, bt, 0, fr + (ft - fr) / 2, -d / 2 + bt / 2, { c: 'back' });
    [-1, 1].forEach(function (s) { A.box(aw, ft - fr, Math.max(0.04, d - bt), s * (w / 2 - aw / 2), fr + (ft - fr) / 2, zbf + Math.max(0.04, d - bt) / 2, { c: 'back' }); });
    for (i = 0; i < n; i++) {
      cx = -iw / 2 + cw * (i + 0.5);
      A.box(cw - 0.014, sh - fr, sd, cx, (fr + sh) / 2, zbf + 0.002 + sd / 2, { c: 'soft' });
      A.add(sofaBackGeo(cw - 0.018, ch, cdb, cdt), cx, sh + 0.001, zbf + 0.002, { c: 'soft' });
    }
  }
  // 소파 · 1인 라운지 체어 — 벌어진 가는 다리 · 방석에 맞물린 기운 등받이 · 앞뒤 팔걸이 기둥 (404번)
  function sofaLounge(A, it) {
    var w = it.w, d = it.d, h = it.h, sy = 0.3, sh = Math.min(0.43, h * 0.58), a = 0.22, ca = Math.cos(a), sa = Math.sin(a), bt = 0.095, bh = Math.max(0.18, (h - sh + 0.03) / ca);
    var seatBackZ = 0.04 - (d - 0.2) / 2, bcz = seatBackZ - (bh / 2) * sa + (bt / 2) * ca + 0.015, bcy = sh - 0.02 + (bh / 2) * ca + (bt / 2) * sa;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.rod(s[0] * (w / 2 - 0.02), 0, s[1] * (d / 2 - 0.02), s[0] * (w / 2 - 0.08), sy, s[1] * (d / 2 - 0.1), 0.016, { c: 'leg' }); });
    A.box(w - 0.1, 0.06, d - 0.14, 0, sy + 0.02, 0.01, { c: 'leg' });
    A.box(w - 0.14, sh - sy - 0.04, d - 0.2, 0, sy + 0.05 + (sh - sy - 0.04) / 2, 0.04, { c: 'soft' });
    A.box(w - 0.14, bh, bt, 0, bcy, bcz, { rx: -a, c: 'soft' });
    [-1, 1].forEach(function (s) {
      A.box(0.045, 0.035, d - 0.16, s * (w / 2 - 0.035), 0.57, 0.01, { c: 'leg' });
      A.rod(s * (w / 2 - 0.035), sy, d / 2 - 0.1, s * (w / 2 - 0.035), 0.555, d / 2 - 0.1, 0.012, { c: 'leg' });
      A.rod(s * (w / 2 - 0.035), sy, -d / 2 + 0.12, s * (w / 2 - 0.035), 0.555, -d / 2 + 0.12, 0.012, { c: 'leg' });
    });
  }
  // 소파 테이블 · 원형 2단(Ø70 + Ø50) · 타원 · 직사각(아래 선반)
  function ctNest(A, it) {
    var k = it.w / 1.05, hb = it.h, hs = hb - 0.055, rb = 0.35 * k, rs = 0.25 * k, xb = -0.175 * k, xs = 0.275 * k, zs = 0.08;
    A.cyl(rb, rb, 0.025, xb, hb - 0.0125, 0);
    [0, 1, 2].forEach(function (i) { var a = i / 3 * Math.PI * 2 + 0.5; A.rod(xb + Math.cos(a) * rb * 0.72, 0, Math.sin(a) * rb * 0.72, xb + Math.cos(a) * rb * 0.62, hb - 0.025, Math.sin(a) * rb * 0.62, 0.01, { c: 'leg' }); });
    A.cyl(rs, rs, 0.022, xs, hs - 0.011, zs);
    [0, 1, 2].forEach(function (i) { var a = i / 3 * Math.PI * 2 + 1.3; A.rod(xs + Math.cos(a) * rs * 0.75, 0, zs + Math.sin(a) * rs * 0.75, xs + Math.cos(a) * rs * 0.65, hs - 0.022, zs + Math.sin(a) * rs * 0.65, 0.009, { c: 'leg' }); });
    A.sh(rb * 2.1, rb * 2.1, xb, 0).sh(rs * 2.1, rs * 2.1, xs, zs, 0.8);
  }
  function ctOval(A, it) {
    var w = it.w, d = it.d, h = it.h;
    A.ell(w, d, 0.03, 0, h - 0.015, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.rod(s[0] * w * 0.3, 0, s[1] * d * 0.27, s[0] * w * 0.27, h - 0.03, s[1] * d * 0.22, 0.014, { c: 'leg' }); });
  }
  function ctRect(A, it) {
    var w = it.w, d = it.d, h = it.h, e = 0.028;
    A.box(w, 0.03, d, 0, h - 0.015, 0);
    A.box(w - 0.08, 0.018, d - 0.08, 0, 0.1, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.box(e, h - 0.03, e, s[0] * (w / 2 - 0.03), (h - 0.03) / 2, s[1] * (d / 2 - 0.03), { c: 'leg' }); });
  }
  // 수납장 · 벽에 띄운 거실장(바닥에서 15 cm) · 다리형 거실장 · 붙박이장(천장까지) · 화장대(둥근 거울 Ø55)
  function cabFloat(A, it) {
    var w = it.w, d = it.d, h = it.h, y0 = 0.15, z = d / 2 + 0.001;
    A.box(w, h, d, 0, y0 + h / 2, 0);
    doorLines(A, w, y0 + 0.008, y0 + h - 0.008, z, Math.max(2, Math.round(w / 0.6)));
    A.sh(w, d, 0, 0, 0.55);
  }
  function cabLeg(A, it) {
    var w = it.w, d = it.d, h = it.h, lg = Math.min(0.15, h * 0.3), z = d / 2 + 0.001, top = 0.022;
    A.box(w - 0.02, h - lg - top, d - 0.02, 0, lg + (h - lg - top) / 2, 0);
    A.box(w, top, d, 0, h - top / 2, 0);
    legs4(A, w, d, 0.06, 0.05, lg, 0.014);
    var yd = h - top - 0.1;
    A.seam(-w / 2 + 0.01, yd, z - 0.01, w / 2 - 0.01, yd, z - 0.01);
    doorLines(A, w - 0.02, lg + 0.008, yd, z - 0.01, Math.max(2, Math.round(w / 0.5)));
    doorLines(A, w - 0.02, yd, h - top - 0.006, z - 0.01, 2);
  }
  function cabTall(A, it) {
    var w = it.w, d = it.d, h = it.h, z = d / 2 + 0.001;
    A.box(w, h - 0.06, d, 0, 0.06 + (h - 0.06) / 2, 0);
    A.box(w - 0.02, 0.06, d - 0.04, 0, 0.03, -0.02, { c: 'back' });
    doorLines(A, w, 0.07, h - 0.01, z, Math.max(2, Math.round(w / 0.5)));
  }
  function cabVanity(A, it) {
    var w = it.w, d = it.d, h = it.h, z = d / 2 + 0.001, r = 0.275;
    A.box(w, h - 0.05, d, 0, 0.05 + (h - 0.05) / 2, 0);
    A.box(w - 0.04, 0.05, d - 0.04, 0, 0.025, -0.01, { c: 'leg' });
    A.seam(-w / 2 + 0.01, h - 0.16, z, w / 2 - 0.01, h - 0.16, z).seam(-w / 2 + 0.01, h * 0.45, z, w / 2 - 0.01, h * 0.45, z).seam(0, h - 0.16, z, 0, h - 0.008, z);
    A.box(0.04, 0.12, 0.04, 0, h + 0.06, -d / 2 + 0.06, { c: 'leg' });
    A.cyl(r, r, 0.02, 0, Math.max(h + 0.12 + r, 1.33 - r), -d / 2 + 0.06, { rx: Math.PI / 2, c: 'mirror' });
  }
  // 침대 · 호텔식 — 넓은 머리판(높이 110) + 양옆 협탁 42. 앱에서는 폭(it.w)이 협탁까지(퀸 155 + 협탁 둘 = 241) — 폭이 1.9 m보다 좁으면(잰 침대) 협탁 없이 넓은 머리판만
  function bedHotel(A, it) {
    var w = it.w, d = it.d, h = it.h, ns = w >= 1.9 ? 0.42 : 0, mw = ns ? w - 2 * ns - 0.02 : w, back = -d / 2 + 0.08, top = Math.min(0.52, h * 0.55), fr = top * 0.58, nh = Math.min(0.48, h * 0.44);
    A.box(mw - 0.06, 0.04, d - 0.14, 0, 0.02, 0.05, { c: 'leg' });
    A.box(mw, fr - 0.04, d - 0.08, 0, 0.04 + (fr - 0.04) / 2, 0.04);
    A.box(mw - 0.04, top - fr, d - 0.14, 0, fr + (top - fr) / 2, 0.05, { c: 'linen' });
    A.box(w, h, 0.08, 0, h / 2, -d / 2 + 0.04);
    if (ns) [-1, 1].forEach(function (s) {
      var x = s * (mw / 2 + ns / 2 + 0.01), z = back + 0.195;
      A.box(ns, nh, 0.39, x, nh / 2, z);
      A.seam(x - ns / 2 + 0.01, nh * 0.625, z + 0.196, x + ns / 2 - 0.01, nh * 0.625, z + 0.196);
    });
    furPillows(A, mw, d, top, 2, back);
    furDuvet(A, mw - 0.04, d, top);
  }
  // 침대 · 낮은 패밀리형 — 바닥에 낮게 · 세 면 가드(패밀리는 퀸 + 슈퍼싱글 두 매트리스)
  function bedLow(A, it) {
    var w = it.w, d = it.d, h = it.h, back = -d / 2 + 0.1, top = Math.min(0.3, h * 0.6), fam = w > 2.2, gh = Math.min(0.42, h - 0.05);
    A.box(w, 0.095, d, 0, 0.0475, 0);
    if (fam) { var q = w * 1.53 / 2.64; A.box(q - 0.06, top - 0.095, d - 0.14, -w / 2 + 0.04 + q / 2 - 0.03, 0.095 + (top - 0.095) / 2, 0.04, { c: 'linen' }); A.box(w - q - 0.06, top - 0.095, d - 0.14, w / 2 - 0.04 - (w - q) / 2 + 0.03, 0.095 + (top - 0.095) / 2, 0.04, { c: 'linen' }); }
    else A.box(w - 0.08, top - 0.095, d - 0.14, 0, 0.095 + (top - 0.095) / 2, 0.04, { c: 'linen' });
    A.box(w, h, 0.1, 0, h / 2, -d / 2 + 0.05, { c: 'soft' });
    [-1, 1].forEach(function (s) { A.box(0.04, gh, d - 0.1, s * (w / 2 - 0.02), gh / 2, 0.05); });
    furPillows(A, fam ? w * 0.58 : w, d, top, 2, back);
    if (fam) furPillows(A, w * 0.3, d, top, 1, back);
    A.seam(-w / 2 + 0.04, h * 0.62, -d / 2 + 0.101, w / 2 - 0.04, h * 0.62, -d / 2 + 0.101);
  }
  // 식탁 · 원형(가운데 기둥 · 둥근 받침) · 타원(판 다리 둘)
  function tblRound(A, it) {
    var r = it.w / 2, h = it.h;
    A.cyl(r, r, 0.018, 0, h - 0.009, 0, { seg: 48 });
    A.cyl(0.045, 0.05, h - 0.04, 0, 0.02 + (h - 0.04) / 2, 0, { c: 'leg' });
    A.cyl(0.3, 0.3, 0.02, 0, 0.01, 0, { c: 'leg', seg: 40 });
  }
  function tblOval(A, it) {
    var w = it.w, d = it.d, h = it.h;
    A.ell(w, d, 0.025, 0, h - 0.0125, 0);
    [-1, 1].forEach(function (s) { A.box(0.04, h - 0.025, d * 0.58, s * w * 0.3, (h - 0.025) / 2, 0, { c: 'leg' }); });
  }
  // 의자 · 둥근 팔걸이 의자 — 팔걸이가 둥글게 이어짐(앉는 높이 45 · 팔걸이 64)
  function chRound(A, it) {
    var w = it.w, d = it.d, sh = Math.min(0.45, it.h * 0.59), ah = Math.min(0.64, it.h - 0.02), rr = w / 2 - 0.03;
    A.box(w - 0.06, 0.03, d - 0.04, 0, sh - 0.015, 0.01, { c: 'soft' });
    legs4(A, w - 0.02, d, 0.04, 0.04, sh - 0.03, 0.015);
    A.add(new R3E.THREE.TorusGeometry(rr, 0.014, 8, 32, Math.PI), 0, ah, -0.02, { rx: -Math.PI / 2, c: 'leg' });
    [-1, 1].forEach(function (s) { A.rod(s * rr, sh, -0.02, s * rr, ah, -0.02, 0.011, { c: 'leg' }); });
    [0.3, 0.5, 0.7].forEach(function (k) { var a = Math.PI * k; A.rod(Math.cos(a) * rr, sh, -0.02 - Math.sin(a) * rr * 0.92, Math.cos(a) * rr, ah, -0.02 - Math.sin(a) * rr, 0.008, { c: 'leg' }); });
  }
  // 책상 · 서랍 붙은 책상(한쪽 서랍통) · 책장 붙은 학생 책상(책상 72 위로 선반, 전체 170 — 잰 책상이 1.2 m보다 낮으면 가는 네 다리 모양으로)
  function deskDrawer(A, it) {
    var w = it.w, d = it.d, h = it.h, t = 0.028, pw = 0.4, px = w / 2 - pw / 2 - 0.01, z = d / 2 - 0.02 + 0.001;
    A.box(w, t, d, 0, h - t / 2, 0);
    A.box(pw, h - t, d - 0.04, px, (h - t) / 2, -0.02);
    [0.36, 0.56].forEach(function (k) { A.seam(px - pw / 2 + 0.01, h * k, z, px + pw / 2 - 0.01, h * k, z); });
    [-1, 1].forEach(function (s) { A.box(0.025, h - t, 0.025, -w / 2 + 0.03, (h - t) / 2, s * (d / 2 - 0.03), { c: 'leg' }); });
  }
  function deskHutch(A, it) {
    var w = it.w, d = it.d, h = it.h, t = 0.025, dh = Math.min(0.8, Math.max(0.6, h - 0.985)), hd = 0.3, y0 = dh + 0.23;      // 358번: 책상 높이 = 전체 − 98.5 cm(규격 170.5 cm면 72 cm · 첫 선반 95 cm — 전과 같음). 폰에서 잰 책상 높이 그대로 그 위에 책장
    if (h < 1.2) { deskMin(A, it); return; }
    [-1, 1].forEach(function (s) { A.box(0.02, dh, d, s * (w / 2 - 0.01), dh / 2, 0); A.box(0.02, h - dh, hd, s * (w / 2 - 0.01), dh + (h - dh) / 2, -d / 2 + hd / 2); });
    A.box(w, t, d, 0, dh - t / 2, 0);
    A.box(w - 0.04, h - y0, 0.012, 0, y0 + (h - y0) / 2, -d / 2 + 0.006, { c: 'back' });
    A.box(w - 0.04, 0.02, hd, 0, h - 0.01, -d / 2 + hd / 2);
    [y0 + 0.25, y0 + 0.5].forEach(function (y) { if (y < h - 0.1) A.box(w - 0.04, 0.018, hd - 0.01, 0, y, -d / 2 + hd / 2); });
    A.box(w - 0.04, 0.018, hd, 0, y0, -d / 2 + hd / 2);
  }
  // 장식장 · 네모 칸 책장(33.5 cm 칸)
  function shelfCube(A, it) {
    var w = it.w, d = it.d, h = it.h, o = 0.04, t = 0.015, cols = Math.max(1, Math.round((w - 2 * o) / 0.335)), rows = Math.max(1, Math.round((h - 2 * o) / 0.335)), i;
    [-1, 1].forEach(function (s) { A.box(o, h, d, s * (w / 2 - o / 2), h / 2, 0); A.box(w - 2 * o, o, d, 0, s > 0 ? h - o / 2 : o / 2, 0); });
    for (i = 1; i < cols; i++) A.box(t, h - 2 * o, d - 0.004, -w / 2 + o + (w - 2 * o) * i / cols, h / 2, 0);
    for (i = 1; i < rows; i++) A.box(w - 2 * o, t, d - 0.004, 0, o + (h - 2 * o) * i / rows, 0);
  }
  // 393번: 에어컨 3종 — ① 타워형(LG 오브제 타워: 둥근 모서리 슬림 바디 + 상부 양쪽 세로 토출구 슬릿 + LED 표시부 + 상하 분할) ② 벽걸이형(84×20×31 cm, 벽 상단 장착) ③ 천장형(LG 1-Way 148×50 / 120×50 cm)
  function acTower(A, it) {
    var w = it.w, d = it.d, h = Math.max(0.25, it.h), baseH = Math.min(0.022, h * 0.12), bodyH = Math.max(0.12, h - baseH - 0.008), r = Math.min(w, d) * 0.15, z = d / 2 + 0.002;
    A.box(w - 0.024, baseH, d - 0.024, 0, baseH / 2, 0, { c: 'leg' });
    A.add(new R3E.THREE.ExtrudeGeometry(acRR(Math.max(0.06, w - 0.006), Math.max(0.06, d - 0.006), r), { depth: bodyH, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1, curveSegments: 8 }), 0, h - 0.004, 0, { rx: Math.PI / 2 });
    var yDiv = Math.max(baseH + 0.06, h * 0.36);
    var slitH = Math.max(0.10, h * 0.52), slitW = clamp(w * 0.072, 0.020, 0.036), slitX = w / 2 - Math.max(0.038, w * 0.125), slitY = yDiv + (h - yDiv) * 0.50;
    [-1, 1].forEach(function (s) {
      A.box(slitW, slitH, 0.008, s * slitX, slitY, d / 2 + 0.001, { c: 'vent' });
      A.seam(s * slitX, slitY - slitH * 0.45, d / 2 + 0.006, s * slitX, slitY + slitH * 0.45, d / 2 + 0.006);
    });
    // 상단 중앙 디지털 온도 표시부
    A.box(Math.min(0.052, w * 0.15), 0.020, 0.003, 0, yDiv + (h - yDiv) * 0.72, z + 0.001, { c: 'led' });
    // 상·하단 패널 분할선(앞면 + 양쪽 측면 · 베벨 포함 외면 바깥 2mm)
    A.seam(-w / 2 + r * 0.5, yDiv, z, w / 2 - r * 0.5, yDiv, z);
    A.seam(-w / 2 - 0.002, yDiv, -d / 2 + r, -w / 2 - 0.002, yDiv, d / 2 - r);
    A.seam(w / 2 + 0.002, yDiv, -d / 2 + r, w / 2 + 0.002, yDiv, d / 2 - r);
  }
  function acWall(A, it) {
    var w = it.w, d = it.d, h = Math.min(Math.max(0.18, it.h), Math.min(0.45, Math.max(0.20, R3E.R.H - 0.50)));      // 393번: 스탠드 실측 치수(1.9m)에서 전환해도 천장 관통 방지
    var yTop = Math.min(R3E.R.H - 0.16, 2.26), y0 = Math.max(0.45, yTop - h);
    var uh = h * 0.76, lh = h - uh;
    A.box(w, uh, d, 0, y0 + lh + uh / 2, 0);
    A.box(w - 0.010, lh, d * 0.84, 0, y0 + lh / 2, -d * 0.08, { c: 'soft' });
    // 전면 하단 가로 토출구(어두운 홈) + 열린 풍향 날개(베인)
    A.box(w * 0.88, Math.max(0.032, h * 0.14), 0.016, 0, y0 + lh * 0.62, d * 0.41, { c: 'vent' });
    A.box(w * 0.85, 0.013, 0.034, 0, y0 + lh * 0.36, d * 0.44, { rx: 0.36, c: 'soft' });
    // 상단 흡입 그릴 + 전면 우측 표시창 + 전면 수평 분할선
    A.box(w * 0.84, 0.006, d * 0.42, 0, y0 + h + 0.001, -d * 0.12, { c: 'grill' });
    A.box(0.056, 0.022, 0.004, w * 0.32, y0 + h * 0.50, d / 2 + 0.002, { c: 'vent' });
    A.seam(-w / 2 + 0.012, y0 + lh + 0.008, d / 2 + 0.002, w / 2 - 0.012, y0 + lh + 0.008, d / 2 + 0.002);
    A.nosh = true;
  }
  function acCeil(A, it) {
    var w = it.w, d = it.d, t = Math.max(0.024, Math.min(0.045, it.h || 0.032)), yb = R3E.R.H - t, r = Math.min(w, d) * 0.11;
    // 천장 밀착 둥근 모서리 1-Way 판넬(LG 휘센 스타일)
    A.add(new R3E.THREE.ExtrudeGeometry(acRR(w, d, r), { depth: t, bevelEnabled: false, curveSegments: 8 }), 0, R3E.R.H, 0, { rx: Math.PI / 2 });
    // 앞쪽 긴 1-Way 어두운 토출구 홈 + 중앙 흰색 풍향 날개(베인)
    var vz = d * 0.25;
    A.box(w * 0.84, 0.005, d * 0.20, 0, yb - 0.0015, vz, { c: 'vent' });
    A.box(w * 0.80, 0.007, d * 0.11, 0, yb - 0.0055, vz, { rx: 0.20, c: 'soft' });
    // 뒤쪽 가로 흡입 그릴 + 촘촘한 그릴 줄 + 중앙 분할선 + 우측 상태 표시등
    var gz = -d * 0.21, gw = w * 0.82, gd = d * 0.28;
    A.box(gw, 0.004, gd, 0, yb - 0.001, gz, { c: 'grill' });
    for (var gi = -2; gi <= 2; gi++) {
      var lz = gz + gi * (gd * 0.18);
      A.seam(-gw * 0.48, yb - 0.004, lz, gw * 0.48, yb - 0.004, lz);
    }
    A.seam(-w * 0.44, yb - 0.002, 0.01, w * 0.44, yb - 0.002, 0.01);
    A.box(0.020, 0.004, 0.012, w * 0.41, yb - 0.002, d * 0.12, { c: 'vent' });
    A.nosh = true;
  }
  // TV · 벽걸이(두께 2.8, 바닥에서 62 — 밑에 수납장이 있으면 그 위 12 cm) · 받침 스탠드(거실장 위 · 가운데 받침) · 이동식(둥근 받침 27인치 · 네 발 이젤 55인치). 화면은 늘 짙은 회색
  function tvPanel(A, w, h, y0, z0, t) {
    A.box(w, h, t, 0, y0 + h / 2, z0);
    A.box(w - 0.012, h - 0.012, 0.002, 0, y0 + h / 2, z0 + t / 2 + 0.001, { c: 'screen' });
  }
  function tvWall(A, it) { var y0 = Math.min(Math.max(0.62, (it.sup || 0) + 0.12), R3E.R.H - it.h - 0.05); tvPanel(A, it.w, it.h, y0, -it.d / 2 + 0.014 + 0.005, 0.028); A.nosh = true; }
  function tvStand(A, it) {
    var w = it.w, h = it.h, sup = it.sup || 0;
    A.box(0.417, 0.02, 0.301, 0, sup + 0.01, 0, { c: 'leg' });
    A.box(0.06, 0.16, 0.03, 0, sup + 0.02 + 0.08, -0.04, { c: 'leg' });
    tvPanel(A, w, h, sup + 0.06, -0.02, 0.028);
    if (sup) A.nosh = true; else A.sh(0.5, 0.36, 0, 0, 0.7);
  }
  function tvMove(A, it) {
    var w = it.w, d = it.d, h = it.h;
    if (furOpt(it).k === 'easel') {
      var ph = 0.73, y0 = h - ph;
      A.box(w, ph, 0.06, 0, y0 + ph / 2, 0.03);
      A.box(w - 0.04, ph - 0.04, 0.002, 0, y0 + ph / 2, 0.061, { c: 'screen' });
      [-1, 1].forEach(function (s) { A.rod(s * (w / 2 - 0.1), 0, d / 2 - 0.05, s * (w / 2 - 0.14), y0 + 0.05, 0.03, 0.012, { c: 'leg' }); A.rod(s * (w / 2 - 0.14), 0, -d / 2 + 0.03, s * (w / 2 - 0.14), h - 0.02, -0.005, 0.012, { c: 'leg' }); });
    } else {
      var ph2 = 0.37;
      A.cyl(d / 2, d / 2, 0.03, 0, 0.015, 0, { c: 'leg', seg: 40 });
      A.cyl(0.018, 0.018, h - ph2 / 2 - 0.03, 0, 0.03 + (h - ph2 / 2 - 0.03) / 2, -0.02, { c: 'leg' });
      A.box(w, ph2, 0.04, 0, h - ph2 / 2, 0.01);
      A.box(w - 0.012, ph2 - 0.012, 0.002, 0, h - ph2 / 2, 0.031, { c: 'screen' });
    }
  }
  // 공기청정기 · 원통 2단(위에 둥근 바람판) · 네모 큐브(1단 · 2단)
  function purRound(A, it) {
    var r = it.w / 2, h = it.h, mid = h * 0.5;
    A.cyl(r, r, mid - 0.004, 0, (mid - 0.004) / 2, 0, { seg: 36 });
    A.cyl(r, r, h - 0.1 - mid - 0.004, 0, mid + 0.004 + (h - 0.1 - mid - 0.004) / 2, 0, { seg: 36 });
    A.cyl(r * 0.8, r * 0.8, 0.008, 0, mid, 0, { c: 'leg', seg: 36 });
    A.cyl(r * 0.78, r * 0.82, 0.1, 0, h - 0.05, 0, { c: 'trim', seg: 36 });
    A.ring(0, mid * 0.18, 0, r + 0.001, 'xz').ring(0, mid + (h - 0.1 - mid) * 0.82, 0, r + 0.001, 'xz');
  }
  function purCube(A, it) {
    var w = it.w, d = it.d, h = it.h, z = d / 2 + 0.001;
    A.box(w, h, d, 0, h / 2, 0);
    A.ring(0, h + 0.001, 0, Math.min(w, d) * 0.32, 'xz');
    if (h > 0.6) { A.seam(-w / 2, h / 2, z, w / 2, h / 2, z); A.ring(0, h / 2 + 0.002, 0, Math.min(w, d) * 0.32, 'xz'); }
    A.seam(-w / 2 + 0.04, 0.05, z, w / 2 - 0.04, 0.05, z);
  }
  // 냉장고 · 4도어 한 대 · 4도어 + 김치냉장고(57 : 43으로 나란히) / 의류관리기 — 문 하나 / 스탠드 · 위로 비추는 갓 · 버섯 갓 · 원뿔 갓
  function fridgeBody(A, w, d, h, x, doors) {
    var z = d / 2 + 0.001;
    A.box(w, h, d, x, h / 2, 0);
    A.box(w - 0.02, 0.06, 0.004, x, 0.03, z + 0.001, { c: 'back' });
    if (doors === 4) { var yb = h * 0.42; A.seam(x - w / 2 + 0.005, yb, z, x + w / 2 - 0.005, yb, z).seam(x, 0.07, z, x, h - 0.005, z); }
    else if (doors === 2) A.seam(x - w / 2 + 0.005, h * 0.37, z, x + w / 2 - 0.005, h * 0.37, z);      // 358번: 2도어 — 위 냉장 · 아래 냉동
    else { [0.36, 0.68].forEach(function (k) { A.seam(x - w / 2 + 0.005, h * k, z, x + w / 2 - 0.005, h * k, z); }); }
  }
  function fridge2d(A, it) { fridgeBody(A, it.w, it.d, it.h, 0, 2); }      // 358번: 2도어 한 대(4도어보다 좁고 낮은 집에 흔한 것)
  // 358번: 싱크대 · 대면형 — 방 가운데 쪽에 놓고 거실을 보며 설거지하는 조리대. 등(−z, 벽 쪽)이 서서 일하는 쪽(문 · 서랍선 · 개수대 · 수도꼭지), 앞(+z, 거실 쪽)은 가림벽
  //  it.h = 전체 높이(가림벽 위까지 — 커튼 앞 띠 셈도 이 높이). 상판은 가림벽이 있으면 15 cm 아래(1.0 m → 85 cm), '가림벽 없음'이면 상판이 맨 위
  function sinkFace(A, it) {
    var w = it.w, d = it.d, h = it.h, gw = !(it.si && it.si[1] === 1), ch = gw ? Math.max(0.6, h - 0.15) : h, lt = gw ? Math.min(0.2, d * 0.25) : 0, b = 0.08, t = 0.04, zb = -d / 2 - 0.001;
    A.box(w - 0.04, b, d - 0.06, 0, b / 2, 0, { c: 'back' });      // 안으로 들어간 받침
    A.box(w, ch - t - b, d, 0, b + (ch - t - b) / 2, 0);      // 몸통
    A.box(w + 0.02, t, d - lt + 0.01, 0, ch - t / 2, -lt / 2 - 0.005);      // 상판(서는 쪽으로 1 cm 내밂)
    if (gw) { A.box(w, h - ch + t - 0.03, lt, 0, ch - t + (h - ch + t - 0.03) / 2, d / 2 - lt / 2); A.box(w + 0.04, 0.03, lt + 0.04, 0, h - 0.015, d / 2 - lt / 2); }      // 가림벽 + 윗판
    var yd = ch - t - 0.16;
    doorLines(A, w, b + 0.01, yd, zb, Math.max(2, Math.round(w / 0.6)));
    A.seam(-w / 2 + 0.005, yd, zb, w / 2 - 0.005, yd, zb);
    doorLines(A, w, yd, ch - t - 0.008, zb, Math.max(2, Math.round(w / 0.8)));      // 서는 쪽 문 · 서랍
    var sw = Math.min(0.8, w * 0.33), sx = -w * 0.18, sd = Math.min(0.45, (d - lt) * 0.7), sz = -d / 2 + 0.06 + sd / 2, fz = sz + sd / 2 + 0.06;
    A.box(sw, 0.012, sd, sx, ch + 0.006, sz, { c: 'leg' });      // 개수대 자리
    A.rod(sx, ch, fz, sx, ch + 0.3, fz, 0.013, { c: 'leg' }).rod(sx, ch + 0.3, fz, sx, ch + 0.27, fz - 0.17, 0.011, { c: 'leg' });      // 수도꼭지 — 가림벽 쪽에서 서는 쪽으로 굽음
  }
  function fridge4(A, it) { fridgeBody(A, it.w, it.d, it.h, 0, 4); }
  function fridge2(A, it) { var a = it.w * 0.57, b = it.w - a - 0.006; fridgeBody(A, a, it.d, it.h, -it.w / 2 + a / 2, 4); fridgeBody(A, b, it.d, it.h, it.w / 2 - b / 2, 3); }
  function stylerBox(A, it) {
    var w = it.w, d = it.d, h = it.h, z = d / 2 + 0.001;
    A.box(w, h, d, 0, h / 2, 0);
    A.rect(-w / 2 + 0.012, 0.03, w / 2 - 0.012, h - 0.012, z);
    A.seam(-w / 2 + 0.012, h - 0.16, z, w / 2 - 0.012, h - 0.16, z);
  }
  function standUp(A, it) {
    var h = it.h;
    A.cyl(0.105, 0.105, 0.02, 0, 0.01, 0, { c: 'leg', seg: 32 });
    A.cyl(0.009, 0.009, h - 0.2, 0, 0.02 + (h - 0.2) / 2, 0, { c: 'leg', seg: 10 });
    A.cyl(0.12, 0.035, 0.18, 0, h - 0.09, 0, { open: true, seg: 32, c: 'shade', side2: true });
    A.sh(0.3, 0.3, 0, 0, 0.7);
  }
  function standShade(A, it) {
    var h = it.h;
    if (furOpt(it).k === 'cone') {
      A.cyl(0.17, 0.17, 0.02, 0, 0.01, 0, { c: 'leg', seg: 32 });
      A.cyl(0.01, 0.01, h - 0.2, 0, 0.02 + (h - 0.2) / 2, 0, { c: 'leg', seg: 10 });
      A.cyl(0.045, 0.1575, 0.25, 0, h - 0.125, 0.05, { open: true, seg: 32, c: 'shade', rx: 0.35, side2: true });
      A.sh(0.38, 0.38, 0, 0, 0.7);
    } else {
      A.cyl(0.1725, 0.1725, 0.02, 0, 0.01, 0, { c: 'leg', seg: 32 });
      A.cyl(0.012, 0.012, h - 0.12, 0, 0.02 + (h - 0.12) / 2, 0, { c: 'leg', seg: 10 });
      var g = new R3E.THREE.SphereGeometry(0.25, 36, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.48, 1);
      A.add(g, 0, h - 0.12, 0, { c: 'shade', side2: true });
      A.sh(0.5, 0.5, 0, 0, 0.8);
    }
  }
  function shapesOf(it) { return R3E.SHAPES[it.type] || R3E.SHAPE1; }
  function shIdx(it) {      // 고른 모양 — 없으면 0. 옛 방의 '사무 의자' 규격(또는 폰에서 잰 1 m 넘는 의자)은 사무 의자 모양
    var n = shapesOf(it).length, i = it.sh != null ? it.sh : it.type === 'chair' && ((it.si && it.si[0] === 1) || (it.m && it.m.h >= 1)) ? 2 : 0;
    return i >= 0 && i < n ? i : 0;
  }
  function shapeOf(it) { return shapesOf(it)[shIdx(it)]; }
  function sizesOf(it) { var s = shapeOf(it); return s.sizes || R3E.TYPES[it.type].sizes || []; }
  function defOf(it) { var s = shapeOf(it); return s.sizes ? (s.def || s.sizes.map(function () { return 0; })) : (R3E.TYPES[it.type].def || []); }
  function roundOf(it) { var s = shapeOf(it); return s.round != null ? s.round : !!R3E.TYPES[it.type].round; }
  function setShape(it, j) {      // 모양 바꾸기 — 규격으로 놓인 가구는 새 모양의 규격 가운데 지금 폭에 가장 가까운 것, 폰에서 잰 가구는 잰 치수 그대로 모양만
    var g0 = furNow(it), w = it.w, rows, b, o0 = shapeOf(it).off, o1;
    it.sh = j; rows = sizesOf(it); it.si = defOf(it).slice();
    o1 = shapeOf(it).off;      // 358번: 대면형으로 바꾸면 벽에서 1 m 띄우고(서서 일하는 통로), 일자형으로 돌아오면 다시 벽에 붙임. 돌린 가구(face)는 그 자리 그대로
    if (it.face == null && o1 != null && (it.gap || 0) < o1) it.gap = o1; else if (it.face == null && o0 != null && o1 == null) it.gap = 0;
    if (rows.length && rows[0][0].w != null) { b = 0; rows[0].forEach(function (o, i) { if (o.w != null && Math.abs(o.w - w) < Math.abs(rows[0][b].w - w) - 0.001) b = i; }); it.si[0] = b; }
    if (!it.m) it.hc = null;
    settleFur(it); furGlide(it, g0);
  }
  function tvSup(it) {      // TV 가운데 밑에 있는 수납장의 윗면 높이(없으면 0) — 받침 스탠드는 그 위에, 벽걸이는 그 위 12 cm부터. 붙박이장 · 1.2 m 넘는 장은 빼고
    var top = 0;
    R3E.S.items.forEach(function (o) {
      if (o.type !== 'cab' || o.ghost || shapeOf(o).tall) return;
      var b = furBox(o), t = o.h + (shapeOf(o).lift || 0);
      if (t <= 1.2 && it.x > b[0] && it.x < b[1] && it.z > b[2] && it.z < b[3]) top = Math.max(top, t);
    });
    return top;
  }
  function buildFurs() { R3E.SUN.dirty = true; R3E.PBR_OPT.markBounceDirty();      // 351번: 모양 · 크기 · 색 · 고름 · 숨김이 그대로인 가구는 지은 것을 다시 쓰고 자리만 옮긴다(조각이 많아져 끌 때마다 다 짓지 않게). 싱크대는 창 자리를 따라 늘 새로
    var keep = [];
    R3E.S.items.forEach(function (it, i) {
      it.sup = it.type === 'tv' ? tvSup(it) : 0;      // 352번: TV 밑 수납장 윗면 높이
      it.gk1 = [it.type, i, Math.round(it.w * 1000), Math.round(it.d * 1000), Math.round(it.h * 1000), it.hex || '', it.ghost ? 1 : 0, R3E.S.hideFur || 0, R3E.S.sel && R3E.S.sel.fur === it.id ? 1 : 0, shIdx(it), (it.si || []).join(','), Math.round(it.sup * 1000), Math.round(R3E.R.H * 1000)].join('|');      // 352번: 모양 · 규격 칸 · TV 받침 높이 · 천장 높이(천장형 에어컨 · 붙박이장)도
      if (it.g && it.gk === it.gk1 && it.type !== 'sink') keep.push(it.g);
    });
    while (R3E.furRoot.children.length) { var g0 = R3E.furRoot.children[0]; R3E.furRoot.remove(g0); if (keep.indexOf(g0) < 0) g0.traverse(function (o) { if (o.geometry && o.geometry !== R3E.GSHGEO) o.geometry.dispose(); if (o.material && o.material.userData && o.material.userData.own) { o.material.dispose(); if (o.material.userData.sunT) o.material.userData.sunT.dispose(); } }); }      // 258번: 가구마다 만든 재료도 버린다(여닫기를 되풀이해도 쌓이지 않게) · 351번: 같이 쓰는 바닥 음영 판은 남김
    R3E.S.items.forEach(function (it, i) {
      var g = it.g;
      if (!(g && keep.indexOf(g) >= 0)) {
        g = new R3E.THREE.Group();
        var picked = R3E.S.sel && R3E.S.sel.fur === it.id, mats = {}, A = new Acc(), fb = shapeOf(it).b;      // 352번: 고른 모양(싱크대는 없음 → 지금 상자)
        var mat = function (c) {      // 425번: 가구·가전 통합 재질 공장(mat3d.js)
          var key = c || 'main'; if (mats[key]) return mats[key];
          return (mats[key] = R3E.PBR_OPT.makeFurnMat(it, key, furCol(it.hex, c), null, { hatchTex: R3E.FURHATCH, hidden: R3E.S.hideFur }));
        };
        var makeFurn3dMat = function (slot, tk, fixedSlot) {
          return R3E.PBR_OPT.makeFurnMat(it, slot || 'main', furCol(it.hex, slot), tk, {
            hatchTex: R3E.FURHATCH, hidden: R3E.S.hideFur, vertexColors: true, applyTex: true, fixedSlot: fixedSlot,
            onTexLoad: function () { if (R3E.ALIVE) invalidate(); }
          });
        };
        it.n = 4 + i;
        var f3d = !R3E.S.hideFur && window.RedamFurn3D ? window.RedamFurn3D.build(R3E.THREE, R3E.renderer, it, { shIdx: shIdx(it), furOpt: furOpt(it), picked: picked, matFn: mat, makeFurnMat: makeFurn3dMat, fixedSlot: R3E.FURFIX, idMat: idMat(it.n), selMat: R3E.selMat, gshAt: gshAt, gshLegAt: gshLegAt /* 483번 */, lift: shapeOf(it).lift || 0, roomH: R3E.R.H, sinkUpper: it.type === 'sink' && shIdx(it) === 0 ? partsOf(it).slice(3) : null, invalidate: function () { if (R3E.ALIVE) invalidate(); } }) : null;      // 409번 · 411번(결정 #670): 전체 15종(41모양) 정밀 3D 가구·가전 + 구석 그림자 + 공용 PBR 재질
        if (f3d) {
          g = f3d.g; it.meshes = f3d.meshes; it.is3d = true;
        } else {
          it.is3d = false; it.meshes = [];
          if (fb) fb(A, it); else partsOf(it).forEach(function (p) { A.box(p[0], p[1], p[2], p[3], p[4], p[5]); });
          A.p.forEach(function (p) {
            var m = new R3E.THREE.Mesh(p.g, mat(p.o.c));
            m.castShadow = !it.ghost && !R3E.S.hideFur; m.receiveShadow = !it.ghost && !R3E.S.hideFur;
            if (p.o.side2) { m.material = m.material.clone(); m.material.side = R3E.THREE.DoubleSide; m.material.userData.own = true; }
            m.position.set(p.x, p.y, p.z); if (p.o.q) m.quaternion.copy(p.o.q); else m.rotation.set(p.o.rx || 0, p.o.ry || 0, p.o.rz || 0);
            m.userData.fur = it.id;
            var fl = new R3E.THREE.LineSegments(new R3E.THREE.EdgesGeometry(p.g, 30), picked ? R3E.selMat : R3E.S.hideFur ? R3E.furBareMat : R3E.furLineMat); fl.renderOrder = 1; m.add(fl);      // 377번: 가구 면을 다 그린 뒤에 선      // 351번: 가구 선은 벽 선의 40%('선만 보기'에서는 면이 없으니 벽 선과 같게)
            var im = new R3E.THREE.Mesh(p.g, idMat(it.n)); im.layers.set(1); im.position.copy(m.position); im.quaternion.copy(m.quaternion);
            g.add(m, im); it.meshes.push(m);
          });
          if (A.s.length) { var sg = new R3E.THREE.BufferGeometry(); sg.setAttribute('position', new R3E.THREE.Float32BufferAttribute(A.s, 3)); var sl = new R3E.THREE.LineSegments(sg, picked ? R3E.furSelSeam : R3E.furSeamMat); sl.renderOrder = 1; g.add(sl); }      // 377번: 면 다음에      // 나눔선(방석 · 문 · 서랍 · 이불)
          if (!R3E.S.hideFur && !it.ghost && !A.nosh) (A.shs.length ? A.shs : [[it.w, it.d, 0, 0, 1]]).forEach(function (s) { g.add(gshAt(s[0], s[1], s[2], s[3], s[4])); });      // 바닥 접지 음영(351번)
        }
        it.g = g; it.gk = it.gk1;
      }
      g.position.set(it.gx != null ? it.gx : it.x, 0, it.gz != null ? it.gz : it.z); g.rotation.y = it.rot; g.scale.y = it.grow != null ? it.grow : 1;
      R3E.furRoot.add(g);
    });
  }
  // 가장 가까운 벽에 등을 대고, 가까우면 벽에 붙는다
  function settleFur(it, how) {      // 307번(결정 #502) how: 'drag' 손으로 끄는 중(벽에서 5 cm 안이면 붙고, 멀면 그 거리 그대로) · 'add' 새로 놓을 때(전처럼 45 cm 안이면 붙음) · 없음(규격 · 방 크기가 바뀔 때 — 적어 둔 벽 거리 it.gap을 지킴)
    applySize(it);
    if (it.face != null) { if (how === 'drag' && backTouch(it)) it.face = null; else { faceAt(it); return; } }      // 344번: 돌린 가구는 그 방향 그대로 — 등 쪽 벽에 끌어 붙이면 다시 그 벽에 등을 대는 보통 가구로
    if (it.type === 'chair') { chairFace(it); return; }      // 342번: 의자는 벽에 등을 대지 않음
    var dist = [it.z + R3E.R.D / 2, R3E.R.W / 2 - it.x, R3E.R.D / 2 - it.z, it.x + R3E.R.W / 2], rots = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
    var best = 0, i; for (i = 1; i < 4; i++) if (dist[i] < dist[best]) best = i;
    var wall0 = it.wall;      // 307번: 등을 댄 벽이 바뀌면 벽 거리를 새로 잼
    if (it.wall == null || dist[best] < dist[it.wall] - 0.3) it.wall = best;
    it.rot = rots[it.wall];
    var along = it.wall === 0 || it.wall === 2; it.w = Math.min(it.w, (along ? R3E.R.W : R3E.R.D) - 0.1); it.d = Math.min(it.d, (along ? R3E.R.D : R3E.R.W) - 0.1); it.h = Math.min(it.h, R3E.R.H - 0.05);
    if (roundOf(it)) it.d = it.w;      // 352번: 둥근지는 모양마다(원통 에어컨 · 원형 식탁 · 원통 공기청정기 · 스탠드)
    var hx = along ? it.w / 2 : it.d / 2, hz = along ? it.d / 2 : it.w / 2, e = 0.02;
    it.x = clamp(it.x, -R3E.R.W / 2 + hx + e, R3E.R.W / 2 - hx - e); it.z = clamp(it.z, -R3E.R.D / 2 + hz + e, R3E.R.D / 2 - hz - e);
    var gapNow = [it.z + R3E.R.D / 2, R3E.R.W / 2 - it.x, R3E.R.D / 2 - it.z, it.x + R3E.R.W / 2][it.wall] - it.d / 2 - e;      // 307번: 벽에서 가구 등까지(붙으면 0)
    if (how === 'drag' || how === 'add' || it.gap == null || (wall0 != null && it.wall !== wall0)) it.gap = gapNow < (how === 'drag' ? 0.05 : 0.45) ? 0 : Math.round(gapNow * 100) / 100;      // 307번(결정 #502): 끄는 동안은 5 cm 안에서만 벽에 붙음 · 옛 저장본(gap 없음)은 전처럼 45 cm
    var g = it.gap + e;
    if (it.wall === 0) it.z = -R3E.R.D / 2 + it.d / 2 + g; else if (it.wall === 2) it.z = R3E.R.D / 2 - it.d / 2 - g;
    else if (it.wall === 1) it.x = R3E.R.W / 2 - it.d / 2 - g; else it.x = -R3E.R.W / 2 + it.d / 2 + g;
    it.x = clamp(it.x, -R3E.R.W / 2 + hx + e, R3E.R.W / 2 - hx - e); it.z = clamp(it.z, -R3E.R.D / 2 + hz + e, R3E.R.D / 2 - hz - e);      // 307번: 방이 줄어 벽 거리를 다 못 지키면 방 안에서 멈춤
    if (R3E.curClear(it)) { it.x = clamp(it.x, -R3E.R.W / 2 + hx + e, R3E.R.W / 2 - hx - e); it.z = clamp(it.z, -R3E.R.D / 2 + hz + e, R3E.R.D / 2 - hz - e); }      // 340번: 커튼 · 블라인드 앞은 비워 둠(밀려난 뒤에도 방 안)
    acCornerTilt(it);      // 446번: 구석 타워형 에어컨은 방 안쪽으로 비스듬히
  }
  // 446번(결정 #729): 타워형 에어컨이 두 벽에 다 붙은 구석(등 쪽 벽 5 cm 안 · 옆 벽 30 cm 안)에 있을 때만, 앞면이 창 벽 안쪽 방향에서 30° 방 가운데로 기울게(= 옆을 보던 방향에서 60°).
  //  창이 두 벽 다 있거나 둘 다 없으면 등을 댄 벽의 옆 벽을 창 벽처럼. 돌린 모서리가 벽을 뚫지 않게 방 안으로만 조금 밂(각도는 a 한 곳만 바꾸면 됨).
  function acCornerTilt(it) {
    if (it.type !== 'aircon' || shIdx(it) !== 0 || it.face != null) return;
    var w = it.wall;
    if (w == null || (it.gap || 0) > 0.05) return;
    var b = furBox(it), W2 = R3E.R.W / 2, D2 = R3E.R.D / 2, e = 0.02;
    var g = [b[2] + D2, W2 - b[1], D2 - b[3], b[0] + W2];
    var s1 = (w + 1) % 4, s2 = (w + 3) % 4, s = g[s1] < g[s2] ? s1 : s2;
    if (g[s] > 0.30) return;
    var hasW = function (k) { return (R3E.WINS || []).some(function (o) { return o.wall === k; }); };
    var ref = hasW(w) && !hasW(s) ? w : s, oth = ref === w ? s : w;
    var rots = [0, -Math.PI / 2, Math.PI, Math.PI / 2], a = Math.PI / 6;
    it.rot = rots[ref] + (oth === (ref + 1) % 4 ? -a : a);
    var c = Math.abs(Math.cos(it.rot)), sn = Math.abs(Math.sin(it.rot)), rx = (it.w * c + it.d * sn) / 2, rz = (it.w * sn + it.d * c) / 2;
    it.x = clamp(it.x, -W2 + rx + e, W2 - rx - e); it.z = clamp(it.z, -D2 + rz + e, D2 - rz - e);
  }
  // 342번: 의자는 놓은(끈) 자리 그대로 — 1.2 m 안의 가장 가까운 식탁 · 책상을 마주 보도록 돌고, 그 밑으로 밀어 넣을 수 있음(가구끼리 겹침 셈에서는 전부터 빠짐, 307번).
  //  마주 보는 변은 의자가 놓인 쪽(밑에 들어가 있으면 가장 얕게 들어간 변). 근처에 식탁 · 책상이 없으면 방 가운데를 봄. it.wall은 '등이 향한 쪽'(0 앞 · 1 오른쪽 · 2 뒤 · 3 왼쪽)으로만 씀
  function chairFace(it) {
    var rots = [0, -Math.PI / 2, Math.PI, Math.PI / 2], e = 0.02, hw = Math.max(it.w, it.d) / 2, near = null, nd = 1.2, side;
    it.x = clamp(it.x, -R3E.R.W / 2 + hw + e, R3E.R.W / 2 - hw - e); it.z = clamp(it.z, -R3E.R.D / 2 + hw + e, R3E.R.D / 2 - hw - e);
    R3E.S.items.forEach(function (o) {
      if (o === it || o.ghost || (o.type !== 'table' && o.type !== 'desk')) return;
      var b = furBox(o), d = Math.hypot(clamp(it.x, b[0], b[1]) - it.x, clamp(it.z, b[2], b[3]) - it.z);
      if (d < nd) { nd = d; near = b; }
    });
    if (near) {
      var out = [near[2] - it.z, it.x - near[1], it.z - near[3], near[0] - it.x];      // 식탁의 앞(z −) · 오른쪽 · 뒤 · 왼쪽 변 바깥으로 나간 거리 — 가장 큰 쪽에 의자가 있음
      side = 0; for (var i = 1; i < 4; i++) if (out[i] > out[side]) side = i;
      it.wall = [0, 1, 2, 3][side];      // 식탁 앞쪽에 있으면 등이 앞(0)을 향함 = 식탁을 봄
    } else it.wall = Math.abs(it.x) > Math.abs(it.z) ? (it.x > 0 ? 1 : 3) : (it.z > 0 ? 2 : 0);      // 방 가운데를 봄
    it.rot = rots[it.wall];
    if (R3E.curClear(it)) { it.x = clamp(it.x, -R3E.R.W / 2 + hw + e, R3E.R.W / 2 - hw - e); it.z = clamp(it.z, -R3E.R.D / 2 + hw + e, R3E.R.D / 2 - hw - e); }      // 340번 규칙 그대로: 커튼 앞은 비워 둠
  }
  // 344번: 돌리기 — 고른 가구 곁의 [돌리기]를 누를 때마다 90도씩. it.face = 등이 향한 쪽(0 앞 · 1 오른쪽 · 2 뒤 · 3 왼쪽, 돌리지 않았으면 없음)
  //  돌린 가구는 벽에 붙지 않고 놓인 자리 그대로 끌림(옆면이 벽에 닿아도 방향 그대로). 등 쪽 벽에 끌어 붙이면 보통 가구로 돌아감(벽 거리 · 커튼 규칙 그대로)
  function faceAt(it) {
    var rots = [0, -Math.PI / 2, Math.PI, Math.PI / 2], e = 0.02, al = it.face === 0 || it.face === 2;
    it.wall = it.face; it.rot = rots[it.face];
    it.w = Math.min(it.w, (al ? R3E.R.W : R3E.R.D) - 0.1); it.d = Math.min(it.d, (al ? R3E.R.D : R3E.R.W) - 0.1); it.h = Math.min(it.h, R3E.R.H - 0.05);
    if (roundOf(it)) it.d = it.w;      // 352번
    var hx = al ? it.w / 2 : it.d / 2, hz = al ? it.d / 2 : it.w / 2;
    it.x = clamp(it.x, -R3E.R.W / 2 + hx + e, R3E.R.W / 2 - hx - e); it.z = clamp(it.z, -R3E.R.D / 2 + hz + e, R3E.R.D / 2 - hz - e);
    if (R3E.curClear(it)) { it.x = clamp(it.x, -R3E.R.W / 2 + hx + e, R3E.R.W / 2 - hx - e); it.z = clamp(it.z, -R3E.R.D / 2 + hz + e, R3E.R.D / 2 - hz - e); }      // 340번: 커튼 앞은 비워 둠
  }
  function backTouch(it) {      // 등이 향한 쪽 벽에서 5 cm 안인지(끄는 손가락 자리 그대로)
    var b = furBox(it), k = 0.05;
    return [b[2] < -R3E.R.D / 2 + k, b[1] > R3E.R.W / 2 - k, b[3] > R3E.R.D / 2 - k, b[0] < -R3E.R.W / 2 + k][it.face];
  }
  function turnFur(it) {      // 오른쪽으로 90도(위에서 보아 시계 방향) — 자리는 그대로, 크기 바뀔 때처럼 부드럽게
    var g0 = furNow(it), f0 = it.face != null ? it.face : it.wall != null ? it.wall : 0;
    it.face = (f0 + 1) % 4; settleFur(it); furGlide(it, g0);
  }
  function furSpot(it) {      // 340번: 처음 놓일 때 다른 가구 · 천과 겹치면 빈 벽 자리를 찾음 — 처음 벽부터 옆 벽 · 맞은편 벽 차례로, 벽 가운데에서 양 끝으로 10 cm씩
    var w0 = it.wall == null ? 0 : it.wall, ws = [w0, (w0 + 1) % 4, (w0 + 3) % 4, (w0 + 2) % 4], o = { x: it.x, z: it.z, wall: it.wall, gap: it.gap };
    for (var i = 0; i < 4; i++) {
      var w = ws[i], n = Math.floor(wlen(w) / 2 / 0.1);
      for (var s = 0; s <= n; s++) for (var sg = -1; sg <= 1; sg += 2) {
        if (!s && sg > 0) continue;
        var u = sg * s * 0.1, p = w === 0 ? [u, -9] : w === 1 ? [9, u] : w === 2 ? [-u, 9] : [-9, -u];      // 벽 위 자리 u(벽 가운데 0) → 바닥 자리(벽 쪽 끝은 settleFur가 방 안으로)
        it.x = p[0]; it.z = p[1]; it.wall = w; it.gap = 0; settleFur(it);
        if (!furHits(it) && !R3E.curHit(it)) return true;
      }
    }
    for (var gx = -R3E.R.W / 2; gx <= R3E.R.W / 2 + 1e-6; gx += 0.1) for (var gz = -R3E.R.D / 2; gz <= R3E.R.D / 2 + 1e-6; gz += 0.1) { it.x = gx; it.z = gz; it.wall = null; it.gap = null; settleFur(it, 'add'); if (!furHits(it) && !R3E.curHit(it)) return true; }      // 벽에 빈 자리가 없으면 바닥 어디든 빈 곳
    it.x = o.x; it.z = o.z; it.wall = o.wall; it.gap = o.gap; settleFur(it); return false;      // 빈 자리가 없으면(좁은 방) 처음 자리 그대로
  }
  // 307번(결정 #502): 가구끼리 겹치지 않게 — 바닥에서 차지하는 네모로 셈. 의자는 식탁 · 책상 밑에 들어가므로 셈에서 뺌
  function furBox(o) { var al = o.wall === 0 || o.wall === 2, hx = (al ? o.w : o.d) / 2, hz = (al ? o.d : o.w) / 2; return [o.x - hx, o.x + hx, o.z - hz, o.z + hz]; }
  function furFree(o) { return o.type === 'chair' || o.type === 'tv' || !!shapeOf(o).ceil || !!shapeOf(o).wallHi; }      // 352번 · 393번: 의자 · TV · 천장형/벽걸이 에어컨은 바닥 겹침 셈에서 빠짐
  function furHits(it) {
    if (furFree(it)) return false;
    var a = furBox(it), k = 0.005;
    return R3E.S.items.some(function (o) { if (o === it || o.ghost || furFree(o)) return false; var b = furBox(o); return a[0] < b[1] - k && b[0] < a[1] - k && a[2] < b[3] - k && b[2] < a[3] - k; });
  }
  function addFur(type, x, z, m) {      // m: 폰에서 잰 것 { w, d, h, c(색) }
    var T = R3E.TYPES[type], it = { id: ++R3E.S.seq, type: type, w: T.w, h: T.h, d: T.d, si: (T.def || []).slice(), x: x == null ? T.at[0] : x, z: z == null ? T.at[1] : z, wall: null, rot: 0, hex: null, cn: null, m: null };
    if (T.win && x == null && R3E.WINS.length && R3E.A.win) { var w0 = R3E.WINS[R3E.S.wsel] || R3E.WINS[0], u0 = w0.x; it.x = [u0, 9, -u0, -9][w0.wall]; it.z = [-9, u0, 9, -u0][w0.wall]; }      // 344번: 싱크대는 고른 창 밑 가운데에서(벽 쪽 끝은 settleFur가 방 안으로)
    if (x == null && T.front) { var fo = R3E.S.items.filter(function (o) { return o.type === T.front && !o.ghost; })[0]; if (fo) { var fw = fo.face != null ? fo.face : fo.wall != null ? fo.wall : 0, fv = [[0, 1], [-1, 0], [0, -1], [1, 0]][fw], fk = fo.d / 2 + 0.4 + T.d / 2; it.x = fo.x + fv[0] * fk; it.z = fo.z + fv[1] * fk; it.face = fw; } }      // 352번: 소파 테이블은 소파 앞 40 cm에 소파와 같은 방향으로
    if (x == null && T.on) { var oo = R3E.S.items.filter(function (o) { return o.type === T.on && !o.ghost; })[0]; if (oo) { it.x = oo.x; it.z = oo.z; } }      // 352번: TV는 수납장(거실장) 자리 — 그 벽에 붙고, 받침 스탠드는 거실장 위에 올라감
    if (m) { it.m = { w: m.w, d: m.d, h: m.h }; if (m.c != null) { it.hex = R3E.FURCOLS[m.c].hex; it.cn = R3E.FURCOLS[m.c].name; } if (m.hex) { it.hex = m.hex; it.cn = m.cn || '측정한 색'; } }      // 폰 실측 4판은 잰 색을 hex로 보낸다
    settleFur(it, 'add');      // 307번: 새로 놓을 때는 45 cm 안이면 벽에 붙음
    if (x == null && (furHits(it) || R3E.curHit(it))) furSpot(it);      // 340번: 처음 놓일 때 다른 가구와 겹치면 빈 벽 자리로(전에는 가운데끼리 25 cm만 봐서 겹쳐 나옴)
    it.x0 = it.x; it.z0 = it.z; it.rot0 = it.rot || 0; it.gap0 = it.gap || 0;      // 417번: 처음 자리 기억
    R3E.S.items.push(it); it.grow = 0.001;
    tween(R3E.BMS || 450, function (k) { it.grow = Math.max(0.001, k); if (it.g) it.g.scale.y = it.grow; }, function () { it.grow = null; });      // 263번: 짓기는 0.9초
    return it;
  }
  function nearFur() {      // 커튼과 가까운 큰 가구 (넓이 × 가까움)
    var best = null, score = 0;
    R3E.S.items.forEach(function (it) { if (!it.hex) return; var sc = (R3E.SHARES['f' + it.id] || it.w * it.h * 0.01) / (1 + Math.hypot(it.x, it.z + R3E.R.D / 2) / 1.5); if (sc > score) { score = sc; best = it; } });
    return best;
  }
  // 아래쪽 색 — 바닥과 잰 가구를 눈높이에서 눈에 드는 넓이만큼 섞는다. 커튼은 위(벽)에서 아래(바닥 · 가구)까지 걸치므로 둘 사이를 잇는다
  function lowMass() {
    var F = R3E.lab(surfHex('floor')), wF = R3E.SHARES.floor || 0.25, L = F.L * wF, a = F.a * wF, b = F.b * wF, ws = wF, fw = 0;
    R3E.S.items.forEach(function (it) { var sh = it.hex ? R3E.SHARES['f' + it.id] || 0 : 0, c; if (!sh) return; c = R3E.lab(it.hex); L += c.L * sh; a += c.a * sh; b += c.b * sh; ws += sh; fw += sh; });
    return { lab: { L: L / ws, a: a / ws, b: b / ws }, fur: fw / ws };      // fur: 아래쪽에서 가구가 차지하는 몫
  }

  return { gray: gray, furNow: furNow, furGlide: furGlide, partsOf: partsOf, sinkParts: sinkParts, legs4: legs4, doorLines: doorLines, furMix: furMix, furCol: furCol, sofaBackGeo: sofaBackGeo, sofaLeg: sofaLeg, furPillows: furPillows, furDuvet: furDuvet, bedLeg: bedLeg, tblRect: tblRect, chDining: chDining, chOffice: chOffice, deskMin: deskMin, cabBase: cabBase, dispShelf: dispShelf, acRR: acRR, furOpt: furOpt, accInto: accInto, sofaCouch: sofaCouch, sofaCouchAt: sofaCouchAt, sofaLow: sofaLow, sofaLounge: sofaLounge, ctNest: ctNest, ctOval: ctOval, ctRect: ctRect, cabFloat: cabFloat, cabLeg: cabLeg, cabTall: cabTall, cabVanity: cabVanity, bedHotel: bedHotel, bedLow: bedLow, tblRound: tblRound, tblOval: tblOval, chRound: chRound, deskDrawer: deskDrawer, deskHutch: deskHutch, shelfCube: shelfCube, acTower: acTower, acWall: acWall, acCeil: acCeil, tvPanel: tvPanel, tvWall: tvWall, tvStand: tvStand, tvMove: tvMove, purRound: purRound, purCube: purCube, fridgeBody: fridgeBody, fridge2d: fridge2d, sinkFace: sinkFace, fridge4: fridge4, fridge2: fridge2, stylerBox: stylerBox, standUp: standUp, standShade: standShade, shapesOf: shapesOf, shIdx: shIdx, shapeOf: shapeOf, sizesOf: sizesOf, defOf: defOf, roundOf: roundOf, setShape: setShape, tvSup: tvSup, buildFurs: buildFurs, settleFur: settleFur, chairFace: chairFace, faceAt: faceAt, backTouch: backTouch, turnFur: turnFur, furSpot: furSpot, furBox: furBox, furFree: furFree, furHits: furHits, addFur: addFur, nearFur: nearFur, lowMass: lowMass };
  };
})();
