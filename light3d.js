(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['light3d.js']='20261459';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// light3d.js — 입체 방 실제 방 반사광(CubeCamera → PMREM) · 단일 노출/조명 제어 · 오프라인 자립형 경량 GTAO · 3000px 고화질 사진 촬영 (426·427·428번 · 문서 #1014 2~4단계)
//  - 외부 CDN addons 없이 Three.js 내장 DepthTexture + Horizon GTAO + 깊이 인식 양방향 블러로 오프라인 100% 동작한다.
//  - 화면 회전·드래그·애니메이션 중에는 구석 그늘 비용 0ms, 멈춘 뒤 200ms 후 1장 계산 → 260ms 스르르 페이드인 → 완전 정지(재렌더 0회).
//  - 스텐실=0(방 불투명 면)에만 곱해 창밖 3D 풍경과 Layer 5 광학 속지에는 절대 침범하지 않는다.
(function (global) {
  'use strict';

  var GTAO_STORE_KEY = 'redam_room3d_gtao_v2';      // 429번: 새 이름 — 예전에 켜 둔 기기도 모두 꺼짐에서 다시 시작

  function cl(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function readGtaoPref() {
    try { var v = localStorage.getItem(GTAO_STORE_KEY); if (v === '1') return true; } catch (e) {}
    return false;      // 429번: 기본 꺼짐(12-09 사장님 — 구석 그늘을 손볼 때까지, AI 할 일 #275)
  }
  function saveGtaoPref(on) {
    try { localStorage.setItem(GTAO_STORE_KEY, on ? '1' : '0'); } catch (e) {}
  }

  function kelvinCol(THREE, k) {
    if (k <= 2850) return new THREE.Color(0xffd7ad);
    if (k <= 3500) return new THREE.Color(0xffe2be);
    if (k <= 4500) return new THREE.Color(0xfff1de);
    if (k <= 5300) return new THREE.Color(0xf9f7f2);
    return new THREE.Color(0xf4f7ff);
  }

  // 단일 실내/창밖 노출 기준표 (426번: 문서 #1014 2-4절)
  function computeExposure(st) {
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

  function create(THREE, renderer, scene, opts) {
    opts = opts || {};
    var IS_TABLET = !!opts.isTablet;
    var sharedU = opts.sharedU || {};
    var onNeedRender = typeof opts.onNeedRender === 'function' ? opts.onNeedRender : function () {};
    var shadowRes = 2048;

    // ─── 정석 물리 조명 3종 (가짜 채움 빛 roomBounceLight · winSkyLight 완전 삭제) ───
    var skyHemi = new THREE.HemisphereLight(0xf6f8fc, 0xede9e1, 0.28);
    scene.add(skyHemi);

    var sunLight = new THREE.DirectionalLight(0xfff4e2, 2.2);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.near = 0.8;
    sunLight.shadow.camera.far = 16.0;
    sunLight.shadow.camera.left = -3.4;
    sunLight.shadow.camera.right = 3.4;
    sunLight.shadow.camera.top = 3.2;
    sunLight.shadow.camera.bottom = -2.6;
    sunLight.shadow.bias = -0.00035;
    sunLight.shadow.normalBias = 0.012;
    sunLight.shadow.radius = IS_TABLET ? 2.6 : 2.8;
    scene.add(sunLight, sunLight.target);

    var ceilMainLight = new THREE.DirectionalLight(0xfff1de, 0.0);
    scene.add(ceilMainLight, ceilMainLight.target);

    [skyHemi, sunLight, ceilMainLight].forEach(function (l) { l.layers.enable(5); });

    // ─── 실제 방 CubeCamera → PMREM 반사광 시스템 ───
    var CUBE_RES = 128;
    var pmrem = null, cubeRT = null, cubeCam = null, envRT = null;
    var bounceDirty = true, bounceRebuilds = 0, lastLightSig = '', lastExp = { roomExp: 1.02, outExp: 1.00, envInt: 1.0 };
    var dragging = false, shadowDirty = false, lastSyncArgs = null;
    var tmpClr = new THREE.Color();

    function ensureCube() {
      if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
      if (!cubeRT) {
        cubeRT = new THREE.WebGLCubeRenderTarget(CUBE_RES, {
          type: THREE.HalfFloatType,
          format: THREE.RGBAFormat,
          depthBuffer: true,
          stencilBuffer: true,
          generateMipmaps: false,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter
        });
      }
      if (!cubeCam) {
        cubeCam = new THREE.CubeCamera(0.08, 4500, cubeRT);
      }
    }

    function markBounceDirty() { bounceDirty = true; }

    function markShadowDirty() {
      shadowDirty = true;
      if (!dragging) renderer.shadowMap.needsUpdate = true;
    }

    function syncLights(p) {
      lastSyncArgs = p;
      var wHex = p.wallHex || '#EEEAE4', fHex = p.floorHex || '#C4A47C';
      var wCol = new THREE.Color(wHex), fCol = new THREE.Color(fHex);
      var kVal = p.kelvin || 6500, lCol = kelvinCol(THREE, kVal);
      var hasCeil = p.onv > 0.02, hasCove = p.covev > 0.02, isNite = !!p.isNight;
      var pass = cl(p.pass != null ? p.pass : 0.8, 0.12, 1.0), br = p.brv != null ? p.brv : 1.0;
      var isCloudy = p.wxv >= 1.1;

      if (!isNite) {
        var outK = cl(p.out, 0.15, 1.0);
        var wf = p.wxv <= 1 ? 1 - 0.18 * p.wxv : 0.82 - 0.24 * (p.wxv - 1);
        skyHemi.color.copy(wCol).lerp(new THREE.Color('#eef4fc'), isCloudy ? 0.55 : 0.48);
        skyHemi.groundColor.copy(fCol).lerp(wCol, 0.65);
        skyHemi.intensity = (0.34 + 0.36 * pass) * outK * wf;

        var sC = p.sunCol || [1, 0.985, 0.955];
        sunLight.color.setRGB(sC[0], sC[1], sC[2], THREE.SRGBColorSpace);
        sunLight.intensity = (isCloudy ? 0.48 : 2.35 * (p.wxSun != null ? p.wxSun : 1.0)) * outK * cl(p.sunMul != null ? p.sunMul : 1.0, 0.0, 1.2);

        if (sharedU.uBackLightCol) sharedU.uBackLightCol.value.set(sC[0] * 1.65 * outK, sC[1] * 1.60 * outK, sC[2] * 1.50 * outK);
      } else {
        var nl = p.nlPow || 0, nlC = p.nlCol || [0.72, 0.82, 1.0], covCol = kelvinCol(THREE, Math.min(kVal, 3000));
        var nlColObj = new THREE.Color().setRGB(nlC[0], nlC[1], nlC[2], THREE.SRGBColorSpace);

        skyHemi.color.copy(hasCeil || hasCove ? lCol : new THREE.Color('#222e42'));
        skyHemi.groundColor.copy(hasCeil ? wCol.clone().multiply(lCol).multiplyScalar(0.86) : hasCove ? wCol.clone().lerp(covCol, 0.25).multiplyScalar(0.48) : new THREE.Color('#161c28'));
        skyHemi.intensity = Math.max(0.11, p.onv * 0.56 * br + p.covev * 0.22 * br + nl * 0.11);

        sunLight.color.copy(nlColObj);
        sunLight.intensity = nl > 0.01 ? 0.78 * nl : 0.0;

        if (sharedU.uBackLightCol) sharedU.uBackLightCol.value.set(0.014 + nlC[0] * nl * 0.45, 0.018 + nlC[1] * nl * 0.45, 0.025 + nlC[2] * nl * 0.45);
      }

      ceilMainLight.color.copy(lCol);
      ceilMainLight.intensity = p.onv * br * (isNite ? 1.65 : 0.68);

      var cCol = kelvinCol(THREE, Math.min(kVal, 3000)), cPow = p.covev * br * (isNite ? 1.22 : 0.55);
      if (sharedU.uCoveLightCol) sharedU.uCoveLightCol.value.set(cCol.r * cPow, cCol.g * cPow, cCol.b * cPow);

      var W = p.W || 4.2, D = p.D || 3.6, H = p.H || 2.4, sd = p.sunDir;
      var wn = p.winNormal || new THREE.Vector3(0, 0, 1);
      if (sd && sd.lengthSq() > 0.001) {
        sunLight.position.set(0, H * 0.4, 0).addScaledVector(sd, -9.0);
        sunLight.target.position.set(0, H * 0.35, 0);
        sunLight.target.updateMatrixWorld();
      }
      var scMax = Math.max(W, D) * 0.62 + 1.0, scFar = Math.max(16.0, 9.5 + scMax);
      if (Math.abs(sunLight.shadow.camera.right - scMax) > 0.05 || Math.abs(sunLight.shadow.camera.far - scFar) > 0.1) {
        sunLight.shadow.camera.left = -scMax; sunLight.shadow.camera.right = scMax;
        sunLight.shadow.camera.top = scMax; sunLight.shadow.camera.bottom = -scMax;
        sunLight.shadow.camera.far = scFar;
        sunLight.shadow.camera.updateProjectionMatrix();
      }
      ceilMainLight.position.set(0, H + 1.85, 0.8);
      ceilMainLight.target.position.set(-wn.x * 0.4, 0.55, -wn.z * 0.4);
      ceilMainLight.target.updateMatrixWorld();

      lastExp = computeExposure({
        quick: !!p.quick, isNight: isNite, isCloudy: isCloudy,
        skyEl: p.skyEl, onv: p.onv, covev: p.covev, nlPow: p.nlPow
      });
      renderer.toneMappingExposure = lastExp.roomExp;
      if ('environmentIntensity' in scene) scene.environmentIntensity = lastExp.envInt;

      var sig = [
        wHex, fHex, isNite ? 1 : 0, isCloudy ? 1 : 0,
        Math.round((p.out || 0) * 20), Math.round(pass * 20),
        Math.round((p.onv || 0) * 20), Math.round((p.covev || 0) * 20),
        Math.round(br * 10), Math.round(kVal / 300),
        Math.round((p.nlPow || 0) * 20), Math.round(p.skyEl != null ? p.skyEl : 40),
        sd ? (sd.x.toFixed(2) + ',' + sd.y.toFixed(2) + ',' + sd.z.toFixed(2)) : ''
      ].join('|');
      if (sig !== lastLightSig || p.forceEnv || !envRT) {
        lastLightSig = sig;
        bounceDirty = true;
      }
    }

    function updateBounceEnv(ctx, force) {
      if (!force && (!bounceDirty || dragging)) return false;
      ensureCube();
      bounceDirty = false;
      bounceRebuilds++;

      var H = (ctx && ctx.H) || 2.4;
      var walls = (ctx && ctx.WALLS) || [];
      var wg = (ctx && ctx.WG) || [];
      var ceil = ctx && ctx.ceil;
      var outside = ctx && ctx.outside;
      var hasGlass = !!(ctx && ctx.hasGlass);

      var visBak = [];
      function setVis(obj, v) { if (!obj || obj.visible === v) return; visBak.push([obj, obj.visible]); obj.visible = v; }
      for (var wi = 0; wi < walls.length; wi++) {
        setVis(walls[wi].vis, true);
        if (wg[wi]) setVis(wg[wi], true);
      }
      if (ceil) setVis(ceil, true);
      if (ctx.hemDim) setVis(ctx.hemDim, false);
      if (ctx.dimW) setVis(ctx.dimW, false);
      if (ctx.dimD) setVis(ctx.dimD, false);
      if (ctx.hideObjs) {
        for (var hi = 0; hi < ctx.hideObjs.length; hi++) setVis(ctx.hideObjs[hi], false);
      }
      if (ctx.furRoot) {
        ctx.furRoot.traverse(function (o) { if (o.isLine && o.visible) setVis(o, false); });
      }

      var prevEnv = scene.environment;
      var prevTM = renderer.toneMapping;
      var prevExp = renderer.toneMappingExposure;
      var prevAC = renderer.autoClear;
      var prevSm = renderer.shadowMap.needsUpdate;
      var prevAlpha = renderer.getClearAlpha();
      var prevShOpt = sharedU.uSheerOptOn ? sharedU.uSheerOptOn.value : 0.0;
      renderer.getClearColor(tmpClr);

      scene.environment = null;
      if (sharedU.uSheerOptOn) sharedU.uSheerOptOn.value = 0.0;
      renderer.shadowMap.needsUpdate = false;
      renderer.toneMapping = THREE.NoToneMapping;
      var isNite = !!(lastSyncArgs && lastSyncArgs.isNight);
      var hasLit = !!(lastSyncArgs && (lastSyncArgs.onv > 0.02 || lastSyncArgs.covev > 0.02));
      var cubeOutExp = isNite ? (hasLit ? 0.85 : 0.65) : cl(lastExp.outExp * 1.28, 0.90, 1.45);
      var bgClear = isNite ? 0x070a10 : 0xdad5cc;

      cubeCam.position.set(0, Math.max(0.5, H * 0.5), 0);
      cubeCam.updateMatrixWorld(true);
      renderer.autoClear = false;
      for (var f = 0; f < 6; f++) {
        var fc = cubeCam.children[f];
        renderer.setRenderTarget(cubeRT, f);
        renderer.setClearColor(bgClear, 1);
        renderer.clear(true, true, true);
        fc.layers.set(0);
        renderer.render(scene, fc);
        if (outside && hasGlass) outside.render(renderer, fc, prevExp, true, cubeOutExp);
        fc.layers.set(5);
        renderer.render(scene, fc);
        fc.layers.set(0);
      }

      renderer.setRenderTarget(null);
      var nextRT = pmrem.fromCubemap(cubeRT.texture);
      if (envRT) envRT.dispose();
      envRT = nextRT;

      scene.environment = envRT.texture;
      if ('environmentIntensity' in scene) scene.environmentIntensity = lastExp.envInt;
      if (sharedU.uSheerOptOn) sharedU.uSheerOptOn.value = prevShOpt;
      renderer.toneMapping = prevTM;
      renderer.toneMappingExposure = prevExp;
      renderer.setClearColor(tmpClr, prevAlpha);
      renderer.autoClear = prevAC;
      renderer.shadowMap.needsUpdate = prevSm;
      for (var vi = visBak.length - 1; vi >= 0; vi--) visBak[vi][0].visible = visBak[vi][1];
      return true;
    }

    // ─── 427번(문서 #1014 3단계 · 결정 #682 · #684): 오프라인 자립형 경량 GTAO ───
    //  움직임 중 비용 0ms → 멈춘 뒤 200ms 후 1회 베이크 → 260ms 스르르 페이드인 → 정지(재렌더 0회)
    //  스텐실=0(방 불투명 면)에만 곱하기 합성해 창밖 3D 풍경 및 Layer 5 광학 속지 비침범 보장
    var gtao = {
      enabled: readGtaoPref(),
      delayMs: 200,
      fadeMs: 260,
      strength: 0.82,
      timer: 0,
      needBake: false,
      baked: false,
      alpha: 0,
      fadeT0: 0,
      lastSig: '',
      bakes: 0,
      lastBakeMs: 0,
      w: 0, h: 0,
      depthRT: null, aoRT: null, blurRT: null, finalRT: null,
      quadScene: null, quadCam: null, quadMesh: null, quadGeo: null,
      depthMat: null, aoMat: null, blurMat: null, compMat: null,
      invProj: new THREE.Matrix4(),
      dbSize: new THREE.Vector2()
    };

    function disposeGTAOResources() {
      if (gtao.timer) { clearTimeout(gtao.timer); gtao.timer = 0; }
      ['depthRT', 'aoRT', 'blurRT', 'finalRT'].forEach(function (k) {
        if (gtao[k]) {
          if (gtao[k].depthTexture) gtao[k].depthTexture.dispose();
          gtao[k].dispose();
          gtao[k] = null;
        }
      });
      if (gtao.quadGeo) { gtao.quadGeo.dispose(); gtao.quadGeo = null; }
      if (gtao.depthMat) { gtao.depthMat.dispose(); gtao.depthMat = null; }
      if (gtao.aoMat) { gtao.aoMat.dispose(); gtao.aoMat = null; }
      if (gtao.blurMat) { gtao.blurMat.dispose(); gtao.blurMat = null; }
      if (gtao.compMat) { gtao.compMat.dispose(); gtao.compMat = null; }
      gtao.quadScene = gtao.quadCam = gtao.quadMesh = null;
      gtao.w = gtao.h = 0;
      gtao.baked = false; gtao.needBake = false; gtao.alpha = 0; gtao.lastSig = '';
    }

    function ensureGTAO(targetW, targetH) {
      if (!gtao.quadScene) {
        gtao.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        gtao.quadScene = new THREE.Scene();
        gtao.quadGeo = new THREE.PlaneGeometry(2, 2);
        gtao.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, depthTest: true, side: THREE.DoubleSide });

        var quadVS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

        // 8방향 × 3스텝 Horizon-based GTAO (min-diff 법선으로 모서리 아티팩트 차단, 원경/창 구멍 1.0)
        gtao.aoMat = new THREE.ShaderMaterial({
          uniforms: {
            uDepth: { value: null },
            uInvProj: { value: new THREE.Matrix4() },
            uInvRes: { value: new THREE.Vector2(1 / 512, 1 / 320) },
            uProjScale: { value: 300.0 },
            uRadius: { value: 0.68 },
            uBias: { value: 0.018 }
          },
          vertexShader: quadVS,
          fragmentShader: [
            'uniform sampler2D uDepth;',
            'uniform mat4 uInvProj;',
            'uniform vec2 uInvRes;',
            'uniform float uProjScale;',
            'uniform float uRadius;',
            'uniform float uBias;',
            'varying vec2 vUv;',
            'vec3 getVP(vec2 uv) {',
            '  float d = texture2D(uDepth, uv).r;',
            '  vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);',
            '  return p.xyz / p.w;',
            '}',
            'float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }',
            'void main() {',
            '  float d0 = texture2D(uDepth, vUv).r;',
            '  if (d0 >= 0.99995) { gl_FragColor = vec4(1.0); return; }',
            '  vec3 P = getVP(vUv);',
            '  vec3 Pl = getVP(clamp(vUv - vec2(uInvRes.x, 0.0), 0.001, 0.999));',
            '  vec3 Pr = getVP(clamp(vUv + vec2(uInvRes.x, 0.0), 0.001, 0.999));',
            '  vec3 Pb = getVP(clamp(vUv - vec2(0.0, uInvRes.y), 0.001, 0.999));',
            '  vec3 Pt = getVP(clamp(vUv + vec2(0.0, uInvRes.y), 0.001, 0.999));',
            '  vec3 dPx = abs(Pr.z - P.z) < abs(P.z - Pl.z) ? (Pr - P) : (P - Pl);',
            '  vec3 dPy = abs(Pt.z - P.z) < abs(P.z - Pb.z) ? (Pt - P) : (P - Pb);',
            '  vec3 N = normalize(cross(dPx, dPy));',
            '  float pxRad = clamp(uRadius * uProjScale / max(0.35, -P.z), 5.0, 46.0);',
            '  float ang0 = ign(gl_FragCoord.xy) * 6.2831853;',
            '  float occ = 0.0;',
            '  for (int i = 0; i < 8; i++) {',
            '    float a = ang0 + float(i) * 0.78539816;',
            '    vec2 dir = vec2(cos(a), sin(a)) * uInvRes;',
            '    float maxH = 0.0;',
            '    for (int s = 1; s <= 3; s++) {',
            '      float frac = (float(s) - 0.35) / 3.0;',
            '      vec2 suv = vUv + dir * (pxRad * frac);',
            '      if (suv.x < 0.002 || suv.x > 0.998 || suv.y < 0.002 || suv.y > 0.998) continue;',
            '      float sd = texture2D(uDepth, suv).r;',
            '      if (sd >= 0.99995) continue;',
            '      vec3 S = getVP(suv);',
            '      vec3 diff = S - P;',
            '      float dist2 = dot(diff, diff);',
            '      if (dist2 < 0.0001 || dist2 > uRadius * uRadius * 1.45) continue;',
            '      float dist = sqrt(dist2);',
            '      float elev = (dot(diff, N) - uBias) / dist;',
            '      float fall = 1.0 - clamp(dist / uRadius, 0.0, 1.0);',
            '      maxH = max(maxH, clamp(elev, 0.0, 1.0) * fall * (1.25 - 0.25 * fall));',
            '    }',
            '    occ += maxH;',
            '  }',
            '  float ao = 1.0 - (occ / 8.0) * 1.45;',
            '  ao = clamp(pow(clamp(ao, 0.0, 1.0), 1.35), 0.36, 1.0);',
            '  gl_FragColor = vec4(ao, ao, ao, 1.0);',
            '}'
          ].join('\n'),
          depthTest: false, depthWrite: false, toneMapped: false
        });

        // 깊이 인식 양방향 블러(Bilateral Blur) — 가구·창틀 윤곽 보존
        gtao.blurMat = new THREE.ShaderMaterial({
          uniforms: {
            uTex: { value: null },
            uDepth: { value: null },
            uDir: { value: new THREE.Vector2(1 / 512, 0) },
            uInvProj: { value: new THREE.Matrix4() }
          },
          vertexShader: quadVS,
          fragmentShader: [
            'uniform sampler2D uTex;',
            'uniform sampler2D uDepth;',
            'uniform vec2 uDir;',
            'uniform mat4 uInvProj;',
            'varying vec2 vUv;',
            'float viewZ(vec2 uv) {',
            '  float d = texture2D(uDepth, uv).r;',
            '  vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);',
            '  return p.z / p.w;',
            '}',
            'void main() {',
            '  float d0 = texture2D(uDepth, vUv).r;',
            '  if (d0 >= 0.99995) { gl_FragColor = vec4(1.0); return; }',
            '  float z0 = viewZ(vUv);',
            '  float c = texture2D(uTex, vUv).r;',
            '  float sum = c * 0.28, wsum = 0.28;',
            '  float wts[3]; wts[0] = 0.22; wts[1] = 0.10; wts[2] = 0.04;',
            '  for (int i = 1; i <= 3; i++) {',
            '    float k = float(i);',
            '    vec2 u1 = clamp(vUv + uDir * k, 0.002, 0.998);',
            '    vec2 u2 = clamp(vUv - uDir * k, 0.002, 0.998);',
            '    float dz1 = abs(viewZ(u1) - z0), dz2 = abs(viewZ(u2) - z0);',
            '    float g1 = wts[i - 1] * exp(-dz1 * dz1 * 280.0);',
            '    float g2 = wts[i - 1] * exp(-dz2 * dz2 * 280.0);',
            '    sum += texture2D(uTex, u1).r * g1 + texture2D(uTex, u2).r * g2;',
            '    wsum += g1 + g2;',
            '  }',
            '  float outAo = sum / max(0.001, wsum);',
            '  gl_FragColor = vec4(outAo, outAo, outAo, 1.0);',
            '}'
          ].join('\n'),
          depthTest: false, depthWrite: false, toneMapped: false
        });

        // 스텐실=0(방 불투명 면)에만 곱하기 합성 — 창 구멍(스텐실≠0) 100% 비침범
        gtao.compMat = new THREE.ShaderMaterial({
          uniforms: {
            uAO: { value: null },
            uAlpha: { value: 0.0 },
            uStrength: { value: gtao.strength }
          },
          vertexShader: quadVS,
          fragmentShader: [
            'uniform sampler2D uAO;',
            'uniform float uAlpha;',
            'uniform float uStrength;',
            'varying vec2 vUv;',
            'void main() {',
            '  float ao = texture2D(uAO, vUv).r;',
            '  float k = mix(1.0, ao, clamp(uAlpha * uStrength, 0.0, 1.0));',
            '  gl_FragColor = vec4(k, k, k, 1.0);',
            '}'
          ].join('\n'),
          transparent: true,
          blending: THREE.CustomBlending,
          blendEquation: THREE.AddEquation,
          blendSrc: THREE.DstColorFactor,
          blendDst: THREE.ZeroFactor,
          blendSrcAlpha: THREE.ZeroFactor,
          blendDstAlpha: THREE.OneFactor,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
          stencilWrite: true,
          stencilRef: 0,
          stencilFunc: THREE.EqualStencilFunc,
          stencilFuncMask: 0xff,
          stencilWriteMask: 0x00,
          stencilZPass: THREE.KeepStencilOp,
          stencilFail: THREE.KeepStencilOp,
          stencilZFail: THREE.KeepStencilOp
        });

        gtao.quadMesh = new THREE.Mesh(gtao.quadGeo, gtao.aoMat);
        gtao.quadMesh.frustumCulled = false;
        gtao.quadScene.add(gtao.quadMesh);
      }

      if (!gtao.depthRT || gtao.w !== targetW || gtao.h !== targetH) {
        ['depthRT', 'aoRT', 'blurRT', 'finalRT'].forEach(function (k) {
          if (gtao[k]) {
            if (gtao[k].depthTexture) gtao[k].depthTexture.dispose();
            gtao[k].dispose();
            gtao[k] = null;
          }
        });
        var dt = new THREE.DepthTexture(targetW, targetH);
        dt.type = THREE.UnsignedIntType;
        dt.format = THREE.DepthFormat;
        gtao.depthRT = new THREE.WebGLRenderTarget(targetW, targetH, {
          depthBuffer: true, stencilBuffer: false, depthTexture: dt,
          minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter
        });
        var rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false };
        gtao.aoRT = new THREE.WebGLRenderTarget(targetW, targetH, rtOpts);
        gtao.blurRT = new THREE.WebGLRenderTarget(targetW, targetH, rtOpts);
        gtao.finalRT = new THREE.WebGLRenderTarget(targetW, targetH, rtOpts);
        gtao.w = targetW; gtao.h = targetH;
      }
    }

    function cancelGTAO() {
      if (gtao.timer) { clearTimeout(gtao.timer); gtao.timer = 0; }
      gtao.needBake = false;
      gtao.baked = false;
      gtao.alpha = 0;
    }

    function scheduleGTAO() {
      if (!gtao.enabled) return;
      if (gtao.timer) clearTimeout(gtao.timer);
      gtao.timer = setTimeout(function () {
        gtao.timer = 0;
        if (!gtao.enabled || dragging) return;
        gtao.needBake = true;
        onNeedRender();
      }, gtao.delayMs);
    }

    function setGtaoEnabled(on) {
      var next = !!on;
      if (gtao.enabled === next) return;
      gtao.enabled = next;
      saveGtaoPref(next);
      if (!next) {
        disposeGTAOResources();
        onNeedRender();
      } else {
        gtao.lastSig = '';
        gtao.needBake = true;
        onNeedRender();
      }
    }

    function isGtaoEnabled() { return gtao.enabled; }
    function getGtaoAlpha() { return gtao.enabled && gtao.baked ? gtao.alpha : 0; }

    function bakeGTAO(ctx, highQuality) {
      var t0 = performance.now();
      var cam = ctx.cam;
      renderer.getDrawingBufferSize(gtao.dbSize);
      var dbW = Math.max(1, ctx.width || gtao.dbSize.x), dbH = Math.max(1, ctx.height || gtao.dbSize.y);
      var scale = highQuality ? 0.55 : (IS_TABLET ? 0.50 : 0.55);
      var maxW = highQuality ? 1500 : 768, maxH = highQuality ? 1000 : 512;
      var aoW = cl(Math.round(dbW * scale), 256, maxW);
      var aoH = cl(Math.round(dbH * scale), 160, maxH);
      ensureGTAO(aoW, aoH);

      // 1) 깊이 전용 패스: 방 불투명 면만(그림자 차단판 · 창 스텐실 판 · 투명/depthWrite=false 판 · UI 선 모두 제외)
      var hid = [];
      scene.traverse(function (o) {
        if (!o.visible) return;
        if (o.isLine || o.isPoints || o.isSprite) { o.visible = false; hid.push(o); return; }
        if (o.isMesh) {
          var m = o.material;
          if (!m || (!Array.isArray(m) && (m.visible === false || m.depthWrite === false || m.colorWrite === false || (m.transparent && m.opacity < 0.85)))) {
            o.visible = false; hid.push(o);
          }
        }
      });
      if (ctx.hemDim && ctx.hemDim.visible) { ctx.hemDim.visible = false; hid.push(ctx.hemDim); }

      var prevOvr = scene.overrideMaterial;
      var prevAC = renderer.autoClear;
      var prevSm = renderer.shadowMap.needsUpdate;
      var prevTM = renderer.toneMapping;
      var prevA = renderer.getClearAlpha();
      renderer.getClearColor(tmpClr);

      renderer.shadowMap.needsUpdate = false;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.autoClear = true;
      scene.overrideMaterial = gtao.depthMat;
      cam.layers.set(0);
      renderer.setRenderTarget(gtao.depthRT);
      renderer.clear(true, true, false);
      renderer.render(scene, cam);

      scene.overrideMaterial = prevOvr;
      for (var i = hid.length - 1; i >= 0; i--) hid[i].visible = true;

      // 2) Horizon GTAO 계산
      gtao.invProj.copy(cam.projectionMatrix).invert();
      var projScale = aoH / (2.0 * Math.tan((cam.fov || 28) * Math.PI / 360));
      gtao.aoMat.uniforms.uDepth.value = gtao.depthRT.depthTexture;
      gtao.aoMat.uniforms.uInvProj.value.copy(gtao.invProj);
      gtao.aoMat.uniforms.uInvRes.value.set(1 / aoW, 1 / aoH);
      gtao.aoMat.uniforms.uProjScale.value = projScale;
      gtao.quadMesh.material = gtao.aoMat;
      renderer.setRenderTarget(gtao.aoRT);
      renderer.render(gtao.quadScene, gtao.quadCam);

      // 3) 깊이 인식 양방향 블러 (가로 + 세로)
      gtao.blurMat.uniforms.uDepth.value = gtao.depthRT.depthTexture;
      gtao.blurMat.uniforms.uInvProj.value.copy(gtao.invProj);
      gtao.blurMat.uniforms.uTex.value = gtao.aoRT.texture;
      gtao.blurMat.uniforms.uDir.value.set(1.2 / aoW, 0);
      gtao.quadMesh.material = gtao.blurMat;
      renderer.setRenderTarget(gtao.blurRT);
      renderer.render(gtao.quadScene, gtao.quadCam);

      gtao.blurMat.uniforms.uTex.value = gtao.blurRT.texture;
      gtao.blurMat.uniforms.uDir.value.set(0, 1.2 / aoH);
      renderer.setRenderTarget(gtao.finalRT);
      renderer.render(gtao.quadScene, gtao.quadCam);

      // 4) 복원
      renderer.setRenderTarget(null);
      renderer.setClearColor(tmpClr, prevA);
      renderer.toneMapping = prevTM;
      renderer.autoClear = prevAC;
      renderer.shadowMap.needsUpdate = prevSm;

      gtao.baked = true;
      gtao.needBake = false;
      gtao.bakes++;
      gtao.lastBakeMs = +(performance.now() - t0).toFixed(1);
      return gtao.finalRT.texture;
    }

    // frame() 시작부에서 호출 — 움직이면 0ms로 걷고 200ms 뒤 예약, 준비되면 1회 베이크 + 260ms 페이드인 진행
    function prepareGTAO(ctx) {
      if (!gtao.enabled || ctx.quick) {
        if (gtao.alpha > 0) gtao.alpha = 0;
        return { active: false, fading: false, alpha: 0 };
      }
      var cam = ctx.cam;
      var sig = [
        cam.position.x.toFixed(3), cam.position.y.toFixed(3), cam.position.z.toFixed(3),
        cam.quaternion.x.toFixed(4), cam.quaternion.y.toFixed(4), cam.quaternion.z.toFixed(4), cam.quaternion.w.toFixed(4),
        (cam.fov || 28).toFixed(2), ctx.w, ctx.h, bounceRebuilds, ctx.sceneSig || ''
      ].join('|');

      var moving = dragging || !!ctx.moving;
      if (moving || sig !== gtao.lastSig) {
        gtao.lastSig = sig;
        cancelGTAO();
        if (!moving) scheduleGTAO();
        return { active: false, fading: false, alpha: 0 };
      }

      if (!gtao.baked && !gtao.needBake) {
        if (!gtao.timer) scheduleGTAO();
        return { active: false, fading: false, alpha: 0 };
      }

      if (gtao.needBake) {
        bakeGTAO(ctx, false);
        gtao.fadeT0 = ctx.now || performance.now();
        gtao.alpha = ctx.calm ? 1.0 : 0.02;
      }

      if (!gtao.baked) return { active: false, fading: false, alpha: 0 };

      if (ctx.calm || gtao.alpha >= 0.999) {
        gtao.alpha = 1.0;
        return { active: true, fading: false, alpha: 1.0 };
      }
      var elapsed = Math.max(0, (ctx.now || performance.now()) - gtao.fadeT0);
      var t = cl(elapsed / gtao.fadeMs, 0, 1);
      gtao.alpha = t * t * (3 - 2 * t);
      return { active: true, fading: t < 1.0, alpha: gtao.alpha };
    }

    // 1패스(방 불투명) 직후, 2패스(창밖 3D) 직전에 호출 — 스텐실=0(방 안 불투명 면)에만 구석 그늘 곱하기 합성
    function compositeGTAO(alphaOverride, strengthOverride) {
      if (!gtao.baked || !gtao.finalRT || !gtao.compMat) return;
      var a = alphaOverride != null ? alphaOverride : gtao.alpha;
      if (a <= 0.002) return;
      var prevTM = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      gtao.compMat.uniforms.uAO.value = gtao.finalRT.texture;
      gtao.compMat.uniforms.uAlpha.value = a;
      gtao.compMat.uniforms.uStrength.value = strengthOverride != null ? strengthOverride : gtao.strength;
      gtao.quadMesh.material = gtao.compMat;
      renderer.render(gtao.quadScene, gtao.quadCam);
      renderer.toneMapping = prevTM;
    }

    function setDragging(flag, onRelease) {
      var was = dragging;
      dragging = !!flag;
      if (dragging) cancelGTAO();
      if (was && !dragging) {
        if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
        scheduleGTAO();
        if (bounceDirty || shadowDirty) {
          if (onRelease) onRelease();
        }
      }
    }

    function getExposure() {
      return { roomExp: lastExp.roomExp, outExp: lastExp.outExp, envInt: lastExp.envInt };
    }

    // ─── 428번(문서 #1014 4단계 · 결정 #685): ~3000px 고화질 정적 사진 촬영 ───
    //  현재 시점의 비율을 유지한 채 최대 3000px(GPU 한계 내 안전 상한)로 4패스 풀품질 렌더:
    //  그림자 강제 갱신 + 실제 방 반사광 갱신 + 고해상도 속지 배경 + GTAO 강제 최대 품질(UI 꺼짐 무관)
    //  촬영 직후 임시 고해상도 버퍼를 즉시 해제하고 라이브 해상도로 복원(VRAM 누수 0).
    var photoCount = 0;
    function captureHighResPhoto(ctx) {
      var t0 = performance.now();
      var cam = ctx.cam;
      var gl = renderer.getContext();
      var vpLim = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
      var maxVp = vpLim && vpLim.length ? Math.min(vpLim[0], vpLim[1]) : 4096;
      var maxDim = Math.min(
        renderer.capabilities.maxTextureSize || 4096,
        gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096,
        maxVp || 4096,
        4096
      );
      var reqLong = cl(Math.round(ctx.longEdge || 3000), 640, maxDim);
      var srcW = Math.max(1, ctx.w || 1280), srcH = Math.max(1, ctx.h || 800);
      var asp = cl(srcW / srcH, 0.35, 3.0);
      var outW, outH;
      if (asp >= 1) {
        outW = reqLong;
        outH = Math.max(2, Math.round(reqLong / asp));
      } else {
        outH = reqLong;
        outW = Math.max(2, Math.round(reqLong * asp));
      }
      outW -= outW & 1; outH -= outH & 1;

      var hideBak = [];
      function hideOne(obj) {
        if (obj && obj.visible) { hideBak.push([obj, true]); obj.visible = false; }
      }
      if (ctx.hideObjs && ctx.hideObjs.length) {
        for (var hi = 0; hi < ctx.hideObjs.length; hi++) hideOne(ctx.hideObjs[hi]);
      }

      var prevDpr = renderer.getPixelRatio();
      var prevSize = new THREE.Vector2();
      renderer.getSize(prevSize);
      var prevExp = renderer.toneMappingExposure;
      var prevAC = renderer.autoClear;
      var prevSm = renderer.shadowMap.needsUpdate;
      var prevCamAsp = cam.aspect;
      var prevClearA = renderer.getClearAlpha();
      renderer.getClearColor(tmpClr);
      var wasGtaoOn = gtao.enabled;
      var photoGtao = wasGtaoOn;      // 429번

      var dataUrl = '';
      try {
        // 1) 그림자·반사광 최대 품질 강제 갱신
        renderer.shadowMap.needsUpdate = true;
        if (ctx.bounceCtx) updateBounceEnv(ctx.bounceCtx, true);

        // 2) 그리기 버퍼만 고해상도로 일시 확대 (CSS 크기 불변 → 화면 번쩍임 없음)
        renderer.setPixelRatio(1);
        renderer.setSize(outW, outH, false);
        cam.aspect = outW / outH;
        cam.updateProjectionMatrix();

        // 3) 고해상도 속지 광학 배경 + 고품질 GTAO — 429번: 사진도 화면의 구석 그늘 단추를 따름(꺼져 있으면 사진에도 안 넣음)
        if (ctx.renderSheerBackdrop) ctx.renderSheerBackdrop(outW, outH, true);
        if (photoGtao) {
          bakeGTAO({ cam: cam, width: outW, height: outH, hemDim: ctx.hemDim }, true);
          if (ctx.onShadowAtten) ctx.onShadowAtten(1.0);
        }

        // 4) 4패스 정식 합성 (ACESFilmic 톤매핑 + sRGB + 하드웨어 MSAA + 스텐실 그대로 적용)
        var expCfg = getExposure();
        renderer.toneMappingExposure = expCfg.roomExp;
        renderer.setRenderTarget(null);
        renderer.autoClear = false;
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, true);
        cam.layers.set(0);
        renderer.render(scene, cam);
        if (photoGtao) compositeGTAO(1.0);
        if (ctx.outside && ctx.hasGlass) ctx.outside.render(renderer, cam, expCfg.roomExp, false, expCfg.outExp);
        renderer.toneMappingExposure = expCfg.roomExp;
        cam.layers.set(5);
        renderer.render(scene, cam);
        cam.layers.set(0);

        // 5) 2D 캔버스로 종이 바탕 합성 후 고화질 JPEG 출력
        var c2d = document.createElement('canvas');
        c2d.width = outW; c2d.height = outH;
        var g2d = c2d.getContext('2d');
        g2d.fillStyle = ctx.bgHex || '#f7f5f1';
        g2d.fillRect(0, 0, outW, outH);
        g2d.drawImage(renderer.domElement, 0, 0, outW, outH);
        dataUrl = c2d.toDataURL(ctx.mime || 'image/jpeg', ctx.quality != null ? ctx.quality : 0.94);
        c2d.width = 0; c2d.height = 0;
        photoCount++;
      } finally {
        for (var bi = hideBak.length - 1; bi >= 0; bi--) hideBak[bi][0].visible = hideBak[bi][1];
        cam.aspect = prevCamAsp;
        cam.updateProjectionMatrix();
        renderer.setPixelRatio(prevDpr);
        renderer.setSize(Math.max(1, prevSize.x), Math.max(1, prevSize.y), false);
        renderer.setClearColor(tmpClr, prevClearA);
        renderer.toneMappingExposure = prevExp;
        renderer.autoClear = prevAC;
        renderer.shadowMap.needsUpdate = prevSm;
        // 고해상도 임시 GTAO 리소스 즉시 해제 (꺼져 있었으면 0 유지, 켜져 있었으면 라이브 크기로 깔끔히 재계산)
        disposeGTAOResources();
        gtao.enabled = wasGtaoOn;
        if (ctx.onShadowAtten) ctx.onShadowAtten(0);
        if (ctx.onRestoreLive) ctx.onRestoreLive();
      }
      return {
        dataUrl: dataUrl,
        width: outW,
        height: outH,
        ms: +(performance.now() - t0).toFixed(1),
        gtaoApplied: photoGtao,
        photoCount: photoCount
      };
    }

    function disposeAll() {
      disposeGTAOResources();
      if (envRT) { envRT.dispose(); envRT = null; scene.environment = null; }
      if (cubeRT) { cubeRT.dispose(); cubeRT = null; }
      if (pmrem) { pmrem.dispose(); pmrem = null; }
      cubeCam = null;
      bounceDirty = true;
      lastLightSig = '';
      dragging = false;
      shadowDirty = false;
      lastSyncArgs = null;
    }

    return {
      shadowRes: shadowRes,
      syncLights: syncLights,
      markBounceDirty: markBounceDirty,
      markShadowDirty: markShadowDirty,
      updateBounceEnv: updateBounceEnv,
      setDragging: setDragging,
      getExposure: getExposure,
      setGtaoEnabled: setGtaoEnabled,
      isGtaoEnabled: isGtaoEnabled,
      getGtaoAlpha: getGtaoAlpha,
      prepareGTAO: prepareGTAO,
      bakeGTAO: bakeGTAO,
      compositeGTAO: compositeGTAO,
      captureHighResPhoto: captureHighResPhoto,
      disposeGTAOResources: disposeGTAOResources,
      disposeAll: disposeAll,
      stats: function () {
        return {
          mode: 'cube_pmrem',
          cubeRes: CUBE_RES,
          shadowRes: shadowRes,
          bounceRebuilds: bounceRebuilds,
          bounceDirty: bounceDirty,
          dragging: dragging,
          roomExp: lastExp.roomExp,
          outExp: lastExp.outExp,
          envInt: lastExp.envInt,
          gtaoOn: gtao.enabled,
          gtaoBaked: gtao.baked,
          gtaoAlpha: +gtao.alpha.toFixed(3),
          gtaoBakes: gtao.bakes,
          gtaoBakeMs: gtao.lastBakeMs,
          gtaoRes: [gtao.w, gtao.h],
          gtaoAllocated: !!gtao.depthRT,
          photoCount: photoCount
        };
      }
    };
  }

  global.RedamLight3D = {
    create: create,
    computeExposure: computeExposure
  };
})(typeof window !== 'undefined' ? window : globalThis);
