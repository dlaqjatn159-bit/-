(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['fabric-photos.js']='20261499';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// fabric-photos.js — 원단 사진 — 사진 주소 · 장면 사진 · 기기 사진 저장소 · 걸린 사진
//  정리 4단계(12-09): data.js에서 줄을 그대로 옮겨 옴(내용은 안 바뀜). 자료 · 상담 상태(FABRIC_DB · rooms …)는 data.js.
// ==============================================================
// ---- 원단 사진: photos/원단ID.jpg, 색상별은 photos/원단ID__번호.jpg (없으면 .webp, .png 순서로 찾고, 없으면 원단 대표 사진 → 색상 배경) ----
// 34번: 기기에 넣은 사진(직원 화면 › 사진 › 사진 불러오기, IndexedDB)이 있으면 그것을 먼저 씀 → 없으면 photos/ 주소 → 없으면 색 질감
//  colorOnly: 색 사진 주소만 (대표 사진은 빼고)
// 206번: 원단의 성격 한 줄 (사장님이 직원 화면 › 원단 분류에 적은 글). 없으면 ''
function fabricTraitOf(id) {
    const f = (typeof FABRIC_DB !== 'undefined' && Array.isArray(FABRIC_DB)) ? FABRIC_DB.find(x => x.id === id) : null;
    return (f && typeof f.trait === 'string') ? f.trait.trim() : '';
}
// 206번: 색이 여럿인 원단은 그 색 사진이 없을 때 대표 사진으로 넘어가지 않음(다른 색 사진이 이 색처럼 보여서) → 잰 색 칸. 색이 하나뿐(포아 등)이면 대표 사진이 곧 그 색
function photoMayUseGeneric(id, color) {
    return !normalizeColorName(color) || getFabricColors(id).length <= 1;
}
function fabricPhotoUrls(id, color, colorOnly) {
    const sf = sampleBlindFabric(id);
    if (sf) return sf.blindKind ? [scenePhotoUrl('blind', 'blind_' + sf.blindKind)] : [];      // 177번: 커튼 견본은 장면 사진이 없어 색 칸으로
    const col = normalizeColorName(color);
    const repo = repoPhotoUrls(id, col);
    const dev = DevicePhotos.urlOf(id, col);
    if (!col) return dev ? [dev].concat(repo) : repo;
    const colorUrls = (dev ? [dev] : []).concat(repo.slice(0, 3));
    if (colorOnly || !photoMayUseGeneric(id, col)) return colorUrls;      // 206번
    const devG = DevicePhotos.urlOf(id, '');
    return colorUrls.concat(devG ? [devG] : [], repo.slice(3));
}
// 저장소(photos/) 주소만: 사진 확인하기(있는지 HEAD로 확인)가 씀
function repoPhotoUrls(id, color) {
    const base = 'photos/' + encodeURIComponent(id);
    const generic = [base + '.jpg', base + '.webp', base + '.png'];
    const col = normalizeColorName(color);
    if (!col) return generic;
    const cb = base + '__' + encodeURIComponent(col);
    return [cb + '.jpg', cb + '.webp', cb + '.png'].concat(generic);
}

// 분위기·속지 느낌·창 구성·블라인드 종류 장면 사진 이름 (photos/mood/, photos/feel/, photos/comp/, photos/blind/의 기본값. 같은 이름으로 기기에 넣으면 그것이 먼저 — 34·38번)
const SCENE_PHOTOS = {
    mood: ['mood_01_cozy', 'mood_02_clean', 'mood_03_subtle', 'mood_04_natural', 'mood_05_warm', 'mood_06_bright'],
    feel: ['feel_smooth', 'feel_textured', 'feel_cozy', 'feel_linen'],      // 191번: 린넨 장면 · 218번: photos/feel/feel_linen.jpg가 들어와 임시 사진(feel_cozy)은 안 씀
    comp: ['comp_double', 'comp_sheer', 'comp_drape', 'comp_blind'],
    blind: ['blind_combi', 'blind_roll', 'blind_wood', 'blind_alu'],
    tex: ['tex_smooth', 'tex_texture', 'tex_fluffy']      // 겉지 결 접사 (115번): 원단 사진이라 저장소에 두지 않고 기기에만(53번). 없으면 상담란은 글자만
};
// 장면 사진 주소: 기기 사진 → 저장소 기본값
// 191번: 저장소에 아직 없는 장면 사진은 임시로 다른 사진을 씀 (린넨 장면 사진이 photos/feel/에 들어오면 이 칸에서 뺌)
const SCENE_TEMP = {};      // 218번: 린넨 사진이 들어와 비움 (저장소에 아직 없는 장면 사진이 생기면 여기에 '폴더/이름': '대신 쓸 이름')
function scenePhotoUrl(folder, name) {
    return DevicePhotos.sceneUrl(folder, name) || `photos/${folder}/${SCENE_TEMP[folder + '/' + name] || name}.jpg`;
}
// 기기에 넣은 원단 사진 (34번: 원단 사진은 공개 저장소에 두지 않고 기기에만. 분위기·속지 느낌 사진도 넣으면 먼저 씀)
//  - 이 브라우저 주소의 IndexedDB "redam_photos"에 파일 그대로 저장. 비공개 팩·상담 저장과는 따로라 팩을 불러와도 지워지지 않음
//  - 키 = 원단ID(대표 사진) 또는 원단ID__번호(색 사진). 같은 키면 덮어씀
//  - 앱을 켜면 한 번 읽어 주소(blob:)를 만들어 둠 → fabricPhotoUrls가 바로(동기로) 씀. 읽기가 끝나면 ready가 풀림
const DevicePhotos = (() => {
    const DB = 'redam_photos', STORE = 'photos';
    const urls = {}, info = {};       // 키 → blob: 주소 / { name, size, date }
    let dbp = null;
    function open() {
        if (dbp) return dbp;
        dbp = new Promise((res, rej) => {
            if (typeof indexedDB === 'undefined') return rej(new Error('이 브라우저는 기기 저장소를 쓸 수 없어요'));
            const rq = indexedDB.open(DB, 1);
            rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains(STORE)) rq.result.createObjectStore(STORE); };
            rq.onsuccess = () => res(rq.result);
            rq.onerror = () => rej(rq.error);
        });
        dbp.catch(() => { dbp = null; });
        return dbp;
    }
    function tx(mode, fn) {
        return open().then(db => new Promise((res, rej) => {
            const t = db.transaction(STORE, mode), st = t.objectStore(STORE);
            let out;
            Promise.resolve(fn(st, v => { out = v; })).catch(rej);
            t.oncomplete = () => res(out);
            t.onerror = () => rej(t.error);
            t.onabort = () => rej(t.error || new Error('저장이 취소되었어요(기기 공간이 부족할 수 있어요)'));
        }));
    }
    function keyOf(id, color) { const c = normalizeColorName(color); return c ? id + '__' + c : id; }
    function setUrl(key, rec) {
        if (urls[key]) URL.revokeObjectURL(urls[key]);
        urls[key] = URL.createObjectURL(rec.blob);
        info[key] = { name: rec.name || key, size: rec.size || rec.blob.size || 0, date: rec.date || '' };
    }
    function dropUrl(key) { if (urls[key]) URL.revokeObjectURL(urls[key]); delete urls[key]; delete info[key]; }
    const ready = tx('readonly', (st, done) => {
        const rq = st.openCursor();
        rq.onsuccess = () => {
            const cur = rq.result;
            if (!cur) return done();
            if (cur.value && cur.value.blob) setUrl(cur.key, cur.value);
            cur.continue();
        };
    }).catch(() => {});
    // 파일 이름 → { id, color } (원단ID__번호.jpg / 원단ID.jpg, 포아는 포아_POA번호.jpg) 또는 { scene } (mood_01_cozy.jpg 등). 규칙에 안 맞거나 없는 원단이면 { why }
    function parseName(fileName) {
        const raw = String(fileName || '').normalize('NFC').trim();
        const m = /^(.+?)\.(jpe?g|png|webp)$/i.exec(raw);
        if (!m) return { why: 'jpg·png·webp 사진이 아님' };
        const stem = m[1].trim();
        // 분위기·속지 느낌·창 구성·블라인드 종류 장면 사진(34·38번): 이름이 정해진 사진들. 키는 "mood/mood_01_cozy"처럼 폴더/이름
        const folder = Object.keys(SCENE_PHOTOS).find(k => SCENE_PHOTOS[k].includes(stem.toLowerCase()));
        if (folder) return { scene: folder + '/' + stem.toLowerCase() };
        if (/^(mood|feel|comp|blind|tex)_/i.test(stem)) return { why: '장면 사진 이름이 아님(mood_01_cozy~mood_06_bright, feel_*, comp_*, blind_*, tex_smooth·tex_texture·tex_fluffy)' };
        // 217번: 블라인드 걸린 사진 — 원단ID__걸린__색번호_열림.jpg / _닫힘.jpg (한 장뿐이면 원단ID__걸린__색번호.jpg). 키는 "hung/원단ID__걸린__색번호_닫힘"
        //   색번호는 그 원단 색 목록에 없어도 받음(팥색·번호모름 — 번호를 모르는 사진). 끝이 _열림·_닫힘이 아닌데 _가 남으면(C11_가까이 등) 안 받음
        const hm = /^(.+?)__걸린__(.+)$/.exec(stem);
        if (hm) {
            const hf = FABRIC_DB.find(f => String(f.id).normalize('NFC') === hm[1].trim());
            if (!hf) return { why: '없는 원단 이름' };
            const sm = /^(.+?)(?:_(열림|닫힘))?$/.exec(hm[2].trim());
            if (!sm || sm[1].includes('_')) return { why: '걸린 사진 이름이 아님(원단ID__걸린__색번호_열림·_닫힘, 한 장이면 원단ID__걸린__색번호)' };
            return { scene: 'hung/' + hf.id + '__걸린__' + sm[1] + (sm[2] ? '_' + sm[2] : '') };
        }
        const at = stem.lastIndexOf('__');
        const id = (at > 0 ? stem.slice(0, at) : stem).trim();
        const color = at > 0 ? normalizeColorName(stem.slice(at + 2)) : '';
        const fab = FABRIC_DB.find(f => String(f.id).normalize('NFC') === id);
        if (!fab) return { why: '없는 원단 이름' };
        if (color && !getFabricColors(fab.id).some(c => c.name === color)) return { why: `${color}번 색이 원단 색상 목록에 없음` };
        return { id: fab.id, color };
    }
    // 여러 장을 한 장씩 차례로 저장 (탭이 멈추지 않게). onProgress(지금까지, 전체)
    async function importFiles(files, onProgress) {
        await ready;
        const list = Array.from(files || []), ok = [], bad = [];
        for (let i = 0; i < list.length; i++) {
            const f = list[i], p = parseName(f.name);
            if (p.why) { bad.push({ name: f.name, why: p.why }); }
            else {
                const key = p.scene || keyOf(p.id, p.color);
                const rec = { blob: f, name: f.name, size: f.size, date: new Date().toISOString().slice(0, 10) };
                try { await tx('readwrite', st => { st.put(rec, key); }); setUrl(key, rec); ok.push(key); }
                catch (e) { bad.push({ name: f.name, why: (e && e.message) || '저장 실패' }); }
            }
            if (onProgress) onProgress(i + 1, list.length);
            await new Promise(r => setTimeout(r, 0));
        }
        // 브라우저가 공간이 모자랄 때 지우지 않게 부탁 (안 되어도 그대로 씀)
        try { if (ok.length && navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
        return { ok, bad };
    }
    async function remove(key) { await tx('readwrite', st => { st.delete(key); }); dropUrl(key); }
    async function clearAll() { await tx('readwrite', st => { st.clear(); }); Object.keys(urls).forEach(dropUrl); }
    return {
        ready, parseName, importFiles, remove, clearAll, keyOf,
        urlOf: (id, color) => urls[keyOf(id, color)] || '',
        sceneUrl: (folder, name) => urls[folder + '/' + name] || '',      // 분위기(mood)·속지 느낌(feel) 사진: 기기에 넣은 것이 있으면 그 주소
        keys: () => Object.keys(urls),
        info: key => info[key] || null,
        totalSize: () => Object.values(info).reduce((a, x) => a + (x.size || 0), 0)
    };
})();

// 217번: 블라인드 걸린 사진(삼보텍스 카탈로그, 기기에만) — 원단 고르기 카드 안 작은 판. 고른 색에 맞는 사진 한 벌 { tag, closed, open, one } 또는 null
//   번호를 아는 사진(그 원단 색 목록에 있는 번호) 중 잰 색값(밝기·붉은기·노란기) 거리가 가장 가까운 것. 고른 색을 안 쟀으면 번호순 첫째.
//   번호를 아는 사진이 없으면, 번호를 모르는 사진(팥색·번호모름 등)이 그 원단에 한 벌뿐일 때만 그것.
function hungPhotoSet(fabricId, colorName) {
    if (typeof DevicePhotos === 'undefined' || !fabricId) return null;
    const pre = 'hung/' + fabricId + '__걸린__', sets = {};
    DevicePhotos.keys().forEach(k => {
        if (k.indexOf(pre) !== 0) return;
        const m = /^(.+?)(?:_(열림|닫힘))?$/.exec(k.slice(pre.length));
        if (!m) return;
        const s = sets[m[1]] = sets[m[1]] || { tag: m[1], closed: '', open: '', one: '' };
        s[m[2] === '열림' ? 'open' : (m[2] === '닫힘' ? 'closed' : 'one')] = DevicePhotos.sceneUrl('hung', k.slice(5));
    });
    const all = Object.values(sets);
    if (!all.length) return null;
    const known = all.filter(s => fabricColorOf(fabricId, s.tag)).sort((x, y) => x.tag.localeCompare(y.tag, 'ko', { numeric: true }));
    if (!known.length) return all.length === 1 ? all[0] : null;
    const p = fabricColorOf(fabricId, colorName);
    if (!colorHasLab(p)) return known[0];
    const d = s => { const c = fabricColorOf(fabricId, s.tag); return colorHasLab(c) ? Math.hypot(c.light - p.light, c.a - p.a, c.b - p.b) : Infinity; };
    return known.slice().sort((x, y) => d(x) - d(y))[0];
}

// 사진 파일을 못 찾으면 다음 확장자를 시도하고, 모두 없으면 사진 칸을 없앰
function photoFallback(el) {
    const i = parseInt(el.getAttribute('data-i') || '0', 10) + 1;
    const urls = fabricPhotoUrls(el.getAttribute('data-id'), el.getAttribute('data-color') || '');
    if (i < urls.length) { el.setAttribute('data-i', i); el.src = urls[i]; } else { el.style.visibility = 'hidden'; }
}
