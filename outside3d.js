(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['outside3d.js']='20261458';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// outside3d.js — 입체 방 창밖 3D 무대 세트 4종: 아파트 · 주택가 · 산 · 도시(420·423번 · 결정 #677 · #678 · #680 · #681 · 문서 #1009)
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
    'uniform vec3 uZen,uHor,uSunCol,uSunDir; uniform float uDisk; varying vec3 vDir;',
    'void main(){ vec3 d=normalize(vDir); float y=d.y;',
    '  vec3 c=mix(uHor,uZen,pow(clamp(y,0.,1.),0.42));',
    '  if(y<0.) c=mix(uHor,uHor*0.5,clamp(-y*5.,0.,1.));',
    '  float sd=max(dot(d,uSunDir),0.);',
    '  c+=uSunCol*(pow(sd,5.)*0.08+pow(sd,60.)*0.22);',
    '  c+=uSunCol*uDisk*smoothstep(0.99975,0.99992,sd)*14.;',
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
      for (var i = 0; i < WINS.length; i++) {
        var k = WINS[i][0], x = WINS[i][1], w = WINS[i][2], y0 = WINS[i][3], y1 = WINS[i][4];
        g.fillStyle = '#2b2e33'; rect(g, x - 0.06, y0 - 0.06, w + 0.12, y1 + 0.06);
        g.fillStyle = '#aab8c6'; rect(g, x, y0, w, y1);
        g.fillStyle = '#2b2e33';
        if (k === 'L') { rect(g, x + w / 3 - 0.03, y0, 0.06, y1); rect(g, x + 2 * w / 3 - 0.03, y0, 0.06, y1); }
        else rect(g, x + w / 2 - 0.025, y0, 0.05, y1);
        if (k === 'L') {
          g.fillStyle = 'rgba(214,232,226,.25)'; rect(g, x, y0, w, y0 + 1.05);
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
    var U = {
      uZen: { value: new THREE.Color() },
      uHor: { value: new THREE.Color() },
      uSunCol: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uDisk: { value: 1 },
      night: { value: 0 },
      lit: { value: 0.4 }
    };
    function mkSky(diskUniform) {
      return trackMat(new THREE.ShaderMaterial({
        vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
        side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
        uniforms: { uZen: U.uZen, uHor: U.uHor, uSunCol: U.uSunCol, uSunDir: U.uSunDir, uDisk: diskUniform }
      }));
    }
    var skyGeo = trackGeo(new THREE.SphereGeometry(4500, 32, 16));
    var sky = new THREE.Mesh(skyGeo, mkSky(U.uDisk));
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
    (function () {
      hillTex.repeat.set(3, 1); hillTex.wrapT = THREE.ClampToEdgeWrapping;
      var m = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3200, 3200, 330, 72, 1, true)), hillMat);
      m.position.y = 150; m.renderOrder = -4; world.add(m);
    })();

    /* ═════════ 부품 3: 세트 공통 도구 (420·423번) ═════════ */
    var SETS = {}, SET = null, CUR = null, curName = 'apt';
    var R = rng(20261209);
    var PATHS = [], PTS = [];
    var dummy = new THREE.Object3D();

    // 공용 재질
    function litFacade(mat, mk, mk2, snap) {
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uMask = { value: mk };
        sh.uniforms.uMask2 = { value: mk2 };
        sh.uniforms.uNight = U.night;
        sh.uniforms.uLit = U.lit;
        sh.vertexShader = sh.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aSeed; varying float vSeed;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeed=aSeed;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform sampler2D uMask,uMask2; uniform float uNight,uLit; varying float vSeed;\nfloat h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }')
          .replace('#include <metalnessmap_fragment>', [
            '#include <metalnessmap_fragment>',
            '{ vec4 mk=texture2D(uMask,vMapUv); vec2 wuv=texture2D(uMask2,vMapUv).rg; float glass=mk.r;',
            '  vec2 home=floor(vMapUv*vec2(2.,1.))+vec2(0.,vSeed*7.);',
            '  vec2 cell=home+vec2(floor(mk.g*8.+.5)*13.,0.);',
            '  float r1=h1(cell),r2=h1(cell+31.7),r3=h1(cell+71.3),rh=h1(home+5.3),rh2=h1(home+47.1);',
            '  float cf=smoothstep(.22,.92,r1);',
            '  float cu=mix(wuv.x,1.-wuv.x,step(.5,r3));',
            '  float far=smoothstep(.05,.13,fwidth(vMapUv.y));',
            '  float cm=mix(step(cu,cf*1.03-.015),.4,far);',
            '  vec3 curtCol=mix(vec3(.74,.71,.66),vec3(.6,.62,.64),r2);',
            '  diffuseColor.rgb=mix(diffuseColor.rgb,curtCol,glass*cm*.88);',
            '  float clearG=glass*(1.-cm*.88);',
            '  roughnessFactor=mix(roughnessFactor,.06,clearG); metalnessFactor=mix(metalnessFactor,.7,clearG);',
            '  float living=step(abs(mk.g*8.-1.),.5);',
            '  float on=step(1.-uLit*1.9,rh)*mix(step(mix(.64,.24,living),h1(cell+11.9)),.5,far);',
            '  vec3 lampC=mix(vec3(1.,.74,.46),vec3(.86,.93,1.),step(.45,rh2));',
            '  float fall=mix(.4,1.,smoothstep(.05,.75,wuv.y))*mix(.72,1.,1.-abs(wuv.x-.5)*1.3);',
            '  float furn=mix(.5,1.,smoothstep(.1,.2+.14*r2,wuv.y));',
            '  vec3 e=lampC*mix((.3+.7*r2)*fall*furn,.55,far);',
            '  e=mix(e,e*curtCol*.8,cm);',
            '  totalEmissiveRadiance+=glass*on*uNight*e; }'
          ].join('\n'));
        // 여러 집을 한 덩어리로 묶은 벽은 집 번호를 반올림해 읽는다(창 가로 줄무늬 방지 — 문서 #1009 2-2)
        if (snap) sh.fragmentShader = sh.fragmentShader.replace('vSeed*7.', 'floor(vSeed+.5)*7.');
      };
      if (snap) mat.customProgramCacheKey = function () { return 'litFacadeSnap'; };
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
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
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

    var SPEC = {
      A: { geo: treeGeo(1,  { th: 3.4, tr: 0.2,  bark: [0.2, 0.16, 0.12], pads: [[0, 6.3, 0, 3.1, 2.7, 3.1]], n: 130, s0: 1.5, s1: 2.5, core: [0.08, 0.13, 0.05] }), leaf: leafA, r: 3.1 },
      B: { geo: treeGeo(2,  { th: 3.6, tr: 0.18, bark: [0.24, 0.2, 0.16], pads: [[0, 7.4, 0, 2.2, 3.7, 2.2]], n: 130, s0: 1.4, s1: 2.2, core: [0.1, 0.14, 0.05] }), leaf: leafB, r: 2.3 },
      P: { geo: treeGeo(3,  { th: 6.4, tr: 0.19, bark: [0.3, 0.16, 0.1],  pads: [[0.3, 6.6, 0, 2, 0.75, 2], [-1, 5.5, 0.4, 1.6, 0.6, 1.6], [0.9, 4.9, -0.5, 1.4, 0.55, 1.4], [0, 7.5, 0.2, 1.3, 0.6, 1.3]], n: 42, s0: 1.1, s1: 1.7, core: [0.03, 0.06, 0.035] }), leaf: leafP, r: 2.3 },
      S: { geo: treeGeo(4,  { th: 0.3, tr: 0.05, bark: [0.2, 0.16, 0.12], pads: [[0, 0.6, 0, 0.85, 0.62, 0.85]], n: 30, s0: 0.5, s1: 0.85, core: [0.04, 0.075, 0.03] }), leaf: leafS, r: 0.9 },
      a: { geo: treeGeo(11, { th: 3.4, tr: 0.2,  bark: [0.2, 0.16, 0.12], pads: [[0, 6.3, 0, 3.1, 2.7, 3.1]], n: 52,  s0: 2.1, s1: 3.2, core: [0.08, 0.13, 0.05] }), leaf: leafA, r: 3.1 },
      b: { geo: treeGeo(12, { th: 3.6, tr: 0.18, bark: [0.24, 0.2, 0.16], pads: [[0, 7.4, 0, 2.2, 3.7, 2.2]], n: 52,  s0: 2.0, s1: 3.0, core: [0.1, 0.14, 0.05] }), leaf: leafB, r: 2.3 },
      p: { geo: treeGeo(13, { th: 6.4, tr: 0.19, bark: [0.3, 0.16, 0.1],  pads: [[0.3, 6.6, 0, 2, 0.75, 2], [-1, 5.5, 0.4, 1.6, 0.6, 1.6], [0.9, 4.9, -0.5, 1.4, 0.55, 1.4], [0, 7.5, 0.2, 1.3, 0.6, 1.3]], n: 18, s0: 1.5, s1: 2.2, core: [0.03, 0.06, 0.035] }), leaf: leafP, r: 2.3 }
    };
    SPEC.F = { geo: SPEC.S.geo, leaf: leafF, r: 0.9 };
    var T = { A: [], B: [], P: [], S: [], F: [], a: [], b: [], p: [] };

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
    function put(k, x, z, s, y) {
      T[k].push({ x: x, y: y == null ? 0 : y, z: z, s: s == null ? lerp(0.85, 1.22, R()) : s, ry: R() * 6.283 });
    }
    function scatter(k, n, x0, x1, z0, z1, m, gap) {
      var tries = 0;
      while (n > 0 && tries++ < 4000) {
        var x = lerp(x0, x1, R()), z = lerp(z0, z1, R());
        if (blocked(x, z, m)) continue;
        var near = false, allT = T.A.concat(T.B, T.P);
        for (var i = 0; i < allT.length; i++) if (Math.hypot(allT[i].x - x, allT[i].z - z) < gap) { near = true; break; }
        if (near) continue;
        put(k, x, z); n--;
      }
    }
    function plant(o) {
      o = o || {};
      var shadow = o.shadow !== false, contact = o.contact !== false;
      var keys = Object.keys(T), ki, k, arr, sp, im, i, t;
      for (ki = 0; ki < keys.length; ki++) {
        k = keys[ki]; arr = T[k];
        if (!arr.length) continue;
        sp = SPEC[k];
        im = new THREE.InstancedMesh(sp.geo, [barkMat, coreMat, LEAFM[k] || (LEAFM[k] = leafMat(sp.leaf))], arr.length);
        for (i = 0; i < arr.length; i++) {
          t = arr[i];
          dummy.position.set(t.x, t.y, t.z); dummy.rotation.set(0, t.ry, 0);
          dummy.scale.set(t.s, t.s * lerp(0.92, 1.1, R()), t.s);
          dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
        }
        im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false;
        SET.add(im); SET.userData.treeCount += arr.length;
      }
      if (contact) {
        var all = [];
        for (ki = 0; ki < keys.length; ki++) {
          k = keys[ki]; arr = T[k];
          for (i = 0; i < arr.length; i++) {
            t = arr[i];
            all.push([t.x, t.z, SPEC[k].r * t.s * (k === 'S' || k === 'F' ? 2.4 : 1.9), t.y]);
          }
        }
        if (all.length) {
          var cim = new THREE.InstancedMesh(contactGeo, contactMat, all.length);
          for (i = 0; i < all.length; i++) {
            dummy.position.set(all[i][0], all[i][3] + 0.05, all[i][1]); dummy.rotation.set(0, 0, 0);
            dummy.scale.set(all[i][2], 1, all[i][2]); dummy.updateMatrix(); cim.setMatrixAt(i, dummy.matrix);
          }
          cim.frustumCulled = false; cim.renderOrder = 2; SET.add(cim);
        }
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
      if (near) addBox(w + 0.3, 3.3, d + 0.3, stoneMat, 0, 1.65, 0);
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
        var near = false, allT = T.A.concat(T.B, T.P);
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
            var w = lerp(9, 14.5, R()), rem = end - c;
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
      var near = batch(), far = batch();
      for (i = 0; i < lots.length; i++) villa(lots[i].far ? far : near, lots[i]);
      near.at(0, 0, 0).box(VT.red.cap, 11.2, 1.1, 0.2, -3.8, 0.55, -3.5);
      var nearMeshes = near.flush(true);
      for (i = 0; i < nearMeshes.length; i++) if (nearMeshes[i].material && nearMeshes[i].material.userData.wall) SET.userData.occ.push(nearMeshes[i]);
      far.flush(false);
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
        if (lv0.detail && lv0.rot !== -90 && R() < 0.28) {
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
      mountain(Hv, { r0: 420, r1: 1500, rings: 54, segs: 190, a0: -1.15, a1: 0.95, rock: 0.4 });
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
    }

    /* ═════════ 세트 3 — 산뷰 (423번 · 시험판 3차 + 뒤쪽 +Z 단지 창 안전 보완) ═════════ */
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
      mountain(H, { r0: 58, r1: 3300, rings: 124, segs: 380, a0: -2.62, a1: 2.62 });
      ourBlock(50, 76, 13.2);
      frontYard();
      ribbon([[10, -18.6], [15, -48], [-3, -86], [9, -132], [2, -170]], 2.0, pathMat());
      var L = []; for (var lx = -137.5; lx <= 150; lx += 25) L.push([lx, -15.1]);
      lampsAt(L, 4, 13, true);

      var n, t, a, r, x, z;
      for (n = 0, t = 0; n < 70 && t < 6000; t++) {
        a = lerp(-2.0, 2.0, R()); r = lerp(46, 118, Math.sqrt(R())); x = Math.sin(a) * r; z = -Math.cos(a) * r;
        if (z > -24 || blocked(x, z, 2.2)) continue;
        var near = false, allT = T.A.concat(T.B, T.P);
        for (var i = 0; i < allT.length; i++) if (Math.hypot(allT[i].x - x, allT[i].z - z) < 5.2) { near = true; break; }
        if (near) continue;
        put(R() < 0.22 ? 'P' : R() < 0.55 ? 'A' : 'B', x, z); n++;
      }
      plant();
      for (n = 0, t = 0; n < 420 && t < 20000; t++) {
        a = lerp(-2.3, 2.3, R()); r = lerp(108, 235, Math.pow(R(), 1.25)); x = Math.sin(a) * r; z = -Math.cos(a) * r;
        if (z > 40 || blocked(x, z, 2)) continue;
        put(pickLite(), x, z, lerp(0.95, 1.45, R()), Math.max(0, H(x, z) - 0.4)); n++;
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
      function fm(c) { return trackMat(litFacade(new THREE.MeshStandardMaterial({ map: facadeTex, color: c, roughness: 0.86 }), maskTex, mask2Tex, true)); }
      function sm(c) { return trackMat(new THREE.MeshStandardMaterial({ map: sideTex, color: c, roughness: 0.9 })); }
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
        if ((Math.abs(tx4) < 350 && tz4 > -244 && tz4 < 60) || tz4 > 110) return true;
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
      mountain(Hc, { r0: 1380, r1: 3300, rings: 34, segs: 330, a0: -2.5, a1: 2.5, rock: 0.4 });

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
    }

    var BUILDERS = { apt: buildApt, villa: buildVilla, mount: buildMount, city: buildCity };

    function useSet(name) {
      if (!SCN_INFO[name]) name = 'apt';
      if (!SETS[name]) {
        var g = new THREE.Group();
        g.userData = { occ: [], onSun: [], ourBld: null, ourDim: SCN_INFO[name].ourDim.slice(), treeCount: 0, bldCount: 0 };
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
      var sunI = 3.6 * day * wxSun;
      sunOut.color.setRGB(1, lerp(0.56, 0.97, warm), lerp(0.3, 0.92, warm));
      sunOut.intensity = sunI;
      sunOut.castShadow = sunI > 0.06;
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
          rc.set(wp.pos, sunDir); rc.far = 900;
          if (!rc.intersectObjects(occList, false).length) open++;
        }
      }
      lastOcc = facing ? open / facing : 1;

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
      for (i = 0; i < texList.length; i++) texList[i].dispose();
      for (i = 0; i < geoList.length; i++) geoList[i].dispose();
      for (i = 0; i < matList.length; i++) matList[i].dispose();
      texList.length = geoList.length = matList.length = 0;
    }

    return {
      scene: out,
      sync: sync,
      render: render,
      setQuality: setQuality,
      pause: pause,
      dispose: dispose,
      stats: function () {
        return {
          ready: !!envRT, preset: curName, built: Object.keys(SETS),
          floor: lastFloor, maxFloor: SCN_INFO[curName].max,
          buildings: CUR ? CUR.userData.bldCount : 0, trees: CUR ? CUR.userData.treeCount : 0,
          sm: SM_OUT, sunOcc: lastOcc, night: lastNight,
          envRebuilds: envRebuilds, calls: lastCalls, tris: lastTris
        };
      }
    };
  }

  global.RedamOutside3D = { create: create, FLOOR_H: FLOOR_H, PRESETS: SCN_INFO };
})(typeof window !== 'undefined' ? window : globalThis);
