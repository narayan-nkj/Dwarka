import { DWARKA_CONFIG } from '../dwarka/config';
import { buildChakra } from './buildChakra';

/**
 * Renders the self-contained HTML/CSS/SVG + inline JS pre-paint shell injected into `index.html`
 * at build time so the Sudarshana Chakra paints immediately on #000 before any bundle loads.
 */
export function renderLoaderShellHtml(): string {
  const cfg = DWARKA_CONFIG.LOADER;
  const svg = buildChakra({
    N: cfg.arms,
    size: 640,
    detail: 3,
    MIRROR: cfg.mirror,
    ringTicks: cfg.ticks,
    includeRing: cfg.PROGRESS_RING,
    includeTrail: cfg.SPIN_TRAIL,
  });

  const css = `<style id="dwarka-loader-style">
#dwarka-loader{position:fixed;inset:0;z-index:9999;background:#000000;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;opacity:1;transition:opacity 900ms cubic-bezier(.22,1,.36,1)}
#dwarka-loader.is-reduced-exit{transition:opacity 300ms ease}
#dwarka-loader.is-hidden{opacity:0;pointer-events:none}
#dwarka-loader-grain{position:absolute;inset:0;pointer-events:none;opacity:0.055;background-repeat:repeat;background-size:128px 128px}
#dwarka-chakra-stage{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:1;padding:12px;margin-top:-2vmin}
#dwarka-chakra-wrap{--csize:min(clamp(300px,66vmin,680px),max(180px,calc(100dvh - 190px)));width:var(--csize);height:var(--csize);display:grid;place-items:center;transform:scale(1);transform-origin:center center;will-change:transform}
#dwarka-chakra-wrap svg{width:100%;height:100%;display:block;overflow:visible}
#dwarka-chakra-spin,#dwarka-chakra-trail-1,#dwarka-chakra-trail-2{transform-origin:0px 0px;will-change:transform}
#dwarka-loader .chakra-arm-anim{transform-origin:0px 0px;transition:opacity 300ms ease,transform 300ms ease}
#dwarka-chakra-text{display:flex;flex-direction:column;align-items:center;gap:4px;margin-top:3.5vmin}
#dwarka-chakra-pct{font-family:Georgia,'Times New Roman',serif;font-variant-numeric:tabular-nums;font-size:clamp(28px,4vw,36px);line-height:1.1;color:#F5E6B8;letter-spacing:0.02em;margin:0;text-align:center}
#dwarka-chakra-cap{font-family:'Noto Serif Devanagari','Kohinoor Devanagari','Nirmala UI',Georgia,serif;font-size:11px;line-height:1.3;letter-spacing:0.24em;text-transform:uppercase;color:rgba(227,162,26,0.78);margin:0;text-align:center}
#dwarka-loader .chakra-tick{transition:stroke-opacity 120ms ease}
#dwarka-loader-noscript{margin-top:8px;font-family:Georgia,serif;font-size:13px;color:#F5E6B8;opacity:.85;text-align:center}
#dwarka-loader-live{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
</style>`;

  const script = `<script>
(function(){
  var overlay=document.getElementById('dwarka-loader');
  if(!overlay)return;
  var spinEl=document.getElementById('dwarka-chakra-spin');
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
  var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var params=new URLSearchParams(window.location.search||'');
  var holdParam=params.get('loader');
  var heldP=null;
  if(holdParam&&holdParam.indexOf('hold:')===0){
    var v=parseFloat(holdParam.slice(5));
    if(isFinite(v))heldP=Math.max(0,Math.min(1,v));
  }

  // Static pre-rasterized monochrome film grain canvas (runs once)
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
  var SHOW_TRAIL=${cfg.SPIN_TRAIL ? 'true' : 'false'};
  var state={
    p:heldP!==null?heldP:0,
    angle:0,
    omega:0,
    lastTs:0,
    exiting:false,
    exitStart:0,
    exitPhase:0,
    done:false,
    rafId:0,
    lastMilestone:0
  };

  function updateVisuals(p){
    var pct=Math.round(p*100);
    if(pctEl)pctEl.textContent=pct+'%';
    overlay.setAttribute('aria-valuenow',String(pct));
    if(ticks&&ticks.length){
      var n=ticks.length;
      for(var k=0;k<n;k++){
        var thr=(k+1)/n;
        ticks[k].setAttribute('stroke-opacity',p>=thr?'0.9':'0.12');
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

  function applyTransform(ang,om){
    if(!spinEl)return;
    var signedAng=ang*SPIN_DIR;
    spinEl.style.transform='rotate('+signedAng.toFixed(3)+'deg)';
    if(SHOW_TRAIL&&trailGroup&&trail1&&trail2&&!reduced&&om>120){
      trailGroup.style.display='inline';
      var tScale=Math.min(1,(om-120)/280);
      trail1.style.transform='rotate('+((ang-om*0.012)*SPIN_DIR).toFixed(3)+'deg)';
      trail2.style.transform='rotate('+((ang-om*0.024)*SPIN_DIR).toFixed(3)+'deg)';
      trail1.style.opacity=(0.22*tScale).toFixed(3);
      trail2.style.opacity=(0.10*tScale).toFixed(3);
    }else if(trailGroup){
      trailGroup.style.display='none';
    }
  }

  function tick(now){
    if(state.done)return;
    state.rafId=requestAnimationFrame(tick);
    if(document.hidden){state.lastTs=now;return;}
    var dt=state.lastTs?Math.min(0.05,Math.max(0,(now-state.lastTs)/1000)):0.016;
    state.lastTs=now;
    if(reduced){applyTransform(0,0);return;}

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
      state.angle+=((prev+state.omega)*0.5)*dt;
    }
    applyTransform(state.angle,state.omega);
  }

  updateVisuals(state.p);
  if(heldP!==null&&heldP>0&&!reduced){
    state.omega=Math.min(OMEGA_CAP,OMEGA_MAX*Math.pow(heldP,GAMMA));
  }
  state.rafId=requestAnimationFrame(tick);

  window.__dwarkaLoader={
    setProgress:function(p){
      if(typeof p!=='number'||!isFinite(p))return;
      var cl=Math.max(0,Math.min(1,p));
      state.p=cl;
      updateVisuals(cl);
    },
    getState:function(){
      return{
        progress:state.p,
        angleDeg:state.angle,
        omegaDegPerSec:state.omega,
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
          state.done=true;cancelAnimationFrame(state.rafId);state.rafId=0;
          if(overlay.parentNode)overlay.parentNode.removeChild(overlay);
          if(onComplete)onComplete();
        },320);
        return;
      }
      state.exiting=true;
      state.exitStart=performance.now();
      setTimeout(function(){overlay.classList.add('is-hidden');},300);
      setTimeout(function(){
        state.done=true;cancelAnimationFrame(state.rafId);state.rafId=0;
        if(overlay.parentNode)overlay.parentNode.removeChild(overlay);
        if(onComplete)onComplete();
      },1260);
    }
  };
})();
</script>`;

  return `${css}<div id="dwarka-loader" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Loading Dwarka"><div id="dwarka-loader-grain" aria-hidden="true"></div><div id="dwarka-chakra-stage"><div id="dwarka-chakra-wrap">${svg}</div><div id="dwarka-chakra-text"><p id="dwarka-chakra-pct">0%</p><p id="dwarka-chakra-cap">द्वारका · DWARKA</p></div><noscript><p id="dwarka-loader-noscript">Dwarka, an artistic interpretation inspired by the legends of Dwarka. Enable JavaScript to explore the 3D sea-city.</p></noscript></div><span id="dwarka-loader-live" aria-live="polite"></span></div>${script}`;
}
