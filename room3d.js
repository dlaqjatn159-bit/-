(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['room3d.js']='20261538';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// room3d.js — 입체 방(258번): 공간 하나를 선과 납작한 색의 모형으로 — 측정(폰에서 잰 값 확인) · 선택(고른 원단을 걸어 보고 크기 · 밑단 · 여닫기 · 블라인드 모양).
//  시안 19판(Claude outputs/시안/입체방_1124/19판.html)을 앱 모듈로 옮김. 공간 화면의 '입체 방' 단추가 window.RedamRoom3D.open()으로 연다(space.js).
//  금액: 이 파일은 금액을 셈하지 않는다. 완료 때 돌려주는 값 가운데 앱이 품목에 쓰는 것은 '손으로 바꾼 가로 · 세로(cm 차이)'와 '속지 리드밴드'뿐 — 나머지는 공간의 room3d 칸에만 남는다.
//  그림 엔진 three.js r187은 처음 열 때만 불러온다(cdnjs · 모듈 — 367번). 그리는 판(WebGL)은 한 번 만들어 다시 쓰고, 닫으면 그리기를 멈추고 화면에서 뗀다. 닫혀 있는 동안 document에 다는 귀는 없다.
//  열기: RedamRoom3D.open({ room, items, measure, fabricOf, onClose }) — onClose({ done, pack, sizes, layers, view, goFabric })
//  263번: open({ …, build: true }) = 공간 추가에서 공간을 짓는다(결정 #410 · 시안 2판, 화면 확인 #34) — 폰에서 잰 값도 '확인 전'으로 깔아 측정에서 하나씩 확인하며 짓고
//   (점 → 선 → 바닥 → 벽 → 창 → 박스 → 방향(빛이 처음 듦) → 색 → 가구), 측정이 끝나면 선택으로 가지 않고 닫으며 onClose({ done: false, pack, built })
//   built = { room: { w, d, h }, wins: [{ w, h, sill, wall, x, n, pi }], box: [...], dir: ['남'], wall: '#hex'|null, floor: '#hex'|null } (cm, sizesOut과 같은 꼴 · 색은 폰에서 잰 색을 확인한 것만)
//   색 질문은 폰에서 벽 · 바닥 색을 둘 다 잰 공간만 — 아니면 건너뛰고 앱의 색 단계가 잰다. 창밖은 언제나 납작한 그림 층(결정 #409)
(function () {
  'use strict';
  var THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.187.0/three.module.min.js';      // 367번: r187 모듈(함께 받는 core는 index.html importmap이 min으로) — sw.js 미리 받기 목록과 같은 주소
  // 420번(결정 #677 · #678 · 문서 #999): 창밖 3D 무대 세트(outside3d.js) + 1~25층 숫자(옛 4단계 자동 변환)
  var SASH_COLS = [
    { k: 'white',  n: '화이트',     hex: '#FBFAF7' },
    { k: 'wood',   n: '내추럴우드', hex: '#C49E72' },
    { k: 'walnut', n: '체리월넛',   hex: '#7A4E36' },
    { k: 'dark',   n: '다크그레이', hex: '#4F4E4C' }
  ];
  var SCN_LIST = [      // 423번(결정 #680 · #681 · 문서 #1009): 창밖 3D 무대 세트 4종
    { k: 'apt',   n: '아파트', max: 25, def: 12 },
    { k: 'villa', n: '주택가', max: 5,  def: 3 },
    { k: 'mount', n: '산',     max: 25, def: 9 },
    { k: 'city',  n: '도시',   max: 25, def: 15 }
  ];
  var SCN_MAP = { apt: SCN_LIST[0], villa: SCN_LIST[1], mount: SCN_LIST[2], city: SCN_LIST[3] };
  var SCN_LEG = {
    apt: 'apt', '신축 브랜드 아파트': 'apt', '아파트': 'apt',
    villa: 'villa', alley: 'villa', '골목 주택가': 'villa', '주택가': 'villa', '빌라': 'villa',
    mount: 'mount', bukhansan: 'mount', '북한산뷰': 'mount', '산': 'mount', '산뷰': 'mount',
    city: 'city', hangang: 'city', '도심': 'city', '한강뷰': 'city', '도시': 'city', '도시뷰': 'city'
  };
  function scnParse(v) {
    if (v == null || v === '') return null;
    var s = String(v).trim();
    return SCN_LEG[s] || SCN_LEG[s.toLowerCase()] || null;
  }
  function scnDef(v) { return SCN_MAP[scnParse(v) || 'apt'] || SCN_LIST[0]; }
  function scnMaxFlr(v) { return scnDef(v).max; }
  var FLOOR_DEF = 12, FLOOR_LEG = { '1': 1, '2_5': 4, '6_10': 8, '11p': 15 };
  var BAYOFF_M = [0, -4.5, -9.0, 4.5];
  function flrParse(v, maxFlr) {
    var mx = maxFlr || 25;
    if (v == null || v === '') return null;
    if (typeof v === 'number' && isFinite(v)) return Math.max(1, Math.min(mx, Math.round(v)));
    var s = String(v).trim();
    if (FLOOR_LEG[s] != null) return Math.max(1, Math.min(mx, FLOOR_LEG[s]));
    var m = s.match(/^\s*(\d{1,2})\s*층?\s*$/);
    return m ? Math.max(1, Math.min(mx, parseInt(m[1], 10))) : null;
  }
  function flrNum(v, scn) { var sd = scnDef(scn), n = flrParse(v, sd.max); return n != null ? n : sd.def; }
  function flrNla(n) { n = flrNum(n); return n <= 1 ? 18 : n <= 5 ? 9 : n <= 10 ? 0 : -12; }
  function dirKey(d) { return Array.isArray(d) && d.length ? d.slice().sort().join('') : ''; }
  var SCENE_URL = 'photos/scene/window_apt.jpg';      // 비침 작은 그림 1장(color-pick.js와 공용)
  var CSS = `/* 입체 방(258번) — 모든 모양은 .r3d 안에서만. 색 · 글꼴은 앱 토큰(tokens.css)을 쓴다 */
.r3d { position: fixed; inset: 0; z-index: 250; display: block; margin: 0; background: var(--bg); color: var(--text); font-family: var(--sans); font-size: 17px; line-height: 1.5; text-align: left; letter-spacing: normal; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; overflow: hidden; overscroll-behavior: contain; color-scheme: light; --bg: var(--rd-app-color-bg, #f7f5f1); --text: var(--rd-app-color-text, #2a2723); --muted: var(--rd-app-color-text-muted, #66615b); --ink14: var(--rd-app-color-line-ink, rgba(42, 39, 35, 0.14)); --ink45: var(--rd-app-color-line-joint, rgba(42, 39, 35, 0.45)); --point: var(--rd-common-point-base, #d6a466); --serif: var(--rd-font-family-serif, 'Noto Serif KR', Georgia, serif); --sans: var(--rd-app-font-sans, Pretendard, -apple-system, BlinkMacSystemFont, system-ui, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif); --hatch: repeating-linear-gradient(135deg, rgba(42, 39, 35, 0.18) 0 1px, rgba(42, 39, 35, 0) 1px 7px); }
.r3d, .r3d * { box-sizing: border-box; margin: 0; padding: 0; }
.r3d button { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; text-align: left; }
.r3d button:focus-visible { outline: 1px solid var(--text); outline-offset: 4px; }
.r3d [hidden] { display: none !important; }
.r3d .app { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto minmax(0, 1fr) auto; height: 100%; }
.r3d .head { grid-column: 1 / -1; display: flex; align-items: center; gap: 24px; padding: 16px 40px 0; min-width: 0; }
.r3d h1, .r3d h2 { font-family: var(--serif); font-weight: 400; font-size: 28px; line-height: 1.3; letter-spacing: -0.02em; }
.r3d h1 { white-space: nowrap; line-height: 1.2; }
.r3d .spaces { display: flex; align-items: center; gap: 20px; flex: none; }
.r3d .steps { display: flex; align-items: center; gap: 0; flex: none; }
.r3d .steps .act { position: relative; padding: 0 20px; }
.r3d .steps .act.on::before { position: absolute; left: 4px; top: 50%; margin: -4px 0 0; }
.r3d .steps .rule { width: 20px; height: 1px; background: var(--ink45); flex: none; }
.r3d .app[data-build="1"] .steps .rule, .r3d .app[data-build="1"] .steps [data-step="cur"] { display: none; }      /* 263번: 공간 짓기에는 '선택'이 없다 */
.r3d .app[data-fin="1"] .steps { display: none; }      /* 296번: 원단을 고른 뒤 여는 방(마무리) — 측정 · 선택 순서는 숨김 */
.r3d .fcand { padding: 24px 0 20px; border-top: 1px solid var(--ink14); }      /* 296번: 고를 때 본 후보 — 눌러 바꿔 걸어 봄(손님용 .gc 모양 그대로) */
.r3d .fsay { padding: 0 0 12px; margin-top: -6px; font-size: 15px; line-height: 1.45; color: var(--muted); word-break: keep-all; }      /* 296번: 이유 한 줄 · 마무리 줄 설명 */
.r3d .tools { margin-left: auto; display: flex; align-items: center; gap: 0; min-width: 0; overflow-x: auto; scrollbar-width: none; padding-left: 16px; }
.r3d .tools::-webkit-scrollbar { display: none; }
.r3d .tool { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; flex: none; border-radius: 50%; }
.r3d .tool svg, .r3d .ti svg { display: block; width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.2; stroke-linecap: round; stroke-linejoin: round; }
.r3d .tool.on::after { content: ''; position: absolute; left: 50%; bottom: 3px; width: 6px; height: 6px; margin-left: -3px; border-radius: 50%; background: var(--point); }
.r3d .tool.off { opacity: 0.3; pointer-events: none; }
.r3d .tool:active { background: var(--ink14); }
.r3d .tool .sl { display: none; }
.r3d .tool.hid .sl { display: block; }
.r3d .tool.hid .bd { opacity: 0.35; }
.r3d .tool.gone .bd { opacity: 0.12; }
.r3d .tsep { width: 1px; height: 20px; margin: 0 10px; background: var(--ink45); opacity: 0.5; flex: none; }
.r3d .tool.eyeh[hidden] { display: none; }      /* 391번(결정 #639): 눈높이 3단 그림 단추 1개 순환 */
.r3d .tool.lock .sh-c, .r3d .tool.lock.on .sh-o { display: none; }      /* 391번(결정 #639): 창문 · 가구 잠금 단추 */
.r3d .tool.lock.on .sh-c { display: block; }
@keyframes r3d-lock-pulse { 0%, 100% { transform: scale(1); background: transparent; } 35% { transform: scale(1.16); background: rgba(164, 102, 74, 0.18); } }
.r3d .tool.lock.pulse { animation: r3d-lock-pulse 0.45s ease; }
@media (prefers-reduced-motion: reduce) { .r3d .tool.lock.pulse { animation: none; } }
.r3d .tools, .r3d .steps { transition: opacity 0.3s ease; }
.r3d .act { display: inline-flex; align-items: center; height: 48px; min-width: 48px; font-size: 15px; white-space: nowrap; flex: none; }
.r3d .act > span { line-height: 1.35; }
.r3d .next > span { border-bottom: 1px solid var(--text); }
.r3d .next.quiet > span { border-bottom-color: transparent; }
.r3d .act.off { color: var(--muted); pointer-events: none; }
.r3d .act.off > span { border-bottom-color: transparent; }
.r3d .act.on { pointer-events: none; }
.r3d .act.on > span { border-bottom-color: transparent; }
.r3d .act.on::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--point); margin-right: 8px; }
.r3d .stage { grid-column: 1; grid-row: 2; position: relative; min-height: 0; min-width: 0; overflow: hidden; touch-action: none; }
.r3d .stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; cursor: grab; }
.r3d .stage.aim::after { content: ''; position: absolute; inset: 12px; border: 1px solid var(--ink45); pointer-events: none; }
.r3d .over { position: absolute; inset: 0; pointer-events: none; }
.r3d .app[data-endv="1"] .over { display: none; }      /* 267번: 다 지은 장면은 보기만 — 손잡이 · 치수 숨김 */
.r3d .r3d-endp { margin-top: 10px; color: #6b5d50; }      /* 267번: 다 지은 뒤 한 줄 */
.r3d .dim.hem { color: var(--text); font-size: 17px; }
.r3d .dim { position: absolute; left: 0; top: 0; padding: 0 8px; background: var(--bg); color: var(--muted); font-size: 15px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.r3d .grip { position: absolute; left: 0; top: 0; width: 48px; height: 48px; margin: -24px 0 0 -24px; pointer-events: auto; touch-action: none; cursor: grab; }
.r3d .grip::after { content: ''; position: absolute; left: 18px; top: 18px; width: 12px; height: 12px; background: #fff; border: 1px solid var(--text); }
.r3d .grip[data-grip="bx"]::after { left: 10px; top: 20px; width: 26px; height: 6px; }
/* 292번(결정 #484): 선택 화면의 커튼 · 블라인드 · 커튼박스 손잡이(.hg)는 '가장자리 잡기' — 평소에는 안 보이고 가장자리 어디든 잡고 끈다. 잠깐 보일 때(.hgw) · 1 cm 단추를 누를 때(.hgn) · 끄는 동안(.hga)만 가는 선이 보인다. 측정 화면의 손잡이는 흰 네모 그대로 */
.r3d .grip.hg { cursor: ew-resize; }
.r3d .grip.hg.ns { cursor: ns-resize; }
.r3d .grip.hg::after, .r3d .grip.hg.gp::before { left: 50%; top: 50%; border: 0; background: var(--text); opacity: 0; transition: opacity 0.6s ease, transform 0.22s cubic-bezier(0.2, 0, 0, 1); }
.r3d .grip.hg.pt::after { width: 3px; height: 30px; margin: -15px 0 0 -1.5px; box-shadow: 0 0 0 1px rgba(247, 245, 241, 0.9); }
.r3d .grip.hg.pt.bh::after { width: 30px; height: 3px; margin: -1.5px 0 0 -15px; }
.r3d .grip.hg.ln { height: 48px; }
.r3d .grip.hg.ln::after, .r3d .grip.hg.ln.gp::before { left: 0; right: 0; width: auto; height: 1.5px; margin: -0.75px 0 0; box-shadow: 0 0 0 0.5px rgba(247, 245, 241, 0.75); }
.r3d .grip.hg.ln.gp::before { content: ''; position: absolute; right: auto; width: var(--g0, 0px); }
.r3d .grip.hg.ln.gp::after { left: var(--g1, 0px); }
.r3d .grip.hg.ln[data-grip="co"]::after, .r3d .grip.hg.ln[data-grip="cl"]::after { background: repeating-linear-gradient(90deg, var(--text) 0, var(--text) 7px, transparent 7px, transparent 12px); box-shadow: none; }
.r3d .over.hgw .grip.hg::after, .r3d .over.hgw .grip.hg.gp::before { opacity: 0.5; transition: opacity 0.18s ease, transform 0.22s cubic-bezier(0.2, 0, 0, 1); }
.r3d .grip.hg.hgn::after, .r3d .grip.hg.hgn.gp::before { opacity: 0.9; transition: opacity 0.18s ease, transform 0.22s cubic-bezier(0.2, 0, 0, 1); }
@media (hover: hover) and (pointer: fine) { .r3d .grip.hg:hover::after, .r3d .grip.hg.gp:hover::before { opacity: 0.9; transition: opacity 0.18s ease, transform 0.22s cubic-bezier(0.2, 0, 0, 1); } }
.r3d .over.hgd .grip.hg::after, .r3d .over.hgd .grip.hg.gp::before { opacity: 0; transition: opacity 0.18s ease, transform 0.22s cubic-bezier(0.2, 0, 0, 1); }
.r3d .over.hgd .grip.hg.hga::after, .r3d .over.hgd .grip.hg.hga.gp::before { opacity: 1; }
.r3d .grip.hg.pt.hga::after, .r3d .grip.hg.pt.hgn::after { transform: scale(1.34, 1.5); }
.r3d .grip.hg.pt.bh.hga::after, .r3d .grip.hg.pt.bh.hgn::after { transform: scale(1.5, 1.34); }
.r3d .grip.hg.ln.hga::after, .r3d .grip.hg.ln.hga.gp::before, .r3d .grip.hg.ln.hgn::after, .r3d .grip.hg.ln.hgn.gp::before { height: 2.5px; margin-top: -1.25px; }
@media (prefers-reduced-motion: reduce) { .r3d .grip.hg::after, .r3d .grip.hg.gp::before { transition: none; } }
.r3d .none { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 40px; color: var(--muted); text-align: center; }
.r3d .board { position: absolute; right: 40px; top: 24px; width: 168px; height: 168px; background: var(--bg); box-shadow: 0 0 0 8px var(--bg), 0 0 0 8.5px var(--ink14); opacity: 0; transition: opacity 0.6s ease; pointer-events: none; }
.r3d .board, .r3d .board.show { display: none; }      /* 444번(12-11 사장님): 입체 방 오른쪽 위 조각보(공간 색 비율 판)를 숨김 — 그리는 코드(paintBoard)는 그대로, 이 줄을 '.r3d .board.show { opacity: 1; }'로 되돌리면 다시 보임 */
.r3d .app[data-step="cur"] .board { width: 136px; height: 136px; }
.r3d .piece { position: absolute; box-shadow: inset 0 0 0 1px var(--bg); transition: left 0.5s ease, top 0.5s ease, width 0.5s ease, height 0.5s ease, background-color 0.6s ease; }
.r3d .piece.dot::after { content: ''; position: absolute; left: 50%; top: 50%; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--point); box-shadow: 0 0 0 3px var(--bg); }
.r3d .panel { grid-column: 2; grid-row: 2 / 4; width: 420px; overflow: hidden; border-left: 1px solid var(--ink14); transition: width 0.45s ease, height 0.45s ease, border-color 0.45s ease; }
.r3d .pin { width: 420px; height: 100%; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto auto; padding: 8px 40px 20px 32px; }      /* 331번: 칸이 내용에 밀려 넓어지지 않게(오른쪽 잘림) */
.r3d .app[data-step="cur"] .pin { display: none; }
.r3d .rec { overflow-y: auto; scrollbar-width: none; min-height: 0; }
.r3d .rec::-webkit-scrollbar { display: none; }
.r3d .row { display: flex; align-items: center; gap: 16px; min-height: 48px; width: 100%; padding: 4px 0; }
.r3d .row + .row { border-top: 1px solid var(--ink14); }
.r3d .row .k { width: 72px; flex: none; font-size: 15px; color: var(--muted); }
.r3d .row .v { font-family: var(--serif); font-size: 17px; line-height: 1.35; display: flex; align-items: center; gap: 10px; min-width: 0; font-variant-numeric: tabular-nums; }
.r3d .row .v i { width: 20px; height: 20px; flex: none; box-shadow: inset 0 0 0 0.5px var(--ink14); }
.r3d .q { padding-top: 20px; border-top: 1px solid var(--text); }
.r3d .q h2 { margin-bottom: 8px; word-break: keep-all; }
.r3d .opts { display: flex; flex-wrap: wrap; gap: 0 28px; }
.r3d .chips { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 16px; }      /* 331번: 긴 이름이 칸을 밀지 않게 */
.r3d .opt { display: inline-flex; align-items: center; height: 48px; min-width: 48px; font-size: 17px; white-space: nowrap; }
.r3d .opt > span { line-height: 1.35; }
.r3d .opt.on::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--point); margin-right: 8px; }
.r3d .opt .sub { margin-left: 8px; font-size: 15px; font-style: normal; color: var(--muted); font-variant-numeric: tabular-nums; }
.r3d .opts + .opts, .r3d .fields .frow + .opts { border-top: 1px solid var(--ink14); }
.r3d .opts > .sub { align-self: center; margin-left: auto; font-size: 15px; font-style: normal; color: var(--muted); font-variant-numeric: tabular-nums; }
.r3d .q .chip { height: 64px; min-width: 0; }
.r3d .q .chip .tx { min-width: 0; }
.r3d .q .chip .nm { white-space: normal; word-break: keep-all; line-height: 1.25; }      /* 331번: '실측 때 측정한 색'처럼 긴 이름은 두 줄로(칸 높이 64 안) */
.r3d .q .fgrp { gap: 0 24px; border-bottom: 1px solid var(--ink14); }      /* 363번: 가구 묶음 넷(거실 · 침실 · 주방 · 가전) — 고른 묶음에 점 */
.r3d .q .fchips { min-height: 128px; align-content: start; }      /* 363번: 묶음 가구는 두 줄(한 묶음 넷까지) — 묶음을 바꿔도 칸 높이 그대로 */
.r3d .fields { margin-bottom: 8px; }
.r3d .frow { display: flex; align-items: center; gap: 32px; }
.r3d .fld { display: flex; flex-direction: column; justify-content: center; height: 72px; min-width: 64px; }
.r3d .fld.bare { height: 48px; }
.r3d .fld .sub { font-size: 15px; color: var(--muted); line-height: 1.35; }
.r3d .fld .num { font-family: var(--serif); font-size: 28px; line-height: 1.3; font-variant-numeric: tabular-nums; border-bottom: 1px solid transparent; min-width: 56px; }
.r3d .fld.on .num { border-bottom-color: var(--text); }
.r3d .fld .num.soft { color: var(--muted); }
.r3d .keys { display: grid; grid-template-columns: repeat(3, 1fr); border-top: 1px solid var(--ink14); }
.r3d .key { height: 56px; display: flex; align-items: center; justify-content: center; font-family: var(--serif); font-size: 28px; line-height: 1; font-variant-numeric: tabular-nums; border-bottom: 1px solid var(--ink14); }
.r3d .key:active { background: var(--ink14); }
.r3d .key.go { font-family: var(--sans); font-size: 17px; justify-content: flex-end; border-bottom-color: transparent; }
.r3d .key.go > span { border-bottom: 1px solid var(--text); line-height: 1.35; }
.r3d .key.del { border-bottom-color: transparent; }
.r3d .pfoot { display: flex; justify-content: flex-end; min-height: 48px; padding-top: 8px; }
.r3d .page { display: none; }
.r3d .app[data-step="cur"] .page { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; width: 420px; height: 100%; padding: 8px 40px 20px 32px; }
.r3d .layers { display: flex; align-items: center; gap: 20px; min-height: 56px; border-bottom: 1px solid var(--text); }
.r3d .layers .chip { position: relative; height: 56px; padding-left: 16px; }
.r3d .layers .act { margin-left: auto; color: var(--muted); }
.r3d .layers .act.open { color: var(--text); }
.r3d .kinds { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; padding: 4px 0; border-bottom: 1px solid var(--ink14); animation: r3d-rise 0.3s cubic-bezier(0.2, 0, 0, 1) backwards; }
.r3d .kinds .chip, .r3d .srow .chip { position: relative; height: 48px; padding-left: 14px; gap: 0; }
.r3d .layers .chip.on::before, .r3d .kinds .chip.on::before, .r3d .srow .chip.on::before { position: absolute; left: 0; top: 50%; margin: -4px 0 0; }
.r3d .shapeblk { margin-top: 28px; }
.r3d .srow { display: flex; align-items: center; gap: 0 16px; width: 100%; min-height: 50px; border-top: 1px solid var(--ink14); }
.r3d .srow.first, .r3d .srow.sub { border-top: 0; }      /* 266번: sub — 위 줄(가로 · 높이)에 딸린 단추 줄 */
.r3d .srow .chip[data-chip=slit], .r3d .srow .chip[data-chip=hem], .r3d .srow .chip[data-chip=tape], .r3d .srow .chip[data-chip=slat35], .r3d .srow .chip[data-chip=wround] { min-width: 48px; }
.r3d .srow.tall { min-height: 56px; }
.r3d .srow .k { width: 64px; flex: none; font-size: 15px; color: var(--muted); white-space: nowrap; }
.r3d .srow .v { position: relative; display: inline-flex; align-items: center; padding-left: 14px; font-family: var(--serif); font-size: 17px; line-height: 1.35; font-variant-numeric: tabular-nums; }
.r3d .srow.on .v::before { content: ''; position: absolute; left: 0; top: 50%; width: 8px; height: 8px; margin-top: -4px; border-radius: 50%; background: var(--point); }
.r3d .srow .ti { margin-left: auto; display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; flex: none; }
.r3d .shint { padding: 0 0 12px 94px; margin-top: -8px; font-size: 15px; color: var(--muted); }
.r3d .leaf { overflow-y: auto; scrollbar-width: none; min-height: 0; }
.r3d .leaf::-webkit-scrollbar { display: none; }
.r3d .chip { display: flex; align-items: center; gap: 14px; height: 72px; flex: none; touch-action: pan-x; cursor: grab; }
.r3d .chip.nd { cursor: pointer; }
.r3d .chip .sw { width: 48px; height: 48px; flex: none; box-shadow: inset 0 0 0 0.5px var(--ink14); }
.r3d .chip .ic { width: 48px; height: 48px; flex: none; display: block; box-shadow: inset 0 0 0 0.5px var(--ink14); }
.r3d .chip .ic svg { display: block; width: 100%; height: 100%; fill: none; stroke: var(--text); stroke-width: 1; }
.r3d .chip .pair { display: flex; flex: none; }
.r3d .chip .tx { display: flex; flex-direction: column; }
.r3d .chip .nm, .r3d .stepper .nm { font-family: var(--serif); font-size: 17px; line-height: 1.35; white-space: nowrap; }
.r3d .chip .sub { font-size: 15px; color: var(--muted); line-height: 1.35; white-space: nowrap; font-variant-numeric: tabular-nums; }
.r3d .chip.on::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--point); margin-right: -6px; flex: none; }
.r3d .chip.lifted { opacity: 0.25; }
.r3d .chip.off { color: var(--muted); pointer-events: none; }
.r3d .stepper { display: flex; align-items: center; gap: 4px; flex: none; }
.r3d .stepper .nm { min-width: 40px; text-align: center; font-variant-numeric: tabular-nums; }
.r3d .stepper .sub { font-size: 15px; color: var(--muted); margin-right: 4px; white-space: nowrap; }
.r3d .pm { position: relative; width: 48px; height: 48px; flex: none; }
.r3d .pm::before { content: ''; position: absolute; inset: 8px; border-radius: 50%; box-shadow: inset 0 0 0 1px var(--ink45); }
.r3d .pm::after { content: attr(data-g); position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 17px; line-height: 1; }
.r3d .pm.off { opacity: 0.3; pointer-events: none; }
.r3d .shape { position: absolute; left: 48px; top: 24px; display: flex; align-items: center; align-content: flex-start; gap: 0 20px; flex-wrap: wrap; width: 360px; max-height: min(440px, calc(100% - 150px)); overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; scrollbar-width: none; padding: 0 8px; background: var(--bg); box-shadow: 0 0 0 8px var(--bg), 0 0 0 8.5px var(--ink14); }      /* 363번: 폭은 360으로 정하고(옆으로 안 늘어남) 넘치는 줄은 칸 안에서 위아래로 쓸어 넘긴다 */
.r3d .shape::-webkit-scrollbar { display: none; }
.r3d .shape .chip { height: 56px; touch-action: pan-y; }      /* 363번: 칩 위에서 손가락을 위아래로 밀어도 목록이 넘어간다(방은 안 돎) */
.r3d .shape .gap { width: 100%; height: 1px; }      /* 363번: 묶음(실측 치수 · 모양 · 크기 · 돌리기) 사이 선은 가로로 — 묶음마다 새 줄 */
.r3d .gap { width: 1px; height: 40px; background: var(--ink14); flex: none; }
.r3d .lamp { position: absolute; left: 48px; bottom: 24px; display: flex; align-items: center; gap: 0 16px; flex-wrap: wrap; max-width: calc(100% - 96px); padding: 0 8px; background: var(--bg); box-shadow: 0 0 0 8px var(--bg), 0 0 0 8.5px var(--ink14); animation: r3d-rise 0.3s cubic-bezier(0.2, 0, 0, 1) backwards; }
.r3d .lamp .k { font-size: 15px; color: var(--muted); white-space: nowrap; }
.r3d .lamp .chip { position: relative; height: 48px; min-width: 48px; padding-left: 14px; gap: 8px; }
.r3d .lamp .chip.on::before { position: absolute; left: 0; top: 50%; margin: -4px 0 0; }
.r3d .lamp .chip i { width: 16px; height: 16px; flex: none; box-shadow: inset 0 0 0 0.5px var(--ink45); }
.r3d .lamp .note { margin-left: 8px; font-size: 15px; color: var(--muted); white-space: nowrap; }
.r3d .hung { display: flex; align-items: center; gap: 14px; min-height: 80px; padding: 12px 0; border-top: 1px solid var(--ink14); }
.r3d .hung .sw { display: block; width: 56px; height: 56px; flex: none; box-shadow: inset 0 0 0 0.5px var(--ink14); }
.r3d .hung .sw svg { display: block; width: 100%; height: 100%; }
.r3d .lvi { position: relative; display: block; width: 100%; height: 100%; overflow: hidden; }
.r3d .lvi i { position: absolute; inset: 0; }
.r3d .lvi .scn { inset: -8px; background: var(--scn, #dde5ea) center 62% / cover; }
.r3d .hung .tx { display: flex; flex-direction: column; min-width: 0; }
.r3d .hung .nm { font-family: var(--serif); font-size: 17px; line-height: 1.35; word-break: keep-all; }
.r3d .hung .sub { font-size: 15px; color: var(--muted); line-height: 1.35; word-break: keep-all; }
.r3d .hung .shelf { font-size: 13px; color: var(--muted); opacity: 0.72; line-height: 1.3; margin-top: 2px; }      /* 422번(결정 #679): 책자 정리 코드 작고 연하게 */
.r3d .gwhy .gshelf { font-family: var(--sans); font-size: 13px; font-weight: 400; color: var(--muted); opacity: 0.72; margin-left: 8px; }
.r3d .bcmp { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 0 10px; border-top: 1px solid var(--ink14); }      /* 422번(결정 #679): 실속 원단 이전/바꾼 원단 1초 전환 + 나란히 보기 */
.r3d .bcmp .bt { height: 34px; padding: 0 11px; border: 1px solid var(--ink14); font-size: 13px; color: var(--muted); display: inline-flex; align-items: center; gap: 6px; }
.r3d .bcmp .bt i { width: 12px; height: 12px; flex: none; box-shadow: inset 0 0 0 0.5px var(--ink14); }
.r3d .bcmp .bt.on { border-color: var(--text); color: var(--text); font-weight: 500; }
.r3d .bcmp .bside { margin-left: auto; font-size: 13px; color: var(--muted); height: 34px; display: inline-flex; align-items: center; }
.r3d .bcmp .bside span { border-bottom: 1px solid var(--ink45); }
.r3d .pdoor { display: flex; justify-content: flex-end; border-top: 1px solid var(--ink14); padding-top: 4px; }
/* 500번(결정 #791 2-1 · 시안 3판): 입체 방 비교 후보 세로 목록(최대 3안 · 각 줄 빼기 × · 아래 + 추가) & 원단 바로 바꾸기 */
.r3d .cands-wrap { display: flex; flex-direction: column; gap: 6px; padding-bottom: 12px; border-bottom: 1px solid var(--ink14); }
.r3d .cands-head { display: flex; align-items: center; justify-content: space-between; font-size: 13px; color: var(--muted); padding: 0 2px 2px; font-variant-numeric: tabular-nums; }
.r3d .cands-list { display: flex; flex-direction: column; gap: 8px; }
.r3d .cand-row { display: flex; align-items: stretch; gap: 8px; }
.r3d .cand-tab { flex: 1; min-width: 0; min-height: 48px; padding: 8px 12px; border: 1px solid var(--ink14); background: #fdfcfa; display: flex; align-items: center; gap: 10px; transition: border-color 0.15s ease, background 0.15s ease; }
.r3d .cand-tab:hover { border-color: var(--ink45); }
.r3d .cand-tab.on { border-color: var(--text); background: var(--bg); box-shadow: inset 3px 0 0 var(--text); }
.r3d .cand-no { display: inline-flex; align-items: center; gap: 6px; flex: none; font-family: var(--serif); font-size: 14px; line-height: 1.2; color: var(--muted); min-width: 44px; }
.r3d .cand-tab.on .cand-no { color: var(--text); font-weight: 500; }
.r3d .cand-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--point); flex: none; }
.r3d .cand-sw-wrap { position: relative; width: 22px; height: 22px; flex: none; }
.r3d .cand-sw-main { position: absolute; inset: 0; border: 0.5px solid var(--ink45); }
.r3d .cand-sw-sub { position: absolute; left: 0; top: 0; width: 10px; height: 22px; border-right: 0.5px solid var(--ink45); }
.r3d .cand-sw-blind { position: absolute; inset: 0; border: 0.5px solid var(--ink45); background-image: repeating-linear-gradient(180deg, rgba(42, 39, 35, 0.24) 0 1px, transparent 1px 5px); }
.r3d .cand-desc { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
.r3d .cand-kind { font-size: 13px; color: var(--muted); white-space: nowrap; }
.r3d .cand-sub { font-size: 14px; color: var(--text); font-weight: 500; word-break: keep-all; }
.r3d .cand-del { width: 48px; min-height: 48px; flex: none; border: 1px solid var(--ink14); background: var(--bg); display: inline-flex; align-items: center; justify-content: center; font-size: 18px; color: var(--muted); }
.r3d .cand-del:hover { border-color: var(--text); color: var(--text); background: #fdfcfa; }
.r3d .cand-add { width: 100%; min-height: 48px; padding: 8px 12px; border: 1px dashed var(--ink45); background: transparent; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 14px; color: var(--text); }
.r3d .cand-add:hover { border-color: var(--text); background: rgba(42, 39, 35, 0.04); }
.r3d .pdoor.is-cmp { padding: 8px 0; border-bottom: 1px solid var(--ink14); justify-content: stretch; }
.r3d .pdoor-swap { width: 100%; min-height: 48px; padding: 0 14px; border: 1px solid var(--ink45); background: #fdfcfa; font-size: 15px; color: var(--text); display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.r3d .pdoor-swap:hover { border-color: var(--text); }
.r3d .pdoor-swap.is-urgent { background: var(--text); color: #efe6da; border-color: var(--text); }
.r3d .pfoot .act.next.is-cmp-ok { width: 100%; min-height: 50px; padding: 0 20px; background: var(--text); color: #efe6da; font-family: var(--serif); justify-content: space-between; }
.r3d .pfoot .act.next.is-cmp-ok > span { border-bottom: 0; }
.r3d .pfoot .act.next.is-cmp-ok.off { opacity: 0.35; color: #efe6da; }
@keyframes r3d-rise {from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; }}
@keyframes r3d-fadein {from { opacity: 0; } to { opacity: 1; }}
.r3d .next { font-size: 17px; flex: none; }
.r3d .ghost { position: fixed; left: 0; top: 0; width: 56px; height: 56px; z-index: 100; pointer-events: none; box-shadow: inset 0 0 0 0.5px var(--ink14), 0 10px 28px rgba(42, 39, 35, 0.2); }
@media (max-width: 720px) {
  .r3d .app { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto auto; }
  .r3d .head { padding: 8px 20px 0; gap: 0 12px; flex-wrap: wrap; }
  .r3d h1, .r3d h2 { font-size: 22px; }
  .r3d .act { height: 40px; }
  .r3d .spaces { gap: 12px; }
  .r3d .steps { margin-left: -14px; width: 100%; }
  .r3d .steps .act { padding: 0 14px; }
  .r3d .steps .act.on::before { left: 0; }
  .r3d .steps .rule { width: 10px; }
  .r3d .tools { margin-left: -12px; padding-left: 0; width: calc(100% + 12px); }
  .r3d .tool { height: 44px; }
  .r3d .tool.on::after { bottom: 1px; }
  .r3d .tsep { margin: 0 4px; }
  .r3d .panel { grid-column: 1; grid-row: 3; width: auto; height: 48vh; border-left: 0; border-top: 1px solid var(--ink14); }
  .r3d .app[data-step="cur"] .panel { width: auto; height: 50vh; }
  .r3d .app[data-step="cur"] .page { width: auto; padding: 0 20px 8px; }
  .r3d .layers { gap: 14px; min-height: 48px; }
  .r3d .layers .chip { height: 48px; }
  .r3d .app[data-step="cur"] .board { display: none; }
  .r3d .pin { width: auto; padding: 0 20px 8px; }
  .r3d .q { padding-top: 12px; }
  .r3d .fld { height: 60px; }
  .r3d .fld .num { font-size: 22px; }
  .r3d .key { height: 44px; font-size: 22px; }
  .r3d .board { right: 20px; top: 16px; width: 104px; height: 104px; }
  .r3d .shape { left: 20px; top: 132px; gap: 0 12px; max-width: calc(100% - 40px); padding: 0 4px; }
  .r3d .stepper { gap: 0; }
  .r3d .stepper .nm { min-width: 32px; }
  .r3d .lamp { left: 20px; bottom: 8px; max-width: calc(100% - 40px); gap: 0 10px; padding: 0 4px; }
  .r3d .lamp .k { display: none; }
  .r3d .lamp .note { width: 100%; margin: 0 0 6px; }
}
.r3d .r3d-wait { position: absolute; inset: 0; z-index: 30; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 40px; background: var(--bg); color: var(--muted); text-align: center; }
.r3d.r3d-loading .r3d-wait, .r3d.r3d-fail .r3d-wait { display: flex; }
.r3d.r3d-loading .r3d-msg::after { content: ''; display: block; width: 8px; height: 8px; margin: 16px auto 0; border-radius: 50%; background: var(--point); animation: r3d-pulse 1.2s ease-in-out infinite; }
@keyframes r3d-pulse { 0%, 100% { opacity: 0.25; } 50% { opacity: 1; } }
.r3d .r3d-wait .act { justify-content: center; }
.r3d .ghost { z-index: 40; }
@media (prefers-reduced-motion: reduce) { .r3d .piece, .r3d .board, .r3d .panel, .r3d .tools, .r3d .steps { transition: none; } .r3d .kinds, .r3d .lamp, .r3d.r3d-loading .r3d-msg::after { animation: none; } }
/* 260번: 손님용(r3d-guest) — 머리의 순서 · 도구, 오른쪽 장, 방 위의 손잡이 · 색 조각 · 모양 줄 · 등 줄을 숨기고 방을 화면 가득, 아래는 종이 띠(후보 · 이유 한 줄 · 이걸로 할게요) */
.r3d.r3d-guest .head, .r3d.r3d-guest .panel, .r3d.r3d-guest .over, .r3d.r3d-guest .board, .r3d.r3d-guest .shape, .r3d.r3d-guest .lamp { display: none !important; }
.r3d .gtop, .r3d .gband, .r3d .gnote { display: none; }
.r3d.r3d-guest .gtop { display: flex; position: absolute; left: 0; right: 0; top: 0; z-index: 3; align-items: center; gap: 8px; padding: 16px 28px; pointer-events: none; }
.r3d.r3d-guest .gtop > * { pointer-events: auto; }
.r3d .gtop .gb { height: 44px; padding: 0 14px; background: rgba(247, 245, 241, 0.9); font-size: 15px; color: var(--muted); }
.r3d .gtop .gb.on { color: var(--text); box-shadow: inset 0 -1px 0 var(--text); }
.r3d .gtop .gb.gphoto { display: inline-flex; align-items: center; justify-content: center; width: 44px; padding: 0; color: var(--text); }
.r3d .gtop .gb.gphoto svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.r3d .tool.busy, .r3d .gtop .gb.busy { opacity: 0.45; pointer-events: none; }
.r3d .gtop .gback { font-family: var(--serif); font-size: 17px; color: var(--text); }
.r3d .gtop .gsp { flex: 1; }
.r3d.r3d-guest .gnote { display: block; position: absolute; right: 28px; bottom: 12px; z-index: 3; padding: 2px 8px; background: rgba(247, 245, 241, 0.85); font-size: 13px; color: var(--muted); pointer-events: none; }
.r3d.r3d-guest .gband { display: grid; grid-column: 1 / -1; grid-row: 3; grid-template-columns: auto minmax(0, 1fr) auto; gap: 36px; align-items: start; min-height: 168px; padding: 26px 40px 24px; border-top: 1px solid var(--ink14); background: var(--bg); }
.r3d .grows { display: grid; grid-template-columns: auto auto; column-gap: 18px; row-gap: 32px; align-items: center; }
.r3d .grows .k { font-size: 14px; color: var(--muted); }
.r3d .gc { display: flex; gap: 10px; }
.r3d .gc button { position: relative; width: 48px; height: 48px; border: 0.5px solid var(--ink14); overflow: visible; }
.r3d .gc button .lvi { position: absolute; inset: 0; }
.r3d .gc button.on::after { content: ''; position: absolute; left: 50%; bottom: -12px; width: 7px; height: 7px; margin-left: -3.5px; border-radius: 50%; background: var(--point); }
.r3d .gc button.was::before { content: '처음'; position: absolute; left: -4px; right: -4px; top: -19px; font-size: 11px; line-height: 1.4; color: var(--muted); text-align: center; }
.r3d .gwhy { min-width: 0; padding-top: 2px; }
.r3d .gwhy h3 { font-family: var(--serif); font-weight: 400; font-size: 24px; line-height: 1.3; letter-spacing: -0.02em; }
.r3d .gwhy p { margin-top: 6px; font-size: 16px; color: var(--muted); }
.r3d .gwhy .gfab { margin-top: 10px; font-size: 14px; color: var(--muted); }
.r3d .gwhy .gfab span { border-bottom: 1px solid var(--ink45); }
.r3d .gok { align-self: end; height: 48px; font-family: var(--serif); font-size: 22px; }
.r3d .gok span { border-bottom: 1px solid var(--text); }
/* 260번: 멈춘 그림(r3d-still) — 화면 밖에서 마무리 화면의 공간 그림 크기로 한 장만 그린다(보이지도 눌리지도 않음) */
.r3d.r3d-still { left: -20000px; top: 0; right: auto; bottom: auto; width: 520px; height: 350px; opacity: 0; pointer-events: none; }
.r3d.r3d-still.r3d-still-diag { width: 920px; height: 740px; }      /* 495번: 공간 화면 오른쪽 대각 위 대표 사진 해상도 */
.r3d.r3d-still .gtop, .r3d.r3d-still .gband, .r3d.r3d-still .gnote, .r3d.r3d-still .r3d-wait { display: none !important; }
/* 293번: 빛 조절 한 줄 — 달 · 바깥 빛 막대(하늘빛 띠, 가운데 눈금 = 흐린 날) · 해 | 전구(켜기 · 끄기) · 방 조명 빛 색 여섯 칸. 글자 이름표 없이 */
.r3d .tools [data-night], .r3d .tools [data-night="1"] + .tsep, .r3d .gtop [data-g="day"], .r3d .gtop [data-g="night"], .r3d .lamp { display: none !important; }
.r3d .lt { position: absolute; left: 48px; bottom: 28px; z-index: 3; display: flex; align-items: center; height: 56px; padding: 0 8px; background: rgba(247, 245, 241, 0.94); box-shadow: 0 0 0 0.5px var(--ink14), 0 12px 28px -14px rgba(42, 39, 35, 0.32); touch-action: none; }      /* 403번: 태블릿 104fps 확보 — WebGL 위 backdrop-filter 제거 */
.r3d.r3d-guest .lt { left: 28px; bottom: 16px; }
.r3d .lt[hidden], .r3d.r3d-still .lt { display: none !important; }
.r3d .lt .lti { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; flex: none; border-radius: 50%; color: var(--muted); transition: color 0.2s; }
.r3d .lt .lti:active { background: var(--ink14); }
.r3d .lt .lti svg { display: block; width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.2; stroke-linecap: round; stroke-linejoin: round; }
.r3d .lt .lti .glow { transition: fill 0.25s; }
.r3d .lt .lti.on { color: var(--text); }
.r3d .lt .lti.on .glow { fill: #F4D2A0; }
.r3d .lt .ltsep { width: 1px; height: 22px; margin: 0 8px; flex: none; background: var(--ink14); }
/* 362번: 조명 구성 — 전구 옆 단추(지금 구성의 천장 그림)를 누르면 위로 네 칸이 펼쳐진다. 그림이 곧 이름(천장을 위에서 본 등 자리) */
.r3d .lt .lcfw { position: relative; display: inline-flex; flex: none; }
.r3d .lt .lcfw[hidden], .r3d .lt .lcfs[hidden] { display: none; }
.r3d .lt .lcfs { position: absolute; left: 50%; bottom: 54px; transform: translateX(-50%); display: flex; gap: 2px; padding: 4px; background: rgba(247, 245, 241, 0.96); box-shadow: 0 0 0 0.5px var(--ink14), 0 12px 28px -14px rgba(42, 39, 35, 0.32); }      /* 403번 */
.r3d .lt .lcfs .lti { width: 56px; height: 56px; border-radius: 0; }
.r3d .lt .lcfs .lti svg { width: 32px; height: 32px; }
.r3d .lt .lcfs .lti.on { color: var(--text); box-shadow: inset 0 -2px 0 var(--text); }
.r3d .lt .lti svg .f { fill: currentColor; stroke: none; }
.r3d .lt .lti.dim { opacity: 0.4; }      /* 364번: 해 시간 — 밤이거나 그 시간에 곧바로 드는 해가 없으면 옅게(눌리기는 함) */
.r3d .lt .lti[hidden] { display: none; }
.r3d .ltx { position: relative; height: 56px; flex: none; cursor: pointer; touch-action: none; outline: none; --p: 1; --c: #f0c35a; }
.r3d .ltx[data-ltx="k"] { width: 176px; }
.r3d .ltx[data-ltx="sl"] { width: 200px; --c: #e9e2d6; }      /* 297번: 날개 각도 · 콤비 겹침 — 닫힘(어둠) ↔ 열림(밝음) */
.r3d .ltx[data-ltx="sl"] .tr { background: linear-gradient(90deg, #5d5852 0%, #efe9df 50%, #3f3b36 100%); }
.r3d .ltx[data-ltx="sl"].band .tr { background: linear-gradient(90deg, #5d5852 0%, #dcd5c9 50%, #fbfaf7 100%); }      /* 424번: 콤비 줄 하나 — 왼쪽(다 내림) ↔ 오른쪽(다 올림) 연속 감김 */
.r3d .ltx[data-ltx="sl"].band .tk { display: none; }
.r3d .lt.sl3 .ltx[data-ltx="k"] { width: 124px; } .r3d .lt.sl3 .ltx[data-ltx="sl"] { width: 136px; }      /* 390번 · 392번: 밝기 원형 다이얼 토글 폭에 맞춰 블라인드 줄 폭 여유 확대(탭 가로 1280에서 방 칸 안) */
.r3d .lt .lti.ltbm { position: relative; width: 40px; height: 40px; border-radius: 50%; color: var(--muted); transition: color 0.2s, background 0.2s, opacity 0.2s; }      /* 392번(결정 #641): 원형 다이얼 링 숫자 토글(색온도 ↔ 밝기 막대 공유) */
.r3d .lt .lti.ltbm.off { opacity: 0.55; }
.r3d .lt .lti.ltbm.on { color: var(--text); background: rgba(42, 39, 35, 0.08); }
.r3d .lt .lti.ltbm.on:active { background: var(--ink14); }
.r3d .lt .lti.ltbm svg { position: absolute; width: 32px; height: 32px; transform: rotate(-90deg); fill: none; }
.r3d .lt .lti.ltbm .rg-bg { stroke: rgba(42, 39, 35, 0.14); stroke-width: 2.2; }
.r3d .lt .lti.ltbm .rg-fg { stroke: var(--bc, #EDBC76); stroke-width: 2.4; stroke-linecap: round; transition: stroke-dasharray 0.14s, stroke 0.2s, stroke-width 0.18s; }
.r3d .lt .lti.ltbm.on .rg-fg { stroke: var(--text); stroke-width: 2.6; }
.r3d .lt .lti.ltbm.hi .rg-bg { stroke: rgba(240, 195, 90, 0.32); }
.r3d .lt .lti.ltbm .bn { position: relative; z-index: 1; font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1; letter-spacing: -0.4px; color: var(--text); }
.r3d .ltx[data-ltx="k"].brm .tr { display: block; background: linear-gradient(90deg, #433f3a 0%, var(--lc, #E4EDFB) 71.43%, #ffffff 100%); box-shadow: inset 0 0 0 0.5px rgba(42, 39, 35, 0.3); }
.r3d .ltx[data-ltx="k"].brm .sg { display: none; }
.r3d .ltx[data-ltx="k"].brm .tk { left: calc(14px + (100% - 28px) * 0.7143); }
.r3d .lt [data-slg][hidden] { display: none !important; }
.r3d .lt .sli { pointer-events: none; color: var(--muted); }
.r3d .lt .sli .sl-b, .r3d .lt .sli.band .sl-a { display: none; }
.r3d .lt .sli.band .sl-b { display: inline; }
.r3d .srow .k .sln { font-size: 12px; color: var(--muted); letter-spacing: 0; }
.r3d .ltx .tr { position: absolute; left: 14px; right: 14px; top: 50%; height: 6px; margin-top: -3px; border-radius: 3px; background: linear-gradient(90deg, #2b3040 0%, #7c8597 25%, #cfd3d6 50%, #f2e6c4 78%, #f0c35a 100%); box-shadow: inset 0 0 0 0.5px rgba(42, 39, 35, 0.3); transition: opacity 0.25s; }
.r3d .ltx[data-ltx="k"] .tr { display: flex; gap: 3px; background: none; box-shadow: none; }
.r3d .ltx .sg { flex: 1; height: 6px; border-radius: 3px; box-shadow: inset 0 0 0 0.5px rgba(42, 39, 35, 0.3); }
.r3d .ltx .tk { position: absolute; left: 50%; top: 50%; width: 1px; height: 5px; margin: 9px 0 0 -0.5px; background: var(--ink45); }
.r3d .ltx .th { position: absolute; top: 50%; left: calc(14px + (100% - 28px) * var(--p)); width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 1.5px rgba(253, 252, 250, 0.95), 0 0 0 2px rgba(42, 39, 35, 0.26), 0 2px 6px rgba(42, 39, 35, 0.24); transition: left 0.34s cubic-bezier(0.2, 0.9, 0.25, 1), transform 0.2s cubic-bezier(0.2, 0, 0, 1), box-shadow 0.2s, opacity 0.25s; }      /* 392번(결정 #641): 동심원 바깥 큰 원 제거 → 단일 원 16px 통일 */
.r3d .ltx.hold .th { transform: scale(1.22); box-shadow: 0 0 0 1.5px rgba(253, 252, 250, 0.98), 0 0 0 2px rgba(42, 39, 35, 0.36), 0 4px 10px rgba(42, 39, 35, 0.3); transition: transform 0.2s cubic-bezier(0.2, 0, 0, 1), box-shadow 0.2s; }
.r3d .ltx:focus-visible .th { box-shadow: 0 0 0 2px rgba(253, 252, 250, 0.98), 0 0 0 3.5px var(--text), 0 2px 6px rgba(42, 39, 35, 0.24); }
.r3d .ltx.off .tr { opacity: 0.38; }
.r3d .ltx.off .th { opacity: 0.5; }
@media (prefers-reduced-motion: reduce) { .r3d .ltx .th { transition: none; } }
.r3d .lt .ltdn { position: relative; display: inline-flex; align-items: center; padding: 2px; border-radius: 22px; background: rgba(42, 39, 35, 0.06); box-shadow: inset 0 0 0 0.5px var(--ink14); touch-action: none; flex: none; margin-right: 2px; }      /* 390번(결정 #637): 달 · 해 캡슐 — 누르면 즉시, 잡고 옆으로 밀면 스르르 흐름 */
.r3d .lt .ltdn .lti { width: 38px; height: 38px; border-radius: 19px; transition: color 0.2s, background 0.22s, box-shadow 0.22s, transform 0.16s; }
.r3d .lt .ltdn .lti.on { background: #fdfcfa; color: var(--text); box-shadow: 0 1px 3px rgba(42, 39, 35, 0.16), 0 0 0 0.5px rgba(42, 39, 35, 0.12); }
.r3d .lt .ltdn.drag .lti.hint { background: rgba(253, 252, 250, 0.78); color: var(--text); transform: scale(1.06); }
.r3d .lt .lti.lss { width: auto; min-width: 44px; padding: 0 10px; border-radius: 22px; font-size: 14px; letter-spacing: -0.2px; white-space: nowrap; color: var(--text); }      /* 380번 · 390번: 시간 단추('12월 오후 4시') */
.r3d .lt .lti.ltwx { width: auto; min-width: 44px; padding: 0 9px; gap: 4px; border-radius: 22px; font-size: 13px; letter-spacing: -0.2px; white-space: nowrap; color: var(--text); }      /* 390번: 날씨 3단계 단추(맑음 · 구름 · 흐림) */
.r3d .lt .lti.ltwx svg { width: 20px; height: 20px; }
.r3d .lt .lti.ltwx .wxl { line-height: 1; }
.r3d .lt .ltmw { position: relative; display: inline-flex; flex: none; }      /* 390번(결정 #637): 시간 단추를 누르면 위로 작은 휠 팝업(달 · 시간 돌리기 + 확인) */
.r3d .lt .ltmp { position: absolute; left: 0; bottom: 54px; z-index: 4; display: flex; flex-direction: column; gap: 8px; padding: 10px 12px 10px; width: 228px; background: rgba(247, 245, 241, 0.97); box-shadow: 0 0 0 0.5px var(--ink14), 0 14px 30px -12px rgba(42, 39, 35, 0.34); touch-action: auto; }
.r3d .lt .ltmp[hidden] { display: none; }
.r3d .lt .ltmp .tmwhs { position: relative; display: flex; gap: 6px; height: 156px; overflow: hidden; }
.r3d .lt .ltmp .tmwhs::before { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 36px; margin-top: -18px; border-top: 1px solid var(--ink14); border-bottom: 1px solid var(--ink14); background: rgba(42, 39, 35, 0.045); pointer-events: none; z-index: 1; }
.r3d .lt .ltmp .tmwhs::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(247, 245, 241, 0.92) 0%, rgba(247, 245, 241, 0) 32%, rgba(247, 245, 241, 0) 68%, rgba(247, 245, 241, 0.92) 100%); pointer-events: none; z-index: 2; }
.r3d .lt .ltmp .tmwh { flex: 1; height: 100%; overflow-y: auto; scroll-snap-type: y mandatory; -webkit-overflow-scrolling: touch; scrollbar-width: none; padding: 60px 0; box-sizing: border-box; cursor: grab; touch-action: pan-y; user-select: none; outline: none; }
.r3d .lt .ltmp .tmwh::-webkit-scrollbar { display: none; }
.r3d .lt .ltmp .tmwh.hr { flex: 1.55; }
.r3d .lt .ltmp .tmwh.drag { cursor: grabbing; scroll-snap-type: none; }
.r3d .lt .ltmp .tmwi { height: 36px; display: flex; align-items: center; justify-content: center; gap: 5px; scroll-snap-align: center; font-size: 14px; color: var(--muted); white-space: nowrap; cursor: pointer; transition: color 0.14s, font-weight 0.14s; }
.r3d .lt .ltmp .tmwi.on { color: var(--text); font-weight: 600; font-size: 15px; }
.r3d .lt .ltmp .tmwi .dot { width: 5px; height: 5px; border-radius: 50%; flex: none; background: #cbd2df; }
.r3d .lt .ltmp .tmwi.day .dot { background: #e8b85a; }
.r3d .lt .ltmp .tmok { width: 100%; height: 38px; border: 0; border-radius: 6px; background: var(--text); color: #fdfcfa; font-size: 14px; font-weight: 500; letter-spacing: -0.2px; text-align: center; cursor: pointer; }
.r3d .lt .ltmp .tmok:active { opacity: 0.85; }
.r3d .nlp { position: absolute; top: 12px; left: 8px; z-index: 4; display: flex; flex-direction: column; padding: 2px 12px; background: rgba(247, 245, 241, 0.96); box-shadow: 0 0 0 0.5px var(--ink14), 0 12px 28px -14px rgba(42, 39, 35, 0.32); touch-action: none; }      /* 378번 · 403번 */
.r3d .nlp[hidden] { display: none; }
.r3d .nlp .nlr { display: flex; align-items: center; }
.r3d .nlp .nlt { width: 72px; flex: none; font-size: 14px; color: var(--muted); white-space: nowrap; }
.r3d .nlp .nlt.r { text-align: right; }
.r3d .nlp .nlcb { flex: 1; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 6px 0 8px; }      /* 빛 장부 밤(결정 #712 ④): 가로등 빛 색 셋 */
.r3d .ltx[data-ltx="nla"], .r3d .ltx[data-ltx="nlg"], .r3d .ltx[data-ltx="nly"] { width: 200px; --c: #dfe6f5; }      /* 손잡이 가운데 점도 차가운 밤빛 */
.r3d .ltx[data-ltx="nla"] .tr, .r3d .ltx[data-ltx="nly"] .tr { background: linear-gradient(90deg, #8d97ab 0%, #d9dde6 50%, #8d97ab 100%); }      /* 가로등 높이 · 좌우 — 가운데(곧게)가 밝고 양 끝이 짙게 */
.r3d .ltx[data-ltx="nlg"] .tr { background: linear-gradient(90deg, #2b3040 0%, #7c8597 45%, #dfe6f5 100%); }      /* 가로등 세기 — 약하게(어둠) ↔ 세게(차가운 밝은 빛) */
/* 294번: 각도 조절 다섯 칩 — 이름 아래에 두 줄로 */
.r3d .srow.ang { flex-wrap: wrap; padding: 6px 0 2px; }
.r3d .srow.ang .k { width: 100%; margin-bottom: -4px; }
.r3d .srow.ang .chip { height: 44px; }
/* 384·420번: 층수 · 창틀 색 · 몰딩 · 난간 작은 창(.scnp) */
.r3d .scnp { position: absolute; top: 12px; left: 8px; z-index: 4; display: flex; flex-direction: column; gap: 10px; min-width: 280px; padding: 12px 14px; background: rgba(247, 245, 241, 0.96); box-shadow: 0 0 0 0.5px var(--ink14), 0 12px 28px -14px rgba(42, 39, 35, 0.32); }      /* 403·420번 */
.r3d .scnp[hidden], .r3d.r3d-guest .scnp { display: none !important; }
.r3d .scnp .scnk { font-size: 13px; color: var(--muted); line-height: 1.2; }
.r3d .scnbtns { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }      /* 423번(결정 #680 · #681): 창밖 4종 선택 */
.r3d .scnbtns .scnbtn { appearance: none; height: 36px; padding: 0 6px; border: 1px solid var(--ink14); background: var(--bg); color: var(--muted); font: inherit; font-size: 14px; text-align: center; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 5px; white-space: nowrap; }
.r3d .scnbtns .scnbtn.on { border-color: var(--ink45); color: var(--text); font-weight: 500; }
.r3d .scnbtns .scnbtn.on::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: var(--point); flex: none; }
.r3d .scnflr { display: flex; align-items: center; gap: 8px; padding: 2px 0 4px; }
.r3d .scnflr .flrbtn { appearance: none; width: 32px; height: 32px; border: 1px solid var(--ink14); background: var(--bg); color: var(--text); font: inherit; font-size: 17px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.r3d .scnflr .flrbtn:active { border-color: var(--ink45); }
.r3d .scnflr .flrrng { flex: 1; min-width: 110px; height: 28px; accent-color: var(--point); cursor: pointer; }
.r3d .scnflr .flrval { min-width: 3.1em; text-align: right; font-size: 15px; font-weight: 600; color: var(--text); font-variant-numeric: tabular-nums; }
.r3d .scnp .scnd { display: flex; flex-wrap: wrap; gap: 0 18px; border-top: 1px solid var(--ink14); padding-top: 4px; }
.r3d .scnp .scnd .opt { height: 40px; font-size: 15px; }
.r3d .scns { display: flex; flex-wrap: wrap; gap: 6px 10px; border-top: 1px solid var(--ink14); padding-top: 8px; }
.r3d .q .scns { border-top: 0; padding-top: 4px; margin-top: 2px; }
.r3d .sashopt { position: relative; display: inline-flex; align-items: center; gap: 6px; padding: 5px 9px 5px 6px; border: 1px solid var(--ink14); background: none; cursor: pointer; font-size: 13px; color: var(--muted); }
.r3d .sashopt .sw { display: inline-block; width: 16px; height: 16px; border-radius: 2px; box-shadow: inset 0 0 0 0.5px var(--ink45); }
.r3d .sashopt.on { border-color: var(--ink45); color: var(--text); font-weight: 500; }
.r3d .sashopt.on::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--point); margin-left: 2px; }
.r3d .q .vsub { font-size: 14px; color: var(--muted); margin: 4px 0 2px; }
.r3d .r3d-note { position: absolute; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 20; padding: 10px 18px; background: var(--text); color: #fdfcfa; font-size: 14px; line-height: 1.4; white-space: nowrap; pointer-events: none; box-shadow: 0 8px 24px -10px rgba(42, 39, 35, 0.45); opacity: 0; transition: opacity 0.2s; }      /* 407·417번: 짧은 안내 + 되돌리기 단추 */
.r3d .r3d-note.on { opacity: 1; }
.r3d .r3d-note.with-act { pointer-events: auto; display: flex; align-items: center; gap: 12px; }
.r3d .r3d-note .nact { appearance: none; border: 0; background: none; padding: 2px 4px; color: var(--point); font: inherit; font-weight: 600; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }`;
  var MARKUP = "<div class=\"app\" id=\"r3d-app\" data-step=\"measure\"><header class=\"head\"><button class=\"act\" id=\"r3d-back\" type=\"button\"><span>뒤로</span></button><div class=\"spaces\" id=\"r3d-spaces\"></div><nav class=\"steps\" aria-label=\"순서\"><button class=\"act on\" data-step=\"measure\" type=\"button\"><span>측정</span></button><i class=\"rule\"></i><button class=\"act off\" data-step=\"cur\" type=\"button\"><span>선택</span></button></nav><div class=\"tools\" role=\"toolbar\" aria-label=\"보는 방법\"><button class=\"tool\" id=\"r3d-scn\" type=\"button\" aria-label=\"창밖 풍경\" title=\"창밖 풍경\" aria-expanded=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"1.5\"/><path d=\"M3.5 15.5l4.8-4.5 3.7 3.5 3-2.8 5.5 4.8\"/><circle cx=\"15.5\" cy=\"9\" r=\"1.4\"/></svg></button><button class=\"tool\" id=\"r3d-nl\" type=\"button\" aria-label=\"바깥 밤빛\" title=\"바깥 밤빛\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M7 21V7.5A3.5 3.5 0 0 1 10.5 4H14\"/><path d=\"M12.5 4h5l-.8 2.5h-3.4z\"/><path d=\"M13.8 9.5l-1.6 3.5M16.2 9.5l1.6 3.5\"/><path d=\"M5 21h4\"/></svg></button><button class=\"tool\" id=\"r3d-furs\" type=\"button\" aria-label=\"가구 숨기기\" title=\"가구 숨기기\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><g class=\"bd\"><path d=\"M5 11V7.5A1.5 1.5 0 0 1 6.5 6h11A1.5 1.5 0 0 1 19 7.5V11\"/><path d=\"M3 12.5a2 2 0 0 1 4 0V14h10v-1.5a2 2 0 0 1 4 0V17H3z\"/><path d=\"M5 17v2M19 17v2\"/></g><path class=\"sl\" d=\"M4 3.5l16 17\"/></svg></button><button class=\"tool lock\" id=\"r3d-lock\" type=\"button\" aria-label=\"창문·가구 잠금\" title=\"창문·가구 잠금\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"5.5\" y=\"11\" width=\"13\" height=\"9\" rx=\"1.8\"/><path class=\"sh-o\" d=\"M8.5 11V7.5a3.5 3.5 0 0 1 6.7-1.4\"/><path class=\"sh-c\" d=\"M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11\"/><circle cx=\"12\" cy=\"15.5\" r=\"1\"/></svg></button><i class=\"tsep\"></i><button class=\"tool on\" data-night=\"0\" type=\"button\" aria-label=\"낮으로 보기\" title=\"낮\" aria-pressed=\"true\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"3.75\"/><path d=\"M12 2.75v2M12 19.25v2M2.75 12h2M19.25 12h2M5.46 5.46l1.42 1.42M17.12 17.12l1.42 1.42M5.46 18.54l1.42-1.42M17.12 6.88l1.42-1.42\"/></svg></button><button class=\"tool\" data-night=\"1\" type=\"button\" aria-label=\"밤으로 보기\" title=\"밤\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z\"/></svg></button><i class=\"tsep\"></i><button class=\"tool on\" data-view=\"top\" type=\"button\" aria-label=\"위에서 보기\" title=\"위에서\" aria-pressed=\"true\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3l8 4.5v9L12 21l-8-4.5v-9z\"/><path d=\"M4 7.5l8 4.5 8-4.5M12 12v9\"/></svg></button><button class=\"tool\" data-view=\"eye\" type=\"button\" aria-label=\"눈높이로 보기\" title=\"눈높이\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M2.5 12S6 5.75 12 5.75 21.5 12 21.5 12 18 18.25 12 18.25 2.5 12 2.5 12z\"/><circle cx=\"12\" cy=\"12\" r=\"2.75\"/></svg></button><button class=\"tool eyeh\" id=\"r3d-eyeh\" type=\"button\" aria-label=\"눈높이 · 중간\" title=\"눈높이 · 중간\" hidden></button><i class=\"tsep\"></i><button class=\"tool\" id=\"r3d-photo\" type=\"button\" aria-label=\"사진 찍기\" title=\"고화질 사진 찍기\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4.5 8.5h3l1.4-2h6.2l1.4 2h3a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5V10a1.5 1.5 0 0 1 1.5-1.5z\"/><circle cx=\"12\" cy=\"14\" r=\"3.2\"/></svg></button></div></header><main class=\"stage\" id=\"r3d-stage\"><canvas id=\"r3d-gl\" aria-label=\"공간 모형\"></canvas><div class=\"over\" id=\"r3d-over\"></div><div class=\"board\" id=\"r3d-board\" aria-hidden=\"true\"></div><div class=\"shape\" id=\"r3d-shape\" hidden></div><div class=\"lamp\" id=\"r3d-lamp\" hidden></div><div class=\"r3d-note\" id=\"r3d-note\" role=\"status\" aria-live=\"polite\" hidden></div></main><aside class=\"panel\" id=\"r3d-panel\"><div class=\"pin\"><div class=\"rec\" id=\"r3d-rec\"></div><div class=\"q\" id=\"r3d-q\" hidden></div><div class=\"pfoot\"><button class=\"act next\" id=\"r3d-pnext\" type=\"button\"><span>다음 →</span></button></div></div><div class=\"page\"><div class=\"phead\"><div class=\"cands-wrap\" id=\"r3d-cands\" hidden></div><div class=\"layers\" id=\"r3d-layers\"></div><div class=\"kinds\" id=\"r3d-kinds\" hidden></div></div><div class=\"leaf\" id=\"r3d-tray\"></div><div class=\"pfoot\"><button class=\"act next\" id=\"r3d-next\" type=\"button\"><span>다음 →</span></button></div></div></aside></div><div class=\"r3d-wait\" role=\"status\"><p class=\"r3d-msg\">입체 방을 준비하고 있습니다</p><button type=\"button\" class=\"act next r3d-close\" hidden><span>닫기</span></button></div>";
  var ROOT = null, ENG = null, OPEN = false, OPTS = null, TOKEN = 0, loadP = null, styled = false;
  // 260번: 손님용 머리 줄 — 마무리로(바꾼 것 안 넣음) · 낮/밤 · 걷기/치기. 창밖 한 줄은 지금 그대로(사진)
  var GUEST_TOP = '<div class="gtop" id="r3d-gtop"><button type="button" class="gb gback" data-g="back">← 마무리로</button><span class="gsp"></span>'
    + '<button type="button" class="gb" data-g="day">낮</button><button type="button" class="gb" data-g="night">밤</button>'
    + '<button type="button" class="gb" data-g="open">열기</button><button type="button" class="gb" data-g="close">닫기</button>'
    + '<button type="button" class="gb gphoto" id="r3d-gphoto" data-g="photo" aria-label="사진 찍기" title="고화질 사진 찍기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 8.5h3l1.4-2h6.2l1.4 2h3a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5V10a1.5 1.5 0 0 1 1.5-1.5z"/><circle cx="12" cy="14" r="3.2"/></svg></button></div>';      // 383·428번(결정 #620 · #685): 손님 화면 공용 사진 찍기 버튼
  // 297번: 빛 조절 줄의 셋째 막대 — 블라인드가 걸렸을 때만 보인다. 우드 · 알루미늄은 날개 각도, 콤비는 두 겹의 겹침
  var SL_UI = '<i class="ltsep" data-slg hidden></i><span class="lti sli" data-slg hidden aria-hidden="true"><svg viewBox="0 0 24 24"><path class="sl-a" d="M5 7.5l14 2M5 12l14 2M5 16.5l14 2"/><path class="sl-b" d="M5 6h14M5 9h14M5 13h14M5 16h14"/></svg></span>'
    + '<div class="ltx" id="r3d-ltsl" data-ltx="sl" data-slg hidden role="slider" tabindex="0" aria-label="날개 각도" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i class="tr"></i><i class="tk"></i><i class="th"></i></div>';
  // 293번: 빛 조절 한 줄 — 달 · 바깥 빛 막대 · 해 | 전구 · 방 조명 빛 색 여섯 칸(2700 · 3000 · 4000 · 5000 · 5700 · 6500K)
  // 389번 · 393번: 천장 조명 5종 — 천장을 위에서 본 그림(위쪽이 창). 0 둥근 사각 기본 방등 · 1 엣지등+포인트 매입등 · 2 무메인등 2줄 월워싱 매입등 · 3 우물천장 4면 간접등+매입등(실링팬 제거) · 4 2줄 매립 블랙 마그네틱 레일등
  var LMI = ['<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><rect x="8.2" y="8.8" width="7.6" height="6.4" rx="2"/><rect class="f" x="9.8" y="10.2" width="4.4" height="3.6" rx="1.1"/>',
    '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><rect class="f" x="7.8" y="10.4" width="8.4" height="3.2" rx="0.7"/><circle class="f" cx="5.8" cy="8.5" r="0.95"/><circle class="f" cx="5.8" cy="15.5" r="0.95"/><circle class="f" cx="18.2" cy="8.5" r="0.95"/><circle class="f" cx="18.2" cy="15.5" r="0.95"/>',
    '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><circle class="f" cx="6.5" cy="7.8" r="1"/><circle class="f" cx="6.5" cy="12" r="1"/><circle class="f" cx="6.5" cy="16.2" r="1"/><circle class="f" cx="17.5" cy="7.8" r="1"/><circle class="f" cx="17.5" cy="12" r="1"/><circle class="f" cx="17.5" cy="16.2" r="1"/>',
    '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><rect x="7" y="7.8" width="10" height="8.4" rx="0.6"/><rect x="8.8" y="9.4" width="6.4" height="5.2" rx="0.4" stroke-dasharray="1.6 1.4"/><circle class="f" cx="5.4" cy="6.4" r="0.85"/><circle class="f" cx="18.6" cy="6.4" r="0.85"/><circle class="f" cx="5.4" cy="17.6" r="0.85"/><circle class="f" cx="18.6" cy="17.6" r="0.85"/>',
    '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path d="M8.5 7v10M15.5 7v10" stroke-width="1.6"/><circle class="f" cx="8.5" cy="8.5" r="1.15"/><circle class="f" cx="8.5" cy="15.5" r="1.15"/><circle class="f" cx="15.5" cy="8.5" r="1.15"/><circle class="f" cx="15.5" cy="15.5" r="1.15"/>'];
  var LMN = ['둥근 사각 기본 방등', '엣지등과 포인트 매입등', '무메인등 양쪽 벽 매입등', '우물천장 간접등과 매입등', '마그네틱 레일등'];      // 소리로 읽는 이름(화면에는 안 보임 · 아이콘만 유지)
  function lmSvg(i) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + LMI[i] + '</svg>'; }
  var LM_UI = '<span class="lcfw"><button type="button" class="lti" id="r3d-ltcf" data-ltb="cf" aria-label="조명 구성" aria-expanded="false">' + lmSvg(0) + '</button><span class="lcfs" id="r3d-ltcfs" hidden>'
    + LMI.map(function (s, i) { return '<button type="button" class="lti" data-ltcf="' + i + '" aria-label="' + LMN[i] + '">' + lmSvg(i) + '</button>'; }).join('') + '</span></span>'
    + '<button type="button" class="lti" id="r3d-ltcove" data-ltb="cove" aria-label="커튼박스 간접등" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="glow" d="M6.2 8.2h11.6l1.7 8.4H4.5z" stroke="none"/><path d="M3.5 5.5h17v3.2h-2.2V7.2H5.7v1.5H3.5z"/><path d="M8 11.4l-0.9 4.8M12 11.4v5.2M16 11.4l0.9 4.8"/><path d="M4.5 19.2c2.5-1.2 5 1.2 7.5 0s5 1.2 7.5 0"/></svg></button>';
  // 390번(결정 #637): 날씨 3단계 — 0 맑음 · 1 구름 조금 · 2 흐림
  var WXI = [
    '<circle class="glow" cx="12" cy="12" r="3.75" fill="#F4D2A0"/><path d="M12 2.75v2M12 19.25v2M2.75 12h2M19.25 12h2M5.46 5.46l1.42 1.42M17.12 17.12l1.42 1.42M5.46 18.54l1.42-1.42M17.12 6.88l1.42-1.42"/>',
    '<circle cx="9.2" cy="9.2" r="2.6" fill="#F4D2A0"/><path d="M9.2 4.2v1.2M4.2 9.2h1.2M5.7 5.7l.9.9M12.7 5.7l-.9.9"/><path d="M8.5 18.5h8.2a3.3 3.3 0 0 0 .5-6.56 4.4 4.4 0 0 0-8.44-1.08A3 3 0 0 0 8.5 18.5z" fill="rgba(247,245,241,0.92)"/>',
    '<path d="M6.8 18.2h10.4a3.6 3.6 0 0 0 .5-7.16 4.8 4.8 0 0 0-9.18-1.26A3.4 3.4 0 0 0 6.8 18.2z" fill="rgba(182,190,200,0.45)"/>'
  ];
  var WXN = ['맑음', '구름', '흐림'], WXL = ['맑은 날', '구름 조금', '흐린 날'];
  var LT_UI = '<div class="lt" id="r3d-lt" hidden>'
    + '<span class="ltdn" id="r3d-ltdn" role="group" aria-label="밤과 낮">'
    + '<button type="button" class="lti" id="r3d-ltng" data-ltb="min" aria-label="밤" title="누르면 바로 밤 · 옆으로 밀면 스르르"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/></svg></button>'
    + '<button type="button" class="lti" id="r3d-ltdy" data-ltb="max" aria-label="낮" title="누르면 바로 낮 · 옆으로 밀면 스르르"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.75"/><path d="M12 2.75v2M12 19.25v2M2.75 12h2M19.25 12h2M5.46 5.46l1.42 1.42M17.12 17.12l1.42 1.42M5.46 18.54l1.42-1.42M17.12 6.88l1.42-1.42"/></svg></button>'
    + '</span>'
    + '<span class="ltmw"><button type="button" class="lti lss" id="r3d-lttm" data-ltb="tm" aria-label="시간" aria-expanded="false"></button><span class="ltmp" id="r3d-ltmp" role="group" aria-label="달과 시간 선택" hidden>'      // 390번(결정 #637): 시간 단추 누르면 휠 팝업(달 · 00~23:30) + 확인 시 스르르 흐름
    + '<div class="tmwhs"><div class="tmwh mo" id="r3d-whmo" role="listbox" tabindex="0" aria-label="달"></div><div class="tmwh hr" id="r3d-whhr" role="listbox" tabindex="0" aria-label="시간"></div></div>'
    + '<button type="button" class="tmok" id="r3d-tmok" data-ltb="tmok">확인</button>'
    + '</span></span>'
    + '<button type="button" class="lti ltwx" id="r3d-ltwx" data-ltb="wx" aria-label="날씨 · 맑은 날"><svg viewBox="0 0 24 24" aria-hidden="true">' + WXI[0] + '</svg><span class="wxl">맑음</span></button>'
    + '<i class="ltsep"></i>'
    + '<button type="button" class="lti" id="r3d-lton" data-ltb="on" aria-label="방 조명" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="glow" d="M12 3.5a6 6 0 0 0-3.7 10.7c.7.6 1.1 1.4 1.2 2.3h5c.1-.9.5-1.7 1.2-2.3A6 6 0 0 0 12 3.5z"/><path d="M9.75 19h4.5M10.75 21.25h2.5"/></svg></button>'
    + LM_UI      // 362번: 조명 구성(전구 옆)
    + '<button type="button" class="lti ltbm off" id="r3d-ltbm" data-ltb="bm" aria-label="조명 밝기 100%" aria-pressed="false" title="색온도 ↔ 밝기 전환"><svg viewBox="0 0 32 32" aria-hidden="true"><circle class="rg-bg" cx="16" cy="16" r="13.5"/><circle class="rg-fg" cx="16" cy="16" r="13.5" stroke-dasharray="84.8 84.8"/></svg><span class="bn">100</span></button>'      // 392번(결정 #641): 원형 다이얼 링 숫자 토글 1개로 색온도·밝기 막대 공유
    + '<div class="ltx off" id="r3d-ltk" data-ltx="k" role="slider" tabindex="0" aria-label="방 조명 빛 색" aria-valuemin="2700" aria-valuemax="6500" aria-valuenow="6500"><i class="tr"><i class="sg" style="background:#F6C98A"></i><i class="sg" style="background:#F4D2A0"></i><i class="sg" style="background:#F7E6CB"></i><i class="sg" style="background:#F7F0E2"></i><i class="sg" style="background:#F2F4F5"></i><i class="sg" style="background:#E4EDFB"></i></i><i class="tk" hidden></i><i class="th"></i></div>'
    + '<i class="ltsep"></i>'
    + '<button type="button" class="lti on" id="r3d-ltgtao" data-ltb="gtao" aria-label="구석 그늘" aria-pressed="true" title="구석 그늘 켜고 끄기"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="glow" d="M4.5 7.5L12 12v7.5L4.5 16.5z" stroke="none"/><path d="M4.5 7.5v9l7.5 3 7.5-3v-9M12 4.5v15M4.5 16.5L12 12l7.5 4.5"/></svg></button>'      // 427번(결정 #682 · #684): 구석 그늘(GTAO) 토글
    + SL_UI + '</div>';
  // 378번(결정 #617) · 383번: 가로등 작은 창 — 막대 셋: 좌우 방향(왼쪽에서 ↔ 오른쪽에서) · 빛 높이(아래에서 ↔ 위에서) · 빛 세기(약하게 ↔ 세게)
  var NL_UI = '<div class="nlp" id="r3d-nlp" role="group" aria-label="가로등 빛" hidden>'
    + '<div class="nlr"><span class="nlt">왼쪽에서</span><div class="ltx" id="r3d-nly" data-ltx="nly" role="slider" tabindex="0" aria-label="가로등 좌우 방향" aria-valuemin="-55" aria-valuemax="55" aria-valuenow="0"><i class="tr"></i><i class="tk"></i><i class="th"></i></div><span class="nlt r">오른쪽에서</span></div>'
    + '<div class="nlr"><span class="nlt">아래에서</span><div class="ltx" id="r3d-nla" data-ltx="nla" role="slider" tabindex="0" aria-label="가로등 빛 높이" aria-valuemin="-20" aria-valuemax="25" aria-valuenow="9"><i class="tr"></i><i class="th"></i></div><span class="nlt r">위에서</span></div>'
    + '<div class="nlr"><span class="nlt">약하게</span><div class="ltx" id="r3d-nlg" data-ltx="nlg" role="slider" tabindex="0" aria-label="가로등 빛 세기" aria-valuemin="30" aria-valuemax="170" aria-valuenow="100"><i class="tr"></i><i class="tk"></i><i class="th"></i></div><span class="nlt r">세게</span></div>'
    + '<div class="nlr"><span class="nlt">빛 색</span><div class="scnbtns nlcb"><button type="button" class="scnbtn" data-nlcpick="warm" aria-pressed="false">주황</button><button type="button" class="scnbtn" data-nlcpick="neutral" aria-pressed="false">주백</button><button type="button" class="scnbtn" data-nlcpick="cool" aria-pressed="false">하양</button></div></div>'
    + '</div>';
  // 384·420·423번(결정 #680 · #681): 위 도구 줄 창밖 4종 · 층수(세트별 범위) · 창틀 색 · 몰딩 · 난간 작은 창
  function scnBtnsHtml(cur) {
    cur = scnParse(cur) || 'apt';
    return '<div class="scnbtns">' + SCN_LIST.map(function (s) {
      return '<button type="button" class="scnbtn' + (s.k === cur ? ' on' : '') + '" data-scnpick="' + s.k + '">' + s.n + '</button>';
    }).join('') + '</div>';
  }
  function flrCtrlHtml(n, maxFlr) {
    var mx = maxFlr || 25;
    n = flrParse(n, mx); if (n == null) n = Math.min(FLOOR_DEF, mx);
    return '<div class="scnflr"><button type="button" class="flrbtn" data-flrstep="-1" aria-label="한 층 아래">−</button>'
      + '<input type="range" class="flrrng" data-flrrng min="1" max="' + mx + '" step="1" value="' + n + '" aria-label="층수">'
      + '<button type="button" class="flrbtn" data-flrstep="1" aria-label="한 층 위">+</button>'
      + '<output class="flrval" data-flrval>' + n + '층</output></div>';
  }
  var SCN_UI = '<div class="scnp" id="r3d-scnp" role="group" aria-label="창밖 · 층수 · 창틀 · 몰딩 · 난간" hidden>'
    + '<span class="scnk">창밖 풍경</span>'
    + scnBtnsHtml('apt')
    + '<span class="scnk">층수</span>'
    + flrCtrlHtml(FLOOR_DEF, 25)
    + '<span class="scnk">창틀 색</span>'
    + '<div class="scns" id="r3d-scns"></div>'
    + '<span class="scnk">천장 몰딩</span>'      // 408번(결정 #670): 슬림 평몰딩 켜고 끄기(기본 켬)
    + '<div class="scnd"><button type="button" class="opt" data-moldpick="1"><span>평몰딩</span></button><button type="button" class="opt" data-moldpick="0"><span>무몰딩</span></button></div>'
    + '<span class="scnk">창밖 난간</span>'      // 410번(결정 #670): 3D 발코니 난간 켜고 끄기(기본 켬)
    + '<div class="scnd"><button type="button" class="opt" data-railpick="1"><span>있음</span></button><button type="button" class="opt" data-railpick="0"><span>없음</span></button></div>'
    + '<span class="scnk">베란다</span>'      // 베란다(결정 대기 #84 ②): 창 밖이 베란다(비확장)를 거치는지 — 폰 실측 값이 기본, 여기서 누르면 이 공간만
    + '<div class="scnd"><button type="button" class="opt" data-verpick="f"><span>전창</span></button><button type="button" class="opt" data-verpick="h"><span>반창</span></button><button type="button" class="opt" data-verpick="0"><span>없음</span></button></div>'
    + '</div>';
  var STILL = 0;      // 260번: 멈춘 그림을 그리는 중이면 그 차례 번호(0 = 아님)
  function ensureStyle() { if (styled) return; var s = document.createElement('style'); s.id = 'r3d-style'; s.textContent = CSS; document.head.appendChild(s); styled = true; }
  function ensureRoot() {
    if (ROOT) return ROOT;
    ROOT = document.createElement('div'); ROOT.className = 'r3d'; ROOT.setAttribute('role', 'dialog'); ROOT.setAttribute('aria-modal', 'true'); ROOT.setAttribute('aria-label', '입체 방');
    ROOT.innerHTML = MARKUP;
    ROOT.style.setProperty('--scn', 'url(' + SCENE_URL + ')');      // 383번(결정 #620): 비침 작은 그림도 실제 사진으로
    ROOT.querySelector('#r3d-stage').insertAdjacentHTML('beforeend', GUEST_TOP); ROOT.querySelector('#r3d-stage').insertAdjacentHTML('beforeend', LT_UI + NL_UI + SCN_UI);      // 260번 · 384번: 손님용 머리 줄 · 창밖 한 줄
    ROOT.querySelector('#r3d-app').insertAdjacentHTML('beforeend', '<div class="gband" id="r3d-gband"></div>');      // 260번: 손님용 아래 띠      // 장의 비침 작은 그림이 같은 사진을 쓴다
    ROOT.querySelector('.r3d-close').addEventListener('click', function () { close(); });
    ROOT.querySelector('#r3d-back').addEventListener('click', function () { if (!ENG || !ENG.alive()) close(); });      // 그림 엔진이 서기 전(받는 중 · 못 받음)에도 머리의 '뒤로'로 나간다
    return ROOT;
  }
  function loadKtx2() {      // #282 · 결정 #706: 창밖 압축 그림(KTX2) 해독기 — 앱 안 libs/에서(인터넷 없이도). 못 받으면 창밖은 webp 그대로
    if (window.__REDAM_KTX2_CLASS) return Promise.resolve();
    return import('./libs/three-addons/loaders/KTX2Loader.js').then(function (m) { if (m && m.KTX2Loader) { window.__REDAM_KTX2_CLASS = m.KTX2Loader; window.__REDAM_BASIS_PATH = 'libs/basis/'; } }, function (e) { console.warn('[KTX2] 해독기를 못 받아 webp로', e); });
  }
  function loadThree() {      // 처음 열 때만 받는다 — 받는 동안 '준비하고 있습니다'
    if (window.THREE && window.THREE.WebGLRenderer) return Promise.resolve();
    if (loadP) return loadP;
    loadP = new Promise(function (ok, no) {
      var t = setTimeout(function () { loadP = null; no(new Error('10초 안에 받지 못함')); }, 10000);      // 느린 인터넷 — 10초면 '인터넷 연결을 확인해 주세요' + 닫기(늦게라도 받으면 다음 열 때 바로 쓴다)
      import(THREE_URL).then(function (m) { clearTimeout(t); if (m && m.WebGLRenderer) { window.THREE = m; loadKtx2().then(ok); } else { loadP = null; no(new Error('THREE 없음')); } }, function (e) { clearTimeout(t); loadP = null; no(e || new Error('three.js를 받지 못함')); });      // 367번: r160부터 옛 꼴(three.min.js)이 없어 모듈로 받는다
    });
    return loadP;
  }
  // ───────── 입체 방 엔진 — 19판 그대로 옮김(앱이 맡는 공간 화면 · 묻기 · 원단 화면 · 제안은 뺐다). root 안에서만 찾고, 귀도 root에만 단다 ─────────
  function makeEngine(root) {
  var THREE = window.THREE;
  // #274(코드 정리 4단계): 엔진 함수 일부를 묶음 파일로 옮김 — 빛 room3d-light.js(R3L) · 커튼과 블라인드 room3d-curtain.js(R3K) · 방 짓기 room3d-build.js(R3B) · 가구 room3d-furniture.js(R3F) · 화면 글 room3d-panel.js(R3P) · 카메라와 손잡이 자리 room3d-camera.js(R3C) · 손 조작 room3d-input.js(R3I)
  //  R3E는 옮긴 함수들이 엔진 값 · 다른 묶음 함수를 읽고 쓰는 창구, R3L · R3K · R3B · R3F · R3P · R3C · R3I는 옮긴 함수들(아래에서 같은 이름으로 받음)
  var R3E = {
    $: $, Acc: Acc, LNK: LNK, Paint: Paint, answered: answered, applySize: applySize, bkNow: bkNow, boxSeg: boxSeg, builtEnd: builtEnd, canEdit: canEdit, canStep: canStep, clamp: clamp, cm: cm, cmpOn: cmpOn, colorOf: colorOf, dims: dims, ease: ease, enrichAppFab: enrichAppFab, esc: esc, fgrpNow: fgrpNow, finish: finish, firstOpen: firstOpen, flrCtrlHtml: flrCtrlHtml, flrNla: flrNla, flrNow: flrNow, flrNum: flrNum, gkey: gkey, groups: groups, gshAt: gshAt, gshLegAt: gshLegAt, hex2rgb: hex2rgb, hexOk: hexOk, hideP: hideP, hrDraw: hrDraw, hrSpan: hrSpan, idMat: idMat, invalidate: invalidate, isNightAt: isNightAt, isNightNow: isNightNow, kindNow: kindNow, lines: lines, lmSvg: lmSvg, lvNow: lvNow, lvOf: lvOf, magnet: magnet, mesh: mesh, moDraw: moDraw, moNow: moNow, moldOnNow: moldOnNow, pack: pack, paintLamp: paintLamp, paintRoom: paintRoom, pbrCoveSeg: pbrCoveSeg, pbrSyncMat: pbrSyncMat, pool: pool, pre: pre, railOnNow: railOnNow, verD: verD, verOnNow: verOnNow, verHp: verHp, verPick: verPick, recKind: recKind, render: render, restoreOpen: restoreOpen, rgb01: rgb01, roomReady: roomReady, sashHexNow: sashHexNow, scnBtnsHtml: scnBtnsHtml, scnDef: scnDef, scnMaxFlr: scnMaxFlr, scnNow: scnNow, scnParse: scnParse, selG: selG, selItem: selItem, setDims: setDims, setEdges: setEdges, setGeo: setGeo, setLines: setLines, sizeNow: sizeNow, skip: skip, slices: slices, sm: sm, sm01: sm01, snap: snap, span: span, stepOf: stepOf, surfHex: surfHex, takePhotoUi: takePhotoUi, tmFlowEval: tmFlowEval, tmGoTo: tmGoTo, tmNow: tmNow, track: track, tween: tween, unpack: unpack, wallsUsed: wallsUsed, winsNow: winsNow, wlen: wlen,
    get A() { return A; },
    get ALIVE() { return ALIVE; },
    get BACKK() { return BACKK; },
    get BAKE() { return BAKE; },
    get BAYOFF_M() { return BAYOFF_M; },
    get BB() { return BB; },
    get BEAT() { return BEAT; }, set BEAT(v) { BEAT = v; },
    get BG() { return BG; },
    get BK() { return BK; },
    get BKFIX() { return BKFIX; },
    get BKO() { return BKO; },
    get BLD() { return BLD; },
    get BMS() { return BMS; },
    get BOXES() { return BOXES; },
    get BOX_DROP() { return BOX_DROP; }, set BOX_DROP(v) { BOX_DROP = v; },
    get BPREV() { return BPREV; },
    get BUILD() { return BUILD; },
    get C() { return C; },
    get CALM() { return CALM; },
    get CB() { return CB; },
    get CGAP() { return CGAP; },
    get CURGAP() { return CURGAP; },
    get CURT_FAST() { return CURT_FAST; },
    get DRAG_OPT() { return DRAG_OPT; },
    get noteCurtDrag() { return noteCurtDrag; },
    get flushCurtFast() { return flushCurtFast; },
    get DELTA() { return DELTA; },
    get BLC() { return BLC; },      // 438번: 폰 실측에서 나눈 블라인드(창 차례마다 { w: [장 폭 m], side: [손잡이] } · 없으면 null)
    get DHEMV() { return DHEMV; }, set DHEMV(v) { DHEMV = v; },
    get DN_DRAG() { return DN_DRAG; }, set DN_DRAG(v) { DN_DRAG = v; },
    get DN_SKIP() { return DN_SKIP; }, set DN_SKIP(v) { DN_SKIP = v; },
    get DZB() { return DZB; }, set DZB(v) { DZB = v; },
    get DZF() { return DZF; }, set DZF(v) { DZF = v; },
    get ENDF() { return ENDF; },
    get ENDV() { return ENDV; }, set ENDV(v) { ENDV = v; },
    get EYE_H() { return EYE_H; },
    get EYE_I() { return EYE_I; },
    get EYHID() { return EYHID; }, set EYHID(v) { EYHID = v; },
    get FC() { return FC; },
    get FIN() { return FIN; }, set FIN(v) { FIN = v; },
    get FIXED() { return FIXED; },
    get FL() { return FL; },
    get FLD() { return FLD; },
    get FREE() { return FREE; },
    get FURCOLS() { return FURCOLS; },
    get FURFIX() { return FURFIX; },
    get FURG() { return FURG; },
    get FURHATCH() { return FURHATCH; },
    get GAP() { return GAP; },
    get GLS() { return GLS; },
    get GLSU() { return GLSU; },
    get GLW() { return GLW; },
    get GSHGEO() { return GSHGEO; },
    get GT() { return GT; }, set GT(v) { GT = v; },
    get GUEST() { return GUEST; }, set GUEST(v) { GUEST = v; },
    get HATCH_BG() { return HATCH_BG; },
    get HCW() { return HCW; },
    get HEM() { return HEM; },
    get HEMID() { return HEMID; }, set HEMID(v) { HEMID = v; },
    get HEMK() { return HEMK; },
    get HEMV() { return HEMV; }, set HEMV(v) { HEMV = v; },
    get HEMX() { return HEMX; },
    get HG() { return HG; },
    get HGK() { return HGK; },
    get HLW() { return HLW; },
    get HOST() { return HOST; },
    get HOUSE() { return HOUSE; },
    get IC() { return IC; },
    get INK() { return INK; },
    get KEYS() { return KEYS; },
    get KINDS() { return KINDS; },
    get L2W() { return L2W; },
    get LAMPID() { return LAMPID; }, set LAMPID(v) { LAMPID = v; },
    get LAMPS() { return LAMPS; },
    get LAMPV() { return LAMPV; }, set LAMPV(v) { LAMPV = v; },
    get LAYER() { return LAYER; },
    get LAYER_BASE() { return LAYER_BASE; },
    get LEADC() { return LEADC; },
    get LIVE() { return LIVE; },
    get LMCF() { return LMCF; },
    get LMCOVE_FILL() { return LMCOVE_FILL; },
    get LMCOVE_P() { return LMCOVE_P; },
    get LMDROP() { return LMDROP; },
    get LMG() { return LMG; },
    get LMN() { return LMN; },
    get LMP() { return LMP; },
    get LOCK_T() { return LOCK_T; }, set LOCK_T(v) { LOCK_T = v; },
    get LT() { return LT; },
    get LTBH() { return LTBH; },
    get LTBR() { return LTBR; },
    get LTBR_MAX() { return LTBR_MAX; },
    get LTBR_MIN() { return LTBR_MIN; },
    get LTC() { return LTC; },
    get LTCH() { return LTCH; },
    get LTD() { return LTD; },
    get LTDARK() { return LTDARK; },
    get LTGAP() { return LTGAP; },
    get LTH() { return LTH; }, set LTH(v) { LTH = v; },
    get LTK() { return LTK; },
    get LTKN() { return LTKN; },
    get LTLEAK() { return LTLEAK; },
    get LTNITE() { return LTNITE; },
    get LTN_HR() { return LTN_HR; },
    get LTOV() { return LTOV; },
    get LTSL() { return LTSL; },
    get LTSP() { return LTSP; },
    get LTSPB() { return LTSPB; },
    get LTST() { return LTST; },
    get LT_SYNCING() { return LT_SYNCING; }, set LT_SYNCING(v) { LT_SYNCING = v; },
    get LV() { return LV; },
    get LVA() { return LVA; },
    get LVD() { return LVD; },
    get MEMD0() { return MEMD0; },
    get MEMD1() { return MEMD1; },
    get MEMI() { return MEMI; },
    get MEMS() { return MEMS; },
    get MOD() { return MOD; },
    get MTL() { return MTL; },
    get NIGHT() { return NIGHT; },
    get NLA() { return NLA; },
    get NLB() { return NLB; },
    get NLC() { return NLCS[C.nlc] || NLCS.neutral; },
    get NLD() { return NLD; },
    get NLG() { return NLG; },
    get NLGLASS() { return NLGLASS; },
    get NLP() { return NLP; }, set NLP(v) { NLP = v; },
    get NLS() { return NLS; },
    get NLY() { return NLY; },
    get NOBOX() { return NOBOX; },
    get NOSZ() { return NOSZ; },
    get NOTE_H() { return NOTE_H; }, set NOTE_H(v) { NOTE_H = v; },
    get NOTE_T() { return NOTE_T; }, set NOTE_T(v) { NOTE_T = v; },
    get NUDGE() { return NUDGE; }, set NUDGE(v) { NUDGE = v; },
    get NUM() { return NUM; }, set NUM(v) { NUM = v; },
    get ONFIN() { return ONFIN; }, set ONFIN(v) { ONFIN = v; },
    get OPDUE() { return OPDUE; }, set OPDUE(v) { OPDUE = v; },
    get OPID() { return OPID; }, set OPID(v) { OPID = v; },
    get OPT() { return OPT; },
    get OPTS() { return OPTS; },
    get OUT3D() { return OUT3D; }, set OUT3D(v) { OUT3D = v; },
    get OV() { return OV; },
    get P() { return P; },
    get PAT_BAND() { return PAT_BAND; },
    get PBR_OPT() { return PBR_OPT; },
    get PEER() { return PEER; },
    get PERF_OPEN() { return PERF_OPEN; },
    get PIECES() { return PIECES; },
    get PINCH() { return PINCH; },
    get PINS() { return PINS; },
    get PINV() { return PINV; },
    get POKFAB() { return POKFAB; },
    get POKPLEAT() { return POKPLEAT; }, get POKQ() { return POKQ; }, get POKQK() { return POKQK; },      // 451번
    get POKH() { return POKH; },
    get POKMAX() { return POKMAX; },
    get POOL() { return POOL; },
    get PORTAL_LC() { return PORTAL_LC; },
    get PROC() { return PROC; },
    get PSH() { return PSH; },
    get Q() { return Q; },
    get QLT() { return QLT; },
    get QUICK() { return QUICK; },
    get R() { return R; },
    get RISE() { return RISE; },
    get RMAX() { return RMAX; },
    get S() { return S; },
    get SASH_COLS() { return SASH_COLS; },
    get SASH_LINE_BASE() { return SASH_LINE_BASE; }, set SASH_LINE_BASE(v) { SASH_LINE_BASE = v; },
    get SASH_LINE_LIGHT() { return SASH_LINE_LIGHT; }, set SASH_LINE_LIGHT(v) { SASH_LINE_LIGHT = v; },
    get SASH_MEAS() { return SASH_MEAS; },
    get SCNP() { return SCNP; }, set SCNP(v) { SCNP = v; },
    get SCN_FLR() { return SCN_FLR; },
    get SESSION() { return SESSION; },
    get SH() { return SH; }, set SH(v) { SH = v; },
    get SHAPE1() { return SHAPE1; },
    get SHAPES() { return SHAPES; },
    get SHARES() { return SHARES; },
    get SHEER0() { return SHEER0; },
    get SHF() { return SHF; }, set SHF(v) { SHF = v; },
    get SHG() { return SHG; },
    get SHK() { return SHK; },
    get SHMATS() { return SHMATS; },
    get SHMIN() { return SHMIN; },
    get SHOFF() { return SHOFF; },
    get SHW() { return SHW; },
    get SHZ() { return SHZ; }, set SHZ(v) { SHZ = v; },
    get SI() { return SI; },
    get SLAT() { return SLAT; },
    get SLCLOSE() { return SLCLOSE; },
    get SLID() { return SLID; }, set SLID(v) { SLID = v; },
    get SLITS() { return SLITS; },
    get SLV() { return SLV; }, set SLV(v) { SLV = v; },
    get SPACE_TYPES() { return SPACE_TYPES; },
    get STEPS() { return STEPS; },
    get STGK() { return STGK; }, set STGK(v) { STGK = v; },
    get SUN() { return SUN; },
    get SUNG() { return SUNG; },
    get SUNK() { return SUNK; },
    get SUNT0() { return SUNT0; },
    get SUNTC() { return SUNTC; },
    get SURFS() { return SURFS; },
    get SW() { return SW; }, set SW(v) { SW = v; },
    get THREE() { return THREE; },
    get TI() { return TI; },
    get TIER() { return TIER; },
    get TMP() { return TMP; }, set TMP(v) { TMP = v; },
    get TMWH_H() { return TMWH_H; },
    get TM_DRAG() { return TM_DRAG; }, set TM_DRAG(v) { TM_DRAG = v; },
    get TM_PICK() { return TM_PICK; },
    get TYPES() { return TYPES; },
    get UB() { return UB; }, set UB(v) { UB = v; },
    get UNDO() { return UNDO; },
    get UP() { return UP; },
    get V() { return V; },
    get WALLS() { return WALLS; },
    get WAZ() { return WAZ; },
    get WG() { return WG; },
    get WINS() { return WINS; },
    get WMIN() { return WMIN; },
    get WXI() { return WXI; },
    get WXL() { return WXL; },
    get WXN() { return WXN; },
    get ZB() { return ZB; },
    get ZD() { return ZD; },
    get ZID() { return ZID; }, set ZID(v) { ZID = v; },
    get ZONE() { return ZONE; },
    get ZS() { return ZS; },
    get ZT() { return ZT; }, set ZT(v) { ZT = v; },
    get addFur() { return addFur; },
    get advT() { return advT; }, set advT(v) { advT = v; },
    get aoBoxMat() { return aoBoxMat; },
    get app() { return app; },
    get applyNum() { return applyNum; },
    get applySash() { return applySash; },
    get bandGeo() { return bandGeo; },
    get bandNow() { return bandNow; },
    get blOf() { return blOf; },
    get blindGeo() { return blindGeo; },
    get blindsGeo() { return blindsGeo; },
    get board() { return board; },
    get boxWall() { return boxWall; },
    get buildFurs() { return buildFurs; },
    get bx() { return bx; },
    get cam() { return cam; },
    get canvas() { return canvas; },
    get ceil() { return ceil; },
    get ceilE() { return ceilE; },
    get ceilId() { return ceilId; },
    get ceilP() { return ceilP; },
    get combiOpenT() { return combiOpenT; },
    get cordMat() { return cordMat; },
    get cornerOK() { return cornerOK; },
    get curClear() { return curClear; },
    get curHit() { return curHit; },
    get curSet() { return curSet; },
    get curtainNow() { return curtainNow; },
    get dimD() { return dimD; },
    get dimW() { return dimW; },
    get dnClear() { return dnClear; },
    get dnTarget() { return dnTarget; },
    get drag() { return drag; }, set drag(v) { drag = v; },
    get finTap() { return finTap; },
    get fldSig() { return fldSig; }, set fldSig(v) { fldSig = v; },
    get floorE() { return floorE; },
    get floorId() { return floorId; },
    get floorM() { return floorM; },
    get floorP() { return floorP; },
    get floorSh() { return floorSh; },
    get foldMat() { return foldMat; },
    get furBareMat() { return furBareMat; },
    get furBox() { return furBox; },
    get furGlide() { return furGlide; },
    get furLineMat() { return furLineMat; },
    get furNow() { return furNow; },
    get furRoot() { return furRoot; },
    get furSeamMat() { return furSeamMat; },
    get furSelSeam() { return furSelSeam; },
    get fursBtn() { return fursBtn; },
    get ghost() { return ghost; }, set ghost(v) { ghost = v; },
    get glassSync() { return glassSync; },
    get glideGo() { return glideGo; },
    get glideId() { return glideId; }, set glideId(v) { glideId = v; },
    get glideStart() { return glideStart; },
    get glowNow() { return glowNow; },
    get glowTex() { return glowTex; },
    get gray() { return gray; },
    get gripDark() { return gripDark; },
    get gripMat() { return gripMat; },
    get guestEnd() { return guestEnd; },
    get headSig() { return headSig; }, set headSig(v) { headSig = v; },
    get hemCorner() { return hemCorner; },
    get hemDim() { return hemDim; },
    get hemGo() { return hemGo; },
    get hemLift() { return hemLift; }, set hemLift(v) { hemLift = v; },
    get hemMat() { return hemMat; },
    get hemOK() { return hemOK; },
    get hemPt() { return hemPt; },
    get hemRow() { return hemRow; },
    get hemVal() { return hemVal; },
    get hgAct() { return hgAct; },
    get hgNu() { return hgNu; },
    get hgWake() { return hgWake; },
    get hitV() { return hitV; },
    get houseSyncOut() { return houseSyncOut; },
    get isNum() { return isNum; },
    get CMP() { return CMP; },
    get candsEl() { return candsEl; },
    get candsSig() { return candsSig; }, set candsSig(v) { candsSig = v; },
    get cmpResolveFab() { return cmpResolveFab; },
    get cmpSyncComp() { return cmpSyncComp; },
    get cmpSlotReady() { return cmpSlotReady; },
    get kindSig() { return kindSig; }, set kindSig(v) { kindSig = v; },
    get kindsEl() { return kindsEl; },
    get lab() { return lab; },
    get lampKey() { return lampKey; }, set lampKey(v) { lampKey = v; },
    get laySig() { return laySig; }, set laySig(v) { laySig = v; },
    get layersEl() { return layersEl; },
    get layout() { return layout; },
    get lineMat() { return lineMat; },
    get lmCf() { return lmCf; },
    get lmOpen() { return lmOpen; },
    get ltAll() { return ltAll; },
    get ltAlpha() { return ltAlpha; },
    get ltBandGeo() { return ltBandGeo; },
    get ltDT() { return ltDT; },
    get ltGlass() { return ltGlass; },
    get ltLampCol() { return ltLampCol; },
    get ltPaint() { return ltPaint; },
    get ltSlat() { return ltSlat; },
    get ltSlatPh() { return ltSlatPh; },
    get mergeBoxesGeo() { return mergeBoxesGeo; },
    get mkBlind() { return mkBlind; },
    get modelMat() { return modelMat; },
    get moldMat() { return moldMat; },
    get moldUpdate() { return moldUpdate; },
    get ndc() { return ndc; },
    get nextBtn() { return nextBtn; },
    get nlK() { return nlK; },
    get nlOpen() { return nlOpen; },
    get nlPaint() { return nlPaint; },
    get nlS() { return nlS; },
    get openGeo() { return openGeo; },
    get over() { return over; },
    get pA() { return pA; },
    get paintHead() { return paintHead; },
    get paintPanel() { return paintPanel; },
    get paintSheer() { return paintSheer; },
    get paintTray() { return paintTray; },
    get paintUI() { return paintUI; },
    get partDone() { return partDone; },
    get perfOpen() { return perfOpen; },
    get pinMat() { return pinMat; },
    get pnext() { return pnext; },
    get portalSyncVis() { return portalSyncVis; },
    get qSig() { return qSig; }, set qSig(v) { qSig = v; },
    get qbox() { return qbox; },
    get railMat() { return railMat; },
    get ray() { return ray; },
    get rec() { return rec; },
    get recSig() { return recSig; }, set recSig(v) { recSig = v; },
    get refit() { return refit; },
    get renderer() { return renderer; },
    get roofSh() { return roofSh; },
    get root() { return root; },
    get roundOf() { return roundOf; },
    get runnerReset() { return runnerReset; },
    get sWaveOn() { return sWaveOn; },
    get sashLineMat() { return sashLineMat; },
    get sashMat() { return sashMat; },
    get sashN() { return sashN; },
    get scnOpen() { return scnOpen; },
    get selMat() { return selMat; },
    get setBox() { return setBox; },
    get setShape() { return setShape; },
    get setView() { return setView; },
    get settleFur() { return settleFur; },
    get shCov() { return shCov; },
    get shIdx() { return shIdx; },
    get shape() { return shape; },
    get shapeOf() { return shapeOf; },
    get shapeSig() { return shapeSig; }, set shapeSig(v) { shapeSig = v; },
    get shapesOf() { return shapesOf; },
    get sharesDirty() { return sharesDirty; }, set sharesDirty(v) { sharesDirty = v; },
    get sheerHex() { return sheerHex; },
    get sheerMode() { return sheerMode; },
    get sillMat() { return sillMat; },
    get sizesOf() { return sizesOf; },
    get skyDayK() { return skyDayK; },
    get slNow() { return slNow; },
    get slPaint() { return slPaint; },
    get slPaintKind() { return slPaintKind; },
    get slSet() { return slSet; },
    get slab() { return slab; },
    get slabE() { return slabE; },
    get slatMm() { return slatMm; },
    get slatP() { return slatP; },
    get slitGo() { return slitGo; },
    get slitKind() { return slitKind; },
    get spacesEl() { return spacesEl; },
    get srow() { return srow; },
    get stage() { return stage; },
    get stitchMat() { return stitchMat; },
    get sun() { return sun; },
    get sunIn() { return sunIn; },
    get sunPlan() { return sunPlan; },
    get sunSky() { return sunSky; },
    get syncOutside() { return syncOutside; },
    get szOf() { return szOf; },
    get tA() { return tA; },
    get tB() { return tB; },
    get tapChip() { return tapChip; },
    get tgt() { return tgt; },
    get tickMat() { return tickMat; },
    get tmLabelOnly() { return tmLabelOnly; },
    get tmOpen() { return tmOpen; },
    get tmPaint() { return tmPaint; },
    get tmp() { return tmp; },
    get tray() { return tray; },
    get traySig() { return traySig; }, set traySig(v) { traySig = v; },
    get turnFur() { return turnFur; },
    get v3() { return v3; },
    get wallHit() { return wallHit; },
    get wxSunF() { return wxSunF; }
  };
  var R3L = window.RedamRoom3DLight(R3E);
  var ltBrP = R3L.ltBrP, ltBrV = R3L.ltBrV, ltBrCol = R3L.ltBrCol, ltRate = R3L.ltRate, ltDark = R3L.ltDark, wxOutF = R3L.wxOutF, wxInF = R3L.wxInF, wxSunF = R3L.wxSunF, skyDayK = R3L.skyDayK, ltOutAt = R3L.ltOutAt, ltSun = R3L.ltSun, ltBack = R3L.ltBack, ltSunCol = R3L.ltSunCol, ltIn = R3L.ltIn, ltLampCol = R3L.ltLampCol, ltMul = R3L.ltMul, ltOnW = R3L.ltOnW, ltIsOn = R3L.ltIsOn, ltGlass = R3L.ltGlass, ltAlpha = R3L.ltAlpha, ltDefHr = R3L.ltDefHr, ltDayHr = R3L.ltDayHr, ltReset = R3L.ltReset, ltFollow = R3L.ltFollow, ltSync = R3L.ltSync, ltWxNext = R3L.ltWxNext, ltGo = R3L.ltGo, ltSnap = R3L.ltSnap, ltKick = R3L.ltKick, ltEase = R3L.ltEase, ltTick = R3L.ltTick, ltDT = R3L.ltDT, ltWins = R3L.ltWins, ltPassT = R3L.ltPassT, ltPassC = R3L.ltPassC, ltLay = R3L.ltLay, ltAll = R3L.ltAll, ltSpOn = R3L.ltSpOn, ltSpill = R3L.ltSpill, ltBRate = R3L.ltBRate, ltRho = R3L.ltRho, ltSlatPh = R3L.ltSlatPh, ltSlat = R3L.ltSlat, ltSlatG = R3L.ltSlatG, ltSlatPass = R3L.ltSlatPass, ltPad = R3L.ltPad, ltBandGeo = R3L.ltBandGeo, ltLeakB = R3L.ltLeakB, ltLeaks = R3L.ltLeaks, ltFaceB = R3L.ltFaceB, ltPassB = R3L.ltPassB, ltBlind = R3L.ltBlind, ltSpillB = R3L.ltSpillB, ltPaint = R3L.ltPaint, ltGrab = R3L.ltGrab, sunDay = R3L.sunDay, sunSkyAt = R3L.sunSkyAt, sunSky = R3L.sunSky, sunWin = R3L.sunWin, sunTone = R3L.sunTone, nlS = R3L.nlS, nlY = R3L.nlY, nlA = R3L.nlA, nlV = R3L.nlV, nlPaint = R3L.nlPaint, nlOpen = R3L.nlOpen, nlSet = R3L.nlSet, nlK = R3L.nlK, sunPlan = R3L.sunPlan, sunSync = R3L.sunSync, lmCf = R3L.lmCf, lmOpen = R3L.lmOpen, lmPick = R3L.lmPick, lmPaint = R3L.lmPaint, lmBuild = R3L.lmBuild, lmSync = R3L.lmSync, lampNow = R3L.lampNow, lampGo = R3L.lampGo, sun = R3L.sun, glowDim = R3L.glowDim, hemCorner = R3L.hemCorner, glowNow = R3L.glowNow, hemGo = R3L.hemGo, hemVal = R3L.hemVal, hemRow = R3L.hemRow, hemOK = R3L.hemOK, hemPt = R3L.hemPt, sunIn = R3L.sunIn, ltDrop = R3L.ltDrop;
  var R3K = window.RedamRoom3DCurtain(R3E);
  var slPaintKind = R3K.slPaintKind, slPaint = R3K.slPaint, slNow = R3K.slNow, slSet = R3K.slSet, bandNow = R3K.bandNow, bandPat = R3K.bandPat, combiPhase = R3K.combiPhase, combiOpenT = R3K.combiOpenT, combiSnapOpen = R3K.combiSnapOpen, bandUv = R3K.bandUv, perfOpen = R3K.perfOpen, slatP = R3K.slatP, slatMm = R3K.slatMm, slitKind = R3K.slitKind, blThru = R3K.blThru, blOpen = R3K.blOpen, sheerMode = R3K.sheerMode, mkTrackGeo = R3K.mkTrackGeo, mkCassetteGeo = R3K.mkCassetteGeo, mkBotBarGeo = R3K.mkBotBarGeo, mkCordGeo = R3K.mkCordGeo, clothN = R3K.clothN, mkDrape = R3K.mkDrape, mkSet = R3K.mkSet, mkBlind = R3K.mkBlind, railZ = R3K.railZ, pokAuto = R3K.pokAuto, CB = R3K.CB, szOf = R3K.szOf, seedCur = R3K.seedCur, BB = R3K.BB, blOf = R3K.blOf, sWaveOn = R3K.sWaveOn, bakeOn = R3K.bakeOn, procOn = R3K.procOn, bakeLoad = R3K.bakeLoad, procCurtain = R3K.procCurtain, bakedRibbon = R3K.bakedRibbon, memNow = R3K.memNow, memTab = R3K.memTab, pinchTab = R3K.pinchTab, pinchShade = R3K.pinchShade, shCloth = R3K.shCloth, shWeave = R3K.shWeave, shTexMake = R3K.shTexMake, shTex = R3K.shTex, bakedSheer = R3K.bakedSheer, bakedSheerR = R3K.bakedSheerR, shGlowSet = R3K.shGlowSet, shBgSet = R3K.shBgSet, shCovRaw = R3K.shCovRaw, shCov = R3K.shCov, zSoft = R3K.zSoft, sheerK = R3K.sheerK, shSync = R3K.shSync, shWSet = R3K.shWSet, leadAmt = R3K.leadAmt, leadFull = R3K.leadFull, leadMix = R3K.leadMix, endFlat = R3K.endFlat, fnoise = R3K.fnoise, freeMid = R3K.freeMid, ribbon = R3K.ribbon, ribbon2 = R3K.ribbon2, bandGeo = R3K.bandGeo, quadPush = R3K.quadPush, quadPush4 = R3K.quadPush4, slatGlow = R3K.slatGlow, blindGeo = R3K.blindGeo, blindsGeo = R3K.blindsGeo, slitGo = R3K.slitGo, openGeo = R3K.openGeo, runnerStep = R3K.runnerStep, runnerReset = R3K.runnerReset, curDrawSpan = R3K.curDrawSpan, curSet = R3K.curSet, stripsOf = R3K.stripsOf, paintSheer = R3K.paintSheer, curBands = R3K.curBands, bandBox = R3K.bandBox, curHit = R3K.curHit, curClear = R3K.curClear, curtainTier = R3K.curtainTier, sheerHex = R3K.sheerHex, curtainNow = R3K.curtainNow;
  var R3B = window.RedamRoom3DBuild(R3E);
  var applySash = R3B.applySash, houseSyncOut = R3B.houseSyncOut, mkAOQuads = R3B.mkAOQuads, ensureOutside = R3B.ensureOutside, bayIdxNow = R3B.bayIdxNow, bayOffsetM = R3B.bayOffsetM, wall0FaceDeg = R3B.wall0FaceDeg, syncOutside = R3B.syncOutside, glassMaskMat = R3B.glassMaskMat, glassReflMat = R3B.glassReflMat, glassSync = R3B.glassSync, mkPortalRailMat = R3B.mkPortalRailMat, mkPortalArchMat = R3B.mkPortalArchMat, portalSyncLight = R3B.portalSyncLight, mergeBoxesGeo = R3B.mergeBoxesGeo, buildPortal = R3B.buildPortal, portalSetWinRef = R3B.portalSetWinRef, portalSyncVis = R3B.portalSyncVis, mkGlass = R3B.mkGlass, wallGeo = R3B.wallGeo, ringGeo = R3B.ringGeo, sashN = R3B.sashN, sash = R3B.sash, moldUpdate = R3B.moldUpdate, layout = R3B.layout;
  var R3F = window.RedamRoom3DFurniture(R3E);
  var gray = R3F.gray, furNow = R3F.furNow, furGlide = R3F.furGlide, partsOf = R3F.partsOf, sinkParts = R3F.sinkParts, legs4 = R3F.legs4, doorLines = R3F.doorLines, furMix = R3F.furMix, furCol = R3F.furCol, sofaBackGeo = R3F.sofaBackGeo, sofaLeg = R3F.sofaLeg, furPillows = R3F.furPillows, furDuvet = R3F.furDuvet, bedLeg = R3F.bedLeg, tblRect = R3F.tblRect, chDining = R3F.chDining, chOffice = R3F.chOffice, deskMin = R3F.deskMin, cabBase = R3F.cabBase, dispShelf = R3F.dispShelf, acRR = R3F.acRR, furOpt = R3F.furOpt, accInto = R3F.accInto, sofaCouch = R3F.sofaCouch, sofaCouchAt = R3F.sofaCouchAt, sofaLow = R3F.sofaLow, sofaLounge = R3F.sofaLounge, ctNest = R3F.ctNest, ctOval = R3F.ctOval, ctRect = R3F.ctRect, cabFloat = R3F.cabFloat, cabLeg = R3F.cabLeg, cabTall = R3F.cabTall, cabVanity = R3F.cabVanity, bedHotel = R3F.bedHotel, bedLow = R3F.bedLow, tblRound = R3F.tblRound, tblOval = R3F.tblOval, chRound = R3F.chRound, deskDrawer = R3F.deskDrawer, deskHutch = R3F.deskHutch, shelfCube = R3F.shelfCube, acTower = R3F.acTower, acWall = R3F.acWall, acCeil = R3F.acCeil, tvPanel = R3F.tvPanel, tvWall = R3F.tvWall, tvStand = R3F.tvStand, tvMove = R3F.tvMove, purRound = R3F.purRound, purCube = R3F.purCube, fridgeBody = R3F.fridgeBody, fridge2d = R3F.fridge2d, sinkFace = R3F.sinkFace, fridge4 = R3F.fridge4, fridge2 = R3F.fridge2, stylerBox = R3F.stylerBox, standUp = R3F.standUp, standShade = R3F.standShade, shapesOf = R3F.shapesOf, shIdx = R3F.shIdx, shapeOf = R3F.shapeOf, sizesOf = R3F.sizesOf, defOf = R3F.defOf, roundOf = R3F.roundOf, setShape = R3F.setShape, tvSup = R3F.tvSup, buildFurs = R3F.buildFurs, settleFur = R3F.settleFur, chairFace = R3F.chairFace, faceAt = R3F.faceAt, backTouch = R3F.backTouch, turnFur = R3F.turnFur, furSpot = R3F.furSpot, furBox = R3F.furBox, furFree = R3F.furFree, furHits = R3F.furHits, addFur = R3F.addFur, nearFur = R3F.nearFur, lowMass = R3F.lowMass;
  var R3P = window.RedamRoom3DPanel(R3E);
  var topic = R3P.topic, title = R3P.title, label = R3P.label, lockHint = R3P.lockHint, showNote = R3P.showNote, sashOptsHtml = R3P.sashOptsHtml, syncFlrDom = R3P.syncFlrDom, scnPaint = R3P.scnPaint, scnOpen = R3P.scnOpen, setScn = R3P.setScn, setFloor = R3P.setFloor, setSash = R3P.setSash, setMold = R3P.setMold, setRail = R3P.setRail, setVer = R3P.setVer, tmFmt = R3P.tmFmt, tmName = R3P.tmName, tmLabelOnly = R3P.tmLabelOnly, tmPaint = R3P.tmPaint, tmWheelStopDrag = R3P.tmWheelStopDrag, tmWheelBuild = R3P.tmWheelBuild, tmWheelMark = R3P.tmWheelMark, tmOpen = R3P.tmOpen, tmTap = R3P.tmTap, tmConfirm = R3P.tmConfirm, paintBoard = R3P.paintBoard, lvIcon = R3P.lvIcon, chipHtml = R3P.chipHtml, tapChip = R3P.tapChip, joinChips = R3P.joinChips, stepHtml = R3P.stepHtml, slatNote = R3P.slatNote, srow = R3P.srow, sizeRows = R3P.sizeRows, partDone = R3P.partDone, layChip = R3P.layChip, finSetup = R3P.finSetup, finCands = R3P.finCands, finCand = R3P.finCand, finRows = R3P.finRows, sfinRow = R3P.sfinRow, dPleatRow = R3P.dPleatRow, dOpenRow = R3P.dOpenRow, dPokRow = R3P.dPokRow, sPleatRow = R3P.sPleatRow, finTap = R3P.finTap, hungHtml = R3P.hungHtml, paintTray = R3P.paintTray, dirName = R3P.dirName, recList = R3P.recList, isNum = R3P.isNum, openNum = R3P.openNum, placeWins = R3P.placeWins, fitUnder = R3P.fitUnder, applyNum = R3P.applyNum, fieldsHtml = R3P.fieldsHtml, optsHtml = R3P.optsHtml, qHtml = R3P.qHtml, paintPanel = R3P.paintPanel, paintHead = R3P.paintHead, paintUI = R3P.paintUI, gFab = R3P.gFab, guestSetup = R3P.guestSetup, paintGuest = R3P.paintGuest, guestEnd = R3P.guestEnd, guestTap = R3P.guestTap;
  var R3C = window.RedamRoom3DCamera(R3E);
  var glideStart = R3C.glideStart, glideStop = R3C.glideStop, glideGo = R3C.glideGo, eyePos = R3C.eyePos, syncZoom = R3C.syncZoom, cornerOK = R3C.cornerOK, cornerPt = R3C.cornerPt, resize = R3C.resize, fitRad = R3C.fitRad, refit = R3C.refit, focusAt = R3C.focusAt, updateCam = R3C.updateCam, hgWake = R3C.hgWake, hgAct = R3C.hgAct, hgNu = R3C.hgNu, hgCls = R3C.hgCls, hgXY = R3C.hgXY, hgSeg = R3C.hgSeg, hgOver = R3C.hgOver, hgGrab = R3C.hgGrab, put = R3C.put, L2W = R3C.L2W, putL = R3C.putL, updateOver = R3C.updateOver, overStage = R3C.overStage, setEyeH = R3C.setEyeH, setView = R3C.setView;
  var R3I = window.RedamRoom3DInput(R3E);
  var keep = R3I.keep, settleStep = R3I.settleStep, undo = R3I.undo, curNext = R3I.curNext, boxWall = R3I.boxWall, aim = R3I.aim, planeAt = R3I.planeAt, floorAt = R3I.floorAt, wallHit = R3I.wallHit, thingAt = R3I.thingAt, winMove = R3I.winMove, select = R3I.select, goStep = R3I.goStep, advance = R3I.advance, nextStep = R3I.nextStep, setBox = R3I.setBox, pickOpt = R3I.pickOpt, panelNext = R3I.panelNext, buildSub = R3I.buildSub, finishNum = R3I.finishNum, commitNumBuf = R3I.commitNumBuf, keyPress = R3I.keyPress, place = R3I.place, gripMove = R3I.gripMove, openSoon = R3I.openSoon, nudge = R3I.nudge, nudgeStop = R3I.nudgeStop, nudgeStart = R3I.nudgeStart, pinchDist = R3I.pinchDist, endDrag = R3I.endDrag, endDrag0 = R3I.endDrag0, dnTarget = R3I.dnTarget, dnClear = R3I.dnClear, onKey = R3I.onKey, goBack = R3I.goBack, backBuild = R3I.backBuild;
  function $(id) { return root.querySelector('#r3d-' + id); }
  var app = $('app'), stage = $('stage'), canvas = $('gl');
  var over = $('over'), board = $('board'), tray = $('tray'), shape = $('shape');
  var rec = $('rec'), qbox = $('q'), pnext = $('pnext'), spacesEl = $('spaces'), layersEl = $('layers');
  var lampEl = $('lamp');
  var nextBtn = $('next'), backBtn = $('back'), fursBtn = $('furs'), kindsEl = $('kinds'), candsEl = $('cands');
  var CALM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, stencil: true }); } catch (err) { return null; }      // 410번: 창밖 3D 스텐실 포털용 스텐실 버퍼 활성화
  var scene = new THREE.Scene();

  // ───── 403번: 고점 물리 색관리 · 5겹 레시피 · 10cm 선형 타일 생성기 · 정석 천 광학 셰이더 · PMREM ─────
  function pbrDetectTablet() {
    if (typeof navigator === 'undefined') return false;
    var ua = navigator.userAgent || '';
    if (/Android|iPad|iPhone|iPod|Mobile|Tablet|Silk/i.test(ua)) return true;
    if ((navigator.maxTouchPoints || 0) > 1) return true;
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(any-pointer: coarse)').matches) return true;
    return false;
  }
  var IS_TABLET = pbrDetectTablet();
  var ORBIT_DPR_Q = ((window.location && window.location.search) || '').match(/[?&]orbitDpr=([0-9.]+)\b/);
  var ORBIT_DPR_OPT = !(ORBIT_DPR_Q && +ORBIT_DPR_Q[1] <= 0);      // 508번(4층): 회전 중 동적 해상도(?orbitDpr=0이면 기존 고정 배율 · ?orbitDpr=1.20 등 비교 가능)
  var ORBIT_DPR_CAP = (ORBIT_DPR_Q && +ORBIT_DPR_Q[1] >= 0.75 && +ORBIT_DPR_Q[1] <= 1.55) ? +ORBIT_DPR_Q[1] : 1.25;      // 508번(4층): 회전 중 최대 배율(태블릿 1.55→1.25 · 화소 -35%, 손 떼면 즉시 원본 복원)
  var orbitDprActive = false, orbitSavedDpr = 0;
  renderer.setPixelRatio(IS_TABLET ? Math.min(window.devicePixelRatio || 1, 1.55) : Math.min(window.devicePixelRatio || 1, 2));      // 412번: 태블릿 사양 여유 활용 선명도 격상
  THREE.ColorManagement.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = (function () {      /* 482번: 화면 곡선 — three.js Neutral(Khronos PBR Neutral — 0.76 아래는 색 그대로)의 어깨만 늘림. Neutral 어깨 1 − d² ÷ (x + d − 0.76)를 1 − d × (1 + (x − 0.76) ÷ (p × d))^(−p)로(p = 1이면 Neutral과 같음 · 0.76에서 기울기 1 그대로). p 0.35: 흰 벽의 3배인 해 받은 커튼이 255로 붙지 않고 주름 · 원단 색이 남음(AgX는 바닥 · 원단 색이 바래 안 씀 — 12-13 설계 시험). 바꾸기 실패하면 Neutral 그대로 */
    var ch = THREE.ShaderChunk.tonemapping_pars_fragment, i0 = ch.indexOf('vec3 NeutralToneMapping'), i1 = i0 < 0 ? -1 : ch.indexOf('\n}', i0) + 2;
    if (i1 < 2) return THREE.NeutralToneMapping;
    var fn = ch.slice(i0, i1).replace('NeutralToneMapping', 'CustomToneMapping'), fn2 = fn.replace(/float newPeak = [^;]*;/, 'float newPeak = 1. - d * pow( 1. + ( peak - StartCompression ) / ( 0.35 * d ), - 0.35 );'), ch2 = ch.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/, fn2);
    if (fn2 === fn || ch2 === ch) return THREE.NeutralToneMapping;
    THREE.ShaderChunk.tonemapping_pars_fragment = ch2; return THREE.CustomToneMapping;
  })();
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;      // 412번: r187 통합 소프트 PCF + 2048px 반경 보정
  renderer.shadowMap.autoUpdate = false;

  var PBR_OPT = (function () {
    function cl(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
    var sharedU = {
      uBackLightCol: { value: new THREE.Vector3(1.65, 1.56, 1.42) },
      uCoveLightCol: { value: new THREE.Vector3(0, 0, 0) },
      uBgSharp: { value: null },
      uBgMed: { value: null },
      uBgWide: { value: null },
      uSheerInvRes: { value: new THREE.Vector2(1 / 1280, 1 / 800) },
      uSheerOptOn: { value: 0.0 },
      uClothSun: { value: 1.0 },      // 빛 장부 F: 천에 닿는 빛 ÷ 하늘 몫(light3d.js가 장부 backSun으로 채움)
      uClothLum: { value: new THREE.Vector3(0, 0, 0) }, uWallRho: { value: 0.8 }, uClothSunW: { value: new THREE.Vector4(0, 0, 0, 0) }, uClothWin: { value: new THREE.Vector4(0, 0, 1, 1) }      /* 천 고침: uWallRho = 벽 반사율(light3d.js가 벽 색에서 채움 — 벽 앞 천 받침 식) ·  천 고침: 천 뒤에 닿는 빛 ÷ π(빛 색 곱함 — light3d.js가 장부 cloth.lum으로 채움). 겉지 · 롤 · 콤비 천 면 휘도 = 원단 ②(mat3d.js uBacklit) × 이 값 */
    };      // 418·425번: 속지 광학 투과 + 천 공용 조명 유니폼(mat3d.js와 공유)
    var MAT3D = window.RedamMat3D.create(THREE, renderer, { isTablet: IS_TABLET, patJacqMask: patJacqMask, sharedU: sharedU });      // 425번: 통합 실내 재질 공장

    // ─── 426·427번(문서 #1014 2·3단계): 실제 방 반사광 + 단일 노출/조명 + 오프라인 경량 GTAO(light3d.js 위임) ───
    var LIGHT3D = window.RedamLight3D.create(THREE, renderer, scene, { isTablet: IS_TABLET, sharedU: sharedU, onNeedRender: function () { if (typeof invalidate === 'function') invalidate(); } });
    function syncLights(p) { LIGHT3D.syncLights(p); }
    function setDragging(flag) { LIGHT3D.setDragging(flag, function () { if (typeof invalidate === 'function') invalidate(); }); }
    function markShadowDirty() { LIGHT3D.markShadowDirty(); }
    function markBounceDirty() { LIGHT3D.markBounceDirty(); }
    function markSceneDirty() { if (LIGHT3D.markSceneDirty) LIGHT3D.markSceneDirty(); }      // 503번(4층)
    function updateBounceEnv(ctx, force) { return LIGHT3D.updateBounceEnv(ctx, force); }
    function getExposure() { return LIGHT3D.getExposure(); }
    function setGtaoEnabled(on) { LIGHT3D.setGtaoEnabled(on); }
    function isGtaoEnabled() { return LIGHT3D.isGtaoEnabled(); }
    function getGtaoAlpha() { return LIGHT3D.getGtaoAlpha(); }
    function prepareGTAO(ctx) { return LIGHT3D.prepareGTAO(ctx); }
    function bakeGTAO(ctx, hq) { return LIGHT3D.bakeGTAO(ctx, hq); }
    function compositeGTAO(a, s) { LIGHT3D.compositeGTAO(a, s); }
    function gtaoLateBegin(m) { return LIGHT3D.gtaoLateBegin(m); }      // #275: 빛 판은 그늘 뒤에
    function gtaoLateEnd(t, c) { LIGHT3D.gtaoLateEnd(t, c); }
    function gtaoShadowSwap() { return LIGHT3D.gtaoShadowSwap(); }
    function captureHighResPhoto(ctx) { return LIGHT3D.captureHighResPhoto(ctx); }

    // 418·503·507번: 속지 뒤 장면(3D 샷시·난간·창밖·벽) 오프스크린 캡처 + 5탭 선형 가우시안 분리 블러 + 정지/커튼끌기 캐시 + 회전 중 경량 RT 재사용
    var SHEER_BG_OPT = !/[?&]sheerBgOpt=0\b/.test((typeof location !== 'undefined' && location.search) || '');      // 507번(4층): 회전 중 속지 뒤 흐린 배경 경량화(?sheerBgOpt=0이면 기존)
    var shOpt = { bgRT: null, tmpRT: null, medRT: null, wideRT: null, mBgRT: null, mTmpRT: null, mMedRT: null, mWideRT: null, bScene: null, bCam: null, bMat: null, bGeo: null, bgW: 0, bgH: 0, blW: 0, blH: 0, mBgW: 0, mBgH: 0, mBlW: 0, mBlH: 0, active: false, maxLvl: 0, baseSig: '', fullSig: '', dbSize: new THREE.Vector2(), clr: new THREE.Color() };
    function ensureSheerOpt(dbW, dbH, highRes, hf, fast) {      // 밤 고침: hf — 방 불 끈 밤은 판을 반쪽 실수로(8비트면 어두운 값이 1/255 계단 — 노출 6이면 화면에서 한 계단이 약 40/255로 커져 속지가 얼룩 · 지글거림). 낮 · 방 불 켬은 전처럼 8비트
      var ty = hf ? THREE.HalfFloatType : THREE.UnsignedByteType;
      var capW = highRes ? 1440 : (fast ? 360 : 720), capH = highRes ? 960 : (fast ? 240 : 480);
      var scale = fast ? 0.25 : 0.5;
      var bgW = Math.min(capW, Math.max(fast ? 192 : 256, Math.round(dbW * scale))), bgH = Math.min(capH, Math.max(fast ? 120 : 160, Math.round(dbH * scale)));
      var blW = Math.max(fast ? 96 : 128, Math.round(bgW * 0.5)), blH = Math.max(fast ? 60 : 80, Math.round(bgH * 0.5));
      if (!shOpt.bMat) {
        shOpt.bCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        shOpt.bScene = new THREE.Scene();
        shOpt.bGeo = new THREE.PlaneGeometry(2, 2);
        shOpt.bMat = new THREE.ShaderMaterial({
          uniforms: { uTex: { value: null }, uDir: { value: new THREE.Vector2(1 / 256, 0) } },
          vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: [
            'uniform sampler2D uTex; uniform vec2 uDir; varying vec2 vUv;',
            'void main() {',
            '  vec4 s = texture2D(uTex, vUv) * 0.22702703;',      // 503번(4층): 선형 보간 5탭 가우시안(기존 9탭과 수학적 동일 · 텍스처 읽기 44% 절감)
            '  s += (texture2D(uTex, clamp(vUv + uDir * 1.38461538, 0.002, 0.998)) + texture2D(uTex, clamp(vUv - uDir * 1.38461538, 0.002, 0.998))) * 0.31621621;',
            '  s += (texture2D(uTex, clamp(vUv + uDir * 3.23076923, 0.002, 0.998)) + texture2D(uTex, clamp(vUv - uDir * 3.23076923, 0.002, 0.998))) * 0.07027027;',
            '  gl_FragColor = vec4(s.rgb, 1.0);',
            '}'
          ].join('\n'),
          depthTest: false, depthWrite: false, toneMapped: false
        });
        shOpt.bScene.add(new THREE.Mesh(shOpt.bGeo, shOpt.bMat));
      }
      if (fast) {
        if (!shOpt.mBgRT || shOpt.mBgW !== bgW || shOpt.mBgH !== bgH || shOpt.mBgRT.texture.type !== ty) {
          if (shOpt.mBgRT) shOpt.mBgRT.dispose();
          shOpt.mBgRT = new THREE.WebGLRenderTarget(bgW, bgH, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: ty, depthBuffer: true, stencilBuffer: true });
          shOpt.mBgW = bgW; shOpt.mBgH = bgH; shOpt.baseSig = ''; shOpt.fullSig = '';
        }
        if (!shOpt.mMedRT || shOpt.mBlW !== blW || shOpt.mBlH !== blH || shOpt.mMedRT.texture.type !== ty) {
          ['mTmpRT', 'mMedRT', 'mWideRT'].forEach(function (k) {
            if (shOpt[k]) shOpt[k].dispose();
            shOpt[k] = new THREE.WebGLRenderTarget(blW, blH, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: ty, depthBuffer: false, stencilBuffer: false });
          });
          shOpt.mBlW = blW; shOpt.mBlH = blH; shOpt.baseSig = ''; shOpt.fullSig = '';
        }
        return { bgRT: shOpt.mBgRT, tmpRT: shOpt.mTmpRT, medRT: shOpt.mMedRT, wideRT: shOpt.mWideRT, blW: shOpt.mBlW, blH: shOpt.mBlH };
      }
      if (!shOpt.bgRT || shOpt.bgW !== bgW || shOpt.bgH !== bgH || shOpt.bgRT.texture.type !== ty) {
        if (shOpt.bgRT) shOpt.bgRT.dispose();
        shOpt.bgRT = new THREE.WebGLRenderTarget(bgW, bgH, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: ty, depthBuffer: true, stencilBuffer: true });
        shOpt.bgW = bgW; shOpt.bgH = bgH; shOpt.baseSig = ''; shOpt.fullSig = '';
      }
      if (!shOpt.medRT || shOpt.blW !== blW || shOpt.blH !== blH || shOpt.medRT.texture.type !== ty) {
        ['tmpRT', 'medRT', 'wideRT'].forEach(function (k) {
          if (shOpt[k]) shOpt[k].dispose();
          shOpt[k] = new THREE.WebGLRenderTarget(blW, blH, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: ty, depthBuffer: false, stencilBuffer: false });
        });
        shOpt.blW = blW; shOpt.blH = blH; shOpt.baseSig = ''; shOpt.fullSig = '';
      }
      return { bgRT: shOpt.bgRT, tmpRT: shOpt.tmpRT, medRT: shOpt.medRT, wideRT: shOpt.wideRT, blW: shOpt.blW, blH: shOpt.blH };
    }
    function blurStep(srcTex, dstRT, dx, dy, bw, bh) {
      shOpt.bMat.uniforms.uTex.value = srcTex;
      shOpt.bMat.uniforms.uDir.value.set(dx / (bw || shOpt.blW), dy / (bh || shOpt.blH));
      renderer.setRenderTarget(dstRT);
      renderer.render(shOpt.bScene, shOpt.bCam);
    }
    function renderSheerBackdrop(ctx) {
      var poolObj = ctx.POOL, k, o, hasSheer = false, maxLvl = 0;
      for (k in poolObj) {
        o = poolObj[k];
        if (o && o.kind === 'set' && o.live && o.sh && o.sh.visible && o.sh.material && o.sh.material.userData && o.sh.material.userData.pbrU && o.sh.material.userData.pbrU.uSheerOptMode.value > 0.5) {
          hasSheer = true;
          maxLvl = Math.max(maxLvl, o.sh.material.userData.pbrU.uSheerBlurLvl.value || 0);
        }
      }
      if (!hasSheer) { shOpt.active = false; sharedU.uSheerOptOn.value = 0.0; return; }
      renderer.getDrawingBufferSize(shOpt.dbSize);
      var dbW = Math.max(1, ctx.width || shOpt.dbSize.x), dbH = Math.max(1, ctx.height || shOpt.dbSize.y);
      var exN = LIGHT3D.getExposure(), nW = exN.nightW || 0;      // 밤 고침: 방 불 끈 밤 어둠에 맞춘 정도(light3d.js — 낮 · 방 불 켬 0)
      var fK = (ctx.outside && ctx.hasGlass && nW > 0.001) ? Math.pow(cl(exN.outExp / Math.max(exN.roomExp, 1e-3), 0, 1), nW) : 1.0;
      var fast = !!(SHEER_BG_OPT && !ctx.highRes && ctx.orbiting);      // 507번(4층): 화면 회전 중에만 경량 RT·4패스 블러 사용, 멈추면 즉시 원본 복원
      var rts = ensureSheerOpt(dbW, dbH, !!ctx.highRes, nW > 0.001, fast);
      var c0 = ctx.cam, bReb = LIGHT3D.stats().bounceRebuilds;
      var baseSig = [
        dbW, dbH, nW > 0.001 ? 1 : 0, maxLvl >= 1.5 ? 2 : 1, ctx.hasGlass ? 1 : 0, ctx.outside ? 1 : 0, fast ? 1 : 0,
        c0.position.x.toFixed(4), c0.position.y.toFixed(4), c0.position.z.toFixed(4),
        c0.quaternion.x.toFixed(5), c0.quaternion.y.toFixed(5), c0.quaternion.z.toFixed(5), c0.quaternion.w.toFixed(5),
        (c0.fov || 28).toFixed(2), (c0.aspect || 1).toFixed(4), fK.toFixed(4), ctx.bgSig || ''
      ].join('|');
      var fullSig = baseSig + '|' + bReb;
      if (!ctx.highRes && rts.bgRT && ((ctx.moving && shOpt.baseSig === baseSig) || (!ctx.moving && shOpt.fullSig === fullSig))) {      // 503번(4층): 카메라·창밖·노출 불변(정지·커튼끌기) 시 0ms 캐시 적중
        sharedU.uBgSharp.value = rts.bgRT.texture;
        sharedU.uBgMed.value = rts.medRT.texture;
        sharedU.uBgWide.value = rts.wideRT.texture;
        sharedU.uSheerInvRes.value.set(1 / dbW, 1 / dbH);
        sharedU.uSheerOptOn.value = 1.0;
        shOpt.active = true; shOpt.maxLvl = maxLvl;
        return;
      }
      var hidden = [], prevSm = renderer.shadowMap.needsUpdate, prevAC = renderer.autoClear, prevA = renderer.getClearAlpha();
      renderer.getClearColor(shOpt.clr);
      function hideTmp(obj) { if (obj && obj.visible) { obj.visible = false; hidden.push(obj); } }
      for (k in poolObj) {
        o = poolObj[k];
        if (!o) continue;
        if (o.kind === 'set') { hideTmp(o.sh); hideTmp(o.shH); if (o.l) hideTmp(o.l.m); if (o.r) hideTmp(o.r.m); }
      }
      hideTmp(ctx.furRoot); hideTmp(ctx.hemDim);
      renderer.shadowMap.needsUpdate = false;
      sharedU.uBgSharp.value = sharedU.uBgMed.value = sharedU.uBgWide.value = null;      // 418번 보완: 비침 롤스크린(sheerGap)이 찍는 중인 bgRT를 다시 읽는 오류 막기
      ctx.cam.layers.set(0);
      renderer.autoClear = false;
      renderer.setRenderTarget(rts.bgRT);
      renderer.clear(true, true, true);
      renderer.render(ctx.scene, ctx.cam);
      if (ctx.outside && ctx.hasGlass) ctx.outside.render(renderer, ctx.cam, renderer.toneMappingExposure, true);      // 420번: 속지 뒤 3D 바깥 무대 세트도 함께 캡처
      if (ctx.outside && ctx.hasGlass && nW > 0.001) {      /* 밤 고침: 판 안의 창밖 그림(창 구멍 스텐실 ≠ 0 자리)만 '창밖 노출 ÷ 방 노출'배 — 속지는 이 판을 방 노출(밤 6)로 보여 주므로, 곱하지 않으면 속지 너머 창밖이 창밖을 바로 볼 때(노출 0.94)보다 약 6.4배 밝아 속지 전체가 회색으로 환하게 뜸. 방 쪽(창틀 · 벽)은 이미 방 노출 단위라 그대로. 해 질 녘은 어둠에 맞춘 정도만큼 로그로 */
        if (fK < 0.999) {
          if (!shOpt.kMat) { shOpt.kMat = new THREE.ShaderMaterial({ uniforms: { uK: { value: 1 } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float uK; void main() { gl_FragColor = vec4(vec3(uK), 1.0); }', depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp }); shOpt.kScene = new THREE.Scene(); var kq = new THREE.Mesh(shOpt.bGeo, shOpt.kMat); kq.frustumCulled = false; shOpt.kScene.add(kq); }
          shOpt.kMat.uniforms.uK.value = fK; renderer.render(shOpt.kScene, shOpt.bCam);
        }
      }
      for (var hi = 0; hi < hidden.length; hi++) hidden[hi].visible = true;
      blurStep(rts.bgRT.texture, rts.tmpRT, 1.35, 0, rts.blW, rts.blH);
      blurStep(rts.tmpRT.texture, rts.medRT, 0, 1.35, rts.blW, rts.blH);
      var wRad = fast && maxLvl >= 1.5 ? 3.6 : 2.8;
      blurStep(rts.medRT.texture, rts.tmpRT, wRad, 0, rts.blW, rts.blH);
      blurStep(rts.tmpRT.texture, rts.wideRT, 0, wRad, rts.blW, rts.blH);
      if (!fast && maxLvl >= 1.5) {
        blurStep(rts.wideRT.texture, rts.tmpRT, 4.6, 0, rts.blW, rts.blH);
        blurStep(rts.tmpRT.texture, rts.wideRT, 0, 4.6, rts.blW, rts.blH);
      }
      renderer.setRenderTarget(null);
      renderer.setClearColor(shOpt.clr, prevA);
      renderer.autoClear = prevAC;
      renderer.shadowMap.needsUpdate = prevSm;
      sharedU.uBgSharp.value = rts.bgRT.texture;
      sharedU.uBgMed.value = rts.medRT.texture;
      sharedU.uBgWide.value = rts.wideRT.texture;
      sharedU.uSheerInvRes.value.set(1 / dbW, 1 / dbH);
      sharedU.uSheerOptOn.value = 1.0;
      shOpt.active = true; shOpt.maxLvl = maxLvl;
      if (ctx.highRes) { shOpt.baseSig = ''; shOpt.fullSig = ''; } else { shOpt.baseSig = baseSig; shOpt.fullSig = fullSig; }
    }

    function resetSession() {      // 502번(4층): 방 닫기·전환 시 셰이더·고정 RT·텍스처 캐시 유지, 세션 상태만 초기화
      LIGHT3D.resetSession();
      shOpt.active = false; shOpt.baseSig = ''; shOpt.fullSig = '';
      sharedU.uSheerOptOn.value = 0.0;
      sharedU.uBgSharp.value = sharedU.uBgMed.value = sharedU.uBgWide.value = null;
    }

    function disposeAll() {
      if (typeof clearFabMatCache === 'function') clearFabMatCache();
      MAT3D.disposeAll();
      LIGHT3D.disposeAll();
      ['bgRT', 'tmpRT', 'medRT', 'wideRT', 'mBgRT', 'mTmpRT', 'mMedRT', 'mWideRT'].forEach(function (k) { if (shOpt[k]) { shOpt[k].dispose(); shOpt[k] = null; } });
      if (shOpt.bGeo) { shOpt.bGeo.dispose(); shOpt.bGeo = null; }
      if (shOpt.bMat) { shOpt.bMat.dispose(); shOpt.bMat = null; }
      if (shOpt.kMat) { shOpt.kMat.dispose(); shOpt.kMat = null; shOpt.kScene = null; }      // 밤 고침
      shOpt.bgW = shOpt.bgH = shOpt.blW = shOpt.blH = shOpt.mBgW = shOpt.mBgH = shOpt.mBlW = shOpt.mBlH = 0; shOpt.active = false; shOpt.baseSig = ''; shOpt.fullSig = ''; sharedU.uSheerOptOn.value = 0.0;
      sharedU.uBgSharp.value = sharedU.uBgMed.value = sharedU.uBgWide.value = null;
      if (typeof WALLS !== 'undefined' && WALLS) WALLS.forEach(function (w) { if (w && w.p) w.p.hex = null; });
      if (typeof ceilP !== 'undefined' && ceilP) ceilP.hex = null;
    }

    return {
      IS_TABLET: IS_TABLET, mat3d: MAT3D, light3d: LIGHT3D,
      resolveOptics: MAT3D.resolveOptics, normalizeRecipe: MAT3D.normalizeRecipe, recipeFromLayer: MAT3D.recipeFromLayer,
      getTiles: MAT3D.getTiles, touchTiles: MAT3D.touchTiles, getWallpaperPBR: MAT3D.getWallpaperPBR, getTapeTex: MAT3D.getTapeTex,
      createMat: MAT3D.createFabricMat, createCombiSheerBandMat: MAT3D.createCombiSheerBandMat,
      arch: MAT3D.arch, createSurfaceMat: MAT3D.createSurfaceMat, floorPBRMaps: MAT3D.floorPBRMaps, floorEnvIntensity: MAT3D.floorEnvIntensity, makeFurnMat: MAT3D.makeFurnMat,
      syncLights: syncLights, setDragging: setDragging, markShadowDirty: markShadowDirty, markBounceDirty: markBounceDirty, markSceneDirty: markSceneDirty, updateBounceEnv: updateBounceEnv, getExposure: getExposure, setGtaoEnabled: setGtaoEnabled, isGtaoEnabled: isGtaoEnabled, getGtaoAlpha: getGtaoAlpha, prepareGTAO: prepareGTAO, bakeGTAO: bakeGTAO, compositeGTAO: compositeGTAO, gtaoLateBegin: gtaoLateBegin, gtaoLateEnd: gtaoLateEnd, gtaoShadowSwap: gtaoShadowSwap, captureHighResPhoto: captureHighResPhoto, renderSheerBackdrop: renderSheerBackdrop, resetSession: resetSession, disposeAll: disposeAll,
      stats: function () { var ms = MAT3D.stats(), ls = LIGHT3D.stats(); return { tablet: IS_TABLET, dpr: renderer.getPixelRatio(), orbitDpr: ORBIT_DPR_OPT ? ORBIT_DPR_CAP : 0, orbitDprActive: orbitDprActive, shadowRes: ls.shadowRes, tiles: ms.tiles, walls: ms.walls, mat3d: ms, light3d: ls, envRebuilds: ls.bounceRebuilds, bounceRebuilds: ls.bounceRebuilds, dragging: ls.dragging, sheerOpt: shOpt.active, sheerBlurLvl: shOpt.maxLvl, sheerBg: [shOpt.bgW, shOpt.bgH] }; }
    };
  })();
  // 258번: 앱에서 받은 것 — HOST 공간 이름 · LAYER 겹마다 고른 원단 { name, hex, density, blindKind, band } · FIXED 품목이 있어 구성을 여기서 바꾸지 않음 · BKFIX 블라인드 종류를 원단이 정함
  var HOST = { name: '' }, LAYER = { drape: null, sheer: null, blind: null }, LAYER_BASE = { drape: null, sheer: null, blind: null }, BPREV = { drape: false, sheer: false, blind: false }, FIXED = false, BKFIX = false;      // 422번: 실속 교체 전/후 전환 상태
  var ALIVE = false, SESSION = 0, SIG = '', MSIG = null, SEED = null, ONFIN = null, DELTA = {}, BLC = [], VERP = [], VERH = [];
  var CURI = null;      // 266번: 앱 품목의 커튼 크기 { w, h (m), need: 선택에서 품목 크기로 맞출지, hand: 커튼 크기를 손으로 바꿨는지 }
  var GUEST = null, QUICK = false, QLT = false, FIN = null;      // 260·397번: GUEST 손님용 · QUICK 멈춘 그림 · QLT 멈춘 그림에 빛 조건(밤 비교 등) 적용
  var CMP = { on: false, list: [], idx: 0, rem: { drape: null, sheer: null, blind: null } };      // 500번(결정 #791 2-1): 입체 방 비교 후보 최대 3안(구성+원단)
  // ───── 293번: 빛 둘 — 바깥 빛은 뒤에서(창 쪽에서) 비춰 창 모양으로 천을 밝히고, 커튼을 지나 방에 든 만큼 방 안을 밝힌다. 방 조명은 앞에서 비춰 방 전체의 색을 기울인다. 아래 값은 모두 시안 값 ─────
  // LT.tg: 막대가 가리키는 바깥 빛(0 밤 → 0.5 흐린 날 → 1 맑은 날) · out: 지금 그려진 값(tg로 부드럽게 따라간다) · out0: 처음 자리(창 방향으로)
  // on: 방 조명(손으로 누른 값) · onv: 지금 켜진 정도 · k: 빛 색 칸 · kv: 지금 그려진 칸 · pt: 창으로 든 빛이 커튼을 지나 방에 닿는 몫(0 ~ 1) · pv: 지금 그려진 몫 · touched: 조명을 손으로 켜고 껐는지
  var LT = { out: 1, tg: 1, out0: 1, on: false, onv: 0, cove: false, covev: 0 /* 389번: 커튼박스 간접등 별도 스위치 */, k: 5, kv: 5, br: 1, brv: 1, km: 'k' /* 391번: 밝기 25~130% 및 막대 모드('k' 색온도 · 'b' 밝기) */, pt: null, pv: 1, wx: 0, wxv: 0, mo: null, mov: null, hr: null, hrv: null, dayHr: null, flow: null /* 390번: 달·시간·날씨3단계·부드러운 흐름 */, touched: false, dirty: false, raf: 0, t: 0, sig: '', snap: false }, NIGHT = 0.04, LTH = null, LTN_HR = 21, LTBR_MIN = 0.25, LTBR_MAX = 1.3;
  var LTBH = ['#EFA954', '#EDBC76', '#E8CE9E', '#E3D5B8', '#C4CEDB', '#9DBEEF'];      // 391번: 배터리 채움 전용 색(5000~6500K 연한 색에서도 게이지 경계가 뚜렷하게)
  var LTK = [2700, 3000, 4000, 5000, 5700, 6500];      // 천장 방등 — 실제 제품 값 여섯(전구색 2700 · 3000 / 주백색 4000 / 5000 / 주광색 5700 · 6500). 처음은 6500
  var LTC = [[1, 0.925, 0.8], [1, 0.94, 0.83], [1, 0.97, 0.915], [0.99, 0.98, 0.955], [0.98, 0.983, 0.985], [0.97, 0.985, 1]];      // 방 그림에 곱하는 색 — 3000 · 4000 · 6500은 19판의 전구색 · 주백색 · 주광색 그대로, 나머지는 그 사이
  var LTCH = ['#F6C98A', '#F4D2A0', '#F7E6CB', '#F7F0E2', '#F2F4F5', '#E4EDFB'];      // 빛 색 칸의 색
  var LTST = window.RedamLight.fabric.ltst();      // 빛 장부 D1: 원단표 하나(light-core.js FAB)에서 — 값 그대로 [0.62, 0.52, 0.42, 0.28](480번 결정 #772)      // 300번: 속커튼 비침 넷(많이 비침 → 중지)마다 천을 지나 방에 드는 빛의 양 — 바깥이 보이는 정도(비침)와 따로 센다. 쉬폰은 바깥을 가려도 빛을 거의 먹지 않고 퍼뜨린다. 중지는 닫았을 때 방이 생활 암막(밝은 색)을 닫았을 때와 비슷하게(11-29 사장님). 시안 값
  var LTSG = [0.9, 0.88, 0.85, 0.8];      // 300번: 바깥이 밝을 때 속커튼 천이 빛나는 정도 — 촘촘해도 줄지 않는다(11-29 사장님: 쉬폰은 닫아 두면 집이 어두워지기보다 천이 밝게 빛나 보인다). 시안 값
  var LTKN = 0.85;      // 300번: 눈이 밝기에 익숙해지는 몫 — 커튼을 다 걷었을 때 드는 빛의 이만큼이 들면 방은 그대로 밝아 보인다. 시안 값
  // 겉커튼이 빛을 가리는 정도(암막률) — [밝은 색(밝기 85)일 때, 짙은 색(밝기 30)일 때]. 같은 원단도 색이 밝으면 덜 가리고 짙으면 더 가린다(11-28 사장님: 생활 암막은 밝은 색 50 ~ 60 · 차콜 · 카키 · 잉크블랙처럼 아주 짙은 색 80 ~ 90). 그 사이는 색의 밝기(L)대로. 완전 암막은 색과 상관없이 다 가린다
  var LTD = window.RedamLight.fabric.ltd();      // 빛 장부 D1: 원단표 하나(light-core.js FAB — 가림률 = 1 − 투과)에서, 값 그대로 { none: [0.65, 0.85], mid: [0.79, 0.92], life: [0.92, 0.97], full: [1, 1] }(480번 결정 #772 — 빛 셈 가림률)      // 빛이 들어옴 · 반쯤 가림 · 생활 암막 · 완전 암막 — 생활 암막만 사장님 말, 나머지 둘은 그보다 덜 가리게 잡은 시안 값
  var LTB = { roll: 0.22, solid: 0.12, sheer: 0.6 };      // 블라인드 — 롤 · 콤비의 막힌 띠(솔리드) · 콤비의 비치는 띠(쉬어). 암막 원단은 0. 우드 · 알루미늄은 날개 색 그대로(틈으로 드는 빛만)
  var LTG = 0.9;      // 천이 빛나는 세기 — '과하다 · 약하다'는 이 값 하나로
  var LTLEAK = 0.02;      // 커튼 옆 · 위로 새는 빛 — 완전 암막을 다 쳐도 이만큼은 든다
  var LTDARK = [0.44, 0.46, 0.52];      // 빛이 하나도 없을 때의 방(색은 읽히게 — 완전히 검게 하지 않는다)
  var LTNITE = [0.13, 0.14, 0.19];      // 362번: 밤(바깥 빛 0)에 불을 다 끈 방 — 천장 등이 생겨 훨씬 어둡게(사장님 12-03 '불 켰을 때 확 느껴지게'). 흐린 날 눈금(0.5)부터는 LTDARK 그대로(낮은 전과 같음). WebGL2가 아니면(등을 못 그림) 옛 LTDARK
  function sm(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rgb01(h) { return hex2rgb(h).map(function (v) { return v / 255; }); }
  function isNightAt(m, h) { return skyDayK(sunSkyAt(m, h)[1]) <= NIGHT; }      // 390번: 밤 판정 단일화(날씨가 흐려도 낮이 밤으로 뒤집히지 않음)
  function isNightNow() { return isNightAt(moNow(), tmNow()); }
  var LT_SYNCING = false;
  // 390번(결정 #637): 달 · 시간 이동 — instant면 즉시, 아니면 방금 시간에서 고른 시간으로 스르르 흘러 도착(태블릿 성능 최적화)
  function tmGoTo(m, h, instant, keepDirty, fromSync) {
    m = clamp(Math.round(m), 1, 12); h = ((Math.round(h * 2) / 2) % 24 + 24) % 24;
    var m0 = moDraw(), h0 = hrDraw(), nt1 = isNightAt(m, h);
    LT.mo = m; LT.hr = h;
    if (!nt1) LT.dayHr = h;
    if (!keepDirty) LT.dirty = true;
    LT.tg = ltOutAt(m, h, LT.wx);
    if (nt1 && GUEST && S.part === 'sheer' && kindNow() === 'double') S.part = 'drape';
    S.night = nt1;
    if (instant || QUICK || CALM || (Math.abs(m - m0) < 0.01 && Math.abs(h - h0) < 0.01)) {
      LT.flow = null; LT.mov = m; LT.hrv = h; LT.out = LT.tg; LT.wxv = LT.wx;
      SUN.mv = false; LT.sig = ''; if (kindNow() === 'blind') blindsGeo();
      ltPaint();
      if (!fromSync) {
        if (QUICK || CALM) ltSnap();
        else { render(false); if (Math.abs(LT.onv - ltOnW()) > 0.002) ltKick(); }
      } else if (!QUICK && !CALM && Math.abs(LT.onv - ltOnW()) > 0.002) {
        ltKick();
      }
      return;
    }
    // 흐름 경로 계산 — 밤→밤은 자정 최단 경로(정오 관통 방지), 밤→낮은 새벽 일출 정방향, 낮→밤은 노을 일몰 정방향(심야 압축)
    var nt0 = isNightAt(m0, h0), segs = [], sp = hrSpan(m);
    var dawn = clamp(sp[0] - 0.7, 0.5, 11), dusk = clamp(sp[1] + 0.8, 13, 23.5);
    if (nt0 && nt1) {
      var dhn = ((h - h0 + 12) % 24 + 24) % 24 - 12;
      segs.push({ h0: h0, h1: h0 + dhn, w: 1 });
    } else if (nt0 && !nt1) {
      var startD = Math.min(dawn, h);
      if (h0 < 12 && h0 >= startD - 0.5) {
        segs.push({ h0: h0, h1: h, w: 1 });
      } else {
        segs.push({ h0: h0, h1: startD < h0 ? startD + 24 : startD, w: 0.14 });
        segs.push({ h0: startD, h1: h, w: 0.86 });
      }
    } else if (!nt0 && nt1) {
      if (h >= dusk || h0 >= dusk) {
        segs.push({ h0: h0, h1: h, w: 1 });
      } else {
        var endD = Math.max(dusk, h0), hWrap = h < h0 ? h + 24 : h;
        if (hWrap > endD + 0.5) {
          segs.push({ h0: h0, h1: endD, w: 0.86 });
          segs.push({ h0: endD, h1: hWrap, w: 0.14 });
        } else {
          segs.push({ h0: h0, h1: hWrap, w: 1 });
        }
      }
    } else {
      segs.push({ h0: h0, h1: h, w: 1 });
    }
    var dh = 0, dm = Math.abs(m - m0), si;
    for (si = 0; si < segs.length; si++) dh += Math.abs(segs[si].h1 - segs[si].h0) * (segs[si].w >= 0.5 ? 1 : 0.25);      // 393번: 실 낮·황혼 이동량 기준
    var dur = (nt0 && nt1 && dm < 0.01) ? 1050 : clamp(2200 + Math.min(dh, 14) * 215 + dm * 150, 2400, 5200);      // 393번: 기존(0.7~1.55초) 대비 3배 이상 여유로운 2.4~5.2초 변환
    LT.flow = { t0: null, dur: dur, m0: m0, m1: m, segs: segs, lastB: 0 };
    LT.sig = ''; ltPaint(); ltKick();
  }
  function tmFlowEval(fl, u) {
    var e = 0.5 - 0.5 * Math.cos(Math.PI * clamp(u, 0, 1));      // 393번: 사인·코사인 이징으로 출발·도착과 중간 흐름이 모두 여유롭고 부드럽게
    var acc = 0, i, s, h = fl.segs[fl.segs.length - 1].h1;
    for (i = 0; i < fl.segs.length; i++) {
      s = fl.segs[i];
      if (e <= acc + s.w || i === fl.segs.length - 1) {
        var k = s.w > 0.0001 ? clamp((e - acc) / s.w, 0, 1) : 1;
        h = s.h0 + (s.h1 - s.h0) * k; break;
      }
      acc += s.w;
    }
    return { m: fl.m0 + (fl.m1 - fl.m0) * e, h: ((h % 24) + 24) % 24 };
  }
  function lvOf(gi) { return lvNow(); }      // 속커튼 비침 단계(벌마다 따로 두게 되면 여기서)
  function pbrCoveSeg(wi) {
    var b = bx(wi), on = b && b.on && b.k > 0.001, sg = on ? boxSeg(wi) : { a: -wlen(wi) / 2 + 0.05, b: wlen(wi) / 2 - 0.05 };
    var y = on ? R.H + b.h * b.k - 0.03 : R.H - 0.03, z = on ? b.d - 0.03 : 0.1;
    WG[wi].updateMatrixWorld();
    return { a: L2W(wi, sg.a + 0.03, y, z).clone(), b: L2W(wi, sg.b - 0.03, y, z).clone() };
  }
  function pbrSyncMat(mat, wall, ox, oy, hemY, coveSeg, list, backlitMul, gather, slatTilt) {
    if (!mat || !mat.userData || !mat.userData.pbrU) return;
    var U = mat.userData.pbrU, i, q;
    U.uFabOff.value.set(ox, oy);
    U.uHemY.value = hemY;
    if (coveSeg) { U.uCoveA.value.copy(coveSeg.a); U.uCoveB.value.copy(coveSeg.b); }
    for (i = 0; i < 6; i++) {
      q = list && list[i];
      if (q) { U.uWinRects.value[i].set(q[0], q[1], q[2], q[3]); U.uWinBars.value[i] = q[4]; }
      else { U.uWinRects.value[i].set(9, 9, 9, 9); U.uWinBars.value[i] = 1; }
    }
    if (mat.userData.pbrBaseBacklit != null) U.uBacklit.value = mat.userData.pbrBaseBacklit * (backlitMul != null ? backlitMul : 1.0);
    if (gather != null) U.uSheerGather.value = gather;
    if (slatTilt != null) U.uSlatTilt.value = slatTilt;
  }
  // 새는 빛(11-28 밤 사장님: 원단 양옆 · 아랫단으로 빛이 번지는 모습, 밑단을 바닥에서 띄울수록 더) — 커튼이 유리를 덮은 자리의 아랫단 밑 바닥에 한 줄, 커튼 양 끝 바깥의 벽에 한 줄씩 햇빛 색을 옅게 얹는다
  //  아래: 밑단이 바닥에 닿을수록 가늘고 옅게, 띄울수록(12 cm까지) 밝고 방 안쪽으로 길게. 창턱이 높은 창은 덜(빛이 커튼 뒤를 타고 내려와야 한다). 창 아래까지만 오는 짧은 커튼은 밑단 아래 벽에
  //  양옆: 커튼이 창 옆으로 덮은 폭이 좁을수록 밝게(3 cm → 45 cm에서 사라짐). 빛이 잘 통하는 천은 새는 빛이 덜 도드라진다. 벽 끝까지 간 커튼은 옆 줄이 없다
  var LTSP = 0.8;      // 새는 빛의 세기
  // ───── 294번: 블라인드의 빛 — 아래 값은 모두 시안 값 ─────
  LT.el = 45;      // 해의 높이(도) — 날개 사이로 드는 빛을 셀 때만 쓴다. 조절하는 막대는 두지 않는다(11-28 사장님이 시안 그대로 가자고 하심)
  // 블라인드 원단이 빛을 가리는 정도 — [밝은 색(밝기 92)일 때, 짙은 색(밝기 35)일 때], 그 사이는 색의 밝기대로(커튼의 ltRate와 같은 방식 · 결정 #482). 암막 원단은 색과 상관없이 다 가린다
  var LTBR = window.RedamLight.fabric.ltbr();      // 빛 장부 D1: 원단표 하나(light-core.js FAB)에서, 값 그대로 { roll: [0.85, 0.95], solid: [0.86, 0.93], sheer: [0.35, 0.55] }(480번 결정 #772)      // 롤 · 콤비의 막힌 띠 · 콤비의 비치는 띠
  // 콤비의 두 겹 사이(실제 1 cm쯤)로 번지는 빛 — w: 막힌 띠의 가장자리에서 번져 들어가는 깊이(m) · back: 비치는 띠 너머로 보이는 뒤 겹 막힌 띠 · front: 앞 겹 막힌 띠(아주 옅게) · low: 띠의 아래 가장자리는 위 가장자리보다 덜(빛은 위에서 든다) · pass: 닫아도 그 틈으로 방에 드는 몫
  var LTGAP = { w: 0.07, back: 1, front: 0.3, low: 0.7, pass: 0.05 };
  var LTSL = { glow: 0.9, shade: 0.07 };      // 날개에 번지는 빛의 세기 · 역광이라 날개의 방 쪽 끝이 가라앉는 정도(색 판단을 흐리지 않게 7%까지만)
  var LTOV = 0.5;      // 297번: 콤비 솔리드가 겹친 띠의 그림자 세기(시안 값) — 밝은 콤비 · 맑은 날에 10%쯤 짙게. 11-29 사장님 '조금 연하게'(처음 0.75)
  var LTSPB = 0.3;      // 블라인드 둘레로 새는 빛의 세기 — 11-28 밤 사장님: "너무 강하다 · 번짐은 반사광"(벽에 되비친 빛이라 옅게). 처음 0.8 → 0.3
  function on(type, fn, opt) { root.addEventListener(type, fn, opt); }      // 귀는 root에만 — 닫으면 root가 화면에서 떨어져 아무것도 듣지 않는다
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // ───── 색 (Lab) ─────
  function hex2rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function rgb2lab(c) { return RedamColor.rgbToLab(c[0], c[1], c[2]); }      // 색 핵심(color-core.js)에서 — 정리 2단계(AI 할 일 #274)
  function lab2hex(l) { return RedamColor.labToHex(l.L, l.a, l.b); }
  function lab(h) { return rgb2lab(hex2rgb(h)); }
  function mix(p, q, t) { return { L: p.L + (q.L - p.L) * t, a: p.a + (q.a - p.a) * t, b: p.b + (q.b - p.b) * t }; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function ease(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function snap(v, s) { s = s || 0.1; return Math.round(v / s) * s; }
  function cm(v) { return Math.round(v * 100); }

  // ───── 견본 (잰 색이 아님 — 실제로는 카드를 대고 잰 색이 들어온다) ─────
  var SAMPLES = {      // 258번: 잰 색이 없을 때만 고르는 견본(확인 전) — 잰 색은 열 때마다 맨 앞에 든다
    wall:  [{ name: '웜 화이트', hex: '#F4EFE6' }, { name: '화이트', hex: '#F5F5F1' }, { name: '그레이지', hex: '#E2DCD1' }, { name: '연한 회색', hex: '#DBDCDA' }],
    floor: [{ name: '내추럴 오크', hex: '#C4A47C' }, { name: '밝은 메이플', hex: '#DBC6A4' }, { name: '월넛', hex: '#7A5A40' }, { name: '회색 타일', hex: '#B8B5AD' }]
  };
  var SURFS = { wall: SAMPLES.wall.slice(), floor: SAMPLES.floor.slice() };
  var SHEERS = [{ n: '맑은 흰색', hex: '#F8F7F3' }, { n: '따뜻한 흰색', hex: '#F4EFE4' }, { n: '아이보리', hex: '#EDE5D4' }];
  var SHEER0 = '#F7F4EE';
  // 속커튼 비침 넷 — 흐림(px) · 덮개. 또렷 → 창 줄 형태 → 덩어리 → 안 보임. 앱 비침 고르기(결정 #361 · 256번)의 값에서 셋째 '낮 가림'만 19판에서 더 가리게 고쳤다(11-25 사장님: 조금 더 안 보이게 — 앱은 14 · 0.66, 실제 적용 때 앱도 같이 맞춘다)
  var LV = ['많이 비침', '은은한 비침', '낮에도 가림', '거의 안 비침'], LVB = [2, 7, 20, 40], LVA = [0.22, 0.48, 0.78, 0.97];
  // 가구 색 — 폰 실측에서 가구를 잴 때 카드와 함께 찍은 사진으로 잰 색이 들어온다(재는 일은 다 폰에서 — 태블릿은 두 손을 쓰기 어렵다, 11-24 사장님). 여기 것은 견본.
  // 태블릿에서 놓은 가구는 색 없이 빗금으로 남고, 색 판 · 조각보에서도 빗금, 색 추천에는 쓰이지 않는다 — 폰에서 재 오면 색이 들어온다
  var FURCOLS = [{ name: '짙은 회색', hex: '#5F5D5A' }, { name: '연한 회색', hex: '#D5CFC6' }, { name: '베이지', hex: '#D9C8AE' }, { name: '밝은 원목', hex: '#B9966B' }, { name: '월넛', hex: '#6E5038' }, { name: '먹색', hex: '#3E3A36' }, { name: '흰색', hex: '#ECEBE7' }, { name: '올리브', hex: '#7D7A5C' }];
  var HATCH_BG = 'var(--hatch), var(--bg)';
  // 가구 — 폰에서 잰 가구는 잰 치수 그대로. 여기서 새로 놓는 가구만 흔한 규격으로 — sizes: 줄마다 한 가지 치수(첫 줄은 방 안에서 가구를 다시 누를 때마다 넘어감). def: 처음 놓일 때의 칸
  var TYPES = {
    sofa:    { name: '소파',    w: 2.1,  d: 0.92, h: 0.82, at: [-9, -0.3], def: [2],
               sizes: [[{ n: '1인', sub: '1.0 m', w: 1.0 }, { n: '2인', sub: '1.6 m', w: 1.6 }, { n: '3인', sub: '2.1 m', w: 2.1 }, { n: '4인', sub: '2.8 m', w: 2.8 }]] },
    bed:     { name: '침대',    w: 1.5,  d: 2.1,  h: 0.95, at: [9, 9], def: [2],
               sizes: [[{ n: '싱글', sub: '1.0 × 2.0 m', w: 1.0 }, { n: '슈퍼싱글', sub: '1.1 × 2.0 m', w: 1.1 }, { n: '퀸', sub: '1.5 × 2.0 m', w: 1.5 }, { n: '킹', sub: '1.6 × 2.0 m', w: 1.6 }, { n: '라지킹', sub: '1.8 × 2.0 m', w: 1.8 }]] },
    table:   { name: '식탁',    w: 1.4,  d: 0.8,  h: 0.74, at: [0.2, 0.3], def: [1],
               sizes: [[{ n: '2인', sub: '0.8 × 0.8 m', w: 0.8, d: 0.8 }, { n: '4인', sub: '1.4 × 0.8 m', w: 1.4, d: 0.8 }, { n: '6인', sub: '1.8 × 0.9 m', w: 1.8, d: 0.9 }, { n: '8인', sub: '2.2 × 1.0 m', w: 2.2, d: 1.0 }]] },
    chair:   { name: '의자',    w: 0.45, d: 0.5,  h: 0.85, at: [0.2, 1.1], def: [0],
               sizes: [[{ n: '식탁 의자', sub: '높이 0.85 m', w: 0.45, d: 0.5, h: 0.85 }, { n: '사무 의자', sub: '높이 1.15 m', w: 0.6, d: 0.6, h: 1.15 }]] },
    desk:    { name: '책상',    w: 1.2,  d: 0.6,  h: 0.72, at: [9, 0.7], def: [1],
               sizes: [[{ n: '폭 1.0 m', w: 1.0, d: 0.6 }, { n: '폭 1.2 m', w: 1.2, d: 0.6 }, { n: '폭 1.4 m', w: 1.4, d: 0.7 }, { n: '폭 1.6 m', w: 1.6, d: 0.8 }, { n: '폭 1.8 m', w: 1.8, d: 0.8 }]] },
    cab:     { name: '수납장',  w: 1.2,  d: 0.45, h: 0.85, at: [9, -0.8], def: [1, 1],
               sizes: [[{ n: '폭 0.8 m', w: 0.8 }, { n: '폭 1.2 m', w: 1.2 }, { n: '폭 1.6 m', w: 1.6 }, { n: '폭 2.0 m', w: 2.0 }],
                       [{ n: '높이 0.45 m', h: 0.45 }, { n: '높이 0.85 m', h: 0.85 }, { n: '높이 1.2 m', h: 1.2 }]] },
    display: { name: '장식장',  w: 0.9,  d: 0.4,  h: 1.8,  at: [-9, 1.3], def: [1, 1],
               sizes: [[{ n: '폭 0.6 m', w: 0.6 }, { n: '폭 0.9 m', w: 0.9 }, { n: '폭 1.2 m', w: 1.2 }, { n: '폭 1.6 m', w: 1.6 }],
                       [{ n: '높이 1.2 m', h: 1.2 }, { n: '높이 1.8 m', h: 1.8 }, { n: '높이 2.1 m', h: 2.1 }]] },
    sink:    { name: '싱크대',  w: 2.4,  d: 0.6,  h: 0.85, at: [0, -9], def: [2, 1], win: true,      // 344번: 아래장(높이 = 상판 높이) · 위장은 둘째 줄. win: 처음에 고른 창 밑에 놓임
               sizes: [[{ n: '길이 1.2 m', w: 1.2 }, { n: '길이 1.8 m', w: 1.8 }, { n: '길이 2.4 m', w: 2.4 }, { n: '길이 3.0 m', w: 3.0 }],
                       [{ n: '위장 없음' }, { n: '위장 있음' }]] },
    aircon:  { name: '에어컨',  w: 0.34, d: 0.24, h: 1.84, at: [9, -9] },      // 498번: 요즘 슬림 스탠드 비율
    // 352번(결정 #562 · 화면 확인 #50 시안): 새 종류 — 모양 · 규격은 SHAPES(모양마다 규격). w · d · h는 첫 모양의 첫 규격. front: 처음 놓을 때 그 가구 앞에 · on: 처음 놓을 때 그 가구 자리에
    ctable:  { name: '소파 테이블', w: 1.05, d: 0.7, h: 0.435, at: [0, 0], front: 'sofa' },
    tv:      { name: 'TV',      w: 1.446, d: 0.03, h: 0.829, at: [-9, 0], on: 'cab' },
    purifier: { name: '공기청정기', w: 0.377, d: 0.377, h: 1.1, at: [9, 9], round: true },
    fridge:  { name: '냉장고',  w: 0.913, d: 0.697, h: 1.855, at: [-9, -9] },
    styler:  { name: '의류관리기', w: 0.445, d: 0.59, h: 1.9, at: [9, 0] },
    stand:   { name: '스탠드',  w: 0.24, d: 0.24, h: 1.78, at: [-9, 9], round: true }
  };
  var TYPE_ORDER = ['sofa', 'ctable', 'bed', 'table', 'chair', 'desk', 'cab', 'display', 'sink', 'aircon', 'tv', 'purifier', 'fridge', 'styler', 'stand'];
  // 363번(AI 할 일 #191): 가구 칸 — 위에 묶음 넷, 아래에 그 묶음 가구만(두 줄). 가구가 늘면 묶음 안에 넣거나 묶음을 하나 더(칸 높이는 그대로). 한 가구는 한 묶음에만 — 상담 때 '어느 방에 있는 물건인가'로 찾게
  //  냉장고는 가전이지만 주방(싱크대 · 식탁 곁에 놓으므로) · 의자는 식탁 의자라 주방 · 책상 · 수납장은 침실(방)
  var FURG = [['거실', ['sofa', 'ctable', 'display', 'stand']], ['침실', ['bed', 'desk', 'cab']], ['주방', ['table', 'chair', 'sink', 'fridge']], ['가전', ['tv', 'aircon', 'purifier', 'styler']]];
  var FGRP = null;      // 고른 묶음(열 때마다 비움 — 처음은 공간 종류로)
  function fgrpNow() { if (FGRP != null) return FGRP; var t = A.type; return t === '주방' ? 2 : ['안방', '작은방', '아이방', '서재', '드레스룸'].indexOf(t) >= 0 ? 1 : 0; }      // 344번: 싱크대 · 352번: 가구 9 다음 가전 6
  var BG = '#f7f5f1', INK = 0x2a2723, MODEL = '#ddd6ca';
  var ZS = 0.05, ZD = 0.125, ZB = 0.03;      // 창 벽에서 속커튼 · 겉커튼 · 블라인드까지의 거리
  // ───── 순서와 질문 ─────
  // 묻기는 손님에게(높임 질문 · 손님 말투 답), 재기는 사장님 손(짧은 이름). 묻기의 질문 · 답은 현행 앱 문장 그대로(결정 #402) — concierge.js 2-Base-Block · 2-Base-Privacy · 0.5-House-Taste · 0.6-House-Tex · 2-Base-SheerFeel · 2-Base-BlindKind
  // 차례(공간마다): 빛 → 시선 → 느낌 → (겉지가 걸리면) 겉지 질감 → (속지가 걸리면) 속지 질감 → (블라인드면) 블라인드 종류. 질감은 집에 한 번(시안 값 — 사장님 판단 기다림), 느낌 · 블라인드 종류는 공간마다(결정 #403)
  // 구성은 묻지 않는다(결정 #397) — 폰에서 들어온 값이 먼저, 없으면 묻기 답으로 권하는 구성. 바꾸는 곳은 고르기 장 머리
  var STEPS = ['measure', 'cur'];      // 258번: 질문(묻기)은 앱의 질문 화면이 맡는다 — 입체 방은 측정 · 선택만
  var Q = { ask: [], measure: ['room', 'win', 'box', 'dir', 'view', 'color', 'fur'] };
  var SPACE_TYPES = ['거실', '안방', '작은방', '아이방', '서재', '주방', '베란다', '알파룸', '드레스룸'];
  var KINDS = [['double', '이중 커튼'], ['drape', '겉커튼만'], ['sheer', '속커튼만'], ['blind', '블라인드']];
  var OPT = {      // [값, 누르는 말, 들은 말(명사형)]
    box: [['y', '있음', '있음'], ['n', '없음', '없음']],
    dir: [['동', '동'], ['서', '서'], ['남', '남'], ['북', '북']],
    light: [['ok', '들어와도 괜찮아요', '들어와도 괜찮음'], ['soft', '적당히 가려 주세요', '적당히 가림'], ['dark', '완전히 어둡게요', '완전히 어둡게']],
    gaze: [['ok', '괜찮아요', '괜찮음'], ['some', '조금 신경 쓰여요', '조금 신경 쓰임'], ['high', '많이 신경 쓰여요', '많이 신경 쓰임']],
    feel: [['blend', '넓어 보이게요', '넓어 보이게'], ['weight', '차분하게요', '차분하게'], ['point', '포인트 있게요', '포인트 있게']],
    dtex: [['smooth', '매끈한'], ['weave', '짜임이 보이는'], ['soft', '도톰한']],      // 318번: 보송한 → 도톰한 (값 soft는 그대로)
    stex: [['smooth', '매끈한'], ['weave', '짜임이 보이는'], ['linen', '린넨'], ['any', '잘 모르겠어요']],
    bkind: [['combi', '콤비'], ['roll', '롤'], ['wood', '우드'], ['alu', '알루미늄'], ['any', '잘 모르겠어요']]
  };

  // ───── 지금 공간의 상태 (미터) ─────
  var R = { W: 4.2, D: 3.6, H: 2.4, T: 0.18 };      // T: 벽 두께 — 샷시가 들어앉을 만큼
  var WINS = [{ w: 2.4, sill: 0.1, top: 2.2, x: 0, wall: 0 }];      // 창들 — wall: 0 창 벽 · 1 오른쪽 벽 · 3 왼쪽 벽 / x: 그 벽 가운데에서 옆으로 떨어진 거리
  // 커튼박스는 벽마다 — 천장 속으로 파인 자리 (k: 0 없음 → 1 다 생김 · h: 파인 깊이 = 바닥에서 박스 안 천장까지 − 천장 높이 · d: 앞뒤 폭). 창이 있는 벽의 것만 쓰인다
  var BOXES = [0, 1, 2, 3].map(function () { return { on: false, k: 0, h: 0.12, d: 0.18, tk: 0, len: null, at: null }; }), NOBOX = { on: false, k: 0, h: 0, d: 0, len: null, at: null };      // len: 박스 길이 — null이면 벽 끝에서 벽 끝까지(대개 그렇다) · at: 박스 왼쪽 끝 자리(벽 가운데 기준) — null이면 그 벽 창들의 가운데. 방에서 박스를 끌어 옮긴다 (11-24 사장님: 신축 안방은 한쪽 벽에 붙은 박스가 흔하다 — 결정 #393)
  // 블라인드 종류(17판, 결정 #404) — 방이 종류마다 다르게 그려진다. band: 콤비의 줄무늬(막힌 띠 · 비치는 띠) / slat: 살 간격 / tape: 살을 잇는 띠의 폭 / strong: 살 선을 또렷이 / own: 윗상자가 살과 같은 색
  // cas: 윗상자 [높이, 앞뒤] · box: 커튼박스 안에 달 수 있는 박스 앞뒤 폭 (270번) — 앞뒤는 제품 자체, box는 작업 공간까지 생각한 폭. 둘 다 사장님 실측(11-25, 글 #570 · 결정 #400). 높이는 시안 값
  var BK = {
    combi: { n: '콤비', band: [0.075, 0.05], cas: [0.07, 0.09], box: 0.11 },
    roll:  { n: '롤', cas: [0.05, 0.055], box: 0.07 },
    wood:  { n: '우드', slat: 0.05, tape: 0.038, strong: true, own: true, cas: [0.05, 0.08], box: 0.10 },
    alu:   { n: '알루미늄', slat: 0.025, own: true, cas: [0.03, 0.05], box: 0.08 }
  }, BKO = ['combi', 'roll', 'wood', 'alu'];
  // 살(18판) — w: 살 폭(살 간격의 배수, 닫히면 조금씩 겹친다) · th: 두께 · st: 걷어 올려 쌓일 때 한 장의 높이 · rail: 밑단 막대 높이 · back: 뒤 테두리 선 · ends: 살 끝 선. 모두 시안 값
  var SLAT = { wood: { w: 1.1, th: 0.003, st: 0.004, rail: 0.03, back: true, ends: true, soft: true, glow: [0.1, 0.035] }, alu: { w: 1.1, th: 0, st: 0.0012, rail: 0.02, back: false, ends: false, soft: false, glow: [0.12, 0.04] } };      // glow(19판): 살에 번지는 빛 [창 쪽 끝이 밝아지는 정도, 방 쪽 끝이 옅게 가라앉는 정도] · soft: 부드럽게 번지는지(우드) 또렷한 띠인지(알루미늄)
  // 콤비 띠 크기(19판, 결정 #405) — 실제로는 원단마다 막힌 띠(솔리드) · 비치는 띠(쉬어) 크기가 다르다. 책자 칩마다 제 값으로 그린다(아래 셋은 시안 예시 — 사장님 측정). 칩을 안 골랐으면 BK.combi.band
  var CBAND = [[0.1, 0.075], [0.05, 0.03], [0.125, 0.075]];
  var MTL = { pearl: [0.22, 0.30], hair: [0.28, 0.22] };      // 387번: 알루미늄 광택 보강 — 펄(넓고 은은한 진주빛) · 헤어라인(선명한 금속 반사)
  var PERF_OPEN = 0.23;      // 385번: 타공 — 지름 1 mm 구멍이 1 mm 간격으로 줄마다 어긋나게(벌집처럼) 뚫린 자리의 구멍 몫
  var SLCLOSE = 82 * Math.PI / 180, SLK = [0.93, 0.965, 0.9, 0.975], BACKK = 0.95;      // 434번: 닫힌 살의 기울기 82°(아래로 닫힘 햇빛 샘 완화) · 밝기 · 콤비 뒤 겹의 밝기
  var SLITS = { slat: [[0, '아래로 닫힘'], [0.5, '아래로 반쯤'], [1, '열림'], [1.5, '위로 반쯤'], [2, '위로 닫힘']], band: [[0, '닫힘'], [1, '열림']] };      // 빛 조절 줄 — 살은 셋, 콤비는 둘(겹치지 않음 · 겹침)
  var HEM = 0.10, HEMK = 0.972;      // 밑단 시접 10 cm (11-25 사장님) · 접힌 자리(두 겹)의 밝기
  function bkNow() { return BK[A.bkind] ? A.bkind : 'combi'; }      // 아직 못 고른 공간('잘 모르겠어요')은 콤비가 걸린 채로 열린다(시안 값) — 장의 종류 줄에서 넷을 걸어 보며 고른다
  function boxSeg(i) {      // 커튼박스가 벽을 따라 차지하는 자리 [a, b] — 길이를 따로 쟀으면 그 벽 창들의 가운데에 놓는다(벽 안으로)
    var L = wlen(i), b = BOXES[i], n = b.len;
    if (n == null || n >= L - 0.005) return { a: -L / 2, b: L / 2, full: true };
    var lo = Infinity, hi = -Infinity; WINS.forEach(function (w) { if (w.wall === i) { lo = Math.min(lo, w.x - w.w / 2); hi = Math.max(hi, w.x + w.w / 2); } });
    var c = lo < hi ? (lo + hi) / 2 : 0, a = clamp(b.at != null ? b.at : c - n / 2, -L / 2, L / 2 - n);
    return { a: a, b: a + n, full: false, auto: c - n / 2 };
  }
  function bx(i) { return WINS.some(function (w) { return w.wall === i; }) ? BOXES[i] : NOBOX; }
  // open: 0 다 침 → 1 다 걷음 · pleat: wave 일반 주름 / nabi 나비주름
  // sz: 커튼 한 벌마다의 크기(묶음 열쇠 → { w 가로 · full 벽 전체 · top 다는 높이 · bot 아랫단 · pok 폭수 }) · bl: 블라인드 한 장마다({ w 가로 · bot 아랫단 })
  // 손대기 전에는 비어 있고 창을 보고 권하는 크기가 걸린다. 손댄 값은 창과 따로 남아 그 커튼 · 블라인드의 크기가 된다 (11-24 사장님) — 1 cm 단위
  // sl: 속커튼 비침 단계(0 많이 비침 … 3 중지) · sf: 속커튼 원단(결:번호) · open0: 속커튼을 볼 때 걷어 둔 겉커튼을 되돌릴 자리
  var C = { open: 0.55, pleat: 'wave', spleat: 'nabi' /* 373번: 속지 주름(nabi 나비 · wave 일반) */, openDir: 'both' /* 396번: 양쪽(both) / 한 장 왼쪽(left) / 한 장 오른쪽(right) */, bat: null, join: false, sz: {}, bl: {}, sl: null, sf: null, open0: null, slit: 0, lead: false, sopen: 0, dlead: false, tape: false, slat35: false /* 415번: 우드 35mm 슬랫 */, wround: false /* 415번: 우드 라운드 제작 */, lamp: 'cool', lt: null, nl: false, nla: 9, nlg: 1, nly: 0 /* 378번 · 383번 */, nlc: 'neutral' /* 빛 장부 밤(결정 #712 ④): 가로등 빛 색 warm 주황 · neutral 주백(기본) · cool 하양 — 옛 저장(칸 없음)은 주백 */, scn: 'apt', flr: null, side: null /* 386번: 앞쪽(a)·반대편(b) 수동 지정 */, scnHand: false, nlaHand: false, sash: '#FBFAF7', sashHand: false /* 384번: 창밖 · 층수 · 창틀 색 · 손대기 여부 */, mold: true, moldHand: false /* 408번(결정 #670): 천장·커튼박스 슬림 평몰딩 켜고 끄기 */, rail: true, railHand: false /* 410번(결정 #670): 창밖 3D 발코니 난간 켜고 끄기 */, ver: null /* 베란다(결정 대기 #84 ②): null 폰 실측 따름(옛 저장 · 기본) · true 이 공간만 있음 · false 이 공간만 없음 */, verh: null /* 바깥 샷시 꼴(결정 #770): null 폰 실측 따름(옛 저장 · 기본 — 폰에 꼴 칸이 없으면 전창) · false 이 공간만 전창 · true 이 공간만 반창 */ };      // 366번: nl 바깥 밤빛(가로등 · 맞은편 동 불빛)을 켠 공간 — 처음은 꺼짐(결정 #569)      // slit(18판): 블라인드 빛 조절 0 닫힘 → 1 열림(우드 · 알루미늄은 살 기울기, 콤비는 두 겹의 겹침) · lead: 속지 밑단이 리드밴드인지(아니면 시접)
  // 19판 — sopen: 속지를 걷은 정도(0 다 침 → 1 다 걷음, 겉지의 open과 따로) · dlead: 겉지 밑단이 리드밴드인지 · tape: 우드의 살 사이가 리본밴드인지(아니면 실) · DHEMV: 지금 그려진 겉지 시접
  var SLV = 0, SLID = 0, HEMV = 1, DHEMV = 1, HEMID = 0;      // SLV: 지금 그려진 빛 조절 값 — C.slit으로 부드럽게 옮겨 간다 · HEMV: 지금 그려진 속지 시접(1 시접 10 cm → 0 없음 · 리드밴드)      // bat: 블라인드 다는 자리 — 커튼박스가 있으면 박스 안이 먼저, 'win'이면 창틀
  // 들은 말 — room · win · fur: 적었는지 / box: 'y' · 'n' / dir: ['남', '동'] / kind: double · drape · sheer · blind / pref: 'rec'이면 구성을 정하지 않고 권하는 것을 받는다
  var A = { type: null, room: false, win: false, box: null, dir: null, view: null, fur: false, light: null, gaze: null, kind: null, pref: null, feel: null, bkind: null, asked: false };      // bkind: 블라인드 종류 · asked: 이 공간의 묻기를 한 번 마쳤는지
  var SASH_MEAS = null;      // 384번: 측색기 · 폰 실측에서 잰 샷시 색({ hex, name })
  var PEER = { id: null, name: '', peers: [] };      // 386번: 같은 집 방 목록(주 향 · 4베이 가로 이동 계산)
  var HOUSE = { dtex: null, dtexAt: null, stex: null, stexAt: null };      // 집에 한 번 묻는 것 — 겉지 질감 · 속지 질감(At: 물은 공간)
  // part: 고르기에서 지금 고르는 것(drape 겉커튼 · sheer 속커튼) · cmp: 속커튼 비침 넷을 나란히 견주는 중 · dtex: 겉커튼 결 줄 · stex: 속커튼 느낌 줄
  var S = { step: 'measure', q: null, wall: null, floor: null, items: [], seq: 0, cand: null, candName: null, fabric: null, settled: false, sel: null, view: 'top', eyeh: 1 /* 388번: 눈높이 3단(0 앉음 · 1 중간 · 2 서 있음) */, hideFur: false, lock: false /* 391번: 창문 · 가구 잠금 */, night: false, wsel: 0, csel: 0, part: 'drape', cmp: true, dtex: null, stex: null, fv: null, kopen: false };      // kopen: 장 머리의 '구성 바꾸기'가 펼쳐져 있는지      // fv: 열려 있는 원단 화면({ kind 겉지 · 속지, view sheet 비침 네 폭 · open 원단 사진, lv 비침 단계, i 보는 원단 })      // wsel: 고른 창(블라인드면 고른 블라인드) · csel: 고른 커튼 한 벌
  var EYE_H = [{ k: 'sit', n: '앉음', y: 1.08 }, { k: 'mid', n: '중간', y: 1.30 }, { k: 'stand', n: '서 있음', y: 1.58 }];      // 388번(결정 #630): 눈높이 높이 3단
  // 393번: 눈높이 3단 픽토그램(왼쪽 점 3개 제거 — 0 의자에 앉은 사람 · 1 중간 기호 '—' · 2 서 있는 사람)
  var EYE_I = [
    '<circle cx="10.2" cy="5.5" r="2" fill="currentColor" stroke="none"/><path d="M9.6 8.8l.4 5.4h5.4l1.2 4.8" stroke-width="2.5"/><path d="M9.8 10.6l3.4 1.6" stroke-width="1.9"/><path d="M6.2 10.4v6.2h7.6M6.8 16.6v3.2M13.2 16.6v3.2" stroke-width="1.4"/>',
    '<rect x="5" y="10.8" width="14" height="2.4" rx="1.2" fill="currentColor" stroke="none"/>',
    '<circle cx="12" cy="4.6" r="2.1" fill="currentColor" stroke="none"/><path d="M7.8 9.4C7.8 8.3 8.7 7.4 9.8 7.4H14.2C15.3 7.4 16.2 8.3 16.2 9.4V13.6A0.8 0.8 0 0 1 14.6 13.6V10.2H14.2V19.6A0.95 0.95 0 0 1 12.3 19.6V14.6H11.7V19.6A0.95 0.95 0 0 1 9.8 19.6V10.2H9.4V13.6A0.8 0.8 0 0 1 7.8 13.6Z" fill="currentColor" stroke="none"/>'
  ];
  var LOCK_GRIPS = { rw: 1, rd: 1, wl: 1, wr: 1, wt: 1, wb: 1, fh: 1, bx: 1 }, LOCK_CHIPS = { type: 1, shape: 1, size: 1, turn: 1 }, LOCK_T = 0;      // 391번: 잠금 시 막는 구조 손잡이 · 가구 편집 칩
  function canEdit(what) {      // 417번: 단계별 자동 잠금 · '다 만들었습니다'(ENDV) 잠금
    if (S.lock) return false;
    if (BLD && ENDV) return false;
    if (S.step === 'cur') return what === 'cur' || what === 'box';
    if (S.step !== 'measure') return false;
    if (S.q == null) return true;
    if (S.q === 'room') return what === 'room';
    if (S.q === 'win') return what === 'win';
    if (S.q === 'box') return what === 'box';
    if (S.q === 'fur') return what === 'fur';
    return false;
  }
  var NOTE_T = 0, NOTE_H = 0;      // 407·417번: 짧은 안내 + 가구 빼기 되돌리기
  var V = { t: 0, az: 0.62, el: 0.6, yaw: 0, rad: 0, h: 0, hy: 0, c: 0, cy: 0, s: 0, ed: 1, ey: 1.30 };          // t: 0 위에서 내려다봄 → 1 눈높이 · h: 0 → 1 밑단 보기 · hy: 밑단 둘레로 돈 각 · c: 0 → 1 모서리 보기(415번) · cy: 모서리 둘레로 돈 각 · s: 0 → 1 속커튼 볼 때 창 앞으로 다가감 · ed: 383번 앞뒤 거리 · ey: 388번 눈높이(m)
  var EDMIN = 0.55, EDMAX = 1.85, EYHID = 0;
  var RISE = { k: 0 }, GLS = { k: 0 };                            // 벽이 서는 정도 · 창이 뚫리는 정도
  var FL = { w: 1, d: 1 }, SUNK = { k: 1 }, BUILD = false, BLD = false, BLDC = false, ENDV = false;      // 267번: ENDV 다 지어 눈높이로 내려온 때(한 번 더 '다음'이면 닫고 질문으로) · 263번: FL 바닥이 가로 · 세로로 펴진 정도(점 → 선 → 바닥) · SUNK 창으로 드는 빛(방향을 확인하면 0 → 1) · BUILD 공간 크기를 짓는 중 · BLD 공간 추가에서 짓기(build) · BLDC 폰에서 벽 · 바닥 색을 둘 다 잼
  var BMS = 0;      // 263번: 짓기에서 움직임 한 번 900 ms(0.6 ~ 1초, 결정 #410) — 0이면 예전 빠르기
  var SHARES = {}, ZONE = 0, sharesDirty = true, UNDO = [], UB = 0, STGK = '';      // 361번: UB = 지금 단계(측정 · 겉커튼 · 속커튼)에 이번에 들어올 때의 되돌리기 수 · STGK = 그 단계 — 뒤로는 UB 위의 것만 되돌린다
  // 공간들 — 폰에서 재 온 공간이 공간 화면에 미리 떠 있다(아직 안 한 모양). 공간 추가는 폰에서 안 잰 공간에만. LIVE: 지금 편집기에 열린 공간(공간 화면이면 -1)
  var SI = 0, LIVE = -1, DEF = null;      // 258번: 공간 화면은 앱의 것 — 여기서는 열린 공간 하나(LIVE 0 = 열림)
  var P = null;                                                   // 이 공간에 폰에서 재 온 값 — 아직 확인하지 않은 물음에 미리 깔린다
  function pre(k) { if (!P || answered(k)) return false; return k === 'color' ? P.wall != null && P.floor != null : k === 'fur' ? false : P[k] != null; }

  // ───── 크기가 바뀔 때 — 뚝 바뀌지 않고 부드럽게 옮겨 간다 ─────
  var GT = null, glideId = 0;      // GT: 옮겨 가는 중이면 닿을 크기
  var WMIN = 0.2;      // 창은 가로 · 세로 20 cm부터 — 주방 창(90 × 60)처럼 작은 창도 있다 (11-24 사장님)
  var POKFAB = null, POKH = null, POKPLEAT = null, POKQ = 0, POKQK = null;      // 451번(AI 할 일 #312 4번): 견적 주름 배수('1.5' · '2.0' …) · 견적 폭수와 그 묶음 열쇠 — 크기 칸이 비어도(처음 자리로 · 창 수 바뀜) 견적 폭수로 그림      // 결정 #694: 폭 수를 셀 원단(견적 셈 갈래 · 폭)과 품목 높이(cm) — 앱이 열 때마다 넘김
  var RMAX = [15, 12, 6], POKMAX = 30;      // 큰 거실은 가로 6 ~ 10 m를 넘기도 한다 (11-24 사장님) · 272번: 셋째는 천장 높이 — 층고 높은 공간 4 · 6 m도 그대로(결정 #416, 전엔 3.0 m에서 잘림)
  var D0 = 11;      // [가로, 세로, 높이, 벽 넷의 커튼박스(깊이 · 앞뒤 폭), 창마다 넷…]
  function dims() { var a = [R.W, R.D, R.H]; BOXES.forEach(function (b) { a.push(b.h, b.d); }); WINS.forEach(function (w) { a.push(w.w, w.sill, w.top, w.x); }); return a; }
  function setDims(a) { R.W = a[0]; R.D = a[1]; R.H = a[2]; BOXES.forEach(function (b, i) { b.h = a[3 + i * 2]; b.d = a[4 + i * 2]; }); WINS.forEach(function (w, i) { var o = D0 + i * 4; if (a.length < o + 4) return; w.w = a[o]; w.sill = a[o + 1]; w.top = a[o + 2]; w.x = a[o + 3]; }); }
  function winsNow() { var g = GT; return WINS.map(function (w, i) { var o = D0 + i * 4; return g && g.length >= o + 4 ? { w: g[o], sill: g[o + 1], top: g[o + 2], x: g[o + 3], wall: w.wall, n: w.n || null, pi: w.pi } : { w: w.w, sill: w.sill, top: w.top, x: w.x, wall: w.wall, n: w.n || null, pi: w.pi }; }); }      // 299번: pi = 폰 실측의 몇째 창(0부터 · 여기서 더한 창은 null · 모르는 옛 방은 없음) — 저장 · 되돌리기에도 따라감

  function surf(k) { return S[k] != null ? SURFS[k][S[k]] : null; }
  function surfHex(k) { var s = surf(k); return s ? s.hex : null; }
  function roomReady() { return S.wall != null && S.floor != null; }
  // 구성 권하기 — 견적 앱과 같은 규칙: 베란다 · 서재 · 알파룸 · 주방은 블라인드 / 빛 "들어와도" + 시선 "괜찮아요"는 속커튼만 / 그 밖은 이중 커튼
  function recKind() {
    if (['베란다', '서재', '알파룸', '주방'].indexOf(A.type) >= 0) return 'blind';
    if (A.light === 'ok' && A.gaze === 'ok') return 'sheer';
    return 'double';
  }
  function kindNow() { return A.kind || recKind(); }      // 258번: 앱의 품목 구성이 먼저, 없으면 권하는 구성      // 폰에서 들어온(또는 방에서 바꾼) 구성이 먼저 — 못 들은 공간은 묻기가 끝나면 권하는 구성이 걸린다
  function recLevel() { return A.gaze === 'high' ? 2 : A.gaze === 'ok' ? 0 : 1; }      // 속지 비침 — 고르기 전에 걸어 두는 단계. 현행 앱과 같다: 괜찮아요 = 많이 비침 · 조금 = 은은한 비침 · 많이 = 낮 가림
  function lvNow() { return C.sl != null ? C.sl : recLevel(); }
  function answered(k) {
    if (k === 'color') return S.wall != null && S.floor != null;
    if (k === 'room' || k === 'win' || k === 'fur') return !!A[k];
    if (k === 'dtex' || k === 'stex') return HOUSE[k] != null;      // 질감은 집에 한 번
    return A[k] != null;
  }
  function kindAsk() { return A.kind || (A.type && A.light && A.gaze ? recKind() : null); }      // 묻는 동안의 구성 — 못 들은 공간은 빛 · 시선을 듣고 나면 권하는 구성으로
  function skip(k) {      // 이 공간에서 묻지 않는 것 — 구성에 맞는 물음만. 질감은 집에서 처음 그 겹이 걸리는 공간에서 한 번(물은 공간으로 돌아오면 다시 보인다)
    var kd = kindAsk(), dr = kd === 'double' || kd === 'drape', sh = kd === 'double' || kd === 'sheer';
    if (k === 'feel') return kd === 'sheer';
    if (k === 'dtex') return !dr || (HOUSE.dtex != null && HOUSE.dtexAt !== SI);
    if (k === 'stex') return !sh || (HOUSE.stex != null && HOUSE.stexAt !== SI);
    if (k === 'bkind') return kd !== 'blind';
    if (k === 'color' && BLD && !BLDC) return true;      // 263번: 폰 색이 없거나 한쪽만이면 입체 방에서 묻지 않음 — 앱의 색 단계(사진으로 재기 · '○○과 같아요')가 잰다
    return false;
  }
  function askList() { return []; }
  function firstOpen(step) { if (step === 'ask' && A.asked) return null; var l = Q[step] || []; for (var i = 0; i < l.length; i++) if (!skip(l[i]) && !answered(l[i])) return l[i]; return null; }      // 묻기를 한 번 마친 공간은 방에서 구성을 바꿔도 묻기가 막지 않는다
  function stepOf(k) { return Q.measure.indexOf(k) >= 0 ? 'measure' : 'ask'; }
  function canStep(st) {
    if (st === 'ask') return true;
    var asked = !firstOpen('ask');
    if (st === 'measure') return asked;
    return asked && !firstOpen('measure') && kindNow() != null;
  }
  function cmpOn() { return false; }      // 16판: 방 안에서 비침 넷을 견주지 않는다 — 견주기는 현행 앱의 네 폭 화면에서, 방에는 고른 단계 하나만 걸린다(아래 견주기 코드는 남겨 둠)
  // ───── 그리는 재료 (403번: scene 및 물리 조명 리그는 위 PBR_OPT가 구성) ─────
  // ───── 360번(결정 #567): 햇빛 — 해 쪽에서 방을 한 번 더 그려(해 지도) 해가 닿는 자리를 센다. 바탕 색은 그대로 두고, 해가 닿는 바닥 · 벽 · 가구에만 햇빛을 더한다 ─────
  //  해 지도 둘: SUN.D 빛을 막는 것(벽 · 천장 · 샷시 · 레일 · 가구 · 블라인드 날개)까지의 거리 / SUN.T 천을 지나는 빛(빨강 = 곧바로 지나는 몫 — 틈은 1, 천은 0 · 초록 = 지나는 빛 모두 — 초록 − 빨강이 천이 퍼뜨린 몫)
  //  해 지도는 방 · 커튼 · 블라인드 · 가구가 바뀔 때만 다시 그린다(SUN.dirty — 눈을 돌릴 때는 안 그림). 멈춘 그림 · 밤 · 흐린 날 · WebGL2가 아닌 기기는 끔(옛 바닥 빛 그대로)
  // 378번(결정 #617 · AI 할 일 #197): 해의 자리를 서울(북위 37.5°)의 실제 해로 계산한다 — 해는 시간 · 계절이 정하고, 향은 그 해가 창에 몇 도로 드는지만 정한다(360번 SUNP · 364번 SUNT 손으로 잡은 표를 갈음)
  //  창에 드는 해 = [옆으로 기운 각(°, + = 창을 볼 때 왼쪽에서 와 오른쪽으로), 높이(°), 곧바로 드는 해(0 ~ 1)]. 해가 창 뒤로 돌아갔거나 지평선 아래면 곧바로 드는 해 0(창은 밝고 빛줄기만 없음)
  //  380번(결정 #619): 해는 달(1 ~ 12월 — 그 달 15일) · 시계 시간(30분씩)이 정한다. 서울 경도(127°)와 그날의 균시차로 시계 시간을 태양시로 바꾼다(해가 가장 높은 때는 낮 12시 반쯤)
  //  MOD: 달마다 15일이 한 해의 몇째 날인지 · WAZ: 창이 보는 방위(남 0, 서 +90)
  var MOD = [15, 46, 74, 105, 135, 166, 196, 227, 258, 288, 319, 349], WAZ = { '남': 0, '서': 90, '북': 180, '동': -90 };
  function moNow() { return LT.mo != null ? LT.mo : new Date().getMonth() + 1; }      // 달 — 고른 적 없으면 상담하는 달
  function moDraw() { return LT.mov != null ? LT.mov : moNow(); }      // 390번: 흐름 중 지금 그려지는 달(실수)
  function hrDraw() { return LT.hrv != null ? LT.hrv : tmNow(); }      // 390번: 흐름 중 지금 그려지는 시간(실수 0 ~ 24)
  function hrSpan(m) { var d = sunDay(m); return [Math.ceil((12 - d[2] + d[1]) * 2) / 2, Math.floor((12 + d[2] + d[1]) * 2) / 2]; }      // 그 달 해 뜬 뒤 첫 30분 ~ 해 지기 전 마지막 30분
  var SUNTC = [[1, 0.97, 0.93], [1, 0.995, 0.99], [1, 0.95, 0.89], [1, 0.74, 0.52]];      // 434번: 낮 자연광 그대로(한낮 중립 흰빛 · 노을만 따뜻하게 유지)
  var SUNT0 = { '남': 13.5, '서': 14, '동': 10.5, '북': 13.5 }, TMP = false;      // 416번: 기본 낮 시간을 중립 자연광 시간대로(12월 오후 4시 노을빛 기본 노출 방지)
  // 366번(결정 #569 · #570): 바깥 밤빛 — 밤에 창밖 가로등 · 맞은편 동 불빛이 드는 공간만 켠다(위 도구 줄 가로등 단추). 해 대신 같은 해 지도(360번)로 커튼 틈 · 밑단 아래로 드는 빛을 그리고, 천을 지나 빛나는 것 · 옆 · 아래로 새는 빛(293번)도 같은 빛으로
  //  NLD: [옆으로 기운 각, 높이](°) — 맞은편 높이의 불빛이 조금 위에서 거의 곧게 · NLC: 차갑고 옅은 빛 · NLG: 바닥에 떨어지는 빛의 세기 · NLB: 천이 빛나는 · 새는 빛의 세기. 모두 시안 값
  var NLD = [8, 9], NLC = [0.72, 0.82, 1], NLG = 0.75, NLB = 0.3;
  var NLCS = { warm: [1, 0.69, 0.38], neutral: [1, 0.945, 0.871], cool: [0.957, 0.969, 1] };      // 빛 장부 밤(결정 #712 ④): 가로등 빛 색 셋 — 주황(나트륨 · 옛 가로등 약 2,000 K) · 주백(LED 가로등 4,000 K — 입체 방 빛 색 표 kelvinHex) · 하양(6,500 K 표). 옛 NLC(푸른 시안 값)는 안 씀 — 밤의 푸른 기운은 눈 단계 색 빠짐(light3d.js)이 줌
  // 378번(결정 #617): 가로등 높이 · 세기는 공간마다(C.nla · C.nlg). NLA: 높이 막대 범위(°) — 아래에서 20°(높은 층 · 등이 아래, 빛이 천장으로) ~ 위에서 25°(낮은 층 · 등이 위, 빛이 바닥으로), 처음 9°(366번 그대로)
  //  NLS: 세기 막대 범위(배) — 처음 1(366번 그대로). 가로등 높이 8 m · 거리 15 m쯤이면 1층은 위에서 20°쯤, 5층은 아래에서 18°쯤
  var NLA = [-20, 25], NLS = [0.3, 1.7], NLY = [-55, 55], NLP = false;      // 383번: NLY 좌우(°, − = 왼쪽에서 · + = 오른쪽에서) · NLP: 작은 창이 열렸는지
  // 420·423번(결정 #678 · #680 · #681): 창밖 4종 · 세트별 층수 범위/기억 · 창틀 색 · 몰딩 · 난간 제어 및 집 기본값 저장
  var SCNP = false, SCN_FLR = { apt: 12, villa: 3, mount: 9, city: 15 };
  function scnNow() { return scnParse(C.scn) || 'apt'; }
  function flrNow() { return flrNum(C.flr, scnNow()); }
  function sashHexNow() { return hexOk(C.sash) || '#FBFAF7'; }
  function moldOnNow() { return C.mold !== false; }      // 408번: 옛 저장 방도 기본 평몰딩 켜짐
  function railOnNow() { return C.rail !== false; }      // 410번: 옛 저장 방도 기본 창밖 3D 난간 켜짐
  function verD(w) {      // 베란다(결정 대기 #84 ②): 이 창 밖 베란다 깊이(m, 0 = 없음) — 폰 실측(창마다 '베란다 있음' · 폭, 비우면 1.5 m — 결정 #770)이 기본, 입체 방 단추(C.ver · 꼴은 C.verh)가 이 공간만 덮어씀
    if (C.ver === false) return 0;
    var d = w && typeof w.pi === 'number' ? +VERP[w.pi] || 0 : 0;
    if (C.ver === true && !(d > 0)) { VERP.forEach(function (x) { if (+x > d) d = +x; }); if (!(d > 0)) d = 1.5; }      // 단추로 켜면: 이 창을 안 쟀으면 같은 공간에서 잰 가장 깊은 값, 그것도 없으면 1.5 m(결정 #770)
    return d;
  }
  function verOnNow() { return WINS.some(function (w) { return verD(w) > 0; }); } function verHalf(w) { return C.verh === true || C.verh === false ? C.verh : !!(w && typeof w.pi === 'number' && VERH[w.pi]); } function verHp(w) { var L = window.RedamLight && window.RedamLight.ver; return verHalf(w) ? (L && L.hh > 0 ? L.hh : 0.9) : (L && L.hp > 0 ? L.hp : 0.15); } function verPick() { return !verOnNow() ? '0' : WINS.some(function (w) { return verD(w) > 0 && !verHalf(w); }) ? 'f' : 'h'; } /* 바깥 샷시 꼴(결정 #770): 반창이면 허리 벽 0.9 m · 아니면 전창 턱 0.15 m(값은 장부 RedamLight.ver hh · hp) — 작은 창은 베란다 창이 모두 반창일 때만 [반창] */      // 베란다: 이 공간에 베란다 있는 창이 하나라도 있나(창밖 작은 창 단추 표시)
  var SASH_LINE_BASE = 0.16, SASH_LINE_LIGHT = false;
  var TMWH_H = 36, TM_PICK = { mo: 12, hr: 16, built: false }, TM_DRAG = null, DN_DRAG = null, DN_SKIP = 0;      // 390번: 휠 팝업 선택값 · 휠 마우스 드래그 · 달·해 스와이프 상태
  function tmNow() { return LT.hr != null ? LT.hr : ltDefHr(); }      // 390번: 00:00 ~ 23:30 전체 시계 시간
  var SUNG = 1.3;      // 425번: 옛 2패스 해 지도(SUN.D/SUN.T/sunPass/sunTwin) 및 LMPU/LMGL/LTSHGL 삭제 — 태양 방향(SUN.d)·세기·천장등 3D 기구만 유지
  var SUN = { ok: renderer.capabilities.isWebGL2 !== false, on: false, dirty: true, sig: '', d: new THREE.Vector3(0, -0.44, 0.9), c: [0, 0, 0], lit: [false, false, false, false] };
  // ───── 362번 · 389번 · 425번: 천장 조명 5종 + 커튼박스 간접등 3D 기구·발광체 ─────
  var LMCF = [{ fill: 0.34, main: 3.1 }, { fill: 0.34, main: 2.25, down: 0.85 }, { fill: 0.33, down: 0.92 }, { fill: 0.34, down: 0.78, cove: 0.55, bounce: 1.55 }, { fill: 0.33, line: 0.65, spot: 0.86 }];
  var LMCOVE_FILL = 0.14, LMCOVE_P = 1.28, LMG = 1, LMDROP = 0.12;
  function LNK(k) { return k >= 1.25 ? 1.44 : 1.57; }
  var LMP = { ok: SUN.ok, on: false, n: 0, sig: '', open: false, root: new THREE.Group(), glow: new THREE.MeshBasicMaterial({ color: 0xffffff }), coveGlow: new THREE.MeshBasicMaterial({ color: 0xffffff }), coveG: null, wellG: null, mainHaloG: null, mainHaloMat: null, wellHaloMat: null, coveHaloMat: null, body: null, fan: null, trim: null, dark: null, darkE: null, mainE: [], coveE: [], glows: [] };
  LMP.root.visible = false; scene.add(LMP.root);
  var CGAP = 0.022;
  var cam = new THREE.PerspectiveCamera(28, 1.6, 0.05, 6000);      // 420번: 바깥 무대 세트(하늘 4500m · 먼 산 3200m) 정합
  var idCam = new THREE.PerspectiveCamera(48.8, 1.6, 0.05, 60);      // 눈높이 넓이를 재는 눈
  var RTW = 192, RTH = 120, rt = null, buf = null, BOARD_ON = false;      // 502번(4층): 444번 숨긴 조각보용 RT·버퍼 지연 생성(평소 미할당)

  function flat(hex, o) { var m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); if (o) for (var k in o) m[k] = o[k]; return m; }
  // 425번: 건축 부자재 재질은 통합 재질 공장 PBR_OPT.arch(mat3d.js)에서 일괄 생성
  var lineMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.38, depthWrite: false });      // 421번: 투명 윤곽선 깊이 선점 방지
  var selMat = new THREE.LineBasicMaterial({ color: INK });
  var foldMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.12, depthWrite: false });      // 주름/이음
  var hemMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.14, depthWrite: false });        // 403번: 3D 실사 천 조화
  var pinMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.22, depthWrite: false });        // 나비주름 집은 자리
  var stitchMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.12, depthWrite: false });     // 밑단 시접 선
  var dimMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.45, depthWrite: false });
  var FURLINE = 0.4, furLineMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.42 * FURLINE, depthWrite: false }), furSeamMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.42 * FURLINE * 0.85, depthWrite: false }), furSelSeam = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.6, depthWrite: false }), furBareMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.42, depthWrite: false });
  var GSHTEX = (function () { var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.filter = 'blur(13px)'; g.fillStyle = '#fff'; g.beginPath(); if (g.roundRect) g.roundRect(26, 26, 76, 76, 18); else g.rect(26, 26, 76, 76); g.fill(); return new THREE.CanvasTexture(c); })();
  var GSHGEO = new THREE.PlaneGeometry(1, 1), GSHMATS = {};
  function gshMat(k) { var key = Math.round(k * 100); if (!GSHMATS[key]) { var m = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: GSHTEX, transparent: true, opacity: 0.24 * k, depthWrite: false });      /* 천 고침: 그늘 판은 바닥에 닿는 퍼진 빛을 가리기만(곱하기) — 빛을 안 받는 판(MeshBasic)이 INK 색(선형 0.023)이면 바닥이 그보다 어두운 불 끈 밤엔 노출 6배로 테이블 밑이 둥글게 밝아짐(근원 없음). 검정이면 바닥 × (1 − 판 세기)로 늘 어둡게만 */ m.userData.baseOp = 0.24 * k; GSHMATS[key] = m; } return GSHMATS[key]; }
  // 빛 장부 F(결정 #752 · 문서 #1109 ④): 가구 밑 판 = '퍼진 빛이 가려진 그늘' — 판은 바닥에 닿는 퍼진 빛만 깎음. 판 하나를 둘로: 늘 보이는 판(세기 × 퍼진 빛 몫 GSHF) + 햇빛 그림자 안에서만 보이는 판(세기 × (1 − GSHF), 그림자 안은 퍼진 빛뿐이라 합쳐 옛 세기)
  //  → 햇빛 자국 위에 걸친 판 둘레는 퍼진 빛 몫만큼만 어두워지고(전: 햇빛까지 24% 깎음), 해가 안 드는 방 · 밤은 GSHF 1이라 옛 판 그대로. GSHF는 room3d-light.js ltAll이 장부로 셈
  var GSHSH = {};
  function gshShMat(k) { var key = Math.round(k * 100); if (!GSHSH[key]) { var m = new THREE.ShadowMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }); m.userData.baseOp = 0.24 * k;      /* 천 고침: 같은 까닭으로 검정 */ m.onBeforeCompile = function (s) { s.uniforms.uGshTex = { value: GSHTEX }; s.vertexShader = 'varying vec2 vGshUv;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGshUv = position.xy + 0.5;'); s.fragmentShader = 'uniform sampler2D uGshTex;\nvarying vec2 vGshUv;\n' + s.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.a *= texture2D(uGshTex, vGshUv).g;\n#include <tonemapping_fragment>'); }; m.customProgramCacheKey = function () { return 'redamGshSh'; }; GSHSH[key] = m; } return GSHSH[key]; }
  function syncGtaoShadowAtten(a) { var gK = 1 - 0.72 * a, bK = 1 - 0.55 * a, kk, gf = R3E.GSHF != null ? R3E.GSHF : 1; for (kk in GSHMATS) if (GSHMATS[kk]) GSHMATS[kk].opacity = (GSHMATS[kk].userData.baseOp || 0.24) * gK * gf; for (kk in GSHSH) if (GSHSH[kk]) GSHSH[kk].opacity = GSHSH[kk].userData.baseOp * gK * (1 - gf); for (kk in LEGMATS) if (LEGMATS[kk]) LEGMATS[kk].opacity = gf; for (kk in LEGSH) if (LEGSH[kk]) LEGSH[kk].opacity = 1 - gf; /* 483번: 다리 끝 판 — 퍼진 빛 몫만(구석 그늘 감쇠 gK 없음) */ if (aoBoxMat.visible) { aoBoxMat.opacity *= bK; aoBoxMat.visible = aoBoxMat.opacity > 0.005; } }      // 427번: GTAO 페이드인 시 바닥·박스 가짜 그림자 이중 겹침 감쇠
  /* 483번: 다리 끝 접지 그늘 — 가구 밑 판(gshAt)은 몸통 밑 넓은 그늘이라 굵기 2~4 cm 다리 끝은 바닥에 떠 보였음(구석 그늘 GTAO도 화면 해상도라 못 잡음).
     물리 식: 반지름 a인 기둥 옆 바닥 점(기둥 가운데에서 r)이 받는 퍼진 빛 가운데 기둥이 가리는 몫 = 가린 방위각 몫 asin(a ÷ r) ÷ π(코사인 무게는 방위마다 같음) × 가린 높이각의 몫 sin²e(e = atan(h ÷ r), 다리 높이 h).
     다리에 붙은 곳 0.5 → r = 2a 0.17 → 4a 0.08 → 8a에서 0으로 잦아듦. 손으로 정한 세기 없음. 가구 밑 판처럼 검정 × 가림(바닥 × (1 − 가림)) — 늘 어둡게만(불 끈 밤 역전 없음).
     퍼진 빛 몫(GSHF)에만 걸고, 해 그림자 안은 그림자 판(ShadowMaterial)이 나머지 — gshAt과 같은 두 판 꼴. 구석 그늘(GTAO) 겹침 감쇠에는 넣지 않음(다리 끝은 GTAO가 못 잡는 크기) */
  var LEGR = 8, LEGTEX = {}, LEGMATS = {}, LEGSH = {};
  function legTex(hr) { var key = Math.max(1, Math.min(60, Math.round(hr))); if (LEGTEX[key]) return LEGTEX[key]; var N = 64, c = document.createElement('canvas'); c.width = c.height = N; var g = c.getContext('2d'), im = g.createImageData(N, N), x, y; for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var rr = Math.max(1, Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) / (N / 2) * LEGR), o = Math.asin(1 / rr) / Math.PI * key * key / (key * key + rr * rr) * (1 - Math.min(1, Math.max(0, (rr - 0.7 * LEGR) / (0.3 * LEGR)))), v = Math.round(255 * o), i = (y * N + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return (LEGTEX[key] = new THREE.CanvasTexture(c)); }      // 무늬 한 장 = 다리 굵기 단위(r ÷ a) 가림 몫, 다리 높이 ÷ 굵기(hr)마다 하나
  function legMat(hr) { var key = Math.max(1, Math.min(60, Math.round(hr))); if (!LEGMATS[key]) LEGMATS[key] = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: legTex(key), transparent: true, opacity: 1, depthWrite: false }); return LEGMATS[key]; }
  function legShMat(hr) { var key = Math.max(1, Math.min(60, Math.round(hr))); if (!LEGSH[key]) { var tx = legTex(key), m = new THREE.ShadowMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }); m.onBeforeCompile = function (s) { s.uniforms.uGshTex = { value: tx }; s.vertexShader = 'varying vec2 vGshUv;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGshUv = position.xy + 0.5;'); s.fragmentShader = 'uniform sampler2D uGshTex;\nvarying vec2 vGshUv;\n' + s.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.a *= texture2D(uGshTex, vGshUv).g;\n#include <tonemapping_fragment>'); }; m.customProgramCacheKey = function () { return 'redamGshLegSh' + key; }; LEGSH[key] = m; } return LEGSH[key]; }
  function gshLegAt(x, z, a, h) { var hr = h / Math.max(a, 0.002), m = new THREE.Mesh(GSHGEO, legMat(hr)); m.rotation.x = -Math.PI / 2; m.scale.set(2 * LEGR * a, 2 * LEGR * a, 1); m.position.set(x, 0.0025, z); m.renderOrder = 1; var ms = new THREE.Mesh(GSHGEO, legShMat(hr)); ms.receiveShadow = true; ms.renderOrder = 1; m.add(ms); return m; }      // 483번: 다리 끝(x, z) · 다리 반지름 a · 다리 높이 h(m)
  function gshAt(w, d, x, z, k) { var m = new THREE.Mesh(GSHGEO, gshMat(k)); m.rotation.x = -Math.PI / 2; m.scale.set(w * 1.1 + 0.1, d * 1.1 + 0.1, 1); m.position.set(x, 0.002, z); m.renderOrder = 1; var ms = new THREE.Mesh(GSHGEO, gshShMat(k)); ms.receiveShadow = true; ms.renderOrder = 1; m.add(ms); return m; }      // 빛 장부 F: 같은 자리 · 같은 모양의 그늘 진 자리 판(위 gshShMat)
  var modelMat = PBR_OPT.arch('model', MODEL);
  var wallMat = PBR_OPT.arch('wallBody', MODEL);
  // 412·425번: 커튼박스 안쪽 구석 그림자(aoBoxMat) 유지 · 416번에 꺼 둔 aoWallMat 완전 삭제
  var aoStripTex = (function () {
    var c = document.createElement('canvas'); c.width = 4; c.height = 64; var g = c.getContext('2d'), img = g.createImageData(4, 64), d = img.data, y, x, t, a, idx;
    for (y = 0; y < 64; y++) {
      t = 1 - y / 63; a = Math.round(Math.pow(1 - t, 2.3) * 255);
      for (x = 0; x < 4; x++) { idx = (y * 4 + x) * 4; d[idx] = 28; d[idx + 1] = 24; d[idx + 2] = 20; d[idx + 3] = a; }
    }
    g.putImageData(img, 0, 0); var tx = new THREE.CanvasTexture(c); tx.wrapS = THREE.ClampToEdgeWrapping; tx.wrapT = THREE.ClampToEdgeWrapping; return tx;
  })();
  var aoBoxMat = new THREE.MeshBasicMaterial({ map: aoStripTex, transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  var cordMat = PBR_OPT.arch('cord', '#C4BEB4');
  var idMats = {};
  function idMat(n, both) {      // 1 벽 · 2 바닥 · 3 커튼 · 4~ 가구
    var key = n + (both ? 'b' : '');
    if (!idMats[key]) idMats[key] = new THREE.MeshBasicMaterial({ color: new THREE.Color(n * 8 / 255, 0, 0), toneMapped: false, side: both ? THREE.DoubleSide : THREE.FrontSide });
    return idMats[key];
  }

  var hatchImg = (function () {      // 빗금 = 아직 모르는 색
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d');
    g.fillStyle = BG; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(42,39,35,0.26)'; g.lineWidth = 2.5; g.beginPath();
    g.moveTo(-4, 68); g.lineTo(68, -4); g.moveTo(-36, 36); g.lineTo(36, -36); g.moveTo(28, 100); g.lineTo(100, 28); g.stroke();
    return c;
  })();
  function hatchTex() { var t = new THREE.CanvasTexture(hatchImg); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); return t; }
  var glowTex = (function () {
    var c = document.createElement('canvas'); c.width = 128; c.height = 128; var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,250,236,1)'); gr.addColorStop(1, 'rgba(255,250,236,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'destination-in';
    var ge = g.createLinearGradient(0, 0, 128, 0); ge.addColorStop(0, 'rgba(0,0,0,0)'); ge.addColorStop(0.16, 'rgba(0,0,0,1)'); ge.addColorStop(0.84, 'rgba(0,0,0,1)'); ge.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ge; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })();
  // 창밖(18판) — 현행 앱이 비침 고르기에 쓰는 예시 사진 그대로(photos/scene/window_apt.jpg · 앱 256번 · 결정 #361)를 줄여 넣었다. 코드로 그린 그림은 17판까지
  // 408·420번: 유리 프레넬 실내 반사 + 창밖 3D 무대 세트(outside3d.js) 단일 공유 포털
  var NLGLASS = 0.22;
  var GLSU = { uGlRefl: { value: new THREE.Vector3(0.95, 0.93, 0.90) }, uGlReflK: { value: 0.14 } };      // 408·420번: 유리 프레넬 실내 반사 색·세기
  var OUT3D = null;

  // 403·425번: Paint를 통합 재질 공장(mat3d.js) 기반으로 생성(측정 전 빗금 · 벽지 PBR · 바닥 PBR 지원)
  function Paint(both, opts) {
    this.tex = hatchTex(); this.isWall = !!(opts && opts.wall); this.isCeil = !!(opts && opts.ceil);
    this.mat = PBR_OPT.createSurfaceMat(this.tex, { both: both, wall: this.isWall, ceil: this.isCeil });
    this.hex = null;
  }
  Paint.prototype.size = function (w, h, per) { per = per || 6; this.tex.repeat.set(w * per, h * per); this.W = w; this.H = h; this.fit(); };
  Paint.prototype.fit = function () {
    if (this.tx && this.rep && this.W) this.tx.repeat.set(this.W / this.rep[0], this.H / this.rep[1]);
    if (this.ntx && this.rep && this.W) this.ntx.repeat.set(this.W / this.rep[0], this.H / this.rep[1]);
    if (this.rtx && this.rep && this.W) this.rtx.repeat.set(this.W / this.rep[0], this.H / this.rep[1]);
  };
  Paint.prototype.dress = function (tx, rep, ntx, rtx, shared) {
    if (this.tx && this.tx !== tx && !this.shared) this.tx.dispose();
    if (this.ntx && this.ntx !== ntx && !this.shared) this.ntx.dispose();
    if (this.rtx && this.rtx !== rtx && !this.shared) this.rtx.dispose();
    this.tx = tx || null; this.ntx = ntx || null; this.rtx = rtx || null; this.rep = rep || null; this.shared = !!shared; this.fit();
    var m = this.mat; if (this.hex == null) return;
    m.emissiveIntensity = 0;
    if (this.tx) { m.map = this.tx; m.color.set('#ffffff'); } else { m.map = null; m.color.set(this.hex); }
    m.normalMap = this.ntx || null; m.normalScale.set(0.32, 0.32);
    m.roughnessMap = this.rtx || null; m.roughness = this.rtx ? 1.0 : (this.isCeil ? 0.94 : this.isWall ? 0.88 : 0.85);
    m.needsUpdate = true; invalidate();
  };
  Paint.prototype.set = function (hex, anim) {
    var m = this.mat;
    if (hex === this.hex) return;
    if (hex == null) {
      if (this.tx && !this.shared) this.tx.dispose(); if (this.ntx && !this.shared) this.ntx.dispose(); if (this.rtx && !this.shared) this.rtx.dispose();
      this.tx = this.ntx = this.rtx = null; this.shared = false;
      m.map = this.tex; m.normalMap = null; m.roughnessMap = null; m.roughness = 0.90; m.color.set('#ffffff'); m.emissiveIntensity = 0.0; m.needsUpdate = true; this.hex = null; invalidate(); return;
    }
    if (this.isWall) {
      this.hex = hex; var wp = PBR_OPT.getWallpaperPBR(hex);
      var cT = wp.map.clone(), nT = wp.normalMap.clone(); cT.needsUpdate = nT.needsUpdate = true;
      this.dress(cT, [0.145, 0.145], nT, null, false);
      m.envMapIntensity = this.isCeil ? 0.18 : 0.48; return;
    }
    m.emissiveIntensity = 0;
    if (this.tx) { this.hex = hex; return; }
    var from = this.hex == null ? new THREE.Color(BG) : m.color.clone(), to = new THREE.Color(hex);
    if (m.map) { m.map = null; m.normalMap = null; m.roughnessMap = null; m.needsUpdate = true; }
    this.hex = hex;
    if (!anim || CALM) { m.color.copy(to); invalidate(); return; }
    var self = this;
    tween(650, function (k) { if (self.hex === hex && !self.tx) m.color.copy(from).lerp(to, k); });
  };
  function tint(mat, hex, anim) {      // 빗금 없이 색만 바꾸는 면 (속커튼)
    if (mat.userData.hex === hex) return;
    var from = mat.color.clone(), to = new THREE.Color(hex); mat.userData.hex = hex;
    if (!anim || CALM) { mat.color.copy(to); invalidate(); return; }
    tween(650, function (k) { if (mat.userData.hex === hex) mat.color.copy(from).lerp(to, k); });
  }

  // ───── 움직임 ─────
  var tweens = [], raf = 0;
  function tween(dur, fn, done) { tweens.push({ t0: performance.now(), dur: CALM || QUICK ? 1 : dur, fn: fn, done: done }); invalidate(); }      // 260번: 멈춘 그림은 움직임 없이
  function invalidate() { if (!raf) raf = requestAnimationFrame(frame); }
  window.__weaveInvalidate = function () { SUN.dirty = true; invalidate(); };      // #280 · 결정 #705: 사진 결 그림을 다 받으면 다시 그림

  // ───── 방 짓기 ─────
  function mesh(mat, layer) { var m = new THREE.Mesh(new THREE.BufferGeometry(), mat); if (layer) m.layers.set(layer); return m; }
  function lines(mat) { return new THREE.LineSegments(new THREE.BufferGeometry(), mat || lineMat); }
  function setGeo(m, g) { m.geometry.dispose(); m.geometry = g; }
  function setEdges(l, g) { l.geometry.dispose(); l.geometry = new THREE.EdgesGeometry(g); }
  function setLines(l, pts) {      // 503번(4층): 같은 길이의 선 배열은 기존 VBO 버퍼 제자리 재사용, 빈 배열 중복 폐기 생략
    var n = pts ? pts.length : 0, pos = l.geometry && l.geometry.attributes && l.geometry.attributes.position;
    if (n === 0 && (!pos || pos.count === 0)) return;
    if (n > 0 && pos && pos.array && pos.array.length === n) {
      pos.array.set(pts); pos.needsUpdate = true; l.geometry.boundingSphere = null; return;
    }
    l.geometry.dispose();
    l.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  }

  var slab = mesh(modelMat), slabE = lines(); slab.add(slabE); scene.add(slab);
  var floorP = new Paint(false), floorM = mesh(floorP.mat), floorE = lines(), floorId = mesh(idMat(2), 1); floorP.mat.userData.redamRoomSurf = true;
  floorM.receiveShadow = true;
  floorM.rotation.x = floorId.rotation.x = -Math.PI / 2; floorM.position.y = floorId.position.y = 0.001; floorM.add(floorE); scene.add(floorM, floorId);
  var ceilP = new Paint(false, { wall: true, ceil: true }), ceil = mesh(ceilP.mat), ceilE = lines(), ceilId = mesh(idMat(1), 1); ceilP.mat.userData.redamRoomSurf = true;
  ceil.receiveShadow = true;
  ceil.rotation.x = ceilId.rotation.x = Math.PI / 2; ceil.add(ceilE); scene.add(ceil, ceilId);
  var roofShMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });      // 405번: 카메라에는 투명하지만 천장·숨겨진 벽도 햇빛 그림자를 막아 창문으로만 빛이 들게
  var roofSh = mesh(roofShMat); roofSh.castShadow = true; roofSh.receiveShadow = false; roofSh.renderOrder = -1; scene.add(roofSh);
  var floorSh = mesh(roofShMat); floorSh.castShadow = true; floorSh.receiveShadow = false; floorSh.renderOrder = -1; scene.add(floorSh);      // 421번: 6면 그림자 밀폐 — 아래에서 올라오는 가로등이 바닥을 뚫고 가구 아랫면을 비추지 않게

  var moldMat = PBR_OPT.arch('mold', '#F8F6F2');      // 408·425번: 통합 재질 공장
  var WALLS = [0, 1, 2, 3].map(function () {      // 0 창 벽(뒤) · 1 오른쪽 · 2 앞 · 3 왼쪽
    var w = { vis: new THREE.Group(), p: new Paint(false, { wall: true }), n: new THREE.Vector3(), pos: new THREE.Vector3() }; w.p.mat.userData.redamRoomSurf = true;
    w.body = mesh(wallMat); w.body.castShadow = false; w.body.receiveShadow = true; w.bodyE = lines(); w.body.add(w.bodyE);
    w.shBody = mesh(roofShMat); w.shBody.castShadow = true; w.shBody.receiveShadow = false; w.shBody.renderOrder = -1;
    w.face = mesh(w.p.mat); w.face.receiveShadow = true; w.faceE = lines(); w.face.add(w.faceE);
    w.base = [mesh(modelMat), mesh(modelMat)]; w.base[0].receiveShadow = w.base[1].receiveShadow = true; w.baseE = [lines(), lines()];
    w.base[0].add(w.baseE[0]); w.base[1].add(w.baseE[1]);
    w.aoBox = mesh(aoBoxMat); w.aoBox.userData.noSun = true; w.aoBox.raycast = function () {};      // 412번: 커튼박스 안쪽 깊은 구석 그림자
    w.mold = [];      // 408번: 천장·커튼박스 슬림 평몰딩 조각(w.vis 자식으로 앞벽 숨김 자동 연동)
    w.id = mesh(idMat(1), 1);
    w.vis.add(w.body, w.face, w.base[0], w.base[1], w.aoBox); scene.add(w.vis, w.shBody, w.id);
    return w;
  });

  // 커튼박스 — 벽마다 한 벌: 벽 위로 올라간 벽(back · face), 천장 끝 턱(lip), 박스 안 천장(cap), 박스 양 끝(end). 위에서 보면 벽 위의 홈으로 보인다
  WALLS.forEach(function (w, i) {
    var b = w.bx = { back: mesh(modelMat), backE: lines(), face: mesh(w.p.mat), lip: mesh(modelMat), lipE: lines(), cap: mesh(w.p.mat), end: [mesh(WALLS[(i + 3) % 4].p.mat), mesh(WALLS[(i + 1) % 4].p.mat)], faceId: mesh(idMat(1), 1), capId: mesh(idMat(1), 1), fill: [mesh(ceilP.mat), mesh(ceilP.mat)], fillE: [lines(), lines()] };      // fill: 박스가 벽 끝까지 안 가면 그 바깥의 천장
    b.fill.forEach(function (f, j) { f.rotation.x = Math.PI / 2; f.add(b.fillE[j]); w.vis.add(f); });
    b.back.add(b.backE); b.lip.add(b.lipE); b.cap.rotation.x = b.capId.rotation.x = Math.PI / 2; b.end[0].rotation.y = Math.PI / 2; b.end[1].rotation.y = -Math.PI / 2;
    w.vis.add(b.back, b.face, b.lip, b.cap, b.end[0], b.end[1]); [b.back, b.face, b.lip, b.cap, b.end[0], b.end[1]].forEach(function (m) { m.castShadow = m.receiveShadow = true; });      // 빛 장부 A(문서 #1109): 커튼박스도 햇빛 그림자를 드리우고 받음 — 전에는 깃발이 없어 박스 안(레일 · 커튼 윗단)에 햇빛이 그대로 닿았음
    w.idg = new THREE.Group(); w.idg.add(b.faceId, b.capId); scene.add(w.idg);
  });

  var sashMat = PBR_OPT.arch('sash', '#FBFAF7');   // 샷시 (403·425번 통합 재질 공장)
  var sillMat = PBR_OPT.arch('sill', '#F3F0EA');      // 408·425번: 일반 창 하단 슬림 창대석
  var sashLineMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.16, depthWrite: false });      // 384·408·421번: depthWrite:false로 창문 스텐실 1px 흰 테두리 차단
  var gripMat = PBR_OPT.arch('grip', '#C9C8C3'), gripDark = PBR_OPT.arch('gripDark', '#4A4744');
  var tickMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0, depthWrite: false });      // 408·421번
  var railMat = PBR_OPT.arch('rail', '#F6F4EF');      // 412·425번: 새틴 알루미늄 화이트 레일·카세트
  var SHMATS = [];      // 속커튼 — 벌마다 제 재료(비침을 폭마다 다르게 그리는 덮개 그림을 가진다)
  // 벽마다 창 · 커튼 · 블라인드가 붙는 자리 — 벽 가운데 바닥이 원점, x는 벽을 따라, z는 방 안쪽으로
  var WG = [0, 1, 2, 3].map(function () { var g = new THREE.Group(); scene.add(g); return g; });
  var POOL = {};      // 창마다(유리 · 바닥 빛 · 블라인드) · 벽마다(커튼 한 벌) 만들어 두고 다시 쓴다
  function pool(key, make) { var o = POOL[key]; if (!o) o = POOL[key] = make(); o.live = true; return o; }
  var PORTAL_LC = { gc: [1, 1, 1], uN: 0 };
  function hideP(o) {
    if (o.kind === 'set') { o.l.m.visible = o.r.m.visible = o.sh.visible = o.rail.visible = o.rail2.visible = o.zone.visible = o.gl.visible = o.gr.visible = o.gs.visible = o.gs2.visible = false; o.dr = o.sr = null; }      // 351번 · 388번: 바닥 음영 · 러너 이력 정리
    else if (o.kind === 'blind') o.m.visible = o.m2.visible = o.cas.visible = o.zone.visible = false;
    else { o.m.visible = false; if (o.g) o.g.visible = o.t.visible = false; if (o.portal) o.portal.visible = false; if (o.glRefl) o.glRefl.visible = false; }
  }
  var dimW = lines(dimMat), dimD = lines(dimMat); scene.add(dimW, dimD);
  // 밑단 보기의 뜬 거리 치수선 — 굵기와 화살촉을 화면 기준(px)으로 짓는다. 멀리서도 · 비스듬히 돌려 봐도 같은 굵기로, 늘 눈 쪽을 본다. 커튼에 가려지지 않게 맨 위에 그린다
  var hemDimMat = new THREE.MeshBasicMaterial({ color: INK, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide }), hemDim = new THREE.Mesh(new THREE.BufferGeometry(), hemDimMat); hemDim.renderOrder = 10; hemDim.visible = false;
  var hemLift = 0;      // 치수선의 위 끝(틈 위로 올라온 만큼) — 숫자는 그 위에 선다
  var furRoot = new THREE.Group(); scene.add(furRoot);

  // 커튼이 걸리는 자리 — 손대기 전에는 창을 보고 정한다: 창이 작으면 창틀 위에서 창 아래까지, 크면 천장에서 바닥까지, 벽을 거의 다 차지하면 벽 전체.
  // 커튼박스가 있으면 늘 박스 안에서 내려온다.
  // 주름 — 폭수로 센다: 일반 주름도 나비 주름도 한 폭에 6개(앞으로 나온 마루 · 집은 자리). 폭수가 바뀌면 주름 수가 같이 바뀐다.
  function wlen(i) { return i === 0 || i === 2 ? R.W : R.D; }
  function gkey(g) { return g.wall + ':' + g.js.join(','); }      // 커튼 한 벌의 열쇠 — 벽과 그 벌이 덮는 창들
  function selG(gs) { gs = gs || groups(); return gs[S.csel] || gs[0]; }      // 고른 커튼 한 벌 — 손잡이와 크기 · 폭수 단추는 이 벌에 붙는다(방에서 커튼을 눌러 고른다)
  function magnet(v, list) { var best = v, d = 0.03; list.forEach(function (m) { if (Math.abs(v - m) < d) { d = Math.abs(v - m); best = m; } }); return best; }      // 끌 때 뜻 있는 자리(천장 · 바닥 · 벽 전체 · 권하는 크기)에 붙는다 — 그 사이 값은 1 cm 단추로
  function wallsUsed() { var u = []; WINS.forEach(function (w) { if (u.indexOf(w.wall) < 0) u.push(w.wall); }); return u; }
  // 커튼 한 벌이 덮는 창 묶음 — 같은 벽에서 붙어 있거나 가까운(50 cm 안) 창은 한 벌, 떨어져 있으면 창마다 한 벌(레일 길이 때문에 대개 창마다 간다 — 11-24 사장님).
  // '한 벌로'(C.join)를 고르면 그 벽의 창을 모두 한 벌로 덮는다. 첫 창이 든 묶음이 맨 앞 — 손잡이와 폭수는 그 묶음에 붙는다
  var GAPJOIN = 0.5;
  function groups(raw) {
    var out = [];
    wallsUsed().forEach(function (i) {
      var ws = [], cur = null, end = -Infinity;
      WINS.forEach(function (w, j) { if (w.wall === i) ws.push(j); });
      ws.sort(function (p, q) { return (WINS[p].x - WINS[p].w / 2) - (WINS[q].x - WINS[q].w / 2); });
      ws.forEach(function (j) {
        var w = WINS[j], a = w.x - w.w / 2;
        if (!cur || (!(C.join && !raw) && a - end > GAPJOIN)) { cur = { wall: i, js: [] }; out.push(cur); }
        cur.js.push(j); end = Math.max(end, w.x + w.w / 2);
      });
    });
    out.sort(function (p, q) { return (q.js.indexOf(0) >= 0) - (p.js.indexOf(0) >= 0); });
    return out;
  }
  function span(g) {      // 그 묶음의 창들을 한데 묶은 자리 · lo, hi: 옆 묶음과 반씩 나눠 갖는 끝
    var a = Infinity, b = -Infinity, sill = Infinity, top = -Infinity, L = wlen(g.wall), sg = bx(g.wall).on ? boxSeg(g.wall) : { a: -L / 2, b: L / 2 }, lo = sg.a, hi = sg.b;      // 벽 끝까지(박스가 있으면 박스 끝까지) — 박스 길이가 벽과 다를 때만 따로 잰다 (11-24)
    g.js.forEach(function (j) { var w = WINS[j]; a = Math.min(a, w.x - w.w / 2); b = Math.max(b, w.x + w.w / 2); sill = Math.min(sill, w.sill); top = Math.max(top, w.top); });
    WINS.forEach(function (w, j) {
      if (w.wall !== g.wall || g.js.indexOf(j) >= 0) return;
      var wa = w.x - w.w / 2, wb = w.x + w.w / 2;
      if (wb <= a + 0.001) lo = Math.max(lo, (wb + a) / 2); else if (wa >= b - 0.001) hi = Math.min(hi, (wa + b) / 2);
    });
    return { a: a, b: b, w: b - a, cx: (a + b) / 2, sill: sill, top: top, n: g.js.length, lo: Math.min(lo, a), hi: Math.max(hi, b) };
  }
  // 실내등(19판, 결정 #406 — 11-25 사장님: 저녁의 실내등의 유무 · 등의 색에 따른 차이, 참고용) — [열쇠, 이름, 방 그림에 곱하는 색, 이름 앞 네모의 색]. 이름은 등 포장에 적힌 말 그대로(전구색 · 주백색 · 주광색). 모두 시안 값
  // 사람 눈은 등 색에 익숙해지므로 세게 물들이지 않는다 — 차이가 읽힐 만큼만. 주광색은 잰 색(낮빛 기준)과 거의 같고, 끄면 어둑하고 푸르스름하다. 처음 값은 주광색(C.lamp — 공간마다 남는다)
  var LAMPS = [['off', '끔', [0.5, 0.53, 0.6], null], ['warm', '전구색', [1, 0.94, 0.83], '#F3D3A2'], ['mid', '주백색', [1, 0.97, 0.915], '#F6E8CF'], ['cool', '주광색', [0.97, 0.985, 1], '#EEF3FA']];
  // 425번: 옛 2패스 곱하기 씬(lampScene/lampCam/lampMat) 삭제 — 등기구 색 동기화용 LAMPV만 유지
  var LAMPV = [1, 1, 1], LAMPID = 0, lampKey = '', lampSig = '';
  function paintLamp() {      // 실내등 줄 — 밤으로 볼 때만(측정 · 선택), 방이 지어진 뒤에
    ltPaint(); var on = false, h = '';      // 293번: 옛 실내등 줄 대신 빛 조절 한 줄
    if (on) h = '<span class="k">실내등</span>' + LAMPS.map(function (o) { return '<button type="button" class="chip nd' + (lampNow() === o[0] ? ' on' : '') + '" data-chip="lamp" data-key="' + o[0] + '">' + (o[3] ? '<i style="background:' + o[3] + '"></i>' : '') + '<span class="tx"><span class="nm">' + o[1] + '</span></span></button>'; }).join('') + '<span class="note">등 색은 참고용입니다.</span>';
    if (h !== lampSig) { lampSig = h; lampEl.innerHTML = h; lampEl.hidden = !h; }
  }
  var NOSZ = {};

  // ───── 368번(AI 할 일 #195 · 결정 #577): 블렌더로 구운 겉커튼 한 폭 — 붕어빵 틀 ─────
  //  블렌더 천 계산으로 한 폭(1.5 m · 주름 6개)을 평평하게 매단 뒤 윗단을 주름 간격으로 모아 떨어뜨린 모양을 구워 표 한 장(그림 파일)으로 둠 — 주름(일반 · 나비) × 천(린넨 · 암막) × 모임 5단계.
  //  지금 모임(주름 하나의 가로 ÷ 주름 하나에 드는 천 25 cm)에 맞는 두 표를 섞고, 한 폭을 폭수만큼 잇는다. 폭과 폭 사이는 표를 만들 때 이어지게 맞춰 두어 틈 · 밝은 띠가 없다.
  //  설정 칸 '입체 방 겉커튼 그림'이 그림체면(또는 표를 받기 전 · 못 받으면) 지금까지의 고른 물결 그대로. 속커튼(속지)은 그대로(다음에 굽기).
  var BAKE = { R: [0.12, 0.25, 0.40, 0.55, 0.70], D: [0, 0.02, 0.04, 0.06, 0.08, 0.09, 0.11, 0.14, 0.18, 0.23, 0.3, 0.4, 0.5, 0.62, 0.76, 0.92, 1.1, 1.3, 1.5, 1.7, 1.9, 2.1, 2.25, 2.35, 2.4],
    per: 24, pleats: 6, H: 2.4, cloth: 0.25, sheen: 0.10, tab: null, ask: 0, url: 'photos/texture/drape_bake_v4.png' };      // D: 표의 줄(위에서 m) · per: 주름 하나의 점 · H: 구운 길이 · cloth: 주름 하나에 드는 천
  // ───── 382번(결정 #621 · AI 할 일 #231): 새 3D 입체 주름(나비 · 일반주름 · 형상기억 4종) + 초고속 기하적 골 차폐(AO) ─────
  //  구운 주름 그림(drape_bake_v4.png)을 내려받지 않고 한 뼈대 3D 곡면으로 직접 짓는다. 명암은 고정 가짜 빛 없이 ltMat의 실제 방 반사광 · 실제 해 방향(uSunL · uSunC) · 천장 등(lmAtS)과 연동.
  var PROC = { ao: 0.36, win: 1.45, boxSh: 0.065 };
  // ───── AI 할 일 #196(결정 #574 · #579): 속커튼(속지)도 구운 모양 + 겹침 · 결, 겉지 · 속지 형상기억 ─────
  //  속지는 나비주름으로 구움(사장님 12-04: 속지 평주름은 거의 없음). 쉬폰은 가벼워(린넨의 약 1/3 무게 · 굽힘은 훨씬 무름) 주름이 잘고 밑으로 갈수록 제멋대로 벌어진다 — 같은 굽기 틀, 천 값만 다름.
  //  겹침: 비스듬히 꺾인 천은 눈에서 천을 더 길게 지나 보는 셈이라 더 진하다(1 ÷ 기울기). 다 친 커튼 전체의 평균 비침은 고른 비침 단계 그대로가 되게 맞춘다.
  //  결: 실제 크기(과장 없음). 화면 점 하나보다 가는 결은 그리지 않아(번쩍이는 무늬가 생기지 않게) 멀리서는 안 보이고 다가갈수록 보인다.
  //  형상기억(사장님 12-04 저녁): 넣으면 구운 주름 그대로 고르게, 빼면 가운데 주름이 들쭉날쭉(freeMid). 예전 '반듯하게 접힌 면'(memT)은 뺐다.
  var MEMD0 = 0.11, MEMI = null;      // MEMI: 입체 방을 열 때 받은 형상기억 { d, s } — 공간 짓기 · 손님용(371번)
  // 372번(결정 #590): 형상기억 넣기면 반듯하게 떨어지는 나비 표(v4의 '|mem' 표)를 쓰되, 그 표는 윗단이 납작해 나비주름(집은 자리)이 사라졌음(사장님 12-04 저녁) →
  //  위는 보통 나비 표 그대로, 심지 아래 11 cm(MEMD0)부터 45 cm(MEMD1)까지 차츰 형상기억 표로 넘어가 그 아래는 밑단까지 가지런히. 두 표 모두 집은 자리를 칸 한가운데로 맞춘 뒤(pinchTab) 섞어 주름 자리가 거의 어긋나지 않음(모임 0.40 표만 주름 한 칸의 1/8쯤 — 반쯤 걷은 화면에서도 비스듬함이 안 보임, 새 창 검토 12-04)
  var MEMD1 = 0.45, MEMS = new WeakMap();
  // 나비주름 집은 자리를 주름 칸 한가운데로(사장님 12-04 저녁: 주름 옆에는 천이 조금 있어 천 끝에 주름이 올 일은 없다 — 가운데서 만나는 자리 · 벽 쪽 모두 주름 옆 천이 반 칸씩)
  //  구운 표는 집은 자리가 칸 끝 가까이에 있어 왼쪽 천은 주름으로 끝나고 오른쪽 천은 한 칸 가까이 남았다 → 표를 읽는 자리를 옮겨 반씩 나눔
  var PINS = new WeakMap();
  // 나비주름 아래 그늘(사장님 12-04 저녁 · 시공 사진: 그늘의 포인트는 나비주름 바로 아래 — 집은 자리에서 천이 부채처럼 벌어지며 그 사이가 안으로 파여 그늘이 진다)
  //  심지 아래 7 cm에서 차올라 14 cm까지 가장 짙고 50 cm쯤까지 옅어진다. 옆 반 칸 안에서 가장 앞으로 나온 천보다 들어간 만큼 — 겉지는 색으로, 속지는 겹침(비스듬한 천처럼 더 진하게 · 빛나는 면에서는 어두운 띠)으로
  var PINV = false;      // 나비주름 V 표시(집은 자리) — 12-04 밤 실제 나비주름(v4)부터 끔(바로 전 v3로 견줄 때만 켬)
  var PSH = { on: true,      // 12-04 밤 늦게: 실제 나비주름(v4)에도 켬 — 구운 그늘만으로는 윗단이 밋밋(집은 자리 사이 파인 그늘이 나비주름의 포인트). 집은 자리 아래 금(c)만 끔(실제 모양에 두 갈래가 있음)
    d: 0.45, s: 0.25, w: 0.3, len: 0.35, c: 0, r0: 0, ref: 0.038, lam0: 0.10, top: 1.25, a0: 0.25, a1: 1.2 };      // 12-04 밤 늦게 다섯째(사장님 '닫으면 그림자가 생김 — 모이면 생기고 펼치면 없어짐'): 세기는 골 깊이 ÷ 주름 간격(골이 얼마나 좁고 깊은가). a0 아래(닫아 펼친 천, 넓고 얕은 골)는 그늘 없음, a1 위(모아 걷은 천, 좁고 깊은 골)는 다. 깊이만 보던 바로 전 판은 닫아도 0.9배라 '닫으면 생김'      // 12-04 밤 사장님 '펼수록 그늘이 깊어지는 건 반대': 그늘 세기는 그 자리 천이 실제로 파인 깊이(위 5 ~ 25 cm, 주름 한 칸의 앞뒤 폭) ÷ ref(보통 닫음 · 린넨 0.40의 3.8 cm), 펼치면 연해지고 모으면 짙게(top배까지). 틈 폭은 lam0(10 cm 간격) 기준 실제 길이로 거의 일정 — r0은 0(모으면 빼던 것 없앰)      // r0: 걷어 모은 천(주름 가로 ÷ 주름 천이 r0 아래)은 그늘을 넣지 않고 r0 + 0.15부터 다 넣음 — 모인 천은 구운 주름만으로 자연스러움(0이면 늘 넣음)      // d 겉지 · s 속지 세기(속지는 비쳐 틈이 덜 어둡다), w 위쪽 틈 반 폭(칸 몫), len 사라지는 길이(m), c 집은 자리 아래 금 세기(겉 · 속 같게)
  var SHW = { u: null, t: null, tx: null, kind: null };      // 결: 0 매끈 · 1 짜임이 보이는 · 2 린넨(굵은 실 가로줄) — null이면 원단 정보(LAYER.sheer.tex)를 따름
  var SHG = { gsm: undefined };      // 시험 창: 속지 무게(g/㎡)를 억지로 — undefined면 원단 정보(LAYER.sheer.gsm)
  var SHMIN = 0.25;      // 381번: 속지를 펼 때 한 칸에 적어도 고른 간격의 25 %
  // ───── 빛나는 면(사장님 12-04: 12-02 시공 사진 — 낮 가림 고밀도 쉬폰. 샷시는 거의 안 보이고 그림자만 · 창 앞은 빛나는 면, 벽 앞 양옆은 회색 · 주름이 밝고 어두운 세로 띠 · 밑단 시접은 띠 · 등을 끄면 방이 어둡고 천만 빛남) ─────
  //  방 그림은 흰색보다 밝게 못 그리므로, 천이 빛나 보이려면 낮에 등을 껐을 때 방이 천보다 어두워야 한다(사진 그대로). 등을 켜면 방이 밝아져 대비가 준다.
  var GLW = { on: true,
    edge: 0.16,                     // 창 앞 빛이 천 속에서 번지는 폭(m) — 창 모양 테두리 대신 부드럽게(앱 0.045)
    bar: 0.22,                      // 창살(창짝 만나는 자리) 그림자 짙기(앱 0.5) — 흐린 세로 그림자
    op: [0, 0.3, 0.8, 0.9],         // 빛나는 자리에서 더 가려지는 정도(비침 넷) — 낮 가림 · 중지는 샷시 · 바깥이 거의 안 보임
    pb: [0.2, 0.35, 0.5, 0.45],      // 주름 띠 짙기
    hem: 0.16,                      // 밑단 시접 띠가 덜 빛나는 몫
    lift: [0.25, 0.45, 0.6, 0.55],  // 빛나는 자리를 흰빛 쪽으로(비침 넷) — 촘촘할수록 천 속에서 빛이 퍼져 면 전체가 빛난다
    // 12-04 오후 결정 #583: 속지는 '많이 비침' ~ '낮 가림'까지 빛을 퍼뜨리는 판 — 창을 다 가려도 방은 크게 어두워지지 않고 '중지'부터 준다.
    //  방 밝기는 걷은 정도가 아니라 유리를 가린 몫으로(shCov). 앱의 비침별 빛(LTST)이 이미 조금 줄이므로 여기서는 나머지만.
    //  사장님 체감: 12-02 사진 방은 바깥에 베란다가 있어 더 어두웠다 — 실제 낮 가림 방 밝기 ≈ 예전 시안 '은은한 비침'(0.68), 바로 바깥인 창이면 그보다 밝다
    dim: [0.02, 0.05, 0.12, 0.3],   // 낮 · 등 끔: 속지가 유리를 다 가리면 방이 이만큼 더 어두워짐(비침 넷 · 예전 0.15 · 0.32 · 0.55 · 0.6)
    sd: [0.22, 0.06, 0.03, 0],      // 바닥 햇빛: 속지를 곧바로 지나는 몫(창 모양 그대로 · 앱 0.1) — 많이 비침만 흐린 창 모양이 조금 남는다
    sf: [0.25, 0.14, 0.18, 0.05],   // 바닥 햇빛: 30 cm쯤 번져 지나는 몫(앱 0.7) — 사장님 12-04: 낮 가림을 다 닫아도 아주 약하게는 든다(0.04 → 0.18, 앱의 약 4분의 1)
    pool: [0.07, 0.11, 0.12, 0.08] }; // 바닥 햇빛: 창 앞에 넓게 퍼진 옅은 빛(창 모양 없음) — 속지가 퍼뜨린 빛
  // 425번: 옛 2패스 해 지도 속지(shSun) · 창 앞 가짜 빛 판(shPool/shPatch) 제거
  var SHK = {}, SHOFF = false, SHZ = [0.044, 0.05, 0.024], DZB = 0.045, DZF = 0, SHF = 0, BOX_DROP = 0;      // 404번: DZF·SHF 커튼박스 앞턱(q.lip) 안쪽 여유 · BOX_DROP 박스 안 천 깊이 · SHZ[2] 속지 앞 · DZB 겉지 뒤
  // ───── 밑단 무게(결정 #581, 사장님 12-04): 일반 시접은 양 끝 밑 모서리에 납추 하나씩 · 리드밴드는 밴드가 밑단 전체의 무게를 잡는다 ─────
  //  굽기는 밑단 무게 없이 천만 매단 모양이라, 그 위에서 계산으로 — 형상기억처럼 원단 양은 그대로, 모양만 당겨진다.
  //  천이 가벼울수록(쉬폰) 같은 무게가 크게 듣고, 무거운 암막은 조금만 듣는다(납추 · 밴드 무게가 천 무게에 견줘 얼마나 되나).
  var HEMX = { on: true };      // 시험 창: 밑단 무게 끄기(견주기)
  var HLW = { chiffon: 0.85, thick: 0.6, linen: 0.45, black: 0.3 };      // 리드밴드가 주름을 고르게 하는 세기
  var HCW = { chiffon: 0.9, thick: 0.75, linen: 0.6, black: 0.4 };       // 모서리 무게가 끝 세로선을 곧게 하는 세기
  var LEADC = new WeakMap();
  function sm01(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  // 천 양 끝은 늘 4 ~ 5 cm 천으로 끝난다(사장님 12-04 밤: 주름으로 끝내지 말 것) — 끝에서 첫 · 마지막 집은 자리(주름 마루)까지를 늘 ENDF.w로. 닫았을 때(반 칸 5 ~ 6 cm)는 조금 줄고, 걷어 모았을 때(반 칸 1 ~ 2 cm)는 넓어진다
  var ENDF = { on: true, w: 0.045 };
  // ───── 형상기억 없음 — 가운데 주름이 자유롭게(사장님 12-04 오후: 주름을 곧게 세우고 밑단 무게를 넣고 나니 형상기억과 차이가 너무 좁아짐 → 닫히는 자리는 지금처럼 맞물리고, 가운데에서 차이를) ─────
  //  형상기억은 열로 금을 잡아 위에서 밑단까지 같은 주름 · 같은 간격(구운 주름 그대로 — 사장님 12-04 저녁 '고르게(바로 전)을 쓰면'). 없으면 천이 제 무게로 떨어지며 주름마다 깊이가 다르고(깊은 골 · 얕은 골), 간격이 조금씩 벌어지고 좁아지며, 밑으로 갈수록 조금씩 옆으로 옮겨 간다.
  //  양 끝(닫히는 자리 · 벽 쪽) 한 주름 남짓은 그대로 — 닫으면 지금처럼 맞물린다. 위 25 cm는 심지가 잡아 그대로, 그 아래로 갈수록. 가벼운 천일수록 크게, 리드밴드면 밑단이 당겨져 덜(원단 양 · 폭은 그대로)
  var FREE = { on: true, chiffon: 1, thick: 0.85, linen: 0.7, black: 0.5 };





  // ───── 가구 ─────
  function itemOf(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }
  function selItem() { return S.sel && S.sel.fur != null ? itemOf(S.sel.fur) : null; }
  function applySize(it) {      // 고른 규격 칸의 치수를 가구에 넣는다 — 잰 치수(it.m)가 있으면 그것이 먼저
    var T = TYPES[it.type], sp = shapeOf(it);
    if (it.m) { it.w = it.m.w; it.d = it.m.d; it.h = it.hc != null ? it.hc : it.m.h; if (sp.hutch && it.h < 1.2) it.h += 0.985; return; }      // 358번: 폰에서 잰 책상(책상 높이)을 '책장 붙은 학생 책상'으로 바꾸면 그 위에 책장(98.5 cm)을 올림 — 전에는 책장 없이 그려졌음
    it.w = T.w; it.d = T.d; it.h = T.h;      // 352번: 종류의 기본 치수에서 시작 — 모양을 바꿔도 앞 모양의 깊이 · 높이가 남지 않게
    sizesOf(it).forEach(function (row, a) { var o = row[it.si[a]] || row[0]; ['w', 'd', 'h'].forEach(function (k) { if (o[k] != null) it[k] = o[k]; }); });      // 352번: 고른 모양의 규격
    if (sp.tall) it.h = R.H - 0.05;      // 352번: 붙박이장은 천장까지
    if (it.hc != null) it.h = it.hc;      // 손으로 정한 높이가 규격보다 먼저
  }
  // ───── 351번(결정 #562 · 화면 확인 #50 시안): 가구 · 가전 모양 — 상자 몇 개 대신 얇은 다리 · 기운 등받이 · 방석 · 문 나눔선 · 베개 · 이불선(시안 index.html의 '모양 만들기'를 옮김) ─────
  //  모든 모양은 등이 -z(벽 쪽) · 앞이 +z · 바닥 y = 0 · 단위 m. 치수는 it.w · it.d · it.h(규격 칸 또는 폰에서 잰 값) 그대로 — 차지하는 바닥 네모는 전과 같다(벽 · 커튼 · 가구 겹침 셈은 그대로)
  //  Acc: 조각을 모으는 그릇 — box · cyl · ell · rod(비스듬한 다리) · leg · seam(나눔선) · rect · ring(둥근 나눔선) · sh(접지 음영 자리 — 없으면 바닥 네모 하나)
  //  조각의 o.c = 부분: leg 다리 · soft 방석 · back 받침 · trim 테 · linen 이불 · screen 화면 · mirror 거울 · shade 갓 (색은 furCol)
  function Acc() { this.p = []; this.s = []; this.shs = []; }
  Acc.prototype.add = function (g, x, y, z, o) { this.p.push({ g: g, x: x, y: y, z: z, o: o || {} }); return this; };
  Acc.prototype.box = function (w, h, d, x, y, z, o) { return this.add(new THREE.BoxGeometry(Math.max(0.002, w), Math.max(0.002, h), Math.max(0.002, d)), x, y, z, o); };
  Acc.prototype.cyl = function (rt, rb, h, x, y, z, o) { return this.add(new THREE.CylinderGeometry(rt, rb, Math.max(0.002, h), (o && o.seg) || 28, 1, !!(o && o.open)), x, y, z, o); };
  Acc.prototype.ell = function (w, d, t, x, y, z, o) { var g = new THREE.CylinderGeometry(0.5, 0.5, t, 48); g.scale(w, 1, d); return this.add(g, x, y, z, o); };
  Acc.prototype.rod = function (x1, y1, z1, x2, y2, z2, r, o) {      // 두 점을 잇는 가는 다리(비스듬한 다리)
    var a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2), dir = b.clone().sub(a), L = dir.length();
    var g = new THREE.CylinderGeometry(r * 0.85, r, L, 12); o = o || {}; o.q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return this.add(g, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, o);
  };
  Acc.prototype.leg = function (x, z, h, r, o) { o = o || {}; o.c = o.c || 'leg'; return this.cyl(r * 0.8, r, h, x, h / 2, z, Object.assign({ seg: 12 }, o)); };
  Acc.prototype.seam = function (x1, y1, z1, x2, y2, z2) { this.s.push(x1, y1, z1, x2, y2, z2); return this; };
  Acc.prototype.rect = function (x0, y0, x1, y1, z) { return this.seam(x0, y0, z, x1, y0, z).seam(x1, y0, z, x1, y1, z).seam(x1, y1, z, x0, y1, z).seam(x0, y1, z, x0, y0, z); };
  Acc.prototype.ring = function (cx, cy, cz, r, plane) {      // plane 'xy'(앞면) · 'xz'(윗면)
    for (var i = 0, n = 32, a0, a1; i < n; i++) {
      a0 = i / n * Math.PI * 2; a1 = (i + 1) / n * Math.PI * 2;
      if (plane === 'xz') this.seam(cx + Math.cos(a0) * r, cy, cz + Math.sin(a0) * r, cx + Math.cos(a1) * r, cy, cz + Math.sin(a1) * r);
      else this.seam(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cz, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, cz);
    }
    return this;
  };
  Acc.prototype.sh = function (w, d, x, z, k) { this.shs.push([w, d, x || 0, z || 0, k == null ? 1 : k]); return this; };
  // 부분 색 — 잰 색(it.hex)에서 다리는 먹색 쪽으로 50% · 방석은 흰색 쪽으로 12% · 받침은 먹색 쪽으로 12% · 테 10%(시안 값). 이불 · 화면 · 거울은 늘 제 색(색을 안 잰 가구에서도), 갓은 잰 색이 있어도 갓 색
  var FURFIX = { linen: '#F3F0EA', screen: '#4A4741', mirror: '#DCE1E1', vent: '#242321', grill: '#C8C4BC', led: '#FFFFFF' };
  // ───── 352번: 종류마다 모양 표 — 모양 0은 지금 앱 규격 그대로(옛 방은 모양 0으로 열림). n 칩 이름(시안 이름) · b 모양 만들기 · sizes/def 이 모양만의 규격(없으면 종류의 규격) ─────
  //  round 둥긂(없으면 종류를 따름) · ceil 천장에 붙음 · tall 천장까지 · lift 바닥에서 떠 있는 높이(커튼 앞 띠 셈)
  var SHAPES = {
    sofa: [{ n: '모던 다리형', b: sofaLeg },
      { n: '카우치형', b: sofaCouch, sizes: [[{ n: '카우치 오른쪽', sub: '3.05 × 1.7 m', w: 3.05, d: 1.7, h: 0.86, side: 1 }, { n: '카우치 왼쪽', sub: '3.05 × 1.7 m', w: 3.05, d: 1.7, h: 0.86, side: -1 }]] },
      { n: '낮은 모듈형', b: sofaLow, sizes: [[{ n: '3인', sub: '2.3 m', w: 2.3, d: 1.0, h: 0.7 }, { n: '4인', sub: '2.9 m', w: 2.9, d: 1.0, h: 0.72 }]] },
      { n: '1인 라운지 체어', b: sofaLounge, sizes: [[{ n: '1인', w: 0.72, d: 0.78, h: 0.74 }]] }],
    ctable: [{ n: '원형 2단', b: ctNest, sizes: [[{ n: 'Ø70 + Ø50', w: 1.05, d: 0.7, h: 0.435 }]] },
      { n: '타원형', b: ctOval, sizes: [[{ n: '125 × 58', w: 1.25, d: 0.58, h: 0.34 }]] },
      { n: '직사각', b: ctRect, sizes: [[{ n: '120 × 58', w: 1.2, d: 0.58, h: 0.36 }]] }],
    bed: [{ n: '모던 다리형', b: bedLeg },
      { n: '호텔식', b: bedHotel, sizes: [[{ n: '퀸', sub: '협탁까지 2.41 m', w: 2.41, d: 2.17, h: 1.1 }, { n: '킹', sub: '협탁까지 2.54 m', w: 2.54, d: 2.17, h: 1.1 }, { n: '라지킹', sub: '협탁까지 2.71 m', w: 2.71, d: 2.17, h: 1.1 }]] },
      { n: '낮은 패밀리형', b: bedLow, sizes: [[{ n: '퀸', sub: '1.53 m', w: 1.53, d: 2.065, h: 0.81 }, { n: '패밀리', sub: '퀸 + 슈퍼싱글 2.64 m', w: 2.64, d: 2.065, h: 0.81 }]] }],
    table: [{ n: '직사각', b: tblRect },
      { n: '원형', b: tblRound, round: true, sizes: [[{ n: 'Ø103', w: 1.03, d: 1.03, h: 0.75 }]] },
      { n: '타원 · 판 다리 둘', b: tblOval, sizes: [[{ n: '160', sub: '1.6 × 0.85 m', w: 1.6, d: 0.85, h: 0.745 }, { n: '180', sub: '1.8 × 0.9 m', w: 1.8, d: 0.9, h: 0.745 }]] }],
    chair: [{ n: '식탁 의자', b: chDining, sizes: [[{ n: '기본', w: 0.45, d: 0.5, h: 0.85 }]] },
      { n: '둥근 팔걸이 의자', b: chRound, sizes: [[{ n: '기본', w: 0.56, d: 0.51, h: 0.765 }]] },
      { n: '사무 · 학생 의자', b: chOffice, sizes: [[{ n: '기본', w: 0.6, d: 0.6, h: 1.15 }]] }],
    desk: [{ n: '가는 네 다리', b: deskMin },
      { n: '서랍 붙은 책상', b: deskDrawer, sizes: [[{ n: '140', w: 1.4, d: 0.7, h: 0.72 }]] },
      { n: '책장 붙은 학생 책상', b: deskHutch, hutch: true, sizes: [[{ n: '125', w: 1.25, d: 0.74, h: 1.705 }]] }],
    cab: [{ n: '문 달린 장', b: cabBase },
      { n: '벽에 띄운 거실장', b: cabFloat, lift: 0.15, sizes: [[{ n: '180', sub: '1.8 m', w: 1.8, d: 0.42, h: 0.38 }, { n: '220', sub: '2.2 m', w: 2.2, d: 0.42, h: 0.38 }, { n: '240', sub: '2.4 m', w: 2.4, d: 0.42, h: 0.38 }]] },
      { n: '다리형 거실장', b: cabLeg, sizes: [[{ n: '200', w: 2.0, d: 0.42, h: 0.48 }]] },
      { n: '붙박이장', b: cabTall, tall: true, sizes: [[{ n: '180', sub: '1.8 m', w: 1.8, d: 0.64 }, { n: '240', sub: '2.4 m', w: 2.4, d: 0.64 }, { n: '300', sub: '3.0 m', w: 3.0, d: 0.64 }, { n: '360', sub: '3.6 m', w: 3.6, d: 0.64 }]] },
      { n: '화장대', b: cabVanity, sizes: [[{ n: '95', w: 0.95, d: 0.48, h: 0.74 }]] }],
    display: [{ n: '높은 책장', b: dispShelf },
      { n: '네모 칸 책장', b: shelfCube, sizes: [[{ n: '4 × 4', sub: '1.47 m', w: 1.47, d: 0.39, h: 1.47 }, { n: '2 × 4', sub: '0.77 m', w: 0.77, d: 0.39, h: 1.47 }]] },
      { n: '낮은 책장', b: dispShelf, sizes: [[{ n: '80', sub: '0.8 m', w: 0.8, d: 0.285, h: 1.14 }, { n: '118', sub: '1.18 m', w: 1.18, d: 0.285, h: 1.14 }]] }],
    aircon: [{ n: '타워형', b: acTower, round: false, sizes: [[{ n: '슬림 기본', sub: '34 × 24 × 184 cm', w: 0.34, d: 0.24, h: 1.84 }]] },      // 498번: 요즘 슬림 스탠드·천장 1-Way 비율
      { n: '벽걸이형', b: acWall, round: false, wallHi: true, lift: 1.85, sizes: [[{ n: '6평형 84', sub: '84 × 20 × 31 cm', w: 0.84, d: 0.20, h: 0.31 }, { n: '7평형 80', sub: '80 × 24 × 31 cm', w: 0.80, d: 0.24, h: 0.31 }]] },
      { n: '천장형', b: acCeil, round: false, ceil: true, sizes: [[{ n: '거실 대형 130', sub: '130 × 36 cm', w: 1.30, d: 0.36, h: 0.016 }, { n: '방 중형 100', sub: '100 × 34 cm', w: 1.00, d: 0.34, h: 0.016 }]] }],
    tv: [{ n: '벽걸이', b: tvWall, lift: 0.62, sizes: [[{ n: '65인치', sub: '1.45 m', w: 1.446, d: 0.03, h: 0.829 }, { n: '75인치', sub: '1.67 m', w: 1.67, d: 0.03, h: 0.957 }, { n: '85인치', sub: '1.89 m', w: 1.892, d: 0.03, h: 1.082 }]] },
      { n: '받침 스탠드', b: tvStand, sizes: [[{ n: '65인치', sub: '1.45 m', w: 1.446, d: 0.3, h: 0.829 }, { n: '75인치', sub: '1.67 m', w: 1.67, d: 0.3, h: 0.957 }, { n: '85인치', sub: '1.89 m', w: 1.892, d: 0.3, h: 1.082 }]] },
      { n: '이동식', b: tvMove, sizes: [[{ n: '이동식 27인치', sub: '높이 1.18 m', w: 0.621, d: 0.397, h: 1.18, k: 'sbm' }, { n: '이젤 55인치', sub: '높이 1.24 m', w: 1.255, d: 0.483, h: 1.237, k: 'easel' }]] }],
    purifier: [{ n: '원통 2단', b: purRound, sizes: [[{ n: '기본', w: 0.377, d: 0.377, h: 1.1 }]] },
      { n: '네모 큐브', b: purCube, round: false, sizes: [[{ n: '1단', sub: '높이 0.44 m', w: 0.38, d: 0.406, h: 0.438 }, { n: '2단', sub: '높이 0.88 m', w: 0.38, d: 0.406, h: 0.876 }]] }],
    fridge: [{ n: '4도어 한 대', b: fridge4, sizes: [[{ n: '기본', w: 0.913, d: 0.697, h: 1.855 }]] },
      { n: '4도어 + 김치냉장고', b: fridge2, sizes: [[{ n: '기본', w: 1.6, d: 0.697, h: 1.855 }]] },
      { n: '2도어', b: fridge2d, sizes: [[{ n: '기본', w: 0.595, d: 0.669, h: 1.853 }]] }],      // 358번: 위 냉장 · 아래 냉동 2도어(키친핏 333 L급 59.5 × 66.9 × 185.3 cm). 셋째 모양이라 저장된 방의 냉장고는 그대로
    // 358번: 싱크대 모양 둘 — 일자형(지금 그대로 · 344번 상자와 위장, 규격은 TYPES) · 대면형(sinkFace). off: 대면형으로 바꾸면 벽에서 띄우는 거리(m, 서서 일하는 통로)
    sink: [{ n: '일자형', b: null },
      { n: '대면형', b: sinkFace, off: 1.0, def: [1, 0], sizes: [[{ n: '길이 2.1 m', w: 2.1, d: 0.9 }, { n: '길이 2.4 m', w: 2.4, d: 0.9 }, { n: '길이 2.7 m', w: 2.7, d: 0.9 }, { n: '길이 3.0 m', w: 3.0, d: 0.9 }],
                                                          [{ n: '가림벽 있음', sub: '높이 1.0 m', h: 1.0 }, { n: '가림벽 없음', sub: '높이 0.85 m', h: 0.85 }]] }],
    styler: [{ n: '3벌', b: stylerBox, sizes: [[{ n: '기본', w: 0.445, d: 0.59, h: 1.9 }]] },
      { n: '5벌 대용량', b: stylerBox, sizes: [[{ n: '기본', w: 0.6, d: 0.61, h: 1.965 }]] }],
    stand: [{ n: '위로 비추는 스탠드', b: standUp, sizes: [[{ n: '기본', w: 0.24, d: 0.24, h: 1.78 }]] },
      { n: '갓 스탠드', b: standShade, sizes: [[{ n: '낮은 버섯 갓', sub: '높이 1.3 m', w: 0.5, d: 0.5, h: 1.3 }, { n: '높은 원뿔 갓', sub: '높이 1.81 m', w: 0.34, d: 0.34, h: 1.81, k: 'cone' }]] }]
  };
  var SHAPE1 = [{ n: '기본', b: null }];      // 모양 표에 없는 종류(358번부터 싱크대도 모양 둘 — 지금은 쓰는 종류 없음)
  var FURHATCH = hatchTex(); FURHATCH.repeat.set(5, 5);
  // 340번: 가구가 커튼 · 블라인드에 닿지 않게 — 천이 걸린 벽 앞의 띠(천의 가로 × 벽에서 천 앞 + CURGAP)는 가구가 들어가지 않음.
  //  천의 아랫단이 가구 윗면보다 높으면(창 아래 기장 · 창턱 위 블라인드) 그 밑으로는 들어감 — 창 밑 책상 · 수납장 · 싱크대처럼
  var CURGAP = 0.06;      // 천 앞에서 가구까지 띄우는 거리(m, 시안 값)

  function idPass(layer) {
    idCam.layers.set(1); idCam.layers.enable(layer);
    renderer.clear(); renderer.render(scene, idCam); renderer.readRenderTargetPixels(rt, 0, 0, RTW, RTH, buf);
    var n = {}, total = 0;
    for (var i = 0; i < buf.length; i += 4) { var id = Math.round(buf[i] / 8); if (id) { n[id] = (n[id] || 0) + 1; total++; } }
    var out = {};
    Object.keys(n).forEach(function (id) { id = +id; var it = S.items[id - 4], key = id === 1 ? 'wall' : id === 2 ? 'floor' : id === 3 ? 'curtain' : it ? 'f' + it.id : null; if (key) out[key] = (out[key] || 0) + n[id] / total; });
    return out;
  }
  function measure() {
    if (!rt) { rt = new THREE.WebGLRenderTarget(RTW, RTH); buf = new Uint8Array(RTW * RTH * 4); }      // 502번(4층): 조각보 복구 시에만 할당
    var p = eyePos(); idCam.position.copy(p); idCam.lookAt(p.x, p.y - 0.18, p.z - 3); idCam.updateMatrixWorld();
    var prev = new THREE.Color(); renderer.getClearColor(prev); var prevA = renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1);
    var vis0 = WG.map(function (g) { var v = g.visible; g.visible = true; return v; }), fr0 = furRoot.visible; furRoot.visible = true;      // 보는 자리 때문에 걷어 둔 벽의 커튼도 센다
    SHARES = idPass(2);                 // 색 판은 다 쳤을 때의 넓이로 — 걷고 치는 것에 따라 흔들리지 않는다 (커튼 색이 가장 크게 보이는 순간이 기준)
    ZONE = SHARES.curtain || 0;
    WG.forEach(function (g, i) { g.visible = vis0[i]; }); furRoot.visible = fr0;
    if (!(roomReady() && kindNow())) delete SHARES.curtain;
    renderer.setRenderTarget(null); renderer.setClearColor(prev, prevA);
  }
  var TIER = [0.24, 0.13];
  var FAB_MAT_CACHE = new Map(), MAX_FAB_MATS = 24;      // 502번(4층): 후보 1~3안 전환·방 재열기용 슬롯별 원단 재질 LRU 캐시(상한 24 · 누수 0)
  function isMatStale(m) { return !m || !m.userData || !!m.userData._disposed || !!(m.userData.pbrTiles && m.userData.pbrTiles._disposed); }
  function isFabMatBound(mat) {
    for (var pk in POOL) {
      var po = POOL[pk]; if (!po) continue;
      if ((po.l && po.l.m && po.l.m.material === mat) || (po.r && po.r.m && po.r.m.material === mat) || (po.sh && po.sh.material === mat) || (po.m && po.m.material === mat) || (po.sm && po.sm.material === mat) || po.mat2 === mat) return true;
    }
    return false;
  }
  function getCachedFabMat(cacheKey, createFn) {
    var hit = FAB_MAT_CACHE.get(cacheKey);
    if (hit) {
      if (!isMatStale(hit)) {
        FAB_MAT_CACHE.delete(cacheKey);
        FAB_MAT_CACHE.set(cacheKey, hit);
        if (hit.userData.pbrTiles && PBR_OPT.touchTiles) PBR_OPT.touchTiles(hit.userData.pbrTiles);
        return hit;
      }
      FAB_MAT_CACHE.delete(cacheKey);
      if (hit.userData && !hit.userData._disposed) { hit.userData._disposed = true; hit.dispose(); }
    }
    var mat = createFn();
    FAB_MAT_CACHE.set(cacheKey, mat);
    if (FAB_MAT_CACHE.size > MAX_FAB_MATS) {
      var keys = Array.from(FAB_MAT_CACHE.keys());
      for (var i = 0; i < keys.length && FAB_MAT_CACHE.size > MAX_FAB_MATS; i++) {
        var ek = keys[i], em = FAB_MAT_CACHE.get(ek);
        if (em === mat || isFabMatBound(em)) continue;
        FAB_MAT_CACHE.delete(ek);
        if (em && em.userData && !em.userData._disposed) { em.userData._disposed = true; em.dispose(); }
      }
    }
    return mat;
  }
  function clearFabMatCache() {
    FAB_MAT_CACHE.forEach(function (m) { if (m && m.userData && !m.userData._disposed) { m.userData._disposed = true; m.dispose(); } });
    FAB_MAT_CACHE.clear();
  }
  // ───── 그림에 반영 ─────
  function paintRoom(anim) {
    var wh = surfHex('wall'), fh = surfHex('floor');
    WALLS.forEach(function (w) { w.p.set(wh, anim); });
    ceilP.set(wh, anim); floorP.set(fh, anim);
    var ready = roomReady(), k = ready ? kindNow() : null, cur = k ? curtainNow() : null;
    var dr = k === 'double' || k === 'drape', sh = k === 'double' || k === 'sheer', bl = k === 'blind', gon = GLS.k > 0.001, key, o;
    SHMATS.forEach(function (m) { tint(m, sheerHex(), anim); });
    tickMat.color.set(S.night ? 0xffffff : INK); tickMat.opacity = 0;      // 408번: 프레넬 유리 반사 적용으로 만화 빗금 숨김
    for (key in POOL) {
      o = POOL[key];
      if (o.kind === 'glass') { o.m.visible = o.g.visible = o.t.visible = o.live && gon; if (o.portal) { o.portal.visible = o.live && gon; o.pRail.visible = o.live && gon && railOnNow() && !(o.ver > 0); o.pArch.visible = o.live && gon && !(o.ver > 0); if (o.glRefl) o.glRefl.visible = o.live && gon; } }
      else if (o.kind === 'set') {
        var odV = C.openDir === 'left' || C.openDir === 'right' ? C.openDir : 'both';
        o.l.m.visible = o.gl.visible = o.live && dr && odV !== 'right'; o.r.m.visible = o.gr.visible = o.live && dr && odV !== 'left'; o.rail.visible = o.live && dr; o.sh.visible = o.rail2.visible = o.gs.visible = o.live && sh; o.gs2.visible = o.live && sh && odV === 'both'; o.shId.visible = k === 'sheer'; o.zone.visible = o.live && !bl;      // 351·396번: 한 장 커튼은 해당 쪽만 표시
        o.l.p.set(o.live && dr && cur ? cur.l : null, anim); o.r.p.set(o.live && dr && cur ? cur.r : null, anim);
        if (o.live && dr && cur) {
          var dFab = LAYER.drape, dRec = PBR_OPT.recipeFromLayer(dFab, 'drape');
          var dSig = JSON.stringify([dRec.id, dRec.baseHex, dRec.surface, dRec.gloss, dRec.weave, dRec.optics, dRec.light]);
          [['l', o.l], ['r', o.r]].forEach(function (pair) {
            var side = pair[0], dp = pair[1];
            if (dp.pbrSig === dSig && dp.m.material && dp.m.material.userData.pbrManaged && !isMatStale(dp.m.material)) return;
            dp.m.material = getCachedFabMat(key + ':' + side + '|' + dSig, function () { return PBR_OPT.createMat(dRec, { hasFoldAO: true }); });
            dp.pbrSig = dSig;
          });
        } else {
          [o.l, o.r].forEach(function (dp) { if (dp.m.material !== dp.p.mat) { dp.m.material = dp.p.mat; dp.pbrSig = ''; } });
        }
        if (o.live && sh) {
          var sFab = LAYER.sheer || { hex: sheerHex(), name: '속커튼' }, sl0 = lvNow(), sRec = PBR_OPT.recipeFromLayer(sFab, 'sheer', sl0);
          var sSig = JSON.stringify([sRec.id, sRec.baseHex, sRec.weave, sRec.light]);
          if (o.shPbrSig !== sSig || !o.sh.material.userData.pbrManaged || isMatStale(o.sh.material)) {
            o.sh.material = getCachedFabMat(key + ':sh|' + sSig, function () { return PBR_OPT.createMat(sRec, { hasFoldAO: true }); });
            o.shPbrSig = sSig;
          }
        } else if (o.sh.material !== o.shBase) { o.sh.material = o.shBase; o.shPbrSig = ''; }
        if (o.shE) o.shE.visible = !(o.sh.material && o.sh.material.userData && o.sh.material.userData.pbrManaged);      // 419번: 광학 PBR 속지 중앙·가장자리 검은 윤곽선 제거
      } else {
        o.m.visible = o.cas.visible = o.zone.visible = o.live && bl; o.m2.visible = o.live && bl && o.band;
        o.p.set(o.live && bl && cur ? cur.r : null, anim); o.ps.set(o.live && bl && cur ? cur.r : null, anim);
        if (o.live && bl && cur) {
          var bFab = LAYER.blind, bCat = bkNow(), bRec = PBR_OPT.recipeFromLayer(bFab, bCat);
          var bSig = JSON.stringify([bRec.id, bRec.category, bRec.baseHex, bRec.weave, bRec.pat, bRec.surface, bRec.gloss, bRec.light]);
          var bStale = SLAT[bCat] ? isMatStale(o.sm.material) : (isMatStale(o.m.material) || isMatStale(o.sm.material));
          if (o.pbrSig !== bSig || bStale) {
            o.pbrSig = bSig;
            if (SLAT[bCat]) {
              o.sm.material = getCachedFabMat(key + ':bsm|' + bSig, function () { var m = PBR_OPT.createMat(bRec, { hasFoldAO: false }); m.vertexColors = bCat === 'wood'; return m; });      // 485·502번: 우드 날개마다 밝기(꼭짓점 색 slK) + 캐시 재사용
              if (o.m.material !== o.p.mat) o.m.material = o.p.mat;
              if (o.mat2 !== o.mat2Base) { o.mat2 = o.mat2Base; o.m2.material = o.mat2; o.m4.material = o.mat2; }
            } else {
              o.m.material = getCachedFabMat(key + ':bm|' + bSig, function () { return PBR_OPT.createMat(bRec, { hasFoldAO: false }); });
              o.sm.material = getCachedFabMat(key + ':bsmc|' + bSig, function () { return K_BAND_COPY(bRec); });
              o.mat2 = getCachedFabMat(key + ':b2|' + bSig, function () { return PBR_OPT.createCombiSheerBandMat(bRec); });
              o.m2.material = o.mat2; o.m4.material = o.mat2;
            }
          }
        } else {
          if (o.m.material !== o.p.mat) o.m.material = o.p.mat;
          if (o.sm.material !== o.ps.mat) o.sm.material = o.ps.mat;
          if (o.mat2 !== o.mat2Base) { o.mat2 = o.mat2Base; o.m2.material = o.mat2; o.m4.material = o.mat2; }
          o.pbrSig = '';
        }
        o.m.layers.set(o.m.material && o.m.material.transparent ? 5 : 0);      // 420번: 비침 롤스크린은 바깥 다음 Layer 5에서 합성
      }
    }
    function K_BAND_COPY(rec) { return PBR_OPT.createMat(rec, { hasFoldAO: false }); }
    paintSheer(); MAT.apply(); PBR_OPT.markSceneDirty(); PBR_OPT.markShadowDirty(); PBR_OPT.markBounceDirty(); ltAll();
    invalidate();
  }
  function colorOf(k, cur) {
    if (k === 'wall' || k === 'floor') return surfHex(k);
    if (k === 'curtain') return kindNow() === 'sheer' ? (LAYER.sheer ? sheerHex() : null) : cur ? cur.r : null;
    var it = k.charAt(0) === 'f' ? itemOf(+k.slice(1)) : null;
    return it ? it.hex : null;      // 색을 재지 않은 가구는 빗금
  }
  function slices(sh) {      // 넓이대로 네모를 나눈다 — 큰 것부터
    var keys = Object.keys(sh).sort(function (a, b) { return sh[b] - sh[a]; }), x = 0, y = 0, w = 100, h = 100, rest = 1, out = [];
    keys.forEach(function (k, i) {
      var f = i === keys.length - 1 ? 1 : sh[k] / rest, r;
      if (w >= h) { r = [x, y, w * f, h]; x += w * f; w -= w * f; } else { r = [x, y, w, h * f]; y += h * f; h -= h * f; }
      rest -= sh[k]; out.push({ k: k, r: r });
    });
    return out;
  }
  var PIECES = {};

  // ───── 칩 ─────
  var IC = {      // 작은 그림: 일반 주름 · 나비주름(앞에서 본 커튼) · 결(실제 앱은 결 사진)
    wave: '<svg viewBox="0 0 48 48"><path d="M6 9H42M9 9V39M15 9V39M21 9V39M27 9V39M33 9V39M39 9V39M6 39q3 3 6 0t6 0t6 0t6 0t6 0t6 0"/></svg>',
    nabi: '<svg viewBox="0 0 48 48"><path d="M6 9H42M9 9L12 16L15 9M12 9V39M12 16L8 39M12 16L16 39M21 9L24 16L27 9M24 9V39M24 16L20 39M24 16L28 39M33 9L36 16L39 9M36 9V39M36 16L32 39M36 16L40 39"/></svg>',
    smooth: '<svg viewBox="0 0 48 48"><path d="M6 15c12-4 24-4 36 0M6 25c12-4 24-4 36 0M6 35c12-4 24-4 36 0" opacity=".45"/></svg>',
    weave: '<svg viewBox="0 0 48 48"><path d="M6 11H42M6 17H42M6 23H42M6 29H42M6 35H42M6 41H42M11 6V42M17 6V42M23 6V42M29 6V42M35 6V42M41 6V42" opacity=".5"/></svg>',
    soft: '<svg viewBox="0 0 48 48"><path d="M10 10h.01M20 12h.01M31 9h.01M40 13h.01M14 21h.01M25 20h.01M36 22h.01M9 30h.01M20 31h.01M30 29h.01M41 32h.01M14 40h.01M26 39h.01M37 41h.01" stroke-width="4" stroke-linecap="round" opacity=".55"/></svg>',
    linen: '<svg viewBox="0 0 48 48"><path d="M6 12H42M6 19H20M24 19H42M6 26H42M6 33H14M18 33H42M6 40H42M13 6V42M27 6V42M37 6V42" opacity=".45"/><path d="M20 19H24M14 33H18" stroke-width="2.5"/></svg>',
    thick: '<svg viewBox="0 0 48 48"><path d="M6 13H42M6 24H42M6 35H42" stroke-width="4" opacity=".4"/></svg>'
  };
  var TI = { zoom: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.25 5.25"/></svg>' };      // 가까이 보기(돋보기)
  var GAP = '<i class="gap"></i>';

  // ───── 아래 선반(고르기) · 왼쪽 위 칸 ─────
  var traySig = '', shapeSig = '';
  var laySig = '', kindSig = '', candsSig = '';
  // ───── 500번(결정 #791 2-1): 입체 방 안 비교 후보(최대 3안 · 구성 포함) & 즉시 원단 교체 ─────
  var CMP_COMP_KO = { double: '이중 커튼', drape: '겉커튼만', sheer: '속커튼만', blind: '블라인드' };
  function cmpNormComp(c) {
    if (c === 'drape_only' || c === 'drape') return 'drape';
    if (c === 'sheer_only' || c === 'sheer') return 'sheer';
    if (c === 'blind_only' || c === 'blind') return 'blind';
    return 'double';
  }
  function cmpSlotsOf(comp) {
    var k = cmpNormComp(comp);
    return k === 'double' ? ['drape', 'sheer'] : (k === 'blind' ? ['blind'] : (k === 'sheer' ? ['sheer'] : ['drape']));
  }
  function cmpCleanRef(ref) {
    return ref && ref.fabricId ? { fabricId: String(ref.fabricId), colorName: ref.colorName != null ? String(ref.colorName) : '' } : null;
  }
  function cmpCloneSlot(s) {
    var it = (s && s.items) || {};
    return { comp: cmpNormComp(s && s.comp), items: { drape: cmpCleanRef(it.drape), sheer: cmpCleanRef(it.sheer), blind: cmpCleanRef(it.blind) } };
  }
  function cmpSlotEq(a, b) {
    if (!a || !b || cmpNormComp(a.comp) !== cmpNormComp(b.comp)) return false;
    return cmpSlotsOf(a.comp).every(function (k) {
      var x = a.items && a.items[k], y = b.items && b.items[k];
      if (!x && !y) return true;
      return !!(x && y && x.fabricId === y.fabricId && (x.colorName || '') === (y.colorName || ''));
    });
  }
  function cmpResolveFab(ly, ref) {
    if (!ref || !ref.fabricId || !OPTS || !OPTS.compare || typeof OPTS.compare.resolveFabric !== 'function') return null;
    try {
      var f = OPTS.compare.resolveFabric(ly, ref);
      if (!f) return null;
      return enrichAppFab({
        id: f.id || ref.fabricId, colorName: f.colorName || ref.colorName || '', name: clean(f.name), colorLabel: clean(f.colorLabel || f.name),
        shelf: clean(f.shelf || ''), hex: hexOk(f.hex), density: f.density || null, blackout: f.blackout || null,
        wide: f.wide != null ? !!f.wide : null, blindKind: f.blindKind || null, texture: f.texture || null,
        material: f.material || null, gloss: f.gloss || null, optics: f.optics || null, blindLight: f.blindLight || null,
        aluKind: f.aluKind || null, woodFinish: f.woodFinish || null, weave: weaveOf(f.weave), weaveRaw: f.weave || null,
        pat: patOf(f.pat), band: Array.isArray(f.band) && f.band[0] > 0 && f.band[1] > 0 ? [f.band[0], f.band[1]] : null,
        slat: num(f.slat) && f.slat >= 0.01 && f.slat <= 0.1 ? +f.slat : null
      }, { fabricId: f.id || ref.fabricId, colorName: f.colorName || ref.colorName || '' });
    } catch (e) { return null; }
  }
  function cmpSlotReady(slot) {
    if (!slot) return false;
    return cmpSlotsOf(slot.comp).some(function (k) { return !!(slot.items && slot.items[k] && slot.items[k].fabricId); });
  }
  function cmpApplyLive(doRender) {
    if (!CMP.on || !CMP.list.length) return;
    var cur = CMP.list[CMP.idx] || CMP.list[0];
    A.kind = cur.comp;
    ['drape', 'sheer', 'blind'].forEach(function (ly) {
      var ref = cur.items[ly];
      var fObj = ref ? cmpResolveFab(ly, ref) : null;
      LAYER[ly] = fObj;
      LAYER_BASE[ly] = fObj;
      BPREV[ly] = false;
      if (ref) CMP.rem[ly] = cmpCleanRef(ref);
    });
    if (cur.comp === 'blind') {
      var bf = LAYER.blind, bk = bf && BKM[bf.blindKind] || null;
      BKFIX = !!bk;
      if (bk) A.bkind = bk; else if (!A.bkind) A.bkind = 'combi';
      S.part = 'drape';
    } else {
      BKFIX = false;
      if (LAYER.sheer && LVD[LAYER.sheer.density] != null) C.sl = LVD[LAYER.sheer.density];
      if (cur.comp === 'sheer') S.part = 'sheer';
      else if (cur.comp === 'drape') S.part = 'drape';
    }
    MEMI = { d: !!(LAYER.drape && LAYER.drape.shape), s: !!(LAYER.sheer && LAYER.sheer.shape) };
    if (doRender !== false) { if (kindKey() === lastKind) openGeo(); sharesDirty = true; render(); }      // 502번(4층): 구성이 바뀌면 render()의 layout()이 전체를 다시 지으므로 선행 openGeo() 생략
  }
  function cmpSwitch(idx) {
    if (!CMP.on || idx < 0 || idx >= CMP.list.length) return;
    CMP.idx = idx;
    S.kopen = false;
    cmpApplyLive(true);
    showNote('안 ' + (idx + 1) + ' · ' + (CMP_COMP_KO[CMP.list[idx].comp] || '') + '(으)로 바꿔 걸었습니다.');
  }
  function cmpDelete(idx) {
    if (!CMP.on || CMP.list.length <= 1 || idx < 0 || idx >= CMP.list.length) return;
    CMP.list.splice(idx, 1);
    if (CMP.idx >= CMP.list.length) CMP.idx = CMP.list.length - 1;
    else if (idx < CMP.idx) CMP.idx--;
    S.kopen = false;
    cmpApplyLive(true);
    showNote('안 ' + (idx + 1) + '을 비교 목록에서 뺐습니다.');
  }
  function cmpSyncComp(newKind) {
    if (!CMP.on || !CMP.list.length) return;
    var cur = CMP.list[CMP.idx], nc = cmpNormComp(newKind);
    cur.comp = nc;
    cmpSlotsOf(nc).forEach(function (ly) {
      if (!cur.items[ly] && CMP.rem[ly]) cur.items[ly] = cmpCleanRef(CMP.rem[ly]);
    });
    cmpApplyLive(false);
    showNote('안 ' + (CMP.idx + 1) + ' 구성을 ' + (CMP_COMP_KO[nc] || '') + '(으)로 바꿨습니다.');
  }
  function cmpOpenPick(mode, focusLy) {
    if (!CMP.on || !OPTS || !OPTS.compare || typeof OPTS.compare.openPicker !== 'function') return;
    var isAdd = mode === 'add';
    if (isAdd && CMP.list.length >= 3) return;
    var cur = CMP.list[CMP.idx] || { comp: kindNow() || 'double', items: { drape: null, sheer: null, blind: null } };
    var focus = focusLy || (cur.comp === 'blind' ? 'blind' : (S.part === 'sheer' ? 'sheer' : 'drape'));
    OPTS.compare.openPicker({
      mode: isAdd ? 'add' : 'replace',
      candNo: isAdd ? CMP.list.length + 1 : CMP.idx + 1,
      comp: cur.comp,
      focusSlot: focus,
      items: cmpCloneSlot(cur).items,
      onApply: function (res) {
        if (!ALIVE || !CMP.on || !res) return;
        var nextSlot = cmpCloneSlot({ comp: res.comp, items: res.items });
        ['drape', 'sheer', 'blind'].forEach(function (k) { if (nextSlot.items[k]) CMP.rem[k] = cmpCleanRef(nextSlot.items[k]); });
        if (isAdd && CMP.list.length < 3) {
          CMP.list.push(nextSlot);
          CMP.idx = CMP.list.length - 1;
          S.part = nextSlot.comp === 'sheer' ? 'sheer' : 'drape';
          cmpApplyLive(true);
          showNote('안 ' + (CMP.idx + 1) + '(' + (CMP_COMP_KO[nextSlot.comp] || '') + ')을 추가해 바로 걸었습니다.');
        } else {
          CMP.list[CMP.idx] = nextSlot;
          if (res.activeSlot === 'sheer' && (nextSlot.comp === 'double' || nextSlot.comp === 'sheer')) S.part = 'sheer';
          else S.part = nextSlot.comp === 'sheer' ? 'sheer' : 'drape';
          cmpApplyLive(true);
          showNote('안 ' + (CMP.idx + 1) + ' 원단을 바로 바꿔 걸었습니다.');
        }
      }
    });
  }
  function cmpInit(I) {
    var on = !I.guest && !I.build && !I.finish && !!(OPTS && OPTS.compare);
    CMP = { on: on, list: [], idx: 0, rem: { drape: null, sheer: null, blind: null } };
    if (!on) return;
    FIXED = false;      // 500번: 비교 모드에서는 이미 원단이 있는 방에서도 '구성 바꾸기' 항상 열림
    var curItems = {
      drape: LAYER.drape && LAYER.drape.id ? { fabricId: LAYER.drape.id, colorName: LAYER.drape.colorName || '' } : null,
      sheer: LAYER.sheer && LAYER.sheer.id ? { fabricId: LAYER.sheer.id, colorName: LAYER.sheer.colorName || '' } : null,
      blind: LAYER.blind && LAYER.blind.id ? { fabricId: LAYER.blind.id, colorName: LAYER.blind.colorName || '' } : null
    };
    var curSlot = cmpCloneSlot({ comp: I.kind || kindNow() || 'double', items: curItems });
    ['drape', 'sheer', 'blind'].forEach(function (k) { if (curSlot.items[k]) CMP.rem[k] = cmpCleanRef(curSlot.items[k]); });
    var saved = Array.isArray(OPTS.compare.slots) ? OPTS.compare.slots.slice(0, 3).map(cmpCloneSlot) : [];
    if (saved.length) {
      var foundIdx = -1;
      for (var i = 0; i < saved.length; i++) { if (cmpSlotEq(saved[i], curSlot)) { foundIdx = i; break; } }
      if (foundIdx >= 0) { CMP.list = saved; CMP.idx = foundIdx; }
      else { CMP.list = [curSlot].concat(saved).slice(0, 3); CMP.idx = 0; }
    } else {
      CMP.list = [curSlot]; CMP.idx = 0;
    }
    CMP.list.forEach(function (s) {
      ['drape', 'sheer', 'blind'].forEach(function (k) { if (!CMP.rem[k] && s.items[k]) CMP.rem[k] = cmpCleanRef(s.items[k]); });
    });
    cmpApplyLive(false);
  }
  var NUM = { key: null, i: 0, buf: '', ent: null };
  var FLD = { room: ['가로', '깊이', '높이'], win: ['가로', '높이', '바닥에서'], box: ['바닥에서', '깊이', '길이'] };      // 박스 길이: 손대지 않으면 벽 길이 — 벽 끝에서 벽 끝까지가 아닐 때만 고쳐 적는다 · 303번: 결정 #413 낱말(공간 세로 → 깊이, 창 세로 → 높이, 박스 앞뒤 폭 → 깊이)
  var KEYS = '<div class="keys" id="r3d-keys">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go'].map(function (k) {
    return '<button type="button" class="key' + (k === 'go' ? ' go' : k === 'del' ? ' del' : '') + '" data-key="' + k + '"' + (k === 'del' ? ' aria-label="지우기"' : '') + '>' + (k === 'go' ? '<span>다음 →</span>' : k === 'del' ? '←' : k) + '</button>';
  }).join('') + '</div>';
  var recSig = '', qSig = '', fldSig = '';
  var headSig = '';
  // 속커튼을 볼 때 — 겉커튼은 양옆으로 걷히고(낮의 모습), 고른 벌의 창 앞으로 다가간다. 나오면 되돌린다
  var OPENED = false, OPID = 0, ZT = 0, ZID = 0;
  function normPart() { var k = kindNow(); if (k === 'sheer') S.part = 'sheer'; else if (k !== 'double') S.part = 'drape'; else if (!S.part) S.part = 'drape'; }
  function syncOpen() {
    var want = sheerMode() && kindNow() === 'double', id, a;
    if (want && !OPENED) { OPENED = true; id = ++OPID; C.open0 = C.open; a = C.open; tween(800, function (k) { if (id === OPID) { C.open = a + (1 - a) * k; openGeo(); } }); }      // 381번: 커튼만
    else if (!want && OPENED) { OPENED = false; id = ++OPID; a = C.open; var b = C.open0 != null ? C.open0 : 0.55; tween(800, function (k) { if (id === OPID) { C.open = a + (b - a) * k; openGeo(); } }); }      // 381번
  }
  function restoreOpen() { if (OPENED) { OPENED = false; OPID++; C.open = C.open0 != null ? C.open0 : 0.55; } }
  var lastKind = null;
  function kindKey() { var k = roomReady() ? kindNow() : null; return k === 'blind' ? k + ':' + bkNow() + (BK[bkNow()].band ? ':' + bandNow().join('/') : SLAT[bkNow()] ? ':' + glowNow() + ':' + slatP(bkNow()) : '') : k; }      // 구성(블라인드는 종류까지) — 바뀌면 방을 다시 짓는다
  function render(anim) {
    ltSync(); sunSync();      // 360번: 해가 켜졌는지(옛 바닥 빛을 끌지)
    if (CURI && CURI.need && !CURI.hand && S.step === 'cur' && roomReady() && kindNow() && kindNow() !== 'blind' && groups().length === 1) seedCur(groups()[0], CURI.w, CURI.h);      // 266번: 커튼 크기를 손대기 전에는 품목 크기로(측정에서 창 · 박스 · 높이가 바뀐 것을 따라감) — 그릴 수 없는 만큼은 처음부터 견적 차이로
    if (S.q === 'fur' && P && P.furs && !A.fur && !BLD) { var fl = P.furs;      // 263번: 짓기에서는 '다음'을 눌러야 놓인다(panelNext)
      P.furs = null; fl.forEach(function (t) { var it = addFur(t.t, null, null, t.w && t.d && t.h ? t : null); if (t.hex && !it.hex) { it.hex = t.hex; it.cn = t.cn || '측정한 색'; } }); buildFurs(); sharesDirty = true; }      // 258번: 앱에서 색만 잰 가구(치수 없음)는 흔한 규격으로 놓이고 잰 색이 입혀진다
    var kn = kindKey();
    if (kn !== lastKind) { lastKind = kn; layout(); }      // 구성이 바뀌면 레일 · 블라인드 자리를 다시 짓는다
    normPart(); syncOpen(); syncZoom(); lampGo(anim);
    paintRoom(anim !== false);
    if (sharesDirty) { sharesDirty = false; if (BOARD_ON) measure(); }      // 502번(4층): 444번 숨긴 조각보 readPixels 스톨 · paintRoom 2중 실행 제거
    if (BOARD_ON) paintBoard();
    paintUI();
  }
  // ───── 담기 · 되돌리기 · 공간 바꾸기 ─────
  function pack(full) {
    if (LT.dirty && !GUEST && !QUICK) C.lt = { out: Math.round(LT.tg * 1000) / 1000, k: LT.k, br: Math.round(LT.br * 100) / 100 /* 391번 */, on: LT.touched ? LT.on : null, cf: LT.cf != null ? LT.cf : null, cove: LT.cove ? 1 : 0 /* 389번 */, mo: LT.mo != null ? LT.mo : null, hr: LT.hr != null ? LT.hr : null, wx: LT.wx /* 390번 */ };      // 364번 · 389번 · 390번 · 391번: 달 · 시간 · 날씨 · 간접등 · 밝기
    var g = GT, o = { R: g ? { W: g[0], D: g[1], H: g[2], T: R.T } : R, WINS: winsNow(), C: C, boxes: BOXES.map(function (b, i) { return { on: b.on, h: g ? g[3 + i * 2] : b.h, d: g ? g[4 + i * 2] : b.d, len: b.len, at: b.at }; }), A: A, P: P, wall: S.wall, floor: S.floor, seq: S.seq, DELTA: DELTA,
      items: S.items.map(function (i) { return { id: i.id, type: i.type, w: i.w, h: i.h, d: i.d, si: i.si, hc: i.hc, x: i.x, z: i.z, wall: i.wall, rot: i.rot, hex: i.hex, cn: i.cn, m: i.m, m0: i.m0, gap: i.gap, face: i.face, sh: i.sh }; }) };      // 344번: face 돌린 방향
    if (full) { o.step = S.step; o.q = S.q; o.view = S.view; o.part = S.part; o.cmp = S.cmp; }
    return JSON.stringify(o);
  }
  function unpack(s) {
    var o = JSON.parse(s), k;
    glideId++; GT = null; P = o.P || null;
    for (k in o.R) if (o.R[k] !== null && isFinite(o.R[k])) R[k] = o.R[k]; WINS.length = 0; o.WINS.forEach(function (w) { WINS.push(w); }); S.wsel = 0; S.csel = 0; o.boxes.forEach(function (b, i) { var t = BOXES[i]; t.tk++; t.on = b.on; t.k = b.on ? 1 : 0; t.h = b.h; t.d = b.d; t.len = b.len == null ? null : b.len; t.at = b.at == null ? null : b.at; }); for (k in o.C) C[k] = o.C[k]; for (k in o.A) A[k] = o.A[k]; runnerReset(); SLID++; SLV = C.slit; HEMID++; HEMV = C.lead ? 0 : 1; DHEMV = C.dlead ? 0 : 1;
    RISE.k = A.room ? 1 : 0; GLS.k = A.win ? 1 : 0;
    ['wall', 'floor', 'seq', 'items'].forEach(function (key) { S[key] = o[key] === undefined ? null : o[key]; });
    DELTA = o.DELTA ? JSON.parse(JSON.stringify(o.DELTA)) : {};      // 258번: 손으로 바꾼 크기(cm) — 되돌리기도 따라간다
    if (!S.items) S.items = [];
    S.items.forEach(function (it) { if (it && it.x0 == null) { it.x0 = it.x; it.z0 = it.z; it.rot0 = it.rot || 0; it.gap0 = it.gap || 0; } });      // 417번: 기존 저장 가구 초기 자리 보정
    if (o.step) { S.step = o.step; S.q = o.q; S.view = o.view; if (o.part) S.part = o.part; if (o.cmp != null) S.cmp = o.cmp; }
    if (S.sel && S.sel.fur != null && !itemOf(S.sel.fur)) S.sel = null;
    NUM.key = null;
  }
  var SW = 1, SH = 1, tA = new THREE.Vector3(), pA = new THREE.Vector3(), tB = new THREE.Vector3(), tgt = new THREE.Vector3(), tmp = new THREE.Vector3();
  var FC = { p: new THREE.Vector3(), t: new THREE.Vector3(), on: false, key: '' };      // 속커튼 · 고르기 볼 때 다가갈 자리(벌을 바꾸면 부드럽게 옮겨 간다)
  // 치수 글자와 손잡이 — 지금 순서의 것만 뜬다 (재기: 방 · 창 / 고르기: 커튼 자리)
  var OV = {}, LABEL = { rw: '공간 가로', rd: '공간 깊이', wl: '창 가로', wr: '창 가로', wt: '창 위', wb: '창 아래', ct: '커튼 다는 높이', cb: '커튼 길이', cs: '커튼 폭', cr: '커튼 폭 오른쪽 끝', co: '여닫기', cl: '여닫기 왼쪽 자락', fh: '가구 높이', bx: '커튼박스 자리' };
  ['dw', 'dd', 'dn', 'df', 'dg', 'b1', 'b2', 'dc'].forEach(function (k) { var el = document.createElement('span'); el.className = 'dim'; over.appendChild(el); OV[k] = el; });
  Object.keys(LABEL).forEach(function (k) { var el = document.createElement('button'); el.className = 'grip' + (/^(ct|cb|cs|cr|co|cl)$/.test(k) ? ' hg pt' : ''); el.type = 'button'; el.dataset.grip = k; el.setAttribute('aria-label', LABEL[k]); over.appendChild(el); OV[k] = el; });
  // ───── 292번(결정 #484): 가장자리 잡기 — 선택 화면에서 커튼 · 블라인드의 가장자리 어디든 잡고 끈다. 평소에는 아무것도 안 보인다 ─────
  // HG.sig: 손잡이가 놓인 장면(바뀌면 잠깐 보여 준다) · t / nt: 사라지는 때를 재는 시계 · HGK: 가장자리 잡기를 따르는 손잡이
  var HG = { sig: '', t: 0, nt: 0 }, HGK = ['ct', 'cb', 'cs', 'cr', 'co', 'cl', 'bx'];
  var v3 = new THREE.Vector3();
  var OUTWARM = false;      // 450번 창밖 무대 세트를 미리 한 번 그렸나
  function syncOrbitDpr(wantFast) {      // 508번(4층): 화면 회전·핀치 중에만 화소 배율을 일시 낮추고 멈추면 즉시 원본 복원(1층 빛 값 0.00% 동일)
    var on = !!(wantFast && ORBIT_DPR_OPT && !QUICK && !CALM && !LT.snap);
    if (on) {
      if (!orbitDprActive) {
        var cur = renderer.getPixelRatio();
        if (cur > ORBIT_DPR_CAP + 0.01) {
          orbitSavedDpr = cur;
          orbitDprActive = true;
          renderer.setPixelRatio(ORBIT_DPR_CAP);
          if (SW > 1 && SH > 1) renderer.setSize(SW, SH, false);
          return true;
        }
      }
      return false;
    }
    if (orbitDprActive) {
      orbitDprActive = false;
      var back = orbitSavedDpr > 0 ? orbitSavedDpr : (IS_TABLET ? Math.min(window.devicePixelRatio || 1, 1.55) : Math.min(window.devicePixelRatio || 1, 2));
      orbitSavedDpr = 0;
      renderer.setPixelRatio(back);
      if (SW > 1 && SH > 1) renderer.setSize(SW, SH, false);
      return true;
    }
    return false;
  }
  function frame(now) {
    var opMv = OPDUE;      // 빛 장부 9a(탭 재기 '커튼 여닫기'): 커튼 손잡이를 끄는 장 — 아래 반사 지도 6면 찍기에 짓는 움직임(450번)과 같은 간격
    if (OPDUE) { OPDUE = false; if (ALIVE) { IN_OPDUE = true; try { openGeo(); syncOpen(); paintUI(); } finally { IN_OPDUE = false; } } }
    raf = 0; if (tweens.length) SUN.dirty = true;
    for (var i = tweens.length - 1; i >= 0; i--) {
      var t = tweens[i], k = Math.min(1, (now - t.t0) / t.dur);
      t.fn(ease(k)); if (k >= 1) { tweens.splice(i, 1); if (t.done) t.done(); }
    }
    scene.scale.set(FL.w, 1, FL.d);
    updateCam(); updateOver(); sunSync();
    var orbiting = !!(drag && drag.type === 'look' && drag.moved) || PINCH.size >= 2;      // 508번(4층): 실제 회전 이동·두 손가락 확대 중에만 동적 해상도·경량 속지 배경
    syncOrbitDpr(orbiting);
    if (SUN.dirty) { var smGap = LT.flow || QUICK ? 0 : (PBR_OPT.IS_TABLET ? 32 : 16); if (SUN.mv && smGap > 0 && now - (SUN.t || 0) < smGap) { if (!SUN.later) SUN.later = setTimeout(function () { SUN.later = 0; invalidate(); }, smGap + 2); } else { SUN.mv = false; SUN.t = now; SUN.dirty = false; WALLS.forEach(function (w, i) { SUN.lit[i] = w.n.dot(SUN.d) > 0.05; }); PBR_OPT.markShadowDirty(); } }
    var outReady = ensureOutside(), hasGl = GLS.k > 0.001 && WINS.length > 0;
    if (outReady && !hasGl && !OUTWARM && !tweens.length && !QUICK) {      // (450번 · 12-11 사장님 "창문 만들 때 렉"): 창이 뚫리기 전 멈춘 때에 창밖 무대 세트를 작은 판과 화면에 한 번씩 그려 둠 — 처음 그릴 때의 0.25~0.45초 멈춤이 창이 올라오는 움직임에 끼지 않게. 화면에 그린 것은 바로 아래 clear가 지움
      OUTWARM = true; var wrt = new THREE.WebGLRenderTarget(64, 64, { stencilBuffer: true });
      renderer.setRenderTarget(wrt); outReady.render(renderer, cam, renderer.toneMappingExposure, true, 1);
      renderer.setRenderTarget(null); outReady.render(renderer, cam, renderer.toneMappingExposure, false, 1); wrt.dispose();
    }
    var dragMv = !!(drag && (drag.type === 'fur' || drag.type === 'win') && drag.moved);
    var shMv = tweens.length > 0 || opMv || dragMv;
    PBR_OPT.updateBounceEnv({ W: R.W * FL.w, D: R.D * FL.d, H: R.H, WINS: WINS, wallHex: surfHex('wall'), floorHex: surfHex('floor'), WALLS: WALLS, WG: WG, ceil: ceil, POOL: POOL, furRoot: furRoot, hemDim: hemDim, dimW: dimW, dimD: dimD, outside: outReady, hasGlass: hasGl, moving: shMv }, !!QUICK);      // 450·502·503·505번 moving + POOL 직접 순회 + 해법 A
    var sheerBgSig = [scnNow(), flrNow(), (+LT.out || 0).toFixed(3), (+LT.wxv || 0).toFixed(2), (+moDraw()).toFixed(2), (+hrDraw()).toFixed(2), (+LT.onv || 0).toFixed(3), (+LT.covev || 0).toFixed(3), (+LT.brv || 0).toFixed(2), (+LT.kv || 0).toFixed(2), A.dir, C.sash, C.rail ? 1 : 0, C.mold ? 1 : 0, C.ver ? 1 : 0, R.W, R.D, R.H, (+FL.w || 0).toFixed(3), (+FL.d || 0).toFixed(3), (+RISE.k || 0).toFixed(3), (+GLS.k || 0).toFixed(3), surfHex('wall'), surfHex('floor'), BOXES.map(function (b) { return (b.on ? 1 : 0) + ':' + (+b.k || 0).toFixed(2) + ':' + b.h + ':' + b.d; }).join(','), WINS.map(function (w) { return w.wall + ',' + (+w.x || 0).toFixed(2) + ',' + (+w.w || 0).toFixed(2) + ',' + (+w.sill || 0).toFixed(2) + ',' + (+w.top || 0).toFixed(2); }).join(';')].join('|');
    PBR_OPT.renderSheerBackdrop({ POOL: POOL, furRoot: furRoot, hemDim: hemDim, scene: scene, cam: cam, outside: outReady, hasGlass: hasGl, moving: shMv, orbiting: orbiting, bgSig: sheerBgSig });      // 418·420·503·507·508번: 속지 뒤 3D 샷시·난간·창밖 무대 세트 통째 흐림 패스(캐시 적중 시 0ms · 회전 중 경량 RT)
    var gtaoStaticSig = [S.items.length, S.hideFur, kindNow(), V.t.toFixed(2), RISE.k.toFixed(2), S.items.map(function (o) { return o.x.toFixed(2) + ',' + o.z.toFixed(2) + ',' + (+o.rot || 0).toFixed(2) + ',' + o.w + ',' + o.d + ',' + o.h + (o.grow != null ? 'g' : ''); }).join(';')].join('|');      // #275: 가구 자리 · 돌림 · 크기가 바뀌어도 다시 찍음
    var gtaoCurtSig = [C.open.toFixed(3), C.sopen.toFixed(3), C.slit.toFixed(3)].join('|');
    var curtMoving = !!(opMv || CURT_FAST || tweens.length > 0 || (drag && drag.type === 'grip' && (drag.id === 'co' || drag.id === 'cl')));
    var curDpr = renderer.getPixelRatio();      // 508번(4층): 회전 배율 전환 시 구석 그늘 화면 크기(uRedamAOInv) 즉시 동기화
    var gtaoSt = PBR_OPT.prepareGTAO({ cam: cam, now: now, w: Math.round(SW * curDpr), h: Math.round(SH * curDpr), quick: !!QUICK, calm: !!CALM, moving: tweens.length > 0 || !!LT.flow || !!(drag && drag.type === 'look'), curtMoving: curtMoving, curtSig: gtaoCurtSig, hemDim: hemDim, sceneSig: gtaoStaticSig, ceilY: R.H, coveK: LMP.coveK || 0, roomW: R.W * FL.w, roomD: R.D * FL.d });      /* 빛 장부 9b-1: 방 모양 구석 그늘(light3d.js redamBoxOcc) */      // 427번: 정지 200ms 뒤 1장 베이크 · 260ms 페이드인
    syncGtaoShadowAtten(gtaoSt.alpha * (gtaoSt.active ? PBR_OPT.gtaoShadowSwap() : 1));      // #275: 그늘이 좁으면 바닥 가짜 그림자를 그만큼 남김
    var expCfg = PBR_OPT.getExposure(), prevExp = expCfg.roomExp;
    renderer.toneMappingExposure = prevExp;
    renderer.setRenderTarget(null);
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, true);
    cam.layers.set(0);
    var lateTok = gtaoSt.active ? PBR_OPT.gtaoLateBegin([LMP.mainHaloMat, LMP.coveHaloMat]) : null;      // #275
    PBR_OPT.compositeGTAO(gtaoSt.active ? gtaoSt.alpha : 0); renderer.render(scene, cam); PBR_OPT.compositeGTAO(0);      // 1패스: 방(불투명) + 3D 샷시 + 창 구멍 스텐실 1 + 3D 난간·처마 — 빛 장부 D2: 구석 그늘은 이 그리기 안에서 재질의 퍼진 빛 몫에만(light3d.js aoHook)
    if (gtaoSt.active) PBR_OPT.gtaoLateEnd(lateTok, cam);      // 빛 장부 D2: 그린 뒤 화면 전체에 곱하던 구석 그늘(1.5패스)을 걷음 — 빛 판(천장등 · 간접등 번짐)은 전처럼 그 뒤에      // 1.5패스(427번): 스텐실=0(방 불투명 면)에만 구석 그늘 곱하기 합성
    if (outReady && hasGl) outReady.render(renderer, cam, prevExp, false, expCfg.outExp);      // 2패스: 바깥 무대 세트(스텐실 1 안쪽만, 단일 노출 기준 연동)
    renderer.toneMappingExposure = prevExp;
    cam.layers.set(5);
    renderer.render(scene, cam);      // 3패스: 유리 프레넬 반사 + 콤비 쉬어 띠 + 비침 롤 + 광학 속지
    cam.layers.set(0);
    renderer.autoClear = true;
    if (CURT_FAST && curtFramePending) {      // 505번(4층): 커튼 끌기 멈춘 뒤 180ms 후 원본 주름·구석 그늘 100% 복원
      curtFramePending = false;
      clearCurtFastTimer();
      curtFastTimer = setTimeout(function () { curtFastTimer = 0; flushCurtFast(); }, 180);
    }
    if (tweens.length || gtaoSt.fading) invalidate();
  }

  // ───── 누르기 · 끌기 ─────
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitV = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0); ray.layers.enable(4); ray.layers.enable(5);      // 293·420번: Layer 5(속지·비침 롤)도 눌린다
  var advT = 0;
  var BEAT = false;      // 색이 박자에 맞춰 들어가는 동안

  var OPDUE = false, IN_OPDUE = false;
  var DRAG_OPT = !/[?&]bakeA=0\b/.test((window.location && window.location.search) || '') && !/[?&]dragOpt=0\b/.test((window.location && window.location.search) || '');      // 505번(4층): 커튼 끌기 경량화(?dragOpt=0이면 끔)
  var CURT_FAST = false, CURT_RESTORE = false, curtFastTimer = 0, curtFramePending = false, lastOpenGeoT = 0;
  function clearCurtFastTimer() { if (curtFastTimer) { clearTimeout(curtFastTimer); curtFastTimer = 0; } }
  function flushCurtFast() {
    clearCurtFastTimer();
    curtFramePending = false;
    if (!CURT_FAST) return;
    CURT_FAST = false;
    if (ALIVE) { CURT_RESTORE = true; try { openGeo(); } finally { CURT_RESTORE = false; } paintUI(); invalidate(); }
  }
  function noteCurtDrag() {
    if (!DRAG_OPT || CURT_RESTORE) return;
    if (LT.snap || QUICK || CALM) {
      clearCurtFastTimer(); curtFramePending = false; CURT_FAST = false;
      return;
    }
    var nowT = performance.now();
    var isMoving = !!(IN_OPDUE || OPDUE || tweens.length > 0 || (drag && drag.type === 'grip' && (drag.id === 'co' || drag.id === 'cl')) || (nowT - lastOpenGeoT < 1200));
    lastOpenGeoT = nowT;
    if (!isMoving) return;
    CURT_FAST = true;
    curtFramePending = true;
    clearCurtFastTimer();
  }

  var NUDGE = null;
  var drag = null, ghost = null, DRAGS = { surf: 1, type: 1, cand: 1, fab: 1 };      // 끌어다 놓을 수 있는 칩
  var DRAGPT = '', PINCH = new Map(), pinch0 = null;      // 369번: 지금 끌기를 시작한 손가락 종류(touch · pen · mouse) · 383번: 두 손가락 핀치
  on('pointerdown', function (e) {
    if (e.pointerType === 'touch' && e.target === canvas && V.t > 0.5 && V.h < 0.5 && V.c < 0.5 && (!drag || (drag.type === 'look' && DRAGPT !== 'pen'))) {
      PINCH.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (PINCH.size === 2) {
        if (drag) endDrag();
        pinch0 = { d: Math.max(20, pinchDist()), ed: V.ed };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        return;
      }
    }
    if (drag) {      // 369번: 끄는 손이 아직 닿아 있으면 그대로(펜 + 손바닥 · 두 손가락). 같은 펜 · 마우스가 다시 눌렀거나, 손가락으로 끌던 중 새 첫 손가락이 닿았으면 지난 손을 뗀 기록이 빠진 것 — 놓아 주고 이 누름을 받는다
      if (!(e.pointerId === drag.pid || (e.isPrimary && e.pointerType === 'touch' && DRAGPT === 'touch'))) return;
      var d0 = drag; endDrag(); if (d0.type === 'fur' && d0.it) { d0.it.ghost = false; d0.it.gx = d0.it.gz = null; buildFurs(); } render();
    }
    DRAGPT = e.pointerType;
    var chip = e.target.closest('[data-chip]'), grip = e.target.closest('[data-grip]'), ng = e.target.closest('[data-nudge]');
    if (ng) { e.preventDefault(); nudgeStart(ng.dataset.nudge, +ng.dataset.d); return; }
    if (chip && chip.dataset.chip !== 'none') {
      if (LOCK_CHIPS[chip.dataset.chip] && !canEdit('fur')) { e.preventDefault(); lockHint(); return; }      // 391·417번: 잠금 및 단계 외 가구 편집 칩 차단
      drag = { type: 'chip', kind: chip.dataset.chip, key: chip.dataset.key, hex: chip.dataset.hex, sx: e.clientX, sy: e.clientY, moved: false, chip: chip, pid: e.pointerId };
      try { chip.setPointerCapture(e.pointerId); } catch (err) {}
    } else if (grip) {
      var gk0 = grip.dataset.grip, gt0 = /^(rw|rd)$/.test(gk0) ? 'room' : /^(wl|wr|wt|wb)$/.test(gk0) ? 'win' : gk0 === 'fh' ? 'fur' : gk0 === 'bx' ? 'box' : 'cur';
      if (LOCK_GRIPS[gk0] && !canEdit(gt0)) { e.preventDefault(); lockHint(); return; }      // 391·417번: 잠금 및 단계 외 구조 손잡이 차단
      e.preventDefault(); glideStop(); keep(); drag = { type: 'grip', id: gk0, pid: e.pointerId }; hgGrab(e);
      try { grip.setPointerCapture(e.pointerId); } catch (err) {}
    } else if (e.target === canvas && GUEST) {      // 260번: 손님용은 둘러보기만(창 · 가구를 옮기지 않음)
      e.preventDefault(); drag = { type: 'look', hit: null, sx: e.clientX, sy: e.clientY, moved: false, az0: V.az, el0: V.el, yaw0: V.yaw, hy0: V.hy, cy0: V.cy, ed0: V.ed, axis: '', pid: e.pointerId };
      canvas.style.cursor = 'grabbing'; try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    } else if (e.target === canvas) {
      e.preventDefault();
      var th = thingAt(e), it = th && th.fur != null ? itemOf(th.fur) : null, p = it && floorAt(e), wj = th && th.win != null ? th.win : (th && S.step === 'measure' && S.q === 'win' && canEdit('win') ? (th.bl != null ? th.bl : (th.cur != null && groups()[th.cur] && groups()[th.cur].js.length === 1 ? groups()[th.cur].js[0] : -1)) : -1), wh = wj >= 0 && S.step === 'measure' ? wallHit(e, WINS[wj].wall, 0) : null;
      if (it && p && canEdit('fur')) drag = { type: 'fur', it: it, sx: e.clientX, sy: e.clientY, moved: false, ox: it.x - p.x, oz: it.z - p.z, pid: e.pointerId };      // 307·391·417번: 단계 외·ENDV·잠금 중이면 둘러보기로 넘김
      else if (wh && canEdit('win')) drag = { type: 'win', j: wj, sx: e.clientX, sy: e.clientY, moved: false, ox: wh.x - WINS[wj].x, pid: e.pointerId };      // 창을 집었다
      else drag = { type: 'look', hit: th, sx: e.clientX, sy: e.clientY, moved: false, az0: V.az, el0: V.el, yaw0: V.yaw, hy0: V.hy, cy0: V.cy, ed0: V.ed, axis: '', pid: e.pointerId };
      canvas.style.cursor = 'grabbing';
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    }
  });
  on('pointermove', function (e) {
    if (PINCH.has(e.pointerId)) {
      PINCH.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (PINCH.size === 2 && pinch0 && V.t > 0.5 && V.h < 0.5 && V.c < 0.5) {
        V.ed = clamp(pinch0.ed * (pinch0.d / Math.max(20, pinchDist())), EDMIN, EDMAX);
        invalidate(); return;
      }
    }
    if (!drag || e.pointerId !== drag.pid) return;
    if (drag.type === 'grip') { gripMove(e); return; }
    var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, p;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 8) return;
      drag.moved = true;
      if (drag.type === 'look' && V.t >= 0.5 && V.h <= 0.5 && V.c <= 0.5) drag.axis = Math.abs(dy) > Math.abs(dx) * 1.25 ? 'y' : 'x';      // 383번 · 415번: 눈높이 위아래 끌기 = 앞뒤 거리
      if (drag.type === 'chip') {
        if (!DRAGS[drag.kind]) return;
        ghost = document.createElement('i'); ghost.className = 'ghost'; ghost.style.background = drag.hex;
        root.appendChild(ghost); drag.chip.classList.add('lifted'); stage.classList.add('aim');
      } else if (drag.type === 'fur') { keep(); if (S.step === 'measure' && (!S.sel || S.sel.fur !== drag.it.id)) { S.sel = { fur: drag.it.id }; paintUI(); } }
      else if (drag.type === 'win') { glideStop(); keep(); S.wsel = drag.j; if (NUM.key === 'win') NUM.hx = true; }      // 451번: 끌어 옮긴 자리도 '다음'에서 지킴
    }
    if (drag.type === 'chip') { if (ghost) ghost.style.transform = 'translate(' + (e.clientX - 28) + 'px,' + (e.clientY - 28) + 'px)'; }
    else if (drag.type === 'look') {
      PBR_OPT.setDragging(true);
      if (V.c > 0.5) V.cy = clamp(drag.cy0 - dx * 0.004, -0.95, 0.95);
      else if (V.h > 0.5) V.hy = clamp(drag.hy0 - dx * 0.004, -1.15, 1.15);
      else if (V.t < 0.5) { V.az = drag.az0 - dx * 0.006; V.el = clamp(drag.el0 + dy * 0.004, 0.28, 1.3); }
      else if (drag.axis === 'y') V.ed = clamp(drag.ed0 * Math.exp(dy * 0.0032), EDMIN, EDMAX);
      else V.yaw = clamp(drag.yaw0 + dx * 0.0012, -0.35, 0.35);
      invalidate();
    } else if (drag.type === 'win') winMove(e);
    else {
      p = floorAt(e); if (!p) return;
      var it = drag.it, x = p.x + drag.ox, z = p.z + drag.oz;
      it.ghost = V.t < 0.5 && Math.max(Math.abs(x) - R.W / 2, Math.abs(z) - R.D / 2) > 0.5;      // 417번: 눈높이에서는 실수로 방 밖 삭제되지 않게 위에서 보기(모형)에서만 허용
      if (it.ghost) { it.gx = x; it.gz = z; buildFurs(); invalidate(); }
      else {      // 307번: 끄는 동안 벽에서 5 cm 안이면 붙음 · 다른 가구와 새로 겹치면 겹치기 전 자리에 멈춤(처음부터 겹쳐 있던 가구는 막지 않음)
        var pv = { x: it.x, z: it.z, wall: it.wall, gap: it.gap }, was = furHits(it);
        it.gx = it.gz = null; it.x = x; it.z = z; settleFur(it, 'drag');
        if (!was && furHits(it)) { it.x = pv.x; it.z = pv.z; it.wall = pv.wall; it.gap = pv.gap; settleFur(it); }
        buildFurs(); sharesDirty = true; render(false);
      }
    }
  });
  on('pointerup', function (e) {
    if (PINCH.has(e.pointerId)) { PINCH.delete(e.pointerId); if (PINCH.size < 2) { pinch0 = null; if (orbitDprActive) invalidate(); } }
    nudgeStop();
    if (!drag || e.pointerId !== drag.pid) return;
    var d = drag; endDrag();
    if (d.type === 'chip') {
      if (!d.moved) place(d.kind, d.key, null);                                                   // 눌러 놓기
      else if (DRAGS[d.kind] && overStage(e.clientX, e.clientY)) place(d.kind, d.key, e);         // 끌어다 놓기
    } else if (d.type === 'fur') {
      if (!d.moved) {
        var nS = shapesOf(d.it).length, again = S.step === 'measure' && S.sel && S.sel.fur === d.it.id;
        if (again && nS > 1) { keep(); setShape(d.it, (shIdx(d.it) + 1) % nS); sharesDirty = true; render(); }      // 352번(결정 #562): 고른 가구를 다시 누르면 다음 모양(1 → 2 → 3 → 1). 크기는 곁 칸의 규격 칩에서만 · 폰에서 잰 가구도 잰 치수 그대로 모양만
        else { if (S.step !== 'measure') { S.step = 'measure'; S.q = A.fur ? null : firstOpen('measure'); } S.sel = { fur: d.it.id }; buildFurs(); sharesDirty = true; render(); }      // 눌러서 고르기
      }
      else if (d.it.ghost) { var remNm = (TYPES[d.it.type] && TYPES[d.it.type].name) || '가구'; S.items.splice(S.items.indexOf(d.it), 1); S.sel = null; buildFurs(); sharesDirty = true; render(); showNote(remNm + '을(를) 뺐습니다.', true); }      // 417번: 가구 빼기 후 되돌리기 안내
      else { sharesDirty = true; render(); }
    } else if (d.type === 'win') {      // 눌러서 고르기(그 창의 손잡이와 숫자) · 끌어서 옮기기
      if (!d.moved) {
        if (S.wsel === d.j && S.q === 'win' && NUM.key === 'win' && NUM.i < 0) {      // 고른 창을 다시 누르면 창짝 수가 바뀐다(1 → 2 → 3 → 4) — 가구를 다시 누르면 규격이 바뀌는 것과 같이
          keep(); var cw2 = WINS[d.j], ri = NUM.map.indexOf(d.j); cw2.n = sashN(cw2) % 4 + 1; if (ri >= 0) NUM.ns[ri] = cw2.n; layout();
        } else { S.wsel = d.j; if (A.win) S.q = 'win'; }
      }
      sharesDirty = true; render();
    } else if (d.type === 'look') {
      var zoomed = S.step === 'cur' && S.view === 'eye' && roomReady() && !!kindNow() && d.axis !== 'y';      // 고르기에서는 고르는 벌 앞에 다가가 있다 — 옆으로 밀면 옆 벌(옆 블라인드)로
      if (d.moved && zoomed && kindNow() === 'blind' && Math.abs(e.clientX - d.sx) > 60 && WINS.length > 1) {
        var odb = { 3: 0, 0: 1, 1: 2, 2: 3 }, ob = WINS.map(function (w, j) { return { j: j, k: odb[w.wall] * 100 + w.x }; }).sort(function (p, q) { return p.k - q.k; }).map(function (o) { return o.j; });
        var ab = ob.indexOf(S.wsel < WINS.length ? S.wsel : 0);
        S.wsel = ob[clamp(ab + (e.clientX < d.sx ? 1 : -1), 0, ob.length - 1)]; V.yaw = 0; render(); return;
      }
      if (d.moved && zoomed && kindNow() !== 'blind' && Math.abs(e.clientX - d.sx) > 60 && groups().length > 1) {      // 속커튼을 볼 때 옆으로 밀면 옆 벌로 — 넓은 거실처럼 벌이 여럿이면 다가간 벌 밖은 화면에 없다
        var od = { 3: 0, 0: 1, 1: 2, 2: 3 }, ord = groups().map(function (g, i) { return { i: i, k: od[g.wall] * 100 + CB(g).cx }; }).sort(function (p, q) { return p.k - q.k; }).map(function (o) { return o.i; });
        var at = ord.indexOf(S.csel < ord.length ? S.csel : 0), to = clamp(at + (e.clientX < d.sx ? 1 : -1), 0, ord.length - 1);
        if (to !== at) { S.csel = ord[to]; S.wsel = groups()[S.csel].js[0]; if (C.sl != null) S.cmp = true; }
        V.yaw = 0; render(); return;
      }
      if (!d.moved) {
        var hh = d.hit; if (hh && (hh.cur != null || hh.bl != null)) hgWake(1600);      // 292번 · 342번: 커튼 · 블라인드를 누를 때만 잡을 자리를 잠깐(전에는 방 어디를 눌러도 2.6초)
        if (hh && hh.cur != null && cmpOn()) {      // 속커튼을 볼 때: 누른 벌 · 누른 창에서 네 폭을 견준다(다른 창을 누르면 그리로 옮겨 간다)
          S.csel = hh.cur; var grp = groups()[hh.cur], hp2 = grp ? wallHit(e, grp.wall, CB(grp).zs) : null;
          if (hp2) grp.js.forEach(function (j) { var w = WINS[j]; if (hp2.x >= w.x - w.w / 2 - 0.02 && hp2.x <= w.x + w.w / 2 + 0.02) S.wsel = j; });
          if (C.sl != null) S.cmp = true;
          render();
        }
        else if (hh && (hh.cur != null || hh.bl != null)) { if (hh.cur != null) S.csel = hh.cur; else S.wsel = hh.bl; if (S.step === 'cur') render(); else if (canStep('cur')) goStep('cur'); else { paintUI(); invalidate(); } }
        else if (hh && (hh.win != null || (hh.fur != null && itemOf(hh.fur)))) {      // 391·417번: 선택 단계·ENDV·다른 질문 단계에서는 창·가구 오선택 차단
          if (S.step === 'cur' || (BLD && ENDV)) return;
          if (S.lock) { lockHint(); return; }
          if (hh.win != null) { if (!canEdit('win')) return; S.wsel = hh.win; goStep('measure', false, A.win ? 'win' : null); }
          else { if (!canEdit('fur')) return; S.step = 'measure'; S.q = A.fur ? null : firstOpen('measure'); S.sel = { fur: hh.fur }; buildFurs(); sharesDirty = true; render(); }
        }
        else select(null);      // 누른 것의 순서로 · 빈 곳을 누르면 풀린다
      }
    } else if (d.type === 'grip') { refit(); sharesDirty = true; render(); }
  });
  on('pointercancel', function (e) { if (PINCH.has(e.pointerId)) { PINCH.delete(e.pointerId); if (PINCH.size < 2) { pinch0 = null; if (orbitDprActive) invalidate(); } } nudgeStop(); if (drag && e.pointerId === drag.pid) { var d = drag; endDrag(); if (d.type === 'fur') { d.it.ghost = false; d.it.gx = d.it.gz = null; buildFurs(); } render(); } });
  on('wheel', function (e) { if (!ALIVE || e.target !== canvas || V.t <= 0.5 || V.h >= 0.5 || V.c >= 0.5) return; e.preventDefault(); V.ed = clamp(V.ed * Math.exp(clamp(e.deltaY, -120, 120) * 0.0014), EDMIN, EDMAX); invalidate(); }, { passive: false });      // 383번 · 415번: 마우스 휠로 눈높이 앞뒤 거리
  on('pointerdown', function (e) {
    if (!ALIVE) return;
    var dnb = e.target.closest('#r3d-ltdn [data-ltb]');
    if (dnb) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (DN_DRAG) dnClear();
      DN_SKIP = 0;
      DN_DRAG = { pid: e.pointerId, x0: e.clientX, key: dnb.dataset.ltb, moved: false, el: dnb };
      try { dnb.setPointerCapture(e.pointerId); } catch (err) {}
      return;
    }
    var el = e.target.closest('[data-ltx]'); if (!el) return; if (el.dataset.ltx === 'sl') keep(); if (LTH) LTH.el.classList.remove('hold'); e.preventDefault(); LTH = { el: el, pid: e.pointerId }; el.classList.add('hold'); over.classList.remove('hgw'); try { el.setPointerCapture(e.pointerId); } catch (err) {} ltGrab(el, e, true);
  });
  on('pointermove', function (e) {
    if (DN_DRAG && e.pointerId === DN_DRAG.pid) {
      var dx = e.clientX - DN_DRAG.x0;
      if (Math.abs(dx) >= 16) {
        DN_DRAG.moved = true;
        var dn = $('ltdn'), wantN = dnTarget(dx, DN_DRAG.key);
        if (dn) dn.classList.add('drag');
        var ng = $('ltng'), dy = $('ltdy');
        if (ng) ng.classList.toggle('hint', wantN);
        if (dy) dy.classList.toggle('hint', !wantN);
      } else if (DN_DRAG.moved) {
        DN_DRAG.moved = false; dnClear();      // 원래 자리로 되돌리면 취소
      }
      return;
    }
    if (LTH && e.pointerId === LTH.pid) ltGrab(LTH.el, e, true);
  });
  on('pointerup', ltDrop); on('pointercancel', ltDrop);
  on('keydown', function (e) {
    var el = e.target.closest ? e.target.closest('[data-ltx]') : null, d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (!el || !d || !ALIVE) return;
    e.preventDefault(); if (el.dataset.ltx === 'sl') { keep(); var slStp = slitKind() === 'band' && WINS.length ? (bandNow()[0] + bandNow()[1]) / 4 / Math.max(0.1, BB().full - BB().minH) : 0.25; slSet(slNow() + d * slStp, false); } else if (el.dataset.ltx === 'nla' || el.dataset.ltx === 'nlg' || el.dataset.ltx === 'nly') nlSet(el.dataset.ltx, nlV(el.dataset.ltx) + d * 0.05, false); else { if (LT.km === 'b') LT.br = Math.round(clamp(LT.br + d * 0.05, LTBR_MIN, LTBR_MAX) * 100) / 100; else LT.k = clamp(LT.k + d, 0, 5); LT.dirty = true; if (!ltIsOn() && !LT.cove) { LT.on = true; LT.touched = true; } ltPaint(); ltGo(); }      // 365번 · 389번 · 390번 · 391번 · 424번
  });
  on('click', function (e) {
    if (!ALIVE) return;
    var ltb = e.target.closest('[data-ltb]'), lcf = e.target.closest('[data-ltcf]');
    if (LMP.open && !e.target.closest('.lcfw')) lmOpen(false);      // 362번: 펼친 조명 구성은 다른 곳을 누르면 닫힘
    if (NLP && !e.target.closest('#r3d-nlp, #r3d-nl')) nlOpen(false);      // 378번: 가로등 작은 창도 다른 곳을 누르면 닫힘(빛은 켜진 채)
    if (SCNP && !e.target.closest('#r3d-scnp, #r3d-scn')) scnOpen(false);      // 384번: 창밖 · 층수 작은 창도 다른 곳을 누르면 닫힘
    if (TMP && !e.target.closest('.ltmw')) tmOpen(false);      // 390번: 시간 작은 창도 다른 곳을 누르면 닫힘(확인 안 누르면 그대로)
    if (lcf) { lmPick(+lcf.dataset.ltcf); return; }
    if (ltb) {
      var k = ltb.dataset.ltb;
      if ((k === 'min' || k === 'max') && performance.now() < DN_SKIP) { DN_SKIP = 0; return; }
      if (k === 'on') { LT.on = !ltIsOn(); LT.touched = true; LT.dirty = true; LT.onv = ltOnW(); ltPaint(); ltAll(); render(false); }      // 416번: 수동 스위치 즉시 점등·소등
      else if (k === 'cove') { LT.cove = !LT.cove; LT.dirty = true; LT.covev = LT.cove ? 1 : 0; ltPaint(); ltAll(); render(false); }      // 416번: 간접등 수동 스위치 즉시 점등·소등
      else if (k === 'bm') { LT.km = LT.km === 'b' ? 'k' : 'b'; ltPaint(); }
      else if (k === 'cf') lmOpen(!LMP.open);
      else if (k === 'tm') tmTap();
      else if (k === 'tmok') tmConfirm();
      else if (k === 'wx') ltWxNext();
      else if (k === 'min') tmGoTo(moNow(), LTN_HR, true);
      else if (k === 'max') tmGoTo(moNow(), ltDayHr(), true);
      else if (k === 'gtao') { PBR_OPT.setGtaoEnabled(!PBR_OPT.isGtaoEnabled()); LT.sig = ''; ltPaint(); }      // 427번: 구석 그늘 켜고 끄기
      return;
    }
    if (e.target.closest('[data-ltx]')) return;
    if (GUEST) { var gt = e.target.closest('[data-g], [data-gk]'); if (gt) guestTap(gt); return; }      // 260번: 손님용
    var t = e.target, kn = t.closest('[data-nudge]'), v = t.closest('[data-view]'), st = t.closest('.steps [data-step]'), pk = t.closest('[data-pok]'), op = t.closest('[data-opt]'), ky = t.closest('[data-key]'), fl = t.closest('[data-fld]'), rc = t.closest('[data-rec]'), gf = t.closest('[data-gofab]');
    var fk = t.closest('[data-fk]'); if (fk && FIN) { finCand(fk.dataset.fk, +fk.dataset.fi); return; }      // 296번: 후보 바꿔 걸기
    var bc = t.closest('[data-bcmp]'); if (bc) { var bp = bc.dataset.bcmp.split(':'), bly = bp[0], useP = bp[1] === 'prev', bb0 = LAYER_BASE[bly]; if (bb0 && bb0.prev) { BPREV[bly] = useP; LAYER[bly] = useP ? bb0.prev : bb0; if (bly === 'sheer' && LAYER.sheer && LVD[LAYER.sheer.density] != null) C.sl = LVD[LAYER.sheer.density]; openGeo(); sharesDirty = true; render(); } return; }      // 422번: 이전/바꾼 원단 1초 전환
    var bs = t.closest('[data-bside]'); if (bs && OPTS && typeof OPTS.onCompare === 'function') { var bly2 = bs.dataset.bside, bb2 = LAYER_BASE[bly2]; if (bb2 && bb2.prev) OPTS.onCompare(bly2, bb2, bb2.prev); return; }      // 422번: 기존 나란히 보기 연결
    var fgb = t.closest('[data-fgrp]'); if (fgb) { FGRP = +fgb.dataset.fgrp; paintPanel(); return; }      // 363번: 가구 묶음 바꾸기(방은 그대로)
    var cnd = t.closest('[data-cand]'); if (cnd && CMP.on) { cmpSwitch(+cnd.dataset.cand); return; }      // 500번: 비교 후보 원터치 전환
    var cdl = t.closest('[data-delcand]'); if (cdl && CMP.on) { cmpDelete(+cdl.dataset.delcand); return; }      // 500번: 비교 후보 바로 빼기
    if (t.closest('#r3d-cand-add') && CMP.on) { cmpOpenPick('add'); return; }      // 500번: 비교할 안 추가(방 위에서 바로 열림)
    if (gf) { if (CMP.on) { cmpOpenPick('replace', gf.dataset.gofab); return; } finish(true, gf.dataset.gofab); return; }      // 258·500번: 비교 모드에선 방을 닫지 않고 원단 바로 바꾸기
    if (kn) { if (e.detail === 0) { keep(); nudge(kn.dataset.nudge, +kn.dataset.d); } return; }      // 자판으로 누른 것만 여기서(손가락 · 마우스는 누르는 순간에)
    if (t.closest('#r3d-eyeh')) { if (S.view !== 'eye') setView('eye'); setEyeH((S.eyeh + 1) % EYE_H.length); return; }      // 388번 · 391번: 눈높이 3단 1단추 순환
    if (v) { if (v.dataset.view !== S.view) setView(v.dataset.view); else if (S.view === 'hem' || S.view === 'corner') setView('eye'); else if (S.view === 'eye') setView('eye', true); return; }      // 밑단 · 모서리 줄 재누름 → 눈높이 · 눈높이 재누름 → 원위치(415번)
    if (st) { goStep(st.dataset.step, true); return; }
    if (op) { pickOpt(op.dataset.opt, op.dataset.val); return; }
    if (ky) { keyPress(ky.dataset.key); return; }
    if (fl) { commitNumBuf(); NUM.i = +fl.dataset.fld; NUM.buf = ''; if (NUM.key === 'win') { S.wsel = Math.min(WINS.length - 1, Math.floor(NUM.i / 3)); invalidate(); } else if (NUM.key === 'box') { for (var wi = 0; wi < WINS.length; wi++) if (WINS[wi].wall === NUM.walls[Math.floor(NUM.i / 3)]) { S.wsel = wi; invalidate(); break; } } paintPanel(); return; }      // 407번
    if (t.closest('#r3d-winadd')) { commitNumBuf(); var en = NUM.ent, nn = en.length; en.push(Math.min(en[nn - 3], 1.2), en[nn - 2], en[nn - 1]); NUM.map.push(null); NUM.ns.push(null); if (NUM.pi) NUM.pi.push(null); paintPanel(); return; }      // 407번      // 창 한 장 더 — 앞 창의 세로 · 바닥에서를 물려받는다
    var wps = t.closest('[data-wpos]'); if (wps) { if (!canEdit('win')) { lockHint(); return; } keep(); var wpw = WINS[S.wsel] || WINS[0], wpe = Math.max(0, (wlen(wpw.wall) - wpw.w) / 2 - 0.02); wpw.x = wps.dataset.wpos === 'l' ? -wpe : wps.dataset.wpos === 'r' ? wpe : 0; if (NUM.key === 'win') NUM.hx = true; layout(); sharesDirty = true; render(); return; }      // 451번: 창을 벽 끝에 붙이기(끝에서 2 cm — 끌 때와 같은 한계)
    var wrm = t.closest('[data-winrm]'); if (wrm) { NUM.ent.splice(+wrm.dataset.winrm * 3, 3); NUM.map.splice(+wrm.dataset.winrm, 1); NUM.ns.splice(+wrm.dataset.winrm, 1); if (NUM.pi) NUM.pi.splice(+wrm.dataset.winrm, 1); paintPanel(); return; }
    if (rc) { var k = rc.dataset.rec; if (stepOf(k) !== S.step) goStep(stepOf(k), true, k); else { S.q = k; render(); } return; }      // 들은 말을 누르면 그 물음이 다시 열린다
    if (t.closest('#r3d-pnext')) { panelNext(); return; }
    if (t.closest('#r3d-back')) { goBack(); return; }      // 258번: 뒤로 — 측정에서 누르면 닫힌다(고친 것은 남는다)
    if (t.closest('#r3d-next')) { curNext(); return; }
    if (t.closest('#r3d-kindbtn')) { S.kopen = !S.kopen; paintUI(); return; }      // 구성 바꾸기 — 네 구성이 펼쳐진다(다시 누르면 접힌다)
    if (pk) { keep(); var cb0 = CB(); szOf(cb0.key).pok = clamp(cb0.pok + (+pk.dataset.pok), cb0.minPok, POKMAX); S.pokHand = true; if (FIN) FIN.hand = true; layout(); sharesDirty = true; render(); return; }      // 370·396번
    if (t.closest('#r3d-photo')) { takePhotoUi(); return; }      // 428번(결정 #685): ~3000px 고화질 사진 찍기
    if (t.closest('#r3d-scn')) { scnOpen(!SCNP); return; }      // 384·420번: 층수 · 창틀 · 몰딩 · 난간 작은 창 열기/닫기
    var spk = t.closest('[data-scnpick]'); if (spk) { keep(); setScn(spk.dataset.scnpick); return; }      // 423번: 창밖 세트 전환
    var fsp = t.closest('[data-flrstep]'); if (fsp) { keep(); setFloor(flrNow() + (+fsp.dataset.flrstep), false); return; }
    var shk = t.closest('[data-sashpick]'); if (shk) { keep(); setSash(shk.dataset.sashpick); return; }
    var mpk = t.closest('[data-moldpick]'); if (mpk) { keep(); setMold(mpk.dataset.moldpick === '1'); return; }      // 408번
    var rpk = t.closest('[data-railpick]'); if (rpk) { keep(); setRail(rpk.dataset.railpick === '1'); return; }      // 410번
    var vpk = t.closest('[data-verpick]'); if (vpk) { keep(); setVer(vpk.dataset.verpick); return; }      // 베란다(결정 대기 #84 ②)
    var nck = t.closest('[data-nlcpick]'); if (nck) { keep(); C.nlc = NLCS[nck.dataset.nlcpick] ? nck.dataset.nlcpick : 'neutral'; nlPaint(); LT.sig = ''; ltAll(); render(false); return; }      /* 빛 장부 밤(결정 #712 ④): 가로등 빛 색 */
    if (t.closest('#r3d-nl')) { C.nl = !C.nl; nlOpen(C.nl); LT.sig = '';      /* 378번 · 390번: 켜면 작은 창이 뜨고, 낮에 켜면 밤(21시)으로 */ if (C.nl && !isNightNow()) tmGoTo(moNow(), LTN_HR, true); else { ltAll(); render(false); } return; }
    if (t.closest('#r3d-furs')) { S.hideFur = ((+S.hideFur || 0) + 1) % 3; if (S.hideFur === 2 && S.sel && S.sel.fur != null) S.sel = null; buildFurs(); paintUI(); invalidate(); return; }      // 342번: 누를 때마다 보임 → 선만 → 안 보임 → 보임
    if (t.closest('#r3d-lock')) { S.lock = !S.lock; if (S.lock && S.sel && S.sel.fur != null) { S.sel = null; buildFurs(); } paintUI(); invalidate(); return; }      // 391번(결정 #639): 창문 · 가구 잠금 전환
    var ngt = t.closest('[data-night]'); if (ngt) { var wantN = ngt.dataset.night === '1'; if (S.night !== wantN) { S.night = wantN; render(); } return; }
    if (t.closest('#r3d-note-undo')) { var ne = $('note'); if (ne) { ne.classList.remove('on', 'with-act'); ne.hidden = true; } undo(); return; }      // 417번: 빼기 알림 되돌리기
    if (t.closest('#r3d-fur-reset')) { if (!canEdit('fur')) { lockHint(); return; } var itR = selItem(); if (itR && itR.x0 != null) { keep(); itR.x = itR.x0; itR.z = itR.z0; itR.rot = itR.rot0 || 0; itR.gap = itR.gap0 || 0; itR.wall = null; settleFur(itR); buildFurs(); sharesDirty = true; render(); showNote('처음 자리로 되돌렸습니다.'); } return; }      // 417번: 가구 처음 자리로
    if (t.closest('#r3d-cur-reset')) { keep(); var sR = sizeNow(); if (kindNow() === 'blind') { C.bl = {}; C.open = 0.55; C.slit = 0; C.bat = null; } else { C.sz = {}; C.open = 0.55; C.sopen = 0; } track(sR); runnerReset(); SLID++; SLV = C.slit; layout(); sharesDirty = true; render(); showNote('처음 자리로 되돌렸습니다.'); return; }      // 417번: 커튼·블라인드 처음 자리로
    if (t.closest('#r3d-remove')) { if (!canEdit('fur')) { lockHint(); return; } var it = selItem(); if (it) { keep(); var rmN = (TYPES[it.type] && TYPES[it.type].name) || '가구'; S.items.splice(S.items.indexOf(it), 1); S.sel = null; buildFurs(); sharesDirty = true; render(); showNote(rmN + '을(를) 뺐습니다.', true); } }
  });
  on('input', function (e) {
    if (!ALIVE) return;
    var rngEl = e.target && e.target.closest ? e.target.closest('[data-flrrng]') : null;
    if (rngEl) setFloor(+rngEl.value, true);
  });
  on('change', function (e) {
    if (!ALIVE) return;
    var rngEl = e.target && e.target.closest ? e.target.closest('[data-flrrng]') : null;
    if (rngEl) { keep(); setFloor(+rngEl.value, false); }
  });
  // ───── 258번: 앱과 잇는 곳 — 손으로 바꾼 크기 세기 · 뒤로 · 끝내기 · 열고 닫기 ─────
  function sizeNow() { var bl = kindNow() === 'blind', b = bl ? BB() : CB(); return { k: bl ? 'blind' : 'cur', w: cm(bl ? b.w : b.cw), h: cm(b.len) }; }
  function track(a) {      // 손잡이 · 1 cm 단추로 바꾼 만큼만 센다(창 크기를 고쳐서 저절로 바뀐 것은 세지 않는다)
    if (CURI && a.k === 'cur') CURI.hand = true;      // 266번: 커튼 크기를 손댄 뒤로는 품목 크기로 다시 맞추지 않는다(단추 · 1 cm · 손잡이 모두 여기를 지남)
    var b = sizeNow(), d; if (a.k !== b.k || (a.w === b.w && a.h === b.h) || !isFinite(a.w) || !isFinite(a.h) || !isFinite(b.w) || !isFinite(b.h)) return;      // 262번: 숫자가 깨진 값은 견적 차이에 안 넣는다
    d = DELTA[a.k] || (DELTA[a.k] = { w: 0, h: 0 }); d.w += b.w - a.w; d.h += b.h - a.h;
  }
  function sizesOut() {      // 돌려주는 크기(cm) — 공간 · 창 · 커튼박스. 앱 품목에는 쓰지 않는다(room3d에만)
    return { room: { w: cm(R.W), d: cm(R.D), h: cm(R.H) },
      wins: WINS.map(function (w) { return { w: cm(w.w), h: cm(w.top - w.sill), sill: cm(w.sill), wall: w.wall, x: cm(w.x), n: sashN(w), pi: w.pi }; }),      // 299번: 견적이 이 번호로 폰 창을 찾음(창을 지워도 제 창)
      box: wallsUsed().map(function (i) { var b = BOXES[i]; return b.on ? { wall: i, top: cm(R.H + b.h), d: cm(b.d), len: b.len == null ? null : cm(b.len) } : { wall: i, on: false }; }) };
  }
  function layersOut() {      // 앱 품목에 쓸 것 — dw · dh: 손으로 바꾼 가로 · 세로(cm 차이). 커튼은 한 벌(창 묶음 하나)일 때만, 블라인드는 창 하나일 때만 — 여럿이면 어느 품목의 크기인지 정할 수 없어 0
    var k = kindNow(), out = {}, z = { w: 0, h: 0 }, cur = groups().length === 1 ? DELTA.cur || z : z, bd = WINS.length === 1 ? DELTA.blind || z : z;
    var odOut = C.openDir === 'left' || C.openDir === 'right' ? C.openDir : 'both';
    var g0Out = groups().length === 1 ? CB(groups()[0]) : null;
    if (k === 'double' || k === 'drape') out.drape = { dw: cur.w, dh: cur.h, leadBand: !!C.dlead, openDir: odOut, pok: g0Out ? g0Out.pok : null, pokHand: !!S.pokHand };      // 369·396번
    if (k === 'double' || k === 'sheer') out.sheer = { dw: cur.w, dh: cur.h, leadBand: !!C.lead, openDir: odOut };      // 369·396번
    if (k === 'blind') out.blind = { dw: bd.w, dh: bd.h, woodRibbon: bkNow() === 'wood' && !!C.tape, wood35: bkNow() === 'wood' && !!C.slat35, woodRound: bkNow() === 'wood' && !!C.wround };      // 415번: 우드 옵션 3종 견적 연동
    return out;
  }
  function settled() { return ALIVE && (!OUT3D || OUT3D.stats().ready) && !tweens.length && !raf && !curtFastTimer && !CURT_FAST && !orbitDprActive && !PBR_OPT.mat3d.furnTexPending(); }      // 420·447·505·508번: 바깥 무대 · 가구 결 · 커튼 주름 · 회전 배율 복원 완료 확인
  var PHOTO_BUSY = false;
  function capturePhoto(opts) {      // 428번(문서 #1014 4단계 · 결정 #685): ~3000px 풀품질 정적 사진 촬영(UI·치수·선택선 제외, GTAO 강제 적용)
    if (CURT_FAST) flushCurtFast();      // 505번(4층): 정지 촬영 시 원본 주름 복원 보장
    syncOrbitDpr(false);      // 508번(4층): 정지 촬영 시 원본 배율 복원 보장
    opts = opts || {};
    SUN.mv = false; syncOutside(true);
    scene.scale.set(FL.w, 1, FL.d); updateCam(); sunSync();
    var outReady = ensureOutside(), hasGl = GLS.k > 0.001 && WINS.length > 0;
    var prevSelVis = furSelSeam.visible; furSelSeam.visible = false;
    var bgHex = getComputedStyle(root).getPropertyValue('--bg').trim() || '#f7f5f1';
    var res;
    try {
      res = PBR_OPT.captureHighResPhoto({
        cam: cam, w: SW, h: SH, longEdge: opts.longEdge || 3000, quality: opts.quality != null ? opts.quality : 0.94, bgHex: bgHex,
        bounceCtx: { W: R.W * FL.w, D: R.D * FL.d, H: R.H, WINS: WINS, wallHex: surfHex('wall'), floorHex: surfHex('floor'), WALLS: WALLS, WG: WG, ceil: ceil, POOL: POOL, furRoot: furRoot, hemDim: hemDim, dimW: dimW, dimD: dimD, outside: outReady, hasGlass: hasGl },
        outside: outReady, hasGlass: hasGl, hemDim: hemDim, hideObjs: [dimW, dimD, hemDim], lateMats: [LMP.mainHaloMat, LMP.coveHaloMat],
        renderSheerBackdrop: function (ow, oh, hr) { PBR_OPT.renderSheerBackdrop({ POOL: POOL, furRoot: furRoot, hemDim: hemDim, scene: scene, cam: cam, outside: outReady, hasGlass: hasGl, width: ow, height: oh, highRes: hr }); },
        onShadowAtten: function (a) { syncGtaoShadowAtten(a); },
        onRestoreLive: function () { frame(performance.now()); }
      });
    } finally {
      furSelSeam.visible = prevSelVis;
    }
    if (opts.download && res && res.dataUrl) {
      var d = new Date(), pad = function (n) { return n < 10 ? '0' + n : String(n); };
      var safeN = String((HOST && HOST.name) || 'room').replace(/[^0-9A-Za-z가-힣_-]+/g, '').slice(0, 18) || 'room';
      var fname = 'redam_' + safeN + '_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.jpg';
      try {
        var parts = res.dataUrl.split(','), bin = atob(parts[1]), u8 = new Uint8Array(bin.length);
        for (var bi = 0; bi < bin.length; bi++) u8[bi] = bin.charCodeAt(bi);
        var blob = new Blob([u8], { type: 'image/jpeg' }), burl = URL.createObjectURL(blob);
        var a = document.createElement('a'); a.href = burl; a.download = fname; document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { try { URL.revokeObjectURL(burl); } catch (e) {} }, 2500);
      } catch (e) {
        var a2 = document.createElement('a'); a2.href = res.dataUrl; a2.download = fname; document.body.appendChild(a2); a2.click(); document.body.removeChild(a2);
      }
      res.filename = fname;
    }
    return res;
  }
  function takePhotoUi() {      // 428번: 상단 카메라 단추(직원·손님 공용) 촬영 실행 및 안내 표시
    if (PHOTO_BUSY || !ALIVE) return;
    PHOTO_BUSY = true;
    var b1 = $('photo'), b2 = $('gphoto');
    if (b1) b1.classList.add('busy'); if (b2) b2.classList.add('busy');
    showNote('고화질 사진을 찍고 있어요…');
    requestAnimationFrame(function () {
      setTimeout(function () {
        try {
          var res = capturePhoto({ download: true, longEdge: 3000 });
          showNote(res && res.dataUrl ? ('고화질 사진을 저장했어요 (' + res.width + '×' + res.height + ')') : '사진 저장에 실패했습니다.');
        } catch (err) {
          console.error('[입체 방] 사진 촬영', err);
          showNote('사진을 찍는 중 문제가 생겼습니다.');
        } finally {
          PHOTO_BUSY = false;
          if (b1) b1.classList.remove('busy'); if (b2) b2.classList.remove('busy');
        }
      }, 24);
    });
  }
  function snapShot(opts) {      // 그린 그 자리에서 바로 읽는다(그리는 판을 붙잡아 두지 않음) — opts.hq 시 고품질 경로(428번)
    if (opts && opts.hq) { var hr = capturePhoto({ longEdge: opts.longEdge || 1600, quality: 0.9, download: false }); return hr ? hr.dataUrl : null; }
    syncOrbitDpr(false);      // 508번(4층): 정지 스냅샷 시 원본 배율 복원 보장
    SUN.mv = false; syncOutside(true); frame(performance.now());      // 381·420번: 찍을 때는 그림자·바깥 반사맵을 미루지 않음
    var c = document.createElement('canvas'), g; c.width = canvas.width; c.height = canvas.height; g = c.getContext('2d');
    g.fillStyle = getComputedStyle(root).getPropertyValue('--bg').trim() || '#f7f5f1'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0);
    return c.toDataURL('image/jpeg', 0.86);
  }
  function finish(done, go) {      // 끝내기 — done: 완료(앱 품목에 넣음) · 아니면 닫기만(room3d에 남김) · go: 원단 바꾸기로 갈 겹
    if (!ALIVE) return;
    if (GUEST) { guestEnd({ ok: false }); return; }      // 260번: 손님용 — 닫기 · 앱의 ← 는 바꾼 것 안 넣음
    if (NUDGE) { clearTimeout(NUDGE.t); NUDGE = null; } if (drag) endDrag(); restoreOpen();
    var FPOK = FIN && groups().length === 1 && (kindNow() === 'double' || kindNow() === 'drape') ? CB(groups()[0]).pok - (FIN.fit ? 1 : 0) : null;      // 370번: 보이는 폭 수에서 리담 핏 한 폭을 뺀 것 = 견적에 들어갈 겉지 폭 수
    if (FIN && FIN.fit) groups().forEach(function (g) { var b = CB(g), z = szOf(gkey(g)); z.pok = b.pok - 1; });      // 370번: 바닥에 핏 한 폭이 이미 들어 있어(CB) 그대로 한 폭 뺌      // 296번: 리담 핏의 한 폭은 앱 품목(hotelFit)에 — 방 기록에는 그 앞 폭 수로
    var o = JSON.parse(pack(true)), res;
    o.v = 1; o.sig = SIG; o.msig = MSIG; o.seed = SEED; o.wallHex = surfHex('wall'); o.floorHex = surfHex('floor');
    if (done) o.DELTA = {};      // 완료하면 바꾼 크기를 품목에 넣었으니 다음에는 0부터
    res = { done: !!done, pack: o };
    if (done) { res.sizes = sizesOut(); res.layers = layersOut(); res.view = S.view; }
    if (CMP.on) { res.compare = { done: !!done, slots: CMP.list.map(cmpCloneSlot), activeIdx: CMP.idx, active: CMP.list[CMP.idx] ? cmpCloneSlot(CMP.list[CMP.idx]) : null }; }      // 500번: 비교 후보 목록 및 확정 안 반환
    if (go) res.goFabric = go;
    // 370번: 겉지 주름(nabi · wave) · 보이는 폭 수(pok, 핏 뺀 것 — 창 묶음이 여럿이거나 겉지가 없으면 null) · 이번에 주름 · 폭 수를 손댔는지(touched)
    if (FIN) res.finish = { shape: FIN.shapeLocked || FIN.shape, sshape: FIN.sshapeLocked || FIN.sshape /* 372번 */, fit: FIN.fit, lead: !!C.lead, dlead: !!C.dlead, pleat: kindNow() === 'double' || kindNow() === 'drape' ? C.pleat : null, spleat: kindNow() === 'double' || kindNow() === 'sheer' ? C.spleat : null /* 373번 */, openDir: (C.openDir === 'left' || C.openDir === 'right') ? C.openDir : 'both' /* 396번 */, pok: FPOK, touched: !!FIN.hand, drape: FIN.di !== FIN.d0 ? FIN.di : null, sheer: FIN.si !== FIN.s0 ? FIN.si : null, woodRibbon: kindNow() === 'blind' && bkNow() === 'wood' ? !!C.tape : null, wood35: kindNow() === 'blind' && bkNow() === 'wood' ? !!C.slat35 : null, woodRound: kindNow() === 'blind' && bkNow() === 'wood' ? !!C.wround : null };      // 296·396·415번
    var cb = ONFIN; ONFIN = null; if (cb) cb(res);
  }
  function builtEnd() {      // 263번: 짓기를 마침 — 선택으로 가지 않고 닫으며 지은 값을 돌려준다(앱이 폰 실측과 같은 꼴로 바꿔 공간을 만든다). 지은 방은 pack으로(공간의 room3d)
    if (!ALIVE) return;
    if (NUDGE) { clearTimeout(NUDGE.t); NUDGE = null; } if (drag) endDrag(); restoreOpen();
    var o = JSON.parse(pack(true)), z = sizesOut();
    o.v = 1; o.sig = SIG; o.msig = MSIG; o.seed = SEED; o.wallHex = surfHex('wall'); o.floorHex = surfHex('floor'); o.DELTA = {}; o.step = 'measure'; o.q = null;
    var shB = sashHexNow();
    var res = { done: false, pack: o, built: { room: z.room, wins: z.wins, box: z.box, dir: (A.dir || []).slice(),
      wall: BLDC && S.wall === 0 ? surfHex('wall') : null, floor: BLDC && S.floor === 0 ? surfHex('floor') : null,
      sash: C.sashHand ? shB : (shB.toLowerCase() !== '#fbfaf7' ? shB : ((SASH_MEAS && hexOk(SASH_MEAS.hex)) || null)) } };      // 색은 폰에서 잰 색을 확인한 것만(견본으로 바꾼 것은 잰 색이 아니라 넣지 않음)
    if (ENDV) { try { res.snap = snapShot(); } catch (err) { res.snap = null; } }      // 267번: 다 지은 눈높이 장면 한 장 — 앱이 그 공간의 질문 화면 뒤에 옅게(concierge.js buildBg)
    var cb = ONFIN; ONFIN = null; if (cb) cb(res);
  }
  function hexIdx(k, hx) { if (!hx) return null; hx = String(hx).toLowerCase(); for (var i = 0; i < SURFS[k].length; i++) if (String(SURFS[k][i].hex).toLowerCase() === hx) return i; return null; }
  function applyInput(I) {      // 새로 지을 때 — 폰에서 잰 값(확인된 것) · 앱의 크기와 기본값(측정에서 확인)
    var list, gs, u, z;
    R.W = I.room[0]; R.D = I.room[1]; R.H = I.room[2];
    var B2 = !!I.build;      // 263번: 공간 추가에서 짓기 — 폰 값도 P(확인 전)로, 측정에서 하나씩 확인하며 짓는다 · 폰 실측이 없는 공간은 깔지 않고 칸마다 적는다(결정 #410-3)
    if (I.roomOk && !B2) A.room = true; else if (!I.blank) P.room = I.room.slice();
    list = I.wins.map(function (r) { return { w: Math.max(WMIN, r[0]), sill: r[2], top: Math.min(R.H - 0.03, r[2] + r[1]), x: null, wall: null, n: r[3] || null, pi: typeof r[4] === 'number' ? r[4] : null }; });      // 299번: 다섯째 칸 = 폰 실측의 몇째 창
    placeWins(list); WINS.length = 0; list.forEach(function (q) { WINS.push(q); });
    if (I.winsOk && !B2) A.win = true; else if (!I.blank) P.win = I.wins.map(function (r) { return r.slice(); });      // 263번
    if (I.box === 'n') { if (I.roomOk && !B2) A.box = 'n'; else P.box = 'n'; }      // 263번
    else if (I.box) {
      if (I.roomOk && !B2) { wallsUsed().forEach(function (i) { var b = BOXES[i]; b.on = true; b.k = 1; b.h = clamp(I.box.top - R.H, 0.03, 0.4); b.d = clamp(I.box.d, 0.06, 0.4); b.len = I.box.len != null && i === 0 && I.box.len < wlen(i) - 0.005 ? clamp(I.box.len, 0.3, wlen(i)) : null; b.at = null; if (b.len != null) fitUnder(i); }); A.box = 'y'; }
      else { P.box = 'y'; P.boxTop = I.box.top; P.boxD = I.box.d; if (I.box.len != null) P.boxL = I.box.len; }
    }
    if (I.dir && I.dir.length) { if (B2) P.dir = I.dir.slice(); else A.dir = I.dir.slice(); }      // 263번: 짓기에서는 방향도 확인 전 — 확인하면 빛이 든다
    if (!B2 && I.roomOk && I.winsOk) A.view = true;      // 384번: 폰 실측 방은 선택(눈높이)으로 바로 진입 가능
    if (I.furs.length && B2) P.furs = I.furs.map(function (f) { return { t: f.t, w: f.w, d: f.d, h: f.h, hex: f.hex, cn: f.cn }; });      // 263번: 짓기에서는 폰에서 잰 가구가 가구 차례에 놓인다
    else if (I.furs.length) { I.furs.forEach(function (f) { addFur(f.t, null, null, f); }); A.fur = true; }
    else if (I.furCols.length) P.furs = I.furCols.slice();
    gs = groups();
    if ((I.curW || I.curH) && gs.length === 1) { seedCur(gs[0], I.curW, I.curH); }      // 앱 품목의 가로가 처음 크기
    if (I.blW && WINS.length === 1) blOf(0).w = I.blW;
  }
  function carry(p) {      // 앱의 크기가 바뀌어 새로 지을 때 — 고른 모양(주름 · 밑단 · 줄 · 등 · 빛 조절 · 다는 곳)과 놓은 가구는 이어 간다
    if (p.C) ['pleat', 'spleat' /* 373번 */, 'openDir' /* 396번 */, 'dlead', 'tape', 'slat35', 'wround' /* 415번 */, 'lamp', 'slit', 'bat', 'join', 'open', 'sopen', 'scn', 'flr', 'side', 'scnHand', 'nlaHand', 'sash', 'sashHand' /* 384번 · 386번 */, 'mold', 'moldHand' /* 408번 */, 'rail', 'railHand' /* 410번 */].forEach(function (k) { if (p.C[k] !== undefined) C[k] = p.C[k]; });
    if (p.A && p.A.bkind) A.bkind = p.A.bkind;
    if (!S.items.length && Array.isArray(p.items) && p.items.length) {
      S.items = JSON.parse(JSON.stringify(p.items)).filter(function (it) { return it && TYPES[it.type]; });
      S.seq = S.items.reduce(function (m, it) { return Math.max(m, it.id || 0); }, p.seq || 0);
      S.items.forEach(function (it) { it.wall = null; if (!it.si) it.si = defOf(it).slice(); settleFur(it); });      // 352번: 모양(it.sh)이 없는 옛 방은 모양 0 — 지금 모습 그대로
      if (S.items.length) A.fur = true;
    }
  }
  function reseed(was, now, I) {
    var gs, u, z;
    if (was.cw !== now.cw || was.ch !== now.ch) { delete DELTA.cur; C.sz = {}; gs = groups(); if ((I.curW || I.curH) && gs.length === 1) { seedCur(gs[0], I.curW, I.curH); } }
    if (was.bw !== now.bw || was.bh !== now.bh) { delete DELTA.blind; C.bl = {}; if (I.blW && WINS.length === 1) blOf(0).w = I.blW; }
  }
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });      // 폰이 그리는 판을 잠시 거둬 가면 — 돌아올 때 다시 그린다(three.js가 판을 다시 잡는다)
  canvas.addEventListener('webglcontextrestored', function () { if (ALIVE) { resize(); invalidate(); } });
  var RO = window.ResizeObserver ? new ResizeObserver(function () { if (ALIVE) resize(); }) : null;
  function start(I, done) {      // 열기 — 받은 값으로 짓거나(새로) 저장한 입체 방을 되살린다(크기가 같으면)
    SESSION++; ALIVE = true; LIVE = 0; ONFIN = done || null;
    HOST.name = I.name || '공간'; PEER = { id: I.roomId != null ? I.roomId : null, name: HOST.name, peers: Array.isArray(I.peers) ? I.peers : [] };
    LAYER = I.layers || {}; LAYER_BASE = { drape: LAYER.drape || null, sheer: LAYER.sheer || null, blind: LAYER.blind || null }; BPREV = { drape: false, sheer: false, blind: false }; MEMI = { d: !!(LAYER.drape && LAYER.drape.shape), s: !!(LAYER.sheer && LAYER.sheer.shape) } /* 371·422번 */; FIXED = !!I.fixed; BKFIX = !!I.bkFixed; SIG = I.sig || ''; MSIG = I.msig || null; SEED = I.seed || null;
    SURFS.wall = (I.wall ? [I.wall] : []).concat(SAMPLES.wall); SURFS.floor = (I.floor ? [I.floor] : []).concat(SAMPLES.floor);
    tweens.length = 0; glideId++; GT = null; NUDGE = null; drag = null; BEAT = false; clearTimeout(advT); FGRP = null;      // 363번
    unpack(DEF); P = {}; DELTA = {};
    VERP = Array.isArray(I.ver) ? I.ver : []; VERH = Array.isArray(I.verh) ? I.verh : [];      // 베란다(결정 대기 #84 ②): 폰 실측 창마다 베란다 깊이(m, 0 = 없음) — 열 때마다 폰 값으로(저장하지 않음 — 아래 BLC와 같은 꼴)
    BLC = Array.isArray(I.blc) ? I.blc : [];      // 438번: 폰에서 나눈 블라인드는 열 때마다 폰 값으로(저장하지 않음 — 견적과 같은 값)
    var p = I.pack && I.pack.v === 1 ? I.pack : null, restored = false;
    if (p && p.sig === SIG && (!MSIG || !p.msig || p.msig === MSIG) && p.R && Array.isArray(p.WINS) && p.WINS.length && Array.isArray(p.boxes)) {
      try { unpack(JSON.stringify(p)); restored = true; } catch (err) { unpack(DEF); DELTA = {}; }
    }
    if (!MSIG && p && p.msig) MSIG = p.msig;      // 폰 실측을 지금 못 받아도(인터넷 · 번호) 저장한 것은 그대로 이어 간다
    if (!P) P = {};
    if (!restored) { applyInput(I); if (p) carry(p); }
    else if (p.seed && I.seed) reseed(p.seed, I.seed, I);      // 저장한 뒤 견적에서 품목 크기를 바꿨으면 그 겹만 앱 값으로(나머지는 그대로)
    var szs = restored && p.C && p.C.sz ? p.C.sz : {}, newer = Object.keys(szs).some(function (k) { var q = szs[k]; return !!(q && (q.mode || q.hem)); });      // 266번 뒤에 저장한 방인지(크기 칸에 mode · hem이 있음)
    CURI = I.curW || I.curH ? { w: I.curW, h: I.curH, hand: false, need: !restored || (!newer && !(p.DELTA && p.DELTA.cur)) || !!(p.seed && I.seed && (p.seed.cw !== I.seed.cw || p.seed.ch !== I.seed.ch)) } : null;      // 266번: 새로 짓거나 · 266번 전에 저장한 방(손댄 차이 없음) · 앱에서 품목 크기를 바꿨으면 선택에서 품목 크기로 맞춘다
    // 언제나 앱의 지금 값으로 — 원단 · 잰 색 · 품목 구성 · 속지 비침 · 리드밴드
    A.asked = true; A.type = I.type || A.type; A.gaze = I.gaze || null; A.light = I.light || null;
    if (I.kind && (FIXED || !restored)) A.kind = I.kind;
    if (I.bkind && (BKFIX || !A.bkind)) A.bkind = I.bkind;
    POKFAB = I.pokFab || null; POKH = I.pokH || null; POKPLEAT = I.pokPleat || null; POKQ = 0; POKQK = null;      // 결정 #694 · 451번
    C.sl = I.lv; C.lead = !!I.lead; C.dlead = !!I.dlead; if (I.pleat === 'nabi' || I.pleat === 'wave') C.pleat = I.pleat; C.spleat = I.spleat === 'wave' ? 'wave' : 'nabi' /* 373번: 속지 주름은 품목대로 */; C.openDir = (I.openDir === 'left' || I.openDir === 'right') ? I.openDir : 'both'; if (I.fixed) { C.tape = !!I.woodRibbon; C.slat35 = !!I.wood35; C.wround = !!I.woodRound; } S.pokHand = false;      // 369·370·396·415번
    var gpI = groups();
    if (I.fixed && gpI.length === 1) {      // 396번: 품목의 지정 폭수 또는 자동 폭수(1.5배·소폭 포함) 반영, 폭수 해제 시 r.room3d 잔존값 정리
      var zI = szOf(gkey(gpI[0]));
      if (I.pok > 0) zI.pok = Math.min(POKMAX, Math.round(I.pok));
      else if (I.autoPok > 0) zI.pok = Math.min(POKMAX, Math.round(I.autoPok));
      else delete zI.pok;
      if (zI.pok > 0) { POKQ = zI.pok; POKQK = gkey(gpI[0]); }      // 451번: 견적 폭수를 기억(그 묶음만)
    }
    ['wall', 'floor'].forEach(function (k) { if (I.build) { S[k] = null; P[k] = I[k] ? 0 : null; return; } S[k] = I[k] ? 0 : p ? hexIdx(k, p[k + 'Hex']) : null; });      // 263번: 짓기에서는 잰 색도 확인 전(두 박자로 칠해진다)
    GUEST = null; QUICK = !!(I.guest && I.guest.still); QLT = QUICK;      // 397번 · 빛 장부 H(문서 #1113 한계 7): 빛 조건(lt) 없는 멈춘 그림(상담 마무리 공간 그림)도 빛 조건 있는 멈춘 그림과 같은 길 — 조건은 전과 같이 기본값(상담하는 달 · 창 방향별 대표 낮 시간 · 맑음 · 불 끔), 빛의 양 · 눈 맞춤은 실시간 화면과 같은 장부 · 눈 식
    SASH_MEAS = I.sash || null;
    if (restored) {
      if (A.view == null && (S.step === 'cur' || A.fur || S.items.length || (p && p.step === 'cur'))) A.view = true;      // 384번: 383번 이전 구 저장본 호환
      C.scn = scnParse(C.scn) || 'apt';      // 423번: 옛 저장본 풍경 5종 자동 변환
      if (I.sash && hexOk(I.sash.hex) && !C.sashHand) C.sash = hexOk(I.sash.hex);
    } else {
      var ht0 = typeof getHouseTaste === 'function' ? getHouseTaste() : null;
      var sInit = (C.scnHand ? scnParse(C.scn) : null) || scnParse(I.scn) || (ht0 && scnParse(ht0.view)) || 'apt';      // 423번
      C.scn = sInit;
      var fMax0 = scnMaxFlr(sInit);
      var fInit = flrParse(C.flr, fMax0);
      if (fInit == null) {
        fInit = flrParse(I.flr, fMax0);
        if (fInit == null && ht0 && ht0.floor != null) fInit = flrParse(ht0.floor, fMax0);
      }
      if (fInit != null) { C.flr = fInit; if (!C.nlaHand) C.nla = flrNla(fInit); }
      if (!C.sashHand) {
        if (I.sash && hexOk(I.sash.hex)) { C.sash = hexOk(I.sash.hex); houseSyncOut(null, null, C.sash); }
        else if (ht0 && hexOk(ht0.sash)) C.sash = hexOk(ht0.sash);
      }
      if (!C.moldHand && ht0 && typeof ht0.mold === 'boolean') C.mold = ht0.mold;      // 408번
      if (!C.railHand && ht0 && typeof ht0.rail === 'boolean') C.rail = ht0.rail;      // 410번
    }
    UNDO = []; STGK = ''; S.sel = null; S.kopen = false; S.hideFur = false; S.lock = false; S.night = false; S.fv = null; S.wsel = 0; S.csel = 0;
    OPID++; OPENED = false; ZID++; ZT = 0; V.s = 0; FC.on = false; FC.key = ''; V.az = 0.62; V.el = 0.6; V.h = 0; V.hy = 0; V.c = 0; V.cy = 0; V.yaw = 0; V.ed = 1; S.eyeh = 1; V.ey = EYE_H[1].y; EYHID++; runnerReset(); PINCH.clear(); pinch0 = null;
    SLID++; SLV = C.slit; HEMID++; HEMV = C.lead ? 0 : 1; DHEMV = C.dlead ? 0 : 1;
    RISE.k = A.room ? 1 : 0; GLS.k = A.win ? 1 : 0; BOXES.forEach(function (b) { b.k = b.on ? 1 : 0; });
    BLD = !!I.build; ENDV = false; BLDC = BLD && !!(I.wall && I.floor); BMS = BLD ? 900 : 0; app.dataset.build = BLD ? '1' : '';      // 263번: 짓기 — 머리의 '선택'은 숨김
    BUILD = BLD && !A.room; FL.w = FL.d = BUILD ? 0.03 : 1; SUNK.k = BLD && A.dir == null ? 0 : 1;      // 263번: 짓기는 점 하나에서 시작 · 빛은 방향을 확인할 때
    if (!restored || STEPS.indexOf(S.step) < 0) S.step = 'measure';
    if (!restored) S.view = 'top';
    if (S.view === 'hem' || S.view === 'corner') S.view = 'eye';
    settleStep(); S.q = firstOpen(S.step); NUM.key = null;
    if (S.part === 'sheer' && !(kindNow() === 'double' || kindNow() === 'sheer')) S.part = 'drape';
    V.t = S.view === 'top' ? 0 : 1; V.rad = fitRad();
    traySig = laySig = kindSig = candsSig = shapeSig = recSig = qSig = fldSig = headSig = lampSig = '\u0001'; lampKey = null; LAMPV = [1, 1, 1];      // 425·500번: 지난번 화면 줄·비교·조명 값 초기화
    if (RO) RO.observe(stage); else window.addEventListener('resize', resize);
    if (!restored && (I.pointOpen === 'open' || I.pointOpen === 'closed') && (kindNow() === 'drape' || kindNow() === 'double')) { C.open = I.pointOpen === 'open' ? 0.88 : 0.2; C.sopen = 0; }      // 395번(결정 #645)
    if (I.guest) guestSetup(I.guest);      // 260번: 손님용 · 멈춘 그림
    FIN = null; if (I.finish && !I.guest) finSetup(I.finish); app.dataset.fin = FIN ? '1' : '';      // 296번: 마무리
    cmpInit(I);      // 500번: 입체 방 비교 후보(최대 3안) 초기화
    HG.sig = ''; clearTimeout(HG.t); clearTimeout(HG.nt); over.classList.remove('hgw', 'hgd'); HGK.forEach(function (k) { OV[k].classList.remove('hga', 'hgn'); });      // 292번
    if (!SLAT[bkNow()] && C.slit > 1) { C.slit = 1; SLV = 1; }      // 294번: 콤비 · 롤에는 '위로'가 없다
    ltReset(QLT ? I.guest.lt : (GUEST || QUICK ? null : C.lt));      // 293·397번: 멈춘 그림에 빛 조건(lt)이 있으면 그대로 적용
    if (restored && C.flr != null) { var fRest = flrParse(C.flr, scnMaxFlr(C.scn)); if (fRest != null) C.flr = fRest; }      // 420·423번: 옛 저장본 층수 자동 변환(세트별 범위 보정)
    SCN_FLR = { apt: 12, villa: 3, mount: 9, city: 15 }; SCN_FLR[scnNow()] = flrNow();      // 423번: 세트별 마지막 층수 기억 초기화
    applySash(); scnOpen(false); ensureOutside();
    lastKind = kindKey(); buildFurs(); resize(); layout(); syncOutside(true); sharesDirty = true; render(false);
  }
  function stop() {
    scnOpen(false);
    if (OUT3D) OUT3D.pause();
    LT.flow = null; SUN.mv = false; DN_DRAG = null; DN_SKIP = 0; dnClear(); tmWheelStopDrag(); clearTimeout(LOCK_T); LOCK_T = 0; var lk0 = $('lock'); if (lk0) lk0.classList.remove('pulse'); clearTimeout(NOTE_T); clearTimeout(NOTE_H); NOTE_T = NOTE_H = 0; var nt0 = $('note'); if (nt0) { nt0.classList.remove('on'); nt0.hidden = true; } if (TMP) tmOpen(false); if (LT.raf) { cancelAnimationFrame(LT.raf); LT.raf = 0; } if (LTH) { LTH.el.classList.remove('hold'); LTH = null; }      // 390번 · 391번 · 407번: 흐름 · 스와이프 · 휠 · 잠금 · 안내 정리
    SESSION++; ALIVE = false; LIVE = -1; ONFIN = null; GUEST = null; QUICK = false; QLT = false; FIN = null;
    if (raf) { cancelAnimationFrame(raf); raf = 0; } OPDUE = false; IN_OPDUE = false; clearCurtFastTimer(); CURT_FAST = false; CURT_RESTORE = false; curtFramePending = false; lastOpenGeoT = 0; if (SUN.later) { clearTimeout(SUN.later); SUN.later = 0; }      // 381·505번: 기다리던 여닫기 · 끌기 경량화 · 해 지도도 푼다
    tweens.length = 0; clearTimeout(advT); if (NUDGE) { clearTimeout(NUDGE.t); NUDGE = null; } if (drag) endDrag(); PINCH.clear(); pinch0 = null; syncOrbitDpr(false); glideId++; GT = null; BEAT = false;
    if (RO) RO.disconnect(); else window.removeEventListener('resize', resize);
    for (var pk in POOL) { var po = POOL[pk]; if (!po || po.kind === 'glass') continue; ['l', 'r'].forEach(function (sd) { var d = po[sd]; if (d && d.m && d.p && d.m.material !== d.p.mat) { d.m.material = d.p.mat; d.pbrSig = ''; } }); if (po.sh && po.shBase && po.sh.material !== po.shBase) { po.sh.material = po.shBase; po.shPbrSig = ''; } if (po.m && po.p && po.m.material !== po.p.mat) po.m.material = po.p.mat; if (po.sm && po.ps && po.sm.material !== po.ps.mat) po.sm.material = po.ps.mat; if (po.mat2 && po.mat2Base && po.mat2 !== po.mat2Base) { po.mat2 = po.mat2Base; po.m2.material = po.mat2; po.m4.material = po.mat2; } po.pbrSig = ''; po.pbrBandSig = ''; }      // 502·504번(4층): 원단 재질은 FAB_MAT_CACHE(LRU)에 보관(유리창 객체 제외·속성 가드)
    PBR_OPT.resetSession();      // 502번(4층): 셰이더·고정 RT·텍스처 캐시 유지, 세션 상태·타이머·임시 자원만 정리
  }
  function info() { var m = renderer.info.memory; return { geometries: m.geometries, textures: m.textures, programs: (renderer.info.programs || []).length, raf: !!raf, tweens: tweens.length, alive: ALIVE, furs: furRoot.children.length }; }
  // ───── 368번: 바닥 무늬(AI 할 일 #194 · 결정 #577) — 무늬 모양은 마루 사진에서, 색은 잰 값으로 ─────
  //  마루 사진(실측 판 크기 10.5 × 80 cm)의 밝기 순위를 폰 실측 밝기 세 묶음의 비율대로 칠함(묶음이 없으면 잰 색 둘레로). 재료(마루 · 타일 · 장판) · 광은 잰 값에서 저절로
  //  벽은 한 색 그대로(실제 벽지 결은 방 거리에서 안 보임 — 12-04 사장님). 바뀐 것이 있을 때만 다시 그림. 사진을 받기 전 · 못 받으면 지금처럼 한 색
  var MAT = (function () {
    var BASE = 'photos/texture/', IMG = {}, ASK = {};
    var FLOORV = {      // w × h: 무늬 한 장의 실제 크기(m) — 판 폭 × 6장 · 길이 × 2장 · seam: 판 이음 홈 · str: 명암 세기(타일 · 장판은 마루보다 고르다)
      wood: { img: 'floor_std_oak.png', w: 0.63, h: 1.60, seam: 0.36 },                 // 강마루 10.5 × 80 cm
      tile: { proc: true, w: 2.40, h: 1.20, seam: 0.16, str: 0.3 },                     // 포세린 타일 600 × 1200 · 가는 줄눈
      vinyl: { img: 'floor_std_oak.png', w: 0.63, h: 1.60, seam: 0, str: 0.5 }          // 장판 — 마루 무늬를 홈 없이 · 명암 절반(인쇄 무늬처럼)
    };
    var GLOSS = { 무광: 0, 반광: 0.09, 유광: 0.2 };
    var fKey = '';
    function img(name) {      // 무늬 사진 받기 — 한 번만, 받으면 다시 칠함. 못 받으면 30초 뒤에야 다시(오프라인에서 빛 막대를 끌 때마다 다시 부르지 않게)
      if (IMG[name]) return IMG[name];
      if (!(ASK[name] > Date.now())) { ASK[name] = Infinity; var im = new Image(); im.onload = function () { IMG[name] = im; fKey = ''; if (ALIVE) { apply(); invalidate(); } }; im.onerror = function () { ASK[name] = Date.now() + 30000; }; im.src = BASE + name; }
      return null;
    }
    function lumOf(im, n) {      // 사진 → 밝기(0 ~ 1) n × n
      var cv = document.createElement('canvas'); cv.width = cv.height = n; var g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(im, 0, 0, n, n); var d = g.getImageData(0, 0, n, n).data, L = new Float32Array(n * n);
      for (var i = 0, p = 0; i < L.length; i++, p += 4) L[i] = d[p] / 255;
      return L;
    }
    function hash2(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
    function vnoise(x, y, p) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); var x0 = ((ix % p) + p) % p, x1 = (x0 + 1) % p, y0 = ((iy % p) + p) % p, y1 = (y0 + 1) % p, a = hash2(x0, y0), b = hash2(x1, y0), c = hash2(x0, y1), d = hash2(x1, y1); return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy; }
    function fbm(x, y, p, o) { var v = 0, a = 0.5, f = 1, t = 0; for (var i = 0; i < o; i++) { v += vnoise(x * f, y * f, p * f) * a; t += a; a *= 0.5; f *= 2; } return v / t; }
    function stoneLum(n) {      // 타일 두 줄 × 두 칸 · 가는 줄눈 · 아주 옅은 돌 얼룩(진하면 위장 무늬처럼 보임 — 12-04)
      var L = new Float32Array(n * n), tw = n / 2, th = n / 2, gp = 0.9;
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        var lx = x % tw, ly = y % th, gx = Math.min(lx, tw - lx), gy = Math.min(ly, th - ly), tx = Math.floor(x / tw), ty = Math.floor(y / th);
        var v = 0.5 + (fbm(x / n * 6, y / n * 6, 6, 4) - 0.5) * 0.16 + (fbm(x / n * 24, y / n * 24, 24, 2) - 0.5) * 0.08 + (hash2(tx + 3, ty + 7) - 0.5) * 0.06;
        if (gx < gp || gy < gp) v = 0.02; else if (gx < gp + 1 || gy < gp + 1) v -= 0.03;
        L[y * n + x] = clamp(v, 0, 1);
      }
      return L;
    }
    function texOf(cv, noSrgb) { var t = new THREE.CanvasTexture(cv); t.colorSpace = noSrgb ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); return t; }
    function paintCv(n, L, colorAt, rot) {
      var cv = document.createElement('canvas'); cv.width = cv.height = n; var g = cv.getContext('2d', { willReadFrequently: true }), out = g.createImageData(n, n), d = out.data;
      for (var i = 0, q = 0; i < L.length; i++, q += 4) { var c = colorAt(L[i]); d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 255; }
      g.putImageData(out, 0, 0);
      if (!rot) return cv;
      var r = document.createElement('canvas'); r.width = r.height = n; var rg = r.getContext('2d'); rg.translate(n, 0); rg.rotate(Math.PI / 2); rg.drawImage(cv, 0, 0); return r;
    }
    // 425번: 바닥 PBR 맵 생성은 통합 재질 공장(mat3d.js)으로 이동
    function floorBands(s) {      // [{ c: [r, g, b], w: 비율 }] 어두운 → 밝은. 세 묶음이 있으면 그것, 없으면 잰 색 둘레로 셋
      var bs = s && s.bands && Array.isArray(s.bands.묶음) ? s.bands.묶음.filter(function (b) { return b && b.L != null; }) : [];
      if (bs.length >= 2) return bs.slice().sort(function (p, q) { return p.L - q.L; }).map(function (b) { return { c: hex2rgb(lab2hex(b)), w: Math.max(0.02, +b.비율 || 0.33) }; });
      var c = hex2rgb(s.hex), k = 18;
      return [{ c: [c[0] - k, c[1] - k * 1.02, c[2] - k * 1.05], w: 0.25 }, { c: c, w: 0.5 }, { c: [c[0] + k * 0.85, c[1] + k * 0.82, c[2] + k * 0.78], w: 0.25 }];
    }
    function floorPat(s) {      // 잰 재료 → 무늬(카펫은 한 색). 재료를 안 골랐으면 이름에 '타일'이 있을 때만 타일, 아니면 마루
      var k = s && s.mat && s.mat.k;
      if (k) return FLOORV[k] ? k : null;
      return /타일/.test(s && s.name || '') ? 'tile' : 'wood';
    }
    function apply() {
      if (!ALIVE) return;
      var s = surf('floor'), pat = s ? floorPat(s) : null, F = pat ? FLOORV[pat] : null, gl = s && s.mat ? GLOSS[s.mat.gl] || 0 : 0;
      var rot = !!(WINS[0] && WINS[0].wall % 2 === 1);      // 판 길이는 창 쪽을 향해(창이 옆 벽이면 돌림)
      var bands = s ? floorBands(s) : null, im = F && F.img ? img(F.img) : null;
      var key = [s && s.hex, JSON.stringify(bands), pat, rot, !!im, gl].join('|');
      if (key === fKey) return; fKey = key;
      if (!s || !F || (F.img && !im)) { floorP.dress(null); return; }
      var n = 512, L = F.proc ? stoneLum(n) : lumOf(im, n);
      var B = 1024, hist = new Uint32Array(B), i, k, j;
      for (i = 0; i < L.length; i++) hist[Math.min(B - 1, L[i] * B | 0)]++;
      var tot = bands.reduce(function (t, b) { return t + b.w; }, 0), cum = 0, ctr = bands.map(function (b) { var c = (cum + b.w / 2) / tot; cum += b.w; return c; });
      var avg = [0, 1, 2].map(function (j) { return bands.reduce(function (t, b) { return t + b.c[j] * b.w; }, 0) / tot; }), st = F.str || 1;
      var LUT = new Float32Array(B * 3), run = 0;
      for (i = 0; i < B; i++) {
        var r = (run + hist[i] / 2) / L.length; run += hist[i];
        k = 0; while (k < ctr.length - 1 && r > ctr[k + 1]) k++;
        var a = bands[k].c, b = (bands[k + 1] || bands[k]).c, t = k < ctr.length - 1 ? clamp((r - ctr[k]) / (ctr[k + 1] - ctr[k]), 0, 1) : 0;
        if (r < ctr[0]) { b = a; t = 0; }
        var sd = F.seam && i / B < 0.24 ? (0.24 - i / B) / 0.24 * F.seam : 0;
        for (j = 0; j < 3; j++) LUT[i * 3 + j] = (avg[j] + ((a[j] + (b[j] - a[j]) * t) - avg[j]) * st) * (1 - sd);
      }
      var cv = paintCv(n, L, function (v) { var q = Math.min(B - 1, v * B | 0) * 3; return [LUT[q], LUT[q + 1], LUT[q + 2]]; }, rot);
      var pm = PBR_OPT.floorPBRMaps(n, L, pat, gl, rot);
      floorP.dress(texOf(cv), rot ? [F.h, F.w] : [F.w, F.h], pm.ntx, pm.rtx);
      floorP.mat.envMapIntensity = PBR_OPT.floorEnvIntensity(gl);
      PBR_OPT.markBounceDirty();
    }
    return { apply: apply };
  })();
  // ───── 375번: 블라인드 무늬(실이 섞인 원단, 결정 #595 · 문서 #866) — 앞 판 · 뒤 겹의 막힌 띠에 실제 크기(256칸 × 실 굵기)로 깐다. 비치는 띠는 화면 색 그대로 ─────
  //  무늬 판은 원단 · 색마다 한 번만 짓고, 작은 판(멀리서 볼 그림)을 빛 기준으로 같이 지어 멀리 볼수록 화면 색으로 모이고 줄이 일렁이지 않게(밉맵 · 비스듬히 볼 때 거르기)
  var WV = (function () {
    var cache = new Map();
    function texFor(w, seed) {
      var k = seed + '|' + JSON.stringify(w), cv, t;
      if (!cache.has(k)) { cv = weaveCanvas(w, 256, weaveSeed(seed)); t = new THREE.CanvasTexture(cv); t.mipmaps = weaveMips(cv); t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); cache.set(k, { t: t, s: 256 * w.thread / 1000 }); }
      return cache.get(k);
    }
    function patFor(p, seed, mm) {      // 385번: 콤비 무늬 판 — 솔리드 띠 한 장(두 색은 두 장). 띠 높이(mm)마다 따로(결 굵기 · 반짝이 간격이 mm라서), 멀리서 볼 판은 실 무늬와 같게 빛 기준으로
      var k = seed + '|' + mm + '|' + JSON.stringify(p), cv, t;
      if (!cache.has(k)) { cv = bandCanvas(p, 256, weaveSeed(seed), mm); t = new THREE.CanvasTexture(cv); t.mipmaps = weaveMips(cv); t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping /* 띠 위 끝에 아래 끝 색이 번지지 않게 */; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); cache.set(k, { t: t }); }
      return cache.get(k);
    }
    function dress(o, on) {      // 블라인드 한 장 — 무늬가 있는 원단이 걸렸으면 앞 판 · 뒤 겹에 무늬, 아니면 걷음(한 색)
      var f = LAYER.blind, bp = on && f ? bandPat() : null, w = on && f && !bp ? f.weave : null, c, t1, t2;
      if (bp) {      // 385번: 콤비 무늬 모양 — 띠마다 맞춘 자리(bandUv)에 한 장씩(판 반복은 자리가 정함)
        c = patFor(bp, (f.name || '') + '|' + (f.hex || ''), Math.round(bandNow()[0] * 1000));
        if (o.p.tx && o.p.tx.source === c.t.source) return;
        t1 = c.t.clone(); t2 = c.t.clone(); t1.needsUpdate = t2.needsUpdate = true;
        o.p.dress(t1, null); o.ps.dress(t2, null); return;
      }
      if (!w) { if (o.p.tx) o.p.dress(null); if (o.ps.tx) o.ps.dress(null); return; }
      c = texFor(w, (f.name || '') + '|' + (f.hex || ''));
      if (o.p.tx && o.p.tx.source === c.t.source) return;      // 이미 그 무늬
      t1 = c.t.clone(); t2 = c.t.clone(); t1.needsUpdate = t2.needsUpdate = true;
      o.p.dress(t1, [c.s, c.s]); o.ps.dress(t2, [c.s, c.s]);
    }
    return { dress: dress };
  })();
  function peek() {      // 시험용 — 안을 들여다보기만(앱은 쓰지 않는다)
    return { S: S, C: C, A: A, R: R, P: P, V: V, WINS: WINS, BOXES: BOXES, DELTA: function () { return DELTA; }, LAYER: LAYER, kindNow: kindNow, CB: CB, BB: BB, groups: groups, place: place, setView: setView, goStep: goStep, nudge: nudge, sizeNow: sizeNow, lvNow: lvNow, bkNow: bkNow, partDone: partDone, num: function () { return NUM; }, panelNext: panelNext, keyPress: keyPress, curNext: curNext,
      outside: function () { return OUT3D ? OUT3D.stats() : null; }, setScn: setScn, scnNow: scnNow, setFloor: setFloor, flrNow: flrNow, bayIdx: bayIdxNow,      // 420·423번 시험용
      sash: function () { return { hex: sashHexNow(), lineHex: '#' + sashLineMat.color.getHexString(), lineOp: sashLineMat.opacity }; },
      mold: function () { return { on: moldOnNow(), count: WALLS.reduce(function (a, w) { return a + w.mold.filter(function (m) { return m.visible; }).length; }, 0) }; },      // 408번 시험용
      portal: function () { var n = 0, rn = 0, rf = 0; for (var k in POOL) if (POOL[k] && POOL[k].kind === 'glass' && POOL[k].live && POOL[k].portal) { n++; if (POOL[k].pRail.visible) rn++; if (POOL[k].glRefl && POOL[k].glRefl.visible) rf++; } return { stencil: !!renderer.getContextAttributes().stencil, railOn: railOnNow(), portals: n, railsVis: rn, reflVis: rf, floor: flrNow() }; },      // 410·420번 시험용
      polish412: function () { var bc = 0, cc = 0; for (var k in POOL) if (POOL[k] && POOL[k].kind === 'blind' && POOL[k].live) { if (POOL[k].botBar && POOL[k].botBar.visible) bc++; if (POOL[k].cord && POOL[k].cord.visible) cc++; } return { dpr: renderer.getPixelRatio(), shadowRes: PBR_OPT.stats().shadowRes, lineOp: +lineMat.opacity.toFixed(3), lineVis: lineMat.visible, aoWalls: 0, aoOp: 0, coveHaloOp: LMP.coveHaloMat ? +LMP.coveHaloMat.opacity.toFixed(3) : 0, mainHaloOp: LMP.mainHaloMat ? +LMP.mainHaloMat.opacity.toFixed(3) : 0, blindBotBars: bc, blindCords: cc }; },      // 412·425번 시험용
      woodOpt: function () { var b0 = POOL.b0, pos = b0 && b0.sm && b0.sm.geometry && b0.sm.geometry.attributes && b0.sm.geometry.attributes.position; return { wround: !!C.wround, slat35: !!C.slat35, tape: !!C.tape, slatMm: slatMm(bkNow()), nsl: b0 ? b0.nsl || 0 : 0, verts: pos ? pos.count : 0, cornerView: S.view === 'corner', vc: V.c, cornerOK: cornerOK(), cornerPt: cornerPt() }; },      // 415번 시험용
      furn3d: function () { return { ready: !!window.RedamFurn3D, active3d: S.items.filter(function (x) { return !!x.is3d; }).length, total: S.items.length, textures: PBR_OPT.mat3d.furnTexturesLoaded() }; },      // 409·425번 시험용
      ltB: function () { if (kindNow() !== 'blind') return null; var fb = ltFaceB(), bb = BB(), lk = ltLeaks(WINS[bb.j], bb), q = fb.slat ? ltSlat(ltSlatPh(), fb.kn) : null; return { kn: fb.kn, dark: fb.dark, face: fb.face, low: fb.low, pass: ltPassB(), leak: [lk.l, lk.r, lk.b], zo: bb.zo, inBox: bb.inBox, el: LT.el, slat: q, combi: fb.band ? combiPhase(bb) : null }; },
      lt: function () { return { out: LT.out, tg: LT.tg, mo: moNow(), mov: moDraw(), hr: tmNow(), hrv: hrDraw(), wx: LT.wx, wxv: LT.wxv, flowing: !!LT.flow, night: isNightNow(), on: ltIsOn(), onv: LT.onv, br: LT.br, brv: LT.brv, km: LT.km, cf: lmCf(), cove: !!LT.cove, covev: LT.covev, lmpOn: LMP.on, lmpN: LMP.on ? (LMP.mainE.length + LMP.coveE.length) : 0, mainN: LMP.mainE.length, coveN: LMP.coveE.length, touched: LT.touched, rate: LAYER.drape && LAYER.drape.hex && (kindNow() === 'double' || kindNow() === 'drape') ? 1 - ltDT(0) : null, k: LTK[LT.k], mul: ltMul(), pass: LT.pv, room: ltIn(), back: ltBack(), sun: ltSun(), skyEl: sunSky()[1], sunC: SUN.c.slice(), sunTCount: 0 }; }, ltSet: function (o) { if (o.el != null) { LT.el = clamp(+o.el, 5, 80); blindsGeo(); } if (o.on != null) { LT.on = !!o.on; LT.touched = true; } if (o.cf != null) { LT.cf = clamp(Math.round(+o.cf), 0, 4); LT.dirty = true; } if (o.cove != null) { LT.cove = !!o.cove; LT.dirty = true; } if (o.k != null) LT.k = clamp(o.k, 0, 5); if (o.br != null) { LT.br = LT.brv = clamp(Math.round(+o.br * 100) / 100, LTBR_MIN, LTBR_MAX); LT.dirty = true; } if (o.km != null) LT.km = o.km === 'b' ? 'b' : 'k'; if (o.wx != null) { LT.wx = LT.wxv = clamp(Math.round(+o.wx), 0, 2); LT.dirty = true; } if (o.mo != null) { LT.mo = clamp(Math.round(+o.mo), 1, 12); LT.dirty = true; } if (o.hr != null) { LT.hr = clamp(Math.round(+o.hr * 2) / 2, 0, 23.5); LT.dirty = true; if (!isNightAt(moNow(), LT.hr)) LT.dayHr = LT.hr; } if (o.flow) { tmGoTo(moNow(), tmNow(), false); return; } if (o.out != null && o.hr == null && o.wx == null) { LT.flow = null; LT.tg = LT.out = clamp(o.out, 0, 1); S.night = LT.tg <= NIGHT; LT.sig = ''; render(false); ltPaint(); return; } LT.tg = ltOutAt(moNow(), tmNow(), LT.wx); S.night = isNightNow(); LT.sig = ''; ltSnap(); ltPaint(); }, slit: function (v) { C.slit = v; slitGo(); }, snap: function () { return snapShot(); }, openTo: function (v, sv) { C.open = clamp(v, 0, 1); if (sv != null) C.sopen = clamp(sv, 0, 1); LT.snap = true; openGeo(); syncOpen(); paintUI(); LT.snap = false; },
      slv: function () { return SLV; }, hemv: function () { return [HEMV, DHEMV]; }, lampv: function () { return LAMPV.slice(); }, setSpill: function (v) { LTSP = clamp(+v, 0, 1.5); ltAll(); invalidate(); }, gtao: function () { return PBR_OPT.light3d.stats(); }, setGtao: function (on) { PBR_OPT.setGtaoEnabled(on); LT.sig = ''; ltPaint(); }, capturePhoto: capturePhoto, isIdle: function () { return !raf && !tweens.length && !curtFastTimer && !CURT_FAST && !orbitDprActive; }, undo: undo, undoN: function () { return UNDO.length; }, surfs: SURFS,
      camY: function () { return cam.position.y; }, setEyeH: setEyeH, runners: function (gi) { var st = POOL['c' + (gi || 0)]; return st ? { d: st.dr && st.dr.u ? Array.from(st.dr.u) : null, s: st.sr && st.sr.u ? Array.from(st.sr.u) : null } : null; }, curVis: function (gi) { var st = POOL['c' + (gi || 0)]; return st ? { l: st.l.m.visible, r: st.r.m.visible, sh: st.sh.visible, gl: st.gl.visible, gr: st.gr.visible } : null; },
      pbr: function () { var s0 = POOL.c0, b0 = POOL.b0, dm = s0 && s0.l && s0.l.m.material, sm0 = s0 && s0.sh && s0.sh.material; return { engine: PBR_OPT.stats(), drapeMat: dm && dm.userData ? { managed: !!dm.userData.pbrManaged, physical: !!dm.isMeshPhysicalMaterial, sheen: dm.sheen || 0, sheenRoughness: dm.sheenRoughness || 0, tile: dm.userData.pbrTiles ? { dE: dm.userData.pbrTiles.deltaE, mean: dm.userData.pbrTiles.meanHex, target: dm.userData.pbrTiles.targetHex } : null } : null, sheerMat: sm0 && sm0.userData ? { managed: !!sm0.userData.pbrManaged, physical: !!sm0.isMeshPhysicalMaterial, sheen: sm0.sheen || 0, tile: sm0.userData.pbrTiles ? { dE: sm0.userData.pbrTiles.deltaE, mode: sm0.userData.pbrTiles.recipe.light.mode } : null } : null, blindMat: b0 && b0.m ? { managedM: !!(b0.m.material && b0.m.material.userData.pbrManaged), physicalM: !!(b0.m.material && b0.m.material.isMeshPhysicalMaterial), managedSM: !!(b0.sm.material && b0.sm.material.userData.pbrManaged) } : null }; },
      layout: layout, render: render, openGeo: openGeo, syncOpen: syncOpen, openSoon: openSoon, curtFast: function () { return CURT_FAST; }, flushCurtFast: flushCurtFast,
      l2s: function (wall, x, y, z) { WG[wall].updateMatrixWorld(); var q = L2W(wall, x, y, z).clone().project(cam), r = stage.getBoundingClientRect(); return { x: r.left + (q.x * 0.5 + 0.5) * r.width, y: r.top + (-q.y * 0.5 + 0.5) * r.height }; } };
  }
  DEF = pack(true);
  function setLayerLive(ly, fObj) { if (!ALIVE || !ly) return; var ef = fObj ? enrichAppFab(Object.assign({}, fObj), { fabricId: fObj.id || '', colorName: fObj.colorName || '' }) : null; LAYER[ly] = ef; LAYER_BASE[ly] = ef; BPREV[ly] = false; if (ly === 'sheer' && ef && LVD[ef.density] != null) C.sl = LVD[ef.density]; openGeo(); sharesDirty = true; render(); }
  return { settled: settled, snap: snapShot, capturePhoto: capturePhoto, start: start, stop: stop, back: goBack, finish: finish, setLayer: setLayerLive, key: onKey, blur: function () { nudgeStop(); PINCH.clear(); pinch0 = null; DN_DRAG = null; dnClear(); tmWheelStopDrag(); if (LTH) { LTH.el.classList.remove('hold'); LTH = null; } if (drag && drag.type === 'look') endDrag(); PBR_OPT.setDragging(false); if (syncOrbitDpr(false) && ALIVE) invalidate(); }, alive: function () { return ALIVE; }, info: info, peek: peek };
  }      // makeEngine 끝

  // ───────── 앱 → 입체 방: 받은 값 읽기(258번) — 크기는 폰 실측 → 앱의 크기 → 기본값(측정에서 확인) 순 ─────────
  // ───────── 375번(결정 #595 · 문서 #866 · AI 할 일 #203): 실이 섞인 원단의 무늬 — 원단 고르기 견본 칩(RedamWeave.css)과 입체 방 블라인드가 같은 셈을 씀 ─────────
  //  색의 weave = { threads: [{ hex, share }…] 어두운 실부터 · lay: 놓임(h 가로결 · grid 격자 · slub 마디 · dot 점 · pic 그림) · mm: { thread: 실 굵기, run: 결 길이 } } — 서버 입력표 넣기가 채움
  //  지금 그릴 줄 아는 놓임은 가로결 하나(놓임이 비어 있으면 가로결 — BA 4401~4404). 다른 놓임은 그릴 줄 알 때까지 지금처럼 한 색. 추천 · 점수 · 이름은 그대로 화면 색(멀리서 본 색)
  var WEAVE_DRAW = { h: 1 };
  function weaveOf(w) {      // 받은 weave → 그릴 무늬 { threads, lay, thread(mm), run(mm) } · 못 그리면 null
    if (!w || typeof w !== 'object' || !Array.isArray(w.threads)) return null;
    var th = w.threads.filter(function (x) { return x && typeof x.hex === 'string' && /^#[0-9a-f]{6}$/i.test(x.hex) && +x.share > 0; }).map(function (x) { return { hex: x.hex, share: +x.share }; });
    var lay = w.lay || 'h', mm = w.mm && typeof w.mm === 'object' ? w.mm : {};
    function n(v, a, b, d) { v = +v; return isFinite(v) && v >= a && v <= b ? v : d; }
    return th.length >= 2 && th.length <= 6 && WEAVE_DRAW[lay] === 1 ? { threads: th, lay: lay, thread: n(mm.thread, 0.1, 3, 0.4), run: n(mm.run, 2, 200, 16) } : null;
  }
  // ───── 385번(AI 할 일 #235 · 결정 #626 · #628): 한 색으로 못 담는 콤비 · 알루미늄 — 색의 pat(무늬 모양). 서버 팩의 색 칸, 책자 입력 넣기가 건드리지 않음 ─────
  //  band2 { c: [첫 띠, 둘째 띠] } 솔리드 띠가 번갈아(바이오 엘리스) · grad { c: [위 연한 끝, 아래 진한 끝] } 띠마다 위 → 아래(레인보우) · grain { c: [바탕, 결 줄], q 결 몫, t 맨 위 밝은 띠 mm } 결 줄이 아래로 갈수록 빽빽(알로스우드)
  //  stripe { s: [[색, mm] 위 → 아래], g: { c 반짝이 색, p 반짝이 줄 간격 mm, a 면적 몫 } } 여러 색 가는 줄 + 금색 반짝이 실(돌체) · metal { m: pearl 펄 | hair 헤어라인 } · perf { z: [막힘, 타공, …] mm | null 전체 타공 }
  //  콤비 넷은 솔리드 띠 한 장 = 무늬 한 장(띠마다 되풀이, 멀리 볼수록 띠의 평균 색으로 모임). 알루미늄 둘은 입체 방에서 광택 · 구멍으로 드는 빛만, 작은 결 · 구멍은 견본 칩에서(결정 #628 ①)
  var PAT_BAND = { band2: 1, grad: 1, grain: 1, stripe: 1, jacq: 1 };      // 387번: jacq(오리온 · 헤라 자카드 ↔ 가로 줄무늬 교대) 추가
  function patN(v, a, b, d) { v = +v; return isFinite(v) && v >= a && v <= b ? v : d; }
  function patOf(p) {      // 받은 pat → 그릴 모양 · 못 그리면 null(지금처럼 한 색 · 실 무늬)
    if (!p || typeof p !== 'object') return null;
    var k = p.k, c = Array.isArray(p.c) ? p.c.map(hexOk) : [], s, g, z;
    if (k === 'band2' && c.length === 2 && c[0] && c[1]) return { k: k, c: c };
    if (k === 'grad' && c.length >= 2 && c.length <= 6 && c.every(Boolean)) return { k: k, c: c };      // 387번: 레인보우 3색(위 → 가운데 → 아래) 등 다색 그라데이션 지원
    if (k === 'grain' && (c.length === 2 || c.length === 3) && c.every(Boolean)) return { k: k, c: c, q: patN(p.q, 0.1, 0.9, 0.45), t: patN(p.t, 0, 40, 14) };      // 387번: 알로스우드 3실 직조 · 맨 위 밝은 띠 t mm(AW-205는 0)
    if (k === 'jacq' && (p.m === 'orion' || p.m === 'hera') && c.length === 2 && c[0] && c[1]) return { k: k, m: p.m, c: c, st: Math.round(patN(p.st, 5, 25, 15)) };      // 387번: 오리온 · 헤라 교대 2띠(홀수 띠 자카드 · 짝수 띠 가로 줄무늬)
    if (k === 'stripe' && Array.isArray(p.s)) {
      s = p.s.filter(function (q) { return Array.isArray(q) && hexOk(q[0]) && +q[1] > 0; }).map(function (q) { return [q[0], +q[1]]; }); g = p.g && typeof p.g === 'object' ? p.g : {};
      return s.length >= 2 && s.length <= 300 ? { k: k, s: s, g: { c: hexOk(g.c) || '#E9D29A', p: patN(g.p, 1, 20, 2.5), a: patN(g.a, 0, 0.1, 0.02) } } : null;
    }
    if (k === 'metal' && (p.m === 'pearl' || p.m === 'hair')) return { k: k, m: p.m };
    if (k === 'perf') { z = Array.isArray(p.z) ? p.z.map(Number) : null; if (z && (z.length < 2 || !z.every(function (v) { return v > 0 && v < 30; }))) return null; return { k: k, z: z }; }      // z가 틀리면 막힘 · 타공 차례가 밀리므로 그리지 않음
    return null;
  }
  function patRand(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function patLin(h) { return [1, 3, 5].map(function (j) { var v = parseInt(h.slice(j, j + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); }
  function patEnc(v) { v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(Math.max(0, v), 1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, v)) * 255); }
  function patY(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function patJacqMask(m, w, h) {      // 387번: 오리온(물결 지브라) · 헤라(꽃·나뭇잎 덩굴) 자카드 무늬 마스크(좌우 이음매 없음 · 1:1 비율)
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var g = cv.getContext('2d');
    if (m === 'orion') {
      var im = g.createImageData(w, h), d = im.data, x, y, u, v, idx;
      for (y = 0; y < h; y++) {
        v = y / h;
        for (x = 0; x < w; x++) {
          u = x / w;
          var ph1 = u * 2.0 + v * 3.6 + 0.30 * Math.sin(u * 6.2832 + v * 4.4) + 0.14 * Math.sin(u * 12.5664 - v * 6.8 + 1.1) + 0.10 * Math.cos(u * 6.2832 - v * 9.0);
          var th1 = 0.06 + 0.26 * (0.5 + 0.5 * Math.sin(u * 6.2832 + v * 7.8 + 0.6));
          var e1 = lim((Math.sin(ph1 * 6.2832) - th1) * 9.0 + 0.5, 0, 1);
          var ph2 = u * 1.0 - v * 2.4 + 0.22 * Math.cos(u * 6.2832 + v * 5.2);
          var e2 = lim((Math.sin(ph2 * 6.2832) - 0.62) * 9.5 + 0.5, 0, 1);
          var val = Math.max(e1, e2 * 0.94);
          idx = (y * w + x) * 4; d[idx] = d[idx + 1] = d[idx + 2] = Math.round(val * 255); d[idx + 3] = 255;
        }
      }
      g.putImageData(im, 0, 0); return cv;
    }
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.save(); g.scale(1, h / w);      // 3D(75×75mm)에서 왜곡 없도록 정사각형 좌표계로 그림
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
    function leaf(cx, cy, ang, len, wid) {
      g.save(); g.translate(cx, cy); g.rotate(ang);
      g.beginPath(); g.moveTo(0, 0);
      g.bezierCurveTo(len * 0.28, -wid, len * 0.72, -wid * 0.72, len, 0);
      g.bezierCurveTo(len * 0.72, wid * 0.72, len * 0.28, wid, 0, 0);
      g.fill(); g.restore();
    }
    function blossom(cx, cy, ang, sz) {
      g.save(); g.translate(cx, cy); g.rotate(ang);
      leaf(0, 0, -0.52, sz * 0.92, sz * 0.30); leaf(0, 0, 0.0, sz * 1.15, sz * 0.34); leaf(0, 0, 0.52, sz * 0.92, sz * 0.30);
      g.restore();
    }
    for (var ox = -1; ox <= 1; ox++) {
      g.save(); g.translate(ox * w, 0);
      g.lineWidth = Math.max(1.8, w * 0.022);
      g.beginPath(); g.moveTo(0, w * 0.80); g.bezierCurveTo(w * 0.22, w * 0.82, w * 0.26, w * 0.20, w * 0.50, w * 0.20); g.bezierCurveTo(w * 0.74, w * 0.20, w * 0.78, w * 0.82, w, w * 0.80); g.stroke();
      g.lineWidth = Math.max(1.3, w * 0.015);
      g.beginPath(); g.moveTo(w * 0.22, w * 0.54); g.quadraticCurveTo(w * 0.08, w * 0.36, w * 0.16, w * 0.14); g.stroke();
      g.beginPath(); g.moveTo(w * 0.74, w * 0.44); g.quadraticCurveTo(w * 0.90, w * 0.58, w * 0.82, w * 0.86); g.stroke();
      g.beginPath(); g.moveTo(w * 0.46, w * 0.22); g.quadraticCurveTo(w * 0.56, w * 0.52, w * 0.44, w * 0.76); g.stroke();
      blossom(w * 0.16, w * 0.18, -1.25, w * 0.23); blossom(w * 0.44, w * 0.74, 1.35, w * 0.22); blossom(w * 0.82, w * 0.82, 0.95, w * 0.21); blossom(w * 0.86, w * 0.22, -0.55, w * 0.19);
      leaf(w * 0.06, w * 0.76, -0.65, w * 0.22, w * 0.075); leaf(w * 0.24, w * 0.54, 0.30, w * 0.24, w * 0.08); leaf(w * 0.31, w * 0.34, -0.90, w * 0.23, w * 0.075); leaf(w * 0.48, w * 0.22, -0.18, w * 0.24, w * 0.08);
      leaf(w * 0.54, w * 0.36, 0.55, w * 0.21, w * 0.07); leaf(w * 0.66, w * 0.28, -0.75, w * 0.22, w * 0.075); leaf(w * 0.74, w * 0.46, -0.35, w * 0.23, w * 0.075); leaf(w * 0.65, w * 0.66, 2.35, w * 0.21, w * 0.07);
      leaf(w * 0.24, w * 0.86, -2.55, w * 0.20, w * 0.07); leaf(w * 0.04, w * 0.36, 0.35, w * 0.19, w * 0.065);
      g.restore();
    }
    g.restore(); return cv;
  }
  function bandCanvas(p, n, seed, mm) {      // 솔리드 띠 한 장(위 → 아래)을 n × n 칸에(band2 · jacq는 위 반 · 아래 반에 두 장). mm: 띠 높이. 색은 빛 기준(선형)으로 칠함
    var cv = document.createElement('canvas'), g, im, d, F = new Float32Array(n * n * 3), R = patRand(seed), px = mm / n, x, y, i, j;
    function put(x, y, c) { var q = (y * n + x) * 3; F[q] = c[0]; F[q + 1] = c[1]; F[q + 2] = c[2]; }
    function row(y, c) { for (var x = 0; x < n; x++) put(x, y, c); }
    function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    function mul(c, m) { return [c[0] * m, c[1] * m, c[2] * m]; }
    if (p.k === 'band2') {      // 387번: 바이오 엘리스 두 색 띠 + 미세 직물 가로결
      var A = patLin(p.c[0]), B = patLin(p.c[1]);
      for (y = 0; y < n; y++) {
        var b0 = y < n / 2 ? A : B, rj0 = 1 + (R() - 0.5) * 0.032;
        for (x = 0; x < n; x++) put(x, y, mul(b0, rj0 * (1 + 0.014 * Math.sin(x / n * 100.53 + y * 1.7))));
      }
    } else if (p.k === 'grad') {      // 387번: 레인보우 다색(3색) 그라데이션 — 위(연함) → 가운데 → 아래(진함)
      var stp = p.c.map(patLin), lst = stp.length - 1;
      for (y = 0; y < n; y++) { var u = (y + 0.5) / n * lst, ix = Math.min(lst - 1, Math.floor(u)); row(y, mix(stp[ix], stp[ix + 1], u - ix)); }
    } else if (p.k === 'grain') {      // 387번: 알로스우드 3색 실 가로 직조 + 세로 날실 교차 + 상단 t mm(하얀색 + 진한색 아주 살짝, AW-205는 0)
      var C0 = patLin(p.c[0]), C2 = patLin(p.c[p.c.length - 1]), C1 = p.c.length >= 3 ? patLin(p.c[1]) : mix(C0, C2, 0.45);
      var ts = Math.min(n - 1, Math.round(p.t / px)), warpCols = Math.max(10, Math.round(mm / 2.2)), warpPer = n / warpCols;
      var Wcrisp = patLin('#F9F8F6'), Wtop = mix(mix(Wcrisp, C0, 0.14), C2, 0.025), Wfleck = mix(Wcrisp, C2, 0.11);
      var warpCol = ts > 0 ? mix(Wcrisp, C0, 0.30) : mix(C0, C1, 0.52);
      y = 0; var yi = 0;
      while (y < ts) {
        var th0 = Math.max(1, Math.round((0.55 + 0.50 * R()) / px)), yc0 = R() < 0.06 ? Wfleck : Wtop, sb0 = 1 + (R() - 0.5) * 0.03, ph0 = R() * 6.2832;
        for (j = 0; j < th0 && y + j < ts; j++) {
          var es0 = (th0 >= 2 && j === th0 - 1) ? 0.965 : 1.01;
          for (x = 0; x < n; x++) {
            var wp0 = ((x + (yi % 2) * warpPer * 0.5) % warpPer) / warpPer, wm0 = wp0 < 0.20 ? 1.02 : (wp0 < 0.34 ? 0.965 : 1.0);
            put(x, y + j, mul(yc0, sb0 * (1 + 0.015 * Math.sin(x / n * 12.5664 + ph0)) * es0 * wm0));
          }
        }
        y += th0; yi++;
      }
      while (y < n) {
        var th = Math.max(1, Math.round((0.50 + 0.72 * R()) / px)), u2 = Math.min(1, (y - ts + th * 0.5) / Math.max(1, n - ts));
        var w0 = Math.pow(1 - u2, 2.05) * 0.92 + 0.02, w1 = Math.sin(3.1416 * Math.pow(u2, 0.88)) * 0.86 + 0.10, w2 = Math.pow(u2, 1.48) * 1.05 + 0.035;
        var rr = R() * (w0 + w1 + w2), yc = rr < w0 ? C0 : (rr < w0 + w1 ? C1 : C2), sb = 1 + (R() - 0.5) * 0.075, ph = R() * 6.2832, fq = 2 + Math.floor(R() * 4);
        for (j = 0; j < th && y + j < n; j++) {
          var es = (th >= 2 && j === th - 1) ? 0.915 : (j === 0 ? 1.035 : 1.0);
          for (x = 0; x < n; x++) {
            var sl = 1 + 0.035 * Math.sin(x / n * 6.2832 * fq + ph), wp = ((x + (yi % 2) * warpPer * 0.5) % warpPer) / warpPer, col = mul(yc, sb * sl * es);
            if (wp < 0.22) col = mix(col, warpCol, ts > 0 ? 0.28 : 0.19);
            else if (wp < 0.36) col = mul(col, 0.905);
            put(x, y + j, col);
          }
        }
        y += th; yi++;
      }
    } else if (p.k === 'stripe') {      // 387번: 돌체 세밀 가로줄 + 꼬인 금사 셔머
      var S = 0, yy = 0, at = 0; p.s.forEach(function (s) { S += s[1]; });
      p.s.forEach(function (s) { var c = patLin(s[0]), e; at += s[1]; e = Math.round(at / S * n); for (; yy < e && yy < n; yy++) { var rj = 1 + (R() - 0.5) * 0.03; for (x = 0; x < n; x++) put(x, yy, mul(c, rj)); } });
      var G = patLin(p.g.c), pr = Math.max(1.5, p.g.p / px), dPer = n / Math.max(4, Math.round(n / Math.max(4, Math.round(2.3 / px))));
      for (var gy = pr * 0.5; gy < n; gy += pr) {
        var r0 = Math.floor(gy), phg = R() * 6.2832, off = R() * dPer;
        for (x = 0; x < n; x++) {
          var q = (r0 * n + x) * 3, cur = [F[q], F[q + 1], F[q + 2]], tw = 0.5 + 0.5 * Math.sin((x + off) / dPer * 6.2832);
          var bl = lim(0.14 + 0.64 * Math.pow(tw, 3.6) * (0.72 + 0.28 * Math.sin(x / n * 18.85 + phg)), 0, 0.82);
          put(x, r0, mix(cur, G, bl));
        }
      }
    } else if (p.k === 'jacq') {      // 387번: 오리온 · 헤라 교대 2띠 — 위 절반(홀수 띠) 자카드 무늬 · 아래 절반(짝수 띠) 가로 줄무늬
      var CL = patLin(p.c[0]), CD = patLin(p.c[1]), half = n >> 1, maskCv = patJacqMask(p.m, n, half), md = maskCv.getContext('2d').getImageData(0, 0, n, half).data, stCount = p.st || 15;
      for (y = 0; y < half; y++) {
        var rw1 = 1 + 0.024 * Math.sin(y * 3.4) + (R() - 0.5) * 0.02;
        for (x = 0; x < n; x++) { var mv = md[(y * n + x) * 4] / 255, col1 = p.m === 'orion' ? mix(CL, CD, mv) : mix(CD, CL, mv); put(x, y, mul(col1, rw1 * (1 + 0.022 * Math.sin(x * 1.6 + (y % 2) * 3.1416)))); }
      }
      for (y = half; y < n; y++) {
        var si = Math.min(stCount - 1, Math.floor((y - half) / half * stCount)), stCol = (si % 2 === 0) ? CD : CL, rw2 = 1 + 0.022 * Math.sin(y * 3.4) + (R() - 0.5) * 0.02;
        for (x = 0; x < n; x++) put(x, y, mul(stCol, rw2 * (1 + 0.02 * Math.sin(x * 1.6 + (y % 2) * 3.1416))));
      }
    }
    cv.width = cv.height = n; g = cv.getContext('2d'); im = g.createImageData(n, n); d = im.data;
    for (i = 0; i < n * n; i++) { d[i * 4] = patEnc(F[i * 3]); d[i * 4 + 1] = patEnc(F[i * 3 + 1]); d[i * 4 + 2] = patEnc(F[i * 3 + 2]); d[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return cv;
  }
  function slatCanvas(p, hex) {      // 387번: 견본 칩 — 128px 미세 알루미늄 펄 · 브러시드 헤어라인 / 진한 색 대비 보강 타공
    var b = patLin(hex), cv = document.createElement('canvas'), g, R = patRand(weaveSeed(hex + p.k + (p.m || ''))), x, y, i;
    function css(c) { return 'rgb(' + patEnc(c[0]) + ',' + patEnc(c[1]) + ',' + patEnc(c[2]) + ')'; }
    function k(m) { return [b[0] * m, b[1] * m, b[2] * m]; }
    function mix(a, c2, t) { return [a[0] + (c2[0] - a[0]) * t, a[1] + (c2[1] - a[1]) * t, a[2] + (c2[2] - a[2]) * t]; }
    if (p.k === 'metal') {
      var N = 128; cv.width = cv.height = N; g = cv.getContext('2d'); g.fillStyle = css(b); g.fillRect(0, 0, N, N);
      if (p.m === 'hair') {
        for (y = 0; y < N; y++) { g.globalAlpha = 0.35; g.fillStyle = css(k(0.92 + 0.16 * R())); g.fillRect(0, y, N, 1); }
        for (i = 0; i < 240; i++) { var sx = Math.floor(R() * N), sy = Math.floor(R() * N), slen = 12 + Math.floor(R() * 44); g.globalAlpha = 0.18 + 0.24 * R(); g.fillStyle = css(k(R() < 0.5 ? 1.18 : 0.84)); g.fillRect(sx, sy, slen, 1); if (sx + slen > N) g.fillRect(0, sy, sx + slen - N, 1); }
      } else {
        for (i = 0; i < 2400; i++) { var px = Math.floor(R() * N), py = Math.floor(R() * N), pw = R() < 0.25 ? 2 : 1, br = R() < 0.58; g.globalAlpha = 0.14 + 0.32 * R() * R(); g.fillStyle = css(br ? mix(b, [1, 1, 1], 0.30 + 0.30 * R()) : k(0.76 + 0.12 * R())); g.fillRect(px, py, pw, 1); }
      }
      g.globalAlpha = 1; return cv;
    }
    var W = 24, H = p.z ? 72 : 10, at = 0; cv.width = W; cv.height = H; g = cv.getContext('2d'); g.fillStyle = css(b); g.fillRect(0, 0, W, H);
    var isDark = patY(b) < 0.08, holeFill = isDark ? 'rgb(16,16,18)' : css(k(0.36)), rimFill = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.12)';
    (p.z || [0, H / 3]).forEach(function (z, zi) {
      var y0 = at * 3, y1 = (at + z) * 3; at += z; if (zi % 2 === 0) return;
      for (var r = 0, yy = y0 + 2.5; yy < y1 - 1; r++, yy += 5) for (var xx = r % 2 ? 4.5 : 1.5; xx < W; xx += 6) {
        g.fillStyle = rimFill; g.beginPath(); g.arc(xx, yy + 0.4, 1.65, 0, 6.2832); g.fill();
        g.fillStyle = holeFill; g.beginPath(); g.arc(xx, yy, 1.45, 0, 6.2832); g.fill();
      }
    });
    return cv;
  }
  function patCss(p, c, key) {      // 견본 칩 · 카드 바탕 CSS — 콤비는 솔리드 띠 한 장(두 색 · 자카드 교대는 위아래 반반), 알루미늄은 광택 줄 + 미세 펄 · 결 · 구멍
    var hex = hexOk(c.hex) || (p.c ? p.c[0] : p.s ? p.s[0][0] : '#cccccc'), k = key + '|' + hex + '|' + JSON.stringify(p), u;
    var mm = p.k === 'jacq' ? 75 : (p.k === 'grad' ? 140 : (p.k === 'stripe' ? 90 : 100));
    if (!WEAVE_CSS.has(k)) { try { WEAVE_CSS.set(k, (PAT_BAND[p.k] ? bandCanvas(p, 256, weaveSeed(key), mm) : slatCanvas(p, hex)).toDataURL('image/png')); } catch (e) { WEAVE_CSS.set(k, null); } }
    u = WEAVE_CSS.get(k); if (!u) return null;
    if (PAT_BAND[p.k]) return 'url(' + u + ') 0 0 / 100% 100% no-repeat, ' + hex;
    if (p.k === 'metal') {
      if (p.m === 'hair') return 'linear-gradient(155deg, rgba(255,255,255,0) 18%, rgba(255,255,255,0.42) 45%, rgba(255,255,255,0.12) 55%, rgba(255,255,255,0) 74%), url(' + u + ') 0 0 / 128px 128px repeat, ' + hex;
      return 'linear-gradient(150deg, rgba(255,255,255,0.06) 15%, rgba(255,255,255,0.34) 46%, rgba(255,255,255,0.04) 72%), url(' + u + ') 0 0 / 128px 128px repeat, ' + hex;
    }
    return 'url(' + u + ') 0 0 / ' + (p.z ? '24px 72px' : '24px 10px') + ' repeat, ' + hex;
  }
  function weaveSeed(s) { var h = 2166136261, i; s = String(s); for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function weaveLum(n, seed, nx) {      // 가로결 모양(0 ~ 1, 가로 · 세로로 이어 깔림) — 두 가닥 굵기 결 · 한 가닥 결. nx: 한 장에 들어가는 결 길이 수
    //  몇 cm짜리 덩이는 넣지 않음: 한 장(약 10 cm)이 되풀이되며 보통 거리에서 마름모 무늬로 일렁였음(시험 12-04) — 실 굵기 결만 두면 멀어질수록 고르게 화면 색으로 모임
    function R(x, y, k) { var h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k + seed, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
    function N(x, y, px, py, k) { var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), x0 = ix % px, x1 = (x0 + 1) % px, y0 = iy % py, y1 = (y0 + 1) % py, a = R(x0, y0, k), b = R(x1, y0, k), c = R(x0, y1, k), d = R(x1, y1, k); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; }
    var L = new Float32Array(n * n), p1 = Math.max(1, Math.round(nx)), p2 = Math.max(2, Math.round(nx * 2.5)), h2 = n / 2, x, y, u, v;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) { u = x / n; v = y / n; L[y * n + x] = 0.55 * N(u * p1, v * h2, p1, h2, 1) + 0.45 * N(u * p2, v * n, p2, n, 2); }
    return L;
  }
  function weaveCanvas(w, n, seed) {      // 무늬 한 장(n × n 칸 = n × 실 굵기 mm) — 밝기 순위를 실 비율대로 나눠 실 색을 칠함(실 비율이 그대로 지켜짐)
    var L = weaveLum(n, seed, n * w.thread / w.run), idx = new Uint32Array(n * n), tot = 0, k = 0, cut, i, c, p, cv = document.createElement('canvas'), g, im, d;
    var rgb = w.threads.map(function (t) { tot += t.share; return [1, 3, 5].map(function (j) { return parseInt(t.hex.slice(j, j + 2), 16); }); });
    for (i = 0; i < idx.length; i++) idx[i] = i;
    idx.sort(function (a, b) { return L[a] - L[b]; });
    cv.width = cv.height = n; g = cv.getContext('2d'); im = g.createImageData(n, n); d = im.data; cut = w.threads[0].share / tot * idx.length;
    for (i = 0; i < idx.length; i++) { while (k < rgb.length - 1 && i >= cut) { k++; cut += w.threads[k].share / tot * idx.length; } c = rgb[k]; p = idx[i] * 4; d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255; }
    g.putImageData(im, 0, 0); return cv;
  }
  function weaveMips(cv) {      // 멀리서 볼 작은 판들 — 네 칸을 빛 기준(선형)으로 평균해 멀리 볼수록 실 색을 빛으로 섞은 평균(화면 색)에 모이게(문서 #866). 그림 엔진이 스스로 지으면 화면 값으로 섞여 조금 어두워짐
    var n = cv.width, out = [cv], A = cv.getContext('2d').getImageData(0, 0, n, n).data, F = new Float32Array(n * n * 3), G, m, i, j, x, y, c2, g, im, D;
    function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    function enc(v) { v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, v)) * 255); }
    for (i = 0; i < n * n; i++) for (j = 0; j < 3; j++) F[i * 3 + j] = lin(A[i * 4 + j]);
    while (n > 1) {
      m = n >> 1; G = new Float32Array(m * m * 3);
      for (y = 0; y < m; y++) for (x = 0; x < m; x++) for (j = 0; j < 3; j++) G[(y * m + x) * 3 + j] = (F[(2 * y * n + 2 * x) * 3 + j] + F[(2 * y * n + 2 * x + 1) * 3 + j] + F[((2 * y + 1) * n + 2 * x) * 3 + j] + F[((2 * y + 1) * n + 2 * x + 1) * 3 + j]) / 4;
      c2 = document.createElement('canvas'); c2.width = c2.height = m; g = c2.getContext('2d'); im = g.createImageData(m, m); D = im.data;
      for (i = 0; i < m * m; i++) { D[i * 4] = enc(G[i * 3]); D[i * 4 + 1] = enc(G[i * 3 + 1]); D[i * 4 + 2] = enc(G[i * 3 + 2]); D[i * 4 + 3] = 255; }
      g.putImageData(im, 0, 0); out.push(c2); F = G; n = m;
    }
    return out;
  }
  var WEAVE_CSS = new Map();
  function weaveCss(c, key) {      // 원단 고르기 견본 칩 · 카드 바탕 — CSS background 값(무늬를 못 그리면 null). 같은 원단 · 색은 한 번만 그림
    var p = patOf(c && c.pat), w, k, u;
    if (p && typeof document !== 'undefined') return patCss(p, c, key);      // 385번: 무늬 모양(콤비 띠 · 알루미늄)
    w = weaveOf(c && c.weave);
    if (!w || typeof document === 'undefined') return null;
    k = key + '|' + JSON.stringify(w);
    if (!WEAVE_CSS.has(k)) { try { WEAVE_CSS.set(k, weaveCanvas(w, 128, weaveSeed(key)).toDataURL('image/png')); } catch (e) { WEAVE_CSS.set(k, null); } }
    u = WEAVE_CSS.get(k);
    return u ? 'url(' + u + ') 0 0 / 64px 64px repeat, ' + (hexOk(c.hex) || w.threads[w.threads.length >> 1].hex) : null;
  }
  var KMAP = { double: 'double', drape_only: 'drape', sheer_only: 'sheer', blind_only: 'blind' };      // 앱 구성 · 폰 실측 구성 → 입체 방 구성
  var DIRW = { S: '남', E: '동', W: '서', N: '북', '남': '남', '동': '동', '서': '서', '북': '북' };
  var LVD = { light: 0, medium: 1, day: 2, heavy: 3 };      // 원단 비침(data.js density) → 비침 넷(많이 비침 · 은은한 비침 · 낮 가림 · 중지)
  var GAZE = { open: 'ok', some: 'some', high: 'high' }, LIGHT = { light: 'ok', soft: 'soft', dark: 'dark' };
  var BKM = { combi: 'combi', roll: 'roll', print: 'roll', wood: 'wood', alu: 'alu' };      // 원단 블라인드 종류 → 그리는 종류(프린트는 롤처럼)
  var FURT = { sofa: 1, bed: 1, table: 1, chair: 1, desk: 1, cab: 1, display: 1, aircon: 1 };
  var FURN = [[/소파|쇼파/, 'sofa'], [/침대/, 'bed'], [/식탁/, 'table'], [/의자/, 'chair'], [/책상/, 'desk'], [/책장|장식장|진열/, 'display'], [/에어컨/, 'aircon'], [/붙박이|수납|서랍|옷장|장$/, 'cab']];
  var ROOMS = ['거실', '안방', '작은방', '아이방', '서재', '주방', '알파룸', '드레스룸', '베란다'];
  function num(v) { var n = Number(v); return v != null && v !== '' && isFinite(n) && n > 0 ? n : null; }
  function zero(v) { var n = Number(v); return v != null && v !== '' && isFinite(n) && n >= 0 ? n : null; }
  function lim(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hexOk(h) { return typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h) ? h : null; }
  function clean(s) { return String(s == null ? '' : s).replace(/[<>&"]/g, '').trim(); }
  function itemKind(items) { var k = items.map(function (c) { return c && c.presetType; }); return k.indexOf('blind') >= 0 ? 'blind' : k.indexOf('sheer') >= 0 && k.indexOf('drape') >= 0 ? 'double' : k.indexOf('sheer') >= 0 ? 'sheer' : k.indexOf('drape') >= 0 ? 'drape' : null; }
  function sigOf(r) { r = r || {}; return hash(JSON.stringify([r.width || null, r.height || null, r.spaceWidth || null, r.spaceHeight || null, r.panes || null])); }      // 앱의 공간 크기가 그대로면 저장한 입체 방을 되살린다(구성은 언제나 앱 품목을 따름 — 품목을 나중에 골라도 측정은 남는다)
  function seedOf(items) { var o = { cw: null, ch: null, bw: null, bh: null }; (items || []).forEach(function (c) { if (!c) return; if (c.presetType === 'blind') { if (o.bw == null) { o.bw = Number(c.width) || null; o.bh = Number(c.height) || null; } } else if (o.cw == null && (c.presetType === 'drape' || c.presetType === 'sheer')) { o.cw = Number(c.width) || null; o.ch = Number(c.height) || null; } }); return o; }      // 앱 품목의 크기(cm) — 다시 열 때 견적에서 크기가 바뀌었으면 그 겹의 크기만 앱 값으로
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return 'g' + (h >>> 0).toString(36); }
  function surfOf(room, m, part) {      // 벽 · 바닥 색 — 앱에서 잰 색(사진 + 카드) → 폰 실측의 색 → 카드로 고른 색. 없으면 측정에서 견본을 고른다
    var cz = window.conciergeCore, p = null, mc, c;
    try { p = cz && cz.roomPart ? cz.roomPart(room, part) : null; } catch (e) { p = null; }
    mc = room.measuredColor && room.measuredColor[part];      // 368번: 잰 색에 딸린 재료(마루 · 타일 · 장판 · 카펫) · 광 · 밝기 세 묶음도 — 바닥 무늬가 씀. 태블릿은 mat · bands, 폰 실측은 phone.bands · phone.gloss
    var ph = mc && mc.phone || {}, mt = mc && mc.mat || null, gl = mt && mt.gl || ph.gloss || null, xm = mt || gl ? { k: mt ? mt.k : null, g: mt ? mt.g : 0, gl: gl } : null, xb = mc && (mc.bands || ph.bands) || null;
    if (p && p.src === 'measured' && hexOk(p.hex)) return { name: clean(p.name) || '측정한 색', hex: p.hex, mat: xm, bands: xb };
    if (mc && hexOk(mc.hex)) return { name: '측정한 색', hex: mc.hex, mat: xm, bands: xb };
    c = m && m.색 && hexOk(m.색[part === 'wall' ? '벽' : '바닥']);
    if (c) return { name: '실측 때 측정한 색', hex: c };
    if (p && hexOk(p.hex)) return { name: clean(p.name) || '카드로 고른 색', hex: p.hex };
    return null;
  }
  function sashOf(r, m) {
    var s = r && r.measuredColor && r.measuredColor.sash;
    if (s && hexOk(s.hex)) return { name: '측정한 색', hex: hexOk(s.hex) };
    var c = m && m.색 && hexOk(m.색.샷시);
    if (c) return { name: '실측 때 측정한 색', hex: c };
    return null;
  }
  function enrichAppFab(base, item) {      // 403번: FABRIC_DB + fabricColorOf로 실측 4수치 · 재질 · 광택 · 직조 전체 보강
    if (!base) return null;
    var db = typeof FABRIC_DB !== 'undefined' && Array.isArray(FABRIC_DB) ? FABRIC_DB : null;
    var it = item || {}, f = null, col = null, fid = it.fabricId || base.id || '', cname = it.colorName || base.colorName || '';
    if (db) {
      if (fid) f = db.find(function (x) { return x && x.id === fid; }) || null;
      if (!f && (base.name || it.fabricName)) {
        var tgt = String(it.fabricName || base.name || '').replace(/\s+/g, '');
        f = db.find(function (x) { return x && (String(x.name || '').replace(/\s+/g, '') === tgt || String((x.book || '') + (x.name || '')).replace(/\s+/g, '') === tgt); }) || null;
      }
    }
    if (f) {
      if (typeof fabricColorOf === 'function' && cname) try { col = fabricColorOf(f, cname); } catch (e) { col = null; }
      if (!col && Array.isArray(f.colors) && f.colors.length) {
        var hxL = base.hex ? String(base.hex).toLowerCase() : '';
        col = f.colors.find(function (c) { return (cname && c.name === cname) || (hxL && String(c.hex || '').toLowerCase() === hxL); }) || null;
      }
      base.id = f.id || base.id;
      base.book = f.book || base.book || '';
      base.fullName = [f.book, f.name].filter(Boolean).join(' ');
      if (f.texture != null) base.texture = f.texture;
      if (f.material != null) base.material = f.material;
      if (f.gloss != null) base.gloss = f.gloss;
      if (f.optics != null) base.optics = f.optics;
      if (f.blindLight != null) base.blindLight = f.blindLight;
      if (f.aluKind != null) base.aluKind = f.aluKind;
      if (f.woodFinish != null) base.woodFinish = f.woodFinish;
      var blv = typeof blackoutLevel === 'function' ? blackoutLevel(f) : f.blackout;      // 445번: 분류 화면 값 우선, 없으면 앱 판정(품명 암막 N%)으로 보충
      if (blv != null && !base.blackout) base.blackout = blv;
      if (f.density != null && !base.density) base.density = f.density;
      if (f.wide != null && base.wide == null) base.wide = !!f.wide;
      if (f.bandMm && !base.bandMm) base.bandMm = f.bandMm;
      if (f.slatMm && !base.slatMm) base.slatMm = f.slatMm;
      var rw = (col && col.weave) || f.weave;
      if (rw && !base.weaveRaw) base.weaveRaw = rw;
      var rp = (col && col.pat) || f.pat;
      if (rp && !base.pat) base.pat = patOf(rp) || rp;
      if (col) base.colorObj = col;
    }
    return base;
  }
  function buildInput(o) {
    var r = o.room || {}, items = (o.items || []).filter(Boolean), m = o.measure || null, fo = typeof o.fabricOf === 'function' ? o.fabricOf : function () { return null; };
    var by = {}; items.forEach(function (c) { if (c.presetType && !by[c.presetType]) by[c.presetType] = c; });
    function fab(k) {
      var c = by[k], f = null; if (!c) return null;
      try { f = fo(c); } catch (e) { f = null; }
      if (!f) return enrichAppFab({ name: '', hex: null, density: null, blindKind: null, band: null }, c);
      var prevObj = f.prev ? enrichAppFab({ id: f.prev.id || null, colorName: f.prev.colorName || '', name: clean(f.prev.name), shelf: clean(f.prev.shelf || ''), hex: hexOk(f.prev.hex), density: f.prev.density || null, blackout: f.prev.blackout || null, wide: f.prev.wide != null ? !!f.prev.wide : null, blindKind: f.prev.blindKind || null, weave: weaveOf(f.prev.weave), weaveRaw: f.prev.weave || null, pat: patOf(f.prev.pat), band: Array.isArray(f.prev.band) && f.prev.band[0] > 0 && f.prev.band[1] > 0 ? [f.prev.band[0], f.prev.band[1]] : null, slat: num(f.prev.slat) && f.prev.slat >= 0.01 && f.prev.slat <= 0.1 ? +f.prev.slat : null }, { fabricId: f.prev.id || '', colorName: f.prev.colorName || '' }) : null;
      return enrichAppFab({ id: f.id || null, colorName: f.colorName || (c && c.colorName) || '', name: clean(f.name), shelf: clean(f.shelf || ''), hex: hexOk(f.hex), density: f.density || null, blackout: f.blackout || null, wide: f.wide != null ? !!f.wide : null, blindKind: f.blindKind || null, texture: f.texture || null, material: f.material || null, gloss: f.gloss || null, optics: f.optics || null, blindLight: f.blindLight || null, aluKind: f.aluKind || null, woodFinish: f.woodFinish || null, weave: weaveOf(f.weave), weaveRaw: f.weave || null, pat: patOf(f.pat), band: Array.isArray(f.band) && f.band[0] > 0 && f.band[1] > 0 ? [f.band[0], f.band[1]] : null, slat: num(f.slat) && f.slat >= 0.01 && f.slat <= 0.1 ? +f.slat : null, prev: prevObj }, c);
    }
    var layers = { drape: fab('drape'), sheer: fab('sheer'), blind: fab('blind') };
    var PR = window.Pricing, SDB = typeof FABRIC_DB !== 'undefined' ? FABRIC_DB : null;
    function shpOf(c) { if (!c) return false; try { return !!(PR && PR.shapeOn ? PR.shapeOn(c, SDB) : Number(c.shapeFee) > 0); } catch (e) { return Number(c.shapeFee) > 0; } }      // 견적의 '형상기억 가공'(늘 형상인 원단 포함)
    if (layers.drape) layers.drape.shape = shpOf(by.drape); if (layers.sheer) layers.sheer.shape = shpOf(by.sheer);      // 372번(결정 #590): 형상기억은 겉지 · 속지 따로 — 품목마다 제 값(371번의 '방 하나에 한 값'을 바꿈)
    var type = r.roomType || (m && m.종류) || null;
    if (!type) ROOMS.forEach(function (k) { if (!type && String(r.name || '').indexOf(k) >= 0) type = k; });
    var kind = itemKind(items) || KMAP[m && m.구성] || KMAP[r.planComp] || null;
    // 공간(m) — 폰에서 가로 · 세로 · 높이를 다 재 왔으면 확인된 값
    var sp = m && m.공간, roomOk = !!(sp && num(sp.w) && num(sp.d) && num(sp.h)), full = m && m.전체, W, D, H, hh;
    if (roomOk) { W = sp.w / 100; D = sp.d / 100; H = sp.h / 100; }
    else {
      W = (num(sp && sp.w) || num(full && full.w) || num(r.spaceWidth) || num(r.width) || 420) / 100;
      D = num(sp && sp.d) ? sp.d / 100 : type === '베란다' ? 1.3 : 3.6;      // 세로(깊이)는 앱에 없는 값 — 기본 3.6 m(베란다 1.3 m), 측정에서 확인
      hh = num(sp && sp.h) || num(full && full.h) || num(r.spaceHeight);
      H = hh && hh >= 210 && hh <= 600 ? hh / 100 : 2.35;      // 높이가 천장 높이로 보이지 않으면 2.35 m · 272번: 600까지(입체 방 RMAX와 같게)
    }
    W = lim(W, 1.5, 15); D = lim(D, 1.0, 12); H = lim(H, 2.1, 6);      // 272번: 천장 6 m까지(입체 방 RMAX와 같게 — 여기는 엔진 밖이라 숫자로)
    // 창(m) — [가로, 세로, 바닥에서, 짝]. 폰 실측 → 앱의 블라인드 나눔(장마다) → 앱의 크기 한 장
    var mw = m && Array.isArray(m.창) ? m.창 : [], ws = mw.filter(function (w) { return w && num(w.w) && num(w.h); }), wins = [], winsOk = false, c0 = items[0] || {};      // 299번: mw = 폰 창 차례 그대로(번호는 이 차례)
    var blc = mw.map(function (w) { if (!w || !num(w.w) || !num(w.h)) return null; /* 299번: 폰 창 차례 그대로 — 입체 방 창의 pi로 찾음 */      // 438번: 폰 실측 3판의 블라인드 나눔(2~4장) — 장 폭 합이 창 가로와 1 cm 안으로 같을 때만(견적 435번과 같은 값)
      var bs = Array.isArray(w.blinds) ? w.blinds : null, sum = 0;
      if (!bs || bs.length < 2 || bs.length > 4 || !bs.every(function (q) { return q && num(q.w); })) return null;
      bs.forEach(function (q) { sum += Number(q.w); });
      return Math.abs(sum - Number(w.w)) <= 1 ? { w: bs.map(function (q) { return Number(q.w) / 100; }), side: bs.map(function (q) { return q.side === '좌' ? '좌' : '우'; }) } : null;
    });
    if (ws.length) { wins = ws.map(function (w) { return [w.w / 100, w.h / 100, zero(w.sill) != null ? w.sill / 100 : null, w.n || null, mw.indexOf(w)]; }); /* 299번: 다섯째 칸 = 폰 실측의 몇째 창 */ winsOk = ws.every(function (w) { return zero(w.sill) != null; }); }
    else if (Array.isArray(r.panes) && r.panes.some(function (p) { return p && num(p.w); })) r.panes.forEach(function (p) { var q = Math.max(1, parseInt(p.qty, 10) || 1), w = num(p.w) || num(r.width), h = num(p.h) || num(r.height); if (!w || !h) return; while (q-- > 0) wins.push([w / 100, h / 100, null, null]); });
    if (!wins.length) { var w0 = num(r.width) || num(c0.width), h0 = num(r.height) || num(c0.height); wins = [[w0 ? w0 / 100 : 2.4, h0 ? h0 / 100 : 2.1, null, null]]; }
    wins.forEach(function (w) {      // 바닥에서 — 모르면 천장 가까이 닿는 창은 바닥부터, 아니면 창 위가 2.2 m쯤
      w[0] = lim(w[0], 0.2, 14.7); w[1] = lim(w[1], 0.2, H - 0.03);
      if (w[2] == null) w[2] = w[1] >= H - 0.2 ? 0 : Math.max(0, Math.min(H - 0.15, 2.2) - w[1]);
      if (w[2] + w[1] > H - 0.03) w[1] = Math.max(0.2, H - 0.03 - w[2]);
    });
    if (!roomOk && wins.length === 1 && wins[0][0] > W - 0.3) W = lim(wins[0][0] + 0.3, 1.5, 15);
    // 커튼박스 — 폰 실측에만 있다(false = 없음 · 칸 없음 = 아직 모름)
    var bxm = m ? m.박스 : null, box = null;
    if (bxm === false) box = 'n';
    else if (bxm && num(bxm.top)) box = { top: bxm.top / 100, d: num(bxm.d) ? bxm.d / 100 : 0.18, len: num(bxm.len) ? bxm.len / 100 : null };
    // 창 방향 — 폰 실측 → 앱의 창 방향(S · E · W · N)
    var dsrc = m && Array.isArray(m.방향) && m.방향.length ? m.방향 : (typeof windowDirOf === 'function' ? [].concat(windowDirOf(r.windowDir) || []) : []);
    var dir = []; dsrc.forEach(function (d) { var k = DIRW[d]; if (k && dir.indexOf(k) < 0 && dir.length < 2) dir.push(k); });
    // 가구 — 폰에서 치수까지 잰 것은 그 자리에, 앱에서 색만 잰 것은 측정의 '큰 가구'에서 흔한 규격으로
    var furs = [], furCols = [], mcf = r.measuredColor && Array.isArray(r.measuredColor.furniture) ? r.measuredColor.furniture : [];
    function furType(n) { for (var i = 0; i < FURN.length; i++) if (FURN[i][0].test(String(n || ''))) return FURN[i][1]; return null; }
    function colOf(t) { for (var i = 0; i < mcf.length; i++) if (mcf[i] && furType(mcf[i].n) === t && hexOk(mcf[i].hex)) return mcf[i]; return null; }
    (m && Array.isArray(m.가구) ? m.가구 : []).forEach(function (f) {
      if (!f || !FURT[f.t] || !num(f.w) || !num(f.d) || !num(f.h)) return;
      var c = hexOk(f.hex) ? { hex: f.hex, n: '측정한 색' } : colOf(f.t);
      furs.push({ t: f.t, w: f.w / 100, d: f.d / 100, h: f.h / 100, hex: c ? c.hex : null, cn: c ? clean(c.n) || '측정한 색' : null });
    });
    if (!furs.length) mcf.forEach(function (f) { var t = f && furType(f.n); if (t && hexOk(f.hex) && f.stay !== false) furCols.push({ t: t, hex: f.hex, cn: clean(f.n) }); });
    var sh = by.sheer, dr = by.drape, bf = layers.blind, bk = bf && BKM[bf.blindKind] || null, cw = dr || sh;
    var czPeers = window.conciergeCore && window.conciergeCore.state && Array.isArray(window.conciergeCore.state.roomsCart) ? window.conciergeCore.state.roomsCart : [];
    return {
      roomId: r.id != null ? r.id : null, peers: Array.isArray(o.peers) ? o.peers : czPeers,
      name: clean(r.name) || '공간', type: type, kind: kind, fixed: items.length > 0, layers: layers, build: !!o.build, blank: !!o.build && !m,      // 263번: 공간 추가에서 짓기 · blank = 폰 실측이 없는 공간(공간 · 창을 칸마다 적는다)
      room: [W, D, H], roomOk: roomOk, wins: wins, blc: blc, ver: mw.map(function (w) { return w && w.veranda === true ? (num(w.verandaD) ? lim(w.verandaD / 100, 0.5, 4) : 1.5) : 0; }) /* 베란다(결정 대기 #84 ②): 폰 창 차례 그대로(입체 방 창의 pi로 찾음) · 폭을 안 재면 1.5 m(결정 #770) */, verh: mw.map(function (w) { return w && w.veranda === true && w.verandaHalf === true ? 1 : 0; }) /* 바깥 샷시 꼴(결정 #770): 1 반창 · 0 전창(칸 없음 = 옛 자료도 전창) */, winsOk: winsOk, box: box, dir: dir,
      scn: m && m.창밖 != null ? scnParse(m.창밖) : null,
      flr: m && m.층수 != null ? flrParse(m.층수, scnMaxFlr(m && m.창밖)) : null,
      sash: sashOf(r, m),
      wall: surfOf(r, m, 'wall'), floor: surfOf(r, m, 'floor'), furs: furs, furCols: furCols,
      gaze: GAZE[r.privacy] || null, light: LIGHT[r.lightBlock] || null,
      bkind: bk || BKM[r.blindWant] || null, bkFixed: !!bk,
      lv: layers.sheer && LVD[layers.sheer.density] != null ? LVD[layers.sheer.density] : null,
      lead: !!(sh && sh.leadBand), dlead: !!(dr && dr.leadBand), pleat: dr && /나비/.test(String(dr.pleatType || '')) ? 'nabi' : dr && dr.pleatType === '평주름' ? 'wave' : null, spleat: sh && sh.pleatType === '평주름' ? 'wave' : 'nabi' /* 373번 */, openDir: (dr && (dr.openDir === 'left' || dr.openDir === 'right')) ? dr.openDir : ((sh && (sh.openDir === 'left' || sh.openDir === 'right')) ? sh.openDir : 'both'), pok: dr && PR && PR.handPok ? PR.handPok(dr) : 0, autoPok: (function () { if (!dr || !PR || !PR.autoPok || (PR.handPok && PR.handPok(dr))) return 0; var df = SDB && PR.pickFabric ? PR.pickFabric(SDB, dr.fabricId) : null; return df ? PR.autoPok(dr, df) : 0; })(),
      pokPleat: dr && parseFloat(dr.pleat) > 0 ? String(dr.pleat) : null,      // 451번: 견적 품목의 주름 배수(1.5배로 견적한 방이 입체 방에서 2배로 세어 한 폭 더 나오던 것)
      pokFab: (function () { var c = dr || sh, f = c && SDB && PR && PR.pickFabric ? PR.pickFabric(SDB, c.fabricId) : null; return f ? { calcType: f.calcType, specCm: f.specCm } : null; })(), pokH: cw && num(cw.height) ? cw.height : null,      // 결정 #694: 창이 여럿일 때도 견적 셈으로 폭 수      // 370·396번
      woodRibbon: !!(by.blind && by.blind.woodRibbon), wood35: !!(by.blind && by.blind.wood35), woodRound: !!(by.blind && by.blind.woodRound),      // 415번: 견적 품목 우드 옵션 3종
      curW: cw && num(cw.width) ? cw.width / 100 : null, curH: cw && num(cw.height) ? cw.height / 100 : null,      // 266번: 높이도 처음 크기
      blW: by.blind && num(by.blind.width) ? by.blind.width / 100 : null,
      pack: r.room3d && typeof r.room3d === 'object' ? r.room3d : null,
      pointOpen: (function () { var ht = typeof getHouseTaste === 'function' ? getHouseTaste() : null; var pr = (r.ownTaste && r.ownPres) ? r.ownPres : (ht && ht.pres); return pr === 'point' && (r.pointOpen === 'open' || r.pointOpen === 'closed') ? r.pointOpen : null; })(),      // 395번(결정 #645)
      sig: sigOf(r), seed: seedOf(items),
      msig: m ? hash(JSON.stringify([m.공간 || null, m.창 ? m.창.map(function (w) { if (!w || typeof w !== 'object' || !('veranda' in w || 'verandaD' in w || 'verandaHalf' in w)) return w; var o = {}; for (var k in w) if (k !== 'veranda' && k !== 'verandaD' && k !== 'verandaHalf') o[k] = w[k]; return o; }) : null, m.박스 === undefined ? null : m.박스, m.전체 || null])) : null
    };
  }

  // ───────── 열고 닫기 ─────────
  function onKeyDoc(e) { if (ENG && ENG.alive()) ENG.key(e); }      // 열려 있을 때만 단다 — 숫자판이 열려 있지 않으면 아무것도 하지 않는다
  function onBlur() { if (ENG && ENG.alive()) ENG.blur(); }
  function setWait(mode, msg) {
    ROOT.classList.toggle('r3d-loading', mode === 'load'); ROOT.classList.toggle('r3d-fail', mode === 'fail');
    if (msg) ROOT.querySelector('.r3d-msg').textContent = msg;
    ROOT.querySelector('.r3d-close').hidden = !mode;      // 받는 중에도 닫을 수 있게
  }
  function open(opts) {
    if (OPEN) return false;
    if (STILL) stillStop();      // 260번: 그리던 멈춘 그림은 그만(다음에 다시)
    OPTS = opts || {}; OPEN = true; var tk = ++TOKEN, input;
    ensureStyle(); ensureRoot();
    ROOT.classList.remove('r3d-still', 'r3d-still-diag'); ROOT.classList.toggle('r3d-guest', !!OPTS.guest); ROOT.setAttribute('aria-label', OPTS.guest || OPTS.finish ? '공간' : '입체 방');      // 260·498번: 손님용(손님 화면은 '공간')
    setWait('load', (OPTS.guest || OPTS.finish ? '공간을' : '입체 방을') + ' 준비하고 있습니다');      // 260번: 손님 화면은 '공간'
    document.body.appendChild(ROOT);
    document.addEventListener('keydown', onKeyDoc); window.addEventListener('blur', onBlur);
    try { input = buildInput(OPTS); if (OPTS.guest) input.guest = Object.assign({}, OPTS.guest, { fit: !!OPTS.fit }); if (OPTS.finish) input.finish = OPTS.finish; } catch (err) { console.error('[입체 방] 받은 값을 읽지 못함', err); setWait('fail', '이 공간의 값을 읽지 못했습니다.'); return true; }
    loadThree().then(function () {
      if (!OPEN || tk !== TOKEN) return;
      if (!ENG) { try { ENG = makeEngine(ROOT); } catch (err) { console.error('[입체 방]', err); ENG = null; } }      // 못 만들었으면 다음 열 때 다시 해 본다
      if (!ENG) { setWait('fail', '이 기기에서는 입체 그림을 그릴 수 없습니다.'); return; }
      setWait('');
      try { ENG.start(input, teardown); } catch (err) { console.error('[입체 방] 열지 못함', err); ENG.stop(); setWait('fail', (OPTS.guest ? '공간을' : '입체 방을') + ' 열지 못했습니다.'); }
    }, function () { if (!OPEN || tk !== TOKEN) return; setWait('fail', '화면을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'); });
    return true;
  }
  function teardown(res) {
    if (!OPEN) return;
    OPEN = false; TOKEN++;
    if (ENG) ENG.stop();
    document.removeEventListener('keydown', onKeyDoc); window.removeEventListener('blur', onBlur);
    if (ROOT && ROOT.parentNode) ROOT.parentNode.removeChild(ROOT);
    var cb = OPTS && OPTS.onClose; OPTS = null;
    if (cb) { try { cb(res || { done: false }); } catch (err) { console.error('[입체 방] onClose', err); } }
  }
  function close() { if (!OPEN) return; if (ENG && ENG.alive()) ENG.finish(false); else teardown({ done: false }); }      // 밖에서 닫기 — 고친 것은 room3d에 남긴다
  function back() { if (!OPEN) return; if (ENG && ENG.alive()) ENG.back(); else close(); }      // 앱의 ← (app.js handleBack)
  function isOpen() { return OPEN; }
  // 260번: 멈춘 그림 한 장 — 마무리 화면의 공간 그림(눈높이, 520 × 350). 열려 있거나 그릴 수 없으면 실패(앱은 그림 칸을 숨김). 한 번에 하나씩
  var stillQ = Promise.resolve(), STILLN = 0, STILL_BG = 0, STILL_HIGH = 0, STILL_ABORT = null;      // 498번: 백그라운드 미리 찍기 즉시 양보용
  function stopErr(m) { var e = new Error(m); e.aborted = true; return e; }      // 그만둔 것(입체 방을 열어서 · 우선 촬영 양보) — 앱은 띠를 좁히지 않고 닫힌 뒤 다시 그림
  function stillStop() {
    var ab = STILL_ABORT; STILL_ABORT = null;
    STILL = 0; STILL_BG = 0;
    if (ENG && ENG.alive()) ENG.stop();
    if (ROOT) { ROOT.classList.remove('r3d-still', 'r3d-still-diag', 'r3d-guest'); if (!OPEN && ROOT.parentNode) ROOT.parentNode.removeChild(ROOT); }
    if (ab) ab();
  }
  function still(opts) {
    var isBg = !!(opts && opts.bg);
    if (!isBg) {
      STILL_HIGH++;
      if (STILL && STILL_BG === STILL) stillStop();      // 498번: 사용자가 보고 싶은 방 촬영이 들어오면 백그라운드 미리 찍기 즉시 양보
    }
    function run() {
      return new Promise(function (ok, no) {
        if (OPEN || (isBg && STILL_HIGH > 0)) { no(stopErr(OPEN ? '입체 방이 열려 있음' : '우선 촬영 양보')); return; }
        var input, my = ++STILLN, t0, finished = false;
        function finishOne(err, url) {
          if (finished) return;
          finished = true;
          if (STILL === my) { STILL_ABORT = null; stillStop(); }
          if (err) no(err); else ok(url);
        }
        try { input = buildInput(opts || {}); var hasDr = input.kind === 'drape' || input.kind === 'double'; var poDef = hasDr && input.pointOpen === 'open' ? 0.88 : (hasDr && input.pointOpen === 'closed' ? 0.2 : 0.7); input.guest = { still: true, view: (opts && opts.view) || 'eye', az: opts && opts.az != null ? opts.az : null, el: opts && opts.el != null ? opts.el : null, drape: (opts && opts.guest && opts.guest.drape) || null, sheer: (opts && opts.guest && opts.guest.sheer) || null, fit: !!(opts && opts.fit), open: opts && opts.open != null ? opts.open : poDef, lt: (opts && opts.lt) || null }; } catch (err) { no(err); return; }
        ensureStyle(); ensureRoot(); ROOT.classList.add('r3d-guest', 'r3d-still'); if (opts && opts.view === 'top') ROOT.classList.add('r3d-still-diag');
        STILL = my; STILL_BG = isBg ? my : 0; STILL_ABORT = function () { finishOne(stopErr('그만둠')); };
        if (!ROOT.parentNode) document.body.appendChild(ROOT);
        loadThree().then(function () {
          if (finished || STILL !== my || OPEN || (isBg && STILL_HIGH > 0)) { finishOne(stopErr('그만둠')); return; }
          if (!ENG) { try { ENG = makeEngine(ROOT); } catch (err) { ENG = null; } }
          if (!ENG) { finishOne(new Error('입체 그림을 그릴 수 없음')); return; }
          try { ENG.start(input, null); } catch (err) { finishOne(err); return; }
          t0 = Date.now();
          (function wait() {
            if (finished || STILL !== my || OPEN || (isBg && STILL_HIGH > 0)) { finishOne(stopErr('그만둠')); return; }
            if (ENG.settled() || Date.now() - t0 > 5000) { var url = null; try { url = ENG.snap(opts && opts.hq ? { hq: true, longEdge: opts.longEdge || 1600 } : null); } catch (err) { url = null; } finishOne(url && url.length > 2000 ? null : new Error('그림이 비었음'), url); }
            else setTimeout(wait, 25);      // 498번: 정지 촬영 완료 대기 간격 단축(60ms → 25ms)
          })();
        }, function (err) { finishOne(err || new Error('그림 엔진을 받지 못함')); });
      });
    }
    var p = stillQ.then(run, run);
    if (!isBg) { var dec = function () { STILL_HIGH = Math.max(0, STILL_HIGH - 1); }; p.then(dec, dec); }
    stillQ = p.catch(function () {});
    return p;
  }
  function warm() { return loadThree().catch(function () {}); }      // 498번: 홈 진입 전 Three.js 엔진 사전 로드
  function stats() { var s = { open: OPEN, inBody: !!(ROOT && ROOT.parentNode), roots: document.querySelectorAll('.r3d').length, styles: document.querySelectorAll('#r3d-style').length, engine: !!ENG }, i, k; if (ENG) { i = ENG.info(); for (k in i) s[k] = i[k]; } return s; }      // 시험용 — 열고 닫기를 되풀이해도 늘지 않는지
  function resign(pack, room, items) { if (pack && typeof pack === 'object') { pack.sig = sigOf(room); pack.seed = seedOf(items); } return pack; }      // 완료로 앱의 크기를 바꾼 뒤 공간 화면이 부름 — 바뀐 크기를 '그대로'로 적어 다음에 되살린다
  window.RedamWeave = { css: weaveCss, of: weaveOf };      // 375번: 원단 고르기 견본 칩 · 카드 바탕(fabric-pick.js)이 씀
  function setLayer(ly, fObj) { if (OPEN && ENG && ENG.alive() && ENG.setLayer) ENG.setLayer(ly, fObj); }
  function capturePhotoApi(opts) { return OPEN && ENG && ENG.alive() && ENG.capturePhoto ? ENG.capturePhoto(opts) : null; }
  window.RedamRoom3D = { open: open, still: still, warm: warm, capturePhoto: capturePhotoApi, close: close, isOpen: isOpen, back: back, setLayer: setLayer, stats: stats, resign: resign, _peek: function () { return ENG && ENG.alive() ? ENG.peek() : null; } };
})();
