import { DWARKA_CONFIG } from '../dwarka/config';
import { buildChakra } from './buildChakra';
import { renderDwarkaWordmarkSvg } from './wordmark';

/**
 * Renders the self-contained HTML/CSS/SVG + inline JS pre-paint shell injected into `index.html`
 * at build time so the Sudarshana Chakra v2 and "dwarka" wordmark paint immediately on #000.
 */
export function renderLoaderShellHtml(): string {
  const cfg = DWARKA_CONFIG.LOADER;
  const svg = buildChakra({
    CHAKRA_STYLE: cfg.CHAKRA_STYLE,
    TEETH_LEAN: cfg.TEETH_LEAN,
    HUB_COUNTER_ROTATION: cfg.HUB_COUNTER_ROTATION,
    N: cfg.arms,
    size: 640,
    detail: 3,
    MIRROR: cfg.mirror,
    ringTicks: cfg.ticks,
    includeRing: cfg.PROGRESS_RING,
    includeTrail: cfg.SPIN_TRAIL,
  });

  const wordmarkSvg = renderDwarkaWordmarkSvg({ id: 'dwarka-wordmark' });

  const css = `<style id="dwarka-loader-style">
html{-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:transparent}
#dwarka-loader{position:fixed;inset:0;width:100%;height:100vh;height:100dvh;z-index:9999;background:#000000;overflow:hidden;overscroll-behavior:none;touch-action:none;contain:layout paint style;opacity:1;transition:opacity 900ms cubic-bezier(.22,1,.36,1)}
#dwarka-loader.is-reduced-exit{transition:opacity 300ms ease}
#dwarka-loader.is-hidden{opacity:0;pointer-events:none}
#dwarka-loader-grain{position:absolute;inset:0;pointer-events:none;opacity:0.05;background-repeat:repeat;background-size:128px 128px}
#dwarka-chakra-stage{position:relative;z-index:1;width:100%;height:100vh;height:100svh;box-sizing:border-box;padding:max(env(safe-area-inset-top,0px),16px) max(env(safe-area-inset-right,0px),16px) max(env(safe-area-inset-bottom,0px),16px) max(env(safe-area-inset-left,0px),16px);display:flex;flex-direction:column;align-items:center;justify-content:center}
#dwarka-chakra-wrap{width:clamp(200px,36vmin,340px);height:clamp(200px,36vmin,340px);min-width:150px;min-height:150px;display:grid;place-items:center;transform:scale(1);transform-origin:center center}
#dwarka-chakra-wrap svg{width:100%;height:100%;display:block;overflow:visible}
#dwarka-chakra-spin,#dwarka-chakra-hub,#dwarka-chakra-trail-1,#dwarka-chakra-trail-2{transform-origin:0px 0px}
#dwarka-loader[data-detail="2"] .chakra-detail-3{display:none}
#dwarka-loader .chakra-arm-anim{transform-origin:0px 0px;transition:opacity 300ms ease,transform 300ms ease}
#dwarka-chakra-right{display:flex;flex-direction:column;align-items:center;justify-content:center}
#dwarka-wordmark-wrap{width:clamp(240px,44vmin,460px);min-width:200px;margin-top:clamp(12px,3.2vmin,28px)}
#dwarka-wordmark{width:100%;height:auto;display:block}
@keyframes dwarkaWmBar{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes dwarkaWmLet{from{opacity:0}to{opacity:1}}
#dwarka-loader .dwarka-wm-bar{animation:dwarkaWmBar 800ms cubic-bezier(.22,1,.36,1) both}
#dwarka-loader .dwarka-wm-letters{animation:dwarkaWmLet 600ms ease-out both}
#dwarka-chakra-pct{font-family:Georgia,'Times New Roman',serif;font-variant-numeric:tabular-nums;font-size:clamp(22px,3.4vmin,32px);line-height:1.15;min-width:4ch;color:#F5E6B8;letter-spacing:0.02em;margin:clamp(10px,2.2vmin,20px) 0 0 0;text-align:center}
#dwarka-loader .chakra-tick{transition:stroke-opacity 120ms ease}
#dwarka-loader-noscript{margin-top:8px;font-family:Georgia,serif;font-size:13px;color:#F5E6B8;opacity:.85;text-align:center}
#dwarka-loader-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media (max-width:600px){
#dwarka-chakra-wrap{width:max(150px,min(64vw,34vh));width:max(150px,min(64vw,34svh));height:max(150px,min(64vw,34vh));height:max(150px,min(64vw,34svh))}
#dwarka-wordmark-wrap{width:max(200px,min(76vw,340px))}
}
@media (max-height:500px) and (orientation:landscape){
#dwarka-chakra-stage{display:grid;grid-template-columns:auto auto;column-gap:clamp(16px,4vw,36px);align-items:center;justify-content:center;align-content:center}
#dwarka-chakra-wrap{width:max(150px,min(58vh,36vw));width:max(150px,min(58svh,36vw));height:max(150px,min(58vh,36vw));height:max(150px,min(58svh,36vw))}
#dwarka-wordmark-wrap{width:max(200px,min(42vw,300px));margin-top:0}
}
@media (prefers-reduced-motion:reduce){
#dwarka-loader .dwarka-wm-bar,#dwarka-loader .dwarka-wm-letters{animation:none;clip-path:inset(0 0 0 0);opacity:1}
}
</style>`;

  const script = `<script>
(function(){
  var overlay=document.getElementById('dwarka-loader');
  if(!overlay)return;
  var spinEl=document.getElementById('dwarka-chakra-spin');
  var hubEl=document.getElementById('dwarka-chakra-hub');
  var trailGroup=document.getElementById('dwarka-chakra-trails');
  var trail1=document.getElementById('dwarka-chakra-trail-1');
  var trail2=document.getElementById('dwarka-chakra-trail-2');
  var wrapEl=document.getElementById('dwarka-chakra-wrap');
  var pctEl=document.getElementById('dwarka-chakra-pct');
  var liveEl=document.getElementById('dwarka-loader-live');
  var grainEl=document.getElementById('dwarka-loader-grain');
  var ticks=overlay.querySelectorAll('.chakra-tick');
  var arms=overlay.querySelectorAll('.chakra-arm-anim');
  var N_ARMS=${cfg.arms};
  var SPIN_DIR=${cfg.mirror ? -1 : 1};
  var HUB_RATIO=${Math.abs(cfg.HUB_COUNTER_ROTATION)};
  var HUB_ON=HUB_RATIO>0;
  var reduced=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var isCoarse=!!(window.matchMedia&&window.matchMedia('(pointer: coarse)').matches);
  var dm=navigator.deviceMemory;
  var hc=navigator.hardwareConcurrency;
  var vw=window.innerWidth||document.documentElement.clientWidth||1024;
  var lowTier=isCoarse&&((typeof dm==='number'&&dm<=4)||(typeof hc==='number'&&hc<=4)||vw<=430);
  var detailLevel=lowTier?2:3;
  overlay.setAttribute('data-detail',String(detailLevel));
  if(lowTier){
    var d3=overlay.querySelectorAll('.chakra-detail-3');
    for(var m=0;m<d3.length;m++){if(d3[m].parentNode)d3[m].parentNode.removeChild(d3[m]);}
  }

  var params=new URLSearchParams(window.location.search||'');
  var holdParam=params.get('loader');
  var heldP=null;
  if(holdParam&&holdParam.indexOf('hold:')===0){
    var v=parseFloat(holdParam.slice(5));
    if(isFinite(v))heldP=Math.max(0,Math.min(1,v));
  }

  // Static small 128px monochrome film grain tile (runs once, low memory & CPU)
  try{
    var c=document.createElement('canvas');c.width=128;c.height=128;
    var ctx=c.getContext('2d');
    if(ctx){
      var img=ctx.createImageData(128,128),d=img.data,x=2463534242;
      for(var i=0;i<d.length;i+=4){
        x^=x<<13;x^=x>>>17;x^=x<<5;
        var g=x&255;d[i]=g;d[i+1]=g;d[i+2]=g;d[i+3]=255;
      }
      ctx.putImageData(img,0,0);
      if(grainEl)grainEl.style.backgroundImage='url('+c.toDataURL()+')';
    }
  }catch(e){}

  var OMEGA_MAX=${cfg.omegaMaxDeg},OMEGA_CAP=${cfg.omegaHardCapDeg},GAMMA=${cfg.gamma},TAU=${cfg.lagSec};
  var SHOW_TRAIL=${cfg.SPIN_TRAIL ? 'true' : 'false'}&&!lowTier;
  var state={
    p:heldP!==null?heldP:0,
    angle:0,
    hubAngle:0,
    omega:0,
    lastTs:0,
    exiting:false,
    exitStart:0,
    done:false,
    rafId:0,
    lastMilestone:0,
    willSpin:false
  };

  // Compositor-driven WAAPI infinite animations (rAF fallback if unavailable)
  var wheelAnim=null,hubAnim=null,t1Anim=null,t2Anim=null;
  var useWaapi=!reduced&&!!(spinEl&&typeof spinEl.animate==='function');
  if(useWaapi){
    try{
      wheelAnim=spinEl.animate(
        [{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],
        {duration:1000,iterations:Infinity,direction:SPIN_DIR>0?'normal':'reverse'}
      );
      wheelAnim.pause();
      if(hubEl&&HUB_ON&&typeof hubEl.animate==='function'){
        hubAnim=hubEl.animate(
          [{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],
          {duration:1000,iterations:Infinity,direction:SPIN_DIR>0?'reverse':'normal'}
        );
        hubAnim.pause();
      }
      if(SHOW_TRAIL&&trail1&&trail2&&typeof trail1.animate==='function'){
        t1Anim=trail1.animate(
          [{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],
          {duration:1000,iterations:Infinity,direction:SPIN_DIR>0?'normal':'reverse'}
        );
        t1Anim.pause();
        t2Anim=trail2.animate(
          [{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],
          {duration:1000,iterations:Infinity,direction:SPIN_DIR>0?'normal':'reverse'}
        );
        t2Anim.pause();
      }
    }catch(e){
      wheelAnim=null;hubAnim=null;t1Anim=null;t2Anim=null;useWaapi=false;
    }
  }

  function setWillChange(active){
    if(state.willSpin===active)return;
    state.willSpin=active;
    var val=active?'transform':'auto';
    if(spinEl)spinEl.style.willChange=val;
    if(hubEl)hubEl.style.willChange=val;
  }

  function readAnimDeg(anim,dirSign){
    if(!anim)return 0;
    var ct=anim.currentTime;
    if(typeof ct!=='number'||!isFinite(ct))return 0;
    return ct*0.36*dirSign;
  }

  function pauseAllAnims(){
    if(wheelAnim&&wheelAnim.playState!=='paused')wheelAnim.pause();
    if(hubAnim&&hubAnim.playState!=='paused')hubAnim.pause();
    if(t1Anim&&t1Anim.playState!=='paused')t1Anim.pause();
    if(t2Anim&&t2Anim.playState!=='paused')t2Anim.pause();
    setWillChange(false);
  }

  function updateVisuals(p){
    var pct=Math.round(p*100);
    if(pctEl)pctEl.textContent=pct+'%';
    overlay.setAttribute('aria-valuenow',String(pct));
    if(ticks&&ticks.length){
      var n=ticks.length;
      for(var k=0;k<n;k++){
        var thr=(k+1)/n;
        ticks[k].setAttribute('stroke-opacity',p>=thr?'0.85':'0.10');
      }
    }
    if(reduced&&arms&&arms.length){
      for(var j=0;j<arms.length;j++){
        var idx=parseInt(arms[j].getAttribute('data-arm-idx')||'0',10);
        var armThr=(idx+0.15)/N_ARMS;
        var vis=p>=armThr||p>=0.99;
        arms[j].style.opacity=vis?'1':'0';
        arms[j].style.transform=vis?'scale(1)':'scale(0.92)';
      }
    }
    var ms=pct>=100?100:pct>=75?75:pct>=50?50:pct>=25?25:0;
    if(ms>state.lastMilestone&&liveEl){
      state.lastMilestone=ms;
      liveEl.textContent='Loading Dwarka '+ms+' percent';
    }
  }

  function applySpin(om){
    if(useWaapi&&wheelAnim){
      if(om<0.01||document.hidden||reduced){
        pauseAllAnims();
        if(trailGroup)trailGroup.style.display='none';
        return;
      }
      setWillChange(true);
      var rate=om/360;
      wheelAnim.playbackRate=rate;
      if(wheelAnim.playState!=='running')wheelAnim.play();
      if(hubAnim&&HUB_ON){
        hubAnim.playbackRate=rate*HUB_RATIO;
        if(hubAnim.playState!=='running')hubAnim.play();
      }
      if(SHOW_TRAIL&&trailGroup&&trail1&&trail2&&t1Anim&&t2Anim&&om>120){
        trailGroup.style.display='inline';
        var tScale=Math.min(1,(om-120)/280);
        var baseCt=typeof wheelAnim.currentTime==='number'?wheelAnim.currentTime:0;
        t1Anim.playbackRate=rate;
        t2Anim.playbackRate=rate;
        t1Anim.currentTime=baseCt-12*rate;
        t2Anim.currentTime=baseCt-24*rate;
        if(t1Anim.playState!=='running')t1Anim.play();
        if(t2Anim.playState!=='running')t2Anim.play();
        trail1.style.opacity=(0.22*tScale).toFixed(3);
        trail2.style.opacity=(0.10*tScale).toFixed(3);
      }else if(trailGroup){
        trailGroup.style.display='none';
        if(t1Anim&&t1Anim.playState!=='paused')t1Anim.pause();
        if(t2Anim&&t2Anim.playState!=='paused')t2Anim.pause();
      }
      return;
    }

    // rAF style fallback when Web Animations API is unavailable
    if(!spinEl)return;
    setWillChange(om>=0.01&&!reduced);
    spinEl.style.transform='rotate('+(state.angle*SPIN_DIR).toFixed(3)+'deg)';
    if(hubEl&&HUB_ON){
      hubEl.style.transform='rotate('+(-state.hubAngle*SPIN_DIR).toFixed(3)+'deg)';
    }
    if(SHOW_TRAIL&&trailGroup&&trail1&&trail2&&!reduced&&om>120){
      trailGroup.style.display='inline';
      var fs=Math.min(1,(om-120)/280);
      trail1.style.transform='rotate('+((state.angle-om*0.012)*SPIN_DIR).toFixed(3)+'deg)';
      trail2.style.transform='rotate('+((state.angle-om*0.024)*SPIN_DIR).toFixed(3)+'deg)';
      trail1.style.opacity=(0.22*fs).toFixed(3);
      trail2.style.opacity=(0.10*fs).toFixed(3);
    }else if(trailGroup){
      trailGroup.style.display='none';
    }
  }

  function onVisChange(){
    if(document.hidden){
      pauseAllAnims();
    }else{
      state.lastTs=0;
      if(!state.done&&!reduced&&state.omega>=0.01)applySpin(state.omega);
    }
  }
  document.addEventListener('visibilitychange',onVisChange);

  function tick(now){
    if(state.done)return;
    state.rafId=requestAnimationFrame(tick);
    if(document.hidden){state.lastTs=now;return;}
    var dt=state.lastTs?Math.min(0.05,Math.max(0,(now-state.lastTs)/1000)):0.016;
    state.lastTs=now;
    if(reduced){applySpin(0);return;}

    var target=(state.p<=0.0005)?0:Math.min(OMEGA_CAP,OMEGA_MAX*Math.pow(state.p,GAMMA));
    if(state.exiting){
      var el=now-state.exitStart;
      if(el<300){target=OMEGA_MAX;}
      else{
        var t=Math.min(1,(el-300)/600);
        target=OMEGA_MAX+(120-OMEGA_MAX)*t;
        if(wrapEl)wrapEl.style.transform='scale('+(1+0.08*t).toFixed(4)+')';
      }
    }

    var prev=state.omega;
    if(target===0&&prev<0.01){
      state.omega=0;
    }else{
      var alpha=1-Math.exp(-dt/TAU);
      state.omega=prev+(target-prev)*alpha;
      if(state.omega<0.01&&target===0)state.omega=0;
      if(state.omega>OMEGA_CAP)state.omega=OMEGA_CAP;
    }
    if(state.omega>0||prev>0){
      var dAng=((prev+state.omega)*0.5)*dt;
      state.angle+=dAng;
      if(HUB_ON)state.hubAngle+=dAng*HUB_RATIO;
    }
    applySpin(state.omega);
  }

  updateVisuals(state.p);
  if(heldP!==null&&heldP>0&&!reduced){
    state.omega=Math.min(OMEGA_CAP,OMEGA_MAX*Math.pow(heldP,GAMMA));
  }
  applySpin(state.omega);
  state.rafId=requestAnimationFrame(tick);

  function cleanupLoader(){
    state.done=true;
    if(state.rafId){cancelAnimationFrame(state.rafId);state.rafId=0;}
    document.removeEventListener('visibilitychange',onVisChange);
    setWillChange(false);
    try{
      if(wheelAnim)wheelAnim.cancel();
      if(hubAnim)hubAnim.cancel();
      if(t1Anim)t1Anim.cancel();
      if(t2Anim)t2Anim.cancel();
    }catch(e){}
    if(overlay.parentNode)overlay.parentNode.removeChild(overlay);
  }

  function currentWheelAngle(){
    if(reduced)return 0;
    if(useWaapi&&wheelAnim)return readAnimDeg(wheelAnim,SPIN_DIR);
    return state.angle*SPIN_DIR;
  }

  function currentHubAngle(){
    if(reduced||!HUB_ON)return 0;
    if(useWaapi&&hubAnim)return readAnimDeg(hubAnim,-SPIN_DIR);
    return -state.hubAngle*SPIN_DIR;
  }

  window.__dwarkaLoader={
    setProgress:function(p){
      if(typeof p!=='number'||!isFinite(p))return;
      var cl=Math.max(0,Math.min(1,p));
      state.p=cl;
      updateVisuals(cl);
    },
    getAngle:function(){
      return currentWheelAngle();
    },
    getState:function(){
      return{
        progress:state.p,
        angleDeg:Math.abs(currentWheelAngle()),
        wheelAngleDeg:currentWheelAngle(),
        hubAngleDeg:currentHubAngle(),
        omegaDegPerSec:state.omega,
        hubOmegaDegPerSec:HUB_ON?-(state.omega*HUB_RATIO):0,
        detailLevel:detailLevel,
        lowTier:lowTier,
        compositor:useWaapi,
        heldProgress:heldP,
        reducedMotion:reduced,
        active:!state.done&&document.body.contains(overlay)
      };
    },
    isHeld:function(){return heldP!==null;},
    showForRegen:function(){
      if(!document.body.contains(overlay)){document.body.appendChild(overlay);}
      overlay.classList.remove('is-hidden','is-reduced-exit');
      overlay.style.opacity='1';
      state.done=false;state.exiting=false;state.p=0;state.omega=0;state.lastMilestone=0;
      if(wrapEl)wrapEl.style.transform='scale(1)';
      pauseAllAnims();
      if(wheelAnim)wheelAnim.currentTime=0;
      if(hubAnim)hubAnim.currentTime=0;
      updateVisuals(0);
      if(!state.rafId)state.rafId=requestAnimationFrame(tick);
    },
    beginExit:function(onComplete){
      if(state.exiting||state.done)return;
      if(heldP!==null)return;
      state.p=1;updateVisuals(1);
      if(reduced){
        overlay.classList.add('is-reduced-exit');
        overlay.classList.add('is-hidden');
        setTimeout(function(){
          cleanupLoader();
          if(onComplete)onComplete();
        },320);
        return;
      }
      state.exiting=true;
      state.exitStart=performance.now();
      setTimeout(function(){overlay.classList.add('is-hidden');},300);
      setTimeout(function(){
        cleanupLoader();
        if(onComplete)onComplete();
      },1260);
    }
  };
})();
</script>`;

  return `${css}<div id="dwarka-loader" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Loading Dwarka"><div id="dwarka-loader-grain" aria-hidden="true"></div><div id="dwarka-chakra-stage"><div id="dwarka-chakra-wrap">${svg}</div><div id="dwarka-chakra-right"><div id="dwarka-wordmark-wrap">${wordmarkSvg}</div><p id="dwarka-chakra-pct">0%</p><noscript><p id="dwarka-loader-noscript">Dwarka, an artistic interpretation inspired by the legends of Dwarka. Enable JavaScript to explore the 3D sea-city.</p></noscript></div></div><span id="dwarka-loader-live" aria-live="polite"></span></div>${script}`;
}
