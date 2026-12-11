(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['fabric-traits.js']='20261487';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// fabric-traits.js — 원단 성질 핵심 (정리 2단계, 12-09): 비침 · 질감 · 소재 · 암막 · 블라인드 종류 · 블라인드 빛 · 줄 폭 · 살 폭
//  원단 하나의 성질을 읽는 곳은 여기 한 곳. 다른 파일은 이 함수 · 표만 부르고 같은 표를 따로 적지 않는다.
//  (줄은 recommend.js에서 그대로 옮김 + 손님 화면 낱말 두 표는 color-pick.js · fabric-pick.js에 같은 글자로 따로 있던 것)
//  알고 있는 갈림(결정 대기): 입체 방 블라인드 암막은 space.js가 이름의 '암막'만 봄 ↔ 여기 blindLight는 B/O · BLACKOUT도 봄.
//  ticket.js PLAIN_TEXTURE_WORDS는 cozy가 '도톰한 질감'(여기 '도톰하고 포근한 질감')이라 그대로 둠.
// ==============================================================
// 속지 비침 4단계 (창문 테스트: 낮에 한 겹을 창에 대고 안에서 밖을 봄)
//  light=많이 비침(풍경 또렷) / medium=은은한 비침(형태는 보이나 흐림) / day=낮 가림(밝기만, 낮에는 밖에서 안 보임) / heavy=거의 안 비침(저녁 조명에도 흐릿)
const DENSITY_LABELS = { light: '많이 비침', medium: '은은한 비침', day: '낮에도 가림', heavy: '거의 안 비침' };
// 속지만 + 바깥 시선이 신경 쓰이는 공간에 붙이는 밤 안내 (33번: 구성 화면 속지 커튼 칸, 원단을 고른 이유 카드)
const SHEER_NIGHT_NOTE = '밤에 불을 켜면 어떤 속커튼이든 안의 그림자가 비칠 수 있습니다. 밤에도 가리시려면 겉커튼을 함께 다시면 됩니다.'; // 41번 · 83번
const DENSITY_ORDER = ['light', 'medium', 'day', 'heavy'];
const DENSITY_FACTS = { light: '#맑은비침', medium: '#은은한비침', day: '#낮시간가림', heavy: '#비침적음' };
// 질감 (사장님이 만져 보고 고름). 분위기는 톤·비침·질감으로 앱이 자동으로 정함
const TEXTURE_LABELS = { smooth: '매끈', natural: '결 있음', cozy: '포근' };
const TEXTURE_HINTS = { smooth: '차르르·광택·평직', natural: '린넨·슬러브처럼 결·마디', cozy: '부클·기모·도톰한 짜임' };
function normalizeTextureInput(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (TEXTURE_LABELS[s]) return s;
    if (/^(매끈|매끄|차르|광택)/.test(s)) return 'smooth';
    if (/^(결|린넨|슬러브|내추럴)/.test(s)) return 'natural';
    if (/^(포근|부클|기모|도톰)/.test(s)) return 'cozy';
    return null;
}
// 소재 (94번): 질감(느낌)과 따로. 린넨 / 린넨룩 / 기타 결(슬러브·네프 등). 비우면 모름
const MATERIAL_LABELS = { linen: '린넨', linenlook: '린넨룩', otherweave: '기타 결' };
function normalizeMaterialInput(v) {
    const s = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (MATERIAL_LABELS[s]) return s;
    if (/^린넨룩/.test(s)) return 'linenlook';
    if (/^(린넨|마)$/.test(s)) return 'linen';
    if (/^(기타|슬러브|네프)/.test(s)) return 'otherweave';
    return null;
}
// 이름으로 본 소재 후보 (94번): "린넨룩" → 린넨룩, 슬러브·네프 → 기타 결, "린넨"만 → 'check'(확인 필요: 실제로 폴리가 많아 자동으로 정하지 않음)
function guessMaterial(f) {
    const n = String((f && (f.name + ' ' + (f.engName || ''))) || '');
    if (/린넨\s*룩|linen\s*look/i.test(n)) return 'linenlook';
    if (/린넨|linen/i.test(n)) return 'check';
    if (/슬러브|네프|slub|nep/i.test(n)) return 'otherweave';
    return null;
}
// 점수·문장에 쓰는 소재: 사장님이 정한 값 → 이름 후보(확인 필요는 빼고)
function materialOf(f) {
    if (!f) return null;
    if (f.material && MATERIAL_LABELS[f.material]) return f.material;
    const g = guessMaterial(f);
    return g && MATERIAL_LABELS[g] ? g : null;
}
// 암막 4단계 (사장님 기준): 완전암막 = 빛에 예민한 분용 진짜 암막(95% 이상), 생활암막 = 70~94%(블랑·라온), 보통 = 그 아래(넥스 약 60%)
const BLACKOUT_LABELS = { none: '비암막', mid: '보통', life: '생활암막', full: '완전암막' };
const BLACKOUT_ORDER = ['none', 'mid', 'life', 'full'];

// 겉지의 암막 정도: 사장님이 직접 정한 값이 우선, 없으면 품명으로 추정 (95% 이상 = 완전, 70~94% = 생활, 70% 미만 = 보통)
function blackoutLevel(f) {
    if (!f) return null;
    if (f.blackout && BLACKOUT_LABELS[f.blackout]) return f.blackout;
    const name = String(f.name || '');
    const pct = /(\d{2,3})\s*%/.exec(name);
    if (name.includes('생활암막')) return 'life';
    if (name.includes('암막')) {
        if (!pct) return null;            // 암막률이 안 적혀 있으면 모름 → 사장님이 지정
        const p = parseInt(pct[1], 10);
        return p >= 95 ? 'full' : (p >= 70 ? 'life' : 'mid');
    }
    return null;   // 모름 (사장님이 분류 화면에서 지정하면 반영)
}

// ---- 블라인드 자동 분류 (엑셀 비고·품명으로 판단. 사장님은 톤·분위기만 지정) ----
const BLIND_KIND_LABELS = { combi: '콤비', roll: '롤', print: '프린트', wood: '우드', alu: '알루미늄' };
const BLIND_LIGHT_LABELS = { full: '암막', none: '일반', see: '투시' };
const BLIND_LIGHT_ORDER = ['see', 'none', 'full'];      // 분류 화면 단추 차례 — 밝은 쪽부터 (결정 #698)
// 우드·알루미늄 등 아직 단가표에 없는 블라인드를 골랐을 때의 실물 상담용 임시 품목 (38-2)
const SAMPLE_BLIND_ITEMS = {
    _sample_wood: { id: '_sample_wood', book: '실물 샘플', name: '우드 블라인드 (샘플 보고 결정)', categoryType: '블라인드', calcType: 'hebe', price: 0, tone: 'warm', blindKind: 'wood', sampleOnly: true },
    _sample_alu: { id: '_sample_alu', book: '실물 샘플', name: '알루미늄 블라인드 (샘플 보고 결정)', categoryType: '블라인드', calcType: 'hebe', price: 0, tone: 'cool', blindKind: 'alu', sampleOnly: true },
    // 161번: 벽·바닥 색을 못 재 추천을 못 한 블라인드(92번은 그대로) → 상담 때 실물 견본으로. any = 종류를 안 고름(사진만 콤비)
    _sample_combi: { id: '_sample_combi', book: '실물 샘플', name: '콤비 블라인드 (샘플 보고 결정)', categoryType: '블라인드', calcType: 'hebe', price: 0, tone: 'neutral', blindKind: 'combi', sampleOnly: true },
    _sample_roll: { id: '_sample_roll', book: '실물 샘플', name: '롤 블라인드 (샘플 보고 결정)', categoryType: '블라인드', calcType: 'hebe', price: 0, tone: 'neutral', blindKind: 'roll', sampleOnly: true },
    _sample_any: { id: '_sample_any', book: '실물 샘플', name: '블라인드 (샘플 보고 결정)', categoryType: '블라인드', calcType: 'hebe', price: 0, tone: 'neutral', blindKind: 'combi', sampleOnly: true },
    // 177번: 벽·바닥 색을 못 재 추천을 못 한 커튼(속지·겉지) → 상담 때 실물 견본으로. 원단을 고르기 전이라 금액 0(pricing.js) · 이름은 '샘플 보고 결정'(종류 칸과 겹치지 않게, 211번 · 318번)
    _sample_sheer: { id: '_sample_sheer', book: '실물 샘플', name: '샘플 보고 결정', categoryType: '속지', calcType: 'yard', specCm: 280, unit: '마', price: 0, tone: 'neutral', blindKind: null, sampleOnly: true },
    _sample_drape: { id: '_sample_drape', book: '실물 샘플', name: '샘플 보고 결정', categoryType: '겉지', calcType: 'width', specCm: 150, unit: '폭', price: 0, tone: 'neutral', blindKind: null, sampleOnly: true }
};
function sampleBlindFabric(id) { return SAMPLE_BLIND_ITEMS[id] || null; }
// 비고 칸: "TRIPLE & COMBI" → 콤비, "ROLL TYPE" → 롤, "PRINTED FABRIC BLINDS" → 프린트, "WOOD" → 우드, "ALU" → 알루미늄 (38-2)
function detectBlindKind(note) {
    const s = String(note || '').toUpperCase();
    if (/COMBI|TRIPLE|콤비|트리플/.test(s)) return 'combi';
    if (/ROLL|롤/.test(s)) return 'roll';
    if (/PRINT|프린트/.test(s)) return 'print';
    if (/WOOD|우드/.test(s)) return 'wood';
    if (/ALU|알루미늄/.test(s)) return 'alu';
    return null;
}
// 콤비 블라인드 줄 폭: 비고·규격의 "280 (85/60mm)" → 솔리드 85 · 쉬어 60. 못 읽으면 null (59번)
function blindStripeMm(f) {
    if (!f) return null;
    if (Number(f.solidCm) > 0 && Number(f.sheerCm) > 0) return { solid: Math.round(Number(f.solidCm) * 10), sheer: Math.round(Number(f.sheerCm) * 10) };      // 297번: 서버 원단 표의 솔리드 · 쉬어 칸(cm)이 있으면 먼저
    for (const s of [f.note, f.blindSpec]) {
        const m = String(s || '').match(/(\d{2,3})\s*\/\s*(\d{2,3})\s*mm/i);
        if (m) return { solid: Number(m[1]), sheer: Number(m[2]) };
    }
    return null;
}
// 297번: 우드 · 알루미늄 날개 폭(mm) — 서버 원단 표의 살 폭 칸(slatMm) → 이름 · 비고의 "50mm". 10 ~ 100이 아니면 null
function blindSlatMm(f) {
    if (!f || !/^(wood|alu)$/.test(f.blindKind || '')) return null;
    const ok = n => (n >= 10 && n <= 100) ? n : null;
    if (Number(f.slatMm) > 0) return ok(Number(f.slatMm));
    for (const s of [f.name, f.note, f.blindSpec]) for (const m of String(s || '').matchAll(/(?<![\d.\/])(\d{2,3})\s*mm/gi)) { if (ok(Number(m[1]))) return Number(m[1]); }      // 앞에 숫자 · 소수점 · 빗금이 붙은 것(0.18mm 두께 · 85/60mm 콤비)은 날개 폭이 아님
    return null;
}
function blindKind(f) { return (f && f.blindKind && BLIND_KIND_LABELS[f.blindKind]) ? f.blindKind : null; }
// 사장님이 분류 화면에서 정한 값이 먼저(결정 #698). 없으면 품명: "B/O" · 암막 = 암막, "SUN SCREEN" = 바깥이 비치는 투시형, 나머지 = 일반
function blindLight(f) {
    if (f && f.blindLight && BLIND_LIGHT_LABELS[f.blindLight]) return f.blindLight;
    const n = String((f && f.name) || '').toUpperCase();
    if (/B\/O|BLACKOUT|암막/.test(n)) return 'full';
    if (/SUN\s*SCREEN|선스크린|썬스크린/.test(n)) return 'see';      // 224번: 원단 이름은 "썬스크린 3%"
    return 'none';
}
// ---- 손님 화면 낱말 (정리 2단계: color-pick.js DRAPE_TEX · DRAPE_BLOCK, fabric-pick.js diffTexWord · diffLightWord가 같이 씀) ----
const TEXTURE_SAY = { smooth: '매끈한 질감', natural: '짜임이 보이는 질감', cozy: '도톰하고 포근한 질감' };
const BLACKOUT_SAY = { none: '빛이 들어옴', mid: '반쯤 가림', life: '생활 암막', full: '완전 암막' };
