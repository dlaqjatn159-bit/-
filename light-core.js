(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['light-core.js']='20261460';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// light-core.js — 빛 핵심 (문서 #1021 코드 정리 2단계 · 문서 #1030 · AI 할 일 #274)
//  빛 색(색온도 → 색)과 밝기 맞춤(노출)을 이 한 곳에서만 정합니다.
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
  //   햇빛에 맞춘 눈 = dayK × (하늘빛 + sunW × 햇빛)^(−aS) × (유리 넓이 ÷ 바닥 넓이 ÷ 0.4)^(−aW)
  //   조명에 맞춘 눈 = lampK × (조명 양)^(−aL)   — 조명 양 = 밝기 × (천장등 + coveShare × 간접등)
  //  → 둘 다 있으면 빛이 더해져 늘 한쪽만일 때보다 밝음. 밤에 불을 끄면 옛 밤 노출(많이 어둡게).
  //  값은 덕소 주방(남 · 북) · 아이방을 낮 · 흐림 · 불 켬 · 밤으로 재어 맞춤(정리_작업/밝기_기준재기.mjs).
  //  on이 false면 옮기기 전(426번)과 똑같음. 멈춘 그림 중 빛 조건이 있는 '밤에는' 두 장도 새 기준(12-09), 빛 조건 없는 멈춘 그림(quick)은 옛 고정 노출.
  //  재 본 결과(잰 색: 주방 벽 69 · 아이방 벽 91 · 바닥 41) — 낮 불 끔 주방 49 · 북향 47 · 아이방 79 / 흐림 45 · 71 / 낮 천장등 63 · 90 / 밤 천장등 60 · 84 (바닥 28~43)
  var STD = {      // 12-09 6차 재기 값(6b) — 사장님 사진 판정 전
    on: true,
    lampMul: 1.0,                                       // 조명 세기 배수(낮 · 밤 같음, 밝기 막대 br가 곱해짐)
    lampHemi: 2.0, coveHemi: 0.6,                       // 천장등 · 간접등이 방 전체에 퍼뜨리는 빛
    ceilDir: 0.3, coveGlow: 1.22,                       // 천장등 곧은 빛(약하게 — 바닥만 밝아지지 않게) · 간접등 띠 빛
    lampGround: 0.75,                                   // 조명이 벽 · 바닥에서 되비쳐 아래에서 올라오는 빛(조명 색 × 이만큼)
    dayK: 1.9, aS: 0.5, sunW: 0.3, aW: 0,               // 햇빛에 맞춘 눈
    lampK: 1.25, aL: 0.3, coveShare: 0, mixP: 1.4,      // 조명에 맞춘 눈 · 둘이 더해질 때 — 간접등은 눈이 안 맞추고 그대로 더해짐(12-09 사장님, 커튼박스 위가 날아가도 실제와 같음)
    lo: 0.8, hi: 6,
    skyTint: '#fbede0', skyMix: 0.8, skyMixCloudy: 0.55      // 낮 하늘빛 색 = 벽 색에 이 색을 이만큼 섞음 — 창밖 하늘 반사광의 푸른 기를 덜어 벽이 잰 색에 가깝게(결정 대기 #80, 12-09 · 426번은 '#eef4fc' 0.48)
  };
  function isNew(st) { return STD.on && !st.quick; }      // 멈춘 그림('밤에는' 조명 그림 두 장)도 새 기준(12-09 결정 대기 #79 · 사장님 "예, 새 밝기로")

  // 조명 세기: { dayHemi(낮에 하늘빛에 더할 조명 퍼짐), nightHemi(밤 퍼짐), dir(천장등 곧은 빛), cove(간접등 띠), ground(되비침 · 옛 방식 null) }
  //  st: { isNight, onv, covev, br, still, quick }
  function lampLevels(st) {
    var onv = st.onv || 0, cov = st.covev || 0, br = st.br != null ? st.br : 1;
    if (!isNew(st)) {      // 426번 그대로: 낮에는 조명을 일부러 약하게
      var n = !!st.isNight;
      return { dayHemi: 0, nightHemi: onv * 0.56 * br + cov * 0.22 * br, dir: onv * br * (n ? 1.65 : 0.68), cove: cov * br * (n ? 1.22 : 0.55), ground: null };
    }
    var m = STD.lampMul * br, h = (onv * STD.lampHemi + cov * STD.coveHemi) * m;
    return { dayHemi: h, nightHemi: h, dir: onv * STD.ceilDir * m, cove: cov * STD.coveGlow * m, ground: STD.lampGround };
  }

  // 눈 맞춤 두 갈래 — st: { isNight, skyInt(낮 하늘빛 세기), sunInt(낮 햇빛 세기), winRatio, onv, covev, br }
  function eyeExposure(st) {
    var S = STD, br = st.br != null ? st.br : 1, eDay = Infinity, eLamp = Infinity;
    if (!st.isNight) {
      var day = Math.max(0.02, (st.skyInt || 0) + S.sunW * (st.sunInt || 0));
      var wr = st.winRatio > 0 ? st.winRatio : 0.33;
      eDay = S.dayK * Math.pow(day, -S.aS) * Math.pow(wr / 0.4, -S.aW);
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
    if (isNew(st)) { var x = eyeExposure(st); if (x != null) e.roomExp = x; }
    return e;
  }
  function exposureTable(st) {
    if (st.quick) return { roomExp: 1.02, outExp: 1.00, envInt: 0.92 };
    if (st.isNight) {
      var lit = (st.onv > 0.02 || st.covev > 0.02);
      var nl = cl(st.nlPow || 0, 0, 1.5);
      return {
        roomExp: lit ? 1.06 : 1.00,
        outExp: lit ? 0.96 : 0.94,
        envInt: lit ? 0.88 : cl(0.42 + nl * 0.14, 0.38, 0.62)
      };
    }
    var isSunset = st.skyEl != null && st.skyEl < 14;
    if (st.isCloudy) return { roomExp: 1.04, outExp: 0.98, envInt: 1.00 };
    if (isSunset) return { roomExp: 1.04, outExp: 0.96, envInt: 0.98 };
    return { roomExp: 1.04, outExp: 1.00, envInt: 1.18 };
  }

  global.RedamLight = {
    kelvinHex: kelvinHex,
    kelvinRgb: kelvinRgb,
    computeExposure: computeExposure,
    lampLevels: lampLevels,
    eyeExposure: eyeExposure,
    std: STD      // 밝기 기준 값(시험 도구가 후보를 바꿔 끼워 잼)
  };
})(typeof window !== 'undefined' ? window : globalThis);
