(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['color-core.js']='20261466';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// color-core.js — 색 핵심 (문서 #1021 코드 정리 2단계 · AI 할 일 #274)
//  색 바꾸기(화면 색 #hex · sRGB ↔ Lab, D65)와 색 거리(CIEDE2000 · 단순 거리)를 이 한 곳에서만 셈합니다.
//  다른 파일은 공식을 따로 갖지 않고 window.RedamColor를 부릅니다(새 공식 금지 — 문서 #1021 '다시 누더기가 안 되게').
//  숫자는 표준 sRGB(IEC 61966-2-1) · D65 값을 그대로 씀 — 입체 방(room3d) · 재질(mat3d)이 쓰던 것과 같음.
(function (global) {
  'use strict';
  var XN = 0.95047, ZN = 1.08883, EPS = 0.008856, KAP = 7.787;
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  // 화면 값(0~1) ↔ 빛의 양(선형)
  function toLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function toSrgb(c) { return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  function isHex(h) { return typeof h === 'string' && /^#?[0-9a-f]{6}$/i.test(h.trim()); }
  function hexToRgb(h) {      // '#rrggbb' → [r, g, b] (0~255) · 아니면 null
    if (!isHex(h)) return null;
    var n = parseInt(h.trim().replace('#', ''), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function f(t) { return t > EPS ? Math.cbrt(t) : KAP * t + 16 / 116; }
  function fi(t) { var t3 = t * t * t; return t3 > EPS ? t3 : (t - 16 / 116) / KAP; }
  // 선형 RGB(0~1) → Lab { L, a, b }
  function linToLab(r, g, b) {
    var X = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / XN;
    var Y = (r * 0.2126729 + g * 0.7151522 + b * 0.0721750);
    var Z = (r * 0.0193339 + g * 0.1191920 + b * 0.9503041) / ZN;
    var fx = f(X), fy = f(Y), fz = f(Z);
    return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
  }
  // 화면 RGB(0~255) → Lab
  function rgbToLab(r, g, b) { return linToLab(toLin(r / 255), toLin(g / 255), toLin(b / 255)); }
  function hexToLab(h) { var c = hexToRgb(h); return c ? rgbToLab(c[0], c[1], c[2]) : null; }
  // Lab → 선형 RGB(0~1, 화면 밖이면 0 밑 · 1 위도 그대로)
  function labToLin(L, a, b) {
    var fy = (L + 16) / 116, fx = a / 500 + fy, fz = fy - b / 200;
    var X = fi(fx) * XN, Y = fi(fy), Z = fi(fz) * ZN;
    return [X * 3.2404542 + Y * -1.5371385 + Z * -0.4985314, X * -0.9692660 + Y * 1.8760108 + Z * 0.0415560, X * 0.0556434 + Y * -0.2040259 + Z * 1.0572252];
  }
  // Lab → 화면 RGB(0~255 정수, 화면 밖은 잘라 냄)
  function labToRgb(L, a, b) { return labToLin(L, a, b).map(function (x) { return Math.max(0, Math.min(255, Math.round(toSrgb(x) * 255))); }); }
  function labToHex(L, a, b) { return '#' + labToRgb(L, a, b).map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
  // 선형 RGB(0~1) → '#rrggbb'
  function linToHex(r, g, b) { return '#' + [r, g, b].map(function (v) { var n = Math.round(clamp(toSrgb(clamp(v, 0, 1)), 0, 1) * 255); return (n < 16 ? '0' : '') + n.toString(16); }).join(''); }
  // 색 거리 — 단순(ΔE76)과 CIEDE2000(102번 · 394번부터 추천 · 비교는 모두 이것)
  function de76(p, q) { return Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b); }
  function de2000(x, y) {
    var rad = Math.PI / 180, p7 = function (v) { return Math.pow(v, 7); }, P25 = p7(25);
    var C1 = Math.hypot(x.a, x.b), C2 = Math.hypot(y.a, y.b), Cm = (C1 + C2) / 2;
    var G = 0.5 * (1 - Math.sqrt(p7(Cm) / (p7(Cm) + P25)));
    var a1 = x.a * (1 + G), a2 = y.a * (1 + G);
    var c1 = Math.hypot(a1, x.b), c2 = Math.hypot(a2, y.b);
    var hOf = function (b, a) { return (b === 0 && a === 0) ? 0 : (Math.atan2(b, a) / rad + 360) % 360; };
    var h1 = hOf(x.b, a1), h2 = hOf(y.b, a2);
    var dL = y.L - x.L, dC = c2 - c1;
    var dh = 0;
    if (c1 * c2 !== 0) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
    var dH = 2 * Math.sqrt(c1 * c2) * Math.sin(dh / 2 * rad);
    var Lm = (x.L + y.L) / 2, cm = (c1 + c2) / 2;
    var hm = h1 + h2;
    if (c1 * c2 !== 0) hm = Math.abs(h1 - h2) > 180 ? (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2 : (h1 + h2) / 2;
    var Tt = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.20 * Math.cos((4 * hm - 63) * rad);
    var Sl = 1 + 0.015 * (Lm - 50) * (Lm - 50) / Math.sqrt(20 + (Lm - 50) * (Lm - 50));
    var Sc = 1 + 0.045 * cm, Sh = 1 + 0.015 * cm * Tt;
    var Rt = -2 * Math.sqrt(p7(cm) / (p7(cm) + P25)) * Math.sin(60 * Math.exp(-Math.pow((hm - 275) / 25, 2)) * rad);
    return Math.sqrt(Math.pow(dL / Sl, 2) + Math.pow(dC / Sc, 2) + Math.pow(dH / Sh, 2) + Rt * (dC / Sc) * (dH / Sh));
  }
  global.RedamColor = {
    toLin: toLin, toSrgb: toSrgb, isHex: isHex, hexToRgb: hexToRgb,
    linToLab: linToLab, rgbToLab: rgbToLab, hexToLab: hexToLab,
    labToLin: labToLin, labToRgb: labToRgb, labToHex: labToHex, linToHex: linToHex,
    de76: de76, de2000: de2000
  };
})(typeof window !== 'undefined' ? window : globalThis);
