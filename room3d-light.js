(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['room3d-light.js']='20261533';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// room3d-light.js — 입체 방 빛 묶음(코드 정리 4단계 · 문서 #1021 · AI 할 일 #274)
//  room3d.js 엔진에서 빛 함수 89개(해 · 하늘 · 날씨 · 천장등 · 간접등 · 가로등 · 블라인드 빛 · 빛 조절 줄)를 옮겨 왔습니다. 함수 글은 그대로입니다.
//  상태 값은 엔진에 그대로 있고, 여기서는 R3E.이름으로 읽고 씁니다(R3E = 엔진이 넘겨주는 창구 — 다른 묶음의 함수도 R3E로 부릅니다).
//  엔진에 남은 함수(clamp · invalidate 등)는 맨 위에서 같은 이름으로 받아 둡니다. 새 빛 계산은 light-core.js(빛 핵심)에만 둡니다.
(function () {
  'use strict';
  window.RedamRoom3DLight = function (R3E) {
  var $ = R3E.$, LNK = R3E.LNK, bkNow = R3E.bkNow, boxSeg = R3E.boxSeg, clamp = R3E.clamp, cm = R3E.cm, groups = R3E.groups, hex2rgb = R3E.hex2rgb, hrDraw = R3E.hrDraw, invalidate = R3E.invalidate, isNightAt = R3E.isNightAt, isNightNow = R3E.isNightNow, kindNow = R3E.kindNow, lines = R3E.lines, lmSvg = R3E.lmSvg, lvNow = R3E.lvNow, lvOf = R3E.lvOf, moDraw = R3E.moDraw, moNow = R3E.moNow, pbrCoveSeg = R3E.pbrCoveSeg, pbrSyncMat = R3E.pbrSyncMat, render = R3E.render, roomReady = R3E.roomReady, sm = R3E.sm, sm01 = R3E.sm01, span = R3E.span, surfHex = R3E.surfHex, tmFlowEval = R3E.tmFlowEval, tmGoTo = R3E.tmGoTo, tmNow = R3E.tmNow, tween = R3E.tween, wlen = R3E.wlen;

  function ltBrP(v) { return (clamp(v, R3E.LTBR_MIN, R3E.LTBR_MAX) - R3E.LTBR_MIN) / (R3E.LTBR_MAX - R3E.LTBR_MIN); }      // 391번: 밝기(0.25~1.30) → 막대 위치(0~1)
  function ltBrV(p) { return Math.round(clamp(R3E.LTBR_MIN + clamp(p, 0, 1) * (R3E.LTBR_MAX - R3E.LTBR_MIN), R3E.LTBR_MIN, R3E.LTBR_MAX) * 100) / 100; }
  function ltBrCol(v, hex) {      // 391번: 밝기 모드 손잡이 점 색(어둠 ↔ 현재 조명 색 ↔ 환한 백색)
    var c = hex2rgb(hex), p = ltBrP(v), r, g, b;
    if (p <= 0.7143) { var t = p / 0.7143; r = 67 + (c[0] - 67) * t; g = 63 + (c[1] - 63) * t; b = 58 + (c[2] - 58) * t; }
    else { var u = (p - 0.7143) / 0.2857; r = c[0] + (255 - c[0]) * u; g = c[1] + (255 - c[1]) * u; b = c[2] + (255 - c[2]) * u; }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }
  function ltRate(k, hex) { var q = R3E.LTD[k] || R3E.LTD.mid, L = hex ? R3E.lab(hex).L : 60, f = clamp((85 - L) / 55, 0, 1); return q[0] + (q[1] - q[0]) * f; }
  function ltDark() { var t = sm(R3E.NIGHT, 0.5, R3E.LT.out); return [0, 1, 2].map(function (i) { return R3E.LTNITE[i] + (R3E.LTDARK[i] - R3E.LTNITE[i]) * t; }); }
  function wxOutF(w) { return window.RedamLight.wx(w, 'out'); }      /* 빛 장부 G: 날씨 표 하나(light-core.js WX) */      // 390번: 날씨 바깥 밝기 배수(0 맑음 1.00 · 1 구름 조금 0.78 · 2 흐림 0.50)
  function wxInF(w) { return window.RedamLight.wx(w, 'inn'); }      /* 빛 장부 G: 날씨 표 하나 */      // 393번: 날씨별 실내 자연광 배수(0 맑음 1.00 · 1 구름 0.84 · 2 흐림 0.62)
  function wxSunF(w) { return window.RedamLight.wx(w, 'sunK'); }      /* 빛 장부 G: 날씨 표 하나 — 해 세기는 장부 하늘 모형, 이 칸은 해 그림자 켜짐 · 날개 셈만 */      // 390번 · 393번: 날씨 직사광선 배수(0 맑음 1.00 · 1 구름 조금 0.44 · 2 흐림 0.00)
  function skyDayK(el) { return sm(-6, 10, el); }      // 390번: 서울 태양 고도(°) → 자연 하늘 밝기(−6° 밤 0 → 0° 어스름 0.32 → +10° 완전 낮 1)
  function ltOutAt(m, h, w) { return skyDayK(sunSkyAt(m, h)[1]) * wxOutF(w); }      // 390번: 달 · 시간 · 날씨 → 바깥 밝기(0 ~ 1)
  function ltSun() { var e = sunSky()[1]; return skyDayK(e) <= R3E.NIGHT ? 0 : sm(0, 8, e) * wxSunF(R3E.LT.wxv); }      // 390번: 해가 곧바로 드는 정도 — 해 높이 + 날씨 3단계
  function ltBack() { return R3E.LT.out <= 0.01 ? 0 : Math.pow(R3E.LT.out, 0.8); }      // 뒤에서 비추는 세기
  function ltSunCol() { var k = ltSun(), e = sunSky()[1], tw = (1 - sm(3, 14, e)) * k; return [0.96 + 0.04 * k, 0.97 + 0.02 * k - 0.04 * tw, 0.99 - 0.025 * k - 0.10 * tw]; }      // 390·416번: 맑은 한낮은 중립 자연광 · 낮은 해에만 노을 기운
  function ltIn() { var sd = skyDayK(sunSky()[1]); return sm(0, 0.45, sd) * wxInF(R3E.LT.wxv) * Math.pow(clamp(R3E.LT.pv / R3E.LTKN, 0, 1), 0.5); }      // 300번 · 393번: 태양 고도 낮 기운 × 날씨 실내 배수(맑음 1.00 · 구름 0.84 · 흐림 0.62) × 커튼 투과
  function ltLampCol() { var i = clamp(Math.floor(R3E.LT.kv), 0, 4), f = clamp(R3E.LT.kv - i, 0, 1); return [0, 1, 2].map(function (j) { return R3E.LTC[i][j] + (R3E.LTC[i + 1][j] - R3E.LTC[i][j]) * f; }); }
  function ltMul() {      // 방 그림에 곱하는 색 — 조명을 끄면 방에 든 바깥 빛만큼만 밝고(없으면 어둑하고 푸르스름), 켜면 등 색으로 기운다(바깥 빛이 많이 들수록 덜)
    var d = ltIn() * glowDim(), Lc = ltLampCol(), wl = 0.6, br = R3E.LT.brv, w = R3E.LT.onv * br, wc = R3E.LT.covev * br;      // #196 · 389번 · 391번: 메인등 · 커튼박스 간접등에 밝기(brv) 함께 적용
    var cool = sm(0, 2, R3E.LT.wxv) * sm(0.08, 0.5, d), dc = [1 - 0.045 * cool, 1 - 0.015 * cool, 1 + 0.025 * cool];      // 393번: 흐린 날 실내 자연광은 미세하게 서늘한 확산광 톤
    if (R3E.LMP.ok) { var dk = ltDark(), f = Math.min(0.42 * Math.max(1, br), R3E.LMCF[lmCf()].fill * w + R3E.LMCOVE_FILL * wc) * (1 - 0.75 * d); return [0, 1, 2].map(function (i) { return Math.min(1, (dk[i] + (1 - dk[i]) * d) * dc[i] + f * Lc[i]); }); }      // 362번 · 389번 · 391번 · 393번
    var wt = clamp(R3E.LT.onv * Math.min(1, br) + R3E.LT.covev * 0.45 * Math.min(1, br), 0, 1), wlb = wl * br;
    return [0, 1, 2].map(function (i) { var off = (R3E.LTDARK[i] + (1 - R3E.LTDARK[i]) * d) * dc[i], onc = (d * dc[i] + wlb * Lc[i]) / (d + wlb); return off + (onc - off) * wt; });
  }
  function ltOnW() { var sd = R3E.LT.flow ? skyDayK(sunSky()[1]) : skyDayK(sunSkyAt(moNow(), tmNow())[1]); return R3E.LT.touched ? (R3E.LT.on ? 1 : 0) : 1 - sm(R3E.NIGHT, 0.34, sd); }      // 390번 · 393번: 태양 고도 기준으로 해 질 녘 방등 자동 점등(흐린 낮 오점등 방지)
  function ltIsOn() { return ltOnW() > 0.5; }
  function ltGlass() { var sd = skyDayK(sunSky()[1]), wxB = window.RedamLight.wx(R3E.LT.wxv, 'glass'), v = (0.17 + 0.83 * sm(0, 0.65, sd)) * (1 - (1 - wxB) * sm(0.05, 0.4, sd)), d = ltSun(), e = sunSky()[1], tw = sm(-4, 2, e) * (1 - sm(4, 16, e)) * wxSunF(R3E.LT.wxv), wc = clamp(R3E.LT.wxv / 2, 0, 1) * sm(0.1, 0.5, sd); return [Math.min(1, v * (0.95 + 0.05 * d + 0.05 * tw - 0.04 * wc)), Math.min(1, v * (0.97 + 0.03 * d - 0.02 * tw - 0.01 * wc)), Math.min(1, v * (1 - 0.1 * tw + 0.03 * wc))]; }      // 390번 · 393번: 창밖 밝기(맑음 1.00 · 구름 0.89 · 흐림 0.74) + 노을 + 흐린 날 톤
  function ltAlpha(a) { return a + Math.max(0, 0.92 - a) * (1 - sm(0, 0.5, R3E.LT.out)); }      // 바깥이 어두워질수록 속커튼이 더 막아 보인다(밤 = 예전 값 0.92)
  function ltDefHr() { return R3E.SUNT0[(R3E.A.dir && R3E.A.dir[0]) || '남'] || 16; }      // 390번: 창 향별 대표 낮 시간(동향 오전 9시 · 나머지 오후 4시)
  function ltDayHr() { var h = R3E.LT.dayHr != null ? R3E.LT.dayHr : ltDefHr(); return isNightAt(moNow(), h) ? ltDefHr() : h; }      // 390번: 밤에서 낮으로 돌아올 시간(직전 낮 시간 기억 · 해당 달에 밤이면 대표 낮 시간)
  function ltReset(o) {
    R3E.LT.on = false; R3E.LT.k = R3E.LT.kv = 5; R3E.LT.br = R3E.LT.brv = 1; R3E.LT.km = 'k'; R3E.LT.touched = false; R3E.LT.pt = null; R3E.LT.pv = 1; R3E.LT.sig = ''; R3E.LT.dirty = !!o; R3E.LT.flow = null; R3E.LT.dayHr = null;
    if (o && o.k != null) R3E.LT.k = R3E.LT.kv = clamp(Math.round(+o.k), 0, 5);
    if (o && o.br != null && o.br !== '' && isFinite(o.br)) R3E.LT.br = R3E.LT.brv = clamp(Math.round(+o.br * 100) / 100, R3E.LTBR_MIN, R3E.LTBR_MAX);
    if (o && o.on != null) { R3E.LT.on = !!o.on; R3E.LT.touched = true; }
    R3E.LT.mo = o && o.mo != null && isFinite(o.mo) ? clamp(Math.round(+o.mo), 1, 12) : null;
    R3E.LT.hr = o && o.hr != null && isFinite(o.hr) ? clamp(Math.round(+o.hr * 2) / 2, 0, 23.5) : null;
    R3E.LT.wx = o && o.wx != null && isFinite(o.wx) ? clamp(Math.round(+o.wx), 0, 2) : 0;      // 390번: 날씨 3단계(0 맑음 · 1 구름 조금 · 2 흐림)
    if (o && o.wx == null && o.out != null && isFinite(o.out)) {      // 390번: 390번 이전 저장(out만 있음) 호환 — 옛 동·서·북향 기본값 오분류 방지를 위해 보수적으로 매핑
      var ov = clamp(+o.out, 0, 1);
      if (ov <= R3E.NIGHT) R3E.LT.hr = R3E.LTN_HR;
      else if (ov <= 0.52) R3E.LT.wx = 2;
    }
    R3E.LT.wxv = R3E.LT.wx; R3E.LT.mov = moNow(); R3E.LT.hrv = tmNow();
    if (!isNightAt(R3E.LT.mov, R3E.LT.hrv)) R3E.LT.dayHr = R3E.LT.hrv;
    R3E.LT.out0 = R3E.LT.out = R3E.LT.tg = ltOutAt(R3E.LT.mov, R3E.LT.hrv, R3E.LT.wxv);
    if (R3E.NLP) nlOpen(false); if (R3E.TMP) R3E.tmOpen(false);
    R3E.LT.cf = o && o.cf != null && isFinite(o.cf) ? clamp(Math.round(+o.cf), 0, 4) : null; if (R3E.LMP.open) lmOpen(false);      // 389번: 조명 구성 5종(0 ~ 4) — 고른 적 없으면 null(거실 1 · 나머지 0)
    R3E.LT.cove = (R3E.LMP.ok || R3E.QLT) && !!(o && o.cove); R3E.LT.covev = R3E.LT.cove ? 1 : 0;      // 389·397번: 커튼박스 간접등 별도 스위치(WebGL2 및 밤 비교 멈춘 그림)
    R3E.LT.onv = ltOnW(); R3E.S.night = isNightNow();
  }
  function ltFollow() {
    if (R3E.LT.dirty || R3E.LT.flow) return;
    var h = ltDefHr(), m = moNow(), d = ltOutAt(m, h, R3E.LT.wx);
    if (R3E.LT.hrv === h && Math.abs(R3E.LT.out0 - d) < 0.0005) return;
    R3E.LT.out0 = d;
    if (!R3E.S.night) { R3E.LT.mov = m; R3E.LT.hrv = h; R3E.LT.dayHr = h; R3E.LT.out = R3E.LT.tg = d; R3E.LT.sig = ''; ltPaint(); }
  }
  function ltSync() {
    if (R3E.LT_SYNCING) return;
    ltFollow();
    if (!R3E.LT.flow && R3E.S.night !== isNightNow()) {
      R3E.LT_SYNCING = true;
      try { tmGoTo(moNow(), R3E.S.night ? R3E.LTN_HR : ltDayHr(), true, true, true); } finally { R3E.LT_SYNCING = false; }
    }
  }
  function ltWxNext() { R3E.LT.wx = (R3E.LT.wx + 1) % 3; R3E.LT.dirty = true; R3E.LT.tg = ltOutAt(moNow(), tmNow(), R3E.LT.wx); R3E.LT.sig = ''; ltPaint(); ltGo(); }      // 390번: 날씨 3단계 순환
  // 움직임 — 값이 뚝뚝 바뀌지 않고 미끄러지듯 따라간다(날씨 0.24초 · 조명 0.15초 · 커튼 빛 0.055초 · 시간 흐름 2.4~5.2초). 움직임 줄이기 · 멈춘 그림은 바로
  function ltGo() { if (R3E.QUICK || R3E.CALM) ltSnap(); else ltKick(); }
  function ltSnap() { R3E.LT.snap = true; R3E.LT.flow = null; R3E.LT.mov = moNow(); R3E.LT.hrv = tmNow(); R3E.LT.wxv = R3E.LT.wx; R3E.LT.out = R3E.LT.tg = ltOutAt(R3E.LT.mov, R3E.LT.hrv, R3E.LT.wxv); R3E.LT.kv = R3E.LT.k; R3E.LT.brv = R3E.LT.br; R3E.LT.onv = ltOnW(); R3E.LT.covev = R3E.LT.cove ? 1 : 0; R3E.SUN.mv = false; render(false); R3E.LT.snap = false; }
  function ltKick() { if (R3E.LT.raf || !R3E.ALIVE) return; R3E.LT.t = performance.now(); R3E.LT.raf = requestAnimationFrame(ltTick); }
  function ltEase(v, to, a) { return Math.abs(to - v) < 0.0015 ? to : v + (to - v) * a; }
  function ltTick(now) {
    R3E.LT.raf = 0; if (!R3E.ALIVE) return;
    var dt = clamp(now - R3E.LT.t, 1, 64), o0 = R3E.LT.out, w0 = R3E.LT.wxv, pt = R3E.LT.pt == null ? R3E.LT.pv : R3E.LT.pt, covT = R3E.LT.cove ? 1 : 0; R3E.LT.t = now;
    var b = 1 - Math.exp(-dt / 150), bp = 1 - Math.exp(-dt / 55), bw = 1 - Math.exp(-dt / 240);
    var flDone = false, flowing = !!R3E.LT.flow;
    if (R3E.LT.flow) {
      if (R3E.LT.flow.t0 == null) R3E.LT.flow.t0 = now;
      var u = clamp((now - R3E.LT.flow.t0) / R3E.LT.flow.dur, 0, 1), q = tmFlowEval(R3E.LT.flow, u);
      R3E.LT.mov = q.m; R3E.LT.hrv = q.h; R3E.LT.wxv = ltEase(R3E.LT.wxv, R3E.LT.wx, bw);
      R3E.LT.out = ltOutAt(R3E.LT.mov, R3E.LT.hrv, R3E.LT.wxv);
      if (u >= 1) { R3E.LT.flow = null; R3E.LT.mov = moNow(); R3E.LT.hrv = tmNow(); R3E.LT.out = R3E.LT.tg = ltOutAt(R3E.LT.mov, R3E.LT.hrv, R3E.LT.wxv); flDone = true; }
    } else {
      R3E.LT.wxv = ltEase(R3E.LT.wxv, R3E.LT.wx, bw);
      R3E.LT.tg = ltOutAt(moNow(), tmNow(), R3E.LT.wx);
      R3E.LT.out = ltEase(R3E.LT.out, R3E.LT.tg, 1 - Math.exp(-dt / 150));
    }
    var onT = ltOnW(), bon = 1 - Math.exp(-dt / 260);
    R3E.LT.kv = ltEase(R3E.LT.kv, R3E.LT.k, b); R3E.LT.brv = ltEase(R3E.LT.brv, R3E.LT.br, b); R3E.LT.onv = flowing ? ltEase(R3E.LT.onv, onT, bon) : onT; R3E.LT.covev = covT; R3E.LT.pv = ltEase(R3E.LT.pv, pt, bp);      // 416번: 수동 스위치는 즉시 점등·소등, 시간 흐름 자동 점등만 부드럽게
    if (flowing && !flDone) {
      // 393번(갤럭시 탭 S10 울트라 기준): 흐르는 동안 매 프레임 촘촘하게 3D 해 지도 · 창밖 · 빛 갱신(60fps · 콤비 블라인드만 16ms 재빌드)
      R3E.SUN.mv = false; R3E.paintSheer();
      if (kindNow() === 'blind' && R3E.BK[bkNow()] && R3E.BK[bkNow()].band && now - (R3E.LT.flow.lastB || 0) >= 16) { R3E.LT.flow.lastB = now; R3E.blindsGeo(); }
      else ltAll();
      R3E.tmLabelOnly();
    } else if (flDone) {
      R3E.SUN.mv = false; if (kindNow() === 'blind') R3E.blindsGeo(); R3E.LT.sig = ''; render(false);
    } else if (R3E.LT.out !== o0 || R3E.LT.wxv !== w0) {
      render(false);
    } else {
      ltAll();
    }
    if (R3E.LT.flow || R3E.LT.out !== R3E.LT.tg || R3E.LT.wxv !== R3E.LT.wx || R3E.LT.kv !== R3E.LT.k || R3E.LT.brv !== R3E.LT.br || R3E.LT.onv !== ltOnW() || R3E.LT.covev !== covT || (R3E.LT.pt != null && R3E.LT.pv !== R3E.LT.pt)) ltKick();
  }
  function ltDT(gi) { var k = (R3E.LAYER.drape && R3E.LAYER.drape.blackout) || 'mid'; return 1 - ltRate(k, R3E.LAYER.drape && R3E.LAYER.drape.hex); }      // 천을 지나는 빛 = 1 − 암막률
  function ltWins(wall) { var l = []; R3E.WINS.forEach(function (w) { if (w.wall === wall) l.push([w.x - w.w / 2, w.x + w.w / 2, w.sill, w.sill + (w.top - w.sill) * R3E.GLS.k, R3E.sashN(w)]); }); return l; }
  // 393번: 창으로 든 빛이 커튼(블라인드)을 지나 방에 닿는 몫 — 커튼 경계점 기준 연속 구간 적분(24칸 계단 끊김 제거)
  // 300번: 방 밝기는 '같은 커튼을 다 걷었을 때'에 견준다 — 다 걷으면 늘 1(걷어 모인 천이 유리 가장자리를 조금 덮어도 방은 그대로 밝다). 블라인드는 지금 그대로
  function ltPassT(k) {
    if (!k) return 1;
    if (k === 'blind') return ltPassB();      // 294번: 색에 따른 빛 가림 · 날개 각도 · 둘레로 새는 빛
    var o = R3E.C.open, so = R3E.C.sopen, p = ltPassC(k), q;
    R3E.C.open = 1; R3E.C.sopen = 1;
    try { q = ltPassC(k); } finally { R3E.C.open = o; R3E.C.sopen = so; }
    return q > 0.001 ? clamp(p / q, 0, 1) : p;
  }
  function ltPassC(k, dir) {      // 빛 장부 D1: dir이면 햇빛이 천을 곧게 지나는 몫(해 그림자 지도와 같은 값 — 속지 1 − blk, 겉지 0, 새는 빛 없음)      // 300번 · 393번: 커튼 경계점 기준 연속 구간 적분 — 커튼을 1 mm만 움직여도 방 밝기가 계단 없이 매끄럽게 변함
    var tot = 0, sum = 0, lk = 0;
    var hasS = k === 'double' || k === 'sheer', hasD = k === 'double' || k === 'drape';
    groups().forEach(function (gr, gi) {
      var c = R3E.CB(gr), vw = Math.min(c.cw, wlen(gr.wall) - 0.006), x0 = c.cx - vw / 2, x1 = c.cx + vw / 2, one = c.one, od = c.openDir;
      var sd = Math.min(c.sdw, one ? vw : vw / 2), dw = Math.min(c.dw, one ? vw : vw / 2), part = R3E.C.sopen > 0.001;
      var spanRef = one ? vw : vw / 2;
      var Ts = Math.pow(dir ? 1 - window.RedamLight.fabric.tab.sheer[lvOf(gi)].blk : R3E.LTST[lvOf(gi)], Math.min(3, spanRef / Math.max(0.01, sd))), Td = dir ? 0 : Math.pow(ltDT(gi), Math.min(3, spanRef / Math.max(0.01, dw)));      // 걷혀서 모이면 천이 겹쳐 덜 지난다
      var cuts = [x0, x1];
      if (one) {      // 396번: 한 장 커튼(왼쪽 · 오른쪽 모으기) 경계점
        if (hasS && part) cuts.push(od === 'left' ? x0 + sd : x1 - sd);
        if (hasD) cuts.push(od === 'left' ? x0 + dw : x1 - dw);
      } else {
        if (hasS && part) cuts.push(x0 + sd, x1 - sd);
        if (hasD) cuts.push(x0 + dw, x1 - dw);
      }
      gr.js.forEach(function (j) {
        var w = R3E.WINS[j], a = w.x - w.w / 2, b = w.x + w.w / 2, area = w.w * (w.top - w.sill), pts = [a, b], i, q = 0;
        for (i = 0; i < cuts.length; i++) if (cuts[i] > a && cuts[i] < b) pts.push(cuts[i]);
        pts.sort(function (u, v) { return u - v; });
        for (i = 0; i < pts.length - 1; i++) {
          var len = pts[i + 1] - pts[i]; if (len <= 1e-6) continue;
          var xm = (pts[i] + pts[i + 1]) * 0.5, p = 1;
          var inS = one ? (od === 'left' ? xm < x0 + sd : xm > x1 - sd) : (xm < x0 + sd || xm > x1 - sd);
          var inD = one ? (od === 'left' ? (xm > x0 && xm < x0 + dw) : (xm < x1 && xm > x1 - dw)) : ((xm > x0 && xm < x0 + dw) || (xm < x1 && xm > x1 - dw));
          if (hasS && xm > x0 && xm < x1 && (!part || inS)) p *= Ts;
          if (hasD && inD) p *= Td;
          q += p * len;
        }
        sum += area * (w.w > 1e-6 ? q / w.w : 1); tot += area;
        lk = Math.max(lk, 0.01 + 0.035 * sm(0.005, 0.15, c.botY < 0.3 ? c.botY : 0.05) + 0.01 * (2 - sm(0.03, 0.45, c.ml || 0) - sm(0.03, 0.45, c.mr || 0)));      // 새는 빛 — 밑단을 띄울수록 · 창 옆으로 덜 덮을수록 더
      });
    });
    return tot ? clamp(sum / tot + (dir ? 0 : (lk || R3E.LTLEAK)), 0, 1) : 1;
  }
  // 403·425번: 단일 HDR 물리 패스(Layer 0 통합) + 다중 벽/창/간접등 셰이더 유니폼 동기화(옛 2패스 ltMat/ltU 제거)
  function ltCloth(k) {      // 빛 장부 A(결정 #747 ①): 천 성질 '지금 값'을 장부에 담으려고 모으기만 함(그림에는 안 쓰임) — 이 파일 표(속지 LTST · 겉지 LTD · 블라인드 LTBR → ltFaceB)와 mat3d.js 천 재질 값(뒷빛 bk · 비침 op)을 합치지 않고 나란히(합치기는 D · E · F). 첫 벌 · 첫 창만(창마다 장부는 D)
    try {
      var st = R3E.POOL.c0, bl = R3E.POOL.b0, mv = function (o, op) { var m = o && o.material; return !m ? null : op ? m.opacity : (m.userData.pbrBaseBacklit != null ? m.userData.pbrBaseBacklit : null); };
      return { kind: k || null, sheerT: R3E.LTST[lvNow()], drapeT: ltDT(0), leak: R3E.LTLEAK, blindT: k === 'blind' ? ltFaceB().low : null,
        sheerBk: st ? mv(st.sh, false) : null, sheerOp: st ? mv(st.sh, true) : null, drapeBk: st && st.l ? mv(st.l.m, false) : null, drapeOp: st && st.l ? mv(st.l.m, true) : null, blindBk: bl ? mv(bl.m, false) : null };
    } catch (e) { return null; }
  }
  // 빛 장부 D1(문서 #1113 새로 찾은 2): 여러 번 튄 햇빛을 장부가 셀 재료 — 식은 light-core.js bounceSun
  // 빛 장부 D3(문서 #1113 3b): 창 투과 지도 — 창마다 커튼 면 위 자리별 '곧게 지나는 몫'(열림 1 · 겉지 ① · 속지 ① · 롤 ① · 콤비는 띠 평균 · 우드 · 알루미늄은 날개 그림자가 그대로라 1)을 32 × 16 그림에 적음.
  //  재질이 각 점에서 해 쪽으로 커튼 면을 짚어 곱함(light3d.js redamWinT). ① = 원단표 d(light-core.js FAB — 임시) × 비스듬함(Kotey 2009) × 주름(배수 − 1 = 깊이 ÷ 폭), 걷혀 겹친 천은 겹친 만큼 거듭제곱(ltPassC와 같은 꼴).
  var WM = { N: 4, U: 32, V: 16, tex: null, data: null, avg: 1 };
  function ltD1(d0, ct, roll) {      // ①(입사각) — 값 조사 1-4: 천은 ①0 × cos^b θ(b = max(−0.5 ln ①0, 0.35)), 롤 · 스크린은 끊기는 각 θc = 65° + 25° × (1 − cos(①0 × 90°))
    if (!(d0 > 0)) return 0; ct = clamp(ct, 0, 1);
    if (roll) { var th = Math.acos(ct), tc = (65 + 25 * (1 - Math.cos(d0 * Math.PI / 2))) * Math.PI / 180; return th >= tc ? 0 : d0 * Math.pow(Math.cos(th / tc * Math.PI / 2), 0.6 * Math.pow(Math.cos(d0 * Math.PI / 2), 0.3)); }
    return d0 * Math.pow(ct, Math.max(-0.5 * Math.log(d0), 0.35));
  }
  function ltFold(d, th) { var f2 = Math.min(1, Math.max(0, (+R3E.POKPLEAT || 2) - 1) * Math.abs(Math.tan(Math.min(1.5, th)))); return d * (1 - f2 * (1 - d)); }      // 주름: 평면에서 비스듬한 빛이 두 겹을 지나는 몫(값 조사 1-4 — AI 근사, 확신 낮음)
  function ltWinMap(k) {
    var T = R3E.THREE, FT = window.RedamLight.fabric.tab, sd = R3E.SUN.d, n = Math.min(WM.N, R3E.WINS.length), U = WM.U, V = WM.V, mats = [], dirs = [], sA = 0, sT = 0, sD = 0, Tst = 1, sR = 0, sRn = 0;
    if (!WM.tex) { WM.data = new Uint8Array(U * V * WM.N); WM.tex = new T.DataTexture(WM.data, U, V * WM.N, T.RedFormat, T.UnsignedByteType); WM.tex.minFilter = WM.tex.magFilter = T.LinearFilter; WM.tex.generateMipmaps = false; }
    WM.data.fill(255);
    var hasS = k === 'double' || k === 'sheer', hasD = k === 'double' || k === 'drape', gs = hasS || hasD ? groups() : [], dk = (R3E.LAYER.drape && R3E.LAYER.drape.blackout) || 'mid', fb = k === 'blind' ? ltFaceB() : null, part = R3E.C.sopen > 0.001;
    if (dk === 'semi') dk = 'life';
    for (var j = 0; j < n; j++) {
      var w = R3E.WINS[j], g = R3E.WG[w.wall], nw = R3E.WALLS[w.wall] && R3E.WALLS[w.wall].n; if (!g || !nw) continue;
      var ct = Math.abs(sd.dot(nw)), hz = Math.sqrt(sd.x * sd.x + sd.z * sd.z), th = hz > 1e-4 ? Math.acos(clamp(Math.abs(sd.x * nw.x + sd.z * nw.z) / hz, 0, 1)) : 0;      // 커튼 면에 닿는 각 · 평면에서 비낀 각(주름)
      var ga = w.x - w.w / 2, gb = w.x + w.w / 2, gy0 = w.sill, gy1 = w.sill + (w.top - w.sill) * R3E.GLS.k, xL = ga - 0.45, xR = gb + 0.45, yB = gy0 - 0.25, yT = gy1 + 0.1, zc = 0.1, cv = null, bb = fb ? R3E.BB(j) : null, Ts = 1, Td = 1, Tb = 1, TdT = 0, Tb2 = 0;
      gs.forEach(function (gr, gi) { if (gr.js.indexOf(j) < 0) return; var c = R3E.CB(gr), vw = Math.min(c.cw, wlen(gr.wall) - 0.006), sref = c.one ? vw : vw / 2; cv = { c: c, gi: gi, x0: c.cx - vw / 2, x1: c.cx + vw / 2, sd: Math.min(c.sdw, sref), dw: Math.min(c.dw, sref), sref: sref }; zc = hasS && hasD ? (c.zs + c.zd) / 2 : hasD ? c.zd : c.zs; });
      if (cv) { Tst = Math.pow(ltD1(FT.sheer[lvOf(cv.gi)].T, ct), Math.min(3, cv.sref / Math.max(0.01, cv.sd))); Ts = Math.pow(ltFold(ltD1(FT.sheer[lvOf(cv.gi)].d, ct), th), Math.min(3, cv.sref / Math.max(0.01, cv.sd))); Td = Math.pow(ltFold(ltD1((FT.drape[dk] || FT.drape.mid).d, ct), th), Math.min(3, cv.sref / Math.max(0.01, cv.dw))); TdT = Math.pow(ltD1(ltDT(cv.gi), ct), Math.min(3, cv.sref / Math.max(0.01, cv.dw))); }
      if (bb) { zc = bb.zo; if (!fb.slat) { var bd = fb.band ? R3E.bandNow() : null, sx = bd ? bd[1] / (bd[0] + bd[1]) * R3E.combiOpenT() : 0; Tb = fb.dark ? 0 : ltD1(fb.band ? FT.blind.solid.d * (1 - sx) + FT.blind.sheer.d * sx : FT.blind.roll.d, ct, true); Tb2 = fb.dark ? 0 : Math.max(0, ltD1(fb.low, ct) - Tb); } }
      for (var vv = 0; vv < V; vv++) for (var u = 0; u < U; u++) {
        var x = xL + (u + 0.5) / U * (xR - xL), y = yB + (vv + 0.5) / V * (yT - yB), t = 1, s2 = 0, rr = 1, dR = -1;
        if (cv && y >= cv.c.botY) {
          var c1 = cv.c, inS = c1.one ? (c1.openDir === 'left' ? x < cv.x0 + cv.sd : x > cv.x1 - cv.sd) : (x < cv.x0 + cv.sd || x > cv.x1 - cv.sd);
          var inD = c1.one ? (c1.openDir === 'left' ? (x > cv.x0 && x < cv.x0 + cv.dw) : (x < cv.x1 && x > cv.x1 - cv.dw)) : ((x > cv.x0 && x < cv.x0 + cv.dw) || (x < cv.x1 && x > cv.x1 - cv.dw));
          if (hasS && x > cv.x0 && x < cv.x1 && (!part || inS)) { t *= Ts; s2 = Math.max(0, Tst - Ts); rr = Tst; }      // 빛 장부 E: 속지가 퍼뜨리는 몫 ② = 전체(비스듬함) − 곧게 ①(비스듬함 · 주름)
          if (hasD && inD) { s2 = rr * Math.max(0, TdT - Td); t *= Td; dR = rr; }      /* 빛 장부 F: 겉지가 퍼뜨리는 몫 ② — 속지를 쳤으면 속지를 지난 빛(속지 ②는 겉지를 지나 이 몫에 듦), 완전 암막은 TdT 0 */      // 빛 장부 E: 속지가 퍼뜨린 빛이 겉지를 지나는 몫은 겉지 천 밝기(F)
        }
        if (bb && x > bb.cx - bb.w / 2 && x < bb.cx + bb.w / 2 && y >= bb.y && y <= bb.top) { t *= Tb; s2 = Tb2; }      // 빛 장부 F: 롤 · 콤비가 퍼뜨리는 몫 ②(우드 · 알루미늄은 날개 기하라 0 — 날개 되비침은 통과몫 ltSlatPass)
        WM.data[(j * V + vv) * U + u] = Math.round(clamp(t, 0, 1) * 255);
        if (x > ga && x < gb && y > gy0 && y < gy1) { sA++; sT += t; sD += s2; if (dR >= 0) { sR += dR; sRn++; } }
      }
      g.updateMatrixWorld(true); (WM.zc || (WM.zc = []))[j] = zc;      // 빛 장부 9b-2: 천 면광원 자리(ltAreas)
      var M = new T.Matrix4().set(1 / (xR - xL), 0, 0, -xL / (xR - xL), 0, 1 / (yT - yB), 0, -yB / (yT - yB), 0, 0, 1, -zc, 0, 0, 0, 1).multiply(new T.Matrix4().copy(g.matrixWorld).invert());
      mats.push(M); dirs.push(new T.Vector3(-sd.x, -sd.y, -sd.z).applyMatrix3(new T.Matrix3().setFromMatrix4(M)));
    }
    WM.tex.needsUpdate = true; WM.avg = sA ? sT / sA : 1; WM.dif = sA ? sD / sA : 0; WM.drr = sRn ? sR / sRn : 1;      /* 천 고침: 겉지 뒤에 속지를 쳤으면 겉지에 닿는 빛은 속지를 지난 몫(유리 자리 · 겉지 덮은 곳 평균) — 장부 cloth.lum에 곱함 */      /* 빛 장부 E: 유리 자리 평균 ② = 속지가 퍼뜨리는 몫(장부 sheerGlow) */      // 유리 자리 평균 = 여러 번 튄 햇빛이 쓰는 '곧게 지나는 몫'(ltDirT — 그림과 같은 빛)
    return { n: n, tex: WM.tex, mats: mats, dirs: dirs };
  }
  function ltY(hex, d) { if (!hex) return d; var L = R3E.lab(hex).L; return L > 8 ? Math.pow((L + 16) / 116, 3) : L / 903.3; }      // 측색 L → 반사율(CIE 15 — 값 조사 4절)
  function ltDirT(k) { if (WM.tex) return WM.avg;      // 빛 장부 D3: 창 투과 지도의 유리 자리 평균(그림과 같은 빛). 아래는 지도가 생기기 전(D1 꼴)      // 창으로 든 햇빛이 천 · 블라인드를 곧게 지나는 몫 — 해 그림자 지도가 지금 지나게 하는 것과 같게(겉지 · 롤 · 콤비 판은 막음, 속지는 1 − blk, 날개는 날개 사이)
    if (!k) return 1;
    if (k === 'blind') { var fb = ltFaceB(); return clamp(R3E.C.open + (1 - R3E.C.open) * (fb.slat ? ltSlat(ltSlatPh(), fb.kn).dir : 0), 0, 1); }
    return ltPassC(k, true);
  }
  function ltRz() { var s = slotSky()[0], d = R3E.A.dir && R3E.A.dir.length ? R3E.A.dir : ['남'], o = []; d.forEach(function (x) { if (R3E.WAZ[x] != null) o.push(((s - R3E.WAZ[x]) % 360 + 540) % 360 - 180); }); return o.length ? o : [0]; }      // 빛 장부 G: 창 방향마다 해가 비낀 각(°, sunWin과 같은 식) — 장부 하늘 모형(창 면 하늘빛 · 곧은 햇빛)
  function ltVer() {      // 베란다(결정 대기 #84 ②): 베란다 있는 창 가운데 가장 넓은 창의 { d 깊이(m) · y0 · y1 창 아래 · 위 · hc 베란다 천장(= 커튼박스 안 높이 + RedamLight.ver.hb — room3d-build.js buildPortal 부름과 같은 셈) · hp 바깥 샷시 아래 벽 높이(R3E.verHp — 전창 턱 · 반창 허리 벽) · f 베란다 있는 유리 넓이 몫 } — 없으면 null(장부 light-core.js verK가 모두 1)
    var best = null, ba = 0, tot = 0, va = 0;
    R3E.WINS.forEach(function (w) { var a = w.w * Math.max(0, w.top - w.sill), d = R3E.verD(w); tot += a; if (d > 0) { va += a; if (a > ba) { ba = a; best = { d: d, y0: w.sill, y1: w.top, hc: R3E.R.H + R3E.bx(w.wall).h * R3E.bx(w.wall).k + (window.RedamLight && window.RedamLight.ver ? window.RedamLight.ver.hb : 0.05), hp: R3E.verHp(w) /* 베란다(결정 #770): 천장 = 커튼박스 안 높이(없으면 방 천장) + hb · 아래 벽 = 전창 턱 · 반창 허리 벽 */ }; } } });
    if (!best || !(tot > 0)) return null;
    best.f = va / tot; return best;
  }
  function ltBounce(k, sq) {      // { A 방 겉넓이 · Ag 유리 넓이 · rf 바닥 반사율 · rm 평균 반사율(천장 = 벽 색 · 유리 0.1) · cosI 해가 창에 닿는 각 · dirT 곧게 지나는 몫 }
    var W = R3E.R.W, D = R3E.R.D, H = R3E.R.H, Ag = R3E.WINS.reduce(function (t, w) { return t + w.w * Math.max(0, w.top - w.sill); }, 0), A = 2 * (W * D + W * H + D * H);
    var rW = ltY(surfHex('wall'), 0.8), rF = ltY(surfHex('floor'), 0.4), Aw = Math.max(0, 2 * (W + D) * H - Ag);
    return { A: A, Ag: Ag, rf: rF, rm: (rF * W * D + rW * W * D + rW * Aw + 0.1 * Ag) / A, cosI: Math.max(0, Math.cos(sq.el) * Math.cos(sq.yaw)), dirT: ltDirT(k), dif: WM.tex ? (WM.dif || 0) : 0, drr: WM.tex && WM.drr != null ? WM.drr : 1, rz: ltRz(), ver: ltVer() /* 베란다 */ };      // 빛 장부 E: dif 속지가 퍼뜨리는 몫(창 투과 지도 — 위 ltWinMap)
  }
  function ltAreas() {      // 빛 장부 9b-2(문서 #1113 한계 1 · 2): 면광원 자리 { list: [{ k 'p' 바닥 자국 · 'c' 천 면, j 창, c 꼭짓점 · a · b 두 변(방 자리, 한쪽 면 — a × b 쪽으로 뿜음), ar 넓이 m² }], sinE } — 세기는 장부(light-core.js areaLights)
    var sd = R3E.SUN.d, n = Math.min(WM.N, R3E.WINS.length), out = [], se = Math.max(0, -sd.y);
    for (var j = 0; j < n; j++) {
      var w = R3E.WINS[j], g = R3E.WG[w.wall], nw = R3E.WALLS[w.wall] && R3E.WALLS[w.wall].n; if (!g || !nw) continue;
      var ga = w.x - w.w / 2, gb = w.x + w.w / 2, gy0 = w.sill, gy1 = w.sill + (w.top - w.sill) * R3E.GLS.k, zc = WM.zc && WM.zc[j] != null ? WM.zc[j] : 0.1;
      if (gy1 - gy0 < 0.05 || gb - ga < 0.05) continue;
      g.updateMatrixWorld(true);
      var c0 = R3E.L2W(w.wall, ga, gy0, zc).clone(), cA = R3E.L2W(w.wall, gb, gy0, zc).clone().sub(c0), cB = R3E.L2W(w.wall, ga, gy1, zc).clone().sub(c0);
      if (cA.clone().cross(cB).dot(nw) < 0) { c0.add(cA); cA.negate(); }      // 방 쪽으로 뿜게
      out.push({ k: 'c', j: j, c: c0.toArray(), a: cA.toArray(), b: cB.toArray(), ar: (gb - ga) * (gy1 - gy0) });      // 천 면 = 유리 자리(천이 빛나는 곳 — 천 밝기는 유리 넓이당)
      if (se < 0.02 || sd.dot(nw) < 0.03) continue;      // 해가 이 창으로 안 듦
      var o0 = R3E.L2W(w.wall, 0, 0, 0).clone(), p0 = R3E.L2W(w.wall, ga, gy0, 0).clone(), pA = R3E.L2W(w.wall, gb, gy0, 0).clone(), pB = R3E.L2W(w.wall, ga, gy1, 0).clone();
      [p0, pA, pB].forEach(function (q) { q.addScaledVector(sd, q.y / se); q.y = 0.002; });      // 유리를 해 쪽으로 바닥(높이 0)에 비춤 — 2 mm 위(바닥 스스로는 안 받음)
      var eA = pA.sub(p0), eB = pB.sub(p0), dm = w.wall % 2 ? R3E.R.W : R3E.R.D, d0 = p0.clone().sub(o0).dot(nw), dB = eB.dot(nw);
      if (d0 >= dm - 0.02) continue;
      var s = dB > 1e-4 ? clamp((dm - d0) / dB, 0, 1) : 1; eB.multiplyScalar(s);      // 방 깊이를 넘는 자국은 자름(넘친 빛은 장부가 고른 빛에 남김)
      if (eA.clone().cross(eB).y < 0) { p0.add(eA); eA.negate(); }      // 위로 뿜게
      out.push({ k: 'p', j: j, c: p0.toArray(), a: eA.toArray(), b: eB.toArray(), ar: eA.clone().cross(eB).length() });
    }
    return { list: out, sinE: se };
  }
  function ltLampMain() {      // 빛 장부 9b-3(문서 #1113 한계 4): 방등 자리 { x, y, z, s 등 크기 m } — 여럿(큰 방 2 · 3등)이면 가운데 하나로(그림자 지도 한 장). 매입등 · 간접등 · 레일등만인 구성(③ ④ ⑤)은 null — 그림자 없이 지금처럼
    var P = R3E.LMP && R3E.LMP.mainPos; if (!P || !P.length || lmCf() > 1) return null;
    var o = { x: 0, y: 0, z: 0, s: 0, sp: 0 }; P.forEach(function (q) { o.x += q[0] / P.length; o.y += q[1] / P.length; o.z += q[2] / P.length; o.s = Math.max(o.s, q[3]); P.forEach(function (r) { o.sp = Math.max(o.sp, Math.hypot(q[0] - r[0], q[2] - r[2])); }); });      /* 482번: sp = 등 사이 가장 먼 거리(m) — 등 여럿을 가운데 한 점 그림자로 그리므로, 빛을 내는 넓이가 그만큼 넓은 것으로 보고 그림자를 흐림(light3d.js ceilSpot) */
    return o;
  }
  function ltLay(o) { o.traverse(function (x) { if (x.layers.mask === 16) x.layers.set(0); }); }
  function ltAll() {
    if (!R3E.ALIVE) return;
    var key, o, k = roomReady() ? kindNow() : null, tp = ltPassT(k);      // 빛 장부 H: 멈춘 그림만 따로 고정하던 값(qf — 바깥 1.0 · 통과 0.9 · 해 높이 42° · 맑음 · 건물 가림 없음 · 속지 퍼짐 0 · 천 뒷빛 0 · 방 곱 색 1)을 걷음 — 멈춘 그림도 실시간과 같은 값을 장부에 넘김
    if (R3E.LT.pt == null || R3E.QUICK || R3E.CALM || R3E.LT.snap) R3E.LT.pv = R3E.LT.pt = tp; else if (Math.abs(tp - R3E.LT.pt) > 0.0005) { R3E.LT.pt = tp; ltKick(); }
    var sq = sunPlan(), sd = skyDayK(sunSky()[1]), tn = sunTone(), sCol = tn[0], nlPow = nlK() * nlS() * R3E.GLS.k * R3E.SUNK.k;
    var outInfo = R3E.syncOutside(!!R3E.QUICK || !!R3E.LT.snap), outOcc = (outInfo && outInfo.sunOcc != null ? outInfo.sunOcc : 1.0);      // 420번: 맞은편 동 해 가림 연동
    var isNight = sd <= R3E.NIGHT || R3E.LT.out <= 0.10;
    var liveL = (!R3E.QUICK || R3E.QLT) && R3E.LIVE >= 0 && R3E.STEPS.indexOf(R3E.S.step) >= 0 && R3E.RISE.k > 0.999;
    var onvL = liveL ? R3E.LT.onv : 0 /* 456번: 멈춘 그림에 늘 켜 두던 방 불 25%(등기구 없는 위쪽 빛)를 뺌 */, covevL = liveL ? R3E.LT.covev : 0, brvL = liveL ? R3E.LT.brv : 1.0;
    var kv = R3E.LTK[clamp(Math.round(R3E.LT.kv), 0, 5)] || 6500;
    var sheerDiff = 0;      // 빛 장부 E: 속지가 퍼뜨리는 햇빛은 장부(light-core.js sheerGlow · sheerRoom)가 원단표 ②와 창 투과 지도로 셈 — 옛 표(434번 0.16 · 0.22 · 0.24 · 0.06 — 2단이 많이 비침보다 커서 비침 순서가 뒤집혔음)는 걷음
    var LQ; R3E.PBR_OPT.syncLights(LQ = {      // 빛 장부 F: LQ — 아래 새는 빛 판 · 가구 밑 판이 같은 장부(light-core.js ledger)를 읽음
      wallHex: surfHex('wall'), floorHex: surfHex('floor'), isNight: isNight, wxv: R3E.LT.wxv, sheerDiff: sheerDiff,
      out: R3E.LT.out, pass: (R3E.LT.pv != null ? R3E.LT.pv : 0.8), onv: onvL, covev: covevL, brv: brvL, kelvin: kv,
      sunCol: sCol, skyEl: sunSky()[1], wxSun: wxSunF(R3E.LT.wxv), sunMul: /* 456번(결정 #746): 멈춘 그림(qf)도 창 방향을 따름 — 전에는 늘 100%라 북향 그림에도 정면 햇빛 */ R3E.GLS.k * R3E.SUNK.k * sq.p * outOcc /* 455번: 해가 창에 안 들면(북 · 서향 오전 등) 그림자 드리우는 햇빛 등도 0 — 전에는 35%가 남아 바닥 · 벽에 햇빛 자국 */,
      sunDir: R3E.SUN.d, winNormal: R3E.WALLS[sq.wall] ? R3E.WALLS[sq.wall].n : null, nlPow: nlPow, nlCol: R3E.NLC, sunIn: sq.p, sunOcc: outOcc, winMap: ltWinMap(k) /* 빛 장부 D3: 창 투과 지도 */, bounce: ltBounce(k, sq) /* 빛 장부 D1: 여러 번 튄 햇빛 재료 */, areaGeo: ltAreas() /* 빛 장부 9b-2: 면광원 자리 */, lampMain: ltLampMain() /* 빛 장부 9b-3: 방등 자리 */, cloth: ltCloth(k) /* 빛 장부 A: 장부에 담을 해 드는 몫 · 건물 가림 · 천 성질 '지금 값'(그림에는 안 쓰임) */,
      W: R3E.R.W, D: R3E.R.D, H: R3E.R.H, forceEnv: !!R3E.LT.snap || !!R3E.QUICK,
      winA: R3E.WINS.reduce(function (t, w) { return t + w.w * Math.max(0, w.top - w.sill); }, 0),      // 눈의 적응(결정 #697 · 정리 빛 핵심): 유리 넓이(m²)
      moon: isNight ? { el: moonSky()[1] } : null, scn: R3E.scnNow(), lampCos: Math.cos(nlA() * Math.PI / 180) * Math.cos((R3E.C.nly != null ? nlY() : R3E.NLD[0]) * Math.PI / 180),      /* 빛 장부 밤: 보름달 높이 · 창밖 풍경(밤하늘 도시 불빛) · 가로등이 창에 닿는 각 cos */
      still: !!R3E.QUICK      // 멈춘 그림(최종 제안 · 상담 마무리) 표시만 — 빛 장부 H부터 멈춘 그림도 모두 실시간과 같은 장부 · 눈 식(옛 고정 노출 걷음)
    });
    var LB = window.RedamLight.ledger(LQ), LV = window.RedamLight.lampLevels({ isNight: isNight, onv: onvL, covev: covevL, br: brvL }), Ed = (LB.room.diffAll != null ? LB.room.diffAll : LB.room.sky) + LV.dayHemi /* 빛 장부 9b-2: 면광원도 퍼진 빛 */, Es = LB.room.sun * Math.max(0, -R3E.SUN.d.y) * (LQ.bounce ? LQ.bounce.dirT : 1); R3E.GSHF = isNight ? 1 : Ed / Math.max(1e-4, Ed + Es); var B = Math.pow(Math.max(0, LB.cloth.backV != null ? LB.cloth.backV : LB.cloth.back /* 빛 장부 G2: 눈 맞춤을 안 타는 판이라 G2 전 크기(backV) */), 0.8) * R3E.GLS.k * R3E.SUNK.k, sc = ltSunCol(), M = ltMul();      /* 빛 장부 F: 새는 빛 판 · 블라인드 빛 세기 = 장부 cloth.back(옛 ltBack — 바깥 밝기만, 해가 드는지와 무관)의 0.8제곱(판은 눈 맞춤을 안 타 옛 곡선 그대로) · GSHF = 바닥에 닿는 빛 가운데 퍼진 빛 몫(가구 밑 판 — room3d.js syncGtaoShadowAtten) */ var nlb = nlK() * R3E.NLB * nlS() * R3E.GLS.k * R3E.SUNK.k; if (nlb > B) { B = nlb; sc = R3E.NLC; }
    for (key in R3E.POOL) { o = R3E.POOL[key]; if (o.kind === 'glass') { ltLay(o.m); ltLay(o.t); } else if (o.kind === 'set') { ltLay(o.l.m); ltLay(o.r.m); ltLay(o.sh); } else if (o.kind === 'blind') ltLay(o.m); }
    if (R3E.hemDim.layers.mask === 16) R3E.hemDim.layers.set(0);
    for (key in R3E.POOL) { o = R3E.POOL[key]; if (o.sp) o.sp.forEach(function (m) { m.visible = false; }); }
    if (k !== 'blind') groups().forEach(function (gr, gi) {
      var st = R3E.POOL['c' + gi]; if (!st || !st.live) return;
      var c = R3E.CB(gr), vw = Math.min(c.cw, wlen(gr.wall) - 0.006), list = ltWins(gr.wall), coveSeg = pbrCoveSeg(gr.wall), hasS = k === 'double' || k === 'sheer', hasD = k === 'double' || k === 'drape';
      var spanRef = c.one ? vw : vw / 2, shG = clamp(Math.pow(spanRef / Math.max(0.01, Math.min(c.sdw, spanRef)), 0.42), 1.0, 2.2);
      var Ts = Math.pow(R3E.LTST[lvOf(gi)], Math.min(3, spanRef / Math.max(0.01, Math.min(c.sdw, spanRef))));
      var shem = R3E.HEMV > 0.03 ? R3E.HEM * R3E.HEMV : 0, dhem = R3E.DHEMV > 0.03 ? R3E.HEM * R3E.DHEMV : 0;
      var shHemY = shem > 0.01 ? c.botY + shem : -10.0, dHemY = dhem > 0.01 ? c.botY + dhem : -10.0;
      pbrSyncMat(st.sh.material, gr.wall, c.openDir === 'right' ? c.cx + vw / 2 : c.cx - vw / 2, c.cy, shHemY, coveSeg, list, hasS ? 1.0 : 0.0, shG);
      var Td = Math.pow(ltDT(gi), Math.min(3, spanRef / Math.max(0.01, Math.min(c.dw, spanRef)))), Bd = B * (hasS ? 1 - 0.45 * (1 - Ts) : 1);
      var drPas = hasS ? 1 - 0.45 * (1 - Ts) : 1.0;
      [[st.l, -1], [st.r, 1]].forEach(function (q) {
        var d = q[0];
        pbrSyncMat(d.m.material, gr.wall, c.cx + q[1] * vw / 2, c.cy, dHemY, coveSeg, list, drPas);
      });
      if (hasS || hasD) ltSpill(st, gr, c, vw, B * 0.45, sc, hasS, hasD, Ts, Td);
    });
    else R3E.WINS.forEach(function (w, j) { ltBlind(w, j, B * 0.45, sc, M); });
    R3E.glassSync(); lampGo(false); invalidate();
  }
  function ltSpOn(m, g, a, sc) { m.userData.redamSpill = 1;      /* 빛 장부 F: 새는 빛 판 — 반사 지도(light3d.js updateBounceEnv)는 안 찍음 */ a = clamp(a * R3E.LTSP, 0, 0.9); if (a < 0.01) return; if (m.parent !== g) g.add(m); m.visible = true; m.material.opacity = a; m.material.color.setRGB(Math.min(1, sc[0]), Math.min(1, sc[1]), Math.min(1, sc[2])); }
  function ltSpill(st, gr, c, vw, B, sc, hasS, hasD, Ts, Td) {
    var g = R3E.WG[gr.wall], L = wlen(gr.wall), x0 = c.cx - vw / 2, x1 = c.cx + vw / 2, u = span(gr), hh = (u.top - u.sill) * R3E.GLS.k, m, a, b, len, f, dp;
    if (!st.sp) st.sp = [0, 1, 2].map(function () { var q = new R3E.THREE.Mesh(new R3E.THREE.PlaneGeometry(1, 1), new R3E.THREE.MeshBasicMaterial({ map: R3E.glowTex, transparent: true, opacity: 0, depthWrite: false, side: R3E.THREE.DoubleSide, toneMapped: false })); q.visible = false; return q; });
    var cov = (0.35 + 0.65 * (1 - (hasD ? Td : 1) * (hasS ? Ts : 1))) * (hasS ? 1 : 1 - 0.8 * R3E.C.open);      // 천이 빛을 막을수록 새는 빛이 도드라진다 · 겉커튼만 걷어 두면 유리가 그대로 보이니 뺀다
    if (B < 0.01 || hh < 0.1) return;
    a = Math.max(x0, u.a - 0.1); b = Math.min(x1, u.b + 0.1); len = b - a; m = st.sp[0];
    if (len > 0.05) {
      if (c.botY < 0.3) { f = (0.12 + 0.88 * sm(0.005, 0.12, c.botY)) * (1 - 0.6 * sm(0.05, 0.9, u.sill)); dp = 0.18 + Math.min(0.7, c.botY * 5); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.set(len, dp, 1); m.position.set((a + b) / 2, 0.006, c.zd + dp / 2 - 0.02); }
      else { f = 1 - sm(0.03, 0.4, Math.max(0, u.sill - c.botY)); dp = 0.3; m.rotation.set(0, 0, 0); m.scale.set(len, dp, 1); m.position.set((a + b) / 2, c.botY - dp / 2, 0.006); }
      ltSpOn(m, g, f * cov * B, sc);
    }
    [[st.sp[1], -1, x0, Math.max(0, u.a - x0)], [st.sp[2], 1, x1, Math.max(0, x1 - u.b)]].forEach(function (q) {
      var wd = Math.min(0.3, q[1] < 0 ? q[2] + L / 2 - 0.01 : L / 2 - 0.01 - q[2]); if (wd < 0.04) return;
      q[0].rotation.set(0, 0, q[1] < 0 ? -Math.PI / 2 : Math.PI / 2); q[0].scale.set(hh + 0.1, wd, 1); q[0].position.set(q[2] + q[1] * wd / 2, u.sill + hh / 2, 0.006);
      ltSpOn(q[0], g, 0.75 * (1 - sm(0.03, 0.45, q[3])) * cov * B, sc);
    });
  }
  function ltBRate(k, hex) { var q = R3E.LTBR[k], L = hex ? R3E.lab(hex).L : 75, f = clamp((92 - L) / 57, 0, 1); return q[0] + (q[1] - q[0]) * f; }
  function ltRho(hex) { return hex ? clamp((R3E.lab(hex).L - 20) / 75, 0.12, 1) : 0.6; }      // 빛을 되비추는 정도 — 흰색에 가까울수록 1, 짙은 색은 0.12까지(화이트 우드의 날개가 가장 환하게 번지는 까닭)
  function ltSlatPh() { return R3E.SLCLOSE * (1 - clamp(R3E.SLV, 0, 2)); }      // 날개의 기울기 — + 방 쪽 끝이 아래로(0 닫힘) · 0 수평(1) · − 방 쪽 끝이 위로(2 닫힘)
  // 날개 사이로 드는 빛 — 날개와 해를 옆에서 본 그림으로만 센다. dir: 해가 날개 사이를 곧바로 지나는 몫(날개가 햇살과 나란할수록 1) · lit: 날개 윗면에서 해를 바로 받는 폭(창 쪽 끝에서부터)
  //  dif: 하늘빛(흐린 날의 빛 — 여러 높이에서 고루 온다)이 지나는 몫 · op: 열린 정도 · up: 위로 돌린 정도 · d: 해의 높이 − 날개 기울기
  function ltProf() { var q = sunPlan(); return q.p > 0.001 ? Math.atan(Math.tan(q.el) / Math.max(0.2, Math.cos(q.yaw))) : R3E.LT.el * Math.PI / 180; }      // 빛 장부 G(문서 #1108 사): 옆에서 본 해 각 tan φ = tan(해 높이) ÷ cos(창에서 비낀 각)(값 조사 1-5) — 해가 창에 안 들면 옛 45°(곧바로 지나는 햇빛이 없어 dir은 그림 띠에만)
  function ltSlat(ph, kn) {
    var wr = R3E.SLAT[kn].w, el = ltProf(), ce = Math.cos(el), d = el - ph, dif = 0, tw = 0, i, a, w;
    for (i = -1; i <= 5; i++) { a = i * 15 * Math.PI / 180; w = Math.cos(a) * (i <= 0 ? 0.5 : 1); dif += w * Math.max(0, 1 - wr * Math.abs(Math.sin(a - ph)) / Math.cos(a)); tw += w; }
    return { d: d, dir: Math.max(0, 1 - wr * Math.abs(Math.sin(d)) / ce), lit: d > 0.001 ? Math.min(1, ce / (wr * Math.sin(d))) : 1, dif: dif / tw, op: 1 - Math.min(1, Math.abs(ph) / R3E.SLCLOSE), up: sm(0, 1, -ph / R3E.SLCLOSE) };
  }
  // 날개 한 장의 폭을 따라 번지는 빛의 모양 — u: 0 방 쪽 끝 → 1 창 쪽 끝. [하늘빛 몫, 햇빛 몫]을 돌려준다(세기는 재료가 바깥 빛 막대대로 곱한다). 음수는 가라앉는 자리
  //  윗면(아래로 돌리면 방에서 보이는 면): 날개가 해보다 가파르면(닫힘) 윗날개 아랫면에서 되비친 빛이 창 쪽 끝(보기에는 위쪽)에서 번져 내려오고(화이트 ~ 회색), 해보다 누우면 해를 바로 받는다
  //  아랫면(위로 돌리면 방에서 보이는 면): 아랫날개 윗면에서 되비친 빛만 받는다 — 두 번 꺾인 빛이라 훨씬 옅고, 위로 닫을수록 더 옅다
  function ltSlatG(q, soft, u, top) {
    // 11-28 밤 사장님: "완전 닫았을 때는 생각보다 빛이 적게 날개에 든다 · 빛 부분이 그림자보다 적다" — 닫힐수록 빛이 창 쪽 끝(보기에는 위쪽 4분의 1쯤)에만 좁게 남고 나머지는 그림자. 열릴수록 넓게 번진다
    var pw = 1.5 + 3.5 * (1 - q.op), f = soft ? Math.pow(u, pw) : sm(0.45 + 0.3 * (1 - q.op), 0.97, u), gA, gB, hit, bnc;      // 우드는 부드럽게 번지고 알루미늄은 또렷한 띠
    if (top) {
      hit = (0.35 + 0.65 * sm(0, 0.6, Math.sin(Math.max(0, q.d)))) * (0.25 * f + 0.75 * sm(1 - q.lit - 0.2, 1 - q.lit, u));
      bnc = 0.62 * (0.4 + 0.6 * Math.sin(Math.max(0, -q.d))) * f;
      gB = bnc + (hit - bnc) * sm(-0.12, 0.12, q.d); gA = 0.4 * (0.45 + 0.55 * q.op) * f;
    } else {
      gB = (q.d > 0 ? 0.5 * Math.sin(q.d) * q.lit * (1 - 0.6 * q.up) : 0.3) * f; gA = 0.22 * (0.4 + 0.6 * q.op) * (1 - 0.4 * q.up) * f;
    }
    return [gA - R3E.LTSL.shade * (1 - f), gB];      // 빛이 닿지 않는 자리는 역광이라 고르게 조금 가라앉는다
  }
  function ltSlatPass(kn, hex) {      // 내린 날개를 지나 방에 드는 빛의 몫 — 곧바로 지나는 빛(맑은 날은 햇살, 흐린 날은 하늘빛) + 날개에 닿아 되비친 빛(밝은 색일수록 · 아래로 돌렸을수록 많다)
    var q = ltSlat(ltSlatPh(), kn), ws = 0.6 * ltSun() * clamp(sunPlan().p, 0, 1), thr = (ws * q.dir * 0.8 + (1 - ws) * q.dif) * (0.5 + 0.5 * q.op), bnc = ltRho(hex) * 0.3 * (1 - 0.75 * q.up) * (0.35 + 0.65 * q.op);
    return clamp(thr + (1 - thr) * bnc, 0, 1);
  }
  function ltPad(A, P) { var m = P.length / 3 * 2; while (A.length < m) A.push(0); }      // 빛이 번지지 않는 면(테두리 · 줄 · 쌓인 날개)은 0
  // 콤비의 막힌 띠 — 띠의 위 · 아래 가장자리에 얼마나 가까운지(1 가장자리 → 0 LTGAP.w 안쪽)를 꼭짓점마다 싣는다. 번지는 빛은 재료가 그린다. b0: 막힌 띠의 높이 · first: 판의 맨 위에 붙은 띠는 위 가장자리가 없다(윗상자)
  function ltBandGeo(w, h, list, shade, b0, first, vShift) {
    var g = R3E.bandGeo(w, h, list, shade, vShift), A = [], W = R3E.LTGAP.w, kl = Math.sqrt(R3E.LTGAP.low);
    list.forEach(function (q) {
      var yu = q[2] != null ? q[2] : (q[0] > 0.0005 ? q[0] : q[1] - b0), top = first && q[0] <= 0.0005;      // 424번: 잘리기 전 띠 위 끝(q[2]) 기준, 윗상자에 닿은 띠는 위쪽 번짐 없음
      function cc(y) { return [top ? 0 : 1 - (y - yu) / W, kl * (1 - (yu + b0 - y) / W)]; }
      var lo = cc(q[1]), hi = cc(q[0]); A.push(lo[0], lo[1], lo[0], lo[1], hi[0], hi[1], hi[0], hi[1]);      // 꼭짓점 차례(bandGeo): 아래 둘 · 위 둘
    });
    g.setAttribute('aLt', new R3E.THREE.Float32BufferAttribute(A, 2)); return g;
  }
  // 블라인드 둘레로 새는 빛(사장님: 좌 · 우 · 아래가 창틀과 가까울수록 더 번진다) — 유리 끝에서 블라인드 끝까지 덮은 폭(ov)이 좁을수록, 블라인드가 벽에서 멀리 달릴수록(z) 유리에서 비스듬히 나온 빛이 더 빠져나온다
  function ltLeakB(ov, z) { ov = Math.max(0, ov); return 1 - ov / Math.sqrt(ov * ov + z * z); }      // 창과 꼭 같은 크기(ov 0)일 때 가장 많이 샌다
  function ltLeaks(w, bb) {      // 그 창의 블라인드에서 왼쪽 · 오른쪽 · 아래로 새는 정도(0 ~ 1). 유리를 다 못 덮은 쪽(1 cm 넘게 모자람)은 유리가 그대로 보이므로 0
    var L = wlen(w.wall), vbw = Math.min(bb.w, L - 0.006), xa = bb.cx - vbw / 2, xb = bb.cx + vbw / 2, ga = w.x - w.w / 2, gb = w.x + w.w / 2, down = 1 - sm(0.02, 0.25, R3E.C.open);
    return { xa: xa, xb: xb, ga: ga, gb: gb, l: ga - xa > -0.012 ? ltLeakB(ga - xa, bb.zo) : 0, r: xb - gb > -0.012 ? ltLeakB(xb - gb, bb.zo) : 0, b: w.sill - bb.y > -0.012 ? ltLeakB(w.sill - bb.y, bb.zo) * down : 0 };
  }
  // 지금 걸린 블라인드가 빛을 지나게 하는 정도 — t1: 판 · 막힌 띠가 밝아지는 정도 · t2: 비치는 띠 · face: 판 자체를 지나는 빛 · low: 내린 자리 전체로 방에 드는 몫
  function ltFaceB() {
    var f = R3E.LAYER.blind, hx = f && f.hex, dark = !!(f && f.blackout === 'full'), kn = bkNow(), t = R3E.BK[kn].band ? R3E.combiOpenT() : clamp(R3E.SLV, 0, 1), o = { kn: kn, hx: hx, dark: dark, slat: !!R3E.SLAT[kn], band: !!R3E.BK[kn].band, t1: 0, t2: 0 };      // 424번: 콤비는 실제 감김 위상에서 열림 정도를 셈
    if (o.slat) { o.face = o.low = ltSlatPass(kn, hx); var po = dark ? 0 : R3E.perfOpen(); if (po) { o.t1 = po * 0.9; o.face = o.low = clamp(o.low + (1 - o.low) * po * 0.8, 0, 1); } }      // 385번: 타공 — 구멍으로 바깥 빛이 비치고(t1: 창 자리만 밝게) 방에도 그만큼 더 든다
    else if (o.band) {
      var bd = R3E.bandNow(), fr = bd[1] / (bd[0] + bd[1]), so = dark ? 0 : 1 - ltBRate('solid', hx), sh = 1 - ltBRate('sheer', hx);
      o.t1 = so; o.t2 = sh * (so + (1 - so) * t); o.face = so;      // 막힌 띠가 뒤를 가리면(닫힘) 비치는 띠도 덜 밝다
      o.low = (1 - fr * t) * so * (0.5 + 0.5 * sh) + fr * t * sh + R3E.LTGAP.pass * (1 - t) * (0.4 + 0.6 * ltRho(hx));      // 닫힘: 막힌 띠를 지난 빛 + 두 겹 사이로 번진 빛 · 열림: 비치는 띠끼리 겹친 자리로
    } else o.t1 = o.face = o.low = dark ? 0 : 1 - ltBRate('roll', hx);
    return o;
  }
  function ltPassB() {      // 창으로 든 빛이 블라인드를 지나 방에 닿는 몫 — 걷어 올린 만큼 + 내린 자리 + 둘레로 새는 빛
    var fb = ltFaceB(), tot = 0, sum = 0;
    R3E.WINS.forEach(function (w, j) { var lk = ltLeaks(w, R3E.BB(j)), area = w.w * (w.top - w.sill); sum += area * clamp(R3E.C.open + (1 - R3E.C.open) * fb.low + 0.01 + 0.03 * (lk.l + lk.r) / 2 + 0.03 * lk.b, 0, 1); tot += area; });
    return tot ? sum / tot : 1;
  }
  function ltBlind(w, j, B, sc, M) {      // 블라인드 한 장에 받은 빛 · PBR 유니폼 동기화 (403번)
    var b = R3E.POOL['b' + j]; if (!b || !b.live) return;
    var bb = R3E.BB(j), fb = ltFaceB(), hx = fb.hx, list = ltWins(w.wall), ox = bb.cx, oy = bb.top - bb.h / 2;
    var coveSeg = pbrCoveSeg(w.wall), ph = R3E.SLAT[bkNow()] ? R3E.SLCLOSE * (1 - clamp(R3E.SLV, 0, 2)) : 0, tiltNorm = clamp(ph / (80 * Math.PI / 180), -1.0, 1.0);
    pbrSyncMat(b.m.material, w.wall, ox, oy, -10.0, coveSeg, list, 1.0, null, tiltNorm);
    pbrSyncMat(b.sm.material, w.wall, ox, oy, -10.0, coveSeg, list, 1.0, null, tiltNorm);
    pbrSyncMat(b.m2.material, w.wall, ox, oy, -10.0, coveSeg, list, 1.0, null, tiltNorm);
    pbrSyncMat(b.m4.material, w.wall, ox, oy, -10.0, coveSeg, list, 1.0, null, tiltNorm);
    // 425번: 옛 2패스 블라인드 ltU/SU 제거 (단일 PBR 셰이더 pbrSyncMat으로 통합)
    if (b.ov) b.ov.material.opacity = fb.band && hx ? clamp(R3E.LTOV * fb.t1 * B * 0.45, 0, 0.14) : 0;
    if (b.pc) { b.pc.tex.repeat.copy(b.p.tex.repeat); b.pc.set(b.p.hex, false); }
    ltSpillB(b, w, bb, B, sc, 0.35 + 0.65 * (1 - Math.min(1, fb.low * 1.5)));
  }
  // 새는 빛을 그린다 — 블라인드 양 끝 바깥의 벽에 한 줄씩, 아랫단 밑(창 아래 벽 · 바닥까지 오는 창이면 바닥)에 한 줄. 커튼의 ltSpill과 같은 그림을 쓴다
  function ltSpillB(b, w, bb, B, sc, cov) {
    var g = R3E.WG[w.wall], L = wlen(w.wall), lk = ltLeaks(w, bb), gh = (w.top - w.sill) * R3E.GLS.k, y0 = Math.max(w.sill, bb.y), y1 = Math.min(w.sill + gh, bb.top), reach = 0.07 + 2.2 * bb.zo, k = cov * B * R3E.LTSPB / R3E.LTSP, m, a, c, dp, f;
    if (!b.sp) b.sp = [0, 1, 2].map(function () { var q = new R3E.THREE.Mesh(new R3E.THREE.PlaneGeometry(1, 1), new R3E.THREE.MeshBasicMaterial({ map: R3E.glowTex, transparent: true, opacity: 0, depthWrite: false, side: R3E.THREE.DoubleSide, toneMapped: false })); q.visible = false; return q; });
    if (B < 0.01 || gh < 0.1) return;
    a = Math.max(lk.xa, lk.ga - 0.05); c = Math.min(lk.xb, lk.gb + 0.05); m = b.sp[0];
    if (c - a > 0.05 && lk.b > 0.01) {
      if (bb.y < 0.3) { f = lk.b * (0.25 + 0.75 * sm(0.005, 0.12, bb.y)); dp = 0.16 + Math.min(0.6, bb.y * 4 + bb.zo * 2); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.set(c - a, dp, 1); m.position.set((a + c) / 2, 0.006, bb.zo + dp / 2 - 0.02); }
      else { f = lk.b; dp = Math.min(reach, bb.y - 0.02); m.rotation.set(0, 0, 0); m.scale.set(c - a, dp, 1); m.position.set((a + c) / 2, bb.y - dp / 2, 0.006); }
      ltSpOn(m, g, f * k, sc);
    }
    if (y1 - y0 > 0.1) [[b.sp[1], -1, lk.xa, lk.l], [b.sp[2], 1, lk.xb, lk.r]].forEach(function (q) {
      var wd = Math.min(reach, q[1] < 0 ? q[2] + L / 2 - 0.01 : L / 2 - 0.01 - q[2]); if (wd < 0.03 || q[3] < 0.01) return;
      q[0].rotation.set(0, 0, q[1] < 0 ? -Math.PI / 2 : Math.PI / 2); q[0].scale.set(y1 - y0 + 0.06, wd, 1); q[0].position.set(q[2] + q[1] * wd / 2, (y0 + y1) / 2, 0.006);
      ltSpOn(q[0], g, q[3] * k, sc);
    });
  }
  function ltPaint() {      // 빛 조절 한 줄 — 방이 지어진 뒤(측정 · 선택), 손님용에서는 늘
    var el = $('lt'); if (!el) return;
    var show = R3E.GUEST ? !R3E.GUEST.still : (R3E.S.step === 'measure' || R3E.S.step === 'cur') && !!R3E.A.room && !!R3E.A.win && R3E.SUNK.k > 0.999;      // 361번: 벽 · 바닥 색을 안 재도(나중에 측정) · 공간 짓기에서도 방향을 확인해 빛이 들면(짓기 밖은 늘 1)
    if (el.hidden !== !show) el.hidden = !show; if (!show) { if (R3E.TMP) R3E.tmOpen(false); return; }      // 380번: 빛 줄이 숨으면 해 작은 창도 닫는다
    var ng = $('ltng'), dy = $('ltdy'), wx = $('ltwx'), kq = $('ltk'), bm = $('ltbm'), b = $('lton'), cb = $('ltcove'), gt = $('ltgtao'), gOn = R3E.PBR_OPT.isGtaoEnabled(), lon = ltIsOn(), cov = !!R3E.LT.cove, nt = isNightNow(), brPct = Math.round(R3E.LT.br * 100), brM = R3E.LT.km === 'b', sk = R3E.slPaintKind(), sig = [nt ? 1 : 0, R3E.LT.wx, R3E.LT.k, brPct, R3E.LT.km, lon, cov, gOn ? 1 : 0, sk, sk ? (sk === 'band' ? R3E.C.open.toFixed(4) : R3E.C.slit.toFixed(3) + '|' + R3E.C.open.toFixed(3)) : '', lmCf(), moNow(), tmNow(), (R3E.A.dir || []).join()].join('|');      // 389·390·391·427번: 밝기 · 구석 그늘 토글
    if (sig === R3E.LT.sig) return; R3E.LT.sig = sig;
    R3E.slPaint(sk);      // 297번
    if (ng) { ng.classList.toggle('on', nt); ng.setAttribute('aria-pressed', String(nt)); }
    if (dy) { dy.classList.toggle('on', !nt); dy.setAttribute('aria-pressed', String(!nt)); }
    if (wx) { wx.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + R3E.WXI[R3E.LT.wx] + '</svg><span class="wxl">' + R3E.WXN[R3E.LT.wx] + '</span>'; wx.setAttribute('aria-label', '날씨 · ' + R3E.WXL[R3E.LT.wx]); wx.classList.toggle('on', R3E.LT.wx > 0); }
    if (bm) {
      bm.classList.toggle('on', brM); bm.classList.toggle('off', !lon && !cov); bm.classList.toggle('hi', brPct > 100 && (lon || cov));
      bm.setAttribute('aria-pressed', String(brM)); bm.setAttribute('aria-label', '조명 밝기 ' + brPct + '% · ' + (brM ? '색온도 조절로 전환' : '밝기 조절로 전환'));
      bm.style.setProperty('--bc', R3E.LTBH[R3E.LT.k] || R3E.LTCH[R3E.LT.k]);
      var rg = bm.querySelector('.rg-fg'), rgC = 84.823; if (rg) rg.setAttribute('stroke-dasharray', (rgC * clamp(R3E.LT.br, 0.15, 1)).toFixed(1) + ' ' + rgC.toFixed(1));
      var bn = bm.querySelector('.bn'); if (bn) bn.textContent = String(brPct);
    }
    kq.classList.toggle('brm', brM); kq.classList.toggle('off', !lon && !cov);
    var ktk = kq.querySelector('.tk'); if (ktk) ktk.hidden = !brM;
    if (brM) {
      kq.style.setProperty('--p', ltBrP(R3E.LT.br).toFixed(4)); kq.style.setProperty('--lc', R3E.LTCH[R3E.LT.k]); kq.style.setProperty('--c', ltBrCol(R3E.LT.br, R3E.LTCH[R3E.LT.k]));
      kq.setAttribute('aria-label', '방 조명 밝기'); kq.setAttribute('aria-valuemin', '25'); kq.setAttribute('aria-valuemax', '130'); kq.setAttribute('aria-valuenow', String(brPct));
    } else {
      kq.style.setProperty('--p', ((R3E.LT.k + 0.5) / 6).toFixed(4)); kq.style.setProperty('--c', R3E.LTCH[R3E.LT.k]);
      kq.setAttribute('aria-label', '방 조명 빛 색'); kq.setAttribute('aria-valuemin', '2700'); kq.setAttribute('aria-valuemax', '6500'); kq.setAttribute('aria-valuenow', String(R3E.LTK[R3E.LT.k]));
    }
    b.classList.toggle('on', lon); b.setAttribute('aria-pressed', String(lon));
    if (cb) { cb.hidden = !R3E.LMP.ok; cb.classList.toggle('on', cov); cb.setAttribute('aria-pressed', String(cov)); }      // 389번: 커튼박스 간접등 스위치
    if (gt) { gt.classList.toggle('on', gOn); gt.setAttribute('aria-pressed', String(gOn)); }      // 427번: 구석 그늘 토글 상태
    lmPaint();      // 362번
    R3E.tmPaint();      // 380번 · 390번
  }
  function ltGrab(el, e, held) {      // 막대를 잡은 손가락의 자리 → 값
    if (held) R3E.PBR_OPT.setDragging(true);
    var r = el.getBoundingClientRect(), v = clamp((e.clientX - r.left - 14) / Math.max(1, r.width - 28), 0, 1);
    if (el.dataset.ltx === 'sl') { R3E.slSet(v * (R3E.slitKind() === 'slat' ? 2 : 1), held); return; }      // 424번: 우드·알루미늄 0~2, 콤비 0~1
    if (el.dataset.ltx === 'nla' || el.dataset.ltx === 'nlg' || el.dataset.ltx === 'nly') { nlSet(el.dataset.ltx, v, held); return; }      // 378번 · 383번: 가로등 높이 · 세기 · 좌우
    if (R3E.LT.km === 'b') {
      var bv = ltBrV(v); if (!held && Math.abs(bv - 1) < 0.035) bv = 1;      // 391번: 손을 뗄 때 기본 100% 눈금에 살짝 붙음
      R3E.LT.br = bv;
    } else {
      R3E.LT.k = clamp(Math.floor(v * 6), 0, 5);
    }
    R3E.LT.dirty = true; if (!ltIsOn() && !R3E.LT.cove) { R3E.LT.on = true; R3E.LT.touched = true; }      // 389번 · 391번: 둘 다 꺼져 있을 때만 메인등 켜기(커튼박스 간접등 단독 무드등 유지)
    ltPaint(); ltGo();
  }
  function sunDay(m) {      // 그 달 15일의 [해의 기울기(°), 시계 시간 − 태양시(시간), 한낮부터 해 질 때까지(시간)] (실수 달 보간 지원)
    var mc = clamp(m, 1, 12), i = Math.min(10, Math.floor(mc) - 1), f = mc - (i + 1), n = R3E.MOD[i] + (R3E.MOD[i + 1] - R3E.MOD[i]) * f;
    var R = Math.PI / 180, de = 23.44 * Math.sin(2 * Math.PI * (284 + n) / 365), B = 2 * Math.PI * (n - 81) / 364, eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);      // eq: 균시차(분)
    return [de, (135 - 126.98) / 15 - eq / 60, Math.acos(clamp(-Math.tan(37.5 * R) * Math.tan(de * R), -1, 1)) / R / 15];
  }
  function sunSkyAt(m, h) {      // 390번: 달 m · 시계 시간 h의 서울 하늘 해 [방위(°, 남 0 · 서 +), 높이(°)]
    var R = Math.PI / 180, la = 37.5 * R, d = sunDay(m), de = d[0] * R, H = (h - d[1] - 12) * 15 * R;      // H: 태양시로 한낮부터 지난 각
    var el = Math.asin(Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(la) - Math.tan(de) * Math.cos(la));
    return [az / R, el / R];
  }
  function moonSkyAt(m, h) {      // 빛 장부 밤: 보름달 자리 [방위(°, 남 0 · 서 +), 높이(°)] — 보름은 해의 맞은편(기울기 반대 · 시간각 + 12시간). 날짜 · 위상은 안 셈(늘 보름 — 상담 기준을 늘 같게, 지시서 '갈림길')
    var R = Math.PI / 180, la = 37.5 * R, d = sunDay(m), de = -d[0] * R, H = ((h - d[1] - 12) * 15 + 180) * R;
    var el = Math.asin(Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(la) - Math.tan(de) * Math.cos(la));
    return [az / R, el / R];
  }
  function moonSky() { return moonSkyAt(moDraw(), hrDraw()); }      // 빛 장부 밤: 지금 그려지는 하늘의 보름달
  function ltNite() { return skyDayK(sunSky()[1]) <= R3E.NIGHT || R3E.LT.out <= 0.10; }      // 빛 장부 밤: 밤인지(ltAll의 isNight와 같은 식)
  function slotSky() { return ltNite() ? moonSky() : sunSky(); }      // 빛 장부 밤: 해 자리(그림자 드리우는 등)에 든 것 — 낮은 해, 밤은 보름달(가로등을 켜면 sunSync가 가로등 방향으로 바꿈)
  function sunSky() { return sunSkyAt(moDraw(), hrDraw()); }      // 지금 그려지는 하늘의 해
  function sunWin(x) {      // 향 x의 창에 드는 해
    if (R3E.WAZ[x] == null) return null;
    var s = slotSky(), r = ((s[0] - R3E.WAZ[x]) % 360 + 540) % 360 - 180, c = Math.cos(r * Math.PI / 180);      // r: 창이 보는 쪽에서 해가 서쪽(+)으로 비낀 각
    return [clamp(-r, -70, 70), clamp(s[1], 2, 80), sm(0.05, 0.35, c) * sm(0, 4, s[1])];      // 아주 비스듬하거나 아주 높은 해는 그리는 각만 막음(곧바로 드는 몫은 그대로 줄어듦)
  }
  function sunTone() {      // 380번 · 390번 · 416번: 겨울 한낮 고도(26~30°)도 중립 한낮 빛으로
    var e = sunSky()[1], w = sm(11, 14, hrDraw()), a = sm(12, 26, e), b = 1 - sm(2, 11, e);
    return [[0, 1, 2].map(function (i) { var lo = R3E.SUNTC[0][i] + (R3E.SUNTC[2][i] - R3E.SUNTC[0][i]) * w, x = lo + (R3E.SUNTC[1][i] - lo) * a; return x + (R3E.SUNTC[3][i] - x) * b; }), 0.95 + 0.05 * w - 0.2 * b];
  }
  function nlS() { return clamp(+R3E.C.nlg || 1, R3E.NLS[0], R3E.NLS[1]); }
  function nlY() { return clamp(R3E.C.nly != null ? +R3E.C.nly : 0, R3E.NLY[0], R3E.NLY[1]); }
  function nlA() { return clamp(R3E.C.nla != null ? +R3E.C.nla : 9, R3E.NLA[0], R3E.NLA[1]); }
  function nlV(k) { return k === 'nly' ? (nlY() - R3E.NLY[0]) / (R3E.NLY[1] - R3E.NLY[0]) : k === 'nla' ? (nlA() - R3E.NLA[0]) / (R3E.NLA[1] - R3E.NLA[0]) : (nlS() - R3E.NLS[0]) / (R3E.NLS[1] - R3E.NLS[0]); }      // 막대 자리(0 ~ 1)
  function nlPaint() { [].forEach.call(R3E.root.querySelectorAll('[data-nlcpick]'), function (b) { var on = b.dataset.nlcpick === (R3E.C.nlc || 'neutral'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); ['nly', 'nla', 'nlg'].forEach(function (k) { var el = $(k); if (!el) return; el.style.setProperty('--p', nlV(k).toFixed(4)); el.setAttribute('aria-valuenow', Math.round(k === 'nly' ? nlY() : k === 'nla' ? nlA() : nlS() * 100)); }); }
  function nlOpen(b) {      // 작은 창 — 단추 바로 아래(방 그림 맨 위), 단추 가운데에 맞추되 방 그림 안에서
    R3E.NLP = !!b; if (R3E.NLP) R3E.scnOpen(false);
    var p = $('nlp'), t = $('nl'), st = $('stage'); if (t) t.setAttribute('aria-expanded', String(R3E.NLP)); if (!p) return; p.hidden = !R3E.NLP; if (!R3E.NLP) return; nlPaint();
    if (t && st) { var r = t.getBoundingClientRect(), s = st.getBoundingClientRect(); p.style.left = clamp(r.left + r.width / 2 - s.left - p.offsetWidth / 2, 8, Math.max(8, s.width - p.offsetWidth - 8)) + 'px'; }
  }
  function nlSet(k, v, held) {      // 막대를 옮기면 빛이 바로 따라온다 — 손을 떼면 처음 값 가까이에 살짝 붙는다
    v = clamp(v, 0, 1);
    var rng = k === 'nly' ? R3E.NLY : k === 'nla' ? R3E.NLA : R3E.NLS, x = rng[0] + (rng[1] - rng[0]) * v, x0 = k === 'nly' ? 0 : k === 'nla' ? 9 : 1;
    if (!held && Math.abs(x - x0) < (k === 'nly' ? 3 : k === 'nla' ? 1.5 : 0.05)) x = x0;
    if (k === 'nla') R3E.C.nlaHand = true;
    R3E.C[k] = Math.round(x * 100) / 100; nlPaint(); R3E.LT.sig = ''; if (kindNow() === 'blind') R3E.blindsGeo(); ltAll(); render(false);      // 블라인드면 콤비 띠 그림자 자리도 빛 높이를 따라감(365번)
  }
  function nlK() { return R3E.C.nl ? 1 - sm(R3E.NIGHT, 0.35, R3E.LT.out) : 0; }      // 바깥이 어두워질수록(흐린 날 눈금 아래부터) 드러난다
  function sunPlan() {      // 해의 자리 — 창 방향(둘이면 가운데) · 해가 드는 벽(창이 가장 넓은 벽)
    var d = R3E.A.dir && R3E.A.dir.length ? R3E.A.dir : ['남'], yaw = 0, el = 0, p = 0, n = 0, wa = [0, 0, 0, 0], wall = 0, i;
    d.forEach(function (x) { var q = sunWin(x); if (!q) return; p += q[2]; if (q[2] > 0) { yaw += q[0]; el += q[1]; n++; } });
    if (n) { yaw /= n; el /= n; } else el = 24;
    R3E.WINS.forEach(function (w) { wa[w.wall] += w.w * (w.top - w.sill); });
    for (i = 1; i < 4; i++) if (wa[i] > wa[wall] + 0.0001) wall = i;
    return { yaw: yaw * Math.PI / 180, el: el * Math.PI / 180, p: p / d.length, wall: wall };
  }
  function sunSync() {      // 해의 세기 · 방향 — 그리기 전마다(가볍다). 방향이 바뀌면 그림자 갱신 예약
    var q = sunPlan(), live = R3E.SUN.ok && R3E.ALIVE && !R3E.QUICK && R3E.LIVE >= 0 && R3E.STEPS.indexOf(R3E.S.step) >= 0 && R3E.WINS.length > 0;
    var k = live ? wxSunF(R3E.LT.wxv) * sm(R3E.NIGHT, 0.22, R3E.LT.out) * q.p * R3E.SUNK.k * R3E.GLS.k * R3E.RISE.k : 0, nw = R3E.WALLS[q.wall].n, rt = new R3E.THREE.Vector3(nw.z, 0, -nw.x);
    var nk = live ? nlK() * R3E.SUNK.k * R3E.GLS.k * R3E.RISE.k : 0, nite = nk > k;
    if (nite) { k = nk; q = { yaw: (R3E.C.nly != null ? -nlY() : R3E.NLD[0]) * Math.PI / 180, el: nlA() * Math.PI / 180, p: 1, wall: q.wall }; }
    R3E.SUN.on = k > 0.002;
    var tn = nite ? null : sunTone(), sc = nite ? R3E.NLC : tn[0], sg = nite ? R3E.NLG * nlS() : R3E.SUNG * tn[1];
    R3E.SUN.c[0] = sc[0] * sg * k; R3E.SUN.c[1] = sc[1] * sg * k; R3E.SUN.c[2] = sc[2] * sg * k;
    var h = Math.cos(q.el), sig = [q.wall, q.yaw.toFixed(4), q.el.toFixed(4), R3E.RISE.k.toFixed(3), R3E.GLS.k.toFixed(3), R3E.FL.w, R3E.FL.d, roomReady() ? 1 : 0, kindNow(), lvNow(), bkNow(), R3E.S.hideFur, R3E.furRoot.visible].join('|');
    if (sig !== R3E.SUN.sig) { R3E.SUN.sig = sig; R3E.SUN.dirty = true; R3E.PBR_OPT.markBounceDirty(); R3E.SUN.d.copy(nw).multiplyScalar(h * Math.cos(q.yaw)).addScaledVector(rt, h * Math.sin(q.yaw)).setY(-Math.sin(q.el)).normalize(); }
    lmSync();
  }
  function lmCf() { return R3E.LT.cf != null ? R3E.LT.cf : R3E.A.type === '거실' ? 1 : 0; }
  function lmOpen(b) { R3E.LMP.open = !!b; if (R3E.LMP.open) R3E.scnOpen(false); var p = $('ltcfs'), t = $('ltcf'); if (p) p.hidden = !R3E.LMP.open; if (t) t.setAttribute('aria-expanded', String(R3E.LMP.open)); }
  function lmPick(i) { R3E.LT.cf = clamp(i, 0, 4); R3E.LT.dirty = true; if (!ltIsOn()) { R3E.LT.on = true; R3E.LT.touched = true; } lmOpen(false); R3E.LT.sig = ''; ltPaint(); ltGo(); }      // 389번: 5종 구성 선택 시 꺼져 있던 메인등 켜기
  function lmPaint() {      // 빛 조절 줄의 조명 구성 단추 — 지금 구성의 그림
    var w = R3E.root.querySelector('.lt .lcfw'), t = $('ltcf'), cf = lmCf(); if (!w || !t) return;
    w.hidden = !R3E.LMP.ok; if (t.dataset.cf !== String(cf)) { t.dataset.cf = cf; t.innerHTML = lmSvg(cf); t.setAttribute('aria-label', '조명 구성 · ' + R3E.LMN[cf]); }
    t.classList.toggle('on', ltIsOn()); [].forEach.call(R3E.root.querySelectorAll('[data-ltcf]'), function (b) { b.classList.toggle('on', +b.dataset.ltcf === cf); });
  }
  function lmBuild(cf) {      // 389번(결정 #631): 천장 조명 5종(메인등)과 커튼박스 간접등을 분리 생성 — 방 크기 · 커튼박스 · 구성이 바뀔 때만
    var W = R3E.R.W, D = R3E.R.D, H = R3E.R.H, q = R3E.LMCF[cf] || R3E.LMCF[0], E = [], CE = [], g = R3E.LMP.root, i;
    while (g.children.length) { var o = g.children.pop(); o.traverse(function (x) { if (x.geometry) x.geometry.dispose(); }); }
    R3E.LMP.glows.length = 0; R3E.LMP.mainE = E; R3E.LMP.coveE = CE; R3E.LMP.wellG = null; R3E.LMP.mainPos = [];      // 빛 장부 9b-3: 방등(① ②) 자리 [x, y, z, 크기 m] — 그림자 드리우는 등 빛 판(light3d.js ceilSpot)
    if (!R3E.LMP.body) {
      R3E.LMP.body = R3E.PBR_OPT.arch('lampBody', '#F3F0EB'); R3E.LMP.trim = R3E.PBR_OPT.arch('lampTrim', '#DDD9D2'); R3E.LMP.fan = R3E.PBR_OPT.arch('lampFan', '#EAE6DF');      // 416·425번: 통합 재질 공장(mat3d.js)
      R3E.LMP.dark = R3E.PBR_OPT.arch('lampDark', '#2A2826'); R3E.LMP.darkE = new R3E.THREE.LineBasicMaterial({ color: 0x161513, transparent: true, opacity: 0.28 });
      R3E.LMP.glow.toneMapped = false; R3E.LMP.coveGlow.toneMapped = false;
      R3E.LMP.lens = R3E.PBR_OPT.arch('lampBody', '#F3F0EB');      // 486번(3층 마무리): 꺼진 등 판 = 빛 받는 흰 확산판 — 전엔 꺼져도 빛을 안 받는 판(MeshBasic · 화면 곡선 끔)에 옛 상수(LTDARK · LTNITE, 파랑이 큼)로 칠해 밤 불 끔에 천장보다 2.6배 밝은 푸른 회색 판이었음(근거 없는 스스로 빛남)
      var mkHaloRad = function () {
        var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.28, 'rgba(255,255,255,0.45)'); gr.addColorStop(0.65, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new R3E.THREE.CanvasTexture(c);
      };
      var mkHaloLin = function () {
        var c = document.createElement('canvas'); c.width = 64; c.height = 64; var x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 64);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.18)'); gr.addColorStop(0.82, 'rgba(255,255,255,0.62)'); gr.addColorStop(1, 'rgba(255,255,255,0.96)');
        x.fillStyle = gr; x.fillRect(0, 0, 64, 64); x.globalCompositeOperation = 'destination-in';
        var gx = x.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(0.10, 'rgba(0,0,0,1)'); gx.addColorStop(0.90, 'rgba(0,0,0,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gx; x.fillRect(0, 0, 64, 64); return new R3E.THREE.CanvasTexture(c);
      };
      var hRad = mkHaloRad(), hLin = mkHaloLin();
      R3E.LMP.mainHaloMat = new R3E.THREE.MeshBasicMaterial({ map: hRad, color: 0xfff0d8, transparent: true, opacity: 0, depthWrite: false, blending: R3E.THREE.AdditiveBlending, toneMapped: false });
      R3E.LMP.wellHaloMat = new R3E.THREE.MeshBasicMaterial({ map: hLin, color: 0xffe6be, transparent: true, opacity: 0, depthWrite: false, blending: R3E.THREE.AdditiveBlending, toneMapped: false, side: R3E.THREE.DoubleSide });
      R3E.LMP.coveHaloMat = new R3E.THREE.MeshBasicMaterial({ map: hLin, color: 0xffe2b4, transparent: true, opacity: 0, depthWrite: false, blending: R3E.THREE.AdditiveBlending, toneMapped: false, side: R3E.THREE.DoubleSide });
    }
    var mhG = new R3E.THREE.Group(); g.add(mhG); R3E.LMP.mainHaloG = mhG;
    var bds = [0, 1, 2, 3].map(function (i) { var b = R3E.bx(i); return b.k > 0.001 ? b.d : 0; });
    var x0 = -W / 2 + bds[3], x1 = W / 2 - bds[1], z0 = -D / 2 + bds[0], z1 = D / 2 - bds[2], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, cw = x1 - x0, cd = z1 - z0, mn = Math.min(cw, cd);
    var winAlongZ = !R3E.WINS.some(function (w) { return w.wall === 0 || w.wall === 2; }) && R3E.WINS.some(function (w) { return w.wall === 1 || w.wall === 3; });      // 창이 옆 벽(1·3)에만 있으면 2줄 방향을 x축으로 맞춤
    function emTo(arr, x, y, z, p, a, k) { if (arr.length < 24) arr.push([x, y, z, p * R3E.LMG, a.x, a.y, a.z, k]); }
    function emLTo(arr, a, b, p, ax, k) { if (arr.length < 23) arr.push([a.x, a.y, a.z, p * R3E.LMG, ax.x, ax.y, ax.z, k], [b.x, b.y, b.z, -LNK(k), ax.x, ax.y, ax.z, k]); }
    function em(x, y, z, p, a, k) { emTo(E, x, y, z, p, a, k); }
    function emL(a, b, p, ax, k) { emLTo(E, a, b, p, ax, k); }
    function put(m, x, y, z, par) { m.position.set(x, y, z); m.raycast = function () {}; m.userData.noSun = true; (par || g).add(m); return m; }
    function glow(geo, x, y, z, mat, par) { var m = put(new R3E.THREE.Mesh(geo, mat || R3E.LMP.glow), x, y, z, par); m.rotation.x = Math.PI / 2; return m; }      // 403번: 단일 패스 통합
    function solid(geo, mat, x, y, z, ang, lmat, par) {
      var m = put(new R3E.THREE.Mesh(geo, mat), x, y, z, par); m.castShadow = m.receiveShadow = true;      // 빛 장부 A(문서 #1109): 등기구 몸통(· 우물천장 테두리)도 햇빛 그림자를 드리우고 받음
      if (ang !== 0) { var e = lines(lmat || R3E.lineMat); e.geometry.dispose(); e.geometry = new R3E.THREE.EdgesGeometry(geo, ang || 22); m.add(e); e.raycast = function () {}; }
      return m;
    }
    function rrShape(w, h, r) {      // 둥근 모서리 사각형 평면(XY, 중심 0)
      var s = new R3E.THREE.Shape(), hw = w / 2, hh = h / 2, rr = Math.min(r, hw * 0.48, hh * 0.48);
      s.moveTo(-hw + rr, -hh); s.lineTo(hw - rr, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
      s.lineTo(hw, hh - rr); s.quadraticCurveTo(hw, hh, hw - rr, hh);
      s.lineTo(-hw + rr, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
      s.lineTo(-hw, -hh + rr); s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
      return s;
    }
    function downAt(x, y, z, p, k) {      // 슬림 3인치 매입등(외곽 화이트 트림 + 안쪽 깊이감 + 발광부 + 412번 천장 빛 번짐)
      em(x, y - 0.02, z, p, DN, k || 2.5);
      solid(new R3E.THREE.CylinderGeometry(0.052, 0.052, 0.005, 20), R3E.LMP.body, x, y - 0.0025, z, 35);
      put(new R3E.THREE.Mesh(new R3E.THREE.CylinderGeometry(0.039, 0.037, 0.006, 20), R3E.LMP.trim), x, y - 0.004, z);
      glow(new R3E.THREE.CircleGeometry(0.035, 20), x, y - 0.0085, z);
      var dh = glow(new R3E.THREE.PlaneGeometry(0.46, 0.46), x, y - 0.0025, z, R3E.LMP.mainHaloMat, mhG); dh.renderOrder = 1; dh.layers.enable(6);      // #275: 층 6 = 그늘 뒤에 그리는 빛 판
    }
    function sideRows(nEach, off, y, p, k, inset) {      // 양쪽 벽 2줄 매입등(창과 수직인 두 벽을 따라 나란히 · 소형 방 자동 축소)
      var pts = [], j, t, span = winAlongZ ? cw : cd, cross = winAlongZ ? cd : cw;
      var effOff = Math.min(off, Math.max(0.14, cross * 0.22)), effIn = Math.min(inset, Math.max(0.16, span * 0.25)), len = span - 2 * effIn;
      if (cross - 2 * effOff < 0.22 || (nEach > 1 && len < 0.2)) return;
      if (!winAlongZ) {
        var ax0 = x0 + effOff, ax1 = x1 - effOff;
        for (j = 0; j < nEach; j++) { t = nEach === 1 ? 0.5 : j / (nEach - 1); var pz = nEach === 1 ? cz : z0 + effIn + len * t; pts.push([ax0, pz], [ax1, pz]); }
      } else {
        var bz0 = z0 + effOff, bz1 = z1 - effOff;
        for (j = 0; j < nEach; j++) { t = nEach === 1 ? 0.5 : j / (nEach - 1); var px = nEach === 1 ? cx : x0 + effIn + len * t; pts.push([px, bz0], [px, bz1]); }
      }
      pts.forEach(function (pt) { downAt(pt[0], y, pt[1], p, k); });
    }
    var DN = new R3E.THREE.Vector3(0, -1, 0), UP0 = new R3E.THREE.Vector3(0, 1, 0);
    var pScale = (H * H + 0.3) / 6.06 * clamp(W * D / 16, 0.8, 1.4);

    if (cf === 0) {      // ① 둥근 모서리 사각 슬림 LED 방등 — 393번: 대형 공간(4.8 m↑ 2등 · 7.5 m↑ 3등) 자동 확장
      var alongX0 = cw >= cd, long0 = alongX0 ? cw : cd, short0 = alongX0 ? cd : cw;
      var nMain = long0 >= 7.5 ? 3 : long0 >= 4.8 ? 2 : 1;
      var cell0 = long0 / nMain;
      var mw0 = Math.min(clamp(cell0 * 0.22, 0.46, 0.72), Math.max(0.32, cell0 * 0.46));
      var md0 = Math.min(clamp(short0 * 0.17, 0.44, 0.62), Math.max(0.30, short0 * 0.46));
      var mw = alongX0 ? mw0 : md0, md = alongX0 ? md0 : mw0, mr = Math.min(mw, md) * 0.14, mh = 0.024;      // 416번: 두꺼운 테두리 제거 · 통 플라스틱 커버 LED 방등
      var pm0 = q.main * pScale * (1 + 0.14 * (nMain - 1)) / nMain;
      for (i = 0; i < nMain; i++) {
        var frac0 = nMain === 1 ? 0 : ((i + 0.5) / nMain - 0.5) * long0 * 0.86;
        var mx0 = cx + (alongX0 ? frac0 : 0), mz0 = cz + (alongX0 ? 0 : frac0);
        var colG = new R3E.THREE.ExtrudeGeometry(rrShape(mw - 0.024, md - 0.024, Math.max(0.016, mr - 0.012)), { depth: 0.004, bevelEnabled: false, curveSegments: 10 });
        var colM = put(new R3E.THREE.Mesh(colG, R3E.LMP.trim), mx0, H - 0.001, mz0); colM.rotation.x = Math.PI / 2;
        var covG = new R3E.THREE.ExtrudeGeometry(rrShape(mw, md, mr), { depth: mh, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 12 });
        var covM = solid(covG, R3E.LMP.glow, mx0, H - 0.006, mz0, 38); covM.rotation.x = Math.PI / 2;
        var mh0 = glow(new R3E.THREE.PlaneGeometry(mw * 1.75, md * 1.75), mx0, H - 0.003, mz0, R3E.LMP.mainHaloMat, mhG); mh0.renderOrder = 1; mh0.layers.enable(6);      // 412번
        em(mx0, H - 0.06, mz0, pm0, DN, 1); em(mx0, H - 0.09, mz0, pm0 * 0.11, UP0, 1); R3E.LMP.mainPos.push([mx0, H - 0.03, mz0, Math.sqrt(mw * md)]);      // 빛 장부 9b-3
      }
    } else if (cf === 1) {      // ② 엣지등(초슬림 직사각 LED, 대형 공간 2등) + 벽면 포인트 매입등(공간 길이 비례 2~12구)
      var cross1 = winAlongZ ? cd : cw, span1 = winAlongZ ? cw : cd;
      var off1 = Math.min(clamp(mn * 0.13, 0.36, 0.52), Math.max(0.16, cross1 * 0.20));
      var nEdge = span1 >= 5.6 ? 2 : 1, edgeStep = nEdge === 2 ? Math.min(span1 * 0.24, 1.55) : 0;
      var ew = Math.min(clamp(cross1 * 0.28, 0.68, 1.24), Math.max(0.32, cross1 - 2 * off1 - 0.24));
      var ed = Math.min(clamp(span1 / nEdge * 0.11, 0.28, 0.42), Math.max(0.22, span1 / nEdge * 0.26));
      var er = 0.020, eh = 0.018, ebz = 0.005, bxw = winAlongZ ? ed : ew, bzd = winAlongZ ? ew : ed;      // 416번: 엣지등 테두리 초슬림화
      var pm1 = q.main * pScale * (nEdge === 2 ? 1.15 / 2 : 1), hl = Math.max(0.14, ew * 0.42);
      for (i = 0; i < nEdge; i++) {
        var eo = nEdge === 2 ? (i === 0 ? -edgeStep : edgeStep) : 0;
        var ex1 = cx + (winAlongZ ? eo : 0), ez1 = cz + (winAlongZ ? 0 : eo);
        var ebG = new R3E.THREE.ExtrudeGeometry(rrShape(bxw, bzd, er), { depth: eh, bevelEnabled: false, curveSegments: 8 });
        var ebM = solid(ebG, R3E.LMP.body, ex1, H - 0.001, ez1, 28); ebM.rotation.x = Math.PI / 2;
        glow(new R3E.THREE.ShapeGeometry(rrShape(bxw - ebz * 2, bzd - ebz * 2, Math.max(0.01, er - ebz)), 8), ex1, H - eh - 0.003, ez1);
        var mh1 = glow(new R3E.THREE.PlaneGeometry(bxw * 1.65, bzd * 1.85), ex1, H - 0.0025, ez1, R3E.LMP.mainHaloMat, mhG); mh1.renderOrder = 1; mh1.layers.enable(6);      // 412번
        if (!winAlongZ) emL(new R3E.THREE.Vector3(ex1 - hl, H - 0.04, ez1), new R3E.THREE.Vector3(ex1 + hl, H - 0.04, ez1), pm1 / (2 * hl), DN, 1.1);
        else emL(new R3E.THREE.Vector3(ex1, H - 0.04, ez1 - hl), new R3E.THREE.Vector3(ex1, H - 0.04, ez1 + hl), pm1 / (2 * hl), DN, 1.1);
        em(ex1, H - 0.08, ez1, pm1 * 0.08, UP0, 1); R3E.LMP.mainPos.push([ex1, H - 0.03, ez1, Math.sqrt(bxw * bzd)]);      // 빛 장부 9b-3
      }
      var nPt = clamp(Math.round(span1 / 1.4), 1, 6);      // 393번: 약 1.4 m 간격(2.8 m 2쌍=4구 · 4.5 m 3쌍=6구 · 6 m+ 4~5쌍=8~10구 · 8 m+ 6쌍=12구)
      sideRows(nPt, off1, H, q.down * (nPt === 1 ? 1.25 : clamp(2.6 / nPt, 0.62, 1.05)), 2.8, clamp(span1 * 0.16, 0.45, 0.85));
    } else if (cf === 2) {      // ③ 무메인등 평천장 + 양쪽 벽 2줄 월워싱 매입등(393번: 공간 길이 비례 4~14구)
      var span2 = winAlongZ ? cw : cd, nRow = clamp(Math.round(span2 / 1.12), 2, 7);      // 약 1.1 m 간격(3 m 3×2=6구 · 4.5 m 4×2=8구 · 6 m 5×2=10구 · 7.5 m+ 7×2=14구)
      sideRows(nRow, clamp(mn * 0.14, 0.38, 0.56), H, q.down * clamp(4 / nRow * 0.78 + 0.24, 0.64, 1.3), 2.3, clamp(span2 * 0.12, 0.42, 0.66));
    } else if (cf === 3) {      // ④ 393번: 우물천장 4면 간접등 + 우물 바깥 공간 비례 매입등(실링팬 제거 · 간접등 강화)
      var bw = clamp(mn * 0.16, 0.46, 0.80), c = R3E.LMDROP, ix0 = x0 + bw, ix1 = x1 - bw, iz0 = z0 + bw, iz1 = z1 - bw;
      if (ix1 - ix0 > 0.90 && iz1 - iz0 > 0.90) {
        solid(new R3E.THREE.BoxGeometry(cw, c, bw), R3E.ceilP.mat, cx, H - c / 2, z0 + bw / 2); solid(new R3E.THREE.BoxGeometry(cw, c, bw), R3E.ceilP.mat, cx, H - c / 2, z1 - bw / 2);
        solid(new R3E.THREE.BoxGeometry(bw, c, iz1 - iz0), R3E.ceilP.mat, x0 + bw / 2, H - c / 2, cz); solid(new R3E.THREE.BoxGeometry(bw, c, iz1 - iz0), R3E.ceilP.mat, x1 - bw / 2, H - c / 2, cz);
        var span3 = winAlongZ ? cw : cd, nWell = clamp(Math.round(span3 / 1.25), 2, 6);      // 393번: 공간 길이 비례 매입등(3.5 m 3쌍=6구 · 5 m 4쌍=8구 · 6.2 m 5쌍=10구 · 7.5 m+ 6쌍=12구)
        sideRows(nWell, bw / 2, H - c, q.down * clamp(3.2 / nWell * 0.78 + 0.24, 0.68, 1.25), 2.5, Math.max(bw * 0.82, clamp(span3 * 0.13, 0.48, 0.72)));
        var wg = new R3E.THREE.Group(); g.add(wg); R3E.LMP.wellG = wg;
        [[ix0, iz0, ix1, iz0, 0, 1], [ix0, iz1, ix1, iz1, 0, -1], [ix0, iz0, ix0, iz1, 1, 0], [ix1, iz0, ix1, iz1, -1, 0]].forEach(function (t) {      // 우물 안쪽 4면 간접등 줄 광원 + 선명한 간접 발광 띠
          var len = Math.hypot(t[2] - t[0], t[3] - t[1]), ax = new R3E.THREE.Vector3(t[4] * 0.75, 1, t[5] * 0.75).normalize();
          emL(new R3E.THREE.Vector3(t[0] + t[4] * 0.04, H - c + 0.02, t[1] + t[5] * 0.04), new R3E.THREE.Vector3(t[2] + t[4] * 0.04, H - c + 0.02, t[3] + t[5] * 0.04), q.cove * 1.28, ax, 1);
          var sg = new R3E.THREE.Mesh(new R3E.THREE.PlaneGeometry(Math.max(0.1, len - 0.03), 0.028), R3E.LMP.glow);
          sg.position.set((t[0] + t[2]) / 2 + t[4] * 0.004, H - c + 0.024, (t[1] + t[3]) / 2 + t[5] * 0.004);
          sg.rotation.y = t[4] ? (t[4] > 0 ? Math.PI / 2 : -Math.PI / 2) : (t[5] > 0 ? 0 : Math.PI);
          sg.raycast = function () {}; sg.userData.noSun = true; wg.add(sg);
          var wh = new R3E.THREE.Mesh(new R3E.THREE.PlaneGeometry(Math.max(0.1, len - 0.02), 0.36), R3E.LMP.wellHaloMat);      // 412번: 우물천장 안쪽 천장 빛 번짐
          wh.position.set((t[0] + t[2]) / 2 + t[4] * 0.18, H - 0.004, (t[1] + t[3]) / 2 + t[5] * 0.18);
          wh.rotation.order = 'YXZ'; wh.rotation.x = Math.PI / 2;
          wh.rotation.y = t[4] ? (t[4] > 0 ? Math.PI / 2 : -Math.PI / 2) : (t[5] > 0 ? 0 : Math.PI);
          wh.raycast = function () {}; wh.userData.noSun = true; wh.renderOrder = 1; wg.add(wh);
        });
        var wellArea = (ix1 - ix0) * (iz1 - iz0);
        em(cx, H - 0.02, cz, q.bounce * 1.18 * clamp(wellArea / 6, 0.72, 1.95), DN, 0.8);      // 실링팬 없이 넓게 되비추는 우물천장 간접 반사광
      } else sideRows(2, Math.min(0.50, mn / 4), H, q.down * 1.3, 2.4, clamp(mn * 0.22, 0.30, 0.65));      // 방이 아주 작아 우물이 안 나오면 절제된 매입등 4구
    } else if (cf === 4) {      // ⑤ 2줄 매립 블랙 마그네틱 레일등 — 393번: 대형 공간 길이에 맞춰 라인바(2~3) · 스팟(2~4) 확장
      var span4 = winAlongZ ? cw : cd, cross4 = winAlongZ ? cd : cw;
      var rx = Math.min(clamp(cross4 * 0.25, 0.54, 1.18), Math.max(0.18, cross4 / 2 - 0.14));
      var rl = Math.min(Math.max(0.45, span4 - 0.24), Math.max(0.45, span4 - clamp(span4 * 0.18, 0.80, 1.15)));
      var nBar = rl >= 4.2 ? 3 : 2;
      var barLen = nBar === 3 ? Math.min(clamp(rl * 0.16, 0.38, 0.68), rl * 0.18) : Math.min(clamp(rl * 0.22, 0.40, 0.72), rl * 0.24);
      var sRatios = nBar === 3 ? [-0.45, -0.15, 0.15, 0.45] : (rl >= 2.6 ? [-0.43, 0, 0.43] : [-0.42, 0.42]);
      var nSpot = sRatios.length;
      [-1, 1].forEach(function (side) {
        var trPos = (winAlongZ ? cz : cx) + side * rx, trCtr = winAlongZ ? cx : cz;
        // 매립형 블랙 레일 트랙
        var trGeo = winAlongZ ? new R3E.THREE.BoxGeometry(rl, 0.014, 0.044) : new R3E.THREE.BoxGeometry(0.044, 0.014, rl);
        solid(trGeo, R3E.LMP.dark, winAlongZ ? trCtr : trPos, H - 0.007, winAlongZ ? trPos : trCtr, 35, R3E.LMP.darkE);
        // 라인 확산 바 모듈 2~3개(레일 안쪽 flush 발광 바 + 줄 광원)
        for (i = 0; i < nBar; i++) {
          var bo = nBar === 3 ? (i - 1) * rl * 0.30 : (i === 0 ? -rl * 0.22 : rl * 0.22), bc = trCtr + bo;
          var bg = winAlongZ ? new R3E.THREE.PlaneGeometry(barLen, 0.022) : new R3E.THREE.PlaneGeometry(0.022, barLen);
          glow(bg, winAlongZ ? bc : trPos, H - 0.0155, winAlongZ ? trPos : bc);
          if (!winAlongZ) emL(new R3E.THREE.Vector3(trPos, H - 0.028, bc - barLen / 2), new R3E.THREE.Vector3(trPos, H - 0.028, bc + barLen / 2), q.line * (2 / nBar * 0.7 + 0.3), DN, 1.35);
          else emL(new R3E.THREE.Vector3(bc - barLen / 2, H - 0.028, trPos), new R3E.THREE.Vector3(bc + barLen / 2, H - 0.028, trPos), q.line * (2 / nBar * 0.7 + 0.3), DN, 1.35);
        }
        // 실린더 스팟 모듈 2~4개(라인 바와 절대 겹치지 않는 사이·바깥 간격에 배치)
        for (i = 0; i < nSpot; i++) {
          var so = sRatios[i] * rl;
          var sc = trCtr + so, sx = winAlongZ ? sc : trPos, sz = winAlongZ ? trPos : sc;
          var piv = new R3E.THREE.Group(); piv.position.set(sx, H - 0.014, sz); g.add(piv);
          var tilt = side * 0.28;
          if (!winAlongZ) piv.rotation.z = tilt; else piv.rotation.x = -tilt;
          solid(new R3E.THREE.CylinderGeometry(0.008, 0.008, 0.024, 10), R3E.LMP.dark, 0, -0.012, 0, 40, R3E.LMP.darkE, piv);
          solid(new R3E.THREE.CylinderGeometry(0.021, 0.022, 0.076, 14), R3E.LMP.dark, 0, -0.056, 0, 40, R3E.LMP.darkE, piv);
          glow(new R3E.THREE.CircleGeometry(0.016, 12), 0, -0.0955, 0, R3E.LMP.glow, piv);
          var ax = (!winAlongZ ? new R3E.THREE.Vector3(side * 0.42, -1, 0) : new R3E.THREE.Vector3(0, -1, side * 0.42)).normalize();
          em(sx, H - 0.09, sz, q.spot * clamp(2.8 / nSpot, 0.68, 1.25), ax, 2.6);
        }
      });
    }

    // 389번: 커튼박스 간접등 — 어느 천장 조명 구성과도 독립적으로 켜고 끌 수 있게 별도 그룹(LMP.coveG) · 별도 광원(LMP.coveE)으로 생성
    var cg = new R3E.THREE.Group(); g.add(cg); R3E.LMP.coveG = cg;
    [0, 1, 2, 3].forEach(function (wi) {
      if (!R3E.WINS.some(function (w) { return w.wall === wi; })) return;
      var b = R3E.bx(wi), on = bds[wi] > 0, sg = on ? boxSeg(wi) : { a: -wlen(wi) / 2 + 0.05, b: wlen(wi) / 2 - 0.05 }, len = sg.b - sg.a;
      if (len < 0.12) return;
      var y = on ? H + b.h * b.k - 0.03 : H - 0.03, z = on ? bds[wi] - 0.03 : 0.1;
      R3E.WG[wi].updateMatrixWorld(); var nw = R3E.WALLS[wi].n, ax = new R3E.THREE.Vector3(-nw.x * 0.45, -1, -nw.z * 0.45).normalize();
      emLTo(CE, R3E.L2W(wi, sg.a + 0.03, y, z).clone(), R3E.L2W(wi, sg.b - 0.03, y, z).clone(), R3E.LMCOVE_P, ax, 1.45);
      var c0 = R3E.L2W(wi, (sg.a + sg.b) / 2, y + 0.024, z).clone(), st = glow(new R3E.THREE.PlaneGeometry(len, 0.022), c0.x, c0.y, c0.z, R3E.LMP.coveGlow, cg);
      st.rotation.set(Math.PI / 2, 0, wi % 2 ? Math.PI / 2 : 0);
      // 412번: 커튼박스 간접등 천장 앞쪽 + 박스 안쪽 따뜻한 빛 번짐(원단 정면 색 정확도 비간섭)
      var cwD = 0.38, cPos = R3E.L2W(wi, (sg.a + sg.b) / 2, H - 0.003, (on ? bds[wi] : 0.04) + cwD * 0.5).clone();
      var cWash = new R3E.THREE.Mesh(new R3E.THREE.PlaneGeometry(len, cwD), R3E.LMP.coveHaloMat);
      cWash.position.copy(cPos); cWash.rotation.order = 'YXZ'; cWash.rotation.x = Math.PI / 2; cWash.rotation.y = [0, -Math.PI / 2, Math.PI, Math.PI / 2][wi];
      cWash.raycast = function () {}; cWash.userData.noSun = true; cWash.renderOrder = 1; cWash.layers.enable(6); cg.add(cWash);
      if (on && b.h * b.k > 0.04) {
        var bh0 = b.h * b.k, inPos = R3E.L2W(wi, (sg.a + sg.b) / 2, H + bh0 * 0.5, 0.004).clone();
        var inWash = new R3E.THREE.Mesh(new R3E.THREE.PlaneGeometry(len, bh0), R3E.LMP.coveHaloMat);
        inWash.position.copy(inPos); inWash.rotation.y = [0, -Math.PI / 2, Math.PI, Math.PI / 2][wi]; inWash.rotation.z = Math.PI;
        inWash.raycast = function () {}; inWash.userData.noSun = true; inWash.renderOrder = 1; inWash.layers.enable(6); cg.add(inWash);
      }
    });
    R3E.LMP.n = E.length + CE.length;
    if (typeof R3E.moldUpdate === 'function') R3E.moldUpdate();      // 408번: 우물천장(cf=3) ↔ 평천장 전환 시 몰딩 높이 맞춤
  }
  function lmSync() {      // 389·425번: 천장등·커튼박스 간접등 3D 기구·발광체·번짐 동기화(옛 2패스 LMPU·sunPass 제거)
    if (!R3E.LMP.ok) return;
    var live = R3E.ALIVE && (!R3E.QUICK || R3E.QLT) && R3E.LIVE >= 0 && R3E.STEPS.indexOf(R3E.S.step) >= 0 && R3E.RISE.k > 0.999, cf = lmCf(), i;
    var sig = [cf, R3E.R.W, R3E.R.D, R3E.R.H].concat([0, 1, 2, 3].map(function (i) { var b = R3E.bx(i); return [b.k > 0.001 ? b.d : 0, (b.h * b.k).toFixed(3), b.len, b.at, R3E.WINS.some(function (w) { return w.wall === i; })].join(','); })).join('|');
    if (sig !== R3E.LMP.sig) { R3E.LMP.sig = sig; lmBuild(cf); R3E.LMP.glows.length = 0; R3E.LMP.root.traverse(function (o) { if (o.isMesh && (o.material === R3E.LMP.glow || o.material === R3E.LMP.coveGlow)) R3E.LMP.glows.push([o, o.material]); }); }      // 486번: 등 판(방등 · 간접등)을 모아 켜짐에 따라 재질을 바꿈
    var din = ltIn(), br = R3E.LT.brv, wMain = live ? R3E.LT.onv * br * (1 - 0.75 * din) : 0, wCove = live ? R3E.LT.covev * br * (1 - 0.70 * din) : 0, Lc = ltLampCol(), M = R3E.LAMPV;
    R3E.LMP.on = (wMain > 0.002 && R3E.LMP.mainE.length > 0) || (wCove > 0.002 && R3E.LMP.coveE.length > 0);
    var t = clamp(R3E.LT.onv * Math.min(1, 0.35 + 0.65 * br), 0, 1), tc = clamp(R3E.LT.covev * Math.min(1, 0.35 + 0.65 * br), 0, 1); R3E.LMP.coveK = R3E.LMP.coveE.length ? tc : 0;      // #275: 간접등이 밝히는 천장 띠는 구석 그늘을 걷음
    R3E.LMP.glow.color.setRGB(Math.min(1, Lc[0] * 1.04) * t, Math.min(1, Lc[1] * 1.04) * t, Math.min(1, Lc[2] * 1.04) * t);      // 486번: 켠 등 판 = 등 색(다 켜면 전과 같음)
    R3E.LMP.coveGlow.color.setRGB(Math.min(1, Lc[0] * 1.06) * tc, Math.min(1, Lc[1] * 1.06) * tc, Math.min(1, Lc[2] * 1.06) * tc);
    for (i = 0; i < R3E.LMP.glows.length; i++) { var gm = R3E.LMP.glows[i], gk = gm[1] === R3E.LMP.glow ? t : tc; gm[0].material = gk >= 0.5 && R3E.LMP.lens ? gm[1] : (R3E.LMP.lens || gm[1]); }      // 486번: 반 넘게 켜졌을 때만 스스로 빛나는 판, 그 밖엔 빛 받는 흰 판(방에 든 빛만큼 보임)
    if (R3E.LMP.body) { R3E.LMP.body.color.setRGB(0.953, 0.941, 0.922); if (R3E.LMP.trim) R3E.LMP.trim.color.setRGB(0.867, 0.851, 0.824); }      // 486번: 몸체 · 테는 빛 받는 재질이라 제 색 그대로 — 전엔 옛 방 밝기 상수(LAMPV)를 또 곱해 꺼진 등이 푸르게 물듦
    if (R3E.LMP.wellG) R3E.LMP.wellG.visible = t > 0.005;
    if (R3E.LMP.coveG) R3E.LMP.coveG.visible = tc > 0.005;
    if (R3E.LMP.mainHaloG) R3E.LMP.mainHaloG.visible = t > 0.005;
    if (R3E.LMP.mainHaloMat) { R3E.LMP.mainHaloMat.color.setRGB(Lc[0], Lc[1], Lc[2]); R3E.LMP.mainHaloMat.opacity = t * (R3E.S.night ? 0.30 : 0.07); }
    if (R3E.LMP.wellHaloMat) { R3E.LMP.wellHaloMat.color.setRGB(Lc[0], Lc[1], Lc[2]); R3E.LMP.wellHaloMat.opacity = t * (R3E.S.night ? 0.36 : 0.10); }
    if (R3E.LMP.coveHaloMat) { R3E.LMP.coveHaloMat.color.setRGB(Math.min(1, Lc[0] * 1.04), Lc[1] * 0.96, Lc[2] * 0.86); R3E.LMP.coveHaloMat.opacity = tc * (R3E.S.night ? 0.44 : 0.13); }
    R3E.LMP.root.visible = live && R3E.cam.position.y < R3E.R.H - 0.05;
  }
  function lampNow() { return R3E.C.lamp || 'cool'; }
  function lampGo(anim) {
    if ((!R3E.QUICK || R3E.QLT) && anim !== 'old') { var lm = R3E.LIVE >= 0 && R3E.STEPS.indexOf(R3E.S.step) >= 0 ? ltMul() : [1, 1, 1]; R3E.LAMPV = lm.slice(); return; }
    var k = R3E.S.night && R3E.LIVE >= 0 && R3E.STEPS.indexOf(R3E.S.step) >= 0 ? lampNow() : '', to = [1, 1, 1], a = R3E.LAMPV.slice(), id, i;
    if (k === R3E.lampKey) return; R3E.lampKey = k;
    for (i = 0; i < R3E.LAMPS.length; i++) if (R3E.LAMPS[i][0] === k) to = R3E.LAMPS[i][2];
    id = ++R3E.LAMPID;
    if (anim === false || R3E.CALM) { R3E.LAMPV = to.slice(); invalidate(); return; }
    tween(700, function (t) { if (id !== R3E.LAMPID) return; R3E.LAMPV = a.map(function (v, j) { return v + (to[j] - v) * t; }); });
  }
  // 창으로 드는 빛 — 창 방향에 따라 세기와 기울기가 달라진다 (남 세게 · 동서 비스듬히 · 북 약하게)
  function sun() {
    var d = R3E.A.dir || [], pw = { '남': 1, '동': 0.8, '서': 0.8, '북': 0.4 };
    if (!d.length) return { p: 1, sk: 0 };
    return { p: d.reduce(function (s, x) { return s + pw[x]; }, 0) / d.length, sk: (d.indexOf('동') >= 0 ? 1 : 0) - (d.indexOf('서') >= 0 ? 1 : 0) };
  }
  function glowDim() {      // ltMul: 낮에 속지가 유리를 가린 만큼 방에 든 빛을 조금 덜(등이 꺼져 있으면 방이 천보다 어둡다 · 켜면 등빛이 채운다)
    if (typeof R3E.GLW === 'undefined' || !R3E.GLW || !R3E.GLW.on || !roomReady()) return 1;
    var k = kindNow(); if (k !== 'double' && k !== 'sheer') return 1;
    return 1 - (R3E.GLW.dim[lvNow()] || 0) * R3E.shCov().p * sm(R3E.NIGHT, 0.5, R3E.LT.out);      // 결정 #583: 걷은 정도(C.sopen)가 아니라 유리를 가린 몫
  }
  function hemCorner(pos, ds, K, P, cl) {      // 양 끝 밑 모서리 무게(일반 시접의 납추 · 리드밴드도 모서리를 잡음) — 커튼 끝 세로선이 다림추처럼 곧게 내려가고, 안쪽으로 주름 하나 안에서 풀린다
    if (!R3E.HEMX.on) return;
    var A = R3E.HCW[cl] || 0.6, last = ds.length - 1, pr = 0, ri, e, dq, q, w, p, p0;
    while (pr < last && ds[pr] < 0.1) pr++;      // 기준: 심지 바로 아래 줄(윗단에 매달린 끝 자리)
    for (ri = pr + 1; ri <= last; ri++) {
      var wd = A * sm01((ds[ri] - ds[pr]) / 0.5); if (wd <= 0) continue;
      for (e = 0; e < 2; e++) for (dq = 0; dq <= P; dq++) {
        q = e ? K - dq : dq; w = wd * Math.pow(1 - dq / P, 2); if (w <= 0) continue;
        p = (ri * (K + 1) + q) * 3; p0 = (pr * (K + 1) + q) * 3;
        pos[p] += (pos[p0] - pos[p]) * w; pos[p + 2] += (pos[p0 + 2] - pos[p + 2]) * w;
      }
    }
  }
  // 살에 번지는 빛(19판, 11-25 사장님: 화이트 우드가 예쁜 까닭) — 조명 계산 없이 살 한 장의 폭을 따라 밝기만 달리 칠한다. 낮에만, 창 방향 세기만큼, 기울기에 따라(반쯤일 때 가장 넓게)
  function glowNow() { return R3E.QUICK ? (R3E.S.night ? 0 : sun().p * R3E.SUNK.k) : 1; }      // 263번
  function hemGo() {      // 시접 ↔ 리드밴드 — 박은 선이 아랫단으로 내려가며 사라지고, 아랫단에서 올라온다. 겉지 · 속지가 저마다(19판)
    var a = R3E.HEMV, to = R3E.C.lead ? 0 : 1, a2 = R3E.DHEMV, to2 = R3E.C.dlead ? 0 : 1, id = ++R3E.HEMID;
    if (R3E.CALM || (Math.abs(a - to) < 0.001 && Math.abs(a2 - to2) < 0.001)) { R3E.HEMV = to; R3E.DHEMV = to2; R3E.layout(); return; }
    tween(450, function (k) { if (id !== R3E.HEMID) return; R3E.HEMV = a + (to - a) * k; R3E.DHEMV = a2 + (to2 - a2) * k; R3E.layout(); });
  }
  function hemVal() {      // 밑단 줄에 적는 것 — 커튼은 바닥에서 뜬 거리 / 블라인드는 창턱이 있으면 창턱에서(창턱을 지나 내려오면 '창턱 아래'), 바닥까지 오는 창이면 바닥에서
    var hp = hemPt(); if (!hp) return null;
    if (hp.bl) { var q = R3E.BB(), w = R3E.WINS[q.j]; if (w.sill > 0.005) return q.bot >= w.sill - 0.0005 ? { k: '창턱에서', v: cm(q.bot - w.sill) } : { k: '창턱 아래', v: cm(w.sill - q.bot) }; }
    return { k: '바닥에서', v: cm(hp.gap) };
  }
  function hemRow(lead) { return R3E.srow('밑단', R3E.tapChip('hem', 'fold', '', '기본', '', !lead) + R3E.tapChip('hem', 'lead', '', '리드밴드', '', !!lead)); }
  function hemOK() { return R3E.S.step === 'cur' && roomReady() && !!kindNow(); }      // 밑단 보기는 고르기에서 커튼(블라인드)이 걸려 있을 때만
  function hemPt() {      // 밑단을 볼 자리(벽 기준) · gap: 아래(바닥 · 창턱)에서 뜬 거리
    var kd = kindNow(); if (!kd) return null;
    if (kd === 'blind') { var b = R3E.BB(), w = R3E.WINS[b.j], base = w.sill > 0.005 && b.bot >= w.sill - 0.0005 ? w.sill : 0; var sf = R3E.SLAT[bkNow()] ? R3E.slatP(bkNow()) * 0.55 : 0; return { wall: b.wall, x: b.cx - b.w * 0.2, y: b.bot, z: b.zo, f: b.zo + sf, gap: b.bot - base, base: base, bl: true }; }
    var c = R3E.CB(), vw = Math.min(c.cw, wlen(c.wall) - 0.006), l = c.cx - vw / 2, rt = c.openDir === 'right';
    if (kd === 'sheer' || R3E.S.part === 'sheer') { var sx = Math.min(0.6, vw * 0.3, c.sdw * 0.6); return { wall: c.wall, x: rt ? (c.cx + vw / 2 - sx) : (l + sx), y: c.botY, z: c.zs, f: c.zs + 0.016, gap: c.botY, base: 0 }; }
    var dx = Math.min(c.dw, vw) * 0.6;
    return { wall: c.wall, x: rt ? (c.cx + vw / 2 - dx) : (l + dx), y: c.botY, z: c.zd, f: c.zd + c.A, gap: c.botY, base: 0 };      // 396번: 오른쪽 한 장이면 오른쪽 자락 밑단으로
  }
  function sunIn() {      // 263번: 창으로 빛이 든다 — 1.1초 (짓기 밖에서는 SUNK가 늘 1이라 아무것도 안 함)
    if (R3E.SUNK.k > 0.999) return;
    var a = R3E.SUNK.k; tween(1100, function (t) { R3E.SUNK.k = a + (1 - a) * t; ltAll(); }, function () { R3E.SUNK.k = 1; R3E.sharesDirty = true; render(); });
  }
  function ltDrop(e) {
    if (R3E.DN_DRAG && e.pointerId === R3E.DN_DRAG.pid) {
      var dg = R3E.DN_DRAG; R3E.DN_DRAG = null; R3E.dnClear();
      if (dg.moved && e.type !== 'pointercancel') {
        var dx = e.clientX - dg.x0, wantN = R3E.dnTarget(dx, dg.key);
        R3E.DN_SKIP = performance.now() + 350;
        if (R3E.TMP) R3E.tmOpen(false); if (R3E.LMP.open) lmOpen(false); if (R3E.NLP) nlOpen(false); if (R3E.SCNP) R3E.scnOpen(false);
        tmGoTo(moNow(), wantN ? R3E.LTN_HR : ltDayHr(), false);
      }
      return;
    }
    if (!R3E.LTH || e.pointerId !== R3E.LTH.pid) return; R3E.PBR_OPT.setDragging(false); var el = R3E.LTH.el; R3E.LTH = null; el.classList.remove('hold'); if (el.dataset.ltx === 'sl') R3E.slSet(R3E.slNow(), false); else if (el.dataset.ltx === 'nla' || el.dataset.ltx === 'nlg' || el.dataset.ltx === 'nly') nlSet(el.dataset.ltx, nlV(el.dataset.ltx), false); else if (el.dataset.ltx === 'k' && R3E.LT.km === 'b' && Math.abs(R3E.LT.br - 1) < 0.035) { R3E.LT.br = 1; ltPaint(); ltGo(); } else { ltAll(); invalidate(); }
  }

  return { ltBrP: ltBrP, ltBrV: ltBrV, ltBrCol: ltBrCol, ltRate: ltRate, ltDark: ltDark, wxOutF: wxOutF, wxInF: wxInF, wxSunF: wxSunF, skyDayK: skyDayK, ltOutAt: ltOutAt, ltSun: ltSun, ltBack: ltBack, ltSunCol: ltSunCol, ltIn: ltIn, ltLampCol: ltLampCol, ltMul: ltMul, ltOnW: ltOnW, ltIsOn: ltIsOn, ltGlass: ltGlass, ltAlpha: ltAlpha, ltDefHr: ltDefHr, ltDayHr: ltDayHr, ltReset: ltReset, ltFollow: ltFollow, ltSync: ltSync, ltWxNext: ltWxNext, ltGo: ltGo, ltSnap: ltSnap, ltKick: ltKick, ltEase: ltEase, ltTick: ltTick, ltDT: ltDT, ltWins: ltWins, ltPassT: ltPassT, ltPassC: ltPassC, ltLay: ltLay, ltAll: ltAll, ltSpOn: ltSpOn, ltSpill: ltSpill, ltBRate: ltBRate, ltRho: ltRho, ltSlatPh: ltSlatPh, ltSlat: ltSlat, ltSlatG: ltSlatG, ltSlatPass: ltSlatPass, ltPad: ltPad, ltBandGeo: ltBandGeo, ltLeakB: ltLeakB, ltLeaks: ltLeaks, ltFaceB: ltFaceB, ltPassB: ltPassB, ltBlind: ltBlind, ltSpillB: ltSpillB, ltPaint: ltPaint, ltGrab: ltGrab, sunDay: sunDay, sunSkyAt: sunSkyAt, sunSky: sunSky, sunWin: sunWin, sunTone: sunTone, nlS: nlS, nlY: nlY, nlA: nlA, nlV: nlV, nlPaint: nlPaint, nlOpen: nlOpen, nlSet: nlSet, nlK: nlK, sunPlan: sunPlan, sunSync: sunSync, lmCf: lmCf, lmOpen: lmOpen, lmPick: lmPick, lmPaint: lmPaint, lmBuild: lmBuild, lmSync: lmSync, lampNow: lampNow, lampGo: lampGo, sun: sun, glowDim: glowDim, hemCorner: hemCorner, glowNow: glowNow, hemGo: hemGo, hemVal: hemVal, hemRow: hemRow, hemOK: hemOK, hemPt: hemPt, sunIn: sunIn, ltDrop: ltDrop };
  };
})();
