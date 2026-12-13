(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['room-model.js']='20261518';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
/* ==========================================================================
   Re.dam 공용 방 모형 핵심 모듈 (room-model.js · 489번 · 문서 #1186 · 결정 #782~#784)
   - 서버 공간 표 · 폰 실측 · 탭 공간 화면 · 입체 방 · 견적 품목이 공유하는 규격 판 2.
   - 금액 계산식 · 가격 숫자는 두지 않으며, 방 모형에서 견적 품목(크기·옵션)을 순수하게 뽑아
     pricing.js / costing.js에 그대로 넘깁니다.
   - DOM · 저장소와 무관한 순수 모듈로 브라우저(window.RedamRoomModel)와 Node(module.exports) 모두 동작.
   ========================================================================== */
(function (root) {
    'use strict';

    const SCHEMA_VERSION = 2;      // 공용 방 모형 규격 판 (489번)
    const ROOM_KINDS = ['거실', '안방', '작은방', '아이방', '서재', '주방', '알파룸', '드레스룸', '베란다'];
    const COMP_CODES = ['이중커튼', '겉지만', '속지만', '블라인드', '패널'];
    const LEGACY_COMP_TO_V2 = {
        double: '이중커튼', double_curtain: '이중커튼',
        drape_only: '겉지만', sheer_only: '속지만',
        blind_only: '블라인드', panel_only: '패널'
    };
    const V2_COMP_TO_LEGACY = {
        '이중커튼': 'double', '겉지만': 'drape_only', '속지만': 'sheer_only',
        '블라인드': 'blind_only', '패널': 'panel_only'
    };

    // 방 종류별 기본 치수(cm) — 거실은 가로:깊이 = 1:1.25 (결정 #784, 489번)
    const ROOM_DEFAULTS = {
        '거실':     { 가로: 400, 깊이: 500, 천장고: 235 },
        '안방':     { 가로: 360, 깊이: 380, 천장고: 235 },
        '작은방':   { 가로: 300, 깊이: 330, 천장고: 235 },
        '아이방':   { 가로: 300, 깊이: 330, 천장고: 235 },
        '서재':     { 가로: 300, 깊이: 330, 천장고: 235 },
        '주방':     { 가로: 320, 깊이: 360, 천장고: 235 },
        '알파룸':   { 가로: 280, 깊이: 300, 천장고: 235 },
        '드레스룸': { 가로: 240, 깊이: 280, 천장고: 235 },
        '베란다':   { 가로: 340, 깊이: 140, 천장고: 235 },
        '기본':     { 가로: 340, 깊이: 380, 천장고: 235 }
    };

    // 설치 기구 매핑 — data.js HW_NAMES와 동일 (489번)
    const INSTALL_TO_LEGACY = {
        '기본레일': { installType: 'rail', hwName: '기본 레일' },
        '봉25':     { installType: 'rod25', hwName: '25파이 봉' },
        '봉35':     { installType: 'rod35', hwName: '35파이 봉' },
        '패널2줄':  { installType: 'rail_2line', hwName: '2줄 패널 레일' },
        '패널3줄':  { installType: 'rail_3line', hwName: '3줄 패널 레일' }
    };
    const LEGACY_TO_INSTALL = {
        rail: '기본레일', rod25: '봉25', rod35: '봉35',
        rail_2line: '패널2줄', rail_3line: '패널3줄'
    };

    const DIR_KO_TO_EN = { '남': 'S', '동': 'E', '서': 'W', '북': 'N' };
    const DIR_VALID = ['E', 'W', 'S', 'N'];
    const DIR_OPP = { E: 'W', W: 'E', S: 'N', N: 'S' };
    const DEFAULT_BLIND_PAD = 10;      // 창밖덮기 기본 좌·우·아래 여유(cm, 435·458번)
    const DEFAULT_FLOOR_CLEAR = 1;     // 커튼 기본 바닥 띄움(cm, 422번 결정 #679)
    const MIN_DIM_CM = 10;             // 발주 최소 유효 치수(cm)

    // ---- 공통 보조 ----
    function deepClone(v) {
        if (v == null || typeof v !== 'object') return v;
        return JSON.parse(JSON.stringify(v));
    }
    function cmInt(v) {
        const n = Number(v);
        return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    }
    function numOrNull(v) {
        if (v === '' || v == null) return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
    }
    function nonNegInt(v, fallback) {
        const n = Number(v);
        if (!Number.isFinite(n)) return fallback;
        return Math.max(0, Math.round(n));
    }
    function normHex(v) {
        if (typeof v !== 'string') return null;
        const s = v.trim();
        return /^#?[0-9a-f]{6}$/i.test(s) ? '#' + s.replace('#', '').toLowerCase() : null;
    }
    function normDirs(raw) {
        const src = Array.isArray(raw) ? raw : (typeof raw === 'string' ? raw.split('') : []);
        const out = [];
        src.forEach(x => {
            const code = DIR_KO_TO_EN[x] || String(x || '').trim().toUpperCase();
            if (!DIR_VALID.includes(code)) return;
            if (out.includes(code) || out.includes(DIR_OPP[code]) || out.length >= 2) return;
            out.push(code);
        });
        return out;
    }
    function normHandKo(v) {
        if (v === '좌' || v === 'L' || v === 'left') return '좌';
        if (v === '우' || v === 'R' || v === 'right') return '우';
        return '우';
    }
    function handKoToCode(v) {
        return normHandKo(v) === '좌' ? 'L' : 'R';
    }
    function normOpenDirKo(v) {
        if (v === '왼쪽' || v === 'left') return '왼쪽';
        if (v === '오른쪽' || v === 'right') return '오른쪽';
        return '양쪽';
    }
    function openDirKoToLegacy(v) {
        const k = normOpenDirKo(v);
        return k === '왼쪽' ? 'left' : (k === '오른쪽' ? 'right' : undefined);
    }
    function normComp(v) {
        if (COMP_CODES.includes(v)) return v;
        if (LEGACY_COMP_TO_V2[v]) return LEGACY_COMP_TO_V2[v];
        return '이중커튼';
    }
    function normInstallKo(v, isPanel) {
        if (INSTALL_TO_LEGACY[v]) return v;
        if (LEGACY_TO_INSTALL[v]) return LEGACY_TO_INSTALL[v];
        return isPanel ? '패널2줄' : '기본레일';
    }

    // ---- 덩어리별 정규화 ----
    function defaultWalls(size) {
        const w = size.가로, d = size.깊이, h = size.천장고;
        return [
            { 벽번호: 0, 길이: w, 높이: h },
            { 벽번호: 1, 길이: d, 높이: h },
            { 벽번호: 2, 길이: w, 높이: h },
            { 벽번호: 3, 길이: d, 높이: h }
        ];
    }

    function normWindow(raw, idx, roomH) {
        const w = raw && typeof raw === 'object' ? raw : {};
        const gw = cmInt(w.가로 != null ? w.가로 : w.w);
        const gh = cmInt(w.높이 != null ? w.높이 : w.h);
        const sill = numOrNull(w.바닥높이 != null ? w.바닥높이 : w.sill);
        let shape = w.모양;
        if (shape !== '전창' && shape !== '반창' && shape !== '문창') {
            shape = (sill != null && sill > 0) ? '반창' : '전창';
        }
        const verD = nonNegInt(w.베란다깊이, 0);
        const verH = cmInt(w.베란다천장고) || null;
        return {
            창Id: String(w.창Id || w.id || ('win-' + (idx + 1))),
            벽: nonNegInt(w.벽 != null ? w.벽 : w.wall, 0),
            위치: numOrNull(w.위치 != null ? w.위치 : w.x),
            가로: gw > 0 ? gw : 240,
            높이: gh > 0 ? gh : Math.max(100, (roomH || 235) - 10),
            바닥높이: sill != null ? Math.max(0, Math.round(sill)) : null,
            모양: shape,
            베란다깊이: verD,
            베란다천장고: verH,
            짝수: cmInt(w.짝수) || null
        };
    }

    function normBox(raw, idx) {
        const b = raw && typeof raw === 'object' ? raw : {};
        const rawTops = Array.isArray(b.측정높이들) ? b.측정높이들 : (Array.isArray(b.tops) ? b.tops : []);
        const tops = rawTops.map(v => numOrNull(v)).filter(v => v != null && v > 0).map(v => Math.round(v * 10) / 10);
        const minTop = tops.length ? Math.floor(Math.min.apply(null, tops)) : 0;
        const explicitTop = cmInt(b.천장높이 != null ? b.천장높이 : b.top);
        const on = b.있음 !== false && b.on !== false;
        return {
            벽: nonNegInt(b.벽 != null ? b.벽 : b.wall, idx || 0),
            있음: on,
            깊이: nonNegInt(b.깊이 != null ? b.깊이 : b.d, 15),
            천장높이: explicitTop || minTop || null,
            측정높이들: tops,
            부분길이: cmInt(b.부분길이 != null ? b.부분길이 : b.len) || null,
            위치: numOrNull(b.위치 != null ? b.위치 : b.at)
        };
    }

    function normObstacle(raw, idx) {
        const o = raw && typeof raw === 'object' ? raw : {};
        return {
            id: String(o.id || ('obs-' + (idx + 1))),
            종류: String(o.종류 || '고정물'),
            벽: nonNegInt(o.벽, 0),
            위치: numOrNull(o.위치),
            가로: nonNegInt(o.가로, 0),
            높이: nonNegInt(o.높이, 0),
            깊이: nonNegInt(o.깊이, 0),
            바닥높이: nonNegInt(o.바닥높이, 0),
            메모: o.메모 ? String(o.메모) : ''
        };
    }

    function normProductPick(raw, kind) {
        if (!raw || typeof raw !== 'object') return null;
        const isBlind = kind === '블라인드';
        const isPanel = kind === '패널' || raw.주름 === 'panel' || raw.주름모양 === '패널' || raw.주름모양 === '판넬';
        const wo = (raw.우드옵션 && typeof raw.우드옵션 === 'object') ? raw.우드옵션 : {};
        return {
            원단Id: raw.원단Id != null ? String(raw.원단Id) : null,
            색이름: raw.색이름 ? String(raw.색이름) : '',
            자리키: raw.자리키 != null ? String(raw.자리키) : null,
            주름: isBlind ? '1.0' : (isPanel ? 'panel' : String(raw.주름 || '2.0')),
            주름모양: isBlind ? '민자' : (isPanel ? '패널' : (raw.주름모양 === '평주름' ? '평주름' : '나비주름')),
            형상기억: isBlind || isPanel ? false : Boolean(raw.형상기억),
            리드밴드: isBlind ? false : Boolean(raw.리드밴드),
            여는방향: (isBlind || isPanel) ? '양쪽' : normOpenDirKo(raw.여는방향),
            지정폭수: isBlind ? 0 : nonNegInt(raw.지정폭수, 0),
            지정폭수가로: isBlind ? 0 : nonNegInt(raw.지정폭수가로, 0),
            리담핏: isBlind ? false : Boolean(raw.리담핏),
            우드옵션: {
                리본끈: isBlind && Boolean(wo.리본끈),
                슬랫35: isBlind && Boolean(wo.슬랫35),
                라운드: isBlind && Boolean(wo.라운드)
            },
            원코드: isBlind && Boolean(raw.원코드),
            단가스냅샷: (raw.단가스냅샷 && typeof raw.단가스냅샷 === 'object') ? deepClone(raw.단가스냅샷) : null,
            원단출처: (raw.원단출처 && typeof raw.원단출처 === 'object') ? deepClone(raw.원단출처) : null
        };
    }

    function normBlindSplit(list) {
        if (!Array.isArray(list) || !list.length) return [];
        return list.map(row => {
            const r = row && typeof row === 'object' ? row : {};
            return {
                가로: numOrNull(r.가로 != null ? r.가로 : r.w),
                높이: numOrNull(r.높이 != null ? r.높이 : r.h),
                손잡이: normHandKo(r.손잡이 != null ? r.손잡이 : r.hand),
                수량: Math.max(1, Math.min(99, parseInt(r.수량 != null ? r.수량 : r.qty, 10) || 1))
            };
        });
    }

    function normZone(raw, idx, allWindows) {
        const z = raw && typeof raw === 'object' ? raw : {};
        const comp = normComp(z.구성);
        const isPanel = comp === '패널';
        const cr = (z.커튼범위 && typeof z.커튼범위 === 'object') ? z.커튼범위 : {};
        const br = (z.블라인드범위 && typeof z.블라인드범위 === 'object') ? z.블라인드범위 : {};
        const pad = (br.여유 && typeof br.여유 === 'object') ? br.여유 : {};
        const sel = (z.선택 && typeof z.선택 === 'object') ? z.선택 : {};
        const alt = (z.둘째후보 && typeof z.둘째후보 === 'object') ? z.둘째후보 : null;

        let targetIds = Array.isArray(z.대상창Ids) ? z.대상창Ids.map(String).filter(Boolean) : [];
        const wallNo = nonNegInt(z.벽, targetIds.length && allWindows.length
            ? ((allWindows.find(w => w.창Id === targetIds[0]) || {}).벽 || 0)
            : (allWindows[0] ? allWindows[0].벽 : 0));
        if (!targetIds.length && allWindows.length) {
            targetIds = allWindows.filter(w => w.벽 === wallNo).map(w => w.창Id);
        }

        const cBase = ['벽전체', '박스전체', '직접범위'].includes(cr.기준) ? cr.기준 : '벽전체';
        const cTop = ['박스최저', '천장', '직접'].includes(cr.위기준) ? cr.위기준 : '박스최저';
        const bMount = br.다는방식 === '창틀안매립' ? '창틀안매립' : '창밖덮기';
        const bTop = ['자동', '박스최저', '창위'].includes(br.위기준) ? br.위기준 : '자동';

        return {
            구간Id: String(z.구간Id || ('zone-' + (idx + 1))),
            이름: z.이름 ? String(z.이름) : '',
            대상창Ids: targetIds,
            벽: wallNo,
            구성: comp,
            커튼범위: {
                기준: cBase,
                직접가로: cmInt(cr.직접가로) || null,
                왼쪽비움: nonNegInt(cr.왼쪽비움, 0),
                오른쪽비움: nonNegInt(cr.오른쪽비움, 0),
                위기준: cTop,
                직접높이: cmInt(cr.직접높이) || null,
                바닥띄움: cr.바닥띄움 != null && Number.isFinite(Number(cr.바닥띄움)) ? Math.max(0, Math.round(Number(cr.바닥띄움))) : DEFAULT_FLOOR_CLEAR,
                바닥간격보정: Number.isFinite(Number(cr.바닥간격보정)) ? Number(cr.바닥간격보정) : 0,
                설치기구: normInstallKo(cr.설치기구, isPanel)
            },
            블라인드범위: {
                다는방식: bMount,
                여유: {
                    좌: numOrNull(pad.좌),
                    우: numOrNull(pad.우),
                    아래: numOrNull(pad.아래)
                },
                위기준: bTop,
                분할: normBlindSplit(br.분할)
            },
            선택: {
                겉지: normProductPick(sel.겉지, isPanel ? '패널' : '겉지'),
                속지: normProductPick(sel.속지, '속지'),
                블라인드: normProductPick(sel.블라인드, '블라인드')
            },
            둘째후보: alt ? {
                구성: normComp(alt.구성),
                선택: {
                    겉지: normProductPick(alt.선택 && alt.선택.겉지, alt.구성 === '패널' ? '패널' : '겉지'),
                    속지: normProductPick(alt.선택 && alt.선택.속지, '속지'),
                    블라인드: normProductPick(alt.선택 && alt.선택.블라인드, '블라인드')
                }
            } : null
        };
    }

    function normSurfaceSlot(raw, defaultInherit) {
        const s = (raw && typeof raw === 'object') ? raw : {};
        const hex = normHex(typeof raw === 'string' ? raw : s.hex);
        const lab = (s.Lab && typeof s.Lab === 'object' && [s.Lab.L, s.Lab.a, s.Lab.b].every(Number.isFinite))
            ? { L: Number(s.Lab.L), a: Number(s.Lab.a), b: Number(s.Lab.b) }
            : (Number.isFinite(s.L) && Number.isFinite(s.a) && Number.isFinite(s.b) ? { L: Number(s.L), a: Number(s.a), b: Number(s.b) } : null);
        return {
            hex: hex,
            Lab: lab,
            측정값들: s.측정값들 != null ? deepClone(s.측정값들) : null,
            광택: ['무광', '반광', '유광'].includes(s.광택) ? s.광택 : null,
            밝기자: typeof s.밝기자 === 'string' && s.밝기자 ? s.밝기자 : null,
            공통상속: s.공통상속 != null ? Boolean(s.공통상속) : Boolean(defaultInherit)
        };
    }

    function normFurniture(raw, idx) {
        const f = (raw && typeof raw === 'object') ? raw : {};
        const sz = (f.크기 && typeof f.크기 === 'object') ? f.크기 : {};
        const pos = (f.위치 && typeof f.위치 === 'object') ? f.위치 : {};
        const col = (f.색 && typeof f.색 === 'object') ? f.색 : {};
        return {
            id: String(f.id || ('fur-' + (idx + 1))),
            종류: String(f.종류 || f.type || '가구'),
            크기: {
                w: numOrNull(sz.w != null ? sz.w : f.w),
                d: numOrNull(sz.d != null ? sz.d : f.d),
                h: numOrNull(sz.h != null ? sz.h : f.h)
            },
            위치: {
                x: numOrNull(pos.x != null ? pos.x : f.x),
                z: numOrNull(pos.z != null ? pos.z : f.z),
                회전: numOrNull(pos.회전 != null ? pos.회전 : f.rot),
                벽: numOrNull(pos.벽 != null ? pos.벽 : f.wall),
                방향: pos.방향 != null ? pos.방향 : (f.face != null ? f.face : null)
            },
            색: {
                hex: normHex(typeof f.색 === 'string' ? f.색 : (col.hex || f.hex)),
                이름: col.이름 ? String(col.이름) : (f.cn ? String(f.cn) : '')
            },
            실측여부: Boolean(f.실측여부)
        };
    }

    // ---- 1. 공용 방 모형 생성 · 정규화 ----
    function normalizeRoomModel(raw, houseCommon) {
        const src = (raw && typeof raw === 'object') ? raw : {};
        const mIn = (src.meta && typeof src.meta === 'object') ? src.meta : {};
        const kind = String(mIn.종류 || src.종류 || src.roomType || '거실');
        const name = String(mIn.이름 || src.이름 || src.name || kind || '거실');
        const def = ROOM_DEFAULTS[kind] || ROOM_DEFAULTS['기본'];

        const archIn = (src.건축 && typeof src.건축 === 'object') ? src.건축 : {};
        const szIn = (archIn.크기 && typeof archIn.크기 === 'object') ? archIn.크기 : {};
        const commonH = houseCommon && cmInt(houseCommon.천장고);
        const size = {
            가로: cmInt(szIn.가로) || def.가로,
            깊이: cmInt(szIn.깊이) || def.깊이,
            천장고: cmInt(szIn.천장고) || commonH || def.천장고
        };

        const walls = (Array.isArray(archIn.벽) && archIn.벽.length)
            ? archIn.벽.map((w, i) => ({
                벽번호: nonNegInt(w && w.벽번호, i),
                길이: cmInt(w && w.길이) || ((i === 1 || i === 3) ? size.깊이 : size.가로),
                높이: cmInt(w && w.높이) || size.천장고
            }))
            : defaultWalls(size);

        const windows = Array.isArray(archIn.창)
            ? archIn.창.map((w, i) => normWindow(w, i, size.천장고))
            : [];

        const boxes = Array.isArray(archIn.박스)
            ? archIn.박스.map((b, i) => normBox(b, i))
            : [];

        const obstacles = Array.isArray(archIn.장애물)
            ? archIn.장애물.map((o, i) => normObstacle(o, i))
            : [];

        const zones = (Array.isArray(src.설치) && src.설치.length)
            ? src.설치.map((z, i) => normZone(z, i, windows))
            : [normZone({ 구간Id: 'zone-1', 구성: '이중커튼' }, 0, windows)];

        const surfIn = (src.표면 && typeof src.표면 === 'object') ? src.표면 : {};
        const moldIn = (surfIn.몰딩 && typeof surfIn.몰딩 === 'object') ? surfIn.몰딩 : {};
        const brIn = (surfIn.브릿지 && typeof surfIn.브릿지 === 'object') ? surfIn.브릿지 : {};

        const envIn = (src.환경 && typeof src.환경 === 'object') ? src.환경 : {};
        const inhIn = (envIn.공통상속 && typeof envIn.공통상속 === 'object') ? envIn.공통상속 : {};
        const ltIn = (envIn.조명상태 && typeof envIn.조명상태 === 'object') ? envIn.조명상태 : {};

        const cIn = (src.상담 && typeof src.상담 === 'object') ? src.상담 : {};
        const planCoord = (mIn.평면도좌표 && typeof mIn.평면도좌표 === 'object')
            ? { x: Number(mIn.평면도좌표.x) || 0, y: Number(mIn.평면도좌표.y) || 0, 회전: Number(mIn.평면도좌표.회전) || 0 }
            : null;

        return {
            meta: {
                id: mIn.id != null ? mIn.id : null,
                작업건Id: mIn.작업건Id != null ? mIn.작업건Id : null,
                규격판: SCHEMA_VERSION,
                이름: name,
                종류: kind,
                순서: nonNegInt(mIn.순서, 0),
                고친때: mIn.고친때 ? String(mIn.고친때) : null,
                기준평형Id: mIn.기준평형Id != null ? String(mIn.기준평형Id) : null,
                평면도좌표: planCoord
            },
            건축: {
                크기: size,
                벽: walls,
                창: windows,
                박스: boxes,
                장애물: obstacles
            },
            설치: zones,
            표면: {
                벽: normSurfaceSlot(surfIn.벽, false),
                바닥: normSurfaceSlot(surfIn.바닥, false),
                샷시: normSurfaceSlot(surfIn.샷시, true),
                몰딩: {
                    hex: normHex(moldIn.hex),
                    종류: moldIn.종류 ? String(moldIn.종류) : null,
                    공통상속: moldIn.공통상속 != null ? Boolean(moldIn.공통상속) : true
                },
                레일색: surfIn.레일색 ? String(surfIn.레일색) : null,
                브릿지: {
                    hex: normHex(brIn.hex),
                    Lab: (brIn.Lab && typeof brIn.Lab === 'object') ? deepClone(brIn.Lab) : null,
                    k: Number.isFinite(Number(brIn.k)) ? Number(brIn.k) : 0.5
                },
                색출처: surfIn.색출처 ? String(surfIn.색출처) : null
            },
            환경: {
                창방향: normDirs(envIn.창방향),
                층수: envIn.층수 != null ? envIn.층수 : null,
                창밖풍경: envIn.창밖풍경 ? String(envIn.창밖풍경) : null,
                공통상속: {
                    방향: inhIn.방향 != null ? Boolean(inhIn.방향) : false,
                    층수: inhIn.층수 != null ? Boolean(inhIn.층수) : true,
                    창밖: inhIn.창밖 != null ? Boolean(inhIn.창밖) : true,
                    샷시: inhIn.샷시 != null ? Boolean(inhIn.샷시) : true,
                    몰딩: inhIn.몰딩 != null ? Boolean(inhIn.몰딩) : true
                },
                조명상태: {
                    천장등: ltIn.천장등 != null ? deepClone(ltIn.천장등) : null,
                    간접등: Boolean(ltIn.간접등),
                    시간: ltIn.시간 != null ? deepClone(ltIn.시간) : null,
                    날씨: ltIn.날씨 != null ? String(ltIn.날씨) : null,
                    외부광: numOrNull(ltIn.외부광)
                }
            },
            가구: Array.isArray(src.가구) ? src.가구.map(normFurniture) : [],
            상담: {
                완료: Boolean(cIn.완료),
                진단됨: Boolean(cIn.진단됨),
                둘째줄대기: Boolean(cIn.둘째줄대기),
                둘째줄생성중: Boolean(cIn.둘째줄생성중),
                선택줄번호: cIn.선택줄번호 === 2 ? 2 : 1,
                빛가림: cIn.빛가림 || null,
                시선: cIn.시선 || null,
                속지느낌: cIn.속지느낌 || null,
                블라인드취향: cIn.블라인드취향 || null,
                분위기: cIn.분위기 || null,
                결: cIn.결 || null,
                색세기: cIn.색세기 || null,
                포인트색: cIn.포인트색 || null,
                포인트기법: cIn.포인트기법 || null,
                포인트열림: cIn.포인트열림 || null,
                색먼저: cIn.색먼저 || null,
                색잇기: cIn.색잇기 || null,
                개별취향: Boolean(cIn.개별취향),
                개별존재감: cIn.개별존재감 || null,
                바닥톤: cIn.바닥톤 || 'warm',
                벽톤: cIn.벽톤 || 'cool',
                채광수준: cIn.채광수준 || 'mid',
                카드부분: cIn.카드부분 ? deepClone(cIn.카드부분) : null,
                미리보기캐시: cIn.미리보기캐시 || null
            }
        };
    }

    function createRoomModel(input, houseCommon) {
        return normalizeRoomModel(input || {}, houseCommon);
    }

    // ---- 2. 집 공통 값 상속 적용 (원본은 건드리지 않고 실효 사본 반환) ----
    function resolveInherited(model, houseCommon) {
        const m = normalizeRoomModel(model);
        if (!houseCommon || typeof houseCommon !== 'object') return m;
        const hc = houseCommon;
        const inh = m.환경.공통상속;
        if (inh.방향 && !m.환경.창방향.length && hc.창방향) m.환경.창방향 = normDirs(hc.창방향);
        if (inh.층수 && m.환경.층수 == null && hc.층수 != null) m.환경.층수 = hc.층수;
        if (inh.창밖 && !m.환경.창밖풍경 && hc.창밖풍경) m.환경.창밖풍경 = String(hc.창밖풍경);
        if (m.표면.벽.공통상속 && !m.표면.벽.hex && hc.벽) m.표면.벽 = Object.assign({}, m.표면.벽, normSurfaceSlot(hc.벽, true));
        if (m.표면.바닥.공통상속 && !m.표면.바닥.hex && hc.바닥) m.표면.바닥 = Object.assign({}, m.표면.바닥, normSurfaceSlot(hc.바닥, true));
        if ((inh.샷시 || m.표면.샷시.공통상속) && !m.표면.샷시.hex && hc.샷시) m.표면.샷시 = Object.assign({}, m.표면.샷시, normSurfaceSlot(hc.샷시, true));
        if ((inh.몰딩 || m.표면.몰딩.공통상속) && !m.표면.몰딩.hex && hc.몰딩) {
            const hm = typeof hc.몰딩 === 'string' ? { hex: hc.몰딩 } : hc.몰딩;
            m.표면.몰딩.hex = normHex(hm.hex) || m.표면.몰딩.hex;
            if (!m.표면.몰딩.종류 && hm.종류) m.표면.몰딩.종류 = String(hm.종류);
        }
        return m;
    }

    // ---- 3. 방 모형 검증 ----
    function validateRoomModel(model) {
        const errors = [], warnings = [];
        if (!model || typeof model !== 'object') return { ok: false, errors: ['방 모형 객체가 비어 있습니다.'], warnings };
        if (!model.meta || model.meta.규격판 !== SCHEMA_VERSION) errors.push('meta.규격판이 ' + SCHEMA_VERSION + '가 아닙니다.');
        if (!model.meta || !String(model.meta.이름 || '').trim()) errors.push('공간 이름(meta.이름)이 비어 있습니다.');
        const arch = model.건축 || {};
        const sz = arch.크기 || {};
        if (!(cmInt(sz.가로) > 0 && cmInt(sz.깊이) > 0 && cmInt(sz.천장고) > 0)) {
            errors.push('건축.크기(가로·깊이·천장고)는 모두 0보다 큰 숫자여야 합니다.');
        }
        const walls = Array.isArray(arch.벽) ? arch.벽 : [];
        const wallLenOf = no => {
            const w = walls.find(x => x && x.벽번호 === no);
            if (w && cmInt(w.길이) > 0) return cmInt(w.길이);
            return (no === 1 || no === 3) ? cmInt(sz.깊이) : cmInt(sz.가로);
        };
        (Array.isArray(arch.창) ? arch.창 : []).forEach((w, i) => {
            if (!(cmInt(w.가로) > 0 && cmInt(w.높이) > 0)) errors.push((i + 1) + '번 창 크기가 0 이하입니다.');
            const wl = wallLenOf(w.벽);
            if (wl > 0 && cmInt(w.가로) > wl + 1) warnings.push((w.창Id || (i + 1) + '번 창') + ' 가로(' + w.가로 + 'cm)가 벽 길이(' + wl + 'cm)보다 큽니다.');
        });
        const zones = Array.isArray(model.설치) ? model.설치 : [];
        if (!zones.length) errors.push('설치 구간(설치[])이 최소 1개 이상 필요합니다.');
        zones.forEach((z, i) => {
            if (!COMP_CODES.includes(z.구성)) errors.push((i + 1) + '번 설치 구간의 구성(' + z.구성 + ')이 올바르지 않습니다.');
            if (z.구성 !== '블라인드') {
                const cr = z.커튼범위 || {};
                const wl = wallLenOf(z.벽);
                const clearSum = nonNegInt(cr.왼쪽비움, 0) + nonNegInt(cr.오른쪽비움, 0);
                if (cr.기준 !== '직접범위' && wl > 0 && clearSum >= wl) {
                    errors.push((z.구간Id || (i + 1) + '번 구간') + ' 좌·우 비움 합(' + clearSum + 'cm)이 벽 길이(' + wl + 'cm) 이상입니다.');
                }
            } else {
                const split = (z.블라인드범위 && Array.isArray(z.블라인드범위.분할)) ? z.블라인드범위.분할 : [];
                split.forEach((p, pi) => {
                    if (p.가로 != null && !(Number(p.가로) > 0)) errors.push((z.구간Id || (i + 1) + '번 구간') + ' 블라인드 ' + (pi + 1) + '번 장 가로가 0 이하입니다.');
                });
            }
        });
        return { ok: errors.length === 0, errors, warnings };
    }

    // ---- 4. 방 모형 → 설치 구간 크기 계산 (그림 = 견적 크기 100% 일치) ----
    function wallInfo(model, wallNo) {
        const arch = model.건축 || {};
        const sz = arch.크기 || {};
        const w = (arch.벽 || []).find(x => x && x.벽번호 === wallNo);
        const len = (w && cmInt(w.길이)) || ((wallNo === 1 || wallNo === 3) ? cmInt(sz.깊이) : cmInt(sz.가로));
        const h = (w && cmInt(w.높이)) || cmInt(sz.천장고);
        return { len, h };
    }

    function boxForWall(model, wallNo) {
        const boxes = (model.건축 && Array.isArray(model.건축.박스)) ? model.건축.박스 : [];
        return boxes.find(b => b && b.벽 === wallNo) || null;
    }

    // 벽의 커튼박스 발주 기준 높이(cm): 측정높이들 있으면 최저값(401번), 없으면 천장높이, 박스 없으면 0
    function boxEffectiveTop(box) {
        if (!box || box.있음 === false) return 0;
        if (Array.isArray(box.측정높이들) && box.측정높이들.length) {
            const valid = box.측정높이들.map(Number).filter(v => Number.isFinite(v) && v > 0);
            if (valid.length) return Math.floor(Math.min.apply(null, valid));
        }
        return cmInt(box.천장높이);
    }

    function zoneWindows(model, zone) {
        const all = (model.건축 && Array.isArray(model.건축.창)) ? model.건축.창 : [];
        if (Array.isArray(zone.대상창Ids) && zone.대상창Ids.length) {
            const picked = zone.대상창Ids.map(id => all.find(w => w.창Id === id)).filter(Boolean);
            if (picked.length) return picked;
        }
        const byWall = all.filter(w => w.벽 === zone.벽);
        return byWall.length ? byWall : all;
    }

    // 커튼 · 패널 구간 크기 산출 (422번 바닥 1cm 띄움 + 현장 예외 좌·우 비움 · 바닥/책상 띄움 포함)
    function calcCurtainZoneSize(model, zone) {
        const m = normalizeRoomModel(model);
        const z = zone || m.설치[0];
        const cr = z.커튼범위 || {};
        const wi = wallInfo(m, z.벽);
        const box = boxForWall(m, z.벽);
        const boxTop = boxEffectiveTop(box);
        const boxLen = (box && box.있음 !== false) ? cmInt(box.부분길이) : 0;
        const wins = zoneWindows(m, z);
        const winSum = wins.reduce((s, w) => s + cmInt(w.가로), 0);

        let baseW = wi.len;
        if (cr.기준 === '직접범위' && cmInt(cr.직접가로) > 0) {
            baseW = cmInt(cr.직접가로);
        } else if (cr.기준 === '박스전체') {
            baseW = boxLen || wi.len;
        } else {
            // '벽전체': 부분 박스가 있으면 그 길이, 없으면 벽 전체. 창 합보다 좁지 않게(phoneWallSize 호환)
            baseW = boxLen || wi.len;
            if (winSum > baseW && !cr.왼쪽비움 && !cr.오른쪽비움) baseW = winSum;
        }

        const leftClear = nonNegInt(cr.왼쪽비움, 0);
        const rightClear = nonNegInt(cr.오른쪽비움, 0);
        const width = Math.max(MIN_DIM_CM, baseW - leftClear - rightClear);

        let baseH = wi.h;
        if (cr.위기준 === '직접' && cmInt(cr.직접높이) > 0) {
            baseH = cmInt(cr.직접높이);
        } else if (cr.위기준 === '천장') {
            baseH = wi.h;
        } else {
            // '박스최저' (기본): 박스가 있으면 박스 최저 높이, 없으면 벽 천장고
            baseH = boxTop > 0 ? boxTop : wi.h;
        }

        const floorClear = cr.바닥띄움 != null && Number.isFinite(Number(cr.바닥띄움))
            ? Math.max(0, Math.round(Number(cr.바닥띄움)))
            : DEFAULT_FLOOR_CLEAR;
        const height = Math.max(MIN_DIM_CM, baseH - floorClear);
        const floorGap = Number.isFinite(Number(cr.바닥간격보정)) ? Number(cr.바닥간격보정) : 0;
        const inst = INSTALL_TO_LEGACY[cr.설치기구] || INSTALL_TO_LEGACY['기본레일'];

        return {
            width, height,
            baseWidth: baseW, baseHeight: baseH,
            leftClear, rightClear, floorClear, floorGap,
            boxTop,
            installType: inst.installType,
            hwName: inst.hwName
        };
    }

    // 블라인드 창 아래 여유(458번 결정 #751): 반창(바닥높이 > 0)은 창 아래 10cm, 바닥 위 1cm까지
    function blindHemBelow(win, overrideBelow) {
        if (overrideBelow != null && Number.isFinite(Number(overrideBelow))) {
            return Math.round(Number(overrideBelow));
        }
        const s = win ? win.바닥높이 : null;
        return (s != null && Number.isFinite(Number(s)) && Number(s) > 0)
            ? Math.min(DEFAULT_BLIND_PAD, Math.max(0, Math.round(Number(s)) - 1))
            : 0;
    }

    // 블라인드 창별 바깥 좌·우 여유 (435번 결정 #716 blindOuterPads 호환 + 직접 여유 예외 반영)
    function blindWindowPads(model, wins, idx, zone) {
        const br = zone.블라인드범위 || {};
        const padOv = br.여유 || {};
        const w = wins[idx];
        const wi = wallInfo(model, w.벽);
        const wallW = wi.len;
        let defL = DEFAULT_BLIND_PAD, defR = DEFAULT_BLIND_PAD;

        if (br.다는방식 === '창틀안매립') {
            defL = 0; defR = 0;
        } else if (w.위치 != null && wallW > 0) {
            const a = w.위치 - w.가로 / 2, b = w.위치 + w.가로 / 2;
            let spL = Math.max(0, Math.floor(a + wallW / 2 + 1e-6));
            let spR = Math.max(0, Math.floor(wallW / 2 - b + 1e-6));
            wins.forEach((o, j) => {
                if (j === idx || o.벽 !== w.벽 || o.위치 == null) return;
                if (o.위치 < w.위치) {
                    const g = a - (o.위치 + o.가로 / 2);
                    spL = Math.min(spL, g < 2 ? 0 : Math.floor(g / 2));
                } else {
                    const g = (o.위치 - o.가로 / 2) - b;
                    spR = Math.min(spR, g < 2 ? 0 : Math.floor(g / 2));
                }
            });
            defL = Math.min(DEFAULT_BLIND_PAD, Math.max(0, spL));
            defR = Math.min(DEFAULT_BLIND_PAD, Math.max(0, spR));
        } else if (wins.length > 1 && (model.meta.종류 === '베란다' || /베란다/.test(model.meta.이름 || ''))) {
            const sumW = wins.reduce((s, x) => s + x.가로, 0);
            const outer = wallW > 0 ? Math.min(DEFAULT_BLIND_PAD, Math.floor(Math.max(0, wallW - sumW) / 2)) : DEFAULT_BLIND_PAD;
            defL = idx === 0 ? outer : 0;
            defR = idx === wins.length - 1 ? outer : 0;
        } else if (wallW > 0) {
            const sumW = wins.reduce((s, x) => s + x.가로, 0);
            if (wins.length === 1) {
                const each = Math.min(DEFAULT_BLIND_PAD, Math.floor(Math.max(0, wallW - w.가로) / 2));
                defL = each; defR = each;
            } else if (sumW <= wallW) {
                const rem = Math.max(0, wallW - sumW);
                const each = rem <= 2 ? 0 : Math.min(DEFAULT_BLIND_PAD, Math.floor(rem / (2 * wins.length)));
                defL = each; defR = each;
            }
        }
        return {
            l: padOv.좌 != null ? Math.round(padOv.좌) : defL,
            r: padOv.우 != null ? Math.round(padOv.우) : defR
        };
    }

    // 블라인드 창 높이 산출 (458·464번: 매립은 창 높이 그대로, 창밖덮기는 박스 안부터 아래 여유까지)
    function blindWindowDrop(model, win, zone) {
        const br = zone.블라인드범위 || {};
        if (br.다는방식 === '창틀안매립') return Math.max(MIN_DIM_CM, win.높이);
        const below = blindHemBelow(win, br.여유 && br.여유.아래);
        const box = boxForWall(model, win.벽);
        const top = boxEffectiveTop(box);
        const s = win.바닥높이;
        if (br.위기준 !== '창위' && top > 0 && s != null && s >= 0 && top - s > win.높이) {
            return Math.max(MIN_DIM_CM, Math.round(top - s) + below);
        }
        return Math.max(MIN_DIM_CM, win.높이 + below);
    }

    // 블라인드 구간 크기 · 분할(panes) 산출
    function calcBlindZoneSize(model, zone) {
        const m = normalizeRoomModel(model);
        const z = zone || m.설치[0];
        const br = z.블라인드범위 || {};
        const wins = zoneWindows(m, z);
        const wi = wallInfo(m, z.벽);
        const split = Array.isArray(br.분할) ? br.분할 : [];

        // 1) 분할이 명시되어 있는 경우: 각 분할 장의 완성 폭을 그대로 사용(그림 = 견적 100% 일치)
        if (split.length) {
            const defH = wins.length ? Math.max.apply(null, wins.map(w => blindWindowDrop(m, w, z))) : wi.h;
            const rows = split.map(p => ({
                w: p.가로 != null ? Math.max(MIN_DIM_CM, Math.round(p.가로)) : null,
                h: p.높이 != null ? Math.max(MIN_DIM_CM, Math.round(p.높이)) : null,
                hand: handKoToCode(p.손잡이),
                qty: Math.max(1, Math.min(99, parseInt(p.수량, 10) || 1))
            }));
            const singlePlain = rows.length === 1 && rows[0].w == null && rows[0].qty === 1;
            if (singlePlain) {
                // 나누기 전 한 장(손잡이만 지정 등)
                const autoW = wins.length === 1
                    ? Math.max(MIN_DIM_CM, wins[0].가로 + blindWindowPads(m, wins, 0, z).l + blindWindowPads(m, wins, 0, z).r)
                    : wi.len;
                const h = rows[0].h != null ? rows[0].h : defH;
                const panes = rows[0].hand !== 'R' ? [{ w: null, h: null, hand: rows[0].hand, qty: 1 }] : null;
                return { width: autoW, height: h, panes, piecesCount: 1, mount: br.다는방식 };
            }
            const resolved = rows.map(r => ({
                w: r.w != null ? r.w : (wins[0] ? wins[0].가로 : wi.len),
                h: r.h != null ? r.h : defH,
                hand: r.hand,
                qty: r.qty
            }));
            const sumW = resolved.reduce((s, r) => s + r.w * r.qty, 0);
            const maxH = Math.max.apply(null, resolved.map(r => r.h));
            const sameH = resolved.every(r => r.h === resolved[0].h);
            const totalPieces = resolved.reduce((s, r) => s + r.qty, 0);
            if (resolved.length === 1 && resolved[0].qty === 1) {
                const p0 = resolved[0];
                const panes = p0.hand !== 'R' ? [{ w: null, h: null, hand: p0.hand, qty: 1 }] : null;
                return { width: p0.w, height: p0.h, panes, piecesCount: 1, mount: br.다는방식 };
            }
            return {
                width: sumW,
                height: maxH,
                panes: resolved.map(r => ({ w: r.w, h: sameH ? null : r.h, hand: r.hand, qty: r.qty })),
                piecesCount: totalPieces,
                mount: br.다는방식
            };
        }

        // 2) 분할이 없으면 대상 창에서 자동 계산
        if (!wins.length) {
            return { width: wi.len, height: wi.h, panes: null, piecesCount: 1, mount: br.다는방식 };
        }
        const rows = wins.map((w, i) => {
            const pad = blindWindowPads(m, wins, i, z);
            return {
                w: Math.max(MIN_DIM_CM, w.가로 + pad.l + pad.r),
                h: blindWindowDrop(m, w, z),
                hand: 'R',
                qty: 1
            };
        });
        if (rows.length === 1) {
            return { width: rows[0].w, height: rows[0].h, panes: null, piecesCount: 1, mount: br.다는방식 };
        }
        const sumW = rows.reduce((s, r) => s + r.w, 0);
        const maxH = Math.max.apply(null, rows.map(r => r.h));
        const sameH = rows.every(r => r.h === rows[0].h);
        return {
            width: sumW,
            height: maxH,
            panes: rows.map(r => ({ w: r.w, h: sameH ? null : r.h, hand: r.hand, qty: 1 })),
            piecesCount: rows.length,
            mount: br.다는방식
        };
    }

    // ---- 5. 유일한 순수 변환기: 방 모형 → 견적 품목 배열 (Pricing.priceItem 호환) ----
    function buildLabel(roomName, zoneName, kindWord, multiZone) {
        const zn = String(zoneName || '').trim();
        if (zn) {
            return zn.indexOf(roomName) === 0 ? (zn + ' ' + kindWord) : (roomName + ' ' + zn + ' ' + kindWord);
        }
        return roomName + ' ' + kindWord;
    }

    function toQuoteItems(model, opts) {
        const o = opts && typeof opts === 'object' ? opts : {};
        const m = o.houseCommon ? resolveInherited(model, o.houseCommon) : normalizeRoomModel(model);
        const roomId = nonNegInt(o.roomId, 1) || 1;
        const multiZone = m.설치.length > 1;
        const hwPriceFn = typeof o.hwPriceOf === 'function'
            ? o.hwPriceOf
            : (typeof root.hwPriceOf === 'function' ? root.hwPriceOf : null);
        const ratesFn = typeof o.optionRatesOf === 'function'
            ? o.optionRatesOf
            : (typeof root.optionRatesNow === 'function' ? root.optionRatesNow : null);

        const out = [];
        let seq = 0;

        m.설치.forEach(zone => {
            const useAlt = Boolean(o.useAlt && zone.둘째후보);
            const comp = useAlt ? zone.둘째후보.구성 : zone.구성;
            const sel = useAlt ? zone.둘째후보.선택 : zone.선택;

            if (comp === '블라인드') {
                const bs = calcBlindZoneSize(m, zone);
                const pick = sel.블라인드 || normProductPick({}, '블라인드');
                const src = pick.원단출처 || {};
                seq++;
                const rates = pick.단가스냅샷 ? deepClone(pick.단가스냅샷) : (ratesFn ? ratesFn('none') : undefined);
                out.push({
                    id: roomId * 100 + seq,
                    zoneId: zone.구간Id,
                    label: buildLabel(m.meta.이름, zone.이름, '블라인드', multiZone),
                    presetType: 'blind',
                    width: bs.width,
                    height: bs.height,
                    pleat: '1.0',
                    pleatType: '민자',
                    bookFilter: 'ALL',
                    fabricId: pick.원단Id,
                    colorName: pick.색이름 || '',
                    seatKey: pick.자리키 || null,
                    baseFabricId: src.baseFabricId != null ? src.baseFabricId : pick.원단Id,
                    baseColorName: src.baseColorName != null ? src.baseColorName : (pick.색이름 || ''),
                    custPicked: src.custPicked != null ? Boolean(src.custPicked) : Boolean(pick.원단Id),
                    pickDir: src.pickDir || null,
                    toneStep: src.toneStep || 0,
                    aiPick: src.aiPick || null,
                    staffPick: src.staffPick || null,
                    staffPicked: Boolean(src.staffPicked),
                    changeReason: src.changeReason || null,
                    installType: 'none',
                    floorGap: 0,
                    hwName: '블라인드 일체형',
                    hwPrice: 0,
                    shapeFee: 0,
                    leadBand: false,
                    hotelFit: false,
                    pok: undefined,
                    pokW: undefined,
                    openDir: undefined,
                    woodRibbon: Boolean(pick.우드옵션 && pick.우드옵션.리본끈),
                    wood35: Boolean(pick.우드옵션 && pick.우드옵션.슬랫35),
                    woodRound: Boolean(pick.우드옵션 && pick.우드옵션.라운드),
                    oneCord: Boolean(pick.원코드),
                    panes: bs.panes ? deepClone(bs.panes) : undefined,
                    rates: rates
                });
                return;
            }

            const cs = calcCurtainZoneSize(m, zone);
            // 정렬 순서: 속지 먼저, 겉지 나중(concierge.js 3041줄 호환)
            const slots = comp === '이중커튼'
                ? [{ key: '속지', presetType: 'sheer', word: '속커튼' }, { key: '겉지', presetType: 'drape', word: '겉커튼' }]
                : comp === '속지만'
                    ? [{ key: '속지', presetType: 'sheer', word: '속커튼' }]
                    : comp === '패널'
                        ? [{ key: '겉지', presetType: 'panel', word: '패널' }]
                        : [{ key: '겉지', presetType: 'drape', word: '겉커튼' }];

            slots.forEach(slot => {
                const isPanel = slot.presetType === 'panel';
                const pick = sel[slot.key] || normProductPick({}, isPanel ? '패널' : slot.key);
                const src = pick.원단출처 || {};
                const instType = cs.installType;
                const instName = cs.hwName;
                const hwPrice = hwPriceFn ? hwPriceFn(instType) : undefined;
                const rates = pick.단가스냅샷 ? deepClone(pick.단가스냅샷) : (ratesFn ? ratesFn(instType) : undefined);
                const hasPok = pick.지정폭수 > 0;
                seq++;
                out.push({
                    id: roomId * 100 + seq,
                    zoneId: zone.구간Id,
                    label: buildLabel(m.meta.이름, zone.이름, slot.word, multiZone),
                    presetType: slot.presetType,
                    width: cs.width,
                    height: cs.height,
                    pleat: isPanel ? 'panel' : (pick.주름 || '2.0'),
                    pleatType: isPanel ? '패널' : (pick.주름모양 || '나비주름'),
                    bookFilter: 'ALL',
                    fabricId: pick.원단Id,
                    colorName: pick.색이름 || '',
                    seatKey: pick.자리키 || null,
                    baseFabricId: src.baseFabricId != null ? src.baseFabricId : pick.원단Id,
                    baseColorName: src.baseColorName != null ? src.baseColorName : (pick.색이름 || ''),
                    custPicked: src.custPicked != null ? Boolean(src.custPicked) : Boolean(pick.원단Id),
                    pickDir: src.pickDir || null,
                    toneStep: src.toneStep || 0,
                    aiPick: src.aiPick || null,
                    staffPick: src.staffPick || null,
                    staffPicked: Boolean(src.staffPicked),
                    changeReason: src.changeReason || null,
                    installType: instType,
                    floorGap: cs.floorGap,
                    hwName: instName,
                    hwPrice: hwPrice,
                    shapeFee: (isPanel || !pick.형상기억) ? 0 : 1,
                    leadBand: Boolean(pick.리드밴드),
                    hotelFit: isPanel ? false : Boolean(pick.리담핏),
                    pok: hasPok ? pick.지정폭수 : undefined,
                    pokW: hasPok ? (pick.지정폭수가로 || cs.width) : undefined,
                    openDir: isPanel ? undefined : openDirKoToLegacy(pick.여는방향),
                    woodRibbon: false,
                    wood35: false,
                    woodRound: false,
                    oneCord: false,
                    panes: undefined,
                    rates: rates
                });
            });
        });

        return out;
    }

    // ---- 6. 기존 폰 실측(판 1) → 공용 방 모형(판 2) 무손실 변환 ----
    function fromLegacyPhoneMeasure(m, opts) {
        const o = opts && typeof opts === 'object' ? opts : {};
        const p = (m && typeof m === 'object') ? m : {};
        const kind = String(p.종류 || (ROOM_KINDS.includes(p.이름) ? p.이름 : '거실'));
        const name = String(p.이름 || kind);
        const def = ROOM_DEFAULTS[kind] || ROOM_DEFAULTS['기본'];

        const sp = (p.공간 && cmInt(p.공간.w) > 0) ? p.공간 : (p.전체 || {});
        const cw = p.커튼벽 || null;
        const roomW = cmInt(sp.w) || cmInt(cw && cw.w) || def.가로;
        const roomD = cmInt(sp.d) || def.깊이;
        const roomH = cmInt(sp.h) || cmInt(cw && cw.h) || def.천장고;

        const rawWins = Array.isArray(p.창) ? p.창.filter(w => w && cmInt(w.w) > 0 && cmInt(w.h) > 0) : [];
        const verandaD = (p.베란다 && typeof p.베란다 === 'object') ? nonNegInt(p.베란다.깊이 || p.베란다.d, 0) : (p.베란다 ? 120 : 0);
        const verandaH = (p.베란다 && typeof p.베란다 === 'object') ? (cmInt(p.베란다.천장고 || p.베란다.h) || null) : null;

        const wins = rawWins.map((w, i) => ({
            창Id: 'win-' + (i + 1),
            벽: w.wall != null ? nonNegInt(w.wall, 0) : 0,
            위치: numOrNull(w.x),
            가로: cmInt(w.w),
            높이: cmInt(w.h),
            바닥높이: numOrNull(w.sill) != null ? Math.max(0, Math.round(Number(w.sill))) : null,
            모양: (numOrNull(w.sill) != null && Number(w.sill) > 0) ? '반창' : '전창',
            베란다깊이: w.verandaD != null ? nonNegInt(w.verandaD, 0) : verandaD,
            베란다천장고: cmInt(w.verandaH) || verandaH,
            짝수: Array.isArray(w.blinds) && w.blinds.length >= 2 ? w.blinds.length : null
        }));

        const boxes = [];
        if (p.박스 === false) {
            boxes.push({ 벽: 0, 있음: false, 깊이: 0, 천장높이: null, 측정높이들: [], 부분길이: null, 위치: null });
        } else if (p.박스 && typeof p.박스 === 'object') {
            boxes.push({
                벽: 0,
                있음: true,
                깊이: nonNegInt(p.박스.d, 15),
                천장높이: cmInt(p.박스.top) || null,
                측정높이들: Array.isArray(p.박스.tops) ? p.박스.tops : [],
                부분길이: cmInt(p.박스.len) || null,
                위치: numOrNull(p.박스.at)
            });
        }
        // 창별 개별 boxTop이 있으면 해당 벽 박스도 반영(464번)
        rawWins.forEach((w, i) => {
            const wallNo = wins[i].벽;
            if (w.boxTop != null && !boxes.some(b => b.벽 === wallNo)) {
                const bt = cmInt(w.boxTop);
                boxes.push({ 벽: wallNo, 있음: bt > 0, 깊이: bt > 0 ? 15 : 0, 천장높이: bt || null, 측정높이들: [], 부분길이: null, 위치: null });
            }
        });

        // 블라인드 분할(w.blinds · 손잡이 · adjL/adjR)을 판 2 완성 폭으로 무손실 변환
        const baseModel = createRoomModel({
            meta: { id: o.id != null ? o.id : (p.id != null ? p.id : null), 작업건Id: o.작업건Id != null ? o.작업건Id : null, 이름: name, 종류: kind, 순서: nonNegInt(o.순서, 0), 고친때: o.고친때 || null },
            건축: { 크기: { 가로: roomW, 깊이: roomD, 천장고: roomH }, 창: wins, 박스: boxes }
        });

        const firstWin = rawWins[0] || null;
        const mount = (firstWin && firstWin.mount === 'in') ? '창틀안매립' : '창밖덮기';
        const comp = normComp(p.구성);
        const blindSplits = [];
        const tempZone = normZone({
            벽: wins[0] ? wins[0].벽 : 0,
            대상창Ids: wins.map(w => w.창Id),
            구성: '블라인드',
            블라인드범위: { 다는방식: mount }
        }, 0, wins);

        rawWins.forEach((rw, i) => {
            const wObj = wins[i];
            const autoPad = blindWindowPads(baseModel, wins, i, tempZone);
            const padL = numOrNull(rw.adjL) != null ? Math.round(Number(rw.adjL)) : autoPad.l;
            const padR = numOrNull(rw.adjR) != null ? Math.round(Number(rw.adjR)) : autoPad.r;
            const dropH = blindWindowDrop(baseModel, wObj, tempZone);
            const bs = Array.isArray(rw.blinds) && rw.blinds.length >= 2
                ? rw.blinds.map(b => ({ w: cmInt(b && b.w), side: (b && b.side) || '' })).filter(b => b.w > 0)
                : null;
            if (bs && bs.length >= 2) {
                const last = bs.length - 1;
                bs.forEach((b, bi) => {
                    const bw = Math.max(MIN_DIM_CM, b.w + (bi === 0 ? padL : 0) + (bi === last ? padR : 0));
                    blindSplits.push({ 가로: bw, 높이: dropH, 손잡이: normHandKo(b.side || rw.side), 수량: 1 });
                });
            } else {
                blindSplits.push({ 가로: Math.max(MIN_DIM_CM, wObj.가로 + padL + padR), 높이: dropH, 손잡이: normHandKo(rw.side), 수량: 1 });
            }
        });
        // 높이가 모두 같으면 높이 칸을 null로 깔끔하게 정리
        if (blindSplits.length > 1 && blindSplits.every(r => r.높이 === blindSplits[0].높이)) {
            blindSplits.forEach(r => { r.높이 = null; });
        }

        const c = p.색 || {};
        const wallHex = normHex(c.벽);
        const rawFloor = normHex(c.바닥);
        const tiltedFloor = ['무광', '반광', '유광'].includes(c.바닥광) && normHex(c.바닥추천);
        const floorHex = (rawFloor && tiltedFloor) || rawFloor;
        const sashHex = normHex(c.샷시);

        const zoneObj = {
            구간Id: 'zone-1',
            이름: '',
            대상창Ids: wins.map(w => w.창Id),
            벽: wins[0] ? wins[0].벽 : 0,
            구성: comp,
            커튼범위: {
                기준: cw && cw.w > 0 && cw.w !== roomW ? '직접범위' : '벽전체',
                직접가로: cw && cw.w > 0 && cw.w !== roomW ? Math.max(cmInt(cw.w), cmInt(cw.wins)) : null,
                왼쪽비움: 0,
                오른쪽비움: 0,
                위기준: cw && cw.h > 0 && (!boxes.length || boxes[0].있음 === false) ? '직접' : '박스최저',
                직접높이: cw && cw.h > 0 && (!boxes.length || boxes[0].있음 === false) ? cmInt(cw.h) : null,
                바닥띄움: DEFAULT_FLOOR_CLEAR,
                바닥간격보정: 0,
                설치기구: '기본레일'
            },
            블라인드범위: {
                다는방식: mount,
                여유: {
                    좌: rawWins.length === 1 ? numOrNull(rawWins[0].adjL) : null,
                    우: rawWins.length === 1 ? numOrNull(rawWins[0].adjR) : null,
                    아래: null
                },
                위기준: '자동',
                분할: blindSplits
            }
        };

        return createRoomModel({
            meta: baseModel.meta,
            건축: baseModel.건축,
            설치: [zoneObj],
            표면: {
                벽: { hex: wallHex, 공통상속: false },
                바닥: {
                    hex: floorHex,
                    측정값들: c.바닥묶음 ? deepClone(c.바닥묶음) : (rawFloor ? { raw: rawFloor } : null),
                    광택: ['무광', '반광', '유광'].includes(c.바닥광) ? c.바닥광 : null,
                    밝기자: typeof c.바닥밝기 === 'string' ? c.바닥밝기 : null,
                    공통상속: false
                },
                샷시: { hex: sashHex, 공통상속: !sashHex },
                색출처: (wallHex && floorHex) ? 'phone' : null
            },
            환경: {
                창방향: normDirs(p.방향),
                층수: p.층수 != null ? p.층수 : null,
                창밖풍경: p.창밖 ? String(p.창밖) : null,
                공통상속: { 방향: false, 층수: p.층수 == null, 창밖: !p.창밖, 샷시: !sashHex, 몰딩: true }
            },
            가구: Array.isArray(p.가구) ? p.가구.map(normFurniture) : []
        });
    }

    // ---- 7. 기존 앱 공간(roomsCart / rooms) → 공용 방 모형(판 2) 무손실 변환 ----
    function legacyCurtainToPick(c, kind) {
        if (!c || typeof c !== 'object') return null;
        const isBlind = kind === '블라인드' || c.presetType === 'blind';
        return normProductPick({
            원단Id: c.fabricId || null,
            색이름: c.colorName || '',
            자리키: c.seatKey || null,
            주름: isBlind ? '1.0' : String(c.pleat || '2.0'),
            주름모양: isBlind ? '민자' : (c.pleatType || '나비주름'),
            형상기억: !isBlind && Number(c.shapeFee) > 0,
            리드밴드: !isBlind && Boolean(c.leadBand),
            여는방향: normOpenDirKo(c.openDir),
            지정폭수: nonNegInt(c.pok, 0),
            지정폭수가로: nonNegInt(c.pokW, 0),
            리담핏: !isBlind && Boolean(c.hotelFit),
            우드옵션: {
                리본끈: isBlind && Boolean(c.woodRibbon),
                슬랫35: isBlind && Boolean(c.wood35),
                라운드: isBlind && Boolean(c.woodRound)
            },
            원코드: isBlind && Boolean(c.oneCord),
            단가스냅샷: c.rates ? deepClone(c.rates) : null,
            원단출처: {
                baseFabricId: c.baseFabricId || null,
                baseColorName: c.baseColorName || '',
                custPicked: Boolean(c.custPicked),
                pickDir: c.pickDir || null,
                toneStep: c.toneStep || 0,
                aiPick: c.aiPick || null,
                staffPick: c.staffPick || null,
                staffPicked: Boolean(c.staffPicked),
                changeReason: c.changeReason || null
            }
        }, kind);
    }

    function fromLegacyRoom(r, opts) {
        const o = opts && typeof opts === 'object' ? opts : {};
        const src = (r && typeof r === 'object') ? r : {};
        const kind = String(src.roomType || (ROOM_KINDS.includes(src.name) ? src.name : '거실'));
        const name = String(src.name || kind);
        const def = ROOM_DEFAULTS[kind] || ROOM_DEFAULTS['기본'];
        const curtains = Array.isArray(src.curtains) ? src.curtains : [];
        const c0 = curtains[0] || {};
        const sheer = curtains.find(c => c.presetType === 'sheer') || null;
        const drape = curtains.find(c => c.presetType === 'drape') || null;
        const panel = curtains.find(c => c.presetType === 'panel' || c.pleat === 'panel') || null;
        const blind = curtains.find(c => c.presetType === 'blind') || null;

        let comp = '이중커튼';
        if (blind) comp = '블라인드';
        else if (panel) comp = '패널';
        else if (sheer && drape) comp = '이중커튼';
        else if (sheer) comp = '속지만';
        else if (drape) comp = '겉지만';
        else if (src.planComp) comp = normComp(src.planComp);

        const itemW = cmInt(c0.width) || cmInt(src.width) || def.가로;
        const itemH = cmInt(c0.height) || cmInt(src.height) || def.천장고;
        const roomW = cmInt(src.spaceWidth) || itemW;
        const roomH = cmInt(src.spaceHeight) || (comp === '블라인드' ? itemH : (itemH + DEFAULT_FLOOR_CLEAR));
        const r3 = (src.room3d && typeof src.room3d === 'object') ? src.room3d : null;
        const roomD = (r3 && r3.R && Number(r3.R.D) > 0) ? Math.round(Number(r3.R.D) * 100) : def.깊이;

        // 커튼박스 측정높이들(401번) 보존
        const boxTops = Array.isArray(src.boxTops) ? src.boxTops.filter(v => Number(v) > 0) : [];
        const boxes = [];
        if (boxTops.length) {
            boxes.push({ 벽: 0, 있음: true, 깊이: 15, 천장높이: Math.floor(Math.min.apply(null, boxTops)), 측정높이들: boxTops.slice(), 부분길이: null, 위치: null });
        }

        // 블라인드 분할 보존
        const rawPanes = (blind && Array.isArray(blind.panes) && blind.panes.length) ? blind.panes : (Array.isArray(src.panes) ? src.panes : null);
        let split = [];
        if (rawPanes && rawPanes.length) {
            split = rawPanes.map(p => ({
                가로: p.w != null ? cmInt(p.w) : itemW,
                높이: p.h != null ? cmInt(p.h) : itemH,
                손잡이: normHandKo(p.hand),
                수량: Math.max(1, parseInt(p.qty, 10) || 1)
            }));
        } else if (comp === '블라인드') {
            split = [{ 가로: itemW, 높이: itemH, 손잡이: '우', 수량: 1 }];
        }

        const curtainRef = drape || sheer || panel || c0;
        const curInst = normInstallKo(curtainRef.installType, comp === '패널');

        // 표면 색(measuredColor 무손실 보존 — wall · floor · bridge · bridgeK · sash · furniture)
        const mc = (src.measuredColor && typeof src.measuredColor === 'object') ? src.measuredColor : {};
        const slotFromMc = (part, defInh) => {
            if (!part || typeof part !== 'object') return { hex: null, 공통상속: defInh };
            return {
                hex: normHex(part.hex),
                Lab: (Number.isFinite(part.L) && Number.isFinite(part.a) && Number.isFinite(part.b)) ? { L: part.L, a: part.a, b: part.b } : null,
                측정값들: part.phone ? deepClone(part.phone) : null,
                광택: part.phone && part.phone.gloss ? part.phone.gloss : null,
                밝기자: part.phone && part.phone.ruler ? part.phone.ruler : null,
                공통상속: false
            };
        };

        const furList = Array.isArray(mc.furniture)
            ? mc.furniture.map((f, i) => normFurniture({ id: 'fur-' + (i + 1), 종류: f.kind || f.name || '가구', 색: { hex: f.hex, 이름: f.name || '' } }, i))
            : [];

        const altLine = (src.altLine && typeof src.altLine === 'object' && Array.isArray(src.altLine.curtains)) ? src.altLine : null;
        let altObj = null;
        if (altLine) {
            const aS = altLine.curtains.find(c => c.presetType === 'sheer');
            const aD = altLine.curtains.find(c => c.presetType === 'drape');
            const aB = altLine.curtains.find(c => c.presetType === 'blind');
            const aComp = aB ? '블라인드' : (aS && aD ? '이중커튼' : (aS ? '속지만' : '겉지만'));
            altObj = {
                구성: aComp,
                선택: {
                    겉지: legacyCurtainToPick(aD, '겉지'),
                    속지: legacyCurtainToPick(aS, '속지'),
                    블라인드: legacyCurtainToPick(aB, '블라인드')
                }
            };
        }

        return createRoomModel({
            meta: {
                id: o.id != null ? o.id : (src.serverId != null ? src.serverId : null),
                작업건Id: o.작업건Id != null ? o.작업건Id : null,
                이름: name,
                종류: kind,
                순서: nonNegInt(o.순서, 0),
                고친때: o.고친때 || null
            },
            건축: {
                크기: { 가로: roomW, 깊이: roomD, 천장고: roomH },
                창: [{ 창Id: 'win-1', 벽: 0, 위치: 0, 가로: itemW, 높이: itemH, 바닥높이: 0, 모양: '전창', 베란다깊이: 0, 베란다천장고: null }],
                박스: boxes
            },
            설치: [{
                구간Id: 'zone-1',
                이름: '',
                대상창Ids: ['win-1'],
                벽: 0,
                구성: comp,
                커튼범위: {
                    기준: '직접범위',
                    직접가로: itemW,
                    왼쪽비움: 0,
                    오른쪽비움: 0,
                    위기준: '직접',
                    직접높이: itemH + DEFAULT_FLOOR_CLEAR,
                    바닥띄움: DEFAULT_FLOOR_CLEAR,
                    바닥간격보정: Number(curtainRef.floorGap) || 0,
                    설치기구: curInst
                },
                블라인드범위: {
                    다는방식: '창밖덮기',
                    여유: { 좌: 0, 우: 0, 아래: 0 },
                    위기준: '창위',
                    분할: split
                },
                선택: {
                    겉지: legacyCurtainToPick(panel || drape, comp === '패널' ? '패널' : '겉지'),
                    속지: legacyCurtainToPick(sheer, '속지'),
                    블라인드: legacyCurtainToPick(blind, '블라인드')
                },
                둘째후보: altObj
            }],
            표면: {
                벽: slotFromMc(mc.wall, false),
                바닥: slotFromMc(mc.floor, false),
                샷시: slotFromMc(mc.sash, true),
                브릿지: {
                    hex: mc.bridge ? normHex(mc.bridge.hex) : null,
                    Lab: (mc.bridge && Number.isFinite(mc.bridge.L)) ? { L: mc.bridge.L, a: mc.bridge.a, b: mc.bridge.b } : null,
                    k: Number.isFinite(Number(mc.bridgeK)) ? Number(mc.bridgeK) : 0.5
                },
                색출처: src.colorSrc || null
            },
            환경: {
                창방향: normDirs(src.windowDir)
            },
            가구: furList,
            상담: {
                완료: Boolean(src.isConfigured),
                진단됨: Boolean(src.diagnosed),
                둘째줄대기: Boolean(src.pickPending),
                둘째줄생성중: Boolean(src.altBuilding),
                선택줄번호: src.lineNo === 2 ? 2 : 1,
                빛가림: src.lightBlock || null,
                시선: src.privacy || null,
                속지느낌: src.sheerFeel || null,
                블라인드취향: src.blindWant || null,
                분위기: src.wantMood || src.mood || null,
                결: src.ownTex || null,
                색세기: src.colorStrength || null,
                포인트색: src.colorAccent || null,
                포인트기법: src.pointTech || null,
                포인트열림: src.pointOpen || null,
                색먼저: src.colorFirst || null,
                색잇기: src.linkDir || null,
                개별취향: Boolean(src.ownTaste),
                개별존재감: src.ownPres || null,
                바닥톤: src.floorTone || 'warm',
                벽톤: src.wallTone || 'cool',
                채광수준: src.lightLevel || 'mid',
                카드부분: src.cardParts ? deepClone(src.cardParts) : null
            }
        });
    }

    // ---- 8. 공간 화면(1안-A 고정 초점 휠 6판 · 결정 #784) 왼쪽 레일용 요약 ----
    function toSpaceSummary(model, opts) {
        const m = normalizeRoomModel(model);
        const z0 = m.설치[0];
        const isBlind = z0.구성 === '블라인드';
        const dim = isBlind ? calcBlindZoneSize(m, z0) : calcCurtainZoneSize(m, z0);
        const dimText = isBlind && dim.piecesCount > 1
            ? (dim.width + ' × ' + dim.height + ' · ' + dim.piecesCount + '장')
            : (dim.width + ' × ' + dim.height);
        const sel = z0.선택 || {};
        const swatches = [];
        if (isBlind) {
            swatches.push({ kind: '블라인드', fabricId: sel.블라인드 && sel.블라인드.원단Id, colorName: (sel.블라인드 && sel.블라인드.색이름) || '', filled: Boolean(sel.블라인드 && sel.블라인드.원단Id) });
        } else {
            if (z0.구성 === '이중커튼' || z0.구성 === '속지만') {
                swatches.push({ kind: '속지', fabricId: sel.속지 && sel.속지.원단Id, colorName: (sel.속지 && sel.속지.색이름) || '', filled: Boolean(sel.속지 && sel.속지.원단Id) });
            }
            if (z0.구성 === '이중커튼' || z0.구성 === '겉지만' || z0.구성 === '패널') {
                swatches.push({ kind: z0.구성 === '패널' ? '패널' : '겉지', fabricId: sel.겉지 && sel.겉지.원단Id, colorName: (sel.겉지 && sel.겉지.색이름) || '', filled: Boolean(sel.겉지 && sel.겉지.원단Id) });
            }
        }
        const firstSplit = (z0.블라인드범위 && z0.블라인드범위.분할 && z0.블라인드범위.분할[0]) || null;
        return {
            id: m.meta.id,
            name: m.meta.이름,
            kind: m.meta.종류,
            dimText: dimText,
            width: dim.width,
            height: dim.height,
            comp: z0.구성,
            zoneCount: m.설치.length,
            swatches: swatches,
            done: Boolean(m.상담.완료) && swatches.every(s => s.filled),
            hasAlt: Boolean(z0.둘째후보),
            isBlind: isBlind,
            blindHand: isBlind ? normHandKo(firstSplit && firstSplit.손잡이) : null
        };
    }

    const api = {
        SCHEMA_VERSION,
        ROOM_KINDS,
        COMP_CODES,
        ROOM_DEFAULTS,
        INSTALL_TO_LEGACY,
        LEGACY_TO_INSTALL,
        V2_COMP_TO_LEGACY,
        LEGACY_COMP_TO_V2,
        createRoomModel,
        normalizeRoomModel,
        validateRoomModel,
        resolveInherited,
        calcCurtainZoneSize,
        calcBlindZoneSize,
        boxEffectiveTop,
        toQuoteItems,
        fromLegacyPhoneMeasure,
        fromLegacyRoom,
        toSpaceSummary
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.RedamRoomModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
