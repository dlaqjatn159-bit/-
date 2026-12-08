(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['room3d.js']='20261449';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// room3d.js — 입체 방(258번): 공간 하나를 선과 납작한 색의 모형으로 — 측정(폰에서 잰 값 확인) · 선택(고른 원단을 걸어 보고 크기 · 밑단 · 여닫기 · 블라인드 모양).
//  시안 19판(Claude outputs/시안/입체방_1124/19판.html)을 앱 모듈로 옮김. 공간 화면의 '입체 방' 단추가 window.RedamRoom3D.open()으로 연다(space.js).
//  금액: 이 파일은 금액을 셈하지 않는다. 완료 때 돌려주는 값 가운데 앱이 품목에 쓰는 것은 '손으로 바꾼 가로 · 세로(cm 차이)'와 '속지 리드밴드'뿐 — 나머지는 공간의 room3d 칸에만 남는다.
//  그림 엔진 three.js r187은 처음 열 때만 불러온다(cdnjs · 모듈 — 367번). 그리는 판(WebGL)은 한 번 만들어 다시 쓰고, 닫으면 그리기를 멈추고 화면에서 뗀다. 닫혀 있는 동안 document에 다는 귀는 없다.
//  열기: RedamRoom3D.open({ room, items, measure, fabricOf, onClose }) — onClose({ done, pack, sizes, layers, view, goFabric })
//  263번: open({ …, build: true }) = 공간 추가에서 공간을 짓는다(결정 #410 · 시안 2판, 화면 확인 #34) — 폰에서 잰 값도 '확인 전'으로 깔아 측정에서 하나씩 확인하며 짓고
//   (점 → 선 → 바닥 → 벽 → 창 → 박스 → 방향(빛이 처음 듦) → 색 → 가구), 측정이 끝나면 선택으로 가지 않고 닫으며 onClose({ done: false, pack, built })
//   built = { room: { w, d, h }, wins: [{ w, h, sill, wall, x, n }], box: [...], dir: ['남'], wall: '#hex'|null, floor: '#hex'|null } (cm, sizesOut과 같은 꼴 · 색은 폰에서 잰 색을 확인한 것만)
//   색 질문은 폰에서 벽 · 바닥 색을 둘 다 잰 공간만 — 아니면 건너뛰고 앱의 색 단계가 잰다. 창밖은 언제나 납작한 그림 층(결정 #409)
(function () {
  'use strict';
  var THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.187.0/three.module.min.js';      // 367번: r187 모듈(함께 받는 core는 index.html importmap이 min으로) — sw.js 미리 받기 목록과 같은 주소
  // 384번 · 386번(결정 #629 · #633 · AI 할 일 #236): 창밖 5종 A/B면 × 3층 낮·밤 60장 + 4베이 방별 가로 이동 + 온디맨드 로딩
  var SCENES = [
    { k: 'apt',       n: '아파트',      day: 'photos/scene/window_apt_mid.jpg',   night: 'photos/scene/window_apt_mid_n.jpg',   hz: { '1f': 400, mid: 380, hi: 410 }, haze: 0.06,
      a: { '1f': ['window_apt_1f', 'window_apt_1f_n'], mid: ['window_apt_mid', 'window_apt_mid_n'], hi: ['window_apt_hi', 'window_apt_hi_n'] },
      b: { '1f': ['window_apt_b_1f', 'window_apt_b_1f_n'], mid: ['window_apt_b_mid', 'window_apt_b_mid_n'], hi: ['window_apt_b_hi', 'window_apt_b_hi_n'] } },
    { k: 'alley',     n: '골목 주택가', day: 'photos/scene/window_alley.jpg',     night: 'photos/scene/window_alley_n.jpg',     hz: { '1f': 400, mid: 360, hi: 410 }, haze: 0.06,
      a: { '1f': ['window_alley_1f', 'window_alley_1f_n'], mid: ['window_alley', 'window_alley_n'], hi: ['window_alley_hi', 'window_alley_hi_n'] },
      b: { '1f': ['window_alley_b_1f', 'window_alley_b_1f_n'], mid: ['window_alley_b_mid', 'window_alley_b_mid_n'], hi: ['window_alley_b_hi', 'window_alley_b_hi_n'] } },
    { k: 'city',      n: '도심',        day: 'photos/scene/window_city_mid.jpg',  night: 'photos/scene/window_city_mid_n.jpg',  hz: { '1f': 410, mid: 400, hi: 430 }, haze: 0.06,
      a: { '1f': ['window_city_1f', 'window_city_1f_n'], mid: ['window_city_mid', 'window_city_mid_n'], hi: ['window_city', 'window_city_n'] },
      b: { '1f': ['window_city_b_1f', 'window_city_b_1f_n'], mid: ['window_city_b_mid', 'window_city_b_mid_n'], hi: ['window_city_b_hi', 'window_city_b_hi_n'] } },
    { k: 'hangang',   n: '한강뷰',      day: 'photos/scene/window_hangang.jpg',   night: 'photos/scene/window_hangang_n.jpg',   hz: { '1f': 420, mid: 440, hi: 450 }, haze: 0.06,
      a: { '1f': ['window_hangang_1f', 'window_hangang_1f_n'], mid: ['window_hangang', 'window_hangang_n'], hi: ['window_hangang_hi', 'window_hangang_hi_n'] },
      b: { '1f': ['window_hangang_b_1f', 'window_hangang_b_1f_n'], mid: ['window_hangang_b_mid', 'window_hangang_b_mid_n'], hi: ['window_hangang_b_hi', 'window_hangang_b_hi_n'] } },
    { k: 'bukhansan', n: '북한산뷰',    day: 'photos/scene/window_bukhansan.jpg', night: 'photos/scene/window_bukhansan_n.jpg', hz: { '1f': 420, mid: 430, hi: 440 }, haze: 0.06,
      a: { '1f': ['window_bukhansan_1f', 'window_bukhansan_1f_n'], mid: ['window_bukhansan', 'window_bukhansan_n'], hi: ['window_bukhansan_hi', 'window_bukhansan_hi_n'] },
      b: { '1f': ['window_bukhansan_b_1f', 'window_bukhansan_b_1f_n'], mid: ['window_bukhansan_b_mid', 'window_bukhansan_b_mid_n'], hi: ['window_bukhansan_b_hi', 'window_bukhansan_b_hi_n'] } }
  ];
  var SASH_COLS = [
    { k: 'white',  n: '화이트',     hex: '#FBFAF7' },
    { k: 'wood',   n: '내추럴우드', hex: '#C49E72' },
    { k: 'walnut', n: '체리월넛',   hex: '#7A4E36' },
    { k: 'dark',   n: '다크그레이', hex: '#4F4E4C' }
  ];
  var FLOORS = [
    { k: '1',    n: '1층',       tier: '1f',  dhz: 0,   nla: 18 },
    { k: '2_5',  n: '2~5층',     tier: 'mid', dhz: 28,  nla: 9 },
    { k: '6_10', n: '6~10층',    tier: 'mid', dhz: -28, nla: 0 },
    { k: '11p',  n: '11층 이상', tier: 'hi',  dhz: 0,   nla: -12 }
  ];
  var BAYOFF = [0, 360, 1264, -360];
  function scnDef(k) { for (var i = 0; i < SCENES.length; i++) if (SCENES[i].k === k) return SCENES[i]; return SCENES[0]; }
  function flrDef(k) { for (var i = 0; i < FLOORS.length; i++) if (FLOORS[i].k === k) return FLOORS[i]; return { k: null, n: '', tier: 'mid', dhz: 0, nla: 9 }; }
  function scnPair(k, side, tier) {
    var d = scnDef(k), sd = side === 'b' ? 'b' : 'a', tr = tier === '1f' || tier === 'hi' ? tier : 'mid';
    var p = d[sd] && d[sd][tr];
    return p ? { day: 'photos/scene/' + p[0] + '.jpg', night: 'photos/scene/' + p[1] + '.jpg' } : { day: d.day, night: d.night };
  }
  function scnHzOf(k, tier) {
    var h = scnDef(k).hz;
    if (h && typeof h === 'object') return h[tier === '1f' || tier === 'hi' ? tier : 'mid'] || h.mid || 400;
    return Number(h) || 400;
  }
  function dirKey(d) { return Array.isArray(d) && d.length ? d.slice().sort().join('') : ''; }
  var SCENE_URL = SCENES[0].day;      // 기본 창밖 — 신축 아파트 중층 A면(386번)
  // 263번: 창밖은 사진 대신 납작한 그림 세 겹 — 옅은 하늘 · 먼 건물 띠 · 가까운 나무 줄(결정 #409). 사진과 같은 크기(1264 × 848)로 그려 아래 창밖 처리를 그대로 탄다
  var FLATSCN = null;
  function flatScene() {
    if (FLATSCN) return FLATSCN;
    var W = 1264, H = 848, c = document.createElement('canvas'), g, i, x, h, seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    c.width = W; c.height = H; g = c.getContext('2d');
    var sky = g.createLinearGradient(0, 0, 0, H * 0.62); sky.addColorStop(0, '#dfe6ea'); sky.addColorStop(1, '#eef0ee');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#d3d9dc';      // 먼 건물 띠 — 하늘보다 조금 짙게, 모양만
    for (x = -20; x < W; x += 40 + rnd() * 70) { h = 70 + rnd() * 120; g.fillRect(x, 430 - h, 34 + rnd() * 60, h + 40); }
    g.fillRect(0, 430, W, 60);
    g.fillStyle = '#dcd8d1';      // 가까운 아파트 — 납작한 면과 옅은 창 줄
    for (i = 0; i < 3; i++) {
      x = 60 + i * 430 + rnd() * 40; var bw = 300 + rnd() * 60, top = 300 + rnd() * 50;
      g.fillStyle = '#dcd8d1'; g.fillRect(x, top, bw, 420);
      g.fillStyle = 'rgba(120,128,132,0.16)';
      for (var y = top + 24; y < 690; y += 42) for (var wx = x + 18; wx < x + bw - 30; wx += 48) g.fillRect(wx, y, 30, 20);
    }
    g.fillStyle = '#a9b4a3';      // 가까운 나무 줄 — 둥근 덩어리를 이어서
    for (x = -40; x < W + 40; x += 46) { g.beginPath(); g.arc(x, 650 + rnd() * 30, 60 + rnd() * 30, 0, Math.PI * 2); g.fill(); }
    g.fillRect(0, 680, W, H - 680);
    g.fillStyle = '#98a595';
    for (x = -10; x < W + 40; x += 64) { g.beginPath(); g.arc(x, 740 + rnd() * 30, 56 + rnd() * 24, 0, Math.PI * 2); g.fill(); }
    g.fillRect(0, 770, W, H - 770);
    return (FLATSCN = c);
  }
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
.r3d .board.show { opacity: 1; }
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
.r3d .pdoor { display: flex; justify-content: flex-end; border-top: 1px solid var(--ink14); padding-top: 4px; }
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
.r3d .ltx[data-ltx="sl"].band .tr { background: linear-gradient(90deg, #5d5852 0%, #efe9df 50%, #fbfaf7 100%); }      /* 365번: 콤비 줄 하나 — 왼쪽 반은 띠가 엇갈리며 닫힘 → 열림, 가운데 눈금을 넘으면 말려 올라감(오른쪽 끝 = 다 올림) */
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
.r3d .ltx[data-ltx="nla"], .r3d .ltx[data-ltx="nlg"], .r3d .ltx[data-ltx="nly"] { width: 200px; --c: #dfe6f5; }      /* 손잡이 가운데 점도 차가운 밤빛 */
.r3d .ltx[data-ltx="nla"] .tr, .r3d .ltx[data-ltx="nly"] .tr { background: linear-gradient(90deg, #8d97ab 0%, #d9dde6 50%, #8d97ab 100%); }      /* 가로등 높이 · 좌우 — 가운데(곧게)가 밝고 양 끝이 짙게 */
.r3d .ltx[data-ltx="nlg"] .tr { background: linear-gradient(90deg, #2b3040 0%, #7c8597 45%, #dfe6f5 100%); }      /* 가로등 세기 — 약하게(어둠) ↔ 세게(차가운 밝은 빛) */
/* 294번: 각도 조절 다섯 칩 — 이름 아래에 두 줄로 */
.r3d .srow.ang { flex-wrap: wrap; padding: 6px 0 2px; }
.r3d .srow.ang .k { width: 100%; margin-bottom: -4px; }
.r3d .srow.ang .chip { height: 44px; }
/* 384번: 창밖 · 층수 작은 창(.scnp) 및 측정 단계 썸네일 그리드(.vgrid) */
.r3d .scnp { position: absolute; top: 12px; left: 8px; z-index: 4; display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; background: rgba(247, 245, 241, 0.96); box-shadow: 0 0 0 0.5px var(--ink14), 0 12px 28px -14px rgba(42, 39, 35, 0.32); touch-action: none; }      /* 403번 */
.r3d .scnp[hidden], .r3d.r3d-guest .scnp { display: none !important; }
.r3d .scnp .scnk { font-size: 13px; color: var(--muted); line-height: 1.2; }
.r3d .scnp .scng { display: grid; grid-template-columns: repeat(5, 76px); gap: 8px; }
.r3d .scnopt { position: relative; display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 3px; border: 1px solid transparent; background: none; cursor: pointer; }
.r3d .scnopt .th { display: block; width: 100%; height: 48px; background: var(--bg) center / cover no-repeat; box-shadow: inset 0 0 0 0.5px var(--ink14); }
.r3d .scnopt .nm { font-size: 13px; line-height: 1.25; color: var(--muted); white-space: nowrap; }
.r3d .scnopt.on { border-color: var(--ink45); }
.r3d .scnopt.on .nm { color: var(--text); font-weight: 500; }
.r3d .scnopt.on::after { content: ''; position: absolute; right: 6px; top: 6px; width: 7px; height: 7px; border-radius: 50%; background: var(--point); box-shadow: 0 0 0 1.5px var(--bg); }
.r3d .scnp .scnf, .r3d .scnp .scnd { display: flex; flex-wrap: wrap; gap: 0 18px; border-top: 1px solid var(--ink14); padding-top: 4px; }
.r3d .scnp .scnf .opt, .r3d .scnp .scnd .opt { height: 40px; font-size: 15px; }
.r3d .scns { display: flex; flex-wrap: wrap; gap: 6px 10px; border-top: 1px solid var(--ink14); padding-top: 8px; }
.r3d .q .scns { border-top: 0; padding-top: 4px; margin-top: 2px; }
.r3d .sashopt { position: relative; display: inline-flex; align-items: center; gap: 6px; padding: 5px 9px 5px 6px; border: 1px solid var(--ink14); background: none; cursor: pointer; font-size: 13px; color: var(--muted); }
.r3d .sashopt .sw { display: inline-block; width: 16px; height: 16px; border-radius: 2px; box-shadow: inset 0 0 0 0.5px var(--ink45); }
.r3d .sashopt.on { border-color: var(--ink45); color: var(--text); font-weight: 500; }
.r3d .sashopt.on::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--point); margin-left: 2px; }
.r3d .q .vgrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-bottom: 10px; }
.r3d .q .vgrid .scnopt .th { height: 52px; }
.r3d .q .vsub { font-size: 14px; color: var(--muted); margin: 4px 0 2px; }
.r3d .r3d-note { position: absolute; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 20; padding: 10px 18px; background: var(--text); color: #fdfcfa; font-size: 14px; line-height: 1.4; white-space: nowrap; pointer-events: none; box-shadow: 0 8px 24px -10px rgba(42, 39, 35, 0.45); opacity: 0; transition: opacity 0.2s; }      /* 407·417번: 짧은 안내 + 되돌리기 단추 */
.r3d .r3d-note.on { opacity: 1; }
.r3d .r3d-note.with-act { pointer-events: auto; display: flex; align-items: center; gap: 12px; }
.r3d .r3d-note .nact { appearance: none; border: 0; background: none; padding: 2px 4px; color: var(--point); font: inherit; font-weight: 600; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
@media (max-width: 720px) { .r3d .scnp .scng { grid-template-columns: repeat(3, 76px); } }`;
  var MARKUP = "<div class=\"app\" id=\"r3d-app\" data-step=\"measure\"><header class=\"head\"><button class=\"act\" id=\"r3d-back\" type=\"button\"><span>뒤로</span></button><div class=\"spaces\" id=\"r3d-spaces\"></div><nav class=\"steps\" aria-label=\"순서\"><button class=\"act on\" data-step=\"measure\" type=\"button\"><span>측정</span></button><i class=\"rule\"></i><button class=\"act off\" data-step=\"cur\" type=\"button\"><span>선택</span></button></nav><div class=\"tools\" role=\"toolbar\" aria-label=\"보는 방법\"><button class=\"tool\" id=\"r3d-scn\" type=\"button\" aria-label=\"창밖 풍경\" title=\"창밖 풍경\" aria-expanded=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"1.5\"/><path d=\"M3.5 15.5l4.8-4.5 3.7 3.5 3-2.8 5.5 4.8\"/><circle cx=\"15.5\" cy=\"9\" r=\"1.4\"/></svg></button><button class=\"tool\" id=\"r3d-nl\" type=\"button\" aria-label=\"바깥 밤빛\" title=\"바깥 밤빛\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M7 21V7.5A3.5 3.5 0 0 1 10.5 4H14\"/><path d=\"M12.5 4h5l-.8 2.5h-3.4z\"/><path d=\"M13.8 9.5l-1.6 3.5M16.2 9.5l1.6 3.5\"/><path d=\"M5 21h4\"/></svg></button><button class=\"tool\" id=\"r3d-furs\" type=\"button\" aria-label=\"가구 숨기기\" title=\"가구 숨기기\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><g class=\"bd\"><path d=\"M5 11V7.5A1.5 1.5 0 0 1 6.5 6h11A1.5 1.5 0 0 1 19 7.5V11\"/><path d=\"M3 12.5a2 2 0 0 1 4 0V14h10v-1.5a2 2 0 0 1 4 0V17H3z\"/><path d=\"M5 17v2M19 17v2\"/></g><path class=\"sl\" d=\"M4 3.5l16 17\"/></svg></button><button class=\"tool lock\" id=\"r3d-lock\" type=\"button\" aria-label=\"창문·가구 잠금\" title=\"창문·가구 잠금\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"5.5\" y=\"11\" width=\"13\" height=\"9\" rx=\"1.8\"/><path class=\"sh-o\" d=\"M8.5 11V7.5a3.5 3.5 0 0 1 6.7-1.4\"/><path class=\"sh-c\" d=\"M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11\"/><circle cx=\"12\" cy=\"15.5\" r=\"1\"/></svg></button><i class=\"tsep\"></i><button class=\"tool on\" data-night=\"0\" type=\"button\" aria-label=\"낮으로 보기\" title=\"낮\" aria-pressed=\"true\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"3.75\"/><path d=\"M12 2.75v2M12 19.25v2M2.75 12h2M19.25 12h2M5.46 5.46l1.42 1.42M17.12 17.12l1.42 1.42M5.46 18.54l1.42-1.42M17.12 6.88l1.42-1.42\"/></svg></button><button class=\"tool\" data-night=\"1\" type=\"button\" aria-label=\"밤으로 보기\" title=\"밤\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z\"/></svg></button><i class=\"tsep\"></i><button class=\"tool on\" data-view=\"top\" type=\"button\" aria-label=\"위에서 보기\" title=\"위에서\" aria-pressed=\"true\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3l8 4.5v9L12 21l-8-4.5v-9z\"/><path d=\"M4 7.5l8 4.5 8-4.5M12 12v9\"/></svg></button><button class=\"tool\" data-view=\"eye\" type=\"button\" aria-label=\"눈높이로 보기\" title=\"눈높이\" aria-pressed=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M2.5 12S6 5.75 12 5.75 21.5 12 21.5 12 18 18.25 12 18.25 2.5 12 2.5 12z\"/><circle cx=\"12\" cy=\"12\" r=\"2.75\"/></svg></button><button class=\"tool eyeh\" id=\"r3d-eyeh\" type=\"button\" aria-label=\"눈높이 · 중간\" title=\"눈높이 · 중간\" hidden></button></div></header><main class=\"stage\" id=\"r3d-stage\"><canvas id=\"r3d-gl\" aria-label=\"공간 모형\"></canvas><div class=\"over\" id=\"r3d-over\"></div><div class=\"board\" id=\"r3d-board\" aria-hidden=\"true\"></div><div class=\"shape\" id=\"r3d-shape\" hidden></div><div class=\"lamp\" id=\"r3d-lamp\" hidden></div><div class=\"r3d-note\" id=\"r3d-note\" role=\"status\" aria-live=\"polite\" hidden></div></main><aside class=\"panel\" id=\"r3d-panel\"><div class=\"pin\"><div class=\"rec\" id=\"r3d-rec\"></div><div class=\"q\" id=\"r3d-q\" hidden></div><div class=\"pfoot\"><button class=\"act next\" id=\"r3d-pnext\" type=\"button\"><span>다음 →</span></button></div></div><div class=\"page\"><div class=\"phead\"><div class=\"layers\" id=\"r3d-layers\"></div><div class=\"kinds\" id=\"r3d-kinds\" hidden></div></div><div class=\"leaf\" id=\"r3d-tray\"></div><div class=\"pfoot\"><button class=\"act next\" id=\"r3d-next\" type=\"button\"><span>다음 →</span></button></div></div></aside></div><div class=\"r3d-wait\" role=\"status\"><p class=\"r3d-msg\">입체 방을 준비하고 있습니다</p><button type=\"button\" class=\"act next r3d-close\" hidden><span>닫기</span></button></div>";
  var ROOT = null, ENG = null, OPEN = false, OPTS = null, TOKEN = 0, loadP = null, styled = false;
  // 260번: 손님용 머리 줄 — 마무리로(바꾼 것 안 넣음) · 낮/밤 · 걷기/치기. 창밖 한 줄은 지금 그대로(사진)
  var GUEST_TOP = '<div class="gtop" id="r3d-gtop"><button type="button" class="gb gback" data-g="back">← 마무리로</button><span class="gsp"></span>'
    + '<button type="button" class="gb" data-g="day">낮</button><button type="button" class="gb" data-g="night">밤</button>'
    + '<button type="button" class="gb" data-g="open">열기</button><button type="button" class="gb" data-g="close">닫기</button></div>';      // 383번(결정 #620 후속): 손님 화면 창밖 안내 문구 제거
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
    + SL_UI + '</div>';
  // 378번(결정 #617) · 383번: 가로등 작은 창 — 막대 셋: 좌우 방향(왼쪽에서 ↔ 오른쪽에서) · 빛 높이(아래에서 ↔ 위에서) · 빛 세기(약하게 ↔ 세게)
  var NL_UI = '<div class="nlp" id="r3d-nlp" role="group" aria-label="가로등 빛" hidden>'
    + '<div class="nlr"><span class="nlt">왼쪽에서</span><div class="ltx" id="r3d-nly" data-ltx="nly" role="slider" tabindex="0" aria-label="가로등 좌우 방향" aria-valuemin="-55" aria-valuemax="55" aria-valuenow="0"><i class="tr"></i><i class="tk"></i><i class="th"></i></div><span class="nlt r">오른쪽에서</span></div>'
    + '<div class="nlr"><span class="nlt">아래에서</span><div class="ltx" id="r3d-nla" data-ltx="nla" role="slider" tabindex="0" aria-label="가로등 빛 높이" aria-valuemin="-20" aria-valuemax="25" aria-valuenow="9"><i class="tr"></i><i class="th"></i></div><span class="nlt r">위에서</span></div>'
    + '<div class="nlr"><span class="nlt">약하게</span><div class="ltx" id="r3d-nlg" data-ltx="nlg" role="slider" tabindex="0" aria-label="가로등 빛 세기" aria-valuemin="30" aria-valuemax="170" aria-valuenow="100"><i class="tr"></i><i class="tk"></i><i class="th"></i></div><span class="nlt r">세게</span></div>'
    + '</div>';
  // 384번: 위 도구 줄 창밖 · 층수 · 창틀 색 작은 창
  var SCN_UI = '<div class="scnp" id="r3d-scnp" role="group" aria-label="창밖 · 층수 · 창틀 색" hidden>'
    + '<span class="scnk">창밖 풍경</span>'
    + '<div class="scng">' + SCENES.map(function (s) { return '<button type="button" class="scnopt" data-scnpick="' + s.k + '"><i class="th" style="background-image:url(' + s.day + ')"></i><span class="nm">' + s.n + '</span></button>'; }).join('') + '</div>'
    + '<span class="scnk">층수</span>'
    + '<div class="scnf">' + FLOORS.map(function (f) { return '<button type="button" class="opt" data-flrpick="' + f.k + '"><span>' + f.n + '</span></button>'; }).join('') + '</div>'
    + '<span class="scnk">방향 면</span>'
    + '<div class="scnd"><button type="button" class="opt" data-sidepick="a"><span>앞쪽</span></button><button type="button" class="opt" data-sidepick="b"><span>반대편</span></button></div>'
    + '<span class="scnk">창틀 색</span>'
    + '<div class="scns" id="r3d-scns"></div>'
    + '<span class="scnk">천장 몰딩</span>'      // 408번(결정 #670): 슬림 평몰딩 켜고 끄기(기본 켬)
    + '<div class="scnd"><button type="button" class="opt" data-moldpick="1"><span>평몰딩</span></button><button type="button" class="opt" data-moldpick="0"><span>무몰딩</span></button></div>'
    + '<span class="scnk">창밖 난간</span>'      // 410번(결정 #670): 3D 발코니 난간 켜고 끄기(기본 켬)
    + '<div class="scnd"><button type="button" class="opt" data-railpick="1"><span>있음</span></button><button type="button" class="opt" data-railpick="0"><span>없음</span></button></div>'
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
  function loadThree() {      // 처음 열 때만 받는다 — 받는 동안 '준비하고 있습니다'
    if (window.THREE && window.THREE.WebGLRenderer) return Promise.resolve();
    if (loadP) return loadP;
    loadP = new Promise(function (ok, no) {
      var t = setTimeout(function () { loadP = null; no(new Error('10초 안에 받지 못함')); }, 10000);      // 느린 인터넷 — 10초면 '인터넷 연결을 확인해 주세요' + 닫기(늦게라도 받으면 다음 열 때 바로 쓴다)
      import(THREE_URL).then(function (m) { clearTimeout(t); if (m && m.WebGLRenderer) { window.THREE = m; ok(); } else { loadP = null; no(new Error('THREE 없음')); } }, function (e) { clearTimeout(t); loadP = null; no(e || new Error('three.js를 받지 못함')); });      // 367번: r160부터 옛 꼴(three.min.js)이 없어 모듈로 받는다
    });
    return loadP;
  }
  // ───────── 입체 방 엔진 — 19판 그대로 옮김(앱이 맡는 공간 화면 · 묻기 · 원단 화면 · 제안은 뺐다). root 안에서만 찾고, 귀도 root에만 단다 ─────────
  function makeEngine(root) {
  var THREE = window.THREE;
  function $(id) { return root.querySelector('#r3d-' + id); }
  var app = $('app'), stage = $('stage'), canvas = $('gl');
  var over = $('over'), board = $('board'), tray = $('tray'), shape = $('shape');
  var rec = $('rec'), qbox = $('q'), pnext = $('pnext'), spacesEl = $('spaces'), layersEl = $('layers');
  var lampEl = $('lamp');
  var nextBtn = $('next'), backBtn = $('back'), fursBtn = $('furs'), kindsEl = $('kinds');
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
  renderer.setPixelRatio(IS_TABLET ? Math.min(window.devicePixelRatio || 1, 1.55) : Math.min(window.devicePixelRatio || 1, 2));      // 412번: 태블릿 사양 여유 활용 선명도 격상
  THREE.ColorManagement.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;      // 412번: r187 통합 소프트 PCF + 2048px 반경 보정
  renderer.shadowMap.autoUpdate = false;

  var PBR_OPT = (function () {
    function cl(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
    function hxOk(h) { return typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h.trim()); }
    function s2l(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    function l2s(c) { var v = cl(c, 0, 1); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; }
    function hx2srgb(h) { var s = hxOk(h) ? h.trim() : '#D8D2C8'; return [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255]; }
    function hx2lin(h) { var s = hx2srgb(h); return [s2l(s[0]), s2l(s[1]), s2l(s[2])]; }
    function lin2hx(r, g, b) {
      function p2(v) { var n = Math.round(cl(l2s(v), 0, 1) * 255); return (n < 16 ? '0' : '') + n.toString(16); }
      return '#' + p2(r) + p2(g) + p2(b);
    }
    function lin2lab(r, g, b) {
      var x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
      var y = (0.2126729 * r + 0.7151522 * g + 0.0721750 * b);
      var z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
      function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
      var fx = f(x), fy = f(y), fz = f(z);
      return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
    }
    function dE76(a, b) { return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) + (a[2] - b[2]) * (a[2] - b[2])); }
    function seedOfStr(str) {
      var h = 2166136261, s = String(str || 'redam'), i;
      for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
      return (h >>> 0) % 99991 + 17;
    }

    // 12-08 원통 플래시 실측 광택 4수치 확정표 (AI 할 일 #255)
    var MEASURED = {
      '코아_풀달': { measured: true, measuredDate: '2026-12-08', specScore: 0, bandDeg: 90, velvetScore: 25, anisotropy: 0.0, weaveContrast: 24 },
      '로아_트리플': { measured: true, measuredDate: '2026-12-08', specScore: 18, bandDeg: 45, velvetScore: 0, anisotropy: 0.90, weaveContrast: 37 },
      '데미안_블랑암막__70%_': { measured: true, measuredDate: '2026-12-08', specScore: 94, bandDeg: 22, velvetScore: 0, anisotropy: 0.95, weaveContrast: 31 },
      '데미안_보브': { measured: true, measuredDate: '2026-12-08', specScore: 0, bandDeg: 90, velvetScore: 92, anisotropy: 0.0, weaveContrast: 8 },
      '코아_루피': { measured: true, measuredDate: '2026-12-08', specScore: 3, bandDeg: 90, velvetScore: 4, anisotropy: 0.0, weaveContrast: 77 },
      '데미안_넥스': { measured: true, measuredDate: '2026-12-08', specScore: 2, bandDeg: 90, velvetScore: 6, anisotropy: 0.0, weaveContrast: 29 },
      '코아_다크': { measured: true, measuredDate: '2026-12-08', specScore: 0, bandDeg: 90, velvetScore: 14, anisotropy: 0.0, weaveContrast: 59 },
      '데미안_B쉬폰': { measured: true, measuredDate: '2026-12-08', specScore: 0, bandDeg: 90, velvetScore: 5, anisotropy: 0.0, weaveContrast: 31 }
    };
    function resolveOptics(f) {
      if (!f || typeof f !== 'object') return null;
      if (f.optics && typeof f.optics === 'object') return Object.assign({}, f.optics, { measured: f.optics.measured !== false, source: f.optics.source || 'pack' });
      var hit = f.id ? MEASURED[f.id] : null;
      if (hit) return Object.assign({}, hit, { source: 'measured_1208' });
      return null;
    }

    var GLOSS_PRESETS = {
      matte: { level: 'matte', metalness: 0.0, clearcoat: 0.0, clearcoatRough: 0.5, specular: 0.12, sciDarken: 0.0 },
      semi: { level: 'semi', metalness: 0.0, clearcoat: 0.0, clearcoatRough: 0.42, specular: 0.48, sciDarken: 0.03 },
      gloss: { level: 'gloss', metalness: 0.0, clearcoat: 0.06, clearcoatRough: 0.34, specular: 0.88, sciDarken: 0.065 },
      metal: { level: 'metal', metalness: 0.80, clearcoat: 0.22, clearcoatRough: 0.22, specular: 0.90, sciDarken: 0.0 },
      metalPaint: { level: 'metalPaint', metalness: 0.32, clearcoat: 0.26, clearcoatRough: 0.28, specular: 0.62, sciDarken: 0.0 },
      woodCoat: { level: 'woodCoat', metalness: 0.0, clearcoat: 0.38, clearcoatRough: 0.26, specular: 0.56, sciDarken: 0.02 }
    };

    function normOptics(opt) {
      if (!opt || typeof opt !== 'object') return null;
      var sp = opt.specScore != null ? cl(Number(opt.specScore) || 0, 0, 100) : 0;
      var bd = opt.bandDeg != null ? cl(Number(opt.bandDeg) || 60, 15, 90) : 60;
      var vs = opt.velvetScore != null ? cl(Number(opt.velvetScore) || 0, 0, 100) : 0;
      var an = opt.anisotropy != null ? cl(Number(opt.anisotropy) || 0, 0, 1) : 0;
      var wc = opt.weaveContrast != null ? cl(Number(opt.weaveContrast) || 0, 0, 100) : null;
      var rough, sheen, sheenRough, sheenTint, gLvl, gSpec, sciD;
      if (vs >= 55) {
        gLvl = 'matte'; gSpec = 0.06; rough = cl(0.95 - (vs - 55) * 0.0008, 0.86, 0.96);
        sheen = cl(0.30 + (vs / 100) * 0.62, 0.30, 0.95); sheenRough = 0.82; sheenTint = 0.30; sciD = 0.015;
      } else if (sp >= 55) {
        var gf = (sp - 55) / 45; gLvl = 'gloss';
        rough = cl(0.56 - gf * 0.22 + (bd - 22) * 0.002, 0.32, 0.58);
        gSpec = cl(0.68 + gf * 0.28, 0.65, 0.96);
        sheen = 0.06; sheenRough = 0.45; sheenTint = 0.14; sciD = 0.035 + gf * 0.03;
      } else if (sp >= 14) {
        var sf = (sp - 14) / 41; gLvl = 'semi';
        rough = cl(0.76 - sf * 0.16 + (bd - 35) * 0.0018, 0.55, 0.78);
        gSpec = cl(0.32 + sf * 0.30, 0.30, 0.64);
        sheen = 0.10; sheenRough = 0.62; sheenTint = 0.18; sciD = 0.015 + sf * 0.015;
      } else {
        gLvl = 'matte'; rough = cl(0.93 - (sp / 14) * 0.06, 0.84, 0.95);
        gSpec = cl(0.08 + (sp / 14) * 0.10, 0.06, 0.20);
        sheen = cl(0.14 + (vs / 100) * 0.24, 0.12, 0.38); sheenRough = 0.80; sheenTint = 0.24; sciD = 0.0;
      }
      return {
        measured: opt.measured !== false, source: opt.source || 'pack',
        specScore: sp, bandDeg: bd, velvetScore: vs, anisotropy: an, weaveContrast: wc,
        roughness: rough, sheen: sheen, sheenRoughness: sheenRough, sheenTint: sheenTint,
        glossLevel: gLvl, specular: gSpec, sciDarken: sciD
      };
    }

    function normalizeRecipe(raw) {
      var r = raw && typeof raw === 'object' ? raw : {};
      var cat = r.category || 'drape';
      var baseHex = hxOk(r.baseHex) ? r.baseHex.trim().toUpperCase() : '#D6CEC2';
      var w = r.weave || {}, threads = Array.isArray(w.threads) ? w.threads : [];
      var wThreads = [], sumSh = 0, i;
      for (i = 0; i < threads.length; i++) {
        if (threads[i] && hxOk(threads[i].hex) && Number(threads[i].share) > 0) {
          sumSh += Number(threads[i].share);
          wThreads.push({ hex: threads[i].hex.trim().toUpperCase(), share: Number(threads[i].share) });
        }
      }
      if (wThreads.length > 0 && sumSh > 0) for (i = 0; i < wThreads.length; i++) wThreads[i].share /= sumSh;
      var weave = {
        kind: w.kind || 'plain', threads: wThreads,
        threadMm: cl(Number(w.threadMm) || 0.35, 0.12, 3.0),
        runMm: cl(Number(w.runMm) || 14, 2, 200),
        gapRatio: cl(Number(w.gapRatio) || 0, 0, 0.65),
        tileCm: cl(Number(w.tileCm) || 10, 5, 40),
        seed: Number(w.seed) || seedOfStr(r.id || baseHex)
      };
      var optics = normOptics(r.optics);
      var s = r.surface || {};
      var rough = s.roughness != null ? Number(s.roughness) : 0.88;
      var sheen = s.sheen != null ? Number(s.sheen) : 0.16;
      var sheenR = s.sheenRoughness != null ? Number(s.sheenRoughness) : 0.78;
      var sheenT = s.sheenTint != null ? Number(s.sheenTint) : 0.22;
      if (optics && cat !== 'wood' && cat !== 'alu') {
        rough = optics.roughness; sheen = optics.sheen; sheenR = optics.sheenRoughness; sheenT = optics.sheenTint;
      }
      var surface = {
        roughness: cl(rough, 0.14, 0.98),
        roughSpread: cl(s.roughSpread != null ? Number(s.roughSpread) : 0.08, 0.0, 0.35),
        bumpMm: cl(s.bumpMm != null ? Number(s.bumpMm) : 0.12, 0.01, 1.2),
        sheen: cl(sheen, 0.0, 1.0), sheenRoughness: cl(sheenR, 0.25, 1.0), sheenTint: cl(sheenT, 0.0, 0.8)
      };
      var g = r.gloss || {};
      var glLvl = optics && cat !== 'wood' && cat !== 'alu' ? optics.glossLevel : (g.level || 'matte');
      var gP = GLOSS_PRESETS[glLvl] || GLOSS_PRESETS.matte;
      var gloss = {
        level: gP.level,
        metalness: cl(g.metalness != null ? Number(g.metalness) : gP.metalness, 0, 1),
        clearcoat: cl(g.clearcoat != null ? Number(g.clearcoat) : gP.clearcoat, 0, 1),
        clearcoatRough: cl(g.clearcoatRough != null ? Number(g.clearcoatRough) : gP.clearcoatRough, 0.08, 0.9),
        specular: cl(optics && cat !== 'wood' && cat !== 'alu' ? optics.specular : (g.specular != null ? Number(g.specular) : gP.specular), 0.04, 1),
        anisotropy: cl(optics && cat !== 'wood' && cat !== 'alu' ? optics.anisotropy * 0.55 : (g.anisotropy != null ? Number(g.anisotropy) : 0), 0, 0.95),
        sciDarken: cl(optics && cat !== 'wood' && cat !== 'alu' ? optics.sciDarken : (g.sciDarken != null ? Number(g.sciDarken) : gP.sciDarken), 0, 0.25)
      };
      var l = r.light || {};
      var light = {
        mode: l.mode || (cat === 'sheer' ? 'sheerEven' : cat === 'combi' ? 'combiBand' : (cat === 'wood' || cat === 'alu') ? 'slat' : 'backlit'),
        opacity: cl(l.opacity != null ? Number(l.opacity) : 1.0, 0.12, 1.0),
        backlit: cl(l.backlit != null ? Number(l.backlit) : 0.0, 0.0, 1.0),
        blurLevel: cl(Math.round(Number(l.blurLevel) || 0), 0, 3),
        combiBandMm: Array.isArray(l.combiBandMm) && l.combiBandMm.length === 2 ? [cl(Number(l.combiBandMm[0]) || 75, 25, 180), cl(Number(l.combiBandMm[1]) || 50, 20, 140)] : [75, 50],
        combiSheerOpacity: cl(l.combiSheerOpacity != null ? Number(l.combiSheerOpacity) : 0.28, 0.08, 0.75),
        slatMm: cl(Number(l.slatMm) || (cat === 'alu' ? 25 : 50), 15, 70)
      };
      var pat = r.pat && typeof r.pat === 'object' && r.pat.k ? r.pat : null;
      return { id: r.id || 'custom', category: cat, baseHex: baseHex, weave: weave, pat: pat, surface: surface, gloss: gloss, optics: optics, light: light };
    }

    function recipeFromLayer(appFab, kindHint, slIdx) {
      var f = appFab || {}, col = f.colorObj || {};
      var rawBk = f.blindKind === 'print' ? 'roll' : f.blindKind;
      var cat = kindHint || (rawBk === 'combi' || rawBk === 'roll' || rawBk === 'wood' || rawBk === 'alu' ? rawBk : f.density ? 'sheer' : 'drape');
      var tex = f.texture || f.tex || null, matType = f.material || null;
      var density = cat === 'sheer' && slIdx != null ? (['light', 'medium', 'day', 'heavy'][slIdx] || f.density || 'medium') : (f.density || (cat === 'sheer' ? 'medium' : null));
      var blackout = f.blackout || null, blindLight = f.blindLight || (blackout === 'full' ? 'full' : null);
      var baseHex = hxOk(f.hex) ? f.hex.trim().toUpperCase() : hxOk(col.hex) ? col.hex.trim().toUpperCase() : '#D8CFC2';
      var rawWeave = (f.weaveRaw && typeof f.weaveRaw === 'object' ? f.weaveRaw : null) || (col.weave && typeof col.weave === 'object' ? col.weave : null) || (f.weave && typeof f.weave === 'object' ? f.weave : null);
      var rawPat = (f.pat && typeof f.pat === 'object' ? f.pat : null) || (col.pat && typeof col.pat === 'object' ? col.pat : null);
      var optics = resolveOptics(f);
      var gMap = { '무광': 'matte', '반광': 'semi', '유광': 'gloss', matte: 'matte', semi: 'semi', gloss: 'gloss' };
      var glossLevel = gMap[f.gloss] || 'matte';
      var aluKind = f.aluKind || (cat === 'alu' && rawPat && rawPat.k === 'metal' ? rawPat.m : (cat === 'alu' && rawPat && rawPat.k === 'perf' ? 'perf' : 'plain'));
      var woodFinish = f.woodFinish || (cat === 'wood' && /무광|수성/.test(String(f.name || '') + ' ' + String(col.memo || '')) ? 'matte' : 'coat');
      if (cat === 'alu') glossLevel = aluKind === 'pearl' || aluKind === 'hair' ? 'metal' : 'metalPaint';
      else if (cat === 'wood') glossLevel = woodFinish === 'matte' ? 'matte' : 'woodCoat';
      else if (f.gloss == null && f.gloss !== '유광' && f.gloss !== '반광' && f.gloss !== '무광') {
        var nm = String(f.fullName || f.name || '');
        if (/실크|새틴|블랑/.test(nm)) glossLevel = 'gloss';
        else if (/트리플|벨벳|쉬폰/.test(nm)) glossLevel = 'semi';
      }
      var isGap = cat === 'sheer' && (tex === 'cozy' || tex === 'natural' || matType === 'linen' || matType === 'otherweave' || /포아25|린넨|슬럽|마직|망사/.test(String(f.fullName || f.name || '')));
      var evM = { light: { op: 0.25, bl: 0, bk: 0.62 }, medium: { op: 0.44, bl: 1, bk: 0.72 }, day: { op: 0.64, bl: 2, bk: 0.85 }, heavy: { op: 0.80, bl: 3, bk: 0.72 } };
      var gpM = { light: { op: 0.34, bl: 0, bk: 0.76, gr: 0.38 }, medium: { op: 0.60, bl: 1, bk: 0.76, gr: 0.25 }, day: { op: 0.76, bl: 2, bk: 0.80, gr: 0.20 }, heavy: { op: 0.78, bl: 2, bk: 0.72, gr: 0.22 } };      // 418번: 낮 가림·중지 린넨 속지도 샷시 흐림 반영
      var lm = 'backlit', op = 1.0, bk = 0.20, blv = 0, gapR = 0.0;
      if (cat === 'sheer') {
        var sm = isGap ? (gpM[density] || gpM.medium) : (evM[density] || evM.medium);
        lm = isGap ? 'sheerGap' : 'sheerEven'; op = sm.op; blv = sm.bl; bk = sm.bk; gapR = sm.gr || 0;
      } else if (cat === 'drape') {
        if (blackout === 'full') { lm = 'blackout'; bk = 0.01; }
        else if (blackout === 'life' || blackout === 'semi') bk = 0.14;
        else if (blackout === 'mid') bk = 0.21;
        else bk = 0.27;
      } else if (cat === 'combi') { lm = 'combiBand'; bk = blackout === 'full' || blindLight === 'full' ? 0.02 : 0.16; }
      else if (cat === 'roll') {
        if (blindLight === 'see') { lm = 'sheerGap'; op = 0.72; bk = 0.62; blv = 0; gapR = 0.24; }
        else if (blackout === 'full' || blindLight === 'full') { lm = 'blackout'; bk = 0.01; }
        else bk = 0.18;
      } else if (cat === 'wood' || cat === 'alu') { lm = 'slat'; bk = 0.0; }

      var cBandMm = Array.isArray(f.bandMm) && f.bandMm.length === 2 ? [Number(f.bandMm[0]), Number(f.bandMm[1])] : Array.isArray(f.band) && f.band.length === 2 ? [Number(f.band[0]) * 1000, Number(f.band[1]) * 1000] : [75, 50];
      var slatMm = Number(f.slatMm) > 0 ? Number(f.slatMm) : Number(f.slat) > 0 ? Number(f.slat) * 1000 : (cat === 'alu' ? 25 : 50);
      var PATB = { band2: 1, grad: 1, grain: 1, stripe: 1, jacq: 1 };
      var hasPat = cat === 'combi' && rawPat && PATB[rawPat.k];
      var wThreads = rawWeave && Array.isArray(rawWeave.threads) ? rawWeave.threads : [];
      var wKind = 'plain';
      if (hasPat) wKind = 'pat';
      else if (cat === 'wood') wKind = 'wood';
      else if (cat === 'alu') wKind = aluKind === 'perf' ? 'perf' : aluKind === 'hair' ? 'hairline' : aluKind === 'pearl' ? 'pearl' : 'plain';
      else if (wThreads.length >= 2) wKind = rawWeave.lay || 'h';
      else if (cat === 'roll' && blindLight === 'see') wKind = 'grid';
      else if (cat === 'sheer') wKind = tex === 'cozy' ? 'grid' : (matType === 'linen' || matType === 'otherweave' || tex === 'natural') ? 'slub' : 'plain';
      else if (cat === 'drape') wKind = (tex === 'cozy' || (optics && optics.velvetScore >= 60)) ? 'dot' : (tex === 'natural' || (optics && optics.weaveContrast >= 45)) ? 'grid' : 'plain';

      var thMm = rawWeave && rawWeave.mm && Number(rawWeave.mm.thread) > 0 ? Number(rawWeave.mm.thread) : rawWeave && Number(rawWeave.thread) > 0 ? Number(rawWeave.thread) : (cat === 'wood' ? 1.2 : wKind === 'grid' ? (optics && optics.weaveContrast >= 65 ? 0.85 : cat === 'sheer' ? 0.68 : 0.56) : wKind === 'slub' ? 0.65 : wKind === 'h' ? 0.45 : 0.24);
      var rnMm = rawWeave && rawWeave.mm && Number(rawWeave.mm.run) > 0 ? Number(rawWeave.mm.run) : rawWeave && Number(rawWeave.run) > 0 ? Number(rawWeave.run) : (cat === 'wood' ? 45 : wKind === 'slub' ? 16 : 10);
      var bumpMm = 0.08;
      if (cat === 'wood') bumpMm = /매끈/.test(String(col.memo || '')) ? 0.14 : 0.28;
      else if (cat === 'alu') bumpMm = aluKind === 'hair' ? 0.058 : aluKind === 'pearl' ? 0.042 : aluKind === 'perf' ? 0.05 : 0.02;
      else if (optics && optics.weaveContrast > 0) bumpMm = optics.velvetScore >= 60 ? 0.28 : optics.weaveContrast >= 55 ? cl(0.20 + (optics.weaveContrast / 100) * 0.68, 0.24, 0.78) : (optics.weaveContrast >= 28 && tex !== 'smooth') ? cl(0.14 + (optics.weaveContrast / 100) * 0.72, 0.16, 0.46) : (cat === 'drape' ? 0.13 : 0.07);
      else if (tex === 'natural') bumpMm = 0.42;
      else if (tex === 'cozy') bumpMm = cat === 'sheer' ? 0.44 : 0.26;
      else if (wThreads.length >= 2) bumpMm = 0.30;
      else if (hasPat) bumpMm = 0.22;

      var baseR = cat === 'alu' ? (aluKind === 'hair' ? 0.30 : aluKind === 'pearl' ? 0.25 : 0.34) : cat === 'wood' ? (woodFinish === 'matte' ? 0.78 : 0.46) : glossLevel === 'gloss' ? 0.46 : glossLevel === 'semi' ? 0.66 : (cat === 'sheer' && !isGap) ? 0.80 : 0.93;
      var baseSh = (cat === 'wood' || cat === 'alu') ? 0.0 : (tex === 'cozy' && cat === 'drape') ? 0.52 : 0.16;

      return normalizeRecipe({
        id: (f.id || f.name || 'app') + '_' + (col.name || baseHex),
        category: cat, baseHex: baseHex,
        weave: { kind: wKind, threads: wThreads, threadMm: thMm, runMm: rnMm, gapRatio: gapR, tileCm: cat === 'wood' ? 20 : 10, seed: seedOfStr((f.id || f.name) + '_' + (col.name || baseHex)) },
        pat: rawPat,
        surface: { roughness: baseR, roughSpread: (wKind === 'grid' || wKind === 'wood') ? 0.10 : cat === 'drape' ? 0.075 : 0.06, bumpMm: bumpMm, sheen: baseSh, sheenRoughness: tex === 'cozy' ? 0.84 : 0.78, sheenTint: 0.24 },
        gloss: { level: glossLevel, metalness: cat === 'alu' ? (aluKind === 'pearl' ? 0.78 : aluKind === 'hair' ? 0.80 : 0.34) : 0.0, clearcoat: cat === 'alu' ? (aluKind === 'pearl' ? 0.36 : aluKind === 'hair' ? 0.14 : 0.26) : cat === 'wood' ? (woodFinish === 'matte' ? 0.04 : 0.40) : 0.0 },
        optics: optics,
        light: { mode: lm, opacity: op, backlit: bk, blurLevel: blv, combiBandMm: cBandMm, combiSheerOpacity: 0.28, slatMm: slatMm }
      });
    }

    function tileKey(r, sciScale) {
      return JSON.stringify({ b: r.baseHex, w: r.weave, p: r.pat || null, s: [+r.surface.roughness.toFixed(3), +r.surface.roughSpread.toFixed(3), +r.surface.bumpMm.toFixed(3)], g: [r.gloss.level, +(r.gloss.sciDarken * (sciScale || 1)).toFixed(4)], l: [r.light.mode, +r.light.opacity.toFixed(3), r.light.combiBandMm, r.light.slatMm] });
    }

    // ─── 10cm/20cm 512px 선형 밉맵 타일 생성기 + LRU 캐시 ───
    var TILE_PX = 512;
    function mkRng(seed) { var a = (seed >>> 0) || 1; return function () { a = (a + 0x6d2b79f5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    function h2(ix, iy, seed) { var n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
    function tNoise(x, y, px, py, seed) {
      var gx = x * px, gy = y * py, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
      var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      var x0 = ((ix % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((iy % py) + py) % py, y1 = (y0 + 1) % py;
      var a = h2(x0, y0, seed), b = h2(x1, y0, seed), c = h2(x0, y1, seed), d = h2(x1, y1, seed);
      return a + (b - a) * ux + (c - a + (a - b - c + d) * ux) * uy;
    }
    function tFbm(x, y, px, py, oct, seed) {
      var v = 0, amp = 0.5, sum = 0, mx = px, my = py, o;
      for (o = 0; o < oct; o++) { v += tNoise(x, y, mx, my, seed + o * 31) * amp; sum += amp; amp *= 0.5; mx *= 2; my *= 2; }
      return v / sum;
    }
    function pickCdf(u, cdf) { for (var i = 0; i < cdf.length; i++) if (u <= cdf[i]) return i; return cdf.length - 1; }

    function synthFields(recipe, sciScale) {
      var N = TILE_PX, tot = N * N;
      var linR = new Float32Array(tot), linG = new Float32Array(tot), linB = new Float32Array(tot);
      var alphaF = new Float32Array(tot), heightF = new Float32Array(tot), roughF = new Float32Array(tot);
      var w = recipe.weave, g = recipe.gloss, l = recipe.light, tileMm = w.tileCm * 10, pxPerMm = N / tileMm, seed = w.seed || 101, rng = mkRng(seed);
      var bLin = hx2lin(recipe.baseHex), sciK = cl(1 - g.sciDarken * sciScale, 0.78, 1.0), tLin = [bLin[0] * sciK, bLin[1] * sciK, bLin[2] * sciK];
      var thCols = [], thCdf = [], acc = 0, i, x, y, nx, ny, idx;
      if (w.threads && w.threads.length >= 2) {
        for (i = 0; i < w.threads.length; i++) { thCols.push(hx2lin(w.threads[i].hex)); acc += w.threads[i].share; thCdf.push(acc); }
        thCdf[thCdf.length - 1] = 1.0;
      } else { thCols = [tLin]; thCdf = [1.0]; }

      var isGap = l.mode === 'sheerGap' && w.gapRatio > 0.01, baseOp = l.opacity, kind = w.kind;
      var pitchMm = Math.max(0.24, w.threadMm), cnt = Math.max(12, Math.round(tileMm / pitchMm / 2) * 2);
      var wIdx = new Uint8Array(cnt), fIdx = new Uint8Array(cnt), wVar = new Float32Array(cnt), fVar = new Float32Array(cnt);
      for (i = 0; i < cnt; i++) {
        wIdx[i] = pickCdf(((i * 0.6180339887 + seed * 0.137) % 1 + 1) % 1, thCdf);
        fIdx[i] = pickCdf(((i * 0.3819660113 + seed * 0.293) % 1 + 1) % 1, thCdf);
        wVar[i] = 0.97 + 0.06 * rng(); fVar[i] = 0.97 + 0.06 * rng();
      }

      if (kind === 'plain' || kind === 'grid' || kind === 'twill') {
        var isCh = kind === 'grid', isTw = kind === 'twill', gap = isGap ? w.gapRatio : isCh ? 0.04 : 0.0;
        var yHalf = cl(0.5 * (1 - gap * 0.68), 0.26, 0.5), fFreq = Math.min(256, Math.max(32, cnt * 2));
        for (y = 0; y < N; y++) {
          ny = y / N;
          for (x = 0; x < N; x++) {
            nx = x / N;
            var wob = isCh ? (tNoise(nx, ny, 16, 16, seed + 7) - 0.5) * 0.14 : 0;
            var xf = ((nx * cnt + wob) % cnt + cnt) % cnt, yf = ((ny * cnt - wob) % cnt + cnt) % cnt;
            var xi = Math.floor(xf) % cnt, yi = Math.floor(yf) % cnt, fx = xf - Math.floor(xf) - 0.5, fy = yf - Math.floor(yf) - 0.5;
            var dx = Math.abs(fx) / yHalf, dy = Math.abs(fy) / yHalf;
            var hW = dx < 1 ? Math.sqrt(Math.max(0, 1 - dx * dx)) : 0, hF = dy < 1 ? Math.sqrt(Math.max(0, 1 - dy * dy)) : 0;
            var wOver = isTw ? (xi + yi) % 3 === 0 : ((xi + yi) & 1) === 0;
            var zW = hW * (wOver ? 0.56 + 0.44 * Math.cos(fy * Math.PI) : 0.26 + 0.20 * Math.cos(fy * Math.PI)) * wVar[xi];
            var zF = hF * (!wOver ? 0.56 + 0.44 * Math.cos(fx * Math.PI) : 0.26 + 0.20 * Math.cos(fx * Math.PI)) * fVar[yi];
            var hVal = Math.max(zW, zF), fg = tNoise(nx, ny, fFreq, fFreq, seed + 19);
            var col = zW >= zF ? thCols[wIdx[xi]] : thCols[fIdx[yi]];
            var mSh = (0.94 + 0.12 * fg) * (isCh ? 1.0 : 0.96 + 0.08 * hVal) + (!isCh ? (tNoise(nx, ny, 12, 64, seed + 53) - 0.5) * 0.055 : 0.0);
            idx = y * N + x;
            linR[idx] = col[0] * mSh; linG[idx] = col[1] * mSh; linB[idx] = col[2] * mSh;
            heightF[idx] = hVal * 0.84 + fg * 0.16; roughF[idx] = (0.5 - hVal) * 2.1 + (0.5 - fg) * 0.4;
            if (isGap) {
              var cov = cl(Math.max(hW, hF), 0, 1), holeA = cl(baseOp * (1 - w.gapRatio * 1.95), 0.05, 0.42), yarnA = cl(baseOp + (1 - baseOp) * 0.78, 0.72, 0.98);
              alphaF[idx] = holeA + (yarnA - holeA) * Math.pow(cov, 0.85);
            } else alphaF[idx] = baseOp;
          }
        }
      } else if (kind === 'h') {
        var rows = Math.max(24, Math.round(tileMm / Math.max(0.28, w.threadMm))), runCyc = Math.max(2, Math.round(tileMm / Math.max(3, w.runMm)));
        for (y = 0; y < N; y++) {
          ny = y / N; var yf2 = ny * rows, ri = Math.floor(yf2) % rows, fy2 = (yf2 - Math.floor(yf2)) * 2 - 1, cyl = Math.sqrt(Math.max(0, 1 - fy2 * fy2 * 0.85));
          for (x = 0; x < N; x++) {
            nx = x / N;
            var n1 = tNoise(nx, ri / rows, runCyc, rows, seed + 11), n2 = tNoise(nx + 0.37, ri / rows, runCyc * 2, rows, seed + 29);
            var colH = thCols[pickCdf(cl(0.68 * n1 + 0.32 * n2, 0, 0.9999), thCdf)];
            var hValH = cyl * (0.78 + 0.22 * (0.5 + 0.5 * Math.sin(nx * cnt * Math.PI * 2 + (ri & 1) * Math.PI)));
            idx = y * N + x; var shH = 0.93 + 0.14 * n2;
            linR[idx] = colH[0] * shH; linG[idx] = colH[1] * shH; linB[idx] = colH[2] * shH;
            heightF[idx] = hValH; roughF[idx] = (0.5 - hValH) * 1.6; alphaF[idx] = baseOp;
          }
        }
      } else if (kind === 'slub') {
        var bGrid = Math.max(40, Math.round(tileMm / 0.9)), sMap = new Float32Array(tot), sCIdx = new Uint8Array(tot), k;
        for (k = 0; k < 38; k++) {
          var y0 = Math.floor(rng() * N), th = Math.max(2, Math.round((0.5 + rng() * 0.9) * pxPerMm)), x0 = Math.floor(rng() * N);
          var len = Math.max(40, Math.round((w.runMm * (0.5 + rng() * 1.4)) * pxPerMm)), str = 0.55 + 0.45 * rng(), ci = pickCdf(rng(), thCdf), t, d;
          for (t = 0; t < len; t++) {
            var env = Math.min(1, t / 24, (len - t) / 24), xx = (x0 + t) % N, wob2 = Math.round(Math.sin((t + k * 23) * 0.04) * 1.1);
            for (d = 0; d < th; d++) {
              var yy = (y0 + d + wob2 + N) % N, v = str * env * Math.sin((Math.PI * (d + 0.5)) / th), ii = yy * N + xx;
              if (v > sMap[ii]) { sMap[ii] = v; sCIdx[ii] = ci; }
            }
          }
        }
        for (y = 0; y < N; y++) {
          ny = y / N; var wy = Math.abs(((ny * bGrid) % 1) - 0.5) * 2;
          for (x = 0; x < N; x++) {
            nx = x / N; var wx = Math.abs(((nx * bGrid) % 1) - 0.5) * 2, cMesh = cl(Math.max(1 - wx * 1.35, 1 - wy * 1.35), 0, 1);
            idx = y * N + x; var sl = sMap[idx], colS = sl > 0.2 ? thCols[sCIdx[idx]] : thCols[0], gr = 0.94 + 0.12 * tNoise(nx, ny, 64, 64, seed + 5);
            linR[idx] = colS[0] * gr; linG[idx] = colS[1] * gr; linB[idx] = colS[2] * gr;
            heightF[idx] = cl(cMesh * 0.45 + sl * 0.55, 0, 1); roughF[idx] = (0.45 - heightF[idx]) * 1.8;
            if (isGap) {
              var hA = cl(baseOp * (1 - w.gapRatio * 1.35), 0.12, 0.6), yA = cl(baseOp + (1 - baseOp) * 0.72, 0.62, 0.96);
              alphaF[idx] = hA + (yA - hA) * cl(Math.max(cMesh * 0.8, sl), 0, 1);
            } else alphaF[idx] = baseOp;
          }
        }
      } else if (kind === 'dot') {
        for (y = 0; y < N; y++) {
          ny = y / N;
          for (x = 0; x < N; x++) {
            nx = x / N;
            var f1 = tFbm(nx, ny, 24, 24, 3, seed + 3), f2 = tNoise(nx, ny, 128, 128, seed + 17), f3 = tNoise(nx, ny, 256, 256, seed + 41);
            var hValD = 0.45 * f1 + 0.35 * f2 + 0.2 * f3, colD = thCols[pickCdf(cl(f1, 0, 0.9999), thCdf)], shD = 0.93 + 0.14 * f1;
            idx = y * N + x;
            linR[idx] = colD[0] * shD; linG[idx] = colD[1] * shD; linB[idx] = colD[2] * shD;
            heightF[idx] = hValD; roughF[idx] = (f2 - 0.5) * 1.5; alphaF[idx] = baseOp;
          }
        }
      } else if (kind === 'wood') {
        var wCols = thCols.length >= 2 ? thCols : [[cl(tLin[0] * 0.78, 0, 1), cl(tLin[1] * 0.76, 0, 1), cl(tLin[2] * 0.74, 0, 1)], tLin, [cl(tLin[0] * 1.12, 0, 1), cl(tLin[1] * 1.11, 0, 1), cl(tLin[2] * 1.09, 0, 1)]];
        for (y = 0; y < N; y++) {
          ny = y / N;
          var band = tNoise(0.15, ny, 2, 28, seed + 5) * 0.55 + tNoise(0.45, ny, 2, 64, seed + 11) * 0.45;
          for (x = 0; x < N; x++) {
            nx = x / N;
            var fFib = tNoise(nx, ny, 4, 160, seed + 17), mStr = tNoise(nx, ny, 6, 96, seed + 31), pNs = tNoise(nx, ny, 10, 192, seed + 23);
            var pCut = pNs < 0.16 ? Math.pow((0.16 - pNs) / 0.16, 1.35) : 0;
            var seg = cl(0.28 + band * 0.44 + fFib * 0.24 - pCut * 0.52, 0, 1) * (wCols.length - 1), i0 = Math.min(wCols.length - 2, Math.floor(seg)), ff = seg - i0;
            var rW = wCols[i0][0] + (wCols[i0 + 1][0] - wCols[i0][0]) * ff, gW = wCols[i0][1] + (wCols[i0 + 1][1] - wCols[i0][1]) * ff, bW = wCols[i0][2] + (wCols[i0 + 1][2] - wCols[i0][2]) * ff;
            idx = y * N + x; var stM = 0.98 + 0.04 * mStr;
            linR[idx] = rW * stM; linG[idx] = gW * stM; linB[idx] = bW * stM;
            heightF[idx] = cl(0.72 + 0.12 * fFib - 0.55 * pCut, 0, 1); roughF[idx] = pCut * 2.4 + (0.5 - fFib) * 0.35; alphaF[idx] = 1.0;
          }
        }
      } else if (kind === 'perf') {
        var slM = l.slatMm || 25, zList = recipe.pat && Array.isArray(recipe.pat.z) && recipe.pat.z.length >= 2 ? recipe.pat.z : null;
        var zTot = zList ? zList.reduce(function (a, b) { return a + Number(b || 0); }, 0) : slM;
        function inPerf(nyV) {
          if (!zList) return true;
          var yMm = nyV * zTot, ac = 0, zi;
          for (zi = 0; zi < zList.length; zi++) { var wz = Number(zList[zi]) || 0; if (yMm >= ac && yMm < ac + wz) return (zi % 2) === 1; ac += wz; }
          return false;
        }
        var pCols = 56, pRows = 14;
        for (y = 0; y < N; y++) {
          ny = y / N; var inZ = inPerf(ny), ry = ny * pRows, ri2 = Math.floor(ry), fy3 = ry - ri2 - 0.5;
          for (x = 0; x < N; x++) {
            nx = x / N; var rx = nx * pCols + ((ri2 & 1) ? 0.5 : 0.0), fx2 = (rx - Math.floor(rx)) - 0.5, dist = Math.hypot(fx2, fy3);
            var isHole = inZ && dist < 0.28, isRim = inZ && dist >= 0.28 && dist < 0.38, grP = 0.985 + 0.03 * tNoise(nx, ny, 12, 64, seed + 7);
            idx = y * N + x;
            linR[idx] = tLin[0] * grP; linG[idx] = tLin[1] * grP; linB[idx] = tLin[2] * grP;
            heightF[idx] = isHole ? 0.0 : isRim ? 0.36 : 0.62; roughF[idx] = isRim ? 0.45 : (0.5 - grP) * 0.4; alphaF[idx] = isHole ? 0.0 : 1.0;
          }
        }
      } else if (kind === 'pat' && recipe.pat) {
        var p = recipe.pat, mm = (l.combiBandMm && l.combiBandMm[0]) || 75, pxMm = mm / N;
        function m3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
        function s3(c, m) { return [c[0] * m, c[1] * m, c[2] * m]; }
        function setPx(px, py, c, hv, ro) {
          var q = py * N + px; linR[q] = cl(c[0], 0, 1); linG[q] = cl(c[1], 0, 1); linB[q] = cl(c[2], 0, 1);
          heightF[q] = cl(hv, 0, 1); roughF[q] = ro || 0; alphaF[q] = 1.0;
        }
        if (p.k === 'band2' && Array.isArray(p.c) && p.c.length >= 2) {
          var bA = hx2lin(p.c[0]), bB = hx2lin(p.c[1]);
          for (y = 0; y < N; y++) {
            var b0 = y < N / 2 ? bA : bB, rj = 1 + (rng() - 0.5) * 0.032;
            for (x = 0; x < N; x++) { var wv = Math.sin((x / N) * 100.53 + y * 1.7); setPx(x, y, s3(b0, rj * (1 + 0.015 * wv)), 0.52 + 0.14 * wv, -0.3 * wv); }
          }
        } else if (p.k === 'grad' && Array.isArray(p.c) && p.c.length >= 2) {
          var stops = p.c.map(hx2lin), lastS = stops.length - 1;
          for (y = 0; y < N; y++) {
            var uG = ((y + 0.5) / N) * lastS, ixG = Math.min(lastS - 1, Math.floor(uG)), cG = m3(stops[ixG], stops[ixG + 1], uG - ixG), rj2 = 1 + (rng() - 0.5) * 0.022;
            for (x = 0; x < N; x++) { var wv2 = Math.sin((x / N) * 96 + y * 1.4); setPx(x, y, s3(cG, rj2 * (1 + 0.01 * wv2)), 0.50 + 0.12 * wv2, -0.2 * wv2); }
          }
        } else if (p.k === 'grain' && Array.isArray(p.c) && p.c.length >= 2) {
          var C0 = hx2lin(p.c[0]), C2 = hx2lin(p.c[p.c.length - 1]), C1 = p.c.length >= 3 ? hx2lin(p.c[1]) : m3(C0, C2, 0.45);
          var tMm = p.t != null ? Number(p.t) : 14, ts = Math.min(N - 1, Math.round(tMm / pxMm)), wPer = N / Math.max(10, Math.round(mm / 2.2));
          var Wcr = hx2lin('#F9F8F6'), Wtop = m3(m3(Wcr, C0, 0.14), C2, 0.025), Wflk = m3(Wcr, C2, 0.11), wrpC = ts > 0 ? m3(Wcr, C0, 0.30) : m3(C0, C1, 0.52), yg = 0, ygi = 0;
          while (yg < ts) {
            var th0 = Math.max(1, Math.round((0.55 + 0.50 * rng()) / pxMm)), yc0 = rng() < 0.06 ? Wflk : Wtop, sb0 = 1 + (rng() - 0.5) * 0.03, ph0 = rng() * Math.PI * 2;
            for (var j0 = 0; j0 < th0 && yg + j0 < ts; j0++) {
              var es0 = th0 >= 2 && j0 === th0 - 1 ? 0.965 : 1.01;
              for (x = 0; x < N; x++) {
                var wp0 = ((x + (ygi % 2) * wPer * 0.5) % wPer) / wPer, wm0 = wp0 < 0.20 ? 1.02 : wp0 < 0.34 ? 0.965 : 1.0;
                setPx(x, yg + j0, s3(yc0, sb0 * (1 + 0.015 * Math.sin((x / N) * 12.5664 + ph0)) * es0 * wm0), 0.56, 0.0);
              }
            }
            yg += th0; ygi++;
          }
          while (yg < N) {
            var th1 = Math.max(1, Math.round((0.50 + 0.72 * rng()) / pxPerMmSafe(pxMm))), u2 = Math.min(1, (yg - ts + th1 * 0.5) / Math.max(1, N - ts));
            var ww0 = Math.pow(1 - u2, 2.05) * 0.92 + 0.02, ww1 = Math.sin(Math.PI * Math.pow(u2, 0.88)) * 0.86 + 0.10, ww2 = Math.pow(u2, 1.48) * 1.05 + 0.035;
            var rrG = rng() * (ww0 + ww1 + ww2), yc = rrG < ww0 ? C0 : rrG < ww0 + ww1 ? C1 : C2, sb = 1 + (rng() - 0.5) * 0.075, phG = rng() * Math.PI * 2, fq = 2 + Math.floor(rng() * 4);
            for (var j1 = 0; j1 < th1 && yg + j1 < N; j1++) {
              var es1 = th1 >= 2 && j1 === th1 - 1 ? 0.915 : j1 === 0 ? 1.035 : 1.0, hR1 = 0.45 + 0.35 * Math.sin((Math.PI * (j1 + 0.5)) / Math.max(1, th1));
              for (x = 0; x < N; x++) {
                var slG = 1 + 0.035 * Math.sin((x / N) * Math.PI * 2 * fq + phG), wp = ((x + (ygi % 2) * wPer * 0.5) % wPer) / wPer;
                var c1 = s3(yc, sb * slG * es1);
                if (wp < 0.22) c1 = m3(c1, wrpC, ts > 0 ? 0.28 : 0.19); else if (wp < 0.36) c1 = s3(c1, 0.905);
                setPx(x, yg + j1, c1, hR1, (0.5 - hR1) * 1.2);
              }
            }
            yg += th1; ygi++;
          }
        } else if (p.k === 'stripe' && Array.isArray(p.s) && p.s.length >= 2) {
          var S = 0, yyS = 0, atS = 0;
          p.s.forEach(function (st) { S += Number(st[1]) || 0; });
          p.s.forEach(function (st) {
            var cS = hx2lin(st[0]); atS += Number(st[1]) || 0; var eS = Math.round((atS / Math.max(1e-4, S)) * N);
            for (; yyS < eS && yyS < N; yyS++) { var rj3 = 1 + (rng() - 0.5) * 0.03; for (x = 0; x < N; x++) setPx(x, yyS, s3(cS, rj3), 0.55, 0.1); }
          });
          var gCfg = p.g && typeof p.g === 'object' ? p.g : {}, GG = hx2lin(gCfg.c || '#E9D29A'), pr = Math.max(2, (Number(gCfg.p) || 2.5) / pxMm), dPer = N / Math.max(4, Math.round(N / Math.max(4, Math.round(2.3 / pxMm))));
          for (var gy = pr * 0.5; gy < N; gy += pr) {
            var r0 = Math.floor(gy), phg = rng() * Math.PI * 2, off = rng() * dPer;
            for (x = 0; x < N; x++) {
              idx = r0 * N + x; var cur = [linR[idx], linG[idx], linB[idx]], tw = 0.5 + 0.5 * Math.sin(((x + off) / dPer) * Math.PI * 2), bl = cl(0.14 + 0.64 * Math.pow(tw, 3.6) * (0.72 + 0.28 * Math.sin((x / N) * 18.85 + phg)), 0, 0.82);
              setPx(x, r0, m3(cur, GG, bl), 0.78, -0.9 * bl);
            }
          }
        } else if (p.k === 'jacq' && Array.isArray(p.c) && p.c.length >= 2) {
          var CL = hx2lin(p.c[0]), CD = hx2lin(p.c[1]), half = N >> 1, stC = Number(p.st) || 15, heraD = null;
          if (p.m === 'hera' && typeof document !== 'undefined') {
            var hCv = patJacqMask('hera', N, half);
            heraD = hCv.getContext('2d').getImageData(0, 0, N, half).data;
          }
          for (y = 0; y < half; y++) {
            var vJ = y / half, rw1 = 1 + 0.024 * Math.sin(y * 3.4) + (rng() - 0.5) * 0.02;
            for (x = 0; x < N; x++) {
              var mv = 0;
              if (heraD) mv = heraD[(y * N + x) * 4] / 255;
              else {
                var uJ = x / N, ph1 = uJ * 2.0 + vJ * 3.6 + 0.30 * Math.sin(uJ * 6.2832 + vJ * 4.4) + 0.14 * Math.sin(uJ * 12.5664 - vJ * 6.8 + 1.1) + 0.10 * Math.cos(uJ * 6.2832 - vJ * 9.0);
                var th1J = 0.06 + 0.26 * (0.5 + 0.5 * Math.sin(uJ * 6.2832 + vJ * 7.8 + 0.6)), e1 = cl((Math.sin(ph1 * 6.2832) - th1J) * 9.0 + 0.5, 0, 1);
                var ph2 = uJ * 1.0 - vJ * 2.4 + 0.22 * Math.cos(uJ * 6.2832 + vJ * 5.2), e2 = cl((Math.sin(ph2 * 6.2832) - 0.62) * 9.5 + 0.5, 0, 1);
                mv = Math.max(e1, e2 * 0.94);
              }
              var cJ = p.m === 'orion' ? m3(CL, CD, mv) : m3(CD, CL, mv), wvJ = 1 + 0.022 * Math.sin(x * 1.6 + (y % 2) * Math.PI);
              setPx(x, y, s3(cJ, rw1 * wvJ), 0.48 + 0.26 * mv, (0.5 - mv) * 0.6);
            }
          }
          for (y = half; y < N; y++) {
            var si = Math.min(stC - 1, Math.floor(((y - half) / half) * stC)), stCol = (si % 2 === 0) ? CD : CL, rw2 = 1 + 0.022 * Math.sin(y * 3.4) + (rng() - 0.5) * 0.02;
            for (x = 0; x < N; x++) setPx(x, y, s3(stCol, rw2 * (1 + 0.02 * Math.sin(x * 1.6 + (y % 2) * Math.PI))), 0.50 + 0.14 * (si % 2), 0.0);
          }
        } else {
          for (i = 0; i < tot; i++) { linR[i] = tLin[0]; linG[i] = tLin[1]; linB[i] = tLin[2]; heightF[i] = 0.5; roughF[i] = 0.0; alphaF[i] = 1.0; }
        }
        // DataTexture(flipY=false + 수동 밉맵)에서도 v=1(띠 위쪽)이 이미지 y=0(위)에 맞도록 수직 반전 (403번)
        for (y = 0; y < (N >> 1); y++) {
          var yB = N - 1 - y, oA = y * N, oB = yB * N, tV;
          for (x = 0; x < N; x++) {
            var aI = oA + x, bI = oB + x;
            tV = linR[aI]; linR[aI] = linR[bI]; linR[bI] = tV;
            tV = linG[aI]; linG[aI] = linG[bI]; linG[bI] = tV;
            tV = linB[aI]; linB[aI] = linB[bI]; linB[bI] = tV;
            tV = heightF[aI]; heightF[aI] = heightF[bI]; heightF[bI] = tV;
            tV = roughF[aI]; roughF[aI] = roughF[bI]; roughF[bI] = tV;
          }
        }
      } else if (kind === 'hairline' || kind === 'pearl') {
        var isHair = kind === 'hairline';
        for (y = 0; y < N; y++) {
          ny = y / N;
          for (x = 0; x < N; x++) {
            nx = x / N; idx = y * N + x;
            if (isHair) {
              var stk = 0.58 * tNoise(nx, ny, 6, 256, seed + 9) + 0.42 * tNoise(nx, ny, 14, 160, seed + 31), md = 0.955 + 0.09 * stk;
              linR[idx] = tLin[0] * md; linG[idx] = tLin[1] * md; linB[idx] = tLin[2] * md; heightF[idx] = 0.40 + 0.22 * stk; roughF[idx] = (0.5 - stk) * 1.35;
            } else {
              var mot = tFbm(nx, ny, 38, 38, 3, seed + 13), flk = tNoise(nx, ny, 192, 192, seed + 47), lMsk = cl((mot - 0.36) * 2.0, 0, 1), mdP = 0.94 + 0.105 * lMsk + 0.045 * (flk - 0.5);
              linR[idx] = tLin[0] * mdP; linG[idx] = tLin[1] * mdP; linB[idx] = tLin[2] * mdP; heightF[idx] = 0.46 + 0.13 * lMsk + 0.045 * flk; roughF[idx] = (0.5 - lMsk) * 1.15 + (0.5 - flk) * 0.75;
            }
            alphaF[idx] = 1.0;
          }
        }
      } else {
        for (i = 0; i < tot; i++) { linR[i] = tLin[0]; linG[i] = tLin[1]; linB[i] = tLin[2]; heightF[i] = 0.5; roughF[i] = 0.0; alphaF[i] = baseOp; }
      }

      if (kind !== 'pat') {
        for (var pass = 0; pass < 2; pass++) {
          var sW = 0, sR = 0, sG = 0, sB = 0;
          for (i = 0; i < tot; i++) { var wt = alphaF[i]; sW += wt; sR += linR[i] * wt; sG += linG[i] * wt; sB += linB[i] * wt; }
          var ivW = sW > 1e-6 ? 1 / sW : 1 / tot, mR = sR * ivW, mG = sG * ivW, mB = sB * ivW;
          var kR = mR > 1e-5 ? tLin[0] / mR : 1, kG = mG > 1e-5 ? tLin[1] / mG : 1, kB = mB > 1e-5 ? tLin[2] / mB : 1;
          for (i = 0; i < tot; i++) { linR[i] = cl(linR[i] * kR, 0, 1); linG[i] = cl(linG[i] * kG, 0, 1); linB[i] = cl(linB[i] * kB, 0, 1); }
        }
      }
      var fW = 0, fR = 0, fG = 0, fB = 0;
      for (i = 0; i < tot; i++) { var fw = alphaF[i]; fW += fw; fR += linR[i] * fw; fG += linG[i] * fw; fB += linB[i] * fw; }
      var fMean = fW > 1e-6 ? [fR / fW, fG / fW, fB / fW] : tLin;
      var dE = kind === 'pat' ? 0.0 : dE76(lin2lab(fMean[0], fMean[1], fMean[2]), lin2lab(tLin[0], tLin[1], tLin[2]));
      return { linR: linR, linG: linG, linB: linB, alphaF: alphaF, heightF: heightF, roughF: roughF, finalMean: fMean, targetLin: tLin, deltaE: dE };
    }
    function pxPerMmSafe(v) { return v > 1e-5 ? v : 0.15; }

    function buildLinMips(linR, linG, linB, alphaF, size) {
      var mips = [], cR = linR, cG = linG, cB = linB, cA = alphaF, w = size, i, x, y;
      while (w >= 1) {
        var data = new Uint8Array(w * w * 4);
        for (i = 0; i < w * w; i++) {
          data[i * 4] = Math.round(cl(l2s(cR[i]), 0, 1) * 255); data[i * 4 + 1] = Math.round(cl(l2s(cG[i]), 0, 1) * 255);
          data[i * 4 + 2] = Math.round(cl(l2s(cB[i]), 0, 1) * 255); data[i * 4 + 3] = Math.round(cl(cA[i], 0, 1) * 255);
        }
        mips.push({ data: data, width: w, height: w });
        if (w === 1) break;
        var nw = w >> 1, nR = new Float32Array(nw * nw), nG = new Float32Array(nw * nw), nB = new Float32Array(nw * nw), nA = new Float32Array(nw * nw);
        for (y = 0; y < nw; y++) {
          var y0 = y * 2, y1 = y0 + 1;
          for (x = 0; x < nw; x++) {
            var x0 = x * 2, x1 = x0 + 1, i00 = y0 * w + x0, i10 = y0 * w + x1, i01 = y1 * w + x0, i11 = y1 * w + x1;
            var a00 = cA[i00], a10 = cA[i10], a01 = cA[i01], a11 = cA[i11], aSum = a00 + a10 + a01 + a11, di = y * nw + x;
            nA[di] = aSum * 0.25;
            if (aSum > 1e-5) {
              var iv = 1 / aSum;
              nR[di] = (cR[i00] * a00 + cR[i10] * a10 + cR[i01] * a01 + cR[i11] * a11) * iv;
              nG[di] = (cG[i00] * a00 + cG[i10] * a10 + cG[i01] * a01 + cG[i11] * a11) * iv;
              nB[di] = (cB[i00] * a00 + cB[i10] * a10 + cB[i01] * a01 + cB[i11] * a11) * iv;
            } else {
              nR[di] = (cR[i00] + cR[i10] + cR[i01] + cR[i11]) * 0.25; nG[di] = (cG[i00] + cG[i10] + cG[i01] + cG[i11]) * 0.25; nB[di] = (cB[i00] + cB[i10] + cB[i01] + cB[i11]) * 0.25;
            }
          }
        }
        cR = nR; cG = nG; cB = nB; cA = nA; w = nw;
      }
      return mips;
    }

    function buildNormData(hF, size, str) {
      var data = new Uint8Array(size * size * 4), mask = size - 1, x, y;
      for (y = 0; y < size; y++) {
        var ym = (y - 1) & mask, yp = (y + 1) & mask;
        for (x = 0; x < size; x++) {
          var xm = (x - 1) & mask, xp = (x + 1) & mask;
          var tl = hF[ym * size + xm], t = hF[ym * size + x], tr = hF[ym * size + xp], l = hF[y * size + xm], r = hF[y * size + xp], bl = hF[yp * size + xm], b = hF[yp * size + x], br = hF[yp * size + xp];
          var nx = -((tr + 2 * r + br) - (tl + 2 * l + bl)) * str, ny = -((bl + 2 * b + br) - (tl + 2 * t + tr)) * str, nz = 1.0, il = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
          var i = (y * size + x) * 4;
          data[i] = Math.round((nx * il * 0.5 + 0.5) * 255); data[i + 1] = Math.round((ny * il * 0.5 + 0.5) * 255);
          data[i + 2] = Math.round((nz * il * 0.5 + 0.5) * 255); data[i + 3] = 255;
        }
      }
      return data;
    }

    function buildRoughData(rOff, baseR, spread, size) {
      var data = new Uint8Array(size * size * 4), i;
      for (i = 0; i < size * size; i++) {
        var v = Math.round(cl(baseR + rOff[i] * spread, 0.1, 0.99) * 255);
        data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255;
      }
      return data;
    }

    var maxAniso = Math.min(IS_TABLET ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
    var tileCache = new Map(), MAX_TILES = 16;
    function getTiles(rawRecipe, sciScale) {
      var sc = sciScale != null ? sciScale : 1.0, rec = normalizeRecipe(rawRecipe), key = tileKey(rec, sc);
      if (tileCache.has(key)) { var hit = tileCache.get(key); tileCache.delete(key); tileCache.set(key, hit); return hit; }
      var fd = synthFields(rec, sc), mips = buildLinMips(fd.linR, fd.linG, fd.linB, fd.alphaF, TILE_PX);
      var cMap = new THREE.DataTexture(mips[0].data, TILE_PX, TILE_PX, THREE.RGBAFormat);
      cMap.colorSpace = THREE.SRGBColorSpace; cMap.mipmaps = mips; cMap.generateMipmaps = false;
      cMap.minFilter = THREE.LinearMipmapLinearFilter; cMap.magFilter = THREE.LinearFilter;
      cMap.wrapS = THREE.RepeatWrapping; cMap.wrapT = rec.weave.kind === 'pat' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
      cMap.anisotropy = maxAniso; cMap.needsUpdate = true;

      var nStr = rec.surface.bumpMm < 0.03 ? rec.surface.bumpMm * 3.5 : cl(0.35 + rec.surface.bumpMm * 2.6, 0.15, 3.4);
      var nMap = new THREE.DataTexture(buildNormData(fd.heightF, TILE_PX, nStr), TILE_PX, TILE_PX, THREE.RGBAFormat);
      nMap.colorSpace = THREE.NoColorSpace; nMap.generateMipmaps = true; nMap.minFilter = THREE.LinearMipmapLinearFilter; nMap.magFilter = THREE.LinearFilter;
      nMap.wrapS = nMap.wrapT = THREE.RepeatWrapping; nMap.anisotropy = maxAniso; nMap.needsUpdate = true;

      var rMap = new THREE.DataTexture(buildRoughData(fd.roughF, rec.surface.roughness, rec.surface.roughSpread, TILE_PX), TILE_PX, TILE_PX, THREE.RGBAFormat);
      rMap.colorSpace = THREE.NoColorSpace; rMap.generateMipmaps = true; rMap.minFilter = THREE.LinearMipmapLinearFilter; rMap.magFilter = THREE.LinearFilter;
      rMap.wrapS = rMap.wrapT = THREE.RepeatWrapping; rMap.anisotropy = maxAniso; rMap.needsUpdate = true;

      var entry = { colorMap: cMap, normalMap: nMap, roughnessMap: rMap, tileM: rec.weave.tileCm / 100, deltaE: +fd.deltaE.toFixed(2), meanHex: lin2hx(fd.finalMean[0], fd.finalMean[1], fd.finalMean[2]), targetHex: lin2hx(fd.targetLin[0], fd.targetLin[1], fd.targetLin[2]), recipe: rec };
      tileCache.set(key, entry);
      if (tileCache.size > MAX_TILES) {
        var oldK = tileCache.keys().next().value, oldE = tileCache.get(oldK);
        if (oldE) { oldE.colorMap.dispose(); oldE.normalMap.dispose(); oldE.roughnessMap.dispose(); }
        tileCache.delete(oldK);
      }
      return entry;
    }

    // 실크 직물 벽지 PBR 캐시 (최대 4개)
    var wallCache = new Map();
    function getWallpaperPBR(wallHex) {
      var k = String(wallHex || '').toUpperCase();
      if (wallCache.has(k)) { var wh = wallCache.get(k); wallCache.delete(k); wallCache.set(k, wh); return wh; }
      var N = 512, lum = new Float32Array(N * N), y, x, ny, nx, meanL = 0;
      for (y = 0; y < N; y++) {
        ny = y / N; var rSl = Math.sin(ny * 42 * Math.PI * 2) * 0.16 + Math.sin(ny * 104 * Math.PI * 2) * 0.12;
        for (x = 0; x < N; x++) {
          nx = x / N; var cSl = Math.sin(nx * 36 * Math.PI * 2) * 0.12, ns = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          var v = cl(0.5 + 0.16 * Math.sin(nx * 128 * Math.PI * 2) + 0.18 * Math.sin(ny * 128 * Math.PI * 2) + rSl * 0.35 + cSl * 0.25 + ((ns - Math.floor(ns)) - 0.5) * 0.18, 0.08, 0.92);
          lum[y * N + x] = v; meanL += v;
        }
      }
      meanL /= N * N;
      var bLin = hx2lin(k), colD = new Uint8Array(N * N * 4), normD = new Uint8Array(N * N * 4), mask = N - 1;
      for (var i = 0; i < N * N; i++) {
        var g = cl(1.0 + (lum[i] - meanL) * 0.36, 0.86, 1.14);
        colD[i * 4] = Math.round(cl(l2s(bLin[0] * g), 0, 1) * 255); colD[i * 4 + 1] = Math.round(cl(l2s(bLin[1] * g), 0, 1) * 255);
        colD[i * 4 + 2] = Math.round(cl(l2s(bLin[2] * g), 0, 1) * 255); colD[i * 4 + 3] = 255;
      }
      for (y = 0; y < N; y++) {
        var ym = (y - 1) & mask, yp = (y + 1) & mask;
        for (x = 0; x < N; x++) {
          var xm = (x - 1) & mask, xp = (x + 1) & mask;
          var ddx = lum[y * N + xp] - lum[y * N + xm], ddy = lum[yp * N + x] - lum[ym * N + x];
          var lx = -ddx * 1.45, ly = -ddy * 1.45, inv = 1 / Math.sqrt(lx * lx + ly * ly + 1), ii = (y * N + x) * 4;
          normD[ii] = Math.round((lx * inv * 0.5 + 0.5) * 255); normD[ii + 1] = Math.round((ly * inv * 0.5 + 0.5) * 255);
          normD[ii + 2] = Math.round((inv * 0.5 + 0.5) * 255); normD[ii + 3] = 255;
        }
      }
      function mkWT(data, srgb) {
        var t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = maxAniso; t.needsUpdate = true; return t;
      }
      var res = { map: mkWT(colD, true), normalMap: mkWT(normD, false) };
      wallCache.set(k, res);
      if (wallCache.size > 4) { var ok = wallCache.keys().next().value, oe = wallCache.get(ok); oe.map.dispose(); oe.normalMap.dispose(); wallCache.delete(ok); }
      return res;
    }

    // 우드 헤링본 리본끈 텍스처 캐시
    var tapeCache = null;
    function getTapeTex() {
      if (tapeCache) return tapeCache;
      var W = 256, H = 256, hF = new Float32Array(W * H), colD = new Uint8Array(W * H * 4), normD = new Uint8Array(W * H * 4), x, y;
      for (y = 0; y < H; y++) {
        var ny = y / H;
        for (x = 0; x < W; x++) {
          var nx = x / W, hv = 0.5;
          if (nx < 0.09 || nx > 0.91) {
            var ex = nx < 0.09 ? nx / 0.09 : (1 - nx) / 0.09;
            hv = cl(0.48 + 0.24 * (0.5 + 0.5 * Math.sin(ny * 48 * Math.PI * 2)) + (Math.abs(ex - 0.82) < 0.14 ? -0.18 : 0.0), 0.1, 0.95);
          } else {
            var chev = 0.5 + 0.5 * Math.sin((Math.abs(nx - 0.5) * 18.0 + ny * 18.0) * Math.PI * 2);
            var wft = 0.5 + 0.5 * Math.sin(ny * 54 * Math.PI * 2 + Math.floor(nx * 24) * 1.1), wrp = 0.5 + 0.5 * Math.sin(nx * 48 * Math.PI * 2);
            hv = cl(0.18 + 0.56 * chev + 0.16 * wft + 0.10 * wrp, 0.04, 0.98);
          }
          var idx = y * W + x; hF[idx] = hv; var lum = Math.round(cl(0.66 + 0.42 * hv, 0, 1) * 255);
          colD[idx * 4] = colD[idx * 4 + 1] = colD[idx * 4 + 2] = lum; colD[idx * 4 + 3] = 255;
        }
      }
      var mX = W - 1, mY = H - 1;
      for (y = 0; y < H; y++) {
        var ym = (y - 1) & mY, yp = (y + 1) & mY;
        for (x = 0; x < W; x++) {
          var xm = (x - 1) & mX, xp = (x + 1) & mX, lx = -(hF[y * W + xp] - hF[y * W + xm]) * 2.4, ly = -(hF[yp * W + x] - hF[ym * W + x]) * 2.4, inv = 1 / Math.sqrt(lx * lx + ly * ly + 1), idx2 = (y * W + x) * 4;
          normD[idx2] = Math.round((lx * inv * 0.5 + 0.5) * 255); normD[idx2 + 1] = Math.round((ly * inv * 0.5 + 0.5) * 255); normD[idx2 + 2] = Math.round((inv * 0.5 + 0.5) * 255); normD[idx2 + 3] = 255;
        }
      }
      function mkT(d, srgb) {
        var t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = maxAniso; t.needsUpdate = true; return t;
      }
      tapeCache = { map: mkT(colD, true), normalMap: mkT(normD, false) };
      return tapeCache;
    }

    // ─── 정석 천 광학 셰이더 훅 (다중 벽 uWinRects[6] + 3D 선분 간접등 uCoveA/B + 주름/벨벳/실크/시접/Beer-Lambert/슬랫) ───
    var sharedU = {
      uBackLightCol: { value: new THREE.Vector3(1.65, 1.56, 1.42) },
      uCoveLightCol: { value: new THREE.Vector3(0, 0, 0) },
      uBgSharp: { value: null },
      uBgMed: { value: null },
      uBgWide: { value: null },
      uSheerInvRes: { value: new THREE.Vector2(1 / 1280, 1 / 800) },
      uSheerOptOn: { value: 0.0 }
    };      // 418번: 속지 광학 투과(뒤 장면 3단 흐림 + 역광 산란)

    function mkEmptyWins() { var a = [], i; for (i = 0; i < 6; i++) a.push(new THREE.Vector4(9, 9, 9, 9)); return a; }

    function attachHook(mat, localU, isSheer, hasFoldAO, isSlat) {
      mat.userData.pbrU = localU;
      mat.customProgramCacheKey = function () { return 'redam_pbr_' + (isSheer ? 'S' : 'D') + (hasFoldAO ? 'F' : '') + (isSlat ? 'L' : ''); };
      mat.onBeforeCompile = function (shader) {
        for (var sk in sharedU) shader.uniforms[sk] = sharedU[sk];
        for (var lk in localU) shader.uniforms[lk] = localU[lk];
        var vHead = (hasFoldAO ? 'attribute float aFoldAO;\n' : '') + (isSlat ? 'attribute vec2 aSlatCoord;\n' : '') + 'varying vec3 vFabWorldPos;\nvarying vec2 vFabLocalXY;\nvarying float vFoldAO;\nvarying vec2 vSlatCoord;\nuniform vec2 uFabOff;\n';
        shader.vertexShader = vHead + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFabWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n\tvFabLocalXY = position.xy + uFabOff;\n\tvFoldAO = ' + (hasFoldAO ? 'aFoldAO;' : '1.0;') + '\n\tvSlatCoord = ' + (isSlat ? 'aSlatCoord;' : 'vec2(0.5, 1.0);'));

        var fHead = [
          'varying vec3 vFabWorldPos;\nvarying vec2 vFabLocalXY;\nvarying float vFoldAO;\nvarying vec2 vSlatCoord;',
          'uniform vec4 uWinRects[6];\nuniform float uWinBars[6];',
          'uniform vec3 uBackLightCol;\nuniform vec3 uCoveLightCol;\nuniform vec3 uCoveA;\nuniform vec3 uCoveB;',
          'uniform float uBacklit;\nuniform float uHemY;\nuniform float uSheerFold;\nuniform float uScatterEdge;\nuniform float uFoldAOStr;',
          'uniform float uVelvetCore;\nuniform float uSilkLuster;\nuniform float uSilkSharp;\nuniform float uSilkAniso;\nuniform float uIsGapSheer;',
          'uniform float uMacroBreak;\nuniform float uPrivacyDiff;\nuniform float uSlatTilt;\nuniform float uSheerGather;',
          'uniform sampler2D uBgSharp;\nuniform sampler2D uBgMed;\nuniform sampler2D uBgWide;\nuniform vec2 uSheerInvRes;\nuniform float uSheerOptOn;\nuniform float uSheerOptMode;\nuniform float uSheerBlurLvl;',
          'float fabWinMask(vec2 p, float e) {',
          '  float best = 0.0;',
          '  for (int i = 0; i < 6; i++) {',
          '    vec4 r = uWinRects[i]; if (r.x > r.y - 0.005) continue;',
          '    float mx = smoothstep(r.x - e, r.x + e, p.x) * (1.0 - smoothstep(r.y - e, r.y + e, p.x));',
          '    float my = smoothstep(r.z - e, r.z + e, p.y) * (1.0 - smoothstep(r.w - e, r.w + e, p.y));',
          '    float w = max(r.y - r.x, 0.05), bn = max(uWinBars[i], 1.0), u = (p.x - r.x) / w * bn;',
          '    float d = abs(u - floor(u + 0.5)) * w / bn;',
          '    float bars = 1.0 - 0.34 * (1.0 - smoothstep(0.018, 0.018 + e * 1.4, d));',
          '    best = max(best, mx * my * bars);',
          '  }',
          '  return best;',
          '}',
          'float fabMacroWave(vec3 wp) { return sin(wp.x * 7.3 + wp.y * 2.1) * cos(wp.y * 5.7 - wp.x * 3.1) * 0.5 + 0.5; }'
        ].join('\n');

        var fs = fHead + '\n' + shader.fragmentShader;
        var mapPatch = ['#include <map_fragment>', 'if (uMacroBreak > 0.001) { diffuseColor.rgb *= (1.0 + (fabMacroWave(vFabWorldPos) - 0.5) * uMacroBreak); }'];
        if (isSheer) {
          mapPatch.push(
            'float shRawAlpha = clamp(diffuseColor.a, 0.02, 0.992);',
            'float shDayEnergy = clamp(dot(uBackLightCol, vec3(0.333)) * 0.65, 0.0, 1.0);',
            'if (uSheerFold > 0.5) {',
            '  vec3 fN = normalize(vNormal); vec3 fV = normalize(vViewPosition);',
            '  float ndv = clamp(abs(dot(fN, fV)), 0.16, 1.0);',
            '  float optLayers = mix(1.0, 1.0 / pow(ndv, 0.80), 0.82) * max(1.0, uSheerGather);',
            '  float nightDense = mix(1.48, 1.0, shDayEnergy);',
            '  float effLayers = optLayers * nightDense;',
            '  if (uIsGapSheer > 0.5) { float holeK = smoothstep(0.35, 0.72, shRawAlpha); effLayers = mix(optLayers * 0.72 * nightDense, effLayers * 1.15, holeK); }',
            '  float aBeer = 1.0 - pow(1.0 - shRawAlpha, effLayers);',
            '  float hemBand = 1.0 - smoothstep(uHemY - 0.004, uHemY + 0.004, vFabWorldPos.y);',
            '  float aHem = 1.0 - pow(1.0 - aBeer, 1.85);',
            '  diffuseColor.a = clamp(mix(aBeer, aHem, hemBand * step(-5.0, uHemY)), 0.04, 0.985);',
            '}'
          );
        }
        fs = fs.replace('#include <map_fragment>', mapPatch.join('\n'));

        var lPatch = [];
        if (isSlat) {
          lPatch.push(
            'float slDay = clamp(dot(uBackLightCol, vec3(0.333)) * 0.65, 0.0, 1.0);',
            'float slClose = clamp(abs(uSlatTilt), 0.0, 1.0);',
            'float upFrac = uSlatTilt >= 0.0 ? (1.0 - vSlatCoord.x) : vSlatCoord.x;',
            'float isBotFace = step(vSlatCoord.y, -0.35);',
            'float shadCut = mix(0.36, 0.74, slClose);',
            'float penum = mix(0.28, 0.22, slClose);',
            'float litBand = smoothstep(shadCut - penum, shadCut + penum, upFrac);',
            'float ovCrease = 1.0 - smoothstep(0.90, 0.995, upFrac) * (0.20 + 0.28 * slClose);',
            'float minSh = mix(0.72, mix(0.56, 0.44, slClose), slDay);',
            'float slSh = mix(minSh, 1.16, litBand) * ovCrease * mix(1.0, mix(0.88, 0.72, slDay), isBotFace);',
            'outgoingLight *= slSh;',
            'if (slDay > 0.03) {',
            '  float slitBand = smoothstep(shadCut - 0.10, 0.90, upFrac) * (1.0 - smoothstep(0.93, 1.0, upFrac) * 0.44);',
            '  float wMaskSl = fabWinMask(vFabLocalXY, 0.04);',
            '  float tBoost = 0.36 + 0.64 * smoothstep(0.08, 0.88, slClose);',
            '  outgoingLight += mix(diffuseColor.rgb, vec3(1.0, 0.985, 0.96), 0.36) * uBackLightCol * slitBand * wMaskSl * tBoost * 0.38;',
            '}'
          );
        } else if (!isSheer) {
          lPatch.push(
            'vec3 pN = normalize(vNormal); vec3 pV = normalize(vViewPosition);',
            'float pNdv = clamp(abs(dot(pN, pV)), 0.05, 1.0);',
            'float cavAO = clamp(vFoldAO, 0.25, 1.0);',
            'vec3 mbAO = vec3(cavAO) / max(vec3(0.18), vec3(1.0) - diffuseColor.rgb * 0.66 * (1.0 - cavAO));',
            'outgoingLight *= mix(vec3(1.0), mbAO, uFoldAOStr);',
            'float clothSoft = pow(1.0 - pNdv, 1.65) * (0.35 + 0.65 * cavAO);',
            'float clothLit = clamp(dot(outgoingLight, vec3(0.33)) * 0.95 + 0.08, 0.08, 0.85);',
            'outgoingLight += diffuseColor.rgb * clothSoft * clothLit * 0.17;',
            'if (uVelvetCore > 0.01) {',
            '  float coreDepth = mix(1.0, 0.74, pow(pNdv, 1.25) * uVelvetCore);',
            '  float gHalo = pow(1.0 - pNdv, 2.0) * uVelvetCore * (0.45 + 0.55 * cavAO);',
            '  vec3 hTint = mix(diffuseColor.rgb, vec3(1.0, 0.99, 0.97), 0.28);',
            '  float ambL = clamp(dot(outgoingLight, vec3(0.33)) * 1.15 + 0.14, 0.12, 0.95);',
            '  outgoingLight = outgoingLight * coreDepth + hTint * gHalo * ambL * 0.62;',
            '}',
            'if (uSilkLuster > 0.01) {',
            '  float crest = mix(0.42 + 0.58 * cavAO, smoothstep(0.54, 0.99, cavAO), 0.35 + 0.65 * uSilkAniso);',
            '  vec3 halfV = normalize(normalize(vec3(-0.35, 0.40, 0.84)) + pV);',
            '  float sExp = mix(4.5, 16.0, uSilkSharp), shW = mix(0.26, 0.10, uSilkSharp);',
            '  float sBnd = pow(clamp(abs(dot(pN, halfV)), 0.0, 1.0), sExp), shBnd = exp(-pow((pNdv - 0.70) / shW, 2.0));',
            '  float rib = clamp(sBnd * 0.70 + shBnd * mix(0.38, 0.54, uSilkSharp), 0.0, 1.15) * crest;',
            '  vec3 sTint = mix(diffuseColor.rgb, vec3(1.0, 0.995, 0.985), mix(0.28, 0.44, uSilkSharp));',
            '  float rLit = clamp(dot(outgoingLight, vec3(0.33)) * 1.25 + 0.10, 0.10, 0.96);',
            '  outgoingLight = outgoingLight * mix(1.0, 0.83, (1.0 - rib * 0.55) * uSilkLuster) + sTint * rib * uSilkLuster * rLit * 0.64;',
            '}',
            'if (uHemY > -5.0) {',
            '  float dyHem = vFabWorldPos.y - uHemY;',
            '  float hemCr = exp(-pow((dyHem - 0.002) / 0.0032, 2.0)), hemRg = exp(-pow((dyHem + 0.003) / 0.0045, 2.0));',
            '  float stDot = smoothstep(0.45, 0.95, sin(vFabWorldPos.x * 520.0 + vFabWorldPos.z * 520.0)) * exp(-pow((dyHem - 0.0005) / 0.0018, 2.0));',
            '  float inHm = 1.0 - smoothstep(-0.003, 0.003, dyHem);',
            '  outgoingLight *= (1.0 - hemCr * 0.095 - stDot * 0.045 - inHm * 0.025) * (1.0 + hemRg * 0.045);',
            '}',
            'if (uBacklit > 0.002) {',
            '  float wMask = fabWinMask(vFabLocalXY, uScatterEdge);',
            '  float hPas = mix(1.0, 0.50, (1.0 - smoothstep(uHemY - 0.005, uHemY + 0.005, vFabWorldPos.y)) * step(-5.0, uHemY));',
            '  float fPas = mix(0.52, 1.12, pow(pNdv, 0.75)) * (0.65 + 0.35 * cavAO);',
            '  vec3 fTint = mix(vec3(1.0), diffuseColor.rgb / max(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), 0.08), 0.62);',
            '  outgoingLight += diffuseColor.rgb * fTint * uBackLightCol * uBacklit * wMask * fPas * hPas;',
            '}'
          );
        } else {
          lPatch.push(
            'vec3 sN = normalize(vNormal); vec3 sV = normalize(vViewPosition);',
            'float sNdv = clamp(abs(dot(sN, sV)), 0.14, 1.0), sCav = clamp(vFoldAO, 0.30, 1.0);',
            'float wMaskS = fabWinMask(vFabLocalXY, uScatterEdge), dayStr = clamp(dot(uBackLightCol, vec3(0.333)) * 0.62, 0.0, 1.0);',
            'float hemS = 1.0 - smoothstep(uHemY - 0.005, uHemY + 0.005, vFabWorldPos.y);',
            'vec3 sMbAO = vec3(sCav) / max(vec3(0.22), vec3(1.0) - diffuseColor.rgb * 0.58 * (1.0 - sCav));',
            'outgoingLight *= mix(vec3(1.0), sMbAO, 0.85);',
            'if (uSheerOptOn > 0.5 && uSheerOptMode > 0.5) {',
            '  vec2 sUv = clamp(gl_FragCoord.xy * uSheerInvRes, vec2(0.002), vec2(0.998));',
            '  vec3 bg0 = texture2D(uBgSharp, sUv).rgb;',
            '  vec3 bg1 = texture2D(uBgMed, sUv).rgb;',
            '  vec3 bg2 = texture2D(uBgWide, sUv).rgb;',
            '  float blBase = uSheerBlurLvl <= 0.5 ? 0.18 : (uSheerBlurLvl <= 1.5 ? 0.54 : (uSheerBlurLvl <= 2.5 ? 0.88 : 1.0));',
            '  float foldThick = clamp(1.0 - sNdv * (0.55 + 0.45 * sCav), 0.0, 1.0);',
            '  float gapSharp = uIsGapSheer > 0.5 ? (1.0 - smoothstep(0.32, 0.72, shRawAlpha)) * 0.24 : 0.0;',
            '  float blAmt = clamp(blBase + foldThick * 0.22 + (max(1.0, uSheerGather) - 1.0) * 0.18 - gapSharp, 0.0, 1.0);',
            '  vec3 bgBlur = blAmt < 0.5 ? mix(bg0, bg1, blAmt * 2.0) : mix(bg1, bg2, (blAmt - 0.5) * 2.0);',
            '  float bgLum = dot(bg2, vec3(0.2126, 0.7152, 0.0722));',
            '  float hemAtt = mix(1.0, 0.54, hemS * step(-5.0, uHemY));',
            '  float flTrans = pow(sNdv, 0.85) * (0.50 + 0.50 * sCav);',
            '  float scLvl = uSheerBlurLvl <= 0.5 ? 0.24 : (uSheerBlurLvl <= 1.5 ? 0.44 : (uSheerBlurLvl <= 2.5 ? 0.68 : 0.38));',
            '  float veilK = uSheerBlurLvl <= 0.5 ? 0.06 : (uSheerBlurLvl <= 1.5 ? 0.16 : (uSheerBlurLvl <= 2.5 ? 0.32 : 0.24));',
            '  vec3 fabTint = mix(vec3(1.0, 0.996, 0.990), diffuseColor.rgb, uSheerBlurLvl >= 2.5 ? 0.62 : 0.36);',
            '  float litGate = smoothstep(0.03, 0.42, bgLum) * clamp(0.35 + 0.65 * dayStr, 0.0, 1.0);',
            '  vec3 bgVeiled = mix(bgBlur, max(bgBlur, bg2 * 1.04), veilK * litGate);',
            '  vec3 fwdScatter = bg2 * fabTint * scLvl * flTrans * hemAtt * (0.45 + 0.55 * wMaskS) * clamp(uBacklit * 1.15, 0.25, 1.25);',
            '  float pleatDip = mix(1.0, mix(0.68, 1.06, flTrans), litGate * (0.35 + 0.45 * blAmt));',
            '  vec3 fabFront = outgoingLight * pleatDip;',
            '  float effA = clamp(diffuseColor.a, 0.05, 0.985);',
            '  outgoingLight = mix(bgVeiled, fabFront, effA) + fwdScatter * (0.35 + 0.65 * effA);',
            '  diffuseColor.a = 1.0;',
            '} else if (dayStr > 0.02) {',
            '  float flTrans = pow(sNdv, 0.90) * (0.48 + 0.52 * sCav);',
            '  float hemAtt = mix(1.0, 0.56, hemS * step(-5.0, uHemY));',
            '  float yMsk = uIsGapSheer > 0.5 ? smoothstep(0.38, 0.78, shRawAlpha) : 0.35;',
            '  vec3 trCol = mix(vec3(1.0, 0.992, 0.978), diffuseColor.rgb, mix(0.28, 0.76, yMsk));',
            '  float silDip = mix(1.0, mix(0.62, 1.04, flTrans), wMaskS * dayStr * 0.78);',
            '  outgoingLight = outgoingLight * silDip + trCol * uBackLightCol * uBacklit * wMaskS * flTrans * hemAtt * mix(0.92, 0.54, yMsk);',
            '}'
          );
        }
        lPatch.push(
          'if (dot(uCoveLightCol, vec3(1.0)) > 0.001) {',
          '  vec3 cAB = uCoveB - uCoveA; float cAB2 = max(dot(cAB, cAB), 0.0001);',
          '  vec3 qBar = uCoveA + cAB * clamp(dot(vFabWorldPos - uCoveA, cAB) / cAB2, 0.0, 1.0);',
          '  vec3 toB = qBar - vFabWorldPos; float d2B = dot(toB, toB), dLB = sqrt(max(d2B, 0.002));',
          '  vec3 lDW = toB / dLB, lDV = normalize((viewMatrix * vec4(lDW, 0.0)).xyz), cN = normalize(normal);',
          '  float dirK = max(dot(cN, lDV), 0.0) * 0.72 + clamp(dot(cN, lDV) * 0.55 + 0.45, 0.0, 1.0) * 0.28;',
          '  float dMsk = smoothstep(-0.12, 0.24, lDW.y), att = 1.0 / (0.14 + d2B * 1.85 + dLB * 0.78);',
          '  outgoingLight += diffuseColor.rgb * uCoveLightCol * dirK * dMsk * att * mix(0.42, 1.0, clamp(vFoldAO, 0.30, 1.0));',
          '}',
          '#include <opaque_fragment>'
        );
        shader.fragmentShader = fs.replace('#include <opaque_fragment>', lPatch.join('\n'));
      };
    }

    function createMat(rawRecipe, opts) {
      opts = opts || {};
      var rec = normalizeRecipe(rawRecipe), sciSc = opts.sciScale != null ? opts.sciScale : 1.0, tiles = getTiles(rec, sciSc);
      var s = rec.surface, g = rec.gloss, o = rec.optics, l = rec.light;
      var isSh = l.mode === 'sheerEven' || l.mode === 'sheerGap', isGap = l.mode === 'sheerGap', isMet = g.level === 'metal' || g.level === 'metalPaint';
      var isPerf = rec.category === 'alu' && rec.weave.kind === 'perf', isWd = rec.category === 'wood', isSlat = isWd || rec.category === 'alu';
      var hasAO = opts.hasFoldAO != null ? !!opts.hasFoldAO : (rec.category === 'drape' || rec.category === 'sheer');
      var vel01 = !isSh && !isMet && !isWd ? (o ? cl(o.velvetScore / 100, 0, 1) : (rec.weave.kind === 'dot' && s.sheen >= 0.35 ? 0.90 : 0.0)) : 0.0;
      var bLin = hx2lin(rec.baseHex);
      var spCol = new THREE.Color().setRGB(cl(bLin[0] * 0.62 + 0.38, 0, 1), cl(bLin[1] * 0.62 + 0.38, 0, 1), cl(bLin[2] * 0.62 + 0.38, 0, 1), THREE.LinearSRGBColorSpace);
      var nScale = s.bumpMm < 0.03 ? cl(s.bumpMm * 4.0, 0.02, 0.12) : cl(0.14 + s.bumpMm * 1.05, 0.10, 1.35);
      var spec01 = o ? cl(o.specScore / 100, 0, 1) : null;
      var envInt = g.level === 'metal' ? 1.15 : g.level === 'metalPaint' ? 0.85 : g.level === 'woodCoat' ? 0.92 : spec01 != null ? (isSh ? 0.32 + spec01 * 0.16 : 0.32 + Math.pow(spec01, 0.70) * 0.56) : g.level === 'gloss' ? 0.84 : g.level === 'semi' ? 0.54 : 0.32;
      var mat = (isWd || isMet)
        ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: tiles.colorMap, normalMap: tiles.normalMap, normalScale: new THREE.Vector2(nScale, nScale), roughness: 1.0, roughnessMap: tiles.roughnessMap, metalness: g.metalness, specularIntensity: g.specular, specularColor: g.level === 'metal' ? new THREE.Color(0xffffff) : spCol, clearcoat: g.clearcoat, clearcoatRoughness: g.clearcoatRough, envMapIntensity: envInt, side: isPerf ? THREE.DoubleSide : THREE.FrontSide, transparent: false, alphaTest: isPerf ? 0.45 : 0.0, opacity: 1.0, depthWrite: true })
        : new THREE.MeshStandardMaterial({ color: 0xffffff, map: tiles.colorMap, normalMap: tiles.normalMap, normalScale: new THREE.Vector2(nScale, nScale), roughness: 1.0, roughnessMap: tiles.roughnessMap, metalness: 0.0, envMapIntensity: envInt, side: isSh ? THREE.DoubleSide : THREE.FrontSide, transparent: isSh, alphaTest: 0.0, opacity: 1.0, depthWrite: rec.category === 'sheer' ? true : !isSh });      // 418번: 광학 속지는 앞 주름이 뒤 주름을 정확히 가리도록 depthWrite

      var silkL = 0.0, silkS = 0.5, silkA = 0.7;
      if (!isSh && !isMet && !isWd) {
        if (o) { var sp = cl(o.specScore / 100, 0, 1); silkL = sp < 0.04 ? 0.0 : cl(Math.pow(sp, 0.42) * 0.355, 0.0, 0.39); silkS = cl(1.0 - (o.bandDeg - 18) / 42, 0.0, 1.0); silkA = cl(o.anisotropy, 0.0, 1.0); }
        else { silkL = g.level === 'gloss' ? 0.35 : g.level === 'semi' ? 0.18 : 0.0; silkS = g.level === 'gloss' ? 0.80 : 0.35; silkA = g.anisotropy > 0.01 ? cl(g.anisotropy * 1.8, 0.0, 1.0) : 0.7; }
      }
      var lU = {
        uFabOff: { value: new THREE.Vector2() }, uWinRects: { value: mkEmptyWins() }, uWinBars: { value: [1, 1, 1, 1, 1, 1] },
        uCoveA: { value: new THREE.Vector3(0, 99, 0) }, uCoveB: { value: new THREE.Vector3(0, 99, 0) },
        uBacklit: { value: l.backlit }, uHemY: { value: opts.hemY != null ? opts.hemY : -10.0 },
        uSheerFold: { value: isSh ? 1.0 : 0.0 }, uScatterEdge: { value: isSh ? 0.16 : 0.06 },
        uFoldAOStr: { value: hasAO ? 0.90 : 0.0 }, uVelvetCore: { value: cl(vel01 * 0.48, 0.0, 0.62) },
        uSilkLuster: { value: silkL }, uSilkSharp: { value: silkS }, uSilkAniso: { value: silkA },
        uIsGapSheer: { value: isGap ? 1.0 : 0.0 },
        uMacroBreak: { value: rec.weave.kind === 'grid' || rec.weave.kind === 'slub' ? 0.065 : rec.category === 'drape' ? 0.040 : 0.02 },
        uPrivacyDiff: { value: l.blurLevel >= 2 ? 1.0 : 0.0 }, uSlatTilt: { value: opts.slatTilt != null ? opts.slatTilt : 0.25 },
        uSheerGather: { value: opts.sheerGather != null ? opts.sheerGather : 1.0 },
        uSheerOptMode: { value: rec.category === 'sheer' && isSh ? 1.0 : 0.0 },
        uSheerBlurLvl: { value: l.blurLevel }
      };      // 418번: 속지 광학 흐림 단계
      attachHook(mat, lU, isSh, hasAO, isSlat);
      mat.userData.pbrTiles = tiles;
      mat.userData.pbrBaseBacklit = l.backlit;
      mat.userData.pbrManaged = true;
      return mat;
    }

    function createCombiSheerBandMat(rawRecipe) {
      var rec = normalizeRecipe(rawRecipe), bLin = hx2lin(rec.baseHex);
      var col = new THREE.Color().setRGB(cl(bLin[0] * 0.45 + 0.55, 0, 1), cl(bLin[1] * 0.45 + 0.55, 0, 1), cl(bLin[2] * 0.45 + 0.55, 0, 1), THREE.LinearSRGBColorSpace);
      var mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.4, transparent: true, opacity: rec.light.combiSheerOpacity, depthWrite: false, side: THREE.DoubleSide });
      var lU = {
        uFabOff: { value: new THREE.Vector2() }, uWinRects: { value: mkEmptyWins() }, uWinBars: { value: [1, 1, 1, 1, 1, 1] },
        uCoveA: { value: new THREE.Vector3(0, 99, 0) }, uCoveB: { value: new THREE.Vector3(0, 99, 0) },
        uBacklit: { value: 0.45 }, uHemY: { value: -10.0 }, uSheerFold: { value: 0.0 }, uScatterEdge: { value: 0.08 },
        uFoldAOStr: { value: 0.0 }, uVelvetCore: { value: 0.0 }, uSilkLuster: { value: 0.0 }, uSilkSharp: { value: 0.5 },
        uSilkAniso: { value: 0.0 }, uIsGapSheer: { value: 0.0 }, uMacroBreak: { value: 0.0 }, uPrivacyDiff: { value: 0.0 },
        uSlatTilt: { value: 0.0 }, uSheerGather: { value: 1.0 },
        uSheerOptMode: { value: 0.0 }, uSheerBlurLvl: { value: 0.0 }
      };
      attachHook(mat, lU, false, false, false);
      mat.userData.pbrBaseBacklit = 0.45;
      mat.userData.pbrManaged = true;
      return mat;
    }

    // ─── 절차적 방 환경맵(PMREM) + 물리 조명 5종 (단일 패스 · 태블릿 그림자 1024px) ───
    var pmrem = new THREE.PMREMGenerator(renderer), envRT = null, envKey = '', envRebuilds = 0, lastSyncArgs = null;
    var pbrDragging = false, pmremDirty = false, shadowDirty = false;
    var skyHemi = new THREE.HemisphereLight(0xf6f8fc, 0xede9e1, 0.55); scene.add(skyHemi);
    var shadowRes = 2048;      // 412번: shadowMap.autoUpdate=false라 시점 회전 FPS 부담 0으로 태블릿도 2048px 선명한 그림자
    var sunLight = new THREE.DirectionalLight(0xfff4e2, 2.2);
    sunLight.castShadow = true; sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    sunLight.shadow.camera.near = 0.8; sunLight.shadow.camera.far = 16.0;
    sunLight.shadow.camera.left = -3.4; sunLight.shadow.camera.right = 3.4;
    sunLight.shadow.camera.top = 3.2; sunLight.shadow.camera.bottom = -2.6;
    sunLight.shadow.bias = -0.00035; sunLight.shadow.normalBias = 0.012; sunLight.shadow.radius = IS_TABLET ? 2.6 : 2.8;
    scene.add(sunLight, sunLight.target);
    var winSkyLight = new THREE.DirectionalLight(0xf4f7ff, 0.72); scene.add(winSkyLight, winSkyLight.target);
    var roomBounceLight = new THREE.DirectionalLight(0xf5f1ea, 0.36); scene.add(roomBounceLight, roomBounceLight.target);
    var ceilMainLight = new THREE.DirectionalLight(0xfff1de, 0.0); scene.add(ceilMainLight, ceilMainLight.target);

    function kelvinCol(k) {
      if (k <= 2850) return new THREE.Color(0xffd7ad);
      if (k <= 3500) return new THREE.Color(0xffe2be);
      if (k <= 4500) return new THREE.Color(0xfff1de);
      if (k <= 5300) return new THREE.Color(0xf9f7f2);
      return new THREE.Color(0xf4f7ff);
    }

    function rebuildPMREM(wHex, fHex, isNite, isCloudy, hasCeil, hasCove, kVal, passVal, force) {
      var kBucket = Math.round((kVal || 6500) / 300) * 300, pBucket = Math.round(cl(passVal, 0, 1) * 5) / 5;
      var nextK = [wHex || '#f4efe6', fHex || '#c4a47c', isNite ? 1 : 0, isCloudy ? 1 : 0, hasCeil ? 1 : 0, hasCove ? 1 : 0, kBucket, pBucket].join('|');
      if (nextK === envKey && envRT) return;
      if (pbrDragging && !force) { pmremDirty = true; return; }
      if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
      envKey = nextK; pmremDirty = false; envRebuilds++;

      var es = new THREE.Scene(); es.background = new THREE.Color(isNite ? 0x0b1019 : (isCloudy ? 0xdde5ef : 0xf5f5f3));      // 416번: 낮 환경맵 중립 보정
      var wC = new THREE.Color(wHex || '#f4efe6'), fC = new THREE.Color(fHex || '#c4a47c'), lC = kelvinCol(kVal || 6500);
      var amb = isNite ? (hasCeil ? 0.56 : hasCove ? 0.24 : 0.14) : (0.50 + 0.52 * cl(passVal, 0.15, 1));
      var wM = wC.clone().multiplyScalar(amb), fM = fC.clone().multiplyScalar(amb * 0.85), cM = wC.clone().multiplyScalar(hasCeil ? (isNite ? 0.92 : amb * 1.1) : amb * 0.96);
      if (hasCeil) { wM.lerp(lC, isNite ? 0.42 : 0.16); fM.lerp(lC, isNite ? 0.34 : 0.12); cM.lerp(lC, isNite ? 0.52 : 0.24); }
      var mats = [
        new THREE.MeshBasicMaterial({ color: wM, side: THREE.BackSide }), new THREE.MeshBasicMaterial({ color: wM, side: THREE.BackSide }),
        new THREE.MeshBasicMaterial({ color: cM, side: THREE.BackSide }), new THREE.MeshBasicMaterial({ color: fM, side: THREE.BackSide }),
        new THREE.MeshBasicMaterial({ color: wM, side: THREE.BackSide }), new THREE.MeshBasicMaterial({ color: wM, side: THREE.BackSide })
      ];
      var box = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.2, 6.2), mats); es.add(box);
      var winC = isNite ? new THREE.Color(0x0b1220) : isCloudy ? new THREE.Color(0xeef4fa).multiplyScalar(2.2 * (0.35 + 0.65 * passVal)) : new THREE.Color(0xfbfcfe).multiplyScalar(3.0 * (0.35 + 0.65 * passVal));      // 416번: 낮 창빛 노란 기운 완화
      var winP = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.3), new THREE.MeshBasicMaterial({ color: winC }));
      winP.position.set(0, 0, -2.95); es.add(winP);
      var ex = [];
      if (hasCeil) {
        var cp = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.8), new THREE.MeshBasicMaterial({ color: lC.clone().multiplyScalar(isNite ? 1.35 : 0.88) }));
        cp.rotation.x = Math.PI / 2; cp.position.set(0, 1.56, 0.15); es.add(cp); ex.push(cp);
      }
      if (hasCove) {
        var cvp = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.24), new THREE.MeshBasicMaterial({ color: kelvinCol(Math.min(kVal || 3000, 3000)).multiplyScalar(isNite ? 2.4 : 1.45) }));
        cvp.rotation.x = Math.PI / 2; cvp.position.set(0, 1.54, -2.55); es.add(cvp); ex.push(cvp);
      }
      var nextRT = pmrem.fromScene(es, 0.05);
      if (envRT) envRT.dispose();
      envRT = nextRT; scene.environment = envRT.texture;
      box.geometry.dispose(); mats.forEach(function (m) { m.dispose(); }); winP.geometry.dispose(); winP.material.dispose(); ex.forEach(function (p) { p.geometry.dispose(); p.material.dispose(); });
    }

    function syncLights(p) {
      lastSyncArgs = p;
      var wHex = p.wallHex || '#EEEAE4', fHex = p.floorHex || '#C4A47C', wCol = new THREE.Color(wHex), fCol = new THREE.Color(fHex);
      var kVal = p.kelvin || 6500, lCol = kelvinCol(kVal), hasCeil = p.onv > 0.02, hasCove = p.covev > 0.02, isNite = !!p.isNight;
      var pass = cl(p.pass != null ? p.pass : 0.8, 0.12, 1.0), br = p.brv != null ? p.brv : 1.0;
      var isCloudy = p.wxv >= 1.1;

      if (!isNite) {
        var outK = cl(p.out, 0.15, 1.0), wf = p.wxv <= 1 ? 1 - 0.18 * p.wxv : 0.82 - 0.24 * (p.wxv - 1);
        skyHemi.color.copy(wCol).lerp(new THREE.Color('#f2f6fc'), isCloudy ? 0.50 : 0.44);      // 416번: 낮 실내 노리끼리함 완화
        skyHemi.groundColor.copy(wCol).lerp(new THREE.Color('#ffffff'), 0.50);
        skyHemi.intensity = (0.48 + 0.56 * pass) * outK * wf;
        var sC = p.sunCol || [1, 0.985, 0.955];
        sunLight.color.setRGB(sC[0], sC[1], sC[2], THREE.SRGBColorSpace);
        sunLight.intensity = (isCloudy ? 0.45 : 2.15 * (p.wxSun != null ? p.wxSun : 1.0)) * outK * cl(p.sunMul != null ? p.sunMul : 1.0, 0.0, 1.2);
        winSkyLight.color.set(isCloudy ? '#eef4fb' : '#f5f8ff');
        winSkyLight.intensity = (0.16 + 0.88 * pass) * outK;
        roomBounceLight.color.copy(wCol).lerp(new THREE.Color('#ffffff'), 0.38).lerp(fCol, 0.02);
        roomBounceLight.intensity = (0.28 + 0.44 * pass) * outK;
        sharedU.uBackLightCol.value.set(sC[0] * 1.65 * outK, sC[1] * 1.60 * outK, sC[2] * 1.50 * outK);
      } else {
        var nl = p.nlPow || 0, nlC = p.nlCol || [0.72, 0.82, 1.0], covCol = kelvinCol(Math.min(kVal, 3000));
        skyHemi.color.copy(hasCeil || hasCove ? lCol : new THREE.Color('#28344c'));
        skyHemi.groundColor.copy(hasCeil ? wCol.clone().multiply(lCol).multiplyScalar(0.95) : hasCove ? wCol.clone().lerp(covCol, 0.25).multiplyScalar(0.56) : new THREE.Color('#283244').lerp(wCol, 0.22));
        skyHemi.intensity = Math.max(0.15, p.onv * 0.80 * br + p.covev * 0.28 * br + nl * 0.14);
        sunLight.color.setRGB(nlC[0], nlC[1], nlC[2], THREE.SRGBColorSpace);
        sunLight.intensity = nl > 0.01 ? 0.72 * nl : 0.0;
        winSkyLight.color.setRGB(nlC[0], nlC[1], nlC[2], THREE.SRGBColorSpace);
        winSkyLight.intensity = 0.02 + nl * 0.22;
        roomBounceLight.color.copy(hasCove && !hasCeil ? covCol.clone().lerp(wCol, 0.35) : lCol);
        roomBounceLight.intensity = Math.max(0.08, p.onv * 0.46 * br + p.covev * 0.26 * br + nl * 0.08);
        sharedU.uBackLightCol.value.set(0.05 + nlC[0] * nl * 0.45, 0.06 + nlC[1] * nl * 0.45, 0.09 + nlC[2] * nl * 0.45);
      }

      ceilMainLight.color.copy(lCol);
      ceilMainLight.intensity = p.onv * br * (isNite ? 1.38 : 0.62);
      var cCol = kelvinCol(Math.min(kVal, 3000)), cPow = p.covev * br * (isNite ? 1.15 : 0.52);
      sharedU.uCoveLightCol.value.set(cCol.r * cPow, cCol.g * cPow, cCol.b * cPow);

      var W = p.W || 4.2, D = p.D || 3.6, H = p.H || 2.4, sd = p.sunDir;
      var wn = p.winNormal || new THREE.Vector3(0, 0, 1);
      if (sd && sd.lengthSq() > 0.001) {
        sunLight.position.set(0, H * 0.4, 0).addScaledVector(sd, -9.0);
        sunLight.target.position.set(0, H * 0.35, 0);
        sunLight.target.updateMatrixWorld();
      }
      var scMax = Math.max(W, D) * 0.62 + 1.0;
      if (Math.abs(sunLight.shadow.camera.right - scMax) > 0.05) {
        sunLight.shadow.camera.left = -scMax; sunLight.shadow.camera.right = scMax;
        sunLight.shadow.camera.top = scMax; sunLight.shadow.camera.bottom = -scMax;
        sunLight.shadow.camera.updateProjectionMatrix();
      }
      winSkyLight.position.set(-wn.x * (W * 0.5 + 0.5), H * 0.62, -wn.z * (D * 0.5 + 0.5));
      winSkyLight.target.position.set(wn.x * 1.5, H * 0.38, wn.z * 1.5); winSkyLight.target.updateMatrixWorld();
      roomBounceLight.position.set(wn.x * (W * 0.24), 0.25, wn.z * (D * 0.24));
      roomBounceLight.target.position.set(-wn.x * (W * 0.20), H * 0.95, -wn.z * (D * 0.20)); roomBounceLight.target.updateMatrixWorld();
      ceilMainLight.position.set(0, H + 1.85, 0.8); ceilMainLight.target.position.set(-wn.x * 0.4, 0.55, -wn.z * 0.4); ceilMainLight.target.updateMatrixWorld();

      renderer.toneMappingExposure = p.quick ? 1.02 : (isNite ? 1.06 : 1.01);
      rebuildPMREM(wHex, fHex, isNite, isCloudy, hasCeil, hasCove, kVal, pass, !!p.forceEnv);
    }

    function setDragging(flag) {
      pbrDragging = !!flag;
      if (!pbrDragging) {
        if (pmremDirty) { envKey = ''; if (lastSyncArgs) syncLights(Object.assign({}, lastSyncArgs, { forceEnv: true })); }
        if (shadowDirty || pmremDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; pmremDirty = false; if (typeof invalidate === 'function') invalidate(); }
      }
    }

    function markShadowDirty() { shadowDirty = true; if (!pbrDragging) renderer.shadowMap.needsUpdate = true; }

    // 418번: 속지 뒤 장면(3D 샷시·난간·창밖·벽) 오프스크린 캡처 + 저해상도 2단계 가우시안 분리 블러
    var shOpt = { bgRT: null, tmpRT: null, medRT: null, wideRT: null, bScene: null, bCam: null, bMat: null, bGeo: null, bgW: 0, bgH: 0, blW: 0, blH: 0, active: false, maxLvl: 0, dbSize: new THREE.Vector2(), clr: new THREE.Color() };
    function ensureSheerOpt(dbW, dbH) {
      var bgW = Math.min(720, Math.max(256, Math.round(dbW * 0.5))), bgH = Math.min(480, Math.max(160, Math.round(dbH * 0.5)));
      var blW = Math.max(128, Math.round(bgW * 0.5)), blH = Math.max(80, Math.round(bgH * 0.5));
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
            '  vec4 s = texture2D(uTex, vUv) * 0.22702703;',
            '  s += (texture2D(uTex, clamp(vUv + uDir * 1.0, 0.002, 0.998)) + texture2D(uTex, clamp(vUv - uDir * 1.0, 0.002, 0.998))) * 0.19459459;',
            '  s += (texture2D(uTex, clamp(vUv + uDir * 2.0, 0.002, 0.998)) + texture2D(uTex, clamp(vUv - uDir * 2.0, 0.002, 0.998))) * 0.12162162;',
            '  s += (texture2D(uTex, clamp(vUv + uDir * 3.0, 0.002, 0.998)) + texture2D(uTex, clamp(vUv - uDir * 3.0, 0.002, 0.998))) * 0.05405405;',
            '  s += (texture2D(uTex, clamp(vUv + uDir * 4.0, 0.002, 0.998)) + texture2D(uTex, clamp(vUv - uDir * 4.0, 0.002, 0.998))) * 0.01621622;',
            '  gl_FragColor = vec4(s.rgb, 1.0);',
            '}'
          ].join('\n'),
          depthTest: false, depthWrite: false, toneMapped: false
        });
        shOpt.bScene.add(new THREE.Mesh(shOpt.bGeo, shOpt.bMat));
      }
      if (!shOpt.bgRT || shOpt.bgW !== bgW || shOpt.bgH !== bgH) {
        if (shOpt.bgRT) shOpt.bgRT.dispose();
        shOpt.bgRT = new THREE.WebGLRenderTarget(bgW, bgH, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: true, stencilBuffer: true });
        shOpt.bgW = bgW; shOpt.bgH = bgH;
      }
      if (!shOpt.medRT || shOpt.blW !== blW || shOpt.blH !== blH) {
        ['tmpRT', 'medRT', 'wideRT'].forEach(function (k) {
          if (shOpt[k]) shOpt[k].dispose();
          shOpt[k] = new THREE.WebGLRenderTarget(blW, blH, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false });
        });
        shOpt.blW = blW; shOpt.blH = blH;
      }
    }
    function blurStep(srcTex, dstRT, dx, dy) {
      shOpt.bMat.uniforms.uTex.value = srcTex;
      shOpt.bMat.uniforms.uDir.value.set(dx / shOpt.blW, dy / shOpt.blH);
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
      var dbW = Math.max(1, shOpt.dbSize.x), dbH = Math.max(1, shOpt.dbSize.y);
      ensureSheerOpt(dbW, dbH);
      var hidden = [], prevSm = renderer.shadowMap.needsUpdate, prevAC = renderer.autoClear, prevA = renderer.getClearAlpha();
      renderer.getClearColor(shOpt.clr);
      function hideTmp(obj) { if (obj && obj.visible) { obj.visible = false; hidden.push(obj); } }
      for (k in poolObj) {
        o = poolObj[k];
        if (!o) continue;
        if (o.kind === 'set') { hideTmp(o.sh); hideTmp(o.shH); if (o.l) hideTmp(o.l.m); if (o.r) hideTmp(o.r.m); }
        else if (o.kind === 'glass' && o.mb && o.mb.visible) { o.mb.visible = false; }      // 광학 속지 활성 시 옛 2D 흐린 유리 비활성
      }
      hideTmp(ctx.furRoot); hideTmp(ctx.hemDim);
      renderer.shadowMap.needsUpdate = false;
      ctx.GLSU.uGlBgLin.value = 1.0;
      sharedU.uBgSharp.value = sharedU.uBgMed.value = sharedU.uBgWide.value = null;      // 418번 보완: 비침 롤스크린(sheerGap)이 찍는 중인 bgRT를 다시 읽는 오류 막기
      ctx.cam.layers.set(0);
      renderer.autoClear = true;
      renderer.setRenderTarget(shOpt.bgRT);
      renderer.clear(true, true, true);
      renderer.render(ctx.scene, ctx.cam);
      ctx.GLSU.uGlBgLin.value = 0.0;
      for (var hi = 0; hi < hidden.length; hi++) hidden[hi].visible = true;
      blurStep(shOpt.bgRT.texture, shOpt.tmpRT, 1.35, 0);
      blurStep(shOpt.tmpRT.texture, shOpt.medRT, 0, 1.35);
      blurStep(shOpt.medRT.texture, shOpt.tmpRT, 2.8, 0);
      blurStep(shOpt.tmpRT.texture, shOpt.wideRT, 0, 2.8);
      if (maxLvl >= 1.5) {
        blurStep(shOpt.wideRT.texture, shOpt.tmpRT, 4.6, 0);
        blurStep(shOpt.tmpRT.texture, shOpt.wideRT, 0, 4.6);
      }
      renderer.setRenderTarget(null);
      renderer.setClearColor(shOpt.clr, prevA);
      renderer.autoClear = prevAC;
      renderer.shadowMap.needsUpdate = prevSm;
      sharedU.uBgSharp.value = shOpt.bgRT.texture;
      sharedU.uBgMed.value = shOpt.medRT.texture;
      sharedU.uBgWide.value = shOpt.wideRT.texture;
      sharedU.uSheerInvRes.value.set(1 / dbW, 1 / dbH);
      sharedU.uSheerOptOn.value = 1.0;
      shOpt.active = true; shOpt.maxLvl = maxLvl;
    }

    function disposeAll() {
      tileCache.forEach(function (e) { e.colorMap.dispose(); e.normalMap.dispose(); e.roughnessMap.dispose(); }); tileCache.clear();
      wallCache.forEach(function (e) { e.map.dispose(); e.normalMap.dispose(); }); wallCache.clear();
      if (tapeCache) { tapeCache.map.dispose(); tapeCache.normalMap.dispose(); tapeCache = null; }
      if (envRT) { envRT.dispose(); envRT = null; envKey = ''; scene.environment = null; }
      if (pmrem) { pmrem.dispose(); pmrem = null; }
      ['bgRT', 'tmpRT', 'medRT', 'wideRT'].forEach(function (k) { if (shOpt[k]) { shOpt[k].dispose(); shOpt[k] = null; } });
      if (shOpt.bGeo) { shOpt.bGeo.dispose(); shOpt.bGeo = null; }
      if (shOpt.bMat) { shOpt.bMat.dispose(); shOpt.bMat = null; }
      shOpt.bgW = shOpt.bgH = shOpt.blW = shOpt.blH = 0; shOpt.active = false; sharedU.uSheerOptOn.value = 0.0;
      pbrDragging = false; pmremDirty = false; shadowDirty = false; lastSyncArgs = null;
    }

    return {
      IS_TABLET: IS_TABLET, resolveOptics: resolveOptics, normalizeRecipe: normalizeRecipe, recipeFromLayer: recipeFromLayer,
      getTiles: getTiles, getWallpaperPBR: getWallpaperPBR, getTapeTex: getTapeTex, createMat: createMat, createCombiSheerBandMat: createCombiSheerBandMat,
      syncLights: syncLights, setDragging: setDragging, markShadowDirty: markShadowDirty, renderSheerBackdrop: renderSheerBackdrop, disposeAll: disposeAll,
      stats: function () { return { tablet: IS_TABLET, dpr: renderer.getPixelRatio(), shadowRes: shadowRes, tiles: tileCache.size, walls: wallCache.size, envRebuilds: envRebuilds, dragging: pbrDragging, sheerOpt: shOpt.active, sheerBlurLvl: shOpt.maxLvl, sheerBg: [shOpt.bgW, shOpt.bgH] }; }
    };
  })();
  // 258번: 앱에서 받은 것 — HOST 공간 이름 · LAYER 겹마다 고른 원단 { name, hex, density, blindKind, band } · FIXED 품목이 있어 구성을 여기서 바꾸지 않음 · BKFIX 블라인드 종류를 원단이 정함
  var HOST = { name: '' }, LAYER = { drape: null, sheer: null, blind: null }, FIXED = false, BKFIX = false;
  var ALIVE = false, SESSION = 0, SIG = '', MSIG = null, SEED = null, ONFIN = null, DELTA = {};
  var CURI = null;      // 266번: 앱 품목의 커튼 크기 { w, h (m), need: 선택에서 품목 크기로 맞출지, hand: 커튼 크기를 손으로 바꿨는지 }
  var GUEST = null, QUICK = false, QLT = false, FIN = null;      // 260·397번: GUEST 손님용 · QUICK 멈춘 그림 · QLT 멈춘 그림에 빛 조건(밤 비교 등) 적용
  // ───── 293번: 빛 둘 — 바깥 빛은 뒤에서(창 쪽에서) 비춰 창 모양으로 천을 밝히고, 커튼을 지나 방에 든 만큼 방 안을 밝힌다. 방 조명은 앞에서 비춰 방 전체의 색을 기울인다. 아래 값은 모두 시안 값 ─────
  // LT.tg: 막대가 가리키는 바깥 빛(0 밤 → 0.5 흐린 날 → 1 맑은 날) · out: 지금 그려진 값(tg로 부드럽게 따라간다) · out0: 처음 자리(창 방향으로)
  // on: 방 조명(손으로 누른 값) · onv: 지금 켜진 정도 · k: 빛 색 칸 · kv: 지금 그려진 칸 · pt: 창으로 든 빛이 커튼을 지나 방에 닿는 몫(0 ~ 1) · pv: 지금 그려진 몫 · touched: 조명을 손으로 켜고 껐는지
  var LT = { out: 1, tg: 1, out0: 1, on: false, onv: 0, cove: false, covev: 0 /* 389번: 커튼박스 간접등 별도 스위치 */, k: 5, kv: 5, br: 1, brv: 1, km: 'k' /* 391번: 밝기 25~130% 및 막대 모드('k' 색온도 · 'b' 밝기) */, pt: null, pv: 1, wx: 0, wxv: 0, mo: null, mov: null, hr: null, hrv: null, dayHr: null, flow: null /* 390번: 달·시간·날씨3단계·부드러운 흐름 */, touched: false, dirty: false, raf: 0, t: 0, sig: '', snap: false }, NIGHT = 0.04, LTH = null, LTN_HR = 21, LTBR_MIN = 0.25, LTBR_MAX = 1.3;
  var LTBH = ['#EFA954', '#EDBC76', '#E8CE9E', '#E3D5B8', '#C4CEDB', '#9DBEEF'];      // 391번: 배터리 채움 전용 색(5000~6500K 연한 색에서도 게이지 경계가 뚜렷하게)
  function ltBrP(v) { return (clamp(v, LTBR_MIN, LTBR_MAX) - LTBR_MIN) / (LTBR_MAX - LTBR_MIN); }      // 391번: 밝기(0.25~1.30) → 막대 위치(0~1)
  function ltBrV(p) { return Math.round(clamp(LTBR_MIN + clamp(p, 0, 1) * (LTBR_MAX - LTBR_MIN), LTBR_MIN, LTBR_MAX) * 100) / 100; }
  function ltBrCol(v, hex) {      // 391번: 밝기 모드 손잡이 점 색(어둠 ↔ 현재 조명 색 ↔ 환한 백색)
    var c = hex2rgb(hex), p = ltBrP(v), r, g, b;
    if (p <= 0.7143) { var t = p / 0.7143; r = 67 + (c[0] - 67) * t; g = 63 + (c[1] - 63) * t; b = 58 + (c[2] - 58) * t; }
    else { var u = (p - 0.7143) / 0.2857; r = c[0] + (255 - c[0]) * u; g = c[1] + (255 - c[1]) * u; b = c[2] + (255 - c[2]) * u; }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }
  var LTK = [2700, 3000, 4000, 5000, 5700, 6500];      // 천장 방등 — 실제 제품 값 여섯(전구색 2700 · 3000 / 주백색 4000 / 5000 / 주광색 5700 · 6500). 처음은 6500
  var LTC = [[1, 0.925, 0.8], [1, 0.94, 0.83], [1, 0.97, 0.915], [0.99, 0.98, 0.955], [0.98, 0.983, 0.985], [0.97, 0.985, 1]];      // 방 그림에 곱하는 색 — 3000 · 4000 · 6500은 19판의 전구색 · 주백색 · 주광색 그대로, 나머지는 그 사이
  var LTCH = ['#F6C98A', '#F4D2A0', '#F7E6CB', '#F7F0E2', '#F2F4F5', '#E4EDFB'];      // 빛 색 칸의 색
  var LTST = [0.93, 0.85, 0.75, 0.5];      // 300번: 속커튼 비침 넷(많이 비침 → 중지)마다 천을 지나 방에 드는 빛의 양 — 바깥이 보이는 정도(비침)와 따로 센다. 쉬폰은 바깥을 가려도 빛을 거의 먹지 않고 퍼뜨린다. 중지는 닫았을 때 방이 생활 암막(밝은 색)을 닫았을 때와 비슷하게(11-29 사장님). 시안 값
  var LTSG = [0.9, 0.88, 0.85, 0.8];      // 300번: 바깥이 밝을 때 속커튼 천이 빛나는 정도 — 촘촘해도 줄지 않는다(11-29 사장님: 쉬폰은 닫아 두면 집이 어두워지기보다 천이 밝게 빛나 보인다). 시안 값
  var LTKN = 0.85;      // 300번: 눈이 밝기에 익숙해지는 몫 — 커튼을 다 걷었을 때 드는 빛의 이만큼이 들면 방은 그대로 밝아 보인다. 시안 값
  // 겉커튼이 빛을 가리는 정도(암막률) — [밝은 색(밝기 85)일 때, 짙은 색(밝기 30)일 때]. 같은 원단도 색이 밝으면 덜 가리고 짙으면 더 가린다(11-28 사장님: 생활 암막은 밝은 색 50 ~ 60 · 차콜 · 카키 · 잉크블랙처럼 아주 짙은 색 80 ~ 90). 그 사이는 색의 밝기(L)대로. 완전 암막은 색과 상관없이 다 가린다
  var LTD = { none: [0.3, 0.55], mid: [0.42, 0.72], life: [0.55, 0.88], full: [1, 1] };      // 빛이 들어옴 · 반쯤 가림 · 생활 암막 · 완전 암막 — 생활 암막만 사장님 말, 나머지 둘은 그보다 덜 가리게 잡은 시안 값
  function ltRate(k, hex) { var q = LTD[k] || LTD.mid, L = hex ? lab(hex).L : 60, f = clamp((85 - L) / 55, 0, 1); return q[0] + (q[1] - q[0]) * f; }
  var LTB = { roll: 0.22, solid: 0.12, sheer: 0.6 };      // 블라인드 — 롤 · 콤비의 막힌 띠(솔리드) · 콤비의 비치는 띠(쉬어). 암막 원단은 0. 우드 · 알루미늄은 날개 색 그대로(틈으로 드는 빛만)
  var LTG = 0.9;      // 천이 빛나는 세기 — '과하다 · 약하다'는 이 값 하나로
  var LTLEAK = 0.02;      // 커튼 옆 · 위로 새는 빛 — 완전 암막을 다 쳐도 이만큼은 든다
  var LTDARK = [0.44, 0.46, 0.52];      // 빛이 하나도 없을 때의 방(색은 읽히게 — 완전히 검게 하지 않는다)
  var LTNITE = [0.13, 0.14, 0.19];      // 362번: 밤(바깥 빛 0)에 불을 다 끈 방 — 천장 등이 생겨 훨씬 어둡게(사장님 12-03 '불 켰을 때 확 느껴지게'). 흐린 날 눈금(0.5)부터는 LTDARK 그대로(낮은 전과 같음). WebGL2가 아니면(등을 못 그림) 옛 LTDARK
  function ltDark() { var t = sm(NIGHT, 0.5, LT.out); return [0, 1, 2].map(function (i) { return LTNITE[i] + (LTDARK[i] - LTNITE[i]) * t; }); }
  function sm(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rgb01(h) { return hex2rgb(h).map(function (v) { return v / 255; }); }
  function wxOutF(w) { w = clamp(w, 0, 2); return w <= 1 ? 1 - 0.22 * w : 0.78 - 0.28 * (w - 1); }      // 390번: 날씨 바깥 밝기 배수(0 맑음 1.00 · 1 구름 조금 0.78 · 2 흐림 0.50)
  function wxInF(w) { w = clamp(w, 0, 2); return w <= 1 ? 1 - 0.16 * w : 0.84 - 0.22 * (w - 1); }      // 393번: 날씨별 실내 자연광 배수(0 맑음 1.00 · 1 구름 0.84 · 2 흐림 0.62)
  function wxSunF(w) { w = clamp(w, 0, 2); return w <= 1 ? 1 - 0.56 * w : 0.44 * (2 - w); }      // 390번 · 393번: 날씨 직사광선 배수(0 맑음 1.00 · 1 구름 조금 0.44 · 2 흐림 0.00)
  function skyDayK(el) { return sm(-6, 10, el); }      // 390번: 서울 태양 고도(°) → 자연 하늘 밝기(−6° 밤 0 → 0° 어스름 0.32 → +10° 완전 낮 1)
  function isNightAt(m, h) { return skyDayK(sunSkyAt(m, h)[1]) <= NIGHT; }      // 390번: 밤 판정 단일화(날씨가 흐려도 낮이 밤으로 뒤집히지 않음)
  function isNightNow() { return isNightAt(moNow(), tmNow()); }
  function ltOutAt(m, h, w) { return skyDayK(sunSkyAt(m, h)[1]) * wxOutF(w); }      // 390번: 달 · 시간 · 날씨 → 바깥 밝기(0 ~ 1)
  function ltSun() { var e = sunSky()[1]; return skyDayK(e) <= NIGHT ? 0 : sm(0, 8, e) * wxSunF(LT.wxv); }      // 390번: 해가 곧바로 드는 정도 — 해 높이 + 날씨 3단계
  function ltBack() { return LT.out <= 0.01 ? 0 : Math.pow(LT.out, 0.8); }      // 뒤에서 비추는 세기
  function ltSunCol() { var k = ltSun(), e = sunSky()[1], tw = (1 - sm(3, 14, e)) * k; return [0.96 + 0.04 * k, 0.97 + 0.02 * k - 0.04 * tw, 0.99 - 0.025 * k - 0.10 * tw]; }      // 390·416번: 맑은 한낮은 중립 자연광 · 낮은 해에만 노을 기운
  function ltIn() { var sd = skyDayK(sunSky()[1]); return sm(0, 0.45, sd) * wxInF(LT.wxv) * Math.pow(clamp(LT.pv / LTKN, 0, 1), 0.5); }      // 300번 · 393번: 태양 고도 낮 기운 × 날씨 실내 배수(맑음 1.00 · 구름 0.84 · 흐림 0.62) × 커튼 투과
  function ltLampCol() { var i = clamp(Math.floor(LT.kv), 0, 4), f = clamp(LT.kv - i, 0, 1); return [0, 1, 2].map(function (j) { return LTC[i][j] + (LTC[i + 1][j] - LTC[i][j]) * f; }); }
  function ltMul() {      // 방 그림에 곱하는 색 — 조명을 끄면 방에 든 바깥 빛만큼만 밝고(없으면 어둑하고 푸르스름), 켜면 등 색으로 기운다(바깥 빛이 많이 들수록 덜)
    var d = ltIn() * glowDim(), Lc = ltLampCol(), wl = 0.6, br = LT.brv, w = LT.onv * br, wc = LT.covev * br;      // #196 · 389번 · 391번: 메인등 · 커튼박스 간접등에 밝기(brv) 함께 적용
    var cool = sm(0, 2, LT.wxv) * sm(0.08, 0.5, d), dc = [1 - 0.045 * cool, 1 - 0.015 * cool, 1 + 0.025 * cool];      // 393번: 흐린 날 실내 자연광은 미세하게 서늘한 확산광 톤
    if (LMP.ok) { var dk = ltDark(), f = Math.min(0.42 * Math.max(1, br), LMCF[lmCf()].fill * w + LMCOVE_FILL * wc) * (1 - 0.75 * d); return [0, 1, 2].map(function (i) { return Math.min(1, (dk[i] + (1 - dk[i]) * d) * dc[i] + f * Lc[i]); }); }      // 362번 · 389번 · 391번 · 393번
    var wt = clamp(LT.onv * Math.min(1, br) + LT.covev * 0.45 * Math.min(1, br), 0, 1), wlb = wl * br;
    return [0, 1, 2].map(function (i) { var off = (LTDARK[i] + (1 - LTDARK[i]) * d) * dc[i], onc = (d * dc[i] + wlb * Lc[i]) / (d + wlb); return off + (onc - off) * wt; });
  }
  function ltOnW() { var sd = LT.flow ? skyDayK(sunSky()[1]) : skyDayK(sunSkyAt(moNow(), tmNow())[1]); return LT.touched ? (LT.on ? 1 : 0) : 1 - sm(NIGHT, 0.34, sd); }      // 390번 · 393번: 태양 고도 기준으로 해 질 녘 방등 자동 점등(흐린 낮 오점등 방지)
  function ltIsOn() { return ltOnW() > 0.5; }
  function ltGlass() { var sd = skyDayK(sunSky()[1]), wxB = LT.wxv <= 1 ? 1 - 0.11 * LT.wxv : 0.89 - 0.15 * (LT.wxv - 1), v = (0.17 + 0.83 * sm(0, 0.65, sd)) * (1 - (1 - wxB) * sm(0.05, 0.4, sd)), d = ltSun(), e = sunSky()[1], tw = sm(-4, 2, e) * (1 - sm(4, 16, e)) * wxSunF(LT.wxv), wc = clamp(LT.wxv / 2, 0, 1) * sm(0.1, 0.5, sd); return [Math.min(1, v * (0.95 + 0.05 * d + 0.05 * tw - 0.04 * wc)), Math.min(1, v * (0.97 + 0.03 * d - 0.02 * tw - 0.01 * wc)), Math.min(1, v * (1 - 0.1 * tw + 0.03 * wc))]; }      // 390번 · 393번: 창밖 밝기(맑음 1.00 · 구름 0.89 · 흐림 0.74) + 노을 + 흐린 날 톤
  function ltAlpha(a) { return a + Math.max(0, 0.92 - a) * (1 - sm(0, 0.5, LT.out)); }      // 바깥이 어두워질수록 속커튼이 더 막아 보인다(밤 = 예전 값 0.92)
  function ltDefHr() { return SUNT0[(A.dir && A.dir[0]) || '남'] || 16; }      // 390번: 창 향별 대표 낮 시간(동향 오전 9시 · 나머지 오후 4시)
  function ltDayHr() { var h = LT.dayHr != null ? LT.dayHr : ltDefHr(); return isNightAt(moNow(), h) ? ltDefHr() : h; }      // 390번: 밤에서 낮으로 돌아올 시간(직전 낮 시간 기억 · 해당 달에 밤이면 대표 낮 시간)
  function ltReset(o) {
    LT.on = false; LT.k = LT.kv = 5; LT.br = LT.brv = 1; LT.km = 'k'; LT.touched = false; LT.pt = null; LT.pv = 1; LT.sig = ''; LT.dirty = !!o; LT.flow = null; LT.dayHr = null;
    if (o && o.k != null) LT.k = LT.kv = clamp(Math.round(+o.k), 0, 5);
    if (o && o.br != null && o.br !== '' && isFinite(o.br)) LT.br = LT.brv = clamp(Math.round(+o.br * 100) / 100, LTBR_MIN, LTBR_MAX);
    if (o && o.on != null) { LT.on = !!o.on; LT.touched = true; }
    LT.mo = o && o.mo != null && isFinite(o.mo) ? clamp(Math.round(+o.mo), 1, 12) : null;
    LT.hr = o && o.hr != null && isFinite(o.hr) ? clamp(Math.round(+o.hr * 2) / 2, 0, 23.5) : null;
    LT.wx = o && o.wx != null && isFinite(o.wx) ? clamp(Math.round(+o.wx), 0, 2) : 0;      // 390번: 날씨 3단계(0 맑음 · 1 구름 조금 · 2 흐림)
    if (o && o.wx == null && o.out != null && isFinite(o.out)) {      // 390번: 390번 이전 저장(out만 있음) 호환 — 옛 동·서·북향 기본값 오분류 방지를 위해 보수적으로 매핑
      var ov = clamp(+o.out, 0, 1);
      if (ov <= NIGHT) LT.hr = LTN_HR;
      else if (ov <= 0.52) LT.wx = 2;
    }
    LT.wxv = LT.wx; LT.mov = moNow(); LT.hrv = tmNow();
    if (!isNightAt(LT.mov, LT.hrv)) LT.dayHr = LT.hrv;
    LT.out0 = LT.out = LT.tg = ltOutAt(LT.mov, LT.hrv, LT.wxv);
    if (NLP) nlOpen(false); if (TMP) tmOpen(false);
    LT.cf = o && o.cf != null && isFinite(o.cf) ? clamp(Math.round(+o.cf), 0, 4) : null; if (LMP.open) lmOpen(false);      // 389번: 조명 구성 5종(0 ~ 4) — 고른 적 없으면 null(거실 1 · 나머지 0)
    LT.cove = (LMP.ok || QLT) && !!(o && o.cove); LT.covev = LT.cove ? 1 : 0;      // 389·397번: 커튼박스 간접등 별도 스위치(WebGL2 및 밤 비교 멈춘 그림)
    LT.onv = ltOnW(); S.night = isNightNow();
  }
  function ltFollow() {
    if (LT.dirty || LT.flow) return;
    var h = ltDefHr(), m = moNow(), d = ltOutAt(m, h, LT.wx);
    if (LT.hrv === h && Math.abs(LT.out0 - d) < 0.0005) return;
    LT.out0 = d;
    if (!S.night) { LT.mov = m; LT.hrv = h; LT.dayHr = h; LT.out = LT.tg = d; LT.sig = ''; ltPaint(); }
  }
  var LT_SYNCING = false;
  function ltSync() {
    if (LT_SYNCING) return;
    ltFollow();
    if (!LT.flow && S.night !== isNightNow()) {
      LT_SYNCING = true;
      try { tmGoTo(moNow(), S.night ? LTN_HR : ltDayHr(), true, true, true); } finally { LT_SYNCING = false; }
    }
  }
  function ltWxNext() { LT.wx = (LT.wx + 1) % 3; LT.dirty = true; LT.tg = ltOutAt(moNow(), tmNow(), LT.wx); LT.sig = ''; ltPaint(); ltGo(); }      // 390번: 날씨 3단계 순환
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
  // 움직임 — 값이 뚝뚝 바뀌지 않고 미끄러지듯 따라간다(날씨 0.24초 · 조명 0.15초 · 커튼 빛 0.055초 · 시간 흐름 2.4~5.2초). 움직임 줄이기 · 멈춘 그림은 바로
  function ltGo() { if (QUICK || CALM) ltSnap(); else ltKick(); }
  function ltSnap() { LT.snap = true; LT.flow = null; LT.mov = moNow(); LT.hrv = tmNow(); LT.wxv = LT.wx; LT.out = LT.tg = ltOutAt(LT.mov, LT.hrv, LT.wxv); LT.kv = LT.k; LT.brv = LT.br; LT.onv = ltOnW(); LT.covev = LT.cove ? 1 : 0; SUN.mv = false; render(false); LT.snap = false; }
  function ltKick() { if (LT.raf || !ALIVE) return; LT.t = performance.now(); LT.raf = requestAnimationFrame(ltTick); }
  function ltEase(v, to, a) { return Math.abs(to - v) < 0.0015 ? to : v + (to - v) * a; }
  function ltTick(now) {
    LT.raf = 0; if (!ALIVE) return;
    var dt = clamp(now - LT.t, 1, 64), o0 = LT.out, w0 = LT.wxv, pt = LT.pt == null ? LT.pv : LT.pt, covT = LT.cove ? 1 : 0; LT.t = now;
    var b = 1 - Math.exp(-dt / 150), bp = 1 - Math.exp(-dt / 55), bw = 1 - Math.exp(-dt / 240);
    var flDone = false, flowing = !!LT.flow;
    if (LT.flow) {
      if (LT.flow.t0 == null) LT.flow.t0 = now;
      var u = clamp((now - LT.flow.t0) / LT.flow.dur, 0, 1), q = tmFlowEval(LT.flow, u);
      LT.mov = q.m; LT.hrv = q.h; LT.wxv = ltEase(LT.wxv, LT.wx, bw);
      LT.out = ltOutAt(LT.mov, LT.hrv, LT.wxv);
      if (u >= 1) { LT.flow = null; LT.mov = moNow(); LT.hrv = tmNow(); LT.out = LT.tg = ltOutAt(LT.mov, LT.hrv, LT.wxv); flDone = true; }
    } else {
      LT.wxv = ltEase(LT.wxv, LT.wx, bw);
      LT.tg = ltOutAt(moNow(), tmNow(), LT.wx);
      LT.out = ltEase(LT.out, LT.tg, 1 - Math.exp(-dt / 150));
    }
    var onT = ltOnW(), bon = 1 - Math.exp(-dt / 260);
    LT.kv = ltEase(LT.kv, LT.k, b); LT.brv = ltEase(LT.brv, LT.br, b); LT.onv = flowing ? ltEase(LT.onv, onT, bon) : onT; LT.covev = covT; LT.pv = ltEase(LT.pv, pt, bp);      // 416번: 수동 스위치는 즉시 점등·소등, 시간 흐름 자동 점등만 부드럽게
    if (flowing && !flDone) {
      // 393번(갤럭시 탭 S10 울트라 기준): 흐르는 동안 매 프레임 촘촘하게 3D 해 지도 · 창밖 · 빛 갱신(60fps · 콤비 블라인드만 16ms 재빌드)
      SUN.mv = false; paintSheer();
      if (kindNow() === 'blind' && BK[bkNow()] && BK[bkNow()].band && now - (LT.flow.lastB || 0) >= 16) { LT.flow.lastB = now; blindsGeo(); }
      else ltAll();
      if (!SUN.ok) patchSet();
      tmLabelOnly();
    } else if (flDone) {
      SUN.mv = false; if (kindNow() === 'blind') blindsGeo(); LT.sig = ''; render(false);
    } else if (LT.out !== o0 || LT.wxv !== w0) {
      render(false);
    } else {
      ltAll();
    }
    if (LT.flow || LT.out !== LT.tg || LT.wxv !== LT.wx || LT.kv !== LT.k || LT.brv !== LT.br || LT.onv !== ltOnW() || LT.covev !== covT || (LT.pt != null && LT.pv !== LT.pt)) ltKick();
  }
  function lvOf(gi) { return lvNow(); }      // 속커튼 비침 단계(벌마다 따로 두게 되면 여기서)
  function ltDT(gi) { var k = (LAYER.drape && LAYER.drape.blackout) || 'mid'; return 1 - ltRate(k, LAYER.drape && LAYER.drape.hex); }      // 천을 지나는 빛 = 1 − 암막률
  function ltWins(wall) { var l = []; WINS.forEach(function (w) { if (w.wall === wall) l.push([w.x - w.w / 2, w.x + w.w / 2, w.sill, w.sill + (w.top - w.sill) * GLS.k, sashN(w)]); }); return l; }
  // 393번: 창으로 든 빛이 커튼(블라인드)을 지나 방에 닿는 몫 — 커튼 경계점 기준 연속 구간 적분(24칸 계단 끊김 제거)
  // 300번: 방 밝기는 '같은 커튼을 다 걷었을 때'에 견준다 — 다 걷으면 늘 1(걷어 모인 천이 유리 가장자리를 조금 덮어도 방은 그대로 밝다). 블라인드는 지금 그대로
  function ltPassT(k) {
    if (!k) return 1;
    if (k === 'blind') return ltPassB();      // 294번: 색에 따른 빛 가림 · 날개 각도 · 둘레로 새는 빛
    var o = C.open, so = C.sopen, p = ltPassC(k), q;
    C.open = 1; C.sopen = 1;
    try { q = ltPassC(k); } finally { C.open = o; C.sopen = so; }
    return q > 0.001 ? clamp(p / q, 0, 1) : p;
  }
  function ltPassC(k) {      // 300번 · 393번: 커튼 경계점 기준 연속 구간 적분 — 커튼을 1 mm만 움직여도 방 밝기가 계단 없이 매끄럽게 변함
    var tot = 0, sum = 0, lk = 0;
    var hasS = k === 'double' || k === 'sheer', hasD = k === 'double' || k === 'drape';
    groups().forEach(function (gr, gi) {
      var c = CB(gr), vw = Math.min(c.cw, wlen(gr.wall) - 0.006), x0 = c.cx - vw / 2, x1 = c.cx + vw / 2, one = c.one, od = c.openDir;
      var sd = Math.min(c.sdw, one ? vw : vw / 2), dw = Math.min(c.dw, one ? vw : vw / 2), part = C.sopen > 0.001;
      var spanRef = one ? vw : vw / 2;
      var Ts = Math.pow(LTST[lvOf(gi)], Math.min(3, spanRef / Math.max(0.01, sd))), Td = Math.pow(ltDT(gi), Math.min(3, spanRef / Math.max(0.01, dw)));      // 걷혀서 모이면 천이 겹쳐 덜 지난다
      var cuts = [x0, x1];
      if (one) {      // 396번: 한 장 커튼(왼쪽 · 오른쪽 모으기) 경계점
        if (hasS && part) cuts.push(od === 'left' ? x0 + sd : x1 - sd);
        if (hasD) cuts.push(od === 'left' ? x0 + dw : x1 - dw);
      } else {
        if (hasS && part) cuts.push(x0 + sd, x1 - sd);
        if (hasD) cuts.push(x0 + dw, x1 - dw);
      }
      gr.js.forEach(function (j) {
        var w = WINS[j], a = w.x - w.w / 2, b = w.x + w.w / 2, area = w.w * (w.top - w.sill), pts = [a, b], i, q = 0;
        for (i = 0; i < cuts.length; i++) if (cuts[i] > a && cuts[i] < b) pts.push(cuts[i]);
        pts.sort(function (u, v) { return u - v; });
        for (i = 0; i < pts.length - 1; i++) {
          var len = pts[i + 1] - pts[i]; if (len <= 1e-6) continue;
          var xm = (pts[i] + pts[i + 1]) * 0.5, p = 1;
          var inS = one ? (od === 'left' ? xm < x0 + sd : xm > x1 - sd) : (xm < x0 + sd || xm > x1 - sd);
          var inD = one ? (od === 'left' ? (xm > x0 && xm < x0 + dw) : (xm < x1 && xm > x1 - dw)) : ((xm > x0 && xm < x0 + dw) || (xm < x1 && xm > x1 - dw));
          if (hasS && xm > x0 && xm < x1 && (!part || inS)) p *= Ts;
          if (hasD && inD) p *= Td;
          q += p * len;
        }
        sum += area * (w.w > 1e-6 ? q / w.w : 1); tot += area;
        lk = Math.max(lk, 0.01 + 0.035 * sm(0.005, 0.15, c.botY < 0.3 ? c.botY : 0.05) + 0.01 * (2 - sm(0.03, 0.45, c.ml || 0) - sm(0.03, 0.45, c.mr || 0)));      // 새는 빛 — 밑단을 띄울수록 · 창 옆으로 덜 덮을수록 더
      });
    });
    return tot ? clamp(sum / tot + (lk || LTLEAK), 0, 1) : 1;
  }
  // 천(겉커튼 · 속커튼 · 블라인드)의 재료에 '받은 빛'을 더한다 — 화면의 점 하나하나에서 그 자리가 유리 앞인지 따져(창 모양 그대로, 가장자리만 조금 번지게 · 창짝이 만나는 자리는 창살 그림자로 덜 밝게) 햇빛 색 쪽으로 섞는다
  //  uLtM: 방 안 밝기(천의 앞면은 방의 빛을 받는다) · uLtK: 섞는 정도(천을 지나는 빛 × 바깥 빛) · uLtSun: 받은 빛의 색 · uLtOff: 그 천의 원점(벽 기준) · uLtWin: 그 벽의 유리들 [왼쪽, 오른쪽, 아래, 위] 여섯까지 · uLtN: 창짝 수. 주름의 밝기는 그대로 남긴다
  var LTP = { value: 0 };      // 382번(결정 #621): 새 입체 주름일 때만 1 — 실제 방 반사광 · 해 방향 반사광(구운 주름 모드와 간섭 없음)
  function ltMat(mat, cl) {      // 379번 cl: 커튼 천(겉지 · 속지) — 천장 등빛을 매끈한 면 방향으로
    var U = mat.userData.lt = { r: { value: 0 }, sk: { value: 0 }, sh: { value: new THREE.Vector4() }, sm: { value: new THREE.Matrix4() }, k: { value: 0 }, e: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3(1, 1, 1) }, m: { value: new THREE.Vector3(1, 1, 1) }, off: { value: new THREE.Vector2() }, win: { value: [0, 1, 2, 3, 4, 5].map(function () { return new THREE.Vector4(9, 9, 9, 9); }) }, n: { value: [1, 1, 1, 1, 1, 1] } };
    mat.index0AttributeName = 'position'; if (cl) mat.defines = Object.assign({}, mat.defines, { LTCLN: '' });      // 294번: aLt가 없는 천에서도 첫 자리는 늘 꼭짓점 자리
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uLtK = U.k; sh.uniforms.uLtE = U.e; sh.uniforms.uLtSun = U.sun; sh.uniforms.uLtM = U.m; sh.uniforms.uLtOff = U.off; sh.uniforms.uLtWin = U.win; sh.uniforms.uLtN = U.n;
      if (LMP.ok) { for (var k in SUNU) sh.uniforms[k] = SUNU[k]; for (k in LMPU) sh.uniforms[k] = LMPU[k]; sh.uniforms.uLtR = U.r; sh.uniforms.uLtSk = U.sk; sh.uniforms.uLtSh = U.sh; sh.uniforms.uLtSm = U.sm; sh.uniforms.uLtP = LTP; }      // 365번 · 382번      // 362번: 천(커튼 · 블라인드)도 등빛 · 햇빛을 받는다(WebGL2에서만)
      sh.vertexShader = 'attribute vec2 aLt;\nvarying vec2 vLt;\nvarying vec2 vLtA;\nuniform vec2 uLtOff;\n' + (LMP.ok ? 'varying vec3 vSunW;\nvarying vec3 vClN;\nvarying vec3 vWallN;\n' : '') + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvLt = position.xy + uLtOff;\n\tvLtA = aLt;' + (LMP.ok ? '\n\tvSunW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n\tvClN = mat3(modelMatrix) * normal;\n\tvWallN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));' : ''));      // 379번 · 382번: 매끈한 면 방향 · 창벽 안쪽 방향
      sh.fragmentShader = (LMP.ok ? sunGL() + 'uniform float uLtR;\nuniform float uLtP;\n' + LTSHGL + 'varying vec3 vClN;\nvarying vec3 vWallN;\nvec3 ltNrm() {\n\tvec3 f = normalize(cross(dFdx(vSunW), dFdy(vSunW)));\n#ifdef LTCLN\n\tif (dot(vClN, vClN) > 0.04) return normalize(vClN) * (gl_FrontFacing ? 1.0 : -1.0);\n#endif\n\treturn f;\n}\n'      /* 379번: 겉지 · 속지 재료(LTCLN)만 매끈한 방향 — 블라인드는 전처럼 조각 방향 */
        + 'vec3 ltLm(vec3 c, vec3 b) {\n\tif (uLmN < 0.5 && uSunC.r + uSunC.g + uSunC.b < 0.001) return c;\n\tvec3 a = b * (sunAt() * uLtR + lmAtS(vSunW, ltNrm()));\n\treturn c + sunF(c + a) - sunF(c);\n}\n' : '') + 'varying vec2 vLt;\nvarying vec2 vLtA;\nuniform float uLtK;\nuniform vec3 uLtE;\nuniform vec3 uLtSun;\nuniform vec3 uLtM;\nuniform vec4 uLtWin[6];\nuniform float uLtN[6];\n'
        + 'float ltEdge(float a, float b, float x) { return smoothstep(a - 0.045, a + 0.045, x) * (1.0 - smoothstep(b - 0.045, b + 0.045, x)); }\n'
        + 'float ltBars(vec4 q, float n, float x) { float w = max(q.y - q.x, 0.01), u = (x - q.x) / w * n, d = abs(u - floor(u + 0.5)) * w / n; return 1.0 - 0.5 * (1.0 - smoothstep(0.02, 0.08, d)); }\n'
        + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tvec3 ltB0 = diffuseColor.rgb;\n\tdiffuseColor.rgb *= uLtM;' + (LMP.ok ? '\n#ifdef LTCLN\n\tif (uLtP > 0.5 && dot(vClN, vClN) > 0.04) {\n\t\tvec3 cn = ltNrm();\n\t\tvec3 wn = normalize(vWallN);\n\t\tfloat ambDiff = clamp((dot(cn, wn) + 0.65) / 1.65, 0.0, 1.0);\n\t\tfloat ambLit = 0.85 + 0.17 * ambDiff;\n\t\tvec3 sunIn = -uSunL;\n\t\tvec3 hSun = sunIn - wn * dot(sunIn, wn);\n\t\tvec3 bounceDir = normalize(wn * 0.72 + hSun * 0.95 + vec3(0.0, -0.15, 0.0));\n\t\tfloat sunK = clamp((uSunC.r + uSunC.g + uSunC.b) / 2.2, 0.0, 1.0);\n\t\tfloat sunBounce = clamp((dot(cn, bounceDir) + 0.45) / 1.45, 0.0, 1.0);\n\t\tfloat dirLit = mix(1.0, 0.82 + 0.30 * sunBounce, sunK);\n\t\tfloat rim = pow(1.0 - clamp(abs(dot(cn, wn)), 0.0, 1.0), 2.0) * 0.04;\n\t\tfloat realLit = ambLit * dirLit + rim;\n\t\tfloat dayW = clamp((uLtM.r + uLtM.g + uLtM.b) / 3.0, 0.25, 1.0);\n#ifdef USE_COLOR_ALPHA\n\t\tdiffuseColor.rgb *= mix(1.0, realLit, 0.22 * dayW);\n#else\n\t\tdiffuseColor.rgb *= mix(1.0, realLit, 0.95 * dayW);\n#endif\n\t}\n#endif' : '') + '\n\tvec2 ltA = max(vLtA, 0.0);\n\tfloat ltG = uLtE.x * vLtA.x + uLtE.y * vLtA.y + uLtE.z * dot(ltA, ltA);\n\tif (uLtK > 0.001 || abs(ltG) > 0.001) {\n\t\tfloat ltW = 0.0;\n\t\tfor (int i = 0; i < 6; i++) { vec4 q = uLtWin[i]; ltW = max(ltW, ltEdge(q.x, q.y, vLt.x) * ltEdge(q.z, q.w, vLt.y) * ltBars(q, uLtN[i], vLt.x)); }\n\t\tvec3 ltS = uLtSun;\n\t\t#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )\n\t\tltS *= vColor.rgb;\n\t\t#endif\n\t\tdiffuseColor.rgb *= 1.0 + min(ltG, 0.0) * ltW;\n\t\tdiffuseColor.rgb = mix(diffuseColor.rgb, ltS, clamp((uLtK + max(ltG, 0.0)) * ltW, 0.0, 1.0));\n\t}' + (LMP.ok ? '\n\tdiffuseColor.rgb = ltLm(diffuseColor.rgb, ltB0);' : ''));      // 362번 · 382번: 실제 빛 반사광 + 앞면 등빛 · 햇빛
    };
  }
  function ltTint(hex) {      // 천을 지나온 빛은 천의 색을 조금 띤다(짙은 남색 천은 회색이 아니라 옅은 남빛으로) — 천 색을 가장 밝게 편 것과 흰빛의 가운데
    if (!hex) return [1, 1, 1];
    var b = rgb01(hex), mx = Math.max(b[0], b[1], b[2], 0.05);
    return b.map(function (v) { return 0.5 + 0.5 * v / mx; });
  }
  function ltU(mat, ox, oy, k, sc, M, list, hex, e) {
    var U = mat.userData.lt, i, q, t = ltTint(hex); if (!U) return;
    U.e.value.set(e ? e[0] : 0, e ? e[1] : 0, e ? e[2] : 0);      // 294번: 번지는 빛의 세기
    U.k.value = k; U.sun.value.set(Math.min(1.1, sc[0] * t[0]), Math.min(1.1, sc[1] * t[1]), Math.min(1.1, sc[2] * t[2])); U.m.value.set(M[0], M[1], M[2]); U.off.value.set(ox, oy);
    for (i = 0; i < 6; i++) { q = list[i]; if (q) { U.win.value[i].set(q[0], q[1], q[2], q[3]); U.n.value[i] = q[4]; } else { U.win.value[i].set(9, 9, 9, 9); U.n.value[i] = 1; } }
  }
  // 403번: 단일 HDR 물리 패스(Layer 0 통합) + 다중 벽/창/간접등 셰이더 유니폼 동기화
  function ltLay(o) { o.traverse(function (x) { if (x.layers.mask === 16) x.layers.set(0); }); }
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
  function ltAll() {
    if (!ALIVE) return;
    LTP.value = procOn() ? 1 : 0;
    var key, o, k = roomReady() ? kindNow() : null, tp = ltPassT(k), qf = QUICK && !QLT;
    if (LT.pt == null || QUICK || CALM || LT.snap) LT.pv = LT.pt = tp; else if (Math.abs(tp - LT.pt) > 0.0005) { LT.pt = tp; ltKick(); }
    var sq = sunPlan(), sd = skyDayK(sunSky()[1]), tn = sunTone(), sCol = tn[0], nlPow = qf ? 0 : nlK() * nlS() * GLS.k * SUNK.k;
    var isNight = !qf && (sd <= NIGHT || LT.out <= 0.10);
    var liveL = (!QUICK || QLT) && LIVE >= 0 && STEPS.indexOf(S.step) >= 0 && RISE.k > 0.999;
    var onvL = liveL ? LT.onv : (qf ? 0.25 : 0), covevL = liveL ? LT.covev : 0, brvL = liveL ? LT.brv : 1.0;
    var kv = LTK[clamp(Math.round(LT.kv), 0, 5)] || 6500;
    PBR_OPT.syncLights({
      wallHex: surfHex('wall'), floorHex: surfHex('floor'), isNight: isNight, wxv: qf ? 0 : LT.wxv,
      out: qf ? 1.0 : LT.out, pass: qf ? 0.9 : (LT.pv != null ? LT.pv : 0.8), onv: onvL, covev: covevL, brv: brvL, kelvin: kv,
      sunCol: sCol, wxSun: qf ? 1.0 : wxSunF(LT.wxv), sunMul: qf ? 1.0 : GLS.k * SUNK.k * (0.35 + 0.65 * sq.p),
      sunDir: SUN.d, winNormal: WALLS[sq.wall] ? WALLS[sq.wall].n : null, nlPow: nlPow, nlCol: NLC,
      W: R.W, D: R.D, H: R.H, quick: qf, forceEnv: !!LT.snap || !!QUICK
    });
    var B = qf ? 0 : ltBack() * GLS.k * SUNK.k, sc = ltSunCol(), M = qf ? [1, 1, 1] : ltMul(); var nlb = qf ? 0 : nlK() * NLB * nlS() * GLS.k * SUNK.k; if (nlb > B) { B = nlb; sc = NLC; }
    for (key in POOL) { o = POOL[key]; if (o.kind === 'glass') { ltLay(o.m); ltLay(o.t); } else if (o.kind === 'set') { ltLay(o.l.m); ltLay(o.r.m); ltLay(o.sh); } else if (o.kind === 'blind') ltLay(o.m); }
    if (hemDim.layers.mask === 16) hemDim.layers.set(0);
    for (key in POOL) { o = POOL[key]; if (o.sp) o.sp.forEach(function (m) { m.visible = false; }); }
    if (k !== 'blind') groups().forEach(function (gr, gi) {
      var st = POOL['c' + gi]; if (!st || !st.live) return;
      var c = CB(gr), vw = Math.min(c.cw, wlen(gr.wall) - 0.006), list = ltWins(gr.wall), coveSeg = pbrCoveSeg(gr.wall), hasS = k === 'double' || k === 'sheer', hasD = k === 'double' || k === 'drape';
      var spanRef = c.one ? vw : vw / 2, shG = clamp(Math.pow(spanRef / Math.max(0.01, Math.min(c.sdw, spanRef)), 0.42), 1.0, 2.2);
      var Ts = Math.pow(LTST[lvOf(gi)], Math.min(3, spanRef / Math.max(0.01, Math.min(c.sdw, spanRef))));
      var shem = HEMV > 0.03 ? HEM * HEMV : 0, dhem = DHEMV > 0.03 ? HEM * DHEMV : 0;
      var shHemY = shem > 0.01 ? c.botY + shem : -10.0, dHemY = dhem > 0.01 ? c.botY + dhem : -10.0;
      pbrSyncMat(st.sh.material, gr.wall, c.openDir === 'right' ? c.cx + vw / 2 : c.cx - vw / 2, c.cy, shHemY, coveSeg, list, hasS ? 1.0 : 0.0, shG);
      var Td = Math.pow(ltDT(gi), Math.min(3, spanRef / Math.max(0.01, Math.min(c.dw, spanRef)))), Bd = B * (hasS ? 1 - 0.45 * (1 - Ts) : 1);
      var drPas = hasS ? 1 - 0.45 * (1 - Ts) : 1.0;
      [[st.l, -1], [st.r, 1]].forEach(function (q) {
        var d = q[0];
        pbrSyncMat(d.m.material, gr.wall, c.cx + q[1] * vw / 2, c.cy, dHemY, coveSeg, list, drPas);
        if (d.p && d.p.mat && d.p.mat.userData.lt) ltU(d.p.mat, c.cx + q[1] * vw / 2, c.cy, hasD && d.p.hex ? Td * Bd * LTG : 0, sc, M, list, d.p.hex);
      });
      if (hasS || hasD) ltSpill(st, gr, c, vw, B * 0.45, sc, hasS, hasD, Ts, Td);
    });
    else WINS.forEach(function (w, j) { ltBlind(w, j, B * 0.45, sc, M); });
    glassSync(); shPatch(); lampGo(false); invalidate();
  }
  // 새는 빛(11-28 밤 사장님: 원단 양옆 · 아랫단으로 빛이 번지는 모습, 밑단을 바닥에서 띄울수록 더) — 커튼이 유리를 덮은 자리의 아랫단 밑 바닥에 한 줄, 커튼 양 끝 바깥의 벽에 한 줄씩 햇빛 색을 옅게 얹는다
  //  아래: 밑단이 바닥에 닿을수록 가늘고 옅게, 띄울수록(12 cm까지) 밝고 방 안쪽으로 길게. 창턱이 높은 창은 덜(빛이 커튼 뒤를 타고 내려와야 한다). 창 아래까지만 오는 짧은 커튼은 밑단 아래 벽에
  //  양옆: 커튼이 창 옆으로 덮은 폭이 좁을수록 밝게(3 cm → 45 cm에서 사라짐). 빛이 잘 통하는 천은 새는 빛이 덜 도드라진다. 벽 끝까지 간 커튼은 옆 줄이 없다
  var LTSP = 0.8;      // 새는 빛의 세기
  function ltSpOn(m, g, a, sc) { a = clamp(a * LTSP, 0, 0.9); if (a < 0.01) return; if (m.parent !== g) g.add(m); m.visible = true; m.material.opacity = a; m.material.color.setRGB(Math.min(1, sc[0]), Math.min(1, sc[1]), Math.min(1, sc[2])); }
  function ltSpill(st, gr, c, vw, B, sc, hasS, hasD, Ts, Td) {
    var g = WG[gr.wall], L = wlen(gr.wall), x0 = c.cx - vw / 2, x1 = c.cx + vw / 2, u = span(gr), hh = (u.top - u.sill) * GLS.k, m, a, b, len, f, dp;
    if (!st.sp) st.sp = [0, 1, 2].map(function () { var q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); q.visible = false; return q; });
    var cov = (0.35 + 0.65 * (1 - (hasD ? Td : 1) * (hasS ? Ts : 1))) * (hasS ? 1 : 1 - 0.8 * C.open);      // 천이 빛을 막을수록 새는 빛이 도드라진다 · 겉커튼만 걷어 두면 유리가 그대로 보이니 뺀다
    if (B < 0.01 || hh < 0.1) return;
    a = Math.max(x0, u.a - 0.1); b = Math.min(x1, u.b + 0.1); len = b - a; m = st.sp[0];
    if (len > 0.05) {
      if (c.botY < 0.3) { f = (0.12 + 0.88 * sm(0.005, 0.12, c.botY)) * (1 - 0.6 * sm(0.05, 0.9, u.sill)); dp = 0.18 + Math.min(0.7, c.botY * 5); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.set(len, dp, 1); m.position.set((a + b) / 2, 0.006, c.zd + dp / 2 - 0.02); }
      else { f = 1 - sm(0.03, 0.4, Math.max(0, u.sill - c.botY)); dp = 0.3; m.rotation.set(0, 0, 0); m.scale.set(len, dp, 1); m.position.set((a + b) / 2, c.botY - dp / 2, 0.006); }
      ltSpOn(m, g, f * cov * B, sc);
    }
    [[st.sp[1], -1, x0, Math.max(0, u.a - x0)], [st.sp[2], 1, x1, Math.max(0, x1 - u.b)]].forEach(function (q) {
      var wd = Math.min(0.3, q[1] < 0 ? q[2] + L / 2 - 0.01 : L / 2 - 0.01 - q[2]); if (wd < 0.04) return;
      q[0].rotation.set(0, 0, q[1] < 0 ? -Math.PI / 2 : Math.PI / 2); q[0].scale.set(hh + 0.1, wd, 1); q[0].position.set(q[2] + q[1] * wd / 2, u.sill + hh / 2, 0.006);
      ltSpOn(q[0], g, 0.75 * (1 - sm(0.03, 0.45, q[3])) * cov * B, sc);
    });
  }
  // ───── 294번: 블라인드의 빛 — 아래 값은 모두 시안 값 ─────
  LT.el = 45;      // 해의 높이(도) — 날개 사이로 드는 빛을 셀 때만 쓴다. 조절하는 막대는 두지 않는다(11-28 사장님이 시안 그대로 가자고 하심)
  // 블라인드 원단이 빛을 가리는 정도 — [밝은 색(밝기 92)일 때, 짙은 색(밝기 35)일 때], 그 사이는 색의 밝기대로(커튼의 ltRate와 같은 방식 · 결정 #482). 암막 원단은 색과 상관없이 다 가린다
  var LTBR = { roll: [0.6, 0.93], solid: [0.8, 0.97], sheer: [0.35, 0.55] };      // 롤 · 콤비의 막힌 띠 · 콤비의 비치는 띠
  function ltBRate(k, hex) { var q = LTBR[k], L = hex ? lab(hex).L : 75, f = clamp((92 - L) / 57, 0, 1); return q[0] + (q[1] - q[0]) * f; }
  function ltRho(hex) { return hex ? clamp((lab(hex).L - 20) / 75, 0.12, 1) : 0.6; }      // 빛을 되비추는 정도 — 흰색에 가까울수록 1, 짙은 색은 0.12까지(화이트 우드의 날개가 가장 환하게 번지는 까닭)
  // 콤비의 두 겹 사이(실제 1 cm쯤)로 번지는 빛 — w: 막힌 띠의 가장자리에서 번져 들어가는 깊이(m) · back: 비치는 띠 너머로 보이는 뒤 겹 막힌 띠 · front: 앞 겹 막힌 띠(아주 옅게) · low: 띠의 아래 가장자리는 위 가장자리보다 덜(빛은 위에서 든다) · pass: 닫아도 그 틈으로 방에 드는 몫
  var LTGAP = { w: 0.07, back: 1, front: 0.3, low: 0.7, pass: 0.05 };
  var LTSL = { glow: 0.9, shade: 0.07 };      // 날개에 번지는 빛의 세기 · 역광이라 날개의 방 쪽 끝이 가라앉는 정도(색 판단을 흐리지 않게 7%까지만)
  var LTOV = 0.5;      // 297번: 콤비 솔리드가 겹친 띠의 그림자 세기(시안 값) — 밝은 콤비 · 맑은 날에 10%쯤 짙게. 11-29 사장님 '조금 연하게'(처음 0.75)
  var LTSPB = 0.3;      // 블라인드 둘레로 새는 빛의 세기 — 11-28 밤 사장님: "너무 강하다 · 번짐은 반사광"(벽에 되비친 빛이라 옅게). 처음 0.8 → 0.3
  function ltSlatPh() { return SLCLOSE * (1 - clamp(SLV, 0, 2)); }      // 날개의 기울기 — + 방 쪽 끝이 아래로(0 닫힘) · 0 수평(1) · − 방 쪽 끝이 위로(2 닫힘)
  // 날개 사이로 드는 빛 — 날개와 해를 옆에서 본 그림으로만 센다. dir: 해가 날개 사이를 곧바로 지나는 몫(날개가 햇살과 나란할수록 1) · lit: 날개 윗면에서 해를 바로 받는 폭(창 쪽 끝에서부터)
  //  dif: 하늘빛(흐린 날의 빛 — 여러 높이에서 고루 온다)이 지나는 몫 · op: 열린 정도 · up: 위로 돌린 정도 · d: 해의 높이 − 날개 기울기
  function ltSlat(ph, kn) {
    var wr = SLAT[kn].w, el = LT.el * Math.PI / 180, ce = Math.cos(el), d = el - ph, dif = 0, tw = 0, i, a, w;
    for (i = -1; i <= 5; i++) { a = i * 15 * Math.PI / 180; w = Math.cos(a) * (i <= 0 ? 0.5 : 1); dif += w * Math.max(0, 1 - wr * Math.abs(Math.sin(a - ph)) / Math.cos(a)); tw += w; }
    return { d: d, dir: Math.max(0, 1 - wr * Math.abs(Math.sin(d)) / ce), lit: d > 0.001 ? Math.min(1, ce / (wr * Math.sin(d))) : 1, dif: dif / tw, op: 1 - Math.min(1, Math.abs(ph) / SLCLOSE), up: sm(0, 1, -ph / SLCLOSE) };
  }
  // 날개 한 장의 폭을 따라 번지는 빛의 모양 — u: 0 방 쪽 끝 → 1 창 쪽 끝. [하늘빛 몫, 햇빛 몫]을 돌려준다(세기는 재료가 바깥 빛 막대대로 곱한다). 음수는 가라앉는 자리
  //  윗면(아래로 돌리면 방에서 보이는 면): 날개가 해보다 가파르면(닫힘) 윗날개 아랫면에서 되비친 빛이 창 쪽 끝(보기에는 위쪽)에서 번져 내려오고(화이트 ~ 회색), 해보다 누우면 해를 바로 받는다
  //  아랫면(위로 돌리면 방에서 보이는 면): 아랫날개 윗면에서 되비친 빛만 받는다 — 두 번 꺾인 빛이라 훨씬 옅고, 위로 닫을수록 더 옅다
  function ltSlatG(q, soft, u, top) {
    // 11-28 밤 사장님: "완전 닫았을 때는 생각보다 빛이 적게 날개에 든다 · 빛 부분이 그림자보다 적다" — 닫힐수록 빛이 창 쪽 끝(보기에는 위쪽 4분의 1쯤)에만 좁게 남고 나머지는 그림자. 열릴수록 넓게 번진다
    var pw = 1.5 + 3.5 * (1 - q.op), f = soft ? Math.pow(u, pw) : sm(0.45 + 0.3 * (1 - q.op), 0.97, u), gA, gB, hit, bnc;      // 우드는 부드럽게 번지고 알루미늄은 또렷한 띠
    if (top) {
      hit = (0.35 + 0.65 * sm(0, 0.6, Math.sin(Math.max(0, q.d)))) * (0.25 * f + 0.75 * sm(1 - q.lit - 0.2, 1 - q.lit, u));
      bnc = 0.62 * (0.4 + 0.6 * Math.sin(Math.max(0, -q.d))) * f;
      gB = bnc + (hit - bnc) * sm(-0.12, 0.12, q.d); gA = 0.4 * (0.45 + 0.55 * q.op) * f;
    } else {
      gB = (q.d > 0 ? 0.5 * Math.sin(q.d) * q.lit * (1 - 0.6 * q.up) : 0.3) * f; gA = 0.22 * (0.4 + 0.6 * q.op) * (1 - 0.4 * q.up) * f;
    }
    return [gA - LTSL.shade * (1 - f), gB];      // 빛이 닿지 않는 자리는 역광이라 고르게 조금 가라앉는다
  }
  function ltSlatPass(kn, hex) {      // 내린 날개를 지나 방에 드는 빛의 몫 — 곧바로 지나는 빛(맑은 날은 햇살, 흐린 날은 하늘빛) + 날개에 닿아 되비친 빛(밝은 색일수록 · 아래로 돌렸을수록 많다)
    var q = ltSlat(ltSlatPh(), kn), ws = 0.6 * ltSun(), thr = (ws * q.dir * 0.8 + (1 - ws) * q.dif) * (0.5 + 0.5 * q.op), bnc = ltRho(hex) * 0.3 * (1 - 0.75 * q.up) * (0.35 + 0.65 * q.op);
    return clamp(thr + (1 - thr) * bnc, 0, 1);
  }
  function ltPad(A, P) { var m = P.length / 3 * 2; while (A.length < m) A.push(0); }      // 빛이 번지지 않는 면(테두리 · 줄 · 쌓인 날개)은 0
  // 콤비의 막힌 띠 — 띠의 위 · 아래 가장자리에 얼마나 가까운지(1 가장자리 → 0 LTGAP.w 안쪽)를 꼭짓점마다 싣는다. 번지는 빛은 재료가 그린다. b0: 막힌 띠의 높이 · first: 판의 맨 위에 붙은 띠는 위 가장자리가 없다(윗상자)
  function ltBandGeo(w, h, list, shade, b0, first) {
    var g = bandGeo(w, h, list, shade), A = [], W = LTGAP.w, kl = Math.sqrt(LTGAP.low);
    list.forEach(function (q) {
      var yu = q[0] > 0.0005 ? q[0] : q[1] - b0, top = first && q[0] <= 0.0005;      // 위에서 잘린 띠는 아래 끝에서 거슬러 센다
      function cc(y) { return [top ? 0 : 1 - (y - yu) / W, kl * (1 - (yu + b0 - y) / W)]; }
      var lo = cc(q[1]), hi = cc(q[0]); A.push(lo[0], lo[1], lo[0], lo[1], hi[0], hi[1], hi[0], hi[1]);      // 꼭짓점 차례(bandGeo): 아래 둘 · 위 둘
    });
    g.setAttribute('aLt', new THREE.Float32BufferAttribute(A, 2)); return g;
  }
  // 블라인드 둘레로 새는 빛(사장님: 좌 · 우 · 아래가 창틀과 가까울수록 더 번진다) — 유리 끝에서 블라인드 끝까지 덮은 폭(ov)이 좁을수록, 블라인드가 벽에서 멀리 달릴수록(z) 유리에서 비스듬히 나온 빛이 더 빠져나온다
  function ltLeakB(ov, z) { ov = Math.max(0, ov); return 1 - ov / Math.sqrt(ov * ov + z * z); }      // 창과 꼭 같은 크기(ov 0)일 때 가장 많이 샌다
  function ltLeaks(w, bb) {      // 그 창의 블라인드에서 왼쪽 · 오른쪽 · 아래로 새는 정도(0 ~ 1). 유리를 다 못 덮은 쪽(1 cm 넘게 모자람)은 유리가 그대로 보이므로 0
    var L = wlen(w.wall), vbw = Math.min(bb.w, L - 0.006), xa = bb.cx - vbw / 2, xb = bb.cx + vbw / 2, ga = w.x - w.w / 2, gb = w.x + w.w / 2, down = 1 - sm(0.02, 0.25, C.open);
    return { xa: xa, xb: xb, ga: ga, gb: gb, l: ga - xa > -0.012 ? ltLeakB(ga - xa, bb.zo) : 0, r: xb - gb > -0.012 ? ltLeakB(xb - gb, bb.zo) : 0, b: w.sill - bb.y > -0.012 ? ltLeakB(w.sill - bb.y, bb.zo) * down : 0 };
  }
  // 지금 걸린 블라인드가 빛을 지나게 하는 정도 — t1: 판 · 막힌 띠가 밝아지는 정도 · t2: 비치는 띠 · face: 판 자체를 지나는 빛 · low: 내린 자리 전체로 방에 드는 몫
  function ltFaceB() {
    var f = LAYER.blind, hx = f && f.hex, dark = !!(f && f.blackout === 'full'), kn = bkNow(), t = clamp(SLV, 0, 1), o = { kn: kn, hx: hx, dark: dark, slat: !!SLAT[kn], band: !!BK[kn].band, t1: 0, t2: 0 };
    if (o.slat) { o.face = o.low = ltSlatPass(kn, hx); var po = dark ? 0 : perfOpen(); if (po) { o.t1 = po * 0.9; o.face = o.low = clamp(o.low + (1 - o.low) * po * 0.8, 0, 1); } }      // 385번: 타공 — 구멍으로 바깥 빛이 비치고(t1: 창 자리만 밝게) 방에도 그만큼 더 든다
    else if (o.band) {
      var bd = bandNow(), fr = bd[1] / (bd[0] + bd[1]), so = dark ? 0 : 1 - ltBRate('solid', hx), sh = 1 - ltBRate('sheer', hx);
      o.t1 = so; o.t2 = sh * (so + (1 - so) * t); o.face = so;      // 막힌 띠가 뒤를 가리면(닫힘) 비치는 띠도 덜 밝다
      o.low = (1 - fr * t) * so * (0.5 + 0.5 * sh) + fr * t * sh + LTGAP.pass * (1 - t) * (0.4 + 0.6 * ltRho(hx));      // 닫힘: 막힌 띠를 지난 빛 + 두 겹 사이로 번진 빛 · 열림: 비치는 띠끼리 겹친 자리로
    } else o.t1 = o.face = o.low = dark ? 0 : 1 - ltBRate('roll', hx);
    return o;
  }
  function ltPassB() {      // 창으로 든 빛이 블라인드를 지나 방에 닿는 몫 — 걷어 올린 만큼 + 내린 자리 + 둘레로 새는 빛
    var fb = ltFaceB(), tot = 0, sum = 0;
    WINS.forEach(function (w, j) { var lk = ltLeaks(w, BB(j)), area = w.w * (w.top - w.sill); sum += area * clamp(C.open + (1 - C.open) * fb.low + 0.01 + 0.03 * (lk.l + lk.r) / 2 + 0.03 * lk.b, 0, 1); tot += area; });
    return tot ? sum / tot : 1;
  }
  function ltBlind(w, j, B, sc, M) {      // 블라인드 한 장에 받은 빛 · PBR 유니폼 동기화 (403번)
    var b = POOL['b' + j]; if (!b || !b.live) return;
    var qf = QUICK && !QLT, bb = BB(j), fb = ltFaceB(), hx = fb.hx, list = ltWins(w.wall), ox = bb.cx, oy = bb.top - bb.h / 2;
    var coveSeg = pbrCoveSeg(w.wall), ph = SLAT[bkNow()] ? SLCLOSE * (1 - clamp(SLV, 0, 2)) : 0, tiltNorm = clamp(ph / (80 * Math.PI / 180), -1.0, 1.0);
    pbrSyncMat(b.m.material, w.wall, ox, oy, -10.0, coveSeg, list, 1.0, null, tiltNorm);
    pbrSyncMat(b.sm.material, w.wall, ox, oy, -10.0, coveSeg, list, 1.0, null, tiltNorm);
    pbrSyncMat(b.m2.material, w.wall, ox, oy, -10.0, coveSeg, list, 1.0, null, tiltNorm);
    pbrSyncMat(b.m4.material, w.wall, ox, oy, -10.0, coveSeg, list, 1.0, null, tiltNorm);
    var SU = b.ps.mat.userData.lt; if (SU && SU.sk) { var bk2 = bkNow(); SU.sk.value = qf || !b.shd ? 0 : BK[bk2].band ? 1 : SLAT[bk2] ? 2 : 0; if (SU.sk.value) { b.m.updateMatrixWorld(); SU.sm.value.copy(b.m.matrixWorld).invert(); SU.sh.value.set(b.shd[0], b.shd[1], b.shd[2], b.shd[3]); } }
    var rk = 0.4 + 0.6 * ltRho(hx), e1 = null, e2 = null, t1 = hx ? fb.t1 : 0, t2 = hx ? fb.t2 : 0;
    if (qf) e2 = null; else if (hx && fb.slat) e2 = [B * rk * LTSL.glow, ltSun() * GLS.k * SUNK.k * rk * LTSL.glow, 0];
    else if (hx && fb.band) { e1 = [0, 0, B * rk * LTGAP.front]; e2 = [0, 0, B * rk * LTGAP.back]; }
    ltU(b.p.mat, ox, oy, t1 * B * LTG, sc, M, list, hx, e1); ltU(b.ps.mat, ox, oy, t1 * B * LTG, sc, M, list, hx, e2); ltU(b.mat2, ox, oy, t2 * B * LTG, sc, M, list, hx);
    if (b.ov) b.ov.material.opacity = fb.band && hx && !qf ? clamp(LTOV * fb.t1 * B * 0.45, 0, 0.14) : 0;
    if (b.pc) { b.pc.tex.repeat.copy(b.p.tex.repeat); b.pc.set(b.p.hex, false); }
    ltSpillB(b, w, bb, B, sc, 0.35 + 0.65 * (1 - Math.min(1, fb.low * 1.5)));
  }
  // 새는 빛을 그린다 — 블라인드 양 끝 바깥의 벽에 한 줄씩, 아랫단 밑(창 아래 벽 · 바닥까지 오는 창이면 바닥)에 한 줄. 커튼의 ltSpill과 같은 그림을 쓴다
  function ltSpillB(b, w, bb, B, sc, cov) {
    var g = WG[w.wall], L = wlen(w.wall), lk = ltLeaks(w, bb), gh = (w.top - w.sill) * GLS.k, y0 = Math.max(w.sill, bb.y), y1 = Math.min(w.sill + gh, bb.top), reach = 0.07 + 2.2 * bb.zo, k = cov * B * LTSPB / LTSP, m, a, c, dp, f;
    if (!b.sp) b.sp = [0, 1, 2].map(function () { var q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); q.visible = false; return q; });
    if (B < 0.01 || gh < 0.1) return;
    a = Math.max(lk.xa, lk.ga - 0.05); c = Math.min(lk.xb, lk.gb + 0.05); m = b.sp[0];
    if (c - a > 0.05 && lk.b > 0.01) {
      if (bb.y < 0.3) { f = lk.b * (0.25 + 0.75 * sm(0.005, 0.12, bb.y)); dp = 0.16 + Math.min(0.6, bb.y * 4 + bb.zo * 2); m.rotation.set(-Math.PI / 2, 0, 0); m.scale.set(c - a, dp, 1); m.position.set((a + c) / 2, 0.006, bb.zo + dp / 2 - 0.02); }
      else { f = lk.b; dp = Math.min(reach, bb.y - 0.02); m.rotation.set(0, 0, 0); m.scale.set(c - a, dp, 1); m.position.set((a + c) / 2, bb.y - dp / 2, 0.006); }
      ltSpOn(m, g, f * k, sc);
    }
    if (y1 - y0 > 0.1) [[b.sp[1], -1, lk.xa, lk.l], [b.sp[2], 1, lk.xb, lk.r]].forEach(function (q) {
      var wd = Math.min(reach, q[1] < 0 ? q[2] + L / 2 - 0.01 : L / 2 - 0.01 - q[2]); if (wd < 0.03 || q[3] < 0.01) return;
      q[0].rotation.set(0, 0, q[1] < 0 ? -Math.PI / 2 : Math.PI / 2); q[0].scale.set(y1 - y0 + 0.06, wd, 1); q[0].position.set(q[2] + q[1] * wd / 2, (y0 + y1) / 2, 0.006);
      ltSpOn(q[0], g, q[3] * k, sc);
    });
  }
  function ltPaint() {      // 빛 조절 한 줄 — 방이 지어진 뒤(측정 · 선택), 손님용에서는 늘
    var el = $('lt'); if (!el) return;
    var show = GUEST ? !GUEST.still : (S.step === 'measure' || S.step === 'cur') && !!A.room && !!A.win && SUNK.k > 0.999;      // 361번: 벽 · 바닥 색을 안 재도(나중에 측정) · 공간 짓기에서도 방향을 확인해 빛이 들면(짓기 밖은 늘 1)
    if (el.hidden !== !show) el.hidden = !show; if (!show) { if (TMP) tmOpen(false); return; }      // 380번: 빛 줄이 숨으면 해 작은 창도 닫는다
    var ng = $('ltng'), dy = $('ltdy'), wx = $('ltwx'), kq = $('ltk'), bm = $('ltbm'), b = $('lton'), cb = $('ltcove'), lon = ltIsOn(), cov = !!LT.cove, nt = isNightNow(), brPct = Math.round(LT.br * 100), brM = LT.km === 'b', sk = slPaintKind(), sig = [nt ? 1 : 0, LT.wx, LT.k, brPct, LT.km, lon, cov, sk, sk ? C.slit.toFixed(3) + '|' + C.open.toFixed(3) : '', lmCf(), moNow(), tmNow(), (A.dir || []).join()].join('|');      // 389번 · 390번 · 391번: 밝기 숫자 토글 · 공유 막대
    if (sig === LT.sig) return; LT.sig = sig;
    slPaint(sk);      // 297번
    if (ng) { ng.classList.toggle('on', nt); ng.setAttribute('aria-pressed', String(nt)); }
    if (dy) { dy.classList.toggle('on', !nt); dy.setAttribute('aria-pressed', String(!nt)); }
    if (wx) { wx.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + WXI[LT.wx] + '</svg><span class="wxl">' + WXN[LT.wx] + '</span>'; wx.setAttribute('aria-label', '날씨 · ' + WXL[LT.wx]); wx.classList.toggle('on', LT.wx > 0); }
    if (bm) {
      bm.classList.toggle('on', brM); bm.classList.toggle('off', !lon && !cov); bm.classList.toggle('hi', brPct > 100 && (lon || cov));
      bm.setAttribute('aria-pressed', String(brM)); bm.setAttribute('aria-label', '조명 밝기 ' + brPct + '% · ' + (brM ? '색온도 조절로 전환' : '밝기 조절로 전환'));
      bm.style.setProperty('--bc', LTBH[LT.k] || LTCH[LT.k]);
      var rg = bm.querySelector('.rg-fg'), rgC = 84.823; if (rg) rg.setAttribute('stroke-dasharray', (rgC * clamp(LT.br, 0.15, 1)).toFixed(1) + ' ' + rgC.toFixed(1));
      var bn = bm.querySelector('.bn'); if (bn) bn.textContent = String(brPct);
    }
    kq.classList.toggle('brm', brM); kq.classList.toggle('off', !lon && !cov);
    var ktk = kq.querySelector('.tk'); if (ktk) ktk.hidden = !brM;
    if (brM) {
      kq.style.setProperty('--p', ltBrP(LT.br).toFixed(4)); kq.style.setProperty('--lc', LTCH[LT.k]); kq.style.setProperty('--c', ltBrCol(LT.br, LTCH[LT.k]));
      kq.setAttribute('aria-label', '방 조명 밝기'); kq.setAttribute('aria-valuemin', '25'); kq.setAttribute('aria-valuemax', '130'); kq.setAttribute('aria-valuenow', String(brPct));
    } else {
      kq.style.setProperty('--p', ((LT.k + 0.5) / 6).toFixed(4)); kq.style.setProperty('--c', LTCH[LT.k]);
      kq.setAttribute('aria-label', '방 조명 빛 색'); kq.setAttribute('aria-valuemin', '2700'); kq.setAttribute('aria-valuemax', '6500'); kq.setAttribute('aria-valuenow', String(LTK[LT.k]));
    }
    b.classList.toggle('on', lon); b.setAttribute('aria-pressed', String(lon));
    if (cb) { cb.hidden = !LMP.ok; cb.classList.toggle('on', cov); cb.setAttribute('aria-pressed', String(cov)); }      // 389번: 커튼박스 간접등 스위치
    lmPaint();      // 362번
    tmPaint();      // 380번 · 390번
  }
  // 297번: 날개 각도(우드 · 알루미늄 0 아래로 닫힘 → 1 수평 → 2 위로 닫힘) · 콤비 겹침(0 닫힘 → 1 열림)을 손으로 — 장의 칩과 같은 값(C.slit)을 움직인다
  function slPaintKind() { return kindNow() === 'blind' && !QUICK ? slitKind() : null; }
  function slPaint(sk) {
    [].forEach.call(root.querySelectorAll('.lt [data-slg]'), function (el) { if (el.hidden !== !sk) el.hidden = !sk; }); $('lt').classList.toggle('sl3', !!sk);
    if (!sk) return; var el = $('ltsl'), ic = root.querySelector('.lt .sli'), mx = 2, v = slNow();      // 365번: 콤비도 0 ~ 2(줄 하나)
    el.classList.toggle('band', sk === 'band'); ic.classList.toggle('band', sk === 'band'); el.setAttribute('aria-label', sk === 'slat' ? '날개 각도' : '콤비 줄');
    el.style.setProperty('--p', (clamp(v, 0, mx) / mx).toFixed(4)); el.setAttribute('aria-valuenow', Math.round(clamp(v, 0, mx) / mx * 100));
  }
  function slNow() { return slitKind() === 'band' && C.open > 0.001 ? 1 + C.open : C.slit; }      // 365번(결정 #486 · AI 할 일 #189): 콤비 줄 하나 — 0 닫힘 → 1 열림(띠가 엇갈려 비침끼리 겹침) → 2 다 올림. 손잡이로 올린 것도 이 막대에서는 '열림 너머'로 보인다
  function slSet(v, held) {      // 손을 떼면 칩 자리(아래로 닫힘 · 반쯤 · 열림 …)에 가까우면 살짝 붙는다
    var sk = slitKind(); if (!sk) return; var mx = 2; v = clamp(v, 0, mx);      // 365번: 콤비도 0 ~ 2
    if (!held) SLITS[sk].forEach(function (o) { if (Math.abs(v - o[0]) < 0.03 * mx) v = o[0]; });
    if (sk === 'band') { var op = Math.round(Math.max(0, v - 1) * 1000) / 1000; v = Math.min(1, v); if (op > 0.0005 || C.open > 0.0005) { C.open = op; openGeo(); } }      /* 381번 */      // 365번: 열림을 넘은 만큼 올림(다 올리면 1) — 열림 아래로 오면 다 내린 채로 띠만
    C.slit = Math.round(v * 1000) / 1000; SLID++; SLV = C.slit; blindsGeo(); paintRoom(false); LT.sig = ''; ltPaint();
    if (!held) render();      // 칩 줄은 손을 뗀 뒤에 한 번(되돌리기 기록은 잡을 때 — pointerdown · 화살표)
  }
  function ltGrab(el, e, held) {      // 막대를 잡은 손가락의 자리 → 값
    if (held) PBR_OPT.setDragging(true);
    var r = el.getBoundingClientRect(), v = clamp((e.clientX - r.left - 14) / Math.max(1, r.width - 28), 0, 1);
    if (el.dataset.ltx === 'sl') { slSet(v * 2, held); return; }      // 365번: 콤비도 0 ~ 2
    if (el.dataset.ltx === 'nla' || el.dataset.ltx === 'nlg' || el.dataset.ltx === 'nly') { nlSet(el.dataset.ltx, v, held); return; }      // 378번 · 383번: 가로등 높이 · 세기 · 좌우
    if (LT.km === 'b') {
      var bv = ltBrV(v); if (!held && Math.abs(bv - 1) < 0.035) bv = 1;      // 391번: 손을 뗄 때 기본 100% 눈금에 살짝 붙음
      LT.br = bv;
    } else {
      LT.k = clamp(Math.floor(v * 6), 0, 5);
    }
    LT.dirty = true; if (!ltIsOn() && !LT.cove) { LT.on = true; LT.touched = true; }      // 389번 · 391번: 둘 다 꺼져 있을 때만 메인등 켜기(커튼박스 간접등 단독 무드등 유지)
    ltPaint(); ltGo();
  }
  function on(type, fn, opt) { root.addEventListener(type, fn, opt); }      // 귀는 root에만 — 닫으면 root가 화면에서 떨어져 아무것도 듣지 않는다
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // ───── 색 (Lab) ─────
  function hex2rgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function rgb2lab(c) {
    var v = c.map(function (x) { x /= 255; return x > 0.04045 ? Math.pow((x + 0.055) / 1.055, 2.4) : x / 12.92; });
    var X = (v[0] * 0.4124564 + v[1] * 0.3575761 + v[2] * 0.1804375) / 0.95047;
    var Y = (v[0] * 0.2126729 + v[1] * 0.7151522 + v[2] * 0.0721750);
    var Z = (v[0] * 0.0193339 + v[1] * 0.1191920 + v[2] * 0.9503041) / 1.08883;
    function f(t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; }
    var fx = f(X), fy = f(Y), fz = f(Z);
    return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
  }
  function lab2hex(l) {
    var fy = (l.L + 16) / 116, fx = l.a / 500 + fy, fz = fy - l.b / 200;
    function fi(t) { var t3 = t * t * t; return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787; }
    var X = fi(fx) * 0.95047, Y = fi(fy), Z = fi(fz) * 1.08883;
    var rgb = [X * 3.2404542 + Y * -1.5371385 + Z * -0.4985314, X * -0.9692660 + Y * 1.8760108 + Z * 0.0415560, X * 0.0556434 + Y * -0.2040259 + Z * 1.0572252];
    return '#' + rgb.map(function (x) {
      x = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
      return Math.max(0, Math.min(255, Math.round(x * 255))).toString(16).padStart(2, '0');
    }).join('');
  }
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
    aircon:  { name: '에어컨',  w: 0.38, d: 0.30, h: 1.92, at: [9, -9] },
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
  function topic() { return ''; }      // 258번: 한 공간만 다룬다
  function title(k) {
    var tp = topic(), nm = HOST.name || A.type || '', bl = (A.kind || recKind()) === 'blind';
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
  function bandNow() { return (LAYER.blind && LAYER.blind.band) || BK.combi.band; }
  function bandPat() { var p = LAYER.blind && LAYER.blind.pat; return p && PAT_BAND[p.k] && BK[bkNow()].band ? p : null; }      // 385번: 콤비 무늬 모양 — 콤비로 걸렸을 때만
  function bandUv(g, list, w, b0, back, two) {      // 385번: 솔리드 띠마다 무늬 한 장을 맞춰 깐다 — list: [위, 아래, 잘리기 전 띠의 위, 띠 차례]. u: 띠 높이만큼마다 되풀이 · v: 띠 안 자리(위 0 → 아래 1). 뒤 겹은 거꾸로(원단이 밑대를 돌아 올라감)
    var U = [], tw = w / b0;
    list.forEach(function (q) {
      function v(y) { var s = clamp((y - q[2]) / b0, 0, 1); if (back) s = 1 - s; return 1 - (two ? ((q[3] % 2) + 0.004 + s * 0.992) / 2 : s); }      // 두 색은 반 칸 안쪽으로(옆 색이 번지지 않게)
      var vb = v(q[1]), vt = v(q[0]); U.push(0, vb, tw, vb, tw, vt, 0, vt);      // 꼭짓점 차례(bandGeo): 아래 둘 · 위 둘
    });
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  }
  var MTL = { pearl: [0.22, 0.30], hair: [0.28, 0.22] };      // 387번: 알루미늄 광택 보강 — 펄(넓고 은은한 진주빛) · 헤어라인(선명한 금속 반사)
  function metalK(kn, ph) {      // 날개 면의 빛나는 띠(꼭짓점 밝기 곱) — 금속 면이 창 · 천장 빛을 눈 쪽으로 되비추는 자리. 날개가 설수록(닫힘) 창 쪽 끝으로 옮겨 감. 금속이 아니면 늘 1
    var p = kn === 'alu' && LAYER.blind && LAYER.blind.pat, q = p && p.k === 'metal' ? MTL[p.m] : null, c;
    if (!q) { var one = function () { return 1; }; one.seg = one; return one; }
    c = clamp(0.25 + 0.55 * Math.abs(ph) / SLCLOSE, 0.1, 0.9);
    function f(u) { var d = (u - c) / q[1]; return 1 + q[0] * Math.exp(-d * d); }
    f.seg = function (a, b) { var s = 0, i; for (i = 0; i <= 8; i++) s += f(a + (b - a) * i / 8); return s / 9; };      // 구간 평균(멈춘 그림 — 띠가 굵어 꼭짓점 몇 개로는 광택이 빠짐)
    return f;
  }
  var PERF_OPEN = 0.23;      // 385번: 타공 — 지름 1 mm 구멍이 1 mm 간격으로 줄마다 어긋나게(벌집처럼) 뚫린 자리의 구멍 몫
  function perfOpen() {      // 날개 면 전체의 구멍 몫 — T 01 ~ 04는 살 폭 24 mm 가운데 타공 띠(z의 홀수 차례)만
    var p = LAYER.blind && LAYER.blind.pat, t = 0, o = 0, i;
    if (!p || p.k !== 'perf' || bkNow() !== 'alu') return 0;
    if (!p.z) return PERF_OPEN;
    for (i = 0; i < p.z.length; i++) { t += p.z[i]; if (i % 2) o += p.z[i]; }
    return t ? PERF_OPEN * o / t : 0;
  }
  // 297번: 날개 간격 — 원단에 날개 폭(mm)이 있으면 폭 ÷ SLAT.w(닫으면 조금씩 겹치는 몫, 시안 값 — 실제 간격은 사장님께 여쭘), 없으면 지금 그대로(BK의 살 간격)
  function slatP(kn) { if (kn === 'wood' && C.slat35) return 0.035 / SLAT.wood.w; var w = LAYER.blind && LAYER.blind.slat; return w && SLAT[kn] ? w / SLAT[kn].w : BK[kn].slat; }      // 415번: 우드 35mm 슬랫 옵션
  function slatMm(kn) { if (kn === 'wood') return C.slat35 ? 35 : Math.round((LAYER.blind && LAYER.blind.slat ? LAYER.blind.slat : 0.05) * 1000); return Math.round((LAYER.blind && LAYER.blind.slat ? LAYER.blind.slat : BK[kn].slat * SLAT[kn].w) * 1000); }      // 장에 보이는 날개 폭(mm) · 415번
  var SLCLOSE = 75 * Math.PI / 180, SLK = [0.93, 0.965, 0.9, 0.975], BACKK = 0.95;      // 닫힌 살의 기울기 · 밝기(아랫면 · 앞 테두리 · 뒤 테두리와 뒤 띠 · 앞 띠) · 콤비 뒤 겹의 밝기 — 주름이 쓰는 정도까지만
  var SLITS = { slat: [[0, '아래로 닫힘'], [0.5, '아래로 반쯤'], [1, '열림'], [1.5, '위로 반쯤'], [2, '위로 닫힘']], band: [[0, '닫힘'], [1, '열림']] };      // 빛 조절 줄 — 살은 셋, 콤비는 둘(겹치지 않음 · 겹침)
  function slitKind() { var k = bkNow(); return SLAT[k] ? 'slat' : BK[k].band ? 'band' : null; }
  function blThru() { var k = slitKind(); return k === 'slat' ? (QUICK ? 0.8 * (1 - Math.abs(1 - clamp(SLV, 0, 2))) : ltSlat(ltSlatPh(), bkNow()).dir) : k === 'band' ? 0.35 * clamp(SLV, 0, 1) : 0; }      // 내린 블라인드를 지나 드는 빛
  function blOpen() { return C.open + (1 - C.open) * blThru(); }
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
  var C = { open: 0.55, pleat: 'wave', spleat: 'nabi' /* 373번: 속지 주름(nabi 나비 · wave 일반) */, openDir: 'both' /* 396번: 양쪽(both) / 한 장 왼쪽(left) / 한 장 오른쪽(right) */, bat: null, join: false, sz: {}, bl: {}, sl: null, sf: null, open0: null, slit: 0, lead: false, sopen: 0, dlead: false, tape: false, slat35: false /* 415번: 우드 35mm 슬랫 */, wround: false /* 415번: 우드 라운드 제작 */, lamp: 'cool', lt: null, nl: false, nla: 9, nlg: 1, nly: 0 /* 378번 · 383번 */, scn: 'apt', flr: null, side: null /* 386번: 앞쪽(a)·반대편(b) 수동 지정 */, scnHand: false, nlaHand: false, sash: '#FBFAF7', sashHand: false /* 384번: 창밖 · 층수 · 창틀 색 · 손대기 여부 */, mold: true, moldHand: false /* 408번(결정 #670): 천장·커튼박스 슬림 평몰딩 켜고 끄기 */, rail: true, railHand: false /* 410번(결정 #670): 창밖 3D 발코니 난간 켜고 끄기 */ };      // 366번: nl 바깥 밤빛(가로등 · 맞은편 동 불빛)을 켠 공간 — 처음은 꺼짐(결정 #569)      // slit(18판): 블라인드 빛 조절 0 닫힘 → 1 열림(우드 · 알루미늄은 살 기울기, 콤비는 두 겹의 겹침) · lead: 속지 밑단이 리드밴드인지(아니면 시접)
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
  function lockHint() {      // 391번: 잠긴 창문 · 가구를 건드리면 자물쇠 단추를 잠깐 강조
    var el = $('lock'); if (!el) return;
    el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
    clearTimeout(LOCK_T); LOCK_T = setTimeout(function () { if (el) el.classList.remove('pulse'); LOCK_T = 0; }, 500);
  }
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
  function showNote(msg, canUndo) {
    var el = $('note'); if (!el || !msg) return;
    clearTimeout(NOTE_T); clearTimeout(NOTE_H);
    if (canUndo) {
      el.classList.add('with-act');
      el.innerHTML = '<span>' + esc(msg) + '</span><button type="button" class="nact" id="r3d-note-undo">되돌리기</button>';
    } else {
      el.classList.remove('with-act');
      el.textContent = msg;
    }
    el.hidden = false;
    void el.offsetWidth; el.classList.add('on');
    NOTE_T = setTimeout(function () {
      if (el) { el.classList.remove('on'); NOTE_H = setTimeout(function () { if (el && !el.classList.contains('on')) { el.hidden = true; el.classList.remove('with-act'); } NOTE_H = 0; }, 220); }
      NOTE_T = 0;
    }, canUndo ? 5200 : 3600);
  }
  var V = { t: 0, az: 0.62, el: 0.6, yaw: 0, rad: 0, h: 0, hy: 0, c: 0, cy: 0, s: 0, ed: 1, ey: 1.30 };          // t: 0 위에서 내려다봄 → 1 눈높이 · h: 0 → 1 밑단 보기 · hy: 밑단 둘레로 돈 각 · c: 0 → 1 모서리 보기(415번) · cy: 모서리 둘레로 돈 각 · s: 0 → 1 속커튼 볼 때 창 앞으로 다가감 · ed: 383번 앞뒤 거리 · ey: 388번 눈높이(m)
  var EDMIN = 0.55, EDMAX = 1.85, EYHID = 0;
  var RISE = { k: 0 }, GLS = { k: 0 };                            // 벽이 서는 정도 · 창이 뚫리는 정도
  var FL = { w: 1, d: 1 }, SUNK = { k: 1 }, PATCH0 = 0, BUILD = false, BLD = false, BLDC = false, ENDV = false;      // 267번: ENDV 다 지어 눈높이로 내려온 때(한 번 더 '다음'이면 닫고 질문으로) · 263번: FL 바닥이 가로 · 세로로 펴진 정도(점 → 선 → 바닥) · SUNK 창으로 드는 빛(방향을 확인하면 0 → 1) · BUILD 공간 크기를 짓는 중 · BLD 공간 추가에서 짓기(build) · BLDC 폰에서 벽 · 바닥 색을 둘 다 잼
  var BMS = 0;      // 263번: 짓기에서 움직임 한 번 900 ms(0.6 ~ 1초, 결정 #410) — 0이면 예전 빠르기
  var SHARES = {}, ZONE = 0, sharesDirty = true, UNDO = [], UB = 0, STGK = '';      // 361번: UB = 지금 단계(측정 · 겉커튼 · 속커튼)에 이번에 들어올 때의 되돌리기 수 · STGK = 그 단계 — 뒤로는 UB 위의 것만 되돌린다
  // 공간들 — 폰에서 재 온 공간이 공간 화면에 미리 떠 있다(아직 안 한 모양). 공간 추가는 폰에서 안 잰 공간에만. LIVE: 지금 편집기에 열린 공간(공간 화면이면 -1)
  var SI = 0, LIVE = -1, DEF = null;      // 258번: 공간 화면은 앱의 것 — 여기서는 열린 공간 하나(LIVE 0 = 열림)
  var P = null;                                                   // 이 공간에 폰에서 재 온 값 — 아직 확인하지 않은 물음에 미리 깔린다
  function pre(k) { if (!P || answered(k)) return false; return k === 'color' ? P.wall != null && P.floor != null : k === 'fur' ? false : P[k] != null; }

  // ───── 크기가 바뀔 때 — 뚝 바뀌지 않고 부드럽게 옮겨 간다 ─────
  var GT = null, glideId = 0;      // GT: 옮겨 가는 중이면 닿을 크기
  var WMIN = 0.2;      // 창은 가로 · 세로 20 cm부터 — 주방 창(90 × 60)처럼 작은 창도 있다 (11-24 사장님)
  var RMAX = [15, 12, 6], POKMAX = 30;      // 큰 거실은 가로 6 ~ 10 m를 넘기도 한다 (11-24 사장님) · 272번: 셋째는 천장 높이 — 층고 높은 공간 4 · 6 m도 그대로(결정 #416, 전엔 3.0 m에서 잘림)
  var D0 = 11;      // [가로, 세로, 높이, 벽 넷의 커튼박스(깊이 · 앞뒤 폭), 창마다 넷…]
  function dims() { var a = [R.W, R.D, R.H]; BOXES.forEach(function (b) { a.push(b.h, b.d); }); WINS.forEach(function (w) { a.push(w.w, w.sill, w.top, w.x); }); return a; }
  function setDims(a) { R.W = a[0]; R.D = a[1]; R.H = a[2]; BOXES.forEach(function (b, i) { b.h = a[3 + i * 2]; b.d = a[4 + i * 2]; }); WINS.forEach(function (w, i) { var o = D0 + i * 4; if (a.length < o + 4) return; w.w = a[o]; w.sill = a[o + 1]; w.top = a[o + 2]; w.x = a[o + 3]; }); }
  function winsNow() { var g = GT; return WINS.map(function (w, i) { var o = D0 + i * 4; return g && g.length >= o + 4 ? { w: g[o], sill: g[o + 1], top: g[o + 2], x: g[o + 3], wall: w.wall, n: w.n || null } : { w: w.w, sill: w.sill, top: w.top, x: w.x, wall: w.wall, n: w.n || null }; }); }
  function glideStart() { var vis = dims(); if (GT && GT.length === vis.length) setDims(GT); return vis; }      // 바꾸기 전에 부른다 — 지금 보이는 크기를 돌려준다
  function glideStop() { if (GT) { glideId++; if (GT.length === dims().length) setDims(GT); GT = null; } }
  function glideGo(from) {
    var to = dims(), id = ++glideId;
    if (CALM || from.length !== to.length || !from.some(function (v, i) { return Math.abs(v - to[i]) > 0.0005; })) { GT = null; layout(); return; }      // 창 수가 바뀌면 바로
    GT = to; setDims(from); layout();
    tween(450, function (k) { if (id !== glideId) return; setDims(from.map(function (v, i) { return v + (to[i] - v) * k; })); layout(); },
      function () { if (id !== glideId) return; GT = null; setDims(to); layout(); sharesDirty = true; render(); });
  }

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
  function sheerMode() { var k = kindNow(); return S.step === 'cur' && S.part === 'sheer' && roomReady() && (k === 'double' || k === 'sheer'); }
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
  function sunDay(m) {      // 그 달 15일의 [해의 기울기(°), 시계 시간 − 태양시(시간), 한낮부터 해 질 때까지(시간)] (실수 달 보간 지원)
    var mc = clamp(m, 1, 12), i = Math.min(10, Math.floor(mc) - 1), f = mc - (i + 1), n = MOD[i] + (MOD[i + 1] - MOD[i]) * f;
    var R = Math.PI / 180, de = 23.44 * Math.sin(2 * Math.PI * (284 + n) / 365), B = 2 * Math.PI * (n - 81) / 364, eq = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);      // eq: 균시차(분)
    return [de, (135 - 126.98) / 15 - eq / 60, Math.acos(clamp(-Math.tan(37.5 * R) * Math.tan(de * R), -1, 1)) / R / 15];
  }
  function hrSpan(m) { var d = sunDay(m); return [Math.ceil((12 - d[2] + d[1]) * 2) / 2, Math.floor((12 + d[2] + d[1]) * 2) / 2]; }      // 그 달 해 뜬 뒤 첫 30분 ~ 해 지기 전 마지막 30분
  function sunSkyAt(m, h) {      // 390번: 달 m · 시계 시간 h의 서울 하늘 해 [방위(°, 남 0 · 서 +), 높이(°)]
    var R = Math.PI / 180, la = 37.5 * R, d = sunDay(m), de = d[0] * R, H = (h - d[1] - 12) * 15 * R;      // H: 태양시로 한낮부터 지난 각
    var el = Math.asin(Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(la) - Math.tan(de) * Math.cos(la));
    return [az / R, el / R];
  }
  function sunSky() { return sunSkyAt(moDraw(), hrDraw()); }      // 지금 그려지는 하늘의 해
  function sunWin(x) {      // 향 x의 창에 드는 해
    if (WAZ[x] == null) return null;
    var s = sunSky(), r = ((s[0] - WAZ[x]) % 360 + 540) % 360 - 180, c = Math.cos(r * Math.PI / 180);      // r: 창이 보는 쪽에서 해가 서쪽(+)으로 비낀 각
    return [clamp(-r, -70, 70), clamp(s[1], 2, 80), sm(0.05, 0.35, c) * sm(0, 4, s[1])];      // 아주 비스듬하거나 아주 높은 해는 그리는 각만 막음(곧바로 드는 몫은 그대로 줄어듦)
  }
  var SUNTC = [[1, 0.95, 0.88], [1, 0.99, 0.96], [1, 0.91, 0.78], [1, 0.74, 0.52]];      // 416번: 낮 햇빛 중립 보정(겨울·한낮 노리끼리함 해소, 노을 시간은 유지)
  function sunTone() {      // 380번 · 390번 · 416번: 겨울 한낮 고도(26~30°)도 중립 한낮 빛으로
    var e = sunSky()[1], w = sm(11, 14, hrDraw()), a = sm(12, 26, e), b = 1 - sm(2, 11, e);
    return [[0, 1, 2].map(function (i) { var lo = SUNTC[0][i] + (SUNTC[2][i] - SUNTC[0][i]) * w, x = lo + (SUNTC[1][i] - lo) * a; return x + (SUNTC[3][i] - x) * b; }), 0.95 + 0.05 * w - 0.2 * b];
  }
  var SUNT0 = { '남': 13.5, '서': 14, '동': 10.5, '북': 13.5 }, TMP = false;      // 416번: 기본 낮 시간을 중립 자연광 시간대로(12월 오후 4시 노을빛 기본 노출 방지)
  // 366번(결정 #569 · #570): 바깥 밤빛 — 밤에 창밖 가로등 · 맞은편 동 불빛이 드는 공간만 켠다(위 도구 줄 가로등 단추). 해 대신 같은 해 지도(360번)로 커튼 틈 · 밑단 아래로 드는 빛을 그리고, 천을 지나 빛나는 것 · 옆 · 아래로 새는 빛(293번)도 같은 빛으로
  //  NLD: [옆으로 기운 각, 높이](°) — 맞은편 높이의 불빛이 조금 위에서 거의 곧게 · NLC: 차갑고 옅은 빛 · NLG: 바닥에 떨어지는 빛의 세기 · NLB: 천이 빛나는 · 새는 빛의 세기. 모두 시안 값
  var NLD = [8, 9], NLC = [0.72, 0.82, 1], NLG = 0.75, NLB = 0.3;
  // 378번(결정 #617): 가로등 높이 · 세기는 공간마다(C.nla · C.nlg). NLA: 높이 막대 범위(°) — 아래에서 20°(높은 층 · 등이 아래, 빛이 천장으로) ~ 위에서 25°(낮은 층 · 등이 위, 빛이 바닥으로), 처음 9°(366번 그대로)
  //  NLS: 세기 막대 범위(배) — 처음 1(366번 그대로). 가로등 높이 8 m · 거리 15 m쯤이면 1층은 위에서 20°쯤, 5층은 아래에서 18°쯤
  var NLA = [-20, 25], NLS = [0.3, 1.7], NLY = [-55, 55], NLP = false;      // 383번: NLY 좌우(°, − = 왼쪽에서 · + = 오른쪽에서) · NLP: 작은 창이 열렸는지
  function nlS() { return clamp(+C.nlg || 1, NLS[0], NLS[1]); }
  function nlY() { return clamp(C.nly != null ? +C.nly : 0, NLY[0], NLY[1]); }
  function nlA() { return clamp(C.nla != null ? +C.nla : 9, NLA[0], NLA[1]); }
  function nlV(k) { return k === 'nly' ? (nlY() - NLY[0]) / (NLY[1] - NLY[0]) : k === 'nla' ? (nlA() - NLA[0]) / (NLA[1] - NLA[0]) : (nlS() - NLS[0]) / (NLS[1] - NLS[0]); }      // 막대 자리(0 ~ 1)
  function nlPaint() { ['nly', 'nla', 'nlg'].forEach(function (k) { var el = $(k); if (!el) return; el.style.setProperty('--p', nlV(k).toFixed(4)); el.setAttribute('aria-valuenow', Math.round(k === 'nly' ? nlY() : k === 'nla' ? nlA() : nlS() * 100)); }); }
  function nlOpen(b) {      // 작은 창 — 단추 바로 아래(방 그림 맨 위), 단추 가운데에 맞추되 방 그림 안에서
    NLP = !!b; if (NLP) scnOpen(false);
    var p = $('nlp'), t = $('nl'), st = $('stage'); if (t) t.setAttribute('aria-expanded', String(NLP)); if (!p) return; p.hidden = !NLP; if (!NLP) return; nlPaint();
    if (t && st) { var r = t.getBoundingClientRect(), s = st.getBoundingClientRect(); p.style.left = clamp(r.left + r.width / 2 - s.left - p.offsetWidth / 2, 8, Math.max(8, s.width - p.offsetWidth - 8)) + 'px'; }
  }
  function nlSet(k, v, held) {      // 막대를 옮기면 빛이 바로 따라온다 — 손을 떼면 처음 값 가까이에 살짝 붙는다
    v = clamp(v, 0, 1);
    var rng = k === 'nly' ? NLY : k === 'nla' ? NLA : NLS, x = rng[0] + (rng[1] - rng[0]) * v, x0 = k === 'nly' ? 0 : k === 'nla' ? 9 : 1;
    if (!held && Math.abs(x - x0) < (k === 'nly' ? 3 : k === 'nla' ? 1.5 : 0.05)) x = x0;
    if (k === 'nla') C.nlaHand = true;
    C[k] = Math.round(x * 100) / 100; nlPaint(); LT.sig = ''; if (kindNow() === 'blind') blindsGeo(); ltAll(); render(false);      // 블라인드면 콤비 띠 그림자 자리도 빛 높이를 따라감(365번)
  }
  // 384번 · 386번: 창밖 5종 A/B면 · 층수 4단계 · 창틀 색 제어 및 집 기본값(houseTaste) 저장
  var SCNP = false;
  function scnNow() { return scnDef(C.scn).k; }
  function tierNow() { return flrDef(C.flr).tier || 'mid'; }
  function peerDirKey(pr) {
    if (!pr || typeof pr !== 'object') return '';
    var d = pr.room3d && pr.room3d.A && Array.isArray(pr.room3d.A.dir) && pr.room3d.A.dir.length ? pr.room3d.A.dir : null;
    if (!d && typeof windowDirOf === 'function') d = windowDirOf(pr.windowDir);
    else if (!d && Array.isArray(pr.windowDir)) d = pr.windowDir;
    if (!d || !d.length) return '';
    var arr = [];
    d.forEach(function (x) { var w = DIRW[x]; if (w && arr.indexOf(w) < 0) arr.push(w); });
    return dirKey(arr);
  }
  function mainDirNow() {
    var ht = typeof getHouseTaste === 'function' ? getHouseTaste() : null;
    if (ht && ht.mainDir) return ht.mainDir;
    var peers = PEER.peers || [], i, dk;
    for (i = 0; i < peers.length; i++) {
      if (peers[i] && peers[i].name === '거실') { dk = peerDirKey(peers[i]); if (dk) return dk; }
    }
    for (i = 0; i < peers.length; i++) { dk = peerDirKey(peers[i]); if (dk) return dk; }
    return '';
  }
  function sideFor(o) {
    var c = o && o.C;
    if (c && (c.side === 'a' || c.side === 'b')) return c.side;
    var dk = dirKey((o && o.A && o.A.dir) || (o && o.P && o.P.dir)), md = mainDirNow();
    return dk && md && dk !== md ? 'b' : 'a';
  }
  function sideNow() {
    if (C.side === 'a' || C.side === 'b') return C.side;
    var dk = dirKey(A.dir || (P && P.dir)), md = mainDirNow();
    return dk && md && dk !== md ? 'b' : 'a';
  }
  function sashHexNow() { return hexOk(C.sash) || '#FBFAF7'; }
  function moldOnNow() { return C.mold !== false; }      // 408번: 옛 저장 방도 기본 평몰딩 켜짐
  function railOnNow() { return C.rail !== false; }      // 410번: 옛 저장 방도 기본 창밖 3D 난간 켜짐
  function applySash() {
    var hx = sashHexNow(), L0 = lab(hx).L;
    sashMat.color.set(hx);
    if (L0 < 40) { sashLineMat.color.set('#E6E2DA'); sashLineMat.opacity = 0.14; }      // 408번: 모형 만화선 완화
    else { sashLineMat.color.set(INK); sashLineMat.opacity = L0 < 65 ? 0.15 : 0.16; }
  }
  function sashOptsHtml() {
    var cur = sashHexNow().toLowerCase(), list = [];
    if (SASH_MEAS && hexOk(SASH_MEAS.hex)) list.push({ n: '측정 색', hex: SASH_MEAS.hex });
    SASH_COLS.forEach(function (o) { list.push(o); });
    return list.map(function (o) {
      var on = cur === o.hex.toLowerCase();
      return '<button type="button" class="sashopt' + (on ? ' on' : '') + '" data-sashpick="' + o.hex + '"><i class="sw" style="background:' + o.hex + '"></i><span>' + o.n + '</span></button>';
    }).join('');
  }
  function scnPaint() {
    var cur = scnNow(), flr = C.flr, sd = sideNow(), p = $('scnp'), sh = sashHexNow().toLowerCase(), mo = moldOnNow() ? '1' : '0', rl = railOnNow() ? '1' : '0';
    if (p) {
      [].forEach.call(p.querySelectorAll('[data-scnpick]'), function (el) { el.classList.toggle('on', el.dataset.scnpick === cur); });
      [].forEach.call(p.querySelectorAll('[data-flrpick]'), function (el) { el.classList.toggle('on', el.dataset.flrpick === flr); });
      [].forEach.call(p.querySelectorAll('[data-sidepick]'), function (el) { el.classList.toggle('on', el.dataset.sidepick === sd); });
      [].forEach.call(p.querySelectorAll('[data-moldpick]'), function (el) { el.classList.toggle('on', el.dataset.moldpick === mo); });      // 408번
      [].forEach.call(p.querySelectorAll('[data-railpick]'), function (el) { el.classList.toggle('on', el.dataset.railpick === rl); });      // 410번
      var scns = $('scns'); if (scns) scns.innerHTML = sashOptsHtml();
    }
    var b = $('scn'); if (b) b.classList.toggle('on', cur !== 'apt' || !!flr || sd === 'b' || sh !== '#fbfaf7' || !moldOnNow() || !railOnNow());
  }
  function scnOpen(b) {
    SCNP = !!b;
    if (SCNP) { nlOpen(false); tmOpen(false); lmOpen(false); }
    var p = $('scnp'), t = $('scn'), st = $('stage'); if (t) t.setAttribute('aria-expanded', String(SCNP)); if (!p) return; p.hidden = !SCNP; if (!SCNP) return; scnPaint();
    if (t && st) { var r = t.getBoundingClientRect(), s = st.getBoundingClientRect(); p.style.left = clamp(r.left + r.width / 2 - s.left - p.offsetWidth / 2, 8, Math.max(8, s.width - p.offsetWidth - 8)) + 'px'; }
  }
  function houseSyncOut(scn, flr, sash, mold, rail) {
    if (GUEST || QUICK || typeof getHouseTaste !== 'function') return;
    var ht = getHouseTaste(); if (!ht || typeof ht !== 'object') return;
    var dk = dirKey(A.dir || (P && P.dir));
    if (!ht.mainDir) { var md0 = mainDirNow() || dk; if (md0) ht.mainDir = md0; }
    if (flr) ht.floor = flr;
    if (sash && hexOk(sash)) ht.sash = hexOk(sash);
    if (typeof mold === 'boolean') ht.mold = mold;      // 408번: 같은 집 다른 방도 몰딩 선택 상속
    if (typeof rail === 'boolean') ht.rail = rail;      // 410번: 같은 집 다른 방도 창밖 3D 난간 선택 상속
    if (scn) {
      ht.view = scn;
      if (dk) { if (!ht.dirView || typeof ht.dirView !== 'object') ht.dirView = {}; ht.dirView[dk] = scn; }
    }
  }
  function setScene(k) {
    var sck = scnDef(k).k;
    C.scn = sck; C.scnHand = true; houseSyncOut(sck, null, null); sceneUse(sck);
    scnPaint(); paintHead(); if (S.step === 'measure') paintPanel();
    if (ALIVE) { portalSyncVis(); paintSheer(); ltAll(); sceneSync(); invalidate(); }
  }
  function setFloor(k) {
    var flk = flrDef(k).k; if (!flk) return;
    C.flr = flk; if (!C.nlaHand) C.nla = flrDef(flk).nla;
    houseSyncOut(null, flk, null); sceneUse(scnNow()); nlPaint(); LT.sig = ''; if (kindNow() === 'blind') blindsGeo();
    if (ALIVE) { portalSyncVis(); paintSheer(); ltAll(); sceneSync(); }
    scnPaint(); paintHead(); if (S.step === 'measure') paintPanel(); render(false);
  }
  function setSide(sd) {
    if (sd !== 'a' && sd !== 'b' && sd != null) return;
    C.side = sd; sceneUse(scnNow());
    scnPaint(); paintHead(); if (S.step === 'measure') paintPanel();
    if (ALIVE) { paintSheer(); ltAll(); sceneSync(); invalidate(); }
  }
  function setSash(hx) {
    var c = hexOk(hx); if (!c) return;
    C.sash = c; C.sashHand = true; applySash(); houseSyncOut(null, null, c);
    scnPaint(); paintHead(); if (S.step === 'measure') paintPanel();
    invalidate();
  }
  function setMold(on) {      // 408번(결정 #670): 천장·커튼박스 평몰딩 켜고 끄기
    C.mold = !!on; C.moldHand = true; houseSyncOut(null, null, null, C.mold);
    scnPaint(); if (ALIVE) { moldUpdate(); invalidate(); }
  }
  function setRail(on) {      // 410번(결정 #670): 창밖 3D 발코니 난간 켜고 끄기
    C.rail = !!on; C.railHand = true; houseSyncOut(null, null, null, null, C.rail);
    scnPaint(); if (ALIVE) { portalSyncVis(); invalidate(); }
  }
  function nlK() { return C.nl ? 1 - sm(NIGHT, 0.35, LT.out) : 0; }      // 바깥이 어두워질수록(흐린 날 눈금 아래부터) 드러난다
  var TMWH_H = 36, TM_PICK = { mo: 12, hr: 16, built: false }, TM_DRAG = null, DN_DRAG = null, DN_SKIP = 0;      // 390번: 휠 팝업 선택값 · 휠 마우스 드래그 · 달·해 스와이프 상태
  function tmNow() { return LT.hr != null ? LT.hr : ltDefHr(); }      // 390번: 00:00 ~ 23:30 전체 시계 시간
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
    var b = $('lttm'); if (!b) return; var n = tmFmt(LT.flow ? moDraw() : moNow(), LT.flow ? hrDraw() : tmNow(), false);
    if (b.textContent !== n) { b.textContent = n; b.setAttribute('aria-label', '시간 · ' + n); }
    b.hidden = false; b.classList.remove('dim');
  }
  function tmWheelStopDrag() {
    if (TM_DRAG) { if (TM_DRAG.el) TM_DRAG.el.classList.remove('drag'); TM_DRAG = null; }
  }
  function tmWheelBuild() {      // 390번: 달(1~12월) · 시간(00:00~23:30 48칸) 휠 항목 생성
    var wm = $('whmo'), wh = $('whhr'), i, h; if (!wm || !wh) return;
    if (!TM_PICK.built) {
      TM_PICK.built = true;
      var mh = '', hh = '';
      for (i = 1; i <= 12; i++) mh += '<div class="tmwi" role="option" aria-selected="false" data-wmo="' + i + '">' + i + '월</div>';
      for (i = 0; i < 48; i++) { h = i * 0.5; hh += '<div class="tmwi" role="option" aria-selected="false" data-whr="' + h + '"><i class="dot" aria-hidden="true"></i><span>' + tmFmt(12, h, true) + '</span></div>'; }
      wm.innerHTML = mh; wh.innerHTML = hh;
      var bindWheel = function (el, isMo) {
        var skipClickUntil = 0, lockUntil = 0;
        el.addEventListener('scroll', function () {
          if (performance.now() < lockUntil) return;      // 항목 클릭 smooth 스크롤 중엔 목표값 유지
          var idx = clamp(Math.round(el.scrollTop / TMWH_H), 0, isMo ? 11 : 47);
          if (isMo) { if (TM_PICK.mo !== idx + 1) { TM_PICK.mo = idx + 1; tmWheelMark(); } }
          else { var hv = idx * 0.5; if (TM_PICK.hr !== hv) { TM_PICK.hr = hv; tmWheelMark(); } }
        }, { passive: true });
        el.addEventListener('pointerdown', function (e) {
          if (e.pointerType === 'touch' || (e.pointerType === 'mouse' && e.button !== 0)) return;      // 터치는 네이티브 관성 스크롤, 우클릭 무시
          tmWheelStopDrag();
          TM_DRAG = { el: el, pid: e.pointerId, y0: e.clientY, s0: el.scrollTop, moved: false };
        });
        el.addEventListener('pointermove', function (e) {
          if (!TM_DRAG || TM_DRAG.pid !== e.pointerId || TM_DRAG.el !== el) return;
          var dy = e.clientY - TM_DRAG.y0;
          if (!TM_DRAG.moved && Math.abs(dy) > 4) {
            TM_DRAG.moved = true; el.classList.add('drag');
            try { el.setPointerCapture(e.pointerId); } catch (err) {}
          }
          if (TM_DRAG.moved) el.scrollTop = TM_DRAG.s0 - dy;
        });
        var endW = function (e) {
          if (!TM_DRAG || TM_DRAG.pid !== e.pointerId || TM_DRAG.el !== el) return;
          var moved = TM_DRAG.moved; tmWheelStopDrag();
          if (moved) {
            skipClickUntil = performance.now() + 260;
            var idx = clamp(Math.round(el.scrollTop / TMWH_H), 0, isMo ? 11 : 47);
            if (isMo) TM_PICK.mo = idx + 1; else TM_PICK.hr = idx * 0.5;
            tmWheelMark(); lockUntil = performance.now() + 260;
            el.scrollTo({ top: idx * TMWH_H, behavior: 'smooth' });
          }
        };
        el.addEventListener('pointerup', endW); el.addEventListener('pointercancel', endW);
        el.addEventListener('click', function (e) {
          if (performance.now() < skipClickUntil) { skipClickUntil = 0; return; }
          var it = e.target.closest('.tmwi'); if (!it) return;
          var idx = isMo ? (+it.dataset.wmo - 1) : Math.round(+it.dataset.whr * 2);
          if (isMo) TM_PICK.mo = idx + 1; else TM_PICK.hr = idx * 0.5;
          tmWheelMark(); lockUntil = performance.now() + 340;
          el.scrollTo({ top: idx * TMWH_H, behavior: 'smooth' });
        });
        el.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') { e.preventDefault(); tmOpen(false); return; }
          if (e.key === 'Enter') { e.preventDefault(); tmConfirm(); return; }
          var d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
          e.preventDefault();
          var cur = isMo ? (TM_PICK.mo - 1) : Math.round(TM_PICK.hr * 2), nx = clamp(cur + d, 0, isMo ? 11 : 47);
          if (isMo) TM_PICK.mo = nx + 1; else TM_PICK.hr = nx * 0.5;
          tmWheelMark(); el.scrollTop = nx * TMWH_H;
        });
      };
      bindWheel(wm, true); bindWheel(wh, false);
    }
  }
  function tmWheelMark() {      // 선택된 항목 강조(aria-selected 포함) + 그 달의 낮 시간대에 해 점 표시
    var wm = $('whmo'), wh = $('whhr'), sp = hrSpan(TM_PICK.mo); if (!wm || !wh) return;
    [].forEach.call(wm.children, function (el, i) {
      var on = i + 1 === TM_PICK.mo; el.classList.toggle('on', on); el.setAttribute('aria-selected', String(on));
    });
    [].forEach.call(wh.children, function (el, i) {
      var h = i * 0.5, on = Math.abs(h - TM_PICK.hr) < 0.01;
      el.classList.toggle('on', on); el.setAttribute('aria-selected', String(on));
      el.classList.toggle('day', h >= sp[0] && h <= sp[1]);
    });
  }
  function tmOpen(b) {
    TMP = !!b; if (TMP) scnOpen(false); else tmWheelStopDrag();
    var p = $('ltmp'), t = $('lttm'); if (t) t.setAttribute('aria-expanded', String(TMP));
    if (!p) return; p.hidden = !TMP;
    if (TMP) {
      tmWheelBuild();
      TM_PICK.mo = moNow(); TM_PICK.hr = tmNow();
      var wm = $('whmo'), wh = $('whhr');
      if (wm) wm.scrollTop = (TM_PICK.mo - 1) * TMWH_H;
      if (wh) wh.scrollTop = Math.round(TM_PICK.hr * 2) * TMWH_H;
      tmWheelMark();
    }
  }
  function tmTap() { tmOpen(!TMP); }
  function tmConfirm() { var m = TM_PICK.mo, h = TM_PICK.hr; tmOpen(false); tmGoTo(m, h, false); }      // 390번: 확인 시 팝업 닫고 스르르 흐름
  var SUNC = [1, 0.82, 0.6], SUNG = 1.3, SUNDF = 0.6;      // 햇빛 색(늦은 오후의 따뜻한 빛) · 세기 · 천이 퍼뜨린 빛의 몫 — '과하다 · 약하다'는 SUNG 하나로. 시안 값
  var SUN = { ok: renderer.capabilities.isWebGL2 !== false /* 367번: r163부터 이 칸이 없음(늘 WebGL2) */, on: false, dirty: true, sig: '', n: Math.min(2048, renderer.capabilities.maxTextureSize), d: new THREE.Vector3(0, -0.44, 0.9), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60), lit: [false, false, false, false], tm: {} };
  SUN.D = new THREE.WebGLRenderTarget(SUN.n, SUN.n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  SUN.T = new THREE.WebGLRenderTarget(SUN.n / 2, SUN.n / 2, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });      // 작은 판(밉맵)을 같이 — 천이 퍼뜨린 빛은 흐린 판에서 읽는다
  SUN.cam.layers.set(0); SUN.cam.layers.enable(4);      // 방(0번 층)과 창 · 커튼 · 블라인드(4번 층) — 넓이를 재는 층(1 ~ 3)은 안 본다
  SUN.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); SUN.none = new THREE.MeshBasicMaterial({ visible: false });
  SUN.bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  var SUNU = { uSunD: { value: SUN.D.texture }, uSunT: { value: SUN.T.texture }, uSunMat: { value: new THREE.Matrix4() }, uSunL: { value: new THREE.Vector3(0, 0.44, -0.9) }, uSunC: { value: new THREE.Vector3() }, uSunM: { value: new THREE.Vector3(1, 1, 1) }, uSunTx: { value: 1 / SUN.n }, uSunB: { value: 0.01 }, uSunBL: { value: 4 }, uSunZ: { value: 0.0003 }, uSunBox: { value: new THREE.Vector3(9, 9, 9) } };
  function sunRecv(m) { m.userData.sunR = true; return m; }      // 해를 받는 재료 — 바닥 · 벽 면 · 벽 몸 · 걸레받이 · 가구(방 안 상자 안쪽만 — uSunBox). 재료는 그대로 두고 햇빛 판(sunTwin)을 따로 그린다
  function sunTwin(m) {      // 햇빛 판 — 같은 색 · 그림으로, 해가 닿는 만큼만 더한다(더하기 섞기). 방 밝기를 곱한 뒤에 그려서 어두운 방에서도 빛줄기가 밝다
    var t = m.userData.sunT;
    if (!t) { t = m.userData.sunT = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); t.onBeforeCompile = sunCompile; if (m.isMeshLambertMaterial) t.defines = { LMFK: LMFUR }; }      // 377번: 가구(명암 재료)만 천장 등빛을 LMFUR배로
    t.color.copy(m.color); if (t.map !== m.map) { t.map = m.map || null; t.needsUpdate = true; }
    t.side = m.side; t.polygonOffset = m.polygonOffset; t.polygonOffsetFactor = m.polygonOffsetFactor; t.polygonOffsetUnits = m.polygonOffsetUnits;
    return t;
  }
  var LMFUR = '0.6';      // 377번: 가구에 더하는 천장 등빛(1이면 벽 · 바닥과 같음) — 등을 켠 밤에 가구 윗면 · 얇은 받침 윗면이 하얗게 타서 흰 줄처럼 보이지 않게. 시안 값('과하다 · 약하다'는 이 값 하나로, 소수로 적음)
  function sunCompile(sh) {
    for (var k in SUNU) sh.uniforms[k] = SUNU[k]; for (k in LMPU) sh.uniforms[k] = LMPU[k];      // 362번: 천장 등도 같은 판에서 더한다
    sh.vertexShader = 'varying vec3 vSunW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tvSunW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = '#ifndef LMFK\n#define LMFK 1.0\n#endif\n' + sunGL() + sh.fragmentShader.replace('#include <opaque_fragment>' /* 367번: r154부터 이 자리 이름 */, 'vec3 sunA = diffuseColor.rgb * (sunAt() + LMFK * lmAt(vSunW, normalize(cross(dFdx(vSunW), dFdy(vSunW))))), sunB = outgoingLight * uSunM;\n\tgl_FragColor = vec4(sunF(sunB + sunA) - sunF(sunB), 1.0);');      // 바탕(방 밝기를 곱한 색) 위에 더할 몫만 — 362번: 햇빛 + 천장 등빛
  }
  function sunGL() {      // 362번: 해 지도 · 천장 등을 읽는 글 — 햇빛 판과 천(커튼 · 블라인드)이 같이 쓴다
    return 'uniform sampler2D uSunD;\nuniform sampler2D uSunT;\nuniform mat4 uSunMat;\nuniform vec3 uSunL;\nuniform vec3 uSunC;\nuniform vec3 uSunM;\nuniform float uSunTx;\nuniform float uSunB;\nuniform float uSunBL;\nuniform float uSunZ;\nuniform vec3 uSunBox;\nvarying vec3 vSunW;\n'
      + 'float sunDep(vec2 u) { return dot(texture2D(uSunD, u), vec4(255.0 / 256.0, 255.0 / 65536.0, 255.0 / 16777216.0, 1.0 / 16777216.0)); }\n'      // 367번: r16x부터 깊이를 담는 순서가 뒤집힘
      + 'vec3 sunAt() {\n'
      + '\tif (uSunC.r + uSunC.g + uSunC.b < 0.001 || abs(vSunW.x) > uSunBox.x || abs(vSunW.z) > uSunBox.y || vSunW.y > uSunBox.z) return vec3(0.0);\n'      // 방 안만 — 잘라 보이는 벽 윗면 · 끝면에는 해가 들지 않는다
      + '\tvec3 n = normalize(cross(dFdx(vSunW), dFdy(vSunW)));\n'      // 면이 보는 쪽(눈 쪽) — 해를 등진 면은 받지 않는다
      + '\tfloat ndl = dot(n, uSunL);\n'
      + '\tif (ndl <= 0.0) return vec3(0.0);\n'
      + '\tvec3 s = (uSunMat * vec4(vSunW + n * 0.012, 1.0)).xyz;\n'
      + '\tif (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0 || s.z > 1.0) return vec3(0.0);\n'
      + '\tfloat lit = 0.0;\n'
      + '\tfor (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) lit += step(s.z - uSunZ, sunDep(s.xy + vec2(float(i), float(j)) * uSunTx));\n'
      + '\tlit /= 9.0;\n'
      + '\tif (lit < 0.001) return vec3(0.0);\n'
      + '\tvec2 tx = vec2(uSunTx * 2.0);\n'
      + '\tfloat dr = 0.25 * (textureLod(uSunT, s.xy + tx * vec2(0.5, 0.5), 0.0).r + textureLod(uSunT, s.xy + tx * vec2(-0.5, 0.5), 0.0).r + textureLod(uSunT, s.xy + tx * vec2(0.5, -0.5), 0.0).r + textureLod(uSunT, s.xy + tx * vec2(-0.5, -0.5), 0.0).r);\n'
      + '\tfloat df = 0.0;\n'
      + '\tfor (int i = 0; i < 6; i++) { float a = float(i) * 1.0472; vec4 t = textureLod(uSunT, s.xy + vec2(cos(a), sin(a)) * uSunB, uSunBL); df += t.g - t.r; }\n'
      + '\tdf /= 6.0;\n'
      + '\treturn uSunC * lit * ndl * (dr + ' + SUNDF.toFixed(2) + ' * df);\n'
      + '}\n'
      + 'vec3 sunF(vec3 x) { return mix(x, 0.85 + 0.15 * (1.0 - exp(-(x - 0.85) / 0.15)), step(vec3(0.85), x)); }\n'      // 밝은 곳이 하얗게 날아가지 않게 — 0.85 위만 부드럽게 눌러 준다
      + LMGL;
  }
  function sunPlan() {      // 해의 자리 — 창 방향(둘이면 가운데) · 해가 드는 벽(창이 가장 넓은 벽)
    var d = A.dir && A.dir.length ? A.dir : ['남'], yaw = 0, el = 0, p = 0, n = 0, wa = [0, 0, 0, 0], wall = 0, i;
    d.forEach(function (x) { var q = sunWin(x); /* 378번: 실제 해(시간 · 계절) */ if (!q) return; p += q[2]; if (q[2] > 0) { yaw += q[0]; el += q[1]; n++; } });
    if (n) { yaw /= n; el /= n; } else el = 24;
    WINS.forEach(function (w) { wa[w.wall] += w.w * (w.top - w.sill); });
    for (i = 1; i < 4; i++) if (wa[i] > wa[wall] + 0.0001) wall = i;
    return { yaw: yaw * Math.PI / 180, el: el * Math.PI / 180, p: p / d.length, wall: wall };      // 390번: 순수 태양 결과만 반환(가로등은 sunSync에서 nite 판정 후 적용)
  }
  function sunSync() {      // 해의 세기 · 방향 — 그리기 전마다(가볍다). 방향이 바뀌면 해 지도를 다시
    var q = sunPlan(), live = SUN.ok && ALIVE && !QUICK && LIVE >= 0 && STEPS.indexOf(S.step) >= 0 && WINS.length > 0;
    var k = live ? wxSunF(LT.wxv) * sm(NIGHT, 0.22, LT.out) * q.p * SUNK.k * GLS.k * RISE.k : 0, nw = WALLS[q.wall].n, rt = new THREE.Vector3(nw.z, 0, -nw.x);      // 390번: 날씨 3단계 × 낮 기운 × 순수 태양(q.p)
    var nk = live ? nlK() * SUNK.k * GLS.k * RISE.k : 0, nite = nk > k;
    if (nite) { k = nk; q = { yaw: (C.nly != null ? -nlY() : NLD[0]) * Math.PI / 180, el: nlA() * Math.PI / 180, p: 1, wall: q.wall }; }      // 366번 · 378번 · 383번 · 390번: 가로등 밤빛이 우세할 때만 가로등 각도 채택
    SUN.on = k > 0.002;
    var tn = nite ? null : sunTone(), sc = nite ? NLC : tn[0], sg = nite ? NLG * nlS() /* 378번 */ : SUNG * tn[1];      // 366번: 밤빛은 차갑고 옅게      // 380번: 햇빛 색 · 세기는 해 높이에 따라(sunTone)
    SUNU.uSunC.value.set(sc[0] * sg * k, sc[1] * sg * k, sc[2] * sg * k);
    var h = Math.cos(q.el), sig = [q.wall, q.yaw.toFixed(4), q.el.toFixed(4), RISE.k.toFixed(3), GLS.k.toFixed(3), FL.w, FL.d, roomReady() ? 1 : 0 /* 391번 */, kindNow(), lvNow(), bkNow(), S.hideFur, furRoot.visible].join('|');      // 393번: 0.0001 rad 정밀도로 부드러운 시간 흐름 추적
    if (sig !== SUN.sig) { SUN.sig = sig; SUN.dirty = true; SUN.d.copy(nw).multiplyScalar(h * Math.cos(q.yaw)).addScaledVector(rt, h * Math.sin(q.yaw)).setY(-Math.sin(q.el)).normalize(); SUNU.uSunL.value.copy(SUN.d).negate(); }
    SUNU.uSunM.value.set(LAMPV[0], LAMPV[1], LAMPV[2]);
    lmSync();      // 362번
  }
  function sunTMat(r, g) {      // 천을 지나는 빛을 해 지도에 곱해 넣는 재료(값마다 하나)
    var key = r.toFixed(2) + '|' + g.toFixed(2);
    if (!SUN.tm[key]) SUN.tm[key] = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, 1), blending: THREE.MultiplyBlending, premultipliedAlpha: true /* 367번: 새 판은 곱하기 섞기에 이것이 있어야 함 */, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    return SUN.tm[key];
  }
  function sunTList() {      // 해가 드는 벽의 천 — [그리는 판, 곧바로 지나는 몫, 퍼뜨려 지나는 몫]
    var L = [], k = roomReady() ? kindNow() : null, key, o;      // 391번: 벽 · 바닥 색을 정해 커튼이 실제로 걸리기 전에는 햇빛 그림자에 커튼을 넣지 않음
    if (!k) return L;
    for (key in POOL) {
      o = POOL[key]; if (!o.live) continue;
      if (o.kind === 'set') {
        var gi = +key.slice(1), gr = groups()[gi]; if (!gr || !SUN.lit[gr.wall]) continue;
        if (k === 'double' || k === 'drape') { var td = 0.5 * ltDT(gi), odS = C.openDir === 'left' || C.openDir === 'right' ? C.openDir : 'both'; if (odS !== 'right') L.push([o.l.m, 0, td]); if (odS !== 'left') L.push([o.r.m, 0, td]); }      // 396번: 한 장이면 보이는 쪽 자락만 그림자
        if (k === 'double' || k === 'sheer') { var ts = LTST[lvOf(gi)]; var sq = shSun(gi, ts); L.push([o.sh, sq[0], sq[1]], [o.shH, sq[0], sq[1]]); }      // #196 결정 #583: 속지는 빛을 퍼뜨린다 — 곧바로 지나는 몫 · 번져 지나는 몫을 비침마다      // 속커튼은 거의 다 퍼뜨린다(쉬폰 — 바닥에 창 모양이 흐리게)
      } else if (o.kind === 'blind' && k === 'blind') {
        var j = +key.slice(1), w = WINS[j]; if (!w || !SUN.lit[w.wall]) continue;
        var f = LAYER.blind, dark = !!(f && f.blackout === 'full'), kn = bkNow();
        if (SLAT[kn]) continue;      // 우드 · 알루미늄 날개는 빛을 막는 것(해 지도의 거리)
        if (BK[kn].band) { var so = dark ? 0 : LTB.solid; L.push([o.m, 0, so], [o.sm, 0, so], [o.m2, dark ? 0 : 0.3, dark ? 0 : LTB.sheer], [o.m4, dark ? 0 : 0.3, dark ? 0 : LTB.sheer]); }
        else L.push([o.m, 0, dark ? 0 : Math.min(1, LTB.roll * 1.6)]);
      }
    }
    return L;
  }
  function sunMaps() {      // 해 지도 둘을 그린다 — 보는 자리 때문에 걷어 둔 벽 · 천장도 빛은 막는다. 재료를 잠깐 바꿔 그리고 되돌린다(숨기면 그 안의 날개까지 숨어서)
    SUN.dirty = false;
    var W = R.W, D = R.D, H = R.H, c = new THREE.Vector3(0, H / 2, 0), cam = SUN.cam, i, v = new THREE.Vector3(), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    WALLS.forEach(function (w, i) { SUN.lit[i] = w.n.dot(SUN.d) > 0.05; });
    cam.position.copy(c).addScaledVector(SUN.d, -30); cam.up.set(0, 1, 0); if (Math.abs(SUN.d.y) > 0.98) cam.up.set(0, 0, 1); cam.lookAt(c); cam.updateMatrixWorld();
    for (i = 0; i < 8; i++) {      // 방 상자의 귀 여덟 — 해에서 본 넓이
      v.set((i & 1 ? 1 : -1) * (W / 2 + 0.4), i & 2 ? H + 0.5 : -0.05, (i & 4 ? 1 : -1) * (D / 2 + 0.4)).applyMatrix4(cam.matrixWorldInverse);
      mn = [Math.min(mn[0], v.x), Math.min(mn[1], v.y), Math.min(mn[2], v.z)]; mx = [Math.max(mx[0], v.x), Math.max(mx[1], v.y), Math.max(mx[2], v.z)];
    }
    cam.left = mn[0]; cam.right = mx[0]; cam.bottom = mn[1]; cam.top = mx[1]; cam.near = Math.max(0.01, -mx[2] - 0.5); cam.far = -mn[2] + 0.5; cam.updateProjectionMatrix();
    SUNU.uSunBox.value.set(W / 2 + 0.015, D / 2 + 0.015, H + 0.01);
    SUNU.uSunMat.value.copy(SUN.bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    SUNU.uSunTx.value = 1 / SUN.n; SUNU.uSunZ.value = 0.006 / (cam.far - cam.near); var span = Math.max(0.1, mx[0] - mn[0], mx[1] - mn[1]); SUNU.uSunB.value = 0.18 / span; SUNU.uSunBL.value = Math.log2(Math.max(1, 0.25 / span * SUN.n / 2));      // 천이 퍼뜨린 빛은 30 cm쯤 번진다(흐린 판 + 둘레 여섯 곳) — 천이 빛을 넓게 흩는다
    var vis = [], T = sunTList(), tset = new Map(), cc = new THREE.Color(), ca = renderer.getClearAlpha(), ms = [];
    function hv(o, b) { vis.push([o, o.visible]); o.visible = b; }
    T.forEach(function (q) { if (q[0]) tset.set(q[0], q); });
    WALLS.forEach(function (w, i) { [w.vis, WG[i]].forEach(function (o) { if (!o.visible) hv(o, true); }); });
    if (!ceil.visible) hv(ceil, true);
    scene.traverse(function (o) {      // 1 빛을 막는 것 · 2 천(해가 드는 벽) · 0 안 그림(선 · 유리 · 옅은 판 · 숨긴 재료)
      if (o.isLine || o.isPoints || o.isSprite) { if (o.visible) hv(o, false); return; }
      if (!o.isMesh) return;
      var m = o.material, q = tset.get(o);
      ms.push([o, m, q ? 2 : (!m || m.visible === false || o.userData.noSun || (m.transparent && (m.opacity < 0.99 || m.depthWrite === false))) ? 0 : 1, q]);
      if (q && !o.visible) hv(o, true);
    });
    renderer.getClearColor(cc);
    ms.forEach(function (q) { q[0].material = q[2] === 1 ? SUN.depth : SUN.none; });
    renderer.setRenderTarget(SUN.D); renderer.setClearColor(0xffffff, 1); renderer.render(scene, cam);
    ms.forEach(function (q) { q[0].material = q[2] === 2 ? sunTMat(q[3][1], q[3][2]) : SUN.none; });      // 천을 지나는 빛 — 해가 드는 벽의 천만 곱해 넣는다
    renderer.setRenderTarget(SUN.T); renderer.render(scene, cam);
    ms.forEach(function (q) { q[0].material = q[1]; });
    for (i = vis.length - 1; i >= 0; i--) vis[i][0].visible = vis[i][1];
    renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); lmLit();      // 362번
  }
  // ───── 362번 · 389번(결정 #631): 천장 조명 5종 + 커튼박스 간접등 별도 스위치 — 천장에 등을 놓고 거리 · 각도로 밝기를 센다 ─────
  //  구성 다섯(LMCF): 0 둥근 사각 기본 방등 · 1 엣지등+벽면 포인트 매입등(2~4구) · 2 무메인등 평천장+양쪽 벽 2줄 월워싱 매입등(6~8구) · 3 우물천장 4면 간접등+다듬은 실링팬+절제된 매입등(4~6구) · 4 2줄 매립 블랙 마그네틱 레일등(스팟/라인 모듈)
  //  커튼박스 간접등(LT.cove): 어느 구성과도 조합 가능, 메인등 OFF 시 단독 무드등 점등 지원. 색온도는 빛 색 막대 공용
  var LMCF = [{ fill: 0.34, main: 3.1 }, { fill: 0.34, main: 2.25, down: 0.85 }, { fill: 0.33, down: 0.92 }, { fill: 0.34, down: 0.78, cove: 0.55, bounce: 1.55 }, { fill: 0.33, line: 0.65, spot: 0.86 }];
  var LMCOVE_FILL = 0.14, LMCOVE_P = 1.28;      // 389번: 커튼박스 간접등 반사 채움 · 줄 조명 세기(1 m당)
  var LMS = '0.3', LMG = 1, LMDROP = 0.12;
  // 381번: 줄 조명 — 등 자리 표에 두 칸(시작 · 끝)으로 넣고, 끝 칸은 세기 자리에 −(줄 셈 값). 셰이더는 줄 위에서 받는 자리에 가장 가까운 점을 빛 자리로 쓴다
  function LNK(k) { return k >= 1.25 ? 1.44 : 1.57; }      // 381번: 줄을 따라 더한 빛 — 비스듬히 오는 빛은 등 방향(k제곱) · 받는 면 방향만큼 약하다(k 1.5 → 1.44 · k 1 → 1.57, 점 등을 촘촘히 늘어놓아 더한 값과 같음)
  var LMLN = "\t\tif (uLmP[i].w < 0.0) continue;\n\t\tvec3 c = uLmP[i].xyz; float ln = 0.0, lf = 0.0;\n"
    + "\t\tif (float(i + 1) < uLmN && uLmP[i + 1].w < 0.0) { vec3 s = uLmP[i + 1].xyz - c; float sl = max(length(s), 0.0001); vec3 u = s / sl, pc = p - c; float tp = dot(pc, u), r = sqrt(max(dot(pc, pc) - tp * tp, 0.0) + " + LMS + "), a0 = atan(-tp / r), a1 = atan((sl - tp) / r);\n"
    + "\t\t\tln = -uLmP[i + 1].w / 1.5708 * ((a1 - a0) * 0.5 + (sin(2.0 * a1) - sin(2.0 * a0)) * 0.25) / r; lf = 1.0; c += u * clamp(tp, 0.0, sl); }\n";      // 381번(새 창 검토): 줄의 실제 길이만큼만 더함 — 줄 끝 · 먼 자리도 점 등을 촘촘히 늘어놓아 더한 값과 같게(∫cos² = θ/2 + sin2θ/4)      // LMS 등 바로 밑이 하얗게 타지 않게 · LMG 등빛 전체 세기('과하다 · 약하다'는 이 값 하나로) · LMDROP 우물천장 둘레가 내려온 깊이(m)
  var LMP = { ok: SUN.ok, on: false, n: 0, sig: '', open: false, root: new THREE.Group(), glow: new THREE.MeshBasicMaterial({ color: 0xffffff }), coveGlow: new THREE.MeshBasicMaterial({ color: 0xffffff }), coveG: null, wellG: null, mainHaloG: null, mainHaloMat: null, wellHaloMat: null, coveHaloMat: null, body: null, fan: null, trim: null, dark: null, darkE: null, mainE: [], coveE: [], glows: [] };      // 412번: 국소 빛 번짐 슬롯
  LMP.root.visible = false; scene.add(LMP.root);
  var LMPU = { uLmP: { value: [] }, uLmA: { value: [] }, uLmN: { value: 0 }, uLmC: { value: new THREE.Vector3() }, uLmBox: { value: new THREE.Vector3(9, 9, 9) } };
  (function () { for (var i = 0; i < 32; i++) { LMPU.uLmP.value.push(new THREE.Vector4()); LMPU.uLmA.value.push(new THREE.Vector4(0, -1, 0, 1)); } })();
  var LMGL = 'uniform vec4 uLmP[32];\nuniform vec4 uLmA[32];\nuniform float uLmN;\nuniform vec3 uLmC;\nuniform vec3 uLmBox;\n'
    + 'vec3 lmAt(vec3 p, vec3 n) {\n'
    + '\tif (uLmN < 0.5 || abs(p.x) > uLmBox.x || abs(p.z) > uLmBox.y || p.y > uLmBox.z) return vec3(0.0);\n'      // 방 안만(커튼박스 안 포함)
    + '\tfloat e = 0.0;\n'
    + '\tfor (int i = 0; i < 32; i++) {\n'
    + '\t\tif (float(i) >= uLmN) break;\n'
    + LMLN      // 381번: 줄 조명이면 줄에서 가장 가까운 자리(c) · 끝 칸은 건너뜀
    + '\t\tvec3 v = c - p; float d2 = dot(v, v); vec3 l = v * inversesqrt(d2 + 0.000001);\n'
    + '\t\te += uLmP[i].w * pow(max(dot(-l, uLmA[i].xyz), 0.0), uLmA[i].w) * max(dot(n, l), 0.0) * (lf > 0.5 ? ln : 1.0 / (d2 + ' + LMS + '));\n'
    + '\t}\n'
    + '\treturn uLmC * e;\n'
    + '}\n';
  // 365번: 블라인드 등빛 그림자 — 그림자 지도 없이 모양으로 바로 셈(무겁지 않게). 받는 자리에서 등 쪽으로 곧게 가다가
  //  콤비 뒷장(uLtSk 1): 앞장(블라인드 자리 z = uLtSh.w)을 지나는 높이가 앞 솔리드 띠([0, b0], 띠 차례 uLtSh.y)면 가림 · 위 상자(띠 위)도 가림
  //  우드 · 알루미늄(uLtSk 2): 제 날개 · 위 날개 둘의 판(가운데 uLtSh.x − (k + 0.5)p, 반폭 uLtSh.z, 기울기 uLtSh.w)에 걸리면 가림. 0.1 ~ 0.15는 천을 지나는 빛
  var CGAP = 0.022;      // 콤비 앞뒤 장 사이(밑대 두께) — 시안 값
  var LTSHGL = 'uniform float uLtSk;\nuniform vec4 uLtSh;\nuniform mat4 uLtSm;\n'
    + 'float ltShd(vec3 p, vec3 q) {\n'
    + '\tvec3 a = (uLtSm * vec4(p, 1.0)).xyz, d = (uLtSm * vec4(q, 1.0)).xyz - a;\n'
    + '\tif (uLtSk < 1.5) {\n'
    + '\t\tif (d.z < 0.0001) return 1.0;\n'
    + '\t\tfloat t = uLtSh.x - (a.y + d.y * (uLtSh.w - a.z) / d.z);\n'
    + '\t\tif (t < 0.0) return 0.15;\n'
    + '\t\tfloat f = mod(t, uLtSh.y);\n'
    + '\t\treturn 1.0 - 0.85 * smoothstep(-0.003, 0.003, f) * smoothstep(-0.003, 0.003, uLtSh.z - f);\n'
    + '\t}\n'
    + '\tfloat c = cos(uLtSh.w), s = sin(uLtSh.w), k = floor((uLtSh.x - a.y) / uLtSh.y), det = -c * d.y - s * d.z, sh = 1.0;\n'
    + '\tif (abs(det) < 0.000001) return 1.0;\n'
    + '\tfor (int j = 0; j < 3; j++) {\n'
    + '\t\tvec2 r = vec2(uLtSh.x - (k - float(j) + 0.5) * uLtSh.y - a.y, -a.z);\n'
    + '\t\tfloat t = (-c * r.x - s * r.y) / det, u = (d.y * r.y - d.z * r.x) / det;\n'
    + '\t\tif (t > 0.0008 && t < 1.0) sh = min(sh, 0.1 + 0.9 * smoothstep(uLtSh.z - 0.003, uLtSh.z + 0.003, abs(u)));\n'
    + '\t}\n'
    + '\treturn sh;\n'
    + '}\n'
    + 'vec3 lmAtS(vec3 p, vec3 n) {\n'
    + '\tif (uLtSk < 0.5) return lmAt(p, n);\n'
    + '\tif (uLmN < 0.5 || abs(p.x) > uLmBox.x || abs(p.z) > uLmBox.y || p.y > uLmBox.z) return vec3(0.0);\n'
    + '\tfloat e = 0.0;\n'
    + '\tfor (int i = 0; i < 32; i++) {\n'
    + '\t\tif (float(i) >= uLmN) break;\n'
    + LMLN      // 381번
    + '\t\tvec3 v = c - p; float d2 = dot(v, v); vec3 l = v * inversesqrt(d2 + 0.000001);\n'
    + '\t\te += uLmP[i].w * pow(max(dot(-l, uLmA[i].xyz), 0.0), uLmA[i].w) * max(dot(n, l), 0.0) * (lf > 0.5 ? ln : 1.0 / (d2 + ' + LMS + ')) * ltShd(p, c);\n'
    + '\t}\n'
    + '\treturn uLmC * e;\n'
    + '}\n';
  function lmCf() { return LT.cf != null ? LT.cf : A.type === '거실' ? 1 : 0; }
  function lmOpen(b) { LMP.open = !!b; if (LMP.open) scnOpen(false); var p = $('ltcfs'), t = $('ltcf'); if (p) p.hidden = !LMP.open; if (t) t.setAttribute('aria-expanded', String(LMP.open)); }
  function lmPick(i) { LT.cf = clamp(i, 0, 4); LT.dirty = true; if (!ltIsOn()) { LT.on = true; LT.touched = true; } lmOpen(false); LT.sig = ''; ltPaint(); ltGo(); }      // 389번: 5종 구성 선택 시 꺼져 있던 메인등 켜기
  function lmPaint() {      // 빛 조절 줄의 조명 구성 단추 — 지금 구성의 그림
    var w = root.querySelector('.lt .lcfw'), t = $('ltcf'), cf = lmCf(); if (!w || !t) return;
    w.hidden = !LMP.ok; if (t.dataset.cf !== String(cf)) { t.dataset.cf = cf; t.innerHTML = lmSvg(cf); t.setAttribute('aria-label', '조명 구성 · ' + LMN[cf]); }
    t.classList.toggle('on', ltIsOn()); [].forEach.call(root.querySelectorAll('[data-ltcf]'), function (b) { b.classList.toggle('on', +b.dataset.ltcf === cf); });
  }
  function lmBuild(cf) {      // 389번(결정 #631): 천장 조명 5종(메인등)과 커튼박스 간접등을 분리 생성 — 방 크기 · 커튼박스 · 구성이 바뀔 때만
    var W = R.W, D = R.D, H = R.H, q = LMCF[cf] || LMCF[0], E = [], CE = [], g = LMP.root, i;
    while (g.children.length) { var o = g.children.pop(); o.traverse(function (x) { if (x.geometry) x.geometry.dispose(); }); }
    LMP.glows.length = 0; LMP.mainE = E; LMP.coveE = CE; LMP.wellG = null;
    if (!LMP.body) {
      LMP.body = pbrStd('#F3F0EB', 0.94, { envMapIntensity: 0.08 }); LMP.trim = pbrStd('#DDD9D2', 0.95, { envMapIntensity: 0.06 }); LMP.fan = pbrStd('#EAE6DF', 0.65);      // 416번: 가로등 아래 반사 방지 무광 처리
      LMP.dark = pbrStd('#2A2826', 0.40, { metalness: 0.25 }); LMP.darkE = new THREE.LineBasicMaterial({ color: 0x161513, transparent: true, opacity: 0.28 });
      LMP.glow.toneMapped = false; LMP.coveGlow.toneMapped = false;
      var mkHaloRad = function () {
        var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31);
        gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.28, 'rgba(255,255,255,0.45)'); gr.addColorStop(0.65, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
      };
      var mkHaloLin = function () {
        var c = document.createElement('canvas'); c.width = 64; c.height = 64; var x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 64);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.18)'); gr.addColorStop(0.82, 'rgba(255,255,255,0.62)'); gr.addColorStop(1, 'rgba(255,255,255,0.96)');
        x.fillStyle = gr; x.fillRect(0, 0, 64, 64); x.globalCompositeOperation = 'destination-in';
        var gx = x.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(0.10, 'rgba(0,0,0,1)'); gx.addColorStop(0.90, 'rgba(0,0,0,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gx; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
      };
      var hRad = mkHaloRad(), hLin = mkHaloLin();
      LMP.mainHaloMat = new THREE.MeshBasicMaterial({ map: hRad, color: 0xfff0d8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      LMP.wellHaloMat = new THREE.MeshBasicMaterial({ map: hLin, color: 0xffe6be, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
      LMP.coveHaloMat = new THREE.MeshBasicMaterial({ map: hLin, color: 0xffe2b4, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    }
    var mhG = new THREE.Group(); g.add(mhG); LMP.mainHaloG = mhG;
    var bds = [0, 1, 2, 3].map(function (i) { var b = bx(i); return b.k > 0.001 ? b.d : 0; });
    var x0 = -W / 2 + bds[3], x1 = W / 2 - bds[1], z0 = -D / 2 + bds[0], z1 = D / 2 - bds[2], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, cw = x1 - x0, cd = z1 - z0, mn = Math.min(cw, cd);
    var winAlongZ = !WINS.some(function (w) { return w.wall === 0 || w.wall === 2; }) && WINS.some(function (w) { return w.wall === 1 || w.wall === 3; });      // 창이 옆 벽(1·3)에만 있으면 2줄 방향을 x축으로 맞춤
    function emTo(arr, x, y, z, p, a, k) { if (arr.length < 24) arr.push([x, y, z, p * LMG, a.x, a.y, a.z, k]); }
    function emLTo(arr, a, b, p, ax, k) { if (arr.length < 23) arr.push([a.x, a.y, a.z, p * LMG, ax.x, ax.y, ax.z, k], [b.x, b.y, b.z, -LNK(k), ax.x, ax.y, ax.z, k]); }
    function em(x, y, z, p, a, k) { emTo(E, x, y, z, p, a, k); }
    function emL(a, b, p, ax, k) { emLTo(E, a, b, p, ax, k); }
    function put(m, x, y, z, par) { m.position.set(x, y, z); m.raycast = function () {}; m.userData.noSun = true; (par || g).add(m); return m; }
    function glow(geo, x, y, z, mat, par) { var m = put(new THREE.Mesh(geo, mat || LMP.glow), x, y, z, par); m.rotation.x = Math.PI / 2; return m; }      // 403번: 단일 패스 통합
    function solid(geo, mat, x, y, z, ang, lmat, par) {
      var m = put(new THREE.Mesh(geo, mat), x, y, z, par);
      if (ang !== 0) { var e = lines(lmat || lineMat); e.geometry.dispose(); e.geometry = new THREE.EdgesGeometry(geo, ang || 22); m.add(e); e.raycast = function () {}; }
      return m;
    }
    function rrShape(w, h, r) {      // 둥근 모서리 사각형 평면(XY, 중심 0)
      var s = new THREE.Shape(), hw = w / 2, hh = h / 2, rr = Math.min(r, hw * 0.48, hh * 0.48);
      s.moveTo(-hw + rr, -hh); s.lineTo(hw - rr, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
      s.lineTo(hw, hh - rr); s.quadraticCurveTo(hw, hh, hw - rr, hh);
      s.lineTo(-hw + rr, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
      s.lineTo(-hw, -hh + rr); s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
      return s;
    }
    function downAt(x, y, z, p, k) {      // 슬림 3인치 매입등(외곽 화이트 트림 + 안쪽 깊이감 + 발광부 + 412번 천장 빛 번짐)
      em(x, y - 0.02, z, p, DN, k || 2.5);
      solid(new THREE.CylinderGeometry(0.052, 0.052, 0.005, 20), LMP.body, x, y - 0.0025, z, 35);
      put(new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.037, 0.006, 20), LMP.trim), x, y - 0.004, z);
      glow(new THREE.CircleGeometry(0.035, 20), x, y - 0.0085, z);
      var dh = glow(new THREE.PlaneGeometry(0.46, 0.46), x, y - 0.0025, z, LMP.mainHaloMat, mhG); dh.renderOrder = 1;
    }
    function sideRows(nEach, off, y, p, k, inset) {      // 양쪽 벽 2줄 매입등(창과 수직인 두 벽을 따라 나란히 · 소형 방 자동 축소)
      var pts = [], j, t, span = winAlongZ ? cw : cd, cross = winAlongZ ? cd : cw;
      var effOff = Math.min(off, Math.max(0.14, cross * 0.22)), effIn = Math.min(inset, Math.max(0.16, span * 0.25)), len = span - 2 * effIn;
      if (cross - 2 * effOff < 0.22 || (nEach > 1 && len < 0.2)) return;
      if (!winAlongZ) {
        var ax0 = x0 + effOff, ax1 = x1 - effOff;
        for (j = 0; j < nEach; j++) { t = nEach === 1 ? 0.5 : j / (nEach - 1); var pz = nEach === 1 ? cz : z0 + effIn + len * t; pts.push([ax0, pz], [ax1, pz]); }
      } else {
        var bz0 = z0 + effOff, bz1 = z1 - effOff;
        for (j = 0; j < nEach; j++) { t = nEach === 1 ? 0.5 : j / (nEach - 1); var px = nEach === 1 ? cx : x0 + effIn + len * t; pts.push([px, bz0], [px, bz1]); }
      }
      pts.forEach(function (pt) { downAt(pt[0], y, pt[1], p, k); });
    }
    var DN = new THREE.Vector3(0, -1, 0), UP0 = new THREE.Vector3(0, 1, 0);
    var pScale = (H * H + 0.3) / 6.06 * clamp(W * D / 16, 0.8, 1.4);

    if (cf === 0) {      // ① 둥근 모서리 사각 슬림 LED 방등 — 393번: 대형 공간(4.8 m↑ 2등 · 7.5 m↑ 3등) 자동 확장
      var alongX0 = cw >= cd, long0 = alongX0 ? cw : cd, short0 = alongX0 ? cd : cw;
      var nMain = long0 >= 7.5 ? 3 : long0 >= 4.8 ? 2 : 1;
      var cell0 = long0 / nMain;
      var mw0 = Math.min(clamp(cell0 * 0.22, 0.46, 0.72), Math.max(0.32, cell0 * 0.46));
      var md0 = Math.min(clamp(short0 * 0.17, 0.44, 0.62), Math.max(0.30, short0 * 0.46));
      var mw = alongX0 ? mw0 : md0, md = alongX0 ? md0 : mw0, mr = Math.min(mw, md) * 0.14, mh = 0.024;      // 416번: 두꺼운 테두리 제거 · 통 플라스틱 커버 LED 방등
      var pm0 = q.main * pScale * (1 + 0.14 * (nMain - 1)) / nMain;
      for (i = 0; i < nMain; i++) {
        var frac0 = nMain === 1 ? 0 : ((i + 0.5) / nMain - 0.5) * long0 * 0.86;
        var mx0 = cx + (alongX0 ? frac0 : 0), mz0 = cz + (alongX0 ? 0 : frac0);
        var colG = new THREE.ExtrudeGeometry(rrShape(mw - 0.024, md - 0.024, Math.max(0.016, mr - 0.012)), { depth: 0.004, bevelEnabled: false, curveSegments: 10 });
        var colM = put(new THREE.Mesh(colG, LMP.trim), mx0, H - 0.001, mz0); colM.rotation.x = Math.PI / 2;
        var covG = new THREE.ExtrudeGeometry(rrShape(mw, md, mr), { depth: mh, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 12 });
        var covM = solid(covG, LMP.glow, mx0, H - 0.006, mz0, 38); covM.rotation.x = Math.PI / 2;
        var mh0 = glow(new THREE.PlaneGeometry(mw * 1.75, md * 1.75), mx0, H - 0.003, mz0, LMP.mainHaloMat, mhG); mh0.renderOrder = 1;      // 412번
        em(mx0, H - 0.06, mz0, pm0, DN, 1); em(mx0, H - 0.09, mz0, pm0 * 0.11, UP0, 1);
      }
    } else if (cf === 1) {      // ② 엣지등(초슬림 직사각 LED, 대형 공간 2등) + 벽면 포인트 매입등(공간 길이 비례 2~12구)
      var cross1 = winAlongZ ? cd : cw, span1 = winAlongZ ? cw : cd;
      var off1 = Math.min(clamp(mn * 0.13, 0.36, 0.52), Math.max(0.16, cross1 * 0.20));
      var nEdge = span1 >= 5.6 ? 2 : 1, edgeStep = nEdge === 2 ? Math.min(span1 * 0.24, 1.55) : 0;
      var ew = Math.min(clamp(cross1 * 0.28, 0.68, 1.24), Math.max(0.32, cross1 - 2 * off1 - 0.24));
      var ed = Math.min(clamp(span1 / nEdge * 0.11, 0.28, 0.42), Math.max(0.22, span1 / nEdge * 0.26));
      var er = 0.020, eh = 0.018, ebz = 0.005, bxw = winAlongZ ? ed : ew, bzd = winAlongZ ? ew : ed;      // 416번: 엣지등 테두리 초슬림화
      var pm1 = q.main * pScale * (nEdge === 2 ? 1.15 / 2 : 1), hl = Math.max(0.14, ew * 0.42);
      for (i = 0; i < nEdge; i++) {
        var eo = nEdge === 2 ? (i === 0 ? -edgeStep : edgeStep) : 0;
        var ex1 = cx + (winAlongZ ? eo : 0), ez1 = cz + (winAlongZ ? 0 : eo);
        var ebG = new THREE.ExtrudeGeometry(rrShape(bxw, bzd, er), { depth: eh, bevelEnabled: false, curveSegments: 8 });
        var ebM = solid(ebG, LMP.body, ex1, H - 0.001, ez1, 28); ebM.rotation.x = Math.PI / 2;
        glow(new THREE.ShapeGeometry(rrShape(bxw - ebz * 2, bzd - ebz * 2, Math.max(0.01, er - ebz)), 8), ex1, H - eh - 0.003, ez1);
        var mh1 = glow(new THREE.PlaneGeometry(bxw * 1.65, bzd * 1.85), ex1, H - 0.0025, ez1, LMP.mainHaloMat, mhG); mh1.renderOrder = 1;      // 412번
        if (!winAlongZ) emL(new THREE.Vector3(ex1 - hl, H - 0.04, ez1), new THREE.Vector3(ex1 + hl, H - 0.04, ez1), pm1 / (2 * hl), DN, 1.1);
        else emL(new THREE.Vector3(ex1, H - 0.04, ez1 - hl), new THREE.Vector3(ex1, H - 0.04, ez1 + hl), pm1 / (2 * hl), DN, 1.1);
        em(ex1, H - 0.08, ez1, pm1 * 0.08, UP0, 1);
      }
      var nPt = clamp(Math.round(span1 / 1.4), 1, 6);      // 393번: 약 1.4 m 간격(2.8 m 2쌍=4구 · 4.5 m 3쌍=6구 · 6 m+ 4~5쌍=8~10구 · 8 m+ 6쌍=12구)
      sideRows(nPt, off1, H, q.down * (nPt === 1 ? 1.25 : clamp(2.6 / nPt, 0.62, 1.05)), 2.8, clamp(span1 * 0.16, 0.45, 0.85));
    } else if (cf === 2) {      // ③ 무메인등 평천장 + 양쪽 벽 2줄 월워싱 매입등(393번: 공간 길이 비례 4~14구)
      var span2 = winAlongZ ? cw : cd, nRow = clamp(Math.round(span2 / 1.12), 2, 7);      // 약 1.1 m 간격(3 m 3×2=6구 · 4.5 m 4×2=8구 · 6 m 5×2=10구 · 7.5 m+ 7×2=14구)
      sideRows(nRow, clamp(mn * 0.14, 0.38, 0.56), H, q.down * clamp(4 / nRow * 0.78 + 0.24, 0.64, 1.3), 2.3, clamp(span2 * 0.12, 0.42, 0.66));
    } else if (cf === 3) {      // ④ 393번: 우물천장 4면 간접등 + 우물 바깥 공간 비례 매입등(실링팬 제거 · 간접등 강화)
      var bw = clamp(mn * 0.16, 0.46, 0.80), c = LMDROP, ix0 = x0 + bw, ix1 = x1 - bw, iz0 = z0 + bw, iz1 = z1 - bw;
      if (ix1 - ix0 > 0.90 && iz1 - iz0 > 0.90) {
        solid(new THREE.BoxGeometry(cw, c, bw), ceilP.mat, cx, H - c / 2, z0 + bw / 2); solid(new THREE.BoxGeometry(cw, c, bw), ceilP.mat, cx, H - c / 2, z1 - bw / 2);
        solid(new THREE.BoxGeometry(bw, c, iz1 - iz0), ceilP.mat, x0 + bw / 2, H - c / 2, cz); solid(new THREE.BoxGeometry(bw, c, iz1 - iz0), ceilP.mat, x1 - bw / 2, H - c / 2, cz);
        var span3 = winAlongZ ? cw : cd, nWell = clamp(Math.round(span3 / 1.25), 2, 6);      // 393번: 공간 길이 비례 매입등(3.5 m 3쌍=6구 · 5 m 4쌍=8구 · 6.2 m 5쌍=10구 · 7.5 m+ 6쌍=12구)
        sideRows(nWell, bw / 2, H - c, q.down * clamp(3.2 / nWell * 0.78 + 0.24, 0.68, 1.25), 2.5, Math.max(bw * 0.82, clamp(span3 * 0.13, 0.48, 0.72)));
        var wg = new THREE.Group(); g.add(wg); LMP.wellG = wg;
        [[ix0, iz0, ix1, iz0, 0, 1], [ix0, iz1, ix1, iz1, 0, -1], [ix0, iz0, ix0, iz1, 1, 0], [ix1, iz0, ix1, iz1, -1, 0]].forEach(function (t) {      // 우물 안쪽 4면 간접등 줄 광원 + 선명한 간접 발광 띠
          var len = Math.hypot(t[2] - t[0], t[3] - t[1]), ax = new THREE.Vector3(t[4] * 0.75, 1, t[5] * 0.75).normalize();
          emL(new THREE.Vector3(t[0] + t[4] * 0.04, H - c + 0.02, t[1] + t[5] * 0.04), new THREE.Vector3(t[2] + t[4] * 0.04, H - c + 0.02, t[3] + t[5] * 0.04), q.cove * 1.28, ax, 1);
          var sg = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.1, len - 0.03), 0.028), LMP.glow);
          sg.position.set((t[0] + t[2]) / 2 + t[4] * 0.004, H - c + 0.024, (t[1] + t[3]) / 2 + t[5] * 0.004);
          sg.rotation.y = t[4] ? (t[4] > 0 ? Math.PI / 2 : -Math.PI / 2) : (t[5] > 0 ? 0 : Math.PI);
          sg.raycast = function () {}; sg.userData.noSun = true; wg.add(sg);
          var wh = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.1, len - 0.02), 0.36), LMP.wellHaloMat);      // 412번: 우물천장 안쪽 천장 빛 번짐
          wh.position.set((t[0] + t[2]) / 2 + t[4] * 0.18, H - 0.004, (t[1] + t[3]) / 2 + t[5] * 0.18);
          wh.rotation.order = 'YXZ'; wh.rotation.x = Math.PI / 2;
          wh.rotation.y = t[4] ? (t[4] > 0 ? Math.PI / 2 : -Math.PI / 2) : (t[5] > 0 ? 0 : Math.PI);
          wh.raycast = function () {}; wh.userData.noSun = true; wh.renderOrder = 1; wg.add(wh);
        });
        var wellArea = (ix1 - ix0) * (iz1 - iz0);
        em(cx, H - 0.02, cz, q.bounce * 1.18 * clamp(wellArea / 6, 0.72, 1.95), DN, 0.8);      // 실링팬 없이 넓게 되비추는 우물천장 간접 반사광
      } else sideRows(2, Math.min(0.50, mn / 4), H, q.down * 1.3, 2.4, clamp(mn * 0.22, 0.30, 0.65));      // 방이 아주 작아 우물이 안 나오면 절제된 매입등 4구
    } else if (cf === 4) {      // ⑤ 2줄 매립 블랙 마그네틱 레일등 — 393번: 대형 공간 길이에 맞춰 라인바(2~3) · 스팟(2~4) 확장
      var span4 = winAlongZ ? cw : cd, cross4 = winAlongZ ? cd : cw;
      var rx = Math.min(clamp(cross4 * 0.25, 0.54, 1.18), Math.max(0.18, cross4 / 2 - 0.14));
      var rl = Math.min(Math.max(0.45, span4 - 0.24), Math.max(0.45, span4 - clamp(span4 * 0.18, 0.80, 1.15)));
      var nBar = rl >= 4.2 ? 3 : 2;
      var barLen = nBar === 3 ? Math.min(clamp(rl * 0.16, 0.38, 0.68), rl * 0.18) : Math.min(clamp(rl * 0.22, 0.40, 0.72), rl * 0.24);
      var sRatios = nBar === 3 ? [-0.45, -0.15, 0.15, 0.45] : (rl >= 2.6 ? [-0.43, 0, 0.43] : [-0.42, 0.42]);
      var nSpot = sRatios.length;
      [-1, 1].forEach(function (side) {
        var trPos = (winAlongZ ? cz : cx) + side * rx, trCtr = winAlongZ ? cx : cz;
        // 매립형 블랙 레일 트랙
        var trGeo = winAlongZ ? new THREE.BoxGeometry(rl, 0.014, 0.044) : new THREE.BoxGeometry(0.044, 0.014, rl);
        solid(trGeo, LMP.dark, winAlongZ ? trCtr : trPos, H - 0.007, winAlongZ ? trPos : trCtr, 35, LMP.darkE);
        // 라인 확산 바 모듈 2~3개(레일 안쪽 flush 발광 바 + 줄 광원)
        for (i = 0; i < nBar; i++) {
          var bo = nBar === 3 ? (i - 1) * rl * 0.30 : (i === 0 ? -rl * 0.22 : rl * 0.22), bc = trCtr + bo;
          var bg = winAlongZ ? new THREE.PlaneGeometry(barLen, 0.022) : new THREE.PlaneGeometry(0.022, barLen);
          glow(bg, winAlongZ ? bc : trPos, H - 0.0155, winAlongZ ? trPos : bc);
          if (!winAlongZ) emL(new THREE.Vector3(trPos, H - 0.028, bc - barLen / 2), new THREE.Vector3(trPos, H - 0.028, bc + barLen / 2), q.line * (2 / nBar * 0.7 + 0.3), DN, 1.35);
          else emL(new THREE.Vector3(bc - barLen / 2, H - 0.028, trPos), new THREE.Vector3(bc + barLen / 2, H - 0.028, trPos), q.line * (2 / nBar * 0.7 + 0.3), DN, 1.35);
        }
        // 실린더 스팟 모듈 2~4개(라인 바와 절대 겹치지 않는 사이·바깥 간격에 배치)
        for (i = 0; i < nSpot; i++) {
          var so = sRatios[i] * rl;
          var sc = trCtr + so, sx = winAlongZ ? sc : trPos, sz = winAlongZ ? trPos : sc;
          var piv = new THREE.Group(); piv.position.set(sx, H - 0.014, sz); g.add(piv);
          var tilt = side * 0.28;
          if (!winAlongZ) piv.rotation.z = tilt; else piv.rotation.x = -tilt;
          solid(new THREE.CylinderGeometry(0.008, 0.008, 0.024, 10), LMP.dark, 0, -0.012, 0, 40, LMP.darkE, piv);
          solid(new THREE.CylinderGeometry(0.021, 0.022, 0.076, 14), LMP.dark, 0, -0.056, 0, 40, LMP.darkE, piv);
          glow(new THREE.CircleGeometry(0.016, 12), 0, -0.0955, 0, LMP.glow, piv);
          var ax = (!winAlongZ ? new THREE.Vector3(side * 0.42, -1, 0) : new THREE.Vector3(0, -1, side * 0.42)).normalize();
          em(sx, H - 0.09, sz, q.spot * clamp(2.8 / nSpot, 0.68, 1.25), ax, 2.6);
        }
      });
    }

    // 389번: 커튼박스 간접등 — 어느 천장 조명 구성과도 독립적으로 켜고 끌 수 있게 별도 그룹(LMP.coveG) · 별도 광원(LMP.coveE)으로 생성
    var cg = new THREE.Group(); g.add(cg); LMP.coveG = cg;
    [0, 1, 2, 3].forEach(function (wi) {
      if (!WINS.some(function (w) { return w.wall === wi; })) return;
      var b = bx(wi), on = bds[wi] > 0, sg = on ? boxSeg(wi) : { a: -wlen(wi) / 2 + 0.05, b: wlen(wi) / 2 - 0.05 }, len = sg.b - sg.a;
      if (len < 0.12) return;
      var y = on ? H + b.h * b.k - 0.03 : H - 0.03, z = on ? bds[wi] - 0.03 : 0.1;
      WG[wi].updateMatrixWorld(); var nw = WALLS[wi].n, ax = new THREE.Vector3(-nw.x * 0.45, -1, -nw.z * 0.45).normalize();
      emLTo(CE, L2W(wi, sg.a + 0.03, y, z).clone(), L2W(wi, sg.b - 0.03, y, z).clone(), LMCOVE_P, ax, 1.45);
      var c0 = L2W(wi, (sg.a + sg.b) / 2, y + 0.024, z).clone(), st = glow(new THREE.PlaneGeometry(len, 0.022), c0.x, c0.y, c0.z, LMP.coveGlow, cg);
      st.rotation.set(Math.PI / 2, 0, wi % 2 ? Math.PI / 2 : 0);
      // 412번: 커튼박스 간접등 천장 앞쪽 + 박스 안쪽 따뜻한 빛 번짐(원단 정면 색 정확도 비간섭)
      var cwD = 0.38, cPos = L2W(wi, (sg.a + sg.b) / 2, H - 0.003, (on ? bds[wi] : 0.04) + cwD * 0.5).clone();
      var cWash = new THREE.Mesh(new THREE.PlaneGeometry(len, cwD), LMP.coveHaloMat);
      cWash.position.copy(cPos); cWash.rotation.order = 'YXZ'; cWash.rotation.x = Math.PI / 2; cWash.rotation.y = [0, -Math.PI / 2, Math.PI, Math.PI / 2][wi];
      cWash.raycast = function () {}; cWash.userData.noSun = true; cWash.renderOrder = 1; cg.add(cWash);
      if (on && b.h * b.k > 0.04) {
        var bh0 = b.h * b.k, inPos = L2W(wi, (sg.a + sg.b) / 2, H + bh0 * 0.5, 0.004).clone();
        var inWash = new THREE.Mesh(new THREE.PlaneGeometry(len, bh0), LMP.coveHaloMat);
        inWash.position.copy(inPos); inWash.rotation.y = [0, -Math.PI / 2, Math.PI, Math.PI / 2][wi]; inWash.rotation.z = Math.PI;
        inWash.raycast = function () {}; inWash.userData.noSun = true; inWash.renderOrder = 1; cg.add(inWash);
      }
    });
    LMP.n = E.length + CE.length;
    if (typeof moldUpdate === 'function') moldUpdate();      // 408번: 우물천장(cf=3) ↔ 평천장 전환 시 몰딩 높이 맞춤
  }
  function lmLit() {      // 해 지도를 그린 뒤 — 해가 드는 벽의 천(커튼 · 블라인드)은 햇빛을 앞면으로 받지 않는다(뒤에서 비쳐 빛나는 것은 293번 그대로). 다른 벽의 천만 받는다
    var key, o, gs = groups(), wl, r;
    for (key in POOL) {
      o = POOL[key]; wl = o.kind === 'set' ? (gs[+key.slice(1)] || {}).wall : o.kind === 'blind' ? (WINS[+key.slice(1)] || {}).wall : null; if (wl == null) continue; r = SUN.lit[wl] ? 0 : 1;
      [o.l && o.l.p.mat, o.r && o.r.p.mat, o.sh && o.sh.material, o.p && o.p.mat, o.ps && o.ps.mat, o.mat2].forEach(function (m) { if (m && m.userData.lt) m.userData.lt.r.value = r; });
    }
  }
  function lmSync() {      // 그리기 전마다(가볍다) — 메인등(onv)과 커튼박스 간접등(covev)을 따로 합쳐 셰이더에 전달(단독 무드등 지원)
    if (!LMP.ok) return;
    var live = ALIVE && (!QUICK || QLT) && LIVE >= 0 && STEPS.indexOf(S.step) >= 0 && RISE.k > 0.999, cf = lmCf(), bh = 0, i;      // 397번: 밤 비교 멈춘 그림(QLT)도 천장등 · 간접등 점등
    for (i = 0; i < 4; i++) { var b = bx(i); bh = Math.max(bh, b.h * b.k); }
    var sig = [cf, R.W, R.D, R.H].concat([0, 1, 2, 3].map(function (i) { var b = bx(i); return [b.k > 0.001 ? b.d : 0, (b.h * b.k).toFixed(3), b.len, b.at, WINS.some(function (w) { return w.wall === i; })].join(','); })).join('|');
    if (sig !== LMP.sig) { LMP.sig = sig; lmBuild(cf); }
    var din = ltIn(), br = LT.brv, wMain = live ? LT.onv * br * (1 - 0.75 * din) : 0, wCove = live ? LT.covev * br * (1 - 0.70 * din) : 0, Lc = ltLampCol(), M = LAMPV;      // 391번: 메인등 · 커튼박스 간접등 함께 밝기 적용
    var n = 0;
    function pushE(arr, w) {
      if (w <= 0.002) return;
      for (var j = 0; j < arr.length && n < 32; j++) {
        var e = arr[j];
        // 줄 조명(시작 + 끝 쌍)이 32칸 경계에서 잘리지 않게 보호
        if (e[3] >= 0 && j + 1 < arr.length && arr[j + 1][3] < 0 && n >= 31) break;
        LMPU.uLmP.value[n].set(e[0], e[1], e[2], e[3] < 0 ? e[3] : e[3] * w);
        LMPU.uLmA.value[n].set(e[4], e[5], e[6], e[7]);
        n++;
      }
    }
    pushE(LMP.mainE, wMain); pushE(LMP.coveE, wCove);
    LMP.on = n > 0;
    LMPU.uLmN.value = n; LMPU.uLmC.value.set(Lc[0], Lc[1], Lc[2]); LMPU.uLmBox.value.set(R.W / 2 + 0.015, R.D / 2 + 0.015, R.H + bh + 0.01);
    var t = clamp(LT.onv * Math.min(1, 0.35 + 0.65 * br), 0, 1), tc = clamp(LT.covev * Math.min(1, 0.35 + 0.65 * br), 0, 1);
    LMP.glow.color.setRGB(M[0] * 0.93 + (Math.min(1, Lc[0] * 1.04) - M[0] * 0.93) * t, M[1] * 0.93 + (Math.min(1, Lc[1] * 1.04) - M[1] * 0.93) * t, M[2] * 0.93 + (Math.min(1, Lc[2] * 1.04) - M[2] * 0.93) * t);      // 메인등 얼굴 — 끄면 방 밝기만큼, 켜면 등 색으로 환하게
    if (LMP.body) { var bkR = M[0] + (1 - M[0]) * t, bkG = M[1] + (1 - M[1]) * t, bkB = M[2] + (1 - M[2]) * t; LMP.body.color.setRGB(0.953 * bkR, 0.941 * bkG, 0.922 * bkB); if (LMP.trim) LMP.trim.color.setRGB(0.867 * bkR, 0.851 * bkG, 0.824 * bkB); }      // 416번: 꺼진 밤 가로등 아래에서도 등기구 테두리가 천장보다 밝게 번쩍이지 않게 동기화
    LMP.coveGlow.color.setRGB(M[0] * 0.93 + (Math.min(1, Lc[0] * 1.06) - M[0] * 0.93) * tc, M[1] * 0.93 + (Math.min(1, Lc[1] * 1.06) - M[1] * 0.93) * tc, M[2] * 0.93 + (Math.min(1, Lc[2] * 1.06) - M[2] * 0.93) * tc);      // 389번: 커튼박스 간접등 발광 띠
    if (LMP.wellG) LMP.wellG.visible = t > 0.005;
    if (LMP.coveG) LMP.coveG.visible = tc > 0.005;
    if (LMP.mainHaloG) LMP.mainHaloG.visible = t > 0.005;
    if (LMP.mainHaloMat) { LMP.mainHaloMat.color.setRGB(Lc[0], Lc[1], Lc[2]); LMP.mainHaloMat.opacity = t * (S.night ? 0.30 : 0.07); }      // 412번
    if (LMP.wellHaloMat) { LMP.wellHaloMat.color.setRGB(Lc[0], Lc[1], Lc[2]); LMP.wellHaloMat.opacity = t * (S.night ? 0.36 : 0.10); }
    if (LMP.coveHaloMat) { LMP.coveHaloMat.color.setRGB(Math.min(1, Lc[0] * 1.04), Lc[1] * 0.96, Lc[2] * 0.86); LMP.coveHaloMat.opacity = tc * (S.night ? 0.44 : 0.13); }
    LMP.root.visible = live && cam.position.y < R.H - 0.05;      // 등 · 우물천장 · 실링팬 · 마그네틱 레일은 천장 아래에서 볼 때만
  }
  function sunPass() {      // 햇빛 판을 그린다 — 해를 받는 면만 같은 자리에 한 번 더(나머지는 잠깐 안 그림)
    var sw = [], hid = [];
    scene.traverse(function (o) {
      if (o.isLine || o.isPoints || o.isSprite) { if (o.visible) { o.visible = false; hid.push(o); } return; }
      if (!o.isMesh) return;
      var m = o.material; sw.push([o, m]);
      o.material = m && m.userData && m.userData.sunR && m.visible !== false && !(m.transparent && m.opacity < 0.99) ? sunTwin(m) : SUN.none;
    });
    renderer.render(scene, cam);
    sw.forEach(function (q) { q[0].material = q[1]; }); hid.forEach(function (o) { o.visible = true; });
  }
  var cam = new THREE.PerspectiveCamera(28, 1.6, 0.05, 200);
  var idCam = new THREE.PerspectiveCamera(48.8, 1.6, 0.05, 60);      // 눈높이 넓이를 재는 눈
  var RTW = 192, RTH = 120, rt = new THREE.WebGLRenderTarget(RTW, RTH), buf = new Uint8Array(RTW * RTH * 4);

  function flat(hex, o) { var m = new THREE.MeshBasicMaterial({ color: new THREE.Color(hex), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); if (o) for (var k in o) m[k] = o[k]; return m; }
  function pbrStd(hex, r, o) { var m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: r != null ? r : 0.88, metalness: 0.0, envMapIntensity: 0.45, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); if (o) for (var k in o) m[k] = o[k]; return m; }
  var lineMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.38 });
  var selMat = new THREE.LineBasicMaterial({ color: INK });
  var foldMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.12 });      // 주름/이음
  var hemMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.14 });        // 403번: 3D 실사 천 조화
  var pinMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.22 });        // 나비주름 집은 자리
  var stitchMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.12 });     // 밑단 시접 선
  var dimMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.45 });
  var FURLINE = 0.4, furLineMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.42 * FURLINE, depthWrite: false }), furSeamMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.42 * FURLINE * 0.85, depthWrite: false }), furSelSeam = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.6, depthWrite: false }), furBareMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.42, depthWrite: false });
  var GSHTEX = (function () { var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.filter = 'blur(13px)'; g.fillStyle = '#fff'; g.beginPath(); if (g.roundRect) g.roundRect(26, 26, 76, 76, 18); else g.rect(26, 26, 76, 76); g.fill(); return new THREE.CanvasTexture(c); })();
  var GSHGEO = new THREE.PlaneGeometry(1, 1), GSHMATS = {};
  function gshMat(k) { var key = Math.round(k * 100); if (!GSHMATS[key]) GSHMATS[key] = new THREE.MeshBasicMaterial({ color: INK, alphaMap: GSHTEX, transparent: true, opacity: 0.24 * k, depthWrite: false }); return GSHMATS[key]; }
  function gshAt(w, d, x, z, k) { var m = new THREE.Mesh(GSHGEO, gshMat(k)); m.rotation.x = -Math.PI / 2; m.scale.set(w * 1.1 + 0.1, d * 1.1 + 0.1, 1); m.position.set(x, 0.002, z); m.renderOrder = 1; return m; }
  var modelMat = pbrStd(MODEL, 0.88);
  var wallMat = pbrStd(MODEL, 0.88, { side: THREE.DoubleSide });
  // 412번: 실내 모서리 구석 그림자(AO) 공용 텍스처·재질·빌더 (색 정확도·햇빛·클릭 비간섭)
  var aoStripTex = (function () {
    var c = document.createElement('canvas'); c.width = 4; c.height = 64; var g = c.getContext('2d'), img = g.createImageData(4, 64), d = img.data, y, x, t, a, idx;
    for (y = 0; y < 64; y++) {
      t = 1 - y / 63; a = Math.round(Math.pow(1 - t, 2.3) * 255);      // v=0(y=63) 모서리 진함 → v=1(y=0) 투명
      for (x = 0; x < 4; x++) { idx = (y * 4 + x) * 4; d[idx] = 28; d[idx + 1] = 24; d[idx + 2] = 20; d[idx + 3] = a; }
    }
    g.putImageData(img, 0, 0); var tx = new THREE.CanvasTexture(c); tx.wrapS = THREE.ClampToEdgeWrapping; tx.wrapT = THREE.ClampToEdgeWrapping; return tx;
  })();
  var aoWallMat = new THREE.MeshBasicMaterial({ map: aoStripTex, transparent: true, opacity: 0, visible: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.FrontSide });      // 416번: 어색한 모서리 띠·모형 보기 천장 흐릿함 제거
  var aoBoxMat = new THREE.MeshBasicMaterial({ map: aoStripTex, transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  var cordMat = pbrStd('#C4BEB4', 0.34, { metalness: 0.32 });      // 412번: 블라인드 조절 줄(새틴 메탈 구슬줄·추)
  function mkAOQuads(list) {      // 각 항목: [ax,ay,az, bx,by,bz, cx,cy,cz, dx,dy,dz] (a-b 모서리 v=0, c-d 끝 v=1)
    var n = list.length; if (!n) return new THREE.BufferGeometry();
    var P = new Float32Array(n * 12), U = new Float32Array(n * 8), I = new Uint16Array(n * 6), i, q, vo, po, uo, io;
    for (i = 0; i < n; i++) {
      q = list[i]; vo = i * 4; po = vo * 3; uo = vo * 2; io = i * 6;
      P[po] = q[0]; P[po + 1] = q[1]; P[po + 2] = q[2]; P[po + 3] = q[3]; P[po + 4] = q[4]; P[po + 5] = q[5];
      P[po + 6] = q[6]; P[po + 7] = q[7]; P[po + 8] = q[8]; P[po + 9] = q[9]; P[po + 10] = q[10]; P[po + 11] = q[11];
      U[uo] = 0; U[uo + 1] = 0; U[uo + 2] = 1; U[uo + 3] = 0; U[uo + 4] = 1; U[uo + 5] = 1; U[uo + 6] = 0; U[uo + 7] = 1;
      I[io] = vo; I[io + 1] = vo + 1; I[io + 2] = vo + 2; I[io + 3] = vo; I[io + 4] = vo + 2; I[io + 5] = vo + 3;
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
  }
  function mkTrackGeo(vw) {      // 412번: 슬림 알루미늄 커튼 레일 단면(위 플랜지 + 본체 + 양끝 6mm 마감 캡)
    return mergeBoxesGeo([[vw, 0.003, 0.024, 0, 0.0055, 0], [vw, 0.011, 0.017, 0, -0.001, 0], [0.006, 0.013, 0.020, -vw / 2, -0.0005, 0], [0.006, 0.013, 0.020, vw / 2, -0.0005, 0]]);
  }
  function mkCassetteGeo(w, ch, cd, curved) {      // 412번: 둥근 전면 블라인드 카세트(콤비·롤) / 베벨 밸런스(우드·알루)
    var hw = Math.max(0.04, w), hh = ch / 2, hd = cd / 2, s = new THREE.Shape();
    if (curved) {
      s.moveTo(-hd, -hh); s.lineTo(hd * 0.45, -hh); s.quadraticCurveTo(hd, -hh, hd, 0); s.quadraticCurveTo(hd, hh, hd * 0.45, hh); s.lineTo(-hd, hh); s.closePath();
    } else {
      var r = Math.min(0.005, hh * 0.35, hd * 0.35);
      s.moveTo(-hd + r, -hh); s.lineTo(hd - r, -hh); s.quadraticCurveTo(hd, -hh, hd, -hh + r); s.lineTo(hd, hh - r); s.quadraticCurveTo(hd, hh, hd - r, hh); s.lineTo(-hd + r, hh); s.quadraticCurveTo(-hd, hh, -hd, hh - r); s.lineTo(-hd, -hh + r); s.quadraticCurveTo(-hd, -hh, -hd + r, -hh);
    }
    var g = new THREE.ExtrudeGeometry(s, { depth: hw, bevelEnabled: false, curveSegments: curved ? 10 : 4 });
    g.translate(0, 0, -hw / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
  }
  function mkBotBarGeo(w) {      // 412번: 콤비·롤 블라인드 둥근 하단 추 바
    var s = new THREE.Shape(), rx = 0.007, ry = 0.011;
    s.moveTo(-rx, -ry * 0.4); s.quadraticCurveTo(-rx, -ry, 0, -ry); s.quadraticCurveTo(rx, -ry, rx, -ry * 0.4); s.lineTo(rx, ry * 0.4); s.quadraticCurveTo(rx, ry, 0, ry); s.quadraticCurveTo(-rx, ry, -rx, ry * 0.4); s.closePath();
    var g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.05, w), bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -Math.max(0.05, w) / 2); g.rotateY(Math.PI / 2); g.computeVertexNormals(); return g;
  }
  function mkCordGeo(len) {      // 412번: 블라인드 우측 조절 줄(2줄 고리 + 하단 원통 추)
    var L = clamp(len, 0.28, 1.35);
    return mergeBoxesGeo([[0.0024, L, 0.0024, -0.005, -L / 2, 0], [0.0024, L, 0.0024, 0.005, -L / 2, 0], [0.013, 0.044, 0.013, 0, -L - 0.018, 0]]);
  }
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
  // 1 m = PX 칸(사진 한 장이 가로 3.8 m쯤 — 2.4 m 창에 사진의 3분의 2가 든다). 방 바닥 = 사진의 FL째 줄(맨 아래 나무), 위로는 하늘을 이어 붙인다(천장이 높은 집).
  // 가로로는 사진을 뒤집어 가며 이어 붙여 끝이 없다 — 넓은 창 · 다른 벽의 창도 같은 풍경에서 제 자리를 잘라 쓴다
  // 19판(글 #561 — 사장님: 예시 사진이 거리감이 안 느껴진다): 사진을 유리에 붙이지 않고 '창 뒤 멀리 있는 그림'으로 다룬다 — 눈이 옮겨 가면(위에서 ↔ 눈높이 · 다가가기 · 옆으로) 사진의 자리와 크기가 창틀과 따로 움직인다(먼 것은 덜 움직인다)
  // 유리마다 그림을 다시 그리지 않는다 — 사진 한 장(뒤집어 이은 두 장 폭)과 비침 단계마다 흐려 둔 한 장을 모든 창이 함께 쓰고, 창은 제 자리의 조각만 가리킨다(sceneSync). 아래 값은 모두 시안 값
  // PX: 눈이 E0(m) 떨어져 있을 때 유리 1 m에 드는 사진 칸 · D: 풍경까지의 거리(m) · EZ: 다가가고 물러설 때 크기가 따라 바뀌는 거리의 범위 · LX · LY: 옆 · 위로 옮겨 갈 때 풍경이 밀리는 한계
  // EY · HZ: 눈높이(m)와 그 높이가 놓이는 사진 줄 · YAW: 눈높이에서 옆으로 돌려 볼 때 한 걸음 옮겨 선 것처럼(m) · HAZE: 먼 풍경의 뿌연 정도 · KB: 비침 흐림(px)을 사진 칸으로 · OFF: 다른 벽의 창이 보는 자리(사진 칸)
  var SCN = { key: 'apt', side: 'a', tier: 'mid', ck: 'apt|a|mid', img: flatScene(), ready: false, tile: null, tex: null, btex: {}, ntile: null, ntex: null, nbtex: {}, nmean: 0.16, TH: 1, PX: 330, E0: 5, D: 22, EZ: [2.5, 10], LX: 0.3, LY: 0.10, EY: 1.3, HZ: 270, YAW: 1.2, HAZE: 0.18, KB: 2.3, OFF: [0, 632, 1264, -632], TOP: 520, BOT: 320, W: 1264, H: 848 };      // 393번: 화각 비율(PX 330 · D 22) 조정으로 큰 창에서도 실제 사진 하단 밖 가짜 블러 띠 노출 방지
  var SCNC = {}, FLAT_ENTRY = null, SCNC_MAX = 4, SCN_TICK = 0;      // 384번 · 386번: 창밖 60장 온디맨드 LRU 텍스처 캐시
  // 383번(결정 #620): window_apt.jpg의 아파트 유리창 자리(가로 · 세로, 큰 거실창은 난간 아래까지 포함해 88px) — 밤 불빛을 창 안쪽에만 그린다
  var APT_COLS = [[0, 74, 49], [112, 97, 88], [240, 76, 49], [372, 118, 88], [515, 90, 48], [663, 90, 48], [775, 119, 88], [963, 82, 49], [1071, 101, 88], [1205, 59, 49]];
  var APT_ROWS = [291, 405, 519];
  var APT_LIT_L = [[0, 1, 2700, 0.85], [0, 3, 3200, 0.72], [0, 5, 2700, 0.78], [0, 7, 4000, 0.65], [0, 8, 2700, 0.88], [1, 0, 3200, 0.74], [1, 2, 2700, 0.84], [1, 4, 4000, 0.68], [1, 6, 2700, 0.9], [1, 9, 3200, 0.75], [2, 1, 3200, 0.68], [2, 3, 2700, 0.82], [2, 5, 3200, 0.76], [2, 8, 2700, 0.8]];
  var APT_LIT_R = [[0, 2, 3200, 0.8], [0, 4, 2700, 0.76], [0, 6, 2700, 0.86], [0, 9, 4000, 0.68], [1, 1, 2700, 0.88], [1, 3, 4000, 0.7], [1, 5, 2700, 0.82], [1, 7, 3200, 0.74], [1, 8, 2700, 0.84], [2, 0, 2700, 0.72], [2, 4, 2700, 0.86], [2, 6, 3200, 0.74], [2, 7, 2700, 0.78]];
  var NLGLASS = 0.22;      // 383번: 가로등을 켰을 때 창 유리에 차가운 밤빛이 비치는 세기
  var GLSU = { uGlDay: { value: new THREE.Vector3(1, 1, 1) }, uGlN: { value: 0 }, uGlWx: { value: 0 }, uGlNl: { value: new THREE.Vector3() }, uGlNlD: { value: new THREE.Vector2() }, uGlRefl: { value: new THREE.Vector3(0.95, 0.93, 0.90) }, uGlReflK: { value: 0.14 }, uGlBgLin: { value: 0 } };      // 408·418번: 유리 반사 + 속지 오프스크린 선형 변환
  function scnTex(c) { var t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); return t; }
  function sceneNight(dayTile, W, th, lit) {      // 383번: 낮 사진 타일(2W × th) → 반 크기 밤 타일(W × th/2) — 아파트 윤곽 + 건너편 창 불빛
    var w = W, h = th >> 1, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), id, d, i, x, y, r, gv, b, lum, skyK, ty, skyTop = [22, 30, 48], skyBot = [36, 48, 72];
    c.width = w; c.height = h; g.drawImage(dayTile, 0, 0, w, h);
    id = g.getImageData(0, 0, w, h); d = id.data;
    var dd = new Uint8ClampedArray(d), roofY = (SCN.TOP + 235) * 0.5;
    for (y = 0; y < h; y++) {
      ty = clamp(y / Math.max(1, roofY), 0, 1);
      for (x = 0; x < w; x++) {
        i = (y * w + x) * 4; r = d[i]; gv = d[i + 1]; b = d[i + 2];
        lum = 0.2126 * r + 0.7152 * gv + 0.0722 * b;
        var nr = clamp(Math.round(r * 0.19 + 7), 0, 255), ng = clamp(Math.round(gv * 0.21 + 9), 0, 255), nb = clamp(Math.round(b * 0.26 + 15), 0, 255);
        if (y < roofY && b >= r - 2 && lum > 175) {
          skyK = sm(175, 205, lum) * (1 - sm(roofY - 35, roofY, y) * 0.35);
          nr = Math.round(nr + ((skyTop[0] + (skyBot[0] - skyTop[0]) * ty) - nr) * skyK);
          ng = Math.round(ng + ((skyTop[1] + (skyBot[1] - skyTop[1]) * ty) - ng) * skyK);
          nb = Math.round(nb + ((skyTop[2] + (skyBot[2] - skyTop[2]) * ty) - nb) * skyK);
        }
        d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
      }
    }
    var LCOL = { 2700: [255, 204, 136], 3200: [255, 220, 172], 4000: [242, 232, 206] };
    function lightWin(wx, wy, ww, wh, temp, pow) {
      var x0 = Math.max(0, Math.floor(wx)), x1 = Math.min(w - 1, Math.ceil(wx + ww)), y0 = Math.max(0, Math.floor(wy)), y1 = Math.min(h - 1, Math.ceil(wy + wh)), col = LCOL[temp] || LCOL[2700], px, py;
      for (py = y0; py <= y1; py++) {
        var v = (py - wy) / Math.max(1, wh), ev = Math.min(sm(0, 0.1, v), sm(1, 0.88, v)) * (1.06 - 0.24 * v);
        for (px = x0; px <= x1; px++) {
          var u = (px - wx) / Math.max(1, ww), eu = Math.min(sm(0, 0.08, u), sm(1, 0.92, u)), idx = (py * w + px) * 4;
          var dr = dd[idx], dgg = dd[idx + 1], db = dd[idx + 2], dl = 0.2126 * dr + 0.7152 * dgg + 0.0722 * db;
          var tree = sm(3, 14, dgg - dr), bar = sm(132, 174, dl), a = pow * ev * eu * (1 - tree) * (1 - bar * 0.84);
          if (a < 0.01) continue;
          d[idx] = Math.min(255, Math.round(d[idx] * (1 - a) + col[0] * a));
          d[idx + 1] = Math.min(255, Math.round(d[idx + 1] * (1 - a) + col[1] * a));
          d[idx + 2] = Math.min(255, Math.round(d[idx + 2] * (1 - a) + col[2] * a));
        }
      }
    }
    var ST = SCN.TOP >> 1;
    if (lit) {
      APT_LIT_L.forEach(function (q) { var col = APT_COLS[q[1]], wy = ST + (APT_ROWS[q[0]] >> 1); lightWin(col[0] >> 1, wy, col[1] >> 1, col[2] >> 1, q[2], q[3]); });
      APT_LIT_R.forEach(function (q) { var col = APT_COLS[q[1]], wy = ST + (APT_ROWS[q[0]] >> 1), wx = w - ((col[0] + col[1]) >> 1); lightWin(wx, wy, col[1] >> 1, col[2] >> 1, q[2], q[3]); });
    }
    g.putImageData(id, 0, 0);
    var mc = document.createElement('canvas'), mg, md, ms = 0, mi; mc.width = 32; mc.height = 16; mg = mc.getContext('2d'); mg.drawImage(c, 0, ST, w, SCN.H >> 1, 0, 0, 32, 16); md = mg.getImageData(0, 0, 32, 16).data;
    for (mi = 0; mi < md.length; mi += 4) ms += 0.2126 * md[mi] + 0.7152 * md[mi + 1] + 0.0722 * md[mi + 2];
    return { ntile: c, nmean: ms / (md.length / 4) / 255 };
  }
  function sceneBuildTile(im, haze) {      // 낮 사진(1264 × 848) → 위로 하늘 · 아래로 나무 연장 · 좌우 반전 2배 폭 타일
    var W = SCN.W, th = SCN.TOP + SCN.H + SCN.BOT, yb = SCN.TOP + SCN.H, t1 = document.createElement('canvas'), c = document.createElement('canvas'), g;
    t1.width = W; t1.height = th; g = t1.getContext('2d');
    g.filter = 'blur(6px)'; g.drawImage(im, 0, 0, W, 3, -20, -20, W + 40, SCN.TOP + 26); g.filter = 'none';
    g.save(); g.translate(0, 2 * yb); g.scale(1, -1); g.drawImage(im, 0, SCN.H - 200, W, 200, 0, yb - 200, W, 200); g.restore();
    g.drawImage(im, 0, SCN.TOP);
    var f = document.createElement('canvas'), fg, gr; f.width = W; f.height = SCN.BOT; fg = f.getContext('2d');
    fg.filter = 'blur(5px)'; fg.save(); fg.translate(0, SCN.BOT + 20); fg.scale(1, -1); fg.drawImage(im, 0, SCN.H - 200, W, 200, -20, 0, W + 40, SCN.BOT + 40); fg.restore(); fg.filter = 'none';
    gr = fg.createLinearGradient(0, 0, 0, 48); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); fg.globalCompositeOperation = 'destination-in'; fg.fillStyle = gr; fg.fillRect(0, 0, W, SCN.BOT);
    g.drawImage(f, 0, yb);
    c.width = 2 * W; c.height = th; g = c.getContext('2d'); g.drawImage(t1, 0, 0); g.save(); g.translate(2 * W, 0); g.scale(-1, 1); g.drawImage(t1, 0, 0); g.restore();
    if (haze > 0) { g.fillStyle = 'rgba(233,238,241,' + haze + ')'; g.fillRect(0, 0, 2 * W, th); }
    var mc = document.createElement('canvas'), mg, md, ms = 0, mi; mc.width = 32; mc.height = 16; mg = mc.getContext('2d'); mg.drawImage(c, 0, SCN.TOP, 2 * W, SCN.H, 0, 0, 32, 16); md = mg.getImageData(0, 0, 32, 16).data;
    for (mi = 0; mi < md.length; mi += 4) ms += 0.2126 * md[mi] + 0.7152 * md[mi + 1] + 0.0722 * md[mi + 2];
    return { tile: c, th: th, mean: ms / (md.length / 4) / 255 };
  }
  function sceneNightFromImg(nim) {      // 384번: 실제 밤 사진 → 낮 타일과 꼭 같은 자리 · 반 크기 밤 타일(안개 없이)
    var W = SCN.W, th = SCN.TOP + SCN.H + SCN.BOT, bt = sceneBuildTile(nim, 0), w = W, h = th >> 1;
    var c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = w; c.height = h; g.drawImage(bt.tile, 0, 0, w, h);
    var mc = document.createElement('canvas'), mg, md, ms = 0, mi; mc.width = 32; mc.height = 16; mg = mc.getContext('2d');
    mg.drawImage(c, 0, SCN.TOP >> 1, w, SCN.H >> 1, 0, 0, 32, 16); md = mg.getImageData(0, 0, 32, 16).data;
    for (mi = 0; mi < md.length; mi += 4) ms += 0.2126 * md[mi] + 0.7152 * md[mi + 1] + 0.0722 * md[mi + 2];
    return { ntile: c, nmean: ms / (md.length / 4) / 255 };
  }
  function sceneMakeEntry(key, side, tier, dayImg, nightImg, ready) {
    var def = scnDef(key), sd = side === 'b' ? 'b' : 'a', tr = tier === '1f' || tier === 'hi' ? tier : 'mid';
    var W = SCN.W, bt = sceneBuildTile(dayImg, def.haze), ng;
    ng = nightImg ? sceneNightFromImg(nightImg) : sceneNight(bt.tile, W, bt.th, false);
    return { key: def.k, side: sd, tier: tr, ck: def.k + '|' + sd + '|' + tr, ts: ++SCN_TICK, img: dayImg, ready: !!ready, tile: bt.tile, TH: bt.th, tex: scnTex(bt.tile), btex: {}, ntile: ng.ntile, ntex: scnTex(ng.ntile), nbtex: {}, mean: bt.mean, nmean: ng.nmean };
  }
  function scnDisposeEntry(ent) {
    if (!ent || ent.disposed) return;
    ent.disposed = true;
    if (ent.tex) ent.tex.dispose();
    if (ent.ntex) ent.ntex.dispose();
    for (var bk in ent.btex) ent.btex[bk].dispose();
    for (var nbk in ent.nbtex) ent.nbtex[nbk].dispose();
    ent.btex = {}; ent.nbtex = {};
  }
  function scnTrimCache() {
    var readyKeys = Object.keys(SCNC).filter(function (k) { return SCNC[k] && SCNC[k].ready; });
    if (readyKeys.length <= SCNC_MAX) return;
    readyKeys.sort(function (a, b) { return (SCNC[a].ts || 0) - (SCNC[b].ts || 0); });
    var drop = readyKeys.length - SCNC_MAX;
    for (var i = 0; i < readyKeys.length && drop > 0; i++) {
      var dk = readyKeys[i];
      if (dk === SCN.ck || (SCNC[dk] && SCNC[dk].tex === SCN.tex)) continue;
      scnDisposeEntry(SCNC[dk]);
      delete SCNC[dk];
      drop--;
    }
  }
  function rebindGlass() {
    for (var k in POOL) {
      var o = POOL[k];
      if (o.kind === 'set') o.asig = '';
      else if (o.kind === 'glass') {
        if (o.pSky && o.pSky.material) { o.pSky.material.map = SCN.tex; o.pSky.material.needsUpdate = true; if (o.pSky.material.userData.gl) o.pSky.material.userData.gl.night.value = SCN.ntex; }      // 413번: 원경 3D 곡면 텍스처 갱신
        if (o.mb && o.mb.material) { o.mb.material.map = SCN.tex; o.mb.material.needsUpdate = true; if (o.mb.material.userData.gl) o.mb.material.userData.gl.night.value = SCN.ntex; }
      }
    }
  }
  function sceneActivate(e) {
    e.ts = ++SCN_TICK;
    SCN.key = e.key; SCN.side = e.side || 'a'; SCN.tier = e.tier || 'mid'; SCN.ck = e.ck || (e.key + '|' + SCN.side + '|' + SCN.tier);
    SCN.img = e.img; SCN.ready = e.ready; SCN.tile = e.tile; SCN.TH = e.TH;
    SCN.tex = e.tex; SCN.btex = e.btex; SCN.ntile = e.ntile; SCN.ntex = e.ntex; SCN.nbtex = e.nbtex;
    SCN.mean = e.mean; SCN.nmean = e.nmean;
    if (ROOT) ROOT.style.setProperty('--scn', 'url(' + scnPair(SCN.key, SCN.side, SCN.tier).day + ')');
    rebindGlass();
    if (FLAT_ENTRY && !FLAT_ENTRY.disposed && e !== FLAT_ENTRY) scnDisposeEntry(FLAT_ENTRY);
  }
  function sceneLoad(key, side, tier, force) {
    var def = scnDef(key), sd = side === 'b' ? 'b' : 'a', tr = tier === '1f' || tier === 'hi' ? tier : 'mid';
    var ck = def.k + '|' + sd + '|' + tr, pair = scnPair(def.k, sd, tr), prev = SCNC[ck];
    if (prev && (prev.loading || (!force && prev.ready))) return;
    if (!prev) SCNC[ck] = { loading: true, ready: false, ck: ck };
    else prev.loading = true;
    var dim = new Image(), nim = pair.night ? new Image() : null, dDone = false, nDone = !nim, dOk = false, nOk = false;
    function finish() {
      if (!dDone || !nDone) return;
      var old = SCNC[ck];
      if (!dOk && old && old.ready && old.fallback) { old.loading = false; old.retrying = false; old.failAt = Date.now(); return; }
      var entry = sceneMakeEntry(def.k, sd, tr, dOk ? dim : flatScene(), nOk ? nim : null, true);
      entry.fallback = !dOk; entry.failAt = dOk ? 0 : Date.now();
      SCNC[ck] = entry;
      if (SCN.ck === ck) {
        sceneActivate(entry);
        if (ALIVE) { paintSheer(); ltAll(); sceneSync(); invalidate(); }
      }
      if (old && old.ready && old !== entry && old.tex !== SCN.tex) scnDisposeEntry(old);
      scnTrimCache();
    }
    dim.onload = function () { dOk = true; dDone = true; finish(); };
    dim.onerror = function () { dDone = true; finish(); };
    if (nim) {
      nim.onload = function () { nOk = true; nDone = true; finish(); };
      nim.onerror = function () { nDone = true; finish(); };
      nim.src = pair.night;
    }
    dim.src = pair.day;
  }
  function sceneUse(key) {
    var def = scnDef(key), sd = sideNow(), tr = tierNow(), ck = def.k + '|' + sd + '|' + tr, c = SCNC[ck];
    if (c && c.ready) {
      c.ts = ++SCN_TICK;
      if (SCN.ck !== ck || !SCN.ready) sceneActivate(c);
      if (c.fallback && Date.now() - c.failAt > 15000 && !c.retrying) {
        c.retrying = true; c.failAt = Date.now();
        sceneLoad(def.k, sd, tr, true);
      }
      return;
    }
    if (FLAT_ENTRY && !SCN.tex) sceneActivate(FLAT_ENTRY);
    SCN.key = def.k; SCN.side = sd; SCN.tier = tr; SCN.ck = ck; SCN.ready = false;
    if (ROOT) ROOT.style.setProperty('--scn', 'url(' + scnPair(def.k, sd, tr).day + ')');
    sceneLoad(def.k, sd, tr);
  }
  function sceneBlurTile(T, w, h, b) {
    var M = Math.min(w, Math.ceil(b * 3 + 2)), sc = document.createElement('canvas'), c = document.createElement('canvas'), g;
    sc.width = w + 2 * M; sc.height = h + 2 * M; g = sc.getContext('2d');
    g.drawImage(T, 0, 0, T.width, 1, 0, 0, sc.width, M + 1); g.drawImage(T, 0, T.height - 1, T.width, 1, 0, M + h - 1, sc.width, M + 1);      // 위 · 아래는 끝 줄을 늘여서 — 흐림이 가장자리에서 옅어지지 않게
    [-1, 0, 1].forEach(function (k) { g.drawImage(T, M + k * w, M, w, h); });      // 옆으로는 이어진 그림 그대로
    c.width = w; c.height = h; g = c.getContext('2d'); g.filter = 'blur(' + b.toFixed(2) + 'px)'; g.drawImage(sc, -M, -M); g.filter = 'none';
    return scnTex(c);
  }
  function sceneBlur(lv) {      // 비침 단계만큼 흐린 창밖 — 단계마다 한 번만 그려 두고 모든 창이 함께 쓴다(반 크기 — 흐린 그림이라 티가 나지 않는다)
    if (SCN.btex[lv]) return SCN.btex[lv];
    var T = SCN.tile; return (SCN.btex[lv] = sceneBlurTile(T, T.width >> 1, T.height >> 1, LVB[lv] * SCN.KB / 2));
  }
  function sceneBlurNight(lv) {      // 383번: 밤에도 속커튼 비침 단계만큼 흐린 밤 창밖(건너편 불빛이 은은히 번짐)
    if (SCN.nbtex[lv]) return SCN.nbtex[lv];
    var T = SCN.ntile; return (SCN.nbtex[lv] = sceneBlurTile(T, T.width, T.height, LVB[lv] * SCN.KB / 2));
  }
  function glassMaskMat(ref) {      // 413번: 창 구멍 전용 스텐실 마스크(색·깊이 기록 없이 창 번호 ref만 기록)
    return new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: true, side: THREE.FrontSide, stencilWrite: true, stencilRef: ref || 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp });
  }
  function glassReflMat(ref) {      // 413번: 3D 난간 앞쪽 유리 프레넬 실내 반사막(밤 실내등 반사가 난간 위에도 자연스럽게 얹힘)
    var m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, depthTest: true, toneMapped: false, side: THREE.FrontSide, stencilWrite: true, stencilRef: ref || 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp });
    var U = m.userData.gl = { half: { value: new THREE.Vector2(1, 1) } };
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uGlRefl = GLSU.uGlRefl; sh.uniforms.uGlReflK = GLSU.uGlReflK; sh.uniforms.uGlHalf = U.half;
      sh.vertexShader = 'varying vec2 vGlP;\nvarying vec3 vGlWPos;\nvarying vec3 vGlWNrm;\nuniform vec2 uGlHalf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGlP = clamp(position.xy / max(uGlHalf, vec2(0.01)), -1.0, 1.0);\n\tvGlWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n\tvGlWNrm = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));');
      sh.fragmentShader = 'varying vec2 vGlP;\nvarying vec3 vGlWPos;\nvarying vec3 vGlWNrm;\nuniform vec3 uGlRefl;\nuniform float uGlReflK;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tvec3 gV = normalize(cameraPosition - vGlWPos);\n\tfloat gNdv = clamp(abs(dot(normalize(vGlWNrm), gV)), 0.0, 1.0);\n\tfloat gFres = 0.04 + 0.96 * pow(1.0 - gNdv, 4.0);\n\tfloat gSheen = smoothstep(0.18, 0.88, 0.5 + 0.5 * sin((vGlP.x * 0.7 + vGlP.y * 1.1) * 2.1)) * smoothstep(-0.4, 0.7, vGlP.y);\n\tfloat gA = clamp(gFres * (0.14 + 0.54 * uGlReflK) + gSheen * uGlReflK * 0.10, 0.01, 0.42);\n\tdiffuseColor = vec4(uGlRefl, gA);').replace('#include <colorspace_fragment>', '');
    };
    return m;
  }
  function glassMat(isBlur, ref) {      // 383번 · 393번 · 403번 · 408번 · 410번 · 413번: 원경 3D 곡면 파노라마(isBlur=false) / 속지 뒤 흐린 유리(isBlur=true)
    var opt = { map: SCN.tex, toneMapped: false };
    if (!isBlur) { opt.side = THREE.FrontSide; opt.depthTest = false; opt.depthWrite = false; opt.stencilWrite = true; opt.stencilRef = ref || 1; opt.stencilFunc = THREE.EqualStencilFunc; opt.stencilZPass = THREE.KeepStencilOp; opt.stencilFail = THREE.KeepStencilOp; opt.stencilZFail = THREE.KeepStencilOp; }
    var m = flat('#ffffff', opt), U = m.userData.gl = { night: { value: SCN.ntex }, half: { value: new THREE.Vector2(1, 1) }, blur: { value: isBlur ? 1 : 0 } };
    m.onBeforeCompile = function (sh) {
      for (var k in GLSU) sh.uniforms[k] = GLSU[k];
      sh.uniforms.uGlNight = U.night; sh.uniforms.uGlHalf = U.half; sh.uniforms.uGlBlur = U.blur;
      sh.vertexShader = 'varying vec2 vGlUv;\nvarying vec2 vGlP;\nvarying vec3 vGlWPos;\nvarying vec3 vGlWNrm;\nuniform vec2 uGlHalf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvGlUv = uv;\n\tvGlP = clamp(position.xy / max(uGlHalf, vec2(0.01)), -1.0, 1.0);\n\tvGlWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n\tvGlWNrm = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));');
      sh.fragmentShader = 'varying vec2 vGlUv;\nvarying vec2 vGlP;\nvarying vec3 vGlWPos;\nvarying vec3 vGlWNrm;\nuniform sampler2D uGlNight;\nuniform vec3 uGlDay;\nuniform float uGlN;\nuniform float uGlWx;\nuniform vec3 uGlNl;\nuniform vec2 uGlNlD;\nuniform vec3 uGlRefl;\nuniform float uGlReflK;\nuniform float uGlBlur;\nuniform float uGlBgLin;\n'
        + 'vec3 glTone(vec3 x) { return mix(x, 0.85 + 0.15 * (1.0 - exp(-(x - 0.85) / 0.15)), step(vec3(0.85), x)); }\n'
        + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n\tvec3 c0 = diffuseColor.rgb;\n\tvec3 glD = c0 * uGlDay;\n\tif (uGlWx > 0.005) {\n\t\tfloat wx1 = clamp(uGlWx, 0.0, 1.0), wx2 = clamp(uGlWx - 1.0, 0.0, 1.0);\n\t\tfloat lum0 = dot(c0, vec3(0.2126, 0.7152, 0.0722));\n\t\tfloat isSky = smoothstep(0.56, 0.80, lum0) * smoothstep(-0.08, 0.03, c0.b - c0.r) * smoothstep(-0.30, 0.35, vGlP.y);\n\t\tfloat cx = vGlUv.x * 18.849556, cy = vGlP.y * 3.2;\n\t\tfloat cld = smoothstep(0.20, 0.84, 0.5 + 0.28 * sin(cx + 0.9 * sin(cy * 1.4)) + 0.14 * cos(cx * 2.1 - cy * 1.8) + 0.08 * sin(cx * 3.5 + cy * 2.6));\n\t\tfloat lumD = dot(glD, vec3(0.2126, 0.7152, 0.0722));\n\t\tglD = mix(glD, vec3(lumD), 0.14 * wx1 + 0.30 * wx2);\n\t\tvec3 cldCol = mix(vec3(0.88, 0.90, 0.92), vec3(0.68, 0.72, 0.76) + vec3(0.08) * cld, wx2) * uGlDay;\n\t\tglD = mix(glD, cldCol, clamp(isSky * (wx1 * (0.28 + 0.36 * cld) * (1.0 - 0.4 * wx2) + wx2 * 0.78), 0.0, 0.92));\n\t\tglD = mix(glD, vec3(0.71, 0.74, 0.77) * uGlDay, (1.0 - isSky) * 0.16 * wx2);\n\t}\n\tvec3 glNt = texture2D(uGlNight, vGlUv).rgb;\n\tvec3 glMix = mix(glD, glNt, uGlN);\n\tfloat glDir = clamp(0.68 + 0.32 * (vGlP.x * uGlNlD.x + vGlP.y * uGlNlD.y), 0.25, 1.15);\n\tvec3 glBase = glMix + uGlNl * glDir;\n\tvec3 gV = normalize(cameraPosition - vGlWPos);\n\tfloat gNdv = clamp(abs(dot(normalize(vGlWNrm), gV)), 0.0, 1.0);\n\tfloat gFres = 0.04 + 0.96 * pow(1.0 - gNdv, 4.0);\n\tfloat gSheen = smoothstep(0.18, 0.88, 0.5 + 0.5 * sin((vGlP.x * 0.7 + vGlP.y * 1.1) * 2.1)) * smoothstep(-0.4, 0.7, vGlP.y);\n\tfloat gRef = (gFres * (0.22 + 0.68 * uGlReflK) + gSheen * uGlReflK * 0.14) * (0.25 * uGlBlur);\n\tdiffuseColor.rgb = glTone(mix(glBase, uGlRefl, clamp(gRef, 0.0, 0.32)));\n\tif (uGlBgLin > 0.5) diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(2.2));').replace('#include <colorspace_fragment>', '');
    };
    return m;
  }
  function glassSync() {
    var qf = QUICK && !QLT, sd = skyDayK(sunSky()[1]), gc = qf ? [1, 1, 1] : ltGlass(), uN = qf ? 0 : 1 - sm(NIGHT, 0.42, sd);
    var nk = qf ? 0 : nlK() * nlS() * GLS.k * SUNK.k * NLGLASS;
    var Lc = ltLampCol(), inLit = qf ? 0 : clamp((LT.onv * 0.85 + LT.covev * 0.45) * Math.min(1.2, LT.brv), 0, 1);
    var rK = qf ? 0.10 : clamp(0.11 * (1 - uN) + (0.14 + 0.58 * inLit) * uN, 0.08, 0.72);      // 408번: 낮 은은함 · 밤 실내등 켜질수록 반사 강화
    var rMix = uN * inLit;
    GLSU.uGlDay.value.set(gc[0], gc[1], gc[2]);
    GLSU.uGlN.value = uN;
    GLSU.uGlWx.value = qf ? 0 : LT.wxv;
    GLSU.uGlNl.value.set(NLC[0] * nk, NLC[1] * nk, NLC[2] * nk);
    GLSU.uGlNlD.value.set(Math.sin(nlY() * Math.PI / 180), Math.sin(nlA() * Math.PI / 180));
    GLSU.uGlRefl.value.set(0.92 + (Lc[0] * 0.88 - 0.92) * rMix, 0.94 + (Lc[1] * 0.86 - 0.94) * rMix, 0.96 + (Lc[2] * 0.84 - 0.96) * rMix);
    GLSU.uGlReflK.value = rK;
    if (typeof portalSyncLight === 'function') portalSyncLight(gc, uN);      // 410번: 3D 난간·외벽 턱 낮/밤 밝기 동기화
  }
  FLAT_ENTRY = sceneMakeEntry('apt', 'a', 'mid', flatScene(), null, false);
  sceneActivate(FLAT_ENTRY);
  function bayIdxNow() {      // 386번(결정 #633): 같은 집에서 같은 풍경 · 같은 면을 보는 4베이 방은 방 차례마다 가로 구간을 한 칸씩 옆으로 이동
    var peers = PEER.peers || [];
    if (!peers.length) return 0;
    var curScn = scnNow(), curSide = sideNow(), md = mainDirNow(), cnt = 0, i;
    for (i = 0; i < peers.length; i++) {
      var pr = peers[i]; if (!pr || typeof pr !== 'object') continue;
      if (PEER.id != null ? pr.id === PEER.id : (pr.name === PEER.name && !BLD)) break;
      var prC = pr.room3d && pr.room3d.C ? pr.room3d.C : {};
      var prScn = prC.scn ? scnDef(prC.scn).k : curScn;
      var prDk = peerDirKey(pr);
      var prSide = (prC.side === 'a' || prC.side === 'b') ? prC.side : (prDk && md && prDk !== md ? 'b' : 'a');
      if (prScn === curScn && prSide === curSide) cnt++;
    }
    return cnt;
  }
  function baySceneOff() { return BAYOFF[bayIdxNow() % BAYOFF.length]; }
  function damp(t, L) { return t / Math.sqrt(1 + t * t / (L * L)); }      // 작은 기울기는 그대로, 큰 기울기는 L에서 멎는다
  var EYEL = new THREE.Vector3();
  function sceneSync() {      // 눈이 옮겨 갈 때마다 — 유리마다 창밖 사진의 어느 조각이 보이는지만 다시 가리킨다(그림은 다시 그리지 않는다 — 꼭짓점 넷의 자리 값만 바뀐다)
    if (!SCN.tex) return;
    var hz = clamp(scnHzOf(scnNow(), tierNow()) + flrDef(C.flr).dhz, 160, 620), doff = baySceneOff();
    var s = SCN.PX / (1 + SCN.D / SCN.E0), yv = Math.sin(V.yaw) * SCN.YAW * V.t, zG = -(R.T - 0.02), key, o, w, g, E, ez, M = 1, sx = 0, sy = 0, off = 0, pa, ua, i, cv, nq, list, wl, wr, hh, kz, bp, bu, cx, cy;
    function U(x) { return (off + (x * M + sx) * s) / (2 * SCN.W); }
    function Vv(y) { return 1 - (SCN.TOP + hz - ((y - SCN.EY) * M + sy) * s) / SCN.TH; }
    function pr(xe) { return E.x + (xe - E.x) * kz; }      // 속지의 끝이 눈에서 볼 때 유리의 어디에 겹치는지
    for (key in POOL) {
      o = POOL[key]; if (o.kind !== 'glass' || !o.live) continue;
      w = WINS[+key.slice(1)]; if (!w) continue;
      g = WG[w.wall]; g.updateMatrixWorld();
      E = g.worldToLocal(EYEL.set(cam.position.x - yv, cam.position.y, cam.position.z));      // 벽 기준의 눈 자리 — 눈높이에서 옆으로 돌려 보면 그쪽으로 조금 옮겨 선 것처럼
      ez = Math.max(0.5, E.z - zG); M = 1 + SCN.D / clamp(ez, SCN.EZ[0], SCN.EZ[1]);      // 다가가면 창은 커지는데 먼 풍경은 그대로 — 창에 풍경이 더 많이 든다
      sx = SCN.D * damp(-E.x / ez, SCN.LX); sy = SCN.D * damp((SCN.EY - E.y) / ez, SCN.LY); off = SCN.W / 2 + SCN.OFF[w.wall] + doff;
      var wgh = Math.max(0.1, (w.top - w.sill) * Math.max(0.001, GLS.k)), ybLim = SCN.TOP + SCN.H - 4, ytLim = SCN.TOP * 0.22;
      if (wgh * M * s > ybLim - ytLim) M = (ybLim - ytLim) / (wgh * s);      // 393번: 세로·가로 균일 축척으로 큰 창도 실제 사진 안에 수용(찌그러짐 없음)
      var pyBot = SCN.TOP + hz - ((w.sill - SCN.EY) * M + sy) * s;
      if (pyBot > ybLim) sy += (pyBot - ybLim) / s;      // 393번: 창 하단이 실제 사진 끝(ybLim)을 넘어 블러 연장 띠로 빠지지 않도록 보정
      var pyTop = SCN.TOP + hz - ((w.sill + wgh - SCN.EY) * M + sy) * s;
      if (pyTop < ytLim) sy -= (ytLim - pyTop) / s;
      pa = o.m.geometry.attributes.position; ua = o.m.geometry.attributes.uv; if (!pa || !ua) continue;
      cx = o.m.position.x; cy = o.m.position.y;
      for (i = 0; i < pa.count; i++) ua.setXY(i, U(cx + pa.getX(i)), Vv(cy + pa.getY(i)));
      ua.needsUpdate = true;
      if (o.pSky && o.pSky.geometry && o.pSky.geometry.userData && o.pSky.geometry.userData.ang) {      // 413번: 원경 3D 곡면(26m) 실시간 UV 정합(진짜 3D 원근 시차)
        var sGeo = o.pSky.geometry, sAng = sGeo.userData.ang, sY = sGeo.userData.yy, sU = sGeo.attributes.uv;
        var eyeBlend = ease(V.t), yLift = (cam.position.y - SCN.EY) * (1 - eyeBlend) * 0.92;
        var uBase = SCN.W / 2 + SCN.OFF[w.wall] + doff + w.x * 180;
        var vTopLim = SCN.TOP * 0.24, vBotLim = SCN.TOP + SCN.H - 6;
        var pyScale = 34.5 * (0.48 + 0.52 * eyeBlend);
        for (i = 0; i < sAng.length; i++) {
          var pxS = uBase + sAng[i] * 1160;
          var pyS = clamp(SCN.TOP + hz - ((sY[i] + yLift) - SCN.EY) * pyScale, vTopLim, vBotLim);
          sU.setXY(i, pxS / (2 * SCN.W), 1 - pyS / SCN.TH);
        }
        sU.needsUpdate = true;
      }
      cv = o.cov; nq = 0;      // 속지가 가린 자리에는 흐린 그림을 — 걷힌 자리는 또렷하다
      if (cv && o.mb.material.map) {
        E = g.worldToLocal(EYEL.copy(cam.position)); kz = E.z - cv.z > 0.05 ? (E.z - zG) / (E.z - cv.z) : 1;
        list = cv.g0 == null ? [[pr(cv.a), pr(cv.b)]] : [[pr(cv.a), pr(cv.g0)], [pr(cv.g1), pr(cv.b)]];
        wl = w.x - w.w / 2; wr = w.x + w.w / 2; hh = (w.top - w.sill) * Math.max(0.001, GLS.k) / 2; bp = o.mb.geometry.attributes.position; bu = o.mb.geometry.attributes.uv;
        for (i = 0; i < list.length; i++) {
          var a = Math.max(wl, list[i][0]), b = Math.min(wr, list[i][1]), q = nq * 4; if (b - a < 0.002) continue;
          bp.setXYZ(q, a - cx, -hh, 0); bp.setXYZ(q + 1, b - cx, -hh, 0); bp.setXYZ(q + 2, b - cx, hh, 0); bp.setXYZ(q + 3, a - cx, hh, 0);
          bu.setXY(q, U(a), Vv(cy - hh)); bu.setXY(q + 1, U(b), Vv(cy - hh)); bu.setXY(q + 2, U(b), Vv(cy + hh)); bu.setXY(q + 3, U(a), Vv(cy + hh)); nq++;
        }
        bp.needsUpdate = bu.needsUpdate = true;
      }
      o.mb.geometry.setDrawRange(0, nq * 6); o.mb.visible = nq > 0;
    }
  }

  // 403번: Paint를 MeshStandardMaterial 기반 PBR로 업그레이드(측정 전에는 빗금 유지, 벽지 PBR · 바닥 PBR 지원)
  function Paint(both, opts) {
    this.tex = hatchTex(); this.isWall = !!(opts && opts.wall); this.isCeil = !!(opts && opts.ceil);
    this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: this.tex, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.55, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.28, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    if (both) this.mat.side = THREE.DoubleSide; this.hex = null;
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
      m.map = this.tex; m.normalMap = null; m.roughnessMap = null; m.roughness = 0.90; m.color.set('#ffffff'); m.emissiveIntensity = 0.28; m.needsUpdate = true; this.hex = null; invalidate(); return;
    }
    if (this.isWall) {
      this.hex = hex; var wp = PBR_OPT.getWallpaperPBR(hex);
      var cT = wp.map.clone(), nT = wp.normalMap.clone(); cT.needsUpdate = nT.needsUpdate = true;
      this.dress(cT, [0.145, 0.145], nT, null, false);
      m.envMapIntensity = this.isCeil ? 0.14 : 0.48; return;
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

  // ───── 방 짓기 ─────
  function mesh(mat, layer) { var m = new THREE.Mesh(new THREE.BufferGeometry(), mat); if (layer) m.layers.set(layer); return m; }
  function lines(mat) { return new THREE.LineSegments(new THREE.BufferGeometry(), mat || lineMat); }
  function setGeo(m, g) { m.geometry.dispose(); m.geometry = g; }
  function clothN(g) {      // 381번: 379번과 같은 값(삼각형 넓이만큼 더한 면 방향)을 숫자 배열로 바로 셈 — 여닫을 때마다 셈하므로 가볍게
    if (!g || !g.index || !g.attributes.position || g.attributes.normal) return g;
    var p = g.attributes.position.array, ix = g.index.array, n = new Float32Array(p.length), i, a, b, c, ux, uy, uz, vx, vy, vz, nx, ny, nz, l;
    for (i = 0; i < ix.length; i += 3) {
      a = ix[i] * 3; b = ix[i + 1] * 3; c = ix[i + 2] * 3;
      ux = p[b] - p[a]; uy = p[b + 1] - p[a + 1]; uz = p[b + 2] - p[a + 2]; vx = p[c] - p[a]; vy = p[c + 1] - p[a + 1]; vz = p[c + 2] - p[a + 2];
      nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx;
      n[a] += nx; n[a + 1] += ny; n[a + 2] += nz; n[b] += nx; n[b + 1] += ny; n[b + 2] += nz; n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
    }
    for (i = 0; i < n.length; i += 3) { l = Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g;
  }      // 379번: 커튼 천(겉지 · 속지)에 매끈한 면 방향 — 밤 천장 등빛에 주름 조각마다 가는 줄이 생기지 않게
  function setEdges(l, g) { l.geometry.dispose(); l.geometry = new THREE.EdgesGeometry(g); }
  function setLines(l, pts) { l.geometry.dispose(); l.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); }

  var slab = mesh(modelMat), slabE = lines(); slab.add(slabE); scene.add(slab);
  var floorP = new Paint(false), floorM = mesh(floorP.mat), floorE = lines(), floorId = mesh(idMat(2), 1);
  floorM.receiveShadow = true;
  var floorAO = mesh(aoWallMat); floorAO.position.z = 0.0005; floorAO.userData.noSun = true; floorAO.raycast = function () {};      // 412번: 바닥 둘레 구석 그림자
  floorM.rotation.x = floorId.rotation.x = -Math.PI / 2; floorM.position.y = floorId.position.y = 0.001; floorM.add(floorE, floorAO); scene.add(floorM, floorId);
  var ceilP = new Paint(false, { wall: true, ceil: true }), ceil = mesh(ceilP.mat), ceilE = lines(), ceilId = mesh(idMat(1), 1);

  ceil.receiveShadow = true;
  var ceilAO = mesh(aoWallMat); ceilAO.position.z = 0.0015; ceilAO.userData.noSun = true; ceilAO.raycast = function () {};      // 412번: 천장 둘레 구석 그림자
  ceil.rotation.x = ceilId.rotation.x = Math.PI / 2; ceil.add(ceilE, ceilAO); scene.add(ceil, ceilId);
  var roofShMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });      // 405번: 카메라에는 투명하지만 천장·숨겨진 벽도 햇빛 그림자를 막아 창문으로만 빛이 들게
  var roofSh = mesh(roofShMat); roofSh.castShadow = true; roofSh.receiveShadow = false; roofSh.renderOrder = -1; scene.add(roofSh);

  var moldMat = pbrStd('#F8F6F2', 0.68);      // 408번: 한국 아파트 표준 슬림 평몰딩 재질(검은 외곽선 없음)
  var WALLS = [0, 1, 2, 3].map(function () {      // 0 창 벽(뒤) · 1 오른쪽 · 2 앞 · 3 왼쪽
    var w = { vis: new THREE.Group(), p: new Paint(false, { wall: true }), n: new THREE.Vector3(), pos: new THREE.Vector3() };
    w.body = mesh(wallMat); w.body.castShadow = false; w.body.receiveShadow = true; w.bodyE = lines(); w.body.add(w.bodyE);
    w.shBody = mesh(roofShMat); w.shBody.castShadow = true; w.shBody.receiveShadow = false; w.shBody.renderOrder = -1;
    w.face = mesh(w.p.mat); w.face.receiveShadow = true; w.faceE = lines(); w.face.add(w.faceE);
    w.base = [mesh(modelMat), mesh(modelMat)]; w.base[0].receiveShadow = w.base[1].receiveShadow = true; w.baseE = [lines(), lines()];
    w.base[0].add(w.baseE[0]); w.base[1].add(w.baseE[1]);
    w.ao = mesh(aoWallMat); w.ao.userData.noSun = true; w.ao.raycast = function () {};      // 412번: 벽 모서리·걸레받이·천장 경계 구석 그림자
    w.aoBox = mesh(aoBoxMat); w.aoBox.userData.noSun = true; w.aoBox.raycast = function () {};      // 412번: 커튼박스 안쪽 깊은 구석 그림자
    w.mold = [];      // 408번: 천장·커튼박스 슬림 평몰딩 조각(w.vis 자식으로 앞벽 숨김 자동 연동)
    w.id = mesh(idMat(1), 1);
    w.vis.add(w.body, w.face, w.base[0], w.base[1], w.ao, w.aoBox); scene.add(w.vis, w.shBody, w.id);
    return w;
  });

  // 커튼박스 — 벽마다 한 벌: 벽 위로 올라간 벽(back · face), 천장 끝 턱(lip), 박스 안 천장(cap), 박스 양 끝(end). 위에서 보면 벽 위의 홈으로 보인다
  WALLS.forEach(function (w, i) {
    var b = w.bx = { back: mesh(modelMat), backE: lines(), face: mesh(w.p.mat), lip: mesh(modelMat), lipE: lines(), cap: mesh(w.p.mat), end: [mesh(WALLS[(i + 3) % 4].p.mat), mesh(WALLS[(i + 1) % 4].p.mat)], faceId: mesh(idMat(1), 1), capId: mesh(idMat(1), 1), fill: [mesh(ceilP.mat), mesh(ceilP.mat)], fillE: [lines(), lines()] };      // fill: 박스가 벽 끝까지 안 가면 그 바깥의 천장
    b.fill.forEach(function (f, j) { f.rotation.x = Math.PI / 2; f.add(b.fillE[j]); w.vis.add(f); });
    b.back.add(b.backE); b.lip.add(b.lipE); b.cap.rotation.x = b.capId.rotation.x = Math.PI / 2; b.end[0].rotation.y = Math.PI / 2; b.end[1].rotation.y = -Math.PI / 2;
    w.vis.add(b.back, b.face, b.lip, b.cap, b.end[0], b.end[1]);
    w.idg = new THREE.Group(); w.idg.add(b.faceId, b.capId); scene.add(w.idg);
  });

  var sashMat = pbrStd('#FBFAF7', 0.42, { side: THREE.DoubleSide });   // 샷시 (403번 PBR)
  var sillMat = pbrStd('#F3F0EA', 0.48);      // 408번: 일반 창 하단 슬림 창대석
  var sashLineMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.16 });      // 384번 · 408번: 모형 만화선 완화
  var gripMat = pbrStd('#C9C8C3', 0.30, { metalness: 0.55 }), gripDark = pbrStd('#4A4744', 0.42, { metalness: 0.35 });
  var tickMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0 });      // 408번: 프레넬 유리 반사 도입으로 만화 빗금 숨김
  var patchMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  var railMat = pbrStd('#F6F4EF', 0.32, { metalness: 0.16 });      // 412번: 새틴 알루미늄 화이트 레일·카세트
  var SHMATS = [];      // 속커튼 — 벌마다 제 재료(비침을 폭마다 다르게 그리는 덮개 그림을 가진다)
  // 벽마다 창 · 커튼 · 블라인드가 붙는 자리 — 벽 가운데 바닥이 원점, x는 벽을 따라, z는 방 안쪽으로
  var WG = [0, 1, 2, 3].map(function () { var g = new THREE.Group(); scene.add(g); return g; });
  var POOL = {};      // 창마다(유리 · 바닥 빛 · 블라인드) · 벽마다(커튼 한 벌) 만들어 두고 다시 쓴다
  function pool(key, make) { var o = POOL[key]; if (!o) o = POOL[key] = make(); o.live = true; return o; }
  // 410번 · 413번(결정 #670 · #671): 창밖 스텐실 3D 포털 재질(창별 고유 stencilRef로 ㄱ자 다중 창 겹침 0% · 모형 보기 돌출 0%)
  var portalMidTex = (function () {      // 413번: 대기 원근감이 스민 아파트 단지 조경 수목 중경 텍스처(1:1 비율 세밀한 다층 잎군)
    var c = document.createElement('canvas'); c.width = 1024; c.height = 256; var g = c.getContext('2d'), sd = 4137, i, j;
    function rn() { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }
    var crowns = [];
    for (i = 0; i < 24; i++) crowns.push({ x: (i + 0.5) / 24 * 1024 + (rn() - 0.5) * 26, y: 146 + (rn() - 0.5) * 58, rx: 32 + rn() * 34, ry: 26 + rn() * 28 });
    // 1겹: 먼 대기 안개 낀 뒤쪽 수관
    crowns.forEach(function (cr) {
      for (j = 0; j < 42; j++) {
        var a = rn() * Math.PI * 2, rr = Math.pow(rn(), 0.62), px = cr.x + Math.cos(a) * cr.rx * 1.1 * rr, py = cr.y + Math.sin(a) * cr.ry * rr + 10;
        var rad = 5 + rn() * 9, lum = 88 + Math.round(rn() * 24);
        g.fillStyle = 'rgba(' + (lum - 4) + ',' + (lum + 12) + ',' + (lum - 10) + ',0.32)';
        g.beginPath(); g.ellipse(px, py, rad * 1.15, rad * 0.85, rn() * Math.PI, 0, Math.PI * 2); g.fill();
      }
    });
    // 2겹: 중간 잎 뭉치(자연스러운 세이지·올리브 톤)
    crowns.forEach(function (cr) {
      for (j = 0; j < 85; j++) {
        var a = rn() * Math.PI * 2, rr = Math.pow(rn(), 0.72), px = cr.x + Math.cos(a) * cr.rx * 0.94 * rr, py = cr.y + Math.sin(a) * cr.ry * 0.92 * rr + 14;
        var rad = 2.6 + rn() * 5.2, sh = clamp((py - (cr.y - cr.ry)) / (cr.ry * 2.1), 0, 1);
        var r0 = Math.round(108 - sh * 48 + (rn() - 0.5) * 14), g0 = Math.round(128 - sh * 46 + (rn() - 0.5) * 16), b0 = Math.round(86 - sh * 34 + (rn() - 0.5) * 10);
        g.fillStyle = 'rgba(' + r0 + ',' + g0 + ',' + b0 + ',0.66)';
        g.beginPath(); g.ellipse(px, py, rad * 1.25, rad * 0.78, rn() * Math.PI, 0, Math.PI * 2); g.fill();
      }
    });
    // 3겹: 햇빛 받은 상단 미세 잎 끝 하이라이트
    crowns.forEach(function (cr) {
      for (j = 0; j < 34; j++) {
        var a = -Math.PI * (0.10 + rn() * 0.80), rr = 0.25 + rn() * 0.68, px = cr.x + Math.cos(a) * cr.rx * 0.84 * rr, py = cr.y + Math.sin(a) * cr.ry * 0.78 * rr + 2;
        var rad = 2.0 + rn() * 3.8;
        g.fillStyle = 'rgba(154,172,126,0.46)';
        g.beginPath(); g.ellipse(px, py, rad * 1.25, rad * 0.76, rn() * Math.PI, 0, Math.PI * 2); g.fill();
      }
    });
    var bgGr = g.createLinearGradient(0, 182, 0, 256); bgGr.addColorStop(0, 'rgba(66,80,56,0)'); bgGr.addColorStop(0.58, 'rgba(58,72,50,0.78)'); bgGr.addColorStop(1, 'rgba(50,62,44,0.88)');
    g.fillStyle = bgGr; g.fillRect(0, 182, 1024, 74);
    var tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.wrapT = THREE.ClampToEdgeWrapping; tx.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); return tx;
  })();
  function mkPortalRailMat(ref) { return new THREE.MeshStandardMaterial({ color: '#3E3C39', roughness: 0.44, metalness: 0.52, stencilWrite: true, stencilRef: ref || 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp }); }
  function mkPortalArchMat(ref) { return new THREE.MeshStandardMaterial({ color: '#D6D1C8', roughness: 0.88, metalness: 0.0, stencilWrite: true, stencilRef: ref || 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp }); }
  function mkPortalMidMat(ref) { return new THREE.MeshBasicMaterial({ map: portalMidTex, color: 0xffffff, transparent: true, opacity: 0.88, depthWrite: false, depthTest: true, toneMapped: false, side: THREE.FrontSide, stencilWrite: true, stencilRef: ref || 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp }); }
  function mkPortalCylGeo(R, arcRad, y0, y1, segX, uRep) {      // 413번: 창밖 원경(26m)·중경(5.5~9.5m) 곡면 3D 막
    var nC = segX + 1, P = new Float32Array(nC * 2 * 3), U = new Float32Array(nC * 2 * 2), I = new Uint16Array(segX * 6), ang = new Float32Array(nC * 2), yy = new Float32Array(nC * 2), i;
    for (i = 0; i < nC; i++) {
      var t = i / segX, a = (t - 0.5) * arcRad, x = Math.sin(a) * R, z = -Math.cos(a) * R, v0 = i * 2, v1 = v0 + 1;
      P[v0 * 3] = x; P[v0 * 3 + 1] = y0; P[v0 * 3 + 2] = z; ang[v0] = a; yy[v0] = y0; U[v0 * 2] = t * (uRep || 1); U[v0 * 2 + 1] = 0;
      P[v1 * 3] = x; P[v1 * 3 + 1] = y1; P[v1 * 3 + 2] = z; ang[v1] = a; yy[v1] = y1; U[v1 * 2] = t * (uRep || 1); U[v1 * 2 + 1] = 1;
    }
    for (i = 0; i < segX; i++) {
      var q = i * 6, b = i * 2;
      I[q] = b; I[q + 1] = b + 2; I[q + 2] = b + 3; I[q + 3] = b; I[q + 4] = b + 3; I[q + 5] = b + 1;
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1));
    g.userData = { ang: ang, yy: yy }; return g;
  }
  function portalMidSpec() {      // 413번: 풍경·층수별 중경 조경 배치(1:1 텍스처 비율 유지 · 1층 풍부 · 중층 난간 아래 은은 · 고층/도심/한강 숨김)
    var sc = scnNow(), tr = tierNow();
    if (tr === 'hi' || sc === 'city') return { on: false };
    if (tr === '1f') return { on: true, R: 6.2, y0: -1.65, y1: 1.50, op: 0.82, uRep: 1.0 };
    if (sc === 'hangang') return { on: false };
    return { on: true, R: 9.8, y0: -2.05, y1: 0.65, op: 0.70, uRep: 1.9 };
  }
  var PORTAL_LC = { gc: [1, 1, 1], uN: 0 };
  function portalSyncLight(gc, uN) {
    PORTAL_LC.gc = gc; PORTAL_LC.uN = uN;
    var dK = 1 - uN * 0.78, mSp = portalMidSpec();
    var rr = 0.24 * gc[0] * dK + 0.04 * uN, rg = 0.23 * gc[1] * dK + 0.045 * uN, rb = 0.22 * gc[2] * dK + 0.055 * uN;
    var ar = 0.84 * gc[0] * dK + 0.12 * uN, ag = 0.82 * gc[1] * dK + 0.13 * uN, ab = 0.78 * gc[2] * dK + 0.16 * uN;
    var mr = (0.94 * gc[0]) * (1 - uN * 0.84) + 0.06 * uN, mg = (0.96 * gc[1]) * (1 - uN * 0.82) + 0.08 * uN, mb = (0.98 * gc[2]) * (1 - uN * 0.76) + 0.13 * uN;
    for (var k in POOL) {
      var o = POOL[k];
      if (!o || o.kind !== 'glass') continue;
      if (o.pRail && o.pRail.material) o.pRail.material.color.setRGB(rr, rg, rb);
      if (o.pArch && o.pArch.material) o.pArch.material.color.setRGB(ar, ag, ab);
      if (o.pMid && o.pMid.material) { o.pMid.material.color.setRGB(mr, mg, mb); o.pMid.material.opacity = mSp.on ? mSp.op * (1 - uN * 0.08) : 0; }
    }
  }
  function mergeBoxesGeo(list) {      // 410번: 다수의 3D 난간·처마 부재를 1개 BufferGeometry(draw call 1번)로 합침
    var n = list.length; if (!n) return new THREE.BufferGeometry();
    var pos = new Float32Array(n * 24 * 3), nrm = new Float32Array(n * 24 * 3), idx = new Uint16Array(n * 36);
    var ref = new THREE.BoxGeometry(1, 1, 1), rp = ref.attributes.position.array, rn = ref.attributes.normal.array, ri = ref.index.array;
    for (var i = 0; i < n; i++) {
      var b = list[i], sx = b[0], sy = b[1], sz = b[2], cx = b[3], cy = b[4], cz = b[5], vo = i * 24, po = vo * 3, io = i * 36, k;
      for (k = 0; k < 72; k += 3) { pos[po + k] = rp[k] * sx + cx; pos[po + k + 1] = rp[k + 1] * sy + cy; pos[po + k + 2] = rp[k + 2] * sz + cz; nrm[po + k] = rn[k]; nrm[po + k + 1] = rn[k + 1]; nrm[po + k + 2] = rn[k + 2]; }
      for (k = 0; k < 36; k++) idx[io + k] = ri[k] + vo;
    }
    ref.dispose();
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    return g;
  }
  function buildPortal(o, w, h, sill, T) {      // 410번: 한국 아파트 3D 발코니 난간(표준 1.15m / 일반창 안전 난간) + 외벽 처마·발코니 턱
    var rw = w + 0.72, zr = -T - 0.22, full = sill < 0.35;
    var y0 = full ? 0.0 : sill + 0.03;
    var yTop = full ? Math.min(sill + h - 0.12, 1.15) : Math.min(sill + h - 0.12, sill + 0.56);
    var rails = [];
    if (yTop - y0 > 0.18) {
      rails.push([rw, 0.036, 0.052, 0, yTop - 0.018, zr]);      // 상부 핸드레일
      rails.push([rw, 0.022, 0.030, 0, y0 + 0.07, zr]);        // 하부 가로 바
      var span = Math.max(0.4, rw - 0.12), np = Math.max(2, Math.round(span / 1.15) + 1), i, px;
      for (i = 0; i < np; i++) {
        px = -span / 2 + span * i / (np - 1);
        rails.push([0.032, yTop - y0, 0.036, px, (y0 + yTop) / 2, zr]);      // 수직 메인 지주
      }
      var balH = Math.max(0.08, yTop - y0 - 0.10), nb = Math.max(3, Math.floor(span / 0.115));
      for (i = 1; i < nb; i++) {
        px = -span / 2 + span * i / nb;
        rails.push([0.011, balH, 0.016, px, y0 + 0.07 + balH / 2, zr]);      // 11.5cm 간격 슬림 세로 안전 살
      }
      [-1, 1].forEach(function (sd) {      // 외벽 고정 브래킷
        var bx0 = sd * (w / 2 + 0.12);
        rails.push([0.026, 0.026, 0.22, bx0, yTop - 0.02, -T - 0.11]);
        rails.push([0.026, 0.026, 0.22, bx0, y0 + 0.07, -T - 0.11]);
      });
    }
    setGeo(o.pRail, mergeBoxesGeo(rails));
    var arch = [
      [rw + 0.4, 0.10, 0.34, 0, sill + h + 0.05, -T - 0.17],      // 창 상단 외벽 처마 턱(올려다볼 때 깊이감)
      [0.24, h + 0.30, 0.28, -w / 2 - 0.14, sill + h / 2, -T - 0.14],      // 좌측 외벽 기둥 턱
      [0.24, h + 0.30, 0.28,  w / 2 + 0.14, sill + h / 2, -T - 0.14]       // 우측 외벽 기둥 턱
    ];
    if (full) arch.push([rw + 0.4, 0.08, 0.34, 0, -0.04, -T - 0.17]);      // 발코니 외부 바닥 슬래브 턱
    setGeo(o.pArch, mergeBoxesGeo(arch));
    if (!o.pSky.geometry || !o.pSky.geometry.userData || !o.pSky.geometry.userData.ang) setGeo(o.pSky, mkPortalCylGeo(26.0, 2.65, -44.0, 28.0, 32, 1));
    portalRebuildMid(o);
  }
  function portalSetRef(o, ref) {      // 413번: 창별 고유 스텐실 번호(1~250) 배정
    if (o.stRef === ref) return;
    o.stRef = ref;
    [o.m, o.pSky, o.pArch, o.pRail, o.pMid, o.glRefl].forEach(function (x) { if (x && x.material) x.material.stencilRef = ref; });
  }
  function portalRebuildMid(o) {      // 413번: 층수·풍경별 중경 3D 조경 곡면 갱신
    var sp = portalMidSpec(), sig = sp.on ? [sp.R, sp.y0, sp.y1, sp.uRep].join('|') : 'off';
    if (o.midSig !== sig) {
      o.midSig = sig;
      if (sp.on) setGeo(o.pMid, mkPortalCylGeo(sp.R, 2.05, sp.y0, sp.y1, 20, sp.uRep));
      else setGeo(o.pMid, new THREE.BufferGeometry());
    }
    if (o.pMid) o.pMid.visible = o.live && GLS.k > 0.001 && sp.on;
  }
  function portalSyncVis() {
    var on = railOnNow(), gon = GLS.k > 0.001, mOn = portalMidSpec().on;
    for (var k in POOL) {
      var o = POOL[k];
      if (o && o.kind === 'glass' && o.portal) {
        o.portal.visible = o.live && gon;
        o.pSky.visible = o.live && gon;
        o.pRail.visible = o.live && gon && on;
        o.pArch.visible = o.live && gon;
        portalRebuildMid(o);
        o.pMid.visible = o.live && gon && mOn;
        if (o.glRefl) o.glRefl.visible = o.live && gon;
      }
    }
    portalSyncLight(PORTAL_LC.gc, PORTAL_LC.uN);
  }
  function mkGlass() {      // 410번 · 413번: m(스텐실 마스크) → pSky(26m 곡면 원경) → pArch/pRail(3D 난간) → mb(속지 흐림) → 투명 pMid(중경 조경) → glRefl(전면 프레넬 반사)
    var o = { kind: 'glass', stRef: 1, midSig: '', m: mesh(glassMaskMat(1)), g: new THREE.Group(), t: lines(tickMat), portal: new THREE.Group(), pSky: mesh(glassMat(false, 1)), pMid: mesh(mkPortalMidMat(1)), pRail: mesh(mkPortalRailMat(1)), pArch: mesh(mkPortalArchMat(1)), glRefl: mesh(glassReflMat(1)), cov: null }, bg = new THREE.BufferGeometry();
    o.m.renderOrder = 1;
    o.pSky.renderOrder = 2; o.pSky.frustumCulled = false;
    o.pArch.renderOrder = o.pRail.renderOrder = 3;
    o.pMid.renderOrder = -2; o.pMid.frustumCulled = false;      // 투명 패스 1번: depthTest=true로 3D 난간·흐린 유리 뒤에만 그려짐
    o.glRefl.renderOrder = -1; o.glRefl.position.z = 0.001;     // 투명 패스 2번: 3D 난간 앞쪽 유리 표면 프레넬 반사
    [o.pSky, o.pMid, o.pRail, o.pArch, o.glRefl].forEach(function (x) { x.userData.noSun = true; x.raycast = function () {}; });
    o.portal.add(o.pSky, o.pMid, o.pArch, o.pRail);
    o.m.add(o.glRefl);
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3)); bg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(16), 2)); bg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); bg.setDrawRange(0, 0);
    o.mb = new THREE.Mesh(bg, glassMat(true)); o.mb.position.z = 0.003; o.mb.renderOrder = 4; o.mb.frustumCulled = false; o.mb.visible = false; o.m.add(o.mb); o.m.userData.noSun = o.mb.userData.noSun = true;
    return o;
  }
  function mkPatch() { var o = { kind: 'patch', m: mesh(patchMat) }; o.m.rotation.x = -Math.PI / 2; return o; }
  function mkDrape() {
    var d = { p: new Paint(false), pbrSig: '' };
    d.p.mat.polygonOffset = false;
    d.m = mesh(d.p.mat); d.m.castShadow = true; d.m.receiveShadow = true;
    d.f = lines(foldMat); d.e = lines(hemMat); d.pn = lines(pinMat); d.h = lines(stitchMat); d.id = mesh(idMat(3, true), 3);
    d.f.visible = true;
    d.m.add(d.f, d.e, d.pn, d.h, d.id); d.m.userData.hit = 'curtain'; return d;
  }
  function mkSet() {
    var acv = document.createElement('canvas'); acv.width = 512; acv.height = 2;
    var atex = new THREE.CanvasTexture(acv); atex.minFilter = atex.magFilter = THREE.LinearFilter; atex.generateMipmaps = false;
    var shMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(SHEER0), roughness: 0.85, metalness: 0.0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }); SHMATS.push(shMat);
    var o = { kind: 'set', l: mkDrape(), r: mkDrape(), sh: mesh(shMat), shBase: shMat, shPbrSig: '', shF: lines(foldMat), shE: lines(foldMat), shH: mesh(shMat), shHL: lines(stitchMat), shId: mesh(idMat(3, true), 3), rail: mesh(railMat), railE: lines(), rail2: mesh(railMat), rail2E: lines(), zone: mesh(idMat(3), 2), actx: acv.getContext('2d'), atex: atex, asig: '' };
    o.sh.receiveShadow = true; o.sh.castShadow = false; o.sh.renderOrder = 6; o.shH.visible = false;      // 418번: 유리·샷시·난간·반사막 다음 광학 합성
    o.railE.visible = o.rail2E.visible = false;      // 412번: 3D 프로필 레일은 검은 모형 선 없이 PBR 음영
    o.sh.add(o.shF, o.shE, o.shH, o.shHL, o.shId); o.sh.userData.hit = 'curtain'; o.rail.add(o.railE); o.rail2.add(o.rail2E);
    o.gl = gshAt(1, 1, 0, 0, 1.1); o.gr = gshAt(1, 1, 0, 0, 1.1); o.gs = gshAt(1, 1, 0, 0, 0.6); o.gs2 = gshAt(1, 1, 0, 0, 0.6);
    return o;
  }
  function mkBlind() {
    var b = { kind: 'blind', p: new Paint(false), ps: new Paint(true), pbrSig: '', pbrBandSig: '' };
    b.p.mat.polygonOffset = false; b.ps.mat.polygonOffset = false;
    b.m = mesh(b.p.mat); b.m.castShadow = true; b.m.receiveShadow = true;
    b.f = lines(foldMat); b.e = lines(hemMat); b.id = mesh(idMat(3, true), 3);
    b.sm = mesh(b.ps.mat); b.sm.castShadow = true; b.sm.receiveShadow = true;
    b.mat2Base = b.mat2 = new THREE.MeshStandardMaterial({ color: new THREE.Color(BG), roughness: 0.80, metalness: 0.0, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
    b.m2 = mesh(b.mat2); b.m4 = mesh(b.mat2); b.m2.receiveShadow = b.m4.receiveShadow = true; b.m4.renderOrder = 1; b.m2.renderOrder = 2; b.band = false;
    b.tpMat = new THREE.MeshStandardMaterial({ color: 0xf4efe7, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide });
    b.tp = mesh(b.tpMat); b.tp.castShadow = true; b.tp.receiveShadow = true; b.tp.visible = false;
    b.hit = mesh(new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })); b.hit.userData.hit = 'curtain';
    b.ov = mesh(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false })); b.ov.renderOrder = 3; b.ov.position.z = 0.0006;
    b.botBar = mesh(railMat); b.botBar.castShadow = true; b.botBar.receiveShadow = true; b.botBar.visible = false;      // 412번: 콤비·롤 입체 하단 바
    b.cord = mesh(cordMat); b.cord.userData.noSun = true; b.cord.raycast = function () {}; b.cord.visible = false;      // 412번: 우측 조절 줄
    b.m.add(b.f, b.e, b.id, b.sm, b.m4, b.m2, b.tp, b.ov, b.hit, b.botBar, b.cord);
    b.cas = mesh(railMat); b.cas.castShadow = true; b.cas.receiveShadow = true; b.casE = lines(); b.casE.visible = false; b.cas.add(b.casE); b.zone = mesh(idMat(3), 2); return b;
  }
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
  // 레일 자리(벽에서 떨어진 거리) — 커튼박스가 있으면 그 앞뒤 폭 안에 들어간다. 폭이 좁으면 두 줄이 서로 붙는다
  function railZ(i) {
    var b = bx(i), zd, zs, m;
    if (!b.on) return { s: ZS, d: ZD };
    if (kindNow() === 'double') {
      if (b.d >= 0.15) { zd = Math.min(ZD, b.d - 0.045); zs = Math.max(0.035, Math.min(ZS, zd - 0.06)); }
      else {      // 404번: 좁은 커튼박스(6~15 cm)에서도 뒷벽·샷시(1.3 cm)와 앞턱(b.d) 사이를 안전하게 분배
        zs = clamp(b.d * 0.30, 0.024, ZS);
        zd = Math.min(ZD, Math.max(zs + 0.022, b.d * 0.68));
        if (zd > b.d - 0.012) { zd = Math.max(0.032, b.d - 0.012); zs = Math.max(0.020, Math.min(zs, zd - 0.016)); }
      }
      return { s: zs, d: Math.max(zd, zs + 0.016) };
    }
    m = clamp(b.d / 2, Math.min(0.035, b.d * 0.55), ZD); return { s: m, d: m };
  }
  // 실내등(19판, 결정 #406 — 11-25 사장님: 저녁의 실내등의 유무 · 등의 색에 따른 차이, 참고용) — [열쇠, 이름, 방 그림에 곱하는 색, 이름 앞 네모의 색]. 이름은 등 포장에 적힌 말 그대로(전구색 · 주백색 · 주광색). 모두 시안 값
  // 사람 눈은 등 색에 익숙해지므로 세게 물들이지 않는다 — 차이가 읽힐 만큼만. 주광색은 잰 색(낮빛 기준)과 거의 같고, 끄면 어둑하고 푸르스름하다. 처음 값은 주광색(C.lamp — 공간마다 남는다)
  var LAMPS = [['off', '끔', [0.5, 0.53, 0.6], null], ['warm', '전구색', [1, 0.94, 0.83], '#F3D3A2'], ['mid', '주백색', [1, 0.97, 0.915], '#F6E8CF'], ['cool', '주광색', [0.97, 0.985, 1], '#EEF3FA']];
  // 그리는 법: 방을 다 그린 뒤 화면 가득한 네모 한 장을 '곱하기'로 한 번 더 그린다 — 방이 그려진 자리만 물들고(둘레의 종이는 그대로), 재료 하나하나의 색은 건드리지 않는다. 색 판 · 칩 · 넓이 재기 · 제안 그림은 이 네모를 거치지 않아 잰 색 그대로
  var lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.MultiplyBlending, premultipliedAlpha: true /* 367번 */, transparent: true, depthTest: false, depthWrite: false }), lampScene = new THREE.Scene(), lampCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  (function () { var m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lampMat); m.position.z = -0.5; m.frustumCulled = false; lampScene.add(m); })();
  var LAMPV = [1, 1, 1], LAMPID = 0, lampKey = '', lampSig = '';
  function lampNow() { return C.lamp || 'cool'; }
  function lampGo(anim) {      // 낮 ↔ 밤 · 등 색이 바뀌면 방의 색이 뚝 바뀌지 않고 옮겨 간다
    if ((!QUICK || QLT) && anim !== 'old') { var lm = LIVE >= 0 && STEPS.indexOf(S.step) >= 0 ? ltMul() : [1, 1, 1]; LAMPV = lm.slice(); lampMat.color.setRGB(lm[0], lm[1], lm[2]); return; }      // 293·397번: 방 안 밝기 · 조명 색(밤 비교 멈춘 그림 포함)
    var k = S.night && LIVE >= 0 && STEPS.indexOf(S.step) >= 0 ? lampNow() : '', to = [1, 1, 1], a = LAMPV.slice(), id, i;
    if (k === lampKey) return; lampKey = k;
    for (i = 0; i < LAMPS.length; i++) if (LAMPS[i][0] === k) to = LAMPS[i][2];
    id = ++LAMPID;
    if (anim === false || CALM) { LAMPV = to.slice(); lampMat.color.setRGB(to[0], to[1], to[2]); invalidate(); return; }
    tween(700, function (t) { if (id !== LAMPID) return; LAMPV = a.map(function (v, j) { return v + (to[j] - v) * t; }); lampMat.color.setRGB(LAMPV[0], LAMPV[1], LAMPV[2]); });
  }
  function paintLamp() {      // 실내등 줄 — 밤으로 볼 때만(측정 · 선택), 방이 지어진 뒤에
    ltPaint(); var on = false, h = '';      // 293번: 옛 실내등 줄 대신 빛 조절 한 줄
    if (on) h = '<span class="k">실내등</span>' + LAMPS.map(function (o) { return '<button type="button" class="chip nd' + (lampNow() === o[0] ? ' on' : '') + '" data-chip="lamp" data-key="' + o[0] + '">' + (o[3] ? '<i style="background:' + o[3] + '"></i>' : '') + '<span class="tx"><span class="nm">' + o[1] + '</span></span></button>'; }).join('') + '<span class="note">등 색은 참고용입니다.</span>';
    if (h !== lampSig) { lampSig = h; lampEl.innerHTML = h; lampEl.hidden = !h; }
  }
  var NOSZ = {};
  function CB(g) {      // 커튼 한 벌의 자리 — g: 묶음(없으면 고른 묶음)
    if (!(typeof g === 'object' && g)) g = selG();
    var i = g.wall, key = gkey(g), u = span(g), z = C.sz[key] || NOSZ, bxi = bx(i), hasBox = bxi.on, rz = railZ(i), maxW = u.hi - u.lo, L = maxW;
    var small = u.sill >= 0.4 && u.top - u.sill < 1.6;
    // 다는 높이(hang): 커튼박스가 있으면 박스 안 천장, 없으면 천장 … 창틀 위 사이 어디든 / 아랫단(botY): 바닥에서 1 cm가 기본, 창 아래까지 올릴 수 있다
    var ceilY = R.H + (hasBox ? bxi.h * bxi.k : 0), frameY = Math.min(R.H, u.top + 0.15), floorY = 0.01, sillY = Math.max(floorY, u.sill - 0.2), botMax = Math.max(u.sill, 0.1);
    // 266번(결정 #414): 기장 — '바닥까지'(바닥 위 gap, 처음 1 cm) · '창 아래'(창 아래로 below만큼, 처음 20 cm). 창이 바닥에서 30 cm 안이면(바닥까지 오는 창 · 베란다 창) '바닥까지'만
    var sillOK = u.sill >= 0.3, hem, gap = null, below = null, botY;
    if (z.hem === 'win' && sillOK) { hem = 'win'; below = clamp(z.below == null ? 0.2 : z.below, 0, u.sill); botY = u.sill - below; }
    else if (z.hem || z.bot == null) { hem = 'floor'; gap = clamp(z.gap == null ? 0.01 : z.gap, 0, botMax); botY = gap; }
    else { botY = clamp(z.bot, 0, botMax); hem = sillOK && botY >= 0.1 ? 'win' : 'floor'; }      // 266번 전에 저장한 입체 방(아랫단 높이만 있음) — 그 자리 그대로
    if (sillOK && below == null) below = u.sill - botY;
    if (gap == null) gap = botY;
    var hang = hasBox ? ceilY : z.top == null ? ceilY : clamp(z.top, Math.min(R.H, u.top + 0.05), R.H);      // 266번: 손대기 전에는 늘 천장에서(박스가 있으면 박스 안) — 266번 전의 '작은 창은 창틀 위에서'는 뺌(기본은 벽에서 벽 · 바닥까지, 결정 #414). 창틀 위로는 위 손잡이로
    var topY = hang - 0.03;
    // 266번(결정 #414): 가로 — '벽에서 벽'(처음 값 · 박스가 벽보다 짧으면 박스 끝에서 끝) · '창 기준'(창 왼쪽 ml · 오른쪽 mr, 처음 25 cm씩 · 옆 창 · 벽 끝까지) · '직접'(가로 w · 가운데 cx)
    var minW = Math.min(u.w, maxW), recW = clamp(u.w + 0.5, minW, maxW), mlMax = Math.max(0, u.a - u.lo), mrMax = Math.max(0, u.hi - u.b);
    var mode = z.mode || (z.w != null && !z.full ? 'free' : 'wall'), cw, cx, ml, mr;      // 266번 전에 저장한 입체 방: 가로를 손댔으면 '직접', 아니면 '벽에서 벽'
    if (mode === 'win') { ml = clamp(z.ml == null ? 0.25 : z.ml, 0, mlMax); mr = clamp(z.mr == null ? 0.25 : z.mr, 0, mrMax); cw = u.w + ml + mr; cx = u.a - ml + cw / 2; }
    else if (mode === 'free') { cw = clamp(z.w == null ? recW : z.w, minW, maxW); cx = clamp(z.cx == null ? u.cx : z.cx, u.lo + cw / 2, u.hi - cw / 2); }
    else { cw = maxW; cx = (u.lo + u.hi) / 2; }
    if (mode !== 'win') { ml = Math.max(0, u.a - (cx - cw / 2)); mr = Math.max(0, cx + cw / 2 - u.b); }
    var full = cw >= maxW - 0.0005;
    var nabi = C.pleat === 'nabi', need = Math.max(2, Math.ceil(cw / 0.75 - 0.001));                    // 나비 주름은 2배 주름 — 소폭(1.5 m)으로 가로의 2배가 안 되면 못 만든다: 3.0 m 4폭, 3.6 m 5폭
    var base = z.pok != null ? z.pok : need;      // 370번: 손대기 전 폭 수는 주름과 상관없이 가로 × 2 ÷ 1.5 m 올림 — 견적 앱 2.0배와 같다(결정 #398 · 글 #596, 전에는 일반 주름만 반올림이라 한 폭 적은 가로가 있었음)                              // 손대기 전: 가로 75 cm마다 한 폭 (3.0 m 4폭 · 3.6 m 5폭 · 4.5 m 6폭)
    var cover = Math.max(2, Math.ceil(cw * 1.5 / 1.5 - 0.001));                                        // 일반 주름으로 만들어 주는 가장 적은 배수는 1.5배(결정 #398 — 바람은 2배, 가격 때문에 1.5배를 고르는 손님이 꽤 있고 작은 방은 1.5배도 많이 한다): 3.0 m 3폭, 3.6 m · 4.0 m 4폭, 4.5 m 5폭부터 (결정 #146과 같다)
    var od = C.openDir === 'left' || C.openDir === 'right' ? C.openDir : 'both', one = od !== 'both';      // 396번: 한 장 커튼(왼쪽 · 오른쪽으로 모음)
    var minPok = 1 + (FIN && FIN.fit ? 1 : 0), pok = Math.max(base, minPok), n = pok * (one ? 6 : 3);      // 370·396번: 폭수는 최저 배수보다 적게도 직접 조절 가능(최소 1폭), 주름은 폭당 6개(한 장 2폭 = 12개 · 양쪽 한 자락 = 3개×폭)
    var dmin = one ? clamp(pok * (nabi ? 0.125 : 0.11), 0.12, cw * 0.55) : clamp(pok / 2 * (nabi ? 0.125 : 0.11), 0.1, cw * 0.3);
    var dw = dmin + ((one ? cw : cw / 2) - dmin) * (1 - C.open);      // 걷었을 때 모이는 폭도 폭수를 따라간다
    var cloth = 1.5 / 6, lam = dw / n;                                                                  // 주름 하나에 드는 천 · 주름 하나의 폭
    var A0 = clamp(0.25 * Math.sqrt(Math.max(0, cloth * cloth - lam * lam)), 0.008, 0.045);             // 천이 남는 만큼 앞뒤로 굽이친다
    var smin = one ? clamp(cw * 0.11, 0.10, cw * 0.50) : clamp(cw * 0.055, 0.08, cw * 0.3);
    var sdw = smin + ((one ? cw : cw / 2) - smin) * (1 - C.sopen);      // 19판·396번: 속지 자락의 폭
    return { key: key, wall: i, openDir: od, one: one, smin: smin, sdw: sdw, cw: cw, cx: cx, topY: topY, botY: botY, hang: hang, len: hang - botY, h: topY - botY, cy: (topY + botY) / 2, dw: dw, dmin: dmin, full: full, pok: pok, minPok: minPok, n: n, A: A0, ns: Math.max(6, Math.round(cw * 8)),      // ns: 속커튼은 가로의 2배 · len: 다는 높이에서 아랫단까지(커튼 길이)
      uw: u.w, ucx: u.cx, lo: u.lo, hi: u.hi, usill: u.sill, utop: u.top, L: L, zs: rz.s, zd: rz.d, minW: minW, maxW: maxW, recW: recW, ceilY: ceilY, frameY: frameY, floorY: floorY, sillY: sillY, botMax: botMax, hasBox: hasBox,
      mode: mode, ml: ml, mr: mr, mlMax: mlMax, mrMax: mrMax, ua: u.a, ub: u.b, hem: hem, gap: gap, below: below, sillOK: sillOK };      // 266번
  }
  function szOf(key) { return C.sz[key] || (C.sz[key] = {}); }
  function seedCur(g, w, h) {      // 266번: 앱 품목의 가로 · 높이가 처음 크기(그림과 견적이 같은 숫자에서 시작) — 크기 칸만 새로(폭수 · 위 손잡이로 옮긴 다는 높이는 그대로)
    var z = szOf(gkey(g)), u, m, y;
    ['mode', 'ml', 'mr', 'w', 'cx', 'full', 'hem', 'gap', 'below', 'bot'].forEach(function (k) { delete z[k]; });
    u = CB(g); m = w ? (w - u.uw) / 2 : 0;
    if (!w) { }      // 가로: 벽(박스) 끝에서 끝이면 '벽에서 벽', 창보다 양옆이 같게 넓으면 '창 기준'(양옆 반씩 — 1 cm가 남으면 오른쪽에), 아니면 '직접'
    else if (w >= u.maxW - 0.005) { z.mode = 'wall'; z.full = true; }
    else if (m >= -0.005 && m <= Math.min(u.mlMax, u.mrMax) + 0.005) { z.mode = 'win'; z.ml = Math.max(0, Math.floor(m * 100 + 1e-6) / 100); z.mr = Math.max(0, Math.round((2 * m - z.ml) * 100) / 100); }
    else { z.mode = 'free'; z.w = clamp(w, u.minW, u.maxW); z.full = false; }
    if (h) {      // 높이: 다는 곳에서 바닥 위 10 cm 안까지 내려오면 '바닥까지', 그보다 짧으면 '창 아래 ○ cm'(창이 바닥에서 30 cm 안이면 바닥에서 뜬 채로)
      z.hem = 'floor'; u = CB(g); y = u.hang - h;
      if (u.sillOK && y >= 0.1) { z.hem = 'win'; z.below = clamp(u.usill - y, 0, u.usill); }
      else z.gap = clamp(y, 0, u.botMax);
    }
    u = CB(g); m = { w: w ? cm(u.cw) - Math.round(w * 100) : 0, h: h ? cm(u.len) - Math.round(h * 100) : 0 };      // 품목 크기를 그릴 수 없을 때(창보다 좁거나 · 창을 다 못 덮거나 · 천장보다 긴 길이) — 그린 크기와의 차이를 처음부터 세어 둔다: 완료하면 견적이 장에 보이는 숫자가 된다
    if (m.w || m.h) DELTA.cur = m; else delete DELTA.cur;
  }
  // 블라인드가 걸리는 자리 — 창마다 한 장. 창을 조금 덮되 옆 창과 붙어 있으면 그쪽은 덮지 않는다. 커튼박스가 있고 앞뒤 폭이 넉넉하면 박스 안에서 내려온다(창틀에 달 수도 있다 — C.bat). 폭이 좁으면 창틀에만
  function BB(j) {
    if (j == null || !WINS[j]) j = WINS[S.wsel] ? S.wsel : 0;
    var w = WINS[j], z = C.bl[j] || NOSZ, L = wlen(w.wall), bw = bx(w.wall), K = BK[bkNow()], fits = bw.on && bw.d >= K.box - 0.0005, inBox = fits && C.bat !== 'win', pad = inBox ? 0.1 : 0.04, gl = Infinity, gr = Infinity;
    WINS.forEach(function (o) { if (o === w || o.wall !== w.wall) return; if (o.x < w.x) gl = Math.min(gl, (w.x - w.w / 2) - (o.x + o.w / 2)); else gr = Math.min(gr, (o.x - o.w / 2) - (w.x + w.w / 2)); });
    var sgB = inBox ? boxSeg(w.wall) : { a: -L / 2, b: L / 2 }, mxL = Math.max(-0.005, Math.min(gl / 2 - 0.005, w.x - w.w / 2 - sgB.a)), mxR = Math.max(-0.005, Math.min(gr / 2 - 0.005, sgB.b - (w.x + w.w / 2)));      // 양옆으로 더 나갈 수 있는 만큼(옆 창 · 벽 끝까지)
    var el = Math.min(pad, mxL), er = Math.min(pad, mxR), recW = w.w + el + er, minW = w.w + Math.min(0, mxL) + Math.min(0, mxR), maxW = w.w + mxL + mxR, ex;
    if (z.w != null) { ex = clamp(z.w, minW, maxW) - w.w; el = Math.min(ex / 2, mxL); er = Math.min(ex - el, mxR); el = Math.min(ex - er, mxL); }      // 손댄 가로 — 창 가운데에서 양옆으로, 막힌 쪽이 있으면 남는 만큼 반대쪽으로
    var a = w.x - w.w / 2 - el, b = w.x + w.w / 2 + er;
    var onCeil = !bw.on && C.bat === 'ceil';      // 417번: 커튼박스 없을 때 천장 직부 선택
    var hang = inBox ? R.H + bw.h * bw.k : onCeil ? R.H - 0.005 : Math.min(R.H - 0.01, w.top + 0.12), top = hang - K.cas[0] - (inBox ? 0.01 : 0), botMax = Math.max(w.sill, 0.1);      // hang: 다는 높이(박스 안 천장 · 천장 직부 · 창틀 위)
    var bot = z.bot == null ? Math.max(0.01, w.sill - 0.04) : clamp(z.bot, 0, botMax), full = top - bot, minH = 0.12;
    var h = minH + (full - minH) * (1 - C.open);
    return { j: j, w: b - a, cx: (a + b) / 2, wx: w.x, top: top, bot: bot, hang: hang, len: hang - bot, full: full, minH: minH, h: h, y: top - h, zo: inBox ? bw.d / 2 : onCeil ? Math.max(ZB, K.cas[1] / 2 + 0.012) : Math.max(ZB, K.cas[1] / 2 + 0.004), ch: K.cas[0], cd: K.cas[1], inBox: inBox, onCeil: onCeil, fits: fits, wall: w.wall, minW: minW, maxW: maxW, recW: recW, botMax: botMax };
  }
  function blOf(j) { return C.bl[j] || (C.bl[j] = {}); }
  // 창으로 드는 빛 — 창 방향에 따라 세기와 기울기가 달라진다 (남 세게 · 동서 비스듬히 · 북 약하게)
  function sun() {
    var d = A.dir || [], pw = { '남': 1, '동': 0.8, '서': 0.8, '북': 0.4 };
    if (!d.length) return { p: 1, sk: 0 };
    return { p: d.reduce(function (s, x) { return s + pw[x]; }, 0) / d.length, sk: (d.indexOf('동') >= 0 ? 1 : 0) - (d.indexOf('서') >= 0 ? 1 : 0) };
  }

  // ───── 368번(AI 할 일 #195 · 결정 #577): 블렌더로 구운 겉커튼 한 폭 — 붕어빵 틀 ─────
  //  블렌더 천 계산으로 한 폭(1.5 m · 주름 6개)을 평평하게 매단 뒤 윗단을 주름 간격으로 모아 떨어뜨린 모양을 구워 표 한 장(그림 파일)으로 둠 — 주름(일반 · 나비) × 천(린넨 · 암막) × 모임 5단계.
  //  지금 모임(주름 하나의 가로 ÷ 주름 하나에 드는 천 25 cm)에 맞는 두 표를 섞고, 한 폭을 폭수만큼 잇는다. 폭과 폭 사이는 표를 만들 때 이어지게 맞춰 두어 틈 · 밝은 띠가 없다.
  //  설정 칸 '입체 방 겉커튼 그림'이 그림체면(또는 표를 받기 전 · 못 받으면) 지금까지의 고른 물결 그대로. 속커튼(속지)은 그대로(다음에 굽기).
  var BAKE = { R: [0.12, 0.25, 0.40, 0.55, 0.70], D: [0, 0.02, 0.04, 0.06, 0.08, 0.09, 0.11, 0.14, 0.18, 0.23, 0.3, 0.4, 0.5, 0.62, 0.76, 0.92, 1.1, 1.3, 1.5, 1.7, 1.9, 2.1, 2.25, 2.35, 2.4],
    per: 24, pleats: 6, H: 2.4, cloth: 0.25, sheen: 0.10, tab: null, ask: 0, url: 'photos/texture/drape_bake_v4.png' };      // D: 표의 줄(위에서 m) · per: 주름 하나의 점 · H: 구운 길이 · cloth: 주름 하나에 드는 천
  function sWaveOn() { try { return localStorage.getItem('redam_sheer_wave_v1') === 'show'; } catch (e) { return false; } }      // 374번(결정 #594): 설정 칸 '마무리 속커튼 주름' — 기본은 나비주름만(줄 숨김)
  function bakeOn() { try { return localStorage.getItem('redam_room3d_drape_v2') === 'baked'; } catch (e) { return false; } }      // 382번(결정 #621): 설정에서 '구운 주름 (블렌더)'을 골랐을 때만 구운 표를 씀(기본은 새 입체 주름)
  function procOn() { return !bakeOn(); }      // 382번: 기본은 새 입체 주름 + 실제 빛 경로 연동
  function bakeLoad() {      // 표 그림 받기 — 한 번만. 칸 하나 = 16비트 값(빨강 · 초록), 줄 = 표(주름 · 천 · 모임) × 값(가로 · 앞뒤 · 그늘) × 깊이
    if (BAKE.tab || BAKE.ask > Date.now()) return; BAKE.ask = Infinity;      // 못 받으면 30초 뒤에야 다시 · 표가 틀리면 다시 안 받음(그림체로)
    var im = new Image();
    im.onload = function () {
      try {
        var W = im.width, Hh = im.height, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
        var g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); var px = g.getImageData(0, 0, W, Hh).data, D = BAKE.D.length, N = D * W, tab = {}, ti = 0;
        var keys = []; ['wave', 'nabi'].forEach(function (m) { ['linen', 'black'].forEach(function (cl) { BAKE.R.forEach(function (r) { keys.push(m + '|' + cl + '|' + r.toFixed(2)); }); }); });
        if (Hh >= (keys.length + 2 * BAKE.R.length) * 3 * D) ['chiffon', 'thick'].forEach(function (cl) { BAKE.R.forEach(function (r) { keys.push('nabi|' + cl + '|' + r.toFixed(2)); }); });      // #196: v3 표 — 속지(나비) 라벨 무게 둘(쉬폰 · 도톰) × 모임 다섯
        if (Hh >= (keys.length + 4 * BAKE.R.length) * 3 * D) ['linen', 'black', 'chiffon', 'thick'].forEach(function (cl) { BAKE.R.forEach(function (r) { keys.push('nabi|' + cl + '|' + r.toFixed(2) + '|mem'); }); });      // #196 v4: 형상기억 넣기용 나비 표(반듯하게 떨어지는 전 모양 · 사장님 12-04 밤)
        keys.forEach(function (key) {
          var t = { xn: new Float32Array(N), z: new Float32Array(N), ao: new Float32Array(N) }, f, i, o;
          for (f = 0; f < 3; f++) for (i = 0; i < N; i++) { o = ((ti * 3 + f) * N + i) * 4; (f === 0 ? t.xn : f === 1 ? t.z : t.ao)[i] = ((px[o] << 8 | px[o + 1]) - 32768) / (f === 1 ? 10000 : 1000); }
          tab[key] = t; ti++;
        });
        if (ti * 3 * D !== Hh || W !== BAKE.pleats * BAKE.per + 1) throw new Error('표 크기가 다름');
        BAKE.tab = tab; if (ALIVE) { layout(); paintRoom(false); }
      } catch (e) { BAKE.tab = null; }
    };
    im.onerror = function () { BAKE.ask = Date.now() + 30000; };
    im.src = BAKE.url;
  }
  // ───── 382번(결정 #621 · AI 할 일 #231): 새 3D 입체 주름(나비 · 일반주름 · 형상기억 4종) + 초고속 기하적 골 차폐(AO) ─────
  //  구운 주름 그림(drape_bake_v4.png)을 내려받지 않고 한 뼈대 3D 곡면으로 직접 짓는다. 명암은 고정 가짜 빛 없이 ltMat의 실제 방 반사광 · 실제 해 방향(uSunL · uSunC) · 천장 등(lmAtS)과 연동.
  var PROC = { ao: 0.36, win: 1.45, boxSh: 0.065 };
  function procCurtain(w, h, n, mode, dir, hem, isSheer, k0, runs) {
    var m = mode === 'nabi' ? 'nabi' : 'wave', isNabi = m === 'nabi';
    var mem = memNow(isSheer ? 's' : 'd'), lead = leadAmt(isSheer ? 's' : 'd');
    var cloth = isSheer ? shCloth() : (LAYER.drape && LAYER.drape.blackout === 'full' ? 'black' : 'linen');
    n = Math.max(1, Math.round(n));
    var L = 0.25, lam = w / n;
    var hasRuns = !!(runs && runs.length === n + 1);
    var runX = new Float64Array(n + 1), lamArr = new Float64Array(n), lamNode = new Float64Array(n + 1), lamMax = lam;
    for (var rk = 0; rk <= n; rk++) runX[rk] = hasRuns ? runs[rk] : (w * rk / n);
    for (var rl = 0; rl < n; rl++) { lamArr[rl] = Math.max(0.004, runX[rl + 1] - runX[rl]); if (lamArr[rl] > lamMax) lamMax = lamArr[rl]; }
    lamNode[0] = lamArr[0]; lamNode[n] = lamArr[n - 1];
    for (var rn = 1; rn < n; rn++) lamNode[rn] = 0.5 * (lamArr[rn - 1] + lamArr[rn]);
    var PIN = Math.min(0.092, h * 0.16);      // 심지 높이 9.2 cm(바택 집은 자리 — 아주 짧은 창에서도 순서가 뒤집히지 않게 비율로 나눔)
    var baseD = [0, PIN * 0.20, PIN * 0.44, PIN * 0.72, PIN, PIN + 0.015, PIN + 0.036, PIN + 0.065, PIN + 0.105, PIN + 0.16, PIN + 0.23, 0.40, 0.56, 0.78, 1.05, 1.38, 1.72, 2.08, 2.40];
    var topLim = Math.min(0.40, h * 0.45);
    var ds = baseD.map(function (db) { return db <= topLim ? db : topLim + (db - topLim) * (h - topLim) / Math.max(0.05, 2.40 - topLim); }).filter(function (d) { return d <= h + 1e-5; });
    if (ds[ds.length - 1] < h - 1e-4) ds.push(h);
    var hr = -1;
    if (hem && h > hem + 0.25) { var dh = h - hem; for (hr = 0; hr < ds.length && ds[hr] < dh; hr++); ds.splice(hr, 0, dh, dh); }
    var last = ds.length - 1, P = isNabi ? 24 : 18, K = n * P;

    // 형상기억 빼기: 아래로 갈수록 깊이가 풀리고 주름 뭉침 · 퍼짐이 자연스럽게 생김
    var relMap = { black: 0.50, linen: 0.38, thick: 0.34, chiffon: 0.28 };
    var irrMap = { black: 0.85, linen: 1.00, thick: 0.95, chiffon: 1.05 };
    var relAmt = mem ? 0 : (relMap[cloth] || 0.38) * (1 - 0.50 * lead);
    var irrAmt = mem ? 0.025 : (irrMap[cloth] || 0.95) * (1 - 0.50 * lead);
    var seed = isSheer ? 23 : (dir > 0 ? 11 : 17);

    // 나비주름은 집은 자리(u = 0) 주변을 2.3배 촘촘하게 배치
    var uTab = new Float64Array(P + 1);
    for (var qi = 0; qi <= P; qi++) {
      var s = (qi / P) * 2 - 1;
      uTab[qi] = isNabi ? 0.5 * (0.42 * s + 0.58 * s * s * s) : 0.5 * s;
    }

    // 388번(결정 #630): 각 열(q)의 국소 주름 폭 · 깊이 · 둥글기 미리 셈(주름 경계에서 매끄럽게 이어짐)
    var lamQ = new Float64Array(K + 1), rQ = new Float64Array(K + 1), abQ = new Float64Array(K + 1), bQ = new Float64Array(K + 1), uTopQ = new Float64Array(K + 1), uPinQ = new Float64Array(K + 1);
    for (var q0 = 0; q0 <= K; q0++) {
      var kk0 = Math.min(n - 1, Math.floor(q0 / P)), u0 = uTab[q0 - kk0 * P], lC = lamArr[kk0], lE = u0 < 0 ? lamNode[kk0] : lamNode[kk0 + 1], tt0 = Math.abs(u0) * 2;
      var lq = lC + (lE - lC) * (tt0 * tt0 * (3 - 2 * tt0)), rq = clamp(lq / L, 0.08, 0.92);
      var ag = clamp(0.245 * Math.sqrt(Math.max(0, L * L - lq * lq)), 0.026, 0.056);
      lamQ[q0] = lq; rQ[q0] = rq; abQ[q0] = isSheer ? ag * 0.78 : ag; bQ[q0] = clamp(0.28 + 0.26 * (1 - rq), 0.25, 0.50);
      uTopQ[q0] = Math.min(0.0135, lq * 0.155) / Math.max(1e-4, lq); uPinQ[q0] = Math.min(0.0038, lq * 0.048) / Math.max(1e-4, lq);
    }

    var pos = new Float32Array((last + 1) * (K + 1) * 3);
    var uv = new Float32Array((last + 1) * (K + 1) * 2);
    var col = new Float32Array((last + 1) * (K + 1) * (isSheer ? 4 : 3));
    var idx = [];

    for (var ri = 0; ri <= last; ri++) {
      var d = ds[ri], y = h / 2 - d;
      var tTop = clamp(1 - d / Math.max(1e-4, PIN), 0, 1), tTopPow = Math.pow(tTop, 1.2);
      var tTrans = isNabi ? sm01((d - PIN) / 0.27) : 1;                          // 바택(9.2 cm) → 36 cm 부채꼴 확장
      var tTransPow = Math.pow(tTrans, 0.85);
      var cleftFade = isNabi ? (1 - sm01((d - PIN) / 0.105)) : 0;                // 두 날개 사이 홈이 바택 아래 10.5 cm 안에 매끄럽게 합쳐짐
      var wd = isNabi ? sm01((d - 0.14) / 0.78) : (0.52 + 0.48 * sm01(d / 0.75));
      var rowMul = (1 - relAmt * wd) * (!mem && !isNabi ? (0.68 + 0.18 * (1 - wd)) : 1);

      var rowOff = ri * (K + 1);
      for (var q = 0; q <= K; q++) {
        var kk = Math.min(n - 1, Math.floor(q / P));
        var u = uTab[q - kk * P], theta = 2 * Math.PI * u, uGlobal = kk + 0.5 + u;
        var lq2 = lamQ[q], rq2 = rQ[q], ab = abQ[q], A_row = ab * rowMul, lK = lamArr[kk];
        var edgeMask = sm01((Math.min(uGlobal, n - uGlobal) - 0.45) / 1.0);
        var irrW = irrAmt * wd * edgeMask;
        var nAmp = 0.65 * fnoise(uGlobal * 0.68 + d * 0.10 + (k0 || 0), seed) + 0.35 * fnoise(uGlobal * 0.32 + 2.1, seed + 5);
        var nSh = 0.65 * fnoise(uGlobal * 0.55 + d * 0.08 + (k0 || 0), seed + 13) + 0.35 * fnoise(uGlobal * 0.28 + 4.3, seed + 19);
        var ampK = clamp(1 + 0.72 * nAmp * irrW, 0.18, 1.55);

        // 반원통 S-웨이브 단면 (각 주름의 실제 레일 자리 runX[kk] 기준)
        var xPleat = runX[kk] + (u + 0.5) * lK;
        var xw = xPleat + lK * bQ[q] * Math.sin(2 * theta) / (4 * Math.PI);
        var zw = A_row * ampK * Math.cos(theta);
        var xLoc = xw, zLoc = zw;
        if (isNabi && tTrans < 0.999) {
          var uW = uPinQ[q] + (uTopQ[q] - uPinQ[q]) * tTopPow, sig = Math.max(0.016, uW * 0.70);
          var zTip = ab * 0.94, flatDepth = ab * (0.14 + 0.64 * clamp(1 - rq2, 0, 1)), pinchPull = (0.45 + 0.35 * (1 - tTop)) * (1 - 0.45 * clamp(1 - rq2, 0, 1));
          var lw = Math.exp(-Math.pow((u + uW) / sig, 2)), rw = Math.exp(-Math.pow((u - uW) / sig, 2));
          var twoWings = Math.max(0, Math.min(1, lw + rw) - 0.35 * Math.exp(-Math.pow(u / Math.max(0.008, uW * 0.42), 2)) * (0.45 + 0.55 * tTop));
          var fanW = Math.max(0.032, uPinQ[q] * 1.45 + (0.20 - uPinQ[q] * 1.45) * tTransPow);
          var singleRidge = Math.exp(-Math.pow(u / fanW, 2));
          var wingProfile = singleRidge + (twoWings - singleRidge) * cleftFade;
          var flatZ = -flatDepth * (0.30 + 0.70 * 0.5 * (1 - Math.cos(theta)));
          var zHead = flatZ + (zTip - flatZ) * wingProfile;
          var xHead = xPleat - lK * pinchPull * 0.095 * Math.sin(2 * Math.PI * u) * Math.exp(-Math.pow(u / 0.25, 2));
          xLoc = xHead + (xw - xHead) * tTrans; zLoc = zHead + (zw - zHead) * tTrans;
        }
        var xShift = 0.28 * lq2 * nSh * irrW;
        var x = dir * (xLoc + xShift);
        var vi = rowOff + q;
        pos[vi * 3] = x; pos[vi * 3 + 1] = y; pos[vi * 3 + 2] = zLoc;
        var pleatRefM = Math.max(lamMax, isNabi ? 0.24 : 0.20);
        uv[vi * 2] = (uGlobal * pleatRefM) / 0.10; uv[vi * 2 + 1] = (y + h / 2) / 0.10;      /* 403번: 여닫아도 안 늘어나는 10cm 물리 타일 UV */
      }

      // 가로가 뒤로 되돌아가지 않게 펴서 주름 마루 칼날 · 흰 점을 막음 (388번: 뭉친 주름이 불어나지 않게 국소 주름 폭 기준)
      var o0 = rowOff * 3, a0 = pos[o0] * dir, a1 = pos[o0 + K * 3] * dir, mx = a0;
      for (var q2 = 1; q2 <= K; q2++) {
        var cx = pos[o0 + q2 * 3] * dir, mn = 0.16 * lamArr[Math.min(n - 1, Math.floor((q2 - 1) / P))] / P;
        if (cx < mx + mn) cx = mx + mn;
        mx = cx; pos[o0 + q2 * 3] = dir * cx;
      }
      var sc = (a1 - a0) / Math.max(1e-6, mx - a0);
      for (var q3 = 1; q3 <= K; q3++) pos[o0 + q3 * 3] = dir * (a0 + (pos[o0 + q3 * 3] * dir - a0) * sc);
    }

    endFlat(pos, ds, K, P, dir, hasRuns ? Math.min(ENDF.w, Math.max(0.006, lamArr[0] * 0.55)) : undefined, hasRuns ? Math.min(ENDF.w, Math.max(0.006, lamArr[n - 1] * 0.55)) : undefined);
    hemCorner(pos, ds, K, P, cloth);

    if (!isSheer) {      // 404번: 뒤쪽(뒷벽·샷시·속지)은 DZB, 커튼박스 안 앞쪽(앞턱 q.lip)은 DZF 안으로 부드럽게 눌러 벽 관통 차단
      for (var rd3 = 0; rd3 <= last; rd3++) {
        var od3 = rd3 * (K + 1) * 3, dd3 = ds[rd3];
        var boxW = DZF > 0 ? (dd3 <= BOX_DROP + 0.04 ? 1 : 1 - sm01((dd3 - (BOX_DROP + 0.04)) / 0.26)) : 0;
        for (var qd3 = 0; qd3 <= K; qd3++) {
          var zdv = pos[od3 + qd3 * 3 + 2];
          if (zdv < 0) zdv = zSoft(zdv, DZB);
          else if (boxW > 0.001) { var zc = zSoft(zdv, DZF); zdv = zdv + (zc - zdv) * boxW; }
          pos[od3 + qd3 * 3 + 2] = zdv;
        }
      }
    } else {
      for (var ri3 = 0; ri3 <= last; ri3++) {
        var zl = 1e9, zh = -1e9, o1 = ri3 * (K + 1) * 3, ds3 = ds[ri3];
        var shBoxW = SHF > 0 ? (ds3 <= BOX_DROP + 0.04 ? 1 : 1 - sm01((ds3 - (BOX_DROP + 0.04)) / 0.22)) : 0;
        for (var qs = 0; qs <= K; qs++) { var zv = pos[o1 + qs * 3 + 2]; if (zv < zl) zl = zv; if (zv > zh) zh = zv; }
        var zk = Math.min(1, SHZ[0] / Math.max(1e-6, -zl), SHZ[1] / Math.max(1e-6, zh));
        if (zk < 1) for (var qs2 = 0; qs2 <= K; qs2++) pos[o1 + qs2 * 3 + 2] *= zk;
        for (var qs3 = 0; qs3 <= K; qs3++) {
          var zq = pos[o1 + qs3 * 3 + 2];
          if (zq > 0) {
            zq = zSoft(zq, SHZ[2]);
            if (shBoxW > 0.001) { var zcs = zSoft(zq, SHF); zq = zq + (zcs - zq) * shBoxW; }
            pos[o1 + qs3 * 3 + 2] = zq;
          }
        }
      }
    }

    // 기하적 골 차폐(AO): cos(atan(s)) = 1/sqrt(1 + s^2)로 빠르게 셈(여닫을 때 부드럽게)
    var Wwin = PROC.win * Math.max(lam, lamMax * 0.7), xArr = new Float64Array(K + 1), zArr = new Float64Array(K + 1), sg = pos[K * 3] >= pos[0] ? 1 : -1;
    var aoArr = new Float32Array((last + 1) * (K + 1)), aoSum = 0;
    for (var ra = 0; ra <= last; ra++) {
      var oa = ra * (K + 1) * 3;
      for (var qa = 0; qa <= K; qa++) { xArr[qa] = sg * pos[oa + qa * 3]; zArr[qa] = pos[oa + qa * 3 + 2]; }
      for (var qb = 0; qb <= K; qb++) {
        var xq = xArr[qb], zq2 = zArr[qb], sl = 0, sr = 0, dj, dd, t;
        for (dj = qb - 1; dj >= 0; dj -= 2) {
          dd = xq - xArr[dj]; if (dd >= Wwin) break;
          if (zArr[dj] > zq2 && dd > 1e-5) { t = (zArr[dj] - zq2) / dd; if (t > sl) sl = t; }
        }
        for (dj = qb + 1; dj <= K; dj += 2) {
          dd = xArr[dj] - xq; if (dd >= Wwin) break;
          if (zArr[dj] > zq2 && dd > 1e-5) { t = (zArr[dj] - zq2) / dd; if (t > sr) sr = t; }
        }
        var sky = (1 / Math.sqrt(1 + sl * sl) + 1 / Math.sqrt(1 + sr * sr)) * 0.5;
        aoArr[ra * (K + 1) + qb] = sky; aoSum += sky;
      }
    }
    var aoMean = aoSum / aoArr.length, aoS = isSheer ? 0.16 : PROC.ao, avgTarget = isSheer ? 0.985 : 0.97;
    var normK = avgTarget / Math.max(0.4, 1 - aoS * (1 - aoMean));
    var foldAO = new Float32Array((last + 1) * (K + 1));

    for (var rc = 0; rc <= last; rc++) {
      var dc = ds[rc], topSh = 1 - (isSheer ? 0.025 : PROC.boxSh) * (1 - sm01(dc / 0.14)), hemK = (hr >= 0 && rc > hr) ? HEMK : 1;
      for (var qc = 0; qc <= K; qc++) {
        var vid = rc * (K + 1) + qc;
        var sh = clamp((1 - aoS * (1 - aoArr[vid])) * normK, isSheer ? 0.87 : 0.70, 1.03) * topSh * hemK;
        foldAO[vid] = clamp(aoArr[vid] * (isSheer ? 0.90 + 0.10 * topSh : 0.65 + 0.35 * topSh), 0.14, 1.0);
        if (!isSheer) {
          col[vid * 3] = sh; col[vid * 3 + 1] = sh; col[vid * 3 + 2] = sh;
        } else {
          var pa = (rc * (K + 1) + Math.max(0, qc - 1)) * 3, pb = (rc * (K + 1) + Math.min(K, qc + 1)) * 3;
          var ddx = pos[pb] - pos[pa], ddz = pos[pb + 2] - pos[pa + 2];
          var tilt = clamp(Math.abs(ddx) / (Math.hypot(ddx, ddz) || 1), 0.12, 1);
          if (dc <= PIN + 0.002) tilt *= 0.72;
          col[vid * 4] = sh; col[vid * 4 + 1] = sh; col[vid * 4 + 2] = sh; col[vid * 4 + 3] = tilt;
        }
      }
    }

    for (var r4 = 0; r4 < last; r4++) for (var q4 = 0; q4 < K; q4++) {
      var a = r4 * (K + 1) + q4, b = a + K + 1;
      if (dir >= 0) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b);      /* 403번: FrontSide 시 오른쪽 자락 CCW 법선 유지 */
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('aFoldAO', new THREE.Float32BufferAttribute(foldAO, 1));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, isSheer ? 4 : 3));
    geo.setIndex(idx);

    var e = 0.002, edge = [], fold = [], hemL = [], hemGeo = null, p, p1;
    [0, last].forEach(function (rr) { for (var q5 = 0; q5 < K; q5++) { p = (rr * (K + 1) + q5) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); } });
    [0, K].forEach(function (qq) { for (var rr = 0; rr < last; rr++) { p = (rr * (K + 1) + qq) * 3; p1 = ((rr + 1) * (K + 1) + qq) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); } });
    if (hr >= 0) {
      for (var q6 = 0; q6 < K; q6++) { p = (hr * (K + 1) + q6) * 3; hemL.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); }
      if (isSheer) {
        var hp = [], hu = [], hc = [], hi = [], nr = last - hr;
        for (var r5 = hr; r5 <= last; r5++) for (var q7 = 0; q7 <= K; q7++) { var vi2 = r5 * (K + 1) + q7; hp.push(pos[vi2 * 3], pos[vi2 * 3 + 1], pos[vi2 * 3 + 2] + 0.0012); hu.push(uv[vi2 * 2], uv[vi2 * 2 + 1]); hc.push(col[vi2 * 4], col[vi2 * 4 + 1], col[vi2 * 4 + 2], col[vi2 * 4 + 3]); }
        for (var r6 = 0; r6 < nr; r6++) for (var q8 = 0; q8 < K; q8++) { var ha = r6 * (K + 1) + q8, hb = ha + K + 1; hi.push(ha, hb, ha + 1, ha + 1, hb, hb + 1); }
        hemGeo = new THREE.BufferGeometry(); hemGeo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hemGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hu, 2)); hemGeo.setAttribute('color', new THREE.Float32BufferAttribute(hc, 4)); hemGeo.setIndex(hi);
      }
    }
    if (!isSheer && !(LAYER.drape && LAYER.drape.wide)) {
      for (var ks = n - BAKE.pleats; ks > 0; ks -= BAKE.pleats) {
        var qs4 = ks * P;
        for (var r7 = 0; r7 < last; r7++) { p = (r7 * (K + 1) + qs4) * 3; p1 = ((r7 + 1) * (K + 1) + qs4) * 3; fold.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); }
      }
    }
    return { geo: geo, edge: edge, fold: fold, pin: [], hem: hemL, hemGeo: hemGeo, baked: isSheer };
  }
  function bakedRibbon(w, h, n, mode, dir, hem, runs) {
    if (procOn()) return procCurtain(w, h, n, mode, dir, hem, false, 0, runs);      // 382번 · 388번: 기본은 새 입체 주름 + 실제 레일 러너 위치
    var B = BAKE; if (!bakeOn()) return null; if (!B.tab) { bakeLoad(); return null; }
    var lam = w / n, cloth = LAYER.drape && LAYER.drape.blackout === 'full' ? 'black' : 'linen', RR = BAKE.R;
    var r = clamp(lam / B.cloth, RR[0], RR[RR.length - 1]), ri = 0; while (ri < RR.length - 2 && r > RR[ri + 1]) ri++;
    var m = mode === 'nabi' ? 'nabi' : 'wave', TA = memTab(m + '|' + cloth + '|' + RR[ri].toFixed(2), 'd'), TB = memTab(m + '|' + cloth + '|' + RR[ri + 1].toFixed(2), 'd');      // #196 집은 자리(일반 주름은 마루)를 칸 한가운데로(사장님 12-04 저녁: 주름이 끝에 붙을 일은 없고 주름 옆 천이 반 칸쯤) · 372번: 형상기억 넣기여도 윗단 나비주름은 그대로(memTab)
    if (!TA || !TB) return null;
    var LA = leadAmt('d'); if (LA > 0.001) { TA = leadMix(TA, LA, cloth); TB = leadMix(TB, LA, cloth); }      // #196 밑단 무게(결정 #581): 리드밴드면 밑단 전체가 당겨져 가지런히
    var mix = (r - RR[ri]) / (RR[ri + 1] - RR[ri]), P = B.per, CW = B.pleats * P + 1, D = B.D, Hb = B.H, top = Math.min(0.4, h * 0.4);
    function rowOf(d) {      // 앱의 깊이(위에서 m) → 표의 줄(소수) — 위 40 cm는 그대로, 그 아래는 남은 길이에 맞춰 늘이거나 줄임
      var db = d <= top ? d : top + (d - top) * (Hb - top) / Math.max(0.01, h - top), j = 0;
      while (j < D.length - 2 && db > D[j + 1]) j++;
      return j + clamp((db - D[j]) / (D[j + 1] - D[j]), 0, 1);
    }
    function samp(arr, rf, c) { var j = Math.floor(rf), f = rf - j, j1 = Math.min(j + 1, D.length - 1); return arr[j * CW + c] * (1 - f) + arr[j1 * CW + c] * f; }
    function get(k, rf, c) { return (1 - mix) * samp(TA[k], rf, c) + mix * samp(TB[k], rf, c); }
    var ds = D.map(function (db) { return db <= top ? db : top + (db - top) * (h - top) / (Hb - top); }).filter(function (d) { return d <= h + 1e-6; }), hr = -1;
    if (ds[ds.length - 1] < h - 1e-4) ds.push(h);
    if (hem && h > hem + 0.25) { var dh = h - hem; for (hr = 0; hr < ds.length && ds[hr] < dh; hr++); ds.splice(hr, 0, dh, dh); }      // 시접 — 같은 깊이에 줄 둘(경계가 번지지 않게)
    var last = ds.length - 1, K = n * P, pos = [], uv = [], col = [], idx = [], q, ri2, rf, k, j, c, x, z, ao, sh, y;
    for (ri2 = 0; ri2 <= last; ri2++) {
      rf = rowOf(ds[ri2]); y = h / 2 - ds[ri2];
      for (q = 0; q <= K; q++) {
        k = Math.min(n - 1, Math.floor(q / P)); j = k % B.pleats; c = j * P + (q - k * P);
        x = dir * (runs && runs.length === n + 1 ? runs[k] + (runs[k + 1] - runs[k]) * (get('xn', rf, c) - j) : lam * ((k - j) + get('xn', rf, c))); z = get('z', rf, c); ao = get('ao', rf, c);
        pos.push(x, y, z); uv.push(q / K, (y + h / 2) / h);
        sh = clamp(0.8 + 0.23 * ao, 0.8, 1.03) * (hr >= 0 && ri2 > hr ? HEMK : 1); col.push(sh, sh, sh);      // 주름 골 그늘 — 구운 모양에서 앞으로 트인 만큼
      }
    }
    var hasRB = !!(runs && runs.length === n + 1);
    endFlat(pos, ds, K, P, dir, hasRB ? Math.min(ENDF.w, Math.max(0.006, (runs[1] - runs[0]) * 0.55)) : undefined, hasRB ? Math.min(ENDF.w, Math.max(0.006, (runs[n] - runs[n - 1]) * 0.55)) : undefined);      // #196 · 388번
    hemCorner(pos, ds, K, P, cloth);      // #196 밑단 무게(결정 #581): 양 끝 밑 모서리 — 끝 세로선이 곧게
    freeMid(pos, ds, K, P, cloth, memNow('d'), leadAmt('d'), dir > 0 ? 11 : 17, 0);      // #196 형상기억 없음: 가운데 주름이 들쭉날쭉(닫히는 자리는 그대로)
    for (var rb3 = 0; rb3 <= last; rb3++) {      // #196 · 404번: 겉지 뒤는 DZB, 커튼박스 안 앞쪽은 DZF 안으로
      var ob3 = rb3 * (K + 1) * 3, db3 = ds[rb3], bw3 = DZF > 0 ? (db3 <= BOX_DROP + 0.04 ? 1 : 1 - sm01((db3 - (BOX_DROP + 0.04)) / 0.26)) : 0;
      for (var qb3 = 0; qb3 <= K; qb3++) {
        var zbv = pos[ob3 + qb3 * 3 + 2];
        if (zbv < 0) zbv = zSoft(zbv, DZB);
        else if (bw3 > 0.001) { var zbc = zSoft(zbv, DZF); zbv = zbv + (zbc - zbv) * bw3; }
        pos[ob3 + qb3 * 3 + 2] = zbv;
      }
    }
    pinchShade(pos, col, ds, K, P, 3, m === 'nabi' ? PSH.d : 0, lam);      // #196 나비주름 바로 아래 그늘(사장님 12-04 저녁)
    // 여유(사장님 12-04: 다 닫으면 '빛이 새는' 듯 가는 밝은 줄). 닫힌 나비주름은 천이 뒤로 접혀 겹치는 곳(구운 모양에서 가로가 되돌아감)이 있어
    //  마루 끝이 칼날처럼 얇아지고 거기만 밝게 빛난다. 가로가 되돌아가지 않게 펴고(끝 자리는 그대로) · 그늘을 옆 점과 고르게 섞어 둥근 마루로
    for (ri2 = 0; ri2 <= last; ri2++) {
      var o0 = ri2 * (K + 1) * 3, xs = [], mx = -1e9, a0 = pos[o0] * dir, a1 = pos[o0 + K * 3] * dir;
      for (q = 0; q <= K; q++) { mx = Math.max(mx, pos[o0 + q * 3] * dir); xs.push(mx); }
      var sc = (a1 - a0) / Math.max(1e-6, xs[K] - a0);
      for (q = 0; q <= K; q++) pos[o0 + q * 3] = dir * (a0 + (xs[q] - a0) * sc);
      var cs = []; for (q = 0; q <= K; q++) cs.push(col[o0 + q * 3]);
      for (q = 0; q <= K; q++) { var v = (cs[Math.max(0, q - 1)] + 2 * cs[q] + cs[Math.min(K, q + 1)]) / 4; col[o0 + q * 3] = col[o0 + q * 3 + 1] = col[o0 + q * 3 + 2] = 0.94 + (v - 0.94) * 0.7; }
    }
    var SH = BAKE.sheen * (cloth === 'black' ? 1.4 : 1);      // 천 광택 — 주름 옆면(앞에서 비스듬히 보이는 면)이 살짝 밝게 빛난다(약하게 — 사장님 12-04)
    if (SH > 0) for (ri2 = 0; ri2 <= last; ri2++) for (q = 0; q <= K; q++) {
      var qa = Math.max(0, q - 1), qb = Math.min(K, q + 1), pa = (ri2 * (K + 1) + qa) * 3, pb = (ri2 * (K + 1) + qb) * 3;
      var ddx = pos[pb] - pos[pa], ddz = pos[pb + 2] - pos[pa + 2], ln = Math.hypot(ddx, ddz) || 1, gz = 1 - Math.abs(ddx) / ln;      // 0 정면 ~ 1 옆으로 선 면
      var gl = SH * Math.pow(gz, 1.5) * (1 - 0.5 * Math.abs(ri2 / last - 0.4)), ci = (ri2 * (K + 1) + q) * 3;
      col[ci] += gl; col[ci + 1] += gl; col[ci + 2] += gl * 0.97;
    }
    var fAO = new Float32Array(pos.length / 3); for (var ai2 = 0; ai2 < fAO.length; ai2++) fAO[ai2] = clamp((col[ai2 * 3] - 0.55) / 0.45, 0.20, 1.0);
    for (ri2 = 0; ri2 < last; ri2++) for (q = 0; q < K; q++) { var a = ri2 * (K + 1) + q, b = a + K + 1; if (dir >= 0) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('aFoldAO', new THREE.Float32BufferAttribute(fAO, 1)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    var e = 0.002, edge = [], fold = [], hemL = [], p, p1;
    [0, last].forEach(function (rr) { for (q = 0; q < K; q++) { p = (rr * (K + 1) + q) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); } });
    [0, K].forEach(function (qq) { for (var rr = 0; rr < last; rr++) { p = (rr * (K + 1) + qq) * 3; p1 = ((rr + 1) * (K + 1) + qq) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); } });
    if (hr >= 0) for (q = 0; q < K; q++) { p = (hr * (K + 1) + q) * 3; hemL.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); }
    // 주름 마루에는 선을 긋지 않는다(사장님 12-04: 마루마다 선 = 어색). 선은 천이 실제로 이어진 자리만(원단 폭은 space.js가 넘김) —
    //  소폭(1.5 m 원단)이면 폭과 폭을 박은 이음선이 한 폭(주름 6개)마다 하나, 대폭(270 cm 이상)이면 이음이 없어 선 없음
    var skipN = Math.max(1, Math.ceil(0.012 / lam));
    if (!(LAYER.drape && LAYER.drape.wide)) for (k = n - B.pleats; k > 0; k -= B.pleats) {      // #196 이음선은 안쪽 끝(닫히는 자리)에서 한 폭씩 — 남는 반폭은 벽 쪽 구석으로(사장님 12-04 저녁)
      q = k * P;
      for (ri2 = 0; ri2 < last; ri2++) { p = (ri2 * (K + 1) + q) * 3; p1 = ((ri2 + 1) * (K + 1) + q) * 3; fold.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); }
    }
    var pinL = [];
    if (m === 'nabi' && PINV) {      // 나비주름 집은 자리 — 지금 앱처럼 윗단에서 한 점으로 집힌 V. 자리는 구운 모양에서 심지 끝 줄의 가장 앞으로 나온 점
      var pr = 0; while (pr < last && ds[pr] < Math.min(0.09, h * 0.2)) pr++;
      var hw = Math.min(0.02, lam * 0.3);
      for (k = 0; k < n; k += skipN) {
        var bq = k * P, bzz = -1e9;
        for (q = k * P; q <= (k + 1) * P; q++) { p = (pr * (K + 1) + q) * 3; if (pos[p + 2] > bzz) { bzz = pos[p + 2]; bq = q; } }
        p = (pr * (K + 1) + bq) * 3; var p0 = bq * 3, xp = pos[p], yp = pos[p + 1], zp = pos[p + 2] + e, yt = pos[p0 + 1], zt = pos[p0 + 2] + e;
        pinL.push(xp - hw, yt, zt, xp, yp, zp, xp + hw, yt, zt, xp, yp, zp, xp, yt, zt, xp, yp, zp);
      }
    }
    return { geo: geo, edge: edge, fold: fold, pin: pinL, hem: hemL, hemGeo: null };
  }
  // ───── AI 할 일 #196(결정 #574 · #579): 속커튼(속지)도 구운 모양 + 겹침 · 결, 겉지 · 속지 형상기억 ─────
  //  속지는 나비주름으로 구움(사장님 12-04: 속지 평주름은 거의 없음). 쉬폰은 가벼워(린넨의 약 1/3 무게 · 굽힘은 훨씬 무름) 주름이 잘고 밑으로 갈수록 제멋대로 벌어진다 — 같은 굽기 틀, 천 값만 다름.
  //  겹침: 비스듬히 꺾인 천은 눈에서 천을 더 길게 지나 보는 셈이라 더 진하다(1 ÷ 기울기). 다 친 커튼 전체의 평균 비침은 고른 비침 단계 그대로가 되게 맞춘다.
  //  결: 실제 크기(과장 없음). 화면 점 하나보다 가는 결은 그리지 않아(번쩍이는 무늬가 생기지 않게) 멀리서는 안 보이고 다가갈수록 보인다.
  //  형상기억(사장님 12-04 저녁): 넣으면 구운 주름 그대로 고르게, 빼면 가운데 주름이 들쭉날쭉(freeMid). 예전 '반듯하게 접힌 면'(memT)은 뺐다.
  var MEMD0 = 0.11, MEMI = null;      // MEMI: 입체 방을 열 때 받은 형상기억 { d, s } — 공간 짓기 · 손님용(371번)
  function memNow(k) {      // 형상기억 넣기인가(k: 'd' 겉지 · 's' 속지) — 마무리에서는 넣기 · 빼기 단추(FIN), 그 밖(공간 짓기 · 손님용 · 멈춘 그림)은 견적 그대로(371번 · 결정 #587)
    if (FIN) return k === 's' ? !!(FIN.sshape || FIN.sshapeLocked) : !!(FIN.shape || FIN.shapeLocked);      // 372번(결정 #590): 형상기억은 겉지 · 속지 따로
    return !!(MEMI && MEMI[k]);
  }
  // 372번(결정 #590): 형상기억 넣기면 반듯하게 떨어지는 나비 표(v4의 '|mem' 표)를 쓰되, 그 표는 윗단이 납작해 나비주름(집은 자리)이 사라졌음(사장님 12-04 저녁) →
  //  위는 보통 나비 표 그대로, 심지 아래 11 cm(MEMD0)부터 45 cm(MEMD1)까지 차츰 형상기억 표로 넘어가 그 아래는 밑단까지 가지런히. 두 표 모두 집은 자리를 칸 한가운데로 맞춘 뒤(pinchTab) 섞어 주름 자리가 거의 어긋나지 않음(모임 0.40 표만 주름 한 칸의 1/8쯤 — 반쯤 걷은 화면에서도 비스듬함이 안 보임, 새 창 검토 12-04)
  var MEMD1 = 0.45, MEMS = new WeakMap();
  function memTab(key, k) {      // 표 이름 → 집은 자리를 맞춘 표(형상기억 넣기면 위는 나비 · 아래는 가지런한 표를 섞은 것, 표마다 한 번 만들어 둠). 표가 없으면 null
    var T = BAKE.tab && BAKE.tab[key]; if (!T) return null;
    var P = pinchTab(T), M = memNow(k) ? BAKE.tab[key + '|mem'] : null; if (!M) return P;
    var v = MEMS.get(P); if (v) return v;
    var Q = pinchTab(M), D = BAKE.D, CW = BAKE.pleats * BAKE.per + 1, r, i, o, t, w;
    v = { xn: new Float32Array(P.xn.length), z: new Float32Array(P.z.length), ao: new Float32Array(P.ao.length) };
    for (r = 0; r < D.length; r++) {
      t = clamp((D[r] - MEMD0) / (MEMD1 - MEMD0), 0, 1); w = t * t * (3 - 2 * t);      // 0 = 보통 나비 표 · 1 = 형상기억 표(부드럽게 넘어감)
      for (i = 0; i < CW; i++) { o = r * CW + i; v.xn[o] = P.xn[o] + (Q.xn[o] - P.xn[o]) * w; v.z[o] = P.z[o] + (Q.z[o] - P.z[o]) * w; v.ao[o] = P.ao[o] + (Q.ao[o] - P.ao[o]) * w; }
    }
    MEMS.set(P, v); return v;
  }
  // 나비주름 집은 자리를 주름 칸 한가운데로(사장님 12-04 저녁: 주름 옆에는 천이 조금 있어 천 끝에 주름이 올 일은 없다 — 가운데서 만나는 자리 · 벽 쪽 모두 주름 옆 천이 반 칸씩)
  //  구운 표는 집은 자리가 칸 끝 가까이에 있어 왼쪽 천은 주름으로 끝나고 오른쪽 천은 한 칸 가까이 남았다 → 표를 읽는 자리를 옮겨 반씩 나눔
  var PINS = new WeakMap();
  function pinchTab(T) {      // 나비주름 표를 칸만큼 돌려 둔 사본(표마다 한 번) — 천 끝에서 첫 집은 자리까지 반 칸, 마지막 집은 자리에서 끝까지 반 칸(사장님 12-04 저녁: 주름이 끝에 붙을 일은 없고 주름 옆 천이 반 칸쯤 있다)
    var v = PINS.get(T); if (v) return v;
    var D = BAKE.D, P = BAKE.per, NPl = BAKE.pleats, NP = NPl * P, CW = NP + 1, j = 0, p, k, best = -1e9, pf = 0, i, r;
    while (j < D.length - 2 && MEMD0 > D[j + 1]) j++;
    var f = (MEMD0 - D[j]) / (D[j + 1] - D[j]);
    function xa(rw, fr, p) { var sx = 0; for (var kk = 0; kk < NPl; kk++) sx += T.xn[rw * CW + kk * P + p] * (1 - fr) + T.xn[(rw + 1) * CW + kk * P + p] * fr - kk; return sx / NPl; }      // 그 칸의 가로 자리(주름 칸 몫, 주름 여섯 평균)
    for (p = 0; p < P; p++) { var sz = 0; for (k = 0; k < NPl; k++) sz += T.z[j * CW + k * P + p] * (1 - f) + T.z[(j + 1) * CW + k * P + p] * f; if (sz > best) { best = sz; pf = p; } }      // 심지 바로 아래에서 가장 앞으로 나온 칸 = 집은 자리
    var want = xa(j, f, pf) - 0.5, bs = 0, bd = 1e9;
    for (p = 0; p < P; p++) { var dd = xa(0, 0, p) - want; dd -= Math.round(dd); if (Math.abs(dd) < bd) { bd = Math.abs(dd); bs = p; } }      // 맨 윗줄에서 그보다 반 칸 앞 자리에 가장 가까운 칸 = 새 끝
    var x0 = xa(0, 0, bs);
    v = { xn: new Float32Array(T.xn.length), z: new Float32Array(T.z.length), ao: new Float32Array(T.ao.length), ps: [bs, x0] };
    for (r = 0; r < D.length; r++) for (i = 0; i <= NP; i++) {
      var src = i + bs, xo = 0; if (src > NP) { src -= NP; xo = NPl; }
      v.xn[r * CW + i] = T.xn[r * CW + src] + xo - x0; v.z[r * CW + i] = T.z[r * CW + src]; v.ao[r * CW + i] = T.ao[r * CW + src];
    }
    PINS.set(T, v); return v;
  }
  // 나비주름 아래 그늘(사장님 12-04 저녁 · 시공 사진: 그늘의 포인트는 나비주름 바로 아래 — 집은 자리에서 천이 부채처럼 벌어지며 그 사이가 안으로 파여 그늘이 진다)
  //  심지 아래 7 cm에서 차올라 14 cm까지 가장 짙고 50 cm쯤까지 옅어진다. 옆 반 칸 안에서 가장 앞으로 나온 천보다 들어간 만큼 — 겉지는 색으로, 속지는 겹침(비스듬한 천처럼 더 진하게 · 빛나는 면에서는 어두운 띠)으로
  var PINV = false;      // 나비주름 V 표시(집은 자리) — 12-04 밤 실제 나비주름(v4)부터 끔(바로 전 v3로 견줄 때만 켬)
  var PSH = { on: true,      // 12-04 밤 늦게: 실제 나비주름(v4)에도 켬 — 구운 그늘만으로는 윗단이 밋밋(집은 자리 사이 파인 그늘이 나비주름의 포인트). 집은 자리 아래 금(c)만 끔(실제 모양에 두 갈래가 있음)
    d: 0.45, s: 0.25, w: 0.3, len: 0.35, c: 0, r0: 0, ref: 0.038, lam0: 0.10, top: 1.25, a0: 0.25, a1: 1.2 };      // 12-04 밤 늦게 다섯째(사장님 '닫으면 그림자가 생김 — 모이면 생기고 펼치면 없어짐'): 세기는 골 깊이 ÷ 주름 간격(골이 얼마나 좁고 깊은가). a0 아래(닫아 펼친 천, 넓고 얕은 골)는 그늘 없음, a1 위(모아 걷은 천, 좁고 깊은 골)는 다. 깊이만 보던 바로 전 판은 닫아도 0.9배라 '닫으면 생김'      // 12-04 밤 사장님 '펼수록 그늘이 깊어지는 건 반대': 그늘 세기는 그 자리 천이 실제로 파인 깊이(위 5 ~ 25 cm, 주름 한 칸의 앞뒤 폭) ÷ ref(보통 닫음 · 린넨 0.40의 3.8 cm), 펼치면 연해지고 모으면 짙게(top배까지). 틈 폭은 lam0(10 cm 간격) 기준 실제 길이로 거의 일정 — r0은 0(모으면 빼던 것 없앰)      // r0: 걷어 모은 천(주름 가로 ÷ 주름 천이 r0 아래)은 그늘을 넣지 않고 r0 + 0.15부터 다 넣음 — 모인 천은 구운 주름만으로 자연스러움(0이면 늘 넣음)      // d 겉지 · s 속지 세기(속지는 비쳐 틈이 덜 어둡다), w 위쪽 틈 반 폭(칸 몫), len 사라지는 길이(m), c 집은 자리 아래 금 세기(겉 · 속 같게)
  function pinchShade(pos, col, ds, K, P, st, amt, lam) {      // 줄마다 주름 마루(칸 안에서 가장 앞으로 나온 자리)를 찾고, 두 마루 사이 한가운데 좁은 틈만 어둡게 — 위에서 넓고 짙다가 밑으로 갈수록 좁아지며 사라진다(V). 집은 자리 바로 아래는 가는 금(부채가 두 갈래로 갈라지는 자리)
    if (PSH.r0 > 0) amt *= sm01((lam / BAKE.cloth - PSH.r0) / 0.15);
    if (!PSH.on || amt <= 0.001) return;
    var last = ds.length - 1, ri, q, k, n = Math.round(K / P), rx = new Float32Array(n);
    if (PSH.ref > 0) {      // 파인 깊이 — 위 5 ~ 25 cm 줄에서 주름 한 칸마다 (가장 앞 − 가장 뒤)의 평균
      var dsum = 0, dn = 0; for (ri = 0; ri <= last; ri++) { if (ds[ri] < 0.05 || ds[ri] > 0.25) continue; var o0 = ri * (K + 1);
        for (k = 0; k < n; k++) { var zl = 1e9, zh = -1e9; for (q = k * P; q <= Math.min(K, (k + 1) * P); q++) { var z0 = pos[(o0 + q) * 3 + 2]; if (z0 < zl) zl = z0; if (z0 > zh) zh = z0; } dsum += zh - zl; dn++; } }
      if (dn) { var asp = dsum / dn / Math.max(0.005, lam); amt *= PSH.a1 > PSH.a0 ? sm01((asp - PSH.a0) / (PSH.a1 - PSH.a0)) : Math.min(PSH.top, dsum / dn / PSH.ref); }      // 골이 좁고 깊을수록(모을수록) 짙게, 넓고 얕으면(펼치면) 없음
    }
    var wk = PSH.lam0 > 0 ? Math.min(1.6, PSH.lam0 / Math.max(0.01, lam)) : 1;      // 틈 폭을 실제 길이로(간격이 넓으면 칸 몫을 줄임)
    for (ri = 0; ri <= last; ri++) {
      var d = ds[ri], f = sm01(d / 0.03) * (1 - sm01((d - 0.06) / PSH.len)); if (f <= 0.001) continue;      // 심지 바로 아래 3 cm에서 다 차고 PSH.len(약 35 cm)에 걸쳐 사라짐
      var o = ri * (K + 1), hwv = Math.min(0.45, wk * (0.06 + (PSH.w - 0.06) * (1 - sm01((d - 0.04) / PSH.len))));      // 틈의 반 폭(칸 몫) — 위 PSH.w에서 밑으로 갈수록 0.06까지
      for (k = 0; k < n; k++) { var bz = -1e9, bx = 0; for (q = k * P; q <= Math.min(K, (k + 1) * P); q++) { var zz = pos[(o + q) * 3 + 2]; if (zz > bz) { bz = zz; bx = pos[(o + q) * 3]; } } rx[k] = bx; }
      for (q = 0; q <= K; q++) {
        var x = pos[(o + q) * 3], kk = Math.min(n - 1, Math.floor(q / P)), gl = 1, cr = 1, i2;
        for (i2 = Math.max(0, kk - 1); i2 <= Math.min(n - 2, kk); i2++) {      // 이웃한 두 마루 사이에 있으면
          var a0 = rx[i2], a1 = rx[i2 + 1], lo = Math.min(a0, a1), hi = Math.max(a0, a1); if (x < lo || x > hi || hi - lo < 1e-5) continue;
          var u = Math.abs((x - lo) / (hi - lo) - 0.5);      // 0 = 한가운데 · 0.5 = 마루
          gl = Math.min(gl, 1 - amt * f * (1 - sm01((u - hwv * 0.35) / Math.max(0.02, hwv * 0.65))));
        }
        var dp = Math.abs(x - rx[kk]) / Math.max(1e-5, lam), fc = sm01(d / 0.02) * (1 - sm01((d - 0.04) / 0.1));      // 집은 자리 바로 아래 금 — 10 cm 남짓
        if (fc > 0.001) cr = 1 - PSH.c * fc * (1 - sm01(dp / 0.035));
        var m = gl * cr, ci = (o + q) * st; if (m >= 0.999) continue;
        if (st === 3) { col[ci] *= m; col[ci + 1] *= m; col[ci + 2] *= m; }
        else { col[ci + 3] *= m; var mc = 1 - 0.35 * (1 - m); col[ci] *= mc; col[ci + 1] *= mc; col[ci + 2] *= mc; }
      }
    }
  }
  var SHW = { u: null, t: null, tx: null, kind: null };      // 결: 0 매끈 · 1 짜임이 보이는 · 2 린넨(굵은 실 가로줄) — null이면 원단 정보(LAYER.sheer.tex)를 따름
  var SHG = { gsm: undefined };      // 시험 창: 속지 무게(g/㎡)를 억지로 — undefined면 원단 정보(LAYER.sheer.gsm)
  function shCloth() { var g = SHG.gsm !== undefined ? SHG.gsm : (LAYER.sheer && LAYER.sheer.gsm); return g != null && g < 80 ? 'chiffon' : 'thick'; }      // #196 12-04: 라벨 무게로 — 80 g/㎡ 아래는 쉬폰(포아 19 · 21 약 43), 나머지와 무게 모름은 도톰한 속지(포아 대부분 · 크리스탈 · 닉스 … 약 135 — 가장 흔함)
  function shWeave() { var k = SHW.kind; if (k == null) { var t = LAYER.sheer && LAYER.sheer.tex; k = t === 'linen' ? 2 : t === 'weave' ? 1 : 0; } return k; }
  // 결 그림 — 실제 크기 10 cm 한 장(512 점, 한 점 0.2 mm)을 코드로 그린다(받을 파일 없음). 값 = 그 자리 덮는 정도의 배수(평균 1).
  //  그래픽 카드가 멀수록 여러 점을 평균해 그리므로(밉맵) 실보다 큰 화면 점에서는 결이 저절로 옅어지고, 다가가면 보인다 — 과장 없이 실제 크기
  function shTexMake(kind) {
    var N = 512, a = new Float32Array(N * N), i, x, y, seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (i = 0; i < N * N; i++) a[i] = 1;
    if (kind === 1) {      // 짜임이 보이는 — 실 간격 1 mm(100올), 실 사이 틈은 덜 덮는다
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var gx = Math.abs(((x + 0.5) * 100 / N) % 1 - 0.5) * 2, gy = Math.abs(((y + 0.5) * 100 / N) % 1 - 0.5) * 2;
        a[y * N + x] = 1 - 0.55 * sm(0.5, 0.85, Math.min(gx, gy));
      }
    } else {      // 린넨 — 실 굵기가 줄마다 조금씩 다르고, 굵은 실 마디(0.8 ~ 2 mm 두께 · 3 ~ 25 cm 길이)가 가로로 드문드문
      var row = 1;
      for (y = 0; y < N; y++) { if (y % 3 === 0) row = 1 + 0.22 * (rnd() - 0.5); for (x = 0; x < N; x++) a[y * N + x] = row; }
      for (var k = 0; k < 26; k++) {
        var y0 = Math.floor(rnd() * N), th = 4 + Math.floor(rnd() * 6), x0 = Math.floor(rnd() * N), L = 150 + Math.floor(rnd() * 1100), str = 0.5 + 0.5 * rnd();
        for (var t = 0; t < L; t++) {
          var e = Math.min(1, t / 40, (L - t) / 40), xx = (x0 + t) % N, wob = Math.round(Math.sin((t + k * 31) / 90) * 1.2);
          for (var d = 0; d < th; d++) { var yy = (y0 + d + wob + N) % N, f = Math.sin(Math.PI * (d + 0.5) / th); a[yy * N + xx] = Math.max(a[yy * N + xx], 1 + 0.9 * str * e * f); }
        }
      }
    }
    var m = 0; for (i = 0; i < N * N; i++) m += a[i]; m /= N * N;
    var cv = document.createElement('canvas'); cv.width = cv.height = N; var g = cv.getContext('2d'), im = g.createImageData(N, N);
    for (i = 0; i < N * N; i++) { var v = clamp(Math.round(a[i] / m * 127.5), 0, 255); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0);
    var tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.NoColorSpace; tx.anisotropy = 8; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.magFilter = THREE.LinearFilter;
    return tx;
  }
  function shTex(kind) { if (!SHW.tx) SHW.tx = {}; if (!SHW.tx[kind]) SHW.tx[kind] = shTexMake(kind); return SHW.tx[kind]; }
  function shOver(mat) {      // 속지 재료 — 받은 빛(ltMat) 위에 겹침 · 결을 더한다. 꼭짓점 색의 네 번째 값 = 앞에서 본 기울기(1 정면 ~ 0 옆으로 선 면)
    var f0 = mat.onBeforeCompile, U = mat.userData.sh = { k: { value: 1 }, g: { value: new THREE.Vector4(0.045, 0.5, 0, 0) }, h: { value: new THREE.Vector3(-9, 0, 0) }, b: { value: new THREE.Vector4(0, 0, 0, 0) } };      // 376번 b: 속지 뒤 배경(shBgSet)      // g: 빛나는 면 [번짐 폭, 창살 그림자, 더 가림, 주름 띠] · h: 밑단 시접 띠 [위 높이, 덜 빛남, -]
    if (!SHW.u) { SHW.u = { value: new THREE.Vector2(0, 1) }; SHW.t = { value: null }; }
    mat.onBeforeCompile = function (sh) {
      f0(sh); sh.uniforms.uShK = U.k; sh.uniforms.uShW = SHW.u; sh.uniforms.uShTex = SHW.t; sh.uniforms.uShG = U.g; sh.uniforms.uShH = U.h; sh.uniforms.uShBg = U.b;
      // 빛나는 면(사장님 12-04 · 12-02 시공 사진): 창 앞 빛이 천 속에서 넓게 번져 창 모양 테두리가 없고, 창살은 흐린 그림자로만. 빛나는 정도(shWv)는 아래 덮개에서 다시 쓴다
      sh.fragmentShader = sh.fragmentShader.replace('ltW = max(ltW, ltEdge(q.x, q.y, vLt.x) * ltEdge(q.z, q.w, vLt.y) * ltBars(q, uLtN[i], vLt.x));', 'ltW = max(ltW, shEdge(q.x, q.y, vLt.x) * shEdge(q.z, q.w, vLt.y) * shBars(q, uLtN[i], vLt.x));').replace('vec3 ltS = uLtSun;', 'shWv = ltW;\n\t\tvec3 ltS = uLtSun;');
      sh.fragmentShader = '#define SHSOFT 0.6\nuniform float uShK;\nuniform vec2 uShW;\nuniform sampler2D uShTex;\nuniform vec4 uShG;\nuniform vec3 uShH;\nfloat shWv = 0.0;\nuniform vec4 uShBg;\nfloat shWin = 0.0;\n'
        + 'float shEdge(float a, float b, float x) { float e = uShG.x; return smoothstep(a - e, a + e, x) * (1.0 - smoothstep(b - e, b + e, x)); }\n'
        + 'float shBars(vec4 q, float n, float x) { float w = max(q.y - q.x, 0.01), u = (x - q.x) / w * n, d = abs(u - floor(u + 0.5)) * w / n; return 1.0 - uShG.y * (1.0 - smoothstep(0.02, 0.02 + 3.0 * uShG.x, d)); }\n'
        + sh.fragmentShader.replace('#include <alphamap_fragment>', [
        '\tfloat shGl = clamp( clamp( uLtK, 0.0, 1.0 ) * shWv * 1.4, 0.0, 1.0 );',      // 빛나는 정도(창 앞 · 바깥 빛)
        '\tdiffuseColor.rgb = mix( diffuseColor.rgb, vec3( 1.0, 0.995, 0.985 ), uShH.z * shGl );',      // 빛나는 면 — 천을 지나 퍼진 빛은 방보다 밝은 흰빛(사진: 등을 끄면 천만 하얗게 빛남)
        '#ifdef USE_ALPHAMAP',
        '\tfloat shA = texture2D( alphaMap, vAlphaMapUv ).g;',
        '\tif ( uShBg.z > 0.5 ) for ( int i = 0; i < 6; i ++ ) { vec4 q = uLtWin[ i ]; shWin = max( shWin, ltEdge( q.x, q.y, vLt.x ) * ltEdge( q.z, q.w, vLt.y ) ); }',      // 376번: 이 자리 뒤가 유리인지(1) 벽인지(0) — 아래 빛 기준 섞기가 씀
        '#ifdef USE_COLOR_ALPHA',
        '\tfloat shC = max( 1.0 - SHSOFT * ( 1.0 - vColor.a ), 0.3 );',      // 기울기를 조금 무르게 — 가는 흰 줄이 아니라 넓게 번지는 짙음
        '\tdiffuseColor.a /= max( vColor.a, 0.001 );',
        '\tfloat shE = 1.0 / ( uShK * shC );',      // 겹침 — 비스듬한 천일수록 천을 더 지나 본다(겹수). uShK: 다 친 커튼의 평균이 고른 비침이 되게
        '\tshE = mix( shE, 1.0, smoothstep( 0.7, 0.95, shA ) );',      // 이미 거의 가리는 때(밤 · 거의 안 비침)는 겹침 차이가 작다 — 정면 자리만 어둡게 뚫려 보이지 않게
        '\tif ( uShW.x > 0.5 ) shE *= mix( 1.0, ( texture2D( uShTex, vLt / 0.1 ).r + texture2D( uShTex, vec2( vLt.x / 0.137 + 0.31, vLt.y / 0.161 + 0.57 ) ).r ), uShW.y );',      // 결 — 실 굵기만큼 겹수가 늘고 준다. 크기가 다른 두 장을 섞어 10 cm마다 되풀이되는 줄이 안 보이게
        '\tshA = 1.0 - pow( 1.0 - min( shA, 0.995 ), shE );',
        '\tdiffuseColor.rgb *= 1.0 - uShG.w * shGl * ( 1.0 - shC );',      // 주름 띠 — 빛이 뒤에서 들 때 비스듬한 자리는 천을 더 지나 어둡다(사진의 밝고 어두운 세로 띠)
        '#endif',
        '\tshA = mix( shA, max( shA, 0.97 ), uShG.z * shGl );',      // 빛나는 자리는 천 속에서 빛이 퍼져 뒤(샷시 · 바깥)가 거의 안 보인다 — 촘촘할수록(낮 가림)
        '\tfloat shHb = 1.0 - smoothstep( uShH.x - 0.004, uShH.x + 0.004, vLt.y );',      // 밑단 시접 — 두 겹이라 덜 빛나 띠로 보인다
        '\tdiffuseColor.rgb *= 1.0 - uShH.y * shHb * shGl;',
        '\tshA = mix( shA, max( shA, 0.9 ), shHb * step( 0.001, uShH.y ) );',
        '\tdiffuseColor.a *= shA;',
        '#endif'].join('\n')).replace('#include <opaque_fragment>', [      // 376번: 그림 판은 화면 숫자로 섞는다(실제보다 어두움) — 뒤 배경 밝기(uShBg)를 알고 있으니, 빛 기준으로 섞은 결과가 나오게 덮개를 고쳐 넘김
        '\tif ( uShBg.z > 0.5 ) {',
        '\t\tfloat shCs = clamp( dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.0, 1.0 ), shBs = mix( uShBg.x, uShBg.y, shWin );',      // 천의 색 · 뒤 배경(벽 앞 ↔ 유리 앞)
        '\t\tif ( abs( shCs - shBs ) > 0.004 ) diffuseColor.a = clamp( ( pow( diffuseColor.a * pow( shCs, 2.2 ) + ( 1.0 - diffuseColor.a ) * pow( shBs, 2.2 ), 1.0 / 2.2 ) - shBs ) / ( shCs - shBs ), 0.0, 1.0 );',
        '\t}',
        '#include <opaque_fragment>'].join('\n'));
    };
  }
  var SHMIN = 0.25;      // 381번: 속지를 펼 때 한 칸에 적어도 고른 간격의 25 %
  function bakedSheer(w, h, n, dir, hem, k0, runs) {      // 속지 한 자락 — 나비주름 · 쉬폰으로 구운 표. 겉지 bakedRibbon과 같은 틀(밑단 두 겹 · 겹침 값이 더 있음)
    if (SHOFF) return null;
    if (procOn()) return procCurtain(w, h, n, C.spleat, dir, hem, true, k0, runs);      // 382번 · 388번: 기본은 새 입체 주름 + 실제 레일 러너 위치
    var B = BAKE; if (!bakeOn()) return null; if (!B.tab) { bakeLoad(); return null; }
    var lam = w / n, RR = B.R, r = clamp(lam / B.cloth, RR[0], RR[RR.length - 1]), ri = 0; while (ri < RR.length - 2 && r > RR[ri + 1]) ri++;
    var spm = C.spleat === 'wave' ? 'wave|linen|' : 'nabi|' + shCloth() + '|';      // 373번(결정 #591): 속지 일반 주름 — 속지용으로 구운 일반 주름 표가 없어 겉지(린넨)의 일반 주름 표로(천 무게 · 겹침 · 결은 속지 그대로)
    var TA = memTab(spm + RR[ri].toFixed(2), 's'), TB = memTab(spm + RR[ri + 1].toFixed(2), 's');      // 집은 자리를 칸 한가운데로(사장님 12-04 저녁) · 372번: 형상기억 넣기여도 윗단 나비주름은 그대로(memTab)
    if (!TA || !TB) return null;
    var LA = leadAmt('s'); if (LA > 0.001) { TA = leadMix(TA, LA, shCloth()); TB = leadMix(TB, LA, shCloth()); }      // 밑단 무게(결정 #581): 리드밴드면 밑단 전체가 당겨져 가지런히
    var mix = (r - RR[ri]) / (RR[ri + 1] - RR[ri]), P = B.per, CW = B.pleats * P + 1, D = B.D, Hb = B.H, top = Math.min(0.4, h * 0.4);
    function rowOf(d) { var db = d <= top ? d : top + (d - top) * (Hb - top) / Math.max(0.01, h - top), j = 0; while (j < D.length - 2 && db > D[j + 1]) j++; return j + clamp((db - D[j]) / (D[j + 1] - D[j]), 0, 1); }
    function samp(arr, rf, c) { var j = Math.floor(rf), f = rf - j, j1 = Math.min(j + 1, D.length - 1); return arr[j * CW + c] * (1 - f) + arr[j1 * CW + c] * f; }
    function get(k, rf, c) { return (1 - mix) * samp(TA[k], rf, c) + mix * samp(TB[k], rf, c); }
    var ds = D.map(function (db) { return db <= top ? db : top + (db - top) * (h - top) / (Hb - top); }).filter(function (d) { return d <= h + 1e-6; }), hr = -1;
    if (ds[ds.length - 1] < h - 1e-4) ds.push(h);
    if (hem && h > hem + 0.25) { var dh = h - hem; for (hr = 0; hr < ds.length && ds[hr] < dh; hr++); ds.splice(hr, 0, dh, dh); }
    var last = ds.length - 1, K = n * P, pos = [], uv = [], col = [], idx = [], q, ri2, rf, k, j, c, y, sh;
    for (ri2 = 0; ri2 <= last; ri2++) {
      rf = rowOf(ds[ri2]); y = h / 2 - ds[ri2];
      for (q = 0; q <= K; q++) {
        k = Math.min(n - 1, Math.floor(q / P)); j = (k + (k0 || 0)) % B.pleats; c = j * P + (q - k * P);      // k0: 주름 차례를 이어서(오른쪽 자락)
        pos.push(dir * (runs && runs.length === n + 1 ? runs[k] + (runs[k + 1] - runs[k]) * (get('xn', rf, c) - j) : lam * ((k - j) + get('xn', rf, c))), y, get('z', rf, c)); uv.push(q / K, (y + h / 2) / h);
        sh = clamp(0.95 + 0.06 * get('ao', rf, c), 0.94, 1.01) * (hr >= 0 && ri2 > hr ? HEMK : 1); col.push(sh, sh, sh, 1);      // 골 그늘은 옅게 — 빛이 천을 지나 골에도 든다
      }
    }
    var hasRS = !!(runs && runs.length === n + 1);
    endFlat(pos, ds, K, P, dir, hasRS ? Math.min(ENDF.w, Math.max(0.006, (runs[1] - runs[0]) * 0.55)) : undefined, hasRS ? Math.min(ENDF.w, Math.max(0.006, (runs[n] - runs[n - 1]) * 0.55)) : undefined);      // 388번
    hemCorner(pos, ds, K, P, shCloth());      // 밑단 무게: 양 끝 밑 모서리(납추 · 리드밴드) — 끝 세로선이 곧게
    freeMid(pos, ds, K, P, shCloth(), memNow('s'), leadAmt('s'), 3, k0);      // 형상기억 없음: 가운데 주름이 들쭉날쭉(사장님 12-04)
    for (ri2 = 0; ri2 <= last; ri2++) {      // 여유(368번과 같음) — 뒤로 접혀 되돌아가는 자리를 펴서 칼날 같은 마루를 둥글게
      var o0 = ri2 * (K + 1) * 3, xs = [], mx = -1e9, a0 = pos[o0] * dir, a1 = pos[o0 + K * 3] * dir, mn = SHMIN * (a1 - a0) / K;      // 381번 · 388번: 러너 있으면 국소 폭 기준
      for (q = 0; q <= K; q++) { var mnL = hasRS && q ? SHMIN * Math.max(0.004, runs[Math.min(n - 1, Math.floor((q - 1) / P)) + 1] - runs[Math.min(n - 1, Math.floor((q - 1) / P))]) / P : mn; mx = q ? Math.max(mx + mnL, pos[o0 + q * 3] * dir) : pos[o0] * dir; xs.push(mx); }
      var sc = (a1 - a0) / Math.max(1e-6, xs[K] - a0);
      for (q = 0; q <= K; q++) pos[o0 + q * 3] = dir * (a0 + (xs[q] - a0) * sc);
    }
    for (ri2 = 0; ri2 <= last; ri2++) {      // 벽(창)과 겉지 사이 — 밑으로 갈수록 벌어지는 천이 창 뒤로 파고들지 않게(닿으면 밀려 납작해진다). SHZ: [뒤 여유, 앞 여유](layout이 넣음)
      var zl = 1e9, zh = -1e9, o1 = ri2 * (K + 1) * 3;
      for (q = 0; q <= K; q++) { zl = Math.min(zl, pos[o1 + q * 3 + 2]); zh = Math.max(zh, pos[o1 + q * 3 + 2]); }
      var zk = Math.min(1, SHZ[0] / Math.max(1e-6, -zl), SHZ[1] / Math.max(1e-6, zh));
      if (zk < 1) for (q = 0; q <= K; q++) pos[o1 + q * 3 + 2] *= zk;
      for (q = 0; q <= K; q++) { var zq = pos[o1 + q * 3 + 2]; if (zq > 0) pos[o1 + q * 3 + 2] = zSoft(zq, SHZ[2]); }      // 앞(겉지 쪽)은 SHZ[2] 안으로 — 겉지 뒤(DZB)와 겹치지 않게
    }
    for (ri2 = 0; ri2 <= last; ri2++) for (q = 0; q <= K; q++) {      // 앞에서 본 기울기 — 겹침(쉐이더)이 쓴다
      var pa = (ri2 * (K + 1) + Math.max(0, q - 1)) * 3, pb = (ri2 * (K + 1) + Math.min(K, q + 1)) * 3, ddx = pos[pb] - pos[pa], ddz = pos[pb + 2] - pos[pa + 2];
      col[(ri2 * (K + 1) + q) * 4 + 3] = clamp(Math.abs(ddx) / (Math.hypot(ddx, ddz) || 1), 0.05, 1);
    }
    pinchShade(pos, col, ds, K, P, 4, C.spleat === 'wave' ? 0 : PSH.s, lam);      // 373번: 일반 주름이면 나비주름 아래 그늘 없음(겉지와 같게)      // 나비주름 아래 그늘(사장님 12-04 저녁)
    var sAO = new Float32Array(pos.length / 3); for (var si2 = 0; si2 < sAO.length; si2++) sAO[si2] = clamp(col[si2 * 4], 0.35, 1.0);
    for (ri2 = 0; ri2 < last; ri2++) for (q = 0; q < K; q++) { var a = ri2 * (K + 1) + q, b = a + K + 1; if (dir >= 0) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('aFoldAO', new THREE.Float32BufferAttribute(sAO, 1)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx);
    var e = 0.002, edge = [], hemL = [], pinL = [], hemGeo = null, p, p1;
    [0, last].forEach(function (rr) { for (q = 0; q < K; q++) { p = (rr * (K + 1) + q) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); } });
    [0, K].forEach(function (qq) { for (var rr = 0; rr < last; rr++) { p = (rr * (K + 1) + qq) * 3; p1 = ((rr + 1) * (K + 1) + qq) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); } });
    if (hr >= 0) {
      for (q = 0; q < K; q++) { p = (hr * (K + 1) + q) * 3; hemL.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); }
      var hp = [], hu = [], hc = [], hi = [], nr = last - hr;      // 시접 — 접혀서 두 겹이 된 자리(같은 천 한 겹을 더)
      for (ri2 = hr; ri2 <= last; ri2++) for (q = 0; q <= K; q++) { var vi = ri2 * (K + 1) + q; hp.push(pos[vi * 3], pos[vi * 3 + 1], pos[vi * 3 + 2] + 0.0012); hu.push(uv[vi * 2], uv[vi * 2 + 1]); hc.push(col[vi * 4], col[vi * 4 + 1], col[vi * 4 + 2], col[vi * 4 + 3]); }
      for (ri2 = 0; ri2 < nr; ri2++) for (q = 0; q < K; q++) { var ha = ri2 * (K + 1) + q, hb = ha + K + 1; hi.push(ha, hb, ha + 1, ha + 1, hb, hb + 1); }
      hemGeo = new THREE.BufferGeometry(); hemGeo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hemGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hu, 2)); hemGeo.setAttribute('color', new THREE.Float32BufferAttribute(hc, 4)); hemGeo.setIndex(hi);
    }
    var pr = 0; while (pr < last && ds[pr] < Math.min(0.09, h * 0.2)) pr++;      // 나비주름 집은 자리 — 겉지와 같은 V(마루 선은 긋지 않음 · 속지는 대개 대폭이라 이음선도 없음)
    var hw = Math.min(0.02, lam * 0.3), skipN = Math.max(1, Math.ceil(0.012 / lam));
    for (k = 0; PINV && C.spleat !== 'wave' && k < n; k += skipN) {      // 373번: 일반 주름이면 집은 자리 없음
      var bq = k * P, bzz = -1e9;
      for (q = k * P; q <= (k + 1) * P; q++) { p = (pr * (K + 1) + q) * 3; if (pos[p + 2] > bzz) { bzz = pos[p + 2]; bq = q; } }
      p = (pr * (K + 1) + bq) * 3; var p0 = bq * 3, xp = pos[p], yp = pos[p + 1], zp = pos[p + 2] + e, yt = pos[p0 + 1], zt = pos[p0 + 2] + e;
      pinL.push(xp - hw, yt, zt, xp, yp, zp, xp + hw, yt, zt, xp, yp, zp, xp, yt, zt, xp, yp, zp);
    }
    return { geo: geo, edge: edge, fold: pinL, pin: [], hem: hemL, hemGeo: hemGeo, baked: true };
  }
  function bakedSheerR(dw, h, n, hem, runsR) {      // 걷힌 속지의 오른쪽 자락 — 거울로 뒤집지 않고, 다 쳤을 때 한 장의 오른쪽 절반과 같은 방향 · 같은 주름 차례로 짓는다(사장님 12-04: 다 닫을 때와 덜 닫을 때 오른쪽 주름이 좌우 반전돼 보임). 왼쪽 자락의 주름 n개 다음 차례부터(k0 = n)
    var g = bakedSheer(dw, h, n, 1, hem, n, runsR); if (!g) return null;
    function mv(arr) { for (var i = 0; i < arr.length; i += 3) arr[i] -= dw; return arr; }      // 0 → dw로 지은 것을 −dw → 0으로(ribbon2가 벌 폭만큼 오른쪽으로 옮긴다)
    mv(g.geo.attributes.position.array); if (g.hemGeo) mv(g.hemGeo.attributes.position.array);
    mv(g.edge); mv(g.fold); mv(g.hem);
    return g;
  }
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
  function shGlowSet(mat, c, lv) {      // ltAll이 속지에 받은 빛을 칠한 뒤
    var U = mat.userData.sh; if (!U || !U.g) return;
    if (!GLW.on) { U.g.value.set(0.045, 0.5, 0, 0); U.h.value.set(-9, 0, 0); return; }      // 끄면 지금 앱 그대로
    var shem = HEMV > 0.03 ? HEM * HEMV : 0;
    U.g.value.set(GLW.edge, GLW.bar, GLW.op[lv] || 0, GLW.pb[lv] || 0);
    U.h.value.set(shem > 0 ? c.cy - c.h / 2 + shem : -9, GLW.hem, GLW.lift[lv] || 0);
  }
  function shBgSet(mat, M) {      // 376번(AI 할 일 #215): 속지 뒤 배경의 밝기(화면 숫자) — x 벽 앞 · y 유리 앞 · z 켬. 셰이더가 빛 기준으로 섞이게 덮개를 고친다. 비치는 정도(덮개)는 비침 네 단계 그대로(결정 #361)
    var U = mat.userData.sh; if (!U || !U.b) return;
    function L(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
    var qf = QUICK && !QLT, uN = qf ? 0 : 1 - sm(NIGHT, 0.42, skyDayK(sunSky()[1])), gd = !SCN.tex ? L(rgb01('#dde5ea')) : L(qf ? [1, 1, 1] : ltGlass()) * (SCN.mean != null ? SCN.mean : 0.7), gn = (SCN.nmean != null ? SCN.nmean : 0.16) + L(NLC) * (qf ? 0 : nlK() * nlS() * GLS.k * SUNK.k * NLGLASS), g = gd * (1 - uN) + gn * uN;      // 383·393·397번
    U.b.value.set(clamp(L(rgb01(surfHex('wall') || '#EEEAE4')) * L(M || [1, 1, 1]), 0, 1), clamp(g, 0, 1), 1, 0);      // 벽 = 벽 색 × 방 밝기
  }
  function glowDim() {      // ltMul: 낮에 속지가 유리를 가린 만큼 방에 든 빛을 조금 덜(등이 꺼져 있으면 방이 천보다 어둡다 · 켜면 등빛이 채운다)
    if (typeof GLW === 'undefined' || !GLW || !GLW.on || !roomReady()) return 1;
    var k = kindNow(); if (k !== 'double' && k !== 'sheer') return 1;
    return 1 - (GLW.dim[lvNow()] || 0) * shCov().p * sm(NIGHT, 0.5, LT.out);      // 결정 #583: 걷은 정도(C.sopen)가 아니라 유리를 가린 몫
  }
  function shCovRaw(k) {      // 393번: 창 넓이 중 속지가 가린 몫(s) · 겉지 투과 반영 몫(p) — ltPassC와 같은 연속 구간 적분
    var hasD = k === 'double', tot = 0, s = 0, p = 0;
    groups().forEach(function (gr, gi) {
      var c = CB(gr), vw = Math.min(c.cw, wlen(gr.wall) - 0.006), x0 = c.cx - vw / 2, x1 = c.cx + vw / 2, one = c.one, od = c.openDir;
      var sd = Math.min(c.sdw, one ? vw : vw / 2), dw = Math.min(c.dw, one ? vw : vw / 2), part = C.sopen > 0.001;
      var Td = Math.pow(ltDT(gi), Math.min(3, (one ? vw : vw / 2) / Math.max(0.01, dw)));
      var cuts = [x0, x1];
      if (one) {
        if (part) cuts.push(od === 'left' ? x0 + sd : x1 - sd);
        if (hasD) cuts.push(od === 'left' ? x0 + dw : x1 - dw);
      } else {
        if (part) cuts.push(x0 + sd, x1 - sd);
        if (hasD) cuts.push(x0 + dw, x1 - dw);
      }
      gr.js.forEach(function (j) {
        var w = WINS[j], a = w.x - w.w / 2, b = w.x + w.w / 2, area = w.w * (w.top - w.sill), pts = [a, b], i, cs = 0, cp = 0;
        for (i = 0; i < cuts.length; i++) if (cuts[i] > a && cuts[i] < b) pts.push(cuts[i]);
        pts.sort(function (u, v) { return u - v; });
        for (i = 0; i < pts.length - 1; i++) {
          var len = pts[i + 1] - pts[i]; if (len <= 1e-6) continue;
          var xm = (pts[i] + pts[i + 1]) * 0.5;
          var inS = one ? (od === 'left' ? xm < x0 + sd : xm > x1 - sd) : (xm < x0 + sd || xm > x1 - sd);
          var inD = one ? (od === 'left' ? (xm > x0 && xm < x0 + dw) : (xm < x1 && xm > x1 - dw)) : ((xm > x0 && xm < x0 + dw) || (xm < x1 && xm > x1 - dw));
          if (xm > x0 && xm < x1 && (!part || inS)) { cs += len; cp += (hasD && inD ? Td : 1) * len; }
        }
        if (w.w > 1e-6) { s += area * cs / w.w; p += area * cp / w.w; }
        tot += area;
      });
    });
    return tot ? { s: s / tot, p: p / tot } : { s: 0, p: 0 };
  }
  function shCov() {      // 다 걷었을 때(걷어 모인 천이 유리 가장자리를 조금 덮는다)에 견준 몫 — 앱 ltPassT와 같은 기준이라 다 걷으면 늘 0
    var k = roomReady() ? kindNow() : null; if (k !== 'double' && k !== 'sheer') return { s: 0, p: 0 };
    var o = C.open, so = C.sopen, a = shCovRaw(k), b;
    C.open = 1; C.sopen = 1;
    try { b = shCovRaw(k); } finally { C.open = o; C.sopen = so; }
    function rel(x, x0) { return x0 < 0.999 ? clamp((x - x0) / (1 - x0), 0, 1) : 0; }
    return { s: rel(a.s, b.s), p: rel(a.p, b.p) };
  }
  function shSun(gi, ts) {      // 해 지도에 넣는 속지 — [곧바로 지나는 몫, 지나는 몫 전체](앱 sunTList의 0.1 · 0.8). 결정 #583: 속지는 빛을 퍼뜨려 바닥에 창 모양이 거의 안 남는다
    if (!GLW.on) return [0.1 * ts, 0.8 * ts];
    var lv = lvOf(gi); return [(GLW.sd[lv] || 0) * ts, ((GLW.sd[lv] || 0) + (GLW.sf[lv] || 0)) * ts];
  }
  function shPool(sh) {      // 해가 들 때 바닥의 옅은 빛(앱의 창 앞 빛 판 patchMat을 다시 씀) — 속지를 지난 빛이 창 앞에 넓게 퍼진 것. 가린 몫만큼
    if (!GLW.on || !sh || (LT.flow ? LT.out <= NIGHT : S.night)) return 0;
    return (GLW.pool[lvNow()] || 0) * shCov().p * ltSun() * GLS.k;
  }
  function shPatch() {      // ltAll 끝 — 속지를 걷고 칠 때마다 바닥의 옅은 빛을 따라 바꾼다(paintRoom만 기다리지 않게)
    if (!GLW.on || !SUN.on) return;
    var k = roomReady() ? kindNow() : null, sh = k === 'double' || k === 'sheer';
    PATCH0 = S.night || (surfHex('floor') == null && !BLD) ? 0 : shPool(sh); patchMat.opacity = PATCH0 * SUNK.k;
  }
  var SHK = {}, SHOFF = false, SHZ = [0.044, 0.05, 0.024], DZB = 0.045, DZF = 0, SHF = 0, BOX_DROP = 0;      // 404번: DZF·SHF 커튼박스 앞턱(q.lip) 안쪽 여유 · BOX_DROP 박스 안 천 깊이 · SHZ[2] 속지 앞 · DZB 겉지 뒤
  function zSoft(z, L) { var k = 0.6 * L, a = Math.abs(z); if (a <= k || L <= 0) return z; return (z < 0 ? -1 : 1) * (k + (L - k) * Math.tanh((a - k) / (L - k))); }      // 앞뒤로 L을 넘지 않게 부드럽게 — 0.6L까지는 그대로, 그 너머만 눌림(천이 옆 천에 닿아 밀린 것처럼)
  function sheerK(vw, ns) {      // 다 쳤을 때(한 장 · 주름 ns개) 정면에서 본 평균 기울기의 역수 — 겹침을 넣어도 다 친 커튼 전체의 평균 비침은 고른 단계 그대로
    var key = vw.toFixed(2) + '|' + ns + '|' + memNow('s') + '|' + FREE.on + '|' + leadAmt('s').toFixed(2) + '|' + C.spleat + '|' + shCloth() + '|' + (procOn() ? 'p' : 'b') + '|' + SHZ[0].toFixed(3) + ',' + SHZ[1].toFixed(3) + ',' + SHZ[2].toFixed(3) + ',' + SHF.toFixed(3) /* 373 · 382 · 398 · 404번 */; if (SHK[key]) return SHK[key];
    var g = bakedSheer(vw, 2.4, ns, 1, 0); if (!g) return 1;
    var a = g.geo.attributes.color.array, s = 0, m = 0, i; for (i = 3; i < a.length; i += 4) { s += Math.max(1 - 0.6 * (1 - a[i]), 0.3); m++; }
    g.geo.dispose(); return (SHK[key] = m / Math.max(1e-6, s));
  }
  function shSync(st, vw, c, sr) {      // 403번: PBR 속지 재료는 vertexColors=false + aFoldAO 사용
    st.baked = !!sr.baked; var m = st.sh.material;
    if (m && !m.userData.pbrManaged && m.vertexColors !== st.baked) { m.vertexColors = st.baked; m.needsUpdate = true; }
    if (m && m.userData.sh) m.userData.sh.k.value = st.baked ? sheerK(vw, c.ns) : 1;
    shWSet();
  }
  function shWSet() { if (!SHW.u) return; var k = shWeave(); SHW.u.value.set(k, 1); SHW.t.value = k ? shTex(k) : null; }
  // ───── 밑단 무게(결정 #581, 사장님 12-04): 일반 시접은 양 끝 밑 모서리에 납추 하나씩 · 리드밴드는 밴드가 밑단 전체의 무게를 잡는다 ─────
  //  굽기는 밑단 무게 없이 천만 매단 모양이라, 그 위에서 계산으로 — 형상기억처럼 원단 양은 그대로, 모양만 당겨진다.
  //  천이 가벼울수록(쉬폰) 같은 무게가 크게 듣고, 무거운 암막은 조금만 듣는다(납추 · 밴드 무게가 천 무게에 견줘 얼마나 되나).
  var HEMX = { on: true };      // 시험 창: 밑단 무게 끄기(견주기)
  var HLW = { chiffon: 0.85, thick: 0.6, linen: 0.45, black: 0.3 };      // 리드밴드가 주름을 고르게 하는 세기
  var HCW = { chiffon: 0.9, thick: 0.75, linen: 0.6, black: 0.4 };       // 모서리 무게가 끝 세로선을 곧게 하는 세기
  var LEADC = new WeakMap();
  function sm01(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function leadAmt(k) { return HEMX.on ? 1 - (k === 's' ? HEMV : DHEMV) : 0; }      // 0 일반 시접 ~ 1 리드밴드(시접 ↔ 리드밴드 바뀌는 움직임을 따라 차츰)
  function leadFull(T) {      // 리드밴드를 다 넣은 표 — 밑단이 고르게 당겨져 주름마다 제멋대로인 것이 줄고, 여섯 주름의 평균 모양으로 가지런히. 위 40 cm는 그대로, 밑으로 갈수록 세게
    var c0 = LEADC.get(T); if (c0) return c0;
    var Dp = BAKE.D, P = BAKE.per, NPl = BAKE.pleats, CW = NPl * P + 1, Hb = BAKE.H, r, t, j, c, i;
    var o = { xn: new Float32Array(T.xn), z: new Float32Array(T.z), ao: new Float32Array(T.ao) };
    for (r = 0; r < Dp.length; r++) {
      var w = sm01((Dp[r] - 0.4) / (Hb - 0.4)); if (w <= 0) continue;
      var px = [], pz = [], pa = [];
      for (t = 0; t <= P; t++) {      // 주름 하나의 평균 모양(끝 점은 다음 주름의 첫 점 — 표가 폭 이음을 맞춰 두어 어긋나지 않음)
        var ax = 0, az = 0, aa = 0;
        for (j = 0; j < NPl; j++) { i = r * CW + j * P + t; ax += T.xn[i] - j; az += T.z[i]; aa += T.ao[i]; }
        px.push(ax / NPl); pz.push(az / NPl); pa.push(aa / NPl);
      }
      for (c = 0; c < CW; c++) {
        j = Math.min(NPl - 1, Math.floor(c / P)); t = c - j * P; i = r * CW + c;
        o.xn[i] += (j + px[t] - o.xn[i]) * w; o.z[i] += (pz[t] - o.z[i]) * w; o.ao[i] += (pa[t] - o.ao[i]) * w;
      }
    }
    LEADC.set(T, o); return o;
  }
  function leadMix(T, a, cl) {      // a: 리드밴드 정도(0 ~ 1) × 천 무게에 따른 세기
    var k = a * (HLW[cl] || 0.5); if (k <= 0.001) return T;
    var L = leadFull(T), o = { xn: new Float32Array(T.xn.length), z: new Float32Array(T.z.length), ao: new Float32Array(T.ao.length) }, i;
    for (i = 0; i < T.xn.length; i++) { o.xn[i] = T.xn[i] + (L.xn[i] - T.xn[i]) * k; o.z[i] = T.z[i] + (L.z[i] - T.z[i]) * k; o.ao[i] = T.ao[i] + (L.ao[i] - T.ao[i]) * k; }
    return o;
  }
  // 천 양 끝은 늘 4 ~ 5 cm 천으로 끝난다(사장님 12-04 밤: 주름으로 끝내지 말 것) — 끝에서 첫 · 마지막 집은 자리(주름 마루)까지를 늘 ENDF.w로. 닫았을 때(반 칸 5 ~ 6 cm)는 조금 줄고, 걷어 모았을 때(반 칸 1 ~ 2 cm)는 넓어진다
  var ENDF = { on: true, w: 0.045 };
  function endFlat(pos, ds, K, P, dir, ewL, ewR) {
    if (!ENDF.on || K < 2 * P) return;
    var wL = ewL != null ? ewL : ENDF.w, wR = ewR != null ? ewR : ENDF.w;
    var last = ds.length - 1, pr = 0, ri, q; while (pr < last && ds[pr] < 0.09) pr++;
    function pk(q0, q1) { var b = q0, bz = -1e9; for (var t = q0; t <= q1; t++) { var z = pos[(pr * (K + 1) + t) * 3 + 2]; if (z > bz) { bz = z; b = t; } } return b; }      // 심지 밑 줄에서 가장 앞으로 나온 자리 = 집은 자리
    var a = pk(0, P), b = pk(K - P, K);
    for (ri = 0; ri <= last; ri++) {      // 커튼 폭(양 끝 자리)은 그대로 — 끝 천을 wL · wR로 하고 남은 폭에 주름을 다시 나눔(닫았을 때 가운데 틈이 생기지 않게)
      var o = ri * (K + 1), e0 = pos[o * 3] * dir, e1 = pos[(o + K) * 3] * dir, xa = pos[(o + a) * 3] * dir, xb = pos[(o + b) * 3] * dir, na = e0 + wL, nb = e1 - wR, x;
      if (nb - na < 0.02 || xb - xa < 1e-4) continue;
      for (q = 0; q <= K; q++) {
        x = pos[(o + q) * 3] * dir;
        x = q < a ? na - (xa - x) * wL / Math.max(1e-4, xa - e0) : q > b ? nb + (x - xb) * wR / Math.max(1e-4, e1 - xb) : na + (x - xa) * (nb - na) / (xb - xa);
        pos[(o + q) * 3] = dir * x;
      }
    }
  }
  function hemCorner(pos, ds, K, P, cl) {      // 양 끝 밑 모서리 무게(일반 시접의 납추 · 리드밴드도 모서리를 잡음) — 커튼 끝 세로선이 다림추처럼 곧게 내려가고, 안쪽으로 주름 하나 안에서 풀린다
    if (!HEMX.on) return;
    var A = HCW[cl] || 0.6, last = ds.length - 1, pr = 0, ri, e, dq, q, w, p, p0;
    while (pr < last && ds[pr] < 0.1) pr++;      // 기준: 심지 바로 아래 줄(윗단에 매달린 끝 자리)
    for (ri = pr + 1; ri <= last; ri++) {
      var wd = A * sm01((ds[ri] - ds[pr]) / 0.5); if (wd <= 0) continue;
      for (e = 0; e < 2; e++) for (dq = 0; dq <= P; dq++) {
        q = e ? K - dq : dq; w = wd * Math.pow(1 - dq / P, 2); if (w <= 0) continue;
        p = (ri * (K + 1) + q) * 3; p0 = (pr * (K + 1) + q) * 3;
        pos[p] += (pos[p0] - pos[p]) * w; pos[p + 2] += (pos[p0 + 2] - pos[p + 2]) * w;
      }
    }
  }
  // ───── 형상기억 없음 — 가운데 주름이 자유롭게(사장님 12-04 오후: 주름을 곧게 세우고 밑단 무게를 넣고 나니 형상기억과 차이가 너무 좁아짐 → 닫히는 자리는 지금처럼 맞물리고, 가운데에서 차이를) ─────
  //  형상기억은 열로 금을 잡아 위에서 밑단까지 같은 주름 · 같은 간격(구운 주름 그대로 — 사장님 12-04 저녁 '고르게(바로 전)을 쓰면'). 없으면 천이 제 무게로 떨어지며 주름마다 깊이가 다르고(깊은 골 · 얕은 골), 간격이 조금씩 벌어지고 좁아지며, 밑으로 갈수록 조금씩 옆으로 옮겨 간다.
  //  양 끝(닫히는 자리 · 벽 쪽) 한 주름 남짓은 그대로 — 닫으면 지금처럼 맞물린다. 위 25 cm는 심지가 잡아 그대로, 그 아래로 갈수록. 가벼운 천일수록 크게, 리드밴드면 밑단이 당겨져 덜(원단 양 · 폭은 그대로)
  var FREE = { on: true, chiffon: 1, thick: 0.85, linen: 0.7, black: 0.5 };
  function fnoise(u, seed) { var i = Math.floor(u), f = u - i, t = f * f * (3 - 2 * f); function hh(n) { var v = Math.imul(n ^ Math.imul(seed, 0x27d4eb2d), 0x9e3779b1); v = Math.imul(v ^ (v >>> 15), 0x85ebca6b); v ^= v >>> 13; return (v >>> 0) / 2147483647.5 - 1; } return hh(i) * (1 - t) + hh(i + 1) * t; }      // 매끈한 들쭉날쭉(같은 자리는 늘 같은 값 — 걷고 칠 때 주름이 바뀌지 않게) · 정수 섞기로 가볍게(움직이는 동안 매 장면 셈)
  function freeMid(pos, ds, K, P, cl, mem, lead, seed, k0) {
    if (!FREE.on || mem) return;
    var A = (FREE[cl] || 0.7) * (1 - 0.7 * lead), last = ds.length - 1, ri, q; if (A <= 0.001) return;
    var lam = Math.abs(pos[K * 3] - pos[0]) / Math.max(1, K / P);      // 주름 하나의 폭(윗단)
    for (ri = 0; ri <= last; ri++) {
      var wd = A * sm01((ds[ri] - 0.2) / 1.0); if (wd <= 0) continue;
      var o = ri * (K + 1) * 3, zm = 0;
      for (q = 0; q <= K; q++) zm += pos[o + q * 3 + 2]; zm /= K + 1;
      for (q = 0; q <= K; q++) {
        var tq = sm01((Math.min(q, K - q) / P - 0.4) / 1.2); if (tq <= 0) continue;      // 양 끝 한 주름 남짓은 그대로
        var u = q / P + (k0 || 0), w = wd * tq, p = o + q * 3;
        pos[p + 2] = zm + (pos[p + 2] - zm) * (1 + 0.8 * fnoise(u * 0.85 + ds[ri] * 0.08, seed) * w);      // 주름 깊이 — 깊은 골 · 얕은 골(위아래로는 아주 천천히 바뀜)
        pos[p] += 0.18 * lam * fnoise(u * 0.9 + ds[ri] * 0.06, seed + 7) * w;      // 간격이 벌어지고 좁아짐 — 사장님 12-04 저녁: 밑으로 가며 옆으로 옮겨 가던 것(비스듬한 그림자 줄)은 거의 뺌
      }
    }
  }
  // 주름진 천 한 장 — 폭 w를 주름 n개로 나눠 앞뒤로 굽이치게 짓는다. dir: 바깥 끝에서 안쪽으로 가는 방향(+1 / -1)
  function ribbon(w, h, n, A0, mode, dir, hem, dbl, runs) {
    if (!dbl) { var bk = bakedRibbon(w, h, n, mode, dir, hem, runs); if (bk) return bk; } else { var bs = bakedSheer(w, h, n, dir, hem, 0, runs); if (bs) return bs; }      // #196 · 388번: 속지도 실제 레일 러너 위치
    var nabi = mode === 'nabi', lam = w / n, q = lam < 0.03 ? 4 : (nabi ? 12 : 8), K = n * q;
    var pin = Math.min(0.09, h * 0.2), hw = Math.min(0.02, lam * 0.3), Ap = clamp(A0, 0.014, 0.035), e = 0.002;
    var ys = nabi ? [h / 2, h / 2 - pin, -h / 2] : [h / 2, -h / 2], y1 = ys[1], hr = -1;
    if (hem && h > hem + pin + 0.15) { hr = ys.length - 1; ys.splice(hr, 0, -h / 2 + hem, -h / 2 + hem); }      // 시접 — 아랫단에서 hem 위에 접어 박은 선. 그 아래는 천이 두 겹이라 아주 조금 짙다(같은 자리에 줄을 둘 두어 경계가 번지지 않게)
    var last = ys.length - 1, hasR = !!(runs && runs.length === n + 1);
    function zWave(u) { return -A0 * Math.cos(2 * Math.PI * u / lam); }
    function zPin(u) { var f = u / lam, du = Math.abs(f - Math.floor(f) - 0.5) * lam; return -0.004 + (Ap + 0.004) * Math.max(0, 1 - du / hw); }      // 윗단: 평평하다가 집은 자리만 앞으로
    function zAt(u, r) { if (!nabi) return zWave(u); if (r < 2) return zPin(u); var tt = (y1 - ys[r]) / (y1 + h / 2); return zPin(u) * (1 - tt) + zWave(u) * tt; }      // 나비주름: 집은 자리에서 아랫단까지 차츰 풀린다
    var pos = [], uv = [], col = [], idx = [], r, i, k, u, x, p, p1, zz, sh;
    for (r = 0; r <= last; r++) for (i = 0; i <= K; i++) {
      u = w * i / K; zz = zAt(u, r);
      if (hasR) { var kk = Math.min(n - 1, Math.floor(i / q)), ff = (i - kk * q) / q; x = runs[kk] + (runs[kk + 1] - runs[kk]) * ff; } else x = u;
      pos.push(dir * x, ys[r], zz); uv.push(i / K, (ys[r] + h / 2) / h);
      sh = clamp(0.93 + 0.09 * (zz + A0) / (2 * Math.max(A0, 0.004)), 0.92, 1.03) * (hr >= 0 && r > hr ? HEMK : 1); col.push(sh, sh, sh);      // 주름 골은 조금 어둡게, 마루는 조금 밝게 — 평균은 고른 색 그대로에 가깝게(색 판단을 흐리지 않을 만큼만)
    }
    for (r = 0; r < last; r++) for (i = 0; i < K; i++) { var a = r * (K + 1) + i, c = a + K + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    var rAO = new Float32Array(pos.length / 3); for (var ri4 = 0; ri4 < rAO.length; ri4++) rAO[ri4] = clamp((col[ri4 * 3] - 0.50) / 0.50, 0.25, 1.0);
    var rUv = new Float32Array(uv.length); for (var ui4 = 0; ui4 < rUv.length; ui4 += 2) { rUv[ui4] = uv[ui4] * (Math.max(w, n * 0.22) / 0.10); rUv[ui4 + 1] = uv[ui4 + 1] * (h / 0.10); }
    if (dir < 0) for (var ii3 = 0; ii3 < idx.length; ii3 += 3) { var tmpI = idx[ii3 + 1]; idx[ii3 + 1] = idx[ii3 + 2]; idx[ii3 + 2] = tmpI; }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2)); geo.setAttribute('aFoldAO', new THREE.Float32BufferAttribute(rAO, 1)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    var edge = [], fold = [], pinL = [], hemL = [], hemGeo = null;
    [0, last].forEach(function (rr) { for (i = 0; i < K; i++) { p = (rr * (K + 1) + i) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); } });
    [0, K].forEach(function (ii) { p = ii * 3; p1 = (last * (K + 1) + ii) * 3; edge.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p1], pos[p1 + 1], pos[p1 + 2] + e); });
    if (hr >= 0) {
      for (i = 0; i < K; i++) { p = (hr * (K + 1) + i) * 3; hemL.push(pos[p], pos[p + 1], pos[p + 2] + e, pos[p + 3], pos[p + 4], pos[p + 5] + e); }      // 박은 선 — 주름을 따라간다
      if (dbl) {
        var hp = [], hu = [], hi = [];
        [hr, last].forEach(function (rr) { for (i = 0; i <= K; i++) { p = (rr * (K + 1) + i) * 3; hp.push(pos[p], pos[p + 1], pos[p + 2] + 0.0012); hu.push(i / K, rr === hr ? 1 : 0); } });
        for (i = 0; i < K; i++) hi.push(i, i + K + 1, i + 1, i + 1, i + K + 1, i + K + 2);
        hemGeo = new THREE.BufferGeometry(); hemGeo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hemGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hu, 2)); hemGeo.setIndex(hi);
      }
    }
    var skipN = Math.max(1, Math.ceil(0.012 / lam));      // 걷어서 촘촘해지면 선을 건너뛴다
    var fw = Math.min(0.015, lam * 0.22), yf = ys[1] - Math.min(0.07, h * 0.1), tf = nabi ? (ys[1] - yf) / (ys[1] + h / 2) : 0;
    for (k = 0; k < n; k += skipN) {
      u = (k + 0.5) * lam; x = dir * (hasR ? 0.5 * (runs[k] + runs[k + 1]) : u);
      if (nabi) {      // 나비주름: 윗단에서 한 점으로 집히고(V), 그 아래로 벌어져 두 줄로 떨어진다
        pinL.push(x - hw, h / 2, e, x, ys[1], Ap + e, x + hw, h / 2, e, x, ys[1], Ap + e, x, h / 2, Ap + e, x, ys[1], Ap + e);
        [-1, 1].forEach(function (s) {
          var uu = u + s * fw, zf = zPin(uu) * (1 - tf) + zWave(uu) * tf;
          pinL.push(x, ys[1], Ap + e, x + s * fw, yf, zf + e * 2);
          fold.push(x + s * fw, yf, zf + e, x + s * fw, -h / 2, zWave(uu) + e);
        });
      } else fold.push(x, h / 2, A0 + e, x, -h / 2, A0 + e);      // 일반 주름: 앞으로 나온 마루마다 한 줄
    }
    return { geo: geo, edge: edge, fold: fold, pin: pinL, hem: hemL, hemGeo: hemGeo };
  }

  function ribbon2(vw, h, n, A0, hem, dw, runs) {      // 양옆으로 걷힌 속지(19판 · 388번 · 419번) — 닫힐수록 가운데 맞물림(최대 1.8 cm씩 겹침) + 미세 Z 단차로 가운데 틈 차단
    var ov = 0.018 * (1 - clamp(Math.max(0, vw - 2 * dw) / 0.04, 0, 1)), dwE = dw + ov, zOff = ov > 1e-4 ? 0.0025 * (ov / 0.018) : 0;      // 419번: 마스터 캐리어 맞물림
    var runsL = runs, runsR = null;
    if (runs && runs.length === n + 1) {
      if (ov > 1e-4 && dw > 1e-4) {
        var rsc = dwE / dw; runsL = new Float64Array(n + 1);
        for (var rk = 0; rk <= n; rk++) runsL[rk] = runs[rk] * rsc;
        runsL[0] = 0; runsL[n] = dwE;
      }
      runsR = new Float64Array(n + 1);
      for (var rj = 0; rj <= n; rj++) runsR[rj] = dwE - runsL[n - rj];
    }
    var a = ribbon(dwE, h, n, A0, 'wave', 1, hem, true, runsL), b = (a.baked && bakedSheerR(dwE, h, n, hem, runsR)) || ribbon(dwE, h, n, A0, 'wave', -1, hem, true, runsL);      // #196 · 388 · 419번
    function shift(arr) { var o = arr.slice(), i; for (i = 0; i < o.length; i += 3) { o[i] += vw; o[i + 2] += zOff; } return o; }
    function join(g1, g2) {
      if (!g1 || !g2) return null;
      var p1 = g1.attributes.position.array, p2 = g2.attributes.position.array, n1 = p1.length / 3, n2 = p2.length / 3, P = new Float32Array(p1.length + p2.length), U = new Float32Array((n1 + n2) * 2), u1 = g1.attributes.uv.array, u2 = g2.attributes.uv.array, I = [], i, g = new THREE.BufferGeometry();
      P.set(p1); P.set(p2, p1.length); for (i = p1.length; i < P.length; i += 3) { P[i] += vw; P[i + 2] += zOff; }
      U.set(u1); U.set(u2, u1.length);
      for (i = 0; i < g1.index.count; i++) I.push(g1.index.getX(i));
      for (i = 0; i < g2.index.count; i++) I.push(g2.index.getX(i) + n1);
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I);
      if (g1.attributes.aFoldAO && g2.attributes.aFoldAO) { var a1 = g1.attributes.aFoldAO.array, a2 = g2.attributes.aFoldAO.array, AA = new Float32Array(a1.length + a2.length); AA.set(a1); AA.set(a2, a1.length); g.setAttribute('aFoldAO', new THREE.BufferAttribute(AA, 1)); }
      if (g1.attributes.color && g2.attributes.color) { var c1 = g1.attributes.color.array, c2 = g2.attributes.color.array, CC = new Float32Array(c1.length + c2.length); CC.set(c1); CC.set(c2, c1.length); g.setAttribute('color', new THREE.BufferAttribute(CC, g1.attributes.color.itemSize)); }
      g1.dispose(); g2.dispose(); return g;
    }
    return { geo: join(a.geo, b.geo), edge: ov > 0.001 ? [] : a.edge.concat(shift(b.edge)), fold: a.fold.concat(shift(b.fold)), pin: [], hem: a.hem.concat(shift(b.hem)), hemGeo: join(a.hemGeo, b.hemGeo), baked: !!a.baked };
  }
  function bandGeo(w, h, list, shade) {      // 403번: 10cm 물리 타일 UV (w/0.1, y/0.1)
    var P = [], U = [], I = [], Cc = [];
    list.forEach(function (q) { var n = P.length / 3, a = h / 2 - q[0], b = h / 2 - q[1]; P.push(-w / 2, b, 0, w / 2, b, 0, w / 2, a, 0, -w / 2, a, 0); U.push(0, (h - q[1]) / 0.10, w / 0.10, (h - q[1]) / 0.10, w / 0.10, (h - q[0]) / 0.10, 0, (h - q[0]) / 0.10); I.push(n, n + 1, n + 2, n, n + 2, n + 3); if (shade) Cc.push(shade, shade, shade, shade, shade, shade, shade, shade, shade, shade, shade, shade); });
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (shade) g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I); return g;
  }
  // 블라인드 한 장을 짓는다(18판) — 콤비: 앞뒤 두 겹(막힌 띠 · 비치는 띠가 번갈아). 뒤 겹이 반 칸 내려가면 비치는 띠가 막힌 띠에 가려 닫히고, 띠끼리 겹치면 창밖이 보인다
  // 우드 · 알루미늄: 살을 한 장씩 지어 긴 축으로 돌린다(닫힘 75° ↔ 열림 0°). 걷어 올리면 살이 밑단 막대 위에 차곡차곡 쌓인다. 롤: 민판
  // 그늘이 없는 방이라 살의 윗면 · 아랫면 · 테두리는 선과 아주 옅은 밝기 차이로만 읽힌다(닫힌 살은 고른 색 그대로). 넓이를 재는 면(b.id · b.zone)과 누르는 면(b.hit)은 늘 판 전체
  function quadPush(P, Cc, I, a, b, c, d, k) { var n = P.length / 3; P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]); Cc.push(k, k, k, k, k, k, k, k, k, k, k, k); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  function quadPush4(P, Cc, I, a, b, c, d, ka, kb, kc, kd) { var n = P.length / 3; P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]); Cc.push(ka, ka, ka, kb, kb, kb, kc, kc, kc, kd, kd, kd); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }      // 꼭짓점마다 밝기가 다른 네모
  // 살에 번지는 빛(19판, 11-25 사장님: 화이트 우드가 예쁜 까닭) — 조명 계산 없이 살 한 장의 폭을 따라 밝기만 달리 칠한다. 낮에만, 창 방향 세기만큼, 기울기에 따라(반쯤일 때 가장 넓게)
  function glowNow() { return QUICK ? (S.night ? 0 : sun().p * SUNK.k) : 1; }      // 263번
  function slatGlow(SL, t) {      // 살 윗면을 폭을 따라 나눈 띠 — [자리 0(방 쪽 끝) → 1(창 쪽 끝) 둘, 밝기 둘]. 닫힌 살의 한가운데는 늘 고른 색 그대로(1)
    var gl = glowNow(), G = SL.glow[0] * gl * (0.7 + 0.3 * Math.sin(Math.PI * t)), sh = SL.glow[1] * gl * (1 - 0.6 * t), m1 = 1 + G * 0.3 * t, m2 = 1 + G * (0.3 + 0.35 * t);
    if (gl < 0.01) return [[0, 1, 1, 1]];
    if (SL.soft) return [[0, 0.4, 1 - sh, m1], [0.4, 0.72, m1, m2], [0.72, 1, m2, 1 + G]];      // 우드 — 창 쪽 끝에서 부드럽게 번져 들어온다
    return [[0, 0.2, 1 - sh, 1 - sh], [0.2, 0.74, 1, 1], [0.74, 1, 1 + G, 1 + G]];      // 알루미늄 — 가늘고 또렷한 띠
  }
  function blindGeo(b, bb, L) {
    var kn = bkNow(), K = BK[kn], SL = SLAT[kn], vbw = Math.min(bb.w, L - 0.006), hx = vbw / 2, by = bb.h / 2, e = 0.001, t = clamp(SLV, 0, SLAT[kn] ? 2 : 1), sl = [], ed, y;      // 294번: 날개는 0 아래로 닫힘 → 1 수평 → 2 위로 닫힘
    var bg = new THREE.PlaneGeometry(vbw, bb.h); b.id.geometry.dispose(); b.id.geometry = b.hit.geometry = bg;
    b.m.position.set(bb.cx, bb.top - by, bb.zo); b.p.size(bb.w, bb.h, 11); b.ps.W = bb.w; b.ps.H = bb.h; b.ps.fit(); /* 375번: 뒤 겹의 무늬도 실제 크기로 */ b.band = !!K.band; b.m2.visible = b.m4.visible = b.band; b.ov.visible = b.band && !(QUICK && !QLT); b.sm.visible = !!(K.band || SL); b.sm.position.z = b.m4.position.z = 0;
    if (b.tp) b.tp.visible = false;
    if (K.band) {      // 콤비 — 앞 겹은 제자리, 뒤 겹이 sft만큼 아래로(닫힘 = 반 칸)
      var bd = bandNow(), b0 = bd[0], per = b0 + bd[1], sft = (1 - t) * per / 2, opq = [], thin = [], opq2 = [], thin2 = [], a0, a1;
      var ki = 0;
      for (y = 0; y < bb.h - 0.0005; y += per, ki++) { opq.push([y, Math.min(bb.h, y + b0), y, ki]); if (y + b0 < bb.h - 0.0005) thin.push([y + b0, Math.min(bb.h, y + per)]); }
      for (y = sft - per, ki = 0; y < bb.h - 0.0005; y += per, ki++) {
        a0 = Math.max(0, y); a1 = Math.min(bb.h, y + b0); if (a1 - a0 > 0.0005) opq2.push([a0, a1, y, ki]);
        a0 = Math.max(0, y + b0); a1 = Math.min(bb.h, y + per); if (a1 - a0 > 0.0005) thin2.push([a0, a1]);
      }
      setGeo(b.m, ltBandGeo(vbw, bb.h, opq, 0, b0, true)); setGeo(b.m2, bandGeo(vbw, bb.h, thin)); setGeo(b.sm, ltBandGeo(vbw, bb.h, opq2, BACKK, b0, false)); setGeo(b.m4, bandGeo(vbw, bb.h, thin2));
      b.m.geometry.computeVertexNormals(); b.m2.geometry.computeVertexNormals(); b.sm.geometry.computeVertexNormals(); b.m4.geometry.computeVertexNormals();
      var bp = bandPat(); if (bp) { var isTwo = bp.k === 'band2' || bp.k === 'jacq'; bandUv(b.m.geometry, opq, vbw, b0, false, isTwo); bandUv(b.sm.geometry, opq2, vbw, b0, true, isTwo); }
      b.sm.position.z = b.m4.position.z = QUICK ? -0.012 : -CGAP;
      b.shd = [by, per, b0, 0];
      var sq = sunPlan(), shf = QUICK || !SUN.ok ? 0 : CGAP * Math.tan(sq.el) / Math.max(0.3, Math.cos(sq.yaw)); if (shf > 0.0005) opq2 = opq2.map(function (r) { return [r[0] + shf, r[1] + shf]; });
      var ovl = []; opq.forEach(function (q) { opq2.forEach(function (r) { var y0 = Math.max(q[0], r[0]), y1 = Math.min(q[1], r[1]); if (y1 - y0 > 0.0005) ovl.push([y0, y1]); }); }); setGeo(b.ov, bandGeo(vbw, bb.h, ovl));
      opq.forEach(function (q) { [q[0], q[1]].forEach(function (yy) { if (yy > 0.001 && yy < bb.h - 0.001) sl.push(-hx, by - yy, e, hx, by - yy, e); }); });
      ed = [-hx, by, e, hx, by, e, hx, by, e, hx, -by, e, hx, -by, e, -hx, -by, e, -hx, -by, e, -hx, by, e, -hx, -by + 0.03, e, hx, -by + 0.03, e];
    } else if (SL) {      // 403번 · 415번: 우드 · 알루미늄 PBR 슬랫 + aSlatCoord + 슬랫별 UV + C자 곡면 + 헤링본 테이프 + 우드 라운드 모서리
      b.shd = null;
      var p = slatP(kn), hw2 = p * SL.w / 2, nt = Math.max(SL.th / 2, 0.00045), rail = SL.rail, room = Math.max(p, bb.full - rail), N = Math.max(1, Math.floor(room / p + 0.001)), rem = Math.max(0, room - N * p);
      b.nsl = N;
      var hang = clamp((bb.h - rail - N * SL.st - rem) / (p - SL.st), 0, N), m = Math.floor(hang + 0.001), stT = clamp(bb.h - rail - (N - m) * SL.st, 0, bb.h - rail);
      var ph = SLCLOSE * (1 - t), c = Math.cos(ph), s = Math.sin(ph), P = [], Uv = [], Scd = [], Cc = [], I = [], i, yc, o = 0.0008, zf = hw2 * c + nt * Math.abs(s) + 0.002, yT = by - stT, yB = -by;
      var tileM = kn === 'wood' ? 0.20 : 0.10, isPerf = kn === 'alu' && LAYER.blind && LAYER.blind.pat && LAYER.blind.pat.k === 'perf', slatW = hw2 * 2;
      var isRound = kn === 'wood' && !!C.wround, rdR = isRound ? Math.min(slatW * 0.30, hx * 0.45, slatW * 0.45) : 0;      // 415번: 우드 라운드 제작(50mm 기준 반지름 15mm, 폭의 30%)
      ed = [];
      b.shd = [by - rem, p, hw2, ph];
      var US, INS, ui;
      if (isRound && rdR > 0.0005) {      // 415번: 앞·뒤 네 귀퉁이 1/4 원호 6분할 + 가운데 평면 2분할(총 14띠)
        US = []; INS = [];
        var rFrac = rdR / slatW, rSeg = 6, ri, ang;
        for (ri = 0; ri <= rSeg; ri++) { ang = (Math.PI / 2) * ri / rSeg; US.push(rFrac * (1 - Math.cos(ang))); INS.push(rdR * (1 - Math.sin(ang))); }
        US.push(0.5); INS.push(0);
        for (ri = rSeg; ri >= 0; ri--) { ang = (Math.PI / 2) * ri / rSeg; US.push(1 - rFrac * (1 - Math.cos(ang))); INS.push(rdR * (1 - Math.sin(ang))); }
      } else {
        US = [0, 0.2, 0.4, 0.6, 0.8, 1]; INS = [0, 0, 0, 0, 0, 0];
      }
      function pushQ(ax, ay, az, bx0, by0, bz0, cx0, cy0, cz0, dx0, dy0, dz0, u0, u1, v0, v1, sa, sb, sc, sd, fSign) {
        var n0 = P.length / 3;
        P.push(ax, ay, az, bx0, by0, bz0, cx0, cy0, cz0, dx0, dy0, dz0);
        Uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        Scd.push(sa, fSign, sa, fSign, sb, fSign, sb, fSign);
        Cc.push(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1);
        I.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
      }
      for (i = 0; i < m; i++) {
        y = rem + (i + 0.5) * p; if (y + hw2 * Math.abs(s) > stT + 0.004) break; yc = by - y;
        var Fy = yc - hw2 * s, Fz = hw2 * c, By = yc + hw2 * s, Bz = -hw2 * c, ny = c * nt, nz = s * nt;
        var uOff = ((i * 0.371 + (i % 5) * 0.19) % 1.0) * 1.4, vOff = ((i * 0.618 + (i % 7) * 0.13) % 1.0) * 1.2;
        var uL = isPerf ? 0 : uOff, uR = isPerf ? vbw / 0.10 : vbw / tileM + uOff;
        for (ui = 0; ui < US.length - 1; ui++) {
          var uu0 = US[ui], uu1 = US[ui + 1], ins0 = INS[ui], ins1 = INS[ui + 1];
          var cb0 = !SL.soft ? (1 - (uu0 * 2 - 1) * (uu0 * 2 - 1)) * 0.0022 : 0, cb1 = !SL.soft ? (1 - (uu1 * 2 - 1) * (uu1 * 2 - 1)) * 0.0022 : 0;
          var ya = Fy + (By - Fy) * uu0 + cb0 * c, za = Fz + (Bz - Fz) * uu0 + cb0 * s, yb = Fy + (By - Fy) * uu1 + cb1 * c, zb = Fz + (Bz - Fz) * uu1 + cb1 * s;
          var xL0 = -hx + ins0, xR0 = hx - ins0, xL1 = -hx + ins1, xR1 = hx - ins1;
          var vv0 = isPerf ? 1 - uu0 : uu0 * slatW / tileM + vOff, vv1 = isPerf ? 1 - uu1 : uu1 * slatW / tileM + vOff;
          var uLa = isPerf ? uL : uOff + ins0 / tileM, uRa = isPerf ? uR : uOff + (vbw - ins0) / tileM;
          var uLb = isPerf ? uL : uOff + ins1 / tileM, uRb = isPerf ? uR : uOff + (vbw - ins1) / tileM;
          var nT = P.length / 3;
          P.push(xL0, ya + ny, za + nz, xR0, ya + ny, za + nz, xR1, yb + ny, zb + nz, xL1, yb + ny, zb + nz);
          Uv.push(uLa, vv0, uRa, vv0, uRb, vv1, uLb, vv1);
          Scd.push(1 - uu0, 1, 1 - uu0, 1, 1 - uu1, 1, 1 - uu1, 1);
          Cc.push(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1); I.push(nT, nT + 1, nT + 2, nT, nT + 2, nT + 3);
          var nB = P.length / 3;
          P.push(xL0, ya - ny, za - nz, xL1, yb - ny, zb - nz, xR1, yb - ny, zb - nz, xR0, ya - ny, za - nz);
          Uv.push(uLa, vv0, uLb, vv1, uRb, vv1, uRa, vv0);
          Scd.push(1 - uu0, -1, 1 - uu1, -1, 1 - uu1, -1, 1 - uu0, -1);
          Cc.push(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1); I.push(nB, nB + 1, nB + 2, nB, nB + 2, nB + 3);
          if (kn === 'wood') {      // 415번: 우드 좌·우 옆 두께 면(직각 · 라운드 곡면 모두 닫힘)
            pushQ(xL0, ya - ny, za - nz, xL0, ya + ny, za + nz, xL1, yb + ny, zb + nz, xL1, yb - ny, zb - nz, 0, 0.02, vv0, vv1, 1 - uu0, 1 - uu1, 0, 0, 0);
            pushQ(xR0, ya + ny, za + nz, xR0, ya - ny, za - nz, xR1, yb - ny, zb - nz, xR1, yb + ny, zb + nz, 0, 0.02, vv0, vv1, 1 - uu0, 1 - uu1, 0, 0, 0);
          }
        }
        if (!isPerf) {
          var fxL = -hx + rdR, fxR = hx - rdR, fuL = uOff + rdR / tileM, fuR = uOff + (vbw - rdR) / tileM;
          pushQ(fxL, Fy - ny, Fz - nz, fxR, Fy - ny, Fz - nz, fxR, Fy + ny, Fz + nz, fxL, Fy + ny, Fz + nz, fuL, fuR, vOff, vOff + 0.02, 1, 1, 0, 0, 0);
          pushQ(fxL, By + ny, Bz + nz, fxR, By + ny, Bz + nz, fxR, By - ny, Bz - nz, fxL, By - ny, Bz - nz, fuL, fuR, vOff, vOff + 0.02, 0, 0, 0, 0, 0);
        }
        var fy = Fy + ny - s * o, fz = Fz + nz + c * o, ky = By + ny + s * o, kz = Bz + nz - c * o;
        if (isRound && rdR > 0.0005) {
          sl.push(-hx + rdR, fy, fz, hx - rdR, fy, fz); if (SL.back) sl.push(-hx + rdR, ky, kz, hx - rdR, ky, kz);
          if (SL.ends) {
            for (ui = 0; ui < US.length - 1; ui++) {
              var eu0 = US[ui], eu1 = US[ui + 1], ei0 = INS[ui], ei1 = INS[ui + 1];
              var eya = fy + (ky - fy) * eu0, eza = fz + (kz - fz) * eu0, eyb = fy + (ky - fy) * eu1, ezb = fz + (kz - fz) * eu1;
              sl.push(-hx + ei0 - o, eya, eza, -hx + ei1 - o, eyb, ezb, hx - ei0 + o, eya, eza, hx - ei1 + o, eyb, ezb);
            }
          }
        } else {
          sl.push(-hx, fy, fz, hx, fy, fz); if (SL.back) sl.push(-hx, ky, kz, hx, ky, kz);
          if (SL.ends) sl.push(-hx - o, fy, fz, -hx - o, ky, kz, hx + o, fy, fz, hx + o, ky, kz);
        }
      }
      var yU0 = 0, yU1 = vbw / tileM, yV0 = 0, yV1 = Math.max(0.03, yT - yB) / tileM;
      pushQ(-hx, yB, hw2, hx, yB, hw2, hx, yT, hw2, -hx, yT, hw2, yU0, yU1, yV0, yV1, 0.5, 0.5, 0, 0, 1);
      pushQ(-hx, yT, hw2, hx, yT, hw2, hx, yT, -hw2, -hx, yT, -hw2, yU0, yU1, 0, slatW / tileM, 0.5, 0.5, 0, 0, 1);
      pushQ(-hx, yB, -hw2, hx, yB, -hw2, hx, yB, hw2, -hx, yB, hw2, yU0, yU1, 0, slatW / tileM, 0.5, 0.5, 0, 0, -1);
      if (kn === 'wood') {      // 415번: 하단 막대 좌·우 옆면 막기
        pushQ(-hx, yB, -hw2, -hx, yB, hw2, -hx, yT, hw2, -hx, yT, -hw2, 0, slatW / tileM, yV0, yV1, 0.5, 0.5, 0, 0, 0);
        pushQ(hx, yB, hw2, hx, yB, -hw2, hx, yT, -hw2, hx, yT, hw2, 0, slatW / tileM, yV0, yV1, 0.5, 0.5, 0, 0, 0);
      }
      ed.push(-hx, yT, hw2 + e, hx, yT, hw2 + e, hx, yT, hw2 + e, hx, yB, hw2 + e, hx, yB, hw2 + e, -hx, yB, hw2 + e, -hx, yB, hw2 + e, -hx, yT, hw2 + e, -hx, yT, hw2, -hx, yT, -hw2, hx, yT, hw2, hx, yT, -hw2, -hx, yT, -hw2, hx, yT, -hw2);
      if (yT - yB > rail + 0.003) { ed.push(-hx, yB + rail, hw2 + e, hx, yB + rail, hw2 + e); for (y = yB + rail + Math.max(SL.st, 0.012); y < yT - 0.004; y += Math.max(SL.st, 0.012)) sl.push(-hx, y, hw2 + e, hx, y, hw2 + e); }
      var nn = Math.max(2, Math.ceil((vbw - 0.3) / 1.0) + 1), tx0 = -(hx - Math.min(0.15, vbw * 0.18)), ti, tx, ta, tb;
      var tpP = [], tpU = [], tpI = [];
      if (yT < by - 0.002) for (ti = 0; ti < nn; ti++) {
        tx = tx0 - 2 * tx0 * ti / (nn - 1);
        if (K.tape && C.tape && b.tp) {
          var tapeW = C.slat35 ? 0.025 : K.tape;      // 415번: 35mm 슬랫은 25mm 테이프, 50mm는 38mm 테이프
          ta = tx - tapeW / 2; tb = tx + tapeW / 2;
          var tpn = tpP.length / 3, thR = Math.max(0.1, by - yT) / 0.045;
          tpP.push(ta, yT, zf, tb, yT, zf, tb, by, zf, ta, by, zf, ta, yT, -zf, tb, yT, -zf, tb, by, -zf, ta, by, -zf);
          tpU.push(0, 0, 1, 0, 1, thR, 0, thR, 0, 0, 1, 0, 1, thR, 0, thR);
          tpI.push(tpn, tpn + 1, tpn + 2, tpn, tpn + 2, tpn + 3, tpn + 4, tpn + 5, tpn + 6, tpn + 4, tpn + 6, tpn + 7);
          ed.push(ta, by, zf + e, ta, yT, zf + e, tb, by, zf + e, tb, yT, zf + e);
        } else { sl.push(tx, by, zf, tx, yT, zf); if (SL.back) sl.push(tx, by, -zf, tx, yT, -zf); }
      }
      if (b.tp && tpI.length) {
        var tpg = new THREE.BufferGeometry(); tpg.setAttribute('position', new THREE.Float32BufferAttribute(tpP, 3)); tpg.setAttribute('uv', new THREE.Float32BufferAttribute(tpU, 2)); tpg.setIndex(tpI); tpg.computeVertexNormals();
        var ttx = PBR_OPT.getTapeTex(); b.tpMat.map = ttx.map; b.tpMat.normalMap = ttx.normalMap; b.tpMat.normalScale.set(0.55, 0.55);
        var bxCol = LAYER.blind && LAYER.blind.hex ? new THREE.Color(LAYER.blind.hex).lerp(new THREE.Color('#efeae0'), 0.45) : new THREE.Color('#f0ebe1'); b.tpMat.color.copy(bxCol); b.tpMat.needsUpdate = true;
        setGeo(b.tp, tpg); b.tp.visible = true;
      }
      var sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); sg.setAttribute('aSlatCoord', new THREE.Float32BufferAttribute(Scd, 2)); sg.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); sg.setIndex(I); sg.computeVertexNormals();
      setGeo(b.sm, sg); setGeo(b.m, new THREE.BufferGeometry()); setGeo(b.m2, new THREE.BufferGeometry()); setGeo(b.m4, new THREE.BufferGeometry());
    } else {      // 롤 — 민판 + 10cm 물리 타일 UV
      var rg = new THREE.PlaneGeometry(vbw, bb.h), rUv2 = rg.attributes.uv; for (i = 0; i < rUv2.count; i++) rUv2.setXY(i, rUv2.getX(i) * vbw / 0.10, rUv2.getY(i) * bb.h / 0.10);
      setGeo(b.m, rg); setGeo(b.m2, new THREE.BufferGeometry()); setGeo(b.m4, new THREE.BufferGeometry()); setGeo(b.sm, new THREE.BufferGeometry());
      ed = [-hx, by, e, hx, by, e, hx, by, e, hx, -by, e, hx, -by, e, -hx, -by, e, -hx, -by, e, -hx, by, e, -hx, -by + 0.03, e, hx, -by + 0.03, e];
    }
    b.f.material = K.strong ? hemMat : foldMat;
    setLines(b.f, sl); setLines(b.e, ed);
    var casW = Math.min(bb.w + 0.02, L - 0.006);      // 412번: 둥근 상단 카세트 + 입체 하단 바 + 조절 줄
    setGeo(b.cas, mkCassetteGeo(casW, bb.ch, bb.cd, !SL)); b.cas.position.set(bb.cx, bb.top + bb.ch / 2, bb.zo);
    var curHexB = LAYER.blind && LAYER.blind.hex; if (K.own && curHexB) { if (!b.pc) b.pc = new Paint(false); b.pc.set(curHexB, false); b.pc.mat.roughness = kn === 'wood' ? 0.48 : 0.30; b.pc.mat.metalness = kn === 'alu' ? 0.55 : 0.0; b.cas.material = b.pc.mat; } else { b.cas.material = railMat; }      // 403번
    if (b.botBar) {
      b.botBar.visible = !SL && bb.h > 0.04;
      if (b.botBar.visible) { setGeo(b.botBar, mkBotBarGeo(vbw + 0.004)); b.botBar.position.set(0, -by + 0.011, K.band ? -CGAP * 0.5 : 0); b.botBar.material = b.cas.material; }
    }
    if (b.cord) {
      b.cord.visible = bb.full > 0.35;
      if (b.cord.visible) { setGeo(b.cord, mkCordGeo(bb.full * 0.68)); b.cord.position.set(hx + 0.006, by, Math.min(bb.cd * 0.25, 0.014)); }
    }
    setGeo(b.zone, new THREE.PlaneGeometry(vbw, bb.full)); b.zone.position.set(bb.cx, bb.top - bb.full / 2, bb.zo);
  }
  function hemGo() {      // 시접 ↔ 리드밴드 — 박은 선이 아랫단으로 내려가며 사라지고, 아랫단에서 올라온다. 겉지 · 속지가 저마다(19판)
    var a = HEMV, to = C.lead ? 0 : 1, a2 = DHEMV, to2 = C.dlead ? 0 : 1, id = ++HEMID;
    if (CALM || (Math.abs(a - to) < 0.001 && Math.abs(a2 - to2) < 0.001)) { HEMV = to; DHEMV = to2; layout(); return; }
    tween(450, function (k) { if (id !== HEMID) return; HEMV = a + (to - a) * k; DHEMV = a2 + (to2 - a2) * k; layout(); });
  }
  function blindsGeo() { SUN.dirty = true; WINS.forEach(function (w, j) { var b = POOL['b' + j]; if (b && b.live) blindGeo(b, BB(j), wlen(w.wall)); }); ltAll(); invalidate(); }
  function slitGo() {      // 닫힘 ↔ 열림 — 뚝 바뀌지 않고 살이 돌아가고 띠가 밀려 간다(방의 다른 움직임과 같은 결)
    var a = SLV, to = C.slit, id = ++SLID; ltPaint();      // 297번: 빛 조절 줄의 막대도 같은 자리로
    if (CALM || Math.abs(a - to) < 0.001) { SLV = to; blindsGeo(); return; }
    tween(slitKind() === 'slat' ? 700 : 900, function (k) { if (id !== SLID) return; SLV = a + (to - a) * k; blindsGeo(); paintRoom(false); });
  }
  // 벽 한 장 — 창 자리를 비우고 짓는다. 칸으로 나눠 창이 아닌 칸만 채우므로 창이 바닥에 닿거나 서로 겹쳐도 된다
  function wallGeo(len, ext, H, T, holes) {
    function grid(x0, x1) {
      var xs = [x0, x1], ys = [0, H];
      function uq(a) { a.sort(function (p, q) { return p - q; }); return a.filter(function (v, i) { return !i || v - a[i - 1] > 0.0005; }); }
      holes.forEach(function (h) { xs.push(clamp(h[0], x0, x1), clamp(h[1], x0, x1)); ys.push(clamp(h[2], 0, H), clamp(h[3], 0, H)); });
      xs = uq(xs); ys = uq(ys);
      return { xs: xs, ys: ys, hole: function (i, j) {
        if (i < 0 || j < 0 || i >= xs.length - 1 || j >= ys.length - 1) return false;
        var cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
        return holes.some(function (h) { return cx > h[0] && cx < h[1] && cy > h[2] && cy < h[3]; });
      } };
    }
    function quad(P, I, a, b, c, d) { var n = P.length / 3; P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    function geo(P, I, U) { var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (U) g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }      // 403번: PBR 벽 조명을 위한 법선 계산
    var F = grid(-len / 2, len / 2), B = grid(-ext / 2, ext / 2), fp = [], fi = [], fu = [], bp = [], bi = [], ln = [], e = 0.002, i, j, a, b, c, d, h4, n4;
    for (i = 0; i < F.xs.length - 1; i++) for (j = 0; j < F.ys.length - 1; j++) {      // 벽 겉(색이 칠해지는 면)
      if (F.hole(i, j)) continue;
      a = F.xs[i]; b = F.xs[i + 1]; c = F.ys[j]; d = F.ys[j + 1];
      quad(fp, fi, [a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0]);
      fu.push(a / len + 0.5, c / H, b / len + 0.5, c / H, b / len + 0.5, d / H, a / len + 0.5, d / H);
    }
    var x0 = -ext / 2, x1 = ext / 2, nx = B.xs.length - 1, ny = B.ys.length - 1;
    for (i = 0; i < nx; i++) for (j = 0; j < ny; j++) {      // 벽 몸
      if (B.hole(i, j)) continue;
      a = B.xs[i]; b = B.xs[i + 1]; c = B.ys[j]; d = B.ys[j + 1];
      quad(bp, bi, [a, c, 0], [b, c, 0], [b, d, 0], [a, d, 0]); quad(bp, bi, [a, c, -T], [b, c, -T], [b, d, -T], [a, d, -T]);
      if (B.hole(i - 1, j)) quad(bp, bi, [a, c, 0], [a, d, 0], [a, d, -T], [a, c, -T]);      // 창 옆 · 위 · 아래로 드러나는 벽 두께
      if (B.hole(i + 1, j)) quad(bp, bi, [b, c, 0], [b, d, 0], [b, d, -T], [b, c, -T]);
      if (B.hole(i, j - 1)) quad(bp, bi, [a, c, 0], [b, c, 0], [b, c, -T], [a, c, -T]);
      if (B.hole(i, j + 1)) quad(bp, bi, [a, d, 0], [b, d, 0], [b, d, -T], [a, d, -T]);
    }
    quad(bp, bi, [x0, H, 0], [x1, H, 0], [x1, H, -T], [x0, H, -T]); quad(bp, bi, [x0, 0, 0], [x0, H, 0], [x0, H, -T], [x0, 0, -T]); quad(bp, bi, [x1, 0, 0], [x1, H, 0], [x1, H, -T], [x1, 0, -T]);
    // 선: 벽 상자의 모서리 + 창 자리의 테두리(앞 · 뒤)와 귀마다 두께 선
    [0, -T].forEach(function (z) { ln.push(x0, 0, z, x1, 0, z, x1, 0, z, x1, H, z, x1, H, z, x0, H, z, x0, H, z, x0, 0, z); });
    [[x0, 0], [x1, 0], [x1, H], [x0, H]].forEach(function (p) { ln.push(p[0], p[1], 0, p[0], p[1], -T); });
    for (i = 0; i < nx; i++) for (j = -1; j < ny; j++) {
      if (j >= 0 && i < nx - 1 && B.hole(i, j) !== B.hole(i + 1, j)) [e, -T].forEach(function (z) { ln.push(B.xs[i + 1], B.ys[j], z, B.xs[i + 1], B.ys[j + 1], z); });
      if (j < ny - 1 && B.hole(i, j) !== B.hole(i, j + 1)) [e, -T].forEach(function (z) { ln.push(B.xs[i], B.ys[j + 1], z, B.xs[i + 1], B.ys[j + 1], z); });
    }
    for (i = 1; i < nx; i++) for (j = 0; j < ny; j++) {
      h4 = [B.hole(i - 1, j - 1), B.hole(i, j - 1), B.hole(i - 1, j), B.hole(i, j)]; n4 = h4.filter(Boolean).length;
      if (n4 === 1 || n4 === 3 || (n4 === 2 && h4[0] === h4[3])) ln.push(B.xs[i], B.ys[j], e, B.xs[i], B.ys[j], -T);
    }
    return { body: geo(bp, bi), face: geo(fp, fi, fu), lines: ln };
  }
  // 샷시 — 사장님이 주신 사진(거실 분합문 · 방 창 · 베란다 창)을 따라 짓는다.
  // 틀은 벽 두께를 채우고 벽보다 조금 나오며 아래쪽(레일)이 더 두껍다. 창짝은 앞뒤 두 줄에 엇갈려 서고 유리는 맨 뒤에 있다.
  // 2짝: 반반, 손잡이는 양 바깥 선대(창틀에 잠기는 쪽) / 3짝: 가운데 넓은 고정창 + 양옆 작은 문(거실 분합문의 흔한 꼴 — 4 m면 1 · 2 · 1 m, 드나드는 문은 양옆) / 4짝: 양 끝 고정 + 가운데 두 짝이 만나 잠김(손잡이는 가운데)
  // 바닥까지 오는 창(문 꼴)은 아래 틀이 낮고 손잡이가 허리 높이에 짙은 색으로, 턱이 있는 창은 가운데 높이에 은색으로
  function ringGeo(w, h, sl, st, sb, depth) {      // 옆 · 위 · 아래 두께가 다른 네모 테
    var sh = new THREE.Shape(), ho = new THREE.Path();
    sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, h); sh.lineTo(-w / 2, h); sh.lineTo(-w / 2, 0);
    ho.moveTo(-w / 2 + sl, sb); ho.lineTo(-w / 2 + sl, h - st); ho.lineTo(w / 2 - sl, h - st); ho.lineTo(w / 2 - sl, sb); ho.lineTo(-w / 2 + sl, sb);
    sh.holes.push(ho);
    return new THREE.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false, curveSegments: 1 });
  }
  function sashN(w) { var iw = w.w - 0.11; return w.n || (iw < 0.5 ? 1 : iw <= 2.3 ? 2 : 3); }      // 창짝 수 — 사장님이 고른 값(폰 실측 · 창을 다시 누르기)이 먼저, 없으면 폭을 보고 (결정 #386)
  function sash(o, w, h, sill, T, zG, n) {      // o.g의 원점은 창 아래 가운데(벽 면)
    var g = o.g, door = sill < 0.3, k = clamp(Math.min(w, h) / 0.4, 0.5, 1), f = 0.055 * k, fb = (door ? 0.04 : 0.075) * k, s = 0.06, sb = 0.07, iw = w - 2 * f, ih = h - f - fb, zA = -0.03, zB = -0.068, pd = 0.032, tk = [], ps, pw, pc;
    while (g.children.length) { var c0 = g.children[0]; g.remove(c0); c0.traverse(function (x) { if (x.geometry) x.geometry.dispose(); }); }
    function add(ge, x, y, z, mat) { var m = new THREE.Mesh(ge, mat || sashMat); m.castShadow = true; m.receiveShadow = true; m.position.set(x, y, z); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(ge, 30), mat ? lineMat : sashLineMat)); g.add(m); }
    if (ih > 0.02 && iw > 0.02) add(ringGeo(w, h, f, f, fb, T + 0.002), 0, 0, -(T - 0.01));      // 틀 — 벽 두께를 채우고 벽보다 1 cm 남짓 나온다
    if (!door && w > 0.15) add(new THREE.BoxGeometry(w + 0.03, 0.024, T + 0.028), 0, -0.012, -(T - 0.024) / 2, sillMat);      // 408번: 일반 창 하단 슬림 창대석(벽 안쪽 2.2cm 돌출)
    if (ih < 0.06 || iw < 0.06) { setLines(o.t, []); return; }
    if (iw > 0.12 && ih > 0.12) {      // 408번: 이중창 상·하부 레일 단차(2줄 트랙)
      [zA - pd * 0.5, zB - pd * 0.5].forEach(function (zr) {
        add(new THREE.BoxGeometry(iw, 0.012, 0.014), 0, fb + 0.006, zr);
        add(new THREE.BoxGeometry(iw, 0.010, 0.014), 0, h - f - 0.005, zr);
      });
    }
    if (iw < n * 0.16) n = Math.max(1, Math.floor(iw / 0.16));      // 너무 좁으면 짝 수를 줄인다
    s = clamp(Math.min(iw / n, ih) * 0.3, 0.022, 0.06); sb = s * 1.15;      // 작은 창(주방 · 욕실)도 틀과 선대는 굵은 그대로이고 유리가 작아진다(사진) — 유리가 남지 않을 만큼 작을 때만 가늘어진다
    // 창짝: [가운데 x, 폭, 앞면 z, 손잡이 쪽(-1 왼 선대 · 1 오른 선대 · 0 없음)]
    if (n === 1) ps = [[0, iw, zA, 0]];
    else if (n === 2) { pw = (iw + s) / 2; ps = [[-iw / 2 + pw / 2, pw, zB, -1], [iw / 2 - pw / 2, pw, zA, 1]]; }
    else if (n === 3) { pc = iw / 2 + s; pw = iw / 4 + s / 2; ps = [[-iw / 2 + pw / 2, pw, zB, -1], [0, pc, zA, 0], [iw / 2 - pw / 2, pw, zB, 1]]; }
    else { pw = (iw + 2 * s) / 4; ps = [[-iw / 2 + pw / 2, pw, zB, 0], [-pw / 2, pw, zA, 1], [pw / 2, pw, zA, -1], [iw / 2 - pw / 2, pw, zB, 0]]; }
    var hy = door ? 1.0 - sill : fb + ih / 2, hl = door ? 0.2 : Math.min(0.14, ih * 0.3), hok = hy > fb + sb + hl / 2 + 0.02 && hy < h - f - s - hl / 2 - 0.02;
    ps.forEach(function (p) {
      add(ringGeo(p[1], ih, s, s, sb, pd), p[0], fb, p[2] - pd);
      if (p[3] && hok) {      // 408번: 2단 입체 샷시 손잡이(받침판 + 핸들 바)
        var gx = p[0] + p[3] * (p[1] / 2 - s / 2), gm = door ? gripDark : gripMat, gw0 = Math.min(0.022, s * 0.5);
        add(new THREE.BoxGeometry(gw0 * 1.15, hl + 0.03, 0.008), gx, hy, p[2] + 0.004, gm);
        add(new THREE.BoxGeometry(gw0 * 0.72, hl, 0.016), gx, hy, p[2] + 0.020, gm);
      }
    });
    setLines(o.t, tk);
  }

  function moldUpdate() {      // 408번(결정 #670): 천장·커튼박스 슬림 평몰딩(3.5cm × 1.2cm) — 벽 상단 + 커튼박스 앞 테두리 + 우물천장 연동
    var W = R.W, D = R.D, H = R.H, mh = 0.035, mt = 0.012, on = moldOnNow();
    var bds = [0, 1, 2, 3].map(function (i) { var b = bx(i); return b.k > 0.001 ? b.d : 0; });
    var bsegs = [0, 1, 2, 3].map(function (i) {
      var len = wlen(i), bo = bds[i] > 0;
      if (!bo) return { bo: false, a: 0, b: 0, atA: false, atB: false };
      var sg = boxSeg(i);
      return { bo: true, a: sg.a, b: sg.b, atA: sg.a <= -len / 2 + 0.001, atB: sg.b >= len / 2 - 0.001 };
    });
    var cw = W - bds[1] - bds[3], cd = D - bds[0] - bds[2], mn = Math.min(cw, cd), bw = clamp(mn * 0.16, 0.46, 0.80);
    var wellOn = lmCf() === 3 && (cw - 2 * bw > 0.90) && (cd - 2 * bw > 0.90);
    var ceilY = wellOn ? (H - LMDROP) : H;
    WALLS.forEach(function (w, i) {
      var len = wlen(i), bs = bsegs[i], prev = bsegs[(i + 3) % 4], next = bsegs[(i + 1) % 4];
      var nbL = prev.bo && prev.atB ? bds[(i + 3) % 4] : 0;      // 왼쪽 옆 벽 커튼박스가 모서리까지 닿은 깊이
      var nbR = next.bo && next.atA ? bds[(i + 1) % 4] : 0;      // 오른쪽 옆 벽 커튼박스가 모서리까지 닿은 깊이
      var parts = [];
      if (on) {
        if (!bs.bo) {
          var x0 = -len / 2 + nbL, x1 = len / 2 - nbR;
          if (x1 - x0 > 0.02) parts.push([x1 - x0, mh, mt, (x0 + x1) / 2, ceilY - mh / 2, mt / 2 + 0.001]);
        } else {
          var bd = bds[i], dP = bs.atA ? nbL : 0, dN = bs.atB ? nbR : 0;
          var fx0 = bs.a + dP - (bs.atA ? 0 : mt), fx1 = bs.b - dN + (bs.atB ? 0 : mt);
          if (fx1 - fx0 > 0.02) parts.push([fx1 - fx0, mt, mh, (fx0 + fx1) / 2, ceilY - mt / 2, bd + mh / 2]);      // 커튼박스 앞 천장 테두리 평몰딩
          if (!bs.atA) {
            var lx0 = -len / 2 + nbL, lx1 = bs.a;
            if (lx1 - lx0 > 0.02) parts.push([lx1 - lx0, mh, mt, (lx0 + lx1) / 2, ceilY - mh / 2, mt / 2 + 0.001]);
            parts.push([mt, mt, bd + mh, bs.a - mt / 2, ceilY - mt / 2, (bd + mh) / 2]);      // 부분 커튼박스 왼쪽 옆면 연결
          }
          if (!bs.atB) {
            var rx0 = bs.b, rx1 = len / 2 - nbR;
            if (rx1 - rx0 > 0.02) parts.push([rx1 - rx0, mh, mt, (rx0 + rx1) / 2, ceilY - mh / 2, mt / 2 + 0.001]);
            parts.push([mt, mt, bd + mh, bs.b + mt / 2, ceilY - mt / 2, (bd + mh) / 2]);      // 부분 커튼박스 오른쪽 옆면 연결
          }
        }
      }
      while (w.mold.length < parts.length) {
        var mm = mesh(moldMat); mm.castShadow = false; mm.receiveShadow = true;
        w.mold.push(mm); w.vis.add(mm);
      }
      w.mold.forEach(function (m, j) {
        var p = parts[j]; m.visible = !!p; if (!p) return;
        setGeo(m, new THREE.BoxGeometry(p[0], p[1], p[2]));
        m.position.set(p[3], p[4], p[5]);
      });
    });
  }

  function layout() {
    SUN.dirty = true;      // 360번
    var W = R.W, D = R.D, H = R.H, T = R.T, key;
    WINS.forEach(function (w) {      // 창은 제 벽 안에 든다
      var L = wlen(w.wall);
      w.w = Math.min(w.w, L - 0.3); w.top = Math.min(w.top, H - 0.03); w.sill = Math.max(0, Math.min(w.sill, w.top - WMIN));
      w.x = clamp(w.x, -(L - w.w) / 2 + 0.02, (L - w.w) / 2 - 0.02);
    });
    if (S.wsel >= WINS.length) S.wsel = 0;
    setGeo(slab, new THREE.BoxGeometry(W + 2 * T, 0.06, D + 2 * T)); slab.position.y = -0.031; setEdges(slabE, slab.geometry);
    setGeo(roofSh, new THREE.BoxGeometry(W + 2 * T, 0.06, D + 2 * T)); roofSh.position.set(0, H + 0.031, 0);      // 405번: 닫힌 천장·커튼박스 상부 그림자 차단판
    var fg = new THREE.PlaneGeometry(W, D); setGeo(floorM, fg); floorId.geometry = fg; setEdges(floorE, fg); floorE.position.z = 0.001; floorP.size(W, D);
    var fAw = Math.min(0.28, W * 0.14, D * 0.14);      // 412번: 바닥 4면 벽 경계 구석 그림자
    setGeo(floorAO, mkAOQuads([
      [-W / 2, D / 2, 0, W / 2, D / 2, 0, W / 2, D / 2 - fAw, 0, -W / 2, D / 2 - fAw, 0],
      [W / 2, -D / 2, 0, -W / 2, -D / 2, 0, -W / 2, -D / 2 + fAw, 0, W / 2, -D / 2 + fAw, 0],
      [-W / 2, -D / 2, 0, -W / 2, D / 2, 0, -W / 2 + fAw, D / 2, 0, -W / 2 + fAw, -D / 2, 0],
      [W / 2, D / 2, 0, W / 2, -D / 2, 0, W / 2 - fAw, -D / 2, 0, W / 2 - fAw, D / 2, 0]
    ]));
    var bds = [0, 1, 2, 3].map(function (i) { var b = bx(i); return b.k > 0.001 ? b.d : 0; });      // 커튼박스가 있는 벽 앞에서는 천장이 끊긴다
    var cw = W - bds[1] - bds[3], cd = D - bds[0] - bds[2], cg = new THREE.PlaneGeometry(cw, cd); setGeo(ceil, cg); ceilId.geometry = cg; setEdges(ceilE, cg); ceilE.position.z = 0.001;
    var cAw = Math.min(0.26, cw * 0.14, cd * 0.14);      // 412번: 천장 4면 모서리 구석 그림자
    setGeo(ceilAO, mkAOQuads([
      [-cw / 2, cd / 2, 0, cw / 2, cd / 2, 0, cw / 2, cd / 2 - cAw, 0, -cw / 2, cd / 2 - cAw, 0],
      [cw / 2, -cd / 2, 0, -cw / 2, -cd / 2, 0, -cw / 2, -cd / 2 + cAw, 0, cw / 2, -cd / 2 + cAw, 0],
      [-cw / 2, -cd / 2, 0, -cw / 2, cd / 2, 0, -cw / 2 + cAw, cd / 2, 0, -cw / 2 + cAw, -cd / 2, 0],
      [cw / 2, cd / 2, 0, cw / 2, -cd / 2, 0, cw / 2 - cAw, -cd / 2, 0, cw / 2 - cAw, cd / 2, 0]
    ]));
    ceil.position.set((bds[3] - bds[1]) / 2, H, (bds[0] - bds[2]) / 2); ceilId.position.copy(ceil.position); ceilP.size(cw, cd);
    var defs = [[0, 0, 1, 0, -D / 2, W, 0], [-1, 0, 0, W / 2, 0, D, -Math.PI / 2], [0, 0, -1, 0, D / 2, W, Math.PI], [1, 0, 0, -W / 2, 0, D, Math.PI / 2]];
    var kh = 0.08, kt = 0.012;
    WALLS.forEach(function (w, i) {
      var d = defs[i], len = d[5], ext = i % 2 === 0 ? len + 2 * T : len;
      w.n.set(d[0], d[1], d[2]); w.pos.set(d[3], 0, d[4]);
      w.vis.position.copy(w.pos); w.vis.rotation.y = d[6];
      WG[i].position.copy(w.pos); WG[i].rotation.y = d[6];
      var holes = GLS.k > 0.001 ? WINS.filter(function (o) { return o.wall === i; }).map(function (o) { return [o.x - o.w / 2, o.x + o.w / 2, o.sill, o.sill + (o.top - o.sill) * GLS.k]; }) : [];      // 창 자리는 벽을 뚫는다
      var wg = wallGeo(len, ext, H, T, holes);
      setGeo(w.body, wg.body); setLines(w.bodyE, wg.lines);
      w.shBody.geometry = w.body.geometry; w.shBody.position.copy(w.pos); w.shBody.rotation.y = d[6];      // 405번: 창 구멍이 뚫린 벽 몸통을 그림자 전용으로도 공유
      setGeo(w.face, wg.face); w.face.position.set(0, 0, 0.001); w.p.size(len, H);
      setLines(w.faceE, [-len / 2, 0, 0, len / 2, 0, 0, len / 2, 0, 0, len / 2, H, 0, len / 2, H, 0, -len / 2, H, 0, -len / 2, H, 0, -len / 2, 0, 0]); w.faceE.position.z = 0.001;
      setGeo(w.id, new THREE.PlaneGeometry(len, H)); w.id.position.set(d[3], H / 2, d[4]); w.id.rotation.y = d[6];
      // 걸레받이 — 바닥까지 오는 창 앞에서 끊긴다
      var cuts = WINS.filter(function (o) { return o.wall === i && o.sill < kh; }).map(function (o) { return [o.x - o.w / 2, o.x + o.w / 2]; }).sort(function (a, b) { return a[0] - b[0]; });
      var segs = [], at = -len / 2;
      cuts.forEach(function (c) { if (c[0] - at > 0.02) segs.push([at, c[0]]); at = Math.max(at, c[1]); });
      if (len / 2 - at > 0.02) segs.push([at, len / 2]);
      while (w.base.length < segs.length) { var bm = mesh(modelMat), be = lines(); bm.add(be); w.base.push(bm); w.baseE.push(be); w.vis.add(bm); }
      w.base.forEach(function (b, j) {
        var sg = segs[j]; b.visible = !!sg; if (!sg) return;
        setGeo(b, new THREE.BoxGeometry(sg[1] - sg[0], kh, kt)); b.position.set((sg[0] + sg[1]) / 2, kh / 2, kt / 2 + 0.001); setEdges(w.baseE[j], b.geometry);
      });
      // 커튼박스 — 옆 벽에도 박스가 있으면 턱이 그 앞에서 끊기고(ㄱ자로 이어진다), 없으면 박스 끝을 막는다
      var bq = bx(i), bo = bq.k > 0.001, bh = bq.h * bq.k, bd = bq.d, q = w.bx, sgm = boxSeg(i), ba = sgm.a, bb2 = sgm.b, atA = ba <= -len / 2 + 0.001, atB = bb2 >= len / 2 - 0.001, bl2 = bb2 - ba, bm2 = (ba + bb2) / 2;
      var dP = atA ? bds[(i + 3) % 4] : 0, dN = atB ? bds[(i + 1) % 4] : 0;      // 박스가 벽 끝에 닿을 때만 옆 벽 박스와 ㄱ자로 잇는다
      [q.back, q.face, q.lip, q.cap, q.faceId, q.capId].forEach(function (o) { o.visible = bo; }); q.end[0].visible = bo && !dP; q.end[1].visible = bo && !dN;
      [[-len / 2, ba, atA], [bb2, len / 2, atB]].forEach(function (f, j) {      // 박스 바깥의 천장 — 벽 쪽 천장이 박스 앞뒤 폭만큼 끊겨 있으므로 메운다
        var fm = q.fill[j], fw = f[1] - f[0], on = bo && !f[2] && fw > 0.002; fm.visible = on; if (!on) return;
        var fg = new THREE.PlaneGeometry(fw, bd); setGeo(fm, fg); setEdges(q.fillE[j], fg); fm.position.set((f[0] + f[1]) / 2, H, bd / 2);
      });
      w.idg.position.copy(w.pos); w.idg.rotation.y = d[6];
      if (bo) {
        var bkw = (atA ? (ext - len) / 2 : 0) + bl2 + (atB ? (ext - len) / 2 : 0), bkx = bm2 + ((atA ? -(ext - len) / 4 : 0) + (atB ? (ext - len) / 4 : 0));      // 뒤 벽: 벽 끝에 닿으면 모서리 두께까지
        setGeo(q.back, new THREE.BoxGeometry(bkw, bh, T)); q.back.position.set(bkx, H + bh / 2, -T / 2); setEdges(q.backE, q.back.geometry);
        var bf = new THREE.PlaneGeometry(bl2, bh); setGeo(q.face, bf); q.face.position.set(bm2, H + bh / 2, 0.001); q.faceId.geometry = bf; q.faceId.position.set(bm2, H + bh / 2, 0.0005);
        setGeo(q.lip, new THREE.BoxGeometry(Math.max(0.01, bl2 - dP - dN), bh, 0.014)); q.lip.position.set(bm2 + (dP - dN) / 2, H + bh / 2, bd + 0.007); setEdges(q.lipE, q.lip.geometry);
        var bc = new THREE.PlaneGeometry(bl2, bd); setGeo(q.cap, bc); q.cap.position.set(bm2, H + bh, bd / 2); q.capId.geometry = bc; q.capId.position.set(bm2, H + bh, bd / 2);
        var bn = new THREE.PlaneGeometry(bd, bh); setGeo(q.end[0], bn); q.end[1].geometry = bn; q.end[0].position.set(ba + 0.001, H + bh / 2, bd / 2); q.end[1].position.set(bb2 - 0.001, H + bh / 2, bd / 2);
      }
      // 412번: 벽 세로 코너 + 걸레받이 위 + 천장 경계 구석 그림자(창 구멍 회피)
      var wAO = [], wBAO = [], zAO = 0.0024, cW0 = Math.min(0.24, len * 0.14);
      var minXL = len / 2, maxXR = -len / 2, maxWT = 0;
      holes.forEach(function (h0) { if (h0[0] < minXL) minXL = h0[0]; if (h0[1] > maxXR) maxXR = h0[1]; if (h0[3] > maxWT) maxWT = h0[3]; });
      var awL = holes.length ? Math.min(cW0, Math.max(0, minXL - (-len / 2) - 0.01)) : cW0;
      var awR = holes.length ? Math.min(cW0, Math.max(0, (len / 2) - maxXR - 0.01)) : cW0;
      if (awL > 0.02) wAO.push([-len / 2, H, zAO, -len / 2, 0, zAO, -len / 2 + awL, 0, zAO, -len / 2 + awL, H, zAO]);
      if (awR > 0.02) wAO.push([len / 2, 0, zAO, len / 2, H, zAO, len / 2 - awR, H, zAO, len / 2 - awR, 0, zAO]);
      var bH0 = 0.15;
      segs.forEach(function (sg) {
        var limH = bH0;
        holes.forEach(function (h0) { if (h0[1] > sg[0] + 0.01 && h0[0] < sg[1] - 0.01 && h0[2] < kh + limH) limH = Math.max(0, h0[2] - kh - 0.01); });
        if (limH > 0.02) wAO.push([sg[0], kh, zAO, sg[1], kh, zAO, sg[1], kh + limH, zAO, sg[0], kh + limH, zAO]);
      });
      if (!bo) {
        var topY0 = H - (moldOnNow() ? 0.035 : 0), topH0 = holes.length ? Math.min(0.18, Math.max(0, topY0 - maxWT - 0.01)) : 0.18;
        if (topH0 > 0.02) wAO.push([len / 2, topY0, zAO, -len / 2, topY0, zAO, -len / 2, topY0 - topH0, zAO, len / 2, topY0 - topH0, zAO]);
      } else if (bh > 0.02) {
        wBAO.push([bb2, H + bh, zAO, ba, H + bh, zAO, ba, H, zAO, bb2, H, zAO]);
        wBAO.push([ba, H + bh - 0.002, 0, bb2, H + bh - 0.002, 0, bb2, H + bh - 0.002, bd, ba, H + bh - 0.002, bd]);
      }
      setGeo(w.ao, mkAOQuads(wAO)); w.ao.visible = wAO.length > 0;
      setGeo(w.aoBox, mkAOQuads(wBAO)); w.aoBox.visible = wBAO.length > 0;
    });
    moldUpdate();      // 408번: 천장·커튼박스 슬림 평몰딩 배치
    for (key in POOL) POOL[key].live = false;
    var kd = kindNow(), sk = sun().sk, e = 0.001;
    WINS.forEach(function (w, j) {      // 창마다: 유리 · 바닥에 드는 빛 · (블라인드면) 블라인드 한 장
      var g = WG[w.wall], L = wlen(w.wall), gh = w.top - w.sill, gy = (w.top + w.sill) / 2, hw = w.w / 2;
      var gk = Math.max(0.001, GLS.k), zG = -(T - 0.02), gl = pool('g' + j, mkGlass); g.add(gl.m, gl.g, gl.t, gl.portal); gl.m.userData.hit = { win: j };
      portalSetRef(gl, (j % 250) + 1);      // 413번: 창별 고유 스텐실 번호 배정
      setGeo(gl.m, new THREE.PlaneGeometry(w.w, gh * gk)); gl.m.position.set(w.x, w.sill + gh * gk / 2, zG);      // 유리는 벽 두께 안쪽에
      setGeo(gl.glRefl, new THREE.PlaneGeometry(w.w, gh * gk));
      if (gl.glRefl.material.userData.gl) gl.glRefl.material.userData.gl.half.value.set(w.w / 2, gh * gk / 2);
      if (gl.pSky.material.userData.gl) gl.pSky.material.userData.gl.half.value.set(16.0, 14.0);
      if (gl.mb.material.userData.gl) gl.mb.material.userData.gl.half.value.set(w.w / 2, gh * gk / 2);
      gl.g.position.set(w.x, w.sill, 0); gl.t.position.set(w.x, w.sill, 0); gl.portal.position.set(w.x, 0, 0); sash(gl, w.w, gh * gk, w.sill, T, zG, sashN(w)); buildPortal(gl, w.w, gh * gk, w.sill, T);
      var pd = Math.min(1.9, (w.wall === 0 ? D : W) * 0.55), pw = 2 * Math.min((w.w + 0.9) / 2, L / 2 - Math.abs(w.x));
      var pt = pool('p' + j, mkPatch), pg2 = new THREE.PlaneGeometry(pw, pd), pp = pg2.attributes.position, vi; g.add(pt.m);
      for (vi = 0; vi < pp.count; vi++) if (pp.getY(vi) < 0) pp.setX(vi, pp.getX(vi) + sk * pd * 0.45);      // 방 안쪽 끝이 옆으로 밀린다
      setGeo(pt.m, pg2); pt.m.position.set(w.x, 0.004, pd / 2);
      if (kd !== 'blind') return;
      // 블라인드 한 장 — 종류마다 다르게(17판): 콤비 = 막힌 띠와 비치는 띠가 번갈아(두 겹) / 롤 = 민판 / 우드 = 5 cm 살에 넓은 띠 / 알루미늄 = 2.5 cm 살에 가는 줄. 짓는 일은 blindGeo(18판)
      var bb = BB(j), b = pool('b' + j, mkBlind);
      g.add(b.m, b.cas, b.zone); b.hit.userData.hit = { bl: j };
      blindGeo(b, bb, L);
    });
    if (kd !== 'blind') groups().forEach(function (gr, gi) { curSet(gr, gi, true); });      // 창 묶음마다: 커튼 한 벌(레일 · 속커튼 · 겉커튼 둘) — 381번: 짓는 일은 curSet으로 꺼냄(여닫을 때는 이것만)
    for (key in POOL) if (!POOL[key].live || (!roomReady() && (POOL[key].kind === 'set' || POOL[key].kind === 'blind'))) hideP(POOL[key]);      // 391번: 커튼 걸리기 전(!roomReady) 신규 풀 1프레임 노출 차단
    var zo = D / 2 + T + 0.42, xo = W / 2 + T + 0.42, k = 0.07;
    setLines(dimW, [-W / 2, 0, zo, W / 2, 0, zo, -W / 2, 0, zo - k, -W / 2, 0, zo + k, W / 2, 0, zo - k, W / 2, 0, zo + k]);
    setLines(dimD, [xo, 0, -D / 2, xo, 0, D / 2, xo - k, 0, -D / 2, xo + k, 0, -D / 2, xo - k, 0, D / 2, xo + k, 0, D / 2]);
    S.items.forEach(function (it) { settleFur(it); });
    buildFurs(); sharesDirty = true; ltAll(); invalidate();
  }
  // 381번: 여닫기 — 커튼(블라인드)이 걷히고 쳐질 때는 그 천만 다시 짓는다. 전에는 손가락이 움직일 때마다 방 전체(벽 · 바닥 · 천장 · 가구)를 새로 짓고
  //  눈에 들어오는 넓이까지 다시 재어(그래픽 카드에서 그림을 거꾸로 읽어 옴) 한 번에 수십 ms — 탭에서 뚝뚝 끊겼다. 넓이는 다 쳤을 때 기준이라 여닫아도 그대로다
  function openGeo() {
    if (!ALIVE) return;
    var kd = kindNow();
    if (kd === 'blind') { var ok = true; WINS.forEach(function (w, j) { var b = POOL['b' + j]; if (!b || !b.live) { ok = false; return; } blindGeo(b, BB(j), wlen(w.wall)); }); if (!ok) { layout(); return; } }
    else if (kd) { var gs = groups(); if (gs.some(function (gr, gi) { return !POOL['c' + gi] || !POOL['c' + gi].live; })) { layout(); return; } gs.forEach(function (gr, gi) { curSet(gr, gi, false); }); }
    paintSheer(); patchSet(); SUN.dirty = true; SUN.mv = true; ltAll(); invalidate();      // 속커튼 덮개 · 창밖 흐린 자리(걷힌 자리는 또렷) · 햇빛 · 새는 빛은 천이 움직인 만큼 다시 — 해 지도는 여닫는 동안 0.1초에 한 번(frame)
  }
  // 388번(결정 #630): 실제 커튼 레일(러너) 물리 — 벽 끝(0)은 고정, 중앙 선두(n)를 밀면 앞 주름부터 최소 폭(rMin)으로 뭉쳐 밀리고, 당기면 모인 원단에서 맨 앞 주름부터 최대 폭(rMax)으로 끌려나온다
  function runnerStep(mem, n, dw, wMin, wMax) {
    n = Math.max(1, Math.round(n));
    wMax = Math.max(0.05, wMax);
    var uMin = clamp(wMin / wMax, 0.04, 0.96), rMin = uMin / n, rMax = 1 / n;
    var uLead = clamp(dw / wMax, uMin, 1), u, k;
    if (!mem || mem.n !== n || !mem.u || mem.u.length !== n + 1) {
      u = new Float64Array(n + 1);
      for (k = 0; k <= n; k++) u[k] = k * uLead / n;
    } else {
      u = mem.u;
      u[0] = 0; u[n] = uLead;
      for (k = n - 1; k >= 1; k--) {
        var lo = Math.max(k * rMin, u[k + 1] - rMax), hi = Math.min(k * rMax, u[k + 1] - rMin);
        u[k] = clamp(u[k], lo, hi);
      }
    }
    var runs = new Float64Array(n + 1), sc = u[n] > 1e-6 ? dw / u[n] : wMax;
    for (k = 0; k <= n; k++) runs[k] = u[k] * sc;
    runs[0] = 0; runs[n] = dw;
    return { n: n, u: u, runs: runs };
  }
  function runnerReset() { for (var k in POOL) if (POOL[k] && (POOL[k].dr || POOL[k].sr)) { POOL[k].dr = null; POOL[k].sr = null; } }
  function curDrawSpan(gr, c) {      // 404번: 그리는 가로 자리 — 양옆 벽·옆벽 걸레받이(1.3 cm)·짧은 커튼박스 끝판(q.end)·ㄱ자 인접 창 커튼을 파고들지 않게 안쪽으로 띄움(견적·치수 c.cw는 그대로)
    var L = wlen(gr.wall), bxi = bx(gr.wall), hasB = bxi.on && bxi.k > 0.001, sg = hasB ? boxSeg(gr.wall) : { a: -L / 2, b: L / 2 };
    var atL = sg.a <= -L / 2 + 0.002, atR = sg.b >= L / 2 - 0.002;
    var adjL = (gr.wall + 3) % 4, adjR = (gr.wall + 1) % 4, curAdj = kindNow() !== 'blind';
    var padL = atL ? 0.015 : 0.008, padR = atR ? 0.015 : 0.008;
    if (curAdj && atL && adjL < gr.wall && WINS.some(function (w) { return w.wall === adjL; })) { var rl = railZ(adjL); padL = Math.max(padL, Math.max(rl.d, rl.s) + 0.055); }
    if (curAdj && atR && adjR < gr.wall && WINS.some(function (w) { return w.wall === adjR; })) { var rr = railZ(adjR); padR = Math.max(padR, Math.max(rr.d, rr.s) + 0.055); }
    var xL = Math.max(sg.a + padL, c.cx - c.cw / 2), xR = Math.min(sg.b - padR, c.cx + c.cw / 2);
    if (xR - xL < 0.06) { xL = c.cx - c.cw / 2; xR = c.cx + c.cw / 2; }
    return { vw: xR - xL, vcx: (xL + xR) / 2 };
  }
  function curSet(gr, gi, full) {      // 381번 · 404번: 커튼 한 벌 — full이면 레일 · 고르는 판까지(방을 지을 때), 아니면 천만(여닫을 때)
      var c = CB(gr), st = pool('c' + gi, mkSet), g = WG[gr.wall], ds0 = curDrawSpan(gr, c), vw = ds0.vw, vcx = ds0.vcx;
      var drawBot = Math.max(c.botY, 0.003), drawH = Math.max(0.05, c.topY - drawBot), drawCy = (c.topY + drawBot) / 2;      // 404번: 바닥(y=0)과 겹침 방지
      if (full) {
      g.add(st.l.m, st.r.m, st.sh, st.rail, st.rail2, st.zone, st.gl, st.gr, st.gs, st.gs2); st.l.m.userData.hit = st.r.m.userData.hit = st.sh.userData.hit = { cur: gi };
      setGeo(st.rail, mkTrackGeo(vw)); st.rail.position.set(vcx, c.topY + 0.007, c.zd);      // 412번: 슬림 알루미늄 커튼 레일
      setGeo(st.rail2, mkTrackGeo(vw)); st.rail2.position.set(vcx, c.topY + 0.007, c.zs);
      setGeo(st.zone, new THREE.PlaneGeometry(vw, drawH)); st.zone.position.set(vcx, drawCy, c.zd);
      }
      var one = c.one, od = c.openDir, sSpan = one ? vw : vw / 2;
      var shem = HEMV > 0.03 ? HEM * HEMV : 0, sdw = Math.min(c.sdw, sSpan), sgt = 1 - sdw / Math.max(0.01, sSpan);      // sdw: 속지 자락의 폭 · sgt: 모인 정도
      var bxi = bx(gr.wall), inBox = bxi.on && bxi.k > 0.001, wallClear = 0.016;      // 404번: 뒷벽(0)·샷시틀(1.2 cm)·걸레받이(1.3 cm) 앞 1.6 cm 보호선
      var hasDrapeRail = c.zd > c.zs + 0.001, shGap = hasDrapeRail ? c.zd - c.zs : 0.075, zg = Math.max(0.010, shGap - 0.006);
      var shBackLim = Math.max(0.004, c.zs - wallClear), drBackLim = Math.max(0.004, c.zd - wallClear);
      SHZ = [Math.min(shBackLim, Math.max(0.004, (hasDrapeRail ? c.zs : Math.min(c.zs, 0.05)) - 0.022)), Math.max(0.008, shGap - 0.022), 0.35 * zg];
      DZB = Math.min(drBackLim, 0.65 * zg);
      BOX_DROP = inBox ? Math.max(0, c.topY - R.H) : 0;
      DZF = inBox ? Math.max(0.006, bxi.d - c.zd - 0.005) : 0;
      SHF = inBox ? Math.max(0.006, bxi.d - c.zs - 0.005) : 0;
      var pm = procOn() ? 1 : 0, bsk = C.sopen + '|' + od + '|' + shCloth() + '|' + shWeave() + '|' + pm + '|' + SHZ[0].toFixed(3) + '|' + SHF.toFixed(3), bok = C.open + '|' + od + '|' + c.pok + '|' + !!(LAYER.drape && LAYER.drape.blackout === 'full') + '|' + !!(LAYER.drape && LAYER.drape.wide) + '|' + pm + '|' + DZB.toFixed(3) + '|' + DZF.toFixed(3);      // 381·382·396·404번
      if (full || st.bs !== bsk) { st.bs = bsk;      // 381번: 여닫을 때는 바뀐 겹만(겉커튼만 끌면 속커튼은 그대로)
      var sr;
      if (one) {      // 396번: 속커튼 한 장(정한 쪽으로 모음) — 기존 레일 러너 물리 그대로
        var sn1 = c.ns, swMax1 = Math.max(0.05, vw), swMin1 = Math.min(c.smin, swMax1 * 0.9), ssg = od === 'right' ? 1 : -1;
        st.sr = runnerStep(st.sr, sn1, sdw, swMin1, swMax1);
        sr = ribbon(sdw, drawH, sn1, Math.min(0.016 + 0.012 * sgt, Math.max(0.006, c.zs - wallClear)), 'wave', -ssg, shem, true, st.sr.runs);
        clothN(sr.geo); clothN(sr.hemGeo); setGeo(st.sh, sr.geo); st.shId.geometry = sr.geo; st.sh.position.set(vcx + ssg * vw / 2, drawCy, c.zs);
      } else {
        var sn = Math.max(3, Math.round(c.ns / 2)), swMax = Math.max(0.05, Math.min(c.cw / 2, vw / 2)), swMin = Math.min(c.smin, swMax * 0.9);
        st.sr = runnerStep(st.sr, sn, sdw, swMin, swMax);
        sr = C.sopen < 0.001 && !(!SHOFF && (procOn() || (bakeOn() && BAKE.tab))) ? ribbon(vw, drawH, c.ns, Math.min(0.016, Math.max(0.006, c.zs - wallClear)), 'wave', 1, shem, true) : ribbon2(vw, drawH, sn, Math.min(0.016 + 0.012 * sgt, Math.max(0.006, c.zs - wallClear)), shem, sdw, st.sr.runs);
        clothN(sr.geo); clothN(sr.hemGeo); setGeo(st.sh, sr.geo); st.shId.geometry = sr.geo; st.sh.position.set(vcx - vw / 2, drawCy, c.zs);
      }
      setLines(st.shF, sr.fold); setLines(st.shE, sr.edge);
      setGeo(st.shH, new THREE.BufferGeometry()); setLines(st.shHL, sr.hem);
      shSync(st, vw, c, sr);      // 403번: 셰이더에서 10cm 시접 · Beer-Lambert 통합 처리
      }
      var dwDraw = Math.min(c.dw, one ? vw : vw / 2);
      if (full || st.bo !== bok) { st.bo = bok;      // 381번: 겉커튼도 바뀔 때만
      if (one) {      // 396번: 겉커튼 한 장(주름 = 폭당 6개, 열면 정한 쪽으로 다 모임, 기존 레일 러너 물리 그대로)
        var dmin1 = Math.min(c.dmin, vw * 0.9), dsg = od === 'right' ? 1 : -1, dCur = od === 'right' ? st.r : st.l;
        st.dr = runnerStep(st.dr, c.n, dwDraw, dmin1, Math.max(0.05, vw));
        var r1 = ribbon(dwDraw, drawH, c.n, c.A, C.pleat, -dsg, DHEMV > 0.03 ? HEM * DHEMV : 0, false, st.dr.runs);
        clothN(r1.geo); setGeo(dCur.m, r1.geo); dCur.id.geometry = r1.geo; dCur.m.position.set(vcx + dsg * vw / 2, drawCy, c.zd); dCur.p.size(dwDraw, drawH, 11);
        setLines(dCur.f, r1.fold); setLines(dCur.e, r1.edge); setLines(dCur.pn, r1.pin); setLines(dCur.h, r1.hem);
      } else {
        var dmin2 = Math.min(c.dmin, (vw / 2) * 0.9);
        st.dr = runnerStep(st.dr, c.n, dwDraw, dmin2, Math.max(0.05, vw / 2));
        [[st.l, -1], [st.r, 1]].forEach(function (a) {
          var d = a[0], sg = a[1], r = ribbon(dwDraw, drawH, c.n, c.A, C.pleat, -sg, DHEMV > 0.03 ? HEM * DHEMV : 0, false, st.dr.runs);
          clothN(r.geo); setGeo(d.m, r.geo); d.id.geometry = r.geo; d.m.position.set(vcx + sg * vw / 2, drawCy, c.zd); d.p.size(dwDraw, drawH, 11);
          setLines(d.f, r.fold); setLines(d.e, r.edge); setLines(d.pn, r.pin); setLines(d.h, r.hem);
        });
      }
      }
      // 351·396번: 바닥 접지 음영 — 한 장이면 보이는 쪽 하나만, 양쪽이면 좌우 둘 다
      var fl = c.botY < 0.05, z0 = 0.0001, so = C.sopen >= 0.001, sw = one ? sdw : (so ? sdw : vw);
      [[st.gl, -1], [st.gr, 1]].forEach(function (a) { var s = a[0], showSide = !one || (od === 'left' ? a[1] === -1 : a[1] === 1); if (fl && showSide) s.scale.set(dwDraw * 1.1 + 0.1, 0.2 * 1.1 + 0.1, 1); else s.scale.set(z0, z0, 1); s.position.set(vcx + a[1] * (vw / 2 - dwDraw / 2), 0.002, c.zd); });
      if (one) {
        var sg1 = od === 'right' ? 1 : -1;
        if (fl) st.gs.scale.set(sw * 1.1 + 0.1, 0.1 * 1.1 + 0.1, 1); else st.gs.scale.set(z0, z0, 1);
        st.gs.position.set(vcx + sg1 * (vw / 2 - sw / 2), 0.002, c.zs);
        st.gs2.scale.set(z0, z0, 1);
      } else {
        [[st.gs, so ? -1 : 0], [st.gs2, 1]].forEach(function (a, j) { var s = a[0]; if (fl && (j === 0 || so)) s.scale.set(sw * 1.1 + 0.1, 0.1 * 1.1 + 0.1, 1); else s.scale.set(z0, z0, 1); s.position.set(vcx + a[1] * (vw / 2 - sw / 2), 0.002, c.zs); });
      }
  }

  // ───── 속커튼 비침 — 앱 비침 고르기(C안)를 이 공간의 창 위에 ─────
  // 비침 = 창밖 그림을 흐리게(흐림) + 속커튼 천이 덮는 만큼(덮개). 덮개는 속커튼 재료의 덮개 그림으로 폭마다, 흐림은 유리의 창밖 그림으로 폭마다 그린다
  // 견주는 중(고르기 · 속커튼 · 낮)에는 고른 벌의 누른 창 — 유리 앞만 넷으로 나눈다(커튼 전체를 나누면 양끝 폭이 벽 앞에 걸린다). 고른 단계의 폭이 넓어진다. 유리 밖 자락과 다른 창은 지금 단계로
  function stripsOf(gr, gi) {
    if (!cmpOn()) return null;
    var gs = groups(), si = S.csel < gs.length ? S.csel : 0; if (gi !== si) return null;
    var j = gr.js.indexOf(S.wsel) >= 0 ? S.wsel : gr.js[0], w = WINS[j], at = w.x - w.w / 2, ws = LV.map(function (x, i) { return C.sl === i ? 2 : 1; }), tot = ws.reduce(function (s, v) { return s + v; }, 0), list = [];
    ws.forEach(function (v, i) { var x1 = at + w.w * v / tot; list.push([at, x1, i]); at = x1; });
    return { j: j, list: list };
  }
  function gray(a) { var v = Math.round(clamp(a, 0, 1) * 255); return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  function paintSheer() {
    var k = roomReady() ? kindNow() : null, hasSh = k === 'double' || k === 'sheer', dl = lvNow(), gs = groups();
    gs.forEach(function (gr, gi) {      // 속커튼 덮개 — 폭마다 덮는 정도. 걷혀서 모이면 천이 겹쳐 덜 비친다(19판)
      var st = POOL['c' + gi]; if (!st || !st.live) return;
      var c = CB(gr), ds1 = curDrawSpan(gr, c), vw = ds1.vw, x0 = ds1.vcx - vw / 2, sp = stripsOf(gr, gi), sRef = c.one ? vw : vw / 2, sdSpan = Math.max(0.01, c.one ? Math.min(c.sdw, vw) : vw), f = st.baked ? 1 : Math.min(3, sRef / Math.max(0.01, Math.min(c.sdw, sRef))), a0 = ltAlpha(LVA[lvOf(gi)]);      // 밤에는 바깥이 어두워 속커튼이 더 막아 보인다 · 396 · 404번
      var sig = [lvOf(gi) + '@' + LT.out.toFixed(2), vw.toFixed(3), x0.toFixed(3), c.openDir, sdSpan.toFixed(3), f.toFixed(2), sp ? sp.list.map(function (q) { return q[0].toFixed(3) + ',' + q[1].toFixed(3) + ',' + q[2]; }).join(';') : ''].join('|');
      if (st.asig === sig) return; st.asig = sig;
      var g = st.actx; g.fillStyle = gray(1 - Math.pow(1 - a0, f)); g.fillRect(0, 0, 512, 2);
      if (sp) sp.list.forEach(function (q) { var u0 = Math.round((c.openDir === 'right' ? (x0 + vw - q[1]) : (q[0] - x0)) / sdSpan * 512), u1 = Math.round((c.openDir === 'right' ? (x0 + vw - q[0]) : (q[1] - x0)) / sdSpan * 512); g.fillStyle = gray(LVA[q[2]]); g.fillRect(u0, 0, Math.max(1, u1 - u0), 2); });
      st.atex.needsUpdate = true; invalidate();
    });
    glassSync();
    WINS.forEach(function (w, j) {      // 유리 — 낮 ↔ 밤 창밖 사진. 속지가 가리는 자리(cov)는 그 비침 단계만큼 흐린 그림이 겹친다(19판 — 그리는 일은 sceneSync)
      var o = POOL['g' + j]; if (!o || !o.live) return;
      var m = o.m.material, gi = -1, c, vw, x0, sd, bt, nt;
      o.cov = null;
      if (!SCN.tex) { invalidate(); return; }
      if (m.map !== SCN.tex) { m.map = SCN.tex; m.needsUpdate = true; }
      if (m.userData.gl && m.userData.gl.night.value !== SCN.ntex) m.userData.gl.night.value = SCN.ntex;
      gs.forEach(function (gr, i) { if (gr.js.indexOf(j) >= 0) gi = i; });
      if (hasSh && gi >= 0) {
        c = CB(gs[gi]); var ds2 = curDrawSpan(gs[gi], c); vw = ds2.vw; x0 = ds2.vcx - vw / 2; sd = Math.min(c.sdw, c.one ? vw : vw / 2);      // 404번
        bt = sceneBlur(lvOf(gi)); nt = sceneBlurNight(lvOf(gi));
        if (o.mb.material.map !== bt) { o.mb.material.map = bt; o.mb.material.needsUpdate = true; }
        if (o.mb.material.userData.gl && o.mb.material.userData.gl.night.value !== nt) o.mb.material.userData.gl.night.value = nt;
        o.cov = c.one
          ? (c.openDir === 'left' ? { a: x0, b: x0 + sd, g0: null, g1: null, z: c.zs } : { a: x0 + vw - sd, b: x0 + vw, g0: null, g1: null, z: c.zs })
          : { a: x0, b: x0 + vw, g0: C.sopen > 0.001 ? x0 + sd : null, g1: x0 + vw - sd, z: c.zs };      // 396번: 한 장 속지 흐림 구간
      }
      invalidate();
    });
  }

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
  function furNow(it) { return { w: it.w, d: it.d, h: it.h, x: it.x, z: it.z }; }
  function furGlide(it, from) {      // 규격을 바꾸면 가구도 부드럽게 바뀐다
    var to = furNow(it), ks = ['w', 'd', 'h', 'x', 'z'], id = it.gl = (it.gl || 0) + 1;
    if (CALM) { buildFurs(); return; }
    ks.forEach(function (k) { it[k] = from[k]; }); buildFurs();
    tween(300, function (t) { if (it.gl !== id) return; ks.forEach(function (k) { it[k] = from[k] + (to[k] - from[k]) * t; }); buildFurs(); },
      function () { if (it.gl !== id) return; ks.forEach(function (k) { it[k] = to[k]; }); buildFurs(); sharesDirty = true; render(); });
  }
  function partsOf(it) {      // [너비, 높이, 깊이, x, y, z] — 등이 -z 쪽
    var w = it.w, h = it.h, d = it.d, sh, e;
    switch (it.type) {
      case 'sofa': sh = h * 0.5; return [[w, sh, d, 0, sh / 2, 0], [w, h - sh, 0.22, 0, sh + (h - sh) / 2, -d / 2 + 0.11], [0.18, (h - sh) * 0.5, d - 0.22, -(w / 2 - 0.09), sh + (h - sh) * 0.25, 0.11], [0.18, (h - sh) * 0.5, d - 0.22, w / 2 - 0.09, sh + (h - sh) * 0.25, 0.11]];
      case 'bed': sh = Math.min(0.5, h * 0.55); return [[w, sh, d - 0.08, 0, sh / 2, 0.04], [w, h, 0.08, 0, h / 2, -d / 2 + 0.04]];
      case 'table': e = 0.06; return [[w, 0.05, d, 0, h - 0.025, 0]].concat([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(function (s) { return [e, h - 0.05, e, s[0] * (w / 2 - e), (h - 0.05) / 2, s[1] * (d / 2 - e)]; }));
      case 'chair': sh = Math.min(0.45, h * 0.53); e = 0.04; return [[w, 0.05, d, 0, sh - 0.025, 0], [w, h - sh, e, 0, sh + (h - sh) / 2, -d / 2 + e / 2]].concat([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(function (s) { return [e, sh - 0.05, e, s[0] * (w / 2 - e), (sh - 0.05) / 2, s[1] * (d / 2 - e)]; }));
      case 'desk': return [[w, 0.04, d, 0, h - 0.02, 0], [0.04, h - 0.04, d - 0.04, -(w / 2 - 0.02), (h - 0.04) / 2, 0], [0.04, h - 0.04, d - 0.04, w / 2 - 0.02, (h - 0.04) / 2, 0], [w - 0.08, (h - 0.04) * 0.45, 0.02, 0, (h - 0.04) * 0.775, -d / 2 + 0.03]];
      case 'display': return [[w, h * 0.35, d, 0, h * 0.175, 0], [w, h * 0.65, d - 0.05, 0, h * 0.675, -0.025]];
      case 'sink': return sinkParts(it);      // 344번
      default: return [[w, h, d, 0, h / 2, 0]];
    }
  }
  // 344번: 싱크대 — 아래장(높이 it.h = 상판 높이, 처음 85 cm · 높이 손잡이로 고침) · 상판 · 개수대 자리 · 위장(바닥에서 1.5 m ~ 2.25 m, 깊이 35 cm, 시안 값).
  //  위장은 같은 벽의 창 자리(양옆 3 cm 더)를 비켜 그 양옆에만 — 창 밑 싱크대 · 위장과 아래장 사이에 낀 창이 그대로 그려짐. 위장은 높이(it.h)에 안 들어감 → 340번 '천 아랫단이 가구보다 높으면 밑으로'가 상판 높이로 셈
  function sinkParts(it) {
    var w = it.w, h = it.h, d = it.d, out = [[w, h - 0.04, d - 0.05, 0, (h - 0.04) / 2, -0.025], [w, 0.04, d, 0, h - 0.02, 0], [Math.min(0.8, w * 0.4), 0.012, d * 0.6, w * 0.15, h + 0.006, 0.02]];
    if (!(it.si && it.si[1] === 1)) return out;
    var y0 = 1.5, y1 = Math.min(R.H, 2.5) - 0.003 /* 363번(결정 #571): 천장까지 붙이되 천장이 2.5 m를 넘으면 2.5 m에서 멈춤 — 0.003은 천장 면과 겹쳐 깜빡이지 않게 */, ud = 0.35, uc = [it.x, it.z, -it.x, -it.z][it.wall || 0], segs = [[-w / 2, w / 2]];      // uc: 싱크대 가운데의 벽 위 자리(창 x와 같은 자)
    if (y1 - y0 < 0.2) return out;
    WINS.forEach(function (o) {
      if (o.wall !== it.wall || o.top <= y0) return;
      var a = o.x - o.w / 2 - 0.03 - uc, b = o.x + o.w / 2 + 0.03 - uc, nx = [];
      segs.forEach(function (sg) { if (b <= sg[0] || a >= sg[1]) { nx.push(sg); return; } if (a > sg[0]) nx.push([sg[0], a]); if (b < sg[1]) nx.push([b, sg[1]]); });
      segs = nx;
    });
    segs.forEach(function (sg) { if (sg[1] - sg[0] > 0.15) out.push([sg[1] - sg[0], y1 - y0, ud, (sg[0] + sg[1]) / 2, (y0 + y1) / 2, -d / 2 + ud / 2]); });
    return out;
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
  function legs4(A, w, d, inX, inZ, h, r, o) { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.leg(s[0] * (w / 2 - inX), s[1] * (d / 2 - inZ), h, r, o); }); }
  function doorLines(A, w, y0, y1, z, n) { for (var i = 1; i < n; i++) { var x = -w / 2 + w / n * i; A.seam(x, y0, z, x, y1, z); } }
  // 부분 색 — 잰 색(it.hex)에서 다리는 먹색 쪽으로 50% · 방석은 흰색 쪽으로 12% · 받침은 먹색 쪽으로 12% · 테 10%(시안 값). 이불 · 화면 · 거울은 늘 제 색(색을 안 잰 가구에서도), 갓은 잰 색이 있어도 갓 색
  var FURFIX = { linen: '#F3F0EA', screen: '#4A4741', mirror: '#DCE1E1', vent: '#242321', grill: '#C8C4BC', led: '#FFFFFF' };
  function furMix(a, b, t) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString(); }
  function furCol(hex, c) {
    if (FURFIX[c]) return FURFIX[c];
    if (!hex) return null;      // 색을 안 잰 가구 — 빗금
    switch (c) { case 'leg': return furMix(hex, '#2a2723', 0.5); case 'soft': return furMix(hex, '#ffffff', 0.12); case 'back': return furMix(hex, '#2a2723', 0.12); case 'trim': return furMix(hex, '#2a2723', 0.1); case 'shade': return '#F3EFE7'; default: return hex; }
  }
  // 404번: 소파 등받이 쿠션 단면 — 뒷면은 등받이 틀에 수직 밀착(빈 삼각 틈 제거), 아랫면은 방석에 수평 밀착, 앞면은 허리 쪽이 도톰하고 위로 갈수록 자연스럽게 기운 둥근 쿠션
  function sofaBackGeo(w, h, db, dt) {
    w = Math.max(0.02, w); h = Math.max(0.04, h); db = Math.max(0.04, db); dt = clamp(dt, db * 0.45, db);
    var rb = Math.min(0.022, db * 0.16, h * 0.14), rt = Math.min(0.048, dt * 0.46, h * 0.28), rbk = Math.min(0.028, dt * 0.30, h * 0.18);
    var s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(db - rb, 0); s.quadraticCurveTo(db, 0, db, rb);
    s.lineTo(dt, h - rt); s.quadraticCurveTo(dt, h, dt - rt, h);
    if (dt - rt > rbk + 0.002) s.lineTo(rbk, h);
    s.quadraticCurveTo(0, h, 0, h - rbk); s.lineTo(0, 0);
    var g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); g.computeVertexNormals();
    return g;
  }
  // 소파 · 모던 다리형 — 다리 14.5 · 앉는 높이 43 · 팔걸이 폭 14 × 높이 63 · 전체 폭 수직 등받이 틀 + 밀착형 테이퍼 등받이 쿠션 (404번: 옆면 삼각 틈·뜬 모서리·단차 해소)
  function sofaLeg(A, it) {
    var w = it.w, d = it.d, h = it.h, sh = Math.min(0.43, h * 0.55), fr = Math.max(0.06, Math.min(0.3, sh - 0.08)), lg = Math.max(0.02, Math.min(0.145, fr - 0.06)), aw = Math.min(0.14, w * 0.12), ah = Math.max(fr + 0.04, Math.min(0.63, h - 0.1));
    var bt = Math.min(0.14, d * 0.16), zbf = -d / 2 + bt, bhTop = Math.min(h - 0.06, Math.max(ah + 0.04, sh + (h - sh) * 0.68)), bh = Math.max(0.04, bhTop - fr);
    var n = w > 2.5 ? 4 : w > 1.5 ? 3 : w > 1.1 ? 2 : 1, iw = w - 2 * aw, cw = iw / n, sd = Math.max(0.04, d - bt - 0.004);
    var ch = Math.max(0.05, h - sh - 0.001), cdb = Math.min(0.20, sd * 0.30), cdt = Math.max(0.07, cdb * 0.58), i, cx;
    A.box(w, Math.max(0.02, fr - lg), d, 0, (lg + fr) / 2, 0);
    A.box(w, bh, bt, 0, fr + bh / 2, -d / 2 + bt / 2);      // 404번: 뒷틀 전체 폭(팔걸이와 겹침·단차 없이 매끄럽게 이어짐)
    [-1, 1].forEach(function (s) { A.box(aw, Math.max(0.02, ah - fr), Math.max(0.04, d - bt), s * (w / 2 - aw / 2), fr + Math.max(0.02, ah - fr) / 2, zbf + Math.max(0.04, d - bt) / 2); });
    for (i = 0; i < n; i++) {
      cx = -iw / 2 + cw * (i + 0.5);
      A.box(cw - 0.012, Math.max(0.02, sh - fr), sd, cx, (fr + sh) / 2, zbf + 0.002 + sd / 2, { c: 'soft' });
      A.add(sofaBackGeo(cw - 0.014, ch, cdb, cdt), cx, sh + 0.001, zbf + 0.002, { c: 'soft' });
    }
    var lx = w / 2 - 0.07, lz = d / 2 - 0.07;
    [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].concat(w > 2.4 ? [[0, -lz], [0, lz]] : []).forEach(function (p) { A.leg(p[0], p[1], lg, 0.017); });
  }
  // 침대 · 모던 다리형 — 바닥에서 13.5 cm 띄운 틀 · 쿠션 머리판(조금 기움) · 베개 · 이불선 (시안 bedLeg — 머리판은 침대 폭 그대로, 낮은 침대는 높이로 줄임)
  function furPillows(A, w, d, y, n, back) {      // 358번: 베개는 머리판 쪽이 높게 기댐(전에는 반대로 기울어 머리 쪽이 낮고 매트리스에 7 cm 파묻혔음). back = 머리판 앞면, y = 매트리스 윗면
    var pw = n === 1 ? Math.min(0.7, w - 0.3) : Math.min(0.62, w / 2 - 0.1), a = 0.3, hy = 0.06, hz = 0.18, ca = Math.cos(a), sa = Math.sin(a);
    var yc = y + hy * ca + hz * sa - 0.01, zc = back + 0.01 + hy * sa + hz * ca;      // 가장 낮은 모서리가 매트리스에 1 cm만 눌림 · 머리판에서 1 cm 앞
    for (var i = 0; i < n; i++) { var x = n === 1 ? 0 : (i ? 1 : -1) * (pw / 2 + 0.04); A.box(pw, 2 * hy, 2 * hz, x, yc, zc, { rx: a, c: 'linen' }); }
  }
  function furDuvet(A, w, d, y) {
    var len = d - 0.62, z0 = d / 2 - len / 2 - 0.015;
    A.box(w + 0.03, 0.05, len, 0, y + 0.02, z0, { c: 'linen' });
    [-1, 1].forEach(function (s) { A.box(0.012, 0.16, len, s * (w / 2 + 0.021), y - 0.06, z0, { c: 'linen' }); });
    A.box(w + 0.03, 0.03, 0.28, 0, y + 0.06, z0 - len / 2 + 0.14, { c: 'linen' });      // 접어 내린 이불 윗단
    A.seam(-w / 2, y + 0.076, z0 - len / 2 + 0.28, w / 2, y + 0.076, z0 - len / 2 + 0.28);
  }
  function bedLeg(A, it) {
    var w = it.w, d = it.d, h = it.h, top = Math.min(0.5, h * 0.55), lg = Math.min(0.135, top * 0.27), fr = top - 0.2 > lg + 0.04 ? top - 0.2 : (lg + top) / 2;
    var hh = h - lg, ln = 0.07, zh = -d / 2 + 0.05 * Math.cos(ln) + hh / 2 * Math.sin(ln) + 0.002;      // 358번: 머리판이 뒤로 기운 만큼 앞으로 — 윗모서리가 등(벽 쪽 −d/2)을 넘지 않게(전에는 3 cm 벽 속으로 들어가 보였음)
    var back = zh + 0.05 * Math.cos(ln) - (top - lg - hh / 2) * Math.sin(ln);      // 358번: 매트리스 높이에서 머리판 앞면 — 베개가 여기에 기댐
    A.box(w, fr - lg, d - 0.08, 0, (lg + fr) / 2, 0.04);
    A.box(w - 0.04, top - fr, d - 0.14, 0, fr + (top - fr) / 2, 0.05, { c: 'linen' });
    A.box(w, hh, 0.1, 0, lg + hh / 2, zh, { rx: -ln, c: 'soft' });
    var zf = zh + 0.055;
    [0.72, 0.88].forEach(function (k) { var y = lg + (h - lg) * k; if (y < h - 0.04 && y > top + 0.04) A.seam(-w / 2, y, zf + (y - lg - (h - lg) / 2) * -0.07, w / 2, y, zf + (y - lg - (h - lg) / 2) * -0.07); });
    legs4(A, w, d - 0.08, 0.07, 0.07, lg, 0.018);
    furPillows(A, w, d, top, w > 1.3 ? 2 : 1, back);
    furDuvet(A, w - 0.04, d, top);
  }
  // 식탁 · 직사각 — 얇은 상판 2.4 cm · 안쪽으로 비스듬한 네 다리 (시안 tblRect)
  function tblRect(A, it) {
    var w = it.w, d = it.d, h = it.h, t = 0.024, ix = 0.13, iz = 0.1;
    A.box(w, t, d, 0, h - t / 2, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.rod(s[0] * (w / 2 - ix + 0.04), 0, s[1] * (d / 2 - iz + 0.03), s[0] * (w / 2 - ix), h - t, s[1] * (d / 2 - iz), 0.018, { c: 'leg' }); });
  }
  // 의자 · 식탁 의자 — 앉는 높이 44 · 뒷다리가 등받이까지 · 등살 두 줄 (시안 chDining)
  function chDining(A, it) {
    var w = it.w, d = it.d, h = it.h, sh = Math.min(0.44, h * 0.55), e = 0.022;
    A.box(w, 0.03, d, 0, sh - 0.015, 0, { c: 'soft' });
    [[-1, 1], [1, 1]].forEach(function (s) { A.leg(s[0] * (w / 2 - 0.03), s[1] * (d / 2 - 0.03), sh - 0.03, 0.014); });
    [-1, 1].forEach(function (s) { A.rod(s * (w / 2 - 0.03), 0, -d / 2 + 0.03, s * (w / 2 - 0.03), h, -d / 2 - 0.02, 0.014, { c: 'leg' }); });
    A.box(w - 0.05, 0.07, e, 0, h - 0.06, -d / 2 - 0.012, { rx: -0.1 });
    A.box(w - 0.05, 0.03, e, 0, sh + 0.17, -d / 2 + 0.003, { rx: -0.1 });
  }
  // 의자 · 사무 의자 — 가운데 기둥 · 다섯 발 · 팔걸이 (시안 chOffice — 지금 앱의 '사무 의자' 규격(높이 1 m 넘음)이면 이 모양)
  function chOffice(A, it) {
    var d = it.d, h = it.h, i;
    for (i = 0; i < 5; i++) { var a = i / 5 * Math.PI * 2; A.rod(0, 0.07, 0, Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3, 0.016, { c: 'leg' }); }
    A.cyl(0.025, 0.025, 0.34, 0, 0.07 + 0.17, 0, { c: 'leg' });
    A.box(0.5, 0.07, 0.48, 0, 0.435, 0.02, { c: 'soft' });
    A.box(0.46, h - 0.58, 0.05, 0, 0.58 + (h - 0.58) / 2, -d / 2 + 0.06, { rx: -0.12 });
    A.rod(0, 0.42, -0.12, 0, 0.62, -d / 2 + 0.07, 0.018, { c: 'leg' });
    [-1, 1].forEach(function (s) { A.box(0.025, 0.18, 0.025, s * 0.27, 0.56, 0.0, { c: 'leg' }); A.box(0.06, 0.025, 0.25, s * 0.27, 0.66, 0.02, { c: 'leg' }); });
    A.sh(0.62, 0.62, 0, 0, 0.8);
  }
  // 책상 · 가는 네 다리 — 상판 2.8 cm · 가는 철 다리 (시안 deskMin)
  function deskMin(A, it) {
    var w = it.w, d = it.d, h = it.h, t = 0.028;
    A.box(w, t, d, 0, h - t / 2, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.box(0.025, h - t, 0.025, s[0] * (w / 2 - 0.03), (h - t) / 2, s[1] * (d / 2 - 0.03), { c: 'leg' }); });
  }
  // 수납장 · 기본 — 몸통 + 안으로 들어간 받침 6 cm + 문 나눔선(50 cm마다), 낮은 장(90 cm 아래)은 위에 서랍선 (시안 붙박이장 모양을 높이 그대로 — 지금 앱의 낮은 장 · 높은 장 · 폰에서 잰 옷장 모두)
  function cabBase(A, it) {
    var w = it.w, d = it.d, h = it.h, z = d / 2 + 0.001, b = Math.min(0.06, h * 0.12), n = Math.max(2, Math.round(w / 0.5)), low = h <= 0.9, yd = h - 0.16;
    A.box(w, h - b, d, 0, b + (h - b) / 2, 0);
    A.box(w - 0.02, b, d - 0.04, 0, b / 2, -0.02, { c: 'back' });
    if (low && yd > b + 0.12) { doorLines(A, w, b + 0.01, yd, z, n); A.seam(-w / 2 + 0.005, yd, z, w / 2 - 0.005, yd, z); doorLines(A, w, yd, h - 0.008, z, Math.max(2, Math.round(w / 0.8))); }
    else doorLines(A, w, b + 0.01, h - 0.01, z, n);
  }
  // 장식장 · 열린 책장 — 옆판 · 위판 · 받침 · 뒤판 · 선반(높이에 따라 1~6단), 1 m 넘게 넓으면 가운데 칸막이 (시안 shelf)
  function dispShelf(A, it) {
    var w = it.w, d = it.d, h = it.h, t = 0.018, i, n = Math.max(1, Math.round((h - 0.08) / 0.32) - 1);
    [-1, 1].forEach(function (s) { A.box(t, h, d, s * (w / 2 - t / 2), h / 2, 0); });
    A.box(w - 2 * t, t, d, 0, h - t / 2, 0);
    A.box(w - 2 * t, 0.06, d - 0.02, 0, 0.03, 0.01);
    A.box(w - 2 * t, h - t - 0.06, 0.006, 0, 0.06 + (h - t - 0.06) / 2, -d / 2 + 0.003, { c: 'back' });
    for (i = 1; i <= n; i++) A.box(w - 2 * t, t, d - 0.01, 0, 0.06 + (h - t - 0.06) * i / (n + 1), 0.005);
    if (w > 1.0) A.box(t, h - t - 0.06, d - 0.01, 0, 0.06 + (h - t - 0.06) / 2, 0.005);
  }
  // 393번: 에어컨용 둥근 모서리 평면 도형(XY 중심 0)
  function acRR(w, h, r) {
    var s = new THREE.Shape(), hw = w / 2, hh = h / 2, rr = Math.min(r, hw * 0.46, hh * 0.46);
    s.moveTo(-hw + rr, -hh); s.lineTo(hw - rr, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + rr);
    s.lineTo(hw, hh - rr); s.quadraticCurveTo(hw, hh, hw - rr, hh);
    s.lineTo(-hw + rr, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - rr);
    s.lineTo(-hw, -hh + rr); s.quadraticCurveTo(-hw, -hh, -hw + rr, -hh);
    return s;
  }
  // ───── 352번(결정 #562 · 화면 확인 #50 시안): 새 모양 — 시안 index.html의 '모양 만들기'를 그대로 옮김(치수 · 다리 굵기 · 나눔선 자리 모두 시안 값). 폰에서 잰 치수로 지어도 무너지지 않게 높이로 줄이는 곳만 더함 ─────
  function furOpt(it) { var r = sizesOf(it)[0]; return r ? (r[(it.si || [])[0]] || r[0]) : {}; }      // 고른 규격 칸(카우치 방향 · TV 종류 · 갓 모양을 읽음)
  function accInto(A, B, dz) {      // 다른 그릇에 지은 조각을 앞뒤로 dz만큼 옮겨 담음
    B.p.forEach(function (p) { p.z += dz; A.p.push(p); });
    for (var i = 0; i < B.s.length; i += 3) A.s.push(B.s[i], B.s[i + 1], B.s[i + 2] + dz);
    B.shs.forEach(function (s) { A.sh(s[0], s[1], s[2], s[3] + dz, s[4]); });
  }
  // 소파 · 카우치형 — 한쪽 자리가 앞으로 길게. 앱에서는 깊이(it.d)가 카우치 끝까지(시안 170 cm), 등받이 쪽 깊이는 98 cm(얕은 잰 소파면 깊이의 58%)
  function sofaCouch(A, it) {
    var o = furOpt(it), D = it.d, d = Math.min(0.98, D * 0.58), B = new Acc();
    sofaCouchAt(B, it.w, d, it.h, o.side || 1, D);
    accInto(A, B, -(D - d) / 2);
  }
  function sofaCouchAt(A, w, d, h, s, cd) {
    var cwid = Math.min(0.85, w * 0.35), sh = Math.min(0.43, h * 0.55), fr = Math.max(0.06, Math.min(0.3, sh - 0.08)), lg = Math.max(0.02, Math.min(0.145, fr - 0.06)), aw = Math.min(0.14, w * 0.12), ah = Math.max(fr + 0.04, Math.min(0.63, h - 0.1));
    var bt = Math.min(0.14, d * 0.16), zbf = -d / 2 + bt, bhTop = Math.min(h - 0.06, Math.max(ah + 0.04, sh + (h - sh) * 0.68)), bh = Math.max(0.04, bhTop - fr);      // 404번: 카우치형도 전체 폭 수직 뒷틀 + 밀착형 테이퍼 쿠션
    var cx0 = s * (w / 2 - cwid / 2), restW = Math.max(0.1, w - aw - cwid), n = restW > 1.6 ? 3 : restW > 0.7 ? 2 : 1, cw = restW / n, sd = Math.max(0.04, d - bt - 0.004);
    var ch = Math.max(0.05, h - sh - 0.001), cdb = Math.min(0.20, sd * 0.30), cdt = Math.max(0.07, cdb * 0.58), i;
    A.box(w, Math.max(0.02, fr - lg), d, 0, (lg + fr) / 2, 0);
    A.box(cwid, Math.max(0.02, fr - lg), cd - d, cx0, (lg + fr) / 2, d / 2 + (cd - d) / 2);
    A.box(w, bh, bt, 0, fr + bh / 2, -d / 2 + bt / 2);
    A.box(aw, Math.max(0.02, ah - fr), Math.max(0.04, d - bt), -s * (w / 2 - aw / 2), fr + Math.max(0.02, ah - fr) / 2, zbf + Math.max(0.04, d - bt) / 2);
    var x0 = -s * (w / 2 - aw);      // 팔걸이 안쪽에서 카우치 쪽으로
    for (i = 0; i < n; i++) {
      var cx = x0 + s * cw * (i + 0.5);
      A.box(cw - 0.012, Math.max(0.02, sh - fr), sd, cx, (fr + sh) / 2, zbf + 0.002 + sd / 2, { c: 'soft' });
      A.add(sofaBackGeo(cw - 0.014, ch, cdb, cdt), cx, sh + 0.001, zbf + 0.002, { c: 'soft' });
    }
    var csd = Math.max(0.04, cd - bt - 0.004);
    A.box(cwid - 0.012, Math.max(0.02, sh - fr), csd, cx0, (fr + sh) / 2, zbf + 0.002 + csd / 2, { c: 'soft' });
    A.add(sofaBackGeo(cwid - 0.014, ch, cdb, cdt), cx0, sh + 0.001, zbf + 0.002, { c: 'soft' });
    A.seam(cx0 - cwid / 2 + 0.01, sh + 0.001, d / 2 + 0.05, cx0 + cwid / 2 - 0.01, sh + 0.001, d / 2 + 0.05);      // 카우치 방석 이음선
    var lx = w / 2 - 0.07, lz = d / 2 - 0.07;
    [[-lx, -lz], [lx, -lz], [0, -lz], [-s * lx, lz], [s * (w / 2 - cwid + 0.07), lz], [s * lx, cd - d / 2 - 0.07], [s * (w / 2 - cwid + 0.07), cd - d / 2 - 0.07]].forEach(function (p) { A.leg(p[0], p[1], lg, 0.017); });
    A.sh(w, d, 0, 0).sh(cwid, cd - d, cx0, d / 2 + (cd - d) / 2);
  }
  // 소파 · 낮은 모듈형 — 바닥에 붙은 낮은 덩어리 · 밀착형 등받이 쿠션 (404번: 뒷틀 관통·방석 들뜸 해소)
  function sofaLow(A, it) {
    var w = it.w, d = it.d, h = it.h, aw = Math.min(0.22, w * 0.14), bt = Math.min(0.22, d * 0.24), ft = Math.min(0.6, h - 0.05), sh = Math.min(0.43, ft - 0.1), fr = Math.min(0.3, sh - 0.06), n = w > 2.5 ? 4 : w > 1.6 ? 3 : 2, iw = w - 2 * aw, cw = iw / n, zbf = -d / 2 + bt, sd = Math.max(0.04, d - bt - 0.004), ch = Math.max(0.05, h - sh - 0.001), cdb = Math.min(0.21, sd * 0.30), cdt = Math.max(0.09, cdb * 0.64), i, cx;
    A.box(w - 0.1, 0.025, d - 0.1, 0, 0.0125, 0, { c: 'leg' });
    A.box(w, fr - 0.025, d, 0, 0.025 + (fr - 0.025) / 2, 0, { c: 'back' });
    A.box(w, ft - fr, bt, 0, fr + (ft - fr) / 2, -d / 2 + bt / 2, { c: 'back' });
    [-1, 1].forEach(function (s) { A.box(aw, ft - fr, Math.max(0.04, d - bt), s * (w / 2 - aw / 2), fr + (ft - fr) / 2, zbf + Math.max(0.04, d - bt) / 2, { c: 'back' }); });
    for (i = 0; i < n; i++) {
      cx = -iw / 2 + cw * (i + 0.5);
      A.box(cw - 0.014, sh - fr, sd, cx, (fr + sh) / 2, zbf + 0.002 + sd / 2, { c: 'soft' });
      A.add(sofaBackGeo(cw - 0.018, ch, cdb, cdt), cx, sh + 0.001, zbf + 0.002, { c: 'soft' });
    }
  }
  // 소파 · 1인 라운지 체어 — 벌어진 가는 다리 · 방석에 맞물린 기운 등받이 · 앞뒤 팔걸이 기둥 (404번)
  function sofaLounge(A, it) {
    var w = it.w, d = it.d, h = it.h, sy = 0.3, sh = Math.min(0.43, h * 0.58), a = 0.22, ca = Math.cos(a), sa = Math.sin(a), bt = 0.095, bh = Math.max(0.18, (h - sh + 0.03) / ca);
    var seatBackZ = 0.04 - (d - 0.2) / 2, bcz = seatBackZ - (bh / 2) * sa + (bt / 2) * ca + 0.015, bcy = sh - 0.02 + (bh / 2) * ca + (bt / 2) * sa;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.rod(s[0] * (w / 2 - 0.02), 0, s[1] * (d / 2 - 0.02), s[0] * (w / 2 - 0.08), sy, s[1] * (d / 2 - 0.1), 0.016, { c: 'leg' }); });
    A.box(w - 0.1, 0.06, d - 0.14, 0, sy + 0.02, 0.01, { c: 'leg' });
    A.box(w - 0.14, sh - sy - 0.04, d - 0.2, 0, sy + 0.05 + (sh - sy - 0.04) / 2, 0.04, { c: 'soft' });
    A.box(w - 0.14, bh, bt, 0, bcy, bcz, { rx: -a, c: 'soft' });
    [-1, 1].forEach(function (s) {
      A.box(0.045, 0.035, d - 0.16, s * (w / 2 - 0.035), 0.57, 0.01, { c: 'leg' });
      A.rod(s * (w / 2 - 0.035), sy, d / 2 - 0.1, s * (w / 2 - 0.035), 0.555, d / 2 - 0.1, 0.012, { c: 'leg' });
      A.rod(s * (w / 2 - 0.035), sy, -d / 2 + 0.12, s * (w / 2 - 0.035), 0.555, -d / 2 + 0.12, 0.012, { c: 'leg' });
    });
  }
  // 소파 테이블 · 원형 2단(Ø70 + Ø50) · 타원 · 직사각(아래 선반)
  function ctNest(A, it) {
    var k = it.w / 1.05, hb = it.h, hs = hb - 0.055, rb = 0.35 * k, rs = 0.25 * k, xb = -0.175 * k, xs = 0.275 * k, zs = 0.08;
    A.cyl(rb, rb, 0.025, xb, hb - 0.0125, 0);
    [0, 1, 2].forEach(function (i) { var a = i / 3 * Math.PI * 2 + 0.5; A.rod(xb + Math.cos(a) * rb * 0.72, 0, Math.sin(a) * rb * 0.72, xb + Math.cos(a) * rb * 0.62, hb - 0.025, Math.sin(a) * rb * 0.62, 0.01, { c: 'leg' }); });
    A.cyl(rs, rs, 0.022, xs, hs - 0.011, zs);
    [0, 1, 2].forEach(function (i) { var a = i / 3 * Math.PI * 2 + 1.3; A.rod(xs + Math.cos(a) * rs * 0.75, 0, zs + Math.sin(a) * rs * 0.75, xs + Math.cos(a) * rs * 0.65, hs - 0.022, zs + Math.sin(a) * rs * 0.65, 0.009, { c: 'leg' }); });
    A.sh(rb * 2.1, rb * 2.1, xb, 0).sh(rs * 2.1, rs * 2.1, xs, zs, 0.8);
  }
  function ctOval(A, it) {
    var w = it.w, d = it.d, h = it.h;
    A.ell(w, d, 0.03, 0, h - 0.015, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.rod(s[0] * w * 0.3, 0, s[1] * d * 0.27, s[0] * w * 0.27, h - 0.03, s[1] * d * 0.22, 0.014, { c: 'leg' }); });
  }
  function ctRect(A, it) {
    var w = it.w, d = it.d, h = it.h, e = 0.028;
    A.box(w, 0.03, d, 0, h - 0.015, 0);
    A.box(w - 0.08, 0.018, d - 0.08, 0, 0.1, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { A.box(e, h - 0.03, e, s[0] * (w / 2 - 0.03), (h - 0.03) / 2, s[1] * (d / 2 - 0.03), { c: 'leg' }); });
  }
  // 수납장 · 벽에 띄운 거실장(바닥에서 15 cm) · 다리형 거실장 · 붙박이장(천장까지) · 화장대(둥근 거울 Ø55)
  function cabFloat(A, it) {
    var w = it.w, d = it.d, h = it.h, y0 = 0.15, z = d / 2 + 0.001;
    A.box(w, h, d, 0, y0 + h / 2, 0);
    doorLines(A, w, y0 + 0.008, y0 + h - 0.008, z, Math.max(2, Math.round(w / 0.6)));
    A.sh(w, d, 0, 0, 0.55);
  }
  function cabLeg(A, it) {
    var w = it.w, d = it.d, h = it.h, lg = Math.min(0.15, h * 0.3), z = d / 2 + 0.001, top = 0.022;
    A.box(w - 0.02, h - lg - top, d - 0.02, 0, lg + (h - lg - top) / 2, 0);
    A.box(w, top, d, 0, h - top / 2, 0);
    legs4(A, w, d, 0.06, 0.05, lg, 0.014);
    var yd = h - top - 0.1;
    A.seam(-w / 2 + 0.01, yd, z - 0.01, w / 2 - 0.01, yd, z - 0.01);
    doorLines(A, w - 0.02, lg + 0.008, yd, z - 0.01, Math.max(2, Math.round(w / 0.5)));
    doorLines(A, w - 0.02, yd, h - top - 0.006, z - 0.01, 2);
  }
  function cabTall(A, it) {
    var w = it.w, d = it.d, h = it.h, z = d / 2 + 0.001;
    A.box(w, h - 0.06, d, 0, 0.06 + (h - 0.06) / 2, 0);
    A.box(w - 0.02, 0.06, d - 0.04, 0, 0.03, -0.02, { c: 'back' });
    doorLines(A, w, 0.07, h - 0.01, z, Math.max(2, Math.round(w / 0.5)));
  }
  function cabVanity(A, it) {
    var w = it.w, d = it.d, h = it.h, z = d / 2 + 0.001, r = 0.275;
    A.box(w, h - 0.05, d, 0, 0.05 + (h - 0.05) / 2, 0);
    A.box(w - 0.04, 0.05, d - 0.04, 0, 0.025, -0.01, { c: 'leg' });
    A.seam(-w / 2 + 0.01, h - 0.16, z, w / 2 - 0.01, h - 0.16, z).seam(-w / 2 + 0.01, h * 0.45, z, w / 2 - 0.01, h * 0.45, z).seam(0, h - 0.16, z, 0, h - 0.008, z);
    A.box(0.04, 0.12, 0.04, 0, h + 0.06, -d / 2 + 0.06, { c: 'leg' });
    A.cyl(r, r, 0.02, 0, Math.max(h + 0.12 + r, 1.33 - r), -d / 2 + 0.06, { rx: Math.PI / 2, c: 'mirror' });
  }
  // 침대 · 호텔식 — 넓은 머리판(높이 110) + 양옆 협탁 42. 앱에서는 폭(it.w)이 협탁까지(퀸 155 + 협탁 둘 = 241) — 폭이 1.9 m보다 좁으면(잰 침대) 협탁 없이 넓은 머리판만
  function bedHotel(A, it) {
    var w = it.w, d = it.d, h = it.h, ns = w >= 1.9 ? 0.42 : 0, mw = ns ? w - 2 * ns - 0.02 : w, back = -d / 2 + 0.08, top = Math.min(0.52, h * 0.55), fr = top * 0.58, nh = Math.min(0.48, h * 0.44);
    A.box(mw - 0.06, 0.04, d - 0.14, 0, 0.02, 0.05, { c: 'leg' });
    A.box(mw, fr - 0.04, d - 0.08, 0, 0.04 + (fr - 0.04) / 2, 0.04);
    A.box(mw - 0.04, top - fr, d - 0.14, 0, fr + (top - fr) / 2, 0.05, { c: 'linen' });
    A.box(w, h, 0.08, 0, h / 2, -d / 2 + 0.04);
    if (ns) [-1, 1].forEach(function (s) {
      var x = s * (mw / 2 + ns / 2 + 0.01), z = back + 0.195;
      A.box(ns, nh, 0.39, x, nh / 2, z);
      A.seam(x - ns / 2 + 0.01, nh * 0.625, z + 0.196, x + ns / 2 - 0.01, nh * 0.625, z + 0.196);
    });
    furPillows(A, mw, d, top, 2, back);
    furDuvet(A, mw - 0.04, d, top);
  }
  // 침대 · 낮은 패밀리형 — 바닥에 낮게 · 세 면 가드(패밀리는 퀸 + 슈퍼싱글 두 매트리스)
  function bedLow(A, it) {
    var w = it.w, d = it.d, h = it.h, back = -d / 2 + 0.1, top = Math.min(0.3, h * 0.6), fam = w > 2.2, gh = Math.min(0.42, h - 0.05);
    A.box(w, 0.095, d, 0, 0.0475, 0);
    if (fam) { var q = w * 1.53 / 2.64; A.box(q - 0.06, top - 0.095, d - 0.14, -w / 2 + 0.04 + q / 2 - 0.03, 0.095 + (top - 0.095) / 2, 0.04, { c: 'linen' }); A.box(w - q - 0.06, top - 0.095, d - 0.14, w / 2 - 0.04 - (w - q) / 2 + 0.03, 0.095 + (top - 0.095) / 2, 0.04, { c: 'linen' }); }
    else A.box(w - 0.08, top - 0.095, d - 0.14, 0, 0.095 + (top - 0.095) / 2, 0.04, { c: 'linen' });
    A.box(w, h, 0.1, 0, h / 2, -d / 2 + 0.05, { c: 'soft' });
    [-1, 1].forEach(function (s) { A.box(0.04, gh, d - 0.1, s * (w / 2 - 0.02), gh / 2, 0.05); });
    furPillows(A, fam ? w * 0.58 : w, d, top, 2, back);
    if (fam) furPillows(A, w * 0.3, d, top, 1, back);
    A.seam(-w / 2 + 0.04, h * 0.62, -d / 2 + 0.101, w / 2 - 0.04, h * 0.62, -d / 2 + 0.101);
  }
  // 식탁 · 원형(가운데 기둥 · 둥근 받침) · 타원(판 다리 둘)
  function tblRound(A, it) {
    var r = it.w / 2, h = it.h;
    A.cyl(r, r, 0.018, 0, h - 0.009, 0, { seg: 48 });
    A.cyl(0.045, 0.05, h - 0.04, 0, 0.02 + (h - 0.04) / 2, 0, { c: 'leg' });
    A.cyl(0.3, 0.3, 0.02, 0, 0.01, 0, { c: 'leg', seg: 40 });
  }
  function tblOval(A, it) {
    var w = it.w, d = it.d, h = it.h;
    A.ell(w, d, 0.025, 0, h - 0.0125, 0);
    [-1, 1].forEach(function (s) { A.box(0.04, h - 0.025, d * 0.58, s * w * 0.3, (h - 0.025) / 2, 0, { c: 'leg' }); });
  }
  // 의자 · 둥근 팔걸이 의자 — 팔걸이가 둥글게 이어짐(앉는 높이 45 · 팔걸이 64)
  function chRound(A, it) {
    var w = it.w, d = it.d, sh = Math.min(0.45, it.h * 0.59), ah = Math.min(0.64, it.h - 0.02), rr = w / 2 - 0.03;
    A.box(w - 0.06, 0.03, d - 0.04, 0, sh - 0.015, 0.01, { c: 'soft' });
    legs4(A, w - 0.02, d, 0.04, 0.04, sh - 0.03, 0.015);
    A.add(new THREE.TorusGeometry(rr, 0.014, 8, 32, Math.PI), 0, ah, -0.02, { rx: -Math.PI / 2, c: 'leg' });
    [-1, 1].forEach(function (s) { A.rod(s * rr, sh, -0.02, s * rr, ah, -0.02, 0.011, { c: 'leg' }); });
    [0.3, 0.5, 0.7].forEach(function (k) { var a = Math.PI * k; A.rod(Math.cos(a) * rr, sh, -0.02 - Math.sin(a) * rr * 0.92, Math.cos(a) * rr, ah, -0.02 - Math.sin(a) * rr, 0.008, { c: 'leg' }); });
  }
  // 책상 · 서랍 붙은 책상(한쪽 서랍통) · 책장 붙은 학생 책상(책상 72 위로 선반, 전체 170 — 잰 책상이 1.2 m보다 낮으면 가는 네 다리 모양으로)
  function deskDrawer(A, it) {
    var w = it.w, d = it.d, h = it.h, t = 0.028, pw = 0.4, px = w / 2 - pw / 2 - 0.01, z = d / 2 - 0.02 + 0.001;
    A.box(w, t, d, 0, h - t / 2, 0);
    A.box(pw, h - t, d - 0.04, px, (h - t) / 2, -0.02);
    [0.36, 0.56].forEach(function (k) { A.seam(px - pw / 2 + 0.01, h * k, z, px + pw / 2 - 0.01, h * k, z); });
    [-1, 1].forEach(function (s) { A.box(0.025, h - t, 0.025, -w / 2 + 0.03, (h - t) / 2, s * (d / 2 - 0.03), { c: 'leg' }); });
  }
  function deskHutch(A, it) {
    var w = it.w, d = it.d, h = it.h, t = 0.025, dh = Math.min(0.8, Math.max(0.6, h - 0.985)), hd = 0.3, y0 = dh + 0.23;      // 358번: 책상 높이 = 전체 − 98.5 cm(규격 170.5 cm면 72 cm · 첫 선반 95 cm — 전과 같음). 폰에서 잰 책상 높이 그대로 그 위에 책장
    if (h < 1.2) { deskMin(A, it); return; }
    [-1, 1].forEach(function (s) { A.box(0.02, dh, d, s * (w / 2 - 0.01), dh / 2, 0); A.box(0.02, h - dh, hd, s * (w / 2 - 0.01), dh + (h - dh) / 2, -d / 2 + hd / 2); });
    A.box(w, t, d, 0, dh - t / 2, 0);
    A.box(w - 0.04, h - y0, 0.012, 0, y0 + (h - y0) / 2, -d / 2 + 0.006, { c: 'back' });
    A.box(w - 0.04, 0.02, hd, 0, h - 0.01, -d / 2 + hd / 2);
    [y0 + 0.25, y0 + 0.5].forEach(function (y) { if (y < h - 0.1) A.box(w - 0.04, 0.018, hd - 0.01, 0, y, -d / 2 + hd / 2); });
    A.box(w - 0.04, 0.018, hd, 0, y0, -d / 2 + hd / 2);
  }
  // 장식장 · 네모 칸 책장(33.5 cm 칸)
  function shelfCube(A, it) {
    var w = it.w, d = it.d, h = it.h, o = 0.04, t = 0.015, cols = Math.max(1, Math.round((w - 2 * o) / 0.335)), rows = Math.max(1, Math.round((h - 2 * o) / 0.335)), i;
    [-1, 1].forEach(function (s) { A.box(o, h, d, s * (w / 2 - o / 2), h / 2, 0); A.box(w - 2 * o, o, d, 0, s > 0 ? h - o / 2 : o / 2, 0); });
    for (i = 1; i < cols; i++) A.box(t, h - 2 * o, d - 0.004, -w / 2 + o + (w - 2 * o) * i / cols, h / 2, 0);
    for (i = 1; i < rows; i++) A.box(w - 2 * o, t, d - 0.004, 0, o + (h - 2 * o) * i / rows, 0);
  }
  // 393번: 에어컨 3종 — ① 타워형(LG 오브제 타워: 둥근 모서리 슬림 바디 + 상부 양쪽 세로 토출구 슬릿 + LED 표시부 + 상하 분할) ② 벽걸이형(84×20×31 cm, 벽 상단 장착) ③ 천장형(LG 1-Way 148×50 / 120×50 cm)
  function acTower(A, it) {
    var w = it.w, d = it.d, h = Math.max(0.25, it.h), baseH = Math.min(0.022, h * 0.12), bodyH = Math.max(0.12, h - baseH - 0.008), r = Math.min(w, d) * 0.15, z = d / 2 + 0.002;
    A.box(w - 0.024, baseH, d - 0.024, 0, baseH / 2, 0, { c: 'leg' });
    A.add(new THREE.ExtrudeGeometry(acRR(Math.max(0.06, w - 0.006), Math.max(0.06, d - 0.006), r), { depth: bodyH, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1, curveSegments: 8 }), 0, h - 0.004, 0, { rx: Math.PI / 2 });
    var yDiv = Math.max(baseH + 0.06, h * 0.36);
    var slitH = Math.max(0.10, h * 0.52), slitW = clamp(w * 0.072, 0.020, 0.036), slitX = w / 2 - Math.max(0.038, w * 0.125), slitY = yDiv + (h - yDiv) * 0.50;
    [-1, 1].forEach(function (s) {
      A.box(slitW, slitH, 0.008, s * slitX, slitY, d / 2 + 0.001, { c: 'vent' });
      A.seam(s * slitX, slitY - slitH * 0.45, d / 2 + 0.006, s * slitX, slitY + slitH * 0.45, d / 2 + 0.006);
    });
    // 상단 중앙 디지털 온도 표시부
    A.box(Math.min(0.052, w * 0.15), 0.020, 0.003, 0, yDiv + (h - yDiv) * 0.72, z + 0.001, { c: 'led' });
    // 상·하단 패널 분할선(앞면 + 양쪽 측면 · 베벨 포함 외면 바깥 2mm)
    A.seam(-w / 2 + r * 0.5, yDiv, z, w / 2 - r * 0.5, yDiv, z);
    A.seam(-w / 2 - 0.002, yDiv, -d / 2 + r, -w / 2 - 0.002, yDiv, d / 2 - r);
    A.seam(w / 2 + 0.002, yDiv, -d / 2 + r, w / 2 + 0.002, yDiv, d / 2 - r);
  }
  function acWall(A, it) {
    var w = it.w, d = it.d, h = Math.min(Math.max(0.18, it.h), Math.min(0.45, Math.max(0.20, R.H - 0.50)));      // 393번: 스탠드 실측 치수(1.9m)에서 전환해도 천장 관통 방지
    var yTop = Math.min(R.H - 0.16, 2.26), y0 = Math.max(0.45, yTop - h);
    var uh = h * 0.76, lh = h - uh;
    A.box(w, uh, d, 0, y0 + lh + uh / 2, 0);
    A.box(w - 0.010, lh, d * 0.84, 0, y0 + lh / 2, -d * 0.08, { c: 'soft' });
    // 전면 하단 가로 토출구(어두운 홈) + 열린 풍향 날개(베인)
    A.box(w * 0.88, Math.max(0.032, h * 0.14), 0.016, 0, y0 + lh * 0.62, d * 0.41, { c: 'vent' });
    A.box(w * 0.85, 0.013, 0.034, 0, y0 + lh * 0.36, d * 0.44, { rx: 0.36, c: 'soft' });
    // 상단 흡입 그릴 + 전면 우측 표시창 + 전면 수평 분할선
    A.box(w * 0.84, 0.006, d * 0.42, 0, y0 + h + 0.001, -d * 0.12, { c: 'grill' });
    A.box(0.056, 0.022, 0.004, w * 0.32, y0 + h * 0.50, d / 2 + 0.002, { c: 'vent' });
    A.seam(-w / 2 + 0.012, y0 + lh + 0.008, d / 2 + 0.002, w / 2 - 0.012, y0 + lh + 0.008, d / 2 + 0.002);
    A.nosh = true;
  }
  function acCeil(A, it) {
    var w = it.w, d = it.d, t = Math.max(0.024, Math.min(0.045, it.h || 0.032)), yb = R.H - t, r = Math.min(w, d) * 0.11;
    // 천장 밀착 둥근 모서리 1-Way 판넬(LG 휘센 스타일)
    A.add(new THREE.ExtrudeGeometry(acRR(w, d, r), { depth: t, bevelEnabled: false, curveSegments: 8 }), 0, R.H, 0, { rx: Math.PI / 2 });
    // 앞쪽 긴 1-Way 어두운 토출구 홈 + 중앙 흰색 풍향 날개(베인)
    var vz = d * 0.25;
    A.box(w * 0.84, 0.005, d * 0.20, 0, yb - 0.0015, vz, { c: 'vent' });
    A.box(w * 0.80, 0.007, d * 0.11, 0, yb - 0.0055, vz, { rx: 0.20, c: 'soft' });
    // 뒤쪽 가로 흡입 그릴 + 촘촘한 그릴 줄 + 중앙 분할선 + 우측 상태 표시등
    var gz = -d * 0.21, gw = w * 0.82, gd = d * 0.28;
    A.box(gw, 0.004, gd, 0, yb - 0.001, gz, { c: 'grill' });
    for (var gi = -2; gi <= 2; gi++) {
      var lz = gz + gi * (gd * 0.18);
      A.seam(-gw * 0.48, yb - 0.004, lz, gw * 0.48, yb - 0.004, lz);
    }
    A.seam(-w * 0.44, yb - 0.002, 0.01, w * 0.44, yb - 0.002, 0.01);
    A.box(0.020, 0.004, 0.012, w * 0.41, yb - 0.002, d * 0.12, { c: 'vent' });
    A.nosh = true;
  }
  // TV · 벽걸이(두께 2.8, 바닥에서 62 — 밑에 수납장이 있으면 그 위 12 cm) · 받침 스탠드(거실장 위 · 가운데 받침) · 이동식(둥근 받침 27인치 · 네 발 이젤 55인치). 화면은 늘 짙은 회색
  function tvPanel(A, w, h, y0, z0, t) {
    A.box(w, h, t, 0, y0 + h / 2, z0);
    A.box(w - 0.012, h - 0.012, 0.002, 0, y0 + h / 2, z0 + t / 2 + 0.001, { c: 'screen' });
  }
  function tvWall(A, it) { var y0 = Math.min(Math.max(0.62, (it.sup || 0) + 0.12), R.H - it.h - 0.05); tvPanel(A, it.w, it.h, y0, -it.d / 2 + 0.014 + 0.005, 0.028); A.nosh = true; }
  function tvStand(A, it) {
    var w = it.w, h = it.h, sup = it.sup || 0;
    A.box(0.417, 0.02, 0.301, 0, sup + 0.01, 0, { c: 'leg' });
    A.box(0.06, 0.16, 0.03, 0, sup + 0.02 + 0.08, -0.04, { c: 'leg' });
    tvPanel(A, w, h, sup + 0.06, -0.02, 0.028);
    if (sup) A.nosh = true; else A.sh(0.5, 0.36, 0, 0, 0.7);
  }
  function tvMove(A, it) {
    var w = it.w, d = it.d, h = it.h;
    if (furOpt(it).k === 'easel') {
      var ph = 0.73, y0 = h - ph;
      A.box(w, ph, 0.06, 0, y0 + ph / 2, 0.03);
      A.box(w - 0.04, ph - 0.04, 0.002, 0, y0 + ph / 2, 0.061, { c: 'screen' });
      [-1, 1].forEach(function (s) { A.rod(s * (w / 2 - 0.1), 0, d / 2 - 0.05, s * (w / 2 - 0.14), y0 + 0.05, 0.03, 0.012, { c: 'leg' }); A.rod(s * (w / 2 - 0.14), 0, -d / 2 + 0.03, s * (w / 2 - 0.14), h - 0.02, -0.005, 0.012, { c: 'leg' }); });
    } else {
      var ph2 = 0.37;
      A.cyl(d / 2, d / 2, 0.03, 0, 0.015, 0, { c: 'leg', seg: 40 });
      A.cyl(0.018, 0.018, h - ph2 / 2 - 0.03, 0, 0.03 + (h - ph2 / 2 - 0.03) / 2, -0.02, { c: 'leg' });
      A.box(w, ph2, 0.04, 0, h - ph2 / 2, 0.01);
      A.box(w - 0.012, ph2 - 0.012, 0.002, 0, h - ph2 / 2, 0.031, { c: 'screen' });
    }
  }
  // 공기청정기 · 원통 2단(위에 둥근 바람판) · 네모 큐브(1단 · 2단)
  function purRound(A, it) {
    var r = it.w / 2, h = it.h, mid = h * 0.5;
    A.cyl(r, r, mid - 0.004, 0, (mid - 0.004) / 2, 0, { seg: 36 });
    A.cyl(r, r, h - 0.1 - mid - 0.004, 0, mid + 0.004 + (h - 0.1 - mid - 0.004) / 2, 0, { seg: 36 });
    A.cyl(r * 0.8, r * 0.8, 0.008, 0, mid, 0, { c: 'leg', seg: 36 });
    A.cyl(r * 0.78, r * 0.82, 0.1, 0, h - 0.05, 0, { c: 'trim', seg: 36 });
    A.ring(0, mid * 0.18, 0, r + 0.001, 'xz').ring(0, mid + (h - 0.1 - mid) * 0.82, 0, r + 0.001, 'xz');
  }
  function purCube(A, it) {
    var w = it.w, d = it.d, h = it.h, z = d / 2 + 0.001;
    A.box(w, h, d, 0, h / 2, 0);
    A.ring(0, h + 0.001, 0, Math.min(w, d) * 0.32, 'xz');
    if (h > 0.6) { A.seam(-w / 2, h / 2, z, w / 2, h / 2, z); A.ring(0, h / 2 + 0.002, 0, Math.min(w, d) * 0.32, 'xz'); }
    A.seam(-w / 2 + 0.04, 0.05, z, w / 2 - 0.04, 0.05, z);
  }
  // 냉장고 · 4도어 한 대 · 4도어 + 김치냉장고(57 : 43으로 나란히) / 의류관리기 — 문 하나 / 스탠드 · 위로 비추는 갓 · 버섯 갓 · 원뿔 갓
  function fridgeBody(A, w, d, h, x, doors) {
    var z = d / 2 + 0.001;
    A.box(w, h, d, x, h / 2, 0);
    A.box(w - 0.02, 0.06, 0.004, x, 0.03, z + 0.001, { c: 'back' });
    if (doors === 4) { var yb = h * 0.42; A.seam(x - w / 2 + 0.005, yb, z, x + w / 2 - 0.005, yb, z).seam(x, 0.07, z, x, h - 0.005, z); }
    else if (doors === 2) A.seam(x - w / 2 + 0.005, h * 0.37, z, x + w / 2 - 0.005, h * 0.37, z);      // 358번: 2도어 — 위 냉장 · 아래 냉동
    else { [0.36, 0.68].forEach(function (k) { A.seam(x - w / 2 + 0.005, h * k, z, x + w / 2 - 0.005, h * k, z); }); }
  }
  function fridge2d(A, it) { fridgeBody(A, it.w, it.d, it.h, 0, 2); }      // 358번: 2도어 한 대(4도어보다 좁고 낮은 집에 흔한 것)
  // 358번: 싱크대 · 대면형 — 방 가운데 쪽에 놓고 거실을 보며 설거지하는 조리대. 등(−z, 벽 쪽)이 서서 일하는 쪽(문 · 서랍선 · 개수대 · 수도꼭지), 앞(+z, 거실 쪽)은 가림벽
  //  it.h = 전체 높이(가림벽 위까지 — 커튼 앞 띠 셈도 이 높이). 상판은 가림벽이 있으면 15 cm 아래(1.0 m → 85 cm), '가림벽 없음'이면 상판이 맨 위
  function sinkFace(A, it) {
    var w = it.w, d = it.d, h = it.h, gw = !(it.si && it.si[1] === 1), ch = gw ? Math.max(0.6, h - 0.15) : h, lt = gw ? Math.min(0.2, d * 0.25) : 0, b = 0.08, t = 0.04, zb = -d / 2 - 0.001;
    A.box(w - 0.04, b, d - 0.06, 0, b / 2, 0, { c: 'back' });      // 안으로 들어간 받침
    A.box(w, ch - t - b, d, 0, b + (ch - t - b) / 2, 0);      // 몸통
    A.box(w + 0.02, t, d - lt + 0.01, 0, ch - t / 2, -lt / 2 - 0.005);      // 상판(서는 쪽으로 1 cm 내밂)
    if (gw) { A.box(w, h - ch + t - 0.03, lt, 0, ch - t + (h - ch + t - 0.03) / 2, d / 2 - lt / 2); A.box(w + 0.04, 0.03, lt + 0.04, 0, h - 0.015, d / 2 - lt / 2); }      // 가림벽 + 윗판
    var yd = ch - t - 0.16;
    doorLines(A, w, b + 0.01, yd, zb, Math.max(2, Math.round(w / 0.6)));
    A.seam(-w / 2 + 0.005, yd, zb, w / 2 - 0.005, yd, zb);
    doorLines(A, w, yd, ch - t - 0.008, zb, Math.max(2, Math.round(w / 0.8)));      // 서는 쪽 문 · 서랍
    var sw = Math.min(0.8, w * 0.33), sx = -w * 0.18, sd = Math.min(0.45, (d - lt) * 0.7), sz = -d / 2 + 0.06 + sd / 2, fz = sz + sd / 2 + 0.06;
    A.box(sw, 0.012, sd, sx, ch + 0.006, sz, { c: 'leg' });      // 개수대 자리
    A.rod(sx, ch, fz, sx, ch + 0.3, fz, 0.013, { c: 'leg' }).rod(sx, ch + 0.3, fz, sx, ch + 0.27, fz - 0.17, 0.011, { c: 'leg' });      // 수도꼭지 — 가림벽 쪽에서 서는 쪽으로 굽음
  }
  function fridge4(A, it) { fridgeBody(A, it.w, it.d, it.h, 0, 4); }
  function fridge2(A, it) { var a = it.w * 0.57, b = it.w - a - 0.006; fridgeBody(A, a, it.d, it.h, -it.w / 2 + a / 2, 4); fridgeBody(A, b, it.d, it.h, it.w / 2 - b / 2, 3); }
  function stylerBox(A, it) {
    var w = it.w, d = it.d, h = it.h, z = d / 2 + 0.001;
    A.box(w, h, d, 0, h / 2, 0);
    A.rect(-w / 2 + 0.012, 0.03, w / 2 - 0.012, h - 0.012, z);
    A.seam(-w / 2 + 0.012, h - 0.16, z, w / 2 - 0.012, h - 0.16, z);
  }
  function standUp(A, it) {
    var h = it.h;
    A.cyl(0.105, 0.105, 0.02, 0, 0.01, 0, { c: 'leg', seg: 32 });
    A.cyl(0.009, 0.009, h - 0.2, 0, 0.02 + (h - 0.2) / 2, 0, { c: 'leg', seg: 10 });
    A.cyl(0.12, 0.035, 0.18, 0, h - 0.09, 0, { open: true, seg: 32, c: 'shade', side2: true });
    A.sh(0.3, 0.3, 0, 0, 0.7);
  }
  function standShade(A, it) {
    var h = it.h;
    if (furOpt(it).k === 'cone') {
      A.cyl(0.17, 0.17, 0.02, 0, 0.01, 0, { c: 'leg', seg: 32 });
      A.cyl(0.01, 0.01, h - 0.2, 0, 0.02 + (h - 0.2) / 2, 0, { c: 'leg', seg: 10 });
      A.cyl(0.045, 0.1575, 0.25, 0, h - 0.125, 0.05, { open: true, seg: 32, c: 'shade', rx: 0.35, side2: true });
      A.sh(0.38, 0.38, 0, 0, 0.7);
    } else {
      A.cyl(0.1725, 0.1725, 0.02, 0, 0.01, 0, { c: 'leg', seg: 32 });
      A.cyl(0.012, 0.012, h - 0.12, 0, 0.02 + (h - 0.12) / 2, 0, { c: 'leg', seg: 10 });
      var g = new THREE.SphereGeometry(0.25, 36, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.48, 1);
      A.add(g, 0, h - 0.12, 0, { c: 'shade', side2: true });
      A.sh(0.5, 0.5, 0, 0, 0.8);
    }
  }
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
    aircon: [{ n: '타워형', b: acTower, round: false, sizes: [[{ n: '기본', sub: '38 × 30 × 192 cm', w: 0.38, d: 0.30, h: 1.92 }]] },
      { n: '벽걸이형', b: acWall, round: false, wallHi: true, lift: 1.85, sizes: [[{ n: '6평형 84', sub: '84 × 20 × 31 cm', w: 0.84, d: 0.20, h: 0.31 }, { n: '7평형 80', sub: '80 × 24 × 31 cm', w: 0.80, d: 0.24, h: 0.31 }]] },
      { n: '천장형', b: acCeil, round: false, ceil: true, sizes: [[{ n: '거실 대형 148', sub: '148 × 50 cm', w: 1.48, d: 0.50, h: 0.032 }, { n: '방 중형 120', sub: '120 × 50 cm', w: 1.20, d: 0.50, h: 0.032 }]] }],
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
  function shapesOf(it) { return SHAPES[it.type] || SHAPE1; }
  function shIdx(it) {      // 고른 모양 — 없으면 0. 옛 방의 '사무 의자' 규격(또는 폰에서 잰 1 m 넘는 의자)은 사무 의자 모양
    var n = shapesOf(it).length, i = it.sh != null ? it.sh : it.type === 'chair' && ((it.si && it.si[0] === 1) || (it.m && it.m.h >= 1)) ? 2 : 0;
    return i >= 0 && i < n ? i : 0;
  }
  function shapeOf(it) { return shapesOf(it)[shIdx(it)]; }
  function sizesOf(it) { var s = shapeOf(it); return s.sizes || TYPES[it.type].sizes || []; }
  function defOf(it) { var s = shapeOf(it); return s.sizes ? (s.def || s.sizes.map(function () { return 0; })) : (TYPES[it.type].def || []); }
  function roundOf(it) { var s = shapeOf(it); return s.round != null ? s.round : !!TYPES[it.type].round; }
  function setShape(it, j) {      // 모양 바꾸기 — 규격으로 놓인 가구는 새 모양의 규격 가운데 지금 폭에 가장 가까운 것, 폰에서 잰 가구는 잰 치수 그대로 모양만
    var g0 = furNow(it), w = it.w, rows, b, o0 = shapeOf(it).off, o1;
    it.sh = j; rows = sizesOf(it); it.si = defOf(it).slice();
    o1 = shapeOf(it).off;      // 358번: 대면형으로 바꾸면 벽에서 1 m 띄우고(서서 일하는 통로), 일자형으로 돌아오면 다시 벽에 붙임. 돌린 가구(face)는 그 자리 그대로
    if (it.face == null && o1 != null && (it.gap || 0) < o1) it.gap = o1; else if (it.face == null && o0 != null && o1 == null) it.gap = 0;
    if (rows.length && rows[0][0].w != null) { b = 0; rows[0].forEach(function (o, i) { if (o.w != null && Math.abs(o.w - w) < Math.abs(rows[0][b].w - w) - 0.001) b = i; }); it.si[0] = b; }
    if (!it.m) it.hc = null;
    settleFur(it); furGlide(it, g0);
  }
  function tvSup(it) {      // TV 가운데 밑에 있는 수납장의 윗면 높이(없으면 0) — 받침 스탠드는 그 위에, 벽걸이는 그 위 12 cm부터. 붙박이장 · 1.2 m 넘는 장은 빼고
    var top = 0;
    S.items.forEach(function (o) {
      if (o.type !== 'cab' || o.ghost || shapeOf(o).tall) return;
      var b = furBox(o), t = o.h + (shapeOf(o).lift || 0);
      if (t <= 1.2 && it.x > b[0] && it.x < b[1] && it.z > b[2] && it.z < b[3]) top = Math.max(top, t);
    });
    return top;
  }
  var FURHATCH = hatchTex(); FURHATCH.repeat.set(5, 5);
  function buildFurs() { SUN.dirty = true;      // 351번: 모양 · 크기 · 색 · 고름 · 숨김이 그대로인 가구는 지은 것을 다시 쓰고 자리만 옮긴다(조각이 많아져 끌 때마다 다 짓지 않게). 싱크대는 창 자리를 따라 늘 새로
    var keep = [];
    S.items.forEach(function (it, i) {
      it.sup = it.type === 'tv' ? tvSup(it) : 0;      // 352번: TV 밑 수납장 윗면 높이
      it.gk1 = [it.type, i, Math.round(it.w * 1000), Math.round(it.d * 1000), Math.round(it.h * 1000), it.hex || '', it.ghost ? 1 : 0, S.hideFur || 0, S.sel && S.sel.fur === it.id ? 1 : 0, shIdx(it), (it.si || []).join(','), Math.round(it.sup * 1000), Math.round(R.H * 1000)].join('|');      // 352번: 모양 · 규격 칸 · TV 받침 높이 · 천장 높이(천장형 에어컨 · 붙박이장)도
      if (it.g && it.gk === it.gk1 && it.type !== 'sink') keep.push(it.g);
    });
    while (furRoot.children.length) { var g0 = furRoot.children[0]; furRoot.remove(g0); if (keep.indexOf(g0) < 0) g0.traverse(function (o) { if (o.geometry && o.geometry !== GSHGEO) o.geometry.dispose(); if (o.material && o.material.userData && o.material.userData.own) { o.material.dispose(); if (o.material.userData.sunT) o.material.userData.sunT.dispose(); } }); }      // 258번: 가구마다 만든 재료도 버린다(여닫기를 되풀이해도 쌓이지 않게) · 351번: 같이 쓰는 바닥 음영 판은 남김
    S.items.forEach(function (it, i) {
      var g = it.g;
      if (!(g && keep.indexOf(g) >= 0)) {
        g = new THREE.Group();
        var picked = S.sel && S.sel.fur === it.id, mats = {}, A = new Acc(), fb = shapeOf(it).b;      // 352번: 고른 모양(싱크대는 없음 → 지금 상자)
        var mat = function (c) {      // 403번: 가구·가전 MeshStandardMaterial PBR + 그림자 투과
          var key = c || 'main'; if (mats[key]) return mats[key];
          var hex = furCol(it.hex, c), rg = c === 'screen' ? 0.22 : (c === 'mirror' ? 0.14 : (c === 'leg' || c === 'trim' ? 0.38 : (c === 'soft' || c === 'linen' || c === 'back' || c === 'shade' ? 0.86 : 0.68)));
          var mt = c === 'leg' || c === 'trim' ? 0.35 : (c === 'mirror' ? 0.65 : 0.0);
          var m = hex ? new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: rg, metalness: mt, envMapIntensity: 0.65 }) : new THREE.MeshStandardMaterial({ color: 0xffffff, map: FURHATCH, roughness: 0.90, metalness: 0.0, envMapIntensity: 0.45, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.25 });
          m.transparent = !!it.ghost; m.opacity = it.ghost ? 0.3 : 1; m.visible = !S.hideFur; m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 1; m.userData.own = true;
          return (mats[key] = m);
        };
        it.n = 4 + i;
        var f3d = !S.hideFur && window.RedamFurn3D ? window.RedamFurn3D.build(THREE, renderer, it, { shIdx: shIdx(it), furOpt: furOpt(it), picked: picked, matFn: mat, fixedSlot: FURFIX, idMat: idMat(it.n), selMat: selMat, gshAt: gshAt, lift: shapeOf(it).lift || 0, roomH: R.H, sinkUpper: it.type === 'sink' && shIdx(it) === 0 ? partsOf(it).slice(3) : null, invalidate: function () { if (ALIVE) invalidate(); } }) : null;      // 409번 · 411번(결정 #670): 전체 15종(41모양) 정밀 3D 가구·가전 + 구석 그림자 + 공용 PBR 재질
        if (f3d) {
          g = f3d.g; it.meshes = f3d.meshes; it.is3d = true;
        } else {
          it.is3d = false; it.meshes = [];
          if (fb) fb(A, it); else partsOf(it).forEach(function (p) { A.box(p[0], p[1], p[2], p[3], p[4], p[5]); });
          A.p.forEach(function (p) {
            var m = new THREE.Mesh(p.g, mat(p.o.c));
            m.castShadow = !it.ghost && !S.hideFur; m.receiveShadow = !it.ghost && !S.hideFur;
            if (p.o.side2) { m.material = m.material.clone(); m.material.side = THREE.DoubleSide; m.material.userData.own = true; }
            m.position.set(p.x, p.y, p.z); if (p.o.q) m.quaternion.copy(p.o.q); else m.rotation.set(p.o.rx || 0, p.o.ry || 0, p.o.rz || 0);
            m.userData.fur = it.id;
            var fl = new THREE.LineSegments(new THREE.EdgesGeometry(p.g, 30), picked ? selMat : S.hideFur ? furBareMat : furLineMat); fl.renderOrder = 1; m.add(fl);      // 377번: 가구 면을 다 그린 뒤에 선      // 351번: 가구 선은 벽 선의 40%('선만 보기'에서는 면이 없으니 벽 선과 같게)
            var im = new THREE.Mesh(p.g, idMat(it.n)); im.layers.set(1); im.position.copy(m.position); im.quaternion.copy(m.quaternion);
            g.add(m, im); it.meshes.push(m);
          });
          if (A.s.length) { var sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(A.s, 3)); var sl = new THREE.LineSegments(sg, picked ? furSelSeam : furSeamMat); sl.renderOrder = 1; g.add(sl); }      // 377번: 면 다음에      // 나눔선(방석 · 문 · 서랍 · 이불)
          if (!S.hideFur && !it.ghost && !A.nosh) (A.shs.length ? A.shs : [[it.w, it.d, 0, 0, 1]]).forEach(function (s) { g.add(gshAt(s[0], s[1], s[2], s[3], s[4])); });      // 바닥 접지 음영(351번)
        }
        it.g = g; it.gk = it.gk1;
      }
      g.position.set(it.gx != null ? it.gx : it.x, 0, it.gz != null ? it.gz : it.z); g.rotation.y = it.rot; g.scale.y = it.grow != null ? it.grow : 1;
      furRoot.add(g);
    });
  }
  // 가장 가까운 벽에 등을 대고, 가까우면 벽에 붙는다
  function settleFur(it, how) {      // 307번(결정 #502) how: 'drag' 손으로 끄는 중(벽에서 5 cm 안이면 붙고, 멀면 그 거리 그대로) · 'add' 새로 놓을 때(전처럼 45 cm 안이면 붙음) · 없음(규격 · 방 크기가 바뀔 때 — 적어 둔 벽 거리 it.gap을 지킴)
    applySize(it);
    if (it.face != null) { if (how === 'drag' && backTouch(it)) it.face = null; else { faceAt(it); return; } }      // 344번: 돌린 가구는 그 방향 그대로 — 등 쪽 벽에 끌어 붙이면 다시 그 벽에 등을 대는 보통 가구로
    if (it.type === 'chair') { chairFace(it); return; }      // 342번: 의자는 벽에 등을 대지 않음
    var dist = [it.z + R.D / 2, R.W / 2 - it.x, R.D / 2 - it.z, it.x + R.W / 2], rots = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
    var best = 0, i; for (i = 1; i < 4; i++) if (dist[i] < dist[best]) best = i;
    var wall0 = it.wall;      // 307번: 등을 댄 벽이 바뀌면 벽 거리를 새로 잼
    if (it.wall == null || dist[best] < dist[it.wall] - 0.3) it.wall = best;
    it.rot = rots[it.wall];
    var along = it.wall === 0 || it.wall === 2; it.w = Math.min(it.w, (along ? R.W : R.D) - 0.1); it.d = Math.min(it.d, (along ? R.D : R.W) - 0.1); it.h = Math.min(it.h, R.H - 0.05);
    if (roundOf(it)) it.d = it.w;      // 352번: 둥근지는 모양마다(원통 에어컨 · 원형 식탁 · 원통 공기청정기 · 스탠드)
    var hx = along ? it.w / 2 : it.d / 2, hz = along ? it.d / 2 : it.w / 2, e = 0.02;
    it.x = clamp(it.x, -R.W / 2 + hx + e, R.W / 2 - hx - e); it.z = clamp(it.z, -R.D / 2 + hz + e, R.D / 2 - hz - e);
    var gapNow = [it.z + R.D / 2, R.W / 2 - it.x, R.D / 2 - it.z, it.x + R.W / 2][it.wall] - it.d / 2 - e;      // 307번: 벽에서 가구 등까지(붙으면 0)
    if (how === 'drag' || how === 'add' || it.gap == null || (wall0 != null && it.wall !== wall0)) it.gap = gapNow < (how === 'drag' ? 0.05 : 0.45) ? 0 : Math.round(gapNow * 100) / 100;      // 307번(결정 #502): 끄는 동안은 5 cm 안에서만 벽에 붙음 · 옛 저장본(gap 없음)은 전처럼 45 cm
    var g = it.gap + e;
    if (it.wall === 0) it.z = -R.D / 2 + it.d / 2 + g; else if (it.wall === 2) it.z = R.D / 2 - it.d / 2 - g;
    else if (it.wall === 1) it.x = R.W / 2 - it.d / 2 - g; else it.x = -R.W / 2 + it.d / 2 + g;
    it.x = clamp(it.x, -R.W / 2 + hx + e, R.W / 2 - hx - e); it.z = clamp(it.z, -R.D / 2 + hz + e, R.D / 2 - hz - e);      // 307번: 방이 줄어 벽 거리를 다 못 지키면 방 안에서 멈춤
    if (curClear(it)) { it.x = clamp(it.x, -R.W / 2 + hx + e, R.W / 2 - hx - e); it.z = clamp(it.z, -R.D / 2 + hz + e, R.D / 2 - hz - e); }      // 340번: 커튼 · 블라인드 앞은 비워 둠(밀려난 뒤에도 방 안)
  }
  // 340번: 가구가 커튼 · 블라인드에 닿지 않게 — 천이 걸린 벽 앞의 띠(천의 가로 × 벽에서 천 앞 + CURGAP)는 가구가 들어가지 않음.
  //  천의 아랫단이 가구 윗면보다 높으면(창 아래 기장 · 창턱 위 블라인드) 그 밑으로는 들어감 — 창 밑 책상 · 수납장 · 싱크대처럼
  var CURGAP = 0.06;      // 천 앞에서 가구까지 띄우는 거리(m, 시안 값)
  function curBands() {      // [벽, 가로 시작, 가로 끝(벽 위 자리), 벽에서 띠 끝까지, 천 아랫단 높이]
    var out = [], k = kindNow();
    if (!A.win || !k || !WINS.length) return out;      // 창을 확인하기 전에는 천이 없음
    if (k === 'blind') WINS.forEach(function (w, j) { var b = BB(j); out.push([w.wall, b.cx - b.w / 2, b.cx + b.w / 2, b.zo + b.cd / 2 + CURGAP, b.bot]); });
    else groups().forEach(function (g) { var c = CB(g), rz = railZ(g.wall); out.push([g.wall, c.cx - c.cw / 2, c.cx + c.cw / 2, Math.max(rz.d, rz.s) + c.A + CURGAP, c.botY]); });
    return out;
  }
  function bandBox(b) {      // 띠 → 바닥 위 네모 [x0, x1, z0, z1] — 벽 0: 앞(z −) · 1: 오른쪽(x +, 벽 위 자리 = z) · 2: 뒤(z +, 자리 = −x) · 3: 왼쪽(x −, 자리 = −z)
    var W2 = R.W / 2, D2 = R.D / 2, a = b[1], c = b[2], d = b[3];
    return b[0] === 0 ? [a, c, -D2, -D2 + d] : b[0] === 1 ? [W2 - d, W2, a, c] : b[0] === 2 ? [-c, -a, D2 - d, D2] : [-W2, -W2 + d, -c, -a];
  }
  function curHit(it, push) {      // 가구가 천 앞 띠에 들어가 있나 — push면 벽에서 멀어지는 쪽으로 띠 밖까지 밀어냄
    var hit = false, sp = shapeOf(it), top = it.h + (sp.lift || 0);      // 352번: 벽에 띄운 거실장 · 벽걸이 TV는 떠 있는 만큼 윗면이 높음
    if (sp.ceil) return false;      // 352번: 천장형 에어컨은 커튼 앞 띠를 따지지 않음(커튼박스와 겹치는지 보려고 놓는 것)
    curBands().forEach(function (b) {
      if (b[4] >= top - 0.005) return;      // 천 아랫단이 가구보다 높음 → 밑으로 들어감
      var f = furBox(it), q = bandBox(b), k = 0.005;
      if (!(f[0] < q[1] - k && q[0] < f[1] - k && f[2] < q[3] - k && q[2] < f[3] - k)) return;
      hit = true; if (!push) return;
      if (b[0] === 0) it.z += q[3] - f[2]; else if (b[0] === 2) it.z -= f[3] - q[2]; else if (b[0] === 1) it.x -= f[1] - q[0]; else it.x += q[1] - f[0];
    });
    return hit;
  }
  function curClear(it) { return curHit(it, true); }
  // 342번: 의자는 놓은(끈) 자리 그대로 — 1.2 m 안의 가장 가까운 식탁 · 책상을 마주 보도록 돌고, 그 밑으로 밀어 넣을 수 있음(가구끼리 겹침 셈에서는 전부터 빠짐, 307번).
  //  마주 보는 변은 의자가 놓인 쪽(밑에 들어가 있으면 가장 얕게 들어간 변). 근처에 식탁 · 책상이 없으면 방 가운데를 봄. it.wall은 '등이 향한 쪽'(0 앞 · 1 오른쪽 · 2 뒤 · 3 왼쪽)으로만 씀
  function chairFace(it) {
    var rots = [0, -Math.PI / 2, Math.PI, Math.PI / 2], e = 0.02, hw = Math.max(it.w, it.d) / 2, near = null, nd = 1.2, side;
    it.x = clamp(it.x, -R.W / 2 + hw + e, R.W / 2 - hw - e); it.z = clamp(it.z, -R.D / 2 + hw + e, R.D / 2 - hw - e);
    S.items.forEach(function (o) {
      if (o === it || o.ghost || (o.type !== 'table' && o.type !== 'desk')) return;
      var b = furBox(o), d = Math.hypot(clamp(it.x, b[0], b[1]) - it.x, clamp(it.z, b[2], b[3]) - it.z);
      if (d < nd) { nd = d; near = b; }
    });
    if (near) {
      var out = [near[2] - it.z, it.x - near[1], it.z - near[3], near[0] - it.x];      // 식탁의 앞(z −) · 오른쪽 · 뒤 · 왼쪽 변 바깥으로 나간 거리 — 가장 큰 쪽에 의자가 있음
      side = 0; for (var i = 1; i < 4; i++) if (out[i] > out[side]) side = i;
      it.wall = [0, 1, 2, 3][side];      // 식탁 앞쪽에 있으면 등이 앞(0)을 향함 = 식탁을 봄
    } else it.wall = Math.abs(it.x) > Math.abs(it.z) ? (it.x > 0 ? 1 : 3) : (it.z > 0 ? 2 : 0);      // 방 가운데를 봄
    it.rot = rots[it.wall];
    if (curClear(it)) { it.x = clamp(it.x, -R.W / 2 + hw + e, R.W / 2 - hw - e); it.z = clamp(it.z, -R.D / 2 + hw + e, R.D / 2 - hw - e); }      // 340번 규칙 그대로: 커튼 앞은 비워 둠
  }
  // 344번: 돌리기 — 고른 가구 곁의 [돌리기]를 누를 때마다 90도씩. it.face = 등이 향한 쪽(0 앞 · 1 오른쪽 · 2 뒤 · 3 왼쪽, 돌리지 않았으면 없음)
  //  돌린 가구는 벽에 붙지 않고 놓인 자리 그대로 끌림(옆면이 벽에 닿아도 방향 그대로). 등 쪽 벽에 끌어 붙이면 보통 가구로 돌아감(벽 거리 · 커튼 규칙 그대로)
  function faceAt(it) {
    var rots = [0, -Math.PI / 2, Math.PI, Math.PI / 2], e = 0.02, al = it.face === 0 || it.face === 2;
    it.wall = it.face; it.rot = rots[it.face];
    it.w = Math.min(it.w, (al ? R.W : R.D) - 0.1); it.d = Math.min(it.d, (al ? R.D : R.W) - 0.1); it.h = Math.min(it.h, R.H - 0.05);
    if (roundOf(it)) it.d = it.w;      // 352번
    var hx = al ? it.w / 2 : it.d / 2, hz = al ? it.d / 2 : it.w / 2;
    it.x = clamp(it.x, -R.W / 2 + hx + e, R.W / 2 - hx - e); it.z = clamp(it.z, -R.D / 2 + hz + e, R.D / 2 - hz - e);
    if (curClear(it)) { it.x = clamp(it.x, -R.W / 2 + hx + e, R.W / 2 - hx - e); it.z = clamp(it.z, -R.D / 2 + hz + e, R.D / 2 - hz - e); }      // 340번: 커튼 앞은 비워 둠
  }
  function backTouch(it) {      // 등이 향한 쪽 벽에서 5 cm 안인지(끄는 손가락 자리 그대로)
    var b = furBox(it), k = 0.05;
    return [b[2] < -R.D / 2 + k, b[1] > R.W / 2 - k, b[3] > R.D / 2 - k, b[0] < -R.W / 2 + k][it.face];
  }
  function turnFur(it) {      // 오른쪽으로 90도(위에서 보아 시계 방향) — 자리는 그대로, 크기 바뀔 때처럼 부드럽게
    var g0 = furNow(it), f0 = it.face != null ? it.face : it.wall != null ? it.wall : 0;
    it.face = (f0 + 1) % 4; settleFur(it); furGlide(it, g0);
  }
  function furSpot(it) {      // 340번: 처음 놓일 때 다른 가구 · 천과 겹치면 빈 벽 자리를 찾음 — 처음 벽부터 옆 벽 · 맞은편 벽 차례로, 벽 가운데에서 양 끝으로 10 cm씩
    var w0 = it.wall == null ? 0 : it.wall, ws = [w0, (w0 + 1) % 4, (w0 + 3) % 4, (w0 + 2) % 4], o = { x: it.x, z: it.z, wall: it.wall, gap: it.gap };
    for (var i = 0; i < 4; i++) {
      var w = ws[i], n = Math.floor(wlen(w) / 2 / 0.1);
      for (var s = 0; s <= n; s++) for (var sg = -1; sg <= 1; sg += 2) {
        if (!s && sg > 0) continue;
        var u = sg * s * 0.1, p = w === 0 ? [u, -9] : w === 1 ? [9, u] : w === 2 ? [-u, 9] : [-9, -u];      // 벽 위 자리 u(벽 가운데 0) → 바닥 자리(벽 쪽 끝은 settleFur가 방 안으로)
        it.x = p[0]; it.z = p[1]; it.wall = w; it.gap = 0; settleFur(it);
        if (!furHits(it) && !curHit(it)) return true;
      }
    }
    for (var gx = -R.W / 2; gx <= R.W / 2 + 1e-6; gx += 0.1) for (var gz = -R.D / 2; gz <= R.D / 2 + 1e-6; gz += 0.1) { it.x = gx; it.z = gz; it.wall = null; it.gap = null; settleFur(it, 'add'); if (!furHits(it) && !curHit(it)) return true; }      // 벽에 빈 자리가 없으면 바닥 어디든 빈 곳
    it.x = o.x; it.z = o.z; it.wall = o.wall; it.gap = o.gap; settleFur(it); return false;      // 빈 자리가 없으면(좁은 방) 처음 자리 그대로
  }
  // 307번(결정 #502): 가구끼리 겹치지 않게 — 바닥에서 차지하는 네모로 셈. 의자는 식탁 · 책상 밑에 들어가므로 셈에서 뺌
  function furBox(o) { var al = o.wall === 0 || o.wall === 2, hx = (al ? o.w : o.d) / 2, hz = (al ? o.d : o.w) / 2; return [o.x - hx, o.x + hx, o.z - hz, o.z + hz]; }
  function furFree(o) { return o.type === 'chair' || o.type === 'tv' || !!shapeOf(o).ceil || !!shapeOf(o).wallHi; }      // 352번 · 393번: 의자 · TV · 천장형/벽걸이 에어컨은 바닥 겹침 셈에서 빠짐
  function furHits(it) {
    if (furFree(it)) return false;
    var a = furBox(it), k = 0.005;
    return S.items.some(function (o) { if (o === it || o.ghost || furFree(o)) return false; var b = furBox(o); return a[0] < b[1] - k && b[0] < a[1] - k && a[2] < b[3] - k && b[2] < a[3] - k; });
  }
  function addFur(type, x, z, m) {      // m: 폰에서 잰 것 { w, d, h, c(색) }
    var T = TYPES[type], it = { id: ++S.seq, type: type, w: T.w, h: T.h, d: T.d, si: (T.def || []).slice(), x: x == null ? T.at[0] : x, z: z == null ? T.at[1] : z, wall: null, rot: 0, hex: null, cn: null, m: null };
    if (T.win && x == null && WINS.length && A.win) { var w0 = WINS[S.wsel] || WINS[0], u0 = w0.x; it.x = [u0, 9, -u0, -9][w0.wall]; it.z = [-9, u0, 9, -u0][w0.wall]; }      // 344번: 싱크대는 고른 창 밑 가운데에서(벽 쪽 끝은 settleFur가 방 안으로)
    if (x == null && T.front) { var fo = S.items.filter(function (o) { return o.type === T.front && !o.ghost; })[0]; if (fo) { var fw = fo.face != null ? fo.face : fo.wall != null ? fo.wall : 0, fv = [[0, 1], [-1, 0], [0, -1], [1, 0]][fw], fk = fo.d / 2 + 0.4 + T.d / 2; it.x = fo.x + fv[0] * fk; it.z = fo.z + fv[1] * fk; it.face = fw; } }      // 352번: 소파 테이블은 소파 앞 40 cm에 소파와 같은 방향으로
    if (x == null && T.on) { var oo = S.items.filter(function (o) { return o.type === T.on && !o.ghost; })[0]; if (oo) { it.x = oo.x; it.z = oo.z; } }      // 352번: TV는 수납장(거실장) 자리 — 그 벽에 붙고, 받침 스탠드는 거실장 위에 올라감
    if (m) { it.m = { w: m.w, d: m.d, h: m.h }; if (m.c != null) { it.hex = FURCOLS[m.c].hex; it.cn = FURCOLS[m.c].name; } if (m.hex) { it.hex = m.hex; it.cn = m.cn || '측정한 색'; } }      // 폰 실측 4판은 잰 색을 hex로 보낸다
    settleFur(it, 'add');      // 307번: 새로 놓을 때는 45 cm 안이면 벽에 붙음
    if (x == null && (furHits(it) || curHit(it))) furSpot(it);      // 340번: 처음 놓일 때 다른 가구와 겹치면 빈 벽 자리로(전에는 가운데끼리 25 cm만 봐서 겹쳐 나옴)
    it.x0 = it.x; it.z0 = it.z; it.rot0 = it.rot || 0; it.gap0 = it.gap || 0;      // 417번: 처음 자리 기억
    S.items.push(it); it.grow = 0.001;
    tween(BMS || 450, function (k) { it.grow = Math.max(0.001, k); if (it.g) it.g.scale.y = it.grow; }, function () { it.grow = null; });      // 263번: 짓기는 0.9초
    return it;
  }

  // ───── 눈에 들어오는 넓이 — 눈높이 그림을 실제로 그려 칸을 센다 ─────
  function eyePos() { return new THREE.Vector3(0, 1.3, -R.D / 2 + Math.max(R.D + 1.2, R.W / 2 / Math.tan(36 * Math.PI / 180) + 0.2)); }      // 얕고 넓은 공간(베란다)은 창 벽이 다 보일 만큼 물러서서 본다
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
  function curtainTier() { return ZONE >= TIER[0] ? 0 : ZONE >= TIER[1] ? 1 : 2; }      // 큰 색 · 받치는 색 · 작은 색
  var TIER = [0.24, 0.13];
  function nearFur() {      // 커튼과 가까운 큰 가구 (넓이 × 가까움)
    var best = null, score = 0;
    S.items.forEach(function (it) { if (!it.hex) return; var sc = (SHARES['f' + it.id] || it.w * it.h * 0.01) / (1 + Math.hypot(it.x, it.z + R.D / 2) / 1.5); if (sc > score) { score = sc; best = it; } });
    return best;
  }
  // 아래쪽 색 — 바닥과 잰 가구를 눈높이에서 눈에 드는 넓이만큼 섞는다. 커튼은 위(벽)에서 아래(바닥 · 가구)까지 걸치므로 둘 사이를 잇는다
  function lowMass() {
    var F = lab(surfHex('floor')), wF = SHARES.floor || 0.25, L = F.L * wF, a = F.a * wF, b = F.b * wF, ws = wF, fw = 0;
    S.items.forEach(function (it) { var sh = it.hex ? SHARES['f' + it.id] || 0 : 0, c; if (!sh) return; c = lab(it.hex); L += c.L * sh; a += c.a * sh; b += c.b * sh; ws += sh; fw += sh; });
    return { lab: { L: L / ws, a: a / ws, b: b / ws }, fur: fw / ws };      // fur: 아래쪽에서 가구가 차지하는 몫
  }
  // 색 후보 — 커튼이 차지하는 넓이(자리)와 손님이 답한 느낌이 함께 정한다. 첫째가 권하는 색
  // ───── 걸린 원단(258번) — 앱에서 고른 원단 그대로 방에 건다. 시안의 색 후보 · 견본 원단 · 책자 번호는 뺐다 ─────
  function sheerHex() { return (LAYER.sheer && LAYER.sheer.hex) || SHEER0; }
  function curtainNow() {
    var k = roomReady() ? kindNow() : null; if (!k || k === 'sheer') return null;
    var f = k === 'blind' ? LAYER.blind : LAYER.drape;
    return f && f.hex ? { l: f.hex, r: f.hex } : null;      // 원단을 아직 안 골랐으면 빗금(모르는 색)
  }
  // ───── 그림에 반영 ─────
  function patchSet(fh, sh, dr, bl) {      // 381번: paintRoom에서 꺼낸 바닥 창빛 진하기(셈은 그대로). 인자가 없으면(openGeo) 스스로 읽음
    if (arguments.length === 0) { var k0 = roomReady() ? kindNow() : null; fh = surfHex('floor'); dr = k0 === 'double' || k0 === 'drape'; sh = k0 === 'double' || k0 === 'sheer'; bl = k0 === 'blind'; }
    var open = bl ? blOpen() : dr ? C.open : 1;      // 블라인드는 내려 있어도 살이 누우면 · 띠가 겹치면 빛이 든다(18판)
    PATCH0 = S.night || (fh == null && !BLD) || (SUN.on && !(GLW.on && sh)) ? 0 : SUN.on ? shPool(sh) : (bl && !QUICK ? 0.52 * open : 0.18 + 0.34 * open) * (sh ? 1 - 0.55 * LVA[lvNow()] * (1 - 0.8 * C.sopen) : 1) * (QUICK ? sun().p : ltSun()) * GLS.k; patchMat.opacity = PATCH0 * SUNK.k;      // 263번: 짓기에서는 바닥 색을 칠하기 전(빗금)에도 빛이 든다 — 방향을 확인한 만큼(SUNK)      // 바닥에 드는 빛 — 낮에만, 걷은 만큼, 창 방향만큼, 속커튼이 비치는 만큼
  }
  function paintRoom(anim) {
    var wh = surfHex('wall'), fh = surfHex('floor');
    WALLS.forEach(function (w) { w.p.set(wh, anim); });
    ceilP.set(wh, anim); floorP.set(fh, anim);
    var ready = roomReady(), k = ready ? kindNow() : null, cur = k ? curtainNow() : null;
    var dr = k === 'double' || k === 'drape', sh = k === 'double' || k === 'sheer', bl = k === 'blind', gon = GLS.k > 0.001, key, o;
    SHMATS.forEach(function (m) { tint(m, sheerHex(), anim); });
    tickMat.color.set(S.night ? 0xffffff : INK); tickMat.opacity = 0;      // 408번: 프레넬 유리 반사 적용으로 만화 빗금 숨김
    patchSet(fh, sh, dr, bl);      // 381번: 바닥 창빛 진하기 — 여닫을 때(openGeo)도 같은 셈을 부름
    for (key in POOL) {
      o = POOL[key];
      if (o.kind === 'glass') { o.m.visible = o.g.visible = o.t.visible = o.live && gon; if (o.portal) { o.portal.visible = o.live && gon; o.pSky.visible = o.live && gon; o.pRail.visible = o.live && gon && railOnNow(); o.pArch.visible = o.live && gon; portalRebuildMid(o); o.pMid.visible = o.live && gon && portalMidSpec().on; if (o.glRefl) o.glRefl.visible = o.live && gon; } }
      else if (o.kind === 'patch') o.m.visible = o.live && gon;
      else if (o.kind === 'set') {
        var odV = C.openDir === 'left' || C.openDir === 'right' ? C.openDir : 'both';
        o.l.m.visible = o.gl.visible = o.live && dr && odV !== 'right'; o.r.m.visible = o.gr.visible = o.live && dr && odV !== 'left'; o.rail.visible = o.live && dr; o.sh.visible = o.rail2.visible = o.gs.visible = o.live && sh; o.gs2.visible = o.live && sh && odV === 'both'; o.shId.visible = k === 'sheer'; o.zone.visible = o.live && !bl;      // 351·396번: 한 장 커튼은 해당 쪽만 표시
        o.l.p.set(o.live && dr && cur ? cur.l : null, anim); o.r.p.set(o.live && dr && cur ? cur.r : null, anim);
        if (o.live && dr && cur) {
          var dFab = LAYER.drape, dRec = PBR_OPT.recipeFromLayer(dFab, 'drape');
          var dSig = JSON.stringify([dRec.id, dRec.baseHex, dRec.surface, dRec.gloss, dRec.weave, dRec.optics, dRec.light]);
          [o.l, o.r].forEach(function (dp) {
            if (dp.pbrSig === dSig && dp.m.material && dp.m.material.userData.pbrManaged) return;
            if (dp.m.material && dp.m.material.userData.pbrManaged) dp.m.material.dispose();
            dp.m.material = PBR_OPT.createMat(dRec, { hasFoldAO: true }); dp.pbrSig = dSig;
          });
        } else {
          [o.l, o.r].forEach(function (dp) { if (dp.m.material !== dp.p.mat) { if (dp.m.material && dp.m.material.userData.pbrManaged) dp.m.material.dispose(); dp.m.material = dp.p.mat; dp.pbrSig = ''; } });
        }
        if (o.live && sh) {
          var sFab = LAYER.sheer || { hex: sheerHex(), name: '속커튼' }, sl0 = lvNow(), sRec = PBR_OPT.recipeFromLayer(sFab, 'sheer', sl0);
          var sSig = JSON.stringify([sRec.id, sRec.baseHex, sRec.weave, sRec.light]);
          if (o.shPbrSig !== sSig || !o.sh.material.userData.pbrManaged) {
            if (o.sh.material && o.sh.material.userData.pbrManaged) o.sh.material.dispose();
            o.sh.material = PBR_OPT.createMat(sRec, { hasFoldAO: true }); o.shPbrSig = sSig;
          }
        } else if (o.sh.material !== o.shBase) { if (o.sh.material && o.sh.material.userData.pbrManaged) o.sh.material.dispose(); o.sh.material = o.shBase; o.shPbrSig = ''; }
        if (o.shE) o.shE.visible = !(o.sh.material && o.sh.material.userData && o.sh.material.userData.pbrManaged);      // 419번: 광학 PBR 속지 중앙·가장자리 검은 윤곽선 제거
      } else {
        o.m.visible = o.cas.visible = o.zone.visible = o.live && bl; o.m2.visible = o.live && bl && o.band;
        o.p.set(o.live && bl && cur ? cur.r : null, anim); o.ps.set(o.live && bl && cur ? cur.r : null, anim);
        if (o.live && bl && cur) {
          var bFab = LAYER.blind, bCat = bkNow(), bRec = PBR_OPT.recipeFromLayer(bFab, bCat);
          var bSig = JSON.stringify([bRec.id, bRec.category, bRec.baseHex, bRec.weave, bRec.pat, bRec.surface, bRec.gloss, bRec.light]);
          if (o.pbrSig !== bSig) {
            o.pbrSig = bSig;
            if (SLAT[bCat]) {
              if (o.sm.material && o.sm.material.userData.pbrManaged) o.sm.material.dispose();
              o.sm.material = PBR_OPT.createMat(bRec, { hasFoldAO: false });
              if (o.m.material && o.m.material.userData.pbrManaged) { o.m.material.dispose(); o.m.material = o.p.mat; }
            } else {
              if (o.m.material && o.m.material.userData.pbrManaged) o.m.material.dispose();
              o.m.material = PBR_OPT.createMat(bRec, { hasFoldAO: false });
              if (o.sm.material && o.sm.material.userData.pbrManaged) o.sm.material.dispose();
              o.sm.material = K_BAND_COPY(bRec);
              if (o.mat2 && o.mat2.userData.pbrManaged) o.mat2.dispose();
              o.mat2 = PBR_OPT.createCombiSheerBandMat(bRec); o.m2.material = o.mat2; o.m4.material = o.mat2;
            }
          }
        } else {
          if (o.m.material && o.m.material.userData.pbrManaged) { o.m.material.dispose(); o.m.material = o.p.mat; }
          if (o.sm.material && o.sm.material.userData.pbrManaged) { o.sm.material.dispose(); o.sm.material = o.ps.mat; }
          if (o.mat2 && o.mat2.userData.pbrManaged) { o.mat2.dispose(); o.mat2 = o.mat2Base; o.m2.material = o.mat2; o.m4.material = o.mat2; }
          o.pbrSig = '';
        }
      }
    }
    function K_BAND_COPY(rec) { return PBR_OPT.createMat(rec, { hasFoldAO: false }); }
    paintSheer(); MAT.apply(); PBR_OPT.markShadowDirty(); ltAll();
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
  function paintBoard() {
    board.classList.toggle('show', roomReady());
    var list = slices(SHARES), cur = curtainNow(), seen = {};
    list.forEach(function (s) {
      var k = s.k, r = s.r, el = PIECES[k]; seen[k] = 1;
      if (!el) { el = PIECES[k] = document.createElement('i'); el.className = 'piece'; board.appendChild(el); }
      el.style.left = r[0] + '%'; el.style.top = r[1] + '%'; el.style.width = r[2] + '%'; el.style.height = r[3] + '%';
      var color = colorOf(k, cur);
      el.style.backgroundColor = color || 'transparent'; el.style.backgroundImage = color ? 'none' : 'var(--hatch)';
      el.className = 'piece' + (k === 'curtain' && color ? ' dot' : '');
    });
    Object.keys(PIECES).forEach(function (k) { if (!seen[k]) { PIECES[k].style.width = PIECES[k].style.height = '0'; PIECES[k].className = 'piece'; } });
  }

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
  function lvIcon(i) {      // 비침 단계의 작은 그림 — 창밖(예시 사진)을 그 단계만큼 흐리고 덮은 것
    return '<span class="lvi"><i class="scn" style="filter:blur(' + [0.2, 0.9, 2.4, 5][i] + 'px)"></i><i style="background:' + sheerHex() + ';opacity:' + LVA[i] + '"></i></span>';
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
  var GAP = '<i class="gap"></i>';

  // ───── 아래 선반(고르기) · 왼쪽 위 칸 ─────
  var traySig = '', shapeSig = '';
  function joinChips() {      // 같은 벽에 떨어진 창이 있을 때만: 커튼을 창마다 달지, 한 벌로 덮을지
    return groups(true).length > wallsUsed().length ? tapChip('join', 'n', '', '창마다', '', !C.join) + tapChip('join', 'y', '', '한 벌로', '', !!C.join) : '';
  }
  function stepHtml(k, v, lo, hi, nm) {      // − 값 + : 1 cm씩(누르고 있으면 이어서). k: w 가로 · h 세로
    return '<span class="stepper"><button type="button" class="pm' + (lo ? ' off' : '') + '" data-nudge="' + k + '" data-d="-1" data-g="−" aria-label="' + nm + ' 1 cm 줄이기"></button><span class="nm" data-nm="' + k + '">' + v + '</span><button type="button" class="pm' + (hi ? ' off' : '') + '" data-nudge="' + k + '" data-d="1" data-g="+" aria-label="' + nm + ' 1 cm 늘리기"></button></span>';
  }
  function slatNote() { var kn = bkNow(), b = POOL['b' + (S.wsel || 0)] || POOL.b0, n = b && b.nsl; return SLAT[kn] && n && (kn === 'wood' || (LAYER.blind && LAYER.blind.slat)) ? ' <span class="sln">날개 ' + slatMm(kn) + ' mm · ' + n + '장</span>' : ''; }      // 297번 · 415번: 고른 블라인드의 날개 장수
  function srow(k, body, cls) { return '<div class="srow' + (cls ? ' ' + cls : '') + '"><span class="k">' + k + '</span>' + body + '</div>'; }      // 장의 모양 한 줄 — 왼쪽에 이름, 오른쪽에 누르는 것
  function hemVal() {      // 밑단 줄에 적는 것 — 커튼은 바닥에서 뜬 거리 / 블라인드는 창턱이 있으면 창턱에서(창턱을 지나 내려오면 '창턱 아래'), 바닥까지 오는 창이면 바닥에서
    var hp = hemPt(); if (!hp) return null;
    if (hp.bl) { var q = BB(), w = WINS[q.j]; if (w.sill > 0.005) return q.bot >= w.sill - 0.0005 ? { k: '창턱에서', v: cm(q.bot - w.sill) } : { k: '창턱 아래', v: cm(w.sill - q.bot) }; }
    return { k: '바닥에서', v: cm(hp.gap) };
  }
  function sizeRows() {      // 고른 커튼 한 벌 · 고른 블라인드의 크기 — 가로 · 높이, 그 아래 밑단이 뜬 거리(누르면 밑단 앞으로 다가간다 — 17판: 머리의 '밑단'을 대신한다)
    var e = 0.0005, bl = kindNow() === 'blind', b = bl ? BB() : CB(), hp = hemVal(), on = S.view === 'hem', nm = on ? '밑단 가까이 보기 끝내기' : '밑단 가까이 보기', h;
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
    if (hp) h += '<button type="button" class="srow' + (on ? ' on' : '') + '" data-view="hem" aria-pressed="' + on + '" aria-label="' + nm + '" title="' + nm + '"><span class="k" data-nm="gk">' + hp.k + '</span><span class="v"><span data-nm="g">' + hp.v + '</span>&nbsp;cm</span><i class="ti">' + TI.zoom + '</i></button>';
    return h;
  }
  function partDone() { var k = kindNow(); return !!k && roomReady() && (k !== 'blind' || !!BK[bkNow()]); }      // 258번: 원단은 앱에서 고른 것 — 방이 지어지면 끝낼 수 있다      // 블라인드는 종류를 골라야 끝난다('잘 모르겠어요'는 방에서 걸어 보고 고른다)
  var laySig = '', kindSig = '';
  function layChip(key, name, cur) { return '<button type="button" class="chip nd' + (cur ? ' on' : '') + '" data-chip="layer" data-key="' + key + '"><span class="tx"><span class="nm">' + name + '</span></span></button>'; }
  // ───── 296번: 마무리(원단을 고른 뒤 앱이 엶, 결정 #493) — 선택에서 시작, 겉지는 주름 · 폭 수 대신 형상기억 · 리담 핏, 고를 때 본 후보를 눌러 바꿔 건다 ─────
  function finSetup(F) {
    var G = F.cands || {};
    FIN = { shape: !!F.shape, shapeLocked: !!F.shapeLocked, sshape: !!F.sshape, sshapeLocked: !!F.sshapeLocked, fit: !!F.fit, d: G.drape ? G.drape.list : [], s: G.sheer ? G.sheer.list : [], di: G.drape ? G.drape.at : -1, si: G.sheer ? G.sheer.at : -1 };      // 372번(결정 #590): 속지 형상기억(sshape) 따로
    FIN.d0 = FIN.di; FIN.s0 = FIN.si;
    var g1 = groups(); if (g1.length === 1 && F.pok > 0) szOf(gkey(g1[0])).pok = Math.min(POKMAX, Math.round(F.pok));      // 370번: 견적의 폭 수에서 시작(리담 핏 한 폭은 아래 줄이 더함) — 창 묶음이 여럿이면 입체 방 셈 그대로
    S.step = 'cur'; S.q = null; S.sel = null; S.view = 'eye'; V.t = 1; S.part = kindNow() === 'sheer' ? 'sheer' : 'drape';
    RISE.k = 1; GLS.k = 1;
    if (F.openDir === 'left' || F.openDir === 'right' || F.openDir === 'both') C.openDir = F.openDir;      // 396번: 한 장 커튼 여는 방식
    if (F.open != null && (kindNow() === 'drape' || kindNow() === 'double')) { C.open = clamp(+F.open, 0, 1); C.sopen = 0; }      // 395번(결정 #645)
    if (FIN.d[FIN.di]) LAYER.drape = gFab(FIN.d[FIN.di]);      // 이름을 후보 줄과 같게(색 이름 · 원단)
    if (FIN.fit) { FIN.fit = false; groups().forEach(function (g) { var z = szOf(gkey(g)); z.pok = Math.min(POKMAX, (z.pok != null ? z.pok : CB(g).pok) + 1); }); FIN.fit = true; }      // 리담 핏 = 한 폭 더 · 370번: 핏 바닥을 더하는 CB가 두 번 더하지 않게 잠깐 끄고 셈
  }
  function finCands(ly) {      // 이유 한 줄 + 후보 줄(겉지 세 자리 · 속지 네 폭 — 손님용 260번과 같은 값 · 같은 모양)
    if (!FIN || ly === 'blind') return '';
    var L = ly === 'sheer' ? FIN.s : FIN.d, at = ly === 'sheer' ? FIN.si : FIN.di, at0 = ly === 'sheer' ? FIN.s0 : FIN.d0, c = L[at];
    if (!L.length) return '';
    var row = L.length > 1 ? '<div class="fcand"><div class="gc">' + L.map(function (x, i) {
      var pic = ly === 'sheer' ? lvIcon(LVD[x.density] != null ? LVD[x.density] : 1) : '';
      return '<button type="button" class="' + (i === at ? 'on' : '') + (i === at0 ? ' was' : '') + '" data-fk="' + ly + '" data-fi="' + i + '" aria-label="' + esc(x.name) + '"' + (ly === 'drape' ? ' style="background:' + (hexOk(x.hex) || '#ddd') + '"' : '') + '>' + pic + '</button>';
    }).join('') + '</div></div>' : '';
    return (c && c.why ? '<p class="fsay">' + esc(c.why) + '</p>' : '') + row;
  }
  function finCand(ly, i) {
    var L = ly === 'sheer' ? FIN.s : FIN.d, c = L[i]; if (!c) return;
    if (ly === 'sheer') { FIN.si = i; LAYER.sheer = gFab(c); LAYER.sheer.name = String(c.name || '').split(' · ').slice(1).join(' · ') || c.name; if (LVD[c.density] != null) C.sl = LVD[c.density]; }
    else { FIN.di = i; LAYER.drape = gFab(c); }
    openGeo(); sharesDirty = true; render();      // 381번: 바꿔 건 원단의 모양 값(속지 무게 · 결, 겉지 암막 · 대폭)이 다르면 그 겹을 다시 지음
  }
  function finRows() {      // 겉커튼 마무리 — 마무리 화면(139번 · 212번 · 230번)과 같은 이름 · 같은 설명. 늘 형상인 원단은 '넣기'만(248번)
    var h = srow('형상기억', FIN.shapeLocked ? tapChip('fin', 'lock', '', '넣기', '', true) : tapChip('fin', 'shape0', '', '빼기', '', !FIN.shape) + tapChip('fin', 'shape1', '', '넣기', '', !!FIN.shape)) + '<p class="fsay">주름을 열로 잡아 두어 더 가지런하게 떨어집니다</p>';
    return h;      // 373번(결정 #591 · #593): 리담 핏 줄은 뺌 — 한 폭 더는 폭 수 +로(늘린 폭도 기본 값). 이미 리담 핏이 든 옛 견적은 FIN.fit이 그대로 따라감(줄만 없음)
  }
  function sfinRow(cls) {      // 374번: 주름 줄을 숨기면 이 줄이 맨 위('first')      // 372번(결정 #590): 속커튼 형상기억 — 겉커튼과 따로(같은 이름 · 같은 설명). 늘 형상인 속지는 '넣기'만
    return srow('형상기억', FIN.sshapeLocked ? tapChip('fin', 'slock', '', '넣기', '', true) : tapChip('fin', 'sshape0', '', '빼기', '', !FIN.sshape) + tapChip('fin', 'sshape1', '', '넣기', '', !!FIN.sshape), cls) + '<p class="fsay">주름을 열로 잡아 두어 더 가지런하게 떨어집니다</p>';      // 373번: 주름 줄 다음
  }
  // 373번(결정 #591): 마무리 두 단계 — 겉커튼 장: 주름 / 폭 수 / 형상기억 / 밑단, 속커튼 장: 주름 / 형상기억 / 밑단(양을 바꾸는 줄 없음). 크기 줄은 그 아래 그대로
  function dPleatRow(cls) { return srow('주름', tapChip('pleat', 'wave', '<i class="ic">' + IC.wave + '</i>', '일반 주름', '', C.pleat === 'wave', true) + tapChip('pleat', 'nabi', '<i class="ic">' + IC.nabi + '</i>', '나비 주름', '', C.pleat === 'nabi', true), cls); }      // 겉지 주름(370번 줄 그대로)
  function dOpenRow(cls) { var od = C.openDir === 'left' || C.openDir === 'right' ? C.openDir : 'both'; return srow('열기', tapChip('openDir', 'both', '', '양쪽', '', od === 'both') + tapChip('openDir', 'left', '', '왼쪽 1장', '', od === 'left') + tapChip('openDir', 'right', '', '오른쪽 1장', '', od === 'right'), cls); }      // 396번: 커튼 여는 방식(보조 설명 없이 짧게)
  function dPokRow() { var b = CB(); return FIN && groups().length !== 1 ? '' : srow('폭 수', '<span class="stepper"><button type="button" class="pm' + (b.pok <= b.minPok ? ' off' : '') + '" data-pok="-1" data-g="−" aria-label="한 폭 줄이기"></button><span class="nm" data-nm="p">' + b.pok + '폭</span><button type="button" class="pm' + (b.pok >= POKMAX ? ' off' : '') + '" data-pok="1" data-g="+" aria-label="한 폭 늘리기"></button></span>'); }      // 370·396번
  function sPleatRow(cls) { return srow('주름', tapChip('spleat', 'wave', '<i class="ic">' + IC.wave + '</i>', '일반 주름', '', C.spleat === 'wave', true) + tapChip('spleat', 'nabi', '<i class="ic">' + IC.nabi + '</i>', '나비 주름', '', C.spleat !== 'wave', true), cls); }      // 속지 주름 — 가공비 같음(결정 #582), 양은 그대로
  function hemRow(lead) { return srow('밑단', tapChip('hem', 'fold', '', '기본', '', !lead) + tapChip('hem', 'lead', '', '리드밴드', '', !!lead)); }
  function finTap(key) {      // 리담 핏은 방의 커튼이 바로 한 폭 더(빼면 한 폭 덜)
    if (key === 'shape0' || key === 'shape1') { FIN.shape = key === 'shape1'; layout(); }      // #196: 형상기억 — 주름이 밑단까지 가지런히
    else if (key === 'sshape0' || key === 'sshape1') { FIN.sshape = key === 'sshape1'; layout(); }      // 372번(결정 #590): 속커튼 형상기억 — 속지만 바뀜
    else if ((key === 'fit0' || key === 'fit1') && (key === 'fit1') !== FIN.fit) {
      var was = groups().map(function (g) { return CB(g).pok; });      // 370번: 바꾸기 전 보이는 폭 수(CB 바닥이 핏을 따라 바뀌므로 먼저 읽음)
      FIN.fit = key === 'fit1';
      groups().forEach(function (g, j) { var b = CB(g), z = szOf(gkey(g)); z.pok = clamp(was[j] + (FIN.fit ? 1 : -1), b.minPok, POKMAX); });
      layout();
    }
  }
  function hungHtml(ly) {      // 258번: 걸린 원단 한 줄(색 · 이름) + '원단 바꾸기' — 누르면 입체 방을 닫고 앱의 원단 고르기로(어디로 갈지는 공간 화면이 정한다)
    var f = LAYER[ly], sh = ly === 'sheer', lv = lvNow();
    var sw = sh ? '<i class="sw">' + lvIcon(lv) + '</i>' : '<i class="sw" style="background:' + (f && f.hex ? f.hex : 'var(--hatch), var(--bg)') + '"></i>';
    var sub = sh ? LV[lv] : ly === 'blind' ? BK[bkNow()].n : '';
    return '<div class="hung">' + sw + '<span class="tx"><span class="nm">' + (f && f.name ? esc(f.name) : '아직 원단을 고르지 않았습니다') + '</span>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</span></div>'
      + finCands(ly) + '<div class="pdoor"><button type="button" class="act next quiet" data-gofab="' + ly + '"><span>원단 바꾸기 →</span></button></div>';      // 296번: 마무리면 이유 한 줄 · 후보 줄
  }
  function paintTray() {
    var h = '', lay = '', kh = '', it = selItem(), b, k = kindNow(), sm = sheerMode(), cur = S.step === 'cur' && roomReady() && !!k;
    if (cur) {
      var hasD = k === 'double' || k === 'drape', hasS = k === 'double' || k === 'sheer', bl = k === 'blind';
      // 장 머리(17판, 결정 #404) — 걸린 것만 보인다(이중 커튼이면 겉지 · 속지 — 누르면 그것을 고른다). 옆에 조용한 '구성 바꾸기' 하나 — 누르면 네 구성이 펼쳐지고, 고르면 방에 그렇게 걸린다. 빼기 단추는 없다
      lay = (hasD ? layChip('drape', '겉커튼', !sm) : '') + (hasS ? layChip('sheer', '속커튼', sm) : '') + (bl ? layChip('blind', '블라인드', true) : '')
        + (FIXED ? '' : '<button type="button" class="act' + (S.kopen ? ' open' : '') + '" id="r3d-kindbtn" aria-expanded="' + !!S.kopen + '"><span>구성 바꾸기</span></button>');      // 258번: 앱에 품목이 있으면 구성은 품목이 정한다
      if (S.kopen) kh = KINDS.map(function (o) { return tapChip('kind', o[0], '', o[1], '', k === o[0]); }).join('');
      if (sm) h += hungHtml('sheer');      // 258번: 속지 — 걸린 원단과 그 비침(앱 원단의 비침 값)
      else if (bl) {      // 블라인드 — 종류는 원단이 정한다. 원단이 종류를 모를 때만 종류 줄(방에서 걸어 보기 — 앱 품목에는 쓰지 않는다)
        if (!BKFIX) h += srow('종류', BKO.map(function (o) { return tapChip('bkind', o, '', BK[o].n, '', A.bkind === o); }).join(''), 'first') + (BK[A.bkind] ? '' : '<p class="shint">아직 고르지 않았습니다</p>');
        h += hungHtml('blind');
      } else h += hungHtml('drape');
      // 모양(17판) — 방 위에 떠 있던 크기 · 주름 · 폭수 줄이 걸린 원단 줄 아래로 왔다
      h += '<div class="shapeblk">' + (FIN ? (sm ? (sWaveOn() || C.spleat === 'wave' ? sPleatRow('tall first') + (!hasD ? dOpenRow() : '') + sfinRow() : (!hasD ? dOpenRow('first') + sfinRow() : sfinRow('first'))) + hemRow(C.lead) : hasD ? dPleatRow('tall first') + dOpenRow() + dPokRow() + finRows() + hemRow(C.dlead) : '') : '') /* 373·396번: 마무리 두 단계의 줄 차례 */ + sizeRows();
      if (!FIN && (sm || hasD)) { var ld = sm ? C.lead : C.dlead; h += srow('밑단', tapChip('hem', 'fold', '', '기본', '', !ld) + tapChip('hem', 'lead', '', '리드밴드', '', !!ld)); }
      if (hasD && !sm && !FIN) {      // 공간 짓기: 크기 아래 주름 · 열기 · 폭 수 (396번)
        h += dPleatRow('tall') + dOpenRow() + dPokRow();
      } else if (sm && !hasD && !FIN) {
        h += dOpenRow();
      }
      if (!bl) { var jc = joinChips(); if (jc) h += srow('레일', jc); }
      else if (wallsUsed().some(function (i) { return bx(i).on; })) {      // 커튼박스가 있는 집의 블라인드: 박스 안 / 창틀 — 박스 앞뒤 폭이 좁으면 창틀에만
        var fit = WINS.some(function (w, j) { return BB(j).fits; });
        h += srow('다는 곳', tapChip('bat', 'box', '', '커튼박스에', '', fit ? C.bat !== 'win' : 'off') + tapChip('bat', 'win', '', '창틀에', '', !fit || C.bat === 'win'));
      } else {      // 417번: 커튼박스가 없는 집의 블라인드 — 창틀에 / 천장에 선택지
        h += srow('다는 곳', tapChip('bat', 'win', '', '창틀에', '', C.bat !== 'ceil') + tapChip('bat', 'ceil', '', '천장에', '', C.bat === 'ceil'));
      }
      if (bl && slitKind()) h += srow(slitKind() === 'slat' ? '각도 조절' + slatNote() : '빛 조절', SLITS[slitKind()].map(function (o) { return tapChip('slit', o[0], '', o[1], '', Math.abs(C.slit - o[0]) < 0.01); }).join(''), slitKind() === 'slat' ? 'ang' : '');      // 19판: 살은 '각도 조절'(11-25 사장님), 콤비는 각도가 아니라 겹침이라 '빛 조절' 그대로
      if (bl && BK[bkNow()].tape) {      // 19판(결정 #405) · 415번(결정 #673): 우드 옵션 3종(날개 폭 · 줄 · 모서리) + 모서리 가까이 보기
        h += srow('날개 폭', tapChip('slat35', '50', '', '50mm', '', !C.slat35) + tapChip('slat35', '35', '', '35mm', '', !!C.slat35));
        h += srow('줄', tapChip('tape', 'cord', '', '실', '', !C.tape) + tapChip('tape', 'band', '', '리본밴드', '', !!C.tape));
        var con = S.view === 'corner', cnm = con ? '모서리 가까이 보기 끝내기' : '모서리 가까이 보기';
        h += srow('모서리', tapChip('wround', 'sq', '', '직각', '', !C.wround) + tapChip('wround', 'rd', '', '라운드', '', !!C.wround));
        h += '<button type="button" class="srow sub' + (con ? ' on' : '') + '" data-view="corner" aria-pressed="' + con + '" aria-label="' + cnm + '" title="' + cnm + '"><span class="k"></span><span class="v">' + (con ? '모서리 가까이 보는 중' : '모서리 가까이 보기') + '</span><i class="ti">' + TI.zoom + '</i></button>';
      }
      var curMoved = bl ? (Object.keys(C.bl || {}).length > 0 || Math.abs(C.open - 0.55) > 0.02 || Math.abs(C.slit) > 0.01 || C.bat != null) : (Object.keys(C.sz || {}).length > 0 || Math.abs(C.open - 0.55) > 0.02 || C.sopen > 0.02);
      if (curMoved) h += '<div class="srow sub"><span class="k"></span><button type="button" class="act" id="r3d-cur-reset"><span>처음 자리로</span></button></div>';      // 417번: 움직인 커튼·블라인드 처음 자리로 초기화
      h += '</div>';
    }
    if (NUDGE) {      // 단추를 누르고 있는 동안에는 숫자만 바꾼다(누른 단추를 갈아 끼우지 않게)
      var nb = k === 'blind' ? BB() : CB(), hpN = hemVal(), nv = { ml: cm(nb.ml || 0), mr: cm(nb.mr || 0), bw: cm(nb.below || 0), w: cm(k === 'blind' ? nb.w : nb.cw), h: cm(nb.len), p: nb.pok + '폭', g: hpN ? hpN.v : '', gk: hpN ? hpN.k : '' };
      [].forEach.call(tray.querySelectorAll('[data-nm]'), function (el) { el.textContent = nv[el.dataset.nm]; });
    } else {
      if (lay !== laySig) { laySig = lay; layersEl.innerHTML = lay; }
      if (kh !== kindSig) { kindSig = kh; kindsEl.innerHTML = kh; kindsEl.hidden = !kh; }
      if (h !== traySig) { traySig = h; tray.innerHTML = h; tray.classList.toggle('thin', sm); }
    }
    var sh = '';
    if (S.step === 'measure' && it && canEdit('fur')) {      // 417번: 가구 조작 가능 단계에서만 표시(ENDV·다른 단계에서 숨김)
      var T = TYPES[it.type], mm = it.m || it.m0, shs = shapesOf(it), si0 = shIdx(it), rows = sizesOf(it);
      sh = chipHtml('none', it.id, it.hex || HATCH_BG, T.name, [it.cn || '', it.gap > 0.005 ? '벽에서 ' + cm(it.gap) + ' cm' : ''].filter(Boolean).join(' · '), 'nd');      // 307번: 벽에서 띄웠으면 그 거리(붙어 있으면 안 보임)
      if (mm) sh += GAP + tapChip('size', 'm', '', '실측 치수', cm(mm.w) + ' × ' + cm(mm.d), !!it.m);      // 폰에서 잰 가구 — 규격을 눌러 바꿨다가도 돌아올 수 있게
      if (shs.length > 1) { sh += GAP; shs.forEach(function (s, i) { sh += tapChip('shape', i, '', s.n, '', i === si0); }); }      // 352번(결정 #562): 모양 — 방에서 고른 가구를 다시 눌러도 다음 모양
      if (!(rows.length === 1 && rows[0].length === 1)) rows.forEach(function (row, a) { sh += GAP; row.forEach(function (o, i) { sh += tapChip('size', a + ':' + i, '', o.n, o.sub, !it.m && it.si[a] === i); }); });      // 352번: 크기는 여기서만 — 그 모양의 규격(규격이 하나뿐인 모양은 칩 없음)
      if (!roundOf(it)) sh += GAP + tapChip('turn', 'r', '', '돌리기', '90°', false);      // 344번: 고른 가구 곁에만 — 누를 때마다 90도
      if (it.x0 != null && (Math.abs(it.x - it.x0) > 0.015 || Math.abs(it.z - it.z0) > 0.015 || (it.rot || 0) !== (it.rot0 || 0))) sh += GAP + '<button type="button" class="act" id="r3d-fur-reset"><span>처음 자리로</span></button>';      // 417번: 움직인 가구 처음 자리로
      sh += GAP + '<button type="button" class="act" id="r3d-remove"><span>빼기</span></button>';
    }
    if (sh !== shapeSig) { shapeSig = sh; shape.innerHTML = sh; shape.hidden = !sh; }
    nextBtn.firstChild.textContent = k === 'double' && S.part === 'drape' ? '다음 →' : FIN ? HOST.name + ' 마치기 →' : '완료 →';      // 296번: 마무리면 '○○ 마치기'      // 이중 커튼은 겉커튼 다음에 속커튼, 마지막은 완료 — 공간 화면으로
    nextBtn.classList.toggle('off', !partDone());
  }
  // ───── 오른쪽 장 — 들은 말과 지금 묻는 것 ─────
  function dirName(d) { if (!d || !d.length) return '모름'; var ns = d.filter(function (x) { return x === '남' || x === '북'; }), ew = d.filter(function (x) { return x === '동' || x === '서'; }); return ns.concat(ew).join('') + '향'; }
  function recList(o) {      // 들은 말 — [무엇, 이름, 값]. o: pack()으로 담은 꼴
    var a = o.A, out = [], ws = o.WINS;
    function sw(k, i) { var s = SURFS[k][i]; return '<i style="background:' + s.hex + '"></i>' + s.name; }
    function wsz(w) { return cm(w.w) + ' × ' + cm(w.top - w.sill); }
    if (a.light) out.push(['light', '빛', label(OPT.light, a.light)]);
    if (a.gaze) out.push(['gaze', '시선', label(OPT.gaze, a.gaze)]);
    if (a.feel && a.kind !== 'sheer') out.push(['feel', '분위기', label(OPT.feel, a.feel)]);
    var kdr = a.kind || kindNow();      // 못 들은 공간은 권하는 구성으로
    if (HOUSE.dtex && (kdr === 'double' || kdr === 'drape')) out.push(['dtex', '겉커튼 질감', label(OPT.dtex, HOUSE.dtex)]);
    if (HOUSE.stex && (kdr === 'double' || kdr === 'sheer')) out.push(['stex', '속커튼 질감', label(OPT.stex, HOUSE.stex)]);
    if (a.bkind && kdr === 'blind') out.push(['bkind', '종류', label(OPT.bkind, a.bkind)]);
    if (a.room) out.push(['room', '공간', cm(o.R.W) + ' × ' + cm(o.R.D) + ' × ' + cm(o.R.H)]);
    if (a.win) out.push(['win', '창', ws.length > 1 ? ws.length + '장 · ' + ws.map(wsz).join(', ') : wsz(ws[0]) + (ws[0].sill > 0.005 ? ' · 바닥에서 ' + cm(ws[0].sill) : '')]);
    if (a.box != null) {      // 창이 있는 벽마다 — 한 벽뿐이면 풀어서 한 줄로
      var us = []; ws.forEach(function (w) { if (us.indexOf(w.wall) < 0) us.push(w.wall); });
      function side(i, b) { if (b.len == null || b.at == null) return ''; var L = i === 0 || i === 2 ? o.R.W : o.R.D, l = b.at + L / 2, r = L - l - b.len; return l < 0.005 ? ' · 왼쪽 벽에 붙음' : r < 0.005 ? ' · 오른쪽 벽에 붙음' : ' · 왼쪽 벽에서 ' + cm(l); }      // 박스가 벽보다 짧을 때 그 자리
      out.push(['box', '커튼박스', us.map(function (i) { var b = o.boxes[i]; return !b.on ? '없음' : us.length > 1 ? cm(o.R.H + b.h) + ' · ' + cm(b.d) + (b.len != null ? ' · ' + cm(b.len) : '') + side(i, b) : '있음 · 바닥에서 ' + cm(o.R.H + b.h) + ' · 깊이 ' + cm(b.d) + (b.len != null ? ' · 길이 ' + cm(b.len) : '') + side(i, b); }).join(' / ')]);      // 길이는 벽 끝까지가 아닐 때만
    }
    if (a.dir != null) out.push(['dir', '창 방향', dirName(a.dir)]);
    if (a.view) out.push(['view', '창밖', scnDef(o.C && o.C.scn).n + (sideFor(o) === 'b' ? '(반대편)' : '') + (o.C && o.C.flr ? ' · ' + flrDef(o.C.flr).n : '')]);
    if (o.wall != null && o.floor != null) { out.push(['color', '벽', sw('wall', o.wall)]); out.push(['color', '바닥', sw('floor', o.floor)]); }
    if (a.fur) out.push(['fur', '가구', o.items.length ? o.items.map(function (it) { return '<i style="background:' + (it.hex || HATCH_BG) + '"></i>' + TYPES[it.type].name; }).join(' ') : '없음']);
    return out;
  }
  function isNum(k) { return k === 'room' || k === 'win' || k === 'box'; }      // 커튼박스: 창이 있는 벽마다 있음 · 없음, 있으면 바닥에서 높이와 앞뒤 폭
  var NUM = { key: null, i: 0, buf: '', ent: null };
  var FLD = { room: ['가로', '깊이', '높이'], win: ['가로', '높이', '바닥에서'], box: ['바닥에서', '깊이', '길이'] };      // 박스 길이: 손대지 않으면 벽 길이 — 벽 끝에서 벽 끝까지가 아닐 때만 고쳐 적는다 · 303번: 결정 #413 낱말(공간 세로 → 깊이, 창 세로 → 높이, 박스 앞뒤 폭 → 깊이)
  // 폰에서 잰 값이 있거나 이미 답한 물음이면 '확인'(값이 보이고 다음 한 번 — 고칠 칸만 눌러 숫자판) / 처음 적는 물음이면 칸마다 차례로
  // 창은 줄마다 한 장(가로 · 세로 · 바닥에서) — 줄을 더하고 뺄 수 있다. map: 그 줄이 지금의 몇째 창인지(새 줄은 null)
  function openNum(k) {
    var pv = !answered(k) && P && P[k], d = GT || dims(), ws = winsNow(), ent;
    if (k === 'box') {      // 폰에서 재 온 값은 모든 벽에 깔린다 — 벽마다 다르면 여기서 고친다
      var fresh = !answered(k), us = wallsUsed(), pk = [], def = [P && P.boxTop ? P.boxTop : d[2] + 0.12, P && P.boxD ? P.boxD : 0.18]; ent = [];
      us.forEach(function (i) { var o = 3 + i * 2; if (!fresh && BOXES[i].on) def = [d[2] + d[o], d[o + 1]]; });      // 없던 벽에 있음을 누르면 옆 벽의 박스 값이 깔린다(ㄱ자 박스는 대개 같다)
      us.forEach(function (i) {
        var b = BOXES[i], o = 3 + i * 2, L = i === 0 || i === 2 ? d[0] : d[1], ln = Math.min(L, P && P.boxL && i === (P.wallOf || 0) ? P.boxL : L);      // 길이: 폰에서 따로 잰 값이 없으면 벽 길이
        if (!fresh) { pk.push(b.on ? 'y' : 'n'); if (b.on) ent.push(d[2] + d[o], d[o + 1], b.len == null ? L : Math.min(L, b.len)); else ent.push(def[0], def[1], L); }
        else { pk.push(P && P.box ? P.box : null); ent.push(def[0], def[1], ln); }
      });
      NUM = { key: k, buf: '', ent: ent, seq: false, i: -1, map: null, walls: us, pick: pk };
      return;
    }
    if (k === 'room') ent = pv ? P.room.slice() : [d[0], d[1], d[2]];
    else { ent = []; (pv ? P.win : ws.map(function (w) { return [w.w, w.top - w.sill, w.sill]; })).forEach(function (r) { ent.push(r[0], r[1], r[2]); }); }
    NUM = { key: k, buf: '', ent: ent, seq: !pv && !answered(k), map: k === 'win' ? ent.filter(function (v, i) { return i % 3 === 0; }).map(function (v, r) { return A.win ? r : null; }) : null };
    NUM.i = NUM.seq ? 0 : -1;
    NUM.sub = k === 'room' && BUILD && !answered(k) && !NUM.seq ? 0 : null;      // 263번: 짓기에서 폰 값을 확인할 때도 가로 · 세로 · 높이를 하나씩(다음 한 번에 한 칸)
    if (k === 'win') NUM.ns = pv ? P.win.map(function (r) { return r[3] || null; }) : ws.map(function (w) { return w.n || null; });      // 창짝 수 — 폰에서 고른 값(넷째 칸)이 있으면 따라온다
  }
  function placeWins(list) {      // 자리를 모르는 창은 창 벽에 놓아 둔다 — 자리는 방에서 끌어 맞춘다(옆 벽으로도)
    var fresh = list.filter(function (o) { return o.x == null; }), kept = list.filter(function (o) { return o.x != null; }), tot = 0, at, wall = 0, Lw = R.W;
    if (!fresh.length) return;
    if (!kept.length) {
      fresh.forEach(function (o) { o.w = clamp(o.w, WMIN, R.W - 0.3); tot += o.w; });
      if (tot <= R.W - 0.1) {      // 다 들어가면 벽에 고르게 띄워 놓는다 — 띄울 틈이 거의 없으면 붙여서(연창). 큰 거실의 4 m 창 둘 · 셋도 이렇게 놓이고, 자리는 끌어 맞춘다
        var gap = (R.W - tot) / (fresh.length + 1); if (gap < 0.2) gap = 0;
        at = gap ? -R.W / 2 + gap : -tot / 2;
        fresh.forEach(function (o) { o.wall = 0; o.x = at + o.w / 2; at += o.w + gap; });
        return;
      }
      at = -R.W / 2 + 0.05;
      var side = cam.position.x >= 0 ? 3 : 1, sg = side === 3 ? -1 : 1, end0 = 0;      // 창 벽에 다 안 들어가면 옆 벽으로 — 지금 보이는 쪽 옆 벽(걷어 둔 벽으로 보내지 않는다)
      fresh.forEach(function (o) {
        if (wall === 0 && at + o.w > Lw / 2 - 0.02) { wall = side; Lw = R.D; end0 = at; at = -Lw / 2 + 0.05; }
        o.wall = wall; o.x = (wall === 0 ? 1 : sg) * (at + o.w / 2); at += o.w;      // 옆 벽에서는 창 벽과 만나는 모서리부터 채운다
      });
      if (wall !== 0) fresh.forEach(function (o) { if (o.wall === 0) o.x = sg > 0 ? o.x + R.W / 2 - 0.05 - end0 : o.x; });      // 창 벽의 창도 그 모서리 쪽으로 모은다(ㄱ자 창)
      return;
    }
    fresh.forEach(function (o) {
      var last = kept[kept.length - 1], L = wlen(last.wall), over;
      o.wall = last.wall; o.w = clamp(o.w, WMIN, L - 0.3); o.x = last.x + last.w / 2 + o.w / 2; over = o.x + o.w / 2 - (L / 2 - 0.02);
      if (over > 0) kept.concat([o]).forEach(function (q) { if (q.wall === o.wall) q.x -= over; });
      kept.push(o);
    });
  }
  function fitUnder(i) {      // 박스가 벽보다 짧으면 그 벽의 창들을 박스 밑으로 — 창은 늘 박스 밑에 있다(창 자리를 모를 때 벽 가운데에 놓아 두었으므로)
    var sg = boxSeg(i), lo = Infinity, hi = -Infinity, ws = WINS.filter(function (w) { return w.wall === i; });
    ws.forEach(function (w) { lo = Math.min(lo, w.x - w.w / 2); hi = Math.max(hi, w.x + w.w / 2); });
    if (!ws.length || (lo >= sg.a - 0.001 && hi <= sg.b + 0.001) || hi - lo > sg.b - sg.a) return;
    var dx = (sg.a + sg.b) / 2 - (lo + hi) / 2; ws.forEach(function (w) { w.x = snap(w.x + dx, 0.01); });
  }
  function applyNum() {
    var e = NUM.ent, old, list, r, src;
    if (NUM.key === 'room') { R.W = e[0] = clamp(e[0], 1.5, RMAX[0]); R.D = e[1] = clamp(e[1], 1.0, RMAX[1]); R.H = e[2] = clamp(e[2], 2.1, RMAX[2]); }      // 272번: 천장 높이 2.1 ~ 6 m
    else if (NUM.key === 'box') NUM.walls.forEach(function (wl, rr) {      // 바닥에서 커튼박스까지 − 바닥에서 천장까지 = 박스가 파인 깊이
      var b = BOXES[wl], on = NUM.pick[rr] === 'y';
      if (on) { var L = wlen(wl); b.h = clamp(e[rr * 3] - R.H, 0.03, 0.4); b.d = clamp(e[rr * 3 + 1], 0.06, 0.4); b.len = e[rr * 3 + 2] >= L - 0.005 ? null : clamp(e[rr * 3 + 2], 0.3, L); }      // 벽 길이와 같으면 벽 끝까지(null)
      if (on && b.len == null) b.at = null;
      else if (on && b.at == null && P && P.boxAt != null && wl === (P.wallOf || 0)) b.at = -wlen(wl) / 2 + P.boxAt;      // 폰에서 잰 박스 자리(왼쪽 벽에서 박스 끝까지)
      if (on && b.len != null) fitUnder(wl);
      setBox(wl, on);
    });
    else {
      old = WINS.slice(); list = [];
      var reqs = [];
      for (r = 0; r < e.length / 3; r++) {
        src = A.win && NUM.map[r] != null ? old[NUM.map[r]] : null;
        reqs.push({ w: Math.round(e[r * 3] * 100), h: Math.round(e[r * 3 + 1] * 100) });
        var o = { w: Math.max(WMIN, e[r * 3]), sill: clamp(e[r * 3 + 2], 0, R.H - 0.5), x: src ? src.x : null, wall: src ? src.wall : null, n: NUM.ns ? NUM.ns[r] || null : null };
        o.top = clamp(o.sill + e[r * 3 + 1], o.sill + WMIN, R.H - 0.03); list.push(o);
      }
      if (!(A.win && list.length === old.length && NUM.map.every(function (m, rr) { return m === rr; }))) { C.sz = {}; C.bl = {}; }      // 창이 늘거나 줄면 커튼 · 블라인드 크기는 권하는 값부터 다시
      placeWins(list); WINS.length = 0; list.forEach(function (q) { WINS.push(q); }); S.wsel = 0; S.csel = 0;
      var adj = [];      // 407번: 공간 크기에 맞춰 창 크기가 줄거나 바뀌었으면 짧은 안내
      for (r = 0; r < list.length; r++) {
        var aw = cm(list[r].w), ah = cm(list[r].top - list[r].sill);
        if (Math.abs(aw - reqs[r].w) >= 1 || Math.abs(ah - reqs[r].h) >= 1) adj.push(aw + ' × ' + ah + 'cm');
      }
      if (adj.length) showNote('공간 크기에 맞춰 창 크기를 ' + adj.join(', ') + '로 조정했습니다.');
    }
  }
  function fieldsHtml() {
    var names = FLD[NUM.key], n = names.length, rows = NUM.ent.length / n, h = '', r, i, j, on, v, soft;
    if (NUM.key === 'box') {      // 벽마다: 있음 · 없음(벽이 둘이면 그 벽의 창 크기가 옆에) → 있으면 바닥에서 · 앞뒤 폭
      var lab = false, wn = winsNow();
      NUM.walls.forEach(function (wl, rr) {
        var pk = NUM.pick[rr];
        h += '<div class="opts">' + OPT.box.map(function (o) { return '<button type="button" class="opt' + (pk === o[0] ? ' on' : '') + '" data-opt="box" data-val="' + o[0] + ':' + rr + '"><span>' + o[1] + '</span></button>'; }).join('')
          + (NUM.walls.length > 1 ? '<i class="sub">' + wn.filter(function (w) { return w.wall === wl; }).map(function (w) { return cm(w.w) + ' × ' + cm(w.top - w.sill); }).join(', ') + '</i>' : '') + '</div>';
        if (pk !== 'y') return;
        h += '<div class="frow">';
        for (i = 0; i < 3; i++) {
          j = rr * 3 + i; on = j === NUM.i; v = on && NUM.buf ? NUM.buf : cm(NUM.ent[j]);
          h += '<button type="button" class="fld' + (on ? ' on' : '') + (lab ? ' bare' : '') + '" data-fld="' + j + '"' + (lab ? ' aria-label="' + names[i] + '"' : '') + '>' + (lab ? '' : '<span class="sub">' + names[i] + '</span>') + '<span class="num' + (on && !NUM.buf ? ' soft' : '') + '">' + v + '</span></button>';
        }
        h += '</div>'; lab = true;
      });
      return h;
    }
    for (r = 0; r < rows; r++) {
      h += '<div class="frow">';
      for (i = 0; i < n; i++) {
        j = r * n + i; on = j === NUM.i; v = on && NUM.buf ? NUM.buf : cm(NUM.ent[j]); soft = on ? !NUM.buf : (NUM.seq && j > NUM.i) || (NUM.sub != null && j > NUM.sub);      // 263번: 아직 확인하지 않은 칸은 옅게
        h += '<button type="button" class="fld' + (on ? ' on' : '') + (r ? ' bare' : '') + '" data-fld="' + j + '"' + (r ? ' aria-label="' + names[i] + '"' : '') + '>' + (r ? '' : '<span class="sub">' + names[i] + '</span>') + '<span class="num' + (soft ? ' soft' : '') + '">' + v + '</span></button>';
      }
      if (NUM.key === 'win' && rows > 1 && NUM.i < 0) h += '<button type="button" class="act" data-winrm="' + r + '"><span>빼기</span></button>';
      h += '</div>';
    }
    if (NUM.key === 'win' && NUM.i < 0) h += '<div class="frow"><button type="button" class="act" id="r3d-winadd"><span>+ 창</span></button></div>';
    return h;
  }
  var KEYS = '<div class="keys" id="r3d-keys">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go'].map(function (k) {
    return '<button type="button" class="key' + (k === 'go' ? ' go' : k === 'del' ? ' del' : '') + '" data-key="' + k + '"' + (k === 'del' ? ' aria-label="지우기"' : '') + '>' + (k === 'go' ? '<span>다음 →</span>' : k === 'del' ? '←' : k) + '</button>';
  }).join('') + '</div>';
  function optsHtml(k, list, cur) {
    return '<div class="opts">' + list.map(function (o) {
      var on = Array.isArray(cur) ? cur.indexOf(o[0]) >= 0 : cur === o[0];
      return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-opt="' + k + '" data-val="' + o[0] + '"><span>' + o[1] + '</span></button>';
    }).join('') + '</div>';
  }
  function qHtml(k) {
    if (!k && BLD && ENDV) return '<h2>' + esc(HOST.name || '공간') + ' · 공간을 다 만들었습니다</h2><p class="r3d-endp">이제 원하시는 분위기를 말씀해 주세요.</p>';      // 267번: 다 지은 눈높이 — 오른쪽 장에 두 줄
    if (!k) return '';
    var h = '<h2>' + title(k) + '</h2>';
    if (isNum(k)) return h + '<div class="fields" id="r3d-flds"></div>' + KEYS;
    if (k === 'type') return h + optsHtml(k, SPACE_TYPES.map(function (t) { return [t, t]; }), A.type);      // 폰에서 안 잰 공간만 여기로 온다(폰에서 잰 공간은 공간 화면에 이미 떠 있다)
    if (k === 'color') {      // 폰 사진에서 잰 색이 있으면 그 둘만 보인다(고르는 것이 아니라 확인) — 다음 한 번에 벽, 이어서 바닥이 칠해진다
      var conf = pre('color');
      return h + '<div class="chips">' + ['wall', 'floor'].map(function (sf) {
        return SURFS[sf].map(function (c, i) {
          var on = (S[sf] != null ? S[sf] : P ? P[sf] : null) === i;
          return conf && !on ? '' : chipHtml('surf', sf + ':' + i, c.hex, c.name, sf === 'wall' ? '벽' : '바닥', on && !conf ? 'on' : '');
        }).join('');
      }).join('') + '</div>';
    }
    if (k === 'fur') { var fg = fgrpNow(); return '<div class="opts fgrp">' + FURG.map(function (g, i) { return '<button type="button" class="opt' + (i === fg ? ' on' : '') + '" data-fgrp="' + i + '"><span>' + g[0] + '</span></button>'; }).join('') + '</div><div class="chips fchips">' + FURG[fg][1].map(function (t) { return chipHtml('type', t, HATCH_BG, TYPES[t].name, ''); }).join('') + '</div>'; }      // 363번: 묶음 넷 + 그 묶음 가구만(15종이 한꺼번에 펼쳐져 위쪽이 안 보이던 것) · '큰 가구' 제목은 안 씀(누가 봐도 가구 — 사장님 12-04)      // 폰에서 못 잰 가구만 여기서 — 놓고 치수 · 색을 잰다
    if (k === 'dir') return h + optsHtml(k, OPT.dir, A.dir || (P && P.dir) || []);
    if (k === 'view') {
      var cs = scnNow(), sd = sideNow(), tr = tierNow();
      return h
        + '<div class="vgrid">' + SCENES.map(function (s) { return '<button type="button" class="scnopt' + (s.k === cs ? ' on' : '') + '" data-scnpick="' + s.k + '"><i class="th" style="background-image:url(' + scnPair(s.k, sd, tr).day + ')"></i><span class="nm">' + s.n + '</span></button>'; }).join('') + '</div>'
        + '<p class="vsub">층수</p>'
        + '<div class="opts">' + FLOORS.map(function (f) { return '<button type="button" class="opt' + (C.flr === f.k ? ' on' : '') + '" data-flrpick="' + f.k + '"><span>' + f.n + '</span></button>'; }).join('') + '</div>'
        + '<p class="vsub">방향 면</p>'
        + '<div class="opts"><button type="button" class="opt' + (sd === 'a' ? ' on' : '') + '" data-sidepick="a"><span>앞쪽</span></button><button type="button" class="opt' + (sd === 'b' ? ' on' : '') + '" data-sidepick="b"><span>반대편</span></button></div>'
        + '<p class="vsub">창틀 색</p>'
        + '<div class="scns">' + sashOptsHtml() + '</div>';
    }
    return h + optsHtml(k, OPT[k], A[k] != null ? A[k] : P ? P[k] : null);
  }
  var recSig = '', qSig = '', fldSig = '';
  function paintPanel() {
    var inPanel = S.step === 'measure', k = inPanel ? S.q : null, h = '';
    if (k && ENDV) ENDV = false;      // 267번: 되돌리기로 질문이 다시 열리면 끝 장면이 아님(손잡이 · '다음 →'으로, 다 고치면 다시 눈높이)
    if (inPanel) recList(JSON.parse(pack())).forEach(function (r) {
      if (r[0] === k || stepOf(r[0]) !== S.step) return;      // 묻기에서는 들은 말을, 재기에서는 잰 것을 — 다른 순서의 것은 머리의 순서를 눌러 본다
      h += '<button type="button" class="row" data-rec="' + r[0] + '"><span class="k">' + r[1] + '</span><span class="v">' + r[2] + '</span></button>';
    });
    if (h !== recSig) { recSig = h; rec.innerHTML = h; rec.scrollTop = rec.scrollHeight; }
    if (isNum(k)) { if (NUM.key !== k || (k === 'box' && NUM.walls.join() !== wallsUsed().join())) openNum(k); } else NUM.key = null;      // 창이 다른 벽으로 옮겨 가면 커튼박스 줄도 다시
    var q = qHtml(k);
    if (q !== qSig) { qSig = q; qbox.innerHTML = q; qbox.hidden = !q; fldSig = ''; }
    if (isNum(k)) { var f = fieldsHtml(); if (f !== fldSig) { fldSig = f; $('flds').innerHTML = f; } $('keys').hidden = NUM.i < 0; }
    pnext.hidden = isNum(k) && NUM.i >= 0;
    var need = k && !answered(k) && !pre(k) && !isNum(k) && k !== 'dir' && k !== 'fur' && k !== 'view';
    if (BEAT || (k === 'box' && NUM.key === k && NUM.pick.some(function (p) { return p == null; }))) need = true;      // 커튼박스: 벽마다 있음 · 없음을 골라야 넘어간다
    pnext.classList.toggle('off', !!need || (!k && !canStep(STEPS[STEPS.indexOf(S.step) + 1]) && !(BLD && ENDV)));
    app.dataset.endv = BLD && ENDV ? '1' : '';      // 267번: 다 지은 장면은 보기만(손잡이 · 치수 숨김 — 위 CSS)
    var pl = BLD && ENDV ? '질문으로 →' : '다음 →', ps = pnext.querySelector('span'); if (ps && ps.textContent !== pl) ps.textContent = pl;      // 267번: 그때 '다음' 단추는 '질문으로 →'
  }
  var headSig = '';
  function paintHead() {      // 258번: 머리 — 공간 이름 · 측정 · 선택 · 도구(되돌리기 · 가구 · 낮 · 밤 · 위에서 · 눈높이)
    var h = '<h1>' + esc(HOST.name || '공간') + '</h1>';
    if (h !== headSig) { headSig = h; spacesEl.innerHTML = h; }
    [].forEach.call(root.querySelectorAll('.steps [data-step]'), function (el) { var st = el.dataset.step; el.classList.toggle('on', st === S.step); el.classList.toggle('off', st !== S.step && !canStep(st)); });
    app.dataset.step = S.step;
    var stk = S.step + (S.step === 'cur' ? '|' + S.part : ''); if (stk !== STGK) { STGK = stk; UB = UNDO.length; }      // 361번: 단계가 바뀌면 그때의 되돌리기 수를 적어 둔다(되돌리기 단추는 뒤로에 합침 — 결정 #570)
    var fn = S.hideFur === 2 ? '가구 보이기' : S.hideFur ? '가구 숨기기' : '가구 선만 보기'; fursBtn.classList.toggle('hid', !!S.hideFur); fursBtn.classList.toggle('gone', S.hideFur === 2); fursBtn.setAttribute('aria-pressed', !!S.hideFur); fursBtn.setAttribute('aria-label', fn); fursBtn.title = fn;
    var lkBtn = $('lock'); if (lkBtn) { var ln = S.lock ? '창문·가구 잠금 해제' : '창문·가구 잠금'; lkBtn.classList.toggle('on', !!S.lock); lkBtn.setAttribute('aria-pressed', String(!!S.lock)); lkBtn.setAttribute('aria-label', ln); lkBtn.title = ln; }      // 391번: 창문 · 가구 잠금 단추
    scnPaint(); var nlBtn = $('nl'); if (nlBtn) { nlBtn.classList.toggle('on', !!C.nl); nlBtn.setAttribute('aria-pressed', String(!!C.nl)); }      // 366번 · 384번
    [].forEach.call(root.querySelectorAll('[data-night]'), function (el) { var on = (el.dataset.night === '1') === !!S.night; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); });
    if ((S.view === 'hem' && !hemOK()) || (S.view === 'corner' && !cornerOK())) { setView(S.step === 'measure' ? 'top' : 'eye'); return; }
    [].forEach.call(root.querySelectorAll('.tools [data-view]'), function (el) { var on = el.dataset.view === S.view; el.classList.toggle('on', on); el.setAttribute('aria-pressed', on); });      // 밑단을 가까이 보는 동안에는 둘 다 점이 없다 — 어느 쪽이든 누르면 돌아온다
    var eyhEl = $('eyeh'); if (eyhEl) { eyhEl.hidden = S.view !== 'eye'; var ei = EYE_I[S.eyeh] ? S.eyeh : 1, eh = EYE_H[ei]; if (eyhEl.dataset.eh !== String(ei)) { eyhEl.dataset.eh = String(ei); eyhEl.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + EYE_I[ei] + '</svg>'; eyhEl.setAttribute('aria-label', '눈높이 · ' + eh.n); eyhEl.title = '눈높이 · ' + eh.n; } }      // 388번 · 391번: 눈높이 3단 그림 단추 1개 순환
    canvas.setAttribute('aria-label', (HOST.name || '공간') + ' 모형');
  }
  function paintUI() { paintTray(); paintPanel(); paintHead(); paintLamp(); if (GUEST) paintGuest(); }      // 260번: 손님용 띠
  // 속커튼을 볼 때 — 겉커튼은 양옆으로 걷히고(낮의 모습), 고른 벌의 창 앞으로 다가간다. 나오면 되돌린다
  var OPENED = false, OPID = 0, ZT = 0, ZID = 0;
  function normPart() { var k = kindNow(); if (k === 'sheer') S.part = 'sheer'; else if (k !== 'double') S.part = 'drape'; else if (!S.part) S.part = 'drape'; }
  function syncOpen() {
    var want = sheerMode() && kindNow() === 'double', id, a;
    if (want && !OPENED) { OPENED = true; id = ++OPID; C.open0 = C.open; a = C.open; tween(800, function (k) { if (id === OPID) { C.open = a + (1 - a) * k; openGeo(); } }); }      // 381번: 커튼만
    else if (!want && OPENED) { OPENED = false; id = ++OPID; a = C.open; var b = C.open0 != null ? C.open0 : 0.55; tween(800, function (k) { if (id === OPID) { C.open = a + (b - a) * k; openGeo(); } }); }      // 381번
  }
  function restoreOpen() { if (OPENED) { OPENED = false; OPID++; C.open = C.open0 != null ? C.open0 : 0.55; } }
  function syncZoom() {
    var want = S.step === 'cur' && roomReady() && kindNow() ? 1 : 0; if (want === ZT) return;      // 고르기에서는 늘 고르는 벌 앞으로 — 장이 넓어져 방이 좁아진 만큼
    ZT = want; var a = V.s, id = ++ZID; tween(1100, function (k) { if (id === ZID) V.s = a + (want - a) * k; });
  }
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
    if (sharesDirty) { measure(); sharesDirty = false; }
    paintRoom(anim !== false); paintBoard(); paintUI();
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
  function keep() { var s = pack(); if (UNDO[UNDO.length - 1] !== s) UNDO.push(s); if (UNDO.length > 60) { UNDO.shift(); if (UB > 0) UB--; } }      // 361번: 맨 앞을 버리면 단계 표시도 한 칸 앞으로
  function settleStep() { while (STEPS.indexOf(S.step) > 0 && !canStep(S.step)) S.step = STEPS[STEPS.indexOf(S.step) - 1]; }
  function undo() {
    var now = pack(), s; do { s = UNDO.pop(); } while (s && s === now); if (!s) { paintUI(); return; }
    unpack(s); applySash(); sceneUse(scnNow()); settleStep(); S.q = firstOpen(S.step);
    refit(); layout(); sharesDirty = true; render();
  }
  function curNext() {      // 고르기의 다음 — 이중 커튼은 겉커튼 → 속커튼, 마지막은 완료(공간 화면으로)
    if (!partDone()) return;
    if (kindNow() === 'double' && S.part === 'drape') { keep(); S.part = 'sheer'; S.cmp = false; S.night = false; render(); return; }
    finish(true);      // 258번: 완료 — 앱의 공간 화면으로
  }
  // ───── 보는 자리 ─────
  function boxWall() {      // 손잡이를 붙일 커튼박스의 벽 — 재기에서는 고른 창의 벽, 고르기에서는 고른 커튼(블라인드)의 벽
    if (!WINS.length) return null;
    if (S.step === 'cur' && kindNow()) return kindNow() === 'blind' ? BB().wall : CB().wall;
    var w = WINS[S.wsel] || WINS[0]; if (bx(w.wall).on) return w.wall;
    var us = wallsUsed(); for (var i = 0; i < us.length; i++) if (bx(us[i]).on && !boxSeg(us[i]).full) return us[i];
    return w.wall;
  }
  function hemOK() { return S.step === 'cur' && roomReady() && !!kindNow(); }      // 밑단 보기는 고르기에서 커튼(블라인드)이 걸려 있을 때만
  function hemPt() {      // 밑단을 볼 자리(벽 기준) · gap: 아래(바닥 · 창턱)에서 뜬 거리
    var kd = kindNow(); if (!kd) return null;
    if (kd === 'blind') { var b = BB(), w = WINS[b.j], base = w.sill > 0.005 && b.bot >= w.sill - 0.0005 ? w.sill : 0; var sf = SLAT[bkNow()] ? slatP(bkNow()) * 0.55 : 0; return { wall: b.wall, x: b.cx - b.w * 0.2, y: b.bot, z: b.zo, f: b.zo + sf, gap: b.bot - base, base: base, bl: true }; }
    var c = CB(), vw = Math.min(c.cw, wlen(c.wall) - 0.006), l = c.cx - vw / 2, rt = c.openDir === 'right';
    if (kd === 'sheer' || S.part === 'sheer') { var sx = Math.min(0.6, vw * 0.3, c.sdw * 0.6); return { wall: c.wall, x: rt ? (c.cx + vw / 2 - sx) : (l + sx), y: c.botY, z: c.zs, f: c.zs + 0.016, gap: c.botY, base: 0 }; }
    var dx = Math.min(c.dw, vw) * 0.6;
    return { wall: c.wall, x: rt ? (c.cx + vw / 2 - dx) : (l + dx), y: c.botY, z: c.zd, f: c.zd + c.A, gap: c.botY, base: 0 };      // 396번: 오른쪽 한 장이면 오른쪽 자락 밑단으로
  }
  function cornerOK() { return S.step === 'cur' && roomReady() && kindNow() === 'blind' && bkNow() === 'wood'; }      // 415번: 우드 블라인드 모서리 가까이 보기
  function cornerPt() {      // 415번: 우드 블라인드 옆 모서리 자리(조절 줄 없는 왼쪽 우선, 공간 여유에 따라 선택)
    if (!cornerOK()) return null;
    var b = BB(), L = wlen(b.wall), vbw = Math.min(b.w, L - 0.006), hx = vbw / 2;
    var spL = (b.cx - hx) + L / 2, spR = L / 2 - (b.cx + hx), side = spL + 0.05 >= spR ? -1 : 1;
    var tx = b.cx + side * Math.max(0, hx - 0.025);
    var ty = clamp(b.bot + Math.min(b.full * 0.45, 0.55), b.bot + 0.08, Math.max(b.bot + 0.08, b.top - 0.12));
    return { wall: b.wall, x: tx, y: ty, z: b.zo, side: side };
  }
  var SW = 1, SH = 1, tA = new THREE.Vector3(), pA = new THREE.Vector3(), tB = new THREE.Vector3(), tgt = new THREE.Vector3(), tmp = new THREE.Vector3();
  var FC = { p: new THREE.Vector3(), t: new THREE.Vector3(), on: false, key: '' };      // 속커튼 · 고르기 볼 때 다가갈 자리(벌을 바꾸면 부드럽게 옮겨 간다)
  function resize() { var r = stage.getBoundingClientRect(); SW = Math.max(1, r.width); SH = Math.max(1, r.height); renderer.setSize(SW, SH, false); invalidate(); }
  function fitRad() { return 0.44 * Math.sqrt(Math.pow(R.W + 1.3, 2) + Math.pow(R.D + 1.3, 2) + R.H * R.H); }
  function refit() { var a = V.rad, b = fitRad(); if (Math.abs(a - b) > 0.001) tween(500, function (k) { V.rad = a + (b - a) * k; }); }
  function focusAt(asp) {      // 고르기에서 — 고르는 벌(블라인드) 앞으로 정면에서 다가간다. 383번: V.ed(앞뒤 거리) · V.yaw(둘러보기) 반영
    if (!WINS.length || !kindNow()) return null;
    var bl = kindNow() === 'blind', q = bl ? BB() : null, c = bl ? { wall: q.wall, cx: q.cx, cw: q.w, topY: q.top, botY: q.bot, zs: q.zo } : CB(), tight = false;
    WG[c.wall].updateMatrixWorld();
    var L = wlen(c.wall), cwv = Math.min(c.cw, L), n = WALLS[c.wall].n, rt = new THREE.Vector3(n.z, 0, -n.x), fv = 34 * Math.PI / 180, hf = 2 * Math.atan(Math.tan(fv / 2) * asp);
    var wn = tight ? cwv * 1.2 + 0.5 : Math.min(Math.max(cwv * 1.2 + 0.5, cwv + 2.4), L + 0.3), hn = tight ? (c.topY - c.botY) * 1.12 + 0.3 : R.H + 0.5;
    var half = Math.max(0, L / 2 + 0.15 - wn / 2), fx = tight ? c.cx : clamp(c.cx, -half, half), yc = tight ? clamp((c.topY + c.botY) / 2, 0.8, R.H) : R.H * 0.5;
    var py = clamp(yc + (V.ey - 1.30), 0.72, Math.max(0.95, R.H - 0.22)), ty = yc + (py - yc) * 0.35;      // 388번(결정 #630): 앉음/중간/서 있음 눈높이 연동(중간은 기존 yc 그대로)
    var P0 = L2W(c.wall, fx, py, c.zs).clone(), d = clamp(Math.max(wn / 2 / Math.tan(hf / 2), hn / 2 / Math.tan(fv / 2)) * V.ed, 0.85, 22);
    var p = new THREE.Vector3(P0.x + n.x * d, py, P0.z + n.z * d);
    var t = new THREE.Vector3(p.x - n.x * d * Math.cos(V.yaw) - rt.x * d * Math.sin(V.yaw), ty, p.z - n.z * d * Math.cos(V.yaw) - rt.z * d * Math.sin(V.yaw));
    return { p: p, t: t, fov: fv, key: c.wall + '|' + Math.round(fx * 100) + '|' + Math.round(yc * 100) };
  }
  function updateCam() {
    var asp = SW / SH, vf = 28 * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * asp), dist = V.rad / Math.sin(Math.min(vf, hf) / 2);
    tA.set(0, R.H * 0.36, 0);
    pA.set(dist * Math.cos(V.el) * Math.sin(V.az), tA.y + dist * Math.sin(V.el), dist * Math.cos(V.el) * Math.cos(V.az));
    var pB = eyePos(), vfB = clamp(2 * Math.atan(Math.tan(36 * Math.PI / 180) / asp), 0.6, 1.36), bhMax = 0;
    [0, 1, 2, 3].forEach(function (i) { var b = bx(i); bhMax = Math.max(bhMax, b.h * b.k); });
    var bz0 = Math.max(pB.z, -R.D / 2 + (R.H + bhMax + 0.3 - pB.y) / Math.tan(Math.max(0.2, vfB / 2 - 0.06)), -R.D / 2 + R.W / 2 / (Math.tan(vfB / 2) * asp) + 0.2);      // 화면이 옆으로 길면 위아래가, 세로로 길면 양옆이 잘린다 — 창 벽이 천장(커튼박스)부터 바닥까지, 끝에서 끝까지 보일 만큼 더 물러선다
    var eyB = clamp(V.ey, 0.72, Math.max(0.95, R.H - 0.22)); pB.y = eyB;      // 388번(결정 #630): 앉음/중간/서 있음 눈높이(앞뒤 거리 bz0는 기준 높이 1.3으로 고정)
    pB.z = -R.D / 2 + clamp((bz0 + R.D / 2) * V.ed, 0.9, 18);      // 383번: 눈높이 앞뒤 거리 배율
    tB.set(pB.x - Math.sin(V.yaw) * 3, 1.12 + (eyB - 1.30) * 0.55, pB.z - Math.cos(V.yaw) * 3);
    var k = ease(V.t), fov = vf + (vfB - vf) * k;
    cam.position.lerpVectors(pA, pB, k); tgt.lerpVectors(tA, tB, k);
    if (V.s > 0.0005) {      // 속커튼 · 고르기 볼 때 — 고른 벌 앞으로
      var zf = focusAt(asp);
      if (zf) {
        if (!FC.on || FC.key === zf.key) { FC.p.copy(zf.p); FC.t.copy(zf.t); FC.key = zf.key; FC.on = true; }
        else { FC.p.lerp(zf.p, 0.18); FC.t.lerp(zf.t, 0.18); if (FC.p.distanceTo(zf.p) > 0.003 || FC.t.distanceTo(zf.t) > 0.003) invalidate(); else FC.key = zf.key; }
        var ks = ease(V.s) * k; cam.position.lerp(FC.p, ks); tgt.lerp(FC.t, ks); fov += (zf.fov - fov) * ks;
      }
    } else { FC.on = false; FC.key = ''; }
    if (V.h > 0.0005) {      // 밑단 보기 — 고른 커튼(블라인드)의 밑단에서 1 m쯤 떨어져, 바닥에서 한 뼘 남짓 높이에서 비스듬히
      var hp = hemPt(), kh = ease(V.h);
      if (hp) {
        WG[hp.wall].updateMatrixWorld();
        var a = 0.5 + V.hy, dd = hp.bl ? 0.75 : 0.45, ey = hp.bl ? hp.y + 0.3 : Math.max(0.006, hp.y / 2 + 0.004), ty = hp.bl ? hp.y - 0.03 : ey + (asp < 1 ? -0.035 : 0.06);      // 커튼은 아주 조금 올려다봐서 바닥보다 커튼이 더 들어오게 — 세로로 긴 화면(폰)은 아래 크기 칸이 밑단을 가리지 않게 조금 내려다본다      // 커튼: 눈을 틈 높이(바닥에서 1 cm 안팎)에 두고 수평으로 — 밑단과 바닥 사이 틈이 뒤의 빛으로 보이고, 치수선이 틈과 겹쳐 보인다 · 블라인드: 조금 위에서 창턱과 같이
        var hc = L2W(hp.wall, hp.x + Math.sin(a) * dd, ey, hp.z + Math.cos(a) * dd).clone(), ht = L2W(hp.wall, hp.x, ty, hp.z).clone();
        hc.x = clamp(hc.x, -R.W / 2 + 0.08, R.W / 2 - 0.08); hc.z = clamp(hc.z, -R.D / 2 + 0.08, R.D / 2 - 0.08);
        cam.position.lerp(hc, kh); tgt.lerp(ht, kh); fov += (42 * Math.PI / 180 - fov) * kh;
      }
    }
    if (V.c > 0.0005) {      // 415번: 우드 모서리 가까이 보기 — 옆 모서리에 28 cm쯤 다가가 직각 ↔ 라운드 비교
      var cp = cornerPt(), kc = ease(V.c);
      if (cp) {
        WG[cp.wall].updateMatrixWorld();
        var ca = cp.side * 0.55 + V.cy, cdd = 0.28, cey = clamp(cp.y + 0.11, 0.12, R.H - 0.08);
        var cc = L2W(cp.wall, cp.x + Math.sin(ca) * cdd, cey, cp.z + Math.cos(ca) * cdd).clone(), ct = L2W(cp.wall, cp.x, cp.y, cp.z).clone();
        cc.x = clamp(cc.x, -R.W / 2 + 0.06, R.W / 2 - 0.06); cc.z = clamp(cc.z, -R.D / 2 + 0.06, R.D / 2 - 0.06);
        cam.position.lerp(cc, kc); tgt.lerp(ct, kc); fov += (38 * Math.PI / 180 - fov) * kc;
      }
    }
    furRoot.visible = V.h < 0.5 && V.c < 0.5 && S.hideFur !== 2;      // 밑단 · 모서리 가까이 보기에서는 가구를 걷는다 · 342번 · 415번
    cam.fov = fov * 180 / Math.PI; cam.aspect = asp; cam.near = (V.h > 0.02 || V.c > 0.02) ? 0.004 : 0.05; cam.updateProjectionMatrix(); cam.lookAt(tgt); cam.updateMatrixWorld();      // near: 가까이 볼 때 코앞이 잘리지 않게(415번)
    var riseOn = RISE.k > 0.001, riseSy = Math.max(0.001, RISE.k), ceilOn = RISE.k > 0.999;
    WALLS.forEach(function (w, i) { w.vis.visible = riseOn && tmp.copy(cam.position).sub(w.pos).dot(w.n) > 0.02; w.vis.scale.y = riseSy; WG[i].visible = w.vis.visible; if (w.shBody.visible !== riseOn) { w.shBody.visible = riseOn; SUN.dirty = true; } w.shBody.scale.y = riseSy; });      // 눈과 방 사이를 막는 벽은 걷되 그림자 전용 벽은 유지(405번)
    ceil.visible = ceilOn; if (roofSh.visible !== ceilOn) { roofSh.visible = ceilOn; SUN.dirty = true; }      // 405번: 천장이 닫히면 햇빛 그림자도 천장을 고려
    var eyeK = ease(V.t);      // 412번: 눈높이에서는 방 뼈대 검은 모형 선 완전 제거(모형 보기만 옅은 0.24 유지)
    lineMat.opacity = 0.24 * (1 - eyeK); lineMat.visible = lineMat.opacity > 0.005;
    if (LMP.darkE) LMP.darkE.opacity = 0.28 * (1 - eyeK) + 0.04 * eyeK;
    ceilE.visible = cam.position.y < R.H && V.t < 0.5;
    aoWallMat.opacity = 0; aoWallMat.visible = false;      // 416번: 벽·바닥·천장 모서리 그림자 띠 제거(모형 보기 천장 흐릿함 · 코너 어색함 해소)
    aoBoxMat.opacity = cam.position.y < R.H - 0.05 ? Math.max(0.02, 0.10 * (1 - LT.covev * 0.85)) * eyeK : 0; aoBoxMat.visible = aoBoxMat.opacity > 0.005;
    var show = V.t < 0.02 && S.step === 'measure' && A.room; dimW.visible = dimD.visible = show;
    dimW.scale.z = cam.position.z >= 0 ? 1 : -1; dimD.scale.x = cam.position.x >= 0 ? 1 : -1;
    sceneSync();      // 19판: 눈 자리에 맞춰 창밖 사진의 조각을 다시 가리킨다
  }
  // 치수 글자와 손잡이 — 지금 순서의 것만 뜬다 (재기: 방 · 창 / 고르기: 커튼 자리)
  var OV = {}, LABEL = { rw: '공간 가로', rd: '공간 깊이', wl: '창 가로', wr: '창 가로', wt: '창 위', wb: '창 아래', ct: '커튼 다는 높이', cb: '커튼 길이', cs: '커튼 폭', cr: '커튼 폭 오른쪽 끝', co: '여닫기', cl: '여닫기 왼쪽 자락', fh: '가구 높이', bx: '커튼박스 자리' };
  ['dw', 'dd', 'dn', 'df', 'dg', 'b1', 'b2', 'dc'].forEach(function (k) { var el = document.createElement('span'); el.className = 'dim'; over.appendChild(el); OV[k] = el; });
  Object.keys(LABEL).forEach(function (k) { var el = document.createElement('button'); el.className = 'grip' + (/^(ct|cb|cs|cr|co|cl)$/.test(k) ? ' hg pt' : ''); el.type = 'button'; el.dataset.grip = k; el.setAttribute('aria-label', LABEL[k]); over.appendChild(el); OV[k] = el; });
  // ───── 292번(결정 #484): 가장자리 잡기 — 선택 화면에서 커튼 · 블라인드의 가장자리 어디든 잡고 끈다. 평소에는 아무것도 안 보인다 ─────
  // HG.sig: 손잡이가 놓인 장면(바뀌면 잠깐 보여 준다) · t / nt: 사라지는 때를 재는 시계 · HGK: 가장자리 잡기를 따르는 손잡이
  var HG = { sig: '', t: 0, nt: 0 }, HGK = ['ct', 'cb', 'cs', 'cr', 'co', 'cl', 'bx'];
  function hgWake(ms) { over.classList.add('hgw'); clearTimeout(HG.t); HG.t = setTimeout(function () { over.classList.remove('hgw'); }, ms); }      // 잠깐 보였다가 스르르 사라진다 — 선택 화면에 들어올 때 · 방을 톡 누를 때 · 손잡이를 놓은 뒤
  function hgAct(id) { var on = HGK.indexOf(id) >= 0; HGK.forEach(function (k) { OV[k].classList.toggle('hga', k === id); }); over.classList.toggle('hgd', on); }      // 끄는 동안: 잡은 가장자리만 굵게 남고 나머지는 비킨다
  function hgNu(k) {      // 오른쪽 장의 − + 를 누르는 동안 그 숫자가 움직이는 가장자리를 방에서 짚어 준다(가로 = 양옆 · 창 왼쪽/오른쪽 = 그쪽 · 높이 = 아랫단)
    var ids = !k ? [] : kindNow() === 'blind' ? (k === 'w' ? ['cs', 'cr'] : []) : k === 'w' ? ['cs', 'cr'] : k === 'ml' ? ['cs'] : k === 'mr' ? ['cr'] : ['cb'];
    clearTimeout(HG.nt);
    if (k) ['cs', 'cr', 'cb'].forEach(function (g) { OV[g].classList.toggle('hgn', ids.indexOf(g) >= 0); });
    else HG.nt = setTimeout(function () { ['cs', 'cr', 'cb'].forEach(function (g) { OV[g].classList.remove('hgn'); }); }, 900);
  }
  function hgCls(el, ln, ns, bh) {      // ln: 가장자리 전체를 따라가는 선 / pt: 가운데 한 점의 짧은 선(가장자리를 화면에 놓을 수 없을 때 · 커튼박스) · ns: 위아래로 움직이는 것 · bh: 누운 짧은 선
    var cl = el.classList;
    if (cl.contains('ln') !== ln || cl.contains('pt') === ln) { cl.toggle('ln', ln); cl.toggle('pt', !ln); if (!ln) { cl.remove('gp'); el.style.width = ''; el.style.marginLeft = ''; } }
    if (cl.contains('ns') !== ns) cl.toggle('ns', ns);
    if (cl.contains('bh') !== bh) cl.toggle('bh', bh);
  }
  function hgXY(wall, lx, y, lz) { var p = L2W(wall, lx, y, lz); tmp.set(p.x, p.y, p.z).project(cam); return tmp.z > -1 && tmp.z < 1 ? [(tmp.x * 0.5 + 0.5) * SW, (-tmp.y * 0.5 + 0.5) * SH] : null; }
  function hgSeg(el, wall, xa, ya, xb, yb, z, ns, gap) {      // 가장자리 한 변을 화면에 눕힌다 — 변 전체가 폭 48px의 누르는 띠(모서리에서 서로 덜 겹치게 양끝을 20px씩 줄인다). gap: 변 가운데 천이 없는 구간 [시작, 끝](0 ~ 1) — 선은 천이 있는 자리에만 긋는다
    var p = WG[wall].visible ? hgXY(wall, xa, ya, z) : null, q = p ? hgXY(wall, xb, yb, z) : null;
    if (!p || !q) { hgCls(el, false, ns, ns); return; }
    var dx = q[0] - p[0], dy = q[1] - p[1], full = Math.sqrt(dx * dx + dy * dy), len = Math.max(48, full - 40), cut = (full - len) / 2, gp = !!gap && gap[1] - gap[0] > 0.004;
    hgCls(el, true, ns, false); el.hidden = false;
    if (el.classList.contains('gp') !== gp) el.classList.toggle('gp', gp);
    if (gp) { el.style.setProperty('--g0', clamp(gap[0] * full - cut, 0, len).toFixed(1) + 'px'); el.style.setProperty('--g1', clamp(gap[1] * full - cut, 0, len).toFixed(1) + 'px'); }
    el.style.width = len.toFixed(1) + 'px'; el.style.marginLeft = (-len / 2).toFixed(1) + 'px';
    el.style.transform = 'translate(' + ((p[0] + q[0]) / 2).toFixed(1) + 'px,' + ((p[1] + q[1]) / 2).toFixed(1) + 'px) rotate(' + Math.atan2(dy, dx).toFixed(4) + 'rad)';
  }
  function hgOver(c, bl, b, bb, shp, svw) {      // updateOver가 손잡이를 놓은 바로 뒤에 — 가장자리 전체로 다시 놓는다. 밑단 가까이 보기처럼 가장자리를 화면에 놓을 수 없으면 가운데 한 점 그대로
    var line = c && V.h < 0.5 && V.c < 0.5, pw = b.wall, cur = S.step === 'cur', sig;
    if (OV.bx.classList.contains('hg') !== cur) OV.bx.classList.toggle('hg', cur);      // 커튼박스 손잡이: 선택 화면에서만 따른다(측정 화면은 흰 막대 그대로)
    hgCls(OV.bx, false, false, true);
    OV.cl.hidden = true;      // 왼쪽 자락의 안쪽 끝은 put()을 안 거치므로 여기서 늘 숨겨 두고, 아래에서 놓을 수 있을 때만 다시 보인다
    if (!line) { hgCls(OV.ct, false, true, true); hgCls(OV.cb, false, true, true); hgCls(OV.cs, false, false, false); hgCls(OV.cr, false, false, false); hgCls(OV.co, false, bl, bl); }
    else if (bl) {      // 블라인드: 양옆(가로) · 아랫단(올리고 내리기)
      hgSeg(OV.cs, bb.wall, bb.cx - bb.w / 2, bb.y, bb.cx - bb.w / 2, bb.top, bb.zo, false);
      hgSeg(OV.cr, bb.wall, bb.cx + bb.w / 2, bb.y, bb.cx + bb.w / 2, bb.top, bb.zo, false);
      hgSeg(OV.co, bb.wall, bb.cx - bb.w / 2, bb.y, bb.cx + bb.w / 2, bb.y, bb.zo, true);
    } else {      // 커튼 한 벌: 양옆(가로) · 아랫단 · 윗단(커튼박스가 없을 때) · 두 자락의 안쪽 끝(여닫기 — 점선)
      var x0 = b.cx - b.cw / 2, x1 = b.cx + b.cw / 2, zz = shp ? b.zs : b.zd;
      if (b.one) {      // 396번: 한 장 커튼 — 움직이는 선두 끝 하나(OV.co)와 빈 구간(gap)
        var span1 = shp ? svw : b.cw, fw1 = Math.min(shp ? b.sdw : b.dw, span1), frac1 = fw1 / Math.max(0.01, span1);
        var xLead = b.openDir === 'left' ? ((shp ? b.cx - svw / 2 : x0) + fw1) : ((shp ? b.cx + svw / 2 : x1) - fw1);
        var gap1 = b.openDir === 'left' ? [frac1, 1] : [0, 1 - frac1];
        if (!bx(pw).on) hgSeg(OV.ct, pw, x0, b.topY, x1, b.topY, b.zd, true, gap1);
        hgSeg(OV.cb, pw, x0, b.botY, x1, b.botY, b.zd, true, gap1);
        hgSeg(OV.cs, pw, x0, b.botY, x0, b.topY, b.zd, false);
        hgSeg(OV.cr, pw, x1, b.botY, x1, b.topY, b.zd, false);
        hgSeg(OV.co, pw, xLead, b.botY, xLead, b.topY, zz, false);
        OV.cl.hidden = true;
      } else {
        var fw = shp ? Math.min(b.sdw, svw / 2) : b.dw, xr = shp ? b.cx + svw / 2 - fw : x1 - fw, xl = shp ? b.cx - svw / 2 + fw : x0 + fw;
        var gap = [fw / Math.max(0.01, b.cw), 1 - fw / Math.max(0.01, b.cw)];
        if (!bx(pw).on) hgSeg(OV.ct, pw, x0, b.topY, x1, b.topY, b.zd, true, gap);
        hgSeg(OV.cb, pw, x0, b.botY, x1, b.botY, b.zd, true, gap);
        hgSeg(OV.cs, pw, x0, b.botY, x0, b.topY, b.zd, false);
        hgSeg(OV.cr, pw, x1, b.botY, x1, b.topY, b.zd, false);
        hgSeg(OV.co, pw, xr, b.botY, xr, b.topY, zz, false);
        if (xr - xl > 0.02) hgSeg(OV.cl, pw, xl, b.botY, xl, b.topY, zz, false); else OV.cl.hidden = true;
      }
    }
    sig = c ? [S.step, kindNow(), S.csel, S.wsel, S.part, S.view].join('|') : '';      // 선택 화면에 들어오거나 · 다른 벌(겹)을 고르거나 · 밑단 보기에서 돌아오면 — 어디를 잡을 수 있는지 잠깐 보여 준다
    if (sig !== HG.sig) { HG.sig = sig; if (sig) hgWake(1800); }      // 342번: 2.6초 → 1.8초
  }
  function hgGrab(e) {      // 잡은 자리와 가장자리의 차이를 기억한다 — 끌기 시작할 때 가장자리가 손가락 밑으로 튀지 않고 잡은 자리 그대로 따라온다
    hgAct(drag.id);
    if (S.step !== 'cur' || !/^(cs|cr|ct|cb|co|cl)$/.test(drag.id)) return;
    var id = drag.id, bl = kindNow() === 'blind', b = bl ? BB() : CB(), p = wallHit(e, b.wall, bl ? b.zo : b.zd), ex = null, ey = null; if (!p) return;
    if (bl) { if (id === 'cs') ex = b.wx - b.w / 2; else if (id === 'cr') ex = b.wx + b.w / 2; else if (id === 'co') ey = b.y; }      // 블라인드 가로는 창 가운데(wx)에서 양옆으로 세므로 같은 기준으로 — 한쪽이 막혀 치우친 블라인드도 잡는 순간 튀지 않는다
    else if (id === 'cs') ex = b.cx - b.cw / 2; else if (id === 'cr') ex = b.cx + b.cw / 2; else if (id === 'ct') ey = b.topY; else if (id === 'cb') ey = b.botY;
    else { var sh2 = kindNow() === 'sheer' || S.part === 'sheer', sv2 = Math.min(b.cw, wlen(b.wall) - 0.006), span2 = sh2 ? sv2 : b.cw, fw2 = Math.min(sh2 ? b.sdw : b.dw, b.one ? span2 : span2 / 2), hw2 = span2 / 2; ex = b.one ? (b.openDir === 'left' ? b.cx - hw2 + fw2 : b.cx + hw2 - fw2) : (id === 'cl' ? b.cx - hw2 + fw2 : b.cx + hw2 - fw2); }
    drag.hof = { x: ex == null ? 0 : ex - p.x, y: ey == null ? 0 : ey - p.y };
  }
  function put(el, x, y, z, on) {
    if (!on) { if (!el.hidden) el.hidden = true; return; }
    tmp.set(x, y, z).project(cam);
    var ok = tmp.z > -1 && tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05;
    if (el.hidden !== !ok) el.hidden = !ok;
    if (ok) { var tr = 'translate(' + ((tmp.x * 0.5 + 0.5) * SW).toFixed(1) + 'px,' + ((-tmp.y * 0.5 + 0.5) * SH).toFixed(1) + 'px)' + (el.classList.contains('dim') ? ' translate(-50%,-50%)' : ''); if (el._pbrTr !== tr) { el._pbrTr = tr; el._pbrFullTr = ''; el.style.transform = tr; } }      // 416번: 보조 오프셋 재계산용 초기화
  }
  var v3 = new THREE.Vector3();
  function L2W(wall, lx, y, lz) { return v3.set(lx, y, lz).applyMatrix4(WG[wall].matrixWorld); }      // 벽 기준 자리 → 방 안의 자리
  function putL(el, wall, lx, y, lz, on) { var p = L2W(wall, lx, y, lz); put(el, p.x, p.y, p.z, on && WG[wall].visible); }
  function updateOver() {
    var sx = cam.position.x >= 0 ? 1 : -1, sz = cam.position.z >= 0 ? 1 : -1, top = V.t < 0.02, still = (top || V.t > 0.98) && (V.h < 0.02 || V.h > 0.98) && (V.c < 0.02 || V.c > 0.98) && (V.s < 0.02 || V.s > 0.98), T = R.T, e = 0.01;
    WG.forEach(function (g) { g.updateMatrixWorld(); });
    var room = top && S.step === 'measure' && A.room && RISE.k > 0.999;
    OV.dw.textContent = cm(R.W) + ' cm'; OV.dd.textContent = cm(R.D) + ' cm';
    put(OV.dw, 0, 0, sz * (R.D / 2 + T + 0.42), room); put(OV.dd, sx * (R.W / 2 + T + 0.42), 0, 0, room);
    put(OV.rw, sx * (R.W / 2 + T / 2), 0.03, 0, room && canEdit('room')); put(OV.rd, 0, 0.03, sz * (R.D / 2 + T / 2), room && canEdit('room'));      // 417번: 단계별 자동 잠금
    var sw = WINS[S.wsel] || WINS[0], wv = S.step === 'measure' && still && A.win && GLS.k > 0.999, w = wv && canEdit('win'), wy = (sw.sill + sw.top) / 2;
    putL(OV.wl, sw.wall, sw.x - sw.w / 2, wy, e, w); putL(OV.wr, sw.wall, sw.x + sw.w / 2, wy, e, w); putL(OV.wt, sw.wall, sw.x, sw.top, e, w); putL(OV.wb, sw.wall, sw.x, sw.sill, e, w);
    OV.dn.textContent = cm(sw.w) + ' × ' + cm(sw.top - sw.sill) + ' cm'; putL(OV.dn, sw.wall, sw.x, sw.top - sw.sill < 1 ? (sw.sill > 0.5 ? sw.sill - 0.22 : sw.top + 0.22) : wy, e, wv);      // 작은 창은 글자가 창을 가리지 않게 창 아래(바닥에 가까우면 위)에
    var fi = S.step === 'measure' && still && canEdit('fur') ? selItem() : null, fsp = fi ? shapeOf(fi) : null, fo = !!fi && !fi.ghost && fi.grow == null && !(fsp && (fsp.ceil || fsp.wallHi));      // 417번: 가구 단계·잠금 연동
    if (fi) OV.df.textContent = cm(fi.h) + ' cm';
    put(OV.fh, fi ? fi.x : 0, fi ? fi.h : 0, fi ? fi.z : 0, fo); put(OV.df, fi ? fi.x : 0, fi ? fi.h + 0.24 : 0, fi ? fi.z : 0, fo);
    var kd = kindNow(), c = S.step === 'cur' && still && roomReady() && !!kd && V.c < 0.5, b = CB(), pw = b.wall, bl = kd === 'blind', bb = BB();
    putL(OV.ct, pw, b.cx, b.topY, b.zd, c && !bl && !bx(pw).on); putL(OV.cb, pw, b.cx, b.botY, b.zd, c && !bl);
    if (bl) putL(OV.cs, bb.wall, bb.cx - bb.w / 2, bb.top - bb.h / 2, bb.zo, c); else putL(OV.cs, pw, b.cx - b.cw / 2, b.cy, b.zd, c);
    putL(OV.cr, pw, b.cx + b.cw / 2, b.cy, b.zd, c && !bl);      // 266번: 오른쪽 끝 손잡이 — 창 기준은 양옆을 따로
    var cid = c && !bl && drag && drag.type === 'grip' ? drag.id : '', cdo = /^(cs|cr|cb|ct)$/.test(cid);      // 266번(결정 #414): 끄는 동안 손잡이 곁에 cm — 가로와 그쪽 여유 · 높이와 창 아래(바닥에서)
    if (cdo) OV.dc.textContent = cid === 'cs' || cid === 'cr' ? '가로 ' + cm(b.cw) + ' cm' + (b.mode === 'win' ? ' · 창 ' + (cid === 'cs' ? '왼쪽 ' + cm(b.ml) : '오른쪽 ' + cm(b.mr)) + ' cm' : '') : '높이 ' + cm(b.len) + ' cm' + (b.hem === 'win' ? ' · 창 아래 ' + cm(b.below) + ' cm' : ' · 바닥에서 ' + cm(b.botY) + ' cm');
    putL(OV.dc, pw, cid === 'cs' ? b.cx - b.cw / 2 : cid === 'cr' ? b.cx + b.cw / 2 : b.cx, cid === 'cb' ? b.botY : cid === 'ct' ? b.topY : b.cy, b.zd, cdo);
    if (cdo && !OV.dc.hidden) { var dcx = (tmp.x * 0.5 + 0.5) * SW, dch = OV.dc.offsetWidth / 2 + 8, dcs = clamp(dcx, dch, Math.max(dch, SW - dch)) - dcx, dcTr = (OV.dc._pbrTr || '') + ' translateY(-52px)' + (dcs ? ' translateX(' + dcs.toFixed(1) + 'px)' : ''); if (OV.dc._pbrFullTr !== dcTr) { OV.dc._pbrFullTr = dcTr; OV.dc.style.transform = dcTr; } }      // 416번: 멈춘 프레임마다 위로 날아가던 += 누적 버그 수정
    var shp = kd === 'sheer' || (kd === 'double' && S.part === 'sheer'), svw = Math.min(b.cw, wlen(pw) - 0.006);      // 19판: 속지를 고르는 동안에는 여닫기 손잡이가 속지의 안쪽 끝에 뜬다(겉지는 걷혀 있다)
    if (bl) putL(OV.co, bb.wall, bb.cx, bb.y, bb.zo, c); else if (b.one) { var spO = shp ? svw : b.cw, fwO = Math.min(shp ? b.sdw : b.dw, spO); putL(OV.co, pw, b.openDir === 'left' ? (b.cx - spO / 2 + fwO) : (b.cx + spO / 2 - fwO), b.cy, shp ? b.zs : b.zd, c); } else if (shp) putL(OV.co, pw, b.cx + svw / 2 - Math.min(b.sdw, svw / 2), b.cy, b.zs, c); else putL(OV.co, pw, b.cx + b.cw / 2 - b.dw, b.cy, b.zd, c);
    var bw = boxWall(), bq = bw != null ? bx(bw) : NOBOX, bs = bw != null ? boxSeg(bw) : null, bL = bw != null ? wlen(bw) : 0;      // 커튼박스 자리 손잡이 — 박스가 벽보다 짧을 때만, 박스 앞턱 가운데에
    var bon = canEdit('box') && bw != null && still && V.h < 0.02 && V.c < 0.02 && bq.on && bq.k > 0.999 && !bs.full && (S.step === 'measure' ? answered('box') && S.q !== 'room' : c);      // 417번: 단계별 자동 잠금 연동
    putL(OV.bx, bw || 0, bs ? (bs.a + bs.b) / 2 : 0, R.H, bq.d + 0.014, bon);
    hgOver(c, bl, b, bb, shp, svw);      // 292번: 가장자리 잡기
    var bdr = bon && drag && drag.type === 'grip' && drag.id === 'bx';      // 끄는 동안만: 박스 양옆에 벽 끝까지 남은 거리
    putL(OV.b1, bw || 0, bs ? (bs.a - bL / 2) / 2 : 0, R.H - 0.05, bq.d, bdr && bs.a > -bL / 2 + 0.005); putL(OV.b2, bw || 0, bs ? (bs.b + bL / 2) / 2 : 0, R.H - 0.05, bq.d, bdr && bs.b < bL / 2 - 0.005);
    if (bs) { OV.b1.textContent = cm(bs.a + bL / 2) + ' cm'; OV.b2.textContent = cm(bL / 2 - bs.b) + ' cm'; }
    var hp = V.h > 0.98 && c ? hemPt() : null, hd = !!hp && hp.gap >= 0 && hp.gap <= 0.3;      // 뜬 거리 — 바닥(블라인드는 창턱)에서 30 cm 안일 때만
    hemDim.visible = hd;
    if (hd) {      // 아래(바닥 · 창턱)와 밑단에 가로 눈금, 그 사이를 화살촉 둘이 가리킨다. 틈이 좁으면 화살촉은 틈 밖에서 안쪽을 가리킨다(도면의 작은 치수처럼). 숫자는 틈 위로 비켜 선다 — 간격을 가리지 않게
      var g = hp.gap, base = hp.base + 0.0008, anc = L2W(hp.wall, hp.x, base, hp.f + 0.012).clone(), dist = cam.position.distanceTo(anc), px = dist * 2 * Math.tan(cam.fov * Math.PI / 360) / SH;      // px: 그 자리에서 화면 1 px의 길이
      var lt = 2 * px, al = 10 * px, aw = 4.5 * px, tw = Math.max(0.044, 34 * px), small = g < 2 * al + 6 * px, P2 = [], I2 = [];
      function quad(x0, y0, x1, y1) { var n = P2.length / 3; P2.push(x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0); I2.push(n, n + 1, n + 2, n, n + 2, n + 3); }
      function tri(tx, ty, dir) { var n = P2.length / 3; P2.push(tx, ty, 0, tx - aw, ty - dir * al, 0, tx + aw, ty - dir * al, 0); I2.push(n, n + 1, n + 2); }      // 끝이 (tx, ty), dir: 1 위를 · -1 아래를 가리킴
      quad(-tw / 2, -lt / 2, tw / 2, lt / 2); quad(-tw / 2, g - lt / 2, tw / 2, g + lt / 2);      // 눈금 둘
      if (!small) { quad(-lt / 2, al * 0.8, lt / 2, g - al * 0.8); tri(0, g, 1); tri(0, 0, -1); hemLift = 0; }      // 틈이 넉넉하면 안에서 바깥을 가리킨다
      else { var tail = al * 1.6; tri(0, g, -1); quad(-lt / 2, g + al * 0.8, lt / 2, g + al + tail); tri(0, 0, 1); quad(-lt / 2, -al - tail * 0.6, lt / 2, -al * 0.8); hemLift = al + tail; }      // 좁으면 밖에서 안으로
      var hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); hg.setIndex(I2); setGeo(hemDim, hg);
      var par = WG[hp.wall]; if (hemDim.parent !== par) par.add(hemDim);
      hemDim.position.set(hp.x, base, hp.f + 0.012); par.updateMatrixWorld();
      var cl = par.worldToLocal(cam.position.clone()); hemDim.rotation.set(0, Math.atan2(cl.x - hp.x, cl.z - (hp.f + 0.012)), 0);      // 눈 쪽을 본다(옆으로 돌려 봐도 납작해지지 않게)
      OV.dg.textContent = cm(g) + ' cm';
    }
    putL(OV.dg, hp ? hp.wall : 0, hp ? hp.x : 0, hp ? hp.base + 0.0008 + hp.gap + hemLift : 0, hp ? hp.f + 0.012 : 0, hd);
    if (hd && !OV.dg.hidden) { var dgTr = (OV.dg._pbrTr || '') + ' translateY(-50%) translateY(-10px)'; if (OV.dg._pbrFullTr !== dgTr) { OV.dg._pbrFullTr = dgTr; OV.dg.style.transform = dgTr; } }      // 416번: 뜬 거리 박스 += 누적 버그 수정
    OV.dg.classList.toggle('hem', hd);
  }
  function frame(now) {
    if (OPDUE) { OPDUE = false; if (ALIVE) { openGeo(); syncOpen(); paintUI(); } }
    raf = 0; if (tweens.length) SUN.dirty = true;
    for (var i = tweens.length - 1; i >= 0; i--) {
      var t = tweens[i], k = Math.min(1, (now - t.t0) / t.dur);
      t.fn(ease(k)); if (k >= 1) { tweens.splice(i, 1); if (t.done) t.done(); }
    }
    scene.scale.set(FL.w, 1, FL.d);
    updateCam(); updateOver(); sunSync();
    if (SUN.dirty) { var smGap = LT.flow || QUICK ? 0 : (PBR_OPT.IS_TABLET ? 32 : 16); if (SUN.mv && smGap > 0 && now - (SUN.t || 0) < smGap) { if (!SUN.later) SUN.later = setTimeout(function () { SUN.later = 0; invalidate(); }, smGap + 2); } else { SUN.mv = false; SUN.t = now; SUN.dirty = false; WALLS.forEach(function (w, i) { SUN.lit[i] = w.n.dot(SUN.d) > 0.05; }); PBR_OPT.markShadowDirty(); } }
    PBR_OPT.renderSheerBackdrop({ POOL: POOL, furRoot: furRoot, hemDim: hemDim, GLSU: GLSU, scene: scene, cam: cam });      // 418번: 속지 뒤 3D 샷시·난간·창밖 통째 흐림 패스
    cam.layers.set(0); renderer.autoClear = true; renderer.render(scene, cam);      // 403·418번: 단일 HDR 물리 패스 + 광학 속지 합성
    if (tweens.length) invalidate();
  }

  // ───── 누르기 · 끌기 ─────
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitV = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0); ray.layers.enable(4);      // 293번: 4번 층의 커튼 · 창도 눌린다
  function aim(e) { var r = stage.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam); }
  function planeAt(e, n, c) { aim(e); return ray.ray.intersectPlane(new THREE.Plane(n, c), hitV) ? { x: hitV.x, y: hitV.y, z: hitV.z } : null; }
  function floorAt(e, y) { return planeAt(e, UP, -(y || 0)); }
  function wallHit(e, wall, off) {      // 그 벽 앞 off만큼 떨어진 면에서 손가락이 닿는 자리(벽 기준)
    var n = WALLS[wall].n, p0 = WALLS[wall].pos, l; aim(e);
    if (!ray.ray.intersectPlane(new THREE.Plane(n, -(n.x * (p0.x + n.x * off) + n.z * (p0.z + n.z * off))), hitV)) return null;
    WG[wall].updateMatrixWorld(); l = WG[wall].worldToLocal(hitV.clone()); return { x: l.x, y: l.y };
  }
  function thingAt(e) {      // 가구 · 커튼 · 창 가운데 눈에 가장 가까운 것을 집는다
    aim(e); var list = [], key, o;
    function add(m) { if (m.visible && m.parent && m.parent.visible) list.push(m); }
    if (S.hideFur !== 2) S.items.forEach(function (it) { list = list.concat(it.meshes || []); });      // 342번: 안 보이는 가구는 눌리지 않음(뒤의 커튼 · 창이 눌림)
    for (key in POOL) { o = POOL[key]; if (o.kind === 'glass') add(o.m); else if (o.kind === 'set') { add(o.l.m); add(o.r.m); add(o.sh); } else if (o.kind === 'blind') add(o.hit); }      // 블라인드는 판 전체가 누르는 자리(살 사이로 창이 눌리지 않게)
    var hit = ray.intersectObjects(list, false); if (!hit.length) return null;
    o = hit[0].object; return o.userData.fur != null ? { fur: o.userData.fur } : o.userData.hit;
  }
  function winMove(e) {      // 창을 끌어 벽을 따라 옮긴다 — 모서리를 넘기면 옆 벽으로
    var w = WINS[drag.j], order = [w.wall, 0, 1, 3], i, wl, h, L;
    for (i = 0; i < order.length; i++) {
      wl = order[i]; if ((i > 0 && wl === w.wall) || !WG[wl].visible) continue;
      h = wallHit(e, wl, 0); L = wlen(wl);
      if (!h || Math.abs(h.x) > L / 2 + (i === 0 ? 0.25 : 0) || h.y < -0.4 || h.y > R.H + 0.4) continue;
      if (wl !== w.wall) {
        if (!WINS.some(function (o) { return o !== w && o.wall === wl; })) { var bs = BOXES[w.wall], bt = BOXES[wl]; bt.tk++; bt.on = bs.on; bt.k = bs.on ? 1 : 0; bt.h = bs.h; bt.d = bs.d; bt.len = null; bt.at = null; }      // 창이 없던 벽으로 넘어가면 떠난 벽의 커튼박스를 물려받는다(ㄱ자 박스는 이어져 있다) — 다르면 커튼박스 물음에서 벽마다 고친다
        w.wall = wl; drag.ox = 0; w.w = Math.min(w.w, L - 0.3);
      }
      w.x = snap(h.x - drag.ox, 0.01); break;
    }
    layout(); render(false);
  }
  function overStage(x, y) { var r = stage.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }
  function select(s) { S.sel = s; buildFurs(); paintUI(); invalidate(); }
  function setEyeH(idx) {      // 388번(결정 #630): 눈높이 3단 전환(0 앉음 1.08 m · 1 중간 1.30 m · 2 서 있음 1.58 m)
    idx = clamp(idx | 0, 0, EYE_H.length - 1);
    S.eyeh = idx;
    var a = V.ey, b = EYE_H[idx].y, id = ++EYHID;
    if (Math.abs(a - b) > 0.0005) tween(360, function (k) { if (id === EYHID) V.ey = a + (b - a) * k; });
    else { V.ey = b; invalidate(); }
    paintHead();
  }
  function setView(v, reset) {
    if (v === 'hem' && !hemOK()) return;
    if (v === 'corner' && !cornerOK()) return;      // 415번
    if ((v === 'hem' || v === 'corner') && kindNow() === 'blind' && C.open > 0.001) { var o0 = C.open; tween(900, function (k) { C.open = o0 * (1 - k); openGeo(); }); }      /* 381번 · 415번 */      // 블라인드는 내려야 밑단 · 모서리가 보인다
    if (v === 'corner' && Math.abs(C.slit - 1) > 0.65) { C.slit = 1; slitGo(); }      // 415번: 모서리 가까이 보기 — 닫힌 날개면 수평(열림)으로 열어 둥근 끝이 잘 보이게
    S.view = v; var a = V.t, b = v === 'top' ? 0 : 1, y0 = V.yaw, h0 = V.h, h1 = v === 'hem' ? 1 : 0, q0 = V.hy, c0 = V.c, c1 = v === 'corner' ? 1 : 0, cq0 = V.cy, d0 = V.ed, d1 = 1, e0 = V.ey, rstE = !!reset && v === 'eye', eyId = rstE ? ++EYHID : 0;
    if (rstE) S.eyeh = 1;
    var dur = reset && Math.abs(a - b) < 0.01 && h0 < 0.01 && c0 < 0.01 ? 500 : v === 'hem' || h0 > 0.5 || v === 'corner' || c0 > 0.5 ? 1100 : 1500;
    tween(dur, function (k) { V.t = a + (b - a) * k; V.yaw = y0 * (1 - k); V.h = h0 + (h1 - h0) * k; if (h1 === 0) V.hy = q0 * (1 - k); V.c = c0 + (c1 - c0) * k; if (c1 === 0) V.cy = cq0 * (1 - k); if (v !== 'eye' || reset) V.ed = d0 + (d1 - d0) * k; if (rstE && eyId === EYHID) V.ey = e0 + (EYE_H[1].y - e0) * k; });
    paintTray(); paintHead();      // 장의 밑단 · 모서리 줄에도 점이 옮겨 간다
  }
  // 순서 옮기기 — 머리의 순서 · 뒤로 · 다음으로 옮기면 보는 자리도 따라간다(재기는 위에서, 고르기는 눈높이). 방 안의 것을 눌러 옮기면 보는 자리는 그대로
  // 순서 옮기기 — 머리의 순서 · 뒤로 · 다음으로 옮기면 보는 자리도 따라간다(측정은 위에서, 선택은 눈높이)
  function goStep(st, nav, q) {
    if (!canStep(st)) return;
    if (BLD && st === 'cur') return;      // 263번: 짓기에는 선택이 없다(측정이 끝나면 닫힘)
    var into = st === 'cur' && S.step !== 'cur';
    S.step = st; S.kopen = false; if (st !== 'measure') S.sel = null;
    S.q = q || firstOpen(st);
    if (into) { S.part = kindNow() === 'sheer' ? 'sheer' : 'drape'; S.cmp = false; if (S.part === 'sheer') S.night = false; }
    if (nav) { var v = st === 'measure' ? 'top' : 'eye'; if (v !== S.view && !((S.view === 'hem' || S.view === 'corner') && st === 'cur')) setView(v); }
    buildFurs(); sharesDirty = true;
    render();
  }
  var advT = 0;
  function advance(fresh) {      // 답 하나를 듣고 다음 물음으로 — 처음 답한 것이면 순서 끝에서 다음 순서로, 다시 답한 것이면 그 자리에 머문다
    var k = S.q, ses = SESSION; clearTimeout(advT);
    advT = setTimeout(function () {
      if (ses !== SESSION || S.q !== k) return;
      var nx = firstOpen(S.step);
      if (nx) { S.q = nx; render(); } else if (fresh) { S.q = null; nextStep(); } else { S.q = null; render(); }
    }, CALM ? 0 : 320);
  }
  function nextStep() { if (BLD && S.step === 'measure') { if (!ENDV) { ENDV = true; S.q = null; setView('eye'); sharesDirty = true; render(); return; } builtEnd(); return; } var si = STEPS.indexOf(S.step); if (si >= 0 && si < STEPS.length - 1) goStep(STEPS[si + 1], true); }      // 263번: 짓기는 측정 끝 = 닫기 · 267번: 그 전에 한 번 눈높이로 내려와 '다 지었습니다'
  function setBox(i, on) {
    var bq = BOXES[i]; if (bq.on === on) return;
    bq.on = on; var a = bq.k, b = on ? 1 : 0, id = ++bq.tk;
    tween(BMS || 520, function (k) { if (bq.tk !== id) return; bq.k = a + (b - a) * k; layout(); }      // 263번: 짓기는 0.9초
     , function () { if (bq.tk !== id) return; sharesDirty = true; render(); });
  }
  function pickOpt(k, v) {
    var fresh = !answered(k), d, i, opp = { '동': '서', '서': '동', '남': '북', '북': '남' };
    if (k === 'box') {      // 벽마다 있음 · 없음 — 모두 없음이면 바로 닫히고, 있음이 있으면 값을 확인하고 다음
      if (NUM.key !== 'box') return;
      d = String(v).split(':'); NUM.pick[+d[1]] = d[0]; NUM.i = -1; NUM.buf = '';
      for (i = 0; i < WINS.length; i++) if (WINS[i].wall === NUM.walls[+d[1]]) { S.wsel = i; break; }
      if (NUM.pick.every(function (p) { return p === 'n'; })) finishNum(); else { paintPanel(); invalidate(); }
      return;
    }
    keep();
    if (k === 'type') { A.type = v; }
    else if (k === 'dir') {      // 둘까지 — 마주 보는 쪽은 함께 고를 수 없다
      d = (A.dir || (P && P.dir) || []).slice(); i = d.indexOf(v);
      if (i >= 0) d.splice(i, 1); else { d = d.filter(function (x) { return x !== opp[v]; }); d.push(v); if (d.length > 2) d.shift(); }
      A.dir = d;
      sceneUse(scnNow());
      layout(); sceneSync(); render(); if (SUNK.k < 0.001 && d.length) sunIn(); return;      // 263번 · 384번 · 386번
    }
    else if (k === 'dtex' || k === 'stex') { HOUSE[k] = v; if (HOUSE[k + 'At'] == null) HOUSE[k + 'At'] = SI; }      // 질감은 집에 한 번 — 물은 공간을 적어 둔다
    else if (k === 'feel') { A.feel = v; S.cand = null; S.candName = null; S.fabric = null; S.settled = false; }
    else A[k] = v;
    sharesDirty = true; render(); advance(fresh);
  }
  var BEAT = false;      // 색이 박자에 맞춰 들어가는 동안
  function sunIn() {      // 263번: 창으로 빛이 든다 — 1.1초 (짓기 밖에서는 SUNK가 늘 1이라 아무것도 안 함)
    if (SUNK.k > 0.999) return;
    var a = SUNK.k; tween(1100, function (t) { SUNK.k = a + (1 - a) * t; patchMat.opacity = PATCH0 * SUNK.k; }, function () { SUNK.k = 1; sharesDirty = true; render(); });
  }
  function panelNext() {
    var k = S.q, nx;
    if (isNum(k) && NUM.key === k && NUM.sub != null && NUM.sub < 2 && NUM.i < 0) { buildSub(NUM.sub); NUM.sub++; paintPanel(); return; }      // 263번: 다음 한 번에 한 칸 — 가로 → 세로, 높이에서 벽이 선다
    if (isNum(k) && NUM.key === k) { commitNumBuf(); if (k !== 'box' || NUM.pick.every(function (p) { return p != null; })) finishNum(); return; }      // 407번: 다음 누를 때 입력 중인 숫자 확정
    if (BEAT) return;
    if (k && pre(k)) {      // 폰에서 잰 값을 그대로 받는다
      keep();
      if (k === 'dir') { A.dir = P.dir.slice(); sceneUse(scnNow()); layout(); sceneSync(); sunIn(); }      // 263번 · 386번: 확인하면 빛이 들고 면을 맞춤
      else if (k === 'color' && BLD) {      // 263번: 짓기는 '다음' 한 번에 하나 — 벽, 다음에 바닥(11-25 사장님 '나누자')
        if (S.wall == null) { S.wall = P.wall; sharesDirty = true; render(); return; }
        S.floor = P.floor; sharesDirty = true;
      }
      else if (k === 'color') {      // 벽이 먼저, 이어서 바닥 — 우리 집 색이 들어가는 것이 보이게 두 박자로
        var si0 = SESSION, wait = CALM ? 0 : 420;
        BEAT = true; S.wall = P.wall; sharesDirty = true; render();
        setTimeout(function () {
          if (SESSION !== si0 || S.q !== 'color') { BEAT = false; return; }
          S.floor = P.floor; sharesDirty = true; render();
          setTimeout(function () { BEAT = false; if (SESSION !== si0 || S.q !== 'color') return; S.q = firstOpen(S.step); sharesDirty = true; render(); if (!S.q) nextStep(); }, wait);
        }, wait);
        return;
      }
    }
    if (k === 'dir' && A.dir == null) { keep(); A.dir = []; sunIn(); }      // 263번
    if (k === 'fur' && BLD && P && P.furs && !A.fur) { keep(); var fz = P.furs; P.furs = null; fz.forEach(function (t) { var it = addFur(t.t, null, null, t.w && t.d && t.h ? t : null); if (t.hex && !it.hex) { it.hex = t.hex; it.cn = t.cn || '측정한 색'; } }); buildFurs(); sharesDirty = true; render(); return; }      // 263번: 짓기 — 폰에서 잰 가구는 '다음'을 누르면 솟아오르고, 한 번 더 누르면 마침
    if (k === 'view' && !A.view) { keep(); A.view = true; houseSyncOut(scnNow(), C.flr, sashHexNow()); }
    if (k === 'fur' && !A.fur) { keep(); A.fur = true; }
    if (k && !answered(k)) return;      // 답이 있어야 넘어간다
    nx = firstOpen(S.step);
    if (nx) { S.q = nx; sharesDirty = true; render(); } else { S.q = null; sharesDirty = true; render(); nextStep(); }
  }
  function buildSub(j) {      // 263번: 공간 크기 한 칸을 확인 — 가로면 점이 선으로, 세로면 선이 바닥으로 펴진다
    var e = NUM.ent, a, key = j === 0 ? 'w' : 'd';
    if (j === 0) R.W = e[0] = clamp(e[0], 1.5, RMAX[0]); else R.D = e[1] = clamp(e[1], 1.0, RMAX[1]);
    layout(); a = FL[key]; tween(BMS, function (t) { FL[key] = a + (1 - a) * t; });
  }
  function finishNum() {      // 숫자 물음을 닫는다 — 방이 그 크기로 부드럽게 바뀐다
    var key = NUM.key, first = !answered(key), from;
    keep(); from = glideStart(); applyNum(); NUM.key = null;
    if (key === 'box') A.box = NUM.pick.indexOf('y') >= 0 ? 'y' : 'n'; else A[key] = true;
    if (first && key === 'room') { var fw = FL.w, fd = FL.d; tween(BMS || 700, function (t) { RISE.k = t; FL.w = fw + (1 - fw) * t; FL.d = fd + (1 - fd) * t; }, function () { RISE.k = 1; FL.w = FL.d = 1; }); }      // 263번: 짓기는 0.9초 · 못 펴진 바닥도 함께
    if (first && key === 'win') tween(BMS || 450, function (t) {      // 263번: 짓기는 0.9초
      GLS.k = t; layout(); paintRoom(false); }, function () { GLS.k = 1; layout(); paintRoom(false); });      // 창이 벽을 뚫고 올라온다
    S.q = firstOpen(S.step);
    refit(); glideGo(from); sharesDirty = true; render();
  }
  function commitNumBuf() {      // 407번: 숫자 칸을 옮기거나 완료할 때 방금 적은 숫자를 버리지 않고 확정
    if (!NUM.key || NUM.i < 0 || !NUM.buf) return;
    var v = +NUM.buf; if (v >= (NUM.key === 'room' && NUM.i < 2 ? 2000 : 1000)) v /= 10;
    NUM.ent[NUM.i] = v / 100;
    NUM.buf = '';
    if (!NUM.seq && NUM.key === 'room' && NUM.sub != null && NUM.i < NUM.sub) { var fr = glideStart(); if (NUM.i === 0) R.W = NUM.ent[0] = clamp(NUM.ent[0], 1.5, RMAX[0]); else R.D = NUM.ent[1] = clamp(NUM.ent[1], 1.0, RMAX[1]); glideGo(fr); }
  }
  function keyPress(k) {      // 숫자판 — cm로 적는다. 비워 두고 다음이면 깔려 있는 값 그대로. 1000이 넘으면 mm로 잰 것(공간 가로 · 세로는 2000부터)
    if (!NUM.key || NUM.i < 0) return;
    if (k === 'del') { if (NUM.buf) NUM.buf = NUM.buf.slice(0, -1); else if (!NUM.seq) NUM.i = -1; else if (NUM.i > 0) NUM.i--; paintPanel(); return; }
    if (k !== 'go') { if (NUM.buf.length < 5) NUM.buf += k; paintPanel(); return; }
    commitNumBuf();
    if (!NUM.seq) { NUM.i = -1; paintPanel(); return; }      // 한 칸만 고친 것 — 확인으로 돌아간다
    NUM.i++;
    if (NUM.key === 'room' && BUILD && !answered('room') && NUM.i <= 2) buildSub(NUM.i - 1);      // 263번: 칸마다 적는 공간 — 적은 칸만큼 바닥이 펴진다
    if (NUM.i >= NUM.ent.length) finishNum(); else paintPanel();
  }

  function place(kind, key, e) {
    keep();
    var a;
    if (kind !== 'kind') S.kopen = false;
    if (kind === 'kind') {      // 구성 바꾸기(17판, 결정 #404) — 네 구성 가운데 하나. 고른 원단은 구성을 바꿔도 남는다(결정 #395). 새로 걸린 겹을 고르게 된다
      var k0 = kindNow(); S.kopen = false;
      if (key !== k0) { A.kind = key; S.part = key === 'sheer' || (key === 'double' && k0 === 'drape') ? 'sheer' : 'drape'; if (S.part === 'sheer') { S.cmp = C.sf == null; S.night = false; } }
    }
    else if (kind === 'bkind') { A.bkind = key; if (BK[key].band) C.slit = C.slit > 0.01 && C.slit < 1.99 ? 1 : 0; else if (!SLAT[key]) C.slit = Math.min(C.slit, 1); SLID++; SLV = C.slit; layout(); }      // 블라인드 종류 — 방의 블라인드가 그 종류로 다시 그려진다(콤비에는 '반쯤'이 없다)
    else if (kind === 'slit') { C.slit = +key; slitGo(); }      // 빛 조절(18판) — 살이 돌아가고 · 띠가 밀려 간다
    else if (kind === 'hem') { if (sheerMode()) C.lead = key === 'lead'; else C.dlead = key === 'lead'; hemGo(); }      // 밑단 — 고르고 있는 겹(겉지 · 속지)의 것
    else if (kind === 'tape') { C.tape = key === 'band'; layout(); }
    else if (kind === 'slat35') { C.slat35 = key === '35'; layout(); }      // 415번: 우드 날개 폭(50mm · 35mm)
    else if (kind === 'wround') { C.wround = key === 'rd'; layout(); }      // 415번: 우드 모서리(직각 · 라운드)
    else if (kind === 'lamp') C.lamp = key;      // 실내등 — 옮겨 가는 일은 render()의 lampGo가      // 속지 밑단 — 시접 · 리드밴드      // 블라인드 종류 — 방의 블라인드가 그 종류로 다시 그려진다
    else if (kind === 'surf') { a = String(key).split(':'); S[a[0]] = +a[1]; sharesDirty = true; render(); return; }
    else if (kind === 'type') { var p = e ? floorAt(e) : null, it = addFur(key, p && p.x, p && p.z); S.sel = { fur: it.id }; buildFurs(); }
    else if (kind === 'shape') { var fs = selItem(); if (fs) setShape(fs, +key); }      // 352번: 모양 칩(되돌리기는 place 맨 앞 keep이 남김)
    else if (kind === 'turn') { var ft = selItem(); if (ft) turnFur(ft); }      // 344번: 돌리기(되돌리기는 place 맨 앞 keep이 남김)
    else if (kind === 'size' && key === 'm') { var fm = selItem(); if (fm && fm.m0) { var fm0 = furNow(fm); fm.m = fm.m0; fm.hc = null; settleFur(fm); furGlide(fm, fm0); } }
    else if (kind === 'size') { a = String(key).split(':'); var f = selItem(); if (f) { var f0 = furNow(f); if (f.m) { f.m0 = f.m; f.m = null; } f.si[+a[0]] = +a[1]; if (sizesOf(f)[+a[0]][+a[1]].h != null) f.hc = null; settleFur(f); furGlide(f, f0); } }
    else if (kind === 'fin') finTap(key);      // 296번
    else if (kind === 'spleat') { C.spleat = key === 'wave' ? 'wave' : 'nabi'; layout(); }      // 373번: 속지 주름 — 양(폭 수)은 그대로
    else if (kind === 'openDir') { C.openDir = (key === 'left' || key === 'right') ? key : 'both'; runnerReset(); if (FIN) FIN.hand = true; layout(); }      // 396번: 한 장 커튼 여는 방식 전환 + 러너 초기화
    else if (kind === 'pleat') { C.pleat = key; if (FIN) FIN.hand = true; layout(); }      // 370·396번
    else if (kind === 'bat') { var sBat = sizeNow(); C.bat = key; track(sBat); layout(); }      // 417번: 창틀/천장/박스 전환 시 세로 기장 견적 연동
    else if (kind === 'cwm' || kind === 'chm') {      // 266번(결정 #414): 커튼 가로 [벽에서 벽 · 창 기준 · 직접] · 기장 [바닥까지 · 창 아래] — 바뀐 크기는 손으로 바꾼 것처럼 견적에 들어간다
      var s1 = sizeNow(), cb1 = CB(), zz = szOf(cb1.key);
      if (kind === 'cwm') {      // 직접: 지금 크기 그대로에서 시작 · 창 기준: 앞서 고친 여유가 있으면 그것(양쪽 다 벽 끝이면 25 cm씩)
        if (key === 'free') { zz.w = cb1.cw; zz.cx = cb1.cx; }
        if (key === 'win' && cb1.mode !== 'win' && zz.ml != null && zz.mr != null && zz.ml >= cb1.mlMax - 0.0005 && zz.mr >= cb1.mrMax - 0.0005) zz.ml = zz.mr = 0.25;
        zz.mode = key; zz.full = key === 'wall';
      }
      else {      // 바닥까지: 바닥 위 1 cm로(이미 바닥까지면 그대로) · 창 아래: 앞서 고친 길이(처음 20 cm)
        if (key === 'floor' && !(cb1.hem === 'floor' && cb1.gap < 0.1)) zz.gap = 0.01;
        zz.hem = key; zz.bot = null; if (key === 'win' && S.view === 'hem') setView('eye');      // 밑단 가까이 보기 줄이 '창 아래' 줄로 바뀌므로 눈높이로
      }
      track(s1); layout();
    }
    else if (kind === 'join') { C.join = key === 'y'; S.csel = 0; layout(); }
    else if (kind === 'layer') {      // 장 머리의 걸린 것 — 안 걸린 것을 누르면 걸리고, 걸린 것을 누르면 그것을 고른다. 블라인드와 커튼은 서로 바꿔 걸린다(고른 원단은 남는다 — 결정 #395)
      var kn = kindNow(), hasD = kn === 'double' || kn === 'drape', hasS = kn === 'double' || kn === 'sheer';
      if (key === 'blind') { if (kn !== 'blind') A.kind = 'blind'; S.part = 'drape'; }
      else if (key === 'drape') { if (!hasD) A.kind = hasS ? 'double' : 'drape'; S.part = 'drape'; }
      else { if (!hasS) A.kind = hasD ? 'double' : 'sheer'; S.part = 'sheer'; S.cmp = C.sf == null; S.night = false; }      // 속커튼은 낮에 본다 — 밤은 겉커튼의 몫(사장님 원칙)
    }
    sharesDirty = true; render();
  }
  function gripMove(e) {
    var id = drag.id, p, b, CM = 0.01, s0 = id === 'ct' || id === 'cb' || id === 'cs' || id === 'cr' ? sizeNow() : null;      // 크기는 1 cm 단위로 — 실제로는 1 cm가 큰 차이를 만든다 · 258번: s0 — 손으로 바꾼 크기를 세려고
    if (id === 'fh') {      // 가구 높이는 자유롭게 — 가구를 지나는 세로 면 위에서 손가락 높이를 읽는다
      var fit = selItem(); if (!fit) return;
      var fn = new THREE.Vector3(cam.position.x - fit.x, 0, cam.position.z - fit.z).normalize();
      p = planeAt(e, fn, -(fn.x * fit.x + fn.z * fit.z)); if (!p) return;
      fit.hc = clamp(snap(p.y, CM), 0.2, R.H - 0.05);
    } else if (id === 'bx') {      // 커튼박스를 벽을 따라 옆으로 — 벽 끝 · 창 가장자리 · 창 가운데에 붙는다. 커튼 · 박스 안 블라인드가 따라온다
      var bwl = boxWall(), bb0 = BOXES[bwl], sg0 = boxSeg(bwl), Lb = wlen(bwl), nb = sg0.b - sg0.a; p = wallHit(e, bwl, bb0.d); if (!p) return;
      if (drag.bo == null) { drag.bo = p.x - (sg0.a + sg0.b) / 2; drag.ride = []; WINS.forEach(function (w, j) { if (w.wall === bwl && w.x - w.w / 2 >= sg0.a - 0.005 && w.x + w.w / 2 <= sg0.b + 0.005) drag.ride.push([j, w.x - sg0.a]); }); }      // 박스 밑의 창은 박스와 함께 옮겨진다(창은 늘 박스 밑에 있다) — 박스 안에서 창 자리는 창을 끌어 맞춘다
      var cx0 = p.x - drag.bo, marks = [-Lb / 2 + nb / 2, Lb / 2 - nb / 2];      // 벽 끝 · 따라오지 않는 창의 가장자리에 붙는다
      WINS.forEach(function (w, j) { if (w.wall === bwl && !drag.ride.some(function (r) { return r[0] === j; })) marks.push(w.x - w.w / 2 + nb / 2, w.x + w.w / 2 - nb / 2); });
      var best = cx0, dm = 0.05; marks.forEach(function (m) { if (Math.abs(cx0 - m) < dm) { dm = Math.abs(cx0 - m); best = m; } });
      bb0.at = clamp(snap(best - nb / 2, CM), -Lb / 2, Lb / 2 - nb);
      drag.ride.forEach(function (r) { WINS[r[0]].x = snap(bb0.at + r[1], 0.001); });
    } else if (id === 'rw' || id === 'rd') {
      p = floorAt(e); if (!p) return;
      if (id === 'rw') R.W = clamp(snap(2 * Math.abs(p.x) - R.T, CM), 1.5, RMAX[0]); else R.D = clamp(snap(2 * Math.abs(p.z) - R.T, CM), 1.0, RMAX[1]);
    } else if (id.charAt(0) === 'w') {      // 고른 창 — 가운데를 두고 양쪽으로 넓어진다
      var sw = WINS[S.wsel] || WINS[0]; p = wallHit(e, sw.wall, 0); if (!p) return;
      if (id === 'wl' || id === 'wr') sw.w = clamp(snap(2 * Math.abs(p.x - sw.x), CM), WMIN, wlen(sw.wall) - 0.3);
      else if (id === 'wt') sw.top = clamp(snap(p.y, CM), sw.sill + WMIN, R.H - 0.03);
      else sw.sill = clamp(snap(p.y, CM), 0, sw.top - WMIN);
    } else if (kindNow() === 'blind') {
      b = BB(); p = wallHit(e, b.wall, b.zo); if (!p) return; if (drag.hof) { p.x += drag.hof.x; p.y += drag.hof.y; }      // 292번
      if (id === 'co') C.open = clamp(1 - (b.top - p.y - b.minH) / (b.full - b.minH), 0, 1);      // 블라인드는 아랫단을 잡고 올리고 내린다
      else if (id === 'cs' || id === 'cr') blOf(b.j).w = magnet(clamp(snap(2 * (id === 'cr' ? p.x - b.wx : b.wx - p.x), CM), b.minW, b.maxW), [b.recW]);      // 옆을 잡고 가로를 — 창 가운데에서 양옆으로
      else return;
    } else {      // 고른 커튼 한 벌 — 다는 높이 · 아랫단 · 가로를 1 cm 단위로. 손댄 값은 창이 바뀌어도 남는다
      b = CB(); p = wallHit(e, b.wall, b.zd); if (!p) return; if (drag.hof) { p.x += drag.hof.x; p.y += drag.hof.y; } if (id === 'cl') { p.x = 2 * b.cx - p.x; id = 'co'; }      // 292번
      var z = szOf(b.key);
      if (id === 'ct') z.top = magnet(clamp(snap(p.y + 0.03, CM), Math.min(R.H, b.utop + 0.05), R.H), [b.ceilY, b.frameY]);      // 천장 … 창틀 위
      else if (id === 'cb') {      // 바닥 … 창 아래 — 266번: 바닥에서 10 cm 안이면 '바닥까지', 그 위는 '창 아래 ○ cm'(바닥까지 오는 창은 늘 '바닥까지')
        var yb = magnet(clamp(snap(p.y, CM), 0, b.botMax), b.usill >= 0.4 ? [b.floorY, b.sillY] : [b.floorY]); z.bot = null;
        if (b.sillOK && yb >= 0.1) { z.hem = 'win'; z.below = b.usill - yb; } else { z.hem = 'floor'; z.gap = yb; }
      }
      else if ((id === 'cs' || id === 'cr') && b.mode !== 'free') {      // 266번: 벽에서 벽 · 창 기준 — 잡은 쪽 끝만 움직이고 '창 기준'이 된다(양쪽 다 벽 끝이면 '벽에서 벽'). 25 cm · 벽 끝에 붙는다
        var lft = id === 'cs', mx = lft ? b.mlMax : b.mrMax, mv = magnet(clamp(snap(lft ? b.ua - p.x : p.x - b.ub, CM), 0, mx), [0.25, mx]);
        z.ml = lft ? mv : b.ml; z.mr = lft ? b.mr : mv;
        z.mode = z.ml >= b.mlMax - 0.0005 && z.mr >= b.mrMax - 0.0005 ? 'wall' : 'win';
      }
      else if (id === 'cs' || id === 'cr') {      // '직접' — 가운데를 두고 양옆으로. 한쪽이 벽에 닿아 있으면 잡은 쪽만 늘어난다(266번: 오른쪽 끝도 같게)
        var c0 = z.cx == null ? b.ucx : z.cx, lf = id === 'cs', far = lf ? p.x <= b.lo + 0.03 : p.x >= b.hi - 0.03, hx = lf ? c0 - p.x : p.x - c0;
        var w2 = far ? b.maxW : hx <= (lf ? b.hi - c0 : c0 - b.lo) ? 2 * hx : lf ? b.hi - p.x : p.x - b.lo;
        w2 = magnet(clamp(snap(w2, CM), b.minW, b.maxW), [b.recW, b.maxW]); z.w = w2; z.full = w2 >= b.maxW - 0.0005;      // 벽 끝까지 가도 '직접' 그대로
      }
      else if (kindNow() === 'sheer' || S.part === 'sheer') {
        if (b.one) { var ds1 = b.openDir === 'left' ? (p.x - (b.cx - b.cw / 2)) : (b.cx + b.cw / 2 - p.x); C.sopen = 1 - (clamp(ds1, b.smin, b.cw) - b.smin) / Math.max(0.001, b.cw - b.smin); }
        else C.sopen = 1 - (clamp(b.cx + b.cw / 2 - p.x, b.smin, b.cw / 2) - b.smin) / Math.max(0.001, b.cw / 2 - b.smin);
        if (C.sopen < 0.035) C.sopen = 0;      // 419번: 속지 닫힘 근처 자석 스냅(덜 닫힘 방지)
      } else {
        if (b.one) { var dd1 = b.openDir === 'left' ? (p.x - (b.cx - b.cw / 2)) : (b.cx + b.cw / 2 - p.x); C.open = 1 - (clamp(dd1, b.dmin, b.cw) - b.dmin) / Math.max(0.001, b.cw - b.dmin); }
        else C.open = 1 - (clamp(b.cx + b.cw / 2 - p.x, b.dmin, b.cw / 2) - b.dmin) / Math.max(0.001, b.cw / 2 - b.dmin);
      }
    }
    if (s0) track(s0);
    if (id === 'co') { openSoon(); return; }      // 381번: 여닫기만 바뀜 — 다음 화면 한 장에 한 번 커튼만(단추줄 · 막대도 같이 — 손을 떼면 pointerup이 render)
    layout(); render(false);
  }
  var OPDUE = false;
  function openSoon() { OPDUE = true; invalidate(); }      // 381번: 다음 그리기 맨 앞에서 한 번(frame) — 손가락 움직임이 여러 번이어도 화면 한 장에 한 번

  var NUDGE = null;
  function nudge(k, d) {
    var b, z, v, s0 = sizeNow();
    if (kindNow() === 'blind') { b = BB(); z = blOf(b.j); if (k === 'w') z.w = clamp(Math.round((b.w + d * 0.01) * 100) / 100, b.minW, b.maxW); else z.bot = clamp(Math.round((b.bot - d * 0.01) * 100) / 100, 0, b.botMax); }
    else {
      b = CB(); z = szOf(b.key);
      if (k === 'w') { v = clamp(Math.round((b.cw + d * 0.01) * 100) / 100, b.minW, b.maxW); z.w = v; z.cx = b.cx; z.mode = 'free'; z.full = v >= b.maxW - 0.0005; }      // 266번: 가로 숫자를 바꾸면 '직접'(가운데는 그대로)
      else if (k === 'ml' || k === 'mr') { z.mode = 'win'; z.ml = b.ml; z.mr = b.mr; z[k] = clamp(Math.round((b[k] + d * 0.01) * 100) / 100, 0, k === 'ml' ? b.mlMax : b.mrMax); }      // 266번: 창 기준 — 그쪽 여유만
      else if (k === 'bw' || (k === 'h' && b.hem === 'win')) { z.hem = 'win'; z.bot = null; z.below = clamp(Math.round((b.below + d * 0.01) * 100) / 100, 0, b.usill); }      // 266번: 창 아래 ○ cm — 높이 단추도 창 아래 길이를 바꾼다
      else { z.hem = 'floor'; z.bot = null; z.gap = clamp(Math.round((b.botY - d * 0.01) * 100) / 100, 0, b.botMax); }      // 높이는 아랫단이 움직인다(다는 높이는 방에서 위 손잡이로) — 266번: 바닥까지면 바닥에서 뜬 거리      // 세로는 아랫단이 움직인다(다는 높이는 방에서 위 손잡이로)
    }
    track(s0); layout(); sharesDirty = true; render(false);
  }
  function nudgeStop() { if (!NUDGE) return; clearTimeout(NUDGE.t); NUDGE = null; hgNu(null); traySig = ''; paintUI(); }
  function nudgeStart(k, d) {
    nudgeStop(); keep(); NUDGE = { t: 0 }; hgNu(k); nudge(k, d);
    NUDGE.t = setTimeout(function again() { if (!NUDGE) return; nudge(k, d); NUDGE.t = setTimeout(again, 70); }, 420);
  }
  var drag = null, ghost = null, DRAGS = { surf: 1, type: 1, cand: 1, fab: 1 };      // 끌어다 놓을 수 있는 칩
  var DRAGPT = '', PINCH = new Map(), pinch0 = null;      // 369번: 지금 끌기를 시작한 손가락 종류(touch · pen · mouse) · 383번: 두 손가락 핀치
  function pinchDist() { var it = PINCH.values(), a = it.next().value, b = it.next().value; return a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0; }
  function endDrag() { try { endDrag0(); } finally { drag = null; } }      // 369번: 뒷정리가 어긋나도 붙잡은 손가락은 꼭 놓는다
  function endDrag0() {
    PBR_OPT.setDragging(false);
    if (ghost) { ghost.remove(); ghost = null; }
    stage.classList.remove('aim');
    if (drag && drag.chip) drag.chip.classList.remove('lifted');
    canvas.style.cursor = '';
    if (drag && drag.type === 'grip') { hgAct(''); hgWake(1400); PBR_OPT.markShadowDirty(); }
    drag = null;
  }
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
      var th = thingAt(e), it = th && th.fur != null ? itemOf(th.fur) : null, p = it && floorAt(e), wj = th && th.win != null ? th.win : -1, wh = wj >= 0 && S.step === 'measure' ? wallHit(e, WINS[wj].wall, 0) : null;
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
      else if (drag.type === 'win') { glideStop(); keep(); S.wsel = drag.j; }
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
    if (PINCH.has(e.pointerId)) { PINCH.delete(e.pointerId); if (PINCH.size < 2) pinch0 = null; }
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
  on('pointercancel', function (e) { if (PINCH.has(e.pointerId)) { PINCH.delete(e.pointerId); if (PINCH.size < 2) pinch0 = null; } nudgeStop(); if (drag && e.pointerId === drag.pid) { var d = drag; endDrag(); if (d.type === 'fur') { d.it.ghost = false; d.it.gx = d.it.gz = null; buildFurs(); } render(); } });
  on('wheel', function (e) { if (!ALIVE || e.target !== canvas || V.t <= 0.5 || V.h >= 0.5 || V.c >= 0.5) return; e.preventDefault(); V.ed = clamp(V.ed * Math.exp(clamp(e.deltaY, -120, 120) * 0.0014), EDMIN, EDMAX); invalidate(); }, { passive: false });      // 383번 · 415번: 마우스 휠로 눈높이 앞뒤 거리
  // 293번 · 390번: 빛 조절 — 막대는 손가락을 그대로 따라오고, 달·해 캡슐은 누르면 즉시 · 잡고 옆으로 밀면 스르르 흐름
  function dnTarget(dx, btnKey) {      // 미는 방향 우선(왼쪽=밤 · 오른쪽=낮), 이미 그 상태면 잡은 단추 쪽으로
    var curN = isNightNow(), wantN = dx < 0;
    if (wantN === curN) wantN = (btnKey === 'min');
    return wantN;
  }
  function dnClear() {
    var dn = $('ltdn'); if (dn) { dn.classList.remove('drag'); var ng = $('ltng'), dy = $('ltdy'); if (ng) ng.classList.remove('hint'); if (dy) dy.classList.remove('hint'); }
  }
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
  function ltDrop(e) {
    if (DN_DRAG && e.pointerId === DN_DRAG.pid) {
      var dg = DN_DRAG; DN_DRAG = null; dnClear();
      if (dg.moved && e.type !== 'pointercancel') {
        var dx = e.clientX - dg.x0, wantN = dnTarget(dx, dg.key);
        DN_SKIP = performance.now() + 350;
        if (TMP) tmOpen(false); if (LMP.open) lmOpen(false); if (NLP) nlOpen(false); if (SCNP) scnOpen(false);
        tmGoTo(moNow(), wantN ? LTN_HR : ltDayHr(), false);
      }
      return;
    }
    if (!LTH || e.pointerId !== LTH.pid) return; PBR_OPT.setDragging(false); var el = LTH.el; LTH = null; el.classList.remove('hold'); if (el.dataset.ltx === 'sl') slSet(slNow(), false); else if (el.dataset.ltx === 'nla' || el.dataset.ltx === 'nlg' || el.dataset.ltx === 'nly') nlSet(el.dataset.ltx, nlV(el.dataset.ltx), false); else if (el.dataset.ltx === 'k' && LT.km === 'b' && Math.abs(LT.br - 1) < 0.035) { LT.br = 1; ltPaint(); ltGo(); } else { ltAll(); invalidate(); }
  }
  on('pointerup', ltDrop); on('pointercancel', ltDrop);
  on('keydown', function (e) {
    var el = e.target.closest ? e.target.closest('[data-ltx]') : null, d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0; if (!el || !d || !ALIVE) return;
    e.preventDefault(); if (el.dataset.ltx === 'sl') { keep(); slSet(slNow() + d * 0.25, false); } else if (el.dataset.ltx === 'nla' || el.dataset.ltx === 'nlg' || el.dataset.ltx === 'nly') nlSet(el.dataset.ltx, nlV(el.dataset.ltx) + d * 0.05, false); else { if (LT.km === 'b') LT.br = Math.round(clamp(LT.br + d * 0.05, LTBR_MIN, LTBR_MAX) * 100) / 100; else LT.k = clamp(LT.k + d, 0, 5); LT.dirty = true; if (!ltIsOn() && !LT.cove) { LT.on = true; LT.touched = true; } ltPaint(); ltGo(); }      // 365번 · 389번 · 390번 · 391번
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
      return;
    }
    if (e.target.closest('[data-ltx]')) return;
    if (GUEST) { var gt = e.target.closest('[data-g], [data-gk]'); if (gt) guestTap(gt); return; }      // 260번: 손님용
    var t = e.target, kn = t.closest('[data-nudge]'), v = t.closest('[data-view]'), st = t.closest('.steps [data-step]'), pk = t.closest('[data-pok]'), op = t.closest('[data-opt]'), ky = t.closest('[data-key]'), fl = t.closest('[data-fld]'), rc = t.closest('[data-rec]'), gf = t.closest('[data-gofab]');
    var fk = t.closest('[data-fk]'); if (fk && FIN) { finCand(fk.dataset.fk, +fk.dataset.fi); return; }      // 296번: 후보 바꿔 걸기
    var fgb = t.closest('[data-fgrp]'); if (fgb) { FGRP = +fgb.dataset.fgrp; paintPanel(); return; }      // 363번: 가구 묶음 바꾸기(방은 그대로)
    if (gf) { finish(true, gf.dataset.gofab); return; }      // 258번: 원단 바꾸기 — 고친 것은 품목에 넣고 닫은 뒤, 앱이 그 겹의 원단 고르기로
    if (kn) { if (e.detail === 0) { keep(); nudge(kn.dataset.nudge, +kn.dataset.d); } return; }      // 자판으로 누른 것만 여기서(손가락 · 마우스는 누르는 순간에)
    if (t.closest('#r3d-eyeh')) { if (S.view !== 'eye') setView('eye'); setEyeH((S.eyeh + 1) % EYE_H.length); return; }      // 388번 · 391번: 눈높이 3단 1단추 순환
    if (v) { if (v.dataset.view !== S.view) setView(v.dataset.view); else if (S.view === 'hem' || S.view === 'corner') setView('eye'); else if (S.view === 'eye') setView('eye', true); return; }      // 밑단 · 모서리 줄 재누름 → 눈높이 · 눈높이 재누름 → 원위치(415번)
    if (st) { goStep(st.dataset.step, true); return; }
    if (op) { pickOpt(op.dataset.opt, op.dataset.val); return; }
    if (ky) { keyPress(ky.dataset.key); return; }
    if (fl) { commitNumBuf(); NUM.i = +fl.dataset.fld; NUM.buf = ''; if (NUM.key === 'win') { S.wsel = Math.min(WINS.length - 1, Math.floor(NUM.i / 3)); invalidate(); } else if (NUM.key === 'box') { for (var wi = 0; wi < WINS.length; wi++) if (WINS[wi].wall === NUM.walls[Math.floor(NUM.i / 3)]) { S.wsel = wi; invalidate(); break; } } paintPanel(); return; }      // 407번
    if (t.closest('#r3d-winadd')) { commitNumBuf(); var en = NUM.ent, nn = en.length; en.push(Math.min(en[nn - 3], 1.2), en[nn - 2], en[nn - 1]); NUM.map.push(null); NUM.ns.push(null); paintPanel(); return; }      // 407번      // 창 한 장 더 — 앞 창의 세로 · 바닥에서를 물려받는다
    var wrm = t.closest('[data-winrm]'); if (wrm) { NUM.ent.splice(+wrm.dataset.winrm * 3, 3); NUM.map.splice(+wrm.dataset.winrm, 1); NUM.ns.splice(+wrm.dataset.winrm, 1); paintPanel(); return; }
    if (rc) { var k = rc.dataset.rec; if (stepOf(k) !== S.step) goStep(stepOf(k), true, k); else { S.q = k; render(); } return; }      // 들은 말을 누르면 그 물음이 다시 열린다
    if (t.closest('#r3d-pnext')) { panelNext(); return; }
    if (t.closest('#r3d-back')) { goBack(); return; }      // 258번: 뒤로 — 측정에서 누르면 닫힌다(고친 것은 남는다)
    if (t.closest('#r3d-next')) { curNext(); return; }
    if (t.closest('#r3d-kindbtn')) { S.kopen = !S.kopen; paintUI(); return; }      // 구성 바꾸기 — 네 구성이 펼쳐진다(다시 누르면 접힌다)
    if (pk) { keep(); var cb0 = CB(); szOf(cb0.key).pok = clamp(cb0.pok + (+pk.dataset.pok), cb0.minPok, POKMAX); S.pokHand = true; if (FIN) FIN.hand = true; layout(); sharesDirty = true; render(); return; }      // 370·396번
    if (t.closest('#r3d-scn')) { scnOpen(!SCNP); return; }      // 384번: 창밖 · 층수 · 창틀 색 작은 창 열기/닫기
    var spk = t.closest('[data-scnpick]'); if (spk) { keep(); setScene(spk.dataset.scnpick); return; }
    var fpk = t.closest('[data-flrpick]'); if (fpk) { keep(); setFloor(fpk.dataset.flrpick); return; }
    var dpk = t.closest('[data-sidepick]'); if (dpk) { keep(); setSide(dpk.dataset.sidepick); return; }
    var shk = t.closest('[data-sashpick]'); if (shk) { keep(); setSash(shk.dataset.sashpick); return; }
    var mpk = t.closest('[data-moldpick]'); if (mpk) { keep(); setMold(mpk.dataset.moldpick === '1'); return; }      // 408번
    var rpk = t.closest('[data-railpick]'); if (rpk) { keep(); setRail(rpk.dataset.railpick === '1'); return; }      // 410번
    if (t.closest('#r3d-nl')) { C.nl = !C.nl; nlOpen(C.nl); LT.sig = '';      /* 378번 · 390번: 켜면 작은 창이 뜨고, 낮에 켜면 밤(21시)으로 */ if (C.nl && !isNightNow()) tmGoTo(moNow(), LTN_HR, true); else { ltAll(); render(false); } return; }
    if (t.closest('#r3d-furs')) { S.hideFur = ((+S.hideFur || 0) + 1) % 3; if (S.hideFur === 2 && S.sel && S.sel.fur != null) S.sel = null; buildFurs(); paintUI(); invalidate(); return; }      // 342번: 누를 때마다 보임 → 선만 → 안 보임 → 보임
    if (t.closest('#r3d-lock')) { S.lock = !S.lock; if (S.lock && S.sel && S.sel.fur != null) { S.sel = null; buildFurs(); } paintUI(); invalidate(); return; }      // 391번(결정 #639): 창문 · 가구 잠금 전환
    var ngt = t.closest('[data-night]'); if (ngt) { var wantN = ngt.dataset.night === '1'; if (S.night !== wantN) { S.night = wantN; render(); } return; }
    if (t.closest('#r3d-note-undo')) { var ne = $('note'); if (ne) { ne.classList.remove('on', 'with-act'); ne.hidden = true; } undo(); return; }      // 417번: 빼기 알림 되돌리기
    if (t.closest('#r3d-fur-reset')) { if (!canEdit('fur')) { lockHint(); return; } var itR = selItem(); if (itR && itR.x0 != null) { keep(); itR.x = itR.x0; itR.z = itR.z0; itR.rot = itR.rot0 || 0; itR.gap = itR.gap0 || 0; itR.wall = null; settleFur(itR); buildFurs(); sharesDirty = true; render(); showNote('처음 자리로 되돌렸습니다.'); } return; }      // 417번: 가구 처음 자리로
    if (t.closest('#r3d-cur-reset')) { keep(); var sR = sizeNow(); if (kindNow() === 'blind') { C.bl = {}; C.open = 0.55; C.slit = 0; C.bat = null; } else { C.sz = {}; C.open = 0.55; C.sopen = 0; } track(sR); runnerReset(); SLID++; SLV = C.slit; layout(); sharesDirty = true; render(); showNote('처음 자리로 되돌렸습니다.'); return; }      // 417번: 커튼·블라인드 처음 자리로
    if (t.closest('#r3d-remove')) { if (!canEdit('fur')) { lockHint(); return; } var it = selItem(); if (it) { keep(); var rmN = (TYPES[it.type] && TYPES[it.type].name) || '가구'; S.items.splice(S.items.indexOf(it), 1); S.sel = null; buildFurs(); sharesDirty = true; render(); showNote(rmN + '을(를) 뺐습니다.', true); } }
  });
  function onKey(e) {      // 자판으로도 숫자를 적는다 — 숫자판이 열려 있을 때만(앱의 다른 자판은 건드리지 않는다)
    if (!ALIVE || !NUM.key) return;
    if (NUM.i < 0) { if (e.key === 'Enter') { e.preventDefault(); panelNext(); } return; }
    if (/^[0-9]$/.test(e.key)) keyPress(e.key); else if (e.key === 'Backspace') keyPress('del'); else if (e.key === 'Enter') { e.preventDefault(); keyPress('go'); }
  }
  // ───── 258번: 앱과 잇는 곳 — 손으로 바꾼 크기 세기 · 뒤로 · 끝내기 · 열고 닫기 ─────
  function sizeNow() { var bl = kindNow() === 'blind', b = bl ? BB() : CB(); return { k: bl ? 'blind' : 'cur', w: cm(bl ? b.w : b.cw), h: cm(b.len) }; }
  function track(a) {      // 손잡이 · 1 cm 단추로 바꾼 만큼만 센다(창 크기를 고쳐서 저절로 바뀐 것은 세지 않는다)
    if (CURI && a.k === 'cur') CURI.hand = true;      // 266번: 커튼 크기를 손댄 뒤로는 품목 크기로 다시 맞추지 않는다(단추 · 1 cm · 손잡이 모두 여기를 지남)
    var b = sizeNow(), d; if (a.k !== b.k || (a.w === b.w && a.h === b.h) || !isFinite(a.w) || !isFinite(a.h) || !isFinite(b.w) || !isFinite(b.h)) return;      // 262번: 숫자가 깨진 값은 견적 차이에 안 넣는다
    d = DELTA[a.k] || (DELTA[a.k] = { w: 0, h: 0 }); d.w += b.w - a.w; d.h += b.h - a.h;
  }
  function goBack() {
    if (GUEST) { guestEnd({ ok: false }); return; }      // 260번      // 앱의 ← · 머리의 '뒤로' — 끌던 것 → 펼친 것 → 숫자 칸 → 밑단 보기 → 속지 → 겉지 → 측정 → 닫기(고친 것은 room3d에 남는다)
    if (!ALIVE) return;
    if (drag) { var d0 = drag; endDrag(); if (d0.type === 'fur') { d0.it.ghost = false; d0.it.gx = d0.it.gz = null; buildFurs(); } render(); return; }
    if (S.kopen) { S.kopen = false; paintUI(); return; }
    if (NUM.key && NUM.i >= 0 && !NUM.seq) { NUM.i = -1; NUM.buf = ''; paintPanel(); return; }
    if (S.view === 'hem' || S.view === 'corner') { setView('eye'); return; }
    if (!BLD && UNDO.length > UB) { undo(); return; }      // 361번(결정 #570): 이 단계에 들어온 뒤 바꾼 것을 하나씩 되돌리고, 들어올 때 모습이 되면 아래 줄로 앞 단계(속커튼 → 겉커튼 → 측정 → 닫기). 짓기는 341번 그대로(backBuild)
    if (S.step === 'cur' && S.part === 'sheer' && kindNow() === 'double') { keep(); S.part = 'drape'; render(); return; }
    if (S.step === 'cur') { if (FIN) { finish(false); return; } goStep('measure', true); return; }      // 296번: 마무리면 닫고 원단 고르기로
    if (BLD && backBuild()) return;      // 341번: 공간 짓기 중에는 한 단계 앞으로
    finish(false);
  }
  // 341번: 공간 짓기 중 뒤로(탭의 뒤로 · 머리의 '뒤로') = 한 단계 앞으로. 전에는 측정에서 뒤로가 곧장 닫혀, 앱이 지은 값을 못 받고 짓던 공간을 통째로 버렸음
  //  다 지은 장면 → 마지막 물음으로 · 숫자를 한 칸씩 넣는 중 → 앞 칸 · 가로 → 세로로 펴진 바닥 → 한 칸 접음 · 그 밖 → 되돌리기 한 번(되돌리기 단추와 같음)
  //  되돌릴 것이 없을 때(아직 아무것도 짓지 않음)만 전처럼 닫힘
  function backBuild() {
    if (ENDV) { var l = Q.measure.filter(function (k) { return !skip(k); }); ENDV = false; S.q = l[l.length - 1] || null; setView('top'); sharesDirty = true; render(); return true; }
    if (NUM.key && NUM.seq && NUM.i > 0) { NUM.buf = ''; NUM.i--; paintPanel(); return true; }
    if (NUM.key && NUM.sub != null && NUM.sub > 0 && NUM.i < 0) { NUM.sub--; var fk = NUM.sub === 0 ? 'w' : 'd', fa = FL[fk]; tween(BMS || 450, function (t) { FL[fk] = fa + (0.03 - fa) * t; }); paintPanel(); return true; }
    var now = pack(); if (UNDO.some(function (u) { return u !== now; })) { undo(); return true; }
    return false;
  }
  function sizesOut() {      // 돌려주는 크기(cm) — 공간 · 창 · 커튼박스. 앱 품목에는 쓰지 않는다(room3d에만)
    return { room: { w: cm(R.W), d: cm(R.D), h: cm(R.H) },
      wins: WINS.map(function (w) { return { w: cm(w.w), h: cm(w.top - w.sill), sill: cm(w.sill), wall: w.wall, x: cm(w.x), n: sashN(w) }; }),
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
  // ───── 260번: 손님용 — 고를 때 본 후보만 바꿔 걸어 보기(겉지 세 자리 · 속지 네 폭). 크기 · 모양은 손대지 않는다 ─────
  function gFab(c) { return enrichAppFab({ name: c.name || '', hex: hexOk(c.hex), density: c.density || null, gsm: c.gsm || null, blackout: c.blackout || null, blindKind: null, band: null }, c); }
  function guestSetup(G) {
    GUEST = { d: G.drape ? G.drape.list : [], s: G.sheer ? G.sheer.list : [], di: G.drape ? G.drape.at : -1, si: G.sheer ? G.sheer.at : -1, last: null, still: !!G.still };
    GUEST.d0 = GUEST.di; GUEST.s0 = GUEST.si; GUEST.last = GUEST.d.length ? 'drape' : GUEST.s.length ? 'sheer' : kindNow() === 'sheer' ? 'sheer' : kindNow() === 'blind' ? 'blind' : 'drape';      // 273번: 블라인드 공간은 블라인드
    if (GUEST.d[GUEST.di]) LAYER.drape = gFab(GUEST.d[GUEST.di]);
    if (GUEST.s[GUEST.si]) { LAYER.sheer = gFab(GUEST.s[GUEST.si]); if (LVD[LAYER.sheer.density] != null) C.sl = LVD[LAYER.sheer.density]; }
    S.step = 'cur'; S.q = null; S.sel = null; S.view = 'eye'; V.t = 1; S.night = false; S.hideFur = false;
    S.part = kindNow() === 'sheer' ? 'sheer' : 'drape';
    if (S.wall == null) S.wall = 0; if (S.floor == null) S.floor = 0;      // 색을 못 잰 공간도 그림은 나오게(견본 첫 색)
    RISE.k = 1; GLS.k = 1;      // 측정에서 아직 확인하지 않은 크기도 선 방으로 보여 준다(기록 A는 그대로 — 사장님 쪽 입체 방에서는 지금처럼 확인)
    C.open = G.open != null ? clamp(+G.open, 0, 1) : 0.7; C.sopen = 0;      // 마무리 그림과 같은 걷힘
    groups().forEach(function (g) { var z = szOf(gkey(g)); if (G.fit) z.pok = Math.min(POKMAX, (z.pok != null ? z.pok : CB(g).pok) + 1); });      // 리담 핏 = 한 폭 더(입체 방에서 정해 둔 폭 수가 있으면 그것에서)
  }
  function paintGuest() {
    if (!GUEST) return;
    [].forEach.call(root.querySelectorAll('.gtop [data-g]'), function (el) { var k = el.dataset.g; el.classList.toggle('on', k === 'night' ? !!S.night : k === 'day' ? !S.night : k === 'open' ? C.open > 0.5 : k === 'close' ? C.open <= 0.5 : false); });
    var band = $('gband'); if (!band || GUEST.still) return;
    function row(kind, k, list, at, at0) {
      if (!list.length) return '';
      return '<span class="k">' + k + '</span><div class="gc">' + list.map(function (c, i) {
        var pic = kind === 'sheer' ? lvIcon(LVD[c.density] != null ? LVD[c.density] : 1) : '';
        return '<button type="button" class="' + (i === at ? 'on' : '') + (i === at0 ? ' was' : '') + '" data-gk="' + kind + '" data-gi="' + i + '" aria-label="' + esc(c.name) + '"' + (kind === 'drape' ? ' style="background:' + (hexOk(c.hex) || '#ddd') + '"' : '') + '>' + pic + '</button>';
      }).join('') + '</div>';
    }
    var last = GUEST.last === 'blind' ? (LAYER.blind && LAYER.blind.name ? LAYER.blind : null) : GUEST.last === 'sheer' ? GUEST.s[GUEST.si] : GUEST.d[GUEST.di], lk = GUEST.last === 'blind' ? '블라인드' : GUEST.last === 'sheer' ? '속커튼' : '겉커튼';      // 273번: 블라인드는 고른 블라인드 이름(후보 줄은 없음)
    var h = '<div class="grows">' + row('drape', '겉커튼', GUEST.d, GUEST.di, GUEST.d0) + row('sheer', '속커튼', GUEST.s, GUEST.si, GUEST.s0) + '</div>'
      + '<div class="gwhy">' + (last ? '<h3>' + lk + ' · ' + esc(last.name) + '</h3>' + (last.why ? '<p>' + esc(last.why) + '</p>' : '') : '')
      + '<button type="button" class="gfab" data-g="fabric"><span>다른 원단은 원단 고르기에서 →</span></button></div>'
      + '<button type="button" class="gok" data-g="ok"><span>이걸로 할게요</span></button>';
    if (band.innerHTML !== h) band.innerHTML = h;
  }
  function guestEnd(r) { var cb = ONFIN; ONFIN = null; if (cb) cb({ done: false, guest: r }); }      // 손님용은 입체 방 기록(room3d)을 고치지 않는다
  function guestTap(el) {
    var g = el.dataset.g, a, id;
    if (el.dataset.gk) {
      var kind = el.dataset.gk, i = +el.dataset.gi, c = kind === 'sheer' ? GUEST.s[i] : GUEST.d[i]; if (!c) return;
      GUEST.last = kind;
      if (kind === 'drape') { GUEST.di = i; LAYER.drape = gFab(c); if (kindNow() === 'double') S.part = 'drape'; }
      else { GUEST.si = i; LAYER.sheer = gFab(c); if (LVD[c.density] != null) C.sl = LVD[c.density]; if (kindNow() === 'double' || kindNow() === 'sheer') { S.part = 'sheer'; S.night = false; } }      // 속지는 낮에 본다(겉지는 양옆으로 걷힌다)
      openGeo(); render(); return;      // 381번: 바꿔 건 원단 모양 값이 다르면 그 겹을 다시 지음
    }
    if (g === 'back') { guestEnd({ ok: false }); return; }
    if (g === 'ok') { guestEnd({ ok: true, drape: GUEST.di, sheer: GUEST.si }); return; }
    if (g === 'fabric') { guestEnd({ ok: false, goFabric: GUEST.last }); return; }
    if (g === 'day' || g === 'night') { var n = g === 'night'; if (n && S.part === 'sheer') S.part = 'drape'; if (S.night !== n) { S.night = n; render(); } return; }      // 밤은 겉지의 몫
    if (g === 'open' || g === 'close') {
      if (S.part === 'sheer' && kindNow() === 'double') { S.part = 'drape'; render(); }
      restoreOpen(); a = C.open; var b = g === 'open' ? 0.9 : 0; id = ++OPID;
      tween(800, function (k) { if (id === OPID) { C.open = a + (b - a) * k; openGeo(); } }, function () { paintGuest(); });      // 381번: 손님용 열기 · 닫기도 커튼만
      paintGuest(); return;
    }
  }
  function settled() { return ALIVE && SCN.ready && !!SCN.tex && !tweens.length && !raf; }      // 멈춘 그림: 창밖 사진을 받았고 움직임이 다 끝났는지
  function snapShot() {      // 그린 그 자리에서 바로 읽는다(그리는 판을 붙잡아 두지 않음) — 비어 있는 곳은 종이색으로 (262번: 1 cm 맞추는 snap과 이름이 겹쳐 손잡이가 NaN이 되던 것)
    SUN.mv = false; frame(performance.now());      // 381번: 찍을 때는 해 지도를 미루지 않음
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
    list = I.wins.map(function (r) { return { w: Math.max(WMIN, r[0]), sill: r[2], top: Math.min(R.H - 0.03, r[2] + r[1]), x: null, wall: null, n: r[3] || null }; });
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
    LAYER = I.layers || {}; MEMI = { d: !!(LAYER.drape && LAYER.drape.shape), s: !!(LAYER.sheer && LAYER.sheer.shape) } /* 371번 */; FIXED = !!I.fixed; BKFIX = !!I.bkFixed; SIG = I.sig || ''; MSIG = I.msig || null; SEED = I.seed || null;
    SURFS.wall = (I.wall ? [I.wall] : []).concat(SAMPLES.wall); SURFS.floor = (I.floor ? [I.floor] : []).concat(SAMPLES.floor);
    tweens.length = 0; glideId++; GT = null; NUDGE = null; drag = null; BEAT = false; clearTimeout(advT); FGRP = null;      // 363번
    unpack(DEF); P = {}; DELTA = {};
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
    C.sl = I.lv; C.lead = !!I.lead; C.dlead = !!I.dlead; if (I.pleat === 'nabi' || I.pleat === 'wave') C.pleat = I.pleat; C.spleat = I.spleat === 'wave' ? 'wave' : 'nabi' /* 373번: 속지 주름은 품목대로 */; C.openDir = (I.openDir === 'left' || I.openDir === 'right') ? I.openDir : 'both'; if (I.fixed) { C.tape = !!I.woodRibbon; C.slat35 = !!I.wood35; C.wround = !!I.woodRound; } S.pokHand = false;      // 369·370·396·415번
    var gpI = groups();
    if (I.fixed && gpI.length === 1) {      // 396번: 품목의 지정 폭수 또는 자동 폭수(1.5배·소폭 포함) 반영, 폭수 해제 시 r.room3d 잔존값 정리
      var zI = szOf(gkey(gpI[0]));
      if (I.pok > 0) zI.pok = Math.min(POKMAX, Math.round(I.pok));
      else if (I.autoPok > 0) zI.pok = Math.min(POKMAX, Math.round(I.autoPok));
      else delete zI.pok;
    }
    ['wall', 'floor'].forEach(function (k) { if (I.build) { S[k] = null; P[k] = I[k] ? 0 : null; return; } S[k] = I[k] ? 0 : p ? hexIdx(k, p[k + 'Hex']) : null; });      // 263번: 짓기에서는 잰 색도 확인 전(두 박자로 칠해진다)
    GUEST = null; QUICK = !!(I.guest && I.guest.still); QLT = !!(QUICK && I.guest && I.guest.lt);      // 397번
    SASH_MEAS = I.sash || null;
    if (restored) {
      if (A.view == null && (S.step === 'cur' || A.fur || S.items.length || (p && p.step === 'cur'))) A.view = true;      // 384번: 383번 이전 구 저장본 호환
      if (I.sash && hexOk(I.sash.hex) && !C.sashHand) C.sash = hexOk(I.sash.hex);
    } else {
      var ht0 = typeof getHouseTaste === 'function' ? getHouseTaste() : null;
      if (!C.flr) {
        if (I.flr && flrDef(I.flr).k) { C.flr = I.flr; if (!C.nlaHand) C.nla = flrDef(C.flr).nla; }
        else if (ht0 && ht0.floor && flrDef(ht0.floor).k) { C.flr = ht0.floor; if (!C.nlaHand) C.nla = flrDef(C.flr).nla; }
      }
      if (!C.scnHand) {
        if (I.scn && scnDef(I.scn).k === I.scn) C.scn = I.scn;
        else if (ht0 && ht0.view && scnDef(ht0.view).k === ht0.view) C.scn = ht0.view;
        else if (ht0 && ht0.dirView) {
          var dk0 = dirKey(A.dir || (P && P.dir));
          if (dk0 && ht0.dirView[dk0] && scnDef(ht0.dirView[dk0]).k === ht0.dirView[dk0]) C.scn = ht0.dirView[dk0];
        }
      }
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
    traySig = laySig = kindSig = shapeSig = recSig = qSig = fldSig = headSig = lampSig = '\u0001'; lampKey = null;      // 지난번 화면의 줄(등 · 모양 · 장)이 남지 않게 — 빈 값이어도 한 번은 다시 그린다 LAMPV = [1, 1, 1]; lampMat.color.setRGB(1, 1, 1);
    if (RO) RO.observe(stage); else window.addEventListener('resize', resize);
    if (!restored && (I.pointOpen === 'open' || I.pointOpen === 'closed') && (kindNow() === 'drape' || kindNow() === 'double')) { C.open = I.pointOpen === 'open' ? 0.88 : 0.2; C.sopen = 0; }      // 395번(결정 #645)
    if (I.guest) guestSetup(I.guest);      // 260번: 손님용 · 멈춘 그림
    FIN = null; if (I.finish && !I.guest) finSetup(I.finish); app.dataset.fin = FIN ? '1' : '';      // 296번: 마무리
    HG.sig = ''; clearTimeout(HG.t); clearTimeout(HG.nt); over.classList.remove('hgw', 'hgd'); HGK.forEach(function (k) { OV[k].classList.remove('hga', 'hgn'); });      // 292번
    if (!SLAT[bkNow()] && C.slit > 1) { C.slit = 1; SLV = 1; }      // 294번: 콤비 · 롤에는 '위로'가 없다
    ltReset(QLT ? I.guest.lt : (GUEST || QUICK ? null : C.lt));      // 293·397번: 멈춘 그림에 빛 조건(lt)이 있으면 그대로 적용
    applySash(); scnOpen(false); sceneUse(scnNow());
    lastKind = kindKey(); buildFurs(); resize(); layout(); sharesDirty = true; render(false);
  }
  function stop() {
    scnOpen(false);
    LT.flow = null; SUN.mv = false; DN_DRAG = null; DN_SKIP = 0; dnClear(); tmWheelStopDrag(); clearTimeout(LOCK_T); LOCK_T = 0; var lk0 = $('lock'); if (lk0) lk0.classList.remove('pulse'); clearTimeout(NOTE_T); clearTimeout(NOTE_H); NOTE_T = NOTE_H = 0; var nt0 = $('note'); if (nt0) { nt0.classList.remove('on'); nt0.hidden = true; } if (TMP) tmOpen(false); if (LT.raf) { cancelAnimationFrame(LT.raf); LT.raf = 0; } if (LTH) { LTH.el.classList.remove('hold'); LTH = null; }      // 390번 · 391번 · 407번: 흐름 · 스와이프 · 휠 · 잠금 · 안내 정리
    SESSION++; ALIVE = false; LIVE = -1; ONFIN = null; GUEST = null; QUICK = false; QLT = false; FIN = null;
    if (raf) { cancelAnimationFrame(raf); raf = 0; } OPDUE = false; if (SUN.later) { clearTimeout(SUN.later); SUN.later = 0; }      // 381번: 기다리던 여닫기 · 해 지도도 푼다
    tweens.length = 0; clearTimeout(advT); if (NUDGE) { clearTimeout(NUDGE.t); NUDGE = null; } if (drag) endDrag(); PINCH.clear(); pinch0 = null; glideId++; GT = null; BEAT = false;
    if (RO) RO.disconnect(); else window.removeEventListener('resize', resize);
    for (var pk in POOL) { var po = POOL[pk]; if (!po) continue; ['l', 'r'].forEach(function (sd) { var d = po[sd]; if (d && d.m && d.m.material && d.m.material.userData.pbrManaged) { d.m.material.dispose(); d.m.material = d.p.mat; d.pbrSig = ''; } }); if (po.sh && po.sh.material && po.sh.material.userData.pbrManaged) { po.sh.material.dispose(); po.sh.material = po.shBase; po.shPbrSig = ''; } if (po.m && po.m.material && po.m.material.userData.pbrManaged) { po.m.material.dispose(); po.m.material = po.p.mat; } if (po.sm && po.sm.material && po.sm.material.userData.pbrManaged) { po.sm.material.dispose(); po.sm.material = po.ps.mat; } if (po.mat2 && po.mat2.userData.pbrManaged) { po.mat2.dispose(); po.mat2 = po.mat2Base; po.m2.material = po.mat2; po.m4.material = po.mat2; } po.pbrSig = ''; po.pbrBandSig = ''; }
    WALLS.forEach(function (w) { w.p.hex = null; }); ceilP.hex = null;
    PBR_OPT.disposeAll();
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
    function floorPBRMaps(n, L, pat, glV, rot) {
      var nD = new Uint8Array(n * n * 4), rD = new Uint8Array(n * n * 4), mask = n - 1, baseR = glV >= 0.15 ? 0.28 : glV >= 0.05 ? 0.48 : 0.76, y, x;
      for (y = 0; y < n; y++) { var ym = (y - 1) & mask, yp = (y + 1) & mask; for (x = 0; x < n; x++) {
        var xm = (x - 1) & mask, xp = (x + 1) & mask, v = L[y * n + x], ddx = L[y * n + xp] - L[y * n + xm], ddy = L[yp * n + x] - L[ym * n + x];
        var str = pat === 'vinyl' ? 0.45 : pat === 'tile' ? 0.90 : 1.25, lx = -ddx * str, ly = -ddy * str, iv = 1 / Math.sqrt(lx * lx + ly * ly + 1), ii = (y * n + x) * 4;
        var rx = rot ? ly : lx, ry = rot ? -lx : ly, rIdx = rot ? (x * n + (n - 1 - y)) * 4 : ii;
        nD[rIdx] = Math.round((rx * iv * 0.5 + 0.5) * 255); nD[rIdx + 1] = Math.round((ry * iv * 0.5 + 0.5) * 255); nD[rIdx + 2] = Math.round((iv * 0.5 + 0.5) * 255); nD[rIdx + 3] = 255;
        var rv = Math.round(clamp(baseR + (v < 0.24 ? 0.22 : (0.5 - v) * 0.18), 0.18, 0.96) * 255);
        rD[rIdx] = rD[rIdx + 1] = rD[rIdx + 2] = rv; rD[rIdx + 3] = 255;
      } }
      function mkD(buf) { var t = new THREE.DataTexture(buf, n, n, THREE.RGBAFormat); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; }
      return { ntx: mkD(nD), rtx: mkD(rD) };
    }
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
    var sheen = (function () {      // 광 있는 바닥에 창빛이 옅게 비친 자리(더하기 빛 한 장) — 무광은 없음
      var cv = document.createElement('canvas'); cv.width = cv.height = 256; var g = cv.getContext('2d'), gr = g.createRadialGradient(128, 36, 12, 128, 95, 190);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.45, 'rgba(244,248,255,0.38)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
      var m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.003; m.visible = false; scene.add(m); return m;
    })();
    function apply() {
      if (!ALIVE) return;
      var s = surf('floor'), pat = s ? floorPat(s) : null, F = pat ? FLOORV[pat] : null, gl = s && s.mat ? GLOSS[s.mat.gl] || 0 : 0;
      var rot = !!(WINS[0] && WINS[0].wall % 2 === 1);      // 판 길이는 창 쪽을 향해(창이 옆 벽이면 돌림)
      var bands = s ? floorBands(s) : null, im = F && F.img ? img(F.img) : null;
      var key = [s && s.hex, JSON.stringify(bands), pat, rot, !!im, gl].join('|');
      sheen.visible = false;      // 403번: 실제 PMREM + roughnessMap 물리 바닥 반사로 가짜 사각 광택 제거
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
      var pm = floorPBRMaps(n, L, pat, gl, rot);
      floorP.dress(texOf(cv), rot ? [F.h, F.w] : [F.w, F.h], pm.ntx, pm.rtx);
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
      scn: function () { var ks = Object.keys(SCNC).filter(function (k) { return SCNC[k] && SCNC[k].ready; }); return { ready: SCN.ready, key: SCN.key, side: SCN.side, tier: SCN.tier, ck: SCN.ck, bay: bayIdxNow(), bayOff: baySceneOff(), cacheSize: ks.length, mean: SCN.mean, nmean: SCN.nmean }; },
      sash: function () { return { hex: sashHexNow(), lineHex: '#' + sashLineMat.color.getHexString(), lineOp: sashLineMat.opacity }; },
      mold: function () { return { on: moldOnNow(), count: WALLS.reduce(function (a, w) { return a + w.mold.filter(function (m) { return m.visible; }).length; }, 0) }; },      // 408번 시험용
      portal: function () { var n = 0, rn = 0, sk = 0, md = 0, rf = 0; for (var k in POOL) if (POOL[k] && POOL[k].kind === 'glass' && POOL[k].live && POOL[k].portal) { n++; if (POOL[k].pRail.visible) rn++; if (POOL[k].pSky && POOL[k].pSky.visible) sk++; if (POOL[k].pMid && POOL[k].pMid.visible) md++; if (POOL[k].glRefl && POOL[k].glRefl.visible) rf++; } return { stencil: !!renderer.getContextAttributes().stencil, railOn: railOnNow(), portals: n, railsVis: rn, skyCurved: sk, midVis: md, reflVis: rf, tier: tierNow(), scn: scnNow() }; },      // 410·413번 시험용
      polish412: function () { var bc = 0, cc = 0; for (var k in POOL) if (POOL[k] && POOL[k].kind === 'blind' && POOL[k].live) { if (POOL[k].botBar && POOL[k].botBar.visible) bc++; if (POOL[k].cord && POOL[k].cord.visible) cc++; } return { dpr: renderer.getPixelRatio(), shadowRes: PBR_OPT.stats().shadowRes, lineOp: +lineMat.opacity.toFixed(3), lineVis: lineMat.visible, aoWalls: WALLS.filter(function (w) { return w.ao && w.ao.visible; }).length, aoOp: +aoWallMat.opacity.toFixed(3), coveHaloOp: LMP.coveHaloMat ? +LMP.coveHaloMat.opacity.toFixed(3) : 0, mainHaloOp: LMP.mainHaloMat ? +LMP.mainHaloMat.opacity.toFixed(3) : 0, blindBotBars: bc, blindCords: cc }; },      // 412번 시험용
      woodOpt: function () { var b0 = POOL.b0, pos = b0 && b0.sm && b0.sm.geometry && b0.sm.geometry.attributes && b0.sm.geometry.attributes.position; return { wround: !!C.wround, slat35: !!C.slat35, tape: !!C.tape, slatMm: slatMm(bkNow()), nsl: b0 ? b0.nsl || 0 : 0, verts: pos ? pos.count : 0, cornerView: S.view === 'corner', vc: V.c, cornerOK: cornerOK(), cornerPt: cornerPt() }; },      // 415번 시험용
      furn3d: function () { return { ready: !!window.RedamFurn3D, active3d: S.items.filter(function (x) { return !!x.is3d; }).length, total: S.items.length, textures: window.RedamFurn3D ? window.RedamFurn3D.texturesLoaded() : [] }; },      // 409번 시험용
      ltB: function () { if (kindNow() !== 'blind') return null; var fb = ltFaceB(), bb = BB(), lk = ltLeaks(WINS[bb.j], bb), q = fb.slat ? ltSlat(ltSlatPh(), fb.kn) : null; return { kn: fb.kn, dark: fb.dark, face: fb.face, low: fb.low, pass: ltPassB(), leak: [lk.l, lk.r, lk.b], zo: bb.zo, inBox: bb.inBox, el: LT.el, slat: q }; },
      lt: function () { return { out: LT.out, tg: LT.tg, mo: moNow(), mov: moDraw(), hr: tmNow(), hrv: hrDraw(), wx: LT.wx, wxv: LT.wxv, flowing: !!LT.flow, night: isNightNow(), on: ltIsOn(), onv: LT.onv, br: LT.br, brv: LT.brv, km: LT.km, cf: lmCf(), cove: !!LT.cove, covev: LT.covev, lmpOn: LMP.on, lmpN: LMPU.uLmN.value, mainN: LMP.mainE.length, coveN: LMP.coveE.length, touched: LT.touched, rate: LAYER.drape && LAYER.drape.hex && (kindNow() === 'double' || kindNow() === 'drape') ? 1 - ltDT(0) : null, k: LTK[LT.k], mul: ltMul(), pass: LT.pv, room: ltIn(), back: ltBack(), sun: ltSun(), skyEl: sunSky()[1], sunC: [SUNU.uSunC.value.x, SUNU.uSunC.value.y, SUNU.uSunC.value.z], sunTCount: sunTList().length }; }, ltSet: function (o) { if (o.el != null) { LT.el = clamp(+o.el, 5, 80); blindsGeo(); } if (o.on != null) { LT.on = !!o.on; LT.touched = true; } if (o.cf != null) { LT.cf = clamp(Math.round(+o.cf), 0, 4); LT.dirty = true; } if (o.cove != null) { LT.cove = !!o.cove; LT.dirty = true; } if (o.k != null) LT.k = clamp(o.k, 0, 5); if (o.br != null) { LT.br = LT.brv = clamp(Math.round(+o.br * 100) / 100, LTBR_MIN, LTBR_MAX); LT.dirty = true; } if (o.km != null) LT.km = o.km === 'b' ? 'b' : 'k'; if (o.wx != null) { LT.wx = LT.wxv = clamp(Math.round(+o.wx), 0, 2); LT.dirty = true; } if (o.mo != null) { LT.mo = clamp(Math.round(+o.mo), 1, 12); LT.dirty = true; } if (o.hr != null) { LT.hr = clamp(Math.round(+o.hr * 2) / 2, 0, 23.5); LT.dirty = true; if (!isNightAt(moNow(), LT.hr)) LT.dayHr = LT.hr; } if (o.flow) { tmGoTo(moNow(), tmNow(), false); return; } if (o.out != null && o.hr == null && o.wx == null) { LT.flow = null; LT.tg = LT.out = clamp(o.out, 0, 1); S.night = LT.tg <= NIGHT; LT.sig = ''; render(false); ltPaint(); return; } LT.tg = ltOutAt(moNow(), tmNow(), LT.wx); S.night = isNightNow(); LT.sig = ''; ltSnap(); ltPaint(); }, slit: function (v) { C.slit = v; slitGo(); }, snap: function () { return snapShot(); }, openTo: function (v, sv) { C.open = clamp(v, 0, 1); if (sv != null) C.sopen = clamp(sv, 0, 1); LT.snap = true; openGeo(); syncOpen(); paintUI(); LT.snap = false; },
      slv: function () { return SLV; }, hemv: function () { return [HEMV, DHEMV]; }, lampv: function () { return LAMPV.slice(); }, undo: undo, undoN: function () { return UNDO.length; }, surfs: SURFS,
      camY: function () { return cam.position.y; }, setEyeH: setEyeH, runners: function (gi) { var st = POOL['c' + (gi || 0)]; return st ? { d: st.dr && st.dr.u ? Array.from(st.dr.u) : null, s: st.sr && st.sr.u ? Array.from(st.sr.u) : null } : null; }, curVis: function (gi) { var st = POOL['c' + (gi || 0)]; return st ? { l: st.l.m.visible, r: st.r.m.visible, sh: st.sh.visible, gl: st.gl.visible, gr: st.gr.visible } : null; },
      pbr: function () { var s0 = POOL.c0, b0 = POOL.b0; return { engine: PBR_OPT.stats(), drapeMat: s0 && s0.l && s0.l.m.material.userData ? { managed: !!s0.l.m.material.userData.pbrManaged, tile: s0.l.m.material.userData.pbrTiles ? { dE: s0.l.m.material.userData.pbrTiles.deltaE, mean: s0.l.m.material.userData.pbrTiles.meanHex, target: s0.l.m.material.userData.pbrTiles.targetHex } : null } : null, sheerMat: s0 && s0.sh && s0.sh.material.userData ? { managed: !!s0.sh.material.userData.pbrManaged, tile: s0.sh.material.userData.pbrTiles ? { dE: s0.sh.material.userData.pbrTiles.deltaE, mode: s0.sh.material.userData.pbrTiles.recipe.light.mode } : null } : null, blindMat: b0 && b0.m ? { managedM: !!(b0.m.material && b0.m.material.userData.pbrManaged), managedSM: !!(b0.sm.material && b0.sm.material.userData.pbrManaged) } : null }; },
      l2s: function (wall, x, y, z) { WG[wall].updateMatrixWorld(); var q = L2W(wall, x, y, z).clone().project(cam), r = stage.getBoundingClientRect(); return { x: r.left + (q.x * 0.5 + 0.5) * r.width, y: r.top + (-q.y * 0.5 + 0.5) * r.height }; } };
  }
  DEF = pack(true);
  return { settled: settled, snap: snapShot, start: start, stop: stop, back: goBack, finish: finish, key: onKey, blur: function () { nudgeStop(); PINCH.clear(); pinch0 = null; DN_DRAG = null; dnClear(); tmWheelStopDrag(); if (LTH) { LTH.el.classList.remove('hold'); LTH = null; } PBR_OPT.setDragging(false); }, alive: function () { return ALIVE; }, info: info, peek: peek };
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
      if (f.blackout != null && !base.blackout) base.blackout = f.blackout;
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
      return enrichAppFab({ id: f.id || null, name: clean(f.name), hex: hexOk(f.hex), density: f.density || null, blackout: f.blackout || null, wide: f.wide != null ? !!f.wide : null, blindKind: f.blindKind || null, texture: f.texture || null, material: f.material || null, gloss: f.gloss || null, optics: f.optics || null, blindLight: f.blindLight || null, aluKind: f.aluKind || null, woodFinish: f.woodFinish || null, weave: weaveOf(f.weave), weaveRaw: f.weave || null, pat: patOf(f.pat), band: Array.isArray(f.band) && f.band[0] > 0 && f.band[1] > 0 ? [f.band[0], f.band[1]] : null, slat: num(f.slat) && f.slat >= 0.01 && f.slat <= 0.1 ? +f.slat : null }, c);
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
    var ws = (m && Array.isArray(m.창) ? m.창 : []).filter(function (w) { return w && num(w.w) && num(w.h); }), wins = [], winsOk = false, c0 = items[0] || {};
    if (ws.length) { wins = ws.map(function (w) { return [w.w / 100, w.h / 100, zero(w.sill) != null ? w.sill / 100 : null, w.n || null]; }); winsOk = ws.every(function (w) { return zero(w.sill) != null; }); }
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
      room: [W, D, H], roomOk: roomOk, wins: wins, winsOk: winsOk, box: box, dir: dir,
      scn: m && m.창밖 && scnDef(m.창밖).k === m.창밖 ? m.창밖 : null,
      flr: m && m.층수 && flrDef(m.층수).k ? m.층수 : null,
      sash: sashOf(r, m),
      wall: surfOf(r, m, 'wall'), floor: surfOf(r, m, 'floor'), furs: furs, furCols: furCols,
      gaze: GAZE[r.privacy] || null, light: LIGHT[r.lightBlock] || null,
      bkind: bk || BKM[r.blindWant] || null, bkFixed: !!bk,
      lv: layers.sheer && LVD[layers.sheer.density] != null ? LVD[layers.sheer.density] : null,
      lead: !!(sh && sh.leadBand), dlead: !!(dr && dr.leadBand), pleat: dr && /나비/.test(String(dr.pleatType || '')) ? 'nabi' : dr && dr.pleatType === '평주름' ? 'wave' : null, spleat: sh && sh.pleatType === '평주름' ? 'wave' : 'nabi' /* 373번 */, openDir: (dr && (dr.openDir === 'left' || dr.openDir === 'right')) ? dr.openDir : ((sh && (sh.openDir === 'left' || sh.openDir === 'right')) ? sh.openDir : 'both'), pok: dr && PR && PR.handPok ? PR.handPok(dr) : 0, autoPok: (function () { if (!dr || !PR || !PR.autoPok || (PR.handPok && PR.handPok(dr))) return 0; var df = SDB && PR.pickFabric ? PR.pickFabric(SDB, dr.fabricId) : null; return df ? PR.autoPok(dr, df) : 0; })(),      // 370·396번
      woodRibbon: !!(by.blind && by.blind.woodRibbon), wood35: !!(by.blind && by.blind.wood35), woodRound: !!(by.blind && by.blind.woodRound),      // 415번: 견적 품목 우드 옵션 3종
      curW: cw && num(cw.width) ? cw.width / 100 : null, curH: cw && num(cw.height) ? cw.height / 100 : null,      // 266번: 높이도 처음 크기
      blW: by.blind && num(by.blind.width) ? by.blind.width / 100 : null,
      pack: r.room3d && typeof r.room3d === 'object' ? r.room3d : null,
      pointOpen: (function () { var ht = typeof getHouseTaste === 'function' ? getHouseTaste() : null; var pr = (r.ownTaste && r.ownPres) ? r.ownPres : (ht && ht.pres); return pr === 'point' && (r.pointOpen === 'open' || r.pointOpen === 'closed') ? r.pointOpen : null; })(),      // 395번(결정 #645)
      sig: sigOf(r), seed: seedOf(items),
      msig: m ? hash(JSON.stringify([m.공간 || null, m.창 || null, m.박스 === undefined ? null : m.박스, m.전체 || null])) : null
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
    ROOT.classList.remove('r3d-still'); ROOT.classList.toggle('r3d-guest', !!OPTS.guest); ROOT.setAttribute('aria-label', OPTS.guest || OPTS.finish ? '공간' : '입체 방');      // 260번: 손님용(손님 화면은 '공간')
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
  var stillQ = Promise.resolve(), STILLN = 0;
  function stopErr(m) { var e = new Error(m); e.aborted = true; return e; }      // 그만둔 것(입체 방을 열어서) — 앱은 띠를 좁히지 않고 닫힌 뒤 다시 그림
  function stillStop() { STILL = 0; if (ENG && ENG.alive()) ENG.stop(); if (ROOT) { ROOT.classList.remove('r3d-still', 'r3d-guest'); if (!OPEN && ROOT.parentNode) ROOT.parentNode.removeChild(ROOT); } }
  function still(opts) {
    function run() {
      return new Promise(function (ok, no) {
        if (OPEN) { no(stopErr('입체 방이 열려 있음')); return; }
        var input, my = ++STILLN, t0;
        try { input = buildInput(opts || {}); var hasDr = input.kind === 'drape' || input.kind === 'double'; var poDef = hasDr && input.pointOpen === 'open' ? 0.88 : (hasDr && input.pointOpen === 'closed' ? 0.2 : 0.7); input.guest = { still: true, drape: (opts && opts.guest && opts.guest.drape) || null, sheer: (opts && opts.guest && opts.guest.sheer) || null, fit: !!(opts && opts.fit), open: opts && opts.open != null ? opts.open : poDef, lt: (opts && opts.lt) || null }; } catch (err) { no(err); return; }
        function end(err, url) { if (STILL === my) stillStop(); if (err) no(err); else ok(url); }
        ensureStyle(); ensureRoot(); ROOT.classList.add('r3d-guest', 'r3d-still'); STILL = my;
        if (!ROOT.parentNode) document.body.appendChild(ROOT);
        loadThree().then(function () {
          if (STILL !== my || OPEN) { no(stopErr('그만둠')); return; }
          if (!ENG) { try { ENG = makeEngine(ROOT); } catch (err) { ENG = null; } }
          if (!ENG) { end(new Error('입체 그림을 그릴 수 없음')); return; }
          try { ENG.start(input, null); } catch (err) { end(err); return; }
          t0 = Date.now();
          (function wait() {
            if (STILL !== my || OPEN) { no(stopErr('그만둠')); return; }
            if (ENG.settled() || Date.now() - t0 > 5000) { var url = null; try { url = ENG.snap(); } catch (err) { url = null; } end(url && url.length > 2000 ? null : new Error('그림이 비었음'), url); }
            else setTimeout(wait, 60);
          })();
        }, function (err) { end(err || new Error('그림 엔진을 받지 못함')); });
      });
    }
    var p = stillQ.then(run, run); stillQ = p.catch(function () {}); return p;
  }
  function stats() { var s = { open: OPEN, inBody: !!(ROOT && ROOT.parentNode), roots: document.querySelectorAll('.r3d').length, styles: document.querySelectorAll('#r3d-style').length, engine: !!ENG }, i, k; if (ENG) { i = ENG.info(); for (k in i) s[k] = i[k]; } return s; }      // 시험용 — 열고 닫기를 되풀이해도 늘지 않는지
  function resign(pack, room, items) { if (pack && typeof pack === 'object') { pack.sig = sigOf(room); pack.seed = seedOf(items); } return pack; }      // 완료로 앱의 크기를 바꾼 뒤 공간 화면이 부름 — 바뀐 크기를 '그대로'로 적어 다음에 되살린다
  window.RedamWeave = { css: weaveCss, of: weaveOf };      // 375번: 원단 고르기 견본 칩 · 카드 바탕(fabric-pick.js)이 씀
  window.RedamRoom3D = { open: open, still: still, close: close, isOpen: isOpen, back: back, stats: stats, resign: resign, _peek: function () { return ENG && ENG.alive() ? ENG.peek() : null; } };
})();
