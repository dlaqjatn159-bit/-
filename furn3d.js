(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['furn3d.js']='20261532';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// furn3d.js — 입체 방 고도화 2·4단계(409번 · 411번 · 결정 #670): 전체 15종(41개 모양) 3D 가구·가전 정밀 조형 + 실시간 3D 구석 그림자(AO) + 5종 공용 PBR 재질
//  좌표계(room3d.js와 동일): X = 폭(-w/2..+w/2), Y = 높이(바닥 0..+h), Z = 앞뒤(등/벽쪽 -d/2, 앞/사람쪽 +d/2), 단위 m
(function (global) {
  'use strict';

  var TEX_CACHE = null;
  var TEX_LOADER = null;
  var SUPPORTED = {
    sofa: [0, 1, 2, 3],
    bed: [0, 1, 2],
    ctable: [0, 1, 2],
    cab: [0, 1, 2, 3, 4],
    table: [0, 1, 2],
    chair: [0, 1, 2],
    desk: [0, 1, 2],
    display: [0, 1, 2],
    sink: [0, 1],
    aircon: [0, 1, 2],
    tv: [0, 1, 2],
    purifier: [0, 1],
    fridge: [0, 1, 2],
    styler: [0, 1],
    stand: [0, 1]
  };
  var APPLIANCE = { aircon: 1, tv: 1, purifier: 1, fridge: 1, styler: 1 };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function supports(it, shIdx) {
    if (!it || !it.type) return false;
    var list = SUPPORTED[it.type];
    return !!list && list.indexOf(shIdx) >= 0;
  }

  function texKind(it, shIdx, slot) {
    var tp = it.type;
    if (slot === 'screen' || slot === 'mirror' || slot === 'vent' || slot === 'led') return null;      // 411번: 화면·거울·토출구·LED는 매끈한 표면 유지
    if (slot === 'leg' || slot === 'trim' || slot === 'grill') {
      if (tp === 'chair' && shIdx !== 2) return 'wood';
      if (tp === 'sofa' && shIdx === 3) return 'wood';
      if (tp === 'table' && shIdx === 2) return 'wood';
      return 'metal';
    }
    if (slot === 'soft' || slot === 'linen' || slot === 'shade') return 'fabric';
    if (tp === 'sofa') return 'fabric';
    if (tp === 'ctable') return shIdx === 0 ? 'ceramic' : 'wood';
    if (tp === 'table') return shIdx === 2 ? 'wood' : 'ceramic';
    if (tp === 'sink') return 'ceramic';
    if (APPLIANCE[tp]) return tp === 'fridge' || tp === 'styler' ? 'metal' : 'ceramic';
    return 'wood';
  }

  function getTex(THREE, renderer, kind, onLoad) {
    if (!TEX_CACHE) TEX_CACHE = {};
    if (TEX_CACHE[kind]) return TEX_CACHE[kind];
    if (!TEX_LOADER) TEX_LOADER = new THREE.TextureLoader();
    var aniso = renderer && renderer.capabilities ? Math.min(4, renderer.capabilities.getMaxAnisotropy()) : 2;
    var mk = function (u) {
      var tx = TEX_LOADER.load(u, function () { if (onLoad) onLoad(); });
      tx.colorSpace = THREE.NoColorSpace;
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      tx.anisotropy = aniso;
      return tx;
    };
    return (TEX_CACHE[kind] = {
      n: mk('photos/texture/furn_' + kind + '_n.webp'),
      r: mk('photos/texture/furn_' + kind + '_r.webp')
    });
  }

  // ───── 월드 미터 단위 박스 프로젝션 UV (모든 가구 결 크기 1:1 균일) ─────
  function applyBoxUV(geo, scale) {
    var s = scale || 2.2;
    var pos = geo.attributes.position, nrm = geo.attributes.normal;
    if (!pos) return geo;
    if (!nrm) { geo.computeVertexNormals(); nrm = geo.attributes.normal; }
    var uvs = new Float32Array(pos.count * 2);
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      var ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)), az = Math.abs(nrm.getZ(i));
      if (ay >= ax && ay >= az) { uvs[i * 2] = x * s; uvs[i * 2 + 1] = z * s; }
      else if (ax >= az) { uvs[i * 2] = z * s; uvs[i * 2 + 1] = y * s; }
      else { uvs[i * 2] = x * s; uvs[i * 2 + 1] = y * s; }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return geo;
  }

  // 436번: 이음매 그늘 잇기 — 상자 면마다 따로 계산되던 그늘 방향을, 같은 자리 꼭짓점끼리 꺾임이 creaseDeg보다 작으면 평균(UV는 그대로)
  function smoothByPos(geo, creaseDeg) {
    var pos = geo.attributes.position, nrm = geo.attributes.normal; if (!pos || !nrm) return geo;
    var cosT = Math.cos((creaseDeg || 60) * Math.PI / 180), q = 1e4, map = {}, i, k, n = pos.count;
    for (i = 0; i < n; i++) { k = Math.round(pos.getX(i) * q) + '_' + Math.round(pos.getY(i) * q) + '_' + Math.round(pos.getZ(i) * q); (map[k] || (map[k] = [])).push(i); }
    var src = new Float32Array(nrm.array), out = new Float32Array(n * 3);
    for (k in map) {
      var g = map[k];
      for (var a = 0; a < g.length; a++) {
        var ia = g[a], ax = src[ia * 3], ay = src[ia * 3 + 1], az = src[ia * 3 + 2], sx = 0, sy = 0, sz = 0;
        for (var b = 0; b < g.length; b++) {
          var ib = g[b], bx = src[ib * 3], by = src[ib * 3 + 1], bz = src[ib * 3 + 2];
          if (ax * bx + ay * by + az * bz >= cosT) { sx += bx; sy += by; sz += bz; }
        }
        var l = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1; out[ia * 3] = sx / l; out[ia * 3 + 1] = sy / l; out[ia * 3 + 2] = sz / l;
      }
    }
    nrm.array.set(out); nrm.needsUpdate = true;
    return geo;
  }

  // ───── 고급 조형 프리미티브 ─────
  function mkBevelBox(THREE, sx, sy, sz, bevel, segs) {
    sx = Math.max(0.006, sx); sy = Math.max(0.006, sy); sz = Math.max(0.006, sz);
    var r = Math.min(bevel || 0.012, sx * 0.36, sy * 0.36, sz * 0.36);
    var bSeg = Math.max(3, segs || 2);      // 436번: 깎은 단을 최소 3으로
    var iw = Math.max(0.002, sx - 2 * r), ih = Math.max(0.002, sy - 2 * r), id = Math.max(0.002, sz - 2 * r);
    var sh = new THREE.Shape(), hw = iw * 0.5, hh = ih * 0.5;
    sh.moveTo(-hw, -hh); sh.lineTo(hw, -hh); sh.lineTo(hw, hh); sh.lineTo(-hw, hh); sh.closePath();
    var g = new THREE.ExtrudeGeometry(sh, { depth: id, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: bSeg, curveSegments: 4 });
    g.translate(0, 0, -id * 0.5);
    g.computeVertexNormals();
    return smoothByPos(applyBoxUV(g), 50);      // 436번
  }

  // 411번: 둥근 모서리 수직 기둥 (에어컨 · 공기청정기 큐브 등 라운드 코너 바디)
  function mkRoundCol(THREE, sx, sy, sz, cornerR, bevel) {
    sx = Math.max(0.02, sx); sy = Math.max(0.02, sy); sz = Math.max(0.02, sz);
    var hw = sx * 0.5, hd = sz * 0.5, cr = Math.min(cornerR || 0.04, hw * 0.46, hd * 0.46);
    var bv = Math.min(bevel || 0.004, sy * 0.25, cr * 0.45);
    var s = new THREE.Shape();
    s.moveTo(-hw + cr, -hd); s.lineTo(hw - cr, -hd); s.quadraticCurveTo(hw, -hd, hw, -hd + cr);
    s.lineTo(hw, hd - cr); s.quadraticCurveTo(hw, hd, hw - cr, hd);
    s.lineTo(-hw + cr, hd); s.quadraticCurveTo(-hw, hd, -hw, hd - cr);
    s.lineTo(-hw, -hd + cr); s.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
    var g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.004, sy - 2 * bv), bevelEnabled: bv > 0.001, bevelThickness: bv, bevelSize: bv * 0.8, bevelSegments: 2, curveSegments: 8 });
    g.rotateX(Math.PI * 0.5);
    g.translate(0, (sy - 2 * bv) * 0.5, 0);
    g.computeVertexNormals();
    return smoothByPos(applyBoxUV(g), 50);      // 436번
  }

  // 유기적 소파 방석 · 등받이 · 헤드보드 쿠션 (슈퍼엘립소이드 + 크라운 팽창 + 위쪽 테이퍼 + 미세 천 주름)
  function mkCushion(THREE, sx, sy, sz, o) {
    o = o || {};
    var segX = Math.round((o.segX || 10) * 1.4), segY = Math.round((o.segY || 6) * 1.4), segZ = Math.round((o.segZ || 8) * 1.4);      // 436번: 더 매끈한 곡면
    var g = new THREE.BoxGeometry(2, 2, 2, segX, segY, segZ);
    var pos = g.attributes.position, hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    var puffY = o.puffY || 0.016, puffZ = o.puffZ || 0.012, pinch = o.pinch != null ? o.pinch : 0.16, taperZ = o.taperZ || 0;
    pinch = Math.min(0.40, pinch * 1.3 + 0.03);      // 436번: 모서리를 더 둥글게(빛 추적 사진의 소파 수준)
    for (var i = 0; i < pos.count; i++) {
      var u = pos.getX(i), v = pos.getY(i), w = pos.getZ(i); // [-1..1], +w = 앞쪽(+Z), -w = 등쪽(-Z)
      var r2 = u * u + v * v + w * w, u2 = u, v2 = v, w2 = w;
      if (r2 > 1e-6) {
        var mx = Math.max(Math.abs(u), Math.abs(v), Math.abs(w)), rad = Math.sqrt(r2);
        u2 = u * (1 - pinch) + (u / rad) * mx * pinch;
        v2 = v * (1 - pinch) + (v / rad) * mx * pinch;
        w2 = w * (1 - pinch) + (w / rad) * mx * pinch;
      }
      var domeXZ = Math.max(0, 1 - 0.62 * (u2 * u2 + w2 * w2));
      var domeXY = Math.max(0, 1 - 0.62 * (u2 * u2 + v2 * v2));
      var px = u2 * hx, py = v2 * hy, pz = w2 * hz;
      if (taperZ > 0 && v2 > -0.8 && w2 > 0) {
        var kt = (v2 + 1) * 0.5;
        pz -= kt * taperZ * w2; // 등받이 위쪽이 뒤(-Z)로 자연스럽게 가늘어짐
      }
      if (v2 > 0) py += puffY * domeXZ * v2;
      if (w2 > 0) pz += puffZ * domeXY * w2;
      var wr = 0.0018 * Math.sin(u2 * 5.2 + v2 * 3.1) * Math.cos(w2 * 4.3);
      pos.setXYZ(i, px, py + wr * 0.7, pz + wr);
    }
    g.computeVertexNormals();
    return smoothByPos(applyBoxUV(g), 89);      // 436번: 쿠션은 이음매를 모두 이음
  }

  // 침대 베개 (테두리 핀치 + 중앙 도톰 + 기대는 기울기)
  function mkPillow(THREE, sx, sy, sz, tiltX) {
    var g = new THREE.BoxGeometry(2, 2, 2, 10, 4, 8);
    var pos = g.attributes.position, hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    for (var i = 0; i < pos.count; i++) {
      var u = pos.getX(i), v = pos.getY(i), w = pos.getZ(i);
      var puff = Math.max(0.06, Math.cos(u * Math.PI * 0.48) * Math.cos(w * Math.PI * 0.48));
      puff = Math.pow(puff, 0.75);
      var rc = 1 - 0.07 * (u * u) * (w * w);
      var px = u * hx * rc, pz = w * hz * rc;
      var py = v * hy * (0.15 + 0.85 * puff) + 0.004 * Math.sin(u * 4) * Math.cos(w * 3) * puff;
      pos.setXYZ(i, px, py, pz);
    }
    if (tiltX) g.rotateX(tiltX); // 머리쪽(-Z)이 높게 기대어짐
    g.computeVertexNormals();
    return smoothByPos(applyBoxUV(g), 89);      // 436번
  }

  // 호텔식 드레이프 이불 (양옆·발치 매트리스 감싸 내려옴 + 유기적 주름)
  function mkDuvet(THREE, mw, md, yTop, drapeSide, footZ) {
    var dlen = md * 0.67, zEdge = footZ + 0.008; // 발치(+Z) 끝보다 8mm 앞까지 평탄하게 덮고 그 바깥에서 드레이프
    var nu = 28, nv = 20, hw = mw * 0.5 + 0.020, thick = 0.034;
    var verts = [], idx = [];
    function pt(iu, iv, isTop) {
      var s = iu / nu, tv = iv / nv; // tv=0 발치 드레이프 밑단, 0.14 발치 모서리, 1 가슴쪽(-Z)
      var footDrop = 0, z;
      if (tv < 0.14) {
        var kf = (0.14 - tv) / 0.14, af = kf * Math.PI * 0.5;
        z = zEdge + 0.022 * Math.sin(af) + 0.009 * Math.pow(kf, 1.4);
        footDrop = 0.145 * Math.pow(kf, 1.15);
      } else {
        z = zEdge - dlen * ((tv - 0.14) / 0.86);
      }
      var x, y;
      if (s < 0.18) {
        var k = (0.18 - s) / 0.18, ang = k * Math.PI * 0.5;
        x = -hw - 0.018 * Math.sin(ang) - 0.009 * Math.pow(k, 1.4) - 0.006 * k * Math.sin(tv * 10 + 0.5);
        y = yTop + 0.018 * Math.cos(ang) - Math.max(drapeSide * Math.pow(k, 1.15), footDrop);
      } else if (s > 0.82) {
        var k2 = (s - 0.82) / 0.18, ang2 = k2 * Math.PI * 0.5;
        x = hw + 0.018 * Math.sin(ang2) + 0.009 * Math.pow(k2, 1.4) + 0.006 * k2 * Math.sin(tv * 9.5 + 1.3);
        y = yTop + 0.018 * Math.cos(ang2) - Math.max(drapeSide * Math.pow(k2, 1.15), footDrop);
      } else {
        var um = (s - 0.18) / 0.64;
        x = -hw + 2 * hw * um;
        var f1 = 0.010 * Math.sin(um * Math.PI * 3 + tv * 2.4);
        var f2 = 0.005 * Math.cos(um * Math.PI * 5 - tv * 4.2);
        var pm = 0.015 * Math.sin(um * Math.PI) * Math.sin(Math.max(0, (tv - 0.14) / 0.86) * Math.PI);
        y = yTop + 0.022 + pm + (tv < 0.14 ? 0 : f1 + f2) - footDrop;
      }
      if (!isTop) {
        y -= thick * (s < 0.18 || s > 0.82 || tv < 0.14 ? 0.55 : 1);
        if (s < 0.18) x += 0.014; else if (s > 0.82) x -= 0.014;
        if (tv < 0.14) z -= 0.014;
      }
      return [x, y, z];
    }
    var stride = nv + 1, topOff = 0, botOff = (nu + 1) * stride, iu, iv;
    for (iu = 0; iu <= nu; iu++) for (iv = 0; iv <= nv; iv++) { var p = pt(iu, iv, true); verts.push(p[0], p[1], p[2]); }
    for (iu = 0; iu <= nu; iu++) for (iv = 0; iv <= nv; iv++) { var q = pt(iu, iv, false); verts.push(q[0], q[1], q[2]); }
    var ti = function (u, v) { return topOff + u * stride + v; };
    var bi = function (u, v) { return botOff + u * stride + v; };
    for (iu = 0; iu < nu; iu++) for (iv = 0; iv < nv; iv++) {
      // 윗면(+Y) · 아랫면(-Y)
      idx.push(ti(iu, iv), ti(iu + 1, iv), ti(iu + 1, iv + 1), ti(iu, iv), ti(iu + 1, iv + 1), ti(iu, iv + 1));
      idx.push(bi(iu, iv), bi(iu + 1, iv + 1), bi(iu + 1, iv), bi(iu, iv), bi(iu, iv + 1), bi(iu + 1, iv + 1));
    }
    // 테두리 닫기
    for (iu = 0; iu < nu; iu++) {
      idx.push(ti(iu, 0), bi(iu, 0), bi(iu + 1, 0), ti(iu, 0), bi(iu + 1, 0), ti(iu + 1, 0));
      idx.push(ti(iu, nv), ti(iu + 1, nv), bi(iu + 1, nv), ti(iu, nv), bi(iu + 1, nv), bi(iu, nv));
    }
    for (iv = 0; iv < nv; iv++) {
      idx.push(ti(0, iv), ti(0, iv + 1), bi(0, iv + 1), ti(0, iv), bi(0, iv + 1), bi(0, iv));
      idx.push(ti(nu, iv), bi(nu, iv), bi(nu, iv + 1), ti(nu, iv), bi(nu, iv + 1), ti(nu, iv + 1));
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return applyBoxUV(g);
  }

  // 스위스 에지(하단 언더컷 베벨) 식탁·소파 테이블 상판
  function mkSwissSlab(THREE, sx, sz, thick, yTop, oval, cornerR) {
    var pts = [], segs = oval ? 44 : 5, i, a;
    if (oval) {
      for (i = 0; i < segs; i++) { a = i / segs * Math.PI * 2; pts.push([Math.cos(a) * sx * 0.5, Math.sin(a) * sz * 0.5]); }
    } else {
      var hw = sx * 0.5, hd = sz * 0.5, cr = Math.min(cornerR || 0.03, hw * 0.3, hd * 0.3);
      var cs = [[hw - cr, hd - cr, 0], [-hw + cr, hd - cr, Math.PI * 0.5], [-hw + cr, -hd + cr, Math.PI], [hw - cr, -hd + cr, Math.PI * 1.5]];
      cs.forEach(function (c) { for (var k = 0; k <= segs; k++) { a = c[2] + (Math.PI * 0.5) * (k / segs); pts.push([c[0] + Math.cos(a) * cr, c[1] + Math.sin(a) * cr]); } });
    }
    var n = pts.length, y0 = yTop - thick, y1 = yTop - thick * 0.33, y2 = yTop;
    var rings = [[0.958, y0], [1.0, y1], [0.992, y2]];
    var verts = [], idx = [];
    rings.forEach(function (r) { for (i = 0; i < n; i++) verts.push(pts[i][0] * r[0], r[1], pts[i][1] * r[0]); });
    var topC = verts.length / 3; verts.push(0, y2, 0);
    var botC = verts.length / 3; verts.push(0, y0, 0);
    for (var ri = 0; ri < 2; ri++) {
      for (i = 0; i < n; i++) {
        var ni = (i + 1) % n, a0 = ri * n + i, b0 = ri * n + ni, a1 = (ri + 1) * n + i, b1 = (ri + 1) * n + ni;
        idx.push(a0, a1, b1, a0, b1, b0);
      }
    }
    for (i = 0; i < n; i++) {
      var ni2 = (i + 1) % n;
      idx.push(topC, 2 * n + ni2, 2 * n + i);
      idx.push(botC, i, ni2);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return applyBoxUV(g);
  }

  function mkTaperLeg(THREE, x0, y0, z0, x1, y1, z1, r0, r1, segs) {
    var a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), dir = b.clone().sub(a), L = dir.length();
    var g = new THREE.CylinderGeometry(r1, r0, Math.max(0.005, L), segs || 14);
    var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    g.applyQuaternion(q);
    g.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    return applyBoxUV(g);
  }

  function mkCurvedBar(THREE, span, bh, thick, depthCurve, yc, zc) {
    var nu = 14, verts = [], idx = [];
    for (var i = 0; i <= nu; i++) {
      var u = (i / nu) * 2 - 1, x = u * span * 0.5;
      var cz = zc - depthCurve * (1 - u * u); // 중앙이 뒤(-Z)로 부드럽게 오목
      verts.push(x, yc - bh * 0.5, cz + thick * 0.5, x, yc - bh * 0.5, cz - thick * 0.5, x, yc + bh * 0.5, cz - thick * 0.5, x, yc + bh * 0.5, cz + thick * 0.5);
    }
    for (var j = 0; j < nu; j++) for (var k = 0; k < 4; k++) {
      var nk = (k + 1) % 4, a = j * 4 + k, b = (j + 1) * 4 + k, c = (j + 1) * 4 + nk, d = j * 4 + nk;
      idx.push(a, b, c, a, c, d);
    }
    idx.push(0, 3, 2, 0, 2, 1, nu * 4, nu * 4 + 1, nu * 4 + 2, nu * 4, nu * 4 + 2, nu * 4 + 3);
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return applyBoxUV(g);
  }

  function mkLatheShell(THREE, prof, segs) {
    var pts = prof.map(function (p) { return new THREE.Vector2(Math.max(0.002, p[0]), p[1]); });
    var g = new THREE.LatheGeometry(pts, segs || 32);
    g.computeVertexNormals();
    return applyBoxUV(g);
  }

  // ───── 실시간 3D 파츠 간 근접 구석 그림자(AO) 굽기 (1~2ms, 정점 컬러 color attribute) ─────
  function bakePartsAO(THREE, parts) {
    var boxes = parts.map(function (p) {
      p.geo.computeBoundingBox();
      var b = p.geo.boundingBox.clone();
      b.min.x += p.x; b.max.x += p.x; b.min.y += p.y; b.max.y += p.y; b.min.z += p.z; b.max.z += p.z;
      return b;
    });
    var range = 0.24;
    for (var pi = 0; pi < parts.length; pi++) {
      var p = parts[pi], geo = p.geo, pos = geo.attributes.position, nrm = geo.attributes.normal;
      if (!nrm) { geo.computeVertexNormals(); nrm = geo.attributes.normal; }
      var cols = new Float32Array(pos.count * 3);
      for (var vi = 0; vi < pos.count; vi++) {
        var wx = pos.getX(vi) + p.x, wy = pos.getY(vi) + p.y, wz = pos.getZ(vi) + p.z;
        var nx = nrm.getX(vi), ny = nrm.getY(vi), nz = nrm.getZ(vi);
        // 1) 반구 하늘 가시성 (아랫면일수록 자연스럽게 차분)
        var occ = (1 - ny) * 0.14;
        // 2) 바닥 접지 음영 (y=0 가까이)
        if (wy < 0.20) {
          var fk = 1 - wy / 0.20;
          occ += fk * fk * (0.22 + 0.16 * Math.max(0, -ny));
        }
        // 3) 인접 파츠와의 구석 음영 (쿠션 사이 · 팔걸이 안쪽 · 등받이 틈 · 도어 틈새)
        for (var pj = 0; pj < boxes.length; pj++) {
          if (pj === pi) continue;
          var b = boxes[pj];
          var cx = clamp(wx, b.min.x, b.max.x), cy = clamp(wy, b.min.y, b.max.y), cz = clamp(wz, b.min.z, b.max.z);
          var dx = cx - wx, dy = cy - wy, dz = cz - wz;
          var d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= range * range) continue;
          var dist = Math.sqrt(d2);
          var t = 1 - dist / range;
          var facing = dist > 1e-4 ? (dx * nx + dy * ny + dz * nz) / dist : 0.65;
          var wFace = facing > -0.15 ? clamp(0.38 + 0.62 * Math.max(0, facing), 0, 1) : 0.18;
          occ += t * t * wFace * 0.38;
        }
        var v = clamp(1 - occ, 0.46, 1.0);
        cols[vi * 3] = v;
        cols[vi * 3 + 1] = v * 0.992;
        cols[vi * 3 + 2] = v * 0.980;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    }
  }

  // 411번: 음각 문짝 행렬 (수납장 · 붙박이장 · 화장대 · 싱크대 · 냉장고)
  function addDoors(THREE, add, x0, w, y0, y1, zFront, cols, rows, slot, thick, gap) {
    thick = thick || 0.018; gap = gap || 0.005;
    var cw = w / cols, ch = (y1 - y0) / rows;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        add(mkBevelBox(THREE, Math.max(0.02, cw - gap), Math.max(0.02, ch - gap), thick, 0.003, 1), slot || 'main', x0 - w * 0.5 + cw * (c + 0.5), y0 + ch * (r + 0.5), zFront);
      }
    }
  }

  // ───── 전체 15종 · 41개 모양 빌더 (실측 치수 it.w · it.d · it.h 100% 실시간 반영 · 409번 · 411번) ─────
  function makeParts(THREE, it, shIdx, furOpt, ctx) {
    var parts = [], w = it.w, d = it.d, h = it.h, RH = (ctx && ctx.roomH) || 2.35, i, cx, nosh = false;
    function add(geo, slot, x, y, z) { parts.push({ geo: geo, slot: slot || 'main', x: x || 0, y: y || 0, z: z || 0 }); }

    if (it.type === 'sofa') {
      if (shIdx === 0) {
        // 소파 · 모던 다리형 (실측 폭에 따라 방석 1~4개 자동 분할, 팔걸이/다리 두께 고정)
        var sh = Math.min(0.43, h * 0.55), fr = Math.max(0.06, Math.min(0.30, sh - 0.08)), lg = Math.max(0.02, Math.min(0.145, fr - 0.06));
        var aw = Math.min(0.14, w * 0.12), ah = Math.max(fr + 0.04, Math.min(0.63, h - 0.10)), bt = Math.min(0.14, d * 0.16);
        var iw = Math.max(0.2, w - 2 * aw), zbf = -d * 0.5 + bt, sd = Math.max(0.12, d - bt - 0.008);
        var bh = Math.max(0.06, Math.min(h - 0.07, Math.max(ah + 0.04, sh + (h - sh) * 0.68)) - fr);
        var n = w > 2.5 ? 4 : w > 1.5 ? 3 : w > 1.1 ? 2 : 1, cw = iw / n, ch = Math.max(0.08, h - sh + 0.008);
        add(mkBevelBox(THREE, iw + 0.04, Math.max(0.03, fr - lg), d - 0.02, 0.014, 2), 'main', 0, (lg + fr) * 0.5, 0);
        add(mkBevelBox(THREE, iw + 0.04, bh, bt, 0.018, 2), 'main', 0, fr + bh * 0.5 - 0.01, -d * 0.5 + bt * 0.5);
        [-1, 1].forEach(function (sd0) { add(mkBevelBox(THREE, aw, Math.max(0.06, ah - lg), d, 0.024, 3), 'main', sd0 * (w * 0.5 - aw * 0.5), lg + Math.max(0.06, ah - lg) * 0.5, 0); });
        for (i = 0; i < n; i++) {
          cx = -iw * 0.5 + cw * (i + 0.5);
          add(mkCushion(THREE, cw - 0.012, Math.max(0.05, sh - fr + 0.012), sd, { puffY: 0.018, puffZ: 0.012, pinch: 0.14 }), 'soft', cx, (fr + sh) * 0.5 + 0.004, zbf + sd * 0.5 + 0.004);
          add(mkCushion(THREE, cw - 0.014, ch, Math.min(0.20, sd * 0.30), { puffY: 0.015, puffZ: 0.020, taperZ: 0.08, pinch: 0.18 }), 'soft', cx, sh + ch * 0.5 - 0.005, zbf + Math.min(0.20, sd * 0.30) * 0.5 + 0.006);
        }
        var lx = w * 0.5 - 0.075, lz = d * 0.5 - 0.075;
        [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].concat(w > 2.4 ? [[0, -lz], [0, lz]] : []).forEach(function (p) {
          add(mkTaperLeg(THREE, p[0] * 1.015, 0, p[1] * 1.03, p[0], lg + 0.01, p[1], 0.012, 0.020, 12), 'leg');
        });
      } else if (shIdx === 1) {
        // 소파 · 카우치형 (오른쪽 side=1 / 왼쪽 side=-1)
        var side = (furOpt && furOpt.side) || 1, D = d, dStd = Math.min(0.98, D * 0.58), cwid = Math.min(0.86, w * 0.35);
        var sh1 = Math.min(0.435, h * 0.55), fr1 = Math.max(0.06, Math.min(0.295, sh1 - 0.08)), lg1 = Math.max(0.02, Math.min(0.145, fr1 - 0.06));
        var aw1 = Math.min(0.145, w * 0.12), ah1 = Math.max(fr1 + 0.04, Math.min(0.635, h - 0.10)), bt1 = Math.min(0.145, dStd * 0.16);
        var zBack = -D * 0.5, zbf1 = zBack + bt1, bh1 = Math.max(0.06, (h - 0.08) - fr1), ch1 = Math.max(0.08, h - sh1 + 0.01);
        var restW = Math.max(0.3, w - aw1 - cwid), n1 = restW > 1.6 ? 3 : restW > 0.7 ? 2 : 1, cw1 = restW / n1, sd1 = Math.max(0.12, dStd - bt1 - 0.008);
        var xArm = -side * (w * 0.5 - aw1 * 0.5), xMid = -side * (w * 0.5 - aw1 - restW * 0.5), xCh = side * (w * 0.5 - cwid * 0.5);
        add(mkBevelBox(THREE, aw1, Math.max(0.06, ah1 - lg1), dStd, 0.024, 3), 'main', xArm, lg1 + Math.max(0.06, ah1 - lg1) * 0.5, zBack + dStd * 0.5);
        add(mkBevelBox(THREE, restW + 0.04, Math.max(0.03, fr1 - lg1), dStd - 0.01, 0.014, 2), 'main', xMid, (lg1 + fr1) * 0.5, zBack + dStd * 0.5);
        add(mkBevelBox(THREE, w - aw1, bh1, bt1, 0.018, 2), 'main', side * (aw1 * 0.5), fr1 + bh1 * 0.5 - 0.01, zBack + bt1 * 0.5);
        add(mkBevelBox(THREE, cwid, Math.max(0.03, fr1 - lg1), D, 0.016, 2), 'main', xCh, (lg1 + fr1) * 0.5, 0);
        for (i = 0; i < n1; i++) {
          cx = -side * (w * 0.5 - aw1) + side * cw1 * (i + 0.5);
          add(mkCushion(THREE, cw1 - 0.012, Math.max(0.05, sh1 - fr1 + 0.012), sd1, { puffY: 0.018, puffZ: 0.012, pinch: 0.14 }), 'soft', cx, (fr1 + sh1) * 0.5 + 0.004, zbf1 + sd1 * 0.5 + 0.004);
          add(mkCushion(THREE, cw1 - 0.014, ch1, 0.20, { puffY: 0.015, puffZ: 0.020, taperZ: 0.08, pinch: 0.18 }), 'soft', cx, sh1 + ch1 * 0.5 - 0.005, zbf1 + 0.105);
        }
        var csd = Math.max(0.2, D - bt1 - 0.008);
        add(mkCushion(THREE, cwid - 0.012, Math.max(0.05, sh1 - fr1 + 0.014), csd, { puffY: 0.020, puffZ: 0.014, pinch: 0.14 }), 'soft', xCh, (fr1 + sh1) * 0.5 + 0.005, zbf1 + csd * 0.5 + 0.004);
        add(mkCushion(THREE, cwid - 0.014, ch1, 0.20, { puffY: 0.015, puffZ: 0.020, taperZ: 0.08, pinch: 0.18 }), 'soft', xCh, sh1 + ch1 * 0.5 - 0.005, zbf1 + 0.105);
        var lx1 = w * 0.5 - 0.075;
        [[-lx1, zBack + 0.075], [lx1, zBack + 0.075], [0, zBack + 0.075], [-side * lx1, zBack + dStd - 0.075], [side * lx1, D * 0.5 - 0.075], [side * (w * 0.5 - cwid + 0.075), D * 0.5 - 0.075]].forEach(function (p) {
          add(mkTaperLeg(THREE, p[0], 0, p[1], p[0], lg1 + 0.01, p[1], 0.012, 0.020, 12), 'leg');
        });
      } else if (shIdx === 2) {
        // 소파 · 낮은 모듈형 (캄포 스타일 푹신한 저상형)
        var aw2 = Math.min(0.22, w * 0.14), bt2 = Math.min(0.22, d * 0.24), ft2 = Math.min(0.58, h - 0.05), sh2 = Math.min(0.42, ft2 - 0.10), fr2 = Math.min(0.26, sh2 - 0.06);
        var iw2 = Math.max(0.2, w - 2 * aw2), n2 = w > 2.5 ? 4 : w > 1.6 ? 3 : 2, cw2 = iw2 / n2, zbf2 = -d * 0.5 + bt2, sd2 = Math.max(0.12, d - bt2 - 0.01), ch2 = Math.max(0.08, h - sh2 + 0.018);
        add(mkBevelBox(THREE, w - 0.14, 0.028, d - 0.14, 0.005, 1), 'leg', 0, 0.014, 0);
        add(mkBevelBox(THREE, iw2 + 0.06, Math.max(0.04, fr2 - 0.025), d, 0.020, 2), 'back', 0, 0.025 + Math.max(0.04, fr2 - 0.025) * 0.5, 0);
        add(mkBevelBox(THREE, iw2 + 0.06, Math.max(0.06, ft2 - fr2 + 0.02), bt2, 0.028, 3), 'back', 0, fr2 + Math.max(0.06, ft2 - fr2) * 0.5, -d * 0.5 + bt2 * 0.5);
        [-1, 1].forEach(function (sd0) { add(mkBevelBox(THREE, aw2, Math.max(0.08, ft2 - 0.025), d, 0.038, 3), 'back', sd0 * (w * 0.5 - aw2 * 0.5), 0.025 + Math.max(0.08, ft2 - 0.025) * 0.5, 0); });
        for (i = 0; i < n2; i++) {
          cx = -iw2 * 0.5 + cw2 * (i + 0.5);
          add(mkCushion(THREE, cw2 - 0.012, Math.max(0.05, sh2 - fr2 + 0.016), sd2, { puffY: 0.024, puffZ: 0.016, pinch: 0.22 }), 'soft', cx, (fr2 + sh2) * 0.5 + 0.006, zbf2 + sd2 * 0.5 + 0.004);
          add(mkCushion(THREE, cw2 - 0.016, ch2, Math.min(0.22, sd2 * 0.30), { puffY: 0.020, puffZ: 0.024, taperZ: 0.065, pinch: 0.24 }), 'soft', cx, sh2 + ch2 * 0.5 - 0.008, zbf2 + 0.105);
        }
      } else {
        // 411번: 소파 · 1인 라운지 체어 (원목 벌어진 다리 + 라운드 팔걸이 + 푹신한 방석·등받이)
        var sy3 = 0.29, sh3 = Math.min(0.43, h * 0.58), a3 = 0.22, ca = Math.cos(a3), sa = Math.sin(a3), bt3 = 0.11, bh3 = Math.max(0.22, (h - sh3 + 0.04) / ca);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (sg) {
          add(mkTaperLeg(THREE, sg[0] * (w * 0.5 - 0.025), 0, sg[1] * (d * 0.5 - 0.025), sg[0] * (w * 0.5 - 0.075), sy3 + 0.02, sg[1] * (d * 0.5 - 0.10), 0.012, 0.018, 12), 'leg');
        });
        add(mkBevelBox(THREE, w - 0.10, 0.055, d - 0.14, 0.012, 2), 'leg', 0, sy3 + 0.02, 0.01);
        add(mkCushion(THREE, w - 0.12, Math.max(0.08, sh3 - sy3 - 0.02), d - 0.18, { puffY: 0.018, puffZ: 0.014, pinch: 0.20, segX: 8, segY: 4, segZ: 8 }), 'soft', 0, sy3 + 0.05 + (sh3 - sy3 - 0.03) * 0.5, 0.04);
        var bGeo = mkCushion(THREE, w - 0.12, bh3, bt3, { puffY: 0.014, puffZ: 0.018, pinch: 0.20, segX: 8, segY: 6, segZ: 4 });
        bGeo.rotateX(-a3);
        var sbz = 0.04 - (d - 0.20) * 0.5;
        add(bGeo, 'soft', 0, sh3 - 0.02 + bh3 * 0.5 * ca + bt3 * 0.5 * sa, sbz - bh3 * 0.5 * sa + bt3 * 0.5 * ca + 0.015);
        [-1, 1].forEach(function (sd0) {
          add(mkBevelBox(THREE, 0.046, 0.034, d - 0.15, 0.012, 2), 'leg', sd0 * (w * 0.5 - 0.035), 0.57, 0.01);
          add(mkTaperLeg(THREE, sd0 * (w * 0.5 - 0.035), sy3, d * 0.5 - 0.10, sd0 * (w * 0.5 - 0.035), 0.558, d * 0.5 - 0.10, 0.012, 0.011, 10), 'leg');
          add(mkTaperLeg(THREE, sd0 * (w * 0.5 - 0.035), sy3, -d * 0.5 + 0.12, sd0 * (w * 0.5 - 0.035), 0.558, -d * 0.5 + 0.12, 0.012, 0.011, 10), 'leg');
        });
      }
    } else if (it.type === 'bed') {
      if (shIdx === 0) {
        // 침대 · 모던 다리형
        var top = Math.min(0.50, h * 0.55), lgB = Math.min(0.135, top * 0.27), frB = top - 0.22 > lgB + 0.04 ? top - 0.22 : (lgB + top) * 0.5;
        var mw = w - 0.05, md = d - 0.14, hbh = h - lgB;
        add(mkBevelBox(THREE, w, Math.max(0.04, frB - lgB), d - 0.06, 0.015, 2), 'main', 0, (lgB + frB) * 0.5, 0.03);
        var hb = mkBevelBox(THREE, w, hbh, 0.095, 0.020, 3); hb.rotateX(-0.05);
        add(hb, 'soft', 0, lgB + hbh * 0.5, -d * 0.5 + 0.055);
        var npad = w > 1.25 ? 2 : 1, padW = (w - 0.08) / npad;
        for (i = 0; i < npad; i++) {
          cx = npad === 1 ? 0 : (i ? 1 : -1) * (padW * 0.5 + 0.004);
          add(mkCushion(THREE, padW - 0.014, hbh * 0.50, 0.052, { puffY: 0.008, puffZ: 0.016, pinch: 0.18 }), 'soft', cx, top + hbh * 0.27, -d * 0.5 + 0.102);
        }
        add(mkBevelBox(THREE, mw, Math.max(0.08, top - frB + 0.01), md, 0.024, 3), 'linen', 0, (frB + top) * 0.5, 0.04);
        add(mkDuvet(THREE, mw, md, top, 0.18, d * 0.5 - 0.03), 'linen');
        add(mkCushion(THREE, mw + 0.05, 0.046, 0.27, { puffY: 0.011, puffZ: 0.008, pinch: 0.16 }), 'linen', 0, top + 0.044, d * 0.5 - 0.03 - md * 0.67 + 0.14);
        var np = w > 1.3 ? 2 : 1, pw = np === 1 ? Math.min(0.68, mw - 0.2) : Math.min(0.62, mw * 0.5 - 0.08);
        for (i = 0; i < np; i++) {
          cx = np === 1 ? 0 : (i ? 1 : -1) * (pw * 0.5 + 0.035);
          add(mkPillow(THREE, pw, 0.17, 0.43, 0.36), 'linen', cx, top + 0.102, -d * 0.5 + 0.31);
        }
        var lxB = w * 0.5 - 0.07, lzB = d * 0.5 - 0.09;
        [[-lxB, -lzB], [lxB, -lzB], [-lxB, lzB], [lxB, lzB]].forEach(function (p) { add(mkTaperLeg(THREE, p[0], 0, p[1], p[0], lgB + 0.01, p[1], 0.014, 0.022, 12), 'leg'); });
      } else if (shIdx === 1) {
        // 침대 · 호텔식 (협탁 w >= 1.9m 자동 표시/숨김)
        var ns = w >= 1.9 ? 0.42 : 0, mw1 = ns ? w - 2 * ns - 0.02 : w, md1 = d - 0.14, top1 = Math.min(0.52, h * 0.55), fr1b = top1 * 0.58, nh = Math.min(0.46, h * 0.44);
        add(mkBevelBox(THREE, mw1 - 0.08, 0.045, d - 0.16, 0.006, 1), 'leg', 0, 0.0225, 0.05);
        add(mkBevelBox(THREE, mw1, Math.max(0.06, fr1b - 0.04), d - 0.08, 0.012, 2), 'main', 0, 0.04 + (fr1b - 0.04) * 0.5, 0.04);
        add(mkBevelBox(THREE, w, h, 0.08, 0.010, 2), 'main', 0, h * 0.5, -d * 0.5 + 0.04);
        add(mkBevelBox(THREE, w, 0.022, 0.11, 0.004, 1), 'main', 0, h - 0.011, -d * 0.5 + 0.055);
        add(mkCushion(THREE, mw1 - 0.06, Math.min(0.46, h - top1 - 0.10), 0.05, { puffY: 0.008, puffZ: 0.014, pinch: 0.14 }), 'soft', 0, top1 + Math.min(0.46, h - top1 - 0.10) * 0.5 + 0.04, -d * 0.5 + 0.095);
        if (ns) [-1, 1].forEach(function (sd0) {
          var xc = sd0 * (mw1 * 0.5 + ns * 0.5 + 0.01), zc = -d * 0.5 + 0.08 + 0.195;
          add(mkBevelBox(THREE, ns - 0.05, 0.025, 0.32, 0.004, 1), 'leg', xc, 0.0125, zc);
          add(mkBevelBox(THREE, ns - 0.01, nh * 0.52, 0.38, 0.007, 2), 'main', xc, nh * 0.26 + 0.02, zc);
          add(mkBevelBox(THREE, ns - 0.01, nh * 0.40, 0.39, 0.007, 2), 'main', xc, nh * 0.76, zc + 0.005);
        });
        add(mkBevelBox(THREE, mw1 - 0.04, Math.max(0.08, top1 - fr1b + 0.01), md1, 0.024, 3), 'linen', 0, (fr1b + top1) * 0.5, 0.04);
        add(mkDuvet(THREE, mw1 - 0.04, md1, top1, 0.20, d * 0.5 - 0.03), 'linen');
        add(mkCushion(THREE, mw1 + 0.01, 0.048, 0.27, { puffY: 0.011, puffZ: 0.008, pinch: 0.16 }), 'linen', 0, top1 + 0.045, d * 0.5 - 0.03 - md1 * 0.67 + 0.14);
        var pw1 = Math.min(0.64, mw1 * 0.5 - 0.08);
        [-1, 1].forEach(function (sd0) { add(mkPillow(THREE, pw1, 0.175, 0.44, 0.36), 'linen', sd0 * (pw1 * 0.5 + 0.035), top1 + 0.105, -d * 0.5 + 0.32); });
      } else {
        // 411번: 침대 · 낮은 패밀리형 (저상형 3면 가드 + 퀸/패밀리 분할 매트리스 + 이불 + 베개)
        var top2 = Math.min(0.32, h * 0.55), fam = w > 2.2, gh2 = Math.min(0.42, h - 0.05), md2 = d - 0.14;
        add(mkBevelBox(THREE, w, 0.095, d, 0.016, 2), 'main', 0, 0.0475, 0);
        add(mkBevelBox(THREE, w, h, 0.10, 0.024, 3), 'soft', 0, h * 0.5, -d * 0.5 + 0.05);
        [-1, 1].forEach(function (sd0) { add(mkBevelBox(THREE, 0.055, gh2, d - 0.10, 0.018, 2), 'main', sd0 * (w * 0.5 - 0.0275), gh2 * 0.5, 0.05); });
        if (fam) {
          var qw = w * 1.53 / 2.64, sw = w - qw;
          add(mkBevelBox(THREE, qw - 0.07, top2 - 0.095, md2, 0.022, 3), 'linen', -w * 0.5 + 0.04 + qw * 0.5 - 0.02, 0.095 + (top2 - 0.095) * 0.5, 0.04);
          add(mkBevelBox(THREE, sw - 0.07, top2 - 0.095, md2, 0.022, 3), 'linen', w * 0.5 - 0.04 - sw * 0.5 + 0.02, 0.095 + (top2 - 0.095) * 0.5, 0.04);
          [-1, 1].forEach(function (sd0) { add(mkPillow(THREE, 0.58, 0.15, 0.40, 0.32), 'linen', -w * 0.5 + qw * 0.5 + sd0 * 0.32, top2 + 0.088, -d * 0.5 + 0.32); });
          add(mkPillow(THREE, 0.62, 0.15, 0.40, 0.32), 'linen', w * 0.5 - sw * 0.5, top2 + 0.088, -d * 0.5 + 0.32);
        } else {
          add(mkBevelBox(THREE, w - 0.12, top2 - 0.095, md2, 0.022, 3), 'linen', 0, 0.095 + (top2 - 0.095) * 0.5, 0.04);
          [-1, 1].forEach(function (sd0) { add(mkPillow(THREE, Math.min(0.60, w * 0.42), 0.15, 0.40, 0.32), 'linen', sd0 * Math.min(0.33, w * 0.23), top2 + 0.088, -d * 0.5 + 0.32); });
        }
        add(mkDuvet(THREE, w - 0.14, md2, top2, 0.08, d * 0.5 - 0.04), 'linen');
      }
    } else if (it.type === 'ctable') {
      if (shIdx === 0) {
        // 소파 테이블 · 원형 2단
        var k = w / 1.05, hb0 = h, hs0 = h - 0.055, rb = 0.35 * k, rs = 0.25 * k, xb = -0.175 * k, xs = 0.275 * k, zs = 0.08;
        add(mkSwissSlab(THREE, rb * 2, rb * 2, 0.024, hb0, true), 'main', xb, 0, 0);
        add(mkSwissSlab(THREE, rs * 2, rs * 2, 0.022, hs0, true), 'main', xs, 0, zs);
        [0, 1, 2].forEach(function (ii) {
          var a1 = ii / 3 * Math.PI * 2 + 0.5, a2 = ii / 3 * Math.PI * 2 + 1.3;
          add(mkTaperLeg(THREE, xb + Math.cos(a1) * rb * 0.74, 0, Math.sin(a1) * rb * 0.74, xb + Math.cos(a1) * rb * 0.58, hb0 - 0.020, Math.sin(a1) * rb * 0.58, 0.009, 0.013, 10), 'leg');
          add(mkTaperLeg(THREE, xs + Math.cos(a2) * rs * 0.76, 0, zs + Math.sin(a2) * rs * 0.76, xs + Math.cos(a2) * rs * 0.60, hs0 - 0.018, zs + Math.sin(a2) * rs * 0.60, 0.008, 0.012, 10), 'leg');
        });
      } else if (shIdx === 1) {
        // 소파 테이블 · 타원형
        add(mkSwissSlab(THREE, w, d, 0.028, h, true), 'main');
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (sg) {
          add(mkTaperLeg(THREE, sg[0] * w * 0.31, 0, sg[1] * d * 0.28, sg[0] * w * 0.26, h - 0.022, sg[1] * d * 0.20, 0.011, 0.017, 12), 'leg');
        });
      } else {
        // 소파 테이블 · 직사각
        add(mkSwissSlab(THREE, w, d, 0.028, h, false, 0.024), 'main');
        add(mkBevelBox(THREE, w - 0.10, 0.018, d - 0.10, 0.004, 1), 'main', 0, 0.10, 0);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (sg) {
          add(mkBevelBox(THREE, 0.026, h - 0.024, 0.026, 0.004, 1), 'leg', sg[0] * (w * 0.5 - 0.035), (h - 0.024) * 0.5, sg[1] * (d * 0.5 - 0.035));
        });
      }
    } else if (it.type === 'cab') {
      if (shIdx === 1) {
        // 거실장 · 벽에 띄운 거실장 (실제 음각 도어 틈새)
        var y0 = 0.15, ts = 0.022, iwc = Math.max(0.2, w - 2 * ts), nd = Math.max(2, Math.round(w / 0.52)), dwc = iwc / nd;
        [-1, 1].forEach(function (sd0) { add(mkBevelBox(THREE, ts, h, d, 0.004, 1), 'main', sd0 * (w * 0.5 - ts * 0.5), y0 + h * 0.5, 0); });
        add(mkBevelBox(THREE, iwc + 0.004, h - 0.002, d - 0.020, 0.004, 1), 'main', 0, y0 + h * 0.5, -0.010);
        add(mkBevelBox(THREE, iwc + 0.004, 0.018, d, 0.004, 1), 'main', 0, y0 + h - 0.009, 0);
        for (i = 0; i < nd; i++) add(mkBevelBox(THREE, dwc - 0.005, h - 0.024, 0.020, 0.003, 1), 'main', -iwc * 0.5 + dwc * (i + 0.5), y0 + (h - 0.018) * 0.5, d * 0.5 - 0.010);
      } else if (shIdx === 2) {
        // 거실장 · 다리형 거실장
        var lgC = Math.min(0.15, h * 0.30), tt = 0.022, bhC = Math.max(0.12, h - lgC - tt), uh = Math.min(0.10, bhC * 0.35), lh = bhC - uh - 0.005;
        var nd2 = Math.max(2, Math.round(w / 0.50)), dw2 = (w - 0.028) / nd2, sw2 = (w - 0.028) * 0.5;
        add(mkBevelBox(THREE, w, tt, d, 0.005, 2), 'main', 0, h - tt * 0.5, 0);
        add(mkBevelBox(THREE, w - 0.02, bhC, d - 0.036, 0.004, 1), 'main', 0, lgC + bhC * 0.5, -0.008);
        for (i = 0; i < 2; i++) add(mkBevelBox(THREE, sw2 - 0.005, uh - 0.004, 0.020, 0.003, 1), 'main', -(w - 0.028) * 0.5 + sw2 * (i + 0.5), lgC + lh + 0.005 + uh * 0.5, d * 0.5 - 0.020);
        for (i = 0; i < nd2; i++) add(mkBevelBox(THREE, dw2 - 0.005, lh - 0.004, 0.020, 0.003, 1), 'main', -(w - 0.028) * 0.5 + dw2 * (i + 0.5), lgC + lh * 0.5, d * 0.5 - 0.020);
        var lxC = w * 0.5 - 0.07, lzC = d * 0.5 - 0.06;
        [[-lxC, -lzC], [lxC, -lzC], [-lxC, lzC], [lxC, lzC]].forEach(function (p) { add(mkTaperLeg(THREE, p[0] * 1.02, 0, p[1] * 1.04, p[0], lgC + 0.01, p[1], 0.011, 0.018, 10), 'leg'); });
      } else if (shIdx === 0 || shIdx === 3) {
        // 411번: 수납장(문 달린 장) · 붙박이장 — 안으로 들어간 걸레받이 + 실제 음각 도어/서랍 틈새
        var b0 = Math.min(0.06, h * 0.12), nd0 = Math.max(2, Math.round(w / 0.50)), low0 = shIdx === 0 && h <= 0.90, yd0 = h - 0.16;
        add(mkBevelBox(THREE, w - 0.02, b0, d - 0.04, 0.004, 1), 'back', 0, b0 * 0.5, -0.02);
        add(mkBevelBox(THREE, w, h - b0, d - 0.020, 0.005, 2), 'main', 0, b0 + (h - b0) * 0.5, -0.010);
        if (low0 && yd0 > b0 + 0.14) {
          addDoors(THREE, add, 0, w - 0.006, b0 + 0.003, yd0 - 0.002, d * 0.5 - 0.010, nd0, 1, 'main', 0.020, 0.005);
          addDoors(THREE, add, 0, w - 0.006, yd0 + 0.002, h - 0.003, d * 0.5 - 0.010, Math.max(2, Math.round(w / 0.80)), 1, 'main', 0.020, 0.005);
        } else {
          addDoors(THREE, add, 0, w - 0.006, b0 + 0.003, h - 0.004, d * 0.5 - 0.010, nd0, 1, 'main', 0.020, 0.005);
        }
      } else {
        // 411번: 화장대 (2단 음각 서랍 + 베벨 원형 거울)
        var rM = 0.275, yM = Math.max(h + 0.12 + rM, 1.33 - rM);
        add(mkBevelBox(THREE, w - 0.04, 0.05, d - 0.04, 0.004, 1), 'leg', 0, 0.025, -0.01);
        add(mkBevelBox(THREE, w, h - 0.05, d - 0.020, 0.006, 2), 'main', 0, 0.05 + (h - 0.05) * 0.5, -0.010);
        addDoors(THREE, add, 0, w - 0.010, 0.055, h * 0.45, d * 0.5 - 0.010, 1, 1, 'main', 0.020, 0.006);
        addDoors(THREE, add, 0, w - 0.010, h * 0.45, h - 0.16, d * 0.5 - 0.010, 1, 1, 'main', 0.020, 0.006);
        addDoors(THREE, add, 0, w - 0.010, h - 0.16, h - 0.006, d * 0.5 - 0.010, 2, 1, 'main', 0.020, 0.006);
        add(mkTaperLeg(THREE, 0, h, -d * 0.5 + 0.06, 0, yM - rM + 0.04, -d * 0.5 + 0.06, 0.018, 0.014, 14), 'leg');
        var mf = new THREE.CylinderGeometry(rM + 0.014, rM + 0.014, 0.022, 36); mf.rotateX(Math.PI * 0.5); applyBoxUV(mf);
        add(mf, 'trim', 0, yM, -d * 0.5 + 0.06);
        var mg = new THREE.CylinderGeometry(rM, rM, 0.006, 36); mg.rotateX(Math.PI * 0.5); applyBoxUV(mg);
        add(mg, 'mirror', 0, yM, -d * 0.5 + 0.072);
      }
    } else if (it.type === 'table') {
      if (shIdx === 0) {
        // 식탁 · 직사각 (스위스 에지 + 테이퍼 경사 4다리)
        add(mkSwissSlab(THREE, w, d, 0.026, h, false, 0.032), 'main');
        add(mkBevelBox(THREE, Math.max(0.2, w - 0.24), 0.036, Math.max(0.2, d - 0.20), 0.004, 1), 'main', 0, h - 0.044, 0);
        var ix = Math.min(0.13, w * 0.14), iz = Math.min(0.10, d * 0.14);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (sg) {
          add(mkTaperLeg(THREE, sg[0] * (w * 0.5 - ix + 0.042), 0, sg[1] * (d * 0.5 - iz + 0.032), sg[0] * (w * 0.5 - ix), h - 0.024, sg[1] * (d * 0.5 - iz), 0.015, 0.024, 12), 'leg');
        });
      } else if (shIdx === 1) {
        // 식탁 · 원형 (튤립 중앙 기둥)
        add(mkSwissSlab(THREE, w, d, 0.024, h, true), 'main');
        add(mkSwissSlab(THREE, Math.min(0.58, w * 0.56), Math.min(0.58, d * 0.56), 0.022, 0.022, true), 'leg');
        add(mkTaperLeg(THREE, 0, 0.018, 0, 0, h * 0.46, 0, 0.068, 0.044, 20), 'leg');
        add(mkTaperLeg(THREE, 0, h * 0.45, 0, 0, h - 0.020, 0, 0.044, 0.062, 20), 'leg');
      } else {
        // 식탁 · 타원 판다리 둘
        add(mkSwissSlab(THREE, w, d, 0.026, h, true), 'main');
        add(mkBevelBox(THREE, w * 0.58, 0.032, 0.14, 0.005, 1), 'main', 0, h - 0.042, 0);
        [-1, 1].forEach(function (sd0) { add(mkBevelBox(THREE, 0.048, h - 0.026, d * 0.54, 0.018, 3), 'leg', sd0 * w * 0.30, (h - 0.026) * 0.5, 0); });
      }
    } else if (it.type === 'chair') {
      if (shIdx === 0) {
        // 의자 · 식탁 의자 (곡면 원목 등받이 + 소프트 방석 + 테이퍼 다리)
        var shC = Math.min(0.44, h * 0.55);
        add(mkCushion(THREE, w - 0.02, 0.044, d - 0.04, { puffY: 0.010, puffZ: 0.006, pinch: 0.22, segX: 8, segY: 3, segZ: 8 }), 'soft', 0, shC - 0.014, 0.01);
        add(mkBevelBox(THREE, w - 0.07, 0.024, d - 0.10, 0.004, 1), 'leg', 0, shC - 0.042, 0.01);
        [-1, 1].forEach(function (sd0) {
          add(mkTaperLeg(THREE, sd0 * (w * 0.5 - 0.025), 0, d * 0.5 - 0.025, sd0 * (w * 0.5 - 0.042), shC - 0.030, d * 0.5 - 0.050, 0.012, 0.016, 10), 'leg');
          add(mkTaperLeg(THREE, sd0 * (w * 0.5 - 0.025), 0, -d * 0.5 + 0.015, sd0 * (w * 0.5 - 0.040), shC - 0.020, -d * 0.5 + 0.045, 0.012, 0.017, 10), 'leg');
          add(mkTaperLeg(THREE, sd0 * (w * 0.5 - 0.040), shC - 0.025, -d * 0.5 + 0.045, sd0 * (w * 0.5 - 0.032), h - 0.020, -d * 0.5 - 0.028, 0.017, 0.014, 10), 'leg');
        });
        add(mkCurvedBar(THREE, w - 0.04, 0.088, 0.018, 0.030, h - 0.068, -d * 0.5 - 0.004), 'main');
        add(mkCurvedBar(THREE, w - 0.04, 0.036, 0.018, 0.024, shC + 0.175, -d * 0.5 + 0.018), 'main');
      } else if (shIdx === 1) {
        // 411번: 둥근 팔걸이 의자 (반원 원목 링 + 테이퍼 살 + 소프트 방석)
        var shR = Math.min(0.45, h * 0.59), ahR = Math.min(0.66, h - 0.02), rr = w * 0.5 - 0.03;
        add(mkCushion(THREE, w - 0.07, 0.046, d - 0.05, { puffY: 0.011, puffZ: 0.007, pinch: 0.24, segX: 8, segY: 3, segZ: 8 }), 'soft', 0, shR - 0.014, 0.01);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (sg) {
          add(mkTaperLeg(THREE, sg[0] * (w * 0.5 - 0.035), 0, sg[1] * (d * 0.5 - 0.035), sg[0] * (w * 0.5 - 0.055), shR - 0.028, sg[1] * (d * 0.5 - 0.055), 0.012, 0.017, 10), 'leg');
        });
        var tr = new THREE.TorusGeometry(rr, 0.017, 10, 28, Math.PI); tr.rotateX(-Math.PI * 0.5); tr.translate(0, ahR, -0.01); applyBoxUV(tr);
        add(tr, 'leg');
        [0.0, 0.25, 0.5, 0.75, 1.0].forEach(function (k0) {
          var a = Math.PI * k0;
          add(mkTaperLeg(THREE, Math.cos(a) * rr * 0.94, shR - 0.01, -0.01 - Math.sin(a) * rr * 0.90, Math.cos(a) * rr, ahR, -0.01 - Math.sin(a) * rr, 0.009, 0.010, 8), 'leg');
        });
      } else {
        // 411번: 사무 · 학생 의자 (5발 스타 베이스 + 캐스터 + 가스 실린더 + 곡면 등받이)
        for (i = 0; i < 5; i++) {
          var ang = i / 5 * Math.PI * 2;
          add(mkTaperLeg(THREE, 0, 0.085, 0, Math.cos(ang) * 0.29, 0.045, Math.sin(ang) * 0.29, 0.018, 0.013, 10), 'leg');
          add(mkTaperLeg(THREE, Math.cos(ang) * 0.29, 0, Math.sin(ang) * 0.29, Math.cos(ang) * 0.29, 0.045, Math.sin(ang) * 0.29, 0.018, 0.016, 10), 'trim');
        }
        add(mkTaperLeg(THREE, 0, 0.075, 0, 0, 0.42, 0, 0.026, 0.024, 14), 'leg');
        add(mkCushion(THREE, 0.50, 0.072, 0.48, { puffY: 0.014, puffZ: 0.010, pinch: 0.22, segX: 8, segY: 4, segZ: 8 }), 'soft', 0, 0.445, 0.02);
        var obh = Math.max(0.32, h - 0.56);
        var ob = mkCushion(THREE, 0.46, obh, 0.058, { puffY: 0.008, puffZ: 0.014, pinch: 0.18, segX: 8, segY: 6, segZ: 3 }); ob.rotateX(-0.12);
        add(ob, 'main', 0, 0.57 + obh * 0.5, -d * 0.5 + 0.06);
        add(mkTaperLeg(THREE, 0, 0.41, -0.10, 0, 0.62, -d * 0.5 + 0.075, 0.020, 0.018, 10), 'leg');
        [-1, 1].forEach(function (sd0) {
          add(mkBevelBox(THREE, 0.024, 0.19, 0.028, 0.005, 1), 'leg', sd0 * 0.27, 0.555, 0);
          add(mkBevelBox(THREE, 0.062, 0.026, 0.26, 0.008, 2), 'leg', sd0 * 0.27, 0.66, 0.02);
        });
      }
    } else if (it.type === 'desk') {
      // 411번: 책상 3종 (가는 네 다리 · 서랍 붙은 책상 · 책장 붙은 학생 책상)
      if (shIdx === 2 && h >= 1.2) {
        var dh = Math.min(0.80, Math.max(0.60, h - 0.985)), hd = 0.30, y0d = dh + 0.23;
        add(mkSwissSlab(THREE, w, d, 0.026, dh, false, 0.018), 'main');
        [-1, 1].forEach(function (sd0) {
          add(mkBevelBox(THREE, 0.022, dh - 0.026, d - 0.02, 0.004, 1), 'main', sd0 * (w * 0.5 - 0.011), (dh - 0.026) * 0.5, 0);
          add(mkBevelBox(THREE, 0.022, h - dh, hd, 0.004, 1), 'main', sd0 * (w * 0.5 - 0.011), dh + (h - dh) * 0.5, -d * 0.5 + hd * 0.5);
        });
        add(mkBevelBox(THREE, w - 0.044, h - y0d, 0.014, 0.003, 1), 'back', 0, y0d + (h - y0d) * 0.5, -d * 0.5 + 0.007);
        add(mkBevelBox(THREE, w - 0.044, 0.022, hd, 0.004, 1), 'main', 0, h - 0.011, -d * 0.5 + hd * 0.5);
        [y0d, y0d + 0.25, y0d + 0.50].forEach(function (ys) { if (ys < h - 0.10) add(mkBevelBox(THREE, w - 0.044, 0.018, hd - 0.01, 0.003, 1), 'main', 0, ys, -d * 0.5 + hd * 0.5); });
      } else {
        add(mkSwissSlab(THREE, w, d, 0.028, h, false, 0.020), 'main');
        if (shIdx === 1) {
          var pwD = Math.min(0.42, w * 0.34), pxD = w * 0.5 - pwD * 0.5 - 0.015;
          add(mkBevelBox(THREE, pwD, h - 0.028, d - 0.055, 0.005, 1), 'main', pxD, (h - 0.028) * 0.5, -0.025);
          addDoors(THREE, add, pxD, pwD - 0.006, 0.03, h - 0.032, d * 0.5 - 0.028, 1, 3, 'main', 0.020, 0.005);
          [-1, 1].forEach(function (sd0) { add(mkBevelBox(THREE, 0.026, h - 0.028, 0.026, 0.004, 1), 'leg', -w * 0.5 + 0.035, (h - 0.028) * 0.5, sd0 * (d * 0.5 - 0.035)); });
        } else {
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (sg) {
            add(mkBevelBox(THREE, 0.026, h - 0.028, 0.026, 0.004, 1), 'leg', sg[0] * (w * 0.5 - 0.035), (h - 0.028) * 0.5, sg[1] * (d * 0.5 - 0.035));
          });
        }
      }
    } else if (it.type === 'display') {
      // 411번: 책장/장식장 3종 (높은/낮은 책장 · 네모 칸 책장)
      if (shIdx === 1) {
        var o4 = 0.04, t4 = 0.016, cols = Math.max(1, Math.round((w - 2 * o4) / 0.335)), rows = Math.max(1, Math.round((h - 2 * o4) / 0.335));
        [-1, 1].forEach(function (sd0) {
          add(mkBevelBox(THREE, o4, h, d, 0.005, 2), 'main', sd0 * (w * 0.5 - o4 * 0.5), h * 0.5, 0);
          add(mkBevelBox(THREE, w - 2 * o4, o4, d, 0.005, 2), 'main', 0, sd0 > 0 ? h - o4 * 0.5 : o4 * 0.5, 0);
        });
        for (i = 1; i < cols; i++) add(mkBevelBox(THREE, t4, h - 2 * o4, d - 0.006, 0.003, 1), 'main', -w * 0.5 + o4 + (w - 2 * o4) * i / cols, h * 0.5, 0);
        for (i = 1; i < rows; i++) add(mkBevelBox(THREE, w - 2 * o4, t4, d - 0.006, 0.003, 1), 'main', 0, o4 + (h - 2 * o4) * i / rows, 0);
      } else {
        var td = 0.020, nSh = Math.max(1, Math.round((h - 0.08) / 0.32) - 1);
        [-1, 1].forEach(function (sd0) { add(mkBevelBox(THREE, td, h, d, 0.004, 2), 'main', sd0 * (w * 0.5 - td * 0.5), h * 0.5, 0); });
        add(mkBevelBox(THREE, w - 2 * td, td, d, 0.004, 2), 'main', 0, h - td * 0.5, 0);
        add(mkBevelBox(THREE, w - 2 * td, 0.06, d - 0.02, 0.004, 1), 'back', 0, 0.03, 0.01);
        add(mkBevelBox(THREE, w - 2 * td, h - td - 0.06, 0.010, 0.002, 1), 'back', 0, 0.06 + (h - td - 0.06) * 0.5, -d * 0.5 + 0.005);
        for (i = 1; i <= nSh; i++) add(mkBevelBox(THREE, w - 2 * td, td, d - 0.012, 0.003, 1), 'main', 0, 0.06 + (h - td - 0.06) * i / (nSh + 1), 0.005);
        if (w > 1.0) add(mkBevelBox(THREE, td, h - td - 0.06, d - 0.012, 0.003, 1), 'main', 0, 0.06 + (h - td - 0.06) * 0.5, 0.005);
      }
    } else if (it.type === 'sink') {
      // 411번: 싱크대 2종 (일자형 + 대면형 아일랜드)
      if (shIdx === 1) {
        var gw = !(it.si && it.si[1] === 1), chS = gw ? Math.max(0.60, h - 0.15) : h, lt = gw ? Math.min(0.20, d * 0.25) : 0, bS = 0.08, tS = 0.04;
        add(mkBevelBox(THREE, w - 0.04, bS, d - 0.06, 0.004, 1), 'back', 0, bS * 0.5, 0);
        add(mkBevelBox(THREE, w, chS - tS - bS, d - 0.02, 0.005, 2), 'main', 0, bS + (chS - tS - bS) * 0.5, 0.01);
        add(mkSwissSlab(THREE, w + 0.02, d - lt + 0.01, tS, chS, false, 0.010), 'main', 0, 0, -lt * 0.5 - 0.005);
        if (gw) {
          add(mkBevelBox(THREE, w, h - chS + tS - 0.03, lt, 0.005, 1), 'main', 0, chS - tS + (h - chS + tS - 0.03) * 0.5, d * 0.5 - lt * 0.5);
          add(mkSwissSlab(THREE, w + 0.04, lt + 0.04, 0.03, h, false, 0.008), 'main', 0, 0, d * 0.5 - lt * 0.5);
        }
        var ydS = chS - tS - 0.16;
        addDoors(THREE, add, 0, w - 0.008, bS + 0.005, ydS, -d * 0.5 + 0.005, Math.max(2, Math.round(w / 0.60)), 1, 'main', 0.018, 0.005);
        addDoors(THREE, add, 0, w - 0.008, ydS + 0.004, chS - tS - 0.006, -d * 0.5 + 0.005, Math.max(2, Math.round(w / 0.80)), 1, 'main', 0.018, 0.005);
        var swS = Math.min(0.80, w * 0.33), sxS = -w * 0.18, sdS = Math.min(0.45, (d - lt) * 0.70), szS = -d * 0.5 + 0.06 + sdS * 0.5, fzS = szS + sdS * 0.5 + 0.06;
        add(mkBevelBox(THREE, swS, 0.014, sdS, 0.006, 2), 'leg', sxS, chS + 0.006, szS);
        add(mkTaperLeg(THREE, sxS, chS, fzS, sxS, chS + 0.28, fzS, 0.014, 0.011, 12), 'leg');
        add(mkTaperLeg(THREE, sxS, chS + 0.28, fzS, sxS, chS + 0.25, fzS - 0.17, 0.011, 0.010, 12), 'leg');
      } else {
        add(mkBevelBox(THREE, w - 0.04, 0.08, d - 0.08, 0.004, 1), 'back', 0, 0.04, -0.02);
        add(mkBevelBox(THREE, w, h - 0.12, d - 0.06, 0.005, 2), 'main', 0, 0.08 + (h - 0.12) * 0.5, -0.03);
        addDoors(THREE, add, 0, w - 0.008, 0.085, h - 0.048, d * 0.5 - 0.032, Math.max(2, Math.round(w / 0.60)), 1, 'main', 0.018, 0.005);
        add(mkSwissSlab(THREE, w + 0.01, d, 0.04, h, false, 0.010), 'main');
        var sw0 = Math.min(0.80, w * 0.36), sx0 = w * 0.15;
        add(mkBevelBox(THREE, sw0, 0.014, d * 0.60, 0.006, 2), 'leg', sx0, h + 0.006, 0.02);
        add(mkTaperLeg(THREE, sx0, h, -d * 0.32, sx0, h + 0.28, -d * 0.32, 0.014, 0.011, 12), 'leg');
        add(mkTaperLeg(THREE, sx0, h + 0.28, -d * 0.32, sx0, h + 0.25, -d * 0.14, 0.011, 0.010, 12), 'leg');
        if (ctx && ctx.sinkUpper && ctx.sinkUpper.length) {
          ctx.sinkUpper.forEach(function (u) {
            add(mkBevelBox(THREE, u[0], u[1], u[2] - 0.016, 0.005, 1), 'main', u[3], u[4], u[5] - 0.008);
            addDoors(THREE, add, u[3], u[0] - 0.006, u[4] - u[1] * 0.5 + 0.004, u[4] + u[1] * 0.5 - 0.004, u[5] + u[2] * 0.5 - 0.008, Math.max(1, Math.round(u[0] / 0.50)), 1, 'main', 0.016, 0.005);
          });
        }
      }
    } else if (it.type === 'aircon') {
      // 411·498번: 에어컨 3종 (슬림 오브제 타워형 · 벽걸이형 · 초슬림 천장형 1-Way)
      if (shIdx === 0) {
        var hA = Math.max(0.25, h), baseH = Math.min(0.020, hA * 0.10), yDiv = Math.max(baseH + 0.06, hA * 0.34);
        var dBack = d * 0.78, wBack = w * 0.92, zBack = -d * 0.5 + dBack * 0.5, rB = Math.min(wBack, dBack) * 0.22;
        var dFront = Math.max(0.028, d * 0.24), zFront = d * 0.5 - dFront * 0.5, rF = Math.min(w, dFront) * 0.34;
        add(mkRoundCol(THREE, w * 0.78, baseH, d * 0.74, rB * 0.7, 0.002), 'leg', 0, baseH * 0.5, -d * 0.04);
        add(mkRoundCol(THREE, wBack, Math.max(0.10, hA - baseH - 0.004), dBack, rB, 0.004), 'soft', 0, baseH + (hA - baseH) * 0.5, zBack);
        add(mkRoundCol(THREE, w, Math.max(0.04, yDiv - baseH - 0.005), dFront, rF, 0.003), 'main', 0, baseH + (yDiv - baseH) * 0.5, zFront);
        add(mkRoundCol(THREE, w, Math.max(0.06, hA - yDiv - 0.005), dFront, rF, 0.003), 'main', 0, yDiv + (hA - yDiv) * 0.5, zFront);
        add(mkBevelBox(THREE, w * 0.94, 0.004, 0.006, 0.001, 1), 'vent', 0, yDiv, d * 0.5 - 0.003);
        var slH = Math.max(0.10, (hA - yDiv) * 0.74), slW = clamp(w * 0.044, 0.011, 0.018), slX = w * 0.5 - Math.max(0.028, w * 0.11), slY = yDiv + (hA - yDiv) * 0.50;
        [-1, 1].forEach(function (sd0) { add(mkBevelBox(THREE, slW, slH, 0.006, 0.002, 1), 'vent', sd0 * slX, slY, d * 0.5 - 0.002); });
        add(mkBevelBox(THREE, Math.min(0.036, w * 0.10), 0.014, 0.004, 0.0015, 1), 'led', 0, yDiv + (hA - yDiv) * 0.74, d * 0.5 + 0.0005);
      } else if (shIdx === 1) {
        nosh = true;
        var hW = Math.min(Math.max(0.18, h), Math.min(0.45, Math.max(0.20, RH - 0.50))), yTopW = Math.min(RH - 0.16, 2.26), y0W = Math.max(0.45, yTopW - hW), uhW = hW * 0.75, lhW = hW - uhW;
        add(mkBevelBox(THREE, w, uhW, d, 0.018, 3), 'main', 0, y0W + lhW + uhW * 0.5, 0);
        add(mkBevelBox(THREE, w - 0.014, lhW, d * 0.84, 0.010, 2), 'soft', 0, y0W + lhW * 0.5, -d * 0.08);
        add(mkBevelBox(THREE, w * 0.86, Math.max(0.030, hW * 0.14), 0.016, 0.004, 1), 'vent', 0, y0W + lhW * 0.60, d * 0.41);
        var vane = mkBevelBox(THREE, w * 0.84, 0.012, 0.034, 0.003, 1); vane.rotateX(0.36);
        add(vane, 'soft', 0, y0W + lhW * 0.34, d * 0.44);
        add(mkBevelBox(THREE, w * 0.82, 0.008, d * 0.40, 0.002, 1), 'grill', 0, y0W + hW + 0.001, -d * 0.12);
        add(mkBevelBox(THREE, 0.056, 0.022, 0.005, 0.002, 1), 'vent', w * 0.32, y0W + hW * 0.50, d * 0.5 + 0.001);
      } else {
        nosh = true;
        var tC = Math.max(0.012, Math.min(0.020, h || 0.016)), ybC = RH - tC;      // 498번: 천장 밀착 초슬림 1-Way 매립 패널
        add(mkRoundCol(THREE, w, tC, d, Math.min(w, d) * 0.08, 0.002), 'main', 0, RH - tC * 0.5, 0);
        add(mkBevelBox(THREE, w * 0.94, 0.003, d * 0.86, 0.001, 1), 'soft', 0, ybC - 0.0005, 0);
        add(mkBevelBox(THREE, w * 0.88, 0.004, d * 0.13, 0.001, 1), 'vent', 0, ybC - 0.0015, d * 0.27);
        var vnC = mkBevelBox(THREE, w * 0.86, 0.004, d * 0.09, 0.001, 1); vnC.rotateX(0.14);
        add(vnC, 'soft', 0, ybC - 0.0035, d * 0.27);
        add(mkBevelBox(THREE, w * 0.86, 0.003, d * 0.18, 0.001, 1), 'grill', 0, ybC - 0.0015, -d * 0.20);
      }
    } else if (it.type === 'tv') {
      // 411번: TV 3종 (벽걸이 · 받침 스탠드 · 이동식 스탠바이미/이젤)
      var addPanel = function (pw, ph, py0, pz0, pt) {
        add(mkBevelBox(THREE, pw, ph, pt, 0.006, 2), 'trim', 0, py0 + ph * 0.5, pz0);
        add(mkBevelBox(THREE, pw - 0.016, ph - 0.016, 0.004, 0.002, 1), 'screen', 0, py0 + ph * 0.5, pz0 + pt * 0.5 + 0.001);
      };
      if (shIdx === 0) {
        nosh = true;
        var y0T = Math.min(Math.max(0.62, (it.sup || 0) + 0.12), RH - h - 0.05);
        addPanel(w, h, y0T, -d * 0.5 + 0.018, 0.026);
      } else if (shIdx === 1) {
        var sup = it.sup || 0; if (sup) nosh = true;
        add(mkSwissSlab(THREE, 0.44, 0.30, 0.020, sup + 0.020, false, 0.025), 'leg');
        add(mkBevelBox(THREE, 0.065, 0.16, 0.032, 0.006, 2), 'leg', 0, sup + 0.10, -0.04);
        addPanel(w, h, sup + 0.06, -0.02, 0.026);
      } else if (furOpt && furOpt.k === 'easel') {
        var phE = 0.73, y0E = h - phE;
        addPanel(w, phE, y0E, 0.03, 0.052);
        [-1, 1].forEach(function (sd0) {
          add(mkTaperLeg(THREE, sd0 * (w * 0.5 - 0.10), 0, d * 0.5 - 0.05, sd0 * (w * 0.5 - 0.14), y0E + 0.05, 0.03, 0.013, 0.011, 12), 'leg');
          add(mkTaperLeg(THREE, sd0 * (w * 0.5 - 0.14), 0, -d * 0.5 + 0.03, sd0 * (w * 0.5 - 0.14), h - 0.02, -0.005, 0.013, 0.011, 12), 'leg');
        });
      } else {
        var phM = 0.37;
        add(mkSwissSlab(THREE, d, d, 0.030, 0.030, true), 'leg');
        add(mkTaperLeg(THREE, 0, 0.028, -0.02, 0, h - phM * 0.5, -0.02, 0.020, 0.017, 16), 'leg');
        addPanel(w, phM, h - phM, 0.01, 0.036);
      }
    } else if (it.type === 'purifier') {
      // 411번: 공기청정기 2종 (원통 2단 · 네모 큐브 1/2단)
      if (shIdx === 0) {
        var midP = h * 0.50;
        add(mkSwissSlab(THREE, w, w, midP - 0.010, midP - 0.005, true), 'main');
        add(mkSwissSlab(THREE, w * 0.80, w * 0.80, 0.016, midP + 0.008, true), 'vent');
        add(mkSwissSlab(THREE, w, w, h - 0.10 - midP - 0.008, h - 0.10, true), 'main');
        add(mkSwissSlab(THREE, w * 0.82, w * 0.82, 0.095, h, true), 'trim');
      } else {
        var rQ = Math.min(w, d) * 0.14;
        if (h > 0.60) {
          add(mkRoundCol(THREE, w, h * 0.5 - 0.004, d, rQ, 0.006), 'main', 0, h * 0.25 - 0.002, 0);
          add(mkRoundCol(THREE, w, h * 0.5 - 0.004, d, rQ, 0.006), 'main', 0, h * 0.75 + 0.002, 0);
        } else {
          add(mkRoundCol(THREE, w, h, d, rQ, 0.008), 'main', 0, h * 0.5, 0);
        }
        add(mkSwissSlab(THREE, Math.min(w, d) * 0.64, Math.min(w, d) * 0.64, 0.008, h + 0.003, true), 'grill');
      }
    } else if (it.type === 'fridge') {
      // 411번: 냉장고 3종 (키친핏 4도어 · 4도어+김치냉장고 · 2도어 — 실제 음각 도어 틈새)
      var addFridge = function (fw, fx, doors) {
        add(mkBevelBox(THREE, fw - 0.02, 0.055, d - 0.06, 0.004, 1), 'back', fx, 0.0275, -0.02);
        add(mkBevelBox(THREE, fw, h - 0.055, d - 0.028, 0.006, 2), 'main', fx, 0.055 + (h - 0.055) * 0.5, -0.014);
        var zf = d * 0.5 - 0.014;
        if (doors === 4) {
          var yb = h * 0.42;
          addDoors(THREE, add, fx, fw - 0.006, 0.06, yb - 0.003, zf, 2, 1, 'main', 0.024, 0.006);
          addDoors(THREE, add, fx, fw - 0.006, yb + 0.003, h - 0.004, zf, 2, 1, 'main', 0.024, 0.006);
        } else if (doors === 2) {
          var y2 = h * 0.37;
          addDoors(THREE, add, fx, fw - 0.006, 0.06, y2 - 0.003, zf, 1, 1, 'main', 0.024, 0.006);
          addDoors(THREE, add, fx, fw - 0.006, y2 + 0.003, h - 0.004, zf, 1, 1, 'main', 0.024, 0.006);
        } else {
          addDoors(THREE, add, fx, fw - 0.006, 0.06, h * 0.36 - 0.003, zf, 1, 1, 'main', 0.024, 0.006);
          addDoors(THREE, add, fx, fw - 0.006, h * 0.36 + 0.003, h * 0.68 - 0.003, zf, 1, 1, 'main', 0.024, 0.006);
          addDoors(THREE, add, fx, fw - 0.006, h * 0.68 + 0.003, h - 0.004, zf, 1, 1, 'main', 0.024, 0.006);
        }
      };
      if (shIdx === 1) { var fa = w * 0.57, fb2 = w - fa - 0.008; addFridge(fa, -w * 0.5 + fa * 0.5, 4); addFridge(fb2, w * 0.5 - fb2 * 0.5, 3); }
      else if (shIdx === 2) addFridge(w, 0, 2);
      else addFridge(w, 0, 4);
    } else if (it.type === 'styler') {
      // 411번: 의류관리기 (3벌 · 5벌 대용량 — 베벨 본체 + 전면 매립 도어 + 상단 디스플레이)
      add(mkBevelBox(THREE, w - 0.02, 0.035, d - 0.04, 0.004, 1), 'back', 0, 0.0175, -0.01);
      add(mkBevelBox(THREE, w, h - 0.035, d - 0.024, 0.007, 2), 'main', 0, 0.035 + (h - 0.035) * 0.5, -0.012);
      add(mkBevelBox(THREE, w - 0.012, h - 0.045, 0.022, 0.005, 2), 'main', 0, 0.038 + (h - 0.045) * 0.5, d * 0.5 - 0.011);
      add(mkBevelBox(THREE, w * 0.42, 0.022, 0.004, 0.002, 1), 'vent', 0, h - 0.16, d * 0.5 + 0.001);
    } else if (it.type === 'stand') {
      if (shIdx === 0) {
        // 스탠드 · 위로 비추는 스탠드
        add(mkSwissSlab(THREE, 0.22, 0.22, 0.022, 0.022, true), 'leg');
        add(mkTaperLeg(THREE, 0, 0.020, 0, 0, h - 0.16, 0, 0.011, 0.009, 14), 'leg');
        add(mkLatheShell(THREE, [[0.028, h - 0.18], [0.055, h - 0.12], [0.118, h - 0.015], [0.122, h], [0.114, h], [0.050, h - 0.115], [0.024, h - 0.175]], 32), 'shade');
      } else if (furOpt && furOpt.k === 'cone') {
        // 스탠드 · 높은 원뿔 갓
        add(mkSwissSlab(THREE, 0.33, 0.33, 0.022, 0.022, true), 'leg');
        add(mkTaperLeg(THREE, 0, 0.020, 0, 0, h - 0.16, 0, 0.011, 0.009, 14), 'leg');
        add(mkTaperLeg(THREE, 0, h - 0.17, 0, 0, h - 0.13, 0.06, 0.008, 0.007, 10), 'leg');
        var cg = mkLatheShell(THREE, [[0.155, -0.13], [0.046, 0.12], [0.042, 0.12], [0.149, -0.13]], 30);
        cg.rotateX(0.34);
        add(cg, 'shade', 0, h - 0.14, 0.06);
      } else {
        // 스탠드 · 버섯 갓 (판텔라 모던 돔)
        add(mkSwissSlab(THREE, 0.34, 0.34, 0.024, 0.024, true), 'leg');
        add(mkTaperLeg(THREE, 0, 0.020, 0, 0, 0.09, 0, 0.035, 0.014, 18), 'leg');
        add(mkTaperLeg(THREE, 0, 0.085, 0, 0, h - 0.10, 0, 0.013, 0.011, 14), 'leg');
        var prof = [], zb = h - 0.155, dh = 0.155, rm = 0.25, rn = 10, k0, phi;
        for (k0 = 0; k0 <= rn; k0++) { phi = (k0 / rn) * Math.PI * 0.49; prof.push([Math.cos(phi) * rm, zb + Math.sin(phi) * dh]); }
        for (k0 = rn; k0 >= 0; k0--) { phi = (k0 / rn) * Math.PI * 0.49; prof.push([Math.max(0.004, Math.cos(phi) * rm - 0.008), zb + Math.sin(phi) * dh - 0.005 * Math.sin(phi)]); }
        add(mkLatheShell(THREE, prof, 34), 'shade');
      }
    }

    bakePartsAO(THREE, parts);
    return { parts: parts, nosh: nosh };
  }

  function build(THREE, renderer, it, ctx) {
    if (!supports(it, ctx.shIdx)) return null;
    var res = makeParts(THREE, it, ctx.shIdx, ctx.furOpt, ctx), parts = res.parts;
    if (!parts.length) return null;
    var g = new THREE.Group(), meshes = [], matCache = {};
    var getMat = function (slot) {
      if (matCache[slot]) return matCache[slot];
      var tk = texKind(it, ctx.shIdx, slot);
      if (ctx.makeFurnMat) return (matCache[slot] = ctx.makeFurnMat(slot, tk, !!(ctx.fixedSlot[slot] || slot === 'shade')));      // 425번: 통합 재질 공장(mat3d.js) 경유
      var m = ctx.matFn(slot).clone();
      m.userData.own = true;
      m.vertexColors = true;
      if (tk && (it.hex || ctx.fixedSlot[slot] || slot === 'shade')) {
        var tx = getTex(THREE, renderer, tk, ctx.invalidate);
        m.normalMap = tx.n;
        var isApp = !!APPLIANCE[it.type];
        var ns = isApp ? 0.18 : (tk === 'fabric' ? 0.52 : tk === 'wood' ? 0.42 : 0.30);
        m.normalScale = new THREE.Vector2(ns, ns);
        m.roughnessMap = tx.r;
      }
      if (slot === 'screen') { m.roughness = 0.14; m.metalness = 0.15; }
      else if (slot === 'mirror') { m.roughness = 0.08; m.metalness = 0.78; }
      else if (slot === 'led') { m.emissive = new THREE.Color('#E8F2FF'); m.emissiveIntensity = 0.75; }
      if (slot === 'shade') m.side = THREE.DoubleSide;
      return (matCache[slot] = m);
    };
    parts.forEach(function (p) {
      var m = new THREE.Mesh(p.geo, getMat(p.slot));
      m.castShadow = !it.ghost; m.receiveShadow = !it.ghost;
      m.position.set(p.x, p.y, p.z);
      m.userData.fur = it.id;
      g.add(m); meshes.push(m);
    });
    // 터치·드래그·넓이 측정용 경량 히트박스 1개 (layers 1 — 411번: 벽걸이·천장형 높이 일치)
    var lift = ctx.lift || 0, hy = lift + it.h * 0.5;
    if (it.type === 'aircon' && ctx.shIdx === 2) hy = (ctx.roomH || 2.35) - Math.max(0.016, it.h) * 0.5;      // 498번: 초슬림 천장형 높이 일치
    else if (it.type === 'aircon' && ctx.shIdx === 1) hy = Math.min((ctx.roomH || 2.35) - 0.16, 2.26) - Math.min(0.45, Math.max(0.18, it.h)) * 0.5;
    else if (it.type === 'tv' && ctx.shIdx === 0) hy = Math.min(Math.max(0.62, (it.sup || 0) + 0.12), (ctx.roomH || 2.35) - it.h - 0.05) + it.h * 0.5;
    else if (it.type === 'tv' && ctx.shIdx === 1) hy = (it.sup || 0) + 0.06 + it.h * 0.5;
    var hitG = new THREE.BoxGeometry(Math.max(0.05, it.w), Math.max(0.05, it.h), Math.max(0.05, it.d));
    var im = new THREE.Mesh(hitG, ctx.idMat); im.layers.set(1); im.position.set(0, hy, 0);
    g.add(im);
    // 선택 시 바닥에만 깔끔한 선택 테두리(검은 모형 윤곽선 제거)
    if (ctx.picked && !res.nosh) {
      var bx = it.w * 0.5 + 0.025, bz = it.d * 0.5 + 0.025, rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute([-bx, 0.006, -bz, bx, 0.006, -bz, bx, 0.006, bz, -bx, 0.006, bz, -bx, 0.006, -bz], 3));
      var rl = new THREE.Line(rg, ctx.selMat); rl.renderOrder = 2; g.add(rl);
    }
    if (!it.ghost && !res.nosh && ctx.gshAt) g.add(ctx.gshAt(it.w, it.d, 0, 0, lift > 0 ? 0.55 : 0.95));
    if (!it.ghost && !res.nosh && ctx.gshLegAt && !(lift > 0)) parts.forEach(function (p) {      /* 483번: 다리 끝 접지 그늘 — 'leg' 조각 가운데 아래 끝이 바닥(1 cm 안)이고 바닥 굵기가 12 cm 안인 것만(받침 판 · 띄운 가구는 뺌). 가구 종류마다 자리를 적지 않음 */
      if (p.slot !== 'leg' || !p.geo || !p.geo.attributes || !p.geo.attributes.position) return;
      var pa = p.geo.attributes.position, n = pa.count, y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, i, yy;
      for (i = 0; i < n; i++) { yy = pa.getY(i) + p.y; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      if (!(y0 < 0.01)) return;
      for (i = 0; i < n; i++) { if (pa.getY(i) + p.y > y0 + 0.004) continue; var xx = pa.getX(i) + p.x, zz = pa.getZ(i) + p.z; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (zz < z0) z0 = zz; if (zz > z1) z1 = zz; }
      var a = Math.max(x1 - x0, z1 - z0) * 0.5;
      if (a > 0.003 && a <= 0.06) g.add(ctx.gshLegAt((x0 + x1) * 0.5, (z0 + z1) * 0.5, a, y1 - y0));
    });
    return { g: g, meshes: meshes };
  }

  global.RedamFurn3D = {
    supports: supports,
    build: build,
    countShapes: function () { var c = 0; for (var k in SUPPORTED) c += SUPPORTED[k].length; return c; },
    texturesLoaded: function () { return TEX_CACHE ? Object.keys(TEX_CACHE) : []; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
