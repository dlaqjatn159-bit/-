(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['outside3d.js']='20261452';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// outside3d.js — 입체 방 창밖 3D 무대 세트(420번 · 결정 #677 · #678 · 문서 #999)
//  원칙: 바깥 재료에 빛을 그려 넣지 않고 방과 같은 해·하늘이 빛을 준다.
//  구조: 해·하늘 / 그림자 / 건물(덩어리+빛 없는 정면 3장) / 나무 / 땅 / 먼 산·공기 — 부품마다 따로 갈아 끼울 수 있게 분리.
//  좌표계(room3d.js와 동일): 0번 벽 바깥=-Z, 1번 벽 바깥=+X, 2번 벽 바깥=+Z, 3번 벽 바깥=-X, 단위 m.
(function (global) {
  'use strict';

  var D2R = Math.PI / 180;
  var FLOOR_H = 2.9;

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

  // 외부 three/addons 없이 오프라인으로 동작하는 경량 BufferGeometry 병합기(비인덱스 + 선택적 그룹) (420번)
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
    var hasN = !!list[0].attributes.normal, hasU = !!list[0].attributes.uv, hasC = !!list[0].attributes.color;
    var P = new Float32Array(totalV * 3);
    var N = hasN ? new Float32Array(totalV * 3) : null;
    var U = hasU ? new Float32Array(totalV * 2) : null;
    var C = hasC ? new Float32Array(totalV * 3) : null;
    var off = 0;
    for (i = 0; i < list.length; i++) {
      g = list[i];
      var cnt = g.attributes.position.count;
      P.set(g.attributes.position.array, off * 3);
      if (N && g.attributes.normal) N.set(g.attributes.normal.array, off * 3);
      if (U && g.attributes.uv) U.set(g.attributes.uv.array, off * 2);
      if (C && g.attributes.color) C.set(g.attributes.color.array, off * 3);
      if (useGroups) out.addGroup(off, cnt, i);
      off += cnt;
    }
    out.setAttribute('position', new THREE.BufferAttribute(P, 3));
    if (N) out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    if (U) out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    if (C) out.setAttribute('color', new THREE.BufferAttribute(C, 3));
    for (i = 0; i < list.length; i++) { if (list[i] !== geos[i]) list[i].dispose(); }
    return out;
  }

  // 하늘 고도별 기준 색 (시험판 2차 그대로)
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

    /* ═════════ 부품 1: 재료 그림 — 빛을 그려 넣지 않는다(색과 재질만) ═════════ */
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

    /* ═════════ 부품 2: 하늘 · 해 · 공기 · 바깥 반사맵(방 반사맵과 독립) ═════════ */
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

    /* ═════════ 부품 3: 건물(덩어리 + 빛 없는 정면 3장) ═════════ */
    var R = rng(20261209);
    var facadeMat = trackMat(new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.86, metalness: 0 }));
    facadeMat.onBeforeCompile = function (sh) {
      sh.uniforms.uMask = { value: maskTex };
      sh.uniforms.uMask2 = { value: mask2Tex };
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
    };
    sideTex.repeat.set(1, 1);
    var sideMat = trackMat(new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.9 }));
    var crownMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6e3dd, roughness: 0.9 }));
    var stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x6d6862, roughness: 0.8 }));
    var beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x401010 }));
    var beaconGeo = trackGeo(new THREE.SphereGeometry(0.3, 8, 6));
    var occluders = [];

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
      world.add(grp);
      occluders.push(body);
    }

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

    // 우리 동 — 보이지 않고 그림자만 드리운다(방 창 배치에 맞춰 sync()에서 위치·폭 갱신)
    var ourBldMat = trackMat(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    var ourBld = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1, 1, 1)), ourBldMat);
    ourBld.scale.set(50, 76, 13.2);
    ourBld.position.set(0, 38, 6.6 + 0.02);
    ourBld.castShadow = true;
    world.add(ourBld);

    /* ═════════ 부품 4: 땅(동네 바닥 · 단지 잔디 · 산책길 · 광장 · 놀이터 · 찻길) ═════════ */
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
    function macro(mat, yellow) {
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
            '  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,1.06,.78),smoothstep(.55,.8,m2)*' + yellow.toFixed(2) + '); }'
          ].join('\n'));
      };
      return mat;
    }
    function addGround(x0, x1, z0, z1, map, tile, y, yellow) {
      var g = trackGeo(new THREE.PlaneGeometry(x1 - x0, z1 - z0)); g.rotateX(-Math.PI / 2);
      var t = map.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / tile, (z1 - z0) / tile); texList.push(t);
      var mat = trackMat(macro(new THREE.MeshStandardMaterial({ map: t, roughness: 1, polygonOffset: y > 0, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), yellow));
      var m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; world.add(m);
    }
    addGround(-1300, 1300, -1300, 1300, townTex, 14, 0, 0);
    addGround(-114, 124, -104, 84, grassTex, 6, 0.012, 1);
    addGround(-112, 122, -206, -124, grassTex, 6, 0.012, 1);

    function paveMat(rx, rz, col) {
      var t = paveTex.clone(); t.needsUpdate = true; t.repeat.set(rx, rz); texList.push(t);
      return trackMat(new THREE.MeshStandardMaterial({ map: t, color: col == null ? 0xffffff : col, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    }
    var PATHS = [];
    function slab(x0, x1, z0, z1, mat, y) {
      var g = trackGeo(new THREE.PlaneGeometry(x1 - x0, z1 - z0)); g.rotateX(-Math.PI / 2);
      var m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2, y == null ? 0.03 : y, (z0 + z1) / 2);
      m.receiveShadow = true; world.add(m); PATHS.push([x0, x1, z0, z1]);
    }
    slab(-78, 82, -14.6, -11.4, paveMat(100, 2));
    slab(-78, 82, -49.6, -46.4, paveMat(100, 2));
    slab(-15.2, -12.8, -46.4, -14.6, paveMat(1.5, 20));
    slab(20.8, 23.2, -46.4, -14.6, paveMat(1.5, 20));
    slab(30, 33, -11.4, 46, paveMat(2, 36));
    slab(-40, -28, -36, -27, trackMat(new THREE.MeshStandardMaterial({ color: 0x9a6f58, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    (function () {
      var g = trackGeo(new THREE.CircleGeometry(6.5, 40)); g.rotateX(-Math.PI / 2);
      var m = new THREE.Mesh(g, paveMat(8, 8, 0xe8e2d8)); m.position.set(4, 0.035, -30); m.receiveShadow = true; world.add(m);
      PATHS.push([-2.5, 10.5, -36.5, -23.5]);
    })();

    var roadTex = tex(64, 256, function (g, W, H) {
      var r = rng(4); g.fillStyle = '#47494c'; g.fillRect(0, 0, W, H);
      for (var i = 0; i < 500; i++) {
        g.fillStyle = 'hsl(220 3% ' + lerp(25, 34, r()) + '%)'; g.fillRect(r() * W, r() * H, 2, 2);
      }
      g.fillStyle = '#d9d6cc'; g.fillRect(31, 0, 2, 120);
      g.fillStyle = '#b9b7b0'; g.fillRect(2, 0, 1, H); g.fillRect(61, 0, 1, H);
    });
    function addRoad(cx, cz, len, w, alongX) {
      var g = trackGeo(new THREE.PlaneGeometry(w, len)); g.rotateX(-Math.PI / 2);
      var t = roadTex.clone(); t.needsUpdate = true; t.repeat.set(1, len / 9); texList.push(t);
      var m = new THREE.Mesh(g, trackMat(new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })));
      m.position.set(cx, 0.03, cz); if (alongX) m.rotation.y = Math.PI / 2; m.receiveShadow = true; world.add(m);
    }
    var ROADS = [[0, -115, 1500, 14, 1], [-121, -150, 1500, 12, 0], [131, -150, 1500, 12, 0], [0, -214, 1500, 12, 1], [0, 92, 1500, 12, 1], [-330, -150, 1500, 10, 0], [345, -150, 1500, 10, 0], [0, -390, 1500, 10, 1]];
    for (var ri = 0; ri < ROADS.length; ri++) addRoad(ROADS[ri][0], ROADS[ri][1], ROADS[ri][2], ROADS[ri][3], ROADS[ri][4]);

    /* ═════════ 부품 5: 나무 · 화단 · 가로등 ═════════ */
    var barkMat = trackMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    var coreMat = trackMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    function leafMat(t) {
      var m = trackMat(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.92 }));
      m.onBeforeCompile = function (sh) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
      };
      return m;
    }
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
      A: { geo: treeGeo(1, { th: 3.4, tr: 0.2, bark: [0.2, 0.16, 0.12], pads: [[0, 6.3, 0, 3.1, 2.7, 3.1]], n: 130, s0: 1.5, s1: 2.5, core: [0.08, 0.13, 0.05] }), leaf: leafA, r: 3.1 },
      B: { geo: treeGeo(2, { th: 3.6, tr: 0.18, bark: [0.24, 0.2, 0.16], pads: [[0, 7.4, 0, 2.2, 3.7, 2.2]], n: 130, s0: 1.4, s1: 2.2, core: [0.1, 0.14, 0.05] }), leaf: leafB, r: 2.3 },
      P: { geo: treeGeo(3, { th: 6.4, tr: 0.19, bark: [0.3, 0.16, 0.1], pads: [[0.3, 6.6, 0, 2, 0.75, 2], [-1, 5.5, 0.4, 1.6, 0.6, 1.6], [0.9, 4.9, -0.5, 1.4, 0.55, 1.4], [0, 7.5, 0.2, 1.3, 0.6, 1.3]], n: 42, s0: 1.1, s1: 1.7, core: [0.03, 0.06, 0.035] }), leaf: leafP, r: 2.3 },
      S: { geo: treeGeo(4, { th: 0.3, tr: 0.05, bark: [0.2, 0.16, 0.12], pads: [[0, 0.6, 0, 0.85, 0.62, 0.85]], n: 30, s0: 0.5, s1: 0.85, core: [0.04, 0.075, 0.03] }), leaf: leafS, r: 0.9 }
    };
    var T = { A: [], B: [], P: [], S: [], F: [] };
    function blocked(x, z, m) {
      for (var i = 0; i < PATHS.length; i++) {
        var p = PATHS[i];
        if (x > p[0] - m && x < p[1] + m && z > p[2] - m && z < p[3] + m) return true;
      }
      return false;
    }
    function put(k, x, z, s) { T[k].push({ x: x, z: z, s: s == null ? lerp(0.85, 1.22, R()) : s, ry: R() * 6.283 }); }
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
    SPEC.F = { geo: SPEC.S.geo, leaf: leafF, r: 0.9 };

    var mulchMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4d3f31, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    var beds = [[-22, -22, 5, 2.6], [-50, -23, 4, 3], [38, -24, 5.5, 2.8], [54, -38, 4, 3], [-4, -41.5, 5, 2.4], [42, -41, 4.5, 2.6], [-60, -39, 4, 3], [64, -23, 4, 2.6], [15, -20, 3.4, 2.4], [-24, -41, 3.6, 2.6], [60, 6, 5, 3], [44, 26, 4, 3]];
    var bedGeo = trackGeo(new THREE.CircleGeometry(1, 28)); bedGeo.rotateX(-Math.PI / 2);
    for (var bdi = 0; bdi < beds.length; bdi++) {
      var bd = beds[bdi], bm = new THREE.Mesh(bedGeo, mulchMat);
      bm.scale.set(bd[2], 1, bd[3]); bm.position.set(bd[0], 0.035, bd[1]); bm.receiveShadow = true; world.add(bm);
      for (var fi = 0; fi < 11; fi++) {
        var fa = R() * 6.283, fd = Math.sqrt(R()) * 0.82;
        put(R() < 0.55 ? 'F' : 'S', bd[0] + Math.cos(fa) * fd * bd[2], bd[1] + Math.sin(fa) * fd * bd[3], lerp(0.6, 1.0, R()));
      }
    }

    // 뒤쪽(+Z) 벽 창 안전 보완(별도 시드로 앞·옆 구도는 시험판 2차와 100% 동일)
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
      if (!blocked(rx2, rz2, 2.2)) T[R2() < 0.5 ? 'A' : 'B'].push({ x: rx2, z: rz2, s: lerp(0.88, 1.18, R2()), ry: R2() * 6.283 });
    }

    var dummy = new THREE.Object3D(), nTree = 0;
    Object.keys(T).forEach(function (k) {
      var sp = SPEC[k], arr = T[k];
      var im = new THREE.InstancedMesh(sp.geo, [barkMat, coreMat, leafMat(sp.leaf)], arr.length);
      for (var i = 0; i < arr.length; i++) {
        var t = arr[i];
        dummy.position.set(t.x, 0, t.z); dummy.rotation.set(0, t.ry, 0);
        dummy.scale.set(t.s, t.s * lerp(0.92, 1.1, R()), t.s);
        dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      }
      im.castShadow = im.receiveShadow = true; im.frustumCulled = false; world.add(im); nTree += arr.length;
    });

    // 나무 아래 닿는 자리 그림자
    (function () {
      var all = [];
      Object.keys(T).forEach(function (k) {
        for (var i = 0; i < T[k].length; i++) {
          var t = T[k][i];
          all.push([t.x, t.z, SPEC[k].r * t.s * (k === 'S' || k === 'F' ? 2.4 : 1.9)]);
        }
      });
      var g = trackGeo(new THREE.PlaneGeometry(1, 1)); g.rotateX(-Math.PI / 2);
      var m0 = trackMat(new THREE.MeshBasicMaterial({ map: radialTex, color: 0x0b1208, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
      var im = new THREE.InstancedMesh(g, m0, all.length);
      for (var i = 0; i < all.length; i++) {
        dummy.position.set(all[i][0], 0.05, all[i][1]); dummy.rotation.set(0, 0, 0);
        dummy.scale.set(all[i][2], 1, all[i][2]); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      }
      im.frustumCulled = false; im.renderOrder = 2; world.add(im);
    })();

    // 가로등 + 밤 불빛 웅덩이
    var lampHead = trackMat(new THREE.MeshBasicMaterial({ color: 0xd9d9d6 }));
    var poolMat = trackMat(new THREE.MeshBasicMaterial({ map: radialTex, color: 0xffc98a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
    (function () {
      var L = [], x, z;
      for (x = -68; x <= 76; x += 16) { L.push([x, -11.1]); L.push([x + 8, -46.1]); }
      for (z = -6; z <= 42; z += 16) L.push([29.6, z]);
      var poleG = trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 4, 6).translate(0, 2, 0));
      var headG = trackGeo(new THREE.SphereGeometry(0.17, 10, 8).translate(0, 4.05, 0));
      var pg = trackGeo(new THREE.PlaneGeometry(13, 13)); pg.rotateX(-Math.PI / 2);
      var pole = new THREE.InstancedMesh(poleG, trackMat(new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.6 })), L.length);
      var head = new THREE.InstancedMesh(headG, lampHead, L.length);
      var pool = new THREE.InstancedMesh(pg, poolMat, L.length);
      for (var i = 0; i < L.length; i++) {
        dummy.position.set(L[i][0], 0, L[i][1]); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        pole.setMatrixAt(i, dummy.matrix); head.setMatrixAt(i, dummy.matrix);
        dummy.position.y = 0.07; dummy.updateMatrix(); pool.setMatrixAt(i, dummy.matrix);
      }
      pole.castShadow = true; pool.renderOrder = 3;
      pole.frustumCulled = head.frustumCulled = pool.frustumCulled = false;
      world.add(pole, head, pool);
    })();

    // 단지 밖 동네 — 낮은 건물 덩어리 + 옥상 색 + 밤 불빛 점
    var townPts = trackMat(new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    var townMeshes = [];
    (function () {
      function inRect(x, z, x0, x1, z0, z1) { return x > x0 && x < x1 && z > z0 && z < z1; }
      var L = [], WALL = [0xcfc8bb, 0xb9b2a6, 0xd8d2c8, 0xa89888, 0xc2b6a4, 0x9d938a], ROOF = [0x5f8a62, 0x6a9370, 0x57805c, 0x8c8f90, 0x777a7c, 0x9a6a5a];
      for (var gx = -690; gx <= 690; gx += 27) for (var gz = -700; gz <= 330; gz += 24) {
        var x = gx + lerp(-4, 4, R()), z = gz + lerp(-4, 4, R());
        if (inRect(x, z, -134, 144, -226, 104) || R() < 0.12) continue;
        var hitR = false;
        for (var j = 0; j < ROADS.length; j++) {
          var rd = ROADS[j];
          if (rd[4] ? Math.abs(z - rd[1]) < rd[3] / 2 + 12 : Math.abs(x - rd[0]) < rd[3] / 2 + 13) { hitR = true; break; }
        }
        if (hitR) continue;
        L.push([x, z, lerp(11, 21, R()), lerp(9, 17, R()), lerp(6, 16, R()), Math.floor(R() * 6), Math.floor(R() * (R() < 0.55 ? 3 : 6))]);
      }
      var bg = trackGeo(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
      var body = new THREE.InstancedMesh(bg, trackMat(new THREE.MeshStandardMaterial({ roughness: 0.92 })), L.length);
      var roof = new THREE.InstancedMesh(bg, trackMat(new THREE.MeshStandardMaterial({ roughness: 0.92 })), L.length);
      var col = new THREE.Color(), d2 = new THREE.Object3D(), pp = [], pc = [];
      for (var i = 0; i < L.length; i++) {
        var q = L[i];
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
      world.add(body, roof); townMeshes.push(body, roof);
      var pg = trackGeo(new THREE.BufferGeometry());
      pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3));
      pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
      var pts = new THREE.Points(pg, townPts); pts.frustumCulled = false; pts.renderOrder = 4; world.add(pts);
    })();

    /* ═════════ 부품 6: 먼 산 ═════════ */
    var hillMat = trackMat(new THREE.MeshBasicMaterial({ map: hillTex, transparent: true, fog: false, side: THREE.BackSide, depthWrite: false }));
    (function () {
      hillTex.repeat.set(3, 1); hillTex.wrapT = THREE.ClampToEdgeWrapping;
      var m = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3200, 3200, 330, 72, 1, true)), hillMat);
      m.position.y = 150; m.renderOrder = -4; world.add(m);
    })();

    out.traverse(function (o) { if (o.material && o !== ourBld) portalize(o.material); });

    /* ═════════ 동기화: 층 · 방 크기 · 본 앱 해/날씨/밤 → 바깥 자리·빛·해 가림 ═════════ */
    var _v = new THREE.Vector3(), _ovZ = new THREE.Color(), _ovH = new THREE.Color(), rc = new THREE.Raycaster();
    var shadowDirty = true, lastSig = '', lastOcc = 1, lastNight = 0, lastFloor = 12, lastCalls = 0, lastTris = 0;

    function sync(p) {
      var flr = clamp(Math.round(p.floor || 12), 1, 25);
      var bayX = p.bayX || 0;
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
      world.position.set(bayX, -((flr - 1) * FLOOR_H + 0.9), 0);

      // 우리 동 그림자 덩어리 — 창이 있는 벽을 가리지 않게 뒤쪽에 맞춤
      var has0 = !!(wallsMask & 1), has1 = !!(wallsMask & 2), has2 = !!(wallsMask & 4), has3 = !!(wallsMask & 8);
      var bw = 50, bd = 13.2, bx0 = 0, bz0 = -RD / 2 - RT + bd / 2 + 0.02;
      if (has2 && !has0) bz0 = RD / 2 + RT - bd / 2 - 0.02;
      if (has1 && has3) { bw = Math.max(2, RW + 2 * RT - 0.12); bx0 = 0; }
      else if (has1) bx0 = RW / 2 + RT - bw / 2;
      else if (has3) bx0 = -RW / 2 - RT + bw / 2;
      if (has0 && has2) { bd = Math.max(2, RD + 2 * RT - 0.12); bz0 = 0; }
      ourBld.scale.set(bw, 76, bd);
      ourBld.position.set(bx0 - bayX, 38, bz0);

      // 해 방향(남=0, 서=+90, 동=-90, 북=180 — 시험판 2차와 동일한 방 좌표)
      var a = (az - face) * D2R, e = el * D2R;
      sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
      U.uSunDir.value.copy(sunDir);

      // 하늘 색 (시험판 2차 기준표 + 본 앱 날씨 3단계 연동)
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
      out.fog.density = 0.0016 * (1 + 0.35 * clamp(wxv, 0, 2));

      var hrN = hr < 6 ? hr + 24 : hr;
      U.night.value = night;
      U.lit.value = (hr >= 6 && hr < 18) ? 0.15 : lerp(0.42, 0.18, clamp((hrN - 20) / 4, 0, 1));
      lampHead.color.setRGB(lerp(0.7, 6, night), lerp(0.7, 4.6, night), lerp(0.68, 2.6, night));
      poolMat.opacity = night * 0.42;
      hillMat.color.setRGB(0.3, 0.36, 0.4).multiplyScalar(lerp(0.05, 1, sstep(-8, 8, el))).lerp(U.uHor.value, 0.62);
      townPts.opacity = night * 0.9;
      beaconMat.color.setRGB(lerp(0.2, 7, night), lerp(0.05, 0.5, night), lerp(0.05, 0.4, night));
      lastNight = night;

      // 맞은편 동 해 가림 재기 → 방에 드는 직사광 비율(0..1)
      out.updateMatrixWorld(true);
      var winPts = p.winPts || [], facing = 0, open = 0;
      if (sunDir.y > 0.01 && wxSun > 0.01 && winPts.length) {
        for (var wi2 = 0; wi2 < winPts.length; wi2++) {
          var wp = winPts[wi2];
          if (sunDir.dot(wp.n) < 0.03) continue;
          facing++;
          rc.set(wp.pos, sunDir); rc.far = 900;
          if (!rc.intersectObjects(occluders, false).length) open++;
        }
      }
      lastOcc = facing ? open / facing : 1;

      var sig = [flr, bayX.toFixed(1), az.toFixed(1), el.toFixed(1), face.toFixed(0), wxv.toFixed(2), wallsMask].join('|');
      if (sig !== lastSig) {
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

    function render(r, cam, roomExp, toTarget) {
      sky.position.copy(cam.position);
      var prevSm = r.shadowMap.needsUpdate;
      if (shadowDirty && sunOut.castShadow) {
        r.shadowMap.needsUpdate = true;
        shadowDirty = false;
      } else {
        r.shadowMap.needsUpdate = false;
      }
      var prevExp = r.toneMappingExposure;
      if (!toTarget) r.toneMappingExposure = 1.0;
      var beforeCalls = r.info.autoReset ? 0 : r.info.render.calls;
      var beforeTris = r.info.autoReset ? 0 : r.info.render.triangles;
      r.render(out, cam);
      if (!toTarget) {
        lastCalls = Math.max(0, r.info.render.calls - beforeCalls);
        lastTris = Math.max(0, r.info.render.triangles - beforeTris);
        r.toneMappingExposure = prevExp;
      }
      r.shadowMap.needsUpdate = prevSm;
    }

    function setQuality(q) {
      if (!q) return;
      if (typeof q.townShadow === 'boolean') {
        townShadowOn = q.townShadow;
        for (var i = 0; i < townMeshes.length; i++) townMeshes[i].castShadow = townMeshes[i].receiveShadow = townShadowOn;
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
          ready: !!envRT, preset: 'apt', floor: lastFloor,
          buildings: BLD.length + rearBld.length, trees: nTree,
          sm: SM_OUT, sunOcc: lastOcc, night: lastNight,
          envRebuilds: envRebuilds, calls: lastCalls, tris: lastTris
        };
      }
    };
  }

  global.RedamOutside3D = { create: create, FLOOR_H: FLOOR_H };
})(typeof window !== 'undefined' ? window : globalThis);
