import * as T from 'three'

// 풍화 재질: 새것 같은 단색 소품에 세계 좌표 기준 사진 얼룩(삼면 투영)·바닥 쪽 흙때·빛바랜 색·거칠기 편차를 입힌다.
// 같은 재질을 여러 번 넘겨도 한 번만 고친다. UV가 없어도 되고, 인스턴스 메시도 된다.
let grime
const tex=()=>grime??=new T.TextureLoader().load('/tex/concrete.webp',t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4})
const done=new WeakSet()
export function weather(mat,{amount=.75,fade=.35,floor=.55,scale=.7}={}){
 if(!mat?.isMeshStandardMaterial||done.has(mat))return mat
 done.add(mat)
 const u={uGrime:{value:tex()},uAmt:{value:amount},uFade:{value:fade},uFloor:{value:floor},uScale:{value:scale}}
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,u)
  sh.vertexShader='varying vec3 vWP;varying vec3 vWN;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  vec4 wpW=vec4(transformed,1.);vec3 wnW=objectNormal;
  #ifdef USE_INSTANCING
  wpW=instanceMatrix*wpW;wnW=mat3(instanceMatrix)*wnW;
  #endif
  vWP=(modelMatrix*wpW).xyz;vWN=normalize(mat3(modelMatrix)*wnW);`)
  sh.fragmentShader='uniform sampler2D uGrime;uniform float uAmt,uFade,uFloor,uScale;varying vec3 vWP;varying vec3 vWN;\n'+sh.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
  vec3 bw=pow(abs(vWN),vec3(4.));bw/=bw.x+bw.y+bw.z;
  vec3 gp=vWP*uScale;
  float gA=texture2D(uGrime,gp.zy).g*bw.x+texture2D(uGrime,gp.xz).g*bw.y+texture2D(uGrime,gp.xy).g*bw.z;
  // 세로로 흘러내린 때: 위아래로 길게 늘인 같은 사진
  float gS=texture2D(uGrime,vec2((gp.x+gp.z)*2.3,gp.y*.18)).g;
  float g=mix(gA,gA*gS*1.6,.45*(1.-bw.y));
  vec3 base=diffuseColor.rgb;
  float lum=dot(base,vec3(.3,.59,.11));
  base=mix(base,vec3(lum)*vec3(1.08,.98,.82),uFade); // 빛바램 + 누런 먼지
  base*=mix(1.,.38+1.15*g,uAmt);
  float low=1.-smoothstep(0.,uFloor,vWP.y);
  base=mix(base,base*vec3(.5,.42,.33),low*.8); // 바닥 쪽 흙때·그늘
  float top=smoothstep(.55,.95,vWN.y);
  base=mix(base,vec3(.42,.37,.3)*(.6+.6*gA),top*.35*uAmt); // 윗면에 쌓인 먼지
  diffuseColor.rgb=base;`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(roughnessFactor+.18+(.55-g)*.5+top*.2,.25,1.);`)
 }
 mat.customProgramCacheKey=()=>'weather1'
 mat.needsUpdate=true
 return mat
}
// 장면 일부를 훑어 표준 재질 전부에 적용
export function weatherAll(root,opts){root.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>weather(m,opts))});return root}
