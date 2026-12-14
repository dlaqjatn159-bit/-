(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['room3d-build.js']='20261535';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// room3d-build.js — 입체 방 방 짓기 묶음(코드 정리 4단계 · 문서 #1021 · AI 할 일 #274)
//  room3d.js 엔진에서 방 짓기 함수 25개(벽 · 천장 · 바닥 짓기(layout) · 창 유리 · 샤시 · 몰딩 · 창 너머 통로 · 창밖 잇기)를 옮겨 왔습니다. 함수 글은 그대로입니다.
//  상태 값은 엔진에 그대로 있고, 여기서는 R3E.이름으로 읽고 씁니다(R3E = 엔진이 넘겨주는 창구 — 다른 묶음의 함수도 R3E로 부릅니다).
//  엔진에 남은 함수(clamp · invalidate 등)는 맨 위에서 같은 이름으로 받아 둡니다. 벽 · 창 · 커튼 벌을 세는 작은 도우미(wlen · groups · span 등)는 모두가 쓰므로 엔진에 둡니다.
(function () {
  'use strict';
  window.RedamRoom3DBuild = function (R3E) {
  var boxSeg = R3E.boxSeg, clamp = R3E.clamp, flrNow = R3E.flrNow, flrNum = R3E.flrNum, groups = R3E.groups, hexOk = R3E.hexOk, hideP = R3E.hideP, hrDraw = R3E.hrDraw, invalidate = R3E.invalidate, kindNow = R3E.kindNow, lines = R3E.lines, mesh = R3E.mesh, moldOnNow = R3E.moldOnNow, pool = R3E.pool, railOnNow = R3E.railOnNow, roomReady = R3E.roomReady, sashHexNow = R3E.sashHexNow, scnNow = R3E.scnNow, scnParse = R3E.scnParse, setEdges = R3E.setEdges, setGeo = R3E.setGeo, setLines = R3E.setLines, sm = R3E.sm, wlen = R3E.wlen;

  function applySash() {
    var hx = sashHexNow(), L0 = R3E.lab(hx).L;
    R3E.sashMat.color.set(hx);
    R3E.SASH_LINE_LIGHT = L0 < 40;
    if (R3E.SASH_LINE_LIGHT) { R3E.sashLineMat.color.set('#E6E2DA'); R3E.SASH_LINE_BASE = 0.14; }      // 408번: 모형 만화선 완화
    else { R3E.sashLineMat.color.set(R3E.INK); R3E.SASH_LINE_BASE = L0 < 65 ? 0.15 : 0.16; }
    R3E.sashLineMat.opacity = R3E.SASH_LINE_BASE;
  }
  function houseSyncOut(scn, flr, sash, mold, rail) {
    if (R3E.GUEST || R3E.QUICK || typeof getHouseTaste !== 'function') return;
    var ht = getHouseTaste(); if (!ht || typeof ht !== 'object') return;
    var sk = scn ? scnParse(scn) : null;
    if (sk) ht.view = sk;      // 423번: 같은 집 다른 방도 창밖 세트 상속
    if (flr != null) ht.floor = flrNum(flr, sk || scnNow());
    if (sash && hexOk(sash)) ht.sash = hexOk(sash);
    if (typeof mold === 'boolean') ht.mold = mold;      // 408번: 같은 집 다른 방도 몰딩 선택 상속
    if (typeof rail === 'boolean') ht.rail = rail;      // 410번: 같은 집 다른 방도 창밖 3D 난간 선택 상속
  }
  function mkAOQuads(list) {      // 각 항목: [ax,ay,az, bx,by,bz, cx,cy,cz, dx,dy,dz] (a-b 모서리 v=0, c-d 끝 v=1)
    var n = list.length; if (!n) return new R3E.THREE.BufferGeometry();
    var P = new Float32Array(n * 12), U = new Float32Array(n * 8), I = new Uint16Array(n * 6), i, q, vo, po, uo, io;
    for (i = 0; i < n; i++) {
      q = list[i]; vo = i * 4; po = vo * 3; uo = vo * 2; io = i * 6;
      P[po] = q[0]; P[po + 1] = q[1]; P[po + 2] = q[2]; P[po + 3] = q[3]; P[po + 4] = q[4]; P[po + 5] = q[5];
      P[po + 6] = q[6]; P[po + 7] = q[7]; P[po + 8] = q[8]; P[po + 9] = q[9]; P[po + 10] = q[10]; P[po + 11] = q[11];
      U[uo] = 0; U[uo + 1] = 0; U[uo + 2] = 1; U[uo + 3] = 0; U[uo + 4] = 1; U[uo + 5] = 1; U[uo + 6] = 0; U[uo + 7] = 1;
      I[io] = vo; I[io + 1] = vo + 1; I[io + 2] = vo + 2; I[io + 3] = vo; I[io + 4] = vo + 2; I[io + 5] = vo + 3;
    }
    var g = new R3E.THREE.BufferGeometry(); g.setAttribute('position', new R3E.THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new R3E.THREE.BufferAttribute(U, 2)); g.setIndex(new R3E.THREE.BufferAttribute(I, 1)); return g;
  }
  function ensureOutside() {
    if (R3E.OUT3D || !window.RedamOutside3D) return R3E.OUT3D;
    R3E.OUT3D = window.RedamOutside3D.create(R3E.THREE, R3E.renderer, { onEnvReady: function () { if (R3E.ALIVE) { R3E.PBR_OPT.markBounceDirty(); invalidate(); } } /* 빛 장부 D1 보완: 창밖 하늘 · 그림이 바뀌면 방 반사 지도(6면에 창밖을 함께 찍음)도 다시 */ });
    return R3E.OUT3D;
  }
  function bayIdxNow() {
    var peers = R3E.PEER.peers || [];
    if (!peers.length) return 0;
    var cnt = 0, i;
    for (i = 0; i < peers.length; i++) {
      var pr = peers[i]; if (!pr || typeof pr !== 'object') continue;
      if (R3E.PEER.id != null ? pr.id === R3E.PEER.id : (pr.name === R3E.PEER.name && !R3E.BLD)) break;
      cnt++;
    }
    return cnt;
  }
  function bayOffsetM() { return R3E.BAYOFF_M[bayIdxNow() % R3E.BAYOFF_M.length]; }
  function wall0FaceDeg() {
    var d = R3E.A.dir && R3E.A.dir.length ? R3E.A.dir : (R3E.P && R3E.P.dir && R3E.P.dir.length ? R3E.P.dir : ['남']);
    var sx = 0, cy = 0, i;
    for (i = 0; i < d.length; i++) {
      if (R3E.WAZ[d[i]] == null) continue;
      var rad = R3E.WAZ[d[i]] * Math.PI / 180;
      sx += Math.sin(rad); cy += Math.cos(rad);
    }
    var dirAz = (sx || cy) ? Math.atan2(sx, cy) * 180 / Math.PI : 0;
    var wa = [0, 0, 0, 0], mw = 0;
    R3E.WINS.forEach(function (w) { wa[w.wall] += w.w * (w.top - w.sill); });
    for (i = 1; i < 4; i++) if (wa[i] > wa[mw] + 0.0001) mw = i;
    var wOff = mw === 1 ? -90 : mw === 2 ? 180 : mw === 3 ? 90 : 0;
    return dirAz + wOff;
  }
  function syncOutside(instant) {
    var out = ensureOutside();
    if (!out) return null;
    var qf = R3E.QUICK && !R3E.QLT;
    var sk = qf ? [0, 42] : R3E.sunSky();
    var hr = qf ? 13.5 : hrDraw();
    var wxv = qf ? 0 : R3E.LT.wxv, wxSun = qf ? 1.0 : R3E.wxSunF(R3E.LT.wxv);
    var wMask = 0, pts = [], i;
    for (i = 0; i < R3E.WINS.length; i++) {
      var w = R3E.WINS[i];
      wMask |= (1 << w.wall);
      if (R3E.WG[w.wall]) {
        R3E.WG[w.wall].updateMatrixWorld();
        var wp = new R3E.THREE.Vector3(w.x, (w.sill + w.top) * 0.5, -R3E.R.T - 0.3).applyMatrix4(R3E.WG[w.wall].matrixWorld);
        var wn = R3E.WALLS[w.wall].n.clone().negate();
        pts.push({ pos: wp, n: wn });
      }
    }
    return out.sync({
      preset: scnNow(), azDeg: sk[0], elDeg: sk[1], faceDeg: wall0FaceDeg(), hr: hr,
      wxv: wxv, wxSun: wxSun, floor: flrNow(), bayX: bayOffsetM(),
      W: R3E.R.W, D: R3E.R.D, T: R3E.R.T, wallsMask: wMask || 1, winPts: pts, instant: !!instant, ver: R3E.WINS.reduce(function (m, w) { return Math.max(m, R3E.verD(w)); }, 0) /* 베란다: 창 가까운 실외기 · 우수관을 바깥 샷시 밖으로 */
    });
  }
  function glassMaskMat(ref) {      // 420번: 창별 고유 스텐실 번호(1~250)를 기록(난간·처마끼리 이웃 창에 번지지 않고 바깥은 ≠0으로 공유)
    return new R3E.THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: true, side: R3E.THREE.FrontSide, stencilWrite: true, stencilRef: ref || 1, stencilFunc: R3E.THREE.AlwaysStencilFunc, stencilZPass: R3E.THREE.ReplaceStencilOp, stencilFail: R3E.THREE.KeepStencilOp, stencilZFail: R3E.THREE.KeepStencilOp });
  }
  function glassReflMat(ref) {      // 408·420번: 3D 난간·바깥 앞쪽 유리 프레넬 실내 반사막(Layer 5)
    var m = new R3E.THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, depthTest: true, toneMapped: false, side: R3E.THREE.FrontSide, stencilWrite: true, stencilRef: ref || 1, stencilFunc: R3E.THREE.EqualStencilFunc, stencilZPass: R3E.THREE.KeepStencilOp, stencilFail: R3E.THREE.KeepStencilOp, stencilZFail: R3E.THREE.KeepStencilOp });
    var U = m.userData.gl = { half: { value: new R3E.THREE.Vector2(1, 1) } };
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uGlRefl = R3E.GLSU.uGlRefl; sh.uniforms.uGlReflK = R3E.GLSU.uGlReflK; sh.uniforms.uGlHalf = U.half;
      sh.vertexShader = 'varying vec2 vGlP;\nvarying vec3 vGlWPos;\nvarying vec3 vGlWNrm;\nuniform vec2 uGlHalf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGlP = clamp(position.xy / max(uGlHalf, vec2(0.01)), -1.0, 1.0);\n\tvGlWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n\tvGlWNrm = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));');
      sh.fragmentShader = 'varying vec2 vGlP;\nvarying vec3 vGlWPos;\nvarying vec3 vGlWNrm;\nuniform vec3 uGlRefl;\nuniform float uGlReflK;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tvec3 gV = normalize(cameraPosition - vGlWPos);\n\tfloat gNdv = clamp(abs(dot(normalize(vGlWNrm), gV)), 0.0, 1.0);\n\tfloat gFres = 0.04 + 0.96 * pow(1.0 - gNdv, 4.0);\n\tfloat gSheen = smoothstep(0.18, 0.88, 0.5 + 0.5 * sin((vGlP.x * 0.7 + vGlP.y * 1.1) * 2.1)) * smoothstep(-0.4, 0.7, vGlP.y);\n\tfloat gA = clamp(gFres * (0.14 + 0.54 * uGlReflK) + gSheen * uGlReflK * 0.10, 0.01, 0.42);\n\tdiffuseColor = vec4(uGlRefl, gA);').replace('#include <colorspace_fragment>', '');
    };
    return m;
  }
  function glassSync() {
    var qf = R3E.QUICK && !R3E.QLT, sd = R3E.skyDayK(R3E.sunSky()[1]), gc = qf ? [1, 1, 1] : R3E.ltGlass(), uN = qf ? 0 : 1 - sm(R3E.NIGHT, 0.42, sd);
    var Lc = R3E.ltLampCol(), inLit = qf ? 0 : clamp((R3E.LT.onv * 0.85 + R3E.LT.covev * 0.45) * Math.min(1.2, R3E.LT.brv), 0, 1);
    var nlR = qf ? 0 : clamp(R3E.nlK() * R3E.nlS() * 0.35, 0, 0.35);
    var nReflK = 0.03 + 0.08 * nlR + 0.58 * inLit;      // 421번: 밤 불 끔에는 유리가 흰색으로 빛나지 않게(불 켤수록 실내 반사 강화)
    var rK = qf ? 0.10 : clamp(0.11 * (1 - uN) + nReflK * uN, 0.025, 0.72);
    var darkR = 0.14 + 0.18 * nlR, darkG = 0.17 + 0.20 * nlR, darkB = 0.23 + 0.24 * nlR;
    var nR = darkR + (Lc[0] * 0.86 - darkR) * inLit, nG = darkG + (Lc[1] * 0.84 - darkG) * inLit, nB = darkB + (Lc[2] * 0.82 - darkB) * inLit;
    R3E.GLSU.uGlRefl.value.set(0.92 + (nR - 0.92) * uN, 0.94 + (nG - 0.94) * uN, 0.96 + (nB - 0.96) * uN);
    R3E.GLSU.uGlReflK.value = rK;
    if (typeof R3E.sashLineMat !== 'undefined') R3E.sashLineMat.opacity = R3E.SASH_LINE_BASE * (R3E.SASH_LINE_LIGHT ? (1 - uN * (1 - inLit) * 0.78) : (1 - uN * (1 - inLit) * 0.35));      // 421번: 밤 불 끔 창틀 윤곽선 과노출 방지
    var hEm = 0.0;      // 421번: 미선택 빗금 면이 밤 불 끔에 하얗게 발광하지 않게 — 481번: 낮에도 걷음(빛 근원 없음 — 빗금 면 · 천은 방 빛만큼만 밝게)
    if (typeof R3E.WALLS !== 'undefined') { R3E.WALLS.forEach(function (w) { if (w.p && w.p.hex == null) w.p.mat.emissiveIntensity = hEm; }); }
    if (typeof R3E.floorP !== 'undefined' && R3E.floorP.hex == null) R3E.floorP.mat.emissiveIntensity = hEm;
    if (typeof R3E.ceilP !== 'undefined' && R3E.ceilP.hex == null) R3E.ceilP.mat.emissiveIntensity = hEm;
    if (typeof R3E.POOL !== 'undefined') { for (var pk in R3E.POOL) { var po = R3E.POOL[pk]; if (!po) continue; if (po.kind === 'set') { if (po.l && po.l.p && po.l.p.hex == null) po.l.p.mat.emissiveIntensity = hEm; if (po.r && po.r.p && po.r.p.hex == null) po.r.p.mat.emissiveIntensity = hEm; } else if (po.kind === 'blind') { if (po.p && po.p.hex == null) po.p.mat.emissiveIntensity = hEm; if (po.ps && po.ps.hex == null) po.ps.mat.emissiveIntensity = hEm; } } }
    if (typeof portalSyncLight === 'function') portalSyncLight(gc, uN);      // 410번: 3D 난간·외벽 턱 낮/밤 밝기 동기화
  }
  // 410·420번: 창별 스텐실(1~250)로 난간·처마 이웃 창 겹침 0% + outside3d는 ≠0으로 단일 공유
  function mkPortalRailMat(ref) { return new R3E.THREE.MeshStandardMaterial({ color: '#3E3C39', roughness: 0.90, metalness: 0.06, envMapIntensity: 0.16, stencilWrite: true, stencilRef: ref || 1, stencilFunc: R3E.THREE.EqualStencilFunc, stencilZPass: R3E.THREE.KeepStencilOp, stencilFail: R3E.THREE.KeepStencilOp, stencilZFail: R3E.THREE.KeepStencilOp }); }      // 433번: 무광 분체도장 난간(좌우 이동·속커튼 닫힘 시 하얀 반사광 선 차단)
  function mkPortalArchMat(ref) { return new R3E.THREE.MeshStandardMaterial({ color: '#D6D1C8', roughness: 0.88, metalness: 0.0, stencilWrite: true, stencilRef: ref || 1, stencilFunc: R3E.THREE.EqualStencilFunc, stencilZPass: R3E.THREE.KeepStencilOp, stencilFail: R3E.THREE.KeepStencilOp, stencilZFail: R3E.THREE.KeepStencilOp }); }
  function portalSyncLight(gc, uN) {
    R3E.PORTAL_LC.gc = gc; R3E.PORTAL_LC.uN = uN;
    var dK = 1 - uN * 0.78;
    var rr = 0.24 * gc[0] * dK + 0.022 * uN, rg = 0.23 * gc[1] * dK + 0.025 * uN, rb = 0.22 * gc[2] * dK + 0.032 * uN;      // 421번: 밤 난간·외벽 처마가 창 테두리에서 하얗게 뜨지 않게
    var ar = 0.84 * gc[0] * dK + 0.042 * uN, ag = 0.82 * gc[1] * dK + 0.048 * uN, ab = 0.78 * gc[2] * dK + 0.062 * uN;
    for (var k in R3E.POOL) {
      var o = R3E.POOL[k];
      if (!o || o.kind !== 'glass') continue;
      if (o.pRail && o.pRail.material) o.pRail.material.color.setRGB(rr, rg, rb, R3E.THREE.SRGBColorSpace);      // 433번: sRGB 차콜 색 유지(선형 오적용으로 은빛·하얀 선 뜨던 현상 차단)
      if (o.pArch && o.pArch.material) o.pArch.material.color.setRGB(ar, ag, ab);
    }
  }
  function mergeBoxesGeo(list) {      // 410번: 다수의 3D 난간·처마 부재를 1개 BufferGeometry(draw call 1번)로 합침
    var n = list.length; if (!n) return new R3E.THREE.BufferGeometry();
    var pos = new Float32Array(n * 24 * 3), nrm = new Float32Array(n * 24 * 3), idx = new Uint16Array(n * 36);
    var ref = new R3E.THREE.BoxGeometry(1, 1, 1), rp = ref.attributes.position.array, rn = ref.attributes.normal.array, ri = ref.index.array;
    for (var i = 0; i < n; i++) {
      var b = list[i], sx = b[0], sy = b[1], sz = b[2], cx = b[3], cy = b[4], cz = b[5], vo = i * 24, po = vo * 3, io = i * 36, k;
      for (k = 0; k < 72; k += 3) { pos[po + k] = rp[k] * sx + cx; pos[po + k + 1] = rp[k + 1] * sy + cy; pos[po + k + 2] = rp[k + 2] * sz + cz; nrm[po + k] = rn[k]; nrm[po + k + 1] = rn[k + 1]; nrm[po + k + 2] = rn[k + 2]; }
      for (k = 0; k < 36; k++) idx[io + k] = ri[k] + vo;
    }
    ref.dispose();
    var g = new R3E.THREE.BufferGeometry();
    g.setAttribute('position', new R3E.THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new R3E.THREE.BufferAttribute(nrm, 3));
    g.setIndex(new R3E.THREE.BufferAttribute(idx, 1));
    return g;
  }
  function buildPortal(o, w, h, sill, T, vd, wx, L, H, HP) {      // 410·420번: 한국 아파트 3D 발코니 난간(표준 1.15m / 일반창 안전 난간) + 외벽 처마·발코니 턱
    var rw = w + 0.72, zr = -T - 0.22, full = sill < 0.35;
    var y0 = full ? 0.0 : sill + 0.03;
    var yTop = full ? Math.min(sill + h - 0.12, 1.15) : Math.min(sill + h - 0.12, sill + 0.56);
    var rails = [];
    if (yTop - y0 > 0.18) {
      rails.push([rw, 0.036, 0.052, 0, yTop - 0.018, zr]);      // 상부 핸드레일
      rails.push([rw, 0.022, 0.030, 0, y0 + 0.07, zr]);        // 하부 가로 바
      var span = Math.max(0.4, rw - 0.12), np = Math.max(2, Math.round(span / 1.15) + 1), i, px;
      for (i = 0; i < np; i++) {
        px = -span / 2 + span * i / (np - 1);
        rails.push([0.032, yTop - y0, 0.036, px, (y0 + yTop) / 2, zr]);      // 수직 메인 지주
      }
      var balH = Math.max(0.08, yTop - y0 - 0.10), nb = Math.max(3, Math.floor(span / 0.115));
      for (i = 1; i < nb; i++) {
        px = -span / 2 + span * i / nb;
        rails.push([0.011, balH, 0.016, px, y0 + 0.07 + balH / 2, zr]);      // 11.5cm 간격 슬림 세로 안전 살
      }
      [-1, 1].forEach(function (sd) {      // 외벽 고정 브래킷
        var bx0 = sd * (w / 2 + 0.12);
        rails.push([0.026, 0.026, 0.22, bx0, yTop - 0.02, -T - 0.11]);
        rails.push([0.026, 0.026, 0.22, bx0, y0 + 0.07, -T - 0.11]);
      });
    }
    setGeo(o.pRail, mergeBoxesGeo(rails));
    var arch = [
      [rw + 0.4, 0.10, 0.34, 0, sill + h + 0.05, -T - 0.17],      // 창 상단 외벽 처마 턱(올려다볼 때 깊이감)
      [0.24, h + 0.30, 0.28, -w / 2 - 0.14, sill + h / 2, -T - 0.14],      // 좌측 외벽 기둥 턱
      [0.24, h + 0.30, 0.28,  w / 2 + 0.14, sill + h / 2, -T - 0.14]       // 우측 외벽 기둥 턱
    ];
    if (full) arch.push([rw + 0.4, 0.08, 0.34, 0, -0.04, -T - 0.17]);      // 발코니 외부 바닥 슬래브 턱
    setGeo(o.pArch, mergeBoxesGeo(arch));
    // 베란다(결정 대기 #84 ② · 문서 #1113 9나): 창 밖 깊이 vd(m)에 베란다 바닥 · 윗집 바닥 판(베란다 천장) · 난간벽 · 바깥 샷시 틀을 실제로 지음 — 해 그림자 지도가 이것을 보아 높은 해가 덜 들고 틀 그림자가 저절로 짐
    //  (장부 light-core.js verK는 그림이 못 세는 하늘빛 · 바깥 유리 몫만 — 두 번 깎지 않음). 창마다 그 벽 길이 + 양옆 1.5 m를 덮는 같은 판(이웃 창과 겹쳐도 창별 스텐실이라 한 번씩만 보임)
    o.ver = vd > 0 ? vd : 0; o.pVer.visible = o.ver > 0;
    if (!(o.ver > 0)) { setGeo(o.pVer, new R3E.THREE.BufferGeometry()); return; }
    var vw = (L || w) + 3.0, vc = -(wx || 0), zo = -T - o.ver, hp = HP > 0 ? HP : window.RedamLight && window.RedamLight.ver ? window.RedamLight.ver.hp : 0.15, hc = H || (sill + h + 0.05), vb = [
      [vw, 0.18, o.ver + 0.02, vc, -0.11, -T - o.ver / 2],      /* 베란다 바닥(방보다 2 cm 낮음) */
      [vw, 0.20, o.ver + 0.35, vc, hc + 0.10, -T - (o.ver + 0.35) / 2],      /* 윗집 바닥 판 = 베란다 천장(커튼박스 안 높이 + 5 cm — 부르는 곳에서 H로 받음, 바깥 샷시보다 35 cm 더 나옴) */
      [vw, hp + 0.02, 0.16, vc, (hp - 0.02) / 2, zo - 0.08],      /* 바깥 샷시 아래 벽(전창 15 cm 턱 · 반창 90 cm 허리 벽 — 부르는 곳에서 HP로 받음, 장부와 같은 값 R3E.verHp) */
      [vw, 0.07, 0.10, vc, hp + 0.035, zo + 0.05], [vw, 0.07, 0.10, vc, hc - 0.035, zo + 0.05]      /* 바깥 샷시 아래 · 위 틀 */
    ];
    for (var mx = vc - vw / 2 + 0.55; mx < vc + vw / 2; mx += 1.1) vb.push([0.07, hc - hp, 0.10, mx, (hc + hp) / 2, zo + 0.05]);      // 바깥 샷시 세로 틀(1.1 m마다 — 미닫이 짝이 만나는 자리)
    setGeo(o.pVer, mergeBoxesGeo(vb));
  }
  function portalSetWinRef(o, ref) {      // 420번: 창별 고유 스텐실 번호(1~250) 배정(난간·처마 이웃 창 침범 차단)
    if (o.stRef === ref) return;
    o.stRef = ref;
    [o.m, o.pArch, o.pRail, o.glRefl].forEach(function (x) { if (x && x.material) x.material.stencilRef = ref; });
  }
  function portalSyncVis() {
    var on = railOnNow(), gon = R3E.GLS.k > 0.001;
    for (var k in R3E.POOL) {
      var o = R3E.POOL[k];
      if (o && o.kind === 'glass' && o.portal) {
        o.portal.visible = o.live && gon;
        o.pRail.visible = o.live && gon && on && !(o.ver > 0);      // 베란다: 베란다가 그 자리
        o.pArch.visible = o.live && gon && !(o.ver > 0);
        if (o.glRefl) o.glRefl.visible = o.live && gon;
      }
    }
    portalSyncLight(R3E.PORTAL_LC.gc, R3E.PORTAL_LC.uN);
  }
  function mkGlass() {      // 410·420번: m(스텐실 1..250 마스크) → pArch/pRail(3D 난간) → [outside3d ≠0] → Layer 5 glRefl(프레넬 반사)
    var o = { kind: 'glass', stRef: 1, m: mesh(glassMaskMat(1)), g: new R3E.THREE.Group(), t: lines(R3E.tickMat), portal: new R3E.THREE.Group(), pRail: mesh(mkPortalRailMat(1)), pArch: mesh(mkPortalArchMat(1)), glRefl: mesh(glassReflMat(1)) };
    o.m.renderOrder = 900;
    o.pArch.renderOrder = o.pRail.renderOrder = 901;
    o.glRefl.layers.set(5); o.glRefl.renderOrder = 1; o.glRefl.position.z = 0.001;
    [o.pRail, o.pArch, o.glRefl].forEach(function (x) { x.userData.noSun = true; x.raycast = function () {}; });
    o.m.userData.noSun = true;
    o.portal.add(o.pArch, o.pRail);
    o.pVer = mesh(o.pArch.material); o.pVer.renderOrder = 901; o.pVer.castShadow = o.pVer.receiveShadow = true; o.pVer.raycast = function () {}; o.pVer.visible = false; o.portal.add(o.pVer);      // 베란다(결정 대기 #84 ②): 외벽 턱 재질을 함께 씀 — 창별 스텐실 번호 · 낮밤 밝기가 그대로 따라감
    o.m.add(o.glRefl);
    return o;
  }
  // 벽 한 장 — 창 자리를 비우고 짓는다. 칸으로 나눠 창이 아닌 칸만 채우므로 창이 바닥에 닿거나 서로 겹쳐도 된다
  function wallGeo(len, ext, H, T, holes) {
    function grid(x0, x1) {
      var xs = [x0, x1], ys = [0, H];
      function uq(a) { a.sort(function (p, q) { return p - q; }); return a.filter(function (v, i) { return !i || v - a[i - 1] > 0.0005; }); }
      holes.forEach(function (h) { xs.push(clamp(h[0], x0, x1), clamp(h[1], x0, x1)); ys.push(clamp(h[2], 0, H), clamp(h[3], 0, H)); });
      xs = uq(xs); ys = uq(ys);
      return { xs: xs, ys: ys, hole: function (i, j) {
        if (i < 0 || j < 0 || i >= xs.length - 1 || j >= ys.length - 1) return false;
        var cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
        return holes.some(function (h) { return cx > h[0] && cx < h[1] && cy > h[2] && cy < h[3]; });
      } };
    }
    function quad(P, I, a, b, c, d) { var n = P.length / 3; P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    function geo(P, I, U) { var g = new R3E.THREE.BufferGeometry(); g.setAttribute('position', new R3E.THREE.Float32BufferAttribute(P, 3)); if (U) g.setAttribute('uv', new R3E.THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }      // 403번: PBR 벽 조명을 위한 법선 계산
    var F = grid(-len / 2, len / 2), B = grid(-ext / 2, ext / 2), fp = [], fi = [], fu = [], bp = [], bi = [], ln = [], e = 0.002, i, j, a, b, c, d, h4, n4;
    for (i = 0; i < F.xs.length - 1; i++) for (j = 0; j < F.ys.length - 1; j++) {      // 벽 겉(색이 칠해지는 면)
      if (F.hole(i, j)) continue;
      a = F.xs[i]; b = F.xs[i + 1]; c = F.ys[j]; d = F.ys[j + 1];
      quad(fp, fi, [a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0]);
      fu.push(a / len + 0.5, c / H, b / len + 0.5, c / H, b / len + 0.5, d / H, a / len + 0.5, d / H);
    }
    var x0 = -ext / 2, x1 = ext / 2, nx = B.xs.length - 1, ny = B.ys.length - 1;
    for (i = 0; i < nx; i++) for (j = 0; j < ny; j++) {      // 벽 몸
      if (B.hole(i, j)) continue;
      a = B.xs[i]; b = B.xs[i + 1]; c = B.ys[j]; d = B.ys[j + 1];
      quad(bp, bi, [a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0]); quad(bp, bi, [a, c, -T], [b, c, -T], [b, d, -T], [a, d, -T]);
      if (B.hole(i - 1, j)) quad(bp, bi, [a, c, 0], [a, d, 0], [a, d, -T], [a, c, -T]);      // 창 옆 · 위 · 아래로 드러나는 벽 두께
      if (B.hole(i + 1, j)) quad(bp, bi, [b, c, 0], [b, d, 0], [b, d, -T], [b, c, -T]);
      if (B.hole(i, j - 1)) quad(bp, bi, [a, c, 0], [b, c, 0], [b, c, -T], [a, c, -T]);
      if (B.hole(i, j + 1)) quad(bp, bi, [a, d, 0], [b, d, 0], [b, d, -T], [a, d, -T]);
    }
    quad(bp, bi, [x0, H, 0], [x1, H, 0], [x1, H, -T], [x0, H, -T]); quad(bp, bi, [x0, 0, 0], [x0, H, 0], [x0, H, -T], [x0, 0, -T]); quad(bp, bi, [x1, 0, 0], [x1, H, 0], [x1, H, -T], [x1, 0, -T]);
    // 선: 벽 상자의 모서리 + 창 자리의 테두리(앞 · 뒤)와 귀마다 두께 선
    [0, -T].forEach(function (z) { ln.push(x0, 0, z, x1, 0, z, x1, 0, z, x1, H, z, x1, H, z, x0, H, z, x0, H, z, x0, 0, z); });
    [[x0, 0], [x1, 0], [x1, H], [x0, H]].forEach(function (p) { ln.push(p[0], p[1], 0, p[0], p[1], -T); });
    for (i = 0; i < nx; i++) for (j = -1; j < ny; j++) {
      if (j >= 0 && i < nx - 1 && B.hole(i, j) !== B.hole(i + 1, j)) [e, -T].forEach(function (z) { ln.push(B.xs[i + 1], B.ys[j], z, B.xs[i + 1], B.ys[j + 1], z); });
      if (j < ny - 1 && B.hole(i, j) !== B.hole(i, j + 1)) [e, -T].forEach(function (z) { ln.push(B.xs[i], B.ys[j + 1], z, B.xs[i + 1], B.ys[j + 1], z); });
    }
    for (i = 1; i < nx; i++) for (j = 0; j < ny; j++) {
      h4 = [B.hole(i - 1, j - 1), B.hole(i, j - 1), B.hole(i - 1, j), B.hole(i, j)]; n4 = h4.filter(Boolean).length;
      if (n4 === 1 || n4 === 3 || (n4 === 2 && h4[0] === h4[3])) ln.push(B.xs[i], B.ys[j], e, B.xs[i], B.ys[j], -T);
    }
    return { body: geo(bp, bi), face: geo(fp, fi, fu), lines: ln };
  }
  // 샷시 — 사장님이 주신 사진(거실 분합문 · 방 창 · 베란다 창)을 따라 짓는다.
  // 틀은 벽 두께를 채우고 벽보다 조금 나오며 아래쪽(레일)이 더 두껍다. 창짝은 앞뒤 두 줄에 엇갈려 서고 유리는 맨 뒤에 있다.
  // 2짝: 반반, 손잡이는 양 바깥 선대(창틀에 잠기는 쪽) / 3짝: 가운데 넓은 고정창 + 양옆 작은 문(거실 분합문의 흔한 꼴 — 4 m면 1 · 2 · 1 m, 드나드는 문은 양옆) / 4짝: 양 끝 고정 + 가운데 두 짝이 만나 잠김(손잡이는 가운데)
  // 바닥까지 오는 창(문 꼴)은 아래 틀이 낮고 손잡이가 허리 높이에 짙은 색으로, 턱이 있는 창은 가운데 높이에 은색으로
  function ringGeo(w, h, sl, st, sb, depth) {      // 옆 · 위 · 아래 두께가 다른 네모 테
    var sh = new R3E.THREE.Shape(), ho = new R3E.THREE.Path();
    sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h); sh.lineTo(-w / 2, h); sh.lineTo(-w / 2, 0);
    ho.moveTo(-w / 2 + sl, sb); ho.lineTo(-w / 2 + sl, h - st); ho.lineTo(w / 2 - sl, h - st); ho.lineTo(w / 2 - sl, sb); ho.lineTo(-w / 2 + sl, sb);
    sh.holes.push(ho);
    return new R3E.THREE.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false, curveSegments: 1 });
  }
  function sashN(w) { var iw = w.w - 0.11; return w.n || (iw < 0.5 ? 1 : iw <= 2.3 ? 2 : 3); }      // 창짝 수 — 사장님이 고른 값(폰 실측 · 창을 다시 누르기)이 먼저, 없으면 폭을 보고 (결정 #386)
  function sash(o, w, h, sill, T, zG, n, cu) {      // 438번 cu: 폰에서 나눈 블라인드 이음매 자리(창 가운데에서, m) — 있으면 짝이 거기서 만남      // o.g의 원점은 창 아래 가운데(벽 면)
    var g = o.g, door = sill < 0.3, k = clamp(Math.min(w, h) / 0.4, 0.5, 1), f = 0.055 * k, fb = (door ? 0.04 : 0.075) * k, s = 0.06, sb = 0.07, iw = w - 2 * f, ih = h - f - fb, zA = -0.03, zB = -0.068, pd = 0.032, tk = [], ps, pw, pc;
    while (g.children.length) { var c0 = g.children[0]; g.remove(c0); c0.traverse(function (x) { if (x.geometry) x.geometry.dispose(); }); }
    function add(ge, x, y, z, mat) { var m = new R3E.THREE.Mesh(ge, mat || R3E.sashMat); m.castShadow = true; m.receiveShadow = true; m.position.set(x, y, z); m.add(new R3E.THREE.LineSegments(new R3E.THREE.EdgesGeometry(ge, 30), mat ? R3E.lineMat : R3E.sashLineMat)); g.add(m); }
    var ov = 0.004, ovB = door ? 0 : ov; if (ih > 0.02 && iw > 0.02) add(ringGeo(w + 2 * ov, h + ov + ovB, f + ov, f + ov, fb + ovB, T + 0.002), 0, -ovB, -(T - 0.01));      // 421번: 벽 구멍보다 4 mm 넓게 덮어 경계 1px 흰 배경 비침 차단
    if (!door && w > 0.15) add(new R3E.THREE.BoxGeometry(w + 0.03, 0.024, T + 0.028), 0, -0.012, -(T - 0.024) / 2, R3E.sillMat);      // 408번: 일반 창 하단 슬림 창대석(벽 안쪽 2.2cm 돌출)
    if (ih < 0.06 || iw < 0.06) { setLines(o.t, []); return; }
    if (iw < n * 0.16) n = Math.max(1, Math.floor(iw / 0.16));      // 너무 좁으면 짝 수를 줄인다
    zA = n === 2 || n === 4 ? -0.028 : 0; zB = zA - 0.038;      // 437번(AI 할 일 #297): 샷시의 가장 방 쪽(앞 짝 손잡이 끝 · 손잡이 없는 앞 짝은 그 면)을 벽면에 — 실제 시공(사장님 12-11), 뒤 레일은 3.8 cm 뒤
    if (iw > 0.12 && ih > 0.12) {      // 408번: 이중창 상·하부 레일 단차(2줄 트랙)
      [zA - pd * 0.5, zB - pd * 0.5].forEach(function (zr) {
        add(new R3E.THREE.BoxGeometry(iw, 0.012, 0.014), 0, fb + 0.006, zr);
        add(new R3E.THREE.BoxGeometry(iw, 0.010, 0.014), 0, h - f - 0.005, zr);
      });
    }
    s = clamp(Math.min(iw / n, ih) * 0.3, 0.022, 0.06); sb = s * 1.15;      // 작은 창(주방 · 욕실)도 틀과 선대는 굵은 그대로이고 유리가 작아진다(사진) — 유리가 남지 않을 만큼 작을 때만 가늘어진다
    // 창짝: [가운데 x, 폭, 앞면 z, 손잡이 쪽(-1 왼 선대 · 1 오른 선대 · 0 없음)]
    if (n === 1) ps = [[0, iw, zA, 0]];
    else if (n === 2) { pw = (iw + s) / 2; ps = [[-iw / 2 + pw / 2, pw, zB, -1], [iw / 2 - pw / 2, pw, zA, 1]]; }
    else if (n === 3) { pc = iw / 2 + s; pw = iw / 4 + s / 2; ps = [[-iw / 2 + pw / 2, pw, zB, -1], [0, pc, zA, 0], [iw / 2 - pw / 2, pw, zB, 1]]; }
    else { pw = (iw + 2 * s) / 4; ps = [[-iw / 2 + pw / 2, pw, zB, 0], [-pw / 2, pw, zA, 1], [pw / 2, pw, zA, -1], [iw / 2 - pw / 2, pw, zB, 0]]; }
    if (cu && cu.length === n - 1 && n <= 3) {      // 438번(AI 할 일 #297): 블라인드 이음매 = 샷시 짝이 겹쳐 만나는 세로 틀의 한가운데(사장님 "샷시 중앙에서 갈라야") — 짝 폭만 그 자리에 맞춤, 레일 · 손잡이는 그대로
      var qs = ps.map(function (p, i) { var a = i ? cu[i - 1] - s / 2 : -iw / 2, c = i < n - 1 ? cu[i] + s / 2 : iw / 2; return [(a + c) / 2, c - a, p[2], p[3]]; });
      if (qs.every(function (q) { return q[1] > 2 * s + 0.06; })) ps = qs;      // 짝이 너무 좁아지면 기본 꼴 그대로
    }
    var hy = door ? 1.0 - sill : fb + ih / 2, hl = door ? 0.2 : Math.min(0.14, ih * 0.3), hok = hy > fb + sb + hl / 2 + 0.02 && hy < h - f - s - hl / 2 - 0.02;
    ps.forEach(function (p) {
      add(ringGeo(p[1], ih, s, s, sb, pd), p[0], fb, p[2] - pd);
      if (p[3] && hok) {      // 408번: 2단 입체 샷시 손잡이(받침판 + 핸들 바)
        var gx = p[0] + p[3] * (p[1] / 2 - s / 2), gm = door ? R3E.gripDark : R3E.gripMat, gw0 = Math.min(0.022, s * 0.5);
        add(new R3E.THREE.BoxGeometry(gw0 * 1.15, hl + 0.03, 0.008), gx, hy, p[2] + 0.004, gm);
        add(new R3E.THREE.BoxGeometry(gw0 * 0.72, hl, 0.016), gx, hy, p[2] + 0.020, gm);
      }
    });
    setLines(o.t, tk);
  }
  function moldUpdate() {      // 408번(결정 #670): 천장·커튼박스 슬림 평몰딩(3.5cm × 1.2cm) — 벽 상단 + 커튼박스 앞 테두리 + 우물천장 연동
    var W = R3E.R.W, D = R3E.R.D, H = R3E.R.H, mh = 0.035, mt = 0.012, on = moldOnNow();
    var bds = [0, 1, 2, 3].map(function (i) { var b = R3E.bx(i); return b.k > 0.001 ? b.d : 0; });
    var bsegs = [0, 1, 2, 3].map(function (i) {
      var len = wlen(i), bo = bds[i] > 0;
      if (!bo) return { bo: false, a: 0, b: 0, atA: false, atB: false };
      var sg = boxSeg(i);
      return { bo: true, a: sg.a, b: sg.b, atA: sg.a <= -len / 2 + 0.001, atB: sg.b >= len / 2 - 0.001 };
    });
    var cw = W - bds[1] - bds[3], cd = D - bds[0] - bds[2], mn = Math.min(cw, cd), bw = clamp(mn * 0.16, 0.46, 0.80);
    var wellOn = R3E.lmCf() === 3 && (cw - 2 * bw > 0.90) && (cd - 2 * bw > 0.90);
    var ceilY = wellOn ? (H - R3E.LMDROP) : H;
    R3E.WALLS.forEach(function (w, i) {
      var len = wlen(i), bs = bsegs[i], prev = bsegs[(i + 3) % 4], next = bsegs[(i + 1) % 4];
      var nbL = prev.bo && prev.atB ? bds[(i + 3) % 4] : 0;      // 왼쪽 옆 벽 커튼박스가 모서리까지 닿은 깊이
      var nbR = next.bo && next.atA ? bds[(i + 1) % 4] : 0;      // 오른쪽 옆 벽 커튼박스가 모서리까지 닿은 깊이
      var parts = [];
      if (on) {
        if (!bs.bo) {
          var x0 = -len / 2 + nbL, x1 = len / 2 - nbR;
          if (x1 - x0 > 0.02) parts.push([x1 - x0, mh, mt, (x0 + x1) / 2, ceilY - mh / 2, mt / 2 + 0.001]);
        } else {
          var bd = bds[i], dP = bs.atA ? nbL : 0, dN = bs.atB ? nbR : 0;
          var fx0 = bs.a + dP - (bs.atA ? 0 : mt), fx1 = bs.b - dN + (bs.atB ? 0 : mt);
          if (fx1 - fx0 > 0.02) parts.push([fx1 - fx0, mt, mh, (fx0 + fx1) / 2, ceilY - mt / 2, bd + mh / 2]);      // 커튼박스 앞 천장 테두리 평몰딩
          if (!bs.atA) {
            var lx0 = -len / 2 + nbL, lx1 = bs.a;
            if (lx1 - lx0 > 0.02) parts.push([lx1 - lx0, mh, mt, (lx0 + lx1) / 2, ceilY - mh / 2, mt / 2 + 0.001]);
            parts.push([mt, mt, bd + mh, bs.a - mt / 2, ceilY - mt / 2, (bd + mh) / 2]);      // 부분 커튼박스 왼쪽 옆면 연결
          }
          if (!bs.atB) {
            var rx0 = bs.b, rx1 = len / 2 - nbR;
            if (rx1 - rx0 > 0.02) parts.push([rx1 - rx0, mh, mt, (rx0 + rx1) / 2, ceilY - mh / 2, mt / 2 + 0.001]);
            parts.push([mt, mt, bd + mh, bs.b + mt / 2, ceilY - mt / 2, (bd + mh) / 2]);      // 부분 커튼박스 오른쪽 옆면 연결
          }
        }
      }
      while (w.mold.length < parts.length) {
        var mm = mesh(R3E.moldMat); mm.castShadow = false; mm.receiveShadow = true;
        w.mold.push(mm); w.vis.add(mm);
      }
      w.mold.forEach(function (m, j) {
        var p = parts[j]; m.visible = !!p; if (!p) return;
        setGeo(m, new R3E.THREE.BoxGeometry(p[0], p[1], p[2]));
        m.position.set(p[3], p[4], p[5]);
      });
    });
  }
  function layout() {
    R3E.SUN.dirty = true;      // 360번
    var W = R3E.R.W, D = R3E.R.D, H = R3E.R.H, T = R3E.R.T, key;
    R3E.WINS.forEach(function (w) {      // 창은 제 벽 안에 든다
      var L = wlen(w.wall);
      w.w = Math.min(w.w, L - 0.3); w.top = Math.min(w.top, H - 0.03); w.sill = Math.max(0, Math.min(w.sill, w.top - R3E.WMIN));
      w.x = clamp(w.x, -(L - w.w) / 2 + 0.02, (L - w.w) / 2 - 0.02);
    });
    if (R3E.S.wsel >= R3E.WINS.length) R3E.S.wsel = 0;
    setGeo(R3E.slab, new R3E.THREE.BoxGeometry(W + 2 * T, 0.06, D + 2 * T)); R3E.slab.position.y = -0.031; setEdges(R3E.slabE, R3E.slab.geometry);
    setGeo(R3E.roofSh, new R3E.THREE.BoxGeometry(W + 2 * T, 0.06, D + 2 * T)); R3E.roofSh.position.set(0, H + 0.031, 0);      // 405번: 닫힌 천장·커튼박스 상부 그림자 차단판
    setGeo(R3E.floorSh, new R3E.THREE.BoxGeometry(W + 2 * T, 0.06, D + 2 * T)); R3E.floorSh.position.set(0, -0.031, 0);      // 421번: 닫힌 바닥 하부 그림자 차단판
    var fg = new R3E.THREE.PlaneGeometry(W, D); setGeo(R3E.floorM, fg); R3E.floorId.geometry = fg; setEdges(R3E.floorE, fg); R3E.floorE.position.z = 0.001; R3E.floorP.size(W, D);
    var bds = [0, 1, 2, 3].map(function (i) { var b = R3E.bx(i); return b.k > 0.001 ? b.d : 0; });      // 커튼박스가 있는 벽 앞에서는 천장이 끊긴다
    var cw = W - bds[1] - bds[3], cd = D - bds[0] - bds[2], cg = new R3E.THREE.PlaneGeometry(cw, cd); setGeo(R3E.ceil, cg); R3E.ceilId.geometry = cg; setEdges(R3E.ceilE, cg); R3E.ceilE.position.z = 0.001;
    R3E.ceil.position.set((bds[3] - bds[1]) / 2, H, (bds[0] - bds[2]) / 2); R3E.ceilId.position.copy(R3E.ceil.position); R3E.ceilP.size(cw, cd);
    var defs = [[0, 0, 1, 0, -D / 2, W, 0], [-1, 0, 0, W / 2, 0, D, -Math.PI / 2], [0, 0, -1, 0, D / 2, W, Math.PI], [1, 0, 0, -W / 2, 0, D, Math.PI / 2]];
    var kh = 0.08, kt = 0.012;
    R3E.WALLS.forEach(function (w, i) {
      var d = defs[i], len = d[5], ext = i % 2 === 0 ? len + 2 * T : len;
      w.n.set(d[0], d[1], d[2]); w.pos.set(d[3], 0, d[4]);
      w.vis.position.copy(w.pos); w.vis.rotation.y = d[6];
      R3E.WG[i].position.copy(w.pos); R3E.WG[i].rotation.y = d[6];
      var holes = R3E.GLS.k > 0.001 ? R3E.WINS.filter(function (o) { return o.wall === i; }).map(function (o) { return [o.x - o.w / 2, o.x + o.w / 2, o.sill, o.sill + (o.top - o.sill) * R3E.GLS.k]; }) : [];      // 창 자리는 벽을 뚫는다
      var wg = wallGeo(len, ext, H, T, holes);
      setGeo(w.body, wg.body); setLines(w.bodyE, wg.lines);
      w.shBody.geometry = w.body.geometry; w.shBody.position.copy(w.pos); w.shBody.rotation.y = d[6];      // 405번: 창 구멍이 뚫린 벽 몸통을 그림자 전용으로도 공유
      setGeo(w.face, wg.face); w.face.position.set(0, 0, 0.001); w.p.size(len, H);
      setLines(w.faceE, [-len / 2, 0, 0, len / 2, 0, 0, len / 2, 0, 0, len / 2, H, 0, len / 2, H, 0, -len / 2, H, 0, -len / 2, H, 0, -len / 2, 0, 0]); w.faceE.position.z = 0.001;
      setGeo(w.id, new R3E.THREE.PlaneGeometry(len, H)); w.id.position.set(d[3], H / 2, d[4]); w.id.rotation.y = d[6];
      // 걸레받이 — 바닥까지 오는 창 앞에서 끊긴다
      var cuts = R3E.WINS.filter(function (o) { return o.wall === i && o.sill < kh; }).map(function (o) { return [o.x - o.w / 2, o.x + o.w / 2]; }).sort(function (a, b) { return a[0] - b[0]; });
      var segs = [], at = -len / 2;
      cuts.forEach(function (c) { if (c[0] - at > 0.02) segs.push([at, c[0]]); at = Math.max(at, c[1]); });
      if (len / 2 - at > 0.02) segs.push([at, len / 2]);
      while (w.base.length < segs.length) { var bm = mesh(R3E.modelMat), be = lines(); bm.add(be); w.base.push(bm); w.baseE.push(be); w.vis.add(bm); }
      w.base.forEach(function (b, j) {
        var sg = segs[j]; b.visible = !!sg; if (!sg) return;
        setGeo(b, new R3E.THREE.BoxGeometry(sg[1] - sg[0], kh, kt)); b.position.set((sg[0] + sg[1]) / 2, kh / 2, kt / 2 + 0.001); setEdges(w.baseE[j], b.geometry);
      });
      // 커튼박스 — 옆 벽에도 박스가 있으면 턱이 그 앞에서 끊기고(ㄱ자로 이어진다), 없으면 박스 끝을 막는다
      var bq = R3E.bx(i), bo = bq.k > 0.001, bh = bq.h * bq.k, bd = bq.d, q = w.bx, sgm = boxSeg(i), ba = sgm.a, bb2 = sgm.b, atA = ba <= -len / 2 + 0.001, atB = bb2 >= len / 2 - 0.001, bl2 = bb2 - ba, bm2 = (ba + bb2) / 2;
      var dP = atA ? bds[(i + 3) % 4] : 0, dN = atB ? bds[(i + 1) % 4] : 0;      // 박스가 벽 끝에 닿을 때만 옆 벽 박스와 ㄱ자로 잇는다
      [q.back, q.face, q.lip, q.cap, q.faceId, q.capId].forEach(function (o) { o.visible = bo; }); q.end[0].visible = bo && !dP; q.end[1].visible = bo && !dN;
      [[-len / 2, ba, atA], [bb2, len / 2, atB]].forEach(function (f, j) {      // 박스 바깥의 천장 — 벽 쪽 천장이 박스 앞뒤 폭만큼 끊겨 있으므로 메운다
        var fm = q.fill[j], fw = f[1] - f[0], on = bo && !f[2] && fw > 0.002; fm.visible = on; if (!on) return;
        var fg = new R3E.THREE.PlaneGeometry(fw, bd); setGeo(fm, fg); setEdges(q.fillE[j], fg); fm.position.set((f[0] + f[1]) / 2, H, bd / 2);
      });
      w.idg.position.copy(w.pos); w.idg.rotation.y = d[6];
      if (bo) {
        var bkw = (atA ? (ext - len) / 2 : 0) + bl2 + (atB ? (ext - len) / 2 : 0), bkx = bm2 + ((atA ? -(ext - len) / 4 : 0) + (atB ? (ext - len) / 4 : 0));      // 뒤 벽: 벽 끝에 닿으면 모서리 두께까지
        setGeo(q.back, new R3E.THREE.BoxGeometry(bkw, bh, T)); q.back.position.set(bkx, H + bh / 2, -T / 2); setEdges(q.backE, q.back.geometry);
        var bf = new R3E.THREE.PlaneGeometry(bl2, bh); setGeo(q.face, bf); q.face.position.set(bm2, H + bh / 2, 0.001); q.faceId.geometry = bf; q.faceId.position.set(bm2, H + bh / 2, 0.0005);
        setGeo(q.lip, new R3E.THREE.BoxGeometry(Math.max(0.01, bl2 - dP - dN), bh, 0.014)); q.lip.position.set(bm2 + (dP - dN) / 2, H + bh / 2, bd + 0.007); setEdges(q.lipE, q.lip.geometry);
        var bc = new R3E.THREE.PlaneGeometry(bl2, bd); setGeo(q.cap, bc); q.cap.position.set(bm2, H + bh, bd / 2); q.capId.geometry = bc; q.capId.position.set(bm2, H + bh, bd / 2);
        var bn = new R3E.THREE.PlaneGeometry(bd, bh); setGeo(q.end[0], bn); q.end[1].geometry = bn; q.end[0].position.set(ba + 0.001, H + bh / 2, bd / 2); q.end[1].position.set(bb2 - 0.001, H + bh / 2, bd / 2);
      }
      // 412·425번: 커튼박스 안쪽 깊은 구석 그림자만 유지(꺼 둔 w.ao 삭제)
      var wBAO = [], zAO = 0.0024;
      if (bo && bh > 0.02) {
        wBAO.push([bb2, H + bh, zAO, ba, H + bh, zAO, ba, H, zAO, bb2, H, zAO]);
        wBAO.push([ba, H + bh - 0.002, 0, bb2, H + bh - 0.002, 0, bb2, H + bh - 0.002, bd, ba, H + bh - 0.002, bd]);
      }
      setGeo(w.aoBox, mkAOQuads(wBAO)); w.aoBox.visible = wBAO.length > 0;
    });
    moldUpdate();      // 408번: 천장·커튼박스 슬림 평몰딩 배치
    for (key in R3E.POOL) R3E.POOL[key].live = false;
    var kd = kindNow(), sk = R3E.sun().sk, e = 0.001;
    R3E.WINS.forEach(function (w, j) {      // 창마다: 유리 · 바닥에 드는 빛 · (블라인드면) 블라인드 한 장
      var g = R3E.WG[w.wall], L = wlen(w.wall), gh = w.top - w.sill, gy = (w.top + w.sill) / 2, hw = w.w / 2;
      var gk = Math.max(0.001, R3E.GLS.k), zG = -(T - 0.02), gl = pool('g' + j, mkGlass); g.add(gl.m, gl.g, gl.t, gl.portal); gl.m.userData.hit = { win: j };
      portalSetWinRef(gl, (j % 250) + 1);      // 420번: 이웃 창 난간·처마 침범 차단
      setGeo(gl.m, new R3E.THREE.PlaneGeometry(w.w, gh * gk)); gl.m.position.set(w.x, w.sill + gh * gk / 2, zG);      // 유리는 벽 두께 안쪽에
      setGeo(gl.glRefl, new R3E.THREE.PlaneGeometry(w.w, gh * gk));
      if (gl.glRefl.material.userData.gl) gl.glRefl.material.userData.gl.half.value.set(w.w / 2, gh * gk / 2);
      gl.g.position.set(w.x, w.sill, 0); gl.t.position.set(w.x, w.sill, 0); gl.portal.position.set(w.x, 0, 0); var bwc = R3E.BB(j).wcu; sash(gl, w.w, gh * gk, w.sill, T, zG, bwc && !w.n && bwc.length <= 2 ? bwc.length + 1 : sashN(w), bwc); buildPortal(gl, w.w, gh * gk, w.sill, T, R3E.verD(w), w.x, L, R3E.R.H + R3E.bx(w.wall).h * R3E.bx(w.wall).k + (window.RedamLight && window.RedamLight.ver ? window.RedamLight.ver.hb : 0.05), R3E.verHp(w) /* 베란다(결정 #770): 천장 = 커튼박스 안 높이(없으면 방 천장) + hb · 아래 벽 = 그 창 꼴 — room3d-light.js ltVer와 같은 셈 */);
      // 425번: 창 앞 가짜 흰 빛 판(patchMat) 제거
      if (kd !== 'blind') return;
      // 블라인드 한 장 — 종류마다 다르게(17판): 콤비 = 막힌 띠와 비치는 띠가 번갈아(두 겹) / 롤 = 민판 / 우드 = 5 cm 살에 넓은 띠 / 알루미늄 = 2.5 cm 살에 가는 줄. 짓는 일은 blindGeo(18판)
      var bb = R3E.BB(j), b = pool('b' + j, R3E.mkBlind);
      g.add(b.m, b.cas, b.zone); b.hit.userData.hit = { bl: j };
      R3E.blindGeo(b, bb, L);
    });
    if (kd !== 'blind' && !roomReady()) groups().forEach(function (gr, gi) { var st0 = R3E.POOL['c' + gi]; if (st0) st0.live = true; });      // (450번 · 12-11 사장님 "창문 · 박스 생길 때 렉"): 벽 · 바닥 색 전에는 커튼이 숨어 있으니(아래에서 숨김) 창 · 박스가 움직이는 장면마다 다시 짓지 않고 있던 것만 둠 — 색이 들어오면 구성이 바뀌어 layout이 다시 지음
    else if (kd !== 'blind') groups().forEach(function (gr, gi) { R3E.curSet(gr, gi, true); });      // 창 묶음마다: 커튼 한 벌(레일 · 속커튼 · 겉커튼 둘) — 381번: 짓는 일은 curSet으로 꺼냄(여닫을 때는 이것만)
    for (key in R3E.POOL) if (!R3E.POOL[key].live || (!roomReady() && (R3E.POOL[key].kind === 'set' || R3E.POOL[key].kind === 'blind'))) hideP(R3E.POOL[key]);      // 391번: 커튼 걸리기 전(!roomReady) 신규 풀 1프레임 노출 차단
    var zo = D / 2 + T + 0.42, xo = W / 2 + T + 0.42, k = 0.07;
    setLines(R3E.dimW, [-W / 2, 0, zo, W / 2, 0, zo, -W / 2, 0, zo - k, -W / 2, 0, zo + k, W / 2, 0, zo - k, W / 2, 0, zo + k]);
    setLines(R3E.dimD, [xo, 0, -D / 2, xo, 0, D / 2, xo - k, 0, -D / 2, xo + k, 0, -D / 2, xo - k, 0, D / 2, xo + k, 0, D / 2]);
    R3E.S.items.forEach(function (it) { R3E.settleFur(it); });
    R3E.buildFurs(); if (R3E.PBR_OPT && R3E.PBR_OPT.markSceneDirty) R3E.PBR_OPT.markSceneDirty(); R3E.sharesDirty = true; R3E.ltAll(); invalidate();      // 503번(4층)
  }

  return { applySash: applySash, houseSyncOut: houseSyncOut, mkAOQuads: mkAOQuads, ensureOutside: ensureOutside, bayIdxNow: bayIdxNow, bayOffsetM: bayOffsetM, wall0FaceDeg: wall0FaceDeg, syncOutside: syncOutside, glassMaskMat: glassMaskMat, glassReflMat: glassReflMat, glassSync: glassSync, mkPortalRailMat: mkPortalRailMat, mkPortalArchMat: mkPortalArchMat, portalSyncLight: portalSyncLight, mergeBoxesGeo: mergeBoxesGeo, buildPortal: buildPortal, portalSetWinRef: portalSetWinRef, portalSyncVis: portalSyncVis, mkGlass: mkGlass, wallGeo: wallGeo, ringGeo: ringGeo, sashN: sashN, sash: sash, moldUpdate: moldUpdate, layout: layout };
  };
})();
