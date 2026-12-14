(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['room3d-panel.js']='20261529';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// room3d-panel.js — 입체 방 화면 글 묶음(코드 정리 4단계 · 문서 #1021 · AI 할 일 #274)
//  room3d.js 엔진에서 화면 글 함수 65개(오른쪽 판 · 아래 띠 · 물음 칸 · 숫자 칸 · 마감 칸 · 창밖 · 층 · 샤시 고르기 · 달 · 시간 바퀴 · 손님 화면 글)를 옮겨 왔습니다. 함수 글은 그대로입니다.
//  상태 값은 엔진에 그대로 있고, 여기서는 R3E.이름으로 읽고 씁니다(R3E = 엔진이 넘겨주는 창구 — 다른 묶음의 함수도 R3E로 부릅니다).
//  엔진에 남은 함수(clamp · invalidate 등)는 맨 위에서 같은 이름으로 받아 둡니다. 물음 차례를 세는 작은 도우미(answered · skip · firstOpen 등)는 저장 · 조작도 쓰므로 엔진에 둡니다.
(function () {
  'use strict';
  window.RedamRoom3DPanel = function (R3E) {
  var $ = R3E.$, answered = R3E.answered, bkNow = R3E.bkNow, boxSeg = R3E.boxSeg, canEdit = R3E.canEdit, canStep = R3E.canStep, clamp = R3E.clamp, cm = R3E.cm, colorOf = R3E.colorOf, dims = R3E.dims, enrichAppFab = R3E.enrichAppFab, esc = R3E.esc, fgrpNow = R3E.fgrpNow, flrCtrlHtml = R3E.flrCtrlHtml, flrNla = R3E.flrNla, flrNow = R3E.flrNow, flrNum = R3E.flrNum, gkey = R3E.gkey, groups = R3E.groups, hexOk = R3E.hexOk, hrDraw = R3E.hrDraw, hrSpan = R3E.hrSpan, invalidate = R3E.invalidate, kindNow = R3E.kindNow, lvNow = R3E.lvNow, moDraw = R3E.moDraw, moNow = R3E.moNow, moldOnNow = R3E.moldOnNow, pack = R3E.pack, paintLamp = R3E.paintLamp, pre = R3E.pre, railOnNow = R3E.railOnNow, recKind = R3E.recKind, render = R3E.render, restoreOpen = R3E.restoreOpen, roomReady = R3E.roomReady, sashHexNow = R3E.sashHexNow, scnBtnsHtml = R3E.scnBtnsHtml, scnDef = R3E.scnDef, scnMaxFlr = R3E.scnMaxFlr, scnNow = R3E.scnNow, scnParse = R3E.scnParse, selItem = R3E.selItem, slices = R3E.slices, snap = R3E.snap, stepOf = R3E.stepOf, takePhotoUi = R3E.takePhotoUi, tmGoTo = R3E.tmGoTo, tmNow = R3E.tmNow, tween = R3E.tween, wallsUsed = R3E.wallsUsed, winsNow = R3E.winsNow, wlen = R3E.wlen;

  function topic() { return ''; }      // 258번: 한 공간만 다룬다
  function title(k) {
    var tp = topic(), nm = R3E.HOST.name || R3E.A.type || '', bl = (R3E.A.kind || recKind()) === 'blind';
    switch (k) {
      case 'type': return '어느 공간의 창인가요?';
      case 'room': return '공간 크기'; case 'win': return '창 크기'; case 'box': return '커튼박스'; case 'dir': return '창 방향'; case 'view': return '창밖 · 층수';
      case 'color': return '벽 · 바닥 색'; case 'fur': return '큰 가구';
      case 'light': return tp ? tp + ' 빛을 어느 정도 가릴까요?' : '빛은 어느 정도 가릴까요?';
      case 'gaze': return tp ? tp + ' 바깥 시선을 어느 정도 가릴까요?' : '바깥 시선은 어느 정도 가릴까요?';
      case 'feel': return (nm ? nm + ' ' : '') + (bl ? '블라인드는' : '커튼은') + ' 어떤 분위기가 좋으세요?';
      case 'dtex': return '겉커튼은 어떤 질감이 좋으세요?';
      case 'stex': return '속커튼은 어떤 질감이 좋으세요?';
      case 'bkind': return nm ? nm + '에는 어떤 블라인드가 좋으세요?' : '어떤 블라인드가 좋으세요?';
      default: return '';
    }
  }
  function label(list, v) { for (var i = 0; i < list.length; i++) if (list[i][0] === v) return list[i][2] || list[i][1]; return ''; }
  function lockHint() {      // 391번: 잠긴 창문 · 가구를 건드리면 자물쇠 단추를 잠깐 강조
    var el = $('lock'); if (!el) return;
    el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
    clearTimeout(R3E.LOCK_T); R3E.LOCK_T = setTimeout(function () { if (el) el.classList.remove('pulse'); R3E.LOCK_T = 0; }, 500);
  }
  function showNote(msg, canUndo) {
    var el = $('note'); if (!el || !msg) return;
    clearTimeout(R3E.NOTE_T); clearTimeout(R3E.NOTE_H);
    if (canUndo) {
      el.classList.add('with-act');
      el.innerHTML = '<span>' + esc(msg) + '</span><button type="button" class="nact" id="r3d-note-undo">되돌리기</button>';
    } else {
      el.classList.remove('with-act');
      el.textContent = msg;
    }
    el.hidden = false;
    void el.offsetWidth; el.classList.add('on');
    R3E.NOTE_T = setTimeout(function () {
      if (el) { el.classList.remove('on'); R3E.NOTE_H = setTimeout(function () { if (el && !el.classList.contains('on')) { el.hidden = true; el.classList.remove('with-act'); } R3E.NOTE_H = 0; }, 220); }
      R3E.NOTE_T = 0;
    }, canUndo ? 5200 : 3600);
  }
  function sashOptsHtml() {
    var cur = sashHexNow().toLowerCase(), list = [];
    if (R3E.SASH_MEAS && hexOk(R3E.SASH_MEAS.hex)) list.push({ n: '측정 색', hex: R3E.SASH_MEAS.hex });
    R3E.SASH_COLS.forEach(function (o) { list.push(o); });
    return list.map(function (o) {
      var on = cur === o.hex.toLowerCase();
      return '<button type="button" class="sashopt' + (on ? ' on' : '') + '" data-sashpick="' + o.hex + '"><i class="sw" style="background:' + o.hex + '"></i><span>' + o.n + '</span></button>';
    }).join('');
  }
  function syncFlrDom(fln, maxFlr) {
    var mx = String(maxFlr || 25);
    [].forEach.call(R3E.root.querySelectorAll('[data-flrrng]'), function (el) { if (el.max !== mx) el.max = mx; if (+el.value !== fln) el.value = fln; });
    [].forEach.call(R3E.root.querySelectorAll('[data-flrval]'), function (el) { el.textContent = fln + '층'; });
  }
  function scnPaint() {
    var sk = scnNow(), sd = scnDef(sk), fln = flrNow(), p = $('scnp'), sh = sashHexNow().toLowerCase(), mo = moldOnNow() ? '1' : '0', rl = railOnNow() ? '1' : '0', vr = R3E.verPick();
    syncFlrDom(fln, sd.max);
    [].forEach.call(R3E.root.querySelectorAll('[data-scnpick]'), function (el) { el.classList.toggle('on', el.dataset.scnpick === sk); });      // 423번
    if (p) {
      [].forEach.call(p.querySelectorAll('[data-moldpick]'), function (el) { el.classList.toggle('on', el.dataset.moldpick === mo); });      // 408번
      [].forEach.call(p.querySelectorAll('[data-railpick]'), function (el) { el.classList.toggle('on', el.dataset.railpick === rl); });      // 410번
      [].forEach.call(p.querySelectorAll('[data-verpick]'), function (el) { el.classList.toggle('on', el.dataset.verpick === vr); });      // 베란다
      var scns = $('scns'); if (scns) scns.innerHTML = sashOptsHtml();
    }
    var b = $('scn'); if (b) b.classList.toggle('on', sk !== 'apt' || fln !== sd.def || sh !== '#fbfaf7' || !moldOnNow() || !railOnNow() || R3E.C.ver != null);
  }
  function scnOpen(b) {
    R3E.SCNP = !!b;
    if (R3E.SCNP) { R3E.nlOpen(false); tmOpen(false); R3E.lmOpen(false); }
    var p = $('scnp'), t = $('scn'), st = $('stage'); if (t) t.setAttribute('aria-expanded', String(R3E.SCNP)); if (!p) return; p.hidden = !R3E.SCNP; if (!R3E.SCNP) return; scnPaint();
    if (t && st) { var r = t.getBoundingClientRect(), s = st.getBoundingClientRect(); p.style.left = clamp(r.left + r.width / 2 - s.left - p.offsetWidth / 2, 8, Math.max(8, s.width - p.offsetWidth - 8)) + 'px'; }
  }
  function setScn(v) {      // 423번(결정 #680 · #681): 창밖 세트 전환 + 세트별 마지막 층수 기억/복원
    var cur = scnNow(), next = scnParse(v) || 'apt';
    if (cur === next && R3E.C.scn === next) return;
    R3E.SCN_FLR[cur] = flrNow();
    R3E.C.scn = next; R3E.C.scnHand = true;
    var fln = flrNum(R3E.SCN_FLR[next], next);
    R3E.C.flr = fln; R3E.SCN_FLR[next] = fln;
    if (!R3E.C.nlaHand) R3E.C.nla = flrNla(fln);
    R3E.houseSyncOut(next, fln, null); R3E.nlPaint(); R3E.LT.sig = '';
    if (kindNow() === 'blind') R3E.blindsGeo();
    scnPaint(); paintHead(); if (R3E.S.step === 'measure') paintPanel();
    if (R3E.ALIVE) { R3E.PBR_OPT.markBounceDirty(); R3E.ltAll(); invalidate(); }
  }
  function setFloor(v, live) {
    var sk = scnNow(), fln = flrNum(v, sk);
    R3E.C.flr = fln; R3E.SCN_FLR[sk] = fln; if (!R3E.C.nlaHand) R3E.C.nla = flrNla(fln);
    R3E.houseSyncOut(null, fln, null); R3E.nlPaint(); R3E.LT.sig = '';
    if (!live && kindNow() === 'blind') R3E.blindsGeo();
    scnPaint();
    if (!live) { paintHead(); if (R3E.S.step === 'measure') paintPanel(); }
    if (R3E.ALIVE) { R3E.PBR_OPT.markBounceDirty(); R3E.ltAll(); invalidate(); }
  }
  function setSash(hx) {
    var c = hexOk(hx); if (!c) return;
    R3E.C.sash = c; R3E.C.sashHand = true; R3E.applySash(); R3E.houseSyncOut(null, null, c);
    scnPaint(); paintHead(); if (R3E.S.step === 'measure') paintPanel();
    R3E.PBR_OPT.markBounceDirty(); invalidate();
  }
  function setMold(on) {      // 408번(결정 #670): 천장·커튼박스 평몰딩 켜고 끄기
    R3E.C.mold = !!on; R3E.C.moldHand = true; R3E.houseSyncOut(null, null, null, R3E.C.mold);
    scnPaint(); if (R3E.ALIVE) { R3E.moldUpdate(); invalidate(); }
  }
  function setRail(on) {      // 410번(결정 #670): 창밖 3D 발코니 난간 켜고 끄기
    R3E.C.rail = !!on; R3E.C.railHand = true; R3E.houseSyncOut(null, null, null, null, R3E.C.rail);
    scnPaint(); if (R3E.ALIVE) { R3E.portalSyncVis(); invalidate(); }
  }
  function setVer(v) {      // 베란다(결정 대기 #84 ②): 이 공간만 베란다 있음 · 없음(폰 실측 값을 덮어씀 — 공간 저장에 남고 서버 실측으로는 안 돌아감)
    R3E.C.ver = !(v === '0' || v === false || v == null); if (v === 'f' || v === 'h') R3E.C.verh = v === 'h';      /* 결정 #770: [전창] · [반창]은 이 공간만 베란다 있음 + 그 꼴, [없음]은 이 공간만 없음(꼴은 그대로 둠) */
    scnPaint(); if (R3E.ALIVE) { R3E.SUN.dirty = true; R3E.PBR_OPT.markBounceDirty(); R3E.layout(); R3E.portalSyncVis(); invalidate(); }
  }
  function tmFmt(m, h, onlyTime) {
    h = ((Math.round(h * 2) / 2) % 24 + 24) % 24;
    var hh = Math.floor(h), half = h - hh > 0.25 ? ' 반' : '', t;
    if (hh === 0) t = '밤 12시' + half;
    else if (hh < 12) t = '오전 ' + hh + '시' + half;
    else if (hh === 12) t = '낮 12시' + half;
    else t = '오후 ' + (hh - 12) + '시' + half;
    return onlyTime ? t : Math.round(m) + '월 ' + t;
  }
  function tmName(o) { return tmFmt(moNow(), tmNow(), o); }
  function tmLabelOnly() {      // 390번: 흐름 애니메이션 중 시간 단추 글자만 실시간 갱신
    var b = $('lttm'); if (!b) return;
    var n = tmFmt(moDraw(), hrDraw(), false);
    if (b.textContent !== n) b.textContent = n;
  }
  function tmPaint() {      // 390번: 시간 단추 — 항상 또렷하게 표시('12월 오후 4시')
    var b = $('lttm'); if (!b) return; var n = tmFmt(R3E.LT.flow ? moDraw() : moNow(), R3E.LT.flow ? hrDraw() : tmNow(), false);
    if (b.textContent !== n) { b.textContent = n; b.setAttribute('aria-label', '시간 · ' + n); }
    b.hidden = false; b.classList.remove('dim');
  }
  function tmWheelStopDrag() {
    if (R3E.TM_DRAG) { if (R3E.TM_DRAG.el) R3E.TM_DRAG.el.classList.remove('drag'); R3E.TM_DRAG = null; }
  }
  function tmWheelBuild() {      // 390번: 달(1~12월) · 시간(00:00~23:30 48칸) 휠 항목 생성
    var wm = $('whmo'), wh = $('whhr'), i, h; if (!wm || !wh) return;
    if (!R3E.TM_PICK.built) {
      R3E.TM_PICK.built = true;
      var mh = '', hh = '';
      for (i = 1; i <= 12; i++) mh += '<div class="tmwi" role="option" aria-selected="false" data-wmo="' + i + '">' + i + '월</div>';
      for (i = 0; i < 48; i++) { h = i * 0.5; hh += '<div class="tmwi" role="option" aria-selected="false" data-whr="' + h + '"><i class="dot" aria-hidden="true"></i><span>' + tmFmt(12, h, true) + '</span></div>'; }
      wm.innerHTML = mh; wh.innerHTML = hh;
      var bindWheel = function (el, isMo) {
        var skipClickUntil = 0, lockUntil = 0;
        el.addEventListener('scroll', function () {
          if (performance.now() < lockUntil) return;      // 항목 클릭 smooth 스크롤 중엔 목표값 유지
          var idx = clamp(Math.round(el.scrollTop / R3E.TMWH_H), 0, isMo ? 11 : 47);
          if (isMo) { if (R3E.TM_PICK.mo !== idx + 1) { R3E.TM_PICK.mo = idx + 1; tmWheelMark(); } }
          else { var hv = idx * 0.5; if (R3E.TM_PICK.hr !== hv) { R3E.TM_PICK.hr = hv; tmWheelMark(); } }
        }, { passive: true });
        el.addEventListener('pointerdown', function (e) {
          if (e.pointerType === 'touch' || (e.pointerType === 'mouse' && e.button !== 0)) return;      // 터치는 네이티브 관성 스크롤, 우클릭 무시
          tmWheelStopDrag();
          R3E.TM_DRAG = { el: el, pid: e.pointerId, y0: e.clientY, s0: el.scrollTop, moved: false };
        });
        el.addEventListener('pointermove', function (e) {
          if (!R3E.TM_DRAG || R3E.TM_DRAG.pid !== e.pointerId || R3E.TM_DRAG.el !== el) return;
          var dy = e.clientY - R3E.TM_DRAG.y0;
          if (!R3E.TM_DRAG.moved && Math.abs(dy) > 4) {
            R3E.TM_DRAG.moved = true; el.classList.add('drag');
            try { el.setPointerCapture(e.pointerId); } catch (err) {}
          }
          if (R3E.TM_DRAG.moved) el.scrollTop = R3E.TM_DRAG.s0 - dy;
        });
        var endW = function (e) {
          if (!R3E.TM_DRAG || R3E.TM_DRAG.pid !== e.pointerId || R3E.TM_DRAG.el !== el) return;
          var moved = R3E.TM_DRAG.moved; tmWheelStopDrag();
          if (moved) {
            skipClickUntil = performance.now() + 260;
            var idx = clamp(Math.round(el.scrollTop / R3E.TMWH_H), 0, isMo ? 11 : 47);
            if (isMo) R3E.TM_PICK.mo = idx + 1; else R3E.TM_PICK.hr = idx * 0.5;
            tmWheelMark(); lockUntil = performance.now() + 260;
            el.scrollTo({ top: idx * R3E.TMWH_H, behavior: 'smooth' });
          }
        };
        el.addEventListener('pointerup', endW); el.addEventListener('pointercancel', endW);
        el.addEventListener('click', function (e) {
          if (performance.now() < skipClickUntil) { skipClickUntil = 0; return; }
          var it = e.target.closest('.tmwi'); if (!it) return;
          var idx = isMo ? (+it.dataset.wmo - 1) : Math.round(+it.dataset.whr * 2);
          if (isMo) R3E.TM_PICK.mo = idx + 1; else R3E.TM_PICK.hr = idx * 0.5;
          tmWheelMark(); lockUntil = performance.now() + 340;
          el.scrollTo({ top: idx * R3E.TMWH_H, behavior: 'smooth' });
        });
        el.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') { e.preventDefault(); tmOpen(false); return; }
          if (e.key === 'Enter') { e.preventDefault(); tmConfirm(); return; }
          var d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
          e.preventDefault();
          var cur = isMo ? (R3E.TM_PICK.mo - 1) : Math.round(R3E.TM_PICK.hr * 2), nx = clamp(cur + d, 0, isMo ? 11 : 47);
          if (isMo) R3E.TM_PICK.mo = nx + 1; else R3E.TM_PICK.hr = nx * 0.5;
          tmWheelMark(); el.scrollTop = nx * R3E.TMWH_H;
        });
      };
      bindWheel(wm, true); bindWheel(wh, false);
    }
  }
  function tmWheelMark() {      // 선택된 항목 강조(aria-selected 포함) + 그 달의 낮 시간대에 해 점 표시
    var wm = $('whmo'), wh = $('whhr'), sp = hrSpan(R3E.TM_PICK.mo); if (!wm || !wh) return;
    [].forEach.call(wm.children, function (el, i) {
      var on = i + 1 === R3E.TM_PICK.mo; el.classList.toggle('on', on); el.setAttribute('aria-selected', String(on));
    });
    [].forEach.call(wh.children, function (el, i) {
      var h = i * 0.5, on = Math.abs(h - R3E.TM_PICK.hr) < 0.01;
      el.classList.toggle('on', on); el.setAttribute('aria-selected', String(on));
      el.classList.toggle('day', h >= sp[0] && h <= sp[1]);
    });
  }
  function tmOpen(b) {
    R3E.TMP = !!b; if (R3E.TMP) scnOpen(false); else tmWheelStopDrag();
    var p = $('ltmp'), t = $('lttm'); if (t) t.setAttribute('aria-expanded', String(R3E.TMP));
    if (!p) return; p.hidden = !R3E.TMP;
    if (R3E.TMP) {
      tmWheelBuild();
      R3E.TM_PICK.mo = moNow(); R3E.TM_PICK.hr = tmNow();
      var wm = $('whmo'), wh = $('whhr');
      if (wm) wm.scrollTop = (R3E.TM_PICK.mo - 1) * R3E.TMWH_H;
      if (wh) wh.scrollTop = Math.round(R3E.TM_PICK.hr * 2) * R3E.TMWH_H;
      tmWheelMark();
    }
  }
  function tmTap() { tmOpen(!R3E.TMP); }
  function tmConfirm() { var m = R3E.TM_PICK.mo, h = R3E.TM_PICK.hr; tmOpen(false); tmGoTo(m, h, false); }      // 390번: 확인 시 팝업 닫고 스르르 흐름
  function paintBoard() {
    R3E.board.classList.toggle('show', roomReady());
    var list = slices(R3E.SHARES), cur = R3E.curtainNow(), seen = {};
    list.forEach(function (s) {
      var k = s.k, r = s.r, el = R3E.PIECES[k]; seen[k] = 1;
      if (!el) { el = R3E.PIECES[k] = document.createElement('i'); el.className = 'piece'; R3E.board.appendChild(el); }
      el.style.left = r[0] + '%'; el.style.top = r[1] + '%'; el.style.width = r[2] + '%'; el.style.height = r[3] + '%';
      var color = colorOf(k, cur);
      el.style.backgroundColor = color || 'transparent'; el.style.backgroundImage = color ? 'none' : 'var(--hatch)';
      el.className = 'piece' + (k === 'curtain' && color ? ' dot' : '');
    });
    Object.keys(R3E.PIECES).forEach(function (k) { if (!seen[k]) { R3E.PIECES[k].style.width = R3E.PIECES[k].style.height = '0'; R3E.PIECES[k].className = 'piece'; } });
  }
  function lvIcon(i) {      // 비침 단계의 작은 그림 — 창밖(예시 사진)을 그 단계만큼 흐리고 덮은 것
    return '<span class="lvi"><i class="scn" style="filter:blur(' + [0.2, 0.9, 2.4, 5][i] + 'px)"></i><i style="background:' + R3E.sheerHex() + ';opacity:' + R3E.LVA[i] + '"></i></span>';
  }
  function chipHtml(kind, key, hex, name, sub, cls, hex2) {
    var sw = hex2 ? '<span class="pair"><i class="sw" style="background:' + hex + '"></i><i class="sw" style="background:' + hex2 + '"></i></span>' : '<i class="sw" style="background:' + hex + '"></i>';
    return '<button type="button" class="chip ' + (cls || '') + '" data-chip="' + kind + '" data-key="' + key + '" data-hex="' + (hex2 || hex) + '">' + sw
      + '<span class="tx"><span class="nm">' + name + '</span>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</span></button>';
  }
  function tapChip(kind, key, pic, name, sub, on, bare) {      // 끌지 않고 누르기만 하는 칩 (그림이나 글만). bare: 그림만 — 이름은 읽어 주는 말로만
    return '<button type="button" class="chip nd' + (on === 'off' ? ' off' : on ? ' on' : '') + '" data-chip="' + kind + '" data-key="' + key + '"' + (bare ? ' aria-label="' + name + '" title="' + name + '"' : '') + '>' + (pic || '')
      + (bare ? '' : '<span class="tx"><span class="nm">' + name + '</span>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</span>') + '</button>';
  }
  function joinChips() {      // 같은 벽에 떨어진 창이 있을 때만: 커튼을 창마다 달지, 한 벌로 덮을지
    return groups(true).length > wallsUsed().length ? tapChip('join', 'n', '', '창마다', '', !R3E.C.join) + tapChip('join', 'y', '', '한 벌로', '', !!R3E.C.join) : '';
  }
  function stepHtml(k, v, lo, hi, nm) {      // − 값 + : 1 cm씩(누르고 있으면 이어서). k: w 가로 · h 세로
    return '<span class="stepper"><button type="button" class="pm' + (lo ? ' off' : '') + '" data-nudge="' + k + '" data-d="-1" data-g="−" aria-label="' + nm + ' 1 cm 줄이기"></button><span class="nm" data-nm="' + k + '">' + v + '</span><button type="button" class="pm' + (hi ? ' off' : '') + '" data-nudge="' + k + '" data-d="1" data-g="+" aria-label="' + nm + ' 1 cm 늘리기"></button></span>';
  }
  function slatNote() { var kn = bkNow(), b = R3E.POOL['b' + (R3E.S.wsel || 0)] || R3E.POOL.b0, n = b && b.nsl; return R3E.SLAT[kn] && n && (kn === 'wood' || (R3E.LAYER.blind && R3E.LAYER.blind.slat)) ? ' <span class="sln">날개 ' + R3E.slatMm(kn) + ' mm · ' + n + '장</span>' : ''; }      // 297번 · 415번: 고른 블라인드의 날개 장수
  function srow(k, body, cls) { return '<div class="srow' + (cls ? ' ' + cls : '') + '"><span class="k">' + k + '</span>' + body + '</div>'; }      // 장의 모양 한 줄 — 왼쪽에 이름, 오른쪽에 누르는 것
  function sizeRows() {      // 고른 커튼 한 벌 · 고른 블라인드의 크기 — 가로 · 높이, 그 아래 밑단이 뜬 거리(누르면 밑단 앞으로 다가간다 — 17판: 머리의 '밑단'을 대신한다)
    var e = 0.0005, bl = kindNow() === 'blind', b = bl ? R3E.BB() : R3E.CB(), hp = R3E.hemVal(), on = R3E.S.view === 'hem', nm = on ? '밑단 가까이 보기 끝내기' : '밑단 가까이 보기', h;
    if (bl) h = srow('가로', stepHtml('w', cm(b.w), b.w <= b.minW + e, b.w >= b.maxW - e, '가로')) + srow('높이', stepHtml('h', cm(b.len), b.bot >= b.botMax - e, b.bot <= e, '높이'));      // 266번: '세로' → '높이'(결정 #413) — 블라인드는 낱말만
    else {      // 266번(결정 #414): 커튼 — 가로 숫자 아래 세 단추, 창 기준이면 양옆 여유 · 높이 숫자 아래 기장 두 단추, 창 아래면 그 길이
      var wl = '벽에서 벽';      // 박스가 벽보다 짧으면 박스 끝에서 끝(span이 박스 끝까지) — 숫자 칸이 그 길이를 보여 준다
      h = srow('가로', stepHtml('w', cm(b.cw), b.cw <= b.minW + e, b.cw >= b.maxW - e, '가로'))
        + srow('', tapChip('cwm', 'wall', '', wl, '', b.mode === 'wall') + tapChip('cwm', 'win', '', '창 기준', '', b.mode === 'win') + tapChip('cwm', 'free', '', '직접', '', b.mode === 'free'), 'sub');
      if (b.mode === 'win') h += srow('창 왼쪽', stepHtml('ml', cm(b.ml), b.ml <= e, b.ml >= b.mlMax - e, '창 왼쪽 여유')) + srow('창 오른쪽', stepHtml('mr', cm(b.mr), b.mr <= e, b.mr >= b.mrMax - e, '창 오른쪽 여유'));
      h += srow('높이', stepHtml('h', cm(b.len), b.botY >= b.botMax - e, b.botY <= e, '높이'))
        + srow('', tapChip('chm', 'floor', '', '바닥까지', '', b.hem === 'floor' && b.gap < 0.1 + e) + tapChip('chm', 'win', '', '창 아래', '', b.sillOK ? b.hem === 'win' : 'off'), 'sub');
      if (b.hem === 'win') { h += srow('창 아래', stepHtml('bw', cm(b.below), b.below <= e, b.below >= b.usill - e, '창 아래 길이')); hp = null; }      // 창 아래면 바닥에서 뜬 거리 줄 대신
    }
    if (hp) h += '<button type="button" class="srow' + (on ? ' on' : '') + '" data-view="hem" aria-pressed="' + on + '" aria-label="' + nm + '" title="' + nm + '"><span class="k" data-nm="gk">' + hp.k + '</span><span class="v"><span data-nm="g">' + hp.v + '</span>&nbsp;cm</span><i class="ti">' + R3E.TI.zoom + '</i></button>';
    return h;
  }
  function partDone() {
    var k = kindNow();
    if (!k || !roomReady() || (k === 'blind' && !R3E.BK[bkNow()])) return false;
    if (R3E.CMP && R3E.CMP.on) return R3E.cmpSlotReady(R3E.CMP.list[R3E.CMP.idx]);      // 500번: 비교 모드에서는 현재 안에 원단이 최소 1개 이상 걸려 있어야 확정 가능
    return true;
  }
  function layChip(key, name, cur) { return '<button type="button" class="chip nd' + (cur ? ' on' : '') + '" data-chip="layer" data-key="' + key + '"><span class="tx"><span class="nm">' + name + '</span></span></button>'; }
  // ───── 296번: 마무리(원단을 고른 뒤 앱이 엶, 결정 #493) — 선택에서 시작, 겉지는 주름 · 폭 수 대신 형상기억 · 리담 핏, 고를 때 본 후보를 눌러 바꿔 건다 ─────
  function finSetup(F) {
    var G = F.cands || {};
    R3E.FIN = { shape: !!F.shape, shapeLocked: !!F.shapeLocked, sshape: !!F.sshape, sshapeLocked: !!F.sshapeLocked, fit: !!F.fit, d: G.drape ? G.drape.list : [], s: G.sheer ? G.sheer.list : [], di: G.drape ? G.drape.at : -1, si: G.sheer ? G.sheer.at : -1 };      // 372번(결정 #590): 속지 형상기억(sshape) 따로
    R3E.FIN.d0 = R3E.FIN.di; R3E.FIN.s0 = R3E.FIN.si;
    var g1 = groups(); if (g1.length === 1 && F.pok > 0) R3E.szOf(gkey(g1[0])).pok = Math.min(R3E.POKMAX, Math.round(F.pok));      // 370번: 견적의 폭 수에서 시작(리담 핏 한 폭은 아래 줄이 더함) — 창 묶음이 여럿이면 입체 방 셈 그대로
    R3E.S.step = 'cur'; R3E.S.q = null; R3E.S.sel = null; R3E.S.view = 'eye'; R3E.V.t = 1; R3E.S.part = kindNow() === 'sheer' ? 'sheer' : 'drape';
    R3E.RISE.k = 1; R3E.GLS.k = 1;
    if (F.openDir === 'left' || F.openDir === 'right' || F.openDir === 'both') R3E.C.openDir = F.openDir;      // 396번: 한 장 커튼 여는 방식
    if (F.open != null && (kindNow() === 'drape' || kindNow() === 'double')) { R3E.C.open = clamp(+F.open, 0, 1); R3E.C.sopen = 0; }      // 395번(결정 #645)
    if (R3E.FIN.d[R3E.FIN.di]) R3E.LAYER.drape = gFab(R3E.FIN.d[R3E.FIN.di]);      // 이름을 후보 줄과 같게(색 이름 · 원단)
    if (R3E.FIN.fit) { R3E.FIN.fit = false; groups().forEach(function (g) { var z = R3E.szOf(gkey(g)); z.pok = Math.min(R3E.POKMAX, (z.pok != null ? z.pok : R3E.CB(g).pok) + 1); }); R3E.FIN.fit = true; }      // 리담 핏 = 한 폭 더 · 370번: 핏 바닥을 더하는 CB가 두 번 더하지 않게 잠깐 끄고 셈
  }
  function finCands(ly) {      // 이유 한 줄 + 후보 줄(겉지 세 자리 · 속지 네 폭 — 손님용 260번과 같은 값 · 같은 모양)
    if (!R3E.FIN || ly === 'blind') return '';
    var L = ly === 'sheer' ? R3E.FIN.s : R3E.FIN.d, at = ly === 'sheer' ? R3E.FIN.si : R3E.FIN.di, at0 = ly === 'sheer' ? R3E.FIN.s0 : R3E.FIN.d0, c = L[at];
    if (!L.length) return '';
    var row = L.length > 1 ? '<div class="fcand"><div class="gc">' + L.map(function (x, i) {
      var pic = ly === 'sheer' ? lvIcon(R3E.LVD[x.density] != null ? R3E.LVD[x.density] : 1) : '';
      return '<button type="button" class="' + (i === at ? 'on' : '') + (i === at0 ? ' was' : '') + '" data-fk="' + ly + '" data-fi="' + i + '" aria-label="' + esc(x.name) + '"' + (ly === 'drape' ? ' style="background:' + (hexOk(x.hex) || '#ddd') + '"' : '') + '>' + pic + '</button>';
    }).join('') + '</div></div>' : '';
    return (c && c.why ? '<p class="fsay">' + esc(c.why) + '</p>' : '') + row;
  }
  function finCand(ly, i) {
    var L = ly === 'sheer' ? R3E.FIN.s : R3E.FIN.d, c = L[i]; if (!c) return;
    if (ly === 'sheer') { R3E.FIN.si = i; R3E.LAYER.sheer = gFab(c); R3E.LAYER.sheer.name = String(c.name || '').split(' · ').slice(1).join(' · ') || c.name; if (R3E.LVD[c.density] != null) R3E.C.sl = R3E.LVD[c.density]; }
    else { R3E.FIN.di = i; R3E.LAYER.drape = gFab(c); }
    R3E.openGeo(); R3E.sharesDirty = true; render();      // 381번: 바꿔 건 원단의 모양 값(속지 무게 · 결, 겉지 암막 · 대폭)이 다르면 그 겹을 다시 지음
  }
  function finRows() {      // 겉커튼 마무리 — 마무리 화면(139번 · 212번 · 230번)과 같은 이름 · 같은 설명. 늘 형상인 원단은 '넣기'만(248번)
    var h = srow('형상기억', R3E.FIN.shapeLocked ? tapChip('fin', 'lock', '', '넣기', '', true) : tapChip('fin', 'shape0', '', '빼기', '', !R3E.FIN.shape) + tapChip('fin', 'shape1', '', '넣기', '', !!R3E.FIN.shape)) + '<p class="fsay">주름을 열로 잡아 두어 더 가지런하게 떨어집니다</p>';
    return h;      // 373번(결정 #591 · #593): 리담 핏 줄은 뺌 — 한 폭 더는 폭 수 +로(늘린 폭도 기본 값). 이미 리담 핏이 든 옛 견적은 FIN.fit이 그대로 따라감(줄만 없음)
  }
  function sfinRow(cls) {      // 374번: 주름 줄을 숨기면 이 줄이 맨 위('first')      // 372번(결정 #590): 속커튼 형상기억 — 겉커튼과 따로(같은 이름 · 같은 설명). 늘 형상인 속지는 '넣기'만
    return srow('형상기억', R3E.FIN.sshapeLocked ? tapChip('fin', 'slock', '', '넣기', '', true) : tapChip('fin', 'sshape0', '', '빼기', '', !R3E.FIN.sshape) + tapChip('fin', 'sshape1', '', '넣기', '', !!R3E.FIN.sshape), cls) + '<p class="fsay">주름을 열로 잡아 두어 더 가지런하게 떨어집니다</p>';      // 373번: 주름 줄 다음
  }
  // 373번(결정 #591): 마무리 두 단계 — 겉커튼 장: 주름 / 폭 수 / 형상기억 / 밑단, 속커튼 장: 주름 / 형상기억 / 밑단(양을 바꾸는 줄 없음). 크기 줄은 그 아래 그대로
  function dPleatRow(cls) { return srow('주름', tapChip('pleat', 'wave', '<i class="ic">' + R3E.IC.wave + '</i>', '일반 주름', '', R3E.C.pleat === 'wave', true) + tapChip('pleat', 'nabi', '<i class="ic">' + R3E.IC.nabi + '</i>', '나비 주름', '', R3E.C.pleat === 'nabi', true), cls); }      // 겉지 주름(370번 줄 그대로)
  function dOpenRow(cls) { var od = R3E.C.openDir === 'left' || R3E.C.openDir === 'right' ? R3E.C.openDir : 'both'; return srow('열기', tapChip('openDir', 'both', '', '양쪽', '', od === 'both') + tapChip('openDir', 'left', '', '왼쪽 1장', '', od === 'left') + tapChip('openDir', 'right', '', '오른쪽 1장', '', od === 'right'), cls); }      // 396번: 커튼 여는 방식(보조 설명 없이 짧게)
  function dPokRow() { var b = R3E.CB(); return R3E.FIN && groups().length !== 1 ? '' : srow('폭 수', '<span class="stepper"><button type="button" class="pm' + (b.pok <= b.minPok ? ' off' : '') + '" data-pok="-1" data-g="−" aria-label="한 폭 줄이기"></button><span class="nm" data-nm="p">' + b.pok + '폭</span><button type="button" class="pm' + (b.pok >= R3E.POKMAX ? ' off' : '') + '" data-pok="1" data-g="+" aria-label="한 폭 늘리기"></button></span>'); }      // 370·396번
  function sPleatRow(cls) { return srow('주름', tapChip('spleat', 'wave', '<i class="ic">' + R3E.IC.wave + '</i>', '일반 주름', '', R3E.C.spleat === 'wave', true) + tapChip('spleat', 'nabi', '<i class="ic">' + R3E.IC.nabi + '</i>', '나비 주름', '', R3E.C.spleat !== 'wave', true), cls); }      // 속지 주름 — 가공비 같음(결정 #582), 양은 그대로
  function finTap(key) {      // 리담 핏은 방의 커튼이 바로 한 폭 더(빼면 한 폭 덜)
    if (key === 'shape0' || key === 'shape1') { R3E.FIN.shape = key === 'shape1'; R3E.layout(); }      // #196: 형상기억 — 주름이 밑단까지 가지런히
    else if (key === 'sshape0' || key === 'sshape1') { R3E.FIN.sshape = key === 'sshape1'; R3E.layout(); }      // 372번(결정 #590): 속커튼 형상기억 — 속지만 바뀜
    else if ((key === 'fit0' || key === 'fit1') && (key === 'fit1') !== R3E.FIN.fit) {
      var was = groups().map(function (g) { return R3E.CB(g).pok; });      // 370번: 바꾸기 전 보이는 폭 수(CB 바닥이 핏을 따라 바뀌므로 먼저 읽음)
      R3E.FIN.fit = key === 'fit1';
      groups().forEach(function (g, j) { var b = R3E.CB(g), z = R3E.szOf(gkey(g)); z.pok = clamp(was[j] + (R3E.FIN.fit ? 1 : -1), b.minPok, R3E.POKMAX); });
      R3E.layout();
    }
  }
  function hungHtml(ly) {      // 258·422번: 걸린 원단 한 줄(색 · 이름 · 책자 정리 코드) + 실속 이전/바꾼 원단 전환 + '원단 바꾸기'
    var f = R3E.LAYER[ly], base = R3E.LAYER_BASE[ly] || f, sh = ly === 'sheer', lv = lvNow();
    var sw = sh ? '<i class="sw">' + lvIcon(lv) + '</i>' : '<i class="sw" style="background:' + (f && f.hex ? f.hex : 'var(--hatch), var(--bg)') + '"></i>';
    var sub = sh ? R3E.LV[lv] : ly === 'blind' ? R3E.BK[bkNow()].n : '';
    var shelf = f && f.shelf ? '<span class="shelf">' + esc(f.shelf) + '</span>' : '';
    var cmp = '';
    if (base && base.prev && !R3E.FIN) {
      var onP = !!R3E.BPREV[ly], ph = hexOk(base.prev.hex) || '#ddd', ch = hexOk(base.hex) || '#ddd';
      cmp = '<div class="bcmp">'
        + '<button type="button" class="bt' + (onP ? ' on' : '') + '" data-bcmp="' + ly + ':prev"><i style="background:' + ph + '"></i>이전 원단</button>'
        + '<button type="button" class="bt' + (!onP ? ' on' : '') + '" data-bcmp="' + ly + ':cur"><i style="background:' + ch + '"></i>바꾼 원단</button>'
        + (R3E.OPTS && typeof R3E.OPTS.onCompare === 'function' ? '<button type="button" class="bside" data-bside="' + ly + '"><span>나란히 보기 →</span></button>' : '')
        + '</div>';
    }
    var hasFab = !!(f && f.name);
    var lyKo = ly === 'sheer' ? '속커튼' : (ly === 'blind' ? '블라인드' : '겉커튼');
    var doorHtml = (R3E.CMP && R3E.CMP.on)
      ? '<div class="pdoor is-cmp"><button type="button" class="pdoor-swap' + (hasFab ? '' : ' is-urgent') + '" data-gofab="' + ly + '"><span>' + (hasFab ? '다른 원단으로 바꾸기' : lyKo + ' 원단 고르기') + '</span><span aria-hidden="true">→</span></button></div>'
      : '<div class="pdoor"><button type="button" class="act next quiet" data-gofab="' + ly + '"><span>원단 바꾸기 →</span></button></div>';
    return '<div class="hung">' + sw + '<span class="tx"><span class="nm">' + (hasFab ? esc(f.name) : '아직 ' + lyKo + ' 원단을 고르지 않았습니다') + '</span>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + shelf + '</span></div>'
      + cmp + finCands(ly) + doorHtml;      // 296·422·500번
  }
  function paintCands() {      // 500번(결정 #791 2-1 · 시안 3판): 비교 후보 세로 목록(전환 · 각 줄 빼기 × · 아래 + 비교할 안 추가)
    var el = R3E.candsEl;
    if (!el) return;
    var on = !!(R3E.CMP && R3E.CMP.on && R3E.S.step === 'cur' && roomReady());
    if (!on) {
      if (R3E.candsSig !== '') { R3E.candsSig = ''; el.innerHTML = ''; }
      el.hidden = true;
      return;
    }
    var COMP_KO = { double: '이중 커튼', drape: '겉커튼만', sheer: '속커튼만', blind: '블라인드' };
    var list = R3E.CMP.list || [], active = R3E.CMP.idx;
    var h = '<div class="cands-head"><span>비교 후보</span><span>' + list.length + ' / 3</span></div><div class="cands-list" role="tablist" aria-label="비교 후보">';
    h += list.map(function (slot, i) {
      var isOn = i === active;
      var fd = slot.items.drape ? R3E.cmpResolveFab('drape', slot.items.drape) : null;
      var fs = slot.items.sheer ? R3E.cmpResolveFab('sheer', slot.items.sheer) : null;
      var fb = slot.items.blind ? R3E.cmpResolveFab('blind', slot.items.blind) : null;
      var sw = '';
      if (slot.comp === 'blind') {
        sw = '<span class="cand-sw-wrap"><i class="cand-sw-blind" style="background-color:' + (fb && fb.hex ? fb.hex : '#e4dfd7') + '"></i></span>';
      } else if (slot.comp === 'double') {
        sw = '<span class="cand-sw-wrap"><i class="cand-sw-main" style="background:' + (fd && fd.hex ? fd.hex : '#e4dfd7') + '"></i><i class="cand-sw-sub" style="background:' + (fs && fs.hex ? fs.hex : '#f4f2ed') + '"></i></span>';
      } else if (slot.comp === 'drape') {
        sw = '<span class="cand-sw-wrap"><i class="cand-sw-main" style="background:' + (fd && fd.hex ? fd.hex : '#e4dfd7') + '"></i></span>';
      } else {
        sw = '<span class="cand-sw-wrap"><i class="cand-sw-main" style="background:' + (fs && fs.hex ? fs.hex : '#f4f2ed') + '"></i></span>';
      }
      var mainF = slot.comp === 'blind' ? fb : (slot.comp === 'sheer' ? fs : fd);
      var subTxt = mainF && (mainF.colorLabel || mainF.name) ? (mainF.colorLabel || mainF.name) : '원단 미선택';
      return '<div class="cand-row">'
        + '<button type="button" class="cand-tab' + (isOn ? ' on' : '') + '" role="tab" aria-selected="' + isOn + '" data-cand="' + i + '">'
        + '<span class="cand-no">' + (isOn ? '<i class="cand-dot" aria-hidden="true"></i>' : '') + '<span>안 ' + (i + 1) + '</span></span>'
        + sw
        + '<span class="cand-desc"><span class="cand-kind">' + (COMP_KO[slot.comp] || '') + '</span><span class="cand-sub">' + esc(subTxt) + '</span></span>'
        + '</button>'
        + (list.length > 1 ? '<button type="button" class="cand-del" data-delcand="' + i + '" aria-label="안 ' + (i + 1) + ' 빼기" title="안 ' + (i + 1) + ' 빼기">×</button>' : '')
        + '</div>';
    }).join('');
    if (list.length < 3) h += '<button type="button" class="cand-add" id="r3d-cand-add">+ 비교할 안 추가</button>';
    h += '</div>';
    el.hidden = false;
    if (h !== R3E.candsSig) { R3E.candsSig = h; el.innerHTML = h; }
  }
  function paintTray() {
    var h = '', lay = '', kh = '', it = selItem(), b, k = kindNow(), sm = R3E.sheerMode(), cur = R3E.S.step === 'cur' && roomReady() && !!k;
    if (cur) {
      var hasD = k === 'double' || k === 'drape', hasS = k === 'double' || k === 'sheer', bl = k === 'blind';
      // 장 머리(17판, 결정 #404) — 걸린 것만 보인다(이중 커튼이면 겉지 · 속지 — 누르면 그것을 고른다). 옆에 조용한 '구성 바꾸기' 하나 — 누르면 네 구성이 펼쳐지고, 고르면 방에 그렇게 걸린다. 빼기 단추는 없다
      lay = (hasD ? layChip('drape', '겉커튼', !sm) : '') + (hasS ? layChip('sheer', '속커튼', sm) : '') + (bl ? layChip('blind', '블라인드', true) : '')
        + (R3E.FIXED ? '' : '<button type="button" class="act' + (R3E.S.kopen ? ' open' : '') + '" id="r3d-kindbtn" aria-expanded="' + !!R3E.S.kopen + '"><span>구성 바꾸기</span></button>');      // 258번: 앱에 품목이 있으면 구성은 품목이 정한다
      if (R3E.S.kopen) kh = R3E.KINDS.map(function (o) { return tapChip('kind', o[0], '', o[1], '', k === o[0]); }).join('');
      if (sm) h += hungHtml('sheer');      // 258번: 속지 — 걸린 원단과 그 비침(앱 원단의 비침 값)
      else if (bl) {      // 블라인드 — 종류는 원단이 정한다. 원단이 종류를 모를 때만 종류 줄(방에서 걸어 보기 — 앱 품목에는 쓰지 않는다)
        if (!R3E.BKFIX) h += srow('종류', R3E.BKO.map(function (o) { return tapChip('bkind', o, '', R3E.BK[o].n, '', R3E.A.bkind === o); }).join(''), 'first') + (R3E.BK[R3E.A.bkind] ? '' : '<p class="shint">아직 고르지 않았습니다</p>');
        h += hungHtml('blind');
      } else h += hungHtml('drape');
      // 모양(17판) — 방 위에 떠 있던 크기 · 주름 · 폭수 줄이 걸린 원단 줄 아래로 왔다
      h += '<div class="shapeblk">' + (R3E.FIN ? (sm ? (R3E.sWaveOn() || R3E.C.spleat === 'wave' ? sPleatRow('tall first') + (!hasD ? dOpenRow() : '') + sfinRow() : (!hasD ? dOpenRow('first') + sfinRow() : sfinRow('first'))) + R3E.hemRow(R3E.C.lead) : hasD ? dPleatRow('tall first') + dOpenRow() + dPokRow() + finRows() + R3E.hemRow(R3E.C.dlead) : '') : '') /* 373·396번: 마무리 두 단계의 줄 차례 */ + sizeRows();
      if (!R3E.FIN && (sm || hasD)) { var ld = sm ? R3E.C.lead : R3E.C.dlead; h += srow('밑단', tapChip('hem', 'fold', '', '기본', '', !ld) + tapChip('hem', 'lead', '', '리드밴드', '', !!ld)); }
      if (hasD && !sm && !R3E.FIN) {      // 공간 짓기: 크기 아래 주름 · 열기 · 폭 수 (396번)
        h += dPleatRow('tall') + dOpenRow() + dPokRow();
      } else if (sm && !hasD && !R3E.FIN) {
        h += dOpenRow();
      }
      if (!bl) { var jc = joinChips(); if (jc) h += srow('레일', jc); }
      else if (wallsUsed().some(function (i) { return R3E.bx(i).on; })) {      // 커튼박스가 있는 집의 블라인드: 박스 안 / 창틀 — 박스 앞뒤 폭이 좁으면 창틀에만
        var fit = R3E.WINS.some(function (w, j) { return R3E.BB(j).fits; });
        h += srow('다는 곳', tapChip('bat', 'box', '', '커튼박스에', '', fit ? R3E.C.bat !== 'win' : 'off') + tapChip('bat', 'win', '', '창틀에', '', !fit || R3E.C.bat === 'win'));
      } else {      // 417번: 커튼박스가 없는 집의 블라인드 — 창틀에 / 천장에 선택지
        h += srow('다는 곳', tapChip('bat', 'win', '', '창틀에', '', R3E.C.bat !== 'ceil') + tapChip('bat', 'ceil', '', '천장에', '', R3E.C.bat === 'ceil'));
      }
      if (bl && R3E.slitKind()) { var isBd = R3E.slitKind() === 'band', sv0 = isBd ? R3E.combiOpenT() : R3E.C.slit; h += srow(R3E.slitKind() === 'slat' ? '각도 조절' + slatNote() : '빛 조절', R3E.SLITS[R3E.slitKind()].map(function (o) { return tapChip('slit', o[0], '', o[1], '', Math.abs(sv0 - o[0]) < (isBd ? 0.05 : 0.01)); }).join(''), R3E.slitKind() === 'slat' ? 'ang' : ''); }      // 19판 · 424번: 콤비 닫힘·열림 표시는 실제 감김 위상 기준
      if (bl && R3E.BK[bkNow()].tape) {      // 19판(결정 #405) · 415번(결정 #673): 우드 옵션 3종(날개 폭 · 줄 · 모서리) + 모서리 가까이 보기
        h += srow('날개 폭', tapChip('slat35', '50', '', '50mm', '', !R3E.C.slat35) + tapChip('slat35', '35', '', '35mm', '', !!R3E.C.slat35));
        h += srow('줄', tapChip('tape', 'cord', '', '실', '', !R3E.C.tape) + tapChip('tape', 'band', '', '리본밴드', '', !!R3E.C.tape));
        var con = R3E.S.view === 'corner', cnm = con ? '모서리 가까이 보기 끝내기' : '모서리 가까이 보기';
        h += srow('모서리', tapChip('wround', 'sq', '', '직각', '', !R3E.C.wround) + tapChip('wround', 'rd', '', '라운드', '', !!R3E.C.wround));
        h += '<button type="button" class="srow sub' + (con ? ' on' : '') + '" data-view="corner" aria-pressed="' + con + '" aria-label="' + cnm + '" title="' + cnm + '"><span class="k"></span><span class="v">' + (con ? '모서리 가까이 보는 중' : '모서리 가까이 보기') + '</span><i class="ti">' + R3E.TI.zoom + '</i></button>';
      }
      if (bl && bkNow() === 'alu') {      // 434번: 알루미늄 날개 가까이 보기(타공·무타공·질감 비교)
        var acon = R3E.S.view === 'corner', acnm = acon ? '날개 가까이 보기 끝내기' : '날개 가까이 보기';
        h += '<button type="button" class="srow' + (acon ? ' on' : '') + '" data-view="corner" aria-pressed="' + acon + '" aria-label="' + acnm + '" title="' + acnm + '"><span class="k">날개</span><span class="v">' + (acon ? '가까이 보는 중' : '가까이 보기') + '</span><i class="ti">' + R3E.TI.zoom + '</i></button>';
      }
      var curMoved = bl ? (Object.keys(R3E.C.bl || {}).length > 0 || Math.abs(R3E.C.open - 0.55) > 0.02 || (!R3E.BK[bkNow()].band && Math.abs(R3E.C.slit) > 0.01) || R3E.C.bat != null) : (Object.keys(R3E.C.sz || {}).length > 0 || Math.abs(R3E.C.open - 0.55) > 0.02 || R3E.C.sopen > 0.02);
      if (curMoved) h += '<div class="srow sub"><span class="k"></span><button type="button" class="act" id="r3d-cur-reset"><span>처음 자리로</span></button></div>';      // 417번: 움직인 커튼·블라인드 처음 자리로 초기화
      h += '</div>';
    }
    if (R3E.NUDGE) {      // 단추를 누르고 있는 동안에는 숫자만 바꾼다(누른 단추를 갈아 끼우지 않게)
      var nb = k === 'blind' ? R3E.BB() : R3E.CB(), hpN = R3E.hemVal(), nv = { ml: cm(nb.ml || 0), mr: cm(nb.mr || 0), bw: cm(nb.below || 0), w: cm(k === 'blind' ? nb.w : nb.cw), h: cm(nb.len), p: nb.pok + '폭', g: hpN ? hpN.v : '', gk: hpN ? hpN.k : '' };
      [].forEach.call(R3E.tray.querySelectorAll('[data-nm]'), function (el) { el.textContent = nv[el.dataset.nm]; });
    } else {
      if (lay !== R3E.laySig) { R3E.laySig = lay; R3E.layersEl.innerHTML = lay; }
      if (kh !== R3E.kindSig) { R3E.kindSig = kh; R3E.kindsEl.innerHTML = kh; R3E.kindsEl.hidden = !kh; }
      if (h !== R3E.traySig) { R3E.traySig = h; R3E.tray.innerHTML = h; R3E.tray.classList.toggle('thin', sm); }
    }
    var sh = '';
    if (R3E.S.step === 'measure' && it && canEdit('fur')) {      // 417번: 가구 조작 가능 단계에서만 표시(ENDV·다른 단계에서 숨김)
      var T = R3E.TYPES[it.type], mm = it.m || it.m0, shs = R3E.shapesOf(it), si0 = R3E.shIdx(it), rows = R3E.sizesOf(it);
      sh = chipHtml('none', it.id, it.hex || R3E.HATCH_BG, T.name, [it.cn || '', it.gap > 0.005 ? '벽에서 ' + cm(it.gap) + ' cm' : ''].filter(Boolean).join(' · '), 'nd');      // 307번: 벽에서 띄웠으면 그 거리(붙어 있으면 안 보임)
      if (mm) sh += R3E.GAP + tapChip('size', 'm', '', '실측 치수', cm(mm.w) + ' × ' + cm(mm.d), !!it.m);      // 폰에서 잰 가구 — 규격을 눌러 바꿨다가도 돌아올 수 있게
      if (shs.length > 1) { sh += R3E.GAP; shs.forEach(function (s, i) { sh += tapChip('shape', i, '', s.n, '', i === si0); }); }      // 352번(결정 #562): 모양 — 방에서 고른 가구를 다시 눌러도 다음 모양
      if (!(rows.length === 1 && rows[0].length === 1)) rows.forEach(function (row, a) { sh += R3E.GAP; row.forEach(function (o, i) { sh += tapChip('size', a + ':' + i, '', o.n, o.sub, !it.m && it.si[a] === i); }); });      // 352번: 크기는 여기서만 — 그 모양의 규격(규격이 하나뿐인 모양은 칩 없음)
      if (!R3E.roundOf(it)) sh += R3E.GAP + tapChip('turn', 'r', '', '돌리기', '90°', false);      // 344번: 고른 가구 곁에만 — 누를 때마다 90도
      if (it.x0 != null && (Math.abs(it.x - it.x0) > 0.015 || Math.abs(it.z - it.z0) > 0.015 || (it.rot || 0) !== (it.rot0 || 0))) sh += R3E.GAP + '<button type="button" class="act" id="r3d-fur-reset"><span>처음 자리로</span></button>';      // 417번: 움직인 가구 처음 자리로
      sh += R3E.GAP + '<button type="button" class="act" id="r3d-remove"><span>빼기</span></button>';
    }
    if (sh !== R3E.shapeSig) { R3E.shapeSig = sh; R3E.shape.innerHTML = sh; R3E.shape.hidden = !sh; }
    paintCands();      // 500번: 비교 후보 세로 목록 갱신
    var isCmp = !!(R3E.CMP && R3E.CMP.on);
    R3E.nextBtn.classList.toggle('is-cmp-ok', isCmp);
    if (isCmp) {
      var COMP_KO2 = { double: '이중 커튼', drape: '겉커튼만', sheer: '속커튼만', blind: '블라인드' };
      var cLbl = COMP_KO2[k] || '';
      R3E.nextBtn.firstChild.textContent = (R3E.CMP.list.length > 1 ? '안 ' + (R3E.CMP.idx + 1) + ' 확정' : '이대로 확정') + (cLbl ? ' (' + cLbl + ')' : '') + ' →';
    } else {
      R3E.nextBtn.firstChild.textContent = k === 'double' && R3E.S.part === 'drape' ? '다음 →' : R3E.FIN ? R3E.HOST.name + ' 마치기 →' : '완료 →';      // 296번: 마무리면 '○○ 마치기'      // 이중 커튼은 겉커튼 다음에 속커튼, 마지막은 완료 — 공간 화면으로
    }
    R3E.nextBtn.classList.toggle('off', !partDone());
  }
  // ───── 오른쪽 장 — 들은 말과 지금 묻는 것 ─────
  function dirName(d) { if (!d || !d.length) return '모름'; var ns = d.filter(function (x) { return x === '남' || x === '북'; }), ew = d.filter(function (x) { return x === '동' || x === '서'; }); return ns.concat(ew).join('') + '향'; }
  function recList(o) {      // 들은 말 — [무엇, 이름, 값]. o: pack()으로 담은 꼴
    var a = o.A, out = [], ws = o.WINS;
    function sw(k, i) { var s = R3E.SURFS[k][i]; return '<i style="background:' + s.hex + '"></i>' + s.name; }
    function wsz(w) { return cm(w.w) + ' × ' + cm(w.top - w.sill); }
    if (a.light) out.push(['light', '빛', label(R3E.OPT.light, a.light)]);
    if (a.gaze) out.push(['gaze', '시선', label(R3E.OPT.gaze, a.gaze)]);
    if (a.feel && a.kind !== 'sheer') out.push(['feel', '분위기', label(R3E.OPT.feel, a.feel)]);
    var kdr = a.kind || kindNow();      // 못 들은 공간은 권하는 구성으로
    if (R3E.HOUSE.dtex && (kdr === 'double' || kdr === 'drape')) out.push(['dtex', '겉커튼 질감', label(R3E.OPT.dtex, R3E.HOUSE.dtex)]);
    if (R3E.HOUSE.stex && (kdr === 'double' || kdr === 'sheer')) out.push(['stex', '속커튼 질감', label(R3E.OPT.stex, R3E.HOUSE.stex)]);
    if (a.bkind && kdr === 'blind') out.push(['bkind', '종류', label(R3E.OPT.bkind, a.bkind)]);
    if (a.room) out.push(['room', '공간', cm(o.R.W) + ' × ' + cm(o.R.D) + ' × ' + cm(o.R.H)]);
    if (a.win) out.push(['win', '창', ws.length > 1 ? ws.length + '장 · ' + ws.map(wsz).join(', ') : wsz(ws[0]) + (ws[0].sill > 0.005 ? ' · 바닥에서 ' + cm(ws[0].sill) : '')]);
    if (a.box != null) {      // 창이 있는 벽마다 — 한 벽뿐이면 풀어서 한 줄로
      var us = []; ws.forEach(function (w) { if (us.indexOf(w.wall) < 0) us.push(w.wall); });
      function side(i, b) { if (b.len == null || b.at == null) return ''; var L = i === 0 || i === 2 ? o.R.W : o.R.D, l = b.at + L / 2, r = L - l - b.len; return l < 0.005 ? ' · 왼쪽 벽에 붙음' : r < 0.005 ? ' · 오른쪽 벽에 붙음' : ' · 왼쪽 벽에서 ' + cm(l); }      // 박스가 벽보다 짧을 때 그 자리
      out.push(['box', '커튼박스', us.map(function (i) { var b = o.boxes[i]; return !b.on ? '없음' : us.length > 1 ? cm(o.R.H + b.h) + ' · ' + cm(b.d) + (b.len != null ? ' · ' + cm(b.len) : '') + side(i, b) : '있음 · 바닥에서 ' + cm(o.R.H + b.h) + ' · 깊이 ' + cm(b.d) + (b.len != null ? ' · 길이 ' + cm(b.len) : '') + side(i, b); }).join(' / ')]);      // 길이는 벽 끝까지가 아닐 때만
    }
    if (a.dir != null) out.push(['dir', '창 방향', dirName(a.dir)]);
    if (a.view) out.push(['view', '창밖 · 층수', scnDef(o.C && o.C.scn).n + ' · ' + flrNum(o.C && o.C.flr, o.C && o.C.scn) + '층']);
    if (o.wall != null && o.floor != null) { out.push(['color', '벽', sw('wall', o.wall)]); out.push(['color', '바닥', sw('floor', o.floor)]); }
    if (a.fur) out.push(['fur', '가구', o.items.length ? o.items.map(function (it) { return '<i style="background:' + (it.hex || R3E.HATCH_BG) + '"></i>' + R3E.TYPES[it.type].name; }).join(' ') : '없음']);
    return out;
  }
  function isNum(k) { return k === 'room' || k === 'win' || k === 'box'; }      // 커튼박스: 창이 있는 벽마다 있음 · 없음, 있으면 바닥에서 높이와 앞뒤 폭
  // 폰에서 잰 값이 있거나 이미 답한 물음이면 '확인'(값이 보이고 다음 한 번 — 고칠 칸만 눌러 숫자판) / 처음 적는 물음이면 칸마다 차례로
  // 창은 줄마다 한 장(가로 · 세로 · 바닥에서) — 줄을 더하고 뺄 수 있다. map: 그 줄이 지금의 몇째 창인지(새 줄은 null)
  function openNum(k) {
    var pv = !answered(k) && R3E.P && R3E.P[k], d = R3E.GT || dims(), ws = winsNow(), ent;
    if (k === 'box') {      // 폰에서 재 온 값은 모든 벽에 깔린다 — 벽마다 다르면 여기서 고친다
      var fresh = !answered(k), us = wallsUsed(), pk = [], def = [R3E.P && R3E.P.boxTop ? R3E.P.boxTop : d[2] + 0.12, R3E.P && R3E.P.boxD ? R3E.P.boxD : 0.18]; ent = [];
      us.forEach(function (i) { var o = 3 + i * 2; if (!fresh && R3E.BOXES[i].on) def = [d[2] + d[o], d[o + 1]]; });      // 없던 벽에 있음을 누르면 옆 벽의 박스 값이 깔린다(ㄱ자 박스는 대개 같다)
      us.forEach(function (i) {
        var b = R3E.BOXES[i], o = 3 + i * 2, L = i === 0 || i === 2 ? d[0] : d[1], ln = Math.min(L, R3E.P && R3E.P.boxL && i === (R3E.P.wallOf || 0) ? R3E.P.boxL : L);      // 길이: 폰에서 따로 잰 값이 없으면 벽 길이
        if (!fresh) { pk.push(b.on ? 'y' : 'n'); if (b.on) ent.push(d[2] + d[o], d[o + 1], b.len == null ? L : Math.min(L, b.len)); else ent.push(def[0], def[1], L); }
        else { pk.push(R3E.P && R3E.P.box ? R3E.P.box : null); ent.push(def[0], def[1], ln); }
      });
      R3E.NUM = { key: k, buf: '', ent: ent, seq: false, i: -1, map: null, walls: us, pick: pk };
      return;
    }
    if (k === 'room') ent = pv ? R3E.P.room.slice() : [d[0], d[1], d[2]];
    else { ent = []; (pv ? R3E.P.win : ws.map(function (w) { return [w.w, w.top - w.sill, w.sill]; })).forEach(function (r) { ent.push(r[0], r[1], r[2]); }); }
    R3E.NUM = { key: k, buf: '', ent: ent, seq: !pv && !answered(k), map: k === 'win' ? ent.filter(function (v, i) { return i % 3 === 0; }).map(function (v, r) { return R3E.A.win ? r : null; }) : null };
    R3E.NUM.i = R3E.NUM.seq ? 0 : -1;
    R3E.NUM.sub = k === 'room' && R3E.BUILD && !answered(k) && !R3E.NUM.seq ? 0 : null;      // 263번: 짓기에서 폰 값을 확인할 때도 가로 · 세로 · 높이를 하나씩(다음 한 번에 한 칸)
    if (k === 'win') R3E.NUM.ns = pv ? R3E.P.win.map(function (r) { return r[3] || null; }) : ws.map(function (w) { return w.n || null; });      // 창짝 수 — 폰에서 고른 값(넷째 칸)이 있으면 따라온다
    if (k === 'win') R3E.NUM.pi = pv ? R3E.P.win.map(function (r, i) { return typeof r[4] === 'number' ? r[4] : i; }) : R3E.WINS.map(function (w, i) { return w.pi !== undefined ? w.pi : i; });      // 299번: 줄마다 폰 실측의 몇째 창(새 줄은 null) — 줄을 빼도 블라인드 나눔 · 견적이 제 창을 따라감. 번호를 모르는 옛 방은 지금 차례로
  }
  function placeWins(list) {      // 자리를 모르는 창은 창 벽에 놓아 둔다 — 자리는 방에서 끌어 맞춘다(옆 벽으로도)
    var fresh = list.filter(function (o) { return o.x == null; }), kept = list.filter(function (o) { return o.x != null; }), tot = 0, at, wall = 0, Lw = R3E.R.W;
    if (!fresh.length) return;
    if (!kept.length) {
      fresh.forEach(function (o) { o.w = clamp(o.w, R3E.WMIN, R3E.R.W - 0.3); tot += o.w; });
      if (tot <= R3E.R.W - 0.1) {      // 다 들어가면 벽에 고르게 띄워 놓는다 — 띄울 틈이 거의 없으면 붙여서(연창). 큰 거실의 4 m 창 둘 · 셋도 이렇게 놓이고, 자리는 끌어 맞춘다
        var gap = (R3E.R.W - tot) / (fresh.length + 1); if (gap < 0.2 || R3E.A.type === '베란다' || (R3E.P && R3E.P.type === '베란다')) gap = 0;      // 435번: 베란다 2·3짝 창은 벽에 여유가 있어도 붙여서(연창) 배치
        at = gap ? -R3E.R.W / 2 + gap : -tot / 2;
        fresh.forEach(function (o) { o.wall = 0; o.x = at + o.w / 2; at += o.w + gap; });
        return;
      }
      at = -R3E.R.W / 2 + 0.05;
      var side = R3E.cam.position.x >= 0 ? 3 : 1, sg = side === 3 ? -1 : 1, end0 = 0;      // 창 벽에 다 안 들어가면 옆 벽으로 — 지금 보이는 쪽 옆 벽(걷어 둔 벽으로 보내지 않는다)
      fresh.forEach(function (o) {
        if (wall === 0 && at + o.w > Lw / 2 - 0.02) { wall = side; Lw = R3E.R.D; end0 = at; at = -Lw / 2 + 0.05; }
        o.wall = wall; o.x = (wall === 0 ? 1 : sg) * (at + o.w / 2); at += o.w;      // 옆 벽에서는 창 벽과 만나는 모서리부터 채운다
      });
      if (wall !== 0) fresh.forEach(function (o) { if (o.wall === 0) o.x = sg > 0 ? o.x + R3E.R.W / 2 - 0.05 - end0 : o.x; });      // 창 벽의 창도 그 모서리 쪽으로 모은다(ㄱ자 창)
      return;
    }
    fresh.forEach(function (o) {
      var last = kept[kept.length - 1], L = wlen(last.wall), over;
      o.wall = last.wall; o.w = clamp(o.w, R3E.WMIN, L - 0.3); o.x = last.x + last.w / 2 + o.w / 2; over = o.x + o.w / 2 - (L / 2 - 0.02);
      if (over > 0) kept.concat([o]).forEach(function (q) { if (q.wall === o.wall) q.x -= over; });
      kept.push(o);
    });
  }
  function fitUnder(i) {      // 박스가 벽보다 짧으면 그 벽의 창들을 박스 밑으로 — 창은 늘 박스 밑에 있다(창 자리를 모를 때 벽 가운데에 놓아 두었으므로)
    var sg = boxSeg(i), lo = Infinity, hi = -Infinity, ws = R3E.WINS.filter(function (w) { return w.wall === i; });
    ws.forEach(function (w) { lo = Math.min(lo, w.x - w.w / 2); hi = Math.max(hi, w.x + w.w / 2); });
    if (!ws.length || (lo >= sg.a - 0.001 && hi <= sg.b + 0.001) || hi - lo > sg.b - sg.a) return;
    var dx = (sg.a + sg.b) / 2 - (lo + hi) / 2; ws.forEach(function (w) { w.x = snap(w.x + dx, 0.01); });
  }
  function applyNum() {
    var e = R3E.NUM.ent, old, list, r, src;
    if (R3E.NUM.key === 'room') { R3E.R.W = e[0] = clamp(e[0], 1.5, R3E.RMAX[0]); R3E.R.D = e[1] = clamp(e[1], 1.0, R3E.RMAX[1]); R3E.R.H = e[2] = clamp(e[2], 2.1, R3E.RMAX[2]); }      // 272번: 천장 높이 2.1 ~ 6 m
    else if (R3E.NUM.key === 'box') R3E.NUM.walls.forEach(function (wl, rr) {      // 바닥에서 커튼박스까지 − 바닥에서 천장까지 = 박스가 파인 깊이
      var b = R3E.BOXES[wl], on = R3E.NUM.pick[rr] === 'y';
      if (on) { var L = wlen(wl); b.h = clamp(e[rr * 3] - R3E.R.H, 0.03, 0.4); b.d = clamp(e[rr * 3 + 1], 0.06, 0.4); b.len = e[rr * 3 + 2] >= L - 0.005 ? null : clamp(e[rr * 3 + 2], 0.3, L); }      // 벽 길이와 같으면 벽 끝까지(null)
      if (on && b.len == null) b.at = null;
      else if (on && b.at == null && R3E.P && R3E.P.boxAt != null && wl === (R3E.P.wallOf || 0)) b.at = -wlen(wl) / 2 + R3E.P.boxAt;      // 폰에서 잰 박스 자리(왼쪽 벽에서 박스 끝까지)
      if (on && b.len != null) fitUnder(wl);
      R3E.setBox(wl, on);
    });
    else {
      old = R3E.WINS.slice(); list = [];
      var reqs = [];
      for (r = 0; r < e.length / 3; r++) {
        src = R3E.A.win && R3E.NUM.map[r] != null ? old[R3E.NUM.map[r]] : (R3E.NUM.hx && e.length / 3 === old.length ? old[r] : null);      // 451번: 손으로 옮긴 창(NUM.hx)은 창 수가 같으면 그 자리 그대로
        reqs.push({ w: Math.round(e[r * 3] * 100), h: Math.round(e[r * 3 + 1] * 100) });
        var o = { w: Math.max(R3E.WMIN, e[r * 3]), sill: clamp(e[r * 3 + 2], 0, R3E.R.H - 0.5), x: src ? src.x : null, wall: src ? src.wall : null, n: R3E.NUM.ns ? R3E.NUM.ns[r] || null : null, pi: R3E.NUM.pi ? R3E.NUM.pi[r] : (src ? src.pi : undefined) };      // 299번
        o.top = clamp(o.sill + e[r * 3 + 1], o.sill + R3E.WMIN, R3E.R.H - 0.03); list.push(o);
      }
      if (!(R3E.A.win && list.length === old.length && R3E.NUM.map.every(function (m, rr) { return m === rr; }))) { R3E.C.sz = {}; R3E.C.bl = {}; }      // 창이 늘거나 줄면 커튼 · 블라인드 크기는 권하는 값부터 다시
      placeWins(list); R3E.WINS.length = 0; list.forEach(function (q) { R3E.WINS.push(q); }); R3E.S.wsel = 0; R3E.S.csel = 0;
      var adj = [];      // 407번: 공간 크기에 맞춰 창 크기가 줄거나 바뀌었으면 짧은 안내
      for (r = 0; r < list.length; r++) {
        var aw = cm(list[r].w), ah = cm(list[r].top - list[r].sill);
        if (Math.abs(aw - reqs[r].w) >= 1 || Math.abs(ah - reqs[r].h) >= 1) adj.push(aw + ' × ' + ah + 'cm');
      }
      if (adj.length) showNote('공간 크기에 맞춰 창 크기를 ' + adj.join(', ') + '로 조정했습니다.');
    }
  }
  function fieldsHtml() {
    var names = R3E.FLD[R3E.NUM.key], n = names.length, rows = R3E.NUM.ent.length / n, h = '', r, i, j, on, v, soft;
    if (R3E.NUM.key === 'box') {      // 벽마다: 있음 · 없음(벽이 둘이면 그 벽의 창 크기가 옆에) → 있으면 바닥에서 · 앞뒤 폭
      var lab = false, wn = winsNow();
      R3E.NUM.walls.forEach(function (wl, rr) {
        var pk = R3E.NUM.pick[rr];
        h += '<div class="opts">' + R3E.OPT.box.map(function (o) { return '<button type="button" class="opt' + (pk === o[0] ? ' on' : '') + '" data-opt="box" data-val="' + o[0] + ':' + rr + '"><span>' + o[1] + '</span></button>'; }).join('')
          + (R3E.NUM.walls.length > 1 ? '<i class="sub">' + wn.filter(function (w) { return w.wall === wl; }).map(function (w) { return cm(w.w) + ' × ' + cm(w.top - w.sill); }).join(', ') + '</i>' : '') + '</div>';
        if (pk !== 'y') return;
        h += '<div class="frow">';
        for (i = 0; i < 3; i++) {
          j = rr * 3 + i; on = j === R3E.NUM.i; v = on && R3E.NUM.buf ? R3E.NUM.buf : cm(R3E.NUM.ent[j]);
          h += '<button type="button" class="fld' + (on ? ' on' : '') + (lab ? ' bare' : '') + '" data-fld="' + j + '"' + (lab ? ' aria-label="' + names[i] + '"' : '') + '>' + (lab ? '' : '<span class="sub">' + names[i] + '</span>') + '<span class="num' + (on && !R3E.NUM.buf ? ' soft' : '') + '">' + v + '</span></button>';
        }
        h += '</div>'; lab = true;
      });
      return h;
    }
    for (r = 0; r < rows; r++) {
      h += '<div class="frow">';
      for (i = 0; i < n; i++) {
        j = r * n + i; on = j === R3E.NUM.i; v = on && R3E.NUM.buf ? R3E.NUM.buf : cm(R3E.NUM.ent[j]); soft = on ? !R3E.NUM.buf : (R3E.NUM.seq && j > R3E.NUM.i) || (R3E.NUM.sub != null && j > R3E.NUM.sub);      // 263번: 아직 확인하지 않은 칸은 옅게
        h += '<button type="button" class="fld' + (on ? ' on' : '') + (r ? ' bare' : '') + '" data-fld="' + j + '"' + (r ? ' aria-label="' + names[i] + '"' : '') + '>' + (r ? '' : '<span class="sub">' + names[i] + '</span>') + '<span class="num' + (soft ? ' soft' : '') + '">' + v + '</span></button>';
      }
      if (R3E.NUM.key === 'win' && rows > 1 && R3E.NUM.i < 0) h += '<button type="button" class="act" data-winrm="' + r + '"><span>빼기</span></button>';
      h += '</div>';
    }
    if (R3E.NUM.key === 'win' && R3E.NUM.i < 0) h += '<div class="frow"><button type="button" class="act" id="r3d-winadd"><span>+ 창</span></button></div>'
      + '<div class="frow"><button type="button" class="act" data-wpos="l"><span>왼쪽 끝에</span></button><button type="button" class="act" data-wpos="c"><span>가운데</span></button><button type="button" class="act" data-wpos="r"><span>오른쪽 끝에</span></button></div>';      // 451번(AI 할 일 #312 3번 · 12-11 덕소 주방): 고른 창을 그 벽 왼쪽 끝 · 가운데 · 오른쪽 끝으로 — 끌기를 못 찾아도 한 번에
    return h;
  }
  function optsHtml(k, list, cur) {
    return '<div class="opts">' + list.map(function (o) {
      var on = Array.isArray(cur) ? cur.indexOf(o[0]) >= 0 : cur === o[0];
      return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-opt="' + k + '" data-val="' + o[0] + '"><span>' + o[1] + '</span></button>';
    }).join('') + '</div>';
  }
  function qHtml(k) {
    if (!k && R3E.BLD && R3E.ENDV) return '<h2>' + esc(R3E.HOST.name || '공간') + ' · 공간을 다 만들었습니다</h2><p class="r3d-endp">이제 원하시는 분위기를 말씀해 주세요.</p>';      // 267번: 다 지은 눈높이 — 오른쪽 장에 두 줄
    if (!k) return '';
    var h = '<h2>' + title(k) + '</h2>';
    if (isNum(k)) return h + '<div class="fields" id="r3d-flds"></div>' + R3E.KEYS;
    if (k === 'type') return h + optsHtml(k, R3E.SPACE_TYPES.map(function (t) { return [t, t]; }), R3E.A.type);      // 폰에서 안 잰 공간만 여기로 온다(폰에서 잰 공간은 공간 화면에 이미 떠 있다)
    if (k === 'color') {      // 폰 사진에서 잰 색이 있으면 그 둘만 보인다(고르는 것이 아니라 확인) — 다음 한 번에 벽, 이어서 바닥이 칠해진다
      var conf = pre('color');
      return h + '<div class="chips">' + ['wall', 'floor'].map(function (sf) {
        return R3E.SURFS[sf].map(function (c, i) {
          var on = (R3E.S[sf] != null ? R3E.S[sf] : R3E.P ? R3E.P[sf] : null) === i;
          return conf && !on ? '' : chipHtml('surf', sf + ':' + i, c.hex, c.name, sf === 'wall' ? '벽' : '바닥', on && !conf ? 'on' : '');
        }).join('');
      }).join('') + '</div>';
    }
    if (k === 'fur') { var fg = fgrpNow(); return '<div class="opts fgrp">' + R3E.FURG.map(function (g, i) { return '<button type="button" class="opt' + (i === fg ? ' on' : '') + '" data-fgrp="' + i + '"><span>' + g[0] + '</span></button>'; }).join('') + '</div><div class="chips fchips">' + R3E.FURG[fg][1].map(function (t) { return chipHtml('type', t, R3E.HATCH_BG, R3E.TYPES[t].name, ''); }).join('') + '</div>'; }      // 363번: 묶음 넷 + 그 묶음 가구만(15종이 한꺼번에 펼쳐져 위쪽이 안 보이던 것) · '큰 가구' 제목은 안 씀(누가 봐도 가구 — 사장님 12-04)      // 폰에서 못 잰 가구만 여기서 — 놓고 치수 · 색을 잰다
    if (k === 'dir') return h + optsHtml(k, R3E.OPT.dir, R3E.A.dir || (R3E.P && R3E.P.dir) || []);
    if (k === 'view') {
      var skv = scnNow();
      return h
        + '<p class="vsub">창밖 풍경</p>'
        + scnBtnsHtml(skv)
        + '<p class="vsub">층수</p>'
        + flrCtrlHtml(flrNow(), scnMaxFlr(skv))
        + '<p class="vsub">창틀 색</p>'
        + '<div class="scns">' + sashOptsHtml() + '</div>';
    }
    return h + optsHtml(k, R3E.OPT[k], R3E.A[k] != null ? R3E.A[k] : R3E.P ? R3E.P[k] : null);
  }
  function paintPanel() {
    var inPanel = R3E.S.step === 'measure', k = inPanel ? R3E.S.q : null, h = '';
    if (k && R3E.ENDV) R3E.ENDV = false;      // 267번: 되돌리기로 질문이 다시 열리면 끝 장면이 아님(손잡이 · '다음 →'으로, 다 고치면 다시 눈높이)
    if (inPanel) recList(JSON.parse(pack())).forEach(function (r) {
      if (r[0] === k || stepOf(r[0]) !== R3E.S.step) return;      // 묻기에서는 들은 말을, 재기에서는 잰 것을 — 다른 순서의 것은 머리의 순서를 눌러 본다
      h += '<button type="button" class="row" data-rec="' + r[0] + '"><span class="k">' + r[1] + '</span><span class="v">' + r[2] + '</span></button>';
    });
    if (h !== R3E.recSig) { R3E.recSig = h; R3E.rec.innerHTML = h; R3E.rec.scrollTop = R3E.rec.scrollHeight; }
    if (isNum(k)) { if (R3E.NUM.key !== k || (k === 'box' && R3E.NUM.walls.join() !== wallsUsed().join())) openNum(k); } else R3E.NUM.key = null;      // 창이 다른 벽으로 옮겨 가면 커튼박스 줄도 다시
    var q = qHtml(k);
    if (q !== R3E.qSig) { R3E.qSig = q; R3E.qbox.innerHTML = q; R3E.qbox.hidden = !q; R3E.fldSig = ''; }
    if (isNum(k)) { var f = fieldsHtml(); if (f !== R3E.fldSig) { R3E.fldSig = f; $('flds').innerHTML = f; } $('keys').hidden = R3E.NUM.i < 0; }
    R3E.pnext.hidden = isNum(k) && R3E.NUM.i >= 0;
    var need = k && !answered(k) && !pre(k) && !isNum(k) && k !== 'dir' && k !== 'fur' && k !== 'view';
    if (R3E.BEAT || (k === 'box' && R3E.NUM.key === k && R3E.NUM.pick.some(function (p) { return p == null; }))) need = true;      // 커튼박스: 벽마다 있음 · 없음을 골라야 넘어간다
    R3E.pnext.classList.toggle('off', !!need || (!k && !canStep(R3E.STEPS[R3E.STEPS.indexOf(R3E.S.step) + 1]) && !(R3E.BLD && R3E.ENDV)));
    R3E.app.dataset.endv = R3E.BLD && R3E.ENDV ? '1' : '';      // 267번: 다 지은 장면은 보기만(손잡이 · 치수 숨김 — 위 CSS)
    var pl = R3E.BLD && R3E.ENDV ? '질문으로 →' : '다음 →', ps = R3E.pnext.querySelector('span'); if (ps && ps.textContent !== pl) ps.textContent = pl;      // 267번: 그때 '다음' 단추는 '질문으로 →'
  }
  function paintHead() {      // 258번: 머리 — 공간 이름 · 측정 · 선택 · 도구(되돌리기 · 가구 · 낮 · 밤 · 위에서 · 눈높이)
    var h = '<h1>' + esc(R3E.HOST.name || '공간') + '</h1>';
    if (h !== R3E.headSig) { R3E.headSig = h; R3E.spacesEl.innerHTML = h; }
    [].forEach.call(R3E.root.querySelectorAll('.steps [data-step]'), function (el) { var st = el.dataset.step; el.classList.toggle('on', st === R3E.S.step); el.classList.toggle('off', st !== R3E.S.step && !canStep(st)); });
    R3E.app.dataset.step = R3E.S.step;
    var stk = R3E.S.step + (R3E.S.step === 'cur' ? '|' + R3E.S.part : ''); if (stk !== R3E.STGK) { R3E.STGK = stk; R3E.UB = R3E.UNDO.length; }      // 361번: 단계가 바뀌면 그때의 되돌리기 수를 적어 둔다(되돌리기 단추는 뒤로에 합침 — 결정 #570)
    var fn = R3E.S.hideFur === 2 ? '가구 보이기' : R3E.S.hideFur ? '가구 숨기기' : '가구 선만 보기'; R3E.fursBtn.classList.toggle('hid', !!R3E.S.hideFur); R3E.fursBtn.classList.toggle('gone', R3E.S.hideFur === 2); R3E.fursBtn.setAttribute('aria-pressed', !!R3E.S.hideFur); R3E.fursBtn.setAttribute('aria-label', fn); R3E.fursBtn.title = fn;
    var lkBtn = $('lock'); if (lkBtn) { var ln = R3E.S.lock ? '창문·가구 잠금 해제' : '창문·가구 잠금'; lkBtn.classList.toggle('on', !!R3E.S.lock); lkBtn.setAttribute('aria-pressed', String(!!R3E.S.lock)); lkBtn.setAttribute('aria-label', ln); lkBtn.title = ln; }      // 391번: 창문 · 가구 잠금 단추
    scnPaint(); var nlBtn = $('nl'); if (nlBtn) { nlBtn.classList.toggle('on', !!R3E.C.nl); nlBtn.setAttribute('aria-pressed', String(!!R3E.C.nl)); }      // 366번 · 384번
    [].forEach.call(R3E.root.querySelectorAll('[data-night]'), function (el) { var on = (el.dataset.night === '1') === !!R3E.S.night; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); });
    if ((R3E.S.view === 'hem' && !R3E.hemOK()) || (R3E.S.view === 'corner' && !R3E.cornerOK())) { R3E.setView(R3E.S.step === 'measure' ? 'top' : 'eye'); return; }
    [].forEach.call(R3E.root.querySelectorAll('.tools [data-view]'), function (el) { var on = el.dataset.view === R3E.S.view; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); });      // 밑단을 가까이 보는 동안에는 둘 다 점이 없다 — 어느 쪽이든 누르면 돌아온다
    var eyhEl = $('eyeh'); if (eyhEl) { eyhEl.hidden = R3E.S.view !== 'eye'; var ei = R3E.EYE_I[R3E.S.eyeh] ? R3E.S.eyeh : 1, eh = R3E.EYE_H[ei]; if (eyhEl.dataset.eh !== String(ei)) { eyhEl.dataset.eh = String(ei); eyhEl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + R3E.EYE_I[ei] + '</svg>'; eyhEl.setAttribute('aria-label', '눈높이 · ' + eh.n); eyhEl.title = '눈높이 · ' + eh.n; } }      // 388번 · 391번: 눈높이 3단 그림 단추 1개 순환
    R3E.canvas.setAttribute('aria-label', (R3E.HOST.name || '공간') + ' 모형');
  }
  function paintUI() { paintTray(); paintPanel(); paintHead(); paintLamp(); if (R3E.GUEST) paintGuest(); }      // 260번: 손님용 띠
  // ───── 260번: 손님용 — 고를 때 본 후보만 바꿔 걸어 보기(겉지 세 자리 · 속지 네 폭). 크기 · 모양은 손대지 않는다 ─────
  function gFab(c) { return enrichAppFab({ name: c.name || '', shelf: c.shelf || '', hex: hexOk(c.hex), density: c.density || null, gsm: c.gsm || null, blackout: c.blackout || null, blindKind: null, band: null }, c); }      // 422번: shelf 보존
  function guestSetup(G) {
    var isTop = G.view === 'top';      // 495번: 공간 화면 대각 위 정지 촬영
    R3E.GUEST = { d: G.drape ? G.drape.list : [], s: G.sheer ? G.sheer.list : [], di: G.drape ? G.drape.at : -1, si: G.sheer ? G.sheer.at : -1, last: null, still: !!G.still, view: isTop ? 'top' : 'eye' };
    R3E.GUEST.d0 = R3E.GUEST.di; R3E.GUEST.s0 = R3E.GUEST.si; R3E.GUEST.last = R3E.GUEST.d.length ? 'drape' : R3E.GUEST.s.length ? 'sheer' : kindNow() === 'sheer' ? 'sheer' : kindNow() === 'blind' ? 'blind' : 'drape';      // 273번: 블라인드 공간은 블라인드
    if (R3E.GUEST.d[R3E.GUEST.di]) R3E.LAYER.drape = gFab(R3E.GUEST.d[R3E.GUEST.di]);
    if (R3E.GUEST.s[R3E.GUEST.si]) { R3E.LAYER.sheer = gFab(R3E.GUEST.s[R3E.GUEST.si]); if (R3E.LVD[R3E.LAYER.sheer.density] != null) R3E.C.sl = R3E.LVD[R3E.LAYER.sheer.density]; }
    R3E.S.step = 'cur'; R3E.S.q = null; R3E.S.sel = null; R3E.S.view = isTop ? 'top' : 'eye'; R3E.V.t = isTop ? 0 : 1; R3E.S.night = false; R3E.S.hideFur = false;
    if (isTop) { R3E.V.az = G.az != null ? +G.az : 0.62; R3E.V.el = G.el != null ? +G.el : 0.56; }
    R3E.S.part = kindNow() === 'sheer' ? 'sheer' : 'drape';
    if (R3E.S.wall == null) R3E.S.wall = 0; if (R3E.S.floor == null) R3E.S.floor = 0;      // 색을 못 잰 공간도 그림은 나오게(견본 첫 색)
    R3E.RISE.k = 1; R3E.GLS.k = 1;      // 측정에서 아직 확인하지 않은 크기도 선 방으로 보여 준다(기록 A는 그대로 — 사장님 쪽 입체 방에서는 지금처럼 확인)
    R3E.C.open = G.open != null ? clamp(+G.open, 0, 1) : 0.7; R3E.C.sopen = 0;      // 마무리 그림과 같은 걷힘
    groups().forEach(function (g) { var z = R3E.szOf(gkey(g)); if (G.fit) z.pok = Math.min(R3E.POKMAX, (z.pok != null ? z.pok : R3E.CB(g).pok) + 1); });      // 리담 핏 = 한 폭 더(입체 방에서 정해 둔 폭 수가 있으면 그것에서)
  }
  function paintGuest() {
    if (!R3E.GUEST) return;
    [].forEach.call(R3E.root.querySelectorAll('.gtop [data-g]'), function (el) { var k = el.dataset.g; el.classList.toggle('on', k === 'night' ? !!R3E.S.night : k === 'day' ? !R3E.S.night : k === 'open' ? R3E.C.open > 0.5 : k === 'close' ? R3E.C.open <= 0.5 : false); });
    var band = $('gband'); if (!band || R3E.GUEST.still) return;
    function row(kind, k, list, at, at0) {
      if (!list.length) return '';
      return '<span class="k">' + k + '</span><div class="gc">' + list.map(function (c, i) {
        var pic = kind === 'sheer' ? lvIcon(R3E.LVD[c.density] != null ? R3E.LVD[c.density] : 1) : '';
        return '<button type="button" class="' + (i === at ? 'on' : '') + (i === at0 ? ' was' : '') + '" data-gk="' + kind + '" data-gi="' + i + '" aria-label="' + esc(c.name) + '"' + (kind === 'drape' ? ' style="background:' + (hexOk(c.hex) || '#ddd') + '"' : '') + '>' + pic + '</button>';
      }).join('') + '</div>';
    }
    var last = R3E.GUEST.last === 'blind' ? (R3E.LAYER.blind && R3E.LAYER.blind.name ? R3E.LAYER.blind : null) : R3E.GUEST.last === 'sheer' ? R3E.GUEST.s[R3E.GUEST.si] : R3E.GUEST.d[R3E.GUEST.di], lk = R3E.GUEST.last === 'blind' ? '블라인드' : R3E.GUEST.last === 'sheer' ? '속커튼' : '겉커튼';      // 273번: 블라인드는 고른 블라인드 이름(후보 줄은 없음)
    var h = '<div class="grows">' + row('drape', '겉커튼', R3E.GUEST.d, R3E.GUEST.di, R3E.GUEST.d0) + row('sheer', '속커튼', R3E.GUEST.s, R3E.GUEST.si, R3E.GUEST.s0) + '</div>'
      + '<div class="gwhy">' + (last ? '<h3>' + lk + ' · ' + esc(last.name) + (last.shelf ? '<span class="gshelf">' + esc(last.shelf) + '</span>' : '') + '</h3>' + (last.why ? '<p>' + esc(last.why) + '</p>' : '') : '')
      + '<button type="button" class="gfab" data-g="fabric"><span>다른 원단은 원단 고르기에서 →</span></button></div>'
      + '<button type="button" class="gok" data-g="ok"><span>이걸로 할게요</span></button>';
    if (band.innerHTML !== h) band.innerHTML = h;
  }
  function guestEnd(r) { var cb = R3E.ONFIN; R3E.ONFIN = null; if (cb) cb({ done: false, guest: r }); }      // 손님용은 입체 방 기록(room3d)을 고치지 않는다
  function guestTap(el) {
    var g = el.dataset.g, a, id;
    if (el.dataset.gk) {
      var kind = el.dataset.gk, i = +el.dataset.gi, c = kind === 'sheer' ? R3E.GUEST.s[i] : R3E.GUEST.d[i]; if (!c) return;
      R3E.GUEST.last = kind;
      if (kind === 'drape') { R3E.GUEST.di = i; R3E.LAYER.drape = gFab(c); if (kindNow() === 'double') R3E.S.part = 'drape'; }
      else { R3E.GUEST.si = i; R3E.LAYER.sheer = gFab(c); if (R3E.LVD[c.density] != null) R3E.C.sl = R3E.LVD[c.density]; if (kindNow() === 'double' || kindNow() === 'sheer') { R3E.S.part = 'sheer'; R3E.S.night = false; } }      // 속지는 낮에 본다(겉지는 양옆으로 걷힌다)
      R3E.openGeo(); render(); return;      // 381번: 바꿔 건 원단 모양 값이 다르면 그 겹을 다시 지음
    }
    if (g === 'photo') { takePhotoUi(); return; }      // 428번(결정 #685): 손님 화면 고화질 사진 찍기
    if (g === 'back') { guestEnd({ ok: false }); return; }
    if (g === 'ok') { guestEnd({ ok: true, drape: R3E.GUEST.di, sheer: R3E.GUEST.si }); return; }
    if (g === 'fabric') { guestEnd({ ok: false, goFabric: R3E.GUEST.last }); return; }
    if (g === 'day' || g === 'night') { var n = g === 'night'; if (n && R3E.S.part === 'sheer') R3E.S.part = 'drape'; if (R3E.S.night !== n) { R3E.S.night = n; render(); } return; }      // 밤은 겉지의 몫
    if (g === 'open' || g === 'close') {
      if (R3E.S.part === 'sheer' && kindNow() === 'double') { R3E.S.part = 'drape'; render(); }
      restoreOpen(); a = R3E.C.open; var b = g === 'open' ? 0.9 : 0; id = ++R3E.OPID;
      tween(800, function (k) { if (id === R3E.OPID) { R3E.C.open = a + (b - a) * k; R3E.openGeo(); } }, function () { paintGuest(); });      // 381번: 손님용 열기 · 닫기도 커튼만
      paintGuest(); return;
    }
  }

  return { topic: topic, title: title, label: label, lockHint: lockHint, showNote: showNote, sashOptsHtml: sashOptsHtml, syncFlrDom: syncFlrDom, scnPaint: scnPaint, scnOpen: scnOpen, setScn: setScn, setFloor: setFloor, setSash: setSash, setMold: setMold, setRail: setRail, setVer: setVer, tmFmt: tmFmt, tmName: tmName, tmLabelOnly: tmLabelOnly, tmPaint: tmPaint, tmWheelStopDrag: tmWheelStopDrag, tmWheelBuild: tmWheelBuild, tmWheelMark: tmWheelMark, tmOpen: tmOpen, tmTap: tmTap, tmConfirm: tmConfirm, paintBoard: paintBoard, lvIcon: lvIcon, chipHtml: chipHtml, tapChip: tapChip, joinChips: joinChips, stepHtml: stepHtml, slatNote: slatNote, srow: srow, sizeRows: sizeRows, partDone: partDone, layChip: layChip, finSetup: finSetup, finCands: finCands, finCand: finCand, finRows: finRows, sfinRow: sfinRow, dPleatRow: dPleatRow, dOpenRow: dOpenRow, dPokRow: dPokRow, sPleatRow: sPleatRow, finTap: finTap, hungHtml: hungHtml, paintTray: paintTray, dirName: dirName, recList: recList, isNum: isNum, openNum: openNum, placeWins: placeWins, fitUnder: fitUnder, applyNum: applyNum, fieldsHtml: fieldsHtml, optsHtml: optsHtml, qHtml: qHtml, paintPanel: paintPanel, paintHead: paintHead, paintUI: paintUI, gFab: gFab, guestSetup: guestSetup, paintGuest: paintGuest, guestEnd: guestEnd, guestTap: guestTap };
  };
})();
