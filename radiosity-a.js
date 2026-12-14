(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['radiosity-a.js']='20261538';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// radiosity-a.js — 505번(4층): 방 크기·창문·벽/바닥 색 변화에 0.01~0.02초 만에 즉석 반응하는 2차 반사광(라디오시티) 굽기 엔진
//  - 6면(창벽·오른벽·앞벽·왼벽·바닥·천장)을 G×G 패치로 나누어 형상계수를 계산하고,
//    3가지 기저(창문 퍼짐 · 햇빛 바닥 튕김 · 천장등 튕김)를 3×2 아틀라스 텍스처로 1회 구운 뒤,
//    커튼 여닫기 · 원단 교체 · 시간 변경 시에는 GPU 텍스처 재업로드 없이 유니폼 가중치(uRadW0~2)만 0.01ms 갱신한다.
(function (global) {
  'use strict';

  var G = 10; // 한 면당 격자 10×10 = 100패치, 전체 6면 = 600패치 (아틀라스 30×20)
  var N_FACE = 6;
  var N_PATCH = N_FACE * G * G;
  var PI = Math.PI;

  function cl(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  // sRGB hex → 선형 RGB [r, g, b]
  function hexToLin(hex) {
    var s = String(hex || '#EEEAE4').replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    var n = parseInt(s, 16);
    if (!isFinite(n)) n = 0xeeeae4;
    var out = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    for (var i = 0; i < 3; i++) {
      var c = out[i];
      out[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }
    return out;
  }

  // IEEE-754 float32 → uint16 half-float (WebGL2 HalfFloatType LinearFilter 호환)
  var _f32 = new Float32Array(1);
  var _u32 = new Uint32Array(_f32.buffer);
  function floatToHalf(val) {
    _f32[0] = val;
    var x = _u32[0];
    var bits = (x >> 16) & 0x8000;
    var m = (x >> 12) & 0x07ff;
    var e = (x >> 23) & 0xff;
    if (e < 103) return bits;
    if (e > 142) {
      bits |= 0x7c00;
      bits |= ((e === 255 ? 0 : 1) && (x & 0x007fffff));
      return bits;
    }
    if (e < 113) {
      m |= 0x0800;
      bits |= (m >> (114 - e)) + ((m >> (113 - e)) & 1);
      return bits;
    }
    bits |= ((e - 112) << 10) | (m >> 1);
    bits += m & 1;
    return bits;
  }

  // 두 축정렬 직사각형의 겹침 넓이 비율 (패치 [ax0,ax1]×[ay0,ay1] 안에 창 [bx0,bx1]×[by0,by1]가 차지하는 몫)
  function rectOverlapFrac(ax0, ax1, ay0, ay1, bx0, bx1, by0, by1) {
    var ox = Math.max(0, Math.min(ax1, bx1) - Math.max(ax0, bx0));
    var oy = Math.max(0, Math.min(ay1, by1) - Math.max(ay0, by0));
    var area = (ax1 - ax0) * (ay1 - ay0);
    return area > 1e-8 ? cl((ox * oy) / area, 0, 1) : 0;
  }

  // 바닥 햇빛 자국 평행사변형 (c, a, b) 내부 판정용 2D(x, z) 점 포함 검사
  function pointInQuadXZ(px, pz, c, a, b) {
    // p - c = u*a + v*b (2D XZ)
    var dx = px - c[0], dz = pz - c[2];
    var ax = a[0], az = a[2], bx = b[0], bz = b[2];
    var det = ax * bz - az * bx;
    if (Math.abs(det) < 1e-7) return false;
    var u = (dx * bz - dz * bx) / det;
    var v = (ax * dz - az * dx) / det;
    return u >= -0.05 && u <= 1.05 && v >= -0.05 && v <= 1.05;
  }

  function create(THREE) {
    var toHalf = (THREE.DataUtils && THREE.DataUtils.toHalfFloat) ? THREE.DataUtils.toHalfFloat : floatToHalf;

    // 600개 패치의 기하 배열 (재할당 없이 재사용)
    var px = new Float32Array(N_PATCH);
    var py = new Float32Array(N_PATCH);
    var pz = new Float32Array(N_PATCH);
    var nx = new Float32Array(N_PATCH);
    var ny = new Float32Array(N_PATCH);
    var nz = new Float32Array(N_PATCH);
    var area = new Float32Array(N_PATCH);
    var sqrtArea = new Float32Array(N_PATCH);
    var winFrac = new Float32Array(N_PATCH);
    var opaqueFrac = new Float32Array(N_PATCH);
    var rhoR = new Float32Array(N_PATCH);
    var rhoG = new Float32Array(N_PATCH);
    var rhoB = new Float32Array(N_PATCH);

    // 대칭 형상계수 행렬: 서로 다른 면 쌍 (fi < fj)만 저장해 계산량과 메모리 절감
    var GG = G * G;
    var N_FACE_PAIR = (N_FACE * (N_FACE - 1)) >> 1;
    var triF = new Float32Array(N_FACE_PAIR * GG * GG);

    // 3개 기저 패치 조도 버퍼 [R, G, B]
    var b0R = new Float32Array(N_PATCH), b0G = new Float32Array(N_PATCH), b0B = new Float32Array(N_PATCH);
    var b1R = new Float32Array(N_PATCH), b1G = new Float32Array(N_PATCH), b1B = new Float32Array(N_PATCH);
    var b2R = new Float32Array(N_PATCH), b2G = new Float32Array(N_PATCH), b2B = new Float32Array(N_PATCH);

    // 작업용 임시 버퍼
    var e1R = new Float32Array(N_PATCH), e1G = new Float32Array(N_PATCH), e1B = new Float32Array(N_PATCH);
    var e2R = new Float32Array(N_PATCH), e2G = new Float32Array(N_PATCH), e2B = new Float32Array(N_PATCH);
    var e3R = new Float32Array(N_PATCH), e3G = new Float32Array(N_PATCH), e3B = new Float32Array(N_PATCH);
    var radR = new Float32Array(N_PATCH), radG = new Float32Array(N_PATCH), radB = new Float32Array(N_PATCH);

    var AT_W = G * 3, AT_H = G * 2;
    function mkAtlasTex() {
      var data = new Uint16Array(AT_W * AT_H * 4);
      var t = new THREE.DataTexture(data, AT_W, AT_H, THREE.RGBAFormat, THREE.HalfFloatType);
      t.colorSpace = THREE.NoColorSpace; // 선형 물리 값
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.generateMipmaps = false;
      t.needsUpdate = true;
      return { tex: t, data: data };
    }

    var at0 = mkAtlasTex(); // winDif
    var at1 = mkAtlasTex(); // sunBounce
    var at2 = mkAtlasTex(); // lampBounce

    var uniforms = {
      uRadTex0: { value: at0.tex },
      uRadTex1: { value: at1.tex },
      uRadTex2: { value: at2.tex },
      uRadW0: { value: new THREE.Vector3(0, 0, 0) },
      uRadW1: { value: new THREE.Vector3(0, 0, 0) },
      uRadW2: { value: new THREE.Vector3(0, 0, 0) },
      uRadHalf: { value: new THREE.Vector3(2.1, 2.4, 1.8) }, // (W/2, H, D/2)
      uRadGrid: { value: G }
    };

    var stats = {
      gridRes: G,
      patchCount: N_PATCH,
      bakeCount: 0,
      geomBakeCount: 0,
      lastBakeMs: 0,
      totalBakeMs: 0,
      lastBoxSig: '',
      lastWinSig: '',
      lastFullSig: ''
    };

    function buildBoxGeometry(W, D, H) {
      var faceNormals = [
        [0, 0, 1],   // 0: 창벽 (-D/2)
        [-1, 0, 0],  // 1: 오른벽 (+W/2)
        [0, 0, -1],  // 2: 앞벽 (+D/2)
        [1, 0, 0],   // 3: 왼벽 (-W/2)
        [0, 1, 0],   // 4: 바닥 (y=0)
        [0, -1, 0]   // 5: 천장 (y=H)
      ];
      var idx = 0;
      for (var f = 0; f < N_FACE; f++) {
        var fn = faceNormals[f];
        var fLenU = (f === 1 || f === 3) ? D : W;
        var fLenV = (f < 4) ? H : D;
        var pArea = (fLenU / G) * (fLenV / G);
        var sArea = Math.sqrt(pArea);
        for (var iy = 0; iy < G; iy++) {
          var vc = (iy + 0.5) / G;
          for (var ix = 0; ix < G; ix++) {
            var uc = (ix + 0.5) / G;
            var x = 0, y = 0, z = 0;
            if (f === 0) { x = (uc - 0.5) * W; y = vc * H; z = -D * 0.5; }
            else if (f === 1) { x = W * 0.5; y = vc * H; z = (uc - 0.5) * D; }
            else if (f === 2) { x = -(uc - 0.5) * W; y = vc * H; z = D * 0.5; }
            else if (f === 3) { x = -W * 0.5; y = vc * H; z = -(uc - 0.5) * D; }
            else if (f === 4) { x = (uc - 0.5) * W; y = 0; z = (vc - 0.5) * D; }
            else { x = (uc - 0.5) * W; y = H; z = (vc - 0.5) * D; }

            px[idx] = x; py[idx] = y; pz[idx] = z;
            nx[idx] = fn[0]; ny[idx] = fn[1]; nz[idx] = fn[2];
            area[idx] = pArea;
            sqrtArea[idx] = sArea;
            idx++;
          }
        }
      }

      // 대칭 형상계수 계산 (서로 다른 면 쌍 fi < fj만 계산)
      var k = 0;
      for (var fi = 0; fi < N_FACE; fi++) {
        var iStart = fi * GG, iEnd = iStart + GG;
        for (var fj = fi + 1; fj < N_FACE; fj++) {
          var jStart = fj * GG, jEnd = jStart + GG;
          for (var i = iStart; i < iEnd; i++) {
            var xi = px[i], yi = py[i], zi = pz[i];
            var nxi = nx[i], nyi = ny[i], nzi = nz[i];
            var sai = sqrtArea[i];
            for (var j = jStart; j < jEnd; j++) {
              var dx = px[j] - xi, dy = py[j] - yi, dz = pz[j] - zi;
              var r2 = dx * dx + dy * dy + dz * dz;
              if (r2 < 1e-6) { triF[k++] = 0; continue; }
              var invR = 1 / Math.sqrt(r2);
              var ci = (nxi * dx + nyi * dy + nzi * dz) * invR;
              if (ci <= 0.001) { triF[k++] = 0; continue; }
              var cj = -(nx[j] * dx + ny[j] * dy + nz[j] * dz) * invR;
              if (cj <= 0.001) { triF[k++] = 0; continue; }
              var denom = PI * r2 + sai * sqrtArea[j] * 0.65;
              triF[k++] = (ci * cj) / denom;
            }
          }
        }
      }
      stats.geomBakeCount++;
    }

    function updateWindowFracs(W, D, H, wins) {
      var idx = 0;
      for (var f = 0; f < N_FACE; f++) {
        var fLenU = (f === 1 || f === 3) ? D : W;
        var hasWinFace = f < 4 && wins && wins.length;
        for (var iy = 0; iy < G; iy++) {
          var py0 = (iy / G) * H, py1 = ((iy + 1) / G) * H;
          for (var ix = 0; ix < G; ix++) {
            var wf = 0;
            if (hasWinFace) {
              var px0 = (ix / G - 0.5) * fLenU, px1 = ((ix + 1) / G - 0.5) * fLenU;
              for (var wi = 0; wi < wins.length; wi++) {
                var w = wins[wi];
                if (w.wall !== f) continue;
                wf = Math.max(wf, rectOverlapFrac(px0, px1, py0, py1, w.x - w.w * 0.5, w.x + w.w * 0.5, w.sill, w.top));
              }
            }
            winFrac[idx] = wf;
            opaqueFrac[idx] = 1 - wf;
            idx++;
          }
        }
      }
    }

    // 1회 튕김 전파: srcRad -> dstIrr (dst[i] = sum_j srcRad[j] * F_{i->j})
    function gatherBounce(srcR, srcG, srcB, dstR, dstG, dstB) {
      dstR.fill(0); dstG.fill(0); dstB.fill(0);
      var k = 0;
      for (var fi = 0; fi < N_FACE; fi++) {
        var iStart = fi * GG, iEnd = iStart + GG;
        for (var fj = fi + 1; fj < N_FACE; fj++) {
          var jStart = fj * GG, jEnd = jStart + GG;
          for (var i = iStart; i < iEnd; i++) {
            var ai = area[i];
            var sRi = srcR[i] * ai, sGi = srcG[i] * ai, sBi = srcB[i] * ai;
            var accR = 0, accG = 0, accB = 0;
            for (var j = jStart; j < jEnd; j++) {
              var fs = triF[k++];
              if (fs <= 0) continue;
              var aj = area[j];
              var fij = fs * aj;
              accR += srcR[j] * fij;
              accG += srcG[j] * fij;
              accB += srcB[j] * fij;
              dstR[j] += sRi * fs;
              dstG[j] += sGi * fs;
              dstB[j] += sBi * fs;
            }
            dstR[i] += accR;
            dstG[i] += accG;
            dstB[i] += accB;
          }
        }
      }
    }

    // 다중 반사 풀기 & 면적 가중 평균 휘도 = 1.0 정규화
    function solveAndNormalize(directWeight, outR, outG, outB, hasDirectIrr) {
      // hasDirectIrr=true면 e1에 이미 1차 직사 조도가 들어 있음 (예: 천장등)
      // false면 rad에 초기 방출휘도가 들어 있음 (예: 창문·바닥 자국)
      if (!hasDirectIrr) {
        gatherBounce(radR, radG, radB, e1R, e1G, e1B);
      }
      // 1차 반사 후 방출
      for (var i = 0; i < N_PATCH; i++) {
        radR[i] = rhoR[i] * e1R[i];
        radG[i] = rhoG[i] * e1G[i];
        radB[i] = rhoB[i] * e1B[i];
      }
      // 2차 반사 조도
      gatherBounce(radR, radG, radB, e2R, e2G, e2B);
      // 2차 반사 후 방출
      for (i = 0; i < N_PATCH; i++) {
        radR[i] = rhoR[i] * e2R[i];
        radG[i] = rhoG[i] * e2G[i];
        radB[i] = rhoB[i] * e2B[i];
      }
      // 3차 반사 조도
      gatherBounce(radR, radG, radB, e3R, e3G, e3B);

      var sumL = 0, sumA = 0;
      for (i = 0; i < N_PATCH; i++) {
        var r = directWeight * e1R[i] + e2R[i] + e3R[i];
        var g = directWeight * e1G[i] + e2G[i] + e3G[i];
        var b = directWeight * e1B[i] + e2B[i] + e3B[i];
        outR[i] = r; outG[i] = g; outB[i] = b;
        var op = opaqueFrac[i];
        if (op > 0.01) {
          var w = area[i] * op;
          var lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          sumL += lum * w;
          sumA += w;
        }
      }
      var meanL = sumA > 0 ? sumL / sumA : 1;
      var inv = meanL > 1e-6 ? 1 / meanL : 1;
      for (i = 0; i < N_PATCH; i++) {
        outR[i] *= inv;
        outG[i] *= inv;
        outB[i] *= inv;
      }
    }

    function uploadAtlas(at, rArr, gArr, bArr) {
      var d = at.data;
      for (var f = 0; f < N_FACE; f++) {
        var col = f % 3, row = (f / 3) | 0;
        var ox = col * G, oy = row * G;
        var base = f * G * G;
        for (var iy = 0; iy < G; iy++) {
          for (var ix = 0; ix < G; ix++) {
            var pIdx = base + iy * G + ix;
            var tx = ox + ix, ty = oy + iy;
            var di = (ty * AT_W + tx) * 4;
            d[di] = toHalf(cl(rArr[pIdx], 0, 12));
            d[di + 1] = toHalf(cl(gArr[pIdx], 0, 12));
            d[di + 2] = toHalf(cl(bArr[pIdx], 0, 12));
            d[di + 3] = 0x3c00; // 1.0
          }
        }
      }
      at.tex.needsUpdate = true;
    }

    function bake(cfg) {
      cfg = cfg || {};
      var W = Math.max(1.2, +cfg.W || 4.2);
      var D = Math.max(1.2, +cfg.D || 3.6);
      var H = Math.max(1.8, +cfg.H || 2.4);
      var wins = cfg.wins || [];
      var wHex = cfg.wallHex || '#EEEAE4';
      var fHex = cfg.floorHex || '#C4A47C';
      var cHex = cfg.ceilHex || wHex;

      var wSig = wins.map(function (w) {
        return w.wall + ':' + (+w.x || 0).toFixed(2) + ',' + (+w.w || 0).toFixed(2) + ',' + (+w.sill || 0).toFixed(2) + ',' + (+w.top || 0).toFixed(2);
      }).join(';');
      var boxSig = [W.toFixed(2), D.toFixed(2), H.toFixed(2)].join('|');
      var winSig = boxSig + '|' + wSig;

      var pList = (cfg.areaGeo && cfg.areaGeo.list) ? cfg.areaGeo.list.filter(function (q) { return q && q.k === 'p'; }) : [];
      var pSig = pList.map(function (q) {
        return q.c[0].toFixed(2) + ',' + q.c[2].toFixed(2) + ',' + q.a[0].toFixed(2) + ',' + q.b[2].toFixed(2);
      }).join(';');
      var fullSig = [winSig, wHex, fHex, cHex, pSig].join('|');

      uniforms.uRadHalf.value.set(W * 0.5, H, D * 0.5);
      if (fullSig === stats.lastFullSig && stats.bakeCount > 0) return false;

      var t0 = performance.now();
      if (boxSig !== stats.lastBoxSig) {
        buildBoxGeometry(W, D, H);
        stats.lastBoxSig = boxSig;
        stats.lastWinSig = '';
      }
      if (winSig !== stats.lastWinSig) {
        updateWindowFracs(W, D, H, wins);
        stats.lastWinSig = winSig;
      }

      // 각 패치 표면 반사율 갱신
      var wLin = hexToLin(wHex), fLin = hexToLin(fHex), cLin = hexToLin(cHex);
      for (var i = 0; i < N_PATCH; i++) {
        var f = (i / (G * G)) | 0;
        var op = opaqueFrac[i];
        var col = f < 4 ? wLin : f === 4 ? fLin : cLin;
        rhoR[i] = col[0] * op;
        rhoG[i] = col[1] * op;
        rhoB[i] = col[2] * op;
      }

      // ── 기저 0: 창문 퍼짐 (하늘빛 · 커튼 통과 퍼진 빛) ──
      var hasWin = false;
      radR.fill(0); radG.fill(0); radB.fill(0);
      for (i = 0; i < N_PATCH; i++) {
        if (winFrac[i] > 0.01) {
          radR[i] = radG[i] = radB[i] = winFrac[i];
          hasWin = true;
        }
      }
      if (!hasWin) {
        for (i = 0; i < N_PATCH; i++) { radR[i] = radG[i] = radB[i] = 1; }
      }
      solveAndNormalize(0.28, b0R, b0G, b0B, false);

      // ── 기저 1: 바닥 햇빛 자국 튕김 ──
      var hasSunPatch = false;
      radR.fill(0); radG.fill(0); radB.fill(0);
      var fStart = 4 * G * G, fEnd = 5 * G * G;
      if (pList.length > 0) {
        for (i = fStart; i < fEnd; i++) {
          for (var pi = 0; pi < pList.length; pi++) {
            var q = pList[pi];
            if (pointInQuadXZ(px[i], pz[i], q.c, q.a, q.b)) {
              radR[i] = fLin[0]; radG[i] = fLin[1]; radB[i] = fLin[2];
              hasSunPatch = true;
              break;
            }
          }
        }
      }
      if (!hasSunPatch) {
        // 해가 안 드는 순간에도 창 앞 바닥 대표 영역으로 기저 1 준비
        for (i = fStart; i < fEnd; i++) {
          if (pz[i] < 0) { radR[i] = fLin[0]; radG[i] = fLin[1]; radB[i] = fLin[2]; }
        }
      }
      solveAndNormalize(0.18, b1R, b1G, b1B, false);

      // ── 기저 2: 천장등 튕김 ──
      var lx = 0, ly = H - 0.05, lz = 0;
      for (i = 0; i < N_PATCH; i++) {
        var f2 = (i / (G * G)) | 0;
        if (f2 === 5) { e1R[i] = e1G[i] = e1B[i] = 0.02; continue; }
        var dx = lx - px[i], dy = ly - py[i], dz = lz - pz[i];
        var r2 = dx * dx + dy * dy + dz * dz;
        var invR = 1 / Math.sqrt(Math.max(1e-4, r2));
        var cosPatch = Math.max(0, (nx[i] * dx + ny[i] * dy + nz[i] * dz) * invR);
        var cosDown = Math.max(0.15, -dy * invR);
        var val = (cosPatch * cosDown) / (PI * r2 + 0.5);
        e1R[i] = e1G[i] = e1B[i] = val;
      }
      solveAndNormalize(0.22, b2R, b2G, b2B, true);

      uploadAtlas(at0, b0R, b0G, b0B);
      uploadAtlas(at1, b1R, b1G, b1B);
      uploadAtlas(at2, b2R, b2G, b2B);

      stats.lastFullSig = fullSig;
      stats.bakeCount++;
      stats.lastBakeMs = +(performance.now() - t0).toFixed(2);
      stats.totalBakeMs = +(stats.totalBakeMs + stats.lastBakeMs).toFixed(2);
      return true;
    }

    function updateWeights(w0, w1, w2) {
      uniforms.uRadW0.value.set(w0[0], w0[1], w0[2]);
      uniforms.uRadW1.value.set(w1[0], w1[1], w1[2]);
      uniforms.uRadW2.value.set(w2[0], w2[1], w2[2]);
    }

    function dispose() {
      at0.tex.dispose();
      at1.tex.dispose();
      at2.tex.dispose();
    }

    return {
      uniforms: uniforms,
      bake: bake,
      updateWeights: updateWeights,
      dispose: dispose,
      stats: function () {
        return {
          gridRes: stats.gridRes,
          patchCount: stats.patchCount,
          bakeCount: stats.bakeCount,
          geomBakeCount: stats.geomBakeCount,
          lastBakeMs: stats.lastBakeMs,
          totalBakeMs: stats.totalBakeMs
        };
      }
    };
  }

  global.RedamRadiosityA = {
    create: create
  };
})(typeof window !== 'undefined' ? window : globalThis);
