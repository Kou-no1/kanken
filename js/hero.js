// 紹介用動画。採点・学習記録には触れず、静止画でも操作できる。
const ASSET='./assets/hero/';
const MOBILE='(max-width: 640px)';
const REDUCED='(prefers-reduced-motion: reduce)';
export function heroAsset(mobile,ext){return ASSET+'kanken-v2-'+(mobile?'mobile':'desktop')+ext;}
export function mountHero(root,mode){
  if(!root)return ()=>{};
  const isGrades=mode==='grades',media=window.matchMedia(MOBILE),motion=window.matchMedia(REDUCED);
  const section=document.createElement('section');
  section.className='kanken-hero';section.setAttribute('aria-label','漢検まなび帖の紹介');
  section.innerHTML=`<picture class="kanken-hero-poster" aria-hidden="true">
    <source media="${MOBILE}" srcset="${heroAsset(true,'-poster.webp')}" type="image/webp">
    <img src="${heroAsset(false,'-poster.webp')}" alt="" width="1920" height="822" fetchpriority="high">
  </picture><video class="kanken-hero-video" aria-hidden="true" muted loop playsinline preload="none" disablepictureinpicture tabindex="-1"></video>
  <div class="kanken-hero-copy"><p class="kanken-hero-eyebrow">まなびたね ｜ 漢字学習</p><p class="kanken-hero-title">漢検まなび帖</p>
    <p class="kanken-hero-tagline">一文字から、世界が広がる。</p><p class="kanken-hero-detail">読む・書く・覚える。自分のペースで。</p>
    <button type="button" class="kanken-hero-start" data-hero-start>${isGrades?'学年・級を選ぶ':'今日の学習へ'} <span aria-hidden="true">›</span></button>
    <p class="kanken-hero-scope">10級〜2級 ｜ 準1級・1級は自己確認版</p></div>
  <button type="button" class="kanken-hero-toggle" data-hero-toggle aria-label="紹介映像を再生する">▶ 映像再生</button>`;
  root.classList.add('kanken-hero-themed');root.prepend(section);
  const video=section.querySelector('video'),toggle=section.querySelector('[data-hero-toggle]'),start=section.querySelector('[data-hero-start]');
  video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;
  let disposed=false,loaded=null,pausedByUser=motion.matches||navigator.connection?.saveData===true,visible=true,requestId=0,observer=null,detachment=null;
  const label=()=>{const playing=!video.paused&&loaded!==null;toggle.textContent=playing?'Ⅱ 映像停止':'▶ 映像再生';toggle.setAttribute('aria-label',playing?'紹介映像を停止する':'紹介映像を再生する');};
  function reset(){
    ++requestId;video.pause();video.replaceChildren();video.removeAttribute('src');video.load();
    section.removeAttribute('data-video-ready');loaded=null;label();
  }
  function source(){
    const mobile=media.matches;
    if(loaded===mobile)return;
    reset();loaded=mobile;
    for(const [ext,type] of [['.webm','video/webm'],['-web.mp4','video/mp4']]){
      const src=document.createElement('source');src.src=heroAsset(mobile,ext);src.type=type;video.append(src);
    }
    video.load();
  }
  function play(){
    if(disposed||pausedByUser||!visible||document.hidden||navigator.onLine===false)return;
    source();const id=++requestId;
    Promise.resolve(video.play()).then(()=>{if(!disposed&&id===requestId)label();}).catch(()=>{
      if(disposed||id!==requestId)return;video.pause();section.removeAttribute('data-video-ready');label();
    });
  }
  function pause(){++requestId;video.pause();label();}
  function update(){if(pausedByUser||!visible||document.hidden||navigator.onLine===false)pause();else play();}
  function onSize(){if(loaded!==null&&loaded!==media.matches)reset();update();}
  function onMotion(){pausedByUser=motion.matches||navigator.connection?.saveData===true;if(pausedByUser)reset();update();}
  function onPlaying(){if(disposed)return;section.setAttribute('data-video-ready','true');label();}
  function onError(){if(disposed)return;reset();}
  function onClick(){if(!video.paused){pausedByUser=true;pause();}else{pausedByUser=false;play();}}
  function onStart(){
    const target=isGrades?root.querySelector('[data-grade-mode][aria-pressed="true"]')||root.querySelector('[data-grade-mode]'):root.querySelector('.study-action.is-primary')||root.querySelector('.study-action');
    if(!target)return;target.focus({preventScroll:true});target.scrollIntoView({block:'center',behavior:'auto'});
  }
  function listen(q,fn){if(q.addEventListener)q.addEventListener('change',fn);else q.addListener(fn);}
  function unlisten(q,fn){if(q.removeEventListener)q.removeEventListener('change',fn);else q.removeListener(fn);}
  listen(media,onSize);listen(motion,onMotion);
  video.addEventListener('playing',onPlaying);video.addEventListener('pause',label);video.addEventListener('error',onError);
  toggle.addEventListener('click',onClick);start.addEventListener('click',onStart);
  document.addEventListener('visibilitychange',update);window.addEventListener('online',update);window.addEventListener('offline',update);
  if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting===true;update();},{threshold:0.1});observer.observe(section);}else update();
  function dispose(){
    if(disposed)return;disposed=true;observer?.disconnect();detachment?.disconnect();
    unlisten(media,onSize);unlisten(motion,onMotion);
    document.removeEventListener('visibilitychange',update);window.removeEventListener('online',update);window.removeEventListener('offline',update);
    video.removeEventListener('playing',onPlaying);video.removeEventListener('pause',label);video.removeEventListener('error',onError);
    toggle.removeEventListener('click',onClick);start.removeEventListener('click',onStart);reset();
  }
  if(root.parentNode&&'MutationObserver' in window){detachment=new MutationObserver(()=>{if(!section.isConnected)dispose();});detachment.observe(root.parentNode,{childList:true,subtree:true});}
  return dispose;
}
