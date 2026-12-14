(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['light3d.js']='20261538';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// light3d.js — 입체 방 실제 방 반사광(CubeCamera → PMREM) · 단일 노출/조명 제어 · 오프라인 자립형 경량 GTAO · 3000px 고화질 사진 촬영 (426·427·428번 · 문서 #1014 2~4단계)
//  - 외부 CDN addons 없이 Three.js 내장 DepthTexture + Horizon GTAO + 깊이 인식 양방향 블러로 오프라인 100% 동작한다.
//  - 화면 회전·드래그·애니메이션 중에는 구석 그늘 비용 0ms, 멈춘 뒤 200ms 후 1장 계산 → 260ms 스르르 페이드인 → 완전 정지(재렌더 0회).
//  - 빛 장부 D2: 구석 그늘은 그린 뒤 화면 전체에 곱하지 않고, 방 불투명 재질이 그리는 동안 퍼진 빛 몫(하늘빛 등 · 반사 지도)에만 곱한다 — 곧은 햇빛 · 천장등 곧은 빛엔 안 듦. 창밖 3D 풍경 · Layer 5 광학 속지에는 들지 않는다.
(function (global) {
  'use strict';

  var GTAO_STORE_KEY = 'redam_room3d_gtao_v3';      // #275: 새 이름 — 손본 그늘은 모든 기기가 켜짐에서 다시 시작(429번 v2는 꺼짐 기억)

  function cl(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function readGtaoPref() {
    try { var v = RedamStore.get(GTAO_STORE_KEY); if (v === '0') return false; } catch (e) {}
    return true;      // #275: 기본 켜짐(12-09 사장님 결정 대기 #81 — 옅고 부드럽게로 손본 뒤 다시 켬, 단추로 끄면 기억)
  }
  // #284(12-09 사장님 "그림자가 움직일때 사라졌다 들어왔다 하는게 어색"): 움직이는 동안에도 구석 그늘을 매 장면 다시 구워 그대로 둠.
  //  주소에 ?aolive=0 이면 옛 방식(움직이면 빼고 멈추면 0.2초 뒤 스르르) — 태블릿에서 둘을 견주려고. 기억하지 않음.
  function readGtaoLive() {
    try { var m = /[?&]aolive=([01])/.exec(location.search || ''); if (m) return m[1] === '1'; } catch (e) {}
    return true;
  }
  function saveGtaoPref(on) {
    try { RedamStore.set(GTAO_STORE_KEY, on ? '1' : '0'); } catch (e) {}
  }

  // 빛 색 · 노출은 빛 핵심(light-core.js)에서 — 정리 2단계(AI 할 일 #274 · 문서 #1030). 여기 이름은 이 파일 안 부르는 곳을 그대로 두려는 짧은 다리
  function kelvinCol(THREE, k) { return new THREE.Color(window.RedamLight.kelvinHex(k)); }
  function computeExposure(st) { return window.RedamLight.computeExposure(st); }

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
    // 빛 장부 9b-3(문서 #1113 한계 4): 방등 — 등 자리(room3d-light.js ltLampMain)에서 아래로, 넓이 π × 세기 = 등이 처음 닿게 하는 빛(장부 lampLevels spot × 방 겉넓이). 반각 90° · 가장자리 1 → 세기 ≈ cos(아래로부터 각)(람베르트 등 판과 같은 빛 양 π × 세기)
    //  그림자: 256 칸 · 시야 144° · 흐림 반지름 = 등 크기에서(0.55 m 등이면 2.5칸 — 식탁 · 소파 높이에서 실제 흐림 폭 20~30 cm). 등이 켜졌을 때만 다시 찍음(꺼지면 그림자 지도를 안 찍음 — 평소엔 읽기만)
    var ceilSpot = new THREE.SpotLight(0xfff1de, 0, 0, Math.PI / 2, 1, 2), spOn = false;
    ceilSpot.castShadow = true; ceilSpot.shadow.mapSize.set(256, 256); ceilSpot.shadow.focus = 0.8; ceilSpot.shadow.camera.near = 0.05; ceilSpot.shadow.camera.far = 12; ceilSpot.shadow.bias = -0.0006; ceilSpot.shadow.normalBias = 0.02; ceilSpot.shadow.radius = 2.5; ceilSpot.shadow.autoUpdate = false;
    scene.add(ceilSpot, ceilSpot.target);

    [skyHemi, sunLight, ceilMainLight, ceilSpot].forEach(function (l) { l.layers.enable(5); });
    sunLight.shadow.camera.layers.enable(5);      // 434번: Layer 5 속커튼이 바닥 직사광선 그림자(비침 단계별 차광)를 드리우도록 허용

    var BAKE_A = !/[?&]bakeA=0\b/.test((global.location && global.location.search) || '');      // 505번(4층): 즉석 2차 반사광 굽기(?bakeA=0이면 기존 6면 큐브맵)
    var DRAG_OPT = BAKE_A && !/[?&]dragOpt=0\b/.test((global.location && global.location.search) || '');
    var AREA_OPT = !/[?&]areaOpt=0\b/.test((global.location && global.location.search) || '');      // 506번(4층): 면광원 셰이더 동적 배열(q[5]) 제거 · 정면 빠른 길(?areaOpt=0이면 기존)
    var SHEER_VTX = !/[?&]sheerVtx=0\b/.test((global.location && global.location.search) || '');      // 507번(4층): 광학 속지 면광원 계산을 꼭짓점 셰이더로 이동(?sheerVtx=0이면 기존 화소 계산)
    var radA = (BAKE_A && global.RedamRadiosityA) ? global.RedamRadiosityA.create(THREE) : null;
    var radState = { W: 4.2, D: 3.6, H: 2.4, wins: [], wallHex: '#EEEAE4', floorHex: '#C4A47C', ceilHex: '#EEEAE4', areaGeo: null, rm: 0.6, envInt: 1.0, furnGain: 1.0 };
    var staticCubeRT = null, staticEnvRT = null, staticEnvKey = '';

    // ─── 실제 방 CubeCamera → PMREM 반사광 시스템 ───
    var CUBE_RES = 128;
    var pmrem = null, cubeRT = null, cubeCam = null, envRT = null;
    var bounceDirty = true, bounceRebuilds = 0, lastLightSig = '', lastExp = { roomExp: 1.02, outExp: 1.00, envInt: 1.0 };
    var dragging = false, shadowDirty = false, shadowMarks = 0, lastSyncArgs = null, lastLedger = null;      // 빛 장부 A: 마지막 빛 장부(getLedger로 읽음)
    var tmpClr = new THREE.Color();

    // 빛 장부 D2(문서 #1113 새로 찾은 1 · 한계 5): 구석 그늘은 사방에서 오는 넓은 빛이 덜 들어서 생김 → '퍼진 빛 몫'(three.js indirectDiffuse = 하늘빛 등 + 반사 지도)에만 곱함.
    //  three.js 재질의 그늘 자리(aomap_fragment 바로 뒤)에서 화면 그늘 그림(bakeGTAO 결과 — 본 그리기 전에 구워 둠)을 화면 자리로 읽음. 곧은 햇빛 자국 · 천장등 곧은 빛(direct)은 그대로.
    //  고리는 방 장면의 불투명 MeshStandard/Physical 재질 모두(벽 · 바닥 · 가구 · 천 전용 재질 mat3d.js 겉지 · 롤 · 날개 포함) — 깊이 그림(bakeGTAO)과 같은 기준으로 비치는 재질(속지 · 유리 · 빛 판)은 뺌.
    //  진하기: 전에는 화면 곡선 · sRGB 뒤에 곱했음 → 빛 단계(선형)에서 같은 진하기로 보이게 2.2제곱(#275 '옅고 부드럽게' 사장님 판정 그대로). uRedamAOK = 0이면 곱하지 않음(반사 지도 · 속지 뒤 그림 · 멈춘 그림).
    var aoU = { uRedamAO: { value: null }, uRedamAOInv: { value: new THREE.Vector2(1, 1) }, uRedamAOK: { value: 0 }, uRedamNite: { value: new THREE.Vector4(0, 1, 1, 0) }, uRedamTint: { value: new THREE.Vector3(1, 1, 1) } };
    aoU.uRedamAOS = { value: 1 }; aoU.uRedamEmK = { value: 0 };      /* 밤 고침: uRedamEmK = 빗금(색 안 고른 면 · 가구) 스스로 빛남을 줄이는 몫(방 불 끈 밤 = 어둠에 맞춘 정도 nightW, 반사 지도 찍을 때도 그대로) */      // 빛 장부 9b-1(문서 #1113 한계 5): 구석 그늘을 화면보다 둘레 8%씩 넓혀 찍음 — 재질은 가운데 몫(1 ÷ 1.16)만 읽음(화면 가장자리 가구 그늘이 화면 밖 가구를 봄)
    // 빛 장부 밤(결정 #747 ② — 눈 단계, light-core.js nightEye): 화면 휘도 = 원뿔 몫(색 그대로) + 막대 몫(회색) — Ferwerda 1996 식 6. uRedamNite: x 어둠에 맞춘 정도(0이면 건너뜀 — 낮 · 방 불 켬) · y 원뿔 몫 · z 막대 몫(흰 달빛 벽의 밝기는 y + z × 막대 비로 그대로). 막대가 보는 밝기 = Larson 1997 식 13(화소 XYZ로 — 파란 것은 밝게 · 빨간 것은 어둡게 보이는 푸르킨예 쪽)
    //  막대 몫의 푸른 기운(uRedamTint = Hunt 1952 · Durand · Dorsey 2000 식 5 — '화면 RGB'로 준 값, 밝기 1로 맞춤)은 화면 곡선 뒤에 곱함(NITE_GLSL2): 곡선 앞에 곱하면 Neutral 곡선의 어두운 끝(가장 작은 색 칸을 빼는 꼴)이 색 차이를 몇 배로 키워 방이 짙은 파랑이 됨
    // 밤 고침(12-12 사장님 "바깥 불빛이 색 없이"): 색 빠짐(원뿔 · 막대 섞기)을 화소마다 그 화소의 휘도로 — Krawczyk 2007(박사 논문 'Perception-inspired Tone Mapping' 4.2.3절 식 4.7 · 4.4절 식 4.15, Krawczyk · Myszkowski · Seidel 2005 SCCG와 같은 식): 막대 몫 s(Y) = 0.04 ÷ (0.04 + Y), Y = 화소 휘도 cd/m²(원뿔이 3.4 cd/m²에서 색을 잃기 시작해 0.03에서 다 잃음 — Hunt 1995)
    //  화소 휘도 Y = 빛 단계 값 × uRedamNite.w(= lx ÷ gain — light-core.js nightEye의 흰 벽: 앱 값 Lw ÷ lx, 빛에 gain을 곱했으므로). s = 1(아주 어두운 화소 — 달빛 방 벽 · 바닥 약 0.001 cd/m²)이면 전과 같음(Ferwerda 식 6 · 원뿔 몫 y + 막대 몫 z), s → 0(가로등 자국 · 가로등이 비친 천 0.1 cd/m² 넘음)이면 색 그대로 · 같은 밝기 기준(흰 달빛 벽 y + z × 막대 비 = 1)
    //  Durand · Dorsey 2000 식 4의 k는 논문대로 '적응 휘도'(방 하나 — light-core.js)로 둠: 그 식은 화소 휘도가 아님(논문 6쪽 L_waR). 화소마다 색을 남기는 것은 Krawczyk가 Ferwerda의 '화면 전체 하나'를 고친 자리(논문 4.6절 — 어두운 장면 속 밝은 곳의 색 빠짐은 실제와 다름)
    //  REDAM_KEEP(속지 재질만 — mat3d.js redamKeep): 속지를 지나 보이는 창밖 그림(속지 뒤 그림 판 · 앞으로 퍼진 빛)은 색 빠짐에서 뺌 — 창밖을 바로 볼 때(outside3d — 색 빠짐 없음)와 같게. 천 자신(방 빛을 받은 면)만 색이 빠짐
    var NITE_GLSL = 'float nR = 0.0; if (uRedamNite.x > 0.001) { vec3 nK = vec3(0.0);\n#ifdef REDAM_KEEP\nnK = redamKeep;\n#endif\nvec3 nC = max(gl_FragColor.rgb - nK, vec3(0.0)); float nX = dot(nC, vec3(0.4124, 0.3576, 0.1805)), nY = dot(nC, vec3(0.2126, 0.7152, 0.0722)), nZ = dot(nC, vec3(0.0193, 0.1192, 0.9505)); float nS = uRedamNite.z * max(nY * (1.33 * (1.0 + (nY + nZ) / max(nX, 1e-9)) - 1.68), 0.0); float nP = uRedamNite.w > 0.0 ? 0.04 / (0.04 + nY * uRedamNite.w) : 1.0; vec3 nO = mix(nC, uRedamNite.y * nC + vec3(nS), nP); nR = uRedamNite.x * nP * nS / max(dot(nO + nK, vec3(0.2126, 0.7152, 0.0722)), 1e-9); gl_FragColor.rgb = mix(nC, nO, uRedamNite.x) + nK; }', NITE_GLSL2 = 'gl_FragColor.rgb *= mix(vec3(1.0), uRedamTint, nR);';
    // 빛 장부 D3(문서 #1113 3b): 창 투과 지도 — 곧은 햇빛(밤엔 창밖 불빛 = 그림자 드리우는 등 하나)이 커튼 면을 '곧게 지나는 몫'만큼만 듦. 점점이 뚫던 속지 그림자(434번) 대신.
    //  창마다 작은 그림 한 장(room3d-light.js ltWinMap — 32 × 16, 창 넷까지 세로로 쌓음). 재질이 각 점에서 빛 쪽으로 커튼 면(창마다 평면 하나)을 짚어 그 자리 값을 곱함(사진기 앞 무늬판과 같은 원리).
    //  uRedamWinM: 방 자리 → 그 창 커튼 면 자리(가로 · 세로 0~1, 면에서 방 쪽 거리) · uRedamWinD: 같은 자리에서 본 빛 쪽 방향. 겉지 · 속지 · 롤 · 콤비는 해 그림자 지도에서 빠짐(두 번 깎기 막기).
    var winU = { uRedamWinN: { value: 0 }, uRedamWinM: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] }, uRedamWinD: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uRedamWinTex: { value: null } };
    function setWinMap(o) { winU.uRedamWinN.value = Math.min(4, o.n | 0); winU.uRedamWinTex.value = o.tex || null; for (var i = 0; i < 4; i++) { if (o.mats[i]) winU.uRedamWinM.value[i].copy(o.mats[i]); if (o.dirs[i]) winU.uRedamWinD.value[i].copy(o.dirs[i]); } }
    var WIN_GLSL = ['uniform float uRedamWinN;', 'uniform mat4 uRedamWinM[4];', 'uniform vec3 uRedamWinD[4];', 'uniform sampler2D uRedamWinTex;', 'varying vec3 vRedamWP;',
      'float redamWinT() {', '  float T = 1.0;', '  for (int j = 0; j < 4; j++) {', '    if (float(j) >= uRedamWinN) break;',
      '    vec3 p = (uRedamWinM[j] * vec4(vRedamWP, 1.0)).xyz, d = uRedamWinD[j];', '    if (d.z > -1e-4 || p.z <= 0.0) continue;',
      '    vec2 q = p.xy - (p.z / d.z) * d.xy;', '    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) continue;',
      '    T *= texture2D(uRedamWinTex, vec2(q.x, (clamp(q.y, 0.03125, 0.96875) + float(j)) * 0.25)).r;', '  }', '  return T;', '}',
      'uniform float uRedamSunTx;',      // 빛 장부 9b-1(문서 #1113 한계 3a): 해 그림자 흐림 폭 = 해 지름(0.53°) × 가리는 것까지 거리 — 가리는 것 = 해 쪽으로 처음 지나는 창(창 투과 지도의 커튼 면 — 창틀 · 창 가장자리 그림자). 흐림 반지름(칸) = ½ × 2 tan(0.265°) × 거리 ÷ 한 칸 크기. 창을 안 지나는 자리(그늘 안)는 옛 값
      'float redamSunR(float r0) {', '  if (uRedamSunTx <= 0.0) return r0;', '  for (int j = 0; j < 4; j++) {', '    if (float(j) >= uRedamWinN) break;',
      '    vec3 p = (uRedamWinM[j] * vec4(vRedamWP, 1.0)).xyz, d = uRedamWinD[j];', '    if (d.z > -1e-4 || p.z <= 0.0) continue;',
      '    vec2 q = p.xy - (p.z / d.z) * d.xy;', '    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) continue;',
      '    float tq = texture2D(uRedamWinTex, vec2(q.x, (clamp(q.y, 0.03125, 0.96875) + float(j)) * 0.25)).r;', '    return clamp((0.004625 + 0.035 * (1.0 - tq) * step(0.02, tq)) * (-p.z / d.z) / uRedamSunTx, 0.6, 9.0);', '  }', '  return r0;', '}', ''].join('\n');
    var RAD_GLSL = [      // 505번(4층): 방 벽·바닥·천장 3기저 즉석 2차 반사광 아틀라스 조회
      'uniform sampler2D uRadTex0;', 'uniform sampler2D uRadTex1;', 'uniform sampler2D uRadTex2;',
      'uniform vec3 uRadW0;', 'uniform vec3 uRadW1;', 'uniform vec3 uRadW2;',
      'uniform vec3 uRadHalf;', 'uniform float uRadGrid;', 'uniform float uRadSurfK;',
      'varying vec3 vRedamWN;',
      'vec3 redamRadIrradiance() {',
      '  vec3 n = abs(vRedamWN); vec3 wp = vRedamWP;',
      '  float f = 0.0; vec2 uv = vec2(0.5);',
      '  float w2 = max(0.2, uRadHalf.x * 2.0), h1 = max(0.2, uRadHalf.y), d2 = max(0.2, uRadHalf.z * 2.0);',
      '  if (n.y >= n.x && n.y >= n.z) {',
      '    f = vRedamWN.y >= 0.0 ? 4.0 : 5.0;',
      '    uv = vec2(wp.x / w2 + 0.5, wp.z / d2 + 0.5);',
      '  } else if (n.z >= n.x) {',
      '    if (vRedamWN.z >= 0.0) { f = 0.0; uv = vec2(wp.x / w2 + 0.5, wp.y / h1); }',
      '    else { f = 2.0; uv = vec2(-wp.x / w2 + 0.5, wp.y / h1); }',
      '  } else {',
      '    if (vRedamWN.x < 0.0) { f = 1.0; uv = vec2(wp.z / d2 + 0.5, wp.y / h1); }',
      '    else { f = 3.0; uv = vec2(-wp.z / d2 + 0.5, wp.y / h1); }',
      '  }',
      '  float pad = 0.5 / max(2.0, uRadGrid);',
      '  uv = clamp(uv, vec2(pad), vec2(1.0 - pad));',
      '  float col = mod(f, 3.0); float row = floor(f / 3.0);',
      '  vec2 aUv = vec2((col + uv.x) / 3.0, (row + uv.y) / 2.0);',
      '  return max(texture2D(uRadTex0, aUv).rgb * uRadW0 + texture2D(uRadTex1, aUv).rgb * uRadW1 + texture2D(uRadTex2, aUv).rgb * uRadW2, vec3(0.0));',
      '}', ''
    ].join('\n');
    function aoHook(m) {
      if (!m || !m.isMeshStandardMaterial || m.userData.rAO === m.onBeforeCompile || m.depthWrite === false || m.colorWrite === false || (m.transparent && m.opacity < 0.85)) return;
      var f0 = m.onBeforeCompile, key0 = m.customProgramCacheKey(), win = m.userData.matKind !== 'fabric' && !m.userData.redamCloth;      // 빛 장부 D3: 천 · 블라인드 자신(mat3d.js 천 재질 · room3d-curtain.js redamCloth 표시)은 창 투과 지도를 안 곱함 — 지도는 천을 지나간 빛이 닿는 곳에, 천 자신의 밝기는 장부 천 밝기 숫자로 묶을 F 몫
      var isRadSurf = !!(radA && m.userData.redamRoomSurf);
      var isSheerVtx = !!(SHEER_VTX && m.userData && m.userData.pbrU && m.userData.pbrU.uSheerOptMode && m.userData.pbrU.uSheerOptMode.value > 0.5);      // 507번(4층): 광학 속지는 면광원을 꼭짓점 셰이더에서 앞·뒤 법선 모두 계산해 화소 레지스터 스필 제거
      var radSurfK = m.envMapIntensity != null ? m.envMapIntensity : 0.48;
      m.onBeforeCompile = function (sh, r) {
        if (f0) f0.call(this, sh, r);
        sh.uniforms.uRedamAO = aoU.uRedamAO; sh.uniforms.uRedamAOInv = aoU.uRedamAOInv; sh.uniforms.uRedamAOK = aoU.uRedamAOK; sh.uniforms.uRedamNite = aoU.uRedamNite; sh.uniforms.uRedamTint = aoU.uRedamTint; if (win) { sh.uniforms.uRedamWinN = winU.uRedamWinN; sh.uniforms.uRedamWinM = winU.uRedamWinM; sh.uniforms.uRedamWinD = winU.uRedamWinD; sh.uniforms.uRedamWinTex = winU.uRedamWinTex; }      // 빛 장부 D3(천 재질은 빼고 — 아래 win)
        sh.uniforms.uRedamArN = arU.uRedamArN; sh.uniforms.uRedamArP = arU.uRedamArP; sh.uniforms.uRedamArA = arU.uRedamArA; sh.uniforms.uRedamArB = arU.uRedamArB; sh.uniforms.uRedamArL = arU.uRedamArL; if (AREA_OPT) sh.uniforms.uRedamArE = arU.uRedamArE;      // 빛 장부 9b-2: 면광원(천 재질도 받음) · 506번(4층) 사전 계산 법선
        sh.uniforms.uRedamAOS = aoU.uRedamAOS; sh.uniforms.uRedamEmK = aoU.uRedamEmK; if (win) sh.uniforms.uRedamSunTx = sunTxU;      // 빛 장부 9b-1: 구석 그늘 둘레 넓혀 찍은 몫 · 해 그림자 거리 흐림
        if (isRadSurf) {
          var ru = radA.uniforms;
          sh.uniforms.uRadTex0 = ru.uRadTex0; sh.uniforms.uRadTex1 = ru.uRadTex1; sh.uniforms.uRadTex2 = ru.uRadTex2;
          sh.uniforms.uRadW0 = ru.uRadW0; sh.uniforms.uRadW1 = ru.uRadW1; sh.uniforms.uRadW2 = ru.uRadW2;
          sh.uniforms.uRadHalf = ru.uRadHalf; sh.uniforms.uRadGrid = ru.uRadGrid;
          sh.uniforms.uRadSurfK = { value: radSurfK };
        }
        var arHeadF = isSheerVtx ? 'varying vec3 vRedamArF;\nvarying vec3 vRedamArB;\n' : AR_GLSL;
        var arMainF = isSheerVtx ? 'reflectedLight.indirectDiffuse += (gl_FrontFacing ? vRedamArF : vRedamArB) * material.diffuseColor;\n' : AR_MAIN;
        var fs = arHeadF + (win ? '' : 'varying vec3 vRedamWP;\n') + 'uniform sampler2D uRedamAO;\nuniform vec2 uRedamAOInv;\nuniform float uRedamAOK;\nuniform float uRedamAOS;\nuniform vec4 uRedamNite;\nuniform vec3 uRedamTint;\nuniform float uRedamEmK;\n#define REDAM_NITE\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', NITE_GLSL + '\n#include <tonemapping_fragment>\n' + NITE_GLSL2).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= 1.0 - uRedamEmK * step(abs(totalEmissiveRadiance.r - totalEmissiveRadiance.g) + abs(totalEmissiveRadiance.g - totalEmissiveRadiance.b), 1e-4);').replace('#include <aomap_fragment>', arMainF + '#include <aomap_fragment>\n\tif (uRedamAOK > 0.002) reflectedLight.indirectDiffuse *= pow(mix(1.0, texture2D(uRedamAO, (gl_FragCoord.xy * uRedamAOInv - 0.5) * uRedamAOS + 0.5).r, uRedamAOK), 2.2);');
        if (isRadSurf) {
          fs = RAD_GLSL + fs.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', 'iblIrradiance += redamRadIrradiance() * uRadSurfK;'));
        }
        sh.fragmentShader = fs;
        var arHeadV = isSheerVtx ? (AR_GLSL + 'varying vec3 vRedamArF;\nvarying vec3 vRedamArB;\n') : '';
        var arMainV = isSheerVtx ? '\n\tvec3 rArWN0 = mat3(modelMatrix) * objectNormal; vec3 rArWN = length(rArWN0) > 1e-6 ? normalize(rArWN0) : vec3(0.0, 0.0, 1.0);\n\tif (uRedamArN > 0.5) { vRedamArF = redamArea(vRedamWP, rArWN); vRedamArB = redamArea(vRedamWP, -rArWN); } else { vRedamArF = vec3(0.0); vRedamArB = vec3(0.0); }' : '';
        sh.vertexShader = arHeadV + 'varying vec3 vRedamWP;\n' + (isRadSurf ? 'varying vec3 vRedamWN;\n' : '') + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\n\tvRedamWP = worldPosition.xyz;\n#else\n\tvRedamWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif' + (isRadSurf ? '\n\tvRedamWN = normalize(mat3(modelMatrix) * objectNormal);' : '') + arMainV);      // 빛 장부 D3: 방 자리(창 투과 지도용) + 505번 법선 + 507번 속지 꼭짓점 면광원
        if (win) sh.fragmentShader = WIN_GLSL + sh.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('directionalLightShadow = directionalLightShadows[ i ];', 'directionalLightShadow = directionalLightShadows[ i ];\n\t\t#if UNROLLED_LOOP_INDEX == 0\n\t\tdirectLight.color *= redamWinT();\n\t\tdirectionalLightShadow.shadowRadius = redamSunR(directionalLightShadow.shadowRadius);\n\t\t#endif'));      // 빛 장부 D3: 그림자 드리우는 등은 햇빛 등 하나(0번) — 커튼 면을 곧게 지나는 몫만큼
      };
      m.customProgramCacheKey = function () { return key0 + '|redamAO|A' + (win ? '|W' : '') + (isRadSurf ? '|RAD' : '') + (isSheerVtx ? '|AV' : ''); };      // 빛 장부 9b-2: |A 면광원 · 505번 |RAD · 507번 |AV
      m.userData.rAO = m.onBeforeCompile; m.needsUpdate = true;
    }
    var sunTxU = { value: 0 };      // 빛 장부 9b-1: 해 그림자 지도 한 칸 크기(m) — 해 그림자 거리 흐림(redamSunR)
    function aoHookObj(o) { if (!o.isMesh) return; if (Array.isArray(o.material)) o.material.forEach(aoHook); else aoHook(o.material); }
    // 빛 장부 9b-2(문서 #1113 한계 1 · 2 · 결정 #752): 면광원 — 바닥 햇빛 자국(위로 뿜음)과 천 면(방 쪽으로 뿜음)을 평행사변형 빛 판으로. 자리는 room3d-light.js ltAreas, 세기는 장부(light-core.js areaLights — 많아야 넷, 장부 숫자 하나 = 천 밝기 · 자국 밝기)
    //  셈: 람베르트 다각형 식(받는 면 수평선 아래를 잘라 낸 다각형의 가장자리마다 벡터 형상 계수 — three.js LTC_EdgeVectorFormFactor와 같은 근사, 퍼진 반사만). 몬테카를로 대조 0.1% 안(9b 설계 시험). 내려받는 파일 · LTC 표 없음
    //  그림자가 없으니 퍼진 빛 몫(indirectDiffuse)에 더함 → 구석 그늘(uRedamAO)이 면광원에도 곱해짐. 천 전용 재질(mat3d.js 천 · 블라인드)도 이 고리라 받음. 반사 지도도 같은 재질로 찍혀 면광원이 밝힌 면이 한 번 더 튄 빛으로 들어감(장부 식이 그 몫을 셈)
    var arU = { uRedamArN: { value: 0 }, uRedamArP: { value: [0, 1, 2, 3].map(function () { return new THREE.Vector3(); }) }, uRedamArA: { value: [0, 1, 2, 3].map(function () { return new THREE.Vector3(); }) }, uRedamArB: { value: [0, 1, 2, 3].map(function () { return new THREE.Vector3(); }) }, uRedamArL: { value: [0, 1, 2, 3].map(function () { return new THREE.Vector3(); }) }, uRedamArE: { value: [0, 1, 2, 3].map(function () { return new THREE.Vector3(); }) } };
    var AR_GLSL = AREA_OPT ? ['uniform float uRedamArN;', 'uniform vec3 uRedamArP[4];', 'uniform vec3 uRedamArA[4];', 'uniform vec3 uRedamArB[4];', 'uniform vec3 uRedamArL[4];', 'uniform vec3 uRedamArE[4];',
      'vec3 redamArE(vec3 v1, vec3 v2) { float x = dot(v1, v2), y = abs(x), a = 0.8543985 + (0.4965155 + 0.0145206 * y) * y, b = 3.4175940 + (4.1616724 + y) * y, v = a / b; float t = x > 0.0 ? v : 0.5 * inversesqrt(max(1.0 - x * x, 1e-7)) - v; return cross(v1, v2) * t; }',
      'void redamArPush(vec3 p, inout vec3 uF, inout vec3 uP, inout vec3 F, inout int cnt) { vec3 u = normalize(p); if (cnt == 0) { uF = u; } else { F += redamArE(uP, u); } uP = u; cnt++; }',
      'void redamArEdge(vec3 a, vec3 b, float da, float db, inout vec3 uF, inout vec3 uP, inout vec3 F, inout int cnt) { if (da > 0.0) redamArPush(a, uF, uP, F, cnt); if ((da > 0.0) != (db > 0.0)) redamArPush(a + (b - a) * (da / (da - db)), uF, uP, F, cnt); }',
      'float redamArUp(vec3 c0, vec3 ea, vec3 eb, vec3 en) { if (en.y * en.y >= 0.25 * dot(en, en)) return 1.0; float tH = clamp(dot(-c0, ea) / max(dot(ea, ea), 1e-4), 0.0, 1.0); vec3 dRef = -c0 - ea * tH - eb * 0.5; if (dRef.y <= 0.0) return 1.0; float c2 = (dRef.x * dRef.x + dRef.z * dRef.z) / max(dot(dRef, dRef), 1e-6); return c2; }', /* 509번(1층): 커튼 면광원 상향 방사 각도 감쇠(하향 입사광 투과 지향성 · 커튼박스/상단 주름 가림 — 바닥 자국·바닥·눈높이 벽은 1.0 그대로) */
      'vec3 redamArea(vec3 P, vec3 N) {', '  vec3 s = vec3(0.0);', '  for (int j = 0; j < 4; j++) {', '    if (float(j) >= uRedamArN) break;',
      '    vec3 c0 = uRedamArP[j] - P;', '    if (dot(uRedamArE[j], c0) >= 0.0) continue;',
      '    vec3 ea = uRedamArA[j], eb = uRedamArB[j];', '    vec3 v0 = c0, v1 = c0 + ea, v2 = v1 + eb, v3 = c0 + eb;',
      '    float d0 = dot(v0, N), deA = dot(ea, N), deB = dot(eb, N);', '    float d1 = d0 + deA, d2 = d1 + deB, d3 = d0 + deB;',
      '    if (d0 > 0.0 && d1 > 0.0 && d2 > 0.0 && d3 > 0.0) {',
      '      vec3 u0 = normalize(v0), u1 = normalize(v1), u2 = normalize(v2), u3 = normalize(v3);',
      '      vec3 F = redamArE(u0, u1) + redamArE(u1, u2) + redamArE(u2, u3) + redamArE(u3, u0);',
      '      s += uRedamArL[j] * (abs(dot(F, N)) * redamArUp(c0, ea, eb, uRedamArE[j]));',
      '    } else if (d0 > 0.0 || d1 > 0.0 || d2 > 0.0 || d3 > 0.0) {',
      '      vec3 uF = vec3(0.0), uP = vec3(0.0), F = vec3(0.0); int cnt = 0;',
      '      redamArEdge(v0, v1, d0, d1, uF, uP, F, cnt); redamArEdge(v1, v2, d1, d2, uF, uP, F, cnt);',
      '      redamArEdge(v2, v3, d2, d3, uF, uP, F, cnt); redamArEdge(v3, v0, d3, d0, uF, uP, F, cnt);',
      '      if (cnt >= 3) { F += redamArE(uP, uF); s += uRedamArL[j] * (abs(dot(F, N)) * redamArUp(c0, ea, eb, uRedamArE[j])); }',
      '    }', '  }', '  return s;', '}', ''].join('\n') : ['uniform float uRedamArN;', 'uniform vec3 uRedamArP[4];', 'uniform vec3 uRedamArA[4];', 'uniform vec3 uRedamArB[4];', 'uniform vec3 uRedamArL[4];',
      'vec3 redamArE(vec3 v1, vec3 v2) { float x = dot(v1, v2), y = abs(x), a = 0.8543985 + (0.4965155 + 0.0145206 * y) * y, b = 3.4175940 + (4.1616724 + y) * y, v = a / b; float t = x > 0.0 ? v : 0.5 * inversesqrt(max(1.0 - x * x, 1e-7)) - v; return cross(v1, v2) * t; }',
      'float redamArUp(vec3 c0, vec3 ea, vec3 eb, vec3 en) { if (en.y * en.y >= 0.25 * dot(en, en)) return 1.0; float tH = clamp(dot(-c0, ea) / max(dot(ea, ea), 1e-4), 0.0, 1.0); vec3 dRef = -c0 - ea * tH - eb * 0.5; if (dRef.y <= 0.0) return 1.0; float c2 = (dRef.x * dRef.x + dRef.z * dRef.z) / max(dot(dRef, dRef), 1e-6); return c2; }',
      'vec3 redamArea(vec3 P, vec3 N) {', '  vec3 s = vec3(0.0);', '  for (int j = 0; j < 4; j++) {', '    if (float(j) >= uRedamArN) break;',
      '    vec3 c0 = uRedamArP[j] - P, ea = uRedamArA[j], eb = uRedamArB[j], en = cross(ea, eb);', '    if (dot(en, -c0) <= 0.0) continue;',
      '    vec3 V[4]; V[0] = c0; V[1] = c0 + ea; V[2] = c0 + ea + eb; V[3] = c0 + eb;', '    vec3 q[5]; int n = 0;',
      '    for (int i = 0; i < 4; i++) { vec3 a = V[i], b = V[(i + 1) % 4]; float da = dot(a, N), db = dot(b, N); if (da > 0.0) { q[n] = a; n++; } if ((da > 0.0) != (db > 0.0)) { q[n] = a + (b - a) * (da / (da - db)); n++; } }',
      '    if (n < 3) continue;', '    vec3 F = vec3(0.0);', '    for (int k = 0; k < 5; k++) { if (k >= n) break; F += redamArE(normalize(q[k]), normalize(q[(k + 1) % n])); }',
      '    s += uRedamArL[j] * (abs(dot(F, N)) * redamArUp(c0, ea, eb, en));', '  }', '  return s;', '}', ''].join('\n');
    var AR_MAIN = 'if (uRedamArN > 0.5) reflectedLight.indirectDiffuse += redamArea(vRedamWP, normalize(inverseTransformDirection(normal, viewMatrix))) * material.diffuseColor;\n';
    function setAreas(p, LB, gN) {      // 빛 장부 9b-2: 장부가 고른 면광원을 재질 고리에 — 바닥 자국 = 햇빛 색 × 바닥 색(밝기 1로 맞춤 — 크기는 장부 반사율), 천 면 = 햇빛 색. 밤에 눈이 더 맞춘 몫(gN)도 다른 빛처럼 곱함
      var A = LB && LB.room.areaOn ? LB.room.areas : null, G = p.areaGeo, n = A && G && G.list ? Math.min(4, A.length) : 0, fC = new THREE.Color(p.floorHex || '#C4A47C'), fY = Math.max(1e-4, 0.2126 * fC.r + 0.7152 * fC.g + 0.0722 * fC.b), sc = sunLight.color, k = gN > 1 ? gN : 1;
      arU.uRedamArN.value = n;
      for (var i = 0; i < n; i++) { var q = G.list[A[i].i], L = A[i].L * k, u = arU.uRedamArL.value[i]; arU.uRedamArP.value[i].fromArray(q.c); arU.uRedamArA.value[i].fromArray(q.a); arU.uRedamArB.value[i].fromArray(q.b); arU.uRedamArE.value[i].crossVectors(arU.uRedamArA.value[i], arU.uRedamArB.value[i]); u.set(sc.r * L, sc.g * L, sc.b * L); if (q.k === 'p') u.set(u.x * fC.r / fY, u.y * fC.g / fY, u.z * fC.b / fY); }
    }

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
        cubeCam.coordinateSystem = renderer.coordinateSystem; cubeCam.updateCoordinateSystem();      // 빛 장부 9b-2(9a가 찾음): 여섯 면 방향(±x · ±y · ±z)을 잡음 — 426번부터 update()를 안 불러 여섯 면이 모두 창 쪽(−z) 한 방향만 찍었음. 이제 바닥 · 천장 · 뒷벽 · 옆벽이 제 방향에서 반사광에 듦(9a 한 면 옮기기는 저절로 꺼지고 여섯 면 찍기)
      }
    }

    var bounceFurDirty = true, bounceFurLines = null;      // 503번(4층): 가구 선 캐시(매 bounceBake traverse 제거)
    var l5Mask = new THREE.Layers(); l5Mask.set(5);        // 503번(4층): 창 없는 면 Layer 5 생략용 Frustum 판정
    var cubeFrustum = new THREE.Frustum(), tmpPV = new THREE.Matrix4();

    function markBounceDirty() { bounceDirty = true; }

    function markSceneDirty() {      // 503번(4층): 메쉬·재질 구성 변경 시 GTAO/반사광 목록 캐시만 무효화
      bounceFurDirty = true;
      if (typeof gtao !== 'undefined' && gtao) { gtao.aoHookDirty = true; gtao.depthDirty = true; }
    }

    function markShadowDirty() {
      shadowDirty = true;
      shadowMarks++;
      if (!dragging) renderer.shadowMap.needsUpdate = true;
    }

    function syncLights(p) {
      if (p.winMap) setWinMap(p.winMap);      // 빛 장부 D3: 창 투과 지도(room3d-light.js ltWinMap)
      lastSyncArgs = p; var LB = lastLedger = window.RedamLight.ledger(p);      // 빛 장부 A(결정 #747 ①): 햇빛 등 · 하늘빛 등 · 눈 맞춤이 읽는 빛의 양은 이 장부 하나에서(식은 light-core.js ledger)
      var wHex = p.wallHex || '#EEEAE4', fHex = p.floorHex || '#C4A47C';
      var wCol = new THREE.Color(wHex), fCol = new THREE.Color(fHex); if (sharedU.uWallRho) sharedU.uWallRho.value = Math.max(0.02, Math.min(0.95, 0.2126 * wCol.r + 0.7152 * wCol.g + 0.0722 * wCol.b));      /* 천 고침: 벽 반사율(측색 벽 색 — 선형 휘도) */
      var kVal = p.kelvin || 6500, lCol = kelvinCol(THREE, kVal);
      var hasCeil = p.onv > 0.02, hasCove = p.covev > 0.02, isNite = !!p.isNight;
      var pass = cl(p.pass != null ? p.pass : 0.8, 0.0, 1.0), br = p.brv != null ? p.brv : 1.0;      // 440번: 바닥값 0.12 없앰 — 완전 암막을 다 치면 새는 빛만큼만
      var isCloudy = p.wxv >= 1.1;
      // 조명 세기는 빛 핵심(light-core lampLevels)에서 — 밝기 기준 두 갈래(결정 #699): 켜면 낮 · 밤 같은 세기
      var LV = window.RedamLight.lampLevels({ isNight: isNite, onv: p.onv, covev: p.covev, br: br, still: !!p.still, quick: !!p.quick, isCloudy: isCloudy, skyEl: p.skyEl, spot: p.lampMain && p.bounce ? { rm: p.bounce.rm } : null });      // 빛 장부 9b-3: 방등이 있으면 곧게 닿는 빛(spot) · 남는 고른 빛으로 나눔
      var skyInt = 0, skyEye = 0;      // 440번: skyEye = 커튼을 다 걷었을 때의 하늘빛(눈은 창 밝기에 맞추고, 커튼을 쳐도 다시 열리지 않음)

      if (!isNite) {
        // 빛 장부 G: 바깥 밝기 받침 0.15(outK) 걷음 — 해 · 하늘 빛은 장부(light-core.js skyOut)가 해 높이 · 날씨 · 창 방향에서 셈
        // 하늘 날씨 배수(wf)는 빛 장부(light-core.js ledger의 wxSky)로 옮김 — 빛 장부 A
        var SS = window.RedamLight.std; skyHemi.color.copy(wCol).lerp(new THREE.Color(SS.skyTint || '#f5f8fd'), isCloudy ? SS.skyMixCloudy : SS.skyMix);      // 434번: 낮 자연광 그대로
        skyHemi.groundColor.set('#f4f5f6').lerp(fCol, 0.16);      // 434번: 낮 천장·벽 반사광 과다 노란기 완화(마루 온기 16%만 은은히)
        skyEye = LB.room.skyEye;      // 빛 장부 C: 다 걷었을 때 하늘빛(440번) + 속지가 퍼뜨린 햇빛(식은 light-core.js ledger)
        skyInt = LB.room.sky;      /* 빛 장부 A: 식은 light-core.js ledger로 옮김 · 빛 장부 D1: 여러 번 튄 햇빛(LB.room.bounce)이 들어 있음 */      // 440번: 방에 드는 하늘빛은 커튼 · 블라인드를 지난 빛(pass)에 비례(옛 0.34는 늘 남았음). 멈춘 그림도 같은 식(빛 장부 H)      // 434번: 속지 닫힘 시 차단된 직사광선을 부드러운 확산광으로 전환
        skyHemi.intensity = skyInt;
        if (LV.dayHemi > 0) {      // 낮에 켠 조명: 하늘빛에 조명 퍼짐을 더하고, 색도 그만큼 조명 쪽으로
          var lw = LV.dayHemi / (skyInt + LV.dayHemi);
          skyHemi.color.lerp(lCol, lw);
          skyHemi.groundColor.lerp(LV.ground != null ? lCol.clone().multiplyScalar(LV.ground) : wCol.clone().multiply(lCol).multiplyScalar(0.86), lw);
          skyHemi.intensity = skyInt + LV.dayHemi;
        }

        var sC = p.sunCol || [1, 0.985, 0.955];
        sunLight.color.setRGB(sC[0], sC[1], sC[2], THREE.SRGBColorSpace);
        sunLight.intensity = LB.room.sun;      // 빛 장부 A: 햇빛 등 = 장부의 방에 든 곧은 햇빛(식은 light-core.js ledger로 옮김 — 456번: 흐린 날엔 0)

        if (sharedU.uBackLightCol) sharedU.uBackLightCol.value.set(sC[0] * 1.60 * LB.cloth.back, sC[1] * 1.60 * LB.cloth.back, sC[2] * 1.60 * LB.cloth.back); if (sharedU.uClothSun) sharedU.uClothSun.value = LB.cloth.backSun;
        if (sharedU.uClothLum) sharedU.uClothLum.value.set(sC[0] * LB.cloth.lum, sC[1] * LB.cloth.lum, sC[2] * LB.cloth.lum);      /* 천 고침: 겉지 · 롤 · 콤비 천 면 휘도 = 원단 ② × 장부 cloth.lum(천 뒤에 닿는 빛 ÷ π) */      /* 빛 장부 F(문서 #1108 마): 천 뒷빛 = 장부 cloth.back(유리에 닿아 천을 비추는 빛 — 해가 드는 몫 · 날씨에 비례, 해가 안 드는 맑은 날은 옛 1.60 × outK와 같음) · 속지가 앞으로 퍼뜨리는 빛도 해 몫만큼(uClothSun) */      // 434번: 낮 역광 중립 자연광
      } else if (!hasCeil && !hasCove) {      /* 빛 장부 밤(AI 할 일 #329 · 결정 #712 · #747): 방 불을 다 끈 밤 — 낮과 같은 장부 · 같은 그림. 하늘빛 등 = 밤하늘(달이 비춘 하늘 + 도시 불빛 + 해 진 뒤 남은 빛) · 햇빛 등 자리 = 보름달(가로등을 켜면 가로등) · 천 뒷빛 = 장부 cloth.back. 옛 억지 밝기(하늘빛 등 바닥 0.11 · 푸른 색 #222e42)는 걷음 — 밝기는 아래 눈 맞춤(light-core.js nightEye) */
        var NS = window.RedamLight.std, nC = LB.room.nightCol || [1, 1, 1];
        skyHemi.color.copy(wCol).lerp(new THREE.Color(NS.skyTint || '#f5f8fd'), isCloudy ? NS.skyMixCloudy : NS.skyMix);
        skyHemi.groundColor.set('#f4f5f6').lerp(fCol, 0.16);
        skyEye = LB.room.skyEye; skyInt = LB.room.sky; skyHemi.intensity = skyInt;
        sunLight.color.setRGB(nC[0], nC[1], nC[2], THREE.SRGBColorSpace);
        sunLight.intensity = LB.room.sun;
        if (sharedU.uBackLightCol) sharedU.uBackLightCol.value.set(nC[0] * 1.60 * LB.cloth.back, nC[1] * 1.60 * LB.cloth.back, nC[2] * 1.60 * LB.cloth.back); if (sharedU.uClothSun) sharedU.uClothSun.value = LB.cloth.backSun;
        if (sharedU.uClothLum) sharedU.uClothLum.value.set(nC[0] * LB.cloth.lum, nC[1] * LB.cloth.lum, nC[2] * LB.cloth.lum);      /* 천 고침: 낮과 같은 식(달 · 밤하늘 · 도시 불빛 · 가로등이 천 뒤에 닿는 빛) */
      } else {      /* 빛 장부 밤: 방 불을 켠 밤은 지금 그대로(눈이 방 불에 맞춤 · 창밖 불빛은 옛 값) */
        var nl = p.nlPow || 0, nlC = p.nlCol || [0.72, 0.82, 1.0], covCol = kelvinCol(THREE, Math.min(kVal, 3000));
        var nlColObj = new THREE.Color().setRGB(nlC[0], nlC[1], nlC[2], THREE.SRGBColorSpace);

        skyHemi.color.copy(hasCeil || hasCove ? lCol : new THREE.Color('#222e42'));
        skyHemi.groundColor.copy((hasCeil || hasCove) && LV.ground != null ? lCol.clone().multiplyScalar(LV.ground) : hasCeil ? wCol.clone().multiply(lCol).multiplyScalar(0.86) : hasCove ? wCol.clone().lerp(covCol, 0.25).multiplyScalar(0.48) : new THREE.Color('#161c28'));
        skyHemi.intensity = Math.max(0.11, LV.nightHemi + LB.room.streetSky);

        sunLight.color.copy(nlColObj);
        sunLight.intensity = LB.room.street;

        if (sharedU.uBackLightCol) sharedU.uBackLightCol.value.set(0.014 + nlC[0] * nl * 0.45, 0.018 + nlC[1] * nl * 0.45, 0.025 + nlC[2] * nl * 0.45); if (sharedU.uClothSun) sharedU.uClothSun.value = 1.0;      // 빛 장부 F: 밤은 해 몫 없음
        var nC2 = LB.room.nightCol || [1, 1, 1]; if (sharedU.uClothLum) sharedU.uClothLum.value.set(nC2[0] * LB.cloth.lum, nC2[1] * LB.cloth.lum, nC2[2] * LB.cloth.lum);      /* 천 고침: 방 불을 켜도 겉지 · 롤 · 콤비 뒤에 닿는 빛은 창밖 빛(달 · 밤하늘 · 가로등)뿐 — 장부 같은 식 */
      }

      ceilMainLight.color.copy(lCol);
      ceilMainLight.intensity = LV.dir;
      var lmn = p.lampMain, spI = lmn && LV.spot > 0 && p.bounce && p.bounce.A > 0 ? LV.spot * p.bounce.A / Math.PI : 0;      // 빛 장부 9b-3: 방등 빛 판 세기 = 처음 닿는 빛(방 평균) × 방 겉넓이 ÷ π
      ceilSpot.color.copy(lCol); ceilSpot.intensity = spI; ceilSpot.shadow.autoUpdate = spI > 0;
      if (lmn) { ceilSpot.position.set(lmn.x, lmn.y, lmn.z); ceilSpot.target.position.set(lmn.x, 0, lmn.z); ceilSpot.target.updateMatrixWorld(); ceilSpot.shadow.radius = cl(2.5 * Math.hypot(lmn.s || 0.55, lmn.sp || 0) / 0.55, 1.0, 8.0);      /* 482번: 그림자 흐림 = 빛을 내는 넓이(등 크기와 등 사이 거리) — 천장등 둘을 가운데 한 점으로 그려 테이블 밑 네모 그림자가 좁고 짙던 것. 빛 양은 그대로 */ }
      if (spI > 0 && !spOn) markShadowDirty(); spOn = spI > 0;      // 켜질 때 한 번 그림자 지도를 찍음

      var cCol = kelvinCol(THREE, Math.min(kVal, 3000)), cPow = LV.cove;
      if (sharedU.uCoveLightCol) sharedU.uCoveLightCol.value.set(cCol.r * cPow, cCol.g * cPow, cCol.b * cPow);

      var W = p.W || 4.2, D = p.D || 3.6, H = p.H || 2.4, sd = p.sunDir;
      var wn = p.winNormal || new THREE.Vector3(0, 0, 1); if (sharedU.uClothSunW) { var sdn = sd && sd.lengthSq() > 0.001 ? sd.clone().normalize() : null, cI0 = sdn ? sdn.dot(wn) : 0; sharedU.uClothSunW.value.set(sdn ? sdn.x : 0, sdn ? sdn.y : 0, sdn ? sdn.z : 0, sdn && cI0 > 0.02 ? (LB.cloth.beamK || 0) : 0); sharedU.uClothWin.value.set(wn.x, wn.y, wn.z, Math.max(0.05, cI0)); }      /* 천 고침: 해(달 · 가로등) 빛이 나아가는 쪽 sd · 창 법선(방 안쪽) · 천 뒤 빛 가운데 곧은 빛 몫(장부 cloth.beamK) — 천 셰이더가 주름 면마다 각도로 나눔 */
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
      sunTxU.value = 2 * sunLight.shadow.camera.right / shadowRes;      // 빛 장부 9b-1: 해 그림자 지도 한 칸 크기(m)
      ceilMainLight.position.set(0, H + 1.85, 0.8);
      ceilMainLight.target.position.set(-wn.x * 0.4, 0.55, -wn.z * 0.4);
      ceilMainLight.target.updateMatrixWorld();

      lastExp = computeExposure({
        quick: !!p.quick, still: !!p.still, isNight: isNite, isCloudy: isCloudy,
        skyEl: p.skyEl, onv: p.onv, covev: p.covev, br: br, nlPow: p.nlPow,
        winRatio: p.winA > 0 ? p.winA / Math.max(1, W * D) : 0, skyInt: skyEye, sunInt: LB.room.sunEye, dayOpen: LB.room.eyeOpen      // 눈의 적응(결정 #697 · #699): 유리 넓이 ÷ 바닥 넓이 · 하늘빛 · 햇빛 · 482번: 다 걷은 방 빛(부분 순응 기준 — light-core.js eyeExposure)
      });
      renderer.toneMappingExposure = lastExp.roomExp;
      if ('environmentIntensity' in scene) scene.environmentIntensity = lastExp.envInt;
      var gN = lastExp.gain > 1 ? lastExp.gain : 1, NX = window.RedamLight.night, tN = NX.tint, tY = 0.2126 * tN[0] + 0.7152 * tN[1] + 0.0722 * tN[2];      /* 빛 장부 밤: 눈이 밤에 더 맞춘 몫(gain)은 빛 세기에 곱함 — 화면 노출은 낮 범위(6 안)라 빛 없는 판 · 선 · 가구 밑 판이 하얗게 날아가지 않음. 반사 지도도 같은 빛으로 찍혀 같은 몫이 들어감 */
      if (gN > 1) { skyHemi.intensity *= gN; sunLight.intensity *= gN; if (sharedU.uBackLightCol) sharedU.uBackLightCol.value.multiplyScalar(gN); if (sharedU.uClothLum) sharedU.uClothLum.value.multiplyScalar(gN); }      /* 천 고침: 천 면 휘도도 같은 눈 몫 */
      setAreas(p, LB, gN);      // 빛 장부 9b-2
      /* 밤 고침: uRedamNite.w = 빛 단계 값 → 화소 휘도(cd/m²) 환산(lx ÷ gain — 화소마다 색 빠짐) · uRedamEmK = 어둠에 맞춘 정도(빗금 빛남 끔 — mat3d.js 빗금 면 · 가구 0.25 · room3d-build.js 벽 · 바닥 · 천 0.28 × 421번 몫: 낮 빛에 맞춘 '보이게 하는 빛'이라 눈이 수천 배 맞춘 불 끈 밤엔 방 빛의 수십 배로 하얗게 날고, 반사 지도가 그 빛으로 방을 채웠음). 낮 · 방 불 켬은 둘 다 0 */
      aoU.uRedamNite.value.set(lastExp.nightW || 0, lastExp.nightA != null ? lastExp.nightA : 1, lastExp.nightB || 0, (lastExp.nightW || 0) > 0 ? NX.lx / gN : 0); aoU.uRedamEmK.value = lastExp.nightW || 0; aoU.uRedamTint.value.set(tN[0] / tY, tN[1] / tY, tN[2] / tY);      /* 빛 장부 밤: 원뿔 · 막대 몫(nightW 0이면 재질이 건너뜀 — 낮 · 방 불 켬은 그림 그대로) */

      var sig = [
        wHex, fHex, isNite ? 1 : 0, isCloudy ? 1 : 0,
        Math.round((p.out || 0) * 20), Math.round(pass * 20),
        Math.round((p.onv || 0) * 20), Math.round((p.covev || 0) * 20),
        Math.round(br * 10), Math.round(kVal / 300),
        Math.round((p.nlPow || 0) * 20), Math.round(p.skyEl != null ? p.skyEl : 40),
        sd ? (sd.x.toFixed(2) + ',' + sd.y.toFixed(2) + ',' + sd.z.toFixed(2)) : '',
        isNite ? [p.scn, String(p.nlCol), Math.round(Math.log(gN) * 10)].join(',') : ''      /* 빛 장부 밤: 창밖 풍경 · 가로등 색 · 눈 몫(10%마다)이 바뀌면 반사 지도 다시 */
      ].join('|');
      if (sig !== lastLightSig || p.forceEnv || (!radA && !envRT) || (radA && !staticEnvRT)) {
        lastLightSig = sig;
        bounceDirty = true;
      }
      if (radA) {      // 505번(4층): 커튼/시간/원단 변경 시 텍스처 재촬영 없이 3기저 가중치만 즉시 갱신
        var rm = p.bounce && p.bounce.rm != null ? cl(p.bounce.rm, 0.05, 0.92) : 0.60;
        var kRad = 1.85, kPatch = 0.90;
        var sR = 0.5 * (skyHemi.color.r + skyHemi.groundColor.r), sG = 0.5 * (skyHemi.color.g + skyHemi.groundColor.g), sB = 0.5 * (skyHemi.color.b + skyHemi.groundColor.b);
        var roomA = (p.bounce && p.bounce.A > 0) ? p.bounce.A : 0;
        var patchFa = 0, curtSunFa = 0, curtSkyFa = 0;
        if (LB.room.areaOn && LB.room.areas && roomA > 0) {
          for (var ai = 0; ai < LB.room.areas.length; ai++) {
            var q = LB.room.areas[ai];
            if (q.k === 'p') patchFa += (q.f / roomA) * gN;
            else {
              var qFs = q.fs || 0;
              curtSunFa += ((q.f - qFs) / roomA) * gN;
              curtSkyFa += (qFs / roomA) * gN;
            }
          }
        } else if (!isNite && sunLight.intensity > 0.001) {
          patchFa = sunLight.intensity * 0.15;
        }
        var lampPart = isNite ? ((LV.nightHemi || 0) * gN) : ((LV.dayHemi || 0) * gN);
        var ceilDirPart = (LV.dir || 0) * 0.5 * gN;
        var skyOnly = Math.max(0, skyHemi.intensity - lampPart);
        var winSky = skyOnly + curtSkyFa;
        var winSun = curtSunFa;
        var eScale = lastExp.envInt * rm * kRad;
        var w0 = [(sR * winSky + sunLight.color.r * winSun) * eScale, (sG * winSky + sunLight.color.g * winSun) * eScale, (sB * winSky + sunLight.color.b * winSun) * eScale];
        var w1 = [sunLight.color.r * patchFa * eScale * kPatch, sunLight.color.g * patchFa * eScale * kPatch, sunLight.color.b * patchFa * eScale * kPatch];
        var w2 = [lCol.r * (lampPart + ceilDirPart) * eScale, lCol.g * (lampPart + ceilDirPart) * eScale, lCol.b * (lampPart + ceilDirPart) * eScale];
        radA.updateWeights(w0, w1, w2);
        radState.wallHex = wHex; radState.floorHex = fHex; radState.ceilHex = wHex;
        radState.W = W; radState.D = D; radState.H = H;
        radState.areaGeo = p.areaGeo || null; radState.rm = rm; radState.envInt = lastExp.envInt;
        radState.furnGain = cl(winSky + winSun + patchFa + lampPart + ceilDirPart, 0.001, 20.0);
        if ('environmentIntensity' in scene) scene.environmentIntensity = lastExp.envInt * radState.furnGain;
      }
    }

    var bounceT = 0, bounceMs = 0;      // 450번 마지막으로 6면을 찍은 때 · 그때 걸린 시간(ms)
    var bounceLater = 0, faceRT = null, faceCp = null, bounceOne = 0;      // 빛 장부 9a: 움직이는 동안 건너뛴 6면 찍기를 멈춘 뒤 꼭 한 번(시계) · 한 면 찍는 판 · 여섯 면에 옮기는 판 · 한 면으로 찍은 횟수(재기용)
    function sameFaces() {      // 빛 장부 9a(탭 재기 · 9a_재기.js): 6면 사진기가 모두 같은 자리 · 같은 쪽을 보나 — 지금 판은 CubeCamera.update를 부르지 않고 children으로 바로 찍어 면 방향이 안 잡혀 6면이 다 창 쪽 한 방향(그림 같음 · 값 6배). 같으면 한 면만 찍어 옮김(그림 그대로), 누가 면 방향을 바로잡으면 저절로 6면 찍기로 돌아감
      var c = cubeCam.children, w0 = c[0].matrixWorld.elements, p0 = c[0].projectionMatrix.elements;
      for (var i = 1; i < c.length; i++) { var w = c[i].matrixWorld.elements, p = c[i].projectionMatrix.elements; for (var k = 0; k < 16; k++) if (w[k] !== w0[k] || p[k] !== p0[k]) return false; }
      return c.length === 6;
    }
    function copyFaces() {      // 빛 장부 9a: 한 면 그림(faceRT)을 6면에 화소 그대로(texelFetch — 거르기 · 섞기 · 화면 곡선 없음)
      if (!faceCp) { faceCp = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), geo: new THREE.PlaneGeometry(2, 2), mat: new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D tSrc; void main() { gl_FragColor = texelFetch(tSrc, ivec2(gl_FragCoord.xy), 0); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }) }; var q = new THREE.Mesh(faceCp.geo, faceCp.mat); q.frustumCulled = false; faceCp.scene.add(q); }
      faceCp.mat.uniforms.tSrc.value = faceRT.texture;
      for (var f = 0; f < 6; f++) { renderer.setRenderTarget(cubeRT, f); renderer.render(faceCp.scene, faceCp.cam); }
      faceCp.mat.uniforms.tSrc.value = null;
    }
    function ensureStaticEnv(wHex, fHex, cHex) {      // 505번(4층): 가구용 경량 정적 PMREM 환경 지도(벽·바닥·천장 16px)
      if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
      var key = wHex + '|' + fHex + '|' + cHex;
      if (staticEnvRT && staticEnvKey === key) return false;
      if (!staticCubeRT) {
        staticCubeRT = new THREE.WebGLCubeRenderTarget(16, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      }
      var prevRT = renderer.getRenderTarget(), prevAF = renderer.getActiveCubeFace(), prevML = renderer.getActiveMipmapLevel();
      var prevAlpha = renderer.getClearAlpha();
      renderer.getClearColor(tmpClr);
      var invPi = 1 / Math.PI;
      var wCol = new THREE.Color(wHex).multiplyScalar(invPi);
      var fCol = new THREE.Color(fHex).multiplyScalar(invPi);
      var cCol = new THREE.Color(cHex).multiplyScalar(invPi);
      var faceCols = [wCol, wCol, cCol, fCol, wCol, wCol];
      for (var f = 0; f < 6; f++) {
        renderer.setRenderTarget(staticCubeRT, f);
        renderer.setClearColor(faceCols[f], 1);
        renderer.clear(true, false, false);
      }
      renderer.setRenderTarget(prevRT, prevAF, prevML);
      renderer.setClearColor(tmpClr, prevAlpha);
      var nextStatic = pmrem.fromCubemap(staticCubeRT.texture);
      if (staticEnvRT) staticEnvRT.dispose();
      staticEnvRT = nextStatic;
      staticEnvKey = key;
      scene.environment = staticEnvRT.texture;
      return true;
    }

    function updateBounceEnv(ctx, force) {
      if (radA) {      // 505번(4층): 6면 큐브맵 촬영 대신 즉석 2차 반사광 아틀라스 갱신(불변 시 0ms)
        if (!force && dragging) return false;
        var rW = (ctx && ctx.W) || radState.W, rD = (ctx && ctx.D) || radState.D, rH = (ctx && ctx.H) || radState.H;
        var rWins = (ctx && ctx.WINS) || radState.wins;
        var wHx = (ctx && ctx.wallHex) || radState.wallHex;
        var fHx = (ctx && ctx.floorHex) || radState.floorHex;
        var cHx = (ctx && ctx.ceilHex) || wHx;
        ensureStaticEnv(wHx, fHx, cHx);
        if ('environmentIntensity' in scene) scene.environmentIntensity = (radState.envInt || lastExp.envInt) * (radState.furnGain || 1.0);
        radA.bake({ W: rW, D: rD, H: rH, wins: rWins, wallHex: wHx, floorHex: fHx, ceilHex: cHx, areaGeo: radState.areaGeo });
        bounceDirty = false;
        return true;
      }
      if (!force && (!bounceDirty || dragging)) return false;
      var bt0 = performance.now();
      if (!force && ctx && ctx.moving && bt0 - bounceT < Math.max(ctx.hasGlass ? 90 : 0, bounceMs * 4)) { if (!bounceLater) bounceLater = setTimeout(function () { bounceLater = 0; onNeedRender(); }, 100); return false; }      /* 빛 장부 9a: 건너뛴 뒤 그리기가 더 안 오면(커튼 끌기를 멈춘 때) 0.1초 뒤 한 장 더 — 그 장은 움직임이 아니라 6면을 꼭 찍음 */      // (450번 · 12-11 사장님 "창문 · 박스 생길 때 렉"): 짓는 움직임 중에는 창이 있으면 0.09초(또는 걸린 시간의 4배)에 한 번만 다시 찍음 — 움직임이 끝나는 장면에서 꼭 한 번 더 찍으니 멈춘 그림은 그대로
      ensureCube();
      var areaSkipSun = !!(lastLedger && lastLedger.room.areaOn);
      if (renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate && !areaSkipSun && sunLight.intensity > 0.001) {      // 503번(4층): 면광원(areaOn)이 켜져 반사 지도에서 해 빛을 0으로 끄는 동안에는 헛그리기 생략(본 패스가 그림자 1회 갱신) · 빛 장부 D1 보완
        var pRT0 = renderer.getRenderTarget(), pAF0 = renderer.getActiveCubeFace(), pML0 = renderer.getActiveMipmapLevel(), fc0 = cubeCam.children[0];
        fc0.layers.set(0); renderer.setRenderTarget(cubeRT, 0); renderer.render(scene, fc0); renderer.setRenderTarget(pRT0, pAF0, pML0);
      }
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
        if (bounceFurDirty || !bounceFurLines) {
          bounceFurLines = [];
          ctx.furRoot.traverse(function (o) { if (o.isLine) bounceFurLines.push(o); });
          bounceFurDirty = false;
        }
        for (var fli = 0; fli < bounceFurLines.length; fli++) {
          if (bounceFurLines[fli].visible) setVis(bounceFurLines[fli], false);
        }
      }

      var prevEnv = scene.environment;
      var prevTM = renderer.toneMapping;
      var prevExp = renderer.toneMappingExposure;
      var prevAC = renderer.autoClear;
      var prevSm = renderer.shadowMap.needsUpdate;
      var prevAlpha = renderer.getClearAlpha();
      var prevShOpt = sharedU.uSheerOptOn ? sharedU.uSheerOptOn.value : 0.0, prevBack = sharedU.uBackLightCol ? sharedU.uBackLightCol.value.clone() : null; if (prevBack) sharedU.uBackLightCol.value.set(0, 0, 0); var prevLum = sharedU.uClothLum ? sharedU.uClothLum.value.clone() : null; if (prevLum) sharedU.uClothLum.value.set(0, 0, 0);      /* 천 고침: 천 면 휘도도 반사 지도에 안 찍음(천이 방에 뿜는 빛은 장부 한 곳) */      // 빛 장부 F(문서 #1113 '겹쳐 세기'): 반사 지도는 천 뒷빛(겉지 · 롤 · 콤비 · 날개 띠 · 속지)을 찍지 않음 — 천이 방에 뿜는 햇빛은 장부(light-core.js sheerRoom) 한 곳, 천을 지난 하늘빛은 통과몫(pass)으로 하늘빛 등에
      renderer.getClearColor(tmpClr);

      scene.environment = null;
      var sunBak = sunLight.intensity; if (areaSkipSun) sunLight.intensity = 0;
      var spBak = ceilSpot.intensity; ceilSpot.intensity = 0;      /* 빛 장부 9b-3: 반사 지도는 방등 빛 판을 빼고 찍음 — 등 밑 밝은 바닥을 방 가운데 한 점이 보면 천장 · 벽이 지나치게 밝아짐(장부 lampLevels가 그 몫을 고른 빛 ρ̄ × 등빛으로) */      /* 빛 장부 9b-2(겹쳐 세기 — 9b2 지시서 표): 면광원을 켠 동안 반사 지도는 곧은 햇빛(바닥 자국 · 벽 자국)을 빼고 찍음 — 자국의 첫 되비침은 바닥 면광원 한 곳. 해 그림자는 위에서 먼저 새로 찍어 둠 */
      if (sharedU.uSheerOptOn) sharedU.uSheerOptOn.value = 0.0;
      var shGlowBak = [], l5List = null;
      if (ctx && ctx.POOL) {      // 503번(4층): 전체 scene.traverse 대신 POOL에서 속지·새는 빛·Layer 5 대상만 직접 수집
        l5List = [];
        for (var pkB in ctx.POOL) {
          var poB = ctx.POOL[pkB]; if (!poB) continue;
          if (poB.sh && poB.sh.material && poB.sh.material.userData && poB.sh.material.userData.pbrU) {
            var shUB = poB.sh.material.userData.pbrU;
            if (shUB.uSheerOptMode && shUB.uSheerOptMode.value > 0.5 && shUB.uBacklit) {
              shGlowBak.push([shUB.uBacklit, shUB.uBacklit.value]); shUB.uBacklit.value = 0.0;
            }
          }
          if (poB.sp) {
            for (var spi = 0; spi < poB.sp.length; spi++) {
              if (poB.sp[spi] && poB.sp[spi].visible) setVis(poB.sp[spi], false);
            }
          }
          if (poB.live) {
            var cand5 = [poB.glRefl, poB.sh, poB.m2, poB.m4, poB.m];
            for (var c5i = 0; c5i < cand5.length; c5i++) {
              var cm5 = cand5[c5i];
              if (!cm5 || !cm5.visible || !cm5.layers || !cm5.layers.test(l5Mask)) continue;
              if (!cm5.geometry || !cm5.geometry.attributes || !cm5.geometry.attributes.position || cm5.geometry.attributes.position.count === 0) continue;
              cm5.updateWorldMatrix(true, false);
              l5List.push(cm5);
            }
          }
        }
      } else {
        scene.traverse(function (o) { var m = o.isMesh ? o.material : null, U = m && !Array.isArray(m) && m.userData ? m.userData.pbrU : null; if (U && U.uSheerOptMode && U.uSheerOptMode.value > 0.5 && U.uBacklit) { shGlowBak.push([U.uBacklit, U.uBacklit.value]); U.uBacklit.value = 0.0; } if (o.isMesh && o.visible && o.userData.redamSpill) setVis(o, false); });
      }
      renderer.shadowMap.needsUpdate = false;
      renderer.toneMapping = THREE.NoToneMapping;
      var niteBak = aoU.uRedamNite.value.x; aoU.uRedamNite.value.x = 0;      /* 빛 장부 밤: 반사 지도는 빛 단계 — 색 빠짐(눈 단계)은 빼고 찍음 */
      var isNite = !!(lastSyncArgs && lastSyncArgs.isNight);
      var hasLit = !!(lastSyncArgs && (lastSyncArgs.onv > 0.02 || lastSyncArgs.covev > 0.02));
      var cubeOutExp = 1, dkN = true;      /* 빛 장부 9b-2(겹쳐 세기 정리 — 9b2 지시서 표): 반사 지도는 방 면이 되비친 빛만 찍음 — 창밖 그림 · 밝은 배경(낮 #e4e7eb)은 찍지 않음. 창으로 드는 하늘 · 땅 빛은 장부 하늘빛 등(light-core.js ledger skyG) 한 곳(전: 여섯 면이 모두 창 쪽을 찍어 창밖 하늘이 반사광으로 또 들어왔음 — 방 불 끈 밤은 472번부터 이미 이렇게) */      /* 빛 장부 밤: 방 불을 끈 밤은 창밖 그림 · 푸른 배경을 반사 지도에 찍지 않음 — 밤하늘 빛은 장부 하늘빛 등 한 곳(창밖 그림은 장부와 단위가 달라 찍으면 두 번 세고, 눈 몫이 곱해지면 방이 하얗게 됨) */
      var bgClear = 0x000000;      // 빛 장부 9b-2: 창 구멍 · 빈 곳은 되비침 0(빛이 나가는 곳) — 옛 434번 낮 배경 #e4e7eb · 밤 #070a10은 걷음

      cubeCam.position.set(0, Math.max(0.5, H * 0.5), 0);
      cubeCam.updateMatrixWorld(true);
      renderer.autoClear = false;
      var one = sameFaces();      // 빛 장부 9a: 6면이 같은 쪽을 보면(지금 판) 한 면만 찍음 — 방 · 창밖 · 층 5 그리기가 6번 → 1번
      if (one && !faceRT) faceRT = new THREE.WebGLRenderTarget(CUBE_RES, CUBE_RES, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: true, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });      // 6면 판(cubeRT)과 같은 크기 · 같은 꼴(반쪽 실수 · 깊이 · 스텐실)
      if (one) bounceOne++;
      for (var f = 0; f < (one ? 1 : 6); f++) {
        var fc = cubeCam.children[f];
        if (one) renderer.setRenderTarget(faceRT); else renderer.setRenderTarget(cubeRT, f);
        renderer.setClearColor(bgClear, 1);
        renderer.clear(true, true, true);
        fc.layers.set(0);
        renderer.render(scene, fc);
        if (outside && hasGlass && !dkN) outside.render(renderer, fc, prevExp, true, cubeOutExp);
        var needL5 = !l5List;      // 503번(4층): Layer 5 메쉬가 시야에 들어오는 면만 Layer 5 렌더(창 없는 면 생략)
        if (l5List && l5List.length) {
          fc.matrixWorldInverse.copy(fc.matrixWorld).invert();
          tmpPV.multiplyMatrices(fc.projectionMatrix, fc.matrixWorldInverse);
          cubeFrustum.setFromProjectionMatrix(tmpPV);
          for (var l5i = 0; l5i < l5List.length; l5i++) {
            if (cubeFrustum.intersectsObject(l5List[l5i])) { needL5 = true; break; }
          }
        }
        if (needL5) {
          fc.layers.set(5);
          renderer.render(scene, fc);
        }
        fc.layers.set(0);
      }
      if (one) copyFaces();      // 빛 장부 9a

      renderer.setRenderTarget(null);
      var nextRT = pmrem.fromCubemap(cubeRT.texture);
      if (envRT) envRT.dispose();
      envRT = nextRT;

      scene.environment = envRT.texture;
      if ('environmentIntensity' in scene) scene.environmentIntensity = lastExp.envInt;
      aoU.uRedamNite.value.x = niteBak; if (sharedU.uSheerOptOn) sharedU.uSheerOptOn.value = prevShOpt; if (prevBack) sharedU.uBackLightCol.value.copy(prevBack); if (prevLum) sharedU.uClothLum.value.copy(prevLum);      // 빛 장부 F: 천 뒷빛 되돌림 · 천 고침: 천 면 휘도 되돌림
      for (var sgi = shGlowBak.length - 1; sgi >= 0; sgi--) shGlowBak[sgi][0].value = shGlowBak[sgi][1];      // 빛 장부 E: 거꾸로 되돌림(한 재질을 두 물체가 쓸 때도 처음 값으로)
      sunLight.intensity = sunBak; ceilSpot.intensity = spBak;      // 빛 장부 9b-2 · 9b-3
      renderer.toneMapping = prevTM;
      renderer.toneMappingExposure = prevExp;
      renderer.setClearColor(tmpClr, prevAlpha);
      renderer.autoClear = prevAC;
      renderer.shadowMap.needsUpdate = prevSm;
      for (var vi = visBak.length - 1; vi >= 0; vi--) visBak[vi][0].visible = visBak[vi][1];
      bounceT = performance.now(); bounceMs = bounceT - bt0;      // 450번
      return true;
    }

    // ─── 427번(문서 #1014 3단계 · 결정 #682 · #684): 오프라인 자립형 경량 GTAO ───
    //  움직임 중 비용 0ms → 멈춘 뒤 200ms 후 1회 베이크 → 260ms 스르르 페이드인 → 정지(재렌더 0회)
    //  스텐실=0(방 불투명 면)에만 곱하기 합성해 창밖 3D 풍경 및 Layer 5 광학 속지 비침범 보장
    var gtao = {
      enabled: readGtaoPref(),
      delayMs: 200,
      fadeMs: 260,
      live: readGtaoLive(), liveMs: 0, liveT: 0, liveBakes: 0, liveBakeMs: 0,      // #284: 움직이는 동안 굽는 간격(0 = 매 장면) · 그때 번짐은 한 번만
      // #275 '옅고 부드럽게'(12-09 사장님 결정 대기 #81) — 427번 처음 값: 0.82 · 0.68 · 0.36 · 1.2 · 1 · 1.35 · 0.018
      strength: 0.5,
      radius: 0.45,      // 그늘이 닿는 거리(m) · 가장 어두울 때 남는 밝기 · 평평한 면 스스로 가림을 막는 여유
      minAo: 0.7,
      blur: 2.4, blurPasses: 2, power: 1.0,      // 번짐 폭(화소) · 번짐 횟수 · 진하기 곡선(클수록 구석만 진하게)
      bias: 0.03,
      ceilY: 2.3, coveK: 0,      // #275: 천장 높이 · 간접등 세기(prepareGTAO가 방에서 받아 둠, 사진도 같이 씀)
      timer: 0,
      needBake: false,
      baked: false,
      alpha: 0,
      fadeT0: 0,
      lastSig: '',
      lastStaticSig: '',
      curtDirty: false,
      bakes: 0,
      lastBakeMs: 0,
      totalBakeMs: 0,
      w: 0, h: 0,
      depthRT: null, aoRT: null, blurRT: null, finalRT: null,
      quadScene: null, quadCam: null, quadMesh: null, quadGeo: null,
      depthMats: null, depthAT: {}, aoMat: null, blurMat: null, compMat: null,      // #275: 깊이 재질은 앞면 · 뒷면 · 양면 셋(+ 구멍 난 재질은 따로)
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
      if (gtao.depthMats) { gtao.depthMats.forEach(function (m) { m.dispose(); }); gtao.depthMats = null; }
      if (gtao.depthSkip) { gtao.depthSkip.dispose(); gtao.depthSkip = null; }
      for (var dk in gtao.depthAT) gtao.depthAT[dk].dispose();
      gtao.depthAT = {};
      if (gtao.aoMat) { gtao.aoMat.dispose(); gtao.aoMat = null; }
      if (gtao.blurMat) { gtao.blurMat.dispose(); gtao.blurMat = null; }
      if (gtao.compMat) { gtao.compMat.dispose(); gtao.compMat = null; }
      gtao.quadScene = gtao.quadCam = gtao.quadMesh = null;
      gtao.w = gtao.h = 0;
      gtao.baked = false; gtao.needBake = false; gtao.alpha = 0; gtao.lastSig = ''; gtao.lastStaticSig = ''; gtao.curtDirty = false;
    }

    function ensureGTAO(targetW, targetH) {
      if (!gtao.quadScene) {
        gtao.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        gtao.quadScene = new THREE.Scene();
        gtao.quadGeo = new THREE.PlaneGeometry(2, 2);
        gtao.depthMats = [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide].map(function (sd) {      // #275: 화면에서 안 그려지는 면(위에서 볼 때 아래만 칠한 천장 등)은 깊이에도 넣지 않음
          return new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, depthTest: true, side: sd });
        });
        gtao.depthSkip = new THREE.MeshBasicMaterial({ visible: false });      // 여러 재질 묶음 중 빼는 칸

        var quadVS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

        // 8방향 × 3스텝 Horizon-based GTAO (min-diff 법선으로 모서리 아티팩트 차단, 원경/창 구멍 1.0)
        // 503번(4층): 원근 역투영 4×4 행렬곱(화소당 29회) + 중복 깊이 읽기(25회)를 수학적 동일 선형 깊이 식(uProjXY/uProjZ)으로 치환
        gtao.aoMat = new THREE.ShaderMaterial({
          uniforms: {
            uDepth: { value: null },
            uInvProj: { value: new THREE.Matrix4() },
            uProjXY: { value: new THREE.Vector4(1, 1, 0, 0) },
            uProjZ: { value: new THREE.Vector3(0, 1, -1) },
            uInvRes: { value: new THREE.Vector2(1 / 512, 1 / 320) },
            uProjScale: { value: 300.0 },
            uRadius: { value: 0.68 },
            uBias: { value: 0.018 },
            uMinAo: { value: 0.36 },
            uPow: { value: 1.35 },
            uCamW: { value: new THREE.Matrix4() },      // #275: 카메라 → 방 자리(천장 높이를 알려고)
            uCeilY: { value: 2.3 },
            uBoxMin: { value: new THREE.Vector3(-9, -9, -9) }, uBoxMax: { value: new THREE.Vector3(9, 9, 9) }, uBoxOn: { value: 0.0 },      // 빛 장부 9b-1: 방 상자(방 모서리 그늘을 방 모양으로)
            uCoveK: { value: 0.0 }
          },
          vertexShader: quadVS,
          fragmentShader: [
            'uniform sampler2D uDepth;',
            'uniform vec4 uProjXY;',
            'uniform vec3 uProjZ;',
            'uniform vec2 uInvRes;',
            'uniform float uProjScale;',
            'uniform float uRadius;',
            'uniform float uBias;',
            'uniform float uMinAo;',
            'uniform float uPow;',
            'uniform mat4 uCamW;',
            'uniform float uCeilY;',
            'uniform float uCoveK;',
            // 빛 장부 9b-1(문서 #1113 한계 5): 방 모서리 그늘은 방 모양(상자)으로 셈 — 화면 깊이 대신 방 자리에서 같은 꼴(8방향 · 3걸음 · 지평선 높이 × 떨어짐)이라 보는 자리가 바뀌어도 그대로(흔들림 없음). 벽 · 바닥 · 천장(상자 면 2.5 cm 안)은 화면 그늘에서 가리는 것으로 안 셈 — 가구 · 커튼 그늘만 화면 기준
            'uniform vec3 uBoxMin;', 'uniform vec3 uBoxMax;', 'uniform float uBoxOn;',
            'bool redamShell(vec3 w) { vec3 a = abs(w - uBoxMin), b = abs(w - uBoxMax); float m = min(min(min(a.x, a.y), a.z), min(min(b.x, b.y), b.z)); return m < 0.025; }',
            'float redamBoxOcc(vec3 P, vec3 N) {', '  vec3 T1 = normalize(abs(N.y) < 0.9 ? cross(N, vec3(0.0, 1.0, 0.0)) : cross(N, vec3(1.0, 0.0, 0.0))), T2 = cross(N, T1);', '  float occ = 0.0;',
            '  for (int i = 0; i < 8; i++) {', '    float a = (float(i) + 0.5) * 0.78539816;', '    vec3 D = cos(a) * T1 + sin(a) * T2, Dn = sign(D) * max(abs(D), vec3(1e-4));',
            '    vec3 r3 = (mix(uBoxMin, uBoxMax, step(0.0, D)) - P) / Dn;', '    float r = max(min(r3.x, min(r3.y, r3.z)), 0.0), mh = 0.0;',
            '    for (int s = 1; s <= 3; s++) {', '      float t = uRadius * (float(s) - 0.35) / 3.0;', '      if (t <= r) continue;',
            '      float fall = 1.0 - t / uRadius;', '      mh = max(mh, clamp((sqrt(t * t - r * r) - uBias) / t, 0.0, 1.0) * fall * (1.25 - 0.25 * fall));', '    }',
            '    occ += mh;', '  }', '  return occ / 8.0;', '}',
            'varying vec2 vUv;',
            'vec3 getVP(vec2 uv, float d) {',
            '  float invW = 1.0 / (d * uProjZ.x + uProjZ.y);',
            '  return vec3((uv * uProjXY.xy + uProjXY.zw) * invW, uProjZ.z * invW);',
            '}',
            'vec3 getVPUv(vec2 uv) { return getVP(uv, texture2D(uDepth, uv).r); }',
            'float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }',
            'void main() {',
            '  float d0 = texture2D(uDepth, vUv).r;',
            '  if (d0 >= 0.99995) { gl_FragColor = vec4(1.0); return; }',
            '  vec3 P = getVP(vUv, d0);',
            '  vec3 Pl = getVPUv(clamp(vUv - vec2(uInvRes.x, 0.0), 0.001, 0.999));',
            '  vec3 Pr = getVPUv(clamp(vUv + vec2(uInvRes.x, 0.0), 0.001, 0.999));',
            '  vec3 Pb = getVPUv(clamp(vUv - vec2(0.0, uInvRes.y), 0.001, 0.999));',
            '  vec3 Pt = getVPUv(clamp(vUv + vec2(0.0, uInvRes.y), 0.001, 0.999));',
            '  vec3 dPx = abs(Pr.z - P.z) < abs(P.z - Pl.z) ? (Pr - P) : (P - Pl);',
            '  vec3 dPy = abs(Pt.z - P.z) < abs(P.z - Pb.z) ? (Pt - P) : (P - Pb);',
            '  vec3 N = normalize(cross(dPx, dPy));',
            '  float pxRad = clamp(uRadius * uProjScale / max(0.35, -P.z), 5.0, 46.0);',
            '  float ang0 = ign(gl_FragCoord.xy) * 6.2831853;',
            '  mat3 camR = mat3(uCamW);',
            '  vec3 WP = (uCamW * vec4(P, 1.0)).xyz;',
            '  float maxD2 = uRadius * uRadius * 1.45;',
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
            '      vec3 S = getVP(suv, sd);',
            '      vec3 diff = S - P;',
            '      float dist2 = dot(diff, diff);',
            '      if (dist2 < 0.0001 || dist2 > maxD2) continue;',
            '      if (uBoxOn > 0.5 && redamShell(WP + camR * diff)) continue;',      // 빛 장부 9b-1: 벽 · 바닥 · 천장은 방 모양 그늘(redamBoxOcc)이 셈
            '      float dist = sqrt(dist2);',
            '      float elev = (dot(diff, N) - uBias) / dist;',
            '      float fall = 1.0 - clamp(dist / uRadius, 0.0, 1.0);',
            '      maxH = max(maxH, clamp(elev, 0.0, 1.0) * fall * (1.25 - 0.25 * fall));',
            '    }',
            '    occ += maxH;',
            '  }',
            '  float oc = occ / 8.0;',
            '  if (uBoxOn > 0.5) { float ob = redamBoxOcc(WP, normalize(camR * N)); oc = oc + ob - oc * ob; }',      // 빛 장부 9b-1: 방 모양 그늘 + 가구 그늘(겹치면 한 번만)
            '  float ao = 1.0 - oc * 1.45;',
            '  ao = clamp(pow(clamp(ao, 0.0, 1.0), uPow), uMinAo, 1.0);',
            // #275: 간접등이 켜지면 천장에서 60 cm 안 띠는 그 빛이 밝히는 곳 — 그늘을 걷음(전에는 간접등 번짐을 그늘이 도로 덮음)
            '  ao = mix(ao, 1.0, uCoveK * smoothstep(uCeilY - 0.6, uCeilY - 0.15, WP.y));',
            '  gl_FragColor = vec4(ao, ao, ao, 1.0);',
            '}'
          ].join('\n'),
          depthTest: false, depthWrite: false, toneMapped: false
        });

        // 깊이 인식 양방향 블러(Bilateral Blur) — 가구·창틀 윤곽 보존 (503번: 선형 깊이 식 uProjZ 치환)
        gtao.blurMat = new THREE.ShaderMaterial({
          uniforms: {
            uTex: { value: null },
            uDepth: { value: null },
            uDir: { value: new THREE.Vector2(1 / 512, 0) },
            uInvProj: { value: new THREE.Matrix4() },
            uProjZ: { value: new THREE.Vector3(0, 1, -1) }
          },
          vertexShader: quadVS,
          fragmentShader: [
            'uniform sampler2D uTex;',
            'uniform sampler2D uDepth;',
            'uniform vec2 uDir;',
            'uniform vec3 uProjZ;',
            'varying vec2 vUv;',
            'float viewZ(float d) { return uProjZ.z / (d * uProjZ.x + uProjZ.y); }',
            'void main() {',
            '  float d0 = texture2D(uDepth, vUv).r;',
            '  if (d0 >= 0.99995) { gl_FragColor = vec4(1.0); return; }',
            '  float z0 = viewZ(d0);',
            '  float c = texture2D(uTex, vUv).r;',
            '  float sum = c * 0.28, wsum = 0.28;',
            '  float wts[3]; wts[0] = 0.22; wts[1] = 0.10; wts[2] = 0.04;',
            '  for (int i = 1; i <= 3; i++) {',
            '    float k = float(i);',
            '    vec2 u1 = clamp(vUv + uDir * k, 0.002, 0.998);',
            '    vec2 u2 = clamp(vUv - uDir * k, 0.002, 0.998);',
            '    float dz1 = abs(viewZ(texture2D(uDepth, u1).r) - z0), dz2 = abs(viewZ(texture2D(uDepth, u2).r) - z0);',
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
      gtao.curtDirty = false;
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

    // #275: 그늘 세기 · 넓이 바꾸기(시험 · 사진 판정용) — 바꾸면 다음 멈춤에 다시 찍음
    function tuneGtao(o) {
      o = o || {};
      ['strength', 'radius', 'minAo', 'bias', 'blur', 'blurPasses', 'power', 'liveMs'].forEach(function (k) { if (o[k] != null && isFinite(+o[k])) gtao[k] = +o[k]; });
      if (o.live != null) gtao.live = !!o.live;      // #284 시험 · 후보용
      gtao.lastSig = ''; gtao.baked = false; gtao.needBake = gtao.enabled;
      onNeedRender();
      return { strength: gtao.strength, radius: gtao.radius, minAo: gtao.minAo, bias: gtao.bias, blur: gtao.blur, blurPasses: gtao.blurPasses, power: gtao.power };
    }

    function isGtaoEnabled() { return gtao.enabled; }
    function getGtaoAlpha() { return gtao.enabled && gtao.baked ? gtao.alpha : 0; }

    function bakeGTAO(ctx, highQuality, fast) {      // #284 fast: 움직이는 중 — 번짐 한 번
      var t0 = performance.now();
      var cam = ctx.cam, GB = 0.08;      // 빛 장부 9b-1(문서 #1113 한계 5): 둘레 8%씩 넓힌 같은 자리 사진기로 깊이 · 그늘을 찍음(그늘 그림 크기는 그대로) — 화면 가장자리 가구 그늘이 화면 밖을 봄
      if (cam.isPerspectiveCamera && !(cam.view && cam.view.enabled)) { var wc = gtao.wide || (gtao.wide = new THREE.PerspectiveCamera()); wc.position.copy(cam.position); wc.quaternion.copy(cam.quaternion); wc.near = cam.near; wc.far = cam.far; wc.aspect = cam.aspect; wc.zoom = cam.zoom; wc.fov = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * (1 + 2 * GB)) * 180 / Math.PI; wc.updateProjectionMatrix(); wc.updateMatrixWorld(true); cam = wc; aoU.uRedamAOS.value = 1 / (1 + 2 * GB); } else aoU.uRedamAOS.value = 1;
      renderer.getDrawingBufferSize(gtao.dbSize);
      var dbW = Math.max(1, ctx.width || gtao.dbSize.x), dbH = Math.max(1, ctx.height || gtao.dbSize.y);
      var scale = highQuality ? 0.55 : (IS_TABLET ? 0.50 : 0.55);
      var maxW = highQuality ? 1500 : 768, maxH = highQuality ? 1000 : 512;
      var aoW = cl(Math.round(dbW * scale), 256, maxW);
      var aoH = cl(Math.round(dbH * scale), 160, maxH);
      ensureGTAO(aoW, aoH);

      // 1) 깊이 전용 패스: 방 불투명 면만(그림자 차단판 · 창 스텐실 판 · 투명/depthWrite=false 판 · UI 선 모두 제외)
      //  #275: 재질을 하나로 덮어쓰지 않고 면마다 원래 앞/뒤 면을 따름 · 503번(4층): 매 장 scene.traverse 대신 평탄 목록 캐시 재사용
      var hid = [], swapped = [];
      function skipMat(m) { return !m || m.visible === false || m.depthWrite === false || m.colorWrite === false || (m.transparent && m.opacity < 0.85); }
      function depthOf(m) {
        if (skipMat(m)) return null;
        if (m.alphaTest > 0 && m.map) {
          var c = gtao.depthAT[m.uuid];
          if (!c) c = gtao.depthAT[m.uuid] = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, depthTest: true });
          c.map = m.map; c.alphaTest = m.alphaTest; c.side = m.side;
          return c;
        }
        return gtao.depthMats[m.side === THREE.BackSide ? 1 : m.side === THREE.DoubleSide ? 2 : 0];
      }
      function resolveDepthMat(m) {
        if (Array.isArray(m)) {
          var arr = m.map(function (x) { return depthOf(x) || gtao.depthSkip; });
          return arr.every(function (x) { return x === gtao.depthSkip; }) ? null : arr;
        }
        return depthOf(m);
      }
      var dSig = ctx.sceneSig || '';
      if (highQuality || gtao.depthDirty !== false || dSig !== gtao.lastDepthSig || !gtao.depthMeshes) {
        var dLines = [], dMeshes = [];
        scene.traverse(function (o) {
          if (o.isLine || o.isPoints || o.isSprite) { dLines.push(o); return; }
          if (o.isMesh) { var om = o.material; dMeshes.push({ o: o, m: om, dm: resolveDepthMat(om) }); }
        });
        gtao.depthLines = dLines; gtao.depthMeshes = dMeshes;
        gtao.depthDirty = false; gtao.lastDepthSig = dSig;
      }
      var dlArr = gtao.depthLines, dmArr = gtao.depthMeshes;
      for (var li = 0; li < dlArr.length; li++) {
        var lo = dlArr[li];
        if (lo.visible) { lo.visible = false; hid.push(lo); }
      }
      for (var mi = 0; mi < dmArr.length; mi++) {
        var ent = dmArr[mi], mo = ent.o;
        if (!mo.visible) continue;
        if (mo.material !== ent.m) { ent.m = mo.material; ent.dm = resolveDepthMat(ent.m); }
        if (!ent.dm) { mo.visible = false; hid.push(mo); }
        else { swapped.push(ent); mo.material = ent.dm; }
      }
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
      scene.overrideMaterial = null;
      cam.layers.set(0);
      renderer.setRenderTarget(gtao.depthRT);
      renderer.clear(true, true, false);
      renderer.render(scene, cam);

      scene.overrideMaterial = prevOvr;
      for (var si = swapped.length - 1; si >= 0; si--) swapped[si].o.material = swapped[si].m;
      for (var i = hid.length - 1; i >= 0; i--) hid[i].visible = true;

      // 2) Horizon GTAO 계산
      gtao.invProj.copy(cam.projectionMatrix).invert();
      var pe = gtao.invProj.elements;
      var projScale = aoH / (2.0 * Math.tan((cam.fov || 28) * Math.PI / 360));
      gtao.aoMat.uniforms.uDepth.value = gtao.depthRT.depthTexture;
      gtao.aoMat.uniforms.uInvProj.value.copy(gtao.invProj);
      gtao.aoMat.uniforms.uProjXY.value.set(2 * pe[0], 2 * pe[5], pe[12] - pe[0], pe[13] - pe[5]);
      gtao.aoMat.uniforms.uProjZ.value.set(2 * pe[11], pe[15] - pe[11], pe[14]);
      gtao.aoMat.uniforms.uInvRes.value.set(1 / aoW, 1 / aoH);
      gtao.aoMat.uniforms.uProjScale.value = projScale;
      gtao.aoMat.uniforms.uRadius.value = gtao.radius;      // #275
      gtao.aoMat.uniforms.uBias.value = gtao.bias;
      gtao.aoMat.uniforms.uMinAo.value = gtao.minAo;
      gtao.aoMat.uniforms.uPow.value = gtao.power;
      gtao.aoMat.uniforms.uCamW.value.copy(cam.matrixWorld);
      gtao.aoMat.uniforms.uCeilY.value = gtao.ceilY;
      gtao.aoMat.uniforms.uCoveK.value = gtao.coveK;
      var bx = gtao.box; gtao.aoMat.uniforms.uBoxOn.value = bx ? 1 : 0; if (bx) { gtao.aoMat.uniforms.uBoxMin.value.set(-bx.w / 2, 0, -bx.d / 2); gtao.aoMat.uniforms.uBoxMax.value.set(bx.w / 2, gtao.ceilY, bx.d / 2); }      // 빛 장부 9b-1: 방 상자(바닥 0 · 천장 ceilY)
      gtao.quadMesh.material = gtao.aoMat;
      renderer.setRenderTarget(gtao.aoRT);
      renderer.render(gtao.quadScene, gtao.quadCam);

      // 3) 깊이 인식 양방향 블러 (가로 + 세로)
      gtao.blurMat.uniforms.uDepth.value = gtao.depthRT.depthTexture;
      gtao.blurMat.uniforms.uInvProj.value.copy(gtao.invProj);
      gtao.blurMat.uniforms.uProjZ.value.set(2 * pe[11], pe[15] - pe[11], pe[14]);
      gtao.quadMesh.material = gtao.blurMat;
      var bSrc = gtao.aoRT;      // #275: 번짐 폭(blur) · 번짐 횟수(blurPasses) — 부드러운 후보용
      for (var bp = 0; bp < (fast ? 1 : Math.max(1, gtao.blurPasses | 0)); bp++) {
        gtao.blurMat.uniforms.uTex.value = bSrc.texture;
        gtao.blurMat.uniforms.uDir.value.set(gtao.blur / aoW, 0);
        renderer.setRenderTarget(gtao.blurRT);
        renderer.render(gtao.quadScene, gtao.quadCam);

        gtao.blurMat.uniforms.uTex.value = gtao.blurRT.texture;
        gtao.blurMat.uniforms.uDir.value.set(0, gtao.blur / aoH);
        renderer.setRenderTarget(gtao.finalRT);
        renderer.render(gtao.quadScene, gtao.quadCam);
        bSrc = gtao.finalRT;
      }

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
      gtao.totalBakeMs = +(gtao.totalBakeMs + gtao.lastBakeMs).toFixed(1);
      aoU.uRedamAO.value = gtao.finalRT.texture; aoU.uRedamAOInv.value.set(1 / dbW, 1 / dbH);      // 빛 장부 D2: 재질이 화면 자리(gl_FragCoord ÷ 그리기 크기)로 읽음
      return gtao.finalRT.texture;
    }

    // frame() 시작부에서 호출 — 움직이면 0ms로 걷고 200ms 뒤 예약, 준비되면 1회 베이크 + 260ms 페이드인 진행
    function prepareGTAO(ctx) {
      var hSig = ctx.sceneSig || '';
      if (gtao.aoHookDirty !== false || hSig !== gtao.lastHookSig) {      // 503번(4층): 씬 구성·재질 변경 시에만 그늘 고리 순회(회전 중 0회)
        scene.traverse(aoHookObj);
        gtao.aoHookDirty = false;
        gtao.lastHookSig = hSig;
      }
      if (!gtao.enabled || ctx.quick) {
        if (gtao.alpha > 0) gtao.alpha = 0;
        return { active: false, fading: false, alpha: 0 };
      }
      var cam = ctx.cam;
      if (ctx.ceilY != null) gtao.ceilY = +ctx.ceilY;      // #275
      gtao.coveK = cl(+ctx.coveK || 0, 0, 1);
      gtao.box = ctx.roomW > 0 && ctx.roomD > 0 ? { w: +ctx.roomW, d: +ctx.roomD } : null;      // 빛 장부 9b-1: 방 모양 구석 그늘
      var sigStatic = [
        gtao.ceilY.toFixed(2), gtao.coveK.toFixed(2),
        cam.position.x.toFixed(3), cam.position.y.toFixed(3), cam.position.z.toFixed(3),
        cam.quaternion.x.toFixed(4), cam.quaternion.y.toFixed(4), cam.quaternion.z.toFixed(4), cam.quaternion.w.toFixed(4),
        (cam.fov || 28).toFixed(2), ctx.w, ctx.h, bounceRebuilds, hSig
      ].join('|');
      var sig = ctx.curtSig ? (sigStatic + '|' + ctx.curtSig) : sigStatic;

      var moving = dragging || !!ctx.moving;
      if (DRAG_OPT && !moving && ctx.curtMoving && gtao.baked && sigStatic === gtao.lastStaticSig) {      // 505번(4층): 커튼 끌기 중 구석 그늘 재굽기 생략(직전 그늘 유지 후 정지 시 1회 마감)
        gtao.curtDirty = true;
        gtao.lastSig = sigStatic + '|curtDirty';
        gtao.alpha = 1.0;
        return { active: true, fading: false, alpha: 1.0 };
      }
      if (gtao.live && (moving || sig !== gtao.lastSig)) {      // #284: 움직이는 동안에도 그늘을 남김 — 이 장면 자리로 다시 굽고 바로 곱함
        var nowL = ctx.now || performance.now();
        gtao.lastStaticSig = sigStatic;
        gtao.lastSig = sig;
        gtao.curtDirty = false;
        if (gtao.timer) { clearTimeout(gtao.timer); gtao.timer = 0; }
        if (!gtao.baked || nowL - gtao.liveT >= gtao.liveMs) {
          var tL = performance.now();
          bakeGTAO(ctx, false, false);      // (450번 · 12-11 사장님 "묘한 깜빡임"): 움직일 때 번짐 한 번 → 멈춘 뒤 0.2초에 번짐 두 번으로 다시 구우며 구석 그늘이 살짝 바뀌던 것을 없앰(번짐 한 번 더는 0.3ms 안쪽)
          gtao.liveT = nowL; gtao.liveBakes++; gtao.liveBakeMs = +(performance.now() - tL).toFixed(1);
        }
        if (!moving) gtao.needBake = false;
        if (moving) scheduleGTAO();      // 멈추고 0.2초 뒤 번짐 두 번으로 한 번 더(같은 자리라 바뀜 거의 없음)
        gtao.alpha = 1.0;
        return { active: true, fading: false, alpha: 1.0 };
      }
      if (moving || sig !== gtao.lastSig) {
        gtao.lastStaticSig = sigStatic;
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
        var keepA = gtao.live && gtao.baked;      // #284: 이미 그늘이 보이는 중이면 다시 구워도 스르르 없이 그대로
        gtao.lastStaticSig = sigStatic;
        gtao.lastSig = sig;
        gtao.curtDirty = false;
        bakeGTAO(ctx, false);
        gtao.fadeT0 = ctx.now || performance.now();
        gtao.alpha = (ctx.calm || keepA) ? 1.0 : 0.02;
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

    // 빛 장부 D2: 1패스(방 불투명) 바로 전에 세기를 정하고, 바로 뒤에 0으로 끔 — 재질이 그리는 동안 퍼진 빛 몫에만 곱함(전: 그린 뒤 스텐실=0 화면 전체에 곱하기 합성 compMat — 이제 쓰지 않음)
    function compositeGTAO(alphaOverride, strengthOverride) {
      var a = alphaOverride != null ? alphaOverride : gtao.alpha;
      aoU.uRedamAOK.value = (!gtao.baked || !gtao.finalRT || a <= 0.002) ? 0 : cl(a * (strengthOverride != null ? strengthOverride : gtao.strength), 0, 1);
    }

    // #275: 더하는 빛 판(천장등 · 간접등 번짐)은 그늘을 곱한 뒤에 그림 — 간접등 빛이 천장 모서리 그늘에 먹히지 않게.
    //  빛 판은 층 0과 6에 함께 있고, 그늘이 켜졌을 때만 1패스에서 감췄다가 곱한 뒤 층 6만 다시 그림(꺼져 있으면 예전과 같음)
    var LATE_LAYER = 6;
    function gtaoLateBegin(mats) {
      var v = [];
      (mats || []).forEach(function (m) { v.push(m ? m.visible : false); if (m) m.visible = false; });
      return { mats: mats || [], v: v };
    }
    function gtaoLateEnd(tok, cam) {
      if (!tok) return;
      var any = false;
      tok.mats.forEach(function (m, i) { if (m) { m.visible = tok.v[i]; if (tok.v[i] && m.opacity > 0.002) any = true; } });
      if (!any) return;
      var prevAC = renderer.autoClear;
      renderer.autoClear = false;
      cam.layers.set(LATE_LAYER);
      renderer.render(scene, cam);
      cam.layers.set(0);
      renderer.autoClear = prevAC;
    }
    // 그늘이 바닥 가짜 그림자를 얼마나 대신하나 — 그늘이 좁으면(식탁 밑까지 못 닿으면) 가짜 그림자를 그만큼 남김
    function gtaoShadowSwap() { return cl((gtao.radius - 0.45) / 0.23, 0, 1); }      // 0.68(옛 넓이)이면 예전처럼 1, 0.45 아래면 0

    function setDragging(flag, onRelease) {
      var was = dragging;
      dragging = !!flag;
      if (dragging && !gtao.live) cancelGTAO();      // #284: 살아 있는 그늘이면 끌기 시작해도 걷지 않음
      if (was && !dragging) {
        if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
        scheduleGTAO();
        if (bounceDirty || shadowDirty) {
          if (onRelease) onRelease();
        }
      }
    }

    function getExposure() {
      return { roomExp: lastExp.roomExp, outExp: lastExp.outExp, envInt: lastExp.envInt, nightW: lastExp.nightW || 0 };      // 밤 고침: nightW — 방 불 끈 밤 어둠에 맞춘 정도(room3d.js 속지 뒤 그림 판)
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
          if (ctx.onShadowAtten) ctx.onShadowAtten(gtaoShadowSwap());      // #275: 그늘 넓이만큼만 가짜 그림자를 줄임
        }

        // 4) 4패스 정식 합성 (ACESFilmic 톤매핑 + sRGB + 하드웨어 MSAA + 스텐실 그대로 적용)
        var expCfg = getExposure();
        renderer.toneMappingExposure = expCfg.roomExp;
        renderer.setRenderTarget(null);
        renderer.autoClear = false;
        renderer.setClearColor(0x000000, 0);
        renderer.clear(true, true, true);
        cam.layers.set(0);
        var lateTok = photoGtao ? gtaoLateBegin(ctx.lateMats) : null;      // #275
        compositeGTAO(photoGtao ? 1.0 : 0); renderer.render(scene, cam); compositeGTAO(0);      // 빛 장부 D2: 구석 그늘은 재질 안에서(퍼진 빛 몫에만)
        if (photoGtao) gtaoLateEnd(lateTok, cam);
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

    function resetSession() {      // 502번(4층): 방 닫기·전환 시 셰이더·고정 RT·PMREM은 유지하고 세션 상태·타이머·임시 자원만 초기화(재컴파일·누수 0)
      if (gtao.timer) { clearTimeout(gtao.timer); gtao.timer = 0; }
      if (bounceLater) { clearTimeout(bounceLater); bounceLater = 0; }
      for (var dk in gtao.depthAT) gtao.depthAT[dk].dispose();
      gtao.depthAT = {};
      gtao.baked = false; gtao.needBake = false; gtao.alpha = 0; gtao.lastSig = ''; gtao.lastStaticSig = ''; gtao.curtDirty = false;
      gtao.depthLines = null; gtao.depthMeshes = null; gtao.depthDirty = true; gtao.aoHookDirty = true; gtao.lastDepthSig = ''; gtao.lastHookSig = '';
      bounceFurDirty = true; bounceFurLines = null;
      if (aoU && aoU.uRedamAOK) aoU.uRedamAOK.value = 0;
      if (envRT) { envRT.dispose(); envRT = null; scene.environment = null; }
      if (staticEnvRT) { staticEnvRT.dispose(); staticEnvRT = null; staticEnvKey = ''; }
      bounceDirty = true;
      bounceT = 0;
      lastLightSig = '';
      dragging = false;
      shadowDirty = false;
      lastSyncArgs = null;
    }

    function disposeAll() {
      disposeGTAOResources();
      gtao.depthLines = null; gtao.depthMeshes = null; gtao.depthDirty = true; gtao.aoHookDirty = true; gtao.lastDepthSig = ''; gtao.lastHookSig = ''; gtao.lastStaticSig = ''; gtao.curtDirty = false;
      bounceFurDirty = true; bounceFurLines = null;
      if (envRT) { envRT.dispose(); envRT = null; scene.environment = null; }
      if (staticEnvRT) { staticEnvRT.dispose(); staticEnvRT = null; staticEnvKey = ''; }
      if (staticCubeRT) { staticCubeRT.dispose(); staticCubeRT = null; }
      if (radA) { radA.dispose(); }
      if (cubeRT) { cubeRT.dispose(); cubeRT = null; }
      if (pmrem) { pmrem.dispose(); pmrem = null; }
      cubeCam = null;
      if (faceRT) { faceRT.dispose(); faceRT = null; } if (faceCp) { faceCp.geo.dispose(); faceCp.mat.dispose(); faceCp = null; } if (bounceLater) { clearTimeout(bounceLater); bounceLater = 0; }      // 빛 장부 9a
      bounceDirty = true;
      lastLightSig = '';
      dragging = false;
      shadowDirty = false;
      lastSyncArgs = null;
    }

    return {
      shadowRes: shadowRes,
      syncLights: syncLights, getLedger: function () { return lastLedger; },      // 빛 장부 A: 마지막 빛 장부(시험 도구 · 눈 맞춤 확인용)
      markBounceDirty: markBounceDirty,
      markSceneDirty: markSceneDirty,      // 503번(4층): 씬 목록 캐시 무효화
      markShadowDirty: markShadowDirty,
      updateBounceEnv: updateBounceEnv,
      setDragging: setDragging,
      getExposure: getExposure,
      setGtaoEnabled: setGtaoEnabled,
      tuneGtao: tuneGtao,
      isGtaoEnabled: isGtaoEnabled,
      getGtaoAlpha: getGtaoAlpha,
      prepareGTAO: prepareGTAO,
      bakeGTAO: bakeGTAO,
      compositeGTAO: compositeGTAO,
      gtaoLateBegin: gtaoLateBegin,
      gtaoLateEnd: gtaoLateEnd,
      gtaoShadowSwap: gtaoShadowSwap,
      captureHighResPhoto: captureHighResPhoto,
      disposeGTAOResources: disposeGTAOResources,
      resetSession: resetSession,      // 502번(4층): 방 닫기·전환 시 셰이더·고정 RT 재사용
      disposeAll: disposeAll,
      stats: function () {
        return {
          mode: radA ? 'radiosity_a' : 'cube_pmrem',
          bakeA: !!radA,
          dragOpt: DRAG_OPT,
          areaOpt: AREA_OPT,
          sheerVtx: SHEER_VTX,
          radStats: radA ? radA.stats() : null,
          cubeRes: CUBE_RES,
          shadowRes: shadowRes,
          bounceRebuilds: bounceRebuilds, bounceOne: bounceOne,      // 빛 장부 9a: 그중 한 면만 찍어 옮긴 횟수
          shadowMarks: shadowMarks,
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
          gtaoTotalBakeMs: gtao.totalBakeMs,
          gtaoLive: gtao.live, gtaoLiveBakes: gtao.liveBakes, gtaoLiveBakeMs: gtao.liveBakeMs,      // #284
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
