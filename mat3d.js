(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['mat3d.js']='20261532';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// mat3d.js — 입체 방 통합 실내 재질 공장 (425번 · 문서 #1014 1단계)
//  천(겉지·속지·롤·콤비·우드·알루) · 벽/천장 · 바닥 · 가구/가전 · 건축 부자재 5종을 종류별 한 곳에서 생성한다.
//  천 재질은 MeshPhysicalMaterial 표준 sheen(원단 실측 MEASURED / f.optics 연동) + ΔE≈0 선형 밉맵 타일 + 418번 속지 광학 투과를 통합한다.
(function (global) {
  'use strict';

  function cl(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function hxOk(h) { return typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h.trim()); }
  // 색 바꾸기는 색 핵심(color-core.js)에서 — 정리 2단계(AI 할 일 #274). 여기 이름은 이 파일 안 부르는 곳(26곳)을 그대로 두려는 짧은 다리
  var RC = global.RedamColor;
  function s2l(c) { return RC.toLin(c); }
  function l2s(c) { return RC.toSrgb(cl(c, 0, 1)); }
  function hx2srgb(h) { var s = hxOk(h) ? h.trim() : '#D8D2C8'; return [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255]; }
  function hx2lin(h) { var s = hx2srgb(h); return [s2l(s[0]), s2l(s[1]), s2l(s[2])]; }
  function lin2hx(r, g, b) { return RC.linToHex(r, g, b); }
  function lin2lab(r, g, b) { var o = RC.linToLab(r, g, b); return [o.L, o.a, o.b]; }
  function dE76(a, b) { return RC.de76({ L: a[0], a: a[1], b: a[2] }, { L: b[0], a: b[1], b: b[2] }); }
  function seedOfStr(str) {
    var h = 2166136261, s = String(str || 'redam'), i;
    for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0) % 99991 + 17;
  }

  // 12-08 원통 플래시 실측 광택 4수치 확정표 (403·425번)
  var MEASURED = {
    '코아_풀달': { measured: true, measuredDate: '2026-12-08', specScore: 0, bandDeg: 90, velvetScore: 25, anisotropy: 0.0, weaveContrast: 24 },
    '로아_트리플': { measured: true, measuredDate: '2026-12-08', specScore: 18, bandDeg: 45, velvetScore: 0, anisotropy: 0.90, weaveContrast: 37 },
    '데미안_블랑암막__70%_': { measured: true, measuredDate: '2026-12-08', specScore: 94, bandDeg: 22, velvetScore: 0, anisotropy: 0.95, weaveContrast: 31 },
    '데미안_보브': { measured: true, measuredDate: '2026-12-08', specScore: 0, bandDeg: 90, velvetScore: 92, anisotropy: 0.0, weaveContrast: 8 },
    '코아_루피': { measured: true, measuredDate: '2026-12-08', specScore: 3, bandDeg: 90, velvetScore: 4, anisotropy: 0.0, weaveContrast: 77 },
    '데미안_넥스': { measured: true, measuredDate: '2026-12-08', specScore: 2, bandDeg: 90, velvetScore: 6, anisotropy: 0.0, weaveContrast: 29 },
    '코아_다크': { measured: true, measuredDate: '2026-12-08', specScore: 0, bandDeg: 90, velvetScore: 14, anisotropy: 0.0, weaveContrast: 59 },
    '데미안_B쉬폰': { measured: true, measuredDate: '2026-12-08', specScore: 0, bandDeg: 90, velvetScore: 5, anisotropy: 0.0, weaveContrast: 31 }
  };

  var GLOSS_PRESETS = {
    matte: { level: 'matte', metalness: 0.0, clearcoat: 0.0, clearcoatRough: 0.5, specular: 0.12, sciDarken: 0.0 },
    semi: { level: 'semi', metalness: 0.0, clearcoat: 0.0, clearcoatRough: 0.42, specular: 0.48, sciDarken: 0.03 },
    gloss: { level: 'gloss', metalness: 0.0, clearcoat: 0.06, clearcoatRough: 0.34, specular: 0.88, sciDarken: 0.065 },
    metal: { level: 'metal', metalness: 0.80, clearcoat: 0.22, clearcoatRough: 0.22, specular: 0.90, sciDarken: 0.0 },
    metalPaint: { level: 'metalPaint', metalness: 0.32, clearcoat: 0.26, clearcoatRough: 0.28, specular: 0.62, sciDarken: 0.0 },
    woodCoat: { level: 'woodCoat', metalness: 0.0, clearcoat: 0.38, clearcoatRough: 0.26, specular: 0.56, sciDarken: 0.02 }
  };

  // 건축 부자재 역할별 PBR 기준치 (425번: 분산 pbrStd 통합)
  var ARCH_PRESETS = {
    model: { roughness: 0.88, metalness: 0.0, envMapIntensity: 0.45 },
    wallBody: { roughness: 0.88, metalness: 0.0, envMapIntensity: 0.45, doubleSide: true },
    sash: { roughness: 0.42, metalness: 0.0, envMapIntensity: 0.48, doubleSide: true },
    sill: { roughness: 0.48, metalness: 0.0, envMapIntensity: 0.48 },
    mold: { roughness: 0.68, metalness: 0.0, envMapIntensity: 0.44 },
    rail: { roughness: 0.32, metalness: 0.16, envMapIntensity: 0.52 },
    grip: { roughness: 0.30, metalness: 0.55, envMapIntensity: 0.62 },
    gripDark: { roughness: 0.42, metalness: 0.35, envMapIntensity: 0.54 },
    cord: { roughness: 0.34, metalness: 0.32, envMapIntensity: 0.55 },
    lampBody: { roughness: 0.94, metalness: 0.0, envMapIntensity: 0.08 },
    lampTrim: { roughness: 0.95, metalness: 0.0, envMapIntensity: 0.06 },
    lampFan: { roughness: 0.65, metalness: 0.0, envMapIntensity: 0.42 },
    lampDark: { roughness: 0.40, metalness: 0.25, envMapIntensity: 0.48 }
  };

  var APPLIANCE = { aircon: 1, tv: 1, purifier: 1, fridge: 1, styler: 1 };

  function resolveOptics(f) {
    if (!f || typeof f !== 'object') return null;
    if (f.optics && typeof f.optics === 'object') return Object.assign({}, f.optics, { measured: f.optics.measured !== false, source: f.optics.source || 'pack' });
    var hit = f.id ? MEASURED[f.id] : null;
    if (hit) return Object.assign({}, hit, { source: 'measured_1208' });
    return null;
  }

  function normOptics(opt) {
    if (!opt || typeof opt !== 'object') return null;
    var sp = opt.specScore != null ? cl(Number(opt.specScore) || 0, 0, 100) : 0;
    var bd = opt.bandDeg != null ? cl(Number(opt.bandDeg) || 60, 15, 90) : 60;
    var vs = opt.velvetScore != null ? cl(Number(opt.velvetScore) || 0, 0, 100) : 0;
    var an = opt.anisotropy != null ? cl(Number(opt.anisotropy) || 0, 0, 1) : 0;
    var wc = opt.weaveContrast != null ? cl(Number(opt.weaveContrast) || 0, 0, 100) : null;
    var rough, sheen, sheenRough, sheenTint, gLvl, gSpec, sciD;
    if (vs >= 55) {
      gLvl = 'matte'; gSpec = 0.06; rough = cl(0.95 - (vs - 55) * 0.0008, 0.86, 0.96);
      sheen = cl(0.30 + (vs / 100) * 0.62, 0.30, 0.95); sheenRough = 0.82; sheenTint = 0.30; sciD = 0.015;
    } else if (sp >= 55) {
      var gf = (sp - 55) / 45; gLvl = 'gloss';
      rough = cl(0.56 - gf * 0.22 + (bd - 22) * 0.002, 0.32, 0.58);
      gSpec = cl(0.68 + gf * 0.28, 0.65, 0.96);
      sheen = 0.06; sheenRough = 0.45; sheenTint = 0.14; sciD = 0.035 + gf * 0.03;
    } else if (sp >= 14) {
      var sf = (sp - 14) / 41; gLvl = 'semi';
      rough = cl(0.76 - sf * 0.16 + (bd - 35) * 0.0018, 0.55, 0.78);
      gSpec = cl(0.32 + sf * 0.30, 0.30, 0.64);
      sheen = 0.10; sheenRough = 0.62; sheenTint = 0.18; sciD = 0.015 + sf * 0.015;
    } else {
      gLvl = 'matte'; rough = cl(0.93 - (sp / 14) * 0.06, 0.84, 0.95);
      gSpec = cl(0.08 + (sp / 14) * 0.10, 0.06, 0.20);
      sheen = cl(0.14 + (vs / 100) * 0.24, 0.12, 0.38); sheenRough = 0.80; sheenTint = 0.24; sciD = 0.0;
    }
    return {
      measured: opt.measured !== false, source: opt.source || 'pack',
      specScore: sp, bandDeg: bd, velvetScore: vs, anisotropy: an, weaveContrast: wc,
      roughness: rough, sheen: sheen, sheenRoughness: sheenRough, sheenTint: sheenTint,
      glossLevel: gLvl, specular: gSpec, sciDarken: sciD
    };
  }

  function normalizeRecipe(raw) {
    var r = raw && typeof raw === 'object' ? raw : {};
    var cat = r.category || 'drape';
    var baseHex = hxOk(r.baseHex) ? r.baseHex.trim().toUpperCase() : '#D6CEC2';
    var w = r.weave || {}, threads = Array.isArray(w.threads) ? w.threads : [];
    var wThreads = [], sumSh = 0, i;
    for (i = 0; i < threads.length; i++) {
      if (threads[i] && hxOk(threads[i].hex) && Number(threads[i].share) > 0) {
        sumSh += Number(threads[i].share);
        wThreads.push({ hex: threads[i].hex.trim().toUpperCase(), share: Number(threads[i].share) });
      }
    }
    if (wThreads.length > 0 && sumSh > 0) for (i = 0; i < wThreads.length; i++) wThreads[i].share /= sumSh;
    var weave = {
      kind: w.kind || 'plain', threads: wThreads,
      threadMm: cl(Number(w.threadMm) || 0.35, 0.12, 3.0),
      runMm: cl(Number(w.runMm) || 14, 2, 200),
      gapRatio: cl(Number(w.gapRatio) || 0, 0, 0.65),
      tileCm: cl(Number(w.tileCm) || 10, 5, 40),
      seed: Number(w.seed) || seedOfStr(r.id || baseHex)
    };
    var optics = normOptics(r.optics);
    var s = r.surface || {};
    var rough = s.roughness != null ? Number(s.roughness) : 0.88;
    var sheen = s.sheen != null ? Number(s.sheen) : 0.16;
    var sheenR = s.sheenRoughness != null ? Number(s.sheenRoughness) : 0.78;
    var sheenT = s.sheenTint != null ? Number(s.sheenTint) : 0.22;
    if (optics && cat !== 'wood' && cat !== 'alu') {
      rough = optics.roughness; sheen = optics.sheen; sheenR = optics.sheenRoughness; sheenT = optics.sheenTint;
    }
    var surface = {
      roughness: cl(rough, 0.14, 0.98),
      roughSpread: cl(s.roughSpread != null ? Number(s.roughSpread) : 0.08, 0.0, 0.35),
      bumpMm: cl(s.bumpMm != null ? Number(s.bumpMm) : 0.12, 0.01, 1.2),
      sheen: cl(sheen, 0.0, 1.0), sheenRoughness: cl(sheenR, 0.25, 1.0), sheenTint: cl(sheenT, 0.0, 0.8)
    };
    var g = r.gloss || {};
    var glLvl = optics && cat !== 'wood' && cat !== 'alu' ? optics.glossLevel : (g.level || 'matte');
    var gP = GLOSS_PRESETS[glLvl] || GLOSS_PRESETS.matte;
    var gloss = {
      level: gP.level,
      metalness: cl(g.metalness != null ? Number(g.metalness) : gP.metalness, 0, 1),
      clearcoat: cl(g.clearcoat != null ? Number(g.clearcoat) : gP.clearcoat, 0, 1),
      clearcoatRough: cl(g.clearcoatRough != null ? Number(g.clearcoatRough) : gP.clearcoatRough, 0.08, 0.9),
      specular: cl(optics && cat !== 'wood' && cat !== 'alu' ? optics.specular : (g.specular != null ? Number(g.specular) : gP.specular), 0.04, 1),
      anisotropy: cl(optics && cat !== 'wood' && cat !== 'alu' ? optics.anisotropy * 0.55 : (g.anisotropy != null ? Number(g.anisotropy) : 0), 0, 0.95),
      sciDarken: cl(optics && cat !== 'wood' && cat !== 'alu' ? optics.sciDarken : (g.sciDarken != null ? Number(g.sciDarken) : gP.sciDarken), 0, 0.25)
    };
    var l = r.light || {};
    var light = {
      mode: l.mode || (cat === 'sheer' ? 'sheerEven' : cat === 'combi' ? 'combiBand' : (cat === 'wood' || cat === 'alu') ? 'slat' : 'backlit'),
      opacity: cl(l.opacity != null ? Number(l.opacity) : 1.0, 0.12, 1.0),
      backlit: cl(l.backlit != null ? Number(l.backlit) : 0.0, 0.0, 1.0),
      blurLevel: cl(Math.round(Number(l.blurLevel) || 0), 0, 3),
      combiBandMm: Array.isArray(l.combiBandMm) && l.combiBandMm.length === 2 ? [cl(Number(l.combiBandMm[0]) || 75, 25, 180), cl(Number(l.combiBandMm[1]) || 50, 20, 140)] : [75, 50],
      combiSheerOpacity: cl(l.combiSheerOpacity != null ? Number(l.combiSheerOpacity) : 0.28, 0.08, 0.75), combiSheerBk: l.combiSheerBk != null ? cl(Number(l.combiSheerBk), 0, 1) : 0.45,      // 485번: 콤비 비치는 띠 뒷빛 ②(원단표 blind.sheer — 전엔 0.45 고정)
      slatMm: cl(Number(l.slatMm) || (cat === 'alu' ? 25 : 50), 15, 70),
      look: Array.isArray(l.look) && l.look.length === 4 ? l.look.map(Number) : [0.4, 1, 1, 0]      // 485번: 보이는 밝기 값(v · γ · 비움 · 린넨 결)
    };
    var pat = r.pat && typeof r.pat === 'object' && r.pat.k ? r.pat : null;
    return { id: r.id || 'custom', category: cat, baseHex: baseHex, weave: weave, pat: pat, surface: surface, gloss: gloss, optics: optics, light: light };
  }

  function recipeFromLayer(appFab, kindHint, slIdx) {
    var f = appFab || {}, col = f.colorObj || {};
    var rawBk = f.blindKind === 'print' ? 'roll' : f.blindKind;
    var cat = kindHint || (rawBk === 'combi' || rawBk === 'roll' || rawBk === 'wood' || rawBk === 'alu' ? rawBk : f.density ? 'sheer' : 'drape');
    var tex = f.texture || f.tex || null, matType = f.material || null;
    var density = cat === 'sheer' && slIdx != null ? (['light', 'medium', 'day', 'heavy'][slIdx] || f.density || 'medium') : (f.density || (cat === 'sheer' ? 'medium' : null));
    var blackout = f.blackout || null, blindLight = f.blindLight || (blackout === 'full' ? 'full' : null);
    var baseHex = hxOk(f.hex) ? f.hex.trim().toUpperCase() : hxOk(col.hex) ? col.hex.trim().toUpperCase() : '#D8CFC2';
    var rawWeave = (f.weaveRaw && typeof f.weaveRaw === 'object' ? f.weaveRaw : null) || (col.weave && typeof col.weave === 'object' ? col.weave : null) || (f.weave && typeof f.weave === 'object' ? f.weave : null);
    var rawPat = (f.pat && typeof f.pat === 'object' ? f.pat : null) || (col.pat && typeof col.pat === 'object' ? col.pat : null);
    var optics = resolveOptics(f);
    var gMap = { '무광': 'matte', '반광': 'semi', '유광': 'gloss', matte: 'matte', semi: 'semi', gloss: 'gloss' };
    var glossLevel = gMap[f.gloss] || 'matte';
    var aluKind = f.aluKind || (cat === 'alu' && rawPat && rawPat.k === 'metal' ? rawPat.m : (cat === 'alu' && rawPat && rawPat.k === 'perf' ? 'perf' : 'plain'));
    var woodFinish = f.woodFinish || (cat === 'wood' && /무광|수성/.test(String(f.name || '') + ' ' + String(col.memo || '')) ? 'matte' : 'coat');
    if (cat === 'alu') glossLevel = aluKind === 'pearl' || aluKind === 'hair' ? 'metal' : 'metalPaint';
    else if (cat === 'wood') glossLevel = woodFinish === 'matte' ? 'matte' : 'woodCoat';
    else if (f.gloss == null && f.gloss !== '유광' && f.gloss !== '반광' && f.gloss !== '무광') {
      var nm = String(f.fullName || f.name || '');
      if (/실크|새틴|블랑/.test(nm)) glossLevel = 'gloss';
      else if (/트리플|벨벳|쉬폰/.test(nm)) glossLevel = 'semi';
    }
    var isGap = cat === 'sheer' && (tex === 'cozy' || tex === 'natural' || matType === 'linen' || matType === 'otherweave' || /포아25|린넨|슬럽|마직|망사/.test(String(f.fullName || f.name || '')));
    var SR = global.RedamLight.fabric.tab.sheer, evM = { light: SR[0].ev, medium: SR[1].ev, day: SR[2].ev, heavy: SR[3].ev };      // 빛 장부 D1: 원단표 하나(light-core.js FAB)에서 — 값 그대로
    var gpM = { light: SR[0].gp, medium: SR[1].gp, day: SR[2].gp, heavy: SR[3].gp };      // 빛 장부 D1: 원단표 하나에서 — 값 그대로
    var lm = 'backlit', op = 1.0, bk = 0.20, blv = 0, gapR = 0.0;
    var fbL = (function () { var q = hx2lin(baseHex), Y = 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]; return Y > 0.008856 ? 116 * Math.cbrt(Y) - 16 : 903.3 * Y; })();      /* 천 고침: 천 색 밝기 L(CIE 15) — room3d-light.js ltRate · ltBRate와 같은 자리 */
    function fabDif(q, L0, Lw) { if (!q || !q.T) return 0; var f = Math.max(0, Math.min(1, (L0 - fbL) / Lw)), T = q.T[0] + (q.T[1] - q.T[0]) * f; return Math.max(0, T - (q.d || 0)); }      /* 천 고침: ② = 원단표 전체 투과 T(밝은 색 → 짙은 색, 방 빛 그림과 같은 식) − 곧게 ① — 천 면 휘도 = ② × 장부 cloth.lum */
    if (cat === 'sheer') {
      var sm = isGap ? (gpM[density] || gpM.medium) : (evM[density] || evM.medium);
      lm = isGap ? 'sheerGap' : 'sheerEven'; op = sm.op; blv = sm.bl; bk = sm.bk; gapR = sm.gr || 0;
    } else if (cat === 'drape') {
      if (blackout === 'full') { lm = 'blackout'; bk = 0.0; }      // 445번: 완전암막 겉커튼은 천으로 빛 투과·뒷빛 0
      else bk = fabDif(global.RedamLight.fabric.tab.drape[blackout === 'semi' ? 'life' : blackout] || global.RedamLight.fabric.tab.drape.none, 85, 55);      /* 천 고침: 그림 값 bk(0.27 · 0.21 · 0.14) 대신 원단 ②(방 빛 그림 ltRate와 같은 T · 같은 색 식) */      // 빛 장부 D1: 원단표 하나에서 — 값 그대로(생활 · semi 0.14 · 반쯤 0.21 · 그 밖 0.27)
    } else if (cat === 'combi') { lm = 'combiBand'; bk = blackout === 'full' || blindLight === 'full' ? 0.0 : fabDif(global.RedamLight.fabric.tab.blind.solid, 92, 57); }      /* 천 고침: 막힌 띠 ②(원단표 blind.solid) · 암막 콤비 0 */
    else if (cat === 'roll') {
      if (blindLight === 'see') { lm = 'sheerGap'; op = 0.72; bk = 0.62; blv = 0; gapR = 0.24; }
      else if (blackout === 'full' || blindLight === 'full') { lm = 'blackout'; bk = 0.0; }      // 445번: 완전암막 롤스크린도 천으로 빛 투과·뒷빛 0
      else bk = fabDif(global.RedamLight.fabric.tab.blind.roll, 92, 57);      /* 천 고침: 그림 값 0.18 대신 원단 ②(ltBRate와 같은 T · 같은 색 식) */      // 빛 장부 D1: 원단표 하나에서 — 값 그대로 0.18
    } else if (cat === 'wood' || cat === 'alu') { lm = 'slat'; bk = 0.0; }

    var cBandMm = Array.isArray(f.bandMm) && f.bandMm.length === 2 ? [Number(f.bandMm[0]), Number(f.bandMm[1])] : Array.isArray(f.band) && f.band.length === 2 ? [Number(f.band[0]) * 1000, Number(f.band[1]) * 1000] : [75, 50];
    var slatMm = Number(f.slatMm) > 0 ? Number(f.slatMm) : Number(f.slat) > 0 ? Number(f.slat) * 1000 : (cat === 'alu' ? 25 : 50);
    var PATB = { band2: 1, grad: 1, grain: 1, stripe: 1, jacq: 1 };
    var hasPat = cat === 'combi' && rawPat && PATB[rawPat.k];
    var wThreads = rawWeave && Array.isArray(rawWeave.threads) ? rawWeave.threads : [];
    var wKind = 'plain';
    if (hasPat) wKind = 'pat';
    else if (cat === 'wood') wKind = 'wood';
    else if (cat === 'alu') wKind = aluKind === 'perf' ? 'perf' : aluKind === 'hair' ? 'hairline' : aluKind === 'pearl' ? 'pearl' : 'plain';
    else if (wThreads.length >= 2) wKind = rawWeave.lay || 'h';
    else if (cat === 'roll' && blindLight === 'see') wKind = 'grid';
    else if (cat === 'sheer') wKind = tex === 'cozy' ? 'grid' : (matType === 'linen' || matType === 'otherweave' || tex === 'natural') ? 'slub' : 'plain';
    else if (cat === 'drape') wKind = (tex === 'cozy' || (optics && optics.velvetScore >= 60)) ? 'dot' : (tex === 'natural' || (optics && optics.weaveContrast >= 45)) ? 'grid' : 'plain';

    var thMm = rawWeave && rawWeave.mm && Number(rawWeave.mm.thread) > 0 ? Number(rawWeave.mm.thread) : rawWeave && Number(rawWeave.thread) > 0 ? Number(rawWeave.thread) : (cat === 'wood' ? 1.2 : wKind === 'grid' ? (optics && optics.weaveContrast >= 65 ? 0.85 : cat === 'sheer' ? 0.68 : 0.56) : wKind === 'slub' ? 0.65 : wKind === 'h' ? 0.45 : 0.24);
    var rnMm = rawWeave && rawWeave.mm && Number(rawWeave.mm.run) > 0 ? Number(rawWeave.mm.run) : rawWeave && Number(rawWeave.run) > 0 ? Number(rawWeave.run) : (cat === 'wood' ? 45 : wKind === 'slub' ? 16 : 10);
    var bumpMm = 0.08;
    if (cat === 'wood') bumpMm = /매끈/.test(String(col.memo || '')) ? 0.14 : 0.28;
    else if (cat === 'alu') bumpMm = aluKind === 'hair' ? 0.058 : aluKind === 'pearl' ? 0.042 : aluKind === 'perf' ? 0.05 : 0.02;
    else if (optics && optics.weaveContrast > 0) bumpMm = optics.velvetScore >= 60 ? 0.28 : optics.weaveContrast >= 55 ? cl(0.20 + (optics.weaveContrast / 100) * 0.68, 0.24, 0.78) : (optics.weaveContrast >= 28 && tex !== 'smooth') ? cl(0.14 + (optics.weaveContrast / 100) * 0.72, 0.16, 0.46) : (cat === 'drape' ? 0.13 : 0.07);
    else if (tex === 'natural') bumpMm = 0.42;
    else if (tex === 'cozy') bumpMm = cat === 'sheer' ? 0.44 : 0.26;
    else if (wThreads.length >= 2) bumpMm = 0.30;
    else if (hasPat) bumpMm = 0.22;

    var baseR = cat === 'alu' ? (aluKind === 'hair' ? 0.30 : aluKind === 'pearl' ? 0.25 : 0.34) : cat === 'wood' ? (woodFinish === 'matte' ? 0.78 : 0.46) : glossLevel === 'gloss' ? 0.46 : glossLevel === 'semi' ? 0.66 : (cat === 'sheer' && !isGap) ? 0.80 : 0.93;
    var baseSh = (cat === 'wood' || cat === 'alu') ? 0.0 : (tex === 'cozy' && cat === 'drape') ? 0.52 : 0.16;
    var isLife = cat === 'drape' && (blackout === 'life' || blackout === 'semi') && glossLevel === 'matte' && tex !== 'cozy', isLinenD = cat === 'drape' && blackout !== 'full' && (matType === 'linen' || /린넨|리넨|마직/.test(String(f.fullName || f.name || '')));      /* 485번(3층 재질 차별화, 웹 제미나이 조사 값 — 사장님 지시 12-13): 생활 암막(무광 · 포근 아님)은 무겁고 촘촘한 3중직 — 거칠기 0.84 · 광택 0.32 · 광택 거칠기 0.62, 린넨 겉지는 거칠기 0.93 · 광택 0.12 + 결 얼룩. 원단 측정 광학 값(f.optics)이 있으면 그것이 먼저(normalizeRecipe) */
    if (isLife) { baseR = 0.84; baseSh = 0.32; } else if (isLinenD && glossLevel === 'matte') { baseR = 0.93; baseSh = 0.12; }

    return normalizeRecipe({
      id: (f.id || f.name || 'app') + '_' + (col.name || baseHex),
      category: cat, baseHex: baseHex,
      weave: { kind: wKind, threads: wThreads, threadMm: thMm, runMm: rnMm, gapRatio: gapR, tileCm: cat === 'wood' ? 20 : 10, seed: seedOfStr((f.id || f.name) + '_' + (col.name || baseHex)) },
      pat: rawPat,
      surface: { roughness: baseR, roughSpread: (wKind === 'grid' || wKind === 'wood') ? 0.10 : cat === 'drape' ? 0.075 : 0.06, bumpMm: bumpMm, sheen: baseSh, sheenRoughness: tex === 'cozy' ? 0.84 : isLife ? 0.62 : 0.78, sheenTint: 0.24 },
      gloss: { level: glossLevel, metalness: cat === 'alu' ? (aluKind === 'pearl' ? 0.55 : aluKind === 'hair' ? 0.80 : 0.12) : 0.0, clearcoat: cat === 'alu' ? (aluKind === 'pearl' ? 0.40 : aluKind === 'hair' ? 0.14 : 0.26) : cat === 'wood' ? (woodFinish === 'matte' ? 0.04 : 0.40) : 0.0, clearcoatRough: cat === 'alu' && aluKind === 'pearl' ? 0.20 : cat === 'wood' && woodFinish !== 'matte' ? 0.22 : null },      /* 485번(웹 제미나이 조사 값 — 사장님 지시 12-13): 알루미늄 펄은 반금속 + 투명 코팅(금속성 0.78 → 0.55 · 코팅 0.40 · 코팅 거칠기 0.20 — 은은한 펄), 무광 도장은 칠한 면이라 비금속에 가깝게(0.34 → 0.12), 우드 코팅 거칠기 0.26 → 0.22. 헤어라인 그대로 */
      optics: optics,
      light: { mode: lm, opacity: op, backlit: bk, blurLevel: blv, combiBandMm: cBandMm, combiSheerOpacity: cat === 'combi' && global.RedamLight.fabric.tab.blind.sheer ? 1 - (global.RedamLight.fabric.tab.blind.sheer.d || 0) : 0.28, combiSheerBk: cat === 'combi' ? fabDif(global.RedamLight.fabric.tab.blind.sheer, 92, 57) : null, slatMm: slatMm, look: isLife ? [0.34, 1.3, 1, 0] : [0.4, 1, 1, isLinenD ? 1 : 0] }
    });
  }

  function tileKey(r, sciScale) {
    return JSON.stringify({ b: r.baseHex, w: r.weave, p: r.pat || null, s: [+r.surface.roughness.toFixed(3), +r.surface.roughSpread.toFixed(3), +r.surface.bumpMm.toFixed(3)], g: [r.gloss.level, +(r.gloss.sciDarken * (sciScale || 1)).toFixed(4)], l: [r.light.mode, +r.light.opacity.toFixed(3), r.light.combiBandMm, r.light.slatMm] });
  }

  var TILE_PX = 512;
  function mkRng(seed) { var a = (seed >>> 0) || 1; return function () { a = (a + 0x6d2b79f5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function h2(ix, iy, seed) { var n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  function tNoise(x, y, px, py, seed) {
    var gx = x * px, gy = y * py, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var x0 = ((ix % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((iy % py) + py) % py, y1 = (y0 + 1) % py;
    var a = h2(x0, y0, seed), b = h2(x1, y0, seed), c = h2(x0, y1, seed), d = h2(x1, y1, seed);
    return a + (b - a) * ux + (c - a + (a - b - c + d) * ux) * uy;
  }
  function tFbm(x, y, px, py, oct, seed) {
    var v = 0, amp = 0.5, sum = 0, mx = px, my = py, o;
    for (o = 0; o < oct; o++) { v += tNoise(x, y, mx, my, seed + o * 31) * amp; sum += amp; amp *= 0.5; mx *= 2; my *= 2; }
    return v / sum;
  }
  function pickCdf(u, cdf) { for (var i = 0; i < cdf.length; i++) if (u <= cdf[i]) return i; return cdf.length - 1; }
  function pxPerMmSafe(v) { return v > 1e-5 ? v : 0.15; }

  function buildLinMips(linR, linG, linB, alphaF, size) {
    var mips = [], cR = linR, cG = linG, cB = linB, cA = alphaF, w = size, i, x, y;
    while (w >= 1) {
      var data = new Uint8Array(w * w * 4);
      for (i = 0; i < w * w; i++) {
        data[i * 4] = Math.round(cl(l2s(cR[i]), 0, 1) * 255); data[i * 4 + 1] = Math.round(cl(l2s(cG[i]), 0, 1) * 255);
        data[i * 4 + 2] = Math.round(cl(l2s(cB[i]), 0, 1) * 255); data[i * 4 + 3] = Math.round(cl(cA[i], 0, 1) * 255);
      }
      mips.push({ data: data, width: w, height: w });
      if (w === 1) break;
      var nw = w >> 1, nR = new Float32Array(nw * nw), nG = new Float32Array(nw * nw), nB = new Float32Array(nw * nw), nA = new Float32Array(nw * nw);
      for (y = 0; y < nw; y++) {
        var y0 = y * 2, y1 = y0 + 1;
        for (x = 0; x < nw; x++) {
          var x0 = x * 2, x1 = x0 + 1, i00 = y0 * w + x0, i10 = y0 * w + x1, i01 = y1 * w + x0, i11 = y1 * w + x1;
          var a00 = cA[i00], a10 = cA[i10], a01 = cA[i01], a11 = cA[i11], aSum = a00 + a10 + a01 + a11, di = y * nw + x;
          nA[di] = aSum * 0.25;
          if (aSum > 1e-5) {
            var iv = 1 / aSum;
            nR[di] = (cR[i00] * a00 + cR[i10] * a10 + cR[i01] * a01 + cR[i11] * a11) * iv;
            nG[di] = (cG[i00] * a00 + cG[i10] * a10 + cG[i01] * a01 + cG[i11] * a11) * iv;
            nB[di] = (cB[i00] * a00 + cB[i10] * a10 + cB[i01] * a01 + cB[i11] * a11) * iv;
          } else {
            nR[di] = (cR[i00] + cR[i10] + cR[i01] + cR[i11]) * 0.25; nG[di] = (cG[i00] + cG[i10] + cG[i01] + cG[i11]) * 0.25; nB[di] = (cB[i00] + cB[i10] + cB[i01] + cB[i11]) * 0.25;
          }
        }
      }
      cR = nR; cG = nG; cB = nB; cA = nA; w = nw;
    }
    return mips;
  }

  function buildNormData(hF, size, str) {
    var data = new Uint8Array(size * size * 4), mask = size - 1, x, y;
    for (y = 0; y < size; y++) {
      var ym = (y - 1) & mask, yp = (y + 1) & mask;
      for (x = 0; x < size; x++) {
        var xm = (x - 1) & mask, xp = (x + 1) & mask;
        var tl = hF[ym * size + xm], t = hF[ym * size + x], tr = hF[ym * size + xp], l = hF[y * size + xm], r = hF[y * size + xp], bl = hF[yp * size + xm], b = hF[yp * size + x], br = hF[yp * size + xp];
        var nx = -((tr + 2 * r + br) - (tl + 2 * l + bl)) * str, ny = -((bl + 2 * b + br) - (tl + 2 * t + tr)) * str, nz = 1.0, il = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        var i = (y * size + x) * 4;
        data[i] = Math.round((nx * il * 0.5 + 0.5) * 255); data[i + 1] = Math.round((ny * il * 0.5 + 0.5) * 255);
        data[i + 2] = Math.round((nz * il * 0.5 + 0.5) * 255); data[i + 3] = 255;
      }
    }
    return data;
  }

  function buildRoughData(rOff, baseR, spread, size) {
    var data = new Uint8Array(size * size * 4), i;
    for (i = 0; i < size * size; i++) {
      var v = Math.round(cl(baseR + rOff[i] * spread, 0.1, 0.99) * 255);
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255;
    }
    return data;
  }

  function create(THREE, renderer, opts) {
    opts = opts || {};
    var IS_TABLET = !!opts.isTablet;
    var patJacqMask = opts.patJacqMask || null;
    var sharedU = opts.sharedU || {};
    var maxAniso = Math.min(IS_TABLET ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
    var maxAniso4 = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    var tileCache = new Map(), MAX_TILES = 16;
    // ── AI 할 일 #280 · 결정 #705: 사진 결 그림 — 질감 사진(옆 빛)에서 뽑은 면 방향 · 실 색 섞임 · 두께를 커튼에 (사진이 없는 원단은 예전 계산 결) ──
    //  WV.on: n 결(면 방향) · c 실 색 섞임 · t 두께(뒷빛 · 속지 비침) 켜고 끄기 · nStr 결 세기 · scale 결 크기(사진 폭 추정이 틀렸을 때 눈으로 맞춤)
    var WV = global.REDAM_WEAVE = global.REDAM_WEAVE || { on: { n: 1, c: 1, t: 1 }, nStr: 1.0, scale: 1.0, list: null, tex: {}, wait: {} };
    if (!WV.list) WV.list = global.REDAM_WEAVE_LIST || {};      // 원단별 결 크기(cm) · 결 대비 — weave-list.js
    function weaveKey(rec) { var id = String(rec.id || ''), best = null, k; for (k in WV.list) if (id.indexOf(k + '_') === 0 && (!best || k.length > best.length)) best = k; return best; }
    function weaveRep(key) { return 0.10 / (WV.list[key].cm / 100) / (WV.scale || 1); }      // 커튼 UV 1 = 천 10 cm
    function weaveTex(key, kind, cb) {
      var nm = key + '_' + kind, t = WV.tex[nm];
      if (t && t.ready) { cb(t); return; }
      (WV.wait[nm] = WV.wait[nm] || []).push(cb);
      if (t) return;
      t = WV.tex[nm] = new THREE.TextureLoader().load('photos/texture/weave/' + encodeURIComponent(nm) + '.webp', function () {
        t.ready = true; var ws = WV.wait[nm] || []; WV.wait[nm] = []; ws.forEach(function (f) { f(t); });
        if (global.__weaveInvalidate) global.__weaveInvalidate();
      });
      t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso;
      t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      var rp = weaveRep(key); t.repeat.set(rp, rp); t.userData.weaveKey = key;
    }
    WV.rescale = function (s) { WV.scale = s || 1; for (var nm in WV.tex) { var t = WV.tex[nm], k = t.userData.weaveKey; if (k) { var rp = weaveRep(k); t.repeat.set(rp, rp); } } if (global.__weaveInvalidate) global.__weaveInvalidate(); };
    var wallCache = new Map();
    var tapeCache = null;
    var furnTexCache = {};
    var furnTexLoader = null;
    var archCount = 0;

    function synthFields(recipe, sciScale) {
      var N = TILE_PX, tot = N * N;
      var linR = new Float32Array(tot), linG = new Float32Array(tot), linB = new Float32Array(tot);
      var alphaF = new Float32Array(tot), heightF = new Float32Array(tot), roughF = new Float32Array(tot);
      var w = recipe.weave, g = recipe.gloss, l = recipe.light, tileMm = w.tileCm * 10, pxPerMm = N / tileMm, seed = w.seed || 101, rng = mkRng(seed);
      var bLin = hx2lin(recipe.baseHex), sciK = cl(1 - g.sciDarken * sciScale, 0.78, 1.0), tLin = [bLin[0] * sciK, bLin[1] * sciK, bLin[2] * sciK];
      var thCols = [], thCdf = [], acc = 0, i, x, y, nx, ny, idx;
      if (w.threads && w.threads.length >= 2) {
        for (i = 0; i < w.threads.length; i++) { thCols.push(hx2lin(w.threads[i].hex)); acc += w.threads[i].share; thCdf.push(acc); }
        thCdf[thCdf.length - 1] = 1.0;
      } else { thCols = [tLin]; thCdf = [1.0]; }

      var isGap = l.mode === 'sheerGap' && w.gapRatio > 0.01, baseOp = l.opacity, kind = w.kind;
      var pitchMm = Math.max(0.24, w.threadMm), cnt = Math.max(12, Math.round(tileMm / pitchMm / 2) * 2);
      var wIdx = new Uint8Array(cnt), fIdx = new Uint8Array(cnt), wVar = new Float32Array(cnt), fVar = new Float32Array(cnt);
      for (i = 0; i < cnt; i++) {
        wIdx[i] = pickCdf(((i * 0.6180339887 + seed * 0.137) % 1 + 1) % 1, thCdf);
        fIdx[i] = pickCdf(((i * 0.3819660113 + seed * 0.293) % 1 + 1) % 1, thCdf);
        wVar[i] = 0.97 + 0.06 * rng(); fVar[i] = 0.97 + 0.06 * rng();
      }

      if (kind === 'plain' || kind === 'grid' || kind === 'twill') {
        var isCh = kind === 'grid', isTw = kind === 'twill', gap = isGap ? w.gapRatio : isCh ? 0.04 : 0.0;
        var yHalf = cl(0.5 * (1 - gap * 0.68), 0.26, 0.5), fFreq = Math.min(256, Math.max(32, cnt * 2));
        for (y = 0; y < N; y++) {
          ny = y / N;
          for (x = 0; x < N; x++) {
            nx = x / N;
            var wob = isCh ? (tNoise(nx, ny, 16, 16, seed + 7) - 0.5) * 0.14 : 0;
            var xf = ((nx * cnt + wob) % cnt + cnt) % cnt, yf = ((ny * cnt - wob) % cnt + cnt) % cnt;
            var xi = Math.floor(xf) % cnt, yi = Math.floor(yf) % cnt, fx = xf - Math.floor(xf) - 0.5, fy = yf - Math.floor(yf) - 0.5;
            var dx = Math.abs(fx) / yHalf, dy = Math.abs(fy) / yHalf;
            var hW = dx < 1 ? Math.sqrt(Math.max(0, 1 - dx * dx)) : 0, hF = dy < 1 ? Math.sqrt(Math.max(0, 1 - dy * dy)) : 0;
            var wOver = isTw ? (xi + yi) % 3 === 0 : ((xi + yi) & 1) === 0;
            var zW = hW * (wOver ? 0.56 + 0.44 * Math.cos(fy * Math.PI) : 0.26 + 0.20 * Math.cos(fy * Math.PI)) * wVar[xi];
            var zF = hF * (!wOver ? 0.56 + 0.44 * Math.cos(fx * Math.PI) : 0.26 + 0.20 * Math.cos(fx * Math.PI)) * fVar[yi];
            var hVal = Math.max(zW, zF), fg = tNoise(nx, ny, fFreq, fFreq, seed + 19);
            var col = zW >= zF ? thCols[wIdx[xi]] : thCols[fIdx[yi]];
            var mSh = (0.94 + 0.12 * fg) * (isCh ? 1.0 : 0.96 + 0.08 * hVal) + (!isCh ? (tNoise(nx, ny, 12, 64, seed + 53) - 0.5) * 0.055 : 0.0);
            idx = y * N + x;
            linR[idx] = col[0] * mSh; linG[idx] = col[1] * mSh; linB[idx] = col[2] * mSh;
            heightF[idx] = hVal * 0.84 + fg * 0.16; roughF[idx] = (0.5 - hVal) * 2.1 + (0.5 - fg) * 0.4;
            if (isGap) {
              var cov = cl(Math.max(hW, hF), 0, 1), holeA = cl(baseOp * (1 - w.gapRatio * 1.95), 0.05, 0.42), yarnA = cl(baseOp + (1 - baseOp) * 0.78, 0.72, 0.98);
              alphaF[idx] = holeA + (yarnA - holeA) * Math.pow(cov, 0.85);
            } else alphaF[idx] = baseOp;
          }
        }
      } else if (kind === 'h') {
        var rows = Math.max(24, Math.round(tileMm / Math.max(0.28, w.threadMm))), runCyc = Math.max(2, Math.round(tileMm / Math.max(3, w.runMm)));
        for (y = 0; y < N; y++) {
          ny = y / N; var yf2 = ny * rows, ri = Math.floor(yf2) % rows, fy2 = (yf2 - Math.floor(yf2)) * 2 - 1, cyl = Math.sqrt(Math.max(0, 1 - fy2 * fy2 * 0.85));
          for (x = 0; x < N; x++) {
            nx = x / N;
            var n1 = tNoise(nx, ri / rows, runCyc, rows, seed + 11), n2 = tNoise(nx + 0.37, ri / rows, runCyc * 2, rows, seed + 29);
            var colH = thCols[pickCdf(cl(0.68 * n1 + 0.32 * n2, 0, 0.9999), thCdf)];
            var hValH = cyl * (0.78 + 0.22 * (0.5 + 0.5 * Math.sin(nx * cnt * Math.PI * 2 + (ri & 1) * Math.PI)));
            idx = y * N + x; var shH = 0.93 + 0.14 * n2;
            linR[idx] = colH[0] * shH; linG[idx] = colH[1] * shH; linB[idx] = colH[2] * shH;
            heightF[idx] = hValH; roughF[idx] = (0.5 - hValH) * 1.6; alphaF[idx] = baseOp;
          }
        }
      } else if (kind === 'slub') {
        var bGrid = Math.max(40, Math.round(tileMm / 0.9)), sMap = new Float32Array(tot), sCIdx = new Uint8Array(tot), k;
        for (k = 0; k < 38; k++) {
          var y0 = Math.floor(rng() * N), th = Math.max(2, Math.round((0.5 + rng() * 0.9) * pxPerMm)), x0 = Math.floor(rng() * N);
          var len = Math.max(40, Math.round((w.runMm * (0.5 + rng() * 1.4)) * pxPerMm)), str = 0.55 + 0.45 * rng(), ci = pickCdf(rng(), thCdf), t, d;
          for (t = 0; t < len; t++) {
            var env = Math.min(1, t / 24, (len - t) / 24), xx = (x0 + t) % N, wob2 = Math.round(Math.sin((t + k * 23) * 0.04) * 1.1);
            for (d = 0; d < th; d++) {
              var yy = (y0 + d + wob2 + N) % N, v = str * env * Math.sin((Math.PI * (d + 0.5)) / th), ii = yy * N + xx;
              if (v > sMap[ii]) { sMap[ii] = v; sCIdx[ii] = ci; }
            }
          }
        }
        for (y = 0; y < N; y++) {
          ny = y / N; var wy = Math.abs(((ny * bGrid) % 1) - 0.5) * 2;
          for (x = 0; x < N; x++) {
            nx = x / N; var wx = Math.abs(((nx * bGrid) % 1) - 0.5) * 2, cMesh = cl(Math.max(1 - wx * 1.35, 1 - wy * 1.35), 0, 1);
            idx = y * N + x; var sl = sMap[idx], colS = sl > 0.2 ? thCols[sCIdx[idx]] : thCols[0], gr = 0.94 + 0.12 * tNoise(nx, ny, 64, 64, seed + 5);
            linR[idx] = colS[0] * gr; linG[idx] = colS[1] * gr; linB[idx] = colS[2] * gr;
            heightF[idx] = cl(cMesh * 0.45 + sl * 0.55, 0, 1); roughF[idx] = (0.45 - heightF[idx]) * 1.8;
            if (isGap) {
              var hA = cl(baseOp * (1 - w.gapRatio * 1.35), 0.12, 0.6), yA = cl(baseOp + (1 - baseOp) * 0.72, 0.62, 0.96);
              alphaF[idx] = hA + (yA - hA) * cl(Math.max(cMesh * 0.8, sl), 0, 1);
            } else alphaF[idx] = baseOp;
          }
        }
      } else if (kind === 'dot') {
        for (y = 0; y < N; y++) {
          ny = y / N;
          for (x = 0; x < N; x++) {
            nx = x / N;
            var f1 = tFbm(nx, ny, 24, 24, 3, seed + 3), f2 = tNoise(nx, ny, 128, 128, seed + 17), f3 = tNoise(nx, ny, 256, 256, seed + 41);
            var hValD = 0.45 * f1 + 0.35 * f2 + 0.2 * f3, colD = thCols[pickCdf(cl(f1, 0, 0.9999), thCdf)], shD = 0.93 + 0.14 * f1;
            idx = y * N + x;
            linR[idx] = colD[0] * shD; linG[idx] = colD[1] * shD; linB[idx] = colD[2] * shD;
            heightF[idx] = hValD; roughF[idx] = (f2 - 0.5) * 1.5; alphaF[idx] = baseOp;
          }
        }
      } else if (kind === 'wood') {
        var wCols = thCols.length >= 2 ? thCols : [[cl(tLin[0] * 0.78, 0, 1), cl(tLin[1] * 0.76, 0, 1), cl(tLin[2] * 0.74, 0, 1)], tLin, [cl(tLin[0] * 1.12, 0, 1), cl(tLin[1] * 1.11, 0, 1), cl(tLin[2] * 1.09, 0, 1)]];
        for (y = 0; y < N; y++) {
          ny = y / N;
          var band = tNoise(0.15, ny, 2, 28, seed + 5) * 0.55 + tNoise(0.45, ny, 2, 64, seed + 11) * 0.45;
          for (x = 0; x < N; x++) {
            nx = x / N;
            var fFib = tNoise(nx, ny, 4, 160, seed + 17), mStr = tNoise(nx, ny, 6, 96, seed + 31), pNs = tNoise(nx, ny, 10, 192, seed + 23);
            var pCut = pNs < 0.16 ? Math.pow((0.16 - pNs) / 0.16, 1.35) : 0;
            var seg = cl(0.28 + band * 0.44 + fFib * 0.24 - pCut * 0.52, 0, 1) * (wCols.length - 1), i0 = Math.min(wCols.length - 2, Math.floor(seg)), ff = seg - i0;
            var rW = wCols[i0][0] + (wCols[i0 + 1][0] - wCols[i0][0]) * ff, gW = wCols[i0][1] + (wCols[i0 + 1][1] - wCols[i0][1]) * ff, bW = wCols[i0][2] + (wCols[i0 + 1][2] - wCols[i0][2]) * ff;
            idx = y * N + x; var stM = 0.98 + 0.04 * mStr;
            linR[idx] = rW * stM; linG[idx] = gW * stM; linB[idx] = bW * stM;
            heightF[idx] = cl(0.72 + 0.12 * fFib - 0.55 * pCut, 0, 1); roughF[idx] = pCut * 2.4 + (0.5 - fFib) * 0.35; alphaF[idx] = 1.0;
          }
        }
      } else if (kind === 'perf') {
        var slM = l.slatMm || 25, zList = recipe.pat && Array.isArray(recipe.pat.z) && recipe.pat.z.length >= 2 ? recipe.pat.z : null;
        var zTot = zList ? zList.reduce(function (a, b) { return a + Number(b || 0); }, 0) : slM;
        function inPerf(nyV) {
          if (!zList) return true;
          var yMm = nyV * zTot, ac = 0, zi;
          for (zi = 0; zi < zList.length; zi++) { var wz = Number(zList[zi]) || 0; if (yMm >= ac && yMm < ac + wz) return (zi % 2) === 1; ac += wz; }
          return false;
        }
        var pCols = 56, pRows = 14;
        for (y = 0; y < N; y++) {
          ny = y / N; var inZ = inPerf(ny), ry = ny * pRows, ri2 = Math.floor(ry), fy3 = ry - ri2 - 0.5;
          for (x = 0; x < N; x++) {
            nx = x / N; var rx = nx * pCols + ((ri2 & 1) ? 0.5 : 0.0), fx2 = (rx - Math.floor(rx)) - 0.5, dist = Math.hypot(fx2, fy3);
            var isHole = inZ && dist < 0.28, isRim = inZ && dist >= 0.28 && dist < 0.38, grP = 0.985 + 0.03 * tNoise(nx, ny, 12, 64, seed + 7);
            idx = y * N + x;
            linR[idx] = tLin[0] * grP; linG[idx] = tLin[1] * grP; linB[idx] = tLin[2] * grP;
            heightF[idx] = isHole ? 0.0 : isRim ? 0.36 : 0.62; roughF[idx] = isRim ? 0.45 : (0.5 - grP) * 0.4; alphaF[idx] = isHole ? 0.0 : 1.0;
          }
        }
      } else if (kind === 'pat' && recipe.pat) {
        var p = recipe.pat, mm = (l.combiBandMm && l.combiBandMm[0]) || 75, pxMm = mm / N;
        function m3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
        function s3(c, m) { return [c[0] * m, c[1] * m, c[2] * m]; }
        function setPx(px, py, c, hv, ro) {
          var q = py * N + px; linR[q] = cl(c[0], 0, 1); linG[q] = cl(c[1], 0, 1); linB[q] = cl(c[2], 0, 1);
          heightF[q] = cl(hv, 0, 1); roughF[q] = ro || 0; alphaF[q] = 1.0;
        }
        if (p.k === 'band2' && Array.isArray(p.c) && p.c.length >= 2) {
          var bA = hx2lin(p.c[0]), bB = hx2lin(p.c[1]);
          for (y = 0; y < N; y++) {
            var b0 = y < N / 2 ? bA : bB, rj = 1 + (rng() - 0.5) * 0.032;
            for (x = 0; x < N; x++) { var wv = Math.sin((x / N) * 100.53 + y * 1.7); setPx(x, y, s3(b0, rj * (1 + 0.015 * wv)), 0.52 + 0.14 * wv, -0.3 * wv); }
          }
        } else if (p.k === 'grad' && Array.isArray(p.c) && p.c.length >= 2) {
          var stops = p.c.map(hx2lin), lastS = stops.length - 1;
          for (y = 0; y < N; y++) {
            var uG = ((y + 0.5) / N) * lastS, ixG = Math.min(lastS - 1, Math.floor(uG)), cG = m3(stops[ixG], stops[ixG + 1], uG - ixG), rj2 = 1 + (rng() - 0.5) * 0.022;
            for (x = 0; x < N; x++) { var wv2 = Math.sin((x / N) * 96 + y * 1.4); setPx(x, y, s3(cG, rj2 * (1 + 0.01 * wv2)), 0.50 + 0.12 * wv2, -0.2 * wv2); }
          }
        } else if (p.k === 'grain' && Array.isArray(p.c) && p.c.length >= 2) {
          var C0 = hx2lin(p.c[0]), C2 = hx2lin(p.c[p.c.length - 1]), C1 = p.c.length >= 3 ? hx2lin(p.c[1]) : m3(C0, C2, 0.45);
          var tMm = p.t != null ? Number(p.t) : 14, ts = Math.min(N - 1, Math.round(tMm / pxMm)), wPer = N / Math.max(10, Math.round(mm / 2.2));
          var Wcr = hx2lin('#F9F8F6'), Wtop = m3(m3(Wcr, C0, 0.14), C2, 0.025), Wflk = m3(Wcr, C2, 0.11), wrpC = ts > 0 ? m3(Wcr, C0, 0.30) : m3(C0, C1, 0.52), yg = 0, ygi = 0;
          while (yg < ts) {
            var th0 = Math.max(1, Math.round((0.55 + 0.50 * rng()) / pxMm)), yc0 = rng() < 0.06 ? Wflk : Wtop, sb0 = 1 + (rng() - 0.5) * 0.03, ph0 = rng() * Math.PI * 2;
            for (var j0 = 0; j0 < th0 && yg + j0 < ts; j0++) {
              var es0 = th0 >= 2 && j0 === th0 - 1 ? 0.965 : 1.01;
              for (x = 0; x < N; x++) {
                var wp0 = ((x + (ygi % 2) * wPer * 0.5) % wPer) / wPer, wm0 = wp0 < 0.20 ? 1.02 : wp0 < 0.34 ? 0.965 : 1.0;
                setPx(x, yg + j0, s3(yc0, sb0 * (1 + 0.015 * Math.sin((x / N) * 12.5664 + ph0)) * es0 * wm0), 0.56, 0.0);
              }
            }
            yg += th0; ygi++;
          }
          while (yg < N) {
            var th1 = Math.max(1, Math.round((0.50 + 0.72 * rng()) / pxPerMmSafe(pxMm))), u2 = Math.min(1, (yg - ts + th1 * 0.5) / Math.max(1, N - ts));
            var ww0 = Math.pow(1 - u2, 2.05) * 0.92 + 0.02, ww1 = Math.sin(Math.PI * Math.pow(u2, 0.88)) * 0.86 + 0.10, ww2 = Math.pow(u2, 1.48) * 1.05 + 0.035;
            var rrG = rng() * (ww0 + ww1 + ww2), yc = rrG < ww0 ? C0 : rrG < ww0 + ww1 ? C1 : C2, sb = 1 + (rng() - 0.5) * 0.075, phG = rng() * Math.PI * 2, fq = 2 + Math.floor(rng() * 4);
            for (var j1 = 0; j1 < th1 && yg + j1 < N; j1++) {
              var es1 = th1 >= 2 && j1 === th1 - 1 ? 0.915 : j1 === 0 ? 1.035 : 1.0, hR1 = 0.45 + 0.35 * Math.sin((Math.PI * (j1 + 0.5)) / Math.max(1, th1));
              for (x = 0; x < N; x++) {
                var slG = 1 + 0.035 * Math.sin((x / N) * Math.PI * 2 * fq + phG), wp = ((x + (ygi % 2) * wPer * 0.5) % wPer) / wPer;
                var c1 = s3(yc, sb * slG * es1);
                if (wp < 0.22) c1 = m3(c1, wrpC, ts > 0 ? 0.28 : 0.19); else if (wp < 0.36) c1 = s3(c1, 0.905);
                setPx(x, yg + j1, c1, hR1, (0.5 - hR1) * 1.2);
              }
            }
            yg += th1; ygi++;
          }
        } else if (p.k === 'stripe' && Array.isArray(p.s) && p.s.length >= 2) {
          var S = 0, yyS = 0, atS = 0;
          p.s.forEach(function (st) { S += Number(st[1]) || 0; });
          p.s.forEach(function (st) {
            var cS = hx2lin(st[0]); atS += Number(st[1]) || 0; var eS = Math.round((atS / Math.max(1e-4, S)) * N);
            for (; yyS < eS && yyS < N; yyS++) { var rj3 = 1 + (rng() - 0.5) * 0.03; for (x = 0; x < N; x++) setPx(x, yyS, s3(cS, rj3), 0.55, 0.1); }
          });
          var gCfg = p.g && typeof p.g === 'object' ? p.g : {}, GG = hx2lin(gCfg.c || '#E9D29A'), pr = Math.max(2, (Number(gCfg.p) || 2.5) / pxMm), dPer = N / Math.max(4, Math.round(N / Math.max(4, Math.round(2.3 / pxMm))));
          for (var gy = pr * 0.5; gy < N; gy += pr) {
            var r0 = Math.floor(gy), phg = rng() * Math.PI * 2, off = rng() * dPer;
            for (x = 0; x < N; x++) {
              idx = r0 * N + x; var cur = [linR[idx], linG[idx], linB[idx]], tw = 0.5 + 0.5 * Math.sin(((x + off) / dPer) * Math.PI * 2), bl = cl(0.14 + 0.64 * Math.pow(tw, 3.6) * (0.72 + 0.28 * Math.sin((x / N) * 18.85 + phg)), 0, 0.82);
              setPx(x, r0, m3(cur, GG, bl), 0.78, -0.9 * bl);
            }
          }
        } else if (p.k === 'jacq' && Array.isArray(p.c) && p.c.length >= 2) {
          var CL = hx2lin(p.c[0]), CD = hx2lin(p.c[1]), half = N >> 1, stC = Number(p.st) || 15, heraD = null;
          if (p.m === 'hera' && typeof document !== 'undefined' && patJacqMask) {
            var hCv = patJacqMask('hera', N, half);
            heraD = hCv.getContext('2d').getImageData(0, 0, N, half).data;
          }
          for (y = 0; y < half; y++) {
            var vJ = y / half, rw1 = 1 + 0.024 * Math.sin(y * 3.4) + (rng() - 0.5) * 0.02;
            for (x = 0; x < N; x++) {
              var mv = 0;
              if (heraD) mv = heraD[(y * N + x) * 4] / 255;
              else {
                var uJ = x / N, ph1 = uJ * 2.0 + vJ * 3.6 + 0.30 * Math.sin(uJ * 6.2832 + vJ * 4.4) + 0.14 * Math.sin(uJ * 12.5664 - vJ * 6.8 + 1.1) + 0.10 * Math.cos(uJ * 6.2832 - vJ * 9.0);
                var th1J = 0.06 + 0.26 * (0.5 + 0.5 * Math.sin(uJ * 6.2832 + vJ * 7.8 + 0.6)), e1 = cl((Math.sin(ph1 * 6.2832) - th1J) * 9.0 + 0.5, 0, 1);
                var ph2 = uJ * 1.0 - vJ * 2.4 + 0.22 * Math.cos(uJ * 6.2832 + vJ * 5.2), e2 = cl((Math.sin(ph2 * 6.2832) - 0.62) * 9.5 + 0.5, 0, 1);
                mv = Math.max(e1, e2 * 0.94);
              }
              var cJ = p.m === 'orion' ? m3(CL, CD, mv) : m3(CD, CL, mv), wvJ = 1 + 0.022 * Math.sin(x * 1.6 + (y % 2) * Math.PI);
              setPx(x, y, s3(cJ, rw1 * wvJ), 0.48 + 0.26 * mv, (0.5 - mv) * 0.6);
            }
          }
          for (y = half; y < N; y++) {
            var si = Math.min(stC - 1, Math.floor(((y - half) / half) * stC)), stCol = (si % 2 === 0) ? CD : CL, rw2 = 1 + 0.022 * Math.sin(y * 3.4) + (rng() - 0.5) * 0.02;
            for (x = 0; x < N; x++) setPx(x, y, s3(stCol, rw2 * (1 + 0.02 * Math.sin(x * 1.6 + (y % 2) * Math.PI))), 0.50 + 0.14 * (si % 2), 0.0);
          }
        } else {
          for (i = 0; i < tot; i++) { linR[i] = tLin[0]; linG[i] = tLin[1]; linB[i] = tLin[2]; heightF[i] = 0.5; roughF[i] = 0.0; alphaF[i] = 1.0; }
        }
        for (y = 0; y < (N >> 1); y++) {
          var yB = N - 1 - y, oA = y * N, oB = yB * N, tV;
          for (x = 0; x < N; x++) {
            var aI = oA + x, bI = oB + x;
            tV = linR[aI]; linR[aI] = linR[bI]; linR[bI] = tV;
            tV = linG[aI]; linG[aI] = linG[bI]; linG[bI] = tV;
            tV = linB[aI]; linB[aI] = linB[bI]; linB[bI] = tV;
            tV = heightF[aI]; heightF[aI] = heightF[bI]; heightF[bI] = tV;
            tV = roughF[aI]; roughF[aI] = roughF[bI]; roughF[bI] = tV;
          }
        }
      } else if (kind === 'hairline' || kind === 'pearl') {
        var isHair = kind === 'hairline';
        for (y = 0; y < N; y++) {
          ny = y / N;
          for (x = 0; x < N; x++) {
            nx = x / N; idx = y * N + x;
            if (isHair) {
              var stk = 0.58 * tNoise(nx, ny, 6, 256, seed + 9) + 0.42 * tNoise(nx, ny, 14, 160, seed + 31), md = 0.955 + 0.09 * stk;
              linR[idx] = tLin[0] * md; linG[idx] = tLin[1] * md; linB[idx] = tLin[2] * md; heightF[idx] = 0.40 + 0.22 * stk; roughF[idx] = (0.5 - stk) * 1.35;
            } else {
              var mot = tFbm(nx, ny, 38, 38, 3, seed + 13), flk = tNoise(nx, ny, 192, 192, seed + 47), lMsk = cl((mot - 0.36) * 2.0, 0, 1), mdP = 0.94 + 0.105 * lMsk + 0.045 * (flk - 0.5);
              linR[idx] = tLin[0] * mdP; linG[idx] = tLin[1] * mdP; linB[idx] = tLin[2] * mdP; heightF[idx] = 0.46 + 0.13 * lMsk + 0.045 * flk; roughF[idx] = (0.5 - lMsk) * 1.15 + (0.5 - flk) * 0.75;
            }
            alphaF[idx] = 1.0;
          }
        }
      } else {
        for (i = 0; i < tot; i++) { linR[i] = tLin[0]; linG[i] = tLin[1]; linB[i] = tLin[2]; heightF[i] = 0.5; roughF[i] = 0.0; alphaF[i] = baseOp; }
      }

      if (kind !== 'pat') {
        for (var pass = 0; pass < 2; pass++) {
          var sW = 0, sR = 0, sG = 0, sB = 0;
          for (i = 0; i < tot; i++) { var wt = alphaF[i]; sW += wt; sR += linR[i] * wt; sG += linG[i] * wt; sB += linB[i] * wt; }
          var ivW = sW > 1e-6 ? 1 / sW : 1 / tot, mR = sR * ivW, mG = sG * ivW, mB = sB * ivW;
          var kR = mR > 1e-5 ? tLin[0] / mR : 1, kG = mG > 1e-5 ? tLin[1] / mG : 1, kB = mB > 1e-5 ? tLin[2] / mB : 1;
          for (i = 0; i < tot; i++) { linR[i] = cl(linR[i] * kR, 0, 1); linG[i] = cl(linG[i] * kG, 0, 1); linB[i] = cl(linB[i] * kB, 0, 1); }
        }
      }
      var fW = 0, fR = 0, fG = 0, fB = 0;
      for (i = 0; i < tot; i++) { var fw = alphaF[i]; fW += fw; fR += linR[i] * fw; fG += linG[i] * fw; fB += linB[i] * fw; }
      var fMean = fW > 1e-6 ? [fR / fW, fG / fW, fB / fW] : tLin;
      var dE = kind === 'pat' ? 0.0 : dE76(lin2lab(fMean[0], fMean[1], fMean[2]), lin2lab(tLin[0], tLin[1], tLin[2]));
      return { linR: linR, linG: linG, linB: linB, alphaF: alphaF, heightF: heightF, roughF: roughF, finalMean: fMean, targetLin: tLin, deltaE: dE };
    }

    function getTiles(rawRecipe, sciScale) {
      var sc = sciScale != null ? sciScale : 1.0, rec = normalizeRecipe(rawRecipe), key = tileKey(rec, sc);
      if (tileCache.has(key)) { var hit = tileCache.get(key); tileCache.delete(key); tileCache.set(key, hit); return hit; }
      var fd = synthFields(rec, sc), mips = buildLinMips(fd.linR, fd.linG, fd.linB, fd.alphaF, TILE_PX);
      var cMap = new THREE.DataTexture(mips[0].data, TILE_PX, TILE_PX, THREE.RGBAFormat);
      cMap.colorSpace = THREE.SRGBColorSpace; cMap.mipmaps = mips; cMap.generateMipmaps = false;
      cMap.minFilter = THREE.LinearMipmapLinearFilter; cMap.magFilter = THREE.LinearFilter;
      cMap.wrapS = THREE.RepeatWrapping; cMap.wrapT = rec.weave.kind === 'pat' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      cMap.anisotropy = maxAniso; cMap.needsUpdate = true;

      var nStr = rec.surface.bumpMm < 0.03 ? rec.surface.bumpMm * 3.5 : cl(0.35 + rec.surface.bumpMm * 2.6, 0.15, 3.4);
      var nMap = new THREE.DataTexture(buildNormData(fd.heightF, TILE_PX, nStr), TILE_PX, TILE_PX, THREE.RGBAFormat);
      nMap.colorSpace = THREE.NoColorSpace; nMap.generateMipmaps = true; nMap.minFilter = THREE.LinearMipmapLinearFilter; nMap.magFilter = THREE.LinearFilter;
      nMap.wrapS = nMap.wrapT = THREE.RepeatWrapping; nMap.anisotropy = maxAniso; nMap.needsUpdate = true;

      var rMap = new THREE.DataTexture(buildRoughData(fd.roughF, rec.surface.roughness, rec.surface.roughSpread, TILE_PX), TILE_PX, TILE_PX, THREE.RGBAFormat);
      rMap.colorSpace = THREE.NoColorSpace; rMap.generateMipmaps = true; rMap.minFilter = THREE.LinearMipmapLinearFilter; rMap.magFilter = THREE.LinearFilter;
      rMap.wrapS = rMap.wrapT = THREE.RepeatWrapping; rMap.anisotropy = maxAniso; rMap.needsUpdate = true;

      var entry = { _key: key, _disposed: false, colorMap: cMap, normalMap: nMap, roughnessMap: rMap, tileM: rec.weave.tileCm / 100, deltaE: +fd.deltaE.toFixed(2), meanHex: lin2hx(fd.finalMean[0], fd.finalMean[1], fd.finalMean[2]), targetHex: lin2hx(fd.targetLin[0], fd.targetLin[1], fd.targetLin[2]), recipe: rec };      // 502번(4층): 원단 재질 캐시와 LRU 동기화·폐기 감지용 표시
      tileCache.set(key, entry);
      if (tileCache.size > MAX_TILES) {
        var oldK = tileCache.keys().next().value, oldE = tileCache.get(oldK);
        if (oldE) { oldE._disposed = true; oldE.colorMap.dispose(); oldE.normalMap.dispose(); oldE.roughnessMap.dispose(); }
        tileCache.delete(oldK);
      }
      return entry;
    }

    function touchTiles(entry) {      // 502번(4층): 재질 캐시 적중 시 연결된 타일도 최근 사용 순으로 갱신
      if (!entry || entry._disposed || !entry._key || !tileCache.has(entry._key)) return;
      var v = tileCache.get(entry._key);
      if (v === entry) { tileCache.delete(entry._key); tileCache.set(entry._key, v); }
    }

    // 실크 직물 벽지 PBR 캐시 (최대 4개)
    function getWallpaperPBR(wallHex) {
      var k = String(wallHex || '').toUpperCase();
      if (wallCache.has(k)) { var wh = wallCache.get(k); wallCache.delete(k); wallCache.set(k, wh); return wh; }
      var N = 512, lum = new Float32Array(N * N), y, x, ny, nx, meanL = 0;
      for (y = 0; y < N; y++) {
        ny = y / N; var rSl = Math.sin(ny * 42 * Math.PI * 2) * 0.16 + Math.sin(ny * 104 * Math.PI * 2) * 0.12;
        for (x = 0; x < N; x++) {
          nx = x / N; var cSl = Math.sin(nx * 36 * Math.PI * 2) * 0.12, ns = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          var v = cl(0.5 + 0.16 * Math.sin(nx * 128 * Math.PI * 2) + 0.18 * Math.sin(ny * 128 * Math.PI * 2) + rSl * 0.35 + cSl * 0.25 + ((ns - Math.floor(ns)) - 0.5) * 0.18, 0.08, 0.92);
          lum[y * N + x] = v; meanL += v;
        }
      }
      meanL /= N * N;
      var bLin = hx2lin(k), colD = new Uint8Array(N * N * 4), normD = new Uint8Array(N * N * 4), mask = N - 1;
      for (var i = 0; i < N * N; i++) {
        var g = cl(1.0 + (lum[i] - meanL) * 0.36, 0.86, 1.14);
        colD[i * 4] = Math.round(cl(l2s(bLin[0] * g), 0, 1) * 255); colD[i * 4 + 1] = Math.round(cl(l2s(bLin[1] * g), 0, 1) * 255);
        colD[i * 4 + 2] = Math.round(cl(l2s(bLin[2] * g), 0, 1) * 255); colD[i * 4 + 3] = 255;
      }
      for (y = 0; y < N; y++) {
        var ym = (y - 1) & mask, yp = (y + 1) & mask;
        for (x = 0; x < N; x++) {
          var xm = (x - 1) & mask, xp = (x + 1) & mask;
          var ddx = lum[y * N + xp] - lum[y * N + xm], ddy = lum[yp * N + x] - lum[ym * N + x];
          var lx = -ddx * 1.45, ly = -ddy * 1.45, inv = 1 / Math.sqrt(lx * lx + ly * ly + 1), ii = (y * N + x) * 4;
          normD[ii] = Math.round((lx * inv * 0.5 + 0.5) * 255); normD[ii + 1] = Math.round((ly * inv * 0.5 + 0.5) * 255);
          normD[ii + 2] = Math.round((inv * 0.5 + 0.5) * 255); normD[ii + 3] = 255;
        }
      }
      function mkWT(data, srgb) {
        var t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = maxAniso; t.needsUpdate = true; return t;
      }
      var res = { map: mkWT(colD, true), normalMap: mkWT(normD, false) };
      wallCache.set(k, res);
      if (wallCache.size > 4) { var ok = wallCache.keys().next().value, oe = wallCache.get(ok); oe.map.dispose(); oe.normalMap.dispose(); wallCache.delete(ok); }
      return res;
    }

    // 바닥 마루·타일·장판 PBR 노멀/거칠기 맵 공장 (425번 통합)
    function floorPBRMaps(n, L, pat, glV, rot) {
      var nD = new Uint8Array(n * n * 4), rD = new Uint8Array(n * n * 4), mask = n - 1, baseR = glV >= 0.15 ? 0.28 : glV >= 0.05 ? 0.48 : 0.76, y, x;
      for (y = 0; y < n; y++) {
        var ym = (y - 1) & mask, yp = (y + 1) & mask;
        for (x = 0; x < n; x++) {
          var xm = (x - 1) & mask, xp = (x + 1) & mask, v = L[y * n + x], ddx = L[y * n + xp] - L[y * n + xm], ddy = L[yp * n + x] - L[ym * n + x];
          var str = pat === 'vinyl' ? 0.45 : pat === 'tile' ? 0.90 : 1.25, lx = -ddx * str, ly = -ddy * str, iv = 1 / Math.sqrt(lx * lx + ly * ly + 1), ii = (y * n + x) * 4;
          var rx = rot ? ly : lx, ry = rot ? -lx : ly, rIdx = rot ? (x * n + (n - 1 - y)) * 4 : ii;
          nD[rIdx] = Math.round((rx * iv * 0.5 + 0.5) * 255); nD[rIdx + 1] = Math.round((ry * iv * 0.5 + 0.5) * 255); nD[rIdx + 2] = Math.round((iv * 0.5 + 0.5) * 255); nD[rIdx + 3] = 255;
          var rv = Math.round(cl(baseR + (v < 0.24 ? 0.22 : (0.5 - v) * 0.18), 0.18, 0.96) * 255);
          rD[rIdx] = rD[rIdx + 1] = rD[rIdx + 2] = rv; rD[rIdx + 3] = 255;
        }
      }
      function mkD(buf) {
        var t = new THREE.DataTexture(buf, n, n, THREE.RGBAFormat); t.colorSpace = THREE.NoColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = maxAniso4; t.needsUpdate = true; return t;
      }
      return { ntx: mkD(nD), rtx: mkD(rD) };
    }
    function floorEnvIntensity(glV) { return glV >= 0.15 ? 0.82 : glV >= 0.05 ? 0.64 : 0.48; }

    // 벽·천장·바닥 Paint 기본 재질 공장 (425번 통합)
    function createSurfaceMat(tex, surfaceOpts) {
      surfaceOpts = surfaceOpts || {};
      var envI = surfaceOpts.ceil ? 0.18 : surfaceOpts.wall ? 0.48 : 0.55;
      var m = new THREE.MeshStandardMaterial({
        color: 0xffffff, map: tex, roughness: 0.90, metalness: 0.0, envMapIntensity: envI,
        emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.0,      /* 481번: 색 안 고른 면 스스로 빛남 0.28 걷음(근원 없음) */
        polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
      });
      if (surfaceOpts.both) m.side = THREE.DoubleSide;
      m.userData.matKind = surfaceOpts.ceil ? 'ceil' : surfaceOpts.wall ? 'wall' : 'floor';
      return m;
    }

    // 우드 헤링본 리본끈 텍스처 캐시
    function getTapeTex() {
      if (tapeCache) return tapeCache;
      var W = 256, H = 256, hF = new Float32Array(W * H), colD = new Uint8Array(W * H * 4), normD = new Uint8Array(W * H * 4), x, y;
      for (y = 0; y < H; y++) {
        var ny = y / H;
        for (x = 0; x < W; x++) {
          var nx = x / W, hv = 0.5;
          if (nx < 0.09 || nx > 0.91) {
            var ex = nx < 0.09 ? nx / 0.09 : (1 - nx) / 0.09;
            hv = cl(0.48 + 0.24 * (0.5 + 0.5 * Math.sin(ny * 48 * Math.PI * 2)) + (Math.abs(ex - 0.82) < 0.14 ? -0.18 : 0.0), 0.1, 0.95);
          } else {
            var chev = 0.5 + 0.5 * Math.sin((Math.abs(nx - 0.5) * 18.0 + ny * 18.0) * Math.PI * 2);
            var wft = 0.5 + 0.5 * Math.sin(ny * 54 * Math.PI * 2 + Math.floor(nx * 24) * 1.1), wrp = 0.5 + 0.5 * Math.sin(nx * 48 * Math.PI * 2);
            hv = cl(0.18 + 0.56 * chev + 0.16 * wft + 0.10 * wrp, 0.04, 0.98);
          }
          var idx = y * W + x; hF[idx] = hv; var lum = Math.round(cl(0.66 + 0.42 * hv, 0, 1) * 255);
          colD[idx * 4] = colD[idx * 4 + 1] = colD[idx * 4 + 2] = lum; colD[idx * 4 + 3] = 255;
        }
      }
      var mX = W - 1, mY = H - 1;
      for (y = 0; y < H; y++) {
        var ym = (y - 1) & mY, yp = (y + 1) & mY;
        for (x = 0; x < W; x++) {
          var xm = (x - 1) & mX, xp = (x + 1) & mX, lx = -(hF[y * W + xp] - hF[y * W + xm]) * 2.4, ly = -(hF[yp * W + x] - hF[ym * W + x]) * 2.4, inv = 1 / Math.sqrt(lx * lx + ly * ly + 1), idx2 = (y * W + x) * 4;
          normD[idx2] = Math.round((lx * inv * 0.5 + 0.5) * 255); normD[idx2 + 1] = Math.round((ly * inv * 0.5 + 0.5) * 255); normD[idx2 + 2] = Math.round((inv * 0.5 + 0.5) * 255); normD[idx2 + 3] = 255;
        }
      }
      function mkT(d, srgb) {
        var t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = maxAniso; t.needsUpdate = true; return t;
      }
      tapeCache = { map: mkT(colD, true), normalMap: mkT(normD, false) };
      return tapeCache;
    }

    // 건축 부자재 단일 공장 (425번: 샷시·창대석·몰딩·레일·걸레받이·등기구)
    function arch(role, hex, extra) {
      var p = ARCH_PRESETS[role] || ARCH_PRESETS.model;
      var m = new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: p.roughness,
        metalness: p.metalness,
        envMapIntensity: p.envMapIntensity,
        polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
      });
      if (p.doubleSide) m.side = THREE.DoubleSide;
      if (extra) for (var k in extra) m[k] = extra[k];
      m.userData.matKind = 'arch';
      m.userData.archRole = role || 'model';
      archCount++;
      return m;
    }

    // 가구 공용 5종 PBR 텍스처 캐시 (409·425·447번: 두 장 다 받은 뒤에만 재질에 붙여 미로드 시 금속 반사 차단)
    function getFurnTex(kind, onLoad) {
      if (!kind) return null;
      if (furnTexCache[kind]) {
        if (onLoad && !furnTexCache[kind].onLoad) furnTexCache[kind].onLoad = onLoad;
        return furnTexCache[kind];
      }
      if (!furnTexLoader) furnTexLoader = new THREE.TextureLoader();
      var entry = { n: null, r: null, ready: false, pending: true, wait: [], onLoad: onLoad || null };
      furnTexCache[kind] = entry;
      var left = 2, failed = false;
      function done(ok) {
        if (furnTexCache[kind] !== entry) return;
        if (!ok) {
          failed = true;
          entry.pending = false;
          entry.wait.length = 0;
          return;
        }
        if (failed) return;
        if (--left > 0) return;
        entry.pending = false;
        entry.ready = true;
        var w = entry.wait.splice(0);
        for (var i = 0; i < w.length; i++) {
          var it = w[i];
          it.m.normalMap = entry.n;
          it.m.normalScale = new THREE.Vector2(it.ns, it.ns);
          it.m.roughnessMap = entry.r;
          it.m.needsUpdate = true;
        }
        if (entry.onLoad) entry.onLoad();
      }
      var mk = function (key, u) {
        var tx = furnTexLoader.load(u, function (t) {
          if (!entry[key] && t) entry[key] = t;
          done(true);
        }, undefined, function () {
          done(false);
        });
        if (tx) {
          tx.colorSpace = THREE.NoColorSpace;
          tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
          tx.anisotropy = maxAniso4;
          entry[key] = tx;
        }
        return tx;
      };
      mk('n', 'photos/texture/furn_' + kind + '_n.webp');
      mk('r', 'photos/texture/furn_' + kind + '_r.webp');
      return entry;
    }
    function furnTexPending() {      // 447번: 아직 받는 중인 가구 결 사진 묶음 수
      var n = 0;
      for (var fk in furnTexCache) {
        if (furnTexCache[fk] && furnTexCache[fk].pending) n++;
      }
      return n;
    }

    // 가구 · 가전 단일 재질 공장 (425번: room3d buildFurs + furn3d clone 덮어쓰기 통합)
    function makeFurnMat(it, slot, hex, tk, fOpts) {
      fOpts = fOpts || {};
      var isApp = !!(it && APPLIANCE[it.type]);
      var m;
      if (!hex) {
        m = new THREE.MeshStandardMaterial({
          color: 0xffffff, map: fOpts.hatchTex || null, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.45,
          emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.0      /* 481번: 색 안 고른 가구가 낮에 스스로 빛나던 0.25 걷음 — 빛 근원 없음(낮 닫힌 방 · 북향 흰 테이블이 벽의 3배 · 반사 지도로도 번짐). 흰 빗금 재질이라 방 빛만큼 밝게 보임 */
        });
      } else {
        var isFab = tk === 'fabric' || slot === 'soft' || slot === 'linen' || slot === 'shade';
        var isLth = tk === 'leather';
        var isCer = tk === 'ceramic';
        var isMet = tk === 'metal' || slot === 'leg' || slot === 'trim';
        var isScr = slot === 'screen', isMir = slot === 'mirror', isLed = slot === 'led';
        var bLin = hx2lin(hex);
        if (isFab && !isScr && !isMir && !isLed) {
          var fShCol = new THREE.Color().setRGB(cl(bLin[0] * 0.72 + 0.28, 0, 1), cl(bLin[1] * 0.72 + 0.28, 0, 1), cl(bLin[2] * 0.72 + 0.28, 0, 1), THREE.LinearSRGBColorSpace);
          m = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(hex), roughness: 0.88, metalness: 0.0,
            sheen: slot === 'shade' ? 0.28 : 0.42, sheenRoughness: 0.78, sheenColor: fShCol,
            envMapIntensity: 0.56
          });
        } else if ((isLth || isCer) && !isScr && !isMir && !isLed) {
          m = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(hex),
            roughness: isCer ? (isApp ? 0.38 : 0.36) : 0.48,
            metalness: 0.0,
            clearcoat: isCer ? 0.08 : 0.08,
            clearcoatRoughness: isCer ? 0.38 : 0.45,
            envMapIntensity: isCer ? 0.56 : 0.62
          });
        } else {
          var rg = isScr ? 0.14 : isMir ? 0.08 : isMet ? 0.36 : 0.66;
          var mt = isScr ? 0.15 : isMir ? 0.78 : isMet ? (isApp ? 0.38 : 0.42) : 0.0;
          var envI = isMir ? 0.95 : isMet ? 0.78 : isScr ? 0.68 : 0.62;
          m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: rg, metalness: mt, envMapIntensity: envI });
        }
        if (isLed) { m.emissive = new THREE.Color('#E8F2FF'); m.emissiveIntensity = 0.75; }
      }
      if (fOpts.vertexColors) m.vertexColors = true;
      if (tk && fOpts.applyTex && (hex || fOpts.fixedSlot)) {
        var tx = getFurnTex(tk, fOpts.onTexLoad);
        if (tx) {
          var ns = isApp ? 0.18 : (tk === 'fabric' ? 0.52 : tk === 'wood' ? 0.42 : 0.30);
          if (tx.ready) {
            m.normalMap = tx.n;
            m.normalScale = new THREE.Vector2(ns, ns);
            m.roughnessMap = tx.r;
          } else if (tx.pending) {
            tx.wait.push({ m: m, ns: ns });      // 447번: 두 장 다 받은 뒤 붙임
          }
        }
      }
      if (slot === 'shade' || fOpts.doubleSide) m.side = THREE.DoubleSide;
      m.transparent = !!(it && it.ghost);
      m.opacity = (it && it.ghost) ? 0.3 : 1;
      m.visible = !fOpts.hidden;
      m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 1;
      m.userData.own = true;
      m.userData.matKind = 'furn';
      return m;
    }

    // ─── 정석 천 광학 셰이더 훅 (403·418·425번: 표준 sheen 적용에 따라 중복 clothSoft 제거, 벨벳·실크·시접·속지 광학 투과 유지) ───
    function mkEmptyWins() { var a = [], i; for (i = 0; i < 6; i++) a.push(new THREE.Vector4(9, 9, 9, 9)); return a; }

    function attachHook(mat, localU, isSheer, hasFoldAO, isSlat) {
      mat.userData.pbrU = localU;
      mat.customProgramCacheKey = function () { return 'redam_mat3d_' + (isSheer ? 'S' : 'D') + (hasFoldAO ? 'F' : '') + (isSlat ? 'L' : ''); };
      mat.onBeforeCompile = function (shader) {
        for (var sk in sharedU) shader.uniforms[sk] = sharedU[sk];
        for (var lk in localU) shader.uniforms[lk] = localU[lk];
        var vHead = (hasFoldAO ? 'attribute float aFoldAO;\n' : '') + (isSlat ? 'attribute vec2 aSlatCoord;\n' : '') + 'varying vec3 vFabWorldPos;\nvarying vec2 vFabLocalXY;\nvarying float vFoldAO;\nvarying vec2 vSlatCoord;\nuniform vec2 uFabOff;\n';
        shader.vertexShader = vHead + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFabWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n\tvFabLocalXY = position.xy + uFabOff;\n\tvFoldAO = ' + (hasFoldAO ? 'aFoldAO;' : '1.0;') + '\n\tvSlatCoord = ' + (isSlat ? 'aSlatCoord;' : 'vec2(0.5, 1.0);'));

        var fHead = [
          'varying vec3 vFabWorldPos;\nvarying vec2 vFabLocalXY;\nvarying float vFoldAO;\nvarying vec2 vSlatCoord;',
          'uniform vec4 uWinRects[6];\nuniform float uWinBars[6];',
          'uniform vec3 uBackLightCol;\nuniform vec3 uCoveLightCol;\nuniform vec3 uCoveA;\nuniform vec3 uCoveB;\nuniform vec3 uClothLum;\nuniform float uWallRho;\nuniform vec4 uClothSunW;\nuniform vec4 uClothWin;',
          'uniform vec4 uFabLook;\nfloat rdmH(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }\nfloat rdmSlub(vec2 p) { vec2 q = p / vec2(0.055, 0.009); vec2 i = floor(q); vec2 f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(rdmH(i), rdmH(i + vec2(1.0, 0.0)), f.x), mix(rdmH(i + vec2(0.0, 1.0)), rdmH(i + vec2(1.0, 1.0)), f.x), f.y) * 2.0 - 1.0; }\nuniform float uBacklit;\nuniform float uHemY;\nuniform float uSheerFold;\nuniform float uScatterEdge;\nuniform float uFoldAOStr;\nuniform float uReflK;\nuniform float uFabT;',
          'uniform float uVelvetCore;\nuniform float uSilkLuster;\nuniform float uSilkSharp;\nuniform float uSilkAniso;\nuniform float uIsGapSheer;',
          'uniform float uMacroBreak;\nuniform float uPrivacyDiff;\nuniform float uSlatTilt;\nuniform float uSheerGather;\nuniform float uWeaveT;',
          'uniform sampler2D uBgSharp;\nuniform sampler2D uBgMed;\nuniform sampler2D uBgWide;\nuniform vec2 uSheerInvRes;\nuniform float uSheerOptOn;\nuniform float uSheerOptMode;\nuniform float uSheerBlurLvl;\nuniform float uClothSun;',
          'float fabWinSky(vec2 p) { float best = 0.0; for (int i = 0; i < 6; i++) { vec4 r = uWinRects[i]; if (r.x > r.y - 0.005) continue; float d = 0.12, ax = p.x - r.x, bx = p.x - r.y, ay = p.y - r.z, by = p.y - r.w; float sx = 0.5 * (ax / sqrt(ax * ax + d * d) - bx / sqrt(bx * bx + d * d)), sy = 0.5 * (ay / sqrt(ay * ay + d * d) - by / sqrt(by * by + d * d)); best = max(best, sx * sy); } return best; }',      /* 천 고침: 천에서 본 창(하늘빛이 드는 구멍)의 몫 — 창에서 d만큼 떨어진 천 자리에서 창 띠가 보이는 몫(2차원 띠 형상 계수 ½(a ÷ √(a² + d²) − b ÷ √(b² + d²)) 가로 × 세로). 창 가운데 1 · 창 테두리 0.5 · 테두리에서 d 밖 0.15 · 0.3 m 밖 0.04 — 하늘빛이 창 밖 벽 앞 천까지 옆으로 번짐. d 0.12 m = 커튼이 유리 앞에 걸리는 거리(기준 방 계산기 '벽 앞 천 자리'와 같음 — 짐작). 곧은 해는 해 각도대로 테두리가 또렷(wMask 그대로) */
'float fabWinMask(vec2 p, float e) {',
          '  float best = 0.0;',
          '  for (int i = 0; i < 6; i++) {',
          '    vec4 r = uWinRects[i]; if (r.x > r.y - 0.005) continue;',
          '    float mx = smoothstep(r.x - e, r.x + e, p.x) * (1.0 - smoothstep(r.y - e, r.y + e, p.x));',
          '    float my = smoothstep(r.z - e, r.z + e, p.y) * (1.0 - smoothstep(r.w - e, r.w + e, p.y));',
          '    float w = max(r.y - r.x, 0.05), bn = max(uWinBars[i], 1.0), u = (p.x - r.x) / w * bn;',
          '    float d = abs(u - floor(u + 0.5)) * w / bn;',
          '    float bars = 1.0 - 0.34 * (1.0 - smoothstep(0.018, 0.018 + e * 1.4, d));',
          '    best = max(best, mx * my * bars);',
          '  }',
          '  return best;',
          '}',
          'float fabMacroWave(vec3 wp) { return sin(wp.x * 7.3 + wp.y * 2.1) * cos(wp.y * 5.7 - wp.x * 3.1) * 0.5 + 0.5; }'
        ].join('\n');

        var fs = fHead + (isSheer ? '\n#define REDAM_KEEP\nvec3 redamKeep = vec3(0.0);' : '') + '\nfloat rdmLa = 0.0; float rdmK = 0.6; float rdmCeil = 0.0; float rdmPow = 1.0;\n' + shader.fragmentShader;      /* 484번: rdmLa = 국소 눈 맞춤 기준 밝기(창가림 천 뒷빛 갈래만 채움, 0이면 지금 화면 곡선 그대로) */      // 밤 고침: 속지만 — 속지를 지나 보이는 창밖 빛(아래 redamKeep)을 밤 색 빠짐(light3d.js NITE_GLSL)에서 뺌
        var mapPatch = ['#include <map_fragment>', 'if (uMacroBreak > 0.001) { diffuseColor.rgb *= (1.0 + (fabMacroWave(vFabWorldPos) - 0.5) * uMacroBreak); }', 'if (uFabT > 0.001) { float rI = clamp(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.02, 0.98), rS = rI * uReflK, kW = (rS + uFabT * uFabT * uWallRho / max(1.0 - rS * uWallRho, 0.05)) / rI; diffuseColor.rgb *= mix(kW, uReflK, fabWinMask(vFabLocalXY, uScatterEdge)); }'];      /* 천 고침: 창 앞(뒤가 어두운 창) 천 한 겹 = 한 겹 반사율 R(fabReflK) · 벽 앞 천 = 천을 지난 빛이 벽에서 되돌아와 다시 천을 지나는 몫까지(쿠벨카-뭉크 받침 식 R + T²ρ벽 ÷ (1 − Rρ벽) — 넥스 라이트 베이지 · 흰 벽 0.87이면 측색의 1.1배) */
        if (isSheer) {
          mapPatch.push(
            'float shRawAlpha = clamp(diffuseColor.a, 0.02, 0.992);',
            'float shDayEnergy = clamp(dot(uBackLightCol, vec3(0.333)) * 0.65, 0.0, 1.0);',
            'if (uSheerFold > 0.5) {',
            '  vec3 fN = normalize(vNormal); vec3 fV = normalize(vViewPosition);',
            '  float ndv = clamp(abs(dot(fN, fV)), 0.16, 1.0);',
            '  float optLayers = mix(1.0, 1.0 / pow(ndv, 0.80), 0.82) * max(1.0, uSheerGather);',
            '  float nightDense = mix(1.48, 1.0, shDayEnergy);',
            '  float effLayers = optLayers * nightDense;',
            '  if (uIsGapSheer > 0.5) { float holeK = smoothstep(0.35, 0.72, shRawAlpha); effLayers = mix(optLayers * 0.72 * nightDense, effLayers * 1.15, holeK); }',
            '  float aBeer = 1.0 - pow(1.0 - shRawAlpha, effLayers);',
            '  float hemBand = 1.0 - smoothstep(uHemY - 0.004, uHemY + 0.004, vFabWorldPos.y);',
            '  float aHem = 1.0 - pow(1.0 - aBeer, 1.85);',
            '  diffuseColor.a = clamp(mix(aBeer, aHem, hemBand * step(-5.0, uHemY)), 0.04, 0.985);',
            '}'
          );
        }
        fs = fs.replace('#include <map_fragment>', mapPatch.join('\n'));

        var lPatch = [];
        // #280 · 결정 #705: 사진 두께 — 결 그림 알파(실 마루 높음 · 실 사이 낮음). 얇은 자리일수록 뒷빛이 더 들고 속지는 더 비침(uWeaveT 0이면 그대로)
        if (!isSlat) lPatch.push('float wvH = 0.5;', '#ifdef USE_NORMALMAP', 'wvH = texture2D(normalMap, vNormalMapUv).a;', '#endif', 'float wvThin = mix(1.0, mix(1.55, 0.58, wvH), uWeaveT);');
        if (isSlat) {
          lPatch.push(
            'float slDay = clamp(dot(uBackLightCol, vec3(0.333)) * 0.65, 0.0, 1.0);',
            'float slClose = clamp(abs(uSlatTilt), 0.0, 1.0);',
            'float upFrac = 1.0 - vSlatCoord.x;',      // 434번: 창 쪽 끝(uu=1)이 항상 빛 방향 · 방 쪽 끝(uu=0)이 그늘 방향(위로 닫힘 반전 수정)
            'float isBotFace = step(vSlatCoord.y, -0.35);',
            'float shadCut = mix(0.36, 0.76, slClose);',
            'float penum = mix(0.28, 0.20, slClose);',
            'float litBand = smoothstep(shadCut - penum, shadCut + penum, upFrac);',
            'float ovCrease = 1.0 - smoothstep(0.90, 0.995, upFrac) * (0.18 + 0.24 * slClose);',
            'float minSh = mix(0.82, mix(0.70, 0.58, slClose), slDay);',
            'float slSh = mix(minSh, 1.12, litBand) * ovCrease * mix(1.0, mix(0.92, 0.82, slDay), isBotFace);',
            'outgoingLight *= slSh;',
            'if (slDay > 0.03) {',
            '  float slitBand = smoothstep(shadCut - 0.08, 0.90, upFrac) * (1.0 - smoothstep(0.93, 1.0, upFrac) * 0.44);',
            '  float wMaskSl = fabWinMask(vFabLocalXY, 0.04);',
            '  float tBoost = (0.32 + 0.52 * smoothstep(0.08, 0.88, slClose)) * mix(1.0, 0.52, isBotFace);',
            '  outgoingLight += mix(diffuseColor.rgb, vec3(1.0, 0.995, 0.99), 0.30) * uBackLightCol * slitBand * wMaskSl * tBoost * 0.30;',
            '}'
          );
        } else if (!isSheer) {
          lPatch.push(
            'vec3 pN = normalize(vNormal); vec3 pV = normalize(vViewPosition);',
            'float pNdv = clamp(abs(dot(pN, pV)), 0.05, 1.0);',
            'float cavAO = clamp(vFoldAO, 0.25, 1.0);',
            'vec3 mbAO = vec3(cavAO) / max(vec3(0.18), vec3(1.0) - diffuseColor.rgb * 0.66 * (1.0 - cavAO));',
            'outgoingLight *= mix(vec3(1.0), mbAO, uFoldAOStr);',
            'if (uVelvetCore > 0.01) {',
            '  float coreDepth = mix(1.0, 0.76, pow(pNdv, 1.25) * uVelvetCore);',
            '  float gHalo = pow(1.0 - pNdv, 2.0) * uVelvetCore * (0.45 + 0.55 * cavAO);',
            '  vec3 hTint = mix(diffuseColor.rgb, vec3(1.0, 0.99, 0.97), 0.26);',
            '  float ambL = clamp(dot(outgoingLight, vec3(0.33)) * 1.05, 0.0, 0.88);',      /* 천 고침: 바닥값 0.10 걷음 — 빛이 없어도 테가 빛나던 것(근원 없음) */
            '  outgoingLight = outgoingLight * coreDepth + hTint * gHalo * ambL * 0.34;',
            '}',
            'if (uSilkLuster > 0.01) {',
            '  float crest = mix(0.42 + 0.58 * cavAO, smoothstep(0.54, 0.99, cavAO), 0.35 + 0.65 * uSilkAniso);',
            '  vec3 halfV = normalize(normalize(vec3(-0.35, 0.40, 0.84)) + pV);',
            '  float sExp = mix(4.5, 16.0, uSilkSharp), shW = mix(0.26, 0.10, uSilkSharp);',
            '  float sBnd = pow(clamp(abs(dot(pN, halfV)), 0.0, 1.0), sExp), shBnd = exp(-pow((pNdv - 0.70) / shW, 2.0));',
            '  float rib = clamp(sBnd * 0.70 + shBnd * mix(0.38, 0.54, uSilkSharp), 0.0, 1.15) * crest;',
            '  vec3 sTint = mix(diffuseColor.rgb, vec3(1.0, 0.995, 0.985), mix(0.28, 0.44, uSilkSharp));',
            '  float rLit = clamp(dot(outgoingLight, vec3(0.33)) * 1.25, 0.0, 0.96);',      /* 천 고침: 바닥값 0.10 걷음 — 불 끈 밤 광택 천(블랑 등)에 빛 없이 윤기 띠가 빛나던 것 */
            '  outgoingLight = outgoingLight * mix(1.0, 0.83, (1.0 - rib * 0.55) * uSilkLuster) + sTint * rib * uSilkLuster * rLit * 0.64;',
            '}',
            'if (uHemY > -5.0) {',
            '  float dyHem = vFabWorldPos.y - uHemY;',
            '  float hemCr = exp(-pow((dyHem - 0.002) / 0.0032, 2.0)), hemRg = exp(-pow((dyHem + 0.003) / 0.0045, 2.0));',
            '  float stDot = smoothstep(0.45, 0.95, sin(vFabWorldPos.x * 520.0 + vFabWorldPos.z * 520.0)) * exp(-pow((dyHem - 0.0005) / 0.0018, 2.0));',
            '  float inHm = 1.0 - smoothstep(-0.003, 0.003, dyHem);',
            '  outgoingLight *= (1.0 - hemCr * 0.095 - stDot * 0.045 - inHm * 0.025) * (1.0 + hemRg * 0.045);',
            '}',
            'outgoingLight *= 1.0 + 0.03 * uFabLook.w * rdmSlub(vFabLocalXY);',      /* 485번: 린넨 결 — 굵은 실 마디(슬럽)는 앞에서 조금 더 밝게(±3%). 린넨 아닌 천은 uFabLook.w 0이라 그대로 */
            'if (uBacklit > 0.002) {',
            '  float wMask = fabWinMask(vFabLocalXY, uScatterEdge);',
            '  float hPas = mix(1.0, 0.50, (1.0 - smoothstep(uHemY - 0.005, uHemY + 0.005, vFabWorldPos.y)) * step(-5.0, uHemY));',
            '  float fPas = mix(0.52, 1.12, pow(pNdv, 0.75)) * (0.65 + 0.35 * cavAO);',
            '  vec3 fTint = mix(vec3(1.0), diffuseColor.rgb / max(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), 0.08), 0.62);',
            '  vec3 nWf = inverseTransformDirection(pN, viewMatrix); float kB = max(dot(nWf, uClothSunW.xyz), 0.0) / max(uClothWin.w, 0.05), kS = clamp(0.5 + 0.5 * dot(nWf, uClothWin.xyz), 0.0, 1.0) * (0.65 + 0.35 * cavAO);',
            '  rdmLa = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)) + dot(uClothLum, vec3(0.2126, 0.7152, 0.0722)) * uBacklit * (uClothSunW.w * wMask + (1.0 - uClothSunW.w) * fabWinSky(vFabLocalXY)) * hPas * (0.5 + 0.75 * abs(dot(normalize((viewMatrix * vec4(uClothWin.xyz, 0.0)).xyz), pV)));' + (hasFoldAO ? '' : ' rdmCeil = 0.90; rdmPow = 0.32;'),      /* 488번: 주름 없는 평평한 창가림(콤비 막힌·비치는 띠 · 롤)은 정면 밝기가 곡선 어깨 꼭대기(245+)에 쏠려 흰 포화 · 색 바램이 생기므로 문턱(0.90) 위에서 국소 노출 순응(0.32) 적용. 주름 겉지(hasFoldAO 있음)는 rdmCeil 0 그대로 */      /* 484번: 국소 눈 맞춤 기준 = 앞에서 받은 빛(그대로) + 편 천 뒷빛(주름 면 각도 kB · kS · 결 두께 몫을 빼고, 보는 각도는 편 천(창 방향 면)으로 셈 — 기준 방 계산기의 천 밝기와 같은 기준, 창 테두리 · 밑단처럼 천천히 바뀌는 몫만 남김) */
            '  outgoingLight += fTint / max(dot(fTint, vec3(0.2126, 0.7152, 0.0722)), 0.05) * uClothLum * uBacklit * (kB * uClothSunW.w * wMask + kS * (1.0 - uClothSunW.w) * fabWinSky(vFabLocalXY)) * hPas * wvThin * ((uFabLook.x + (1.0 - uFabLook.x) * pow(pNdv, uFabLook.y)) / (uFabLook.x + 2.0 * (1.0 - uFabLook.x) / (uFabLook.y + 2.0))) * (1.0 - 0.10 * uFabLook.w * rdmSlub(vFabLocalXY));',      /* 485번: 보는 각도 곡선을 원단별로 — v + (1 − v) cosθ^γ를 방에 뿜는 빛 총량이 같게 v + 2(1 − v) ÷ (γ + 2)로 나눔. 일반 겉지 v 0.4 · γ 1(= 483 (2 + 3cosθ) ÷ 4 그대로), 생활 암막 v 0.34 · γ 1.3(두꺼운 천 — 비스듬한 면이 더 어두움, 웹 제미나이 조사 짐작 값). 린넨 결: 굵은 실 마디는 덜 비침(±10%) */      /* 483번: 시선 두께 — 빛이 여러 번 흩어지며 지나는 두꺼운 천(겉지 · 생활 암막)에서 나오는 빛은 정면이 밝고 비스듬할수록 어두움(Eddington 근사: 밝기 ∝ 1 + 1.5 cosθ — 비스듬히 보면 천 속 더 얕은 층만 보임). 방에 뿜는 빛 총량이 같게 (2 + 3 cosθ) ÷ 4로 맞춤(정면 1.25 · 60° 0.875 · 옆 0.5) — 480의 '어느 쪽에서 봐도 같은 밝기'를 바꿈. 커튼 면광원 · 장부 천 밝기(빛 셈)는 그대로, 보이는 밝기만 — 주름 골 옆면이 마루보다 어두워 역광 커튼 주름이 살아남. 속지(얇은 천)는 따로 그대로 */      /* 천 고침: 천 면 휘도 = 원단 ②(uBacklit) × 천 뒤에 닿는 빛 ÷ π(uClothLum — 장부 cloth.lum) × 주름 면 각도 — 곧은 해(달 · 가로등) 몫 uClothSunW.w는 천 뒷면이 해를 보는 cos ÷ 평평한 천의 cos(kB — 해 반대로 돈 주름 면 · 골은 어둡게), 하늘 몫은 천 뒷면이 창 밖 반구를 보는 몫 (1 + cos) ÷ 2 × 주름 골 가림 cavAO(kS)와 창 가장자리 반그림자(fabWinSky). 보는 쪽 각도(fPas)는 걷음 — 천을 지나 퍼진 빛은 어느 쪽에서 봐도 같은 밝기(람베르트). 빛 색은 천 색 쪽(fTint, 밝기 1로 맞춤) — 전에는 천 반사 색 밝기 × 옛 배수 1.60 × 그림 값 bk */
            '}'
          );
        } else {
          lPatch.push(
            'vec3 sN = normalize(vNormal); vec3 sV = normalize(vViewPosition);',
            'float sNdv = clamp(abs(dot(sN, sV)), 0.14, 1.0), sCav = clamp(vFoldAO, 0.30, 1.0);',
            'float wMaskS = fabWinMask(vFabLocalXY, uScatterEdge), dayStr = clamp(dot(uBackLightCol, vec3(0.333)) * 0.62, 0.0, 1.0);',
            'float hemS = 1.0 - smoothstep(uHemY - 0.005, uHemY + 0.005, vFabWorldPos.y);',
            'vec3 sMbAO = vec3(sCav) / max(vec3(0.22), vec3(1.0) - diffuseColor.rgb * 0.58 * (1.0 - sCav));',
            'outgoingLight *= mix(vec3(1.0), sMbAO, 0.85);',
            'if (uSheerOptOn > 0.5 && uSheerOptMode > 0.5) {',
            '  vec2 sUv = clamp(gl_FragCoord.xy * uSheerInvRes, vec2(0.002), vec2(0.998));',
            '  vec3 bg0 = texture2D(uBgSharp, sUv).rgb;',
            '  vec3 bg1 = texture2D(uBgMed, sUv).rgb;',
            '  vec3 bg2 = texture2D(uBgWide, sUv).rgb;',
            '  float blBase = uSheerBlurLvl <= 0.5 ? 0.18 : (uSheerBlurLvl <= 1.5 ? 0.54 : (uSheerBlurLvl <= 2.5 ? 0.88 : 1.0));',
            '  float foldThick = clamp(1.0 - sNdv * (0.55 + 0.45 * sCav), 0.0, 1.0);',
            '  float gapSharp = uIsGapSheer > 0.5 ? (1.0 - smoothstep(0.32, 0.72, shRawAlpha)) * 0.24 : 0.0;',
            '  float blAmt = clamp(blBase + foldThick * 0.22 + (max(1.0, uSheerGather) - 1.0) * 0.18 - gapSharp, 0.0, 1.0);',
            '  vec3 bgBlur = blAmt < 0.5 ? mix(bg0, bg1, blAmt * 2.0) : mix(bg1, bg2, (blAmt - 0.5) * 2.0);',
            '  float bgLum = dot(bg2, vec3(0.2126, 0.7152, 0.0722));',
            '  float hemAtt = mix(1.0, 0.54, hemS * step(-5.0, uHemY));',
            '  float flTrans = pow(sNdv, 0.85) * (0.50 + 0.50 * sCav);',
            '  float scLvl = uSheerBlurLvl <= 0.5 ? 0.24 : (uSheerBlurLvl <= 1.5 ? 0.44 : (uSheerBlurLvl <= 2.5 ? 0.68 : 0.38));',
            '  float veilK = uSheerBlurLvl <= 0.5 ? 0.06 : (uSheerBlurLvl <= 1.5 ? 0.16 : (uSheerBlurLvl <= 2.5 ? 0.32 : 0.24));',
            '  vec3 fabTint = mix(vec3(1.0, 0.996, 0.990), diffuseColor.rgb, uSheerBlurLvl >= 2.5 ? 0.62 : 0.36);',
            '  float litGate = smoothstep(0.03, 0.42, bgLum) * clamp(0.35 + 0.65 * dayStr, 0.0, 1.0);',
            '  vec3 bgVeiled = mix(bgBlur, max(bgBlur, bg2 * 1.04), veilK * litGate);',
            '  vec3 fwdScatter = bg2 * fabTint * scLvl * flTrans * hemAtt * (0.45 + 0.55 * wMaskS) * clamp(uBacklit * 1.15, 0.25, 1.25) * max(uClothSun, 1.0);',      // 빛 장부 F: 뒤 풍경(하늘 몫) × 해 몫(light3d.js uClothSun = 장부 backSun)
            '#ifdef REDAM_NITE',
            '  if (uRedamNite.x > 0.001) { vec3 bkC = uBackLightCol / max(dot(uBackLightCol, vec3(0.2126, 0.7152, 0.0722)), 1e-6); float sunK = 1.0 - 1.0 / max(uClothSun, 1.0); vec3 fwL = fwdScatter / max(fabTint, vec3(0.05)); fwdScatter = mix(fwdScatter, fwdScatter * (1.0 - sunK) + dot(fwL, vec3(0.2126, 0.7152, 0.0722)) * sunK * fabTint * bkC, uRedamNite.x); }',
            '#endif',      // 밤 고침: 방 불 끈 밤 — 천에 닿는 빛 가운데 하늘 몫(1 ÷ uClothSun)은 뒤 그림 색 그대로, 나머지(가로등 · 곧은 달빛 몫 — 장부 backSun)는 그 빛 색(uBackLightCol — 가로등 주황 · 주백 · 하양 · 달빛)으로. 전에는 뒤 그림(밤하늘 · 나무 색)을 가로등 몫만큼 키워 가로등 색이 속지에 안 묻었음. 낮 · 방 불 켬은 uRedamNite.x 0이라 그대로(light3d.js가 REDAM_NITE를 붙임)
            '  float pleatDip = mix(1.0, mix(0.68, 1.06, flTrans), litGate * (0.35 + 0.45 * blAmt));',
            '  vec3 fabFront = outgoingLight * pleatDip;',
            '  float effA = clamp(diffuseColor.a * mix(1.0, mix(0.55, 1.22, wvH), uWeaveT), 0.05, 0.985);',
            '  outgoingLight = mix(bgVeiled, fabFront, effA) + fwdScatter * (0.35 + 0.65 * effA);',
            '  redamKeep = bgVeiled * (1.0 - effA) + fwdScatter * (0.35 + 0.65 * effA);',      /* 488번: 아래 편 속지 기준 rdmLa는 창밖 풍경(bgVeiled · bg2)을 화소 그대로 넣어 풍경 대비가 바뀌지 않게 하고 주름 각도(flTrans · pleatDip)만 편 천 기준으로 치환. 1층 outgoingLight · redamKeep은 그대로 */
            '  float shFlN = clamp(abs(dot(normalize((viewMatrix * vec4(uClothWin.xyz, 0.0)).xyz), sV)), 0.16, 1.0), shFlT = pow(shFlN, 0.85), shDip0 = mix(1.0, mix(0.68, 1.06, shFlT), litGate * (0.35 + 0.45 * blAmt));',
            '  vec3 shFlat = mix(bgVeiled, fabFront / max(pleatDip, 0.1) * shDip0, effA) + fwdScatter / max(flTrans, 0.05) * shFlT * (0.35 + 0.65 * effA);',
            '  rdmLa = dot(shFlat, vec3(0.2126, 0.7152, 0.0722)); rdmK = 0.42; rdmCeil = 1.10; rdmPow = 0.35;',
            '  diffuseColor.a = 1.0;',
            '} else if (dayStr > 0.02) {',
            '  float flTrans = pow(sNdv, 0.90) * (0.48 + 0.52 * sCav);',
            '  float hemAtt = mix(1.0, 0.56, hemS * step(-5.0, uHemY));',
            '  float yMsk = uIsGapSheer > 0.5 ? smoothstep(0.38, 0.78, shRawAlpha) : 0.35;',
            '  vec3 trCol = mix(vec3(1.0, 0.992, 0.978), diffuseColor.rgb, mix(0.28, 0.76, yMsk));',
            '  float silDip = mix(1.0, mix(0.62, 1.04, flTrans), wMaskS * dayStr * 0.78);',
            '  outgoingLight = outgoingLight * silDip + trCol * uBackLightCol * uBacklit * wMaskS * flTrans * hemAtt * mix(0.92, 0.54, yMsk) * wvThin;',
            '}'
          );
        }
        lPatch.push(
          'if (dot(uCoveLightCol, vec3(1.0)) > 0.001) {',
          '  vec3 cAB = uCoveB - uCoveA; float cAB2 = max(dot(cAB, cAB), 0.0001);',
          '  vec3 qBar = uCoveA + cAB * clamp(dot(vFabWorldPos - uCoveA, cAB) / cAB2, 0.0, 1.0);',
          '  vec3 toB = qBar - vFabWorldPos; float d2B = dot(toB, toB), dLB = sqrt(max(d2B, 0.002));',
          '  vec3 lDW = toB / dLB, lDV = normalize((viewMatrix * vec4(lDW, 0.0)).xyz), cN = normalize(normal);',
          '  float dirK = max(dot(cN, lDV), 0.0) * 0.72 + clamp(dot(cN, lDV) * 0.55 + 0.45, 0.0, 1.0) * 0.28;',
          '  float dMsk = smoothstep(-0.12, 0.24, lDW.y), att = 1.0 / (0.14 + d2B * 1.85 + dLB * 0.78);',
          '  outgoingLight += diffuseColor.rgb * uCoveLightCol * dirK * dMsk * att * mix(0.42, 1.0, clamp(vFoldAO, 0.30, 1.0));',
          '}',
          '#include <opaque_fragment>'
        );
        shader.fragmentShader = fs.replace('#include <opaque_fragment>', lPatch.join('\n')).replace('#include <tonemapping_fragment>', [
          '#if defined( TONE_MAPPING )',
          'vec3 rdmIn = gl_FragColor.rgb;',
          '#endif',
          '#include <tonemapping_fragment>',
          '#if defined( TONE_MAPPING )',
          'if (rdmLa > 1e-6) {',
          '  float rdmLp = max(dot(rdmIn, vec3(0.2126, 0.7152, 0.0722)), 1e-6), rdmR = clamp(rdmLp / rdmLa, 0.05, 20.0);',
          '  if (rdmCeil <= 0.0) {',
          '    vec3 rdmB = toneMapping(rdmIn / rdmR);',
          '    float rdmTm = max(dot(rdmB, vec3(0.2126, 0.7152, 0.0722)), 1e-4), rdmOrig = max(dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-4), rdmA = max(0.90, rdmTm);',
          '    float rdmO = rdmR <= 1.0 ? min(rdmOrig, rdmTm * pow(rdmR, 0.6)) : min(rdmOrig, rdmTm + (rdmA - rdmTm) * (1.0 - exp(-rdmTm * (rdmR - 1.0) / max(rdmA - rdmTm, 1e-4))));',
          '    float rdmW = smoothstep(0.58, 0.78, rdmTm);',
          '    if (rdmW > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, rdmB * (rdmO / rdmTm), rdmW);',
          '  } else {',
          '    float rdmE = rdmLa * toneMappingExposure, rdmW = smoothstep(rdmCeil * 0.85, rdmCeil * 1.15, rdmE);',
          '    if (rdmW > 0.0) {',
          '      float rdmG = rdmE > rdmCeil ? pow(rdmCeil / rdmE, 1.0 - rdmPow) : 1.0;',
          '      vec3 rdmB = toneMapping((rdmIn / rdmR) * rdmG);',
          '      float rdmTm = max(dot(rdmB, vec3(0.2126, 0.7152, 0.0722)), 1e-4), rdmOrig = max(dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 1e-4), rdmA = max(0.90, rdmTm);',
          '      float rdmO = rdmR <= 1.0 ? min(rdmOrig, rdmTm * pow(rdmR, rdmK)) : min(rdmOrig, rdmTm + (rdmA - rdmTm) * (1.0 - exp(-rdmTm * (rdmR - 1.0) / max(rdmA - rdmTm, 1e-4))));',
          '      gl_FragColor.rgb = mix(gl_FragColor.rgb, rdmB * (rdmO / rdmTm), rdmW);',
          '    }',
          '  }',
          '}',
          '#endif'
        ].join('\n'));      /* 484번: 국소 눈 맞춤(2층) — 사람 눈이 밝은 창가림을 볼 때 그 천 밝기에 맞추듯, 창가림 화소만: 바탕(편 천 밝기 rdmLa, 색은 그 화소 색 그대로)은 지금 화면 곡선으로 옮겨(rdmTm — 창 앞 · 벽 앞 · 가장자리 같은 바탕 밝기 차이는 지금 그대로), 결(rdmR = 화소 ÷ 바탕)은 평균보다 어두운 골은 실제 비를 지각 밝기 쪽으로 누그러뜨려(rdmTm × rdmR^0.6 — 지금은 곡선이 골까지 눌러 화면에서 5% 차이, 비 그대로면 골이 회색 줄처럼 짙음), 평균보다 밝은 마루는 rdmA(화면 0.90 = 244, 바탕이 그보다 밝으면 바탕) 쪽으로 부드럽게 멈춤(기울기 1에서 시작하는 지수 곡선 — 255로 붙지 않음). 바탕이 곡선이 아직 안 누르는 밝기(0.62 = 화면 약 207 아래 — 밤 · 그늘 진 천)면 지금 곡선 그대로(밤 색 빠짐 포함). 평평한 천(롤 · 콤비 막힌 띠)은 결이 1 안팎이라 지금과 같음. 화면 흐림 패스 없음(재질 경계에서 끊겨 후광 없음) · 벽 · 바닥 · 가구 · 속지 · 날개 화소는 rdmLa 0이라 그대로. 원래 화면 곡선 줄(#include <tonemapping_fragment>)은 그대로 두고 앞뒤에만 붙임 — light3d.js가 같은 줄 앞뒤에 밤 색 빠짐을 붙이므로(바꿔치면 커튼에서 밤 색 빠짐이 빠짐) */
      };
    }

    /* 천 고침: 빛이 지나는 천 한 겹의 반사율 ÷ 측색 반사율 — 측색 값(원단을 겹쳐 비치지 않게 잰 반사율 R∞, ISO 105-J01 · AATCC 측색 관례)과 원단표 투과 T로 쿠벨카-뭉크(1931) 한 겹 식: */
    //  (1 + R² − T²) ÷ 2R = (R∞ + 1/R∞) ÷ 2 → R = [s − √(s² − 4(1 − T²))] ÷ 2, s = R∞ + 1/R∞. 창 앞 한 겹은 지난 빛이 어두운 창으로 나가 버려 R만큼만 되비침(암막 T 0이면 R = R∞ 그대로).
    //  예: 넥스 라이트 베이지(측색 L 86.5 → R∞ 0.70) · T 0.58 → R 0.38(측색의 0.54배) · 울피치 같은 속지는 알파로 따로(여기선 1)
    function fabReflK(rec, l, isSh, isSlat) {
      if (isSh || isSlat || l.mode === 'blackout') return 1.0;
      var q = hx2lin(rec.baseHex), Ri = Math.max(0.02, Math.min(0.98, 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2])), T = Math.max(0, Math.min(0.95, l.backlit)), s = Ri + 1 / Ri;
      return Math.max(0.2, Math.min(1.0, (s - Math.sqrt(Math.max(0, s * s - 4 * (1 - T * T)))) / 2 / Ri));
    }
    // 천 · 블라인드 통합 생성 (425번: 모든 천을 MeshPhysicalMaterial + 표준 sheen으로 통합)
    function createFabricMat(rawRecipe, fOpts) {
      fOpts = fOpts || {};
      var rec = normalizeRecipe(rawRecipe), sciSc = fOpts.sciScale != null ? fOpts.sciScale : 1.0, tiles = getTiles(rec, sciSc);
      var s = rec.surface, g = rec.gloss, o = rec.optics, l = rec.light;
      var isSh = l.mode === 'sheerEven' || l.mode === 'sheerGap', isGap = l.mode === 'sheerGap', isMet = g.level === 'metal' || g.level === 'metalPaint';
      var isPerf = rec.category === 'alu' && rec.weave.kind === 'perf', isWd = rec.category === 'wood', isSlat = isWd || rec.category === 'alu';
      var hasAO = fOpts.hasFoldAO != null ? !!fOpts.hasFoldAO : (rec.category === 'drape' || rec.category === 'sheer');
      var vel01 = !isSh && !isMet && !isWd ? (o ? cl(o.velvetScore / 100, 0, 1) : (rec.weave.kind === 'dot' && s.sheen >= 0.35 ? 0.90 : 0.0)) : 0.0;
      var bLin = hx2lin(rec.baseHex);
      var spCol = new THREE.Color().setRGB(cl(bLin[0] * 0.62 + 0.38, 0, 1), cl(bLin[1] * 0.62 + 0.38, 0, 1), cl(bLin[2] * 0.62 + 0.38, 0, 1), THREE.LinearSRGBColorSpace);
      var shTint = s.sheenTint != null ? s.sheenTint : 0.24;
      var shCol = new THREE.Color().setRGB(cl(bLin[0] * (1 - shTint) + shTint, 0, 1), cl(bLin[1] * (1 - shTint) + shTint, 0, 1), cl(bLin[2] * (1 - shTint) + shTint, 0, 1), THREE.LinearSRGBColorSpace);
      var nScale = s.bumpMm < 0.03 ? cl(s.bumpMm * 4.0, 0.02, 0.12) : cl(0.14 + s.bumpMm * 1.05, 0.10, 1.35);
      var spec01 = o ? cl(o.specScore / 100, 0, 1) : null;
      var envInt = g.level === 'metal' ? 1.15 : g.level === 'metalPaint' ? 0.85 : g.level === 'woodCoat' ? 0.92 : spec01 != null ? (isSh ? 0.34 + spec01 * 0.16 : 0.34 + Math.pow(spec01, 0.70) * 0.54) : g.level === 'gloss' ? 0.84 : g.level === 'semi' ? 0.54 : 0.34;
      var mat;
      if (isWd || isMet) {
        mat = new THREE.MeshPhysicalMaterial({
          color: 0xffffff, map: tiles.colorMap, normalMap: tiles.normalMap, normalScale: new THREE.Vector2(nScale, nScale),
          roughness: 1.0, roughnessMap: tiles.roughnessMap, metalness: g.metalness,
          specularIntensity: g.specular, specularColor: g.level === 'metal' ? new THREE.Color(0xffffff) : spCol,
          clearcoat: g.clearcoat, clearcoatRoughness: g.clearcoatRough, envMapIntensity: envInt,
          side: isPerf ? THREE.DoubleSide : THREE.FrontSide, transparent: false, alphaTest: isPerf ? 0.45 : 0.0, opacity: 1.0, depthWrite: true
        });
      } else {
        var effSheen = isSh ? cl(s.sheen * 0.85, 0.08, 0.42) : cl(s.sheen, 0.04, 0.95);
        mat = new THREE.MeshPhysicalMaterial({
          color: 0xffffff, map: tiles.colorMap, normalMap: tiles.normalMap, normalScale: new THREE.Vector2(nScale, nScale),
          roughness: 1.0, roughnessMap: tiles.roughnessMap, metalness: 0.0,
          specularIntensity: cl(g.specular, 0.06, 0.96), specularColor: spCol,
          sheen: effSheen, sheenRoughness: cl(s.sheenRoughness, 0.32, 0.95), sheenColor: shCol,
          clearcoat: g.clearcoat, clearcoatRoughness: g.clearcoatRough, envMapIntensity: envInt,
          side: isSh ? THREE.DoubleSide : THREE.FrontSide, transparent: isSh, alphaTest: 0.0, opacity: 1.0,
          depthWrite: rec.category === 'sheer' ? true : !isSh
        });
      }

      var silkL = 0.0, silkS = 0.5, silkA = 0.7;
      if (!isSh && !isMet && !isWd) {
        if (o) { var sp = cl(o.specScore / 100, 0, 1); silkL = sp < 0.04 ? 0.0 : cl(Math.pow(sp, 0.42) * 0.355, 0.0, 0.39); silkS = cl(1.0 - (o.bandDeg - 18) / 42, 0.0, 1.0); silkA = cl(o.anisotropy, 0.0, 1.0); }
        else { silkL = g.level === 'gloss' ? 0.35 : g.level === 'semi' ? 0.18 : 0.0; silkS = g.level === 'gloss' ? 0.80 : 0.35; silkA = g.anisotropy > 0.01 ? cl(g.anisotropy * 1.8, 0.0, 1.0) : 0.7; }
      }
      var lU = {
        uFabOff: { value: new THREE.Vector2() }, uWinRects: { value: mkEmptyWins() }, uWinBars: { value: [1, 1, 1, 1, 1, 1] },
        uCoveA: { value: new THREE.Vector3(0, 99, 0) }, uCoveB: { value: new THREE.Vector3(0, 99, 0) },
        uFabLook: { value: new THREE.Vector4(l.look[0], l.look[1], l.look[2], l.look[3]) }, uBacklit: { value: l.backlit }, uHemY: { value: fOpts.hemY != null ? fOpts.hemY : -10.0 },
        uSheerFold: { value: isSh ? 1.0 : 0.0 }, uScatterEdge: { value: isSh ? 0.16 : 0.06 },
        uFoldAOStr: { value: hasAO ? 0.90 : 0.0 }, uVelvetCore: { value: cl(vel01 * 0.48, 0.0, 0.62) },
        uSilkLuster: { value: silkL }, uSilkSharp: { value: silkS }, uSilkAniso: { value: silkA },
        uIsGapSheer: { value: isGap ? 1.0 : 0.0 },
        uMacroBreak: { value: rec.weave.kind === 'grid' || rec.weave.kind === 'slub' ? 0.065 : rec.category === 'drape' ? 0.040 : 0.02 },
        uPrivacyDiff: { value: l.blurLevel >= 2 ? 1.0 : 0.0 }, uSlatTilt: { value: fOpts.slatTilt != null ? fOpts.slatTilt : 0.25 },
        uSheerGather: { value: fOpts.sheerGather != null ? fOpts.sheerGather : 1.0 },
        uSheerOptMode: { value: rec.category === 'sheer' && isSh ? 1.0 : 0.0 },
        uSheerBlurLvl: { value: l.blurLevel }, uReflK: { value: fabReflK(rec, l, isSh, isSlat) }, uFabT: { value: isSh || isSlat || l.mode === 'blackout' ? 0.0 : Math.min(0.95, l.backlit) }      /* 천 고침: 빛이 지나는 천 한 겹 반사율 ÷ 측색 반사율(위 fabReflK) */
      };
      // #280 · 결정 #705: 이 원단의 질감 사진이 있으면 — 결은 사진 면 방향, 색은 측색기 바탕색 × 사진 실 색 섞임(평균 1), 두께는 사진 높낮이
      lU.uWeaveT = { value: 0.0 };
      var wk = (rec.category === 'drape' || rec.category === 'sheer') && !isWd && !isMet ? weaveKey(rec) : null;
      if (wk) {
        mat.userData.weaveKey = wk;
        var wInfo = WV.list[wk], wRel = cl((wInfo.hSd || 0.25) / 0.25, 0.25, 1.6);      // 사진 결 대비(풀달 0.09 · 루피 0.38)로 원단마다 결 깊이가 다르게
        if (WV.on.n) weaveTex(wk, 'n', function (t) {
          if (mat.userData && mat.userData._disposed) return;      // 502번(4층): 캐시에서 밀려난 재질은 비동기 갱신 생략
          var ns = cl(0.62 * wRel * (WV.nStr || 1), 0.0, 3.0);
          mat.normalMap = t; mat.normalScale.set(ns, ns); mat.roughnessMap = null; mat.roughness = cl(s.roughness, 0.3, 1.0);
          lU.uWeaveT.value = WV.on.t ? 1.0 : 0.0; mat.needsUpdate = true;
        });
        if (WV.on.c && rec.category === 'drape') weaveTex(wk, 'c', function (t) {
          if (mat.userData && mat.userData._disposed) return;      // 502번(4층): 캐시에서 밀려난 재질은 비동기 갱신 생략
          var tl = hx2lin(tiles.targetHex);
          mat.map = t; mat.color.setRGB(tl[0] * 2, tl[1] * 2, tl[2] * 2, THREE.LinearSRGBColorSpace); lU.uMacroBreak.value = 0.0; mat.needsUpdate = true;
        });
      }
      attachHook(mat, lU, isSh, hasAO, isSlat);
      mat.userData.pbrTiles = tiles;
      mat.userData.pbrBaseBacklit = l.backlit;
      mat.userData.pbrManaged = true;
      mat.userData.matKind = 'fabric';
      return mat;
    }

    function createCombiSheerBandMat(rawRecipe) {
      var rec = normalizeRecipe(rawRecipe), bLin = hx2lin(rec.baseHex);
      var col = new THREE.Color().setRGB(cl(bLin[0] * 0.45 + 0.55, 0, 1), cl(bLin[1] * 0.45 + 0.55, 0, 1), cl(bLin[2] * 0.45 + 0.55, 0, 1), THREE.LinearSRGBColorSpace);
      var mat = new THREE.MeshPhysicalMaterial({
        color: col, roughness: 0.78, metalness: 0.0, sheen: 0.16, sheenRoughness: 0.82, sheenColor: col,
        envMapIntensity: 0.42, transparent: true, opacity: rec.light.combiSheerOpacity, depthWrite: false, side: THREE.DoubleSide
      });
      var lU = {
        uFabOff: { value: new THREE.Vector2() }, uWinRects: { value: mkEmptyWins() }, uWinBars: { value: [1, 1, 1, 1, 1, 1] },
        uCoveA: { value: new THREE.Vector3(0, 99, 0) }, uCoveB: { value: new THREE.Vector3(0, 99, 0) },
        uFabLook: { value: new THREE.Vector4(0.4, 1, 1, 0.0) }, uBacklit: { value: rec.light.combiSheerBk }, uHemY: { value: -10.0 }, uSheerFold: { value: 0.0 }, uScatterEdge: { value: 0.08 },
        uFoldAOStr: { value: 0.0 }, uVelvetCore: { value: 0.0 }, uSilkLuster: { value: 0.0 }, uSilkSharp: { value: 0.5 },
        uSilkAniso: { value: 0.0 }, uIsGapSheer: { value: 0.0 }, uMacroBreak: { value: 0.0 }, uPrivacyDiff: { value: 0.0 },
        uSlatTilt: { value: 0.0 }, uSheerGather: { value: 1.0 },
        uSheerOptMode: { value: 0.0 }, uSheerBlurLvl: { value: 0.0 }
      };
      attachHook(mat, lU, false, false, false);
      mat.userData.pbrBaseBacklit = rec.light.combiSheerBk;      // 485번: 원단표 blind.sheer ②(전엔 0.45 고정)
      mat.userData.pbrManaged = true;
      mat.userData.matKind = 'fabric';
      return mat;
    }

    function disposeAll() {
      tileCache.forEach(function (e) { e._disposed = true; e.colorMap.dispose(); e.normalMap.dispose(); e.roughnessMap.dispose(); });
      tileCache.clear();
      wallCache.forEach(function (e) { e.map.dispose(); e.normalMap.dispose(); });
      wallCache.clear();
      if (tapeCache) { tapeCache.map.dispose(); tapeCache.normalMap.dispose(); tapeCache = null; }
      for (var fk in furnTexCache) {
        if (furnTexCache[fk]) {
          if (furnTexCache[fk].n) furnTexCache[fk].n.dispose();
          if (furnTexCache[fk].r) furnTexCache[fk].r.dispose();
        }
      }
      furnTexCache = {};
    }

    return {
      resolveOptics: resolveOptics,
      normalizeRecipe: normalizeRecipe,
      recipeFromLayer: recipeFromLayer,
      getTiles: getTiles,
      touchTiles: touchTiles,      // 502번(4층): 원단 재질 캐시 적중 시 타일 LRU 갱신
      getWallpaperPBR: getWallpaperPBR,
      floorPBRMaps: floorPBRMaps,
      floorEnvIntensity: floorEnvIntensity,
      createSurfaceMat: createSurfaceMat,
      getTapeTex: getTapeTex,
      arch: arch,
      getFurnTex: getFurnTex,
      makeFurnMat: makeFurnMat,
      createFabricMat: createFabricMat,
      createCombiSheerBandMat: createCombiSheerBandMat,
      furnTexturesLoaded: function () { return Object.keys(furnTexCache); },
      furnTexPending: furnTexPending,
      disposeAll: disposeAll,
      stats: function () {
        return {
          factory: 'mat3d',
          tiles: tileCache.size,
          walls: wallCache.size,
          furnTex: Object.keys(furnTexCache),
          archCount: archCount
        };
      }
    };
  }

  global.RedamMat3D = {
    create: create,
    MEASURED: MEASURED,
    resolveOptics: resolveOptics,
    normalizeRecipe: normalizeRecipe,
    recipeFromLayer: recipeFromLayer
  };
})(typeof window !== 'undefined' ? window : globalThis);
