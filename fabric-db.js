(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['fabric-db.js']='20261536';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// fabric-db.js — 원단 목록 읽고 쓰기 — 엑셀 칸 읽기 · 자동 분류 · 사장님 분류 덮어쓰기 · 저장 · 되돌리기 · 중복 정리 · 합치기 · 단가표 가져오기 · 비공개 팩
//  정리 4단계(12-09): data.js에서 줄을 그대로 옮겨 옴(내용은 안 바뀜). 자료 · 상담 상태(FABRIC_DB · rooms …)는 data.js.
// ==============================================================
// ==============================================================
// 유틸리티 & 속성 자동 태깅 (기존 로직 그대로)
// ==============================================================
function cleanNumber(val) {
    if (val === null || val === undefined) return 0;
    let s = String(val).replace(/,/g, '').trim();
    s = s.replace(/1\s*(폭|y|Y|마|야드)/g, '');
    const matches = s.match(/\d+(\.\d+)?/g);
    if (!matches) return 0;
    let maxVal = 0;
    matches.forEach(m => {
        let num = parseFloat(m);
        if (num > maxVal) maxVal = num;
    });
    return Math.round(maxVal);
}

// 283번(AI 할 일 #111): 원단 넣기에서 폭 칸이 비었을 때 — 메모에 적힌 실제 폭('115"(292cm)' · '53"(134cm)')을 cm 숫자 먼저 읽음
function specFromNote(noteRaw) {
    const s = String(noteRaw || '');
    const cm = s.match(/(\d+(?:\.\d+)?)\s*cm/i);
    if (cm && parseFloat(cm[1]) > 10) return cm[1] + 'cm';
    const inch = s.match(/(\d+(?:\.\d+)?)\s*("|인치|inch)/i);
    if (inch && parseFloat(inch[1]) > 10) return inch[1] + '인치';
    return '';
}
// 283번: 실제 폭을 모를 때 입력표 '커튼 폭'의 소폭 · 대폭 — 소폭 60인치(152cm), 대폭 280cm(이음 없는 한 장이 되는 가장 낮은 대폭)
function specFromKind(kindRaw) {
    const s = String(kindRaw || '');
    if (s.includes('대폭')) return '280';
    if (s.includes('소폭')) return '152';
    return '';
}
function parseSpecToCm(specRaw, nameRaw = "") {
    const specStr = String(specRaw || "").trim().toLowerCase();
    const nameStr = String(nameRaw || "").trim().toLowerCase();
    const cleaned = specStr.replace(/1\s*(폭|y|마|야드)/g, '');
    const matchNum = cleaned.match(/\d+/);
    const hasInch = specStr.includes('"') || specStr.includes('인치') || specStr.includes('inch');
    const hasCm = specStr.includes('cm');
    // 283번: 'cm' 바로 앞 숫자가 있으면 그 값이 실제 폭 — "115인치(292cm)" · "292cm(115인치)" · "134cm" 모두 cm 숫자로(인치로 다시 곱하지 않음)
    const cmMatch = specStr.match(/(\d+(?:\.\d+)?)\s*cm/);
    if (cmMatch && parseFloat(cmMatch[1]) > 10) return Math.round(parseFloat(cmMatch[1]));

    if (matchNum) {
        const val = parseInt(matchNum[0], 10);
        if (val > 10) {
            if (hasInch) return Math.round(val * 2.54);
            else if (hasCm) return val;
            else {
                if (val < 80 || (val >= 100 && val <= 140)) return Math.round(val * 2.54);
                return val;
            }
        }
    }
    if (nameStr.includes('쉬폰') || nameStr.includes('차르르')) return 297;
    return 152;      // 283번: 소폭 기본 60인치(152cm) — 사장님 11-28
}

function detectCalcTypeAndUnit(costRaw, specRaw, nameRaw, unitRaw, noteRaw, bookRaw, catRaw) {
    const unitStr = String(unitRaw || '').trim().toLowerCase();
    const catStr = String(catRaw || '').trim().toLowerCase();
    const bookStr = String(bookRaw || '').trim().toLowerCase();
    const nameStr = String(nameRaw || '').trim().toLowerCase();
    const costStr = String(costRaw || '').trim().toLowerCase();

    if (unitStr) {
        if (unitStr.includes('폭') || unitStr === 'width') return { calcType: 'width', unit: '폭' };
        if (unitStr.includes('마') || unitStr.includes('y') || unitStr.includes('야드') || unitStr === 'yard') return { calcType: 'yard', unit: '마' };
        if (unitStr.includes('헤베') || unitStr.includes('m2') || unitStr.includes('m²') || unitStr === 'hebe') return { calcType: 'hebe', unit: '헤베' };
    }

    if (bookStr.includes('삼보텍스') || catStr.includes('블라인드') || nameStr.includes('블라인드') || nameStr.includes('콤비')) {
        return { calcType: 'hebe', unit: '헤베' };
    }

    const combined = `${costStr} ${String(specRaw || '')} ${String(noteRaw || '')}`.toLowerCase();
    if (combined.includes('폭당') || combined.includes('/폭') || combined.includes('1폭')) {
        return { calcType: 'width', unit: '폭' };
    }

    return { calcType: 'yard', unit: '마' };
}

function autoTagFabricAttributes(fabric) {
    const name = (fabric.name || "").toLowerCase();
    const book = (fabric.book || "").toLowerCase();

    if (!fabric.categoryType) {
        if (fabric.calcType === "hebe" || name.includes("블라인드") || name.includes("콤비") || book.includes("삼보텍스")) {
            fabric.categoryType = "블라인드";
        } else if (name.includes("쉬폰") || name.includes("차르르") || name.includes("속지") || fabric.specCm >= 280) {
            fabric.categoryType = "속지";
        } else {
            fabric.categoryType = "겉지";
        }
    }

    if (!fabric.tone) {
        if (name.includes("베이지") || name.includes("오크") || name.includes("아이보리") || name.includes("크림") || name.includes("웜")) {
            fabric.tone = "warm";
        } else if (name.includes("그레이") || name.includes("화이트") || name.includes("쿨") || name.includes("블루")) {
            fabric.tone = "cool";
        } else if (name.includes("월넛") || name.includes("체리") || name.includes("브라운") || name.includes("다크") || name.includes("딥")) {
            fabric.tone = "deep";
        } else {
            fabric.tone = "neutral";
        }
    }

    if (!fabric.mood) {
        if (fabric.categoryType === "속지") {
            fabric.mood = (fabric.tone === 'cool') ? "airy_bright" : "soft_warm";
        } else if (name.includes("린넨") || name.includes("슬러브")) {
            fabric.mood = "textured_linen";
        } else if (name.includes("암막") && (fabric.tone === 'deep' || name.includes("다크"))) {
            fabric.mood = "deep_private";
        } else if (fabric.tone === 'cool') {
            fabric.mood = "urban_clean";
        } else if (fabric.tone === 'neutral') {
            fabric.mood = "balanced_neutral";
        } else {
            fabric.mood = "soft_warm";
        }
    }

    // 399번(결정 #657): 옛 일괄 자동 태그 9종은 채우지 않고, 남은 옛 자동 태그·빈 값도 정리
    if (Array.isArray(fabric.tags)) {
        const legacyTags = new Set(['#도톰차르르', '#사생활보호', '#부드러운빛산란', '#호텔식도톰핏', '#완벽암막', '#방한단열', '#모던클린', '#빛각도조절', '#간편관리']);
        const rest = fabric.tags.filter(t => !legacyTags.has(t));
        if (rest.length) fabric.tags = rest;
        else delete fabric.tags;
    } else if ('tags' in fabric) {
        delete fabric.tags;
    }

    if (fabric.imageUrl === undefined) {
        fabric.imageUrl = null;
    }

    return fabric;
}

// ---- 사장님이 직접 지정한 분류(덮어쓰기). 엑셀을 다시 불러와도 유지됩니다 ----
function loadTagOverrides() {
    try { const t = JSON.parse(RedamStore.get(STORE_KEYS.tags)); return (t && typeof t === 'object') ? t : {}; } catch (e) { return {}; }
}
function saveTagOverrides(o) {
    try { RedamStore.set(STORE_KEYS.tags, JSON.stringify(o)); } catch (e) { console.warn('분류 저장 실패', e); }
    if (window.redamPackSync) redamPackSync.touched();      // 301번
}
function applyTagOverrides(list) {
    const o = loadTagOverrides();
    (list || FABRIC_DB).forEach(f => {
        f.manual = f.manual || { tone: false, mood: false };
        const t = o[f.id];
        if (t && t.tone && TONE_LABELS[t.tone]) { f.tone = t.tone; f.manual.tone = true; }
        if (t && t.mood && MOOD_LABELS[t.mood]) { f.mood = t.mood; f.manual.mood = true; }
        if (t && t.density && DENSITY_LABELS[t.density]) { f.density = t.density; f.manual.density = true; }
        if (t && t.blackout && BLACKOUT_LABELS[t.blackout]) { f.blackout = t.blackout; f.manual.blackout = true; }
        if (t && t.blindLight && BLIND_LIGHT_LABELS[t.blindLight]) { f.blindLight = t.blindLight; f.manual.blindLight = true; }      // 블라인드 암막 (결정 #698)
        if (t && t.texture && TEXTURE_LABELS[t.texture]) { f.texture = t.texture; f.manual.texture = true; }
        if (t && t.material && MATERIAL_LABELS[t.material]) f.material = t.material;      // 소재 (94번)
        f.hideOverride = (t && (t.hide === 'yes' || t.hide === 'no')) ? t.hide : null;
        f.trait = (t && typeof t.trait === 'string' && t.trait.trim()) ? t.trait.trim() : null;      // 원단의 성격 한 줄 (206번, 사장님이 적음)
    });
}

// 고객 추천에서 숨길 원단인지: 사장님이 직접 정한 값이 우선, 없으면 비고의 "원단만 시킬때"를 따름
function isCustomerHidden(f) {
    if (!f) return true;
    if (f.hideOverride === 'yes') return true;
    if (f.hideOverride === 'no') return false;
    return !!f.fabricOnly;
}
function setFabricTag(id, key, val) {
    const o = loadTagOverrides();
    o[id] = o[id] || {};
    if (!val) delete o[id][key]; else o[id][key] = val;
    if (!o[id].tone && !o[id].mood && !o[id].density && !o[id].hide && !o[id].blackout && !o[id].blindLight && !o[id].texture && !o[id].material && !o[id].trait) delete o[id];      // 206번: trait
    saveTagOverrides(o);
    const f = FABRIC_DB.find(x => x.id === id);
    if (f && key === 'hide') {
        f.hideOverride = val || null;
    } else if (f && key === 'trait') {
        f.trait = val || null;      // 원단의 성격 (206번): 자동 분류를 다시 돌리지 않음
    } else if (f && key === 'material') {
        f.material = val || null;      // 소재 (94번)
    } else if (f && key === 'texture') {
        f.texture = val || null; f.manual = f.manual || {}; f.manual.texture = !!val;
    } else if (f && key === 'blackout') {
        f.blackout = val || null; f.manual = f.manual || {}; f.manual.blackout = !!val;
    } else if (f && key === 'blindLight') {
        f.blindLight = val || null; f.manual = f.manual || {}; f.manual.blindLight = !!val;      // 블라인드 암막 (결정 #698): 비우면 이름으로 짐작
    } else if (f) {
        if (!val) { f[key] = null; f.manual = f.manual || {}; f.manual[key] = false; if (key !== 'density') f.tags = null; autoTagFabricAttributes(f); applyTagOverrides([f]); }
        else { f[key] = val; f.manual = f.manual || {}; f.manual[key] = true; }
    }
    saveFabricDb(false);
    if (typeof renderTagEditor === 'function') renderTagEditor();
}
function clearFabricTags(id) {
    const o = loadTagOverrides();
    const keepHide = o[id] && o[id].hide;                  // "고객 추천 숨김" 설정은 그대로 둠
    const keepTrait = o[id] && o[id].trait;                // 원단의 성격 글도 그대로 둠 (206번)
    if (keepHide || keepTrait) o[id] = Object.assign({}, keepHide ? { hide: keepHide } : {}, keepTrait ? { trait: keepTrait } : {}); else delete o[id];
    saveTagOverrides(o);
    const f = FABRIC_DB.find(x => x.id === id);
    if (f) { f.tone = null; f.mood = null; f.density = null; f.blackout = null; f.blindLight = null; f.texture = null; f.material = null; f.tags = null; f.manual = { tone: false, mood: false, density: false, blackout: false, blindLight: false, texture: false }; autoTagFabricAttributes(f); }
    saveFabricDb(false);
    if (typeof renderTagEditor === 'function') renderTagEditor();
}

// ==============================================================
// 저장소 (localStorage)
// ==============================================================
function updateDbBadgeText(text) {
    const badge = document.getElementById('dbLoadedBadge');
    if (badge) badge.textContent = text;
}

function loadPrivateStore() {
    try {
        const raw = RedamStore.get(STORE_KEYS.priv);
        if (raw) Costing.setPrivate(JSON.parse(raw));
    } catch (e) { console.warn('비공개 보관함 읽기 실패', e); }
}

function savePrivateStore() {
    RedamStore.set(STORE_KEYS.priv, JSON.stringify({ rules: Costing.state.rules, costs: Costing.state.costs }));
    if (window.redamPackSync) redamPackSync.touched();      // 301번
}

function loadFabricDb() {
    let loaded = null;
    try {
        const saved = RedamStore.get(STORE_KEYS.fabrics);
        if (saved) loaded = JSON.parse(saved);
    } catch (e) { loaded = null; }
    if (!Array.isArray(loaded) || loaded.length === 0) loaded = JSON.parse(JSON.stringify(SAMPLE_FABRICS));
    FABRIC_DB = loaded.map(f => autoTagFabricAttributes(f));
    applyTagOverrides(FABRIC_DB);
    if (typeof updateBookFilterOptions === 'function') updateBookFilterOptions();
    if (typeof renderDbTable === 'function') renderDbTable();
    if (typeof renderDupCleanButton === 'function') renderDupCleanButton();
    updateDbBadgeText(`DB 품목 (${FABRIC_DB.length}개)`);
}

function saveFabricDb(triggerRoomsRender = true) {
    RedamStore.set(STORE_KEYS.fabrics, JSON.stringify(FABRIC_DB));
    if (typeof assignRedamNumbers === 'function') assignRedamNumbers();      // 223번: 새 원단(같은 원단 묶음 포함)에 리담 번호
    if (typeof updateBookFilterOptions === 'function') updateBookFilterOptions();
    if (typeof renderDbTable === 'function') renderDbTable();
    if (triggerRoomsRender && typeof renderRooms === 'function') renderRooms();
    if (typeof calculateAll === 'function') calculateAll();
    if (typeof renderDupCleanButton === 'function') renderDupCleanButton();
    updateDbBadgeText(`보관 품목 (${FABRIC_DB.length}개)`);
    if (window.redamPackSync) redamPackSync.touched();      // 301번
}

// ==============================================================
// 불러오기 직전 자동 백업 + 되돌리기 (작업목록 52번 - 다단계 실행취소 스택)
// ==============================================================
function loadUndoStack() {
    try {
        const raw = RedamStore.get(STORE_KEYS.backupUndo);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
        if (parsed && typeof parsed === 'object') return [parsed];
        return [];
    } catch (e) {
        return [];
    }
}

function saveUndoStack(stack) {
    try {
        if (!stack || stack.length === 0) {
            RedamStore.remove(STORE_KEYS.backupUndo);
        } else {
            // 최대 10단계까지 보관 (localStorage 용량 보호)
            RedamStore.set(STORE_KEYS.backupUndo, JSON.stringify(stack.slice(-10)));
        }
    } catch (e) {
        console.warn('되돌리기 스택 저장 실패', e);
    }
}

function saveUndoSnapshot(sourceName) {
    try {
        const snapshot = {
            source: sourceName || '불러오기',
            savedAt: new Date().toISOString(),
            fabrics: JSON.parse(JSON.stringify(FABRIC_DB || [])),
            costs: (Costing.state && Costing.state.costs) ? JSON.parse(JSON.stringify(Costing.state.costs)) : {},
            colors: JSON.parse(JSON.stringify(colorsStore() || {})),
            tags: JSON.parse(JSON.stringify(loadTagOverrides() || {}))
        };
        const stack = loadUndoStack();
        stack.push(snapshot);
        saveUndoStack(stack);
        if (typeof renderUndoButton === 'function') renderUndoButton();
    } catch (e) {
        console.warn('되돌리기 직전 백업 저장 실패', e);
    }
}

async function restoreUndoSnapshot() {      // 254번
    try {
        const stack = loadUndoStack();
        if (stack.length === 0) {
            showToast('되돌릴 이전 상태가 없습니다.', 'info');
            return;
        }
        const s = stack[stack.length - 1];
        const timeStr = s.savedAt ? new Date(s.savedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
        const fabCount = (s.fabrics && Array.isArray(s.fabrics)) ? s.fabrics.length : 0;
        const colorCount = (s.colors && typeof s.colors === 'object') ? Object.keys(s.colors).length : 0;
        const remainCount = stack.length - 1;

        const ok = await askConfirm(
            `'${s.source || '불러오기'}' 직전 상태(${timeStr} 보관)로 되돌릴까요?\n\n` +
            `• 복원될 원단: ${fabCount}개\n` +
            `• 복원될 색상 원단: ${colorCount}개\n` +
            (remainCount > 0 ? `• 이 작업 전으로 더 되돌리기 가능: ${remainCount}단계 남아있음\n\n` : `\n`) +
            `현재 원단·단가·색상·분류가 해당 시점의 상태로 즉시 복원됩니다.`
        );
        if (!ok) return;

        // 스택에서 꺼내기
        stack.pop();
        saveUndoStack(stack);

        if (Array.isArray(s.fabrics)) {
            FABRIC_DB = s.fabrics.map(f => autoTagFabricAttributes(f));
        }
        if (s.costs && Costing.state && Costing.state.rules) {
            Costing.setPrivate({ rules: Costing.state.rules, costs: s.costs });
            savePrivateStore();
        }
        if (s.tags && typeof s.tags === 'object') saveTagOverrides(s.tags);
        if (s.colors && typeof s.colors === 'object') replaceColorsStore(s.colors);
        applyTagOverrides(FABRIC_DB);
        saveFabricDb(true);

        if (typeof renderUndoButton === 'function') renderUndoButton();
        if (typeof renderColorEditor === 'function') renderColorEditor();
        if (typeof renderTagEditor === 'function') renderTagEditor();
        if (typeof renderDbTable === 'function') renderDbTable();
        showToast(`'${s.source || '불러오기'}' 직전 상태로 정상 되돌렸습니다. (현재 원단 ${FABRIC_DB.length}개)`, 'success');
    } catch (e) {
        showToast('되돌리기 실패: ' + e.message, 'error');
    }
}

// ==============================================================
// 중복 원단 정리 (55번)
//  - 52번 이전 버그로 책자명이 한 번 더 붙은 예전 ID(`콤비_콤비_파로트윈`, `블라인드_콤비_블랙라벨`)와
//    새 ID(`콤비_파로트윈`, `콤비_블랙라벨`)가 함께 있으면 예전 쪽을 지움
//  - 예전 ID = "책자명_" + 새 ID 이고, 새 ID 원단이 목록에 있고, 품명(또는 영문 품명)이 같을 때만
// ==============================================================
function findDuplicateFabrics() {
    if (!Array.isArray(FABRIC_DB)) return [];
    const byId = new Map(FABRIC_DB.map(f => [f.id, f]));
    const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9가-힣]/g, '');
    const out = [];
    FABRIC_DB.forEach(f => {
        const pre = String(f.book || '').replace(/[\s()\/'"`\\<>&]/g, '_') + '_';
        if (!pre || pre === '_' || !f.id.startsWith(pre)) return;
        const newId = f.id.slice(pre.length);
        const g = byId.get(newId);
        if (!g || g === f || !newId.includes('_')) return;
        const sameName = (clean(f.name) && clean(f.name) === clean(g.name)) || (clean(f.engName) && clean(f.engName) === clean(g.engName));
        if (sameName) out.push({ oldId: f.id, newId, oldF: f, newF: g });
    });
    return out;
}
// 상담 안의 원단 ID(fabricId·baseFabricId)와 후보 별표(원단ID__색)를 새 ID로 바꿈. 바꾼 곳 수를 돌려줌
function remapFabricRefs(obj, idMap) {
    let n = 0;
    const fixStr = s => {
        if (idMap[s]) { n++; return idMap[s]; }
        const k = s.indexOf('__');
        if (k > 0 && idMap[s.slice(0, k)]) { n++; return idMap[s.slice(0, k)] + s.slice(k); }
        return s;
    };
    const walk = o => {
        if (Array.isArray(o)) { o.forEach((v, i) => { if (typeof v === 'string') o[i] = fixStr(v); else if (v && typeof v === 'object') walk(v); }); return; }
        if (!o || typeof o !== 'object') return;
        Object.keys(o).forEach(key => {
            const v = o[key];
            if (typeof v === 'string' && (key === 'fabricId' || key === 'baseFabricId')) o[key] = fixStr(v);
            else if (v && typeof v === 'object') walk(v);
        });
    };
    walk(obj);
    return n;
}
async function cleanDuplicateFabrics() {      // 254번
    const dups = findDuplicateFabrics();
    if (dups.length === 0) { showToast('정리할 중복 원단이 없습니다.', 'info'); return; }
    const lines = dups.slice(0, 25).map(d => `• ${d.oldF.book} ${d.oldF.name}  (${d.oldId} → ${d.newId})`).join('\n');
    const more = dups.length > 25 ? `\n… 외 ${dups.length - 25}개` : '';
    const ok = await askConfirm(
        `[중복 원단 정리]\n\n` +
        `예전 ID로 한 번 더 들어간 원단 ${dups.length}개를 찾았습니다. (지금 원단 ${FABRIC_DB.length}개 → 정리 후 ${FABRIC_DB.length - dups.length}개)\n\n` +
        `${lines}${more}\n\n` +
        `새 ID 쪽에 없는 원가·색·분류만 옮겨 담고, 예전 ID 원단은 목록에서 지웁니다.\n` +
        `진행 중인 상담과 상담 기록의 원단도 새 ID로 바꿔 둡니다.\n` +
        `지우기 전 상태는 자동으로 보관되어 [되돌리기]로 돌아갈 수 있습니다.\n\n` +
        `[확인]: 정리합니다.\n[취소]: 그대로 둡니다.`
    , { danger: true });      // 254번: 지우는 창 — '취소'가 진한 단추
    if (!ok) return;
    saveUndoSnapshot('중복 원단 정리');
    const refs = mergeFabricPairs(dups);
    const refMsg = refs ? ` 상담 안의 원단 ${refs}곳도 새 ID로 바꿨습니다.` : '';
    const syncNote = (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) ? '서버에 올라가 다른 기기도 저절로 받습니다.' : '탭에도 반영하려면 [백업 내려받기] → 탭에서 [비공개 팩 불러오기]를 해 주세요.';
    showToast(`중복 원단 ${dups.length}개를 정리했습니다. (지금 원단 ${FABRIC_DB.length}개)${refMsg}\n${syncNote}`, 'success');
}


// 예전 원단(oldF)을 남길 원단(newF)으로 합침: 빈 칸만 옮겨 담고, 색·원가·분류·상담 안의 ID를 새 ID로, 예전 원단은 지움. 바꾼 상담 곳 수를 돌려줌 (55번, 56번에서 같이 씀)
//  - opts.fill(d): 칸을 더 채울 때, opts.supplierBlank(v): 이 공급처 값은 빈 칸으로 봄
function mergeFabricPairs(dups, opts = {}) {
    const idMap = {};
    dups.forEach(d => { idMap[d.oldId] = d.newId; });
    const isEmpty = v => v == null || v === '' || v === 0;

    // 1) 원단 정보: 새 ID 쪽이 비어 있는 칸만 채움
    dups.forEach(d => {
        ['price', 'engName', 'note', 'blindSpec', 'imageUrl', 'light', 'blindKind', 'categoryType'].forEach(k => {
            if (isEmpty(d.newF[k]) && !isEmpty(d.oldF[k])) d.newF[k] = d.oldF[k];
        });
        if (opts.fill) opts.fill(d);
    });
    // 2) 원가: 새 ID에 없거나 0인 칸만
    const costs = Object.assign({}, (Costing.state && Costing.state.costs) || {});
    dups.forEach(d => {
        const o = costs[d.oldId];
        if (o) {
            const nw = Object.assign({}, costs[d.newId] || {});
            Object.keys(o).forEach(k => { if ((isEmpty(nw[k]) || (k === 'supplier' && opts.supplierBlank && opts.supplierBlank(nw[k]))) && !isEmpty(o[k])) nw[k] = o[k]; });
            costs[d.newId] = nw;
        }
        delete costs[d.oldId];
    });
    // 3) 색: 새 ID에 없는 색 번호는 더하고, 같은 번호는 빈 값(톤·이름·색상코드 등)만 채움
    const store = colorsStore();
    dups.forEach(d => {
        const o = store[d.oldId];
        if (o && o.length) {
            const list = (store[d.newId] || []).map(c => ({ ...c }));
            o.forEach(oc => {
                const nc = list.find(c => c.name === oc.name);
                if (!nc) list.push({ ...oc });
                else Object.keys(oc).forEach(k => { if (isEmpty(nc[k]) && !isEmpty(oc[k])) nc[k] = oc[k]; });
            });
            list.sort(colorSort);
            store[d.newId] = list;
        }
        delete store[d.oldId];
    });
    saveColorsStore();
    // 4) 분류(사장님이 직접 정한 값): 새 ID에 없는 칸만
    const tags = loadTagOverrides();
    dups.forEach(d => {
        const o = tags[d.oldId];
        if (o) {
            const nw = Object.assign({}, tags[d.newId] || {});
            Object.keys(o).forEach(k => { if (!nw[k] && o[k]) nw[k] = o[k]; });
            tags[d.newId] = nw;
        }
        delete tags[d.oldId];
    });
    saveTagOverrides(tags);

    // 5) 예전 ID 원단 지우기
    FABRIC_DB = FABRIC_DB.filter(f => !idMap[f.id]);
    if (Costing.state && Costing.state.rules) { Costing.setPrivate({ rules: Costing.state.rules, costs }); savePrivateStore(); }

    // 6) 진행 중인 상담·자동 저장·상담 기록 안의 원단 ID를 새 ID로
    let refs = 0;
    try { if (typeof rooms !== 'undefined') refs += remapFabricRefs(rooms, idMap); } catch (e) {}
    try { if (typeof finderPicks !== 'undefined') refs += remapFabricRefs(finderPicks, idMap); } catch (e) {}
    try { if (window.concierge && window.concierge.remapFabricIds) window.concierge.remapFabricIds(cart => { refs += remapFabricRefs(cart, idMap); }); } catch (e) {}
    [STORE_KEYS.draft, STORE_KEYS.history].forEach(key => {
        try {
            const v = JSON.parse(RedamStore.get(key));
            if (v && typeof v === 'object') { const n = remapFabricRefs(v, idMap); if (n) { RedamStore.set(key, JSON.stringify(v)); refs += n; } }
        } catch (e) {}
    });

    applyTagOverrides(FABRIC_DB);
    saveFabricDb(true);
    if (typeof renderUndoButton === 'function') renderUndoButton();
    if (typeof renderColorEditor === 'function') renderColorEditor();
    if (typeof renderTagEditor === 'function') renderTagEditor();
    return refs;
}

// ==============================================================
// 삼보텍스(영어 이름)·콤비(한글 이름) 같은 블라인드 합치기 (56번)
//  - 같은 블라인드가 단가표의 삼보텍스 원단(예: FARO TWINS)과 52번 블라인드 표의 콤비 원단(예: 파로트윈 / PAROTWIN)으로 따로 들어 있음
//  - 콤비 원단의 영문 품명(또는 별칭)과 삼보텍스 원단의 이름이 정리 후 똑같을 때만 짝. 삼보텍스는 콤비·트리플 블라인드만 (롤 LINEN과 콤비 UC-LINEN이 헷갈리지 않게)
//  - 한쪽에 짝이 둘 이상이면 건너뛰고 "확인 필요"로 보여 줌
//  - 롤스크린도 같은 방식 (64번): 삼보텍스 KRATOS FOAM B/O ↔ 롤스크린 표의 크라토스 폼 암막. 양쪽 종류(콤비/롤)가 다르면 짝 아님
// ==============================================================
function findSamboCombiPairs() {
    if (!Array.isArray(FABRIC_DB)) return { pairs: [], unsure: [] };
    const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9가-힣]/g, '');
    const isBlind = f => f.categoryType === '블라인드' || f.calcType === 'hebe';
    const isSambo = f => String(f.book || '').includes('삼보텍스');
    // 종류: 정해 둔 값 → 비고 → 책자·ID(예: 콤비_…, 롤스크린_…)
    const kindOf = f => f.blindKind || detectBlindKind(f.note) || detectBlindKind(`${f.book || ''} ${f.id || ''}`);
    const sambo = FABRIC_DB.filter(f => isBlind(f) && isSambo(f) && ['combi', 'roll'].includes(kindOf(f)));
    const combi = FABRIC_DB.filter(f => isBlind(f) && !isSambo(f) && f.engName);
    const found = combi.map(g => {
        const e = clean(g.engName), k = kindOf(g);
        const keys = new Set([e, ...(BLIND_NAME_ALIASES[e] || []).map(clean)].filter(Boolean));
        return { g, cands: sambo.filter(f => {
            const sk = kindOf(f);
            if (k && k !== sk) return false;
            return k || sk === 'combi' ? keys.has(clean(f.name)) : clean(f.name) === e;      // 종류 모르는 원단은 롤스크린과 별칭 없이 같은 이름만
        }) };
    });
    const used = {};
    found.forEach(x => x.cands.forEach(f => { used[f.id] = (used[f.id] || 0) + 1; }));
    const pairs = [], unsure = [];
    found.forEach(({ g, cands }) => {
        if (!cands.length) return;
        if (cands.length > 1 || used[cands[0].id] > 1) { unsure.push(`${g.name}(${g.engName}) ↔ ${cands.map(f => f.name).join(' / ')}`); return; }
        pairs.push({ oldId: cands[0].id, newId: g.id, oldF: cands[0], newF: g });
    });
    return { pairs, unsure };
}
// 찾기 화면에 보이는 색 수 (원단 찾기 "전체 ○색"과 같은 셈)
function finderColorCount() {
    try { return finderColorTotal(finderEntries()); } catch (e) { return null; }
}
async function mergeSamboCombiBlinds() {      // 254번
    const { pairs, unsure } = findSamboCombiPairs();
    if (pairs.length === 0) { showToast(unsure.length ? `합칠 블라인드가 없습니다. 확인 필요 ${unsure.length}개: ${unsure.join(', ')}` : '합칠 블라인드가 없습니다.', 'info'); return; }
    // 정리 후 색 수: 합친 모양을 잠깐 만들어 세어 보고 바로 되돌림 (이름으로 색을 빌려 오던 원단의 변화까지 같이 셈)
    const before = finderColorCount();
    let after = null;
    if (before != null) {
        const keepDb = FABRIC_DB, store = colorsStore(), touched = {};
        try {
            const oldIds = new Set(pairs.map(d => d.oldId));
            FABRIC_DB = keepDb.filter(f => !oldIds.has(f.id)).map(f => {
                const d = pairs.find(p => p.newF === f);
                return d ? Object.assign({}, f, { engName: d.oldF.name }) : f;
            });
            pairs.forEach(d => {
                [d.oldId, d.newId].forEach(k => { if (!(k in touched)) touched[k] = store[k]; });
                const list = (store[d.newId] || []).slice();
                (store[d.oldId] || []).forEach(c => { if (!list.some(x => x.name === c.name)) list.push(c); });
                store[d.newId] = list;
                delete store[d.oldId];
            });
            after = finderColorCount();
        } finally {
            FABRIC_DB = keepDb;
            Object.keys(touched).forEach(k => { if (touched[k] === undefined) delete store[k]; else store[k] = touched[k]; });
        }
    }
    const lines = pairs.slice(0, 45).map(d => `• ${d.oldF.name} → ${d.newF.name}`).join('\n');
    const more = pairs.length > 45 ? `\n… 외 ${pairs.length - 45}개` : '';
    const unsureMsg = unsure.length ? `\n\n확인 필요(짝이 둘 이상이라 건너뜀) ${unsure.length}개:\n${unsure.map(u => '• ' + u).join('\n')}` : '';
    const ok = await askConfirm(
        `[삼보텍스·한글 이름 블라인드 합치기]\n\n` +
        `같은 블라인드(콤비·롤스크린)가 삼보텍스(영어 이름)와 한글 이름으로 2장씩 있는 것 ${pairs.length}쌍을 찾았습니다.\n` +
        `지워질 원단 ${pairs.length}개 · 원단 ${FABRIC_DB.length}개 → ${FABRIC_DB.length - pairs.length}개` + (before != null && after != null ? ` · 색 ${before}색 → ${after}색` : '') + `\n\n` +
        `${lines}${more}${unsureMsg}\n\n` +
        `한글 이름 원단으로 남기고, 삼보텍스 쪽 단가·원가(공급처 삼보텍스)·규격 메모·분류 중 비어 있는 칸만 옮겨 담습니다.\n` +
        `영어 이름은 발주서에 삼보텍스 책자 표기(예: FARO TWINS)로 나오게 바꿉니다. 색은 한글 이름 쪽 그대로, 없는 번호만 더합니다.\n` +
        `진행 중인 상담과 상담 기록의 원단도 한글 이름 원단으로 바꿔 둡니다.\n` +
        `지우기 전 상태는 자동으로 보관되어 [되돌리기]로 돌아갈 수 있습니다.\n\n` +
        `[확인]: 합칩니다.\n[취소]: 그대로 둡니다.`
    , { danger: true });      // 254번: 지우는 창 — '취소'가 진한 단추
    if (!ok) return;
    saveUndoSnapshot('삼보텍스·한글 이름 블라인드 합치기');
    const refs = mergeFabricPairs(pairs, {
        fill: d => {
            d.newF.engName = d.oldF.name;                                   // 발주서 영어 이름은 삼보텍스 책자 표기로 (51번 병기)
            if (d.oldF.price > 0 && !(d.newF.price > 0) && d.oldF.extra) d.newF.extra = d.oldF.extra;
        },
        supplierBlank: v => !v || v === '일반'                             // 블라인드 표로 들어온 콤비 원단은 공급처가 "일반"
    });
    const refMsg = refs ? ` 상담 안의 원단 ${refs}곳도 한글 이름 원단으로 바꿨습니다.` : '';
    const now = finderColorCount();
    const syncNote = (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) ? '서버에 올라가 다른 기기도 저절로 받습니다.' : '탭에도 반영하려면 [백업 내려받기] → 탭에서 [비공개 팩 불러오기]를 해 주세요.';
    showToast(`블라인드 ${pairs.length}쌍을 합쳤습니다. (지금 원단 ${FABRIC_DB.length}개${now != null ? ` · ${now}색` : ''})${refMsg}\n${syncNote}`, 'success');
}

// ==============================================================
// "원단만 시킬때" 줄 빼기 (58번)
//  - 단가표 비고에 "원단만 시킬때"가 붙은 원단(폭당/마당 짝 가운데 원단만 팔 때 쓰는 줄)은 앱에서 쓰지 않음. 가격은 엑셀에서 확인 (10-20 사장님)
//  - 진행 중인 상담·자동 저장·상담 기록·후보 별표에 쓰인 원단과, 사장님이 [고객 추천 보임]으로 바꾼 원단은 빼지 않고 "확인 필요"로 보여 줌
// ==============================================================
function fabricRefSources() {
    const out = [];
    try { if (typeof rooms !== 'undefined') out.push(rooms); } catch (e) {}
    try { if (typeof finderPicks !== 'undefined') out.push(finderPicks.slice()); } catch (e) {}
    try { if (window.concierge && window.concierge.remapFabricIds) window.concierge.remapFabricIds(cart => { out.push(cart); }); } catch (e) {}
    [STORE_KEYS.draft, STORE_KEYS.history].forEach(key => { try { const v = JSON.parse(RedamStore.get(key)); if (v && typeof v === 'object') out.push(v); } catch (e) {} });
    return out;
}
function findFabricOnlyRows() {
    if (!Array.isArray(FABRIC_DB)) return { drop: [], keep: [] };
    const rows = FABRIC_DB.filter(f => f.fabricOnly || /원단만/.test(String(f.note || '')));
    if (!rows.length) return { drop: [], keep: [] };
    const srcs = fabricRefSources();
    const used = id => srcs.some(s => remapFabricRefs(s, { [id]: id }) > 0);      // 같은 ID로 바꿔 보며 쓰인 곳만 셈 (내용은 그대로)
    const drop = [], keep = [];
    rows.forEach(f => {
        if (f.hideOverride === 'no') keep.push({ f, why: '고객 추천 보임으로 바꾼 원단' });
        else if (used(f.id)) keep.push({ f, why: '상담·후보에 쓰인 원단' });
        else drop.push(f);
    });
    return { drop, keep };
}
async function removeFabricOnlyRows() {      // 254번
    const { drop, keep } = findFabricOnlyRows();
    const keepMsg = keep.length ? `\n\n확인 필요(빼지 않음) ${keep.length}개:\n${keep.map(k => `• ${k.f.book} ${k.f.name} — ${k.why}`).join('\n')}` : '';
    if (drop.length === 0) { showToast(keep.length ? `뺄 줄이 없습니다. 확인 필요 ${keep.length}개: ${keep.map(k => k.f.name).join(', ')}` : '"원단만 시킬때" 줄이 없습니다.', 'info'); return; }
    const before = finderColorCount();
    const lines = drop.slice(0, 45).map(f => `• ${f.book} ${f.name}`).join('\n');
    const more = drop.length > 45 ? `\n… 외 ${drop.length - 45}개` : '';
    const ok = await askConfirm(
        `["원단만 시킬때" 줄 빼기]\n\n` +
        `단가표 비고에 "원단만 시킬때"가 붙은 원단 ${drop.length}개를 앱 원단 목록에서 뺍니다. (원단 ${FABRIC_DB.length}개 → ${FABRIC_DB.length - drop.length}개)\n` +
        `이 원단들은 고객 화면·찾기·추천에 원래 나오지 않았고, 가격은 엑셀 단가표에서 확인하시면 됩니다.\n\n` +
        `${lines}${more}${keepMsg}\n\n` +
        `원단과 함께 그 원단의 원가·색·분류도 지웁니다. 짝인 일반 원단(폭당 또는 마당)은 그대로입니다.\n` +
        `빼기 전 상태는 자동으로 보관되어 [되돌리기]로 돌아갈 수 있습니다.\n\n` +
        `[확인]: 뺍니다.\n[취소]: 그대로 둡니다.`
    , { danger: true });      // 254번: 지우는 창 — '취소'가 진한 단추
    if (!ok) return;
    saveUndoSnapshot('"원단만 시킬때" 줄 빼기');
    const ids = new Set(drop.map(f => f.id));
    const costs = Object.assign({}, (Costing.state && Costing.state.costs) || {});
    const store = colorsStore(), tags = loadTagOverrides();
    ids.forEach(id => { delete costs[id]; delete store[id]; delete tags[id]; });
    saveColorsStore();
    saveTagOverrides(tags);
    FABRIC_DB = FABRIC_DB.filter(f => !ids.has(f.id));
    if (Costing.state && Costing.state.rules) { Costing.setPrivate({ rules: Costing.state.rules, costs }); savePrivateStore(); }
    applyTagOverrides(FABRIC_DB);
    saveFabricDb(true);
    if (typeof renderUndoButton === 'function') renderUndoButton();
    if (typeof renderColorEditor === 'function') renderColorEditor();
    if (typeof renderTagEditor === 'function') renderTagEditor();
    const now = finderColorCount();
    const syncNote = (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) ? '서버에 올라가 다른 기기도 저절로 받습니다.' : '탭에도 반영하려면 [백업 내려받기] → 탭에서 [비공개 팩 불러오기]를 해 주세요.';
    showToast(`"원단만 시킬때" 줄 ${drop.length}개를 뺐습니다. (지금 원단 ${FABRIC_DB.length}개${before != null && now != null ? ` · ${before}색 → ${now}색` : ''})${keep.length ? ` 확인 필요 ${keep.length}개는 그대로 두었습니다.` : ''}\n${syncNote}`, 'success');
}

// ==============================================================
// 단가표 가져오기 (엑셀/CSV 행 → 공개 원단 + 비공개 원가)
// ==============================================================
// 301번: 원단 판매가 셈 (단가표 넣기와 서버 새 원단 판매가 매기기가 같이 씀)
function derivePriceForFabric(fab, pv, rules) {
    if (!pv) return 0;      // 원가 0은 curvePrice가 null → 예전처럼 derivePrice(가공비만으로)
    const cp = curvePrice(fab, pv);
    return cp !== null ? cp : Costing.derivePrice(pv.cost, pv.labor || 0, fab.calcType, rules);
}

// 301번: 받은 자리에서 판매가 매기기
function priceNewFabrics() {
    const rules = Costing.state && Costing.state.rules;
    const priced = [], zero = [];
    let changed = false;
    (FABRIC_DB || []).forEach(f => {
        if (!f || f.sampleOnly) return;
        if (f.priceSet || (f.price > 0)) return;
        const pv = Costing.costOf(f.id);
        if (pv && pv.cost > 0) {
            const p = derivePriceForFabric(f, pv, rules);
            if (p > 0) {
                f.price = p;
                f.priceSet = false;
                if (!f.extra && rules) {
                    f.extra = Costing.deriveExtra(pv.cost, pv.labor || 0, rules);
                }
                priced.push(f.name || f.id);
                changed = true;
                return;
            }
        }
        zero.push(f.name || f.id);
    });
    if (changed) saveFabricDb(false);
    return { priced, zero };
}

function buildFabricRecords(dataRows, rules) {
    let headerIdx = -1;
    for (let i = 0; i < Math.min(dataRows.length, 10); i++) {
        const rowStr = (dataRows[i] || []).join(' ');
        if (rowStr.includes('책자') || rowStr.includes('품명') || rowStr.includes('단가') || rowStr.includes('원가') || rowStr.includes('공급처')) {
            headerIdx = i;
            break;
        }
    }
    if (headerIdx === -1) return { fabrics: [], costs: {}, error: '머리글(책자명·품명·단가 등)을 찾지 못했습니다.' };

    const rawHeaders = dataRows[headerIdx];
    const fabrics = [];
    const costs = {};
    const usedIds = {};
    let priceDerived = 0, fabricOnlySkipped = 0;

    for (let i = headerIdx + 1; i < dataRows.length; i++) {
        const row = dataRows[i];
        if (!row || row.length === 0 || !row.some(c => String(c == null ? '' : c).trim() !== '')) continue;

        const rowMap = {};
        rawHeaders.forEach((h, colIdx) => {
            const normH = String(h || '').trim().replace(/[\s\/_()%]/g, '').toLowerCase();
            rowMap[normH] = (row[colIdx] !== undefined && row[colIdx] !== null) ? String(row[colIdx]).trim() : '';
        });
        const getCol = (aliases) => {
            for (const a of aliases) {
                const norm = a.replace(/[\s\/_()%]/g, '').toLowerCase();
                if (rowMap[norm] !== undefined && rowMap[norm] !== '') return rowMap[norm];
            }
            return '';
        };

        const supplier = getCol(['공급처', '거래처', '매입처', '공장']) || '일반';
        const book = getCol(['책자명', '책자', '샘플북', '브랜드']) || "기타";
        let rawCode = getCol(['품번코드', '품번', '코드', 'id']);
        const name = getCol(['품명', '원단명', '품목명', '제품명']) || `품목 ${i}`;
        const engName = getCol(['영문품명', '영어품명', '책자품명', '발주품명', '영문명', '영어명', 'engname']); // 영문 품명 병기 지원 (51번)
        // 283번: 폭 칸이 비면 메모에 적힌 실제 폭 → 입력표 '커튼 폭'의 소폭 · 대폭 → 소폭 기본 152
        const specRaw = getCol(['규격사이즈', '규격', '폭', 'cm', '폭cm']) || specFromNote(getCol(['비고', '메모'])) || specFromKind(getCol(['커튼폭', '원단폭'])) || "152";
        if (!rawCode || rawCode.trim() === '-' || rawCode.trim() === '') rawCode = '';

        // 안정적인 ID: 행 번호가 아니라 책자+품번(없으면 품명)으로 만들고, 겹치면 번호를 붙임
        let baseId;
        if (rawCode) {
            // rawCode가 이미 책자 접두어('콤비_', '트리플쉐이드_', '트리플_', '블라인드_' 등)로 시작하거나 이미 ID 형태이면 그대로 사용
            const knownPrefixes = ['콤비_', '트리플쉐이드_', '트리플_', '블라인드_', '롤_', '허니콤_'];
            const hasPrefix = knownPrefixes.some(p => rawCode.startsWith(p)) || rawCode.startsWith(book + '_');
            if (hasPrefix || rawCode.includes('_')) {
                baseId = rawCode;
            } else {
                baseId = `${book}_${rawCode}`;
            }
        } else {
            baseId = `${book}_${name}`;
        }
        baseId = baseId.replace(/[\s()\/'"`\\<>&]/g, '_');
        usedIds[baseId] = (usedIds[baseId] || 0) + 1;
        const uid = usedIds[baseId] === 1 ? baseId : `${baseId}_${usedIds[baseId]}`;

        const costRaw = getCol(['기본단가', '원단원가', '공급가', '공급원가', '원가', '사입가', '단가']);
        const laborRaw = getCol(['가공비', '봉제비', '수공비', '공임']);
        const priceRaw = getCol(['소비자판매단가', '소비자판매가', '소비자가', '판매단가', '판매가']);
        const unitRaw = getCol(['계산단위', '단위', '계산방식']);
        const imgUrlRaw = getCol(['이미지url', '이미지', '사진', 'image', 'imgurl', '이미지링크']);
        const noteRaw = getCol(['비고', '메모']);
        // 비고에 "원단만 시킬때" → 앱에 넣지 않음 (가격은 엑셀에서 확인, 58번). ID 번호는 위에서 이미 셌으니 다른 원단 ID는 그대로
        if (/원단만/.test(noteRaw)) { fabricOnlySkipped++; continue; }

        const catRaw = getCol(['상세구분', '구분', '카테고리']);
        const detected = detectCalcTypeAndUnit(costRaw, specRaw, name, unitRaw, noteRaw, book, catRaw);
        const parsedSpecCm = (detected.calcType === 'hebe') ? 0 : parseSpecToCm(specRaw, name);
        const cost = cleanNumber(costRaw);
        const labor = laborRaw !== "" ? cleanNumber(laborRaw) : 0;

        let price = cleanNumber(priceRaw);
        const priceSet = price > 0;      // 엑셀에 직접 적힌 판매 단가 = 사장님이 정한 예외 (109번)
        if (price <= 0) {
            // 109번: 판매가 곡선이 있으면 기준 창으로 곡선 판매가, 없으면 예전 공식 (301번: derivePriceForFabric 공유)
            price = derivePriceForFabric({ id: uid, name, calcType: detected.calcType, specCm: parsedSpecCm, categoryType: catRaw || null, blindKind: detectBlindKind(noteRaw) }, { supplier, cost, labor }, rules);
            priceDerived++;
        }

        const fabObj = {
            book, id: uid, name, engName: engName || null, calcType: detected.calcType, specCm: parsedSpecCm,
            unit: detected.unit, price, priceSet,
            categoryType: catRaw || null,
            tone: normalizeToneInput(getCol(['언더톤', '톤', '색조'])),
            mood: normalizeMoodInput(getCol(['대표무드', '무드', '스타일'])),
            density: normalizeDensityInput(getCol(['비침', '두께', '도톰함', '밀도'])),
            texture: normalizeTextureInput(getCol(['질감', '텍스처'])),
            material: normalizeMaterialInput(getCol(['소재'])),      // 선택: 소재 열 (94번)
            light: normalizeLightInput(getCol(['밝기'])),      // 색이 하나뿐인 원단용 (색이 여러 개면 색상 입력표의 밝기)
            imageUrl: imgUrlRaw || null,
            note: noteRaw || null,                  // 비고/규격 메모 (예: 280 (85/60mm))
            fabricOnly: false,                       // "원단만 시킬때" 줄은 위에서 건너뜀 (58번). 예전에 들어온 원단만 true가 남아 있음
            blindKind: detectBlindKind(noteRaw),     // 블라인드 종류 (콤비/롤/프린트). 커튼은 비어 있음
            extra: Costing.deriveExtra(cost, labor, rules)
        };
        fabObj.manual = { tone: !!fabObj.tone, mood: !!fabObj.mood, density: !!fabObj.density, texture: !!fabObj.texture };      // 엑셀에 직접 적힌 값인지 기록 (자동 추정 구분용)
        fabrics.push(autoTagFabricAttributes(fabObj));
        const pvRow = { supplier, cost, labor };
        // 241번: 공장 최소 면적(㎡) · 최저 높이(m, 0 = 없음) — 칸에 값이 있을 때만 (원가 줄이라 비공개 팩에만)
        const minHebeRaw = getCol(['공장최소', '공장최소면적', '최소헤베']), minHRaw = getCol(['공장최저높이m', '공장최저높이']);
        if (minHebeRaw !== '' && Number(minHebeRaw) > 0) pvRow.minHebe = Number(minHebeRaw);
        if (minHRaw !== '' && Number.isFinite(Number(minHRaw)) && Number(minHRaw) >= 0) pvRow.minHeight = Number(minHRaw);
        costs[uid] = pvRow;
    }
    return { fabrics, costs, priceDerived, fabricOnlySkipped };
}

// 새 단가표로 교체했을 때, 진행 중인 견적이 없어진 원단을 가리키면 알려 줌
// (알리지 않으면 조용히 다른 원단 가격으로 바뀌어 버립니다)
function warnIfQuoteFabricsMissing() {
    try {
        const ids = new Set(FABRIC_DB.map(f => f.id));
        const missing = rooms.some(r => r.curtains.some(c => !ids.has(c.fabricId)));
        if (missing) showToast("진행 중인 견적의 원단이 새 단가표에 없습니다. '새 상담'으로 다시 시작해 주세요.", "error");
    } catch (e) {}
}

// 가져오기 결과를 실제로 적용
async function applyImportedRows(dataRows, sourceName) {      // 254번
    if (!Costing.state.rules) {
        showToast("먼저 '비공개 팩'을 불러와 주세요. (원가 규칙이 필요합니다)", "error");
        return 0;
    }
    const res = buildFabricRecords(dataRows, Costing.state.rules);
    if (res.error || res.fabrics.length === 0) {
        showToast(`'${sourceName}' 가져오기 실패: ${res.error || '원단을 찾지 못했습니다.'}`, "error");
        return 0;
    }

    const curCount = FABRIC_DB ? FABRIC_DB.length : 0;
    const newCount = res.fabrics.length;
    const emptyPriceCount = res.fabrics.filter(f => !f.price || f.price === 0).length;
    const emptyMsg = emptyPriceCount > 0 ? `\n⚠️ 단가 빈 줄: ${emptyPriceCount}개 (0원으로 들어갑니다)` : '';

    let isMerged = false;
    if (curCount > 0) {
        const choice = await askConfirm(
            `[단가표 불러오기 방식 선택]\n\n` +
            `• 현재 등록된 원단: ${curCount}개\n` +
            `• 새 파일의 원단: ${newCount}개${emptyMsg}\n\n` +
            `[확인]: 기존 원단에 더하기 (같은 ID는 새 값으로 갱신, 기존 커튼 유지 - 권장)\n` +
            `[취소]: 통째로 바꾸기 (기존 원단을 모두 지우고 이 파일만 등록)`
        );
        if (choice) {
            saveUndoSnapshot('단가표 더하기');
            isMerged = true;
            const map = new Map(FABRIC_DB.map(f => [f.id, f]));
            res.fabrics.forEach(f => map.set(f.id, f));
            FABRIC_DB = Array.from(map.values());
            Costing.setPrivate({ rules: Costing.state.rules, costs: Object.assign({}, Costing.state.costs, res.costs) });
        } else {
            const missingCount = FABRIC_DB.filter(oldF => !res.fabrics.some(newF => newF.id === oldF.id)).length;
            const syncServerWarn = (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) ? '\n서버 원본도 이 내용으로 바뀝니다(빠지는 원단은 서버에서 \'옛것\'으로 남아 되살릴 수 있음).' : '';
            const confirmReplace = await askConfirm(
                `⚠️ 정말 통째로 바꾸시겠습니까?\n\n` +
                `기존 원단 ${missingCount}개가 목록에서 완전히 빠집니다.\n` +
                `(진행 중인 견적이 끊어질 수 있습니다)${syncServerWarn}\n\n` +
                `[확인]: 기존 원단을 모두 지우고 교체합니다.\n` +
                `[취소]: 작업을 취소합니다.`
            , { danger: true });      // 254번: 지우는 창 — '취소'가 진한 단추
            if (!confirmReplace) {
                showToast("단가표 교체를 취소했습니다.", "info");
                return 0;
            }
            saveUndoSnapshot('단가표 교체');
            FABRIC_DB = res.fabrics;
            Costing.setPrivate({ rules: Costing.state.rules, costs: res.costs });
        }
    } else {
        saveUndoSnapshot('단가표 등록');
        FABRIC_DB = res.fabrics;
        Costing.setPrivate({ rules: Costing.state.rules, costs: res.costs });
    }

    applyTagOverrides(FABRIC_DB);
    savePrivateStore();
    saveFabricDb(true);
    const mergeMsg = isMerged ? ` (기존 포함 전체 ${FABRIC_DB.length}개)` : '';
    const skipMsg = res.fabricOnlySkipped ? ` "원단만 시킬때" ${res.fabricOnlySkipped}줄은 건너뛰었습니다.` : '';
    showToast(`'${sourceName}'에서 ${res.fabrics.length}개 원단을 등록했습니다.${mergeMsg}${skipMsg}`, "success");
    warnIfQuoteFabricsMissing();
    if (typeof renderUndoButton === 'function') renderUndoButton();
    return res.fabrics.length;
}

// 502번(4층): 엑셀(XLSX) · CSV(PapaParse) 읽기 도구는 파일을 올릴 때만 지연 로딩(앱 첫 로딩 부담 제거)
const __redamExtScriptLoads = {};
function ensureExternalScript(url, isReady) {
    if (isReady()) return Promise.resolve();
    if (__redamExtScriptLoads[url]) return __redamExtScriptLoads[url];
    __redamExtScriptLoads[url] = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = url;
        s.async = true;
        s.onload = () => (isReady() ? resolve() : reject(new Error('도구 초기화 실패')));
        s.onerror = () => { delete __redamExtScriptLoads[url]; reject(new Error('네트워크 오류')); };
        document.head.appendChild(s);
    });
    return __redamExtScriptLoads[url];
}
function ensureXLSX() {
    return ensureExternalScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', () => typeof XLSX !== 'undefined');
}
function ensurePapa() {
    return ensureExternalScript('https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js', () => typeof Papa !== 'undefined');
}

async function handleFabricFileUpload(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        try { await ensureXLSX(); } catch (e) {
            showToast("엑셀 읽기 도구를 불러오지 못했습니다. 인터넷 연결을 확인하거나 CSV로 저장해 올려주세요.", "error");
            return;
        }
        const reader = new FileReader();
        reader.onload = async function (e) {      // 254번: 단가표 창을 기다림
            try {
                const wb = XLSX.read(e.target.result, { type: 'array' });
                const sheetName = wb.SheetNames.find(n => n.includes('통합')) || wb.SheetNames[0];
                const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '', raw: false });
                await applyImportedRows(rows, `${file.name} · ${sheetName}`);
            } catch (err) {
                showToast("엑셀 파일을 읽지 못했습니다: " + err.message, "error");
            }
        };
        reader.readAsArrayBuffer(file);
    } else {
        try { await ensurePapa(); } catch (e) {
            showToast("CSV 읽기 도구를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.", "error");
            return;
        }
        Papa.parse(file, {
            header: false,
            skipEmptyLines: 'greedy',
            complete: function (results) {
                if (results && results.data && results.data.length > 0) applyImportedRows(results.data, file.name);
                else showToast(`'${file.name}' 파일이 비어있거나 읽을 수 없습니다.`, "error");
            },
            error: function (err) { showToast(`CSV 파일 읽기 오류: ${err.message}`, "error"); }
        });
    }
}

// ==============================================================
// 비공개 팩 (원가 규칙 + 원단 원가 + 원단 목록) 불러오기 / 백업 내보내기
// ==============================================================
function applyPrivatePack(pack, opts = {}) {
    if (!pack || pack.type !== 'redam-private-pack' || !pack.rules) throw new Error('Re.dam 비공개 팩 형식이 아닙니다.');
    __redamNoHold = true;      // 223번: 색·원단이 다 바뀔 때까지 리담 번호를 매기지 않음
    Costing.setPrivate({ rules: pack.rules, costs: pack.costs || {} });
    savePrivateStore();
    if (pack.tags && typeof pack.tags === 'object') saveTagOverrides(pack.tags);
    if (pack.colors && typeof pack.colors === 'object') replaceColorsStore(pack.colors);
    if (pack.ticket && typeof applyTicketTextsFromPack === 'function') applyTicketTextsFromPack(pack.ticket);
    if (pack.prices && typeof pack.prices === 'object' && Object.keys(pack.prices).length) saveOptionPricesStore(pack.prices);      // 가공·부자재 단가와 원가 (29번)
    if (pack.multiples && typeof pack.multiples === 'object') { try { RedamStore.set('redam_multiples_v1', JSON.stringify(pack.multiples)); } catch (e) {} if (typeof initMultiplesInputs === 'function') initMultiplesInputs(); }      // 227번: 배수 기준 (옛 팩엔 없음 → 이 기기 값 그대로)
    if (typeof renderOptionPriceSettings === 'function') renderOptionPriceSettings();      // 원가 칸의 팩 값도 새로
    if (Array.isArray(pack.history) && typeof mergeHistoryFromPack === 'function') mergeHistoryFromPack(pack.history);      // 상담 기록은 덮어쓰지 않고 합침
    if (Array.isArray(pack.fabrics) && pack.fabrics.length > 0) {
        FABRIC_DB = pack.fabrics.map(f => autoTagFabricAttributes(f));
        applyTagOverrides(FABRIC_DB);
    }
    saveFabricDb(true);
    warnIfQuoteFabricsMissing();
    __redamNoHold = false;
    if (pack.redamNo) {
        if (opts.serverFirst) mergeRedamNoServerFirst(pack.redamNo);      // 301번: 서버 것 먼저
        else mergeRedamNoFromPack(pack.redamNo);                          // 223번: 이 기기 번호 먼저
    }
    archiveOldColors(pack.colorsArchive);                      //  옛 이름 색은 보관 칸으로
    assignRedamNumbers();                                       //  그다음 번호 없는 원단·색에만 새 번호
    fixRollsOnce224();                                          // 224번: 롤 숨김·롤 린넨 색 한 번 고치기
    return FABRIC_DB.length;
}

function handlePrivatePackUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function (e) {
        try {
            if (window.redamPackSync && redamPackSync.hasSynced && redamPackSync.hasSynced()) {
                const ok = await askConfirm(
                    `[비공개 팩 불러오기]\n\n` +
                    `파일 내용으로 이 기기의 원단·원가·설정을 바꿉니다.\n` +
                    `서버 원본도 이 내용으로 바뀝니다(빠지는 원단은 서버에서 '옛것'으로 남아 되살릴 수 있음).\n\n` +
                    `[확인]: 불러옵니다.\n[취소]: 취소합니다.`
                );
                if (!ok) return;
            }
            saveUndoSnapshot('비공개 팩 불러오기');
            const pack = JSON.parse(e.target.result);
            const n = applyPrivatePack(pack);
            const h = (Array.isArray(pack.history) && typeof loadHistory === 'function') ? ` · 상담 기록 ${loadHistory().length}건` : '';
            showToast(`비공개 팩을 불러왔습니다. (원단 ${n}개${h})`, "success");
            if (typeof renderUndoButton === 'function') renderUndoButton();
        } catch (err) {
            showToast("불러오기 실패: " + err.message, "error");
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// 301번: 서버 및 백업용 팩 객체 조각 모으기
function buildPrivatePackObject(opts = {}) {
    const forServer = !!(opts && opts.forServer);
    const pack = {
        type: 'redam-private-pack',
        version: 1,
        ...(forServer ? {} : { savedAt: new Date().toISOString() }),
        rules: Costing.state.rules,
        costs: Costing.state.costs,
        fabrics: FABRIC_DB,
        tags: loadTagOverrides(),
        colors: colorsStore(),
        ticket: (typeof ticketTextsForPack === 'function') ? ticketTextsForPack() : undefined,
        prices: storedOptionPrices(),
        multiples: (typeof loadMultiples === 'function') ? loadMultiples() : undefined,
        redamNo: redamNoStore(),
        colorsArchive: redamColorsArchive(),
        ...(forServer ? {} : { history: (typeof loadHistory === 'function') ? loadHistory() : undefined })
    };

    if (forServer) {
        try {
            const sb = JSON.parse(RedamStore.get('redam_sample_books_v1') || 'null');
            if (sb && Array.isArray(sb)) pack.sampleBooks = sb;
        } catch (e) {}
        // 값이 undefined/null인 맨 위 열쇠 제거 및 순수 JSON 변환
        return JSON.parse(JSON.stringify(pack));
    }

    return pack;
}

function exportPrivatePack() {
    if (!Costing.hasData()) { showToast("내보낼 원가 데이터가 없습니다.", "info"); return; }
    const pack = buildPrivatePackObject({ forServer: false });
    const blob = new Blob([JSON.stringify(pack)], { type: 'application/json' });
    const d = new Date();
    const stamp = localYmd(d).replace(/-/g, '');      // 20261031 (130-1번)
    const link = document.createElement('a');
    link.download = `redam_private_pack_${stamp}.json`;
    link.href = URL.createObjectURL(blob);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    showToast("비공개 팩(백업)을 내려받았습니다. 안전한 곳에만 보관하세요.");
}

function hasLegacyData() {
    try { return RedamStore.get(STORE_KEYS.legacy) !== null; } catch (e) { return false; }
}
function purgeLegacyData() {
    try { RedamStore.remove(STORE_KEYS.legacy); } catch (e) {}
}
