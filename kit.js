import {inventory} from './inventory.js'
const art={
 seed:'<g transform="rotate(24 40 40)"><rect x="24" y="15" width="32" height="54" rx="9" fill="#95c8bf" fill-opacity=".35" stroke="#b1dedb" stroke-width="2"/><path d="M25 39H55V55H25Z" fill="#fdf2cc"/><rect x="23" y="10" width="34" height="13" rx="4" fill="#fd8041"/><path stroke="#aa4120" stroke-width="2" d="M28 13v7m6-7v7m6-7v7m6-7v7m6-7v7"/><path d="M40 52q-10-1-9-9 10 0 9 9 0-12 10-11-1 10-10 11" fill="#407049"/><path stroke="white" opacity=".65" stroke-width="3" d="M30 26v11"/><g fill="#ffc471"><ellipse cx="34" cy="60" rx="5" ry="3"/><ellipse cx="44" cy="64" rx="4" ry="3"/><ellipse cx="48" cy="59" rx="4" ry="2"/></g></g>',
 water:'<path d="M40 6Q18 36 18 48a22 22 0 0 0 44 0Q62 34 40 6" fill="#6dbcca" stroke="#baeff0" stroke-width="2"/><path fill="#388eaa" d="M20 45q10-7 22 1t18-2c4 34-44 32-40 1"/><path d="M28 46q1-8 7-15" fill="none" stroke="#effcff" stroke-width="5" stroke-linecap="round"/>',
 soil:'<path d="M17 22L12 63 20 70H61L67 62 60 22Z" fill="#bb7545"/><path d="M18 17H60L53 28H25Z" fill="#583723"/><path d="M14 40H64L66 59H13Z" fill="#edcc91"/><path d="M14 15H64V23H14Z" fill="#f4ddb0"/><path d="M24 54l7-9 7 4 9-6 10 11" fill="#995633"/>',
 fuse:'<g transform="rotate(35 40 40)"><rect x="29" y="12" width="22" height="56" rx="5" fill="#7f9fa3" stroke="#e8eded" stroke-width="2"/><path d="M40 18V33L34 37 46 43 40 47V65" fill="none" stroke="#fff1ab" stroke-width="3"/><path fill="#efaa51" d="M26 8h28v16H26zM26 56h28v16H26z"/><path stroke="#fbdeb2" stroke-width="4" d="M31 10v12m0 36v12"/></g>',
 tomato:'<path d="M40 22C7 7-4 64 36 70 76 74 86 12 40 22" fill="#eb4926"/><path d="M17 51Q43 78 66 35Q73 65 40 70Q23 69 17 51" fill="#bf301b"/><path d="M40 22l-14-8 5 9-14 6 17-1 3 11 7-12 18 3-13-8 5-9-11 7 1-13-5 1Z" fill="#98c24d"/><ellipse cx="24" cy="37" rx="6" ry="4" fill="#ff9871"/>'
}
// 사진 아이콘(코덱스 생성, 검은 배경을 screen 합성으로 지움). 그림이 없으면 기존 벡터 아이콘.
const photo=new Set(['seed','soil','water','fuse','tomato'])
export const icon=id=>'<svg viewBox="0 0 80 80" aria-hidden="true">'+(photo.has(id)?'<image href="/tex/icon-'+id+'.webp" width="80" height="80" style="mix-blend-mode:screen"/>':art[id])+'</svg>'
export function openKit(s,modal,sound,selected='seed'){
 const all=inventory(s)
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
