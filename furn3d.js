(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['furn3d.js']='20261439';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// furn3d.js — 입체 방 고도화 2단계(409번 · 결정 #670): 블렌더 5.3에서 검증한 핵심 6종(17개 모양) 3D 가구 정밀 조형 + 실시간 3D 구석 그림자(AO) + 5종 공용 PBR 재질
//  좌표계(room3d.js와 동일): X = 폭(-w/2..+w/2), Y = 높이(바닥 0..+h), Z = 앞뒤(등/벽쪽 -d/2, 앞/사람쪽 +d/2), 단위 m
(function (global) {
  'use strict';

  var TEX_CACHE = null;
  var TEX_LOADER = null;
  var SUPPORTED = {
    sofa: [0, 1, 2],
    bed: [0, 1],
    ctable: [0, 1, 2],
    cab: [1, 2],
    table: [0, 1, 2],
    chair: [0],
    stand: [0, 1]
  };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function supports(it, shIdx) {
    if (!it || !it.type) return false;
    var list = SUPPORTED[it.type];
    return !!list && list.indexOf(shIdx) >= 0;
  }

  function texKind(it, shIdx, slot) {
    var tp = it.type;
    if (slot === 'leg' || slot === 'trim') return tp === 'chair' || (tp === 'table' && shIdx === 2) ? 'wood' : 'metal';
    if (slot === 'soft' || slot === 'linen' || slot === 'shade') return 'fabric';
    if (tp === 'sofa') return 'fabric';
    if (tp === 'ctable') return shIdx === 0 ? 'ceramic' : 'wood';
    if (tp === 'table') return shIdx === 2 ? 'wood' : 'ceramic';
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

  // ───── 고급 조형 프리미티브 ─────
  function mkBevelBox(THREE, sx, sy, sz, bevel, segs) {
    sx = Math.max(0.006, sx); sy = Math.max(0.006, sy); sz = Math.max(0.006, sz);
    var r = Math.min(bevel || 0.012, sx * 0.36, sy * 0.36, sz * 0.36);
    var bSeg = segs || 2;
    var iw = Math.max(0.002, sx - 2 * r), ih = Math.max(0.002, sy - 2 * r), id = Math.max(0.002, sz - 2 * r);
    var sh = new THREE.Shape(), hw = iw * 0.5, hh = ih * 0.5;
    sh.moveTo(-hw, -hh); sh.lineTo(hw, -hh); sh.lineTo(hw, hh); sh.lineTo(-hw, hh); sh.closePath();
    var g = new THREE.ExtrudeGeometry(sh, { depth: id, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: bSeg, curveSegments: 4 });
    g.translate(0, 0, -id * 0.5);
    g.computeVertexNormals();
    return applyBoxUV(g);
  }

  // 유기적 소파 방석 · 등받이 · 헤드보드 쿠션 (슈퍼엘립소이드 + 크라운 팽창 + 위쪽 테이퍼 + 미세 천 주름)
  function mkCushion(THREE, sx, sy, sz, o) {
    o = o || {};
    var segX = o.segX || 10, segY = o.segY || 6, segZ = o.segZ || 8;
    var g = new THREE.BoxGeometry(2, 2, 2, segX, segY, segZ);
    var pos = g.attributes.position, hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    var puffY = o.puffY || 0.016, puffZ = o.puffZ || 0.012, pinch = o.pinch != null ? o.pinch : 0.16, taperZ = o.taperZ || 0;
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
    return applyBoxUV(g);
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
    return applyBoxUV(g);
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

  // ───── 17개 모델 빌더 (실측 치수 it.w · it.d · it.h 100% 실시간 반영) ─────
  function makeParts(THREE, it, shIdx, furOpt) {
    var parts = [], w = it.w, d = it.d, h = it.h, i, cx, s;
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
      } else {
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
      } else {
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
      } else {
        // 거실장 · 다리형 거실장
        var lgC = Math.min(0.15, h * 0.30), tt = 0.022, bhC = Math.max(0.12, h - lgC - tt), uh = Math.min(0.10, bhC * 0.35), lh = bhC - uh - 0.005;
        var nd2 = Math.max(2, Math.round(w / 0.50)), dw2 = (w - 0.028) / nd2, sw2 = (w - 0.028) * 0.5;
        add(mkBevelBox(THREE, w, tt, d, 0.005, 2), 'main', 0, h - tt * 0.5, 0);
        add(mkBevelBox(THREE, w - 0.02, bhC, d - 0.036, 0.004, 1), 'main', 0, lgC + bhC * 0.5, -0.008);
        for (i = 0; i < 2; i++) add(mkBevelBox(THREE, sw2 - 0.005, uh - 0.004, 0.020, 0.003, 1), 'main', -(w - 0.028) * 0.5 + sw2 * (i + 0.5), lgC + lh + 0.005 + uh * 0.5, d * 0.5 - 0.020);
        for (i = 0; i < nd2; i++) add(mkBevelBox(THREE, dw2 - 0.005, lh - 0.004, 0.020, 0.003, 1), 'main', -(w - 0.028) * 0.5 + dw2 * (i + 0.5), lgC + lh * 0.5, d * 0.5 - 0.020);
        var lxC = w * 0.5 - 0.07, lzC = d * 0.5 - 0.06;
        [[-lxC, -lzC], [lxC, -lzC], [-lxC, lzC], [lxC, lzC]].forEach(function (p) { add(mkTaperLeg(THREE, p[0] * 1.02, 0, p[1] * 1.04, p[0], lgC + 0.01, p[1], 0.011, 0.018, 10), 'leg'); });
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
    return parts;
  }

  function build(THREE, renderer, it, ctx) {
    if (!supports(it, ctx.shIdx)) return null;
    var parts = makeParts(THREE, it, ctx.shIdx, ctx.furOpt);
    if (!parts.length) return null;
    var g = new THREE.Group(), meshes = [], matCache = {};
    var getMat = function (slot) {
      if (matCache[slot]) return matCache[slot];
      var m = ctx.matFn(slot).clone();
      m.userData.own = true;
      m.vertexColors = true;
      var tk = texKind(it, ctx.shIdx, slot);
      if (it.hex || ctx.fixedSlot[slot] || slot === 'shade') {
        var tx = getTex(THREE, renderer, tk, ctx.invalidate);
        m.normalMap = tx.n;
        var ns = tk === 'fabric' ? 0.52 : tk === 'wood' ? 0.42 : 0.30;
        m.normalScale = new THREE.Vector2(ns, ns);
        m.roughnessMap = tx.r;
      }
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
    // 터치·드래그·넓이 측정용 경량 히트박스 1개 (layers 1)
    var lift = ctx.lift || 0;
    var hitG = new THREE.BoxGeometry(Math.max(0.05, it.w), Math.max(0.05, it.h), Math.max(0.05, it.d));
    var im = new THREE.Mesh(hitG, ctx.idMat); im.layers.set(1); im.position.set(0, lift + it.h * 0.5, 0);
    g.add(im);
    // 선택 시 바닥에만 깔끔한 선택 테두리(검은 모형 윤곽선 제거)
    if (ctx.picked) {
      var bx = it.w * 0.5 + 0.025, bz = it.d * 0.5 + 0.025, rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute([-bx, 0.006, -bz, bx, 0.006, -bz, bx, 0.006, bz, -bx, 0.006, bz, -bx, 0.006, -bz], 3));
      var rl = new THREE.Line(rg, ctx.selMat); rl.renderOrder = 2; g.add(rl);
    }
    if (!it.ghost && ctx.gshAt) g.add(ctx.gshAt(it.w, it.d, 0, 0, lift > 0 ? 0.55 : 0.95));
    return { g: g, meshes: meshes };
  }

  global.RedamFurn3D = {
    supports: supports,
    build: build,
    texturesLoaded: function () { return TEX_CACHE ? Object.keys(TEX_CACHE) : []; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
