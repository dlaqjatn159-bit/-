/* ==========================================================================
   Re.dam 오프라인 지원 (Service Worker)
   - 앱 파일: 인터넷이 되면 항상 최신 파일을 받고, 안 되면(또는 4초 넘게 느리면) 저장해 둔 파일로 실행
   - 외부 도구(Tailwind·아이콘·글꼴 등): 처음 한 번 받아 저장해 두고 이후엔 저장본 사용
   ========================================================================== */
// 앱 버전: 바꾸면 탭이 새 서비스 워커를 받아 앱 파일을 다시 받아 둠 (CACHE 이름은 그대로 — 바꾸면 미리 받아 둔 사진까지 지워짐)
const BUILD = '20261441';
const CACHE = 'redam-app-v1';
const SCOPE = self.registration.scope;

self.addEventListener('install', event => {
    event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
        await self.clients.claim();
    })());
});

// index.html 안에 적힌 모든 파일(내 파일 + 외부 도구)을 미리 받아 둠. 일부가 실패해도 설치는 계속됨.
async function precache() {
    const cache = await caches.open(CACHE);
    const indexUrl = new URL('./index.html', SCOPE).href;
    let html = '';
    try {
        const res = await fetch(new Request(indexUrl, { cache: 'reload' }));
        html = await res.clone().text();
        await cache.put(indexUrl, res);
    } catch (e) { /* 오프라인 상태에서 설치된 경우 */ }

    const urls = new Set();
    (html.match(/(?:src|href)="[^"#]+"/g) || []).forEach(m => {
        const u = m.slice(m.indexOf('"') + 1, -1);
        if (/^(data:|mailto:|tel:|javascript:)/.test(u)) return;
        try {
            const abs = new URL(u, SCOPE);
            if (abs.pathname === '/' && abs.origin !== self.location.origin) return;   // preconnect 같은 주소만 있는 항목 제외
            urls.add(abs.href);
        } catch (e) {}
    });
    urls.delete(indexUrl);

    // index.html에 적혀 있지 않지만 꼭 미리 받아 둘 사진: 속지 느낌 장면 (10-15, 218번: 린넨 더함). 분위기 카드 6장은 화면을 빼며 같이 뺌 (124번)
    ['feel_smooth', 'feel_textured', 'feel_cozy', 'feel_linen']
        .forEach(n => urls.add(new URL('photos/feel/' + n + '.jpg', SCOPE).href));
    // 창 구성 4장 · 블라인드 종류 4장도 같이 (38번)
    ['comp_double', 'comp_sheer', 'comp_drape', 'comp_blind']
        .forEach(n => urls.add(new URL('photos/comp/' + n + '.jpg', SCOPE).href));
    ['blind_combi', 'blind_roll', 'blind_wood', 'blind_alu']
        .forEach(n => urls.add(new URL('photos/blind/' + n + '.jpg', SCOPE).href));
    urls.add(new URL('photos/scene/window_apt.jpg', SCOPE).href);      // 189번: 속지 빛 한 장의 창밖 사진 · 256번: 새 사진
    ['window_apt_mid', 'window_apt_mid_n', 'window_alley', 'window_alley_n', 'window_city_mid', 'window_city_mid_n', 'window_hangang', 'window_hangang_n', 'window_bukhansan', 'window_bukhansan_n']
        .forEach(n => urls.add(new URL('photos/scene/' + n + '.jpg', SCOPE).href));      // 386번(결정 #633): 입체 방 대표 중층 5종 낮 · 밤 10장만 미리 받기(나머지 50장은 온디맨드)
    urls.add(new URL('photos/texture/floor_std_oak.png', SCOPE).href);      // 368번: 입체 방 바닥 무늬(마루 · 장판)
    urls.add(new URL('photos/texture/drape_bake_v4.png', SCOPE).href);      // 368번: 입체 방 구운 겉커튼 표 · 371번: v4(실제 나비주름 · 속지 · 형상기억 표)
    ['fabric', 'leather', 'wood', 'ceramic', 'metal'].forEach(k => {      // 409번: 입체 방 3D 가구 공용 PBR 재질 5종(노멀·거칠기)
        urls.add(new URL('photos/texture/furn_' + k + '_n.webp', SCOPE).href);
        urls.add(new URL('photos/texture/furn_' + k + '_r.webp', SCOPE).href);
    });
    urls.add('https://cdnjs.cloudflare.com/ajax/libs/three.js/0.187.0/three.module.min.js');      // 258번: 입체 방 그림 엔진(열 때 불러옴) · 367번: r187 모듈
    urls.add('https://cdnjs.cloudflare.com/ajax/libs/three.js/0.187.0/three.core.min.js');        // 367번: 위 모듈이 함께 부르는 것(index.html importmap이 min으로 바꿔 부름)

    // 직원 화면 "시험" 칸 파일(열 때 불러옴, 89번)도 미리 받아 둠
    urls.add(new URL('fake-guest.js?v=' + BUILD, SCOPE).href);
    urls.add(new URL('color-guide.js?v=' + BUILD, SCOPE).href);   // 색 기법 (95번)

    await Promise.allSettled([...urls].map(async href => {
        const local = href.startsWith(self.location.origin);
        const res = await fetch(new Request(href, local ? { cache: 'reload' } : { mode: /\/three\.js\/[^/]+\/three\./.test(href) ? 'cors' : 'no-cors' }      /* 367번: 모듈은 no-cors 저장본으로 못 염 */));
        if (res.ok || res.type === 'opaque') await cache.put(href, res);
    }));
}

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
    if (req.headers.has('authorization') || url.hostname === 'srv.redam.kr') return;      // 237번: 리담 서버(빈 시간·팩)는 늘 네트워크로 — 저장본이 굳지 않게
    event.respondWith(url.origin === self.location.origin ? (isPhoto(url) ? photoFirst(event, req) : networkFirst(req)) : cacheFirst(req));      // 275번: 사진은 저장본 먼저
});

// 275번: 사진(photos/ 아래 jpg · png · webp)은 저장본이 있으면 바로 보여 주고, 뒤에서 한 번 새로 받아 저장본만 바꿔 둠(같은 이름으로 사진을 바꾸면 다음에 볼 때부터 새 사진)
//   전엔 미리 받아 둔 사진도 볼 때마다 네트워크를 먼저 기다림(최대 4초) — 비침 고르기 창밖 사진(895 KB)이 늦게 뜨던 까닭(AI 할 일 #86)
const photoFresh = new Set();      // 이번에 뒤에서 새로 받은 사진(같은 사진을 거듭 받지 않게)
const SCENE_KEEP = new Set([
    'window_apt.jpg', 'window_apt_mid.jpg', 'window_apt_mid_n.jpg',
    'window_alley.jpg', 'window_alley_n.jpg', 'window_city_mid.jpg', 'window_city_mid_n.jpg',
    'window_hangang.jpg', 'window_hangang_n.jpg', 'window_bukhansan.jpg', 'window_bukhansan_n.jpg'
]);
const SCENE_OD_MAX = 24;      // 386번: 온디맨드 창밖 캐시 상한(미리 받기 11장 외 최대 24장 유지)
const sceneTouch = new Map();
let trimQ = Promise.resolve();
function sceneName(u) { const m = String(u || '').match(/\/photos\/scene\/([^/?#]+)/); return m ? m[1] : ''; }
async function trimSceneCache(cache) {
    const reqs = await cache.keys();
    const extra = [];
    for (const r of reqs) {
        const nm = sceneName(r.url);
        if (nm && !SCENE_KEEP.has(nm)) extra.push({ req: r, ts: sceneTouch.get(r.url) || 0 });
    }
    if (extra.length <= SCENE_OD_MAX) return;
    extra.sort((a, b) => a.ts - b.ts);
    for (let i = 0; i < extra.length - SCENE_OD_MAX; i++) {
        await cache.delete(extra[i].req);
        sceneTouch.delete(extra[i].req.url);
    }
}
function isPhoto(url) { return url.pathname.indexOf('/photos/') >= 0 && /\.(jpe?g|png|webp)$/i.test(url.pathname); }
async function photoFirst(event, req) {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const sn = sceneName(req.url);
    if (hit && sn) sceneTouch.set(req.url, Date.now());
    const get = () => fetch(req).then(res => {
        if (res && res.ok) {
            const p = cache.put(req, res.clone()).then(() => {
                if (sn && !SCENE_KEEP.has(sn)) {
                    sceneTouch.set(req.url, Date.now());
                    trimQ = trimQ.then(() => trimSceneCache(cache), () => trimSceneCache(cache)).catch(() => {});
                    return trimQ;
                }
            }).catch(() => {});
            event.waitUntil(p);
        }
        return res;
    });
    if (!hit) return get().catch(() => Response.error());
    if (!photoFresh.has(req.url)) { photoFresh.add(req.url); event.waitUntil(get().catch(() => {})); }
    return hit;
}

async function networkFirst(req) {
    const cache = await caches.open(CACHE);
    const fallback = async () => {
        const hit = await cache.match(req);
        if (hit) return hit;
        if (req.mode === 'navigate') {
            return (await cache.match(req, { ignoreSearch: true }))
                || (await cache.match(new URL('./index.html', SCOPE).href))
                || (await cache.match(SCOPE));
        }
        return undefined;
    };
    try {
        const res = await Promise.race([
            fetch(req),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))
        ]);
        if (res && res.ok) { cache.put(req, res.clone()).catch(() => {}); return res; }
        if (res && (res.status === 429 || res.status >= 500)) {      // 358번: 깃허브가 막거나(요청 한도 429) 고장(5xx)이면 받아 둔 파일로 — 막힘 쪽을 앱 대신 보여 주지 않음
            const kept = await fallback();
            if (kept) return kept;
        }
        return res;
    } catch (err) {
        const hit = await fallback();
        if (hit) return hit;
        return fetch(req);      // 저장본이 없으면 끝까지 네트워크를 기다림
    }
}

async function cacheFirst(req) {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    try {
        const res = await fetch(req);
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
        return res;
    } catch (e) {
        return Response.error();
    }
}
