(function(g){(g.REDAM_FILES=g.REDAM_FILES||{})['color-guide.js']='20261431';})(typeof window!=='undefined'?window:globalThis); // 파일 버전 표시 (파일이 서로 맞는지 확인용)
// ==============================================================
// 색 기법 교과서 (95번): 직원 화면 › 색 기법. 열 때만 불러옴. 손님 화면에는 없음
//  기법 하나 = 카드 한 장: 방 그림 + Lab 색상환·밝기 막대 → 이름 · 앱 반영 → 효과 → 쓰는 법·조심 → 손님에게 하는 말
//  문구·예시 색·그림 코드는 시안(Claude outputs/시안/색_기법_교과서_시안.html) 그대로. 앱 반영 표시는 기법이 앱에 들어갈 때마다 고침
//  네모(이 집 색)는 예시 #D3BC9E로 고정: 카드의 커튼 예시 색이 이 베이지 집을 기준으로 골라져 있음
// ==============================================================
(function () {
const W='#EEE9E0',F='#B98A5E';
const G={fit:'넓어 보이게',point:'포인트 4축',curtain:'상담·공간 활용'};
const T=[
{g:'fit',n:'벽과 맞추기',c:'#E6E0D4',app:['on','넓어 보이게 · 밝게'],eff:'커튼이 벽과 자연스럽게 이어져 공간이 넓고 고요해 보입니다.',use:'좁은 공간, 창이 벽 대부분인 공간. 벽 색과 거의 같은 밝은 원단.',warn:'흰 벽에서는 커튼 존재감이 작아 밋밋할 수 있어 질감으로 보완합니다.',say:'벽과 비슷한 밝은 색이라, 닫아 두어도 창 쪽이 트여 보입니다.'},
{g:'fit',n:'벽·바닥 이어주기',c:'#D8C5AC',app:['on','넓어 보이게 · 사이'],eff:'벽과 바닥 사이를 끊김 없이 자연스럽게 이어 줍니다.',use:'벽과 바닥의 색 차이가 있는 집. 벽 쪽에 조금 더 가까운 중간 톤.',warn:'중간 색은 조명에 따라 탁해 보일 수 있어 실물 샘플로 확인합니다.',say:'벽과 바닥 사이의 색이라 두 면을 자연스럽게 이어 줍니다.'},
{g:'fit',n:'바닥과 맞추기',c:'#D9BC98',app:['on','넓어 보이게 · 진하게'],eff:'바닥과 같은 계열에서 밝기만 달리해 따뜻한 일체감을 줍니다.',use:'나무 바닥이 예쁜 집. 바닥 색보다 한두 단계 밝게 맞춥니다.',warn:'바닥이 아주 짙으면 공간이 어두워질 수 있어 밝기를 한 칸 올립니다.',say:'바닥과 가까운 한 톤 짙은 색이라, 창가가 아늑해 보입니다.'},
{g:'fit',n:'가구와 색 이어 주기',c:'#A9A882',sofa:'#7D7E5A',app:['on','포인트 연결 자동 안내'],eff:'공간에 있는 가구 색을 커튼이 한 번 더 이어 주어 정돈돼 보입니다.',use:'소파·수납장처럼 오래 두는 가구 색과 비슷한 계열을 옅게 연결합니다.',warn:'가구를 곧 바꿀 계획이 있는지 먼저 여쭙고 기준으로 삼습니다.',say:'함께 놓인 가구와 비슷한 색 기운이라, 커튼만 따로 보이지 않고 어우러집니다.'},
{g:'point',n:'1. 깊이 있는 짙은 색',c:'#3E352F',app:['on','앱 포인트 1순위'],eff:'밝은 벽 옆에 짙은 중성색으로 중심을 잡아 실패가 가장 적은 포인트입니다.',use:'흰 벽+나무 바닥 거실·안방. 모카·다크 브라운·차콜·딥 데님(벽보다 25 이상 짙음).',warn:'거실 큰 창에 단독으로 달면 답답할 수 있어 밝은 속커튼과 이중 구성을 권합니다.',say:'밝은 벽 옆에 짙은 색으로 중심을 잡아, 공간이 차분하고 깊이 있어 보입니다.'},
{g:'point',n:'2. 차분한 색감',c:'#7F9799',app:['on','앱 포인트 2순위'],eff:'회색기가 살짝 섞인 저채도 유채색이라, 큰 창에 걸어도 튀지 않고 오래 편합니다.',use:'거실·안방에 은은한 색감을 원할 때. 유칼립투스·더스티 블루·민트 그레이·인디 핑크.',warn:'저녁 3000K 노란 조명 아래에선 푸른 기운이 잿빛으로 변할 수 있어 실물로 확인합니다.',say:'회색기가 살짝 섞인 차분한 색감이라, 큰 창에 걸어도 튀지 않고 오래 편하게 보입니다.'},
{g:'point',n:'3. 분위기를 바꾸는 색',c:'#6E8798',app:['on','앱 포인트 3순위'],eff:'집 바탕과 다른 온도의 색감으로 커튼 하나로 공간 분위기를 바꿉니다.',use:'따뜻한 흰 벽+오크 집엔 시원한 블루·민트, 차가운 쿨그레이·북향 집엔 따뜻한 카멜·로즈.',warn:'순수 무채색 집(남향)에는 억지 대비를 주지 않기 위해 앱에서 자동으로 숨깁니다.',say:'바탕과 다른 온도의 색감이라, 커튼 하나로 공간 분위기가 산뜻하게 달라집니다.'},
{g:'point',n:'4. 또렷한 취향 색',c:'#B9775B',app:['on','앱 포인트 4순위'],eff:'벽·바닥과 뚜렷하게 구분되어 공간에 들어서면 창가에 먼저 시선이 갑니다.',use:'안방·서재·아이방처럼 취향이 분명한 공간. 테라코타·와인·머스타드·깊은 네이비.',warn:'거실 큰 창은 밝은 속커튼과 함께 두고, 쿠션·러그 한두 곳과 색을 이어 주면 좋습니다.',say:'벽·바닥과 뚜렷하게 구분되는 색이라, 창가에 먼저 시선이 갑니다.'},
{g:'curtain',n:'상담 첫 질문 가이드',c:'#E6E0D4',trim:'#5E7485',app:['on','394번 현장 가이드'],eff:'포인트 상담 전 딱 두 가지를 먼저 여쭤 실패를 줄입니다.',use:'① "집에서 바꾸지 않을 큰 가구(소파·식탁)가 무슨 색인가요?" ② "낮에는 밝게 열고 밤에만 색이 보이는 이중 커튼이 좋으신가요?"',warn:'큰 창 커튼은 낮에 열면 양쪽 10~15%지만 밤에 닫으면 벽 한 면(25~35%)이 됩니다.',say:'닫아 두었을 때 기준으로 오래 편한 색을 함께 골라 드리겠습니다.'},
{g:'curtain',n:'속커튼·겉커튼 이중 배색',c:'#4E6455',sheer:'#F4F1EA',app:['on','거실 이중 커튼 자동 권장'],eff:'한 세트 안에서 바탕과 포인트를 나눠, 큰 창에서도 실패 없이 색을 씁니다.',use:'낮에는 밝은 속커튼으로 넓게 쓰고, 밤에만 짙거나 또렷한 겉커튼을 닫습니다.',warn:'겉커튼을 늘 묶어 두는 집이면 양옆 테두리 프레임으로만 색이 보입니다.',say:'낮에는 밝은 속커튼으로 넓게 쓰고, 밤에만 겉커튼으로 공간 분위기를 바꿀 수 있습니다.'},
{g:'curtain',n:'창 방향 빛 보정',c:'#EBD4B4',glow:'#FFE2B8',app:['on','북향 보정 자동 반영'],eff:'해가 드는 방향에 따라 커튼 색이 다르게 보이므로 방향에 맞춰 보정합니다.',use:'북향은 푸른 빛이 돌아 따뜻한 색감을 우선하고, 서향은 오후 노란 빛을 고려합니다.',warn:'저녁 전구색 조명과 낮 햇빛의 차이가 크므로 집 조명 아래에서 실물을 함께 봅니다.',say:'북향이라 빛이 차가운 창이어서, 따뜻한 색 기운이 도는 원단으로 맞췄습니다.'},
{g:'curtain',n:'질감 포인트',c:'#E3DACB',linen:true,app:['on','속커튼·겉커튼 질감 선택'],eff:'색은 차분하게 두고 짜임과 질감으로 공간에 깊이를 만듭니다.',use:'색을 바꾸기 망설여지는 거실. 린넨·짜임이 보이는 린넨룩·도톰한 원단.',warn:'사진만으로는 짜임이 잘 안 보여 실물 샘플을 빛에 대어 확인합니다.',say:'색은 공간에 자연스럽게 맞추고, 짜임과 질감으로 창가에 깊이를 더했습니다.'}
];
function room(t){
  if(t.rooms) return `<svg viewBox="0 0 240 120">${t.rooms.map((c,i)=>{const x=i*80;return `<rect x="${x}" width="80" height="96" fill="${W}"/><rect x="${x}" y="96" width="80" height="24" fill="${F}"/><rect x="${x+22}" y="20" width="36" height="60" fill="#cfe0ea"/><rect x="${x+14}" y="14" width="16" height="82" fill="${c}"/><rect x="${x+50}" y="14" width="16" height="82" fill="${c}"/>`}).join('')}<line x1="80" y1="0" x2="80" y2="120" stroke="#fff" stroke-width="2"/><line x1="160" y1="0" x2="160" y2="120" stroke="#fff" stroke-width="2"/></svg>`;
  let s=`<svg viewBox="0 0 240 120"><defs><pattern id="cgln${t.i}" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="${t.c}"/><path d="M0 1h4M2 0v4" stroke="#00000014" stroke-width="1"/></pattern></defs>`;
  s+=`<rect width="240" height="96" fill="${W}"/><rect y="96" width="240" height="24" fill="${F}"/>`;
  s+=`<rect x="80" y="18" width="80" height="62" fill="${t.glow?'#c9d8e6':'#cfe0ea'}"/>`;
  if(t.sheer) s+=`<rect x="78" y="12" width="84" height="84" fill="${t.sheer}" opacity=".85"/>`;
  const panel=x=>{let fill=t.linen?`url(#cgln${t.i})`:t.c,p=`<rect x="${x}" y="12" width="30" height="84" fill="${fill}"/>`;
    if(t.stripe) t.stripe.forEach((c,i)=>p+=`<rect x="${x+3+i*7}" y="12" width="3" height="84" fill="${c}"/>`);
    if(t.trim) p+=`<rect x="${x===62?x+24:x}" y="12" width="6" height="84" fill="${t.trim}"/>`;
    return p};
  s+=panel(62)+panel(148);
  if(t.glow) s+=`<rect width="240" height="120" fill="${t.glow}" opacity=".28"/>`;
  if(t.sofa) s+=`<rect x="170" y="78" width="56" height="22" rx="4" fill="${t.sofa}"/><rect x="170" y="70" width="56" height="12" rx="4" fill="${t.sofa}" opacity=".85"/>`;
  if(t.dot) s+=`<circle cx="30" cy="88" r="9" fill="${t.dot}"/>`;
  return s+'</svg>';
}
// 색상환 (95번, 10-26 Lab으로): 앱이 벽·바닥·원단을 재는 잣대(Lab)와 같게. 오른쪽 = 붉은 기운(a+), 위 = 노란 기운(b+)
//  고리 각도 = 색 계열(Lab 색상각), 가운데로 갈수록 흐린 색(채도 C). 네모 = 이 집(벽·바닥 사이 색), 동그라미 = 커튼·포인트. 오른쪽 막대 = 밝기 L
const HOUSE='#D3BC9E';
function lab(hex){const n=parseInt(hex.slice(1),16),f=v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4)},r=f(n>>16&255),g=f(n>>8&255),b=f(n&255);
  const X=(0.4124*r+0.3576*g+0.1805*b)/0.95047,Y=0.2126*r+0.7152*g+0.0722*b,Z=(0.0193*r+0.1192*g+0.9505*b)/1.08883,q=t=>t>0.008856?Math.cbrt(t):7.787*t+16/116;
  return{L:116*q(Y)-16,a:500*(q(X)-q(Y)),b:200*(q(Y)-q(Z))}}
function labHex(L,a,b){const fy=(L+16)/116,fx=fy+a/500,fz=fy-b/200,i=t=>t**3>0.008856?t**3:(t-16/116)/7.787,X=i(fx)*0.95047,Y=i(fy),Z=i(fz)*1.08883;
  const g=v=>{v=v<=0.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-0.055;return Math.round(Math.max(0,Math.min(1,v))*255)};
  return`rgb(${g(3.2406*X-1.5372*Y-0.4986*Z)},${g(-0.9689*X+1.8758*Y+0.0415*Z)},${g(0.0557*X-0.2040*Y+1.0570*Z)})`}
function marks(t){const m=[];if(!t.rooms&&!t.trim&&!t.stripe)m.push(t.c);if(t.rooms)m.push(...t.rooms);if(t.trim)m.push(t.trim);if(t.stripe)m.push(...t.stripe);if(t.sofa)m.push(t.sofa);if(t.dot)m.push(t.dot);return m}
function wheel(t){const cx=50,cy=60,R=40;let s='<svg viewBox="0 0 118 120">';
  for(let i=0;i<72;i++){const h0=i*5*Math.PI/180,h1=(i+1)*5*Math.PI/180,r0=R-7,hm=(i*5+2.5)*Math.PI/180,P=(r,h)=>`${cx+r*Math.cos(h)} ${cy-r*Math.sin(h)}`;
    s+=`<path d="M${P(R,h0)}A${R} ${R} 0 0 0 ${P(R,h1)}L${P(r0,h1)}A${r0} ${r0} 0 0 1 ${P(r0,h0)}Z" fill="${labHex(68,40*Math.cos(hm),40*Math.sin(hm))}"/>`}
  s+=`<circle cx="${cx}" cy="${cy}" r="${R-8}" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="1.5" fill="#bbb"/>`;
  // 채도는 흐린 색도 방향이 보이게 늘여 그림 (C 2 미만 = 무채색은 가운데)
  const pos=hex=>{const c=lab(hex),C=Math.hypot(c.a,c.b),h=Math.atan2(c.b,c.a),r=(C<2?0:0.4+0.6*Math.min(1,C/45))*(R-12);return[cx+r*Math.cos(h),cy-r*Math.sin(h),c.L]};
  const ms=marks(t).map(pos),[hx,hy,hl]=pos(HOUSE);
  ms.forEach(([x,y])=>s+=`<line x1="${hx}" y1="${hy}" x2="${x}" y2="${y}" stroke="#0003" stroke-dasharray="2 2"/>`);
  s+=`<rect x="${hx-4.5}" y="${hy-4.5}" width="9" height="9" fill="${HOUSE}" stroke="#2b2622" stroke-width="1.3"/>`;
  marks(t).forEach((c,i)=>s+=`<circle cx="${ms[i][0]}" cy="${ms[i][1]}" r="5" fill="${c}" stroke="#2b2622" stroke-width="1.3"/>`);
  s+=`<defs><linearGradient id="cglb${t.i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#222"/></linearGradient></defs><rect x="103" y="20" width="6" height="80" rx="3" fill="url(#cglb${t.i})" stroke="#0002"/>`;
  const ly=L=>20+80*(1-L/100);
  s+=`<rect x="99" y="${ly(hl)-3}" width="5" height="6" fill="${HOUSE}" stroke="#2b2622"/>`;
  ms.forEach(([, ,L],i)=>s+=`<circle cx="111" cy="${ly(L)}" r="3.2" fill="${marks(t)[i]}" stroke="#2b2622"/>`);
  return s+'</svg>';}
T.forEach((t, i) => { t.i = i; });
let cur = 'fit';
function draw() {
    const tabs = document.getElementById('cgTabs'), grid = document.getElementById('cgGrid');
    if (!tabs || !grid) return;
    tabs.innerHTML = Object.entries(G).map(([k, v]) => `<button type="button" data-cg="${k}" aria-selected="${k === cur}">${v}</button>`).join('');
    grid.innerHTML = T.filter(t => t.g === cur).map(t => `<div class="cg-card"><div class="cg-pic">${room(t)}${wheel(t)}</div><div class="cg-body"><div class="cg-head"><h3 class="font-serif-kr">${t.n}</h3><span class="cg-app ${t.app[0]}">${t.app[1]}</span></div><p class="cg-eff">${t.eff}</p><dl><dt>쓰는 법</dt><dd>${t.use}</dd><dt>조심</dt><dd>${t.warn}</dd></dl><div class="cg-say font-serif-kr">${t.say}</div></div></div>`).join('');
}
document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('#cgTabs button[data-cg]');
    if (b) { cur = b.dataset.cg; draw(); }
});
window.ColorGuide = { open: draw };
})();
