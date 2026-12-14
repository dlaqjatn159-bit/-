(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['room3d-camera.js']='20261531';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// room3d-camera.js — 입체 방 카메라와 손잡이 자리 묶음(코드 정리 4단계 · 문서 #1021 · AI 할 일 #274)
//  room3d.js 엔진에서 카메라와 손잡이 자리 함수 27개(보는 자리 · 눈높이 · 위에서 보기 · 가까이 보기 · 확대 · 화면 위 손잡이를 방 가장자리에 놓기)를 옮겨 왔습니다. 함수 글은 그대로입니다.
//  상태 값은 엔진에 그대로 있고, 여기서는 R3E.이름으로 읽고 씁니다(R3E = 엔진이 넘겨주는 창구 — 다른 묶음의 함수도 R3E로 부릅니다).
//  엔진에 남은 함수(clamp · invalidate 등)는 맨 위에서 같은 이름으로 받아 둡니다.
(function () {
  'use strict';
  window.RedamRoom3DCamera = function (R3E) {
  var answered = R3E.answered, bkNow = R3E.bkNow, boxSeg = R3E.boxSeg, canEdit = R3E.canEdit, clamp = R3E.clamp, cm = R3E.cm, dims = R3E.dims, ease = R3E.ease, invalidate = R3E.invalidate, kindNow = R3E.kindNow, render = R3E.render, roomReady = R3E.roomReady, selItem = R3E.selItem, setDims = R3E.setDims, setGeo = R3E.setGeo, tween = R3E.tween, wlen = R3E.wlen;

  function glideStart() { var vis = dims(); if (R3E.GT && R3E.GT.length === vis.length) setDims(R3E.GT); return vis; }      // 바꾸기 전에 부른다 — 지금 보이는 크기를 돌려준다
  function glideStop() { if (R3E.GT) { R3E.glideId++; if (R3E.GT.length === dims().length) setDims(R3E.GT); R3E.GT = null; } }
  function glideGo(from) {
    var to = dims(), id = ++R3E.glideId;
    if (R3E.CALM || from.length !== to.length || !from.some(function (v, i) { return Math.abs(v - to[i]) > 0.0005; })) { R3E.GT = null; R3E.layout(); return; }      // 창 수가 바뀌면 바로
    R3E.GT = to; setDims(from); R3E.layout();
    tween(450, function (k) { if (id !== R3E.glideId) return; setDims(from.map(function (v, i) { return v + (to[i] - v) * k; })); R3E.layout(); },
      function () { if (id !== R3E.glideId) return; R3E.GT = null; setDims(to); R3E.layout(); R3E.sharesDirty = true; render(); });
  }
  // ───── 눈에 들어오는 넓이 — 눈높이 그림을 실제로 그려 칸을 센다 ─────
  function eyePos() { return new R3E.THREE.Vector3(0, 1.3, -R3E.R.D / 2 + Math.max(R3E.R.D + 1.2, R3E.R.W / 2 / Math.tan(36 * Math.PI / 180) + 0.2)); }      // 얕고 넓은 공간(베란다)은 창 벽이 다 보일 만큼 물러서서 본다
  function syncZoom() {
    var want = R3E.S.step === 'cur' && roomReady() && kindNow() ? 1 : 0; if (want === R3E.ZT) return;      // 고르기에서는 늘 고르는 벌 앞으로 — 장이 넓어져 방이 좁아진 만큼
    R3E.ZT = want; var a = R3E.V.s, id = ++R3E.ZID; tween(1100, function (k) { if (id === R3E.ZID) R3E.V.s = a + (want - a) * k; });
  }
  function cornerOK() { var kn = bkNow(); return R3E.S.step === 'cur' && roomReady() && kindNow() === 'blind' && (kn === 'wood' || kn === 'alu'); }      // 415·434번: 우드 모서리 · 알루미늄 날개(타공) 가까이 보기
  function cornerPt() {      // 415·434번: 우드는 옆 모서리, 알루미늄은 날개 면(타공·무타공 비교)에 가까이
    if (!cornerOK()) return null;
    var b = R3E.BB(), L = wlen(b.wall), vbw = Math.min(b.w, L - 0.006), hx = vbw / 2, isAlu = bkNow() === 'alu';
    var spL = (b.cx - hx) + L / 2, spR = L / 2 - (b.cx + hx), side = spL + 0.05 >= spR ? -1 : 1;
    var tx = isAlu ? (b.cx + side * Math.max(0, hx - Math.min(0.24, hx * 0.45))) : (b.cx + side * Math.max(0, hx - 0.025));
    var ty = clamp(b.bot + Math.min(b.full * 0.48, 0.58), b.bot + 0.08, Math.max(b.bot + 0.08, b.top - 0.12));
    return { wall: b.wall, x: tx, y: ty, z: b.zo, side: side, alu: isAlu };
  }
  function resize() { var r = R3E.stage.getBoundingClientRect(); R3E.SW = Math.max(1, r.width); R3E.SH = Math.max(1, r.height); R3E.renderer.setSize(R3E.SW, R3E.SH, false); invalidate(); }
  function fitRad() { return 0.44 * Math.sqrt(Math.pow(R3E.R.W + 1.3, 2) + Math.pow(R3E.R.D + 1.3, 2) + R3E.R.H * R3E.R.H); }
  function refit() { var a = R3E.V.rad, b = fitRad(); if (Math.abs(a - b) > 0.001) tween(500, function (k) { R3E.V.rad = a + (b - a) * k; }); }
  function focusAt(asp) {      // 고르기에서 — 고르는 벌(블라인드) 앞으로 정면에서 다가간다. 383번: V.ed(앞뒤 거리) · V.yaw(둘러보기) 반영
    if (!R3E.WINS.length || !kindNow()) return null;
    var bl = kindNow() === 'blind', q = bl ? R3E.BB() : null, c = bl ? { wall: q.wall, cx: q.cx, cw: q.w, topY: q.top, botY: q.bot, zs: q.zo } : R3E.CB(), tight = false;
    R3E.WG[c.wall].updateMatrixWorld();
    var L = wlen(c.wall), cwv = Math.min(c.cw, L), n = R3E.WALLS[c.wall].n, rt = new R3E.THREE.Vector3(n.z, 0, -n.x), fv = 34 * Math.PI / 180, hf = 2 * Math.atan(Math.tan(fv / 2) * asp);
    var wn = tight ? cwv * 1.2 + 0.5 : Math.min(Math.max(cwv * 1.2 + 0.5, cwv + 2.4), L + 0.3), hn = tight ? (c.topY - c.botY) * 1.12 + 0.3 : R3E.R.H + 0.5;
    var half = Math.max(0, L / 2 + 0.15 - wn / 2), fx = tight ? c.cx : clamp(c.cx, -half, half), yc = tight ? clamp((c.topY + c.botY) / 2, 0.8, R3E.R.H) : R3E.R.H * 0.5;
    var py = clamp(yc + (R3E.V.ey - 1.30), 0.72, Math.max(0.95, R3E.R.H - 0.22)), ty = yc + (py - yc) * 0.35;      // 388번(결정 #630): 앉음/중간/서 있음 눈높이 연동(중간은 기존 yc 그대로)
    var P0 = L2W(c.wall, fx, py, c.zs).clone(), d = clamp(Math.max(wn / 2 / Math.tan(hf / 2), hn / 2 / Math.tan(fv / 2)) * R3E.V.ed, 0.85, 22);
    var p = new R3E.THREE.Vector3(P0.x + n.x * d, py, P0.z + n.z * d);
    var t = new R3E.THREE.Vector3(p.x - n.x * d * Math.cos(R3E.V.yaw) - rt.x * d * Math.sin(R3E.V.yaw), ty, p.z - n.z * d * Math.cos(R3E.V.yaw) - rt.z * d * Math.sin(R3E.V.yaw));
    return { p: p, t: t, fov: fv, key: c.wall + '|' + Math.round(fx * 100) + '|' + Math.round(yc * 100) };
  }
  function updateCam() {
    var asp = R3E.SW / R3E.SH, vf = 28 * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * asp), dist = R3E.V.rad / Math.sin(Math.min(vf, hf) / 2);
    R3E.tA.set(0, R3E.R.H * 0.36, 0);
    if (R3E.GUEST && R3E.GUEST.still && R3E.GUEST.view === 'top') {      // 495번: 공간 크기(W×D×H)가 달라도 8꼭짓점 투시 경계로 화면 80%에 중앙 정렬
      var az = R3E.V.az, el = R3E.V.el, ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
      var dx = ce * sa, dy = se, dz = ce * ca;
      var rx = ca, rz = -sa, ux = -sa * se, uy = ce, uz = -ca * se;
      var hw = R3E.R.W / 2 + 0.08, hd = R3E.R.D / 2 + 0.08, hh = R3E.R.H + 0.06, ty0 = R3E.R.H * 0.44;
      var pts = [], sx, sy, sz, minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
      for (sx = -1; sx <= 1; sx += 2) for (sy = 0; sy <= 1; sy++) for (sz = -1; sz <= 1; sz += 2) {
        var px = sx * hw, py = sy * hh - ty0, pz = sz * hd;
        var pu = px * rx + pz * rz, pv = px * ux + py * uy + pz * uz, pw = px * dx + py * dy + pz * dz;
        pts.push([pu, pv, pw]);
        if (pu < minU) minU = pu; if (pu > maxU) maxU = pu;
        if (pv < minV) minV = pv; if (pv > maxV) maxV = pv;
      }
      var midU = (minU + maxU) / 2, midV = (minV + maxV) / 2;
      R3E.tA.set(midU * rx + midV * ux, ty0 + midV * uy, midU * rz + midV * uz);
      var fill = 0.80, tanV = Math.tan(vf / 2) * fill, tanH = tanV * asp, need = 3.0;
      for (var pi = 0; pi < pts.length; pi++) {
        var du = Math.abs(pts[pi][0] - midU) / tanH + pts[pi][2];
        var dv = Math.abs(pts[pi][1] - midV) / tanV + pts[pi][2];
        if (du > need) need = du; if (dv > need) need = dv;
      }
      dist = clamp(need, 3.0, 28.0);
      R3E.pA.set(R3E.tA.x + dist * dx, R3E.tA.y + dist * dy, R3E.tA.z + dist * dz);
    } else {
      R3E.pA.set(dist * Math.cos(R3E.V.el) * Math.sin(R3E.V.az), R3E.tA.y + dist * Math.sin(R3E.V.el), dist * Math.cos(R3E.V.el) * Math.cos(R3E.V.az));
    }
    var pB = eyePos(), vfB = clamp(2 * Math.atan(Math.tan(36 * Math.PI / 180) / asp), 0.6, 1.36), bhMax = 0;
    [0, 1, 2, 3].forEach(function (i) { var b = R3E.bx(i); bhMax = Math.max(bhMax, b.h * b.k); });
    var bz0 = Math.max(pB.z, -R3E.R.D / 2 + (R3E.R.H + bhMax + 0.3 - pB.y) / Math.tan(Math.max(0.2, vfB / 2 - 0.06)), -R3E.R.D / 2 + R3E.R.W / 2 / (Math.tan(vfB / 2) * asp) + 0.2);      // 화면이 옆으로 길면 위아래가, 세로로 길면 양옆이 잘린다 — 창 벽이 천장(커튼박스)부터 바닥까지, 끝에서 끝까지 보일 만큼 더 물러선다
    var eyB = clamp(R3E.V.ey, 0.72, Math.max(0.95, R3E.R.H - 0.22)); pB.y = eyB;      // 388번(결정 #630): 앉음/중간/서 있음 눈높이(앞뒤 거리 bz0는 기준 높이 1.3으로 고정)
    pB.z = -R3E.R.D / 2 + clamp((bz0 + R3E.R.D / 2) * R3E.V.ed, 0.9, 18);      // 383번: 눈높이 앞뒤 거리 배율
    R3E.tB.set(pB.x - Math.sin(R3E.V.yaw) * 3, 1.12 + (eyB - 1.30) * 0.55, pB.z - Math.cos(R3E.V.yaw) * 3);
    var k = ease(R3E.V.t), fov = vf + (vfB - vf) * k;
    R3E.cam.position.lerpVectors(R3E.pA, pB, k); R3E.tgt.lerpVectors(R3E.tA, R3E.tB, k);
    if (R3E.V.s > 0.0005) {      // 속커튼 · 고르기 볼 때 — 고른 벌 앞으로
      var zf = focusAt(asp);
      if (zf) {
        if (!R3E.FC.on || R3E.FC.key === zf.key) { R3E.FC.p.copy(zf.p); R3E.FC.t.copy(zf.t); R3E.FC.key = zf.key; R3E.FC.on = true; }
        else { R3E.FC.p.lerp(zf.p, 0.18); R3E.FC.t.lerp(zf.t, 0.18); if (R3E.FC.p.distanceTo(zf.p) > 0.003 || R3E.FC.t.distanceTo(zf.t) > 0.003) invalidate(); else R3E.FC.key = zf.key; }
        var ks = ease(R3E.V.s) * k; R3E.cam.position.lerp(R3E.FC.p, ks); R3E.tgt.lerp(R3E.FC.t, ks); fov += (zf.fov - fov) * ks;
      }
    } else { R3E.FC.on = false; R3E.FC.key = ''; }
    if (R3E.V.h > 0.0005) {      // 밑단 보기 — 고른 커튼(블라인드)의 밑단에서 1 m쯤 떨어져, 바닥에서 한 뼘 남짓 높이에서 비스듬히
      var hp = R3E.hemPt(), kh = ease(R3E.V.h);
      if (hp) {
        R3E.WG[hp.wall].updateMatrixWorld();
        var a = 0.5 + R3E.V.hy, dd = hp.bl ? 0.75 : 0.45, ey = hp.bl ? hp.y + 0.3 : Math.max(0.006, hp.y / 2 + 0.004), ty = hp.bl ? hp.y - 0.03 : ey + (asp < 1 ? -0.035 : 0.06);      // 커튼은 아주 조금 올려다봐서 바닥보다 커튼이 더 들어오게 — 세로로 긴 화면(폰)은 아래 크기 칸이 밑단을 가리지 않게 조금 내려다본다      // 커튼: 눈을 틈 높이(바닥에서 1 cm 안팎)에 두고 수평으로 — 밑단과 바닥 사이 틈이 뒤의 빛으로 보이고, 치수선이 틈과 겹쳐 보인다 · 블라인드: 조금 위에서 창턱과 같이
        var hc = L2W(hp.wall, hp.x + Math.sin(a) * dd, ey, hp.z + Math.cos(a) * dd).clone(), ht = L2W(hp.wall, hp.x, ty, hp.z).clone();
        hc.x = clamp(hc.x, -R3E.R.W / 2 + 0.08, R3E.R.W / 2 - 0.08); hc.z = clamp(hc.z, -R3E.R.D / 2 + 0.08, R3E.R.D / 2 - 0.08);
        R3E.cam.position.lerp(hc, kh); R3E.tgt.lerp(ht, kh); fov += (42 * Math.PI / 180 - fov) * kh;
      }
    }
    if (R3E.V.c > 0.0005) {      // 415·434번: 우드 모서리(28cm 비스듬히) · 알루미늄 날개/타공(24cm 정면 가까이)
      var cp = cornerPt(), kc = ease(R3E.V.c);
      if (cp) {
        R3E.WG[cp.wall].updateMatrixWorld();
        var ca = cp.side * (cp.alu ? 0.18 : 0.55) + R3E.V.cy, cdd = cp.alu ? 0.24 : 0.28, cey = clamp(cp.y + (cp.alu ? 0.03 : 0.11), 0.12, R3E.R.H - 0.08);
        var cc = L2W(cp.wall, cp.x + Math.sin(ca) * cdd, cey, cp.z + Math.cos(ca) * cdd).clone(), ct = L2W(cp.wall, cp.x, cp.y, cp.z).clone();
        cc.x = clamp(cc.x, -R3E.R.W / 2 + 0.06, R3E.R.W / 2 - 0.06); cc.z = clamp(cc.z, -R3E.R.D / 2 + 0.06, R3E.R.D / 2 - 0.06);
        R3E.cam.position.lerp(cc, kc); R3E.tgt.lerp(ct, kc); fov += (38 * Math.PI / 180 - fov) * kc;
      }
    }
    R3E.furRoot.visible = R3E.V.h < 0.5 && R3E.V.c < 0.5 && R3E.S.hideFur !== 2;      // 밑단 · 모서리 가까이 보기에서는 가구를 걷는다 · 342번 · 415번
    R3E.cam.fov = fov * 180 / Math.PI; R3E.cam.aspect = asp; R3E.cam.near = (R3E.V.h > 0.02 || R3E.V.c > 0.02) ? 0.004 : 0.05; R3E.cam.updateProjectionMatrix(); R3E.cam.lookAt(R3E.tgt); R3E.cam.updateMatrixWorld();      // near: 가까이 볼 때 코앞이 잘리지 않게(415번)
    var riseOn = R3E.RISE.k > 0.001, riseSy = Math.max(0.001, R3E.RISE.k), ceilOn = R3E.RISE.k > 0.999;
    R3E.WALLS.forEach(function (w, i) { w.vis.visible = riseOn && R3E.tmp.copy(R3E.cam.position).sub(w.pos).dot(w.n) > 0.02; w.vis.scale.y = riseSy; R3E.WG[i].visible = w.vis.visible; if (w.shBody.visible !== riseOn) { w.shBody.visible = riseOn; R3E.SUN.dirty = true; } w.shBody.scale.y = riseSy; });      // 눈과 방 사이를 막는 벽은 걷되 그림자 전용 벽은 유지(405번)
    R3E.ceil.visible = ceilOn; if (R3E.roofSh.visible !== ceilOn) { R3E.roofSh.visible = ceilOn; R3E.SUN.dirty = true; }      // 405번: 천장이 닫히면 햇빛 그림자도 천장을 고려
    var eyeK = ease(R3E.V.t);      // 412번: 눈높이에서는 방 뼈대 검은 모형 선 완전 제거(모형 보기만 옅은 0.24 유지)
    R3E.lineMat.opacity = 0.24 * (1 - eyeK); R3E.lineMat.visible = R3E.lineMat.opacity > 0.005;
    if (R3E.LMP.darkE) R3E.LMP.darkE.opacity = 0.28 * (1 - eyeK) + 0.04 * eyeK;
    R3E.ceilE.visible = R3E.cam.position.y < R3E.R.H && R3E.V.t < 0.5;
    R3E.aoBoxMat.opacity = R3E.cam.position.y < R3E.R.H - 0.05 ? Math.max(0.02, 0.10 * (1 - R3E.LT.covev * 0.85)) * eyeK : 0; R3E.aoBoxMat.visible = R3E.aoBoxMat.opacity > 0.005;
    var show = R3E.V.t < 0.02 && R3E.S.step === 'measure' && R3E.A.room; R3E.dimW.visible = R3E.dimD.visible = show;
    R3E.dimW.scale.z = R3E.cam.position.z >= 0 ? 1 : -1; R3E.dimD.scale.x = R3E.cam.position.x >= 0 ? 1 : -1;
  }
  function hgWake(ms) { R3E.over.classList.add('hgw'); clearTimeout(R3E.HG.t); R3E.HG.t = setTimeout(function () { R3E.over.classList.remove('hgw'); }, ms); }      // 잠깐 보였다가 스르르 사라진다 — 선택 화면에 들어올 때 · 방을 톡 누를 때 · 손잡이를 놓은 뒤
  function hgAct(id) { var on = R3E.HGK.indexOf(id) >= 0; R3E.HGK.forEach(function (k) { R3E.OV[k].classList.toggle('hga', k === id); }); R3E.over.classList.toggle('hgd', on); }      // 끄는 동안: 잡은 가장자리만 굵게 남고 나머지는 비킨다
  function hgNu(k) {      // 오른쪽 장의 − + 를 누르는 동안 그 숫자가 움직이는 가장자리를 방에서 짚어 준다(가로 = 양옆 · 창 왼쪽/오른쪽 = 그쪽 · 높이 = 아랫단)
    var ids = !k ? [] : kindNow() === 'blind' ? (k === 'w' ? ['cs', 'cr'] : []) : k === 'w' ? ['cs', 'cr'] : k === 'ml' ? ['cs'] : k === 'mr' ? ['cr'] : ['cb'];
    clearTimeout(R3E.HG.nt);
    if (k) ['cs', 'cr', 'cb'].forEach(function (g) { R3E.OV[g].classList.toggle('hgn', ids.indexOf(g) >= 0); });
    else R3E.HG.nt = setTimeout(function () { ['cs', 'cr', 'cb'].forEach(function (g) { R3E.OV[g].classList.remove('hgn'); }); }, 900);
  }
  function hgCls(el, ln, ns, bh) {      // ln: 가장자리 전체를 따라가는 선 / pt: 가운데 한 점의 짧은 선(가장자리를 화면에 놓을 수 없을 때 · 커튼박스) · ns: 위아래로 움직이는 것 · bh: 누운 짧은 선
    var cl = el.classList;
    if (cl.contains('ln') !== ln || cl.contains('pt') === ln) { cl.toggle('ln', ln); cl.toggle('pt', !ln); if (!ln) { cl.remove('gp'); el.style.width = ''; el.style.marginLeft = ''; } }
    if (cl.contains('ns') !== ns) cl.toggle('ns', ns);
    if (cl.contains('bh') !== bh) cl.toggle('bh', bh);
  }
  function hgXY(wall, lx, y, lz) { var p = L2W(wall, lx, y, lz); R3E.tmp.set(p.x, p.y, p.z).project(R3E.cam); return R3E.tmp.z > -1 && R3E.tmp.z < 1 ? [(R3E.tmp.x * 0.5 + 0.5) * R3E.SW, (-R3E.tmp.y * 0.5 + 0.5) * R3E.SH] : null; }
  function hgSeg(el, wall, xa, ya, xb, yb, z, ns, gap) {      // 가장자리 한 변을 화면에 눕힌다 — 변 전체가 폭 48px의 누르는 띠(모서리에서 서로 덜 겹치게 양끝을 20px씩 줄인다). gap: 변 가운데 천이 없는 구간 [시작, 끝](0 ~ 1) — 선은 천이 있는 자리에만 긋는다
    var p = R3E.WG[wall].visible ? hgXY(wall, xa, ya, z) : null, q = p ? hgXY(wall, xb, yb, z) : null;
    if (!p || !q) { hgCls(el, false, ns, ns); return; }
    var dx = q[0] - p[0], dy = q[1] - p[1], full = Math.sqrt(dx * dx + dy * dy), len = Math.max(48, full - 40), cut = (full - len) / 2, gp = !!gap && gap[1] - gap[0] > 0.004;
    hgCls(el, true, ns, false); el.hidden = false;
    if (el.classList.contains('gp') !== gp) el.classList.toggle('gp', gp);
    if (gp) { el.style.setProperty('--g0', clamp(gap[0] * full - cut, 0, len).toFixed(1) + 'px'); el.style.setProperty('--g1', clamp(gap[1] * full - cut, 0, len).toFixed(1) + 'px'); }
    el.style.width = len.toFixed(1) + 'px'; el.style.marginLeft = (-len / 2).toFixed(1) + 'px';
    el.style.transform = 'translate(' + ((p[0] + q[0]) / 2).toFixed(1) + 'px,' + ((p[1] + q[1]) / 2).toFixed(1) + 'px) rotate(' + Math.atan2(dy, dx).toFixed(4) + 'rad)';
  }
  function hgOver(c, bl, b, bb, shp, svw) {      // updateOver가 손잡이를 놓은 바로 뒤에 — 가장자리 전체로 다시 놓는다. 밑단 가까이 보기처럼 가장자리를 화면에 놓을 수 없으면 가운데 한 점 그대로
    var line = c && R3E.V.h < 0.5 && R3E.V.c < 0.5, pw = b.wall, cur = R3E.S.step === 'cur', sig;
    if (R3E.OV.bx.classList.contains('hg') !== cur) R3E.OV.bx.classList.toggle('hg', cur);      // 커튼박스 손잡이: 선택 화면에서만 따른다(측정 화면은 흰 막대 그대로)
    hgCls(R3E.OV.bx, false, false, true);
    R3E.OV.cl.hidden = true;      // 왼쪽 자락의 안쪽 끝은 put()을 안 거치므로 여기서 늘 숨겨 두고, 아래에서 놓을 수 있을 때만 다시 보인다
    if (!line) { hgCls(R3E.OV.ct, false, true, true); hgCls(R3E.OV.cb, false, true, true); hgCls(R3E.OV.cs, false, false, false); hgCls(R3E.OV.cr, false, false, false); hgCls(R3E.OV.co, false, bl, bl); }
    else if (bl) {      // 블라인드: 양옆(가로) · 아랫단(올리고 내리기)
      hgSeg(R3E.OV.cs, bb.wall, bb.cx - bb.w / 2, bb.y, bb.cx - bb.w / 2, bb.top, bb.zo, false);
      hgSeg(R3E.OV.cr, bb.wall, bb.cx + bb.w / 2, bb.y, bb.cx + bb.w / 2, bb.top, bb.zo, false);
      hgSeg(R3E.OV.co, bb.wall, bb.cx - bb.w / 2, bb.y, bb.cx + bb.w / 2, bb.y, bb.zo, true);
    } else {      // 커튼 한 벌: 양옆(가로) · 아랫단 · 윗단(커튼박스가 없을 때) · 두 자락의 안쪽 끝(여닫기 — 점선)
      var x0 = b.cx - b.cw / 2, x1 = b.cx + b.cw / 2, zz = shp ? b.zs : b.zd;
      if (b.one) {      // 396번: 한 장 커튼 — 움직이는 선두 끝 하나(OV.co)와 빈 구간(gap)
        var span1 = shp ? svw : b.cw, fw1 = Math.min(shp ? b.sdw : b.dw, span1), frac1 = fw1 / Math.max(0.01, span1);
        var xLead = b.openDir === 'left' ? ((shp ? b.cx - svw / 2 : x0) + fw1) : ((shp ? b.cx + svw / 2 : x1) - fw1);
        var gap1 = b.openDir === 'left' ? [frac1, 1] : [0, 1 - frac1];
        if (!R3E.bx(pw).on) hgSeg(R3E.OV.ct, pw, x0, b.topY, x1, b.topY, b.zd, true, gap1);
        hgSeg(R3E.OV.cb, pw, x0, b.botY, x1, b.botY, b.zd, true, gap1);
        hgSeg(R3E.OV.cs, pw, x0, b.botY, x0, b.topY, b.zd, false);
        hgSeg(R3E.OV.cr, pw, x1, b.botY, x1, b.topY, b.zd, false);
        hgSeg(R3E.OV.co, pw, xLead, b.botY, xLead, b.topY, zz, false);
        R3E.OV.cl.hidden = true;
      } else {
        var fw = shp ? Math.min(b.sdw, svw / 2) : b.dw, xr = shp ? b.cx + svw / 2 - fw : x1 - fw, xl = shp ? b.cx - svw / 2 + fw : x0 + fw;
        var gap = [fw / Math.max(0.01, b.cw), 1 - fw / Math.max(0.01, b.cw)];
        if (!R3E.bx(pw).on) hgSeg(R3E.OV.ct, pw, x0, b.topY, x1, b.topY, b.zd, true, gap);
        hgSeg(R3E.OV.cb, pw, x0, b.botY, x1, b.botY, b.zd, true, gap);
        hgSeg(R3E.OV.cs, pw, x0, b.botY, x0, b.topY, b.zd, false);
        hgSeg(R3E.OV.cr, pw, x1, b.botY, x1, b.topY, b.zd, false);
        hgSeg(R3E.OV.co, pw, xr, b.botY, xr, b.topY, zz, false);
        if (xr - xl > 0.02) hgSeg(R3E.OV.cl, pw, xl, b.botY, xl, b.topY, zz, false); else R3E.OV.cl.hidden = true;
      }
    }
    sig = c ? [R3E.S.step, kindNow(), R3E.S.csel, R3E.S.wsel, R3E.S.part, R3E.S.view].join('|') : '';      // 선택 화면에 들어오거나 · 다른 벌(겹)을 고르거나 · 밑단 보기에서 돌아오면 — 어디를 잡을 수 있는지 잠깐 보여 준다
    if (sig !== R3E.HG.sig) { R3E.HG.sig = sig; if (sig) hgWake(1800); }      // 342번: 2.6초 → 1.8초
  }
  function hgGrab(e) {      // 잡은 자리와 가장자리의 차이를 기억한다 — 끌기 시작할 때 가장자리가 손가락 밑으로 튀지 않고 잡은 자리 그대로 따라온다
    hgAct(R3E.drag.id);
    if (R3E.S.step !== 'cur' || !/^(cs|cr|ct|cb|co|cl)$/.test(R3E.drag.id)) return;
    var id = R3E.drag.id, bl = kindNow() === 'blind', b = bl ? R3E.BB() : R3E.CB(), p = R3E.wallHit(e, b.wall, bl ? b.zo : b.zd), ex = null, ey = null; if (!p) return;
    if (bl) { if (id === 'cs') ex = b.wx - b.w / 2; else if (id === 'cr') ex = b.wx + b.w / 2; else if (id === 'co') ey = b.y; }      // 블라인드 가로는 창 가운데(wx)에서 양옆으로 세므로 같은 기준으로 — 한쪽이 막혀 치우친 블라인드도 잡는 순간 튀지 않는다
    else if (id === 'cs') ex = b.cx - b.cw / 2; else if (id === 'cr') ex = b.cx + b.cw / 2; else if (id === 'ct') ey = b.topY; else if (id === 'cb') ey = b.botY;
    else { var sh2 = kindNow() === 'sheer' || R3E.S.part === 'sheer', sv2 = Math.min(b.cw, wlen(b.wall) - 0.006), span2 = sh2 ? sv2 : b.cw, fw2 = Math.min(sh2 ? b.sdw : b.dw, b.one ? span2 : span2 / 2), hw2 = span2 / 2; ex = b.one ? (b.openDir === 'left' ? b.cx - hw2 + fw2 : b.cx + hw2 - fw2) : (id === 'cl' ? b.cx - hw2 + fw2 : b.cx + hw2 - fw2); }
    R3E.drag.hof = { x: ex == null ? 0 : ex - p.x, y: ey == null ? 0 : ey - p.y };
  }
  function put(el, x, y, z, on) {
    if (!on) { if (!el.hidden) el.hidden = true; return; }
    R3E.tmp.set(x, y, z).project(R3E.cam);
    var ok = R3E.tmp.z > -1 && R3E.tmp.z < 1 && Math.abs(R3E.tmp.x) < 1.05 && Math.abs(R3E.tmp.y) < 1.05;
    if (el.hidden !== !ok) el.hidden = !ok;
    if (ok) { var tr = 'translate(' + ((R3E.tmp.x * 0.5 + 0.5) * R3E.SW).toFixed(1) + 'px,' + ((-R3E.tmp.y * 0.5 + 0.5) * R3E.SH).toFixed(1) + 'px)' + (el.classList.contains('dim') ? ' translate(-50%,-50%)' : ''); if (el._pbrTr !== tr) { el._pbrTr = tr; el._pbrFullTr = ''; el.style.transform = tr; } }      // 416번: 보조 오프셋 재계산용 초기화
  }
  function L2W(wall, lx, y, lz) { return R3E.v3.set(lx, y, lz).applyMatrix4(R3E.WG[wall].matrixWorld); }      // 벽 기준 자리 → 방 안의 자리
  function putL(el, wall, lx, y, lz, on) { var p = L2W(wall, lx, y, lz); put(el, p.x, p.y, p.z, on && R3E.WG[wall].visible); }
  function updateOver() {
    var sx = R3E.cam.position.x >= 0 ? 1 : -1, sz = R3E.cam.position.z >= 0 ? 1 : -1, top = R3E.V.t < 0.02, still = (top || R3E.V.t > 0.98) && (R3E.V.h < 0.02 || R3E.V.h > 0.98) && (R3E.V.c < 0.02 || R3E.V.c > 0.98) && (R3E.V.s < 0.02 || R3E.V.s > 0.98), T = R3E.R.T, e = 0.01;
    R3E.WG.forEach(function (g) { g.updateMatrixWorld(); });
    var room = top && R3E.S.step === 'measure' && R3E.A.room && R3E.RISE.k > 0.999;
    R3E.OV.dw.textContent = cm(R3E.R.W) + ' cm'; R3E.OV.dd.textContent = cm(R3E.R.D) + ' cm';
    put(R3E.OV.dw, 0, 0, sz * (R3E.R.D / 2 + T + 0.42), room); put(R3E.OV.dd, sx * (R3E.R.W / 2 + T + 0.42), 0, 0, room);
    put(R3E.OV.rw, sx * (R3E.R.W / 2 + T / 2), 0.03, 0, room && canEdit('room')); put(R3E.OV.rd, 0, 0.03, sz * (R3E.R.D / 2 + T / 2), room && canEdit('room'));      // 417번: 단계별 자동 잠금
    var sw = R3E.WINS[R3E.S.wsel] || R3E.WINS[0], wv = R3E.S.step === 'measure' && still && R3E.A.win && R3E.GLS.k > 0.999, w = wv && canEdit('win'), wy = (sw.sill + sw.top) / 2;
    putL(R3E.OV.wl, sw.wall, sw.x - sw.w / 2, wy, e, w); putL(R3E.OV.wr, sw.wall, sw.x + sw.w / 2, wy, e, w); putL(R3E.OV.wt, sw.wall, sw.x, sw.top, e, w); putL(R3E.OV.wb, sw.wall, sw.x, sw.sill, e, w);
    R3E.OV.dn.textContent = cm(sw.w) + ' × ' + cm(sw.top - sw.sill) + ' cm'; putL(R3E.OV.dn, sw.wall, sw.x, sw.top - sw.sill < 1 ? (sw.sill > 0.5 ? sw.sill - 0.22 : sw.top + 0.22) : wy, e, wv);      // 작은 창은 글자가 창을 가리지 않게 창 아래(바닥에 가까우면 위)에
    var fi = R3E.S.step === 'measure' && still && canEdit('fur') ? selItem() : null, fsp = fi ? R3E.shapeOf(fi) : null, fo = !!fi && !fi.ghost && fi.grow == null && !(fsp && (fsp.ceil || fsp.wallHi));      // 417번: 가구 단계·잠금 연동
    if (fi) R3E.OV.df.textContent = cm(fi.h) + ' cm';
    put(R3E.OV.fh, fi ? fi.x : 0, fi ? fi.h : 0, fi ? fi.z : 0, fo); put(R3E.OV.df, fi ? fi.x : 0, fi ? fi.h + 0.24 : 0, fi ? fi.z : 0, fo);
    var kd = kindNow(), c = R3E.S.step === 'cur' && still && roomReady() && !!kd && R3E.V.c < 0.5, b = R3E.CB(), pw = b.wall, bl = kd === 'blind', bb = R3E.BB();
    putL(R3E.OV.ct, pw, b.cx, b.topY, b.zd, c && !bl && !R3E.bx(pw).on); putL(R3E.OV.cb, pw, b.cx, b.botY, b.zd, c && !bl);
    if (bl) putL(R3E.OV.cs, bb.wall, bb.cx - bb.w / 2, bb.top - bb.h / 2, bb.zo, c); else putL(R3E.OV.cs, pw, b.cx - b.cw / 2, b.cy, b.zd, c);
    putL(R3E.OV.cr, pw, b.cx + b.cw / 2, b.cy, b.zd, c && !bl);      // 266번: 오른쪽 끝 손잡이 — 창 기준은 양옆을 따로
    var cid = c && !bl && R3E.drag && R3E.drag.type === 'grip' ? R3E.drag.id : '', cdo = /^(cs|cr|cb|ct)$/.test(cid);      // 266번(결정 #414): 끄는 동안 손잡이 곁에 cm — 가로와 그쪽 여유 · 높이와 창 아래(바닥에서)
    if (cdo) R3E.OV.dc.textContent = cid === 'cs' || cid === 'cr' ? '가로 ' + cm(b.cw) + ' cm' + (b.mode === 'win' ? ' · 창 ' + (cid === 'cs' ? '왼쪽 ' + cm(b.ml) : '오른쪽 ' + cm(b.mr)) + ' cm' : '') : '높이 ' + cm(b.len) + ' cm' + (b.hem === 'win' ? ' · 창 아래 ' + cm(b.below) + ' cm' : ' · 바닥에서 ' + cm(b.botY) + ' cm');
    putL(R3E.OV.dc, pw, cid === 'cs' ? b.cx - b.cw / 2 : cid === 'cr' ? b.cx + b.cw / 2 : b.cx, cid === 'cb' ? b.botY : cid === 'ct' ? b.topY : b.cy, b.zd, cdo);
    if (cdo && !R3E.OV.dc.hidden) { var dcx = (R3E.tmp.x * 0.5 + 0.5) * R3E.SW, dch = R3E.OV.dc.offsetWidth / 2 + 8, dcs = clamp(dcx, dch, Math.max(dch, R3E.SW - dch)) - dcx, dcTr = (R3E.OV.dc._pbrTr || '') + ' translateY(-52px)' + (dcs ? ' translateX(' + dcs.toFixed(1) + 'px)' : ''); if (R3E.OV.dc._pbrFullTr !== dcTr) { R3E.OV.dc._pbrFullTr = dcTr; R3E.OV.dc.style.transform = dcTr; } }      // 416번: 멈춘 프레임마다 위로 날아가던 += 누적 버그 수정
    var shp = kd === 'sheer' || (kd === 'double' && R3E.S.part === 'sheer'), svw = Math.min(b.cw, wlen(pw) - 0.006);      // 19판: 속지를 고르는 동안에는 여닫기 손잡이가 속지의 안쪽 끝에 뜬다(겉지는 걷혀 있다)
    if (bl) putL(R3E.OV.co, bb.wall, bb.cx, bb.y, bb.zo, c); else if (b.one) { var spO = shp ? svw : b.cw, fwO = Math.min(shp ? b.sdw : b.dw, spO); putL(R3E.OV.co, pw, b.openDir === 'left' ? (b.cx - spO / 2 + fwO) : (b.cx + spO / 2 - fwO), b.cy, shp ? b.zs : b.zd, c); } else if (shp) putL(R3E.OV.co, pw, b.cx + svw / 2 - Math.min(b.sdw, svw / 2), b.cy, b.zs, c); else putL(R3E.OV.co, pw, b.cx + b.cw / 2 - b.dw, b.cy, b.zd, c);
    var bw = R3E.boxWall(), bq = bw != null ? R3E.bx(bw) : R3E.NOBOX, bs = bw != null ? boxSeg(bw) : null, bL = bw != null ? wlen(bw) : 0;      // 커튼박스 자리 손잡이 — 박스가 벽보다 짧을 때만, 박스 앞턱 가운데에
    var bon = canEdit('box') && bw != null && still && R3E.V.h < 0.02 && R3E.V.c < 0.02 && bq.on && bq.k > 0.999 && !bs.full && (R3E.S.step === 'measure' ? answered('box') && R3E.S.q !== 'room' : c);      // 417번: 단계별 자동 잠금 연동
    putL(R3E.OV.bx, bw || 0, bs ? (bs.a + bs.b) / 2 : 0, R3E.R.H, bq.d + 0.014, bon);
    hgOver(c, bl, b, bb, shp, svw);      // 292번: 가장자리 잡기
    var bdr = bon && R3E.drag && R3E.drag.type === 'grip' && R3E.drag.id === 'bx';      // 끄는 동안만: 박스 양옆에 벽 끝까지 남은 거리
    putL(R3E.OV.b1, bw || 0, bs ? (bs.a - bL / 2) / 2 : 0, R3E.R.H - 0.05, bq.d, bdr && bs.a > -bL / 2 + 0.005); putL(R3E.OV.b2, bw || 0, bs ? (bs.b + bL / 2) / 2 : 0, R3E.R.H - 0.05, bq.d, bdr && bs.b < bL / 2 - 0.005);
    if (bs) { R3E.OV.b1.textContent = cm(bs.a + bL / 2) + ' cm'; R3E.OV.b2.textContent = cm(bL / 2 - bs.b) + ' cm'; }
    var hp = R3E.V.h > 0.98 && c ? R3E.hemPt() : null, hd = !!hp && hp.gap >= 0 && hp.gap <= 0.3;      // 뜬 거리 — 바닥(블라인드는 창턱)에서 30 cm 안일 때만
    R3E.hemDim.visible = hd;
    if (hd) {      // 아래(바닥 · 창턱)와 밑단에 가로 눈금, 그 사이를 화살촉 둘이 가리킨다. 틈이 좁으면 화살촉은 틈 밖에서 안쪽을 가리킨다(도면의 작은 치수처럼). 숫자는 틈 위로 비켜 선다 — 간격을 가리지 않게
      var g = hp.gap, base = hp.base + 0.0008, anc = L2W(hp.wall, hp.x, base, hp.f + 0.012).clone(), dist = R3E.cam.position.distanceTo(anc), px = dist * 2 * Math.tan(R3E.cam.fov * Math.PI / 360) / R3E.SH;      // px: 그 자리에서 화면 1 px의 길이
      var lt = 2 * px, al = 10 * px, aw = 4.5 * px, tw = Math.max(0.044, 34 * px), small = g < 2 * al + 6 * px, P2 = [], I2 = [];
      function quad(x0, y0, x1, y1) { var n = P2.length / 3; P2.push(x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0); I2.push(n, n + 1, n + 2, n, n + 2, n + 3); }
      function tri(tx, ty, dir) { var n = P2.length / 3; P2.push(tx, ty, 0, tx - aw, ty - dir * al, 0, tx + aw, ty - dir * al, 0); I2.push(n, n + 1, n + 2); }      // 끝이 (tx, ty), dir: 1 위를 · -1 아래를 가리킴
      quad(-tw / 2, -lt / 2, tw / 2, lt / 2); quad(-tw / 2, g - lt / 2, tw / 2, g + lt / 2);      // 눈금 둘
      if (!small) { quad(-lt / 2, al * 0.8, lt / 2, g - al * 0.8); tri(0, g, 1); tri(0, 0, -1); R3E.hemLift = 0; }      // 틈이 넉넉하면 안에서 바깥을 가리킨다
      else { var tail = al * 1.6; tri(0, g, -1); quad(-lt / 2, g + al * 0.8, lt / 2, g + al + tail); tri(0, 0, 1); quad(-lt / 2, -al - tail * 0.6, lt / 2, -al * 0.8); R3E.hemLift = al + tail; }      // 좁으면 밖에서 안으로
      var hg = new R3E.THREE.BufferGeometry(); hg.setAttribute('position', new R3E.THREE.Float32BufferAttribute(P2, 3)); hg.setIndex(I2); setGeo(R3E.hemDim, hg);
      var par = R3E.WG[hp.wall]; if (R3E.hemDim.parent !== par) par.add(R3E.hemDim);
      R3E.hemDim.position.set(hp.x, base, hp.f + 0.012); par.updateMatrixWorld();
      var cl = par.worldToLocal(R3E.cam.position.clone()); R3E.hemDim.rotation.set(0, Math.atan2(cl.x - hp.x, cl.z - (hp.f + 0.012)), 0);      // 눈 쪽을 본다(옆으로 돌려 봐도 납작해지지 않게)
      R3E.OV.dg.textContent = cm(g) + ' cm';
    }
    putL(R3E.OV.dg, hp ? hp.wall : 0, hp ? hp.x : 0, hp ? hp.base + 0.0008 + hp.gap + R3E.hemLift : 0, hp ? hp.f + 0.012 : 0, hd);
    if (hd && !R3E.OV.dg.hidden) { var dgTr = (R3E.OV.dg._pbrTr || '') + ' translateY(-50%) translateY(-10px)'; if (R3E.OV.dg._pbrFullTr !== dgTr) { R3E.OV.dg._pbrFullTr = dgTr; R3E.OV.dg.style.transform = dgTr; } }      // 416번: 뜬 거리 박스 += 누적 버그 수정
    R3E.OV.dg.classList.toggle('hem', hd);
  }
  function overStage(x, y) { var r = R3E.stage.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }
  function setEyeH(idx) {      // 388번(결정 #630): 눈높이 3단 전환(0 앉음 1.08 m · 1 중간 1.30 m · 2 서 있음 1.58 m)
    idx = clamp(idx | 0, 0, R3E.EYE_H.length - 1);
    R3E.S.eyeh = idx;
    var a = R3E.V.ey, b = R3E.EYE_H[idx].y, id = ++R3E.EYHID;
    if (Math.abs(a - b) > 0.0005) tween(360, function (k) { if (id === R3E.EYHID) R3E.V.ey = a + (b - a) * k; });
    else { R3E.V.ey = b; invalidate(); }
    R3E.paintHead();
  }
  function setView(v, reset) {
    if (v === 'hem' && !R3E.hemOK()) return;
    if (v === 'corner' && !cornerOK()) return;      // 415번
    if ((v === 'hem' || v === 'corner') && kindNow() === 'blind' && R3E.C.open > 0.001) { var o0 = R3E.C.open; tween(900, function (k) { R3E.C.open = o0 * (1 - k); R3E.openGeo(); }); }      /* 381번 · 415번 */      // 블라인드는 내려야 밑단 · 모서리가 보인다
    if (v === 'corner') {      // 415·434번: 우드는 수평(열림)으로 둥근 모서리 확인 · 알루미늄은 닫힘으로 타공 구멍·면 질감 확인
      if (bkNow() === 'wood' && Math.abs(R3E.C.slit - 1) > 0.65) { R3E.C.slit = 1; R3E.slitGo(); }
      else if (bkNow() === 'alu' && Math.abs(R3E.C.slit - 1) < 0.35) { R3E.C.slit = 0; R3E.slitGo(); }
    }
    R3E.S.view = v; var a = R3E.V.t, b = v === 'top' ? 0 : 1, y0 = R3E.V.yaw, h0 = R3E.V.h, h1 = v === 'hem' ? 1 : 0, q0 = R3E.V.hy, c0 = R3E.V.c, c1 = v === 'corner' ? 1 : 0, cq0 = R3E.V.cy, d0 = R3E.V.ed, d1 = 1, e0 = R3E.V.ey, rstE = !!reset && v === 'eye', eyId = rstE ? ++R3E.EYHID : 0;
    if (rstE) R3E.S.eyeh = 1;
    var dur = reset && Math.abs(a - b) < 0.01 && h0 < 0.01 && c0 < 0.01 ? 500 : v === 'hem' || h0 > 0.5 || v === 'corner' || c0 > 0.5 ? 1100 : 1500;
    tween(dur, function (k) { R3E.V.t = a + (b - a) * k; R3E.V.yaw = y0 * (1 - k); R3E.V.h = h0 + (h1 - h0) * k; if (h1 === 0) R3E.V.hy = q0 * (1 - k); R3E.V.c = c0 + (c1 - c0) * k; if (c1 === 0) R3E.V.cy = cq0 * (1 - k); if (v !== 'eye' || reset) R3E.V.ed = d0 + (d1 - d0) * k; if (rstE && eyId === R3E.EYHID) R3E.V.ey = e0 + (R3E.EYE_H[1].y - e0) * k; });
    R3E.paintTray(); R3E.paintHead();      // 장의 밑단 · 모서리 줄에도 점이 옮겨 간다
  }

  return { glideStart: glideStart, glideStop: glideStop, glideGo: glideGo, eyePos: eyePos, syncZoom: syncZoom, cornerOK: cornerOK, cornerPt: cornerPt, resize: resize, fitRad: fitRad, refit: refit, focusAt: focusAt, updateCam: updateCam, hgWake: hgWake, hgAct: hgAct, hgNu: hgNu, hgCls: hgCls, hgXY: hgXY, hgSeg: hgSeg, hgOver: hgOver, hgGrab: hgGrab, put: put, L2W: L2W, putL: putL, updateOver: updateOver, overStage: overStage, setEyeH: setEyeH, setView: setView };
  };
})();
