(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['outside3d.js']='20261460';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// outside3d.js — 입체 방 창밖 3D 무대 세트 4종: 아파트 · 주택가(가까운 집 입체 빌라 블록) · 산 · 도시(420·423·430번 · 문서 #1009 · #1029)
//  원칙: 바깥 재료에 빛을 그려 넣지 않고 방과 같은 해·하늘이 빛을 준다.
//  구조: 세트 묶음(고른 세트만 지연 생성 · 안 보이는 세트는 그림자 제외) / 공통 도구 / 아파트 / 주택가 / 산 / 도시.
//  좌표계(room3d.js와 동일): 0번 벽 바깥=-Z, 1번 벽 바깥=+X, 2번 벽 바깥=+Z, 3번 벽 바깥=-X, 단위 m.
(function (global) {
  'use strict';

  var D2R = Math.PI / 180;
  var FLOOR_H = 2.9;

  var SCN_INFO = {
    apt:   { max: 25, def: 12, fog: 0.0016,  seed: 20261209, ourDim: [50, 76, 13.2] },
    villa: { max: 5,  def: 3,  fog: 0.0011,  seed: 20261210, ourDim: [12, 15.6, 10] },
    mount: { max: 25, def: 9,  fog: 0.00042, seed: 20261211, ourDim: [50, 76, 13.2] },
    city:  { max: 25, def: 15, fog: 0.00062, seed: 20261212, ourDim: [50, 76, 13.2] }
  };

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 잡음 — 땅 높낮이 · 숲 얼룩. 한 겹(mkValue), 여러 겹(mkNoise), 능선 · 골짜기(mkRidged) (423번)
  function mkValue(seed) {
    function h(i, j) {
      var n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + seed) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    }
    return function (x, y) {
      var xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi;
      var u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b);
      return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), w);
    };
  }
  function mkNoise(seed) {
    var v = mkValue(seed);
    return function (x, y) {
      return (v(x, y) * 8 + v(x * 2.03 + 11.7, y * 2.03 + 5.2) * 4 + v(x * 4.1 + 3.1, y * 4.1 + 17.9) * 2 + v(x * 8.3 + 29.4, y * 8.3 + 1.3)) / 15;
    };
  }
  function mkRidged(seed, oct) {
    oct = oct || 4;
    var v = mkValue(seed);
    return function (x, y) {
      var a = 1, f = 1, s = 0, n = 0, w = 1, o, r;
      for (o = 0; o < oct; o++) {
        r = 1 - Math.abs(2 * v(x * f + o * 17.3, y * f + o * 9.1) - 1);
        r = r * r * w; w = clamp(r * 1.7, 0, 1);
        s += r * a; n += a; a *= 0.5; f *= 2.1;
      }
      return s / n;
    };
  }

  // 외부 three/addons 없이 오프라인으로 동작하는 경량 BufferGeometry 병합기(비인덱스 · 모든 속성 보존: position/normal/uv/color/aSeed 등) (420·423번)
  function mergeGeos(THREE, geos, useGroups) {
    var list = [], totalV = 0, i, g;
    for (i = 0; i < geos.length; i++) {
      g = geos[i];
      if (!g || !g.attributes || !g.attributes.position) continue;
      if (g.index) g = g.toNonIndexed();
      list.push(g);
      totalV += g.attributes.position.count;
    }
    var out = new THREE.BufferGeometry();
    if (!totalV) return out;
    var keys = Object.keys(list[0].attributes);
    var bufs = {}, sizes = {}, ki, k, a0;
    for (ki = 0; ki < keys.length; ki++) {
      k = keys[ki]; a0 = list[0].attributes[k];
      sizes[k] = a0.itemSize;
      bufs[k] = new Float32Array(totalV * a0.itemSize);
    }
    var off = 0;
    for (i = 0; i < list.length; i++) {
      g = list[i];
      var cnt = g.attributes.position.count;
      for (ki = 0; ki < keys.length; ki++) {
        k = keys[ki];
        var attr = g.attributes[k];
        if (attr) bufs[k].set(attr.array, off * sizes[k]);
      }
      if (useGroups) out.addGroup(off, cnt, i);
      off += cnt;
    }
    for (ki = 0; ki < keys.length; ki++) {
      k = keys[ki];
      out.setAttribute(k, new THREE.BufferAttribute(bufs[k], sizes[k]));
    }
    for (i = 0; i < list.length; i++) { if (list[i] !== geos[i]) list[i].dispose(); }
    return out;
  }

  // 하늘 고도별 기준 색 (시험판 2·3차 그대로)
  var SKY_RAMP = [
    { e: -12, z: [0.010, 0.014, 0.030], h: [0.040, 0.045, 0.070] },
    { e: -4,  z: [0.050, 0.080, 0.200], h: [0.420, 0.280, 0.300] },
    { e: 3,   z: [0.200, 0.320, 0.600], h: [0.950, 0.600, 0.360] },
    { e: 15,  z: [0.200, 0.400, 0.820], h: [0.740, 0.840, 0.940] },
    { e: 50,  z: [0.160, 0.360, 0.800], h: [0.680, 0.800, 0.940] }
  ];

  var SKY_VERT = 'varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
  var SKY_FRAG = [
    'uniform vec3 uZen,uHor,uSunCol,uSunDir; uniform float uDisk,uTime,uWxv,uNight,uCloudOn; varying vec3 vDir;',
    'float clHash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }',
    'float clNoise(vec2 p){',
    '  vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);',
    '  return mix(mix(clHash(i),clHash(i+vec2(1.,0.)),u.x),mix(clHash(i+vec2(0.,1.)),clHash(i+vec2(1.,1.)),u.x),u.y);',
    '}',
    'const mat2 CL_ROT = mat2(0.80, -0.60, 0.60, 0.80);',
    'float clFbm(vec2 p){',
    '  float v=0.0, a=0.52;',
    '  for(int i=0;i<5;i++){ v+=a*clNoise(p); p=CL_ROT*p*2.04+vec2(13.7,29.3); a*=0.50; }',
    '  return v;',
    '}',
    'void main(){ vec3 d=normalize(vDir); float y=d.y;',
    '  vec3 c=mix(uHor,uZen,pow(clamp(y,0.,1.),0.42));',
    '  if(y<0.) c=mix(uHor,uHor*0.5,clamp(-y*5.,0.,1.));',
    '  float sd=max(dot(d,uSunDir),0.);',
    '  c+=uSunCol*(pow(sd,5.)*0.08+pow(sd,60.)*0.22);',
    '  c+=uSunCol*uDisk*smoothstep(0.99975,0.99992,sd)*14.;',
    '  // [기법 ① 하늘 · #285] 구면 곡률 구름층(적운 + 높은 새털구름), 빛을 굽지 않고 uSunDir/uSunCol/uZen/uHor 실시간 연동',
    '  if(uCloudOn > 0.5 && y > 0.004){',
    '    float Re = 24.0;',
    '    // 상층 높은 새털구름 (고도 높음, 높은 하늘 밋밋함 해소)',
    '    float tHi = -Re*y + sqrt(Re*Re*y*y + 2.0*Re*1.55 + 2.40);',
    '    vec2 pHi = d.xz * tHi * 0.20 + vec2(uTime * 0.008, -uTime * 0.003);',
    '    float ciBase = clFbm(vec2(pHi.x * 1.85, pHi.y * 0.78) + vec2(3.1, 7.4));',
    '    float ciWisp = clFbm(vec2(pHi.x * 3.6 + ciBase * 1.4, pHi.y * 1.45));',
    '    float ciDen = smoothstep(0.45, 0.76, ciBase * 0.56 + ciWisp * 0.44) * smoothstep(0.012, 0.08, y) * (1.0 - 0.55 * clamp(uWxv * 0.5, 0.0, 1.0));',
    '    vec3 ciCol = mix(vec3(0.98, 0.985, 1.0), uHor * 1.15 + uSunCol * 0.42, 0.35);',
    '    ciCol = mix(ciCol, uHor * 1.35 + vec3(0.025, 0.032, 0.05), uNight);',
    '    c = mix(c, ciCol, ciDen * (0.50 * (1.0 - 0.45 * uNight)));',
    '    // 주 구름층 적운 (Cumulus / Stratocumulus · 창문 시야 y=0.06~0.28에 큼직한 뭉게구름 3~5덩어리)',
    '    float tLo = -Re*y + sqrt(Re*Re*y*y + 2.0*Re*0.82 + 0.67);',
    '    vec2 drift = vec2(uTime * 0.024, uTime * 0.008);',
    '    vec2 pLo = d.xz * tLo * 0.36 + drift + vec2(1.4, -0.7);',
    '    vec2 warp = vec2(clFbm(pLo * 0.52 + vec2(1.7, 9.2)), clFbm(pLo * 0.52 + vec2(8.3, 2.8)));',
    '    vec2 pW = pLo + (warp - 0.5) * 0.92;',
    '    float n1 = clFbm(pW);',
    '    float n2 = clFbm(pW * 2.25 + vec2(4.2, -3.1));',
    '    float raw = n1 * 0.68 + n2 * 0.32;',
    '    float wxDark = clamp(uWxv * 0.5, 0.0, 1.0);',
    '    float cov = mix(0.45, 0.22, wxDark);',
    '    float softness = mix(0.18, 0.26, wxDark);',
    '    float den = smoothstep(cov, cov + softness, raw);',
    '    // 해 방향 1-step 샘플링으로 구름 윗면 밝음 vs 밑면/반대쪽 입체 그림자 계산',
    '    vec2 sunStep = normalize(uSunDir.xz + vec2(0.001)) * 0.28;',
    '    float rawSun = clFbm(pW + sunStep) * 0.68 + clFbm((pW + sunStep) * 2.25 + vec2(4.2, -3.1)) * 0.32;',
    '    float denSun = smoothstep(cov, cov + softness, rawSun);',
    '    float litFactor = clamp(0.46 + (den - denSun) * 2.45 + (1.0 - den) * 0.28, 0.0, 1.0);',
    '    // 구름 햇빛면 색 · 그늘면 색 (방과 같은 해·하늘 색에서만 파생, 결정 #677)',
    '    float sunUp = smoothstep(-0.08, 0.20, uSunDir.y);',
    '    vec3 skyAmb = mix(uHor, uZen, 0.45);',
    '    vec3 clBright = mix(vec3(1.06, 1.05, 1.03), vec3(0.74, 0.77, 0.82), wxDark * 0.65) * (0.28 + 0.72 * sunUp) + uSunCol * (0.36 * sunUp);',
    '    vec3 clShadow = mix(skyAmb * 0.52, uHor * 0.56, 0.45) * mix(1.0, 0.72, wxDark);',
    '    // 노을 때 구름 밑면·가장자리 따뜻한 황금/복숭아빛 반사',
    '    float sunsetK = (1.0 - smoothstep(0.04, 0.34, uSunDir.y)) * smoothstep(-0.10, 0.01, uSunDir.y);',
    '    clBright = mix(clBright, uHor * 1.15 + uSunCol * 0.72, sunsetK * 0.78);',
    '    clShadow = mix(clShadow, mix(uZen * 0.55, uHor * 0.58, 0.55), sunsetK * 0.65);',
    '    vec3 clCol = mix(clShadow, clBright, litFactor);',
    '    // 해 근처 실버 라이닝 (전방 산란)',
    '    clCol += uSunCol * pow(sd, 7.0) * (1.0 - den * 0.45) * 0.52 * sunUp;',
    '    // 밤 구름: 도시 광해와 밤하늘에 은은히 비치는 남색 밤구름',
    '    vec3 nightCl = mix(uZen * 0.55, uHor * 1.75 + vec3(0.025, 0.032, 0.052), litFactor * 0.85);',
    '    clCol = mix(clCol, nightCl, uNight);',
    '    // 지평선 아주 아래(4도 미만)에서만 대기 안개에 용해 -> 창문 시야 구름 선명하게 보존',
    '    float horFade = smoothstep(0.010, 0.068, y);',
    '    float alpha = clamp(den * mix(0.90, 0.96, wxDark) * horFade, 0.0, 0.96);',
    '    vec3 clFinal = mix(uHor, clCol, smoothstep(0.012, 0.088, y));',
    '    c = mix(c, clFinal, alpha);',
    '  }',
    '  gl_FragColor=vec4(c,1.);',
    '  #include <tonemapping_fragment>',
    '  #include <colorspace_fragment>',
    '}'
  ].join('\n');

  function create(THREE, renderer, opts) {
    opts = opts || {};
    var onEnvReady = typeof opts.onEnvReady === 'function' ? opts.onEnvReady : null;
    var maxTex = renderer && renderer.capabilities ? renderer.capabilities.maxTextureSize : 4096;
    var smReq = (typeof window !== 'undefined' && window.__OUT_SM) || opts.shadowSize || 4096;
    var SM_OUT = Math.min(smReq, maxTex);
    var townShadowOn = opts.townShadow !== false;

    var texList = [];
    var geoList = [];
    var matList = [];
    function trackGeo(g) { geoList.push(g); return g; }
    function trackMat(m) { matList.push(m); return m; }

    function tex(w, h, draw, o) {
      o = o || {};
      var srgb = o.srgb !== false, repeat = o.repeat !== false;
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = Math.min(4, renderer && renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 4);
      texList.push(t);
      return t;
    }

    var out = new THREE.Scene();
    var world = new THREE.Group();
    out.add(world);

    // 앞쪽 65m 집중 그림자 경계 서서히 흐림 처리 (문서 #1032 · 55~65m 경계 칼선 제거 · 실내 셰이더 무간섭)
    var SOFT_SHADOW_CHUNK = null;
    function getSoftShadowChunk() {
      if (SOFT_SHADOW_CHUNK !== null) return SOFT_SHADOW_CHUNK;
      var src = THREE.ShaderChunk && THREE.ShaderChunk.shadowmap_pars_fragment;
      if (!src || src.indexOf('return mix( 1.0, shadow, shadowIntensity );') < 0) {
        SOFT_SHADOW_CHUNK = '';
        return SOFT_SHADOW_CHUNK;
      }
      var ptIdx = src.indexOf('float getPointShadow(');
      var head = ptIdx >= 0 ? src.slice(0, ptIdx) : src;
      var tail = ptIdx >= 0 ? src.slice(ptIdx) : '';
      var fadeCode = [
        '{ vec2 _sfD = abs( shadowCoord.xy - 0.5 ) * 2.0;',
        '  float _sfEdge = max( _sfD.x, _sfD.y );',
        '  float _sfCirc = length( _sfD ) * 0.90;',
        '  float _sfFade = 1.0 - smoothstep( 0.80, 0.99, max( _sfEdge, _sfCirc ) );',
        '  shadow = mix( 1.0, shadow, _sfFade ); }',
        'return mix( 1.0, shadow, shadowIntensity );'
      ].join('\n');
      SOFT_SHADOW_CHUNK = head.split('return mix( 1.0, shadow, shadowIntensity );').join(fadeCode) + tail;
      return SOFT_SHADOW_CHUNK;
    }
    function applyShadowEdgeFade(mat) {
      if (!mat || mat.userData._sfEdge) return;
      if (!mat.isMeshStandardMaterial && !mat.isMeshLambertMaterial && !mat.isMeshPhongMaterial) return;
      mat.userData._sfEdge = true;
      var prevOBC = mat.onBeforeCompile;
      var prevKey = mat.customProgramCacheKey;
      mat.customProgramCacheKey = function () {
        // #274: 따로 이름이 없는 재질은 기본 이름이 '감싼 함수 글자'라 모두 같아져, 먼저 만든 셰이더(아파트 밤 불빛)를
        // 주택가 벽이 빌려 쓰던 문제(아파트 밤 → 주택가 밤에서 창밖이 네모 조각으로 깨짐) — 원래 함수 글자로 이름을 지음
        var k = prevKey ? prevKey.call(this) : '';
        if (k === this.onBeforeCompile.toString()) k = prevOBC ? prevOBC.toString() : '';
        return k + '|sfEdge65';
      };
      mat.onBeforeCompile = function (sh, ren) {
        if (prevOBC) prevOBC.call(this, sh, ren);
        var chunk = getSoftShadowChunk();
        if (chunk && sh.fragmentShader.indexOf('#include <shadowmap_pars_fragment>') >= 0) {
          sh.fragmentShader = sh.fragmentShader.replace('#include <shadowmap_pars_fragment>', chunk);
        }
      };
    }

    // 바깥 재료는 어느 창 구멍이든(스텐실 ≠ 0) 그 안에서만 그려진다(창별 1..250 난간 격리와 공존)
    function portalize(m) {
      var arr = Array.isArray(m) ? m : [m];
      for (var i = 0; i < arr.length; i++) {
        var mat = arr[i];
        if (!mat) continue;
        mat.stencilWrite = true;
        mat.stencilRef = 0;
        mat.stencilFunc = THREE.NotEqualStencilFunc;
        mat.stencilFail = mat.stencilZFail = mat.stencilZPass = THREE.KeepStencilOp;
        applyShadowEdgeFade(mat);
      }
    }

    /* ═════════ 부품 1: 공용 재료 그림 — 빛을 그려 넣지 않는다(색과 재질만) ═════════ */
    var TW = 16.8, FW = 1024, FHP = 256;
    function fx(m) { return m / TW * FW; }
    function fy(m) { return FHP - m / FLOOR_H * FHP; }
    var WIN = [['L', 2.6, 3.6, 0.47, 2.78, 1], ['b', 0.5, 1.6, 1.15, 2.62, 2], ['b', 6.6, 1.4, 1.15, 2.62, 3]];
    var WINS = [];
    for (var wi = 0; wi < WIN.length; wi++) {
      var u = WIN[wi];
      WINS.push(u);
      WINS.push([u[0], TW - u[1] - u[2], u[2], u[3], u[4], u[5]]);
    }
    function rect(g, x, y0, w, y1) { g.fillRect(fx(x), fy(y1), fx(w), fy(y0) - fy(y1)); }
    function panes(k, x, w) {
      return k === 'L'
        ? [[x + 0.03, w / 3 - 0.06], [x + w / 3 + 0.03, w / 3 - 0.06], [x + 2 * w / 3 + 0.03, w / 3 - 0.06]]
        : [[x, w / 2 - 0.025], [x + w / 2 + 0.025, w / 2 - 0.025]];
    }

    // 정면 그림 3장 자리(추후 그림 파일로 바로 갈아 끼울 수 있게 유지)
    var facadeTex = tex(FW, FHP, function (g, W, H) {
      g.fillStyle = '#d6d2ca'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#e7e4dd'; rect(g, 0, 0, TW, 0.42);
      g.fillStyle = '#5a5e64';
      var cols = [[2.1, 0.5], [6.2, 0.4]], ci;
      for (ci = 0; ci < cols.length; ci++) {
        rect(g, cols[ci][0], 0, cols[ci][1], FLOOR_H);
        rect(g, TW - cols[ci][0] - cols[ci][1], 0, cols[ci][1], FLOOR_H);
      }
      g.fillStyle = 'rgba(50,50,52,.38)';
      g.fillRect(0, fy(0.42) - 1, W, 2); g.fillRect(0, H - 2, W, 2);
      g.fillRect(fx(8.4) - 1, 0, 2, H); g.fillRect(0, 0, 1, H);
      // [기법 #278] 층간 슬래브·발코니 아래 접촉 그늘(Baked AO) + 수직 빗물 얼룩 굽기
      var slabAo = g.createLinearGradient(0, 0, 0, fy(FLOOR_H - 0.48));
      slabAo.addColorStop(0, 'rgba(22,24,28,0.22)');
      slabAo.addColorStop(0.55, 'rgba(26,28,32,0.08)');
      slabAo.addColorStop(1, 'rgba(26,28,32,0)');
      g.fillStyle = slabAo; g.fillRect(0, 0, W, fy(FLOOR_H - 0.48));
      var ledgeAo = g.createLinearGradient(0, fy(0.42), 0, fy(0.0));
      ledgeAo.addColorStop(0, 'rgba(30,32,36,0.16)');
      ledgeAo.addColorStop(0.5, 'rgba(30,32,36,0.05)');
      ledgeAo.addColorStop(1, 'rgba(20,22,26,0.14)');
      g.fillStyle = ledgeAo; g.fillRect(0, fy(0.42), W, H - fy(0.42));
      for (var i = 0; i < WINS.length; i++) {
        var k = WINS[i][0], x = WINS[i][1], w = WINS[i][2], y0 = WINS[i][3], y1 = WINS[i][4];
        // 창턱 아래 빗물 때(drip weathering) + 창틀 주변 미세 그늘
        var sillGr = g.createLinearGradient(0, fy(y0), 0, fy(Math.max(0.02, y0 - 0.52)));
        sillGr.addColorStop(0, 'rgba(34,36,38,0.26)');
        sillGr.addColorStop(0.45, 'rgba(42,44,46,0.10)');
        sillGr.addColorStop(1, 'rgba(42,44,46,0)');
        g.fillStyle = sillGr; rect(g, x - 0.04, Math.max(0.02, y0 - 0.52), w + 0.08, y0);
        // 창 양쪽 모서리 빗물 줄기
        g.fillStyle = 'rgba(38,40,42,0.12)';
        rect(g, x - 0.05, Math.max(0.04, y0 - 0.42), 0.14, y0);
        rect(g, x + w - 0.09, Math.max(0.04, y0 - 0.42), 0.14, y0);
        g.fillStyle = '#26292e'; rect(g, x - 0.07, y0 - 0.07, w + 0.14, y1 + 0.07);
        g.fillStyle = '#2d3540'; rect(g, x, y0, w, y1);
        g.fillStyle = '#26292e';
        if (k === 'L') { rect(g, x + w / 3 - 0.03, y0, 0.06, y1); rect(g, x + 2 * w / 3 - 0.03, y0, 0.06, y1); }
        else rect(g, x + w / 2 - 0.025, y0, 0.05, y1);
        if (k === 'L') {
          g.fillStyle = 'rgba(214,232,226,.22)'; rect(g, x, y0, w, y0 + 1.05);
          g.fillStyle = '#c2c5c8'; rect(g, x, y0 + 1.05, w, y0 + 1.09);
        }
      }
    });
    var maskTex = tex(FW, FHP, function (g, W, H) {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (var i = 0; i < WINS.length; i++) {
        var k = WINS[i][0], x = WINS[i][1], w = WINS[i][2], y0 = WINS[i][3], y1 = WINS[i][4], id = WINS[i][5];
        g.fillStyle = 'rgb(0,' + (id * 32) + ',0)'; rect(g, x - 0.12, y0 - 0.1, w + 0.24, y1 + 0.1);
        g.fillStyle = 'rgb(255,0,0)';
        var ps = panes(k, x, w);
        for (var j = 0; j < ps.length; j++) rect(g, ps[j][0], y0, ps[j][1], y1);
      }
    }, { srgb: false });
    var mask2Tex = tex(FW, FHP, function (g, W, H) {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (var i = 0; i < WINS.length; i++) {
        var x = WINS[i][1], w = WINS[i][2], y0 = WINS[i][3], y1 = WINS[i][4];
        var gr = g.createLinearGradient(fx(x), 0, fx(x + w), 0);
        gr.addColorStop(0, 'rgb(0,0,0)'); gr.addColorStop(1, 'rgb(255,0,0)'); g.fillStyle = gr; rect(g, x, y0, w, y1);
        gr = g.createLinearGradient(0, fy(y0), 0, fy(y1));
        gr.addColorStop(0, 'rgb(0,0,0)'); gr.addColorStop(1, 'rgb(0,255,0)'); g.fillStyle = gr; rect(g, x, y0, w, y1);
      }
    }, { srgb: false });
    var sideTex = tex(256, 256, function (g, W, H) {
      g.fillStyle = '#dbd8d1'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(50,50,52,.22)'; g.fillRect(0, H - 2, W, 2); g.fillRect(0, 0, 1, H);
    });
    var grassTex = tex(512, 512, function (g, W, H) {
      var r = rng(11); g.fillStyle = '#5f7a3d'; g.fillRect(0, 0, W, H);
      for (var i = 0; i < 9000; i++) {
        g.fillStyle = 'hsl(' + lerp(72, 104, r()) + ' ' + lerp(26, 44, r()) + '% ' + lerp(24, 38, r()) + '%)';
        g.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 4);
      }
    });
    var paveTex = tex(256, 256, function (g, W, H) {
      var r = rng(5); g.fillStyle = '#8d8a84'; g.fillRect(0, 0, W, H);
      for (var y = 0; y < 8; y++) for (var x = 0; x < 4; x++) {
        var l = lerp(50, 60, r()); g.fillStyle = 'hsl(36 5% ' + l + '%)';
        g.fillRect(x * 64 + (y % 2 ? 32 : 0) - 64 + 1, y * 32 + 1, 62, 30);
        g.fillRect(x * 64 + (y % 2 ? 32 : 0) + 1, y * 32 + 1, 62, 30);
      }
    });
    var macroTex = tex(256, 256, function (g, W, H) {
      var r = rng(77); g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
      for (var i = 0; i < 300; i++) {
        var x = r() * W, y = r() * H, rad = 12 + r() * 44, v = r() < 0.5 ? 255 : 0;
        var offs = [-W, 0, W], oy = [-H, 0, H];
        for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) {
          var gr = g.createRadialGradient(x + offs[a], y + oy[b], 0, x + offs[a], y + oy[b], rad);
          gr.addColorStop(0, 'rgba(' + v + ',' + v + ',' + v + ',.17)');
          gr.addColorStop(1, 'rgba(' + v + ',' + v + ',' + v + ',0)');
          g.fillStyle = gr; g.fillRect(x + offs[a] - rad, y + oy[b] - rad, rad * 2, rad * 2);
        }
      }
    }, { srgb: false });
    var townTex = tex(256, 256, function (g, W, H) {
      var r = rng(9); g.fillStyle = '#8e8b85'; g.fillRect(0, 0, W, H);
      for (var i = 0; i < 2600; i++) {
        g.fillStyle = 'hsl(' + lerp(25, 60, r()) + ' ' + lerp(2, 9, r()) + '% ' + lerp(46, 62, r()) + '%)';
        g.fillRect(r() * W, r() * H, 2 + r() * 5, 2 + r() * 5);
      }
    });
    var roadTex = tex(64, 256, function (g, W, H) {
      var r = rng(4); g.fillStyle = '#47494c'; g.fillRect(0, 0, W, H);
      for (var i = 0; i < 500; i++) {
        g.fillStyle = 'hsl(220 3% ' + lerp(25, 34, r()) + '%)'; g.fillRect(r() * W, r() * H, 2, 2);
      }
      g.fillStyle = '#d9d6cc'; g.fillRect(31, 0, 2, 120);
      g.fillStyle = '#b9b7b0'; g.fillRect(2, 0, 1, H); g.fillRect(61, 0, 1, H);
    });
    function leafTex(seed, n, h0, h1, l0, l1, needle, lf) {
      lf = lf == null ? 1 : lf;
      return tex(256, 256, function (g, W, H) {
        var r = rng(seed);
        for (var i = 0; i < n; i++) {
          var a = r() * 6.283, d = Math.sqrt(r()) * 0.43 * W;
          g.save(); g.translate(W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d); g.rotate(r() * 3.1416);
          g.fillStyle = 'hsl(' + lerp(h0, h1, r()) + ' ' + lerp(30, 50, r()) + '% ' + lerp(l0, l1, r()) + '%)';
          g.beginPath();
          if (needle) g.ellipse(0, 0, 15 + r() * 10, 1.7 + r() * 1.3, 0, 0, 6.283);
          else g.ellipse(0, 0, (13 + r() * 9) * lf, (6 + r() * 4) * lf, 0, 0, 6.283);
          g.fill(); g.restore();
        }
      }, { repeat: false });
    }
    var leafA = leafTex(21, 520, 78, 112, 26, 42, false, 0.55);
    var leafB = leafTex(22, 520, 62, 96, 30, 46, false, 0.55);
    var leafP = leafTex(23, 420, 96, 132, 18, 30, true, 1);
    var leafS = leafTex(24, 170, 84, 124, 22, 36, false, 1);
    var leafF = tex(256, 256, function (g, W, H) {
      var r = rng(31), i, a, d;
      for (i = 0; i < 190; i++) {
        a = r() * 6.283; d = Math.sqrt(r()) * 0.43 * W;
        g.save(); g.translate(W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d); g.rotate(r() * 3.14);
        g.fillStyle = 'hsl(' + lerp(84, 120, r()) + ' ' + lerp(30, 48, r()) + '% ' + lerp(24, 38, r()) + '%)';
        g.beginPath(); g.ellipse(0, 0, 9 + r() * 6, 4 + r() * 3, 0, 0, 6.283); g.fill(); g.restore();
      }
      var C = ['#e7c7d2', '#f1ead8', '#d9a9bd', '#eadf9a', '#c9b6e0'];
      for (i = 0; i < 120; i++) {
        a = r() * 6.283; d = Math.sqrt(r()) * 0.4 * W;
        g.fillStyle = C[Math.floor(r() * C.length)];
        g.beginPath(); g.arc(W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d, 2.5 + r() * 3, 0, 6.283); g.fill();
      }
    }, { repeat: false });
    var radialTex = tex(128, 128, function (g, W, H) {
      var gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.55, 'rgba(255,255,255,.45)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }, { repeat: false });
    var hillTex = tex(2048, 128, function (g, W, H) {
      g.clearRect(0, 0, W, H); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, H);
      for (var x = 0; x <= W; x += 4) {
        var u0 = x / W * 6.283;
        var y = 62 - 26 * Math.sin(u0 * 2 + 1) - 14 * Math.sin(u0 * 5 + 2) - 7 * Math.sin(u0 * 11) - 4 * Math.sin(u0 * 23 + 4);
        g.lineTo(x, y);
      }
      g.lineTo(W, H); g.fill();
    });

    /* ═════════ 부품 2: 하늘 · 해 · 공기 · 바깥 반사맵 · 먼 산 실루엣 ═════════ */
    // [허전함 잡기 #285] 4가지 구성 기법 독립 토글 상태 (기본값: window.__OUT_COMP 또는 전부 켜짐)
    var initComp = (typeof global !== 'undefined' && global.__OUT_COMP) || {};
    var COMP = {
      sky:      initComp.sky !== undefined ? !!initComp.sky : true,
      mountain: initComp.mountain !== undefined ? !!initComp.mountain : true,
      city:     initComp.city !== undefined ? !!initComp.city : true,
      near:     initComp.near !== undefined ? !!initComp.near : true
    };
    var U = {
      uZen: { value: new THREE.Color() },
      uHor: { value: new THREE.Color() },
      uSunCol: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uDisk: { value: 1 },
      night: { value: 0 },
      lit: { value: 0.4 },
      uTime: { value: 0 },
      uWxv: { value: 0 },
      uCloudOn: { value: COMP.sky ? 1 : 0 }
    };
    function mkSky(diskUniform, cloudUniform) {
      return trackMat(new THREE.ShaderMaterial({
        vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
        side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
        uniforms: {
          uZen: U.uZen, uHor: U.uHor, uSunCol: U.uSunCol, uSunDir: U.uSunDir, uDisk: diskUniform,
          uTime: U.uTime, uWxv: U.uWxv, uNight: U.night, uCloudOn: cloudUniform || { value: 0 }
        }
      }));
    }
    var skyGeo = trackGeo(new THREE.SphereGeometry(4500, 32, 16));
    var sky = new THREE.Mesh(skyGeo, mkSky(U.uDisk, U.uCloudOn));
    sky.frustumCulled = false; sky.renderOrder = -5;
    portalize(sky.material);
    out.add(sky);

    var envScene = new THREE.Scene();
    var envSkyGeo = trackGeo(new THREE.SphereGeometry(100, 32, 16));
    envScene.add(new THREE.Mesh(envSkyGeo, mkSky({ value: 0 })));
    var pmrem = new THREE.PMREMGenerator(renderer);
    var envRT = null, envTimer = 0, envKey = '', envRebuilds = 0;
    function rebuildEnv() {
      if (!pmrem) return;
      var rt = pmrem.fromScene(envScene, 0, 0.1, 1000);
      if (envRT) envRT.dispose();
      envRT = rt; out.environment = rt.texture; envRebuilds++;
      if (onEnvReady) onEnvReady();
    }
    out.fog = new THREE.FogExp2(0xffffff, 0.0016);

    var sunDir = new THREE.Vector3(0, 0.6, -0.8).normalize();
    var sunOut = new THREE.DirectionalLight(0xffffff, 1);
    sunOut.castShadow = true;
    sunOut.shadow.mapSize.set(SM_OUT, SM_OUT);
    sunOut.shadow.camera.left = -125; sunOut.shadow.camera.right = 125;
    sunOut.shadow.camera.top = 125; sunOut.shadow.camera.bottom = -125;
    sunOut.shadow.camera.near = 1; sunOut.shadow.camera.far = 1100;
    sunOut.shadow.bias = -0.0006; sunOut.shadow.normalBias = 0.1;
    world.add(sunOut); world.add(sunOut.target);
    sunOut.target.position.set(0, 0, -40);
    sunOut.layers.enableAll();

    // 먼 산 실루엣 원통(모든 세트 뒤 지평선 마감, 시험판 3차와 동일)
    var hillMat = trackMat(new THREE.MeshBasicMaterial({ map: hillTex, transparent: true, fog: false, side: THREE.BackSide, depthWrite: false }));
    portalize(hillMat);
    var hillMesh = null;
    (function () {
      hillTex.repeat.set(3, 1); hillTex.wrapT = THREE.ClampToEdgeWrapping;
      var m = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3200, 3200, 330, 72, 1, true)), hillMat);
      m.position.y = 150; m.renderOrder = -4; world.add(m);
      hillMesh = m;
    })();

    /* ═════════ 부품 3: 세트 공통 도구 (420·423번) ═════════ */
    var SETS = {}, SET = null, CUR = null, curName = 'apt';
    var R = rng(20261209);
    var PATHS = [], PTS = [];
    var dummy = new THREE.Object3D();

    /* ═════════ [#285 창밖 허전함 잡기] 4가지 구성 기법 공용 모듈 ═════════ */
    function ensureCompGroups() {
      if (!SET.userData.compGroups) {
        var cg = {
          mountain: new THREE.Group(),
          city: new THREE.Group(),
          near: new THREE.Group()
        };
        cg.mountain.name = 'comp_mountain';
        cg.city.name = 'comp_city';
        cg.near.name = 'comp_near';
        cg.mountain.visible = COMP.mountain;
        cg.city.visible = COMP.city;
        cg.near.visible = COMP.near;
        SET.add(cg.mountain, cg.city, cg.near);
        SET.userData.compGroups = cg;
      }
      return SET.userData.compGroups;
    }

    // -----------------------------------------------------------------------
    // [기법 ② 산: 겹 능선 3~4줄 + 계곡 공기층(대기 원근법)]
    // -----------------------------------------------------------------------
    function buildLayeredRidges(parent, cfg) {
      // cfg.layers: [{ r, yBase, hMin, hMax, haze, seed, freq, col, ridgeSharp, aMin, aMax }]
      var layers = cfg.layers || [];
      var ridgeVert = [
        'attribute float aGrad;',
        'varying vec3 vWPos, vNrm;',
        'varying float vGrad;',
        'void main(){',
        '  vGrad = aGrad;',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWPos = wp.xyz;',
        '  vNrm = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n');
      var ridgeFrag = [
        'uniform vec3 uZen, uHor, uSunCol, uSunDir, uBaseCol;',
        'uniform float uHaze, uMistAmt, uNight, uWxv, uSeed;',
        'varying vec3 vWPos, vNrm;',
        'varying float vGrad;',
        'float rh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
        'float rn(vec2 p){ vec2 i=floor(p),f=fract(p); vec2 u=f*f*(3.-2.*f); return mix(mix(rh(i),rh(i+vec2(1.,0.)),u.x),mix(rh(i+vec2(0.,1.)),rh(i+vec2(1.,1.)),u.x),u.y); }',
        'void main(){',
        '  // 사면 미세 골짜기·숲 질감 기복',
        '  float n1 = rn(vWPos.xz * 0.0085 + vec2(uSeed, uSeed * 1.7));',
        '  float n2 = rn(vWPos.xz * 0.026 + vec2(uSeed * 2.3, 4.1));',
        '  float n3 = rn(vWPos.xy * 0.045 + vec2(uSeed * 3.1, 1.9));',
        '  // 결정 #677: 방과 같은 uSunDir · uSunCol · uZen · uHor로 사면 명암 실시간 계산',
        '  vec3 baseN = normalize(vNrm); if (!gl_FrontFacing) baseN = -baseN;',
        '  vec3 N = normalize(baseN + vec3((n2 - 0.5) * 0.55, 0.18, (n1 - 0.5) * 0.55));',
        '  float sunUp = smoothstep(-0.08, 0.18, uSunDir.y);',
        '  float ndl = max(dot(N, uSunDir), 0.0);',
        '  float wrap = clamp(dot(N, uSunDir) * 0.5 + 0.5, 0.0, 1.0);',
        '  // 사면 골짜기·암벽 미세 톤 변화 (북한산 화강암 능선 질감)',
        '  float rockHint = smoothstep(0.72, 0.96, vGrad) * smoothstep(0.45, 0.78, n2);',
        '  vec3 forest = mix(uBaseCol * (0.70 + 0.44 * n1 + 0.20 * n3), vec3(0.46, 0.47, 0.49), rockHint * 0.45);',
        '  forest *= mix(0.95, 0.78, smoothstep(0.60, 1.0, vGrad));',
        '  vec3 skyFill = mix(uHor * 0.44, uZen * 0.42, 0.48) * (0.30 + 0.70 * sunUp);',
        '  vec3 direct = uSunCol * (0.72 * ndl + 0.14 * wrap) * sunUp;',
        '  vec3 litCol = forest * (skyFill * 1.28 + direct);',
        '  // 겹별 공기층(Aerial Perspective): 앞산(진함) -> 2겹(청록) -> 3겹(청회) -> 4겹(연하늘빛) 뚜렷한 명암 계단!',
        '  vec3 airCol = mix(uHor * 1.05, uZen, 0.16 + 0.18 * uHaze);',
        '  float wxAdd = clamp(uWxv * 0.07, 0.0, 0.14);',
        '  float valleyMist = pow(1.0 - clamp(vGrad, 0.0, 1.0), 2.15) * uMistAmt;',
        '  float hazeTotal = clamp(uHaze + wxAdd + valleyMist * (1.0 - uHaze * 0.45), 0.0, 0.90);',
        '  vec3 col = mix(litCol, airCol, hazeTotal);',
        '  // 밤: 어두운 남색 실루엣',
        '  vec3 nightCol = mix(uZen * 0.34, uHor * 0.78, clamp(uHaze * 0.80 + valleyMist * 0.35, 0.0, 1.0));',
        '  col = mix(col, nightCol, uNight);',
        '  gl_FragColor = vec4(col, 1.0);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}'
      ].join('\n');

      for (var li = 0; li < layers.length; li++) {
        var L = layers[li];
        var segs = L.segs || 160;
        var rows = L.rows || 5;
        var aMin = L.aMin != null ? L.aMin : -2.35;
        var aMax = L.aMax != null ? L.aMax : 2.35;
        var n1 = mkNoise(L.seed), n2 = mkRidged(L.seed + 17, 4), n3 = mkNoise(L.seed + 53);
        var pos = [], nrm = [], grad = [], idx = [];
        // 각도별 능선 꼭대기 높이 미리 계산 (시각적 겹침을 위해 봉우리 + 안부 리듬 명확히)
        var crestH = new Float32Array(segs + 1);
        for (var i = 0; i <= segs; i++) {
          var u = i / segs;
          var a = lerp(aMin, aMax, u);
          var sa = Math.sin(a), ca = Math.cos(a);
          var px = sa * L.r, pz = -ca * L.r;
          // 엇갈린 큰 봉우리 리듬 + 날카로운 한국 산 능선 톱니 + 나무 우듬지 미세 굴곡
          var macroWave = 0.5 + 0.5 * Math.sin(a * (L.waveFreq || 5.2) + (L.phase || 0)) * Math.cos(a * (L.waveFreq2 || 2.3) + (L.phase2 || 1.1));
          var ridgeN = n2(px / (L.freq || 780) + 1.3, pz / (L.freq || 780) + 2.7);
          var detailN = n1(px / ((L.freq || 780) * 0.28) + 5.1, pz / ((L.freq || 780) * 0.28));
          // 수목 톱니 미세 실루엣
          var treeJagg = (n3(a * 95 + L.seed, L.r * 0.01) - 0.5) * (L.treeAmp || 12);
          var hNorm = clamp(macroWave * 0.42 + Math.pow(ridgeN, L.ridgeSharp || 1.25) * 0.44 + detailN * 0.14, 0, 1);
          // 양 끝단(-2.35, +2.35) 부드럽게 가라앉힘
          var edgeFade = sstep(0, 0.08, u) * sstep(1, 0.92, u);
          crestH[i] = (L.yBase || 0) + lerp(L.hMin, L.hMax, hNorm) * edgeFade + treeJagg * edgeFade;
        }

        // 곡면 능선 밴드 생성 (앞으로 약간 기울어진 사면 -> 햇빛·골짜기 음영이 자연스럽게 잡힘!)
        var radSpan = L.slopeDepth || (L.r * 0.16);
        for (var rj = 0; rj <= rows; rj++) {
          var v = rj / rows; // 0 = 발치(가까움), 1 = 능선 마루(멂)
          for (var ci = 0; ci <= segs; ci++) {
            var u2 = ci / segs;
            var a2 = lerp(aMin, aMax, u2);
            var sa2 = Math.sin(a2), ca2 = Math.cos(a2);
            var rad = L.r - (1 - v) * radSpan;
            // 능선 사면에 골짜기 굴곡 추가
            var spur = Math.sin(a2 * (L.spurFreq || 19) + L.seed) * (1 - v) * v * radSpan * 0.35;
            var rr = rad + spur;
            var x = sa2 * rr, z = -ca2 * rr;
            var y = lerp((L.yBase || 0) - 8, crestH[ci], Math.pow(v, 0.88));
            pos.push(x, y, z);
            grad.push(v);
            nrm.push(0, 1, 0);
          }
        }
        var stride = segs + 1;
        for (var rj2 = 0; rj2 < rows; rj2++) {
          for (var ci2 = 0; ci2 < segs; ci2++) {
            var a00 = rj2 * stride + ci2;
            var a10 = a00 + 1;
            var a01 = a00 + stride;
            var a11 = a01 + 1;
            idx.push(a00, a01, a10, a10, a01, a11);
          }
        }
        var g = trackGeo(new THREE.BufferGeometry());
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
        g.setAttribute('aGrad', new THREE.Float32BufferAttribute(grad, 1));
        g.setIndex(idx);
        g.computeVertexNormals();

        var mat = trackMat(new THREE.ShaderMaterial({
          vertexShader: ridgeVert,
          fragmentShader: ridgeFrag,
          side: THREE.DoubleSide,
          fog: false,
          uniforms: {
            uZen: U.uZen, uHor: U.uHor, uSunCol: U.uSunCol, uSunDir: U.uSunDir,
            uBaseCol: { value: new THREE.Color(L.col || 0x2a452d) },
            uHaze: { value: L.haze != null ? L.haze : 0.45 },
            uMistAmt: { value: L.mistAmt != null ? L.mistAmt : 0.48 },
            uNight: U.night, uWxv: U.uWxv, uSeed: { value: L.seed || 1 }
          }
        }));
        var mesh = new THREE.Mesh(g, mat);
        mesh.frustumCulled = false;
        parent.add(mesh);
      }

      // 앞산과 2겹 능선 사이 계곡 물안개 띠 (반투명 커브 띠 1장 — 앞산 실루엣과 뒷산 사이에 공기층 분리!)
      if (cfg.valleyMist) {
        var vm = cfg.valleyMist;
        var mvSegs = 96;
        var mPos = [], mUv = [], mIdx = [];
        for (var mi = 0; mi <= mvSegs; mi++) {
          var mu = mi / mvSegs;
          var ma = lerp(vm.aMin || -2.2, vm.aMax || 2.2, mu);
          var mx = Math.sin(ma) * vm.r, mz = -Math.cos(ma) * vm.r;
          mPos.push(mx, vm.y0 || 0, mz, mx, vm.y1 || 170, mz);
          mUv.push(mu, 0, mu, 1);
          if (mi < mvSegs) {
            var k = mi * 2;
            mIdx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
          }
        }
        var mg = trackGeo(new THREE.BufferGeometry());
        mg.setAttribute('position', new THREE.Float32BufferAttribute(mPos, 3));
        mg.setAttribute('uv', new THREE.Float32BufferAttribute(mUv, 2));
        mg.setIndex(mIdx);
        var mistMat = trackMat(new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
          vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
          fragmentShader: [
            'uniform vec3 uHor, uZen; uniform float uNight, uWxv, uOp; varying vec2 vUv;',
            'void main(){',
            '  float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);',
            '  float band = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159) * pow(1.0 - vUv.y, 0.85);',
            '  float a = band * edge * uOp * (1.0 + 0.35 * clamp(uWxv * 0.5, 0.0, 1.0)) * (1.0 - 0.65 * uNight);',
            '  vec3 col = mix(uHor, uZen, 0.15);',
            '  gl_FragColor = vec4(col, clamp(a, 0.0, 0.55));',
            '  #include <tonemapping_fragment>',
            '  #include <colorspace_fragment>',
            '}'
          ].join('\n'),
          uniforms: { uHor: U.uHor, uZen: U.uZen, uNight: U.night, uWxv: U.uWxv, uOp: { value: vm.opacity || 0.34 } }
        }));
        var mistMesh = new THREE.Mesh(mg, mistMat);
        mistMesh.frustumCulled = false; mistMesh.renderOrder = 2;
        parent.add(mistMesh);
      }
    }

    // -----------------------------------------------------------------------
    // [기법 ③ 도시: 옥상 잡동사니 (InstancedMesh) + 밤 도로 차 불빛 흐름 (Points 셰이더)]
    // -----------------------------------------------------------------------
    function buildRooftopClutter(parent, roofs, seedVal) {
      // roofs: [{ x, y, z, w, d, rot, isHigh, isShop }]
      if (!roofs || !roofs.length) return;
      var rr = rng(seedVal || 7731);
      var boxG = trackGeo(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
      var cylG = trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0));

      var tanks = [], hvacs = [], pents = [], antennas = [], signs = [], beacons = [];
      var signCols = [0x243b55, 0x3b4d3b, 0x5c332c, 0x2e2e36, 0x3f4e68, 0x6b4c32, 0x254848];

      for (var i = 0; i < roofs.length; i++) {
        var rf = roofs[i];
        var w = Math.max(8, rf.w), d = Math.max(8, rf.d);
        var rad = (rf.rot || 0) * D2R, cs = Math.cos(rad), sn = Math.sin(rad);
        function toW(lx, ly, lz) {
          return [rf.x + lx * cs + lz * sn, rf.y + ly, rf.z - lx * sn + lz * cs];
        }

        // 1) 옥탑 설비실/기계실 (파라펫 안쪽)
        if (rr() < 0.85) {
          var pw = clamp(w * lerp(0.18, 0.32, rr()), 3.2, 9.5);
          var pd = clamp(d * lerp(0.28, 0.48, rr()), 3.0, 6.8);
          var ph = lerp(2.2, 4.4, rr());
          var p0 = toW(lerp(-w * 0.22, w * 0.22, rr()), 0, lerp(-d * 0.14, d * 0.14, rr()));
          pents.push({ x: p0[0], y: p0[1], z: p0[2], sx: pw, sy: ph, sz: pd, rot: rad, col: rr() < 0.5 ? 0xd2d0ca : 0xbcbab4 });
        }
        // 2) 스테인리스 원통형 물탱크 (한국 건물 옥상 시그니처!)
        var nTank = rr() < 0.72 ? (rr() < 0.4 ? 2 : 1) : 0;
        var txBase = lerp(-w * 0.32, w * 0.25, rr()), tzBase = lerp(-d * 0.22, d * 0.22, rr());
        for (var ti = 0; ti < nTank; ti++) {
          var tr = lerp(1.4, 2.3, rr()), th = lerp(2.0, 3.1, rr());
          var tp = toW(txBase + ti * (tr + 0.6), 0, tzBase);
          tanks.push({ x: tp[0], y: tp[1], z: tp[2], sx: tr, sy: th, sz: tr, rot: 0 });
        }
        // 3) 옥상 에어컨 실외기 / 냉각탑(HVAC) 군집 (2~5개)
        var nHv = 2 + Math.floor(rr() * 4);
        var hx0 = lerp(-w * 0.34, w * 0.30, rr()), hz0 = lerp(-d * 0.25, d * 0.25, rr());
        for (var hi = 0; hi < nHv; hi++) {
          var hp = toW(hx0 + (hi % 3) * 1.9, 0, hz0 + Math.floor(hi / 3) * 1.6);
          hvacs.push({ x: hp[0], y: hp[1], z: hp[2], sx: lerp(1.2, 1.8, rr()), sy: lerp(1.0, 1.8, rr()), sz: lerp(1.0, 1.5, rr()), rot: rad });
        }
        // 4) 통신 중계기 / 안테나 마스트 (옥상 실루엣에 뾰족한 리듬!)
        var nAnt = rf.isHigh ? (2 + Math.floor(rr() * 2)) : (rr() < 0.78 ? 1 + Math.floor(rr() * 2) : 0);
        for (var ai = 0; ai < nAnt; ai++) {
          var ap = toW(lerp(-w * 0.42, w * 0.42, rr()), 0, lerp(-d * 0.36, d * 0.36, rr()));
          antennas.push({ x: ap[0], y: ap[1], z: ap[2], h: lerp(4.2, 9.5, rr()), rot: rad });
        }
        // 5) 상가/오피스 옥상 간판 프레임 (앞면 가장자리)
        if (rf.isShop && rr() < 0.72) {
          var sw = clamp(w * lerp(0.32, 0.58, rr()), 5.5, 16.0);
          var sh = lerp(2.2, 3.8, rr());
          var sp = toW(lerp(-w * 0.15, w * 0.15, rr()), 0.6, d * 0.44);
          signs.push({ x: sp[0], y: sp[1], z: sp[2], sx: sw, sy: sh, sz: 0.45, rot: rad, col: signCols[Math.floor(rr() * signCols.length)] });
        }
        // 6) 고층 빨간 항공장애등 (높이 42m 이상)
        if (rf.y >= 42) {
          var bp1 = toW(-w * 0.44, 1.5, d * 0.44);
          var bp2 = toW(w * 0.44, 1.5, d * 0.44);
          beacons.push(bp1, bp2);
        }
      }

      var cTmp = new THREE.Color(), dTmp = new THREE.Object3D();
      if (pents.length) {
        var mP = new THREE.InstancedMesh(boxG, trackMat(new THREE.MeshStandardMaterial({ roughness: 0.9 })), pents.length);
        for (i = 0; i < pents.length; i++) {
          var p = pents[i];
          dTmp.position.set(p.x, p.y, p.z); dTmp.rotation.set(0, p.rot, 0); dTmp.scale.set(p.sx, p.sy, p.sz); dTmp.updateMatrix();
          mP.setMatrixAt(i, dTmp.matrix); mP.setColorAt(i, cTmp.setHex(p.col));
        }
        mP.frustumCulled = false; parent.add(mP);
      }
      if (tanks.length) {
        var mT = new THREE.InstancedMesh(cylG, trackMat(new THREE.MeshStandardMaterial({ color: 0xbcc4cc, roughness: 0.38, metalness: 0.68 })), tanks.length);
        for (i = 0; i < tanks.length; i++) {
          var t = tanks[i];
          dTmp.position.set(t.x, t.y, t.z); dTmp.rotation.set(0, 0, 0); dTmp.scale.set(t.sx, t.sy, t.sz); dTmp.updateMatrix();
          mT.setMatrixAt(i, dTmp.matrix);
        }
        mT.frustumCulled = false; parent.add(mT);
      }
      if (hvacs.length) {
        var mH = new THREE.InstancedMesh(boxG, trackMat(new THREE.MeshStandardMaterial({ color: 0x6f757c, roughness: 0.78, metalness: 0.22 })), hvacs.length);
        for (i = 0; i < hvacs.length; i++) {
          var h = hvacs[i];
          dTmp.position.set(h.x, h.y, h.z); dTmp.rotation.set(0, h.rot, 0); dTmp.scale.set(h.sx, h.sy, h.sz); dTmp.updateMatrix();
          mH.setMatrixAt(i, dTmp.matrix);
        }
        mH.frustumCulled = false; parent.add(mH);
      }
      if (antennas.length) {
        // 기둥 + 상단 횡대 합친 초경량 안테나 지오메트리
        var antParts = [
          new THREE.CylinderGeometry(0.08, 0.14, 1.0, 5).translate(0, 0.5, 0),
          new THREE.BoxGeometry(1.1, 0.06, 0.06).translate(0, 0.84, 0),
          new THREE.BoxGeometry(0.06, 0.06, 1.1).translate(0, 0.74, 0)
        ];
        var antG = trackGeo(mergeGeos(THREE, antParts, false));
        for (i = 0; i < antParts.length; i++) antParts[i].dispose();
        var mA = new THREE.InstancedMesh(antG, trackMat(new THREE.MeshStandardMaterial({ color: 0x52575e, roughness: 0.6, metalness: 0.45 })), antennas.length);
        for (i = 0; i < antennas.length; i++) {
          var a = antennas[i];
          dTmp.position.set(a.x, a.y, a.z); dTmp.rotation.set(0, a.rot, 0); dTmp.scale.set(1, a.h, 1); dTmp.updateMatrix();
          mA.setMatrixAt(i, dTmp.matrix);
        }
        mA.frustumCulled = false; parent.add(mA);
      }
      if (signs.length) {
        var signMat = trackMat(new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.12 }));
        // 밤에는 옥상 간판이 은은하게 점등 (uNight 연동)
        signMat.onBeforeCompile = function (sh) {
          sh.uniforms.uNight = U.night;
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uNight;')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (1.35 * uNight);');
        };
        signMat.customProgramCacheKey = function () { return 'compRoofSign'; };
        var mS = new THREE.InstancedMesh(boxG, signMat, signs.length);
        for (i = 0; i < signs.length; i++) {
          var s = signs[i];
          dTmp.position.set(s.x, s.y, s.z); dTmp.rotation.set(0, s.rot, 0); dTmp.scale.set(s.sx, s.sy, s.sz); dTmp.updateMatrix();
          mS.setMatrixAt(i, dTmp.matrix); mS.setColorAt(i, cTmp.setHex(s.col));
        }
        mS.frustumCulled = false; parent.add(mS);
      }
      if (beacons.length) {
        var bPos = [], bPhase = [];
        for (i = 0; i < beacons.length; i++) {
          bPos.push(beacons[i][0], beacons[i][1], beacons[i][2]);
          bPhase.push(i * 0.73);
        }
        var bg = trackGeo(new THREE.BufferGeometry());
        bg.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
        bg.setAttribute('aPhase', new THREE.Float32BufferAttribute(bPhase, 1));
        var bMat = trackMat(new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
          uniforms: { uNight: U.night, uTime: U.uTime },
          vertexShader: [
            'attribute float aPhase; uniform float uTime; varying float vBlink;',
            'void main(){',
            '  vBlink = 0.45 + 0.55 * smoothstep(-0.2, 0.7, sin(uTime * 2.4 + aPhase));',
            '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
            '  gl_PointSize = clamp(1600.0 / max(-mv.z, 20.0), 3.0, 9.0);',
            '  gl_Position = projectionMatrix * mv;',
            '}'
          ].join('\n'),
          fragmentShader: [
            'uniform float uNight; varying float vBlink;',
            'void main(){',
            '  float d = length(gl_PointCoord - 0.5); if(d > 0.5) discard;',
            '  float g = pow(1.0 - d * 2.0, 2.0);',
            '  gl_FragColor = vec4(vec3(1.8, 0.16, 0.10) * vBlink, g * uNight);',
            '}'
          ].join('\n')
        }));
        var bPts = new THREE.Points(bg, bMat);
        bPts.frustumCulled = false; bPts.renderOrder = 5;
        parent.add(bPts);
      }
    }

    // 밤 도로 차 불빛 흐름 (1 드로우콜 · 0 삼각형 · uTime으로 차선별 양방향 순환 이동!)
    function buildTrafficFlow(parent, roads, seedVal) {
      // roads: [{ cx, cz, len, lanes: [{ off, dir, speed, count }], alongX }]
      if (!roads || !roads.length) return;
      var rr = rng(seedVal || 9191);
      var pos = [], col = [], meta = [], dirs = [];
      for (var ri = 0; ri < roads.length; ri++) {
        var rd = roads[ri];
        var half = rd.len * 0.5;
        for (var li = 0; li < rd.lanes.length; li++) {
          var ln = rd.lanes[li];
          for (var ci = 0; ci < ln.count; ci++) {
            var baseT = (ci / ln.count + rr() * (0.7 / ln.count)) * rd.len - half;
            var spd = ln.speed * lerp(0.82, 1.22, rr()) * ln.dir;
            // 자동차 한 대 = 헤드라이트 2점(백/따뜻한 흰색) + 테일라이트 2점(선명한 붉은색)
            var pairs = [
              { along:  1.9 * ln.dir, side: -0.68, c: [1.35, 1.28, 1.05] },
              { along:  1.9 * ln.dir, side:  0.68, c: [1.35, 1.28, 1.05] },
              { along: -1.9 * ln.dir, side: -0.68, c: [1.45, 0.14, 0.08] },
              { along: -1.9 * ln.dir, side:  0.68, c: [1.45, 0.14, 0.08] }
            ];
            for (var pi = 0; pi < pairs.length; pi++) {
              var pr = pairs[pi];
              if (rd.alongX) {
                pos.push(rd.cx, 0.95, rd.cz + ln.off + pr.side);
                dirs.push(1, 0, 0);
              } else {
                pos.push(rd.cx + ln.off + pr.side, 0.95, rd.cz);
                dirs.push(0, 0, 1);
              }
              col.push(pr.c[0], pr.c[1], pr.c[2]);
              meta.push(baseT + pr.along, spd, rd.len);
            }
          }
        }
      }
      var g = trackGeo(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aMeta', new THREE.Float32BufferAttribute(meta, 3));
      g.setAttribute('aAxis', new THREE.Float32BufferAttribute(dirs, 3));
      var mat = trackMat(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        uniforms: { uTime: U.uTime, uNight: U.night },
        vertexShader: [
          'attribute vec3 color, aMeta, aAxis;',
          'uniform float uTime, uNight;',
          'varying vec3 vCol;',
          'void main(){',
          '  vCol = color;',
          '  float halfL = aMeta.z * 0.5;',
          '  float t = mod(aMeta.x + aMeta.y * uTime + halfL, aMeta.z) - halfL;',
          '  vec3 p = position + aAxis * t;',
          '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
          '  gl_PointSize = clamp(1500.0 / max(-mv.z, 15.0), 3.2, 10.0) * step(0.02, uNight);',
          '  gl_Position = projectionMatrix * mv;',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform float uNight; varying vec3 vCol;',
          'void main(){',
          '  float d = length(gl_PointCoord - 0.5); if(d > 0.5) discard;',
          '  float glow = pow(1.0 - d * 2.0, 1.85);',
          '  gl_FragColor = vec4(vCol * (0.9 + 0.5 * glow), glow * uNight * 0.95);',
          '}'
        ].join('\n')
      }));
      var pts = new THREE.Points(g, mat);
      pts.frustumCulled = false; pts.renderOrder = 5;
      parent.add(pts);
    }

    // -----------------------------------------------------------------------
    // [기법 ④ 창 바로 앞 근경: 방 좌표계 부착 (난간 바깥 구석 실외기 · 왼쪽 구석 우수관 — 중앙 시야 침범 0% · 초경량 4콜)]
    // -----------------------------------------------------------------------
    var windowNearGroup = new THREE.Group();
    windowNearGroup.name = 'comp_window_near';
    windowNearGroup.visible = COMP.near;
    out.add(windowNearGroup);

    var winNearParts = { acUnit: null, pipe: null };
    (function initWindowNearProps() {
      // 1) 에어컨 실외기 + 철제 앵글 거치대 + 배관 (난간 아래 오른쪽 바깥 구석에 38도 비스듬히 살짝만 보임 — 중앙 시야 침범 0%!)
      var acGrp = new THREE.Group();
      var acBodyTex = tex(256, 192, function (g, W, H) {
        g.fillStyle = '#dddad3'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#363b42'; g.beginPath(); g.arc(W * 0.36, H * 0.52, H * 0.35, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#c4c2bc'; g.lineWidth = 3;
        for (var r = 14; r <= H * 0.35; r += 11) { g.beginPath(); g.arc(W * 0.36, H * 0.52, r, 0, Math.PI * 2); g.stroke(); }
        g.fillStyle = '#cecbc4'; g.fillRect(W * 0.72, H * 0.24, W * 0.20, H * 0.56);
        g.fillStyle = '#8b8e93';
        for (var y = H * 0.28; y < H * 0.76; y += 8) g.fillRect(W * 0.74, y, W * 0.16, 2.5);
        g.strokeStyle = 'rgba(40,42,46,0.20)'; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4);
      }, { repeat: false });
      var acShellMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdcd9d2, roughness: 0.68, metalness: 0.10 }));
      var acFrontMat = trackMat(new THREE.MeshStandardMaterial({ map: acBodyTex, roughness: 0.65, metalness: 0.10 }));
      var acIronMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.72, metalness: 0.42 }));

      var acBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.48, 0.26)), [acShellMat, acShellMat, acShellMat, acShellMat, acFrontMat, acFrontMat]);
      acBox.position.set(0, 0.28, 0);
      acGrp.add(acBox);

      var brParts = [
        new THREE.BoxGeometry(0.035, 0.035, 0.40).translate(-0.26, 0.025, 0.05),
        new THREE.BoxGeometry(0.035, 0.035, 0.40).translate( 0.26, 0.025, 0.05),
        new THREE.BoxGeometry(0.035, 0.42, 0.035).translate(-0.26, -0.17, 0.22),
        new THREE.BoxGeometry(0.035, 0.42, 0.035).translate( 0.26, -0.17, 0.22),
        new THREE.BoxGeometry(0.72, 0.028, 0.028).translate(0, 0.025, -0.12),
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.34, 0.18, 0.02), new THREE.Vector3(0.41, 0.22, 0.08), new THREE.Vector3(0.39, 0.38, 0.24)
        ]), 8, 0.020, 6, false)
      ];
      var brGeo = trackGeo(mergeGeos(THREE, brParts, false));
      for (var bi = 0; bi < brParts.length; bi++) brParts[bi].dispose();
      acGrp.add(new THREE.Mesh(brGeo, acIronMat));
      portalize([acShellMat, acFrontMat, acIronMat]);
      windowNearGroup.add(acGrp);
      winNearParts.acUnit = acGrp;

      // 2) 외벽 세로 우수관(빗물 파이프) — 창 왼쪽 끝 바깥 귀퉁이(병합 1콜)
      var downMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb4b8bc, roughness: 0.58, metalness: 0.26 }));
      var pParts = [new THREE.CylinderGeometry(0.038, 0.038, 3.0, 8).translate(0, 1.35, 0)];
      for (var cy = 0.35; cy <= 2.25; cy += 0.95) pParts.push(new THREE.CylinderGeometry(0.048, 0.048, 0.042, 8).translate(0, cy, 0));
      var pipeM = new THREE.Mesh(trackGeo(mergeGeos(THREE, pParts, false)), downMat);
      for (bi = 0; bi < pParts.length; bi++) pParts[bi].dispose();
      portalize([downMat]);
      windowNearGroup.add(pipeM);
      winNearParts.pipe = pipeM;
    })();

    var lastHasFront = true;
    function updateWindowNearPos(RW, RD, RT, wallsMask) {
      var hasFront = !!(wallsMask & 1);
      lastHasFront = hasFront;
      windowNearGroup.visible = COMP.near && hasFront;
      if (!hasFront) return;
      var zWall = -RD / 2 - RT;
      // 오른쪽 하단 난간 너머 구석에 살짝만 빼꼼 (중앙 창밖 시야 침범 0%)
      if (winNearParts.acUnit) {
        winNearParts.acUnit.position.set(RW * 0.43, 0.06, zWall - 0.62);
        winNearParts.acUnit.rotation.set(0, -0.42, 0);
      }
      // 왼쪽 끝 외벽 우수관 (창틀 바깥 귀퉁이)
      if (winNearParts.pipe) {
        winNearParts.pipe.position.set(-RW * 0.435, 0, zWall - 0.32);
      }
    }

    // -----------------------------------------------------------------------
    // [기법 ④ 동네 저층 근경 생활 흔적 공용 부품]
    //   전신주 + 변압기 + 처진 전선 / 벤치 / 파고라 / 신호등·표지판 / 볼라드 / 골목 반사경 / 외벽 실외기
    // -----------------------------------------------------------------------
    function addUtilityPoleLine(parent, pts, opts) {
      if (!pts || pts.length < 2) return;
      opts = opts || {};
      var h = opts.height || 9.8;
      var pParts = [
        new THREE.CylinderGeometry(0.11, 0.16, h, 8).translate(0, h * 0.5, 0),
        new THREE.BoxGeometry(1.9, 0.09, 0.09).translate(0, h - 0.65, 0),
        new THREE.BoxGeometry(1.4, 0.08, 0.08).translate(0, h - 1.45, 0),
        new THREE.BoxGeometry(0.06, 0.06, 0.85).rotateX(0.6).translate(0.55, h - 0.95, 0),
        new THREE.BoxGeometry(0.06, 0.06, 0.85).rotateX(0.6).translate(-0.55, h - 0.95, 0)
      ];
      var poleG = trackGeo(mergeGeos(THREE, pParts, false));
      for (var i = 0; i < pParts.length; i++) pParts[i].dispose();
      var poleM = new THREE.InstancedMesh(poleG, trackMat(new THREE.MeshStandardMaterial({ color: 0x989792, roughness: 0.92 })), pts.length);
      var transG = trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.85, 8));
      var transList = [];
      for (i = 0; i < pts.length; i++) {
        var rotY = opts.alongX ? Math.PI * 0.5 : 0;
        dummy.position.set(pts[i][0], 0, pts[i][1]); dummy.rotation.set(0, rotY, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        poleM.setMatrixAt(i, dummy.matrix);
        if (i % 2 === 0) transList.push([pts[i][0] + (opts.alongX ? 0 : 0.32), h - 2.35, pts[i][1] + (opts.alongX ? 0.32 : 0)]);
      }
      poleM.castShadow = true; poleM.frustumCulled = false; parent.add(poleM);
      if (transList.length) {
        var trM = new THREE.InstancedMesh(transG, trackMat(new THREE.MeshStandardMaterial({ color: 0x6c727a, roughness: 0.68, metalness: 0.25 })), transList.length);
        for (i = 0; i < transList.length; i++) {
          dummy.position.set(transList[i][0], transList[i][1], transList[i][2]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          trM.setMatrixAt(i, dummy.matrix);
        }
        trM.frustumCulled = false; parent.add(trM);
      }
      // 처진 전선 5가닥 (포물선 Catenary)
      var WP = [];
      var wOffs = [[h - 0.62, -0.78], [h - 0.62, 0.78], [h - 1.42, -0.56], [h - 1.42, 0.56], [h - 2.1, 0]];
      for (i = 0; i < pts.length - 1; i++) {
        var a = pts[i], b = pts[i + 1];
        for (var wj = 0; wj < wOffs.length; wj++) {
          var wyBase = wOffs[wj][0], wOff = wOffs[wj][1];
          var px0 = 0, py0 = 0, pz0 = 0;
          for (var s = 0; s <= 10; s++) {
            var u = s / 10;
            var wx = lerp(a[0], b[0], u) + (opts.alongX ? 0 : wOff);
            var wz = lerp(a[1], b[1], u) + (opts.alongX ? wOff : 0);
            var wy = wyBase - (opts.sag || 0.72) * 4 * u * (1 - u);
            if (s > 0) WP.push(px0, py0, pz0, wx, wy, wz);
            px0 = wx; py0 = wy; pz0 = wz;
          }
        }
      }
      var wg = trackGeo(new THREE.BufferGeometry());
      wg.setAttribute('position', new THREE.Float32BufferAttribute(WP, 3));
      var wl = new THREE.LineSegments(wg, trackMat(new THREE.LineBasicMaterial({ color: 0x1a1c20, transparent: true, opacity: 0.78, depthWrite: false })));
      wl.frustumCulled = false; parent.add(wl);
    }

    function addParkFurniture(parent, benches, bollards, signs, pagolas) {
      var i;
      if (benches && benches.length) {
        var bWood = [
          new THREE.BoxGeometry(1.75, 0.06, 0.44).translate(0, 0.46, 0),
          new THREE.BoxGeometry(1.75, 0.36, 0.05).rotateX(-0.18).translate(0, 0.74, -0.22)
        ];
        var bLeg = [
          new THREE.BoxGeometry(0.06, 0.46, 0.40).translate(-0.70, 0.23, 0),
          new THREE.BoxGeometry(0.06, 0.46, 0.40).translate( 0.70, 0.23, 0)
        ];
        var gW = trackGeo(mergeGeos(THREE, bWood, false)), gL = trackGeo(mergeGeos(THREE, bLeg, false));
        bWood.forEach(function (g) { g.dispose(); }); bLeg.forEach(function (g) { g.dispose(); });
        var mW = new THREE.InstancedMesh(gW, trackMat(new THREE.MeshStandardMaterial({ color: 0x8d6342, roughness: 0.85 })), benches.length);
        var mL = new THREE.InstancedMesh(gL, trackMat(new THREE.MeshStandardMaterial({ color: 0x383c42, roughness: 0.6, metalness: 0.5 })), benches.length);
        for (i = 0; i < benches.length; i++) {
          var q = benches[i];
          dummy.position.set(q[0], 0, q[1]); dummy.rotation.set(0, (q[2] || 0) * D2R, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          mW.setMatrixAt(i, dummy.matrix); mL.setMatrixAt(i, dummy.matrix);
        }
        mW.castShadow = mL.castShadow = true; mW.frustumCulled = mL.frustumCulled = false;
        parent.add(mW, mL);
      }
      if (bollards && bollards.length) {
        var bolG = trackGeo(new THREE.CylinderGeometry(0.065, 0.072, 0.82, 8).translate(0, 0.41, 0));
        var mB = new THREE.InstancedMesh(bolG, trackMat(new THREE.MeshStandardMaterial({ color: 0x525860, roughness: 0.45, metalness: 0.65 })), bollards.length);
        for (i = 0; i < bollards.length; i++) {
          dummy.position.set(bollards[i][0], 0, bollards[i][1]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          mB.setMatrixAt(i, dummy.matrix);
        }
        mB.castShadow = true; mB.frustumCulled = false; parent.add(mB);
      }
      if (signs && signs.length) {
        var sPost = trackGeo(new THREE.BoxGeometry(0.10, 2.25, 0.08).translate(0, 1.12, 0));
        var sBoard = trackGeo(new THREE.BoxGeometry(0.88, 1.15, 0.07).translate(0, 1.62, 0.04));
        var mSp = new THREE.InstancedMesh(sPost, trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4047, roughness: 0.65, metalness: 0.4 })), signs.length);
        var mSb = new THREE.InstancedMesh(sBoard, trackMat(new THREE.MeshStandardMaterial({ roughness: 0.55 })), signs.length);
        var col = new THREE.Color();
        for (i = 0; i < signs.length; i++) {
          var sq = signs[i];
          dummy.position.set(sq[0], 0, sq[1]); dummy.rotation.set(0, (sq[2] || 0) * D2R, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          mSp.setMatrixAt(i, dummy.matrix); mSb.setMatrixAt(i, dummy.matrix);
          mSb.setColorAt(i, col.setHex(sq[3] || 0x2b5078));
        }
        mSp.castShadow = mSb.castShadow = true; mSp.frustumCulled = mSb.frustumCulled = false;
        parent.add(mSp, mSb);
      }
      if (pagolas && pagolas.length) {
        var pParts = [
          new THREE.BoxGeometry(0.16, 2.65, 0.16).translate(-1.8, 1.32, -1.4),
          new THREE.BoxGeometry(0.16, 2.65, 0.16).translate( 1.8, 1.32, -1.4),
          new THREE.BoxGeometry(0.16, 2.65, 0.16).translate(-1.8, 1.32,  1.4),
          new THREE.BoxGeometry(0.16, 2.65, 0.16).translate( 1.8, 1.32,  1.4),
          new THREE.BoxGeometry(4.3, 0.18, 3.4).translate(0, 2.72, 0)
        ];
        for (var rx = -1.6; rx <= 1.65; rx += 0.4) pParts.push(new THREE.BoxGeometry(0.08, 0.12, 3.2).translate(rx, 2.86, 0));
        var pagG = trackGeo(mergeGeos(THREE, pParts, false));
        pParts.forEach(function (g) { g.dispose(); });
        var mPg = new THREE.InstancedMesh(pagG, trackMat(new THREE.MeshStandardMaterial({ color: 0x6f523b, roughness: 0.85 })), pagolas.length);
        for (i = 0; i < pagolas.length; i++) {
          dummy.position.set(pagolas[i][0], 0, pagolas[i][1]); dummy.rotation.set(0, (pagolas[i][2] || 0) * D2R, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          mPg.setMatrixAt(i, dummy.matrix);
        }
        mPg.castShadow = true; mPg.receiveShadow = true; mPg.frustumCulled = false;
        parent.add(mPg);
      }
    }

    // 도로 신호등 + 파란 도로 안내표지판 + 버스정류장 쉘터 (도시뷰 대로변 근경)
    function addStreetSignals(parent, signalCoords, busStops) {
      var i;
      if (signalCoords && signalCoords.length) {
        var sgParts = [
          new THREE.CylinderGeometry(0.11, 0.14, 6.2, 8).translate(0, 3.1, 0),
          new THREE.CylinderGeometry(0.07, 0.09, 5.4, 7).rotateZ(Math.PI / 2).translate(2.7, 5.65, 0),
          new THREE.BoxGeometry(1.35, 0.42, 0.24).translate(3.4, 5.65, 0.16),
          new THREE.BoxGeometry(0.95, 0.34, 0.22).translate(1.35, 5.65, 0.16)
        ];
        var sgG = trackGeo(mergeGeos(THREE, sgParts, false));
        sgParts.forEach(function (g) { g.dispose(); });
        var mSg = new THREE.InstancedMesh(sgG, trackMat(new THREE.MeshStandardMaterial({ color: 0x454a52, roughness: 0.55, metalness: 0.45 })), signalCoords.length);
        var blueSignG = trackGeo(new THREE.BoxGeometry(2.8, 1.35, 0.08).translate(2.8, 6.45, 0.10));
        var mBlue = new THREE.InstancedMesh(blueSignG, trackMat(new THREE.MeshStandardMaterial({ color: 0x1c4e80, roughness: 0.45 })), signalCoords.length);
        var lightPos = [], lightCol = [];
        for (i = 0; i < signalCoords.length; i++) {
          var s = signalCoords[i];
          dummy.position.set(s[0], 0, s[1]); dummy.rotation.set(0, (s[2] || 0) * D2R, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          mSg.setMatrixAt(i, dummy.matrix); mBlue.setMatrixAt(i, dummy.matrix);
          lightPos.push(s[0] + 3.2, 5.65, s[1] + 0.32);
          lightCol.push(i % 2 === 0 ? 0.15 : 1.3, i % 2 === 0 ? 1.25 : 0.22, i % 2 === 0 ? 0.45 : 0.12);
        }
        mSg.frustumCulled = mBlue.frustumCulled = false;
        parent.add(mSg, mBlue);
        lightDots(lightPos, lightCol);
      }
      if (busStops && busStops.length) {
        var bsParts = [
          new THREE.BoxGeometry(4.6, 0.14, 1.55).translate(0, 2.58, 0),
          new THREE.BoxGeometry(0.10, 2.55, 0.10).translate(-2.1, 1.27, -0.62),
          new THREE.BoxGeometry(0.10, 2.55, 0.10).translate( 2.1, 1.27, -0.62),
          new THREE.BoxGeometry(4.1, 1.85, 0.06).translate(0, 1.35, -0.64),
          new THREE.BoxGeometry(2.6, 0.07, 0.42).translate(0, 0.48, -0.32)
        ];
        var bsG = trackGeo(mergeGeos(THREE, bsParts, false));
        bsParts.forEach(function (g) { g.dispose(); });
        var mBs = new THREE.InstancedMesh(bsG, trackMat(new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.5, metalness: 0.45 })), busStops.length);
        for (i = 0; i < busStops.length; i++) {
          dummy.position.set(busStops[i][0], 0, busStops[i][1]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          mBs.setMatrixAt(i, dummy.matrix);
        }
        mBs.castShadow = true; mBs.frustumCulled = false;
        parent.add(mBs);
      }
    }



    // [기법 #278] 공용 인테리어 매핑(Interior Mapping) GLSL — 추가 삼각형 0개로 창 안쪽 3D 방 깊이 표현
    // - 천장 + 중앙 천장등, 바닥(마루/타일), 옆벽/뒷벽(벽지·몰딩·가구·방문 실루엣), 12모서리 구석 AO
    // - 커튼·블라인드 레이어 (방마다 개폐율·색·주름·블라인드 변주) + 낮 프레넬 반사 + 밤 색온도(2900K/4000K/5500K)
    var IM_GLSL_COMMON = [
      'float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
      'struct IMResult { vec3 col; vec3 emissive; float clearGlass; };',
      'IMResult evalInteriorMap(vec2 wuv, vec3 vDirW, vec3 nW, vec2 home, vec2 cell, float living, float isDoor, float uNight, float uLit, float farFade) {',
      '  IMResult res;',
      '  float r1=h1(cell), r2=h1(cell+31.7), r3=h1(cell+71.3), r4=h1(cell+113.5);',
      '  float rh=h1(home+5.3), rh2=h1(home+47.1), rh3=h1(home+89.2);',
      '  // 수직 벽 기준 오른손 탄젠트 공간: U=수평 오른쪽, V=위, Z=방 안쪽(-nW)',
      '  vec3 N = normalize(nW);',
      '  vec3 Uax = cross(vec3(0.0, 1.0, 0.0), N);',
      '  float ul = length(Uax);',
      '  Uax = ul > 0.001 ? Uax / ul : vec3(1.0, 0.0, 0.0);',
      '  vec3 Vax = vec3(0.0, 1.0, 0.0);',
      '  vec3 rd = vec3(dot(vDirW, Uax), dot(vDirW, Vax), dot(vDirW, -N));',
      '  // 창문 안쪽 방향 보정 (비스듬하거나 뒷면에서도 0 나눗셈 없이 자연스럽게)',
      '  rd.z = max(0.14, abs(rd.z));',
      '  float roomD = mix(1.35, 2.25, r4) * mix(1.0, 1.25, living);',
      '  vec3 ro = vec3(wuv * 2.0 - 1.0, 0.0);',
      '  float rx = abs(rd.x) < 1e-4 ? 1e-4 : rd.x;',
      '  float ry = abs(rd.y) < 1e-4 ? 1e-4 : rd.y;',
      '  float tX = ((rd.x >= 0.0 ? 1.0 : -1.0) - ro.x) / rx;',
      '  float tY = ((rd.y >= 0.0 ? 1.0 : -1.0) - ro.y) / ry;',
      '  float tZ = roomD / rd.z;',
      '  float tMin = min(tZ, min(tX, tY));',
      '  vec3 hit = ro + rd * tMin;',
      '  float zNorm = clamp(hit.z / roomD, 0.0, 1.0);',
      '  // 방 벽지·바닥·천장 팔레트 (세대별 난수)',
      '  vec3 wallCol = mix(vec3(0.84,0.81,0.75), vec3(0.75,0.77,0.79), step(0.55, rh3));',
      '  wallCol = mix(wallCol, vec3(0.88,0.84,0.77), r2 * 0.45);',
      '  vec3 ceilCol = vec3(0.92, 0.91, 0.89);',
      '  vec3 floorCol = mix(vec3(0.54,0.40,0.28), vec3(0.46,0.45,0.43), step(0.65, r4));',
      '  vec3 roomCol = wallCol;',
      '  float lampBoost = 0.0;',
      '  if (tY <= tX && tY <= tZ) {',
      '    if (hit.y > 0.0) {',
      '      // 천장 + 중앙 LED 거실등/방등',
      '      roomCol = ceilCol;',
      '      vec2 cDist = abs(vec2(hit.x, (zNorm - 0.46) * 1.45));',
      '      float isLamp = (1.0 - smoothstep(0.18, 0.28, max(cDist.x, cDist.y))) * mix(0.85, 1.15, living);',
      '      lampBoost = isLamp * 2.1;',
      '      roomCol = mix(roomCol, vec3(1.0, 0.99, 0.96), isLamp);',
      '    } else {',
      '      // 바닥 마루결',
      '      float plank = 0.92 + 0.08 * sin(hit.x * 26.0 + r1 * 12.0);',
      '      roomCol = floorCol * plank;',
      '    }',
      '  } else if (tZ <= tX && tZ <= tY) {',
      '    // 뒷벽: 걸레받이 + 가구/소파/책장 실루엣 + 방문',
      '    roomCol = wallCol * 0.92;',
      '    float furnH = -0.35 + 0.25 * r2;',
      '    float furnMask = step(hit.y, furnH) * step(-0.75 + r3 * 0.35, hit.x) * step(hit.x, 0.72 - r1 * 0.25);',
      '    roomCol = mix(roomCol, floorCol * 0.62, furnMask * 0.72);',
      '    float doorX = mix(-0.55, 0.55, step(0.5, r3));',
      '    float doorM = step(abs(hit.x - doorX), 0.26) * step(hit.y, 0.58);',
      '    roomCol = mix(roomCol, wallCol * 0.78, doorM * 0.45);',
      '    // 액자/TV 실루엣',
      '    float tvM = step(abs(hit.x), 0.36) * step(-0.18, hit.y) * step(hit.y, 0.28) * living;',
      '    roomCol = mix(roomCol, vec3(0.14, 0.15, 0.17), tvM * 0.75);',
      '  } else {',
      '    // 좌·우 옆벽: 상단 몰딩 음영 + 가구/선반 암시',
      '    roomCol = wallCol * 0.96;',
      '    float shelf = step(abs(hit.y - 0.15), 0.06) * step(0.25, zNorm) * step(zNorm, 0.75) * step(0.45, r4);',
      '    roomCol = mix(roomCol, floorCol * 0.72, shelf * 0.55);',
      '  }',
      '  // 12모서리 구석 AO + 깊이 감쇠 (방 입체감 핵심!)',
      '  float edgeX = smoothstep(0.0, 0.22, 1.0 - abs(hit.x));',
      '  float edgeY = smoothstep(0.0, 0.22, 1.0 - abs(hit.y));',
      '  float edgeZ = smoothstep(0.0, 0.25, 1.0 - zNorm);',
      '  float cornerAO = mix(0.52, 1.0, min(1.0, (edgeX + edgeY + edgeZ) * 0.52));',
      '  float depthShade = mix(1.0, 0.52, zNorm * zNorm);',
      '  roomCol *= cornerAO * depthShade;',
      '  // 원거리 안티앨리어싱',
      '  roomCol = mix(roomCol, wallCol * 0.62, farFade);',
      '  // 커튼 · 블라인드 레이어 (창 바로 안쪽 z≈0)',
      '  float cf = smoothstep(0.18, 0.94, r1);',
      '  float isBlind = step(0.76, r4) * (1.0 - living * 0.5);',
      '  float cu = mix(wuv.x, 1.0 - wuv.x, step(0.5, r3));',
      '  float biOpen = step(0.62, r2);',
      '  float cuEff = mix(cu, abs(wuv.x - 0.5) * 2.0, biOpen);',
      '  float curtEdge = mix(step(cuEff, cf * 1.02 - 0.015), step(1.0 - cf, wuv.y), isBlind);',
      '  float cm = mix(curtEdge, 0.38, farFade) * (1.0 - isDoor);',
      '  float fold = mix(0.90 + 0.10 * sin(wuv.x * 52.0 + r2 * 9.0), 0.91 + 0.09 * sin(wuv.y * 85.0), isBlind);',
      '  vec3 curtCol = mix(vec3(0.80,0.77,0.72), vec3(0.62,0.65,0.68), r2) * mix(fold, 1.0, farFade);',
      '  float isSheer = step(0.45, r2) * (1.0 - isBlind) * 0.35;',
      '  float curtOp = cm * (0.90 - isSheer);',
      '  // 낮 실내 기본 색(바깥보다 어둡게, 창틀 안쪽 깊이 투과 + 프레넬 반사 여지)',
      '  float ndv = clamp(dot(N, -vDirW), 0.0, 1.0);',
      '  float fres = pow(1.0 - ndv, 3.5);',
      '  vec3 dayInterior = mix(roomCol * 0.26, curtCol * 0.82, curtOp);',
      '  dayInterior = mix(dayInterior, vec3(0.16, 0.21, 0.27), fres * 0.42 * (1.0 - curtOp * 0.7));',
      '  // 밤 불 켜짐/꺼짐 + 3색온도 (2900K 전구색 / 4000K 주백색 / 5500K 형광등)',
      '  float onProb = mix(step(mix(0.56, 0.22, living), h1(cell + 11.9)), 0.5, farFade);',
      '  float on = mix(step(1.0 - uLit * 2.05, rh) * onProb, 0.78, isDoor);',
      '  vec3 lampC = mix(vec3(1.0, 0.73, 0.44), vec3(1.0, 0.89, 0.74), step(0.38, rh2));',
      '  lampC = mix(lampC, vec3(0.86, 0.93, 1.0), step(0.74, rh2));',
      '  if (isDoor > 0.5) lampC = vec3(1.0, 0.86, 0.66);',
      '  // 실내 조명 분포 (천장등 주변이 가장 밝고 벽·바닥에 입체적으로 번짐)',
      '  float lightDist = length(vec3(hit.x * 0.7, (hit.y - 0.85) * 0.75, (zNorm - 0.45) * 1.1));',
      '  float lightFall = 1.0 / (0.65 + lightDist * lightDist * 0.95);',
      '  vec3 litRoom = roomCol * lampC * (0.48 + 0.95 * lightFall + lampBoost) * (0.65 + 0.55 * r2);',
      '  // 커튼이 닫힌 곳은 안쪽 불빛이 천을 투과해 은은하게 번짐',
      '  vec3 litCurt = lampC * curtCol * (0.45 + 0.35 * smoothstep(0.08, 0.82, wuv.y)) * (0.75 + 0.35 * isSheer);',
      '  vec3 nightEmit = mix(litRoom, litCurt, curtOp);',
      '  res.col = dayInterior;',
      '  res.emissive = on * uNight * nightEmit;',
      '  res.clearGlass = clamp(1.0 - curtOp * 0.85, 0.08, 1.0);',
      '  return res;',
      '}'
    ].join('\n');

    // [기법 #278] 외벽 그늘·때(Baked AO & Weathering) 셰이더 훅 — 바닥 접촉 그늘 + 대형 빗물/얼룩
    function applyWallWeathering(mat, strength) {
      if (!mat || mat.userData._wallWth) return mat;
      if (!mat.isMeshStandardMaterial) return mat;
      mat.userData._wallWth = true;
      var stStr = (strength == null ? 1.0 : strength).toFixed(2);
      var prevOBC = mat.onBeforeCompile;
      var prevKey = mat.customProgramCacheKey;
      mat.customProgramCacheKey = function () {
        var k = prevKey ? prevKey.call(this) : '';
        if (k === this.onBeforeCompile.toString()) k = prevOBC ? prevOBC.toString() : '';
        return k + '|wallWth' + stStr;
      };
      mat.onBeforeCompile = function (sh, ren) {
        if (prevOBC) prevOBC.call(this, sh, ren);
        sh.uniforms.uWthMacro = { value: macroTex };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWthLocal; varying vec3 vWthNorm;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWthLocal = transformed; vWthNorm = normal;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D uWthMacro; varying vec3 vWthLocal; varying vec3 vWthNorm;')
          .replace('#include <map_fragment>', [
            '#include <map_fragment>',
            '{ float _wH = max(0.0, vWthLocal.y);',
            '  float _gAo = mix(0.76, 1.0, smoothstep(0.0, 1.7, _wH));',
            '  float _nHor = 1.0 - abs(normalize(vWthNorm).y);',
            '  float _mBig = texture2D(uWthMacro, vec2((vWthLocal.x + vWthLocal.z) * 0.038, _wH * 0.045)).r;',
            '  float _mDrip = texture2D(uWthMacro, vec2((vWthLocal.x + vWthLocal.z) * 0.24, _wH * 0.025 + 0.31)).r;',
            '  float _wth = mix(1.0, _gAo * (0.91 + 0.15 * _mBig) * (0.94 + 0.09 * _mDrip), _nHor * ' + stStr + ');',
            '  diffuseColor.rgb *= _wth;',
            '  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.88, 0.87, 0.84), (1.0 - _gAo) * 0.7 * _nHor * ' + stStr + '); }'
          ].join('\n'));
      };
      return mat;
    }

    // 공용 재질 — 아파트 정면: 인테리어 매핑(3D 방 깊이) + 실사 외벽 + 바닥·빗물 웨더링 (#278)
    function litFacade(mat, mk, mk2, snap) {
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uMask = { value: mk };
        sh.uniforms.uMask2 = { value: mk2 };
        sh.uniforms.uNight = U.night;
        sh.uniforms.uLit = U.lit;
        sh.uniforms.uAptWall = { value: getWallTexSet('apt_wall', 6.0, 6.0).map };
        sh.uniforms.uWthMacro = { value: macroTex };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aSeed; varying float vSeed; varying vec3 vImWPos, vImWNorm, vImLocal;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeed=aSeed; vImLocal=transformed; vImWPos=(modelMatrix*vec4(transformed,1.0)).xyz; vImWNorm=normalize(mat3(modelMatrix)*normal);');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D uMask,uMask2,uAptWall,uWthMacro; uniform float uNight,uLit; varying float vSeed; varying vec3 vImWPos, vImWNorm, vImLocal;\n' + IM_GLSL_COMMON)
          .replace('#include <metalnessmap_fragment>', [
            '#include <metalnessmap_fragment>',
            '{ vec4 mk=texture2D(uMask,vMapUv); vec2 wuv=texture2D(uMask2,vMapUv).rg; float glass=mk.r;',
            '  vec2 home=floor(vMapUv*vec2(2.,1.))+vec2(0.,vSeed*7.);',
            '  vec2 cell=home+vec2(floor(mk.g*8.+.5)*13.,0.);',
            '  float far=smoothstep(.05,.13,fwidth(vMapUv.y));',
            '  // 외벽 실사 텍스처 + 지면 접촉 그늘 + 빗물·오염 얼룩',
            '  vec3 awTex=texture2D(uAptWall,vMapUv*vec2(2.8,0.5)).rgb;',
            '  float _h = max(0.0, vImLocal.y);',
            '  float _gAo = mix(0.76, 1.0, smoothstep(0.0, 2.2, _h));',
            '  float _mBig = texture2D(uWthMacro, vec2((vImLocal.x + vImLocal.z)*0.035, _h*0.04)).r;',
            '  float _mDrip = texture2D(uWthMacro, vec2((vImLocal.x + vImLocal.z)*0.22, _h*0.025 + 0.19)).r;',
            '  vec3 wallCol = diffuseColor.rgb * mix(vec3(1.), awTex / vec3(.88,.87,.84), .78) * _gAo * (0.91 + 0.14 * _mBig) * (0.95 + 0.08 * _mDrip);',
            '  // 창문 영역 인테리어 매핑 (3D 방 깊이 + 천장등 + 커튼/블라인드)',
            '  vec3 vDirW = normalize(vImWPos - cameraPosition);',
            '  float living = step(abs(mk.g*8.-1.), .5);',
            '  IMResult im = evalInteriorMap(wuv, vDirW, vImWNorm, home, cell, living, 0.0, uNight, uLit, far);',
            '  diffuseColor.rgb = mix(wallCol, im.col, glass);',
            '  float clearG = glass * im.clearGlass;',
            '  roughnessFactor = mix(roughnessFactor, 0.05, clearG);',
            '  metalnessFactor = mix(metalnessFactor, 0.62, clearG);',
            '  totalEmissiveRadiance += glass * im.emissive; }'
          ].join('\n'));
        if (snap) sh.fragmentShader = sh.fragmentShader.replace('vSeed*7.', 'floor(vSeed+.5)*7.');
      };
      mat.customProgramCacheKey = function () { return snap ? 'litFacadeIMSnap' : 'litFacadeIM'; };
      return mat;
    }

    // 입체 빌라 유리 판 재질 — 인테리어 매핑(가까운 빌라 창 안쪽 3D 방 깊이 + 밤 불빛/커튼) (#278)
    function litVillaGlass(mat) {
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uNight = U.night;
        sh.uniforms.uLit = U.lit;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aWin,aHome,aSeed,aLiving; varying float vWin,vHome,vSeed,vLiving; varying vec2 vWinUv; varying vec3 vImWPos, vImWNorm;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin=aWin; vHome=aHome; vSeed=aSeed; vLiving=aLiving; vWinUv=uv; vImWPos=(modelMatrix*vec4(transformed,1.0)).xyz; vImWNorm=normalize(mat3(modelMatrix)*normal);');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uNight,uLit; varying float vWin,vHome,vSeed,vLiving; varying vec2 vWinUv; varying vec3 vImWPos, vImWNorm;\n' + IM_GLSL_COMMON)
          .replace('#include <metalnessmap_fragment>', [
            '#include <metalnessmap_fragment>',
            '{ vec2 wuv=vWinUv;',
            '  vec2 home=vec2(floor(vHome+.5),floor(vSeed+.5)*7.);',
            '  vec2 cell=home+vec2(floor(vWin+.5)*13.,0.);',
            '  float isDoor=step(vLiving,-.5);',
            '  float far=smoothstep(.05,.13,fwidth(wuv.y));',
            '  float living=step(.5,vLiving);',
            '  vec3 vDirW = normalize(vImWPos - cameraPosition);',
            '  IMResult im = evalInteriorMap(wuv, vDirW, vImWNorm, home, cell, living, isDoor, uNight, uLit * 1.45, far);',
            '  diffuseColor.rgb = im.col;',
            '  roughnessFactor = mix(0.84, 0.05, im.clearGlass);',
            '  metalnessFactor = mix(0.0, 0.65, im.clearGlass);',
            '  totalEmissiveRadiance += im.emissive; }'
          ].join('\n'));
      };
      mat.customProgramCacheKey = function () { return 'litVillaGlassIM'; };
      return mat;
    }


    var facadeMat = trackMat(litFacade(new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.86, metalness: 0 }), maskTex, mask2Tex, false));
    sideTex.repeat.set(1, 1);
    var sideMat = trackMat(new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.9 }));
    var crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6e3dd, roughness: 0.9 }));
    var stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6d6862, roughness: 0.8 }));
    var beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x401010 }));
    var beaconGeo = trackGeo(new THREE.SphereGeometry(0.3, 8, 6));
    var ourBldMat = trackMat(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    var ourBldGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    var lampHead = trackMat(new THREE.MeshBasicMaterial({ color: 0xd9d9d6 }));
    var poolMat = trackMat(new THREE.MeshBasicMaterial({ map: radialTex, color: 0xffc98a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    var poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.6 }));
    var townPts = trackMat(new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    var mulchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4d3f31, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    var bedGeo = trackGeo(new THREE.CircleGeometry(1, 28)); bedGeo.rotateX(-Math.PI / 2);
    var barkMat = trackMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    var coreMat = trackMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    var contactMat = trackMat(new THREE.MeshBasicMaterial({ map: radialTex, color: 0x0b1208, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    var contactGeo = trackGeo(new THREE.PlaneGeometry(1, 1)); contactGeo.rotateX(-Math.PI / 2);

    function leafMat(t) {
      var m = trackMat(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.92 }));
      m.onBeforeCompile = function (sh) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin + '\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.45));');
      };
      return m;
    }
    var LEAFM = {};

    // 땅 얼룩 재질 — yellow 값마다 별도 셰이더 프로그램으로 분리(문서 #1009 2-1)
    function macro(mat, yellow) {
      var yStr = yellow.toFixed(2);
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uMacro = { value: macroTex };
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vWXZ;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWXZ=(modelMatrix*vec4(transformed,1.)).xz;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D uMacro; varying vec2 vWXZ;')
          .replace('#include <map_fragment>', [
            '#include <map_fragment>',
            '{ float m1=clamp((texture2D(uMacro,vWXZ/92.).r-.5)*3.2+.5,0.,1.), m2=clamp((texture2D(uMacro,vWXZ/27.+.37).r-.5)*3.2+.5,0.,1.);',
            '  diffuseColor.rgb*=.68+.64*mix(m1,m2,.45);',
            '  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,1.06,.78),smoothstep(.55,.8,m2)*' + yStr + '); }'
          ].join('\n'));
      };
      mat.customProgramCacheKey = function () { return 'macro' + yStr; };
      return mat;
    }

    function addGround(x0, x1, z0, z1, map, tile, y, yellow) {
      var g = trackGeo(new THREE.PlaneGeometry(x1 - x0, z1 - z0)); g.rotateX(-Math.PI / 2);
      var t = map.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / tile, (z1 - z0) / tile); texList.push(t);
      var mat = trackMat(macro(new THREE.MeshStandardMaterial({ map: t, roughness: 1, polygonOffset: y > 0, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), yellow));
      var m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; SET.add(m);
    }
    function paveMat(rx, rz, col) {
      var t = paveTex.clone(); t.needsUpdate = true; t.repeat.set(rx, rz); texList.push(t);
      return trackMat(new THREE.MeshStandardMaterial({ map: t, color: col == null ? 0xffffff : col, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    }
    function pathMat() {
      var t = paveTex.clone(); t.needsUpdate = true; texList.push(t);
      return trackMat(new THREE.MeshStandardMaterial({ map: t, color: 0xe6dfd2, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    }
    function slab(x0, x1, z0, z1, mat, y) {
      var g = trackGeo(new THREE.PlaneGeometry(x1 - x0, z1 - z0)); g.rotateX(-Math.PI / 2);
      var m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, y == null ? 0.03 : y, (z0 + z1) / 2);
      m.receiveShadow = true; SET.add(m); PATHS.push([x0, x1, z0, z1]);
    }
    function addRoad(cx, cz, len, w, alongX) {
      var g = trackGeo(new THREE.PlaneGeometry(w, len)); g.rotateX(-Math.PI / 2);
      var t = roadTex.clone(); t.needsUpdate = true; t.repeat.set(1, len / 9); texList.push(t);
      var m = new THREE.Mesh(g, trackMat(new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
      m.position.set(cx, 0.03, cz); if (alongX) m.rotation.y = Math.PI / 2; m.receiveShadow = true; SET.add(m);
    }

    // 나무 덩어리(일반 A·B·P·S·F + 가벼운 나무 a·b·p)
    function fillGeo(g, col, uvFix) {
      var ng = g.index ? g.toNonIndexed() : g;
      if (ng !== g) g.dispose();
      var n = ng.attributes.position.count, c = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) { c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2]; }
      ng.setAttribute('color', new THREE.BufferAttribute(c, 3));
      if (uvFix) { var u2 = new Float32Array(n * 2); u2.fill(0.02); ng.setAttribute('uv', new THREE.BufferAttribute(u2, 2)); }
      return ng;
    }
    function cards(r, pads, n, s0, s1) {
      var P = [], N = [], UVs = [], C = [], m = new THREE.Matrix4(), e = new THREE.Euler(), v = new THREE.Vector3(), d = new THREE.Vector3();
      var Q = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, -0.5, 0, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]];
      for (var p = 0; p < pads.length; p++) {
        var cx = pads[p][0], cy = pads[p][1], cz = pads[p][2], rx = pads[p][3], ry = pads[p][4], rz = pads[p][5];
        for (var i = 0; i < n; i++) {
          d.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
          var rad = lerp(0.45, 1, Math.pow(r(), 0.6));
          var px = cx + d.x * rx * rad, py = cy + d.y * ry * rad, pz = cz + d.z * rz * rad, sz = lerp(s0, s1, r());
          e.set(r() * 6.283, r() * 6.283, r() * 6.283); m.makeRotationFromEuler(e);
          var ao = lerp(0.42, 1, rad) * lerp(0.72, 1, (d.y + 1) / 2) * lerp(0.85, 1.12, r());
          for (var qi = 0; qi < 6; qi++) {
            v.set(Q[qi][0] * sz, Q[qi][1] * sz, 0).applyMatrix4(m);
            var X = px + v.x, Y = py + v.y, Z = pz + v.z;
            P.push(X, Y, Z);
            var nx = (X - cx) / rx, ny = (Y - cy) / ry + 0.25, nz = (Z - cz) / rz, nl = Math.hypot(nx, ny, nz) || 1;
            N.push(nx / nl, ny / nl, nz / nl);
            UVs.push(Q[qi][2], Q[qi][3]); C.push(ao, ao, ao);
          }
        }
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UVs, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      return g;
    }
    function treeGeo(seed, o) {
      var r = rng(seed), parts = [];
      var tg = new THREE.CylinderGeometry(o.tr * 0.6, o.tr, o.th, 7, 1, true); tg.translate(0, o.th / 2, 0);
      parts.push(fillGeo(tg, o.bark, true));
      var cg = [];
      for (var i = 0; i < o.pads.length; i++) {
        var pd = o.pads[i], g0 = new THREE.IcosahedronGeometry(1, 1);
        g0.scale(pd[3] * 0.5, pd[4] * 0.5, pd[5] * 0.5); g0.translate(pd[0], pd[1], pd[2]);
        cg.push(fillGeo(g0, o.core, true));
      }
      var coreMerged = mergeGeos(THREE, cg, false);
      for (i = 0; i < cg.length; i++) cg[i].dispose();
      parts.push(coreMerged);
      var leafG = cards(r, o.pads, o.n, o.s0, o.s1);
      parts.push(leafG);
      var merged = trackGeo(mergeGeos(THREE, parts, true));
      for (i = 0; i < parts.length; i++) parts[i].dispose();
      return merged;
    }


    // 창밖 실사 그림 공용 경로 + 탭 전용 KTX2/Basis Universal 압축 로더 지원 (#278)
    var OUTSIDE_BASE = 'photos/outside/';      // 창밖 실사 그림(문서 #1032 · #274)
    var OUTSIDE_KTX2_BASE = 'photos/outside_ktx2/';      // #282 · 결정 #706: 탭 전용 압축 그림 56장
    var USE_KTX2 = !(opts.useKtx2 === false || (typeof global !== 'undefined' && (global.__OUT_KTX2 === false || (global.location && global.location.search && global.location.search.indexOf('ktx2=0') >= 0))));      // #282: 처음부터 켬, ?ktx2=0이면 webp
    var OUTSIDE_ON_LEAF_LOADED = null;
    var OUTSIDE_ON_BARK_LOADED = null;
    var OUTSIDE_IMG_CACHE = {};
    var OUTSIDE_KTX2_CACHE = {};
    var OUTSIDE_KTX2_LOADER = null;
    var OUTSIDE_TEX_META = []; // VRAM 실측용 (url, isKtx2, texRef, w, h, bytes)
    var OUTSIDE_PENDING_KTX2 = 0;

    function getKtx2Loader() {
      if (OUTSIDE_KTX2_LOADER) return OUTSIDE_KTX2_LOADER;
      if (typeof global !== 'undefined' && global.__REDAM_KTX2_CLASS && renderer) {
        var ldr = new global.__REDAM_KTX2_CLASS();
        ldr.setTranscoderPath(global.__REDAM_BASIS_PATH || 'libs/basis/');
        ldr.setWorkerLimit(2);
        ldr.detectSupport(renderer);
        OUTSIDE_KTX2_LOADER = ldr;
        return OUTSIDE_KTX2_LOADER;
      }
      if (typeof global !== 'undefined' && global.__REDAM_KTX2_LOADER) {
        OUTSIDE_KTX2_LOADER = global.__REDAM_KTX2_LOADER;
        return OUTSIDE_KTX2_LOADER;
      }
      return null;
    }

    function calcCompressedBytes(ct) {
      if (!ct || !ct.mipmaps || !ct.mipmaps.length) return 0;
      var sum = 0;
      for (var i = 0; i < ct.mipmaps.length; i++) {
        var m = ct.mipmaps[i];
        if (m && m.data) sum += m.data.byteLength;
      }
      return sum;
    }

    function loadSharedImage(url, cb) {
      var ent = OUTSIDE_IMG_CACHE[url];
      if (!ent) {
        ent = { img: new Image(), ready: false, cbs: [] };
        OUTSIDE_IMG_CACHE[url] = ent;
        ent.img.onload = function () {
          ent.ready = true;
          var list = ent.cbs.slice(); ent.cbs.length = 0;
          for (var i = 0; i < list.length; i++) list[i](ent.img);
          if (typeof global.__PRO_ON_TEX === 'function') global.__PRO_ON_TEX(url);
        };
        ent.img.src = url;
      }
      if (ent.ready) cb(ent.img);
      else ent.cbs.push(cb);
    }

    function loadSharedKtx2(url, cb) {
      var ent = OUTSIDE_KTX2_CACHE[url];
      if (!ent) {
        ent = { ct: null, ready: false, cbs: [] };
        OUTSIDE_KTX2_CACHE[url] = ent;
        var loader = getKtx2Loader();
        if (!loader) return false;
        OUTSIDE_PENDING_KTX2++;
        loader.load(url, function (ct) {
          OUTSIDE_PENDING_KTX2 = Math.max(0, OUTSIDE_PENDING_KTX2 - 1);
          ent.ct = ct; ent.ready = true;
          var list = ent.cbs.slice(); ent.cbs.length = 0;
          for (var i = 0; i < list.length; i++) list[i](ct);
          if (typeof global.__PRO_ON_TEX === 'function') global.__PRO_ON_TEX(url);
        }, undefined, function (err) {
          OUTSIDE_PENDING_KTX2 = Math.max(0, OUTSIDE_PENDING_KTX2 - 1);
          console.warn('[KTX2 fallback]', url, err);
        });
      }
      if (ent.ready) cb(ent.ct);
      else ent.cbs.push(cb);
      return true;
    }

    function loadImgTex(url, srgb, repeat, rx, ry, onLoad, clampY) {
      var aniso = Math.min(8, renderer && renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 4);
      var ktxUrl = url.replace(OUTSIDE_BASE, OUTSIDE_KTX2_BASE).replace(/\.webp$/i, '.ktx2');
      if (USE_KTX2 && getKtx2Loader() && url.indexOf(OUTSIDE_BASE) === 0) {
        // KTX2 CompressedTexture 자리표시자(1x1)를 먼저 반환하고 로드 완료 시 mipmaps/format을 제자리에 이식
        var ctPlaceholder = new THREE.CompressedTexture([], 1, 1);
        ctPlaceholder.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        ctPlaceholder.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        ctPlaceholder.wrapT = (repeat && !clampY) ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        if (rx && ry) ctPlaceholder.repeat.set(rx, ry);
        ctPlaceholder.anisotropy = aniso;
        ctPlaceholder.flipY = false;
        var metaRec = { url: ktxUrl, mode: 'ktx2', tex: ctPlaceholder, w: 0, h: 0, vramBytes: 0, format: 0, shared: false };
        OUTSIDE_TEX_META.push(metaRec);
        loadSharedKtx2(ktxUrl, function (srcCt) {
          ctPlaceholder.image = srcCt.image;
          ctPlaceholder.mipmaps = srcCt.mipmaps;
          ctPlaceholder.format = srcCt.format;
          ctPlaceholder.type = srcCt.type;
          ctPlaceholder.minFilter = srcCt.mipmaps && srcCt.mipmaps.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
          ctPlaceholder.magFilter = THREE.LinearFilter;
          ctPlaceholder.generateMipmaps = false;
          ctPlaceholder.flipY = false;
          ctPlaceholder.needsUpdate = true;
          metaRec.w = srcCt.image.width || 0;
          metaRec.h = srcCt.image.height || 0;
          metaRec.format = srcCt.format;
          metaRec.vramBytes = calcCompressedBytes(srcCt);
          if (typeof onLoad === 'function') onLoad(ctPlaceholder);
        });
        texList.push(ctPlaceholder);
        return ctPlaceholder;
      }
      var t = new THREE.Texture();
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      t.wrapT = (repeat && !clampY) ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      if (rx && ry) t.repeat.set(rx, ry);
      t.anisotropy = aniso;
      var wRec = { url: url, mode: 'webp', tex: t, w: 0, h: 0, vramBytes: 0, format: 'RGBA8' };
      OUTSIDE_TEX_META.push(wRec);
      loadSharedImage(url, function (im) {
        t.image = im;
        t.needsUpdate = true;
        wRec.w = im.naturalWidth || im.width || 0;
        wRec.h = im.naturalHeight || im.height || 0;
        // WebP는 GPU 업로드 시 비압축 RGBA8 (4B/px) + 밉맵(+33.3%) 차지
        wRec.vramBytes = Math.round(wRec.w * wRec.h * 4 * (4 / 3));
        if (typeof onLoad === 'function') onLoad(t);
      });
      texList.push(t);
      return t;
    }
    function loadLeafTex(key, file) {
      return loadImgTex(OUTSIDE_BASE + file, true, false, 0, 0, function () {
        if (typeof OUTSIDE_ON_LEAF_LOADED === 'function') OUTSIDE_ON_LEAF_LOADED(key);
      });
    }
    function loadBarkSet(key, colorFile, normFile) {
      return {
        map: loadImgTex(OUTSIDE_BASE + colorFile, true, true, 1, 1, function () {
          if (typeof OUTSIDE_ON_BARK_LOADED === 'function') OUTSIDE_ON_BARK_LOADED(key);
        }),
        normalMap: loadImgTex(OUTSIDE_BASE + normFile, false, true, 1, 1)
      };
    }

    // 외벽 기본 9종 파일 사전 (파생 스킨이 mx·my를 다르게 빌려 써도 이미지 1회만 디코딩해 공유!)
    var OUTSIDE_WALL_FILES = {
      red_brick:   { c: 'red_brick.webp',   n: 'red_brick_n.webp',   mx: 2.6,  my: 1.34, bump: 0.65 },
      ocher_brick: { c: 'ocher_brick.webp', n: 'ocher_brick_n.webp', mx: 2.6,  my: 1.34, bump: 0.65 },
      dark_brick:  { c: 'dark_brick.webp',  n: 'red_brick_n.webp',   mx: 2.6,  my: 1.34, bump: 0.65 },
      stone:       { c: 'stone.webp',       n: 'stone_n.webp',       mx: 3.6,  my: 3.6,  bump: 0.48 },
      zinc:        { c: 'zinc.webp',        n: 'zinc_n.webp',        mx: 3.44, my: 3.44, bump: 0.55 },
      stucco:      { c: 'stucco.webp',      n: 'stucco_n.webp',      mx: 2.8,  my: 2.8,  bump: 0.34 },
      vert_tile:   { c: 'vert_tile.webp',   n: 'vert_tile_n.webp',   mx: 2.0,  my: 2.0,  bump: 0.58 },
      concrete:    { c: 'concrete.webp',    n: 'concrete_n.webp',    mx: 3.6,  my: 3.0,  bump: 0.50 },
      shopfront:   { c: 'shopfront.webp',   n: 'shopfront_n.webp',   mx: 4.8,  my: 3.2,  bump: 0.45, clampY: true },
      apt_wall:    { c: 'apt_wall.webp',    n: 'apt_wall_n.webp',    mx: 6.0,  my: 6.0,  bump: 0.35 },
      apt_panel:   { c: 'apt_panel.webp',   n: 'apt_panel_n.webp',   mx: 4.0,  my: 4.0,  bump: 0.45 },
      apt_base:    { c: 'apt_base.webp',    n: 'apt_base_n.webp',    mx: 3.6,  my: 2.4,  bump: 0.55 }
    };
    var OUTSIDE_WALL_CACHE = {};
    function getWallTexSet(baseKey, mx, my, clampY) {
      var def = OUTSIDE_WALL_FILES[baseKey];
      if (!def) return null;
      var rx = mx || def.mx, ry = my || def.my, cy = clampY != null ? clampY : !!def.clampY;
      var ck = baseKey + '|' + rx + '|' + ry + '|' + (cy ? 1 : 0);
      if (OUTSIDE_WALL_CACHE[ck]) return OUTSIDE_WALL_CACHE[ck];
      var set = {
        map: loadImgTex(OUTSIDE_BASE + def.c, true, true, 1 / rx, 1 / ry, null, cy),
        normalMap: loadImgTex(OUTSIDE_BASE + def.n, false, true, 1 / rx, 1 / ry, null, cy),
        mx: rx, my: ry, bump: def.bump, fixed: cy
      };
      OUTSIDE_WALL_CACHE[ck] = set;
      return set;
    }

    // [1단계] 나노바나나3 수종별 가지 잎 6종 (512x512 투명 WebP · UV (0.5, 0) = 아래 줄기 시작점)
    var OUTSIDE_LEAVES = {
      zelkova: loadLeafTex('zelkova', 'leaf_zelkova.webp'),
      maple:   loadLeafTex('maple',   'leaf_maple.webp'),
      street:  loadLeafTex('street',  'leaf_street.webp'),
      pine:    loadLeafTex('pine',    'leaf_pine.webp'),
      conifer: loadLeafTex('conifer', 'leaf_conifer.webp'),
      shrub:   loadLeafTex('shrub',   'leaf_shrub.webp')
    };

    // [1단계 보완] 나노바나나3 나무껍질 2종 (512x512 seamless WebP + normalMap · 1m×1m 반복)
    var OUTSIDE_BARKS = {
      hardwood: loadBarkSet('hardwood', 'bark_hardwood.webp', 'bark_hardwood_n.webp'),
      pine:     loadBarkSet('pine',     'bark_pine.webp',     'bark_pine_n.webp')
    };

    // [2단계] 나노바나나3 주택가·상가 실사 외벽 9종 공용 레지스트리
    var OUTSIDE_WALLS = {
      red_brick:   getWallTexSet('red_brick'),
      ocher_brick: getWallTexSet('ocher_brick'),
      dark_brick:  getWallTexSet('dark_brick'),
      stone:       getWallTexSet('stone'),
      zinc:        getWallTexSet('zinc'),
      stucco:      getWallTexSet('stucco'),
      vert_tile:   getWallTexSet('vert_tile'),
      concrete:    getWallTexSet('concrete'),
      shopfront:   getWallTexSet('shopfront')
    };

    // [클로드 1단계 나무 뼈대 8종 + 3장 나무 판 자동 굽기 모듈]
    // 원본: claude_trees/나무뼈대_시험판_1209.html (문서 #1033)
    // - 8종: A(느티) · M(단풍) · B(은행) · PL(양버즘) · CH(벚나무) · P(소나무) · C(잣나무) · S(관목)
    // - 근경: 줄기(wood) + 잎판(leaf) 분리 InstancedMesh + customDepthMaterial(잎 모양 그림자)
    // - 중경(a·m·b·pl·ch·p·c): 3장 나무 판(세로 십자 2장 + 위 덮개 1장 = 삼각형 6개),
    //   근경 1번 나무를 3방향(0° · 90° · 위) 직교 촬영해 768x256 색+노멀맵 자동 굽기(빛 없음, 결정 #677)
    var CLAUDE_TREE_SP = [
      { id: 'A',  mid: 'a',  k: 'zelkova', n: '느티나무',   leafKey: 'zelkova', leafTint: 0xedf2e6, barkKey: 'hardwood', barkTint: 0xd8d2c8, mode: 'fork',   H: 11.2, W: 10.4, r: 0.28, fork: 2.3, lead: 5, leadAng: 30, leadLen: 8.4, up0: 0.10, depth: 2, kids: [5, 4], start: [0.30, 0.25], ang: [38, 42], lenR: [0.48, 0.50], up: [0.20, 0.12], wob: 0.12, card: 2.05, per: 2, leaf: 0x4f6e33, bark: 0x5c5449, rad: 3.6 },
      { id: 'M',  mid: 'm',  k: 'maple',   n: '단풍나무',   leafKey: 'maple',   leafTint: 0xeef3e6, barkKey: 'hardwood', barkTint: 0xc2bcb3, mode: 'fork',   H: 7.2,  W: 7.0,  r: 0.16, fork: 1.5, lead: 4, leadAng: 28, leadLen: 5.0, up0: 0.06, depth: 2, kids: [5, 4], start: [0.25, 0.20], ang: [45, 45], lenR: [0.45, 0.45], up: [0.08, 0.06], wob: 0.15, card: 1.55, per: 2, leaf: 0x5b7a38, bark: 0x4e4841, rad: 2.8 },
      { id: 'B',  mid: 'b',  k: 'ginkgo',  n: '은행나무',   leafKey: 'street',  leafTint: 0xf0f4e4, barkKey: 'hardwood', barkTint: 0xd2ccc2, mode: 'single', H: 11.5, W: 5.2,  r: 0.23, depth: 2, kids: [14, 3], start: [0.22, 0.30], ang: [36, 30], lenR: [0.30, 0.50], up: [0.30, 0.20], wob: 0.06, env: function (y) { return 1 - 0.6 * y; }, card: 1.55, per: 2, leaf: 0x627f38, bark: 0x5a544b, rad: 2.6 },
      { id: 'PL', mid: 'pl', k: 'plane',   n: '양버즘나무', leafKey: 'maple',   leafTint: 0xd0dbc6, barkKey: 'hardwood', barkTint: 0xe6e2d6, mode: 'fork',   H: 13.0, W: 10.6, r: 0.33, fork: 2.8, lead: 4, leadAng: 22, leadLen: 9.8, up0: 0.10, depth: 2, kids: [5, 4], start: [0.30, 0.22], ang: [44, 44], lenR: [0.40, 0.40], up: [0.12, 0.08], wob: 0.12, card: 2.25, per: 2, leaf: 0x516f36, bark: 0x7d786b, rad: 3.8 },
      { id: 'CH', mid: 'ch', k: 'cherry',  n: '벚나무',     leafKey: 'zelkova', leafTint: 0xdde8d2, barkKey: 'hardwood', barkTint: 0xa89892, mode: 'fork',   H: 7.4,  W: 8.6,  r: 0.20, fork: 1.7, lead: 4, leadAng: 42, leadLen: 6.0, up0: 0.02, depth: 2, kids: [5, 4], start: [0.25, 0.20], ang: [40, 46], lenR: [0.42, 0.42], up: [0.00, -0.05], wob: 0.14, card: 1.60, per: 2, leaf: 0x5b763d, bark: 0x453b37, rad: 3.1 },
      { id: 'P',  mid: 'p',  k: 'pine',    n: '소나무',     leafKey: 'pine',    leafTint: 0xe6ece2, barkKey: 'pine',     barkTint: 0xeee4dc, mode: 'single', H: 9.6,  W: 7.6,  r: 0.22, lean: 0.20, depth: 2, kids: [7, 4], start: [0.45, 0.35], ang: [70, 38], lenR: [0.40, 0.50], up: [0.18, 0.30], wob: 0.28, env: function (y) { return 1 - 0.45 * y; }, card: 2.10, per: 2, flat: 0.75, leaf: 0x3b5733, bark: 0x6c4c38, rad: 2.9 },
      { id: 'C',  mid: 'c',  k: 'conifer', n: '잣나무',     leafKey: 'conifer', leafTint: 0xe4ece4, barkKey: 'pine',     barkTint: 0xb6a498, mode: 'single', H: 11.4, W: 5.4,  r: 0.23, depth: 2, kids: [20, 3], start: [0.08, 0.30], ang: [80, 42], lenR: [0.21, 0.50], up: [-0.04, 0.10], wob: 0.05, env: function (y) { return Math.max(0.07, 1 - y); }, card: 1.65, per: 2, leaf: 0x365239, bark: 0x4e4238, rad: 2.3 },
      { id: 'S',  mid: 's',  k: 'shrub',   n: '관목',       leafKey: 'shrub',   leafTint: 0xeaf0e4, barkKey: 'hardwood', barkTint: 0xbfb8ae, mode: 'fork',   H: 1.25, W: 1.55, r: 0.035, fork: 0, lead: 4, leadAng: 32, leadLen: 1.05, up0: 0.10, depth: 1, kids: [3], start: [0.30], ang: [42], lenR: [0.42], up: [0.10], wob: 0.15, card: 0.85, per: 2, leaf: 0x496634, bark: 0x4d453b, rad: 0.9 }
    ];

    var CT_Y = new THREE.Vector3(0, 1, 0), CT_X = new THREE.Vector3(1, 0, 0);
    function ctRu(R) {
      var z = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - z * z);
      return new THREE.Vector3(s * Math.cos(a), z, s * Math.sin(a));
    }
    function ctChildDir(pd, pitchDeg, roll) {
      var p1 = new THREE.Vector3().crossVectors(pd, Math.abs(pd.y) < 0.9 ? CT_Y : CT_X).normalize();
      var p2 = new THREE.Vector3().crossVectors(pd, p1);
      var perp = p1.multiplyScalar(Math.cos(roll)).addScaledVector(p2, Math.sin(roll));
      var pr = pitchDeg * Math.PI / 180;
      return pd.clone().multiplyScalar(Math.cos(pr)).addScaledVector(perp, Math.sin(pr)).normalize();
    }
    function ctTube(B, pts, rads, sides) {
      var base = B.wp.length / 3, n = pts.length, circ = Math.max(0.25, 2 * Math.PI * rads[0]);
      var N = null, v = 0, i, s;
      for (i = 0; i < n; i++) {
        var t = (i === 0 ? pts[1].clone().sub(pts[0]) : i === n - 1 ? pts[i].clone().sub(pts[i - 1]) : pts[i + 1].clone().sub(pts[i - 1])).normalize();
        if (i > 0) v += pts[i].distanceTo(pts[i - 1]);
        if (!N) N = new THREE.Vector3().crossVectors(t, Math.abs(t.y) < 0.95 ? CT_Y : CT_X).normalize();
        else N.addScaledVector(t, -N.dot(t)).normalize();
        var Bn = new THREE.Vector3().crossVectors(t, N);
        for (s = 0; s <= sides; s++) {
          var a = s / sides * Math.PI * 2;
          var d = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(Bn, Math.sin(a));
          var p = pts[i].clone().addScaledVector(d, rads[i]);
          B.wp.push(p.x, p.y, p.z); B.wn.push(d.x, d.y, d.z); B.wu.push(s / sides * circ, v);
        }
      }
      for (i = 0; i < n - 1; i++) {
        for (s = 0; s < sides; s++) {
          var ia = base + i * (sides + 1) + s, ib = ia + 1, ic = ia + sides + 1, id = ic + 1;
          B.wi.push(ia, ib, ic, ib, id, ic);
        }
      }
    }
    function ctAddCard(B, sp, R, P, dir) {
      var s = sp.card * (0.82 + 0.36 * R());
      var up = dir.clone().multiplyScalar(0.6).add(ctRu(R).multiplyScalar(0.7)).addScaledVector(CT_Y, 0.3).normalize();
      var side;
      if (sp.flat) {
        up.y *= 1 - sp.flat; up.normalize();
        side = new THREE.Vector3().crossVectors(up, CT_Y).normalize().addScaledVector(CT_Y, (R() - 0.5) * 0.35).normalize();
      } else {
        side = new THREE.Vector3().crossVectors(up, ctRu(R));
        if (side.lengthSq() < 1e-6) side.crossVectors(up, CT_X);
        side.normalize();
      }
      B.cards.push({ P: P.clone(), up: up, side: side, s: s, k: 0.84 + 0.28 * R(), h: (R() - 0.5) * 0.07 });
    }
    function ctGrow(B, sp, R, p0, dir, len, r0, lvl) {
      var trunk = sp.mode === 'single' && lvl === 0, L = Math.min(lvl, 2);
      var segs = [6, 4, 2][L] + (trunk ? 4 : 0), sides = [7, 5, 3][L], rEnd = trunk ? r0 * 0.12 : r0 * 0.42;
      var up = lvl === 0 ? (trunk ? 0.35 : sp.up0) : sp.up[lvl - 1], wob = sp.wob * (lvl === 0 ? 1 : 1.3);
      var pts = [p0.clone()], rads = [r0], dirs = [dir.clone()], d = dir.clone(), p = p0.clone(), step = len / segs, i;
      for (i = 1; i <= segs; i++) {
        d.addScaledVector(CT_Y, up * 0.5).add(ctRu(R).multiplyScalar(wob)).normalize();
        p.addScaledVector(d, step); pts.push(p.clone()); dirs.push(d.clone()); rads.push(lerp(r0, rEnd, i / segs));
      }
      ctTube(B, pts, rads, sides);
      function at(t) {
        var f = t * segs, idx = Math.min(segs - 1, Math.floor(f)), u = f - idx;
        return { p: pts[idx].clone().lerp(pts[idx + 1], u), d: dirs[idx + 1].clone(), r: lerp(rads[idx], rads[idx + 1], u) };
      }
      if (lvl < sp.depth) {
        var n = sp.kids[lvl], st = sp.start[lvl];
        for (var k = 0; k < n; k++) {
          var t = st + (1 - st) * ((k + 0.3 + 0.4 * R()) / n), q = at(t);
          var cd = ctChildDir(q.d, sp.ang[lvl] * (0.85 + 0.3 * R()), k * 2.39996 + R() * 0.6);
          var env = sp.env ? sp.env(clamp(q.p.y / sp.H, 0, 1)) : 1, tf = trunk ? 1 : 1 - 0.35 * t;
          ctGrow(B, sp, R, q.p, cd, len * sp.lenR[lvl] * env * tf * (0.8 + 0.4 * R()), Math.max(0.012, q.r * 0.6), lvl + 1);
        }
      } else {
        for (var j = 0; j < sp.per; j++) {
          var q2 = at(Math.min(1, 0.45 + 0.55 * (j + 0.5 + R() * 0.5) / sp.per));
          ctAddCard(B, sp, R, q2.p, q2.d);
        }
      }
    }
    function buildClaudeTree(sp, seed) {
      var R = rng(seed), B = { wp: [], wn: [], wu: [], wi: [], cards: [] }, i;
      if (sp.mode === 'single') {
        var d0 = CT_Y.clone();
        if (sp.lean) d0.add(ctRu(R).setY(0).normalize().multiplyScalar(sp.lean)).normalize();
        ctGrow(B, sp, R, new THREE.Vector3(), d0, sp.H * 0.92, sp.r, 0);
      } else {
        var top = new THREE.Vector3();
        if (sp.fork > 0) {
          var pts = [], rads = [], tp = new THREE.Vector3();
          for (i = 0; i <= 3; i++) {
            pts.push(tp.clone());
            rads.push(sp.r * (i === 0 ? 1.25 : lerp(1, 0.85, i / 3)));
            tp.y += sp.fork / 3; tp.x += (R() - 0.5) * 0.08; tp.z += (R() - 0.5) * 0.08;
          }
          ctTube(B, pts, rads, 8); top = pts[3];
        }
        for (i = 0; i < sp.lead; i++) {
          var o = sp.fork > 0 ? top.clone() : new THREE.Vector3((R() - 0.5) * 0.3, 0, (R() - 0.5) * 0.3);
          var d1 = ctChildDir(CT_Y, sp.leadAng * (0.85 + 0.3 * R()), i * Math.PI * 2 / sp.lead + R() * 0.5);
          ctGrow(B, sp, R, o, d1, sp.leadLen * (0.85 + 0.3 * R()), sp.r * (sp.fork > 0 ? 0.6 : 1), 0);
        }
      }
      var C = new THREE.Vector3();
      for (i = 0; i < B.cards.length; i++) C.add(B.cards[i].P);
      C.divideScalar(Math.max(1, B.cards.length));
      var lp = [], ln = [], lu = [], lc = [], li = [], tmp = new THREE.Vector3();
      var uvArr = [0, 0, 1, 0, 1, 1, 0, 1];
      for (i = 0; i < B.cards.length; i++) {
        var c = B.cards[i];
        var base = c.P.clone().addScaledVector(c.up, -0.18 * c.s);
        var hw = c.side.clone().multiplyScalar(c.s * 0.5), hu = c.up.clone().multiplyScalar(c.s);
        var vs = [base.clone().sub(hw), base.clone().add(hw), base.clone().add(hw).add(hu), base.clone().sub(hw).add(hu)];
        var fn = new THREE.Vector3().crossVectors(c.side, c.up).normalize();
        var mid = base.clone().addScaledVector(c.up, c.s * 0.5);
        if (fn.dot(tmp.copy(mid).sub(C)) < 0) fn.negate();
        var o2 = lp.length / 3;
        for (var vi = 0; vi < 4; vi++) {
          var vx = vs[vi];
          var nn = fn.clone().multiplyScalar(0.35).addScaledVector(tmp.copy(vx).sub(C).normalize(), 0.65);
          if (sp.flat) nn.lerp(CT_Y, sp.flat * 0.5);
          nn.normalize();
          lp.push(vx.x, vx.y, vx.z); ln.push(nn.x, nn.y, nn.z);
          lu.push(uvArr[vi * 2], uvArr[vi * 2 + 1]);
          lc.push(c.k * (1 + c.h), c.k, c.k * (1 - c.h));
        }
        li.push(o2, o2 + 1, o2 + 2, o2, o2 + 2, o2 + 3); // DoubleSide + 양면 법선 고정으로 삼각형 50% 절감
      }
      var wood = trackGeo(new THREE.BufferGeometry());
      wood.setAttribute('position', new THREE.Float32BufferAttribute(B.wp, 3));
      wood.setAttribute('normal', new THREE.Float32BufferAttribute(B.wn, 3));
      wood.setAttribute('uv', new THREE.Float32BufferAttribute(B.wu, 2));
      var wc = new Float32Array(B.wp.length); wc.fill(1);
      wood.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3));
      wood.setIndex(B.wi);
      var leaf = trackGeo(new THREE.BufferGeometry());
      leaf.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
      leaf.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3));
      leaf.setAttribute('uv', new THREE.Float32BufferAttribute(lu, 2));
      leaf.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
      leaf.setIndex(li);
      wood.computeBoundingBox(); leaf.computeBoundingBox();
      var box = wood.boundingBox.clone().union(leaf.boundingBox);
      return { wood: wood, leaf: leaf, box: box, cy: C.y };
    }


    // [기법 #278] 나무 8종 위 반구 8x8 옥타헤드럴 임포스터 모듈
    // - 오프라인으로 구운 색(Albedo+Alpha) + 오브젝트공간 법선(RGB)+깊이(A) 아틀라스 16장 사용
    // - 판 1장(삼각형 2개) + 3-셀 삼각형 보간 + 깊이 패럴랙스 + 정점 셰이더 바람 + 방과 같은 해/하늘 실시간 PBR 조명(결정 #677)
    // - 20~55m 임포스터는 customDepthMaterial로 진짜 나무 실루엣 그림자까지 드리움
    var IMPOSTOR_META = {"zelkova":{"id":"A","mid":"a","key":"zelkova","name":"느티나무","cx":-0.2369,"cy":5.5944,"cz":0.5066,"radius":6.4847,"boxMin":[-4.008,-0.011,-4.693],"boxMax":[3.534,11.2,5.707],"fillPct":16.9,"albedoWebpKB":80.1,"normalWebpKB":426.4},"maple":{"id":"M","mid":"m","key":"maple","name":"단풍나무","cx":0.4392,"cy":3.5952,"cz":-0.3559,"radius":4.1804,"boxMin":[-2.556,-0.01,-3.856],"boxMax":[3.434,7.2,3.144],"fillPct":22.9,"albedoWebpKB":121.7,"normalWebpKB":473.8},"ginkgo":{"id":"B","mid":"b","key":"ginkgo","name":"은행나무","cx":0.3801,"cy":5.7481,"cz":0.0272,"radius":6.0105,"boxMin":[-2.22,-0.004,-2.354],"boxMax":[2.98,11.5,2.409],"fillPct":12.2,"albedoWebpKB":67.8,"normalWebpKB":276.3},"plane":{"id":"PL","mid":"pl","key":"plane","name":"양버즘나무","cx":0.4214,"cy":6.4962,"cz":0.9271,"radius":8.2599,"boxMin":[-4.879,-0.008,-3.639],"boxMax":[5.721,13,5.493],"fillPct":14.9,"albedoWebpKB":73.7,"normalWebpKB":362.2},"cherry":{"id":"CH","mid":"ch","key":"cherry","name":"벚나무","cx":0.3187,"cy":3.6927,"cz":0.2877,"radius":4.9639,"boxMin":[-3.981,-0.015,-3.726],"boxMax":[4.619,7.4,4.301],"fillPct":19.5,"albedoWebpKB":89.7,"normalWebpKB":461.2},"pine":{"id":"P","mid":"p","key":"pine","name":"소나무","cx":-0.5731,"cy":4.7782,"cz":0.9739,"radius":6.3282,"boxMin":[-4.373,-0.044,-2.416],"boxMax":[3.227,9.6,4.364],"fillPct":8.4,"albedoWebpKB":55.9,"normalWebpKB":249.4},"conifer":{"id":"C","mid":"c","key":"conifer","name":"잣나무","cx":0.2096,"cy":5.6955,"cz":-0.1558,"radius":5.9855,"boxMin":[-2.299,-0.009,-2.856],"boxMax":[2.718,11.4,2.544],"fillPct":13,"albedoWebpKB":60.8,"normalWebpKB":286.3},"shrub":{"id":"S","mid":"s","key":"shrub","name":"관목","cx":-0.0513,"cy":0.6195,"cz":-0.0215,"radius":0.9593,"boxMin":[-0.826,-0.011,-0.74],"boxMax":[0.724,1.25,0.697],"fillPct":20.4,"albedoWebpKB":98.7,"normalWebpKB":314}};
    var IMP_GRID = 8;
    var IMP_QUAD_GEO = trackGeo(new THREE.PlaneGeometry(2, 2));

    var IMP_OCTA_GLSL = [
      'const float IMP_G = ' + IMP_GRID.toFixed(1) + ';',
      'const float IMP_GM1 = ' + (IMP_GRID - 1).toFixed(1) + ';',
      'vec2 dirToHemiOcta(vec3 d) {',
      '  d.y = max(0.001, d.y);',
      '  vec3 a = d / (abs(d.x) + abs(d.y) + abs(d.z));',
      '  return clamp(vec2(0.5 * (a.x + a.z + 1.0), 0.5 * (a.z - a.x + 1.0)), 0.0, 1.0);',
      '}',
      'vec3 hemiOctaToDir(vec2 uv) {',
      '  float ox = uv.x - uv.y;',
      '  float oz = uv.x + uv.y - 1.0;',
      '  float oy = max(0.0, 1.0 - abs(ox) - abs(oz));',
      '  return normalize(vec3(ox, oy, oz));',
      '}',
      'void cellBasis(vec3 cDir, out vec3 cRight, out vec3 cUp) {',
      '  vec3 upR = abs(cDir.y) > 0.999 ? vec3(0.0, 0.0, -1.0) : vec3(0.0, 1.0, 0.0);',
      '  cRight = normalize(cross(upR, cDir));',
      '  cUp = cross(cDir, cRight);',
      '}'
    ].join('\n');

    function createImpostorMaterial(sp) {
      var m = IMPOSTOR_META[sp.k];
      var albTex = loadImgTex(OUTSIDE_BASE + 'imp_' + sp.k + '_a.webp', true, false, 0, 0, function () { shadowDirty = true; });
      var nrmTex = loadImgTex(OUTSIDE_BASE + 'imp_' + sp.k + '_n.webp', false, false, 0, 0);
      sp.impAlbTex = albTex;
      sp.impNrmTex = nrmTex;
      sp.impMeta = m;

      var mat = trackMat(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.30,
        side: THREE.FrontSide
      }));

      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uImpAlb = { value: albTex };
        sh.uniforms.uImpNrm = { value: nrmTex };
        sh.uniforms.uImpCenter = { value: new THREE.Vector3(m.cx, m.cy, m.cz) };
        sh.uniforms.uImpRadius = { value: m.radius };
        sh.uniforms.uTime = U.uTime;

        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', [
            '#include <common>',
            'uniform vec3 uImpCenter; uniform float uImpRadius, uTime;',
            'varying vec2 vCellA, vCellB, vCellC;',
            'varying vec2 vUvA, vUvB, vUvC;',
            'varying vec2 vOffA, vOffB, vOffC;',
            'varying vec3 vWeights;',
            'varying mat3 vImpRotView;',
            IMP_OCTA_GLSL
          ].join('\n'))
          .replace('#include <begin_vertex>', [
            '#include <begin_vertex>',
            '// 인스턴스 회전·스케일 추출 + 카메라 향하는 빌보드 쿼드 구성 + 정점 셰이더 바람 흔들림',
            'vec3 iCol0 = vec3(1.0,0.0,0.0), iCol1 = vec3(0.0,1.0,0.0), iCol2 = vec3(0.0,0.0,1.0);',
            'vec3 wCenter = (modelMatrix * vec4(uImpCenter, 1.0)).xyz;',
            '#ifdef USE_INSTANCING',
            '  float iSx = max(0.001, length(instanceMatrix[0].xyz));',
            '  float iSy = max(0.001, length(instanceMatrix[1].xyz));',
            '  float iSz = max(0.001, length(instanceMatrix[2].xyz));',
            '  iCol0 = instanceMatrix[0].xyz / iSx;',
            '  iCol1 = instanceMatrix[1].xyz / iSy;',
            '  iCol2 = instanceMatrix[2].xyz / iSz;',
            '  wCenter = (modelMatrix * instanceMatrix * vec4(uImpCenter, 1.0)).xyz;',
            '#endif',
            'mat3 instRot = mat3(iCol0, iCol1, iCol2);',
            'vec3 wView = normalize(cameraPosition - wCenter);',
            'vec3 lView = normalize(transpose(instRot) * wView);',
            'lView.y = max(0.001, lView.y); lView = normalize(lView);',
            'vec3 bRight, bUp;',
            'cellBasis(lView, bRight, bUp);',
            '// 바람 흔들림 (아래 뿌리 고정, 위 수관만 살랑)',
            'float wMask = smoothstep(-0.65, 0.95, position.y);',
            'float wPhase = uTime * 1.45 + wCenter.x * 0.27 + wCenter.z * 0.31;',
            'float wSway = (sin(wPhase) * 0.65 + sin(wPhase * 2.13 + 1.4) * 0.35) * 0.032 * wMask;',
            'vec2 qNorm = position.xy + vec2(wSway, -abs(wSway) * 0.12);',
            'vec3 pRel = bRight * qNorm.x + bUp * qNorm.y;',
            'transformed = uImpCenter + pRel * uImpRadius;',
            '// 위 반구 8x8 옥타헤드럴 3-셀 무게중심 가중치 & 가상 평면 투영 UV',
            'vec2 octG = dirToHemiOcta(lView) * IMP_GM1;',
            'vec2 c0 = min(floor(octG), vec2(IMP_GM1 - 1.0));',
            'vec2 fr = clamp(octG - c0, 0.0, 1.0);',
            'if (fr.x >= fr.y) {',
            '  vCellA = c0; vCellB = c0 + vec2(1.0, 0.0); vCellC = c0 + vec2(1.0, 1.0);',
            '  vWeights = vec3(1.0 - fr.x, fr.x - fr.y, fr.y);',
            '} else {',
            '  vCellA = c0; vCellB = c0 + vec2(0.0, 1.0); vCellC = c0 + vec2(1.0, 1.0);',
            '  vWeights = vec3(1.0 - fr.y, fr.y - fr.x, fr.x);',
            '}',
            'vec3 dA = hemiOctaToDir(vCellA / IMP_GM1), rA, uA; cellBasis(dA, rA, uA);',
            'float dnA = max(0.32, dot(lView, dA)); vec3 prA = pRel - lView * (dot(pRel, dA) / dnA);',
            'vUvA = vec2(dot(prA, rA), dot(prA, uA)) * 0.5 + 0.5;',
            'vOffA = vec2(dot(lView, rA), dot(lView, uA)) / dnA;',
            'vec3 dB = hemiOctaToDir(vCellB / IMP_GM1), rB, uB; cellBasis(dB, rB, uB);',
            'float dnB = max(0.32, dot(lView, dB)); vec3 prB = pRel - lView * (dot(pRel, dB) / dnB);',
            'vUvB = vec2(dot(prB, rB), dot(prB, uB)) * 0.5 + 0.5;',
            'vOffB = vec2(dot(lView, rB), dot(lView, uB)) / dnB;',
            'vec3 dC = hemiOctaToDir(vCellC / IMP_GM1), rC, uC; cellBasis(dC, rC, uC);',
            'float dnC = max(0.32, dot(lView, dC)); vec3 prC = pRel - lView * (dot(pRel, dC) / dnC);',
            'vUvC = vec2(dot(prC, rC), dot(prC, uC)) * 0.5 + 0.5;',
            'vOffC = vec2(dot(lView, rC), dot(lView, uC)) / dnC;',
            'vImpRotView = mat3(viewMatrix * modelMatrix) * instRot;'
          ].join('\n'));

        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', [
            '#include <common>',
            'uniform sampler2D uImpAlb, uImpNrm;',
            'varying vec2 vCellA, vCellB, vCellC, vUvA, vUvB, vUvC, vOffA, vOffB, vOffC;',
            'varying vec3 vWeights; varying mat3 vImpRotView;',
            'const float IMP_INV_G = 1.0 / ' + IMP_GRID.toFixed(1) + ';',
            'vec2 impAtlasUv(vec2 cell, vec2 luv) {',
            '  return (cell + clamp(luv, 0.012, 0.988)) * IMP_INV_G;',
            '}'
          ].join('\n'))
          .replace('#include <map_fragment>', [
            '#include <map_fragment>',
            '// 깊이 패럴랙스 보정 + 3-셀 부드러운 보간 (색 + 오브젝트 공간 법선 + 깊이)',
            'float dA0 = texture2D(uImpNrm, impAtlasUv(vCellA, vUvA)).a * 2.0 - 1.0;',
            'float dB0 = texture2D(uImpNrm, impAtlasUv(vCellB, vUvB)).a * 2.0 - 1.0;',
            'float dC0 = texture2D(uImpNrm, impAtlasUv(vCellC, vUvC)).a * 2.0 - 1.0;',
            'vec2 uvA2 = vUvA - vOffA * (dA0 * 0.22);',
            'vec2 uvB2 = vUvB - vOffB * (dB0 * 0.22);',
            'vec2 uvC2 = vUvC - vOffC * (dC0 * 0.22);',
            'float inA = step(0.0, uvA2.x)*step(uvA2.x, 1.0)*step(0.0, uvA2.y)*step(uvA2.y, 1.0);',
            'float inB = step(0.0, uvB2.x)*step(uvB2.x, 1.0)*step(0.0, uvB2.y)*step(uvB2.y, 1.0);',
            'float inC = step(0.0, uvC2.x)*step(uvC2.x, 1.0)*step(0.0, uvC2.y)*step(uvC2.y, 1.0);',
            'vec4 cA = texture2D(uImpAlb, impAtlasUv(vCellA, uvA2)); cA.a *= inA;',
            'vec4 cB = texture2D(uImpAlb, impAtlasUv(vCellB, uvB2)); cB.a *= inB;',
            'vec4 cC = texture2D(uImpAlb, impAtlasUv(vCellC, uvC2)); cC.a *= inC;',
            'float aSum = cA.a * vWeights.x + cB.a * vWeights.y + cC.a * vWeights.z;',
            'if (aSum < 0.48) discard;',
            'vec4 nA = texture2D(uImpNrm, impAtlasUv(vCellA, uvA2));',
            'vec4 nB = texture2D(uImpNrm, impAtlasUv(vCellB, uvB2));',
            'vec4 nC = texture2D(uImpNrm, impAtlasUv(vCellC, uvC2));',
            'float wA = vWeights.x * cA.a, wB = vWeights.y * cB.a, wC = vWeights.z * cC.a;',
            'float wTot = max(0.0001, wA + wB + wC);',
            'vec3 albBlend = (cA.rgb * wA + cB.rgb * wB + cC.rgb * wC) / wTot;',
            'vec3 nrmBlend = (nA.rgb * wA + nB.rgb * wB + nC.rgb * wC) / wTot;',
            'float depBlend = (nA.a * wA + nB.a * wB + nC.a * wC) / wTot;',
            'diffuseColor.rgb *= albBlend * mix(0.84, 1.04, depBlend);',
            'diffuseColor.a = 1.0;',
            'vec3 impObjN = normalize(nrmBlend * 2.0 - 1.0);'
          ].join('\n'))
          .replace('#include <normal_fragment_begin>', [
            '#include <normal_fragment_begin>',
            '// 아틀라스에서 읽은 오브젝트 공간 법선을 뷰 공간으로 변환해 실시간 태양·하늘 빛 적용!',
            'vec3 impN = normalize(vImpRotView * impObjN);',
            'vec3 impUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);',
            'impN = normalize(mix(impN, impUp, 0.26));',
            'vec3 impV = normalize(vViewPosition);',
            'float impNdv = dot(impN, impV);',
            'if (impNdv < 0.28) impN = normalize(impN + impV * (0.28 - impNdv) * 1.25);',
            'normal = impN;',
            'nonPerturbedNormal = normal;'
          ].join('\n'));
      };
      mat.customProgramCacheKey = function () { return 'octaImpostor8x8'; };

      // 20~55m 임포스터 그림자용 customDepthMaterial (태양 시점 가장 가까운 1셀 알파 컷아웃)
      var dMat = trackMat(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
      dMat.onBeforeCompile = function (sh) {
        sh.uniforms.uImpAlb = { value: albTex };
        sh.uniforms.uImpCenter = { value: new THREE.Vector3(m.cx, m.cy, m.cz) };
        sh.uniforms.uImpRadius = { value: m.radius };
        sh.uniforms.uSunDir = U.uSunDir;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', [
            '#include <common>',
            'uniform vec3 uImpCenter, uSunDir; uniform float uImpRadius;',
            'varying vec2 vDepAtlasUv;',
            IMP_OCTA_GLSL
          ].join('\n'))
          .replace('#include <begin_vertex>', [
            '#include <begin_vertex>',
            'vec3 iCol0 = vec3(1.0,0.0,0.0), iCol1 = vec3(0.0,1.0,0.0), iCol2 = vec3(0.0,0.0,1.0);',
            '#ifdef USE_INSTANCING',
            '  iCol0 = normalize(instanceMatrix[0].xyz);',
            '  iCol1 = normalize(instanceMatrix[1].xyz);',
            '  iCol2 = normalize(instanceMatrix[2].xyz);',
            '#endif',
            'mat3 instRot = mat3(iCol0, iCol1, iCol2);',
            'vec3 lSun = normalize(transpose(instRot) * normalize(uSunDir));',
            'lSun.y = max(0.01, lSun.y); lSun = normalize(lSun);',
            'vec2 cell = floor(dirToHemiOcta(lSun) * IMP_GM1 + 0.5);',
            'vec3 cDir = hemiOctaToDir(cell / IMP_GM1);',
            'vec3 bR, bU; cellBasis(cDir, bR, bU);',
            'transformed = uImpCenter + (bR * position.x + bU * position.y) * uImpRadius;',
            'vDepAtlasUv = (cell + clamp(position.xy * 0.5 + 0.5, 0.012, 0.988)) / IMP_G;'
          ].join('\n'));
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D uImpAlb; varying vec2 vDepAtlasUv;')
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (texture2D(uImpAlb, vDepAtlasUv).a < 0.42) discard;');
      };
      dMat.customProgramCacheKey = function () { return 'octaImpostorDepth8x8'; };
      sp.impMat = mat;
      sp.impDepthMat = dMat;
      sp.boardGeo = IMP_QUAD_GEO;
      sp.boardMat = mat;
    }
    var bakeRTs = [];


    // 8종 초기화: 근경 3개 변주 생성 + 나노바나나3 잎 연결 + 3장 판 초기 굽기
    var SPEC = {};
    var T = {};
    for (var si = 0; si < CLAUDE_TREE_SP.length; si++) {
      var sp = CLAUDE_TREE_SP[si];
      var lTex = OUTSIDE_LEAVES[sp.leafKey];
      var bSet = (typeof OUTSIDE_BARKS !== 'undefined' && OUTSIDE_BARKS) ? OUTSIDE_BARKS[sp.barkKey || 'hardwood'] : null;
      sp.woodMat = trackMat(new THREE.MeshStandardMaterial({
        color: bSet ? (sp.barkTint || 0xffffff) : sp.bark,
        map: bSet ? bSet.map : null,
        normalMap: bSet ? bSet.normalMap : null,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.96,
        envMapIntensity: 0.32
      }));
      sp.woodMat.userData.fallbackCol = sp.bark;
      sp.leafMat = trackMat(new THREE.MeshStandardMaterial({
        color: sp.leafTint, map: lTex, roughness: 0.96, envMapIntensity: 0.28, vertexColors: true,
        alphaTest: 0.42, side: THREE.DoubleSide
      }));
      sp.leafMat.onBeforeCompile = function (sh) {
        sh.uniforms.uTime = U.uTime;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uTime;')
          .replace('#include <begin_vertex>', [
            '#include <begin_vertex>',
            '{ vec3 wp0 = (modelMatrix * vec4(transformed, 1.0)).xyz;',
            '#ifdef USE_INSTANCING',
            '  wp0 = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;',
            '#endif',
            '  float hm = smoothstep(0.6, 8.0, transformed.y);',
            '  float ph = uTime * 1.6 + wp0.x * 0.45 + wp0.z * 0.37;',
            '  transformed.x += sin(ph) * 0.09 * hm;',
            '  transformed.z += cos(ph * 1.17 + 0.8) * 0.06 * hm; }'
          ].join('\n'));
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin + '\nnormal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.45));');
      };
      sp.leafMat.customProgramCacheKey = function () { return 'nearLeafWind'; };
      sp.leafMat.userData.fallbackCol = sp.leaf;
      sp.depthMat = trackMat(new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking, map: lTex, alphaTest: 0.42, side: THREE.DoubleSide
      }));
      // 코앞(0~20m)은 2개 변주로 충분(회전·크기·색조 변주 병행 -> 드로우콜 33% 절감)
      sp.v = [
        buildClaudeTree(sp, 1000 + si * 97),
        buildClaudeTree(sp, 1000 + si * 97 + 13)
      ];
      var b0 = sp.v[0].box;
      var sy = sp.H / Math.max(0.1, b0.max.y);
      var sx = sy * clamp(sp.W / (Math.max(b0.max.x - b0.min.x, b0.max.z - b0.min.z) * sy), 0.8, 1.2);
      for (var vi2 = 0; vi2 < sp.v.length; vi2++) {
        var tv = sp.v[vi2];
        tv.wood.scale(sx, sy, sx); tv.leaf.scale(sx, sy, sx);
        tv.wood.computeBoundingBox(); tv.leaf.computeBoundingBox();
        tv.box = tv.wood.boundingBox.clone().union(tv.leaf.boundingBox);
        tv.cy *= sy;
      }
      createImpostorMaterial(sp);
      SPEC[sp.id] = { sp: sp, isNear: true, r: sp.rad };
      T[sp.id] = [];
      if (sp.mid) {
        SPEC[sp.mid] = { sp: sp, isNear: false, r: sp.rad };
        T[sp.mid] = [];
      }
    }
    // 꽃관목 F는 기존 꽃 텍스처 + 관목 뼈대 재사용
    SPEC.F = { sp: CLAUDE_TREE_SP[7], isNear: true, r: 0.9, overrideLeaf: leafF };
    T.F = [];

    // 근경 잎 · 껍질 로딩 완료 시 그림자만 갱신 (임포스터는 미리 구운 8x8 아틀라스를 직접 로드)
    OUTSIDE_ON_LEAF_LOADED = function (leafKey) {
      for (var j = 0; j < CLAUDE_TREE_SP.length; j++) {
        var s = CLAUDE_TREE_SP[j];
        if (s.leafKey === leafKey) {
          s.leafMat.needsUpdate = true;
          s.depthMat.needsUpdate = true;
          shadowDirty = true;
        }
      }
    };
    OUTSIDE_ON_BARK_LOADED = function (barkKey) {
      for (var j = 0; j < CLAUDE_TREE_SP.length; j++) {
        var s = CLAUDE_TREE_SP[j];
        if ((s.barkKey || 'hardwood') === barkKey) {
          s.woodMat.needsUpdate = true;
          shadowDirty = true;
        }
      }
    };


    // [클로드 2·4단계 건물 뼈대 모듈: claude_buildings/stage2_buildings_patch.js (문서 #1034)]
/* ════════════════════════════════════════════════════════════════════════
   ▼▼▼ 합칠 부분 (여기부터 ▲까지 통째로 옮기면 됨 — THREE 하나만 받음) ▼▼▼
   리담 · 창밖 건물 뼈대 (12-09, 클로드) — 문서 #1032 2·4단계 클로드 몫

   ■ 부르는 법
     const RB = RedamBuildings;                                 // (THREE)를 받아 만든 묶음
     const v = RB.buildNearVilla({ type, W, D, floors, seed, detail, ...옵션 });   // 코앞 0~55m
     const m = RB.buildMidBuilding(kind, { W, D, floors, seed, far });             // 중·원경 55~200m+
   ■ 돌려주는 것 (둘 다 같은 꼴)
     { geos: { 부위: [BufferGeometry, …] }, skin: { 부위: 그림 열쇠 }, W, D, H, foot:{x0,x1,z0,z1},
       tris, name, floorsText, deckTop, pitched }
     · 집 좌표: 바닥 가운데 (0,0,0), 앞(길 쪽) +z, 위 +y, 단위 m. 모든 도형은 index 없는 꼴(그대로 merge 가능).
     · 유리(glass) 말고는 uv가 m 단위 상자 투영 — 그림 repeat = (1/mx, 1/my). 집마다 시작점은 이미 밀어 둠(징크만 고정).
     · 유리는 창마다 aWin(창 번호) · aHome(세대) · aSeed(집) · aLiving(1 거실 / 0 방 / -1 문·가게) + 0~1 uv
       → pro_outside3d.js 의 litVillaGlass 를 그대로 붙이면 밤 불빛 · 커튼 · 반사가 창별로 나옴.
   ■ 그림 갈아 끼울 자리 = SKINS 열쇠 (부위 → 열쇠는 결과의 skin). 재질은 '부위|열쇠' 하나씩 만들어 묶어 그리면 됨.
     wall / facade / base / zinc / roof / shop / sign / deck 이 그림 자리, 나머지(frame·glass·metal·ac·tank·dark·paint)는 단색.
     assets/outside 9종과 이름이 같음: red_brick · ocher_brick · dark_brick · stone · zinc · stucco · vert_tile · concrete · shopfront (+ _n).
     그 밖의 열쇠(granite · gray_brick · roof_tile · apt_paint …)는 use + tint 로 9종 중 하나를 빌려 쓰게 해 둠.
   ■ 창 그림 벽(facade): 중·원경 아파트·도시 6종의 몸통과 200m 밖 판 전부. 한 면 = 삼각형 2개, 창은 litCellFacade 셰이더가
     칸마다 그림(aCell · aRect · aInfo). 밤 불빛·커튼은 litVillaGlass와 같은 공식, 같은 U(night, lit)를 씀.
   ■ 삼각형(한 채): 코앞 3,900~9,600 · 55~200m 주택가 56~110 · 아파트·도시 30~70 · 200m 밖 10~22
   ■ 그림자: 코앞(buildNearVilla)만 castShadow. 중·원경은 끄고 'contact'(바닥 접촉 그늘 판, uv 0~1)만 — 앱의 contactMat 을 씀.
   ■ detail: 2 = 철물 다 (15m 안) · 1 = 난간 살·방범창 살·실외기 받침 생략 (15~40m) · 0 = 창틀·창살 없이 유리와 덩어리만 (40~55m)
   ■ far: true = 200m 밖 판 — 몸통 상자 + 지붕만, 창은 창 그림 벽, 1층 가게는 shopfront 그림(1층 높이에 맞춰 uv를 늘림)
   ════════════════════════════════════════════════════════════════════════ */
const RedamBuildings = (function (THREE) {
  'use strict';
  const V3 = THREE.Vector3, PI = Math.PI;
  const FH = 2.9;      // 한 층 높이
  const T = 0.30;      // 벽 두께
  const REC = 0.12;    // 창이 벽면보다 들어간 깊이
  const FW = 0.06;     // 창틀 보이는 폭
  const FD = 0.07;     // 창틀 깊이
  const SHOP_H = 3.4;  // 1층 상가 층고

  // 부위 — tag는 '부위' 보기 색
  const PARTS = {
    wall:      { ko: '주 외벽',     tag: '#e6c48c' },
    facade:    { ko: '창 그림 벽',   tag: '#f3dca6' },
    base:      { ko: '1층·기단 석재', tag: '#c8643a' },
    zinc:      { ko: '징크',         tag: '#3f6fc0' },
    roof:      { ko: '경사 지붕',    tag: '#a8442e' },
    shop:      { ko: '상가 외장',    tag: '#e0912a' },
    sign:      { ko: '간판',         tag: '#f2d64b' },
    deck:      { ko: '옥상 바닥',    tag: '#3daa5c' },
    frame:     { ko: '창틀',         tag: '#8c58c8' },
    glass:     { ko: '유리',         tag: '#5fd6ec' },
    railglass: { ko: '유리 난간',    tag: '#c6eef6' },
    metal:     { ko: '난간·철물',    tag: '#2a2a2a' },
    ac:        { ko: '실외기',       tag: '#f4f1e8' },
    tank:      { ko: '물탱크',       tag: '#e39ac4' },
    dark:      { ko: '안쪽 그늘',    tag: '#202226' },
    paint:     { ko: '주차 줄',      tag: '#ffffff' },
    contact:   { ko: '접촉 그늘',    tag: '#000000' },
  };
  // 그림 자리가 없는 부위의 단색
  const DEF = {
    wall: '#cfc9bf', facade: '#cfc9bf', base: '#8f8b84', zinc: '#55595e', roof: '#4b4f55', shop: '#c9ccd0', sign: '#2f5d8a', deck: '#5c9a6b',
    frame: '#3d4044', glass: '#56616c', railglass: '#a8bcc6', metal: '#2e3134', ac: '#e9e7e1', tank: '#c9cdd1',
    dark: '#1c1e21', paint: '#efefe9', contact: '#000000',
  };
  /* 그림 열쇠 — color: 그림 오기 전 단색 · mx,my: 그림 한 장이 덮는 m (나노바나나3 파일을 이 크기로 뽑으면 바로 맞음)
     fixed: 시작점을 밀지 않음(징크 이음 자리 맞춤)
     use + tint: 제 그림이 아직 없으면 이 그림을 빌려 쓰고 색을 곱함 (지금 assets/outside에 있는 9종으로 다 채워짐) */
  const SKINS = {
    red_brick:    { ko: '붉은 벽돌',         color: '#8c4434', mx: 2.6,  my: 1.34 },
    ocher_brick:  { ko: '황토 벽돌',         color: '#b98b5f', mx: 2.6,  my: 1.34 },
    dark_brick:   { ko: '짙은 벽돌 타일',    color: '#5b3f34', mx: 2.6,  my: 1.34 },
    gray_brick:   { ko: '회색 벽돌',         color: '#8f8c86', mx: 2.6,  my: 1.34, use: 'ocher_brick', tint: '#b9b9bd' },
    stone:        { ko: '회색 석재',         color: '#b9b6af', mx: 3.6,  my: 3.6 },
    white_stone:  { ko: '흰 석재',           color: '#d6d2c9', mx: 4.8,  my: 3.6, use: 'stone', tint: '#fffdf6' },
    granite:      { ko: '화강석(1층 띠)',    color: '#8e8a83', mx: 2.4,  my: 2.4, use: 'stone', tint: '#ffffff' },
    dark_granite: { ko: '짙은 화강석',       color: '#5e5b57', mx: 2.4,  my: 2.4, use: 'stone', tint: '#8c8984' },
    concrete:     { ko: '노출 콘크리트',     color: '#a9a7a2', mx: 3.6,  my: 3.0 },
    stucco:       { ko: '스타코·드라이비트', color: '#e2dacb', mx: 2.8,  my: 2.8 },
    vert_tile:    { ko: '모던 세로 타일',    color: '#8d8a86', mx: 2.0,  my: 2.0 },
    shopfront:    { ko: '1층 상가 전면',     color: '#4d5257', mx: 4.8,  my: 3.2 },
    zinc:         { ko: '징크',              color: '#55595e', mx: 3.44, my: 3.44, fixed: true },
    roof_tile:    { ko: '기와',              color: '#4a4e54', mx: 2,    my: 2,   use: 'zinc', tint: '#cfd3d8' },
    shingle:      { ko: '아스팔트 슁글',     color: '#6b4a3c', mx: 2,    my: 2,   use: 'zinc', tint: '#e0b49c' },
    alu_panel:    { ko: '알루미늄 복합패널', color: '#c6c9cd', mx: 4,    my: 4,   use: 'concrete', tint: '#f2f4f6' },
    sign_band:    { ko: '간판',              color: '#2f5d8a', mx: 4,    my: 1 },
    apt_paint:    { ko: '아파트 도장',       color: '#e8e5de', mx: 6,    my: 6,   use: 'stucco', tint: '#ffffff' },
    apt_paint2:   { ko: '구축 아파트 도장',  color: '#d9d0bd', mx: 6,    my: 6,   use: 'stucco', tint: '#f1e7d2' },
    school_paint: { ko: '학교 도장',         color: '#e3d4b8', mx: 6,    my: 6,   use: 'stucco', tint: '#f6e6c8' },
    deck_green:   { ko: '옥상 우레탄',       color: '#5c9a6b', mx: 3,    my: 3 },
  };

  // ── 작은 도구 ──
  function rng(a) { a = a >>> 0; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(str) { let h = 2166136261; str = String(str); for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rr = (R, a, b) => a + (b - a) * R();
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  const pick = (R, arr) => arr[Math.floor(R() * arr.length)];
  const r1 = v => Math.round(v * 10) / 10;

  /* 한 면(길이 L)에 창 기둥들을 고르게 벌려 놓음. fix: 폭 고정(문·루버). 돌려주는 u = 왼쪽 끝, gap = 옆 간격 */
  function spread(L, items, edge) {
    if (edge == null) edge = 0.7;
    const n = items.length, minGap = 0.45;
    let flex = 0, fixed = 0;
    items.forEach(o => { if (o.fix) fixed += o.w; else flex += o.w; });
    const room = L - 2 * edge - minGap * Math.max(0, n - 1) - fixed;
    const k = flex > room && flex > 0 ? Math.max(0.45, room / flex) : 1;
    const ws = items.map(o => o.fix ? o.w : o.w * k);
    const sum = ws.reduce((a, b) => a + b, 0);
    const gap = n > 1 ? (L - 2 * edge - sum) / (n - 1) : 0;
    let u = n > 1 ? edge : (L - ws[0]) / 2;
    return items.map((o, i) => { const r = Object.assign({}, o, { u: u, w: ws[i], gap: gap }); u += ws[i] + gap; return r; });
  }

  // m 단위 상자 투영 uv (+ 시작점 이동)
  function boxUV(g, ox, oy) {
    const p = g.attributes.position, n = g.attributes.normal;
    let uv = g.attributes.uv;
    if (!uv) { uv = new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2); g.setAttribute('uv', uv); }
    ox = ox || 0; oy = oy || 0;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) + ox, p.getZ(i) + oy);
      else if (ax >= az)        uv.setXY(i, p.getZ(i) + ox, p.getY(i) + oy);
      else                      uv.setXY(i, p.getX(i) + ox, p.getY(i) + oy);
    }
    uv.needsUpdate = true;
  }
  function countTris(geos) { let t = 0; for (const p in geos) for (const g of geos[p]) t += g.attributes.position.count / 3; return t; }
  function skinOffset(skin, key) {
    const sk = SKINS[skin];
    if (!sk || sk.fixed) return [0, 0];
    return [(hash(key + 'x') % 97) / 97 * sk.mx, (hash(key + 'y') % 89) / 89 * sk.my];
  }
  function footOf(geos) {
    const bb = new THREE.Box3(), tmp = new THREE.Box3();
    for (const p in geos) { if (p === 'contact') continue; for (const g of geos[p]) { g.computeBoundingBox(); tmp.copy(g.boundingBox); bb.union(tmp); } }
    return bb;
  }

  /* ══════════ 코앞 빌라 짓는 틀 (시험판 2차 Villa 틀을 넓힘) ══════════
     벽 면(F)마다 자기 좌표: u = 면을 바라볼 때 왼→오른, v = 높이, z = 0이 바깥 벽면(+ 밖).
     앞·뒤 벽은 가로 전체, 옆 벽은 앞뒤 벽 두께만큼 안으로 들어와 모서리가 겹치지 않는다. */
  class NearB {
    constructor(type, name, W, D, seed, detail) {
      this.type = type; this.name = name; this.W = W; this.D = D; this.seed = seed;
      this.detail = detail == null ? 2 : detail;
      this.geos = {}; this.win = 0; this.skin = {}; this.R = rng(seed * 9973 + 17);
      this.sillPart = 'base'; this.copPart = 'base';
      this.deckTop = 0; this.pitched = false; this.floorsText = '';
      const w = W / 2, d = D / 2;
      this.F = {
        front: this.frame(-w, d, 0, W),
        right: this.frame(w, d - T, PI / 2, D - 2 * T),
        back:  this.frame(w, -d, PI, W),
        left:  this.frame(-w, -d + T, -PI / 2, D - 2 * T),
      };
    }
    frame(ox, oz, rot, len) { const m = new THREE.Matrix4().makeRotationY(rot); m.setPosition(ox, 0, oz); return { m: m, len: len }; }
    put(part, geo, m) {
      if (geo.index) { const ni = geo.toNonIndexed(); geo.dispose(); geo = ni; }
      geo.clearGroups();
      if (m) geo.applyMatrix4(m);
      (this.geos[part] || (this.geos[part] = [])).push(geo);
      return geo;
    }
    box(F, part, sx, sy, sz, cx, cy, cz, rx) {
      const g = new THREE.BoxGeometry(sx, sy, sz);
      if (rx) g.rotateX(rx);
      g.translate(cx, cy, cz);
      return this.put(part, g, F ? F.m : null);
    }
    // 세대 번호: 층 × 좌우 반쪽 (어느 면의 창이든 같은 집이면 같은 번호)
    homeOf(F, cx, cy) {
      const p = new V3(cx, cy, 0);
      if (F) p.applyMatrix4(F.m);
      return Math.floor((p.y + 1.5) / FH) * 2 + (p.x >= 0 ? 1 : 0);
    }
    // 유리 판 — 창마다 번호와 0~1 uv
    glass(F, w, h, cx, cy, z, home, living) {
      let g = new THREE.PlaneGeometry(w, h);
      g.translate(cx, cy, z);
      const ni = g.toNonIndexed(); g.dispose(); g = ni;
      const n = g.attributes.position.count, id = this.win++;
      const fill = v => new THREE.Float32BufferAttribute(new Float32Array(n).fill(v), 1);
      g.setAttribute('aWin', fill(id)); g.setAttribute('aHome', fill(home)); g.setAttribute('aSeed', fill(this.seed)); g.setAttribute('aLiving', fill(living));
      this.put('glass', g, F ? F.m : null);
    }
    /* 벽 띠: y0~y1 높이의 벽 한 장을 창 구멍째 두께 T로 뽑음. 바닥에 닿는 구멍(문)은 홈으로. */
    band(F, part, y0, y1, ops, u0, u1) {
      if (u0 == null) u0 = 0; if (u1 == null) u1 = F.len;
      const thru = ops.filter(o => o.v <= y0 + 1e-4 && o.v + o.h >= y1 - 1e-4 && o.u < u1 && o.u + o.w > u0).sort((a, b) => a.u - b.u);
      if (thru.length) {
        let a = u0;
        for (const o of thru) { if (o.u > a + 1e-3) this.band(F, part, y0, y1, ops, a, o.u); a = Math.max(a, o.u + o.w); }
        if (a < u1 - 1e-3) this.band(F, part, y0, y1, ops, a, u1);
        return;
      }
      const s = new THREE.Shape(), notch = [], holes = [];
      for (const o of ops) {
        if (o.u + o.w <= u0 || o.u >= u1) continue;
        const top = o.v + o.h;
        if (o.v <= y0 + 1e-4 && top > y0) notch.push(o);
        else if (o.v >= y0 && top <= y1) holes.push(o);
      }
      notch.sort((a, b) => a.u - b.u);
      s.moveTo(u0, y0);
      for (const n of notch) {
        const top = Math.min(n.v + n.h, y1 - 0.05);
        s.lineTo(n.u, y0); s.lineTo(n.u, top); s.lineTo(n.u + n.w, top); s.lineTo(n.u + n.w, y0);
      }
      s.lineTo(u1, y0); s.lineTo(u1, y1); s.lineTo(u0, y1);
      for (const h of holes) {
        const p = new THREE.Path();
        p.moveTo(h.u, h.v); p.lineTo(h.u, h.v + h.h); p.lineTo(h.u + h.w, h.v + h.h); p.lineTo(h.u + h.w, h.v);
        s.holes.push(p);
      }
      const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 1 });
      g.translate(0, 0, -T);
      this.put(part, g, F.m);
    }
    // 삼각 벽 (박공 끝)
    tri(F, part, ua, ub, y0, rise) {
      const s = new THREE.Shape();
      s.moveTo(ua, y0); s.lineTo(ub, y0); s.lineTo((ua + ub) / 2, y0 + rise);
      const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 1 });
      g.translate(0, 0, -T);
      this.put(part, g, F.m);
    }
    // 비스듬한 벽 윗단 (외쪽지붕 옆면): ua에서 ra, ub에서 rb 만큼 솟음
    wedge(F, part, ua, ub, y0, ra, rb) {
      if (ra < 1e-3 && rb < 1e-3) return;
      const s = new THREE.Shape();
      s.moveTo(ua, y0); s.lineTo(ub, y0);
      if (rb > 1e-3) s.lineTo(ub, y0 + rb);
      if (ra > 1e-3) s.lineTo(ua, y0 + ra);
      const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 1 });
      g.translate(0, 0, -T);
      this.put(part, g, F.m);
    }
    // 창틀 네 변
    ring(F, o) {
      const zc = -REC - FD / 2;
      this.box(F, 'frame', o.w, FW, FD, o.u + o.w / 2, o.v + o.h - FW / 2, zc);
      this.box(F, 'frame', o.w, FW, FD, o.u + o.w / 2, o.v + FW / 2, zc);
      this.box(F, 'frame', FW, o.h - 2 * FW, FD, o.u + FW / 2, o.v + o.h / 2, zc);
      this.box(F, 'frame', FW, o.h - 2 * FW, FD, o.u + o.w - FW / 2, o.v + o.h / 2, zc);
    }
    /* 구멍 하나 채우기
       kind: win 창 · french 바닥까지 창 · door 유리문 · mdoor 철문 · louver 실외기실 루버 · shop 가게 유리
       rail 작은 난간 · grill 방범창 · grail 유리 난간 · ac 실외기('left'|'right') · pframe 튀어나온 징크 액자
       living: 0 방 / 1 거실 / -1 문·가게 (안 주면 종류·폭으로 정함) */
    open(F, o) {
      const u = o.u, v = o.v, w = o.w, h = o.h, k = o.kind || 'win', full = this.detail >= 2, lite = this.detail <= 0;
      const zc = -REC - FD / 2, cx = u + w / 2, cy = v + h / 2;
      if (lite) {   // 40~55m: 창틀·창살·난간·실외기 받침 없이 유리와 큰 덩어리만
        if (k === 'louver') this.box(F, 'dark', w, h, 0.02, cx, cy, -T + 0.03);
        else if (k === 'mdoor') this.box(F, 'metal', w, h, 0.04, cx, cy, -REC);
        else this.glass(F, w, h, cx, cy, -REC, o.home != null ? o.home : this.homeOf(F, cx, cy), o.living != null ? o.living : (k === 'shop' ? -1 : (k === 'french' || k === 'door' || w >= 2.2) ? 1 : 0));
        if (o.grail) this.box(F, 'railglass', w - 0.02, 0.95, 0.012, cx, v + 0.475, -0.035);
        if (o.rail) this.box(F, 'metal', w + 0.1, 0.035, 0.035, cx, v + 0.48, 0.24);
        if (o.ac) this.box(F, 'ac', 0.8, 0.58, 0.28, o.ac === 'right' ? u + w + 0.6 : u - 0.6, v + 0.39, 0.21);
        if (o.pframe) {
          this.box(F, 'zinc', w + 0.3, 0.15, 0.4, cx, v + h + 0.075, 0.2); this.box(F, 'zinc', w + 0.3, 0.15, 0.4, cx, v - 0.075, 0.2);
          this.box(F, 'zinc', 0.15, h, 0.4, u - 0.075, cy, 0.2); this.box(F, 'zinc', 0.15, h, 0.4, u + w + 0.075, cy, 0.2);
        }
        return;
      }
      this.ring(F, o);
      if (k === 'louver') {
        this.box(F, 'dark', w, h, 0.02, cx, cy, -T + 0.03);
        const n = Math.round((h - 0.16) / (full ? 0.1 : 0.2));
        for (let i = 0; i <= n; i++) this.box(F, 'frame', w - 2 * FW, 0.012, 0.11, cx, v + 0.08 + i * (h - 0.16) / n, zc, -0.6);
      } else {
        const panes = o.panes != null ? o.panes : (w >= 2.6 ? 3 : (w >= 0.95 ? 2 : 1));
        for (let i = 1; i < panes; i++) this.box(F, 'frame', k === 'shop' ? 0.07 : 0.045, h - 2 * FW, FD, u + w * i / panes, cy, zc);
        if (o.transom) this.box(F, 'frame', w - 2 * FW, 0.05, FD, cx, v + h - o.transom, zc);
        if (k === 'shop') this.box(F, 'frame', w - 2 * FW, 0.28, FD, cx, v + FW + 0.14, zc);   // 아래 걸레받이
        if (k === 'mdoor') this.box(F, 'metal', w - 2 * FW, h - 2 * FW, 0.04, cx, cy, zc - 0.01);
        else {
          const living = o.living != null ? o.living : (k === 'shop' ? -1 : (k === 'french' || k === 'door' || w >= 2.2) ? 1 : 0);
          this.glass(F, w - FW, h - FW, cx, cy, -REC - FD * 0.65, o.home != null ? o.home : this.homeOf(F, cx, cy), living);
        }
      }
      // 창턱
      if (o.sill != null ? o.sill : k === 'win') this.box(F, this.sillPart, w + 0.14, 0.06, REC + 0.07, cx, v - 0.02, (0.07 - REC) / 2);
      // 작은 난간 (화분대 겸)
      if (o.rail) {
        const z = 0.24, ht = 0.45, y0 = v + 0.03, L = w + 0.1;
        this.box(F, 'metal', L, 0.035, 0.035, cx, y0 + ht, z);
        this.box(F, 'metal', L, 0.03, 0.03, cx, y0, z);
        for (const x of [u - 0.05 + 0.017, u + w + 0.05 - 0.017]) {
          this.box(F, 'metal', 0.03, ht, 0.03, x, y0 + ht / 2, z);
          if (full) for (const yy of [y0, y0 + ht]) this.box(F, 'metal', 0.03, 0.03, z, x, yy, z / 2);
        }
        if (full) { const n = Math.max(2, Math.round(L / 0.12)); for (let i = 1; i < n; i++) this.box(F, 'metal', 0.018, ht, 0.018, u - 0.05 + L * i / n, y0 + ht / 2, z); }
      }
      // 방범창
      if (o.grill) {
        const z = 0.05;
        for (const yy of [v - 0.03, cy, v + h + 0.03]) this.box(F, 'metal', w + 0.1, 0.025, 0.025, cx, yy, z);
        const n = full ? Math.max(3, Math.round(w / 0.13)) : 2;
        for (let i = 0; i <= n; i++) this.box(F, 'metal', 0.02, h + 0.1, 0.02, u - 0.03 + (w + 0.06) * i / n, cy, z);
        if (full) for (const x of [u - 0.03, u + w + 0.03]) for (const yy of [v - 0.03, v + h + 0.03]) this.box(F, 'metal', 0.03, 0.03, z, x, yy, z / 2);
      }
      // 유리 난간 (바닥까지 창 앞)
      if (o.grail) {
        this.box(F, 'railglass', w - 0.02, 0.95, 0.012, cx, v + 0.475, -0.035);
        this.box(F, 'metal', w, 0.04, 0.05, cx, v + 0.97, -0.035);
      }
      // 실외기 (벽에 건 받침 위)
      if (o.ac) {
        const aw = 0.8, ah = 0.58, ad = 0.28;
        const ax = o.ac === 'right' ? u + w + 0.2 + aw / 2 : u - 0.2 - aw / 2;
        const ay = v + 0.1 + ah / 2, az = 0.07 + ad / 2;
        this.box(F, 'ac', aw, ah, ad, ax, ay, az);
        const c = new THREE.CircleGeometry(0.2, full ? 20 : 10);
        c.translate(ax - 0.1, ay, az + ad / 2 + 0.003);
        this.put('dark', c, F.m);
        if (full) for (const dx of [-0.28, 0.28]) {
          this.box(F, 'metal', 0.035, 0.035, 0.42, ax + dx, ay - ah / 2 - 0.018, 0.21);
          this.box(F, 'metal', 0.035, 0.45, 0.03, ax + dx, ay - ah / 2 - 0.2, 0.015);
        }
      }
      // 튀어나온 징크 액자
      if (o.pframe) {
        const p = 0.4, th = 0.15;
        this.box(F, 'zinc', w + 2 * th, th, p, cx, v + h + th / 2, p / 2);
        this.box(F, 'zinc', w + 2 * th, th, p, cx, v - th / 2, p / 2);
        this.box(F, 'zinc', th, h, p, u - th / 2, cy, p / 2);
        this.box(F, 'zinc', th, h, p, u + w + th / 2, cy, p / 2);
      }
    }
    // 벽 한 면: 띠(들)를 뽑고 구멍을 채운다
    side(F, bands, ops) {
      for (const b of bands) this.band(F, b.part, b.y0, b.y1, ops, b.u0, b.u1);
      for (const o of ops) this.open(F, o);
    }
    deck(yR, area) {
      const a = area || [-this.W / 2 + T, this.W / 2 - T, -this.D / 2 + T, this.D / 2 - T];
      this.box(null, 'deck', a[1] - a[0], 0.22, a[3] - a[2], (a[0] + a[1]) / 2, yR - 0.08, (a[2] + a[3]) / 2);
    }
    coping(y, part) {
      part = part || this.copPart;
      const W = this.W, D = this.D, c = 0.035, h = 0.07, wd = T + 2 * c;
      this.box(null, part, W + 2 * c, h, wd, 0, y + h / 2, D / 2 - T / 2);
      this.box(null, part, W + 2 * c, h, wd, 0, y + h / 2, -D / 2 + T / 2);
      this.box(null, part, wd, h, D - 2 * T - 2 * c, W / 2 - T / 2, y + h / 2, 0);
      this.box(null, part, wd, h, D - 2 * T - 2 * c, -W / 2 + T / 2, y + h / 2, 0);
    }
    // 옥탑 (계단실)
    penthouse(x0, x1, z0, z1, y0, h, part, face) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dw = 0.9, dh = 2.0;
      this.box(null, part, x1 - x0, h, z1 - z0, cx, y0 + h / 2, cz);
      this.box(null, this.copPart, x1 - x0 + 0.24, 0.12, z1 - z0 + 0.24, cx, y0 + h + 0.06, cz);
      if (face === 'front') {
        this.box(null, 'metal', dw, dh, 0.05, cx, y0 + dh / 2, z1 + 0.025);
        this.box(null, 'frame', dw + 0.14, 0.07, 0.08, cx, y0 + dh + 0.035, z1 + 0.04);
      } else {
        const x = face === 'right' ? x1 : x0, s = face === 'right' ? 1 : -1;
        this.box(null, 'metal', 0.05, dh, dw, x + s * 0.025, y0 + dh / 2, cz);
        this.box(null, 'frame', 0.08, 0.07, dw + 0.14, x + s * 0.04, y0 + dh + 0.035, cz);
      }
    }
    pipe(x, z, y1) {
      const g = new THREE.CylinderGeometry(0.045, 0.045, y1 - 0.1, this.detail >= 2 ? 10 : 6);
      g.translate(x, (y1 + 0.1) / 2, z);
      this.put('metal', g);
    }
    // 필로티: 2층 바닥판 · 기둥 · 계단 코어 · 유리 현관 · 주차 줄
    pilotis(core, doorX) {
      const W = this.W, D = this.D, ch = FH - 0.35, cs = 0.45;
      this.box(null, 'base', W + 0.1, 0.35, D + 0.1, 0, FH - 0.175, 0);
      const cx0 = core[0], cx1 = core[1], cz0 = core[2], cz1 = core[3];
      const xs = [-W / 2 + cs / 2, -W / 6, W / 6, W / 2 - cs / 2], zs = [D / 2 - cs / 2, 0, -D / 2 + cs / 2];
      for (const x of xs) for (const z of zs) {
        if (!(x === xs[0] || x === xs[3] || z !== 0)) continue;
        if (x > cx0 - 0.2 && x < cx1 + 0.2 && z > cz0 - 0.2 && z < cz1 + 0.2) continue;
        this.box(null, 'base', cs, ch, cs, x, ch / 2, z);
      }
      this.box(null, 'base', cx1 - cx0, ch, cz1 - cz0, (cx0 + cx1) / 2, ch / 2, (cz0 + cz1) / 2);
      const w = 1.6, h = 2.2, c = 0.07, zf = cz1;
      this.box(null, 'frame', w + 2 * c, c, 0.08, doorX, h + c / 2, zf + 0.04);
      this.box(null, 'frame', c, h, 0.08, doorX - w / 2 - c / 2, h / 2, zf + 0.04);
      this.box(null, 'frame', c, h, 0.08, doorX + w / 2 + c / 2, h / 2, zf + 0.04);
      this.box(null, 'frame', 0.04, h, 0.06, doorX, h / 2, zf + 0.03);
      this.glass(null, w, h, doorX, h / 2, zf + 0.012, 0, -1);
      for (let x = -W / 2 + 0.6; x < W / 2 - 0.3; x += 2.5) {
        if (x > cx0 - 0.1 && x < cx1 + 0.1) continue;
        this.box(null, 'paint', 0.1, 0.01, 4.8, x, 0.014, D / 2 - 2.6);
      }
    }
    // 발코니 (바닥판 + 철 난간)
    balcony(F, u, w, y, dep) {
      this.box(F, 'base', w, 0.18, dep, u + w / 2, y - 0.09, dep / 2);
      const ht = 1.0, yt = y + ht;
      this.box(F, 'metal', w, 0.04, 0.05, u + w / 2, yt, dep - 0.03);
      this.box(F, 'metal', 0.05, 0.04, dep, u + 0.03, yt, dep / 2);
      this.box(F, 'metal', 0.05, 0.04, dep, u + w - 0.03, yt, dep / 2);
      if (this.detail <= 0) return;
      if (this.detail >= 2) {
        const n = Math.max(3, Math.round(w / 0.13));
        for (let i = 0; i <= n; i++) this.box(F, 'metal', 0.02, ht, 0.02, u + 0.03 + (w - 0.06) * i / n, y + ht / 2, dep - 0.03);
        const m = Math.max(2, Math.round(dep / 0.13));
        for (let i = 1; i < m; i++) for (const x of [u + 0.03, u + w - 0.03]) this.box(F, 'metal', 0.02, ht, 0.02, x, y + ht / 2, dep * i / m);
      } else {
        for (const x of [u + 0.03, u + w - 0.03]) this.box(F, 'metal', 0.04, ht, 0.04, x, y + ht / 2, dep - 0.03);
        this.box(F, 'metal', w, 0.03, 0.03, u + w / 2, y + 0.12, dep - 0.03);
      }
    }
    // 모임지붕(네 면 경사) — 처마 e, 물매 deg. 돌려주는 값 = 용마루 높이
    hipRoof(x0, x1, z0, z1, y, deg, e, part) {
      const t = Math.tan(deg * PI / 180), X0 = x0 - e, X1 = x1 + e, Z0 = z0 - e, Z1 = z1 + e;
      const yE = y - e * t, along = (X1 - X0) >= (Z1 - Z0);
      const hd = along ? (Z1 - Z0) / 2 : (X1 - X0) / 2, yR = yE + hd * t;
      const xm = (X0 + X1) / 2, zm = (Z0 + Z1) / 2, P = [];
      const tri = (a, b, c) => P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      const A = [X0, yE, Z1], B = [X1, yE, Z1], C = [X1, yE, Z0], Dd = [X0, yE, Z0];
      if (along) {
        const r0 = [Math.min(X0 + hd, xm), yR, zm], r1 = [Math.max(X1 - hd, xm), yR, zm];
        tri(A, B, r1); tri(A, r1, r0); tri(C, Dd, r0); tri(C, r0, r1); tri(B, C, r1); tri(Dd, A, r0);
      } else {
        const r0 = [xm, yR, Math.max(Z1 - hd, zm)], r1 = [xm, yR, Math.min(Z0 + hd, zm)];
        tri(A, B, r0); tri(B, C, r1); tri(B, r1, r0); tri(C, Dd, r1); tri(Dd, A, r0); tri(Dd, r0, r1);
      }
      tri(Dd, C, B); tri(Dd, B, A);   // 처마 밑면
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.computeVertexNormals();
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
      this.put(part, g);
      // 처마 끝 띠
      this.box(null, 'frame', X1 - X0, 0.2, 0.05, xm, yE - 0.06, Z1);
      this.box(null, 'frame', X1 - X0, 0.2, 0.05, xm, yE - 0.06, Z0);
      this.box(null, 'frame', 0.05, 0.2, Z1 - Z0, X1, yE - 0.06, zm);
      this.box(null, 'frame', 0.05, 0.2, Z1 - Z0, X0, yE - 0.06, zm);
      return yR;
    }
    // 박공지붕 판 두 장 (용마루는 가로) — 시험판 2차 ③ 지붕을 크기 자유로
    gableSlabs(W, zF, zB, yE, rise, part, overW, overL) {
      const zM = (zF + zB) / 2, hd = (zF - zB) / 2, yR = yE + rise;
      const a = Math.atan2(rise, hd), Lp = Math.hypot(rise, hd) + overL, th = 0.12, Wr = W + 2 * overW;
      for (const s of [1, -1]) {
        const phi = s === 1 ? a : PI - a;
        const d = new V3(0, -Math.sin(a), s * Math.cos(a)), n = new V3(0, Math.cos(a), s * Math.sin(a));
        const c0 = new V3(0, yR, zM).addScaledVector(d, Lp / 2), cP = c0.clone().addScaledVector(n, th / 2);
        this.box(null, part, Wr, th, Lp, 0, cP.y, cP.z, phi);
        if (part === 'zinc' && this.detail >= 2) {
          const cS = c0.clone().addScaledVector(n, th + 0.02);
          for (let x = Math.ceil((-Wr / 2 + 0.1) / 0.43) * 0.43; x <= Wr / 2 - 0.1; x += 0.43) this.box(null, 'zinc', 0.035, 0.04, Lp, x, cS.y, cS.z, phi);
        }
        const e = new V3(0, yR, zM).addScaledVector(d, Lp);
        this.box(null, part === 'zinc' ? 'zinc' : 'frame', Wr, 0.12, 0.14, 0, e.y - 0.02, e.z + s * 0.05);
      }
      this.box(null, part, Wr, 0.12, 0.34, 0, yR + th + 0.03, zM);
      return yR + th;
    }
    // 난간벽 위에 두른 기와 (구옥 빌라의 '기와 처마')
    tileSkirt(y, part) {
      const W = this.W, D = this.D, a = 0.5, L = 1.1, th = 0.1, out = 0.35;
      for (const s of [1, -1]) {
        const g = new THREE.BoxGeometry(W + 2 * out + 0.3, th, L);
        g.rotateX(s * a); g.translate(0, y + 0.25, s * (D / 2 + out - L / 2 + 0.15));
        this.put(part, g);
        const h = new THREE.BoxGeometry(L, th, D + 2 * out + 0.3);
        h.rotateZ(-s * a); h.translate(s * (W / 2 + out - L / 2 + 0.15), y + 0.25, 0);
        this.put(part, h);
      }
      this.box(null, part, W - 0.6, 0.16, 0.24, 0, y + 0.5, D / 2 - 0.1);
    }
    finish() {
      for (const p in this.geos) {
        if (p === 'glass' || p === 'dark') continue;
        const o = skinOffset(this.skin[p], this.type + this.seed + p);
        for (const g of this.geos[p]) boxUV(g, o[0], o[1]);
      }
      const bb = footOf(this.geos);
      this.H = bb.max.y;
      this.foot = { x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z };
      this.tris = countTris(this.geos);
      delete this.R; delete this.F;
      return this;
    }
  }

  /* ── 코앞 6가지 ─────────────────────────────────────────── */
  // ① ② 구옥 빌라 (적벽돌 / 황토 벽돌) — 반지하 · 기와 처마 선택
  function buildOld(b, o, ocher) {
    const W = b.W, D = b.D, F = b.F, R = b.R;
    const semi = !!o.semi, nf = o.floors;
    const b0 = semi ? -1.4 : 0, levels = nf + (semi ? 1 : 0), top = b0 + levels * FH;
    const par = ocher ? 0.7 : 0.9, st = semi ? 1.5 : 0.8, first = semi ? 1 : 0;
    const lv = i => b0 + i * FH;
    b.skin = { wall: ocher ? 'ocher_brick' : (o.gray ? 'gray_brick' : 'red_brick'), base: 'granite', deck: 'deck_green', roof: 'roof_tile' };
    if (o.gray) b.name = '구옥 · 회색 벽돌 빌라';
    const bands = [{ part: 'base', y0: 0, y1: st }, { part: 'wall', y0: st, y1: top + par }];
    // 앞: 창 · 계단(현관) · 창
    const half = W >= 13 ? 2 : 1, ww = half === 2 ? 1.8 : clamp(W * 0.21, 1.7, 2.5), cols = [];
    for (let k = 0; k < half; k++) cols.push({ w: ww, s: 'L' });
    cols.push({ w: 1.6, fix: true, stair: true });
    for (let k = 0; k < half; k++) cols.push({ w: ww, s: 'R' });
    const C = spread(W, cols, 0.8);
    let ops = [], door = null;
    C.forEach((c, ci) => {
      if (c.stair) {
        door = c;
        ops.push({ u: c.u, v: 0, w: c.w, h: 2.25, kind: 'mdoor' });
        for (let i = 1; i <= levels - 2; i++) ops.push({ u: c.u + 0.3, v: lv(i) + 2.35, w: 1.0, h: 0.9 });
        return;
      }
      const nearStair = (c.s === 'L' && C[ci + 1] && C[ci + 1].stair) || (c.s === 'R' && C[ci - 1] && C[ci - 1].stair);
      for (let i = 0; i < levels; i++) {
        if (semi && i === 0) { ops.push({ u: c.u + 0.1, v: 0.25, w: c.w - 0.2, h: 0.7, grill: true }); continue; }
        const g = i === first;
        const ac = nearStair && c.gap >= 1.15 && !g && (i + (c.s === 'L' ? 1 : 0)) % 2 === 0 ? (c.s === 'L' ? 'right' : 'left') : null;
        ops.push({ u: c.u, v: lv(i) + 0.95, w: c.w, h: 1.35, rail: !g && R() < 0.85, grill: g, ac: ac });
      }
    });
    b.side(F.front, bands, ops);
    b.box(F.front, 'base', 2.2, 0.12, 0.9, door.u + door.w / 2, 2.45, 0.45);   // 현관 차양
    // 옆 · 뒤
    for (const key of ['right', 'left', 'back']) {
      const len = F[key].len;
      let items = key === 'back'
        ? [{ w: 1.9, t: 'win' }, { w: 0.8, t: 'small' }, { w: 0.8, t: 'small' }, { w: 1.9, t: 'win' }]
        : [{ w: 1.7, t: 'win' }, { w: 0.9, t: 'small' }, { w: 1.4, t: 'win' }];
      if (key !== 'back' && len > 11.2) items.splice(2, 0, { w: 0.9, t: 'small' });
      if (key === 'left') items = items.reverse();
      ops = [];
      spread(len, items, 0.9).forEach(c => {
        for (let i = 0; i < levels; i++) {
          if (semi && i === 0) { if (c.t === 'win') ops.push({ u: c.u + 0.15, v: 0.35, w: c.w - 0.3, h: 0.6, grill: true }); continue; }
          const g = i === first;
          if (c.t === 'small') ops.push({ u: c.u, v: lv(i) + 1.5, w: c.w, h: 0.7 });
          else ops.push({ u: c.u, v: lv(i) + 0.95, w: c.w, h: 1.3, grill: g, rail: !g && key === 'right' && R() < 0.5 });
        }
      });
      b.side(F[key], bands, ops);
    }
    if (ocher) {   // 처마 띠
      const cy = top - 0.15, ch = 0.22, cp = 0.15;
      b.box(null, 'base', W + 2 * cp, ch, cp, 0, cy, D / 2 + cp / 2);
      b.box(null, 'base', W + 2 * cp, ch, cp, 0, cy, -D / 2 - cp / 2);
      b.box(null, 'base', cp, ch, D, W / 2 + cp / 2, cy, 0);
      b.box(null, 'base', cp, ch, D, -W / 2 - cp / 2, cy, 0);
    }
    b.deck(top);
    if (o.tileEave) b.tileSkirt(top + par, 'roof'); else b.coping(top + par);
    const ph = Math.min(1.6, W / 2 - 1.2);
    b.penthouse(-ph, ph, D / 2 - T - 3.8, D / 2 - T, top, 2.5, 'wall', R() < 0.5 ? 'right' : 'left');
    if (!ocher) {
      const tank = new THREE.CylinderGeometry(0.65, 0.65, 1.3, b.detail >= 2 ? 20 : 12);
      tank.translate(0, top + 2.5 + 0.12 + 0.65, D / 2 - T - 2.0);
      b.put('tank', tank);
    } else {
      b.box(null, 'base', 1.8, 0.2, 1.3, W / 2 - T - 1.1, top + 0.1, -D / 2 + T + 0.9);
      b.box(null, 'tank', 1.6, 1.1, 1.2, W / 2 - T - 1.1, top + 0.75, -D / 2 + T + 0.9);
    }
    b.pipe(-W / 2 + 0.25, D / 2 + 0.07, top + par);
    if (W > 11) b.pipe(W / 2 - 0.25, D / 2 + 0.07, top + par);
    b.deckTop = top;
    b.floorsText = (semi ? '반지하 + ' : '') + '지상 ' + nf + '층' + (o.tileEave ? ' · 기와 처마' : '');
  }

  // ③ 2층 단독주택 — 모임지붕/박공, 거실 큰 창, 2층 발코니, 앞마당 담장(선택)
  function buildHouse2(b, o) {
    const W = b.W, D = b.D, F = b.F, R = b.R;
    const top = 2 * FH + 0.3, st = 0.6;
    b.skin = { wall: o.wallSkin || pick(R, ['stucco', 'red_brick', 'stucco', 'ocher_brick']), base: 'granite', roof: o.roofSkin || pick(R, ['roof_tile', 'shingle']) };
    const bands = [{ part: 'base', y0: 0, y1: st }, { part: 'wall', y0: st, y1: top }];
    let items = [{ w: 3.0, t: 'living' }, { w: 1.0, fix: true, t: 'door' }, { w: 1.6, t: 'room' }];
    if (R() < 0.5) items = items.reverse();
    const C = spread(W, items, 0.9);
    let ops = [];
    C.forEach(c => {
      if (c.t === 'living') {
        ops.push({ u: c.u, v: st, w: c.w, h: 1.9, kind: 'french', panes: 3, sill: false });
        ops.push({ u: c.u + 0.3, v: FH + 0.15, w: c.w - 0.6, h: 2.1, kind: 'french', sill: false });
      } else if (c.t === 'door') {
        ops.push({ u: c.u, v: 0, w: c.w, h: 2.2, kind: 'mdoor' });
        ops.push({ u: c.u + 0.1, v: FH + 1.3, w: 0.8, h: 0.8 });
      } else {
        ops.push({ u: c.u, v: 0.95, w: c.w, h: 1.3, grill: true });
        ops.push({ u: c.u, v: FH + 0.95, w: c.w, h: 1.3, rail: R() < 0.5 });
      }
    });
    b.side(F.front, bands, ops);
    const lc = C.find(c => c.t === 'living'), dc = C.find(c => c.t === 'door');
    b.balcony(F.front, lc.u - 0.2, lc.w + 0.4, FH, 1.1);
    b.box(F.front, 'base', 1.6, 0.12, 0.9, dc.u + dc.w / 2, 2.4, 0.45);
    for (const key of ['right', 'left', 'back']) {
      let it = key === 'back' ? [{ w: 1.6, t: 'win' }, { w: 0.7, t: 'small' }, { w: 1.2, t: 'win' }] : [{ w: 1.4, t: 'win' }, { w: 0.7, t: 'small' }];
      if (key === 'left') it = it.reverse();
      ops = [];
      spread(F[key].len, it, 1.0).forEach(c => {
        for (let i = 0; i < 2; i++) {
          const y = i * FH;
          if (c.t === 'small') ops.push({ u: c.u, v: y + 1.45, w: c.w, h: 0.7 });
          else ops.push({ u: c.u, v: y + 0.95, w: c.w, h: 1.3, grill: i === 0 });
        }
      });
      b.side(F[key], bands, ops);
    }
    const gable = o.roof ? o.roof === 'gable' : R() < 0.4;
    if (gable) {
      const deg = 27, rise = (D / 2) * Math.tan(deg * PI / 180);
      b.tri(F.right, 'wall', -T, F.right.len + T, top, rise);
      b.tri(F.left, 'wall', -T, F.left.len + T, top, rise);
      b.gableSlabs(W, D / 2, -D / 2, top, rise, 'roof', 0.45, 0.6);
    } else b.hipRoof(-W / 2, W / 2, -D / 2, D / 2, top, 26, 0.6, 'roof');
    b.pitched = true; b.deckTop = top;
    if (o.yard > 0) {   // 앞마당 담장 + 대문
      const zf = D / 2 + o.yard, h = 1.4, t = 0.2, x0 = -W / 2 - 0.8, x1 = W / 2 + 0.8, gw = 1.2;
      const gx = -W / 2 + dc.u + dc.w / 2;
      const seg = (a, c) => { if (c - a > 0.05) b.box(null, 'base', c - a, h, t, (a + c) / 2, h / 2, zf - t / 2); };
      seg(x0, gx - gw / 2); seg(gx + gw / 2, x1);
      const zb = D / 2 - 1.0;
      for (const x of [x0 + t / 2, x1 - t / 2]) b.box(null, 'base', t, h, zf - zb, x, h / 2, (zf + zb) / 2);
      b.box(null, 'metal', gw, 1.3, 0.04, gx, 0.7, zf - t / 2);
    }
    b.floorsText = '지상 2층 · ' + (gable ? '박공' : '모임') + '지붕' + (o.yard > 0 ? ' · 앞마당 담장' : '');
  }

  // ④ 협소 신축 — 폭 7~8.6m, 필로티 + 3~4층, 외쪽 징크지붕 또는 평지붕
  function buildNarrow(b, o) {
    const W = b.W, D = b.D, F = b.F, R = b.R, n = o.floors;
    const fin = o.finish || pick(R, ['white_stone', 'concrete', 'dark_brick', 'stone', 'vert_tile', 'stucco']);
    const mono = o.roof ? o.roof === 'mono' : R() < 0.6;
    b.skin = { wall: fin, base: 'dark_granite', zinc: 'zinc', deck: 'deck_green' };
    b.sillPart = 'frame'; b.copPart = mono ? 'zinc' : 'base';
    const coreLeft = o.coreLeft != null ? o.coreLeft : R() < 0.5;
    const core = coreLeft ? [-W / 2, -W / 2 + 3.0, -D / 2, -D / 2 + 4.4] : [W / 2 - 3.0, W / 2, -D / 2, -D / 2 + 4.4];
    b.pilotis(core, (core[0] + core[1]) / 2);
    const yTop = FH * n, yZ = mono ? FH * (n - 1) : yTop, rise = 1.5, par = mono ? 0 : 0.9;
    let items = R() < 0.5 ? [{ w: 0.6, t: 'slot', fix: true }, { w: 2.4, t: 'french' }, { w: 1.2, t: 'win' }]
                          : [{ w: 3.0, t: 'pframe' }, { w: 0.9, t: 'louver', fix: true }, { w: 1.2, t: 'win' }];
    if (R() < 0.5) items = items.reverse();
    const C = spread(W, items, 0.6);
    let ops = [];
    for (let k = 1; k < n; k++) {
      const y = k * FH, zincLv = mono && k === n - 1;
      for (const c of C) {
        if (c.t === 'slot') ops.push({ u: c.u, v: y + 0.35, w: c.w, h: 2.2, panes: 1, sill: false });
        else if (c.t === 'french') ops.push({ u: c.u, v: y + 0.15, w: c.w, h: 2.1, kind: 'french', grail: true });
        else if (c.t === 'pframe') ops.push({ u: c.u, v: y + 0.7, w: c.w, h: 1.7, pframe: !zincLv, sill: false });
        else if (c.t === 'louver') ops.push({ u: c.u, v: y + 0.15, w: c.w, h: 2.2, kind: 'louver' });
        else ops.push({ u: c.u, v: y + 0.9, w: c.w, h: 1.4 });
      }
    }
    b.side(F.front, mono ? [{ part: 'wall', y0: FH, y1: yZ }, { part: 'zinc', y0: yZ, y1: yTop + rise }] : [{ part: 'wall', y0: FH, y1: yTop + par }], ops);
    const sideBands = mono ? [{ part: 'wall', y0: FH, y1: yZ }, { part: 'zinc', y0: yZ, y1: yTop }] : [{ part: 'wall', y0: FH, y1: yTop + par }];
    // 오른쪽 · 왼쪽(옆집이 붙은 쪽은 작은 창만)
    const lenS = F.right.len;
    const per = (cs, fn) => { const r = []; for (let k = 1; k < n; k++) for (const c of cs) r.push(fn(c, k * FH)); return r; };
    const winFn = (c, y) => c.t === 'small' ? { u: c.u, v: y + 1.5, w: c.w, h: 0.7 } : { u: c.u, v: y + 0.9, w: c.w, h: 1.4 };
    const open = coreLeft ? 'right' : 'left', shut = coreLeft ? 'left' : 'right';
    b.side(F[open], sideBands, per(spread(lenS, [{ w: 1.4, t: 'win' }, { w: 0.6, t: 'small' }, { w: 1.2, t: 'win' }], 0.9), winFn));
    b.side(F[shut], sideBands, per(spread(lenS, [{ w: 0.6, t: 'small' }, { w: 0.6, t: 'small' }], 1.6), winFn));
    // 뒤: 계단 창(코어 자리) + 창 하나
    const uS = W / 2 - (core[0] + core[1]) / 2;
    ops = [];
    for (let k = 1; k < n; k++) {
      ops.push({ u: uS - 0.5, v: k * FH + 1.6, w: 1.0, h: 0.8 });
      ops.push({ u: uS < W / 2 ? W - 2.4 : 1.0, v: k * FH + 0.9, w: 1.4, h: 1.3 });
    }
    b.side(F.back, sideBands, ops);
    if (mono) {   // 외쪽지붕: 앞이 높고 뒤로 내려감
      const kF = rise * (D - T) / D, kB = rise * T / D;
      b.wedge(F.right, 'zinc', 0, lenS, yTop, kF, kB);
      b.wedge(F.left, 'zinc', 0, lenS, yTop, kB, kF);
      const a = Math.atan2(rise, D), Lp = Math.hypot(D, rise) + 0.5;
      b.box(null, 'zinc', W + 0.3, 0.14, Lp, 0, yTop + rise / 2 + 0.07 / Math.cos(a), 0, -a);
      b.pitched = true;
    } else {
      b.deck(yTop);
      b.coping(yTop + par);
      b.penthouse(Math.max(core[0], -W / 2 + T + 0.1), Math.min(core[1], W / 2 - T - 0.1), -D / 2 + T + 0.1, -D / 2 + 4.2, yTop, 2.5, 'zinc', 'front');
    }
    b.deckTop = yTop;
    b.floorsText = '필로티 + ' + (n - 1) + '층 · ' + (mono ? '외쪽 징크지붕' : '평지붕');
  }

  // ⑤ 1층 상가주택 — 가게 유리 1~2칸 + 셔터 상자 + 간판 띠, 위층은 빌라
  function buildShop(b, o) {
    const W = b.W, D = b.D, F = b.F, R = b.R, n = o.floors;
    const top = SHOP_H + (n - 1) * FH, par = 0.9;
    b.skin = { wall: o.wallSkin || pick(R, ['red_brick', 'stone', 'ocher_brick', 'gray_brick']), base: 'granite', shop: o.shopSkin || pick(R, ['concrete', 'alu_panel', 'dark_granite']), sign: 'sign_band', deck: 'deck_green' };
    const shops = o.shops || (W >= 13 ? 2 : 1), dw = 1.2, doorLeft = R() < 0.5;
    const s0 = doorLeft ? 0.4 + dw + 0.5 : 0.4, s1 = doorLeft ? W - 0.4 : W - 0.4 - dw - 0.5;
    const sw = (s1 - s0 - 0.5 * (shops - 1)) / shops;
    let ops = [];
    const shopU = [];
    for (let k = 0; k < shops; k++) {
      const u = s0 + k * (sw + 0.5);
      shopU.push(u);
      ops.push({ u: u, v: 0.05, w: sw, h: 2.55, kind: 'shop', panes: Math.max(2, Math.round(sw / 1.5)), transom: 0.5, home: 90 + k });
    }
    ops.push({ u: doorLeft ? 0.4 : W - 0.4 - dw, v: 0, w: dw, h: 2.3, kind: 'mdoor' });
    const up = spread(W, Array.from({ length: W >= 14 ? 4 : 3 }, () => ({ w: 2.0 })), 0.9);
    for (let i = 1; i < n; i++) {
      const y = SHOP_H + (i - 1) * FH;
      up.forEach((c, ci) => ops.push({ u: c.u, v: y + 0.9, w: c.w, h: 1.35, rail: R() < 0.6, ac: ci === 0 && i % 2 && c.gap > 1.1 ? 'right' : null }));
    }
    const bands = [{ part: 'shop', y0: 0, y1: SHOP_H }, { part: 'wall', y0: SHOP_H, y1: top + par }];
    b.side(F.front, bands, ops);
    shopU.forEach(u => b.box(F.front, 'metal', sw + 0.1, 0.24, 0.22, u + sw / 2, 2.74, 0.11));   // 셔터 상자
    b.box(F.front, 'sign', W - 0.2, 0.42, 0.16, W / 2, 3.1, 0.08);                               // 간판 띠
    b.box(F.front, 'base', W + 0.06, 0.2, 0.08, W / 2, SHOP_H + 0.02, 0.04);                    // 층 띠
    const corner = o.corner != null ? o.corner : R() < 0.5;
    const lenS = F.right.len;
    const upper = (cs) => { const r = []; for (let i = 1; i < n; i++) { const y = SHOP_H + (i - 1) * FH; cs.forEach(c => r.push(c.t === 'small' ? { u: c.u, v: y + 1.5, w: c.w, h: 0.7 } : { u: c.u, v: y + 0.9, w: c.w, h: 1.3 })); } return r; };
    ops = upper(spread(lenS, [{ w: 1.6 }, { w: 0.8, t: 'small' }, { w: 1.4 }], 0.9));
    if (corner) ops.push({ u: 0.4, v: 0.05, w: Math.min(4, lenS * 0.4), h: 2.55, kind: 'shop', transom: 0.5, home: 95 });
    b.side(F.right, bands, ops);
    b.side(F.left, bands, upper(spread(lenS, [{ w: 1.4 }, { w: 0.8, t: 'small' }], 1.2)));
    ops = upper(spread(W, [{ w: 1.8 }, { w: 0.8, t: 'small' }, { w: 1.6 }], 1.0));
    ops.push({ u: W * 0.25, v: 1.8, w: 1.2, h: 0.7 }, { u: W * 0.65, v: 1.8, w: 1.2, h: 0.7 });
    b.side(F.back, bands, ops);
    b.deck(top);
    b.coping(top + par);
    b.penthouse(W / 2 - T - 3.4, W / 2 - T - 0.2, -D / 2 + T + 0.2, -D / 2 + T + 3.8, top, 2.5, 'wall', 'left');
    if (R() < 0.5) { b.box(null, 'base', 1.8, 0.2, 1.3, -W / 2 + T + 1.3, top + 0.1, -D / 2 + T + 1.0); b.box(null, 'tank', 1.6, 1.1, 1.2, -W / 2 + T + 1.3, top + 0.75, -D / 2 + T + 1.0); }
    b.pipe(-W / 2 + 0.25, D / 2 + 0.07, top + par);
    b.deckTop = top;
    b.floorsText = '1층 상가 ' + shops + '칸 + ' + (n - 1) + '층' + (corner ? ' · 모퉁이' : '');
  }

  // ⑥ 필로티 신축 — stone(흰 석재 + 징크 박공 다락) · brick(짙은 벽돌 + 석재 층 띠) · stoneZinc(회색 석재 + 맨 위층 징크)
  function buildPilotis(b, o) {
    const W = b.W, D = b.D, F = b.F, R = b.R, n = o.floors;
    const fin = o.finish || pick(R, ['stone', 'brick', 'stoneZinc']);
    b.skin = fin === 'brick' ? { wall: 'dark_brick', base: 'granite', zinc: 'zinc', deck: 'deck_green' }
           : fin === 'stone' ? { wall: 'white_stone', base: 'dark_granite', zinc: 'zinc', deck: 'deck_green' }
           : { wall: 'stone', base: 'dark_granite', zinc: 'zinc', deck: 'deck_green' };
    b.sillPart = 'frame'; b.copPart = 'zinc';
    const coreRight = fin === 'stoneZinc' ? true : R() < 0.3;
    const core = coreRight ? [W / 2 - 4.0, W / 2, -D / 2, -D / 2 + 5.0] : [-W / 2, -W / 2 + 4.0, -D / 2, -D / 2 + 5.0];
    b.pilotis(core, coreRight ? W / 2 - 2.0 : -W / 2 + 2.0);
    const attic = fin === 'stone' && o.attic !== false;
    const per = (cs, fn, upto) => { const r = []; for (let k = 1; k < (upto || n); k++) cs.forEach(c => r.push(fn(c, k * FH, k))); return r; };
    const sideFn = (c, y) => c.t === 'small' ? { u: c.u, v: y + 1.5, w: c.w, h: 0.75 } : (c.t === 'tall' ? { u: c.u, v: y + 1.0, w: c.w, h: 1.2 } : { u: c.u, v: y + 0.9, w: c.w, h: 1.4 });
    const frontFn = (c, y, k) => {
      if (c.t === 'french') return { u: c.u, v: y + 0.15, w: c.w, h: 2.1, kind: 'french', grail: true };
      if (c.t === 'louver') return { u: c.u, v: y + 0.15, w: c.w, h: 2.2, kind: 'louver' };
      if (c.t === 'wide') return { u: c.u, v: y + 0.85, w: c.w, h: 1.5 };
      if (c.t === 'pframe') return { u: c.u, v: y + 0.7, w: c.w, h: 1.7, pframe: k < n - 1, sill: false };
      return { u: c.u, v: y + 0.9, w: c.w, h: 1.4 };
    };
    const lenS = F.right.len;
    if (attic) {   // 시험판 2차 ③을 크기 자유로: 필로티 + (n-1)층 + 징크 박공 다락 · 앞 테라스
      const yL = FH * n, yE = yL + 2.2, rise = 2.0, setb = 2.2, fz = setb - T;
      b.side(F.front, [{ part: 'wall', y0: FH, y1: yL + 1.0 }],
        per(spread(W, [{ w: 1.8, t: 'french' }, { w: 1.2, t: 'win' }, { w: 1.0, t: 'louver', fix: true }, { w: 3.8, t: 'wide' }], 0.8), frontFn));
      let ops = per(spread(lenS, [{ w: 1.4 }, { w: 0.6, t: 'small' }, { w: 1.6 }, { w: 0.9, t: 'small' }], 0.9), sideFn);
      ops.push({ u: (fz + T + lenS) / 2 - 0.8, v: yL + 0.8, w: 1.6, h: 1.0 });
      b.side(F.right, [{ part: 'wall', y0: FH, y1: yL }, { part: 'wall', y0: yL, y1: yL + 1.0, u0: 0, u1: fz }, { part: 'zinc', y0: yL, y1: yE, u0: fz + T, u1: lenS }], ops);
      b.tri(F.right, 'zinc', fz, lenS + T, yE, rise);
      ops = per(spread(lenS, [{ w: 0.6, t: 'tall' }, { w: 1.4 }, { w: 1.4 }], 1.2), sideFn);
      ops.push({ u: (lenS - fz - T) / 2 - 0.7, v: yL + 0.8, w: 1.4, h: 1.0 });
      b.side(F.left, [{ part: 'wall', y0: FH, y1: yL }, { part: 'wall', y0: yL, y1: yL + 1.0, u0: lenS - fz, u1: lenS }, { part: 'zinc', y0: yL, y1: yE, u0: 0, u1: lenS - fz - T }], ops);
      b.tri(F.left, 'zinc', -T, lenS - fz, yE, rise);
      ops = per(spread(W, [{ w: 1.8 }, { w: 0.7, t: 'small' }, { w: 1.6 }, { w: 0.6, t: 'tall' }], 0.9), sideFn);
      ops.push({ u: W * 0.16, v: yL + 0.8, w: 1.4, h: 1.0 }, { u: W * 0.64, v: yL + 0.8, w: 1.4, h: 1.0 });
      b.side(F.back, [{ part: 'wall', y0: FH, y1: yL }, { part: 'zinc', y0: yL, y1: yE }], ops);
      const FT = b.frame(-W / 2, D / 2 - setb, 0, W);
      b.side(FT, [{ part: 'zinc', y0: yL, y1: yE }], [
        { u: W * 0.11, v: yL + 0.05, w: Math.min(3.2, W * 0.28), h: 2.0, kind: 'door', panes: 4 },
        { u: W * 0.6, v: yL + 0.8, w: Math.min(2.4, W * 0.2), h: 1.2 },
      ]);
      b.deck(yL, [-W / 2 + T, W / 2 - T, D / 2 - setb, D / 2 - T]);
      const c = 0.035, ch = 0.07, cw = T + 2 * c, yc = yL + 1.0 + ch / 2;
      b.box(null, 'zinc', W + 2 * c, ch, cw, 0, yc, D / 2 - T / 2);
      const sl = (D / 2 - T - c) - (D / 2 - setb), sz = (D / 2 - setb) + sl / 2;
      b.box(null, 'zinc', cw, ch, sl, W / 2 - T / 2, yc, sz);
      b.box(null, 'zinc', cw, ch, sl, -W / 2 + T / 2, yc, sz);
      b.gableSlabs(W, D / 2 - setb, -D / 2, yE, rise, 'zinc', 0.25, 0.45);
      b.pitched = true; b.deckTop = yL;
      b.floorsText = '필로티 + ' + (n - 1) + '층 + 징크 다락층';
      return;
    }
    const top = FH * n, par = 1.0, yZ = FH * (n - 1);
    const bands = fin === 'stoneZinc' ? [{ part: 'wall', y0: FH, y1: yZ }, { part: 'zinc', y0: yZ, y1: top + par }] : [{ part: 'wall', y0: FH, y1: top + par }];
    const fItems = fin === 'brick'
      ? [{ w: 1.6, t: 'french' }, { w: 1.0, t: 'win' }, { w: 0.9, t: 'louver', fix: true }, { w: 3.6, t: 'wide' }]
      : [{ w: 3.4, t: 'pframe' }, { w: 0.9, t: 'louver', fix: true }, { w: 1.6, t: 'french' }, { w: 2.4, t: 'win' }];
    b.side(F.front, bands, per(spread(W, fItems, 0.7), frontFn));
    if (fin === 'brick') for (let k = 1; k <= n; k++) b.box(F.front, 'base', W + 0.08, 0.2, 0.06, W / 2, k * FH, 0.03);   // 석재 층 띠
    b.side(F.right, bands, per(spread(lenS, lenS >= 9.6 ? [{ w: 1.4 }, { w: 0.6, t: 'small' }, { w: 1.4 }, { w: 0.6, t: 'small' }] : [{ w: 1.4 }, { w: 0.6, t: 'small' }, { w: 1.4 }], 0.9), sideFn));
    b.side(F.left, bands, per(spread(lenS, [{ w: 0.6, t: 'tall' }, { w: 1.4 }, { w: 1.0 }], 1.2), sideFn));
    b.side(F.back, bands, per(spread(W, [{ w: 1.8 }, { w: 0.7, t: 'small' }, { w: 1.2 }, { w: 0.6, t: 'tall' }], 0.9), sideFn));
    b.deck(top);
    b.coping(top + par);
    b.penthouse(Math.max(core[0] + 0.1, -W / 2 + T + 0.1), Math.min(core[1] - 0.1, W / 2 - T - 0.1), -D / 2 + T + 0.1, core[3] - 0.6, top, 2.6, fin === 'brick' ? 'zinc' : 'wall', 'front');
    if (fin === 'brick') for (let i = 0; i < 3; i++) {
      const x = (coreRight ? -1 : 1) * (0.6 + i * 1.15), z = -D / 2 + T + 1.2;
      b.box(null, 'metal', 0.9, 0.1, 0.4, x, top + 0.08, z);
      b.box(null, 'ac', 0.9, 0.7, 0.35, x, top + 0.48, z);
      const c = new THREE.CircleGeometry(0.24, b.detail >= 2 ? 20 : 10);
      c.translate(x - 0.1, top + 0.48, z + 0.178);
      b.put('dark', c);
    }
    b.pipe(coreRight ? W / 2 + 0.07 : -W / 2 - 0.07, -D / 2 + 0.3, top + par);
    b.deckTop = top;
    b.floorsText = '필로티 + ' + (n - 1) + '층' + (fin === 'stoneZinc' ? ' · 맨 위층 징크' : fin === 'brick' ? ' · 석재 층 띠' : '');
  }

  const NEAR_TYPES = {
    oldRed:   { ko: '구옥 · 적벽돌 빌라',     W: [9.4, 13.6], D: [10, 11.6],  floors: [2, 4], build: (b, o) => buildOld(b, o, false) },
    oldOcher: { ko: '구옥 · 황토 벽돌 빌라',  W: [9.4, 13.0], D: [10, 11.4],  floors: [2, 3], build: (b, o) => buildOld(b, o, true) },
    house2:   { ko: '2층 단독주택',           W: [10, 14],    D: [8.5, 10.5], floors: [2, 2], build: buildHouse2 },
    narrow:   { ko: '협소 신축',              W: [7, 8.6],    D: [10, 12.8],  floors: [4, 5], build: buildNarrow },
    shop:     { ko: '1층 상가주택',           W: [11, 16],    D: [11, 13],    floors: [3, 5], build: buildShop },
    pilotis:  { ko: '필로티 신축',            W: [10, 14],    D: [10, 12],    floors: [4, 5], build: buildPilotis },
  };
  /* 코앞 빌라 한 채.
     spec: { type: oldRed|oldOcher|house2|narrow|shop|pilotis, W, D, floors, seed, detail(2|1),
             semi(반지하) · gray · tileEave(기와 처마) — 구옥 / roof:'hip'|'gable', yard, wallSkin, roofSkin — 단독
             roof:'mono'|'flat', finish — 협소 / shops, corner, wallSkin, shopSkin — 상가 / finish:'stone'|'brick'|'stoneZinc', attic — 필로티
             detail: 2 | 1 | 0 (위 설명), skin: { 부위: 열쇠 } 로 마지막에 덮어쓰기 }
     floors = 지상 층수(필로티·1층 상가 포함, 반지하·다락 뺌) */
  function buildNearVilla(spec) {
    spec = spec || {};
    const type = NEAR_TYPES[spec.type] ? spec.type : 'oldRed', meta = NEAR_TYPES[type];
    const seed = spec.seed != null ? spec.seed : 1, R = rng(seed * 131 + 7);
    const W = r1(clamp(spec.W != null ? spec.W : rr(R, meta.W[0], meta.W[1]), 7, 16));
    const D = r1(clamp(spec.D != null ? spec.D : rr(R, meta.D[0], meta.D[1]), 8, 14));
    const floors = clamp(spec.floors != null ? spec.floors : ri(R, meta.floors[0], meta.floors[1]), 2, 5);
    const o = Object.assign({}, spec, { floors: floors });
    if (type === 'oldOcher' && o.semi == null) o.semi = R() < 0.6;
    if (type === 'oldRed' && o.gray == null) o.gray = R() < 0.18;
    const b = new NearB(type, meta.ko, W, D, seed, spec.detail);
    meta.build(b, o);
    if (spec.skin) Object.assign(b.skin, spec.skin);
    b.floors = floors;
    return b.finish();
  }

  /* ══════════ 중·원경 초경량 건물 (55~200m+) ══════════
     벽은 바닥 없는 상자(옆 4면 + 윗면 = 삼각형 10개), 창은 벽 앞 5cm에 붙인 유리 판(2개씩).
     그림자 끔 전제 — 바닥 접촉 그늘 판('contact') 하나만. */
  function mergeCols(cols, g) {
    if (cols.length <= 1 || g <= 1) return cols;
    const out = [];
    for (let i = 0; i < cols.length; i += g) {
      const grp = cols.slice(i, i + g);
      const l = Math.min.apply(null, grp.map(c => c.s - c.w / 2)), r = Math.max.apply(null, grp.map(c => c.s + c.w / 2));
      out.push({ s: (l + r) / 2, w: r - l, h: Math.max.apply(null, grp.map(c => c.h)), dy: Math.min.apply(null, grp.map(c => c.dy)), living: Math.max.apply(null, grp.map(c => c.living || 0)) });
    }
    return out;
  }
  // 칸 너비 bay로 나눈 창 기둥들 (s = 면 위 가운데)
  function bayCols(len, bay, w, h, dy, living, edge) {
    edge = edge == null ? 0.6 : edge;
    const n = Math.max(1, Math.round((len - 2 * edge) / bay)), step = (len - 2 * edge) / n, out = [];
    for (let i = 0; i < n; i++) out.push({ s: edge + step * (i + 0.5), w: Math.min(w, step - 0.3), h: h, dy: dy, living: typeof living === 'function' ? living(i) : living });
    return out;
  }
  function evenCols(len, n, w, h, dy, edge, living) {
    const out = [];
    for (let i = 0; i < n; i++) out.push({ s: n === 1 ? len / 2 : edge + w / 2 + i * (len - 2 * edge - w) / (n - 1), w: w, h: h, dy: dy, living: typeof living === 'function' ? living(i) : (living || 0) });
    return out;
  }

  class MidB {
    constructor(kind, name, seed, far) {
      this.kind = kind; this.name = name; this.seed = seed; this.far = !!far;
      this.R = rng(seed * 7919 + 3); this.acc = {}; this.win = 0; this.skin = {}; this.faceN = 0;
      this.pitched = false; this.deckTop = 0; this.floorsText = '';
    }
    A(part) { return this.acc[part] || (this.acc[part] = { p: [], uv: [], w: [], h: [], s: [], l: [], c: [], r: [], i: [] }); }
    tri(part, a, b, c) { this.A(part).p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); }
    quad(part, a, b, c, d, gi) {
      const P = this.A(part);
      P.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
      if (gi) {
        P.uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
        if (gi.win) { const id = this.win++; for (let i = 0; i < 6; i++) { P.w.push(id); P.h.push(gi.home); P.s.push(this.seed); P.l.push(gi.living); } }
      }
    }
    faces(x0, x1, z0, z1) {
      const i = this.faceN; this.faceN += 4;
      return [
        { k: 'front', id: i,     o: new V3(x0, 0, z1), u: new V3(1, 0, 0),  n: new V3(0, 0, 1),  len: x1 - x0 },
        { k: 'right', id: i + 1, o: new V3(x1, 0, z1), u: new V3(0, 0, -1), n: new V3(1, 0, 0),  len: z1 - z0 },
        { k: 'back',  id: i + 2, o: new V3(x1, 0, z0), u: new V3(-1, 0, 0), n: new V3(0, 0, -1), len: x1 - x0 },
        { k: 'left',  id: i + 3, o: new V3(x0, 0, z0), u: new V3(0, 0, 1),  n: new V3(-1, 0, 0), len: z1 - z0 },
      ];
    }
    pt(f, s, y, off) { return new V3(f.o.x + f.u.x * s + f.n.x * off, y, f.o.z + f.u.z * s + f.n.z * off); }
    fq(part, f, s0, s1, y0, y1, off, gi) { this.quad(part, this.pt(f, s0, y0, off), this.pt(f, s1, y0, off), this.pt(f, s1, y1, off), this.pt(f, s0, y1, off), gi); }
    // 바닥 없는 상자. opt: noTop · topPart · skip{front,right,back,left}
    prism(part, x0, x1, z0, z1, y0, y1, opt) {
      opt = opt || {};
      const F = this.faces(x0, x1, z0, z1), sk = opt.skip || {};
      F.forEach(f => { if (!sk[f.k]) this.fq(part, f, 0, f.len, y0, y1, 0); });
      if (!opt.noTop) this.quad(opt.topPart || part, new V3(x0, y1, z1), new V3(x1, y1, z1), new V3(x1, y1, z0), new V3(x0, y1, z0));
      return { front: F[0], right: F[1], back: F[2], left: F[3], all: F };
    }
    /* 한 면에 층마다 창. far면 3칸·2층씩 묶음. opt.skip(i, c, f) → true면 건너뜀 */
    windows(f, cols, y0, floors, fh, opt) {
      opt = opt || {};
      const off = opt.off != null ? opt.off : 0.05;
      let cs = cols, fp = 1;
      if (this.far) { cs = mergeCols(cols, opt.group || 3); fp = floors >= 4 ? 2 : 1; }
      for (let i = opt.from || 0; i < floors; i += fp) {
        const k = Math.min(fp, floors - i);
        for (const c of cs) {
          if (opt.skip && opt.skip(i, c, f)) continue;
          const y = y0 + i * fh + c.dy, h = c.h + (k - 1) * fh;
          const home = (i + 1) * 97 + f.id * 7 + Math.floor(c.s / Math.max(1, f.len) * 4);
          this.fq('glass', f, c.s - c.w / 2, c.s + c.w / 2, y, y + h, off, { win: true, home: home, living: c.living || 0 });
        }
      }
    }
    // 층 띠 (발코니 슬래브 끝): 앞면 + 윗면 + 밑면 = 삼각형 6개
    ledge(part, f, y, dep, th, s0, s1) {
      if (s0 == null) { s0 = 0; s1 = f.len; }
      this.fq(part, f, s0, s1, y - th, y, dep);
      this.quad(part, this.pt(f, s0, y, dep), this.pt(f, s1, y, dep), this.pt(f, s1, y, 0), this.pt(f, s0, y, 0));
      this.quad(part, this.pt(f, s0, y - th, 0), this.pt(f, s1, y - th, 0), this.pt(f, s1, y - th, dep), this.pt(f, s0, y - th, dep));
    }
    dark(f, s, w, y0, y1) { this.fq('dark', f, s - w / 2, s + w / 2, y0, y1, 0.04); }
    // 박공지붕: 긴 쪽으로 용마루. 경사면 윗면(+밑면) + 박공 삼각 벽. noUnder: 밑면 생략(원경)
    gableRoof(part, wallPart, x0, x1, z0, z1, y, deg, e, noUnder) {
      const ax = (x1 - x0) >= (z1 - z0), t = Math.tan(deg * PI / 180);
      const a0 = ax ? x0 : z0, a1 = ax ? x1 : z1, b0 = ax ? z0 : x0, b1 = ax ? z1 : x1;
      const hd = (b1 - b0) / 2, bm = (b0 + b1) / 2, yR = y + hd * t, yE = y - e * t;
      const P = ax ? (a, yy, b) => new V3(a, yy, b) : (a, yy, b) => new V3(b, yy, a);
      const Q = ax ? (p, q, r, s) => this.quad(part, p, q, r, s) : (p, q, r, s) => this.quad(part, p, s, r, q);
      const Tq = ax ? (p, q, r) => this.tri(wallPart, p, q, r) : (p, q, r) => this.tri(wallPart, p, r, q);
      Q(P(a0 - e, yE, b1 + e), P(a1 + e, yE, b1 + e), P(a1 + e, yR, bm), P(a0 - e, yR, bm));
      Q(P(a1 + e, yE, b0 - e), P(a0 - e, yE, b0 - e), P(a0 - e, yR, bm), P(a1 + e, yR, bm));
      if (!noUnder) {
        Q(P(a0 - e, yE, b1 + e), P(a0 - e, yR, bm), P(a1 + e, yR, bm), P(a1 + e, yE, b1 + e));
        Q(P(a1 + e, yE, b0 - e), P(a1 + e, yR, bm), P(a0 - e, yR, bm), P(a0 - e, yE, b0 - e));
      }
      Tq(P(a1, y, b1), P(a1, y, b0), P(a1, yR, bm));
      Tq(P(a0, y, b0), P(a0, y, b1), P(a0, yR, bm));
      this.pitched = true;
      return yR;
    }
    contact(x0, x1, z0, z1, m) {
      this.quad('contact', new V3(x0 - m, 0.04, z1 + m), new V3(x1 + m, 0.04, z1 + m), new V3(x1 + m, 0.04, z0 - m), new V3(x0 - m, 0.04, z0 - m), { uv: true });
    }
    /* 창 그림 벽(facade): 한 면 = 삼각형 2개. 창은 셰이더(litCellFacade)가 칸마다 그림.
       aCell = (칸 가로 번호, 층 번호) 실수 좌표 · aRect = 칸 안 창 자리(x0,y0,x1,y1, 0~1) · aInfo = (칸 수, 층 수, 면 번호, 거실 비율) */
    cellQuad(f, s0, s1, y0, y1, cs) {
      const P = this.A('facade'), a = this.pt(f, s0, y0, 0), b = this.pt(f, s1, y0, 0), c = this.pt(f, s1, y1, 0), d = this.pt(f, s0, y1, 0);
      P.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
      const u0 = s0 / f.len * cs.n, u1 = s1 / f.len * cs.n, v0 = (y0 - cs.fy0) / cs.fh, v1 = (y1 - cs.fy0) / cs.fh;
      P.c.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
      for (let i = 0; i < 6; i++) { P.r.push(cs.rect[0], cs.rect[1], cs.rect[2], cs.rect[3]); P.i.push(cs.n, cs.floors, (this.seed % 997) * 8 + f.id, cs.living); }
    }
    /* 바닥 없는 상자인데 벽이 창 그림 벽. spec: { fy0 첫 층 바닥, fh 층고, floors, front/back/side/all: { bay 칸 너비, rect, living } }
       면 spec이 없으면 그 면은 창 없는 'wall'. opt: noTop · topPart · skip */
    cellBox(x0, x1, z0, z1, y0, y1, spec, opt) {
      opt = opt || {};
      const F = this.faces(x0, x1, z0, z1), sk = opt.skip || {};
      F.forEach(f => {
        if (sk[f.k]) return;
        const fs = spec[f.k] || ((f.k === 'right' || f.k === 'left') ? spec.side : null) || spec.all;
        if (!fs) { this.fq(opt.part || 'wall', f, 0, f.len, y0, y1, 0); return; }
        this.cellQuad(f, 0, f.len, y0, y1, { n: Math.max(1, Math.round(f.len / fs.bay)), fy0: spec.fy0, fh: spec.fh, floors: spec.floors, rect: fs.rect, living: fs.living != null ? fs.living : 0.3 });
      });
      if (!opt.noTop) this.quad(opt.topPart || 'deck', new V3(x0, y1, z1), new V3(x1, y1, z1), new V3(x1, y1, z0), new V3(x0, y1, z0));
      return { front: F[0], right: F[1], back: F[2], left: F[3], all: F };
    }
    finish() {
      this.geos = {};
      if (this.acc.facade && !this.skin.facade) this.skin.facade = this.skin.wall;
      for (const part in this.acc) {
        const P = this.acc[part];
        if (!P.p.length) continue;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3));
        g.computeVertexNormals();
        if (P.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(P.uv, 2));
        else {
          const o = skinOffset(this.skin[part], this.kind + this.seed + part);
          boxUV(g, o[0], o[1]);
          const sc = this.uvScale && this.uvScale[part];
          if (sc) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sc[0], uv.getY(i) * sc[1]); }
        }
        if (P.w.length) {
          g.setAttribute('aWin', new THREE.Float32BufferAttribute(P.w, 1));
          g.setAttribute('aHome', new THREE.Float32BufferAttribute(P.h, 1));
          g.setAttribute('aSeed', new THREE.Float32BufferAttribute(P.s, 1));
          g.setAttribute('aLiving', new THREE.Float32BufferAttribute(P.l, 1));
        }
        if (P.c.length) {
          g.setAttribute('aCell', new THREE.Float32BufferAttribute(P.c, 2));
          g.setAttribute('aRect', new THREE.Float32BufferAttribute(P.r, 4));
          g.setAttribute('aInfo', new THREE.Float32BufferAttribute(P.i, 4));
        }
        this.geos[part] = [g];
      }
      const bb = footOf(this.geos);
      this.H = bb.max.y;
      this.foot = { x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z };
      this.W = r1(this.W); this.D = r1(this.D);
      this.tris = countTris(this.geos);
      delete this.acc; delete this.R;
      return this;
    }
  }

  // 칸 안 창 자리 (x0, y0, x1, y1) — 칸 = 칸 너비 × 층고
  const RECT = {
    aptFront: [0.07, 0.2, 0.93, 0.78], aptBack: [0.24, 0.33, 0.76, 0.74], aptSide: [0.32, 0.3, 0.68, 0.74],
    tower: [0.15, 0.2, 0.85, 0.77], office: [0.06, 0.25, 0.94, 0.75], school: [0.1, 0.26, 0.9, 0.77], schoolBack: [0.07, 0.36, 0.93, 0.7],
    tel: [0.14, 0.22, 0.86, 0.8], house: [0.25, 0.32, 0.75, 0.76], villa: [0.18, 0.32, 0.82, 0.78],
  };
  // 상가 1층 전면 그림(shopfront 4.8 × 3.2m)을 1층 높이에 딱 맞춤
  const shopFit = (b, h1) => { b.skin.shop = 'shopfront'; b.uvScale = { shop: [1, 3.2 / h1] }; };

  const MID = {};
  // ── 주택가 4종: 55~200m는 유리 판 창(밤 불빛 창별), 200m 밖(far)은 창 그림 벽 ──
  MID.gableHouse = function (b, s) {   // 박공 단독주택 1~2층
    const R = b.R, W = b.W = s.W || rr(R, 9, 12.5), D = b.D = s.D || rr(R, 8, 10), n = s.floors || (R() < 0.25 ? 1 : 2);
    const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, yT = n * FH + 0.3;
    b.skin = { wall: pick(R, ['stucco', 'red_brick', 'ocher_brick', 'gray_brick', 'stucco']), base: 'granite', roof: pick(R, ['roof_tile', 'shingle']) };
    b.floorsText = n + '층 · 박공지붕';
    if (b.far) {
      b.cellBox(x0, x1, z0, z1, 0, yT, { fy0: 0, fh: FH, floors: n, all: { bay: 3.2, rect: RECT.house } }, { noTop: true });
      b.gableRoof('roof', 'wall', x0, x1, z0, z1, yT, 27, 0.5, true);
      return;
    }
    const P = b.prism('wall', x0, x1, z0, z1, 0, yT, { noTop: true });
    b.prism('base', x0 - 0.03, x1 + 0.03, z0 - 0.03, z1 + 0.03, 0, 0.6, { noTop: true });
    b.gableRoof('roof', 'wall', x0, x1, z0, z1, yT, 27, 0.5);
    const fc = evenCols(W, 3, 1.5, 1.3, 0.9, 1.0, i => i === 0 ? 1 : 0);
    b.windows(P.front, fc, 0, n, FH, { skip: (i, c) => i === 0 && Math.abs(c.s - W / 2) < 0.1 });
    b.dark(P.front, W / 2, 1.0, 0, 2.1);
    b.windows(P.back, evenCols(W, 2, 1.4, 1.2, 0.95, 1.5), 0, n, FH);
    b.windows(P.right, evenCols(D, 1, 1.2, 1.2, 0.95), 0, n, FH);
    b.windows(P.left, evenCols(D, 1, 1.2, 1.2, 0.95), 0, n, FH);
    b.contact(x0, x1, z0, z1, 1.2);
  };
  MID.dasedae = function (b, s) {      // 다세대(구옥 빌라) 3~5층, 평지붕 + 옥탑
    const R = b.R, W = b.W = s.W || rr(R, 10, 14), D = b.D = s.D || rr(R, 10, 12), n = s.floors || ri(R, 3, 5);
    const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, top = n * FH, par = 0.9;
    b.skin = { wall: pick(R, ['red_brick', 'red_brick', 'ocher_brick', 'gray_brick', 'stone', 'stucco']), base: 'granite', deck: 'deck_green' };
    b.deckTop = top; b.floorsText = n + '층 · 평지붕 + 옥탑';
    if (b.far) { b.cellBox(x0, x1, z0, z1, 0, top + par, { fy0: 0, fh: FH, floors: n, all: { bay: 3.3, rect: RECT.villa } }); return; }
    const P = b.prism('wall', x0, x1, z0, z1, 0, top + par, { topPart: 'deck' });
    b.prism('base', x0 - 0.03, x1 + 0.03, z0 - 0.03, z1 + 0.03, 0, 0.8, { noTop: true });
    b.prism('wall', -1.5, 1.5, z1 - 4.2, z1 - 0.6, top + par, top + 2.6);
    const side = W * 0.22;
    b.windows(P.front, [{ s: side, w: 2.0, h: 1.35, dy: 0.95 }, { s: W - side, w: 2.0, h: 1.35, dy: 0.95 }], 0, n, FH);
    b.windows(P.front, [{ s: W / 2, w: 1.0, h: 0.9, dy: 2.35 }], 0, n - 1, FH, { from: 1 });
    b.dark(P.front, W / 2, 1.5, 0, 2.25);
    b.windows(P.back, evenCols(W, 3, 1.4, 1.2, 0.95, 1.0), 0, n, FH);
    b.windows(P.right, evenCols(D, 2, 1.4, 1.2, 0.95, 1.2), 0, n, FH);
    b.windows(P.left, evenCols(D, 2, 1.2, 1.2, 0.95, 1.6), 0, n, FH);
    b.contact(x0, x1, z0, z1, 1.2);
  };
  MID.shopHouse = function (b, s) {    // 상가주택: 1층 가게 + 2~4층
    const R = b.R, W = b.W = s.W || rr(R, 11, 16), D = b.D = s.D || rr(R, 11, 13), n = s.floors || ri(R, 3, 5);
    const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, top = SHOP_H + (n - 1) * FH, par = 0.9;
    b.skin = { wall: pick(R, ['red_brick', 'stone', 'gray_brick', 'ocher_brick', 'stucco']), shop: pick(R, ['concrete', 'alu_panel', 'dark_granite']), sign: 'sign_band', deck: 'deck_green' };
    const shops = W >= 13 ? 2 : 1;
    b.deckTop = top; b.floorsText = '1층 가게 ' + shops + '칸 + ' + (n - 1) + '층';
    if (b.far) {
      shopFit(b, SHOP_H);
      b.prism('shop', x0, x1, z0, z1, 0, SHOP_H, { noTop: true });
      b.cellBox(x0, x1, z0, z1, SHOP_H, top + par, { fy0: SHOP_H, fh: FH, floors: n - 1, all: { bay: 3.3, rect: RECT.villa } });
      return;
    }
    const S = b.prism('shop', x0, x1, z0, z1, 0, SHOP_H, { noTop: true });
    const P = b.prism('wall', x0, x1, z0, z1, SHOP_H, top + par, { topPart: 'deck' });
    const sw = (W - 2.4) / shops;
    for (let k = 0; k < shops; k++) b.fq('glass', S.front, 0.6 + k * (sw + 0.6), 0.6 + k * (sw + 0.6) + sw - 0.6 * (shops > 1 ? 0.5 : 0), 0.1, 2.6, 0.05, { win: true, home: 90 + k, living: -1 });
    b.prism('sign', x0 + 0.3, x1 - 0.3, z1, z1 + 0.22, 2.8, 3.3, { skip: { back: true } });
    b.windows(P.front, evenCols(W, W >= 14 ? 4 : 3, 2.0, 1.35, 0.9, 1.0), SHOP_H, n - 1, FH);
    b.windows(P.back, evenCols(W, 3, 1.5, 1.2, 0.95, 1.2), SHOP_H, n - 1, FH);
    b.windows(P.right, evenCols(D, 2, 1.4, 1.2, 0.95, 1.4), SHOP_H, n - 1, FH);
    b.windows(P.left, evenCols(D, 2, 1.4, 1.2, 0.95, 1.4), SHOP_H, n - 1, FH);
    b.contact(x0, x1, z0, z1, 1.2);
  };
  MID.villaP = function (b, s) {       // 필로티 빌라 4~5층
    const R = b.R, W = b.W = s.W || rr(R, 10, 13.5), D = b.D = s.D || rr(R, 10, 12), n = s.floors || ri(R, 4, 5);
    const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, top = n * FH, par = 1.0, zincTop = R() < 0.5, yZ = (n - 1) * FH;
    b.skin = { wall: pick(R, ['stone', 'white_stone', 'dark_brick', 'vert_tile']), base: 'dark_granite', zinc: 'zinc', deck: 'deck_green' };
    b.deckTop = top; b.floorsText = '필로티 + ' + (n - 1) + '층' + (zincTop ? ' · 맨 위층 징크' : '');
    b.prism('dark', x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 1.0, 0, FH - 0.35, { noTop: true });
    if (b.far) { b.cellBox(x0, x1, z0, z1, FH - 0.35, top + par, { fy0: FH, fh: FH, floors: n - 1, all: { bay: 3.3, rect: RECT.villa } }); return; }
    b.prism('base', x0, x1, z0, z1, FH - 0.35, FH, { noTop: true });
    for (const x of [x0 + 0.25, 0, x1 - 0.25]) b.prism('base', x - 0.22, x + 0.22, z1 - 0.45, z1, 0, FH - 0.35, { noTop: true, skip: { back: true } });
    let P;
    if (zincTop) { P = b.prism('wall', x0, x1, z0, z1, FH, yZ, { noTop: true }); b.prism('zinc', x0, x1, z0, z1, yZ, top + par, { topPart: 'deck' }); }
    else P = b.prism('wall', x0, x1, z0, z1, FH, top + par, { topPart: 'deck' });
    b.windows(P.front, [{ s: W * 0.17, w: 1.6, h: 2.1, dy: 0.15, living: 1 }, { s: W * 0.42, w: 1.2, h: 1.4, dy: 0.9 }, { s: W * 0.76, w: 3.0, h: 1.5, dy: 0.85, living: 1 }], FH, n - 1, FH);
    b.windows(P.back, evenCols(W, 3, 1.4, 1.3, 0.9, 1.0), FH, n - 1, FH);
    b.windows(P.right, evenCols(D, 2, 1.4, 1.3, 0.9, 1.2), FH, n - 1, FH);
    b.windows(P.left, evenCols(D, 2, 1.0, 1.3, 0.9, 1.6), FH, n - 1, FH);
    b.contact(x0, x1, z0, z1, 1.2);
  };
  // ── 아파트 · 도시 6종: 몸통은 늘 창 그림 벽, 1층 가게 유리만 유리 판 ──
  MID.aptSlab = function (b, s) {      // 판상형 아파트 15~25층
    const R = b.R, units = s.units || ri(R, 4, 8), uw = rr(R, 9.6, 10.8), n = s.floors || ri(R, 15, 25);
    const W = b.W = units * uw + 1.2, D = b.D = s.D || rr(R, 11, 12.4);
    const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, y0 = 0.4, top = y0 + n * FH, par = 1.2;
    b.skin = { wall: 'apt_paint', base: 'granite', deck: 'deck_green' };
    b.deckTop = top; b.floorsText = n + '층 · ' + units + '세대 줄';
    b.cellBox(x0, x1, z0, z1, 0, top + par, { fy0: y0, fh: FH, floors: n,
      front: { bay: uw / 2, rect: RECT.aptFront, living: 0.5 }, back: { bay: 2.6, rect: RECT.aptBack, living: 0 }, side: { bay: 3.2, rect: RECT.aptSide, living: 0 } });
    if (b.far) return;
    b.prism('base', x0 - 0.03, x1 + 0.03, z0 - 0.03, z1 + 0.03, 0, 0.9, { noTop: true });
    for (let u = 1; u < units; u += 2) { const cx = x0 + 0.6 + u * uw; b.prism('wall', cx - 2.2, cx + 2.2, z0 + 1.0, z0 + 5.5, top + par, top + par + 3.2, { topPart: 'base' }); }
    b.prism('wall', x0, x0 + 1.2, z0, z1, top + par, top + par + 2.4);
    b.prism('wall', x1 - 1.2, x1, z0, z1, top + par, top + par + 2.4);
    b.contact(x0, x1, z0, z1, 2);
  };
  MID.aptTower = function (b, s) {     // 타워형(십자) 고층 30~45층
    const R = b.R, A = s.W || rr(R, 22, 27), B = rr(R, 12, 14), n = s.floors || ri(R, 30, 45);
    b.W = A; b.D = A;
    const y0 = 0.4, top = y0 + n * FH, crown = 4.5;
    b.skin = { wall: 'apt_paint', base: 'granite', zinc: 'zinc', deck: 'deck_green' };
    b.deckTop = top; b.floorsText = n + '층 · 십자형';
    const spec = { fy0: y0, fh: FH, floors: n, all: { bay: 3.3, rect: RECT.tower, living: 0.5 } };
    const r1x = [-A / 2, A / 2, -B / 2, B / 2], r2x = [-B / 2, B / 2, -A / 2, A / 2];
    b.cellBox(r1x[0], r1x[1], r1x[2], r1x[3], 0, top, spec);
    b.cellBox(r2x[0], r2x[1], r2x[2], r2x[3], 0, top, spec);
    if (b.far) return;
    b.prism('base', r1x[0] - 0.03, r1x[1] + 0.03, r1x[2] - 0.03, r1x[3] + 0.03, 0, 0.9, { noTop: true });
    b.prism('base', r2x[0] - 0.03, r2x[1] + 0.03, r2x[2] - 0.03, r2x[3] + 0.03, 0, 0.9, { noTop: true });
    b.prism('zinc', r1x[0] + 1, r1x[1] - 1, r1x[2] + 1, r1x[3] - 1, top, top + crown);
    b.prism('zinc', r2x[0] + 1, r2x[1] - 1, r2x[2] + 1, r2x[3] - 1, top, top + crown * 0.6);
    b.contact(-A / 2, A / 2, -A / 2, A / 2, 2.5);
  };
  MID.oldApt = function (b, s) {       // 구축 저층 아파트 5층 (주공식)
    const R = b.R, units = s.units || ri(R, 4, 6), uw = 8.6, n = s.floors || 5;
    const W = b.W = units * uw + 1.0, D = b.D = s.D || rr(R, 9.6, 10.6);
    const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, y0 = 0.6, top = y0 + n * FH, gable = s.roof ? s.roof === 'gable' : R() < 0.6;
    b.skin = { wall: 'apt_paint2', base: 'granite', roof: 'roof_tile', deck: 'deck_green' };
    b.deckTop = top; b.floorsText = n + '층 · ' + (gable ? '박공지붕' : '평지붕') + ' · ' + units + '세대 줄';
    const spec = { fy0: y0, fh: FH, floors: n, front: { bay: uw / 2, rect: RECT.aptFront, living: 0.5 }, back: { bay: uw / 2, rect: RECT.aptBack, living: 0 }, side: { bay: 5, rect: RECT.aptSide, living: 0 } };
    const P = gable ? b.cellBox(x0, x1, z0, z1, 0, top, spec, { noTop: true }) : b.cellBox(x0, x1, z0, z1, 0, top + 0.6, spec);
    if (gable) b.gableRoof('roof', 'wall', x0, x1, z0, z1, top, 22, 0.6, b.far);
    if (b.far) return;
    b.prism('base', x0 - 0.03, x1 + 0.03, z0 - 0.03, z1 + 0.03, 0, 0.8, { noTop: true });
    for (let u = 1; u < units; u += 2) b.dark(P.back, W - (0.5 + u * uw), 1.8, 0, 2.3);
    b.contact(x0, x1, z0, z1, 1.8);
  };
  MID.office = function (b, s) {       // 상가 빌딩 6~12층
    const R = b.R, W = b.W = s.W || rr(R, 18, 30), D = b.D = s.D || rr(R, 14, 20), n = s.floors || ri(R, 6, 12);
    const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, yS = 4.2, fh = 3.5, top = yS + (n - 1) * fh, par = 1.0;
    b.skin = { wall: pick(R, ['stone', 'alu_panel', 'concrete', 'white_stone']), shop: pick(R, ['dark_granite', 'concrete']), sign: 'sign_band', deck: 'deck_green' };
    const party = R() < 0.5;
    b.deckTop = top; b.floorsText = n + '층 · 1층 가게' + (party ? ' · 한쪽 맞벽' : '');
    const spec = { fy0: yS, fh: fh, floors: n - 1, front: { bay: 3.2, rect: RECT.office, living: 0.3 }, back: { bay: 3.2, rect: RECT.office }, right: { bay: 3.2, rect: RECT.office } };
    if (!party) spec.left = { bay: 3.2, rect: RECT.office };
    if (b.far) { shopFit(b, yS); b.prism('shop', x0, x1, z0, z1, 0, yS, { noTop: true }); b.cellBox(x0, x1, z0, z1, yS, top + par, spec); return; }
    const S = b.prism('shop', x0, x1, z0, z1, 0, yS, { noTop: true });
    b.cellBox(x0, x1, z0, z1, yS, top + par, spec);
    b.windows(S.front, bayCols(W, 6, 5.0, 2.9, 0.15, -1), 0, 1, yS, { group: 2 });
    b.windows(S.right, bayCols(D, 6, 4.4, 2.9, 0.15, -1, 2), 0, 1, yS, { skip: (i, c) => c.s > D * 0.6 });
    b.prism('sign', x0 + 0.6, x0 + 1.5, z1, z1 + 0.35, yS + 0.5, top - 1.0, { skip: { back: true } });
    b.prism('sign', x0 + 2.0, x1 - 2.0, z1, z1 + 0.2, 3.25, 4.05, { skip: { back: true } });
    b.prism('wall', -3, 3, z0 + 2, z0 + 7, top + par, top + par + 3.0);
    b.prism('base', x1 - 5, x1 - 2.2, z0 + 2, z0 + 4.4, top + par, top + par + 2.2);
    b.contact(x0, x1, z0, z1, 1.5);
  };
  MID.school = function (b, s) {       // 학교 4~5층
    const R = b.R, W = b.W = s.W || rr(R, 60, 80), D = b.D = s.D || rr(R, 14, 17), n = s.floors || ri(R, 4, 5);
    const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2, fh = 3.6, top = n * fh, par = 1.0;
    b.skin = { wall: 'school_paint', base: 'granite', deck: 'deck_green' };
    b.deckTop = top; b.floorsText = n + '층 · 가운데 계단탑';
    b.cellBox(x0, x1, z0, z1, 0, top + par, { fy0: 0, fh: fh, floors: n, front: { bay: 3.0, rect: RECT.school, living: 0 }, back: { bay: 3.0, rect: RECT.schoolBack, living: 0 }, side: { bay: 4.2, rect: RECT.aptSide, living: 0 } });
    const Tw = b.prism('wall', -4, 4, z0 - 1, z1 + 1, 0, top + par + 3.6, { topPart: 'deck' });
    if (b.far) return;
    b.prism('base', x0 - 0.03, x1 + 0.03, z0 - 0.03, z1 + 0.03, 0, 1.0, { noTop: true });
    b.fq('glass', Tw.front, 2.6, 5.4, 1.0, top - 0.4, 0.05, { win: true, home: 7, living: -1 });
    b.dark(Tw.back, 4, 3.0, 0, 2.6);
    b.contact(x0, x1, z0 - 1, z1 + 1, 2);
  };
  MID.officetel = function (b, s) {    // 주상복합·오피스텔 15~25층 (1층 상가 받침 + 탑)
    const R = b.R, W = b.W = s.W || rr(R, 16, 22), D = b.D = s.D || rr(R, 14, 18), n = s.floors || ri(R, 15, 25);
    const PW = W + 6, PD = D + 6, ph = 4.5, top = ph + n * FH;
    b.skin = { wall: pick(R, ['alu_panel', 'stone', 'concrete', 'vert_tile']), shop: pick(R, ['dark_granite', 'concrete']), zinc: 'zinc', sign: 'sign_band', deck: 'deck_green' };
    b.deckTop = top; b.floorsText = '상가 1층 + ' + n + '층';
    if (b.far) shopFit(b, ph);
    const S = b.prism('shop', -PW / 2, PW / 2, -PD / 2, PD / 2, 0, ph, { topPart: 'deck' });
    b.cellBox(-W / 2, W / 2, -D / 2, D / 2, ph, top, { fy0: ph, fh: FH, floors: n, all: { bay: 2.6, rect: RECT.tel, living: 0.35 } });
    if (b.far) return;
    for (const f of [S.front, S.right, S.left]) b.windows(f, bayCols(f.len, 5, 4.2, 3.2, 0.2, -1), 0, 1, ph, { group: 2 });
    b.prism('sign', -PW / 2 + 1, PW / 2 - 1, PD / 2, PD / 2 + 0.2, 3.55, 4.3, { skip: { back: true } });
    b.prism('zinc', -W / 2 + 0.8, W / 2 - 0.8, -D / 2 + 0.8, D / 2 - 0.8, top, top + 3.5);
    b.contact(-PW / 2, PW / 2, -PD / 2, PD / 2, 1.5);
  };

  /* 창 그림 벽 셰이더 — 낮: 유리 · 커튼 / 밤: 칸마다 불빛 (litVillaGlass와 같은 공식). 멀면 칸을 평균 내 물결무늬 없음.
     MeshStandardMaterial · MeshBasicMaterial 둘 다 됨. U = { night: {value}, lit: {value} } (앱의 U를 그대로) */
  function litCellFacade(mat, U) {
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uNight = U.night;
      sh.uniforms.uLit = U.lit;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aCell; attribute vec4 aRect, aInfo; varying vec2 vCell; varying vec4 vRect, vInfo; varying vec3 vCfWPos, vCfWNorm;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCell=aCell; vRect=aRect; vInfo=aInfo; vCfWPos=(modelMatrix*vec4(transformed,1.0)).xyz; vCfWNorm=normalize(mat3(modelMatrix)*normal);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNight,uLit; varying vec2 vCell; varying vec4 vRect, vInfo; varying vec3 vCfWPos, vCfWNorm;\nfloat h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }')
        .replace('#include <map_fragment>', [
          '#include <map_fragment>',
          'vec2 cId=floor(vCell), cF=fract(vCell);',
          'float cOk=step(0.,vCell.x)*step(vCell.x,vInfo.x-.001)*step(0.,vCell.y)*step(vCell.y,vInfo.y-.001);',
          'float cFar=smoothstep(.18,.5,max(fwidth(vCell.x),fwidth(vCell.y)));',
          'float cIn=step(vRect.x,cF.x)*step(cF.x,vRect.z)*step(vRect.y,cF.y)*step(cF.y,vRect.w);',
          'float cG=cOk*mix(cIn,(vRect.z-vRect.x)*(vRect.w-vRect.y),cFar);',
          'float cFid=mod(floor(vInfo.z+.5),251.);',
          'vec2 cCell=cId+vec2(cFid*13.17,cFid*5.31);',
          'float cR1=h1(cCell),cR2=h1(cCell+31.7),cR3=h1(cCell+71.3);',
          'vec2 cW=clamp(vec2((cF.x-vRect.x)/max(.01,vRect.z-vRect.x),(cF.y-vRect.y)/max(.01,vRect.w-vRect.y)),0.,1.);',
          'float cCu=mix(cW.x,1.-cW.x,step(.5,cR3));',
          'float cCm=mix(step(cCu,smoothstep(.22,.92,cR1)*1.03-.015),.4,cFar);',
          'vec3 cCurt=mix(vec3(.78,.75,.70),vec3(.60,.63,.66),cR2);',
          '// 중경 경량 인테리어 매핑(천장·바닥·뒷벽 깊이 시차)',
          'vec3 cfN=normalize(vCfWNorm); vec3 cfU=normalize(cross(vec3(0.,1.,0.),cfN)+vec3(1e-4,0.,0.));',
          'vec3 cfV=normalize(vCfWPos-cameraPosition);',
          'vec3 cfRd=vec3(dot(cfV,cfU),cfV.y,max(.18,abs(dot(cfV,-cfN))));',
          'vec3 cfRo=vec3(cW*2.-1.,0.);',
          'float cfTz=1.5/cfRd.z, cfTy=((cfRd.y>=0.?1.:-1.)-cfRo.y)/(abs(cfRd.y)<1e-4?1e-4:cfRd.y);',
          'float cfTx=((cfRd.x>=0.?1.:-1.)-cfRo.x)/(abs(cfRd.x)<1e-4?1e-4:cfRd.x);',
          'float cfTm=min(cfTz,min(cfTx,cfTy)); vec3 cfHit=cfRo+cfRd*cfTm;',
          'float cfCeil=step(.96,cfHit.y), cfFlr=step(cfHit.y,-.96), cfZn=clamp(cfHit.z/1.5,0.,1.);',
          'vec3 cfRoom=mix(mix(vec3(.24,.23,.21),vec3(.30,.29,.27),cfCeil),vec3(.16,.13,.10),cfFlr)*mix(1.,.55,cfZn);',
          'diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(cfRoom,vec3(.11,.14,.18),cFar),cCurt*.85,cCm*.86),cG);'
        ].join('\n'))
        .replace('#include <metalnessmap_fragment>', [
          '#include <metalnessmap_fragment>',
          '{ float clearG=1.-cCm*.86;',
          '  roughnessFactor=mix(roughnessFactor,mix(.86,.05,clearG),cG); metalnessFactor=mix(metalnessFactor,mix(0.,.65,clearG),cG);',
          '  vec2 home=vec2(floor(cId.x/2.)+cFid*3.1,cId.y);',
          '  float rh=h1(home+5.3),rh2=h1(home+47.1),living=step(h1(cCell+3.3),vInfo.w);',
          '  float on=mix(step(1.-uLit*2.15,rh)*step(mix(.44,.20,living),h1(cCell+11.9)),.5,cFar);',
          '  vec3 lampC=mix(vec3(1.,.74,.46),vec3(.86,.93,1.),step(.45,rh2));',
          '  float cfLamp=cfCeil*(1.-smoothstep(.22,.36,length(vec2(cfHit.x,(cfZn-.45)*1.4))))*1.8;',
          '  float fall=mix(.52,1.15,1.-cfZn*0.55)+cfLamp;',
          '  vec3 e=lampC*mix((.35+.65*cR2)*fall,.55,cFar); e=mix(e,e*cCurt*.78,cCm);',
          '  totalEmissiveRadiance+=cG*on*uNight*e; }'
        ].join('\n'));
    };
    mat.customProgramCacheKey = () => 'litCellFacadeIM' + (mat.isMeshStandardMaterial ? 'S' : 'B');
    return mat;
  }

  const MID_KINDS = {
    gableHouse: { ko: '박공 단독주택',         zone: 'town', build: MID.gableHouse },
    dasedae:    { ko: '다세대 빌라',           zone: 'town', build: MID.dasedae },
    shopHouse:  { ko: '상가주택',              zone: 'town', build: MID.shopHouse },
    villaP:     { ko: '필로티 빌라',           zone: 'town', build: MID.villaP },
    aptSlab:    { ko: '판상형 아파트',         zone: 'city', build: MID.aptSlab },
    aptTower:   { ko: '타워형 고층 아파트',    zone: 'city', build: MID.aptTower },
    oldApt:     { ko: '구축 저층 아파트',      zone: 'city', build: MID.oldApt },
    office:     { ko: '상가 빌딩',             zone: 'city', build: MID.office },
    school:     { ko: '학교',                  zone: 'city', build: MID.school },
    officetel:  { ko: '주상복합 · 오피스텔',   zone: 'city', build: MID.officetel },
  };
  /* 중·원경 건물 한 채. spec: { W, D, floors, units(아파트 세대 줄), roof, seed, far, skin } */
  function buildMidBuilding(kind, spec) {
    spec = spec || {};
    const meta = MID_KINDS[kind] || MID_KINDS.dasedae;
    const b = new MidB(kind, meta.ko, spec.seed != null ? spec.seed : 1, spec.far);
    meta.build(b, spec);
    if (spec.skin) Object.assign(b.skin, spec.skin);
    return b.finish();
  }

  return { FH, T, SHOP_H, PARTS, DEF, SKINS, RECT, NEAR_TYPES, MID_KINDS, buildNearVilla, buildMidBuilding, litCellFacade, boxUV, countTris };
})(THREE);
/* ▲▲▲ 합칠 부분 끝 ▲▲▲ ════════════════════════════════════════════════ */

    // [4단계] 아파트 정면·측면·저층부 화강석 기단에 나노바나나3 실사 외벽 연결 (기존 밤 불빛·커튼 그대로 유지)
    (function bindStage4AptMats() {
      var awSet = getWallTexSet('apt_wall', 6.0, 6.0);
      var abSet = getWallTexSet('apt_base', 3.6, 2.4);
      var awSide = getWallTexSet('apt_wall', 5.2, 5.2);
      facadeMat.normalMap = awSet.normalMap;
      facadeMat.normalScale.set(0.24, 0.24);
      facadeMat.needsUpdate = true;

      sideMat.map = awSide.map;
      sideMat.normalMap = awSide.normalMap;
      sideMat.normalScale.set(0.32, 0.32);
      sideMat.color.setHex(0xebe9e3);
      sideMat.roughness = 0.90;
      applyWallWeathering(sideMat, 0.95);
      sideMat.needsUpdate = true;

      crownMat.map = awSide.map;
      crownMat.normalMap = awSide.normalMap;
      crownMat.normalScale.set(0.26, 0.26);
      crownMat.color.setHex(0xe2dfd8);
      crownMat.needsUpdate = true;

      stoneMat.map = abSet.map;
      stoneMat.normalMap = abSet.normalMap;
      stoneMat.normalScale.set(0.55, 0.55);
      stoneMat.color.setHex(0xd8d5ce);
      stoneMat.roughness = 0.84;
      applyWallWeathering(stoneMat, 1.0);
      stoneMat.needsUpdate = true;
    })();

    // [2·4단계 공용] 클로드 RedamBuildings 재질 공장 (buildApt · buildVilla · buildCity 공용 · 12종 실사 외벽 자동 연결)
    var RB = RedamBuildings;
    RB.SKINS.apt_paint.use  = 'apt_wall';  RB.SKINS.apt_paint.tint  = '#f5f3ee';
    RB.SKINS.apt_paint2.use = 'apt_wall';  RB.SKINS.apt_paint2.tint = '#ebe2cf';
    RB.SKINS.alu_panel.use  = 'apt_panel'; RB.SKINS.alu_panel.tint  = '#f4f6f8';
    RB.SKINS.dark_granite.use = 'apt_base'; RB.SKINS.dark_granite.tint = '#b5b2ab';
    var RB_MAT_CACHE = {};
    var RB_GLASS_MAT = null;
    var RB_RAILGLASS_MAT = null;
    var RB_NOCAST = { glass: 1, railglass: 1, paint: 1, dark: 1, contact: 1 };
    var RB_OCC_PARTS = { wall: 1, facade: 1, base: 1, zinc: 1, roof: 1, shop: 1 };
    var RB_ROUGH = { glass: 0.06, zinc: 0.46, metal: 0.40, tank: 0.42, railglass: 0.12, frame: 0.82, shop: 0.86, vert_tile: 0.80, stucco: 0.96, alu_panel: 0.52 };
    var RB_METAL = { zinc: 0.32, metal: 0.30, tank: 0.45, alu_panel: 0.28 };

    function rbMatFor(part, skin) {
      if (part === 'contact') return contactMat;
      if (part === 'glass') {
        if (!RB_GLASS_MAT) {
          RB_GLASS_MAT = trackMat(litVillaGlass(new THREE.MeshStandardMaterial({
            color: 0x56616c, roughness: 0.06, metalness: 0.7, envMapIntensity: 1.4
          })));
          RB_GLASS_MAT.userData.vbNoShadow = true;
        }
        return RB_GLASS_MAT;
      }
      if (part === 'railglass') {
        if (!RB_RAILGLASS_MAT) {
          RB_RAILGLASS_MAT = trackMat(new THREE.MeshStandardMaterial({
            color: 0xa8bcc6, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false
          }));
          RB_RAILGLASS_MAT.userData.vbNoShadow = true;
        }
        return RB_RAILGLASS_MAT;
      }
      var key = part + '|' + (skin || '');
      if (RB_MAT_CACHE[key]) return RB_MAT_CACHE[key];

      var sk = skin && RB.SKINS[skin];
      var baseKey = null;
      var tintHex = null;
      if (sk) {
        if (OUTSIDE_WALL_FILES[skin]) { baseKey = skin; tintHex = '#ffffff'; }
        else if (sk.use && OUTSIDE_WALL_FILES[sk.use]) { baseKey = sk.use; tintHex = sk.tint || '#ffffff'; }
      }
      var texSet = baseKey ? getWallTexSet(baseKey, sk.mx, sk.my, baseKey === 'shopfront') : null;
      var rough = (skin && RB_ROUGH[skin] != null) ? RB_ROUGH[skin]
        : (RB_ROUGH[part] != null ? RB_ROUGH[part] : (baseKey === 'shopfront' ? 0.38 : 0.92));
      var metal = (skin && RB_METAL[skin] != null) ? RB_METAL[skin]
        : ((RB_METAL[part] != null) ? RB_METAL[part] : (baseKey === 'shopfront' ? 0.18 : 0));

      var m = new THREE.MeshStandardMaterial({
        color: texSet ? tintHex : (sk ? sk.color : (RB.DEF[part] || '#888888')),
        roughness: rough,
        metalness: metal
      });
      if (texSet) {
        m.map = texSet.map;
        m.normalMap = texSet.normalMap;
        var nb = (part === 'facade') ? Math.min(0.42, texSet.bump) : texSet.bump;
        m.normalScale.set(nb, nb);
      }
      if (part === 'facade') RB.litCellFacade(m, U);
      if (part === 'wall' || part === 'base' || part === 'facade' || part === 'shop') {
        applyWallWeathering(m, part === 'base' ? 1.05 : 0.85);
      }
      if (RB_NOCAST[part]) m.userData.vbNoShadow = true;
      if (RB_OCC_PARTS[part]) m.userData.vbOcc = true;
      trackMat(m);
      RB_MAT_CACHE[key] = m;
      return m;
    }

    function rbEmitToBatch(b, res, x, z, rotDeg) {
      b.at(x, 0, z, rotDeg || 0);
      var parts = Object.keys(res.geos);
      for (var pi = 0; pi < parts.length; pi++) {
        var part = parts[pi], list = res.geos[part];
        var mat = rbMatFor(part, res.skin[part]);
        for (var gi = 0; gi < list.length; gi++) b.add(mat, list[gi]);
      }
    }
    function rbFinishBatch(b, isNear) {
      var ms = b.flush(!!isNear);
      for (var mi = 0; mi < ms.length; mi++) {
        var vm = ms[mi];
        if (vm.material === contactMat) {
          vm.castShadow = false; vm.receiveShadow = false; vm.renderOrder = 2;
          continue;
        }
        if (!isNear || (vm.material && vm.material.userData.vbNoShadow)) vm.castShadow = false;
        if (vm.material && vm.material.userData.vbOcc) SET.userData.occ.push(vm);
      }
      return ms;
    }




    function blocked(x, z, m) {
      var i, p;
      for (i = 0; i < PATHS.length; i++) {
        p = PATHS[i];
        if (x > p[0] - m && x < p[1] + m && z > p[2] - m && z < p[3] + m) return true;
      }
      for (i = 0; i < PTS.length; i++) {
        p = PTS[i];
        if (Math.hypot(x - p[0], z - p[1]) < p[2] + m) return true;
      }
      return false;
    }
    function pickDiverseKey(k, x, z) {
      var pn = (SET && SET.userData && SET.userData.presetName) || 'apt';
      var isLow = (k === 'a' || k === 'b' || k === 'p');
      var u = k.toUpperCase();
      var h = Math.abs(Math.sin(x * 12.9898 + z * 78.233 + (u.charCodeAt(0) * 3.17)) * 43758.5453) % 1;
      var out = u;
      if (u === 'A') {
        if (pn === 'mount') out = h < 0.52 ? 'A' : (h < 0.84 ? 'M' : 'CH');
        else if (pn === 'villa') out = h < 0.45 ? 'A' : (h < 0.78 ? 'M' : 'CH');
        else if (pn === 'city') out = h < 0.55 ? 'A' : (h < 0.80 ? 'M' : 'PL');
        else out = h < 0.50 ? 'A' : (h < 0.78 ? 'M' : 'CH');
      } else if (u === 'B') {
        if (pn === 'mount') out = h < 0.55 ? 'M' : 'A';
        else if (pn === 'city') out = h < 0.58 ? 'B' : 'PL';
        else out = h < 0.62 ? 'B' : (h < 0.86 ? 'PL' : 'M');
      } else if (u === 'P') {
        if (pn === 'mount') out = h < 0.52 ? 'P' : 'C';
        else out = h < 0.62 ? 'P' : 'C';
      }
      return isLow ? out.toLowerCase() : out;
    }
    function put(k, x, z, s, y) {
      var dk = pickDiverseKey(k, x, z);
      if (!T[dk]) dk = k;
      T[dk].push({ x: x, y: y == null ? 0 : y, z: z, s: s == null ? lerp(0.84, 1.16, R()) : s, ry: R() * 6.283 });
    }
    function scatter(k, n, x0, x1, z0, z1, m, gap) {
      var tries = 0;
      while (n > 0 && tries++ < 4000) {
        var x = lerp(x0, x1, R()), z = lerp(z0, z1, R());
        if (blocked(x, z, m)) continue;
        var near = false, allT = T.A.concat(T.B, T.P, T.M, T.C, T.PL, T.CH);
        for (var i = 0; i < allT.length; i++) if (Math.hypot(allT[i].x - x, allT[i].z - z) < gap) { near = true; break; }
        if (near) continue;
        put(k, x, z); n--;
      }
    }
    function plant(o) {
      o = o || {};
      var shadow = o.shadow !== false, contact = o.contact !== false;
      // [기법 #278] 코앞(0~28m, 관목 0~16m)만 풀 3D 입체 나무, 28m 밖과 기존 3장 판은 전부 옥타헤드럴 임포스터(삼각형 2개)!
      var NEAR_DIST = 28;
      var IMP_SHADOW_DIST = 58;
      var keys = Object.keys(T), ki, k, arr, entry, sp, i, t;
      if (SET.userData.nearTreeCount == null) SET.userData.nearTreeCount = 0;
      if (SET.userData.impTreeCount == null) SET.userData.impTreeCount = 0;

      var buckets = {};
      for (ki = 0; ki < keys.length; ki++) buckets[keys[ki]] = [];
      for (ki = 0; ki < keys.length; ki++) {
        k = keys[ki]; arr = T[k];
        if (!arr.length) continue;
        entry = SPEC[k];
        for (i = 0; i < arr.length; i++) {
          t = arr[i];
          var tk = k;
          if (tk === 'a' || tk === 'b' || tk === 'p') {
            var dk = pickDiverseKey(tk, t.x, t.z);
            if (buckets[dk]) tk = dk;
          }
          var en = SPEC[tk];
          var dist = Math.hypot(t.x, t.z);
          var cutDist = (tk === 'S') ? 16 : NEAR_DIST;
          if (en.isNear && en.sp.mid && (dist > cutDist || t.z > 6 || !shadow)) {
            tk = en.sp.mid;
          }
          t._dist = dist;
          buckets[tk].push(t);
        }
      }

      var tCol = new THREE.Color();
      var allContact = [];
      for (ki = 0; ki < keys.length; ki++) {
        k = keys[ki]; arr = buckets[k];
        if (!arr.length) continue;
        entry = SPEC[k]; sp = entry.sp;
        if (entry.isNear) {
          var nVar = sp.v.length;
          var vBuckets = [];
          for (var vi0 = 0; vi0 < nVar; vi0++) vBuckets.push([]);
          for (i = 0; i < arr.length; i++) vBuckets[i % nVar].push(arr[i]);
          var lMat = entry.overrideLeaf
            ? (LEAFM[k] || (LEAFM[k] = leafMat(entry.overrideLeaf)))
            : sp.leafMat;
          for (var vi = 0; vi < nVar; vi++) {
            var vb = vBuckets[vi];
            if (!vb.length) continue;
            var tv = sp.v[vi];
            var imW = new THREE.InstancedMesh(tv.wood, sp.woodMat, vb.length);
            var imL = new THREE.InstancedMesh(tv.leaf, lMat, vb.length);
            for (i = 0; i < vb.length; i++) {
              t = vb[i];
              var sy = t.s * lerp(0.92, 1.08, R());
              dummy.position.set(t.x, t.y, t.z);
              dummy.rotation.set(lerp(-0.03, 0.03, R()), t.ry, lerp(-0.03, 0.03, R()));
              dummy.scale.set(t.s, sy, t.s);
              dummy.updateMatrix();
              imW.setMatrixAt(i, dummy.matrix);
              imL.setMatrixAt(i, dummy.matrix);
              if (!entry.overrideLeaf) {
                var warm = (k === 'B' || k === 'M') ? lerp(0.95, 1.06, R()) : lerp(0.90, 1.03, R());
                tCol.setRGB(warm * lerp(0.93, 1.03, R()), lerp(0.93, 1.05, R()), lerp(0.88, 1.01, R()));
                imL.setColorAt(i, tCol);
              }
            }
            imW.castShadow = shadow; imW.receiveShadow = true; imW.frustumCulled = false;
            imL.castShadow = shadow; imL.receiveShadow = true; imL.frustumCulled = false;
            if (!entry.overrideLeaf) imL.customDepthMaterial = sp.depthMat;
            SET.add(imW, imL);
          }
          SET.userData.treeCount += arr.length;
          SET.userData.nearTreeCount += arr.length;
        } else {
          // 20~56m 임포스터(그림자 드리움) / 56m 밖 임포스터(그림자 끔) 분리
          var impSh = [], impNo = [];
          for (i = 0; i < arr.length; i++) {
            t = arr[i];
            if (shadow && t._dist <= IMP_SHADOW_DIST && t.z <= 8) impSh.push(t);
            else impNo.push(t);
          }
          var impGroups = [{ list: impSh, cast: true }, { list: impNo, cast: false }];
          for (var gi = 0; gi < 2; gi++) {
            var glist = impGroups[gi].list;
            if (!glist.length) continue;
            var imB = new THREE.InstancedMesh(sp.boardGeo, sp.boardMat, glist.length);
            for (i = 0; i < glist.length; i++) {
              t = glist[i];
              dummy.position.set(t.x, t.y, t.z);
              dummy.rotation.set(0, t.ry, 0);
              dummy.scale.set(t.s, t.s * lerp(0.92, 1.08, R()), t.s);
              dummy.updateMatrix();
              imB.setMatrixAt(i, dummy.matrix);
              var bw = lerp(0.92, 1.06, R());
              tCol.setRGB(bw, lerp(0.93, 1.05, R()), lerp(0.90, 1.02, R()));
              imB.setColorAt(i, tCol);
            }
            imB.castShadow = impGroups[gi].cast;
            if (impGroups[gi].cast && sp.impDepthMat) imB.customDepthMaterial = sp.impDepthMat;
            imB.receiveShadow = true;
            imB.frustumCulled = false;
            SET.add(imB);
          }
          SET.userData.treeCount += arr.length;
          SET.userData.impTreeCount += arr.length;
        }
        if (contact) {
          for (i = 0; i < arr.length; i++) {
            t = arr[i];
            allContact.push([t.x, t.z, entry.r * t.s * (k === 'S' || k === 'F' ? 2.2 : 1.75), t.y]);
          }
        }
      }
      if (contact && allContact.length) {
        var cim = new THREE.InstancedMesh(contactGeo, contactMat, allContact.length);
        for (i = 0; i < allContact.length; i++) {
          dummy.position.set(allContact[i][0], allContact[i][3] + 0.05, allContact[i][1]); dummy.rotation.set(0, 0, 0);
          dummy.scale.set(allContact[i][2], 1, allContact[i][2]); dummy.updateMatrix(); cim.setMatrixAt(i, dummy.matrix);
        }
        cim.frustumCulled = false; cim.renderOrder = 2; SET.add(cim);
      }
      for (ki = 0; ki < keys.length; ki++) T[keys[ki]].length = 0;
    }

    // 같은 재료끼리 한 덩어리로 묶어 그리기(423번)
    function batch() {
      var bins = new Map(), m4 = new THREE.Matrix4(), o = new THREE.Object3D();
      return {
        at: function (x, y, z, rot) {
          o.position.set(x, y, z); o.rotation.set(0, (rot || 0) * D2R, 0); o.updateMatrix();
          m4.copy(o.matrix); return this;
        },
        add: function (mat, geo, px, py, pz) {
          if (px || py || pz) geo.translate(px || 0, py || 0, pz || 0);
          geo.applyMatrix4(m4);
          var arr = bins.get(mat);
          if (!arr) { arr = []; bins.set(mat, arr); }
          arr.push(geo);
          return this;
        },
        box: function (mat, w, h, d, px, py, pz) {
          return this.add(mat, new THREE.BoxGeometry(w, h, d), px, py, pz);
        },
        flush: function (shadow) {
          shadow = shadow !== false;
          var made = [];
          bins.forEach(function (gs, mat) {
            var mg = trackGeo(mergeGeos(THREE, gs, false));
            for (var i = 0; i < gs.length; i++) gs[i].dispose();
            var m = new THREE.Mesh(mg, mat);
            m.castShadow = shadow; m.receiveShadow = true;
            SET.add(m); made.push(m);
          });
          bins.clear();
          return made;
        }
      };
    }

    // 벽 면만 있는 덩어리(앞·뒤 또는 양옆) (423번)
    function wallsGeo(w, d, y0, y1, faces, uu, vv, seed) {
      var hw = w / 2, hd = d / 2;
      var C = [
        [-hw,  hd,  hw,  hd,  0, 0,  1],
        [ hw, -hd, -hw, -hd,  0, 0, -1],
        [ hw,  hd,  hw, -hd,  1, 0,  0],
        [-hw, -hd, -hw,  hd, -1, 0,  0]
      ];
      var P = [], N = [], UV = [], I = [], SD = [];
      for (var k = 0; k < faces.length; k++) {
        var q = C[faces[k]];
        P.push(q[0], y0, q[1], q[2], y0, q[3], q[2], y1, q[3], q[0], y1, q[1]);
        for (var j = 0; j < 4; j++) { N.push(q[4], q[5], q[6]); SD.push(seed); }
        UV.push(0, 0, uu, 0, uu, vv, 0, vv);
        I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      g.setAttribute('aSeed', new THREE.Float32BufferAttribute(SD, 1));
      g.setIndex(I);
      return g;
    }

    // 우리 동 그림자 덩어리(화면엔 보이지 않고 그림자만)
    function ourBlock(w, h, d) {
      var m = new THREE.Mesh(ourBldGeo, ourBldMat);
      m.scale.set(w, h, d);
      m.position.set(0, h / 2, d / 2 + 0.02);
      m.castShadow = true;
      SET.add(m);
      SET.userData.ourBld = m;
      SET.userData.ourDim = [w, h, d];
      return m;
    }

    // 가로등: 기둥(선택) + 머리 + 밤 불빛 웅덩이 (423번)
    function lampsAt(L, h, pool, pole) {
      if (!L.length) return;
      h = h == null ? 4 : h; pool = pool == null ? 13 : pool; pole = pole !== false;
      var headG = trackGeo(new THREE.SphereGeometry(0.17, 10, 8).translate(0, h + 0.05, 0));
      var head = new THREE.InstancedMesh(headG, lampHead, L.length);
      var pg = trackGeo(new THREE.PlaneGeometry(pool, pool)); pg.rotateX(-Math.PI / 2);
      var pl = new THREE.InstancedMesh(pg, poolMat, L.length);
      var ms = [head, pl], po = null;
      if (pole) {
        var poleG = trackGeo(new THREE.CylinderGeometry(0.05, 0.07, h, 6).translate(0, h / 2, 0));
        po = new THREE.InstancedMesh(poleG, poleMat, L.length);
        po.castShadow = true; ms.push(po);
      }
      for (var i = 0; i < L.length; i++) {
        var x = L[i][0], z = L[i][1], y = L[i][2] == null ? 0 : L[i][2];
        dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        head.setMatrixAt(i, dummy.matrix); if (po) po.setMatrixAt(i, dummy.matrix);
        dummy.position.y = y + 0.07; dummy.updateMatrix(); pl.setMatrixAt(i, dummy.matrix);
      }
      pl.renderOrder = 3;
      for (var mi = 0; mi < ms.length; mi++) { ms[mi].frustumCulled = false; SET.add(ms[mi]); }
    }

    // 밤 불빛 점
    function lightDots(pp, pc) {
      if (!pp.length) return;
      var pg = trackGeo(new THREE.BufferGeometry());
      pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
      pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
      var pts = new THREE.Points(pg, townPts);
      pts.frustumCulled = false; pts.renderOrder = 4; SET.add(pts);
    }

    // 먼 동네 — 창 줄 그림을 씌운 낮은 건물 + 밤 불빛 점 (423번)
    var lowT = null;
    function lowTex() {
      return lowT || (lowT = tex(128, 96, function (g, W, H) {
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(40,40,44,.16)';
        for (var j = 1; j < 3; j++) g.fillRect(0, j * 32 - 1, W, 1.5);
        for (j = 0; j < 3; j++) for (var i = 0; i < 4; i++) {
          g.fillStyle = '#737d88'; g.fillRect(i * 32 + 7, j * 32 + 8, 18, 14);
          g.fillStyle = '#e6e3dc'; g.fillRect(i * 32 + 15.5, j * 32 + 8, 1, 14);
        }
      }, { repeat: false }));
    }
    var lowBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    function townBoxes(skip, x0, x1, z0, z1, randFn) {
      var rf = randFn || R;
      var L = [], WALL = [0xcfc8bb, 0xb9b2a6, 0xd8d2c8, 0xa89888, 0xc2b6a4, 0x9d938a], ROOF = [0x5f8a62, 0x6a9370, 0x57805c, 0x8c8f90, 0x777a7c, 0x9a6a5a];
      for (var gx = x0; gx <= x1; gx += 27) for (var gz = z0; gz <= z1; gz += 24) {
        var x = gx + lerp(-4, 4, rf()), z = gz + lerp(-4, 4, rf());
        if (skip(x, z) || rf() < 0.12) continue;
        L.push([x, z, lerp(11, 21, rf()), lerp(9, 17, rf()), lerp(6, 16, rf()), Math.floor(rf() * 6), Math.floor(rf() * (rf() < 0.55 ? 3 : 6))]);
      }
      if (!L.length) return;
      var body = new THREE.InstancedMesh(lowBoxGeo, trackMat(new THREE.MeshStandardMaterial({ roughness: 0.92, map: lowTex() })), L.length);
      var roof = new THREE.InstancedMesh(lowBoxGeo, trackMat(new THREE.MeshStandardMaterial({ roughness: 0.92 })), L.length);
      var col = new THREE.Color(), d2 = new THREE.Object3D(), pp = [], pc = [];
      for (var i = 0; i < L.length; i++) {
        var q = L[i];
        d2.position.set(q[0], 0, q[1]); d2.scale.set(q[2], q[4], q[3]); d2.updateMatrix();
        body.setMatrixAt(i, d2.matrix); body.setColorAt(i, col.setHex(WALL[q[5]]));
        d2.position.set(q[0], q[4], q[1]); d2.scale.set(q[2] + 0.4, 0.35, q[3] + 0.4); d2.updateMatrix();
        roof.setMatrixAt(i, d2.matrix); roof.setColorAt(i, col.setHex(ROOF[q[6]]));
        for (var k = 0; k < 5; k++) if (rf() < 0.6) {
          pp.push(q[0] + lerp(-q[2], q[2], rf()) * 0.5, lerp(1.5, q[4], rf()), q[1] + lerp(-q[3], q[3], rf()) * 0.5);
          var c0 = rf() < 0.5; pc.push(1, c0 ? 0.93 : 0.74, c0 ? 0.86 : 0.46);
        }
      }
      body.castShadow = roof.castShadow = false; body.receiveShadow = roof.receiveShadow = true;
      body.frustumCulled = roof.frustumCulled = false;
      SET.add(body, roof);
      lightDots(pp, pc);
    }

    // 산 — 능선·골짜기 땅 높낮이 판 + 숲 덮개 재료 + 해 방향·날씨 연동 골짜기 그늘 (423번)
    var canopyTex = null;
    function canopy() {
      if (canopyTex) return canopyTex;
      var N = 256, r = rng(91), hgt = new Float32Array(N * N), hue = new Float32Array(N * N);
      for (var i = 0; i < 420; i++) {
        var bx = Math.floor(r() * N), by = Math.floor(r() * N), br = 6 + r() * 9, top = 0.55 + 0.45 * r(), hu = r(), R2 = Math.ceil(br);
        for (var dy = -R2; dy <= R2; dy++) for (var dx = -R2; dx <= R2; dx++) {
          var q = (dx * dx + dy * dy) / (br * br); if (q >= 1) continue;
          var k = (((by + dy) % N + N) % N) * N + (((bx + dx) % N + N) % N), v = Math.sqrt(1 - q) * top;
          if (v > hgt[k]) { hgt[k] = v; hue[k] = hu; }
        }
      }
      var map = tex(N, N, function (g) {
        var im = g.createImageData(N, N), c = new THREE.Color();
        for (var k = 0; k < N * N; k++) {
          var h = hgt[k];
          c.setHSL(lerp(0.22, 0.33, hue[k]), lerp(0.3, 0.46, (hue[k] * 7) % 1), lerp(0.13, 0.31, h) * lerp(0.85, 1.12, (hue[k] * 3) % 1));
          im.data[k * 4] = c.r * 255; im.data[k * 4 + 1] = c.g * 255; im.data[k * 4 + 2] = c.b * 255; im.data[k * 4 + 3] = 255;
        }
        g.putImageData(im, 0, 0);
      });
      var nrm = tex(N, N, function (g) {
        var im = g.createImageData(N, N);
        function at(x, y) { return hgt[((y + N) % N) * N + ((x + N) % N)]; }
        for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
          var nx = -(at(x + 1, y) - at(x - 1, y)) * 2.2, ny = (at(x, y + 1) - at(x, y - 1)) * 2.2, l = Math.hypot(nx, ny, 1), k = (y * N + x) * 4;
          im.data[k] = (nx / l * 0.5 + 0.5) * 255; im.data[k + 1] = (ny / l * 0.5 + 0.5) * 255; im.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[k + 3] = 255;
        }
        g.putImageData(im, 0, 0);
      }, { srgb: false });
      canopyTex = { map: map, nrm: nrm };
      return canopyTex;
    }

    var SUN_REBAKE_COS = Math.cos(3 * D2R);      // 해가 3° 넘게 움직였을 때만 골짜기 그늘 재계산(부드러운 시간 흐름 60fps 유지)
    function mountain(H, o) {
      var r0 = o.r0, r1 = o.r1, rings = o.rings, segs = o.segs;
      var a0 = o.a0 == null ? -Math.PI : o.a0, a1 = o.a1 == null ? Math.PI : o.a1;
      var tile = o.tile == null ? 40 : o.tile, rock = o.rock == null ? 0.75 : o.rock;
      var P = [], UV = [], C = [], I = [], hs = [], nc = mkNoise(5), nk = mkNoise(6), W = segs + 1, i, j, k;
      for (i = 0; i <= rings; i++) {
        var r = r0 * Math.pow(r1 / r0, i / rings);
        for (j = 0; j <= segs; j++) {
          var a = a0 + (a1 - a0) * j / segs, x = Math.sin(a) * r, z = -Math.cos(a) * r, h = H(x, z);
          P.push(x, h, z); UV.push(x / tile, z / tile); hs.push(h);
          var c = lerp(0.74, 1.12, nc(x / 190, z / 190)), pine = sstep(0.56, 0.68, nk(x / 260 + 3, z / 260));
          C.push(c * lerp(0.97, 0.74, pine), c * lerp(1, 0.84, pine), c * lerp(0.93, 0.86, pine));
        }
      }
      for (i = 0; i < rings; i++) for (j = 0; j < segs; j++) {
        var ia = i * W + j, ib = ia + 1, ic = ia + W, id = ic + 1;
        if (hs[ia] <= 0 && hs[ib] <= 0 && hs[ic] <= 0 && hs[id] <= 0) continue;
        I.push(ia, ib, ic, ib, id, ic);
      }
      var g = trackGeo(new THREE.BufferGeometry()), n = hs.length;
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.setIndex(I); g.computeVertexNormals();
      var nr = g.attributes.normal, rk = new Float32Array(n), sun = new Float32Array(n); sun.fill(1);
      for (k = 0; k < n; k++) rk[k] = rock * clamp((0.83 - nr.getY(k)) / 0.16, 0, 1) * sstep(30, 110, hs[k]);
      g.setAttribute('aRock', new THREE.BufferAttribute(rk, 1));
      var sunA = new THREE.BufferAttribute(sun, 1); sunA.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('aSun', sunA);
      var t = canopy(), shadeK = { value: 1 };
      var mat = trackMat(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nrm, normalScale: new THREE.Vector2(0.65, 0.65), vertexColors: true, roughness: 1 }));
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uMacro = { value: macroTex }; sh.uniforms.uShadeK = shadeK;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aRock,aSun; varying float vRock,vSun; varying vec2 vWXZ;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock=aRock; vSun=aSun; vWXZ=(modelMatrix*vec4(transformed,1.)).xz;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D uMacro; uniform float uShadeK; varying float vRock,vSun; varying vec2 vWXZ;')
          .replace('#include <color_fragment>', [
            '#include <color_fragment>',
            '{ float m1=texture2D(uMacro,vWXZ/330.).r, m2=texture2D(uMacro,vWXZ/83.+.37).r;',
            '  diffuseColor.rgb*=.76+.48*clamp((mix(m1,m2,.5)-.5)*3.+.5,0.,1.);',
            '  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.385,.35)*(.8+.4*m2),smoothstep(.4,.85,vRock+(m2-.5)*.4));',
            '  diffuseColor.rgb*=mix(vec3(1.),vec3(.36,.43,.54),(1.-vSun)*uShadeK); }'
          ].join('\n'));
      };
      mat.customProgramCacheKey = function () { return 'mountain'; };
      var m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; SET.add(m);

      // 골짜기 그늘 격자 (300×300)
      var GN = 300, GS = r1 * 2 / (GN - 1), grid = new Float32Array(GN * GN);
      for (j = 0; j < GN; j++) for (i = 0; i < GN; i++) grid[j * GN + i] = H(-r1 + i * GS, -r1 + j * GS);
      function gh(x, z) {
        var u = clamp((x + r1) / GS, 0, GN - 1.001), v = clamp((z + r1) / GS, 0, GN - 1.001);
        var gi = Math.floor(u), gj = Math.floor(v), ga = u - gi, gb = v - gj, gk = gj * GN + gi;
        return lerp(lerp(grid[gk], grid[gk + 1], ga), lerp(grid[gk + GN], grid[gk + GN + 1], ga), gb);
      }
      var STEP = [22, 48, 85, 130, 190, 265, 360, 480, 640, 850, 1120, 1450];
      var lastSun = new THREE.Vector3(), hasBaked = false;
      SET.userData.onSun.push(function (wxSun, force) {
        var el = Math.asin(clamp(sunDir.y, -1, 1)) / D2R;
        shadeK.value = sstep(-1, 10, el) * clamp(wxSun, 0, 1);      // 423번: 골짜기 그늘 세기는 해 세기(날씨)에 맞춤
        if (sunDir.y <= 0.005) return;
        if (hasBaked && !force && sunDir.dot(lastSun) >= SUN_REBAKE_COS) return;
        lastSun.copy(sunDir); hasBaked = true;
        var hl = Math.hypot(sunDir.x, sunDir.z) || 1e-6, dx = sunDir.x / hl, dz = sunDir.z / hl, tn = sunDir.y / hl;
        for (var vk = 0; vk < n; vk++) {
          var vx = P[vk * 3], vh = P[vk * 3 + 1], vz = P[vk * 3 + 2], mc = 9;
          for (var si = 0; si < STEP.length; si++) {
            var sd = STEP[si], sc = (vh + 4 + sd * tn - gh(vx + dx * sd, vz + dz * sd)) / sd;
            if (sc < mc) { mc = sc; if (sc < -0.06) break; }
          }
          sun[vk] = clamp(0.5 + mc * 11, 0, 1);
        }
        sunA.needsUpdate = true;
      });
      return m;
    }

    // 굽은 길 (423번)
    function ribbon(pts, w, mat, y) {
      y = y == null ? 0.035 : y;
      var vpts = [];
      for (var pi = 0; pi < pts.length; pi++) vpts.push(new THREE.Vector3(pts[pi][0], 0, pts[pi][1]));
      var cv = new THREE.CatmullRomCurve3(vpts), n = Math.ceil(cv.getLength() / 2), P = [], N = [], UV = [], I = [];
      for (var i = 0; i <= n; i++) {
        var p = cv.getPointAt(i / n), t = cv.getTangentAt(i / n), nx = -t.z, nz = t.x;
        P.push(p.x + nx * w / 2, y, p.z + nz * w / 2, p.x - nx * w / 2, y, p.z - nz * w / 2);
        N.push(0, 1, 0, 0, 1, 0);
        UV.push(0, i * 2 / w / 1.4, 1, i * 2 / w / 1.4);
        PTS.push([p.x, p.z, w / 2]);
        if (i < n) { var a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      var g = trackGeo(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      g.setIndex(I);
      var m = new THREE.Mesh(g, mat); m.receiveShadow = true; SET.add(m); return cv;
    }

    // 아파트 동 하나(아파트 세트 · 주택가 먼 아파트 공용)
    function buildingGeo(w, d, h, floors, seed) {
      var hw = w / 2, hd = d / 2, Uu = w / TW, V = floors, Us = d / 6.5;
      var P = [-hw, 0, hd, hw, 0, hd, hw, h, hd, -hw, h, hd, hw, 0, -hd, -hw, 0, -hd, -hw, h, -hd, hw, h, -hd,
        hw, 0, hd, hw, 0, -hd, hw, h, -hd, hw, h, hd, -hw, 0, -hd, -hw, 0, hd, -hw, h, hd, -hw, h, -hd];
      var N = [], UV = [], I = [], SD = [];
      var ns = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]];
      for (var q = 0; q < 4; q++) {
        var uu = q < 2 ? Uu : Us;
        for (var k = 0; k < 4; k++) { N.push(ns[q][0], ns[q][1], ns[q][2]); SD.push(seed); }
        UV.push(0, 0, uu, 0, uu, V, 0, V);
        I.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3);
      }
      var g = trackGeo(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      g.setAttribute('aSeed', new THREE.Float32BufferAttribute(SD, 1));
      g.setIndex(I); g.addGroup(0, 12, 0); g.addGroup(12, 12, 1);
      return g;
    }
    function addBuilding(spec, i) {
      var x = spec.x, z = spec.z, w = spec.w, d = spec.d || 13, f = spec.f, rot = spec.rot || 0, near = spec.near !== false;
      var h = f * FLOOR_H, grp = new THREE.Group();
      grp.position.set(x, 0, z); grp.rotation.y = rot * D2R;
      var body = new THREE.Mesh(buildingGeo(w, d, h, f, i + 1), [facadeMat, sideMat]);
      grp.add(body);
      var parts = [body];
      function addBox(bw, bh, bd, mat, px, py, pz) {
        var m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw, bh, bd)), mat);
        m.position.set(px, py, pz); grp.add(m); parts.push(m);
      }
      addBox(w + 0.5, 1.1, d + 0.5, crownMat, 0, h + 0.55, 0);
      addBox(7, 3.6, 6, crownMat, w * 0.22, h + 2.9, 0);
      addBox(4, 2.4, 4, crownMat, -w * 0.25, h + 2.3, 0.5);
      if (near) {
        var podG = trackGeo(new THREE.BoxGeometry(w + 0.3, 4.2, d + 0.3));
        RB.boxUV(podG, 0, 0);
        var podM = new THREE.Mesh(podG, stoneMat);
        podM.position.set(0, 2.1, 0); grp.add(podM); parts.push(podM);
      }
      if (f >= 22) {
        [-1, 1].forEach(function (sx) {
          var b = new THREE.Mesh(beaconGeo, beaconMat);
          b.position.set(w * 0.22 + sx * 3.2, h + 4.9, 0); grp.add(b);
        });
      }
      for (var pi = 0; pi < parts.length; pi++) { parts[pi].castShadow = near; parts[pi].receiveShadow = near; }
      SET.add(grp);
      SET.userData.occ.push(body);
      SET.userData.bldCount++;
    }

    // 먼 도로의 차(주택가 110m 밖 · 도시 230m 밖 — 가까운 차는 뺀다, 추후 블렌더 부품으로 교체)
    var carGeoCache = null;
    function carParts() {
      if (carGeoCache) return carGeoCache;
      function sh(pts) {
        var s = new THREE.Shape();
        for (var i = 0; i < pts.length; i++) { if (i) s.lineTo(pts[i][0], pts[i][1]); else s.moveTo(pts[i][0], pts[i][1]); }
        return s;
      }
      function ex(shape, depth, bv) {
        var g = new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 4 });
        g.translate(0, 0, -depth / 2); return g;
      }
      var body0 = ex(sh([[-2.2, 0.32], [2.15, 0.32], [2.24, 0.62], [2.12, 0.88], [1.05, 0.99], [-1.85, 0.99], [-2.24, 0.8], [-2.25, 0.5]]), 1.66, 0.06);
      var roof0 = new THREE.BoxGeometry(1.55, 0.06, 1.42).translate(-0.6, 1.48, 0).toNonIndexed();
      var glass = trackGeo(ex(sh([[-1.78, 0.98], [-1.42, 1.44], [0.2, 1.46], [0.98, 0.98]]), 1.44, 0.04));
      var wh = [], xs = [-1.38, 1.4], zs = [-0.8, 0.8];
      for (var xi = 0; xi < 2; xi++) for (var zi = 0; zi < 2; zi++) {
        wh.push(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 14).rotateX(Math.PI / 2).translate(xs[xi], 0.33, zs[zi]));
      }
      var body = trackGeo(mergeGeos(THREE, [body0, roof0], false));
      var wheels = trackGeo(mergeGeos(THREE, wh, false));
      body0.dispose(); roof0.dispose(); for (var wi2 = 0; wi2 < wh.length; wi2++) wh[wi2].dispose();
      carGeoCache = { body: body, glass: glass, wheels: wheels };
      return carGeoCache;
    }
    var carGlassMat = null, carWheelMat = null;
    function cars(L) {
      if (!L.length) return;
      var g = carParts(), COL = [0xecebe7, 0xecebe7, 0xecebe7, 0xc3c6c9, 0xc3c6c9, 0x6a6d72, 0x26272a, 0x38465c, 0x9a9c9e];
      if (!carGlassMat) carGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.08, metalness: 0.7 }));
      if (!carWheelMat) carWheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.9 }));
      var body = new THREE.InstancedMesh(g.body, trackMat(new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.1 })), L.length);
      var glass = new THREE.InstancedMesh(g.glass, carGlassMat, L.length);
      var wheels = new THREE.InstancedMesh(g.wheels, carWheelMat, L.length);
      var c = new THREE.Color();
      for (var i = 0; i < L.length; i++) {
        var q = L[i], s = q[3] == null ? 1 : q[3];
        dummy.position.set(q[0], 0, q[1]); dummy.rotation.set(0, q[2] * D2R, 0); dummy.scale.set(s, s, s); dummy.updateMatrix();
        body.setMatrixAt(i, dummy.matrix); glass.setMatrixAt(i, dummy.matrix); wheels.setMatrixAt(i, dummy.matrix);
        body.setColorAt(i, c.setHex(COL[Math.floor(R() * COL.length)]));
      }
      body.castShadow = body.receiveShadow = glass.castShadow = glass.receiveShadow = wheels.castShadow = wheels.receiveShadow = true;
      body.frustumCulled = glass.frustumCulled = wheels.frustumCulled = false;
      SET.add(body, glass, wheels);
    }

    // 산 · 도시가 같이 쓰는 앞마당(산책로 · 낮은 울타리 나무 · 뜰 나무)
    function frontYard() {
      slab(-170, 170, -18.6, -15.6, paveMat(110, 2));
      for (var x = -120; x <= 120; x += 1.25) if (!blocked(x, -14.4, 0.4)) put('S', x, -14.5 + R() * 0.3, lerp(0.85, 1.1, R()));
      var Y = [[-13, -7.5, 'A'], [-18.5, -10.5, 'B'], [-24, -6.8, 'P'], [-9.5, -11.2, 'P'], [11.5, -8, 'B'], [17, -11, 'A'], [23.5, -7, 'P'], [33, -10.5, 'A'], [-36, -10, 'B'], [-48, -7.5, 'A'], [46, -8, 'B']];
      for (var i = 0; i < Y.length; i++) put(Y[i][2], Y[i][0], Y[i][1]);
    }
    function clump(cx, cz, n, rad) {
      var t = 0;
      while (n > 0 && t++ < 400) {
        var a = R() * 6.283, d = Math.sqrt(R()) * rad, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        if (blocked(x, z, 2.2)) continue;
        var near = false, allT = T.A.concat(T.B, T.P, T.M, T.C, T.PL, T.CH);
        for (var i = 0; i < allT.length; i++) if (Math.hypot(allT[i].x - x, allT[i].z - z) < 4.6) { near = true; break; }
        if (near) continue;
        put(R() < 0.22 ? 'P' : R() < 0.55 ? 'A' : 'B', x, z); n--;
      }
    }
    function pickLite() { return R() < 0.2 ? 'p' : R() < 0.55 ? 'a' : 'b'; }

    /* ═════════ 세트 1 — 신축 아파트 단지 (420번 · 시험판 2·3차 그대로) ═════════ */
    var aptTownMeshes = [];
    function buildApt() {
      PATHS.length = 0; PTS.length = 0;
      var BLD = [
        { x: -34, z: -64, w: 50.4, f: 27 }, { x: 46, z: -72, w: 33.6, f: 23 },
        { x: -58, z: -152, w: 50.4, f: 29 }, { x: 8, z: -164, w: 33.6, f: 25 }, { x: 72, z: -148, w: 50.4, f: 27 },
        { x: -86, z: -26, w: 50.4, f: 25, rot: 90 }, { x: 92, z: -30, w: 33.6, f: 22, rot: 90 }, { x: 70, z: 36, w: 50.4, f: 24 }
      ];
      for (var bi = 0; bi < 26; bi++) {
        var ba = (-125 + 250 * R()) * D2R, br = lerp(230, 640, R());
        BLD.push({
          x: Math.sin(ba) * br, z: -Math.cos(ba) * br,
          w: R() < 0.5 ? 33.6 : 50.4, f: Math.round(lerp(15, 35, R())),
          rot: R() < 0.7 ? lerp(-8, 8, R()) : 90 + lerp(-8, 8, R()), near: false
        });
      }
      for (bi = 0; bi < BLD.length; bi++) addBuilding(BLD[bi], bi);
      ourBlock(50, 76, 13.2);

      // 땅 — 누런 자리 0(420번 · 2차 화면에서 실제로 보인 값 유지, 문서 #1009 2-1)
      addGround(-1300, 1300, -1300, 1300, townTex, 14, 0, 0);
      addGround(-114, 124, -104, 84, grassTex, 6, 0.012, 0);
      addGround(-112, 122, -206, -124, grassTex, 6, 0.012, 0);

      slab(-78, 82, -14.6, -11.4, paveMat(100, 2));
      slab(-78, 82, -49.6, -46.4, paveMat(100, 2));
      slab(-15.2, -12.8, -46.4, -14.6, paveMat(1.5, 20));
      slab(20.8, 23.2, -46.4, -14.6, paveMat(1.5, 20));
      slab(30, 33, -11.4, 46, paveMat(2, 36));
      slab(-40, -28, -36, -27, trackMat(new THREE.MeshStandardMaterial({ color: 0x9a6f58, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
      (function () {
        var g = trackGeo(new THREE.CircleGeometry(6.5, 40)); g.rotateX(-Math.PI / 2);
        var m = new THREE.Mesh(g, paveMat(8, 8, 0xe8e2d8)); m.position.set(4, 0.035, -30); m.receiveShadow = true; SET.add(m);
        PATHS.push([-2.5, 10.5, -36.5, -23.5]);
      })();

      var ROADS = [[0, -115, 1500, 14, 1], [-121, -150, 1500, 12, 0], [131, -150, 1500, 12, 0], [0, -214, 1500, 12, 1], [0, 92, 1500, 12, 1], [-330, -150, 1500, 10, 0], [345, -150, 1500, 10, 0], [0, -390, 1500, 10, 1]];
      for (var ri = 0; ri < ROADS.length; ri++) addRoad(ROADS[ri][0], ROADS[ri][1], ROADS[ri][2], ROADS[ri][3], ROADS[ri][4]);

      var tx;
      for (tx = -72; tx <= 78; tx += 8.5) {
        if (!blocked(tx, -9.6, 1.6)) put(Math.round(tx / 8.5) % 3 ? 'A' : 'B', tx + R(), -9.4 - R());
        if (!blocked(tx + 4, -17, 1.6)) put('A', tx + 4 + R(), -16.8 - R());
      }
      for (tx = -70; tx <= 78; tx += 7.5) if (!blocked(tx, -52.4, 1.4)) put(R() < 0.6 ? 'B' : 'A', tx + R(), -52.6 - R() * 1.5);
      [[-4, -23.5], [-1.5, -21.6], [13, -35], [15.2, -32.6], [11.5, -38], [-9, -6.6], [-11.6, -8], [9, -7], [26, -8.2], [-26, -22], [-24, -24.5]].forEach(function (q) { put('P', q[0], q[1], lerp(0.9, 1.15, R())); });
      scatter('A', 16, -72, 78, -21, -45, 2.4, 6); scatter('B', 12, -72, 78, -21, -45, 2.4, 6);
      scatter('A', 26, -110, 110, -78, -100, 2, 7); scatter('B', 20, -110, 110, -124, -146, 2, 7);
      scatter('A', 12, 36, 110, -8, 24, 2.4, 7); scatter('B', 8, 8, 28, 2, 40, 2.4, 7); scatter('A', 10, -110, -50, -8, 30, 2, 7);
      for (tx = -44; tx <= 60; tx += 1.25) {
        if (!blocked(tx, -10.9, 0.4)) put('S', tx, -10.7 + R() * 0.3, lerp(0.85, 1.1, R()));
        if (!blocked(tx, -15.1, 0.4)) put('S', tx, -15.3 - R() * 0.3, lerp(0.85, 1.1, R()));
      }
      for (var ti = 0; ti < 46; ti++) put('S', lerp(-30, 2, R()), lerp(-3.4, -6.4, R()), lerp(0.8, 1.4, R()));
      for (ti = 0; ti < 22; ti++) { var ta = ti / 22 * 6.283; put('S', 4 + Math.cos(ta) * 7.6, -30 + Math.sin(ta) * 7.6, 1); }

      var beds = [[-22, -22, 5, 2.6], [-50, -23, 4, 3], [38, -24, 5.5, 2.8], [54, -38, 4, 3], [-4, -41.5, 5, 2.4], [42, -41, 4.5, 2.6], [-60, -39, 4, 3], [64, -23, 4, 2.6], [15, -20, 3.4, 2.4], [-24, -41, 3.6, 2.6], [60, 6, 5, 3], [44, 26, 4, 3]];
      for (var bdi = 0; bdi < beds.length; bdi++) {
        var bd = beds[bdi], bm = new THREE.Mesh(bedGeo, mulchMat);
        bm.scale.set(bd[2], 1, bd[3]); bm.position.set(bd[0], 0.035, bd[1]); bm.receiveShadow = true; SET.add(bm);
        for (var fi = 0; fi < 11; fi++) {
          var fa = R() * 6.283, fd = Math.sqrt(R()) * 0.82;
          put(R() < 0.55 ? 'F' : 'S', bd[0] + Math.cos(fa) * fd * bd[2], bd[1] + Math.sin(fa) * fd * bd[3], lerp(0.6, 1.0, R()));
        }
      }

      // 뒤쪽(+Z) 벽 창 안전 보완(별도 시드로 앞·옆 구도는 2·3차와 100% 동일)
      var R2 = rng(20261210);
      var rearBld = [
        { x: -38, z: 128, w: 50.4, f: 24, near: false },
        { x: 26, z: 142, w: 33.6, f: 26, near: false }
      ];
      for (var rbi = 0; rbi < 8; rbi++) {
        var ra = (130 + 100 * R2()) * D2R, rr = lerp(240, 560, R2());
        rearBld.push({ x: Math.sin(ra) * rr, z: -Math.cos(ra) * rr, w: R2() < 0.5 ? 33.6 : 50.4, f: Math.round(lerp(16, 30, R2())), rot: lerp(-8, 8, R2()), near: false });
      }
      for (rbi = 0; rbi < rearBld.length; rbi++) addBuilding(rearBld[rbi], BLD.length + rbi);
      for (var rti = 0; rti < 14; rti++) {
        var rx2 = lerp(-76, 76, R2()), rz2 = lerp(34, 76, R2());
        if (!blocked(rx2, rz2, 2.2)) T[R2() < 0.5 ? 'A' : 'B'].push({ x: rx2, y: 0, z: rz2, s: lerp(0.88, 1.18, R2()), ry: R2() * 6.283 });
      }
      plant();


      // [4단계] 아파트 단지 주변 스카이라인 다양화 (타워형 고층 · 구축 5층 · 학교 · 상가빌딩 · 주상복합)
      (function addAptSkylineVariety() {
        var ab = batch();
        var items = [
          // 단지 뒤편 고층 타워형 아파트 (십자형 32~42층 · 판상형 사이로 우뚝 솟는 스카이라인)
          ['aptTower', -108, -225, 0,  { floors: 36, seed: 801 }],
          ['aptTower',  112, -230, 15, { floors: 39, seed: 802 }],
          ['aptTower',  -20, -278, 0,  { floors: 42, seed: 803 }],
          ['aptTower',   54, -340, 10, { floors: 35, seed: 804, far: true }],
          ['aptTower', -185, -315, 0,  { floors: 38, seed: 805, far: true }],
          ['aptTower',  175, -305, 0,  { floors: 34, seed: 806, far: true }],
          // 단지 옆 학교 (4층 · 가운데 계단탑) + 구축 저층 5층 아파트
          ['school',    182, -162, 0,  { floors: 4, seed: 811 }],
          ['oldApt',   -168, -148, 0,  { units: 5, roof: 'gable', seed: 812 }],
          ['oldApt',   -174, -184, 0,  { units: 5, roof: 'flat',  seed: 813 }],
          // 대로변 근린 상가빌딩 · 주상복합 오피스텔
          ['office',    -88, -242, 0,  { floors: 9, W: 24, seed: 821 }],
          ['officetel',  88, -248, 0,  { floors: 20, seed: 822 }],
          ['office',    -168,-248, 0,  { floors: 8, W: 22, seed: 823 }],
          ['officetel', 184, -244, 0,  { floors: 18, seed: 824 }]
        ];
        for (var ii = 0; ii < items.length; ii++) {
          var it = items[ii];
          var res = RB.buildMidBuilding(it[0], it[4]);
          rbEmitToBatch(ab, res, it[1], it[2], it[3]);
          SET.userData.bldCount++;
        }
        rbFinishBatch(ab, false);
      })();

      var L = [], lx, lz;
      for (lx = -68; lx <= 76; lx += 16) { L.push([lx, -11.1]); L.push([lx + 8, -46.1]); }
      for (lz = -6; lz <= 42; lz += 16) L.push([29.6, lz]);
      lampsAt(L, 4, 13, true);

      // 단지 밖 동네(420번 그대로)
      (function () {
        function inRect(x, z, x0, x1, z0, z1) { return x > x0 && x < x1 && z > z0 && z < z1; }
        var TL = [], WALL = [0xcfc8bb, 0xb9b2a6, 0xd8d2c8, 0xa89888, 0xc2b6a4, 0x9d938a], ROOF = [0x5f8a62, 0x6a9370, 0x57805c, 0x8c8f90, 0x777a7c, 0x9a6a5a];
        for (var gx = -690; gx <= 690; gx += 27) for (var gz = -700; gz <= 330; gz += 24) {
          var x = gx + lerp(-4, 4, R()), z = gz + lerp(-4, 4, R());
          if (inRect(x, z, -134, 144, -226, 104) || R() < 0.12) continue;
          var hitR = false;
          for (var j = 0; j < ROADS.length; j++) {
            var rd = ROADS[j];
            if (rd[4] ? Math.abs(z - rd[1]) < rd[3] / 2 + 12 : Math.abs(x - rd[0]) < rd[3] / 2 + 13) { hitR = true; break; }
          }
          if (hitR) continue;
          TL.push([x, z, lerp(11, 21, R()), lerp(9, 17, R()), lerp(6, 16, R()), Math.floor(R() * 6), Math.floor(R() * (R() < 0.55 ? 3 : 6))]);
        }
        var body = new THREE.InstancedMesh(lowBoxGeo, trackMat(new THREE.MeshStandardMaterial({ roughness: 0.92 })), TL.length);
        var roof = new THREE.InstancedMesh(lowBoxGeo, trackMat(new THREE.MeshStandardMaterial({ roughness: 0.92 })), TL.length);
        var col = new THREE.Color(), d2 = new THREE.Object3D(), pp = [], pc = [];
        for (var i = 0; i < TL.length; i++) {
          var q = TL[i];
          d2.position.set(q[0], 0, q[1]); d2.scale.set(q[2], q[4], q[3]); d2.updateMatrix();
          body.setMatrixAt(i, d2.matrix); body.setColorAt(i, col.setHex(WALL[q[5]]));
          d2.position.set(q[0], q[4], q[1]); d2.scale.set(q[2] + 0.4, 0.35, q[3] + 0.4); d2.updateMatrix();
          roof.setMatrixAt(i, d2.matrix); roof.setColorAt(i, col.setHex(ROOF[q[6]]));
          for (var k = 0; k < 5; k++) if (R() < 0.6) {
            pp.push(q[0] + lerp(-q[2], q[2], R()) * 0.5, lerp(1.5, q[4], R()), q[1] + lerp(-q[3], q[3], R()) * 0.5);
            var c0 = R() < 0.5; pc.push(1, c0 ? 0.93 : 0.74, c0 ? 0.86 : 0.46);
          }
        }
        body.castShadow = body.receiveShadow = roof.castShadow = roof.receiveShadow = townShadowOn;
        body.frustumCulled = roof.frustumCulled = false;
        SET.add(body, roof); aptTownMeshes.push(body, roof);
        lightDots(pp, pc);
      })();

      // [#285] 아파트 단지 4가지 구성 기법 연결
      (function addAptComp() {
        var cg = ensureCompGroups();
        // ② 원경 겹 산맥 (동 사이 빈 틈 너머 아련한 서울 외곽 산맥)
        buildLayeredRidges(cg.mountain, {
          layers: [
            { r: 1650, yBase: 0, hMin: 120, hMax: 295, haze: 0.62, mistAmt: 0.40, seed: 311, freq: 920, col: 0x354d3a, waveFreq: 4.5, phase: 0.4, segs: 110, rows: 4 },
            { r: 2450, yBase: 0, hMin: 210, hMax: 430, haze: 0.80, mistAmt: 0.42, seed: 337, freq: 1180, col: 0x3d554a, waveFreq: 3.6, phase: 1.9, segs: 100, rows: 4 }
          ]
        });
        // ③ 아파트 옥상 잡동사니 + 원경 틈새 타워 보강 + 단지 도로 밤 차 불빛 흐름
        var aptRoofs = [];
        for (var bi2 = 0; bi2 < BLD.length; bi2++) {
          var b0 = BLD[bi2];
          aptRoofs.push({ x: b0.x, y: b0.f * FLOOR_H + 1.1, z: b0.z, w: b0.w, d: 13.2, rot: b0.rot || 0, isHigh: b0.f >= 24, isShop: false });
        }
        var aptExtra = [
          ['officetel', -142, -256, 0, { floors: 24, seed: 861 }],
          ['aptTower',   -62, -312, 8, { floors: 38, seed: 862 }],
          ['aptTower',    28, -325, 0, { floors: 41, seed: 863 }],
          ['officetel',  138, -264, 0, { floors: 22, seed: 864 }],
          ['office',       4, -246, 0, { floors: 12, W: 28, seed: 865 }],
          ['aptTower',  -146, -410, 0, { floors: 44, seed: 866, far: true }],
          ['aptTower',   124, -420, 10, { floors: 40, seed: 867, far: true }]
        ];
        var ab2 = batch();
        for (var ei = 0; ei < aptExtra.length; ei++) {
          var it2 = aptExtra[ei], res2 = RB.buildMidBuilding(it2[0], it2[4]);
          rbEmitToBatch(ab2, res2, it2[1], it2[2], it2[3]);
          aptRoofs.push({ x: it2[1], y: (it2[4].floors || 20) * 3.1 + 1.2, z: it2[2], w: it2[4].W || 24, d: 18, rot: it2[3], isHigh: (it2[4].floors || 20) >= 24, isShop: it2[0] === 'office' || it2[0] === 'officetel' });
        }
        var ems = ab2.flush(false);
        for (ei = 0; ei < ems.length; ei++) { SET.remove(ems[ei]); cg.city.add(ems[ei]); }
        buildRooftopClutter(cg.city, aptRoofs, 4101);
        buildTrafficFlow(cg.city, [
          { cx: 0, cz: -115, len: 900, alongX: true, lanes: [{ off: -3.2, dir: 1, speed: 12, count: 16 }, { off: 3.2, dir: -1, speed: 11, count: 16 }] },
          { cx: 0, cz: -214, len: 1100, alongX: true, lanes: [{ off: -3.0, dir: 1, speed: 14, count: 18 }, { off: 3.0, dir: -1, speed: 13, count: 18 }] }
        ], 4102);

        // ④ 저층(2층) 단지 산책로 생활 흔적: 벤치 · 동 안내표지판 · 볼라드 · 파고라
        var aptBenches = [
          [-24, -15.4, 0], [-10, -15.4, 0], [8, -15.4, 0], [26, -15.4, 0],
          [-32, -45.6, 180], [-8, -45.6, 180], [14, -45.6, 180], [38, -45.6, 180],
          [11, -30, -90], [-3, -30, 90]
        ];
        var aptBollards = [];
        for (var bx = -22; bx <= 26; bx += 2.6) {
          if (Math.abs(bx - 4) > 3.5) aptBollards.push([bx, -11.2]);
        }
        var aptSigns = [[-16.5, -14.8, 12, 0x2c3e50], [22.5, -14.8, -15, 0x2c3e50], [-4.5, -24.5, 0, 0x355c4a]];
        var aptPagolas = [[4, -30, 0], [-34, -31.5, 15]];
        addParkFurniture(cg.near, aptBenches, aptBollards, aptSigns, aptPagolas);
      })();
    }

    /* ═════════ 세트 2 — 빌라 · 주택가 골목 (423번 · 시험판 3차) ═════════ */
    var HOME = 5.6, VT = {}, VM = {};
    function winList(tw, wins, mirror) {
      var a = [];
      for (var i = 0; i < wins.length; i++) {
        var u = wins[i];
        a.push(u);
        if (mirror) a.push([u[0], tw - u[1] - u[2], u[2], u[3], u[4], u[5]]);
      }
      return a;
    }
    function mkLayout(cw, tw, wins, mirror) {
      var all = winList(tw, wins, mirror);
      function X(m) { return m / tw * cw; }
      function Y(m) { return FHP - m / FLOOR_H * FHP; }
      function rcFn(g, x, y0, w, y1) { g.fillRect(X(x), Y(y1), X(w), Y(y0) - Y(y1)); }
      function pn(k, x, w) { return k === 's' ? [[x, w]] : [[x, w / 2 - 0.03], [x + w / 2 + 0.03, w / 2 - 0.03]]; }
      var mask = tex(cw, FHP, function (g, W, H) {
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
        for (var i = 0; i < all.length; i++) {
          var q = all[i];
          g.fillStyle = 'rgb(0,' + (q[5] * 32) + ',0)'; rcFn(g, q[1] - 0.12, q[3] - 0.1, q[2] + 0.24, q[4] + 0.1);
          g.fillStyle = 'rgb(255,0,0)';
          var ps = pn(q[0], q[1], q[2]);
          for (var j = 0; j < ps.length; j++) rcFn(g, ps[j][0], q[3], ps[j][1], q[4]);
        }
      }, { srgb: false });
      var mask2 = tex(cw, FHP, function (g, W, H) {
        g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
        for (var i = 0; i < all.length; i++) {
          var q = all[i];
          var gr = g.createLinearGradient(X(q[1]), 0, X(q[1] + q[2]), 0);
          gr.addColorStop(0, 'rgb(0,0,0)'); gr.addColorStop(1, 'rgb(255,0,0)'); g.fillStyle = gr; rcFn(g, q[1], q[3], q[2], q[4]);
          gr = g.createLinearGradient(0, Y(q[3]), 0, Y(q[4]));
          gr.addColorStop(0, 'rgb(0,0,0)'); gr.addColorStop(1, 'rgb(0,255,0)'); g.fillStyle = gr; rcFn(g, q[1], q[3], q[2], q[4]);
        }
      }, { srgb: false });
      return { all: all, rc: rcFn, mask: mask, mask2: mask2, cw: cw };
    }
    function mkWall(L, paint, o) {
      return tex(L.cw, FHP, function (g, W, H) {
        paint(g, W, H);
        for (var i = 0; i < L.all.length; i++) {
          var q = L.all[i], k = q[0], x = q[1], w = q[2], y0 = q[3], y1 = q[4];
          if (o.sill) { g.fillStyle = o.sill; L.rc(g, x - 0.14, y0 - 0.17, w + 0.28, y0 - 0.05); }
          g.fillStyle = o.frame; L.rc(g, x - 0.06, y0 - 0.06, w + 0.12, y1 + 0.06);
          g.fillStyle = o.glass || '#5b6570'; L.rc(g, x, y0, w, y1);
          if (k !== 's') { g.fillStyle = o.frame; L.rc(g, x + w / 2 - 0.03, y0, 0.06, y1); }
        }
      });
    }
    function brick(hue, sat, l0, l1, mortar, sd) {
      return function (g, W, H) {
        var r = rng(sd); g.fillStyle = mortar; g.fillRect(0, 0, W, H);
        var bw = 16, rows = 44, bh = H / rows;
        for (var j = 0; j < rows; j++) for (var x = -(j % 2) * bw / 2; x < W; x += bw) {
          g.fillStyle = 'hsl(' + (hue + lerp(-4, 4, r())) + ' ' + sat + '% ' + lerp(l0, l1, r()) + '%)';
          g.fillRect(x + 0.8, j * bh + 0.7, bw - 0.8, bh - 0.7);
        }
      };
    }
    function panel(hue, sat, l, v, sd) {
      return function (g, W, H) {
        var r = rng(sd); g.fillStyle = 'hsl(' + hue + ' ' + sat + '% ' + (l - 16) + '%)'; g.fillRect(0, 0, W, H);
        var pw = 64, rows = 6, ph = H / rows;
        for (var j = 0; j < rows; j++) for (var x = -(j % 2) * pw / 2; x < W; x += pw) {
          g.fillStyle = 'hsl(' + hue + ' ' + sat + '% ' + (l + lerp(-v, v, r())) + '%)';
          g.fillRect(x + 0.5, j * ph + 0.5, pw - 1, ph - 1);
        }
        for (var i = 0; i < W * 4; i++) {
          g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.06)'; g.fillRect(r() * W, r() * H, 2, 2);
        }
      };
    }
    function stucco(col, sd) {
      return function (g, W, H) {
        var r = rng(sd); g.fillStyle = col; g.fillRect(0, 0, W, H);
        for (var i = 0; i < W * 5; i++) {
          g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; g.fillRect(r() * W, r() * H, 2 + r() * 3, 2 + r() * 3);
        }
        g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, H - 1.5, W, 1.5);
      };
    }
    function villaTypes() {
      var LAY = {
        old:  mkLayout(FW, 2 * HOME, [['L', 0.75, 2.4, 0.95, 2.45, 1], ['b', 3.75, 1.3, 1.15, 2.35, 2]], true),
        neo:  mkLayout(FW, 2 * HOME, [['L', 0.6, 2.8, 0.55, 2.5, 1], ['b', 3.95, 1.1, 1.0, 2.4, 2]], true),
        side: mkLayout(512, HOME,    [['b', 0.9, 1.2, 1.15, 2.3, 2], ['s', 3.7, 0.7, 1.55, 2.25, 3]], false)
      };
      function def(name, lay, paint, o, cap, green) {
        function fm(L) {
          var m = trackMat(litFacade(new THREE.MeshStandardMaterial({ map: mkWall(L, paint, o), roughness: 0.9 }), L.mask, L.mask2, true));
          m.userData.wall = true; return m;
        }
        VT[name] = { front: fm(LAY[lay]), side: fm(LAY.side), cap: trackMat(new THREE.MeshStandardMaterial({ color: cap, roughness: 0.9 })), neo: lay === 'neo', green: green };
      }
      def('red',    'old', brick(12, 40, 33, 43, '#8f8479', 101), { frame: '#e9e6df', sill: '#bdb7ab' }, 0x8a5345, 0.85);
      def('ocher',  'old', brick(28, 32, 50, 60, '#a59c8e', 102), { frame: '#e9e6df', sill: '#c9c3b6' }, 0xae8c6e, 0.8);
      def('gray',   'old', brick(30, 5,  44, 54, '#8a8782', 103), { frame: '#4a3f36', sill: '#b5b0a7' }, 0x86817b, 0.7);
      def('stucco', 'old', stucco('#d9d5cc', 104),                 { frame: '#f1efe9', sill: '#bcb7ad' }, 0xd6d2c9, 0.6);
      def('stone',  'neo', panel(36, 9, 72, 2.5, 105),             { frame: '#2b2e33' }, 0xbcb7af, 0.15);
      def('char',   'neo', brick(20, 6, 24, 32, '#3c3a38', 106),   { frame: '#1e2023' }, 0x4a4644, 0.1);
      function std(color, roughness, metalness) {
        return trackMat(new THREE.MeshStandardMaterial({ color: color, roughness: roughness == null ? 0.9 : roughness, metalness: metalness || 0 }));
      }
      VM.soffit = std(0xcfcbc4); VM.col = std(0xb5b1aa); VM.core = std(0x55524e, 0.8);
      VM.plinth = std(0x77726b); VM.door = std(0x3a3531, 0.6); VM.tankY = std(0xc7ae4e, 0.7); VM.tankB = std(0x5b84ad, 0.7);
      VM.roofs = [0x5f8a62, 0x6a9370, 0x57805c, 0x8c8f90, 0x6f7274].map(function (c) { return std(c, 0.85); });
    }
    function villa(b, v) {
      var t = VT[v.type], pil = t.neo && v.f >= 4, base = pil ? FLOOR_H : 0.5, nf = pil ? v.f - 1 : v.f, top = base + nf * FLOOR_H;
      var w = v.w, d = v.d, n = Math.max(1, Math.round(w / HOME));
      v.top = top;
      b.at(v.x, 0, v.z, v.rot);
      b.add(t.front, wallsGeo(w, d, base, top, [0, 1], n / 2, nf, v.seed));
      b.add(t.side, wallsGeo(w, d, base, top, [2, 3], Math.max(1, Math.round(d / HOME)), nf, v.seed % 31 + 3));
      b.box(VM.roofs[v.roof], w - 0.3, 0.14, d - 0.3, 0, top + 0.01, 0);
      if (pil) {
        b.box(VM.soffit, w, 0.3, d, 0, base - 0.15, 0);
        var sxs = [-1, 0, 1], szs = [-1, 1];
        for (var xi = 0; xi < 3; xi++) for (var zi = 0; zi < 2; zi++) {
          b.box(VM.col, 0.45, base - 0.3, 0.45, sxs[xi] * (w / 2 - 0.3), (base - 0.3) / 2, szs[zi] * (d / 2 - 0.3));
        }
        b.box(VM.core, w * 0.36, base - 0.3, d * 0.5, -w * 0.3, (base - 0.3) / 2, -d * 0.2);
      } else {
        b.box(VM.plinth, w + 0.08, 0.5, d + 0.08, 0, 0.25, 0);
        if (n >= 2 && v.detail) {
          var dx = -w / 2 + Math.floor(n / 2) * w / n;
          b.box(VM.door, 1.0, 2.1, 0.08, dx, 0.5 + 1.05, d / 2 + 0.03);
          b.box(VM.soffit, 1.7, 0.1, 0.8, dx, 0.5 + 2.25, d / 2 + 0.4);
          b.box(VM.plinth, 1.5, 0.5, 0.6, dx, 0.25, d / 2 + 0.3);
        }
      }
      if (!v.detail) return;
      var ph = 0.95, pt = 0.18;
      b.box(t.cap, w, ph, pt, 0, top + ph / 2, d / 2 - pt / 2);
      b.box(t.cap, w, ph, pt, 0, top + ph / 2, -d / 2 + pt / 2);
      b.box(t.cap, pt, ph, d - 2 * pt, w / 2 - pt / 2, top + ph / 2, 0);
      b.box(t.cap, pt, ph, d - 2 * pt, -w / 2 + pt / 2, top + ph / 2, 0);
      var ox = (v.seed % 2 ? 1 : -1) * (w / 2 - 2.1), oz = -d / 2 + 2.6;
      b.box(t.cap, 3.2, 2.5, 4.2, ox, top + 1.25, oz);
      b.box(VM.soffit, 3.6, 0.12, 4.6, ox, top + 2.56, oz);
      if (v.tank) b.add(v.tank > 1 ? VM.tankB : VM.tankY, new THREE.CylinderGeometry(0.72, 0.72, 1.3, 14), ox, top + 2.62 + 0.65, oz);
      if (v.fence) {
        b.box(t.cap, w * 0.5, 1.15, 0.2, -w * 0.25, 0.575, d / 2 + 1.05);
        b.box(t.cap, w * 0.28, 1.15, 0.2, w * 0.36, 0.575, d / 2 + 1.05);
      }
    }

    /* ═════════ 입체 빌라 블록 5종 — 시험판 2차 이식 (430번 · 문서 #1029) ═════════ */
    var VB = null; // 주택가 처음 고를 때 1회만 생성(14장 그림 + 공용 재질)
    function initVillaBlocks() {
      if (VB) return VB;
      var ZS = 0.43; // 징크 세로 이음 간격(m)
      var T_WALL = 0.30, REC = 0.12, FW_V = 0.06, FD_V = 0.07;

      function vbHash(str) {
        var h = 2166136261;
        for (var i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
        return h >>> 0;
      }
      function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
      function rgbStr(r, g, b) {
        return 'rgb(' + Math.max(0, Math.min(255, r | 0)) + ',' + Math.max(0, Math.min(255, g | 0)) + ',' + Math.max(0, Math.min(255, b | 0)) + ')';
      }
      function greyStr(v) { return rgbStr(v, v, v); }

      // 색 그림(map) + 올록볼록 그림(normalMap) 생성 — 빛을 그려 넣지 않고 재료 색·줄눈·알갱이만 그림
      var maxAniso = Math.min(8, renderer && renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 4);
      function makeTex(W, H, mx, my, seed, draw, bump) {
        bump = bump == null ? 1 : bump;
        function mk() { var c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
        var c = mk(), hc = mk(), nc = mk();
        var g = c.getContext('2d', { willReadFrequently: true }), hg = hc.getContext('2d', { willReadFrequently: true });
        draw(g, hg, W / mx, rng(seed));
        var hd = hg.getImageData(0, 0, W, H).data, ng = nc.getContext('2d'), outIm = ng.createImageData(W, H), od = outIm.data;
        for (var y = 0; y < H; y++) {
          var ym = ((y - 1 + H) % H) * W, yp = ((y + 1) % H) * W, y0 = y * W;
          for (var x = 0; x < W; x++) {
            var xm = (x - 1 + W) % W, xp = (x + 1) % W;
            var dx = (hd[(y0 + xp) * 4] - hd[(y0 + xm) * 4]) * (2.2 / 255);
            var dy = (hd[(yp + x) * 4] - hd[(ym + x) * 4]) * (2.2 / 255);
            var l = Math.hypot(dx, dy, 1), idx = (y0 + x) * 4;
            od[idx] = (-dx / l * 0.5 + 0.5) * 255;
            od[idx + 1] = (dy / l * 0.5 + 0.5) * 255;
            od[idx + 2] = (1 / l * 0.5 + 0.5) * 255;
            od[idx + 3] = 255;
          }
        }
        ng.putImageData(outIm, 0, 0);
        function fin(cv, srgb) {
          var t = new THREE.CanvasTexture(cv);
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(1 / mx, 1 / my);
          t.anisotropy = maxAniso;
          t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          texList.push(t);
          return t;
        }
        return { map: fin(c, true), normalMap: fin(nc, false), mx: mx, my: my, bump: bump };
      }
      function grain(g, W, H, R0, amp, dark, dk, light, lk) {
        dark = dark || 0; dk = dk || 0; light = light || 0; lk = lk || 0;
        var im = g.getImageData(0, 0, W, H), d = im.data;
        for (var i = 0; i < d.length; i += 4) {
          var k = (R0() - 0.5) * amp, r = R0();
          if (r < dark) k -= dk * (0.5 + R0()); else if (r < dark + light) k += lk * (0.5 + R0());
          d[i] += k; d[i + 1] += k; d[i + 2] += k;
        }
        g.putImageData(im, 0, 0);
      }
      function mottle(g, W, H, R0, n, r0, r1, a0) {
        var offs = [-W, 0, W], offy = [-H, 0, H];
        for (var i = 0; i < n; i++) {
          var x = R0() * W, y = R0() * H, r = r0 + R0() * (r1 - r0), col = R0() < 0.5 ? '0,0,0' : '255,255,255', a = a0 * R0();
          for (var ox = 0; ox < 3; ox++) for (var oy = 0; oy < 3; oy++) {
            var cx = x + offs[ox], cy = y + offy[oy];
            var gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
            gr.addColorStop(0, 'rgba(' + col + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)');
            g.fillStyle = gr; g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
          }
        }
      }
      function brickTex(base, mortar, seed, o) {
        o = o || {};
        var NX = 16, NY = 32, mx = NX * 0.2, my = NY * 0.067, W = 1024, H = Math.round(W * my / mx);
        return makeTex(W, H, mx, my, seed, function (g, hg, ppm, R0) {
          var bl = W / NX, ch = H / NY, m = Math.max(2, 0.010 * ppm), B = hexRgb(base);
          g.fillStyle = mortar; g.fillRect(0, 0, W, H); hg.fillStyle = greyStr(70); hg.fillRect(0, 0, W, H);
          var vary = o.vary != null ? o.vary : 0.18, burnt = o.burnt != null ? o.burnt : 0.07;
          for (var r = 0; r < NY; r++) {
            var cols = [];
            for (var ci = 0; ci < NX; ci++) {
              var k = 1 + (R0() - 0.5) * vary;
              if (R0() < burnt) k *= 0.78;
              if (R0() < 0.05) k *= 1.12;
              var w = (R0() - 0.5) * 0.07;
              cols.push([rgbStr(B[0] * k * (1 + w), B[1] * k, B[2] * k * (1 - w)), (205 + R0() * 40) | 0]);
            }
            var off = (r % 2) * bl / 2;
            for (var c = -1; c <= NX; c++) {
              var pair = cols[(c + NX) % NX], x = c * bl + off, y = r * ch;
              g.fillStyle = pair[0]; g.fillRect(x + m / 2, y + m / 2, bl - m, ch - m);
              hg.fillStyle = greyStr(pair[1]); hg.fillRect(x + m / 2, y + m / 2, bl - m, ch - m);
            }
          }
          mottle(g, W, H, R0, 26, 40, 180, o.mottle != null ? o.mottle : 0.07);
          grain(g, W, H, R0, 16, 0.035, 26, 0.012, 18);
          grain(hg, W, H, R0, 18);
        }, o.bump != null ? o.bump : 1.1);
      }
      function stoneTex(base, joint, seed, o) {
        var pw = o.pw, ph = o.ph, nx = o.nx, ny = o.ny, stagger = !!o.stagger, speck = o.speck != null ? o.speck : 1;
        var mx = pw * nx, my = ph * ny, W = 1024, H = Math.round(W * my / mx);
        return makeTex(W, H, mx, my, seed, function (g, hg, ppm, R0) {
          var bw = W / nx, bh = H / ny, m = Math.max(2, 0.006 * ppm), B = hexRgb(base), vary = o.vary != null ? o.vary : 0.07;
          g.fillStyle = joint; g.fillRect(0, 0, W, H); hg.fillStyle = greyStr(110); hg.fillRect(0, 0, W, H);
          for (var r = 0; r < ny; r++) {
            var tones = [];
            for (var ci = 0; ci < nx; ci++) tones.push(1 + (R0() - 0.5) * vary);
            var off = stagger ? (r % 2) * bw / 2 : 0;
            for (var c = -1; c <= nx; c++) {
              var k = tones[(c + nx) % nx], x = c * bw + off, y = r * bh;
              g.fillStyle = rgbStr(B[0] * k, B[1] * k, B[2] * k); g.fillRect(x + m / 2, y + m / 2, bw - m, bh - m);
              hg.fillStyle = greyStr(220); hg.fillRect(x + m / 2, y + m / 2, bw - m, bh - m);
            }
          }
          mottle(g, W, H, R0, 22, 30, 200, 0.05 + 0.03 * speck);
          grain(g, W, H, R0, 8 + 14 * speck, 0.09 * speck, 50, 0.06 * speck, 34);
          grain(hg, W, H, R0, 6 + 10 * speck);
        }, o.bump != null ? o.bump : 0.6);
      }
      function zincTex(base, seed) {
        var n = 6, mx = n * ZS, my = mx, W = 1024, H = 1024;
        var t = makeTex(W, H, mx, my, seed, function (g, hg, ppm, R0) {
          var B = hexRgb(base), pw = W / n, s = Math.max(4, 0.022 * ppm), i, x;
          g.fillStyle = base; g.fillRect(0, 0, W, H); hg.fillStyle = greyStr(120); hg.fillRect(0, 0, W, H);
          for (i = 0; i < n; i++) {
            var k = 1 + (R0() - 0.5) * 0.05;
            g.fillStyle = rgbStr(B[0] * k, B[1] * k, B[2] * k); g.fillRect(i * pw, 0, pw, H);
          }
          for (x = 0; x < W; x += 2) { g.fillStyle = 'rgba(' + (R0() < 0.5 ? '0,0,0' : '255,255,255') + ',' + (R0() * 0.035) + ')'; g.fillRect(x, 0, 2, H); }
          for (i = 0; i <= n; i++) {
            x = i * pw;
            g.fillStyle = rgbStr(B[0] * 0.9, B[1] * 0.9, B[2] * 0.9); g.fillRect(x - s / 2, 0, s, H);
            hg.fillStyle = greyStr(255); hg.fillRect(x - s / 2, 0, s, H);
            hg.fillStyle = greyStr(190); hg.fillRect(x - s, 0, s / 2, H); hg.fillRect(x + s / 2, 0, s / 2, H);
          }
          grain(g, W, H, R0, 6);
        }, 1.0);
        t.fixed = true;
        return t;
      }
      function flatTex(base, seed, o) {
        o = o || {};
        var mx = o.m != null ? o.m : 3, W = 512;
        return makeTex(W, W, mx, mx, seed, function (g, hg, ppm, R0) {
          g.fillStyle = base; g.fillRect(0, 0, W, W); hg.fillStyle = greyStr(128); hg.fillRect(0, 0, W, W);
          mottle(g, W, W, R0, o.blobs != null ? o.blobs : 18, 20, 140, o.mottle != null ? o.mottle : 0.06);
          grain(g, W, W, R0, o.grain != null ? o.grain : 8, o.dark || 0, 30, o.light || 0, 30);
          grain(hg, W, W, R0, o.hgrain != null ? o.hgrain : 8);
        }, o.bump != null ? o.bump : 0.3);
      }

      // 14장 그림(종류마다 한 벌, 옥상 방수바닥 공용)
      var DECK_TX = flatTex('#5c9a6b', 11, { m: 3, mottle: 0.07, grain: 7, hgrain: 5, bump: 0.25 });
      var TEX = {
        A: { wall: brickTex('#7e3e30', '#b3ab9f', 1), base: stoneTex('#8e8a83', '#5d5a55', 2, { pw: 0.6, ph: 0.3, nx: 5, ny: 6, stagger: true }) },
        B: { wall: brickTex('#b98b5f', '#cbc3b4', 3, { vary: 0.2 }), base: stoneTex('#97928a', '#6a6660', 4, { pw: 0.6, ph: 0.4, nx: 5, ny: 4, stagger: true }) },
        C: { wall: stoneTex('#d6d2c9', '#b3aea4', 5, { pw: 1.2, ph: 0.6, nx: 3, ny: 4, speck: 0.2, vary: 0.05, bump: 0.4 }), base: stoneTex('#6f6b66', '#3e3c39', 6, { pw: 0.6, ph: 0.6, nx: 5, ny: 4, speck: 0.9 }), zinc: zincTex('#585c61', 7) },
        D: { wall: brickTex('#5b3f34', '#8a8379', 8, { vary: 0.22, burnt: 0.1, mottle: 0.05 }), base: stoneTex('#aaa59c', '#7d7870', 9, { pw: 0.6, ph: 0.3, nx: 5, ny: 6, speck: 0.8 }), zinc: zincTex('#4f5358', 10) },
        E: { wall: stoneTex('#b9b6af', '#85827c', 12, { pw: 0.9, ph: 0.6, nx: 4, ny: 4, speck: 0.7 }), base: stoneTex('#5e5b57', '#34322f', 13, { pw: 0.6, ph: 0.6, nx: 5, ny: 4, speck: 0.9 }), zinc: zincTex('#43474c', 14) }
      };

      function mkMat(tx, opt) {
        opt = opt || {};
        var m = new THREE.MeshStandardMaterial({
          color: tx ? 0xffffff : (opt.color != null ? opt.color : 0xffffff),
          roughness: opt.roughness != null ? opt.roughness : 0.92,
          metalness: opt.metalness != null ? opt.metalness : 0,
          vertexColors: !!opt.vcol,
          transparent: !!opt.tr,
          opacity: opt.tr ? (opt.opacity != null ? opt.opacity : 0.32) : 1,
          depthWrite: !opt.tr
        });
        if (tx) {
          m.map = tx.map;
          m.normalMap = tx.normalMap;
          m.normalScale.set(tx.bump, tx.bump);
        }
        if (opt.env != null) m.envMapIntensity = opt.env;
        if (opt.occ) m.userData.vbOcc = true;
        if (opt.noShadow) m.userData.vbNoShadow = true;
        return trackMat(m);
      }

      // 부위별 공용 재질(집마다 꼭짓점 UV 오프셋 + 미세 색 변화로 묶어 그리기 — 그리기 횟수 최소화)
      var MATS = {
        deck:      mkMat(DECK_TX, { roughness: 0.92 }),
        frame:     mkMat(null, { color: 0xffffff, roughness: 0.82, vcol: true }),
        glass:     trackMat(litVillaGlass(new THREE.MeshStandardMaterial({ color: 0x56616c, roughness: 0.06, metalness: 0.7, envMapIntensity: 1.4 }))),
        railglass: mkMat(null, { color: 0xa8bcc6, roughness: 0.12, metalness: 0.1, tr: true, opacity: 0.32, noShadow: true }),
        metal:     mkMat(null, { color: 0x2e3134, roughness: 0.42, metalness: 0.3 }),
        ac:        mkMat(null, { color: 0xe9e7e1, roughness: 0.86 }),
        tank:      mkMat(null, { color: 0xffffff, roughness: 0.42, metalness: 0.45, vcol: true }),
        dark:      mkMat(null, { color: 0x1c1e21, roughness: 0.95, noShadow: true }),
        core:      mkMat(null, { color: 0x17191c, roughness: 1.0, occ: true }),
        paint:     mkMat(null, { color: 0xefefe9, roughness: 0.95, noShadow: true })
      };
      MATS.glass.userData.vbNoShadow = true;
      var TMAT = {};
      ['A', 'B', 'C', 'D', 'E'].forEach(function (k) {
        TMAT[k] = {
          wall: mkMat(TEX[k].wall, { roughness: 0.92, vcol: true, occ: true }),
          base: mkMat(TEX[k].base, { roughness: 0.88, vcol: true, occ: true }),
          zinc: TEX[k].zinc ? mkMat(TEX[k].zinc, { roughness: 0.45, metalness: 0.35, occ: true }) : null
        };
      });

      // m 단위 상자 투영 UV + 집별 시작점 이동(ox, oy)
      function boxUV(g, ox, oy) {
        var p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
        if (!uv) { uv = new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2); g.setAttribute('uv', uv); }
        ox = ox || 0; oy = oy || 0;
        for (var i = 0; i < p.count; i++) {
          var ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
          if (ay >= ax && ay >= az) uv.setXY(i, p.getX(i) + ox, p.getZ(i) + oy);
          else if (ax >= az)        uv.setXY(i, p.getZ(i) + ox, p.getY(i) + oy);
          else                      uv.setXY(i, p.getX(i) + ox, p.getY(i) + oy);
        }
        uv.needsUpdate = true;
      }
      function paintVCol(g, rgb) {
        var cnt = g.attributes.position.count, arr = new Float32Array(cnt * 3);
        for (var i = 0; i < cnt; i++) { arr[i * 3] = rgb[0]; arr[i * 3 + 1] = rgb[1]; arr[i * 3 + 2] = rgb[2]; }
        g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
      }
      // 좌우 뒤집기(삼각형 감김 순서와 법선 X를 함께 뒤집어 단면 소실 방지)
      function mirrorGeoX(g) {
        var pos = g.attributes.position, norm = g.attributes.normal, keys = Object.keys(g.attributes), i, k, a, s, j, tmp;
        for (i = 0; i < pos.count; i++) {
          pos.setX(i, -pos.getX(i));
          if (norm) norm.setX(i, -norm.getX(i));
        }
        for (i = 0; i + 2 < pos.count; i += 3) {
          for (k = 0; k < keys.length; k++) {
            a = g.attributes[keys[k]]; s = a.itemSize;
            for (j = 0; j < s; j++) {
              tmp = a.array[(i + 1) * s + j];
              a.array[(i + 1) * s + j] = a.array[(i + 2) * s + j];
              a.array[(i + 2) * s + j] = tmp;
            }
          }
        }
        for (k = 0; k < keys.length; k++) g.attributes[keys[k]].needsUpdate = true;
      }

      // 가로 폭 차이에 맞춰 창 구멍 u·w 조정(겹침 방지 + 문·루버 실측 유지)
      function fitOps(ops, len0, len) {
        if (Math.abs(len - len0) < 0.05) return ops;
        var ratio = len / len0, wScale = clamp(ratio, 0.84, 1.16), out = [];
        for (var i = 0; i < ops.length; i++) {
          var o = ops[i], fixW = (o.kind === 'mdoor' || o.kind === 'louver');
          var w = fixW ? Math.min(o.w, len - 1.2) : clamp(o.w * wScale, 0.55, Math.max(0.6, len - 1.0));
          var cx = (o.u + o.w * 0.5) * ratio;
          var u = clamp(cx - w * 0.5, 0.42, Math.max(0.42, len - w - 0.42));
          out.push(Object.assign({}, o, { u: u, w: w }));
        }
        // 같은 높이대 창끼리 겹치면 안전 간격(0.24m) 확보
        for (i = 0; i < out.length; i++) for (var j = i + 1; j < out.length; j++) {
          var a = out[i], b = out[j];
          if (a.v < b.v + b.h + 0.05 && b.v < a.v + a.h + 0.05) {
            var left = a.u <= b.u ? a : b, right = a.u <= b.u ? b : a;
            var ov = (left.u + left.w + 0.24) - right.u;
            if (ov > 0) {
              var shrink = Math.min(ov * 0.5, Math.max(0, left.w - 0.55));
              left.w -= shrink;
              var shrinkR = Math.min(ov - shrink, Math.max(0, right.w - 0.55));
              right.u += shrinkR; right.w -= shrinkR;
            }
          }
        }
        return out;
      }

      // 빌라 한 채 생성기(시험판 2차 Villa 틀 그대로 — full: 전 부위, mid: 극세 철물 생략)
      function VillaBuilder(id, kind, W, D, seed, opt) {
        this.id = id; this.kind = kind; this.W = W; this.D = D; this.seed = seed;
        this.sillPart = opt.sillPart || 'base';
        this.copPart = opt.copPart || 'base';
        this.full = opt.full !== false;
        this.geos = {};
        this.win = 0;
        var w = W / 2, d = D / 2;
        this.F = {
          front: this.frame(-w, d, 0, W),
          right: this.frame(w, d - T_WALL, Math.PI / 2, D - 2 * T_WALL),
          back:  this.frame(w, -d, Math.PI, W),
          left:  this.frame(-w, -d + T_WALL, -Math.PI / 2, D - 2 * T_WALL)
        };
      }
      VillaBuilder.prototype.frame = function (ox, oz, rot, len) {
        var m = new THREE.Matrix4().makeRotationY(rot); m.setPosition(ox, 0, oz);
        return { m: m, len: len };
      };
      VillaBuilder.prototype.put = function (part, geo, m) {
        if (geo.index) { var ni = geo.toNonIndexed(); geo.dispose(); geo = ni; }
        geo.clearGroups();
        if (m) geo.applyMatrix4(m);
        if (!this.geos[part]) this.geos[part] = [];
        this.geos[part].push(geo);
        return geo;
      };
      VillaBuilder.prototype.box = function (F, part, sx, sy, sz, cx, cy, cz, rx) {
        var g = new THREE.BoxGeometry(sx, sy, sz);
        if (rx) g.rotateX(rx);
        g.translate(cx, cy, cz);
        return this.put(part, g, F ? F.m : null);
      };
      VillaBuilder.prototype.glass = function (F, w, h, cx, cy, z, homeIdx, livingFlag) {
        var g = new THREE.PlaneGeometry(w, h);
        g.translate(cx, cy, z);
        var ni = g.index ? g.toNonIndexed() : g;
        if (ni !== g) g.dispose();
        var cnt = ni.attributes.position.count, wid = this.win++;
        var aW = new Float32Array(cnt), aH = new Float32Array(cnt), aS = new Float32Array(cnt), aL = new Float32Array(cnt);
        aW.fill(wid); aH.fill(homeIdx); aS.fill(this.seed); aL.fill(livingFlag);
        ni.setAttribute('aWin', new THREE.Float32BufferAttribute(aW, 1));
        ni.setAttribute('aHome', new THREE.Float32BufferAttribute(aH, 1));
        ni.setAttribute('aSeed', new THREE.Float32BufferAttribute(aS, 1));
        ni.setAttribute('aLiving', new THREE.Float32BufferAttribute(aL, 1));
        this.put('glass', ni, F ? F.m : null);
      };
      VillaBuilder.prototype.band = function (F, part, y0, y1, ops, u0, u1) {
        if (u0 == null) u0 = 0; if (u1 == null) u1 = F.len;
        var thru = ops.filter(function (o) { return o.v <= y0 + 1e-4 && o.v + o.h >= y1 - 1e-4 && o.u < u1 && o.u + o.w > u0; })
          .sort(function (a, b) { return a.u - b.u; });
        if (thru.length) {
          var a = u0;
          for (var ti = 0; ti < thru.length; ti++) {
            var to = thru[ti];
            if (to.u > a + 1e-3) this.band(F, part, y0, y1, ops, a, to.u);
            a = Math.max(a, to.u + to.w);
          }
          if (a < u1 - 1e-3) this.band(F, part, y0, y1, ops, a, u1);
          return;
        }
        var s = new THREE.Shape(), notch = [], holes = [], i;
        for (i = 0; i < ops.length; i++) {
          var o = ops[i];
          if (o.u + o.w <= u0 || o.u >= u1) continue;
          var top = o.v + o.h;
          if (o.v <= y0 + 1e-4 && top > y0) notch.push(o);
          else if (o.v >= y0 && top <= y1) holes.push(o);
        }
        notch.sort(function (x, y) { return x.u - y.u; });
        s.moveTo(u0, y0);
        for (i = 0; i < notch.length; i++) {
          var n = notch[i], ntop = Math.min(n.v + n.h, y1 - 0.05);
          s.lineTo(n.u, y0); s.lineTo(n.u, ntop); s.lineTo(n.u + n.w, ntop); s.lineTo(n.u + n.w, y0);
        }
        s.lineTo(u1, y0); s.lineTo(u1, y1); s.lineTo(u0, y1);
        for (i = 0; i < holes.length; i++) {
          var h = holes[i], p = new THREE.Path();
          p.moveTo(h.u, h.v); p.lineTo(h.u, h.v + h.h); p.lineTo(h.u + h.w, h.v + h.h); p.lineTo(h.u + h.w, h.v);
          s.holes.push(p);
        }
        var g = new THREE.ExtrudeGeometry(s, { depth: T_WALL, bevelEnabled: false, curveSegments: 1 });
        g.translate(0, 0, -T_WALL);
        this.put(part, g, F.m);
      };
      VillaBuilder.prototype.tri = function (F, part, ua, ub, y0, rise) {
        var s = new THREE.Shape();
        s.moveTo(ua, y0); s.lineTo(ub, y0); s.lineTo((ua + ub) / 2, y0 + rise);
        var g = new THREE.ExtrudeGeometry(s, { depth: T_WALL, bevelEnabled: false, curveSegments: 1 });
        g.translate(0, 0, -T_WALL);
        this.put(part, g, F.m);
      };
      VillaBuilder.prototype.ring = function (F, o) {
        var u = o.u, v = o.v, w = o.w, h = o.h, zc = -REC - FD_V / 2;
        this.box(F, 'frame', w, FW_V, FD_V, u + w / 2, v + h - FW_V / 2, zc);
        this.box(F, 'frame', w, FW_V, FD_V, u + w / 2, v + FW_V / 2, zc);
        this.box(F, 'frame', FW_V, h - 2 * FW_V, FD_V, u + FW_V / 2, v + h / 2, zc);
        this.box(F, 'frame', FW_V, h - 2 * FW_V, FD_V, u + w - FW_V / 2, v + h / 2, zc);
      };
      VillaBuilder.prototype.open = function (F, o) {
        var u = o.u, v = o.v, w = o.w, h = o.h, k = o.kind || 'win', full = this.full;
        var zc = -REC - FD_V / 2, cx = u + w / 2, cy = v + h / 2, i;
        if (full) this.ring(F, o);
        if (k === 'louver') {
          this.box(F, 'dark', w, h, 0.02, cx, cy, -T_WALL + 0.03);
          if (full) {
            var ln = Math.round((h - 0.16) / 0.12);
            for (i = 0; i <= ln; i++) this.box(F, 'frame', w - 2 * FW_V, 0.012, 0.11, cx, v + 0.08 + i * (h - 0.16) / ln, zc, -0.6);
          }
        } else {
          if (full) {
            var panes = o.panes != null ? o.panes : (w >= 2.6 ? 3 : (w >= 0.95 ? 2 : 1));
            for (i = 1; i < panes; i++) this.box(F, 'frame', 0.045, h - 2 * FW_V, FD_V, u + w * i / panes, cy, zc);
            if (o.transom) this.box(F, 'frame', w - 2 * FW_V, 0.045, FD_V, cx, v + h - o.transom, zc);
          }
          if (k === 'mdoor') this.box(F, 'metal', w - 2 * FW_V, h - 2 * FW_V, 0.04, cx, cy, zc - 0.01);
          else {
            var flrIdx = Math.max(0, Math.floor((v + 0.3) / FLOOR_H));
            var unitSide = (cx < F.len * 0.5) ? 0 : 1;
            var livingFlag = (k === 'door') ? -1 : (w >= 1.5 ? 1 : 0);
            this.glass(F, full ? w - FW_V : w, full ? h - FW_V : h, cx, cy, -REC - FD_V * 0.65, flrIdx * 2 + unitSide, livingFlag);
          }
        }
        if (o.sill != null ? o.sill : (k === 'win')) {
          this.box(F, this.sillPart, w + 0.14, 0.06, REC + 0.07, cx, v - 0.02, (0.07 - REC) / 2);
        }
        if (full && o.rail) {
          var rz = 0.24, ht = 0.45, ry0 = v + 0.03, rL = w + 0.1;
          this.box(F, 'metal', rL, 0.035, 0.035, cx, ry0 + ht, rz);
          this.box(F, 'metal', rL, 0.03, 0.03, cx, ry0, rz);
          var rxs = [u - 0.05 + 0.017, u + w + 0.05 - 0.017], rys = [ry0, ry0 + ht];
          for (var xi = 0; xi < 2; xi++) for (var yi = 0; yi < 2; yi++) this.box(F, 'metal', 0.03, 0.03, rz, rxs[xi], rys[yi], rz / 2);
          var rn = Math.max(2, Math.round(rL / 0.18));
          for (i = 1; i < rn; i++) this.box(F, 'metal', 0.018, ht, 0.018, u - 0.05 + rL * i / rn, ry0 + ht / 2, rz);
        }
        if (full && o.grill) {
          var gz = 0.05, gn = Math.max(3, Math.round(w / 0.20));
          for (i = 0; i <= gn; i++) this.box(F, 'metal', 0.02, h + 0.1, 0.02, u - 0.03 + (w + 0.06) * i / gn, cy, gz);
          var gys = [v - 0.03, cy, v + h + 0.03];
          for (i = 0; i < 3; i++) this.box(F, 'metal', w + 0.1, 0.025, 0.025, cx, gys[i], gz);
        }
        if (o.grail) {
          this.box(F, 'railglass', w - 0.02, 0.95, 0.012, cx, v + 0.475, -0.035);
          this.box(F, 'metal', w, 0.04, 0.05, cx, v + 0.97, -0.035);
        }
        if (full && o.ac) {
          var aw = 0.8, ah = 0.58, ad = 0.28;
          var ax = o.ac === 'right' ? u + w + 0.2 + aw / 2 : u - 0.2 - aw / 2;
          if (ax - aw / 2 > 0.15 && ax + aw / 2 < F.len - 0.15) {
            var ay = v + 0.1 + ah / 2, az = 0.07 + ad / 2;
            this.box(F, 'ac', aw, ah, ad, ax, ay, az);
            if (full) {
              var acC = new THREE.CircleGeometry(0.2, 14);
              acC.translate(ax - 0.1, ay, az + ad / 2 + 0.003);
              this.put('dark', acC, F.m);
              var adx = [-0.28, 0.28];
              for (i = 0; i < 2; i++) {
                this.box(F, 'metal', 0.035, 0.035, 0.42, ax + adx[i], ay - ah / 2 - 0.018, 0.21);
                this.box(F, 'metal', 0.035, 0.45, 0.03, ax + adx[i], ay - ah / 2 - 0.2, 0.015);
              }
            }
          }
        }
        if (o.pframe) {
          var pf = 0.4, pth = 0.15;
          this.box(F, 'zinc', w + 2 * pth, pth, pf, cx, v + h + pth / 2, pf / 2);
          this.box(F, 'zinc', w + 2 * pth, pth, pf, cx, v - pth / 2, pf / 2);
          this.box(F, 'zinc', pth, h, pf, u - pth / 2, cy, pf / 2);
          this.box(F, 'zinc', pth, h, pf, u + w + pth / 2, cy, pf / 2);
        }
      };
      VillaBuilder.prototype.side = function (F, bands, ops, len0) {
        var fitted = len0 ? fitOps(ops, len0, F.len) : ops;
        var i;
        for (i = 0; i < bands.length; i++) this.band(F, bands[i].part, bands[i].y0, bands[i].y1, fitted, bands[i].u0, bands[i].u1);
        for (i = 0; i < fitted.length; i++) this.open(F, fitted[i]);
      };
      VillaBuilder.prototype.coreSeal = function (y0, y1) {
        var cw = this.W - 2 * T_WALL - 0.04, cd = this.D - 2 * T_WALL - 0.04, ch = y1 - y0;
        if (cw > 0.5 && cd > 0.5 && ch > 0.5) this.box(null, 'core', cw, ch, cd, 0, y0 + ch / 2, 0);
      };
      VillaBuilder.prototype.deck = function (yR, area) {
        var a = area || [-this.W / 2 + T_WALL, this.W / 2 - T_WALL, -this.D / 2 + T_WALL, this.D / 2 - T_WALL];
        this.box(null, 'deck', a[1] - a[0], 0.22, a[3] - a[2], (a[0] + a[1]) / 2, yR - 0.08, (a[2] + a[3]) / 2);
      };
      VillaBuilder.prototype.coping = function (y, part) {
        part = part || this.copPart;
        var W = this.W, D = this.D, c = 0.035, h = 0.07, wd = T_WALL + 2 * c;
        this.box(null, part, W + 2 * c, h, wd, 0, y + h / 2, D / 2 - T_WALL / 2);
        this.box(null, part, W + 2 * c, h, wd, 0, y + h / 2, -D / 2 + T_WALL / 2);
        this.box(null, part, wd, h, D - 2 * T_WALL - 2 * c, W / 2 - T_WALL / 2, y + h / 2, 0);
        this.box(null, part, wd, h, D - 2 * T_WALL - 2 * c, -W / 2 + T_WALL / 2, y + h / 2, 0);
      };
      VillaBuilder.prototype.penthouse = function (x0, x1, z0, z1, y0, h, part, face) {
        face = face || 'front';
        var cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dw = 0.9, dh = 2.0;
        this.box(null, part, x1 - x0, h, z1 - z0, cx, y0 + h / 2, cz);
        this.box(null, this.copPart, x1 - x0 + 0.24, 0.12, z1 - z0 + 0.24, cx, y0 + h + 0.06, cz);
        if (face === 'front') {
          this.box(null, 'metal', dw, dh, 0.05, cx, y0 + dh / 2, z1 + 0.025);
          this.box(null, 'frame', dw + 0.14, 0.07, 0.08, cx, y0 + dh + 0.035, z1 + 0.04);
        } else {
          var x = face === 'right' ? x1 : x0, s = face === 'right' ? 1 : -1;
          this.box(null, 'metal', 0.05, dh, dw, x + s * 0.025, y0 + dh / 2, cz);
          this.box(null, 'frame', 0.08, 0.07, dw + 0.14, x + s * 0.04, y0 + dh + 0.035, cz);
        }
      };
      VillaBuilder.prototype.pipe = function (x, z, y1) {
        if (!this.full) return;
        var g = new THREE.CylinderGeometry(0.045, 0.045, y1 - 0.1, 7);
        g.translate(x, (y1 + 0.1) / 2, z);
        this.put('metal', g);
      };
      VillaBuilder.prototype.pilotis = function (core, doorX) {
        var W = this.W, D = this.D, ch = FLOOR_H - 0.35, cs = 0.45;
        this.box(null, 'base', W + 0.1, 0.35, D + 0.1, 0, FLOOR_H - 0.175, 0);
        var cx0 = core[0], cx1 = core[1], cz0 = core[2], cz1 = core[3];
        var xs = [-W / 2 + cs / 2, -W / 6, W / 6, W / 2 - cs / 2], zs = [D / 2 - cs / 2, 0, -D / 2 + cs / 2];
        for (var xi = 0; xi < xs.length; xi++) for (var zi = 0; zi < zs.length; zi++) {
          var x = xs[xi], z = zs[zi];
          if (!(xi === 0 || xi === 3 || zi !== 1)) continue;
          if (x > cx0 - 0.2 && x < cx1 + 0.2 && z > cz0 - 0.2 && z < cz1 + 0.2) continue;
          this.box(null, 'base', cs, ch, cs, x, ch / 2, z);
        }
        this.box(null, 'base', cx1 - cx0, ch, cz1 - cz0, (cx0 + cx1) / 2, ch / 2, (cz0 + cz1) / 2);
        var w = Math.min(1.6, (cx1 - cx0) - 0.6), h = 2.2, c = 0.07, zf = cz1;
        this.box(null, 'frame', w + 2 * c, c, 0.08, doorX, h + c / 2, zf + 0.04);
        this.box(null, 'frame', c, h, 0.08, doorX - w / 2 - c / 2, h / 2, zf + 0.04);
        this.box(null, 'frame', c, h, 0.08, doorX + w / 2 + c / 2, h / 2, zf + 0.04);
        this.box(null, 'frame', 0.04, h, 0.06, doorX, h / 2, zf + 0.03);
        this.glass(null, w, h, doorX, h / 2, zf + 0.012, 0, -1);
        if (this.full) {
          for (var px = -W / 2 + 0.6; px < W / 2 - 0.3; px += 2.5) {
            if (px > cx0 - 0.1 && px < cx1 + 0.1) continue;
            this.box(null, 'paint', 0.1, 0.01, Math.min(4.8, D - 1.2), px, 0.018, D / 2 - Math.min(2.6, D * 0.26));
          }
        }
      };

      // 다섯 채(A~E) — 자리 크기(W, D)와 층수(f)에 맞춰 생성
      function makeVillaBlock(kind, W, D, f, seed, id, full) {
        var v, L, top, par, F, ops, i, y, k, nUp;
        if (kind === 'A') {
          L = clamp(f, 2, 5);
          v = new VillaBuilder(id, 'A', W, D, seed, { sillPart: 'base', copPart: 'base', full: full });
          top = L * FLOOR_H; par = 0.9; F = v.F;
          ops = [{ u: 4.9, v: 0, w: 1.6, h: 2.25, kind: 'mdoor' }];
          for (i = 0; i < L; i++) {
            y = i * FLOOR_H;
            ops.push({ u: 0.9, v: y + 0.95, w: 2.4, h: 1.35, rail: i > 0, grill: i === 0, ac: i % 2 ? 'right' : null });
            ops.push({ u: 8.1, v: y + 0.95, w: 2.4, h: 1.35, rail: i > 0, grill: i === 0, ac: i % 2 ? null : (i ? 'left' : null) });
            if (i >= 1 && i <= L - 2) ops.push({ u: 5.2, v: y + 2.35, w: 1.0, h: 0.9 });
          }
          v.side(F.front, [{ part: 'base', y0: 0, y1: 0.8 }, { part: 'wall', y0: 0.8, y1: top + par }], ops, 11.4);
          v.box(F.front, 'base', 2.4, 0.12, 1.0, W / 2, 2.45, 0.5);
          ops = [];
          for (i = 0; i < L; i++) {
            y = i * FLOOR_H;
            ops.push({ u: 1.0, v: y + 0.95, w: 1.8, h: 1.3, rail: i > 0, grill: i === 0 },
                     { u: 6.2, v: y + 1.5, w: 0.9, h: 0.7 },
                     { u: 8.0, v: y + 0.95, w: 1.4, h: 1.3, grill: i === 0 });
          }
          v.side(F.right, [{ part: 'base', y0: 0, y1: 0.8 }, { part: 'wall', y0: 0.8, y1: top + par }], ops, 10.4);
          ops = [];
          for (i = 0; i < L; i++) {
            y = i * FLOOR_H;
            ops.push({ u: 1.4, v: y + 0.95, w: 1.6, h: 1.3, grill: i === 0 },
                     { u: 5.4, v: y + 1.45, w: 1.0, h: 0.8 },
                     { u: 8.2, v: y + 0.95, w: 1.4, h: 1.3, rail: i > 0, grill: i === 0, ac: i === 2 ? 'left' : null });
          }
          v.side(F.left, [{ part: 'base', y0: 0, y1: 0.8 }, { part: 'wall', y0: 0.8, y1: top + par }], ops, 10.4);
          ops = [];
          for (i = 0; i < L; i++) {
            y = i * FLOOR_H;
            ops.push({ u: 1.0, v: y + 0.95, w: 2.0, h: 1.3, grill: i === 0 }, { u: 4.6, v: y + 1.45, w: 0.8, h: 0.8 },
                     { u: 6.2, v: y + 1.45, w: 0.8, h: 0.8 }, { u: 8.4, v: y + 0.95, w: 2.0, h: 1.3, grill: i === 0 });
          }
          v.side(F.back, [{ part: 'base', y0: 0, y1: 0.8 }, { part: 'wall', y0: 0.8, y1: top + par }], ops, 11.4);
          v.coreSeal(0, top);
          v.deck(top);
          v.coping(top + par);
          v.penthouse(-1.6, 1.6, D / 2 - T_WALL - 4.0, D / 2 - T_WALL, top, 2.5, 'wall', 'right');
          var tankA = new THREE.CylinderGeometry(0.65, 0.65, 1.3, 14);
          tankA.translate(0, top + 2.5 + 0.12 + 0.65, D / 2 - T_WALL - 2.0);
          v.put('tank', tankA);
          v.pipe(-W / 2 + 0.25, D / 2 + 0.07, top + par);
          v.pipe(W / 2 - 0.25, D / 2 + 0.07, top + par);
          v.deckTop = top; v.pitched = false;
          return v;
        }
        if (kind === 'B') {
          L = clamp(f, 2, 4);
          v = new VillaBuilder(id, 'B', W, D, seed, { sillPart: 'base', copPart: 'base', full: full });
          var b0 = -1.4, st = 1.5; top = b0 + (L + 1) * FLOOR_H; par = 0.7; F = v.F;
          var fy = function (ii) { return b0 + ii * FLOOR_H; };
          var bandsB = [{ part: 'base', y0: 0, y1: st }, { part: 'wall', y0: st, y1: top + par }];
          ops = [{ u: 4.5, v: 0, w: 1.4, h: 2.2, kind: 'mdoor' },
                 { u: 0.9, v: 0.25, w: 1.8, h: 0.7, grill: true }, { u: 7.7, v: 0.25, w: 1.8, h: 0.7, grill: true }];
          for (i = 1; i <= L; i++) {
            y = fy(i);
            ops.push({ u: 0.8, v: y + 0.9, w: 2.2, h: 1.3, rail: i >= 2, grill: i === 1, ac: i === 2 ? 'right' : null },
                     { u: 7.4, v: y + 0.9, w: 2.2, h: 1.3, rail: i >= 2, grill: i === 1, ac: i === 3 ? 'left' : null });
            if (i <= L - 1) ops.push({ u: 4.7, v: y + 2.3, w: 1.0, h: 0.9 });
          }
          v.side(F.front, bandsB, ops, 10.4);
          v.box(F.front, 'base', 2.0, 0.12, 0.9, W / 2, 2.4, 0.45);
          var sidesB = [
            ['right', 10.2, [{ u: 1.4, w: 1.2 }, { u: 7.0, w: 1.2 }], function (yy) { return [{ u: 1.0, v: yy + 0.9, w: 1.6, h: 1.3 }, { u: 5.0, v: yy + 1.5, w: 0.8, h: 0.7 }, { u: 7.6, v: yy + 0.9, w: 1.4, h: 1.3 }]; }],
            ['left',  10.2, [{ u: 1.4, w: 1.2 }, { u: 7.0, w: 1.2 }], function (yy) { return [{ u: 1.0, v: yy + 0.9, w: 1.4, h: 1.3 }, { u: 4.4, v: yy + 1.5, w: 0.8, h: 0.7 }, { u: 7.4, v: yy + 0.9, w: 1.6, h: 1.3 }]; }],
            ['back',  10.4, [{ u: 1.2, w: 1.4 }, { u: 7.6, w: 1.4 }], function (yy) { return [{ u: 1.0, v: yy + 0.9, w: 1.8, h: 1.3 }, { u: 4.6, v: yy + 1.5, w: 0.8, h: 0.7 }, { u: 7.6, v: yy + 0.9, w: 1.8, h: 1.3 }]; }]
          ];
          for (var si = 0; si < sidesB.length; si++) {
            var sb = sidesB[si]; ops = [];
            for (k = 0; k < sb[2].length; k++) ops.push({ u: sb[2][k].u, w: sb[2][k].w, v: 0.35, h: 0.6, grill: true });
            for (i = 1; i <= L; i++) {
              var arrB = sb[3](fy(i));
              for (k = 0; k < arrB.length; k++) ops.push(Object.assign({}, arrB[k], { grill: i === 1 && k !== 1 }));
            }
            v.side(F[sb[0]], bandsB, ops, sb[1]);
          }
          var cy = top - 0.15, chB = 0.22, cp = 0.15;
          v.box(null, 'base', W + 2 * cp, chB, cp, 0, cy, D / 2 + cp / 2);
          v.box(null, 'base', W + 2 * cp, chB, cp, 0, cy, -D / 2 - cp / 2);
          v.box(null, 'base', cp, chB, D, W / 2 + cp / 2, cy, 0);
          v.box(null, 'base', cp, chB, D, -W / 2 - cp / 2, cy, 0);
          v.coreSeal(0, top);
          v.deck(top);
          v.coping(top + par);
          v.penthouse(-1.4, 1.4, D / 2 - T_WALL - 3.6, D / 2 - T_WALL, top, 2.4, 'wall', 'left');
          v.box(null, 'base', 1.8, 0.2, 1.3, W / 2 - T_WALL - 1.1, top + 0.1, -D / 2 + T_WALL + 0.9);
          v.box(null, 'tank', 1.6, 1.1, 1.2, W / 2 - T_WALL - 1.1, top + 0.2 + 0.55, -D / 2 + T_WALL + 0.9);
          v.pipe(W / 2 - 0.25, D / 2 + 0.07, top + par);
          v.deckTop = top; v.pitched = false;
          return v;
        }
        if (kind === 'C') {
          nUp = clamp(f - 2, 2, 3); // 필로티 + nUp층 + 징크 박공 다락층
          v = new VillaBuilder(id, 'C', W, D, seed, { sillPart: 'frame', copPart: 'zinc', full: full });
          F = v.F;
          var yL = FLOOR_H * (nUp + 1), yE = yL + 2.2, rise = 2.0, setb = Math.min(2.2, D * 0.22);
          var cwC = Math.min(4.0, W * 0.36);
          v.pilotis([-W / 2, -W / 2 + cwC, -D / 2, -D / 2 + Math.min(5.0, D * 0.46)], -W / 2 + cwC / 2);
          ops = [];
          for (k = 0; k < nUp; k++) {
            y = FLOOR_H + k * FLOOR_H;
            ops.push({ u: 0.8, v: y + 0.15, w: 1.8, h: 2.1, kind: 'french', grail: true },
                     { u: 3.6, v: y + 0.9, w: 1.2, h: 1.4 },
                     { u: 5.6, v: y + 0.15, w: 1.0, h: 2.2, kind: 'louver' },
                     { u: 7.6, v: y + 0.85, w: 3.8, h: 1.5 });
          }
          v.side(F.front, [{ part: 'wall', y0: FLOOR_H, y1: yL + 1.0 }], ops, 12.4);
          var lenS = F.right.len, fz = setb - T_WALL;
          ops = [];
          for (k = 0; k < nUp; k++) {
            y = FLOOR_H + k * FLOOR_H;
            ops.push({ u: 0.9, v: y + 0.9, w: 1.4, h: 1.4 }, { u: 4.3, v: y + 1.5, w: 0.6, h: 0.8 },
                     { u: 6.4, v: y + 0.9, w: 1.6, h: 1.4 }, { u: 9.3, v: y + 1.5, w: 0.9, h: 0.7 });
          }
          ops.push({ u: 5.0, v: yL + 0.8, w: 1.6, h: 1.0 });
          v.side(F.right, [
            { part: 'wall', y0: FLOOR_H, y1: yL },
            { part: 'wall', y0: yL, y1: yL + 1.0, u0: 0, u1: fz },
            { part: 'zinc', y0: yL, y1: yE, u0: fz + T_WALL, u1: lenS }
          ], ops, 11.0);
          v.tri(F.right, 'zinc', fz, lenS + T_WALL, yE, rise);
          ops = [];
          for (k = 0; k < nUp; k++) {
            y = FLOOR_H + k * FLOOR_H;
            ops.push({ u: 2.0, v: y + 1.0, w: 0.6, h: 1.2 }, { u: 6.2, v: y + 0.9, w: 1.4, h: 1.4 }, { u: 8.8, v: y + 0.9, w: 1.4, h: 1.4 });
          }
          ops.push({ u: 5.6, v: yL + 0.8, w: 1.4, h: 1.0 });
          v.side(F.left, [
            { part: 'wall', y0: FLOOR_H, y1: yL },
            { part: 'wall', y0: yL, y1: yL + 1.0, u0: lenS - fz, u1: lenS },
            { part: 'zinc', y0: yL, y1: yE, u0: 0, u1: lenS - fz - T_WALL }
          ], ops, 11.0);
          v.tri(F.left, 'zinc', -T_WALL, lenS - fz, yE, rise);
          ops = [];
          for (k = 0; k < nUp; k++) {
            y = FLOOR_H + k * FLOOR_H;
            ops.push({ u: 0.9, v: y + 0.9, w: 1.8, h: 1.4 }, { u: 4.3, v: y + 1.5, w: 0.7, h: 0.8 },
                     { u: 6.0, v: y + 0.9, w: 1.6, h: 1.4 }, { u: 10.0, v: y + 1.0, w: 0.6, h: 1.2 });
          }
          ops.push({ u: 2.0, v: yL + 0.8, w: 1.4, h: 1.0 }, { u: 8.0, v: yL + 0.8, w: 1.4, h: 1.0 });
          v.side(F.back, [{ part: 'wall', y0: FLOOR_H, y1: yL }, { part: 'zinc', y0: yL, y1: yE }], ops, 12.4);
          var FT = v.frame(-W / 2, D / 2 - setb, 0, W);
          v.side(FT, [{ part: 'zinc', y0: yL, y1: yE }], [
            { u: 1.4, v: yL + 0.05, w: 3.2, h: 2.0, kind: 'door', panes: 4 },
            { u: 7.4, v: yL + 0.8, w: 2.4, h: 1.2 }
          ], 12.4);
          v.coreSeal(FLOOR_H, yL);
          var attD = D - setb - 2 * T_WALL - 0.04;
          if (attD > 0.5) v.box(null, 'core', W - 2 * T_WALL - 0.04, yE - yL, attD, 0, (yL + yE) / 2, -setb / 2);
          v.deck(yL, [-W / 2 + T_WALL, W / 2 - T_WALL, D / 2 - setb, D / 2 - T_WALL]);
          var c = 0.035, chC = 0.07, cw = T_WALL + 2 * c, yc = yL + 1.0 + chC / 2;
          v.box(null, 'zinc', W + 2 * c, chC, cw, 0, yc, D / 2 - T_WALL / 2);
          var sl = (D / 2 - T_WALL - c) - (D / 2 - setb), sz = (D / 2 - setb) + sl / 2;
          v.box(null, 'zinc', cw, chC, sl, W / 2 - T_WALL / 2, yc, sz);
          v.box(null, 'zinc', cw, chC, sl, -W / 2 + T_WALL / 2, yc, sz);
          var zF = D / 2 - setb, zB = -D / 2, zM = (zF + zB) / 2, hd = (zF - zB) / 2, yR = yE + rise;
          var ang = Math.atan2(rise, hd), Lp = Math.hypot(rise, hd) + 0.45, th = 0.12, Wr = W + 0.5;
          var sidesRoof = [1, -1];
          for (var ri = 0; ri < 2; ri++) {
            var s = sidesRoof[ri], phi = s === 1 ? ang : Math.PI - ang;
            var dv = new THREE.Vector3(0, -Math.sin(ang), s * Math.cos(ang));
            var nv = new THREE.Vector3(0, Math.cos(ang), s * Math.sin(ang));
            var c0 = new THREE.Vector3(0, yR, zM).addScaledVector(dv, Lp / 2);
            var cP = c0.clone().addScaledVector(nv, th / 2);
            v.box(null, 'zinc', Wr, th, Lp, 0, cP.y, cP.z, phi);
            if (full) {
              var cS = c0.clone().addScaledVector(nv, th + 0.02);
              for (var rx = Math.ceil((-Wr / 2 + 0.1) / ZS) * ZS; rx <= Wr / 2 - 0.1; rx += ZS) {
                v.box(null, 'zinc', 0.035, 0.04, Lp, rx, cS.y, cS.z, phi);
              }
            }
            var ev = new THREE.Vector3(0, yR, zM).addScaledVector(dv, Lp);
            v.box(null, 'zinc', Wr, 0.12, 0.14, 0, ev.y - 0.02, ev.z + s * 0.05);
          }
          v.box(null, 'zinc', Wr, 0.12, 0.34, 0, yR + th + 0.03, zM);
          v.deckTop = yL; v.pitched = true;
          return v;
        }
        if (kind === 'D') {
          nUp = clamp(f - 1, 2, 4);
          v = new VillaBuilder(id, 'D', W, D, seed, { sillPart: 'frame', copPart: 'zinc', full: full });
          F = v.F; top = FLOOR_H * (nUp + 1); par = 1.0;
          var cwD = Math.min(3.8, W * 0.36);
          v.pilotis([-W / 2, -W / 2 + cwD, -D / 2, -D / 2 + Math.min(4.8, D * 0.46)], -W / 2 + cwD / 2);
          var bandsD = [{ part: 'wall', y0: FLOOR_H, y1: top + par }];
          ops = [];
          for (k = 0; k < nUp; k++) {
            y = FLOOR_H + k * FLOOR_H;
            ops.push({ u: 0.7, v: y + 0.15, w: 1.6, h: 2.1, kind: 'french', grail: true },
                     { u: 3.0, v: y + 0.9, w: 1.0, h: 1.4 },
                     { u: 4.6, v: y + 0.15, w: 0.9, h: 2.2, kind: 'louver' },
                     { u: 6.6, v: y + 0.85, w: 3.6, h: 1.5 });
          }
          v.side(F.front, bandsD, ops, 11.0);
          for (k = 0; k <= nUp; k++) v.box(F.front, 'base', W + 0.08, 0.2, 0.06, W / 2, FLOOR_H + k * FLOOR_H, 0.03);
          function perD(fn) { var arr = []; for (var kk = 0; kk < nUp; kk++) arr.push.apply(arr, fn(FLOOR_H + kk * FLOOR_H)); return arr; }
          v.side(F.right, bandsD, perD(function (yy) { return [{ u: 1.0, v: yy + 0.9, w: 1.4, h: 1.4 }, { u: 4.2, v: yy + 1.5, w: 0.6, h: 0.8 }, { u: 6.4, v: yy + 0.9, w: 1.4, h: 1.4 }, { u: 8.6, v: yy + 1.5, w: 0.6, h: 0.8 }]; }), 10.0);
          v.side(F.left, bandsD, perD(function (yy) { return [{ u: 1.8, v: yy + 1.0, w: 0.6, h: 1.2 }, { u: 5.8, v: yy + 0.9, w: 1.4, h: 1.4 }, { u: 8.0, v: yy + 0.9, w: 1.0, h: 1.4 }]; }), 10.0);
          v.side(F.back, bandsD, perD(function (yy) { return [{ u: 0.9, v: yy + 0.9, w: 1.8, h: 1.4 }, { u: 4.0, v: yy + 1.5, w: 0.7, h: 0.8 }, { u: 5.4, v: yy + 0.9, w: 1.2, h: 1.4 }, { u: 8.8, v: yy + 1.0, w: 0.6, h: 1.2 }]; }), 11.0);
          v.coreSeal(FLOOR_H, top);
          v.deck(top);
          v.coping(top + par);
          v.penthouse(-W / 2 + T_WALL + 0.1, -W / 2 + Math.min(3.6, W * 0.35), -D / 2 + T_WALL + 0.1, -D / 2 + Math.min(4.4, D * 0.42), top, 2.6, 'zinc', 'front');
          for (i = 0; i < 3; i++) {
            var acx = 0.6 + i * 1.15, acz = -D / 2 + T_WALL + 1.2;
            if (acx + 0.6 < W / 2 - T_WALL) {
              v.box(null, 'metal', 0.9, 0.1, 0.4, acx, top + 0.08, acz);
              v.box(null, 'ac', 0.9, 0.7, 0.35, acx, top + 0.13 + 0.35, acz);
              if (full) {
                var cAc = new THREE.CircleGeometry(0.24, 14);
                cAc.translate(acx - 0.1, top + 0.48, acz + 0.178);
                v.put('dark', cAc);
              }
            }
          }
          v.pipe(-W / 2 - 0.07, -D / 2 + 0.3, top + par);
          v.deckTop = top; v.pitched = false;
          return v;
        }
        // kind === 'E'
        nUp = clamp(f - 1, 2, 4);
        v = new VillaBuilder(id, 'E', W, D, seed, { sillPart: 'frame', copPart: 'zinc', full: full });
        F = v.F; top = FLOOR_H * (nUp + 1); par = 1.0;
        var yZ = FLOOR_H * nUp, cwE = Math.min(4.0, W * 0.36);
        v.pilotis([W / 2 - cwE, W / 2, -D / 2, -D / 2 + Math.min(5.0, D * 0.46)], W / 2 - cwE / 2);
        var bandsE = [{ part: 'wall', y0: FLOOR_H, y1: yZ }, { part: 'zinc', y0: yZ, y1: top + par }];
        ops = [];
        for (k = 0; k < nUp; k++) {
          y = FLOOR_H + k * FLOOR_H;
          ops.push({ u: 0.9, v: y + 0.7, w: 3.4, h: 1.7, pframe: k < nUp - 1, sill: false },
                   { u: 5.0, v: y + 0.15, w: 0.9, h: 2.2, kind: 'louver' },
                   { u: 6.6, v: y + 0.15, w: 1.6, h: 2.1, kind: 'french', grail: true },
                   { u: 9.4, v: y + 0.9, w: 2.4, h: 1.4 });
        }
        v.side(F.front, bandsE, ops, 12.8);
        function perE(fn) { var arr = []; for (var kk = 0; kk < nUp; kk++) arr.push.apply(arr, fn(FLOOR_H + kk * FLOOR_H)); return arr; }
        v.side(F.right, bandsE, perE(function (yy) { return [{ u: 0.9, v: yy + 0.9, w: 1.6, h: 1.4 }, { u: 3.8, v: yy + 1.5, w: 0.7, h: 0.8 }, { u: 8.0, v: yy + 1.0, w: 0.6, h: 1.2 }]; }), 10.6);
        v.side(F.left, bandsE, perE(function (yy) { return [{ u: 1.0, v: yy + 0.9, w: 1.6, h: 1.4 }, { u: 4.4, v: yy + 1.5, w: 0.7, h: 0.8 }, { u: 6.6, v: yy + 0.9, w: 1.6, h: 1.4 }, { u: 9.2, v: yy + 1.3, w: 0.9, h: 0.8 }]; }), 10.6);
        v.side(F.back, bandsE, perE(function (yy) { return [{ u: 1.8, v: yy + 1.0, w: 0.6, h: 1.2 }, { u: 5.0, v: yy + 0.9, w: 1.6, h: 1.4 }, { u: 8.0, v: yy + 1.5, w: 0.7, h: 0.8 }, { u: 9.8, v: yy + 0.9, w: 1.8, h: 1.4 }]; }), 12.8);
        v.coreSeal(FLOOR_H, top);
        v.deck(top);
        v.coping(top + par);
        v.penthouse(W / 2 - Math.min(3.8, W * 0.35), W / 2 - T_WALL - 0.1, -D / 2 + T_WALL + 0.1, -D / 2 + Math.min(4.6, D * 0.44), top, 2.6, 'wall', 'front');
        v.deckTop = top; v.pitched = false;
        return v;
      }

      var FRAME_COL = { A: [0.73, 0.71, 0.68], B: [0.81, 0.79, 0.75], C: [0.23, 0.24, 0.26], D: [0.18, 0.20, 0.21], E: [0.20, 0.22, 0.23] };
      var TANK_COL  = { A: [0.79, 0.80, 0.82], B: [0.49, 0.65, 0.71] };

      // 한 채를 공용 묶음 배치(bins)에 밀어 넣기
      function emitVillaBlock(b, lot, kind, full, flip) {
        var id = kind + '_' + lot.seed + '_' + Math.round(lot.x) + '_' + Math.round(lot.z);
        var v = makeVillaBlock(kind, lot.w, lot.d, lot.f, lot.seed, id, full);
        lot.top = v.deckTop;
        lot.pitched = v.pitched;
        var h0 = vbHash(id), h1v = vbHash(id + 'c');
        // 집마다 은은한 색 차이(벽돌·석재 고유 색을 해치지 않는 범위)
        var kLum = 0.92 + (h1v % 17) * 0.01;
        var kWarm = ((h0 % 9) - 4) * 0.012;
        var wTint = [clamp(kLum * (1 + kWarm), 0.84, 1.08), clamp(kLum, 0.84, 1.08), clamp(kLum * (1 - kWarm), 0.84, 1.08)];
        // 옛 회색 벽돌(gray) · 흰 미장(stucco) 자리의 구옥은 약간 더 차분/밝게
        if (lot.type === 'gray' && (kind === 'A' || kind === 'B')) wTint = [0.76 * kLum, 0.79 * kLum, 0.83 * kLum];
        if (lot.type === 'stucco' && (kind === 'A' || kind === 'B')) wTint = [1.06, 1.05, 1.03];
        var bLum = 0.93 + ((h0 >>> 8) % 15) * 0.01;
        var bTint = [bLum, bLum, bLum];

        b.at(lot.x, 0, lot.z, lot.rot);
        var parts = Object.keys(v.geos);
        for (var pi = 0; pi < parts.length; pi++) {
          var p = parts[pi], list = v.geos[p];
          var mat = (p === 'wall' || p === 'base' || p === 'zinc') ? TMAT[kind][p] : MATS[p];
          if (!mat) continue;
          var tx = (p === 'wall' || p === 'base' || p === 'zinc') ? TEX[kind][p] : (p === 'deck' ? DECK_TX : null);
          var ox = (tx && !tx.fixed) ? ((vbHash(id + p) % 97) / 97) * tx.mx : 0;
          var oy = (tx && !tx.fixed) ? ((vbHash(p + id) % 89) / 89) * tx.my : 0;
          for (var gi = 0; gi < list.length; gi++) {
            var g = list[gi];
            if (p !== 'glass' && p !== 'dark') boxUV(g, ox, oy);
            if (flip) mirrorGeoX(g);
            if (p === 'wall') paintVCol(g, wTint);
            else if (p === 'base') paintVCol(g, bTint);
            else if (p === 'frame') paintVCol(g, FRAME_COL[kind]);
            else if (p === 'tank') paintVCol(g, TANK_COL[kind] || TANK_COL.A);
            b.add(mat, g);
          }
        }
      }

      VB = { emit: emitVillaBlock, hash: vbHash };
      return VB;
    }

    function buildVilla() {
      PATHS.length = 0; PTS.length = 0;
      if (!VT.red) villaTypes();
      var KX = [-3, -2, -1, 0, 1, 2, 3];
      function sxc(k, north) { return (north ? -1.5 : 5.3) + 62 * k; }
      var SZ = [], ki, j, i;
      for (ki = -7; ki <= 2; ki++) SZ.push({ c: -6.65 + 35.4 * ki, hw: ki === -4 ? 6 : 3 });
      var MAIN = 7, X0 = -192, X1 = 196, Z0 = SZ[0].c, Z1 = SZ[SZ.length - 1].c;
      addGround(-1300, 1300, -1300, 1300, townTex, 14, 0, 0);
      var asph = tex(256, 256, function (g, W, H) {
        var r = rng(41); g.fillStyle = '#5b5c5e'; g.fillRect(0, 0, W, H);
        for (var ai = 0; ai < 5000; ai++) { g.fillStyle = 'hsl(220 2% ' + lerp(30, 42, r()) + '%)'; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
        for (ai = 0; ai < 5; ai++) { g.fillStyle = 'hsla(220,3%,' + lerp(26, 32, r()) + '%,.5)'; g.fillRect(r() * W * 0.7, r() * H * 0.8, 20 + r() * 50, 8 + r() * 22); }
      });
      function alley(cx, cz, len, w, alongX) {
        var g = trackGeo(new THREE.PlaneGeometry(w, len)); g.rotateX(-Math.PI / 2);
        var t = asph.clone(); t.needsUpdate = true; t.repeat.set(w / 8, len / 8); texList.push(t);
        var m = new THREE.Mesh(g, trackMat(macro(new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 0)));
        m.position.set(cx, 0.03, cz); if (alongX) m.rotation.y = Math.PI / 2; m.receiveShadow = true; SET.add(m);
      }
      for (i = 0; i < KX.length; i++) {
        alley(sxc(KX[i], true),  SZ[MAIN].c - 3 - 750, 1500, 5, false);
        alley(sxc(KX[i], false), SZ[MAIN].c + 3 + 750, 1500, 5, false);
      }
      for (i = 0; i < SZ.length; i++) {
        if (SZ[i].hw > 3) addRoad(0, SZ[i].c, 1500, SZ[i].hw * 2, true);
        else alley(0, SZ[i].c, 1500, SZ[i].hw * 2, true);
      }

      // 집: 골목 사이 한 칸에 두 줄. 맞은편 줄은 손으로 놓음(시험판 3차 구도 그대로)
      var names = ['red', 'red', 'red', 'ocher', 'gray', 'stucco', 'stone', 'stone', 'char'], lots = [], id = 0;
      function lot(o) {
        var t = VT[o.type];
        o.seed = (++id * 7) % 37 + 1;
        o.f = o.f || (t.neo ? (R() < 0.7 ? 5 : 4) : (R() < 0.15 ? 2 : R() < 0.55 ? 3 : 4));
        o.roof = R() < t.green ? Math.floor(R() * 3) : 3 + Math.floor(R() * 2);
        o.tank = !t.neo && R() < 0.5 ? (R() < 0.3 ? 2 : 1) : 0;
        var dist = Math.hypot(o.x, o.z + 10);
        o.detail = dist < 150; o.far = dist > 190;
        o.fence = !t.neo && o.detail && R() < 0.5;
        lots.push(o);
      }
      for (i = 0; i < KX.length - 1; i++) for (j = 0; j < SZ.length - 1; j++) {
        var north = j < MAIN, xa = sxc(KX[i], north) + 2.5, xb = sxc(KX[i + 1], north) - 2.5;
        var za = SZ[j].c + SZ[j].hw, zb = SZ[j + 1].c - SZ[j + 1].hw, rowD = (zb - za - 2.2) / 2;
        for (var row = 0; row <= 1; row++) {
          var hero = j === MAIN - 1 && row === 0, zf = zb - 1.2 - 5.5;
          if (hero && i === 2) {
            var H2 = [[-16.5, -4.8, 'red', 4], [-31, -18.3, 'stone', 5], [-43.5, -32.8, 'gray', 3], [-60.2, -45.3, 'ocher', 4]];
            for (var hi = 0; hi < H2.length; hi++) lot({ x: (H2[hi][0] + H2[hi][1]) / 2, z: zf, w: H2[hi][1] - H2[hi][0], d: 11, rot: 0, type: H2[hi][2], f: H2[hi][3] });
            continue;
          }
          var c = xa + 0.8, end = xb - 0.8, first = true;
          if (!north && i === 2 && j === MAIN && row === 1) end = -10.8;
          if (hero && i === 3) { lot({ x: 7.7, z: zf, w: 11.8, d: 11, rot: 0, type: 'ocher', f: 3 }); c = 15.4; }
          while (end - c > 7) {
            var w = lerp(7.4, 15.6, R()), rem = end - c;
            if (rem < w + 9) w = rem > 17.5 ? (rem - 1.8) / 2 : rem;
            var d = Math.min(lerp(10.2, 11.8, R()), rowD - 1.2), type = names[Math.floor(R() * names.length)];
            if (!north && i === 3 && j === MAIN && row === 1 && first) {
              lot({ x: c + 0.4 + d / 2, z: za + 1.2 + 5.8, w: 11.6, d: d, rot: -90, type: 'stone', f: 4 });
              c += d + 0.4 + 1.8;
            } else {
              lot({ x: c + w / 2, z: row ? za + 1.2 + d / 2 : zb - 1.2 - d / 2, w: w, d: d, rot: row ? 180 : 0, type: type });
              c += w + lerp(1.4, 2.4, R());
            }
            first = false;
          }
        }
      }

      // [2단계 완성] 3단계 거리 분리(코앞 0~55m 입체 6종 · 중경 55~190m 4종 · 원경 190m+ 초경량) + 나노바나나3 9종 외벽
      var vbNear = batch(), vbMid = batch(), vbFar = batch();
      function pickNearSpec(lv, detail) {
        // 창 맞은편 핵심 줄(hero, z ≈ -16.4): 한국 주택가 6가지 유형과 2단계 실사 외벽을 골고루 배치
        if (Math.abs(lv.z + 16.4) < 1.2) {
          if (Math.abs(lv.x - 7.7) < 2.2)   return { type: 'shop',    W: lv.w, D: lv.d, floors: 4, shops: 1, corner: true, shopSkin: 'concrete', wallSkin: 'ocher_brick', seed: lv.seed, detail: detail };
          if (Math.abs(lv.x + 10.7) < 2.2)  return { type: 'oldRed',  W: lv.w, D: lv.d, floors: 4, gray: false, semi: true, seed: lv.seed, detail: detail };
          if (Math.abs(lv.x - 21.8) < 2.6)  return { type: 'narrow',  W: clamp(lv.w, 7.6, 8.6), D: lv.d, floors: 5, roof: 'mono', finish: 'vert_tile', seed: lv.seed, detail: detail };
          if (Math.abs(lv.x + 24.6) < 2.2)  return { type: 'pilotis', W: lv.w, D: lv.d, floors: 4, finish: 'stone', attic: true, seed: lv.seed, detail: detail };
          if (Math.abs(lv.x + 38.1) < 2.6)  return { type: 'house2',  W: lv.w, D: lv.d, floors: 2, roof: 'hip', wallSkin: 'stucco', seed: lv.seed, detail: detail };
          if (Math.abs(lv.x + 52.7) < 3.0)  return { type: 'oldOcher',W: lv.w, D: lv.d, floors: 3, semi: false, tileEave: true, seed: lv.seed, detail: detail };
        }
        if (lv.rot === -90 && Math.abs(lv.x - 14.7) < 2.4) {
          return { type: 'pilotis', W: lv.w, D: lv.d, floors: 4, finish: 'brick', seed: lv.seed, detail: detail };
        }
        var h = Math.abs((lv.seed * 73 + Math.round(lv.x * 3) * 19 + Math.round(lv.z * 5) * 31)) % 100;
        var type = h < 20 ? 'oldRed' : h < 34 ? 'oldOcher' : h < 46 ? 'house2' : h < 62 ? 'narrow' : h < 80 ? 'shop' : 'pilotis';
        var wUse = lv.w;
        var fUse = lv.f;
        if (type === 'narrow') { wUse = clamp(lv.w, 7.2, 8.6); fUse = (h % 2 === 0) ? 5 : 4; }
        else if (type === 'house2') { fUse = 2; }
        else if (type === 'shop') { fUse = clamp(lv.f, 3, 5); }
        else if (type === 'pilotis') { fUse = clamp(lv.f, 4, 5); }
        var spec = { type: type, W: wUse, D: lv.d, floors: fUse, seed: lv.seed, detail: detail };
        if (type === 'narrow') spec.finish = ['vert_tile', 'concrete', 'stucco', 'white_stone', 'dark_brick', 'stone'][h % 6];
        if (type === 'house2') spec.wallSkin = ['stucco', 'red_brick', 'stucco', 'ocher_brick'][h % 4];
        if (type === 'shop') {
          spec.wallSkin = ['stucco', 'red_brick', 'stone', 'ocher_brick', 'vert_tile'][h % 5];
          spec.shopSkin = ['concrete', 'concrete', 'dark_granite', 'alu_panel'][h % 4];
        }
        if (type === 'pilotis') spec.finish = ['stone', 'brick', 'stoneZinc'][h % 3];
        return spec;
      }
      function pickMidKind(lv) {
        var h = Math.abs((lv.seed * 53 + Math.round(lv.x) * 17 + Math.round(lv.z) * 29)) % 100;
        return h < 24 ? 'gableHouse' : h < 62 ? 'dasedae' : h < 80 ? 'shopHouse' : 'villaP';
      }

      for (i = 0; i < lots.length; i++) {
        var lv = lots[i], distL = Math.hypot(lv.x, lv.z + 10);
        var isHero = (Math.abs(lv.z + 16.4) < 1.2 && Math.abs(lv.x) < 58) || (lv.rot === -90 && distL < 28);
        var inVista = Math.abs(lv.x) < 15 && lv.z < 5 && lv.z > -62;
        var res;
        if (isHero || distL < 52 || inVista) {
          var det = (isHero && distL < 26) ? 2 : (distL < 38 ? 1 : 0);
          res = RB.buildNearVilla(pickNearSpec(lv, det));
          lv.top = res.deckTop || res.H;
          lv.pitched = !!res.pitched;
          rbEmitToBatch(distL < 54 ? vbNear : vbMid, res, lv.x, lv.z, lv.rot);
        } else {
          var isFarLot = distL > 185;
          res = RB.buildMidBuilding(pickMidKind(lv), { W: lv.w, D: lv.d, floors: lv.f, seed: lv.seed, far: isFarLot });
          lv.top = res.deckTop || res.H;
          lv.pitched = !!res.pitched;
          rbEmitToBatch(isFarLot ? vbFar : vbMid, res, lv.x, lv.z, lv.rot);
        }
      }
      // 동네 너머 원경 아파트 스카이라인 (초경량 far 판 7동 · z=-490~-560m 공기 안개 속 원경, 뒷산 실루엣 보존)
      for (var ai2 = 0; ai2 < 7; ai2++) {
        var aKind = (ai2 % 3 === 1) ? 'aptTower' : 'aptSlab';
        var aRes = RB.buildMidBuilding(aKind, { seed: 700 + ai2, far: true });
        rbEmitToBatch(vbFar, aRes, -370 + ai2 * 118, -495 - (ai2 % 3) * 35, (ai2 % 2) ? 0 : 12);
      }
      vbMid.at(0, 0, 0).box(rbMatFor('base', 'granite'), 11.2, 1.1, 0.2, -3.8, 0.55, -3.5);

      function finishVillaMeshes(ms, isNear) {
        for (var mi = 0; mi < ms.length; mi++) {
          var vm = ms[mi];
          if (vm.material === contactMat) {
            vm.castShadow = false; vm.receiveShadow = false; vm.renderOrder = 2;
            continue;
          }
          if (!isNear || (vm.material && vm.material.userData.vbNoShadow)) vm.castShadow = false;
          if (vm.material && vm.material.userData.vbOcc) SET.userData.occ.push(vm);
        }
      }
      finishVillaMeshes(vbNear.flush(true), true);
      finishVillaMeshes(vbMid.flush(false), false);
      finishVillaMeshes(vbFar.flush(false), false);

      SET.userData.bldCount += lots.length;
      ourBlock(12, 15.6, 10);

      // 마당 나무 · 옥상 화분
      for (i = 0; i < KX.length - 1; i++) for (j = 0; j < SZ.length - 1; j++) {
        var n2 = j < MAIN, xa2 = sxc(KX[i], n2) + 6.5, xb2 = sxc(KX[i + 1], n2) - 6.5;
        var zm = (SZ[j].c + SZ[j].hw + SZ[j + 1].c - SZ[j + 1].hw) / 2;
        if (Math.hypot((xa2 + xb2) / 2, zm + 10) > 170 || (i === 2 && j === MAIN)) continue;
        for (var k = 0; k < 3; k++) put(R() < 0.5 ? 'A' : 'B', lerp(xa2, xb2, R()), zm + lerp(-0.6, 0.6, R()), lerp(0.5, 0.74, R()));
      }
      for (i = 0; i < lots.length; i++) {
        var lv0 = lots[i];
        if (lv0.detail && lv0.rot !== -90 && R() < 0.28 && !lv0.pitched) {
          var sz0 = (R() < 0.5 ? 1 : -1) * (lv0.d / 2 - 0.85);
          for (var fk = 0; fk < 4; fk++) put(R() < 0.6 ? 'S' : 'F', lv0.x + lerp(-lv0.w / 2 + 1, lv0.w / 2 - 1, R()), lv0.z + sz0 + lerp(-0.25, 0.25, R()), lerp(0.45, 0.7, R()), lv0.top + 0.12);
        }
      }
      plant();

      // 전봇대 · 전선(창 앞에서 멀어지는 세로 골목 따라)
      var PO = [], PO2 = [], pz, px;
      for (pz = SZ[MAIN].c - 20.5; pz > -260; pz -= 35.4) PO.push([-4.35, pz]);
      PO.sort(function (p, q) { return p[1] - q[1]; });
      for (px = -160; px <= 180; px += 34) PO2.push([px, SZ[5].c - 3.3]);
      (function () {
        var pParts = [
          new THREE.CylinderGeometry(0.12, 0.16, 9.4, 8).translate(0, 4.7, 0),
          new THREE.BoxGeometry(1.7, 0.1, 0.1).translate(0, 8.7, 0),
          new THREE.BoxGeometry(1.2, 0.08, 0.08).translate(0, 7.9, 0),
          new THREE.BoxGeometry(1.1, 0.07, 0.07).translate(0.55, 6.36, 0)
        ];
        var pg = trackGeo(mergeGeos(THREE, pParts, false));
        for (var pi = 0; pi < pParts.length; pi++) pParts[pi].dispose();
        var all = [];
        for (pi = 0; pi < PO.length; pi++) all.push([PO[pi][0], PO[pi][1], 0]);
        for (pi = 0; pi < PO2.length; pi++) all.push([PO2[pi][0], PO2[pi][1], -90]);
        var im = new THREE.InstancedMesh(pg, trackMat(new THREE.MeshStandardMaterial({ color: 0x9b9a95, roughness: 0.9 })), all.length);
        for (pi = 0; pi < all.length; pi++) {
          dummy.position.set(all[pi][0], 0, all[pi][1]); dummy.rotation.set(0, all[pi][2] * D2R, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          im.setMatrixAt(pi, dummy.matrix);
        }
        im.castShadow = true; im.frustumCulled = false; SET.add(im);
        var P = [];
        function wire(a, b, y, off, ox) {
          var wx0, wy0, wz0;
          for (var wk = 0; wk <= 10; wk++) {
            var u0 = wk / 10, x = lerp(a[0], b[0], u0) + (ox ? off : 0), z = lerp(a[1], b[1], u0) + (ox ? 0 : off), yy = y - 0.55 * 4 * u0 * (1 - u0);
            if (wk) P.push(wx0, wy0, wz0, x, yy, z);
            wx0 = x; wy0 = yy; wz0 = z;
          }
        }
        var w1 = [[8.75, -0.7], [8.75, 0.7], [7.95, -0.5], [7.95, 0.5], [7.1, 0]];
        var w2 = [[8.75, -0.7], [8.75, 0.7], [7.95, 0]];
        for (pi = 0; pi < PO.length - 1; pi++) for (var wj = 0; wj < w1.length; wj++) wire(PO[pi], PO[pi + 1], w1[wj][0], w1[wj][1], true);
        for (pi = 0; pi < PO2.length - 1; pi++) for (wj = 0; wj < w2.length; wj++) wire(PO2[pi], PO2[pi + 1], w2[wj][0], w2[wj][1], false);
        var lg = trackGeo(new THREE.BufferGeometry()); lg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        var ls = new THREE.LineSegments(lg, trackMat(new THREE.LineBasicMaterial({ color: 0x1c1d20, transparent: true, opacity: 0.8, depthWrite: false })));
        ls.frustumCulled = false; SET.add(ls);
      })();
      var poLamps = [];
      for (i = 0; i < PO.length; i++) poLamps.push([PO[i][0] + 1.0, PO[i][1]]);
      for (i = 0; i < PO2.length; i++) poLamps.push([PO2[i][0], PO2[i][1] + 1.0]);
      lampsAt(poLamps, 6.3, 17, false);
      (function () {
        var L = [[6.9, 22]], xs = [-50, -21, 33, 62, 96, -84, -118];
        for (var xi = 0; xi < xs.length; xi++) L.push([xs[xi], -9.4]);
        for (var si = 0; si < SZ.length; si++) if (SZ[si].c < -20) for (var lx = -150; lx <= 170; lx += 54) L.push([lx + 9, SZ[si].c - SZ[si].hw + 0.3]);
        lampsAt(L, 4.6, 15, true);
      })();

      // 세워 둔 차 — 가까운 차(110m 안)는 뺀다(추후 블렌더 부품 교체 자리, 문서 #1009 0·1번)
      (function () {
        var L = [], xs = [-46, -40.2, -30, -17.5, 13.2, 19, 30.5, 44, 49.8], zs = [-24.5, -52, -58];
        for (var xi = 0; xi < xs.length; xi++) L.push([xs[xi] + lerp(-0.4, 0.4, R()), -8.6, R() < 0.5 ? 0 : 180]);
        for (var zi = 0; zi < zs.length; zi++) L.push([0.0, zs[zi] + lerp(-0.5, 0.5, R()), R() < 0.5 ? 90 : -90]);
        L.push([6.85, 14, 90]);
        for (var li = 0; li < lots.length; li++) {
          var v = lots[li];
          if (v.detail && Math.hypot(v.x, v.z + 10) < 95 && VT[v.type].neo && v.f >= 4 && (v.rot === 0 || v.rot === 180)) {
            var sxs = [0.18, 0.36];
            for (var si = 0; si < 2; si++) if (R() < 0.7) L.push([v.x + (v.rot ? -1 : 1) * sxs[si] * v.w, v.z + (v.rot ? -1 : 1) * 1.2, 90]);
          }
        }
        for (var k = 0; k < 12; k++) { var s = SZ[1 + Math.floor(R() * 5)]; L.push([lerp(-150, 170, R()), s.c - s.hw + 1.1, 0]); }
        var farCars = L.filter(function (q) { return Math.hypot(q[0], q[1] + 10) > 110; });
        cars(farCars);
      })();

      // 동네 뒷산 · 먼 아파트 두 무리 · 먼 동네
      var rv = mkRidged(78), lv = mkNoise(77);
      function Hv(x, z) {
        var u0 = (x + 80) / 720, v0 = (z + 880) / 440, q = u0 * u0 + v0 * v0;
        if (q >= 1) return 0;
        var s = 1 - q, e = s * s * (3 - 2 * s);
        return 215 * e * (0.3 + 0.7 * rv(x / 460 + 1.7, z / 460 + 4.2)) * (0.7 + 0.3 * lv(x / 600, z / 600));
      }
      var MV = RedamMountain.mountain(Hv, { r0: 420, r1: 1500, a0: -1.15, a1: 0.95, rock: 0.4, macro: macroTex, trails: false });
      trackMountObj(MV.mesh); SET.add(MV.mesh);
      SET.userData.onSun.push(function (wxSun, force) { MV.onSun(wxSun, force, sunDir); });
      var APT = [
        { x: 262, z: -330, w: 33.6, f: 24 }, { x: 318, z: -372, w: 50.4, f: 27, rot: 90 }, { x: 228, z: -408, w: 50.4, f: 26 },
        { x: 300, z: -452, w: 33.6, f: 23 }, { x: 372, z: -318, w: 50.4, f: 25 },
        { x: -268, z: -168, w: 50.4, f: 22, rot: 90 }, { x: -322, z: -226, w: 33.6, f: 25 }, { x: -262, z: -268, w: 50.4, f: 24 }, { x: -356, z: -150, w: 33.6, f: 21, rot: 90 }
      ];
      for (i = 0; i < APT.length; i++) addBuilding({ x: APT[i].x, z: APT[i].z, w: APT[i].w, f: APT[i].f, rot: APT[i].rot || 0, near: false }, 40 + i);
      townBoxes(function (x, z) {
        if (x > X0 - 8 && x < X1 + 8 && z > Z0 - 8 && z < Z1 + 8) return true;
        if (Hv(x, z) > 0 || Math.abs(z - SZ[3].c) < 20) return true;
        for (var ai = 0; ai < APT.length; ai++) if (Math.hypot(APT[ai].x - x, APT[ai].z - z) < 46) return true;
        return false;
      }, -690, 690, -700, 330);

      // [#285] 주택가 4가지 구성 기법 연결
      (function addVillaComp() {
        var cg = ensureCompGroups();
        // ② 주택가 골목 너머 2겹 뒷산 공기층
        buildLayeredRidges(cg.mountain, {
          layers: [
            { r: 1250, yBase: 0, hMin: 110, hMax: 270, haze: 0.52, mistAmt: 0.45, seed: 521, freq: 720, col: 0x304a34, waveFreq: 5.0, phase: 0.9, segs: 110, rows: 4 },
            { r: 2100, yBase: 0, hMin: 210, hMax: 420, haze: 0.76, mistAmt: 0.45, seed: 547, freq: 1020, col: 0x3b5349, waveFreq: 3.8, phase: 2.3, segs: 100, rows: 4 }
          ]
        });
        // ③ 원경 아파트 + 가까운 빌라 옥상 잡동사니 (물탱크·안테나·실외기)
        var vRoofs = [];
        for (var vi = 0; vi < lots.length; vi++) {
          var lv2 = lots[vi];
          if (!lv2.pitched && Math.hypot(lv2.x, lv2.z + 10) < 160 && lv2.top) {
            vRoofs.push({ x: lv2.x, y: lv2.top, z: lv2.z, w: lv2.w * 0.85, d: lv2.d * 0.85, rot: lv2.rot || 0, isHigh: false, isShop: false });
          }
        }
        for (vi = 0; vi < APT.length; vi++) {
          vRoofs.push({ x: APT[vi].x, y: APT[vi].f * FLOOR_H + 1.1, z: APT[vi].z, w: APT[vi].w, d: 13.2, rot: APT[vi].rot || 0, isHigh: true, isShop: false });
        }
        buildRooftopClutter(cg.city, vRoofs, 5101);

        // ④ 주택가 골목 '사람 사는 흔적': 주황색 골목 반사경(볼록거울 · 3층 시선 반영) · 전봇대 변압기 · 맞은편 빌라 외벽 실외기 · 표지판
        var mirPoleG = trackGeo(new THREE.CylinderGeometry(0.045, 0.05, 3.8, 6).translate(0, 1.9, 0));
        var mirRimG = trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.09, 16).rotateX(Math.PI / 2).translate(0, 3.65, 0));
        var mirGlassG = trackGeo(new THREE.CircleGeometry(0.36, 14).translate(0, 3.65, 0.05));
        var mirrors = [[-3.7, -12.8, 22], [3.5, -15.5, -24], [-3.8, -44.0, 18], [3.5, -45.5, -20]];
        var mMp = new THREE.InstancedMesh(mirPoleG, trackMat(new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.55, metalness: 0.45 })), mirrors.length);
        var mMr = new THREE.InstancedMesh(mirRimG, trackMat(new THREE.MeshStandardMaterial({ color: 0xd96624, roughness: 0.42 })), mirrors.length);
        var mMg = new THREE.InstancedMesh(mirGlassG, trackMat(new THREE.MeshStandardMaterial({ color: 0xd8e4ee, roughness: 0.08, metalness: 0.88 })), mirrors.length);
        for (vi = 0; vi < mirrors.length; vi++) {
          dummy.position.set(mirrors[vi][0], 0, mirrors[vi][1]); dummy.rotation.set(0, mirrors[vi][2] * D2R, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          mMp.setMatrixAt(vi, dummy.matrix); mMr.setMatrixAt(vi, dummy.matrix); mMg.setMatrixAt(vi, dummy.matrix);
        }
        mMp.frustumCulled = mMr.frustumCulled = mMg.frustumCulled = false;
        cg.near.add(mMp, mMr, mMg);

        // 기존 전봇대에 회색 주상변압기 + 까만 통신함 부착
        var trG = trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.82, 8));
        var trM = new THREE.InstancedMesh(trG, trackMat(new THREE.MeshStandardMaterial({ color: 0x6a7078, roughness: 0.65, metalness: 0.25 })), PO.length);
        for (vi = 0; vi < PO.length; vi++) {
          dummy.position.set(PO[vi][0] + 0.30, 6.8, PO[vi][1]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          trM.setMatrixAt(vi, dummy.matrix);
        }
        trM.frustumCulled = false; cg.near.add(trM);

        // 골목 표지판 (주차금지 / 일방통행)
        addParkFurniture(cg.near, [], [[-3.6, -11.4], [-2.5, -11.4], [3.2, -11.4]], [[-3.7, -14.2, 0, 0x204d82], [3.3, -24.5, 0, 0x8f2d24]], []);

        // 맞은편 가까운 빌라 외벽 에어컨 실외기 군집
        var acG = trackGeo(new THREE.BoxGeometry(0.82, 0.56, 0.32));
        var acList = [];
        for (vi = 0; vi < lots.length; vi++) {
          var lvv = lots[vi];
          if (Math.hypot(lvv.x, lvv.z + 10) > 65 || lvv.rot !== 0) continue;
          for (var fl = 1; fl < Math.min(lvv.f, 4); fl++) {
            acList.push([lvv.x - lvv.w * 0.34, fl * FLOOR_H + 0.55, lvv.z + lvv.d * 0.5 + 0.22]);
            if ((vi + fl) % 2 === 0) acList.push([lvv.x + lvv.w * 0.34, fl * FLOOR_H + 0.55, lvv.z + lvv.d * 0.5 + 0.22]);
          }
        }
        if (acList.length) {
          var mAc = new THREE.InstancedMesh(acG, trackMat(new THREE.MeshStandardMaterial({ color: 0xdcdad4, roughness: 0.68 })), acList.length);
          for (vi = 0; vi < acList.length; vi++) {
            dummy.position.set(acList[vi][0], acList[vi][1], acList[vi][2]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
            mAc.setMatrixAt(vi, dummy.matrix);
          }
          mAc.frustumCulled = false; cg.near.add(mAc);
        }
      })();
    }


    // [클로드 3단계 산뷰 뼈대 모듈: claude_mountain/stage3_mountain_patch.js (문서 #1035)]
/* ════════════════════════════════════════════════════════════════════════
   ▼▼▼ 합칠 부분 (여기부터 ▲까지 통째로 옮기면 됨 — THREE 하나만 받음) ▼▼▼
   리담 · 창밖 산 뼈대 (12-09, 클로드) — 문서 #1032 3단계 클로드 몫

   ■ 한 번에 부르는 법 (산뷰 세트 buildMount 안, 기존 mountain(H, {...}) 한 줄을 바꿈)
       const MS = RedamMountain.buildMountSet({ H, macro: macroTex });   // H = buildMount 안의 높이 함수 그대로
       SET.add(MS.group);
       SET.userData.onSun.push(function (wxSun, force) { MS.onSun(wxSun, force, sunDir); });
     · H를 안 주면 RedamMountain.makeMountH() — buildMount()의 H와 같은 식 · 같은 씨앗(41~45).
     · macro를 안 주면 모듈이 작은 반복 깨기 그림을 스스로 만듦(앱에서는 macroTex를 주면 기존과 같은 얼룩).
   ■ 따로 부르는 법
       const T = RedamMountain.mountain(H, { r0, r1, a0, a1, bands, rock, macro });   // 지형 (기존 mountain(H, o)와 같은 자리)
       const B = RedamMountain.buildBoulders(T, { count: 72 });                       // 절벽 화강암 바위 (InstancedMesh 3개)
       const C = RedamMountain.buildRidgeCards(T, { eye: 10, maxCards: 1100 });       // 능선 숲 뭉치 판 (InstancedMesh 1개)
     · 아파트·도시 세트 뒷산(r0 420 / 1380)도 mountain(H, { r0, r1, a0, a1, rock: 0.4 })로 바로 됨 — bands를 안 주면 칸을 저절로 나눔.
   ■ 좌표 · 구도 (기존과 같음)
     창 기준 원점 (0,0,0), 정면 -Z, 위 +Y, 단위 m. 꼭짓점 x = sin(a)·r, z = -cos(a)·r. 산뷰는 r 58 ~ 3300 m, a -2.62 ~ +2.62 rad.
   ■ 가볍게 한 방법 (기존 rings 124 × segs 380 ≈ 9.4만 → 약 2.9만 삼각형)
     · 고리(r)는 띠마다 따로: 58~118 m 평지 4줄 / 118~480 m 앞 능선 26줄 / 480~1250 m 중간 능선 18줄 / 1250~3300 m 먼 산 12줄
     · 각도는 정면(-Z)에 촘촘하고 옆·뒤로 갈수록 넓게(warp 0.42). 먼 산 띠는 각도 칸도 절반 — 띠 사이는 꿰매어 틈이 없음.
     · 꼭짓점이 모두 높이 0 이하인 칸은 버림(기존과 같음).
   ■ 기존과 맞춘 것
     · aSun(꼭짓점 골짜기 그늘, 해가 3° 넘게 움직일 때만 다시 계산) · uShadeK(해 세기) — 결과의 onSun(wxSun, force, sunDir)
     · aRock(경사·높이로 미리 잰 암벽 몫 — 기존 식과, 중간 경사 윗부분·고지대 식 중 큰 값) · color(숲 얼룩 · 소나무 무리 색, 기존 식 그대로) · receiveShadow
     · uv = 월드 m (x, z) — 셰이더는 uv 대신 월드 위치로 그림을 깔기 때문에 산을 옮겨도 무늬가 따라오지 않음.
   ■ 그림 갈아 끼울 자리 = SLOTS 열쇠 → RedamMountain.setSlot(열쇠, { map, normalMap })
       mnt_forest  한국 산 숲 덩어리   타일 36 m · 위에서 내려 깔기 + 큰 얼룩(uMacro)으로 두 번째 크기를 섞어 반복 깨기
       mnt_rock    화강암 암벽         타일 24 m · 세 방향 투영(가파른 면 늘어짐 없음) · 입체 바위도 같은 그림(boxUV m)
       mnt_soil    산 흙바닥 · 낙엽    타일 20 m · 산기슭 · 등산로 · 암벽 둘레
       mnt_ridge   능선 숲 뭉치 판     투명 WebP 1장 · alphaTest 0.42 · 그림자 안 드리움
       (+ _n 은 normalMap. 빛을 그려 넣지 않은 그림 — 결정 #677. 그림 오기 전에는 단색)
   ■ 섞는 규칙 (mountainMat 셰이더)
       암벽 = aRock + 큰 얼룩 흔들기 → smoothstep(.36,.8)   흙 = aSoil + 얼룩 → smoothstep(.3,.75) × (1-암벽)   숲 = 나머지
       aSoil(꼭짓점) = 산이 막 솟는 기슭(높이 0.3~30 m) · 암벽 둘레 띠 · 앞산 등산로 3줄(폭 약 5 m, 지그재그로 오름)
   ■ 보기 방식(시험판용, 앱에선 0이면 그만): U.flat 1 = 그림만(빛 없이) · U.part 1 = 부위 색
   ■ 삼각형 · 그리기: 지형 약 2.9만(1) · 바위 72개 약 2.9천(3) · 능선판 약 1천 장 × 6(1)
   ════════════════════════════════════════════════════════════════════════ */
const RedamMountain = (function (THREE) {
  'use strict';
  const PI = Math.PI, D2R = PI / 180;
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // 잡음 — pro_outside3d.js 와 같은 식 (같은 씨앗이면 같은 산)
  function mkValue(seed) {
    function h(i, j) {
      let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + seed) | 0;
      n = Math.imul(n ^ (n >>> 13), 1274126177);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    }
    return function (x, y) {
      const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi;
      const u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b);
      return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), w);
    };
  }
  function mkNoise(seed) {
    const v = mkValue(seed);
    return (x, y) => (v(x, y) * 8 + v(x * 2.03 + 11.7, y * 2.03 + 5.2) * 4 + v(x * 4.1 + 3.1, y * 4.1 + 17.9) * 2 + v(x * 8.3 + 29.4, y * 8.3 + 1.3)) / 15;
  }
  function mkRidged(seed, oct) {
    oct = oct || 4;
    const v = mkValue(seed);
    return function (x, y) {
      let a = 1, f = 1, s = 0, n = 0, w = 1, r;
      for (let o = 0; o < oct; o++) {
        r = 1 - Math.abs(2 * v(x * f + o * 17.3, y * f + o * 9.1) - 1);
        r = r * r * w; w = clamp(r * 1.7, 0, 1);
        s += r * a; n += a; a *= 0.5; f *= 2.1;
      }
      return s / n;
    };
  }

  /* 산뷰 높이 함수 — buildMount() 안의 H와 같은 식 */
  function makeMountH() {
    const L1 = mkNoise(41), L2 = mkNoise(42), L3 = mkNoise(43), rg1 = mkRidged(44), rg2 = mkRidged(45, 3);
    return function H(x, z) {
      const r = Math.hypot(x, z); if (r < 60) return 0;
      const back = sstep(190, 60, z); if (back <= 0) return 0;
      const wx = x + 110 * (L3(x / 520 + 1.3, z / 520) - 0.5), wz = z + 110 * (L3(x / 520, z / 520 + 4.1) - 0.5);
      const rF = sstep(118, 430, r) * (1 - sstep(430, 820, r));
      const rM = sstep(360, 1150, r) * (1 - 0.7 * sstep(1150, 2100, r));
      const far = sstep(1900, 2900, r);
      const h = 84 * rF * (0.2 + 0.8 * sstep(0.25, 0.7, L2(x / 420 + 3, z / 420))) * (0.4 + 0.6 * rg2(wx / 300 + 3.1, wz / 300 + 7.7))
        + 212 * rM * (0.42 + 0.58 * sstep(0.2, 0.75, L1(x / 1100, z / 1100))) * (0.28 + 0.72 * rg1(wx / 640, wz / 640))
        + 300 * far * (0.35 + 0.65 * L1(x / 1500 + 9, z / 1500 + 2));
      return back * h + (r > 64 + 26 * L2(x / 40, z / 40) && z < -30 ? 0.05 : 0);
    };
  }

  /* ── 그림 자리 ── */
  const SLOTS = {
    mnt_forest: { ko: '한국 산 숲 덩어리',   color: '#5b7646', tile: 36 },
    mnt_rock:   { ko: '화강암 암벽',         color: '#8f8b82', tile: 24 },
    mnt_soil:   { ko: '산 흙바닥 · 낙엽',    color: '#86705a', tile: 20 },
    mnt_ridge:  { ko: '능선 숲 뭉치 판',     color: '#4d673b', alphaTest: 0.42 },
  };
  // 부위 보기 색
  const PARTS = {
    forest:  { ko: '숲',     tag: '#3daa5c' },
    rock:    { ko: '암벽',   tag: '#3f6fc0' },
    soil:    { ko: '흙',     tag: '#e0912a' },
    boulder: { ko: '바위',   tag: '#8c58c8' },
    ridge:   { ko: '능선판', tag: '#f2d64b' },
  };
  // 산뷰 띠 (r 끝 · 고리 수 · 각도 칸). 각도 칸은 같거나 바로 앞 띠의 절반.
  const MOUNT_BANDS = [
    { to: 118,  rings: 4,  segs: 300 },
    { to: 480,  rings: 26, segs: 300 },
    { to: 1250, rings: 18, segs: 300 },
    { to: 3300, rings: 12, segs: 150 },
  ];
  const MOUNT = { r0: 58, r1: 3300, a0: -2.62, a1: 2.62, rock: 0.75, bands: MOUNT_BANDS };

  function tex1(r, g, b, a) {
    const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
  }
  const WHITE = tex1(255, 255, 255, 255), FLATN = tex1(128, 128, 255, 255);
  // 반복 깨기용 큰 얼룩 (앱에선 macroTex를 넘기면 이것 대신 씀) — 이음매 없는 값 잡음 128²
  let ownMacro = null;
  function makeMacro() {
    if (ownMacro) return ownMacro;
    const N = 128, d = new Uint8Array(N * N * 4);
    const hp = (i, j, P, s) => { i = ((i % P) + P) % P; j = ((j % P) + P) % P; let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + s | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    const vn = (x, y, P, s) => { const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return lerp(lerp(hp(xi, yi, P, s), hp(xi + 1, yi, P, s), u), lerp(hp(xi, yi + 1, P, s), hp(xi + 1, yi + 1, P, s), u), w); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = vn(x / 16, y / 16, 8, 7) * 0.55 + vn(x / 8, y / 8, 16, 9) * 0.3 + vn(x / 4, y / 4, 32, 11) * 0.15;
      const c = clamp(Math.round(128 + (v - 0.5) * 210), 0, 255), k = (y * N + x) * 4;
      d[k] = d[k + 1] = d[k + 2] = c; d[k + 3] = 255;
    }
    const t = new THREE.DataTexture(d, N, N);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return (ownMacro = t);
  }

  /* 모든 산 재질이 함께 보는 값 — setSlot 하면 바로 바뀜(재컴파일 없음) */
  const U = {
    flat: { value: 0 }, part: { value: 0 },
    macro: { value: null },
    forest: { value: WHITE }, forestN: { value: FLATN },
    rock: { value: WHITE }, rockN: { value: FLATN },
    soil: { value: WHITE }, soilN: { value: FLATN },
    forestCol: { value: new THREE.Color(SLOTS.mnt_forest.color) },
    rockCol: { value: new THREE.Color(SLOTS.mnt_rock.color) },
    soilCol: { value: new THREE.Color(SLOTS.mnt_soil.color) },
    tile: { value: new THREE.Vector3(SLOTS.mnt_forest.tile, SLOTS.mnt_rock.tile, SLOTS.mnt_soil.tile) },
    nScale: { value: 0.6 },
    hasRidge: { value: 0 },
    tagF: { value: new THREE.Color(PARTS.forest.tag) }, tagR: { value: new THREE.Color(PARTS.rock.tag) }, tagS: { value: new THREE.Color(PARTS.soil.tag) },
  };
  const BOULDER_MATS = [], RIDGE_MATS = [];
  let ridgeMap = WHITE;

  /* 그림 넣기: setSlot('mnt_rock', { map }) / setSlot('mnt_rock', { normalMap }) */
  function prepTex(t, isN) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = isN ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = Math.max(t.anisotropy || 1, 8);
    t.needsUpdate = true; return t;
  }
  function setSlot(key, t) {
    const s = SLOTS[key]; if (!s || !t) return;
    const map = t.map && prepTex(t.map, false), nm = t.normalMap && prepTex(t.normalMap, true);
    if (key === 'mnt_ridge') {
      if (map) {
        map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
        map.needsUpdate = true;
        ridgeMap = map;
        U.hasRidge.value = 1;
        for (const m of RIDGE_MATS) { m.map = map; m.color.set('#7a886f'); m.needsUpdate = true; }
      }
      return;
    }
    const name = key.slice(4);                       // forest · rock · soil
    const slotTint = name === 'rock' ? '#a6a39b' : (name === 'soil' ? '#b8ab9a' : '#d6dccf');
    if (map) { U[name].value = map; U[name + 'Col'].value.set(slotTint); }
    if (nm) U[name + 'N'].value = nm;
    if (key === 'mnt_rock') for (const m of BOULDER_MATS) {      // 바위는 boxUV(m) → 반복 = 1 / 24 m
      if (map) { const c = map.clone(); c.repeat.set(1 / s.tile, 1 / s.tile); c.needsUpdate = true; m.map = c; m.color.set('#96938b'); }
      if (nm) { const c = nm.clone(); c.repeat.set(1 / s.tile, 1 / s.tile); c.needsUpdate = true; m.normalMap = c; }
      m.needsUpdate = true;
    }
  }

  /* ── 지형 재질: 숲 · 암벽 · 흙을 경사 · 높이로 섞음 ── */
  function mountainMat(o) {
    o = o || {};
    if (o.macro) U.macro.value = o.macro; else if (!U.macro.value) U.macro.value = makeMacro();
    const shadeK = o.shadeK || { value: 1 };
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 1 });
    mat.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, {
        uMacro: U.macro, uForest: U.forest, uForestN: U.forestN, uRock: U.rock, uRockN: U.rockN, uSoil: U.soil, uSoilN: U.soilN,
        uForestCol: U.forestCol, uRockCol: U.rockCol, uSoilCol: U.soilCol, uTile: U.tile, uNS: U.nScale,
        uShadeK: shadeK, uFlat: U.flat, uPart: U.part, uTagF: U.tagF, uTagR: U.tagR, uTagS: U.tagS,
      });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aRock,aSun,aSoil; varying float vRock,vSun,vSoil; varying vec3 vWPos,vWNrm;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock=aRock; vSun=aSun; vSoil=aSoil; vWPos=(modelMatrix*vec4(transformed,1.)).xyz; vWNrm=normalize(mat3(modelMatrix)*normal);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', [
          '#include <common>',
          'uniform sampler2D uMacro,uForest,uForestN,uRock,uRockN,uSoil,uSoilN;',
          'uniform vec3 uForestCol,uRockCol,uSoilCol,uTile,uTagF,uTagR,uTagS; uniform float uShadeK,uNS,uFlat,uPart;',
          'varying float vRock,vSun,vSoil; varying vec3 vWPos,vWNrm;',
          // 세 방향 투영 — 무게가 거의 0인 방향은 건너뜀(textureGrad라 건너뛰어도 흐림 단계가 맞음)
          'vec4 rmTri(sampler2D t, vec3 p, vec3 b, vec3 s, vec3 dx, vec3 dy){',
          '  vec4 c=vec4(0.); float k=1./uTile.y;',
          '  if(b.x>.01) c+=textureGrad(t,vec2(-p.z*s.x,p.y)*k,vec2(-dx.z*s.x,dx.y)*k,vec2(-dy.z*s.x,dy.y)*k)*b.x;',
          '  if(b.y>.01) c+=textureGrad(t,vec2(p.x,-p.z)*k,vec2(dx.x,-dx.z)*k,vec2(dy.x,-dy.z)*k)*b.y;',
          '  if(b.z>.01) c+=textureGrad(t,vec2(p.x*s.z,p.y)*k,vec2(dx.x*s.z,dx.y)*k,vec2(dy.x*s.z,dy.y)*k)*b.z;',
          '  return c; }',
        ].join('\n'))
        .replace('#include <color_fragment>', [
          'vec3 rm_n=normalize(vWNrm), rm_dx=dFdx(vWPos), rm_dy=dFdy(vWPos);',
          'float rm_m1=texture2D(uMacro,vWPos.xz/330.).r, rm_m2=texture2D(uMacro,vWPos.xz/83.+.37).r;',
          'float rm_wR=smoothstep(.44,.84,vRock+(rm_m2-.5)*.38);',
          'float rm_wS=smoothstep(.38,.82,vSoil+(rm_m1-.5)*.30)*(1.-rm_wR)*0.68;',
          'float rm_wF=max(0.,1.-rm_wR-rm_wS);',
          'vec3 rm_b=pow(abs(rm_n),vec3(4.)); rm_b/=rm_b.x+rm_b.y+rm_b.z;',
          'vec3 rm_s=vec3(rm_n.x<0.?-1.:1.,1.,rm_n.z<0.?-1.:1.);',
          'vec2 rm_top=vec2(vWPos.x,-vWPos.z);',
          'vec2 rm_uvF=rm_top/uTile.x, rm_uvF2=mat2(.8,.6,-.6,.8)*rm_top/(uTile.x*3.1)+.31, rm_uvS=rm_top/uTile.z;',
          'vec3 rm_cF=mix(texture2D(uForest,rm_uvF).rgb,texture2D(uForest,rm_uvF2).rgb,smoothstep(.35,.65,rm_m1)*.5)*uForestCol*vColor.rgb;',
          'vec3 rm_cR=uRockCol*mix(vec3(1.),vColor.rgb,.25);',
          'if(rm_wR>.003) rm_cR*=rmTri(uRock,vWPos,rm_b,rm_s,rm_dx,rm_dy).rgb;',
          'vec3 rm_cS=texture2D(uSoil,rm_uvS).rgb*uSoilCol;',
          'vec3 rm_c=rm_cF*rm_wF+rm_cR*rm_wR+rm_cS*rm_wS;',
          'rm_c*=.76+.48*clamp((mix(rm_m1,rm_m2,.5)-.5)*3.+.5,0.,1.);',
          'rm_c*=mix(vec3(1.),vec3(.36,.43,.54),(1.-vSun)*uShadeK);',
          'rm_c=mix(rm_c,uTagF*rm_wF+uTagR*rm_wR+uTagS*rm_wS,uPart);',
          'diffuseColor.rgb*=rm_c;',
        ].join('\n'))
        .replace('#include <normal_fragment_maps>', [
          '{ vec3 rm_p=vec3(0.);',
          '  vec2 rm_q=texture2D(uForestN,rm_uvF).xy*2.-1.; rm_p+=vec3(rm_q.x,0.,-rm_q.y)*rm_wF;',
          '  rm_q=texture2D(uSoilN,rm_uvS).xy*2.-1.; rm_p+=vec3(rm_q.x,0.,-rm_q.y)*rm_wS;',
          '  if(rm_wR>.003){ float k=1./uTile.y; vec3 rr=vec3(0.);',
          '    if(rm_b.x>.01){ rm_q=textureGrad(uRockN,vec2(-vWPos.z*rm_s.x,vWPos.y)*k,vec2(-rm_dx.z*rm_s.x,rm_dx.y)*k,vec2(-rm_dy.z*rm_s.x,rm_dy.y)*k).xy*2.-1.; rr+=vec3(0.,rm_q.y,-rm_q.x*rm_s.x)*rm_b.x; }',
          '    if(rm_b.y>.01){ rm_q=textureGrad(uRockN,vec2(vWPos.x,-vWPos.z)*k,vec2(rm_dx.x,-rm_dx.z)*k,vec2(rm_dy.x,-rm_dy.z)*k).xy*2.-1.; rr+=vec3(rm_q.x,0.,-rm_q.y)*rm_b.y; }',
          '    if(rm_b.z>.01){ rm_q=textureGrad(uRockN,vec2(vWPos.x*rm_s.z,vWPos.y)*k,vec2(rm_dx.x*rm_s.z,rm_dx.y)*k,vec2(rm_dy.x*rm_s.z,rm_dy.y)*k).xy*2.-1.; rr+=vec3(rm_q.x*rm_s.z,rm_q.y,0.)*rm_b.z; }',
          '    rm_p+=rr*rm_wR; }',
          '  normal=normalize((viewMatrix*vec4(normalize(rm_n+rm_p*uNS),0.)).xyz); }',
        ].join('\n'))
        .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,diffuseColor.rgb,uFlat);\n#include <opaque_fragment>');
    };
    mat.customProgramCacheKey = () => 'redamMountain';
    mat.userData.shadeK = shadeK;
    return mat;
  }

  /* 보기 방식 · 부위 색만 붙이는 작은 고리 (바위 · 능선판) */
  function modeHook(sh, tag) {
    sh.uniforms.uFlat = U.flat; sh.uniforms.uPart = U.part; sh.uniforms.uTag = { value: new THREE.Color(tag) };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFlat,uPart; uniform vec3 uTag;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,uTag,uPart);')
      .replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,diffuseColor.rgb,uFlat);\n#include <opaque_fragment>');
  }

  /* ═════ 지형 ═════ */
  function autoBands(r0, r1, k) {
    k = k || 1;
    const S = Math.max(40, Math.round(150 * k)) * 2, mid = Math.min(r1, Math.max(r0 * 1.6, 1250));
    const b = [{ to: mid, rings: Math.max(4, Math.round(40 * k * Math.log(mid / r0) / Math.log(1250 / 58))), segs: S }];
    if (r1 > mid * 1.05) b.push({ to: r1, rings: Math.max(3, Math.round(12 * k * Math.log(r1 / mid) / Math.log(3300 / 1250))), segs: S / 2 });
    return b;
  }
  function mountain(H, o) {
    o = Object.assign({}, o);
    const r0 = o.r0 != null ? o.r0 : MOUNT.r0, r1 = o.r1 != null ? o.r1 : MOUNT.r1;
    const a0 = o.a0 != null ? o.a0 : -PI, a1 = o.a1 != null ? o.a1 : PI;
    const rock = o.rock != null ? o.rock : 0.75, warp = o.warp != null ? o.warp : 0.42;
    const bands = o.bands || autoBands(r0, r1, o.detail);
    const am = (a0 + a1) / 2, ah = (a1 - a0) / 2;
    const angOf = u => { const t = 2 * u - 1; return am + ah * ((1 - warp) * t + warp * t * t * t); };
    const uOf = a => {           // angOf의 거꾸로 (뉴턴 몇 번)
      const w = (a - am) / ah; if (w < -1 || w > 1) return -1;
      let t = w; for (let i = 0; i < 6; i++) t -= ((1 - warp) * t + warp * t * t * t - w) / ((1 - warp) + 3 * warp * t * t);
      return (t + 1) / 2;
    };

    // 고리 (반지름 · 각도 칸)
    const ringR = [r0], ringS = [bands[0].segs];
    let prev = r0;
    for (const b of bands) { for (let i = 1; i <= b.rings; i++) { ringR.push(prev * Math.pow(b.to / prev, i / b.rings)); ringS.push(b.segs); } prev = b.to; }
    for (let i = 1; i < ringS.length; i++) if (ringS[i] !== ringS[i - 1] && ringS[i] * 2 !== ringS[i - 1]) throw new Error('RedamMountain: 각도 칸은 같거나 절반이어야 함');

    const P = [], UV = [], C = [], hs = [], off = [];
    const nc = mkNoise(5), nk = mkNoise(6);
    for (let i = 0; i < ringR.length; i++) {
      off.push(hs.length);
      const r = ringR[i], S = ringS[i];
      for (let j = 0; j <= S; j++) {
        const a = angOf(j / S), x = Math.sin(a) * r, z = -Math.cos(a) * r, h = H(x, z);
        P.push(x, h, z); UV.push(x, z); hs.push(h);
        const c = lerp(0.74, 1.12, nc(x / 190, z / 190)), pine = sstep(0.56, 0.68, nk(x / 260 + 3, z / 260));
        C.push(c * lerp(0.97, 0.74, pine), c * lerp(1, 0.84, pine), c * lerp(0.93, 0.86, pine));
      }
    }
    const I = [];
    const tri = (a, b, c) => { if (hs[a] <= 0 && hs[b] <= 0 && hs[c] <= 0) return; I.push(a, b, c); };
    for (let i = 0; i < ringR.length - 1; i++) {
      const S = ringS[i], A = off[i], B = off[i + 1];
      if (ringS[i + 1] === S) {
        for (let j = 0; j < S; j++) {
          const ia = A + j, ib = ia + 1, ic = B + j, id = ic + 1;
          if (hs[ia] <= 0 && hs[ib] <= 0 && hs[ic] <= 0 && hs[id] <= 0) continue;
          I.push(ia, ib, ic, ib, id, ic);
        }
      } else {               // 꿰매기: 안쪽 2칸 ↔ 바깥 1칸 (삼각형 3개, 틈 없음)
        for (let j = 0; j < S / 2; j++) {
          const a = A + 2 * j, b = a + 1, c = a + 2, oa = B + j, ob = oa + 1;
          tri(a, b, oa); tri(b, ob, oa); tri(b, c, ob);
        }
      }
    }
    const g = new THREE.BufferGeometry(), n = hs.length;
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I); g.computeVertexNormals();

    // 메쉬 위 실제 높이 (바위 · 능선판을 지형에 맞춰 앉힘)
    function ringH(i, u) { const S = ringS[i], p = u * S, j = Math.min(S - 1, Math.floor(p)), k = off[i] + j; return lerp(hs[k], hs[k + 1], p - j); }
    function surfY(x, z) {
      const r = Math.hypot(x, z);
      if (r <= ringR[0] || r >= ringR[ringR.length - 1]) return H(x, z);
      const u = uOf(Math.atan2(x, -z)); if (u < 0) return H(x, z);
      let lo = 0, hi = ringR.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ringR[m] <= r) lo = m; else hi = m; }
      return lerp(ringH(lo, u), ringH(hi, u), Math.log(r / ringR[lo]) / Math.log(ringR[hi] / ringR[lo]));
    }

    // 등산로 — 앞산 기슭에서 지그재그로 오르는 길 (흙 자리)
    const trails = [];
    if (o.trails !== false) {
      const R = rng(o.trailSeed || 1209), nT = o.trailCount != null ? o.trailCount : 3;
      for (let t = 0; t < nT; t++) {
        let a = lerp(-0.95, 0.95, (t + 0.5) / nT) + (R() - 0.5) * 0.2, r = Math.max(r0 + 60, 124) + R() * 26;
        let x = Math.sin(a) * r, z = -Math.cos(a) * r;
        for (let q = 0; q < 60 && H(x, z) < 3; q++) { r += 5; x = Math.sin(a) * r; z = -Math.cos(a) * r; }   // 기슭에서 시작
        const pts = [[x, z]];
        for (let k = 0; k < 110; k++) {
          const d = 2.5, gx = (H(x + d, z) - H(x - d, z)) / (2 * d), gz = (H(x, z + d) - H(x, z - d)) / (2 * d), gl = Math.hypot(gx, gz);
          if (gl < 0.02 && H(x, z) > 30) break;                // 꼭대기
          const ux = gl > 1e-4 ? gx / gl : 0, uz = gl > 1e-4 ? gz / gl : 0, rr = Math.hypot(x, z);
          const zig = Math.sin(k * 0.42 + t * 2.1) * 0.95;
          let dx = ux * 0.55 - uz * zig + x / rr * 0.25, dz = uz * 0.55 + ux * zig + z / rr * 0.25; const dl = Math.hypot(dx, dz) || 1;
          x += dx / dl * 9; z += dz / dl * 9;
          if (Math.hypot(x, z) > 900) break;
          pts.push([x, z]);
        }
        if (pts.length > 4) trails.push(pts);
      }
    }
    const nr = g.attributes.normal, rk = new Float32Array(n), soil = new Float32Array(n), sun = new Float32Array(n); sun.fill(1);
    const ns = mkNoise(7);
    for (let k = 0; k < n; k++) {
      const h = hs[k], x = P[k * 3], z = P[k * 3 + 2];
      const ny = nr.getY(k);
      rk[k] = rock * Math.max(clamp((0.83 - ny) / 0.16, 0, 1) * sstep(30, 110, h),                    // 기존 aRock 식
        Math.min(1, sstep(0.95, 0.86, ny) * sstep(30, 90, h) * 0.95 + sstep(190, 330, h) * 0.4));      // + 중간 경사 윗부분 · 고지대
      let s = sstep(0.3, 3, h) * (1 - sstep(5, 16, h)) * clamp(lerp(-0.4, 1.3, ns(x / 60, z / 60)), 0, 1);
      const rkn = rock > 0 ? rk[k] / rock : 0;
      s = Math.max(s, 0.62 * sstep(0.12, 0.3, rkn) * (1 - sstep(0.45, 0.75, rkn)));
      if (h > 0 && trails.length && Math.hypot(x, z) < 950) {
        let dm = 1e9;
        for (const tp of trails) for (const p of tp) { const dd = (p[0] - x) * (p[0] - x) + (p[1] - z) * (p[1] - z); if (dd < dm) dm = dd; }
        s = Math.max(s, 0.72 * (1 - sstep(1.5, 4.4, Math.sqrt(dm))));
      }
      soil[k] = s;
    }
    g.setAttribute('aRock', new THREE.BufferAttribute(rk, 1));
    g.setAttribute('aSoil', new THREE.BufferAttribute(soil, 1));
    const sunA = new THREE.BufferAttribute(sun, 1); sunA.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aSun', sunA);

    const shadeK = { value: 1 };
    const mat = o.material || mountainMat({ macro: o.macro, shadeK });
    const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'redamMountain';

    // 골짜기 그늘 (기존 mountain()과 같은 계산 — 300×300 격자, 해가 3° 넘게 움직일 때만)
    const GN = o.sunGrid || 300, GS = r1 * 2 / (GN - 1), grid = new Float32Array(GN * GN);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) grid[j * GN + i] = H(-r1 + i * GS, -r1 + j * GS);
    function gh(x, z) {
      const u = clamp((x + r1) / GS, 0, GN - 1.001), v = clamp((z + r1) / GS, 0, GN - 1.001);
      const gi = Math.floor(u), gj = Math.floor(v), ga = u - gi, gb = v - gj, gk = gj * GN + gi;
      return lerp(lerp(grid[gk], grid[gk + 1], ga), lerp(grid[gk + GN], grid[gk + GN + 1], ga), gb);
    }
    const STEP = [22, 48, 85, 130, 190, 265, 360, 480, 640, 850, 1120, 1450], REBAKE = Math.cos(3 * D2R);
    const lastSun = new THREE.Vector3(); let baked = false;
    function onSun(wxSun, force, sunDir) {
      const el = Math.asin(clamp(sunDir.y, -1, 1)) / D2R;
      shadeK.value = sstep(-1, 10, el) * clamp(wxSun, 0, 1);
      if (sunDir.y <= 0.005) return;
      if (baked && !force && sunDir.dot(lastSun) >= REBAKE) return;
      lastSun.copy(sunDir); baked = true;
      const hl = Math.hypot(sunDir.x, sunDir.z) || 1e-6, dx = sunDir.x / hl, dz = sunDir.z / hl, tn = sunDir.y / hl;
      for (let vk = 0; vk < n; vk++) {
        const vx = P[vk * 3], vh = P[vk * 3 + 1], vz = P[vk * 3 + 2]; let mc = 9;
        for (let si = 0; si < STEP.length; si++) {
          const sd = STEP[si], sc = (vh + 4 + sd * tn - gh(vx + dx * sd, vz + dz * sd)) / sd;
          if (sc < mc) { mc = sc; if (sc < -0.06) break; }
        }
        sun[vk] = clamp(0.5 + mc * 11, 0, 1);
      }
      sunA.needsUpdate = true;
    }
    return { mesh, geometry: g, material: mat, shadeK, onSun, surfY, H, ringR, ringS, trails, r0, r1, a0, a1, tris: I.length / 3 };
  }

  /* ═════ 절벽 화강암 바위 3종 (각진 저폴리곤 · m 단위 boxUV) ═════ */
  // 고리 셋(땅속 치마 · 허리 · 어깨) + 꼭대기 한 점 → 삼각형 5n
  function rockGeo(seed, n, o) {
    const R = rng(seed), rings = [], Y0 = -0.35 * o.h;
    const spec = [[Y0, 1.0, 0.06], [o.midY * o.h, o.midS, 0.1], [o.topY * o.h, o.topS, 0.12]];
    for (const [y, sc, jit] of spec) {
      const ring = [];
      for (let i = 0; i < n; i++) {
        const a = (i + (R() - 0.5) * 0.5) / n * 2 * PI, rad = o.r * sc * lerp(0.78, 1.16, R());
        const x = Math.cos(a) * rad * o.sx, z = Math.sin(a) * rad * o.sz;
        ring.push([x, y + (R() - 0.5) * jit * o.h + x * o.tilt, z]);
      }
      rings.push(ring);
    }
    const apex = [o.r * (R() - 0.5) * 0.3, o.h * o.apexY, o.r * (R() - 0.5) * 0.3];
    const pos = [];
    const push = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) {
      const a = rings[k][i], b = rings[k][(i + 1) % n], c = rings[k + 1][i], d = rings[k + 1][(i + 1) % n];
      push(a, c, b); push(b, c, d);
    }
    for (let i = 0; i < n; i++) push(rings[2][i], apex, rings[2][(i + 1) % n]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    boxUV(g);
    g.userData.h = o.h; g.userData.r = o.r * Math.max(o.sx, o.sz);
    return g;
  }
  // 면마다 가장 센 축으로 m 단위 투영 (그림 repeat = 1 / 24)
  function boxUV(g) {
    const p = g.attributes.position, uv = new Float32Array(p.count * 2), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
    for (let i = 0; i < p.count; i += 3) {
      A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2);
      N.subVectors(C, B).cross(B.clone().sub(A)).set(Math.abs(N.x), Math.abs(N.y), Math.abs(N.z));
      for (let k = 0; k < 3; k++) {
        const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k);
        const [u, v] = N.x >= N.y && N.x >= N.z ? [z, y] : N.y >= N.z ? [x, z] : [x, y];
        uv[(i + k) * 2] = u; uv[(i + k) * 2 + 1] = v;
      }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  const BOULDER_KINDS = {
    spire: { ko: '암봉',     make: () => rockGeo(11, 8,  { r: 4.2, h: 10.5, sx: 1, sz: 0.85, midY: 0.5, midS: 0.86, topY: 0.86, topS: 0.5, apexY: 1.0, tilt: 0.12 }) },  // 40
    slab:  { ko: '판 바위',  make: () => rockGeo(23, 6,  { r: 4.4, h: 6.2,  sx: 1.5, sz: 0.85, midY: 0.55, midS: 0.95, topY: 0.92, topS: 0.74, apexY: 1.02, tilt: 0.22 }) }, // 30
    stack: { ko: '겹바위',   make: () => rockGeo(37, 10, { r: 5.2, h: 6.8,  sx: 1.15, sz: 1, midY: 0.42, midS: 0.9, topY: 0.8, topS: 0.6, apexY: 0.98, tilt: -0.08 }) },  // 50
  };
  function boulderMat() {
    const m = new THREE.MeshStandardMaterial({ color: SLOTS.mnt_rock.color, map: WHITE, normalMap: FLATN, roughness: 0.96, envMapIntensity: 0.35, flatShading: true });
    m.normalScale.set(0.85, 0.85);
    m.onBeforeCompile = sh => modeHook(sh, PARTS.boulder.tag);
    m.customProgramCacheKey = () => 'redamBoulder';
    BOULDER_MATS.push(m);
    if (U.rock.value !== WHITE) setSlot('mnt_rock', { map: U.rock.value, normalMap: U.rockN.value !== FLATN ? U.rockN.value : null });
    return m;
  }
  /* 경사가 가파르고 화강암 암벽이 드러나는 r 130 ~ 950 m 사면에 자연스럽게 군집 배치 */
  function buildBoulders(T, o) {
    o = Object.assign({ count: 64, rMin: 130, rMax: 950, aMin: -1.9, aMax: 1.9, seed: 4209 }, o);
    const H = T.H, R = rng(o.seed), cand = [];
    for (let t = 0; t < 16000; t++) {
      const a = lerp(o.aMin, o.aMax, R()), r = o.rMin * Math.pow(o.rMax / o.rMin, R());
      const x = Math.sin(a) * r, z = -Math.cos(a) * r, h = H(x, z);
      if (h < 32) continue;
      const d = 3, gx = (H(x + d, z) - H(x - d, z)) / (2 * d), gz = (H(x, z + d) - H(x, z - d)) / (2 * d), sl = Math.hypot(gx, gz);
      if (sl < 0.24) continue;
      cand.push({ x, z, r, h, sl, gx, gz, score: sl * sl * (0.4 + sstep(35, 110, h)) * (1.2 - 0.4 * (r - o.rMin) / (o.rMax - o.rMin)) * (0.8 + 0.4 * R()) });
    }
    cand.sort((p, q) => q.score - p.score);
    const keys = Object.keys(BOULDER_KINDS), geos = keys.map(k => BOULDER_KINDS[k].make()), lists = keys.map(() => []), picked = [];
    for (const c of cand) {
      if (picked.length >= o.count) break;
      const gap = 12 + 0.055 * c.r;
      if (picked.some(p => (p.x - c.x) ** 2 + (p.z - c.z) ** 2 < gap * gap)) continue;
      picked.push(c);
      const kind = c.sl > 0.55 ? (R() < 0.45 ? 0 : 2) : c.sl > 0.35 ? (R() < 0.3 ? 0 : R() < 0.6 ? 2 : 1) : (R() < 0.55 ? 1 : 2);
      lists[kind].push(c);
    }
    const group = new THREE.Group(); group.name = 'redamBoulders';
    const mat = boulderMat(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Qy = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Nn = new THREE.Vector3(), col = new THREE.Color();
    let tris = 0;
    keys.forEach((k, ki) => {
      const L = lists[ki]; if (!L.length) return;
      const geo = geos[ki], im = new THREE.InstancedMesh(geo, mat, L.length);
      L.forEach((c, i) => {
        const s = lerp(0.58, 0.92, R()) * (0.85 + 0.85 * sstep(o.rMin, o.rMax, c.r));
        Nn.set(-c.gx, 1, -c.gz).normalize().lerp(Y, 0.38).normalize();
        Q.setFromUnitVectors(Y, Nn); Qy.setFromAxisAngle(Y, R() * 2 * PI); Q.multiply(Qy);
        // 바닥 다섯 점 중 가장 낮은 메쉬 높이에 앉히고 키의 34%를 묻어 암벽에서 자연스럽게 솟은 암반 느낌
        const fr = geo.userData.r * s * 0.55;
        let y = T.surfY(c.x, c.z);
        for (let q = 0; q < 4; q++) y = Math.min(y, T.surfY(c.x + Math.cos(q * PI / 2) * fr, c.z + Math.sin(q * PI / 2) * fr));
        Pv.set(c.x, y - 0.34 * geo.userData.h * s, c.z); S.set(s * lerp(1.0, 1.35, R()), s * lerp(0.65, 0.92, R()), s * lerp(0.95, 1.25, R()));
        M.compose(Pv, Q, S); im.setMatrixAt(i, M);
        im.setColorAt(i, col.setScalar(lerp(0.66, 0.88, R())));
      });
      im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; im.name = 'boulder_' + k;
      group.add(im); tris += geo.attributes.position.count / 3 * L.length;
    });
    return { group, material: mat, count: picked.length, tris, perKind: Object.fromEntries(keys.map((k, i) => [k, lists[i].length])) };
  }

  /* ═════ 능선 꼭대기 숲 뭉치 판 (세로 십자 2장 + 위 1장 = 삼각형 6) ═════ */
  function ridgeCardGeo() {
    const P = [], N = [], UVs = [], PN = [], I = [];
    const quad = (a, b, c, d, pn, nrm) => {
      const s = P.length / 3;
      for (const [v, uv] of [[a, [0, 0]], [b, [1, 0]], [c, [1, 1]], [d, [0, 1]]]) { P.push(...v); UVs.push(...uv); N.push(...nrm); PN.push(...pn); }
      I.push(s, s + 1, s + 2, s, s + 2, s + 3);
    };
    const up = (x, z) => { const l = Math.hypot(x * 0.3, 1, z * 0.3); return [x * 0.3 / l, 1 / l, z * 0.3 / l]; };   // 빛용 법선은 위로 기울임
    quad([-0.5, 0, 0], [0.5, 0, 0], [0.5, 1, 0], [-0.5, 1, 0], [0, 0, 1], up(0, 1));
    quad([0, 0, 0.5], [0, 0, -0.5], [0, 1, -0.5], [0, 1, 0.5], [1, 0, 0], up(1, 0));
    quad([-0.5, 0.62, 0.5], [0.5, 0.62, 0.5], [0.5, 0.62, -0.5], [-0.5, 0.62, -0.5], [0, 1, 0], [0, 1, 0]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UVs, 2));
    g.setAttribute('aPN', new THREE.Float32BufferAttribute(PN, 3));
    g.setIndex(I);
    return g;
  }
  function ridgeMat() {
    const m = new THREE.MeshStandardMaterial({ color: SLOTS.mnt_ridge.color, map: ridgeMap, alphaTest: SLOTS.mnt_ridge.alphaTest, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.24 });
    if (U.hasRidge.value) m.color.set('#7a886f');
    m.onBeforeCompile = sh => {
      modeHook(sh, PARTS.ridge.tag);
      sh.uniforms.uHasRidge = U.hasRidge;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aPN; varying float vFade,vTop;')
        .replace('#include <begin_vertex>', [
          '#include <begin_vertex>',
          '{ mat4 rm_m=modelMatrix;',
          '#ifdef USE_INSTANCING',
          '  rm_m=modelMatrix*instanceMatrix;',
          '#endif',
          '  vec3 rm_wp=(rm_m*vec4(transformed,1.)).xyz, rm_pn=normalize(mat3(rm_m)*aPN);',
          // 칼날 각도 페이드 — 판을 옆에서(가장자리로) 볼수록 사라짐
          '  vFade=smoothstep(.1,.36,abs(dot(rm_pn,normalize(cameraPosition-rm_wp)))); vTop=step(.9,aPN.y); }',
        ].join('\n'));
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uHasRidge; varying float vFade,vTop;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n{ vec3 _rn=normalize(mix(normalize(vNormal)*(gl_FrontFacing?1.0:-1.0), normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz), 0.55)); vec3 _rv=normalize(vViewPosition); float _rdv=dot(_rn,_rv); if(_rdv<0.28) _rn=normalize(_rn+_rv*(0.28-_rdv)*1.2); normal=_rn; }')
        .replace('#include <alphatest_fragment>', [
          // 그림 오기 전 임시 윤곽: 세로판은 봉긋한 나무 셋, 윗판은 울퉁불퉁한 원
          'if(uHasRidge<.5){ vec2 q=vMapUv;',
          '  float crown=max(max(.62-pow(abs(q.x-.24)*2.6,2.)*.5,.9-pow(abs(q.x-.52)*2.4,2.)*.55),.7-pow(abs(q.x-.8)*2.6,2.)*.5);',
          '  float side=step(q.y,crown)*step(.04,q.x)*step(q.x,.96);',
          '  vec2 c=q-.5; float top=step(length(c),.4+.05*sin(atan(c.y,c.x)*7.));',
          '  diffuseColor.a*=mix(side,top,vTop); }',
          'diffuseColor.a*=vFade;',
          '#include <alphatest_fragment>',
        ].join('\n'));
    };
    m.customProgramCacheKey = () => 'redamRidgeCard';
    RIDGE_MATS.push(m);
    return m;
  }
  /* 창에서 보이는 능선 마루(시선 방향으로 높이각이 꼭짓점인 곳)를 찾아 판을 얹음 — 하늘과 맞닿은 능선부터 */
  function findCrests(T, o) {
    const H = T.H, out = [], eye = o.eye;
    for (let k = 0; k < o.rays; k++) {
      const a = lerp(o.aMin, o.aMax, (k + 0.5) / o.rays), sa = Math.sin(a), ca = Math.cos(a), S = [];
      for (let r = o.rMin; r < Math.min(o.rMax, T.r1); r *= 1.008) { const x = sa * r, z = -ca * r, h = H(x, z); S.push({ x, z, r, h, e: Math.atan2(h - eye, r) }); }
      let M = -9, sky = -1, skyE = -9;
      for (let i = 1; i < S.length - 1; i++) {
        M = Math.max(M, S[i - 1].e);
        const s = S[i];
        if (s.e > S[i - 1].e && s.e >= S[i + 1].e && s.e >= M && s.h > 6) { s.ray = k; out.push(s); if (s.e > skyE) { skyE = s.e; sky = out.length - 1; } }
      }
      if (sky >= 0) out[sky].sky = true;
    }
    return out;
  }
  function buildRidgeCards(T, o) {
    o = Object.assign({ eye: 10, rays: 900, aMin: -1.85, aMax: 1.85, rMin: 125, rMax: 2600, maxCards: 1100, seed: 5209 }, o);
    const R = rng(o.seed), crest = findCrests(T, o);
    crest.sort((p, q) => (q.sky ? 1 : 0) - (p.sky ? 1 : 0) || p.r - q.r);
    const cell = 12, grid = new Map(), cards = [];
    const near = (x, z, gap) => {
      const ci = Math.floor(x / cell), cj = Math.floor(z / cell), span = Math.ceil(gap / cell);
      for (let i = ci - span; i <= ci + span; i++) for (let j = cj - span; j <= cj + span; j++) {
        const L = grid.get(i + ',' + j); if (L) for (const p of L) if ((p.x - x) ** 2 + (p.z - z) ** 2 < gap * gap) return true;
      }
      return false;
    };
    for (const c of crest) {
      if (cards.length >= o.maxCards) break;
      // 중간 녹색 사면의 띠 줄을 줄이고 하늘과 맞닿는 능선·높은 봉우리 위주로 자연스럽게 군집 배치
      if (!c.sky && R() < 0.35) continue;
      const w = lerp(11, 18, R()) * (1 + c.r / 1150);
      if (near(c.x, c.z, w * 0.52)) continue;
      const it = { x: c.x, z: c.z, r: c.r, w, h: w * lerp(0.68, 0.96, R()) };
      cards.push(it);
      const key = Math.floor(c.x / cell) + ',' + Math.floor(c.z / cell);
      if (!grid.has(key)) grid.set(key, []); grid.get(key).push(it);
    }
    const geo = ridgeCardGeo(), mat = ridgeMat(), im = new THREE.InstancedMesh(geo, mat, Math.max(1, cards.length));
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    cards.forEach((c, i) => {
      Q.setFromAxisAngle(Y, R() * PI);
      Pv.set(c.x, T.surfY(c.x, c.z) - 0.34 * c.h, c.z); S.set(c.w, c.h, c.w);
      M.compose(Pv, Q, S); im.setMatrixAt(i, M);
      im.setColorAt(i, col.setRGB(lerp(0.72, 0.94, R()), lerp(0.76, 0.96, R()), lerp(0.70, 0.90, R())));
    });
    im.count = cards.length;
    im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; im.name = 'redamRidgeCards';
    return { mesh: im, material: mat, count: cards.length, tris: cards.length * 6, crests: crest.length };
  }

  /* ═════ 산뷰 한 벌 ═════ */
  function buildMountSet(o) {
    o = o || {};
    const H = o.H || makeMountH();
    const T = mountain(H, Object.assign({}, MOUNT, o.mountain, { macro: o.macro }));
    const B = buildBoulders(T, o.boulders);
    const C = buildRidgeCards(T, o.cards);
    const group = new THREE.Group(); group.name = 'redamMountSet';
    group.add(T.mesh, B.group, C.mesh);
    return {
      group, terrain: T, boulders: B, cards: C, H,
      onSun: (wxSun, force, sunDir) => T.onSun(wxSun, force, sunDir),
      stats: { terrain: T.tris, boulders: B.count, boulderTris: B.tris, cards: C.count, cardTris: C.tris, total: T.tris + B.tris + C.tris },
    };
  }

  return { SLOTS, PARTS, MOUNT, MOUNT_BANDS, BOULDER_KINDS, U, makeMountH, mountain, mountainMat, buildBoulders, buildRidgeCards, buildMountSet, setSlot, boxUV, mkNoise, mkRidged };
})(THREE);
/* ▲▲▲ 합칠 부분 끝 ▲▲▲ ════════════════════════════════════════════════ */


    // [3단계] 나노바나나3 산뷰 실사 재료 4종(7파일) 로딩 → 준비되는 즉시 RedamMountain.setSlot 연결
    (function initStage3MountainTextures() {
      var pairs = [
        ['mnt_forest', 'mnt_forest.webp', 'mnt_forest_n.webp'],
        ['mnt_rock',   'mnt_rock.webp',   'mnt_rock_n.webp'],
        ['mnt_soil',   'mnt_soil.webp',   'mnt_soil_n.webp']
      ];
      for (var i = 0; i < pairs.length; i++) {
        (function (key, cFile, nFile) {
          loadImgTex(OUTSIDE_BASE + cFile, true, true, 1, 1, function (t) {
            RedamMountain.setSlot(key, { map: t });
          });
          loadImgTex(OUTSIDE_BASE + nFile, false, true, 1, 1, function (t) {
            RedamMountain.setSlot(key, { normalMap: t });
          });
        })(pairs[i][0], pairs[i][1], pairs[i][2]);
      }
      loadImgTex(OUTSIDE_BASE + 'mnt_ridge.webp', true, false, 0, 0, function (t) {
        RedamMountain.setSlot('mnt_ridge', { map: t });
      });
    })();

    function trackMountObj(obj) {
      var seenG = new Set(), seenM = new Set();
      obj.traverse(function (o) {
        if (o.geometry && !seenG.has(o.geometry)) { seenG.add(o.geometry); trackGeo(o.geometry); }
        if (o.material) {
          var arr = Array.isArray(o.material) ? o.material : [o.material];
          for (var i = 0; i < arr.length; i++) {
            if (arr[i] && !seenM.has(arr[i])) { seenM.add(arr[i]); trackMat(arr[i]); }
          }
        }
      });
    }

    /* ═════════ 세트 3 — 산뷰 (3단계 클로드 경량 산·화강암 바위·능선판 + 나노바나나3 4종) ═════════ */
    function buildMount() {
      PATHS.length = 0; PTS.length = 0;
      var L1 = mkNoise(41), L2 = mkNoise(42), L3 = mkNoise(43), rg1 = mkRidged(44), rg2 = mkRidged(45, 3);
      function H(x, z) {
        var r = Math.hypot(x, z); if (r < 60) return 0;
        var back = sstep(190, 60, z); if (back <= 0) return 0;
        var wx = x + 110 * (L3(x / 520 + 1.3, z / 520) - 0.5), wz = z + 110 * (L3(x / 520, z / 520 + 4.1) - 0.5);
        var rF = sstep(118, 430, r) * (1 - sstep(430, 820, r));
        var rM = sstep(360, 1150, r) * (1 - 0.7 * sstep(1150, 2100, r));
        var far = sstep(1900, 2900, r);
        var h = 84 * rF * (0.2 + 0.8 * sstep(0.25, 0.7, L2(x / 420 + 3, z / 420))) * (0.4 + 0.6 * rg2(wx / 300 + 3.1, wz / 300 + 7.7))
          + 212 * rM * (0.42 + 0.58 * sstep(0.2, 0.75, L1(x / 1100, z / 1100))) * (0.28 + 0.72 * rg1(wx / 640, wz / 640))
          + 300 * far * (0.35 + 0.65 * L1(x / 1500 + 9, z / 1500 + 2));
        return back * h + (r > 64 + 26 * L2(x / 40, z / 40) && z < -30 ? 0.05 : 0);
      }
      addGround(-1500, 1500, -1500, 1500, grassTex, 6, 0, 1);
      var MS = RedamMountain.buildMountSet({ H: H, macro: macroTex });
      trackMountObj(MS.group);
      SET.add(MS.group);
      SET.userData.occ.push(MS.terrain.mesh);
      SET.userData.onSun.push(function (wxSun, force) { MS.onSun(wxSun, force, sunDir); });
      ourBlock(50, 76, 13.2);
      frontYard();
      ribbon([[10, -18.6], [15, -48], [-3, -86], [9, -132], [2, -170]], 2.0, pathMat());
      var L = []; for (var lx = -137.5; lx <= 150; lx += 25) L.push([lx, -15.1]);
      lampsAt(L, 4, 13, true);

      var n, t, a, r, x, z;
      // [코앞 입체 숲 24~55m] 창 앞 잔디·산책로 시야는 열어 두고 좌·우·중간에 적송·느티·단풍·잣나무·벚나무 풍성하게 군락 배치
      for (n = 0, t = 0; n < 44 && t < 5000; t++) {
        a = lerp(-1.75, 1.75, R()); r = lerp(24, 54, Math.sqrt(R())); x = Math.sin(a) * r; z = -Math.cos(a) * r;
        if (z > -20 || blocked(x, z, 2.4)) continue;
        // 정면 잔디 산책로 바로 앞(x=-8..16, z>-36)은 시야를 가리지 않도록 비움
        if (x > -8 && x < 16 && z > -36) continue;
        var near0 = false, allT0 = T.A.concat(T.B, T.P, T.M, T.C, T.PL, T.CH);
        for (var i0 = 0; i0 < allT0.length; i0++) if (Math.hypot(allT0[i0].x - x, allT0[i0].z - z) < 4.6) { near0 = true; break; }
        if (near0) continue;
        put(R() < 0.28 ? 'P' : R() < 0.68 ? 'A' : 'B', x, z, lerp(0.86, 1.18, R())); n++;
      }
      // 산기슭 진입부 관목·철쭉 군락 (바닥선 자연스럽게 채움)
      for (n = 0, t = 0; n < 36 && t < 2000; t++) {
        a = lerp(-1.7, 1.7, R()); r = lerp(20, 48, R()); x = Math.sin(a) * r; z = -Math.cos(a) * r;
        if (z > -19 || blocked(x, z, 1.4)) continue;
        put(R() < 0.72 ? 'S' : 'F', x, z, lerp(0.75, 1.25, R())); n++;
      }
      // [근·중경 전환 46~122m] 기존 70그루 → 110그루로 확장
      for (n = 0, t = 0; n < 110 && t < 9000; t++) {
        a = lerp(-2.05, 2.05, R()); r = lerp(46, 122, Math.sqrt(R())); x = Math.sin(a) * r; z = -Math.cos(a) * r;
        if (z > -24 || blocked(x, z, 2.2)) continue;
        var near = false, allT = T.A.concat(T.B, T.P, T.M, T.C, T.PL, T.CH);
        for (var i = 0; i < allT.length; i++) if (Math.hypot(allT[i].x - x, allT[i].z - z) < 4.8) { near = true; break; }
        if (near) continue;
        put(R() < 0.26 ? 'P' : R() < 0.62 ? 'A' : 'B', x, z); n++;
      }
      plant();
      // [중경 산기슭~앞능선 숲 띠 62~390m] 6삼각형 3장 판 1,650그루 (드로우콜 0 추가 · 삼각형 약 1만 미만으로 울창한 산숲 완성)
      for (n = 0, t = 0; n < 850 && t < 30000; t++) {
        a = lerp(-2.3, 2.3, R()); r = lerp(62, 205, Math.pow(R(), 1.15)); x = Math.sin(a) * r; z = -Math.cos(a) * r;
        if (z > 30 || blocked(x, z, 2)) continue;
        var yS = MS && MS.terrain ? MS.terrain.surfY(x, z) : H(x, z);
        put(pickLite(), x, z, lerp(0.95, 1.48, R()), Math.max(0, yS - 0.55)); n++;
      }
      for (n = 0, t = 0; n < 800 && t < 35000; t++) {
        a = lerp(-2.2, 2.2, R()); r = lerp(195, 390, R()); x = Math.sin(a) * r; z = -Math.cos(a) * r;
        if (z > 10) continue;
        var hC = H(x, z);
        if (hC < 4) continue;
        // 가파른 화강암 암벽은 피해 바위가 가려지지 않게 숲 사면·골짜기 위주로 배치
        var sl = Math.hypot((H(x + 4, z) - H(x - 4, z)) / 8, (H(x, z + 4) - H(x, z - 4)) / 8);
        if (sl > 0.42) continue;
        var yS2 = MS && MS.terrain ? MS.terrain.surfY(x, z) : hC;
        put(pickLite(), x, z, lerp(1.15, 1.85, R()), Math.max(0, yS2 - 0.8)); n++;
      }
      plant({ shadow: false });
      var pp = [], pc = [], nl = mkNoise(61);
      for (var k = 0, kt = 0; k < 40 && kt < 30000; kt++) {
        a = lerp(-2.3, 2.3, R()); r = lerp(260, 900, R()); x = Math.sin(a) * r; z = -Math.cos(a) * r; var h0 = H(x, z);
        if (h0 > 70 || nl(x / 150, z / 150) < 0.66) continue;
        pp.push(x, h0 + 4 + R() * 4, z); pc.push(1, 0.78, 0.5); k++;
      }
      lightDots(pp, pc);

      // 등 뒤(+Z 단지 쪽) 벽 창 안전 보완(별도 시드로 앞·옆 산 구도는 시험판 3차와 100% 동일)
      var R2 = rng(20261221);
      var rearBld = [
        { x: -42, z: 96, w: 50.4, f: 22, near: false },
        { x: 34, z: 110, w: 33.6, f: 24, near: false },
        { x: -12, z: 196, w: 50.4, f: 25, near: false },
        { x: 86, z: 184, w: 33.6, f: 23, near: false }
      ];
      for (var rbi = 0; rbi < rearBld.length; rbi++) addBuilding(rearBld[rbi], 70 + rbi);
      for (var rti = 0; rti < 18; rti++) {
        var rx2 = lerp(-90, 90, R2()), rz2 = lerp(26, 76, R2());
        T[R2() < 0.5 ? 'a' : 'b'].push({ x: rx2, y: 0, z: rz2, s: lerp(0.9, 1.25, R2()), ry: R2() * 6.283 });
      }
      plant({ shadow: false, contact: false });

      // [#285] 산뷰 4가지 구성 기법 연결
      (function addMountComp() {
        var cg = ensureCompGroups();
        // ② 한국 산뷰 핵심: 기존 화강암 앞산(r=120~1100m)을 100% 보존하고 그 너머 r=1380~2850m에 3겹 겹 능선 + 계곡 공기층!
        // 봉우리와 안부를 엇갈려 2·3·4겹 능선이 층층이 보이되, 상단 구름 하늘(25~35%)은 시원하게 열어 둠!
        buildLayeredRidges(cg.mountain, {
          layers: [
            // 2겹: 중원경 능선 (앞산 안부 너머로 솟는 짙은 청록 산줄기, 1단계 공기층)
            { r: 1380, yBase: 0, hMin: 125, hMax: 245, haze: 0.36, mistAmt: 0.34, seed: 601, freq: 620, col: 0x26452e, waveFreq: 5.4, waveFreq2: 2.6, phase: 1.85, phase2: 0.5, ridgeSharp: 1.32, treeAmp: 12, slopeDepth: 155, segs: 150, rows: 5 },
            // 3겹: 원경 주능선 (2겹 안부 너머 뾰족한 북한산식 암릉 봉우리, 2단계 청회 공기층)
            { r: 2040, yBase: 0, hMin: 185, hMax: 365, haze: 0.58, mistAmt: 0.38, seed: 617, freq: 880, col: 0x304c42, waveFreq: 4.3, waveFreq2: 2.1, phase: 3.35, phase2: 1.6, ridgeSharp: 1.45, treeAmp: 15, slopeDepth: 230, segs: 150, rows: 5 },
            // 4겹: 극원경 연봉 (하늘빛에 아련히 녹아드는 마지막 산줄기, 3단계 연하늘 공기층)
            { r: 2840, yBase: 0, hMin: 240, hMax: 470, haze: 0.78, mistAmt: 0.34, seed: 641, freq: 1240, col: 0x425b5c, waveFreq: 3.3, waveFreq2: 1.7, phase: 0.85, phase2: 2.9, ridgeSharp: 1.25, treeAmp: 18, slopeDepth: 320, segs: 130, rows: 4 }
          ],
          valleyMist: { r: 1180, y0: 12, y1: 165, opacity: 0.22, aMin: -2.25, aMax: 2.25 }
        });

        // ④ 산뷰 저층/중층 창 바로 앞 근경 생활 흔적: 산책로 목재 데크 울타리 · 등산로 이정표 · 벤치 · 산기슭 외곽 전신주/전선
        var mBenches = [[-6, -19.5, 0], [18, -19.5, 0], [16.5, -36, -78], [7, -58, 12], [-18, -28, 25]];
        var mSigns = [[13.2, -21.5, -18, 0x5c422c], [12.5, -45, -10, 0x33543a]];
        var mPagolas = [[-16, -30, 12]];
        addParkFurniture(cg.near, mBenches, [[-12, -16.2], [-8, -16.2], [4, -16.2], [8, -16.2], [14, -16.2], [20, -16.2]], mSigns, mPagolas);
        // 산책로 곁 나무 울타리
        var railPts = [];
        for (var rx = -34; rx <= 38; rx += 3.0) {
          if (rx > 7 && rx < 13) continue; // 산책로 입구 비움
          railPts.push(rx);
        }
        var postG = trackGeo(new THREE.BoxGeometry(0.11, 0.92, 0.11).translate(0, 0.46, 0));
        var barG = trackGeo(new THREE.BoxGeometry(3.0, 0.08, 0.07).translate(1.5, 0.80, 0));
        var woodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7a593c, roughness: 0.88 }));
        var mPost = new THREE.InstancedMesh(postG, woodMat, railPts.length);
        var mBar = new THREE.InstancedMesh(barG, woodMat, railPts.length);
        for (var rpi = 0; rpi < railPts.length; rpi++) {
          dummy.position.set(railPts[rpi], 0, -18.8); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
          mPost.setMatrixAt(rpi, dummy.matrix);
          if (rpi < railPts.length - 1 && railPts[rpi + 1] - railPts[rpi] < 3.5) {
            mBar.setMatrixAt(rpi, dummy.matrix);
          } else {
            dummy.scale.set(0, 0, 0); dummy.updateMatrix(); mBar.setMatrixAt(rpi, dummy.matrix);
          }
        }
        mPost.castShadow = mBar.castShadow = true; mPost.frustumCulled = mBar.frustumCulled = false;
        cg.near.add(mPost, mBar);
        // 산기슭 외곽 길목 전신주·전선 한 줄 (사람 사는 동네 경계 감각)
        addUtilityPoleLine(cg.near, [[-110, -56], [-72, -56], [-34, -56], [4, -56], [42, -56], [80, -56], [118, -56]], { alongX: true, height: 9.2, sag: 0.78 });
      })();
    }

    /* ═════════ 세트 4 — 도시뷰 (423번 · 시험판 3차 + 뒤쪽 +Z 단지 창 안전 보완) ═════════ */
    function buildCity() {
      PATHS.length = 0; PTS.length = 0;
      addGround(-1500, 1500, -1500, 1500, townTex, 14, 0, 0);
      addGround(-338, 338, -214, 30, grassTex, 6, 0.012, 1);
      ourBlock(50, 76, 13.2);
      frontYard();

      var main = ribbon([[-320, -70], [-190, -58], [-130, -46], [-78, -60], [-26, -80], [24, -74], [66, -54], [116, -62], [185, -92], [320, -80]], 2.8, pathMat());
      ribbon([[-26, -80], [-36, -112], [-12, -150], [22, -196], [26, -213]], 2.0, pathMat());
      ribbon([[24, -74], [20, -44], [8, -18.6]], 2.0, pathMat());
      (function () {
        var L = [], n = Math.floor(main.getLength() / 30);
        for (var i = 1; i < n; i++) { var p = main.getPointAt(i / n), t = main.getTangentAt(i / n); L.push([p.x - t.z * 2.1, p.z + t.x * 2.1]); }
        for (var lx = -137.5; lx <= 150; lx += 25) L.push([lx, -15.1]);
        lampsAt(L, 4, 13, true);
      })();
      var CL = [[-72, -34, 5, 9], [-104, -84, 8, 13], [52, -32, 4, 8], [92, -88, 7, 12], [-46, -126, 7, 12], [48, -122, 8, 13], [134, -38, 6, 10], [-146, -30, 6, 10], [4, -108, 3, 6], [-150, -110, 8, 13], [150, -130, 8, 13], [-4, -168, 6, 12], [-240, -100, 9, 15], [245, -120, 9, 15], [-250, -40, 6, 11], [250, -44, 6, 11]];
      for (var ci = 0; ci < CL.length; ci++) clump(CL[ci][0], CL[ci][1], CL[ci][2], CL[ci][3]);
      var beds = [[-52, -64, 5, 2.4], [2, -68, 4.4, 2.2], [44, -58, 4, 2.6], [-104, -44, 4.6, 2.4], [96, -52, 4.4, 2.2], [14, -30, 3.2, 2]];
      for (var bdi = 0; bdi < beds.length; bdi++) {
        var bd = beds[bdi], bm = new THREE.Mesh(bedGeo, mulchMat);
        bm.scale.set(bd[2], 1, bd[3]); bm.position.set(bd[0], 0.035, bd[1]); bm.receiveShadow = true; SET.add(bm);
        for (var fi = 0; fi < 12; fi++) {
          var fa = R() * 6.283, fd = Math.sqrt(R()) * 0.82;
          put(R() < 0.6 ? 'F' : 'S', bd[0] + Math.cos(fa) * fd * bd[2], bd[1] + Math.sin(fa) * fd * bd[3], lerp(0.6, 1.0, R()));
        }
      }
      plant();
      for (var x = -330; x <= 330; x += 8.5) if (!blocked(x, -207, 2)) put(R() < 0.5 ? 'a' : 'b', x + R() * 2, -206 - R() * 3, lerp(1.0, 1.3, R()));
      for (var z = -196; z <= 20; z += 9) {
        put(R() < 0.5 ? 'a' : 'b', -(330 - R() * 3), z + R() * 2, lerp(1.0, 1.3, R()));
        put(R() < 0.5 ? 'a' : 'b',   330 - R() * 3,  z + R() * 2, lerp(1.0, 1.3, R()));
      }
      plant({ shadow: false });

      var RD = [[0, -229, 2400, 22, 1], [-352, -150, 2400, 16, 0], [356, -150, 2400, 16, 0], [0, -690, 2400, 16, 1], [-900, -150, 2400, 14, 0], [860, -150, 2400, 14, 0]];
      for (var ri = 0; ri < RD.length; ri++) addRoad(RD[ri][0], RD[ri][1], RD[ri][2], RD[ri][3], RD[ri][4]);
      (function () {
        var L = [], lanes = [-7.6, -3.2, 3.2, 7.6];
        for (var k = 0; k < 44; k++) { var lane = Math.floor(R() * 4); L.push([lerp(-700, 700, R()), -229 + lanes[lane], lane < 2 ? 180 : 0]); }
        for (k = 0; k < 16; k++) { var sx = R() < 0.5 ? -352 : 356; L.push([sx + (R() < 0.5 ? -3.5 : 3.5), lerp(-680, -250, R()), 90]); }
        cars(L);
        var LP = []; for (var lx = -700; lx <= 700; lx += 44) LP.push([lx, -241.5]);
        lampsAt(LP, 8.5, 26, true);
      })();

      // 아파트 단지 14곳(한 덩어리로 묶음, 색 3종)
      var awCity = getWallTexSet('apt_wall', 6.0, 6.0);
      function fm(c) { var m = trackMat(litFacade(new THREE.MeshStandardMaterial({ map: facadeTex, normalMap: awCity.normalMap, color: c, roughness: 0.86 }), maskTex, mask2Tex, true)); m.normalScale.set(0.22, 0.22); return m; }
      function sm(c) { var m = trackMat(new THREE.MeshStandardMaterial({ map: awCity.map, normalMap: awCity.normalMap, color: c, roughness: 0.9 })); m.normalScale.set(0.28, 0.28); return m; }
      function cm(c) { return trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })); }
      var KIND = [
        { front: fm(0xffffff), side: sm(0xffffff), crown: crownMat },
        { front: fm(0xf6ead8), side: sm(0xf3e7d6), crown: cm(0xe4d8c6) },
        { front: fm(0xe6ecf2), side: sm(0xe2e8ee), crown: cm(0xd5dbe1) }
      ];
      var CX = [
        [-470, -430, 2, 3, 10, 25, 0], [-80, -520, 3, 2, 0, 29, 1], [330, -470, 2, 3, -12, 24, 0],
        [700, -350, 2, 2, 90, 22, 2], [-790, -330, 2, 3, 80, 27, 1], [130, -900, 3, 3, 5, 33, 0],
        [640, -820, 3, 2, -8, 27, 1], [-420, -880, 3, 2, 12, 25, 2], [-980, -700, 2, 3, 0, 29, 0],
        [1000, -640, 2, 3, 90, 31, 2], [-1150, -260, 2, 2, 85, 24, 1], [1180, -230, 2, 2, 5, 26, 0],
        [-150, -1300, 3, 2, 0, 30, 2], [520, -1320, 3, 2, 10, 28, 1]
      ];
      var b = batch(), TW_ = [], sd = 0, cxi, i, j;
      for (cxi = 0; cxi < CX.length; cxi++) {
        var q = CX[cxi], cx = q[0], cz = q[1], nx = q[2], nz = q[3], rot = q[4], f0 = q[5], kind = q[6];
        var cs = Math.cos(rot * D2R), sn = Math.sin(rot * D2R);
        for (i = 0; i < nx; i++) for (j = 0; j < nz; j++) {
          var lx2 = (i - (nx - 1) / 2) * 82, lz2 = (j - (nz - 1) / 2) * 98;
          var tx2 = cx + lx2 * cs + lz2 * sn, tz2 = cz - lx2 * sn + lz2 * cs;
          var w = R() < 0.45 ? 33.6 : 50.4, f = f0 + Math.round(lerp(-4, 4, R())), h = f * FLOOR_H, K = KIND[kind], seed = sd++ % 37 + 1;
          TW_.push([tx2, tz2]);
          b.at(tx2, 0, tz2, rot + (R() < 0.2 ? 90 : 0));
          b.add(K.front, wallsGeo(w, 13, 0, h, [0, 1], w / TW, f, seed));
          b.add(K.side, wallsGeo(w, 13, 0, h, [2, 3], 2, f, seed));
          b.box(K.crown, w + 0.5, 1.1, 13.5, 0, h + 0.55, 0);
          b.box(K.crown, 7, 3.6, 6, w * 0.22, h + 2.9, 0);
          b.box(K.crown, 4, 2.4, 4, -w * 0.25, h + 2.3, 0.5);
          SET.userData.bldCount++;
        }
      }
      b.flush(false);

      // [4단계] 도시뷰 대로 건너편 스카이라인 다양화 (상가빌딩 · 주상복합 · 타워형 고층 · 학교 · 구축 5층)
      (function addCitySkylineVariety() {
        var cb = batch();
        var items = [
          // 대로 건너편 상가빌딩 · 주상복합 오피스텔 줄 (z = -260 ~ -272m, 공원 건너 바로 보이는 도시 정면!)
          ['office',    -240, -264, 0, { floors: 10, W: 26, seed: 901 }],
          ['officetel', -172, -268, 0, { floors: 21, seed: 902 }],
          ['office',    -106, -262, 0, { floors: 8,  W: 24, seed: 903 }],
          ['officetel',  -36, -268, 0, { floors: 24, seed: 904 }],
          ['office',      34, -262, 0, { floors: 11, W: 26, seed: 905 }],
          ['officetel',  106, -268, 0, { floors: 19, seed: 906 }],
          ['office',     174, -262, 0, { floors: 9,  W: 24, seed: 907 }],
          ['officetel',  248, -268, 0, { floors: 22, seed: 908 }],
          // 중간 구역: 학교 + 구축 5층 저층 단지 (리듬감 있는 중층부)
          ['school',    -215, -338, 0, { floors: 4, seed: 911 }],
          ['oldApt',     145, -335, 0, { units: 5, roof: 'gable', seed: 912 }],
          ['oldApt',     215, -335, 0, { units: 5, roof: 'flat',  seed: 913 }],
          ['oldApt',     180, -372, 0, { units: 6, roof: 'gable', seed: 914 }],
          // 고층 랜드마크 타워형 아파트 (34~45층 십자형 · 판상형 단지들 사이로 솟는 서울 스카이라인)
          ['aptTower',  -295, -380, 0,  { floors: 38, seed: 921 }],
          ['aptTower',   -10, -390, 12, { floors: 43, seed: 922 }],
          ['aptTower',    88, -415, 0,  { floors: 36, seed: 923 }],
          ['aptTower',   270, -405, 10, { floors: 40, seed: 924 }],
          ['aptTower',  -180, -600, 0,  { floors: 42, seed: 925, far: true }],
          ['aptTower',    45, -620, 0,  { floors: 45, seed: 926, far: true }],
          ['aptTower',   260, -610, 0,  { floors: 38, seed: 927, far: true }],
          ['aptTower',  -410, -580, 0,  { floors: 35, seed: 928, far: true }]
        ];
        for (var ci2 = 0; ci2 < items.length; ci2++) {
          var it = items[ci2];
          var res = RB.buildMidBuilding(it[0], it[4]);
          rbEmitToBatch(cb, res, it[1], it[2], it[3]);
          SET.userData.bldCount++;
        }
        rbFinishBatch(cb, false);
      })();

      for (cxi = 0; cxi < CX.length; cxi++) {
        var q2 = CX[cxi];
        for (var k = 0; k < q2[2] * q2[3] * 3; k++) {
          var tx3 = q2[0] + lerp(-q2[2], q2[2], R()) * 46, tz3 = q2[1] + lerp(-q2[3], q2[3], R()) * 54;
          var hit = false;
          for (var ti = 0; ti < TW_.length; ti++) if (Math.abs(TW_[ti][0] - tx3) < 30 && Math.abs(TW_[ti][1] - tz3) < 12) { hit = true; break; }
          if (!hit) put(R() < 0.5 ? 'a' : 'b', tx3, tz3, lerp(1.0, 1.4, R()));
        }
      }
      plant({ shadow: false, contact: false });
      townBoxes(function (tx4, tz4) {
        if ((Math.abs(tx4) < 350 && tz4 > -244 && tz4 < 60) || (Math.abs(tx4) < 300 && tz4 > -395 && tz4 < -244) || tz4 > 110) return true;
        for (var rj = 0; rj < RD.length; rj++) {
          var rd = RD[rj];
          if (rd[4] ? Math.abs(tz4 - rd[1]) < rd[3] / 2 + 12 : Math.abs(tx4 - rd[0]) < rd[3] / 2 + 13) return true;
        }
        for (var cj = 0; cj < CX.length; cj++) {
          var cq = CX[cj];
          if (Math.abs(tx4 - cq[0]) < cq[2] * 52 + 16 && Math.abs(tz4 - cq[1]) < cq[3] * 60 + 16) return true;
        }
        return false;
      }, -1250, 1250, -1400, 100);

      var L1 = mkNoise(51), rg = mkRidged(52);
      function Hc(tx5, tz5) {
        var r = Math.hypot(tx5, tz5); if (r < 1380) return 0;
        var back = sstep(300, 0, tz5); if (back <= 0) return 0;
        var u0 = (tx5 + 1650) / 900, v0 = (tz5 + 1500) / 760, q = u0 * u0 + v0 * v0, big = q < 1 ? (1 - q) * (1 - q) : 0;
        return back * (300 * sstep(1400, 2400, r) * (0.3 + 0.7 * sstep(0.25, 0.75, L1(tx5 / 1300, tz5 / 1300))) * (0.35 + 0.65 * rg(tx5 / 760, tz5 / 760)) + 330 * big * (0.5 + 0.5 * rg(tx5 / 520 + 2, tz5 / 520)));
      }
      var MC = RedamMountain.mountain(Hc, { r0: 1380, r1: 3300, a0: -2.5, a1: 2.5, rock: 0.4, macro: macroTex, trails: false });
      trackMountObj(MC.mesh); SET.add(MC.mesh);
      SET.userData.onSun.push(function (wxSun, force) { MC.onSun(wxSun, force, sunDir); });

      // 등 뒤(+Z 단지 쪽) 벽 창 안전 보완(별도 시드로 앞·옆 도시·공원 구도는 시험판 3차와 100% 동일)
      var R2 = rng(20261222);
      var rb = batch(), rearCX = [[-46, 104, 50.4, 24, 0], [42, 118, 33.6, 26, 1], [-88, 212, 50.4, 25, 2], [28, 226, 50.4, 27, 0], [116, 198, 33.6, 23, 1]];
      for (var rbi = 0; rbi < rearCX.length; rbi++) {
        var rc0 = rearCX[rbi], rw = rc0[2], rf = rc0[3], rh = rf * FLOOR_H, RK = KIND[rc0[4]], rsd = (rbi + 11) % 37 + 1;
        rb.at(rc0[0], 0, rc0[1], 0);
        rb.add(RK.front, wallsGeo(rw, 13, 0, rh, [0, 1], rw / TW, rf, rsd));
        rb.add(RK.side, wallsGeo(rw, 13, 0, rh, [2, 3], 2, rf, rsd));
        rb.box(RK.crown, rw + 0.5, 1.1, 13.5, 0, rh + 0.55, 0);
        SET.userData.bldCount++;
      }
      rb.flush(false);
      for (var rti = 0; rti < 14; rti++) {
        T[R2() < 0.5 ? 'a' : 'b'].push({ x: lerp(-84, 84, R2()), y: 0, z: lerp(28, 72, R2()), s: lerp(0.9, 1.25, R2()), ry: R2() * 6.283 });
      }
      plant({ shadow: false, contact: false });
      townBoxes(function (tx6, tz6) {
        if (tz6 < 145) return true;
        for (var cj2 = 0; cj2 < rearCX.length; cj2++) if (Math.hypot(rearCX[cj2][0] - tx6, rearCX[cj2][1] - tz6) < 42) return true;
        return false;
      }, -540, 540, 150, 480, R2);

      // [#285] 도시뷰 4가지 구성 기법 연결
      (function addCityComp() {
        var cg = ensureCompGroups();

        // ② 도시 스카이라인 너머 2겹 원경 산맥 (아차산·예봉산·북한산 느낌의 공기층 배경)
        buildLayeredRidges(cg.mountain, {
          layers: [
            { r: 1750, yBase: 0, hMin: 150, hMax: 340, haze: 0.58, mistAmt: 0.44, seed: 701, freq: 940, col: 0x334b38, waveFreq: 4.4, phase: 1.1, segs: 120, rows: 4 },
            { r: 2550, yBase: 0, hMin: 250, hMax: 500, haze: 0.78, mistAmt: 0.45, seed: 727, freq: 1260, col: 0x3e554c, waveFreq: 3.4, phase: 2.7, segs: 110, rows: 4 }
          ]
        });

        // ③ 도시 빽빽함 + 들쭉날쭉 스카이라인 + 1~2층 상가 간판 띠 + 옥상 잡동사니 + 밤 차 불빛 흐름!
        var cityRoofs = [];
        // 기존 아파트 14단지 + 대로변 스카이라인 건물들의 옥상 수집
        for (var ci3 = 0; ci3 < TW_.length; ci3++) {
          if (Math.hypot(TW_[ci3][0], TW_[ci3][1]) < 950) {
            cityRoofs.push({ x: TW_[ci3][0], y: 27 * FLOOR_H + 1.1, z: TW_[ci3][1], w: 38, d: 13.2, rot: 0, isHigh: true, isShop: false });
          }
        }
        // 기존 대로변 items(1열) 틈새(45m씩 비어있던 곳!)를 촘촘히 채우는 중·고층 + 뒤열 들쭉날쭉 랜드마크 타워
        var denseItems = [
          // 1열 빈 틈 채우기 (z = -256 ~ -286m, 낮·높이 들쭉날쭉 5~28층 -> 건물 사이 파란 구멍 제거!)
          ['office',    -206, -260, 0,  { floors: 14, W: 28, seed: 941 }],
          ['office',    -139, -268, 0,  { floors: 17, W: 28, seed: 942 }],
          ['officetel',  -71, -264, 0,  { floors: 29, seed: 943 }],
          ['office',      -1, -258, 0,  { floors: 7,  W: 30, seed: 944 }],
          ['officetel',   70, -266, 0,  { floors: 26, seed: 945 }],
          ['office',     140, -260, 0,  { floors: 13, W: 28, seed: 946 }],
          ['officetel',  211, -266, 0,  { floors: 28, seed: 947 }],
          ['office',     284, -262, 0,  { floors: 15, W: 26, seed: 948 }],
          ['office',    -278, -264, 0,  { floors: 12, W: 26, seed: 949 }],
          // 1.5열 ~ 2열 중밀도 오피스 · 주상복합 (z = -305 ~ -370m, 14~36층 빽빽한 도시 층위)
          ['officetel', -195, -320, 0,  { floors: 25, seed: 951 }],
          ['aptTower',  -128, -335, 10, { floors: 36, seed: 952 }],
          ['office',     -56, -318, 0,  { floors: 18, W: 30, seed: 953 }],
          ['officetel',   16, -326, 0,  { floors: 31, seed: 954 }],
          ['office',      86, -322, 0,  { floors: 16, W: 28, seed: 955 }],
          ['aptTower',   152, -342, 0,  { floors: 34, seed: 956 }],
          ['officetel',  228, -328, 0,  { floors: 27, seed: 957 }],
          ['aptTower',  -255, -345, 0,  { floors: 33, seed: 958 }],
          // 3열 초고층 들쭉날쭉 랜드마크 타워 군락 (z = -435 ~ -585m, 32~54층!)
          ['aptTower',  -150, -455, 0,  { floors: 46, seed: 961 }],
          ['aptTower',   -68, -475, 15, { floors: 52, seed: 962 }],
          ['aptTower',    24, -460, 0,  { floors: 48, seed: 963 }],
          ['aptTower',   122, -485, 8,  { floors: 54, seed: 964 }],
          ['aptTower',   205, -458, 0,  { floors: 44, seed: 965 }],
          ['aptTower',  -245, -490, 0,  { floors: 42, seed: 966, far: true }],
          ['aptTower',  -105, -575, 0,  { floors: 49, seed: 967, far: true }],
          ['aptTower',    78, -590, 12, { floors: 51, seed: 968, far: true }],
          ['aptTower',   315, -480, 0,  { floors: 43, seed: 969, far: true }]
        ];
        var db = batch();
        for (var di = 0; di < denseItems.length; di++) {
          var dit = denseItems[di], dres = RB.buildMidBuilding(dit[0], dit[4]);
          rbEmitToBatch(db, dres, dit[1], dit[2], dit[3]);
          var fls = dit[4].floors || 20;
          var fh = dit[0] === 'office' ? 3.5 : (dit[0] === 'officetel' ? 3.2 : 2.95);
          cityRoofs.push({
            x: dit[1], y: fls * fh + 1.2, z: dit[2],
            w: dit[4].W || (dit[0] === 'aptTower' ? 24 : 26),
            d: dit[0] === 'aptTower' ? 22 : 18,
            rot: dit[3], isHigh: fls >= 22, isShop: dit[0] === 'office' || dit[0] === 'officetel'
          });
        }
        // 기존 1열 8개 건물 옥상에도 잡동사니 추가
        var origRow1 = [[-240,-264,10,26],[-172,-268,21,24],[-106,-262,8,24],[-36,-268,24,24],[34,-262,11,26],[106,-268,19,24],[174,-262,9,24],[248,-268,22,24]];
        for (di = 0; di < origRow1.length; di++) {
          var or1 = origRow1[di];
          cityRoofs.push({ x: or1[0], y: or1[2] * 3.3 + 1.2, z: or1[1], w: or1[3], d: 18, rot: 0, isHigh: or1[2] >= 18, isShop: true });
        }
        var dms = db.flush(false);
        for (di = 0; di < dms.length; di++) { SET.remove(dms[di]); cg.city.add(dms[di]); }

        // 대로변 1~2층 상가 전면 간판 띠 + 쇼윈도 불빛 (낮엔 도시 색감, 밤엔 아래쪽 블랙홀 완벽 해소!)
        var shopSignG = trackGeo(new THREE.BoxGeometry(1, 1, 1));
        var shopSignMat = trackMat(new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1 }));
        shopSignMat.onBeforeCompile = function (sh) {
          sh.uniforms.uNight = U.night;
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uNight;')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (2.2 * uNight);');
        };
        shopSignMat.customProgramCacheKey = function () { return 'compShopBand'; };
        var sbList = [], sbR = rng(9801);
        var sbPal = [0x1f3a5c, 0xc94a38, 0x2a5a44, 0xd8a848, 0xe8e2d6, 0x354b6e, 0x9b4832, 0x264852];
        for (var sx = -290; sx <= 290; sx += 11.5) {
          if (sbR() < 0.12) continue;
          var sw0 = lerp(6.5, 10.2, sbR()), sh0 = lerp(1.2, 2.2, sbR());
          sbList.push({ x: sx, y: lerp(4.2, 7.6, sbR()), z: -246.5 + lerp(-2, 1, sbR()), sx: sw0, sy: sh0, sz: 0.5, col: sbPal[Math.floor(sbR() * sbPal.length)] });
          // 1층 밝은 쇼윈도 띠
          sbList.push({ x: sx, y: 2.0, z: -247.0, sx: sw0 * 0.92, sy: 2.8, sz: 0.3, col: sbR() < 0.5 ? 0xf6e6c8 : 0xe4eef8 });
        }
        var mSb2 = new THREE.InstancedMesh(shopSignG, shopSignMat, sbList.length);
        var cSb = new THREE.Color();
        for (di = 0; di < sbList.length; di++) {
          var sbi = sbList[di];
          dummy.position.set(sbi.x, sbi.y, sbi.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(sbi.sx, sbi.sy, sbi.sz); dummy.updateMatrix();
          mSb2.setMatrixAt(di, dummy.matrix); mSb2.setColorAt(di, cSb.setHex(sbi.col));
        }
        mSb2.frustumCulled = false; cg.city.add(mSb2);

        // 옥상 잡동사니 (물탱크 · 실외기 · 기계실 · 안테나 · 간판 · 빨간 항공장애등)
        buildRooftopClutter(cg.city, cityRoofs, 6101);

        // 밤 도로 차 불빛 흐름 (대로 왕복 4차선 + 먼 대로 + 남북로 — uTime에 따라 살아 움직이는 야경!)
        buildTrafficFlow(cg.city, [
          { cx: 0, cz: -229, len: 1400, alongX: true, lanes: [
            { off: -7.6, dir: -1, speed: 18, count: 30 },
            { off: -3.2, dir: -1, speed: 22, count: 34 },
            { off:  3.2, dir:  1, speed: 21, count: 34 },
            { off:  7.6, dir:  1, speed: 17, count: 30 }
          ]},
          { cx: 0, cz: -690, len: 1600, alongX: true, lanes: [
            { off: -3.6, dir: -1, speed: 20, count: 22 },
            { off:  3.6, dir:  1, speed: 20, count: 22 }
          ]},
          { cx: -352, cz: -380, len: 1000, alongX: false, lanes: [
            { off: -3.5, dir: 1, speed: 16, count: 16 },
            { off:  3.5, dir: -1, speed: 16, count: 16 }
          ]},
          { cx:  356, cz: -380, len: 1000, alongX: false, lanes: [
            { off: -3.5, dir: 1, speed: 16, count: 16 },
            { off:  3.5, dir: -1, speed: 16, count: 16 }
          ]}
        ], 6102);

        // ④ 도시뷰 3층 저층 '사람 사는 흔적' (휑한 앞 잔디밭 -> 진짜 도심 공원 + 대로변 전신주/전선/신호등/버스정류장!)
        var cBenches = [
          [-56, -61, 8], [-32, -76, -15], [-10, -78, 5], [14, -75, -10], [36, -64, 14], [58, -56, -8],
          [-22, -45, 0], [24, -44, 0], [-14, -18.8, 0], [18, -18.8, 0],
          [-28, -112, 80], [-10, -148, 70], [16, -184, -80], [42, -135, 10]
        ];
        var cBollards = [];
        for (var bx2 = -36; bx2 <= 40; bx2 += 3.2) {
          if (Math.abs(bx2 - 8) > 3.0) cBollards.push([bx2, -15.4]);
        }
        var cSigns = [[-16, -58, 12, 0x244e6b], [20, -46, -15, 0x2f5a40], [4, -108, 0, 0x244e6b], [-24, -145, 18, 0x3b4856]];
        var cPagolas = [[-36, -42, 12], [38, -44, -14], [-6, -124, 5]];
        addParkFurniture(cg.near, cBenches, cBollards, cSigns, cPagolas);
        // 공원 산책로 경계(z=-118m, 3층 창밖 생활선) + 대로변(z=-213m) 전신주 + 처진 전선!
        addUtilityPoleLine(cg.near, [[-110, -118], [-74, -118], [-38, -118], [-2, -118], [34, -118], [70, -118], [106, -118]], { alongX: true, height: 10.2, sag: 0.78 });
        addUtilityPoleLine(cg.near, [[-175, -213], [-132, -213], [-89, -213], [-46, -213], [-3, -213], [40, -213], [83, -213], [126, -213], [169, -213]], { alongX: true, height: 10.8, sag: 0.85 });
        // 공원 앞쪽 가로변 가로등 + 신호등 + 파란 도로표지판 + 버스정류장 쉘터
        addStreetSignals(cg.near, [[-110, -217, 0], [-18, -217, 0], [76, -217, 0], [168, -217, 0]], [[-58, -216.5], [46, -216.5]]);
        // 앞 공원 잔디밭 중앙 허전함을 깨는 화강암 경계석 원형 쉼터 + 관목 군락
        var plazaG = trackGeo(new THREE.CircleGeometry(7.5, 32)); plazaG.rotateX(-Math.PI / 2);
        var plazaM = new THREE.Mesh(plazaG, paveMat(9, 9, 0xd8d3c9));
        plazaM.position.set(-14, 0.04, -52); plazaM.receiveShadow = true; cg.near.add(plazaM);
        var plazaM2 = new THREE.Mesh(plazaG, paveMat(9, 9, 0xd8d3c9));
        plazaM2.position.set(22, 0.04, -96); plazaM2.receiveShadow = true; cg.near.add(plazaM2);
      })();
    }

    var BUILDERS = { apt: buildApt, villa: buildVilla, mount: buildMount, city: buildCity };

    function useSet(name) {
      if (!SCN_INFO[name]) name = 'apt';
      if (!SETS[name]) {
        var g = new THREE.Group();
        g.userData = { presetName: name, occ: [], onSun: [], ourBld: null, ourDim: SCN_INFO[name].ourDim.slice(), treeCount: 0, bldCount: 0 };
        world.add(g);
        SETS[name] = g;
        SET = g;
        R = rng(SCN_INFO[name].seed);
        BUILDERS[name]();
        g.traverse(function (o) { if (o.material && o !== g.userData.ourBld) portalize(o.material); });
      }
      var ks = Object.keys(SETS);
      for (var i = 0; i < ks.length; i++) SETS[ks[i]].visible = ks[i] === name;
      var changed = curName !== name || !CUR;
      CUR = SETS[name];
      curName = name;
      if (changed) {
        var sR = name === 'villa' ? 56 : 65;
        sunOut.shadow.camera.left = -sR; sunOut.shadow.camera.right = sR;
        sunOut.shadow.camera.top = sR; sunOut.shadow.camera.bottom = -sR;
        sunOut.shadow.camera.updateProjectionMatrix();
        sunOut.target.position.set(0, 0, name === 'villa' ? -24 : -32);
        shadowDirty = true;
      }
      return changed;
    }

    /* ═════════ 동기화: 세트 · 층 · 방 크기 · 본 앱 해/날씨/밤 → 바깥 자리·빛·해 가림 ═════════ */
    var _v = new THREE.Vector3(), _ovZ = new THREE.Color(), _ovH = new THREE.Color(), rc = new THREE.Raycaster();
    var shadowDirty = true, lastSig = '', lastOcc = 1, lastNight = 0, lastFloor = 12, lastCalls = 0, lastTris = 0;

    function sync(p) {
      var preset = p.preset && SCN_INFO[p.preset] ? p.preset : 'apt';
      var setChanged = useSet(preset);
      var meta = SCN_INFO[curName];
      var flr = clamp(Math.round(p.floor || meta.def), 1, meta.max);
      var bayX = p.bayX || 0;
      var worldX = curName === 'villa' ? clamp(Math.abs(bayX) * 0.55, 0, 5.5) : bayX;      // 주택가는 우리 빌라 대지(-10.8~+2.8m) 안쪽 유지
      var az = p.azDeg != null ? p.azDeg : 0;
      var el = p.elDeg != null ? p.elDeg : 38;
      var face = p.faceDeg != null ? p.faceDeg : 0;
      var hr = p.hr != null ? p.hr : 13.5;
      var wxv = clamp(p.wxv != null ? p.wxv : 0, 0, 2);
      var wxSun = clamp(p.wxSun != null ? p.wxSun : 1, 0, 1);
      var RW = p.W || 4.8, RD = p.D || 4.2, RT = p.T || 0.15;
      var wallsMask = p.wallsMask || 1;
      var instant = !!p.instant;

      lastFloor = flr;
      world.position.set(worldX, -((flr - 1) * FLOOR_H + 0.9), 0);

      // 우리 동 그림자 덩어리 — 창이 있는 벽을 가리지 않게 뒤쪽에 맞춤(세트별 크기 반영)
      var ourBld = CUR.userData.ourBld;
      if (ourBld) {
        var dim = CUR.userData.ourDim || meta.ourDim;
        var has0 = !!(wallsMask & 1), has1 = !!(wallsMask & 2), has2 = !!(wallsMask & 4), has3 = !!(wallsMask & 8);
        var bw = dim[0], bh = dim[1], bd = dim[2], bx0 = 0, bz0 = -RD / 2 - RT + bd / 2 + 0.02;
        if (has2 && !has0) bz0 = RD / 2 + RT - bd / 2 - 0.02;
        if (has1 && has3) { bw = Math.max(2, RW + 2 * RT - 0.12); bx0 = 0; }
        else if (has1) bx0 = RW / 2 + RT - bw / 2;
        else if (has3) bx0 = -RW / 2 - RT + bw / 2;
        if (has0 && has2) { bd = Math.max(2, RD + 2 * RT - 0.12); bz0 = 0; }
        ourBld.scale.set(bw, bh, bd);
        ourBld.position.set(bx0 - worldX, bh / 2, bz0);
      }

      // 해 방향(남=0, 서=+90, 동=-90, 북=180 — 시험판 2·3차와 동일한 방 좌표)
      var a = (az - face) * D2R, e = el * D2R;
      sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
      U.uSunDir.value.copy(sunDir);

      // 하늘 색 (시험판 2·3차 기준표 + 본 앱 날씨 3단계 연동)
      var i = 0;
      while (i < SKY_RAMP.length - 2 && el > SKY_RAMP[i + 1].e) i++;
      var k = clamp((el - SKY_RAMP[i].e) / (SKY_RAMP[i + 1].e - SKY_RAMP[i].e), 0, 1);
      var A = SKY_RAMP[i], B = SKY_RAMP[i + 1];
      U.uZen.value.setRGB(lerp(A.z[0], B.z[0], k), lerp(A.z[1], B.z[1], k), lerp(A.z[2], B.z[2], k));
      U.uHor.value.setRGB(lerp(A.h[0], B.h[0], k), lerp(A.h[1], B.h[1], k), lerp(A.h[2], B.h[2], k));

      var day = sstep(-1, 10, el), warm = sstep(0, 24, el), night = sstep(1, -6, el);
      var skyBright = sstep(-6, 12, el);
      if (wxv > 0.005) {
        var wx1 = clamp(wxv, 0, 1), wx2 = clamp(wxv - 1, 0, 1);
        var ovMix = clamp(wx1 * 0.32 + wx2 * 0.62, 0, 0.92) * skyBright;
        var lumZ = 0.2126 * U.uZen.value.r + 0.7152 * U.uZen.value.g + 0.0722 * U.uZen.value.b;
        var lumH = 0.2126 * U.uHor.value.r + 0.7152 * U.uHor.value.g + 0.0722 * U.uHor.value.b;
        _ovZ.setRGB(lerp(lumZ, 0.48 * skyBright, 0.55), lerp(lumZ, 0.51 * skyBright, 0.55), lerp(lumZ, 0.56 * skyBright, 0.55));
        _ovH.setRGB(lerp(lumH, 0.68 * skyBright, 0.55), lerp(lumH, 0.71 * skyBright, 0.55), lerp(lumH, 0.75 * skyBright, 0.55));
        U.uZen.value.lerp(_ovZ, ovMix);
        U.uHor.value.lerp(_ovH, ovMix);
      }

      U.uSunCol.value.setRGB(1, lerp(0.5, 0.96, warm), lerp(0.24, 0.9, warm)).multiplyScalar(day * lerp(1, 0.15, clamp(wxv * 0.5, 0, 1)));
      U.uDisk.value = clamp(1 - wxv * 0.65, 0, 1);
      U.uWxv.value = wxv;
      updateWindowNearPos(RW, RD, RT, wallsMask);
      if (hillMesh) hillMesh.visible = !(curName === 'mount' && COMP.mountain);
      var sunI = 3.6 * day * lerp(0.38, 1.0, sstep(2, 22, el)) * wxSun;
      sunOut.color.setRGB(1, lerp(0.56, 0.97, warm), lerp(0.3, 0.92, warm));
      sunOut.intensity = sunI;
      sunOut.castShadow = sunI > 0.06;
      sunOut.shadow.normalBias = curName === 'villa' ? 0.045 : 0.1;
      sunOut.position.copy(sunOut.target.position).addScaledVector(
        sunDir.y > 0.02 ? sunDir : _v.set(sunDir.x, 0.02, sunDir.z).normalize(), 520
      );

      out.environmentIntensity = 1.0 + 0.14 * clamp(wxv, 0, 2) * skyBright;
      out.fog.color.copy(U.uHor.value).lerp(U.uZen.value, 0.12);
      out.fog.density = meta.fog * (1 + 0.35 * clamp(wxv, 0, 2));

      var hrN = hr < 6 ? hr + 24 : hr;
      U.night.value = night;
      U.lit.value = (hr >= 6 && hr < 18) ? 0.15 : lerp(0.42, 0.18, clamp((hrN - 20) / 4, 0, 1));
      lampHead.color.setRGB(lerp(0.7, 6, night), lerp(0.7, 4.6, night), lerp(0.68, 2.6, night));
      poolMat.opacity = night * 0.42;
      hillMat.color.setRGB(0.3, 0.36, 0.4).multiplyScalar(lerp(0.05, 1, sstep(-8, 8, el))).lerp(U.uHor.value, 0.62);
      townPts.opacity = night * 0.9;
      beaconMat.color.setRGB(lerp(0.2, 7, night), lerp(0.05, 0.5, night), lerp(0.05, 0.4, night));
      lastNight = night;

      // 산 골짜기 그늘 등 세트별 해 연동 갱신 (423번)
      var onSunList = CUR.userData.onSun;
      for (var si = 0; si < onSunList.length; si++) onSunList[si](wxSun, instant || setChanged);

      // 맞은편 동 해 가림 재기 → 방에 드는 직사광 비율(0..1)
      out.updateMatrixWorld(true);
      var occList = CUR.userData.occ || [];
      var winPts = p.winPts || [], facing = 0, open = 0;
      if (sunDir.y > 0.01 && wxSun > 0.01 && winPts.length && occList.length) {
        for (var wi2 = 0; wi2 < winPts.length; wi2++) {
          var wp = winPts[wi2];
          if (sunDir.dot(wp.n) < 0.03) continue;
          facing++;
          rc.set(wp.pos, sunDir); rc.far = curName === 'mount' ? 2400 : 900;
          if (!rc.intersectObjects(occList, false).length) open++;
        }
      }
      lastOcc = facing ? open / facing : 1;
      if (curName === 'mount') {
        // 정면 산 너머 낮은 역광 시 산골짜기 그늘 자연 감쇠 (산 기슭 과노출 띠 방지)
        var mntBacklit = sstep(-0.45, -0.88, sunDir.z) * (1 - sstep(6, 18, el));
        sunOut.intensity *= lerp(1.0, 0.34, mntBacklit) * lerp(0.18, 1.0, lastOcc);
        sunOut.castShadow = sunOut.intensity > 0.06;
      }

      var sig = [curName, flr, worldX.toFixed(1), az.toFixed(1), el.toFixed(1), face.toFixed(0), wxv.toFixed(2), wallsMask].join('|');
      if (sig !== lastSig || setChanged) {
        lastSig = sig;
        if (sunOut.castShadow) shadowDirty = true;
      }
      var ek = [Math.round(el * 2), Math.round((az - face) / 6), Math.round(wxv * 5)].join('|');
      if (ek !== envKey || !envRT) {
        envKey = ek;
        clearTimeout(envTimer);
        if (instant || !envRT) rebuildEnv();
        else envTimer = setTimeout(rebuildEnv, 90);
      }
      return { sunOcc: lastOcc, outExp: 1.0, night: night, hor: U.uHor.value };
    }

    function render(r, cam, roomExp, toTarget, outExpOverride) {
      if (!CUR) useSet('apt');
      U.uTime.value = (typeof global !== 'undefined' && typeof global.__OUT_FIXED_TIME === 'number')
        ? global.__OUT_FIXED_TIME
        : (performance.now() * 0.001);
      sky.position.copy(cam.position);
      var prevSm = r.shadowMap.needsUpdate;
      if (shadowDirty && sunOut.castShadow) {
        r.shadowMap.needsUpdate = true;
        shadowDirty = false;
      } else {
        r.shadowMap.needsUpdate = false;
      }
      var prevExp = r.toneMappingExposure;
      if (outExpOverride != null) r.toneMappingExposure = outExpOverride;
      else if (!toTarget) r.toneMappingExposure = 1.0;
      var beforeCalls = r.info.autoReset ? 0 : r.info.render.calls;
      var beforeTris = r.info.autoReset ? 0 : r.info.render.triangles;
      r.render(out, cam);
      if (!toTarget) {
        lastCalls = Math.max(0, r.info.render.calls - beforeCalls);
        lastTris = Math.max(0, r.info.render.triangles - beforeTris);
      }
      r.toneMappingExposure = prevExp;
      r.shadowMap.needsUpdate = prevSm;
    }

    function setQuality(q) {
      if (!q) return;
      if (typeof q.townShadow === 'boolean') {
        townShadowOn = q.townShadow;
        for (var i = 0; i < aptTownMeshes.length; i++) aptTownMeshes[i].castShadow = aptTownMeshes[i].receiveShadow = townShadowOn;
        shadowDirty = true;
      }
    }

    function pause() { clearTimeout(envTimer); envTimer = 0; }

    function dispose() {
      clearTimeout(envTimer); envTimer = 0;
      if (envRT) { envRT.dispose(); envRT = null; out.environment = null; }
      if (pmrem) { pmrem.dispose(); pmrem = null; }
      if (sunOut.shadow && sunOut.shadow.map) { sunOut.shadow.map.dispose(); sunOut.shadow.map = null; }
      var i;
      for (i = 0; i < bakeRTs.length; i++) bakeRTs[i].dispose(); bakeRTs.length = 0;
      for (i = 0; i < texList.length; i++) texList[i].dispose();
      for (i = 0; i < geoList.length; i++) geoList[i].dispose();
      for (i = 0; i < matList.length; i++) matList[i].dispose();
      texList.length = geoList.length = matList.length = 0;
    }

    function applyCompVisibility() {
      U.uCloudOn.value = COMP.sky ? 1 : 0;
      var ks = Object.keys(SETS);
      for (var i = 0; i < ks.length; i++) {
        var cg = SETS[ks[i]].userData.compGroups;
        if (!cg) continue;
        cg.mountain.visible = COMP.mountain;
        cg.city.visible = COMP.city;
        cg.near.visible = COMP.near;
      }
      windowNearGroup.visible = COMP.near && lastHasFront;
      if (hillMesh) hillMesh.visible = !(curName === 'mount' && COMP.mountain);
    }

    function setComp(c) {
      if (!c) return;
      if (typeof c.sky === 'boolean') COMP.sky = c.sky;
      if (typeof c.mountain === 'boolean') COMP.mountain = c.mountain;
      if (typeof c.city === 'boolean') COMP.city = c.city;
      if (typeof c.near === 'boolean') COMP.near = c.near;
      applyCompVisibility();
    }

    return {
      scene: out,
      sync: sync,
      render: function (r, cam, roomExp, toTarget, outExpOverride) {
        if (typeof global !== 'undefined' && global.__OUT_COMP) {
          var _gc = global.__OUT_COMP;
          COMP.sky      = _gc.sky !== undefined ? !!_gc.sky : COMP.sky;
          COMP.mountain = _gc.mountain !== undefined ? !!_gc.mountain : COMP.mountain;
          COMP.city     = _gc.city !== undefined ? !!_gc.city : COMP.city;
          COMP.near     = _gc.near !== undefined ? !!_gc.near : COMP.near;
          applyCompVisibility();
        }
        return render(r, cam, roomExp, toTarget, outExpOverride);
      },
      setQuality: setQuality,
      setComp: setComp,
      getComp: function () { return { sky: COMP.sky, mountain: COMP.mountain, city: COMP.city, near: COMP.near }; },
      pause: pause,
      dispose: dispose,
      stats: function () {
        // 중복 URL 제외한 실제 고유 텍스처 VRAM 합산
        var seen = {}, totalBytes = 0, loadedCnt = 0, ktxCnt = 0, webpCnt = 0, formats = {};
        for (var ti = 0; ti < OUTSIDE_TEX_META.length; ti++) {
          var rec = OUTSIDE_TEX_META[ti];
          if (seen[rec.url]) continue;
          seen[rec.url] = true;
          if (rec.vramBytes > 0) {
            totalBytes += rec.vramBytes;
            loadedCnt++;
            if (rec.mode === 'ktx2') { ktxCnt++; formats[rec.format] = (formats[rec.format] || 0) + 1; }
            else webpCnt++;
          }
        }
        return {
          ready: !!envRT, preset: curName, built: Object.keys(SETS),
          floor: lastFloor, maxFloor: SCN_INFO[curName].max,
          buildings: CUR ? CUR.userData.bldCount : 0,
          trees: CUR ? CUR.userData.treeCount : 0,
          nearTrees: CUR ? (CUR.userData.nearTreeCount || 0) : 0,
          impTrees: CUR ? (CUR.userData.impTreeCount || 0) : 0,
          sm: SM_OUT, sunOcc: lastOcc, night: lastNight,
          envRebuilds: envRebuilds, calls: lastCalls, tris: lastTris,
          useKtx2: USE_KTX2, pendingKtx2: OUTSIDE_PENDING_KTX2,
          texUniqueLoaded: loadedCnt, ktx2Loaded: ktxCnt, webpLoaded: webpCnt,
          texVramMB: +(totalBytes / (1024 * 1024)).toFixed(2),
          ktxFormats: formats
        };
      }
    };
  }

  global.RedamOutside3D = { create: create, FLOOR_H: FLOOR_H, PRESETS: SCN_INFO };
})(typeof window !== 'undefined' ? window : globalThis);
