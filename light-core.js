(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['light-core.js']='20261490';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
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
  //   햇빛에 맞춘 눈 = dayK × (하늘빛 + sunW × 햇빛)^(−aS) × (유리 넓이 ÷ 바닥 넓이 ÷ 0.4)^(−aW)
  //    빛 장부 C(결정 #749): 입체 방은 하늘빛 · 햇빛 자리에 빛 장부의 눈 칸(room.skyEye · room.sunEye)을 넣음 — 장부 빛 가운데 그림이 방 전체에 퍼뜨려 그리는 빛만 셈(곧은 햇빛 자국은 셈에서 뺌).
  //   조명에 맞춘 눈 = lampK × (조명 양)^(−aL)   — 조명 양 = 밝기 × (천장등 + coveShare × 간접등)
  //  → 둘 다 있으면 빛이 더해져 늘 한쪽만일 때보다 밝음. 밤에 불을 끄면 옛 밤 노출(많이 어둡게).
  //  값은 덕소 주방(남 · 북) · 아이방을 낮 · 흐림 · 불 켬 · 밤으로 재어 맞춤(정리_작업/밝기_기준재기.mjs).
  //  on이 false면 옮기기 전(426번)과 똑같음. 멈춘 그림(최종 제안 · 상담 마무리)도 모두 새 기준 — 빛 조건 없는 멈춘 그림의 옛 고정 노출(1.02)은 빛 장부 H에서 걷음.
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
    // 빛 장부 H: 멈춘 그림(quick)의 고정 노출(방 1.02 · 창밖 1.00 · 반사 0.92)을 걷음 — 멈춘 그림도 아래 표 + 눈 식(eyeExposure)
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

  // 빛 장부(빛 장부 A · 결정 #747 ① · 문서 #1108 '세울 틀'): 창으로 든 빛의 양을 한 벌로 셈 — 입체 방의 햇빛 등 · 하늘빛 등 · 눈 맞춤은 이 장부만 읽음(light3d.js syncLights).
  //  세 칸: 유리에 닿은 빛(glass) → 천 성질(cloth) → 방에 든 빛(room). 멈춘 그림(최종 제안 · 상담 마무리)도 같은 식 — still은 표시만(빛 장부 H).
  //  이번(A)은 light3d.js에 있던 식을 숫자 하나 다르지 않게 옮겨 담기만 함(화면 그대로) — 값을 바로잡는 것은 뒤 번호(C 눈 맞춤 · D 천 · F 천 밝기 · G 날씨).
  //  단위: 칸은 조도(lx — 해 · 하늘 · 방에 든 빛) · 휘도(cd/m² — 천 · 창 면) 자리지만 값은 아직 앱 단위(햇빛 등 · 하늘빛 등 세기).
  //   toLx · toCd = 앱 단위 → lx · cd/m² 환산 칸(지금 1 — 값 출처 표가 오면 채움). 날씨는 아직 해(wxSun) · 하늘(wxSky) 두 곳 — 한 표로 묶는 것은 G.
  //  p: syncLights 값 그대로 { isNight, out, wxv, wxSun, sunMul, sunIn, sunOcc, pass, sheerDiff, still, nlPow, cloth }
  function ledger(p) {
    var night = !!p.isNight, outK = cl(p.out, 0.15, 1.0), nl = p.nlPow || 0;
    var wxSun = p.wxSun != null ? p.wxSun : 1.0, wxSky = p.wxv <= 1 ? 1 - 0.18 * p.wxv : 0.82 - 0.24 * (p.wxv - 1);      // 날씨 배수: 해(맑음 1 → 흐림 0, room3d-light.js wxSunF) · 하늘(맑음 1 → 흐림 0.58)
    var pass = cl(p.pass != null ? p.pass : 0.8, 0.0, 1.0), sd = p.sheerDiff || 0, sunMul = cl(p.sunMul != null ? p.sunMul : 1.0, 0.0, 1.2);
    var sunG = 2.35 * wxSun * outK, skyG = 0.70 * outK * wxSky;      // 유리 바깥 해 · 하늘(앱 단위, 456번 · 440번 식) — outK: 바깥 밝기(해 높이 · 날씨, 받침 0.15)
    return {
      toLx: 1, toCd: 1, still: !!p.still, night: night,      // still: 멈춘 그림 표시만(빛 장부 H — 식은 실시간과 같음)
      glass: { sun: night ? 0 : sunG, sky: night ? 0 : skyG, outK: outK, wxSun: wxSun, wxSky: wxSky, sunIn: p.sunIn != null ? p.sunIn : null, sunOcc: p.sunOcc != null ? p.sunOcc : null, street: night ? nl : 0 },      // 유리에 닿은 빛: 해 조도 · 하늘 조도(lx 자리) · 해가 창에 드는 몫(sunIn) · 맞은편 건물 가림(sunOcc) · 밤 창밖 불빛
      cloth: { pass: pass, sheerDiff: sd, now: p.cloth || null },      // 천 성질: 하늘빛이 천을 지나는 몫(pass) · 속지가 퍼뜨린 햇빛(sheerDiff) · 천 표 '지금 값'(room3d-light.js ltCloth — 두 곳 값을 합치지 않고 나란히)
      room: {      // 방에 든 빛(lx 자리)
        sun: night ? 0 : sunG * sunMul,      // 곧은 햇빛(햇빛 등) — sunMul = 짓기 움직임 × 해가 창에 드는 몫 × 건물 가림(room3d-light.js)
        sky: night ? 0 : (0.70 * pass + sd) * outK * wxSky,      // 퍼진 빛(하늘빛 등) = 천을 지난 하늘빛 + 속지가 퍼뜨린 햇빛 — 빛 장부 H: 멈춘 그림 옛 식(0.34 + 0.36 × 통과, 0.34가 늘 남음)을 걷음
        skyEye: night ? 0 : skyG + sd * outK * wxSky,      // 빛 장부 C(결정 #749): 눈 맞춤이 세는 퍼진 빛 = 다 걷었을 때 하늘빛(440번) + 속지가 퍼뜨린 햇빛(sky 칸과 같은 몫 — 그림이 방 전체에 퍼뜨림). 하늘빛을 천을 지난 값(sky)으로 바꾸는 것은 천이 방에 뿜는 빛을 장부가 셀 때(F) — 지금 바꾸면 겉지 · 롤 · 진한 속지를 친 쪽이 더 밝아 보임(설계 시험)
        sunEye: 0,      // 빛 장부 C: 눈 맞춤이 세는 햇빛 = 방 전체로 퍼져 그려지는 햇빛 몫 — 지금 그림은 곧은 햇빛을 바닥 · 벽 자국으로만 그리므로 0(전에는 햇빛 등 그대로를 세어 해 드는 방이 해 안 드는 방보다 어둡게 보였음 — 문서 #1108 가 · 다). 여러 번 튄 햇빛(D, 분할 광속식)이 그림과 함께 채움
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
    std: STD      // 밝기 기준 값(시험 도구가 후보를 바꿔 끼워 잼)
  };
})(typeof window !== 'undefined' ? window : globalThis);
