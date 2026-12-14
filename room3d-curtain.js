(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['room3d-curtain.js']='20261536';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// room3d-curtain.js — 입체 방 커튼과 블라인드 묶음(코드 정리 4단계 · 문서 #1021 · AI 할 일 #274)
//  room3d.js 엔진에서 커튼과 블라인드 함수 87개(겉커튼 주름 · 속커튼 비침 · 블라인드 살 · 콤비 · 레일 · 열고 닫기)를 옮겨 왔습니다. 함수 글은 그대로입니다.
//  상태 값은 엔진에 그대로 있고, 여기서는 R3E.이름으로 읽고 씁니다(R3E = 엔진이 넘겨주는 창구 — 다른 묶음의 함수도 R3E로 부릅니다).
//  엔진에 남은 함수(clamp · invalidate 등)는 맨 위에서 같은 이름으로 받아 둡니다.
(function () {
  'use strict';
  window.RedamRoom3DCurtain = function (R3E) {
  var $ = R3E.$, Paint = R3E.Paint, bkNow = R3E.bkNow, boxSeg = R3E.boxSeg, clamp = R3E.clamp, cm = R3E.cm, cmpOn = R3E.cmpOn, gkey = R3E.gkey, groups = R3E.groups, gshAt = R3E.gshAt, idMat = R3E.idMat, invalidate = R3E.invalidate, kindNow = R3E.kindNow, lines = R3E.lines, lvNow = R3E.lvNow, lvOf = R3E.lvOf, mesh = R3E.mesh, paintRoom = R3E.paintRoom, pool = R3E.pool, render = R3E.render, rgb01 = R3E.rgb01, roomReady = R3E.roomReady, selG = R3E.selG, setGeo = R3E.setGeo, setLines = R3E.setLines, sm = R3E.sm, sm01 = R3E.sm01, span = R3E.span, surfHex = R3E.surfHex, tween = R3E.tween, wlen = R3E.wlen;

  // 297번: 날개 각도(우드 · 알루미늄 0 아래로 닫힘 → 1 수평 → 2 위로 닫힘) · 콤비 겹침(0 닫힘 → 1 열림)을 손으로 — 장의 칩과 같은 값(C.slit)을 움직인다
  function slPaintKind() { return kindNow() === 'blind' && !R3E.QUICK ? slitKind() : null; }
  function slPaint(sk) {
    [].forEach.call(R3E.root.querySelectorAll('.lt [data-slg]'), function (el) { if (el.hidden !== !sk) el.hidden = !sk; }); $('lt').classList.toggle('sl3', !!sk);
    if (!sk) return; var el = $('ltsl'), ic = R3E.root.querySelector('.lt .sli'), mx = sk === 'slat' ? 2 : 1, v = slNow();      // 424번: 콤비는 줄 하나(0 다 내림 ~ 1 다 올림)
    el.classList.toggle('band', sk === 'band'); ic.classList.toggle('band', sk === 'band'); el.setAttribute('aria-label', sk === 'slat' ? '날개 각도' : '콤비 줄');
    el.style.setProperty('--p', (clamp(v, 0, mx) / mx).toFixed(4)); el.setAttribute('aria-valuenow', Math.round(clamp(v, 0, mx) / mx * 100));
  }
  function slNow() { return slitKind() === 'band' ? clamp(R3E.C.open, 0, 1) : R3E.C.slit; }      // 424번(결정 #683): 콤비 줄 하나 — 0 다 내림(닫힘) → 1 다 올림까지 연속 감김
  function slSet(v, held) {      // 우드·알루미늄은 칩 자리에 살짝 붙고, 콤비는 실제 줄처럼 손을 뗀 자리 그대로 멈춘다(424번 · 결정 #683)
    var sk = slitKind(); if (!sk) return;
    if (sk === 'band') {
      R3E.C.open = Math.round(clamp(v, 0, 1) * 10000) / 10000;      // 424번: 0.01% 단위 정밀도로 ~3cm 주기 닫힘↔열림 감김이 끊기지 않게
      openGeo(); paintRoom(false); R3E.LT.sig = ''; R3E.ltPaint();
      if (!held) render();
      return;
    }
    var mx = 2; v = clamp(v, 0, mx);
    if (!held) R3E.SLITS[sk].forEach(function (o) { if (Math.abs(v - o[0]) < 0.03 * mx) v = o[0]; });
    R3E.C.slit = Math.round(v * 1000) / 1000; R3E.SLID++; R3E.SLV = R3E.C.slit; blindsGeo(); paintRoom(false); R3E.LT.sig = ''; R3E.ltPaint();
    if (!held) render();      // 칩 줄은 손을 뗀 뒤에 한 번(되돌리기 기록은 잡을 때 — pointerdown · 화살표)
  }
  function bandNow() { return (R3E.LAYER.blind && R3E.LAYER.blind.band) || R3E.BK.combi.band; }
  function bandPat() { var p = R3E.LAYER.blind && R3E.LAYER.blind.pat; return p && R3E.PAT_BAND[p.k] && R3E.BK[bkNow()].band ? p : null; }      // 385번: 콤비 무늬 모양 — 콤비로 걸렸을 때만
  function combiPhase(bb) {      // 424번(결정 #683): 콤비 한 장 감김 물리 — 뒷장(창 쪽) 고정 · 앞장(방 쪽)이 하단 바를 돌아 2배 속도로 위로 감겨 올라감
    var bd = bandNow(), b0 = bd[0], b1 = bd[1], per = b0 + b1;
    var roll = bb ? Math.max(0, bb.full - bb.h) : 0;
    var raw = per / 2 - 2 * roll;      // 다 내림(roll=0) → 반 칸(per/2) 어긋나 닫힘 · per/4 올릴 때마다 닫힘↔열림 교차
    var fOff = ((raw % per) + per) % per;
    var d = Math.min(fOff, per - fOff);
    var openT = clamp((b1 - Math.min(d, b0)) / Math.max(0.001, b1), 0, 1);
    return { b0: b0, b1: b1, per: per, roll: roll, raw: raw, fOff: fOff, openT: openT };
  }
  function combiOpenT() { return R3E.WINS.length ? combiPhase(BB()).openT : 0; }
  function combiSnapOpen(wantOpen) {      // 424번: 현재 높이에서 가장 가까운 닫힘(0) · 열림(1) 자리(±약 3cm)의 C.open 계산
    if (!R3E.WINS.length) return R3E.C.open;
    var bb = BB(), span = Math.max(0.001, bb.full - bb.minH), bd = bandNow(), half = (bd[0] + bd[1]) / 2;
    var roll = clamp(R3E.C.open, 0, 1) * span, cand;
    if (wantOpen > 0.5) {
      var m1 = Math.round(roll / half - 0.5);
      cand = (m1 + 0.5) * half;
      if (cand < 0) cand = 0.5 * half;
      if (cand > span) cand = Math.max(0, (m1 - 0.5) * half);
    } else {
      var m0 = Math.floor(roll / half + 0.4999);      // 반복 전환 시 위로 표류하지 않게
      cand = m0 * half;
      if (cand > span) cand = Math.max(0, (m0 - 1) * half);
      if (cand < 0) cand = 0;
    }
    return clamp(cand / span, 0, 1);
  }
  function bandUv(g, list, w, b0, back, two) {      // 385·424번: 솔리드 띠마다 무늬 한 장을 맞춰 깐다 — list: [위, 아래, 잘리기 전 띠의 위, 띠 차례]. 뒤 겹은 거꾸로(원단이 밑대를 돌아 올라감)
    var U = [], tw = w / b0;
    list.forEach(function (q) {
      var idx = ((q[3] % 2) + 2) % 2;      // 424번: 감겨 올라가 음수 차례가 되어도 두 색 띠가 유지되게
      function v(y) { var s = clamp((y - q[2]) / b0, 0, 1); if (back) s = 1 - s; return 1 - (two ? (idx + 0.004 + s * 0.992) / 2 : s); }      // 두 색은 반 칸 안쪽으로(옆 색이 번지지 않게)
      var vb = v(q[1]), vt = v(q[0]); U.push(0, vb, tw, vb, tw, vt, 0, vt);      // 꼭짓점 차례(bandGeo): 아래 둘 · 위 둘
    });
    g.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(U, 2));
  }
  function perfOpen() {      // 날개 면 전체의 구멍 몫 — T 01 ~ 04는 살 폭 24 mm 가운데 타공 띠(z의 홀수 차례)만
    var p = R3E.LAYER.blind && R3E.LAYER.blind.pat, t = 0, o = 0, i;
    if (!p || p.k !== 'perf' || bkNow() !== 'alu') return 0;
    if (!p.z) return R3E.PERF_OPEN;
    for (i = 0; i < p.z.length; i++) { t += p.z[i]; if (i % 2) o += p.z[i]; }
    return t ? R3E.PERF_OPEN * o / t : 0;
  }
  // 297번: 날개 간격 — 원단에 날개 폭(mm)이 있으면 폭 ÷ SLAT.w(닫으면 조금씩 겹치는 몫, 시안 값 — 실제 간격은 사장님께 여쭘), 없으면 지금 그대로(BK의 살 간격)
  function slatP(kn) { if (kn === 'wood' && R3E.C.slat35) return 0.035 / R3E.SLAT.wood.w; var w = R3E.LAYER.blind && R3E.LAYER.blind.slat; return w && R3E.SLAT[kn] ? w / R3E.SLAT[kn].w : R3E.BK[kn].slat; }      // 415번: 우드 35mm 슬랫 옵션
  function slatMm(kn) { if (kn === 'wood') return R3E.C.slat35 ? 35 : Math.round((R3E.LAYER.blind && R3E.LAYER.blind.slat ? R3E.LAYER.blind.slat : 0.05) * 1000); return Math.round((R3E.LAYER.blind && R3E.LAYER.blind.slat ? R3E.LAYER.blind.slat : R3E.BK[kn].slat * R3E.SLAT[kn].w) * 1000); }      // 장에 보이는 날개 폭(mm) · 415번
  function slitKind() { var k = bkNow(); return R3E.SLAT[k] ? 'slat' : R3E.BK[k].band ? 'band' : null; }
  function blThru() { var k = slitKind(); return k === 'slat' ? (R3E.QUICK ? 0.8 * (1 - Math.abs(1 - clamp(R3E.SLV, 0, 2))) : R3E.ltSlat(R3E.ltSlatPh(), bkNow()).dir) : k === 'band' ? 0.35 * combiOpenT() : 0; }      // 내린 블라인드를 지나 드는 빛(424번: 콤비 실제 감김 열림)
  function blOpen() { return R3E.C.open + (1 - R3E.C.open) * blThru(); }
  function sheerMode() { var k = kindNow(); return R3E.S.step === 'cur' && R3E.S.part === 'sheer' && roomReady() && (k === 'double' || k === 'sheer'); }
  function mkTrackGeo(vw) {      // 412번: 슬림 알루미늄 커튼 레일 단면(위 플랜지 + 본체 + 양끝 6mm 마감 캡)
    return R3E.mergeBoxesGeo([[vw, 0.003, 0.024, 0, 0.0055, 0], [vw, 0.011, 0.017, 0, -0.001, 0], [0.006, 0.013, 0.020, -vw / 2, -0.0005, 0], [0.006, 0.013, 0.020, vw / 2, -0.0005, 0]]);
  }
  function mkCassetteGeo(w, ch, cd, curved) {      // 412번: 둥근 전면 블라인드 카세트(콤비·롤) / 베벨 밸런스(우드·알루)
    var hw = Math.max(0.04, w), hh = ch / 2, hd = cd / 2, s = new R3E.THREE.Shape();
    if (curved) {
      s.moveTo(-hd, -hh); s.lineTo(hd * 0.45, -hh); s.quadraticCurveTo(hd, -hh, hd, 0); s.quadraticCurveTo(hd, hh, hd * 0.45, hh); s.lineTo(-hd, hh); s.closePath();
    } else {
      var r = Math.min(0.005, hh * 0.35, hd * 0.35);
      s.moveTo(-hd + r, -hh); s.lineTo(hd - r, -hh); s.quadraticCurveTo(hd, -hh, hd, -hh + r); s.lineTo(hd, hh - r); s.quadraticCurveTo(hd, hh, hd - r, hh); s.lineTo(-hd + r, hh); s.quadraticCurveTo(-hd, hh, -hd, hh - r); s.lineTo(-hd, -hh + r); s.quadraticCurveTo(-hd, -hh, -hd + r, -hh);
    }
    var g = new R3E.THREE.ExtrudeGeometry(s, { depth: hw, bevelEnabled: false, curveSegments: curved ? 10 : 4 });
    g.translate(0, 0, -hw / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
  }
  function mkBotBarGeo(w) {      // 412번: 콤비·롤 블라인드 둥근 하단 추 바
    var s = new R3E.THREE.Shape(), rx = 0.007, ry = 0.011;
    s.moveTo(-rx, -ry * 0.4); s.quadraticCurveTo(-rx, -ry, 0, -ry); s.quadraticCurveTo(rx, -ry, rx, -ry * 0.4); s.lineTo(rx, ry * 0.4); s.quadraticCurveTo(rx, ry, 0, ry); s.quadraticCurveTo(-rx, ry, -rx, ry * 0.4); s.closePath();
    var g = new R3E.THREE.ExtrudeGeometry(s, { depth: Math.max(0.05, w), bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -Math.max(0.05, w) / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
  }
  function mkCordGeo(len) {      // 412번: 블라인드 우측 조절 줄(2줄 고리 + 하단 원통 추)
    var L = clamp(len, 0.28, 1.35);
    return R3E.mergeBoxesGeo([[0.0024, L, 0.0024, -0.005, -L / 2, 0], [0.0024, L, 0.0024, 0.005, -L / 2, 0], [0.013, 0.044, 0.013, 0, -L - 0.018, 0]]);
  }
  function clothN(g, force) {      // 381·503번(4층): 기존 normal 버퍼가 있으면 제자리 갱신(VBO 재할당 0)
    if (!g || !g.index || !g.attributes.position) return g;
    var exist = g.attributes.normal;
    if (exist && !force) return g;
    var p = g.attributes.position.array, ix = g.index.array, reuse = !!(exist && exist.array && exist.array.length === p.length);
    var n = reuse ? exist.array : new Float32Array(p.length), i, a, b, c, ux, uy, uz, vx, vy, vz, nx, ny, nz, l;
    if (reuse) n.fill(0);
    for (i = 0; i < ix.length; i += 3) {
      a = ix[i] * 3; b = ix[i + 1] * 3; c = ix[i + 2] * 3;
      ux = p[b] - p[a]; uy = p[b + 1] - p[a + 1]; uz = p[b + 2] - p[a + 2]; vx = p[c] - p[a]; vy = p[c + 1] - p[a + 1]; vz = p[c + 2] - p[a + 2];
      nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx;
      n[a] += nx; n[a + 1] += ny; n[a + 2] += nz; n[b] += nx; n[b + 1] += ny; n[b + 2] += nz; n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
    }
    for (i = 0; i < n.length; i += 3) { l = Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    if (reuse) exist.needsUpdate = true;
    else g.setAttribute('normal', new R3E.THREE.BufferAttribute(n, 3));
    return g;
  }      // 379번: 커튼 천(겉지 · 속지)에 매끈한 면 방향 — 밤 천장 등빛에 주름 조각마다 가는 줄이 생기지 않게
  function mkDrape() {
    var d = { p: new Paint(false), pbrSig: '' };
    d.p.mat.polygonOffset = false;
    d.m = mesh(d.p.mat); d.m.castShadow = false; d.m.receiveShadow = true; d.p.mat.userData.redamCloth = 1;      // 빛 장부 D3: 겉지는 해 그림자 지도에서 빠짐 — 천을 지나는 곧은 빛은 창 투과 지도(room3d-light.js ltWinMap)가
    d.f = lines(R3E.foldMat); d.e = lines(R3E.hemMat); d.pn = lines(R3E.pinMat); d.h = lines(R3E.stitchMat); d.id = mesh(idMat(3, true), 3);
    d.f.visible = true;
    d.m.add(d.f, d.e, d.pn, d.h, d.id); d.m.userData.hit = 'curtain'; return d;
  }
  function mkSet() {
    var acv = document.createElement('canvas'); acv.width = 512; acv.height = 2;
    var atex = new R3E.THREE.CanvasTexture(acv); atex.minFilter = atex.magFilter = R3E.THREE.LinearFilter; atex.generateMipmaps = false;
    var shMat = new R3E.THREE.MeshStandardMaterial({ color: new R3E.THREE.Color(R3E.SHEER0), roughness: 0.85, metalness: 0.0, transparent: true, opacity: 0.55, depthWrite: false, side: R3E.THREE.DoubleSide }); R3E.SHMATS.push(shMat);
    var o = { kind: 'set', l: mkDrape(), r: mkDrape(), sh: mesh(shMat), shBase: shMat, shPbrSig: '', shF: lines(R3E.foldMat), shE: lines(R3E.foldMat), shH: mesh(shMat), shHL: lines(R3E.stitchMat), shId: mesh(idMat(3, true), 3), rail: mesh(R3E.railMat), railE: lines(), rail2: mesh(R3E.railMat), rail2E: lines(), zone: mesh(idMat(3), 2), actx: acv.getContext('2d'), atex: atex, asig: '' }; o.rail.castShadow = o.rail.receiveShadow = o.rail2.castShadow = o.rail2.receiveShadow = true;      // 빛 장부 A(문서 #1109): 커튼 레일도 햇빛 그림자를 드리우고 받음(블라인드 위 상자 b.cas는 전부터 켜짐)
    o.sh.layers.set(5); o.shF.layers.set(5); o.shE.layers.set(5); o.shH.layers.set(5); o.shHL.layers.set(5);      // 420번: 바깥 무대 세트 다음 Layer 5 광학 합성
    o.sh.receiveShadow = false; o.sh.castShadow = false; /* 빛 장부 D3: 속지도 해 그림자 지도에서 빠짐 — 점점이 뚫던 그림자(아래 shDep · 434번) 대신 창 투과 지도 */ o.sh.renderOrder = 6; o.shH.visible = false;      // 418·434번: 속지가 바닥 직사광선을 비침 단계대로 약화·차단(자체 그림자 얼룩 방지)
    var shDep = new R3E.THREE.MeshDepthMaterial({ depthPacking: R3E.THREE.RGBADepthPacking, side: R3E.THREE.DoubleSide });
    shDep.userData.uShBlock = { value: 0.85 };
    shDep.customProgramCacheKey = function () { return 'redam_sheer_depth_434'; };
    shDep.onBeforeCompile = function (sh) {
      sh.uniforms.uShBlock = shDep.userData.uShBlock;
      sh.fragmentShader = 'uniform float uShBlock;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n\tif (uShBlock < 0.995) { vec2 bp = mod(floor(gl_FragCoord.xy), 4.0); int bx = int(bp.x), by = int(bp.y); int bi = by * 4 + bx; float thr = (bi==0?0.0:bi==1?8.0:bi==2?2.0:bi==3?10.0:bi==4?12.0:bi==5?4.0:bi==6?14.0:bi==7?6.0:bi==8?3.0:bi==9?11.0:bi==10?1.0:bi==11?9.0:bi==12?15.0:bi==13?7.0:bi==14?13.0:5.0) / 16.0; if (uShBlock <= thr) discard; }');
    };
    o.sh.customDepthMaterial = shDep; o.shDep = shDep;
    o.railE.visible = o.rail2E.visible = false;      // 412번: 3D 프로필 레일은 검은 모형 선 없이 PBR 음영
    o.sh.add(o.shF, o.shE, o.shH, o.shHL, o.shId); o.sh.userData.hit = 'curtain'; o.rail.add(o.railE); o.rail2.add(o.rail2E);
    o.gl = gshAt(1, 1, 0, 0, 1.1); o.gr = gshAt(1, 1, 0, 0, 1.1); o.gs = gshAt(1, 1, 0, 0, 0.6); o.gs2 = gshAt(1, 1, 0, 0, 0.6);
    return o;
  }
  function mkBlind() {
    var b = { kind: 'blind', p: new Paint(false), ps: new Paint(true), pbrSig: '', pbrBandSig: '' };
    b.p.mat.polygonOffset = false; b.ps.mat.polygonOffset = false;
    b.m = mesh(b.p.mat); b.m.castShadow = true; b.m.receiveShadow = true;
    b.f = lines(R3E.foldMat); b.e = lines(R3E.hemMat); b.id = mesh(idMat(3, true), 3);
    b.sm = mesh(b.ps.mat); b.sm.castShadow = true; b.sm.receiveShadow = true;
    b.mat2Base = b.mat2 = new R3E.THREE.MeshStandardMaterial({ color: new R3E.THREE.Color(R3E.BG), roughness: 0.80, metalness: 0.0, transparent: true, opacity: 0.28, depthWrite: false, side: R3E.THREE.DoubleSide });
    b.m2 = mesh(b.mat2); b.m4 = mesh(b.mat2); b.m2.layers.set(5); b.m4.layers.set(5); b.m2.receiveShadow = b.m4.receiveShadow = true; b.m4.renderOrder = 2; b.m2.renderOrder = 3; b.band = false;      // 420번: 콤비 쉬어 띠 Layer 5
    b.tpMat = new R3E.THREE.MeshStandardMaterial({ color: 0xf4efe7, roughness: 0.92, metalness: 0.0, side: R3E.THREE.DoubleSide });
    b.tp = mesh(b.tpMat); b.tp.castShadow = true; b.tp.receiveShadow = true; b.tp.visible = false;
    b.hit = mesh(new R3E.THREE.MeshBasicMaterial({ visible: false, side: R3E.THREE.DoubleSide })); b.hit.userData.hit = 'curtain';
    b.ov = mesh(new R3E.THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false })); b.ov.renderOrder = 3; b.ov.position.z = 0.0006;
    b.botBar = mesh(R3E.railMat); b.botBar.castShadow = true; b.botBar.receiveShadow = true; b.botBar.visible = false;      // 412번: 콤비·롤 입체 하단 바
    b.cord = mesh(R3E.cordMat); b.cord.userData.noSun = true; b.cord.raycast = function () {}; b.cord.visible = false;      // 412번: 우측 조절 줄
    b.shM = mesh(R3E.roofSh ? R3E.roofSh.material : new R3E.THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: R3E.THREE.DoubleSide })); b.shM.castShadow = true; b.shM.receiveShadow = false; b.shM.renderOrder = -1; b.shM.raycast = function () {}; b.shM.visible = false;      // 432번: 콤비 단일 그림자 차광 판(앞·뒷장 Z 간격 역전 차단)
    b.m.add(b.f, b.e, b.id, b.sm, b.m4, b.m2, b.tp, b.ov, b.hit, b.botBar, b.cord, b.shM);
    b.cas = mesh(R3E.railMat); b.cas.castShadow = true; b.cas.receiveShadow = true; b.casE = lines(); b.casE.visible = false; b.cas.add(b.casE); b.zone = mesh(idMat(3), 2); return b;
  }
  // 레일 자리(벽에서 떨어진 거리) — 커튼박스가 있으면 그 앞뒤 폭 안에 들어간다. 폭이 좁으면 두 줄이 서로 붙는다
  function railZ(i) {
    var b = R3E.bx(i), zd, zs, m;
    if (!b.on) return { s: R3E.ZS, d: R3E.ZD };
    if (kindNow() === 'double') {
      if (b.d >= 0.15) { zd = Math.min(R3E.ZD, b.d - 0.045); zs = Math.max(0.035, Math.min(R3E.ZS, zd - 0.06)); }
      else {      // 404번: 좁은 커튼박스(6~15 cm)에서도 뒷벽·샷시(1.3 cm)와 앞턱(b.d) 사이를 안전하게 분배
        zs = clamp(b.d * 0.30, 0.024, R3E.ZS);
        zd = Math.min(R3E.ZD, Math.max(zs + 0.022, b.d * 0.68));
        if (zd > b.d - 0.012) { zd = Math.max(0.032, b.d - 0.012); zs = Math.max(0.020, Math.min(zs, zd - 0.016)); }
      }
      return { s: zs, d: Math.max(zd, zs + 0.016) };
    }
    m = clamp(b.d / 2, Math.min(0.035, b.d * 0.55), R3E.ZD); return { s: m, d: m };
  }
  // 결정 #694(AI 할 일 #274 커튼 셈): 손대기 전 폭 수 = 견적 셈(Pricing.autoPok) — 2배 주름 · 레일 · 겉지(없으면 속지) 원단, 원단 없으면 소폭 150 cm. 최소 2폭
  function pokAuto(cw, len) {
    var PR = window.Pricing, w = Math.round(cw * 1000) / 10;      // 가로를 0.1 cm로 — 3.0 m가 300.0000001 cm로 한 폭 더 세지 않게
    if (!PR || !PR.autoPok) return Math.max(2, Math.ceil(cw / 0.75 - 0.001));
    var n = PR.autoPok({ width: w, height: R3E.POKH || Math.round(len * 100), pleat: R3E.POKPLEAT || '2.0', installType: 'rail', floorGap: 0, leadBand: !!R3E.C.dlead }      /* 451번: 견적 품목의 주름 배수(없으면 2배) */, R3E.POKFAB || { calcType: 'yard', specCm: 150 });
    return Math.max(2, n || 0);
  }
  function CB(g) {      // 커튼 한 벌의 자리 — g: 묶음(없으면 고른 묶음)
    if (!(typeof g === 'object' && g)) g = selG();
    var i = g.wall, key = gkey(g), u = span(g), z = R3E.C.sz[key] || R3E.NOSZ, bxi = R3E.bx(i), hasBox = bxi.on, rz = railZ(i), maxW = u.hi - u.lo, L = maxW;
    var small = u.sill >= 0.4 && u.top - u.sill < 1.6;
    // 다는 높이(hang): 커튼박스가 있으면 박스 안 천장, 없으면 천장 … 창틀 위 사이 어디든 / 아랫단(botY): 바닥에서 1 cm가 기본, 창 아래까지 올릴 수 있다
    var ceilY = R3E.R.H + (hasBox ? bxi.h * bxi.k : 0), frameY = Math.min(R3E.R.H, u.top + 0.15), floorY = 0.01, sillY = Math.max(floorY, u.sill - 0.1), botMax = Math.max(u.sill, 0.1);
    // 266번(결정 #414): 기장 — '바닥까지'(바닥 위 gap, 처음 1 cm) · '창 아래'(창 아래로 below만큼, 처음 20 cm). 창이 바닥에서 30 cm 안이면(바닥까지 오는 창 · 베란다 창) '바닥까지'만
    var sillOK = u.sill >= 0.3, hem, gap = null, below = null, botY;
    if (z.hem === 'win' && sillOK) { hem = 'win'; below = clamp(z.below == null ? 0.1 : z.below, 0, u.sill); botY = u.sill - below; }      // 458번(결정 #751): 창 아래 처음 10cm(전에는 20cm)
    else if (z.hem || z.bot == null) { hem = 'floor'; gap = clamp(z.gap == null ? 0.01 : z.gap, 0, botMax); botY = gap; }
    else { botY = clamp(z.bot, 0, botMax); hem = sillOK && botY >= 0.1 ? 'win' : 'floor'; }      // 266번 전에 저장한 입체 방(아랫단 높이만 있음) — 그 자리 그대로
    if (sillOK && below == null) below = u.sill - botY;
    if (gap == null) gap = botY;
    var hang = hasBox ? ceilY : z.top == null ? ceilY : clamp(z.top, Math.min(R3E.R.H, u.top + 0.05), R3E.R.H);      // 266번: 손대기 전에는 늘 천장에서(박스가 있으면 박스 안) — 266번 전의 '작은 창은 창틀 위에서'는 뺌(기본은 벽에서 벽 · 바닥까지, 결정 #414). 창틀 위로는 위 손잡이로
    var topY = hang - 0.03;
    // 266번(결정 #414): 가로 — '벽에서 벽'(처음 값 · 박스가 벽보다 짧으면 박스 끝에서 끝) · '창 기준'(창 왼쪽 ml · 오른쪽 mr, 처음 25 cm씩 · 옆 창 · 벽 끝까지) · '직접'(가로 w · 가운데 cx)
    var minW = Math.min(u.w, maxW), recW = clamp(u.w + 0.5, minW, maxW), mlMax = Math.max(0, u.a - u.lo), mrMax = Math.max(0, u.hi - u.b);
    var mode = z.mode || (z.w != null && !z.full ? 'free' : 'wall'), cw, cx, ml, mr;      // 266번 전에 저장한 입체 방: 가로를 손댔으면 '직접', 아니면 '벽에서 벽'
    if (mode === 'win') { ml = clamp(z.ml == null ? 0.25 : z.ml, 0, mlMax); mr = clamp(z.mr == null ? 0.25 : z.mr, 0, mrMax); cw = u.w + ml + mr; cx = u.a - ml + cw / 2; }
    else if (mode === 'free') { cw = clamp(z.w == null ? recW : z.w, minW, maxW); cx = clamp(z.cx == null ? u.cx : z.cx, u.lo + cw / 2, u.hi - cw / 2); }
    else { cw = maxW; cx = (u.lo + u.hi) / 2; }
    if (mode !== 'win') { ml = Math.max(0, u.a - (cx - cw / 2)); mr = Math.max(0, cx + cw / 2 - u.b); }
    var full = cw >= maxW - 0.0005;
    var nabi = R3E.C.pleat === 'nabi', need = pokAuto(cw, hang - botY);      // 결정 #694: 견적 셈(창이 여럿 · 원단 없을 때도). 전에는 '가로 75 cm마다 한 폭'                    // 나비 주름은 2배 주름 — 소폭(1.5 m)으로 가로의 2배가 안 되면 못 만든다: 3.0 m 4폭, 3.6 m 5폭
    var base = z.pok != null ? z.pok : (R3E.POKQ > 0 && key === R3E.POKQK ? R3E.POKQ : need);      // 451번: 크기 칸이 비었어도(처음 자리로 등) 견적 폭수가 있으면 그것      // 370번: 손대기 전 폭 수는 주름과 상관없이 가로 × 2 ÷ 1.5 m 올림 — 견적 앱 2.0배와 같다(결정 #398 · 글 #596, 전에는 일반 주름만 반올림이라 한 폭 적은 가로가 있었음)                              // 손대기 전: 가로 75 cm마다 한 폭 (3.0 m 4폭 · 3.6 m 5폭 · 4.5 m 6폭)
    var cover = Math.max(2, Math.ceil(cw * 1.5 / 1.5 - 0.001));                                        // 일반 주름으로 만들어 주는 가장 적은 배수는 1.5배(결정 #398 — 바람은 2배, 가격 때문에 1.5배를 고르는 손님이 꽤 있고 작은 방은 1.5배도 많이 한다): 3.0 m 3폭, 3.6 m · 4.0 m 4폭, 4.5 m 5폭부터 (결정 #146과 같다)
    var od = R3E.C.openDir === 'left' || R3E.C.openDir === 'right' ? R3E.C.openDir : 'both', one = od !== 'both';      // 396번: 한 장 커튼(왼쪽 · 오른쪽으로 모음)
    var minPok = 1 + (R3E.FIN && R3E.FIN.fit ? 1 : 0), pok = Math.max(base, minPok), n = pok * (one ? 6 : 3);      // 370·396번: 폭수는 최저 배수보다 적게도 직접 조절 가능(최소 1폭), 주름은 폭당 6개(한 장 2폭 = 12개 · 양쪽 한 자락 = 3개×폭)
    var dmin = one ? clamp(pok * (nabi ? 0.125 : 0.11), 0.12, cw * 0.55) : clamp(pok / 2 * (nabi ? 0.125 : 0.11), 0.1, cw * 0.3);
    var dw = dmin + ((one ? cw : cw / 2) - dmin) * (1 - R3E.C.open);      // 걷었을 때 모이는 폭도 폭수를 따라간다
    var cloth = 1.5 / 6, lam = dw / n;                                                                  // 주름 하나에 드는 천 · 주름 하나의 폭
    var A0 = clamp(0.25 * Math.sqrt(Math.max(0, cloth * cloth - lam * lam)), 0.008, 0.045);             // 천이 남는 만큼 앞뒤로 굽이친다
    var smin = one ? clamp(cw * 0.11, 0.10, cw * 0.50) : clamp(cw * 0.055, 0.08, cw * 0.3);
    var sdw = smin + ((one ? cw : cw / 2) - smin) * (1 - R3E.C.sopen);      // 19판·396번: 속지 자락의 폭
    return { key: key, wall: i, openDir: od, one: one, smin: smin, sdw: sdw, cw: cw, cx: cx, topY: topY, botY: botY, hang: hang, len: hang - botY, h: topY - botY, cy: (topY + botY) / 2, dw: dw, dmin: dmin, full: full, pok: pok, minPok: minPok, n: n, A: A0, ns: Math.max(6, Math.round(cw * 8)),      // ns: 속커튼은 가로의 2배 · len: 다는 높이에서 아랫단까지(커튼 길이)
      uw: u.w, ucx: u.cx, lo: u.lo, hi: u.hi, usill: u.sill, utop: u.top, L: L, zs: rz.s, zd: rz.d, minW: minW, maxW: maxW, recW: recW, ceilY: ceilY, frameY: frameY, floorY: floorY, sillY: sillY, botMax: botMax, hasBox: hasBox,
      mode: mode, ml: ml, mr: mr, mlMax: mlMax, mrMax: mrMax, ua: u.a, ub: u.b, hem: hem, gap: gap, below: below, sillOK: sillOK };      // 266번
  }
  function szOf(key) { return R3E.C.sz[key] || (R3E.C.sz[key] = {}); }
  function seedCur(g, w, h) {      // 266번: 앱 품목의 가로 · 높이가 처음 크기(그림과 견적이 같은 숫자에서 시작) — 크기 칸만 새로(폭수 · 위 손잡이로 옮긴 다는 높이는 그대로)
    var z = szOf(gkey(g)), u, m, y;
    ['mode', 'ml', 'mr', 'w', 'cx', 'full', 'hem', 'gap', 'below', 'bot'].forEach(function (k) { delete z[k]; });
    u = CB(g); m = w ? (w - u.uw) / 2 : 0;
    if (!w) { }      // 가로: 벽(박스) 끝에서 끝이면 '벽에서 벽', 창보다 양옆이 같게 넓으면 '창 기준'(양옆 반씩 — 1 cm가 남으면 오른쪽에), 아니면 '직접'
    else if (w >= u.maxW - 0.005) { z.mode = 'wall'; z.full = true; }
    else if (m >= -0.005 && m <= Math.min(u.mlMax, u.mrMax) + 0.005) { z.mode = 'win'; z.ml = Math.max(0, Math.floor(m * 100 + 1e-6) / 100); z.mr = Math.max(0, Math.round((2 * m - z.ml) * 100) / 100); }
    else { z.mode = 'free'; z.w = clamp(w, u.minW, u.maxW); z.full = false; }
    if (h) {      // 높이: 다는 곳에서 바닥 위 10 cm 안까지 내려오면 '바닥까지', 그보다 짧으면 '창 아래 ○ cm'(창이 바닥에서 30 cm 안이면 바닥에서 뜬 채로)
      z.hem = 'floor'; u = CB(g); y = u.hang - h;
      if (u.sillOK && y >= 0.1) { z.hem = 'win'; z.below = clamp(u.usill - y, 0, u.usill); }
      else z.gap = clamp(y, 0, u.botMax);
    }
    u = CB(g); m = { w: w ? cm(u.cw) - Math.round(w * 100) : 0, h: h ? cm(u.len) - Math.round(h * 100) : 0 };      // 품목 크기를 그릴 수 없을 때(창보다 좁거나 · 창을 다 못 덮거나 · 천장보다 긴 길이) — 그린 크기와의 차이를 처음부터 세어 둔다: 완료하면 견적이 장에 보이는 숫자가 된다
    if (m.w || m.h) R3E.DELTA.cur = m; else delete R3E.DELTA.cur;
  }
  // 블라인드가 걸리는 자리 — 창마다 한 장. 창을 조금 덮되 옆 창과 붙어 있으면 그쪽은 덮지 않는다. 커튼박스가 있고 앞뒤 폭이 넉넉하면 박스 안에서 내려온다(창틀에 달 수도 있다 — C.bat). 폭이 좁으면 창틀에만
  function BB(j) {
    if (j == null || !R3E.WINS[j]) j = R3E.WINS[R3E.S.wsel] ? R3E.S.wsel : 0;
    var w = R3E.WINS[j], z = R3E.C.bl[j] || R3E.NOSZ, L = wlen(w.wall), bw = R3E.bx(w.wall), K = R3E.BK[bkNow()], fits = bw.on && bw.d >= K.box - 0.0005, inBox = fits && R3E.C.bat !== 'win', pad = 0.1, gl = Infinity, gr = Infinity;      // 434번: 창에 맞춤(창틀·천장·커튼박스 모두) 블라인드 좌우 10cm 여유
    R3E.WINS.forEach(function (o) { if (o === w || o.wall !== w.wall) return; if (o.x < w.x) gl = Math.min(gl, (w.x - w.w / 2) - (o.x + o.w / 2)); else gr = Math.min(gr, (o.x - o.w / 2) - (w.x + w.w / 2)); });
    var sgB = inBox ? boxSeg(w.wall) : { a: -L / 2, b: L / 2 }, mxL = Math.max(0, Math.min(gl / 2, w.x - w.w / 2 - sgB.a)), mxR = Math.max(0, Math.min(gr / 2, sgB.b - (w.x + w.w / 2)));      // 435번: 맞붙은 연창 만나는 자리는 여유 0cm(중간 창 숫자 1cm 손실 제거)
    var el = Math.min(pad, mxL), er = Math.min(pad, mxR), recW = w.w + el + er, minW = w.w, maxW = w.w + mxL + mxR, ex, adjL = gl < 0.015, adjR = gr < 0.015;
    if (z.w != null) { ex = clamp(z.w, minW, maxW) - w.w; el = Math.min(ex / 2, mxL); er = Math.min(ex - el, mxR); el = Math.min(ex - er, mxL); }      // 손댄 가로 — 창 가운데에서 양옆으로, 막힌 쪽이 있으면 남는 만큼 반대쪽으로
    var a = w.x - w.w / 2 - el, b = w.x + w.w / 2 + er;
    var onCeil = !bw.on && R3E.C.bat === 'ceil';      // 417번: 커튼박스 없을 때 천장 직부 선택
    var hang = inBox ? R3E.R.H + bw.h * bw.k : onCeil ? R3E.R.H - 0.005 : Math.min(R3E.R.H - 0.01, w.top + 0.12), top = hang - K.cas[0] - (inBox ? 0.01 : 0), botMax = Math.max(w.sill, 0.1);      // hang: 다는 높이(박스 안 천장 · 천장 직부 · 창틀 위)
    var bot = z.bot == null ? Math.max(0.01, w.sill - 0.1) : clamp(z.bot, 0, botMax), full = top - bot, minH = 0.12;      // 458번(결정 #751): 손대기 전 아랫단은 창 아래 10cm(전에는 4cm) — 바닥 위 1cm까지
    var h = minH + (full - minH) * (1 - R3E.C.open);
    var pj = w.pi !== undefined ? w.pi : j, blc0 = pj != null ? R3E.BLC[pj] : null, wcu = null, cu = null, bsum = 0; /* 299번: 창에 달린 폰 창 번호로 찾음(창을 지워도 제 창) · 번호를 모르는 옛 방은 차례대로 */      // 438번: 폰에서 나눈 창 — 이음매(샷시 중앙) 자리. wcu: 창 가운데에서 · cu: 블라인드 가운데에서(m)
    if (blc0 && Array.isArray(blc0.w) && blc0.w.length >= 2) { blc0.w.forEach(function (q) { bsum += q; }); if (Math.abs(bsum - w.w) <= 0.011) { wcu = []; bsum = -w.w / 2; for (var bi = 0; bi < blc0.w.length - 1; bi++) { bsum += blc0.w[bi]; wcu.push(bsum); } cu = wcu.map(function (c) { return c + w.x - (a + b) / 2; }); } }      // 창 가로를 고쳐 합이 안 맞으면 한 장(견적도 한 장으로 돌아감 — 435번)
    var zo = Math.max(R3E.ZB, K.cas[1] / 2 + (onCeil ? 0.012 : 0.004));      // 437번(AI 할 일 #297): 커튼박스 안 · 창틀 · 천장 모두 위 상자 뒷면을 벽에서 4 mm(천장 직부는 몰딩 1.2 cm 앞) — 박스 한가운데에 띄우지 않음(실제 시공, 사장님 12-11)
    if (w.sill >= 0.3 && bot < w.sill - 0.001) zo = Math.max(zo, 0.026 + 0.004 + (R3E.SLAT[bkNow()] ? slatMm(bkNow()) / 2000 : K.band ? R3E.CGAP : 0.008));      // 437번: 창대석(벽에서 2.6 cm 돌출) 앞을 지나 내려오면 날개 · 뒷장 · 하단 바가 4 mm 띄워 지나가게
    return { j: j, w: b - a, cx: (a + b) / 2, wx: w.x, top: top, bot: bot, hang: hang, len: hang - bot, full: full, minH: minH, h: h, y: top - h, zo: zo, wcu: wcu, cu: cu, sides: cu ? blc0.side || null : null, ch: K.cas[0], cd: K.cas[1], inBox: inBox, onCeil: onCeil, fits: fits, wall: w.wall, minW: minW, maxW: maxW, recW: recW, botMax: botMax, adjL: adjL, adjR: adjR };
  }
  function blOf(j) { return R3E.C.bl[j] || (R3E.C.bl[j] = {}); }
  function sWaveOn() { try { return RedamStore.get('redam_sheer_wave_v1') === 'show'; } catch (e) { return false; } }      // 374번(결정 #594): 설정 칸 '마무리 속커튼 주름' — 기본은 나비주름만(줄 숨김)
  function bakeOn() { try { return RedamStore.get('redam_room3d_drape_v2') === 'baked'; } catch (e) { return false; } }      // 382번(결정 #621): 설정에서 '구운 주름 (블렌더)'을 골랐을 때만 구운 표를 씀(기본은 새 입체 주름)
  function procOn() { return !bakeOn(); }      // 382번: 기본은 새 입체 주름 + 실제 빛 경로 연동
  function bakeLoad() {      // 표 그림 받기 — 한 번만. 칸 하나 = 16비트 값(빨강 · 초록), 줄 = 표(주름 · 천 · 모임) × 값(가로 · 앞뒤 · 그늘) × 깊이
    if (R3E.BAKE.tab || R3E.BAKE.ask > Date.now()) return; R3E.BAKE.ask = Infinity;      // 못 받으면 30초 뒤에야 다시 · 표가 틀리면 다시 안 받음(그림체로)
    var im = new Image();
    im.onload = function () {
      try {
        var W = im.width, Hh = im.height, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
        var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); var px = g.getImageData(0, 0, W, Hh).data, D = R3E.BAKE.D.length, N = D * W, tab = {}, ti = 0;
        var keys = []; ['wave', 'nabi'].forEach(function (m) { ['linen', 'black'].forEach(function (cl) { R3E.BAKE.R.forEach(function (r) { keys.push(m + '|' + cl + '|' + r.toFixed(2)); }); }); });
        if (Hh >= (keys.length + 2 * R3E.BAKE.R.length) * 3 * D) ['chiffon', 'thick'].forEach(function (cl) { R3E.BAKE.R.forEach(function (r) { keys.push('nabi|' + cl + '|' + r.toFixed(2)); }); });      // #196: v3 표 — 속지(나비) 라벨 무게 둘(쉬폰 · 도톰) × 모임 다섯
        if (Hh >= (keys.length + 4 * R3E.BAKE.R.length) * 3 * D) ['linen', 'black', 'chiffon', 'thick'].forEach(function (cl) { R3E.BAKE.R.forEach(function (r) { keys.push('nabi|' + cl + '|' + r.toFixed(2) + '|mem'); }); });      // #196 v4: 형상기억 넣기용 나비 표(반듯하게 떨어지는 전 모양 · 사장님 12-04 밤)
        keys.forEach(function (key) {
          var t = { xn: new Float32Array(N), z: new Float32Array(N), ao: new Float32Array(N) }, f, i, o;
          for (f = 0; f < 3; f++) for (i = 0; i < N; i++) { o = ((ti * 3 + f) * N + i) * 4; (f === 0 ? t.xn : f === 1 ? t.z : t.ao)[i] = ((px[o] << 8 | px[o + 1]) - 32768) / (f === 1 ? 10000 : 1000); }
          tab[key] = t; ti++;
        });
        if (ti * 3 * D !== Hh || W !== R3E.BAKE.pleats * R3E.BAKE.per + 1) throw new Error('표 크기가 다름');
        R3E.BAKE.tab = tab; if (R3E.ALIVE) { R3E.layout(); paintRoom(false); }
      } catch (e) { R3E.BAKE.tab = null; }
    };
    im.onerror = function () { R3E.BAKE.ask = Date.now() + 30000; };
    im.src = R3E.BAKE.url;
  }
  var _procBuf = { kCap: 0, vCap: 0, lamQ: null, rQ: null, abQ: null, bQ: null, uTopQ: null, uPinQ: null, xArr: null, zArr: null, aoArr: null };      // 503번(4층): 커튼 끌기 임시 배열 재사용 풀
  function _ensureProcBuf(kLen, vLen) {
    if (_procBuf.kCap < kLen) {
      _procBuf.kCap = kLen;
      _procBuf.lamQ = new Float64Array(kLen); _procBuf.rQ = new Float64Array(kLen); _procBuf.abQ = new Float64Array(kLen);
      _procBuf.bQ = new Float64Array(kLen); _procBuf.uTopQ = new Float64Array(kLen); _procBuf.uPinQ = new Float64Array(kLen);
      _procBuf.xArr = new Float64Array(kLen); _procBuf.zArr = new Float64Array(kLen);
    }
    if (_procBuf.vCap < vLen) { _procBuf.vCap = vLen; _procBuf.aoArr = new Float32Array(vLen); }
    return _procBuf;
  }
  function procCurtain(w, h, n, mode, dir, hem, isSheer, k0, runs, reuseGeo, skipEdge) {      // 382·388·503번(4층): 계산 입체 커튼 + 버퍼 제자리 재사용
    var m = mode === 'nabi' ? 'nabi' : 'wave', isNabi = m === 'nabi';
    var mem = memNow(isSheer ? 's' : 'd'), lead = leadAmt(isSheer ? 's' : 'd');
    var cloth = isSheer ? shCloth() : (R3E.LAYER.drape && R3E.LAYER.drape.blackout === 'full' ? 'black' : 'linen');
    n = Math.max(1, Math.round(n));
    var L = 0.25, lam = w / n;
    var hasRuns = !!(runs && runs.length === n + 1);
    var runX = new Float64Array(n + 1), lamArr = new Float64Array(n), lamNode = new Float64Array(n + 1), lamMax = lam;
    for (var rk = 0; rk <= n; rk++) runX[rk] = hasRuns ? runs[rk] : (w * rk / n);
    for (var rl = 0; rl < n; rl++) { lamArr[rl] = Math.max(0.004, runX[rl + 1] - runX[rl]); if (lamArr[rl] > lamMax) lamMax = lamArr[rl]; }
    lamNode[0] = lamArr[0]; lamNode[n] = lamArr[n - 1];
    for (var rn = 1; rn < n; rn++) lamNode[rn] = 0.5 * (lamArr[rn - 1] + lamArr[rn]);
    var PIN = Math.min(0.092, h * 0.16);      // 심지 높이 9.2 cm(바택 집은 자리 — 아주 짧은 창에서도 순서가 뒤집히지 않게 비율로 나눔)
    var baseD = R3E.CURT_FAST
      ? [0, PIN * 0.5, PIN, PIN + 0.05, PIN + 0.16, 0.50, 1.05, 1.72, 2.40]
      : [0, PIN * 0.20, PIN * 0.44, PIN * 0.72, PIN, PIN + 0.015, PIN + 0.036, PIN + 0.065, PIN + 0.105, PIN + 0.16, PIN + 0.23, 0.40, 0.56, 0.78, 1.05, 1.38, 1.72, 2.08, 2.40];
    var topLim = Math.min(0.40, h * 0.45);
    var ds = baseD.map(function (db) { return db <= topLim ? db : topLim + (db - topLim) * (h - topLim) / Math.max(0.05, 2.40 - topLim); }).filter(function (d) { return d <= h + 1e-5; });
    if (ds[ds.length - 1] < h - 1e-4) ds.push(h);
    var hr = -1;
    if (hem && h > hem + 0.25) { var dh = h - hem; for (hr = 0; hr < ds.length && ds[hr] < dh; hr++); ds.splice(hr, 0, dh, dh); }
    var last = ds.length - 1, P = R3E.CURT_FAST ? (isNabi ? 10 : 8) : (isNabi ? 24 : 18), K = n * P, vCount = (last + 1) * (K + 1);

    // 형상기억 빼기: 아래로 갈수록 깊이가 풀리고 주름 뭉침 · 퍼짐이 자연스럽게 생김
    var relMap = { black: 0.50, linen: 0.38, thick: 0.34, chiffon: 0.28 };
    var irrMap = { black: 0.85, linen: 1.00, thick: 0.95, chiffon: 1.05 };
    var relAmt = mem ? 0 : (relMap[cloth] || 0.38) * (1 - 0.50 * lead);
    var irrAmt = mem ? 0.025 : (irrMap[cloth] || 0.95) * (1 - 0.50 * lead);
    var seed = isSheer ? 23 : (dir > 0 ? 11 : 17);

    // 나비주름은 집은 자리(u = 0) 주변을 2.3배 촘촘하게 배치
    var uTab = new Float64Array(P + 1);
    for (var qi = 0; qi <= P; qi++) {
      var s = (qi / P) * 2 - 1;
      uTab[qi] = isNabi ? 0.5 * (0.42 * s + 0.58 * s * s * s) : 0.5 * s;
    }

    // 388·503번: 각 열(q)의 국소 주름 폭 · 깊이 · 둥글기 미리 셈(재사용 풀 사용)
    var sb = _ensureProcBuf(K + 1, vCount);
    var lamQ = sb.lamQ, rQ = sb.rQ, abQ = sb.abQ, bQ = sb.bQ, uTopQ = sb.uTopQ, uPinQ = sb.uPinQ;
    for (var q0 = 0; q0 <= K; q0++) {
      var kk0 = Math.min(n - 1, Math.floor(q0 / P)), u0 = uTab[q0 - kk0 * P], lC = lamArr[kk0], lE = u0 < 0 ? lamNode[kk0] : lamNode[kk0 + 1], tt0 = Math.abs(u0) * 2;
      var lq = lC + (lE - lC) * (tt0 * tt0 * (3 - 2 * tt0)), rq = clamp(lq / L, 0.08, 0.92);
      var ag = clamp(0.245 * Math.sqrt(Math.max(0, L * L - lq * lq)), 0.026, 0.056);
      lamQ[q0] = lq; rQ[q0] = rq; abQ[q0] = isSheer ? ag * 0.78 : ag; bQ[q0] = clamp(0.28 + 0.26 * (1 - rq), 0.25, 0.50);
      uTopQ[q0] = Math.min(0.0135, lq * 0.155) / Math.max(1e-4, lq); uPinQ[q0] = Math.min(0.0038, lq * 0.048) / Math.max(1e-4, lq);
    }

    var curSig = last + '|' + K + '|' + (dir >= 0 ? 1 : -1) + '|' + (isSheer ? 1 : 0);
    var colStride = isSheer ? 4 : 3;
    var canReuse = !!(reuseGeo && reuseGeo.userData && reuseGeo.userData._curSig === curSig && reuseGeo.attributes && reuseGeo.attributes.position && reuseGeo.attributes.position.count === vCount && reuseGeo.attributes.uv && reuseGeo.attributes.aFoldAO && reuseGeo.attributes.color && reuseGeo.index);
    var pos = canReuse ? reuseGeo.attributes.position.array : new Float32Array(vCount * 3);
    var uv = canReuse ? reuseGeo.attributes.uv.array : new Float32Array(vCount * 2);
    var col = canReuse ? reuseGeo.attributes.color.array : new Float32Array(vCount * colStride);
    var foldAO = canReuse ? reuseGeo.attributes.aFoldAO.array : new Float32Array(vCount);

    for (var ri = 0; ri <= last; ri++) {
      var d = ds[ri], y = h / 2 - d;
      var tTop = clamp(1 - d / Math.max(1e-4, PIN), 0, 1), tTopPow = Math.pow(tTop, 1.2);
      var tTrans = isNabi ? sm01((d - PIN) / 0.27) : 1;                          // 바택(9.2 cm) → 36 cm 부채꼴 확장
      var tTransPow = Math.pow(tTrans, 0.85);
      var cleftFade = isNabi ? (1 - sm01((d - PIN) / 0.105)) : 0;                // 두 날개 사이 홈이 바택 아래 10.5 cm 안에 매끄럽게 합쳐짐
      var wd = isNabi ? sm01((d - 0.14) / 0.78) : (0.52 + 0.48 * sm01(d / 0.75));
      var rowMul = (1 - relAmt * wd) * (!mem && !isNabi ? (0.68 + 0.18 * (1 - wd)) : 1);

      var rowOff = ri * (K + 1);
      var pleatRefM = Math.max(lamMax, isNabi ? 0.24 : 0.20), uvY = (y + h / 2) / 0.10;
      for (var q = 0; q <= K; q++) {
        var kk = Math.min(n - 1, Math.floor(q / P));
        var u = uTab[q - kk * P], theta = 2 * Math.PI * u, uGlobal = kk + 0.5 + u;
        var lq2 = lamQ[q], rq2 = rQ[q], ab = abQ[q], A_row = ab * rowMul, lK = lamArr[kk];
        var edgeMask = sm01((Math.min(uGlobal, n - uGlobal) - 0.45) / 1.0);
        var irrW = irrAmt * wd * edgeMask;
        var nAmp = 0, nSh = 0;
        if (irrW > 0.001) {
          nAmp = 0.65 * fnoise(uGlobal * 0.68 + d * 0.10 + (k0 || 0), seed) + 0.35 * fnoise(uGlobal * 0.32 + 2.1, seed + 5);
          nSh = 0.65 * fnoise(uGlobal * 0.55 + d * 0.08 + (k0 || 0), seed + 13) + 0.35 * fnoise(uGlobal * 0.28 + 4.3, seed + 19);
        }
        var ampK = clamp(1 + 0.72 * nAmp * irrW, 0.18, 1.55);

        // 반원통 S-웨이브 단면 (각 주름의 실제 레일 자리 runX[kk] 기준)
        var xPleat = runX[kk] + (u + 0.5) * lK;
        var xw = xPleat + lK * bQ[q] * Math.sin(2 * theta) / (4 * Math.PI);
        var zw = A_row * ampK * Math.cos(theta);
        var xLoc = xw, zLoc = zw;
        if (isNabi && tTrans < 0.999) {
          var uW = uPinQ[q] + (uTopQ[q] - uPinQ[q]) * tTopPow, sig = Math.max(0.016, uW * 0.70);
          var zTip = ab * 0.94, flatDepth = ab * (0.14 + 0.64 * clamp(1 - rq2, 0, 1)), pinchPull = (0.45 + 0.35 * (1 - tTop)) * (1 - 0.45 * clamp(1 - rq2, 0, 1));
          var e1 = (u + uW) / sig, e2 = (u - uW) / sig, e3 = u / Math.max(0.008, uW * 0.42);
          var lw = Math.exp(-(e1 * e1)), rw = Math.exp(-(e2 * e2));
          var twoWings = Math.max(0, Math.min(1, lw + rw) - 0.35 * Math.exp(-(e3 * e3)) * (0.45 + 0.55 * tTop));
          var fanW = Math.max(0.032, uPinQ[q] * 1.45 + (0.20 - uPinQ[q] * 1.45) * tTransPow), e4 = u / fanW, e5 = u * 4.0;
          var singleRidge = Math.exp(-(e4 * e4));
          var wingProfile = singleRidge + (twoWings - singleRidge) * cleftFade;
          var flatZ = -flatDepth * (0.30 + 0.70 * 0.5 * (1 - Math.cos(theta)));
          var zHead = flatZ + (zTip - flatZ) * wingProfile;
          var xHead = xPleat - lK * pinchPull * 0.095 * Math.sin(2 * Math.PI * u) * Math.exp(-(e5 * e5));
          xLoc = xHead + (xw - xHead) * tTrans; zLoc = zHead + (zw - zHead) * tTrans;
        }
        var xShift = 0.28 * lq2 * nSh * irrW;
        var x = dir * (xLoc + xShift);
        var vi = rowOff + q;
        pos[vi * 3] = x; pos[vi * 3 + 1] = y; pos[vi * 3 + 2] = zLoc;
        uv[vi * 2] = (uGlobal * pleatRefM) / 0.10; uv[vi * 2 + 1] = uvY;      /* 403번: 여닫아도 안 늘어나는 10cm 물리 타일 UV */
      }

      // 가로가 뒤로 되돌아가지 않게 펴서 주름 마루 칼날 · 흰 점을 막음 (388번: 뭉친 주름이 불어나지 않게 국소 주름 폭 기준)
      var o0 = rowOff * 3, a0 = pos[o0] * dir, a1 = pos[o0 + K * 3] * dir, mx = a0;
      for (var q2 = 1; q2 <= K; q2++) {
        var cx = pos[o0 + q2 * 3] * dir, mn = 0.16 * lamArr[Math.min(n - 1, Math.floor((q2 - 1) / P))] / P;
        if (cx < mx + mn) cx = mx + mn;
        mx = cx; pos[o0 + q2 * 3] = dir * cx;
      }
      var sc = (a1 - a0) / Math.max(1e-6, mx - a0);
      for (var q3 = 1; q3 <= K; q3++) pos[o0 + q3 * 3] = dir * (a0 + (pos[o0 + q3 * 3] * dir - a0) * sc);
    }

    endFlat(pos, ds, K, P, dir, hasRuns ? Math.min(R3E.ENDF.w, Math.max(0.006, lamArr[0] * 0.55)) : undefined, hasRuns ? Math.min(R3E.ENDF.w, Math.max(0.006, lamArr[n - 1] * 0.55)) : undefined);
    R3E.hemCorner(pos, ds, K, P, cloth);

    if (!isSheer) {      // 404번: 뒤쪽(뒷벽·샷시·속지)은 DZB, 커튼박스 안 앞쪽(앞턱 q.lip)은 DZF 안으로 부드럽게 눌러 벽 관통 차단
      for (var rd3 = 0; rd3 <= last; rd3++) {
        var od3 = rd3 * (K + 1) * 3, dd3 = ds[rd3];
        var boxW = R3E.DZF > 0 ? (dd3 <= R3E.BOX_DROP + 0.04 ? 1 : 1 - sm01((dd3 - (R3E.BOX_DROP + 0.04)) / 0.26)) : 0;
        for (var qd3 = 0; qd3 <= K; qd3++) {
          var zdv = pos[od3 + qd3 * 3 + 2];
          if (zdv < 0) zdv = zSoft(zdv, R3E.DZB);
          else if (boxW > 0.001) { var zc = zSoft(zdv, R3E.DZF); zdv = zdv + (zc - zdv) * boxW; }
          pos[od3 + qd3 * 3 + 2] = zdv;
        }
      }
    } else {
      for (var ri3 = 0; ri3 <= last; ri3++) {
        var zl = 1e9, zh = -1e9, o1 = ri3 * (K + 1) * 3, ds3 = ds[ri3];
        var shBoxW = R3E.SHF > 0 ? (ds3 <= R3E.BOX_DROP + 0.04 ? 1 : 1 - sm01((ds3 - (R3E.BOX_DROP + 0.04)) / 0.22)) : 0;
        for (var qs = 0; qs <= K; qs++) { var zv = pos[o1 + qs * 3 + 2]; if (zv < zl) zl = zv; if (zv > zh) zh = zv; }
        var zk = Math.min(1, R3E.SHZ[0] / Math.max(1e-6, -zl), R3E.SHZ[1] / Math.max(1e-6, zh));
        if (zk < 1) for (var qs2 = 0; qs2 <= K; qs2++) pos[o1 + qs2 * 3 + 2] *= zk;
        for (var qs3 = 0; qs3 <= K; qs3++) {
          var zq = pos[o1 + qs3 * 3 + 2];
          if (zq > 0) {
            zq = zSoft(zq, R3E.SHZ[2]);
            if (shBoxW > 0.001) { var zcs = zSoft(zq, R3E.SHF); zq = zq + (zcs - zq) * shBoxW; }
            pos[o1 + qs3 * 3 + 2] = zq;
          }
        }
      }
    }

    // 기하적 골 차폐(AO): cos(atan(s)) = 1/sqrt(1 + s^2)로 빠르게 셈(여닫을 때 부드럽게)
    var Wwin = R3E.PROC.win * Math.max(lam, lamMax * 0.7), xArr = sb.xArr, zArr = sb.zArr, sg = pos[K * 3] >= pos[0] ? 1 : -1;
    var aoArr = sb.aoArr, aoSum = 0;
    if (R3E.CURT_FAST) {      // 505번(4층): 커튼 끌기 중 주름 AO O(1) 근사(멈춘 뒤 100% 정밀 AO로 복원)
      for (var ra = 0; ra <= last; ra++) {
        var oa = ra * (K + 1);
        for (var qb = 0; qb <= K; qb++) {
          var vidF = oa + qb;
          var abF = Math.max(0.015, abQ[qb]);
          var sky = clamp(0.62 + 0.38 * (pos[vidF * 3 + 2] / abF), 0.18, 1.0);
          aoArr[vidF] = sky; aoSum += sky;
        }
      }
    } else {
      for (var ra = 0; ra <= last; ra++) {
        var oa = ra * (K + 1) * 3;
        for (var qa = 0; qa <= K; qa++) { xArr[qa] = sg * pos[oa + qa * 3]; zArr[qa] = pos[oa + qa * 3 + 2]; }
        for (var qb = 0; qb <= K; qb++) {
          var xq = xArr[qb], zq2 = zArr[qb], sl = 0, sr = 0, dj, dd, t;
          for (dj = qb - 1; dj >= 0; dj -= 2) {
            dd = xq - xArr[dj]; if (dd >= Wwin) break;
            if (zArr[dj] > zq2 && dd > 1e-5) { t = (zArr[dj] - zq2) / dd; if (t > sl) sl = t; }
          }
          for (dj = qb + 1; dj <= K; dj += 2) {
            dd = xArr[dj] - xq; if (dd >= Wwin) break;
            if (zArr[dj] > zq2 && dd > 1e-5) { t = (zArr[dj] - zq2) / dd; if (t > sr) sr = t; }
          }
          var sky = (1 / Math.sqrt(1 + sl * sl) + 1 / Math.sqrt(1 + sr * sr)) * 0.5;
          aoArr[ra * (K + 1) + qb] = sky; aoSum += sky;
        }
      }
    }
    var aoMean = aoSum / vCount, aoS = isSheer ? 0.16 : R3E.PROC.ao, avgTarget = isSheer ? 0.985 : 0.97;
    var normK = avgTarget / Math.max(0.4, 1 - aoS * (1 - aoMean));

    for (var rc = 0; rc <= last; rc++) {
      var dc = ds[rc], topSh = 1 - (isSheer ? 0.025 : R3E.PROC.boxSh) * (1 - sm01(dc / 0.14)), hemK = (hr >= 0 && rc > hr) ? R3E.HEMK : 1;
      for (var qc = 0; qc <= K; qc++) {
        var vid = rc * (K + 1) + qc;
        var sh = clamp((1 - aoS * (1 - aoArr[vid])) * normK, isSheer ? 0.87 : 0.70, 1.03) * topSh * hemK;
        foldAO[vid] = clamp(aoArr[vid] * (isSheer ? 0.90 + 0.10 * topSh : 0.65 + 0.35 * topSh), 0.14, 1.0);
        if (!isSheer) {
          col[vid * 3] = sh; col[vid * 3 + 1] = sh; col[vid * 3 + 2] = sh;
        } else {
          var pa = (rc * (K + 1) + Math.max(0, qc - 1)) * 3, pb = (rc * (K + 1) + Math.min(K, qc + 1)) * 3;
          var ddx = pos[pb] - pos[pa], ddz = pos[pb + 2] - pos[pa + 2];
          var tilt = clamp(Math.abs(ddx) / (Math.hypot(ddx, ddz) || 1), 0.12, 1);
          if (dc <= PIN + 0.002) tilt *= 0.72;
          col[vid * 4] = sh; col[vid * 4 + 1] = sh; col[vid * 4 + 2] = sh; col[vid * 4 + 3] = tilt;
        }
      }
    }

    var geo;
    if (canReuse) {
      geo = reuseGeo;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.uv.needsUpdate = true;
      geo.attributes.aFoldAO.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      geo.boundingSphere = null; geo.boundingBox = null;
    } else {
      var idxLen = last * K * 6, idxArr = vCount <= 65535 ? new Uint16Array(idxLen) : new Uint32Array(idxLen), ip = 0;
      for (var r4 = 0; r4 < last; r4++) for (var q4 = 0; q4 < K; q4++) {
        var a = r4 * (K + 1) + q4, b = a + K + 1;
        if (dir >= 0) { idxArr[ip++] = a; idxArr[ip++] = b; idxArr[ip++] = a + 1; idxArr[ip++] = a + 1; idxArr[ip++] = b; idxArr[ip++] = b + 1; }
        else { idxArr[ip++] = a; idxArr[ip++] = a + 1; idxArr[ip++] = b; idxArr[ip++] = a + 1; idxArr[ip++] = b + 1; idxArr[ip++] = b; }      /* 403번: FrontSide 시 오른쪽 자락 CCW 법선 유지 */
      }
      geo = new R3E.THREE.BufferGeometry();
      geo.setAttribute('position', new R3E.THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(uv, 2));
      geo.setAttribute('aFoldAO', new R3E.THREE.Float32BufferAttribute(foldAO, 1));
      geo.setAttribute('color', new R3E.THREE.Float32BufferAttribute(col, colStride));
      geo.setIndex(new R3E.THREE.BufferAttribute(idxArr, 1));
      geo.userData._curSig = curSig;
    }

    var e = 0.002, edge, fold = [], hemL, p, p1;
    if (isSheer && skipEdge) {      // 503번(4층): PBR 속지는 shE가 숨겨져 있어 외곽 선 생성 생략
      edge = [];
    } else {
      edge = new Float32Array((K * 2 + last * 2) * 6);
      var ep = 0;
      for (var q5 = 0; q5 < K; q5++) { p = q5 * 3; edge[ep++] = pos[p]; edge[ep++] = pos[p + 1]; edge[ep++] = pos[p + 2] + e; edge[ep++] = pos[p + 3]; edge[ep++] = pos[p + 4]; edge[ep++] = pos[p + 5] + e; }
      for (var q5b = 0; q5b < K; q5b++) { p = (last * (K + 1) + q5b) * 3; edge[ep++] = pos[p]; edge[ep++] = pos[p + 1]; edge[ep++] = pos[p + 2] + e; edge[ep++] = pos[p + 3]; edge[ep++] = pos[p + 4]; edge[ep++] = pos[p + 5] + e; }
      for (var rr = 0; rr < last; rr++) { p = (rr * (K + 1)) * 3; p1 = ((rr + 1) * (K + 1)) * 3; edge[ep++] = pos[p]; edge[ep++] = pos[p + 1]; edge[ep++] = pos[p + 2] + e; edge[ep++] = pos[p1]; edge[ep++] = pos[p1 + 1]; edge[ep++] = pos[p1 + 2] + e; }
      for (var rr2 = 0; rr2 < last; rr2++) { p = (rr2 * (K + 1) + K) * 3; p1 = ((rr2 + 1) * (K + 1) + K) * 3; edge[ep++] = pos[p]; edge[ep++] = pos[p + 1]; edge[ep++] = pos[p + 2] + e; edge[ep++] = pos[p1]; edge[ep++] = pos[p1 + 1]; edge[ep++] = pos[p1 + 2] + e; }
    }
    if (hr >= 0) {
      hemL = new Float32Array(K * 6);
      var hp2 = 0;
      for (var q6 = 0; q6 < K; q6++) { p = (hr * (K + 1) + q6) * 3; hemL[hp2++] = pos[p]; hemL[hp2++] = pos[p + 1]; hemL[hp2++] = pos[p + 2] + e; hemL[hp2++] = pos[p + 3]; hemL[hp2++] = pos[p + 4]; hemL[hp2++] = pos[p + 5] + e; }
    } else {
      hemL = [];
    }
    if (!isSheer && !(R3E.LAYER.drape && R3E.LAYER.drape.wide)) {
      for (var ks = n - R3E.BAKE.pleats; ks > 0; ks -= R3E.BAKE.pleats) {
        var qs4 = ks * P;
        for (var r7 = 0; r7 < last; r7++) { p = (r7 * (K + 1) + qs4) * 3; p1 = ((r7 + 1) * (K + 1) + qs4) * 3; fold.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); }
      }
    }
    return { geo: geo, edge: edge, fold: fold, pin: [], hem: hemL, hemGeo: null, baked: isSheer, reused: canReuse };      // 503번: 미사용 hemGeo 생성 생략(st.shH는 403번부터 숨김)
  }
  function bakedRibbon(w, h, n, mode, dir, hem, runs, reuseGeo) {
    if (procOn()) return procCurtain(w, h, n, mode, dir, hem, false, 0, runs, reuseGeo, false);      // 382·388·503번: 기본은 새 입체 주름 + 실제 레일 러너 위치 + 버퍼 재사용
    var B = R3E.BAKE; if (!bakeOn()) return null; if (!B.tab) { bakeLoad(); return null; }
    var lam = w / n, cloth = R3E.LAYER.drape && R3E.LAYER.drape.blackout === 'full' ? 'black' : 'linen', RR = R3E.BAKE.R;
    var r = clamp(lam / B.cloth, RR[0], RR[RR.length - 1]), ri = 0; while (ri < RR.length - 2 && r > RR[ri + 1]) ri++;
    var m = mode === 'nabi' ? 'nabi' : 'wave', TA = memTab(m + '|' + cloth + '|' + RR[ri].toFixed(2), 'd'), TB = memTab(m + '|' + cloth + '|' + RR[ri + 1].toFixed(2), 'd');      // #196 집은 자리(일반 주름은 마루)를 칸 한가운데로(사장님 12-04 저녁: 주름이 끝에 붙을 일은 없고 주름 옆 천이 반 칸쯤) · 372번: 형상기억 넣기여도 윗단 나비주름은 그대로(memTab)
    if (!TA || !TB) return null;
    var LA = leadAmt('d'); if (LA > 0.001) { TA = leadMix(TA, LA, cloth); TB = leadMix(TB, LA, cloth); }      // #196 밑단 무게(결정 #581): 리드밴드면 밑단 전체가 당겨져 가지런히
    var mix = (r - RR[ri]) / (RR[ri + 1] - RR[ri]), P = B.per, CW = B.pleats * P + 1, D = B.D, Hb = B.H, top = Math.min(0.4, h * 0.4);
    function rowOf(d) {      // 앱의 깊이(위에서 m) → 표의 줄(소수) — 위 40 cm는 그대로, 그 아래는 남은 길이에 맞춰 늘이거나 줄임
      var db = d <= top ? d : top + (d - top) * (Hb - top) / Math.max(0.01, h - top), j = 0;
      while (j < D.length - 2 && db > D[j + 1]) j++;
      return j + clamp((db - D[j]) / (D[j + 1] - D[j]), 0, 1);
    }
    function samp(arr, rf, c) { var j = Math.floor(rf), f = rf - j, j1 = Math.min(j + 1, D.length - 1); return arr[j * CW + c] * (1 - f) + arr[j1 * CW + c] * f; }
    function get(k, rf, c) { return (1 - mix) * samp(TA[k], rf, c) + mix * samp(TB[k], rf, c); }
    var ds = D.map(function (db) { return db <= top ? db : top + (db - top) * (h - top) / (Hb - top); }).filter(function (d) { return d <= h + 1e-6; }), hr = -1;
    if (ds[ds.length - 1] < h - 1e-4) ds.push(h);
    if (hem && h > hem + 0.25) { var dh = h - hem; for (hr = 0; hr < ds.length && ds[hr] < dh; hr++); ds.splice(hr, 0, dh, dh); }      // 시접 — 같은 깊이에 줄 둘(경계가 번지지 않게)
    var last = ds.length - 1, K = n * P, pos = [], uv = [], col = [], idx = [], q, ri2, rf, k, j, c, x, z, ao, sh, y;
    for (ri2 = 0; ri2 <= last; ri2++) {
      rf = rowOf(ds[ri2]); y = h / 2 - ds[ri2];
      for (q = 0; q <= K; q++) {
        k = Math.min(n - 1, Math.floor(q / P)); j = k % B.pleats; c = j * P + (q - k * P);
        x = dir * (runs && runs.length === n + 1 ? runs[k] + (runs[k + 1] - runs[k]) * (get('xn', rf, c) - j) : lam * ((k - j) + get('xn', rf, c))); z = get('z', rf, c); ao = get('ao', rf, c);
        pos.push(x, y, z); uv.push(q * (B.cloth / P) / 0.10, (y + h / 2) / 0.10);      // #280 · 결정 #705: 구운 주름도 계산 주름처럼 천 10 cm = UV 1(예전엔 커튼 전체 = 1이라 결이 커튼만큼 커졌음)
        sh = clamp(0.8 + 0.23 * ao, 0.8, 1.03) * (hr >= 0 && ri2 > hr ? R3E.HEMK : 1); col.push(sh, sh, sh);      // 주름 골 그늘 — 구운 모양에서 앞으로 트인 만큼
      }
    }
    var hasRB = !!(runs && runs.length === n + 1);
    endFlat(pos, ds, K, P, dir, hasRB ? Math.min(R3E.ENDF.w, Math.max(0.006, (runs[1] - runs[0]) * 0.55)) : undefined, hasRB ? Math.min(R3E.ENDF.w, Math.max(0.006, (runs[n] - runs[n - 1]) * 0.55)) : undefined);      // #196 · 388번
    R3E.hemCorner(pos, ds, K, P, cloth);      // #196 밑단 무게(결정 #581): 양 끝 밑 모서리 — 끝 세로선이 곧게
    freeMid(pos, ds, K, P, cloth, memNow('d'), leadAmt('d'), dir > 0 ? 11 : 17, 0);      // #196 형상기억 없음: 가운데 주름이 들쭉날쭉(닫히는 자리는 그대로)
    for (var rb3 = 0; rb3 <= last; rb3++) {      // #196 · 404번: 겉지 뒤는 DZB, 커튼박스 안 앞쪽은 DZF 안으로
      var ob3 = rb3 * (K + 1) * 3, db3 = ds[rb3], bw3 = R3E.DZF > 0 ? (db3 <= R3E.BOX_DROP + 0.04 ? 1 : 1 - sm01((db3 - (R3E.BOX_DROP + 0.04)) / 0.26)) : 0;
      for (var qb3 = 0; qb3 <= K; qb3++) {
        var zbv = pos[ob3 + qb3 * 3 + 2];
        if (zbv < 0) zbv = zSoft(zbv, R3E.DZB);
        else if (bw3 > 0.001) { var zbc = zSoft(zbv, R3E.DZF); zbv = zbv + (zbc - zbv) * bw3; }
        pos[ob3 + qb3 * 3 + 2] = zbv;
      }
    }
    pinchShade(pos, col, ds, K, P, 3, m === 'nabi' ? R3E.PSH.d : 0, lam);      // #196 나비주름 바로 아래 그늘(사장님 12-04 저녁)
    // 여유(사장님 12-04: 다 닫으면 '빛이 새는' 듯 가는 밝은 줄). 닫힌 나비주름은 천이 뒤로 접혀 겹치는 곳(구운 모양에서 가로가 되돌아감)이 있어
    //  마루 끝이 칼날처럼 얇아지고 거기만 밝게 빛난다. 가로가 되돌아가지 않게 펴고(끝 자리는 그대로) · 그늘을 옆 점과 고르게 섞어 둥근 마루로
    for (ri2 = 0; ri2 <= last; ri2++) {
      var o0 = ri2 * (K + 1) * 3, xs = [], mx = -1e9, a0 = pos[o0] * dir, a1 = pos[o0 + K * 3] * dir;
      for (q = 0; q <= K; q++) { mx = Math.max(mx, pos[o0 + q * 3] * dir); xs.push(mx); }
      var sc = (a1 - a0) / Math.max(1e-6, xs[K] - a0);
      for (q = 0; q <= K; q++) pos[o0 + q * 3] = dir * (a0 + (xs[q] - a0) * sc);
      var cs = []; for (q = 0; q <= K; q++) cs.push(col[o0 + q * 3]);
      for (q = 0; q <= K; q++) { var v = (cs[Math.max(0, q - 1)] + 2 * cs[q] + cs[Math.min(K, q + 1)]) / 4; col[o0 + q * 3] = col[o0 + q * 3 + 1] = col[o0 + q * 3 + 2] = 0.94 + (v - 0.94) * 0.7; }
    }
    var SH = R3E.BAKE.sheen * (cloth === 'black' ? 1.4 : 1);      // 천 광택 — 주름 옆면(앞에서 비스듬히 보이는 면)이 살짝 밝게 빛난다(약하게 — 사장님 12-04)
    if (SH > 0) for (ri2 = 0; ri2 <= last; ri2++) for (q = 0; q <= K; q++) {
      var qa = Math.max(0, q - 1), qb = Math.min(K, q + 1), pa = (ri2 * (K + 1) + qa) * 3, pb = (ri2 * (K + 1) + qb) * 3;
      var ddx = pos[pb] - pos[pa], ddz = pos[pb + 2] - pos[pa + 2], ln = Math.hypot(ddx, ddz) || 1, gz = 1 - Math.abs(ddx) / ln;      // 0 정면 ~ 1 옆으로 선 면
      var gl = SH * Math.pow(gz, 1.5) * (1 - 0.5 * Math.abs(ri2 / last - 0.4)), ci = (ri2 * (K + 1) + q) * 3;
      col[ci] += gl; col[ci + 1] += gl; col[ci + 2] += gl * 0.97;
    }
    var fAO = new Float32Array(pos.length / 3); for (var ai2 = 0; ai2 < fAO.length; ai2++) fAO[ai2] = clamp((col[ai2 * 3] - 0.55) / 0.45, 0.20, 1.0);
    for (ri2 = 0; ri2 < last; ri2++) for (q = 0; q < K; q++) { var a = ri2 * (K + 1) + q, b = a + K + 1; if (dir >= 0) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
    var geo = new R3E.THREE.BufferGeometry();
    geo.setAttribute('position', new R3E.THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('aFoldAO', new R3E.THREE.Float32BufferAttribute(fAO, 1)); geo.setAttribute('color', new R3E.THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    var e = 0.002, edge = [], fold = [], hemL = [], p, p1;
    [0, last].forEach(function (rr) { for (q = 0; q < K; q++) { p = (rr * (K + 1) + q) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); } });
    [0, K].forEach(function (qq) { for (var rr = 0; rr < last; rr++) { p = (rr * (K + 1) + qq) * 3; p1 = ((rr + 1) * (K + 1) + qq) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); } });
    if (hr >= 0) for (q = 0; q < K; q++) { p = (hr * (K + 1) + q) * 3; hemL.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); }
    // 주름 마루에는 선을 긋지 않는다(사장님 12-04: 마루마다 선 = 어색). 선은 천이 실제로 이어진 자리만(원단 폭은 space.js가 넘김) —
    //  소폭(1.5 m 원단)이면 폭과 폭을 박은 이음선이 한 폭(주름 6개)마다 하나, 대폭(270 cm 이상)이면 이음이 없어 선 없음
    var skipN = Math.max(1, Math.ceil(0.012 / lam));
    if (!(R3E.LAYER.drape && R3E.LAYER.drape.wide)) for (k = n - B.pleats; k > 0; k -= B.pleats) {      // #196 이음선은 안쪽 끝(닫히는 자리)에서 한 폭씩 — 남는 반폭은 벽 쪽 구석으로(사장님 12-04 저녁)
      q = k * P;
      for (ri2 = 0; ri2 < last; ri2++) { p = (ri2 * (K + 1) + q) * 3; p1 = ((ri2 + 1) * (K + 1) + q) * 3; fold.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); }
    }
    var pinL = [];
    if (m === 'nabi' && R3E.PINV) {      // 나비주름 집은 자리 — 지금 앱처럼 윗단에서 한 점으로 집힌 V. 자리는 구운 모양에서 심지 끝 줄의 가장 앞으로 나온 점
      var pr = 0; while (pr < last && ds[pr] < Math.min(0.09, h * 0.2)) pr++;
      var hw = Math.min(0.02, lam * 0.3);
      for (k = 0; k < n; k += skipN) {
        var bq = k * P, bzz = -1e9;
        for (q = k * P; q <= (k + 1) * P; q++) { p = (pr * (K + 1) + q) * 3; if (pos[p + 2] > bzz) { bzz = pos[p + 2]; bq = q; } }
        p = (pr * (K + 1) + bq) * 3; var p0 = bq * 3, xp = pos[p], yp = pos[p + 1], zp = pos[p + 2] + e, yt = pos[p0 + 1], zt = pos[p0 + 2] + e;
        pinL.push(xp - hw, yt, zt, xp, yp, zp, xp + hw, yt, zt, xp, yp, zp, xp, yt, zt, xp, yp, zp);
      }
    }
    return { geo: geo, edge: edge, fold: fold, pin: pinL, hem: hemL, hemGeo: null };
  }
  function memNow(k) {      // 형상기억 넣기인가(k: 'd' 겉지 · 's' 속지) — 마무리에서는 넣기 · 빼기 단추(FIN), 그 밖(공간 짓기 · 손님용 · 멈춘 그림)은 견적 그대로(371번 · 결정 #587)
    if (R3E.FIN) return k === 's' ? !!(R3E.FIN.sshape || R3E.FIN.sshapeLocked) : !!(R3E.FIN.shape || R3E.FIN.shapeLocked);      // 372번(결정 #590): 형상기억은 겉지 · 속지 따로
    return !!(R3E.MEMI && R3E.MEMI[k]);
  }
  function memTab(key, k) {      // 표 이름 → 집은 자리를 맞춘 표(형상기억 넣기면 위는 나비 · 아래는 가지런한 표를 섞은 것, 표마다 한 번 만들어 둠). 표가 없으면 null
    var T = R3E.BAKE.tab && R3E.BAKE.tab[key]; if (!T) return null;
    var P = pinchTab(T), M = memNow(k) ? R3E.BAKE.tab[key + '|mem'] : null; if (!M) return P;
    var v = R3E.MEMS.get(P); if (v) return v;
    var Q = pinchTab(M), D = R3E.BAKE.D, CW = R3E.BAKE.pleats * R3E.BAKE.per + 1, r, i, o, t, w;
    v = { xn: new Float32Array(P.xn.length), z: new Float32Array(P.z.length), ao: new Float32Array(P.ao.length) };
    for (r = 0; r < D.length; r++) {
      t = clamp((D[r] - R3E.MEMD0) / (R3E.MEMD1 - R3E.MEMD0), 0, 1); w = t * t * (3 - 2 * t);      // 0 = 보통 나비 표 · 1 = 형상기억 표(부드럽게 넘어감)
      for (i = 0; i < CW; i++) { o = r * CW + i; v.xn[o] = P.xn[o] + (Q.xn[o] - P.xn[o]) * w; v.z[o] = P.z[o] + (Q.z[o] - P.z[o]) * w; v.ao[o] = P.ao[o] + (Q.ao[o] - P.ao[o]) * w; }
    }
    R3E.MEMS.set(P, v); return v;
  }
  function pinchTab(T) {      // 나비주름 표를 칸만큼 돌려 둔 사본(표마다 한 번) — 천 끝에서 첫 집은 자리까지 반 칸, 마지막 집은 자리에서 끝까지 반 칸(사장님 12-04 저녁: 주름이 끝에 붙을 일은 없고 주름 옆 천이 반 칸쯤 있다)
    var v = R3E.PINS.get(T); if (v) return v;
    var D = R3E.BAKE.D, P = R3E.BAKE.per, NPl = R3E.BAKE.pleats, NP = NPl * P, CW = NP + 1, j = 0, p, k, best = -1e9, pf = 0, i, r;
    while (j < D.length - 2 && R3E.MEMD0 > D[j + 1]) j++;
    var f = (R3E.MEMD0 - D[j]) / (D[j + 1] - D[j]);
    function xa(rw, fr, p) { var sx = 0; for (var kk = 0; kk < NPl; kk++) sx += T.xn[rw * CW + kk * P + p] * (1 - fr) + T.xn[(rw + 1) * CW + kk * P + p] * fr - kk; return sx / NPl; }      // 그 칸의 가로 자리(주름 칸 몫, 주름 여섯 평균)
    for (p = 0; p < P; p++) { var sz = 0; for (k = 0; k < NPl; k++) sz += T.z[j * CW + k * P + p] * (1 - f) + T.z[(j + 1) * CW + k * P + p] * f; if (sz > best) { best = sz; pf = p; } }      // 심지 바로 아래에서 가장 앞으로 나온 칸 = 집은 자리
    var want = xa(j, f, pf) - 0.5, bs = 0, bd = 1e9;
    for (p = 0; p < P; p++) { var dd = xa(0, 0, p) - want; dd -= Math.round(dd); if (Math.abs(dd) < bd) { bd = Math.abs(dd); bs = p; } }      // 맨 윗줄에서 그보다 반 칸 앞 자리에 가장 가까운 칸 = 새 끝
    var x0 = xa(0, 0, bs);
    v = { xn: new Float32Array(T.xn.length), z: new Float32Array(T.z.length), ao: new Float32Array(T.ao.length), ps: [bs, x0] };
    for (r = 0; r < D.length; r++) for (i = 0; i <= NP; i++) {
      var src = i + bs, xo = 0; if (src > NP) { src -= NP; xo = NPl; }
      v.xn[r * CW + i] = T.xn[r * CW + src] + xo - x0; v.z[r * CW + i] = T.z[r * CW + src]; v.ao[r * CW + i] = T.ao[r * CW + src];
    }
    R3E.PINS.set(T, v); return v;
  }
  function pinchShade(pos, col, ds, K, P, st, amt, lam) {      // 줄마다 주름 마루(칸 안에서 가장 앞으로 나온 자리)를 찾고, 두 마루 사이 한가운데 좁은 틈만 어둡게 — 위에서 넓고 짙다가 밑으로 갈수록 좁아지며 사라진다(V). 집은 자리 바로 아래는 가는 금(부채가 두 갈래로 갈라지는 자리)
    if (R3E.PSH.r0 > 0) amt *= sm01((lam / R3E.BAKE.cloth - R3E.PSH.r0) / 0.15);
    if (!R3E.PSH.on || amt <= 0.001) return;
    var last = ds.length - 1, ri, q, k, n = Math.round(K / P), rx = new Float32Array(n);
    if (R3E.PSH.ref > 0) {      // 파인 깊이 — 위 5 ~ 25 cm 줄에서 주름 한 칸마다 (가장 앞 − 가장 뒤)의 평균
      var dsum = 0, dn = 0; for (ri = 0; ri <= last; ri++) { if (ds[ri] < 0.05 || ds[ri] > 0.25) continue; var o0 = ri * (K + 1);
        for (k = 0; k < n; k++) { var zl = 1e9, zh = -1e9; for (q = k * P; q <= Math.min(K, (k + 1) * P); q++) { var z0 = pos[(o0 + q) * 3 + 2]; if (z0 < zl) zl = z0; if (z0 > zh) zh = z0; } dsum += zh - zl; dn++; } }
      if (dn) { var asp = dsum / dn / Math.max(0.005, lam); amt *= R3E.PSH.a1 > R3E.PSH.a0 ? sm01((asp - R3E.PSH.a0) / (R3E.PSH.a1 - R3E.PSH.a0)) : Math.min(R3E.PSH.top, dsum / dn / R3E.PSH.ref); }      // 골이 좁고 깊을수록(모을수록) 짙게, 넓고 얕으면(펼치면) 없음
    }
    var wk = R3E.PSH.lam0 > 0 ? Math.min(1.6, R3E.PSH.lam0 / Math.max(0.01, lam)) : 1;      // 틈 폭을 실제 길이로(간격이 넓으면 칸 몫을 줄임)
    for (ri = 0; ri <= last; ri++) {
      var d = ds[ri], f = sm01(d / 0.03) * (1 - sm01((d - 0.06) / R3E.PSH.len)); if (f <= 0.001) continue;      // 심지 바로 아래 3 cm에서 다 차고 PSH.len(약 35 cm)에 걸쳐 사라짐
      var o = ri * (K + 1), hwv = Math.min(0.45, wk * (0.06 + (R3E.PSH.w - 0.06) * (1 - sm01((d - 0.04) / R3E.PSH.len))));      // 틈의 반 폭(칸 몫) — 위 PSH.w에서 밑으로 갈수록 0.06까지
      for (k = 0; k < n; k++) { var bz = -1e9, bx = 0; for (q = k * P; q <= Math.min(K, (k + 1) * P); q++) { var zz = pos[(o + q) * 3 + 2]; if (zz > bz) { bz = zz; bx = pos[(o + q) * 3]; } } rx[k] = bx; }
      for (q = 0; q <= K; q++) {
        var x = pos[(o + q) * 3], kk = Math.min(n - 1, Math.floor(q / P)), gl = 1, cr = 1, i2;
        for (i2 = Math.max(0, kk - 1); i2 <= Math.min(n - 2, kk); i2++) {      // 이웃한 두 마루 사이에 있으면
          var a0 = rx[i2], a1 = rx[i2 + 1], lo = Math.min(a0, a1), hi = Math.max(a0, a1); if (x < lo || x > hi || hi - lo < 1e-5) continue;
          var u = Math.abs((x - lo) / (hi - lo) - 0.5);      // 0 = 한가운데 · 0.5 = 마루
          gl = Math.min(gl, 1 - amt * f * (1 - sm01((u - hwv * 0.35) / Math.max(0.02, hwv * 0.65))));
        }
        var dp = Math.abs(x - rx[kk]) / Math.max(1e-5, lam), fc = sm01(d / 0.02) * (1 - sm01((d - 0.04) / 0.1));      // 집은 자리 바로 아래 금 — 10 cm 남짓
        if (fc > 0.001) cr = 1 - R3E.PSH.c * fc * (1 - sm01(dp / 0.035));
        var m = gl * cr, ci = (o + q) * st; if (m >= 0.999) continue;
        if (st === 3) { col[ci] *= m; col[ci + 1] *= m; col[ci + 2] *= m; }
        else { col[ci + 3] *= m; var mc = 1 - 0.35 * (1 - m); col[ci] *= mc; col[ci + 1] *= mc; col[ci + 2] *= mc; }
      }
    }
  }
  function shCloth() { var g = R3E.SHG.gsm !== undefined ? R3E.SHG.gsm : (R3E.LAYER.sheer && R3E.LAYER.sheer.gsm); return g != null && g < 80 ? 'chiffon' : 'thick'; }      // #196 12-04: 라벨 무게로 — 80 g/㎡ 아래는 쉬폰(포아 19 · 21 약 43), 나머지와 무게 모름은 도톰한 속지(포아 대부분 · 크리스탈 · 닉스 … 약 135 — 가장 흔함)
  function shWeave() { var k = R3E.SHW.kind; if (k == null) { var t = R3E.LAYER.sheer && R3E.LAYER.sheer.tex; k = t === 'linen' ? 2 : t === 'weave' ? 1 : 0; } return k; }
  // 결 그림 — 실제 크기 10 cm 한 장(512 점, 한 점 0.2 mm)을 코드로 그린다(받을 파일 없음). 값 = 그 자리 덮는 정도의 배수(평균 1).
  //  그래픽 카드가 멀수록 여러 점을 평균해 그리므로(밉맵) 실보다 큰 화면 점에서는 결이 저절로 옅어지고, 다가가면 보인다 — 과장 없이 실제 크기
  function shTexMake(kind) {
    var N = 512, a = new Float32Array(N * N), i, x, y, seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (i = 0; i < N * N; i++) a[i] = 1;
    if (kind === 1) {      // 짜임이 보이는 — 실 간격 1 mm(100올), 실 사이 틈은 덜 덮는다
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var gx = Math.abs(((x + 0.5) * 100 / N) % 1 - 0.5) * 2, gy = Math.abs(((y + 0.5) * 100 / N) % 1 - 0.5) * 2;
        a[y * N + x] = 1 - 0.55 * sm(0.5, 0.85, Math.min(gx, gy));
      }
    } else {      // 린넨 — 실 굵기가 줄마다 조금씩 다르고, 굵은 실 마디(0.8 ~ 2 mm 두께 · 3 ~ 25 cm 길이)가 가로로 드문드문
      var row = 1;
      for (y = 0; y < N; y++) { if (y % 3 === 0) row = 1 + 0.22 * (rnd() - 0.5); for (x = 0; x < N; x++) a[y * N + x] = row; }
      for (var k = 0; k < 26; k++) {
        var y0 = Math.floor(rnd() * N), th = 4 + Math.floor(rnd() * 6), x0 = Math.floor(rnd() * N), L = 150 + Math.floor(rnd() * 1100), str = 0.5 + 0.5 * rnd();
        for (var t = 0; t < L; t++) {
          var e = Math.min(1, t / 40, (L - t) / 40), xx = (x0 + t) % N, wob = Math.round(Math.sin((t + k * 31) / 90) * 1.2);
          for (var d = 0; d < th; d++) { var yy = (y0 + d + wob + N) % N, f = Math.sin(Math.PI * (d + 0.5) / th); a[yy * N + xx] = Math.max(a[yy * N + xx], 1 + 0.9 * str * e * f); }
        }
      }
    }
    var m = 0; for (i = 0; i < N * N; i++) m += a[i]; m /= N * N;
    var cv = document.createElement('canvas'); cv.width = cv.height = N; var g = cv.getContext('2d'), im = g.createImageData(N, N);
    for (i = 0; i < N * N; i++) { var v = clamp(Math.round(a[i] / m * 127.5), 0, 255); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
    var tx = new R3E.THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = R3E.THREE.RepeatWrapping; tx.colorSpace = R3E.THREE.NoColorSpace; tx.anisotropy = 8; tx.generateMipmaps = true; tx.minFilter = R3E.THREE.LinearMipmapLinearFilter; tx.magFilter = R3E.THREE.LinearFilter;
    return tx;
  }
  function shTex(kind) { if (!R3E.SHW.tx) R3E.SHW.tx = {}; if (!R3E.SHW.tx[kind]) R3E.SHW.tx[kind] = shTexMake(kind); return R3E.SHW.tx[kind]; }
  function bakedSheer(w, h, n, dir, hem, k0, runs, reuseGeo, skipEdge) {      // 속지 한 자락 — 나비주름 · 쉬폰으로 구운 표. 겉지 bakedRibbon과 같은 틀(밑단 두 겹 · 겹침 값이 더 있음)
    if (R3E.SHOFF) return null;
    if (procOn()) return procCurtain(w, h, n, R3E.C.spleat, dir, hem, true, k0, runs, reuseGeo, skipEdge);      // 382·388·503번: 기본은 새 입체 주름 + 실제 레일 러너 위치 + 버퍼 재사용
    var B = R3E.BAKE; if (!bakeOn()) return null; if (!B.tab) { bakeLoad(); return null; }
    var lam = w / n, RR = B.R, r = clamp(lam / B.cloth, RR[0], RR[RR.length - 1]), ri = 0; while (ri < RR.length - 2 && r > RR[ri + 1]) ri++;
    var spm = R3E.C.spleat === 'wave' ? 'wave|linen|' : 'nabi|' + shCloth() + '|';      // 373번(결정 #591): 속지 일반 주름 — 속지용으로 구운 일반 주름 표가 없어 겉지(린넨)의 일반 주름 표로(천 무게 · 겹침 · 결은 속지 그대로)
    var TA = memTab(spm + RR[ri].toFixed(2), 's'), TB = memTab(spm + RR[ri + 1].toFixed(2), 's');      // 집은 자리를 칸 한가운데로(사장님 12-04 저녁) · 372번: 형상기억 넣기여도 윗단 나비주름은 그대로(memTab)
    if (!TA || !TB) return null;
    var LA = leadAmt('s'); if (LA > 0.001) { TA = leadMix(TA, LA, shCloth()); TB = leadMix(TB, LA, shCloth()); }      // 밑단 무게(결정 #581): 리드밴드면 밑단 전체가 당겨져 가지런히
    var mix = (r - RR[ri]) / (RR[ri + 1] - RR[ri]), P = B.per, CW = B.pleats * P + 1, D = B.D, Hb = B.H, top = Math.min(0.4, h * 0.4);
    function rowOf(d) { var db = d <= top ? d : top + (d - top) * (Hb - top) / Math.max(0.01, h - top), j = 0; while (j < D.length - 2 && db > D[j + 1]) j++; return j + clamp((db - D[j]) / (D[j + 1] - D[j]), 0, 1); }
    function samp(arr, rf, c) { var j = Math.floor(rf), f = rf - j, j1 = Math.min(j + 1, D.length - 1); return arr[j * CW + c] * (1 - f) + arr[j1 * CW + c] * f; }
    function get(k, rf, c) { return (1 - mix) * samp(TA[k], rf, c) + mix * samp(TB[k], rf, c); }
    var ds = D.map(function (db) { return db <= top ? db : top + (db - top) * (h - top) / (Hb - top); }).filter(function (d) { return d <= h + 1e-6; }), hr = -1;
    if (ds[ds.length - 1] < h - 1e-4) ds.push(h);
    if (hem && h > hem + 0.25) { var dh = h - hem; for (hr = 0; hr < ds.length && ds[hr] < dh; hr++); ds.splice(hr, 0, dh, dh); }
    var last = ds.length - 1, K = n * P, pos = [], uv = [], col = [], idx = [], q, ri2, rf, k, j, c, y, sh;
    for (ri2 = 0; ri2 <= last; ri2++) {
      rf = rowOf(ds[ri2]); y = h / 2 - ds[ri2];
      for (q = 0; q <= K; q++) {
        k = Math.min(n - 1, Math.floor(q / P)); j = (k + (k0 || 0)) % B.pleats; c = j * P + (q - k * P);      // k0: 주름 차례를 이어서(오른쪽 자락)
        pos.push(dir * (runs && runs.length === n + 1 ? runs[k] + (runs[k + 1] - runs[k]) * (get('xn', rf, c) - j) : lam * ((k - j) + get('xn', rf, c))), y, get('z', rf, c)); uv.push(q / K, (y + h / 2) / h);
        sh = clamp(0.95 + 0.06 * get('ao', rf, c), 0.94, 1.01) * (hr >= 0 && ri2 > hr ? R3E.HEMK : 1); col.push(sh, sh, sh, 1);      // 골 그늘은 옅게 — 빛이 천을 지나 골에도 든다
      }
    }
    var hasRS = !!(runs && runs.length === n + 1);
    endFlat(pos, ds, K, P, dir, hasRS ? Math.min(R3E.ENDF.w, Math.max(0.006, (runs[1] - runs[0]) * 0.55)) : undefined, hasRS ? Math.min(R3E.ENDF.w, Math.max(0.006, (runs[n] - runs[n - 1]) * 0.55)) : undefined);      // 388번
    R3E.hemCorner(pos, ds, K, P, shCloth());      // 밑단 무게: 양 끝 밑 모서리(납추 · 리드밴드) — 끝 세로선이 곧게
    freeMid(pos, ds, K, P, shCloth(), memNow('s'), leadAmt('s'), 3, k0);      // 형상기억 없음: 가운데 주름이 들쭉날쭉(사장님 12-04)
    for (ri2 = 0; ri2 <= last; ri2++) {      // 여유(368번과 같음) — 뒤로 접혀 되돌아가는 자리를 펴서 칼날 같은 마루를 둥글게
      var o0 = ri2 * (K + 1) * 3, xs = [], mx = -1e9, a0 = pos[o0] * dir, a1 = pos[o0 + K * 3] * dir, mn = R3E.SHMIN * (a1 - a0) / K;      // 381번 · 388번: 러너 있으면 국소 폭 기준
      for (q = 0; q <= K; q++) { var mnL = hasRS && q ? R3E.SHMIN * Math.max(0.004, runs[Math.min(n - 1, Math.floor((q - 1) / P)) + 1] - runs[Math.min(n - 1, Math.floor((q - 1) / P))]) / P : mn; mx = q ? Math.max(mx + mnL, pos[o0 + q * 3] * dir) : pos[o0] * dir; xs.push(mx); }
      var sc = (a1 - a0) / Math.max(1e-6, xs[K] - a0);
      for (q = 0; q <= K; q++) pos[o0 + q * 3] = dir * (a0 + (xs[q] - a0) * sc);
    }
    for (ri2 = 0; ri2 <= last; ri2++) {      // 벽(창)과 겉지 사이 — 밑으로 갈수록 벌어지는 천이 창 뒤로 파고들지 않게(닿으면 밀려 납작해진다). SHZ: [뒤 여유, 앞 여유](layout이 넣음)
      var zl = 1e9, zh = -1e9, o1 = ri2 * (K + 1) * 3;
      for (q = 0; q <= K; q++) { zl = Math.min(zl, pos[o1 + q * 3 + 2]); zh = Math.max(zh, pos[o1 + q * 3 + 2]); }
      var zk = Math.min(1, R3E.SHZ[0] / Math.max(1e-6, -zl), R3E.SHZ[1] / Math.max(1e-6, zh));
      if (zk < 1) for (q = 0; q <= K; q++) pos[o1 + q * 3 + 2] *= zk;
      for (q = 0; q <= K; q++) { var zq = pos[o1 + q * 3 + 2]; if (zq > 0) pos[o1 + q * 3 + 2] = zSoft(zq, R3E.SHZ[2]); }      // 앞(겉지 쪽)은 SHZ[2] 안으로 — 겉지 뒤(DZB)와 겹치지 않게
    }
    for (ri2 = 0; ri2 <= last; ri2++) for (q = 0; q <= K; q++) {      // 앞에서 본 기울기 — 겹침(쉐이더)이 쓴다
      var pa = (ri2 * (K + 1) + Math.max(0, q - 1)) * 3, pb = (ri2 * (K + 1) + Math.min(K, q + 1)) * 3, ddx = pos[pb] - pos[pa], ddz = pos[pb + 2] - pos[pa + 2];
      col[(ri2 * (K + 1) + q) * 4 + 3] = clamp(Math.abs(ddx) / (Math.hypot(ddx, ddz) || 1), 0.05, 1);
    }
    pinchShade(pos, col, ds, K, P, 4, R3E.C.spleat === 'wave' ? 0 : R3E.PSH.s, lam);      // 373번: 일반 주름이면 나비주름 아래 그늘 없음(겉지와 같게)      // 나비주름 아래 그늘(사장님 12-04 저녁)
    var sAO = new Float32Array(pos.length / 3); for (var si2 = 0; si2 < sAO.length; si2++) sAO[si2] = clamp(col[si2 * 4], 0.35, 1.0);
    for (ri2 = 0; ri2 < last; ri2++) for (q = 0; q < K; q++) { var a = ri2 * (K + 1) + q, b = a + K + 1; if (dir >= 0) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
    var geo = new R3E.THREE.BufferGeometry();
    geo.setAttribute('position', new R3E.THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('aFoldAO', new R3E.THREE.Float32BufferAttribute(sAO, 1)); geo.setAttribute('color', new R3E.THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx);
    var e = 0.002, edge = [], hemL = [], pinL = [], hemGeo = null, p, p1;
    [0, last].forEach(function (rr) { for (q = 0; q < K; q++) { p = (rr * (K + 1) + q) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); } });
    [0, K].forEach(function (qq) { for (var rr = 0; rr < last; rr++) { p = (rr * (K + 1) + qq) * 3; p1 = ((rr + 1) * (K + 1) + qq) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); } });
    if (hr >= 0) {
      for (q = 0; q < K; q++) { p = (hr * (K + 1) + q) * 3; hemL.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); }
      var hp = [], hu = [], hc = [], hi = [], nr = last - hr;      // 시접 — 접혀서 두 겹이 된 자리(같은 천 한 겹을 더)
      for (ri2 = hr; ri2 <= last; ri2++) for (q = 0; q <= K; q++) { var vi = ri2 * (K + 1) + q; hp.push(pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2] + 0.0012); hu.push(uv[vi * 2], uv[vi * 2 + 1]); hc.push(col[vi * 4], col[vi * 4 + 1], col[vi * 4 + 2], col[vi * 4 + 3]); }
      for (ri2 = 0; ri2 < nr; ri2++) for (q = 0; q < K; q++) { var ha = ri2 * (K + 1) + q, hb = ha + K + 1; hi.push(ha, hb, ha + 1, ha + 1, hb, hb + 1); }
      hemGeo = new R3E.THREE.BufferGeometry(); hemGeo.setAttribute('position', new R3E.THREE.Float32BufferAttribute(hp, 3)); hemGeo.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(hu, 2)); hemGeo.setAttribute('color', new R3E.THREE.Float32BufferAttribute(hc, 4)); hemGeo.setIndex(hi);
    }
    var pr = 0; while (pr < last && ds[pr] < Math.min(0.09, h * 0.2)) pr++;      // 나비주름 집은 자리 — 겉지와 같은 V(마루 선은 긋지 않음 · 속지는 대개 대폭이라 이음선도 없음)
    var hw = Math.min(0.02, lam * 0.3), skipN = Math.max(1, Math.ceil(0.012 / lam));
    for (k = 0; R3E.PINV && R3E.C.spleat !== 'wave' && k < n; k += skipN) {      // 373번: 일반 주름이면 집은 자리 없음
      var bq = k * P, bzz = -1e9;
      for (q = k * P; q <= (k + 1) * P; q++) { p = (pr * (K + 1) + q) * 3; if (pos[p + 2] > bzz) { bzz = pos[p + 2]; bq = q; } }
      p = (pr * (K + 1) + bq) * 3; var p0 = bq * 3, xp = pos[p], yp = pos[p + 1], zp = pos[p + 2] + e, yt = pos[p0 + 1], zt = pos[p0 + 2] + e;
      pinL.push(xp - hw, yt, zt, xp, yp, zp, xp + hw, yt, zt, xp, yp, zp, xp, yt, zt, xp, yp, zp);
    }
    return { geo: geo, edge: edge, fold: pinL, pin: [], hem: hemL, hemGeo: hemGeo, baked: true };
  }
  function bakedSheerR(dw, h, n, hem, runsR, skipEdge) {      // 걷힌 속지의 오른쪽 자락 — 거울로 뒤집지 않고, 다 쳤을 때 한 장의 오른쪽 절반과 같은 방향 · 같은 주름 차례로 짓는다(사장님 12-04: 다 닫을 때와 덜 닫을 때 오른쪽 주름이 좌우 반전돼 보임). 왼쪽 자락의 주름 n개 다음 차례부터(k0 = n)
    var g = bakedSheer(dw, h, n, 1, hem, n, runsR, null, skipEdge); if (!g) return null;
    function mv(arr) { for (var i = 0; i < arr.length; i += 3) arr[i] -= dw; return arr; }      // 0 → dw로 지은 것을 −dw → 0으로(ribbon2가 벌 폭만큼 오른쪽으로 옮긴다)
    mv(g.geo.attributes.position.array); if (g.hemGeo) mv(g.hemGeo.attributes.position.array);
    mv(g.edge); mv(g.fold); mv(g.hem);
    return g;
  }
  function shGlowSet(mat, c, lv) {      // ltAll이 속지에 받은 빛을 칠한 뒤
    var U = mat.userData.sh; if (!U || !U.g) return;
    if (!R3E.GLW.on) { U.g.value.set(0.045, 0.5, 0, 0); U.h.value.set(-9, 0, 0); return; }      // 끄면 지금 앱 그대로
    var shem = R3E.HEMV > 0.03 ? R3E.HEM * R3E.HEMV : 0;
    U.g.value.set(R3E.GLW.edge, R3E.GLW.bar, R3E.GLW.op[lv] || 0, R3E.GLW.pb[lv] || 0);
    U.h.value.set(shem > 0 ? c.cy - c.h / 2 + shem : -9, R3E.GLW.hem, R3E.GLW.lift[lv] || 0);
  }
  function shBgSet(mat, M) {      // 376번(AI 할 일 #215): 속지 뒤 배경의 밝기(화면 숫자) — x 벽 앞 · y 유리 앞 · z 켬. 셰이더가 빛 기준으로 섞이게 덮개를 고친다. 비치는 정도(덮개)는 비침 네 단계 그대로(결정 #361)
    var U = mat.userData.sh; if (!U || !U.b) return;
    function L(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
    var qf = R3E.QUICK && !R3E.QLT, uN = qf ? 0 : 1 - sm(R3E.NIGHT, 0.42, R3E.skyDayK(R3E.sunSky()[1])), gd = L(qf ? [1, 1, 1] : R3E.ltGlass()) * 0.68, gn = 0.16 + L(R3E.NLC) * (qf ? 0 : R3E.nlK() * R3E.nlS() * R3E.GLS.k * R3E.SUNK.k * R3E.NLGLASS), g = gd * (1 - uN) + gn * uN;      // 383·393·397·420번
    U.b.value.set(clamp(L(rgb01(surfHex('wall') || '#EEEAE4')) * L(M || [1, 1, 1]), 0, 1), clamp(g, 0, 1), 1, 0);      // 벽 = 벽 색 × 방 밝기
  }
  function shCovRaw(k) {      // 393번: 창 넓이 중 속지가 가린 몫(s) · 겉지 투과 반영 몫(p) — ltPassC와 같은 연속 구간 적분
    var hasD = k === 'double', tot = 0, s = 0, p = 0;
    groups().forEach(function (gr, gi) {
      var c = CB(gr), vw = Math.min(c.cw, wlen(gr.wall) - 0.006), x0 = c.cx - vw / 2, x1 = c.cx + vw / 2, one = c.one, od = c.openDir;
      var sd = Math.min(c.sdw, one ? vw : vw / 2), dw = Math.min(c.dw, one ? vw : vw / 2), part = R3E.C.sopen > 0.001;
      var Td = Math.pow(R3E.ltDT(gi), Math.min(3, (one ? vw : vw / 2) / Math.max(0.01, dw)));
      var cuts = [x0, x1];
      if (one) {
        if (part) cuts.push(od === 'left' ? x0 + sd : x1 - sd);
        if (hasD) cuts.push(od === 'left' ? x0 + dw : x1 - dw);
      } else {
        if (part) cuts.push(x0 + sd, x1 - sd);
        if (hasD) cuts.push(x0 + dw, x1 - dw);
      }
      gr.js.forEach(function (j) {
        var w = R3E.WINS[j], a = w.x - w.w / 2, b = w.x + w.w / 2, area = w.w * (w.top - w.sill), pts = [a, b], i, cs = 0, cp = 0;
        for (i = 0; i < cuts.length; i++) if (cuts[i] > a && cuts[i] < b) pts.push(cuts[i]);
        pts.sort(function (u, v) { return u - v; });
        for (i = 0; i < pts.length - 1; i++) {
          var len = pts[i + 1] - pts[i]; if (len <= 1e-6) continue;
          var xm = (pts[i] + pts[i + 1]) * 0.5;
          var inS = one ? (od === 'left' ? xm < x0 + sd : xm > x1 - sd) : (xm < x0 + sd || xm > x1 - sd);
          var inD = one ? (od === 'left' ? (xm > x0 && xm < x0 + dw) : (xm < x1 && xm > x1 - dw)) : ((xm > x0 && xm < x0 + dw) || (xm < x1 && xm > x1 - dw));
          if (xm > x0 && xm < x1 && (!part || inS)) { cs += len; cp += (hasD && inD ? Td : 1) * len; }
        }
        if (w.w > 1e-6) { s += area * cs / w.w; p += area * cp / w.w; }
        tot += area;
      });
    });
    return tot ? { s: s / tot, p: p / tot } : { s: 0, p: 0 };
  }
  function shCov() {      // 다 걷었을 때(걷어 모인 천이 유리 가장자리를 조금 덮는다)에 견준 몫 — 앱 ltPassT와 같은 기준이라 다 걷으면 늘 0
    var k = roomReady() ? kindNow() : null; if (k !== 'double' && k !== 'sheer') return { s: 0, p: 0 };
    var o = R3E.C.open, so = R3E.C.sopen, a = shCovRaw(k), b;
    R3E.C.open = 1; R3E.C.sopen = 1;
    try { b = shCovRaw(k); } finally { R3E.C.open = o; R3E.C.sopen = so; }
    function rel(x, x0) { return x0 < 0.999 ? clamp((x - x0) / (1 - x0), 0, 1) : 0; }
    return { s: rel(a.s, b.s), p: rel(a.p, b.p) };
  }
  function zSoft(z, L) { var k = 0.6 * L, a = Math.abs(z); if (a <= k || L <= 0) return z; return (z < 0 ? -1 : 1) * (k + (L - k) * Math.tanh((a - k) / (L - k))); }      // 앞뒤로 L을 넘지 않게 부드럽게 — 0.6L까지는 그대로, 그 너머만 눌림(천이 옆 천에 닿아 밀린 것처럼)
  function sheerK(vw, ns) {      // 다 쳤을 때(한 장 · 주름 ns개) 정면에서 본 평균 기울기의 역수 — 겹침을 넣어도 다 친 커튼 전체의 평균 비침은 고른 단계 그대로
    var key = vw.toFixed(2) + '|' + ns + '|' + memNow('s') + '|' + R3E.FREE.on + '|' + leadAmt('s').toFixed(2) + '|' + R3E.C.spleat + '|' + shCloth() + '|' + (procOn() ? 'p' : 'b') + '|' + R3E.SHZ[0].toFixed(3) + ',' + R3E.SHZ[1].toFixed(3) + ',' + R3E.SHZ[2].toFixed(3) + ',' + R3E.SHF.toFixed(3) /* 373 · 382 · 398 · 404번 */; if (R3E.SHK[key]) return R3E.SHK[key];
    var g = bakedSheer(vw, 2.4, ns, 1, 0); if (!g) return 1;
    var a = g.geo.attributes.color.array, s = 0, m = 0, i; for (i = 3; i < a.length; i += 4) { s += Math.max(1 - 0.6 * (1 - a[i]), 0.3); m++; }
    g.geo.dispose(); return (R3E.SHK[key] = m / Math.max(1e-6, s));
  }
  function shSync(st, vw, c, sr) {      // 403번: PBR 속지 재료는 vertexColors=false + aFoldAO 사용
    st.baked = !!sr.baked; var m = st.sh.material;
    if (m && !m.userData.pbrManaged && m.vertexColors !== st.baked) { m.vertexColors = st.baked; m.needsUpdate = true; }
    if (m && m.userData.sh) m.userData.sh.k.value = st.baked ? sheerK(vw, c.ns) : 1;
    shWSet();
  }
  function shWSet() { if (!R3E.SHW.u) return; var k = shWeave(); R3E.SHW.u.value.set(k, 1); R3E.SHW.t.value = k ? shTex(k) : null; }
  function leadAmt(k) { return R3E.HEMX.on ? 1 - (k === 's' ? R3E.HEMV : R3E.DHEMV) : 0; }      // 0 일반 시접 ~ 1 리드밴드(시접 ↔ 리드밴드 바뀌는 움직임을 따라 차츰)
  function leadFull(T) {      // 리드밴드를 다 넣은 표 — 밑단이 고르게 당겨져 주름마다 제멋대로인 것이 줄고, 여섯 주름의 평균 모양으로 가지런히. 위 40 cm는 그대로, 밑으로 갈수록 세게
    var c0 = R3E.LEADC.get(T); if (c0) return c0;
    var Dp = R3E.BAKE.D, P = R3E.BAKE.per, NPl = R3E.BAKE.pleats, CW = NPl * P + 1, Hb = R3E.BAKE.H, r, t, j, c, i;
    var o = { xn: new Float32Array(T.xn), z: new Float32Array(T.z), ao: new Float32Array(T.ao) };
    for (r = 0; r < Dp.length; r++) {
      var w = sm01((Dp[r] - 0.4) / (Hb - 0.4)); if (w <= 0) continue;
      var px = [], pz = [], pa = [];
      for (t = 0; t <= P; t++) {      // 주름 하나의 평균 모양(끝 점은 다음 주름의 첫 점 — 표가 폭 이음을 맞춰 두어 어긋나지 않음)
        var ax = 0, az = 0, aa = 0;
        for (j = 0; j < NPl; j++) { i = r * CW + j * P + t; ax += T.xn[i] - j; az += T.z[i]; aa += T.ao[i]; }
        px.push(ax / NPl); pz.push(az / NPl); pa.push(aa / NPl);
      }
      for (c = 0; c < CW; c++) {
        j = Math.min(NPl - 1, Math.floor(c / P)); t = c - j * P; i = r * CW + c;
        o.xn[i] += (j + px[t] - o.xn[i]) * w; o.z[i] += (pz[t] - o.z[i]) * w; o.ao[i] += (pa[t] - o.ao[i]) * w;
      }
    }
    R3E.LEADC.set(T, o); return o;
  }
  function leadMix(T, a, cl) {      // a: 리드밴드 정도(0 ~ 1) × 천 무게에 따른 세기
    var k = a * (R3E.HLW[cl] || 0.5); if (k <= 0.001) return T;
    var L = leadFull(T), o = { xn: new Float32Array(T.xn.length), z: new Float32Array(T.z.length), ao: new Float32Array(T.ao.length) }, i;
    for (i = 0; i < T.xn.length; i++) { o.xn[i] = T.xn[i] + (L.xn[i] - T.xn[i]) * k; o.z[i] = T.z[i] + (L.z[i] - T.z[i]) * k; o.ao[i] = T.ao[i] + (L.ao[i] - T.ao[i]) * k; }
    return o;
  }
  function endFlat(pos, ds, K, P, dir, ewL, ewR) {
    if (!R3E.ENDF.on || K < 2 * P) return;
    var wL = ewL != null ? ewL : R3E.ENDF.w, wR = ewR != null ? ewR : R3E.ENDF.w;
    var last = ds.length - 1, pr = 0, ri, q; while (pr < last && ds[pr] < 0.09) pr++;
    function pk(q0, q1) { var b = q0, bz = -1e9; for (var t = q0; t <= q1; t++) { var z = pos[(pr * (K + 1) + t) * 3 + 2]; if (z > bz) { bz = z; b = t; } } return b; }      // 심지 밑 줄에서 가장 앞으로 나온 자리 = 집은 자리
    var a = pk(0, P), b = pk(K - P, K);
    for (ri = 0; ri <= last; ri++) {      // 커튼 폭(양 끝 자리)은 그대로 — 끝 천을 wL · wR로 하고 남은 폭에 주름을 다시 나눔(닫았을 때 가운데 틈이 생기지 않게)
      var o = ri * (K + 1), e0 = pos[o * 3] * dir, e1 = pos[(o + K) * 3] * dir, xa = pos[(o + a) * 3] * dir, xb = pos[(o + b) * 3] * dir, na = e0 + wL, nb = e1 - wR, x;
      if (nb - na < 0.02 || xb - xa < 1e-4) continue;
      for (q = 0; q <= K; q++) {
        x = pos[(o + q) * 3] * dir;
        x = q < a ? na - (xa - x) * wL / Math.max(1e-4, xa - e0) : q > b ? nb + (x - xb) * wR / Math.max(1e-4, e1 - xb) : na + (x - xa) * (nb - na) / (xb - xa);
        pos[(o + q) * 3] = dir * x;
      }
    }
  }
  function fnoise(u, seed) { var i = Math.floor(u), f = u - i, t = f * f * (3 - 2 * f); function hh(n) { var v = Math.imul(n ^ Math.imul(seed, 0x27d4eb2d), 0x9e3779b1); v = Math.imul(v ^ (v >>> 15), 0x85ebca6b); v ^= v >>> 13; return (v >>> 0) / 2147483647.5 - 1; } return hh(i) * (1 - t) + hh(i + 1) * t; }      // 매끈한 들쭉날쭉(같은 자리는 늘 같은 값 — 걷고 칠 때 주름이 바뀌지 않게) · 정수 섞기로 가볍게(움직이는 동안 매 장면 셈)
  function freeMid(pos, ds, K, P, cl, mem, lead, seed, k0) {
    if (!R3E.FREE.on || mem) return;
    var A = (R3E.FREE[cl] || 0.7) * (1 - 0.7 * lead), last = ds.length - 1, ri, q; if (A <= 0.001) return;
    var lam = Math.abs(pos[K * 3] - pos[0]) / Math.max(1, K / P);      // 주름 하나의 폭(윗단)
    for (ri = 0; ri <= last; ri++) {
      var wd = A * sm01((ds[ri] - 0.2) / 1.0); if (wd <= 0) continue;
      var o = ri * (K + 1) * 3, zm = 0;
      for (q = 0; q <= K; q++) zm += pos[o + q * 3 + 2]; zm /= K + 1;
      for (q = 0; q <= K; q++) {
        var tq = sm01((Math.min(q, K - q) / P - 0.4) / 1.2); if (tq <= 0) continue;      // 양 끝 한 주름 남짓은 그대로
        var u = q / P + (k0 || 0), w = wd * tq, p = o + q * 3;
        pos[p + 2] = zm + (pos[p + 2] - zm) * (1 + 0.8 * fnoise(u * 0.85 + ds[ri] * 0.08, seed) * w);      // 주름 깊이 — 깊은 골 · 얕은 골(위아래로는 아주 천천히 바뀜)
        pos[p] += 0.18 * lam * fnoise(u * 0.9 + ds[ri] * 0.06, seed + 7) * w;      // 간격이 벌어지고 좁아짐 — 사장님 12-04 저녁: 밑으로 가며 옆으로 옮겨 가던 것(비스듬한 그림자 줄)은 거의 뺌
      }
    }
  }
  // 주름진 천 한 장 — 폭 w를 주름 n개로 나눠 앞뒤로 굽이치게 짓는다. dir: 바깥 끝에서 안쪽으로 가는 방향(+1 / -1)
  function ribbon(w, h, n, A0, mode, dir, hem, dbl, runs, reuseGeo, skipEdge) {
    if (!dbl) { var bk = bakedRibbon(w, h, n, mode, dir, hem, runs, reuseGeo); if (bk) return bk; } else { var bs = bakedSheer(w, h, n, dir, hem, 0, runs, reuseGeo, skipEdge); if (bs) return bs; }      // #196 · 388 · 503번: 버퍼 재사용
    var nabi = mode === 'nabi', lam = w / n, q = lam < 0.03 ? 4 : (nabi ? 12 : 8), K = n * q;
    var pin = Math.min(0.09, h * 0.2), hw = Math.min(0.02, lam * 0.3), Ap = clamp(A0, 0.014, 0.035), e = 0.002;
    var ys = nabi ? [h / 2, h / 2 - pin, -h / 2] : [h / 2, -h / 2], y1 = ys[1], hr = -1;
    if (hem && h > hem + pin + 0.15) { hr = ys.length - 1; ys.splice(hr, 0, -h / 2 + hem, -h / 2 + hem); }      // 시접 — 아랫단에서 hem 위에 접어 박은 선. 그 아래는 천이 두 겹이라 아주 조금 짙다(같은 자리에 줄을 둘 두어 경계가 번지지 않게)
    var last = ys.length - 1, hasR = !!(runs && runs.length === n + 1);
    function zWave(u) { return -A0 * Math.cos(2 * Math.PI * u / lam); }
    function zPin(u) { var f = u / lam, du = Math.abs(f - Math.floor(f) - 0.5) * lam; return -0.004 + (Ap + 0.004) * Math.max(0, 1 - du / hw); }      // 윗단: 평평하다가 집은 자리만 앞으로
    function zAt(u, r) { if (!nabi) return zWave(u); if (r < 2) return zPin(u); var tt = (y1 - ys[r]) / (y1 + h / 2); return zPin(u) * (1 - tt) + zWave(u) * tt; }      // 나비주름: 집은 자리에서 아랫단까지 차츰 풀린다
    var pos = [], uv = [], col = [], idx = [], r, i, k, u, x, p, p1, zz, sh;
    for (r = 0; r <= last; r++) for (i = 0; i <= K; i++) {
      u = w * i / K; zz = zAt(u, r);
      if (hasR) { var kk = Math.min(n - 1, Math.floor(i / q)), ff = (i - kk * q) / q; x = runs[kk] + (runs[kk + 1] - runs[kk]) * ff; } else x = u;
      pos.push(dir * x, ys[r], zz); uv.push(i / K, (ys[r] + h / 2) / h);
      sh = clamp(0.93 + 0.09 * (zz + A0) / (2 * Math.max(A0, 0.004)), 0.92, 1.03) * (hr >= 0 && r > hr ? R3E.HEMK : 1); col.push(sh, sh, sh);      // 주름 골은 조금 어둡게, 마루는 조금 밝게 — 평균은 고른 색 그대로에 가깝게(색 판단을 흐리지 않을 만큼만)
    }
    for (r = 0; r < last; r++) for (i = 0; i < K; i++) { var a = r * (K + 1) + i, c = a + K + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    var rAO = new Float32Array(pos.length / 3); for (var ri4 = 0; ri4 < rAO.length; ri4++) rAO[ri4] = clamp((col[ri4 * 3] - 0.50) / 0.50, 0.25, 1.0);
    var rUv = new Float32Array(uv.length); for (var ui4 = 0; ui4 < rUv.length; ui4 += 2) { rUv[ui4] = uv[ui4] * (Math.max(w, n * 0.22) / 0.10); rUv[ui4 + 1] = uv[ui4 + 1] * (h / 0.10); }
    if (dir < 0) for (var ii3 = 0; ii3 < idx.length; ii3 += 3) { var tmpI = idx[ii3 + 1]; idx[ii3 + 1] = idx[ii3 + 2]; idx[ii3 + 2] = tmpI; }
    var geo = new R3E.THREE.BufferGeometry();
    geo.setAttribute('position', new R3E.THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(rUv, 2)); geo.setAttribute('aFoldAO', new R3E.THREE.Float32BufferAttribute(rAO, 1)); geo.setAttribute('color', new R3E.THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    var edge = [], fold = [], pinL = [], hemL = [], hemGeo = null;
    [0, last].forEach(function (rr) { for (i = 0; i < K; i++) { p = (rr * (K + 1) + i) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); } });
    [0, K].forEach(function (ii) { p = ii * 3; p1 = (last * (K + 1) + ii) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); });
    if (hr >= 0) {
      for (i = 0; i < K; i++) { p = (hr * (K + 1) + i) * 3; hemL.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); }      // 박은 선 — 주름을 따라간다
      if (dbl) {
        var hp = [], hu = [], hi = [];
        [hr, last].forEach(function (rr) { for (i = 0; i <= K; i++) { p = (rr * (K + 1) + i) * 3; hp.push(pos[p], pos[p + 1], pos[p + 2] + 0.0012); hu.push(i / K, rr === hr ? 1 : 0); } });
        for (i = 0; i < K; i++) hi.push(i, i + K + 1, i + 1, i + 1, i + K + 1, i + K + 2);
        hemGeo = new R3E.THREE.BufferGeometry(); hemGeo.setAttribute('position', new R3E.THREE.Float32BufferAttribute(hp, 3)); hemGeo.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(hu, 2)); hemGeo.setIndex(hi);
      }
    }
    var skipN = Math.max(1, Math.ceil(0.012 / lam));      // 걷어서 촘촘해지면 선을 건너뛴다
    var fw = Math.min(0.015, lam * 0.22), yf = ys[1] - Math.min(0.07, h * 0.1), tf = nabi ? (ys[1] - yf) / (ys[1] + h / 2) : 0;
    for (k = 0; k < n; k += skipN) {
      u = (k + 0.5) * lam; x = dir * (hasR ? 0.5 * (runs[k] + runs[k + 1]) : u);
      if (nabi) {      // 나비주름: 윗단에서 한 점으로 집히고(V), 그 아래로 벌어져 두 줄로 떨어진다
        pinL.push(x - hw, h / 2, e, x, ys[1], Ap + e, x + hw, h / 2, e, x, ys[1], Ap + e, x, h / 2, Ap + e, x, ys[1], Ap + e);
        [-1, 1].forEach(function (s) {
          var uu = u + s * fw, zf = zPin(uu) * (1 - tf) + zWave(uu) * tf;
          pinL.push(x, ys[1], Ap + e, x + s * fw, yf, zf + e * 2);
          fold.push(x + s * fw, yf, zf + e, x + s * fw, -h / 2, zWave(uu) + e);
        });
      } else fold.push(x, h / 2, A0 + e, x, -h / 2, A0 + e);      // 일반 주름: 앞으로 나온 마루마다 한 줄
    }
    return { geo: geo, edge: edge, fold: fold, pin: pinL, hem: hemL, hemGeo: hemGeo };
  }
  function ribbon2(vw, h, n, A0, hem, dw, runs, reuseGeo, skipEdge) {      // 양옆으로 걷힌 속지(19판 · 388 · 419 · 503번) — 닫힐수록 가운데 맞물림 + 버퍼 재사용
    var ov = 0.018 * (1 - clamp(Math.max(0, vw - 2 * dw) / 0.04, 0, 1)), dwE = dw + ov, zOff = ov > 1e-4 ? 0.0025 * (ov / 0.018) : 0;      // 419번: 마스터 캐리어 맞물림
    var runsL = runs, runsR = null;
    if (runs && runs.length === n + 1) {
      if (ov > 1e-4 && dw > 1e-4) {
        var rsc = dwE / dw; runsL = new Float64Array(n + 1);
        for (var rk = 0; rk <= n; rk++) runsL[rk] = runs[rk] * rsc;
        runsL[0] = 0; runsL[n] = dwE;
      }
      runsR = new Float64Array(n + 1);
      for (var rj = 0; rj <= n; rj++) runsR[rj] = dwE - runsL[n - rj];
    }
    var skE = !!(skipEdge || ov > 0.001);
    var a = ribbon(dwE, h, n, A0, 'wave', 1, hem, true, runsL, null, skE), b = (a.baked && bakedSheerR(dwE, h, n, hem, runsR, skE)) || ribbon(dwE, h, n, A0, 'wave', -1, hem, true, runsL, null, skE);      // #196 · 388 · 419 · 503번
    function shift(arr) { if (!arr || !arr.length) return []; var o = new Float32Array(arr), i; for (i = 0; i < o.length; i += 3) { o[i] += vw; o[i + 2] += zOff; } return o; }
    function joinF32(a1, a2) {
      var n1 = a1 ? a1.length : 0, n2 = a2 ? a2.length : 0;
      if (!n1 && !n2) return [];
      var out = new Float32Array(n1 + n2);
      if (n1) out.set(a1, 0);
      if (n2) out.set(a2, n1);
      return out;
    }
    var joinedReused = false;
    function join(g1, g2, targetGeo) {
      if (!g1 || !g2) return null;
      var p1 = g1.attributes.position.array, p2 = g2.attributes.position.array, n1 = p1.length / 3, n2 = p2.length / 3;
      var u1 = g1.attributes.uv.array, u2 = g2.attributes.uv.array, c1n = g1.index.count, c2n = g2.index.count, i;
      var hasAO = !!(g1.attributes.aFoldAO && g2.attributes.aFoldAO), hasCol = !!(g1.attributes.color && g2.attributes.color), colSz = hasCol ? g1.attributes.color.itemSize : 0;
      var sig2 = n1 + '|' + n2 + '|' + c1n + '|' + c2n + '|' + (hasAO ? 1 : 0) + '|' + colSz;
      var reuse = !!(targetGeo && targetGeo.userData && targetGeo.userData._cur2Sig === sig2 && targetGeo.attributes && targetGeo.attributes.position && targetGeo.attributes.position.count === n1 + n2 && targetGeo.index);
      var g, P, U, AA, CC;
      if (reuse) {
        g = targetGeo; P = g.attributes.position.array; U = g.attributes.uv.array;
        P.set(p1); P.set(p2, p1.length); for (i = p1.length; i < P.length; i += 3) { P[i] += vw; P[i + 2] += zOff; }
        U.set(u1); U.set(u2, u1.length);
        g.attributes.position.needsUpdate = true; g.attributes.uv.needsUpdate = true;
        if (hasAO && g.attributes.aFoldAO) { AA = g.attributes.aFoldAO.array; AA.set(g1.attributes.aFoldAO.array); AA.set(g2.attributes.aFoldAO.array, g1.attributes.aFoldAO.array.length); g.attributes.aFoldAO.needsUpdate = true; }
        if (hasCol && g.attributes.color) { CC = g.attributes.color.array; CC.set(g1.attributes.color.array); CC.set(g2.attributes.color.array, g1.attributes.color.array.length); g.attributes.color.needsUpdate = true; }
        g.boundingSphere = null; g.boundingBox = null; joinedReused = true;
      } else {
        P = new Float32Array(p1.length + p2.length); U = new Float32Array((n1 + n2) * 2);
        P.set(p1); P.set(p2, p1.length); for (i = p1.length; i < P.length; i += 3) { P[i] += vw; P[i + 2] += zOff; }
        U.set(u1); U.set(u2, u1.length);
        var idxArr = (n1 + n2) <= 65535 ? new Uint16Array(c1n + c2n) : new Uint32Array(c1n + c2n), ix1 = g1.index.array, ix2 = g2.index.array;
        idxArr.set(ix1, 0);
        for (i = 0; i < c2n; i++) idxArr[c1n + i] = ix2[i] + n1;
        g = new R3E.THREE.BufferGeometry();
        g.setAttribute('position', new R3E.THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new R3E.THREE.BufferAttribute(U, 2)); g.setIndex(new R3E.THREE.BufferAttribute(idxArr, 1));
        if (hasAO) { var a1 = g1.attributes.aFoldAO.array, a2 = g2.attributes.aFoldAO.array; AA = new Float32Array(a1.length + a2.length); AA.set(a1); AA.set(a2, a1.length); g.setAttribute('aFoldAO', new R3E.THREE.BufferAttribute(AA, 1)); }
        if (hasCol) { var c1 = g1.attributes.color.array, c2 = g2.attributes.color.array; CC = new Float32Array(c1.length + c2.length); CC.set(c1); CC.set(c2, c1.length); g.setAttribute('color', new R3E.THREE.BufferAttribute(CC, colSz)); }
        g.userData._cur2Sig = sig2;
      }
      g1.dispose(); g2.dispose(); return g;
    }
    return { geo: join(a.geo, b.geo, reuseGeo), edge: skE ? [] : joinF32(a.edge, shift(b.edge)), fold: joinF32(a.fold, shift(b.fold)), pin: [], hem: joinF32(a.hem, shift(b.hem)), hemGeo: null, baked: !!a.baked, reused: joinedReused };
  }
  function bandGeo(w, h, list, shade, vShift) {      // 403·424번: 10cm 물리 타일 UV (vShift 지정 시 원단에 고정돼 감겨 올라감)
    var P = [], U = [], I = [], Cc = [], hasS = vShift != null;
    list.forEach(function (q) { var n = P.length / 3, a = h / 2 - q[0], b = h / 2 - q[1], v0 = hasS ? (10 - (q[1] + vShift)) / 0.10 : (h - q[1]) / 0.10, v1 = hasS ? (10 - (q[0] + vShift)) / 0.10 : (h - q[0]) / 0.10; P.push(-w / 2, b, 0, w / 2, b, 0, w / 2, a, 0, -w / 2, a, 0); U.push(0, v0, w / 0.10, v0, w / 0.10, v1, 0, v1); I.push(n, n + 1, n + 2, n, n + 2, n + 3); if (shade) Cc.push(shade, shade, shade, shade, shade, shade, shade, shade, shade, shade, shade, shade); });
    var g = new R3E.THREE.BufferGeometry(); g.setAttribute('position', new R3E.THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(U, 2)); if (shade) g.setAttribute('color', new R3E.THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); return g;
  }
  // 블라인드 한 장을 짓는다(18판) — 콤비: 앞뒤 두 겹(막힌 띠 · 비치는 띠가 번갈아). 뒤 겹이 반 칸 내려가면 비치는 띠가 막힌 띠에 가려 닫히고, 띠끼리 겹치면 창밖이 보인다
  // 우드 · 알루미늄: 살을 한 장씩 지어 긴 축으로 돌린다(닫힘 75° ↔ 열림 0°). 걷어 올리면 살이 밑단 막대 위에 차곡차곡 쌓인다. 롤: 민판
  // 그늘이 없는 방이라 살의 윗면 · 아랫면 · 테두리는 선과 아주 옅은 밝기 차이로만 읽힌다(닫힌 살은 고른 색 그대로). 넓이를 재는 면(b.id · b.zone)과 누르는 면(b.hit)은 늘 판 전체
  function quadPush(P, Cc, I, a, b, c, d, k) { var n = P.length / 3; P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]); Cc.push(k, k, k, k, k, k, k, k, k, k, k, k); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  function quadPush4(P, Cc, I, a, b, c, d, ka, kb, kc, kd) { var n = P.length / 3; P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]); Cc.push(ka, ka, ka, kb, kb, kb, kc, kc, kc, kd, kd, kd); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }      // 꼭짓점마다 밝기가 다른 네모
  function slatGlow(SL, t) {      // 살 윗면을 폭을 따라 나눈 띠 — [자리 0(방 쪽 끝) → 1(창 쪽 끝) 둘, 밝기 둘]. 닫힌 살의 한가운데는 늘 고른 색 그대로(1)
    var gl = R3E.glowNow(), G = SL.glow[0] * gl * (0.7 + 0.3 * Math.sin(Math.PI * t)), sh = SL.glow[1] * gl * (1 - 0.6 * t), m1 = 1 + G * 0.3 * t, m2 = 1 + G * (0.3 + 0.35 * t);
    if (gl < 0.01) return [[0, 1, 1, 1]];
    if (SL.soft) return [[0, 0.4, 1 - sh, m1], [0.4, 0.72, m1, m2], [0.72, 1, m2, 1 + G]];      // 우드 — 창 쪽 끝에서 부드럽게 번져 들어온다
    return [[0, 0.2, 1 - sh, 1 - sh], [0.2, 0.74, 1, 1], [0.74, 1, 1 + G, 1 + G]];      // 알루미늄 — 가늘고 또렷한 띠
  }
  // 438번: 블라인드 한 장을 이음매에서 나누는 도구 — 남길 가로 구간(KP) 밖을 잘라 내고, 위 상자 · 하단 바 · 줄은 장마다 따로 지어 합침
  var SEAM = 0.008;      // 이음매 틈 8 mm(435번 연창과 같음)
  function keepOf(cu) { var k = [], lo = -1e9; cu.forEach(function (c) { k.push([lo, c - SEAM / 2]); lo = c + SEAM / 2; }); k.push([lo, 1e9]); return k; }
  function clipX(g, keep) {      // 삼각형을 x 구간마다 잘라 남김 — 모든 칸(자리 · 면 방향 · 무늬 · 색 · 빛 칸)을 같은 비율로 나눔
    var names = Object.keys(g.attributes), A = names.map(function (k) { return g.attributes[k]; }), S = A.map(function (a) { return a.itemSize; }), pi = names.indexOf('position');
    var idx = g.index ? g.index.array : null, nT = idx ? idx.length / 3 : A[pi].count / 3, out = A.map(function () { return []; }), t;
    function vtx(i) { return A.map(function (a, k) { var r = [], q; for (q = 0; q < S[k]; q++) r.push(a.array[i * S[k] + q]); return r; }); }
    function mix(p, q, f) { return p.map(function (u, k) { return u.map(function (v, z) { return v + (q[k][z] - v) * f; }); }); }
    function cut(poly, x, hi) { var res = [], i, a, c, ax, cx, ia, ic; for (i = 0; i < poly.length; i++) { a = poly[i]; c = poly[(i + 1) % poly.length]; ax = a[pi][0]; cx = c[pi][0]; ia = hi ? ax >= x : ax <= x; ic = hi ? cx >= x : cx <= x; if (ia) res.push(a); if (ia !== ic) res.push(mix(a, c, (x - ax) / (cx - ax))); } return res; }
    function emit(poly) { for (var i = 1; i + 1 < poly.length; i++) [poly[0], poly[i], poly[i + 1]].forEach(function (v) { v.forEach(function (u, k) { for (var z = 0; z < u.length; z++) out[k].push(u[z]); }); }); }
    for (t = 0; t < nT; t++) {
      var tri = [0, 1, 2].map(function (c) { return vtx(idx ? idx[t * 3 + c] : t * 3 + c); }), x0 = Math.min(tri[0][pi][0], tri[1][pi][0], tri[2][pi][0]), x1 = Math.max(tri[0][pi][0], tri[1][pi][0], tri[2][pi][0]);
      keep.forEach(function (r) { if (x1 <= r[0] || x0 >= r[1]) return; if (x0 >= r[0] && x1 <= r[1]) { emit(tri); return; } var q = cut(cut(tri, r[0], true), r[1], false); if (q.length >= 3) emit(q); });
    }
    var ng = new R3E.THREE.BufferGeometry(); names.forEach(function (k, i) { ng.setAttribute(k, new R3E.THREE.Float32BufferAttribute(out[i], S[i])); }); return ng;
  }
  function clipSeg(arr, keep) {      // 선(두 점씩)도 같은 구간으로
    var o = [], i; for (i = 0; i + 5 < arr.length; i += 6) (function (ax, ay, az, bx, by2, bz) {
      keep.forEach(function (r) {
        if (Math.abs(bx - ax) < 1e-9) { if (ax >= r[0] && ax <= r[1]) o.push(ax, ay, az, bx, by2, bz); return; }
        var lo = Math.max(r[0], Math.min(ax, bx)), hi = Math.min(r[1], Math.max(ax, bx)), f0, f1; if (hi - lo < 1e-6) return;
        f0 = (lo - ax) / (bx - ax); f1 = (hi - ax) / (bx - ax); o.push(lo, ay + (by2 - ay) * f0, az + (bz - az) * f0, hi, ay + (by2 - ay) * f1, az + (bz - az) * f1);
      });
    })(arr[i], arr[i + 1], arr[i + 2], arr[i + 3], arr[i + 4], arr[i + 5]);
    return o;
  }
  function mergeGeo(gs) {      // 같은 꼴 모양 여럿을 한 모양으로(자리 · 면 방향 · 무늬)
    var names = [['position', 3], ['normal', 3], ['uv', 2]], out = names.map(function () { return []; }), n = 0, m = new R3E.THREE.BufferGeometry();
    gs.forEach(function (g) { var q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; names.forEach(function (k, i) { var a = q.attributes[k[0]]; if (a) for (var z = 0; z < a.array.length; z++) out[i].push(a.array[z]); }); if (q !== g) q.dispose(); g.dispose(); });
    names.forEach(function (k, i) { if (out[i].length === n * k[1]) m.setAttribute(k[0], new R3E.THREE.Float32BufferAttribute(out[i], k[1])); }); return m;
  }
  function pieceGeo(fn, W, cu) {      // 폭 W인 것을 이음매마다 틈을 두고 장마다 따로 지음(위 상자 · 하단 바)
    var ed = [-W / 2].concat(cu, [W / 2]), gs = [], i, a, c;
    for (i = 0; i < ed.length - 1; i++) { a = ed[i] + (i ? SEAM / 2 : 0); c = ed[i + 1] - (i < ed.length - 2 ? SEAM / 2 : 0); if (c - a > 0.01) gs.push(fn(c - a).translate((a + c) / 2, 0, 0)); }
    return mergeGeo(gs);
  }
  function cordXs(bb, hx) {      // 줄은 장마다 손잡이 쪽(폰 값 · 없으면 오른쪽) — 바깥 끝은 지금처럼 6 mm 밖, 이음매 쪽은 1.2 cm 안
    var ed = [-hx].concat(bb.cu, [hx]), xs = [], i, last = ed.length - 2;
    for (i = 0; i <= last; i++) { var lf = bb.sides && bb.sides[i] === '좌'; xs.push(lf ? (i === 0 ? ed[0] - 0.006 : ed[i] + SEAM / 2 + 0.012) : (i === last ? ed[i + 1] + 0.006 : ed[i + 1] - SEAM / 2 - 0.012)); }
    return xs;
  }
  function blindGeo(b, bb, L) {
    var kn = bkNow(), K = R3E.BK[kn], SL = R3E.SLAT[kn], seamTrim = (bb.adjL ? 0.004 : 0) + (bb.adjR ? 0.004 : 0), vbw = Math.max(0.05, Math.min(bb.w - seamTrim, L - 0.006)), hx = vbw / 2, by = bb.h / 2, e = 0.001, t = clamp(R3E.SLV, 0, R3E.SLAT[kn] ? 2 : 1), sl = [], ed, y;      // 294·435번: 연창 만나는 자리 4mm 시각 틈만 분리(숫자 폭 유지)
    var bg = new R3E.THREE.PlaneGeometry(vbw, bb.h); b.id.geometry.dispose(); b.id.geometry = b.hit.geometry = bg;
    b.m.position.set(bb.cx, bb.top - by, bb.zo); b.p.size(bb.w, bb.h, 11); b.ps.W = bb.w; b.ps.H = bb.h; b.ps.fit(); /* 375번: 뒤 겹의 무늬도 실제 크기로 */ b.band = !!K.band; b.m2.visible = b.m4.visible = b.band; b.ov.visible = b.band && !(R3E.QUICK && !R3E.QLT); b.sm.visible = !!(K.band || SL); b.sm.position.z = b.m4.position.z = 0;
    b.m.castShadow = !!SL; b.sm.castShadow = !!SL; b.m.material.userData.redamCloth = b.sm.material.userData.redamCloth = 1; if (b.shM) { b.shM.visible = false; b.shM.position.z = 0; }      // 빛 장부 D3: 롤 · 콤비 판(432번 그림자 판 포함)은 해 그림자 지도에서 빠짐 — 창 투과 지도가 대신. 우드 · 알루미늄 날개는 날개 그림자 그대로      // 432번: 콤비는 단일 그림자 판만 투영(롤·우드·알루미늄은 기존 그대로)
    if (b.tp) b.tp.visible = false;
    if (K.band) {      // 424번(결정 #683): 콤비 한 장 감김 — 뒷장(창 쪽)은 위 상자에 고정, 앞장(방 쪽)이 하단 바를 돌아 2배 속도로 위로 감겨 올라감
      var cp = combiPhase(bb), b0 = cp.b0, per = cp.per, opq = [], thin = [], opq2 = [], thin2 = [], a0, a1, ki;
      var k0 = Math.floor((2 * cp.roll - per / 2) / per);
      for (ki = k0; ; ki++) {
        y = ki * per + per / 2 - 2 * cp.roll;
        if (y >= bb.h - 0.0005) break;
        a0 = Math.max(0, y); a1 = Math.min(bb.h, y + b0); if (a1 - a0 > 0.0005) opq.push([a0, a1, y, ki]);
        a0 = Math.max(0, y + b0); a1 = Math.min(bb.h, y + per); if (a1 - a0 > 0.0005) thin.push([a0, a1]);
      }
      for (ki = 0; ; ki++) {
        y = ki * per;
        if (y >= bb.h - 0.0005) break;
        a0 = y; a1 = Math.min(bb.h, y + b0); if (a1 - a0 > 0.0005) opq2.push([a0, a1, y, ki]);
        a0 = y + b0; a1 = Math.min(bb.h, y + per); if (a1 - a0 > 0.0005) thin2.push([a0, a1]);
      }
      setGeo(b.m, R3E.ltBandGeo(vbw, bb.h, opq, 0, b0, true, 2 * cp.roll)); setGeo(b.m2, bandGeo(vbw, bb.h, thin, 0, 2 * cp.roll)); setGeo(b.sm, R3E.ltBandGeo(vbw, bb.h, opq2, R3E.BACKK, b0, true, 0)); setGeo(b.m4, bandGeo(vbw, bb.h, thin2, 0, 0));
      b.m.geometry.computeVertexNormals(); b.m2.geometry.computeVertexNormals(); b.sm.geometry.computeVertexNormals(); b.m4.geometry.computeVertexNormals();
      var bp = bandPat(); if (bp) { var isTwo = bp.k === 'band2' || bp.k === 'jacq'; bandUv(b.m.geometry, opq, vbw, b0, false, isTwo); bandUv(b.sm.geometry, opq2, vbw, b0, true, isTwo); }
      b.sm.position.z = b.m4.position.z = R3E.QUICK ? -0.012 : -R3E.CGAP;
      if (b.shM) {      // 432번: 앞·뒷장 막힌 띠(opq ∪ opq2)를 한 평면에 합쳐 그림자 투영 — 닫힘(openT=0) 완전 차광 · 열림(openT=1) 자연 줄무늬
        var shRaw = [], shList = [], si;
        for (si = 0; si < opq.length; si++) shRaw.push([opq[si][0], opq[si][1]]);
        for (si = 0; si < opq2.length; si++) shRaw.push([opq2[si][0], opq2[si][1]]);
        shRaw.sort(function (u, v) { return u[0] - v[0]; });
        for (si = 0; si < shRaw.length; si++) {
          if (shList.length && shRaw[si][0] <= shList[shList.length - 1][1] + 0.0005) {
            if (shRaw[si][1] > shList[shList.length - 1][1]) shList[shList.length - 1][1] = shRaw[si][1];
          } else shList.push([shRaw[si][0], shRaw[si][1]]);
        }
        setGeo(b.shM, bandGeo(vbw, bb.h, shList));
        b.shM.position.z = R3E.QUICK ? -0.006 : -R3E.CGAP * 0.5;
      }
      b.shd = [by, per, b0, cp.fOff];      // 424번: 앞장 솔리드 감김 위상을 뒷장 등빛 그림자에 반영
      var sq = R3E.sunPlan(), shf = R3E.QUICK || !R3E.SUN.ok ? 0 : R3E.CGAP * Math.tan(sq.el) / Math.max(0.3, Math.cos(sq.yaw)); if (shf > 0.0005) opq2 = opq2.map(function (r) { return [r[0] + shf, r[1] + shf]; });
      var ovl = []; opq.forEach(function (q) { opq2.forEach(function (r) { var y0 = Math.max(q[0], r[0]), y1 = Math.min(q[1], r[1]); if (y1 - y0 > 0.0005) ovl.push([y0, y1]); }); }); setGeo(b.ov, bandGeo(vbw, bb.h, ovl));
      opq.forEach(function (q) { [q[0], q[1]].forEach(function (yy) { if (yy > 0.001 && yy < bb.h - 0.001) sl.push(-hx, by - yy, e, hx, by - yy, e); }); });
      ed = [-hx, by, e, hx, by, e, hx, by, e, hx, -by, e, hx, -by, e, -hx, -by, e, -hx, -by, e, -hx, by, e, -hx, -by + 0.03, e, hx, -by + 0.03, e];
    } else if (SL) {      // 403번 · 415번: 우드 · 알루미늄 PBR 슬랫 + aSlatCoord + 슬랫별 UV + C자 곡면 + 헤링본 테이프 + 우드 라운드 모서리
      b.shd = null;
      var p = slatP(kn), hw2 = p * SL.w / 2, nt = Math.max(SL.th / 2, 0.00045), rail = SL.rail, room = Math.max(p, bb.full - rail), N = Math.max(1, Math.floor(room / p + 0.001)), rem = Math.max(0, room - N * p);
      b.nsl = N;
      var hang = clamp((bb.h - rail - N * SL.st - rem) / (p - SL.st), 0, N), m = Math.floor(hang + 0.001), stT = clamp(bb.h - rail - (N - m) * SL.st, 0, bb.h - rail);
      var ph = R3E.SLCLOSE * (1 - t), c = Math.cos(ph), s = Math.sin(ph), P = [], Uv = [], Scd = [], Cc = [], I = [], i, yc, o = 0.0008, zf = hw2 * c + nt * Math.abs(s) + 0.002, yT = by - stT, yB = -by;
      var tileM = kn === 'wood' ? 0.20 : 0.10, isPerf = kn === 'alu' && R3E.LAYER.blind && R3E.LAYER.blind.pat && R3E.LAYER.blind.pat.k === 'perf', slatW = hw2 * 2;
      var isRound = kn === 'wood' && !!R3E.C.wround, rdR = isRound ? Math.min(slatW * 0.30, hx * 0.45, slatW * 0.45) : 0;      // 415번: 우드 라운드 제작(50mm 기준 반지름 15mm, 폭의 30%)
      ed = [];
      b.shd = [by - rem, p, hw2, ph];
      var US, INS, ui;
      if (isRound && rdR > 0.0005) {      // 415번: 앞·뒤 네 귀퉁이 1/4 원호 6분할 + 가운데 평면 2분할(총 14띠)
        US = []; INS = [];
        var rFrac = rdR / slatW, rSeg = 6, ri, ang;
        for (ri = 0; ri <= rSeg; ri++) { ang = (Math.PI / 2) * ri / rSeg; US.push(rFrac * (1 - Math.cos(ang))); INS.push(rdR * (1 - Math.sin(ang))); }
        US.push(0.5); INS.push(0);
        for (ri = rSeg; ri >= 0; ri--) { ang = (Math.PI / 2) * ri / rSeg; US.push(1 - rFrac * (1 - Math.cos(ang))); INS.push(rdR * (1 - Math.sin(ang))); }
      } else {
        US = [0, 0.2, 0.4, 0.6, 0.8, 1]; INS = [0, 0, 0, 0, 0, 0];
      }
      var slK = 1;      // 485번: 날개 하나의 밝기 곱(우드만 날개마다 다름)
      function pushQ(ax, ay, az, bx0, by0, bz0, cx0, cy0, cz0, dx0, dy0, dz0, u0, u1, v0, v1, sa, sb, sc, sd, fSign) {
        var n0 = P.length / 3;
        P.push(ax, ay, az, bx0, by0, bz0, cx0, cy0, cz0, dx0, dy0, dz0);
        Uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        Scd.push(sa, fSign, sa, fSign, sb, fSign, sb, fSign);
        Cc.push(slK, slK, slK, slK, slK, slK, slK, slK, slK, slK, slK, slK);
        I.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
      }
      for (i = 0; i < m; i++) {
        y = rem + (i + 0.5) * p; if (y + hw2 * Math.abs(s) > stT + 0.004) break; yc = by - y;
        var Fy = yc - hw2 * s, Fz = hw2 * c, By = yc + hw2 * s, Bz = -hw2 * c, ny = c * nt, nz = s * nt;
        var uOff = ((i * 0.371 + (i % 5) * 0.19) % 1.0) * 1.4, vOff = ((i * 0.618 + (i % 7) * 0.13) % 1.0) * 1.2;
        slK = kn === 'wood' ? 1 + 0.035 * (2 * ((i * 0.7548 + (i % 3) * 0.29 + (i % 11) * 0.083) % 1.0) - 1) : 1;      // 485번: 우드 날개는 나무판마다 색이 조금씩 다름(±3.5%, 날개 차례로 정해져 열고 닫아도 그대로) — 알루미늄은 1
        var uL = isPerf ? 0 : uOff, uR = isPerf ? vbw / 0.10 : vbw / tileM + uOff;
        for (ui = 0; ui < US.length - 1; ui++) {
          var uu0 = US[ui], uu1 = US[ui + 1], ins0 = INS[ui], ins1 = INS[ui + 1];
          var cb0 = !SL.soft ? (1 - (uu0 * 2 - 1) * (uu0 * 2 - 1)) * 0.0022 : 0, cb1 = !SL.soft ? (1 - (uu1 * 2 - 1) * (uu1 * 2 - 1)) * 0.0022 : 0;
          var ya = Fy + (By - Fy) * uu0 + cb0 * c, za = Fz + (Bz - Fz) * uu0 + cb0 * s, yb = Fy + (By - Fy) * uu1 + cb1 * c, zb = Fz + (Bz - Fz) * uu1 + cb1 * s;
          var xL0 = -hx + ins0, xR0 = hx - ins0, xL1 = -hx + ins1, xR1 = hx - ins1;
          var vv0 = isPerf ? 1 - uu0 : uu0 * slatW / tileM + vOff, vv1 = isPerf ? 1 - uu1 : uu1 * slatW / tileM + vOff;
          var uLa = isPerf ? uL : uOff + ins0 / tileM, uRa = isPerf ? uR : uOff + (vbw - ins0) / tileM;
          var uLb = isPerf ? uL : uOff + ins1 / tileM, uRb = isPerf ? uR : uOff + (vbw - ins1) / tileM;
          var nT = P.length / 3;
          P.push(xL0, ya + ny, za + nz, xR0, ya + ny, za + nz, xR1, yb + ny, zb + nz, xL1, yb + ny, zb + nz);
          Uv.push(uLa, vv0, uRa, vv0, uRb, vv1, uLb, vv1);
          Scd.push(1 - uu0, 1, 1 - uu0, 1, 1 - uu1, 1, 1 - uu1, 1);
          Cc.push(slK, slK, slK, slK, slK, slK, slK, slK, slK, slK, slK, slK); I.push(nT, nT + 1, nT + 2, nT, nT + 2, nT + 3);      // 485번: 날개 큰 면도 날개 밝기
          var nB = P.length / 3;
          P.push(xL0, ya - ny, za - nz, xL1, yb - ny, zb - nz, xR1, yb - ny, zb - nz, xR0, ya - ny, za - nz);
          Uv.push(uLa, vv0, uLb, vv1, uRb, vv1, uRa, vv0);
          Scd.push(1 - uu0, -1, 1 - uu1, -1, 1 - uu1, -1, 1 - uu0, -1);
          Cc.push(slK, slK, slK, slK, slK, slK, slK, slK, slK, slK, slK, slK); I.push(nB, nB + 1, nB + 2, nB, nB + 2, nB + 3);
          if (kn === 'wood') {      // 415번: 우드 좌·우 옆 두께 면(직각 · 라운드 곡면 모두 닫힘)
            pushQ(xL0, ya - ny, za - nz, xL0, ya + ny, za + nz, xL1, yb + ny, zb + nz, xL1, yb - ny, zb - nz, 0, 0.02, vv0, vv1, 1 - uu0, 1 - uu1, 0, 0, 0);
            pushQ(xR0, ya + ny, za + nz, xR0, ya - ny, za - nz, xR1, yb - ny, zb - nz, xR1, yb + ny, zb + nz, 0, 0.02, vv0, vv1, 1 - uu0, 1 - uu1, 0, 0, 0);
          }
        }
        if (!isPerf) {
          var fxL = -hx + rdR, fxR = hx - rdR, fuL = uOff + rdR / tileM, fuR = uOff + (vbw - rdR) / tileM;
          pushQ(fxL, Fy - ny, Fz - nz, fxR, Fy - ny, Fz - nz, fxR, Fy + ny, Fz + nz, fxL, Fy + ny, Fz + nz, fuL, fuR, vOff, vOff + 0.02, 1, 1, 0, 0, 0);
          pushQ(fxL, By + ny, Bz + nz, fxR, By + ny, Bz + nz, fxR, By - ny, Bz - nz, fxL, By - ny, Bz - nz, fuL, fuR, vOff, vOff + 0.02, 0, 0, 0, 0, 0);
        }
        var fy = Fy + ny - s * o, fz = Fz + nz + c * o, ky = By + ny + s * o, kz = Bz + nz - c * o;
        if (isRound && rdR > 0.0005) {
          sl.push(-hx + rdR, fy, fz, hx - rdR, fy, fz); if (SL.back) sl.push(-hx + rdR, ky, kz, hx - rdR, ky, kz);
          if (SL.ends) {
            for (ui = 0; ui < US.length - 1; ui++) {
              var eu0 = US[ui], eu1 = US[ui + 1], ei0 = INS[ui], ei1 = INS[ui + 1];
              var eya = fy + (ky - fy) * eu0, eza = fz + (kz - fz) * eu0, eyb = fy + (ky - fy) * eu1, ezb = fz + (kz - fz) * eu1;
              sl.push(-hx + ei0 - o, eya, eza, -hx + ei1 - o, eyb, ezb, hx - ei0 + o, eya, eza, hx - ei1 + o, eyb, ezb);
            }
          }
        } else {
          sl.push(-hx, fy, fz, hx, fy, fz); if (SL.back) sl.push(-hx, ky, kz, hx, ky, kz);
          if (SL.ends) sl.push(-hx - o, fy, fz, -hx - o, ky, kz, hx + o, fy, fz, hx + o, ky, kz);
        }
      }
      var yU0 = 0, yU1 = vbw / tileM, yV0 = 0, yV1 = Math.max(0.03, yT - yB) / tileM;
      pushQ(-hx, yB, hw2, hx, yB, hw2, hx, yT, hw2, -hx, yT, hw2, yU0, yU1, yV0, yV1, 0.5, 0.5, 0, 0, 1);
      pushQ(-hx, yT, hw2, hx, yT, hw2, hx, yT, -hw2, -hx, yT, -hw2, yU0, yU1, 0, slatW / tileM, 0.5, 0.5, 0, 0, 1);
      pushQ(-hx, yB, -hw2, hx, yB, -hw2, hx, yB, hw2, -hx, yB, hw2, yU0, yU1, 0, slatW / tileM, 0.5, 0.5, 0, 0, -1);
      if (kn === 'wood') {      // 415번: 하단 막대 좌·우 옆면 막기
        pushQ(-hx, yB, -hw2, -hx, yB, hw2, -hx, yT, hw2, -hx, yT, -hw2, 0, slatW / tileM, yV0, yV1, 0.5, 0.5, 0, 0, 0);
        pushQ(hx, yB, hw2, hx, yB, -hw2, hx, yT, -hw2, hx, yT, hw2, 0, slatW / tileM, yV0, yV1, 0.5, 0.5, 0, 0, 0);
      }
      ed.push(-hx, yT, hw2 + e, hx, yT, hw2 + e, hx, yT, hw2 + e, hx, yB, hw2 + e, hx, yB, hw2 + e, -hx, yB, hw2 + e, -hx, yB, hw2 + e, -hx, yT, hw2 + e, -hx, yT, hw2, -hx, yT, -hw2, hx, yT, hw2, hx, yT, -hw2, -hx, yT, -hw2, hx, yT, -hw2);
      if (yT - yB > rail + 0.003) { ed.push(-hx, yB + rail, hw2 + e, hx, yB + rail, hw2 + e); for (y = yB + rail + Math.max(SL.st, 0.012); y < yT - 0.004; y += Math.max(SL.st, 0.012)) sl.push(-hx, y, hw2 + e, hx, y, hw2 + e); }
      var TXS = [], ti, tx, ta, tb; (bb.cu ? keepOf(bb.cu) : [[-hx, hx]]).forEach(function (r) { var a0 = Math.max(r[0], -hx), a1 = Math.min(r[1], hx), pw = a1 - a0, nn = Math.max(2, Math.ceil((pw - 0.3) / 1.0) + 1), x0 = pw / 2 - Math.min(0.15, pw * 0.18), mc = (a0 + a1) / 2; for (var q = 0; q < nn; q++) TXS.push(mc - x0 + 2 * x0 * q / (nn - 1)); });      // 438번: 사다리 줄 · 테이프를 장마다(나누지 않으면 예전과 같은 자리)
      var tpP = [], tpU = [], tpI = [];
      if (yT < by - 0.002) for (ti = 0; ti < TXS.length; ti++) {
        tx = TXS[ti];
        if (K.tape && R3E.C.tape && b.tp) {
          var tapeW = R3E.C.slat35 ? 0.025 : K.tape;      // 415번: 35mm 슬랫은 25mm 테이프, 50mm는 38mm 테이프
          ta = tx - tapeW / 2; tb = tx + tapeW / 2;
          var tpn = tpP.length / 3, thR = Math.max(0.1, by - yT) / 0.045;
          tpP.push(ta, yT, zf, tb, yT, zf, tb, by, zf, ta, by, zf, ta, yT, -zf, tb, yT, -zf, tb, by, -zf, ta, by, -zf);
          tpU.push(0, 0, 1, 0, 1, thR, 0, thR, 0, 0, 1, 0, 1, thR, 0, thR);
          tpI.push(tpn, tpn + 1, tpn + 2, tpn, tpn + 2, tpn + 3, tpn + 4, tpn + 5, tpn + 6, tpn + 4, tpn + 6, tpn + 7);
          ed.push(ta, by, zf + e, ta, yT, zf + e, tb, by, zf + e, tb, yT, zf + e);
        } else { sl.push(tx, by, zf, tx, yT, zf); if (SL.back) sl.push(tx, by, -zf, tx, yT, -zf); }
      }
      if (b.tp && tpI.length) {
        var tpg = new R3E.THREE.BufferGeometry(); tpg.setAttribute('position', new R3E.THREE.Float32BufferAttribute(tpP, 3)); tpg.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(tpU, 2)); tpg.setIndex(tpI); tpg.computeVertexNormals();
        var ttx = R3E.PBR_OPT.getTapeTex(); b.tpMat.map = ttx.map; b.tpMat.normalMap = ttx.normalMap; b.tpMat.normalScale.set(0.55, 0.55);
        var bxCol = R3E.LAYER.blind && R3E.LAYER.blind.hex ? new R3E.THREE.Color(R3E.LAYER.blind.hex).lerp(new R3E.THREE.Color('#efeae0'), 0.45) : new R3E.THREE.Color('#f0ebe1'); b.tpMat.color.copy(bxCol); b.tpMat.needsUpdate = true;
        setGeo(b.tp, tpg); b.tp.visible = true;
      }
      var sg = new R3E.THREE.BufferGeometry(); sg.setAttribute('position', new R3E.THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(Uv, 2)); sg.setAttribute('aSlatCoord', new R3E.THREE.Float32BufferAttribute(Scd, 2)); sg.setAttribute('color', new R3E.THREE.Float32BufferAttribute(Cc, 3)); sg.setIndex(I); sg.computeVertexNormals();
      setGeo(b.sm, sg); setGeo(b.m, new R3E.THREE.BufferGeometry()); setGeo(b.m2, new R3E.THREE.BufferGeometry()); setGeo(b.m4, new R3E.THREE.BufferGeometry());
      if (b.shM) {      // 434번: 우드·무타공 알루미늄 완전 닫힘 시 shadow normalBias로 인한 바닥 햇빛 샘 차단
        var slClosed = !isPerf && Math.abs(ph) >= R3E.SLCLOSE * 0.90;
        b.shM.visible = slClosed;
        if (slClosed) { setGeo(b.shM, new R3E.THREE.PlaneGeometry(vbw, bb.h)); b.shM.position.z = 0; }
      }
    } else {      // 롤 — 민판 + 10cm 물리 타일 UV
      var rg = new R3E.THREE.PlaneGeometry(vbw, bb.h), rUv2 = rg.attributes.uv; for (i = 0; i < rUv2.count; i++) rUv2.setXY(i, rUv2.getX(i) * vbw / 0.10, rUv2.getY(i) * bb.h / 0.10);
      setGeo(b.m, rg); setGeo(b.m2, new R3E.THREE.BufferGeometry()); setGeo(b.m4, new R3E.THREE.BufferGeometry()); setGeo(b.sm, new R3E.THREE.BufferGeometry());
      ed = [-hx, by, e, hx, by, e, hx, by, e, hx, -by, e, hx, -by, e, -hx, -by, e, -hx, -by, e, -hx, by, e, -hx, -by + 0.03, e, hx, -by + 0.03, e];
    }
    if (bb.cu) {      // 438번: 폰에서 나눈 창 — 샷시 중앙(이음매)에서 8 mm 틈을 두고 장마다 나눔(누르는 면 · 넓이 재는 면은 한 판 그대로)
      var KP = keepOf(bb.cu);
      [b.m, b.m2, b.sm, b.m4, b.ov, b.shM, b.tp].forEach(function (mm) { if (mm && mm.geometry && mm.geometry.attributes.position && mm.geometry.attributes.position.count) setGeo(mm, clipX(mm.geometry, KP)); });
      sl = clipSeg(sl, KP); ed = clipSeg(ed, KP);
      bb.cu.forEach(function (c) { [c - SEAM / 2, c + SEAM / 2].forEach(function (x) { if (!SL) ed.push(x, by, e, x, -by, e); else if (typeof yT === 'number') ed.push(x, yT, hw2 + e, x, yB, hw2 + e); }); });      // 장마다 옆 테두리
    }
    b.f.material = K.strong ? R3E.hemMat : R3E.foldMat;
    setLines(b.f, sl); setLines(b.e, ed);
    var casW = Math.min(bb.w + 0.02, L - 0.006);      // 412번: 둥근 상단 카세트 + 입체 하단 바 + 조절 줄
    setGeo(b.cas, bb.cu ? pieceGeo(function (pw) { return mkCassetteGeo(pw, bb.ch, bb.cd, !SL); }, casW, bb.cu) : mkCassetteGeo(casW, bb.ch, bb.cd, !SL)); b.cas.position.set(bb.cx, bb.top + bb.ch / 2, bb.zo);      // 438번: 나눈 창은 위 상자도 장마다
    var curHexB = R3E.LAYER.blind && R3E.LAYER.blind.hex; if (K.own && curHexB) { if (!b.pc) b.pc = new Paint(false); b.pc.set(curHexB, false); b.pc.mat.roughness = kn === 'wood' ? 0.48 : 0.30; b.pc.mat.metalness = kn === 'alu' ? 0.55 : 0.0; b.cas.material = b.pc.mat; } else { b.cas.material = R3E.railMat; }      // 403번
    if (b.botBar) {
      b.botBar.visible = !SL && bb.h > 0.04;
      if (b.botBar.visible) { setGeo(b.botBar, bb.cu ? pieceGeo(mkBotBarGeo, vbw + 0.004, bb.cu) : mkBotBarGeo(vbw + 0.004)); b.botBar.position.set(0, -by + 0.011, K.band ? -R3E.CGAP * 0.5 : 0); b.botBar.material = b.cas.material; }
    }
    if (b.cord) {
      b.cord.visible = bb.full > 0.35;
      if (b.cord.visible && bb.cu) { setGeo(b.cord, mergeGeo(cordXs(bb, hx).map(function (x) { return mkCordGeo(bb.full * 0.68).translate(x, 0, 0); }))); b.cord.position.set(0, by, Math.min(bb.cd * 0.25, 0.014)); }      // 438번: 줄도 장마다
      else if (b.cord.visible) { setGeo(b.cord, mkCordGeo(bb.full * 0.68)); b.cord.position.set(hx + 0.006, by, Math.min(bb.cd * 0.25, 0.014)); }
    }
    setGeo(b.zone, new R3E.THREE.PlaneGeometry(vbw, bb.full)); b.zone.position.set(bb.cx, bb.top - bb.full / 2, bb.zo);
  }
  function blindsGeo() { R3E.SUN.dirty = true; R3E.PBR_OPT.markBounceDirty(); R3E.WINS.forEach(function (w, j) { var b = R3E.POOL['b' + j]; if (b && b.live) blindGeo(b, BB(j), wlen(w.wall)); }); R3E.ltAll(); invalidate(); }
  function slitGo() {      // 닫힘 ↔ 열림 — 살은 돌아가고, 콤비는 현재 높이에서 하단 바를 ±약 3cm 살짝 움직여 한 장 천을 감아 맞춘다(424번)
    if (slitKind() === 'band') {
      var a0 = R3E.C.open, to0 = combiSnapOpen(R3E.C.slit), id0 = ++R3E.OPID; R3E.ltPaint();
      if (R3E.CALM || Math.abs(a0 - to0) < 0.0002) { R3E.C.open = to0; openGeo(); paintRoom(false); R3E.LT.sig = ''; R3E.ltPaint(); R3E.paintTray(); return; }
      tween(450, function (k) { if (id0 !== R3E.OPID) return; R3E.C.open = a0 + (to0 - a0) * k; openGeo(); paintRoom(false); R3E.LT.sig = ''; R3E.ltPaint(); }, function () { if (id0 === R3E.OPID) R3E.paintTray(); });
      return;
    }
    var a = R3E.SLV, to = R3E.C.slit, id = ++R3E.SLID; R3E.ltPaint();      // 297번: 빛 조절 줄의 막대도 같은 자리로
    if (R3E.CALM || Math.abs(a - to) < 0.001) { R3E.SLV = to; blindsGeo(); return; }
    tween(700, function (k) { if (id !== R3E.SLID) return; R3E.SLV = a + (to - a) * k; blindsGeo(); paintRoom(false); });
  }
  // 381번: 여닫기 — 커튼(블라인드)이 걷히고 쳐질 때는 그 천만 다시 짓는다. 전에는 손가락이 움직일 때마다 방 전체(벽 · 바닥 · 천장 · 가구)를 새로 짓고
  //  눈에 들어오는 넓이까지 다시 재어(그래픽 카드에서 그림을 거꾸로 읽어 옴) 한 번에 수십 ms — 탭에서 뚝뚝 끊겼다. 넓이는 다 쳤을 때 기준이라 여닫아도 그대로다
  function openGeo() {
    if (!R3E.ALIVE) return;
    if (R3E.noteCurtDrag) R3E.noteCurtDrag();
    var kd = kindNow();
    if (kd === 'blind') { var ok = true; R3E.WINS.forEach(function (w, j) { var b = R3E.POOL['b' + j]; if (!b || !b.live) { ok = false; return; } blindGeo(b, BB(j), wlen(w.wall)); }); if (!ok) { R3E.layout(); return; } }
    else if (kd) { var gs = groups(); if (gs.some(function (gr, gi) { return !R3E.POOL['c' + gi] || !R3E.POOL['c' + gi].live; })) { R3E.layout(); return; } gs.forEach(function (gr, gi) { curSet(gr, gi, false); }); }
    paintSheer(); if (!R3E.DRAG_OPT || kd === 'blind') { R3E.SUN.dirty = true; R3E.SUN.mv = true; } R3E.PBR_OPT.markBounceDirty(); R3E.ltAll(); invalidate();      // 속커튼 덮개 · 창밖 흐린 자리(걷힌 자리는 또렷) · 햇빛 · 새는 빛은 천이 움직인 만큼 다시(505번: 커튼 끌기 중 해 그림자 중복 갱신 생략)
  }
  // 388번(결정 #630): 실제 커튼 레일(러너) 물리 — 벽 끝(0)은 고정, 중앙 선두(n)를 밀면 앞 주름부터 최소 폭(rMin)으로 뭉쳐 밀리고, 당기면 모인 원단에서 맨 앞 주름부터 최대 폭(rMax)으로 끌려나온다
  function runnerStep(mem, n, dw, wMin, wMax) {
    n = Math.max(1, Math.round(n));
    wMax = Math.max(0.05, wMax);
    var uMin = clamp(wMin / wMax, 0.04, 0.96), rMin = uMin / n, rMax = 1 / n;
    var uLead = clamp(dw / wMax, uMin, 1), u, k;
    if (!mem || mem.n !== n || !mem.u || mem.u.length !== n + 1) {
      u = new Float64Array(n + 1);
      for (k = 0; k <= n; k++) u[k] = k * uLead / n;
    } else {
      u = mem.u;
      u[0] = 0; u[n] = uLead;
      for (k = n - 1; k >= 1; k--) {
        var lo = Math.max(k * rMin, u[k + 1] - rMax), hi = Math.min(k * rMax, u[k + 1] - rMin);
        u[k] = clamp(u[k], lo, hi);
      }
    }
    var runs = new Float64Array(n + 1), sc = u[n] > 1e-6 ? dw / u[n] : wMax;
    for (k = 0; k <= n; k++) runs[k] = u[k] * sc;
    runs[0] = 0; runs[n] = dw;
    return { n: n, u: u, runs: runs };
  }
  function runnerReset() { for (var k in R3E.POOL) if (R3E.POOL[k] && (R3E.POOL[k].dr || R3E.POOL[k].sr)) { R3E.POOL[k].dr = null; R3E.POOL[k].sr = null; } }
  function curDrawSpan(gr, c) {      // 404번: 그리는 가로 자리 — 양옆 벽·옆벽 걸레받이(1.3 cm)·짧은 커튼박스 끝판(q.end)·ㄱ자 인접 창 커튼을 파고들지 않게 안쪽으로 띄움(견적·치수 c.cw는 그대로)
    var L = wlen(gr.wall), bxi = R3E.bx(gr.wall), hasB = bxi.on && bxi.k > 0.001, sg = hasB ? boxSeg(gr.wall) : { a: -L / 2, b: L / 2 };
    var atL = sg.a <= -L / 2 + 0.002, atR = sg.b >= L / 2 - 0.002;
    var adjL = (gr.wall + 3) % 4, adjR = (gr.wall + 1) % 4, curAdj = kindNow() !== 'blind';
    var padL = atL ? 0.015 : 0.008, padR = atR ? 0.015 : 0.008;
    if (curAdj && atL && adjL < gr.wall && R3E.WINS.some(function (w) { return w.wall === adjL; })) { var rl = railZ(adjL); padL = Math.max(padL, Math.max(rl.d, rl.s) + 0.055); }
    if (curAdj && atR && adjR < gr.wall && R3E.WINS.some(function (w) { return w.wall === adjR; })) { var rr = railZ(adjR); padR = Math.max(padR, Math.max(rr.d, rr.s) + 0.055); }
    var xL = Math.max(sg.a + padL, c.cx - c.cw / 2), xR = Math.min(sg.b - padR, c.cx + c.cw / 2);
    if (xR - xL < 0.06) { xL = c.cx - c.cw / 2; xR = c.cx + c.cw / 2; }
    return { vw: xR - xL, vcx: (xL + xR) / 2 };
  }
  function curSet(gr, gi, full) {      // 381번 · 404번: 커튼 한 벌 — full이면 레일 · 고르는 판까지(방을 지을 때), 아니면 천만(여닫을 때)
      var c = CB(gr), st = pool('c' + gi, mkSet), g = R3E.WG[gr.wall], ds0 = curDrawSpan(gr, c), vw = ds0.vw, vcx = ds0.vcx;
      var drawBot = Math.max(c.botY, 0.003), drawH = Math.max(0.05, c.topY - drawBot), drawCy = (c.topY + drawBot) / 2;      // 404번: 바닥(y=0)과 겹침 방지
      if (full) {
      g.add(st.l.m, st.r.m, st.sh, st.rail, st.rail2, st.zone, st.gl, st.gr, st.gs, st.gs2); st.l.m.userData.hit = st.r.m.userData.hit = st.sh.userData.hit = { cur: gi };
      setGeo(st.rail, mkTrackGeo(vw)); st.rail.position.set(vcx, c.topY + 0.007, c.zd);      // 412번: 슬림 알루미늄 커튼 레일
      setGeo(st.rail2, mkTrackGeo(vw)); st.rail2.position.set(vcx, c.topY + 0.007, c.zs);
      setGeo(st.zone, new R3E.THREE.PlaneGeometry(vw, drawH)); st.zone.position.set(vcx, drawCy, c.zd);
      }
      var one = c.one, od = c.openDir, sSpan = one ? vw : vw / 2;
      var shem = R3E.HEMV > 0.03 ? R3E.HEM * R3E.HEMV : 0, sdw = Math.min(c.sdw, sSpan), sgt = 1 - sdw / Math.max(0.01, sSpan);      // sdw: 속지 자락의 폭 · sgt: 모인 정도
      var bxi = R3E.bx(gr.wall), inBox = bxi.on && bxi.k > 0.001, wallClear = 0.016;      // 404번: 뒷벽(0)·샷시틀(1.2 cm)·걸레받이(1.3 cm) 앞 1.6 cm 보호선
      var hasDrapeRail = c.zd > c.zs + 0.001, shGap = hasDrapeRail ? c.zd - c.zs : 0.075, zg = Math.max(0.010, shGap - 0.006);
      var shBackLim = Math.max(0.004, c.zs - wallClear), drBackLim = Math.max(0.004, c.zd - wallClear);
      R3E.SHZ = [Math.min(shBackLim, Math.max(0.004, (hasDrapeRail ? c.zs : Math.min(c.zs, 0.05)) - 0.022)), Math.max(0.008, shGap - 0.022), 0.35 * zg];
      R3E.DZB = Math.min(drBackLim, 0.65 * zg);
      R3E.BOX_DROP = inBox ? Math.max(0, c.topY - R3E.R.H) : 0;
      R3E.DZF = inBox ? Math.max(0.006, bxi.d - c.zd - 0.005) : 0;
      R3E.SHF = inBox ? Math.max(0.006, bxi.d - c.zs - 0.005) : 0;
      var cf = R3E.CURT_FAST ? 1 : 0;
      var pm = procOn() ? 1 : 0, bsk = R3E.C.sopen + '|' + od + '|' + shCloth() + '|' + shWeave() + '|' + pm + '|' + cf + '|' + R3E.SHZ[0].toFixed(3) + '|' + R3E.SHF.toFixed(3), bok = R3E.C.open + '|' + od + '|' + c.pok + '|' + !!(R3E.LAYER.drape && R3E.LAYER.drape.blackout === 'full') + '|' + !!(R3E.LAYER.drape && R3E.LAYER.drape.wide) + '|' + pm + '|' + cf + '|' + R3E.DZB.toFixed(3) + '|' + R3E.DZF.toFixed(3);      // 381·382·396·404·505번
      if (full || st.bs !== bsk) { st.bs = bsk;      // 381·503번(4층): 여닫을 때는 바뀐 겹만 + 지오메트리 제자리 재사용
      var sr, skipShE = !full && !!(st.shE && !st.shE.visible);
      if (one) {      // 396번: 속커튼 한 장(정한 쪽으로 모음) — 기존 레일 러너 물리 그대로
        var sn1 = c.ns, swMax1 = Math.max(0.05, vw), swMin1 = Math.min(c.smin, swMax1 * 0.9), ssg = od === 'right' ? 1 : -1;
        st.sr = runnerStep(st.sr, sn1, sdw, swMin1, swMax1);
        sr = ribbon(sdw, drawH, sn1, Math.min(0.016 + 0.012 * sgt, Math.max(0.006, c.zs - wallClear)), 'wave', -ssg, shem, true, st.sr.runs, st.sh.geometry, skipShE);
        clothN(sr.geo, !!sr.reused); if (st.sh.geometry !== sr.geo) setGeo(st.sh, sr.geo); st.shId.geometry = sr.geo; st.sh.position.set(vcx + ssg * vw / 2, drawCy, c.zs);
      } else {
        var sn = Math.max(3, Math.round(c.ns / 2)), swMax = Math.max(0.05, Math.min(c.cw / 2, vw / 2)), swMin = Math.min(c.smin, swMax * 0.9);
        st.sr = runnerStep(st.sr, sn, sdw, swMin, swMax);
        sr = R3E.C.sopen < 0.001 && !(!R3E.SHOFF && (procOn() || (bakeOn() && R3E.BAKE.tab))) ? ribbon(vw, drawH, c.ns, Math.min(0.016, Math.max(0.006, c.zs - wallClear)), 'wave', 1, shem, true, null, st.sh.geometry, skipShE) : ribbon2(vw, drawH, sn, Math.min(0.016 + 0.012 * sgt, Math.max(0.006, c.zs - wallClear)), shem, sdw, st.sr.runs, st.sh.geometry, skipShE);
        clothN(sr.geo, !!sr.reused); if (st.sh.geometry !== sr.geo) setGeo(st.sh, sr.geo); st.shId.geometry = sr.geo; st.sh.position.set(vcx - vw / 2, drawCy, c.zs);
      }
      setLines(st.shF, sr.fold); if (!skipShE) setLines(st.shE, sr.edge);
      if (st.shH.geometry.attributes && st.shH.geometry.attributes.position) setGeo(st.shH, new R3E.THREE.BufferGeometry());
      setLines(st.shHL, sr.hem);
      shSync(st, vw, c, sr);      // 403번: 셰이더에서 10cm 시접 · Beer-Lambert 통합 처리
      }
      var dwDraw = Math.min(c.dw, one ? vw : vw / 2);
      if (full || st.bo !== bok) { st.bo = bok;      // 381·503번: 겉커튼도 바뀔 때만 + 지오메트리 제자리 재사용
      if (one) {      // 396번: 겉커튼 한 장(주름 = 폭당 6개, 열면 정한 쪽으로 다 모임, 기존 레일 러너 물리 그대로)
        var dmin1 = Math.min(c.dmin, vw * 0.9), dsg = od === 'right' ? 1 : -1, dCur = od === 'right' ? st.r : st.l;
        st.dr = runnerStep(st.dr, c.n, dwDraw, dmin1, Math.max(0.05, vw));
        var r1 = ribbon(dwDraw, drawH, c.n, c.A, R3E.C.pleat, -dsg, R3E.DHEMV > 0.03 ? R3E.HEM * R3E.DHEMV : 0, false, st.dr.runs, dCur.m.geometry, false);
        clothN(r1.geo, !!r1.reused); if (dCur.m.geometry !== r1.geo) setGeo(dCur.m, r1.geo); dCur.id.geometry = r1.geo; dCur.m.position.set(vcx + dsg * vw / 2, drawCy, c.zd); dCur.p.size(dwDraw, drawH, 11);
        setLines(dCur.f, r1.fold); setLines(dCur.e, r1.edge); setLines(dCur.pn, r1.pin); setLines(dCur.h, r1.hem);
      } else {
        var dmin2 = Math.min(c.dmin, (vw / 2) * 0.9);
        st.dr = runnerStep(st.dr, c.n, dwDraw, dmin2, Math.max(0.05, vw / 2));
        [[st.l, -1], [st.r, 1]].forEach(function (a) {
          var d = a[0], sg = a[1], r = ribbon(dwDraw, drawH, c.n, c.A, R3E.C.pleat, -sg, R3E.DHEMV > 0.03 ? R3E.HEM * R3E.DHEMV : 0, false, st.dr.runs, d.m.geometry, false);
          clothN(r.geo, !!r.reused); if (d.m.geometry !== r.geo) setGeo(d.m, r.geo); d.id.geometry = r.geo; d.m.position.set(vcx + sg * vw / 2, drawCy, c.zd); d.p.size(dwDraw, drawH, 11);
          setLines(d.f, r.fold); setLines(d.e, r.edge); setLines(d.pn, r.pin); setLines(d.h, r.hem);
        });
      }
      }
      // 351·396번: 바닥 접지 음영 — 한 장이면 보이는 쪽 하나만, 양쪽이면 좌우 둘 다
      var fl = c.botY < 0.05, z0 = 0.0001, so = R3E.C.sopen >= 0.001, sw = one ? sdw : (so ? sdw : vw);
      [[st.gl, -1], [st.gr, 1]].forEach(function (a) { var s = a[0], showSide = !one || (od === 'left' ? a[1] === -1 : a[1] === 1); if (fl && showSide) s.scale.set(dwDraw * 1.1 + 0.1, 0.2 * 1.1 + 0.1, 1); else s.scale.set(z0, z0, 1); s.position.set(vcx + a[1] * (vw / 2 - dwDraw / 2), 0.002, c.zd); });
      if (one) {
        var sg1 = od === 'right' ? 1 : -1;
        if (fl) st.gs.scale.set(sw * 1.1 + 0.1, 0.1 * 1.1 + 0.1, 1); else st.gs.scale.set(z0, z0, 1);
        st.gs.position.set(vcx + sg1 * (vw / 2 - sw / 2), 0.002, c.zs);
        st.gs2.scale.set(z0, z0, 1);
      } else {
        [[st.gs, so ? -1 : 0], [st.gs2, 1]].forEach(function (a, j) { var s = a[0]; if (fl && (j === 0 || so)) s.scale.set(sw * 1.1 + 0.1, 0.1 * 1.1 + 0.1, 1); else s.scale.set(z0, z0, 1); s.position.set(vcx + a[1] * (vw / 2 - sw / 2), 0.002, c.zs); });
      }
  }
  // ───── 속커튼 비침 — 앱 비침 고르기(C안)를 이 공간의 창 위에 ─────
  // 비침 = 창밖 그림을 흐리게(흐림) + 속커튼 천이 덮는 만큼(덮개). 덮개는 속커튼 재료의 덮개 그림으로 폭마다, 흐림은 유리의 창밖 그림으로 폭마다 그린다
  // 견주는 중(고르기 · 속커튼 · 낮)에는 고른 벌의 누른 창 — 유리 앞만 넷으로 나눈다(커튼 전체를 나누면 양끝 폭이 벽 앞에 걸린다). 고른 단계의 폭이 넓어진다. 유리 밖 자락과 다른 창은 지금 단계로
  function stripsOf(gr, gi) {
    if (!cmpOn()) return null;
    var gs = groups(), si = R3E.S.csel < gs.length ? R3E.S.csel : 0; if (gi !== si) return null;
    var j = gr.js.indexOf(R3E.S.wsel) >= 0 ? R3E.S.wsel : gr.js[0], w = R3E.WINS[j], at = w.x - w.w / 2, ws = R3E.LV.map(function (x, i) { return R3E.C.sl === i ? 2 : 1; }), tot = ws.reduce(function (s, v) { return s + v; }, 0), list = [];
    ws.forEach(function (v, i) { var x1 = at + w.w * v / tot; list.push([at, x1, i]); at = x1; });
    return { j: j, list: list };
  }
  function paintSheer() {
    var k = roomReady() ? kindNow() : null, hasSh = k === 'double' || k === 'sheer', dl = lvNow(), gs = groups();
    var shBlkTab = window.RedamLight.fabric.blk();      // 빛 장부 D1: 원단표 하나(FAB sheer blk)에서, 값 그대로 [0.68, 0.85, 1.0, 1.0]      // 434번: 속지 비침 4단계별 바닥 직사광선 차광률(많이 비침 68% · 은은 85% · 낮 가림·중지 100%)
    gs.forEach(function (gr, gi) {      // 속커튼 덮개 — 폭마다 덮는 정도. 걷혀서 모이면 천이 겹쳐 덜 비친다(19판)
      var st = R3E.POOL['c' + gi]; if (!st || !st.live) return;
      if (st.shDep && st.shDep.userData.uShBlock) { var nb = shBlkTab[lvOf(gi)] != null ? shBlkTab[lvOf(gi)] : 0.85; if (st.shDep.userData.uShBlock.value !== nb) { st.shDep.userData.uShBlock.value = nb; R3E.PBR_OPT.markShadowDirty(); } }
      var c = CB(gr), ds1 = curDrawSpan(gr, c), vw = ds1.vw, x0 = ds1.vcx - vw / 2, sp = stripsOf(gr, gi), sRef = c.one ? vw : vw / 2, sdSpan = Math.max(0.01, c.one ? Math.min(c.sdw, vw) : vw), f = st.baked ? 1 : Math.min(3, sRef / Math.max(0.01, Math.min(c.sdw, sRef))), a0 = R3E.ltAlpha(R3E.LVA[lvOf(gi)]);      // 밤에는 바깥이 어두워 속커튼이 더 막아 보인다 · 396 · 404번
      var sig = [lvOf(gi) + '@' + R3E.LT.out.toFixed(2), vw.toFixed(3), x0.toFixed(3), c.openDir, sdSpan.toFixed(3), f.toFixed(2), sp ? sp.list.map(function (q) { return q[0].toFixed(3) + ',' + q[1].toFixed(3) + ',' + q[2]; }).join(';') : ''].join('|');
      if (st.asig === sig) return; st.asig = sig;
      var g = st.actx; g.fillStyle = R3E.gray(1 - Math.pow(1 - a0, f)); g.fillRect(0, 0, 512, 2);
      if (sp) sp.list.forEach(function (q) { var u0 = Math.round((c.openDir === 'right' ? (x0 + vw - q[1]) : (q[0] - x0)) / sdSpan * 512), u1 = Math.round((c.openDir === 'right' ? (x0 + vw - q[0]) : (q[1] - x0)) / sdSpan * 512); g.fillStyle = R3E.gray(R3E.LVA[q[2]]); g.fillRect(u0, 0, Math.max(1, u1 - u0), 2); });
      st.atex.needsUpdate = true; invalidate();
    });
    R3E.glassSync();
    invalidate();
  }
  function curBands() {      // [벽, 가로 시작, 가로 끝(벽 위 자리), 벽에서 띠 끝까지, 천 아랫단 높이]
    var out = [], k = kindNow();
    if (!R3E.A.win || !k || !R3E.WINS.length) return out;      // 창을 확인하기 전에는 천이 없음
    if (k === 'blind') R3E.WINS.forEach(function (w, j) { var b = BB(j); out.push([w.wall, b.cx - b.w / 2, b.cx + b.w / 2, b.zo + b.cd / 2 + R3E.CURGAP, b.bot]); });
    else groups().forEach(function (g) { var c = CB(g), rz = railZ(g.wall); out.push([g.wall, c.cx - c.cw / 2, c.cx + c.cw / 2, Math.max(rz.d, rz.s) + c.A + R3E.CURGAP, c.botY]); });
    return out;
  }
  function bandBox(b) {      // 띠 → 바닥 위 네모 [x0, x1, z0, z1] — 벽 0: 앞(z −) · 1: 오른쪽(x +, 벽 위 자리 = z) · 2: 뒤(z +, 자리 = −x) · 3: 왼쪽(x −, 자리 = −z)
    var W2 = R3E.R.W / 2, D2 = R3E.R.D / 2, a = b[1], c = b[2], d = b[3];
    return b[0] === 0 ? [a, c, -D2, -D2 + d] : b[0] === 1 ? [W2 - d, W2, a, c] : b[0] === 2 ? [-c, -a, D2 - d, D2] : [-W2, -W2 + d, -c, -a];
  }
  function curHit(it, push) {      // 가구가 천 앞 띠에 들어가 있나 — push면 벽에서 멀어지는 쪽으로 띠 밖까지 밀어냄
    var hit = false, sp = R3E.shapeOf(it), top = it.h + (sp.lift || 0);      // 352번: 벽에 띄운 거실장 · 벽걸이 TV는 떠 있는 만큼 윗면이 높음
    if (sp.ceil) return false;      // 352번: 천장형 에어컨은 커튼 앞 띠를 따지지 않음(커튼박스와 겹치는지 보려고 놓는 것)
    curBands().forEach(function (b) {
      if (b[4] >= top - 0.005) return;      // 천 아랫단이 가구보다 높음 → 밑으로 들어감
      var f = R3E.furBox(it), q = bandBox(b), k = 0.005;
      if (!(f[0] < q[1] - k && q[0] < f[1] - k && f[2] < q[3] - k && q[2] < f[3] - k)) return;
      hit = true; if (!push) return;
      if (b[0] === 0) it.z += q[3] - f[2]; else if (b[0] === 2) it.z -= f[3] - q[2]; else if (b[0] === 1) it.x -= f[1] - q[0]; else it.x += q[1] - f[0];
    });
    return hit;
  }
  function curClear(it) { return curHit(it, true); }
  function curtainTier() { return R3E.ZONE >= R3E.TIER[0] ? 0 : R3E.ZONE >= R3E.TIER[1] ? 1 : 2; }      // 큰 색 · 받치는 색 · 작은 색
  // 색 후보 — 커튼이 차지하는 넓이(자리)와 손님이 답한 느낌이 함께 정한다. 첫째가 권하는 색
  // ───── 걸린 원단(258번) — 앱에서 고른 원단 그대로 방에 건다. 시안의 색 후보 · 견본 원단 · 책자 번호는 뺐다 ─────
  function sheerHex() { return (R3E.LAYER.sheer && R3E.LAYER.sheer.hex) || R3E.SHEER0; }
  function curtainNow() {
    var k = roomReady() ? kindNow() : null; if (!k || k === 'sheer') return null;
    var f = k === 'blind' ? R3E.LAYER.blind : R3E.LAYER.drape;
    return f && f.hex ? { l: f.hex, r: f.hex } : null;      // 원단을 아직 안 골랐으면 빗금(모르는 색)
  }

  return { slPaintKind: slPaintKind, slPaint: slPaint, slNow: slNow, slSet: slSet, bandNow: bandNow, bandPat: bandPat, combiPhase: combiPhase, combiOpenT: combiOpenT, combiSnapOpen: combiSnapOpen, bandUv: bandUv, perfOpen: perfOpen, slatP: slatP, slatMm: slatMm, slitKind: slitKind, blThru: blThru, blOpen: blOpen, sheerMode: sheerMode, mkTrackGeo: mkTrackGeo, mkCassetteGeo: mkCassetteGeo, mkBotBarGeo: mkBotBarGeo, mkCordGeo: mkCordGeo, clothN: clothN, mkDrape: mkDrape, mkSet: mkSet, mkBlind: mkBlind, railZ: railZ, pokAuto: pokAuto, CB: CB, szOf: szOf, seedCur: seedCur, BB: BB, blOf: blOf, sWaveOn: sWaveOn, bakeOn: bakeOn, procOn: procOn, bakeLoad: bakeLoad, procCurtain: procCurtain, bakedRibbon: bakedRibbon, memNow: memNow, memTab: memTab, pinchTab: pinchTab, pinchShade: pinchShade, shCloth: shCloth, shWeave: shWeave, shTexMake: shTexMake, shTex: shTex, bakedSheer: bakedSheer, bakedSheerR: bakedSheerR, shGlowSet: shGlowSet, shBgSet: shBgSet, shCovRaw: shCovRaw, shCov: shCov, zSoft: zSoft, sheerK: sheerK, shSync: shSync, shWSet: shWSet, leadAmt: leadAmt, leadFull: leadFull, leadMix: leadMix, endFlat: endFlat, fnoise: fnoise, freeMid: freeMid, ribbon: ribbon, ribbon2: ribbon2, bandGeo: bandGeo, quadPush: quadPush, quadPush4: quadPush4, slatGlow: slatGlow, blindGeo: blindGeo, blindsGeo: blindsGeo, slitGo: slitGo, openGeo: openGeo, runnerStep: runnerStep, runnerReset: runnerReset, curDrawSpan: curDrawSpan, curSet: curSet, stripsOf: stripsOf, paintSheer: paintSheer, curBands: curBands, bandBox: bandBox, curHit: curHit, curClear: curClear, curtainTier: curtainTier, sheerHex: sheerHex, curtainNow: curtainNow };
  };
})();
