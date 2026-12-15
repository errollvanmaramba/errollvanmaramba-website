/* Adapted from HyperFrames Registry shimmer-sweep, HeyGen, Apache-2.0. */
(function () {
    // Auto-inject .shimmer-mask into every .shimmer-sweep-target
    document.querySelectorAll(".shimmer-sweep-target").forEach((el) => {
      if (!el.querySelector(".shimmer-mask")) {
        const mask = document.createElement("div");
        mask.className = "shimmer-mask";
        el.appendChild(mask);
      }
    });
  })();
(function registerPortrait(){
  const host=document.getElementById('evm-orbit');
  if(!host || !window.gsap) return;
  const bands=host.querySelectorAll('.orbit');
  const faces=Array.from(host.querySelectorAll('.turn-frame'));
  const timeline=window.gsap.timeline({paused:true});
  // Stop at ready on the website. The final 1.28 s is a seekable one-turn cycle.
  timeline.addLabel('intro',0)
    .from(bands,{rotation:-10,scale:.93,ease:'power3.out',duration:1.06,transformOrigin:'50% 50%'},.12)
    .from(host.querySelector('.back'),{opacity:.3,ease:'sine.out',duration:.58},.13)
    .fromTo(bands,{'--shimmer-pos':'-20%'},{'--shimmer-pos':'120%',ease:'power2.inOut',duration:1.45},.45)
    .addLabel('ready',1.9)
    .addLabel('turn',2);
  // One real angle per stop. Never flip, warp or dissolve from one face into another.
  for (let k=0;k<faces.length;k++){
    const at=2+(k+.5)*.16;
    timeline.set(faces[k],{visibility:'hidden'},at)
      .set(faces[(k+1)%faces.length],{visibility:'visible'},at);
  }
  timeline.to(bands,{rotation:4.8,duration:.32,ease:'sine.out'},2)
    .to(bands,{rotation:-4.8,duration:.64,ease:'sine.inOut'},2.32)
    .to(bands,{rotation:0,duration:.32,ease:'sine.in'},2.96)
    .fromTo(bands,{'--shimmer-pos':'120%'},{'--shimmer-pos':'-20%',duration:1.28,ease:'sine.inOut',immediateRender:false},2)
    .addLabel('front',3.28);
  window.__timelines=window.__timelines||{};
  window.__timelines['evm-orbit']=timeline;
})();

// The website controls the same GSAP timeline as the standalone HyperFrames composition.
// The introduction ends at "ready". Only a visitor gesture seeks into the turn cycle.
(function connectPortrait(){
  const rig=document.querySelector('.turntable');
  const t=window.__timelines?.['evm-orbit'];
  if (!rig || !t || !window.gsap) return;
  const home=rig.parentElement;
  const stage=rig.querySelector('.turn-surface');
  const big=rig.querySelector('.turn-large');
  const dialog=document.querySelector('#face');
  const value=rig.querySelector('.turn-value');
  const spin=rig.querySelector('.turn-spin');
  const speak=rig.querySelector('.turn-announce');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const fine=matchMedia('(any-hover: hover)');
  const views=['Facing forward','Turned left','Left profile','Rear left','Back view','Rear right','Right profile','Turned right'];
  const N=views.length;
  const cycle=n=>((n%N)+N)%N;
  const bearing={now:0};
  let action=null,wait=0,drag=null,hover=null,ignoreClick=false,intro=null,locked=false;
  let current=0,goal=0;
  const {ready,turn,front}=t.labels;

  function update(){
    const p=cycle(bearing.now);
    const view=cycle(Math.round(p));
    t.pause().time(p===0?ready:turn+(front-turn)*(p/N),true);
    if(current!==view){
      current=view;
      rig.dataset.angle=String(view*45);
      value.textContent=(view*45 || 360)+'°';
    }
  }
  function halt(){
    clearTimeout(wait);
    if (intro){intro.kill();intro=null;t.pause().time(ready,true)}
    if (action){action.kill();action=null}
    locked=false;
  }
  function move(target,duration,ease='power2.out',end=null){
    halt();
    goal=target;
    if(reduced.matches || !duration || Math.abs(target-bearing.now)<.0001){
      bearing.now=target;
      update();
      if(end)end();
      return;
    }
    action=gsap.to(bearing,{now:target,duration,ease,overwrite:true,onUpdate:update,
      onComplete(){action=null;update();if(end)end()}
    });
  }
  function settle(immediate=false){
    hover=null;
    const target=Math.round(bearing.now/N)*N;
    const distance=Math.abs(target-bearing.now);
    move(target,immediate?0:.11+.12*distance,'sine.inOut',()=>{
      bearing.now=goal=0;
      update();
      speak.textContent='';
    });
  }
  function afterIdle(delay){
    clearTimeout(wait);
    wait=setTimeout(()=>{if(!drag)settle()},delay);
  }
  function step(dir){
    hover=null;
    const target=Math.round(goal)+dir;
    move(target,.18,'sine.inOut',()=>{
      speak.textContent=views[current]+', '+current*45+' degrees.';
    });
    afterIdle(2450);
  }
  function play(){
    hover=null;
    if(reduced.matches){step(1);return}
    if(locked){settle();return}
    const dest=(Math.floor((bearing.now+.02)/N)+1)*N;
    const count=dest-bearing.now<4?dest+N:dest;
    move(count,1.25*(count-bearing.now)/N,'power1.inOut',()=>{
      locked=false;
      settle(true);
    });
    locked=true;
  }
  function reset(){
    drag=hover=null;
    rig.classList.remove('dragging');
    settle(true);
  }
  function anchor(e){
    return {x:e.clientX,y:e.clientY,from:bearing.now,id:e.pointerId,
      width:stage.getBoundingClientRect().width,active:false};
  }
  stage.addEventListener('pointerenter',e=>{
    if(!drag && !locked && e.pointerType==='mouse' && !reduced.matches)hover=anchor(e);
  });
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0 || drag)return;
    halt();
    hover=null;
    ignoreClick=false;
    drag=anchor(e);
    stage.setPointerCapture(e.pointerId);
    rig.classList.add('dragging');
  });
  stage.addEventListener('pointermove',e=>{
    if(!e.isPrimary || (drag && drag.id!==e.pointerId))return;
    if(!drag){
      if(locked || e.buttons || e.pointerType!=='mouse' || reduced.matches || !fine.matches)return;
      if(!hover){hover=anchor(e);return}
    }
    const gesture=drag||hover;
    const dx=gesture.x-e.clientX;
    const dy=Math.abs(e.clientY-gesture.y);
    if(!gesture.active){
      if(Math.abs(dx)<(drag?5:36))return;
      if(dy>Math.abs(dx)*1.1){if(!drag)hover=anchor(e);return}
      gesture.active=true;
    }
    // Keep the scrub distance relative to the visible stage on every device.
    const distance=drag?Math.min(332,gesture.width*.47):Math.min(560,gesture.width*.8);
    const delta=N*dx/distance;
    if(drag)ignoreClick=true;
    move(gesture.from+delta,drag?.075:.13,'power2.out');
    if(!drag)afterIdle(1500);
  });
  function endGesture(e){
    if(!drag || drag.id!==e.pointerId)return;
    const gesture=drag;
    drag=null;
    rig.classList.remove('dragging');
    if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
    if(e.type!=='pointerup'){ignoreClick=true;settle();return}
    if(!gesture.active){afterIdle(1300);return}
    const snapped=Math.round(goal);
    move(snapped,Math.min(.34,.09+.045*Math.abs(snapped-bearing.now)),'power2.out');
    afterIdle(1800);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(type,endGesture);
  stage.addEventListener('pointerleave',()=>{
    if(drag || locked)return;
    if(hover?.active)afterIdle(440);
    hover=null;
  });
  stage.addEventListener('click',e=>{
    if(!ignoreClick || e.detail===0)play();
    ignoreClick=false;
  });
  for(const btn of rig.querySelectorAll('[data-step]')){
    btn.addEventListener('click',()=>step(Number(btn.dataset.step)));
  }
  spin.addEventListener('click',play);
  rig.addEventListener('keydown',e=>{
    if(e.ctrlKey || e.metaKey || e.altKey || !['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home')settle();
    else step(e.key==='ArrowLeft'?1:-1);
  });
  // Move this instance into the native dialog to keep a single timeline and image set.
  big.addEventListener('click',()=>{
    if(dialog.open)return;
    reset();
    home.style.height=home.getBoundingClientRect().height+'px';
    dialog.querySelector('.turn-dock').append(rig);
    dialog.showModal();
    stage.focus({preventScroll:true});
  });
  dialog.addEventListener('close',()=>{
    reset();
    home.append(rig);
    home.style.removeProperty('height');
    big.focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
  reduced.addEventListener('change',()=>{reset();syncMotion()});
  window.addEventListener('blur',reset);
  function syncMotion(){
    spin.setAttribute('aria-label',reduced.matches?'Show next portrait angle':'Spin the portrait 360 degrees');
    spin.title=reduced.matches?'Next angle':'Play one full turn';
    rig.querySelector('#turn-how').textContent='Drag or swipe horizontally. The arrow keys step through eight views. Home returns to the front. '+(reduced.matches?'Enter advances one view.':'Enter plays a turn.');
  }
  rig.dataset.ready='';
  rig.dataset.angle='0';
  syncMotion();
  if(reduced.matches || (location.hash && location.hash!=='#home'))t.pause().time(ready,true);
  else intro=t.tweenTo(ready,{ease:'none',onComplete(){intro=null}});
})();
