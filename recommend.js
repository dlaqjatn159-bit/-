(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['recommend.js']='20261467';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// recommend.js — 원단 추천 — 분류 이름표 · 블라인드 분류 · 질감 · 추천 점수와 이유 · 창 방향 · 가격대 · 예산 바꾸기 · 원단 찾기 목록 · 벽·바닥 잇기 점수
//  정리 4단계(12-09): data.js에서 줄을 그대로 옮겨 옴(내용은 안 바뀜). 자료 · 상담 상태(FABRIC_DB · rooms …)는 data.js.
// ==============================================================
// ---- 분류 이름표 (화면 표시용) ----
const TONE_LABELS = { warm: '웜', cool: '쿨', neutral: '뉴트럴', deep: '딥' };
const MOOD_LABELS = {
    soft_warm: '포근한', urban_clean: '깔끔한', balanced_neutral: '은은한',
    textured_linen: '자연스러운', deep_private: '아늑한', airy_bright: '화사한'
};
// 엑셀에 예전 이름(소프트 웜 등)이나 '한'을 뺀 이름(포근 등)으로 적어도 읽음
const MOOD_ALIASES = {
    soft_warm: ['포근', '소프트웜'], urban_clean: ['깔끔', '어반클린'], balanced_neutral: ['은은', '밸런스뉴트럴'],
    textured_linen: ['자연', '텍스처린넨'], deep_private: ['아늑', '딥프라이빗'], airy_bright: ['화사', '에어리브라이트']
};
function roomIsDouble(room) {
    const list = (room && (room.items || room.curtains)) || [];
    return list.some(i => i.presetType === 'sheer') && list.some(i => i.presetType === 'drape');
}
// 분류 화면용: 어떤 원단이 이 분위기인지 (원단 기준 설명). 분위기는 질감·톤·비침으로 자동이라 직접 고르는 건 선택
const MOOD_GUIDE = {
    soft_warm: '아이보리·베이지 계열, 포근하고 따뜻한 원단',
    urban_clean: '화이트·그레이 계열, 매끈하고 깔끔한 원단',
    balanced_neutral: '그레이지·샌드 계열, 튀지 않는 무난한 원단',
    textured_linen: '린넨·슬러브처럼 결이 눈에 보이는 원단',
    deep_private: '차콜·브라운·네이비처럼 짙고 깊이감 있는 원단',
    airy_bright: '많이 비치는 속지, 아주 밝은 겉지(오프 화이트·아이보리)'
};
const MOOD_HINTS = {
    soft_warm: '포근하고 따뜻한 느낌', urban_clean: '깔끔하고 정돈된 느낌', balanced_neutral: '은은하고 편안한 느낌',
    textured_linen: '짜임이 보이는 자연스러운 느낌', deep_private: '빛과 시선을 가려 아늑한 느낌', airy_bright: '가볍고 화사한 느낌'
};

// 엑셀에 한글로 적어도(웜/쿨/…, 포근한/깔끔한/…) 코드로 바꿔 읽음
function normalizeToneInput(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (TONE_LABELS[s]) return s;
    const map = { '웜': 'warm', '따뜻': 'warm', '쿨': 'cool', '차가운': 'cool', '뉴트럴': 'neutral', '중간': 'neutral', '무채색': 'neutral', '딥': 'deep', '다크': 'deep' };
    for (const k in map) if (s.startsWith(k)) return map[k];
    return null;
}
function normalizeMoodInput(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (MOOD_LABELS[s]) return s;
    for (const code in MOOD_ALIASES) if (MOOD_ALIASES[code].some(a => s.startsWith(a))) return code;
    return null;
}

// 밝기(L값, 0 = 검정 ~ 100 = 흰색): 색상 입력표·단가표의 "밝기" 열. 이 값 이상인 겉지는 '화사한'
const BRIGHT_L = 85;
function normalizeLightInput(v) {
    const s = String(v == null ? '' : v).trim().replace(',', '.');
    if (!s) return null;
    const n = parseFloat(s);
    return (isFinite(n) && n >= 0 && n <= 100) ? n : null;
}

function normalizeDensityInput(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (DENSITY_LABELS[s]) return s;
    if (/^(많이|맑|얇|가벼)/.test(s)) return 'light';
    if (/^낮/.test(s)) return 'day';
    if (/^(적|안|거의|도톰|두꺼|두툼)/.test(s)) return 'heavy';
    if (/^(중|보통|은은)/.test(s)) return 'medium';
    return null;
}

// 바닥·벽 톤으로 공간의 분위기를 정함 (고객이 희망 분위기를 고르지 않은 경우에만 사용) (예전에는 항상 '포근한'으로 고정돼 있어 선택이 추천에 반영되지 않았음)
// 잰 벽 색값이 있으면 (91번, 10-26 결정): 90번 자리표와 같은 규칙(겉지 경계 밝기 70·50, 포인트 채도 19)으로 정함. 포인트 색 벽은 분위기 없음(null)
function deriveRoomMood(room) {
    const wc = room.measuredColor && room.measuredColor.wall;
    if (wc && typeof wc.L === 'number' && typeof wc.a === 'number' && typeof wc.b === 'number') {
        // 바닥 보조(짙은 바닥이면 아늑한)는 뺌 (91번 보완, 10-26 결정: 한쪽만 잰 공간·카드 공간에서 차콜로 쏠림). 집 분위기는 벽으로만
        const m = moodByColor({ categoryType: '겉지', light: wc.L, chroma: Math.hypot(wc.a, wc.b), tone: wc.tone || room.wallTone || 'neutral' });
        if (m !== undefined) return m;
    }
    // 잰 벽 색값이 없으면 벽 톤 이름으로만 (91번 보완: 바닥 톤은 집 분위기에 안 씀)
    const w = room.wallTone || 'warm';
    return w === 'deep' ? 'deep_private' : (w === 'warm' ? 'soft_warm' : (w === 'cool' ? 'urban_clean' : 'balanced_neutral'));
}

// 원단(또는 색)의 분위기: ① 사장님이 직접 고른 분위기 ② 색 값(밝기)이 있으면 색마다 자동 계산(90번) ③ 없으면 질감·톤·비침, 그것도 없으면 예전 이름 추측
// 색상별 톤이 다르면 분위기도 색마다 달라짐 (예: 블랑 1번 웜 → 포근한, 7번 쿨 → 깔끔한)
// 분위기를 색마다 계산 (90번): 밝기 L·채도·톤·비침으로 자리를 정함. 경계는 겉지·속지 따로
//  - 포인트 색(채도 19 이상) = 분위기 없음(null) / 아주 밝음·중간·짙음 × 비치는 속지 / 덜 비침
const MOOD_CUTS = { '속지': { bright: 90, dark: 77 }, '겉지': { bright: 70, dark: 50 } };
const MOOD_POINT_CHROMA = 19;
function moodByColor(f) {
    const cut = MOOD_CUTS[f.categoryType];
    if (!cut || typeof f.light !== 'number') return undefined;
    if (typeof f.chroma === 'number' && f.chroma >= MOOD_POINT_CHROMA) return null;
    const tone = f.tone || 'neutral';
    const byTone = tone === 'cool' ? 'urban_clean' : (tone === 'warm' ? 'soft_warm' : 'balanced_neutral');
    const sheer = f.categoryType === '속지' && (f.density === 'light' || f.density === 'medium' || (!f.density && /쉬폰|보일/.test(String(f.name || ''))));
    if (f.light >= cut.bright) return sheer ? 'airy_bright' : byTone;
    if (f.light >= cut.dark) return sheer ? 'balanced_neutral' : byTone;
    return sheer ? 'balanced_neutral' : 'deep_private';
}
function moodOf(f) {
    if (!f) return null;
    const m = f.manual || {};
    if (m.mood && MOOD_LABELS[f.mood]) return f.mood;
    const byColor = moodByColor(f);
    if (byColor !== undefined) return byColor;
    if (!f.texture || !TEXTURE_LABELS[f.texture]) return f.mood || null;
    const tone = f.tone || 'neutral';
    const thin = f.categoryType === '속지' && (f.density === 'light' || (!m.density && /쉬폰|보일/.test(String(f.name || ''))));
    if (thin && tone !== 'deep') return 'airy_bright';      // 얇은 속지 → 화사한
    // 아주 밝은 겉지(엑셀 "밝기" 열 85 이상, 결 있음·딥 제외) → 화사한
    if (f.categoryType === '겉지' && typeof f.light === 'number' && f.light >= BRIGHT_L && f.texture !== 'natural' && tone !== 'deep') return 'airy_bright';
    if (f.texture === 'natural') return 'textured_linen';    // 결 있음 → 자연스러운
    if (tone === 'deep') return 'deep_private';              // 딥 톤 → 아늑한
    if (f.texture === 'cozy' || tone === 'warm') return 'soft_warm';
    if (tone === 'cool') return 'urban_clean';
    return 'balanced_neutral';
}
// 원단 하나의 분위기(분류 화면 표시용): 색들 중 가장 많은 분위기. 색 값이 없으면 원단 자체로 (90번)
function fabricMoodOf(f) {
    if (!f) return null;
    const m = f.manual || {};
    if (m.mood && MOOD_LABELS[f.mood]) return f.mood;
    const count = {};
    getFabricColors(f.id).forEach(c => {
        if (typeof c.light !== 'number') return;
        const k = moodOf(Object.assign({}, f, { tone: c.tone || f.tone, light: c.light, chroma: (typeof c.a === 'number' && typeof c.b === 'number') ? Math.hypot(c.a, c.b) : null }));
        if (k) count[k] = (count[k] || 0) + 1;
    });
    const top = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
    return top || moodOf(f);
}
function hasMoodInput(f) { const m = (f && f.manual) || {}; return !!(m.mood || (f && f.texture && TEXTURE_LABELS[f.texture])); }
function isManualTagged(f) { return !!(f && f.manual && hasMoodInput(f) && (f.manual.tone || hasColorTones(f.id))); }

// ---- 겉지 질감 두 값 (122번, 10-29 결정): 결 = 30도 빛 샘플 사진 마디결 1~5(자동), 부드러움 = 사장님 손 판정 1~5(무리별) ----
//  근거 표: Claude outputs/원단_질감_확정표_겉지_1029.csv. 새 책자는 결은 사진으로, 부드러움은 기존 무리 중 비슷한 쪽으로 정해 여기 한 줄 더함
//  풀달: 먼지가 잘 붙음 → 점수엔 안 쓰고 이유 문장·관리 안내 재료로만(dust 메모)
const OUTER_FEEL_BY_BOOK = {
    '보브': { grain: 4, soft: 5 }, '파스텔': { grain: 3, soft: 5 },                        // 보드라운
    '풀달': { grain: 1, soft: 4, dust: true }, '이글': { grain: 3, soft: 4 }, '라온': { grain: 2, soft: 4 },
    '리치': { grain: 2, soft: 4 }, '다크': { grain: 2, soft: 4 }, '프리미엄': { grain: 2, soft: 4 },   // 부드러운 매끈
    '트리플': { grain: 1, soft: 3 }, '블랑': { grain: 2, soft: 3 },                          // 단단한 매끈
    '디올': { grain: 3, soft: 2 }, '루피': { grain: 5, soft: 2 }, '넥스': { grain: 4, soft: 2 },   // 규칙적인 결
    '코지': { grain: 5, soft: 1 }                                                           // 까끌한 결
};
// 원단의 결·부드러움 (원단 칸 f.grain·f.soft가 있으면 그것, 없으면 책자 이름 → 원단 이름으로). 모르면 null
function outerFeelOf(f) {
    if (!f) return null;
    if (typeof f.grain === 'number' && typeof f.soft === 'number') return { grain: f.grain, soft: f.soft };
    const book = String(f.book || '');
    const name = String(f.name || '');
    const key = Object.keys(OUTER_FEEL_BY_BOOK).find(k => book.includes(k)) || Object.keys(OUTER_FEEL_BY_BOOK).find(k => name.includes(k));      // 179번: 표는 원단 이름(보브·풀달…)이라 책자 이름(코아·데미안·로아)으로는 못 찾았음 → 원단 이름으로도
    return key ? OUTER_FEEL_BY_BOOK[key] : null;
}
// 손님 사진마다 목표 자리(결·부드러움 범위)와 축 무게, 거리 R에서 0점
//  결이 살아 있는 → 루피 만점·보브 절반·트리플 거의 0 / 매끈한 → 매끈 두 무리 만점 / 보송한 → 보드라운 만점·부드러운 매끈 절반
const FEEL_TARGETS = {
    natural: { g: [4, 5], s: [1, 2], wg: 1, ws: 0.5, R: 3.2 },
    smooth: { g: [1, 3], s: [3, 4], wg: 1, ws: 1, R: 2 },
    cozy: { g: [3, 5], s: [5, 5], wg: 0.5, ws: 1, R: 2 }
};
let FEEL_WEIGHT = 1;      // 질감 비중 숫자 하나 (이어주는 색 1.5보다 작게 → 비슷한 색 사이 순서만 가름)
function feelWant(v) {
    return (v === 'textured' || v === 'texture' || v === 'natural') ? 'natural' : ((v === 'fluffy' || v === 'cozy') ? 'cozy' : (v === 'smooth' ? 'smooth' : null));
}
// 0~1 (두 값이 없는 원단은 옛 질감 칸으로: 같으면 1, 다르면 0)
function drapeFeelFit(fabric, drapeFeel) {
    const want = feelWant(drapeFeel), t = FEEL_TARGETS[want];
    if (!t) return null;
    const v = outerFeelOf(fabric);
    if (!v) return fabric && fabric.texture ? (fabric.texture === want ? 1 : 0) : null;
    const out = (x, [lo, hi]) => x < lo ? lo - x : (x > hi ? x - hi : 0);
    const d = Math.hypot(out(v.grain, t.g) * t.wg, out(v.soft, t.s) * t.ws);
    return Math.max(0, 1 - d / t.R);
}
function drapeFeelScore(fabric, drapeFeel) {
    const fit = drapeFeelFit(fabric, drapeFeel);
    if (fit == null) return 0;
    let s = fit;
    if (feelWant(drapeFeel) === 'natural' && ['linen', 'linenlook'].includes(materialOf(fabric))) s += 0.3;      // 린넨 느낌으로 살짝 유도 (94번 유지, 작게)
    const w = (typeof window !== 'undefined' && typeof window.FEEL_WEIGHT === 'number') ? window.FEEL_WEIGHT : FEEL_WEIGHT;      // 시험 칸에서 window.FEEL_WEIGHT로 바꿔 보기
    return w * s;
}

function calculateFabricMatchScore(fabric, room, category) {
    let score = 0;
    const fTone = fabric.tone || 'neutral';
    const wantMood = room.wantMood || null;                    // 고객이 직접 고른 희망 분위기
    const targetMood = wantMood || deriveRoomMood(room);       // 고르지 않았으면 바닥·벽 톤으로 추정
    const fMood = moodOf(fabric);

    // 톤 이름 맞추기 점수(웜·쿨·뉴트럴 같으면 +2~5)와 딥 규칙(벽·바닥 딥이면 짙은 원단 +4)은 뺌 (92번, 10-26 결정)
    //  → 색 잇기(Lab)·90번 분위기·91번 보정이 맡음. 딥 +4가 색 잇기 '벽에'를 골라도 차콜을 밀어 올렸음

    // 분위기: 고객이 직접 고른 경우 더 크게 반영 (포인트 겉지는 분위기 점수 생략 — 98·116번)
    if (!((category === '겉지' || category === '블라인드') && pointSideOf(room, category))) {      // 120번: 포인트 블라인드도
        if (fMood === targetMood) {
            score += wantMood ? 6 : 4;
        } else {
            if (targetMood === 'soft_warm' && fMood === 'textured_linen') score += 2;
            // 밝은 웜 톤 겉지(아이보리 등)는 '화사한'으로 분류되지만 색이 주는 포근함도 있음 → 딱 맞는 포근한(+6/+4)보다 조금 낮게
            if (targetMood === 'soft_warm' && fMood === 'airy_bright' && fabric.categoryType === '겉지' && fTone === 'warm') score += wantMood ? 4 : 3;
            if (targetMood === 'urban_clean' && fMood === 'airy_bright') score += 2;
            if (targetMood === 'balanced_neutral' && (fMood === 'soft_warm' || fMood === 'urban_clean')) score += 1;
        }
    }

    // 채광: 빛이 강하면 덜 비치는 속지로 빛을 부드럽게 걸러줌 (어두운 공간은 정해진 규칙 없음)
    if (category === '속지' && room.lightLevel === 'high') {
        score += ({ heavy: 3, day: 2, medium: 1 })[fabric.density] || 0;
    }

    // 사생활(밖에서 안이 보이는 게 신경 쓰이는지): 많이 → 낮 가림·거의 안 비침을 크게 우선
    if (category === '속지') {
        const dbl = roomIsDouble(room);
        const table = {
            high: { heavy: 6, day: dbl ? 6 : 5, medium: 1, light: -3 },     // 이중커튼은 밤에 겉지가 가려 주니 낮 가림이면 충분
            some: { heavy: 2, day: 3, medium: 3, light: 0 },
            open: { heavy: 0, day: 1, medium: 2, light: 3 }
        }[room.privacy];
        if (table) score += table[fabric.density] || 0;
        // 채광 차분 × 바깥 시선(33번): 해가 덜 드는 창은 밖이 안보다 밝아 속지가 잘 비침 → 촘촘한 원단을 더 우선
        // (낮에 속지를 쓰는 건 겉지를 안 치려는 것이라 이중커튼·속지만 구분 없이 똑같이)
        if (room.lightLevel === 'low') {
            const cross = {
                high: { heavy: 4, day: 1, medium: -3, light: -4 },
                some: { heavy: 2, day: 2, medium: -1, light: -2 }
            }[room.privacy];
            if (cross) {
                score += cross[fabric.density] || 0;
                // 거의 안 비침 중 밝은 색(밝기 L ≥ 80)은 어두운 집이 더 답답해지지 않게 +1
                if (fabric.density === 'heavy' && typeof fabric.light === 'number' && fabric.light >= 80) score += 1;
            }
        }
        // 이중커튼: 낮에는 속지만 쳐 두고 지내므로 덜 비치는 속지를 우대 (겉지는 필요할 때만)
        if (dbl && (fabric.density === 'day' || fabric.density === 'heavy')) score += 2;
        // 질감 취향: 매끈한(쉬폰) / 결 있는(린넨·네프) / 도톰한(보송한 혼방)이 확연히 나뉨 → 고른 질감과 같으면 +8, 다르면 -4 (질감 미입력 원단은 0)
        const tx = fabric.texture;
        if (room.sheerFeel === 'smooth' && tx) score += tx === 'smooth' ? 8 : -4;
        if (room.sheerFeel === 'textured' && tx) score += tx === 'natural' ? 8 : -4;
        // 결 있는 원단 안에서 린넨·린넨룩 +2 (94번, 린넨 느낌으로 유도. 둘 사이 차이는 없음)
        if (room.sheerFeel === 'textured' && tx === 'natural' && ['linen', 'linenlook'].includes(materialOf(fabric))) score += 2;
        if (room.sheerFeel === 'cozy' && tx) score += tx === 'cozy' ? 8 : -4;
        if (room.sheerFeel === 'linen') score += materialOf(fabric) === 'linen' ? 8 : -4;      // 191번: 린넨을 고르면 린넨 소재 먼저
    }

    // 빛 차단 희망 (방): 완전히 어둡게 → 완전 암막을 사실상 최우선, 적당히 → 적당 암막, 들어와도 → 비암막·적당 암막
    if (category === '겉지' && room.lightBlock) {
        const b = blackoutLevel(fabric);
        const table = {
            dark: { full: 10, life: 2, mid: -2, none: -3, unknown: -1 },     // 완전히 어둡게 → 완전암막 최우선
            soft: { full: 1, life: 4, mid: 3, none: 0, unknown: 0 },        // 적당히 → 생활암막·보통
            light: { full: -1, life: 1, mid: 3, none: 3, unknown: 1 }       // 들어와도 → 비암막·보통
        }[room.lightBlock];
        if (table) score += table[b || 'unknown'];
    }
    // 겉지 결 취향 (122번): 결·부드러움 두 값과 손님이 고른 사진의 목표 자리 거리로 0~1 → × FEEL_WEIGHT (색값 다음 순위로만)
    if (category === '겉지' && room.drapeFeel && room.drapeFeel !== 'any') score += drapeFeelScore(fabric, room.drapeFeel);

    // 블라인드 빛 가림: 완전히 어둡게 → 암막(롤 암막이 가장 확실), 적당히 → 일반·콤비, 들어와도 → 투시·콤비
    if (category === '블라인드' && room.lightBlock) {
        const bl = blindLight(fabric), kind = blindKind(fabric);
        const table = {
            dark: { full: kind === 'roll' ? 10 : 7, none: -3, see: -5 },
            soft: { full: 2, none: 4, see: 1 },
            light: { full: -1, none: 2, see: 4 }
        }[room.lightBlock];
        if (table) score += table[bl] || 0;
        if (kind === 'combi' && room.lightBlock !== 'dark') score += 1;      // 빛을 들일 만큼만 맞추기 쉬움
    }
    // 225번 (11-12 사장님): 집 커튼에서 린넨·결 있는 느낌을 골랐으면 린넨룩 블라인드를 조금 앞에 (빛 답 +4 · 종류 답 +8보다 작게)
    if (category === '블라인드' && room.linenHouse && blindLinenLook(fabric)) score += 3;
    // 블라인드 종류 취향 (38-2): 고른 종류와 같으면 +8, 다르면 -4 (프린트는 무늬 차이라 콤비·롤 안에서 감점 없이 섞임)
    if (category === '블라인드' && room.blindWant && room.blindWant !== 'any') {
        const kind = blindKind(fabric);
        if (kind) {
            if (kind === room.blindWant) score += 8;
            else if (kind === 'print' && (room.blindWant === 'combi' || room.blindWant === 'roll')) score += 0;
            else score -= 4;
        }
    }

    if (fabric.categoryType === category) score += 2;
    return score;
}

// 173번: 고른 블라인드 종류(콤비·롤)의 원단만 — 프린트는 두 종류 어디에나(38-2 점수 규칙과 같게). 그 종류가 하나도 없으면 거르지 않음
function blindKindPool(pool, room, category) {
    const want = room && room.blindWant;
    if (category !== '블라인드' || !BLIND_KIND_LABELS[want] || want === 'print' || !Array.isArray(pool)) return pool;      // 271번: 우드 · 알루미늄도 그 종류만(전엔 콤비 · 롤만 걸러, 우드를 골라도 콤비 · 롤이 섞여 나옴)
    const out = pool.filter(f => { const k = blindKind(f); return k === want || (k === 'print' && (want === 'combi' || want === 'roll')); });      // 271번: 프린트는 콤비 · 롤 쪽에만(38-2 점수 규칙과 같게)
    return out.length ? out : pool;
}

// 추천 이유 한 줄 (짧은 말) (사장님이 직접 분류한 원단에만 표시 — 자동 추정값으로는 이유를 말하지 않음)
const TONE_SAY = { warm: '따뜻한', cool: '차가운', neutral: '중간', deep: '짙은' };      // 278번: 원단 이유 한 줄의 톤 말(손님 화면) — TONE_LABELS(웜 · 쿨 …)는 사장님 화면 · 엑셀 읽기 · 견적서가 함께 써서 그대로
const MATERIAL_REASON = { linen: '린넨 특유의 자연스러운 질감', linenlook: '린넨 느낌에 구김이 적은 린넨룩' };      // 견적서·원단 이유 (94번)
function recommendReason(fabric, room, category, maxParts, onlySaid) {
    // onlySaid(원단을 고른 이유 카드, 24번): 손님이 답한 조건(바깥 시선·빛 가림·강한 햇빛)과 원단이 맞는 점만, 있으면 하나만 돌려줌
    if (!isManualTagged(fabric)) return '';
    const said = [];
    const floorT = room.floorTone || 'warm', wallT = room.wallTone || 'warm';
    const targetMood = room.wantMood || deriveRoomMood(room);
    const parts = [];
    if (moodOf(fabric) === targetMood) parts.push(room.wantMood ? `${MOOD_LABELS[targetMood]} 분위기` : MOOD_HINTS[targetMood]);
    if (fabric.tone === 'neutral') parts.push(floorT !== wallT ? '바닥과 벽을 잇는 톤' : '어디에나 어울리는 톤');
    else if (fabric.tone === floorT) parts.push(`바닥과 어울리는 ${TONE_SAY[floorT]} 톤`);
    else if (fabric.tone === wallT) parts.push(`벽과 어울리는 ${TONE_SAY[wallT]} 톤`);
    // 채광별 이유(33번): 맞으면 바깥 시선 문구 대신 맨 앞에
    let lightSay = '';
    if (category === '속지' && room.lightLevel === 'high' && fabric.density === 'day') lightSay = '햇빛이 강한 창이라, 낮에는 밖에서 안이 잘 보이지 않습니다';
    else if (category === '속지' && room.lightLevel === 'low' && (room.privacy === 'high' || room.privacy === 'some') && fabric.density === 'heavy') lightSay = '해가 덜 드는 창이라, 촘촘한 원단으로 골랐습니다';
    else if (category === '속지' && room.lightLevel === 'high' && fabric.density === 'heavy') { parts.push('강한 햇빛을 거르는 비침'); said.push('강한 햇빛을 거르는 비침'); }
    if (category === '속지' && room.sheerFeel && fabric.texture) {
        const msg = room.sheerFeel === 'smooth' && fabric.texture === 'smooth' ? '깔끔하고 매끈한 질감'
            : room.sheerFeel === 'textured' && fabric.texture === 'natural' ? (MATERIAL_REASON[materialOf(fabric)] || '짜임이 보이는 자연스러운 질감')
            : room.sheerFeel === 'cozy' && fabric.texture === 'cozy' ? '도톰하고 포근한 느낌'
            : room.sheerFeel === 'linen' && materialOf(fabric) === 'linen' ? MATERIAL_REASON.linen : '';      // 191번
        if (msg) parts.unshift(msg);   // 고객이 고른 취향 → 앞쪽 (사생활 문장 다음)
    }
    if (category === '속지' && room.privacy) {
        const d = fabric.density;
        const msg = room.privacy === 'high' && (d === 'heavy' || d === 'day') ? '낮에도 안이 보이지 않는 비침'
            : room.privacy === 'some' && (d === 'day' || d === 'medium') ? '적당히 가리는 은은한 비침'
            : room.privacy === 'open' && d === 'light' ? '바깥 풍경과 햇빛이 잘 보이는 원단' : '';
        if (msg && !lightSay) { parts.unshift(msg); said.unshift(msg); }       // 고객이 직접 고른 조건이라 맨 앞에
    }
    if (lightSay) { parts.unshift(lightSay); said.unshift(lightSay); }   // 채광·시선을 함께 말해 주는 문장이라 바깥 시선 문구보다 먼저
    if (category === '겉지' && room.drapeFeel && room.drapeFeel !== 'any') {
        const wantTx = feelWant(room.drapeFeel), fit = drapeFeelFit(fabric, room.drapeFeel);      // 122번: 고른 사진에 가까운(0.8 이상) 원단만 결을 말함
        const ok = fit != null && fit >= 0.8;
        const msg = !ok ? '' : wantTx === 'smooth' ? '깔끔하고 매끈한 질감'
            : wantTx === 'natural' ? (MATERIAL_REASON[materialOf(fabric)] || '짜임이 보이는 자연스러운 질감')
            : wantTx === 'cozy' ? '도톰하고 포근한 느낌' : '';
        if (msg) { parts.unshift(msg); said.unshift(msg); }
    }
    if (category === '겉지' && room.lightBlock) {
        const b = blackoutLevel(fabric);
        const msg = room.lightBlock === 'dark' && b === 'full' ? '빛을 거의 막는 완전 암막'
            : room.lightBlock === 'soft' && b === 'life' ? '눈부심만 줄이는 생활 암막'
            : room.lightBlock === 'soft' && b === 'mid' ? '빛을 살짝 거르는 원단'
            : room.lightBlock === 'light' && (b === 'none' || b === 'mid') ? '햇빛이 은은하게 들어오는 원단' : '';
        if (msg) { parts.unshift(msg); said.unshift(msg); }       // 고객이 직접 고른 조건이라 맨 앞에
    }
    if (category === '블라인드' && room.blindWant && room.blindWant !== 'any') {
        const kind = blindKind(fabric);
        const msg = room.blindWant === 'combi' && kind === 'combi' ? '두 겹 원단을 조절해 빛과 시선을 원하는 만큼 맞출 수 있는 콤비 블라인드'
            : room.blindWant === 'roll' && kind === 'roll' ? '창에 군더더기 없이 깔끔하게 떨어지는 롤스크린'
            : room.blindWant === 'wood' && kind === 'wood' ? '자연스러운 나무 질감으로 공간 분위기를 잡아 주는 우드 블라인드'
            : room.blindWant === 'alu' && kind === 'alu' ? '슬림한 날개로 창가가 깔끔해 보이고 습기 관리가 편한 알루미늄 블라인드' : '';
        if (msg) { parts.unshift(msg); said.unshift(msg); }   // 고객이 고른 블라인드 종류 (38-2·395번)
    }
    if (category === '블라인드' && room.linenHouse && blindLinenLook(fabric)) {
        parts.push(MATERIAL_REASON.linenlook);      // 225번: 집 커튼 취향을 따라감 — 이 공간에서 직접 답한 조건이 아니라 이유 카드(said)에는 안 넣음
    }
    if (category === '블라인드' && room.lightBlock) {
        const bl = blindLight(fabric), kind = blindKind(fabric);
        const msg = room.lightBlock === 'dark' && bl === 'full' ? '햇빛을 거의 막아 주는 암막 블라인드'
            : room.lightBlock === 'light' && bl === 'see' ? '바깥 풍경은 보이면서 눈부신 햇빛만 걸러 주는 투시형 블라인드'
            : room.lightBlock !== 'dark' && kind === 'combi' ? '두 겹 원단을 조절해 빛과 시선을 원하는 만큼 맞출 수 있는 콤비 블라인드' : '';
        if (msg) { if (!parts.includes(msg)) parts.unshift(msg); said.unshift(msg); }
    }
    // 포인트 방향 안내 (394번): 손님이 고른 새 포인트 4축에 맞는 겉지·블라인드면 맨 앞에
    if (pointSideOf(room, category) && typeof colorPlanFits === 'function' && colorPlanFits(fabric, room, category)) {      // 120·394번
        const acc = room.colorAccent === 'value' ? 'value' : (normPointTech(room.colorAccent) || room.colorAccent);
        const msg = (acc !== 'value' && POINT_TECH_SAY[acc]) || { value: '벽보다 짙어 차분해 보이는 색',
            color: '공간에 포인트가 되는 색', point: '공간에 포인트가 되는 색' }[acc];
        if (msg) { parts.unshift(msg); said.unshift(msg); }
    }
    // 소재 한마디 (94번): 린넨룩을 "린넨"이라 부르지 않음
    const matMsg = MATERIAL_REASON[materialOf(fabric)];
    if (matMsg && category !== '블라인드' && !parts.includes(matMsg)) parts.push(matMsg);
    if (onlySaid) return said[0] || '';
    // 짧은 말로 끝냄(예: 깔끔하고 매끈한 결). 원단 고르는 칸은 1개만, 제안서는 2개까지
    return parts.slice(0, maxParts || 2).join(' · ');
}

// ---- 창 방향 (35번): 공간마다 동·서·남·북 최대 2개(반대쪽끼리는 같이 못 고름). 원단을 고른 이유 문장에만 쓰고 추천 점수에는 쓰지 않음 ----
const WINDOW_DIR_WORD = { E: '동', W: '서', S: '남', N: '북' };
const WINDOW_DIR_OPP = { E: 'W', W: 'E', S: 'N', N: 'S' };
function windowDirOf(v) {
    const out = [];
    if (Array.isArray(v)) v.forEach(d => { if (WINDOW_DIR_WORD[d] && !out.includes(d) && !out.includes(WINDOW_DIR_OPP[d]) && out.length < 2) out.push(d); });
    return out;
}
// "남동" · "북서" · "남" (남·북을 앞에). 없으면 빈칸
function windowDirText(v) {
    return windowDirOf(v).sort((a, b) => 'SNEW'.indexOf(a) - 'SNEW'.indexOf(b)).map(d => WINDOW_DIR_WORD[d]).join('');
}
// 맞은편 창: 같은 이름 공간(거실 · 거실 2)의 방향이 서로 반대. 따로 묻지 않고 계산 → 그 공간 이름(없으면 빈칸)
function oppositeRoomOf(room, list) {
    const base = r => (r && (r.roomType || String(r.name || '').replace(/\s*\d+$/, ''))) || '';
    const p = windowDirOf(room && room.windowDir);
    if (!p.length) return '';
    const o = (list || []).find(r => r && r.name !== room.name && base(r) === base(room) && (q => q.length && !p.some(d => q.includes(d)) && p.some(d => q.includes(WINDOW_DIR_OPP[d])))(windowDirOf(r.windowDir)));
    return o ? o.name : '';
}

// 공간 종류(+빛 차단 희망)로 창 구성 추천: 카드 순서는 그대로 두고 "추천" 표시만 붙임
function recommendComposition(room) {
    const t = String((room && (room.roomType || room.name)) || '').replace(/\s*\d+$/, '');
    if (t === '베란다' || t === '서재' || t === '알파룸' || t === '주방') return 'blind_only';
    // 거실·방·드레스룸 등: 빛 가림·바깥 시선 답으로 (모든 공간에서 구성 전에 물음)
    if (room.lightBlock === 'light' && room.privacy === 'open') return 'sheer_only';     // 빛도 시선도 괜찮으면 속지만
    if (room.lightBlock || room.privacy) return 'double';                                 // 그 밖에는 낮엔 속지, 밤엔 겉지
    return null;
}

// 추천 3개 고르기: 점수 순서는 그대로 지키고, "점수가 같을 때만" 아직 안 나온 책자를 먼저 보여줌
// (예전에는 동점이면 엑셀 순서대로 나와 포아 POA1·2·3처럼 같은 책자만 반복됨)
// spread (120번): 포인트 자리면 서로 다른 색 계열이 먼저 — 손님이 3장에서 포인트 색을 눈으로 고름
function showcaseHue(e) {
    const c = e && e.best && e.best.color ? getFabricColors(e.f.id).find(x => x.name === e.best.color) : null;
    return c && typeof c.a === 'number' && typeof c.b === 'number' ? hueGroupOf(c.a, c.b) : null;
}
// 181번: "완전히 어둡게요" 겉지 → 완전 암막만(3개 이상일 때), 모자라면 완전 암막을 맨 앞에. ranked: [{ f, … }] 점수 순으로 줄 세운 목록
function darkFirst(ranked, room, category) {
    if (category !== '겉지' || !room || room.lightBlock !== 'dark' || !Array.isArray(ranked)) return ranked;
    const full = ranked.filter(e => blackoutLevel(e.f) === 'full');
    if (full.length >= 3) return full;
    return full.concat(ranked.filter(e => blackoutLevel(e.f) !== 'full'));
}
function pickShowcase(ranked, n, spread) {
    const out = [], rest = ranked.slice();
    while (out.length < n && rest.length) {
        if (spread && out.length) {
            const used = new Set(out.map(showcaseHue).filter(Boolean));
            const j = rest.findIndex(e => e.fit !== false && showcaseHue(e) && !used.has(showcaseHue(e)));
            if (j >= 0) { out.push(rest.splice(j, 1)[0]); continue; }
        }
        const top = rest[0].best.score;
        const used = new Set(out.map(e => e.f.book));
        let i = rest.findIndex(e => e.best.score === top && !used.has(e.f.book));
        if (i < 0) i = 0;
        out.push(rest.splice(i, 1)[0]);
    }
    return out;
}

// ==============================================================
// 원단 찾기 (직원 화면 › 원단 › 찾기): 원단의 색 하나 = 카드 한 장. 색이 없는 원단은 원단 한 장
//  - "원단만 시킬 때" 품목(고객 추천에서 숨긴 것)은 빼고 보여 줌. 블라인드는 색 정보(색상코드·밝기·색 값)가 들어온 색만 나옴
//  - 색 값: 밝기 L(0~100) · 붉은기 a · 노란기 b → 채도 C = √(a²+b²), 색조 각도 h = atan2(b, a) (0~360°)
// ==============================================================
const LIGHT_BAND_LABELS = { l5: '아주 밝음', l4: '밝음', l3: '중간', l2: '진함', l1: '아주 진함' };
function lightBandOf(L) { return typeof L !== 'number' ? null : (L >= 85 ? 'l5' : (L >= 70 ? 'l4' : (L >= 55 ? 'l3' : (L >= 40 ? 'l2' : 'l1')))); }
const CHROMA_LABELS = { s0: '거의 없음', s1: '은은함', s2: '또렷함', s3: '선명함' };
function chromaBandOf(C) { return typeof C !== 'number' ? null : (C < 3.5 ? 's0' : (C < 8 ? 's1' : (C < 15 ? 's2' : 's3'))); }
const HUE_LABELS = { gray: '회색 (무채색)', beige: '베이지·브라운', yellow: '크림·노랑·올리브', red: '핑크·로즈·붉은 브라운', green: '민트·그린', blue: '블루·네이비' };
function hueGroupOf(a, b) {
    if (typeof a !== 'number' || typeof b !== 'number') return null;
    if (Math.hypot(a, b) < 3.5) return 'gray';
    const h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360;
    return (h < 60 || h >= 330) ? 'red' : (h < 95 ? 'beige' : (h < 140 ? 'yellow' : (h < 200 ? 'green' : 'blue')));
}
// 색 번호는 두 자리로 보여 줌 (샘플북 표기: 01, 02 …). 이름으로 넣은 색은 그대로
function colorNoLabel(name) { return /^\d+$/.test(String(name)) ? String(name).padStart(2, '0') : String(name || ''); }
// 원단 폭: 대폭 = 270cm 이상 (블라인드는 해당 없음). 책자의 폭 표기에 ±3cm쯤 오차가 있어 279cm(110인치)도 대폭으로 봄
const WIDE_SPEC_CM = 270;
const WIDTH_LABELS = { wide: '대폭', normal: '일반폭' };
// 가격대(직원 화면 전용): 판매가를 같은 종류·같은 단위끼리(속지 Y당, 겉지 Y당, 겉지 폭당 …) 낮은 순으로 줄 세워 셋으로 나눔
//  - tier = 낮음/중간/높음, rank = 그 묶음 안에서의 자리(0 = 가장 낮음 ~ 1 = 가장 높음. 단위가 다른 원단끼리 "가격 낮은 순"으로 줄 세울 때 씀)
const PRICE_TIER_LABELS = { low: '낮음', mid: '중간', high: '높음' };
function fabricPriceTiers(list) {
    const groups = {}, out = {};
    list.forEach(f => { const k = `${f.categoryType}|${f.calcType}`; (groups[k] = groups[k] || []).push(f); });
    Object.keys(groups).forEach(k => {
        const g = groups[k], prices = g.map(f => f.price || 0).sort((a, b) => a - b), n = prices.length;
        const t1 = prices[Math.ceil(n / 3) - 1], t2 = prices[Math.ceil(2 * n / 3) - 1];
        g.forEach(f => {
            const p = f.price || 0;
            out[f.id] = n < 2 ? { tier: 'mid', rank: 0.5 } : { tier: p <= t1 ? 'low' : (p <= t2 ? 'mid' : 'high'), rank: prices.indexOf(p) / (n - 1) };
        });
    });
    return out;
}
// 400번(결정 #658): 견적 단계 '같은 색 실속 원단 1초 교체' 후보 탐색 (직원 화면 전용)
//  - 같은 종류(속지·겉지·같은 블라인드 종류, 숨김·실물샘플 제외)
//  - 색 차이 CIEDE2000 ≤ 4.0 우선(없으면 6.0까지 완화 + relaxed: true)
//  - 기능 유지 우선(겉지 암막 · 속지 비침 · 블라인드 빛가림 — 달라지면 funcTag 표시)
//  - 현재 품목 실제 판매가(Pricing.priceItem)보다 10% 이상 저렴한 원단 최대 3건
function findBudgetSwaps(c, opts) {
    const o = Object.assign({ maxDE: 4.0, fallbackDE: 6.0, minSavePct: 0.10, limit: 3 }, opts || {});
    if (!c || typeof Pricing === 'undefined') return { ok: false, reason: '품목 정보를 읽을 수 없어요.', curPrice: 0, list: [] };
    const curFab = Pricing.pickFabric(FABRIC_DB, c.fabricId);
    if (!curFab || curFab.sampleOnly) return { ok: false, reason: '실물 견본이거나 원단이 선택되지 않아 대안을 찾을 수 없어요.', curPrice: 0, list: [] };
    const curCols = getFabricColors(curFab.id).filter(colorHasLab);
    const curCol = (c.colorName ? fabricColorOf(curFab.id, c.colorName) : null) || (curCols.length === 1 ? curCols[0] : null);
    if (!curCol || !colorHasLab(curCol)) return { ok: false, reason: '고른 색의 측정 값이 없어 같은 색 실속 대안을 찾을 수 없어요.', curPrice: 0, list: [] };
    const curPr = Pricing.priceItem(c, curFab);
    const curPrice = (curPr && curPr.curtainSubtotal) || 0;
    if (!(curPrice > 0)) return { ok: false, reason: '현재 품목 금액을 계산할 수 없어요.', curPrice: 0, list: [] };
    const curLab = { L: curCol.light, a: curCol.a, b: curCol.b };
    const isBlind = curFab.categoryType === '블라인드';
    const curBk = isBlind ? blindKind(curFab) : null;
    const curBlk = curFab.categoryType === '겉지' ? blackoutLevel(curFab) : null;
    const curDen = curFab.categoryType === '속지' ? (curFab.density || null) : null;
    const curBl = isBlind ? (blindLight(curFab) || null) : null;
    const basePool = fabricTwinDedupe(FABRIC_DB.filter(f =>
        f && f.id !== curFab.id && !isCustomerHidden(f) && !f.sampleOnly && f.price > 0 &&
        f.categoryType === curFab.categoryType && (!isBlind || blindKind(f) === curBk)
    ));
    const cands = [];
    basePool.forEach(f => {
        const testItem = Object.assign({}, c, { fabricId: f.id });
        const pr = Pricing.priceItem(testItem, f);
        const newPrice = (pr && pr.curtainSubtotal) || 0;
        if (!(newPrice > 0) || newPrice >= curPrice) return;
        const save = curPrice - newPrice;
        if (save / curPrice < o.minSavePct) return;
        const cols = getFabricColors(f.id).filter(colorHasLab);
        if (!cols.length) return;
        let bestCol = null, bestDE = Infinity;
        cols.forEach(cl => {
            const de = techDE2000(curLab, { L: cl.light, a: cl.a, b: cl.b });
            if (de < bestDE) { bestDE = de; bestCol = cl; }
        });
        if (!bestCol || bestDE > o.fallbackDE) return;
        let funcSame = true, funcTag = '';
        if (curFab.categoryType === '겉지') {
            const candBlk = blackoutLevel(f);
            funcSame = !curBlk || curBlk === candBlk;
            if (!funcSame && candBlk) funcTag = BLACKOUT_LABELS[candBlk] || candBlk;
        } else if (curFab.categoryType === '속지') {
            const candDen = f.density || null;
            funcSame = !curDen || curDen === candDen;
            if (!funcSame && candDen) funcTag = DENSITY_LABELS[candDen] || candDen;
        } else if (isBlind) {
            const candBl = blindLight(f) || null;
            funcSame = !curBl || curBl === candBl;
            if (!funcSame && candBl) funcTag = BLIND_LIGHT_LABELS[candBl] || candBl;
        }
        cands.push({
            fabricId: f.id,
            fabName: f.name || '',
            fabBook: f.book || '',
            colorName: bestCol.name,
            colorLabel: (typeof custColorName === 'function') ? custColorName(f.id, bestCol.name) : (bestCol.label || ''),
            curHex: curCol.hex || '',
            hex: bestCol.hex || '',
            redamCode: (typeof redamNo === 'function') ? redamNo(f.id, bestCol.name) : '',
            de: Math.round(bestDE * 10) / 10,
            relaxed: bestDE > o.maxDE,
            funcSame,
            funcRank: funcSame ? 0 : 1,
            funcTag,
            curPrice,
            newPrice,
            save,
            savePct: Math.round((save / curPrice) * 100)
        });
    });
    const strict = cands.filter(x => !x.relaxed);
    const picked = (strict.length ? strict : cands)
        .sort((a, b) => a.funcRank - b.funcRank || a.de - b.de || b.save - a.save)
        .slice(0, o.limit);
    return { ok: true, curPrice, curHex: curCol.hex || '', relaxed: !strict.length && picked.length > 0, list: picked };
}
// ---- 같은 원단 묶음 (58번): 같은 블라인드가 두 원단으로 들어 있을 때 화면에는 한 장만 (데이터는 합치지 않음) ----
//  - 56번 합치기 전의 삼보텍스(영어 이름)·콤비(한글 이름) 짝 → 콤비 쪽이 대표, 삼보텍스 쪽은 콤비에 없는 색만
//  - 폭당/마당 짝은 묶지 않음 (10-20 사장님: "원단만 시킬때" 줄은 앱에 쓰지 않고 가격은 엑셀에서 확인)
function fabricTwinReps(list) {
    const pool = list || FABRIC_DB.filter(f => !isCustomerHidden(f));
    const inPool = new Set(pool.map(f => f.id)), groupOf = {}, groups = {}, repOf = {}, sambo = new Set();
    pool.forEach(f => { groupOf[f.id] = f.id; });
    try {
        findSamboCombiPairs().pairs.forEach(p => {
            if (inPool.has(p.oldId) && inPool.has(p.newId)) { groupOf[p.oldId] = groupOf[p.newId]; sambo.add(p.oldId); }
        });
    } catch (e) {}
    pool.forEach((f, i) => { (groups[groupOf[f.id]] = groups[groupOf[f.id]] || []).push({ f, i }); });
    Object.keys(groups).forEach(k => {
        const g = groups[k];
        const rep = g.length === 1 ? g[0] : g.slice().sort((a, b) => (sambo.has(a.f.id) - sambo.has(b.f.id)) || (a.i - b.i))[0];
        g.forEach(x => { repOf[x.f.id] = rep.f.id; });
    });
    return repOf;
}
// 고객 화면에 보일 원단만 (같은 원단 묶음에서 대표 하나씩, 58번)
function fabricTwinDedupe(list) {
    const repOf = fabricTwinReps(list);
    return list.filter(f => repOf[f.id] === f.id);
}
// 원단 찾기 목록에서 원단ID·색으로 카드 찾기. 묶음의 다른 원단(삼보텍스 짝)으로 들어 있는 색이면 같은 묶음의 같은 색 카드 (58번)
function finderFind(list, fabricId, color) {
    const key = fabricId + '__' + (color || '');
    const hit = (list || []).find(e => e.key === key);
    if (hit || !fabricId) return hit || null;
    const twin = (list || []).find(e => e.twins && e.twins.includes(fabricId));
    if (!twin) return null;
    return list.find(e => e.group === twin.group && e.color === (color || '')) || null;
}
// 색 수: 실제 등록된 색만 (색이 없는 원단의 빈 카드는 세지 않음, 58번) · 원단 수: 같은 원단 묶음은 하나로
function finderColorTotal(list) { return (list || []).filter(e => e.color !== '').length; }
function finderFabricTotal(list) { return new Set((list || []).map(e => e.group || e.fabricId)).size; }
// 색이 아직 등록 안 된 원단 수 (직원 화면 숫자 옆에 따로 알림)
function finderNoColorNote(list) {
    const n = (list || []).filter(e => e.color === '').length;
    return n ? ` · 색 미등록 원단 ${n}개` : '';
}
function finderEntries() {
    const out = [];
    const tiers = fabricPriceTiers(FABRIC_DB.filter(f => !isCustomerHidden(f)));
    const repOf = fabricTwinReps();
    const twinsOf = {};
    Object.keys(repOf).forEach(id => { (twinsOf[repOf[id]] = twinsOf[repOf[id]] || []).push(id); });
    // 대표 원단을 먼저 넣고, 묶음의 다른 원단은 대표에 없는 색만 (같은 원단의 같은 색이 두 번 나오지 않게)
    const order = FABRIC_DB.filter(f => !isCustomerHidden(f));
    order.sort((a, b) => (repOf[a.id] === a.id ? 0 : 1) - (repOf[b.id] === b.id ? 0 : 1));
    const seen = {};
    order.forEach(f => {
        const group = repOf[f.id] || f.id, isRep = group === f.id;
        const had = seen[group] || (seen[group] = new Set());
        const m = f.manual || {};
        const blind = f.categoryType === '블라인드' || f.calcType === 'hebe';
        const sheer = !blind && f.categoryType === '속지';
        const make = c => {
            const tone = (c && c.tone) || (m.tone ? f.tone : null);          // 직접 정한 톤만 (이름으로 추측한 톤은 "미정")
            const L = (c && typeof c.light === 'number') ? c.light : (typeof f.light === 'number' ? f.light : null);
            const hasAb = !!(c && typeof c.a === 'number' && typeof c.b === 'number');
            const C = hasAb ? Math.hypot(c.a, c.b) : null;
            // 느낌은 색마다: 색의 톤·밝기를 덮어써서 계산 (rankColorsFor와 같은 방식)
            const view = c ? Object.assign({}, f, { tone: c.tone || f.tone, light: L, chroma: C, manual: Object.assign({}, m, { tone: (!!c.tone && !c.toneAuto) || !!m.tone }) }) : f;      // 302번
            return {
                key: f.id + '__' + (c ? c.name : ''), fabric: f, fabricId: f.id, group, twins: twinsOf[group] || [f.id], book: f.book, fabName: f.name, cat: blind ? 'blind' : (sheer ? 'sheer' : 'drape'),
                color: c ? c.name : '', no: c ? colorNoLabel(c.name) : '', label: (c && c.label) || '',
                tone, toneAuto: !!(c && c.toneAuto), L, band: lightBandOf(L), hex: (c && c.hex) || null, a: hasAb ? c.a : null, b: hasAb ? c.b : null,
                C, sat: chromaBandOf(C), hue: hasAb ? hueGroupOf(c.a, c.b) : null,
                texture: (f.texture && TEXTURE_LABELS[f.texture]) ? f.texture : null,
                blackout: (sheer || blind) ? null : blackoutLevel(f),
                density: (sheer && m.density && DENSITY_LABELS[f.density]) ? f.density : null,
                blindLight: blind ? blindLight(f) : null, blindKind: blind ? blindKind(f) : null,      // 블라인드: 암막/일반/투시 · 콤비/롤/프린트
                specCm: blind ? null : (f.specCm || null), wide: (blind || !f.specCm) ? null : (f.specCm >= WIDE_SPEC_CM ? 'wide' : 'normal'),
                price: f.price || 0, priceTier: tiers[f.id].tier, priceRank: tiers[f.id].rank,
                view,       // 이 색의 톤·밝기를 입힌 원단 (공간에 어울리는 점수를 낼 때 씀)
                mood: (hasMoodInput(f) || L != null) ? moodOf(view) : null
            };
        };
        const colors = getFabricColors(f.id).filter(c => !had.has(c.name));
        if (!isRep && !colors.length) return;      // 묶음의 다른 원단: 대표에 없는 색이 없으면 카드 없음
        (colors.length ? colors.map(make) : [make(null)]).forEach(e => { if (!blind || e.hex || e.L != null || e.a != null) { out.push(e); if (e.color !== '') had.add(e.color); } });
    });
    // 대표에 색이 없는데 묶음의 다른 원단에 색이 있으면 대표의 빈 카드는 뺌
    return out.filter(e => e.color !== '' || !out.some(x => x.group === e.group && x.color !== ''));
}
// 두 색이 얼마나 다른지: Lab 거리 ΔE = √(ΔL² + Δa² + Δb²). 색 값(밝기·붉은기·노란기)이 모두 있는 색끼리만 잼
function finderHasLab(e) { return !!e && e.L != null && e.a != null && e.b != null; }
function colorDistance(p, q) { return RedamColor.de76(p, q); }      // 단순 거리도 색 핵심에서(정리 2단계)
// ---- 벽·바닥 잇기: 직원 화면 원단 찾기의 세 방식(15번)과 고객 화면 "색 잇기"(20번)가 같은 계산을 씀 ----
//  - bridge(그 중간으로 = 벽·바닥 이어주기): 벽~바닥을 잇는 선 가까이(BRIDGE_TUBE 안)의 색 중 "이어주는 색"(벽 쪽에 가까운 점)에 가까운 순
//  - wall(넓어 보이게 = 벽과 맞추기): 벽과 색 차이가 작은 순 / floor(바닥과 어울리게): 바닥보다 밝은 색 중 "바닥 + 밝기 14" 근처 순
const BRIDGE_TUBE = 11.5;      // 임시값 (현장 시험 뒤 확정)
const FLOOR_LIFT = 14;         // 바닥과 맞추기: 바닥보다 이만큼 밝은 색 근처를 먼저 (밝기 88까지)
function roomLinkOk(mc, mode) {
    if (/^fur\d$/.test(String(mode))) return !!roomLinkFur(mc, mode);
    return !!mc && (mode === 'bridge' ? !!(mc.wall && mc.floor && mc.bridge) : !!mc[mode]);
}
// 'fur0'~'fur2' → 그대로 두는 가구 중 그 번째 (98번)
function roomLinkFur(mc, mode) {
    const list = ((mc && mc.furniture) || []).filter(f => f && f.stay !== false && typeof f.L === 'number' && typeof f.a === 'number' && typeof f.b === 'number');
    return list[+String(mode).slice(3)] || null;
}
// 점에서 벽~바닥 선분까지 거리(line)와 이어주는 색까지 거리(target)
function bridgeDistances(e, mc) {
    const w = mc.wall, f = mc.floor;
    const v = [f.L - w.L, f.a - w.a, f.b - w.b], d = [e.L - w.L, e.a - w.a, e.b - w.b];
    const len2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] || 1;
    const t = Math.max(0, Math.min(1, (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / len2));
    const line = Math.hypot(d[0] - t * v[0], d[1] - t * v[1], d[2] - t * v[2]);
    return { line, target: colorDistance(e, mc.bridge) };
}
// 색 하나(e: L·a·b)가 그 방식에 얼마나 맞는지: 작을수록 잘 맞음. 맞지 않으면 null (띠 밖, 바닥보다 어두움 등)
function roomLinkDistance(e, mc, mode) {
    if (!roomLinkOk(mc, mode) || typeof e.L !== 'number' || typeof e.a !== 'number' || typeof e.b !== 'number') return null;
    if (mode === 'bridge') {
        const d = bridgeDistances(e, mc), lowL = Math.min(mc.wall.L, mc.floor.L) - 4;
        return (d.line <= BRIDGE_TUBE && e.L >= lowL) ? d.target * 0.65 + d.line * 0.35 : null;
    }
    if (mode === 'wall') return colorDistance(e, mc.wall);
    if (/^fur\d$/.test(mode)) return colorDistance(e, roomLinkFur(mc, mode));      // 아끼는 가구 색에 맞춤 (98번)
    if (e.L < mc.floor.L) return null;
    return colorDistance(e, { L: Math.min(88, mc.floor.L + FLOOR_LIFT), a: mc.floor.a, b: mc.floor.b });
}
// 고객 화면 "색 잇기" 답을 원단 추천에 더하는 점수 (겉지·속지, 색 값이 있는 색만). 거리 0이면 +LINK_WEIGHT, LINK_RANGE 이상이면 0
//  - 처음 값(20번 3단계, Claude Code 제안): 속지 느낌 +8과 같은 무게. 현장에서 써 보며 사장님이 정함
const LINK_WEIGHT = 8, LINK_RANGE = 20;
function roomLinkBonus(c, room) {
    if (!room || !room.linkDir || !c) return 0;
    const d = roomLinkDistance({ L: c.light, a: c.a, b: c.b }, room.measuredColor, room.linkDir);
    return d == null ? 0 : LINK_WEIGHT * Math.max(0, 1 - d / LINK_RANGE);
}
// 색 잇기를 고르지 않은 손님 (91번): 집 분위기(잰 벽 색, deriveRoomMood) 뒤의 보조 점수. 원단 색이 이어주는 색(벽~바닥 중간)에 가까울수록 최대 +SOFT_WEIGHT
//  - 톤 점수 차이(2점 이상)보다 작게. 중간색(은은한)으로 쏠릴 위험이 있어 시험 칸에서 켜고 끄며 비교(window.ROOM_SOFT_ON)
const SOFT_WEIGHT = 1.5, SOFT_RANGE = 12;      // 색감(a·b) 거리 12 이상이면 0 (밝기를 뺐으니 25에서 줄임, 임시값)
if (typeof window !== 'undefined' && window.ROOM_SOFT_ON === undefined) window.ROOM_SOFT_ON = true;
function roomSoftBonus(c, room) {
    if (typeof window !== 'undefined' && window.ROOM_SOFT_ON === false) return 0;
    const mc = room && room.measuredColor;
    if (!mc || !c || typeof c.light !== 'number' || typeof c.a !== 'number' || typeof c.b !== 'number') return 0;
    const target = mc.bridge || mc.wall || mc.floor;
    if (!finderHasLab(target)) return 0;
    // 밝기(L)는 빼고 색감(a·b)만 비교 (91번 보완, 10-26 결정: 밝기는 90번 분위기·집 분위기가 정함. 색 있는 속지도 집 색감에 맞으면 올라오게). 속지·겉지 같음
    const d = Math.hypot(c.a - target.a, c.b - target.b);
    return SOFT_WEIGHT * Math.max(0, 1 - d / SOFT_RANGE);
}
// 포인트 자리 가산점 (160번): 색이 또렷할수록(채도 POINT_POP_RANGE에서 가득) 최대 +POINT_POP_WEIGHT. 집 색 가까움 점수(roomLinkBonus·roomSoftBonus) 대신 씀
const POINT_POP_WEIGHT = 1.5, POINT_POP_RANGE = 30;
function pointPopBonus(c) {
    if (!c || typeof c.a !== 'number' || typeof c.b !== 'number') return 0;
    return POINT_POP_WEIGHT * Math.min(1, Math.hypot(c.a, c.b) / POINT_POP_RANGE);
}
// 가구 색 정렬 보너스 (395번): 유지 가구와 가까운 원단 색을 앞순위로 (열어 두는 포인트는 가중치 2배)
function furSoftBonus(c, room) {
    const mc = room && room.measuredColor;
    if (!mc || !c) return 0;
    const fi = pointFurInfo(mc, c);
    if (!fi || !fi.linked) return 0;
    const w = roomIsPointOpen(room) ? 4.0 : 2.0;
    return w * Math.max(0.35, 1 - Math.min(fi.minDE, 24) / 24);
}
// 빛 보정 (105번, 10-26 결정): 창 방향은 취향이 아니라 사실 → 모든 갈래에 조용히 적용. 북향(북·북동·북서)만 따뜻한 색을 조금 앞으로 · 찬 회색은 조금 뒤로(180번)
//  - 남·동 그대로, 서향은 오후 빛이 이미 따뜻해 그대로. 이유 문장에는 안 드러냄(창 방향은 "골랐습니다"의 근거가 아님), 방 그림에도 반영 안 함
//  - 약하게: 이어주는 색(+1.5)보다 작게. 시험 칸에서 켜고 끄며 비교(window.LIGHT_FIX_ON)
const LIGHT_FIX_WEIGHT = 1;
if (typeof window !== 'undefined' && window.LIGHT_FIX_ON === undefined) window.LIGHT_FIX_ON = true;
// 180번: 찬 회색 — 색 사전(88번) 계열이 쿨 그레이, 또는 블루·그린 계열인데 색 기운이 적은(채도 12 미만) 색. 북쪽 빛에서 더 푸르고 짙게 보임 · 아주 짙은 색·또렷한 색은 뺌(219번)
//  c: 원단 색(light·a·b) 또는 잰 색(L·a·b)
function isCoolGray(c) {
    const L = c && (typeof c.L === 'number' ? c.L : c.light);
    if (!c || typeof L !== 'number' || typeof c.a !== 'number' || typeof c.b !== 'number' || typeof proColorName !== 'function') return false;
    const p = proColorName(L, c.a, c.b);
    if (!p) return false;
    // 219번: 아주 짙은 색(색 사전 이름의 기준 밝기 35 아래 — 다크 차콜·잉크 블랙·네이비 등)·또렷한 색은 찬 회색이 아님
    if (p.L < 35 || (typeof pointVivid === 'function' && pointVivid({ L: L, a: c.a, b: c.b }))) return false;
    return p.fam === 'cool' || ((p.fam === 'blue' || p.fam === 'green') && Math.hypot(c.a, c.b) < 12);
}
function lightFixBonus(c, room) {
    if (typeof window !== 'undefined' && window.LIGHT_FIX_ON === false) return 0;
    if (!c || !room || !windowDirOf(room.windowDir).includes('N')) return 0;
    // 따뜻한 색: 사장님이 정한 톤이 웜이면, 톤이 없으면 잰 색값이 노랑·빨강 쪽(b ≥ 6)이면
    const warm = c.tone ? c.tone === 'warm' : (typeof c.b === 'number' && c.b >= 6 && (c.a || 0) > -3);
    if (warm) return LIGHT_FIX_WEIGHT;
    return isCoolGray(c) ? -LIGHT_FIX_WEIGHT : 0;      // 180번: 북쪽이 든 창에서 찬 회색은 조금 뒤로
}
function colorDistanceWord(d) { return d < 3 ? '거의 같음' : (d < 6 ? '아주 비슷' : (d < 10 ? '비슷' : '조금 다름')); }
