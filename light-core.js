(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['light-core.js']='20261531';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// light-core.js — 빛 핵심 (문서 #1021 코드 정리 2단계 · 문서 #1030 · AI 할 일 #274)
//  빛 색(색온도 → 색)과 밝기 맞춤(노출), 창으로 든 빛의 양(빛 장부 — 빛 장부 A · 결정 #747 ①)을 이 한 곳에서만 정합니다.
//  입체 방(light3d.js)과 최종 제안 '밤에는' 그림(ticket.js)은 공식을 따로 갖지 않고 window.RedamLight를 부릅니다(새 공식 금지 — 문서 #1021 '다시 누더기가 안 되게').
//  자리 모으기 때 숫자는 옮기기 전과 한 자리도 다르지 않음을 확인(동작 고정 · 빛핵심_시험.cjs).
//  밝기 기준 두 갈래(결정 #699)는 아래 STD — on: false로 두면 옮기기 전(426번)과 같음.
//  빛 색은 입체 방 표(kelvinHex) 하나 — 최종 제안 '밤에는' 색 조각 그림도 같은 표를 씀(결정 대기 #80, 12-09: 옛 흑체 어림식 kelvinRgb는 걷음).
(function (global) {
  'use strict';
  function cl(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // 입체 방 빛 색: 색온도 → 다섯 칸 표 (화면 색 숫자 0xRRGGBB) — light3d.js(426번)에서 옮김
  function kelvinHex(k) {
    if (k <= 2850) return 0xffd7ad;
    if (k <= 3500) return 0xffe2be;
    if (k <= 4500) return 0xfff1de;
    if (k <= 5300) return 0xf9f7f2;
    return 0xf4f7ff;
  }

  // 같은 빛 색을 [r, g, b] (0~1)로 — 최종 제안 '밤에는' 색 조각 그림(ticket.js)이 씀
  function kelvinRgb(K) { var h = kelvinHex(K); return [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; }


  // 입체 방 밝기 기준 두 갈래(결정 #699 · #697 · 문서 #1030)
  //  · 불 끔: 그 방의 자연광 그대로 — 창이 작거나 흐리면 실제처럼 어둡게, 눈이 맞춘 만큼만 밝힘
  //  · 불 켬: 낮이든 밤이든 실내 조명만큼은 밝게 — 조명 세기는 낮 · 밤 같음, 낮이면 그 위에 햇빛이 더해짐
  //  눈(노출)은 햇빛 · 조명 중 밝은 쪽에 주로 맞춤(둘이 더해지면 조금 더 닫힘 — mixP).
  //   햇빛에 맞춘 눈 = dayK × (하늘빛 + sunW × 햇빛)^(−aS)(빛 장부 G2: aS = EYE_A — 사장님 판정 자리) × (유리 넓이 ÷ 바닥 넓이 ÷ 0.4)^(−aW)
  //    빛 장부 C(결정 #749): 입체 방은 하늘빛 · 햇빛 자리에 빛 장부의 눈 칸(room.skyEye · room.sunEye)을 넣음 — 장부 빛 가운데 그림이 방 전체에 퍼뜨려 그리는 빛만 셈(곧은 햇빛 자국은 셈에서 뺌).
  //   조명에 맞춘 눈 = lampK × (조명 양)^(−aL)   — 조명 양 = 밝기 × (천장등 + coveShare × 간접등)
  //  → 둘 다 있으면 빛이 더해져 늘 한쪽만일 때보다 밝음. 밤에 불을 끄면 옛 밤 노출(많이 어둡게).
  //  값은 덕소 주방(남 · 북) · 아이방을 낮 · 흐림 · 불 켬 · 밤으로 재어 맞춤(정리_작업/밝기_기준재기.mjs).
  //  on이 false면 옮기기 전(426번)과 똑같음. 멈춘 그림(최종 제안 · 상담 마무리)도 모두 새 기준 — 빛 조건 없는 멈춘 그림의 옛 고정 노출(1.02)은 빛 장부 H에서 걷음.
  //  재 본 결과(잰 색: 주방 벽 69 · 아이방 벽 91 · 바닥 41) — 낮 불 끔 주방 49 · 북향 47 · 아이방 79 / 흐림 45 · 71 / 낮 천장등 63 · 90 / 밤 천장등 60 · 84 (바닥 28~43)
  var EYE_A = 0.6;      // 빛 장부 G2: 눈 맞춤 지수(사장님 판정으로 바꿈 — 0.4 차이 크게 · 0.5 가운데 · 0.6 차이 작게). 화면 밝기 ∝ 방에 퍼진 빛^(1 − 지수). 이 숫자 하나만 바꾸면 됨(낮 눈 dayK가 따라감)
  var STD = {      // 12-09 6차 재기 값(6b) — 사장님 사진 판정 전
    on: true,
    lampMul: 1.0,                                       // 조명 세기 배수(낮 · 밤 같음, 밝기 막대 br가 곱해짐)
    lampHemi: 2.0, coveHemi: 0.6,                       // 천장등 · 간접등이 방 전체에 퍼뜨리는 빛
    ceilDir: 0.3, coveGlow: 1.22,                       // 천장등 곧은 빛(약하게 — 바닥만 밝아지지 않게) · 간접등 띠 빛
    lampGround: 0.75,                                   // 조명이 벽 · 바닥에서 되비쳐 아래에서 올라오는 빛(조명 색 × 이만큼)
    dayK: 1.9 * Math.pow(0.70, EYE_A - 0.5), aS: EYE_A, aN: 0.45, sunW: 1, aW: 0,      /* 487번: aN = 해 안 드는 방(흰 벽 상한이 안 걸림)에서 커튼을 쳐 어두워진 만큼 눈이 더 열리는 지수(부분 순응, 사장님 12-13 0.45 확정) — 해 드는 방은 aS 그대로 */      // 햇빛에 맞춘 눈 — 빛 장부 G2: 지수는 위 EYE_A 한 곳. dayK는 해가 안 드는 맑은 북향 방(눈이 세는 빛 0.70 — G1 기준)의 눈이 지수와 상관없이 전과 같게(1.9 × 0.70^(지수 − 0.5)). sunW 0.3 → 1: 눈 칸 sunEye가 이제 방에 퍼진 햇빛 전부(아래 bounceAll)라 하늘빛과 같은 무게로 셈(밤 눈은 NITE.eye.sunW 0.3 그대로)
    lampK: 1.25, aL: 0.3, coveShare: 0, mixP: 1.4,      // 조명에 맞춘 눈 · 둘이 더해질 때 — 간접등은 눈이 안 맞추고 그대로 더해짐(12-09 사장님, 커튼박스 위가 날아가도 실제와 같음)
    lo: 0.2, hi: 6, white: 0.76,      /* 빛 장부 G2 + 눈 고침(해 드는 방): white = 흰 벽(기준 반사율 NITE.eye.rho 0.83)이 화면 곡선 앞에서 넘지 않을 값 — three.js Neutral 곡선이 밝은 쪽을 누르기 시작하는 0.76(StartCompression 0.8 − 0.04). 해를 실제 크기(G2)로 키우면 해 드는 방의 흰 벽 · 천장이 곡선 어깨(1.4~1.6)에 올라 모두 같은 흰색으로 날아갔음 — 가장 밝은 흰 면은 흰색으로 보이고 그보다 밝은 것(햇빛 자국 · 해 받은 천 · 창)만 빛나 보이게(Gilchrist 1999 가장 밝은 면 = 흰색 · Reinhard 2002 흰 점). 북향 · 흐림 · 해 안 드는 방은 이 상한에 안 닿아 그대로. lo 0.8 → 0.2: 해 드는 방의 눈은 이 상한이 정하고(12월 남향 13:30 맑음 약 0.40 · 속지 친 방 약 0.29), lo는 안전 바닥만. 밤 · 방 불 켠 눈(1 안팎)은 닿지 않음 */
    skyTint: '#f5f8fd', skyMix: 0.72, skyMixCloudy: 0.78      // 434번: 낮 자연광 그대로(살구·노란기 제거 — 맑은 낮 하늘 확산광, 필요 시 실내등 켜기)
  };
  function isNew(st) { return STD.on; }      // 빛 장부 H: 멈춘 그림도 모두 새 기준(전에는 빛 조건 없는 멈춘 그림 quick만 옛 기준)      // 멈춘 그림('밤에는' 조명 그림 두 장)도 새 기준(12-09 결정 대기 #79 · 사장님 "예, 새 밝기로")

  // 조명 세기: { dayHemi(낮에 하늘빛에 더할 조명 퍼짐), nightHemi(밤 퍼짐), dir(천장등 곧은 빛), cove(간접등 띠), ground(되비침 · 옛 방식 null) }
  //  st: { isNight, onv, covev, br, still, quick }
  function lampLevels(st) {
    var onv = st.onv || 0, cov = st.covev || 0, br = st.br != null ? st.br : 1;
    if (!isNew(st)) {      // 426번 그대로: 낮에는 조명을 일부러 약하게
      var n = !!st.isNight;
      return { dayHemi: 0, nightHemi: onv * 0.56 * br + cov * 0.22 * br, dir: onv * br * (n ? 1.65 : 0.68), cove: cov * br * (n ? 1.22 : 0.55), ground: null };
    }
    var m = STD.lampMul * br, h = (onv * STD.lampHemi + cov * STD.coveHemi) * m;
    if (st.spot) {      /* 빛 장부 9b-3(문서 #1113 한계 4 · 결정 #752): 방등(구성 ① 둥근 사각 · ② 엣지등)은 실제 자리에서 아래로 비추는 빛 판 + 그림자(light3d.js ceilSpot). 등빛 양(lampHemi + ceilDir — #699 판정 값)은 그대로, 놓이는 자리만 나눔:
       방 전체 등빛 = 등빛 × (1 + e·ρ̄)(지금 그림 — 하늘빛 등 + 방향 빛을 반사 지도가 e·ρ̄ 만큼 다시 찍음, e = 반사 지도 세기 envInt). 처음 닿는 빛 D = 그 × (1 − ρ̄)(분할 광속 — 처음 닿은 빛 ÷ 여러 번 튄 빛).
       반사 지도는 방등 빛 판을 빼고 찍음(light3d.js updateBounceEnv — 방 가운데 한 점에서 본 등 밑 바닥이 천장을 지나치게 밝힘, 9b 설계 시험) → 남는 고른 빛 X(하늘빛 등) = 방 전체 ÷ (1 + e·ρ̄) − D ÷ (1 + e·ρ̄) = ρ̄ × 등빛. 간접등 몫은 그대로 */
      var Tm = onv * (STD.lampHemi + STD.ceilDir) * m, rs = cl(+st.spot.rm || 0, 0, 0.9), e = exposureTable({ isNight: !!st.isNight, isCloudy: !!st.isCloudy, skyEl: st.skyEl, onv: onv, covev: cov }).envInt, D = Tm * (1 + e * rs) * (1 - rs), hc = cov * STD.coveHemi * m + rs * Tm;
      return { dayHemi: hc, nightHemi: hc, dir: 0, spot: D, cove: cov * STD.coveGlow * m, ground: STD.lampGround };
    }
    return { dayHemi: h, nightHemi: h, dir: onv * STD.ceilDir * m, cove: cov * STD.coveGlow * m, ground: STD.lampGround };
  }

  // 눈 맞춤 두 갈래 — st: { isNight, skyInt(낮 하늘빛 세기), sunInt(낮 햇빛 세기), winRatio, onv, covev, br }
  function eyeExposure(st) {
    var S = STD, br = st.br != null ? st.br : 1, eDay = Infinity, eLamp = Infinity;
    if (!st.isNight) {
      var day = Math.max(0.02, (st.skyInt || 0) + S.sunW * (st.sunInt || 0));
      var wr = st.winRatio > 0 ? st.winRatio : 0.33;
      eDay = S.dayK * Math.pow(day, -S.aS) * Math.pow(wr / 0.4, -S.aW);
      if (S.white > 0) eDay = Math.min(eDay, S.white * Math.PI / (NITE.eye.rho * MAPP * day));
      if (S.white > 0 && st.dayOpen > day) { var dO = st.dayOpen, eF = S.dayK * Math.pow(dO, -S.aS) * Math.pow(wr / 0.4, -S.aW), eW = S.white * Math.PI / (NITE.eye.rho * MAPP * dO), eO = Math.min(eF, eW), wq = cl((eF / eW - 0.8) / 0.45, 0, 1); wq = wq * wq * (3 - 2 * wq); eDay = Math.min(eDay, eO * Math.pow(dO / day, S.aN + (S.aS - S.aN) * wq)); }      /* 487번: 해 안 드는 방(북향 · 흐린 날 — 흰 벽 상한 eW가 안 걸려 eO = eF)은 전엔 같은 지수 aS라 커튼을 치면 눈이 끝까지 열려(북향 겉지 노출 2.27 → 5.61) 커튼이 해 드는 남향만큼 밝았음 → 지수 aN만큼만 더 열림. 상한이 걸리는 정도(eF ÷ eW 0.8 ~ 1.25)로 aN ↔ aS를 부드럽게 이음(해 드는 방 · 다 걷은 방 · 밤은 그대로) */      /* 482번: 부분 순응 — 눈은 커튼을 다 걷은 방(dayOpen)에 맞춘 눈 eO에서, 커튼을 쳐 어두워진 만큼 지수 aS(0.6 — 사장님 판정 G2)만큼만 더 열림(440번 '커튼을 쳐도 다시 열리지 않음'의 뜻). 흰 벽 상한은 다 걷은 방에만 걸려, 전에는 해 드는 방에서 커튼을 쳐도 눈이 방 밝기를 끝까지 되살려 다 걷음 · 속지 · 겉지가 화면에서 같아 보였음. 다 걷은 방 · 해 안 드는 방(상한 안 걸림)은 그대로 */      /* 눈 고침: 흰 벽 화면 상한 — 흰 벽 화소 = 반사율 × 방 평균 퍼진 빛(눈이 세는 빛 × MAPP) ÷ π(G2 단위 맞춤과 같은 셈). 눈이 세는 빛이 기준(0.70)의 약 1.1배를 넘는 해 드는 방에서만 닿음 */
    }
    var lamp = br * S.lampMul * ((st.onv || 0) + S.coveShare * (st.covev || 0));
    if (lamp > 0.02) eLamp = S.lampK * Math.pow(lamp, -S.aL);
    // 둘 다 있으면 빛이 더해진 만큼 눈도 덜 열림: (eDay^-p + eLamp^-p)^(-1/p) — p가 크면 밝은 쪽에 가깝고, 늘 한쪽만일 때보다 밝게 보임
    var e = eDay === Infinity ? eLamp : eLamp === Infinity ? eDay : Math.pow(Math.pow(eDay, -S.mixP) + Math.pow(eLamp, -S.mixP), -1 / S.mixP);
    return e === Infinity ? null : cl(e, S.lo, S.hi);      // null = 밤에 불 끔(옛 밤 노출)
  }

  // 입체 방 실내 · 창밖 밝기 맞춤(노출) — 옛 표는 light3d.js(426번: 문서 #1014 2-4절)에서 옮김
  //  st: { quick, still, isNight, isCloudy, skyEl, onv, covev, br, nlPow, winRatio, skyInt, sunInt } → { roomExp, outExp, envInt }
  function computeExposure(st) {
    var e = exposureTable(st);
    if (isNew(st)) { var x = eyeExposure(st); if (x != null) e.roomExp = x; var n = nightEye(st); if (n) { e.roomExp = n.exp; e.gain = n.gain; e.nightW = n.w; e.nightA = n.a; e.nightB = n.b; } }      /* 빛 장부 밤: 해 진 뒤 방 불을 다 끄면 — 화면 노출(낮 범위) · 빛에 곱할 눈 몫(gain) · 어둠에 맞춘 정도(nightW) · 원뿔(색) · 막대(회색) 몫(nightA · nightB — Ferwerda 식 6) */
    return e;
  }
  function exposureTable(st) {
    // 빛 장부 H: 멈춘 그림(quick)의 고정 노출(방 1.02 · 창밖 1.00 · 반사 0.92)을 걷음 — 멈춘 그림도 아래 표 + 눈 식(eyeExposure)
    if (st.isNight) {
      var lit = (st.onv > 0.02 || st.covev > 0.02);
      var nl = cl(st.nlPow || 0, 0, 1.5);
      return {
        roomExp: lit ? 1.06 : 1.00,
        outExp: lit ? 0.96 : 0.94,
        envInt: lit ? 0.88 : st.isCloudy ? 1.00 : 1.18      /* 빛 장부 밤: 방 불을 끈 밤도 반사 지도 세기는 낮과 같은 규칙(맑음 1.18 · 흐림 1.00) — 전에는 0.42 + 창밖 불빛 × 0.14로 따로 어둡게 */
      };
    }
    var isSunset = st.skyEl != null && st.skyEl < 14;
    if (st.isCloudy) return { roomExp: 1.04, outExp: 0.98, envInt: 1.00 };
    if (isSunset) return { roomExp: 1.04, outExp: 0.96, envInt: 0.98 };
    return { roomExp: 1.04, outExp: 1.00, envInt: 1.18 };
  }

  // 원단표 하나(빛 장부 D1 · 문서 #1113 한계 6 · 값 출처 Claude outputs/노트상세/빛장부_값_1212.md 1-3절) — 천이 빛을 지나게 하는 값은 이 표 한 곳에서만(room3d.js LTD · LTST · LTBR · room3d-curtain.js 속지 그림자 · mat3d.js 천 그림 값이 이 표를 읽음).
  //  T: 전체 투과(① + ②, 정면) — [밝은 색, 짙은 색]이면 그 사이는 색 밝기대로(room3d-light.js ltRate · ltBRate). 앱 값 그대로(가림률 LTD · LTBR = 1 − T).
  //  d: ① 곧게-곧게(정면 — 실 사이 구멍으로 꺾이지 않고 지나는 몫, 대략 개방률, 색과 무관). ② 곧게-퍼짐 = T − d. **임시(FAB.temp)** — 자료 범위의 가운데 값, 실측 · 원단 회사 EN 14501 자료(τv,n-n · τv,n-dif)가 오면 이 칸만 바꿈. 지금은 그림에 안 쓰임(창 투과 지도 D3가 씀).
  //  blk: 지금 해 그림자 지도가 속지에서 막는 몫(434번 그대로 — 창 투과 지도(D3)가 들어오면 1 − d로 바뀜). ev · gp · bk: 천 그림 값(mat3d.js 뒷빛 · 비침 — 천 밝기 숫자 하나로 묶는 것은 F).
  var FAB = {
    temp: true,      // d(①) 칸이 임시 값이라는 표시
    drape: { none: { T: [0.35, 0.15], d: 0.055, bk: 0.27 }, mid: { T: [0.21, 0.08], d: 0, bk: 0.21 }, life: { T: [0.08, 0.03], d: 0, bk: 0.14 }, full: { T: [0, 0], d: 0, bk: 0.0 } },      // 겉지: 빛이 들어옴 · 반쯤 가림 · 생활 암막 · 완전 암막 — 480번(결정 #772): 빛 셈 투과율 [밝은 색, 짙은 색]. 반쯤 가림 21/8 · 생활 암막 8/3(웹 제미나이 조사 — ASHRAE Keyes 분류 · EN 14500 원단 자료 범위, 출처 원문 미확인), 빛이 들어옴 35/15는 '일반 겉지' 범위 윗끝(반쯤 가림보다 크게). 옛 값(70/45 · 58/28 · 45/12)은 눈으로 느낀 가림(결정 #482)이라 빛 셈엔 커서, 겉지를 쳐도 방이 다 걷은 방보다 밝았음. 나중: 대표 원단 폰 조도계로 고침
    sheer: [      // 속지 비침 넷(많이 비침 · 2단 · 3단 · 중지 = mat3d.js light · medium · day · heavy) — 480번(결정 #772): 빛 셈 투과율 62 · 52 · 42 · 28%. 3단 = 주력 '도톰 차르르' 쉬폰 42%(사장님, 조사 40~45), 나머지는 조사 '얇은 속지 25~70%' 안에서 비침 차례대로 잡은 값(옛 93 · 85 · 75 · 50은 눈으로 느낀 값). d(실 사이 구멍) · blk(해 그림자)는 그대로
      { T: 0.62, d: 0.425, blk: 0.68, ev: { op: 0.25, bl: 0, bk: 0.62 }, gp: { op: 0.34, bl: 0, bk: 0.76, gr: 0.38 } },
      { T: 0.52, d: 0.275, blk: 0.85, ev: { op: 0.44, bl: 1, bk: 0.72 }, gp: { op: 0.60, bl: 1, bk: 0.76, gr: 0.25 } },
      { T: 0.42, d: 0.15, blk: 1.0, ev: { op: 0.64, bl: 2, bk: 0.85 }, gp: { op: 0.76, bl: 2, bk: 0.80, gr: 0.20 } },
      { T: 0.28, d: 0.055, blk: 1.0, ev: { op: 0.80, bl: 3, bk: 0.72 }, gp: { op: 0.78, bl: 2, bk: 0.72, gr: 0.22 } }
    ],
    blind: { roll: { T: [0.15, 0.05], d: 0.03, bk: 0.18 }, solid: { T: [0.14, 0.07], d: 0.01 }, sheer: { T: [0.65, 0.45], d: 0.35 } }      // 롤 · 콤비 막힌 띠 · 콤비 비치는 띠(우드 · 알루미늄은 날개 기하) — 480번(결정 #772): 롤 15/5(암막 롤은 blackout 'full'이라 0), 콤비 막힌 띠 14/7은 닫힘 전체(room3d-light.js ltFaceB: 막힌 띠 × (0.5 + 0.5 × 비치는 띠))가 약 12/5가 되게 — 열림은 약 38/25(조사 20~40). 비치는 띠는 그대로
  };
  function fabBlock(q) { return [+(1 - q.T[0]).toFixed(4), +(1 - q.T[1]).toFixed(4)]; }      // 투과 → 가림률(room3d.js LTD · LTBR 꼴)
  var FABRIC = {
    tab: FAB,
    ltd: function () { var o = {}; for (var k in FAB.drape) o[k] = fabBlock(FAB.drape[k]); return o; },      // room3d.js LTD
    ltst: function () { return FAB.sheer.map(function (q) { return q.T; }); },      // room3d.js LTST
    ltbr: function () { return { roll: fabBlock(FAB.blind.roll), solid: fabBlock(FAB.blind.solid), sheer: fabBlock(FAB.blind.sheer) }; },      // room3d.js LTBR
    blk: function () { return FAB.sheer.map(function (q) { return q.blk; }); }      // room3d-curtain.js 속지 그림자
  };

  // 여러 번 튄 햇빛(빛 장부 D1 · 문서 #1113 새로 찾은 2 · 문서 #1108 다 '햇빛 자국이 방을 밝힘') — 분할 광속식의 '첫 반사 그대로' 꼴(값 조사 0절 2 — 적분구 식은 바닥이 짙은 방에서 1.6~2.2배 큼)
  //  방에 든 햇빛 Φ = 곧은 햇빛(햇빛 등 세기) × 유리 넓이 × cos(창에 닿는 각) × 천을 곧게 지나는 몫(b.dirT — 해 그림자 지도가 지나게 하는 것과 같은 값)
  //  첫 되비침 F = 바닥 반사율 × Φ ÷ 방 겉넓이 → 여러 번 튄 고른 빛 = F ÷ (1 − 평균 반사율)
  //  겹쳐 세기 빼기: 반사 지도(light3d.js updateBounceEnv — 방 가운데에서 해 · 하늘빛 등을 켠 채 6면을 찍어 모든 재질에 envInt배로 곱함)에 바닥 햇빛 자국의 첫 되비침 F가 이미 e배로 들어 있고,
  //   하늘빛 등에 더한 몫 X도 다음 반사 지도에 평균 반사율 × e배로 다시 찍힘 → X + e·F + e·ρ̄·X = F ÷ (1 − ρ̄) 를 풀어 X = (F ÷ (1 − ρ̄) − e·F) ÷ (1 + e·ρ̄)  (e = 반사 지도 세기 envInt)
  //  b: room3d-light.js ltBounce { A 방 겉넓이 m² · Ag 유리 넓이 m² · rf 바닥 반사율 · rm 평균 반사율 · cosI · dirT }
  // 빛 장부 E(문서 #1110 차례 5 · #1108 라): 속지가 퍼뜨린 햇빛 — 원단표 하나(FAB)의 ②(곧게-퍼짐 = 전체 T − 곧게 ①)만큼 창으로 든 햇빛이 속지에서 고르게 퍼져 방에 뿜어짐.
  //  천 밝기 M(장부 숫자 하나 — 천이 빛나 보이는 밝기 = 천이 방에 뿜는 빛, 유리 넓이당) = 곧은 햇빛 × cos(창에 닿는 각) × 속지가 퍼뜨리는 몫(b.dif — 창 투과 지도와 같은 자리 · 같은 원단표, room3d-light.js ltWinMap)
  //  방에 처음 닿는 고른 빛 = M × 유리 넓이 ÷ 방 겉넓이 → 여러 번 튐까지 ÷ (1 − 평균 반사율). 하늘빛 등에 X를 더하면 다음 반사 지도에 평균 반사율 × e배로 다시 찍힘 → X × (1 + e·ρ̄) = 처음 빛 ÷ (1 − ρ̄).
  //  같은 빛을 두 장치가 세지 않게: 반사 지도는 속지 뒷빛을 찍지 않음(light3d.js updateBounceEnv). 겉지가 속지 앞을 덮은 자리는 겉지 몫(F — 천 밝기)이라 dif에서 뺌.
  //  속지는 빛을 더하지 않음: 곧게 ① + 퍼짐 ② = 전체 T ≤ 1 — 다 걷었을 때보다 방에 든 햇빛이 많아지지 않음. 해가 창에 안 들면(북향 · 흐림 · 밤) 0.
  // 빛 장부 F(문서 #1110 차례 6 · #1108 마 · 결정 #752): 천 밝기 숫자 하나 — 위 E 식을 속지뿐 아니라 겉지 · 롤 · 콤비에도 씀. b.dif = 창 투과 지도(room3d-light.js ltWinMap)가 자리마다 센 '천이 퍼뜨리는 몫 ②'의 유리 평균:
  //  속지 ② = 속지 T − ① · 겉지 ② = 겉지에 닿은 빛(속지를 쳤으면 속지 T) × (겉지 T − ①) · 롤 · 콤비 ② = 내린 판 T − ①. 완전 암막은 T 0이라 0(결정 #730 — 천이 빛나지 않고 빛이 지나지 않음).
  //  화면의 천 뒷빛(mat3d.js uBackLightCol × 원단표 bk — 가운데 색에서 bk ≈ 0.52 × ②) · 새는 빛 판 · 블라인드 날개 띠는 장부 cloth.back(유리에 닿아 천을 비추는 빛)을 읽고,
  //  천이 방에 뿜는 햇빛은 아래 sheerRoom 한 곳에서만(반사 지도는 천 뒷빛을 찍지 않음 — light3d.js updateBounceEnv). 천을 지난 하늘빛은 통과몫(pass)으로 이미 하늘빛 등에 있음.
  function sheerGlow(b, sun) { return !b || !(sun > 0) ? 0 : sun * cl(b.cosI, 0, 1) * cl(b.dif || 0, 0, 1); }
  function sheerRoom(b, M, e) { if (!b || !(b.A > 0) || !(M > 0)) return 0; var rm = cl(b.rm, 0, 0.9); return M * Math.max(0, b.Ag) / b.A / ((1 - rm) * (1 + e * rm)); }
  // 빛 장부 G(문서 #1110 차례 7 · #1108 아 · #1113 9가): 날씨 표 하나 · 하늘 모형 · 유리 장수 · 방충망 — 값 출처 Claude outputs/노트상세/빛장부_값_1212.md 2 · 3절
  //  WX: 날씨 세 줄(0 맑음 · 1 구름 조금 · 2 흐림 — 바뀌는 동안의 사이 값은 두 줄 결과를 섞음). 바깥 빛은 IES 일광 모형(Gillette · Pierpoint · Treado 1984 — 곧은 햇빛 법선 127.5 klx × exp(−c × 공기 질량) · 수평 하늘빛 A + B × sin(해 높이)^C klx)
  //   + CIE 일반 하늘(ISO 15469 — 하늘 밝기 분포 12 · 7 · 1형)로 창 면(세로)에 닿는 하늘빛을 셈. 땅 되비침 = 땅 반사율 0.2 × 수평 전체 ÷ 2.
  //   out · inn · glass · sunK는 화면 칸(창밖 그림 밝기 · 방 곱 색 · 유리 색 · 해 그림자 켜짐 — 390 · 393번 값 그대로, room3d-light.js wxOutF · wxInF · wxSunF · ltGlass가 이 표를 읽음).
  //   전에는 날씨 표가 여섯 곳에 따로 있었고, 장부가 바깥 밝기(이미 날씨가 든 값)에 날씨를 한 번 더 곱했음(#1108 아 — 흐린 날 하늘빛 0.50 × 0.58).
  var WX = [
    { c: 0.21, A: 0.8, B: 15.5, C: 0.5, cie: 12, out: 1.00, inn: 1.00, glass: 1.00, sunK: 1.00, ng: 1.00 },
    { c: 0.80, A: 0.3, B: 45.0, C: 1.0, cie: 7, out: 0.78, inn: 0.84, glass: 0.89, sunK: 0.44, ng: 1.00 },
    { c: null, A: 0.3, B: 21.0, C: 1.0, cie: 1, out: 0.50, inn: 0.62, glass: 0.74, sunK: 0.00, ng: 1.00 }
  ];      // 빛 장부 밤: ng = 밤하늘 · 도시 불빛 날씨 배수(셋 다 1 — 구름이 도시 불빛을 되비춰 흐린 밤이 더 밝은 일은 아직 안 넣음 ❓). 곧은 달빛은 K&S 1991 식(nightOut 위 moonOut)에 맑음 대비 c 비만 · 달이 비춘 하늘은 위 A · B · C · cie를 그대로 씀
  function wxMix(w, f) { w = cl(+w || 0, 0, 2); var i = w < 1 ? 0 : 1, t = w - i, a = f(WX[i]); if (t <= 0) return a; var b = f(WX[i + 1]); return typeof a === 'number' ? a + (b - a) * t : a.map(function (x, k) { return x + (b[k] - x) * t; }); }
  function wxCol(w, k) { return wxMix(w, function (r) { return r[k]; }); }      // 화면 칸 하나(room3d-light.js)
  var CIE = { 1: [4.0, -0.70, 0, -1.0, 0.00], 7: [0.0, -1.00, 5, -2.5, 0.30], 12: [-1.0, -0.32, 10, -3.0, 0.45] }, CIEC = {};
  function cieVH(t, el, rz) {      // 창 면(세로)에 닿는 하늘빛 ÷ 수평 하늘빛 — CIE 하늘을 12 × 32칸으로 나눠 셈(기준 방 계산기 90 × 180칸과 0.2% 안, 한 번 센 값은 기억). el 해 높이(°) · rz 창이 보는 쪽에서 해가 비낀 각(°)
    el = Math.round(cl(el, 0, 90)); rz = Math.round(rz / 2) * 2; var key = t + '|' + el + '|' + rz; if (CIEC[key] != null) return CIEC[key];
    var q = CIE[t], R = Math.PI / 180, sx = Math.cos(el * R) * Math.sin(rz * R), sy = Math.cos(el * R) * Math.cos(rz * R), sz = Math.sin(el * R), h = 0, v = 0, i, j;
    for (i = 0; i < 12; i++) {
      var Z = (i + 0.5) * Math.PI / 24, cz = Math.cos(Z), sZ = Math.sin(Z), ph = 1 + q[0] * Math.exp(q[1] / cz);
      for (j = 0; j < 32; j++) { var A = (j + 0.5) * Math.PI / 16, vy = sZ * Math.cos(A), ch = Math.acos(cl(sZ * Math.sin(A) * sx + vy * sy + cz * sz, -1, 1)), L = ph * (1 + q[2] * (Math.exp(q[3] * ch) - Math.exp(q[3] * Math.PI / 2)) + q[4] * Math.cos(ch) * Math.cos(ch)) * sZ; h += L * cz; if (vy > 0) v += L * vy; }
    }
    return (CIEC[key] = v / h);
  }
  function skyOut(el, w, rz) {      // 바깥 빛(lx) { dn 곧은 햇빛 법선 · dh 수평 하늘빛 · vs 창 면 하늘 · vg 창 면 땅 · vb 창 면 곧은 햇빛 } — rz: 창 방향마다 해가 비낀 각(°) 목록(평균)
    rz = rz && rz.length ? rz : [0]; el = +el || 0;
    var R = Math.PI / 180, se = Math.sin(Math.max(0, el) * R), m = el > 0 ? 1 / (se + 0.50572 * Math.pow(el + 6.07995, -1.6364)) : 0;      // 공기 질량(Kasten · Young 1989)
    var o = wxMix(w, function (r) {
      var dn = el > 0 && r.c != null ? 127500 * Math.exp(-r.c * m) : 0, dh = el > 0 ? 1000 * (r.A + r.B * Math.pow(se, r.C)) : el > -6 ? 1000 * r.A * Math.pow(10, 0.345 * el) : 0, vs = 0, vb = 0;      // 해 진 뒤(0 ~ −6°): 해 질 때 하늘빛에서 시민 박명 끝까지 열 배씩 줄어듦(해 질 때 약 400 lx → 시민 박명 끝 3.4 lx, 6°에 두 자리 — 받침 0.15 대신)
      rz.forEach(function (z) { vs += dh * cieVH(r.cie, el, z) / rz.length; vb += dn * Math.max(0, Math.cos(el * R) * Math.cos(z * R)) / rz.length; });
      return [dn, dh, vs, 0.2 * (dh + dn * se) / 2, vb];
    });
    return { dn: o[0], dh: o[1], vs: o[2], vg: o[3], vb: o[4] };
  }
  // 유리(값 조사 3절): 확장한 방도 보통 이중창 = 유리 네 장(국토부 에너지절약설계기준 사중 기본값 0.637) + 방충망(정면 0.70, 미닫이 창 한 짝만 덮음 — AI 판단 ❓). 방마다 유리 칸이 없어 모든 방이 이 기본값(저장 형식 그대로).
  //  비스듬할 때 줄어듦 = ASHRAE 140 복층 줄(10°마다, 0 ~ 30°는 1.00 · 1.00 · 0.99 · 0.98로 메움) · 방충망은 τ0 × cos^b(b = −0.65 ln τ0 + 0.1, Kotey 등 2009). 퍼진 빛 투과 GLZD = 반구에서 고르게 든 빛의 평균.
  var GLZ = { t0: 0.637, ang: [1.00, 1.00, 0.99, 0.98, 0.96, 0.92, 0.82, 0.62, 0.29, 0], scr: 0.70, cov: 0.5 };
  function glzB(c) { c = cl(c, 0, 1); var th = Math.acos(c) * 18 / Math.PI, i = Math.min(8, Math.floor(th)), g = GLZ.ang[i] + (GLZ.ang[i + 1] - GLZ.ang[i]) * (th - i); return GLZ.t0 * g * (1 - GLZ.cov + GLZ.cov * GLZ.scr * Math.pow(c, -0.65 * Math.log(GLZ.scr) + 0.1)); }      // 곧은 햇빛이 유리 · 방충망을 지나는 몫(c = cos 창에 닿는 각)
  var GLZD = (function () { var s = 0, k, th; for (k = 0; k < 90; k++) { th = (k + 0.5) / 90 * Math.PI / 2; s += glzB(Math.cos(th)) * Math.sin(2 * th) * Math.PI / 180; } return s; })();      // 퍼진 빛이 지나는 몫(약 0.43)
  // 크기 맞춤 G1(해 · 하늘이 해 높이 · 날씨 · 창 방향에 따라 바뀌는 꼴만 하늘 모형으로 — 크기 기준은 전 값 그대로):
  //  하늘빛 등 = 0.70 × 창 면 퍼진 빛 ÷ 기준(12월 15일 13:30 북향 맑음 — 해가 안 드는 맑은 날이 전 값 0.70 그대로)
  //  햇빛 등 = 유리 안 곧은 햇빛 × SUN1 — 남향 12월 15일 13:30 맑음의 해 : 하늘이 전 값 2.35 : 0.70 그대로(하늘빛 등이 1.40이 되어 햇빛 등 4.70). SUN1은 이제 밤(달 · 가로등 곧은 빛 — nightOut, G2로 안 바뀜)만 씀. 낮 햇빛 크기는 아래 SUNU(빛 장부 G2)
  var GREF = skyOut(27.5, 0, [-164]), DREF = GREF.vs + GREF.vg, GSUN = skyOut(27.5, 0, [16]), SUN1 = 2.35 * (GSUN.vs + GSUN.vg) / (DREF * GSUN.dn * glzB(Math.cos(27.5 * Math.PI / 180) * Math.cos(16 * Math.PI / 180)));
  // 빛 장부 G2(결정 #757 — 햇빛 크기를 실제 비로): 낮 햇빛 등 = 유리 안 곧은 햇빛(lx) × SUNU — 같은 면끼리 조도 비로 맞춤(설계 시험 시험/빛장부_사슬/G2새_시험결과.txt):
  //  앱 방 평균 퍼진 빛 = 하늘빛 등 × MAPP(1.60 — 빛시험 방 북향 맑음에서 화소 ÷ 반사율 × π, 476번 판에서 잼. G1 때 1.95는 9b-2가 반사 지도에서 창밖 하늘을 뺀 만큼 줄었음)
  //  기준 방 계산기 방 평균 퍼진 빛 ÷ 창 면 퍼진 빛(바깥) = ROOM 0.0844(같은 방 · 이 유리 — 남향 해 뺌 0.084 · 흐림 0.070으로 거의 한 값)
  //  → SUNU = 0.70 × MAPP ÷ (ROOM × DREF): 기준 때 방 평균 퍼진 빛이 앱과 계산기에서 같은 lx가 되게. 앱 빛 1 = 1 ÷ SUNU lx(약 713 — 장부 toLx). 남향 12월 13:30 맑음 햇빛 등 4.7(G1) → 약 59, 하늘빛 등 1.4 그대로
  //  (실제 방 안에서 햇빛은 하늘빛의 14~23배 — 값 조사 0절 1. 전 크기는 G1이 지킨 옛 2.35 : 0.70이라 4~10배 모자랐음)
  //  밤(달 · 가로등)은 SUN1 그대로 — 밤 눈 · 밤 그림은 G2로 안 바뀜(밤 단위를 맞추는 것은 따로 판정)
  var MAPP = 1.60, ROOM = 0.0844, SUNU = 0.70 * MAPP / (ROOM * DREF);
  // 베란다(비확장 방 — 결정 대기 #84 ② · 문서 #1113 9나 · AI 할 일 #325): 창 밖 깊이 d에 베란다 바닥 · 윗집 바닥 판(베란다 천장) · 난간벽 · 바깥 샷시(유리 + 틀)
  //  그림(room3d-build.js buildPortal)이 실제로 지어 곧은 햇빛의 가림 · 틀 그림자(해 그림자 지도) · 창밖 가림은 저절로 맞음. 장부는 그림이 못 세는 몫만 — 두 번 깎지 않음:
  //   ① 하늘빛 등: 창 면에 닿는 하늘(CIE 하늘 12 × 32칸) · 땅 가운데 베란다 천장 · 난간벽에 가린 몫을 빼고 바깥 샷시(유리 · 틀)를 지나는 몫을 곱함(창 높이 여덟 곳 평균). 바닥 · 난간벽이 받는 빛은 바깥 땅의 gf배로 봄
  //   ② 햇빛 등(그림 — 가림은 해 그림자 지도): 바깥 샷시 유리를 지나는 몫(o)만 곱함
  //   ③ 장부가 셈으로 퍼뜨리는 햇빛(여러 번 튄 햇빛 · 속지 천 밝기 · 천 뒷빛): 해 그림자 지도가 가린 몫도 곱함(fs — 베란다 천장 · 난간벽 · 틀)
  //  값(AI 판단 ❓ — 실측 · 사진으로 고칠 것): hp 전창 아래 턱 0.15 m(기본 — 사장님 12-12 밤: 바닥 쪽 10~20 cm 턱 위에 바로 바깥 샷시) · hh 반창 허리 벽 0.9 m(주방에 흔함 — 폰 · 입체 방 [반창]) · hb 베란다 천장 = 커튼박스 안 높이(박스 없으면 방 천장) + 0.05 m(전창 · 반창 같음, 결정 #770) — 창마다 꼴은 ltVer가 v.hp로 넘김(없으면 hp) · t0 바깥 샷시 유리 정면 투과 0.80(맑은 복층 한 벌 — 비스듬함은 위 GLZ.ang) · fr 유리 몫 0.90(틀 빼고) · gf 베란다 바닥 · 난간벽 밝기 = 바깥 땅의 0.5
  //  베란다가 없으면(옛 자료 · 기본) verK가 모두 1 — 숫자가 지금과 같음
  var VER = { hp: 0.15, hh: 0.9, hb: 0.05, t0: 0.80, fr: 0.90, gf: 0.5 }, VERC = {};
  function glzO(c) { c = cl(c, 0, 1); var th = Math.acos(c) * 18 / Math.PI, i = Math.min(8, Math.floor(th)); return VER.t0 * (GLZ.ang[i] + (GLZ.ang[i + 1] - GLZ.ang[i]) * (th - i)); }      // 바깥 샷시 유리(복층 한 벌, 방충망 없음)를 지나는 몫(c = cos 유리에 닿는 각)
  function verThru(v, tz, y) { var z = y + v.d * tz; return z >= (v.hp > 0 ? v.hp : VER.hp) && z <= v.hc; }      // 창 높이 y(m)에서 기울기 tz(올라감 ÷ 바깥쪽)로 나간 빛줄기가 바깥 샷시 자리(난간벽 위 ~ 베란다 천장 아래)를 지나는지
  function verSky(t, el, rz, v) {      // { s 창 면 하늘빛이 남는 몫 · g 창 면 땅 빛이 남는 몫 } — CIE t형 하늘 · 고른 땅을 12 × 32칸으로(한 번 센 값은 기억)
    el = Math.round(cl(el, 0, 90)); rz = Math.round(rz / 2) * 2;
    var key = t + '|' + el + '|' + rz + '|' + [v.d, v.y0, v.y1, v.hc, v.hp].map(function (x) { return (+x || 0).toFixed(2); }).join('|'); if (VERC[key]) return VERC[key];
    var q = CIE[t], R = Math.PI / 180, sx = Math.cos(el * R) * Math.sin(rz * R), sy = Math.cos(el * R) * Math.cos(rz * R), sz = Math.sin(el * R), hv = 0, hs = 0, gv = 0, gs = 0, NY = 8, i, j, k;
    for (i = 0; i < 12; i++) {
      var Z = (i + 0.5) * Math.PI / 24, cz = Math.cos(Z), sZ = Math.sin(Z), ph = 1 + q[0] * Math.exp(q[1] / cz);
      for (j = 0; j < 32; j++) {
        var A = (j + 0.5) * Math.PI / 16, vy = sZ * Math.cos(A); if (vy <= 0) continue;
        var ch = Math.acos(cl(sZ * Math.sin(A) * sx + vy * sy + cz * sz, -1, 1)), L = ph * (1 + q[2] * (Math.exp(q[3] * ch) - Math.exp(q[3] * Math.PI / 2)) + q[4] * Math.cos(ch) * Math.cos(ch)) * sZ, up = 0, dn = 0, tg = glzO(vy) * VER.fr;
        for (k = 0; k < NY; k++) { var y = v.y0 + (k + 0.5) / NY * (v.y1 - v.y0); if (verThru(v, cz / vy, y)) up++; if (verThru(v, -cz / vy, y)) dn++; }
        hv += L * vy; hs += L * vy * up / NY * tg;
        gv += sZ * vy; gs += sZ * vy * (dn / NY * tg + (1 - dn / NY) * VER.gf);
      }
    }
    return (VERC[key] = { s: hv > 0 ? hs / hv : 1, g: gv > 0 ? gs / gv : 1 });
  }
  function verSun(v, el, rz) { var R = Math.PI / 180, c = Math.cos(rz * R), n = 0, NY = 20, k; if (!(el > 0) || c <= 0.01) return 0; var tz = Math.tan(el * R) / c; for (k = 0; k < NY; k++) if (verThru(v, tz, v.y0 + (k + 0.5) / NY * (v.y1 - v.y0))) n++; return n / NY * VER.fr; }      // 곧은 햇빛이 베란다(천장 · 난간벽 · 틀)를 지나 창에 닿는 몫 — 옆에서 본 해 각 tan φ = tan(해 높이) ÷ cos(창에서 비낀 각)
  function verK(b, el, w, cI) {      // 베란다가 남기는 몫 { on · s 하늘 · g 땅 · o 곧은 햇빛(바깥 유리) · fs 장부가 셈으로 퍼뜨리는 햇빛(가림 · 틀) } — b.ver(room3d-light.js ltVer) { d 깊이 · y0 · y1 창 아래 · 위 · hc 베란다 천장 · hp 바깥 샷시 아래 벽 높이(전창 턱 · 반창 허리 벽) · f 베란다 있는 유리 넓이 몫 }
    var v = b && b.ver, f = v ? cl(+v.f || 0, 0, 1) : 0;
    if (!(f > 0) || !(v.d > 0)) return { on: false, s: 1, g: 1, o: 1, fs: 1 };
    var rz = b.rz && b.rz.length ? b.rz : [0], k = wxMix(w, function (r) { var a = [0, 0, 0]; rz.forEach(function (z) { var q = verSky(r.cie, el, z, v); a[0] += q.s / rz.length; a[1] += q.g / rz.length; a[2] += verSun(v, el, z) / rz.length; }); return a; });
    return { on: true, d: v.d, s: 1 - f + f * k[0], g: 1 - f + f * k[1], o: 1 - f + f * glzO(cl(cI, 0, 1)), fs: 1 - f + f * k[2] };
  }
  function bounceAll(b, sun, e) { if (!b || !(b.A > 0) || !(sun > 0)) return 0; var rm = cl(b.rm, 0, 0.9), F = cl(b.rf, 0, 1) * sun * Math.max(0, b.Ag) * cl(b.cosI, 0, 1) * cl(b.dirT, 0, 1) / b.A; return F / ((1 - rm) * (1 + e * rm)); }      // 빛 장부 G2: 방에 퍼진 햇빛 전부 = 바닥 자국 첫 되비침 F ÷ (1 − ρ̄)를 하늘빛 등 단위로(÷ (1 + e·ρ̄) — 속지 sheerRoom과 같은 꼴). bounceSun(하늘빛 등에 더할 몫) + 반사 지도가 나르는 몫 e·F ÷ (1 + e·ρ̄)
  function bounceSun(b, sun, e) {
    if (!b || !(b.A > 0) || !(sun > 0)) return 0;
    var rm = cl(b.rm, 0, 0.9), F = cl(b.rf, 0, 1) * sun * Math.max(0, b.Ag) * cl(b.cosI, 0, 1) * cl(b.dirT, 0, 1) / b.A;
    return Math.max(0, (F / (1 - rm) - e * F) / (1 + e * rm));
  }

  // 빛 장부(빛 장부 A · 결정 #747 ① · 문서 #1108 '세울 틀'): 창으로 든 빛의 양을 한 벌로 셈 — 입체 방의 햇빛 등 · 하늘빛 등 · 눈 맞춤은 이 장부만 읽음(light3d.js syncLights).
  //  세 칸: 유리에 닿은 빛(glass) → 천 성질(cloth) → 방에 든 빛(room). 멈춘 그림(최종 제안 · 상담 마무리)도 같은 식 — still은 표시만(빛 장부 H).
  //  이번(A)은 light3d.js에 있던 식을 숫자 하나 다르지 않게 옮겨 담기만 함(화면 그대로) — 값을 바로잡는 것은 뒤 번호(C 눈 맞춤 · D 천 · F 천 밝기 · G 날씨).
  //  단위: 칸은 조도(lx — 해 · 하늘 · 방에 든 빛) · 휘도(cd/m² — 천 · 창 면) 자리지만 값은 아직 앱 단위(햇빛 등 · 하늘빛 등 세기).
  //   toLx · toCd = 앱 단위 → lx · cd/m² 환산 칸(toLx = 1 ÷ SUNU — 빛 장부 G2, 낮 햇빛 · 하늘빛 등 · 방 빛이 같은 단위. 밤 달 · 가로등 곧은 빛은 SUN1 단위 그대로 · toCd는 아직 1). 날씨는 표 하나(WX — 빛 장부 G), 해 · 하늘은 하늘 모형(skyOut)에서.
  //  p: syncLights 값 그대로 { isNight, out, wxv, wxSun, sunMul, sunIn, sunOcc, pass, sheerDiff, still, nlPow, cloth, bounce(빛 장부 D1), skyEl }
  // 빛 장부 밤(AI 할 일 #329 · 결정 #712 · 결정 #747 두 단계 — 옛 431번을 빛 장부 단위로 다시): 밤에도 낮과 같은 장부 · 같은 식, 들어오는 빛만 밤 값
  //  ① 실제 빛 — 보름달 = 해 자리(그림자 드리우는 등 하나 · 해 그림자 지도 · 창 투과 지도를 밤에는 달이 씀, 자리는 room3d-light.js moonSkyAt). 곧은 달빛 = Krisciunas · Schaefer 1991(PASP 103:1033) 식 20 · 대기 질량 식 — 대기 밖 I* = 10^(−0.4 × (3.84 + 0.026|α| + 4×10⁻⁹ α⁴)) foot-candle(보름 α 0 → 0.313 lx) × 10^(−0.4 k X), X = (1 − 0.96 sin² Z)^−½
  //   k = 0.25 등급/공기 질량(바다 가까운 곳 맑은 밤 — Schaefer 2013 arXiv:1303.1833 4쪽: 좋은 밤 0.23 · 보통 약 0.4 · 고른 밤 0.25. IES 맑음 c 0.21도 k 0.23과 같은 값). 구름은 날씨 표(WX) 곧은 빛 비 그대로. 달이 비춘 하늘은 해 하늘 모형(skyOut — IES 일광 + CIE 하늘)을 달 높이로 × 대기 밖 달 ÷ 해(0.313 ÷ 127,500 lx)
  //   밤하늘 · 도시 불빛 = 하늘빛 등 자리에 고른 하늘(수평 lx, 창밖 풍경마다 · 날씨 표 ng배) + 해 진 뒤 남은 하늘빛(skyOut이 시민 박명까지 셈)
  //   가로등(위 도구 줄 단추를 켠 공간) = 창밖 빛: 켜면 해 자리를 가로등이 씀(창 면 lamp lx × 막대 세기 · 빛 색 셋 결정 #712 ④ — room3d.js NLCS). 그때 곧은 달빛은 창 면 몫만 하늘빛 등에 더함(그림자 드리우는 등이 하나뿐이라)
  //   단위는 낮과 같음(하늘빛 등 0.70 = 창 면 퍼진 빛 DREF lx · 햇빛 등 = SUN1 × lx) — 천 통과(원단표 · 창 투과 지도) · 여러 번 튄 빛 · 천 뒷빛 · 베란다가 모두 낮과 같은 식. 암막 틈 빛은 해 그림자 지도의 틈(커튼 위 · 아래 · 옆)과 통과몫(pass)으로만 — 새는 빛 판(room3d-light.js ltSpill)은 반사 지도에 안 찍히는 화면 판이라 겹쳐 세지 않음
  //  ② 눈 맞춤(nightEye) — 해가 진 뒤 방 불을 다 끄면 Ferwerda · Pattanaik · Shirley · Greenberg 1996(SIGGRAPH 96, 249~258쪽) 시각 적응 모형: 원뿔 문턱 식 4 · 막대 문턱 식 5(TVI, log cd/m²) ·
  //   세상 → 화면 배율 m = t(화면 적응) ÷ t(세상 적응)(식 3) · 막대 배율은 화면 쪽 원뿔 문턱으로(식 5 세상 · 식 4 화면) · 화면 휘도 = 원뿔 몫(색) + k × 막대 몫(식 6)
  //   k(박명시에서 막대가 빠지는 몫)와 막대 몫의 푸른 기운은 Durand · Dorsey 2000(Interactive Tone Mapping, EGWR — Ferwerda 모형 손질) 식 4 · 식 5: k = (σ − 0.25 Ls) ÷ (σ + Ls), σ 100 cd/m² · 막대 색 (1.05, 0.97, 1.27)(Hunt 1952 — 아주 어두울 때 흰색이 x 0.3 · y 0.3으로 보임)
  //   막대가 보는 밝기(scotopic) = Ward Larson · Rushmeier · Piatko 1997(IEEE TVCG 3(4)) 301쪽 식 13: Y × (1.33 × (1 + (Y + Z) ÷ X) − 1.68) — 화소마다(light3d.js 재질 고리) · 눈 배율은 달빛 색 하나로(sp)
  //   세상 적응 휘도 Lw = 흰 벽(반사율 rho 0.83 — 기준 방 벽 L* 92.8) 휘도 = 방 평균 조도(눈이 세는 빛 × mapp 1.95 × lx 585 — G 초안 '단위 맞춤') × rho ÷ π (Ferwerda 4.4절은 '보이는 가장 밝은 휘도의 절반')
  //   화면: 흰색 disp 300 cd/m²(요즘 태블릿 실내 — 160 이상이면 화면 문턱이 Weber 구간이라 결과가 같음) · 화면 적응 = 그 절반(Ferwerda 4.4절과 같은 규칙 — 논문은 80 ÷ 2 = 40). 화면 곡선(three.js Neutral)을 거꾸로 셈해 흰 벽이 m × Lw ÷ disp로 나오게
  //   해가 0°(해 짐)에서 −8°(시민 박명 지나)로 내려가는 동안 낮 눈 → 이 모형으로 로그로 섞음(adapt — 어둠에 눈이 익는 시간을 해 높이로, 짐작 ❓). 해가 떠 있거나 방 불을 하나라도 켜면 null — 지금과 같음
  //  값(❓ AI 짐작 — 실측 · 사장님 판정으로 고칠 자리): 밤하늘 city 0.10 · apt 0.05 · villa 0.02 · mount 0.003 lx · 가로등 창 면 3 lx · adapt · 달빛 색 = 4000 K 표 값. lx 585 = 앱 빛 1(G1 하늘빛 단위 — G2 지시서의 toLx와 같은 값)
  //  눈 고침(불 끈 뒤 시간 — Pattanaik · Tumblin · Yee · Greenberg 2000 'Time-Dependent Visual Adaptation for Fast Realistic Image Display', SIGGRAPH 4.1.2절): 위 Ferwerda 눈은 어둠에 다 익은 눈(막대세포 다 회복 — 20~30분). 불을 끈 직후는 막대세포가 방 불빛에 눌려 있다가 천천히 돌아옴:
  //   막대 반응 크기 B = 0.04 ÷ (0.04 + 막대 적응 휘도)(Hunt — 같은 논문 식 6, 불 켠 방에선 거의 0) · 회복은 색소 재생 시간 상수 τ 400초(같은 논문 '합의된 값' — 원뿔 110초는 방 불빛에선 원뿔이 거의 안 눌려 뺌)
  //   불 끈 뒤 t초 막대 몫 = B(t) ÷ B(다 익음), B(t) = Bd + (B0 − Bd) × e^(−t(1 + Ls ÷ 0.04) ÷ τ) — B0 = 불 켠 방(흰 벽 pre 40 cd/m², 거실 약 150 lx ❓)에 맞춘 눈 · Bd = 지금 어두운 방에 다 익은 눈
  //   원뿔 · 신경 쪽 적응은 0.1초 안(같은 논문 80 · 150 ms)이라 바로 맞춤 — 그래서 불 끈 직후엔 원뿔 문턱(약 0.2 cd/m²) 아래 달빛 방은 거의 검고, 창밖 불빛 · 가로등 자국만 보임
  //   tOff = 불 끈 뒤 시간(초). 12-12 밤 사장님 판정 '5분에서 지금(다 익음) 사이가 현실적'(속지 친 방 · 창으로 달 · 도시 빛이 드는 장면) → 600초(10분). null이면 다 익음(= 472 · 477번). 원뿔 · 막대 몫(nightA · nightB)과 화면 노출이 함께 따라감
  var NITE = { ks: { i0: Math.pow(10, -0.4 * 3.84) * 10.764, k: 0.25 }, moonCol: [1, 0.945, 0.871], glow: { city: 0.10, apt: 0.05, villa: 0.02, mount: 0.003 }, lamp: 3, adapt: [0, -8], tOff: 600, pre: 40, tauR: 400, eye: { rho: 0.83, mapp: 1.95, disp: 300, sig: 100, sunW: 0.3 /* 빛 장부 G2: 밤 눈이 세는 달 · 가로등 곧은 빛 무게 — 낮 sunW가 1이 되어도 밤은 전 값 그대로 */ }, tint: [1.05, 0.97, 1.27], lx: 585 };
  NITE.sp = (function (c) { c = c.map(function (v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); var X = 0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2], Y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], Z = 0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]; return 1.33 * (1 + (Y + Z) / X) - 1.68; })(NITE.moonCol);      // 달빛 막대 ÷ 원뿔 밝기(Larson 식 13 — 약 2.30)
  function moonOut(el, w, rz) {      // 보름달 바깥 빛(lx, skyOut과 같은 꼴) — 곧은 달빛 K&S 1991 · 달이 비춘 하늘 = 해 하늘 모형 × 달 ÷ 해. 달이 지평선 아래면 0
    if (!(el > 0)) return { dn: 0, dh: 0, vs: 0, vg: 0, vb: 0 };
    var R = Math.PI / 180, K = NITE.ks, sz = Math.sin((90 - el) * R), dn0 = K.i0 * Math.pow(10, -0.4 * K.k / Math.sqrt(1 - 0.96 * sz * sz)), s = skyOut(el, w, rz), s0 = skyOut(el, 0, rz), dn = s0.dn > 0 ? dn0 * s.dn / s0.dn : 0, f = K.i0 / 127500;
    return { dn: dn, dh: s.dh * f, vs: s.vs * f, vg: 0.2 * (s.dh * f + dn * Math.sin(el * R)) / 2, vb: s.dn > 0 ? s.vb * dn / s.dn : 0 };
  }
  function nightOut(p) {      // 밤 바깥 빛 { so 하늘 모형 꼴(lx) · cI · b 장부 재료(가로등이면 가로등 각) · el 달 높이 · lamp · sunG 햇빛 등 자리 · col 그 빛 색 · info 시험용 }
    var b = p.bounce, rz = b && b.rz, el = p.moon && p.moon.el != null ? +p.moon.el : -30, q;
    var tw = skyOut(p.skyEl != null ? p.skyEl : -30, p.wxv, rz), mo = moonOut(el, p.wxv, rz);      // 해 진 뒤 남은 하늘빛 · 보름달
    var G = (NITE.glow[p.scn] != null ? NITE.glow[p.scn] : NITE.glow.apt) * wxCol(p.wxv, 'ng');      // 밤하늘 · 도시 불빛(수평 lx, 고른 하늘 — 창 면은 그 절반 · 땅 되비침 0.2)
    var lamp = (p.nlPow || 0) > 0.002, cL = cl(p.lampCos != null ? p.lampCos : 1, 0, 1), bb = b;
    if (lamp && b) { bb = {}; for (q in b) bb[q] = b[q]; bb.cosI = cL; }
    var so = { dn: mo.dn, dh: tw.dh + mo.dh + G, vs: tw.vs + mo.vs + G / 2 + (lamp ? mo.vb : 0), vg: tw.vg + mo.vg + 0.1 * G, vb: lamp ? 0 : mo.vb };
    var cI = lamp ? cL : (b ? cl(b.cosI, 0, 1) : 0);
    return { so: so, cI: cI, b: bb, el: el, lamp: lamp, sunG: lamp ? SUN1 * NITE.lamp * p.nlPow * glzB(cL) : SUN1 * so.dn * glzB(b ? cI : 1), col: lamp ? (p.nlCol || [1, 1, 1]) : NITE.moonCol, info: { moonEl: el, moon: so.dn, glow: G, lamp: lamp ? NITE.lamp * p.nlPow : 0, dusk: tw.dh } };
  }
  function tvi(l, cone) {      // Ferwerda 1996 식 4(원뿔 cone) · 식 5(막대) — 적응 휘도 log10 l(cd/m²) → 문턱 log10
    return cone ? (l <= -2.6 ? -0.72 : l >= 1.9 ? l - 1.255 : Math.pow(0.249 * l + 0.65, 2.7) - 0.72) : (l <= -3.94 ? -2.86 : l >= -1.44 ? l - 0.395 : Math.pow(0.405 * l + 1.6, 2.18) - 2.86);
  }
  function ntInv(o) { o = cl(o, 0, 0.999); return o < 0.04 ? Math.sqrt(o / 6.25) : o < 0.76 ? o + 0.04 : 0.0576 / (1 - o) + 0.56; }      // three.js Neutral 화면 곡선(회색)을 거꾸로 — 화면에 o로 나오게 할 곡선 앞 값
  function rodT(Ls) {      // 눈 고침: 불 끈 뒤 tOff초 막대세포 감도 ÷ 다 익은 감도(0 ~ 1, Pattanaik 2000 — 위 설명)
    var t = NITE.tOff; if (t == null || !(t < Infinity)) return 1;
    var c = 0.04, Bd = c / (c + Ls), B0 = c / (c + NITE.pre * NITE.sp);
    return cl((Bd + (B0 - Bd) * Math.exp(-Math.max(0, t) * (1 + Ls / c) / NITE.tauR)) / Bd, 0, 1);
  }
  function nightEye(st) {      // 해 진 뒤 · 방 불 끔 눈 맞춤 { exp 화면 노출(낮 범위 lo ~ hi) · gain 빛에 곱할 몫(나머지 눈) · w 어둠에 맞춘 정도 0 ~ 1 · a 원뿔(색) 몫 · b 막대(회색) 몫 · info } — 해가 떠 있거나 방 불을 켜면 null
    if (!isNew(st) || st.onv > 0.02 || st.covev > 0.02 || !(st.isNight || (st.skyEl != null && st.skyEl < 0))) return null;
    var S = STD, N = NITE, E = N.eye, lg = Math.log10, L = Math.max(1e-12, (st.skyInt || 0) + E.sunW * (st.sunInt || 0));      /* 빛 장부 G2: 밤 무게 NITE.eye.sunW(0.3 그대로) */
    var t = cl((N.adapt[0] - (st.skyEl != null ? st.skyEl : -30)) / (N.adapt[0] - N.adapt[1]), 0, 1), w = t * t * (3 - 2 * t);
    var Lw = L * E.mapp * N.lx * E.rho / Math.PI, Ls = Lw * N.sp, tD = Math.pow(10, tvi(lg(E.disp / 2), 1));      // 세상 적응(흰 벽 cd/m² · 막대 scotopic cd/m²) · 화면 쪽 원뿔 문턱
    var mC = tD / Math.pow(10, tvi(lg(Lw), 1)), mR = tD / Math.pow(10, tvi(lg(Ls), 0)) * rodT(Ls), k = Math.max(0, (E.sig - 0.25 * Ls) / (E.sig + Ls)), q = mC + k * mR * N.sp;      // 식 3 · Durand · Dorsey 식 4
    var F = q * Lw / E.disp, eF = ntInv(F) * N.lx / Lw, eD = cl(S.dayK * Math.pow(L, -S.aS), S.lo, S.hi), e = Math.pow(eD, 1 - w) * Math.pow(eF, w), x = Math.min(e, S.hi);      // 흰 벽이 화면에 F(흰색 대비)로 — 낮 눈과 로그로 섞음
    return { exp: x, gain: e / x, w: w, a: mC / q, b: k * mR / q, info: { Lw: Lw, Ls: Ls, mC: mC, mR: mR, k: k, F: F, rodT: rodT(Ls), tOff: N.tOff } };
  }
  // 빛 장부 9b-2(문서 #1113 한계 1 · 2 · 결정 #752): 면광원 — 바닥 햇빛 자국 · 천 면. 장부 숫자 하나 = 그 면이 빛나 보이는 밝기 = 방에 뿜는 빛(나감 M, 하늘빛 등과 같은 단위 · 빛 판 세기 L = M ÷ π)
  //  자국 M = 바닥 반사율 × 방에 든 곧은 햇빛(햇빛 등) × sin(해 높이) × 곧게 지나는 몫(창 투과 지도 평균 dirT) — bounceSun의 F와 같은 빛을 자리에 둔 것(자국 넓이 × sin = 유리 넓이 × cos(창에 닿는 각))
  //  천 M = 천 밝기(sheerGlow — 유리 넓이당, 장부 cloth.sheerGlow 그대로)
  //  겹쳐 세기 빼기: 면광원을 켜면 반사 지도는 곧은 햇빛을 빼고 찍음(light3d.js updateBounceEnv) · 천 뒷빛은 원래 안 찍음 → 반사 지도에는 면광원 · 하늘빛 등이 밝힌 면의 되비침만(e × ρ̄ × 그 빛)
  //   방 전체 여러 번 튄 빛 T = (F + F1) ÷ (1 − ρ̄)(F = 자국 첫 되비침 · F1 = 천이 처음 뿜은 빛, 둘 다 방 겉넓이 평균) = (X + Fa) × (1 + e·ρ̄) → 하늘빛 등에 남길 몫 X = T ÷ (1 + e·ρ̄) − Fa
  //   Fa = 고른 면광원(많아야 AREA_N)이 처음 닿게 하는 빛의 방 평균 = Σ M × 넓이 ÷ 방 겉넓이. 넷을 넘거나 방 깊이를 넘어 잘린 자국 몫은 X에 남음(빛 양은 그대로)
  //  눈 맞춤(skyEye · sunEye)은 전과 같은 빛 양(sd · bnc)을 셈 — 면광원은 빛이 놓이는 자리만 바꿈. 방 불을 켠 밤(옛 길)은 끔
  var AREA_N = 4;
  function areaLights(p, b, S, M, e, night, Ms, T0) {      /* 481번: Ms = 창 앞 천이 하늘(밤엔 달 · 밤하늘)빛을 지나 뿜는 몫(유리 넓이당 — 480번 천 면 휘도 clothFace의 하늘 몫 × π) · T0 = 하늘빛 등에 든 창 하늘빛(skyG × pass) */
    var g = p.areaGeo, off = { on: false, list: null, x: 0, fa: 0, fs: 0 };
    Ms = Math.max(0, Ms || 0); T0 = Math.max(0, T0 || 0);
    if (!g || !g.list || !b || !(b.A > 0) || (night && ((p.onv || 0) > 0.02 || (p.covev || 0) > 0.02))) return off;
    var rm = cl(b.rm, 0, 0.9), Mp = cl(b.rf, 0, 1) * Math.max(0, S) * cl(g.sinE || 0, 0, 1) * cl(b.dirT, 0, 1), Mc = Math.max(0, M || 0), c = [], fa = 0;
    g.list.forEach(function (q, i) { var m = q.k === 'p' ? Mp : Mc + Ms; if (m > 0 && q.ar > 0) c.push({ i: i, k: q.k, L: m / Math.PI, f: m * q.ar, fs: q.k === 'p' ? 0 : Ms * q.ar }); });      /* 481번: 천 면 = 해 몫 Mc + 하늘빛 몫 Ms(전엔 해가 들 때만 켜져 북향 · 불 끈 밤엔 커튼 앞 바닥이 고른 빛만 받음 — 계산기의 0.5배) */
    c.sort(function (u, v) { return v.f - u.f; }); c = c.slice(0, AREA_N);
    var F = cl(b.rf, 0, 1) * Math.max(0, S) * Math.max(0, b.Ag) * cl(b.cosI, 0, 1) * cl(b.dirT, 0, 1) / b.A, F1 = Mc * Math.max(0, b.Ag) / b.A;
    var fs = 0; c.forEach(function (q) { fa += (q.f - q.fs) / b.A; fs += q.fs / b.A; }); fa = Math.min(fa, F + F1); fs = Math.min(fs, T0);      /* 481번: fs = 면광원이 된 하늘빛이 방에 처음 닿는 고른 몫(넓이 평균) — 하늘빛 등(T0)에서 그만큼 뺌(빛 총량 그대로, 창 쪽으로 몰림만) */
    return { on: true, list: c, fa: fa, fs: fs, x: Math.max(0, (F + F1) / (1 - rm) / (1 + e * rm) - fa) };
  }
  function ledger(p) {
    var night = !!p.isNight, outK = cl(p.out, 0, 1.0), nl = p.nlPow || 0;      /* 빛 장부 G: 받침 0.15 걷음 — 해 질 녘 빛은 하늘 모형(skyOut)이 해 높이에서 셈, outK는 기록만 */
    var NX = night ? nightOut(p) : null;      /* 빛 장부 밤: 밤 바깥 빛(보름달 · 밤하늘 · 가로등) — 아래 식은 낮과 같음 */
    var wxSun = p.wxSun != null ? p.wxSun : 1.0, so = NX ? NX.so : skyOut(p.skyEl != null ? p.skyEl : 40, p.wxv, p.bounce && p.bounce.rz), cI = NX ? NX.cI : (p.bounce ? cl(p.bounce.cosI, 0, 1) : 0), bb = NX ? NX.b : p.bounce;      // 빛 장부 G: 바깥 빛(lx) = 하늘 모형(해 높이 · 날씨 표 하나 · 창 방향) — 날씨는 여기서 한 번만. cI = cos(해가 창에 닿는 각). wxSun은 기록만
    var pass = cl(p.pass != null ? p.pass : 0.8, 0.0, 1.0), sunMul = cl(p.sunMul != null ? p.sunMul : 1.0, 0.0, 1.2);
    if (NX && NX.lamp) sunMul = 1;      /* 빛 장부 밤: 가로등 세기(nlPow)에 막대 · 창 · 짓기 몫이 이미 들어 있음 */
    var vk = verK(bb, NX ? NX.el : (p.skyEl != null ? p.skyEl : 40), p.wxv, cI);      /* 베란다(결정 대기 #84 ②): 없으면 모두 1 — 숫자 그대로 */
    var sunG = (NX ? NX.sunG : SUNU * so.dn * glzB(p.bounce ? cI : 1) /* 빛 장부 G2: 낮 햇빛 크기 SUNU(밤은 nightOut의 SUN1 그대로) */) * vk.o, skyG = 0.70 * (so.vs * vk.s + so.vg * vk.g) / DREF;      /* 베란다: 햇빛 등 × 바깥 샷시 유리(가림은 해 그림자 지도가 그림) · 하늘빛 등 = 창 면 하늘 · 땅 빛 가운데 베란다를 지나 남는 몫 */      // 빛 장부 G1: 햇빛 등 = 유리 안 곧은 햇빛 × SUN1 · 하늘빛 등 = 0.70 × 창 면 퍼진 빛 ÷ 기준(전 2.35 × wxSun × outK · 0.70 × outK × wxSky — 날씨를 두 번 곱했음)
    var eI = exposureTable({ isNight: night, isCloudy: p.wxv >= 1.1, skyEl: p.skyEl, onv: p.onv, covev: p.covev }).envInt, bnc = bounceSun(bb, sunG * sunMul * vk.fs, eI), shM = sheerGlow(bb, sunG * sunMul * vk.fs), sd = sheerRoom(bb, shM, eI), back = (skyG + sunG * sunMul * vk.fs * cl(bb ? bb.cosI : 0, 0, 1)) / 0.70, backSun = !(skyG > 0) ? 1 : back * 0.70 / skyG, backV = NX ? back : (skyG + sunG * (SUN1 / SUNU) * sunMul * vk.fs * cl(bb ? bb.cosI : 0, 0, 1)) / 0.70, clothLum = (sunG * sunMul * vk.fs * cl(bb ? bb.cosI : 0, 0, 1) + skyG * MAPP / ROOM * GLZD) / Math.PI * cl(bb && bb.drr != null ? bb.drr : 1, 0, 1), clothFace = (sunG * sunMul * vk.fs * cl(bb ? bb.cosI : 0, 0, 1) + skyG * MAPP / ROOM * GLZD) / Math.PI * cl(bb ? bb.dif || 0 : 0, 0, 1), clothBeamK = (function (a, q) { return a + q > 0 ? a / (a + q) : 0; })(sunG * sunMul * vk.fs * cl(bb ? bb.cosI : 0, 0, 1), skyG * MAPP / ROOM * GLZD);      /* 천 고침: clothFace = 유리 자리 평균 천 면 휘도(천 뒤에 닿는 빛 ÷ π × 천이 퍼뜨리는 몫 ② 유리 평균 — 눈 맞춤이 읽음) · clothLum = 천 뒤(유리 안 — 겉지 뒤에 속지를 쳤으면 속지를 지난 몫 drr)에 닿는 빛 ÷ π — 곧은 해(달 · 가로등) × cos(창에 닿는 각) + 창 면 하늘 · 땅 빛(skyG × MAPP ÷ ROOM = 창 면 퍼진 빛 lx × SUNU — G2 단위 맞춤과 같은 셈) × 유리 · 방충망이 퍼진 빛을 지나게 하는 몫 GLZD. 천 면 휘도 = 그 원단 ② × clothLum(얇은 천이 지난 빛을 고르게 퍼뜨림 — 기준 방 계산기 '천뿜음 ÷ π'와 같은 식) */      /* 빛 장부 G2: back · backSun은 식 그대로(햇빛 몫이 SUNU로 커짐 — 천 화면 밝기가 천 밝기 M · 천이 방에 뿜는 빛 sd와 같은 단위로 함께 커짐: 천 ÷ 옆벽 비가 G1 그대로). backV = 눈 맞춤을 안 타는 화면 판(room3d-light.js 새는 빛 판 · 블라인드 날개 띠)이 읽는 G2 전 크기 — 판은 G2로 안 바뀜 */      /* 빛 장부 F: back = 유리에 닿아 천을 비추는 빛(하늘 + 해가 드는 몫 × cos(창에 닿는 각) · 날씨 — 하늘빛 등 0.70 = 1, 해가 안 드는 맑은 날은 옛 outK와 같음) · backSun = back ÷ 하늘 몫(해가 안 들면 1) */      /* 빛 장부 E: shM 속지 천 밝기 · sd 속지가 방에 뿜는 빛(하늘빛 등에 더함 — 식은 sheerRoom) */      // 빛 장부 D1: 여러 번 튄 햇빛(방 전체에 고른 빛 — 하늘빛 등에 더함). 반사 지도에 든 몫은 뺌(bounceSun)      // 유리 바깥 해 · 하늘(앱 단위, 456번 · 440번 식) — outK: 바깥 밝기(해 높이 · 날씨, 받침 0.15)
    var AR = areaLights(p, bb, sunG * sunMul * vk.fs, shM, eI, night, skyG * MAPP / ROOM * GLZD * cl(bb ? bb.dif || 0 : 0, 0, 1), skyG * pass), skyX = AR.on ? AR.x : sd + bnc;      /* 481번: 천 면 하늘빛 몫 = 창 면 하늘 · 땅 빛(480번 clothLum의 하늘 몫 × π) × 천이 퍼뜨리는 몫 ②(창 투과 지도 평균 — 걷힌 자리는 0) */      /* 빛 장부 9b-2: 면광원을 켜면 하늘빛 등에는 여러 번 튄 빛 가운데 면광원 · 반사 지도가 못 센 몫만(식은 위 areaLights) */
    return {
      toLx: 1 / SUNU, toCd: 1, still: !!p.still, night: night,      // still: 멈춘 그림 표시만(빛 장부 H — 식은 실시간과 같음)
      glass: { sun: sunG, sky: skyG, night: NX ? NX.info : null, outK: outK, wxSun: wxSun, lx: so, glz: { b: glzB(cI), d: GLZD }, sunIn: p.sunIn != null ? p.sunIn : null, sunOcc: p.sunOcc != null ? p.sunOcc : null, street: night ? nl : 0, ver: vk.on ? vk : null /* 베란다: 남는 몫 s · g · o · fs */ },      // 유리에 닿은 빛: 해 조도 · 하늘 조도(lx 자리) · 해가 창에 드는 몫(sunIn) · 맞은편 건물 가림(sunOcc) · 밤 창밖 불빛
      cloth: { pass: pass, sheerDiff: sd, sheerGlow: shM, back: back, backSun: backSun, backV: backV, lum: clothLum, face: clothFace, beamK: clothBeamK, now: p.cloth || null },      /* 천 고침: lum = 천 뒤에 닿는 빛 ÷ π(겉지 · 롤 · 콤비 천 면 휘도 = 원단 ② × lum — light3d.js uClothLum) */      /* 빛 장부 E: sheerDiff = 속지가 방에 뿜는 빛(원단표 ②) · sheerGlow = 속지 천 밝기(장부 숫자 하나) */      // 천 성질: 하늘빛이 천을 지나는 몫(pass) · 속지가 퍼뜨린 햇빛(sheerDiff) · 천 표 '지금 값'(room3d-light.js ltCloth — 두 곳 값을 합치지 않고 나란히)
      room: {      // 방에 든 빛(lx 자리)
        sun: sunG * sunMul,      // 곧은 햇빛(햇빛 등) — sunMul = 짓기 움직임 × 해가 창에 드는 몫 × 건물 가림(room3d-light.js)
        sky: skyG * pass - (AR.on ? AR.fs : 0) + skyX, diffAll: skyG * pass + sd + bnc, areaOn: AR.on, areas: AR.list, areaFa: AR.fa,      /* 빛 장부 9b-2: sky = 하늘빛 등(면광원을 켜면 남은 몫 X) · diffAll = 방의 퍼진 빛 전부(전 sky — 가구 밑 판 몫) · areas = 고른 면광원 { i 자리 번호 · k p 자국 · c 천 · L 빛 판 세기 · f 빛 양 } · areaFa = 면광원이 처음 닿게 하는 빛의 방 평균 */      /* 빛 장부 G: 하늘빛 등 skyG(하늘 모형) */      /* 빛 장부 E: sd는 이미 해 · 날씨를 셈(sunG) */      // 빛 장부 D1: + 여러 번 튄 햇빛(bnc)      // 퍼진 빛(하늘빛 등) = 천을 지난 하늘빛 + 속지가 퍼뜨린 햇빛 — 빛 장부 H: 멈춘 그림 옛 식(0.34 + 0.36 × 통과, 0.34가 늘 남음)을 걷음
        skyEye: skyG * pass + sd, nightCol: NX ? NX.col : null,      /* 빛 장부 G: 하늘빛 등 skyG(하늘 모형) */      /* 빛 장부 F(결정 #754): 눈이 세는 퍼진 빛 = 천을 지난 하늘빛 + 천이 뿜는 햇빛(sky 칸에서 여러 번 튄 햇빛 bnc만 뺀 것 — bnc는 sunEye 칸) — 천이 방에 뿜는 빛이 장부에 들어와 그림과 장부가 같은 빛을 셈 */      /* 빛 장부 E: sky 칸과 같은 sd */      // 빛 장부 C(결정 #749): 눈 맞춤이 세는 퍼진 빛 = 다 걷었을 때 하늘빛(440번) + 속지가 퍼뜨린 햇빛(sky 칸과 같은 몫 — 그림이 방 전체에 퍼뜨림). 하늘빛을 천을 지난 값(sky)으로 바꾸는 것은 천이 방에 뿜는 빛을 장부가 셀 때(F) — 지금 바꾸면 겉지 · 롤 · 진한 속지를 친 쪽이 더 밝아 보임(설계 시험)
        bounce: bnc,      // 빛 장부 D1: 여러 번 튄 햇빛(sky · sunEye에 이미 들어 있음 — 따로 더하지 말 것, 시험 · 대조용)
        sunEye: night ? bnc : bounceAll(bb, sunG * sunMul * vk.fs, eI), eyeOpen: night ? null : skyG + bounceAll(bb ? Object.assign({}, bb, { dirT: 1 }) : bb, sunG * sunMul * vk.fs, eI),      /* 482번: eyeOpen = 커튼 · 블라인드를 다 걷었을 때 눈이 세는 빛(하늘빛 그대로 + 곧게 다 든 햇빛이 퍼진 몫) — 눈 맞춤 부분 순응 기준 */      /* 빛 장부 G2: 낮 눈이 세는 햇빛 = 방에 퍼진 햇빛 전부(여러 번 튄 몫 bnc + 반사 지도가 나르는 바닥 자국 첫 되비침 — 전에는 bnc만 세어 해가 커지면 해 드는 방의 눈이 덜 닫힘). 무게 sunW 1. 밤은 bnc 그대로(밤 눈 그대로) */      // 빛 장부 D1: 눈이 세는 햇빛 = 여러 번 튄 햇빛(하늘빛 등에 더한 것과 같은 숫자 — C가 정한 자리, 무게는 눈 상수 sunW 0.3 그대로). 빛 장부 C 때 설명: 눈 맞춤이 세는 햇빛 = 방 전체로 퍼져 그려지는 햇빛 몫 — 지금 그림은 곧은 햇빛을 바닥 · 벽 자국으로만 그리므로 0(전에는 햇빛 등 그대로를 세어 해 드는 방이 해 안 드는 방보다 어둡게 보였음 — 문서 #1108 가 · 다). 여러 번 튄 햇빛(D, 분할 광속식)이 그림과 함께 채움
        street: night && nl > 0.01 ? 0.78 * nl : 0,      // 밤: 창밖 불빛이 햇빛 등 자리로
        streetSky: night ? nl * 0.11 : 0      // 밤: 같은 불빛이 하늘빛 등에 보태는 몫
      }
    };
  }

  global.RedamLight = {
    kelvinHex: kelvinHex,
    kelvinRgb: kelvinRgb,
    computeExposure: computeExposure,
    lampLevels: lampLevels,
    eyeExposure: eyeExposure,
    ledger: ledger,      // 빛 장부(빛 장부 A)
    wx: wxCol,      // 빛 장부 G: 날씨 표 하나의 화면 칸(room3d-light.js)
    ver: VER,      // 베란다: 모양 값(room3d.js verHp가 전창 턱 hp · 반창 허리 벽 hh를, room3d-build.js · room3d-light.js가 베란다 천장 더함 hb를 읽음 — 그림과 장부가 같은 값)
    verK: verK,      // 베란다: 남는 몫 셈(시험 도구가 읽음)
    sky: skyOut,      // 빛 장부 G: 하늘 모형(시험 도구가 읽음)
    fabric: FABRIC,      // 원단표 하나(빛 장부 D1)
    night: NITE,      /* 빛 장부 밤: 밤 바깥 빛 · 눈 값(light3d.js 색 빠짐 · 시험 도구가 읽음) */
    std: STD      // 밝기 기준 값(시험 도구가 후보를 바꿔 끼워 잼)
  };
})(typeof window !== 'undefined' ? window : globalThis);
