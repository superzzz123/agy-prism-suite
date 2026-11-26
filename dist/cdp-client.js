"use strict";(()=>{var yt=class{constructor(e,s){this.container=e;let a=`flask-clip-${s}`,t=`flask-grad-${s}`;e.innerHTML=`
      <svg class="flask-svg" viewBox="0 0 110 124" aria-hidden="true">
        <defs>
          <clipPath id="${a}">
            <path d="M44 28 L44 50 L17 104 Q14 111 22 112 L88 112 Q96 111 93 104 L66 50 L66 28 Z" />
          </clipPath>
          <linearGradient id="${t}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--flask-accent, #7be8c7)" stop-opacity="0.92" />
            <stop offset="100%" stop-color="var(--flask-color, #3cc69e)" stop-opacity="0.96" />
          </linearGradient>
        </defs>
        <g class="flask-steam-layer"></g>
        <g clip-path="url(#${a})">
          <path class="flask-wave-back" fill="var(--flask-accent, #7be8c7)" opacity="0.34" d="" />
          <path class="flask-wave-front" fill="url(#${t})" d="" />
          <g class="flask-bubble-layer"></g>
        </g>
        <path class="flask-outline" d="M40 24 L70 24 M44 24 L44 50 L16 105 Q13 113 22 114 L88 114 Q97 113 94 105 L66 50 L66 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        <path class="flask-gloss" d="M47 54 L27 98" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-linecap="round" />
      </svg>
    `,this.wavePath=e.querySelector(".flask-wave-front"),this.waveBackPath=e.querySelector(".flask-wave-back"),this.bubbleGroup=e.querySelector(".flask-bubble-layer"),this.steamGroup=e.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(e){this.animated=e,e?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(e,s=0){if(this.state={...this.state,...e},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+s+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(e=.85){this.energy=Math.min(1.6,this.energy+e);for(let s=0;s<4;s++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let e=this.container.getBoundingClientRect();return{x:e.left+e.width*.5,y:e.top+e.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=a=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let t=Math.min(.05,(a-e)/1e3);e=a,this.step(t),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(s):this.rafId=null};this.rafId=requestAnimationFrame(s)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(e){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,e*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,e)),this.phase+=e*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<18&&Math.random()<this.state.bubbleRate*.45&&this.bubbles.push({x:28+Math.random()*54,y:110,r:1.2+Math.random()*2.1,vy:18+Math.random()*26+this.state.agitation*20,alpha:.45+Math.random()*.4});let s=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(a=>(a.y-=a.vy*e,a.x+=Math.sin(this.phase+a.y*.15)*6*e,a.y>s+2)),this.state.steamRate>.05&&this.puffs.length<16&&Math.random()<this.state.steamRate*.5&&this.puffs.push({x:55+(Math.random()-.5)*14,y:23,vx:(Math.random()-.5)*14,vy:18+Math.random()*18,r:3.5+Math.random()*4.5,alpha:.55+Math.random()*.3}),this.puffs=this.puffs.filter(a=>(a.x+=a.vx*e,a.y-=a.vy*e,a.r+=7*e,a.alpha-=.48*e,a.alpha>.02&&a.y>-18)),this.drawFrame(s)}drawFrame(e){let s=e||112-this.currentLevel*64,a=1.4+this.energy*3.2+this.state.agitation*2.2,t=(o,i)=>{let r=[];for(let l=10;l<=100;l+=6){let d=s+Math.sin(l*.095+this.phase+o)*a*i+Math.cos(l*.17-this.phase*.7+o)*(a*.42*i);r.push(`${l===10?"M":"L"} ${l.toFixed(1)} ${d.toFixed(1)}`)}return r.push("L 100 116 L 10 116 Z"),r.join(" ")};this.wavePath.setAttribute("d",t(0,1)),this.waveBackPath.setAttribute("d",t(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(o=>`<circle cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="${o.r.toFixed(1)}" fill="rgba(255,255,255,${o.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(o=>`<circle cx="${o.x.toFixed(1)}" cy="${o.y.toFixed(1)}" r="${o.r.toFixed(1)}" fill="rgba(236,242,250,${o.alpha.toFixed(2)})" />`).join("")}},$t=class{constructor(e,s){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=s?.isDark??this.detectDark(),e.style.cursor="pointer",e.addEventListener("click",this.onClick),e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};onMove=e=>{if(!this.animated)return;let s=this.canvas.getBoundingClientRect();if(s.width<=0)return;let a=((e.clientX-s.left)/s.width-.5)*2;this.targetTilt=Math.max(-1,Math.min(1,a))*.22,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.targetTilt=0,this.wake()};detectDark(){let e=document.documentElement,s=e.getAttribute("data-theme");return e.classList.contains("dark")||s==="dark"||s==="obsidian"?!0:!(e.classList.contains("light")||s==="light"||s==="crystal")}setTheme(e){this.isDark=e,this.render()}setPercent(e,s){let a=Math.max(0,Math.min(100,e)),t=Math.abs(a-this.targetPct);if(this.targetPct=a,this.animated=s,this.initialized?this.energy=Math.min(1.3,this.energy+(t>1?.55:.22)):(this.initialized=!0,this.currentPct=a,this.energy=s?.68:0),!s){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<5&&a>6&&this.spawnBubbles(5),this.render(),this.wake()}ripple(e=.65,s=3){this.animated&&(this.energy=Math.min(1.5,this.energy+e),this.tiltVel+=(Math.random()>.5?1:-1)*e*1.4,this.currentPct>4&&this.spawnBubbles(s),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave)}spawnBubbles(e){let s=this.canvas.clientWidth||72,a=this.canvas.clientHeight||136,t=Math.max(28,s-22),o=(s-t)/2,i=a-10;for(let r=0;r<e&&!(this.bubbles.length>=18);r++)this.bubbles.push({x:o+7+Math.random()*Math.max(8,t-14),y:i-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*5.2);let o=this.currentPct>1?.14:.05;this.energy=Math.max(o,this.energy*Math.pow(.32,t));let i=(this.targetTilt-this.tilt)*28;this.tiltVel=(this.tiltVel+i*t)*Math.pow(.14,t),this.tilt+=this.tiltVel*t,this.phase+=t*(2.1+this.energy*3.4);let r=this.canvas.clientHeight||136,l=14,d=r-10,c=Math.max(40,d-l),b=Math.max(.03,Math.min(.95,this.currentPct/100)),f=d-c*b;this.currentPct>8&&this.bubbles.length<10&&Math.random()<t*(1.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(g=>(g.y-=(g.vy+this.energy*14)*t,g.x+=Math.sin(this.phase*1.4+g.phase)*7*t,g.y>f+3)),this.render(),this.currentPct>1||Math.abs(this.targetPct-this.currentPct)>.12||this.energy>.08?this.rafId=requestAnimationFrame(s):this.rafId=null};this.rafId=requestAnimationFrame(s)}pickPalette(e){return e>=80?{top:"#fda4af",mid:"#f43f5e",bottom:"#be123c",backWave:"rgba(251, 113, 133, 0.36)",meniscus:"rgba(255, 228, 230, 0.92)",halo:"rgba(244, 63, 94, 0.34)"}:e>=58?{top:"#fde68a",mid:"#f59e0b",bottom:"#d97706",backWave:"rgba(251, 191, 36, 0.34)",meniscus:"rgba(254, 249, 195, 0.92)",halo:"rgba(245, 158, 11, 0.30)"}:{top:"#5eead4",mid:"#14b8a6",bottom:"#0284c7",backWave:"rgba(56, 189, 248, 0.32)",meniscus:"rgba(204, 251, 241, 0.94)",halo:"rgba(20, 184, 166, 0.30)"}}traceTestTube(e,s,a,t,o){let i=t/2,r=Math.max(a+8,o-i);e.beginPath(),e.moveTo(s,a),e.lineTo(s,r),e.arc(s+i,r,i,Math.PI,0,!0),e.lineTo(s+t,a),e.closePath()}render(){let e=Math.min(2,window.devicePixelRatio||1),s=this.canvas.clientWidth||72,a=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(s*e)||this.canvas.height!==Math.round(a*e))&&(this.canvas.width=Math.round(s*e),this.canvas.height=Math.round(a*e));let t=this.ctx;t.save(),t.scale(e,e),t.clearRect(0,0,s,a);let o=Math.max(30,Math.min(s-20,48)),i=(s-o)/2,r=i+o,l=14,d=a-10,c=Math.max(40,d-l),b=s/2,f=this.pickPalette(this.currentPct),g=Math.max(.03,Math.min(.95,this.currentPct/100)),S=d-c*g,x=t.createRadialGradient(b,Math.max(S+12,d-o*.45),2,b,d-o*.3,o*.95);x.addColorStop(0,f.halo),x.addColorStop(1,"rgba(0, 0, 0, 0)"),t.save(),t.globalAlpha=this.isDark?.95:.45,t.fillStyle=x,t.fillRect(0,0,s,a),t.restore(),this.traceTestTube(t,i,l,o,d),t.save(),t.clip();let h=t.createLinearGradient(i,0,r,0);this.isDark?(h.addColorStop(0,"rgba(255, 255, 255, 0.08)"),h.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),h.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),h.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(h.addColorStop(0,"rgba(255, 255, 255, 0.92)"),h.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),h.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),h.addColorStop(1,"rgba(255, 255, 255, 0.88)")),t.fillStyle=h,t.fillRect(i-2,l-2,o+4,c+6);let M=1.5+this.energy*3.1,p=P=>(P-b)*this.tilt;t.beginPath(),t.moveTo(i-2,d+4);for(let P=i-2;P<=r+2;P+=2.5){let U=S-1.2+p(P)*-.65+Math.sin(P*.13+this.phase+1.8)*(M*.72);t.lineTo(P,U)}t.lineTo(r+2,d+4),t.closePath(),t.fillStyle=f.backWave,t.fill();let m=t.createLinearGradient(0,S-4,0,d);m.addColorStop(0,f.top),m.addColorStop(.42,f.mid),m.addColorStop(1,f.bottom);let $=[];t.beginPath(),t.moveTo(i-2,d+4);for(let P=i-2;P<=r+2;P+=2){let U=S+p(P)+Math.sin(P*.115+this.phase)*M+Math.cos(P*.21-this.phase*.72)*(M*.34);$.push({x:P,y:U}),t.lineTo(P,U)}t.lineTo(r+2,d+4),t.closePath(),t.fillStyle=m,t.fill();let v=t.createRadialGradient(b-2,d-7,1,b,d-6,o*.56);if(v.addColorStop(0,"rgba(255, 255, 255, 0.34)"),v.addColorStop(1,"rgba(255, 255, 255, 0)"),t.fillStyle=v,t.fillRect(i,d-o,o,o),$.length>2){t.beginPath(),t.moveTo($[0].x,$[0].y+.4);for(let P=1;P<$.length;P++)t.lineTo($[P].x,$[P].y+.4);t.strokeStyle=f.meniscus,t.lineWidth=1.65,t.stroke()}for(let P of this.bubbles)t.beginPath(),t.arc(P.x,P.y,P.r,0,Math.PI*2),t.fillStyle=`rgba(255, 255, 255, ${(P.alpha*.42).toFixed(2)})`,t.fill(),t.strokeStyle=`rgba(255, 255, 255, ${P.alpha.toFixed(2)})`,t.lineWidth=.8,t.stroke();let B=t.createLinearGradient(i+3,0,i+13,0);B.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),B.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),B.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=B,t.fillRect(i+3,l+4,10,c-12),t.beginPath(),t.moveTo(r-4.2,l+6),t.lineTo(r-4.2,d-o*.48),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",t.lineWidth=1.15,t.lineCap="round",t.stroke(),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",t.lineWidth=1;for(let P of[.25,.5,.75]){let U=Math.round(d-c*P)+.5,Q=P===.5?9:5.5;t.beginPath(),t.moveTo(r-Q-2,U),t.lineTo(r-2,U),t.stroke()}t.restore(),this.traceTestTube(t,i,l,o,d),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",t.lineWidth=1.45,t.stroke();let q=o+7,G=b-q/2;t.beginPath(),t.roundRect(G,l-4.5,q,5.5,2.8);let R=t.createLinearGradient(G,0,G+q,0);this.isDark?(R.addColorStop(0,"rgba(226, 232, 240, 0.32)"),R.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),R.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),R.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(R.addColorStop(0,"rgba(148, 163, 184, 0.38)"),R.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),R.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),R.addColorStop(1,"rgba(148, 163, 184, 0.42)")),t.fillStyle=R,t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",t.lineWidth=1,t.stroke();let Z=`${Math.round(this.currentPct)}%`;t.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let O=t.measureText(Z).width,w=Math.max(30,O+9),z=17,_=l+c*.46-z/2;t.beginPath(),t.roundRect(b-w/2,_,w,z,8.5),t.fillStyle=this.isDark?"rgba(11, 14, 22, 0.64)":"rgba(255, 255, 255, 0.82)",t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",t.lineWidth=.85,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(Z,b,_+z/2+.5),t.restore()}};var St=[{id:"vial",label:"\u5149\u5B66\u8BD5\u7BA1",short:"\u8BD5\u7BA1",desc:"\u787C\u7845\u5706\u5E95\u73BB\u7483\u8BD5\u7BA1\u4E0E\u5B9E\u65F6\u6DB2\u9762\u6CE2\u52A8"},{id:"orb",label:"\u6D41\u4F53\u6C34\u6676\u7403",short:"\u6C34\u7403",desc:"\u7403\u5F62\u73BB\u7483\u7F69\u5185\u53CC\u5C42\u6D41\u4F53\u6CE2\u4E0E\u7126\u6563\u5149\u6655"},{id:"grid",label:"10\xD710 \u6676\u683C",short:"\u6676\u683C",desc:"100 \u9897\u5206\u7C7B\u5206\u8272\u53D1\u5149\u5FAE\u6676\u683C\uFF0C\u6BCF\u683C\u4EE3\u8868 1%"},{id:"gauge",label:"\u7CBE\u5BC6\u4EEA\u8868\u5F27",short:"\u4EEA\u8868",desc:"240\xB0 \u523B\u5EA6\u4EEA\u8868\u76D8\u4E0E 60%/80% \u8B66\u6212\u533A\u5F27"},{id:"prism",label:"\u68F1\u955C\u80FD\u91CF\u67F1",short:"\u68F1\u955C",desc:"12 \u8282\u591A\u9762\u4F53\u5207\u9762\u5206\u6BB5\u6298\u5C04\u80FD\u91CF\u67F1"},{id:"rings",label:"\u540C\u5FC3\u53CC\u73AF",short:"\u53CC\u73AF",desc:"\u5916\u73AF\u4E0A\u4E0B\u6587\u5206\u7C7B\u5360\u6BD4 + \u5185\u73AF\u7F13\u5B58\u547D\u4E2D\u7387"},{id:"hourglass",label:"\u6298\u5149\u6C99\u6F0F",short:"\u6C99\u6F0F",desc:"\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\u4E0E\u4E0B\u8154\u5DF2\u5360\u5FAE\u5149\u6D41\u6C99"}],kt=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function tt(n,e,s){return Math.max(e,Math.min(s,n))}function qt(n){return String(n).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Gt(n){let e=Math.abs(n);return e>=1e6?`${(e/1e6).toFixed(1)}M`:e>=1e3?`${(e/1e3).toFixed(1)}K`:`${Math.round(e)}`}function ht(n){return n>=80?{top:"#fda4af",mid:"#f43f5e",bottom:"#be123c",glow:"rgba(244, 63, 94, 0.36)",rim:"#ffe4e6",accent:"#fb7185",statusText:"\u4E34\u754C"}:n>=60?{top:"#fde68a",mid:"#f59e0b",bottom:"#b45309",glow:"rgba(245, 158, 11, 0.34)",rim:"#fef3c7",accent:"#fbbf24",statusText:"\u504F\u9AD8"}:{top:"#67e8f9",mid:"#14b8a6",bottom:"#0284c7",glow:"rgba(20, 184, 166, 0.32)",rim:"#cffafe",accent:"#2dd4bf",statusText:"\u5145\u88D5"}}var Pt=class{constructor(e,s){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=s,e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.35;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];isDark;animated=!0;destroyed=!1;onMove=e=>{if(!this.animated)return;let s=this.canvas.getBoundingClientRect();if(s.width<=0)return;let a=((e.clientX-s.left)/s.width-.5)*2;this.targetTilt=tt(a,-1,1)*.24,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.targetTilt=0,this.wake()};onClick=()=>{this.animated&&(this.energy=Math.min(1.4,this.energy+.8),this.tiltVel+=(Math.random()>.5?1:-1)*1.4,this.spawnBubbles(5),this.wake())};update(e,s,a){this.isDark=s;let t=tt(e,0,100);if(this.targetPct=t,this.animated=a,this.initialized?this.energy=Math.min(1.2,this.energy+.25):(this.initialized=!0,this.currentPct=t,this.energy=a?.65:0),!a){this.currentPct=t,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<6&&t>6&&this.spawnBubbles(6),this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick)}spawnBubbles(e){for(let s=0;s<e&&!(this.bubbles.length>=16);s++)this.bubbles.push({x:34+Math.random()*44,y:88-Math.random()*14,r:1+Math.random()*1.8,vy:14+Math.random()*20,phase:Math.random()*Math.PI*2,alpha:.4+Math.random()*.45})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.step(t),this.render(),this.rafId=requestAnimationFrame(s)};this.rafId=requestAnimationFrame(s)}step(e){this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6.5),this.phase+=e*(2.6+this.energy*2.2),this.energy=Math.max(.18,this.energy*Math.exp(-e*1.3));let s=(this.targetTilt-this.tilt)*26-this.tiltVel*5.2;this.tiltVel+=s*e,this.tilt+=this.tiltVel*e;let a=44,t=56,o=tt(this.currentPct/100,0,1),i=t+a-o*(a*2);for(let r=this.bubbles.length-1;r>=0;r--){let l=this.bubbles[r];l.y-=l.vy*e,l.x+=Math.sin(this.phase*1.5+l.phase)*5*e,(l.y<i+4||l.y<t-a+4)&&this.bubbles.splice(r,1)}this.currentPct>8&&this.bubbles.length<7&&Math.random()<e*2.5&&this.spawnBubbles(1)}render(){let a=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(112*a)||this.canvas.height!==Math.round(112*a))&&(this.canvas.width=Math.round(112*a),this.canvas.height=Math.round(112*a));let t=this.ctx;t.setTransform(a,0,0,a,0,0),t.clearRect(0,0,112,112);let o=112/2,i=112/2,r=45,l=ht(this.currentPct),d=tt(this.currentPct/100,0,1),c=t.createRadialGradient(o,i+r-4,4,o,i+r-2,r*.9);c.addColorStop(0,l.glow),c.addColorStop(1,"rgba(0,0,0,0)"),t.fillStyle=c,t.beginPath(),t.ellipse(o,i+r+1,r*.78,8,0,0,Math.PI*2),t.fill();let b=t.createRadialGradient(o-12,i-14,6,o,i,r);this.isDark?(b.addColorStop(0,"rgba(255,255,255,0.08)"),b.addColorStop(.7,"rgba(15,23,42,0.48)"),b.addColorStop(1,"rgba(2,6,23,0.72)")):(b.addColorStop(0,"rgba(255,255,255,0.96)"),b.addColorStop(.7,"rgba(226,232,240,0.52)"),b.addColorStop(1,"rgba(148,163,184,0.28)")),t.beginPath(),t.arc(o,i,r,0,Math.PI*2),t.fillStyle=b,t.fill(),t.save(),t.beginPath(),t.arc(o,i,r-1.5,0,Math.PI*2),t.clip();let f=i+r-2-d*(r*2-4),g=this.animated?(1.8+this.energy*2.4)*Math.sin(Math.min(1,d*2.2)*Math.PI*.5):.8,S=(m,$,v,B)=>{t.beginPath(),t.moveTo(o-r-4,i+r+6);for(let q=o-r-2;q<=o+r+2;q+=3){let G=(q-o)/r,R=G*this.tilt*14,Z=Math.sin(G*3.4+this.phase+m)*g*$+Math.cos(G*5.6-this.phase*.72+m)*g*.38*$,O=f+B+R+Z;t.lineTo(q,O)}t.lineTo(o+r+4,i+r+6),t.closePath(),t.fillStyle=v,t.fill()};if(d>.005){S(1.9,.75,this.isDark?"rgba(255,255,255,0.16)":"rgba(148,163,184,0.26)",-1.5);let m=t.createLinearGradient(o,f-4,o,i+r);m.addColorStop(0,l.top),m.addColorStop(.42,l.mid),m.addColorStop(1,l.bottom),S(0,1,m,0),t.beginPath();for(let v=o-r;v<=o+r;v+=3){let B=(v-o)/r,q=B*this.tilt*14,G=Math.sin(B*3.4+this.phase)*g+Math.cos(B*5.6-this.phase*.72)*g*.38,R=f+q+G;v===o-r?t.moveTo(v,R):t.lineTo(v,R)}t.strokeStyle=l.rim,t.globalAlpha=.72,t.lineWidth=1.4,t.stroke(),t.globalAlpha=1;let $=t.createRadialGradient(o,i+r-8,2,o,i+r-6,r*.56);$.addColorStop(0,"rgba(255,255,255,0.42)"),$.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=$,t.beginPath(),t.ellipse(o,i+r-8,r*.45,7,0,0,Math.PI*2),t.fill();for(let v of this.bubbles)t.beginPath(),t.arc(v.x,v.y,v.r,0,Math.PI*2),t.fillStyle=`rgba(255,255,255,${v.alpha.toFixed(2)})`,t.fill()}t.restore(),t.save(),t.beginPath(),t.arc(o,i,r-3.5,Math.PI*1.08,Math.PI*1.46),t.strokeStyle=this.isDark?"rgba(255,255,255,0.46)":"rgba(255,255,255,0.92)",t.lineWidth=3,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(o,i,r-4,Math.PI*.14,Math.PI*.38),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(255,255,255,0.52)",t.lineWidth=1.4,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(o,i,r,0,Math.PI*2),t.strokeStyle=this.isDark?"rgba(255,255,255,0.22)":"rgba(100,116,139,0.34)",t.lineWidth=1.4,t.stroke();let x=46,h=22,M=o-x/2,p=i-h/2;t.beginPath(),t.roundRect(M,p,x,h,11),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.72)":"rgba(255, 255, 255, 0.84)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.18)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 12px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,o,i+.5),t.restore()}},Ht=class{constructor(e,s){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=s,this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;grains=[];isDark;animated=!0;destroyed=!1;update(e,s,a){this.isDark=s;let t=tt(e,0,100);if(this.targetPct=t,this.animated=a,this.initialized||(this.initialized=!0,this.currentPct=t),!a){this.currentPct=t,this.grains=[],this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop()}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.step(t),this.render(),this.rafId=requestAnimationFrame(s)};this.rafId=requestAnimationFrame(s)}step(e){this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6);let s=58,a=tt(this.currentPct/100,0,1),t=104-Math.sqrt(a)*38;a<.99&&this.grains.length<11&&Math.random()<e*16&&this.grains.push({y:s,xOff:(Math.random()-.5)*2.2,vy:38+Math.random()*26,r:.9+Math.random()*.7,alpha:.65+Math.random()*.35});for(let o=this.grains.length-1;o>=0;o--){let i=this.grains[o];i.y+=i.vy*e,i.y>=t&&this.grains.splice(o,1)}}render(){let a=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(108*a)||this.canvas.height!==Math.round(116*a))&&(this.canvas.width=Math.round(108*a),this.canvas.height=Math.round(116*a));let t=this.ctx;t.setTransform(a,0,0,a,0,0),t.clearRect(0,0,108,116);let o=108/2,i=12,r=58,l=104,d=30,c=3.2,b=tt(this.currentPct/100,0,1),f=1-b,g=ht(this.currentPct),S=()=>{t.beginPath(),t.moveTo(o-d,i),t.lineTo(o+d,i),t.bezierCurveTo(o+d,i+22,o+c,r-12,o+c,r),t.lineTo(o-c,r),t.bezierCurveTo(o-c,r-12,o-d,i+22,o-d,i),t.closePath()},x=()=>{t.beginPath(),t.moveTo(o-c,r),t.lineTo(o+c,r),t.bezierCurveTo(o+c,r+12,o+d,l-22,o+d,l),t.lineTo(o-d,l),t.bezierCurveTo(o-d,l-22,o-c,r+12,o-c,r),t.closePath()},h=this.isDark?"rgba(255,255,255,0.045)":"rgba(241,245,249,0.72)";if(S(),t.fillStyle=h,t.fill(),x(),t.fillStyle=h,t.fill(),f>.01){t.save(),S(),t.clip();let m=Math.pow(f,.72)*(r-i-4),$=r-m,v=t.createLinearGradient(o,$,o,r);v.addColorStop(0,this.isDark?"rgba(148,163,184,0.44)":"rgba(148,163,184,0.52)"),v.addColorStop(1,this.isDark?"rgba(100,116,139,0.22)":"rgba(100,116,139,0.26)"),t.beginPath(),t.moveTo(o-d,$),t.quadraticCurveTo(o,$+3.5,o+d,$),t.lineTo(o+d,r),t.lineTo(o-d,r),t.closePath(),t.fillStyle=v,t.fill(),t.restore()}if(t.save(),x(),t.clip(),b>.01){let m=Math.sqrt(b)*(l-r-4),$=l-m,v=l-m*.56,B=t.createLinearGradient(o,$,o,l);B.addColorStop(0,g.top),B.addColorStop(.5,g.mid),B.addColorStop(1,g.bottom),t.beginPath(),t.moveTo(o-d-2,l+2),t.lineTo(o-d-2,v),t.quadraticCurveTo(o,$-4,o+d+2,v),t.lineTo(o+d+2,l+2),t.closePath(),t.fillStyle=B,t.fill(),t.beginPath(),t.moveTo(o-12,v+1),t.quadraticCurveTo(o,$-2,o+12,v+1),t.strokeStyle=g.rim,t.globalAlpha=.65,t.lineWidth=1.2,t.stroke(),t.globalAlpha=1}if(b<.99){let m=l-Math.sqrt(b)*(l-r-6);t.strokeStyle=g.top,t.globalAlpha=.34,t.lineWidth=1.1,t.beginPath(),t.moveTo(o,r),t.lineTo(o,m),t.stroke(),t.globalAlpha=1;for(let $ of this.grains)t.beginPath(),t.arc(o+$.xOff,$.y,$.r,0,Math.PI*2),t.fillStyle=g.top,t.globalAlpha=$.alpha,t.fill();t.globalAlpha=1}t.restore();let M=this.isDark?"rgba(255,255,255,0.24)":"rgba(100,116,139,0.38)";S(),t.strokeStyle=M,t.lineWidth=1.3,t.stroke(),x(),t.stroke();let p=t.createLinearGradient(o-d-5,0,o+d+5,0);this.isDark?(p.addColorStop(0,"#475569"),p.addColorStop(.5,"#cbd5e1"),p.addColorStop(1,"#475569")):(p.addColorStop(0,"#94a3b8"),p.addColorStop(.5,"#e2e8f0"),p.addColorStop(1,"#94a3b8")),t.fillStyle=p,t.beginPath(),t.roundRect(o-d-4,i-4,(d+4)*2,4,2),t.roundRect(o-d-4,l,(d+4)*2,4,2),t.fill(),t.beginPath(),t.roundRect(o-21,r-9,42,18,9),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.84)":"rgba(255, 255, 255, 0.90)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(148,163,184,0.32)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,o,r+.4)}};function ne(n){let e=tt(n.pct,0,100),s=Math.round(e),a=ht(e),t=n.categories,o=n.maxTokens||1,i=[];if(t.length>0&&s>0)for(let d=0;d<t.length;d++){let c=t[d],b=Math.max(1,Math.round(c.tokens/o*100)),f=kt[d%kt.length];for(let g=0;g<b&&i.length<s;g++)i.push({col:f,tip:`${c.label} \xB7 ${Gt(c.tokens)} (${c.percent}%)`})}for(;i.length<s;)i.push({col:a.mid,tip:`\u5DF2\u5360\u7528 ${Math.round(e)}%`});let r=n.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-grid-box" title="10\xD710 \u5149\u5B66\u6676\u683C \xB7 \u6BCF\u683C\u4EE3\u8868 1% \u4E0A\u4E0B\u6587">
      <div class="cviz-grid-10">${Array.from({length:100},(d,c)=>{let b=c<s,f=b&&c===s-1,g=b?i[c].col:r,S=b?i[c].tip:`\u7A7A\u95F2\u683C #${c+1}`,x=f?`box-shadow:0 0 6px ${i[c].col};`:"";return`<span class="cviz-cell${f?" is-pulse":""}" style="background:${g};${x}" title="${qt(S)}"></span>`}).join("")}</div>
      <div class="cviz-mini-foot">
        <span style="color:${a.accent};font-weight:700;">${Math.round(e)}%</span>
        <span>${s}/100 \u683C</span>
      </div>
    </div>
  `}function gt(n,e,s,a){let t=(a-90)*Math.PI/180;return{x:n+s*Math.cos(t),y:e+s*Math.sin(t)}}function wt(n,e,s,a,t){let o=gt(n,e,s,a),i=gt(n,e,s,t),l=t-a>180?1:0;return`M ${o.x.toFixed(2)} ${o.y.toFixed(2)} A ${s} ${s} 0 ${l} 1 ${i.x.toFixed(2)} ${i.y.toFixed(2)}`}function oe(n){let e=tt(n.pct,0,100),s=ht(e),a=56,t=60,o=42,i=-120,r=240,l=i+e/100*r,d=n.isDark?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)",c=n.isDark?"rgba(255,255,255,0.22)":"rgba(15,23,42,0.22)",b=n.isDark?"#f8fafc":"#0f172a",f=n.isDark?"#989fae":"#64748b",g=Array.from({length:21},(x,h)=>{let M=i+h/20*r,p=h%5===0||h===12||h===16,m=gt(a,t,o-(p?9.5:7),M),$=gt(a,t,o-4.5,M),v=h===16?"#fb7185":h===12?"#fbbf24":c;return`<line x1="${m.x.toFixed(1)}" y1="${m.y.toFixed(1)}" x2="${$.x.toFixed(1)}" y2="${$.y.toFixed(1)}" stroke="${v}" stroke-width="${p?1.3:.8}" stroke-linecap="round" />`}).join(""),S=gt(a,t,o,Math.max(i+2,l));return`
    <svg class="cviz-svg" viewBox="0 0 112 110" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${s.bottom}" />
          <stop offset="55%" stop-color="${s.mid}" />
          <stop offset="100%" stop-color="${s.top}" />
        </linearGradient>
      </defs>
      <path d="${wt(a,t,o,i,i+r)}" fill="none" stroke="${d}" stroke-width="7.5" stroke-linecap="round" />
      <path d="${wt(a,t,o,i+r*.6,i+r*.8)}" fill="none" stroke="rgba(245,158,11,0.24)" stroke-width="7.5" />
      <path d="${wt(a,t,o,i+r*.8,i+r)}" fill="none" stroke="rgba(244,63,94,0.28)" stroke-width="7.5" stroke-linecap="round" />
      ${g}
      ${e>.5?`<path d="${wt(a,t,o,i,Math.max(i+2,l))}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="7.5" stroke-linecap="round" />`:""}
      ${e>.5?`<circle cx="${S.x.toFixed(1)}" cy="${S.y.toFixed(1)}" r="4.2" fill="${s.rim}" stroke="${s.mid}" stroke-width="1.8" />`:""}
      <text x="${a}" y="${t+1}" text-anchor="middle" fill="${b}" font-size="18" font-weight="700">${Math.round(e)}%</text>
      <text x="${a}" y="${t+16}" text-anchor="middle" fill="${s.accent}" font-size="9" font-weight="600">${s.statusText}</text>
      <text x="19" y="99" text-anchor="middle" fill="${f}" font-size="8">0</text>
      <text x="93" y="99" text-anchor="middle" fill="${f}" font-size="8">100</text>
    </svg>
  `}function ie(n){let e=tt(n.pct,0,100),s=12,a=Math.round(e/100*s),t=ht(e),o=n.isDark?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",i=["#06b6d4","#14b8a6","#10b981","#22c55e","#38bdf8","#60a5fa","#818cf8","#a78bfa","#f59e0b","#fb923c","#f43f5e","#e11d48"];return`
    <div class="cviz-prism-wrap" title="12 \u8282\u5149\u5B66\u68F1\u955C\u5207\u9762\u80FD\u91CF\u67F1">
      <div class="cviz-prism-col">${Array.from({length:s},(l,d)=>{let c=s-1-d,b=c<a,f=b&&c===a-1,g=i[c],S=b?`background:linear-gradient(90deg, ${g}, ${g}cc);box-shadow:inset 0 1px 0 rgba(255,255,255,0.45)${f?`, 0 0 8px ${g}aa`:""};`:`background:${o};`;return`<div class="cviz-prism-seg${f?" is-top":""}" style="${S}"></div>`}).join("")}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${t.accent};">${Math.round(e)}%</span>
        <span>0%</span>
      </div>
    </div>
  `}function re(n){let e=tt(n.pct,0,100),s=tt(n.cacheHitRate,0,100),a=ht(e),t=56,o=56,i=43,r=31,l=2*Math.PI*i,d=2*Math.PI*r,c=n.isDark?"rgba(255,255,255,0.09)":"rgba(15,23,42,0.08)",b=n.isDark?"#f8fafc":"#0f172a",f=n.isDark?"#989fae":"#64748b",g="",S=n.categories;if(S.length>0&&n.maxTokens>0){let h=0;g=S.map((M,p)=>{let m=tt(M.tokens/n.maxTokens,0,1-h);if(m<=.002)return"";let $=m*l,v=-h*l;h+=m;let B=kt[p%kt.length];return`<circle cx="${t}" cy="${o}" r="${i}" fill="none" stroke="${B}" stroke-width="7.5" stroke-dasharray="${$.toFixed(2)} ${(l-$).toFixed(2)}" stroke-dashoffset="${v.toFixed(2)}" transform="rotate(-90 ${t} ${o})"><title>${qt(M.label)}: ${Gt(M.tokens)}</title></circle>`}).join("")}else if(e>0){let h=e/100*l;g=`<circle cx="${t}" cy="${o}" r="${i}" fill="none" stroke="${a.mid}" stroke-width="7.5" stroke-linecap="round" stroke-dasharray="${h.toFixed(2)} ${(l-h).toFixed(2)}" transform="rotate(-90 ${t} ${o})" />`}let x=s/100*d;return`
    <svg class="cviz-svg" viewBox="0 0 112 112" aria-hidden="true">
      <circle cx="${t}" cy="${o}" r="${i}" fill="none" stroke="${c}" stroke-width="7.5" />
      ${g}
      <circle cx="${t}" cy="${o}" r="${r}" fill="none" stroke="${c}" stroke-width="5" />
      ${s>0?`<circle cx="${t}" cy="${o}" r="${r}" fill="none" stroke="#10b981" stroke-width="5" stroke-linecap="round" stroke-dasharray="${x.toFixed(2)} ${(d-x).toFixed(2)}" transform="rotate(-90 ${t} ${o})" />`:""}
      <text x="${t}" y="${o-1}" text-anchor="middle" fill="${b}" font-size="15.5" font-weight="700">${Math.round(e)}%</text>
      <text x="${t}" y="${o+13}" text-anchor="middle" fill="#10b981" font-size="8.5" font-weight="600">\u7F13\u5B58 ${Math.round(s)}%</text>
      <text x="${t}" y="${o+23}" text-anchor="middle" fill="${f}" font-size="7.5">\u5916\u5360/\u5185\u7F13</text>
    </svg>
  `}var Mt=class{constructor(e,s){this.container=e;this.style=s}style;vial=null;orb=null;hourglass=null;lastData=null;getStyle(){return this.style}setStyle(e,s){e!==this.style&&(this.teardownActive(),this.style=e);let a=s??this.lastData;a&&this.update(a)}update(e){if(this.lastData=e,this.style==="vial"){if(this.vial)this.vial.setTheme(e.isDark);else{this.container.innerHTML='<canvas class="cviz-vial-canvas" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>';let s=this.container.querySelector("canvas");s&&(this.vial=new $t(s,{isDark:e.isDark}))}this.vial?.setPercent(e.pct,e.animated);return}if(this.style==="orb"){if(!this.orb){this.container.innerHTML='<canvas class="cviz-orb-canvas" title="\u79FB\u52A8\u9F20\u6807\u6643\u52A8\u6C34\u6676\u7403\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6D41\u4F53\u6CE2"></canvas>';let s=this.container.querySelector("canvas");s&&(this.orb=new Pt(s,e.isDark))}this.orb?.update(e.pct,e.isDark,e.animated);return}if(this.style==="hourglass"){if(!this.hourglass){this.container.innerHTML='<canvas class="cviz-hg-canvas" title="\u6298\u5149\u6C99\u6F0F\uFF1A\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\uFF0C\u4E0B\u8154\u5DF2\u5360\u6D41\u6C99"></canvas>';let s=this.container.querySelector("canvas");s&&(this.hourglass=new Ht(s,e.isDark))}this.hourglass?.update(e.pct,e.isDark,e.animated);return}this.teardownActive(),this.style==="grid"?this.container.innerHTML=ne(e):this.style==="gauge"?this.container.innerHTML=oe(e):this.style==="prism"?this.container.innerHTML=ie(e):this.style==="rings"&&(this.container.innerHTML=re(e))}destroy(){this.teardownActive(),this.container.innerHTML=""}teardownActive(){this.vial&&(this.vial.destroy(),this.vial=null),this.orb&&(this.orb.destroy(),this.orb=null),this.hourglass&&(this.hourglass.destroy(),this.hourglass=null)}};function Nt(n){let e=n?"#989fae":"#64748b",s=n?"rgba(255,255,255,0.08)":"rgba(148,163,184,0.22)";return`
    .cviz-stage {
      width: 118px;
      height: 118px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    canvas.cviz-vial-canvas { width: 64px; height: 116px; display: block; }
    canvas.cviz-orb-canvas { width: 112px; height: 112px; display: block; }
    canvas.cviz-hg-canvas { width: 108px; height: 116px; display: block; }
    .cviz-svg { width: 112px; height: 112px; display: block; overflow: visible; }

    .cviz-grid-box {
      width: 112px;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 4px;
    }
    .cviz-grid-10 {
      display: grid;
      grid-template-columns: repeat(10, 1fr);
      gap: 2.2px;
      padding: 5px;
      border-radius: 9px;
      background: ${n?"rgba(0,0,0,0.26)":"rgba(241,245,249,0.9)"};
      border: 1px solid ${s};
    }
    .cviz-cell {
      aspect-ratio: 1;
      border-radius: 2px;
      display: block;
    }
    .cviz-cell.is-pulse {
      animation: cvizPulse 1.8s ease-in-out infinite;
    }
    @keyframes cvizPulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.45; }
    }
    .cviz-mini-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 9px;
      color: ${e};
      padding: 0 2px;
      font-variant-numeric: tabular-nums;
    }

    .cviz-prism-wrap {
      width: 108px;
      height: 112px;
      display: flex;
      align-items: stretch;
      justify-content: center;
      gap: 8px;
      padding: 3px 0;
    }
    .cviz-prism-col {
      width: 44px;
      display: flex;
      flex-direction: column;
      gap: 2.5px;
      padding: 4px;
      border-radius: 8px;
      background: ${n?"rgba(0,0,0,0.28)":"rgba(241,245,249,0.92)"};
      border: 1px solid ${s};
    }
    .cviz-prism-seg {
      flex: 1;
      border-radius: 2.5px;
      min-height: 5px;
    }
    .cviz-prism-scale {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: flex-start;
      font-size: 8.5px;
      color: ${e};
      font-variant-numeric: tabular-nums;
      padding: 2px 0;
    }
    .cviz-prism-pct {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
  `}var ut=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],Dt=[{symbol:"H",tone:"mint",color:"#3cc69e",accent:"#7be8c7",displayName:"Hydrogen \xB7 Flash Lite",matchRegex:/flash[-_\s]?lite|hydrogen/i},{symbol:"He",tone:"mint",color:"#22d3ee",accent:"#7dd3fc",displayName:"Helium \xB7 \u8F7B\u5FEB\u6A21\u578B",matchRegex:/helium|2\.5.*flash/i},{symbol:"C",tone:"violet",color:"#a46ff2",accent:"#d2b4ff",displayName:"Carbon \xB7 Claude \u7CFB\u5217",matchRegex:/claude|sonnet|opus/i},{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Neon \xB7 Gemini 4 Pro / Neon",matchRegex:/neon|gemini.*pro/i},{symbol:"Ar",tone:"mint",color:"#3cc69e",accent:"#7be8c7",displayName:"Argon \xB7 Gemini 4 Flash / Argon",matchRegex:/argon|flash/i},{symbol:"Kr",tone:"violet",color:"#a478f0",accent:"#cfb6ff",displayName:"Krypton \xB7 \u9AD8\u9636\u63A8\u7406",matchRegex:/krypton|opus|thinking/i},{symbol:"Xe",tone:"amber",color:"#f4c86a",accent:"#fae0a0",displayName:"Xenon \xB7 GPT / \u7B2C\u4E09\u65B9",matchRegex:/gpt|o3|o4|xenon/i}],Tt=new Set(Dt.map(n=>n.symbol)),dt=new Map(Dt.map(n=>[n.symbol,n])),Bt=new Set(["Li","Na","K","Rb","Cs","Fr"]),zt=new Set(["F","Cl","Br","I","At","Ts"]),le=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),Ot=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),Vt=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),ce=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function de(n){return Ot.has(n)?"radioactive":Tt.has(n)?"core":Bt.has(n)?"alkali":zt.has(n)?"halogen":le.has(n)?"noble":Vt.has(n)?"metal":"other"}var ft=ce.map(([n,e,s,a,t,o,i,r,l])=>({z:n,symbol:e,zhName:s,enName:a,mass:t,row:o,col:i,family:de(e),familyLabel:r,intro:l,radioactive:Ot.has(e),heavy:Vt.has(e)}));var Ct=class{constructor(e,s){this.callbacks=s;e.innerHTML=`
      <div class="mlab-shell">
        <div class="mlab-trigger-bar">
          <div class="mlab-trigger-left">
            <span class="mlab-sparkle" aria-hidden="true">\u2726</span>
            <span class="mlab-trigger-label">Model lab \xB7 118 \u683C\u5143\u7D20\u5468\u671F\u8868\u914D\u989D\u5B9E\u9A8C\u53F0</span>
          </div>
          <div class="mlab-trigger-right">
            <span class="mlab-stability-pill is-calm">\u72B6\u6001\uFF1A\u7A33\u5B9A</span>
            <button type="button" class="mlab-active-pill" title="\u5F53\u524D\u5B9E\u9A8C\u53F0\u6FC0\u6D3B\u6A21\u578B">
              <span class="mlab-pill-sym">H</span>
              <span class="mlab-pill-name">Hydrogen</span>
              <span class="mlab-pill-caret">\u2228</span>
            </button>
          </div>
        </div>

        <div class="mlab-panel" data-heat="low" data-stability="calm">
          <div class="mlab-panel-head">
            <span class="mlab-sparkle">\u2726</span>
            <span class="mlab-head-title">Model lab</span>
            <span class="mlab-head-hint">\u9F20\u6807\u6ED1\u8FC7\u4EFB\u610F\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1\u4E0E\u5B9E\u65F6\u989D\u5EA6 \xB7 \u4E71\u9009\u591A\u9897\u70B9 Brew \u5F15\u7206\u5B9E\u9A8C\u53F0</span>
          </div>

          <div class="mlab-table-wrap">
            <div class="mlab-grid mlab-main-grid">
              <div class="mlab-recess">
                <div class="mlab-recess-brand">Gemini 4</div>
                <div class="mlab-recess-sub">\u6ED1\u52A8\u5143\u7D20\u67E5\u770B\u767E\u79D1\u4ECB\u7ECD\u4E0E\u672C\u673A\u771F\u5B9E\u4F59\u91CF</div>
                <div class="mlab-bio-card" hidden></div>
              </div>
            </div>
            <div class="mlab-grid mlab-f-grid"></div>
          </div>

          <div class="mlab-console">
            <div class="mlab-flask-slot" data-heat="low">
              <div class="mlab-burner-glow" aria-hidden="true"></div>
              <div class="mlab-flask-mount"></div>
            </div>
            <div class="mlab-controls">
              <div class="mlab-slots-row" aria-label="\u5143\u7D20\u914D\u65B9\u69FD\u4F4D"></div>
              <div class="mlab-heat-row">
                <span class="mlab-heat-label">Heat</span>
                <div class="mlab-heat-seg" role="group" aria-label="\u63A8\u7406\u529B\u5EA6">
                  ${ut.map(t=>`<button type="button" class="mlab-heat-btn ${t.id==="low"?"is-active":""}" data-heat="${t.id}" title="${t.desc}">${t.label}</button>`).join("")}
                </div>
                <button type="button" class="mlab-chaos-btn" title="\u968F\u673A\u4E71\u9009 5 \u9897\u4E0D\u7A33\u5B9A\u5143\u7D20\u89E6\u53D1\u70B8\u7089">\u{1F3B2} \u4E71\u914D</button>
                <button type="button" class="mlab-clear-btn" title="\u6E05\u7A7A\u914D\u65B9\u69FD">\u6E05\u7A7A</button>
              </div>
            </div>
            <div class="mlab-action-col">
              <button type="button" class="mlab-brew-btn" data-heat="low">Brew</button>
            </div>
          </div>

          <div class="mlab-birth-toast" hidden></div>
        </div>
      </div>
    `,this.panelEl=e.querySelector(".mlab-panel"),this.badgeBtnEl=e.querySelector(".mlab-active-pill"),this.stabilityPillEl=e.querySelector(".mlab-stability-pill"),this.recessTitleEl=e.querySelector(".mlab-recess-brand"),this.recessSubEl=e.querySelector(".mlab-recess-sub"),this.bioCardEl=e.querySelector(".mlab-bio-card"),this.slotsEl=e.querySelector(".mlab-slots-row"),this.brewBtnEl=e.querySelector(".mlab-brew-btn"),this.toastEl=e.querySelector(".mlab-birth-toast"),this.flaskSlotEl=e.querySelector(".mlab-flask-slot");let a=e.querySelector(".mlab-flask-mount");this.flask=new yt(a,"mlab"),this.buildGrid(),this.renderSlots(),this.bindControls()}models=[];modelBySymbol=new Map;slots=[];heat="low";brewing=!1;activeBadgeSymbol="H";activeModelTitle="Hydrogen";flask=null;vialAnimated=!0;cellByCoord=new Map;panelEl;badgeBtnEl;recessTitleEl;recessSubEl;bioCardEl;slotsEl;brewBtnEl;toastEl;stabilityPillEl;flaskSlotEl;setAnimated(e){this.vialAnimated=e,this.flask?.setAnimated(e)}setModels(e){this.models=e,this.modelBySymbol.clear();for(let[s,a]of dt.entries()){let t=e.find(o=>a.matchRegex.test(`${o.label} ${o.modelId}`));t&&this.modelBySymbol.set(s,t)}this.refreshElementBadges()}destroy(){this.flask?.destroy()}evaluateStability(){let e=this.slots.length;if(e===0)return{unstable:!1,level:"calm",reason:"\u7A33\u5B9A"};let s=this.slots.filter(d=>d.radioactive).length,a=this.slots.filter(d=>!Tt.has(d.symbol)).length,t=this.slots.some(d=>Bt.has(d.symbol)),o=this.slots.some(d=>zt.has(d.symbol)||d.symbol==="H"||d.symbol==="O"),i=new Set(this.slots.map(d=>d.symbol)).size,r=new Set(this.slots.map(d=>d.family)).size,l=this.heat==="high"||this.heat==="xhigh";return s>=2||s>=1&&l&&e>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:t&&o?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u4E0E\u5364\u7D20/\u6C22\u6C27\u5267\u70C8\u653E\u70ED"}:a>=3||e>=4&&i>=3&&a>=2?{unstable:!0,level:"critical",reason:"\u6DF7\u6742\u5143\u7D20\u6676\u683C\u574D\u584C"}:e>=4&&r>=3?{unstable:!0,level:"critical",reason:"\u591A\u65CF\u5143\u7D20\u4EA4\u53C9\u5931\u7A33"}:a>=2||s===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3 \xB7 \u518D\u6DFB\u5F02\u65CF\u5143\u7D20\u5C06\u5931\u7A33"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let e=this.evaluateStability();return this.panelEl.dataset.stability=e.level,this.brewBtnEl.classList.toggle("is-danger",e.unstable),this.brewing||(this.brewBtnEl.textContent=e.unstable?"Brew \u26A1":"Brew"),this.stabilityPillEl.className=`mlab-stability-pill is-${e.level}`,this.stabilityPillEl.textContent=e.level==="critical"?`\u26A0 \u5931\u7A33\uFF1A${e.reason}`:`\u72B6\u6001\uFF1A${e.reason}`,e}buildGrid(){let e=this.panelEl.querySelector(".mlab-main-grid"),s=this.panelEl.querySelector(".mlab-f-grid");for(let a of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let t=document.createElement("div");t.className="mlab-range-marker",t.style.gridRow=String(a.row),t.style.gridColumn=String(a.col),t.textContent=a.text,e.appendChild(t)}for(let a of ft){let t=document.createElement("button");t.type="button",t.className="mlab-cell",t.dataset.symbol=a.symbol,t.textContent=a.symbol;let o=dt.get(a.symbol);o&&(a.symbol==="H"||a.symbol==="C"||a.symbol==="Ar"||a.symbol==="Ne"||a.symbol==="Kr")?t.classList.add("is-featured",`tone-${o.tone}`):a.radioactive&&t.classList.add("is-radioactive"),a.row<=7?(t.style.gridRow=String(a.row),t.style.gridColumn=String(a.col),e.appendChild(t)):(t.style.gridRow=String(a.row-7),t.style.gridColumn=String(a.col),s.appendChild(t)),this.cellByCoord.set(`${a.row}:${a.col}`,t),t.addEventListener("mouseenter",()=>this.onHoverElement(a)),t.addEventListener("focus",()=>this.onHoverElement(a)),t.addEventListener("click",()=>this.onPickElement(a,t))}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1;let a=this.evaluateStability();a.level==="critical"?(this.recessTitleEl.textContent="\u26A1 \u8B66\u544A\uFF1A\u914D\u65B9\u5931\u7A33",this.recessSubEl.textContent=`${a.reason} \xB7 \u70B9\u51FB Brew \u26A1 \u5C06\u5F15\u7206\u5B9E\u9A8C\u53F0\uFF01`):(this.recessTitleEl.textContent="Gemini 4",this.recessSubEl.textContent=this.models.length>0?`\u5DF2\u540C\u6B65\u672C\u673A ${this.models.length} \u4E2A\u6A21\u578B \xB7 \u9F20\u6807\u6ED1\u8FC7\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1`:"\u9F20\u6807\u6ED1\u8FC7\u4EFB\u610F\u5143\u7D20\u67E5\u770B\u767E\u79D1\u4ECB\u7ECD \xB7 \u4E71\u9009\u591A\u9897\u70B9 Brew \u5F15\u7206")})}refreshElementBadges(){for(let e of this.panelEl.querySelectorAll(".mlab-cell")){let s=e.dataset.symbol||"",a=this.modelBySymbol.get(s),t=ft.find(o=>o.symbol===s);if(a&&t){let o=a.remainingPercent!==null?`${a.remainingPercent}%`:"\u672A\u77E5";e.title=`${t.zhName} (${s}) \u2192 ${a.label} (\u5269\u4F59 ${o})`}else t&&(e.title=`#${t.z} ${t.zhName} (${t.enName})`)}this.recessSubEl.textContent=this.models.length>0?`\u5DF2\u540C\u6B65\u672C\u673A ${this.models.length} \u4E2A\u6A21\u578B \xB7 \u9F20\u6807\u6ED1\u8FC7\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1`:"\u70B9\u51FB\u4EFB\u610F\u5143\u7D20\u6295\u6599\u81F3\u4E0B\u65B9\u70E7\u74F6"}onHoverElement(e){let s=dt.get(e.symbol),a=this.modelBySymbol.get(e.symbol),t=e.radioactive?"tone-radio":s?`tone-${s.tone}`:"tone-neutral",o=a?`<div class="mlab-bio-quota">\u7ED1\u5B9A\u6A21\u578B\uFF1A<strong>${a.label}</strong> \xB7 \u5269\u4F59 <span class="mono">${a.remainingPercent!==null?`${a.remainingPercent}%`:"\u672A\u77E5"}</span></div>`:s?`<div class="mlab-bio-quota">\u63A8\u8350\u6838\u5FC3\u5143\u7D20\uFF1A${s.displayName}</div>`:"";this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
      <div class="mlab-bio-badge ${t}">
        <span class="mlab-bio-z">${e.z}</span>
        <span class="mlab-bio-sym">${e.symbol}</span>
      </div>
      <div class="mlab-bio-body">
        <div class="mlab-bio-head">
          <strong>${e.zhName}</strong>
          <span class="mlab-bio-en">${e.enName}</span>
          <span class="mlab-bio-tag">${e.familyLabel}</span>
          <span class="mlab-bio-mass mono">${e.mass}</span>
        </div>
        <div class="mlab-bio-intro">${e.intro}</div>
        ${o}
      </div>
    `}triggerGridRipple(e){if(this.vialAnimated)for(let s of ft){if(s.symbol===e.symbol)continue;let a=Math.hypot(s.row-e.row,s.col-e.col);if(a>3.2)continue;let t=this.cellByCoord.get(`${s.row}:${s.col}`);if(!t)continue;let o=Math.round(a*40);window.setTimeout(()=>{t.classList.add("is-ripple-pulse"),window.setTimeout(()=>t.classList.remove("is-ripple-pulse"),280)},o)}}onPickElement(e,s){if(this.brewing)return;this.slots.length>=5&&this.slots.shift(),this.slots.push(e),s.classList.add("is-picked-flash"),window.setTimeout(()=>s.classList.remove("is-picked-flash"),240),this.triggerGridRipple(e);let a=dt.get(e.symbol),t=e.radioactive?"#c8c946":e.family==="alkali"?"#fb7185":e.family==="halogen"?"#38bdf8":a?.color||"#8aa4d6";this.vialAnimated?this.launchParabolaDrop(s,e.symbol,t,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.updateStabilityUi()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let e=ft.filter(a=>!Tt.has(a.symbol)),s=[];for(let a=0;a<5;a++)s.push(e[Math.floor(Math.random()*e.length)]);s.forEach((a,t)=>{window.setTimeout(()=>{if(this.brewing)return;let o=this.cellByCoord.get(`${a.row}:${a.col}`);o&&this.onPickElement(a,o)},t*95)})}launchParabolaDrop(e,s,a,t){if(!this.flask){t();return}let o=e.getBoundingClientRect(),i=o.left+o.width/2,r=o.top+o.height/2,l=this.flask.getMouthClientPoint(),d=l.x,c=l.y,b=document.createElement("div");b.className="mlab-fly-drop",b.textContent=s,b.style.left=`${i}px`,b.style.top=`${r}px`,b.style.setProperty("--drop-color",a),document.body.appendChild(b);let f=performance.now(),g=360,S=(i+d)*.5,x=Math.min(r,c)-48,h=M=>{let p=Math.min(1,(M-f)/g);if(p<.24){let m=p/.24;b.style.transform=`translate(-50%, -50%) scale(${1+m*.18}) rotate(${m*14}deg)`,b.style.borderRadius="6px"}else{let m=(p-.24)/.76,$=1-Math.pow(1-m,2.2),v=1-$,B=v*v*i+2*v*$*S+$*$*d,q=v*v*r+2*v*$*x+$*$*c;b.style.left=`${B}px`,b.style.top=`${q}px`,b.style.transform=`translate(-50%, -50%) scale(${1.18-$*.72})`,b.style.borderRadius=`${6+$*20}px`,$>.35&&(b.textContent="")}p<1?requestAnimationFrame(h):(b.remove(),t())};requestAnimationFrame(h)}syncFlaskFromSlots(e){let s=this.slots.length,a=this.evaluateStability(),t=s===0?.14:Math.min(.78,.16+s*.115),o="#3cc69e",i="#7be8c7";if(a.level==="critical")o="#d9c638",i="#f7fa8c";else if(a.level==="volatile")o="#f59e0b",i="#fde68a";else if(this.heat==="xhigh"&&s===0)o="#c084fc",i="#f0abfc";else if(s>0){let r=dt.get(this.slots[s-1].symbol);o=r?.color||"#6e8ec8",i=r?.accent||"#a4c2f4"}this.flask?.update({level:t,color:o,accentColor:i,agitation:a.level==="critical"?.68:this.heat==="xhigh"?.42:a.level==="volatile"?.35:.14,bubbleRate:a.level==="critical"?.88:this.heat==="xhigh"?.58:a.level==="volatile"?.45:.16,steamRate:a.level==="critical"?.75:this.heat==="xhigh"?.45:a.level==="volatile"?.25:0},e?.8:0),e&&this.flask?.splash(.85)}renderSlots(){let e=[];for(let s=0;s<5;s++){let a=this.slots[s];if(!a)e.push('<div class="mlab-slot is-empty"></div>');else{let t=dt.get(a.symbol),o=a.radioactive?"tone-radio":t?`tone-${t.tone}`:a.family==="alkali"?"tone-coral":"tone-neutral";e.push(`<button type="button" class="mlab-slot is-filled ${o}" data-slot-idx="${s}" title="\u70B9\u51FB\u79FB\u9664 ${a.zhName} (${a.symbol})">${a.symbol}</button>`)}}this.slotsEl.innerHTML=e.join("");for(let s of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))s.addEventListener("click",()=>{if(this.brewing)return;let a=Number(s.dataset.slotIdx);Number.isInteger(a)&&(this.slots.splice(a,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi())})}bindControls(){let e=this.panelEl.querySelectorAll(".mlab-heat-btn");for(let s of e)s.addEventListener("click",()=>{if(this.brewing)return;let a=s.dataset.heat||"low";this.heat=a,this.panelEl.dataset.heat=a,this.brewBtnEl.dataset.heat=a,this.flaskSlotEl.dataset.heat=a;for(let t of e)t.classList.toggle("is-active",t.dataset.heat===a);this.syncFlaskFromSlots(!1),this.updateStabilityUi()});this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew()})}resolveBrewOutcome(){let e=this.evaluateStability();if(e.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u7D27\u6025\u91CD\u7F6E \xB7 Hydrogen",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:e.reason};let s=this.slots.map(o=>o.symbol),a=this.heat==="high"||this.heat==="xhigh";if(s.includes("Kr")||s.includes("Ar")&&a){let o=this.modelBySymbol.get("Kr")||this.modelBySymbol.get("C");return{symbol:"Kr",name:o?.label||"Gemini 4 Krypton",tone:"violet",color:"#a07df2",accent:"#d0bcff",matchedModel:o}}if(s.includes("C")||s.includes("Ne")){let o=this.modelBySymbol.get(s.includes("C")?"C":"Ne")||this.modelBySymbol.get("Ne");return{symbol:s.includes("C")?"C":"Ne",name:o?.label||"Gemini 4 Neon",tone:s.includes("C")?"violet":"coral",color:s.includes("C")?"#a46ff2":"#de663e",accent:s.includes("C")?"#d2b4ff":"#f7a588",matchedModel:o}}if(s.includes("Xe")){let o=this.modelBySymbol.get("Xe");return{symbol:"Xe",name:o?.label||"Xenon \xB7 3P Pool",tone:"amber",color:"#e6b85c",accent:"#fae0a0",matchedModel:o}}let t=this.modelBySymbol.get(a?"Ne":"Ar")||this.modelBySymbol.get("H");return{symbol:a?"Ne":"Ar",name:t?.label||(a?"Gemini 4 Neon":"Gemini 4 Argon"),tone:a?"coral":"mint",color:a?"#de663e":"#3cc69e",accent:a?"#f7a588":"#7be8c7",matchedModel:t}}runBrew(){this.brewing=!0;let e=this.resolveBrewOutcome(),s=this.heat==="xhigh",a=this.heat==="high"||s;this.brewBtnEl.textContent=e.explosive?"Overloading!!":"Brewing...",this.brewBtnEl.classList.add("is-brewing"),e.explosive&&this.panelEl.classList.add("is-overload-shake"),this.flask?.update({level:Math.max(.48,Math.min(.78,.3+this.slots.length*.095)),color:e.explosive?"#ef4444":s?"#c084fc":a?"#88b3e8":"#e57a96",accentColor:e.explosive?"#facc15":s?"#f5d0fe":a?"#c2dcff":"#f8b4c7",agitation:e.explosive?1:s?.98:a?.9:.48,bubbleRate:e.explosive||s?1:a?.92:.62,steamRate:e.explosive?1:s?.96:a?.86:.14},1);let t=e.explosive?900:1300;window.setTimeout(()=>{if(e.explosive){this.panelEl.classList.remove("is-overload-shake"),this.triggerExplosiveReset(e.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94");return}this.brewing=!1,this.brewBtnEl.textContent="Brew",this.brewBtnEl.classList.remove("is-brewing"),this.flask?.update({color:e.color,accentColor:e.accent,agitation:.12,bubbleRate:.18,steamRate:0}),this.activeBadgeSymbol=e.symbol,this.activeModelTitle=e.name,this.updateActivePill(),this.showBirthToast(e),this.vialAnimated&&this.launchPrismSparkles(e.color,e.accent),this.callbacks?.onModelPicked?.(e.name,this.heat,e.symbol)},t)}launchPrismSparkles(e,s){let a=this.flask?.getMouthClientPoint();if(!a)return;let t=document.createElement("canvas");t.className="mlab-boom-canvas";let o=Math.min(2,window.devicePixelRatio||1);t.width=Math.round(window.innerWidth*o),t.height=Math.round(window.innerHeight*o),document.body.appendChild(t);let i=t.getContext("2d");if(!i){t.remove();return}let r=[e,s,"#ffffff","#38bdf8","#c084fc"],l=Array.from({length:34},()=>{let f=-Math.PI*.15-Math.random()*Math.PI*.7,g=120+Math.random()*260;return{x:a.x+(Math.random()-.5)*18,y:a.y,vx:Math.cos(f)*g,vy:Math.sin(f)*g-40,size:2.2+Math.random()*3.5,color:r[Math.floor(Math.random()*r.length)],life:1}}),d=performance.now(),c=d,b=f=>{let g=Math.min(.05,(f-c)/1e3);c=f,i.save(),i.scale(o,o),i.clearRect(0,0,window.innerWidth,window.innerHeight);let S=0;for(let x of l)x.vy+=420*g,x.x+=x.vx*g,x.y+=x.vy*g,x.life-=1.05*g,!(x.life<=0)&&(S++,i.globalAlpha=Math.max(0,x.life),i.fillStyle=x.color,i.beginPath(),i.arc(x.x,x.y,x.size*x.life,0,Math.PI*2),i.fill());i.restore(),S>0&&f-d<1400?requestAnimationFrame(b):t.remove()};requestAnimationFrame(b)}updateActivePill(){let e=this.badgeBtnEl.querySelector(".mlab-pill-sym"),s=this.badgeBtnEl.querySelector(".mlab-pill-name");e&&(e.textContent=this.activeBadgeSymbol),s&&(s.textContent=this.activeModelTitle)}showBirthToast(e,s){let a=ut.find(i=>i.id===this.heat)?.label||this.heat,t=e.matchedModel?.remainingPercent,o=s||(t!=null?`\u672C\u673A\u5B9E\u65F6\u5269\u4F59 ${t}% \xB7 \u529B\u5EA6\uFF1A${a}`:`\u63A8\u7406\u529B\u5EA6\uFF1A${a}`);this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${e.tone}">${e.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${e.name}</div>
        <div class="mlab-toast-sub">${o}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},280)},2600)}triggerExplosiveReset(e){let s=this.panelEl.getBoundingClientRect(),a=[],t=s.left+s.width*.5,o=s.top+s.height*.58;for(let x of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let h=x.getBoundingClientRect();if(h.width===0||h.height===0)continue;let M=h.left+h.width/2-t,p=h.top+h.height/2-o,m=Math.max(18,Math.hypot(M,p)),$=380+Math.random()*620;a.push({x:h.left,y:h.top,w:h.width,h:h.height,vx:M/m*$+(Math.random()-.5)*240,vy:p/m*$-260-Math.random()*280,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(x).backgroundColor||"#22242b",text:(x.textContent||"").trim().slice(0,6)})}let i=Array.from({length:72},()=>{let x=Math.random()*Math.PI*2,h=220+Math.random()*760;return{x:t,y:o,vx:Math.cos(x)*h,vy:Math.sin(x)*h-140,life:.7+Math.random()*.7,color:Math.random()>.4?"#fde047":"#fb7185"}}),r=Array.from({length:36},()=>({x:t+(Math.random()-.5)*240,y:o+(Math.random()-.5)*110,vx:(Math.random()-.5)*56,vy:-28-Math.random()*60,r:40+Math.random()*82,alpha:.45+Math.random()*.3,warm:Math.random()>.65})),l=document.createElement("canvas");l.className="mlab-boom-canvas";let d=Math.min(2,window.devicePixelRatio||1);l.width=Math.round(window.innerWidth*d),l.height=Math.round(window.innerHeight*d),document.body.appendChild(l);let c=l.getContext("2d");this.panelEl.style.transition="none",this.panelEl.style.opacity="0";let b=performance.now(),f=2650,g=b,S=x=>{let h=x-b,M=Math.min(.05,(x-g)/1e3);if(g=x,c){if(c.save(),c.scale(d,d),c.clearRect(0,0,window.innerWidth,window.innerHeight),h<220){let p=1-h/220,m=c.createRadialGradient(t,o,4,t,o,240);m.addColorStop(0,`rgba(255, 250, 220, ${p*.9})`),m.addColorStop(.5,`rgba(251, 146, 60, ${p*.48})`),m.addColorStop(1,"rgba(251, 146, 60, 0)"),c.fillStyle=m,c.beginPath(),c.arc(t,o,240,0,Math.PI*2),c.fill()}if(h<560){let p=h/560;if(c.beginPath(),c.arc(t,o,24+p*430,0,Math.PI*2),c.strokeStyle=`rgba(250, 204, 21, ${(1-p)*.78})`,c.lineWidth=12*(1-p)+1,c.stroke(),h>70){let m=Math.min(1,(h-70)/490);c.beginPath(),c.arc(t,o,16+m*340,0,Math.PI*2),c.strokeStyle=`rgba(251, 113, 133, ${(1-m)*.55})`,c.lineWidth=6*(1-m)+1,c.stroke()}}for(let p of r){if(p.x+=p.vx*M,p.y+=p.vy*M,p.r+=28*M,p.alpha=Math.max(0,p.alpha-.2*M),p.alpha<=.01)continue;let m=c.createRadialGradient(p.x,p.y,4,p.x,p.y,p.r),$=p.warm&&h<900?"196, 132, 92":"126, 132, 146";m.addColorStop(0,`rgba(${$}, ${p.alpha})`),m.addColorStop(1,"rgba(20, 22, 28, 0)"),c.fillStyle=m,c.beginPath(),c.arc(p.x,p.y,p.r,0,Math.PI*2),c.fill()}for(let p of i)p.vy+=680*M,p.vx*=Math.pow(.45,M),p.x+=p.vx*M,p.y+=p.vy*M,p.life-=M,!(p.life<=0)&&(c.globalAlpha=Math.max(0,Math.min(1,p.life/.8)),c.strokeStyle=p.color,c.lineWidth=2.2,c.beginPath(),c.moveTo(p.x,p.y),c.lineTo(p.x-p.vx*.028,p.y-p.vy*.028),c.stroke());c.globalAlpha=1;for(let p of a){p.vy+=1350*M,p.vx*=Math.pow(.88,M),p.x+=p.vx*M,p.y+=p.vy*M,p.rot+=p.vrot*M,p.tilt+=p.vtilt*M;let m=Math.max(.18,Math.abs(Math.cos(p.tilt)));c.save(),c.translate(p.x+p.w/2,p.y+p.h/2),c.rotate(p.rot),c.scale(1,m),c.fillStyle=p.color,c.strokeStyle="rgba(255,255,255,0.22)",c.lineWidth=1,c.beginPath(),c.roundRect(-p.w/2,-p.h/2,p.w,p.h,6),c.fill(),c.stroke(),p.text&&(c.fillStyle="#f3f4f6",c.font="600 10px system-ui, sans-serif",c.textAlign="center",c.textBaseline="middle",c.fillText(p.text,0,0)),c.restore()}c.restore()}if(h<f)requestAnimationFrame(S);else{l.remove(),this.slots=[],this.heat="low",this.brewing=!1,this.panelEl.dataset.heat="low",this.brewBtnEl.dataset.heat="low",this.flaskSlotEl.dataset.heat="low",this.brewBtnEl.textContent="Brew",this.brewBtnEl.classList.remove("is-brewing","is-danger");for(let p of this.panelEl.querySelectorAll(".mlab-heat-btn"))p.classList.toggle("is-active",p.dataset.heat==="low");this.activeBadgeSymbol="H",this.activeModelTitle="Hydrogen",this.updateActivePill(),this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi(),this.panelEl.style.transition="opacity 360ms ease",this.panelEl.style.opacity="1",this.showBirthToast({symbol:"\u{1F4A5}",name:"\u914D\u65B9\u5931\u7A33\u70B8\u7089 \xB7 \u5DF2\u7D27\u6025\u91CD\u5EFA",tone:"coral",color:"#de663e",accent:"#f7a588"},`\u8BF1\u56E0\uFF1A${e} \xB7 \u81EA\u52A8\u91CD\u7F6E\u4E3A\u5B89\u5168\u6001 Hydrogen`)}};requestAnimationFrame(S)}};var ot=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function D(n){return String(n).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function T(n){let e=Math.abs(n),s=n<0?"-":"";return e>=1e9?`${s}${(e/1e9).toFixed(2)}B`:e>=1e6?`${s}${(e/1e6).toFixed(2)}M`:e>=1e3?`${s}${(e/1e3).toFixed(1)}K`:`${s}${Math.round(e)}`}function at(n,e=!1){return!Number.isFinite(n)||n<=0?"$0.000":e?n<.001?`$${n.toFixed(4)}`:`$${n.toFixed(3)}`:n<.01?`$${n.toFixed(4)}`:`$${n.toFixed(2)}`}function Ft(n){if(!n||n<=0)return"\u2014";if(n<1e3)return`${Math.round(n)}ms`;let e=n/1e3;return e<10?`\u2248${e.toFixed(1)} \u79D2`:`\u2248${Math.round(e)} \u79D2`}function rt(n){return!n||n<=0?"\u2014":n<1e3?`${Math.round(n)}ms`:`${(n/1e3).toFixed(1)}s`}function Lt(n){if(!n||n<=0)return"\u2014";let e=new Date(n),s=new Date,a=String(e.getHours()).padStart(2,"0"),t=String(e.getMinutes()).padStart(2,"0"),o=String(e.getSeconds()).padStart(2,"0");if(e.getFullYear()===s.getFullYear()&&e.getMonth()===s.getMonth()&&e.getDate()===s.getDate())return`${a}:${t}:${o}`;let r=String(e.getMonth()+1).padStart(2,"0"),l=String(e.getDate()).padStart(2,"0");return`${r}-${l} ${a}:${t}`}function pe(n){if(!n)return"";let e=Math.max(0,Date.now()-n);return e<15e3?"\u521A\u521A":e<6e4?`${Math.floor(e/1e3)}\u79D2\u524D`:e<36e5?`${Math.floor(e/6e4)}\u5206\u524D`:`${Math.floor(e/36e5)}\u65F6\u524D`}function Wt(n){return!n||n==="Unknown"?"\u2014":n.replace(/^models\//i,"").trim()}function be(n){if(n<6e4)return`${Math.max(1,Math.round(n/1e3))}\u79D2`;let e=Math.round(n/6e4);if(e<60)return`${e}\u5206\u949F`;let s=Math.floor(e/60),a=e%60;if(s<24)return a>0?`${s}\u5C0F\u65F6${a}\u5206`:`${s}\u5C0F\u65F6`;let t=Math.floor(s/24),o=s%24;return o>0?`${t}\u5929${o}\u5C0F\u65F6`:`${t}\u5929`}function he(n,e){let s=new Date(n),a=new Date(e),t=i=>String(i).padStart(2,"0");return s.getFullYear()===a.getFullYear()&&s.getMonth()===a.getMonth()&&s.getDate()===a.getDate()?`${t(s.getHours())}:${t(s.getMinutes())} ~ ${t(a.getHours())}:${t(a.getMinutes())}`:`${s.getMonth()+1}/${s.getDate()} ${t(s.getHours())}:${t(s.getMinutes())} ~ ${a.getMonth()+1}/${a.getDate()} ${t(a.getHours())}:${t(a.getMinutes())}`}function ue(n,e,s){let a=n?.recentTurns??[];if(a.length===0)return'<div class="cv-empty">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u8F6E\u6B21\u8BB0\u5F55\u540E\u81EA\u52A8\u7ED8\u5236\u8109\u51B2\u8D8B\u52BF</div>';let t=416,o=48,i=4,r=3.5,l=Math.max(6,Math.min(16,Math.floor((t-i*2-r*(a.length-1))/a.length))),d=a.length*l+(a.length-1)*r,c=Math.max(i,t-i-d),b=a.map(h=>e==="total"?h.usedTokens:Math.abs(h.deltaTokens)),f=Math.max(1,...b),g=a.map((h,M)=>{let p=e==="total"?h.usedTokens:Math.abs(h.deltaTokens),m=Math.max(3.5,Math.round(p/f*(o-10))),$=c+M*(l+r),v=o-3-m,B=e==="delta"&&h.deltaTokens<0,q=M===a.length-1,G=B?"#10b981":q?"#38bdf8":s?"rgba(56, 189, 248, 0.45)":"rgba(14, 165, 233, 0.42)",R=`\u7B2C ${h.idx} \u8F6E \xB7 \u4E0A\u4E0B\u6587 ${T(h.usedTokens)} \xB7 \u53D8\u5316 ${h.deltaTokens>=0?"+":""}${T(h.deltaTokens)}${h.tps?` \xB7 ${h.tps} tok/s`:""}`;return`<rect x="${$.toFixed(1)}" y="${v.toFixed(1)}" width="${l}" height="${m}" rx="2" fill="${G}"><title>${D(R)}</title></rect>`}).join(""),S=a[a.length-1],x=`${S.deltaTokens>=0?"+":""}${T(S.deltaTokens)}`;return`
    <svg class="cv-svg-chart" style="height:48px;" viewBox="0 0 ${t} ${o}" preserveAspectRatio="none">
      <line x1="0" y1="${o-3}" x2="${t}" y2="${o-3}" stroke="${s?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="1" />
      ${g}
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${a.length} \u8F6E\u4E0A\u4E0B\u6587\u8F68\u8FF9</span>
      <span>\u6700\u65B0 #${S.idx}\uFF1A${T(S.usedTokens)}\uFF08\u0394 ${x}\uFF09</span>
    </div>
  `}function me(n,e,s){let a=(n?.recentTurns??[]).filter(w=>w.tps!==null&&w.tps>0);if(a.length===0)return'<div class="cv-empty">\u7B49\u5F85\u6D41\u5F0F\u751F\u6210\u5B8C\u6210\u540E\u663E\u793A\u5404\u8F6E\u541E\u5410\u8D8B\u52BF</div>';let t=432,o=86,i=32,r=12,l=12,d=16,c=t-i-r,b=o-l-d,f=a.map(w=>w.tps),g=Math.max(10,...f),S=Math.min(...f),x=Math.round(f.reduce((w,z)=>w+z,0)/f.length),h=Math.max(20,Math.ceil(g*1.14/10)*10),M=s?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",p=s?"#7c8496":"#94a3b8";if(e==="bar"){let z=Math.max(8,Math.min(22,Math.floor((c-4*(a.length-1))/a.length))),_=a.length*z+(a.length-1)*4,P=i+Math.max(0,c-_),U=a.map((K,st)=>{let nt=Math.max(4,Math.round(K.tps/h*b)),lt=P+st*(z+4),ct=l+b-nt,mt=K.tps>=95?"#22c55e":K.tps>=50?"#f59e0b":"#f97316",L=`\u7B2C ${K.idx} \u8F6E \xB7 ${K.tps} tok/s \xB7 TTFT ${rt(K.ttftMs)} \xB7 \u8017\u65F6 ${Ft(K.durationMs)}`;return`<rect x="${lt.toFixed(1)}" y="${ct.toFixed(1)}" width="${z}" height="${nt}" rx="2.5" fill="${mt}" opacity="${st===a.length-1?"1":"0.72"}"><title>${D(L)}</title></rect>`}).join(""),Q=l+b-x/h*b;return`
      <svg class="cv-svg-chart" style="height:${o}px;" viewBox="0 0 ${t} ${o}">
        <line x1="${i}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${M}" stroke-width="1" />
        <line x1="${i}" y1="${l+b}" x2="${t-r}" y2="${l+b}" stroke="${M}" stroke-width="1" />
        <line x1="${i}" y1="${Q.toFixed(1)}" x2="${t-r}" y2="${Q.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 3" />
        <text x="${i-5}" y="${l+3}" text-anchor="end" fill="${p}" font-size="8.5">${h}</text>
        <text x="${i-5}" y="${Q+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${x}</text>
        <text x="${i-5}" y="${l+b+2}" text-anchor="end" fill="${p}" font-size="8.5">0</text>
        ${U}
      </svg>
      <div class="cv-chart-foot">
        <span>\u8FD1 ${a.length} \u8F6E\u6709\u6548\u6D41\u5F0F\u8F93\u51FA \xB7 \u5747\u503C ${x} tok/s</span>
        <span>\u8C37\u503C ${S} / \u5CF0\u503C ${g} tok/s</span>
      </div>
    `}let m=a.map((w,z)=>{let _=a.length===1?i+c*.5:i+z/(a.length-1)*c,P=l+b-w.tps/h*b;return{x:_,y:P,p:w}}),$=`M ${m[0].x.toFixed(1)} ${m[0].y.toFixed(1)}`;for(let w=0;w<m.length-1;w++){let z=m[Math.max(0,w-1)],_=m[w],P=m[w+1],U=m[Math.min(m.length-1,w+2)],Q=_.x+(P.x-z.x)/6,K=Math.max(l,Math.min(l+b,_.y+(P.y-z.y)/6)),st=P.x-(U.x-_.x)/6,nt=Math.max(l,Math.min(l+b,P.y-(U.y-_.y)/6));$+=` C ${Q.toFixed(1)} ${K.toFixed(1)}, ${st.toFixed(1)} ${nt.toFixed(1)}, ${P.x.toFixed(1)} ${P.y.toFixed(1)}`}let v=l+b,B=`${$} L ${m[m.length-1].x.toFixed(1)} ${v.toFixed(1)} L ${m[0].x.toFixed(1)} ${v.toFixed(1)} Z`,q=l+b-x/h*b,G=m.map(({x:w,y:z,p:_},P)=>{let U=P===m.length-1,Q=_.tps>=95?"#22c55e":_.tps>=50?"#f59e0b":"#f97316",K=`\u7B2C ${_.idx} \u8F6E (${Lt(_.timestampMs)}) \xB7 ${_.tps} tok/s \xB7 TTFT ${rt(_.ttftMs)} \xB7 \u8F93\u51FA ${T(_.outputTokens)}`;return U?`<circle cx="${w.toFixed(1)}" cy="${z.toFixed(1)}" r="6" fill="${Q}" opacity="0.22" /><circle cx="${w.toFixed(1)}" cy="${z.toFixed(1)}" r="3.2" fill="${Q}" stroke="${s?"#12141b":"#ffffff"}" stroke-width="1.5"><title>${D(K)}</title></circle>`:`<circle cx="${w.toFixed(1)}" cy="${z.toFixed(1)}" r="2.3" fill="${Q}" stroke="${s?"#12141b":"#ffffff"}" stroke-width="1"><title>${D(K)}</title></circle>`}).join(""),R=m[m.length-1],Z=Math.min(t-r-4,Math.max(i+26,R.x)),O=Math.max(l+9,R.y-8);return`
    <svg class="cv-svg-chart" style="height:${o}px;" viewBox="0 0 ${t} ${o}">
      <defs>
        <linearGradient id="cvSpeedAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f59e0b" stop-opacity="${s?"0.32":"0.26"}" />
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.01" />
        </linearGradient>
        <linearGradient id="cvSpeedLineGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#38bdf8" />
          <stop offset="50%" stop-color="#f59e0b" />
          <stop offset="100%" stop-color="#22c55e" />
        </linearGradient>
      </defs>
      <line x1="${i}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${M}" stroke-width="1" />
      <line x1="${i}" y1="${l+b*.5}" x2="${t-r}" y2="${l+b*.5}" stroke="${M}" stroke-width="1" />
      <line x1="${i}" y1="${v}" x2="${t-r}" y2="${v}" stroke="${M}" stroke-width="1" />
      <line x1="${i}" y1="${q.toFixed(1)}" x2="${t-r}" y2="${q.toFixed(1)}" stroke="rgba(251,191,36,0.52)" stroke-width="1" stroke-dasharray="3 3" />
      <text x="${i-5}" y="${l+3}" text-anchor="end" fill="${p}" font-size="8.5">${h}</text>
      <text x="${i-5}" y="${q+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${x}</text>
      <text x="${i-5}" y="${v+2}" text-anchor="end" fill="${p}" font-size="8.5">0</text>
      ${a.length>1?`<path d="${B}" fill="url(#cvSpeedAreaGrad)" />`:""}
      ${a.length>1?`<path d="${$}" fill="none" stroke="url(#cvSpeedLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
      ${G}
      <text x="${Z.toFixed(1)}" y="${O.toFixed(1)}" text-anchor="end" fill="${s?"#fde68a":"#b45309"}" font-size="8.5" font-weight="700">${R.p.tps} t/s</text>
      <text x="${i}" y="${o-3}" fill="${p}" font-size="8">#${a[0].idx}</text>
      <text x="${t-r}" y="${o-3}" text-anchor="end" fill="${p}" font-size="8">#${a[a.length-1].idx}</text>
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${a.length} \u8F6E\u5E73\u6ED1\u8D8B\u52BF \xB7 \u865A\u7EBF\u5747\u503C ${x} tok/s</span>
      <span>\u8C37\u503C ${S} / \u5CF0\u503C ${g} tok/s</span>
    </div>
  `}function ge(n,e,s){let a=s?["#1d2030","#312e81","#4338ca","#6366f1","#818cf8"]:["#eff2f7","#c7d2fe","#a5b4fc","#7c8cf8","#4f46e5"],t=n.filter(u=>typeof u.timestampMs=="number"&&u.timestampMs>0);if(t.length===0)return{html:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u65E0\u5E26\u65F6\u95F4\u6233\u7684\u8BF7\u6C42\u8BB0\u5F55</div>',rangeLabel:"\u5F53\u524D\u4F1A\u8BDD",spanText:"",unitText:""};let o=t.map(u=>u.timestampMs),i=Math.min(...o),r=Math.max(...o),l=Math.max(1e3,r-i),d=u=>String(u).padStart(2,"0"),c,b,f,g,S,x,h=42;l<=12*6e4?(c=2e4,b=4,f="5\u79D2/\u683C",g=[{row:0,text:"+0s"},{row:2,text:"+10s"},{row:3,text:"+15s"}],S=u=>{let y=new Date(u);return`${d(y.getHours())}:${d(y.getMinutes())}`},x=(u,y)=>{let k=new Date(u),E=new Date(y);return`${d(k.getHours())}:${d(k.getMinutes())}:${d(k.getSeconds())}-${d(E.getSeconds())}`}):l<=40*6e4?(c=6e4,b=4,f="15\u79D2/\u683C",g=[{row:0,text:":00"},{row:2,text:":30"},{row:3,text:":45"}],S=u=>{let y=new Date(u);return`${d(y.getHours())}:${d(y.getMinutes())}`},x=(u,y)=>{let k=new Date(u),E=new Date(y);return`${d(k.getHours())}:${d(k.getMinutes())}:${d(k.getSeconds())}-${d(E.getSeconds())}`}):l<=95*6e4?(c=2*6e4,b=4,h=48,f="30\u79D2/\u683C",g=[{row:0,text:"+0s"},{row:1,text:"+30s"},{row:2,text:"+60s"},{row:3,text:"+90s"}],S=u=>{let y=new Date(u);return`${d(y.getHours())}:${d(y.getMinutes())}`},x=(u,y)=>{let k=new Date(u),E=new Date(y);return`${d(k.getHours())}:${d(k.getMinutes())}:${d(k.getSeconds())}-${d(E.getMinutes())}:${d(E.getSeconds())}`}):l<=4*36e5?(c=5*6e4,b=5,h=48,f="1\u5206\u949F/\u683C",g=[{row:0,text:"+0\u5206"},{row:2,text:"+2\u5206"},{row:4,text:"+4\u5206"}],S=u=>{let y=new Date(u);return`${d(y.getHours())}:${d(y.getMinutes())}`},x=u=>{let y=new Date(u);return`${d(y.getHours())}:${d(y.getMinutes())}`}):l<=28*36e5?(c=36e5,b=6,h=30,f="10\u5206\u949F/\u683C",g=[{row:0,text:":00"},{row:2,text:":20"},{row:4,text:":40"}],S=u=>{let y=new Date(u);return`${d(y.getHours())}\u65F6`},x=(u,y)=>{let k=new Date(u),E=new Date(y);return`${k.getMonth()+1}/${k.getDate()} ${d(k.getHours())}:${d(k.getMinutes())}-${d(E.getHours())}:${d(E.getMinutes())}`}):(c=864e5,b=6,h=31,f="4\u5C0F\u65F6/\u683C",g=[{row:0,text:"00\u65F6"},{row:2,text:"08\u65F6"},{row:4,text:"16\u65F6"}],S=u=>{let y=new Date(u);return`${y.getMonth()+1}/${y.getDate()}`},x=(u,y)=>{let k=new Date(u),E=new Date(y);return`${k.getMonth()+1}/${k.getDate()} ${d(k.getHours())}:00-${d(E.getHours())}:00`});let M=c/b,p;if(c===864e5){let u=new Date(i);u.setHours(0,0,0,0),p=u.getTime()}else p=Math.floor(i/c)*c;let m=Math.floor((r-p)/c)+1;if(m>h)p=p+(m-h)*c,m=h;else if(m<12){let u=12-m;p=Math.max(0,p-u*c),m=12}let $=Array.from({length:m*b},(u,y)=>{let k=Math.floor(y/b),E=y%b,W=p+k*c+E*M;return{startMs:W,endMs:W+M,tokens:0,requests:0,costUsd:0}});for(let u of t){let k=u.timestampMs-p;if(k<0)continue;let E=Math.floor(k/c);if(E<0||E>=m)continue;let W=Math.min(b-1,Math.floor((k-E*c)/M)),A=$[E*b+W];A&&(A.requests+=1,A.tokens+=u.inputTokens+u.cacheReadTokens+u.outputTokens,A.costUsd+=u.costUsd)}let v=u=>e==="requests"?u.requests:e==="cost"?u.costUsd:u.tokens,B=$.filter(u=>u.requests>0),q=B.length>0?Math.max(...B.map(v),1e-4):1,G=30,R=3,Z=(646-G-4)/m-R,O=Number(Math.max(10,Math.min(14.5,Z)).toFixed(1)),w=O+R,z=14,_=G+m*w+2,P=z+b*w+2,U=s?"#7c8496":"#94a3b8",Q=Math.max(2,Math.ceil(m/8)),K=[],st="",nt=-99;for(let u=0;u<m;u++){let y=u===m-1;if(u%Q!==0&&!y||y&&u-nt<3)continue;let k=S(p+u*c);if(k===st&&!y)continue;st=k,nt=u;let E=y?G+m*w-R:G+u*w,W=y?"end":"start";K.push(`<text x="${E.toFixed(1)}" y="10" text-anchor="${W}" fill="${U}" font-size="8.5">${k}</text>`)}let lt=g.map(u=>`<text x="0" y="${(z+u.row*w+O-2).toFixed(1)}" fill="${U}" font-size="8.5">${u.text}</text>`).join(""),ct=[];for(let u=0;u<m;u++)for(let y=0;y<b;y++){let k=$[u*b+y],E=v(k),W=0;if(E>0){let j=E/q;W=j>.72?4:j>.44?3:j>.18?2:1}let A=G+u*w,Y=z+y*w,N=k.requests>0?`${x(k.startMs,k.endMs)} \xB7 ${k.requests} \u6B21\u8BF7\u6C42 \xB7 Token ${T(k.tokens)} \xB7 \u4F30 ${at(k.costUsd,!0)}`:`${x(k.startMs,k.endMs)} \xB7 \u65E0\u8BF7\u6C42`;ct.push(`<rect x="${A.toFixed(1)}" y="${Y.toFixed(1)}" width="${O}" height="${O}" rx="2.5" fill="${a[W]}"><title>${D(N)}</title></rect>`)}let mt=a.map(u=>`<span class="cv-hm-sq" style="background:${u};"></span>`).join(""),L=he(i,r),C=be(l);return{html:`
    <div class="cv-hm-wrap">
      <svg class="cv-hm-svg" style="max-width:${_.toFixed(0)}px;" viewBox="0 0 ${_.toFixed(0)} ${P.toFixed(0)}" preserveAspectRatio="xMinYMid meet">
        ${K.join("")}
        ${lt}
        ${ct.join("")}
      </svg>
    </div>
    <div class="cv-hm-legend">
      <span class="cv-lbl">\u6D3B\u8DC3 ${B.length} \u4E2A\u65F6\u6BB5 \xB7 \u6301\u7EED ${C}\uFF08${f}\uFF09</span>
      <span class="cv-hm-scale"><span>\u5C11</span>${mt}<span>\u591A</span></span>
    </div>
  `,rangeLabel:L,spanText:C,unitText:f}}function fe(n){let e=n.session,s=e?.contextUsedTokens??0,a=e?.contextMaxTokens??0,t=e?.contextUsagePercent??0,o=Math.max(0,a-s),i=e?.totalInputTokens??0,r=e?.totalCacheReadTokens??0,l=e?.totalOutputTokens??0,d=i+r+l,c=e?.recentTurns??[],b=c.length>0?c[c.length-1]:null,f=e?.categories??[],g=f.reduce((w,z)=>w+z.tokens,0)||s||1,S=a>0&&t>=80,x=c.filter(w=>w.deltaTokens>0).map(w=>w.deltaTokens),h=x.length>0?x.reduce((w,z)=>w+z,0)/x.length:0,M=a*.8,p=a<=0?"":s>=M?"\u5DF2\u8D85 80% \u8B66\u6212\u7EBF":h>500?`\u8DDD 80% \u7EA6 ~${Math.max(1,Math.floor((M-s)/h))} \u8F6E`:`\u8DDD 80% \u5C1A\u4F59 ${T(M-s)}`,m=i+r,$=m>0?Math.round(r*.9/m*100):0,v=e&&e.estimatedCostUsd>0&&$>0?e.estimatedCostUsd*($/Math.max(12,100-$)):0,B=!e||a<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:t>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:t>=60?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5145\u88D5"},q=f.length>0&&a>0?f.map((w,z)=>`<span class="cv-seg-bar" style="width:${Math.max(.8,Math.min(100,w.tokens/a*100)).toFixed(2)}%;background:${ot[z%ot.length]}" title="${D(w.label)}: ${T(w.tokens)} (${w.percent}%)"></span>`).join(""):`<span class="cv-seg-bar" style="width:${Math.min(100,t).toFixed(1)}%;background:${t>=80?"#f43f5e":t>=60?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,G=Math.max(1,i+r+l),R=n.subTrack==="comp"?f.length>0?f.map((w,z)=>`<span class="cv-seg-bar" style="width:${Math.max(1.2,w.tokens/g*100).toFixed(2)}%;background:${ot[z%ot.length]}" title="${D(w.label)}: ${T(w.tokens)}"></span>`).join(""):'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:i,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:r,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:l,col:"#a78bfa"}].filter(w=>w.val>0).map(w=>`<span class="cv-seg-bar" style="width:${(w.val/G*100).toFixed(2)}%;background:${w.col}" title="${w.lbl}: ${T(w.val)}"></span>`).join("")||'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>',Z=n.subTrack==="comp"?f.length>0?f.slice(0,4).map((w,z)=>`<span class="cv-legend-item"><span class="cv-dot" style="background:${ot[z%ot.length]}"></span>${D(w.label)} ${T(w.tokens)}</span>`).join(""):'<span class="cv-legend-item">\u7B49\u5F85\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u7C7B\u660E\u7EC6</span>':`
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u65B0\u589E ${T(i)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>\u7F13\u8BFB ${T(r)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${T(l)}</span>
      `,O=St.map(w=>`<button type="button" class="cv-viz-btn${w.id===n.vizStyle?" is-active":""}" data-viz="${w.id}" title="${D(w.label)}\uFF1A${D(w.desc)}">${w.short}</button>`).join("");return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-model-badge">${D(n.modelLabel)}</span>
        <span class="cv-pill ${B.cls}">${B.txt}</span>
        <span class="cv-pill">${e?`${e.generationCount} \u8F6E \xB7 ${e.stepCount} \u6B65`:"\u7B49\u5F85\u8BFB\u53D6"}</span>
        ${e&&e.compactionCount>0?`<span class="cv-pill is-warn">\u5DF2\u538B\u7F29 ${e.compactionCount}</span>`:""}
        ${e&&e.subagentCount>0?`<span class="cv-pill">\u5B50\u4EE3\u7406 ${e.subagentCount}</span>`:""}
      </div>
      <div class="cv-top-acts">
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u672C\u5730\u6570\u636E">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="open-lab" title="\u6253\u5F00 Model Lab \u5143\u7D20\u5468\u671F\u8868">\u2726</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-ctx-grid">
        <div class="cv-viz-col">
          <div class="cviz-stage" data-viz-stage="1"></div>
        </div>
        <div class="cv-ctx-right">
          <div class="cv-nums-row">
            <div>
              <span class="cv-used-big">${a>0?T(s):"--"}</span>
              <span class="cv-limit-sub"> / ${a>0?T(a):"--"}</span>
            </div>
            ${S?'<button type="button" class="cv-compact-btn" data-act="compact" title="\u4E0A\u4E0B\u6587\u5DF2\u8D85\u8FC7 80%\uFF0C\u5B89\u5168\u53D1\u9001 /compact \u538B\u7F29\uFF08\u82E5\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u4E0D\u4F1A\u8986\u76D6\uFF09">\u26A1 \u538B\u7F29</button>':`<span class="cv-eta-hint">${D(p)}</span>`}
          </div>
          <div class="cv-rem-line">
            <span>${a>0?`\u5DF2\u5360 ${t}% \xB7 \u5269\u4F59 ${T(o)}`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA"}</span>
            ${S?`<span class="cv-eta-warn">${D(p)}</span>`:""}
          </div>
          ${n.compactNotice?`<div class="cv-notice">${D(n.compactNotice)}</div>`:""}

          <div class="cv-track-head">
            <span class="cv-lbl">\u53CC\u8F68\u7ED3\u6784</span>
            <div class="cv-seg">
              <button type="button" class="${n.subTrack==="comp"?"is-active":""}" data-subtrack="comp">\u5DF2\u7528\u6784\u6210</button>
              <button type="button" class="${n.subTrack==="cache"?"is-active":""}" data-subtrack="cache">\u7F13\u5B58\u7ED3\u6784</button>
            </div>
          </div>
          <div class="cv-main-track" title="\u4E3B\u8F68\uFF1A\u5F53\u524D\u5360\u7528\u5360\u6A21\u578B\u7A97\u53E3\u4E0A\u9650\u6BD4\u4F8B\uFF0860% \u504F\u9AD8 / 80% \u8B66\u6212\uFF09">
            <div class="cv-zone-warn"></div>
            <div class="cv-zone-crit"></div>
            ${q}
          </div>
          <div class="cv-sub-track" title="\u526F\u8F68\uFF1A\u5185\u90E8\u6784\u6210\u653E\u5927\u81F3 100%">
            ${R}
          </div>
          <div class="cv-legend">${Z}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="\u5207\u6362\u4E0A\u4E0B\u6587\u5360\u6BD4\u6837\u5F0F">${O}</div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u7F13\u5B58\u547D\u4E2D</div>
        <div class="cv-kpi-val is-save">${e?`${e.cacheHitRate}%`:"--"}</div>
        <div class="cv-kpi-sub">\u7F13\u8BFB ${T(r)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u672C\u4F1A\u8BDD\u603B\u8BA1</div>
        <div class="cv-kpi-val">${d>0?T(d):"--"}</div>
        <div class="cv-kpi-sub">\u8F93\u51FA ${T(l)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6D41\u5F0F / \u9996\u5B57</div>
        <div class="cv-kpi-val is-speed">${e?.streamingTps?`${e.streamingTps}`:"--"}</div>
        <div class="cv-kpi-sub">${e?.avgTtftMs?`TTFT ${rt(e.avgTtftMs)}`:"tok/s"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u53C2\u8003\u4F30\u7B97</div>
        <div class="cv-kpi-val">${e?at(e.estimatedCostUsd):"--"}</div>
        <div class="cv-kpi-sub">${v>.005?`\u7F13\u5B58\u7701 ${at(v)}`:"\u672C\u5730\u6D4B\u7B97"}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u5168\u666F\u8109\u51B2\u8D8B\u52BF</span>
        <div class="cv-seg">
          <button type="button" class="${n.trendMode==="total"?"is-active":""}" data-trend="total">\u603B\u91CF</button>
          <button type="button" class="${n.trendMode==="delta"?"is-active":""}" data-trend="delta">\u589E\u91CF \u0394</button>
        </div>
      </div>
      ${ue(e,n.trendMode,n.isDark)}
    </div>

    ${b?`
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>\u6700\u65B0\u7B2C ${b.idx} \u8F6E\u8C03\u7528\u660E\u7EC6</span>
          <span>${Lt(b.timestampMs)} \xB7 ${D(Wt(b.modelName!=="Unknown"?b.modelName:n.modelLabel))}</span>
        </div>
        <div class="cv-latest-grid">
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u4E0A\u4E0B\u6587\u589E\u91CF</div>
            <div class="cv-latest-v ${b.deltaTokens<0?"is-down":"is-up"}">${b.deltaTokens>=0?"+":""}${T(b.deltaTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u65B0\u589E / \u7F13\u8BFB</div>
            <div class="cv-latest-v">${T(b.inputTokens)} / ${T(b.cacheReadTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u672C\u8F6E\u4EA7\u51FA</div>
            <div class="cv-latest-v">${T(b.outputTokens)}${b.thinkingTokens>0?` (\u601D${T(b.thinkingTokens)})`:""}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u901F\u7387 / \u8017\u65F6</div>
            <div class="cv-latest-v">${b.tps?`${b.tps} t/s`:"\u2014"} \xB7 ${rt(b.durationMs??b.streamingMs)}</div>
          </div>
        </div>
      </div>`:""}
  `}function ve(n){let e=n.session,s=e?.recentTurns??[],a=e?.streamingTps??null,t=e?.peakTps??null,o=e?.avgTtftMs??null,i=e?.totalOutputTokens??0,r=e?.totalThinkingTokens??0,l=Math.max(0,i-r),d=Math.max(1,l+r),c=Math.round(l/d*100),b=100-c,f=s.map(h=>h.durationMs??h.streamingMs).filter(h=>!!(h&&h>0)),g=f.length>0?Math.round(f.reduce((h,M)=>h+M,0)/f.length):null,S=a===null?{cls:"",txt:"\u5F85\u751F\u6210"}:a>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:a>=50?{cls:"is-warn",txt:"\u9AD8\u6548\u7A33\u5065"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"},x=[...s].reverse().slice(0,8);return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-model-badge">${D(n.modelLabel)}</span>
        <span class="cv-pill ${S.cls}">\u26A1 ${S.txt}</span>
        ${e?.lastModifiedMs?`<span class="cv-lbl">\u66F4\u65B0\u4E8E ${pe(e.lastModifiedMs)}</span>`:""}
      </div>
      <div class="cv-top-acts">
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u901F\u5EA6\u6570\u636E">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    <div class="cv-kpi-2" style="margin-bottom:7px;">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u4F1A\u8BDD\u5E73\u5747\u6D41\u5F0F\u901F\u7387</div>
        <div class="cv-kpi-val is-speed">${a!==null?`${a} tok/s`:"-- tok/s"}</div>
        <div class="cv-kpi-sub">\u57FA\u4E8E ${e?.generationCount??0} \u8F6E\u6D41\u5F0F\u8F93\u51FA</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5355\u8F6E\u5CF0\u503C\u901F\u7387</div>
        <div class="cv-kpi-val">${t!==null?`${t} tok/s`:"-- tok/s"}</div>
        <div class="cv-kpi-sub">\u6700\u9AD8\u7EAF\u6D41\u5F0F\u541E\u5410</div>
      </div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5E73\u5747\u9996\u5B57</div>
        <div class="cv-kpi-val">${rt(o)}</div>
        <div class="cv-kpi-sub">TTFT \u54CD\u5E94</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5E73\u5747\u603B\u8017\u65F6</div>
        <div class="cv-kpi-val">${rt(g)}</div>
        <div class="cv-kpi-sub">\u7AEF\u5230\u7AEF\u5355\u8F6E</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6DF1\u5EA6\u601D\u8003</div>
        <div class="cv-kpi-val">${r>0?T(r):"--"}</div>
        <div class="cv-kpi-sub">\u5360\u8F93\u51FA ${i>0?`${b}%`:"--"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6709\u6548\u8F6E\u6B21</div>
        <div class="cv-kpi-val">${s.filter(h=>h.tps).length}/${e?.generationCount??0}</div>
        <div class="cv-kpi-sub">\u6B65\u6570 ${e?.stepCount??0}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u5404\u8F6E\u541E\u5410\u901F\u7387\u8D70\u52BF</span>
        <div class="cv-seg">
          <button type="button" class="${n.speedChart==="line"?"is-active":""}" data-speedchart="line">\u8D8B\u52BF\u56FE</button>
          <button type="button" class="${n.speedChart==="bar"?"is-active":""}" data-speedchart="bar">\u67F1\u72B6\u56FE</button>
        </div>
      </div>
      ${me(e,n.speedChart,n.isDark)}
      <div class="cv-sub-track" style="height:5px;margin-top:6px;">
        <span class="cv-seg-bar" style="width:${i>0?c:0}%;background:#38bdf8"></span>
        <span class="cv-seg-bar" style="width:${i>0?b:0}%;background:#f59e0b"></span>
      </div>
      <div class="cv-legend">
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u6B63\u6587\u54CD\u5E94 ${T(l)} (${i>0?c:0}%)</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003 ${T(r)} (${i>0?b:0}%)</span>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u9010\u8F6E\u6027\u80FD\u660E\u7EC6</span>
        <span>\u6700\u65B0 ${x.length} \u8F6E</span>
      </div>
      ${x.length>0?`<table class="cv-tbl">
              <thead>
                <tr>
                  <th>\u65F6\u95F4</th>
                  <th>\u8F6E\u6B21</th>
                  <th class="r">\u9996\u5B57</th>
                  <th class="r">\u8017\u65F6</th>
                  <th class="r">\u901F\u7387</th>
                  <th class="r">\u4EA7\u51FA / \u0394</th>
                </tr>
              </thead>
              <tbody>
                ${x.map(h=>{let M=h.durationMs??h.streamingMs,p=M?M>=3e4?"slow":M>=1e4?"mid":"fast":"",m=h.tps?h.tps>=95?"fast":h.tps>=50?"mid":"slow":"";return`<tr>
                      <td class="mut">${Lt(h.timestampMs)}</td>
                      <td>#${h.idx}</td>
                      <td class="r">${rt(h.ttftMs)}</td>
                      <td class="r ${p}">${rt(M)}</td>
                      <td class="r ${m}">${h.tps?`${h.tps} t/s`:"\u2014"}</td>
                      <td class="r">${T(h.outputTokens)} / ${h.deltaTokens>=0?"+":""}${T(h.deltaTokens)}</td>
                    </tr>`}).join("")}
              </tbody>
            </table>`:'<div class="cv-empty">\u5C1A\u65E0\u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u8BB0\u5F55\u3002</div>'}
    </div>
  `}function xe(n,e){let s=n?.contextUsedTokens??0,a=n?.totalInputTokens??0,t=n?.totalCacheReadTokens??0,o=n?.totalOutputTokens??0,i=n?.totalThinkingTokens??0,r=a+t+o,l=n?.categories??[],d=a+t,c=d>0?Math.round(t*.9/d*100):0,b=n&&n.estimatedCostUsd>0&&c>0?n.estimatedCostUsd*(c/Math.max(12,100-c)):0,f=[{lbl:"\u65B0\u589E\u8F93\u5165",val:a,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:t,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:o,col:"#a78bfa"}],g=Math.max(1,a+t+o),S=30,x=2*Math.PI*S,h=0,M=f.map(p=>{if(p.val<=0)return"";let m=p.val/g,$=m*x,v=-h*x;return h+=m,`<circle cx="38" cy="38" r="${S}" fill="none" stroke="${p.col}" stroke-width="8.5" stroke-dasharray="${$.toFixed(2)} ${(x-$).toFixed(2)}" stroke-dashoffset="${v.toFixed(2)}" transform="rotate(-90 38 38)" />`}).join("");return`
    <div class="cv-session-split">
      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210</span>
          <span>\u4F30 ${n?at(n.estimatedCostUsd):"$0.00"}</span>
        </div>
        <div class="cv-donut-grid">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${S}" fill="none" stroke="${e?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="8.5" />
            ${M}
            <text x="38" y="36" text-anchor="middle" fill="${e?"#f1f5f9":"#0f172a"}" font-size="11" font-weight="700">${r>0?T(r):"--"}</text>
            <text x="38" y="47" text-anchor="middle" fill="${e?"#989fae":"#64748b"}" font-size="7.5">\u672C\u4F1A\u8BDD</text>
          </svg>
          <div>
            ${f.map(p=>`
              <div class="cv-donut-row">
                <span class="cv-legend-item"><span class="cv-dot" style="background:${p.col}"></span>${p.lbl}</span>
                <span><strong>${T(p.val)}</strong> <span class="cv-lbl">(${r>0?Math.round(p.val/g*100):0}%)</span></span>
              </div>`).join("")}
            <div class="cv-donut-row">
              <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003</span>
              <span><strong>${T(i)}</strong></span>
            </div>
          </div>
        </div>
        ${t>0?`<div class="cv-save-strip">
                <span>\u2726 \u7F13\u5B58\u547D\u4E2D ${n?.cacheHitRate??0}%</span>
                <span>\u7701\u7EA6 ${c}% \u8F93\u5165\u8D39${b>.005?`\uFF08\u2248${at(b)}\uFF09`:""}</span>
              </div>`:""}
      </div>

      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u4E0A\u4E0B\u6587\u89E3\u5256\u53F0 \xB7 \u5206\u7C7B\u6E05\u5355</span>
          <span>${l.length>0?`${l.length} \u7C7B \xB7 ${T(s)}`:"\u6682\u65E0\u660E\u7EC6"}</span>
        </div>
        ${l.length>0?l.map((p,m)=>`
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item" style="color:${e?"#e2e8f0":"#1e293b"};">
                      <span class="cv-dot" style="background:${ot[m%ot.length]}"></span>
                      <span>${D(p.label)}</span>
                    </span>
                    <span><strong>${T(p.tokens)}</strong> <span class="cv-lbl">(${p.percent}%)</span></span>
                  </div>
                  <div class="cv-bar-track">
                    <div class="cv-bar-fill" style="width:${Math.min(100,p.percent)}%;background:${ot[m%ot.length]}"></div>
                  </div>
                  ${p.children&&p.children.length>0?`<div class="cv-chips">${p.children.slice(0,5).map($=>`<span class="cv-chip">${D($.label)} \xB7 ${T($.tokens)}</span>`).join("")}</div>`:""}
                </div>`).join(""):'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
      </div>
    </div>
  `}function ye(n){let e=n.session,s=e?.allTurns&&e.allTurns.length>0?e.allTurns:e?.recentTurns??[],a=[...s].reverse(),t=e?.generationCount??s.length,o=e?.totalInputTokens??0,i=e?.totalCacheReadTokens??0,r=e?.totalOutputTokens??0,l=e?.totalThinkingTokens??0,d=o+i+r,c=e?.cacheHitRate??0,b=e?.estimatedCostUsd??0,f=0,g=0,S=0,x=0,h=0,M=0;for(let v of s){let B=v.inputTokens+v.cacheReadTokens+v.outputTokens;v.cacheHitRate>=80?(f+=1,g+=B,S+=v.costUsd):(x+=1,h+=B,M+=v.costUsd)}let p=ge(s,n.heatmapMetric,n.isDark),m=n.usageFilter==="high_cache"?a.filter(v=>v.cacheHitRate>=80):n.usageFilter==="low_cache"?a.filter(v=>v.cacheHitRate<80):a,$=m.length>0?m.slice(0,100).map(v=>{let B=v.durationMs??v.streamingMs,q=B?B>=3e4?"slow":B>=1e4?"mid":"fast":"mut",G=v.inputTokens+v.cacheReadTokens,R=`\u7B2C #${v.idx} \u8F6E \xB7 \u65B0\u589E\u8F93\u5165 ${T(v.inputTokens)} + \u7F13\u5B58\u8BFB\u53D6 ${T(v.cacheReadTokens)}`,Z=v.thinkingTokens>0?`\u603B\u8F93\u51FA ${T(v.outputTokens)}\uFF08\u542B\u6DF1\u5EA6\u601D\u8003 ${T(v.thinkingTokens)}\uFF09`:`\u603B\u8F93\u51FA ${T(v.outputTokens)}`,O=(v.status??"ok")==="ok";return`<tr>
              <td class="mut" title="\u7B2C #${v.idx} \u8F6E">${Lt(v.timestampMs)}</td>
              <td class="cv-mod-cell" title="${D(v.modelName)}">${D(Wt(v.modelName))}</td>
              <td class="r" title="${D(R)}">${T(G)}</td>
              <td class="r" title="${D(Z)}">${T(v.outputTokens)}</td>
              <td class="r">${v.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${at(v.costUsd,!0)}</td>
              <td class="r">${Ft(v.ttftMs)}</td>
              <td class="r ${q}">${Ft(B)}</td>
              <td class="r">${v.tps?`${v.tps} tok/s`:"\u2014"}</td>
              <td class="r"><span class="cv-st ${O?"is-ok":"is-err"}">\u25CF ${O?"\u6210\u529F":"\u5F02\u5E38"}</span></td>
            </tr>`}).join(""):'<tr><td colspan="10" class="cv-empty">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u8BF7\u6C42\u660E\u7EC6\u8BB0\u5F55</td></tr>';return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-lbl" style="font-weight:600;color:${n.isDark?"#cbd5e1":"#334155"};">\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5</span>
        ${p.rangeLabel?`<span class="cv-pill">${D(p.rangeLabel)}</span>`:""}
        <span class="cv-pill">\u547D\u4E2D ${c}%</span>
        <span class="cv-pill is-ok">\u4F30 ${at(b)}</span>
      </div>
      <div class="cv-top-acts">
        <div class="cv-seg">
          <button type="button" class="${n.heatmapMetric==="tokens"?"is-active":""}" data-hm="tokens">Token</button>
          <button type="button" class="${n.heatmapMetric==="requests"?"is-active":""}" data-hm="requests">\u8BF7\u6C42</button>
          <button type="button" class="${n.heatmapMetric==="cost"?"is-active":""}" data-hm="cost">\u8D39\u7528</button>
        </div>
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    <div class="cv-card" style="padding:8px 10px;">
      ${p.html}
    </div>

    <div class="cv-summary-line">
      <span>${t} \u4E2A\u8BF7\u6C42 \xB7 \u65B0\u589E\u8F93\u5165 ${T(o)} \xB7 \u8F93\u51FA ${T(r)}${l>0?`\uFF08\u601D\u8003 ${T(l)}\uFF09`:""} \xB7 \u7F13\u5B58\u8BFB\u53D6 ${T(i)}${e&&e.compactionCount>0?` \xB7 \u538B\u7F29 ${e.compactionCount} \u6B21`:""}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${n.usageFilter==="all"?" is-active":""}" data-ufilter="all">
        <div class="cv-fcard-k">\u5168\u90E8\u8BF7\u6C42</div>
        <div class="cv-fcard-v"><strong>${t}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${T(d)} token \xB7 \u4F30 ${at(b)}</div>
      </button>
      <button type="button" class="cv-fcard${n.usageFilter==="high_cache"?" is-active":""}" data-ufilter="high_cache">
        <div class="cv-fcard-k">\u9AD8\u7F13\u5B58\u547D\u4E2D (\u226580%)</div>
        <div class="cv-fcard-v"><strong>${f}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${T(g)} token \xB7 \u4F30 ${at(S)}</div>
      </button>
      <button type="button" class="cv-fcard${n.usageFilter==="low_cache"?" is-active":""}" data-ufilter="low_cache">
        <div class="cv-fcard-k">\u4F4E\u547D\u4E2D / \u51B7\u542F\u52A8 (&lt;80%)</div>
        <div class="cv-fcard-v"><strong>${x}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${T(h)} token \xB7 \u4F30 ${at(M)}</div>
      </button>
    </div>

    <div class="cv-view-bar">
      <span class="cv-lbl">${n.usageView==="requests"?`\u5F53\u524D\u4F1A\u8BDD ${m.length} \u6761\u8BF7\u6C42\u8BB0\u5F55\uFF08\u60AC\u505C\u8F93\u5165/\u8F93\u51FA\u53EF\u770B\u7F13\u5B58\u4E0E\u601D\u8003\u660E\u7EC6\uFF09`:"\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210\u4E0E\u4E0A\u4E0B\u6587\u5206\u7C7B\u89E3\u5256\u53F0"}</span>
      <div class="cv-seg">
        <button type="button" class="${n.usageView==="requests"?"is-active":""}" data-uview="requests">\u8BF7\u6C42\u660E\u7EC6</button>
        <button type="button" class="${n.usageView==="session"?"is-active":""}" data-uview="session">\u672C\u4F1A\u8BDD\u62C6\u89E3</button>
      </div>
    </div>

    ${n.usageView==="requests"?`
      <div class="cv-req-wrap">
        <table class="cv-req-tbl">
          <thead>
            <tr>
              <th>\u65F6\u95F4</th>
              <th>\u5B9E\u9645\u6A21\u578B</th>
              <th class="r">\u8F93\u5165</th>
              <th class="r">\u8F93\u51FA</th>
              <th class="r">\u7F13\u5B58\u547D\u4E2D\u7387</th>
              <th class="r">\u8D39\u7528</th>
              <th class="r">\u9996\u5B57\u8017\u65F6</th>
              <th class="r">\u8017\u65F6</th>
              <th class="r">\u901F\u5EA6</th>
              <th class="r">\u72B6\u6001</th>
            </tr>
          </thead>
          <tbody>${$}</tbody>
        </table>
      </div>`:xe(e,n.isDark)}
  `}function jt(n){return n.kind==="context"?fe(n):n.kind==="speed"?ve(n):ye(n)}function Rt(n){return n==="usage"?692:n==="speed"?478:468}function Ut(n,e){let s=n?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",a=n?"rgba(255, 255, 255, 0.033)":"#f8fafc",t=n?"rgba(255, 255, 255, 0.032)":"#ffffff",o=n?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)",i=n?"rgba(255, 255, 255, 0.072)":"rgba(148, 163, 184, 0.18)",r=n?"#eceef2":"#0f172a",l=n?"#949cad":"#64748b",d=n?"rgba(255, 255, 255, 0.07)":"rgba(15, 23, 42, 0.045)",c=n?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)",b=n?"#818cf8":"#4f46e5",f=n?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.42) 50%, transparent 92%)";return`
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${Rt(e)}px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${s};
      border: 1px solid ${o};
      border-radius: 12px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${n?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${n?"0.72":"0.18"}),
        0 3px 12px rgba(15, 23, 42, ${n?"0.32":"0.05"});
      color: ${r};
      font: 10.5px/1.38 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      overflow: hidden;
    }
    .cv-panel::before {
      content: "";
      position: absolute;
      left: 24px; right: 24px; top: 0; height: 1px;
      background: ${f};
      pointer-events: none;
      z-index: 3;
    }
    .cv-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      display: block;
      padding: 9px 11px 10px;
    }
    .cv-body::-webkit-scrollbar { width: 4px; height: 4px; }
    .cv-body::-webkit-scrollbar-thumb { background: ${o}; border-radius: 99px; }

    /* \u65E0\u5927\u6807\u9898\u680F\uFF1A\u6781\u7B80\u9996\u884C\u4FE1\u606F\u4E0E\u5FAE\u6309\u94AE */
    .cv-top-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 7px;
    }
    .cv-top-pills {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4.5px;
      min-width: 0;
    }
    .cv-top-acts {
      display: flex;
      align-items: center;
      gap: 3px;
      flex-shrink: 0;
    }
    .cv-icon-btn {
      display: inline-grid;
      place-items: center;
      width: 21px;
      height: 21px;
      padding: 0;
      margin: 0;
      border-radius: 5.5px;
      border: 1px solid transparent;
      background: transparent;
      color: ${l};
      font-size: 11.5px;
      line-height: 1;
      cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .cv-icon-btn:hover { background: ${d}; color: ${r}; border-color: ${i}; }

    .cv-model-badge {
      display: inline-block;
      font-size: 9.5px;
      font-weight: 600;
      line-height: 1.25;
      padding: 1.5px 6.5px;
      border-radius: 5px;
      background: ${n?"rgba(56, 189, 248, 0.14)":"rgba(14, 165, 233, 0.10)"};
      border: 1px solid ${n?"rgba(56, 189, 248, 0.34)":"rgba(14, 165, 233, 0.28)"};
      color: ${n?"#7dd3fc":"#0369a1"};
    }
    .cv-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      font-size: 9px;
      font-weight: 600;
      line-height: 1.25;
      padding: 1.5px 6px;
      border-radius: 999px;
      border: 1px solid ${i};
      background: ${a};
      color: ${l};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .cv-pill.is-ok {
      background: rgba(16, 185, 129, 0.13);
      border-color: rgba(16, 185, 129, 0.32);
      color: ${n?"#6ee7b7":"#047857"};
    }
    .cv-pill.is-warn {
      background: rgba(245, 158, 11, 0.13);
      border-color: rgba(245, 158, 11, 0.36);
      color: ${n?"#fcd34d":"#b45309"};
    }
    .cv-pill.is-danger {
      background: rgba(244, 63, 94, 0.14);
      border-color: rgba(244, 63, 94, 0.40);
      color: ${n?"#fda4af":"#be123c"};
    }

    .cv-card {
      display: block;
      background: ${a};
      border: 1px solid ${i};
      border-radius: 9px;
      padding: 8px 10px;
      margin-bottom: 7px;
    }
    .cv-card:last-child { margin-bottom: 0; }
    .cv-sec-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 5px;
      font-size: 9.5px;
      font-weight: 600;
      color: ${l};
    }
    .cv-lbl { font-size: 9px; color: ${l}; }
    .cv-empty { font-size: 9.5px; color: ${l}; text-align: center; padding: 10px 0; }

    /* \u4E0A\u4E0B\u6587\u53EF\u89C6\u5316\u53CC\u5217\u5E03\u5C40 */
    .cv-ctx-grid {
      display: grid;
      grid-template-columns: 118px minmax(0, 1fr);
      gap: 11px;
      align-items: center;
    }
    .cv-viz-col {
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .cv-ctx-right { min-width: 0; display: block; }
    .cv-nums-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 2px;
    }
    .cv-used-big {
      font-size: 17px;
      font-weight: 700;
      line-height: 1.15;
      letter-spacing: -0.025em;
      font-variant-numeric: tabular-nums;
      color: ${r};
    }
    .cv-limit-sub { font-size: 10px; font-weight: 500; color: ${l}; font-variant-numeric: tabular-nums; }
    .cv-rem-line {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 9.5px;
      font-weight: 600;
      color: ${n?"#5eead4":"#0f766e"};
      font-variant-numeric: tabular-nums;
      margin-bottom: 7px;
    }
    .cv-eta-hint { font-size: 9px; color: ${l}; white-space: nowrap; }
    .cv-eta-warn { font-size: 9px; color: ${n?"#fda4af":"#be123c"}; font-weight: 600; white-space: nowrap; }

    /* \u226580% \u4E00\u952E\u538B\u7F29\u6309\u94AE */
    .cv-compact-btn {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      height: 22px;
      padding: 0 8px;
      border-radius: 999px;
      border: 1px solid rgba(244, 63, 94, 0.48);
      background: linear-gradient(135deg, rgba(244, 63, 94, 0.22), rgba(249, 115, 22, 0.20));
      color: ${n?"#fecdd3":"#be123c"};
      font: 650 9.5px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      cursor: pointer;
      white-space: nowrap;
      transition: filter 140ms ease, transform 120ms ease;
    }
    .cv-compact-btn:hover { filter: brightness(1.12); transform: translateY(-0.5px); }
    .cv-notice {
      font-size: 9px;
      color: ${n?"#fcd34d":"#b45309"};
      background: rgba(245, 158, 11, 0.12);
      border: 1px solid rgba(245, 158, 11, 0.28);
      border-radius: 5px;
      padding: 3px 6px;
      margin-bottom: 6px;
    }

    /* 7 \u79CD\u53EF\u89C6\u5316\u6837\u5F0F\u5207\u6362\u6761 */
    .cv-viz-bar {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 3px;
      margin-top: 8px;
      padding-top: 7px;
      border-top: 1px solid ${i};
    }
    .cv-viz-btn {
      border: 1px solid transparent;
      background: ${n?"rgba(255,255,255,0.035)":"rgba(15,23,42,0.035)"};
      color: ${l};
      border-radius: 5.5px;
      padding: 3.5px 2px;
      font: 600 9px/1.15 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      cursor: pointer;
      white-space: nowrap;
      text-align: center;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .cv-viz-btn:hover { background: ${d}; color: ${r}; }
    .cv-viz-btn.is-active {
      background: ${n?"rgba(56, 189, 248, 0.18)":"#ffffff"};
      border-color: ${n?"rgba(56, 189, 248, 0.42)":"rgba(99, 102, 241, 0.36)"};
      color: ${n?"#7dd3fc":b};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${n?"0.32":"0.07"});
    }

    /* \u8FF7\u4F60\u5206\u6BB5\u5207\u4E38 */
    .cv-track-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 4px;
    }
    .cv-seg {
      display: inline-flex;
      align-items: center;
      padding: 1.5px;
      border-radius: 5.5px;
      gap: 1.5px;
      background: ${n?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)"};
      border: 1px solid ${i};
      flex-shrink: 0;
    }
    .cv-seg button {
      border: none;
      margin: 0;
      background: transparent;
      color: ${l};
      font: 600 9px/1.2 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      padding: 2px 6px;
      border-radius: 4px;
      cursor: pointer;
      white-space: nowrap;
    }
    .cv-seg button.is-active {
      background: ${n?"rgba(255, 255, 255, 0.14)":"#ffffff"};
      color: ${r};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${n?"0.35":"0.08"});
    }

    .cv-main-track {
      position: relative;
      height: 7.5px;
      border-radius: 999px;
      overflow: hidden;
      background: ${c};
      display: flex;
      width: 100%;
    }
    .cv-zone-warn { position: absolute; left: 60%; width: 20%; top: 0; bottom: 0; background: rgba(245, 158, 11, 0.16); pointer-events: none; }
    .cv-zone-crit { position: absolute; left: 80%; width: 20%; top: 0; bottom: 0; background: rgba(244, 63, 94, 0.20); pointer-events: none; }
    .cv-seg-bar { position: relative; z-index: 1; display: block; height: 100%; flex-shrink: 0; }
    .cv-sub-track {
      height: 4.5px;
      border-radius: 999px;
      overflow: hidden;
      display: flex;
      gap: 1.5px;
      background: ${c};
      margin-top: 3.5px;
      width: 100%;
    }
    .cv-legend { display: flex; flex-wrap: wrap; gap: 3px 8px; margin-top: 5px; }
    .cv-legend-item {
      display: inline-flex;
      align-items: center;
      gap: 3.5px;
      font-size: 9px;
      color: ${l};
      font-variant-numeric: tabular-nums;
      line-height: 1.25;
    }
    .cv-dot { width: 5.5px; height: 5.5px; border-radius: 50%; flex-shrink: 0; display: inline-block; }

    /* KPI \u5361\u7247 */
    .cv-kpi-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5.5px; margin-bottom: 7px; }
    .cv-kpi-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
    .cv-kpi {
      background: ${t};
      border: 1px solid ${i};
      border-radius: 8px;
      padding: 6px 8px;
      min-width: 0;
    }
    .cv-kpi-lbl { font-size: 9px; color: ${l}; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cv-kpi-val {
      font-size: 13px;
      font-weight: 700;
      color: ${r};
      line-height: 1.25;
      margin-top: 2px;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .cv-kpi-val.is-speed { color: ${n?"#fbbf24":"#d97706"}; }
    .cv-kpi-val.is-save { color: ${n?"#34d399":"#059669"}; }
    .cv-kpi-sub { font-size: 8.5px; color: ${l}; line-height: 1.25; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .cv-svg-chart { width: 100%; display: block; }
    .cv-chart-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 3px;
      font-size: 9px;
      color: ${l};
      font-variant-numeric: tabular-nums;
    }

    /* \u6700\u65B0\u4E00\u8F6E\u660E\u7EC6 */
    .cv-latest-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; margin-top: 4px; }
    .cv-latest-cell {
      background: ${t};
      border: 1px solid ${i};
      border-radius: 6.5px;
      padding: 4.5px 6.5px;
      min-width: 0;
    }
    .cv-latest-k { font-size: 8.5px; color: ${l}; line-height: 1.2; }
    .cv-latest-v {
      font-size: 10.5px;
      font-weight: 650;
      color: ${r};
      margin-top: 1.5px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-latest-v.is-up { color: ${n?"#fbbf24":"#d97706"}; }
    .cv-latest-v.is-down { color: ${n?"#34d399":"#059669"}; }

    /* \u7D27\u51D1\u6027\u80FD\u8868 */
    .cv-tbl { width: 100%; border-collapse: collapse; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-tbl th {
      text-align: left; font-size: 8.5px; font-weight: 600; color: ${l};
      padding: 0 4px 4.5px; border-bottom: 1px solid ${i};
    }
    .cv-tbl th.r, .cv-tbl td.r { text-align: right; }
    .cv-tbl td {
      padding: 4px 4px;
      border-bottom: 1px solid ${n?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.045)"};
      color: ${r};
      white-space: nowrap;
    }
    .cv-tbl tr:last-child td { border-bottom: none; }
    .cv-tbl .mut, .cv-req-tbl .mut { color: ${l}; }
    .cv-tbl .fast, .cv-req-tbl .fast { color: ${n?"#4ade80":"#16a34a"}; font-weight: 600; }
    .cv-tbl .mid, .cv-req-tbl .mid { color: ${n?"#fbbf24":"#d97706"}; font-weight: 600; }
    .cv-tbl .slow, .cv-req-tbl .slow { color: ${n?"#fb7185":"#e11d48"}; font-weight: 600; }

    /* \u7528\u91CF\u70ED\u529B\u56FE + 3 \u683C\u7B5B\u9009\u5361 + 11 \u5217\u660E\u7EC6\u8868\uFF08\u590D\u523B\u9644\u4EF6\u56FE\u7F8E\u5B66\uFF09 */
    .cv-hm-wrap { width: 100%; overflow-x: auto; }
    .cv-hm-svg { width: 100%; height: auto; display: block; }
    .cv-hm-legend {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 5px;
      font-size: 9px;
      color: ${l};
    }
    .cv-hm-scale { display: inline-flex; align-items: center; gap: 3px; }
    .cv-hm-sq { width: 8.5px; height: 8.5px; border-radius: 2px; display: inline-block; }

    .cv-summary-line {
      font-size: 9.5px;
      color: ${l};
      padding: 1px 2px 6px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-filter-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      background: ${t};
      border: 1px solid ${i};
      border-radius: 9px;
      overflow: hidden;
      margin-bottom: 7px;
    }
    .cv-fcard {
      position: relative;
      text-align: left;
      border: none;
      border-right: 1px solid ${i};
      background: transparent;
      padding: 8px 11px 9px;
      cursor: pointer;
      color: ${r};
      font: inherit;
      transition: background-color 140ms ease;
    }
    .cv-fcard:last-child { border-right: none; }
    .cv-fcard:hover { background: ${d}; }
    .cv-fcard.is-active::after {
      content: "";
      position: absolute;
      left: 0; right: 0; bottom: 0;
      height: 2px;
      background: ${b};
    }
    .cv-fcard-k { font-size: 9.5px; color: ${l}; }
    .cv-fcard-v { margin-top: 2px; font-variant-numeric: tabular-nums; }
    .cv-fcard-v strong { font-size: 16px; font-weight: 700; letter-spacing: -0.02em; color: ${r}; }
    .cv-fcard-v span { font-size: 9.5px; color: ${l}; margin-left: 2px; }
    .cv-fcard-s {
      margin-top: 2px;
      font-size: 9px;
      color: ${l};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .cv-view-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 5px;
    }
    .cv-req-wrap {
      max-height: 224px;
      overflow: auto;
      border: 1px solid ${i};
      border-radius: 9px;
      background: ${t};
    }
    .cv-req-wrap::-webkit-scrollbar { width: 4px; height: 4px; }
    .cv-req-wrap::-webkit-scrollbar-thumb { background: ${o}; border-radius: 99px; }
    .cv-req-tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5px;
      font-variant-numeric: tabular-nums;
    }
    .cv-req-tbl thead th {
      position: sticky;
      top: 0;
      z-index: 2;
      background: ${n?"#181b24":"#f8fafc"};
      color: ${l};
      font-size: 8.5px;
      font-weight: 600;
      text-align: left;
      padding: 6px 6px;
      border-bottom: 1px solid ${i};
      white-space: nowrap;
    }
    .cv-req-tbl th.r, .cv-req-tbl td.r { text-align: right; }
    .cv-req-tbl tbody td {
      padding: 5px 6px;
      border-bottom: 1px solid ${n?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.048)"};
      color: ${r};
      white-space: nowrap;
    }
    .cv-req-tbl tbody tr:last-child td { border-bottom: none; }
    .cv-req-tbl tbody tr:hover td { background: ${d}; }
    .cv-mod-cell { max-width: 132px; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
    .cv-req-tbl td.cost { color: ${n?"#34d399":"#059669"}; font-weight: 600; }
    .cv-st { font-size: 9px; font-weight: 600; }
    .cv-st.is-ok { color: ${n?"#34d399":"#059669"}; }
    .cv-st.is-err { color: ${n?"#fb7185":"#e11d48"}; }

    /* \u672C\u4F1A\u8BDD\u62C6\u89E3\u53CC\u680F */
    .cv-session-split { display: grid; grid-template-columns: 1fr 1.15fr; gap: 7px; }
    .cv-donut-grid { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 10px; align-items: center; }
    .cv-donut-svg { width: 76px; height: 76px; display: block; }
    .cv-donut-row {
      display: flex; align-items: center; justify-content: space-between;
      gap: 6px; font-size: 10px; line-height: 1.35; margin-bottom: 3.5px; font-variant-numeric: tabular-nums;
    }
    .cv-donut-row:last-child { margin-bottom: 0; }
    .cv-save-strip {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-top: 7px; padding: 5px 7px; border-radius: 6.5px;
      background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.24);
      font-size: 9px; color: ${n?"#6ee7b7":"#047857"}; font-variant-numeric: tabular-nums;
    }
    .cv-cat-item { margin-bottom: 6.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-bar-track { height: 4px; border-radius: 99px; background: ${c}; overflow: hidden; margin-top: 2.5px; }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 3.5px; }
    .cv-chip {
      font-size: 8.5px; line-height: 1.25; padding: 1px 5px; border-radius: 4px;
      background: ${n?"rgba(255, 255, 255, 0.06)":"rgba(15, 23, 42, 0.05)"}; color: ${l};
    }

    ${Nt(n)}
  `}var Jt="agy-prism-l2-style",pt="data-agy-prism-inline-monitor",Et="data-agy-prism-lp-bound",te="agy-prism-l2-popover-host",ee="agy-prism-l2-mlab-host",ae="agy-prism-l2-ctxmenu-host",Yt="agy-prism-ctx-viz-style",Kt="agy-prism-speed-chart-mode",Xt="agy-prism-heatmap-metric",$e=[Jt,te,ee,ae,"agy-prism-l2-popover","agy-prism-l2-mlab-popup","agy-prism-l2-ctxmenu"];function At(n,e,s){try{let a=window.localStorage?.getItem(n);if(a&&e.includes(a))return a}catch{}return s}function It(n,e){try{window.localStorage?.setItem(n,e)}catch{}}function we(){let n=document.documentElement;if(n.classList.contains("dark")||n.getAttribute("data-theme")==="dark")return!0;if(n.classList.contains("light")||n.getAttribute("data-theme")==="light")return!1;let s=(getComputedStyle(document.body).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return s?.299*Number(s[1])+.587*Number(s[2])+.114*Number(s[3])<135:!0}function vt(n){return n==="obsidian"?!0:n==="crystal"?!1:we()}function _t(n){if(!n)return null;let e=Object.keys(n).find(c=>c.startsWith("__reactFiber$")||c.startsWith("__reactInternalInstance$"));if(!e)return null;let s=n[e],a=[],t,o,i,r,l,d=0;for(;s&&d<420;){d++;let c=s.memoizedProps??s.pendingProps,b=s.memoizedState,f=[];c&&typeof c=="object"&&(f.push(c),c.value&&typeof c.value=="object"&&f.push(c.value)),b&&typeof b=="object"&&b.memoizedState&&typeof b.memoizedState=="object"&&f.push(b.memoizedState);for(let g of f)a.length===0&&Array.isArray(g.modelOptions)&&g.modelOptions.length>0&&(a=g.modelOptions,g.selectedModel&&typeof g.selectedModel=="object"&&(t=g.selectedModel)),!o&&typeof g.conversationId=="string"&&g.conversationId.length>8&&(o=g.conversationId),!i&&typeof g.setModelConfigByLabelForConversation=="function"&&(i=g.setModelConfigByLabelForConversation?.bind(g)),!r&&typeof g.unwrappedSetSelectedModel=="function"&&(r=g.unwrappedSetSelectedModel?.bind(g)),!l&&typeof g.setCurrentModelConfigByLabel=="function"&&(l=g.setCurrentModelConfigByLabel?.bind(g));if(a.length>0&&(i||r||l))break;s=s.return??null}return a.length===0&&!i&&!r&&!l?null:{modelOptions:a,selectedModel:t,conversationId:o,setByLabel:i,setSelected:r,setCurrentByLabel:l}}function ke(n,e){let s=_t(n);if(!s||s.modelOptions.length===0)return{ok:!1};let a=ut.find(l=>l.id===e.targetEffort)||ut[0],o=(e.targetModelHint||s.selectedModel?.label||(n?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(l=>l.length>=2),i,r=-1;for(let l of s.modelOptions){let d=String(l.label||"");if(!d)continue;let c=0,b=d.toLowerCase();for(let f of o)b.includes(f)&&(c+=10);(a.matchRegex.test(d)||e.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(d))&&(c+=25),c>r&&(r=c,i=l)}if(!i?.label)return{ok:!1};try{if(s.setByLabel)return s.setByLabel(i.label,s.conversationId,!1),{ok:!0,appliedLabel:i.label};if(s.setCurrentByLabel)return s.setCurrentByLabel(i.label),{ok:!0,appliedLabel:i.label};if(s.setSelected)return s.setSelected(i),{ok:!0,appliedLabel:i.label}}catch{return{ok:!1}}return{ok:!1}}function Qt(n){let e=n?.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]')||document.querySelector('.surface-composer-card, [data-testid="agent-input-box"]'),s=e?.querySelector('[data-lexical-editor="true"][contenteditable="true"], [contenteditable="true"][role="textbox"], [contenteditable="true"]')||document.querySelector('[data-lexical-editor="true"][contenteditable="true"], [data-testid="agent-input-box"] [contenteditable="true"]');if(!s)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u672A\u5B9A\u4F4D\u5230\u8F93\u5165\u6846\uFF0C\u5DF2\u590D\u5236 /compact \u5230\u526A\u8D34\u677F"};let a=(s.textContent||"").replace(/\u200b/g,"").trim();if(a.length>0&&a!=="/compact")return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u672A\u8986\u76D6\uFF0C\u5DF2\u590D\u5236 /compact"};if(s.focus(),a!=="/compact")try{document.execCommand("insertText",!1,"/compact")}catch{s.textContent="/compact",s.dispatchEvent(new InputEvent("input",{bubbles:!0,data:"/compact",inputType:"insertText"}))}let t=0,o=12,i=()=>{t++;let l=Array.from(document.querySelectorAll('[role="option"], [role="menuitem"], [data-testid*="slash"], [data-testid*="command"]')).find(c=>{let b=c.getBoundingClientRect();if(b.width===0||b.height===0)return!1;let f=(c.textContent||"").toLowerCase();return f.includes("/compact")||/^\s*compact\b/.test(f)});l&&l.click();let d=e?.querySelector('button[data-testid="send-button"], button[aria-label*="Send"], button[aria-label*="\u53D1\u9001"]')||document.querySelector('button[data-testid="send-button"]');if(d&&!d.disabled){window.setTimeout(()=>{d.disabled||d.click()},60);return}t<o?window.setTimeout(i,75):s.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",code:"Enter",bubbles:!0,cancelable:!0}))};return window.setTimeout(i,110),{ok:!0,message:"\u5DF2\u89E6\u53D1 /compact \u538B\u7F29\u6307\u4EE4"}}function Me(n,e){let s=`
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.55), 0 0 14px rgba(56, 189, 248, 0.30) !important;
    border-radius: 10px !important;
  }
  .mlab-fly-drop {
    position: fixed; width: 26px; height: 26px; border-radius: 6px;
    background: var(--drop-color, #3cc69e); color: #0b0d12;
    font: 700 10.5px/1 -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
    display: grid; place-items: center;
    box-shadow: 0 0 16px var(--drop-color, #3cc69e);
    pointer-events: none; z-index: 2147483600;
  }
  .mlab-boom-canvas {
    position: fixed; inset: 0; width: 100vw; height: 100vh;
    pointer-events: none; z-index: 2147483610;
  }`;return e?n?`${s}
    .surface-composer-card {
      border-radius: 18px !important;
      background: linear-gradient(180deg, rgba(24, 26, 33, 0.96) 0%, rgba(16, 17, 22, 0.98) 100%) !important;
      border: 1px solid rgba(255, 255, 255, 0.11) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 12px 32px -8px rgba(0, 0, 0, 0.52) !important;
    }
    .surface-composer-card:focus-within {
      border-color: rgba(96, 165, 250, 0.44) !important;
      box-shadow: inset 0 1px 0 rgba(186, 224, 255, 0.18), 0 0 0 2px rgba(96, 165, 250, 0.14), 0 14px 36px -8px rgba(0, 0, 0, 0.62) !important;
    }
    .surface-composer-card [data-testid="agent-input-box"] {
      border-color: transparent !important;
      box-shadow: none !important;
      background: transparent !important;
    }
    [data-testid="user-message-bubble"] {
      border-radius: 14px !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
    }
    [data-testid="agent-response"] pre {
      border-radius: 12px !important;
      border: 1px solid rgba(255, 255, 255, 0.08) !important;
    }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.24); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(96, 165, 250, 0.48); }`:`${s}
  .surface-composer-card {
    border-radius: 18px !important;
    background: linear-gradient(180deg, #ffffff 0%, #f7faff 100%) !important;
    border: 1px solid rgba(148, 163, 184, 0.28) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 10px 28px -8px rgba(15, 23, 42, 0.08), 0 2px 6px rgba(15, 23, 42, 0.03) !important;
  }
  .surface-composer-card:focus-within {
    border-color: rgba(59, 130, 246, 0.44) !important;
    box-shadow: inset 0 1px 0 #ffffff, 0 0 0 3px rgba(59, 130, 246, 0.09), 0 12px 32px -8px rgba(15, 23, 42, 0.11) !important;
  }
  .surface-composer-card [data-testid="agent-input-box"] {
    border-color: transparent !important;
    box-shadow: none !important;
    background: transparent !important;
  }
  [data-testid="user-message-bubble"] {
    border-radius: 14px !important;
    border: 1px solid rgba(148, 163, 184, 0.22) !important;
  }
  [data-testid="agent-response"] pre {
    border-radius: 12px !important;
    border: 1px solid rgba(148, 163, 184, 0.20) !important;
  }
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-thumb { background: rgba(100, 116, 139, 0.24); border-radius: 999px; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(59, 130, 246, 0.46); }`:s}function Se(n){let e=n?"#d4d7df":"#334155",s=n?"#f1f5f9":"#0f172a";return`
    *, *::before, *::after { box-sizing: border-box; }
    :host {
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
      flex-shrink: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      user-select: none;
    }
    .bar {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      line-height: 1;
    }
    .unit {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      height: 22px;
      padding: 0 5px;
      margin: 0;
      border: 1px solid transparent;
      border-radius: 6px;
      background: transparent;
      color: ${e};
      font: 500 10.5px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.01em;
      white-space: nowrap;
      cursor: pointer;
      transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    .unit:hover { background: ${n?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)"}; color: ${s}; }
    .unit[aria-expanded="true"] {
      background: ${n?"rgba(255, 255, 255, 0.13)":"rgba(15, 23, 42, 0.09)"};
      border-color: ${n?"rgba(255, 255, 255, 0.14)":"rgba(15, 23, 42, 0.12)"};
      color: ${s};
    }
    .ring-svg { width: 14px; height: 14px; display: block; flex-shrink: 0; overflow: visible; }
    .ring-svg .tr { fill: none; stroke: ${n?"rgba(255, 255, 255, 0.18)":"rgba(15, 23, 42, 0.14)"}; stroke-width: 2; }
    .ring-svg .fg {
      fill: none; stroke-width: 2; stroke-linecap: round;
    }
    .val-strong { font-weight: 600; color: ${s}; }
    .val-soft { font-weight: 500; color: ${e}; }
    .ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ico-purple { color: ${n?"#a78bfa":"#7c3aed"}; }

    .unit-compact {
      display: none;
      align-items: center;
      gap: 2.5px;
      height: 19px;
      padding: 0 6px;
      margin: 0 1px;
      border-radius: 999px;
      border: 1px solid rgba(244, 63, 94, 0.45);
      background: linear-gradient(135deg, rgba(244, 63, 94, 0.22), rgba(249, 115, 22, 0.18));
      color: ${n?"#fecdd3":"#be123c"};
      font: 650 9.5px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      white-space: nowrap;
      cursor: pointer;
      transition: filter 140ms ease;
    }
    .unit-compact.is-show { display: inline-flex; }
    .unit-compact:hover { filter: brightness(1.12); }

    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens { display: none; }
  `}function Te(){return`
    *, *::before, *::after { box-sizing: border-box; }
    .mlab-popup {
      position: fixed;
      pointer-events: auto;
      width: 676px;
      max-width: calc(100vw - 24px);
      --p-surface: #141519;
      --p-surface-2: #1c1e25;
      --p-surface-3: #252832;
      --p-border: rgba(255, 255, 255, 0.11);
      --p-border-strong: rgba(255, 255, 255, 0.19);
      --p-text: #eceef2;
      --p-text-muted: #989fae;
      --p-text-dim: #666c7a;
      --p-accent: #3cc69e;
      color: #eceef2;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    .mlab-shell { position: relative; }
    .mlab-trigger-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      background: #18191f; border: 1px solid rgba(255,255,255,0.1); border-radius: 13px;
      padding: 7px 11px; margin-bottom: 7px; color: #eceef2; box-shadow: 0 10px 26px rgba(0,0,0,0.45);
    }
    .mlab-trigger-left { display: flex; align-items: center; gap: 7px; font-size: 12px; color: #989fae; }
    .mlab-trigger-right { display: flex; align-items: center; gap: 7px; }
    .mlab-stability-pill { font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.1); color: #989fae; }
    .mlab-stability-pill.is-volatile { background: rgba(244,200,106,0.15); border-color: rgba(244,200,106,0.42); color: #f4c86a; }
    .mlab-stability-pill.is-critical { background: rgba(251,113,133,0.2); border-color: rgba(251,113,133,0.55); color: #fda4af; }
    .mlab-active-pill { display: inline-flex; align-items: center; gap: 5px; background: #25272e; border: 1px solid rgba(255,255,255,0.12); color: #f3f4f6; border-radius: 9px; padding: 3px 9px; font-size: 11.5px; cursor: pointer; }
    .mlab-pill-sym { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 5px; background: rgba(60,198,158,0.2); border: 1px solid #3cc69e; color: #7be8c7; font-size: 10px; font-weight: 700; }
    .mlab-panel { position: relative; background: #141519; border: 1px solid rgba(255,255,255,0.11); border-radius: 18px; padding: 13px 15px 15px; box-shadow: 0 26px 68px rgba(0,0,0,0.72); overflow: hidden; }
    .mlab-panel[data-stability="critical"] { border-color: rgba(251,113,133,0.5); box-shadow: 0 0 28px rgba(251,113,133,0.2), 0 26px 68px rgba(0,0,0,0.72); }
    .mlab-panel.is-overload-shake { animation: apShake 85ms linear infinite; }
    @keyframes apShake { 0%{transform:translate(0,0)} 25%{transform:translate(-3px,2px)} 50%{transform:translate(3px,-2px)} 75%{transform:translate(-2px,-1px)} 100%{transform:translate(2px,2px)} }
    .mlab-panel-head { display: flex; align-items: center; gap: 7px; margin-bottom: 9px; }
    .mlab-head-title { font-size: 13.5px; font-weight: 600; }
    .mlab-head-hint { font-size: 10.5px; color: #666c7a; margin-left: auto; }
    .mlab-table-wrap { overflow-x: auto; }
    .mlab-grid { display: grid; grid-template-columns: repeat(18, minmax(22px, 1fr)); gap: 3px; }
    .mlab-f-grid { margin-top: 8px; }
    .mlab-recess { grid-column: 3 / 13; grid-row: 1 / 4; display: flex; flex-direction: column; justify-content: center; padding: 2px 8px 2px 10px; pointer-events: none; }
    .mlab-recess-brand { font-size: 19px; font-weight: 600; letter-spacing: -0.02em; }
    .mlab-recess-sub { font-size: 10.5px; color: #989fae; margin-top: 2px; }
    .mlab-bio-card { display: flex; align-items: center; gap: 9px; padding: 5px 9px; border-radius: 11px; background: #1c1e25; border: 1px solid rgba(255,255,255,0.16); }
    .mlab-bio-badge { width: 38px; height: 38px; border-radius: 9px; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; border: 1.5px solid rgba(255,255,255,0.2); background: #252832; }
    .mlab-bio-badge.tone-mint { background: rgba(60,198,158,0.2); border-color: #3cc69e; }
    .mlab-bio-badge.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; }
    .mlab-bio-badge.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; }
    .mlab-bio-badge.tone-amber { background: rgba(244,200,106,0.2); border-color: #f4c86a; }
    .mlab-bio-badge.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; }
    .mlab-bio-z { font-size: 8px; opacity: 0.72; line-height: 1; }
    .mlab-bio-sym { font-size: 14px; font-weight: 700; line-height: 1.1; }
    .mlab-bio-body { min-width: 0; flex: 1; }
    .mlab-bio-head { display: flex; align-items: baseline; gap: 5px; font-size: 11.5px; }
    .mlab-bio-en { font-size: 10px; color: #989fae; }
    .mlab-bio-tag { font-size: 9.5px; padding: 1px 5px; border-radius: 99px; background: rgba(148,163,184,0.16); color: #cbd5e1; }
    .mlab-bio-mass { font-size: 9.5px; color: #666c7a; margin-left: auto; }
    .mlab-bio-intro { font-size: 10.5px; color: #cbd5e1; margin-top: 2px; line-height: 1.3; }
    .mlab-bio-quota { font-size: 10px; color: #4ee2b5; margin-top: 2px; }
    .mlab-range-marker { display: grid; place-items: center; font-size: 8px; color: #5e626c; }
    .mlab-cell { appearance: none; aspect-ratio: 1; border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); background: #1e2026; color: #e1e3e8; font-size: 10px; font-weight: 500; padding: 0; display: grid; place-items: center; cursor: pointer; transition: transform 130ms ease, background 130ms ease, border-color 130ms ease, box-shadow 140ms ease; }
    .mlab-cell:hover { transform: translateY(-2px) scale(1.1); background: #2a2d37; border-color: rgba(255,255,255,0.22); z-index: 2; }
    .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.92); }
    .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(125,211,252,0.58); box-shadow: 0 0 10px rgba(56,189,248,0.34); }
    .mlab-cell.is-featured.tone-mint { background: rgba(60,198,158,0.18); border-color: #3cc69e; color: #ecfff9; box-shadow: 0 0 10px rgba(60,198,158,0.24); }
    .mlab-cell.is-featured.tone-violet { background: rgba(164,111,242,0.22); border-color: #a46ff2; color: #f7f0ff; box-shadow: 0 0 10px rgba(164,111,242,0.28); }
    .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: #fff5f0; box-shadow: 0 0 10px rgba(227,110,69,0.26); }
    .mlab-console { display: flex; align-items: flex-end; gap: 12px; margin-top: 12px; flex-wrap: wrap; }
    .mlab-flask-slot { position: relative; width: 70px; height: 80px; flex-shrink: 0; }
    .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
    .flask-svg { width: 100%; height: 100%; overflow: visible; }
    .flask-outline { stroke: #7a7e87; }
    .mlab-burner-glow { position: absolute; left: 8px; right: 8px; bottom: -2px; height: 14px; border-radius: 50%; filter: blur(7px); opacity: 0; transition: opacity 220ms ease; pointer-events: none; }
    .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.55; background: radial-gradient(circle, rgba(244,200,106,0.9), transparent 70%); }
    .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.85; background: radial-gradient(circle, rgba(249,115,22,0.95), transparent 72%); }
    .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.96; background: radial-gradient(circle, rgba(192,132,252,0.98), rgba(244,114,182,0.55), transparent 72%); }
    .mlab-controls { flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 8px; }
    .mlab-slots-row { display: flex; gap: 6px; }
    .mlab-slot { width: 32px; height: 32px; border-radius: 8px; border: 1px dashed rgba(255,255,255,0.18); background: rgba(255,255,255,0.02); display: grid; place-items: center; font-size: 11.5px; font-weight: 600; color: #fff; }
    .mlab-slot.is-filled { border-style: solid; cursor: pointer; }
    .mlab-slot.tone-neutral { background: #262830; border-color: #4a4e5a; }
    .mlab-slot.tone-mint { background: rgba(60,198,158,0.22); border-color: #3cc69e; }
    .mlab-slot.tone-violet { background: rgba(164,111,242,0.24); border-color: #a46ff2; }
    .mlab-slot.tone-coral { background: rgba(227,110,69,0.24); border-color: #e36e45; }
    .mlab-slot.tone-amber { background: rgba(244,200,106,0.22); border-color: #f4c86a; }
    .mlab-slot.tone-radio { background: rgba(200,201,70,0.22); border-color: #c8c946; color: #f6fbab; }
    .mlab-heat-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .mlab-heat-label { font-size: 11px; color: #989fae; font-weight: 600; }
    .mlab-heat-seg { display: inline-flex; background: #1c1e25; border: 1px solid rgba(255,255,255,0.09); border-radius: 9px; padding: 2px; gap: 2px; }
    .mlab-heat-btn { border: 1px solid transparent; background: transparent; color: #989fae; border-radius: 7px; padding: 3px 8px; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 160ms ease; }
    .mlab-heat-btn.is-active[data-heat="low"] { background: #21324b; border-color: rgba(138,180,248,0.38); color: #94bff9; }
    .mlab-heat-btn.is-active[data-heat="medium"] { background: #3f331e; border-color: rgba(244,200,106,0.42); color: #f4c86a; }
    .mlab-heat-btn.is-active[data-heat="high"] { background: #4a291f; border-color: rgba(242,155,126,0.42); color: #f29b7e; }
    .mlab-heat-btn.is-active[data-heat="xhigh"] { background: #3b1d52; border-color: rgba(192,132,252,0.55); color: #e9d5ff; }
    .mlab-chaos-btn { border: 1px solid rgba(251,113,133,0.38); background: rgba(251,113,133,0.14); color: #fda4af; border-radius: 7px; padding: 3px 7px; font-size: 11px; font-weight: 600; cursor: pointer; }
    .mlab-clear-btn { border: none; background: transparent; color: #666c7a; font-size: 11px; cursor: pointer; padding: 3px 5px; }
    .mlab-action-col { margin-left: auto; }
    .mlab-brew-btn { border: none; border-radius: 999px; padding: 8px 18px; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 200ms ease; }
    .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #93bef6, #a4c8f9); color: #0d1829; }
    .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #ebc372, #f5d38c); color: #241a08; }
    .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #e6a896, #f0b6a5); color: #26110b; }
    .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #c084fc, #f472b6); color: #1c0826; }
    .mlab-brew-btn.is-danger { background: linear-gradient(135deg, #fb7185, #f97316) !important; color: #fff !important; }
    .mlab-birth-toast { position: absolute; top: 10px; right: 12px; display: flex; align-items: center; gap: 10px; background: #18191e; border: 1px solid #353740; border-radius: 13px; padding: 9px 12px; box-shadow: 0 16px 40px rgba(0,0,0,0.65); color: #f8fafc; opacity: 0; transform: translateY(-6px); transition: all 220ms ease; z-index: 20; }
    .mlab-birth-toast.is-visible { opacity: 1; transform: translateY(0); }
    .mlab-toast-badge { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; font-weight: 700; border: 1.5px solid transparent; }
    .mlab-toast-badge.tone-coral { background: #462218; border-color: #e36e45; }
    .mlab-toast-badge.tone-violet { background: #35234e; border-color: #a478f0; }
    .mlab-toast-badge.tone-mint { background: #143831; border-color: #3cc69e; }
    .mlab-toast-badge.tone-amber { background: #3f331e; border-color: #f4c86a; }
    .mlab-toast-name { font-size: 12.5px; font-weight: 600; }
    .mlab-toast-sub { font-size: 10.5px; color: #9ca3af; }
  `}function Ce(n){let e=n?"rgba(20, 22, 29, 0.96)":"rgba(255, 255, 255, 0.98)",s=n?"rgba(255, 255, 255, 0.12)":"rgba(148, 163, 184, 0.28)",a=n?"#eceef2":"#0f172a";return`
    *, *::before, *::after { box-sizing: border-box; }
    .menu {
      position: fixed; pointer-events: auto; min-width: 184px; padding: 5px; border-radius: 12px;
      background: ${e}; border: 1px solid ${s};
      box-shadow: 0 18px 44px rgba(0, 0, 0, ${n?"0.58":"0.16"});
      color: ${a};
      font: 500 11.5px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    button {
      width: 100%; text-align: left; border: none; background: transparent; color: ${a};
      padding: 6.5px 9.5px; border-radius: 7.5px; cursor: pointer;
      display: flex; justify-content: space-between; font: inherit;
    }
    button:hover { background: rgba(20, 184, 166, 0.15); color: ${n?"#5eead4":"#0f766e"}; }
    hr { border: none; border-top: 1px solid ${s}; margin: 4px 0; }
  `}function Zt(){for(let n of $e)for(let e of document.querySelectorAll(`#${n}`))e.remove();for(let n of document.querySelectorAll(`[${pt}]`))n.remove()}function Le(){let n=window.__AGY_PRISM_L2_CONFIG__;if(!n)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}Zt();let e=[],s=(L,C,H,u)=>{L.addEventListener(C,H,u),e.push(()=>L.removeEventListener(C,H,u))},a=null,t=null,o=null,i=null,r=null,l=null,d=null,c=null,b=null,f=null,g=null,S="",x="",h=St.map(L=>L.id),M=At(Yt,h,"vial"),p="comp",m="total",$=At(Kt,["line","bar"],"line"),v=At(Xt,["tokens","requests","cost"],"tokens"),B="all",q="requests",G=new WeakSet,R=document.createElement("style");R.id=Jt,R.textContent=Me(vt(n.themeMode),n.flags.theme),document.head.appendChild(R),e.push(()=>R.remove());let Z=()=>{let L=document.querySelector('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]');return _t(L)?.conversationId},O=(L=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let C=Z();C&&(S=C),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:n.docGen,type:"pull_metrics",forceRefresh:L,conversationId:C}))}catch{}},w=()=>{c?.destroy(),c=null,d=null,x="",o&&(o.setAttribute("aria-expanded","false"),o=null),i=null,r=null,l=null,t&&(t.remove(),t=null)},z=()=>{f?.destroy(),f=null,b&&(b.remove(),b=null)},_=()=>{g&&(g.remove(),g=null)};e.push(w,z,_);let P=(L,C,H,u)=>{if(t&&o===L&&l===u){w();return}t&&w(),z(),_();let y=document.createElement("div");y.id=te,y.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none;";let k=y.attachShadow({mode:"open"});document.body.appendChild(y),t=y,o=L,i=C,r=H,l=u,L.setAttribute("aria-expanded","true");let E=()=>{if(!l)return;let W=vt(n.themeMode),A=a?.session??null,Y=(A?.modelName&&A.modelName!=="Unknown"?A.modelName:"")||(r?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",N=C.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),j=L.getBoundingClientRect(),V=N?N.getBoundingClientRect():C.getBoundingClientRect(),X=Math.min(Rt(l),window.innerWidth-24),J=l==="usage"?V.left+(V.width-X)*.5:j.left-14,et=Math.max(12,Math.min(window.innerWidth-X-12,J)),it=Math.max(12,window.innerHeight-V.top+10),bt=Math.max(260,Math.min(window.innerHeight-32,V.top-18)),xt=jt({kind:l,isDark:W,session:A,modelLabel:Y,vizStyle:M,subTrack:p,trendMode:m,speedChart:$,heatmapMetric:v,usageFilter:B,usageView:q,compactNotice:x});if(c?.destroy(),c=null,k.innerHTML=`
        <style>${Ut(W,l)}</style>
        <section class="cv-panel" data-pop-kind="${l}" style="left:${et}px;bottom:${it}px;max-height:${bt}px;" role="dialog">
          <div class="cv-body">${xt}</div>
        </section>
      `,l==="context"){let I=k.querySelector('[data-viz-stage="1"]');I&&(c=new Mt(I,M),c.update({pct:A?.contextUsagePercent??0,usedTokens:A?.contextUsedTokens??0,maxTokens:A?.contextMaxTokens??0,cacheHitRate:A?.cacheHitRate??0,categories:A?.categories??[],isDark:W,animated:n.vialAnimation}))}k.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>O(!0)),k.querySelector('[data-act="close"]')?.addEventListener("click",()=>w()),k.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{let I=r||i||C;w(),U(I)}),k.querySelector('[data-act="compact"]')?.addEventListener("click",()=>{let I=Qt(i||C);I.ok?w():(x=I.message,E())});for(let I of k.querySelectorAll("[data-viz]"))I.addEventListener("click",()=>{let F=I.dataset.viz;!F||F===M||(M=F,It(Yt,F),E())});for(let I of k.querySelectorAll("[data-subtrack]"))I.addEventListener("click",()=>{let F=I.dataset.subtrack;!F||F===p||(p=F,E())});for(let I of k.querySelectorAll("[data-trend]"))I.addEventListener("click",()=>{let F=I.dataset.trend;!F||F===m||(m=F,E())});for(let I of k.querySelectorAll("[data-speedchart]"))I.addEventListener("click",()=>{let F=I.dataset.speedchart;!F||F===$||($=F,It(Kt,F),E())});for(let I of k.querySelectorAll("[data-hm]"))I.addEventListener("click",()=>{let F=I.dataset.hm;!F||F===v||(v=F,It(Xt,F),E())});for(let I of k.querySelectorAll("[data-ufilter]"))I.addEventListener("click",()=>{let F=I.dataset.ufilter;!F||F===B||(B=F,q!=="requests"&&(q="requests"),E())});for(let I of k.querySelectorAll("[data-uview]"))I.addEventListener("click",()=>{let F=I.dataset.uview;!F||F===q||(q=F,E())})};d=E,E(),O(!1)},U=L=>{if(b){z();return}w(),_();let C=document.createElement("div");C.id=ee,C.style.cssText="position:fixed;inset:0;z-index:2147483050;pointer-events:none;";let H=C.attachShadow({mode:"open"}),u=document.createElement("style");u.textContent=Te();let y=document.createElement("div");y.className="mlab-popup";let k=L.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),E=L.getBoundingClientRect(),W=k?k.getBoundingClientRect():E,A=Math.min(676,window.innerWidth-24),Y=Math.max(12,Math.min(window.innerWidth-A-12,E.left-16)),N=Math.max(12,window.innerHeight-W.top+10);y.style.left=`${Y}px`,y.style.bottom=`${N}px`,H.appendChild(u),H.appendChild(y),document.body.appendChild(C),b=C,f=new Ct(y,{onModelPicked:(j,V)=>{ke(L,{targetModelHint:j,targetEffort:V})}}),f.setAnimated(!0),a?.models&&f.setModels(a.models),O(!1)},Q=L=>{let C=L;for(let H=0;H<5;H++){let u=C.parentElement;if(!u||u===document.body)break;let y=getComputedStyle(u);if((y.display==="flex"||y.display==="inline-flex")&&y.flexDirection!=="column"&&y.flexDirection!=="column-reverse")return{container:u,anchorNode:C};C=u}return L.parentElement?{container:L.parentElement,anchorNode:L}:null},K=(L,C)=>{let H=L.shadowRoot?.querySelector(".bar");if(!H)return;let u=C?.getBoundingClientRect().width||window.innerWidth;H.dataset.density=u<420?"minimal":u<520?"compact":"full"},st=L=>{let C=L.shadowRoot;if(!C)return;let H=vt(n.themeMode),u=a?.session,y=!!(u&&u.contextMaxTokens>0),k=u?.contextUsagePercent??0,E=u?.contextUsedTokens??0,W=u?.contextMaxTokens??0,A=u?.streamingTps??null,N=2*Math.PI*6.5,j=C.querySelector(".unit-ctx"),V=C.querySelector(".ctx-ring-fg"),X=C.querySelector(".ctx-val");if(V)if(!y)V.setAttribute("stroke-dasharray","3.4 3.41"),V.setAttribute("stroke-dashoffset","0"),V.setAttribute("stroke",H?"#d4d4d8":"#64748b");else{let F=Math.max(.02,Math.min(1,k/100)),se=k>=80?"#f43f5e":k>=60?"#f59e0b":H?"#22c55e":"#16a34a";V.setAttribute("stroke-dasharray",N.toFixed(2)),V.setAttribute("stroke-dashoffset",(N*(1-F)).toFixed(2)),V.setAttribute("stroke",se)}X&&(X.textContent=y?`${Math.round(k)}%`:"--%"),j&&(j.title=y?`\u5F53\u524D\u4E0A\u4E0B\u6587\uFF1A${k}%\uFF08${T(E)} / ${T(W)}\uFF09\xB7 \u7F13\u5B58\u547D\u4E2D ${u?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u4E0A\u4E0B\u6587\u76D1\u63A7`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA \xB7 \u70B9\u51FB\u67E5\u770B");let J=C.querySelector(".unit-compact");if(J){let F=y&&k>=80;J.classList.toggle("is-show",F),F&&(J.title=`\u4E0A\u4E0B\u6587\u5DF2\u8FBE ${k}%\uFF0C\u70B9\u51FB\u5B89\u5168\u89E6\u53D1 /compact \u538B\u7F29`)}let et=C.querySelector(".unit-speed"),it=C.querySelector(".speed-val");it&&(it.textContent=A!==null?`${A} tok/s`:"-- tok/s"),et&&(et.title=A!==null?`\u8F93\u51FA\u901F\u5EA6\uFF1A${A} tok/s${u?.peakTps?`\uFF08\u5CF0\u503C ${u.peakTps} tok/s\uFF09`:""}${u?.avgTtftMs?` \xB7 \u9996\u5B57 ${u.avgTtftMs}ms`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u8D8B\u52BF\u56FE`:"\u7B49\u5F85\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 \xB7 \u70B9\u51FB\u67E5\u770B\u901F\u5EA6\u9762\u677F");let bt=C.querySelector(".unit-tokens"),xt=C.querySelector(".tokens-val"),I=u?u.totalInputTokens+u.totalCacheReadTokens+u.totalOutputTokens:0;xt&&(xt.textContent=I>0?T(I):"--"),bt&&(bt.title=u&&I>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${T(I)}\uFF08\u4F30 ${at(u.estimatedCostUsd)}\uFF09\xB7 \u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6")},nt=()=>{let L=document.querySelectorAll('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]'),C=vt(n.themeMode);for(let H of L){if(H.closest('[data-testid="subagent-tab-conversation"]'))continue;let u=H.getBoundingClientRect();if(u.width===0&&u.height===0)continue;let y=_t(H)?.conversationId;if(y&&S&&y!==S&&(S=y,O(!1)),n.flags.effortSlider&&!H.hasAttribute(Et)){H.setAttribute(Et,"1");let N=null,j=!1,V=()=>{N!==null&&(window.clearTimeout(N),N=null),H.removeAttribute("data-agy-prism-pressing")};H.addEventListener("pointerdown",X=>{X.button===0&&(j=!1,H.setAttribute("data-agy-prism-pressing","1"),N=window.setTimeout(()=>{N=null,j=!0,H.removeAttribute("data-agy-prism-pressing"),U(H)},340))}),H.addEventListener("pointerup",V),H.addEventListener("pointerleave",V),H.addEventListener("pointercancel",V),H.addEventListener("click",X=>{j&&(j=!1,X.preventDefault(),X.stopPropagation())},!0)}if(!n.flags.vial)continue;let k=Q(H);if(!k)continue;let{container:E,anchorNode:W}=k,A=H.closest('.surface-composer-card, [data-testid="agent-input-box"]'),Y=E.querySelector(`:scope > [${pt}]`);if(!Y){A?.querySelectorAll(`[${pt}]`).forEach(J=>J.remove()),Y=document.createElement("span"),Y.setAttribute(pt,"1"),Y.style.cssText="display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;";let N=Y.attachShadow({mode:"open"});N.innerHTML=`
          <style>${Se(C)}</style>
          <span class="bar" data-density="full">
            <button type="button" class="unit unit-ctx" aria-label="\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5360\u7528" aria-expanded="false">
              <svg class="ring-svg" viewBox="0 0 18 18" aria-hidden="true">
                <circle class="tr" cx="9" cy="9" r="6.5"/>
                <circle class="fg ctx-ring-fg" cx="9" cy="9" r="6.5" transform="rotate(-90 9 9)"/>
              </svg>
              <span class="val-strong ctx-val">--%</span>
            </button>
            <button type="button" class="unit-compact" aria-label="\u538B\u7F29\u4E0A\u4E0B\u6587">\u26A1 \u538B\u7F29</button>
            <button type="button" class="unit unit-speed" aria-label="\u6A21\u578B\u8F93\u51FA\u901F\u5EA6" aria-expanded="false">
              <span class="ico" aria-hidden="true">
                <svg width="11.5" height="11.5" viewBox="0 0 16 16" fill="none">
                  <path d="M9.6 1.2L3.5 9.1h4.1L6.4 14.8l6.1-7.9H8.4l1.2-5.7z" fill="#f97316"/>
                  <path d="M9.1 2.2L4.7 8.4h3.2L7.1 13.4l3.6-5.1H7.9l1.2-6.1z" fill="#fbbf24" opacity="0.88"/>
                </svg>
              </span>
              <span class="val-soft speed-val">-- tok/s</span>
            </button>
            <button type="button" class="unit unit-tokens" aria-label="\u7528\u91CF\u70ED\u529B\u56FE\u4E0E\u660E\u7EC6" aria-expanded="false">
              <span class="ico ico-purple" aria-hidden="true">
                <svg width="11.5" height="11.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                  <path d="M3.2 13V9.2M8 13V3.8M12.8 13V6.8"/>
                </svg>
              </span>
              <span class="val-soft tokens-val">--</span>
            </button>
          </span>
        `,W.insertAdjacentElement("afterend",Y);let j=Y,V=(J,et)=>{let it=N.querySelector(J);it?.addEventListener("click",bt=>{bt.stopPropagation(),P(it,j,H,et)})};V(".unit-ctx","context"),V(".unit-speed","speed"),V(".unit-tokens","usage");let X=N.querySelector(".unit-compact");if(X?.addEventListener("click",J=>{J.stopPropagation();let et=Qt(j),it=X.textContent||"\u26A1 \u538B\u7F29";X.textContent=et.ok?"\u2713 \u5DF2\u53D1":"\u6709\u8349\u7A3F",X.title=et.message,window.setTimeout(()=>{X.textContent=it},1800)}),A&&typeof ResizeObserver<"u"&&!G.has(A)){G.add(A);let J=new ResizeObserver(()=>{let et=E.querySelector(`:scope > [${pt}]`);et&&K(et,A)});J.observe(A),e.push(()=>J.disconnect())}}K(Y,A),st(Y)}};if(s(document,"mousedown",L=>{let C=typeof L.composedPath=="function"?L.composedPath():[L.target],H=t?C.includes(t):!1,u=C.some(E=>E instanceof HTMLElement&&E.hasAttribute(pt)),y=b?C.includes(b):!1,k=g?C.includes(g):!1;t&&!H&&!u&&w(),b&&!y&&z(),g&&!k&&_()}),s(document,"keydown",L=>{L.key==="Escape"&&(w(),z(),_())}),n.flags.contextMenuBtw){let L=C=>{let H=document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');if(H){H.focus();try{document.execCommand("insertText",!1,`${C} `)}catch{H.textContent=`${C} `,H.dispatchEvent(new Event("input",{bubbles:!0}))}}};s(document,"contextmenu",C=>{let H=C,u=window.getSelection?String(window.getSelection()||"").trim():"";if(!u)return;H.preventDefault(),_();let y=document.createElement("div");y.id=ae,y.style.cssText="position:fixed;inset:0;z-index:2147483100;pointer-events:none;";let k=y.attachShadow({mode:"open"}),E=Math.min(window.innerWidth-200,H.clientX),W=Math.min(window.innerHeight-210,H.clientY);k.innerHTML=`
        <style>${Ce(vt(n.themeMode))}</style>
        <div class="menu" style="left:${E}px;top:${W}px;">
          <button type="button" data-act="copy"><span>\u590D\u5236\u9009\u4E2D\u6587\u672C</span><span>\u2318C</span></button>
          <button type="button" data-act="btw"><span>\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE</span><span>\u2726</span></button>
          <hr/>
          <button type="button" data-act="/plan"><span>\u586B\u5165 /plan</span><span>\u89C4\u5212</span></button>
          <button type="button" data-act="/compact"><span>\u586B\u5165 /compact</span><span>\u538B\u7F29</span></button>
          <button type="button" data-act="/learn"><span>\u586B\u5165 /learn</span><span>\u6C89\u6DC0</span></button>
          <button type="button" data-act="/grill-me"><span>\u586B\u5165 /grill-me</span><span>\u8BC4\u5BA1</span></button>
        </div>
      `,document.body.appendChild(y),g=y,k.querySelector(".menu")?.addEventListener("click",A=>{let Y=A.target?.closest("button[data-act]");if(!Y)return;let N=Y.dataset.act||"";if(N==="copy")navigator.clipboard?.writeText(u).catch(()=>{});else if(N==="btw"){let j=document.querySelector('[data-testid="selection-btw-button"]');j?j.click():L(`/btw \u5173\u4E8E\u300C${u.slice(0,120)}\u300D\uFF1A`)}else N.startsWith("/")&&L(N);_()})})}window.__agyPrismLayer2PushTelemetry=L=>{a=L;for(let C of document.querySelectorAll(`[${pt}]`))st(C);t&&d&&d(),f&&L.models&&f.setModels(L.models)},e.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let lt=!1,ct=new MutationObserver(()=>{lt||(lt=!0,window.setTimeout(()=>{lt=!1,nt()},180))});ct.observe(document.body,{childList:!0,subtree:!0}),e.push(()=>ct.disconnect());let mt=window.setInterval(()=>O(!1),6e4);e.push(()=>window.clearInterval(mt)),nt(),window.setTimeout(()=>O(!1),100),window.__agyPrismLayer2Cleanup=()=>{for(;e.length>0;)try{e.pop()?.()}catch{}Zt();for(let L of document.querySelectorAll(`[${Et}]`))L.removeAttribute(Et);delete window.__agyPrismLayer2Cleanup}}Le();})();
