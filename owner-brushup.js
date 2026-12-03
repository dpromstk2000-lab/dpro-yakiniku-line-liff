/* YAKINIKU R1: read-only calendar, existing reservation API. */
(() => {
'use strict';
const by=id=>document.getElementById(id);
const date=by('reservationDate'), grid=by('ykCalGrid'), status=by('ykCalStatus');
let mode='day', generation=0, loaded=false;
const iso=d=>d.toISOString().slice(0,10), utc=s=>new Date(s+'T00:00:00Z');
function shift(s,n){const d=utc(s);d.setUTCDate(d.getUTCDate()+n);return iso(d)}
function dates(s,m){
 if(m==='day')return [s];
 const d=utc(s);
 if(m==='week'){const first=shift(s,-((d.getUTCDay()+6)%7));return Array.from({length:7},(_,i)=>shift(first,i))}
 const first=iso(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)));
 const n=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 return Array.from({length:n},(_,i)=>shift(first,i));
}
function move(s,m,n){if(m!=='month')return shift(s,n*(m==='week'?7:1));const d=utc(s),t=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n,1));t.setUTCDate(Math.min(d.getUTCDate(),new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate()));return iso(t)}
const selected=()=>date.value||YK.todayJst();
function selectDay(s){date.value=s;searchReservations();render()}
function render(){
 if(!connected)return;
 const token=++generation,s=selected(),days=dates(s,mode);
 loaded=true;grid.replaceChildren();grid.dataset.mode=mode;
 by('ykCalTitle').textContent=mode==='month'?s.slice(0,7):days[0]+(days.length>1?' ～ '+days.at(-1):'');
 status.textContent='件数取得中…';
 if(mode==='month'){for(let i=0;i<(utc(days[0]).getUTCDay()+6)%7;i++){const blank=document.createElement('div');blank.className='yk-cal-blank';grid.append(blank)}}
 const nodes=days.map(day=>{const b=document.createElement('button');b.type='button';b.className='yk-cal-day';b.setAttribute('aria-pressed',String(day===s));const label=document.createElement('strong');label.textContent=day.slice(5)+' ('+'日月火水木金土'[utc(day).getUTCDay()]+')';const count=document.createElement('span');count.textContent='取得中';b.append(label,count);b.onclick=()=>{date.value=day;searchReservations();grid.querySelectorAll('.yk-cal-day').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))};grid.append(b);return count});
 let next=0,errors=0;
 async function worker(){while(token===generation&&connected&&next<days.length){const i=next++;try{const r=await YK.adminApi('/api/admin/reservations',{query:{date:days[i],limit:200}});if(token!==generation||!connected)return;if(!Array.isArray(r.reservations))throw Error('response');nodes[i].textContent=r.reservations.length>=200?'200件以上':r.reservations.length+'件'}catch(e){if(token!==generation||!connected)return;errors++;nodes[i].textContent='取得不可'}}}
 Promise.all(Array.from({length:Math.min(3,days.length)},worker)).then(()=>{if(token!==generation||!connected)return;status.textContent=errors?errors+'日分取得できませんでした。件数更新で再取得してください。':'取得時刻 '+new Date().toLocaleTimeString('ja-JP',{timeZone:'Asia/Tokyo'})+' JST（一覧の検索条件とは独立）'});
}
function jump(tab){document.querySelector('.yk-side [data-tab="'+tab+'"]')?.click();by('ownerArea').scrollIntoView({block:'start',behavior:'smooth'})}
document.querySelectorAll('.yk-side [data-tab]').forEach(b=>b.addEventListener('click',()=>{const t=b.dataset.tab;by('ykBack').classList.toggle('hidden',t==='dashboard');document.querySelectorAll('.yk-side [data-tab]').forEach(x=>x.setAttribute('aria-current',x===b?'page':'false'));if(t==='reservations'&&connected){searchReservations();if(!loaded)render()}}));
document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{if(b.dataset.jump==='reservations'){date.value=YK.todayJst();mode='day';loaded=false;document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.mode==='day')))}jump(b.dataset.jump)});
by('ykBack').onclick=()=>jump('dashboard');
by('ykGuideCenter').href=YK.carryQuery('guide-center.html');
by('ykPrev').onclick=()=>selectDay(move(selected(),mode,-1));
by('ykNext').onclick=()=>selectDay(move(selected(),mode,1));
by('ykToday').onclick=()=>selectDay(YK.todayJst());
by('ykCalRefresh').onclick=()=>{searchReservations();render()};
date.addEventListener('change',()=>{if(date.value)selectDay(date.value)});
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render()});
document.addEventListener('yk-owner-logout',()=>{generation++;loaded=false;grid.replaceChildren();status.textContent='';date.value='';by('allReservations').replaceChildren();jump('dashboard')});
by('connectBtn').addEventListener('click',()=>{loaded=false;generation++;grid.replaceChildren();status.textContent='再接続後、件数更新を押してください。'});
if(YK.demoView){const p=document.createElement('p');p.className='small';p.textContent='公開DEMO：管理コード 1234／閲覧専用（登録・変更は実行しません）';document.querySelector('.authbar').append(p)}
})();
