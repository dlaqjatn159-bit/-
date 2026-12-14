(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['concierge.js']='20261521';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// RE.DAM CONCIERGE V2 INTERACTION CONTROLLER (ZERO COMPROMISE ENGINE)
// ==============================================================

(function() {
    // 130-4: 고객 화면을 여러 파일(intro.js 등)로 나눈 뒤에도 같은 상태·함수를 함께 쓰도록 잇는 다리. 나뉜 파일은 이 파일 다음에 읽힘 (화면 변화 없음)
    const cz = window.conciergeCore = window.conciergeCore || {};
    const SOLID_TEXTURES = {
        oak: "linear-gradient(135deg, #c7ad8f 0%, #a88d70 100%)",
        tile: "linear-gradient(135deg, #d8dadb 0%, #b4b8bb 100%)",
        neutral: "linear-gradient(135deg, #b8afa4 0%, #9c9287 100%)",
        walnut: "linear-gradient(135deg, #5c4436 0%, #3a281e 100%)",
        cream: "linear-gradient(135deg, #fdfbf7 0%, #f3ece2 100%)",
        coolWhite: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
        greige: "linear-gradient(135deg, #eae5df 0%, #d5cec5 100%)",
        l1: "linear-gradient(135deg, #f4ede2 0%, #ded3bf 100%)",
        l2: "linear-gradient(135deg, #e7dac7 0%, #c5a786 100%)",
        l3: "linear-gradient(135deg, #946f4e 0%, #5c412f 100%)",
        l4: "linear-gradient(135deg, #3e2c21 0%, #201711 100%)"
    };

    // 속지 느낌 카드 배경: photos/feel/ 의 속지 장면 사진(분위기 사진과 같은 세트, 실제 원단 사진 아님). 사진이 안 뜨면 색 질감이 보임 (10-15)
    //  기기에 같은 이름의 사진을 넣었으면 그것을 먼저 (34번 덧붙임, data.js scenePhotoUrl)
    function sheerFeelBg(name, fallback) {
        return `url('${scenePhotoUrl('feel', name)}') center / cover no-repeat, ${fallback}`;
    }

    // 창 구성·블라인드 종류 카드 배경 (38번): photos/comp/, photos/blind/ 사진. 기기 사진이 있으면 먼저, 안 뜨면 색 질감
    function compBg(name, fallback) {
        return `url('${scenePhotoUrl('comp', name)}') center / cover no-repeat, ${fallback}`;
    }
    // 228번: 구성 카드 바탕 — 구성 사진 화면과 같은 사진·바탕 (color-pick.js 색으로 고르기 구성 카드가 씀)
    function compCardBg(k) {
        const P = { double: ['comp_double', SOLID_TEXTURES.l1], sheer_only: ['comp_sheer', SOLID_TEXTURES.l2], drape_only: ['comp_drape', SOLID_TEXTURES.l3], blind_only: ['comp_blind', SOLID_TEXTURES.oak] }[k];
        return P ? compBg(P[0], P[1]) : '';
    }
    // 겉지 결 접사 (117번): 원단 사진이라 기기에만 있음(53번). 없으면 색 질감만 (저장소 주소로 찾지 않음 — 404 방지)
    function texBg(name, fallback) {
        const u = (typeof DevicePhotos !== 'undefined' && DevicePhotos.sceneUrl) ? DevicePhotos.sceneUrl('tex', name) : '';
        return u ? `url('${u}') center / cover no-repeat, ${fallback}` : fallback;
    }
    function blindBg(name, fallback) {
        return `url('${scenePhotoUrl('blind', name)}') center / cover no-repeat, ${fallback}`;
    }

    // 분위기·속지 느낌·창 구성·블라인드 종류 사진을 미리 받기: 앱을 켜면 뒤에서 받아 두고 decode(그릴 준비)까지 끝내 둠
    // → 화면이 열리자마자 사진이 있어서 "색 바탕 → 사진" 깜빡임이 없음 (10-15, 38번)
    let lastRenderedStep = null;      // 최종 제안의 쪽 번호·크게 보기 값은 final.js로 옮김 (130-4③)
    const PICK_PAUSE_MS = 250;      // 고르고 다음 화면으로 넘어가기 전 쉬는 시간(밀리초). 모든 화면 하나(137번). 450일 때 "렉 같다"는 말이 있어 줄였고(10-15), 점이 맺히는 0.2초보다 조금 길게
    const PICK_LEAVE_MS = 200;      // 140번: 고른 뒤 지금 화면이 걷히는 시간
    // 137번: 한 번 누르면 고름 — 점 + 나머지 옅게 → PICK_PAUSE_MS 뒤 넘어감. 머무는 동안 다른 것을 누르면 그것으로 바뀌고 시간이 다시 시작
    let pickTimer = null;
    // 247번: 화면 넘김 방향 (결정 #317). goToStep이 'next', 되돌아가는 길이 'back'을 적고 render가 한 번 쓰고 지움. 아래 화면은 방향 없이 지금처럼
    let pageDir = null;
    const PAGE_TURN_SKIP = ["0-Start", "0-Welcome", "7-Final-Dossier"];
    function pickThenGo(el, group, sel, fn) {
        clearTimeout(pickTimer);
        group.querySelectorAll(sel).forEach(x => { x.classList.remove('is-picked'); x.removeAttribute('aria-pressed'); });
        el.classList.add('is-picked');
        el.setAttribute('aria-pressed', 'true');
        group.classList.add('has-pick');
        const step = state.step, idx = state.currentItemIndex;
        const still = () => el.isConnected && state.step === step && state.currentItemIndex === idx;      // 그사이 뒤로 갔으면 넘어가지 않음
        // 140번: 화면이 한순간에 사라지면 끊겨 보임 → 지금 화면을 0.2초 서서히 걷은 뒤 넘어감
        pickTimer = setTimeout(() => {
            if (!still()) { pickTimer = null; return; }
            // 143번: 사진 화면(사진 칸)은 걷지 않음 — 큰 사진이 흐려지며 넘어가면 어색함. 고른 사진 그대로 두고 바로 다음 화면으로
            const page = group.classList.contains('bookmark-canvas') ? null : el.closest('.stage-transition');
            if (page) page.classList.add('is-leaving');
            pickTimer = setTimeout(() => { pickTimer = null; if (still()) fn(); else if (page) page.classList.remove('is-leaving'); }, page ? PICK_LEAVE_MS : 0);
        }, PICK_PAUSE_MS);
    }
    const FEEL_PHOTOS = SCENE_PHOTOS.feel;   // 속지 느낌 3장도 같이 미리 받음 (10-15)
    const COMP_PHOTOS = SCENE_PHOTOS.comp || [];   // 창 구성 4장 (38-1)
    const BLIND_PHOTOS = SCENE_PHOTOS.blind || []; // 블라인드 종류 4장 (38-2)
    (function preloadMoodPhotos() {
        // 기기 사진을 다 읽은 뒤, 기기에 있는 것은 기기 사진을 (34·38번)
        const run = () => DevicePhotos.ready.then(() => []
            .concat(FEEL_PHOTOS.map(n => scenePhotoUrl('feel', n)))
            .concat(COMP_PHOTOS.map(n => scenePhotoUrl('comp', n)))
            .concat(BLIND_PHOTOS.map(n => scenePhotoUrl('blind', n)))
            .forEach(src => {
                const im = new Image();
                im.src = src;
                if (im.decode) im.decode().catch(() => {});
            }));
        // 첫 화면 그리기를 방해하지 않게 한가할 때 받음 (구형 브라우저는 1초 뒤)
        if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 2000 }); else setTimeout(run, 1000);
    })();
    // 사진 6장은 895×2130(가로:세로 약 0.42)으로 잘라 둠: 바닥과 벽이 만나는 선이 위에서 85% 지점(벽:바닥 = 8.5:1.5)으로 모두 같고, 사물은 가운데에서 아주 조금 오른쪽.
    // 칸(약 0.34)이 더 좁으니 세로가 칸에 딱 맞고 좌우만 조금 잘림 → 바닥선 높이가 칸마다 같음 (10-15 사장님)

    // 바닥·벽 카드의 큰 글씨(색 이름). "같은 바닥·벽인가요?" 설명도 손님이 카드에서 본 이 이름으로 씀
    const FLOOR_NAMES = { warm: "오크·베이지", cool: "화이트·그레이", neutral: "그레이지·회색", deep: "월넛·브라운" };
    const WALL_NAMES = { warm: "크림·아이보리", cool: "화이트·그레이", neutral: "그레이지", deep: "체리·우드" };

    const state = {
        step: "0-Start",
        roomsCart: [],
        editingRoomId: null,
        editingRoom: null,
        pendingItemQueue: [],
        currentItemIndex: 0,
        installFee: loadDefaultInstallFee(),
        focusedFabricId: null,
        keypadTarget: null
    };

    const stepHistory = [];

    function getClientName() {
        try {
            const custEl = document.getElementById('custName');
            const expCustEl = document.getElementById('expressCustName');
            const val = (custEl && custEl.value) ? custEl.value : ((expCustEl && expCustEl.value) ? expCustEl.value : "");
            return val.trim() || "고객";
        } catch (e) {
            return "고객";
        }
    }

    // [핵심 해결] 스코프 제약 없는 실제 FABRIC_DB 안전 추출
    function getLiveDb() {
        try {
            if (typeof FABRIC_DB !== 'undefined' && Array.isArray(FABRIC_DB) && FABRIC_DB.length > 0) {
                window.FABRIC_DB = FABRIC_DB;
                return FABRIC_DB;
            }
        } catch(e) {}
        try {
            if (typeof window.FABRIC_DB !== 'undefined' && Array.isArray(window.FABRIC_DB) && window.FABRIC_DB.length > 0) {
                return window.FABRIC_DB;
            }
        } catch(e) {}
        try {
            if (typeof SAMPLE_FABRICS !== 'undefined' && Array.isArray(SAMPLE_FABRICS) && SAMPLE_FABRICS.length > 0) {
                return SAMPLE_FABRICS;
            }
        } catch(e) {}
        return [];
    }

    // 블라인드 원단인지 (88번)
    function isBlindItem(f) {
        return !!f && (f.categoryType === "블라인드" || f.calcType === "hebe");
    }

    // 손님 추천 후보: 잰 색값(밝기·붉은기·노란기)이 있는 색이 하나라도 있는 원단만 (92번: 색 없이는 추천하지 않음. 원단 찾기에는 그대로)
    function getLiveCategoryPool(categoryType) {
        const list = getCategoryPoolAll(categoryType);
        return (typeof fabricHasLabColor === 'function') ? list.filter(fabricHasLabColor) : list;
    }
    function getCategoryPoolAll(categoryType) {
        // 고객 추천에서 숨긴 원단(예: 비고 "원단만 시킬때")은 빼고 고름. 직원 화면 빠른 견적에는 그대로 있음
        const all = getLiveDb();
        let pool = (typeof isCustomerHidden === 'function') ? all.filter(f => !isCustomerHidden(f)) : all;
        // 56번 합치기 전 삼보텍스·콤비처럼 같은 블라인드가 둘이면 대표 하나만 (58번). 견적은 고른 원단 그대로
        if (typeof fabricTwinDedupe === 'function') pool = fabricTwinDedupe(pool);
        pool = pool.filter(f => Number(f.price) > 0);      // 172번: 판매가가 빈(0원) 원단은 손님 추천에서 뺌 — 견적서에 0원으로 나가지 않게. 직원 화면에서 손으로는 고를 수 있고 경고가 뜸

        if (categoryType === "블라인드") {
            const blindPool = pool.filter(f => f.categoryType === "블라인드" || f.calcType === "hebe" || (f.name && (f.name.includes("블라인드") || f.name.includes("콤비") || f.name.includes("우드"))));
            if (blindPool.length > 0) return blindPool;
        }

        if (categoryType === "속지") {
            const sheerPool = pool.filter(f => !isBlindItem(f) && (f.categoryType === "속지" || (f.name && (f.name.includes("쉬폰") || f.name.includes("차르르")))));
            if (sheerPool.length > 0) return sheerPool;
        }

        if (categoryType === "겉지") {
            // 블라인드 암막(BLISS B/O 등)이 이름에 "암막"이 있다고 겉지 후보에 끼지 않게 (88번)
            const drapePool = pool.filter(f => !isBlindItem(f) && (f.categoryType === "겉지" || f.calcType === "width" || (f.name && (f.name.includes("암막") || f.name.includes("린넨")))));
            if (drapePool.length > 0) return drapePool;
        }

        return pool;
    }

    // 판매가 계산은 직원 화면과 같은 엔진(pricing.js)을 사용합니다.
    function calculateV1ItemPrice(c) {
        const fab = window.Pricing.pickFabric(getLiveDb(), c.fabricId) || {};      // 원단 없음이면 금액 0 (126번)
        const p = window.Pricing.priceItem(c, fab.id ? fab : null);
        const isBlind = (c.presetType === 'blind' || fab.calcType === 'hebe');
        return {
            curtainSubtotal: p.curtainSubtotal,
            totalPrice: p.curtainSubtotal,
            sellingPrice: p.curtainSubtotal,
            qtyText: p.qtyText,
            actualH: p.actualCurtainHeight,
            fabBook: fab.book || (isBlind ? "블라인드" : "샘플북"),
            fabName: (fab.name || (isBlind ? "블라인드" : "원단")) + (typeof colorSuffix === "function" ? colorSuffix(c.colorName, fab.id) : ""),
            hwText: isBlind ? '블라인드 일체형' : `기본 레일 (${p.numJa}자)`
        };
    }

    // V1 전역 변수(rooms)에 100% 무결점 주입
    function syncToV1MasterRooms() {
        const configuredRooms = state.roomsCart.filter(r => r.isConfigured);

        const liveDb = getLiveDb();

        const convertedRooms = configuredRooms.map((r, rIdx) => ({
            id: rIdx + 1,
            name: r.name,
            sunlight: "south",
            lightLevel: r.lightLevel || "mid",
            floorTone: r.floorTone || "warm",
            wallTone: r.wallTone || "cool",
            mood: r.mood || "soft_warm",
            wantMood: r.wantMood || null, colorStrength: r.colorStrength || null, colorAccent: r.colorAccent || null,
            roomType: r.roomType || null,
            lightBlock: r.lightBlock || null, privacy: r.privacy || null, sheerFeel: r.sheerFeel || null, blindWant: r.blindWant || null, ownTaste: !!r.ownTaste, ownPres: r.ownPres || null, ownTex: r.ownTex || null, pointTech: (typeof normPointTech === 'function' ? normPointTech(r.pointTech) : r.pointTech) || null, pointOpen: r.pointOpen || null, colorFirst: r.colorFirst || null,      // 이 공간만 다르게 (115·394·395번)
            diagnosed: !!r.diagnosed,
            altLine: r.altLine ? JSON.parse(JSON.stringify(r.altLine)) : null, lineNo: r.lineNo || 1, pickPending: !!r.pickPending, altBuilding: !!r.altBuilding,      // 167번: 둘째 줄 후보 (직원 화면을 다녀와도 남게) · 168번: 만드는 중 표시도
            measuredColor: r.measuredColor || null,      // 직원 화면 "방 색 재기"로 잰 벽·바닥 색 (room-color.js)
            panes: r.panes ? JSON.parse(JSON.stringify(r.panes)) : null,      // 216번: 크기 화면에서 넣은 블라인드 나눔
            room3d: r.room3d || null,      // 258번: 입체 방(금액과 무관)
            serverId: r.serverId || null, serverUpdatedAt: r.serverUpdatedAt || null, roomModel: r.roomModel ? JSON.parse(JSON.stringify(r.roomModel)) : null,      // 490번: 공용 방 모형 · 서버 공간 id 보존
            boxTops: (typeof normalizeBoxTops === 'function' ? normalizeBoxTops(r.boxTops) : (Array.isArray(r.boxTops) ? r.boxTops.slice() : null)),      // 401번(#242)
            ...(r.boxTopsCleared ? { boxTopsCleared: true } : {}),
            width: r.width || null, height: r.height || null, spaceWidth: Number(r.spaceWidth) || null, spaceHeight: Number(r.spaceHeight) || null, sizeMode: r.sizeMode || null, colorSrc: r.colorSrc || null, cardParts: r.cardParts || null, linkDir: r.linkDir || null, windowDir: windowDirOf(r.windowDir),      // 공간 추가 때 정한 크기·색 출처 (중심 화면)
            curtains: r.curtains.map((c, cIdx) => {
                const isBlind = c.presetType === "blind";
                let realFab = window.Pricing.pickFabric(liveDb, c.fabricId);
                if (!realFab) {
                    if (isBlind) {
                        realFab = liveDb.find(f => f.categoryType === '블라인드' || f.calcType === 'hebe') || liveDb[0];
                    } else {
                        realFab = liveDb.find(f => f.categoryType === (c.presetType === 'sheer' ? '속지' : '겉지')) || liveDb[0];
                    }
                }
                const finalFabId = realFab ? realFab.id : c.fabricId;

                return {
                    id: (rIdx + 1) * 100 + (cIdx + 1),
                    label: c.label,
                    presetType: isBlind ? "blind" : (c.presetType || "drape"),
                    width: Number(c.width) || 340,
                    height: Number(c.height) || 235,
                    pleat: isBlind ? "1.0" : (c.pleat || "2.0"),
                    pleatType: isBlind ? "민자" : (c.pleatType || "나비주름"),
                    bookFilter: realFab ? realFab.book : "ALL",
                    fabricId: finalFabId,
                    installType: isBlind ? "none" : (c.installType || "rail"),
                    floorGap: isBlind ? 0 : (c.floorGap || 0),
                    hwName: isBlind ? "블라인드 일체형" : (c.hwName || "기본 레일"),
                    hwPrice: isBlind ? 0 : (c.hwPrice !== undefined ? c.hwPrice : 1000),
                    shapeFee: isBlind ? 0 : (c.shapeFee || 0),
                    leadBand: isBlind ? false : Boolean(c.leadBand),
                    hotelFit: isBlind ? false : Boolean(c.hotelFit),
                    pok: c.pok || undefined, pokW: c.pokW || undefined,      // 370번: 정한 폭 수(빠지면 금액이 바뀜)
                    openDir: isBlind ? undefined : (c.openDir === 'left' || c.openDir === 'right' ? c.openDir : undefined),      // 396번: 한 장 커튼 여는 방식
                    woodRibbon: isBlind && !!c.woodRibbon, wood35: isBlind && !!c.wood35, woodRound: isBlind && !!c.woodRound, oneCord: isBlind && !!c.oneCord,      // 415번: 고객↔직원 왕복 시 블라인드 옵션 보존
                    colorName: c.colorName || '',
                    pickDir: c.pickDir || null, toneStep: c.toneStep || 0,      // 원단을 고른 이유 카드 (28번)
                    baseFabricId: c.baseFabricId || null, baseColorName: c.baseColorName || null,      // 한 톤 3단계 사다리 기준점 (49번)
                    seatKey: c.seatKey || null,      // 287번: 손님이 고른 색 자리 — 최종 제안 이유 문장(color-pick.js whyLineFor)이 읽음. 금액과 무관
                    aiPick: c.aiPick || null, staffPick: c.staffPick || null, staffPicked: !!c.staffPicked, changeReason: c.changeReason || null, custPicked: !!c.custPicked,      // 세 픽·바꾼 이유·손님이 고른 원단 (116번)
                    rates: c.rates ? JSON.parse(JSON.stringify(c.rates)) : undefined,      // 품목을 만들 때의 가공·부자재 단가 (29번, 빠지면 금액이 바뀜)
                    panes: isBlind && c.panes ? JSON.parse(JSON.stringify(c.panes)) : undefined,      // 216번: 블라인드 장마다 가로·세로·손잡이 (빠지면 직원 화면을 다녀올 때 사라짐)
            calc: c.calc
                };
            })
        }));

        if (typeof window.syncFromExternalRooms === 'function') {
            window.syncFromExternalRooms(convertedRooms, state.installFee);
        } else {
            try {
                if (typeof rooms !== 'undefined') {
                    rooms.length = 0;
                    convertedRooms.forEach(item => rooms.push(item));
                }
            } catch(e) {}
            if (typeof window.rooms !== 'undefined') {
                window.rooms.length = 0;
                convertedRooms.forEach(item => window.rooms.push(item));
            }
            if (typeof calculateAll === 'function') calculateAll();
            else if (typeof window.calculateAll === 'function') window.calculateAll();
            if (typeof renderRooms === 'function') renderRooms();
            else if (typeof window.renderRooms === 'function') window.renderRooms();
        }
    }

    // 234번: 숫자판은 누른 칸 바로 아래, 칸 가운데에 맞춰 뜸(화면 밖으로 나가면 안쪽으로 밀어 넣음). 아래 자리가 모자라면 칸 바로 위.
    //  큰 가로·세로 칸은 숫자 바로 아래(그 아래 −100 … +100 줄은 덮어도 됨 — 숫자판으로 넣는 동안은 안 씀)
    //  좁은 화면(700 이하)은 예전처럼 아래에 가득. 열린 채 화면을 굴리거나 크기가 바뀌면 칸을 따라감(아래 두 줄)
    function positionKeypad(target) {
        const sheet = document.getElementById("v2VirtualKeypadSheet");
        const box = document.getElementById(`measureBox_${target}`);
        if (!sheet) return;
        sheet.classList.remove("at-left");
        const st = sheet.style;
        if (window.innerWidth <= 700 || !box) { st.left = st.top = st.right = st.bottom = ''; return; }
        const m = 16, gap = 12, w = sheet.offsetWidth, h = sheet.offsetHeight, r = (box.querySelector('.msr-num') || box).getBoundingClientRect();
        const left = Math.max(m, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - m - w));
        let top = r.bottom + gap;
        if (top + h > window.innerHeight - m) top = r.top - gap - h;
        top = Math.max(m, Math.min(top, window.innerHeight - m - h));
        st.right = 'auto'; st.bottom = 'auto'; st.left = Math.round(left) + 'px'; st.top = Math.round(top) + 'px';
    }
    document.addEventListener('scroll', () => { if (state.keypadTarget) positionKeypad(state.keypadTarget); }, true);
    window.addEventListener('resize', () => { if (state.keypadTarget) positionKeypad(state.keypadTarget); });
    document.addEventListener('redam-visit', () => { if (state.step === "1.5-Room-Type") render(); });      // 245번: 폰에서 잰 크기가 늦게 오면 칩을 그림
    document.addEventListener('redam-today', () => { if (state.step === "0-Start") render(); });      // 311번: 오늘 예정인 곳이 늦게 오면 시작 화면에 그림

    function hideKeypadDirectly() {
        const sheet = document.getElementById("v2VirtualKeypadSheet");
        if (sheet) sheet.classList.remove("active");
        state.keypadTarget = null;
        const activeBox = document.querySelector('.measure-box.is-active');
        if (activeBox) activeBox.classList.remove('is-active');
    }

    function goToStep(nextStep, pushHistory, fwd) {
        hideKeypadDirectly();
        state.pointPreview = null;      // 146번: 다른 화면으로 가면 포인트 설명은 닫음
        // 몇 번째 칸(속지·겉지)이었는지도 같이 적어 둠 → 뒤로 가면 겉지에서 속지 고르기로 돌아감
        if (pushHistory !== false && state.step !== nextStep) {
            stepHistory.push({ step: state.step, idx: state.currentItemIndex, room: state.editingRoom, roomId: state.editingRoomId });      // 119번: 집 전체로 넘어가면 공간이 바뀌므로 그때의 공간도 같이 적어 둠
        }
        state.step = nextStep;
        if (pageDir !== 'back') pageDir = 'next';      // 247번
        introWant = (pushHistory !== false || !!fwd) && PHOTO_INTRO_STEPS.includes(nextStep);      // 사진 화면 앞 안내 장면은 앞으로 갈 때만 (뒤로 오면 건너뜀, 73번)
        updatePrevButtonVisibility();
        render();
        buildBg();      // 267번
    }
    // 267번(결정 #419): 방금 지은 공간의 색 물음(1.7) · 질문 화면 뒤에 그 방(다 지은 눈높이 장면)이 옅게 — 처음 넘어올 때는 진하게 보였다가 0.9초에 물러남(모양은 style.css #buildBg)
    //  원단을 다 고르고 마무리(6-Finish)에 처음 오면 입체 방이 저절로 열려 고른 원단이 걸린 방을 보여 줌(그 공간에 한 번)
    const BUILD_ASK = ['2-Base-Floor', '2-Base-Wall', '2-Base-Block', '2-Base-Privacy', '3-Config-Style', '0.5-House-Taste', '2-Base-SheerFeel', '0.6-House-Tex', '2-Base-BlindKind'];      // 그 공간의 질문 · 취향(길잡이 차례)
    function buildBg() {
        if (state.step === '6-Finish' && state.buildFlowId && state.editingRoomId === state.buildFlowId && state.buildShown !== state.buildFlowId) {
            state.buildShown = state.buildFlowId; setTimeout(() => { if (state.step === '6-Finish') finRoomOpen(); }, 350);
        }
        const nx = state.step === '1.9-Next-Room' && !!state.nextSnap;      // 268번: '다음 공간' 화면은 방금 마친 방(고른 원단이 걸린 그림)
        const on = nx || (!!state.buildSnap && ((state.step === '1.7-Add-Same' && !!state.buildAsk) || (!!state.buildFlowId && state.editingRoomId === state.buildFlowId && BUILD_ASK.includes(state.step))));
        bgShow(on, nx ? state.nextSnap : state.buildSnap, nx ? 'n' + state.nextFromId : 'b' + state.buildSeq);
    }
    function bgShow(on, src, key) {      // 267번: 뒤 그림 한 장(#buildBg)을 켜고 끔 — key가 바뀌면 처음부터(진하게 → 옅게)
        const sec = document.getElementById('trackCurationSection');
        if (sec) sec.classList.toggle('bbg', on);      // 질문 화면 바탕을 비워 뒤 그림이 보이게
        let el = document.getElementById('buildBg');
        if (!on) { if (el) el.classList.remove('on'); return; }
        if (!el) { el = document.createElement('div'); el.id = 'buildBg'; (sec || document.body).prepend(el); }
        if (el.dataset.src !== key) {
            el.dataset.src = key; el.style.backgroundImage = 'url(' + src + ')';
            el.classList.add('first'); void el.offsetWidth; el.classList.remove('first');
        }
        el.classList.add('on');
    }

    // 수정하기에서 카드로 벽·바닥을 고른 뒤: 그 부분의 잰 색은 카드로 바뀌므로 지우고, 수정하기 화면으로 돌아감
    function pickInEdit(part) {
        const ed = state.editingRoom, mc = ed.measuredColor;
        if (mc) { mc[part] = null; mc.bridge = null; if (!mc.wall && !mc.floor && !mc.sash && !hasFurniture(mc)) ed.measuredColor = null; }      // 가구 · 샷시 색은 남김
        ed.cardParts = Object.assign({}, ed.cardParts, { [part]: true });      // 카드로 고른 부분 (벽·바닥 따로)
        ed.colorSrc = null;           // 잰 색과 카드가 섞이면 "벽은 잰 색 · 바닥은 카드로"처럼 따로 적음
        pageDir = 'back';      // 247번
        if (stepHistory.length && stepHistory[stepHistory.length - 1].step === "1-Space-Edit") stepHistory.pop();
        goToStep("1-Space-Edit", false);
    }
    // 공간 안에서 바닥·벽 카드를 고름: 잰 색과 다른 카드를 고르면 그 부분은 카드로 바뀜(잰 색을 지움 → 색 잇기는 건너뜀). 같은 카드면 잰 색 그대로
    function cardPickInRoom(part, tone) {
        const ed = state.editingRoom, mc = ed.measuredColor;
        if (mc && mc[part]) {
            if (mc[part].tone === tone) return;
            mc[part] = null; mc.bridge = null;
            if (!mc.wall && !mc.floor && !mc.sash && !hasFurniture(mc)) ed.measuredColor = null;
            ed.colorSrc = null;
        }
        ed.cardParts = Object.assign({}, ed.cardParts, { [part]: true });
    }
    // 중심 화면으로 돌아감: 그 뒤에 쌓인 단계(수정하기 등)는 뒤로 가기 목록에서 지움
    function backToSpace() {
        pageDir = 'back';      // 247번
        while (stepHistory.length && stepHistory[stepHistory.length - 1].step !== "1-Space") stepHistory.pop();
        if (stepHistory.length) stepHistory.pop();
        goToStep("1-Space", false);
    }

    // 161번: "고르고 있습니다"(3.5-Bridge) → 원단 화면. 뒤로 가기 목록의 그 줄에 seek 표시 → ← 때 건너뜀(저절로 다시 원단 화면으로 오는 고리 막기)
    //  포인트 방식을 묻는 칸은 ←로 방식 질문이 나와야 하므로 표시하지 않음
    function seekToQueue() {
        const techAsk = pointTechsFor(state.pendingItemQueue[state.currentItemIndex]).length > 1;
        state.seeking = false;
        state.seekNow = false;
        goToStep("4-Fabric-Queue");
        const h = stepHistory[stepHistory.length - 1];
        if (h && h.step === "3.5-Bridge" && !techAsk) h.seek = true;
    }

    function prevStep() {
        if (state.pointPreview) { state.pointPreview = null; render(); return; }      // 146번: 포인트 설명에서 ← 는 방식 목록으로
        if (cz.colorPick && cz.colorPick.back()) return;      // 189번: 원단 열림에서 ← 는 한 장으로
        if (state.step === "7-Final-Dossier" && cz.finalPageNow() > 0) { cz.setFinalPage(cz.finalPageNow() - 1); return; }      // 견적서 쪽에서 ← 는 먼저 앞 쪽으로
        hideKeypadDirectly();
        if (editLeaveAsk()) return;      // 343번: 수정하기에서 고친 것이 있으면 먼저 물음
        if (startBehind()) { window.concierge.resetAll(); return; }      // 337번: 첫 화면(아직 공간 없음)에서 뒤로 = 시작 화면('오늘 예정' 목록)으로. 고른 손님 · 넣은 성함 · 연락처는 비움
        if (stepHistory.length > 0) {
            const again = buildAgain();      // 343번: 지은 공간의 색 단계(1.7 · 1.8)에서 뒤로 — 앞 화면으로 간 뒤 입체 방을 지은 그대로 다시 엶
            let prev = stepHistory.pop();
            if (prev.seek && stepHistory.length) prev = stepHistory.pop();      // 161번: "고르고 있습니다"는 건너뛰고 그 앞 화면으로
            state.currentItemIndex = prev.idx || 0;
            if ('room' in prev) {      // 119번: 그 화면을 보던 공간으로 되돌림
                state.editingRoom = prev.room; state.editingRoomId = prev.roomId;
                if (prev.room && prev.room.items && prev.room.items.length) state.pendingItemQueue = prev.room.items;
            }
            pageDir = 'back';      // 247번
            goToStep(prev.step, false);
            if (again && state.editingRoom === again) buildRoom3D(again.buildPm, true);      // 343번
        }
    }

    // 343번: 지은 공간(입체 방으로 만든 공간 초안)의 색 단계 — '앞 공간과 같나요?'(1.7) · 창 방향(1.8). 전에는 뒤로가 지은 공간을 버리고 공간 종류 고르기로 감
    function buildAgain() {
        const d = state.editingRoom;
        return (state.step === "1.7-Add-Same" || state.step === "1.8-Add-Dir") && !!(d && d.addDraft && d.room3d) ? d : null;
    }
    // 343번: 수정하기에서 저장하는 칸(이름 · 크기 · 나눔 · 벽 · 바닥 · 잰 색 · 창 방향)을 한 줄 글로 — 처음과 다르면 '고친 것이 있음'
    function editSnap(ed) {
        const nm = String(ed.nameDraft == null ? '' : ed.nameDraft).trim().slice(0, 12) || ed.name;      // 비우면 원래 이름(saveRoomEdit와 같음)
        return JSON.stringify([nm, ed.sizeMode, ed.spaceWidth, ed.spaceHeight, ed.partWidth, ed.partHeight, ed.width, ed.height, ed.panes || null,
            ed.floorTone, ed.wallTone, ed.measuredColor || null, ed.cardParts || null, ed.colorSrc || null, windowDirOf(ed.windowDir)]);
    }
    // 343번: 수정하기 화면에서 뒤로 — 고친 것이 있으면 '지금 넣은 것은 저장되지 않아요.' [나가기] [계속하기]. 고친 것이 없으면 지금처럼 바로 공간 화면으로
    function editLeaveAsk() {
        const ed = state.editingRoom;
        if (state.step !== "1-Space-Edit" || !ed || !ed.editOnly || ed.leave || !ed.snap || editSnap(ed) === ed.snap) return false;
        leaveAsk(true, () => { if (state.step !== "1-Space-Edit" || state.editingRoom !== ed) return; ed.leave = true; prevStep(); });
        return true;
    }

    // 337번: 첫 화면에 바로 들어왔고(앞 화면 기록 없음 — 시작하기 · 오늘 예정에서 고름) 공간이 아직 없으면 뒤로가 시작 화면으로 감
    function startBehind() { return state.step === "0-Welcome" && !stepHistory.length && !state.roomsCart.length; }

    function updatePrevButtonVisibility() {
        const btn = document.getElementById("v2FloatingPrevBtn");
        if (!btn) return;
        const canGoBack = stepHistory.length > 0 || startBehind();      // 337번
        btn.style.display = canGoBack ? "" : "none";
    }

    // 화면 위 가운데: 지금 무엇을 고르는지 짧은 질문 + 진행 점
    function roomTypeOf(room) {
        return String((room && (room.roomType || room.name)) || '').replace(/\s*\d+$/, '');
    }
    // 공간 안 흐름 (117번): (벽·바닥을 모르는 공간만 바닥·벽 카드) → 빛 가림 → 바깥 시선 → 구성 제안
    //   → (집에서 처음 속지가 들어갈 때만 속지 결) → (블라인드면 종류) → 원단 → 마무리(옵션)
    function diagnosisSteps() {
        const ed = state.editingRoom || {}, items = ed.items || [];
        const steps = ed.askCards ? ["2-Base-Floor", "2-Base-Wall"] : [];
        steps.push("2-Base-Block", "2-Base-Privacy", "3-Config-Style");
        if (state.step === "2-Base-SheerFeel" || ed.askSheer) steps.push("2-Base-SheerFeel");
        if (state.step === "2-Base-BlindKind" || items.some(i => i.presetType === 'blind')) steps.push("2-Base-BlindKind");
        return steps;
    }
    // 우리 집 취향 (117번): 집에 한 번. 이 공간만 다르게 고칠 때(state.tasteFor === 'room')는 같은 화면을 그 공간 값으로 씀
    function houseTasteNow() { return (typeof getHouseTaste === 'function') ? getHouseTaste() : {}; }
    // 123번: 취향은 공간마다(원단 고르기 직전). 길잡이로 온 공간(flow)도 그 공간 값으로 — 뒤로 가기로 돌아와도 같음
    function tasteRoom() { const ed = state.editingRoom; return ed && (state.tasteFor === 'room' || ed.flow || ed.askTex) ? ed : null; }      // 215번: 수정하기에서 묻는 겉지 결도 그 공간 값으로
    function tasteNow() {
        const ht = houseTasteNow(), ed = tasteRoom();
        if (ed) return { pres: ed.ownTaste ? ed.ownPres : null, tex: ed.ownTaste ? ed.ownTex : null };
        return ht;
    }
    // 속지 결은 집에서 처음 속지가 들어가는 공간에서 한 번만 물음 (117번 — 속지 없는 집은 묻지 않음)
    function needSheerTaste(ed) {
        return !!(ed && (ed.items || []).some(i => i.presetType === 'sheer') && !houseTasteNow().sheer);
    }
    // 215번: 수정하기(길잡이 아님)로 겉지가 들어가는데 이 공간 겉지 결 답이 없으면 겉지 결 한 번 (길잡이 flowPeek와 같은 조건)
    function editTexStep(ed) {
        if (!ed || ed.flow || !(ed.items || []).some(i => i.presetType === 'drape') || (ed.ownTaste && ed.ownTex)) return null;
        ed.askTex = true; return "0.6-House-Tex";
    }
    function stepAfterTaste(ed) { return (ed.items || []).some(i => i.presetType === 'blind') ? "2-Base-BlindKind" : "3.5-Bridge"; }
    function stepAfterComp(ed) {
        if (needSheerTaste(ed)) { ed.askSheer = true; return "2-Base-SheerFeel"; }
        return editTexStep(ed) || stepAfterTaste(ed);
    }
    // 공간 → 질문·원단 화면에서 쓰는 사본 (openRoomCart에서 꺼냄, 119번 길잡이도 씀)
    function loadEditing(target) {
        const ed = {
            id: target.id,
            name: target.name,
            floorTone: target.floorTone || 'warm',
            wallTone: target.wallTone || 'cool',
            lightLevel: target.lightLevel || 'mid',
            mood: target.mood || 'soft_warm',
            wantMood: target.wantMood || null, colorStrength: target.colorStrength || null, colorAccent: target.colorAccent || null,
            roomType: target.roomType || roomTypeOf(target),
            lightBlock: target.lightBlock || null, privacy: target.privacy || null, sheerFeel: target.sheerFeel || null, blindWant: target.blindWant || null,
            ownTaste: !!target.ownTaste, ownPres: target.ownPres || null, ownTex: target.ownTex || null, pointTech: (typeof normPointTech === 'function' ? normPointTech(target.pointTech) : target.pointTech) || null, pointOpen: target.pointOpen || null,      // 이 공간만 다르게 (117·394·395번)
            colorFirst: target.colorFirst ? Object.assign({}, target.colorFirst) : null,      // 228번: 색으로 고름
            measuredColor: target.measuredColor ? JSON.parse(JSON.stringify(target.measuredColor)) : null,     // 카드로 고치면 그 부분을 지우므로 복사본
            colorSrc: target.colorSrc || null,
            cardParts: target.cardParts ? Object.assign({}, target.cardParts) : null,
            diagnosed: !!target.diagnosed,
            linkDir: target.linkDir || null,
            windowDir: windowDirOf(target.windowDir),      // 창 방향 (35번)
            width: Number(target.width) || 0,          // 수정하기·공간 추가에서 적은 크기가 있으면 그것부터 (41번)
            height: Number(target.height) || 0, // 41번
            sizeKnown: !!(Number(target.width) && Number(target.height)),      // 공간 추가 때 크기를 적었으면 원단 뒤에는 옵션(마무리)만
            shapeFee: false,      // 212번: 형상기억·호텔핏은 끔으로 시작, 손님이 '넣기'로 켬
            sheerShape: false,      // 372번(결정 #590): 속지 형상기억 — 겉지(shapeFee)와 따로, 끔으로 시작
            hotelFit: false,
            leadBand: false,      // 139번: 밑단 기본은 시접 (리드밴드는 고를 때만)
            drapeLead: false,      // 369번: 겉지 밑단 — 속지(leadBand)와 따로
            drapePleat: 'nabi', sheerPleat: 'nabi' /* 373번: 속지 주름(nabi 나비 · wave 일반) */, drapePleatMult: '2.0', drapePok: 0, drapePokW: 0, sheerPok: 0, sheerPokW: 0, openDir: 'both', woodRibbon: false, wood35: false, woodRound: false, oneCord: false,      // 370·396·415번
            items: []
        };
        if (target.isConfigured && target.curtains && target.curtains.length > 0) {
            const first = target.curtains[0];
            ed.width = Number(first.width) || 340;
            ed.height = Number(first.height) || 235;
            ed.shapeFee = target.curtains.some(c => c.presetType !== 'sheer' && c.shapeFee > 0);      // 372번(결정 #590): 겉지 형상기억
            ed.sheerShape = target.curtains.some(c => c.presetType === 'sheer' && c.shapeFee > 0);      // 372번: 속지 형상기억 따로
            ed.hotelFit = target.curtains.some(c => c.hotelFit);
            ed.leadBand = target.curtains.some(c => c.presetType !== 'drape' && c.leadBand);
            ed.drapeLead = target.curtains.some(c => c.presetType === 'drape' && c.leadBand);      // 369번
            const dr0 = target.curtains.find(c => c.presetType === 'drape');      // 370번: 겉지 주름 · 정한 폭 수
            ed.drapePleat = dr0 && dr0.pleatType === '평주름' ? 'wave' : 'nabi';
            ed.drapePleatMult = (dr0 && dr0.pleat && dr0.pleat !== 'panel') ? dr0.pleat : '2.0';      // 396번: 1.5배 등 배수 유지
            const sh0 = target.curtains.find(c => c.presetType === 'sheer'); ed.sheerPleat = sh0 && sh0.pleatType === '평주름' ? 'wave' : 'nabi';      // 373번
            ed.drapePok = dr0 ? window.Pricing.handPok(dr0) : 0; ed.drapePokW = ed.drapePok ? Number(dr0.width) : 0;
            ed.sheerPok = sh0 ? window.Pricing.handPok(sh0) : 0; ed.sheerPokW = ed.sheerPok ? Number(sh0.width) : 0;      // 396번: 속커튼 지정 폭수 보존
            const od0 = target.curtains.find(c => c.openDir === 'left' || c.openDir === 'right'); ed.openDir = od0 ? od0.openDir : 'both';      // 396번
            const bl0 = target.curtains.find(c => c.presetType === 'blind'); ed.woodRibbon = !!(bl0 && bl0.woodRibbon); ed.wood35 = !!(bl0 && bl0.wood35); ed.woodRound = !!(bl0 && bl0.woodRound); ed.oneCord = !!(bl0 && bl0.oneCord);      // 415번
        }
        // "수정"으로 들어온 공간(질문을 거쳐 만든 공간만): 지난번 답을 기억해 두었다가 질문 화면에 회색으로 표시
        if (target.isConfigured && target.diagnosed) {
            const kinds = (target.curtains || []).map(c => c.presetType);
            const comp = kinds.includes('blind') ? 'blind_only'
                : (kinds.includes('sheer') && kinds.includes('drape')) ? 'double'
                : kinds.includes('sheer') ? 'sheer_only' : (kinds.includes('drape') ? 'drape_only' : null);
            ed.prev = {
                floorTone: target.floorTone, wallTone: target.wallTone, lightLevel: target.lightLevel,
                lightBlock: target.lightBlock || null, privacy: target.privacy || null,
                wantMood: target.wantMood || null, colorStrength: target.colorStrength || null, colorAccent: target.colorAccent || null, sheerFeel: target.sheerFeel || null, blindWant: target.blindWant || null, comp, linkDir: target.linkDir || null
            };
        }
        return ed;
    }
    // ---- 152번: 공간별 진행 — 공간 하나를 처음부터 끝까지 묻고, 마치면 중심 화면 ----
    //  (못 잰 공간만 바닥·벽 카드) → 빛 가림 → 바깥 시선 → 구성 → 느낌 → 겉지 질감 → 속지 질감 → 블라인드 종류 → 원단 → 마무리 → 중심 화면
    //  다음 공간은 중심 화면에서 공간 칸을 누르거나 아래 버튼으로 (하다 만 공간 → 누른 공간 → 목록 첫 공간)
    const COMP_KINDS = { double: ['sheer', 'drape'], sheer_only: ['sheer'], drape_only: ['drape'], blind_only: ['blind'] };
    function todoRooms() { return state.roomsCart.filter(r => !r.isConfigured); }
    function askedRoom(r) { return !!(r && r.lightBlock && r.privacy); }
    function planHas(r, kind) { return !!(r && r.planComp && COMP_KINDS[r.planComp] && COMP_KINDS[r.planComp].includes(kind)); }
    // 138번: 앱이 구성을 권하지 않음 — 손님이 공간마다 구성 사진 화면에서 직접 고름(자동 채우기 없앰)
    // 집에 들어가는 것: 상담을 마친 공간은 고른 품목, 아직인 공간은 정한 구성으로
    function houseHas(kind) {
        return state.roomsCart.some(r => r.isConfigured ? (r.curtains || []).some(c => c.presetType === kind) : planHas(r, kind));
    }
    // 이 칸에서 고를 수 있는 포인트 기법 (120번): 포인트 공간(무게감 제외)의 겉지·블라인드만
    function pointTechsFor(item) {
        const ed = state.editingRoom;
        if (!ed || !item || (item.presetType !== 'drape' && item.presetType !== 'blind') || !roomHasLab(ed)) return [];
        if (ed.colorFirst && ed.colorFirst.kind === item.presetType) return [];      // 228번: 색으로 고른 겹은 포인트 방식을 다시 묻지 않음
        const eff = cz.roomWithTaste(Object.assign({}, ed, { pointTech: null }));
        if (!eff || eff.colorStrength !== 'point' || eff.colorAccent !== 'point') return [];
        return (typeof pointTechOptions === 'function') ? pointTechOptions(ed.measuredColor, item.presetType === 'blind' ? '블라인드' : '겉지', ed) : [];      // 222번: 공간(창 방향)
    }
    function canPointRoom(r) { return planHas(r, 'drape') || planHas(r, 'blind') || (r.curtains || []).some(c => c.presetType === 'drape' || c.presetType === 'blind'); }
    // 다음에 할 일 { kind: 'ask' | 'comp' | 'houseComp' | 'pres' | 'tex' | 'sheer' | 'blind' | 'fabric', room } — 없으면 null(모두 마침)
    function flowPeek() {
        const todo = todoRooms();
        if (!todo.length) return null;
        // 152번: 공간 하나를 먼저 정함 — 하다 만 공간 → 중심 화면에서 누른 공간 → 목록 첫 공간
        const begun = x => !!(x.lightBlock || x.privacy || x.compOk || x.ownTaste);
        const r = todo.find(x => x.altBuilding) || todo.find(x => x.id === state.buildFlowId && x.id === state.pickedSpaceId) || todo.find(begun) || todo.find(x => x.id === state.pickedSpaceId) || todo[0];      // 167번: 만들던 둘째 줄 먼저 · 267번: 방금 지은 공간은 끝까지 먼저(결정 #419 한 공간씩 — 공간 목록에서 다른 공간을 누르면 그 공간부터) · 178번: 누른 공간은 손님이 직접 누른 것만(새로 만든 공간 아님)
        if (!askedRoom(r)) return { kind: 'ask', room: r };
        if (!r.compOk || !r.planComp) return { kind: 'comp', room: r };      // 138번: 공간마다 구성 사진 화면
        // 123번: 커튼 느낌 · 속지 질감 · 겉지 질감(162번 순서) · 블라인드 종류는 공간마다, 그 공간 원단 고르기 바로 앞에서 (빈 화면으로 새로) · 274번: 블라인드 종류만 구성 바로 다음(아래 줄)
        if (planHas(r, 'blind') && !r.blindWant) return { kind: 'blind', room: r };      // 274번: 블라인드 종류를 느낌보다 먼저 — 앱이 빛 가림 · 바깥 시선 답으로 하나를 권함(결정 #424)
        if ((planHas(r, 'drape') || (planHas(r, 'blind') && ((r.blindWant !== 'wood' && r.blindWant !== 'alu') || hasBlindKindInPool(r.blindWant)))) && !(r.ownTaste && r.ownPres)) return { kind: 'pres', room: r };      // 197번: 속지만 공간은 느낌을 묻지 않음(속지 추천은 느낌 답을 안 씀) · 274번: 우드 · 알루미늄 블라인드만인 공간도 묻지 않음(결정 #424) · 304번: 우드 · 알루미늄도 그 종류 원단이 목록에 있으면 느낌을 물음(결정 #499 — 원단이 없으면 실물 샘플이라 묻지 않음)
        if (planHas(r, 'sheer') && !r.sheerFeel) return { kind: 'sheer', room: r };      // 162번: 속지 결 먼저 (원단도 속지 → 겉지 순)
        if (planHas(r, 'drape') && !(r.ownTaste && r.ownTex) && !(r.colorFirst && r.colorFirst.kind === 'drape')) return { kind: 'tex', room: r };      // 228번: 색으로 고른 겉지는 결을 묻지 않음(원단이 이미 정해짐)
        if (planHas(r, 'blind') && !r.blindWant) return { kind: 'blind', room: r };
        return { kind: 'fabric', room: r };
    }
    // 화면을 옮기며 공간도 바꿈: 뒤로 가기 목록에는 옮기기 전 공간을 적어 둠
    function flowGo(step, ed, roomId, prep) {
        if (state.step !== step || state.editingRoom !== ed) stepHistory.push({ step: state.step, idx: state.currentItemIndex, room: state.editingRoom, roomId: state.editingRoomId });
        state.editingRoom = ed || null;
        state.editingRoomId = ed ? roomId : null;
        state.tasteFor = null;
        if (prep) prep();
        goToStep(step, false, true);
    }
    function flowNext() {
        const nx = flowPeek();
        if (!nx) { flowGo("1-Space", null); return; }
        if (nx.kind === 'ask') {
            const ed = loadEditing(nx.room);
            ed.flow = true;
            ed.askCards = !(roomPart(nx.room, 'wall') && roomPart(nx.room, 'floor'));      // 색을 못 잰 공간만 바닥·벽 카드
            flowGo(ed.askCards ? "2-Base-Floor" : "2-Base-Block", ed, nx.room.id);
            return;
        }
        if (nx.kind === 'comp') { openCompFor(nx.room); return; }
        if (nx.kind === 'fabric') { startFabric(nx.room); return; }
        if (nx.room) {      // 123번: 그 공간의 취향 화면 (느낌 · 속지 결 · 겉지 결 · 블라인드 종류 — 162번 순서)
            const ed = loadEditing(nx.room);
            ed.flow = true;
            const ROOM_STEP = { pres: "0.5-House-Taste", tex: "0.6-House-Tex", sheer: "2-Base-SheerFeel", blind: "2-Base-BlindKind" };
            flowGo(ROOM_STEP[nx.kind], ed, nx.room.id, () => { if (nx.kind === 'pres' || nx.kind === 'tex') state.tasteFor = 'room'; });
            return;
        }
    }
    // 한 공간 구성 사진 화면 (138번: 공간마다 차례로)
    function openCompFor(room) {
        const ed = loadEditing(room);
        ed.flow = true;
        if (room.planComp && room.planPicked) ed.prev = Object.assign({}, ed.prev, { comp: room.planComp });
        flowGo("3-Config-Style", ed, room.id);
    }
    // ⑤ 원단: 정한 구성으로 품목을 만들고 "골랐습니다" 화면부터
    function startFabric(room) {
        const ed = loadEditing(room);
        ed.flow = true;
        setCompItems(ed, room.planComp || 'double');
        if (room.altBuilding) { ed.sizeKnown = false; ed.altPins = linePins(room.altLine); }      // 167번: 둘째 줄은 크기 화면(첫 줄 크기가 들어 있음)을 꼭 지남 · 같은 겹이면 첫 줄 원단을 첫 장에
        if (room.colorFirst && room.colorFirst.fabricId) ed.altPins = Object.assign({}, ed.altPins, { [room.colorFirst.kind]: { fabricId: room.colorFirst.fabricId, colorName: room.colorFirst.colorName || '' } });      // 228번: 색으로 고른 원단을 그 겹 첫 장에
        const hs = houseTasteNow().sheer;      // 123번: 공간 답이 먼저, 없으면 예전 집 답
        ed.sheerFeel = planHas(room, 'sheer') ? (room.sheerFeel || { smooth: 'smooth', texture: 'textured', thick: 'cozy', linen: 'linen', unknown: 'any' }[hs] || null) : null;      // 191번: 린넨
        flowGo("3.5-Bridge", ed, room.id, () => { state.pendingItemQueue = ed.items; state.currentItemIndex = 0; });
    }
    // ② 질문 답(과 카드로 고친 벽·바닥)을 공간에 담아 둠 — 아직 상담 전 공간 그대로
    function saveDraft(ed) {
        const t = state.roomsCart.find(r => r.id === state.editingRoomId);
        if (!t || !ed) return;
        ['lightBlock', 'privacy', 'floorTone', 'wallTone', 'colorSrc'].forEach(k => { t[k] = ed[k] || null; });
        t.cardParts = ed.cardParts || null;
        t.measuredColor = ed.measuredColor || null;
    }
    // 이 공간만 다르게(취향)를 공간에 바로 담음
    function saveOwnTaste(ed) {
        const t = ed && ed.flow && state.roomsCart.find(r => r.id === state.editingRoomId);
        if (!t) return;
        t.ownTaste = !!ed.ownTaste; t.ownPres = ed.ownPres || null; t.ownTex = ed.ownTex || null;
    }
    // ---- 167번: 둘째 줄 후보 — 고른 줄 = 공간 본체 그대로, 다른 줄은 r.altLine 한 칸 (견적서·발주서·직원 견적란은 본체만 봄) ----
    //  r.lineNo: 본체가 몇째 줄인지(없으면 1) · r.altBuilding: 둘째 줄 만드는 중 · r.pickPending: 두 줄 다 만들고 아직 안 고름
    const LINE_KEYS = ['width', 'height', 'spaceWidth', 'spaceHeight', 'sizeMode', 'curtains', 'subtotal', 'planComp', 'planPicked', 'compOk', 'isConfigured', 'pointTech', 'pointOpen', 'colorFirst'];      // 228·395번
    const LINE_TASTE = ['ownTaste', 'ownPres', 'ownTex', 'sheerFeel', 'blindWant'];      // 168번: 줄의 취향(느낌·겉지 결·속지 결·블라인드 종류) — 줄마다. 빛·시선·창 방향은 공간 것
    function takeLine(r) {
        const o = {};
        LINE_KEYS.forEach(k => { o[k] = r[k] === undefined ? null : r[k]; });
        LINE_TASTE.forEach(k => { o[k] = r[k] === undefined ? null : r[k]; });      // 168번
        o.curtains = (r.curtains || []).map(c => Object.assign({}, c));
        o.lineNo = r.lineNo || 1;
        return o;
    }
    function putLine(r, o) {
        if (!o) return;
        LINE_KEYS.forEach(k => { r[k] = o[k] === undefined ? null : o[k]; });
        LINE_TASTE.forEach(k => { if (o[k] !== undefined) r[k] = o[k]; });      // 168번: 예전에 저장한 둘째 줄(이 칸이 없음)은 지금 값 그대로 = 첫 줄 값
        r.curtains = (o.curtains || []).map(c => Object.assign({}, c));
        r.curtains.forEach(c => { c.calc = calculateV1ItemPrice(c); });      // 저장본엔 금액 계산이 없으니 다시 셈
        r.subtotal = r.curtains.reduce((s, c) => s + ((c.calc && c.calc.curtainSubtotal) || 0), 0);
        r.isConfigured = !!(o.isConfigured && r.curtains.length);
        r.lineNo = o.lineNo || 1;
    }
    function swapLine(r) {
        if (!r || !r.altLine) return;
        const cur = takeLine(r);
        putLine(r, r.altLine);
        r.altLine = cur;
    }
    // 첫 줄에서 고른 원단(겹마다) — 둘째 줄 원단 화면 첫 장에
    function linePins(o) {
        const p = {};
        ((o && o.curtains) || []).forEach(c => { if (c.fabricId) p[c.presetType] = { fabricId: c.fabricId, colorName: c.colorName || '' }; });
        return p;
    }
    // [+ 다른 구성 더하기]: 첫 줄을 옆 칸으로, 본체를 구성 전으로 비우고 구성 화면부터 (빛·시선은 다시 안 묻고, 느낌·결·블라인드 종류는 다시 물음 — 168번)
    function addAltLine(roomId) {
        const r = state.roomsCart.find(x => x.id === roomId);
        if (!r || !r.isConfigured || r.altLine || r.altBuilding) return;
        r.altLine = takeLine(r);
        r.lineNo = 2;
        r.curtains = []; r.subtotal = 0; r.isConfigured = false;
        r.compOk = false; r.planComp = null; r.planPicked = false; r.pointTech = null; r.pointOpen = null; r.colorFirst = null;      // 228·395번
        r.ownTaste = false; r.ownPres = null; r.ownTex = null; r.sheerFeel = null; r.blindWant = null;      // 168번: 비우면 길잡이가 구성 → 느낌 → 결 → 원단 순서로 다시 물음
        r.altBuilding = true; r.pickPending = true;
        state.activeSpaceId = r.id;
        syncToV1MasterRooms();
        flowNext();
    }
    // 166번: 공간 칸 답 한 줄의 낱말을 누름 → 그 질문 한 장만 열고, 답하면 공간 화면으로 (원단은 그대로)
    //  key: 'lightBlock' 빛 가림 · 'privacy' 시선 · 'pres' 느낌 · 'sheer' 속지 질감 · 'tex' 겉지 질감
    function fixAnswer(roomId, key) {
        const STEP = { lightBlock: "2-Base-Block", privacy: "2-Base-Privacy", pres: "0.5-House-Taste", sheer: "2-Base-SheerFeel", tex: "0.6-House-Tex" };
        const r = state.roomsCart.find(x => x.id === roomId);
        if (!r || !STEP[key]) return;
        const ed = loadEditing(r);
        ed.flow = true;      // 공간 이름 붙은 질문 제목·그 공간 답 표시를 그대로 씀
        ed.fixOne = key;
        ed.prev = Object.assign({}, ed.prev, { lightBlock: r.lightBlock || null, privacy: r.privacy || null });      // 지금 답을 회색으로
        flowGo(STEP[key], ed, r.id, () => { if (key === 'pres' || key === 'tex') state.tasteFor = 'room'; });
    }
    // 166번: 고친 답 하나만 공간에 적고 공간 화면으로
    function fixDone(key, val) {
        const t = state.roomsCart.find(r => r.id === state.editingRoomId);
        if (t) {
            if (key === 'pres' || key === 'tex') {
                t.ownTaste = true;
                t[key === 'pres' ? 'ownPres' : 'ownTex'] = val;
                if (key === 'pres' && val !== 'point') t.pointOpen = null;      // 395번: 비포인트 전환 시 열림 기준 정리
            } else {
                t[key === 'sheer' ? 'sheerFeel' : key] = val;
            }
            if (t.isConfigured) syncToV1MasterRooms();
        }
        state.editingRoom = null;
        state.tasteFor = null;
        backToSpace();
    }
    // 뒤로 가기 목록에서 그 화면까지 걷어 내고 돌아감 (그때의 공간으로)
    function backTo(step) {
        while (stepHistory.length && stepHistory[stepHistory.length - 1].step !== step) stepHistory.pop();
        const e = stepHistory.pop();
        if (e && 'room' in e) { state.editingRoom = e.room; state.editingRoomId = e.roomId; }
        state.tasteFor = null;
        goToStep(step, false);
    }
    // 구성 → 품목 (예전 chooseWindowComposition에서 꺼냄)
    function setCompItems(ed, type) {
        const rName = ed.name;
        const one = (k, w) => ({ label: `${rName} ${w}`, presetType: k, fabricId: null, floorGap: 0 });
        if (type === 'double') { ed.items = [one('sheer', '속커튼'), one('drape', '겉커튼')]; ed.blindWant = null; }
        else if (type === 'sheer_only') { ed.items = [one('sheer', '속커튼')]; ed.blindWant = null; }
        else if (type === 'drape_only') { ed.items = [one('drape', '겉커튼')]; ed.sheerFeel = null; ed.blindWant = null; }
        else if (type === 'blind_only') { ed.items = [one('blind', '블라인드')]; ed.sheerFeel = null; }
    }
    // 고른 블라인드 종류가 지금 단가표 목록에 있는지 확인 (우드·알루미늄처럼 아직 목록에 없으면 실물 샘플 안내로, 38-2)
    function hasBlindKindInPool(want) {
        if (!want || want === 'any') return true;
        return getLiveCategoryPool('블라인드').some(f => typeof blindKind === 'function' && blindKind(f) === want);
    }
    // 274번: 블라인드 종류를 앱이 하나 권함(결정 #424) — 빛 가림 · 바깥 시선 답과 지금 손님 원단 목록으로. 목록에 없는 종류는 권하지 않음. 우드 · 알루미늄은 권하지 않음(손님이 고르면 그대로)
    function blindAdvice(ed) {
        if (!ed || !ed.lightBlock) return null;
        const full = k => getLiveCategoryPool('블라인드').some(f => blindKind(f) === k && typeof blindLight === 'function' && blindLight(f) === 'full');
        if (ed.lightBlock === 'dark' && full('roll')) return { kind: 'roll', why: '줄 사이 틈이 없어 빛을 가장 많이 막습니다.' };
        if (ed.lightBlock === 'dark' && full('combi')) return { kind: 'combi', why: '암막 원단이라 겹치면 빛을 거의 막습니다.' };
        if (!hasBlindKindInPool('combi')) return hasBlindKindInPool('roll') ? { kind: 'roll', why: '한 장으로 내려와 창이 깔끔해 보입니다.' } : null;
        if (ed.privacy === 'high') return { kind: 'combi', why: '겹치면 안이 가려지고, 엇갈리면 빛이 듭니다.' };
        return { kind: 'combi', why: '엇갈리면 빛이 들고, 겹치면 가려집니다.' };
    }
    // 색 잇기를 물을 수 있는 공간: 벽·바닥을 둘 다 잰 색이 있음(카드로만 고른 공간은 아님). 블라인드도 물음 (92번: 블라인드 색값 다 들어 있음)
    // 벽·바닥 모두 잰 색값(밝기·붉은기·노란기)이 있는지 (92번)
    function roomHasLab(ed) {
        const mc = ed && ed.measuredColor, ok = c => !!c && typeof c.L === 'number' && typeof c.a === 'number' && typeof c.b === 'number';
        return !!(mc && ok(mc.wall) && ok(mc.floor));
    }
    const LINK_WORD = { wall: '벽과 톤을 맞춰 넓어 보이는 색', bridge: '벽과 바닥의 중간 톤', floor: '바닥 톤을 따르는 색', fur0: '아끼시는 가구와 톤을 맞춘 색', fur1: '아끼시는 가구와 톤을 맞춘 색', fur2: '아끼시는 가구와 톤을 맞춘 색' }; // 41번 · 98번(가구)
    const LINK_WHY = { wall: '커튼이 벽에 자연스럽게 어우러져 공간이 넓어 보입니다.', bridge: '벽과 바닥을 조화롭게 감싸 주어 공간이 차분하게 하나로 보입니다.', floor: '바닥과 같은 계열의 색이라 따뜻하고 안정감 있습니다.' }; // 41번 · 83번
    // 글 질문 화면 ("제안합니다" 화면과 같은 분위기): 큰 질문 + 글자 선택지. 사진이 필요 없는 질문에 사용
    // 화면 규칙표 (73번): 선택지는 이름만(설명은 사장님이 말로), "잘 모르겠어요"·"지금은 못 재요" 같은 조용한 보조 행동(quiet)은 아래 작게. 공간 이름은 왼쪽 위 뒤로 가기에
    // 152번: 공간이 둘 이상인 상담 흐름에서 질문 첫머리 공간 이름 — "안방은" / "거실은"(받침으로 은·는). 아니면 빈 글
    function roomTopic(ed) {
        const nm = String((ed && ed.name) || '');
        if (!(ed && ed.flow && state.roomsCart.length > 1 && nm)) return '';
        const code = nm.charCodeAt(nm.length - 1) - 0xAC00;
        return nm + (code >= 0 && code < 11172 && code % 28 ? '은' : '는');
    }
    // 306번: 질문 고르기 글자 아래 작은 색 네모(보기만, 셋까지) — 포인트 방식 질문
    function askSwatch(hexes) { const h = (hexes || []).filter(Boolean).slice(0, 3); return h.length ? '<span class="ask-swatch" aria-hidden="true">' + h.map(x => `<i style="background:${x}"></i>`).join('') + '</span>' : ''; }
    function askStage(question, sub, opts, o) {
        o = o || {};
        let h = '<div class="ambient-stage ask-stage">' + progHtml();
        if (o.top) h += o.top;
        h += `<h2 class="q-title font-serif-kr">${question}</h2>`;
        if (sub) h += `<p class="q-sub">${sub}</p>`;
        if (o.extra) h += o.extra;
        const main = opts.filter(op => !op.quiet), quiet = opts.filter(op => op.quiet);
        h += `<div class="ask-opts${main.length > 4 ? ' is-many' : ''}">`;
        main.forEach(op => {
            h += `<button type="button" class="ask-opt${op.rec ? ' is-rec' : ''}${op.was ? ' was-picked' : ''}" onclick="window.concierge.tapAskOpt(this, function(){ ${op.on} })"><span class="ask-label font-serif-kr">${op.label}</span>${op.extra || ''}</button>`;
        });
        h += '</div>';
        if (quiet.length) h += '<div class="ask-quiet">' + quiet.map(op => `<button type="button" class="r-quiet${op.was ? ' was-picked' : ''}" onclick="window.concierge.tapAskOpt(this, function(){ ${op.on} })">${op.label}</button>`).join('') + '</div>';
        h += '</div>';
        return h;
    }
    // ---- 화면 규칙표 (73번): 진행 선 · 뒤로 가기 · 사진 화면 앞 안내 장면 ----
    // 진행 선: 화면 맨 위 가는 선(흙빛이 차오름). 공간 추가(종류 → 크기 → 색)와 공간 상담(질문들 → 원단 → 마무리)을 따로 셈
    const ADD_STEPS = ["1.5-Room-Type", "1.6-Add-Size", "1.7-Add-Same", "1.8-Add-Dir"];
    // 152번: 공간별 진행 — 진행 선 = (마친 공간 + 이 공간에서 간 만큼) ÷ 공간 수. 숫자는 한 공간 안에서 간 만큼(0~1)
    const FLOW_PHASE = { "2-Base-Floor": 0.05, "2-Base-Wall": 0.1, "2-Base-Block": 0.15, "2-Base-Privacy": 0.25, "3-Config-Style": 0.35, "3.2-Color-Pick": 0.38, "3.3-Color-Comps": 0.41,      // 228번: 색으로 고르기 두 장면
        "0.5-House-Taste": 0.45, "2-Base-SheerFeel": 0.5, "0.6-House-Tex": 0.55, "2-Base-BlindKind": 0.6, "3.5-Bridge": 0.65, "4-Fabric-Queue": 0.75, "6-Finish": 0.9 };
    function flowProg() {
        const ed = state.editingRoom, ph = FLOW_PHASE[state.step];
        if (ph == null || (ed && !ed.flow)) return null;
        const list = state.roomsCart, n = Math.max(1, list.length);
        return (list.filter(r => r.isConfigured).length + ph) / n;
    }
    function progHtml() {
        if (state.editingRoom && state.editingRoom.fixOne) return '';      // 166번: 답 하나 고치기는 진행이 아님
        const fp = flowProg();
        if (fp != null) return `<div class="r-prog"><i style="width:${Math.round(fp * 100)}%"></i></div>`;
        let steps = ADD_STEPS, at = steps.indexOf(state.step);
        if (at < 0) { steps = diagnosisSteps().concat(["3.5-Bridge", "4-Fabric-Queue", "6-Finish"]); at = steps.indexOf(state.step); }
        if (at < 0) return '';
        return `<div class="r-prog"><i style="width:${Math.round((at + 1) / steps.length * 100)}%"></i></div>`;
    }
    // 뒤로 가기는 늘 왼쪽 위 한 곳: 공간 안에서는 "← 공간 이름"(위치 표시 겸함), 사진 화면은 종이색 작은 네모 "←"
    const PHOTO_STEPS = ["0.6-House-Tex", "2-Base-Floor", "2-Base-Wall", "3-Config-Style", "2-Base-SheerFeel", "2-Base-BlindKind", "4-Fabric-Queue"];      // 117번: 결·구성·속지 결도 사진 화면
    const NO_ROOM_STEPS = ["0-Start", "0-Welcome", "0.5-House-Taste", "0.6-House-Tex", "1-Space", "1.5-Room-Type", "7-Final-Dossier"];
    function syncBack(photo) {
        const btn = document.getElementById("v2FloatingPrevBtn");
        if (!btn) return;
        const nm = !NO_ROOM_STEPS.includes(state.step) && state.editingRoom && state.editingRoom.name;
        btn.textContent = `← ${nm ? nm + (state.step === "1-Space-Edit" ? ' · 수정하기' : '') : '이전'}`;      // 사진 화면도 같은 "← 공간 이름" (107번)
        btn.classList.toggle('is-tab', !!photo);
        btn.setAttribute('aria-label', '뒤로');
    }
    // 사진 화면 앞 안내 장면: 종이 화면에 질문 한 줄 → 흰빛이 차오름 → 사진이 흐릿하고 밝은 상태에서 또렷해짐 (로고 모션의 뜻만, 점은 안 씀)
    //  그 공간의 첫 사진 화면은 글자가 흰빛 속에서 살구빛을 거쳐 먹색으로 맺히고(약 3.4초), 그다음은 글자가 그냥 나타남(약 2.2초)
    //  누르지 않아도 넘어가고, 안내 중 아무 데나 누르면 바로 사진으로. 시간(밀리초)은 여기 한 곳에서 조절
    const PHOTO_INTRO = { firstText: 700, firstHold: 500, nextText: 250, nextHold: 350, veil: 450, focus: 450 };      // 140번(B-6): 첫 1.2초 · 다음 0.6초 · 맺힘 0.45초
    const PHOTO_INTRO_STEPS = ["0.6-House-Tex", "2-Base-Floor", "2-Base-Wall", "3-Config-Style", "2-Base-SheerFeel", "2-Base-BlindKind"];      // 원단 화면은 원단 고르는 한 화면(140번)이 이미 앞에 있음
    let introWant = false, introRoomKey = null, introTimers = [], photoQuestion = '';
    // 안내 장면(1~2초) 동안은 뒤로를 숨김 — 지나가는 장면이라 누를 일이 없음 (74번)
    function quietBack(on) { const btn = document.getElementById("v2FloatingPrevBtn"); if (btn) btn.classList.toggle('is-quiet', !!on); }
    function stopPhotoIntro() {
        introTimers.forEach(clearTimeout);
        introTimers = [];
        quietBack(false);
        ['photoIntro', 'photoVeil'].forEach(id => { const el = document.getElementById(id); if (el) el.remove(); });
    }
    function playPhotoIntro(question) {
        const stage = document.querySelector('#v2Viewport .bookmark-stage'), vp = document.getElementById('v2Viewport');
        if (!stage || !vp || !question) return;
        const key = state.editingRoomId != null ? state.editingRoomId : (state.editingRoom && state.editingRoom.name);
        const first = introRoomKey !== key;
        introRoomKey = key;
        let reduced = false;
        try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
        const T = PHOTO_INTRO, hold = first ? T.firstText + T.firstHold : T.nextText + T.nextHold;
        [['--pi-first', T.firstText], ['--pi-next', T.nextText], ['--pi-veil', T.veil], ['--pi-focus', T.focus]].forEach(([k, ms]) => vp.style.setProperty(k, ms + 'ms'));
        const box = document.createElement('div');
        box.id = 'photoIntro';
        box.className = 'photo-intro' + (first && !reduced ? ' is-first' : '') + (reduced ? ' is-reduced' : '');
        box.innerHTML = progHtml() + `<h2 class="q-title font-serif-kr"><span class="photo-intro-q">${question}</span></h2>`;
        stage.classList.add(reduced ? 'is-hidden' : 'is-soft');
        vp.appendChild(box);
        quietBack(true);
        let done = false;
        const settle = () => {      // 사진이 맺힘 (움직임 줄이기: 서서히 나타나기만)
            stage.classList.add('is-focusing');
            void stage.offsetWidth;      // 바뀌기 전 모습을 한 번 그려 둬야 서서히 바뀜
            stage.classList.remove('is-soft', 'is-hidden');
            const v = document.getElementById('photoVeil');
            if (v) v.classList.remove('on');
            introTimers.push(setTimeout(() => { stage.classList.remove('is-focusing'); const v = document.getElementById('photoVeil'); if (v) v.remove(); }, T.focus + 50));
        };
        const reveal = (now) => {
            if (done) return;
            done = true;
            introTimers.forEach(clearTimeout);
            introTimers = [];
            if (now) box.remove();
            else { box.classList.add('out'); setTimeout(() => box.remove(), T.focus); }      // 글자는 서서히 사라지고 그 아래로 사진이 겹쳐 나타남
            quietBack(false);
            syncBack(true);
            if (now) { stage.classList.remove('is-soft', 'is-hidden'); const v = document.getElementById('photoVeil'); if (v) v.remove(); return; }
            settle();
        };
        box.onclick = () => reveal(true);
        // 140번: 사진이 다 풀린(decode) 뒤에 맺히게 — 덜 받은 사진이 맺히는 도중 튀어나오면 끊겨 보임 (늦어도 0.8초 더 기다리면 넘어감)
        const imgs = Array.from(stage.querySelectorAll('img')).filter(im => im.getAttribute('src'));
        const ready = Promise.all(imgs.map(im => (im.decode ? im.decode() : Promise.resolve()).catch(() => {})));
        const wait = ms => new Promise(r => introTimers.push(setTimeout(r, ms)));
        Promise.all([wait(hold), Promise.race([ready, wait(hold + 800)])]).then(() => reveal(false));
    }
    // 고른 원단으로 칸을 채우는 스타일: 톤 색 위에 사진(있으면)을 덮음. 첫 화면 공간 칸·제안서 원단 칸이 함께 씀
    function fabricFillStyle(fabricId, colorName) {
        if (typeof sampleBlindFabric === 'function' && sampleBlindFabric(fabricId)) return `background: ${HATCH};`;      // 211번: 실물 견본(아직 안 고른 원단)은 톤 색 대신 "아직 모름" 빗금
        const color = cz.colorFillOf(fabricId, colorName);      // 잰 색(색상코드)이 있으면 그 색, 없으면 톤 색
        const urls = (typeof fabricPhotoUrls === 'function') ? fabricPhotoUrls(fabricId, colorName) : [];
        const imgs = urls.map(u => `url('${u}')`).join(', ');
        return `background-color: ${color};${imgs ? ` background-image: ${imgs};` : ''} background-size: cover; background-position: center;`;
    }
    // ---- 중심 화면(1-Space): 처음부터 끝까지 쓰는 화면. 빈 띠·빈 칸으로 시작해 상담할수록 채워짐 ----
    // 벽·바닥 색 조각: 잰 색이 있으면 그 색, 카드로 골랐으면 카드의 대표 색. 아직 모르면 빗금
    const FLOOR_SW = { warm: '#bfa384', cool: '#d3d6d8', neutral: '#ada398', deep: '#4f3a2d' };
    const WALL_SW = { warm: '#f3ece2', cool: '#e6ebf0', neutral: '#e0d9d0', deep: '#6b4a3a' };
    const HATCH = 'repeating-linear-gradient(135deg, var(--paper-sheet) 0 6px, #efe7da 6px 12px)';      // 232번: 밝은 줄 = 손님 화면 종이(디자인 토큰)
    const COMP_NAMES = { double: '이중 커튼', sheer_only: '속커튼만', drape_only: '겉커튼만', blind_only: '블라인드' };
    // 공간의 벽(part='wall') · 바닥(part='floor') 색: { hex, name, src: 'measured' | 'card' } 또는 null(아직 모름)
    // 잰 색의 이름: 자세한 이름(room-color.js colorName, 예: 라이트 베이지 · 내추럴 오크). 카드로 고른 색만 카드 이름(크림·아이보리 등)
    function measuredName(part, c) {
        const nm = c && window.RoomColor && window.RoomColor.colorName && window.RoomColor.colorName(part, c);
        return nm ? nm.name : ((part === 'wall' ? WALL_NAMES : FLOOR_NAMES)[c && c.tone] || '');
    }
    // 잰 색 옆 색상 코드 (방마다 실제로 다른 색임을 보여 줌). 카드로 고른 색은 잰 값이 아니라 안 띄움
    function hexCode(p) {
        return p && p.src === 'measured' && /^#[0-9a-f]{6}$/i.test(p.hex || '') ? `<span class="hex-code">${p.hex.toUpperCase()}</span>` : '';
    }
    function roomPart(r, part) {
        const names = part === 'wall' ? WALL_NAMES : FLOOR_NAMES, sw = part === 'wall' ? WALL_SW : FLOOR_SW;
        const tone = r[part + 'Tone'], mc = r.measuredColor && r.measuredColor[part];
        if (mc && mc.hex) return { hex: mc.hex, name: measuredName(part, mc) || names[tone] || '', src: 'measured' };
        if ((r.diagnosed || (r.cardParts && r.cardParts[part])) && names[tone]) return { hex: sw[tone], name: names[tone], src: 'card' };
        return null;
    }
    // 크기: 공간에 적어 둔 값(공간 추가 때) → 없으면 첫 커튼의 크기
    function roomSize(r) {
        const c = (r.curtains || [])[0] || {};
        const w = Number(r.width || c.width) || 0, h = Number(r.height || c.height) || 0;
        return w && h ? { w, h } : null;
    }
    // 216번: 이 공간의 블라인드 나눔 — 블라인드 품목이 있으면 그 품목 것, 없으면 공간 것(크기 화면에서 넣은 것). 복사본
    function roomPanesNow(r) {
        const b = (r.curtains || []).find(c => c.presetType === 'blind');
        const src = (b && Array.isArray(b.panes) && b.panes.length) ? b.panes : r.panes;
        return Array.isArray(src) && src.length ? JSON.parse(JSON.stringify(src)) : null;
    }
    // 216번: 키패드 칸이 장 줄이면 { key, i } — 'pw-0' = 1번 줄 가로, 'ph-1' = 2번 줄 세로
    function paneTarget(t) { const m = /^p([wh])-(\d+)$/.exec(String(t || '')); return m ? { key: m[1], i: Number(m[2]) } : null; }

    function roomComp(r) {
        const k = (r.curtains || []).map(c => c.presetType);
        return k.includes('blind') ? 'blind_only' : (k.includes('sheer') && k.includes('drape')) ? 'double' : k.includes('sheer') ? 'sheer_only' : (k.includes('drape') ? 'drape_only' : null);
    }
    const kindOf = c => c.presetType === 'blind' ? '블라인드' : (c.presetType === 'sheer' ? '속커튼' : (c.presetType === 'drape' ? '겉커튼' : '커튼'));
    // 이 집의 기본 색: 첫 공간에서 잰 벽·바닥 색 (state.house). 없으면 벽·바닥을 둘 다 잰 첫 공간에서 가져옴 (예전 상담·직원 화면에서 잰 공간)
    function houseColor() {
        if (state.house && (state.house.wall || state.house.floor)) {
            // 첫 공간의 비율을 직원 화면 막대로 바꿨으면 그 값을 씀
            const hr = state.house.roomId != null && state.roomsCart.find(x => x.id === state.house.roomId);
            const k = hr && hr.measuredColor && hr.measuredColor.bridgeK;
            return typeof k === 'number' ? Object.assign({}, state.house, { bridgeK: k }) : state.house;
        }
        const r = state.roomsCart.find(x => x.measuredColor && x.measuredColor.wall && x.measuredColor.floor);
        return r ? houseOf(r.measuredColor, null) : null;
    }
    // 집 기본 색으로 둘 모양: 벽·바닥 + 이어주는 색 비율(bridgeK, 30번 — "같아요"면 이어받음)
    function houseOf(mc, roomId) {
        const h = { wall: mc.wall || null, floor: mc.floor || null };
        if (mc.sash) h.sash = mc.sash;
        if (roomId != null) h.roomId = roomId;
        if (typeof mc.bridgeK === 'number') h.bridgeK = mc.bridgeK;
        return h;
    }
    // 공간 번호: 같은 순간에 두 공간이 생겨도 겹치지 않게
    let lastRoomId = 0;
    function newRoomId() { lastRoomId = Math.max(Date.now(), lastRoomId + 1); return lastRoomId; }
    // 잰 색(measuredColor)을 공간에 넣고 바닥·벽 톤도 맞춤 (원단 추천은 톤 값을 읽음)
    function setRoomColor(room, mc) {
        room.measuredColor = mc && (mc.wall || mc.floor || mc.sash || hasFurniture(mc)) ? mc : null;
        if (mc && mc.wall) room.wallTone = mc.wall.tone;
        if (mc && mc.floor) room.floorTone = mc.floor.tone;
    }
    // 가구 색 (37번): measuredColor.furniture = [{ n: '소파', L, a, b, hex }]. 벽·바닥과 달리 공간마다 달라 "같아요"로 이어받지 않음
    function hasFurniture(mc) { return !!(mc && mc.furniture && mc.furniture.length); }
    function furCount(r) { return (r && r.measuredColor && Array.isArray(r.measuredColor.furniture)) ? r.measuredColor.furniture.length : 0; }
    function furLabelOf(n) { return (window.RoomColor && RoomColor.furLabel) ? RoomColor.furLabel(n) : (n || '가구'); }      // 예전 이름(수납장·식탁)도 새 이름으로 (66번)
    // k: 이어주는 색 비율(벽 쪽 무게). 없으면 기본. furniture: 그 공간의 가구 색 · sash: 창틀 색 (있으면 그대로 붙임)
    function withBridge(wall, floor, k, furniture, sash) {
        const mc = { wall: wall || null, floor: floor || null, at: Date.now() };
        if (typeof k === 'number') mc.bridgeK = k;
        mc.bridge = null;
        if (mc.wall && mc.floor && window.RoomColor && window.RoomColor.bridgeOf) mc.bridge = window.RoomColor.bridgeOf(mc.wall, mc.floor, mc.bridgeK);
        if (furniture && furniture.length) mc.furniture = furniture;
        if (sash) mc.sash = sash;
        return mc;
    }
    // 색 재기 화면(고객 화면 모양, room-color.js)을 띄움
    // bridgeK: 바닥·벽을 둘 다 잴 때 나오는 이어주는 색 막대의 처음 값 (30번, 없으면 기본)
    // dirPick: 결과 아래에 창 방향 버튼 (공간 추가 때만, 35번)
    function openMeasure(name, parts, doneLabel, doneNote, onDone, onSkip, bridgeK, dirPick, onCancel) {      // 343번: onCancel = ← 로 닫은 뒤(없으면 그 자리에 그대로)
        if (!window.RoomColor || !window.RoomColor.openCustomer) { if (onSkip) onSkip(); return; }
        hideKeypadDirectly();
        window.RoomColor.openCustomer({ name, parts, doneLabel, doneNote, onDone, onSkip, onCancel: onCancel || function() {}, bridgeK, dirPick: !!dirPick });
    }
    // ---- 창 방향 버튼 (35번): 동·서·남·북 최대 2개, 하나를 누르면 반대쪽은 흐려져 못 누름, 다시 누르면 꺼짐 ----
    //  공간 추가의 색 단계(색 재기 결과 아래 · "같나요?" · 못 재면 따로 한 화면)와 수정하기에 같은 모양. 값은 state.editingRoom.windowDir
    function dirPickerHtml(noTitle) {
        const ed = state.editingRoom || {}, cur = windowDirOf(ed.windowDir), txt = windowDirText(cur);
        let h = '<div class="dir-pick">' + (noTitle ? '' : '<span class="dir-pick-k font-serif-kr">빛은 어느 쪽에서 들어오나요?</span>') + '<div class="dir-btns">';
        ['E', 'W', 'S', 'N'].forEach(d => {
            const on = cur.includes(d), off = !on && (cur.includes(WINDOW_DIR_OPP[d]) || cur.length >= 2);
            h += `<button type="button" class="dir-btn font-serif-kr${on ? ' on' : ''}"${off ? ' disabled' : ''} aria-pressed="${on}" onclick="event.stopPropagation(); window.concierge.toggleDir('${d}')">${WINDOW_DIR_WORD[d]}</button>`;
        });
        h += '</div>';
        // 고른 방향은 흙빛 밑줄로 바로 보이므로 "남향" 확인 글은 뺌 (73번). "잘 모르겠어요"는 조용한 보조 행동
        h += `<button type="button" class="r-quiet dir-none${ed.dirUnknown && !cur.length ? ' on' : ''}" onclick="event.stopPropagation(); window.concierge.toggleDir('')">잘 모르겠어요</button></div>`;
        return h;
    }
    // 중심 화면 그리기(왼쪽 기둥·공간 칸·한 톤 바꾸기·알림·수정하기 화면)는 space.js로 옮김 (130-4④). 여기서는 cz.이름(…)으로 부름(전달만 하던 함수는 정리 때 걷음, AI 할 일 #274)
    const NUDGE_STEPS = [-100, -10, -1, 1, 10, 100];
    function msrBoxHtml(target, label, val) {
        return `<div id="measureBox_${target}" class="measure-box msr-box" onclick="window.concierge.openKeypad('${target}')">` +
            `<span class="msr-label font-serif-kr">${label}</span>` +
            `<div class="msr-num font-serif-kr"><span id="displayVal_${target}">${val}</span><small> cm</small></div>` +
            nudgeRowHtml(target, NUDGE_STEPS) + '</div>';
    }
    // 치수 100 단위 증감 꺽쇠 버튼 (위 +100, 아래 −100, 42번) — 73번부터는 숫자 줄(±100)로 합쳐 안 씀
    function stepperHtml(target, label) {
        return '<div class="msr-stepper">' +
            `<button type="button" class="msr-step-btn up" aria-label="${label} 100cm 올리기" onclick="event.stopPropagation(); window.concierge.nudge('${target}', 100)"><svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg></button>` +
            `<button type="button" class="msr-step-btn down" aria-label="${label} 100cm 줄이기" onclick="event.stopPropagation(); window.concierge.nudge('${target}', -100)"><svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg></button>` +
            '</div>';
    }
    // 치수 미세 조절 버튼 (숫자를 누르면 키패드, 버튼은 조금씩 더하고 빼기)
    // 216번: 블라인드 여러 장 — 크기 칸 아래. 나누기 전엔 조용한 글 버튼 하나, 나누면 그림 막대 + 줄(번호 · 가로 · (세로) · 몇 장 · 빼기).
    //   손잡이는 여기서 안 넣음 — 공간 화면에서 크기를 눌러 좌 ↔ 우 (기본 우). 커튼이면 나눔은 안 씀
    function paneBlockHtml(ed) {
        const rows = Array.isArray(ed.panes) ? ed.panes : null;
        if (!Pricing.paneSplit(rows)) return '<button type="button" class="r-quiet pane-split" onclick="window.concierge.splitPanes()">여러 장으로 나누기</button>';
        const sameH = rows.every(p => p.h == null);
        let h = `<div class="pane-block"><div class="pane-bar-wrap">${paneBarHtml({ width: ed.width, height: ed.height, panes: rows })}</div>`;
        rows.forEach((p, i) => {
            h += `<div class="pane-row"><span class="pane-no">${i + 1}</span>`
                + paneBoxHtml(`pw-${i}`, '가로', p.w == null ? ed.width : p.w)
                + (sameH ? '' : paneBoxHtml(`ph-${i}`, '높이', p.h == null ? ed.height : p.h))      // 303번: 결정 #413
                + `<span class="pane-qty"><button type="button" aria-label="${i + 1}번 줄 한 장 빼기" onclick="window.concierge.paneQty(${i}, -1)">−</button><b class="font-serif-kr">${p.qty || 1}장</b><button type="button" aria-label="${i + 1}번 줄 한 장 더하기" onclick="window.concierge.paneQty(${i}, 1)">+</button></span>`
                + `<button type="button" class="r-quiet pane-del" onclick="window.concierge.removePane(${i})">빼기</button></div>`;
        });
        h += `<div class="pane-acts"><button type="button" class="r-quiet" onclick="window.concierge.addPane()">+ 줄 추가</button>`
            + `<button type="button" class="r-quiet" onclick="window.concierge.setPaneSameH(${!sameH})">${sameH ? '높이 따로' : '높이 같게'}</button></div></div>`;
        return h;
    }
    // 245번: 폰에서 잰 크기(리담 서버 실측, app.js window.redamVisit) — 1.5 공간 종류 위 칩. 칩이나 같은 이름의 공간 단추를 누르면 1.6 크기에 미리 채움
    //  실측 한 공간 = { 이름, 종류, 창: [{ w, h, side: '좌'|'우'|'' }], 전체: { w, h } | null } (cm). 앱 크기는 cm 정수라 소수는 버림(창틀 안 블라인드가 커지지 않게)
    const ROOM_KINDS = ['거실', '안방', '작은방', '아이방', '서재', '주방', '알파룸', '드레스룸', '베란다'];      // 1.5 단추와 같은 말
    const cmInt = v => Math.max(0, Math.floor(Number(v) || 0));
    function phoneMeasures() { const v = window.redamVisit && window.redamVisit.now(); return (v && Array.isArray(v.measures)) ? v.measures : []; }
    function phoneWins(m) {      // 435번(결정 #716): 폰 실측 3판(mount · blinds · adjL · adjR)과 입체 방 자리(wall · x) 함께 보존
        const numOrNull = v => (v === '' || v == null || !Number.isFinite(Number(v))) ? null : Number(v);
        return (Array.isArray(m && m.창) ? m.창 : []).map(w => {
            const bs = Array.isArray(w && w.blinds) && w.blinds.length >= 2 ? w.blinds.map(b => ({ w: cmInt(b && b.w), side: (b && b.side) || '' })).filter(b => b.w > 0) : null;
            return { w: cmInt(w && w.w), h: cmInt(w && w.h), side: (w && w.side) || '', mount: (w && w.mount) === 'in' ? 'in' : 'out', blinds: bs && bs.length >= 2 ? bs : null, adjL: numOrNull(w && w.adjL), adjR: numOrNull(w && w.adjR), wall: (w && w.wall != null) ? Number(w.wall) : null, x: numOrNull(w && w.x), sill: numOrNull(w && w.sill) /* 458번: 바닥에서(cm) · 모르면 null */, boxTop: numOrNull(w && w.boxTop) /* 464번: 그 창이 난 벽의 박스 안 높이(바닥에서 cm) · 박스 없는 벽 0 · 폰 실측은 null */ };
        }).filter(w => w.w > 0 && w.h > 0);
    }
    function phoneSizeText(m) {      // 칩 글: 창 하나 "240 × 230" · 여럿(또는 한 창 분할) "420 × 230 · 3장"(가로 합 × 가장 큰 세로) · 전체만 그 크기
        const ws = phoneWins(m);
        if (ws.length > 1) return `${ws.reduce((s, w) => s + w.w, 0)} × ${Math.max(...ws.map(w => w.h))} · ${ws.length}장`;
        if (ws.length === 1 && ws[0].blinds) return `${ws[0].w} × ${ws[0].h} · ${ws[0].blinds.length}장`;
        const w = ws[0] || (m.전체 && cmInt(m.전체.w) > 0 ? { w: cmInt(m.전체.w), h: cmInt(m.전체.h) } : null);
        return w ? `${w.w} × ${w.h}` : '';
    }
    function phoneSizeChipsHtml() {
        const list = phoneMeasures();
        if (!list.length) return '';
        const used = new Set(state.roomsCart.map(r => r.name));      // 이미 담은 공간(같은 이름)은 ✓ 흐리게 · 못 누름
        const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
        return '<div class="ask-house ph-sizes"><span class="ask-house-k">실측한 크기</span><div class="fur-chips">'
            + list.map((m, i) => used.has(m.이름)
                ? `<button type="button" class="ph-done" disabled>✓ ${esc(m.이름)} ${phoneSizeText(m)}</button>`
                : `<button type="button" onclick="window.concierge.choosePhoneSize(${i})">${esc(m.이름)} ${phoneSizeText(m)}</button>`).join('')
            + '</div></div>';
    }
    // 265번: 커튼 기본 크기 — 가로 = 벽에서 벽(박스 길이를 잰 공간은 박스 끝에서 끝, 창 합보다 좁지 않게) · 높이 = 다는 곳(박스 안 천장, 박스가 없으면 천장)에서 바닥까지 (결정 #414)
    //  폰 실측 4판의 공간(벽에서 벽 가로 · 바닥에서 천장 높이) · 박스(top 바닥에서 박스 안 · len 길이, 비면 벽 끝까지). 공간이 없는 옛 줄은 전체(괄호)로. 모르면 null
    function phoneWallSize(m, ws) {
        const cw = m.커튼벽;      // 입체 방에서 지은 공간(builtWall): 첫 창이 난 벽의 길이 · 높이 · 그 벽 창 합을 이미 셈
        if (cw) return cw.w > 0 && cw.h > 0 ? { w: Math.max(cw.w, cw.wins || 0), h: cw.h } : null;
        const sp = (m.공간 && cmInt(m.공간.w) > 0) ? m.공간 : (m.전체 || {}), bx = (m.박스 && typeof m.박스 === 'object') ? m.박스 : null;
        const w = cmInt(bx && bx.len) || cmInt(sp.w), h = cmInt(bx && bx.top) || cmInt(sp.h);
        if (!(w > 0 && h > 0)) return null;
        return { w: Math.max(w, ws.reduce((s, x) => s + x.w, 0)), h };
    }
    // 435번(결정 #716): 블라인드 창별 바깥 여유 셈 — 기본 좌우 +10cm(창틀 안쪽 매립은 0 · 벽 여유가 모자라면 남은 만큼만 · 한 창 분할/맞붙은 연창의 만나는 자리는 0cm)
    function blindOuterPads(m, ws, i, wallW) {
        const w = ws[i], PAD = 10;
        let defL = PAD, defR = PAD;
        if (w.mount === 'in') { defL = 0; defR = 0; }
        else if (w.wall != null && w.x != null && m && m.공간) {      // 입체 방에서 지은 창: 같은 벽 이웃 창 · 벽 끝까지 남은 거리를 정확히 셈
            const side = w.wall === 1 || w.wall === 3, Lw = cmInt(side ? m.공간.d : m.공간.w);
            const a = w.x - w.w / 2, b = w.x + w.w / 2;
            let spL = Lw > 0 ? Math.max(0, Math.floor(a + Lw / 2 + 1e-6)) : PAD;
            let spR = Lw > 0 ? Math.max(0, Math.floor(Lw / 2 - b + 1e-6)) : PAD;
            ws.forEach((o, j) => {
                if (j === i || o.wall !== w.wall || o.x == null) return;
                if (o.x < w.x) { const g = a - (o.x + o.w / 2); spL = Math.min(spL, g < 2 ? 0 : Math.floor(g / 2)); }
                else { const g = (o.x - o.w / 2) - b; spR = Math.min(spR, g < 2 ? 0 : Math.floor(g / 2)); }
            });
            defL = Math.min(PAD, Math.max(0, spL)); defR = Math.min(PAD, Math.max(0, spR));
        } else if (ws.length > 1 && ((m && m.종류 === '베란다') || /베란다/.test(String((m && m.이름) || '')))) {      // 옛 실측 호환: 베란다 2·3짝을 창 여러 개로 적었을 때 만나는 자리는 0cm, 바깥쪽만 여유
            const sumW = ws.reduce((s, x) => s + x.w, 0);
            const outer = wallW > 0 ? Math.min(PAD, Math.floor(Math.max(0, wallW - sumW) / 2)) : PAD;
            defL = i === 0 ? outer : 0;
            defR = i === ws.length - 1 ? outer : 0;
        } else if (wallW > 0) {
            const sumW = ws.reduce((s, x) => s + x.w, 0);
            if (ws.length === 1) {
                const each = Math.min(PAD, Math.floor(Math.max(0, wallW - w.w) / 2));
                defL = each; defR = each;
            } else if (sumW <= wallW) {      // 같은 벽 안에 들어가는 여러 별개 창: 벽을 넘지 않도록 한도 안배(꽉 찬 연창이면 0)
                const rem = Math.max(0, wallW - sumW);
                const each = rem <= 2 ? 0 : Math.min(PAD, Math.floor(rem / (2 * ws.length)));
                defL = each; defR = each;
            }
        }
        return { l: w.adjL != null ? Math.round(w.adjL) : defL, r: w.adjR != null ? Math.round(w.adjR) : defR };
    }
    // 458번(결정 #751 · AI 할 일 #328): 창이 벽 중간에 있으면(바닥에서 높이 > 0) 블라인드 · 커튼을 창 아래로 10cm 더 — 바닥 위 1cm까지만. 바닥까지 오는 창 · 바닥에서 높이를 모르는 창은 0
    const HEM_BELOW = 10;
    function hemBelow(w) { const s = w ? w.sill : null; return s != null && Number.isFinite(Number(s)) && Number(s) > 0 ? Math.min(HEM_BELOW, Math.max(0, Math.round(Number(s)) - 1)) : 0; }
    // 464번(사장님 12-12 "위쪽은 박스 안 높이부터"): 블라인드 견적 높이 — 그 창 벽에 커튼박스가 있고 바닥에서 높이를 알면 박스 안 높이에서 창 아래 여유까지,
    //  아니면 창 높이 + 창 아래 여유(458번). 창틀 안 매립은 창 높이 그대로(창 아래로 못 내려옴)
    function blindDrop(m, w) {
        if (w.mount === 'in') return w.h;
        const top = w.boxTop != null ? cmInt(w.boxTop) : ((m && m.박스 && typeof m.박스 === 'object') ? cmInt(m.박스.top) : 0);
        const s = w.sill;
        if (top > 0 && s != null && s >= 0 && top - s > w.h) return Math.round(top - s) + hemBelow(w);
        return w.h + hemBelow(w);
    }
    // 265·435번: 폰 실측 한 공간 → 공간 추가 그림의 크기 칸. 커튼이면 벽에서 벽 · 블라인드면 창 맞춤 좌우 10cm 여유(분할·연창 만나는 자리는 0cm)
    function phoneSizeOf(m, comp) {
        const d = {};
        const ws = phoneWins(m);
        const wall = phoneWallSize(m, ws);
        if (wall && comp !== 'blind_only' && COMP_KINDS[comp]) return { sizeMode: 'full', spaceWidth: wall.w, spaceHeight: wall.h, width: wall.w, height: Math.max(10, wall.h - 1), partWidth: 0, partHeight: 0, paneBase: 0, panes: null };      // 422번(결정 #679): 커튼 기본 높이는 천장·박스 안쪽 높이에서 1cm 뜬 값
        const hand = s => s === '좌' ? 'L' : (s === '우' ? 'R' : Pricing.PANE_HAND_DEFAULT);
        const full = (m.전체 && cmInt(m.전체.w) > 0) ? { w: cmInt(m.전체.w), h: cmInt(m.전체.h) } : null;
        if (!ws.length && !full) return null;
        if (!ws.length) {      // 창 없이 전체만 잰 경우
            d.sizeMode = 'full'; d.spaceWidth = full.w; d.spaceHeight = full.h; d.width = full.w; d.height = full.h;
            return d;
        }
        const bx = (m.박스 && typeof m.박스 === 'object') ? m.박스 : null;
        const wallW = cmInt(m.커튼벽 && m.커튼벽.w) || cmInt(bx && bx.len) || cmInt(m.공간 && m.공간.w) || (full ? full.w : 0);
        const wallH = cmInt(m.커튼벽 && m.커튼벽.h) || cmInt(bx && bx.top) || cmInt(m.공간 && m.공간.h) || (full ? full.h : 0);
        const rows = [];
        ws.forEach((w, i) => {
            const pad = blindOuterPads(m, ws, i, wallW);
            if (w.blinds) {      // 한 창 2~4분할(300→150/150 · 베란다 3짝 등): 바깥쪽만 여유, 중간 창·만나는 자리는 0cm
                const last = w.blinds.length - 1;
                w.blinds.forEach((b, bi) => {
                    const bw = Math.max(10, b.w + (bi === 0 ? pad.l : 0) + (bi === last ? pad.r : 0));
                    rows.push({ w: bw, h: blindDrop(m, w), hand: hand(b.side || w.side), qty: 1 });      // 458 · 464번: 박스 안(있으면)에서 창 아래 10cm까지
                });
            } else {
                rows.push({ w: Math.max(10, w.w + pad.l + pad.r), h: blindDrop(m, w), hand: hand(w.side), qty: 1 });      // 458 · 464번: 박스 안(있으면)에서 창 아래 10cm까지
            }
        });
        const sum = rows.reduce((s, r) => s + r.w, 0), maxH = Math.max(...rows.map(r => r.h)), sameH = rows.every(r => r.h === rows[0].h);
        if (rows.length > 1) {      // 여러 장(분할 포함) = 한 품목 여러 장(216번), 저절로 '부분'(234번)
            d.panes = rows.map(r => ({ w: r.w, h: sameH ? null : r.h, hand: r.hand, qty: 1 }));
            d.sizeMode = 'part';
            d.spaceWidth = wallW ? Math.max(wallW, sum) : sum; d.spaceHeight = wallH ? Math.max(wallH, maxH) : maxH;
            d.partWidth = sum; d.partHeight = maxH; d.width = sum; d.height = maxH; d.paneBase = 0;
        } else {
            const r0 = rows[0], isPart = !!(full || (wallW > r0.w));
            d.sizeMode = isPart ? 'part' : 'full';
            d.spaceWidth = isPart ? Math.max(wallW || (full ? full.w : 0), r0.w) : r0.w;
            d.spaceHeight = isPart ? Math.max(wallH || (full ? full.h : 0), r0.h) : r0.h;
            if (isPart) { d.partWidth = r0.w; d.partHeight = r0.h; }
            d.width = r0.w; d.height = r0.h;
            if (r0.hand !== Pricing.PANE_HAND_DEFAULT) d.panes = [{ w: null, h: null, hand: r0.hand, qty: 1 }];      // 나누기 전 한 장, 손잡이만
        }
        return d;
    }
    const SIZE_KEYS = ['sizeMode', 'spaceWidth', 'spaceHeight', 'width', 'height'];
    const sameSize = (a, b) => SIZE_KEYS.every(k => k === 'sizeMode' ? (a[k] || 'full') === (b[k] || 'full') : (Number(a[k]) || 0) === (Number(b[k]) || 0));
    function applyPhoneSize(d, m) {      // 공간 추가 그림(state.editingRoom)에 크기를 넣음 — 그대로 고칠 수 있음
        d.phoneSizes = null;
        const now = phoneSizeOf(m, m.구성);
        if (!now) return;
        Object.assign(d, now);
        d.phoneSize = true;      // 1.6 "폰에서 잰 값" (저장하지 않는 그림 칸)
        const cu = phoneSizeOf(m, 'double'), bl = phoneSizeOf(m, 'blind_only');      // 265번: 구성 화면에서 커튼 ↔ 블라인드로 바꾸면 그 구성의 크기로 — 두 크기를 공간에 남김(finishAddRoom)
        if (cu && bl && !sameSize(cu, bl)) d.phoneSizes = { curtain: cu, blind: bl };
    }
    // 265번: 폰에서 잰 공간의 구성을 커튼 ↔ 블라인드로 바꿀 때 — 크기를 손대지 않았으면(만든 때 크기 그대로) 그 구성의 기본 크기로(커튼 벽에서 벽 · 블라인드 창 크기)
    function phoneSizeSwap(r, type) {
        const ps = r && r.phoneSizes;
        if (!ps || !COMP_KINDS[type]) return;
        const toB = type === 'blind_only', to = toB ? ps.blind : ps.curtain, from = toB ? ps.curtain : ps.blind;
        if (!to || !from || !sameSize(r, from)) return;
        SIZE_KEYS.forEach(k => { r[k] = to[k]; });
        r.panes = Pricing.cleanPanes(to.panes);
    }
    // 259번: 폰 실측의 구성 · 창 방향 · 벽·바닥 색을 공간 추가 그림에 미리 넣음 (크기처럼 보고 고치기만, 태블릿에서 이미 정한 것은 그대로)
    //  실측 칸: 구성 'double'|'drape_only'|'sheer_only'|'blind_only'|null · 방향 ['남','동'](2개까지) · 색 { 벽: '#rrggbb', 바닥: '#rrggbb' } | null
    const PHONE_DIR = { 남: 'S', 동: 'E', 서: 'W', 북: 'N' };
    const phoneHex = v => /^#?[0-9a-f]{6}$/i.test(String(v || '')) ? '#' + String(v).replace('#', '').toLowerCase() : null;
    function phoneCompOf(name) {      // 이 이름의 폰 실측 구성(모르면 null) — 구성 화면의 '폰에서 들은 구성' 글 (259번)
        const m = phoneMeasures().find(x => x.이름 === name);
        return (m && COMP_KINDS[m.구성]) ? m.구성 : null;
    }
    // 349번: 폰이 잰 바닥의 원래 값 { raw: 평균 '#rrggbb' | null, bands: 세 묶음(서버 바닥묶음 그대로) | null, gloss: '무광'|'반광'|'유광'|null, ruler: 밝기 자에서 고른 원단 열쇠 '책자·원단·번호' | null }
    function phoneFloorInfo(c, raw) {
        const b = c.바닥묶음, ok = !!(b && Array.isArray(b.묶음) && b.묶음.length && b.묶음.length <= 3 && b.묶음.every(x => x && [x.L, x.a, x.b, x.비율].every(Number.isFinite)));
        return {
            raw: raw || null,
            bands: ok ? JSON.parse(JSON.stringify(b)) : null,
            gloss: ['무광', '반광', '유광'].includes(c.바닥광) ? c.바닥광 : null,
            ruler: (typeof c.바닥밝기 === 'string' && c.바닥밝기.length <= 80) ? c.바닥밝기 : null
        };
    }
    function applyPhoneExtras(d, m) {      // 259번: 공간 추가 그림(state.editingRoom)에 — 크기가 없어도 넣음
        if (COMP_KINDS[m.구성]) d.phoneComp = m.구성;      // 공간을 만들 때 정한 구성으로(구성 화면에 회색 칸, 손님이 한 번 눌러 확정)
        const dirs = windowDirOf(String([].concat(m.방향 || []).join('')).split('').map(c => PHONE_DIR[c]));
        if (dirs.length && !windowDirOf(d.windowDir).length && !d.dirUnknown) d.windowDir = dirs;      // 색 단계의 방향 단추가 켜진 채로 (눌러서 끄고 바꿀 수 있음)
        const c = m.색 || {}, wall = phoneHex(c.벽), raw = phoneHex(c.바닥), tilted = ['무광', '반광', '유광'].includes(c.바닥광) && phoneHex(c.바닥추천), floor = (raw && tilted) || raw, sash = phoneHex(c.샷시);      // 349번 · 384번
        if (wall || floor || sash) d.phoneColor = { wall, floor, sash: sash || null, floorInfo: floor ? phoneFloorInfo(c, raw) : null };
        if (m && m.박스 && typeof m.박스 === 'object' && Array.isArray(m.박스.tops)) {      // 401번(#242 · 결정 #665): 폰 실측 커튼박스 높이 3~5곳 보존
            const bt = (typeof normalizeBoxTops === 'function') ? normalizeBoxTops({ tops: m.박스.tops, topCount: m.박스.topCount }) : null;
            if (bt) d.boxTops = bt;
        } else if (m && m.박스 === false) {
            d.boxTops = null;
        }
    }
    function seedPhoneColor(room, pc) {      // 259번: 공간을 만든 뒤 — 태블릿에서 재지 않은(비어 있는) 벽·바닥·샷시만 폰 색으로
        const make = window.RoomColor && window.RoomColor.fromHex;
        if (!pc || !make) return;
        const mc = room.measuredColor || {};
        const wall = mc.wall ? null : make(pc.wall), floor = mc.floor ? null : make(pc.floor), sash = mc.sash ? null : make(pc.sash);
        if (floor && pc.floorInfo) floor.phone = pc.floorInfo;      // 349번: 폰이 잰 바닥의 원래 평균 · 세 묶음 · 광 · 밝기 자(추천 색은 floor.hex · L · a · b)
        if (!wall && !floor && !sash) return;
        setRoomColor(room, withBridge(mc.wall || wall, mc.floor || floor, mc.bridgeK, mc.furniture, mc.sash || sash));
        if (wall && floor) room.colorSrc = 'phone';      // 둘 다 폰 색. colorSrc를 읽는 곳은 'house'·벽/바닥 비교뿐이라 새 값이어도 그대로 지나감
    }
    // 263번: 공간 추가를 입체 방에서 짓기(결정 #410 · 시안 2판, 화면 확인 #34) — 폰에서 잰 공간도 · 안 잰 공간도 측정만 하는 입체 방으로 열고,
    //  지은 값을 폰 실측과 같은 꼴로 바꿔 259번 길(applyPhoneSize · applyPhoneExtras)로 넣음 → 입체 방에서 고친 숫자가 그대로 견적 크기
    //  못 열면(그림 엔진 · WebGL 없음) 예전 1.6 크기 화면. 입체 방에서 뒤로 나가면 공간을 만들지 않음(1.5 그대로)
    function buildRoom3D(pm, again) {      // 343번: again = 지은 공간을 다시 엶(색 단계에서 뒤로) — 지은 방(d.room3d)을 그대로 되살림
        const d = state.editingRoom, R3 = window.RedamRoom3D;
        if (!d || !d.addDraft || !R3 || R3.isOpen() || (again && !d.room3d)) return false;
        const room = { name: d.name, roomType: d.roomType, width: d.width, height: d.height, spaceWidth: d.spaceWidth, spaceHeight: d.spaceHeight, panes: d.panes || null, windowDir: d.windowDir, planComp: d.phoneComp || null };
        d.buildPm = pm || null;      // 343번: 다시 열 때도 같은 폰 실측으로(입체 방이 같은 공간인지 볼 때 씀)
        // 343번: 입체 방은 저장한 방의 크기 표시(sig)가 지금 크기와 같을 때만 되살림 — 지은 뒤 앱이 크기를 지은 값으로 바꿨으니(applyPhoneSize) 지금 크기로 다시 적음(공간 화면이 '완료' 뒤에 쓰는 resign과 같은 길)
        if (again) { room.room3d = d.room3d; if (R3.resign) R3.resign(room.room3d, room, []); }
        return R3.open({ room, items: [], measure: pm || null, fabricOf: () => null, build: true, onClose: res => builtRoom3D(res, pm) }) !== false;
    }
    // 265번: 입체 방에서 지은 공간의 커튼 벽 — 첫 창이 난 벽(옆 벽이면 깊이가 그 벽 길이) · 그 벽의 박스 · 그 벽 창 합 (새 창 검토)
    //  입체 방이 그리느라 바꾼 값(천장 210~600 밖 — 272번, 천장보다 낮거나 너무 깊은 박스)은 폰 값 그대로 — 입체 방에서 손으로 고친 값만 견적으로
    function builtWall(b, pm) {
        const ws = b.wins || [], cw = ws[0] ? (ws[0].wall || 0) : 0, side = cw === 1 || cw === 3;
        const P = pm || {}, ps = P.공간 || {}, pb = (P.박스 && typeof P.박스 === 'object') ? P.박스 : null;
        const near = (a, c) => c > 0 && Math.abs(a - c) <= 1;
        const ph = cmInt(ps.h), rh = Number(b.room && b.room.h) || 0;
        const h = ph > 0 && (near(rh, ph) || ph < 210 || ph > 600) ? ph : rh;      // 입체 방 천장 한계(210~600, 272번)에 잘린 값이면 폰 값
        let w = Number(b.room && (side ? b.room.d : b.room.w)) || 0;
        if (!side && near(w, cmInt(ps.w))) w = cmInt(ps.w);
        const bx = (b.box || []).find(x => x && x.wall === cw && x.on !== false);
        let top = 0, len = 0;
        if (bx) {
            const drop = (Number(bx.top) || 0) - rh, pt = cmInt(pb && pb.top), pdrop = pt - ph;      // drop: 박스가 천장 위로 파인 깊이
            top = pt > 0 && ph > 0 && ((h === ph && Math.abs(drop - pdrop) <= 1) || pdrop < 3 || pdrop > 40) ? pt : h + drop;      // 천장을 고치지 않았고 박스도 그대로 · 입체 방이 바로잡은 박스 → 폰 값
            len = Number(bx.len) || 0;
            if (len && near(len, cmInt(pb && pb.len))) len = cmInt(pb.len);
        }
        return { w: len || w, h: top || h, wins: ws.filter(x => (x.wall || 0) === cw).reduce((s, x) => s + (Number(x.w) || 0), 0) };
    }
    // 464번: 입체 방에서 지은 공간 — 한 벽의 커튼박스 안 높이(바닥에서 cm), 박스가 없으면 0. 폰 값을 그대로 쓸지는 builtWall과 같은 셈(입체 방이 그리느라 바꾼 값이면 폰 값)
    function wallBoxTop(b, pm, wall) {
        const P = pm || {}, ps = P.공간 || {}, pb = (P.박스 && typeof P.박스 === 'object') ? P.박스 : null;
        const near = (a, c) => c > 0 && Math.abs(a - c) <= 1;
        const ph = cmInt(ps.h), rh = Number(b.room && b.room.h) || 0;
        const h = ph > 0 && (near(rh, ph) || ph < 210 || ph > 600) ? ph : rh;
        const bx = (b.box || []).find(x => x && x.wall === wall && x.on !== false);
        if (!bx) return 0;
        const drop = (Number(bx.top) || 0) - rh, pt = cmInt(pb && pb.top), pdrop = pt - ph;
        return Math.max(0, pt > 0 && ph > 0 && ((h === ph && Math.abs(drop - pdrop) <= 1) || pdrop < 3 || pdrop > 40) ? pt : Math.round(h + drop));
    }
    function builtRoom3D(res, pm) {      // 입체 방이 닫힘 — 지었으면 공간을, 못 열었으면 예전 크기 화면, 뒤로 나갔으면 아무것도
        const d = state.editingRoom;
        if (!d || !d.addDraft) return;
        if (!res || !res.pack) { goToStep("1.6-Add-Size"); return; }
        const b = res.built;
        if (!b && d.room3d) {      // 343번: 다시 연 지은 공간을 '질문으로 →' 없이 닫음 — 지은 것이 사라지니 한 번 물음. 계속하기면 닫을 때 모습 그대로 다시 엶
            d.room3d = res.pack;
            leaveAsk(true, () => { if (state.editingRoom === d) { state.editingRoom = null; render(); } }, () => { if (state.editingRoom === d) buildRoom3D(d.buildPm, true); });
            return;
        }
        if (!b) { state.editingRoom = null; render(); return; }
        state.buildSnap = res.snap || null; state.buildSeq = (state.buildSeq || 0) + 1;      // 267번: 다 지은 눈높이 장면(입체 방이 넘김) — 이 공간의 색 물음 · 질문 화면 뒤에 옅게(buildBg)
        state.buildAsk = true;      // 267번: 공간을 만들면(finishAddRoom) 공간 목록에 멈추지 않고 그 공간의 질문으로
        const pw = pm && Array.isArray(pm.창) ? pm.창 : [];
        const side = i => (pw[i] && pw[i].side) || '';      // 창 좌우(블라인드 손잡이)는 입체 방이 모름 — 폰 값을 같은 차례로
        const keep = (v, ph, cap) => ph > 0 && Math.abs(v - Math.min(ph, cap)) <= 1 ? ph : v;      // 입체 방이 그리느라 줄인 값(창이 천장에 닿지 않게 3 cm 등)만이면 폰 값 그대로 — 손으로 고친 값만 견적으로
        const bx = (b.box || []).find(x => x && x.on !== false);
        const both = !!(b.wall && b.floor);      // 입체 방에서 폰 색을 둘 다 확인함
        const sashHex = b.sash || (pm && pm.색 && pm.색.샷시) || null;
        const m = {
            이름: d.name, 종류: d.roomType, 구성: pm ? pm.구성 : null,
            창: (b.wins || []).map((w, i) => {      // 435번: 입체 방 창 자리(wall·x)와 폰 실측 3판 칸(mount·blinds·adjL·adjR) 보존
                const pk = w.pi !== undefined ? w.pi : i /* 299번: 입체 방이 알려 준 폰 창 번호(창을 지워도 제 창) · 모르면 차례대로 */, p0 = pw[pk] || null, nw = keep(w.w, Number(p0 && p0.w), 1470), nh = keep(w.h, Number(p0 && p0.h), b.room.h - 3 - (w.sill || 0));
                const sameW = !!(p0 && Math.abs(nw - cmInt(p0.w)) <= 1);
                const o = { w: nw, h: nh, sill: w.sill, side: side(pk), wall: w.wall != null ? w.wall : 0, x: w.x != null ? w.x : null, boxTop: wallBoxTop(b, pm, w.wall != null ? w.wall : 0) /* 464번 */ };
                if (p0 && p0.mount) o.mount = p0.mount;
                if (sameW && p0 && Array.isArray(p0.blinds) && p0.blinds.length >= 2) o.blinds = p0.blinds;
                if (sameW && p0 && p0.adjL != null) o.adjL = p0.adjL;
                if (sameW && p0 && p0.adjR != null) o.adjR = p0.adjR;
                return o;
            }),
            전체: pm && pm.전체 ? pm.전체 : null,      // 커튼 전체 크기는 입체 방이 모르는 값 — 폰 값 그대로
            공간: b.room, 박스: bx ? Object.assign({ top: bx.top, d: bx.d, len: bx.len }, (pm && pm.박스 && Array.isArray(pm.박스.tops)) ? { tops: pm.박스.tops, topCount: pm.박스.topCount } : {}) : false, 방향: b.dir || [],      // 401번(#242): 폰 3~5곳 높이 보존
            커튼벽: builtWall(b, pm),      // 265번: 커튼 기본 크기(벽에서 벽 × 다는 높이)는 이것으로
            색: both ? { 벽: b.wall, 바닥: b.floor, 샷시: sashHex } : (sashHex ? Object.assign({}, (pm && pm.색) || {}, { 샷시: sashHex }) : ((pm && pm.색) || null))
        };
        Object.assign(d, { sizeMode: 'full', spaceWidth: 0, spaceHeight: 0, partWidth: 0, partHeight: 0, width: 0, height: 0, paneBase: 0, windowDir: [], dirUnknown: false, panes: null, phoneColor: null, room3d: res.pack });
        applyPhoneSize(d, m); applyPhoneExtras(d, m);
        if (!windowDirOf(d.windowDir).length) d.dirUnknown = true;      // 입체 방에서 '모름'으로 넘김
        if (both) window.concierge.finishAddRoom('none');      // 색은 폰에서 잰 것을 입체 방에서 확인함 → 공간을 바로 만듦(259번 seedPhoneColor가 넣음)
        else window.concierge.addRoomColor();      // 색은 지금처럼 앱이 잼(사진으로 재기 · '○○과 같아요') — 창 방향은 입체 방에서 고른 것이 켜진 채
    }
    function paneBoxHtml(target, label, val) {
        return `<div id="measureBox_${target}" class="measure-box pane-box" onclick="window.concierge.openKeypad('${target}')"><span class="pane-k">${label}</span><span id="displayVal_${target}" class="pane-v font-serif-kr${val ? '' : ' is-empty'}">${val || '—'}</span></div>`;
    }
    // 234번: 블라인드 여러 장으로 나누면 저절로 '부분'. 부분 가로 = 장 합계(손으로 넣은 부분 가로가 더 크면 그 값), 공간 전체 가로는 넘지 못함
    //  ed.paneBase = 손으로 넣은 부분 가로(장 합계가 밀어내는 바닥). 저장하지 않는 값 — 저장 칸은 예전 그대로(sizeMode·spaceWidth·width·panes)
    function paneFull(ed) { return Number(ed && ed.spaceWidth) || 0; }      // 0이면 전체 가로를 아직 안 넣음 → 막지 않음
    function paneSum(ed, skip) {      // 장 가로 × 몇 장의 합 (skip 번째 줄은 빼고)
        return (Array.isArray(ed && ed.panes) ? ed.panes : []).reduce((s, p, i) => i === skip ? s : s + (Number(p.w) || 0) * (parseInt(p.qty, 10) || 1), 0);
    }
    function paneToPart(ed) {      // 나누기를 누를 때: 지금 가로·세로는 공간 전체로 남기고, 부분 가로는 장 합계에서 시작(이미 '부분'이었으면 그 부분 가로가 바닥)
        const wasPart = ed.sizeMode === 'part';
        if (!wasPart) {
            if (!ed.spaceWidth && ed.width) ed.spaceWidth = ed.width;
            if (!ed.spaceHeight && ed.height) ed.spaceHeight = ed.height;
            ed.sizeMode = 'part';
            ed.partHeight = Number(ed.spaceHeight || ed.height) || 0; ed.height = ed.partHeight;
            ed.partWidth = 0; ed.width = 0;
        }
        ed.paneBase = wasPart ? (Number(ed.partWidth != null ? ed.partWidth : ed.width) || 0) : 0;
    }
    function panePush(ed) {      // 장 숫자가 바뀐 뒤: 부분 가로 = max(바닥, 장 합계), 전체 가로를 넘지 않음 · 큰 가로 칸 숫자도 바로
        if (!ed || ed.sizeMode !== 'part' || !Array.isArray(ed.panes)) return;
        const full = paneFull(ed);
        let v = Math.max(Number(ed.paneBase) || 0, paneSum(ed));
        if (full > 0) v = Math.min(v, full);
        ed.partWidth = v; ed.width = v;
        const b = document.getElementById('displayVal_width');
        if (b) b.textContent = v;
    }
    // 키패드로 숫자를 바꾼 뒤 그림 막대만 다시 (화면 전체를 다시 그리지 않음)
    function refreshPaneBar() {
        const ed = state.editingRoom, wrap = document.querySelector('.pane-block .pane-bar-wrap');
        if (ed && wrap) wrap.innerHTML = paneBarHtml({ width: ed.width, height: ed.height, panes: ed.panes });
    }

    function nudgeRowHtml(target, steps) {
        return '<div class="nudge-row">' + steps.map(s =>
            `<button type="button" class="nudge-btn font-serif-kr" aria-label="${target === 'width' ? '가로' : '높이'} ${s > 0 ? '+' : '−'}${Math.abs(s)}cm" onclick="event.stopPropagation(); window.concierge.nudge('${target}', ${s})">${s > 0 ? '+' : '−'}${Math.abs(s)}</button>`      // 303번: 결정 #413
        ).join('') + '</div>';
    }
    // 사진 화면의 질문: 사진 위 어두운 알약 대신 앞의 안내 장면에서 보여 줌 (73번). 사진 위에는 진행 선만
    function stepHead(question) {
        photoQuestion = question;
        return progHtml() + (question ? '<p class="photo-q font-serif-kr">' + question + '</p>' : '');      // 155번: 사진 화면에도 질문 한 줄을 남김
    }

    // ---- 마무리 옵션 줄 (139번, 디자인점검 B-3 시안 B안): 형상기억·호텔핏은 줄마다 빼기/넣기, 밑단은 시접/리드밴드 중 하나 ----
    // 옵션 미리보기 창(그림)은 과장이 있어 없앰 (139번)
    function finishOptsHtml(room) {
        const hasSheer = room.items.some(i => i.presetType === 'sheer');
        const hasDrape = room.items.some(i => i.presetType === 'drape');
        let h = '<div class="fo-list" id="finishOpts">';
        const row = (key, name, say, locked) => {      // 248번: locked면 켜진 채 [빼기] 없음
            const on = !!locked || !!room[key];
            return `<div class="fo-row${on ? ' on' : ''}"><span class="fo-nm font-serif-kr">${name}</span>`
                + (locked ? '' : `<button type="button" class="fo-act" data-k="${key}" aria-label="${name} ${on ? '빼기' : '넣기'}" onclick="window.concierge.toggleFinishOpt('${key}')">${on ? '빼기' : '넣기'}</button>`)
                + `<p class="fo-say">${say}</p></div>`;
        };
        const hem = (ly, lead, name) => `<div class="fo-row fo-hem"><span class="fo-nm font-serif-kr">${name}</span><div class="fo-pick" role="group" aria-label="${name}">`      // 369번: 밑단 줄 — 겉지 · 속지 따로
            + `<button type="button" data-hem="0" data-ly="${ly}" class="${lead ? '' : 'on'}" aria-pressed="${!lead}" onclick="window.concierge.setHem(false, '${ly}')">기본</button>`
            + `<button type="button" data-hem="1" data-ly="${ly}" class="${lead ? 'on' : ''}" aria-pressed="${lead}" onclick="window.concierge.setHem(true, '${ly}')">리드밴드</button></div></div>`;
        const pleatRow = (w, ly, name) => `<div class="fo-row fo-hem"><span class="fo-nm font-serif-kr">${name}</span><div class="fo-pick" role="group" aria-label="${name}">`      // 370번: 겉지 주름 — 나비 · 일반(가공비 같음, 결정 #582) · 373번: 속지도(ly)
            + `<button type="button" data-pleat="nabi" data-ly="${ly}" class="${w ? '' : 'on'}" aria-pressed="${!w}" onclick="window.concierge.setPleat('nabi', '${ly}')">나비 주름</button>`
            + `<button type="button" data-pleat="wave" data-ly="${ly}" class="${w ? 'on' : ''}" aria-pressed="${w}" onclick="window.concierge.setPleat('wave', '${ly}')">일반 주름</button></div></div>`;
        if (hasDrape || hasSheer) {
            const od = room.openDir === 'left' || room.openDir === 'right' ? room.openDir : 'both';
            h += `<div class="fo-row fo-hem"><span class="fo-nm font-serif-kr">열기</span><div class="fo-pick" role="group" aria-label="열기">`
                + `<button type="button" data-opendir="both" class="${od === 'both' ? 'on' : ''}" aria-pressed="${od === 'both'}" onclick="window.concierge.setOpenDir('both')">양쪽</button>`
                + `<button type="button" data-opendir="left" class="${od === 'left' ? 'on' : ''}" aria-pressed="${od === 'left'}" onclick="window.concierge.setOpenDir('left')">왼쪽 1장</button>`
                + `<button type="button" data-opendir="right" class="${od === 'right' ? 'on' : ''}" aria-pressed="${od === 'right'}" onclick="window.concierge.setOpenDir('right')">오른쪽 1장</button></div></div>`;      // 396번
        }
        if (hasDrape) {
            h += pleatRow(room.drapePleat === 'wave', 'drape', hasSheer ? '겉커튼 주름' : '주름');      // 370번: 겉커튼 줄 맨 위
            const shapeLocked = room.items.filter(i => i.presetType === 'drape').every(i => window.Pricing.shapeAlways(window.Pricing.pickFabric(FABRIC_DB, i.fabricId)));      // 248번: 겉지가 모두 늘 형상인 원단이면 뺄 수 없음
            h += row('shapeFee', hasSheer ? '겉커튼 형상기억' : '형상기억 가공', '주름을 열로 잡아 두어 더 가지런하게 떨어집니다', shapeLocked);      // 212번: 손님이 넣기/빼기 (158번 사장님만 누르기에서 바꿈) · 372번: 속커튼 줄과 나란히면 '겉커튼'
            h += hem('drape', !!room.drapeLead, hasSheer ? '겉커튼 밑단' : '밑단');      // 369번
        }
        if (hasSheer) {      // 372번(결정 #590): 속커튼 형상기억 — 겉커튼과 따로
            const sLocked = room.items.filter(i => i.presetType === 'sheer').every(i => window.Pricing.shapeAlways(window.Pricing.pickFabric(FABRIC_DB, i.fabricId)));      // 늘 형상인 원단이면 뺄 수 없음(248번과 같게)
            if (room.sheerPleat === 'wave' || (() => { try { return RedamStore.get('redam_sheer_wave_v1') === 'show'; } catch (e) { return false; } })())      // 374번(결정 #594): 속커튼 주름 줄은 설정에서 켤 때만(이미 일반 주름이면 보임)
            h += pleatRow(room.sheerPleat === 'wave', 'sheer', hasDrape ? '속커튼 주름' : '주름');      // 373번(결정 #591): 속커튼 주름 · 형상기억 · 밑단(리담 핏 줄은 뺌 — 결정 #593)
            h += row('sheerShape', hasDrape ? '속커튼 형상기억' : '형상기억 가공', '주름을 열로 잡아 두어 더 가지런하게 떨어집니다', sLocked);
            h += hem('sheer', !!room.leadBand, hasDrape ? '속커튼 밑단' : '밑단');      // 139번 · 369번
        }
        return h + '</div>';
    }
    // 누른 뒤 줄만 다시 그리고 누른 자리에 초점을 돌려 둠
    function refreshFinishOpts(sel) {
        const box = document.getElementById('finishOpts'), room = state.editingRoom;
        if (!box || !room) return;
        // 140번: 목록을 통째로 다시 그리면 켜진 줄의 점이 모두 다시 나타나며 깜빡임 → 누른 줄만 바꿈
        box.querySelectorAll('.fo-act').forEach(btn => {
            const on = !!room[btn.getAttribute('data-k')], row = btn.closest('.fo-row');
            if (row.classList.contains('on') === on) return;
            row.classList.toggle('on', on);
            const nm = row.querySelector('.fo-nm').textContent;
            btn.textContent = on ? '빼기' : '넣기';
            btn.setAttribute('aria-label', `${nm} ${on ? '빼기' : '넣기'}`);
        });
        box.querySelectorAll('.fo-pick button[data-opendir]').forEach(btn => {      // 396번: 열기 줄
            const od = room.openDir === 'left' || room.openDir === 'right' ? room.openDir : 'both';
            const on = btn.getAttribute('data-opendir') === od;
            if (btn.classList.contains('on') === on) return;
            btn.classList.toggle('on', on);
            btn.setAttribute('aria-pressed', String(on));
        });
        box.querySelectorAll('.fo-pick button[data-pleat]').forEach(btn => {      // 370번: 주름 줄
            const on = btn.getAttribute('data-pleat') === (room[btn.getAttribute('data-ly') === 'sheer' ? 'sheerPleat' : 'drapePleat'] === 'wave' ? 'wave' : 'nabi');      // 373번: 겉지 · 속지 따로
            if (btn.classList.contains('on') === on) return;
            btn.classList.toggle('on', on);
            btn.setAttribute('aria-pressed', String(on));
        });
        box.querySelectorAll('.fo-pick button[data-hem]').forEach(btn => {      // 370번: 밑단 단추만(주름 단추는 윗줄)
            const on = (btn.getAttribute('data-hem') === '1') === !!room[btn.getAttribute('data-ly') === 'drape' ? 'drapeLead' : 'leadBand'];      // 369번: 겉지 · 속지 밑단 따로
            if (btn.classList.contains('on') === on) return;
            btn.classList.toggle('on', on);
            btn.setAttribute('aria-pressed', String(on));
        });
        finStillGo();      // 260번: 리담 핏(한 폭 더) · 밑단이 그림에도
    }

    // ---- 260번: 마무리 화면의 공간 그림 · 손님용 입체 방 (room3d.js의 still · open guest) ----
    //  그림은 멈춘 한 장(눈높이) — 같은 값이면 다시 그리지 않음(이 창에서만 기억, 저장 안 함). 못 그리면 띠를 좁은 띠로 되돌림
    //  공간 안에서는 고를 때 본 후보만 바꿔 걸어 봄(color-pick.js candsOf). '이걸로 할게요'면 바꾼 원단을 품목에, '← 마무리로'는 그대로
    const FIN_STILL = new Map();
    let finOpenOpts = null;
    function finRoom3DOpts() {
        const ed = state.editingRoom;
        if (!ed || !cz.room3dFabricOf || !cz.colorPick || !cz.colorPick.candsOf) return null;
        const base = state.roomsCart.find(r => r.id === state.editingRoomId) || {};
        const htNow = houseTasteNow() || {};
        const effPres = (ed.ownTaste && ed.ownPres) ? ed.ownPres : ((base.ownTaste && base.ownPres) ? base.ownPres : htNow.pres);
        const poRaw = effPres === 'point' ? (ed.pointOpen || base.pointOpen || null) : null;      // 395번: 포인트 공간일 때만
        const room = Object.assign({}, base, { name: ed.name || base.name, roomType: ed.roomType || base.roomType, width: Number(ed.width) || base.width, height: Number(ed.height) || base.height,
            measuredColor: ed.measuredColor || base.measuredColor || null, windowDir: ed.windowDir || base.windowDir, privacy: ed.privacy || base.privacy || null, lightBlock: ed.lightBlock || base.lightBlock || null, pointOpen: poRaw });
        const picked = (ed.items || []).filter(i => i.fabricId && (i.presetType === 'drape' || i.presetType === 'sheer' || i.presetType === 'blind'));      // 273번: 블라인드도 방 그림 · 손님용 입체 방에
        if (!picked.length) return null;
        const lockAll = k => picked.some(i => i.presetType === k) && picked.filter(i => i.presetType === k).every(i => window.Pricing.shapeAlways(window.Pricing.pickFabric(FABRIC_DB, i.fabricId)));      // 늘 형상인 원단
        const shp = { drape: !!ed.shapeFee || lockAll('drape'), sheer: !!ed.sheerShape || lockAll('sheer') };      // 371번(결정 #587): 형상기억 넣기(또는 늘 형상인 원단)면 손님용 입체 방 · 멈춘 그림도 가지런한 주름 · 372번(결정 #590): 겉지 · 속지 따로
        const odNow = ed.openDir === 'left' || ed.openDir === 'right' ? ed.openDir : undefined;
        const items = picked.map(i => ({ presetType: i.presetType, shapeFee: shp[i.presetType] ? 1 : 0, fabricId: i.fabricId, colorName: i.colorName, width: room.width, height: room.height, pleat: i.presetType === 'drape' ? (ed.drapePleatMult || '2.0') : (i.presetType === 'blind' ? '1.0' : '2.0'), leadBand: i.presetType === 'sheer' ? !!ed.leadBand : i.presetType === 'drape' && !!ed.drapeLead, pleatType: (i.presetType === 'drape' ? ed.drapePleat : i.presetType === 'sheer' ? ed.sheerPleat : '') === 'wave' ? '평주름' : '나비주름', openDir: i.presetType === 'blind' ? undefined : odNow, woodRibbon: i.presetType === 'blind' && !!ed.woodRibbon, wood35: i.presetType === 'blind' && !!ed.wood35, woodRound: i.presetType === 'blind' && !!ed.woodRound, pok: i.presetType === 'drape' && ed.drapePok > 0 ? ed.drapePok : (i.presetType === 'sheer' && ed.sheerPok > 0 ? ed.sheerPok : undefined), pokW: i.presetType === 'drape' && ed.drapePok > 0 ? ed.drapePokW : (i.presetType === 'sheer' && ed.sheerPok > 0 ? ed.sheerPokW : undefined) }));      // 369·370·373·396·415번
        const cands = k => { const it = picked.find(i => i.presetType === k); return it ? cz.colorPick.candsOf(it) : null; };
        const hasDrape = picked.some(i => i.presetType === 'drape');
        const poVal = hasDrape && poRaw === 'open' ? 0.88 : (hasDrape && poRaw === 'closed' ? 0.2 : null);      // 395번(결정 #645): 열어 두는/닫아 두는 포인트 열림 상태 연동
        const guest = { drape: cands('drape'), sheer: cands('sheer') };
        if (poVal != null) guest.open = poVal;
        return { room, items, measure: cz.room3dMeasure ? cz.room3dMeasure(room) : null, fabricOf: cz.room3dFabricOf, fit: !!ed.hotelFit, open: poVal, guest };
    }
    function finStillKey(o) {
        const mc = o.room.measuredColor || {}, ht = houseTasteNow(), peers = (state.roomsCart || []).map(x => [x.id, x.name || '', x.windowDir || null, x.room3d && x.room3d.A && x.room3d.A.dir || null, x.room3d && x.room3d.C && x.room3d.C.scn || null, x.room3d && x.room3d.C && x.room3d.C.side || null]);
        return JSON.stringify([o.room.id || '', o.room.width, o.room.height, o.items.map(i => [i.presetType, i.fabricId, i.colorName, i.leadBand, i.pleatType, i.shapeFee, i.openDir || '', i.pok || 0, i.woodRibbon ? 1 : 0, i.wood35 ? 1 : 0, i.woodRound ? 1 : 0]), o.fit, o.room.pointOpen || null, mc.wall && mc.wall.hex, mc.floor && mc.floor.hex, o.room.room3d ? JSON.stringify(o.room.room3d) : 0, o.measure ? JSON.stringify(o.measure) : 0, ht.view || null, ht.floor || null, ht.mainDir || null, peers]);
    }
    function finWide(el) {      // 그림이 왔음 — 숨겼던 칸 · 넓은 띠를 되살림(그리다 그만둔 뒤 다시 그린 경우)
        el.hidden = false;
        const band = el.closest('.cp-fin-band'); if (band) band.classList.add('cp-fin-wide');
        const st = document.querySelector('.msr-finish'); if (st) st.classList.add('cp-fin-wide-on');
    }
    function finNarrow(el) {      // 그림을 못 그림 — 그림 칸을 빼고 원래 좁은 띠로
        el.hidden = true;
        const band = el.closest('.cp-fin-band'); if (band) band.classList.remove('cp-fin-wide');
        const st = document.querySelector('.msr-finish'); if (st) st.classList.remove('cp-fin-wide-on');
    }
    function finStillGo() {
        const el = document.getElementById('finRoom');
        if (!el) return;
        const o = finRoom3DOpts();
        if (!o || !window.RedamRoom3D || !window.RedamRoom3D.still) { finNarrow(el); return; }
        const key = finStillKey(o), img = el.querySelector('img');
        el.dataset.key = key;
        const show = url => { img.src = url; img.hidden = false; el.classList.remove('is-wait'); finWide(el); };
        if (FIN_STILL.has(key)) { show(FIN_STILL.get(key)); return; }
        el.classList.add('is-wait');      // 그리는 동안 앞 그림을 흐리게 두고 새 그림으로 바꿈
        window.RedamRoom3D.still(o).then(url => {
            FIN_STILL.set(key, url); if (FIN_STILL.size > 8) FIN_STILL.delete(FIN_STILL.keys().next().value);
            const cur = document.getElementById('finRoom');      // 그리는 동안 화면을 다시 그렸으면 새 칸에
            if (cur && cur.dataset.key === key) { const im = cur.querySelector('img'); im.src = url; im.hidden = false; cur.classList.remove('is-wait'); finWide(cur); }
        }, err => {
            if (err && err.aborted) return;      // 입체 방을 열어 그만둔 것 — 닫힌 뒤 finRoomDone이 다시 그림
            const cur = document.getElementById('finRoom');
            if (cur && cur.dataset.key === key && cur.querySelector('img').hidden) finNarrow(cur);      // 앞 그림도 없으면 띠를 좁힘
        });
    }
    function finRoomDone(res) {
        const o = finOpenOpts, ed = state.editingRoom; finOpenOpts = null;
        if (!o || !ed || !res || !res.guest) { if (state.step === "6-Finish") finStillGo(); return; }
        const g = res.guest;
        if (g.ok) {
            let changed = false;
            [['drape', g.drape], ['sheer', g.sheer]].forEach(([k, i]) => {
                const L = o.guest[k], it = ed.items.find(x => x.presetType === k);
                if (!L || !it || i == null || i < 0 || i === L.at) return;
                const c = L.list[i]; if (!c || !c.fabricId) return;
                it.fabricId = c.fabricId; it.colorName = c.colorName; it.seatKey = c.seatKey || null; changed = true;      // 287번: 방에서 바꿔 고른 자리도 같이
            });
            if (changed) { state.cp = null; render(); if (cz.spaceToast) cz.spaceToast('공간 안에서 바꾼 원단을 넣었습니다'); return; }
        } else if (g.goFabric) {
            const idx = ed.items.findIndex(x => x.presetType === g.goFabric);
            if (idx >= 0) { state.pendingItemQueue = ed.items; state.currentItemIndex = idx; state.cp = null; goToStep("3.5-Bridge"); return; }      // 그 겹의 원단 고르기로(고른 모습부터)
        }
        if (state.step === "6-Finish") finStillGo();      // 그리다 그만둔 그림을 다시
    }
    function finRoomOpen() {
        if (!window.RedamRoom3D || window.RedamRoom3D.isOpen()) return;
        const o = finRoom3DOpts(); if (!o) return;
        finOpenOpts = o;
        window.RedamRoom3D.open({ room: o.room, items: o.items, measure: o.measure, fabricOf: o.fabricOf, fit: o.fit, guest: o.guest, onClose: finRoomDone });
    }

    // ---- 296번(결정 #493): 원단을 고른 뒤 — 공간 짓기 때 손으로 돌려 보던 그 입체 방(선택)을 열어 마무리(형상기억 · 리담 핏 · 밑단) · 후보 바꾸기 · '○○ 마치기'까지 ----
    //  마무리 화면(6-Finish)은 방을 못 열 때만(입체 그림을 못 그리는 기기). 뒤로는 원단 고르기 그 화면으로
    let finBuildO = null;
    function finPok0(ed, dr, hp) {      // 370번: 입체 방이 처음 보여 줄 겉지 폭 수 = 지금 견적의 폭 수(리담 핏 한 폭은 빼고 — 방이 따로 더함). 못 셈이면 0(방이 스스로 셈)
        if (hp > 0) return hp;
        const fab = dr ? window.Pricing.pickFabric(getLiveDb(), dr.fabricId) : null;
        if (!fab || fab.calcType === 'hebe' || fab.sampleOnly || !(Number(ed.width) > 0)) return 0;
        return window.Pricing.autoPok({ width: Number(ed.width), height: Number(ed.height) || 0, pleat: ed.drapePleatMult || '2.0', installType: 'rail', floorGap: 0, leadBand: !!ed.drapeLead }, fab);      // 396번: 1.5배 등 기존 배수 · 높이 반영
    }
    function finPokSet(ed, f, sized) {      // 370번: 닫을 때 — 손님이 주름 · 폭 수를 손댔거나 방에서 가로를 바꿨으면, 보이는 폭 수가 견적이 스스로 셈한 것과 다를 때만 정한 폭 수로(같으면 풀어 가로로 셈). 손대지 않았으면 전 값 그대로
        if (!(f && f.pok > 0) || !(f.touched || sized)) return;
        const auto = finPok0(ed, ed.items.find(i => i.presetType === 'drape'), 0);
        if (auto > 0 && f.pok !== auto) { ed.drapePok = f.pok; ed.drapePokW = Number(ed.width) || 0; }
        else { ed.drapePok = 0; ed.drapePokW = 0; }
    }
    function finBuildOpen() {
        const R3 = window.RedamRoom3D, ed = state.editingRoom;
        if (!R3 || R3.isOpen() || !ed) return false;
        const o = finRoom3DOpts(); if (!o) return false;
        const drapes = ed.items.filter(i => i.presetType === 'drape');
        const shapeLocked = drapes.length > 0 && drapes.every(i => window.Pricing.shapeAlways(window.Pricing.pickFabric(FABRIC_DB, i.fabricId)));      // 248번: 늘 형상인 원단
        const sheers = ed.items.filter(i => i.presetType === 'sheer'), sshapeLocked = sheers.length > 0 && sheers.every(i => window.Pricing.shapeAlways(window.Pricing.pickFabric(FABRIC_DB, i.fabricId)));      // 372번(결정 #590): 속지도 따로
        const hp = drapes.length ? window.Pricing.handPok({ pok: ed.drapePok, pokW: ed.drapePokW, width: ed.width }) : 0;      // 370번: 손님이 전에 정한 폭 수(가로가 그대로일 때만)
        finBuildO = o;
        return R3.open({ room: o.room, items: o.items, measure: o.measure, fabricOf: o.fabricOf,
            finish: { shape: !!ed.shapeFee, shapeLocked, sshape: !!ed.sheerShape, sshapeLocked, fit: !!ed.hotelFit, open: o.open, openDir: ed.openDir || 'both', cands: o.guest, pok: drapes.length ? finPok0(ed, drapes[0], hp) : 0 }, onClose: finBuildDone }) !== false;      // 370·395·396번
    }
    function finBuildDone(res) {
        const o = finBuildO, ed = state.editingRoom, id = state.editingRoomId; finBuildO = null;
        if (!o || !ed || !res) return;
        const base = state.roomsCart.find(r => r.id === id);
        if (res.pack && base) base.room3d = res.pack;      // 방에서 고친 모양 · 크기 — 다시 열면 이어서
        const f = res.finish || {};
        [['drape', f.drape], ['sheer', f.sheer]].forEach(([k, i]) => {      // 방에서 바꿔 건 후보(260번 finRoomDone과 같게)
            const L = o.guest[k], it = ed.items.find(x => x.presetType === k);
            if (!L || !it || i == null || i < 0) return;
            const c = L.list[i]; if (!c || !c.fabricId) return;
            it.fabricId = c.fabricId; it.colorName = c.colorName; it.seatKey = c.seatKey || null;
        });
        if (res.finish) { ed.shapeFee = !!f.shape; ed.sheerShape = !!f.sshape /* 372번 */; ed.hotelFit = !!f.fit; ed.leadBand = !!f.lead; ed.drapeLead = !!f.dlead; if (f.pleat) ed.drapePleat = f.pleat === 'wave' ? 'wave' : 'nabi'; if (f.spleat) ed.sheerPleat = f.spleat === 'wave' ? 'wave' : 'nabi' /* 373번 */; if (f.openDir) ed.openDir = (f.openDir === 'left' || f.openDir === 'right') ? f.openDir : 'both'; /* 396번 */ if (typeof f.woodRibbon === 'boolean') ed.woodRibbon = f.woodRibbon; if (typeof f.wood35 === 'boolean') ed.wood35 = f.wood35; if (typeof f.woodRound === 'boolean') ed.woodRound = f.woodRound; /* 415번 */ if (!res.done) finPokSet(ed, f, false); }      // 마무리 화면의 줄과 같은 칸(369·396·415번)
        if (res.goFabric) {
            const idx = ed.items.findIndex(x => x.presetType === res.goFabric);
            if (idx >= 0 && res.goFabric === 'blind') {      // 298번: 블라인드는 종류부터 다시(콤비 → 롤 · 우드로도 바꿀 수 있게). 지난 종류는 회색 표시(was-picked) → 고르면 바로 이 칸의 원단 고르기(selectBlindKind)
                state.pendingItemQueue = ed.items; state.currentItemIndex = idx; state.cp = null;
                ed.blindAgain = true; ed.prev = Object.assign({}, ed.prev, { blindWant: ed.blindWant || null });
                goToStep("2-Base-BlindKind"); return;
            }
            if (idx >= 0) { state.pendingItemQueue = ed.items; state.currentItemIndex = idx; state.cp = null; goToStep("3.5-Bridge"); return; }
        }
        if (!res.done) { state.cp = null; render(); return; }      // 뒤로 — 원단 고르기 그 화면
        const L = res.layers || {}, pick = ['drape', 'sheer', 'blind'].map(k => L[k]).find(x => x && (x.dw || x.dh));
        if (pick) { ed.width = Math.max(10, Math.round((Number(ed.width) || 0) + (pick.dw || 0))); ed.height = Math.max(10, Math.round((Number(ed.height) || 0) + (pick.dh || 0))); }      // 방에서 손으로 바꾼 크기(258번 space.js와 같은 뜻)
        finPokSet(ed, f, !!(pick && pick.dw));      // 370번: 마치기 — 바뀐 가로로 견줌
        window.concierge.commitRoomCart();
        if (pick && base && base.room3d && window.RedamRoom3D.resign) window.RedamRoom3D.resign(base.room3d, base, base.curtains || []);
    }

    // ---- 두 번째 공간부터: 앞에서 진단한 공간과 바닥·벽이 같으면 바로 넘어가기 ----
    // 이름 뒤 조사: 받침 있으면 "과", 없으면 "와" (예: 방과, 거실과, 방 2와)
    function withGwa(name) {
        const t = String(name || '').trim();
        const ch = t.slice(-1);
        if (/[0-9]/.test(ch)) return t + ('0136780'.includes(ch) ? '과' : '와');
        const c = ch.charCodeAt(0);
        if (c >= 0xAC00 && c <= 0xD7A3) return t + (((c - 0xAC00) % 28) ? '과' : '와');
        return t + '와(과)';
    }
    function copySourceRoom() {
        const cur = state.editingRoom;
        if (!cur) return null;
        const done = state.roomsCart.filter(r => r.isConfigured && r.diagnosed && r.id !== cur.id);
        return done.length ? done[done.length - 1] : null;
    }
    // 400번(결정 #658): 첫 공간 뒤 사장님만 보는 중간 예상 금액 힌트 — 평소 숫자 없음, 구석 점을 누르는 동안만 표시 후 손 떼면 즉시 숨김
    let staffHintCleanup = null;
    function clearStaffHintListeners() {
        if (typeof staffHintCleanup === 'function') { try { staffHintCleanup(); } catch (e) {} }
        staffHintCleanup = null;
    }
    function staffBudgetHintText() {
        const doneRooms = (state.roomsCart || []).filter(r => r && r.isConfigured && Array.isArray(r.curtains) && r.curtains.length);
        if (!doneRooms.length) return '';
        let doneSum = 0, doneW = 0;
        doneRooms.forEach(r => {
            let rSum = 0;
            (r.curtains || []).forEach(c => {
                const pr = calculateV1ItemPrice(c);
                rSum += (pr && pr.curtainSubtotal) || 0;
            });
            doneSum += rSum;
            doneW += Number(r.width) || (r.curtains[0] && Number(r.curtains[0].width)) || 300;
        });
        if (!(doneSum > 0)) return '';
        const seenNames = new Set((state.roomsCart || []).map(r => r && r.name).filter(Boolean));
        const remWidths = [];
        (state.roomsCart || []).forEach(r => {
            if (r && !r.isConfigured) remWidths.push(Number(r.width) || 300);
        });
        (typeof phoneMeasures === 'function' ? phoneMeasures() : []).forEach(m => {
            if (!m || !m.이름 || seenNames.has(m.이름)) return;
            seenNames.add(m.이름);
            const sz = (typeof phoneSizeOf === 'function') ? phoneSizeOf(m, (typeof phoneCompOf === 'function' ? phoneCompOf(m.이름) : null) || 'double_curtain') : null;
            remWidths.push((sz && sz.width > 0) ? sz.width : 300);
        });
        const fee = (typeof globalInstallFee === 'number' && globalInstallFee > 0) ? globalInstallFee : 0;
        const man = v => v < 10000 ? '1만 미만' : `${Math.round(v / 10000).toLocaleString()}만`;
        if (remWidths.length && doneW > 0) {
            const remW = remWidths.reduce((s, w) => s + w, 0);
            const estTotal = doneSum + Math.round((doneSum / doneW) * remW) + fee;
            return `${doneRooms.length}공간 약 ${man(doneSum)} · 총 ${doneRooms.length + remWidths.length}공간 예상 약 ${man(estTotal)}`;
        }
        return doneRooms.length === 1
            ? `1공간 약 ${man(doneSum)}`
            : `${doneRooms.length}공간 합계 약 ${man(doneSum + fee)}`;
    }
    function staffBudgetHintHtml() {
        const hasDone = (state.roomsCart || []).some(r => r && r.isConfigured && Array.isArray(r.curtains) && r.curtains.length);
        if (!hasDone) return '';
        return '<button type="button" class="staff-hint-dot" id="staffHintDot" aria-label="예상 금액 힌트" oncontextmenu="return false"><i aria-hidden="true"></i></button><div class="staff-hint-pop" id="staffHintPop" hidden aria-live="off"></div>';
    }
    function bindStaffBudgetHint(root) {
        clearStaffHintListeners();
        const dot = root && root.querySelector('#staffHintDot');
        const pop = root && root.querySelector('#staffHintPop');
        if (!dot || !pop) return;
        const hide = () => { pop.hidden = true; pop.textContent = ''; dot.classList.remove('is-held'); };
        const show = ev => {
            if (ev.button !== undefined && ev.button > 0) return;
            ev.preventDefault(); ev.stopPropagation();
            if (dot.setPointerCapture && ev.pointerId != null) { try { dot.setPointerCapture(ev.pointerId); } catch (e) {} }
            const txt = staffBudgetHintText();
            if (!txt) { hide(); return; }
            pop.textContent = txt;
            pop.hidden = false;
            dot.classList.add('is-held');
        };
        const onVis = () => { if (document.hidden) hide(); };
        dot.addEventListener('pointerdown', show);
        dot.addEventListener('pointerup', hide);
        dot.addEventListener('pointercancel', hide);
        dot.addEventListener('lostpointercapture', hide);
        window.addEventListener('pointerup', hide);
        window.addEventListener('pointercancel', hide);
        window.addEventListener('blur', hide);
        document.addEventListener('visibilitychange', onVis);
        staffHintCleanup = () => {
            hide();
            window.removeEventListener('pointerup', hide);
            window.removeEventListener('pointercancel', hide);
            window.removeEventListener('blur', hide);
            document.removeEventListener('visibilitychange', onVis);
        };
    }

    function render() {
        const main = document.getElementById("v2Viewport");
        if (!main) return;
        stopPhotoIntro();
        photoQuestion = '';
        // 구성을 마친 공간이 없으면 최종 제안 대신 공간 화면으로
        if (state.step === "7-Final-Dossier" && !state.roomsCart.some(r => r.isConfigured)) state.step = "1-Space";
        // 121번: 공간이 없어도 빈 공간 화면을 그대로 보여 줌("+ 공간 추가"부터). 뒤로 가기는 첫 화면으로만
        if (state.step === "1-Space" && state.roomsCart.length === 0) {
            stepHistory.length = 0;
            stepHistory.push({ step: "0-Welcome", idx: 0 });
            updatePrevButtonVisibility();
        }

        // 스크롤 위치 기억 (48번): 1-Space 한 톤 조절이나 화면 갱신 시 스크롤이 맨 위로 튀는 현상 방지
        const prevRightScroll = (state.step === "1-Space") ? (document.querySelector('.dos-right')?.scrollTop || 0) : 0;
        const prevStageScroll = (state.step === "1-Space") ? (document.querySelector('.dos-stage')?.scrollTop || 0) : 0;
        const prevMsrScroll = (state.step === "1-Space-Edit") ? (document.querySelector('.msr-stage')?.scrollTop || 0) : 0;

        const currentCust = getClientName();
        // "수정"으로 들어온 공간: 지난번에 고른 답을 색 빠진 회색으로 표시 (새 공간에는 표시 없음. 주황·빛 테두리는 "추천" 전용). 누를 수는 있음
        const prevAns = (state.editingRoom && state.editingRoom.prev) || null;
        const was = (key, val) => (prevAns && prevAns[key] === val) ? ' was-picked' : '';
        let html = '<div class="w-full h-full flex flex-col items-center justify-center stage-transition" style="min-height: 100vh; width: 100vw; background: #f7f5f1;">';

        switch (state.step) {
            // [시작 화면] 앱을 열거나 새 상담일 때. 버튼 하나만 있고, 누르면 로고 모션 → 첫 화면
            case "0-Start":
                html += '<div class="ambient-stage ask-stage wel-stage">';
                html += '<button type="button" class="txt-cta font-serif-kr" onclick="window.concierge.openWelcome()">시작하기</button>';
                html += todayPickHtml();      // 311번: 오늘 예정인 곳(서버가 없으면 빈 글자)
                html += '</div>';
                if (window.redamToday) window.redamToday.ensure();      // 311번
                break;

            // [Step 0: 첫 화면] 고객명·연락처만 받음. 공간이 없으면 "상담 시작"이 바로 공간 종류 질문으로 넘어감
            case "0-Welcome": {
                const esc = v => String(v || '').replace(/"/g, '&quot;');
                html += '<div class="ambient-stage ask-stage wel-stage">';
                html += '<h1 class="wel-brand font-serif-kr" data-staff-hold>' + redamLogoSVG() + '</h1>';
                html += '<p class="wel-sub font-serif-kr">빛을,<br>다시 담습니다</p>';
                html += `<input type="text" id="cName_ui" class="wel-input font-serif-kr" value="${esc((document.getElementById('custName') || {}).value)}" placeholder="성함" oninput="window.concierge.setClientName(this.value)">`;
                html += `<input type="tel" id="cPhone_ui" class="wel-input font-serif-kr" inputmode="numeric" autocomplete="off" value="${esc((document.getElementById('custPhone') || {}).value)}" placeholder="연락처" oninput="window.concierge.setClientPhone(this)">`;
                html += `<button type="button" class="txt-cta wel-go font-serif-kr" onclick="window.concierge.beginConsult()">${state.roomsCart.length ? '상담 이어가기' : '상담 시작'}</button>`;
                html += '</div>';
                break;
            }

            // [우리 집 취향 ① 커튼 느낌 (117번)] 집에 한 번. 글 질문 화면 틀 그대로. "이 공간만 다르게"로 오면 그 공간 값으로
            case "0.5-House-Taste": {
                const t = tasteNow(), forRoom = tasteRoom();
                const wasT = v => t.pres === v;
                const opts = [
                    { label: '넓어 보이게요', on: "window.concierge.pickTaste('pres', 'calm')", was: wasT('calm') },
                    { label: '차분하게요', on: "window.concierge.pickTaste('pres', 'weight')", was: wasT('weight') },
                    { label: '포인트 있게요', on: "window.concierge.pickTaste('pres', 'point')", was: wasT('point') }
                ];
                // 120번: 포인트는 공간마다(집 전체 구성 화면의 [포인트]) → 집 질문에는 공간이 하나뿐일 때만. 겉지·블라인드가 없으면(속지만) 숨김
                const frP = forRoom && state.roomsCart.find(r => r.id === state.editingRoomId);
                const canPoint = frP ? canPointRoom(frP) : (state.roomsCart.length <= 1 && (houseHas('drape') || houseHas('blind')));
                if (!canPoint && !wasT('point')) opts.pop();
                // 119번: 질문 글은 들어가는 것에 맞춤 (블라인드만이면 "블라인드는", 둘 다면 "커튼과 블라인드는")
                const subj = (c, b) => c && b ? '커튼과 블라인드는' : (b ? '블라인드는' : '커튼은');
                const fr = forRoom && state.roomsCart.find(r => r.id === state.editingRoomId);
                const q = forRoom
                    ? `${forRoom.name} ${fr && planHas(fr, 'blind') ? '블라인드는' : '커튼은'} 어떤 분위기가 좋으세요?`
                    : `${subj(houseHas('sheer') || houseHas('drape'), houseHas('blind'))} 어떤 분위기가 좋으세요?`;
                html += askStage(q, '', opts);
                break;
            }

            // [우리 집 취향 ② 겉지 결 (117번)] 사진 화면 틀(속지 느낌·블라인드 종류와 같음). 접사 사진은 기기에만, 없으면 색 질감
            case "0.6-House-Tex": {
                const t = tasteNow(), wasX = v => t.tex === v ? ' was-picked' : '';
                html += '<div class="bookmark-stage">';
                html += stepHead(tasteRoom() ? `${state.editingRoom.name} 겉커튼은 어떤 질감이 좋으세요?` : '겉커튼은 어떤 질감이 좋으세요?');
                html += '<div class="bookmark-canvas" style="--items-count: 3;">';
                html += renderBookmarkCard("매끈한", "", "", texBg('tex_smooth', SOLID_TEXTURES.coolWhite), function() { window.concierge.pickTaste('tex', 'smooth'); }, 'vdesc' + wasX('smooth'));
                html += renderBookmarkCard("짜임이 보이는", "", "", texBg('tex_texture', SOLID_TEXTURES.oak), function() { window.concierge.pickTaste('tex', 'texture'); }, 'vdesc' + wasX('texture'));
                html += renderBookmarkCard("도톰한", "", "", texBg('tex_fluffy', SOLID_TEXTURES.l1), function() { window.concierge.pickTaste('tex', 'fluffy'); }, 'vdesc' + wasX('fluffy'));
                html += '</div></div>';
                break;
            }

            // [Step 1.5: 9종 공간 선택] (151번)
            case "1.5-Room-Type":
                if (window.redamVisit) window.redamVisit.ask();      // 245번
                html += askStage('어느 공간의 창인가요?', '', [
                    { label: '거실', on: "window.concierge.chooseRoomType('거실')" },
                    { label: '안방', on: "window.concierge.chooseRoomType('안방')" },      // 151번: '방'을 셋으로
                    { label: '작은방', on: "window.concierge.chooseRoomType('작은방')" },
                    { label: '아이방', on: "window.concierge.chooseRoomType('아이방')" },
                    { label: '서재', on: "window.concierge.chooseRoomType('서재')" },
                    { label: '주방', on: "window.concierge.chooseRoomType('주방')" },
                    { label: '알파룸', on: "window.concierge.chooseRoomType('알파룸')" },
                    { label: '드레스룸', on: "window.concierge.chooseRoomType('드레스룸')" },
                    { label: '베란다', on: "window.concierge.chooseRoomType('베란다')" }
                ], { top: phoneSizeChipsHtml() });      // 245번: '폰에서 잰 크기' 칩
                break;

            // [공간 추가 ② 크기] 실측 화면 모양 (옵션은 원단을 고른 뒤 마무리에서)
            case "1.6-Add-Size": {
                const d = state.editingRoom;
                if (!d.sizeMode) d.sizeMode = 'full';
                const isPart = d.sizeMode === 'part';
                const curW = isPart ? (d.partWidth != null ? d.partWidth : d.width) : (d.spaceWidth != null ? d.spaceWidth : d.width);
                const curH = isPart ? (d.partHeight != null ? d.partHeight : d.height) : (d.spaceHeight != null ? d.spaceHeight : d.height);

                // 시안대로 (73번): 제목·"숫자를 누르면 직접 입력" 없이 커다란 숫자 두 칸, 전체/부분은 오른쪽 위 선택지
                html += '<div class="msr-stage">' + progHtml();
                html += '<div class="msr-mode-switch" role="tablist" aria-label="크기 측정 모드">' +
                    `<button type="button" class="msr-mode-btn font-serif-kr ${!isPart ? 'is-active' : ''}" onclick="window.concierge.setSizeMode('full')">전체</button>` +
                    `<button type="button" class="msr-mode-btn font-serif-kr ${isPart ? 'is-active' : ''}" onclick="window.concierge.setSizeMode('part')">부분</button>` +
                    '</div>';
                if (isPart && ((d.spaceWidth || d.width) > 0 || (d.spaceHeight || d.height) > 0)) {
                    html += `<p class="msr-space-ref font-serif-kr">공간 전체 크기: <b>${d.spaceWidth || d.width || 0} × ${d.spaceHeight || d.height || 0}cm</b></p>`;
                }
                if (d.phoneSize) html += '<p class="msr-space-ref font-serif-kr">실측한 값</p>';      // 245번
                html += '<div class="msr-grid">' +
                    msrBoxHtml('width', '가로', curW) +
                    msrBoxHtml('height', '높이', curH) +      // 303번: 결정 #413
                    '</div>'; // 41번, 43번
                html += paneBlockHtml(d);      // 216번
                html += '<button type="button" class="msr-add font-serif-kr" onclick="window.concierge.addRoomColor()">다음 →</button>';
                html += '</div>';
                break;
            }

            // [공간 추가 ③ 색, 두 번째 공간부터] 이 집의 기본 색과 같은지. 다른 부분만 다시 잼
            case "1.7-Add-Same": {
                const hc = houseColor();
                const wf = (k, c, part) => `<div class="dos-wfrow"><span class="dos-wfk">${k}</span><i style="background:${c ? c.hex : HATCH}"></i><span class="dos-wfn">${c ? measuredName(part, c) : '아직 측정하지 않았습니다'}</span>${hexCode(c && { hex: c.hex, src: 'measured' })}</div>`;
                const extra = (hc ? `<div class="ask-house"><span class="ask-house-k">기본 벽·바닥 색</span>${wf('벽', hc.wall, 'wall')}${wf('바닥', hc.floor, 'floor')}</div>` : '') + dirPickerHtml();      // 창 방향은 공간마다 (이어받지 않음)
                // 146번: 처음 잰 공간 하나가 아니라 앞서 담은 공간 중에서 고름 ("○○과 같아요", 최근 공간부터 4곳)
                const refs = state.roomsCart.filter(r => r.measuredColor && (r.measuredColor.wall || r.measuredColor.floor)).slice().reverse().slice(0, 4);
                if (refs.length) {
                    const nm = s => String(s || '').replace(/</g, '&lt;');
                    const rows = refs.map(r => `<div class="ask-house"><span class="ask-house-k">${nm(r.name)}</span>${wf('벽', r.measuredColor.wall, 'wall')}${wf('바닥', r.measuredColor.floor, 'floor')}</div>`).join('');
                    html += askStage('어느 공간과 벽·바닥이 같으신가요?', '', refs.map((r, i) => (
                        { label: `${nm(withGwa(r.name))} 같아요`, rec: i === 0, on: `window.concierge.finishAddRoom('room', null, ${r.id})` }))
                        .concat([
                            { label: '모두 달라요', on: "window.concierge.measureNewRoom('both')" },
                            { label: '나중에 측정할게요', quiet: true, on: "window.concierge.finishAddRoom('none')" }
                        ]), { extra: rows + dirPickerHtml() });
                    break;
                }
                html += askStage('앞 공간과 벽·바닥이 같으신가요?', '', [
                    { label: '같아요', rec: true, on: "window.concierge.finishAddRoom('house')" },
                    { label: '벽만 달라요', on: "window.concierge.measureNewRoom('wall')" },
                    { label: '바닥만 달라요', on: "window.concierge.measureNewRoom('floor')" },
                    { label: '둘 다 달라요', on: "window.concierge.measureNewRoom('both')" },
                    { label: '나중에 측정할게요', quiet: true, on: "window.concierge.finishAddRoom('none')" }
                ], { extra });
                break;
            }

            // [창 방향 (35번)] 첫 공간에서 색을 못 쟀을 때(공간 추가) · "이렇게 들었어요"에서 방향 줄을 눌렀을 때
            case "1.8-Add-Dir": {
                const ed = state.editingRoom;
                html += '<div class="ambient-stage ask-stage">' + progHtml();
                html += '<h2 class="q-title font-serif-kr">빛은 어느 쪽에서 들어오나요?</h2>';
                html += dirPickerHtml(true);
                html += `<button type="button" class="txt-cta font-serif-kr home-go" onclick="window.concierge.dirDone()">${ed.addDraft ? `${ed.name} 담기` : '다음'}</button>`;
                html += '</div>';
                break;
            }

            // [Step 2-0: 앞 공간과 같은 바닥·벽인지 (두 번째 공간부터)]
            case "2-Base-Copy": {
                const src = copySourceRoom();
                const sp = src && { floor: roomPart(src, 'floor'), wall: roomPart(src, 'wall') };
                const srcDesc = src ? [sp.floor ? `바닥 ${sp.floor.name}` : (FLOOR_NAMES[src.floorTone] && `바닥 ${FLOOR_NAMES[src.floorTone]}`),
                    sp.wall ? `벽 ${sp.wall.name}` : (WALL_NAMES[src.wallTone] && `벽 ${WALL_NAMES[src.wallTone]}`)].filter(Boolean).join(' / ') : '';
                html += askStage(src ? `${withGwa(src.name)} 바닥·벽이 같으신가요?` : '바닥·벽을 골라 주세요', srcDesc, [
                    { label: '네, 같아요', on: 'window.concierge.copyBaseFromPrev(true)' },
                    { label: '아니요, 새로 고를게요', on: 'window.concierge.copyBaseFromPrev(false)' }
                ]);
                break;
            }

            // [Step 2-1: 바닥재 진단]
            case "2-Base-Floor":
                html += '<div class="bookmark-stage">';
                html += stepHead(roomTopic(state.editingRoom) ? `${state.editingRoom.name}의 바닥과 가장 비슷한 색을 골라 주세요` : '커튼 색을 맞추기 위해, 바닥과 가장 비슷한 색을 골라 주세요');      // 152번
                html += '<div class="bookmark-canvas" style="--items-count: 4;">';
                html += renderBookmarkCard(FLOOR_NAMES.warm, "", "", SOLID_TEXTURES.oak, function() { window.concierge.selectFloorTone('warm'); }, 'vdesc' + was('floorTone', 'warm'));
                html += renderBookmarkCard(FLOOR_NAMES.cool, "", "", SOLID_TEXTURES.tile, function() { window.concierge.selectFloorTone('cool'); }, 'vdesc' + was('floorTone', 'cool'));
                html += renderBookmarkCard(FLOOR_NAMES.neutral, "", "", SOLID_TEXTURES.neutral, function() { window.concierge.selectFloorTone('neutral'); }, 'vdesc' + was('floorTone', 'neutral'));
                html += renderBookmarkCard(FLOOR_NAMES.deep, "", "", SOLID_TEXTURES.walnut, function() { window.concierge.selectFloorTone('deep'); }, 'vdesc' + was('floorTone', 'deep'));
                html += '</div></div>';
                break;

            // [Step 2-2: 벽지 진단]
            case "2-Base-Wall":
                html += '<div class="bookmark-stage">';
                html += stepHead(state.editingRoom && state.editingRoom.editOnly ? '벽과 가장 비슷한 색을 골라 주세요' : (roomTopic(state.editingRoom) ? `${state.editingRoom.name}의 벽과 가장 비슷한 색도 골라 주세요` : '벽과 가장 비슷한 색도 골라 주세요'));      // 152번
                html += '<div class="bookmark-canvas" style="--items-count: 4;">';
                html += renderBookmarkCard(WALL_NAMES.warm, "", "", SOLID_TEXTURES.cream, function() { window.concierge.selectWallTone('warm'); }, 'vdesc' + was('wallTone', 'warm'));
                html += renderBookmarkCard(WALL_NAMES.cool, "", "", SOLID_TEXTURES.coolWhite, function() { window.concierge.selectWallTone('cool'); }, 'vdesc' + was('wallTone', 'cool'));
                html += renderBookmarkCard(WALL_NAMES.neutral, "", "", SOLID_TEXTURES.greige, function() { window.concierge.selectWallTone('neutral'); }, 'vdesc' + was('wallTone', 'neutral'));
                html += renderBookmarkCard(WALL_NAMES.deep, "", "", SOLID_TEXTURES.walnut, function() { window.concierge.selectWallTone('deep'); }, 'vdesc' + was('wallTone', 'deep'));
                html += '</div></div>';
                break;

            // [빛 가림: 모든 공간에서 (117번)]
            case "2-Base-Block": {
                // 공간에 들어와 처음 묻는 질문 (117번): 위에 이 공간의 벽·바닥 확인 칩 (예전 빛 질문 자리에서 옮김 — 다르면 바닥·벽 카드로 고침)
                const ed = state.editingRoom, wall = roomPart(ed, 'wall'), floor = roomPart(ed, 'floor');
                const part = (k, p) => `<span class="rc"><i style="background:${p ? p.hex : HATCH}"></i>${k} <b>${p ? p.name : '아직 측정하지 않았습니다'}</b></span>`;
                // 133번(재검토 A3): 벽·바닥을 다 잰 공간은 이 줄을 뺌(사장님이 말로 하는 정보, 고칠 때는 중심 화면 "수정하기"). 못 잰 공간만 "카드로 고르기"를 남김
                const chip = (ed.askCards || ed.fixOne || (wall && floor)) ?'' : `<div class="room-chip">이 공간 ${part('벽', wall)}${part('바닥', floor)}`
                    + `<button type="button" onclick="window.concierge.fixRoomColors()">카드로 고르기</button></div>`;
                html += askStage(roomTopic(ed) ? `${roomTopic(ed)} 빛을 어느 정도 가릴까요?` : '빛은 어느 정도 가릴까요?', '', [      // 152번: 안방은 빛을…
                    { label: '들어와도 괜찮아요', on: "window.concierge.selectLightBlock('light')", was: was('lightBlock', 'light') },
                    { label: '적당히 가려 주세요', on: "window.concierge.selectLightBlock('soft')", was: was('lightBlock', 'soft') },
                    { label: '완전히 어둡게요', on: "window.concierge.selectLightBlock('dark')", was: was('lightBlock', 'dark') }
                ], { top: chip });
                break;
            }

            // [바깥 시선: 모든 공간에서 (117번)]
            case "2-Base-Privacy":
                html += askStage(roomTopic(state.editingRoom) ? `${roomTopic(state.editingRoom)} 바깥 시선을 어느 정도 가릴까요?` : '바깥 시선은 어느 정도 가릴까요?', '', [      // 152번
                    { label: '괜찮아요', on: "window.concierge.selectPrivacy('open')", was: was('privacy', 'open') },
                    { label: '조금 신경 쓰여요', on: "window.concierge.selectPrivacy('some')", was: was('privacy', 'some') },
                    { label: '많이 신경 쓰여요', on: "window.concierge.selectPrivacy('high')", was: was('privacy', 'high') }
                ]);
                break;

            // [속지 결 (117번): 집에서 처음 속지가 들어가는 공간에서 한 번. 답은 우리 집 취향(속지 결)에 저장 — 예전 속지 느낌 사진 그대로]
            case "2-Base-SheerFeel": {
                const fe = state.editingRoom && state.editingRoom.flow;      // 123번: 공간마다 물음 → 그 공간 답만 표시
                // 191번: 셋째 칸이 린넨으로. 옛 "도톰한" 답(cozy·thick)은 "짜임이 보이는" 칸에 회색 표시(188번 엔진도 결 있음으로 읽음)
                const hs0 = fe ? ({ smooth: 'smooth', textured: 'texture', cozy: 'texture', linen: 'linen', any: 'unknown' }[state.editingRoom.sheerFeel] || null) : houseTasteNow().sheer;
                const hs = hs0 === 'thick' ? 'texture' : hs0, wasS = v => hs === v ? ' was-picked' : '';
                html += '<div class="bookmark-stage">';
                html += stepHead(fe ? `${state.editingRoom.name} 속커튼은 어떤 질감이 좋으세요?` : '속커튼은 어떤 질감이 좋으세요?');
                html += `<button type="button" class="step-skip${wasS('unknown')}" onclick="window.concierge.selectSheerFeel('any')">잘 모르겠어요</button>`;
                html += '<div class="bookmark-canvas" style="--items-count: 3;">';
                html += renderBookmarkCard("매끈한", "", "", sheerFeelBg('feel_smooth', SOLID_TEXTURES.coolWhite), function() { window.concierge.selectSheerFeel('smooth'); }, 'vdesc' + wasS('smooth'));
                html += renderBookmarkCard("짜임이 보이는", "", "", sheerFeelBg('feel_textured', SOLID_TEXTURES.oak), function() { window.concierge.selectSheerFeel('textured'); }, 'vdesc' + wasS('texture'));
                html += renderBookmarkCard("린넨", "", "", sheerFeelBg('feel_linen', SOLID_TEXTURES.l1), function() { window.concierge.selectSheerFeel('linen'); }, 'vdesc' + wasS('linen'));      // 191번: 도톰한 → 린넨(린넨 소재만 추천)
                html += '</div></div>';
                break;
            }

            // [블라인드 종류 고르기: 블라인드 구성에서 한 번 (38-2)]
            case "2-Base-BlindKind":
                html += '<div class="bookmark-stage">';
                const bkAdv = blindAdvice(state.editingRoom);      // 274번: 권하는 종류 하나(카드 이름 아래 '권합니다' + 까닭 한 줄)
                html += stepHead(state.editingRoom && state.editingRoom.flow ? `${state.editingRoom.name}에는 어떤 블라인드가 좋으세요?` : '어떤 블라인드가 좋으세요?');      // 123번
                html += `<button type="button" class="step-skip${was('blindWant', 'any') ? ' was-picked' : ''}" onclick="window.concierge.selectBlindKind('any')">잘 모르겠어요</button>`;
                html += '<div class="bookmark-canvas" style="--items-count: 4;">';
                html += renderBookmarkCard("콤비", bkAdv && bkAdv.kind === 'combi' ? '추천' : "", "", blindBg('blind_combi', SOLID_TEXTURES.l1), function() { window.concierge.selectBlindKind('combi'); }, 'vdesc' + was('blindWant', 'combi'), bkAdv && bkAdv.kind === 'combi' ? bkAdv.why : '');      // 274번
                html += renderBookmarkCard("롤", bkAdv && bkAdv.kind === 'roll' ? '추천' : "", "", blindBg('blind_roll', SOLID_TEXTURES.coolWhite), function() { window.concierge.selectBlindKind('roll'); }, 'vdesc' + was('blindWant', 'roll'), bkAdv && bkAdv.kind === 'roll' ? bkAdv.why : '');      // 274번
                html += renderBookmarkCard("우드", "", "", blindBg('blind_wood', SOLID_TEXTURES.oak), function() { window.concierge.selectBlindKind('wood'); }, 'vdesc' + was('blindWant', 'wood'));
                html += renderBookmarkCard("알루미늄", "", "", blindBg('blind_alu', SOLID_TEXTURES.tile), function() { window.concierge.selectBlindKind('alu'); }, 'vdesc' + was('blindWant', 'alu'));
                html += '</div></div>';
                break;

            // [창 구성 (138번 중립)] 구성 사진 4칸 같은 폭, 앱이 권하지 않음(커튼 박스·설치 여건은 사장님이 현장에서 말로). 한 번 누르면 그것으로(137번)
            case "3-Config-Style": {
                const ed = state.editingRoom;
                html += '<div class="bookmark-stage">';
                html += stepHead(roomTopic(ed) ? `${roomTopic(ed)} 어떤 구성이 좋으세요?` : '어떤 구성이 좋으세요?');      // 안방은 / 거실은 (152번: roomTopic)
                const phComp = ed && ed.prev && ed.prev.comp && phoneCompOf(ed.name) === ed.prev.comp ? ed.prev.comp : null;      // 259번: 회색 칸이 폰에서 들은 구성이면 그 칸 이름 아래 작은 글자 한 줄
                // 233번: 색으로 고르기 입구 = 질문 줄 오른쪽 끝의 작은 글자('맡길게요'와 같은 모양). 사진은 네 칸 그대로. 길잡이에서 벽·바닥 잰 색으로 색 칸이 나올 때만
                if (ed && ed.flow && cz.colorPick && cz.colorPick.cfCan && cz.colorPick.cfCan()) html += '<button type="button" class="r-quiet cf-quiet" onclick="window.concierge.cfOpen()">색부터 볼게요</button>';
                html += '<div class="bookmark-canvas" style="--items-count: 4;">';
                [['double', 'comp_double', SOLID_TEXTURES.l1], ['sheer_only', 'comp_sheer', SOLID_TEXTURES.l2], ['drape_only', 'comp_drape', SOLID_TEXTURES.l3], ['blind_only', 'comp_blind', SOLID_TEXTURES.oak]].forEach(([k, ph, fb]) => {
                    html += renderBookmarkCard(COMP_NAMES[k], "", "", compBg(ph, fb), function() { window.concierge.chooseWindowComposition(k); },
                        was('comp', k).trim(), k === phComp ? '미리 말씀하신 구성' : '');      // 259번
                });
                html += '</div></div>';
                break;
            }

            // 228번: 색으로 고르기 — 장면 2 색 고르기 · 장면 3 이 색으로 할 수 있는 구성 (color-pick.js cfHtml)
            case "3.2-Color-Pick":
            case "3.3-Color-Comps": {
                html += (cz.colorPick && cz.colorPick.cfHtml && cz.colorPick.cfHtml()) || '';
                break;
            }

            // [Step 3.5: 감성 앰비언트 브릿지]
            case "3.5-Bridge": {
                const curItem = state.pendingItemQueue[state.currentItemIndex];
                const bw = state.editingRoom && state.editingRoom.blindWant;
                // 우드·알루미늄처럼 아직 목록에 없는 종류는 실물 샘플로 안내하고 바로 담음 (38-2)
                if (curItem.presetType === 'blind' && bw && bw !== 'any' && !hasBlindKindInPool(bw)) {
                    const kindName = (typeof BLIND_KIND_LABELS !== 'undefined' && BLIND_KIND_LABELS[bw]) || '선택하신';
                    const subText = bw === 'wood' ? '나무 무늬와 색은 창가에 직접 대 보고 고르시는 게 가장 정확합니다.'
                        : (bw === 'alu' ? '슬랫 두께와 색은 창가에 직접 대 보고 고르시는 게 가장 정확합니다.'
                        : '실제 샘플을 창가에 대 보며 어울리는 색을 골라 드립니다.');
                    html += '<div class="ambient-stage" onclick="window.concierge.proceedSampleBlind()">' + progHtml();
                    html += `<h2 class="q-title font-serif-kr">${kindName} 블라인드는<br>실물 샘플로 보여 드리겠습니다.</h2>`;
                    html += `<p class="q-sub font-serif-kr">${subText}</p>`;
                    html += '<button type="button" class="txt-cta font-serif-kr home-go" onclick="window.concierge.proceedSampleBlind()">이 공간에 담아 두기 →</button>'; // 42번
                    html += '</div>';
                    break;
                }
                // 189번: 속지·겉지는 새 화면(빛 한 장·색 한 장 → 열림 → 고름, color-pick.js). "고르고 있습니다"·포인트 방식 고르기를 거치지 않음. 블라인드·벽 바닥 색을 못 잰 겉지는 아래 옛 화면 그대로
                if (cz.colorPick && cz.colorPick.wants(curItem)) { html += cz.colorPick.html(); break; }
                const typeLabel = curItem.presetType === 'sheer' ? '속커튼' : (curItem.presetType === 'drape' ? '겉커튼' : '블라인드');
                // 120번: 포인트 공간의 겉지·블라인드는 "골랐습니다" 대신 기법부터 고름 (용어 그대로, 후보 있는 것만, 하나뿐이면 묻지 않음)
                const techs = pointTechsFor(curItem);
                if (techs.length > 1 && !state.seekNow) {
                    const ed = state.editingRoom;
                    // 146번: 방식을 누르면 설명(벽 색 + 그 방식의 원단 색 몇 개 + 쉬운 한 줄)을 보고 확정, 아니면 돌아감
                    const pv = state.pointPreview && techs.find(o => o.key === state.pointPreview);
                    if (pv && typeof pointTechPreview === 'function') {
                        const P = pointTechPreview(ed.measuredColor, curItem.presetType === 'blind' ? '블라인드' : '겉지', pv.key, 4, ed);      // 222번: 공간(창 방향)
                        // 직원 화면 색 기법(color-guide.js)의 방 그림을 떼어 옴: 벽·바닥은 이 공간에서 잰 색, 양쪽 커튼은 이 방식의 원단 색
                        const wall = (ed.measuredColor && ed.measuredColor.wall && ed.measuredColor.wall.hex) || '#EEE9E0';
                        const floor = (ed.measuredColor && ed.measuredColor.floor && ed.measuredColor.floor.hex) || '#B98A5E';
                        const room = c => `<svg class="pt-room" viewBox="0 0 240 120" aria-hidden="true"><rect width="240" height="96" fill="${wall}"/><rect y="96" width="240" height="24" fill="${floor}"/><rect x="80" y="18" width="80" height="62" fill="#cfe0ea"/><rect x="62" y="12" width="30" height="84" fill="${c}"/><rect x="148" y="12" width="30" height="84" fill="${c}"/></svg>`;
                        const strip = !P.hexes.length ? '' : `<div class="pt-show">${room(P.hexes[0])}${P.hexes.length > 1 ? `<div class="pt-chips">${P.hexes.map(h => `<span class="pt-chip" style="background:${h}"></span>`).join('')}</div><span class="pt-cap">이 방식으로 고를 수 있는 색</span>` : ''}</div>`;
                        html += askStage(P.term, P.say, [
                            { label: '이 색으로 할게요', rec: true, on: `window.concierge.pickPointTech('${pv.key}')` },
                            { label: '다른 색 보기', quiet: true, on: "window.concierge.previewPointTech('')" }
                        ], { extra: strip });
                        break;
                    }
                    html += askStage('포인트는 어떤 색으로 할까요?', '', techs.map(o => (
                        { label: o.term, extra: askSwatch(typeof pointTechPreview === 'function' ? ((pointTechPreview(ed.measuredColor, curItem.presetType === 'blind' ? '블라인드' : '겉지', o.key, 3, ed) || {}).hexes || []) : []), on: `window.concierge.previewPointTech('${o.key}')`, was: ed.pointTech === o.key }))      // 306번: 색 네모
                        .concat([{ label: '맡길게요', quiet: true, on: "window.concierge.pickPointTech('')", was: ed.pointTech === null && ed.pointAsked }]));
                    break;
                }
                if (techs.length === 1) state.editingRoom.pointTech = techs[0].key;
                // 140번(B-6): "골랐습니다" + "찾는 중"을 한 화면으로. 들어오자마자 사진을 받고, 다 되면 제목이 "골랐습니다"로
                html += '<div class="ambient-stage fab-seek-stage" id="fabSeekStage" role="status" onclick="window.concierge.proceedToFabricQueue()">' + progHtml();
                html += `<h2 class="q-title font-serif-kr">이 공간의 빛과 색에 맞춰<br><span class="fab-seek-what">${typeLabel}${typeLabel === '블라인드' ? '를' : '을'} 고르고 있습니다</span></h2>`;
                html += seekChipsHtml();
                html += '<p class="q-sub fab-seek-sub font-serif-kr">바닥·벽의 색과 들어오는 햇빛을 보고 있습니다</p>';
                // 143번: "원단 보기" 버튼 없이 다 고르면 저절로 넘어감 (첫 칸도)
                html += '</div>';
                break;
            }

            // [Step 4: 실제 FABRIC_DB 기반 원단 3종 쇼케이스]
            case "4-Fabric-Queue":
                // 벽·바닥 둘 다 잰 색값이 없으면 추천하지 않고 다시 재기 안내 (92번: 카드로만 고른 공간·재기 실패는 추측하지 않음)
                if (!roomHasLab(state.editingRoom)) {
                    const mc0 = (state.editingRoom && state.editingRoom.measuredColor) || {};
                    const need = ['wall', 'floor'].filter(p => !(mc0[p] && typeof mc0[p].L === 'number'));
                    html += askStage('벽·바닥 색을 측정해야 원단을 추천해 드릴 수 있습니다', '', need.map(p => (
                        { label: p === 'wall' ? '벽 색 측정' : '바닥 색 측정', on: `window.concierge.measureForFabric('${p}')` }))
                        .concat([{ label: '나중에 측정할게요 · 실물 샘플로', quiet: true, on: 'window.concierge.proceedSampleBlind(true)' }]));      // 161번 · 177번: 블라인드도 커튼도 실물 견본으로 견적까지
                    break;
                }
                const { queueItem, targetCategory, showcaseList } = cz.fabricShowcase();
                state.colorPick = state.colorPick || {};
                if (!showcaseList.length) {      // 잰 색값이 있는 원단이 없으면 추천하지 않음 (92번)
                    html += askStage('추천할 원단을 준비하고 있습니다', '원단 샘플로 함께 보여 드리겠습니다.', []);
                    break;
                }

                const anyColors = showcaseList.some(e => e.best.ranked.length > 1);
                html += '<div class="bookmark-stage">';
                // 160번: 포인트 자리인데 또렷한 색 후보가 하나도 없으면 사실대로 (무게감은 빼고). 155번 위 띠에 이 줄이 나옴
                const effPt = cz.roomWithTaste(state.editingRoom);
                const noPoint = targetCategory !== '속지' && typeof colorPlanMode === 'function' && colorPlanMode(effPt, targetCategory) === 'point'
                    && effPt.colorAccent !== 'value' && !showcaseList.some(e => e.fit);
                html += stepHead(noPoint ? '이 공간에 맞는 또렷한 색 원단이 지금은 없어, 차분한 색 중에서 골라 주세요' : '마음에 드는 원단을 눌러 주세요', ''); // 42번: 사족 설명 제거
                // (104 · 137번 원단 카드마다의 작은 창 그림은 결정 #692로 걷음)
                html += `<div class="bookmark-canvas" style="--items-count: ${Math.max(1, showcaseList.length)};">`;
                state.fabPanelCount = showcaseList.length;      // 마지막 칸에 Re.dam 표시를 넣기 위해
                // 138번: 원단 차이 한 줄은 세 원단을 나란히 보고 정함 (처음 색은 어울리는 색 첫째)
                state.fabDiffSet = showcaseList.map(e => Object.assign(Object.create(e.f), { id: e.f.id, __pick: cz.colorDeckOrder(e.best)[0] || '' }));
                showcaseList.forEach((entry, idx) => {
                    const f = entry.f, best = entry.best;
                    const order = cz.colorDeckOrder(best);
                    const pick = state.colorPick[f.id] || order[0] || '';
                    html += `<div class="fab-panel" data-fab="${f.id}" data-idx="${idx}">${cz.fabricCardHtml(f, best, idx, pick, queueItem, targetCategory)}</div>`;
                });
                html += '</div>';

                html += '</div></div>';
                break;

            // [Step 5: 창 크기 입력] 질문 화면과 같은 분위기: 평평한 바탕 · 큰 명조 숫자 · 가는 선 · 밑줄 글자 버튼
            case "6-Measure": {
                const curRoom = state.editingRoom;
                const hasSheer = curRoom.items.some(i => i.presetType === 'sheer');
                const hasDrape = curRoom.items.some(i => i.presetType === 'drape');
                const hasCurtain = hasSheer || hasDrape;
                html += '<div class="msr-stage">';
                html += '<div class="msr-grid">';
                html += msrBoxHtml('width', '가로', curRoom.width); // 41번 · 73번
                html += msrBoxHtml('height', '높이', curRoom.height);      // 303번: 결정 #413
                html += '</div>';

                if (hasCurtain) html += finishOptsHtml(curRoom);      // 139번: 마무리 화면과 같은 줄 모양

                html += `<button type="button" class="msr-add font-serif-kr" onclick="window.concierge.commitRoomCart()">${curRoom.name}에 추가</button>`;
                html += '</div>';
                break;
            }

            // [마무리(옵션)] 원단을 고른 뒤: 크기는 공간 추가 때 적었으므로 옵션만 (실측 화면의 옵션 글자 모양 그대로) → "○○ 마치기" → 중심 화면
            case "6-Finish": {
                const curRoom = state.editingRoom;
                const band = cz.colorPick ? cz.colorPick.finishHtml(curRoom) : '';      // 189번 A안: 정해진 속지·겉지 띠가 오른쪽에 남고, "○○ 마치기 →"는 띠 안에
                html += '<div class="msr-stage msr-finish' + (band ? ' cp-has-band' : '') + (band.indexOf('cp-fin-wide') >= 0 ? ' cp-fin-wide-on' : '') + '">' + progHtml();      // 260번: 공간 그림이 든 넓은 띠
                // 옵션은 처음부터 들어가 있음 → "이렇게 마무리" + 줄마다 빼기/넣기, 밑단은 시접/리드밴드 (139번)
                html += '<h2 class="msr-title font-serif-kr">이렇게 마무리해 드립니다</h2>';
                if (curRoom.items.some(i => i.presetType === 'sheer' || i.presetType === 'drape')) html += finishOptsHtml(curRoom);      // 273번: 블라인드만이면 옵션 줄이 없음(빈 목록 안 그림)
                if (!band) html += `<button type="button" class="msr-add font-serif-kr" onclick="window.concierge.commitRoomCart()">${curRoom.name} 마치기</button>`;
                html += '</div>' + band;
                break;
            }

            // [Step 1: 중심 화면] 처음부터 끝까지 쓰는 화면 (금액·시공비 없음). 시작과 끝이 같은 모양: 빈 띠·빈 칸으로 시작해 상담할수록 채워짐
            // 평평한 바탕 · 가는 선 · 명조 글자 · 각진 색 칸 · 밑줄 글자 버튼 (둥근 카드·그림자·색 버튼 없음)
            case "1-Space":
                if (window.redamVisit) window.redamVisit.ask();      // 245번: 불러온 상담 · 직원 화면에서 넣은 번호도 (같은 번호는 1분 안에 다시 안 물음)
                html += cz.spaceHtml(currentCust);
                break;

            // [중심 화면 › 수정하기] 크기와 벽·바닥 색만 고침 (고른 원단은 그대로)
            case "1-Space-Edit":
                html += cz.spaceEditHtml();
                break;

            // [다음 공간] 268번(결정 #419): 짓기로 만든 공간을 마친 뒤 — 폰에서 잰 공간 중 남은 것을 고르면 다시 짓기부터, 다 마쳤으면 최종 제안. 뒤에는 방금 마친 방(buildBg)
            case "1.9-Next-Room": {
                const nm = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
                const done = new Set(state.roomsCart.map(r => r.name));
                const left = phoneMeasures().map((m, i) => ({ m, i })).filter(x => !done.has(x.m.이름));
                const top = `<p class="next-done font-serif-kr">${nm(state.nextFrom)} · 마쳤습니다</p>`;
                const more = label => [{ label, quiet: true, on: "window.concierge.goStep('1.5-Room-Type')" }, { label: '공간 목록 보기', quiet: true, on: "window.concierge.goStep('1-Space')" }];
                if (left.length) html += askStage('다음은 어느 공간을 볼까요?', '', left.map((x, k) => ({ label: nm(x.m.이름), extra: `<span class="next-size">${phoneSizeText(x.m)}</span>`, rec: k === 0, on: `window.concierge.choosePhoneSize(${x.i})` })).concat(more('다른 공간 추가')), { top });
                else html += askStage('이제 최종 제안을 보시겠어요?', '', [{ label: '최종 제안 보기', rec: true, on: 'window.concierge.goToCheckout()' }].concat(more('공간 더 추가')), { top });
                break;
            }

            // [Step 7: 최종 제안 = 통합 에디토리얼 룩북 (76번)]
            // 가로·세로 모두 액자 비례 미니멀 조각보 표지(100dvh) → 공간의 색과 빛 → 공간별 완결형 쇼룸 시트 → 호텔 인보이스 견적서로 이어 읽음
            case "7-Final-Dossier": {
                if (lastRenderedStep !== "7-Final-Dossier") cz.resetFinalPage();
                html += '<div class="fin-stage"><div class="fin-ed" id="finEditorial"></div></div>';
                break;
            }
        }

        clearStaffHintListeners();      // 400번: 화면 전환 시 이전 힌트 리스너 정리
        const showStaffHint = (state.step === "1-Space" || state.step === "1.9-Next-Room");
        if (showStaffHint) html += staffBudgetHintHtml();
        html += '</div>';
        main.innerHTML = html;
        if (showStaffHint) bindStaffBudgetHint(main);
        // 247번: 앞뒤 방향 표시. 앱을 켠 첫 그림 · 사진 화면(143번) · 첫 화면 · 최종 제안은 지금처럼
        if (pageDir && lastRenderedStep !== null && !PHOTO_STEPS.includes(state.step) && !PAGE_TURN_SKIP.includes(state.step) && main.firstElementChild) main.firstElementChild.classList.add(pageDir === 'back' ? 'go-back' : 'go-next');
        pageDir = null;
        lastRenderedStep = state.step;
        // 뒤로 가기 · 사진 화면 (73번): 사진 띠 이름은 모두 같은 크기 → 가장 긴 이름이 들어가도록 띠 높이만 맞춤. 앞으로 왔으면 안내 장면부터
        const photo = PHOTO_STEPS.includes(state.step);
        syncBack(photo);
        if (cz.colorPick) cz.colorPick.after();      // 189번: 새 원단 화면의 사진·밀기·띠 움직임·뒤로 글자색
        if (state.step === "6-Finish") finStillGo();      // 260번: 마무리 화면의 공간 그림
        if (cz.colorPick && cz.colorPick.cfAfter) cz.colorPick.cfAfter();      // 228번: 색으로 고르기 화면의 뒤로 글자색
        if (photo) {
            // 138번: 띠 높이는 120px 하나(가로쓰기라 글자 길이로 늘리지 않음)
            if (introWant && photoQuestion) playPhotoIntro(photoQuestion);
        }
        introWant = false;
        // 140번: 원단 고르는 한 화면이면 바로 사진 받기 시작 (143번: 첫 칸도 저절로)
        const seekStage = document.getElementById('fabSeekStage');
        if (seekStage) {
            const cur = state.pendingItemQueue[state.currentItemIndex] || {};
            const label = cur.presetType === 'sheer' ? '속커튼' : (cur.presetType === 'drape' ? '겉커튼' : '블라인드');
            state.seeking = true;
            const open = () => seekToQueue();      // 161번
            try { cz.playFabricSeek(seekStage, label, state.currentItemIndex > 0, open, () => { state.seeking = false; }); }
            catch (e) { open(); }      // 문제가 생겨도 원단 화면은 열림
        } else state.seeking = false;
        // 스크롤 복원 (48번) · 491번: 6판 공간 화면 캔버스 · 레일 이벤트 바인딩
        if (state.step === "1-Space") {
            if (cz.afterSpaceRender) cz.afterSpaceRender();
            if (prevRightScroll) {
                const el = document.querySelector('.dos-right');
                if (el) el.scrollTop = prevRightScroll;
            }
            if (prevStageScroll) {
                const st = document.querySelector('.dos-stage');
                if (st) st.scrollTop = prevStageScroll;
            }
        }
        if (state.step === "1-Space-Edit" && prevMsrScroll) {
            const msr = document.querySelector('.msr-stage');
            if (msr) msr.scrollTop = prevMsrScroll;
        }
        if (state.step === "4-Fabric-Queue") {
            cz.bindColorDecks();     // 색상 카드 밀어 넘기기 연결
            // "찾는 중" 화면을 거치지 않고 열렸을 때(뒤로 가기 등): 사진 주소를 찾은 뒤 넣음
            main.querySelectorAll('.fabric-photo[data-pending]').forEach(img => {
                const id = img.getAttribute('data-id'), color = img.getAttribute('data-color') || '';
                cz.findPhoto(id, color).then(url => { if (!img.hasAttribute("data-pending")) return; img.removeAttribute("data-pending"); if (url) img.src = url; });      // 그사이 색을 바꿨으면 그대로 둠
            });
        }
        if (state.step === "7-Final-Dossier") {
            cz.renderFinalEditorial();
            const st = document.querySelector('.fin-stage');
            if (st && lastRenderedStep !== "7-Final-Dossier") st.scrollTop = 0;
        }
    }

    // 최종 제안(도록·조각보·쇼룸·종이 쪽 넘기기)은 final.js로 옮김 (130-4③). 여기서는 cz.이름(…)으로 부름(AI 할 일 #274)

    // 원단 고르는 화면(색상 덱·원단 카드·사진 주소·"찾는 중")은 fabric-pick.js로 옮김 (130-4②). 여기서는 cz.이름(…)으로 부름(AI 할 일 #274) — 오류를 삼키는 것만 남김:
    function seekChipsHtml(...a) { try { return cz.seekChipsHtml(...a); } catch (e) { return ''; } }

    function renderBookmarkCard(title, desc, tag, bgStyle, onClickFn, extraClass, note) {
        const id = "bk_" + Math.random().toString(36).substr(2, 9);
        // 사진 칸 모두(바닥·벽·결·블라인드·창 구성): 한 번 누르면 이름 위 점 + 나머지 옅게 → 0.25초 → 넘어감 (137번)
        setTimeout(() => {
            const el = document.getElementById(id);
            if (!el) return;
            el.onclick = () => pickThenGo(el, el.closest('.bookmark-canvas') || el.parentNode, '.bookmark-card', onClickFn);
        }, 0);

        // 138번: 띠 안 가로쓰기 — 1줄 이름(명조). 다른 사진 칸은 둘째 줄 없음
        return `<div id="${id}" class="bookmark-card lcard${extraClass ? ' ' + extraClass : ''}" style="width: 100%; height: 100%; cursor: pointer;">` +
            `<div class="bookmark-bg" style="background: ${bgStyle}; pointer-events: none;"></div>` +
            '<div class="bookmark-gradient fab-gradient" style="pointer-events: none;"></div>' +
            `<div class="fab-band"><div class="fab-hrow"><h3 class="fab-hname font-serif-kr">${title}</h3></div>` +
            (desc ? `<p class="fab-diff">${desc}</p>` : '') +
            (note ? `<p class="fab-note">${note}</p>` : '') +     // 차분한 작은 안내 (33번 속지만 밤 안내)
            '</div></div>';
    }

    // 로고 모션(INTRO_…·playIntro)은 intro.js로 옮김 (130-4①)
    // 311번(AI 할 일 #124): 시작 화면 '오늘 예정인 곳' — 줄에는 시간 · 상담/실측 · 단지만(손님과 같이 보는 화면). 서버 목록이 없으면 ''
    function todayPickHtml() {
        const t = window.redamToday && window.redamToday.now();
        if (!t) return '';
        const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const word = ({ '-1': '어제', '0': '오늘', '1': '내일' })[String(t.day)] || `${Number(t.date.slice(5, 7))}월 ${Number(t.date.slice(8, 10))}일`;
        let h = '<div class="today-pick">';
        h += `<div class="today-head"><button type="button" class="today-nav"${t.day <= -7 ? ' disabled' : ''} onclick="window.concierge.todayDay(-1)" aria-label="앞 날">‹</button><span>${word} 예정</span><button type="button" class="today-nav"${t.day >= 7 ? ' disabled' : ''} onclick="window.concierge.todayDay(1)" aria-label="다음 날">›</button></div>`;
        if (!t.list.length) h += `<p class="today-none">${word} 예정인 곳이 없어요</p>`;
        t.list.forEach(x => {
            h += `<button type="button" class="today-row${x.완료 ? ' is-done' : ''}${x.시험 ? ' is-test' : ''}" onclick="window.concierge.pickToday(${Number(x.일)})">`
                + `<b>${esc(x.때)}</b><span>${x.시험 ? '' : esc(x.갈래)}</span><span>${esc(x.곳)}</span></button>`;
        });
        return h + '</div>';
    }

    // 130-4: 나뉜 파일이 쓰는 이 파일의 상태·함수
    Object.assign(cz, { state, stepHistory, goToStep, render, syncToV1MasterRooms, fabricFillStyle, COMP_NAMES, roomPart, roomSize, roomComp, calculateV1ItemPrice, askedRoom, planHas, takeLine, putLine, swapLine, flowPeek, HATCH, hexCode, kindOf, houseColor, furCount, furLabelOf, dirPickerHtml, msrBoxHtml, getLiveDb, getLiveCategoryPool, roomHasLab, paneBlockHtml, askStage, compCardBg });      // 216번: paneBlockHtml · 220번: askStage · 228번: compCardBg(색으로 고르기 구성 카드)

    window.concierge = {
        // 저장 이미지가 화면 도록과 같은 조각보·쇼룸 시트를 그리도록 (80번, app.js buildTicketCanvases)
        // 직원 화면 "시험" 칸(fake-guest.js)이 고객 화면과 같은 원단 모음을 고르도록 꺼냄 (89번, 화면 변화 없음)
        cartCount: () => state.roomsCart.length,      // 301번: 원단 목록 잇기가 상담 중인지 봄
        categoryPool: cat => getLiveCategoryPool(cat),
        jogakbo: data => cz.buildJogakbo(data),      // 134번: 칸 목록 { cells: [{ x, y, w, h, hex }] } (16×10)
        showroomRows: data => cz.showroomRowsOf(data),
        start: function() {
            goToStep(state.roomsCart.length ? "1-Space" : "0-Start", false);
        },
        prevStep: function() {
            prevStep();
        },
        // 탭의 뒤로(app.js "뒤로 버튼"이 부름): 떠 있는 것(키패드 · 옵션 설명 · 모든 색 판)을 닫았으면 true
        closeTopLayer: function() {
            const pad = document.getElementById("v2VirtualKeypadSheet");
            if (pad && pad.classList.contains("active")) { hideKeypadDirectly(); return true; }
            if (state.step === "7-Final-Dossier" && cz.finalPageNow() > 0) { cz.setFinalPage(cz.finalPageNow() - 1); return true; }
            return cz.closeAllColors();
        },
        // "찾는 중" 화면이 떠 있으면 뒤로를 무시 (끝나면 원단 화면이 열림)
        isSeeking: function() { return !!state.seeking; },
        // 화면 왼쪽 위 ← 가 할 일이 있는지 (없으면 뒤로를 눌러도 아무 일도 없음)
        canGoBack: function() { return stepHistory.length > 0 || startBehind(); },      // 337번: 첫 화면 → 시작 화면
        goToSpaceCanvas: function() {
            goToStep("1-Space");
        },
        // 첫 화면 "상담 시작": 공간이 없으면 첫 공간 추가, 있으면 공간 화면으로 (119번)
        beginConsult: function() {
            // 119번: 취향은 구성을 정한 뒤 집에 한 번 묻고, 여기서는 공간 만들기부터
            // 121번: 공간이 없어도 먼저 빈 공간 화면으로 들어가 거기서 "+ 공간 추가"
            goToStep("1-Space");
        },
        // 취향 화면 답: 느낌 → 결 → (집이면) 공간으로 / (이 공간만이면) 구성 제안으로 돌아감 (117번)
        pickTaste: function(key, val) {
            if (state.editingRoom && state.editingRoom.fixOne) { fixDone(key, val); return; }      // 166번 (key: 'pres' | 'tex')
            const ed = state.editingRoom, forRoom = tasteRoom();
            if (forRoom) {
                const ht = ed.flow ? {} : houseTasteNow();      // 123번: 공간마다 묻는 길은 집 취향을 이어받지 않음
                if (!ed.ownTaste) { ed.ownTaste = true; ed.ownPres = ht.pres || null; ed.ownTex = ht.tex || null; }
                ed[key === 'pres' ? 'ownPres' : 'ownTex'] = val;
            } else if (typeof setHouseTaste === 'function') {
                setHouseTaste(key, val);
            }
            if (forRoom && ed.askTex) { ed.askTex = false; state.tasteFor = null; goToStep(stepAfterTaste(ed)); return; }      // 215번: 수정하기의 겉지 결 답 → 원단(블라인드면 종류)으로, 길잡이로 빠지지 않음
            if (forRoom) {
                saveOwnTaste(ed);
                state.tasteFor = null; flowNext(); return;      // 123번: 길잡이가 다음(결 → 원단)
            }
            // 119번: 길잡이가 다음(겉지 결은 겉지가 들어갈 때만). 121번: 중심 화면 "집 취향 수정"은 뺌
            flowNext();
        },
        // 시작 화면 "시작하기": 로고 모션이 화면을 덮은 뒤 그 아래에 첫 화면을 그려 둠 (뒤로가기로 시작 화면에 돌아오지 않음)
        // 311번: 시작 화면 '오늘 예정인 곳'에서 하나 고름 → 서버에서 그 손님 성함 · 연락처 → 채운 채 첫 화면(폰에서 잰 크기 · 사진도 바로 받음). 못 받으면 빈 첫 화면(직접 입력)
        pickToday: async function(id) {
            if (state.todayBusy) return;
            state.todayBusy = true;
            let g = null;
            try { g = window.redamToday ? await window.redamToday.pick(id) : null; } finally { state.todayBusy = false; }
            if (state.step !== "0-Start") return;      // 그사이 다른 화면으로 감
            if (g) {
                const n = document.getElementById('custName'), p = document.getElementById('custPhone');
                if (n) n.value = g.name;
                if (p) p.value = (typeof formatPhone === 'function') ? formatPhone(g.phone) : g.phone;
                if (window.redamVisit) window.redamVisit.ask();
            } else if (typeof showToast === 'function') showToast('손님 정보를 못 불러왔어요. 성함 · 연락처를 직접 넣어 주세요', 'info');
            window.concierge.openWelcome();
        },
        todayDay: function(step) {      // 311번: ‹ › 어제 · 내일 (앞뒤 7일)
            const t = window.redamToday && window.redamToday.now();
            if (t) window.redamToday.load(t.day + step);
        },
        openWelcome: function() {
            cz.playIntro(() => goToStep("0-Welcome", false));
        },
        // 앱을 다시 열어 진행 중이던 상담을 되살렸을 때: 시작 화면을 건너뛰고 첫 화면("상담 이어가기")으로
        resume: function() {
            goToStep("0-Welcome", false);
        },
        // 공간 화면·최종 제안의 홈 버튼: 첫 화면으로 가서 고객 정보를 고침 ("상담 이어가기"로 돌아옴)
        goHome: function() {
            goToStep("0-Welcome");
        },
        startNewRoomSelection: function() {
            goToStep("1.5-Room-Type");
        },
        // ---- 공간 추가: 공간 종류 → 크기 → 색 (사실은 먼저 채우고, 취향은 공간 안에서 고객이 고름) ----
        // 다 마칠 때까지는 공간 목록에 넣지 않음 (중간에 뒤로 나가면 아무것도 남지 않음)
        chooseRoomType: function(selectedName, baseName) {
            // 151번: 이름을 고친 공간이 있어도 겹치지 않게, 안 쓰인 가장 작은 번호 (안방 → 안방 2 → 안방 3)
            // 245번: baseName = 폰에서 잰 공간 이름(아들방 등, 칩에서 옴). 없으면 종류 이름 그대로
            const usedNames = new Set(state.roomsCart.map(r => r.name));
            const base = String(baseName || selectedName).trim() || selectedName;
            let displayName = base, nameNo = 2;
            while (usedNames.has(displayName)) displayName = `${base} ${nameNo++}`;
            state.buildAsk = false;      // 267번: 짓기를 마치면 builtRoom3D가 다시 켬(중간에 나간 짓기의 표시가 남지 않게)
            state.editingRoomId = null;
            state.editingRoom = {
                name: displayName, roomType: selectedName, addDraft: true,
                sizeMode: 'full', spaceWidth: 0, spaceHeight: 0, partWidth: 0, partHeight: 0,
                width: 0, height: 0, items: [], windowDir: []
            }; // 41번, 43번
            const pm = phoneMeasures().find(m => m.이름 === displayName);      // 245번: 같은 이름의 폰 실측이 있으면 크기를 미리 채움(보고 고치기만)
            if (pm) { applyPhoneSize(state.editingRoom, pm); applyPhoneExtras(state.editingRoom, pm); }      // 259번: 구성 · 창 방향 · 색도
            if (!buildRoom3D(pm)) goToStep("1.6-Add-Size");      // 263번: 입체 방에서 공간을 짓는다 — 입체 방이 없으면 예전 크기 화면
        },
        choosePhoneSize: function(i) {      // 245번: '폰에서 잰 크기' 칩 — 그 이름으로 공간, 종류는 실측의 '앱에서 고를 종류'(없으면 이름에서 짐작, 그래도 없으면 작은방)
            const m = phoneMeasures()[i];
            if (!m) return;
            const kind = ROOM_KINDS.includes(m.종류) ? m.종류 : (ROOM_KINDS.find(t => String(m.이름).includes(t)) || '작은방');
            window.concierge.chooseRoomType(kind, m.이름);
        },
        // 크기 다음 색: 집 기본 색이 아직 없으면 색 재기, 있으면 "앞 공간과 같나요?"
        addRoomColor: function() {
            if (!state.editingRoom || !state.editingRoom.addDraft) return;
            if (houseColor()) { goToStep("1.7-Add-Same"); return; }
            window.concierge.measureNewRoom('both');
        },
        measureNewRoom: function(parts) {
            const d = state.editingRoom;
            if (!d || !d.addDraft) return;
            const house = houseColor(), first = !house;
            openMeasure(d.name, parts, `${d.name} 담기`, first ? `다음 공간부터는 "${withGwa(d.name)} 같아요"만 누르시면 됩니다.` : '',
                function(mc) { window.concierge.finishAddRoom(first ? 'first' : (parts === 'both' ? 'measured' : parts), mc); },
                function() { if (first) goToStep("1.8-Add-Dir"); else window.concierge.finishAddRoom('none'); },      // 첫 공간을 못 재면 창 방향만 따로 물음 (두 번째부터는 "같나요?" 화면에 있음)
                house ? house.bridgeK : undefined, true,      // 둘 다 다시 잴 때 막대는 집 기본 비율부터 · 결과 아래 창 방향 (35번)
                first && d.room3d ? function() { if (state.editingRoom === d) buildRoom3D(d.buildPm, true); } : null);      // 343번: 지은 첫 공간의 색 재기에서 ← = 입체 방을 지은 그대로 다시 엶(전에는 공간 종류 고르기에 남아 지은 공간이 사라졌음)
        },
        // src: 'first'(첫 공간에서 잼 → 집 기본 색) · 'measured'(둘 다 다시 잼) · 'wall' · 'floor'(한쪽만 다시 잼) · 'house'(같아요) · 'none'(못 잼)
        finishAddRoom: function(src, mc, refId) {
            const d = state.editingRoom;
            if (!d || !d.addDraft) return;
            const house = houseColor();
            const ref = src === 'room' && state.roomsCart.find(r => r.id === refId);      // 146번: 고른 공간의 벽·바닥
            if (src === 'room' && !(ref && ref.measuredColor)) src = 'none';
            const isPart = d.sizeMode === 'part' && ((d.partWidth > 0) || (d.width > 0));
            const sW = Number(d.spaceWidth || d.width) || 0;
            const sH = Number(d.spaceHeight || d.height) || 0;
            const pW = Number(isPart ? (d.partWidth || d.width) : (d.width || sW)) || 0;
            const pH = Number(isPart ? (d.partHeight || d.height) : (d.height || sH)) || 0;      // 422번(결정 #679): 바닥 1cm 띄운 커튼 높이(d.height) 보존
            const room = {
                id: newRoomId(), name: d.name, roomType: d.roomType,
                sizeMode: isPart ? 'part' : 'full',
                spaceWidth: sW, spaceHeight: sH,
                width: pW, height: pH, // 41번, 43번
                panes: Pricing.cleanPanes(d.panes),      // 216번: 크기 화면에서 나눈 블라인드 (블라인드 품목을 만들 때 복사)
                floorTone: "warm", wallTone: "cool", lightLevel: "mid", mood: "soft_warm",
                isConfigured: false, curtains: [], subtotal: 0,
                colorSrc: src === 'first' ? 'measured' : (src === 'none' ? null : (src === 'room' ? 'house' : src)),
                windowDir: windowDirOf(d.windowDir)      // 색 단계에서 고른 창 방향 (35번, "같아요"여도 이어받지 않음)
            };
            if (src === 'first' || src === 'measured') setRoomColor(room, mc);
            else if (src === 'room') setRoomColor(room, withBridge(ref.measuredColor.wall, ref.measuredColor.floor, ref.measuredColor.bridgeK, null, ref.measuredColor.sash));      // 146번: "○○과 같아요"
            else if (src === 'house' && house) setRoomColor(room, withBridge(house.wall, house.floor, house.bridgeK, null, house.sash));      // "같아요": 비율 · 샷시도 첫 공간 것
            else if (src === 'wall' && mc) setRoomColor(room, withBridge(mc.wall, house && house.floor, house && house.bridgeK, mc.furniture, mc.sash || (house && house.sash)));
            else if (src === 'floor' && mc) setRoomColor(room, withBridge(house && house.wall, mc.floor, house && house.bridgeK, mc.furniture, mc.sash || (house && house.sash)));
            seedPhoneColor(room, d.phoneColor);      // 259번: 태블릿에서 못 잰(비어 있는) 벽·바닥·샷시는 폰에서 잰 색으로
            if (src === 'first' && room.measuredColor && (room.measuredColor.wall || room.measuredColor.floor || room.measuredColor.sash)) state.house = houseOf(room.measuredColor, room.id);
            if (d.phoneSizes) room.phoneSizes = d.phoneSizes;      // 265번: 커튼 · 블라인드 두 기본 크기(구성을 바꾸면 phoneSizeSwap)
            if (d.phoneComp && !room.planComp) { room.planComp = d.phoneComp; room.planPicked = true; room.compOk = false; }      // 259번: 폰에서 들은 구성 — 상품을 다 뺀 공간(215번)처럼 구성 화면에 회색 칸으로 미리, 누르면 확정 · 다른 칸도 그대로
            if (d.room3d) { room.room3d = d.room3d; if (window.RedamRoom3D && window.RedamRoom3D.resign) window.RedamRoom3D.resign(room.room3d, room, []); }      // 263번: 지은 입체 방 — 공간 화면의 '입체 방' 단추가 이어서 엶
            if (d.boxTops) room.boxTops = (typeof normalizeBoxTops === 'function') ? normalizeBoxTops(d.boxTops) : d.boxTops.slice();      // 401번(#242)
            if (d.buildPm && d.buildPm.id) room.serverId = d.buildPm.id;      // 490번: 서버 공간 고유 번호 연결
            if (d.buildPm && d.buildPm.고친때) room.serverUpdatedAt = d.buildPm.고친때;
            if (window.RedamRoomModel) {
                room.roomModel = (d.buildPm && d.buildPm.방모형)
                    ? window.RedamRoomModel.normalizeRoomModel(d.buildPm.방모형)
                    : window.RedamRoomModel.fromLegacyRoom(room, { id: room.serverId || null, 고친때: room.serverUpdatedAt || null });
            }
            room.id = newRoomId();
            state.roomsCart.push(room);
            state.activeSpaceId = room.id;
            state.editingRoom = null;
            // 공간 추가 단계(종류·크기·같나요)는 뒤로 가기 목록에서 지움 → 중심 화면에서 ← 는 공간 추가 전 화면으로
            const hs = stepHistory.map(x => x.step), at = Math.max(hs.lastIndexOf("1.5-Room-Type"), hs.lastIndexOf("1.9-Next-Room"));      // 268번: '다음 공간'에서 고른 공간도(크기 화면을 거쳤어도 ←로 옛 초안에 돌아가지 않게)
            if (at >= 0) stepHistory.length = at;
            if (stepHistory.length && stepHistory[stepHistory.length - 1].step === "1-Space") stepHistory.pop();
            goToStep("1-Space", false);
            if (state.buildAsk) { state.buildAsk = false; state.buildFlowId = state.pickedSpaceId = room.id; flowNext(); }      // 267번: 짓기로 만든 공간은 바로 그 공간의 질문으로 — 집 흐름(길잡이) 그대로라 구성을 바꾸면 크기도 바뀜(265번), 질문 화면의 ←는 공간 목록으로
        },
        openRoomCart: function(roomId) {
            const target = state.roomsCart.find(r => r.id === roomId);
            if (!target) return;
            state.editingRoomId = roomId;
            state.editingRoom = loadEditing(target);
            // 117번: 벽·바닥을 이미 아는 공간은 빛 가림(2-Base-Block) 질문부터. 모르는 공간은 바닥·벽 카드부터
            const known = !!(roomPart(target, 'wall') && roomPart(target, 'floor'));
            state.editingRoom.askCards = target.isConfigured || !known;
            goToStep(state.editingRoom.askCards ? "2-Base-Floor" : "2-Base-Block");
        },
        // 빛 질문 위 칩의 "다르면 고치기": 바닥·벽 카드로 고친 뒤 다시 빛 질문으로
        fixRoomColors: function() {
            if (!state.editingRoom) return;
            state.editingRoom.fixing = true;
            goToStep("2-Base-Floor");
        },
        // 창 방향 버튼 (35번): 그 자리의 버튼만 다시 그림 (색 재기 화면이 위에 떠 있어도 같은 값)
        toggleDir: function(d) {
            const ed = state.editingRoom;
            if (!ed) return;
            let cur = windowDirOf(ed.windowDir);
            if (!d) { cur = []; ed.dirUnknown = true; }
            else if (cur.includes(d)) cur = cur.filter(x => x !== d);
            else if (!cur.includes(WINDOW_DIR_OPP[d]) && cur.length < 2) { cur.push(d); ed.dirUnknown = false; }
            ed.windowDir = cur;
            document.querySelectorAll('.dir-pick').forEach(el => { el.outerHTML = dirPickerHtml(!el.querySelector('.dir-pick-k')); });
        },
        dirPickerHtml: function() { return dirPickerHtml(); },
        // 창 방향 화면의 버튼: 공간 추가면 공간을 담고, "이렇게 들었어요"에서 왔으면 그 화면으로
        dirDone: function() {
            const ed = state.editingRoom;
            if (!ed) return;
            if (ed.addDraft) { window.concierge.finishAddRoom('none'); return; }
            prevStep();
        },
        // 글 질문: 한 번 누르면 점 → 0.25초 → 넘어감 (137번, 예전 76번 두 번 누르기)
        tapAskOpt: function(btn, fn) {
            if (!btn) return;
            pickThenGo(btn, btn.closest('.ask-stage') || document.body, '.ask-opt, .r-quiet', fn);
        },
        copyBaseFromPrev: function(same) {
            const src = copySourceRoom();
            if (same && src) {
                state.editingRoom.floorTone = src.floorTone;
                state.editingRoom.wallTone = src.wallTone;
                // 같은 바닥·벽이면 잰 색도 같이. 가구(37번)는 이어받지 않고 이 공간 것 그대로
                const own = state.editingRoom.measuredColor && state.editingRoom.measuredColor.furniture;
                const mc = src.measuredColor ? JSON.parse(JSON.stringify(src.measuredColor)) : null;
                if (mc) { delete mc.furniture; if (own && own.length) mc.furniture = own; }
                state.editingRoom.measuredColor = mc && (mc.wall || mc.floor || mc.sash || hasFurniture(mc)) ? mc : (own && own.length ? { wall: null, floor: null, bridge: null, furniture: own } : null);
                goToStep("2-Base-Block");      // 117번: 빛 질문이 없어져 빛 가림부터
            } else {
                goToStep("2-Base-Floor");
            }
        },
        selectFloorTone: function(tone) {
            if (!state.editingRoom.editOnly) cardPickInRoom('floor', tone);
            state.editingRoom.floorTone = tone;
            if (state.editingRoom.editOnly) { pickInEdit('floor'); return; }
            goToStep("2-Base-Wall");
        },
        selectWallTone: function(tone) {
            if (!state.editingRoom.editOnly) cardPickInRoom('wall', tone);
            state.editingRoom.wallTone = tone;
            if (state.editingRoom.editOnly) { pickInEdit('wall'); return; }
            if (state.editingRoom.fixing) {
                // "다르면 고치기"로 왔으면 바닥·벽 카드는 뒤로 가기 목록에서 빼고 빛 가림 질문으로 돌아감
                state.editingRoom.fixing = false;
                while (stepHistory.length && stepHistory[stepHistory.length - 1].step !== "2-Base-Block") stepHistory.pop();
                if (stepHistory.length) stepHistory.pop();
                goToStep("2-Base-Block", false);
                return;
            }
            goToStep("2-Base-Block");
        },
        // ---- 중심 화면: 공간 목차 선택 · 한 공간 크게 보기 ↔ 전체 한눈에 전환 (77번) ----
        selectSpaceRoom: function(roomId) {
            const prevIdx = state.roomsCart.findIndex(r => r.id === state.activeSpaceId);
            const nextIdx = state.roomsCart.findIndex(r => r.id === roomId);
            state.activeSpaceId = roomId;
            state.pickedSpaceId = roomId;      // 178번: 손님이 직접 누른 공간 — 길잡이(이어서 상담하기)가 이 공간부터
            state.spaceViewAll = false;
            if (state.step === "1-Space" && cz.updateSpaceFocus && cz.updateSpaceFocus(roomId, nextIdx >= prevIdx ? 1 : -1)) return;      // 491번(결정 #784): 방 전환 시 왼쪽 글 깜빡임 방지
            render();
        },
        toggleSpaceViewMode: function() {
            state.spaceViewAll = !state.spaceViewAll;
            render();
        },
        // ---- 중심 화면 › 수정하기 ----
        editRoom: function(roomId) {
            const r = state.roomsCart.find(x => x.id === roomId);
            if (!r) return;
            const size = roomSize(r) || { w: 340, h: 235 };
            state.editingRoomId = r.id;
            state.editingRoom = {
                id: r.id, name: r.name, editOnly: true, items: [],
                sizeMode: r.sizeMode || 'full',
                spaceWidth: r.spaceWidth || size.w,
                spaceHeight: r.spaceHeight || size.h,
                partWidth: r.sizeMode === 'part' ? size.w : null,
                partHeight: r.sizeMode === 'part' ? size.h : null,
                width: size.w, height: size.h,
                panes: roomPanesNow(r),      // 216번
                floorTone: r.floorTone, wallTone: r.wallTone, diagnosed: r.diagnosed, cardParts: r.cardParts ? Object.assign({}, r.cardParts) : null, colorSrc: r.colorSrc || null,
                measuredColor: r.measuredColor ? JSON.parse(JSON.stringify(r.measuredColor)) : null,
                windowDir: windowDirOf(r.windowDir)
            };
            state.editingRoom.snap = editSnap(state.editingRoom);      // 343번: 처음 모습 — 뒤로 때 고친 것이 있는지 봄
            goToStep("1-Space-Edit");
        },
        // 수정하기 맨 위 공간 이름 (151번): 치는 동안은 따로 들고 있다가 "저장"에서 들어감. 다시 그리지 않음(글자 치는 중 칸이 닫히지 않게)
        editRoomName: function(v) {
            if (state.editingRoom && state.editingRoom.editOnly) state.editingRoom.nameDraft = String(v == null ? '' : v);
        },
        editNameFocus: function() { hideKeypadDirectly(); },      // 크기 숫자판이 열려 있으면 닫음
        // 원단 화면에서 못 잰 벽·바닥 재기 (92번): 다 재면 원단 추천으로. "지금은 못 재요"면 카드로 넘기지 않고 같은 안내에 머묾
        measureForFabric: function(part) {
            const ed = state.editingRoom;
            if (!ed) return;
            openMeasure(ed.name, part, '이 색으로', '', function(mc) {
                const old = ed.measuredColor || {};
                const next = withBridge(part === 'wall' ? mc.wall : old.wall, part === 'floor' ? mc.floor : old.floor, old.bridgeK,
                    hasFurniture(mc) ? mc.furniture : old.furniture, mc.sash || old.sash);
                setRoomColor(ed, next);
                if (ed.cardParts) delete ed.cardParts[part];
                ed.colorSrc = next.wall && next.floor ? 'measured' : part;
                render();
            }, function() { render(); });
        },
        // 벽·바닥 다시 재기: 공간 추가 때와 같은 색 재기 화면 (그 부분만). "지금은 못 재요"면 바닥·벽 카드 화면으로
        editRoomColor: function(part) {
            const ed = state.editingRoom;
            if (!ed || !ed.editOnly) return;
            openMeasure(ed.name, part, '이 색으로', '', function(mc) {
                const old = ed.measuredColor || {};
                const next = withBridge(part === 'wall' ? mc.wall : old.wall, part === 'floor' ? mc.floor : old.floor, old.bridgeK,
                    hasFurniture(mc) ? mc.furniture : old.furniture, mc.sash || old.sash);      // 한쪽만 다시 재도 비율은 그대로 · 가구 · 샷시는 새것, 아니면 그대로 (37번 · 384번)
                setRoomColor(ed, next);
                if (ed.cardParts) delete ed.cardParts[part];      // 이제 그 부분은 잰 색
                // 집 기본 색에서 한쪽만 다시 쟀으면 "벽만/바닥만 따로 잰 색", 아니면 "이 공간에서 잰 색"
                ed.colorSrc = (ed.colorSrc === 'house' || ed.colorSrc === part) ? part : (next.wall && next.floor ? 'measured' : null);
                render();
            }, function() { goToStep(part === 'wall' ? "2-Base-Wall" : "2-Base-Floor"); });
        },
        // 수정하기의 가구 (66번): 'add' 찍어 담기 · 'del' 빼기 · 'open' 종류 칩 펼치기 · 'kind' 종류 바꾸기. 벽·바닥 색은 그대로
        editFur: function(act, i, n) {
            const ed = state.editingRoom;
            if (!ed || !ed.editOnly || !window.RoomColor) return;
            if (act === 'open') { ed.furOpen = i >= 0 ? i : null; render(); return; }
            ed.furOpen = null;
            RoomColor.furListEdit(ed.measuredColor && ed.measuredColor.furniture, act, i, n, ed.name, function(list) {
                if (state.editingRoom !== ed) return;
                ed.measuredColor = RoomColor.withFurniture(ed.measuredColor, list);
                render();
            });
        },
        // 중심 화면 공간 카드의 [+ 가구] (66번): 상담 전·후 언제든 가구 하나를 찍어 바로 담음 (빼기·종류 바꾸기는 수정하기에서)
        addFurniture: function(roomId) {
            const r = state.roomsCart.find(x => x.id === roomId);
            if (!r || !window.RoomColor) return;
            hideKeypadDirectly();
            RoomColor.furListEdit(r.measuredColor && r.measuredColor.furniture, 'add', -1, null, r.name, function(list) {
                const r2 = state.roomsCart.find(x => x.id === roomId);
                if (!r2) return;
                r2.measuredColor = RoomColor.withFurniture(r2.measuredColor, list);
                if (r2.isConfigured) syncToV1MasterRooms();
                cz.spaceToast(`${r2.name}: 가구를 담았습니다`);
                render();
            });
        },
        editRoomUseHouse: function() {
            const ed = state.editingRoom, house = houseColor();
            if (!ed || !house) return;
            setRoomColor(ed, withBridge(house.wall, house.floor, house.bridgeK, ed.measuredColor && ed.measuredColor.furniture, (ed.measuredColor && ed.measuredColor.sash) || house.sash));      // 벽·바닥만 집 기본 색으로, 이 공간 가구 · 샷시는 그대로
            ed.colorSrc = 'house';
            ed.cardParts = null;
            render();
        },
        saveRoomEdit: function() {
            const ed = state.editingRoom, r = state.roomsCart.find(x => x.id === state.editingRoomId);
            if (!ed || !r) return;
            const isPart = ed.sizeMode === 'part' && ((ed.partWidth > 0) || (ed.width > 0));
            const sW = Number(ed.spaceWidth || ed.width) || r.spaceWidth || r.width;
            const sH = Number(ed.spaceHeight || ed.height) || r.spaceHeight || r.height;
            const pW = Number(isPart ? (ed.partWidth || ed.width) : sW) || r.width;
            const pH = Number(isPart ? (ed.partHeight || ed.height) : sH) || r.height;
            r.sizeMode = isPart ? 'part' : 'full';
            r.spaceWidth = sW;
            r.spaceHeight = sH;
            r.width = pW;
            r.height = pH;
            r.panes = Pricing.cleanPanes(ed.panes);      // 216번
            r.floorTone = ed.floorTone; r.wallTone = ed.wallTone; r.measuredColor = ed.measuredColor || null;
            r.cardParts = ed.cardParts || null;
            r.colorSrc = ed.colorSrc || null;
            r.windowDir = windowDirOf(ed.windowDir);
            // 공간 이름 (151번): 비우면 원래 이름, 다른 공간과 같으면 뒤에 번호. 커튼 이름표("거실 겉지")의 앞부분도 같이 바꿔 견적서까지 새 이름으로
            const wantName = String(ed.nameDraft == null ? r.name : ed.nameDraft).trim().slice(0, 12);
            if (wantName && wantName !== r.name) {
                const otherNames = new Set(state.roomsCart.filter(x => x.id !== r.id).map(x => x.name));
                let newName = wantName, nameNo = 2;
                while (otherNames.has(newName)) newName = `${wantName} ${nameNo++}`;
                const oldName = r.name;
                if (!r.roomType) r.roomType = roomTypeOf(r);      // 옛 공간: 이름으로 알던 종류(침실·구성 추천)를 먼저 남김
                r.name = newName;
                (r.curtains || []).forEach(c => { if (c.label && c.label.startsWith(oldName)) c.label = newName + c.label.slice(oldName.length); });
            }
            // 첫 공간(집 기본 색을 잰 공간)을 다시 쟀으면 집 기본 색도 따라감
            if (state.house && state.house.roomId === r.id && r.measuredColor && r.measuredColor.wall && r.measuredColor.floor) state.house = houseOf(r.measuredColor, r.id);
            // 상담을 마친 공간: 커튼 크기도 같이 바꾸고 금액을 다시 셈 (고른 원단·옵션은 그대로)
            if (r.isConfigured) {
                r.curtains.forEach(c => { c.width = r.width; c.height = r.height; if (c.presetType === 'blind') c.panes = r.panes ? JSON.parse(JSON.stringify(r.panes)) : undefined; c.calc = calculateV1ItemPrice(c); });      // 216번: 블라인드 나눔도 같이
                r.subtotal = r.curtains.reduce((s, c) => s + ((c.calc && c.calc.curtainSubtotal) || 0), 0);
                syncToV1MasterRooms();
            }
            state.editingRoom = null;
            backToSpace();
        },
        // ---- 수정하기 내 창 구성 전환 (48번): 이중 커튼 ↔ 속지 ↔ 겉지 ↔ 블라인드 ----
        switchComposition: function(targetType) {
            const ed = state.editingRoom, r = state.roomsCart.find(x => x.id === state.editingRoomId);
            if (!ed || !r) return;
            const curComp = roomComp(r) || 'double';
            if (targetType === curComp) return;

            // 수정하기 화면에서 바꾼 크기·벽·바닥·방향을 r에 먼저 저장 (작성 중이던 값이 날아가지 않도록)
            const isPart = ed.sizeMode === 'part' && ((ed.partWidth > 0) || (ed.width > 0));
            const sW = Number(ed.spaceWidth || ed.width) || r.spaceWidth || r.width;
            const sH = Number(ed.spaceHeight || ed.height) || r.spaceHeight || r.height;
            const pW = Number(isPart ? (ed.partWidth || ed.width) : sW) || r.width;
            const pH = Number(isPart ? (ed.partHeight || ed.height) : sH) || r.height;
            r.sizeMode = isPart ? 'part' : 'full';
            r.spaceWidth = sW;
            r.spaceHeight = sH;
            r.width = pW;
            r.height = pH;
            r.panes = Pricing.cleanPanes(ed.panes);      // 216번 (블라인드로 바꾸면 commitRoomCart가 이걸 품목에 복사)
            r.floorTone = ed.floorTone;
            r.wallTone = ed.wallTone;
            r.measuredColor = ed.measuredColor || null;
            r.cardParts = ed.cardParts || null;
            r.colorSrc = ed.colorSrc || null;
            r.windowDir = windowDirOf(ed.windowDir);
            if (ed.snap) ed.snap = editSnap(Object.assign({}, ed, { nameDraft: null }));      // 343번: 크기 · 색은 방금 공간에 들어감 → 그 모습이 새 처음(이름은 아직 저장 전이라 원래 이름과 견줌)

            // 1. 축소: 이중 커튼 → 속지만
            if (curComp === 'double' && targetType === 'sheer_only') {
                const before = r.curtains.slice();      // 165번: 묻지 않고 빼고, 알림에 되돌리기
                r.curtains = r.curtains.filter(c => c.presetType === 'sheer');
                r.subtotal = r.curtains.reduce((s, c) => s + ((c.calc && c.calc.curtainSubtotal) || 0), 0);
                syncToV1MasterRooms();
                cz.spaceToast(`${r.name}: 겉커튼을 빼고 속커튼만 남겼습니다`, () => cz.restoreCurtains(r.id, before));      // 165번
                render();
                return;
            }

            // 2. 축소: 이중 커튼 → 겉지만
            if (curComp === 'double' && targetType === 'drape_only') {
                const before = r.curtains.slice();      // 165번: 묻지 않고 빼고, 알림에 되돌리기
                r.curtains = r.curtains.filter(c => c.presetType === 'drape');
                r.subtotal = r.curtains.reduce((s, c) => s + ((c.calc && c.calc.curtainSubtotal) || 0), 0);
                syncToV1MasterRooms();
                cz.spaceToast(`${r.name}: 속커튼을 빼고 겉커튼만 남겼습니다`, () => cz.restoreCurtains(r.id, before));      // 165번
                render();
                return;
            }

            const prevOd = ((r.curtains || []).find(c => c.openDir === 'left' || c.openDir === 'right') || {}).openDir || 'both';      // 396번: 구성 확장·교체 시 기존 여는 방식 유지
            // 3. 확장: 속지만 → 이중 커튼 (기존 속지 유지, 겉지만 새로 선택)
            if (curComp === 'sheer_only' && targetType === 'double') {
                const sheerCurt = r.curtains.find(c => c.presetType === 'sheer');
                state.editingRoom = Object.assign({}, r, {
                    sizeKnown: true,
                    editOnly: false,
                    openDir: prevOd,
                    existingCurtains: sheerCurt ? [sheerCurt] : [],
                    items: [{ label: `${r.name} 겉커튼`, presetType: 'drape', fabricId: null, floorGap: 0 }]
                });
                state.pendingItemQueue = state.editingRoom.items;
                state.currentItemIndex = 0;
                goToStep(stepAfterComp(state.editingRoom));      // 215번
                return;
            }

            // 4. 확장: 겉지만 → 이중 커튼 (기존 겉지 유지, 속지만 새로 선택)
            if (curComp === 'drape_only' && targetType === 'double') {
                const drapeCurt = r.curtains.find(c => c.presetType === 'drape');
                state.editingRoom = Object.assign({}, r, {
                    sizeKnown: true,
                    editOnly: false,
                    openDir: prevOd,
                    existingCurtains: drapeCurt ? [drapeCurt] : [],
                    items: [{ label: `${r.name} 속커튼`, presetType: 'sheer', fabricId: null, floorGap: 0 }]
                });
                state.pendingItemQueue = state.editingRoom.items;
                state.currentItemIndex = 0;
                goToStep(stepAfterComp(state.editingRoom));      // 117번: 집에서 처음 속지면 속지 결부터
                return;
            }

            // 5. 교체: 블라인드로 변경
            if (targetType === 'blind_only') {
                // 165번: 묻지 않음 · 옛 품목은 새 원단을 다 고른 뒤(마무리)에 바뀜 — 중간에 ←로 나가면 그대로
                state.editingRoom = Object.assign({}, r, {
                    sizeKnown: true,
                    editOnly: false,
                    existingCurtains: [],
                    items: [{ label: `${r.name} 블라인드`, presetType: 'blind', fabricId: null, floorGap: 0 }]
                });
                state.pendingItemQueue = state.editingRoom.items;
                state.currentItemIndex = 0;
                goToStep("2-Base-BlindKind");
                return;
            }

            // 6. 교체: 블라인드에서 커튼으로 변경
            if (curComp === 'blind_only') {
                // 165번: 묻지 않음 · 옛 품목은 새 원단을 다 고른 뒤(마무리)에 바뀜 — 중간에 ←로 나가면 그대로
                if (targetType === 'double') {
                    state.editingRoom = Object.assign({}, r, {
                        sizeKnown: true,
                        editOnly: false,
                        existingCurtains: [],
                        items: [
                            { label: `${r.name} 속커튼`, presetType: 'sheer', fabricId: null, floorGap: 0 },
                            { label: `${r.name} 겉커튼`, presetType: 'drape', fabricId: null, floorGap: 0 }
                        ]
                    });
                    state.pendingItemQueue = state.editingRoom.items;
                    state.currentItemIndex = 0;
                    goToStep(stepAfterComp(state.editingRoom));      // 117번: 집에서 처음 속지면 속지 결부터
                } else if (targetType === 'sheer_only') {
                    state.editingRoom = Object.assign({}, r, {
                        sizeKnown: true,
                        editOnly: false,
                        existingCurtains: [],
                        items: [{ label: `${r.name} 속커튼`, presetType: 'sheer', fabricId: null, floorGap: 0 }]
                    });
                    state.pendingItemQueue = state.editingRoom.items;
                    state.currentItemIndex = 0;
                    goToStep(stepAfterComp(state.editingRoom));      // 117번: 집에서 처음 속지면 속지 결부터
                } else if (targetType === 'drape_only') {
                    state.editingRoom = Object.assign({}, r, {
                        sizeKnown: true,
                        editOnly: false,
                        existingCurtains: [],
                        items: [{ label: `${r.name} 겉커튼`, presetType: 'drape', fabricId: null, floorGap: 0 }]
                    });
                    state.pendingItemQueue = state.editingRoom.items;
                    state.currentItemIndex = 0;
                    goToStep(stepAfterComp(state.editingRoom));      // 215번
                }
                return;
            }

            // 7. 교체: 속지만 ↔ 겉지만 상호 교체
            if (curComp === 'sheer_only' && targetType === 'drape_only') {
                // 165번: 묻지 않음 · 옛 품목은 새 원단을 다 고른 뒤(마무리)에 바뀜 — 중간에 ←로 나가면 그대로
                state.editingRoom = Object.assign({}, r, {
                    sizeKnown: true,
                    editOnly: false,
                    openDir: prevOd,
                    existingCurtains: [],
                    items: [{ label: `${r.name} 겉커튼`, presetType: 'drape', fabricId: null, floorGap: 0 }]
                });
                state.pendingItemQueue = state.editingRoom.items;
                state.currentItemIndex = 0;
                goToStep(stepAfterComp(state.editingRoom));      // 215번
                return;
            }

            if (curComp === 'drape_only' && targetType === 'sheer_only') {
                // 165번: 묻지 않음 · 옛 품목은 새 원단을 다 고른 뒤(마무리)에 바뀜 — 중간에 ←로 나가면 그대로
                state.editingRoom = Object.assign({}, r, {
                    sizeKnown: true,
                    editOnly: false,
                    openDir: prevOd,
                    existingCurtains: [],
                    items: [{ label: `${r.name} 속커튼`, presetType: 'sheer', fabricId: null, floorGap: 0 }]
                });
                state.pendingItemQueue = state.editingRoom.items;
                state.currentItemIndex = 0;
                goToStep(stepAfterComp(state.editingRoom));      // 117번: 집에서 처음 속지면 속지 결부터
                return;
            }
        },
        selectLightLevel: function(level) {
            state.editingRoom.lightLevel = level;
            goToStep("2-Base-Block");          // 모든 공간: 빛 가림 → 바깥 시선 → 구성
        },
        selectLightBlock: function(level) {
            if (state.editingRoom && state.editingRoom.fixOne) { fixDone('lightBlock', level); return; }      // 166번
            state.editingRoom.lightBlock = level;
            goToStep("2-Base-Privacy");
        },
        selectPrivacy: function(level) {
            if (state.editingRoom && state.editingRoom.fixOne) { fixDone('privacy', level); return; }      // 166번
            state.editingRoom.privacy = level;
            if (state.editingRoom.flow) { saveDraft(state.editingRoom); flowNext(); return; }      // 152번: 같은 공간 구성으로
            goToStep("3-Config-Style");        // 빛 가림·바깥 시선을 근거로 구성 추천
        },
        selectSheerFeel: function(feel) {
            if (state.editingRoom && state.editingRoom.fixOne) { fixDone('sheer', feel); return; }      // 166번
            // 117번: 속지 결은 우리 집 취향에 한 번 저장 (상담란과 같은 칸)
            if (state.editingRoom && state.editingRoom.flow) {      // 123번: 이 공간에만 담고 다음으로
                state.editingRoom.sheerFeel = feel;
                const t = state.roomsCart.find(r => r.id === state.editingRoomId);
                if (t) t.sheerFeel = feel;
                flowNext();
                return;
            }
            if (typeof setHouseTaste === 'function') setHouseTaste('sheer', { smooth: 'smooth', textured: 'texture', cozy: 'thick', linen: 'linen', any: 'unknown' }[feel] || 'unknown');      // 191번: 린넨
            if (!state.editingRoom) {
                todoRooms().forEach(r => { if (planHas(r, 'sheer')) r.sheerFeel = feel; });
                flowNext();
                return;
            }
            state.editingRoom.sheerFeel = feel;
            state.editingRoom.askSheer = false;
            goToStep(editTexStep(state.editingRoom) || stepAfterTaste(state.editingRoom));      // 215번: 속지 결 다음 (겉지 결) → 블라인드 종류 → 원단. stepAfterComp를 다시 부르지 않음(속지 결 되풀이 막기)
        },
        selectBlindKind: function(kind) {
            if (state.editingRoom && state.editingRoom.blindAgain) {      // 298번: 입체 방의 '원단 바꾸기'에서 온 블라인드 — 종류를 이 공간에 담고 바로 그 칸의 원단 고르기로
                const ed = state.editingRoom, t = state.roomsCart.find(r => r.id === state.editingRoomId);
                ed.blindAgain = false; ed.blindWant = kind; if (t) t.blindWant = kind;
                state.cp = null; goToStep("3.5-Bridge"); return;
            }
            if (state.editingRoom && state.editingRoom.flow) {      // 123번: 이 공간에만 담고 다음으로
                state.editingRoom.blindWant = kind;
                const t = state.roomsCart.find(r => r.id === state.editingRoomId);
                if (t) t.blindWant = kind;
                flowNext();
                return;
            }
            if (!state.editingRoom) {
                todoRooms().forEach(r => { if (planHas(r, 'blind')) r.blindWant = kind; });
                flowNext();
                return;
            }
            state.editingRoom.blindWant = kind;
            goToStep("3.5-Bridge");
        },
        chooseWindowComposition: function(type) {
            const ed = state.editingRoom;
            // 119번: 집 전체 흐름에서는 구성만 정해 두고(원단은 ⑤에서) 다음으로
            if (ed && ed.flow) {
                const t = state.roomsCart.find(r => r.id === state.editingRoomId);
                if (t && t.colorFirst) { t.colorFirst = null; t.ownTaste = false; t.ownPres = null; t.ownTex = null; t.sheerFeel = null; t.blindWant = null; }      // 228번: 색으로 골랐다가 네 구성 칸으로 다시 고르면 색에서 채운 답을 비움(느낌·결·종류를 다시 물음)
                phoneSizeSwap(t, type);      // 265번: 커튼 ↔ 블라인드로 바꾸면 그 구성의 기본 크기로(손대지 않은 크기일 때만)
                if (t) { t.planComp = type; t.planPicked = true; t.compOk = true; }
                saveOwnTaste(ed);
                flowNext();
                return;
            }
            ed.colorFirst = null;      // 228번: 네 구성 칸으로 다시 고르면 색으로 고름 표시를 지움
            setCompItems(ed, type);
            state.pendingItemQueue = ed.items;
            state.currentItemIndex = 0;
            // 117번: (집에서 처음 속지면 속지 결) → 블라인드면 종류 → 원단 찾는 중 (상담을 마친 공간을 다시 상담할 때)
            goToStep(stepAfterComp(ed));
        },
        flowNext: function() { flowNext(); },
        fixAnswer: function(roomId, key) { fixAnswer(roomId, key); },      // 166번
        addAltLine: function(roomId) { addAltLine(roomId); },      // 167번
        // 기법 고르기 (120번): 고른 기법(빈칸 = 맡김)으로 원단 3장. 뒤로 가면 이 화면으로 돌아와 다른 기법을 고를 수 있음
        previewPointTech: function(k) {      // 146번: 포인트 방식 설명 보기 / 목록으로 돌아가기
            state.pointPreview = k || null;
            render();
        },
        pickPointTech: function(k) {
            const ed = state.editingRoom;
            if (!ed) return;
            state.pointPreview = null;
            ed.pointTech = k || null;
            ed.pointAsked = true;
            state.seekNow = true;      // 140번: 같은 자리에서 원단 고르는 화면으로 (뒤로 오면 다시 기법부터)
            render();
        },
        // "원단 보기" (140번): 다 고른 뒤에만 눌림 — 고르는 중에는 무시
        proceedToFabricQueue: function() {
            const st = document.getElementById('fabSeekStage');
            if (state.seeking || !st || !st.classList.contains('is-done')) return;
            st.classList.remove('is-done');      // 두 번 눌러도 한 번만
            seekToQueue();      // 161번
        },
        // 목록에 없는 블라인드 종류(우드·알루미늄 등, 38-2): 실물 샘플 안내 후 바로 공간에 담음
        proceedSampleBlind: function(fromGate) {      // fromGate (161번): 색을 못 재 막힌 원단 화면에서 옴
            const item = state.pendingItemQueue[state.currentItemIndex];
            const pt = item && item.presetType;
            const bw = (pt === 'sheer' || pt === 'drape') ? pt : ((state.editingRoom && state.editingRoom.blindWant) || (fromGate ? 'any' : 'wood'));      // 161번: 종류를 안 골랐으면 그냥 블라인드 · 177번: 속지·겉지는 그 종류 견본
            if (item) {
                item.fabricId = '_sample_' + bw;
                item.colorName = '';
            }
            if (state.currentItemIndex + 1 < state.pendingItemQueue.length) {
                stepHistory.push({ step: state.step, idx: state.currentItemIndex });
                state.currentItemIndex++;
                goToStep("3.5-Bridge", false);
            } else if (state.editingRoom.sizeKnown) {
                if (state.editingRoom.items.some(i => i.presetType === "sheer" || i.presetType === "drape" || i.presetType === "blind")) { if (!finBuildOpen()) goToStep("6-Finish"); }      // 296번: 마무리는 공간 짓기의 입체 방(선택)에서 — 못 열면 옛 마무리 화면(결정 #493)      // 273번: 블라인드도 마무리로 — 고른 블라인드가 걸린 방을 보고 '○○ 마치기'로 넘어감(결정 #426)
                else window.concierge.commitRoomCart();
            } else {
                goToStep("6-Measure");
            }
        },
        // 색상 카드 넘기기: dir 1 = 다음 색, -1 = 이전 색 (끝에서 한 바퀴 돌아 처음으로)
        stepColor: function(fabId, dir) {
            const item = state.pendingItemQueue[state.currentItemIndex];
            const fabric = getLiveDb().find(f => f.id === fabId) || {};
            const cat = item.presetType === 'blind' ? '블라인드' : (item.presetType === 'sheer' ? '속지' : '겉지');
            const best = bestColorFor(fabric, cz.roomWithTaste(state.editingRoom), cat);
            const order = cz.colorDeckOrder(best);
            if (order.length < 2) return;
            state.colorPick = state.colorPick || {};
            const cur = Math.max(0, order.indexOf(state.colorPick[fabId] || order[0]));
            const next = order[(cur + dir + order.length) % order.length];
            state.colorPick[fabId] = next;
            const panel = Array.from(document.querySelectorAll('.fab-panel')).find(p => p.getAttribute('data-fab') === fabId);
            if (!panel) { render(); return; }
            const idx = parseInt(panel.getAttribute('data-idx') || '0', 10);
            cz.swapFabricPanel(panel, cz.fabricCardHtml(fabric, best, idx, next, item, cat), fabric.id, next);
        },
        // 뒤 색 띠를 눌렀을 때: 그 색을 앞으로
        showColor: function(fabId, colorName) {
            const item = state.pendingItemQueue[state.currentItemIndex];
            const fabric = getLiveDb().find(f => f.id === fabId) || {};
            const cat = item.presetType === 'blind' ? '블라인드' : (item.presetType === 'sheer' ? '속지' : '겉지');
            const best = bestColorFor(fabric, cz.roomWithTaste(state.editingRoom), cat);
            const order = cz.colorDeckOrder(best);
            if (!order.includes(colorName)) return;
            state.colorPick = state.colorPick || {};
            state.colorPick[fabId] = colorName;
            const panel = Array.from(document.querySelectorAll('.fab-panel')).find(p => p.getAttribute('data-fab') === fabId);
            if (!panel) { render(); return; }
            const idx = parseInt(panel.getAttribute('data-idx') || '0', 10);
            cz.swapFabricPanel(panel, cz.fabricCardHtml(fabric, best, idx, colorName, item, cat), fabric.id, colorName);
            // 펼친 상태에서 색을 골라도 접지 않음 — "접기" 버튼(또는 칸 밖 누르기·뒤로)을 눌러야만 접힘 (10-15 사장님)
        },
        handleQueueFabricClick: function(fabId) {
            const item = state.pendingItemQueue[state.currentItemIndex];
            const fabric = getLiveDb().find(f => f.id === fabId) || {};
            const cat = item.presetType === 'blind' ? '블라인드' : (item.presetType === 'sheer' ? '속지' : '겉지');
            if (Date.now() - (state.swipedAt || 0) < 450) return;      // 카드를 밀고 난 직후의 클릭은 무시
            const best = bestColorFor(fabric, cz.roomWithTaste(state.editingRoom), cat);
            state.colorPick = state.colorPick || {};
            const order = cz.colorDeckOrder(best);
            const chosen = state.colorPick[fabId] || order[0] || '';
            // 137번: 한 번 누르면 이름 위 점 + 다른 카드 옅게 → 0.25초 → 고름 (예전 110번 비춰 보기 → 한 번 더)
            const card = document.querySelector(`.fab-panel .bookmark-card[data-fab="${fabId}"]`);
            const go = () => window.concierge.pickQueueFabric(fabId, chosen);
            if (card) pickThenGo(card, card.closest('.bookmark-canvas') || document.body, '.bookmark-card', go); else go();
        },
        pickQueueFabric: function(fabId, chosen) {
            const item = state.pendingItemQueue[state.currentItemIndex];
            item.fabricId = fabId;
            item.colorName = chosen;
            state.colorPick = {};

            if (state.currentItemIndex + 1 < state.pendingItemQueue.length) {
                stepHistory.push({ step: state.step, idx: state.currentItemIndex });      // 뒤로 가면 이 칸(속지) 원단 화면으로
                state.currentItemIndex++;
                goToStep("3.5-Bridge", false);
            } else if (state.editingRoom.sizeKnown) {
                // 크기는 공간 추가 때 적었음 → 마무리(옵션). 273번: 블라인드만이어도 마무리(옵션 줄 없이 방 그림 · 마치기) — 전엔 바로 마침
                if (state.editingRoom.items.some(i => i.presetType === "sheer" || i.presetType === "drape" || i.presetType === "blind")) { if (!finBuildOpen()) goToStep("6-Finish"); }      // 296번: 마무리는 공간 짓기의 입체 방(선택)에서 — 못 열면 옛 마무리 화면(결정 #493)      // 273번: 블라인드도 마무리로 — 고른 블라인드가 걸린 방을 보고 '○○ 마치기'로 넘어감(결정 #426)
                else window.concierge.commitRoomCart();
            } else {
                goToStep("6-Measure");
            }
        },
        // 139번: 형상기억·호텔핏 빼기/넣기, 밑단 시접/리드밴드
        toggleFinishOpt: function(key) {
            if (!state.editingRoom || (key !== 'shapeFee' && key !== 'sheerShape' && key !== 'hotelFit')) return;      // 372번: sheerShape
            state.editingRoom[key] = !state.editingRoom[key];
            refreshFinishOpts(`[data-k="${key}"]`);
        },
        finRoomOpen: function() { finRoomOpen(); },      // 260번: 마무리 화면의 공간 그림
        setHem: function(lead, ly) {      // 369번: ly가 'drape'면 겉지 밑단, 아니면 속지(139번 그대로)
            if (!state.editingRoom) return;
            state.editingRoom[ly === 'drape' ? 'drapeLead' : 'leadBand'] = !!lead;
            refreshFinishOpts(`[data-hem="${lead ? 1 : 0}"][data-ly="${ly === 'drape' ? 'drape' : 'sheer'}"]`);
        },
        setOpenDir: function(d) {      // 396번: 공간 여는 방식(양쪽 / 한 장 · 왼쪽 / 한 장 · 오른쪽)
            const ed = state.editingRoom; if (!ed) return;
            ed.openDir = (d === 'left' || d === 'right') ? d : 'both';
            refreshFinishOpts(`[data-opendir="${ed.openDir}"]`);
        },
        setPleat: function(p, ly) {
            if (ly === 'sheer') { const se = state.editingRoom; if (!se) return; se.sheerPleat = p === 'wave' ? 'wave' : 'nabi'; refreshFinishOpts(); return; }      // 373번: 속지 주름 — 양은 그대로(폭 수 없음)
            const ed = state.editingRoom; if (!ed) return;
            ed.drapePleat = p === 'wave' ? 'wave' : 'nabi';      // 396번: 직접 정한 폭 수(최저 배수 미만 포함)는 주름을 바꿔도 유지
            refreshFinishOpts(`[data-pleat="${ed.drapePleat}"]`);
        },
        commitRoomCart: function() {
            const roomTarget = state.roomsCart.find(r => r.id === state.editingRoomId);
            if (roomTarget) {
                let roomSubSum = 0;
                const finalizedCurtains = state.editingRoom.items.map((item, idx) => {
                    const isBlind = item.presetType === 'blind';
                    const cObj = {
                        id: (roomTarget.id * 100) + (idx + 1),
                        label: item.label,
                        presetType: isBlind ? 'blind' : item.presetType,
                        width: Number(state.editingRoom.width),
                        height: Number(state.editingRoom.height),
                        pleat: isBlind ? '1.0' : (item.presetType === 'panel' ? 'panel' : (item.presetType === 'drape' ? (state.editingRoom.drapePleatMult || '2.0') : '2.0')),
                        pleatType: isBlind ? '민자' : (item.presetType === 'panel' ? '패널' : ((item.presetType === 'drape' ? state.editingRoom.drapePleat : item.presetType === 'sheer' ? state.editingRoom.sheerPleat : '') === 'wave' ? '평주름' : '나비주름')) /* 373번: 속지 일반 주름도 평주름 */,      // 370번: 겉지 일반 주름 = 평주름(직원 화면 · 공장 이름)
                        bookFilter: "ALL",
                        fabricId: item.fabricId,
                        colorName: item.colorName || '',
                        seatKey: item.seatKey || null,      // 287번: 손님이 고른 색 자리 — 최종 제안 이유 문장이 이 자리를 따름(color-pick.js whyLineFor). 금액과 무관
                        baseFabricId: item.fabricId,
                        baseColorName: item.colorName || '',
                        custPicked: !!item.fabricId,      // 손님이 고객 화면에서 고른 원단 → 직원 화면 자동 채움이 덮지 않음 (116번)
                        installType: isBlind ? 'none' : (item.presetType === 'panel' ? 'rail_2line' : 'rail'),
                        floorGap: item.floorGap || 0,
                        hwName: isBlind ? '블라인드 일체형' : (item.presetType === 'panel' ? '2줄 패널 레일' : '기본 레일'),
                        hwPrice: isBlind ? 0 : hwPriceOf(item.presetType === 'panel' ? 'rail_2line' : 'rail'),      // 설정의 자당 단가 (29번)
                        shapeFee: isBlind ? 0 : ((item.presetType === 'sheer' ? state.editingRoom.sheerShape : item.presetType === 'drape' && state.editingRoom.shapeFee) ? 1 : 0),      // 켜짐 표시 (금액은 rates) · 372번(결정 #590): 속지는 sheerShape
                        leadBand: isBlind ? false : Boolean(item.presetType === 'sheer' ? state.editingRoom.leadBand : item.presetType === 'drape' && state.editingRoom.drapeLead),      // 369번: 겉지 밑단도
                        hotelFit: isBlind ? false : Boolean(item.presetType === 'drape' && state.editingRoom.hotelFit),
                        pok: (item.presetType === 'drape' && state.editingRoom.drapePok > 0) ? state.editingRoom.drapePok : ((item.presetType === 'sheer' && state.editingRoom.sheerPok > 0) ? state.editingRoom.sheerPok : undefined),      // 370·396번: 겉지·속지 지정 폭수 보존
                        pokW: (item.presetType === 'drape' && state.editingRoom.drapePok > 0) ? (Number(state.editingRoom.drapePokW) || 0) : ((item.presetType === 'sheer' && state.editingRoom.sheerPok > 0) ? (Number(state.editingRoom.sheerPokW) || 0) : undefined),
                        openDir: (isBlind || item.presetType === 'panel') ? undefined : (state.editingRoom.openDir === 'left' || state.editingRoom.openDir === 'right' ? state.editingRoom.openDir : undefined),      // 396번: 한 장 커튼 여는 방식
                        woodRibbon: isBlind && !!state.editingRoom.woodRibbon, wood35: isBlind && !!state.editingRoom.wood35, woodRound: isBlind && !!state.editingRoom.woodRound, oneCord: isBlind && !!state.editingRoom.oneCord,      // 415번: 우드 옵션 3종 · 알루미늄 원코드
                        panes: isBlind && roomTarget.panes ? JSON.parse(JSON.stringify(roomTarget.panes)) : undefined      // 216번: 공간 나눔을 블라인드 품목으로
                    };
                    cObj.rates = optionRatesNow(cObj.installType);      // 지금 설정의 가공·부자재 단가를 품목에 적어 둠 (나중에 단가를 바꿔도 이 견적은 그대로)
                    
                    cObj.calc = calculateV1ItemPrice(cObj);
                    roomSubSum += (cObj.calc.curtainSubtotal || cObj.calc.sellingPrice || 0);
                    return cObj;
                });

                // 기존 원단과 병합 (48번: 속지만 또는 겉지만 있는 공간에 다른 한쪽을 추가했을 때)
                let allCurtains = finalizedCurtains;
                const exist = (state.editingRoom.existingCurtains || []).slice();
                if (exist.length) {
                    const syncOd = (state.editingRoom.openDir === 'left' || state.editingRoom.openDir === 'right') ? state.editingRoom.openDir : undefined;
                    exist.forEach(c => {
                        c.width = Number(state.editingRoom.width) || c.width;
                        c.height = Number(state.editingRoom.height) || c.height;
                        if (c.presetType !== 'blind' && c.pleat !== 'panel' && c.pleatType !== '패널' && c.pleatType !== '판넬') {
                            if (syncOd) c.openDir = syncOd; else delete c.openDir;      // 396번: 공간 여는 방식 통일
                        }
                        c.calc = calculateV1ItemPrice(c);
                    });
                    const combined = exist.concat(finalizedCurtains);
                    combined.sort((a, b) => {
                        const rank = k => (k === 'sheer' ? 1 : (k === 'drape' ? 2 : 3));
                        return rank(a.presetType) - rank(b.presetType);
                    });
                    combined.forEach((c, idx) => { c.id = (roomTarget.id * 100) + (idx + 1); });
                    allCurtains = combined;
                    roomSubSum = allCurtains.reduce((acc, c) => acc + ((c.calc && c.calc.curtainSubtotal) || c.calc.sellingPrice || 0), 0);
                }

                roomTarget.isConfigured = true;
                roomTarget.altBuilding = false;      // 167번: 둘째 줄 다 만듦 (고르기는 공간 화면에서 — pickPending 그대로)
                roomTarget.floorTone = state.editingRoom.floorTone;
                roomTarget.wallTone = state.editingRoom.wallTone;
                roomTarget.lightLevel = state.editingRoom.lightLevel;
                roomTarget.mood = state.editingRoom.mood;
                roomTarget.wantMood = state.editingRoom.wantMood || null;
                roomTarget.colorStrength = state.editingRoom.colorStrength || null;      // 강도·갈래 (98번)
                roomTarget.colorAccent = state.editingRoom.colorAccent || null;
                roomTarget.lightBlock = state.editingRoom.lightBlock || null;
                roomTarget.privacy = state.editingRoom.privacy || null;
                roomTarget.sheerFeel = state.editingRoom.sheerFeel || null;
                roomTarget.blindWant = state.editingRoom.blindWant || null;
                roomTarget.ownTaste = !!state.editingRoom.ownTaste;
                roomTarget.ownPres = state.editingRoom.ownPres || null;
                roomTarget.ownTex = state.editingRoom.ownTex || null;      // 이 공간만 다르게 (117번)
                roomTarget.pointTech = state.editingRoom.pointTech || null;      // 포인트 기법 (120번)
                roomTarget.pointOpen = state.editingRoom.pointOpen || null;      // 열어 두는/닫아 두는 포인트 (395번)
                roomTarget.colorFirst = state.editingRoom.colorFirst || null;      // 228번: 색으로 고름
                roomTarget.roomType = state.editingRoom.roomType || roomTarget.roomType || null;
                roomTarget.measuredColor = state.editingRoom.measuredColor || null;
                roomTarget.colorSrc = state.editingRoom.colorSrc || null;
                roomTarget.cardParts = state.editingRoom.cardParts || null;
                roomTarget.linkDir = state.editingRoom.linkDir || null;
                roomTarget.windowDir = windowDirOf(state.editingRoom.windowDir);      // 창 방향 (35번)          // 색 잇기 답 (원단 추천·중심 화면 이유 한 줄)
                roomTarget.diagnosed = true;          // 바닥·벽·채광 진단을 거침 → 제안서에 진단 요약·추천 이유 표시
                roomTarget.curtains = allCurtains;
                roomTarget.subtotal = roomSubSum;
                roomTarget.width = Number(state.editingRoom.width) || roomTarget.width;
                roomTarget.height = Number(state.editingRoom.height) || roomTarget.height;
                state.justFilledRoomId = roomTarget.id;      // 중심 화면에서 이 공간의 색 칸이 차오름

                if (cz.syncRoomModelAndSave) cz.syncRoomModelAndSave(roomTarget);      // 492번: 방 모형 갱신 · 서버 자동 저장
                syncToV1MasterRooms();
            }
            if (roomTarget && state.buildFlowId === roomTarget.id) {      // 268번(결정 #419): 짓기로 만든 공간을 마치면 공간 목록 대신 '다음 공간'으로 — 뒤에는 방금 마친 방(마무리 화면의 그림)
                const fi = document.querySelector('#finRoom img');
                state.nextSnap = fi && !fi.hidden && fi.src ? fi.src : (state.buildSnap || null);      // 블라인드처럼 마무리 화면 없이 마치면 다 지은 장면
                state.nextFrom = roomTarget.name; state.nextFromId = roomTarget.id;
                state.buildFlowId = null;      // 마친 공간을 나중에 다시 고쳐 마치면 공간 목록으로(지금처럼)
                goToStep("1.9-Next-Room"); return;
            }
            goToStep("1-Space");
        },
        goStep: function(s) { goToStep(s); },      // 268번: '다음 공간' 화면의 조용한 단추(다른 공간 넣기 · 공간 목록 보기)
        goToCheckout: function() {
            const waitRoom = state.roomsCart.find(r => r.pickPending || r.altBuilding);      // 167번: 두 구성 중 아직 안 고른 공간 → 그 공간을 크게 보여 주고 멈춤
            if (waitRoom) {
                state.activeSpaceId = waitRoom.id; state.spaceViewAll = false;
                if (state.step === "1-Space") render(); else goToStep("1-Space");
                cz.spaceToast(`${waitRoom.name}: 두 구성 중 하나를 골라 주세요`);
                return;
            }
            syncToV1MasterRooms();
            goToStep("7-Final-Dossier");
        },
        forgetPhotos: (...a) => cz.forgetPhotos(...a),      // 정리(AI 할 일 #274): 전달만 하던 함수를 걷고 여기서 바로 fabric-pick.js로
        // 원단 사진 불러오기 실패 시 다음 확장자(.jpg → .webp → .png)를 시도하고, 모두 없으면 사진 칸을 없앰
        imgFallback: function(el) {
            const i = parseInt(el.getAttribute('data-i') || '0', 10) + 1;
            const urls = (typeof fabricPhotoUrls === 'function') ? fabricPhotoUrls(el.getAttribute('data-id'), el.getAttribute('data-color') || '') : [];
            if (i < urls.length) { el.setAttribute('data-i', i); el.src = urls[i]; } else { el.remove(); }
        },
        // 직원 화면 "원단 찾기"의 후보 보여주기 화면도 고객 화면과 같은 칸(세로 제목 + 짧은 글)을 씀
        bookmarkCard: renderBookmarkCard,
        // 원단 칸 글자: { name: 원단 이름(책자·괄호·가격·끝의 색 낱말 뺌), colorTag: 색 이름(없으면 끝의 색 낱말) }
        // ---- 중심 화면 › 더 보기 (app.js openSpaceMore가 씀) ----
        // 공간과 그 원단 칸: { room(공간 — 벽·바닥 잰 색 · 색 잇기 · 추천 점수에 쓰는 답), curtain, kind: 'sheer' | 'drape' }
        spaceSlot: function(roomId, idx) {
            const r = state.roomsCart.find(x => x.id === roomId), c = r && r.curtains[idx];
            return c ? { room: r, curtain: c, kind: c.presetType === 'sheer' ? 'sheer' : 'drape' } : null;
        },
        // 원단 바꾸기(swapCurtain) · 한 톤 밝게/진하게(toneSwap)는 space.js에 있음 (130-4④)
        shortFabName: (...a) => cz.shortFabName(...a),      // 정리(AI 할 일 #274): 전달만 하던 함수를 걷고 여기서 바로 space.js로
        // 색 잇기 방향의 말 ("원단을 고른 이유" 카드, app.js가 씀): linkSay = "벽과 이어지는 색", linkWhy = 이유 한 문장
        linkSay: function(dir) { return LINK_WORD[dir] || ''; },
        linkWhy: function(dir) { return LINK_WHY[dir] || ''; },
        // 최종 제안 화면의 쪽 넘기기 · 세로 모드 크게 보기(finalNext·finalPrev·toggleFinalZoom)는 final.js에 있음 (130-4③)
        linkWord: function(dir) { return { wall: '벽 색 기준', bridge: '벽·바닥 사이', floor: '바닥 색 기준' }[dir] || (/^fur\d$/.test(String(dir)) ? '가구 색 기준' : ''); },      // 98번: 가구      // 72번: 색 잇기 질문·더 보기 잇는 방향·지도 원 이름표
        cardNameParts: function(fabricId, colorTag) {
            const f = getLiveDb().find(x => x.id === fabricId);
            return f ? cz.splitNameColor(f, colorTag || '') : null;
        },
        setClientName: function(v) {
            const el = document.getElementById('custName');
            if (el) el.value = v;
        },
        // 연락처: 입력하는 대로 010-1234-5678 모양으로 맞춰 저장
        setClientPhone: function(input) {
            const v = (typeof formatPhone === 'function') ? formatPhone(input.value) : input.value;
            input.value = v;
            const el = document.getElementById('custPhone');
            if (el) el.value = v;
            if (window.redamVisit) window.redamVisit.ask();      // 245번: 번호 전체가 되면 폰에서 보낸 사진 · 잰 크기를 한 번 받아 둠
        },
        deleteRoom: async function(roomId) {      // 253번
            const room = state.roomsCart.find(r => r.id === roomId);
            if (!room) return;
            if (!(await askConfirm(`'${room.name}' 공간을 삭제할까요?`, { danger: true }))) return;
            state.roomsCart = state.roomsCart.filter(r => r.id !== roomId);
            syncToV1MasterRooms();
            if (state.step === "1-Space-Edit") { state.editingRoom = null; backToSpace(); return; }     // 수정하기 화면의 "이 공간 삭제"
            render();
        },
        // 직원 화면(B)에서 바꾼 공간·품목·시공비를 고객 화면에 반영 (B가 기준)
        // opts.replace: 상담을 통째로 바꿈(앱을 다시 열어 되살리기 · 상담 기록 불러오기) → 지금 목록의 상담 전 공간·집 기본 색은 버림
        // 아니면(직원 화면에서 돌아올 때 등) 직원 목록에 없는 상담 전 공간을 뒤에 그대로 둠
        loadFromMaster: function(masterRooms, installFee, opts) {
            const replace = !!(opts && opts.replace);
            const prevAct = !replace ? state.roomsCart.find(r => r.id === state.activeSpaceId) : null;
            const prevActName = prevAct ? prevAct.name : null;      // 422번: 직원 화면 다녀와도 보던 공간 유지
            if (replace) state.house = null;
            const inProgress = replace ? [] : state.roomsCart.filter(r => !r.isConfigured && !masterRooms.some(m => m.name === r.name));
            const mapped = masterRooms.map((r, i) => {
                const sub = r.curtains.reduce((acc, c) => acc + ((c.calc && c.calc.curtainSubtotal) || 0), 0);
                return {
                    id: newRoomId(), name: r.name,
                    floorTone: r.floorTone || 'warm', wallTone: r.wallTone || 'cool',
                    lightLevel: r.lightLevel || 'mid', mood: r.mood || 'soft_warm', wantMood: r.wantMood || null, colorStrength: r.colorStrength || null, colorAccent: r.colorAccent || null,
                    roomType: r.roomType || null, lightBlock: r.lightBlock || null, privacy: r.privacy || null, sheerFeel: r.sheerFeel || null, blindWant: r.blindWant || null, diagnosed: !!r.diagnosed, ownTaste: !!r.ownTaste, ownPres: r.ownPres || null, ownTex: r.ownTex || null, pointTech: (typeof normPointTech === 'function' ? normPointTech(r.pointTech) : r.pointTech) || null, pointOpen: r.pointOpen || null, colorFirst: r.colorFirst || null,      // 이 공간만 다르게 (115·394·395번)
                    measuredColor: r.measuredColor || null,
                    planComp: r.planComp || null, planPicked: !!r.planPicked, compOk: !!r.compOk,      // 119번
                    altLine: r.altLine || null, lineNo: r.lineNo || 1, pickPending: !!r.pickPending, altBuilding: !!r.altBuilding,      // 167번
                    width: Number(r.width) || null, height: Number(r.height) || null,
                    spaceWidth: Number(r.spaceWidth) || null, spaceHeight: Number(r.spaceHeight) || null, sizeMode: r.sizeMode || null,
                    panes: r.panes ? JSON.parse(JSON.stringify(r.panes)) : null,      // 216번
                    room3d: r.room3d || null,      // 258번: 입체 방
                    serverId: r.serverId || null, serverUpdatedAt: r.serverUpdatedAt || null, roomModel: r.roomModel ? JSON.parse(JSON.stringify(r.roomModel)) : null,      // 490번: 공용 방 모형 · 서버 공간 id 보존
                    boxTops: (typeof normalizeBoxTops === 'function' ? normalizeBoxTops(r.boxTops) : (Array.isArray(r.boxTops) ? r.boxTops.slice() : null)),      // 401번(#242)
                    ...(r.boxTopsCleared ? { boxTopsCleared: true } : {}),
                    colorSrc: r.colorSrc || null, cardParts: r.cardParts || null, linkDir: r.linkDir || null, windowDir: windowDirOf(r.windowDir),
                    isConfigured: r.curtains.length > 0,          // 공간 추가만 하고 아직 상담 전인 공간(커튼 없음)은 "상담하기"로
                    curtains: r.curtains.map(c => ({ ...c })),
                    subtotal: sub
                };
            });
            const merged = mapped.concat(inProgress);
            if (!replace) {      // 169번: 직원 화면을 다녀와도 공간 순서 그대로 (둘째 줄 만드는 중인 공간이 맨 뒤로 가지 않게)
                const oldNames = state.roomsCart.map(r => r.name);
                const at = r => { const i = oldNames.indexOf(r.name); return i < 0 ? oldNames.length : i; };
                merged.sort((a, b) => at(a) - at(b));
            }
            state.roomsCart = merged;
            state.installFee = installFee;
            if (prevActName) { const kept = merged.find(r => r.name === prevActName); if (kept) state.activeSpaceId = kept.id; }      // 422번: 보던 공간(안방 등) 그대로 유지
            if (!replace && state.editingRoom && !state.editingRoom.addDraft) {
                const mEd = merged.find(r => r.name === state.editingRoom.name);
                if (mEd) { state.activeSpaceId = mEd.id; state.editingRoom = null; state.step = "1-Space"; }
            }
            if (state.step === "0-Welcome" || state.step === "1-Space" || state.step === "7-Final-Dossier") render();
        },
        // 402번(#243 · 결정 #666): 직원 상담란에서 특정 공간(둘째 후보 비교 등)을 고객 공간 화면으로 바로 열기
        focusSpaceByName: function(roomName, masterRooms, installFee) {
            window.concierge.loadFromMaster(masterRooms, installFee);
            stepHistory.length = 0;
            const target = state.roomsCart.find(r => r.name === roomName) || state.roomsCart[0];
            if (target) { state.activeSpaceId = target.id; state.spaceViewAll = false; }
            goToStep("1-Space", false);
        },
        // 직원 화면(B)에서 만든 견적을 고객용 제안서 화면으로 보여주기
        showProposalFromRooms: function(masterRooms, installFee) {
            window.concierge.loadFromMaster(masterRooms, installFee);
            stepHistory.length = 0;
            const waitRoom = state.roomsCart.find(r => r.pickPending || r.altBuilding);      // 215번: 손님 "최종 제안 보기"(goToCheckout, 167번)와 같은 막기 — 둘째 줄 만드는 중·고르기 전 공간이 있으면 그 공간 화면으로
            if (waitRoom) {
                state.activeSpaceId = waitRoom.id; state.spaceViewAll = false;
                goToStep("1-Space", false);
                cz.spaceToast(`${waitRoom.name}: 두 구성 중 하나를 골라 주세요`);
                return;
            }
            goToStep("7-Final-Dossier", false);
        },
        // 새 상담 시작: 고객 입력 내용을 모두 비움
        resetAll: function() {
            state.roomsCart = [];
            state.buildAsk = false; state.buildFlowId = null; state.buildSnap = null;      // 267번
            state.pickedSpaceId = null;      // 178번
            state.house = null;
            state.editingRoomId = null;
            state.editingRoom = null;
            state.pendingItemQueue = [];
            state.currentItemIndex = 0;
            state.installFee = loadDefaultInstallFee();
            state.focusedFabricId = null;
            state.keypadTarget = null;
            stepHistory.length = 0;
            const el = document.getElementById('custName');
            if (el) el.value = '';
            const ph = document.getElementById('custPhone');
            if (ph) ph.value = '';
            if (window.redamToday) window.redamToday.clear();      // 311번: 새 상담 — 앞에 고른 손님을 잊음
            if (window.redamVisit) window.redamVisit.ask();      // 337번: 연락처가 비었으니 앞 손님의 폰 사진 · 잰 크기도 바로 버림
            goToStep("0-Start", false);
        },
        // ---- 216번: 블라인드 여러 장 줄 (크기 화면·수정하기) — 반씩 나누지 않음, 새 줄은 빈칸으로 시작 ----
        splitPanes: function() {
            const ed = state.editingRoom; if (!ed) return;
            const first = Pricing.panesOf({ panes: ed.panes })[0];
            ed.panes = [{ w: 0, h: null, hand: first.hand, qty: 1 }, { w: 0, h: null, hand: Pricing.PANE_HAND_DEFAULT, qty: 1 }];
            paneToPart(ed);      // 234번: 나누면 저절로 '부분'
            render(); window.concierge.openKeypad('pw-0');
        },
        addPane: function() {
            const ed = state.editingRoom; if (!ed || !Array.isArray(ed.panes)) return;
            const sameH = ed.panes.every(p => p.h == null);
            ed.panes.push({ w: 0, h: sameH ? null : (Number(ed.height) || 0), hand: Pricing.PANE_HAND_DEFAULT, qty: 1 });
            render(); window.concierge.openKeypad('pw-' + (ed.panes.length - 1));
        },
        removePane: function(i) {
            const ed = state.editingRoom; if (!ed || !Array.isArray(ed.panes)) return;
            ed.panes.splice(i, 1);
            if (!ed.panes.length) ed.panes = null;      // 마지막 줄까지 빼면 나누기 전(전체 크기 한 장)으로. 한 줄이 남으면 그 줄 그대로(같은 창 6장 등)
            panePush(ed);      // 234번
            hideKeypadDirectly(); render();
        },
        paneQty: function(i, d) {
            const ed = state.editingRoom, p = ed && Array.isArray(ed.panes) && ed.panes[i]; if (!p) return;
            const full = paneFull(ed);
            if (d > 0 && full > 0 && paneSum(ed) + (Number(p.w) || 0) > full) return;      // 234번: 한 장 더해 전체 가로를 넘으면 안 더함
            p.qty = Math.max(1, Math.min(99, (p.qty || 1) + d));
            panePush(ed);      // 234번
            hideKeypadDirectly(); render();
        },
        setPaneSameH: function(on) {
            const ed = state.editingRoom; if (!ed || !Array.isArray(ed.panes)) return;
            ed.panes.forEach(p => { p.h = on ? null : (Number(ed.height) || 0); });
            hideKeypadDirectly(); render();
        },
        // 216번: 공간 화면에서 블라인드 장 크기를 누르면 손잡이 좌 ↔ 우 (그 품목과 공간 나눔을 같이 고침, 금액은 그대로)
        flipPaneHand: function(roomId, ci, row) {
            const r = state.roomsCart.find(x => x.id === roomId), c = r && r.curtains[ci];
            if (!c || c.presetType !== 'blind') return;
            const rows = Pricing.panesOf(c);
            if (!rows[row]) return;
            rows[row].hand = rows[row].hand === 'L' ? 'R' : 'L';
            c.panes = rows;
            r.panes = JSON.parse(JSON.stringify(rows));
            syncToV1MasterRooms();
            render();
        },
        syncToMaster: function() { syncToV1MasterRooms(); },
        // 중복 원단 정리: 고객 화면 공간 목록의 옛 원단 ID를 새 ID로 바꿔 닮 (55번)
        remapFabricIds: function(fix) { fix(state.roomsCart); },
        // 자동 저장용: 모든 공간 (계산 결과는 제외)
        // 직원 화면에 있는 동안의 자동 저장: 직원 화면 공간 목록에는 상담 전인 공간이 없으므로 이것을 더함
        getPendingRoomsForSave: function() {
            return window.concierge.getRoomsForSave().filter((r, i) => !state.roomsCart[i].isConfigured);
        },
        getRoomsForSave: function() {
            return state.roomsCart.map(r => ({          // 아직 상담 전인 공간도 (크기·벽·바닥 색을 먼저 담아 둠)
                name: r.name, floorTone: r.floorTone, wallTone: r.wallTone, lightLevel: r.lightLevel, mood: r.mood, wantMood: r.wantMood || null, colorStrength: r.colorStrength || null, colorAccent: r.colorAccent || null,
                roomType: r.roomType || null, lightBlock: r.lightBlock || null, privacy: r.privacy || null, sheerFeel: r.sheerFeel || null, blindWant: r.blindWant || null, diagnosed: !!r.diagnosed, ownTaste: !!r.ownTaste, ownPres: r.ownPres || null, ownTex: r.ownTex || null, pointTech: r.pointTech || null, pointOpen: r.pointOpen || null, colorFirst: r.colorFirst || null,      // 이 공간만 다르게 (115·395번)
                measuredColor: r.measuredColor || null,
                planComp: r.planComp || null, planPicked: !!r.planPicked, compOk: !!r.compOk,      // 119번: 집 전체 구성에서 정한 것 (상담 전 공간)
                altLine: r.altLine ? JSON.parse(JSON.stringify(r.altLine)) : null, lineNo: r.lineNo || 1, pickPending: !!r.pickPending, altBuilding: !!r.altBuilding,      // 167번
                width: r.width || null, height: r.height || null,
                spaceWidth: r.spaceWidth || null, spaceHeight: r.spaceHeight || null, sizeMode: r.sizeMode || null,
                panes: r.panes || null,      // 216번
                room3d: r.room3d || null,      // 258번: 입체 방
                serverId: r.serverId || null, serverUpdatedAt: r.serverUpdatedAt || null, roomModel: r.roomModel ? JSON.parse(JSON.stringify(r.roomModel)) : null,      // 490번: 공용 방 모형 · 서버 공간 id 보존
                boxTops: (typeof normalizeBoxTops === 'function' ? normalizeBoxTops(r.boxTops) : (Array.isArray(r.boxTops) ? r.boxTops.slice() : null)),      // 401번(#242)
                ...(r.boxTopsCleared ? { boxTopsCleared: true } : {}),
                colorSrc: r.colorSrc || null, cardParts: r.cardParts || null, linkDir: r.linkDir || null, windowDir: windowDirOf(r.windowDir),
                curtains: r.isConfigured ? r.curtains : []
            }));
        },
        // 바닥·벽 카드 이름 (직원 화면 "방 색 재기"가 자동으로 맞춘 카드를 보여 줄 때 씀)
        floorNames: FLOOR_NAMES,
        wallNames: WALL_NAMES,
        // 제안서 화면의 "견적서 저장" / "인쇄": 화면과 같은 디자인의 이미지를 만듦 (app.js)
        saveQuote: function() {
            syncToV1MasterRooms();
            if (typeof window.saveTicketImage === 'function') window.saveTicketImage();
        },
        // 카톡 글 복사 (62번): 이유 카드·견적서 내용을 글로 (app.js)
        copyQuoteText: function() {
            syncToV1MasterRooms();
            if (typeof window.copyTicketText === 'function') window.copyTicketText();
        },
        printQuote: function() {
            syncToV1MasterRooms();
            if (typeof window.printTicket === 'function') window.printTicket();
        },
        // 크기 측정 모드 전환: 전체(공간 치수) / 부분(창/커튼 치수) (43번)
        setSizeMode: function(mode) {
            const ed = state.editingRoom;
            if (!ed) return;
            ed.sizeMode = mode;
            if (mode === 'part') {
                if (ed.partWidth == null && ed.width) ed.partWidth = ed.width;
                if (ed.partHeight == null && ed.height) ed.partHeight = ed.height;
                if (!ed.spaceWidth && ed.width) ed.spaceWidth = ed.width;
                if (!ed.spaceHeight && ed.height) ed.spaceHeight = ed.height;
            } else if (mode === 'full') {
                if (ed.spaceWidth) ed.width = ed.spaceWidth;
                if (ed.spaceHeight) ed.height = ed.spaceHeight;
            }
            render();
        },
        // 치수 조금씩 바꾸기 (+100, −100, +1, −5 등, 41번, 43번). 0 미만 방지. 키패드가 열려 있으면 그 숫자도 함께 바뀜
        nudge: function(target, delta) {
            if (!state.editingRoom) return;
            const ed = state.editingRoom;
            const isPart = ed.sizeMode === 'part';
            let curVal = 0;
            if (target === 'width') curVal = isPart ? (ed.partWidth != null ? ed.partWidth : ed.width) : (ed.spaceWidth != null ? ed.spaceWidth : ed.width);
            else curVal = isPart ? (ed.partHeight != null ? ed.partHeight : ed.height) : (ed.spaceHeight != null ? ed.spaceHeight : ed.height);
            const v = Math.min(99999, Math.max(0, (parseInt(curVal, 10) || 0) + delta));
            if (target === 'width') {
                if (isPart) { ed.partWidth = v; ed.width = v; ed.paneBase = v; }      // 234번
                else { ed.spaceWidth = v; ed.width = v; }
            } else {
                if (isPart) { ed.partHeight = v; ed.height = v; }
                else { ed.spaceHeight = v; ed.height = v; }
            }
            const boxVal = document.getElementById(`displayVal_${target}`);
            if (boxVal) boxVal.textContent = v;
            if (state.keypadTarget === target) {
                const kpDisp = document.getElementById("v2KeypadValueDisplay");
                if (kpDisp) kpDisp.textContent = v;
            }
        },
        openKeypad: function(target) {
            state.keypadTarget = target;
            document.querySelectorAll('.measure-box').forEach(el => el.classList.remove('is-active'));
            const targetBox = document.getElementById(`measureBox_${target}`);
            if (targetBox) targetBox.classList.add('is-active');

            const ed = state.editingRoom;
            const isPart = ed && ed.sizeMode === 'part';
            let curVal = 0;
            if (target === 'width') curVal = isPart ? (ed.partWidth != null ? ed.partWidth : ed.width) : (ed.spaceWidth != null ? ed.spaceWidth : ed.width);
            else curVal = isPart ? (ed.partHeight != null ? ed.partHeight : ed.height) : (ed.spaceHeight != null ? ed.spaceHeight : ed.height);

            const pt = paneTarget(target), prow = pt && ed && Array.isArray(ed.panes) && ed.panes[pt.i];      // 216번: 장 줄 칸
            if (prow) curVal = (prow[pt.key] == null ? (pt.key === 'w' ? ed.width : ed.height) : prow[pt.key]) || 0;
            const lbl = prow ? `${pt.i + 1}번 줄 ${pt.key === 'w' ? '가로' : '높이'}` : (target === "width" ? "가로" : "높이");      // 303번: 결정 #413
            document.getElementById("v2KeypadTargetLabel").textContent = lbl;
            document.getElementById("v2KeypadValueDisplay").textContent = curVal;
            document.getElementById("v2VirtualKeypadSheet").classList.add("active");
            positionKeypad(target);
        },
        closeKeypad: function() {
            hideKeypadDirectly();
        },
        pressKey: function(k) {
            if (!state.keypadTarget || !state.editingRoom) return;
            {      // 216번: 장 줄 칸 (넣은 숫자는 그 줄에만, 그림 막대만 다시)
                const ed0 = state.editingRoom, pt = paneTarget(state.keypadTarget), prow = pt && Array.isArray(ed0.panes) && ed0.panes[pt.i];
                if (prow) {
                    let pv = String((prow[pt.key] == null ? (pt.key === 'w' ? ed0.width : ed0.height) : prow[pt.key]) || "0");
                    if (k === "C") pv = "0";
                    else if (k === "DEL") pv = pv.length > 1 ? pv.slice(0, -1) : "0";
                    else pv = pv === "0" ? k : (pv + k).slice(0, 4);
                    const nv = parseInt(pv, 10) || 0, full = paneFull(ed0);
                    if (pt.key === 'w' && k !== 'C' && k !== 'DEL' && full > 0 && paneSum(ed0, pt.i) + nv * (parseInt(prow.qty, 10) || 1) > full) return;      // 234번: 전체 가로를 넘는 숫자는 받지 않음(앞 숫자 그대로)
                    prow[pt.key] = nv;
                    document.getElementById("v2KeypadValueDisplay").textContent = prow[pt.key];
                    const pb = document.getElementById(`displayVal_${state.keypadTarget}`);
                    if (pb) { pb.textContent = prow[pt.key] || '—'; pb.classList.toggle('is-empty', !prow[pt.key]); }
                    panePush(ed0);      // 234번: 장 합계가 부분 가로를 밀어냄
                    refreshPaneBar();
                    return;
                }
            }
            const ed = state.editingRoom;
            const isPart = ed.sizeMode === 'part';
            let curVal = 0;
            if (state.keypadTarget === 'width') curVal = isPart ? (ed.partWidth != null ? ed.partWidth : ed.width) : (ed.spaceWidth != null ? ed.spaceWidth : ed.width);
            else curVal = isPart ? (ed.partHeight != null ? ed.partHeight : ed.height) : (ed.spaceHeight != null ? ed.spaceHeight : ed.height);

            let val = String(curVal || "0");
            if (k === "C") val = "0";
            else if (k === "DEL") val = val.length > 1 ? val.slice(0, -1) : "0";
            else val = val === "0" ? k : (val + k).slice(0, 5);

            const v = parseInt(val, 10);
            if (state.keypadTarget === 'width') {
                if (isPart) { ed.partWidth = v; ed.width = v; ed.paneBase = v; }      // 234번: 손으로 넣은 부분 가로 = 장 합계가 밀어내는 바닥
                else { ed.spaceWidth = v; ed.width = v; }
            } else {
                if (isPart) { ed.partHeight = v; ed.height = v; }
                else { ed.spaceHeight = v; ed.height = v; }
            }
            document.getElementById("v2KeypadValueDisplay").textContent = v;

            const boxVal = document.getElementById(`displayVal_${state.keypadTarget}`);
            if (boxVal) boxVal.textContent = v;
            refreshPaneBar();      // 216번: 전체 가로가 바뀌면 남는 폭(빗금)도
        },
        // 최종 제안의 시공비 입력: 직원 화면과 맞춘 뒤 세로 제안서 합계는 즉시 갱신하고 종이는 잠깐 기다렸다가 다시 그림 (40-2)
        updateInstallFee: function(val) {
            state.installFee = parseFloat(val) || 0;
            syncToV1MasterRooms();
            const totEl = document.getElementById('totalGrandPrice');
            const edTot = document.getElementById('finEdTotalNum');
            if (totEl && edTot) edTot.textContent = totEl.textContent;
            const edDep = document.getElementById('finEdDeposit');      // 230번: 계약금 · 잔금도 새 합계로
            if (edDep && typeof ticketData === 'function') { try { const dt = ticketData().depositText || ''; edDep.textContent = dt; edDep.hidden = !dt; } catch (e) {} }
            document.querySelectorAll('.fin-fee input, .fin-ed-fee-in').forEach(inp => {
                if (inp !== document.activeElement) inp.value = state.installFee;
            });
            cz.queueFinalPaper();
        },
        scrollFinalSec: function(secId) {
            const el = document.getElementById(secId);
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };
})();
