(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['light3d.js']='20261456';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// light3d.js — 입체 방 실제 방 반사광(CubeCamera → PMREM) · 단일 노출/조명 제어 (426번 · 문서 #1014 2단계)
//  가짜 상자 환경맵(rebuildPMREM)과 가짜 채움 빛(roomBounceLight · winSkyLight)을 걷어 내고,
//  방 가운데에서 실제 방 6면(벽·천장·바닥·가구·커튼·실제 창밖 3D 하늘/풍경)을 찍어 PMREM 반사광을 만든다.
(function (global) {
  'use strict';

  function cl(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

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
        envInt: lit ? 0.88 : cl(0.42 + nl * 0.14, 0.38, 0.62)      // 421·426번: 밤 불 끔 시 창틀·등판 과반사 차단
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
    var shadowRes = 2048;

    // ─── 정석 물리 조명 3종 (가짜 채움 빛 roomBounceLight · winSkyLight 완전 삭제) ───
    //  skyHemi는 실제 방 반사광(CubeCamera→PMREM)을 해치지 않는 최소 안전 바닥 역할만 담당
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

    function markBounceDirty() {
      bounceDirty = true;
    }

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
        // 가짜 채움 빛 대신 실제 방 CubeCamera 반사광이 주역 — skyHemi는 부드러운 최소 바닥만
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

      // 빛/색/날씨/등 조건이 바뀌면 방 안 반사광 재촬영 예약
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

    // 실제 방 6면 CubeCamera 촬영 → PMREM 굽기 (드래그 중에는 건너뛰고 손 뗀 뒤 1회)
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

      // 1) 잘려 있던 네 벽 · 천장 강제 복원 + UI/치수선/선택선 숨김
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
      // 가구 선택 테두리(Line) 임시 숨김
      if (ctx.furRoot) {
        ctx.furRoot.traverse(function (o) { if (o.isLine && o.visible) setVis(o, false); });
      }

      // 2) 촬영 상태 백업(밝기 발산 방지: environment=null, 선형 HDR NoToneMapping, 속지 스크린블러 끔)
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
      // 밤 불 끔 시 큐브맵 배경/노출을 어둡게 유지해 421번 정합 보장
      var isNite = !!(lastSyncArgs && lastSyncArgs.isNight);
      var hasLit = !!(lastSyncArgs && (lastSyncArgs.onv > 0.02 || lastSyncArgs.covev > 0.02));
      var cubeOutExp = isNite ? (hasLit ? 0.85 : 0.65) : cl(lastExp.outExp * 1.28, 0.90, 1.45);
      var bgClear = isNite ? 0x070a10 : 0xdad5cc;

      // 3) 방 정가운데에서 6면(방 불투명 + 창밖 스텐실 + Layer 5 속지/유리) 촬영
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

      // 4) PMREM 굽기
      renderer.setRenderTarget(null);
      var nextRT = pmrem.fromCubemap(cubeRT.texture);
      if (envRT) envRT.dispose();
      envRT = nextRT;

      // 5) 원래 상태 복원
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

    function setDragging(flag, onRelease) {
      var was = dragging;
      dragging = !!flag;
      if (was && !dragging) {
        if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
        if (bounceDirty || shadowDirty) {
          if (onRelease) onRelease();
        }
      }
    }

    function getExposure() {
      return { roomExp: lastExp.roomExp, outExp: lastExp.outExp, envInt: lastExp.envInt };
    }

    function disposeAll() {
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
          envInt: lastExp.envInt
        };
      }
    };
  }

  global.RedamLight3D = {
    create: create,
    computeExposure: computeExposure
  };
})(typeof window !== 'undefined' ? window : globalThis);
