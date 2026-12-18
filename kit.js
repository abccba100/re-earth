import {inventory} from './inventory.js'
import {inventory2} from './inventory2.js'
const art={
 seed:'<g transform="rotate(24 40 40)"><rect x="24" y="15" width="32" height="54" rx="9" fill="#95c8bf" fill-opacity=".35" stroke="#b1dedb" stroke-width="2"/><path d="M25 39H55V55H25Z" fill="#fdf2cc"/><rect x="23" y="10" width="34" height="13" rx="4" fill="#fd8041"/><path stroke="#aa4120" stroke-width="2" d="M28 13v7m6-7v7m6-7v7m6-7v7m6-7v7"/><path d="M40 52q-10-1-9-9 10 0 9 9 0-12 10-11-1 10-10 11" fill="#407049"/><path stroke="white" opacity=".65" stroke-width="3" d="M30 26v11"/><g fill="#ffc471"><ellipse cx="34" cy="60" rx="5" ry="3"/><ellipse cx="44" cy="64" rx="4" ry="3"/><ellipse cx="48" cy="59" rx="4" ry="2"/></g></g>',
 water:'<path d="M40 6Q18 36 18 48a22 22 0 0 0 44 0Q62 34 40 6" fill="#6dbcca" stroke="#baeff0" stroke-width="2"/><path fill="#388eaa" d="M20 45q10-7 22 1t18-2c4 34-44 32-40 1"/><path d="M28 46q1-8 7-15" fill="none" stroke="#effcff" stroke-width="5" stroke-linecap="round"/>',
 soil:'<path d="M17 22L12 63 20 70H61L67 62 60 22Z" fill="#bb7545"/><path d="M18 17H60L53 28H25Z" fill="#583723"/><path d="M14 40H64L66 59H13Z" fill="#edcc91"/><path d="M14 15H64V23H14Z" fill="#f4ddb0"/><path d="M24 54l7-9 7 4 9-6 10 11" fill="#995633"/>',
 fuse:'<g transform="rotate(35 40 40)"><rect x="29" y="12" width="22" height="56" rx="5" fill="#7f9fa3" stroke="#e8eded" stroke-width="2"/><path d="M40 18V33L34 37 46 43 40 47V65" fill="none" stroke="#fff1ab" stroke-width="3"/><path fill="#efaa51" d="M26 8h28v16H26zM26 56h28v16H26z"/><path stroke="#fbdeb2" stroke-width="4" d="M31 10v12m0 36v12"/></g>',
 tomato:'<path d="M40 22C7 7-4 64 36 70 76 74 86 12 40 22" fill="#eb4926"/><path d="M17 51Q43 78 66 35Q73 65 40 70Q23 69 17 51" fill="#bf301b"/><path d="M40 22l-14-8 5 9-14 6 17-1 3 11 7-12 18 3-13-8 5-9-11 7 1-13-5 1Z" fill="#98c24d"/><ellipse cx="24" cy="37" rx="6" ry="4" fill="#ff9871"/>',
 // 2장 아이콘: 사진 아이콘 톤(어두운 바탕 위 호박색 빛)에 맞춘 벡터. 테두리는 밝은 호박, 면은 탁한 갈색
 bean:'<defs><radialGradient id="kb" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f3d79a"/><stop offset=".55" stop-color="#b98a46"/><stop offset="1" stop-color="#4a3217"/></radialGradient></defs><g transform="rotate(-18 40 40)"><path d="M22 34c0-12 14-18 22-12 5 4 6 4 10 3 9-2 12 12 4 20-9 9-36 9-36-11z" fill="url(#kb)" stroke="#f0c070" stroke-opacity=".5" stroke-width="1.5"/><path d="M36 40q6-3 10 1" stroke="#3a2510" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="31" cy="31" rx="5" ry="2.6" fill="#fff3d0" opacity=".55"/></g><g transform="translate(34 46) rotate(22) scale(.62)"><path d="M0 0c0-12 14-18 22-12 5 4 6 4 10 3 9-2 12 12 4 20-9 9-36 9-36-11z" fill="url(#kb)" opacity=".85"/></g>',
 sunseed:'<defs><linearGradient id="ks" x1="0" x2="1"><stop offset="0" stop-color="#2a1d12"/><stop offset=".5" stop-color="#6a5236"/><stop offset="1" stop-color="#2a1d12"/></linearGradient></defs><g transform="rotate(30 40 40)"><path d="M40 10C55 24 56 52 40 70 24 52 25 24 40 10z" fill="url(#ks)" stroke="#e3b36a" stroke-opacity=".55" stroke-width="1.5"/><path d="M40 14v52M34 22q-4 20 2 40M46 22q4 20-2 40" stroke="#efdcb4" stroke-opacity=".6" stroke-width="2" fill="none"/></g><g transform="translate(20 50) rotate(-35) scale(.5)"><path d="M0-30C15-16 16 12 0 30-16 12-15-16 0-30z" fill="url(#ks)" stroke="#e3b36a" stroke-opacity=".4" stroke-width="2"/></g>',
 nutrient:'<defs><linearGradient id="kn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf7a"/><stop offset="1" stop-color="#7a4a14"/></linearGradient></defs><rect x="29" y="8" width="16" height="9" rx="2" fill="#3a3530" stroke="#c9a86a" stroke-opacity=".6"/><path d="M31 17h12v8l9 11v30a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5V36l9-11z" fill="#2a2620" fill-opacity=".85" stroke="#d9b679" stroke-opacity=".7" stroke-width="2"/><path d="M24 44h28v21a4 4 0 0 1-4 4H28a4 4 0 0 1-4-4z" fill="url(#kn)" opacity=".9"/><path d="M24 44q7 3 14 0t14 0" fill="none" stroke="#fff0c8" stroke-opacity=".7" stroke-width="1.5"/><rect x="28" y="50" width="20" height="10" fill="#e9dcb8" opacity=".75"/><path d="M31 55h14" stroke="#3a2a14" stroke-width="2"/><circle cx="58" cy="26" r="3" fill="#ffcf7a" opacity=".8"/><circle cx="62" cy="18" r="2" fill="#ffcf7a" opacity=".55"/>',
 pod:'<defs><linearGradient id="kp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d7d88a"/><stop offset=".6" stop-color="#7c8a3a"/><stop offset="1" stop-color="#2f3816"/></linearGradient></defs><g transform="rotate(-28 40 40)"><path d="M10 42c6-10 16-12 30-11s24-2 32-8c0 14-12 24-32 24-14 0-24 2-30-5z" fill="url(#kp)" stroke="#e8d58a" stroke-opacity=".45" stroke-width="1.5"/><g fill="#eee6a8" opacity=".35"><ellipse cx="26" cy="39" rx="6" ry="4"/><ellipse cx="40" cy="38" rx="6" ry="4"/><ellipse cx="54" cy="35" rx="6" ry="4"/></g><path d="M72 23q4-4 3-9" stroke="#8e9a4a" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>',
 zelkova:'<defs><radialGradient id="kz" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#e2c48c"/><stop offset="1" stop-color="#5b4122"/></radialGradient></defs><path d="M40 70V46" stroke="#7a5a32" stroke-width="3" stroke-linecap="round"/><path d="M40 52c-14 0-24-10-22-22 12 0 22 8 22 22zM40 46c2-14 12-22 24-20 0 12-10 20-24 20z" fill="#3e4a24" stroke="#c6b070" stroke-opacity=".5" stroke-width="1.5"/><g fill="url(#kz)" stroke="#f0c878" stroke-opacity=".5"><circle cx="22" cy="64" r="4.5"/><circle cx="33" cy="68" r="4"/><circle cx="50" cy="67" r="4.5"/><circle cx="60" cy="62" r="3.6"/><circle cx="16" cy="56" r="3.2"/></g>'
}
// 사진 아이콘(코덱스 생성, 검은 배경을 screen 합성으로 지움). 그림이 없으면 기존 벡터 아이콘.
const photo=new Set(['seed','soil','water','fuse','tomato'])
export const icon=id=>'<svg viewBox="0 0 80 80" aria-hidden="true">'+(photo.has(id)?'<image href="/tex/icon-'+id+'.webp" width="80" height="80" style="mix-blend-mode:screen"/>':art[id])+'</svg>'
export function openKit(s,modal,sound,selected='seed'){
 // 2장에서는 온실 키트 여섯 칸(물·콩·해바라기·양액·풋콩·느티나무)
 const all=s?.chapter===2&&s.c2?inventory2(s):inventory(s)
 modal('FIELD KIT　 /　 B-07','생태 복원 키트','',[['닫기']])
 const root=document.querySelector('#copy')
 root.innerHTML='<div id="slots"></div><div id="specimen"></div>'
 const slots=root.querySelector('#slots')
 function show(item){
 for(const el of slots.children)el.setAttribute('aria-pressed',el.dataset.id===item.id)
 root.querySelector('#specimen').innerHTML='<div class="sample">'+icon(item.id)+'</div><div><small>'+item.status+'</small><h3>'+item.name+'　'+item.count+item.unit+'</h3>'+item.description+'</div>'
 }
 for(const item of all){
 const btn=document.createElement('button')
 btn.dataset.id=item.id
 btn.title=item.name;btn.setAttribute('aria-label',item.name)
 btn.innerHTML=icon(item.id)+'<em>'+item.count+'</em>'
 btn.onclick=()=>{sound('click');show(item)}
 slots.append(btn)
 }
 show(all.find(i=>i.id===selected)||all[0])
}
