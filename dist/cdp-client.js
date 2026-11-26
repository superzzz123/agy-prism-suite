"use strict";(()=>{var Ct=class{constructor(e,s){this.container=e;let o=`flask-clip-${s}`,t=`flask-grad-${s}`;e.innerHTML=`
      <svg class="flask-svg" viewBox="0 0 110 124" aria-hidden="true">
        <defs>
          <clipPath id="${o}">
            <path d="M44 28 L44 50 L17 104 Q14 111 22 112 L88 112 Q96 111 93 104 L66 50 L66 28 Z" />
          </clipPath>
          <linearGradient id="${t}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--flask-accent, #7be8c7)" stop-opacity="0.92" />
            <stop offset="100%" stop-color="var(--flask-color, #3cc69e)" stop-opacity="0.96" />
          </linearGradient>
        </defs>
        <g class="flask-steam-layer"></g>
        <g clip-path="url(#${o})">
          <path class="flask-wave-back" fill="var(--flask-accent, #7be8c7)" opacity="0.34" d="" />
          <path class="flask-wave-front" fill="url(#${t})" d="" />
          <g class="flask-bubble-layer"></g>
        </g>
        <path class="flask-outline" d="M40 24 L70 24 M44 24 L44 50 L16 105 Q13 113 22 114 L88 114 Q97 113 94 105 L66 50 L66 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        <path class="flask-gloss" d="M47 54 L27 98" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-linecap="round" />
      </svg>
    `,this.wavePath=e.querySelector(".flask-wave-front"),this.waveBackPath=e.querySelector(".flask-wave-back"),this.bubbleGroup=e.querySelector(".flask-bubble-layer"),this.steamGroup=e.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(e){this.animated=e,e?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(e,s=0){if(this.state={...this.state,...e},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+s+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(e=.85){this.energy=Math.min(1.6,this.energy+e);for(let s=0;s<4;s++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let e=this.container.getBoundingClientRect();return{x:e.left+e.width*.5,y:e.top+e.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=o=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let t=Math.min(.05,(o-e)/1e3);e=o,this.step(t),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(s):this.rafId=null};this.rafId=requestAnimationFrame(s)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(e){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,e*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,e)),this.phase+=e*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<18&&Math.random()<this.state.bubbleRate*.45&&this.bubbles.push({x:28+Math.random()*54,y:110,r:1.2+Math.random()*2.1,vy:18+Math.random()*26+this.state.agitation*20,alpha:.45+Math.random()*.4});let s=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(o=>(o.y-=o.vy*e,o.x+=Math.sin(this.phase+o.y*.15)*6*e,o.y>s+2)),this.state.steamRate>.05&&this.puffs.length<16&&Math.random()<this.state.steamRate*.5&&this.puffs.push({x:55+(Math.random()-.5)*14,y:23,vx:(Math.random()-.5)*14,vy:18+Math.random()*18,r:3.5+Math.random()*4.5,alpha:.55+Math.random()*.3}),this.puffs=this.puffs.filter(o=>(o.x+=o.vx*e,o.y-=o.vy*e,o.r+=7*e,o.alpha-=.48*e,o.alpha>.02&&o.y>-18)),this.drawFrame(s)}drawFrame(e){let s=e||112-this.currentLevel*64,o=1.4+this.energy*3.2+this.state.agitation*2.2,t=(n,i)=>{let r=[];for(let l=10;l<=100;l+=6){let c=s+Math.sin(l*.095+this.phase+n)*o*i+Math.cos(l*.17-this.phase*.7+n)*(o*.42*i);r.push(`${l===10?"M":"L"} ${l.toFixed(1)} ${c.toFixed(1)}`)}return r.push("L 100 116 L 10 116 Z"),r.join(" ")};this.wavePath.setAttribute("d",t(0,1)),this.waveBackPath.setAttribute("d",t(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(255,255,255,${n.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(236,242,250,${n.alpha.toFixed(2)})" />`).join("")}};function lt(a){return a>=80?{light:"#fda4af",mid:"#f43f5e",deep:"#be123c",rim:"#ffe4e6",backWave:"rgba(251, 113, 133, 0.36)",glow:"rgba(244, 63, 94, 0.36)",accent:"#fb7185",statusText:"\u4E34\u754C"}:a>=60?{light:"#fde68a",mid:"#f59e0b",deep:"#b45309",rim:"#fef3c7",backWave:"rgba(251, 191, 36, 0.34)",glow:"rgba(245, 158, 11, 0.34)",accent:"#fbbf24",statusText:"\u504F\u9AD8"}:{light:"#67e8f9",mid:"#14b8a6",deep:"#0284c7",rim:"#cffafe",backWave:"rgba(56, 189, 248, 0.32)",glow:"rgba(20, 184, 166, 0.34)",accent:"#2dd4bf",statusText:"\u5145\u88D5"}}var Et=class{constructor(e,s){this.canvas=e;let o=e.getContext("2d");if(!o)throw new Error("2D canvas unavailable");this.ctx=o,this.isDark=s?.isDark??this.detectDark(),e.style.cursor="pointer",e.addEventListener("click",this.onClick),e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};onMove=e=>{if(!this.animated)return;let s=this.canvas.getBoundingClientRect();if(s.width<=0)return;let o=((e.clientX-s.left)/s.width-.5)*2;this.targetTilt=Math.max(-1,Math.min(1,o))*.22,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.targetTilt=0,this.wake()};detectDark(){let e=document.documentElement,s=e.getAttribute("data-theme");return e.classList.contains("dark")||s==="dark"||s==="obsidian"?!0:!(e.classList.contains("light")||s==="light"||s==="crystal")}setTheme(e){this.isDark=e,this.render()}setPercent(e,s){let o=Math.max(0,Math.min(100,e)),t=Math.abs(o-this.targetPct);if(this.targetPct=o,this.animated=s,this.initialized?this.energy=Math.min(1.3,this.energy+(t>1?.55:.22)):(this.initialized=!0,this.currentPct=o,this.energy=s?.68:0),!s){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<5&&o>6&&this.spawnBubbles(5),this.render(),this.wake()}ripple(e=.65,s=3){this.animated&&(this.energy=Math.min(1.5,this.energy+e),this.tiltVel+=(Math.random()>.5?1:-1)*e*1.4,this.currentPct>4&&this.spawnBubbles(s),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){let s=this.canvas.clientWidth||72,o=this.canvas.clientHeight||136,t=Math.max(28,s-22),n=(s-t)/2,i=o-10;for(let r=0;r<e&&!(this.bubbles.length>=18);r++)this.bubbles.push({x:n+7+Math.random()*Math.max(8,t-14),y:i-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=o=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(o-e)/1e3));e=o,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*5.2);let n=this.currentPct>1?.28:.14;this.energy=Math.max(n,this.energy*Math.pow(.38,t));let r=((this.targetTilt===0?Math.sin(this.phase*.24)*.045:this.targetTilt)-this.tilt)*24;this.tiltVel=(this.tiltVel+r*t)*Math.pow(.16,t),this.tilt+=this.tiltVel*t,this.phase+=t*(2.5+this.energy*3);let l=this.canvas.clientHeight||136,c=14,d=l-10,p=Math.max(40,d-c),b=Math.max(.03,Math.min(.95,this.currentPct/100)),m=d-p*b;this.currentPct>4&&this.bubbles.length<11&&Math.random()<t*(2.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(k=>(k.y-=(k.vy+this.energy*14)*t,k.x+=Math.sin(this.phase*1.4+k.phase)*7*t,k.y>m+3)),this.render(),this.rafId=requestAnimationFrame(s)};this.rafId=requestAnimationFrame(s)}pickPalette(e){let s=lt(e);return{top:s.light,mid:s.mid,bottom:s.deep,backWave:s.backWave,meniscus:s.rim,halo:s.glow}}traceTestTube(e,s,o,t,n){let i=t/2,r=Math.max(o+8,n-i);e.beginPath(),e.moveTo(s,o),e.lineTo(s,r),e.arc(s+i,r,i,Math.PI,0,!0),e.lineTo(s+t,o),e.closePath()}render(){let e=Math.min(2,window.devicePixelRatio||1),s=this.canvas.clientWidth||72,o=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(s*e)||this.canvas.height!==Math.round(o*e))&&(this.canvas.width=Math.round(s*e),this.canvas.height=Math.round(o*e));let t=this.ctx;t.save(),t.scale(e,e),t.clearRect(0,0,s,o);let n=Math.max(30,Math.min(s-20,48)),i=(s-n)/2,r=i+n,l=14,c=o-10,d=Math.max(40,c-l),p=s/2,b=this.pickPalette(this.currentPct),m=Math.max(.03,Math.min(.95,this.currentPct/100)),k=c-d*m,x=t.createRadialGradient(p,Math.max(k+12,c-n*.45),2,p,c-n*.3,n*.95);x.addColorStop(0,b.halo),x.addColorStop(1,"rgba(0, 0, 0, 0)"),t.save(),t.globalAlpha=this.isDark?.95:.45,t.fillStyle=x,t.fillRect(0,0,s,o),t.restore(),this.traceTestTube(t,i,l,n,c),t.save(),t.clip();let u=t.createLinearGradient(i,0,r,0);this.isDark?(u.addColorStop(0,"rgba(255, 255, 255, 0.08)"),u.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),u.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),u.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(u.addColorStop(0,"rgba(255, 255, 255, 0.92)"),u.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),u.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),u.addColorStop(1,"rgba(255, 255, 255, 0.88)")),t.fillStyle=u,t.fillRect(i-2,l-2,n+4,d+6);let w=1.5+this.energy*3.1,f=H=>(H-p)*this.tilt;t.beginPath(),t.moveTo(i-2,c+4);for(let H=i-2;H<=r+2;H+=2.5){let tt=k-1.2+f(H)*-.65+Math.sin(H*.13+this.phase+1.8)*(w*.72);t.lineTo(H,tt)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=b.backWave,t.fill();let h=t.createLinearGradient(0,k-4,0,c);h.addColorStop(0,b.top),h.addColorStop(.42,b.mid),h.addColorStop(1,b.bottom);let g=[];t.beginPath(),t.moveTo(i-2,c+4);for(let H=i-2;H<=r+2;H+=2){let tt=k+f(H)+Math.sin(H*.115+this.phase)*w+Math.cos(H*.21-this.phase*.72)*(w*.34);g.push({x:H,y:tt}),t.lineTo(H,tt)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=h,t.fill();let y=t.createRadialGradient(p-2,c-7,1,p,c-6,n*.56);if(y.addColorStop(0,"rgba(255, 255, 255, 0.34)"),y.addColorStop(1,"rgba(255, 255, 255, 0)"),t.fillStyle=y,t.fillRect(i,c-n,n,n),g.length>2){t.beginPath(),t.moveTo(g[0].x,g[0].y+.4);for(let H=1;H<g.length;H++)t.lineTo(g[H].x,g[H].y+.4);t.strokeStyle=b.meniscus,t.lineWidth=1.65,t.stroke()}for(let H of this.bubbles)t.beginPath(),t.arc(H.x,H.y,H.r,0,Math.PI*2),t.fillStyle=`rgba(255, 255, 255, ${(H.alpha*.42).toFixed(2)})`,t.fill(),t.strokeStyle=`rgba(255, 255, 255, ${H.alpha.toFixed(2)})`,t.lineWidth=.8,t.stroke();let C=t.createLinearGradient(i+3,0,i+13,0);C.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),C.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),C.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=C,t.fillRect(i+3,l+4,10,d-12),t.beginPath(),t.moveTo(r-4.2,l+6),t.lineTo(r-4.2,c-n*.48),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",t.lineWidth=1.15,t.lineCap="round",t.stroke(),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",t.lineWidth=1;for(let H of[.25,.5,.75]){let tt=Math.round(c-d*H)+.5,at=H===.5?9:5.5;t.beginPath(),t.moveTo(r-at-2,tt),t.lineTo(r-2,tt),t.stroke()}t.restore(),this.traceTestTube(t,i,l,n,c),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",t.lineWidth=1.45,t.stroke();let z=n+7,F=p-z/2;t.beginPath(),t.roundRect(F,l-4.5,z,5.5,2.8);let P=t.createLinearGradient(F,0,F+z,0);this.isDark?(P.addColorStop(0,"rgba(226, 232, 240, 0.32)"),P.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),P.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),P.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(P.addColorStop(0,"rgba(148, 163, 184, 0.38)"),P.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),P.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),P.addColorStop(1,"rgba(148, 163, 184, 0.42)")),t.fillStyle=P,t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",t.lineWidth=1,t.stroke();let G=`${Math.round(this.currentPct)}%`;t.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let X=t.measureText(G).width,$=Math.max(30,X+9),N=17,D=l+d*.46-N/2;t.beginPath(),t.roundRect(p-$/2,D,$,N,8.5),t.fillStyle=this.isDark?"rgba(11, 14, 22, 0.64)":"rgba(255, 255, 255, 0.82)",t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",t.lineWidth=.85,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(G,p,D+N/2+.5),t.restore()}};var At=[{id:"vial",label:"\u5149\u5B66\u8BD5\u7BA1",short:"\u8BD5\u7BA1",desc:"\u787C\u7845\u5706\u5E95\u73BB\u7483\u8BD5\u7BA1\u4E0E\u5B9E\u65F6\u6DB2\u9762\u5FAE\u6F9C"},{id:"orb",label:"\u6D41\u4F53\u6C34\u7403",short:"\u6C34\u7403",desc:"\u7403\u5F62\u73BB\u7483\u7F69\u5185\u53CC\u5C42\u6D41\u4F53\u6CE2\u4E0E\u7126\u6563\u5149\u6655"},{id:"grid",label:"\u6676\u683C\u77E9\u9635",short:"\u6676\u683C",desc:"10\xD710 \u5149\u5B66\u5FAE\u6676\u683C\u6CE2\u626B\u77E9\u9635\uFF0C\u6BCF\u683C\u4EE3\u8868 1%"},{id:"gauge",label:"\u7CBE\u5BC6\u4EEA\u8868",short:"\u4EEA\u8868",desc:"240\xB0 \u523B\u5EA6\u4EEA\u8868\u5F27\u4E0E\u8109\u51B2\u6E38\u6807\u6D41\u5149"},{id:"prism",label:"\u68F1\u955C\u80FD\u91CF",short:"\u68F1\u955C",desc:"12 \u8282\u591A\u9762\u4F53\u5207\u9762\u6301\u7EED\u5145\u80FD\u6298\u5C04\u67F1"},{id:"rings",label:"\u540C\u5FC3\u53CC\u73AF",short:"\u53CC\u73AF",desc:"\u5916\u73AF\u4E0A\u4E0B\u6587\u5360\u6BD4\u4E0E\u626B\u63CF\u5149\u73AF + \u5185\u73AF\u7F13\u5B58\u547D\u4E2D"},{id:"hourglass",label:"\u6298\u5149\u6C99\u6F0F",short:"\u6C99\u6F0F",desc:"\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\u4E0E\u4E0B\u8154\u6301\u7EED\u4E0B\u843D\u5FAE\u5149\u6D41\u6C99"}];function st(a,e,s){return Math.max(e,Math.min(s,a))}function pe(a){return String(a).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function he(a){let e=Math.abs(a);return e>=1e6?`${(e/1e6).toFixed(1)}M`:e>=1e3?`${(e/1e3).toFixed(1)}K`:`${Math.round(e)}`}function de(a){let e=a.replace("#",""),s=Number.parseInt(e,16);return[s>>16&255,s>>8&255,s&255]}function Dt(a,e,s){let o=st(s,0,1),[t,n,i]=de(a),[r,l,c]=de(e),d=Math.round(t+(r-t)*o),p=Math.round(n+(l-n)*o),b=Math.round(i+(c-i)*o);return`rgb(${d}, ${p}, ${b})`}function Wt(a,e){let s=st(e,0,1);return s<=.5?Dt(a.deep,a.mid,s*2):Dt(a.mid,a.light,(s-.5)*2)}var Vt=class{constructor(e,s){this.canvas=e;let o=e.getContext("2d");if(!o)throw new Error("2D canvas unavailable");this.ctx=o,this.isDark=s,e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.4;tilt=0;tiltVel=0;targetTilt=0;hovering=!1;bubbles=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onMove=e=>{if(!this.animated)return;this.hovering=!0;let s=this.canvas.getBoundingClientRect();if(s.width<=0)return;let o=((e.clientX-s.left)/s.width-.5)*2;this.targetTilt=st(o,-1,1)*.24,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};onClick=()=>{this.animated&&(this.energy=Math.min(1.4,this.energy+.8),this.tiltVel+=(Math.random()>.5?1:-1)*1.4,this.spawnBubbles(5),this.wake())};update(e,s,o){this.isDark=s;let t=st(e,0,100);if(this.targetPct=t,this.animated=o,this.initialized?this.energy=Math.min(1.2,this.energy+.25):(this.initialized=!0,this.currentPct=t,this.energy=o?.62:0),!o){this.currentPct=t,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<7&&t>4&&this.spawnBubbles(7),this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){for(let s=0;s<e&&!(this.bubbles.length>=18);s++)this.bubbles.push({x:38+Math.random()*52,y:102-Math.random()*16,r:1.1+Math.random()*1.9,vy:16+Math.random()*22,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.45})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=o=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(o-e)/1e3));e=o,this.step(t),this.render(),this.rafId=requestAnimationFrame(s)};this.rafId=requestAnimationFrame(s)}step(e){this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6.5),this.phase+=e*(2.6+this.energy*2.2),this.energy=Math.max(.32,this.energy*Math.exp(-e*1.1));let o=((this.hovering?this.targetTilt:Math.sin(this.phase*.28)*.065)-this.tilt)*24-this.tiltVel*4.8;this.tiltVel+=o*e,this.tilt+=this.tiltVel*e;let t=52,n=64,i=st(this.currentPct/100,0,1),r=n+t-i*(t*2);for(let l=this.bubbles.length-1;l>=0;l--){let c=this.bubbles[l];c.y-=c.vy*e,c.x+=Math.sin(this.phase*1.5+c.phase)*6*e,(c.y<r+4||c.y<n-t+4)&&this.bubbles.splice(l,1)}this.currentPct>4&&this.bubbles.length<9&&Math.random()<e*3&&this.spawnBubbles(1)}render(){let o=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(128*o)||this.canvas.height!==Math.round(128*o))&&(this.canvas.width=Math.round(128*o),this.canvas.height=Math.round(128*o));let t=this.ctx;t.setTransform(o,0,0,o,0,0),t.clearRect(0,0,128,128);let n=128/2,i=128/2,r=52,l=lt(this.currentPct),c=st(this.currentPct/100,0,1),d=.82+Math.sin(this.phase*.8)*.18,p=t.createRadialGradient(n,i+r-4,4,n,i+r-2,r*.92);p.addColorStop(0,l.glow),p.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=d,t.fillStyle=p,t.beginPath(),t.ellipse(n,i+r+1,r*.78,9,0,0,Math.PI*2),t.fill(),t.restore();let b=t.createRadialGradient(n-14,i-16,6,n,i,r);this.isDark?(b.addColorStop(0,"rgba(255,255,255,0.08)"),b.addColorStop(.7,"rgba(15,23,42,0.48)"),b.addColorStop(1,"rgba(2,6,23,0.72)")):(b.addColorStop(0,"rgba(255,255,255,0.96)"),b.addColorStop(.7,"rgba(226,232,240,0.52)"),b.addColorStop(1,"rgba(148,163,184,0.28)")),t.beginPath(),t.arc(n,i,r,0,Math.PI*2),t.fillStyle=b,t.fill(),t.save(),t.beginPath(),t.arc(n,i,r-1.5,0,Math.PI*2),t.clip();let m=i+r-2-c*(r*2-4),k=this.animated?(2.2+this.energy*2.6)*Math.sin(Math.min(1,c*2.2)*Math.PI*.5):.8,x=(f,h,g,y)=>{t.beginPath(),t.moveTo(n-r-4,i+r+6);for(let C=n-r-2;C<=n+r+2;C+=3){let z=(C-n)/r,F=z*this.tilt*16,P=Math.sin(z*3.4+this.phase+f)*k*h+Math.cos(z*5.6-this.phase*.72+f)*k*.38*h,G=m+y+F+P;t.lineTo(C,G)}t.lineTo(n+r+4,i+r+6),t.closePath(),t.fillStyle=g,t.fill()};if(c>.005){x(1.9,.78,l.backWave,-1.8);let f=t.createLinearGradient(n,m-4,n,i+r);f.addColorStop(0,l.light),f.addColorStop(.45,l.mid),f.addColorStop(1,l.deep),x(0,1,f,0),t.beginPath();for(let g=n-r;g<=n+r;g+=3){let y=(g-n)/r,C=y*this.tilt*16,z=Math.sin(y*3.4+this.phase)*k+Math.cos(y*5.6-this.phase*.72)*k*.38,F=m+C+z;g===n-r?t.moveTo(g,F):t.lineTo(g,F)}t.strokeStyle=l.rim,t.globalAlpha=.76,t.lineWidth=1.5,t.stroke(),t.globalAlpha=1;let h=t.createRadialGradient(n+Math.sin(this.phase*.5)*6,i+r-9,2,n,i+r-7,r*.58);h.addColorStop(0,`rgba(255,255,255,${(.32+d*.16).toFixed(2)})`),h.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=h,t.beginPath(),t.ellipse(n,i+r-9,r*.46,8,0,0,Math.PI*2),t.fill();for(let g of this.bubbles)t.beginPath(),t.arc(g.x,g.y,g.r,0,Math.PI*2),t.fillStyle=`rgba(255,255,255,${g.alpha.toFixed(2)})`,t.fill()}t.restore(),t.save(),t.beginPath(),t.arc(n,i,r-3.8,Math.PI*1.08,Math.PI*1.46),t.strokeStyle=this.isDark?"rgba(255,255,255,0.48)":"rgba(255,255,255,0.92)",t.lineWidth=3.2,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(n,i,r-4.5,Math.PI*.14,Math.PI*.38),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(255,255,255,0.52)",t.lineWidth=1.5,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(n,i,r,0,Math.PI*2),t.strokeStyle=this.isDark?"rgba(255,255,255,0.22)":"rgba(100,116,139,0.34)",t.lineWidth=1.4,t.stroke();let u=50,w=23;t.beginPath(),t.roundRect(n-u/2,i-w/2,u,w,11.5),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.74)":"rgba(255, 255, 255, 0.86)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.18)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 12.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,n,i+.5),t.restore()}},Ut=class{constructor(e,s){this.canvas=e;let o=e.getContext("2d");if(!o)throw new Error("2D canvas unavailable");this.ctx=o,this.isDark=s,document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;grains=[];sparks=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};update(e,s,o){this.isDark=s;let t=st(e,0,100);if(this.targetPct=t,this.animated=o,this.initialized||(this.initialized=!0,this.currentPct=t),!o){this.currentPct=t,this.grains=[],this.sparks=[],this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),document.removeEventListener("visibilitychange",this.onVisibility)}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=o=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(o-e)/1e3));e=o,this.step(t),this.render(),this.rafId=requestAnimationFrame(s)};this.rafId=requestAnimationFrame(s)}step(e){this.phase+=e*3,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6);let s=64,o=115,t=st(this.currentPct/100,0,1),n=o-Math.sqrt(t)*42;t<.99&&this.grains.length<14&&Math.random()<e*20&&this.grains.push({y:s,xOff:(Math.random()-.5)*2.4,vy:42+Math.random()*28,r:.9+Math.random()*.85,alpha:.65+Math.random()*.35});for(let i=this.grains.length-1;i>=0;i--){let r=this.grains[i];r.y+=r.vy*e,r.y>=n&&(this.grains.splice(i,1),this.sparks.length<12&&this.sparks.push({x:62+(Math.random()-.5)*4,y:n,vx:(Math.random()-.5)*26,vy:-(10+Math.random()*14),life:1,r:.8+Math.random()*.7}))}for(let i=this.sparks.length-1;i>=0;i--){let r=this.sparks[i];r.x+=r.vx*e,r.y+=r.vy*e,r.vy+=46*e,r.life-=e*2.4,r.life<=0&&this.sparks.splice(i,1)}}render(){let o=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(124*o)||this.canvas.height!==Math.round(128*o))&&(this.canvas.width=Math.round(124*o),this.canvas.height=Math.round(128*o));let t=this.ctx;t.setTransform(o,0,0,o,0,0),t.clearRect(0,0,124,128);let n=124/2,i=13,r=64,l=115,c=34,d=3.4,p=st(this.currentPct/100,0,1),b=1-p,m=lt(this.currentPct),k=.75+Math.sin(this.phase)*.25,x=()=>{t.beginPath(),t.moveTo(n-c,i),t.lineTo(n+c,i),t.bezierCurveTo(n+c,i+24,n+d,r-13,n+d,r),t.lineTo(n-d,r),t.bezierCurveTo(n-d,r-13,n-c,i+24,n-c,i),t.closePath()},u=()=>{t.beginPath(),t.moveTo(n-d,r),t.lineTo(n+d,r),t.bezierCurveTo(n+d,r+13,n+c,l-24,n+c,l),t.lineTo(n-c,l),t.bezierCurveTo(n-c,l-24,n-d,r+13,n-d,r),t.closePath()},w=t.createRadialGradient(n,l-6,4,n,l-4,38);w.addColorStop(0,m.glow),w.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=.55+k*.35,t.fillStyle=w,t.beginPath(),t.ellipse(n,l-2,34,10,0,0,Math.PI*2),t.fill(),t.restore();let f=this.isDark?"rgba(255,255,255,0.045)":"rgba(241,245,249,0.72)";if(x(),t.fillStyle=f,t.fill(),u(),t.fillStyle=f,t.fill(),b>.01){t.save(),x(),t.clip();let y=Math.pow(b,.72)*(r-i-4),C=r-y,z=t.createLinearGradient(n,C,n,r);z.addColorStop(0,this.isDark?"rgba(148,163,184,0.44)":"rgba(148,163,184,0.52)"),z.addColorStop(1,this.isDark?"rgba(100,116,139,0.22)":"rgba(100,116,139,0.26)"),t.beginPath(),t.moveTo(n-c,C),t.quadraticCurveTo(n,C+3.5+Math.sin(this.phase)*.6,n+c,C),t.lineTo(n+c,r),t.lineTo(n-c,r),t.closePath(),t.fillStyle=z,t.fill(),t.restore()}if(t.save(),u(),t.clip(),p>.01){let y=Math.sqrt(p)*(l-r-4),C=l-y,z=l-y*.56,F=t.createLinearGradient(n,C,n,l);F.addColorStop(0,m.light),F.addColorStop(.48,m.mid),F.addColorStop(1,m.deep),t.beginPath(),t.moveTo(n-c-2,l+2),t.lineTo(n-c-2,z),t.quadraticCurveTo(n,C-4,n+c+2,z),t.lineTo(n+c+2,l+2),t.closePath(),t.fillStyle=F,t.fill(),t.beginPath(),t.moveTo(n-14,z+1),t.quadraticCurveTo(n,C-2,n+14,z+1),t.strokeStyle=m.rim,t.globalAlpha=.48+k*.32,t.lineWidth=1.4,t.stroke(),t.globalAlpha=1}if(p<.99){let y=l-Math.sqrt(p)*(l-r-6);t.strokeStyle=m.light,t.globalAlpha=.36+k*.16,t.lineWidth=1.2,t.beginPath(),t.moveTo(n,r),t.lineTo(n,y),t.stroke(),t.globalAlpha=1;for(let C of this.grains)t.beginPath(),t.arc(n+C.xOff,C.y,C.r,0,Math.PI*2),t.fillStyle=m.rim,t.globalAlpha=C.alpha,t.fill();for(let C of this.sparks)t.beginPath(),t.arc(C.x,C.y,C.r,0,Math.PI*2),t.fillStyle=m.rim,t.globalAlpha=st(C.life,0,1)*.85,t.fill();t.globalAlpha=1}t.restore();let h=this.isDark?"rgba(255,255,255,0.24)":"rgba(100,116,139,0.38)";x(),t.strokeStyle=h,t.lineWidth=1.3,t.stroke(),u(),t.stroke();let g=t.createLinearGradient(n-c-5,0,n+c+5,0);this.isDark?(g.addColorStop(0,"#475569"),g.addColorStop(.5,"#cbd5e1"),g.addColorStop(1,"#475569")):(g.addColorStop(0,"#94a3b8"),g.addColorStop(.5,"#e2e8f0"),g.addColorStop(1,"#94a3b8")),t.fillStyle=g,t.beginPath(),t.roundRect(n-c-4,i-4,(c+4)*2,4,2),t.roundRect(n-c-4,l,(c+4)*2,4,2),t.fill(),t.beginPath(),t.roundRect(n-22,r-10,44,20,10),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.86)":"rgba(255, 255, 255, 0.92)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 11px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,n,r+.5)}};function qe(a){let e=st(a.pct,0,100),s=Math.round(e),o=lt(e),t=a.categories,n=a.maxTokens||1,i=[];if(t.length>0&&s>0)for(let c of t){let d=Math.max(1,Math.round(c.tokens/n*100));for(let p=0;p<d&&i.length<s;p++)i.push(`${c.label} \xB7 ${he(c.tokens)} (${c.percent}%)`)}for(;i.length<s;)i.push(`\u5DF2\u5360\u7528 ${Math.round(e)}%`);let r=a.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-grid-box" title="10\xD710 \u5149\u5B66\u6676\u683C \xB7 \u6BCF\u683C\u4EE3\u8868 1% \u4E0A\u4E0B\u6587">
      <div class="cviz-grid-10">${Array.from({length:100},(c,d)=>{let p=d<s,b=p&&d===s-1,m=Math.floor(d/10),k=d%10,x=s>1?d/(s-1):.5,u=p?Wt(o,x):r,w=p?i[d]:`\u7A7A\u95F2\u683C #${d+1}`,f=((m+k)*.14).toFixed(2),h=p&&a.animated?b?`box-shadow:0 0 7px ${o.light};`:`animation-delay:${f}s;`:"";return`<span class="${p?b?"cviz-cell is-tip":a.animated?"cviz-cell is-wave":"cviz-cell":"cviz-cell"}" style="background:${u};${h}" title="${pe(w)}"></span>`}).join("")}</div>
      <div class="cviz-mini-foot">
        <span style="color:${o.accent};font-weight:700;">${Math.round(e)}%</span>
        <span>${s}/100 \u683C</span>
      </div>
    </div>
  `}function yt(a,e,s,o){let t=(o-90)*Math.PI/180;return{x:a+s*Math.cos(t),y:e+s*Math.sin(t)}}function Pt(a,e,s,o,t){let n=yt(a,e,s,o),i=yt(a,e,s,t),l=t-o>180?1:0;return`M ${n.x.toFixed(2)} ${n.y.toFixed(2)} A ${s} ${s} 0 ${l} 1 ${i.x.toFixed(2)} ${i.y.toFixed(2)}`}function Oe(a){let e=st(a.pct,0,100),s=lt(e),o=64,t=68,n=48,i=-120,r=240,l=i+e/100*r,c=a.isDark?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)",d=a.isDark?"rgba(255,255,255,0.22)":"rgba(15,23,42,0.22)",p=a.isDark?"#f8fafc":"#0f172a",b=a.isDark?"#989fae":"#64748b",m=Array.from({length:21},(w,f)=>{let h=i+f/20*r,g=f%5===0||f===12||f===16,y=yt(o,t,n-(g?10.5:7.5),h),C=yt(o,t,n-5,h),z=f===16?"#fb7185":f===12?"#fbbf24":d;return`<line x1="${y.x.toFixed(1)}" y1="${y.y.toFixed(1)}" x2="${C.x.toFixed(1)}" y2="${C.y.toFixed(1)}" stroke="${z}" stroke-width="${g?1.4:.85}" stroke-linecap="round" />`}).join(""),k=Math.max(i+2,l),x=Pt(o,t,n,i,k),u=yt(o,t,n,k);return`
    <svg class="cviz-svg" viewBox="0 0 128 124" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${s.deep}" />
          <stop offset="55%" stop-color="${s.mid}" />
          <stop offset="100%" stop-color="${s.light}" />
        </linearGradient>
      </defs>
      <path d="${Pt(o,t,n,i,i+r)}" fill="none" stroke="${c}" stroke-width="8.5" stroke-linecap="round" />
      <path d="${Pt(o,t,n,i+r*.6,i+r*.8)}" fill="none" stroke="rgba(245,158,11,0.22)" stroke-width="8.5" />
      <path d="${Pt(o,t,n,i+r*.8,i+r)}" fill="none" stroke="rgba(244,63,94,0.26)" stroke-width="8.5" stroke-linecap="round" />
      ${m}
      ${e>.5?`<path d="${x}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="8.5" stroke-linecap="round" />`:""}
      ${e>2&&a.animated?`<path class="cviz-arc-flow" d="${x}" fill="none" stroke="${s.rim}" stroke-width="3" stroke-linecap="round" opacity="0.65" />`:""}
      ${e>.5?`${a.animated?`<circle class="cviz-knob-ping" cx="${u.x.toFixed(1)}" cy="${u.y.toFixed(1)}" r="5" fill="none" stroke="${s.light}" stroke-width="1.6" />`:""}
             <circle cx="${u.x.toFixed(1)}" cy="${u.y.toFixed(1)}" r="4.8" fill="${s.rim}" stroke="${s.mid}" stroke-width="2" />`:""}
      <text x="${o}" y="${t+2}" text-anchor="middle" fill="${p}" font-size="20" font-weight="700">${Math.round(e)}%</text>
      <text x="${o}" y="${t+18}" text-anchor="middle" fill="${s.accent}" font-size="9.5" font-weight="600">${s.statusText}</text>
      <text x="22" y="112" text-anchor="middle" fill="${b}" font-size="8.5">0</text>
      <text x="106" y="112" text-anchor="middle" fill="${b}" font-size="8.5">100</text>
    </svg>
  `}function Ge(a){let e=st(a.pct,0,100),s=12,o=Math.round(e/100*s),t=lt(e),n=a.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-prism-wrap" title="12 \u8282\u540C\u8272\u7CFB\u5149\u5B66\u68F1\u955C\u6301\u7EED\u5145\u80FD\u67F1">
      <div class="cviz-prism-col">${Array.from({length:s},(r,l)=>{let c=s-1-l,d=c<o,p=d&&c===o-1,b=s>1?c/(s-1):.5,m=Wt(t,b),k=(c*.13).toFixed(2),x=d?`background:linear-gradient(90deg, ${m}, ${Dt(m,t.rim,.25)});box-shadow:inset 0 1px 0 rgba(255,255,255,0.42)${p?`, 0 0 9px ${t.mid}`:""};${a.animated?`animation-delay:${k}s;`:""}`:`background:${n};`;return`<div class="${d?p&&a.animated?"cviz-prism-seg is-top-glow":a.animated?"cviz-prism-seg is-charge":"cviz-prism-seg":"cviz-prism-seg"}" style="${x}"></div>`}).join("")}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${t.accent};">${Math.round(e)}%</span>
        <span>0%</span>
      </div>
    </div>
  `}function De(a){let e=st(a.pct,0,100),s=st(a.cacheHitRate,0,100),o=lt(e),t=64,n=64,i=49,r=35,l=2*Math.PI*i,c=2*Math.PI*r,d=a.isDark?"rgba(255,255,255,0.09)":"rgba(15,23,42,0.08)",p=a.isDark?"#f8fafc":"#0f172a",b=a.isDark?"#989fae":"#64748b",m="",k=a.categories;if(k.length>0&&a.maxTokens>0){let f=0,h=k.filter(g=>g.tokens>0);m=h.map((g,y)=>{let C=st(g.tokens/a.maxTokens,0,1-f);if(C<=.003)return"";let z=Math.max(2,C*l-(h.length>1?1.8:0)),F=-f*l;f+=C;let P=h.length>1?y/(h.length-1):.5,G=Wt(o,.15+P*.75);return`<circle cx="${t}" cy="${n}" r="${i}" fill="none" stroke="${G}" stroke-width="8.5" stroke-dasharray="${z.toFixed(2)} ${(l-z).toFixed(2)}" stroke-dashoffset="${F.toFixed(2)}" transform="rotate(-90 ${t} ${n})"><title>${pe(g.label)}: ${he(g.tokens)} (${g.percent}%)</title></circle>`}).join("")}else if(e>0){let f=e/100*l;m=`<circle cx="${t}" cy="${n}" r="${i}" fill="none" stroke="${o.mid}" stroke-width="8.5" stroke-linecap="round" stroke-dasharray="${f.toFixed(2)} ${(l-f).toFixed(2)}" transform="rotate(-90 ${t} ${n})" />`}let x=s/100*c,u=e/100*360,w=yt(t,n,i,u);return`
    <svg class="cviz-svg" viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="${t}" cy="${n}" r="${i}" fill="none" stroke="${d}" stroke-width="8.5" />
      ${m}
      ${a.animated?`<g class="cviz-orbit-spin" style="transform-origin:${t}px ${n}px;">
               <circle cx="${t}" cy="${n}" r="${i}" fill="none" stroke="${o.rim}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="22 ${(l-22).toFixed(1)}" opacity="0.62" />
             </g>`:""}
      ${e>1&&a.animated?`<circle class="cviz-knob-ping" cx="${w.x.toFixed(1)}" cy="${w.y.toFixed(1)}" r="4.5" fill="none" stroke="${o.light}" stroke-width="1.4" />`:""}
      <circle cx="${t}" cy="${n}" r="${r}" fill="none" stroke="${d}" stroke-width="5.5" />
      ${s>0?`<circle class="${a.animated?"cviz-ring-breathe":""}" cx="${t}" cy="${n}" r="${r}" fill="none" stroke="${o.light}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${x.toFixed(2)} ${(c-x).toFixed(2)}" transform="rotate(-90 ${t} ${n})" opacity="0.72" />`:""}
      <text x="${t}" y="${n-1}" text-anchor="middle" fill="${p}" font-size="17" font-weight="700">${Math.round(e)}%</text>
      <text x="${t}" y="${n+14}" text-anchor="middle" fill="${o.accent}" font-size="9" font-weight="600">\u7F13\u5B58 ${Math.round(s)}%</text>
      <text x="${t}" y="${n+25}" text-anchor="middle" fill="${b}" font-size="8">\u5916\u5360 / \u5185\u7F13</text>
    </svg>
  `}var Ht=class{constructor(e,s){this.container=e;this.style=s}style;vial=null;orb=null;hourglass=null;lastData=null;getStyle(){return this.style}setStyle(e,s){e!==this.style&&(this.teardownActive(),this.style=e);let o=s??this.lastData;o&&this.update(o)}update(e){if(this.lastData=e,this.style==="vial"){if(this.vial)this.vial.setTheme(e.isDark);else{this.container.innerHTML='<canvas class="cviz-vial-canvas" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>';let s=this.container.querySelector("canvas");s&&(this.vial=new Et(s,{isDark:e.isDark}))}this.vial?.setPercent(e.pct,e.animated);return}if(this.style==="orb"){if(!this.orb){this.container.innerHTML='<canvas class="cviz-orb-canvas" title="\u79FB\u52A8\u9F20\u6807\u6643\u52A8\u6C34\u6676\u7403\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6D41\u4F53\u6CE2"></canvas>';let s=this.container.querySelector("canvas");s&&(this.orb=new Vt(s,e.isDark))}this.orb?.update(e.pct,e.isDark,e.animated);return}if(this.style==="hourglass"){if(!this.hourglass){this.container.innerHTML='<canvas class="cviz-hg-canvas" title="\u6298\u5149\u6C99\u6F0F\uFF1A\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\uFF0C\u4E0B\u8154\u6301\u7EED\u6D41\u6C99"></canvas>';let s=this.container.querySelector("canvas");s&&(this.hourglass=new Ut(s,e.isDark))}this.hourglass?.update(e.pct,e.isDark,e.animated);return}this.teardownActive(),this.style==="grid"?this.container.innerHTML=qe(e):this.style==="gauge"?this.container.innerHTML=Oe(e):this.style==="prism"?this.container.innerHTML=Ge(e):this.style==="rings"&&(this.container.innerHTML=De(e))}destroy(){this.teardownActive(),this.container.innerHTML=""}teardownActive(){this.vial&&(this.vial.destroy(),this.vial=null),this.orb&&(this.orb.destroy(),this.orb=null),this.hourglass&&(this.hourglass.destroy(),this.hourglass=null)}};function ue(a){let e=a?"#989fae":"#64748b",s=a?"rgba(255,255,255,0.08)":"rgba(148,163,184,0.22)";return`
    .cviz-stage {
      width: 108px;
      height: 108px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    canvas.cviz-vial-canvas { width: 58px; height: 106px; display: block; }
    canvas.cviz-orb-canvas { width: 104px; height: 104px; display: block; }
    canvas.cviz-hg-canvas { width: 100px; height: 106px; display: block; }
    .cviz-svg { width: 104px; height: 104px; display: block; overflow: visible; }

    /* 10x10 \u6676\u683C\u6CE2\u626B\u4E0E\u672B\u7AEF\u8109\u51B2 */
    .cviz-grid-box {
      width: 102px;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 3px;
    }
    .cviz-grid-10 {
      display: grid;
      grid-template-columns: repeat(10, 1fr);
      gap: 2px;
      padding: 4.5px;
      border-radius: 8px;
      background: ${a?"rgba(0,0,0,0.26)":"rgba(241,245,249,0.9)"};
      border: 1px solid ${s};
    }
    .cviz-cell { aspect-ratio: 1; border-radius: 2.2px; display: block; }
    .cviz-cell.is-wave { animation: cvizGridWave 3.2s ease-in-out infinite; }
    .cviz-cell.is-tip { animation: cvizTipPulse 1.5s ease-in-out infinite; }
    @keyframes cvizGridWave {
      0%, 100% { opacity: 0.78; filter: brightness(0.96); }
      50% { opacity: 1; filter: brightness(1.24); }
    }
    @keyframes cvizTipPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.84); }
    }
    .cviz-mini-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 9.5px;
      color: ${e};
      padding: 0 2px;
      font-variant-numeric: tabular-nums;
    }

    /* \u4EEA\u8868\u5F27\u4E0E\u540C\u5FC3\u53CC\u73AF\u6301\u7EED\u65E0\u4EA4\u4E92\u5149\u5B66\u52A8\u6548 */
    .cviz-arc-flow {
      stroke-dasharray: 22 180;
      animation: cvizArcFlow 2.8s linear infinite;
    }
    @keyframes cvizArcFlow {
      from { stroke-dashoffset: 202; }
      to { stroke-dashoffset: 0; }
    }
    .cviz-knob-ping {
      transform-box: fill-box;
      transform-origin: center;
      animation: cvizKnobPing 2.1s ease-out infinite;
    }
    @keyframes cvizKnobPing {
      0% { opacity: 0.85; transform: scale(0.85); }
      100% { opacity: 0; transform: scale(2.15); }
    }
    .cviz-orbit-spin {
      animation: cvizOrbitSpin 6.5s linear infinite;
    }
    @keyframes cvizOrbitSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .cviz-ring-breathe {
      animation: cvizRingBreathe 2.8s ease-in-out infinite;
    }
    @keyframes cvizRingBreathe {
      0%, 100% { opacity: 0.56; }
      50% { opacity: 0.92; }
    }

    /* 12 \u8282\u68F1\u955C\u6301\u7EED\u5145\u80FD\u6CE2\u52A8\u6548 */
    .cviz-prism-wrap {
      width: 98px;
      height: 104px;
      display: flex;
      align-items: stretch;
      justify-content: center;
      gap: 7px;
      padding: 2px 0;
    }
    .cviz-prism-col {
      width: 42px;
      display: flex;
      flex-direction: column;
      gap: 2.2px;
      padding: 3.5px;
      border-radius: 7.5px;
      background: ${a?"rgba(0,0,0,0.28)":"rgba(241,245,249,0.92)"};
      border: 1px solid ${s};
    }
    .cviz-prism-seg { flex: 1; border-radius: 2px; min-height: 4.5px; }
    .cviz-prism-seg.is-charge { animation: cvizPrismCharge 2.4s ease-in-out infinite; }
    .cviz-prism-seg.is-top-glow { animation: cvizTopGlow 1.8s ease-in-out infinite; }
    @keyframes cvizPrismCharge {
      0%, 100% { opacity: 0.80; filter: brightness(0.95); }
      45% { opacity: 1; filter: brightness(1.28); }
    }
    @keyframes cvizTopGlow {
      0%, 100% { opacity: 0.88; filter: brightness(1.0); }
      50% { opacity: 1; filter: brightness(1.36); }
    }
    .cviz-prism-scale {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: flex-start;
      font-size: 9px;
      color: ${e};
      font-variant-numeric: tabular-nums;
      padding: 2px 0;
    }
    .cviz-prism-pct { font-size: 14px; font-weight: 700; letter-spacing: -0.02em; }
  `}var pt=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],Rt=[{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Gemini 4 Neon",familyKey:"neon",matchRegex:/gemini.*neon|\bneon\b/i,excludeRegex:/orchestrator/i},{symbol:"C",tone:"violet",color:"#8b5cf6",accent:"#c4b5fd",displayName:"Gemini 4 Carbon",familyKey:"carbon",matchRegex:/gemini.*carbon|\bcarbon\b/i,excludeRegex:/orchestrator/i},{symbol:"Ar",tone:"mint",color:"#14b8a6",accent:"#5eead4",displayName:"Gemini 4 Argon",familyKey:"argon",matchRegex:/gemini.*argon|\bargon\b/i,excludeRegex:/orchestrator/i},{symbol:"H",tone:"sky",color:"#38bdf8",accent:"#7dd3fc",displayName:"Gemini 4 Hydrogen",familyKey:"hydrogen",matchRegex:/gemini.*hydrogen|\bhydrogen\b|flash[-_\s]?lite/i,excludeRegex:/orchestrator/i},{symbol:"F",tone:"sky",color:"#06b6d4",accent:"#67e8f9",displayName:"Gemini 3.8 Flash",familyKey:"flash",matchRegex:/\bflash\b/i,excludeRegex:/lite/i},{symbol:"O",tone:"amber",color:"#f59e0b",accent:"#fde68a",displayName:"Orchestrator \u7F16\u6392\u5668",familyKey:"orchestrator",matchRegex:/orchestrator/i},{symbol:"Kr",tone:"violet",color:"#a855f7",accent:"#d8b4fe",displayName:"Claude Opus",familyKey:"opus",matchRegex:/claude.*opus|\bopus\b/i},{symbol:"Si",tone:"mint",color:"#10b981",accent:"#6ee7b7",displayName:"Claude Sonnet",familyKey:"sonnet",matchRegex:/claude.*sonnet|\bsonnet\b/i},{symbol:"Xe",tone:"amber",color:"#eab308",accent:"#fef08a",displayName:"GPT-OSS / \u7B2C\u4E09\u65B9",familyKey:"gpt",matchRegex:/gpt|o3|o4|oss/i}],ut={He:{heat:"low",label:"\u6781\u901F\u51B7\u5374 \xB7 \u5207\u81F3 Low"},N:{heat:"low",label:"\u8F7B\u76C8\u60F0\u5316 \xB7 \u5207\u81F3 Low"},B:{heat:"medium",label:"\u7A33\u6001\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Mg:{heat:"medium",label:"\u5E73\u8861\u50AC\u5316 \xB7 \u5207\u81F3 Medium"},Al:{heat:"medium",label:"\u65E5\u5E38\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Ti:{heat:"high",label:"\u9AD8\u5F3A\u589E\u538B \xB7 \u5207\u81F3 High"},Fe:{heat:"high",label:"\u6DF1\u5EA6\u50AC\u5316 \xB7 \u5207\u81F3 High"},Co:{heat:"high",label:"\u84DD\u7130\u63A8\u7406 \xB7 \u5207\u81F3 High"},Au:{heat:"high",label:"\u9AD8\u9636\u7194\u70BC \xB7 \u5207\u81F3 High"},Pt:{heat:"xhigh",label:"\u8D85\u9891\u50AC\u5316 \xB7 \u5207\u81F3 Extra High"},W:{heat:"xhigh",label:"\u6781\u6E29\u805A\u7126 \xB7 \u5207\u81F3 Extra High"},Ir:{heat:"xhigh",label:"\u6781\u9650\u63A8\u5BFC \xB7 \u5207\u81F3 Extra High"}},Bt=["Ge","Cu","Zn","Ag","Sn","Ga","Zr","Nb"],jt=new Set(Rt.map(a=>a.symbol)),Yt=new Map(Rt.map(a=>[a.symbol,a])),Kt=new Set(["Li","Na","K","Rb","Cs","Fr"]),Xt=new Set(["F","Cl","Br","I","At","Ts"]),Ve=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),be=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),me=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),Ue=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function We(a){return be.has(a)?"radioactive":jt.has(a)?"core":Kt.has(a)?"alkali":Xt.has(a)?"halogen":Ve.has(a)?"noble":me.has(a)?"metal":"other"}var St=Ue.map(([a,e,s,o,t,n,i,r,l])=>({z:a,symbol:e,zhName:s,enName:o,mass:t,row:n,col:i,family:We(e),familyLabel:r,intro:l,radioactive:be.has(e),heavy:me.has(e)}));var wt=["low","medium","high","xhigh"];function Qt(a){return/\bxhigh\b|extra\s*high|\bmax\b/i.test(a)?"xhigh":/(?<!extra\s)\bhigh\b/i.test(a)?"high":/\bmedium\b|\bmed\b/i.test(a)?"medium":/\blow\b|minimal/i.test(a)?"low":null}function Zt(a){return a.replace(/\((?:extra\s*high|xhigh|high|medium|med|low|minimal|max)\)/gi,"").replace(/\b(?:extra\s*high|xhigh|high|medium|low)\b/gi,"").replace(/\s+/g," ").trim()}function rt(a){return String(a).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}var Ft=class{constructor(e,s){this.callbacks=s;e.innerHTML=`
      <div class="mlab-panel" data-heat="medium" data-stability="calm">
        <div class="mlab-top-progress" aria-hidden="true">
          <div class="mlab-top-progress-fill"></div>
        </div>
        <div class="mlab-top-bar">
          <div class="mlab-top-left">
            <span class="mlab-sparkle" aria-hidden="true">\u2726</span>
            <span class="mlab-cur-pill" title="\u5F53\u524D\u5BF9\u8BDD\u6B63\u5728\u4F7F\u7528\u7684\u6A21\u578B">
              <span class="mlab-cur-sym">Ne</span>
              <span class="mlab-cur-name">Model Lab</span>
            </span>
            <span class="mlab-stability-pill is-calm">\u7A33\u5B9A</span>
          </div>
          <div class="mlab-top-right">
            <span class="mlab-top-tip">\u70B9\u53D1\u5149\u683C\u9009\u6A21\u578B \xB7 \u53CC\u51FB\u79D2\u5207 \xB7 \u6295\u91D1\u5C5E/\u70B9\u6863\u5207\u601D\u8003</span>
            ${s?.onClose?'<button type="button" class="mlab-close-btn" title="\u6536\u8D77">\xD7</button>':""}
          </div>
        </div>

        <div class="mlab-table-wrap">
          <div class="mlab-grid mlab-main-grid">
            <div class="mlab-recess">
              <div class="mlab-recess-brand">Model Lab</div>
              <div class="mlab-recess-sub">\u9AD8\u4EAE\u5143\u7D20\u7ED1\u5B9A\u771F\u5B9E\u6A21\u578B \xB7 \u50AC\u5316\u5242\u6216\u4E0B\u65B9\u6863\u4F4D\u5207\u601D\u8003\u7B49\u7EA7</div>
              <div class="mlab-bio-card" hidden></div>
              <div class="mlab-switch-hud" hidden></div>
            </div>
          </div>
          <div class="mlab-grid mlab-f-grid"></div>
        </div>

        <div class="mlab-console">
          <div class="mlab-flask-slot" data-heat="medium">
            <div class="mlab-burner-glow" aria-hidden="true"></div>
            <div class="mlab-flask-mount"></div>
          </div>
          <div class="mlab-controls">
            <div class="mlab-slots-line">
              <div class="mlab-slots-row" aria-label="\u5143\u7D20\u914D\u65B9\u69FD\u4F4D"></div>
              <div class="mlab-target-preview" title="\u70B9\u51FB\u53F3\u4FA7\u5207\u6362\u6309\u94AE\u5C06\u7ACB\u5373\u5E94\u7528\u8BE5\u6A21\u578B\u4E0E\u601D\u8003\u7B49\u7EA7"></div>
            </div>
            <div class="mlab-heat-row">
              <span class="mlab-heat-label">\u601D\u8003</span>
              <div class="mlab-heat-seg" role="group" aria-label="\u601D\u8003\u7B49\u7EA7">
                ${pt.map(t=>`<button type="button" class="mlab-heat-btn ${t.id==="medium"?"is-active":""}" data-heat="${t.id}" title="${t.label}\uFF1A${t.desc}">${t.shortLabel}</button>`).join("")}
              </div>
              <button type="button" class="mlab-chaos-btn" title="\u968F\u673A\u6295\u5165 5 \u9897\u4E0D\u7A33\u5B9A\u5143\u7D20\u89E6\u53D1\u70B8\u7089\u5F69\u86CB">\u{1F3B2} \u4E71\u914D</button>
              <button type="button" class="mlab-clear-btn" title="\u6E05\u7A7A\u914D\u65B9\u69FD">\u6E05\u7A7A</button>
            </div>
          </div>
          <div class="mlab-action-col">
            <button type="button" class="mlab-brew-btn" data-heat="medium">\u5207\u6362</button>
          </div>
        </div>

        <div class="mlab-birth-toast" hidden></div>
      </div>
    `,this.panelEl=e.querySelector(".mlab-panel"),this.topProgressEl=e.querySelector(".mlab-top-progress"),this.topProgressFillEl=e.querySelector(".mlab-top-progress-fill"),this.activeSymEl=e.querySelector(".mlab-cur-sym"),this.activeNameEl=e.querySelector(".mlab-cur-name"),this.stabilityPillEl=e.querySelector(".mlab-stability-pill"),this.recessTitleEl=e.querySelector(".mlab-recess-brand"),this.recessSubEl=e.querySelector(".mlab-recess-sub"),this.bioCardEl=e.querySelector(".mlab-bio-card"),this.switchHudEl=e.querySelector(".mlab-switch-hud"),this.slotsEl=e.querySelector(".mlab-slots-row"),this.targetPreviewEl=e.querySelector(".mlab-target-preview"),this.brewBtnEl=e.querySelector(".mlab-brew-btn"),this.toastEl=e.querySelector(".mlab-birth-toast"),this.flaskSlotEl=e.querySelector(".mlab-flask-slot");let o=e.querySelector(".mlab-flask-mount");this.flask=new Ct(o,"mlab"),this.panelEl.querySelector(".mlab-close-btn")?.addEventListener("click",()=>{this.callbacks?.onClose?.()}),this.buildGrid(),this.rebuildBindings(),this.renderSlots(),this.bindControls(),this.refreshPreviewAndHeatSupport()}quotaModels=[];hostChoices=[];currentSelectedLabel="";bindingBySymbol=new Map;slots=[];heat="medium";brewing=!1;activeBadgeSymbol="Ne";activeModelTitle="Gemini 4 Neon";flask=null;vialAnimated=!0;autoCloseTimer=null;switchRaf=null;switchGuardTimer=null;pendingCommitOutcome=null;cellByCoord=new Map;cellBySymbol=new Map;panelEl;topProgressEl;topProgressFillEl;activeSymEl;activeNameEl;stabilityPillEl;recessTitleEl;recessSubEl;bioCardEl;switchHudEl;slotsEl;targetPreviewEl;brewBtnEl;toastEl;flaskSlotEl;setAnimated(e){this.vialAnimated=e,this.flask?.setAnimated(e)}setModels(e){this.quotaModels=e,this.rebuildBindings(),this.refreshPreviewAndHeatSupport()}setHostModelChoices(e,s){if(this.hostChoices=e.filter(o=>!!o.label),s){this.currentSelectedLabel=s;let o=Qt(s);o&&this.applyHeatUi(o,!1)}this.rebuildBindings(),this.syncActiveBadgeFromCurrent(),this.refreshPreviewAndHeatSupport()}destroy(){if(this.pendingCommitOutcome){let e=this.pendingCommitOutcome;this.pendingCommitOutcome=null,this.callbacks?.onModelPicked?.(e.name,e.appliedHeat,e.symbol,e.modelId)}this.stopSwitchAnim(),this.cancelAutoClose(),this.flask?.destroy();for(let e of document.querySelectorAll(".mlab-fly-drop, .mlab-boom-canvas"))e.remove()}stopSwitchAnim(){this.switchRaf!==null&&(cancelAnimationFrame(this.switchRaf),this.switchRaf=null),this.switchGuardTimer!==null&&(window.clearTimeout(this.switchGuardTimer),this.switchGuardTimer=null)}cancelAutoClose(){this.autoCloseTimer!==null&&(window.clearTimeout(this.autoCloseTimer),this.autoCloseTimer=null),this.panelEl.classList.remove("is-closing","is-switch-done"),!this.brewing&&!this.switchHudEl.hidden&&(this.switchHudEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.topProgressEl.classList.remove("is-active","is-done"),this.topProgressFillEl.style.width="0%",this.refreshPreviewAndHeatSupport())}lookupQuotaPct(e,s){let o=e.toLowerCase(),t=(s||"").toLowerCase(),n=this.quotaModels.find(i=>{let r=i.label.toLowerCase(),l=i.modelId.toLowerCase();return r===o||t&&l===t||r.includes(Zt(o))});return n?n.remainingPercent:null}rebuildBindings(){this.bindingBySymbol.clear();let e=this.hostChoices.length>0?this.hostChoices.map(t=>({...t,remainingPercent:t.remainingPercent??this.lookupQuotaPct(t.label,t.modelId)})):this.quotaModels.map(t=>({label:t.label,modelId:t.modelId,tagTitle:t.tagTitle,remainingPercent:t.remainingPercent})),s=new Set;for(let t of Rt){let n=e.filter(l=>{if(s.has(l))return!1;let c=`${l.label} ${l.modelId||""}`;return!(!t.matchRegex.test(c)||t.excludeRegex&&t.excludeRegex.test(c))});if(n.length===0)continue;for(let l of n)s.add(l);let i=n.map(l=>({choice:l,heat:Qt(l.label),subVariant:t.symbol==="O"?l.label.match(/\(([^)]+)\)/)?.[1]?.toLowerCase():void 0})),r=Array.from(new Set(i.map(l=>l.heat).filter(l=>l!==null))).sort((l,c)=>wt.indexOf(l)-wt.indexOf(c));this.bindingBySymbol.set(t.symbol,{symbol:t.symbol,familyLabel:Zt(n[0].label)||t.displayName,tone:t.tone,color:t.color,accent:t.accent,variants:i,supportedHeats:r})}let o=e.filter(t=>!s.has(t));if(o.length>0){let t=new Map;for(let i of o){let r=Zt(i.label)||i.label,l=t.get(r)||[];l.push(i),t.set(r,l)}let n=0;for(let[i,r]of t.entries()){for(;n<Bt.length&&this.bindingBySymbol.has(Bt[n]);)n++;let l=Bt[n++];if(!l)break;let c=r.map(p=>({choice:p,heat:Qt(p.label)})),d=Array.from(new Set(c.map(p=>p.heat).filter(p=>p!==null))).sort((p,b)=>wt.indexOf(p)-wt.indexOf(b));this.bindingBySymbol.set(l,{symbol:l,familyLabel:i,tone:"sky",color:"#38bdf8",accent:"#7dd3fc",variants:c,supportedHeats:d})}}this.refreshElementBadges()}syncActiveBadgeFromCurrent(){if(!this.currentSelectedLabel)return;let e=this.currentSelectedLabel.toLowerCase();for(let[s,o]of this.bindingBySymbol.entries()){let t=o.variants.find(n=>n.choice.label.toLowerCase()===e);if(t){this.activeBadgeSymbol=s,this.activeModelTitle=t.choice.label,this.updateActivePill();return}}this.activeModelTitle=this.currentSelectedLabel,this.updateActivePill()}evaluateStability(){let e=this.slots.length;if(e===0)return{unstable:!1,level:"calm",reason:"\u5C31\u7EEA"};let s=this.slots.filter(r=>r.radioactive).length,o=this.slots.filter(r=>!this.bindingBySymbol.has(r.symbol)&&!jt.has(r.symbol)&&!ut[r.symbol]).length,t=this.slots.some(r=>Kt.has(r.symbol)),n=this.slots.some(r=>Xt.has(r.symbol)&&!this.bindingBySymbol.has(r.symbol)),i=this.heat==="high"||this.heat==="xhigh";return s>=2||s>=1&&i&&e>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:t&&(n||this.slots.some(r=>r.symbol==="Cl"||r.symbol==="Br"))?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u5364\u7D20\u5267\u70C8\u653E\u70ED"}:o>=3||e>=4&&o>=2?{unstable:!0,level:"critical",reason:"\u672A\u77E5\u6742\u8D28\u6676\u683C\u574D\u584C"}:o>=2||s===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let e=this.evaluateStability();return this.panelEl.dataset.stability=e.level,this.brewBtnEl.classList.toggle("is-danger",e.unstable),this.brewing||(this.brewBtnEl.textContent=e.unstable?"\u5F15\u7206 \u26A1":"\u5207\u6362"),this.stabilityPillEl.className=`mlab-stability-pill is-${e.level}`,this.stabilityPillEl.textContent=e.level==="critical"?`\u26A0 ${e.reason}`:e.reason,e}buildGrid(){let e=this.panelEl.querySelector(".mlab-main-grid"),s=this.panelEl.querySelector(".mlab-f-grid");for(let o of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let t=document.createElement("div");t.className="mlab-range-marker",t.style.gridRow=String(o.row),t.style.gridColumn=String(o.col),t.textContent=o.text,e.appendChild(t)}for(let o of St){let t=document.createElement("button");t.type="button",t.className="mlab-cell",t.dataset.symbol=o.symbol,t.textContent=o.symbol,o.radioactive&&t.classList.add("is-radioactive"),ut[o.symbol]&&t.classList.add("is-catalyst"),o.row<=7?(t.style.gridRow=String(o.row),t.style.gridColumn=String(o.col),e.appendChild(t)):(t.style.gridRow=String(o.row-7),t.style.gridColumn=String(o.col),s.appendChild(t)),this.cellByCoord.set(`${o.row}:${o.col}`,t),this.cellBySymbol.set(o.symbol,t),t.addEventListener("mouseenter",()=>this.onHoverElement(o)),t.addEventListener("focus",()=>this.onHoverElement(o)),t.addEventListener("click",()=>this.onPickElement(o,t)),t.addEventListener("dblclick",n=>{n.preventDefault(),!(this.brewing||!this.bindingBySymbol.has(o.symbol))&&(this.slots=[o],this.renderSlots(),this.syncFlaskFromSlots(!0),this.refreshPreviewAndHeatSupport(),this.runBrew(!0))})}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.brewing||!this.switchHudEl.hidden||(this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.refreshRecessDefault())})}refreshRecessDefault(){let e=this.evaluateStability();if(e.level==="critical"){this.recessTitleEl.textContent="\u26A1 \u914D\u65B9\u5931\u7A33\u9884\u8B66",this.recessSubEl.textContent=`${e.reason} \xB7 \u70B9\u51FB\u300C\u5F15\u7206 \u26A1\u300D\u89E6\u53D1\u8FC7\u8F7D\u91CD\u7F6E`;return}let s=this.bindingBySymbol.size;this.recessTitleEl.textContent="Model Lab",this.recessSubEl.textContent=s>0?`\u5DF2\u7ED1\u5B9A ${s} \u7EC4\u771F\u5B9E\u6A21\u578B\uFF08\u5171 ${this.hostChoices.length||this.quotaModels.length} \u6863\uFF09\xB7 \u6ED1\u8FC7\u67E5\u770B\u5143\u7D20\u4E0E\u5BF9\u5E94\u6A21\u578B`:"\u9AD8\u4EAE\u5143\u7D20\u9009\u6A21\u578B \xB7 \u50AC\u5316\u5242\u6216\u4E0B\u65B9\u6863\u4F4D\u5207\u601D\u8003\u7B49\u7EA7"}refreshElementBadges(){for(let[e,s]of this.cellBySymbol.entries()){s.classList.remove("is-featured","tone-mint","tone-violet","tone-coral","tone-amber","tone-sky");let o=this.bindingBySymbol.get(e),t=Yt.get(e),n=ut[e],i=St.find(r=>r.symbol===e);if(s.removeAttribute("title"),o){s.classList.add("is-featured",`tone-${o.tone}`);let r=o.supportedHeats.length>0?o.supportedHeats.map(l=>l.toUpperCase()).join("/"):"\u9ED8\u8BA4";s.setAttribute("aria-label",`${i?.zhName||e} (${e}) \u2192 ${o.familyLabel} [${r}]\uFF08\u53CC\u51FB\u79D2\u5207\uFF09`)}else t&&this.hostChoices.length===0&&this.quotaModels.length===0?(s.classList.add("is-featured",`tone-${t.tone}`),s.setAttribute("aria-label",`${i?.zhName||e} (${e}) \u2192 ${t.displayName}`)):n&&i?s.setAttribute("aria-label",`${i.zhName} (${e}) \xB7 \u601D\u8003\u50AC\u5316\u5242\uFF1A${n.label}`):i&&s.setAttribute("aria-label",`#${i.z} ${i.zhName} (${i.enName})`)}this.refreshRecessDefault()}onHoverElement(e){if(this.brewing||!this.switchHudEl.hidden)return;let s=this.bindingBySymbol.get(e.symbol),o=ut[e.symbol],t=e.radioactive?"tone-radio":s?`tone-${s.tone}`:o?"tone-amber":"tone-neutral",n="";if(s){let i=s.supportedHeats.length>0?s.supportedHeats.map(c=>pt.find(d=>d.id===c)?.shortLabel||c).join("/"):"\u6807\u51C6",r=s.variants[0]?.choice.remainingPercent,l=r!=null?` \xB7 ${r}%`:"";n=`<div class="mlab-bio-quota">\u2726 <strong>${rt(s.familyLabel)}</strong> \xB7 ${i}${l}</div>`}else o&&(n=`<div class="mlab-bio-quota is-cat">\u26A1 \u601D\u8003\u50AC\u5316\u5242\uFF1A${rt(o.label)}</div>`);this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
      <div class="mlab-bio-badge ${t}">
        <span class="mlab-bio-z">${e.z}</span>
        <span class="mlab-bio-sym">${e.symbol}</span>
      </div>
      <div class="mlab-bio-body">
        <div class="mlab-bio-head">
          <strong>${e.zhName}</strong>
          <span class="mlab-bio-en">${e.enName}</span>
          <span class="mlab-bio-tag">${e.familyLabel}</span>
          <span class="mlab-bio-mass">${e.mass}</span>
        </div>
        <div class="mlab-bio-intro">${e.intro}</div>
        ${n}
      </div>
    `}triggerGridRipple(e){if(this.vialAnimated)for(let s of St){if(s.symbol===e.symbol)continue;let o=Math.hypot(s.row-e.row,s.col-e.col);if(o>3)continue;let t=this.cellByCoord.get(`${s.row}:${s.col}`);if(!t)continue;let n=Math.round(o*36);window.setTimeout(()=>{t.classList.add("is-ripple-pulse"),window.setTimeout(()=>t.classList.remove("is-ripple-pulse"),240)},n)}}applyHeatUi(e,s=!0){this.heat=e,this.panelEl.dataset.heat=e,this.brewBtnEl.dataset.heat=e,this.flaskSlotEl.dataset.heat=e;for(let o of this.panelEl.querySelectorAll(".mlab-heat-btn"))o.classList.toggle("is-active",o.dataset.heat===e);s&&this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport()}onPickElement(e,s){if(this.cancelAutoClose(),this.brewing)return;this.slots.length>=5&&this.slots.shift(),this.slots.push(e),s.classList.add("is-picked-flash"),window.setTimeout(()=>s.classList.remove("is-picked-flash"),220),this.triggerGridRipple(e);let o=ut[e.symbol];if(o)this.applyHeatUi(o.heat,!1);else if(this.bindingBySymbol.has(e.symbol)){let i=this.slots.filter(l=>l.symbol===e.symbol).length,r=this.bindingBySymbol.get(e.symbol);if(i>=2){let l=r.supportedHeats.includes("xhigh")?"xhigh":r.supportedHeats[r.supportedHeats.length-1]||"high";this.applyHeatUi(l,!1)}else if(r.supportedHeats.length>0&&!r.supportedHeats.includes(this.heat)){let l=this.pickVariantForHeat(r,this.heat).actualHeat;this.applyHeatUi(l,!1)}}let t=this.bindingBySymbol.get(e.symbol),n=e.radioactive?"#c8c946":t?.color||(o?"#f59e0b":e.family==="alkali"?"#fb7185":"#60a5fa");this.vialAnimated?this.launchParabolaDrop(s,e.symbol,n,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.refreshPreviewAndHeatSupport()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let e=St.filter(o=>!this.bindingBySymbol.has(o.symbol)&&!ut[o.symbol]),s=[];for(let o=0;o<5;o++)s.push(e[Math.floor(Math.random()*e.length)]);s.forEach((o,t)=>{window.setTimeout(()=>{if(this.brewing)return;let n=this.cellByCoord.get(`${o.row}:${o.col}`);n&&this.onPickElement(o,n)},t*75)})}launchParabolaDrop(e,s,o,t){if(!this.flask){t();return}let n=e.getBoundingClientRect(),i=n.left+n.width/2,r=n.top+n.height/2,l=this.flask.getMouthClientPoint(),c=l.x,d=l.y,p=document.createElement("div");p.className="mlab-fly-drop",p.textContent=s,p.style.left=`${i}px`,p.style.top=`${r}px`,p.style.setProperty("--drop-color",o),document.body.appendChild(p);let b=performance.now(),m=310,k=(i+c)*.5,x=Math.min(r,d)-42,u=w=>{let f=Math.min(1,(w-b)/m);if(f<.22){let h=f/.22;p.style.transform=`translate(-50%, -50%) scale(${1+h*.16}) rotate(${h*12}deg)`,p.style.borderRadius="5px"}else{let h=(f-.22)/.78,g=1-Math.pow(1-h,2.2),y=1-g,C=y*y*i+2*y*g*k+g*g*c,z=y*y*r+2*y*g*x+g*g*d;p.style.left=`${C}px`,p.style.top=`${z}px`,p.style.transform=`translate(-50%, -50%) scale(${1.16-g*.72})`,p.style.borderRadius=`${5+g*18}px`,g>.35&&(p.textContent="")}f<1&&p.isConnected?requestAnimationFrame(u):p.isConnected&&(p.remove(),t())};window.setTimeout(()=>{p.isConnected&&(p.remove(),t())},m+160),requestAnimationFrame(u)}syncFlaskFromSlots(e){let s=this.slots.length,o=this.evaluateStability(),t=s===0?.18:Math.min(.78,.2+s*.11),n=this.resolveBrewOutcome(),i=n.color,r=n.accent;o.level==="critical"?(i="#d9c638",r="#f7fa8c"):o.level==="volatile"&&(i="#f59e0b",r="#fde68a"),this.flask?.update({level:t,color:i,accentColor:r,agitation:o.level==="critical"?.68:this.heat==="xhigh"?.42:o.level==="volatile"?.35:.14,bubbleRate:o.level==="critical"?.88:this.heat==="xhigh"?.58:o.level==="volatile"?.45:.18,steamRate:o.level==="critical"?.75:this.heat==="xhigh"?.42:o.level==="volatile"?.22:0},e?.75:0),e&&this.flask?.splash(.8)}renderSlots(){let e=[];for(let s=0;s<5;s++){let o=this.slots[s];if(!o)e.push('<div class="mlab-slot is-empty"></div>');else{let t=this.bindingBySymbol.get(o.symbol),n=ut[o.symbol],i=o.radioactive?"tone-radio":t?`tone-${t.tone}`:n?"tone-amber":o.family==="alkali"?"tone-coral":"tone-neutral";e.push(`<button type="button" class="mlab-slot is-filled ${i}" data-slot-idx="${s}" title="\u70B9\u51FB\u79FB\u9664 ${o.zhName} (${o.symbol})">${o.symbol}</button>`)}}this.slotsEl.innerHTML=e.join("");for(let s of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))s.addEventListener("click",()=>{if(this.brewing)return;let o=Number(s.dataset.slotIdx);Number.isInteger(o)&&(this.slots.splice(o,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())})}bindControls(){let e=this.panelEl.querySelectorAll(".mlab-heat-btn");for(let s of e)s.addEventListener("click",()=>{if(this.brewing)return;let o=s.dataset.heat||"medium";this.applyHeatUi(o,!0)});this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew(!1)})}resolveActiveBinding(){let e=this.slots.map(o=>o.symbol);if(e.includes("O")&&this.bindingBySymbol.has("O")){let o=e.includes("Ne")?"neon":e.includes("C")?"carbon":e.includes("Ar")?"argon":void 0;return{binding:this.bindingBySymbol.get("O"),subHint:o}}for(let o=this.slots.length-1;o>=0;o--){let t=this.bindingBySymbol.get(this.slots[o].symbol);if(t)return{binding:t}}return this.bindingBySymbol.has(this.activeBadgeSymbol)?{binding:this.bindingBySymbol.get(this.activeBadgeSymbol)}:{binding:this.bindingBySymbol.values().next().value??null}}pickVariantForHeat(e,s,o){if(o){let l=e.variants.find(c=>c.subVariant===o||c.choice.label.toLowerCase().includes(o));if(l)return{choice:l.choice,actualHeat:l.heat??s}}let t=e.variants.find(l=>l.heat===s);if(t)return{choice:t.choice,actualHeat:s};let n=wt.indexOf(s),i=e.variants[0],r=99;for(let l of e.variants){let c=l.heat?wt.indexOf(l.heat):1,d=Math.abs(c-n);d<r&&(r=d,i=l)}return{choice:i.choice,actualHeat:i.heat??s}}resolveBrewOutcome(){let e=this.evaluateStability();if(e.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:e.reason};let{binding:s,subHint:o}=this.resolveActiveBinding();if(s){let{choice:i,actualHeat:r}=this.pickVariantForHeat(s,this.heat,o);return{symbol:s.symbol,name:i.label,modelId:i.modelId,appliedHeat:r,tone:s.tone,color:s.color,accent:s.accent,remainingPercent:i.remainingPercent}}let t=Yt.get("Ne"),n=pt.find(i=>i.id===this.heat)?.label||"Medium";return{symbol:t.symbol,name:`${t.displayName} (${n})`,appliedHeat:this.heat,tone:t.tone,color:t.color,accent:t.accent}}refreshPreviewAndHeatSupport(){let e=this.updateStabilityUi(),{binding:s}=this.resolveActiveBinding();for(let t of this.panelEl.querySelectorAll(".mlab-heat-btn")){let n=t.dataset.heat,i=!s||s.supportedHeats.length===0||s.supportedHeats.includes(n);t.classList.toggle("is-dim",!i)}if(e.unstable){this.targetPreviewEl.innerHTML=`<span class="mlab-prev-warn">\u26A0 ${rt(e.reason)}</span>`;return}let o=this.resolveBrewOutcome();this.targetPreviewEl.innerHTML=`<span class="mlab-prev-arrow">\u2192</span><strong title="${rt(o.name)}">${rt(o.name)}</strong>`}runBrew(e){this.stopSwitchAnim(),this.cancelAutoClose(),this.brewing=!0;let s=this.resolveBrewOutcome(),o=s.appliedHeat==="xhigh",t=s.appliedHeat==="high"||o;if(s.explosive){this.brewBtnEl.textContent="\u8FC7\u8F7D!!",this.brewBtnEl.classList.add("is-brewing"),this.panelEl.classList.add("is-overload-shake"),this.flask?.update({level:Math.max(.48,Math.min(.78,.34+this.slots.length*.09)),color:"#ef4444",accentColor:"#facc15",agitation:1,bubbleRate:1,steamRate:1},1),window.setTimeout(()=>{this.panelEl.classList.remove("is-overload-shake"),this.triggerExplosiveReset(s.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94")},760);return}this.pendingCommitOutcome=s;let n=o?"#a855f7":t?"#f97316":s.color,i=o?"#ec4899":t?"#f59e0b":s.accent,r=pt.find(F=>F.id===s.appliedHeat)?.label||s.appliedHeat,l=e?820:1220;this.panelEl.style.setProperty("--sw-color",n),this.panelEl.style.setProperty("--sw-accent",i),this.panelEl.classList.remove("is-switch-done","is-closing"),this.panelEl.classList.add("is-switching"),this.topProgressEl.classList.remove("is-done"),this.topProgressEl.classList.add("is-active"),this.topProgressFillEl.style.width="0%",this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.switchHudEl.hidden=!1,this.switchHudEl.className="mlab-switch-hud is-running",this.switchHudEl.innerHTML=`
      <div class="mlab-hud-badge tone-${s.tone}">
        <span class="mlab-hud-sym">${rt(s.symbol)}</span>
      </div>
      <div class="mlab-hud-body">
        <div class="mlab-hud-top">
          <strong class="mlab-hud-name" title="${rt(s.name)}">${rt(s.name)}</strong>
          <span class="mlab-hud-stage">\u6C47\u805A\u5143\u7D20\u2026</span>
          <span class="mlab-hud-pct">0%</span>
        </div>
        <div class="mlab-hud-track">
          <div class="mlab-hud-fill"></div>
        </div>
      </div>
    `,this.targetPreviewEl.classList.add("is-switching"),this.targetPreviewEl.innerHTML=`
      <div class="mlab-mini-prog">
        <div class="mlab-mini-prog-top">
          <span class="mlab-mini-prog-lbl">\u5207\u6362\u4E2D \u2192 ${rt(s.name)}</span>
          <span class="mlab-mini-prog-pct">0%</span>
        </div>
        <div class="mlab-mini-prog-track"><div class="mlab-mini-prog-fill"></div></div>
      </div>
    `,this.brewBtnEl.classList.remove("is-done"),this.brewBtnEl.classList.add("is-brewing","is-progressing"),this.brewBtnEl.innerHTML='<span class="mlab-brew-fill"></span><span class="mlab-brew-lbl">\u5207\u6362 0%</span>';let c=this.switchHudEl.querySelector(".mlab-hud-stage"),d=this.switchHudEl.querySelector(".mlab-hud-pct"),p=this.switchHudEl.querySelector(".mlab-hud-fill"),b=this.targetPreviewEl.querySelector(".mlab-mini-prog-pct"),m=this.targetPreviewEl.querySelector(".mlab-mini-prog-fill"),k=this.targetPreviewEl.querySelector(".mlab-mini-prog-lbl"),x=this.brewBtnEl.querySelector(".mlab-brew-fill"),u=this.brewBtnEl.querySelector(".mlab-brew-lbl"),w=Array.from(this.slotsEl.querySelectorAll(".mlab-slot.is-filled")),f=Math.max(.28,Math.min(.56,.22+this.slots.length*.08)),h=!1,g=F=>{let P=Math.max(0,Math.min(1,F)),G=P<.72?P/.72*.78:.78+Math.pow((P-.72)/.28,.82)*.22,X=Math.min(100,Math.round(G*100)),$=`${X}%`;this.topProgressFillEl.style.width=$,p&&(p.style.width=$),d&&(d.textContent=$),m&&(m.style.width=$),b&&(b.textContent=$),x&&(x.style.width=$);let N=X<36?"\u6C47\u805A\u5143\u7D20\u2026":X<74?`\u7194\u70BC\u8C03\u9891 \xB7 ${r}`:X<100?"\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u2026":"\u5DF2\u5207\u6362\u751F\u6548 \u2713";c&&(c.textContent=N),u&&(u.textContent=X<100?`\u5207\u6362 ${$}`:"\u5DF2\u5207\u6362 \u2713"),w.forEach((D,H)=>{let tt=(H+.3)/Math.max(1,w.length);D.classList.toggle("is-channeling",P>=tt*.75)}),this.flask?.update({level:Math.min(.84,f+G*.34),color:n,accentColor:i,agitation:.35+G*(o?.65:t?.55:.38),bubbleRate:.4+G*.58,steamRate:G>.35?(t?.82:.42)*G:.12},P===0?.9:0)},y=()=>{if(h)return;h=!0,this.stopSwitchAnim(),g(1);let F=this.pendingCommitOutcome||s;this.pendingCommitOutcome=null;let P=this.callbacks?.onModelPicked?.(F.name,F.appliedHeat,F.symbol,F.modelId),G=P?P.ok!==!1:!0,X=P?.appliedLabel||F.name;this.brewing=!1,this.panelEl.classList.remove("is-switching"),this.panelEl.classList.toggle("is-switch-done",G),this.topProgressEl.classList.add("is-done"),this.switchHudEl.classList.remove("is-running"),this.switchHudEl.classList.add(G?"is-done":"is-fail"),this.brewBtnEl.classList.remove("is-brewing"),this.brewBtnEl.classList.toggle("is-done",G),w.forEach(N=>N.classList.remove("is-channeling")),c&&(c.textContent=G?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 ${r}`:"\u5199\u5165\u672A\u751F\u6548"),k&&(k.textContent=G?`\u2713 \u5DF2\u5207\u6362\u81F3 ${X}`:"\u5207\u6362\u672A\u751F\u6548\uFF0C\u8BF7\u91CD\u8BD5"),u&&(u.textContent=G?"\u5DF2\u751F\u6548 \u2713":"\u672A\u751F\u6548"),G&&(this.currentSelectedLabel=X,this.activeBadgeSymbol=F.symbol,this.activeModelTitle=X,this.updateActivePill());let $=G?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 \u601D\u8003\uFF1A${r}`:"\u672A\u80FD\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u72B6\u6001\uFF08\u8BF7\u91CD\u8BD5\u6216\u6539\u7528\u539F\u751F\u5217\u8868\uFF09";this.showBirthToast({...F,name:X},$),this.flask?.update({level:.56,color:F.color,accentColor:F.accent,agitation:.18,bubbleRate:.25,steamRate:0},G?1:0),G&&this.vialAnimated&&this.launchPrismSparkles(n,i),G&&this.callbacks?.onClose?this.autoCloseTimer=window.setTimeout(()=>{this.panelEl.classList.add("is-closing"),this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.callbacks?.onClose?.()},220)},e?560:760):this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.brewBtnEl.classList.remove("is-progressing","is-done"),this.brewBtnEl.textContent="\u5207\u6362",this.targetPreviewEl.classList.remove("is-switching"),this.cancelAutoClose()},1200)},C=performance.now();g(0),this.switchGuardTimer=window.setTimeout(()=>y(),l+40);let z=F=>{if(h)return;let P=(F-C)/l;if(P>=1){y();return}g(P),this.switchRaf=requestAnimationFrame(z)};this.switchRaf=requestAnimationFrame(z)}launchPrismSparkles(e,s){let o=this.flask?.getMouthClientPoint();if(!o)return;let t=document.createElement("canvas");t.className="mlab-boom-canvas";let n=Math.min(2,window.devicePixelRatio||1);t.width=Math.round(window.innerWidth*n),t.height=Math.round(window.innerHeight*n),document.body.appendChild(t);let i=t.getContext("2d");if(!i){t.remove();return}let r=[e,s,"#ffffff","#38bdf8","#c084fc"],l=Array.from({length:44},()=>{let b=-Math.PI*.12-Math.random()*Math.PI*.76,m=130+Math.random()*260;return{x:o.x+(Math.random()-.5)*20,y:o.y,vx:Math.cos(b)*m,vy:Math.sin(b)*m-45,size:2.2+Math.random()*3.6,color:r[Math.floor(Math.random()*r.length)],life:1}}),c=performance.now(),d=c,p=b=>{let m=Math.min(.05,(b-d)/1e3);d=b,i.save(),i.scale(n,n),i.clearRect(0,0,window.innerWidth,window.innerHeight);let k=0;for(let x of l)x.vy+=420*m,x.x+=x.vx*m,x.y+=x.vy*m,x.life-=1.2*m,!(x.life<=0)&&(k++,i.globalAlpha=Math.max(0,x.life),i.fillStyle=x.color,i.beginPath(),i.arc(x.x,x.y,x.size*x.life,0,Math.PI*2),i.fill());i.restore(),k>0&&b-c<1100?requestAnimationFrame(p):t.remove()};requestAnimationFrame(p)}updateActivePill(){this.activeSymEl.textContent=this.activeBadgeSymbol,this.activeNameEl.textContent=this.activeModelTitle}showBirthToast(e,s){let o=pt.find(n=>n.id===e.appliedHeat)?.label||e.appliedHeat,t=s||`\u601D\u8003\u7B49\u7EA7\uFF1A${o}`;this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${e.tone}">${e.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${rt(e.name)}</div>
        <div class="mlab-toast-sub">${rt(t)}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},240)},2200)}triggerExplosiveReset(e){let s=this.panelEl.getBoundingClientRect(),o=[],t=s.left+s.width*.5,n=s.top+s.height*.58;for(let x of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let u=x.getBoundingClientRect();if(u.width===0||u.height===0)continue;let w=u.left+u.width/2-t,f=u.top+u.height/2-n,h=Math.max(18,Math.hypot(w,f)),g=360+Math.random()*560;o.push({x:u.left,y:u.top,w:u.width,h:u.height,vx:w/h*g+(Math.random()-.5)*220,vy:f/h*g-240-Math.random()*240,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(x).backgroundColor||"#22242b",text:(x.textContent||"").trim().slice(0,6)})}let i=Array.from({length:64},()=>{let x=Math.random()*Math.PI*2,u=200+Math.random()*680;return{x:t,y:n,vx:Math.cos(x)*u,vy:Math.sin(x)*u-120,life:.7+Math.random()*.65,color:Math.random()>.4?"#fde047":"#fb7185"}}),r=Array.from({length:28},()=>({x:t+(Math.random()-.5)*200,y:n+(Math.random()-.5)*90,vx:(Math.random()-.5)*50,vy:-26-Math.random()*52,r:34+Math.random()*68,alpha:.42+Math.random()*.28,warm:Math.random()>.65})),l=document.createElement("canvas");l.className="mlab-boom-canvas";let c=Math.min(2,window.devicePixelRatio||1);l.width=Math.round(window.innerWidth*c),l.height=Math.round(window.innerHeight*c),document.body.appendChild(l);let d=l.getContext("2d");if(this.panelEl.style.transition="none",this.panelEl.style.opacity="0",!d){this.finishExplosiveReset(e),l.remove();return}let p=performance.now(),b=p,m=1350,k=x=>{let u=x-p,w=Math.min(.05,(x-b)/1e3);if(b=x,d.save(),d.scale(c,c),d.clearRect(0,0,window.innerWidth,window.innerHeight),u<180){let h=(1-u/180)*.45,g=d.createRadialGradient(t,n,8,t,n,240);g.addColorStop(0,`rgba(255, 248, 210, ${h})`),g.addColorStop(.4,`rgba(251, 113, 133, ${h*.7})`),g.addColorStop(1,"rgba(0, 0, 0, 0)"),d.fillStyle=g,d.fillRect(0,0,window.innerWidth,window.innerHeight)}for(let h of r){if(h.x+=h.vx*w,h.y+=h.vy*w,h.r+=34*w,h.alpha=Math.max(0,h.alpha-.36*w),h.alpha<=0)continue;let g=d.createRadialGradient(h.x,h.y,2,h.x,h.y,h.r);g.addColorStop(0,h.warm?`rgba(251, 146, 60, ${h.alpha*.65})`:`rgba(120, 128, 148, ${h.alpha})`),g.addColorStop(1,"rgba(0,0,0,0)"),d.fillStyle=g,d.beginPath(),d.arc(h.x,h.y,h.r,0,Math.PI*2),d.fill()}let f=u>900?Math.max(0,1-(u-900)/450):1;for(let h of o)h.vy+=1180*w,h.x+=h.vx*w,h.y+=h.vy*w,h.rot+=h.vrot*w,h.tilt+=h.vtilt*w,d.save(),d.globalAlpha=f,d.translate(h.x+h.w/2,h.y+h.h/2),d.rotate(h.rot),d.scale(1,Math.max(.25,Math.abs(Math.cos(h.tilt)))),d.fillStyle=h.color,d.fillRect(-h.w/2,-h.h/2,h.w,h.h),d.strokeStyle="rgba(255,255,255,0.22)",d.strokeRect(-h.w/2,-h.h/2,h.w,h.h),h.text&&(d.fillStyle="#fff",d.font="600 9px sans-serif",d.textAlign="center",d.textBaseline="middle",d.fillText(h.text,0,0)),d.restore();for(let h of i)h.vy+=680*w,h.x+=h.vx*w,h.y+=h.vy*w,h.life-=1.25*w,!(h.life<=0)&&(d.globalAlpha=Math.max(0,h.life),d.fillStyle=h.color,d.beginPath(),d.arc(h.x,h.y,2.2,0,Math.PI*2),d.fill());d.restore(),u<m?requestAnimationFrame(k):(l.remove(),this.finishExplosiveReset(e))};requestAnimationFrame(k)}finishExplosiveReset(e){this.slots=[],this.brewing=!1,this.renderSlots(),this.applyHeatUi("low",!1),this.syncFlaskFromSlots(!1),this.panelEl.style.transition="opacity 260ms ease",this.panelEl.style.opacity="1",this.brewBtnEl.textContent="\u5207\u6362",this.brewBtnEl.classList.remove("is-brewing"),this.refreshPreviewAndHeatSupport(),this.showBirthToast({symbol:"H",name:"\u5B9E\u9A8C\u53F0\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#3cc69e",accent:"#7be8c7"},`\u89E6\u53D1\u539F\u56E0\uFF1A${e} \xB7 \u5DF2\u5B89\u5168\u6E05\u7A7A\u914D\u65B9`)}};var Jt={code:"en",name:"English",nativeName:"English",direction:"ltr",builtin:!0,exact:{},patterns:[],pluginUi:{"brand.subtitle":"Layer 1 Official Compliant Engine \xB7 Updated {time}","topbar.theme":"Theme: {theme}","topbar.refresh":"Refresh Quota","topbar.refreshing":"Refreshing...","tab.monitor":"Live Monitor","tab.quota":"Model Lab & Quota","tab.analytics":"Usage & Heatmap","tab.search":"Session Search","tab.hooks":"Compliance & Hooks","tab.settings":"Settings & Toggles","settings.appearance.title":"Optical Appearance & Motion","settings.appearance.theme":"Visual Theme","settings.appearance.theme.desc":"Clean-room optical themes persisted immediately","settings.theme.obsidian":"Obsidian Dark","settings.theme.crystal":"Daylight Crystal","settings.theme.host":"Follow Host","settings.i18n.title":"Global Localization & Multi-Language (i18n)","settings.i18n.enabled":"Enable Global Localization","settings.i18n.enabled.desc":"Reversible live UI translation without modifying client binaries; turn off to restore original text immediately","settings.i18n.hostUi":"Translate Antigravity Host UI","settings.i18n.hostUi.desc":"Safely localize sidebar, menus, toolbars, placeholders & tooltips while never touching code or chat content","settings.i18n.pluginUi":"Sync Plugin Dashboard Language","settings.i18n.pluginUi.desc":"Apply the selected language to Agy Prism Suite tabs, controls and labels","settings.i18n.lang":"Display Language","settings.i18n.lang.desc":"Switch Simplified Chinese, Traditional Chinese, English, or custom packs in PLUGIN_DATA/locales/","settings.i18n.future":"Reserved Future Language Slots & Custom Pack Entry","settings.i18n.exportBtn":"Export Custom Locale Template","settings.layer1.title":"Layer 1 Official Module Toggles","settings.autoTitle.title":"Auto-Title Engine (Model / Effort / Custom Prompt)","settings.fastSuite.title":"agy-fast Acceleration Suite & Upstream Sync (MIT)","settings.layer2.title":"Layer 2 Optional CDP Enhancements (Decoupled)"}};var te={code:"zh-CN",name:"Simplified Chinese",nativeName:"\u7B80\u4F53\u4E2D\u6587",direction:"ltr",builtin:!0,exact:{Overview:"\u6982\u89C8",Projects:"\u9879\u76EE",Project:"\u9879\u76EE",Workspace:"\u5DE5\u4F5C\u533A",Workspaces:"\u5DE5\u4F5C\u533A",Inbox:"\u6536\u4EF6\u7BB1",Automations:"\u81EA\u52A8\u5316",Customizations:"\u81EA\u5B9A\u4E49",Plugins:"\u63D2\u4EF6",Plugin:"\u63D2\u4EF6",Marketplace:"\u63D2\u4EF6\u5E02\u573A",Installed:"\u5DF2\u5B89\u88C5",Browse:"\u6D4F\u89C8",Skills:"\u6280\u80FD",Rules:"\u89C4\u5219",Hooks:"\u94A9\u5B50",Workflows:"\u5DE5\u4F5C\u6D41","MCP Servers":"MCP \u670D\u52A1",Settings:"\u8BBE\u7F6E",Preferences:"\u504F\u597D\u8BBE\u7F6E",Account:"\u8D26\u53F7","Sign in":"\u767B\u5F55","Sign out":"\u9000\u51FA\u767B\u5F55",Help:"\u5E2E\u52A9",Documentation:"\u6587\u6863",Feedback:"\u53CD\u9988",Changelog:"\u66F4\u65B0\u65E5\u5FD7",About:"\u5173\u4E8E","New Conversation":"\u65B0\u5EFA\u5BF9\u8BDD","New conversation":"\u65B0\u5EFA\u5BF9\u8BDD","New Chat":"\u65B0\u5EFA\u5BF9\u8BDD","New Conversation in Project":"\u5728\u9879\u76EE\u4E2D\u65B0\u5EFA\u5BF9\u8BDD","New tab":"\u65B0\u5EFA\u6807\u7B7E\u9875","New Tab":"\u65B0\u5EFA\u6807\u7B7E\u9875","Create New Project":"\u521B\u5EFA\u65B0\u9879\u76EE","Open Project":"\u6253\u5F00\u9879\u76EE","Open Folder":"\u6253\u5F00\u6587\u4EF6\u5939",Recent:"\u6700\u8FD1",Pinned:"\u5DF2\u7F6E\u9876",Starred:"\u5DF2\u661F\u6807",Archived:"\u5DF2\u5F52\u6863","All conversations":"\u5168\u90E8\u5BF9\u8BDD","Search Conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations...":"\u641C\u7D22\u5BF9\u8BDD\u2026","No conversations yet":"\u6682\u65E0\u5BF9\u8BDD","No results found":"\u672A\u627E\u5230\u5339\u914D\u7ED3\u679C","Conversation Log":"\u5BF9\u8BDD\u65E5\u5FD7","Conversation turns":"\u5BF9\u8BDD\u8F6E\u6B21","Load older messages":"\u52A0\u8F7D\u66F4\u65E9\u7684\u6D88\u606F","Scroll to Bottom":"\u6EDA\u52A8\u5230\u5E95\u90E8","Pin conversation":"\u7F6E\u9876\u5BF9\u8BDD","Unpin conversation":"\u53D6\u6D88\u7F6E\u9876","Star conversation":"\u661F\u6807\u5BF9\u8BDD","Unstar conversation":"\u53D6\u6D88\u661F\u6807","Archive conversation":"\u5F52\u6863\u5BF9\u8BDD","Unarchive conversation":"\u53D6\u6D88\u5F52\u6863","Delete conversation":"\u5220\u9664\u5BF9\u8BDD","Rename conversation":"\u91CD\u547D\u540D\u5BF9\u8BDD","Duplicate conversation":"\u590D\u5236\u5BF9\u8BDD","Project options":"\u9879\u76EE\u9009\u9879","Customize Sections":"\u81EA\u5B9A\u4E49\u5206\u533A","Display Options":"\u663E\u793A\u9009\u9879","Show or Hide Plugins":"\u663E\u793A\u6216\u9690\u85CF\u63D2\u4EF6","Toggle Sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle Side Panel":"\u5207\u6362\u53F3\u4FA7\u9762\u677F","Toggle Overview Panel":"\u5207\u6362\u6982\u89C8\u9762\u677F","Go Back":"\u540E\u9000","Go Forward":"\u524D\u8FDB",Files:"\u6587\u4EF6",Changes:"\u53D8\u66F4",Terminal:"\u7EC8\u7AEF",Search:"\u641C\u7D22",Review:"\u5BA1\u67E5",Diff:"\u5DEE\u5F02","View Diff":"\u67E5\u770B\u5DEE\u5F02",History:"\u5386\u53F2\u8BB0\u5F55","Background Tasks":"\u540E\u53F0\u4EFB\u52A1",Subagents:"\u5B50\u4EE3\u7406",Artifacts:"\u4EA7\u7269",Plan:"\u8BA1\u5212",Planning:"\u89C4\u5212\u6A21\u5F0F",Fast:"\u6781\u901F\u6A21\u5F0F",Turbo:"\u52A0\u901F\u6A21\u5F0F",Auto:"\u81EA\u52A8\u6A21\u5F0F",Ask:"\u8BE2\u95EE\u6A21\u5F0F",Agent:"\u667A\u80FD\u4F53",Agents:"\u667A\u80FD\u4F53",Swarm:"\u8702\u7FA4\u534F\u540C",Browser:"\u6D4F\u89C8\u5668",Editor:"\u7F16\u8F91\u5668",Explorer:"\u8D44\u6E90\u7BA1\u7406\u5668",Outline:"\u5927\u7EB2",Timeline:"\u65F6\u95F4\u7EBF",Problems:"\u95EE\u9898",Output:"\u8F93\u51FA",Console:"\u63A7\u5236\u53F0",Debug:"\u8C03\u8BD5","You said":"\u4F60\u63D0\u95EE","Agent said":"\u52A9\u624B\u56DE\u590D","Agent working":"\u52A9\u624B\u5904\u7406\u4E2D",Thinking:"\u601D\u8003\u4E2D","Thinking...":"\u6B63\u5728\u601D\u8003\u2026",Working:"\u5904\u7406\u4E2D","Working...":"\u6B63\u5728\u5904\u7406\u2026",Running:"\u8FD0\u884C\u4E2D","Running...":"\u6B63\u5728\u8FD0\u884C\u2026","In progress":"\u8FDB\u884C\u4E2D","Not started":"\u672A\u5F00\u59CB",Pending:"\u7B49\u5F85\u4E2D",Queued:"\u6392\u961F\u4E2D",Completed:"\u5DF2\u5B8C\u6210",Done:"\u5B8C\u6210",Failed:"\u5931\u8D25",Error:"\u9519\u8BEF",Warning:"\u8B66\u544A",Cancelled:"\u5DF2\u53D6\u6D88",Canceled:"\u5DF2\u53D6\u6D88",Paused:"\u5DF2\u6682\u505C",Waiting:"\u7B49\u5F85\u4E2D",Idle:"\u7A7A\u95F2",Ready:"\u5C31\u7EEA",Connected:"\u5DF2\u8FDE\u63A5",Disconnected:"\u5DF2\u65AD\u5F00","Loading...":"\u52A0\u8F7D\u4E2D\u2026","Saving...":"\u4FDD\u5B58\u4E2D\u2026","Ask anything":"\u8F93\u5165\u4EFB\u4F55\u95EE\u9898","Ask anything...":"\u8F93\u5165\u4EFB\u4F55\u95EE\u9898\u2026","Ask a follow-up...":"\u7EE7\u7EED\u8FFD\u95EE\u2026","Type a message...":"\u8F93\u5165\u6D88\u606F\u2026","Message Antigravity...":"\u7ED9 Antigravity \u53D1\u6D88\u606F\u2026","Add context":"\u6DFB\u52A0\u4E0A\u4E0B\u6587","Attach file":"\u9644\u52A0\u6587\u4EF6","Upload image":"\u4E0A\u4F20\u56FE\u7247","Record voice memo":"\u5F55\u5236\u8BED\u97F3\u5907\u5FD8","Start Voice mode":"\u5F00\u542F\u8BED\u97F3\u6A21\u5F0F",Send:"\u53D1\u9001",Stop:"\u505C\u6B62","Stop execution":"\u505C\u6B62\u6267\u884C",Cancel:"\u53D6\u6D88","Cancel (\u2303C)":"\u53D6\u6D88 (\u2303C)",Confirm:"\u786E\u8BA4",Continue:"\u7EE7\u7EED",Proceed:"\u7EE7\u7EED\u6267\u884C",Submit:"\u63D0\u4EA4",Save:"\u4FDD\u5B58",Apply:"\u5E94\u7528",Reset:"\u91CD\u7F6E",Restore:"\u6062\u590D",Clear:"\u6E05\u7A7A",Close:"\u5173\u95ED",Open:"\u6253\u5F00",Edit:"\u7F16\u8F91",Delete:"\u5220\u9664",Remove:"\u79FB\u9664",Add:"\u6DFB\u52A0",Create:"\u521B\u5EFA",Update:"\u66F4\u65B0",Refresh:"\u5237\u65B0",Reload:"\u91CD\u65B0\u52A0\u8F7D",Retry:"\u91CD\u8BD5",Copy:"\u590D\u5236",Copied:"\u5DF2\u590D\u5236",Paste:"\u7C98\u8D34",Download:"\u4E0B\u8F7D",Export:"\u5BFC\u51FA",Import:"\u5BFC\u5165",Share:"\u5206\u4EAB",Enable:"\u542F\u7528",Disable:"\u505C\u7528",Enabled:"\u5DF2\u542F\u7528",Disabled:"\u5DF2\u505C\u7528",Install:"\u5B89\u88C5",Uninstall:"\u5378\u8F7D",Accept:"\u63A5\u53D7","Accept all":"\u5168\u90E8\u63A5\u53D7","Accept All":"\u5168\u90E8\u63A5\u53D7",Reject:"\u62D2\u7EDD","Reject all":"\u5168\u90E8\u62D2\u7EDD","Reject All":"\u5168\u90E8\u62D2\u7EDD",Allow:"\u5141\u8BB8","Always allow":"\u59CB\u7EC8\u5141\u8BB8",Deny:"\u62D2\u7EDD",Approve:"\u6279\u51C6",Dismiss:"\u5FFD\u7565",Skip:"\u8DF3\u8FC7",Undo:"\u64A4\u9500","Undo to this point":"\u56DE\u9000\u5230\u6B64\u6B65\u9AA4",Redo:"\u91CD\u505A",Expand:"\u5C55\u5F00",Collapse:"\u6536\u8D77","Show more":"\u5C55\u5F00\u66F4\u591A","Show less":"\u6536\u8D77\u5185\u5BB9","See all":"\u67E5\u770B\u5168\u90E8","More actions":"\u66F4\u591A\u64CD\u4F5C","More options":"\u66F4\u591A\u9009\u9879","Good response":"\u8D5E\u4E00\u4E2A","Bad response":"\u8E29\u4E00\u4E0B","Fold code block":"\u6298\u53E0\u4EE3\u7801\u5757","Unfold code block":"\u5C55\u5F00\u4EE3\u7801\u5757","Add inline comment":"\u6DFB\u52A0\u884C\u5185\u8BC4\u8BBA",Ran:"\u5DF2\u8FD0\u884C",Read:"\u5DF2\u8BFB\u53D6",Edited:"\u5DF2\u7F16\u8F91",Created:"\u5DF2\u521B\u5EFA",Deleted:"\u5DF2\u5220\u9664",Searched:"\u5DF2\u641C\u7D22",Model:"\u6A21\u578B",Models:"\u6A21\u578B","Select model":"\u9009\u62E9\u6A21\u578B",Reasoning:"\u63A8\u7406",Effort:"\u601D\u8003\u5F3A\u5EA6",Low:"\u4F4E",Medium:"\u4E2D",High:"\u9AD8","Extra High":"\u6781\u9AD8",Theme:"\u4E3B\u9898",Appearance:"\u5916\u89C2",Light:"\u6D45\u8272",Dark:"\u6DF1\u8272",System:"\u8DDF\u968F\u7CFB\u7EDF",General:"\u901A\u7528",Permissions:"\u6743\u9650",Security:"\u5B89\u5168",Privacy:"\u9690\u79C1",Notifications:"\u901A\u77E5",Shortcuts:"\u5FEB\u6377\u952E","Keyboard Shortcuts":"\u952E\u76D8\u5FEB\u6377\u952E",Language:"\u8BED\u8A00",Advanced:"\u9AD8\u7EA7",Experimental:"\u5B9E\u9A8C\u6027\u529F\u80FD","CLI Project":"CLI \u9879\u76EE",Local:"\u672C\u5730",Remote:"\u8FDC\u7A0B",Default:"\u9ED8\u8BA4",Custom:"\u81EA\u5B9A\u4E49",None:"\u65E0",On:"\u5F00",Off:"\u5173",Yes:"\u662F",No:"\u5426",OK:"\u786E\u5B9A",Analyzed:"\u5DF2\u5206\u6790",Executed:"\u5DF2\u6267\u884C",Sidebar:"\u4FA7\u8FB9\u680F",Breadcrumb:"\u9762\u5305\u5C51\u5BFC\u822A","Response actions":"\u56DE\u590D\u64CD\u4F5C","File Viewer":"\u6587\u4EF6\u67E5\u770B\u5668","File Viewer header":"\u6587\u4EF6\u67E5\u770B\u5668\u9876\u680F","File path breadcrumbs":"\u6587\u4EF6\u8DEF\u5F84\u5BFC\u822A"},patterns:[{pattern:"^See all \\((\\d+)\\)$",replace:"\u67E5\u770B\u5168\u90E8 ($1)"},{pattern:"^(\\d+) files? changed$",replace:"\u5DF2\u4FEE\u6539 $1 \u4E2A\u6587\u4EF6"},{pattern:"^Worked for (.+)$",replace:"\u5DF2\u8017\u65F6 $1"},{pattern:"^Thought for (.+)$",replace:"\u5DF2\u601D\u8003 $1"},{pattern:"^Turn (\\d+) of (\\d+)$",replace:"\u7B2C $1 / $2 \u8F6E"},{pattern:"^Plan, (\\d+) of (\\d+) steps done$",replace:"\u8BA1\u5212\u8FDB\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65"},{pattern:"^(\\d+)/(\\d+) steps\\. Show plan$",replace:"$1/$2 \u6B65 \xB7 \u67E5\u770B\u8BA1\u5212"},{pattern:"^(\\d+)/(\\d+) steps$",replace:"\u8FDB\u5EA6 $1/$2 \u6B65"},{pattern:"^(\\d+) lines? added, (\\d+) lines? removed$",replace:"\u65B0\u589E $1 \u884C\uFF0C\u5220\u9664 $2 \u884C"},{pattern:"^Load older messages, showing (\\d+) of (\\d+)$",replace:"\u52A0\u8F7D\u66F4\u65E9\u6D88\u606F\uFF08\u5F53\u524D\u663E\u793A $1 / $2\uFF09"},{pattern:"^Fold lines (\\d+)-(\\d+)$",replace:"\u6298\u53E0\u7B2C $1-$2 \u884C"},{pattern:"^Unfold lines (\\d+)-(\\d+)$",replace:"\u5C55\u5F00\u7B2C $1-$2 \u884C"},{pattern:"^Close (.+)$",replace:"\u5173\u95ED $1"},{pattern:"^Project: (.+)$",replace:"\u9879\u76EE\uFF1A$1"},{pattern:"^Conversation: (.+)$",replace:"\u5BF9\u8BDD\uFF1A$1"},{pattern:"^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$",replace:"\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1\uFF08\u5E94\u7528\u4E8E /btw \u4E0E\u4E0B\u4E00\u8F6E\u6D88\u606F\uFF09"},{pattern:"^Select model, current: (.+)$",replace:"\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1"},{pattern:"^(\\d+)s ago$",replace:"$1 \u79D2\u524D"},{pattern:"^(\\d+)m ago$",replace:"$1 \u5206\u949F\u524D"},{pattern:"^(\\d+)h ago$",replace:"$1 \u5C0F\u65F6\u524D"},{pattern:"^(\\d+)d ago$",replace:"$1 \u5929\u524D"},{pattern:"^Just now$",flags:"i",replace:"\u521A\u521A"},{pattern:"^(\\d+) results?$",replace:"$1 \u6761\u7ED3\u679C"},{pattern:"^(\\d+) items?$",replace:"$1 \u9879"},{pattern:"^(\\d+) errors?$",replace:"$1 \u4E2A\u9519\u8BEF"},{pattern:"^(\\d+) warnings?$",replace:"$1 \u4E2A\u8B66\u544A"}],pluginUi:{"brand.subtitle":"Layer 1 \u5B98\u65B9\u5408\u89C4\u5F15\u64CE \xB7 \u66F4\u65B0\u4E8E {time}","topbar.theme":"\u4E3B\u9898: {theme}","topbar.refresh":"\u5237\u65B0\u989D\u5EA6","topbar.refreshing":"\u5237\u65B0\u4E2D...","tab.monitor":"\u5B9E\u65F6\u6D6E\u7A97","tab.quota":"Model Lab \u4E0E\u989D\u5EA6","tab.analytics":"\u7528\u91CF\u4E0E\u70ED\u529B\u56FE","tab.search":"\u5168\u6587\u641C\u7D22\u7BA1\u7406","tab.hooks":"\u5408\u89C4\u4E0E Hooks","tab.settings":"\u8BBE\u7F6E\u603B\u5F00\u5173","settings.appearance.title":"\u5149\u5B66\u5916\u89C2\u4E0E\u52A8\u6548\u8BBE\u7F6E","settings.appearance.theme":"\u9762\u677F\u89C6\u89C9\u4E3B\u9898","settings.appearance.theme.desc":"\u51C0\u5BA4\u81EA\u7ED8\u5149\u5B66\u4E3B\u9898\uFF0C\u652F\u6301\u5373\u65F6\u5207\u6362\u5E76\u6301\u4E45\u5316","settings.theme.obsidian":"\u6697\u9ED1\u66DC\u77F3","settings.theme.crystal":"\u65E5\u5149\u6C34\u6676","settings.theme.host":"\u8DDF\u968F\u5BBF\u4E3B","settings.i18n.title":"\u5168\u5C40\u6C49\u5316\u4E0E\u591A\u8BED\u8A00\u8BBE\u7F6E\uFF08i18n\uFF09","settings.i18n.enabled":"\u542F\u7528\u5168\u5C40\u6C49\u5316\u4E0E\u591A\u8BED\u8A00\u5207\u6362","settings.i18n.enabled.desc":"\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5B9E\u65F6\u7FFB\u8BD1\uFF08\u7EDD\u4E0D\u4FEE\u6539\u5BA2\u6237\u7AEF\u7A0B\u5E8F\u6587\u4EF6\uFF09\uFF1B\u5173\u95ED\u540E\u7ACB\u5373\u8FD8\u539F\u539F\u7248\u754C\u9762","settings.i18n.hostUi":"\u6C49\u5316 Antigravity \u5BA2\u6237\u7AEF\u754C\u9762","settings.i18n.hostUi.desc":"\u7CBE\u51C6\u7FFB\u8BD1\u4FA7\u8FB9\u680F\u3001\u83DC\u5355\u3001\u5DE5\u5177\u680F\u3001\u5360\u4F4D\u63D0\u793A\u4E0E\u6C14\u6CE1\uFF0C\u4E25\u683C\u8DF3\u8FC7\u4EE3\u7801\u533A\u4E0E\u804A\u5929\u6B63\u6587","settings.i18n.pluginUi":"\u540C\u6B65\u5207\u6362\u63D2\u4EF6\u770B\u677F\u754C\u9762\u8BED\u8A00","settings.i18n.pluginUi.desc":"\u8BA9 Agy Prism Suite \u770B\u677F\u9875\u7B7E\u4E0E\u8BBE\u7F6E\u9762\u677F\u540C\u6B65\u5207\u6362\u4E3A\u6240\u9009\u8BED\u8A00","settings.i18n.lang":"\u5F53\u524D\u754C\u9762\u8BED\u8A00","settings.i18n.lang.desc":"\u652F\u6301\u7B80\u4F53\u4E2D\u6587\u3001\u7E41\u4F53\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u5E76\u81EA\u52A8\u8BC6\u522B PLUGIN_DATA/locales/*.json \u6269\u5C55\u8BED\u8A00\u5305","settings.i18n.future":"\u9884\u7559\u5176\u4ED6\u8BED\u8A00\u6269\u5C55\u5165\u53E3\u4E0E\u5916\u6302\u8BED\u8A00\u5305","settings.i18n.exportBtn":"\u5BFC\u51FA\u81EA\u5B9A\u4E49\u8BED\u8A00\u5305\u6A21\u677F","settings.layer1.title":"Layer 1 \u5B98\u65B9\u529F\u80FD\u603B\u5F00\u5173","settings.autoTitle.title":"\u4F1A\u8BDD\u81EA\u52A8\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7EA7 / \u81EA\u5B9A\u4E49\u547D\u540D\u89C4\u5219\uFF09","settings.fastSuite.title":"agy-fast \u52A0\u901F\u5F15\u64CE\u7EC6\u7C92\u5EA6\u5F00\u5173\u4E0E\u4E0A\u6E38\u540C\u6B65\uFF08INK-Q/agy-fast \xB7 MIT\uFF09","settings.layer2.title":"Layer 2 \u53EF\u9009 CDP \u7F8E\u5316\u4E0E\u5FEB\u6377\u4EA4\u4E92\uFF08Phase 4 \u89E3\u8026\u5C42\uFF09"}};var ee={code:"zh-TW",name:"Traditional Chinese",nativeName:"\u7E41\u9AD4\u4E2D\u6587",direction:"ltr",builtin:!0,exact:{Overview:"\u7E3D\u89BD",Projects:"\u5C08\u6848",Project:"\u5C08\u6848",Workspace:"\u5DE5\u4F5C\u5340",Workspaces:"\u5DE5\u4F5C\u5340",Inbox:"\u6536\u4EF6\u5323",Automations:"\u81EA\u52D5\u5316",Customizations:"\u81EA\u8A02\u9805\u76EE",Plugins:"\u5916\u639B\u7A0B\u5F0F",Plugin:"\u5916\u639B\u7A0B\u5F0F",Marketplace:"\u5916\u639B\u5E02\u96C6",Installed:"\u5DF2\u5B89\u88DD",Browse:"\u700F\u89BD",Skills:"\u6280\u80FD",Rules:"\u898F\u5247",Hooks:"\u639B\u9264",Workflows:"\u5DE5\u4F5C\u6D41\u7A0B","MCP Servers":"MCP \u670D\u52D9",Settings:"\u8A2D\u5B9A",Preferences:"\u504F\u597D\u8A2D\u5B9A",Account:"\u5E33\u6236","Sign in":"\u767B\u5165","Sign out":"\u767B\u51FA",Help:"\u8AAA\u660E",Documentation:"\u6587\u4EF6",Feedback:"\u610F\u898B\u56DE\u994B",Changelog:"\u66F4\u65B0\u65E5\u8A8C",About:"\u95DC\u65BC","New Conversation":"\u65B0\u589E\u5C0D\u8A71","New conversation":"\u65B0\u589E\u5C0D\u8A71","New Chat":"\u65B0\u589E\u5C0D\u8A71","New Conversation in Project":"\u5728\u5C08\u6848\u4E2D\u65B0\u589E\u5C0D\u8A71","New tab":"\u65B0\u5206\u9801","New Tab":"\u65B0\u5206\u9801","Create New Project":"\u5EFA\u7ACB\u65B0\u5C08\u6848","Open Project":"\u958B\u555F\u5C08\u6848","Open Folder":"\u958B\u555F\u8CC7\u6599\u593E",Recent:"\u6700\u8FD1\u4F7F\u7528",Pinned:"\u5DF2\u91D8\u9078",Starred:"\u5DF2\u52A0\u661F\u865F",Archived:"\u5DF2\u5C01\u5B58","All conversations":"\u6240\u6709\u5C0D\u8A71","Search Conversations":"\u641C\u5C0B\u5C0D\u8A71","Search conversations":"\u641C\u5C0B\u5C0D\u8A71","Search conversations...":"\u641C\u5C0B\u5C0D\u8A71\u2026","No conversations yet":"\u5C1A\u7121\u5C0D\u8A71\u7D00\u9304","No results found":"\u627E\u4E0D\u5230\u7B26\u5408\u7684\u7D50\u679C","Conversation Log":"\u5C0D\u8A71\u8A18\u9304","Conversation turns":"\u5C0D\u8A71\u8F2A\u6B21","Load older messages":"\u8F09\u5165\u8F03\u820A\u8A0A\u606F","Scroll to Bottom":"\u6372\u52D5\u81F3\u5E95\u90E8","Pin conversation":"\u91D8\u9078\u5C0D\u8A71","Unpin conversation":"\u53D6\u6D88\u91D8\u9078","Star conversation":"\u52A0\u4E0A\u661F\u865F","Unstar conversation":"\u53D6\u6D88\u661F\u865F","Archive conversation":"\u5C01\u5B58\u5C0D\u8A71","Unarchive conversation":"\u53D6\u6D88\u5C01\u5B58","Delete conversation":"\u522A\u9664\u5C0D\u8A71","Rename conversation":"\u91CD\u65B0\u547D\u540D\u5C0D\u8A71","Duplicate conversation":"\u8907\u88FD\u5C0D\u8A71","Project options":"\u5C08\u6848\u9078\u9805","Customize Sections":"\u81EA\u8A02\u5206\u5340","Display Options":"\u986F\u793A\u9078\u9805","Show or Hide Plugins":"\u986F\u793A\u6216\u96B1\u85CF\u5916\u639B","Toggle Sidebar":"\u5207\u63DB\u5074\u908A\u6B04","Toggle sidebar":"\u5207\u63DB\u5074\u908A\u6B04","Toggle Side Panel":"\u5207\u63DB\u53F3\u5074\u9762\u677F","Toggle Overview Panel":"\u5207\u63DB\u7E3D\u89BD\u9762\u677F","Go Back":"\u8FD4\u56DE","Go Forward":"\u524D\u9032",Files:"\u6A94\u6848",Changes:"\u8B8A\u66F4",Terminal:"\u7D42\u7AEF\u6A5F",Search:"\u641C\u5C0B",Review:"\u6AA2\u95B1",Diff:"\u5DEE\u7570\u6BD4\u8F03","View Diff":"\u6AA2\u8996\u5DEE\u7570",History:"\u6B77\u53F2\u7D00\u9304","Background Tasks":"\u80CC\u666F\u5DE5\u4F5C",Subagents:"\u5B50\u4EE3\u7406",Artifacts:"\u7522\u51FA\u7269",Plan:"\u8A08\u756B",Planning:"\u898F\u5283\u6A21\u5F0F",Fast:"\u6975\u901F\u6A21\u5F0F",Turbo:"\u52A0\u901F\u6A21\u5F0F",Auto:"\u81EA\u52D5\u6A21\u5F0F",Ask:"\u8A62\u554F\u6A21\u5F0F",Agent:"\u4EE3\u7406",Agents:"\u4EE3\u7406",Swarm:"\u8702\u7FA4\u5354\u4F5C",Browser:"\u700F\u89BD\u5668",Editor:"\u7DE8\u8F2F\u5668",Explorer:"\u6A94\u6848\u7E3D\u7BA1",Outline:"\u5927\u7DB1",Timeline:"\u6642\u9593\u8EF8",Problems:"\u554F\u984C",Output:"\u8F38\u51FA",Console:"\u4E3B\u63A7\u53F0",Debug:"\u5075\u932F","You said":"\u4F60\u7684\u63D0\u554F","Agent said":"\u52A9\u624B\u56DE\u8986","Agent working":"\u52A9\u624B\u8655\u7406\u4E2D",Thinking:"\u601D\u8003\u4E2D","Thinking...":"\u6B63\u5728\u601D\u8003\u2026",Working:"\u8655\u7406\u4E2D","Working...":"\u6B63\u5728\u8655\u7406\u2026",Running:"\u57F7\u884C\u4E2D","Running...":"\u6B63\u5728\u57F7\u884C\u2026","In progress":"\u9032\u884C\u4E2D","Not started":"\u5C1A\u672A\u958B\u59CB",Pending:"\u7B49\u5F85\u4E2D",Queued:"\u6392\u968A\u4E2D",Completed:"\u5DF2\u5B8C\u6210",Done:"\u5B8C\u6210",Failed:"\u5931\u6557",Error:"\u932F\u8AA4",Warning:"\u8B66\u544A",Cancelled:"\u5DF2\u53D6\u6D88",Canceled:"\u5DF2\u53D6\u6D88",Paused:"\u5DF2\u66AB\u505C",Waiting:"\u7B49\u5F85\u4E2D",Idle:"\u9592\u7F6E",Ready:"\u5C31\u7DD2",Connected:"\u5DF2\u9023\u7DDA",Disconnected:"\u5DF2\u4E2D\u65B7\u9023\u7DDA","Loading...":"\u8F09\u5165\u4E2D\u2026","Saving...":"\u5132\u5B58\u4E2D\u2026","Ask anything":"\u8F38\u5165\u4EFB\u4F55\u554F\u984C","Ask anything...":"\u8F38\u5165\u4EFB\u4F55\u554F\u984C\u2026","Ask a follow-up...":"\u7E7C\u7E8C\u8FFD\u554F\u2026","Type a message...":"\u8F38\u5165\u8A0A\u606F\u2026","Message Antigravity...":"\u50B3\u9001\u8A0A\u606F\u7D66 Antigravity\u2026","Add context":"\u52A0\u5165\u4E0A\u4E0B\u6587","Attach file":"\u9644\u52A0\u6A94\u6848","Upload image":"\u4E0A\u50B3\u5716\u7247","Record voice memo":"\u9304\u88FD\u8A9E\u97F3\u5099\u5FD8","Start Voice mode":"\u555F\u52D5\u8A9E\u97F3\u6A21\u5F0F",Send:"\u50B3\u9001",Stop:"\u505C\u6B62","Stop execution":"\u505C\u6B62\u57F7\u884C",Cancel:"\u53D6\u6D88","Cancel (\u2303C)":"\u53D6\u6D88 (\u2303C)",Confirm:"\u78BA\u8A8D",Continue:"\u7E7C\u7E8C",Proceed:"\u7E7C\u7E8C\u57F7\u884C",Submit:"\u9001\u51FA",Save:"\u5132\u5B58",Apply:"\u5957\u7528",Reset:"\u91CD\u8A2D",Restore:"\u9084\u539F",Clear:"\u6E05\u9664",Close:"\u95DC\u9589",Open:"\u958B\u555F",Edit:"\u7DE8\u8F2F",Delete:"\u522A\u9664",Remove:"\u79FB\u9664",Add:"\u65B0\u589E",Create:"\u5EFA\u7ACB",Update:"\u66F4\u65B0",Refresh:"\u91CD\u65B0\u6574\u7406",Reload:"\u91CD\u65B0\u8F09\u5165",Retry:"\u91CD\u8A66",Copy:"\u8907\u88FD",Copied:"\u5DF2\u8907\u88FD",Paste:"\u8CBC\u4E0A",Download:"\u4E0B\u8F09",Export:"\u532F\u51FA",Import:"\u532F\u5165",Share:"\u5206\u4EAB",Enable:"\u555F\u7528",Disable:"\u505C\u7528",Enabled:"\u5DF2\u555F\u7528",Disabled:"\u5DF2\u505C\u7528",Install:"\u5B89\u88DD",Uninstall:"\u89E3\u9664\u5B89\u88DD",Accept:"\u63A5\u53D7","Accept all":"\u5168\u90E8\u63A5\u53D7","Accept All":"\u5168\u90E8\u63A5\u53D7",Reject:"\u62D2\u7D55","Reject all":"\u5168\u90E8\u62D2\u7D55","Reject All":"\u5168\u90E8\u62D2\u7D55",Allow:"\u5141\u8A31","Always allow":"\u4E00\u5F8B\u5141\u8A31",Deny:"\u62D2\u7D55",Approve:"\u6838\u51C6",Dismiss:"\u7565\u904E",Skip:"\u7565\u904E",Undo:"\u5FA9\u539F","Undo to this point":"\u5FA9\u539F\u81F3\u6B64\u6B65\u9A5F",Redo:"\u91CD\u505A",Expand:"\u5C55\u958B",Collapse:"\u647A\u758A","Show more":"\u986F\u793A\u66F4\u591A","Show less":"\u986F\u793A\u8F03\u5C11","See all":"\u6AA2\u8996\u5168\u90E8","More actions":"\u66F4\u591A\u52D5\u4F5C","More options":"\u66F4\u591A\u9078\u9805","Good response":"\u512A\u8CEA\u56DE\u8986","Bad response":"\u4E0D\u4F73\u56DE\u8986","Fold code block":"\u647A\u758A\u7A0B\u5F0F\u78BC\u5340\u584A","Unfold code block":"\u5C55\u958B\u7A0B\u5F0F\u78BC\u5340\u584A","Add inline comment":"\u65B0\u589E\u884C\u5167\u8A3B\u89E3",Ran:"\u5DF2\u57F7\u884C",Read:"\u5DF2\u8B80\u53D6",Edited:"\u5DF2\u7DE8\u8F2F",Created:"\u5DF2\u5EFA\u7ACB",Deleted:"\u5DF2\u522A\u9664",Searched:"\u5DF2\u641C\u5C0B",Model:"\u6A21\u578B",Models:"\u6A21\u578B","Select model":"\u9078\u64C7\u6A21\u578B",Reasoning:"\u63A8\u7406",Effort:"\u601D\u8003\u5F37\u5EA6",Low:"\u4F4E",Medium:"\u4E2D",High:"\u9AD8","Extra High":"\u6975\u9AD8",Theme:"\u4F48\u666F\u4E3B\u984C",Appearance:"\u5916\u89C0",Light:"\u6DFA\u8272",Dark:"\u6DF1\u8272",System:"\u8DDF\u96A8\u7CFB\u7D71",General:"\u4E00\u822C",Permissions:"\u6B0A\u9650",Security:"\u5B89\u5168\u6027",Privacy:"\u96B1\u79C1\u6B0A",Notifications:"\u901A\u77E5",Shortcuts:"\u5FEB\u6377\u9375","Keyboard Shortcuts":"\u9375\u76E4\u5FEB\u6377\u9375",Language:"\u8A9E\u8A00",Advanced:"\u9032\u968E",Experimental:"\u5BE6\u9A57\u6027\u529F\u80FD","CLI Project":"CLI \u5C08\u6848",Local:"\u672C\u6A5F",Remote:"\u9060\u7AEF",Default:"\u9810\u8A2D",Custom:"\u81EA\u8A02",None:"\u7121",On:"\u958B",Off:"\u95DC",Yes:"\u662F",No:"\u5426",OK:"\u78BA\u5B9A",Analyzed:"\u5DF2\u5206\u6790",Executed:"\u5DF2\u57F7\u884C",Sidebar:"\u5074\u908A\u6B04",Breadcrumb:"\u9EB5\u5305\u5C51\u5C0E\u89BD","Response actions":"\u56DE\u8986\u64CD\u4F5C","File Viewer":"\u6A94\u6848\u6AA2\u8996\u5668","File Viewer header":"\u6A94\u6848\u6AA2\u8996\u5668\u9802\u6B04","File path breadcrumbs":"\u6A94\u6848\u8DEF\u5F91\u5C0E\u89BD"},patterns:[{pattern:"^See all \\((\\d+)\\)$",replace:"\u6AA2\u8996\u5168\u90E8 ($1)"},{pattern:"^(\\d+) files? changed$",replace:"\u5DF2\u8B8A\u66F4 $1 \u500B\u6A94\u6848"},{pattern:"^Worked for (.+)$",replace:"\u5DF2\u8017\u6642 $1"},{pattern:"^Thought for (.+)$",replace:"\u5DF2\u601D\u8003 $1"},{pattern:"^Turn (\\d+) of (\\d+)$",replace:"\u7B2C $1 / $2 \u8F2A"},{pattern:"^Plan, (\\d+) of (\\d+) steps done$",replace:"\u8A08\u756B\u9032\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65"},{pattern:"^(\\d+)/(\\d+) steps\\. Show plan$",replace:"$1/$2 \u6B65 \xB7 \u6AA2\u8996\u8A08\u756B"},{pattern:"^(\\d+)/(\\d+) steps$",replace:"\u9032\u5EA6 $1/$2 \u6B65"},{pattern:"^(\\d+) lines? added, (\\d+) lines? removed$",replace:"\u65B0\u589E $1 \u884C\uFF0C\u79FB\u9664 $2 \u884C"},{pattern:"^Load older messages, showing (\\d+) of (\\d+)$",replace:"\u8F09\u5165\u8F03\u820A\u8A0A\u606F\uFF08\u76EE\u524D\u986F\u793A $1 / $2\uFF09"},{pattern:"^Fold lines (\\d+)-(\\d+)$",replace:"\u647A\u758A\u7B2C $1-$2 \u884C"},{pattern:"^Unfold lines (\\d+)-(\\d+)$",replace:"\u5C55\u958B\u7B2C $1-$2 \u884C"},{pattern:"^Close (.+)$",replace:"\u95DC\u9589 $1"},{pattern:"^Project: (.+)$",replace:"\u5C08\u6848\uFF1A$1"},{pattern:"^Conversation: (.+)$",replace:"\u5C0D\u8A71\uFF1A$1"},{pattern:"^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$",replace:"\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1\uFF08\u5957\u7528\u65BC /btw \u8207\u4E0B\u4E00\u8F2A\u8A0A\u606F\uFF09"},{pattern:"^Select model, current: (.+)$",replace:"\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1"},{pattern:"^(\\d+)s ago$",replace:"$1 \u79D2\u524D"},{pattern:"^(\\d+)m ago$",replace:"$1 \u5206\u9418\u524D"},{pattern:"^(\\d+)h ago$",replace:"$1 \u5C0F\u6642\u524D"},{pattern:"^(\\d+)d ago$",replace:"$1 \u5929\u524D"},{pattern:"^Just now$",flags:"i",replace:"\u525B\u525B"},{pattern:"^(\\d+) results?$",replace:"$1 \u7B46\u7D50\u679C"},{pattern:"^(\\d+) items?$",replace:"$1 \u500B\u9805\u76EE"},{pattern:"^(\\d+) errors?$",replace:"$1 \u500B\u932F\u8AA4"},{pattern:"^(\\d+) warnings?$",replace:"$1 \u500B\u8B66\u544A"}],pluginUi:{"brand.subtitle":"Layer 1 \u5B98\u65B9\u5408\u898F\u5F15\u64CE \xB7 \u66F4\u65B0\u65BC {time}","topbar.theme":"\u4E3B\u984C: {theme}","topbar.refresh":"\u91CD\u65B0\u6574\u7406\u984D\u5EA6","topbar.refreshing":"\u66F4\u65B0\u4E2D...","tab.monitor":"\u5373\u6642\u6D6E\u7A97","tab.quota":"Model Lab \u8207\u984D\u5EA6","tab.analytics":"\u7528\u91CF\u8207\u71B1\u529B\u5716","tab.search":"\u5168\u6587\u641C\u5C0B\u7BA1\u7406","tab.hooks":"\u5408\u898F\u8207 Hooks","tab.settings":"\u8A2D\u5B9A\u7E3D\u958B\u95DC","settings.appearance.title":"\u5149\u5B78\u5916\u89C0\u8207\u52D5\u6548\u8A2D\u5B9A","settings.appearance.theme":"\u9762\u677F\u8996\u89BA\u4E3B\u984C","settings.appearance.theme.desc":"\u6DE8\u5BA4\u81EA\u7E6A\u5149\u5B78\u4E3B\u984C\uFF0C\u652F\u63F4\u5373\u6642\u5207\u63DB\u4E26\u6301\u4E45\u5316","settings.theme.obsidian":"\u6697\u9ED1\u66DC\u77F3","settings.theme.crystal":"\u65E5\u5149\u6C34\u6676","settings.theme.host":"\u8DDF\u96A8\u5BBF\u4E3B","settings.i18n.title":"\u5168\u57DF\u6F22\u5316\u8207\u591A\u8A9E\u8A00\u8A2D\u5B9A\uFF08i18n\uFF09","settings.i18n.enabled":"\u555F\u7528\u5168\u57DF\u6F22\u5316\u8207\u591A\u8A9E\u8A00\u5207\u63DB","settings.i18n.enabled.desc":"\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5373\u6642\u7FFB\u8B6F\uFF08\u7D55\u4E0D\u4FEE\u6539\u7528\u6236\u7AEF\u7A0B\u5F0F\u6A94\u6848\uFF09\uFF1B\u95DC\u9589\u5F8C\u7ACB\u5373\u9084\u539F\u539F\u7248\u4ECB\u9762","settings.i18n.hostUi":"\u6F22\u5316 Antigravity \u7528\u6236\u7AEF\u4ECB\u9762","settings.i18n.hostUi.desc":"\u7CBE\u6E96\u7FFB\u8B6F\u5074\u908A\u6B04\u3001\u9078\u55AE\u3001\u5DE5\u5177\u5217\u3001\u9810\u7559\u6587\u5B57\u8207\u6C23\u6CE1\uFF0C\u56B4\u683C\u8DF3\u904E\u7A0B\u5F0F\u78BC\u8207\u5C0D\u8A71\u6B63\u6587","settings.i18n.pluginUi":"\u540C\u6B65\u5207\u63DB\u5916\u639B\u770B\u677F\u4ECB\u9762\u8A9E\u8A00","settings.i18n.pluginUi.desc":"\u8B93 Agy Prism Suite \u770B\u677F\u5206\u9801\u8207\u8A2D\u5B9A\u9762\u677F\u540C\u6B65\u5207\u63DB\u70BA\u6240\u9078\u8A9E\u8A00","settings.i18n.lang":"\u76EE\u524D\u4ECB\u9762\u8A9E\u8A00","settings.i18n.lang.desc":"\u652F\u63F4\u7C21\u9AD4\u4E2D\u6587\u3001\u7E41\u9AD4\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u4E26\u81EA\u52D5\u5075\u6E2C PLUGIN_DATA/locales/*.json \u64F4\u5145\u8A9E\u8A00\u5305","settings.i18n.future":"\u9810\u7559\u5176\u4ED6\u8A9E\u8A00\u64F4\u5145\u5165\u53E3\u8207\u5916\u639B\u8A9E\u8A00\u5305","settings.i18n.exportBtn":"\u532F\u51FA\u81EA\u8A02\u8A9E\u8A00\u5305\u7BC4\u672C","settings.layer1.title":"Layer 1 \u5B98\u65B9\u529F\u80FD\u7E3D\u958B\u95DC","settings.autoTitle.title":"\u5C0D\u8A71\u81EA\u52D5\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7D1A / \u81EA\u8A02\u547D\u540D\u898F\u5247\uFF09","settings.fastSuite.title":"agy-fast \u52A0\u901F\u5F15\u64CE\u7D30\u7C92\u5EA6\u958B\u95DC\u8207\u4E0A\u6E38\u540C\u6B65\uFF08INK-Q/agy-fast \xB7 MIT\uFF09","settings.layer2.title":"Layer 2 \u53EF\u9078 CDP \u7F8E\u5316\u8207\u5FEB\u6377\u4E92\u52D5\uFF08Phase 4 \u89E3\u8026\u5C64\uFF09"}};var je=[te,ee,Jt];var fe=new Map(je.map(a=>[a.code,a])),ge=new WeakMap;function ve(a){!a||typeof a.code!="string"||!a.code.trim()||fe.set(a.code.trim(),{...a,code:a.code.trim()})}function xe(a){let e=(a||"").trim(),s=fe.get(e);if(s)return s;let o=e.toLowerCase();return o.startsWith("zh-tw")||o.startsWith("zh-hk")||o.startsWith("zh-mo")||o.includes("hant")?ee:o.startsWith("zh")?te:Jt}function Ye(a){let e=ge.get(a);if(e)return e;let s=[];for(let o of a.patterns||[])try{s.push({rx:new RegExp(o.pattern,o.flags||""),replace:o.replace})}catch{}return ge.set(a,s),s}function ae(a,e){if(!e||!a)return a;let s=e.exact,o=s&&Object.keys(s).length>0,t=Ye(e);if(!o&&t.length===0)return a;let n=a.trim();if(!n||n.length>140)return a;if(o&&Object.prototype.hasOwnProperty.call(s,n)){let i=s[n];return i&&i!==n?a.replace(n,i):a}for(let{rx:i,replace:r}of t)if(i.test(n)){let l=n.replace(i,r);if(l&&l!==n)return a.replace(n,l)}return a}var ye=["aria-label","title","placeholder","data-placeholder","aria-placeholder"],we="data-agy-prism-model-trigger",Ke=["script","style","noscript","template","svg","canvas","pre","code","kbd","samp","var","textarea",'[contenteditable="true"]','[contenteditable=""]',"[data-lexical-editor]",".monaco-editor",".xterm",".cm-editor",".ProseMirror",".prose",".markdown",".markdown-body",'[data-testid*="markdown"]','[data-testid*="message-content"]','[data-testid*="code-block"]',"[data-agy-prism-inline-monitor]","#agy-prism-l2-popover-host","#agy-prism-l2-mlab-host","#agy-prism-l2-hold-host","#agy-prism-l2-ctxmenu-host"].join(","),se=["script","style","noscript","template","svg","canvas","pre","code",".monaco-editor",".xterm",".cm-editor","[data-agy-prism-inline-monitor]","#agy-prism-l2-popover-host","#agy-prism-l2-mlab-host","#agy-prism-l2-hold-host","#agy-prism-l2-ctxmenu-host"].join(",");function Xe(a){if(!a)return!1;let e=!!(a.exact&&Object.keys(a.exact).length>0),s=Array.isArray(a.patterns)&&a.patterns.length>0;return e||s}var zt=class{activePack=null;observer=null;flushTimer=null;pendingRoots=new Set;mutating=!1;origTexts=new WeakMap;lastAppliedTexts=new WeakMap;touchedTexts=new Set;origAttrs=new WeakMap;lastAppliedAttrs=new WeakMap;touchedElements=new Set;preservedTriggers=new Set;apply(e){if(this.clearFlushTimer(),this.pendingRoots.clear(),!Xe(e)){this.stopObserver(),this.activePack=null,this.restoreAll();return}this.activePack=e,this.withMutationGuard(()=>{this.retranslateTrackedNodes(),document.body&&this.scanSubtree(document.body),this.pruneDisconnected()}),this.ensureObserver()}destroy(){this.apply(null)}getStats(){return this.pruneDisconnected(),{activeLocale:this.activePack?.code??null,translatedTextCount:this.touchedTexts.size,translatedElementCount:this.touchedElements.size}}withMutationGuard(e){this.mutating=!0;try{e()}finally{this.mutating=!1}}clearFlushTimer(){this.flushTimer!==null&&(window.clearTimeout(this.flushTimer),this.flushTimer=null)}stopObserver(){this.observer&&(this.observer.disconnect(),this.observer=null)}ensureObserver(){this.observer||!document.body||(this.observer=new MutationObserver(e=>{if(!(this.mutating||!this.activePack)){for(let s of e)if(s.type==="childList")for(let o of s.addedNodes)(o.nodeType===Node.ELEMENT_NODE||o.nodeType===Node.TEXT_NODE)&&this.pendingRoots.add(o);else(s.type==="characterData"||s.type==="attributes")&&s.target&&this.pendingRoots.add(s.target);this.pendingRoots.size>0&&this.scheduleFlush()}}),this.observer.observe(document.body,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:[...ye]}))}scheduleFlush(){this.flushTimer===null&&(this.flushTimer=window.setTimeout(()=>{if(this.flushTimer=null,!this.activePack||this.pendingRoots.size===0){this.pendingRoots.clear();return}let e=[...this.pendingRoots];this.pendingRoots.clear(),this.withMutationGuard(()=>{for(let s of e)s.isConnected&&(s.nodeType===Node.TEXT_NODE?this.processTextNode(s):s.nodeType===Node.ELEMENT_NODE&&this.scanSubtree(s));this.pruneDisconnected()})},80))}retranslateTrackedNodes(){for(let e of[...this.touchedTexts]){if(!e.isConnected){this.touchedTexts.delete(e);continue}this.processTextNode(e)}for(let e of[...this.touchedElements]){if(!e.isConnected){this.touchedElements.delete(e);continue}this.processElementAttributes(e)}}scanSubtree(e){if(e.closest(se))return;this.processElementAttributes(e);let s=document.createTreeWalker(e,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:t=>t.nodeType===Node.ELEMENT_NODE&&t.matches(se)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}),o=s.nextNode();for(;o;)o.nodeType===Node.TEXT_NODE?this.processTextNode(o):o.nodeType===Node.ELEMENT_NODE&&this.processElementAttributes(o),o=s.nextNode()}processTextNode(e){let s=this.activePack;if(!s)return;let o=e.parentElement;if(!o||o.closest(Ke))return;let t=e.nodeValue??"",n=t.trim();if(!n||n.length>140)return;let i=this.lastAppliedTexts.get(e),r;this.origTexts.has(e)&&i===t?r=this.origTexts.get(e):(r=t,this.origTexts.set(e,r));let l=ae(r,s);l!==t&&(e.nodeValue=l),l!==r?(this.lastAppliedTexts.set(e,l),this.touchedTexts.add(e)):(this.lastAppliedTexts.delete(e),this.touchedTexts.delete(e))}processElementAttributes(e){let s=this.activePack;if(!s||e.closest(se))return;let o=!1,t=this.origAttrs.get(e),n=this.lastAppliedAttrs.get(e);for(let i of ye){if(!e.hasAttribute(i))continue;let r=e.getAttribute(i)??"",l=r.trim();if(!l||l.length>140)continue;let c=n?.get(i),d;t?.has(i)&&c===r?d=t.get(i):(d=r,t||(t=new Map,this.origAttrs.set(e,t)),t.set(i,d));let p=ae(d,s);p!==r&&(i==="aria-label"&&d.startsWith("Select model")&&!e.hasAttribute("data-testid")&&(e.setAttribute(we,"1"),this.preservedTriggers.add(e)),e.setAttribute(i,p)),p!==d?(n||(n=new Map,this.lastAppliedAttrs.set(e,n)),n.set(i,p),o=!0):n&&n.delete(i)}o||n&&n.size>0?this.touchedElements.add(e):this.touchedElements.delete(e)}restoreAll(){this.withMutationGuard(()=>{for(let e of this.touchedTexts){if(!e.isConnected)continue;let s=this.origTexts.get(e),o=this.lastAppliedTexts.get(e);s!==void 0&&o!==void 0&&e.nodeValue===o&&(e.nodeValue=s),this.lastAppliedTexts.delete(e)}this.touchedTexts.clear();for(let e of this.touchedElements){if(!e.isConnected)continue;let s=this.origAttrs.get(e),o=this.lastAppliedAttrs.get(e);if(s&&o){for(let[t,n]of o.entries()){let i=s.get(t);i!==void 0&&e.getAttribute(t)===n&&e.setAttribute(t,i)}o.clear()}}this.touchedElements.clear();for(let e of this.preservedTriggers)e.isConnected&&e.removeAttribute(we);this.preservedTriggers.clear()})}pruneDisconnected(){for(let e of this.touchedTexts)e.isConnected||this.touchedTexts.delete(e);for(let e of this.touchedElements)e.isConnected||this.touchedElements.delete(e);for(let e of this.preservedTriggers)e.isConnected||this.preservedTriggers.delete(e)}};var ct=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function W(a){return String(a).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function A(a){let e=Math.abs(a),s=a<0?"-":"";return e>=1e9?`${s}${(e/1e9).toFixed(2)}B`:e>=1e6?`${s}${(e/1e6).toFixed(2)}M`:e>=1e3?`${s}${(e/1e3).toFixed(1)}K`:`${s}${Math.round(e)}`}function it(a,e=!1){return!Number.isFinite(a)||a<=0?"$0.000":e?a<.001?`$${a.toFixed(4)}`:`$${a.toFixed(3)}`:a<.01?`$${a.toFixed(4)}`:`$${a.toFixed(2)}`}function oe(a){if(!a||a<=0)return"\u2014";if(a<1e3)return`${Math.round(a)}ms`;let e=a/1e3;return e<10?`\u2248${e.toFixed(1)} \u79D2`:`\u2248${Math.round(e)} \u79D2`}function bt(a){return!a||a<=0?"\u2014":a<1e3?`${Math.round(a)}ms`:`${(a/1e3).toFixed(1)}s`}function It(a){if(!a||a<=0)return"\u2014";let e=new Date(a),s=new Date,o=String(e.getHours()).padStart(2,"0"),t=String(e.getMinutes()).padStart(2,"0"),n=String(e.getSeconds()).padStart(2,"0");if(e.getFullYear()===s.getFullYear()&&e.getMonth()===s.getMonth()&&e.getDate()===s.getDate())return`${o}:${t}:${n}`;let r=String(e.getMonth()+1).padStart(2,"0"),l=String(e.getDate()).padStart(2,"0");return`${r}-${l} ${o}:${t}`}function Qe(a){if(!a)return"";let e=Math.max(0,Date.now()-a);return e<15e3?"\u521A\u521A":e<6e4?`${Math.floor(e/1e3)}\u79D2\u524D`:e<36e5?`${Math.floor(e/6e4)}\u5206\u524D`:`${Math.floor(e/36e5)}\u65F6\u524D`}function ne(a){return!a||a==="Unknown"?"\u2014":a.replace(/^models\//i,"").trim()}function Ze(a){if(a<6e4)return`${Math.max(1,Math.round(a/1e3))}\u79D2`;let e=Math.round(a/6e4);if(e<60)return`${e}\u5206\u949F`;let s=Math.floor(e/60),o=e%60;if(s<24)return o>0?`${s}\u5C0F\u65F6${o}\u5206`:`${s}\u5C0F\u65F6`;let t=Math.floor(s/24),n=s%24;return n>0?`${t}\u5929${n}\u5C0F\u65F6`:`${t}\u5929`}function Je(a,e){let s=new Date(a),o=new Date(e),t=i=>String(i).padStart(2,"0");return s.getFullYear()===o.getFullYear()&&s.getMonth()===o.getMonth()&&s.getDate()===o.getDate()?`${t(s.getHours())}:${t(s.getMinutes())} ~ ${t(o.getHours())}:${t(o.getMinutes())}`:`${s.getMonth()+1}/${s.getDate()} ${t(s.getHours())}:${t(s.getMinutes())} ~ ${o.getMonth()+1}/${o.getDate()} ${t(o.getHours())}:${t(o.getMinutes())}`}function ta(a,e,s){let o=a?.recentTurns??[];if(o.length===0)return'<div class="cv-empty">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u8F6E\u6B21\u8BB0\u5F55\u540E\u81EA\u52A8\u7ED8\u5236\u8109\u51B2\u8D8B\u52BF</div>';let t=510,n=44,i=4,r=4,l=Math.max(7,Math.min(18,Math.floor((t-i*2-r*(o.length-1))/o.length))),c=o.length*l+(o.length-1)*r,d=Math.max(i,t-i-c),p=o.map(u=>e==="total"?u.usedTokens:Math.abs(u.deltaTokens)),b=Math.max(1,...p),m=o.map((u,w)=>{let f=e==="total"?u.usedTokens:Math.abs(u.deltaTokens),h=Math.max(3.5,Math.round(f/b*(n-10))),g=d+w*(l+r),y=n-3-h,C=e==="delta"&&u.deltaTokens<0,z=w===o.length-1,F=C?"#10b981":z?"#38bdf8":s?"rgba(56, 189, 248, 0.45)":"rgba(14, 165, 233, 0.42)",P=`\u7B2C ${u.idx} \u8F6E \xB7 \u4E0A\u4E0B\u6587 ${A(u.usedTokens)} \xB7 \u53D8\u5316 ${u.deltaTokens>=0?"+":""}${A(u.deltaTokens)}${u.tps?` \xB7 ${u.tps} tok/s`:""}`;return`<rect x="${g.toFixed(1)}" y="${y.toFixed(1)}" width="${l}" height="${h}" rx="2" fill="${F}"><title>${W(P)}</title></rect>`}).join(""),k=o[o.length-1],x=`${k.deltaTokens>=0?"+":""}${A(k.deltaTokens)}`;return`
    <svg class="cv-svg-chart" style="height:44px;" viewBox="0 0 ${t} ${n}" preserveAspectRatio="none">
      <line x1="0" y1="${n-3}" x2="${t}" y2="${n-3}" stroke="${s?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="1" />
      ${m}
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${o.length} \u8F6E\u4E0A\u4E0B\u6587\u8F68\u8FF9</span>
      <span>\u6700\u65B0 #${k.idx}\uFF1A${A(k.usedTokens)}\uFF08\u0394 ${x}\uFF09</span>
    </div>
  `}function ea(a,e,s){let o=(a?.recentTurns??[]).filter($=>$.tps!==null&&$.tps>0);if(o.length===0)return'<div class="cv-empty">\u7B49\u5F85\u6D41\u5F0F\u751F\u6210\u5B8C\u6210\u540E\u663E\u793A\u5404\u8F6E\u541E\u5410\u8D8B\u52BF</div>';let t=510,n=78,i=32,r=12,l=11,c=15,d=t-i-r,p=n-l-c,b=o.map($=>$.tps),m=Math.max(10,...b),k=Math.min(...b),x=Math.round(b.reduce(($,N)=>$+N,0)/b.length),u=Math.max(20,Math.ceil(m*1.14/10)*10),w=s?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",f=s?"#7c8496":"#94a3b8";if(e==="bar"){let N=Math.max(8,Math.min(22,Math.floor((d-4*(o.length-1))/o.length))),D=o.length*N+(o.length-1)*4,H=i+Math.max(0,d-D),tt=o.map((Q,et)=>{let ot=Math.max(4,Math.round(Q.tps/u*p)),ft=H+et*(N+4),$t=l+p-ot,gt=Q.tps>=95?"#22c55e":Q.tps>=50?"#f59e0b":"#f97316",vt=`\u7B2C ${Q.idx} \u8F6E \xB7 ${Q.tps} tok/s \xB7 TTFT ${bt(Q.ttftMs)} \xB7 \u8017\u65F6 ${oe(Q.durationMs)}`;return`<rect x="${ft.toFixed(1)}" y="${$t.toFixed(1)}" width="${N}" height="${ot}" rx="2.5" fill="${gt}" opacity="${et===o.length-1?"1":"0.72"}"><title>${W(vt)}</title></rect>`}).join(""),at=l+p-x/u*p;return`
      <svg class="cv-svg-chart" style="height:${n}px;" viewBox="0 0 ${t} ${n}">
        <line x1="${i}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${w}" stroke-width="1" />
        <line x1="${i}" y1="${l+p}" x2="${t-r}" y2="${l+p}" stroke="${w}" stroke-width="1" />
        <line x1="${i}" y1="${at.toFixed(1)}" x2="${t-r}" y2="${at.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 3" />
        <text x="${i-5}" y="${l+3}" text-anchor="end" fill="${f}" font-size="8.5">${u}</text>
        <text x="${i-5}" y="${at+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${x}</text>
        <text x="${i-5}" y="${l+p+2}" text-anchor="end" fill="${f}" font-size="8.5">0</text>
        ${tt}
      </svg>
      <div class="cv-chart-foot">
        <span>\u8FD1 ${o.length} \u8F6E\u6709\u6548\u6D41\u5F0F\u8F93\u51FA \xB7 \u5747\u503C ${x} tok/s</span>
        <span>\u8C37\u503C ${k} / \u5CF0\u503C ${m} tok/s</span>
      </div>
    `}let h=o.map(($,N)=>{let D=o.length===1?i+d*.5:i+N/(o.length-1)*d,H=l+p-$.tps/u*p;return{x:D,y:H,p:$}}),g=`M ${h[0].x.toFixed(1)} ${h[0].y.toFixed(1)}`;for(let $=0;$<h.length-1;$++){let N=h[Math.max(0,$-1)],D=h[$],H=h[$+1],tt=h[Math.min(h.length-1,$+2)],at=D.x+(H.x-N.x)/6,Q=Math.max(l,Math.min(l+p,D.y+(H.y-N.y)/6)),et=H.x-(tt.x-D.x)/6,ot=Math.max(l,Math.min(l+p,H.y-(tt.y-D.y)/6));g+=` C ${at.toFixed(1)} ${Q.toFixed(1)}, ${et.toFixed(1)} ${ot.toFixed(1)}, ${H.x.toFixed(1)} ${H.y.toFixed(1)}`}let y=l+p,C=`${g} L ${h[h.length-1].x.toFixed(1)} ${y.toFixed(1)} L ${h[0].x.toFixed(1)} ${y.toFixed(1)} Z`,z=l+p-x/u*p,F=h.map(({x:$,y:N,p:D},H)=>{let tt=H===h.length-1,at=D.tps>=95?"#22c55e":D.tps>=50?"#f59e0b":"#f97316",Q=`\u7B2C ${D.idx} \u8F6E (${It(D.timestampMs)}) \xB7 ${D.tps} tok/s \xB7 TTFT ${bt(D.ttftMs)} \xB7 \u8F93\u51FA ${A(D.outputTokens)}`;return tt?`<circle cx="${$.toFixed(1)}" cy="${N.toFixed(1)}" r="6" fill="${at}" opacity="0.22" /><circle cx="${$.toFixed(1)}" cy="${N.toFixed(1)}" r="3.2" fill="${at}" stroke="${s?"#12141b":"#ffffff"}" stroke-width="1.5"><title>${W(Q)}</title></circle>`:`<circle cx="${$.toFixed(1)}" cy="${N.toFixed(1)}" r="2.3" fill="${at}" stroke="${s?"#12141b":"#ffffff"}" stroke-width="1"><title>${W(Q)}</title></circle>`}).join(""),P=h[h.length-1],G=Math.min(t-r-4,Math.max(i+26,P.x)),X=Math.max(l+9,P.y-8);return`
    <svg class="cv-svg-chart" style="height:${n}px;" viewBox="0 0 ${t} ${n}">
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
      <line x1="${i}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${w}" stroke-width="1" />
      <line x1="${i}" y1="${l+p*.5}" x2="${t-r}" y2="${l+p*.5}" stroke="${w}" stroke-width="1" />
      <line x1="${i}" y1="${y}" x2="${t-r}" y2="${y}" stroke="${w}" stroke-width="1" />
      <line x1="${i}" y1="${z.toFixed(1)}" x2="${t-r}" y2="${z.toFixed(1)}" stroke="rgba(251,191,36,0.52)" stroke-width="1" stroke-dasharray="3 3" />
      <text x="${i-5}" y="${l+3}" text-anchor="end" fill="${f}" font-size="8.5">${u}</text>
      <text x="${i-5}" y="${z+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${x}</text>
      <text x="${i-5}" y="${y+2}" text-anchor="end" fill="${f}" font-size="8.5">0</text>
      ${o.length>1?`<path d="${C}" fill="url(#cvSpeedAreaGrad)" />`:""}
      ${o.length>1?`<path d="${g}" fill="none" stroke="url(#cvSpeedLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
      ${F}
      <text x="${G.toFixed(1)}" y="${X.toFixed(1)}" text-anchor="end" fill="${s?"#fde68a":"#b45309"}" font-size="8.5" font-weight="700">${P.p.tps} t/s</text>
      <text x="${i}" y="${n-3}" fill="${f}" font-size="8">#${o[0].idx}</text>
      <text x="${t-r}" y="${n-3}" text-anchor="end" fill="${f}" font-size="8">#${o[o.length-1].idx}</text>
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${o.length} \u8F6E\u5E73\u6ED1\u8D8B\u52BF \xB7 \u865A\u7EBF\u5747\u503C ${x} tok/s</span>
      <span>\u8C37\u503C ${k} / \u5CF0\u503C ${m} tok/s</span>
    </div>
  `}function aa(a,e,s){let o=s?["#1d2030","#312e81","#4338ca","#6366f1","#818cf8"]:["#eff2f7","#c7d2fe","#a5b4fc","#7c8cf8","#4f46e5"],t=a.filter(v=>typeof v.timestampMs=="number"&&v.timestampMs>0);if(t.length===0)return{html:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u65E0\u5E26\u65F6\u95F4\u6233\u7684\u8BF7\u6C42\u8BB0\u5F55</div>',rangeLabel:"\u5F53\u524D\u4F1A\u8BDD",spanText:"",unitText:""};let n=t.map(v=>v.timestampMs),i=Math.min(...n),r=Math.max(...n),l=Math.max(1e3,r-i),c=v=>String(v).padStart(2,"0"),d=v=>{let M=new Date(v);return`${c(M.getHours())}:${c(M.getMinutes())}`},p=(v,M)=>{let S=new Date(v),O=new Date(M);return`${c(S.getHours())}:${c(S.getMinutes())}:${c(S.getSeconds())}-${c(O.getMinutes())}:${c(O.getSeconds())}`},b=(v,M)=>{let S=new Date(v),O=new Date(M);return`${S.getMonth()+1}/${S.getDate()} ${c(S.getHours())}:${c(S.getMinutes())}-${c(O.getHours())}:${c(O.getMinutes())}`},m=[{colStepMs:1e4,rows:5,unitText:"2\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+4s"},{row:4,text:"+8s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:3e4,rows:5,unitText:"6\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+12s"},{row:4,text:"+24s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:6e4,rows:4,unitText:"15\u79D2/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":30"},{row:3,text:":45"}],formatColAxis:d,formatSlotRange:p},{colStepMs:2*6e4,rows:4,unitText:"30\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+1\u5206"},{row:3,text:"+90s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:5*6e4,rows:5,unitText:"1\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+2\u5206"},{row:4,text:"+4\u5206"}],formatColAxis:d,formatSlotRange:b},{colStepMs:10*6e4,rows:5,unitText:"2\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+4\u5206"},{row:4,text:"+8\u5206"}],formatColAxis:d,formatSlotRange:b},{colStepMs:15*6e4,rows:5,unitText:"3\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+6\u5206"},{row:4,text:"+12\u5206"}],formatColAxis:d,formatSlotRange:b},{colStepMs:30*6e4,rows:6,unitText:"5\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+10\u5206"},{row:4,text:"+20\u5206"}],formatColAxis:d,formatSlotRange:b},{colStepMs:60*6e4,rows:6,unitText:"10\u5206\u949F/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":20"},{row:4,text:":40"}],formatColAxis:v=>{let M=new Date(v);return`${M.getMonth()+1}/${M.getDate()} ${c(M.getHours())}\u65F6`},formatSlotRange:b},{colStepMs:120*6e4,rows:4,unitText:"30\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+1\u65F6"},{row:3,text:"+90\u5206"}],formatColAxis:v=>{let M=new Date(v);return`${M.getMonth()+1}/${M.getDate()} ${c(M.getHours())}\u65F6`},formatSlotRange:b},{colStepMs:360*6e4,rows:6,unitText:"1\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"+0\u65F6"},{row:2,text:"+2\u65F6"},{row:4,text:"+4\u65F6"}],formatColAxis:v=>{let M=new Date(v);return`${M.getMonth()+1}/${M.getDate()} ${c(M.getHours())}\u65F6`},formatSlotRange:b},{colStepMs:864e5,rows:6,unitText:"4\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"00\u65F6"},{row:2,text:"08\u65F6"},{row:4,text:"16\u65F6"}],formatColAxis:v=>{let M=new Date(v);return`${M.getMonth()+1}/${M.getDate()}`},formatSlotRange:b}],k=38,x=(v,M)=>{if(M===864e5){let S=new Date(v);return S.setHours(0,0,0,0),S.getTime()}return Math.floor(v/M)*M},u=m[m.length-1];for(let v of m){let M=x(i,v.colStepMs);if(Math.floor((r-M)/v.colStepMs)+1<=k){u=v;break}}let{colStepMs:w,rows:f,unitText:h,rowLabels:g,formatColAxis:y,formatSlotRange:C}=u,z=w/f,F=x(i,w),P=Math.floor((r-F)/w)+1;P>k&&(F=F+(P-k)*w,P=k);let G=Array.from({length:P*f},(v,M)=>{let S=Math.floor(M/f),O=M%f,V=F+S*w+O*z;return{startMs:V,endMs:V+z,tokens:0,requests:0,costUsd:0}});for(let v of t){let S=v.timestampMs-F;if(S<0)continue;let O=Math.floor(S/w);if(O<0||O>=P)continue;let V=Math.min(f-1,Math.floor((S-O*w)/z)),U=G[O*f+V];U&&(U.requests+=1,U.tokens+=v.inputTokens+v.cacheReadTokens+v.outputTokens,U.costUsd+=v.costUsd)}let X=v=>e==="requests"?v.requests:e==="cost"?v.costUsd:v.tokens,$=G.filter(v=>v.requests>0),N=$.length>0?Math.max(...$.map(X),1e-4):1,D=28,H=2.4,at=(522-D-2-H*Math.max(0,P-1))/Math.max(1,P),Q=Number(Math.max(9.2,Math.min(18,at)).toFixed(1)),et=Q+H,ot=13,ft=D+P*et+2,$t=ot+f*et+2,gt=s?"#7c8496":"#94a3b8",vt=w>=36e5?6:8,kt=Math.max(2,Math.ceil(P/vt)),xt=[],Mt="",Tt=-99;for(let v=0;v<P;v++){let M=v===P-1;if(v%kt!==0&&!M||M&&v-Tt<Math.max(3,Math.floor(kt*.6)))continue;let S=y(F+v*w);if(S===Mt&&!M)continue;Mt=S,Tt=v;let O=M?D+P*et-H:D+v*et,V=M?"end":"start";xt.push(`<text x="${O.toFixed(1)}" y="10" text-anchor="${V}" fill="${gt}" font-size="8.5">${S}</text>`)}let R=g.map(v=>`<text x="0" y="${(ot+v.row*et+Q-2).toFixed(1)}" fill="${gt}" font-size="8.5">${v.text}</text>`).join(""),B=[];for(let v=0;v<P;v++)for(let M=0;M<f;M++){let S=G[v*f+M],O=X(S),V=0;if(O>0){let K=O/N;V=K>.72?4:K>.44?3:K>.18?2:1}let U=D+v*et,j=ot+M*et,Y=S.requests>0?`${C(S.startMs,S.endMs)} \xB7 ${S.requests} \u6B21\u8BF7\u6C42 \xB7 Token ${A(S.tokens)} \xB7 \u4F30 ${it(S.costUsd,!0)}`:`${C(S.startMs,S.endMs)} \xB7 \u65E0\u8BF7\u6C42`;B.push(`<rect x="${U.toFixed(1)}" y="${j.toFixed(1)}" width="${Q}" height="${Q}" rx="2.5" fill="${o[V]}"><title>${W(Y)}</title></rect>`)}let E=o.map(v=>`<span class="cv-hm-sq" style="background:${v};"></span>`).join(""),T=Je(i,r),_=Ze(l);return{html:`
    <div class="cv-hm-wrap">
      <svg class="cv-hm-svg" style="max-width:${ft.toFixed(0)}px;" viewBox="0 0 ${ft.toFixed(0)} ${$t.toFixed(0)}" preserveAspectRatio="xMinYMid meet">
        ${xt.join("")}
        ${R}
        ${B.join("")}
      </svg>
    </div>
    <div class="cv-hm-legend">
      <span class="cv-lbl">\u6D3B\u8DC3 ${$.length} \u4E2A\u65F6\u6BB5 \xB7 \u6301\u7EED ${_}\uFF08${h}\uFF09</span>
      <span class="cv-hm-scale"><span>\u5C11</span>${E}<span>\u591A</span></span>
    </div>
  `,rangeLabel:T,spanText:_,unitText:h}}function sa(a){let e=a.session,s=e?.contextUsedTokens??0,o=e?.contextMaxTokens??0,t=e?.contextUsagePercent??0,n=Math.max(0,o-s),i=e?.totalInputTokens??0,r=e?.totalCacheReadTokens??0,l=e?.totalOutputTokens??0,c=i+r+l,d=e?.recentTurns??[],p=d.length>0?d[d.length-1]:null,b=e?.categories??[],m=b.reduce(($,N)=>$+N.tokens,0)||s||1,k=o>0&&t>=80,x=d.filter($=>$.deltaTokens>0).map($=>$.deltaTokens),u=x.length>0?x.reduce(($,N)=>$+N,0)/x.length:0,w=o*.8,f=o<=0?"":s>=w?"\u5DF2\u8D85 80% \u8B66\u6212\u7EBF":u>500?`\u8DDD 80% \u7EA6 ~${Math.max(1,Math.floor((w-s)/u))} \u8F6E`:`\u8DDD 80% \u5C1A\u4F59 ${A(w-s)}`,h=i+r,g=h>0?Math.round(r*.9/h*100):0,y=e&&e.estimatedCostUsd>0&&g>0?e.estimatedCostUsd*(g/Math.max(12,100-g)):0,C=!e||o<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:t>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:t>=60?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5145\u88D5"},z=b.length>0&&o>0?b.map(($,N)=>`<span class="cv-seg-bar" style="width:${Math.max(.8,Math.min(100,$.tokens/o*100)).toFixed(2)}%;background:${ct[N%ct.length]}" title="${W($.label)}: ${A($.tokens)} (${$.percent}%)"></span>`).join(""):`<span class="cv-seg-bar" style="width:${Math.min(100,t).toFixed(1)}%;background:${t>=80?"#f43f5e":t>=60?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,F=Math.max(1,i+r+l),P=a.subTrack==="comp"?b.length>0?b.map(($,N)=>`<span class="cv-seg-bar" style="width:${Math.max(1.2,$.tokens/m*100).toFixed(2)}%;background:${ct[N%ct.length]}" title="${W($.label)}: ${A($.tokens)}"></span>`).join(""):'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:i,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:r,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:l,col:"#a78bfa"}].filter($=>$.val>0).map($=>`<span class="cv-seg-bar" style="width:${($.val/F*100).toFixed(2)}%;background:${$.col}" title="${$.lbl}: ${A($.val)}"></span>`).join("")||'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>',G=a.subTrack==="comp"?b.length>0?b.slice(0,4).map(($,N)=>`<span class="cv-legend-item"><span class="cv-dot" style="background:${ct[N%ct.length]}"></span>${W($.label)} ${A($.tokens)}</span>`).join(""):'<span class="cv-legend-item">\u7B49\u5F85\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u7C7B\u660E\u7EC6</span>':`
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u65B0\u589E ${A(i)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>\u7F13\u8BFB ${A(r)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${A(l)}</span>
      `,X=At.map($=>`<button type="button" class="cv-viz-btn${$.id===a.vizStyle?" is-active":""}" data-viz="${$.id}" title="${W($.label)}\uFF1A${W($.desc)}">${$.short}</button>`).join("");return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-model-badge">${W(a.modelLabel)}</span>
        <span class="cv-pill ${C.cls}">${C.txt}</span>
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
              <span class="cv-used-big">${o>0?A(s):"--"}</span>
              <span class="cv-limit-sub"> / ${o>0?A(o):"--"}</span>
            </div>
            ${k?'<button type="button" class="cv-compact-btn" data-act="compact" title="\u4E0A\u4E0B\u6587\u5DF2\u8D85\u8FC7 80%\uFF0C\u5B89\u5168\u53D1\u9001 /compact \u538B\u7F29\uFF08\u82E5\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u4E0D\u4F1A\u8986\u76D6\uFF09">\u26A1 \u538B\u7F29</button>':`<span class="cv-eta-hint">${W(f)}</span>`}
          </div>
          <div class="cv-rem-line">
            <span>${o>0?`\u5DF2\u5360 ${t}% \xB7 \u5269\u4F59 ${A(n)}`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA"}</span>
            ${k?`<span class="cv-eta-warn">${W(f)}</span>`:""}
          </div>
          ${a.compactNotice?`<div class="cv-notice">${W(a.compactNotice)}</div>`:""}

          <div class="cv-track-head">
            <span class="cv-lbl">\u53CC\u8F68\u7ED3\u6784</span>
            <div class="cv-seg">
              <button type="button" class="${a.subTrack==="comp"?"is-active":""}" data-subtrack="comp">\u5DF2\u7528\u6784\u6210</button>
              <button type="button" class="${a.subTrack==="cache"?"is-active":""}" data-subtrack="cache">\u7F13\u5B58\u7ED3\u6784</button>
            </div>
          </div>
          <div class="cv-main-track" title="\u4E3B\u8F68\uFF1A\u5F53\u524D\u5360\u7528\u5360\u6A21\u578B\u7A97\u53E3\u4E0A\u9650\u6BD4\u4F8B\uFF0860% \u504F\u9AD8 / 80% \u8B66\u6212\uFF09">
            <div class="cv-zone-warn"></div>
            <div class="cv-zone-crit"></div>
            ${z}
          </div>
          <div class="cv-sub-track" title="\u526F\u8F68\uFF1A\u5185\u90E8\u6784\u6210\u653E\u5927\u81F3 100%">
            ${P}
          </div>
          <div class="cv-legend">${G}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="\u5207\u6362\u4E0A\u4E0B\u6587\u5360\u6BD4\u6837\u5F0F">${X}</div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u7F13\u5B58\u547D\u4E2D</div>
        <div class="cv-kpi-val is-save">${e?`${e.cacheHitRate}%`:"--"}</div>
        <div class="cv-kpi-sub">\u7F13\u8BFB ${A(r)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u672C\u4F1A\u8BDD\u603B\u8BA1</div>
        <div class="cv-kpi-val">${c>0?A(c):"--"}</div>
        <div class="cv-kpi-sub">\u8F93\u51FA ${A(l)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6D41\u5F0F / \u9996\u5B57</div>
        <div class="cv-kpi-val is-speed">${e?.streamingTps?`${e.streamingTps}`:"--"}</div>
        <div class="cv-kpi-sub">${e?.avgTtftMs?`TTFT ${bt(e.avgTtftMs)}`:"tok/s"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u53C2\u8003\u4F30\u7B97</div>
        <div class="cv-kpi-val">${e?it(e.estimatedCostUsd):"--"}</div>
        <div class="cv-kpi-sub">${y>.005?`\u7F13\u5B58\u7701 ${it(y)}`:"\u672C\u5730\u6D4B\u7B97"}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u5168\u666F\u8109\u51B2\u8D8B\u52BF</span>
        <div class="cv-seg">
          <button type="button" class="${a.trendMode==="total"?"is-active":""}" data-trend="total">\u603B\u91CF</button>
          <button type="button" class="${a.trendMode==="delta"?"is-active":""}" data-trend="delta">\u589E\u91CF \u0394</button>
        </div>
      </div>
      ${ta(e,a.trendMode,a.isDark)}
    </div>

    ${p?`
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>\u6700\u65B0\u7B2C ${p.idx} \u8F6E\u8C03\u7528\u660E\u7EC6</span>
          <span>${It(p.timestampMs)} \xB7 ${W(ne(p.modelName!=="Unknown"?p.modelName:a.modelLabel))}</span>
        </div>
        <div class="cv-latest-grid">
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u4E0A\u4E0B\u6587\u589E\u91CF</div>
            <div class="cv-latest-v ${p.deltaTokens<0?"is-down":"is-up"}">${p.deltaTokens>=0?"+":""}${A(p.deltaTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u65B0\u589E / \u7F13\u8BFB</div>
            <div class="cv-latest-v">${A(p.inputTokens)} / ${A(p.cacheReadTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u672C\u8F6E\u4EA7\u51FA</div>
            <div class="cv-latest-v">${A(p.outputTokens)}${p.thinkingTokens>0?` (\u601D${A(p.thinkingTokens)})`:""}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u901F\u7387 / \u8017\u65F6</div>
            <div class="cv-latest-v">${p.tps?`${p.tps} t/s`:"\u2014"} \xB7 ${bt(p.durationMs??p.streamingMs)}</div>
          </div>
        </div>
      </div>`:""}
  `}function oa(a){let e=a.session,s=e?.recentTurns??[],o=e?.streamingTps??null,t=e?.peakTps??null,n=e?.avgTtftMs??null,i=e?.totalOutputTokens??0,r=e?.totalThinkingTokens??0,l=Math.max(0,i-r),c=Math.max(1,l+r),d=Math.round(l/c*100),p=100-d,b=s.map(u=>u.durationMs??u.streamingMs).filter(u=>!!(u&&u>0)),m=b.length>0?Math.round(b.reduce((u,w)=>u+w,0)/b.length):null,k=o===null?{cls:"",txt:"\u5F85\u751F\u6210"}:o>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:o>=50?{cls:"is-warn",txt:"\u9AD8\u6548\u7A33\u5065"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"},x=[...s].reverse().slice(0,10);return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-model-badge">${W(a.modelLabel)}</span>
        <span class="cv-pill ${k.cls}">\u26A1 ${k.txt}</span>
        ${e?.lastModifiedMs?`<span class="cv-lbl">\u66F4\u65B0\u4E8E ${Qe(e.lastModifiedMs)}</span>`:""}
      </div>
      <div class="cv-top-acts">
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u901F\u5EA6\u6570\u636E">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    <div class="cv-kpi-2" style="margin-bottom:7px;">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u4F1A\u8BDD\u5E73\u5747\u6D41\u5F0F\u901F\u7387</div>
        <div class="cv-kpi-val is-speed">${o!==null?`${o} tok/s`:"-- tok/s"}</div>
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
        <div class="cv-kpi-val">${bt(n)}</div>
        <div class="cv-kpi-sub">TTFT \u54CD\u5E94</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5E73\u5747\u603B\u8017\u65F6</div>
        <div class="cv-kpi-val">${bt(m)}</div>
        <div class="cv-kpi-sub">\u7AEF\u5230\u7AEF\u5355\u8F6E</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6DF1\u5EA6\u601D\u8003</div>
        <div class="cv-kpi-val">${r>0?A(r):"--"}</div>
        <div class="cv-kpi-sub">\u5360\u8F93\u51FA ${i>0?`${p}%`:"--"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6709\u6548\u8F6E\u6B21</div>
        <div class="cv-kpi-val">${s.filter(u=>u.tps).length}/${e?.generationCount??0}</div>
        <div class="cv-kpi-sub">\u6B65\u6570 ${e?.stepCount??0}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u5404\u8F6E\u541E\u5410\u901F\u7387\u8D70\u52BF</span>
        <div class="cv-seg">
          <button type="button" class="${a.speedChart==="line"?"is-active":""}" data-speedchart="line">\u8D8B\u52BF\u56FE</button>
          <button type="button" class="${a.speedChart==="bar"?"is-active":""}" data-speedchart="bar">\u67F1\u72B6\u56FE</button>
        </div>
      </div>
      ${ea(e,a.speedChart,a.isDark)}
      <div class="cv-sub-track" style="height:5px;margin-top:6px;">
        <span class="cv-seg-bar" style="width:${i>0?d:0}%;background:#38bdf8"></span>
        <span class="cv-seg-bar" style="width:${i>0?p:0}%;background:#f59e0b"></span>
      </div>
      <div class="cv-legend">
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u6B63\u6587\u54CD\u5E94 ${A(l)} (${i>0?d:0}%)</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003 ${A(r)} (${i>0?p:0}%)</span>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u9010\u8F6E\u6027\u80FD\u660E\u7EC6</span>
        <span>\u6700\u65B0 ${x.length} \u8F6E</span>
      </div>
      ${x.length>0?`<div class="cv-speed-tbl-wrap">
              <table class="cv-tbl">
                <thead>
                  <tr>
                    <th>\u65F6\u95F4</th>
                    <th>\u8F6E\u6B21</th>
                    <th>\u6A21\u578B</th>
                    <th class="r">\u9996\u5B57</th>
                    <th class="r">\u8017\u65F6</th>
                    <th class="r">\u901F\u7387</th>
                    <th class="r">\u4EA7\u51FA / \u0394</th>
                  </tr>
                </thead>
                <tbody>
                  ${x.map(u=>{let w=u.durationMs??u.streamingMs,f=w?w>=3e4?"slow":w>=1e4?"mid":"fast":"",h=u.tps?u.tps>=95?"fast":u.tps>=50?"mid":"slow":"";return`<tr>
                        <td class="mut">${It(u.timestampMs)}</td>
                        <td>#${u.idx}</td>
                        <td class="cv-mod-cell" title="${W(u.modelName)}">${W(ne(u.modelName))}</td>
                        <td class="r">${bt(u.ttftMs)}</td>
                        <td class="r ${f}">${bt(w)}</td>
                        <td class="r ${h}">${u.tps?`${u.tps} t/s`:"\u2014"}</td>
                        <td class="r">${A(u.outputTokens)} / ${u.deltaTokens>=0?"+":""}${A(u.deltaTokens)}</td>
                      </tr>`}).join("")}
                </tbody>
              </table>
            </div>`:'<div class="cv-empty">\u5C1A\u65E0\u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u8BB0\u5F55\u3002</div>'}
    </div>
  `}function na(a,e){let s=a?.contextUsedTokens??0,o=a?.totalInputTokens??0,t=a?.totalCacheReadTokens??0,n=a?.totalOutputTokens??0,i=a?.totalThinkingTokens??0,r=o+t+n,l=a?.categories??[],c=o+t,d=c>0?Math.round(t*.9/c*100):0,p=a&&a.estimatedCostUsd>0&&d>0?a.estimatedCostUsd*(d/Math.max(12,100-d)):0,b=[{lbl:"\u65B0\u589E\u8F93\u5165",val:o,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:t,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:n,col:"#a78bfa"}],m=Math.max(1,o+t+n),k=30,x=2*Math.PI*k,u=0,w=b.map(f=>{if(f.val<=0)return"";let h=f.val/m,g=h*x,y=-u*x;return u+=h,`<circle cx="38" cy="38" r="${k}" fill="none" stroke="${f.col}" stroke-width="8.5" stroke-dasharray="${g.toFixed(2)} ${(x-g).toFixed(2)}" stroke-dashoffset="${y.toFixed(2)}" transform="rotate(-90 38 38)" />`}).join("");return`
    <div class="cv-session-stack">
      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210</span>
          <span>\u4F30 ${a?it(a.estimatedCostUsd):"$0.00"}</span>
        </div>
        <div class="cv-donut-wide">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${k}" fill="none" stroke="${e?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="8.5" />
            ${w}
            <text x="38" y="36" text-anchor="middle" fill="${e?"#f1f5f9":"#0f172a"}" font-size="11" font-weight="700">${r>0?A(r):"--"}</text>
            <text x="38" y="47" text-anchor="middle" fill="${e?"#989fae":"#64748b"}" font-size="7.5">\u672C\u4F1A\u8BDD</text>
          </svg>
          <div class="cv-donut-metrics">
            ${b.map(f=>`
              <div class="cv-donut-cell">
                <div class="cv-legend-item"><span class="cv-dot" style="background:${f.col}"></span>${f.lbl}</div>
                <div class="cv-donut-cell-v"><strong>${A(f.val)}</strong> <span class="cv-lbl">(${r>0?Math.round(f.val/m*100):0}%)</span></div>
              </div>`).join("")}
            <div class="cv-donut-cell">
              <div class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003</div>
              <div class="cv-donut-cell-v"><strong>${A(i)}</strong></div>
            </div>
          </div>
        </div>
        ${t>0?`<div class="cv-save-strip">
                <span>\u2726 \u63D0\u793A\u8BCD\u7F13\u5B58\u547D\u4E2D\u7387 ${a?.cacheHitRate??0}%</span>
                <span>\u7701\u7EA6 ${d}% \u8F93\u5165\u8D39${p>.005?`\uFF08\u2248 ${it(p)}\uFF09`:""}</span>
              </div>`:""}
      </div>

      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u4E0A\u4E0B\u6587\u89E3\u5256\u53F0 \xB7 \u5206\u7C7B\u6E05\u5355</span>
          <span>${l.length>0?`${l.length} \u7C7B \xB7 ${A(s)}`:"\u6682\u65E0\u660E\u7EC6"}</span>
        </div>
        ${l.length>0?`<div class="cv-cat-list">${l.map((f,h)=>`
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item" style="color:${e?"#e2e8f0":"#1e293b"};">
                      <span class="cv-dot" style="background:${ct[h%ct.length]}"></span>
                      <span>${W(f.label)}</span>
                    </span>
                    <span><strong>${A(f.tokens)}</strong> <span class="cv-lbl">(${f.percent}%)</span></span>
                  </div>
                  <div class="cv-bar-track">
                    <div class="cv-bar-fill" style="width:${Math.min(100,f.percent)}%;background:${ct[h%ct.length]}"></div>
                  </div>
                  ${f.children&&f.children.length>0?`<div class="cv-chips">${f.children.slice(0,6).map(g=>`<span class="cv-chip">${W(g.label)} \xB7 ${A(g.tokens)}</span>`).join("")}</div>`:""}
                </div>`).join("")}</div>`:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
      </div>
    </div>
  `}function ia(a,e){let s=a??(e?Date.parse(e):Number.NaN);if(!Number.isFinite(s)||s<=0)return"\u91CD\u7F6E\u65F6\u95F4\u5F85\u540C\u6B65";let o=Date.now(),t=s-o,n=new Date(s),i=x=>String(x).padStart(2,"0"),r=new Date(o),c=n.getFullYear()===r.getFullYear()&&n.getMonth()===r.getMonth()&&n.getDate()===r.getDate()?`${i(n.getHours())}:${i(n.getMinutes())}`:`${n.getMonth()+1}/${n.getDate()} ${i(n.getHours())}:${i(n.getMinutes())}`;if(t<=6e4)return`\u5373\u5C06\u91CD\u7F6E \xB7 ${c}`;let d=Math.floor(t/6e4),p=Math.floor(d/1440),b=Math.floor(d%1440/60),m=d%60,k="";return p>0?k=b>0?`${p}\u5929${b}\u65F6\u540E`:`${p}\u5929\u540E`:b>0?k=m>0?`${b}\u65F6${m}\u5206\u540E`:`${b}\u5C0F\u65F6\u540E`:k=`${m}\u5206\u540E`,`${k} \xB7 ${c}`}function ra(a,e){let s=[];for(let i of a)for(let r of i.buckets??[])s.push({bucket:r,groupName:i.displayName||""});if(s.length===0)return{bucket5h:null,bucket7d:null};let o=(e||"").toLowerCase(),t=i=>{let r=`${i.groupName} ${i.bucket.bucketId} ${i.bucket.displayName}`.toLowerCase();return!!(o.includes("claude")&&r.includes("claude")||o.includes("gemini")&&r.includes("gemini")||o.includes("gpt")&&r.includes("gpt"))},n=i=>{let r=s.filter(d=>i.test(`${d.bucket.window} ${d.bucket.bucketId} ${d.bucket.displayName}`));if(r.length===0)return null;let l=r.filter(t),c=l.length>0?l:r;return c.sort((d,p)=>d.bucket.remainingPercent-p.bucket.remainingPercent),c[0].bucket};return{bucket5h:n(/5h|5\s*hour|five/i),bucket7d:n(/week|7d|7\s*day/i)}}function la(a,e,s,o){let{bucket5h:t,bucket7d:n}=ra(a,s),i=(r,l,c)=>{if(!c)return`
        <div class="cv-qcard">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
            <span class="cv-qcard-pct mut">--%</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:0%"></div></div>
          <div class="cv-qcard-reset">${e==="no_permission"?"\u65E0\u6743\u9650\u8BFB\u53D6":e==="error"?"\u6682\u672A\u8FDE\u63A5":"\u540C\u6B65\u4E2D\u2026"}</div>
        </div>
      `;let d=Math.max(0,Math.min(100,c.remainingPercent)),p=d<=20?"#f43f5e":d<=45?"#f59e0b":o?"#34d399":"#10b981",b=d<=20?"is-danger":d<=45?"is-warn":"is-ok",m=ia(c.resetAtMs,c.resetTime),k=c.pacePercentPerHour!==null&&c.pacePercentPerHour>0?`\u5F53\u524D\u6D88\u8017\u901F\u7387\u7EA6 ${c.pacePercentPerHour.toFixed(1)}%/h`:`${c.displayName||r} \u5269\u4F59 ${d}%`;return`
      <div class="cv-qcard" title="${W(k)}">
        <div class="cv-qcard-top">
          <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
          <span class="cv-qcard-pct ${b}">${d.toFixed(d%1===0?0:1)}%</span>
        </div>
        <div class="cv-qtrack">
          <div class="cv-qfill" style="width:${d.toFixed(1)}%;background:${p};"></div>
        </div>
        <div class="cv-qcard-reset">\u91CD\u7F6E ${W(m)}</div>
      </div>
    `};return`
    <div class="cv-quota-2">
      ${i("5 \u5C0F\u65F6\u989D\u5EA6","5h",t)}
      ${i("7 \u5929\u989D\u5EA6","7d",n)}
    </div>
  `}function ca(a){let e=a.session,s=e?.allTurns&&e.allTurns.length>0?e.allTurns:e?.recentTurns??[],o=[...s].reverse(),t=e?.generationCount??s.length,n=e?.totalInputTokens??0,i=e?.totalCacheReadTokens??0,r=e?.totalOutputTokens??0,l=e?.totalThinkingTokens??0,c=n+i+r,d=e?.cacheHitRate??0,p=e?.estimatedCostUsd??0,b=0,m=0,k=0,x=0,u=0,w=0;for(let y of s){let C=y.inputTokens+y.cacheReadTokens+y.outputTokens;y.cacheHitRate>=80?(b+=1,m+=C,k+=y.costUsd):(x+=1,u+=C,w+=y.costUsd)}let f=aa(s,a.heatmapMetric,a.isDark),h=a.usageFilter==="high_cache"?o.filter(y=>y.cacheHitRate>=80):a.usageFilter==="low_cache"?o.filter(y=>y.cacheHitRate<80):o,g=h.length>0?h.slice(0,100).map(y=>{let C=y.durationMs??y.streamingMs,z=C?C>=3e4?"slow":C>=1e4?"mid":"fast":"mut",F=y.inputTokens+y.cacheReadTokens,P=`\u7B2C #${y.idx} \u8F6E \xB7 \u65B0\u589E\u8F93\u5165 ${A(y.inputTokens)} + \u7F13\u5B58\u8BFB\u53D6 ${A(y.cacheReadTokens)}`,G=y.thinkingTokens>0?`\u603B\u8F93\u51FA ${A(y.outputTokens)}\uFF08\u542B\u6DF1\u5EA6\u601D\u8003 ${A(y.thinkingTokens)}\uFF09`:`\u603B\u8F93\u51FA ${A(y.outputTokens)}`,X=(y.status??"ok")==="ok";return`<tr>
              <td class="mut" title="\u7B2C #${y.idx} \u8F6E">${It(y.timestampMs)}</td>
              <td class="cv-mod-cell" title="${W(y.modelName)}">${W(ne(y.modelName))}</td>
              <td class="r" title="${W(P)}">${A(F)}</td>
              <td class="r" title="${W(G)}">${A(y.outputTokens)}</td>
              <td class="r">${y.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${it(y.costUsd,!0)}</td>
              <td class="r">${oe(y.ttftMs)}</td>
              <td class="r ${z}">${oe(C)}</td>
              <td class="r">${y.tps?`${y.tps} tok/s`:"\u2014"}</td>
              <td class="r"><span class="cv-st ${X?"is-ok":"is-err"}">\u25CF ${X?"\u6210\u529F":"\u5F02\u5E38"}</span></td>
            </tr>`}).join(""):'<tr><td colspan="10" class="cv-empty">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u8BF7\u6C42\u660E\u7EC6\u8BB0\u5F55</td></tr>';return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-lbl" style="font-weight:600;color:${a.isDark?"#cbd5e1":"#334155"};">\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5</span>
        ${f.rangeLabel?`<span class="cv-pill">${W(f.rangeLabel)}</span>`:""}
        <span class="cv-pill">\u547D\u4E2D ${d}%</span>
        <span class="cv-pill is-ok">\u4F30 ${it(p)}</span>
      </div>
      <div class="cv-top-acts">
        <div class="cv-seg">
          <button type="button" class="${a.heatmapMetric==="tokens"?"is-active":""}" data-hm="tokens">Token</button>
          <button type="button" class="${a.heatmapMetric==="requests"?"is-active":""}" data-hm="requests">\u8BF7\u6C42</button>
          <button type="button" class="${a.heatmapMetric==="cost"?"is-active":""}" data-hm="cost">\u8D39\u7528</button>
        </div>
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u989D\u5EA6\u4E0E\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    ${la(a.quotaGroups,a.quotaState,a.modelLabel,a.isDark)}

    <div class="cv-card" style="padding:6.5px 9px;">
      ${f.html}
    </div>

    <div class="cv-summary-line">
      <span>${t} \u4E2A\u8BF7\u6C42 \xB7 \u65B0\u589E\u8F93\u5165 ${A(n)} \xB7 \u8F93\u51FA ${A(r)}${l>0?`\uFF08\u601D\u8003 ${A(l)}\uFF09`:""} \xB7 \u7F13\u5B58\u8BFB\u53D6 ${A(i)}${e&&e.compactionCount>0?` \xB7 \u538B\u7F29 ${e.compactionCount} \u6B21`:""}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${a.usageFilter==="all"?" is-active":""}" data-ufilter="all">
        <div class="cv-fcard-k">\u5168\u90E8\u8BF7\u6C42</div>
        <div class="cv-fcard-v"><strong>${t}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${A(c)} token \xB7 \u4F30 ${it(p)}</div>
      </button>
      <button type="button" class="cv-fcard${a.usageFilter==="high_cache"?" is-active":""}" data-ufilter="high_cache">
        <div class="cv-fcard-k">\u9AD8\u7F13\u5B58\u547D\u4E2D (\u226580%)</div>
        <div class="cv-fcard-v"><strong>${b}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${A(m)} token \xB7 \u4F30 ${it(k)}</div>
      </button>
      <button type="button" class="cv-fcard${a.usageFilter==="low_cache"?" is-active":""}" data-ufilter="low_cache">
        <div class="cv-fcard-k">\u4F4E\u547D\u4E2D / \u51B7\u542F\u52A8 (&lt;80%)</div>
        <div class="cv-fcard-v"><strong>${x}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${A(u)} token \xB7 \u4F30 ${it(w)}</div>
      </button>
    </div>

    <div class="cv-view-bar">
      <span class="cv-lbl">${a.usageView==="requests"?`\u5F53\u524D\u4F1A\u8BDD ${h.length} \u6761\u8BF7\u6C42\u8BB0\u5F55\uFF08\u60AC\u505C\u8F93\u5165/\u8F93\u51FA\u53EF\u770B\u7F13\u5B58\u4E0E\u601D\u8003\u660E\u7EC6\uFF09`:"\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210\u4E0E\u4E0A\u4E0B\u6587\u5206\u7C7B\u89E3\u5256\u53F0"}</span>
      <div class="cv-seg">
        <button type="button" class="${a.usageView==="requests"?"is-active":""}" data-uview="requests">\u8BF7\u6C42\u660E\u7EC6</button>
        <button type="button" class="${a.usageView==="session"?"is-active":""}" data-uview="session">\u672C\u4F1A\u8BDD\u62C6\u89E3</button>
      </div>
    </div>

    ${a.usageView==="requests"?`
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
          <tbody>${g}</tbody>
        </table>
      </div>`:na(e,a.isDark)}
  `}function $e(a){return a.kind==="context"?sa(a):a.kind==="speed"?oa(a):ca(a)}var da=564,ke=460;function ie(a){return da}function Me(a,e){let s=a?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",o=a?"rgba(255, 255, 255, 0.033)":"#f8fafc",t=a?"rgba(255, 255, 255, 0.032)":"#ffffff",n=a?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)",i=a?"rgba(255, 255, 255, 0.072)":"rgba(148, 163, 184, 0.18)",r=a?"#eceef2":"#0f172a",l=a?"#949cad":"#64748b",c=a?"rgba(255, 255, 255, 0.07)":"rgba(15, 23, 42, 0.045)",d=a?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)",p=a?"#818cf8":"#4f46e5",b=a?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.42) 50%, transparent 92%)";return`
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${ie(e)}px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${s};
      border: 1px solid ${n};
      border-radius: 12px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${a?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${a?"0.72":"0.18"}),
        0 3px 12px rgba(15, 23, 42, ${a?"0.32":"0.05"});
      color: ${r};
      font: 10.5px/1.38 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      overflow: hidden;
    }
    .cv-panel::before {
      content: "";
      position: absolute;
      left: 24px; right: 24px; top: 0; height: 1px;
      background: ${b};
      pointer-events: none;
      z-index: 3;
    }
    .cv-body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      display: block;
      padding: 8px 10px 9px;
    }
    .cv-body::-webkit-scrollbar { width: 4px; height: 4px; }
    .cv-body::-webkit-scrollbar-thumb { background: ${n}; border-radius: 99px; }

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
    .cv-icon-btn:hover { background: ${c}; color: ${r}; border-color: ${i}; }

    .cv-model-badge {
      display: inline-block;
      font-size: 9.5px;
      font-weight: 600;
      line-height: 1.25;
      padding: 1.5px 6.5px;
      border-radius: 5px;
      background: ${a?"rgba(56, 189, 248, 0.14)":"rgba(14, 165, 233, 0.10)"};
      border: 1px solid ${a?"rgba(56, 189, 248, 0.34)":"rgba(14, 165, 233, 0.28)"};
      color: ${a?"#7dd3fc":"#0369a1"};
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
      background: ${o};
      color: ${l};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .cv-pill.is-ok {
      background: rgba(16, 185, 129, 0.13);
      border-color: rgba(16, 185, 129, 0.32);
      color: ${a?"#6ee7b7":"#047857"};
    }
    .cv-pill.is-warn {
      background: rgba(245, 158, 11, 0.13);
      border-color: rgba(245, 158, 11, 0.36);
      color: ${a?"#fcd34d":"#b45309"};
    }
    .cv-pill.is-danger {
      background: rgba(244, 63, 94, 0.14);
      border-color: rgba(244, 63, 94, 0.40);
      color: ${a?"#fda4af":"#be123c"};
    }

    .cv-card {
      display: block;
      background: ${o};
      border: 1px solid ${i};
      border-radius: 8.5px;
      padding: 7px 9px;
      margin-bottom: 6px;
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

    /* \u4E0A\u4E0B\u6587\u53EF\u89C6\u5316\u53CC\u5217\u5E03\u5C40\uFF08\u5339\u914D 108x108 \u7CBE\u81F4\u5149\u5B66\u821E\u53F0\uFF09 */
    .cv-ctx-grid {
      display: grid;
      grid-template-columns: 110px minmax(0, 1fr);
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
      color: ${a?"#5eead4":"#0f766e"};
      font-variant-numeric: tabular-nums;
      margin-bottom: 7px;
    }
    .cv-eta-hint { font-size: 9px; color: ${l}; white-space: nowrap; }
    .cv-eta-warn { font-size: 9px; color: ${a?"#fda4af":"#be123c"}; font-weight: 600; white-space: nowrap; }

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
      color: ${a?"#fecdd3":"#be123c"};
      font: 650 9.5px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      cursor: pointer;
      white-space: nowrap;
      transition: filter 140ms ease, transform 120ms ease;
    }
    .cv-compact-btn:hover { filter: brightness(1.12); transform: translateY(-0.5px); }
    .cv-notice {
      font-size: 9px;
      color: ${a?"#fcd34d":"#b45309"};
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
      background: ${a?"rgba(255,255,255,0.035)":"rgba(15,23,42,0.035)"};
      color: ${l};
      border-radius: 5.5px;
      padding: 3.5px 2px;
      font: 600 9px/1.15 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      cursor: pointer;
      white-space: nowrap;
      text-align: center;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .cv-viz-btn:hover { background: ${c}; color: ${r}; }
    .cv-viz-btn.is-active {
      background: ${a?"rgba(56, 189, 248, 0.18)":"#ffffff"};
      border-color: ${a?"rgba(56, 189, 248, 0.42)":"rgba(99, 102, 241, 0.36)"};
      color: ${a?"#7dd3fc":p};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${a?"0.32":"0.07"});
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
      background: ${a?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)"};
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
      background: ${a?"rgba(255, 255, 255, 0.14)":"#ffffff"};
      color: ${r};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${a?"0.35":"0.08"});
    }

    .cv-main-track {
      position: relative;
      height: 7.5px;
      border-radius: 999px;
      overflow: hidden;
      background: ${d};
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
      background: ${d};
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
    .cv-kpi-val.is-speed { color: ${a?"#fbbf24":"#d97706"}; }
    .cv-kpi-val.is-save { color: ${a?"#34d399":"#059669"}; }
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
    .cv-latest-v.is-up { color: ${a?"#fbbf24":"#d97706"}; }
    .cv-latest-v.is-down { color: ${a?"#34d399":"#059669"}; }

    /* \u7D27\u51D1\u6027\u80FD\u8868 */
    .cv-speed-tbl-wrap {
      max-height: 116px;
      overflow-y: auto;
    }
    .cv-speed-tbl-wrap::-webkit-scrollbar { width: 4px; }
    .cv-speed-tbl-wrap::-webkit-scrollbar-thumb { background: ${n}; border-radius: 99px; }
    .cv-tbl { width: 100%; border-collapse: collapse; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-tbl th {
      text-align: left; font-size: 8.5px; font-weight: 600; color: ${l};
      padding: 0 4px 4.5px; border-bottom: 1px solid ${i};
    }
    .cv-tbl th.r, .cv-tbl td.r { text-align: right; }
    .cv-tbl td {
      padding: 4px 4px;
      border-bottom: 1px solid ${a?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.045)"};
      color: ${r};
      white-space: nowrap;
    }
    .cv-tbl tr:last-child td { border-bottom: none; }
    .cv-tbl .mut, .cv-req-tbl .mut { color: ${l}; }
    .cv-tbl .fast, .cv-req-tbl .fast { color: ${a?"#4ade80":"#16a34a"}; font-weight: 600; }
    .cv-tbl .mid, .cv-req-tbl .mid { color: ${a?"#fbbf24":"#d97706"}; font-weight: 600; }
    .cv-tbl .slow, .cv-req-tbl .slow { color: ${a?"#fb7185":"#e11d48"}; font-weight: 600; }

    /* 5h / 7d \u989D\u5EA6\u4E0E\u91CD\u7F6E\u65F6\u95F4\u53CC\u8054\u5361\uFF08\u9ED8\u8BA4\u7F6E\u4E8E\u7528\u91CF\u5F39\u6846\u9876\u90E8\uFF09 */
    .cv-quota-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
      margin-bottom: 6px;
    }
    .cv-qcard {
      background: ${t};
      border: 1px solid ${i};
      border-radius: 8px;
      padding: 6px 8.5px;
      min-width: 0;
    }
    .cv-qcard-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 4px;
    }
    .cv-qcard-lbl {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 9.5px;
      font-weight: 600;
      color: ${r};
      white-space: nowrap;
    }
    .cv-qbadge {
      font-size: 8px;
      font-weight: 600;
      padding: 0.5px 4px;
      border-radius: 4px;
      background: ${a?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.06)"};
      color: ${l};
    }
    .cv-qcard-pct {
      font-size: 12px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .cv-qcard-pct.is-ok { color: ${a?"#34d399":"#059669"}; }
    .cv-qcard-pct.is-warn { color: ${a?"#fbbf24":"#d97706"}; }
    .cv-qcard-pct.is-danger { color: ${a?"#fb7185":"#e11d48"}; }
    .cv-qcard-pct.mut { color: ${l}; }
    .cv-qtrack {
      height: 4.5px;
      border-radius: 999px;
      background: ${d};
      overflow: hidden;
    }
    .cv-qfill {
      height: 100%;
      border-radius: 999px;
    }
    .cv-qcard-reset {
      margin-top: 3.5px;
      font-size: 8.5px;
      color: ${l};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* \u7528\u91CF\u70ED\u529B\u56FE + 3 \u683C\u7B5B\u9009\u5361 + 10 \u5217\u660E\u7EC6\u8868 */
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
    .cv-fcard:hover { background: ${c}; }
    .cv-fcard.is-active::after {
      content: "";
      position: absolute;
      left: 0; right: 0; bottom: 0;
      height: 2px;
      background: ${p};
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
      max-height: 132px;
      overflow: auto;
      border: 1px solid ${i};
      border-radius: 8.5px;
      background: ${t};
    }
    .cv-req-wrap::-webkit-scrollbar { width: 4px; height: 4px; }
    .cv-req-wrap::-webkit-scrollbar-thumb { background: ${n}; border-radius: 99px; }
    .cv-req-tbl {
      width: 100%;
      border-collapse: collapse;
      font-size: 9px;
      font-variant-numeric: tabular-nums;
    }
    .cv-req-tbl thead th {
      position: sticky;
      top: 0;
      z-index: 2;
      background: ${a?"#181b24":"#f8fafc"};
      color: ${l};
      font-size: 8px;
      font-weight: 600;
      text-align: left;
      padding: 5px 4px;
      border-bottom: 1px solid ${i};
      white-space: nowrap;
    }
    .cv-req-tbl th.r, .cv-req-tbl td.r { text-align: right; }
    .cv-req-tbl tbody td {
      padding: 4.2px 4px;
      border-bottom: 1px solid ${a?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.048)"};
      color: ${r};
      white-space: nowrap;
    }
    .cv-req-tbl tbody tr:last-child td { border-bottom: none; }
    .cv-req-tbl tbody tr:hover td { background: ${c}; }
    .cv-mod-cell { max-width: 96px; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
    .cv-req-tbl td.cost { color: ${a?"#34d399":"#059669"}; font-weight: 600; }
    .cv-st { font-size: 9px; font-weight: 600; }
    .cv-st.is-ok { color: ${a?"#34d399":"#059669"}; }
    .cv-st.is-err { color: ${a?"#fb7185":"#e11d48"}; }

    /* \u672C\u4F1A\u8BDD\u62C6\u89E3\u4E0A\u4E0B\u7ED3\u6784\uFF08\u96F6\u7A7A\u767D\u6D6A\u8D39\uFF09 */
    .cv-session-stack { display: flex; flex-direction: column; gap: 7px; }
    .cv-donut-wide { display: grid; grid-template-columns: 68px minmax(0, 1fr); gap: 10px; align-items: center; }
    .cv-donut-svg { width: 68px; height: 68px; display: block; }
    .cv-donut-metrics {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 5px;
    }
    .cv-donut-cell {
      background: ${t};
      border: 1px solid ${i};
      border-radius: 7px;
      padding: 5px 7px;
      min-width: 0;
    }
    .cv-donut-cell-v {
      margin-top: 2px;
      font-size: 11px;
      color: ${r};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-cat-list {
      max-height: 168px;
      overflow-y: auto;
      padding-right: 2px;
    }
    .cv-cat-list::-webkit-scrollbar { width: 4px; }
    .cv-cat-list::-webkit-scrollbar-thumb { background: ${n}; border-radius: 99px; }
    .cv-save-strip {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-top: 7px; padding: 5px 7px; border-radius: 6.5px;
      background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.24);
      font-size: 9px; color: ${a?"#6ee7b7":"#047857"}; font-variant-numeric: tabular-nums;
    }
    .cv-cat-item { margin-bottom: 6.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-bar-track { height: 4px; border-radius: 99px; background: ${d}; overflow: hidden; margin-top: 2.5px; }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 3.5px; }
    .cv-chip {
      font-size: 8.5px; line-height: 1.25; padding: 1px 5px; border-radius: 4px;
      background: ${a?"rgba(255, 255, 255, 0.06)":"rgba(15, 23, 42, 0.05)"}; color: ${l};
    }

    ${ue(a)}
  `}var Ae="agy-prism-l2-style",mt="data-agy-prism-inline-monitor",Se="data-agy-prism-lp-bound",Re="agy-prism-l2-popover-host",_t="agy-prism-l2-mlab-host",Be="agy-prism-l2-hold-host",Fe="agy-prism-l2-ctxmenu-host",Te="agy-prism-ctx-viz-style",Le="agy-prism-speed-chart-mode",Ce="agy-prism-heatmap-metric",pa=[Ae,Re,_t,Be,Fe,"agy-prism-l2-popover","agy-prism-l2-mlab-popup","agy-prism-l2-ctxmenu"];function re(a,e,s){try{let o=window.localStorage?.getItem(a);if(o&&e.includes(o))return o}catch{}return s}function le(a,e){try{window.localStorage?.setItem(a,e)}catch{}}function ha(){let a=document.body,e=document.documentElement;if(a?.classList.contains("theme-dark"))return!0;if(a?.classList.contains("theme-light"))return!1;if(e.classList.contains("dark")||e.getAttribute("data-theme")==="dark")return!0;if(e.classList.contains("light")||e.getAttribute("data-theme")==="light")return!1;let s=getComputedStyle(e).colorScheme||"";if(s==="dark")return!0;if(s==="light")return!1;let t=(a&&getComputedStyle(a).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return t?.299*Number(t[1])+.587*Number(t[2])+.114*Number(t[3])<135:!0}function ht(a){return a==="obsidian"?!0:a==="crystal"?!1:ha()}function Nt(a){if(!a)return null;let e=Object.keys(a).find(d=>d.startsWith("__reactFiber$")||d.startsWith("__reactInternalInstance$"));if(!e)return null;let s=a[e],o=[],t,n,i,r,l,c=0;for(;s&&c<420;){c++;let d=s.memoizedProps??s.pendingProps,p=s.memoizedState,b=[];d&&typeof d=="object"&&(b.push(d),d.value&&typeof d.value=="object"&&b.push(d.value)),p&&typeof p=="object"&&p.memoizedState&&typeof p.memoizedState=="object"&&b.push(p.memoizedState);for(let m of b)o.length===0&&Array.isArray(m.modelOptions)&&m.modelOptions.length>0&&(o=m.modelOptions,m.selectedModel&&typeof m.selectedModel=="object"&&(t=m.selectedModel)),!n&&typeof m.conversationId=="string"&&m.conversationId.length>8&&(n=m.conversationId),!r&&typeof m.setSelectedModel=="function"&&(r=m.setSelectedModel?.bind(m)),!r&&typeof m.unwrappedSetSelectedModel=="function"&&(r=m.unwrappedSetSelectedModel?.bind(m)),!i&&typeof m.setModelConfigByLabelForConversation=="function"&&(i=m.setModelConfigByLabelForConversation?.bind(m)),!l&&typeof m.setCurrentModelConfigByLabel=="function"&&(l=m.setCurrentModelConfigByLabel?.bind(m));if(o.length>0&&(r||i||l))break;s=s.return??null}return o.length===0&&!i&&!r&&!l?null:{modelOptions:o,selectedModel:t,conversationId:n,setByLabel:i,setSelected:r,setCurrentByLabel:l}}function ua(a){if(a&&a.isConnected)return a;let e=Array.from(document.querySelectorAll('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]')).filter(s=>!s.closest('[data-testid="subagent-tab-conversation"]'));return e.find(s=>{let o=s.getBoundingClientRect();return o.width>0&&o.height>0})||e[0]||null}function ba(a,e){let s=ua(a),o=Nt(s);if(!o||o.modelOptions.length===0)return{ok:!1};let t;if(e.targetModelId){let n=e.targetModelId.toLowerCase();t=o.modelOptions.find(i=>String(i.modelId||"").toLowerCase()===n)}if(!t&&e.targetLabel){let n=e.targetLabel.trim().toLowerCase();t=o.modelOptions.find(i=>String(i.label||"").trim().toLowerCase()===n)}if(!t){let n=pt.find(c=>c.id===e.targetEffort)||pt[1],r=(e.targetLabel||o.selectedModel?.label||(a?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(c=>c.length>=2),l=-1;for(let c of o.modelOptions){let d=String(c.label||"");if(!d)continue;let p=0,b=d.toLowerCase();for(let m of r)b.includes(m)&&(p+=10);(n.matchRegex.test(d)||e.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(d))&&(p+=25),p>l&&(l=p,t=c)}}if(!t?.label)return{ok:!1};try{if(o.setSelected)return o.setSelected(t),{ok:!0,appliedLabel:t.label};if(o.setByLabel)return o.setByLabel(t.label,o.conversationId,!1),{ok:!0,appliedLabel:t.label};if(o.setCurrentByLabel)return o.setCurrentByLabel(t.label),{ok:!0,appliedLabel:t.label}}catch{return{ok:!1}}return{ok:!1}}function ma(a){let e=a?.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]')||document.querySelector('.surface-composer-card, [data-testid="agent-input-box"]'),s=e?.querySelector('[data-lexical-editor="true"][contenteditable="true"], [contenteditable="true"][role="textbox"], [contenteditable="true"]')||document.querySelector('[data-lexical-editor="true"][contenteditable="true"], [data-testid="agent-input-box"] [contenteditable="true"]');if(!s)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u672A\u5B9A\u4F4D\u5230\u8F93\u5165\u6846\uFF0C\u5DF2\u590D\u5236 /compact \u5230\u526A\u8D34\u677F"};let o=(s.textContent||"").replace(/\u200b/g,"").trim();if(o.length>0&&o!=="/compact")return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u672A\u8986\u76D6\uFF0C\u5DF2\u590D\u5236 /compact"};if(s.focus(),o!=="/compact")try{document.execCommand("insertText",!1,"/compact")}catch{s.textContent="/compact",s.dispatchEvent(new InputEvent("input",{bubbles:!0,data:"/compact",inputType:"insertText"}))}let t=0,n=12,i=()=>{t++;let l=Array.from(document.querySelectorAll('[role="option"], [role="menuitem"], [data-testid*="slash"], [data-testid*="command"]')).find(d=>{let p=d.getBoundingClientRect();if(p.width===0||p.height===0)return!1;let b=(d.textContent||"").toLowerCase();return b.includes("/compact")||/^\s*compact\b/.test(b)});l&&l.click();let c=e?.querySelector('button[data-testid="send-button"], button[aria-label*="Send"], button[aria-label*="\u53D1\u9001"], button[aria-label*="\u50B3\u9001"]')||document.querySelector('button[data-testid="send-button"]');if(c&&!c.disabled){window.setTimeout(()=>{c.disabled||c.click()},60);return}t<n?window.setTimeout(i,75):s.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",code:"Enter",bubbles:!0,cancelable:!0}))};return window.setTimeout(i,110),{ok:!0,message:"\u5DF2\u89E6\u53D1 /compact \u538B\u7F29\u6307\u4EE4"}}function Ee(a,e){let s=`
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
  }`;return e?a?`${s}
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
  ::-webkit-scrollbar-thumb:hover { background: rgba(59, 130, 246, 0.46); }`:s}function Pe(a){let e=a?"#d4d7df":"#334155",s=a?"#f1f5f9":"#0f172a";return`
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
    .unit:hover { background: ${a?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)"}; color: ${s}; }
    .unit[aria-expanded="true"] {
      background: ${a?"rgba(255, 255, 255, 0.13)":"rgba(15, 23, 42, 0.09)"};
      border-color: ${a?"rgba(255, 255, 255, 0.14)":"rgba(15, 23, 42, 0.12)"};
      color: ${s};
    }
    .ring-svg { width: 14px; height: 14px; display: block; flex-shrink: 0; overflow: visible; }
    .ring-svg .tr { fill: none; stroke: ${a?"rgba(255, 255, 255, 0.18)":"rgba(15, 23, 42, 0.14)"}; stroke-width: 2; }
    .ring-svg .fg {
      fill: none; stroke-width: 2; stroke-linecap: round;
    }
    .val-strong { font-weight: 600; color: ${s}; }
    .val-soft { font-weight: 500; color: ${e}; }
    .ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ico-purple { color: ${a?"#a78bfa":"#7c3aed"}; }

    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens { display: none; }
  `}function ga(a){return`
    *, *::before, *::after { box-sizing: border-box; }
    .hold-frame {
      position: fixed;
      pointer-events: none;
      border-radius: 9px;
      overflow: hidden;
      box-shadow: 0 0 0 1.5px rgba(139, 92, 246, 0.55), 0 0 16px rgba(56, 189, 248, 0.30);
      transition: transform 180ms ease, opacity 180ms ease;
    }
    .hold-frame.is-burst {
      transform: scale(1.08);
      opacity: 0;
      box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.85), 0 0 28px rgba(168, 85, 247, 0.65);
    }
    .hold-bar-track {
      position: absolute;
      left: 0; right: 0; bottom: 0; height: 3.5px;
      background: ${a?"rgba(255,255,255,0.12)":"rgba(15,23,42,0.10)"};
    }
    .hold-bar-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #38bdf8, #8b5cf6, #ec4899);
      box-shadow: 0 0 8px rgba(139, 92, 246, 0.75);
    }
    .hold-pill {
      position: fixed;
      pointer-events: none;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 9px 4px 6px;
      border-radius: 999px;
      background: ${a?"rgba(17, 19, 27, 0.96)":"rgba(255, 255, 255, 0.98)"};
      border: 1px solid ${a?"rgba(139, 92, 246, 0.48)":"rgba(99, 102, 241, 0.42)"};
      box-shadow: 0 10px 26px rgba(15, 23, 42, ${a?"0.62":"0.16"}), 0 0 14px rgba(139, 92, 246, 0.22);
      color: ${a?"#f1f5f9":"#0f172a"};
      font: 600 10px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      white-space: nowrap;
      transform: translate(-50%, 0);
      transition: transform 180ms ease, opacity 180ms ease;
    }
    .hold-pill.is-burst {
      transform: translate(-50%, -6px) scale(1.06);
      opacity: 0;
    }
    .hold-ring { width: 16px; height: 16px; display: block; flex-shrink: 0; }
    .hold-ring .tr { fill: none; stroke: ${a?"rgba(255,255,255,0.16)":"rgba(15,23,42,0.12)"}; stroke-width: 2.2; }
    .hold-ring .fg { fill: none; stroke-width: 2.2; stroke-linecap: round; }
    .hold-pct { font-variant-numeric: tabular-nums; color: ${a?"#94a3b8":"#64748b"}; min-width: 26px; text-align: right; }
  `}function fa(a){let e=a?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",s=a?"#1a1d26":"#f8fafc",o=a?"#1f222c":"#f1f5f9",t=a?"#2b3040":"#e2e8f0",n=a?"rgba(255, 255, 255, 0.06)":"rgba(148, 163, 184, 0.26)",i=a?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.30)",r=a?"rgba(255, 255, 255, 0.08)":"rgba(148, 163, 184, 0.20)",l=a?"#eceef2":"#0f172a",c=a?"#949cad":"#64748b",d=a?"#666c7a":"#94a3b8",p=a?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)";return`
    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }
    .mlab-popup {
      position: fixed;
      pointer-events: auto;
      width: 548px;
      max-width: calc(100vw - 24px);
      color: ${l};
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    .mlab-panel {
      position: relative;
      background: ${e};
      border: 1px solid ${i};
      border-radius: 13px;
      padding: 9px 11px 10px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${a?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${a?"0.74":"0.20"});
      overflow: hidden;
      transition: border-color 220ms ease, box-shadow 240ms ease, opacity 220ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .mlab-panel.is-switching {
      border-color: var(--sw-color, #6366f1);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${a?"0.14":"0.98"}),
        0 0 0 1px color-mix(in srgb, var(--sw-color, #6366f1) 36%, transparent),
        0 0 28px color-mix(in srgb, var(--sw-color, #6366f1) 28%, transparent),
        0 20px 52px -12px rgba(15, 23, 42, ${a?"0.78":"0.22"});
    }
    .mlab-panel.is-switch-done {
      border-color: #10b981;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${a?"0.16":"0.98"}),
        0 0 0 1.5px rgba(16, 185, 129, 0.42),
        0 0 30px rgba(16, 185, 129, 0.26),
        0 20px 52px -12px rgba(15, 23, 42, ${a?"0.76":"0.22"});
    }
    .mlab-panel.is-closing {
      opacity: 0;
      transform: translateY(6px) scale(0.975);
      pointer-events: none;
    }

    /* \u9876\u90E8\u5168\u5BBD\u5149\u5B66\u68F1\u955C\u6D41\u5149\u8FDB\u5EA6\u6761 */
    .mlab-top-progress {
      position: absolute;
      left: 0; right: 0; top: 0; height: 3.5px;
      background: ${a?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.07)"};
      opacity: 0;
      transition: opacity 180ms ease;
      z-index: 6;
      pointer-events: none;
      overflow: hidden;
    }
    .mlab-top-progress.is-active { opacity: 1; }
    .mlab-top-progress-fill {
      position: relative;
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #38bdf8, var(--sw-color, #8b5cf6), var(--sw-accent, #ec4899));
      box-shadow: 0 0 12px var(--sw-color, #8b5cf6);
      border-radius: 0 99px 99px 0;
    }
    .mlab-top-progress-fill::after {
      content: "";
      position: absolute; right: 0; top: 0; bottom: 0; width: 22px;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.92));
      filter: blur(0.6px);
    }
    .mlab-top-progress.is-done .mlab-top-progress-fill {
      background: linear-gradient(90deg, #10b981, #34d399, #5eead4);
      box-shadow: 0 0 14px rgba(16, 185, 129, 0.8);
    }
    .mlab-panel::before {
      content: "";
      position: absolute; left: 22px; right: 22px; top: 0; height: 1px;
      background: ${a?"linear-gradient(90deg, transparent 8%, rgba(167, 139, 250, 0.45) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.45) 50%, transparent 92%)"}; pointer-events: none; z-index: 3;
    }
    .mlab-panel[data-stability="critical"] {
      border-color: rgba(244, 63, 94, 0.52);
      box-shadow: 0 0 22px rgba(244, 63, 94, 0.22), 0 20px 52px -12px rgba(15, 23, 42, 0.72);
    }
    .mlab-panel.is-overload-shake { animation: apShake 80ms linear infinite; }
    @keyframes apShake { 0%{transform:translate(0,0)} 25%{transform:translate(-2.5px,1.5px)} 50%{transform:translate(2.5px,-1.5px)} 75%{transform:translate(-1.5px,-1px)} 100%{transform:translate(1.5px,1.5px)} }

    /* \u6781\u7B80\u9996\u884C */
    .mlab-top-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-bottom: 7px;
    }
    .mlab-top-left { display: flex; align-items: center; gap: 5px; min-width: 0; }
    .mlab-top-right { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
    .mlab-sparkle { font-size: 11px; color: ${a?"#c4b5fd":"#6366f1"}; }
    .mlab-cur-pill {
      display: inline-flex; align-items: center; gap: 4.5px;
      padding: 2px 7px 2px 3px; border-radius: 7px;
      background: ${s}; border: 1px solid ${r};
      font-size: 10px; font-weight: 600; color: ${l};
      max-width: 210px; overflow: hidden;
    }
    .mlab-cur-sym {
      display: inline-grid; place-items: center;
      width: 17px; height: 17px; border-radius: 4.5px; flex-shrink: 0;
      background: rgba(20, 184, 166, 0.18); border: 1px solid #14b8a6;
      color: ${a?"#5eead4":"#0f766e"}; font-size: 9px; font-weight: 700;
    }
    .mlab-cur-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mlab-stability-pill {
      font-size: 9px; font-weight: 600; padding: 1.5px 6px; border-radius: 999px;
      border: 1px solid ${r}; background: ${s}; color: ${c}; white-space: nowrap;
    }
    .mlab-stability-pill.is-volatile { background: rgba(245,158,11,0.14); border-color: rgba(245,158,11,0.40); color: ${a?"#fcd34d":"#b45309"}; }
    .mlab-stability-pill.is-critical { background: rgba(244,63,94,0.16); border-color: rgba(244,63,94,0.48); color: ${a?"#fda4af":"#be123c"}; }
    .mlab-top-tip { font-size: 9px; color: ${d}; white-space: nowrap; }
    .mlab-close-btn {
      display: inline-grid; place-items: center; width: 20px; height: 20px;
      border: 1px solid transparent; border-radius: 5px; background: transparent;
      color: ${c}; font-size: 12px; cursor: pointer; padding: 0;
    }
    .mlab-close-btn:hover { background: ${t}; color: ${l}; border-color: ${r}; }

    /* \u7D27\u51D1 18 \u5217\u5468\u671F\u8868\uFF08overflow: visible + \u7559\u767D\u9632\u6B62\u56DB\u5468\u8FB9\u7F18\u5143\u7D20 hover \u653E\u5927\u6216\u53D1\u5149\u65F6\u88AB\u88C1\u5207\uFF09 */
    .mlab-table-wrap { overflow: visible; padding: 3px 2px 2px; }
    .mlab-grid { display: grid; grid-template-columns: repeat(18, minmax(0, 1fr)); gap: 2.5px; }
    .mlab-f-grid { margin-top: 5.5px; }
    .mlab-recess {
      grid-column: 3 / 13; grid-row: 1 / 4;
      display: flex; flex-direction: column; justify-content: center;
      padding: 1px 6px 1px 8px; pointer-events: none; overflow: hidden;
    }
    .mlab-recess-brand { font-size: 15px; font-weight: 700; letter-spacing: -0.02em; color: ${l}; }
    .mlab-recess-sub { font-size: 9.5px; color: ${c}; margin-top: 2px; line-height: 1.3; }
    .mlab-bio-card {
      display: flex; align-items: center; gap: 7px; padding: 4.5px 7px;
      border-radius: 8.5px; background: ${s}; border: 1px solid ${i};
    }
    .mlab-bio-badge {
      width: 32px; height: 32px; border-radius: 7px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      flex-shrink: 0; border: 1.5px solid ${i}; background: ${o}; color: ${l};
    }
    .mlab-bio-badge.tone-mint { background: rgba(20,184,166,0.18); border-color: #14b8a6; }
    .mlab-bio-badge.tone-sky { background: rgba(56,189,248,0.18); border-color: #38bdf8; }
    .mlab-bio-badge.tone-violet { background: rgba(168,85,247,0.20); border-color: #a855f7; }
    .mlab-bio-badge.tone-coral { background: rgba(227,110,69,0.20); border-color: #e36e45; }
    .mlab-bio-badge.tone-amber { background: rgba(245,158,11,0.18); border-color: #f59e0b; }
    .mlab-bio-badge.tone-radio { background: rgba(200,201,70,0.20); border-color: #c8c946; }
    .mlab-bio-z { font-size: 7.5px; opacity: 0.72; line-height: 1; }
    .mlab-bio-sym { font-size: 12px; font-weight: 700; line-height: 1.1; }
    .mlab-bio-body { min-width: 0; flex: 1; }
    .mlab-bio-head { display: flex; align-items: baseline; gap: 4px; font-size: 10.5px; color: ${l}; }
    .mlab-bio-en { font-size: 9px; color: ${c}; }
    .mlab-bio-tag { font-size: 8.5px; padding: 0.5px 4.5px; border-radius: 99px; background: ${p}; color: ${c}; }
    .mlab-bio-mass { font-size: 8.5px; color: ${d}; margin-left: auto; font-variant-numeric: tabular-nums; }
    .mlab-bio-intro {
      font-size: 9px; color: ${c}; margin-top: 1.5px; line-height: 1.25;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .mlab-bio-quota { font-size: 9px; font-weight: 600; color: ${a?"#5eead4":"#0f766e"}; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mlab-bio-quota.is-cat { color: ${a?"#fcd34d":"#b45309"}; }

    /* \u4E2D\u592E\u51F9\u69FD\uFF1A\u9192\u76EE\u5207\u6362\u8FDB\u5EA6\u4EEA\u8868\u5361 */
    @keyframes mlabStripeMove {
      from { background-position: 0 0; }
      to { background-position: 28px 0; }
    }
    @keyframes mlabHudPulse {
      0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--sw-color, #8b5cf6) 45%, transparent); }
      50% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--sw-color, #8b5cf6) 0%, transparent); }
    }
    .mlab-switch-hud {
      display: flex; align-items: center; gap: 9px;
      padding: 6.5px 10px; border-radius: 9.5px;
      background: ${a?"rgba(26, 29, 40, 0.94)":"rgba(248, 250, 252, 0.98)"};
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 48%, ${i});
      box-shadow: 0 8px 22px rgba(15, 23, 42, ${a?"0.42":"0.10"}), 0 0 16px color-mix(in srgb, var(--sw-color, #8b5cf6) 18%, transparent);
    }
    .mlab-switch-hud.is-done {
      border-color: rgba(16, 185, 129, 0.65);
      box-shadow: 0 8px 22px rgba(16, 185, 129, 0.18);
    }
    .mlab-hud-badge {
      width: 34px; height: 34px; border-radius: 8px; flex-shrink: 0;
      display: grid; place-items: center; font-size: 13px; font-weight: 800;
      border: 1.5px solid var(--sw-color, #8b5cf6);
      background: color-mix(in srgb, var(--sw-color, #8b5cf6) 18%, ${o});
      color: ${l};
      animation: mlabHudPulse 1.1s ease-in-out infinite;
    }
    .mlab-switch-hud.is-done .mlab-hud-badge {
      border-color: #10b981;
      background: rgba(16, 185, 129, 0.20);
      color: ${a?"#6ee7b7":"#047857"};
      animation: none;
    }
    .mlab-hud-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
    .mlab-hud-top { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
    .mlab-hud-name {
      font-size: 11px; font-weight: 700; color: ${l};
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .mlab-hud-stage {
      font-size: 9.5px; font-weight: 600;
      color: ${a?"#cbd5e1":"#475569"};
      white-space: nowrap; flex-shrink: 0;
    }
    .mlab-switch-hud.is-done .mlab-hud-stage { color: ${a?"#34d399":"#059669"}; }
    .mlab-hud-pct {
      margin-left: auto; font-size: 12px; font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: ${a?"#f8fafc":"#0f172a"};
      min-width: 34px; text-align: right; flex-shrink: 0;
    }
    .mlab-hud-track {
      position: relative; width: 100%; height: 8px; border-radius: 999px;
      background: ${a?"rgba(255, 255, 255, 0.10)":"rgba(15, 23, 42, 0.10)"};
      overflow: hidden;
    }
    .mlab-hud-fill {
      position: relative; height: 100%; width: 0%; border-radius: 999px;
      background-image:
        repeating-linear-gradient(-55deg, rgba(255,255,255,0.24) 0 7px, transparent 7px 14px),
        linear-gradient(90deg, #38bdf8, var(--sw-color, #8b5cf6), var(--sw-accent, #ec4899));
      background-size: 28px 100%, 100% 100%;
      animation: mlabStripeMove 0.65s linear infinite;
      box-shadow: 0 0 12px color-mix(in srgb, var(--sw-color, #8b5cf6) 72%, transparent);
    }
    .mlab-hud-fill::after {
      content: ""; position: absolute; right: 0; top: 0; bottom: 0; width: 14px;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.92));
      border-radius: 999px;
    }
    .mlab-switch-hud.is-done .mlab-hud-fill {
      background-image: linear-gradient(90deg, #10b981, #34d399);
      box-shadow: 0 0 12px rgba(16, 185, 129, 0.65);
      animation: none;
    }
    .mlab-range-marker { display: grid; place-items: center; font-size: 7px; color: ${d}; }

    .mlab-cell {
      position: relative;
      appearance: none; aspect-ratio: 1; border-radius: 4.5px;
      border: 1px solid ${n}; background: ${o}; color: ${l};
      font-size: 9px; font-weight: 550; padding: 0;
      display: grid; place-items: center; cursor: pointer;
      transition: transform 120ms ease, background 120ms ease, border-color 120ms ease, box-shadow 130ms ease;
    }
    .mlab-cell:hover { transform: translateY(-1.5px) scale(1.12); background: ${t}; border-color: ${a?"rgba(255,255,255,0.28)":"rgba(99,102,241,0.45)"}; z-index: 2; }
    .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.90); }
    .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(56,189,248,0.65); box-shadow: 0 0 8px rgba(56,189,248,0.34); }
    .mlab-cell.is-catalyst::after {
      content: ""; position: absolute; right: 2px; top: 2px; width: 3px; height: 3px;
      border-radius: 50%; background: ${a?"#fbbf24":"#d97706"}; opacity: 0.72;
    }
    .mlab-cell.is-featured { font-weight: 700; }
    .mlab-cell.is-featured.tone-mint { background: rgba(20,184,166,0.20); border-color: #14b8a6; color: ${a?"#ccfbf1":"#0f766e"}; box-shadow: 0 0 8px rgba(20,184,166,0.25); }
    .mlab-cell.is-featured.tone-sky { background: rgba(56,189,248,0.20); border-color: #38bdf8; color: ${a?"#e0f2fe":"#0369a1"}; box-shadow: 0 0 8px rgba(56,189,248,0.25); }
    .mlab-cell.is-featured.tone-violet { background: rgba(168,85,247,0.22); border-color: #a855f7; color: ${a?"#f3e8ff":"#6b21a8"}; box-shadow: 0 0 8px rgba(168,85,247,0.26); }
    .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: ${a?"#ffedd5":"#9a3412"}; box-shadow: 0 0 8px rgba(227,110,69,0.26); }
    .mlab-cell.is-featured.tone-amber { background: rgba(245,158,11,0.20); border-color: #f59e0b; color: ${a?"#fef3c7":"#92400e"}; box-shadow: 0 0 8px rgba(245,158,11,0.24); }

    /* \u5E95\u90E8\u7D27\u51D1\u63A7\u5236\u53F0 */
    .mlab-console { display: flex; align-items: flex-end; gap: 9px; margin-top: 8px; padding-top: 7px; border-top: 1px solid ${r}; }
    .mlab-flask-slot { position: relative; width: 52px; height: 60px; flex-shrink: 0; }
    .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
    .flask-svg { width: 100%; height: 100%; overflow: visible; }
    .flask-outline { stroke: ${a?"#7a7e87":"#94a3b8"}; }
    .mlab-burner-glow { position: absolute; left: 6px; right: 6px; bottom: -2px; height: 12px; border-radius: 50%; filter: blur(6px); opacity: 0; transition: opacity 200ms ease; pointer-events: none; }
    .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.55; background: radial-gradient(circle, rgba(244,200,106,0.9), transparent 70%); }
    .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.85; background: radial-gradient(circle, rgba(249,115,22,0.95), transparent 72%); }
    .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.96; background: radial-gradient(circle, rgba(192,132,252,0.98), rgba(244,114,182,0.55), transparent 72%); }

    .mlab-controls { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .mlab-slots-line { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .mlab-slots-row { display: flex; gap: 4.5px; flex-shrink: 0; }
    .mlab-slot {
      width: 26px; height: 26px; border-radius: 6.5px;
      border: 1px dashed ${i}; background: ${s};
      display: grid; place-items: center; font-size: 10px; font-weight: 700; color: ${l};
    }
    .mlab-slot.is-filled { border-style: solid; cursor: pointer; transition: transform 180ms ease, box-shadow 180ms ease; }
    .mlab-slot.is-channeling {
      transform: translateY(-2px) scale(1.09);
      box-shadow: 0 0 12px var(--sw-color, #8b5cf6), inset 0 0 8px rgba(255, 255, 255, 0.25);
    }
    .mlab-slot.tone-neutral { background: ${t}; border-color: ${i}; }
    .mlab-slot.tone-mint { background: rgba(20,184,166,0.22); border-color: #14b8a6; }
    .mlab-slot.tone-sky { background: rgba(56,189,248,0.22); border-color: #38bdf8; }
    .mlab-slot.tone-violet { background: rgba(168,85,247,0.24); border-color: #a855f7; }
    .mlab-slot.tone-coral { background: rgba(227,110,69,0.24); border-color: #e36e45; }
    .mlab-slot.tone-amber { background: rgba(245,158,11,0.22); border-color: #f59e0b; }
    .mlab-slot.tone-radio { background: rgba(200,201,70,0.24); border-color: #c8c946; }

    .mlab-target-preview {
      flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px;
      font-size: 10px; color: ${c}; overflow: hidden;
    }
    .mlab-target-preview strong {
      color: ${l}; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .mlab-prev-arrow { color: ${a?"#5eead4":"#0f766e"}; font-weight: 700; flex-shrink: 0; }
    .mlab-prev-warn { color: ${a?"#fda4af":"#be123c"}; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mlab-mini-prog { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .mlab-mini-prog-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; }
    .mlab-mini-prog-lbl { color: ${l}; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mlab-mini-prog-pct { color: var(--sw-color, #6366f1); font-weight: 800; font-variant-numeric: tabular-nums; flex-shrink: 0; }
    .mlab-mini-prog-track {
      width: 100%; height: 4.5px; border-radius: 999px;
      background: ${a?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.10)"}; overflow: hidden;
    }
    .mlab-mini-prog-fill {
      height: 100%; width: 0%; border-radius: 999px;
      background: linear-gradient(90deg, #38bdf8, var(--sw-color, #8b5cf6), var(--sw-accent, #ec4899));
      box-shadow: 0 0 8px color-mix(in srgb, var(--sw-color, #8b5cf6) 65%, transparent);
    }
    .mlab-panel.is-switch-done .mlab-mini-prog-fill {
      background: linear-gradient(90deg, #10b981, #34d399);
      box-shadow: 0 0 8px rgba(16, 185, 129, 0.65);
    }
    .mlab-panel.is-switch-done .mlab-mini-prog-pct { color: #10b981; }

    .mlab-heat-row { display: flex; align-items: center; gap: 5px; flex-wrap: nowrap; }
    .mlab-heat-label { font-size: 9.5px; color: ${c}; font-weight: 600; flex-shrink: 0; }
    .mlab-heat-seg { display: inline-flex; background: ${p}; border: 1px solid ${r}; border-radius: 7px; padding: 1.5px; gap: 1.5px; }
    .mlab-heat-btn {
      border: 1px solid transparent; background: transparent; color: ${c};
      border-radius: 5.5px; padding: 2.5px 7px; font-size: 9.5px; font-weight: 600;
      cursor: pointer; transition: all 140ms ease; white-space: nowrap;
    }
    .mlab-heat-btn.is-dim { opacity: 0.42; border-style: dashed; }
    .mlab-heat-btn.is-active[data-heat="low"] { background: ${a?"#1e3a5f":"#e0f2fe"}; border-color: rgba(56,189,248,0.45); color: ${a?"#7dd3fc":"#0369a1"}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="medium"] { background: ${a?"#3f331e":"#fef3c7"}; border-color: rgba(245,158,11,0.45); color: ${a?"#fcd34d":"#b45309"}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="high"] { background: ${a?"#4a291f":"#ffedd5"}; border-color: rgba(249,115,22,0.45); color: ${a?"#fdba74":"#c2410c"}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="xhigh"] { background: ${a?"#3b1d52":"#f3e8ff"}; border-color: rgba(168,85,247,0.52); color: ${a?"#e9d5ff":"#7e22ce"}; opacity: 1; }
    .mlab-chaos-btn {
      border: 1px solid rgba(244,63,94,0.34); background: rgba(244,63,94,0.10);
      color: ${a?"#fda4af":"#be123c"}; border-radius: 6px; padding: 2.5px 6px;
      font-size: 9.5px; font-weight: 600; cursor: pointer; white-space: nowrap;
    }
    .mlab-clear-btn { border: none; background: transparent; color: ${d}; font-size: 9.5px; cursor: pointer; padding: 2px 4px; white-space: nowrap; }
    .mlab-clear-btn:hover { color: ${l}; }

    .mlab-action-col { flex-shrink: 0; }
    .mlab-brew-btn {
      position: relative; overflow: hidden;
      border: none; border-radius: 999px; padding: 6.5px 15px; min-width: 66px;
      font-size: 11px; font-weight: 700; cursor: pointer; transition: all 180ms ease; white-space: nowrap;
    }
    .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #38bdf8, #60a5fa); color: #082f49; }
    .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #f59e0b, #fbbf24); color: #271704; }
    .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #fb923c, #f97316); color: #2a0d04; }
    .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #a855f7, #ec4899); color: #ffffff; }
    .mlab-brew-btn.is-progressing {
      min-width: 82px; padding: 6.5px 12px;
      background: ${a?"rgba(30, 34, 48, 0.96)":"rgba(30, 41, 59, 0.84)"} !important;
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 55%, transparent);
      color: #ffffff !important;
      box-shadow: 0 0 16px color-mix(in srgb, var(--sw-color, #8b5cf6) 28%, transparent);
    }
    .mlab-brew-btn.is-progressing .mlab-brew-fill {
      position: absolute; left: 0; top: 0; bottom: 0; width: 0%;
      background: linear-gradient(90deg, #38bdf8, var(--sw-color, #8b5cf6), var(--sw-accent, #ec4899));
      opacity: ${a?"0.92":"0.88"};
      z-index: 0;
    }
    .mlab-brew-btn.is-progressing .mlab-brew-lbl {
      position: relative; z-index: 1; font-variant-numeric: tabular-nums;
      color: #ffffff; text-shadow: 0 1px 2px rgba(15, 23, 42, 0.45);
    }
    .mlab-brew-btn.is-done {
      border-color: rgba(16, 185, 129, 0.72) !important;
      box-shadow: 0 0 18px rgba(16, 185, 129, 0.42) !important;
    }
    .mlab-brew-btn.is-done .mlab-brew-fill {
      background: linear-gradient(90deg, #10b981, #34d399) !important;
      width: 100% !important;
    }
    .mlab-brew-btn.is-danger { background: linear-gradient(135deg, #f43f5e, #f97316) !important; color: #fff !important; }

    .mlab-birth-toast {
      position: absolute; top: 8px; right: 10px;
      display: flex; align-items: center; gap: 8px;
      background: ${e}; border: 1px solid ${i};
      border-radius: 10px; padding: 7px 10px;
      box-shadow: 0 14px 36px rgba(15, 23, 42, ${a?"0.68":"0.18"});
      color: ${l}; opacity: 0; transform: translateY(-5px);
      transition: all 200ms ease; z-index: 20;
    }
    .mlab-birth-toast.is-visible { opacity: 1; transform: translateY(0); }
    .mlab-toast-badge { width: 28px; height: 28px; border-radius: 7px; display: grid; place-items: center; font-size: 11px; font-weight: 700; border: 1.5px solid transparent; }
    .mlab-toast-badge.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; }
    .mlab-toast-badge.tone-violet { background: rgba(168,85,247,0.22); border-color: #a855f7; }
    .mlab-toast-badge.tone-mint { background: rgba(20,184,166,0.20); border-color: #14b8a6; }
    .mlab-toast-badge.tone-sky { background: rgba(56,189,248,0.20); border-color: #38bdf8; }
    .mlab-toast-badge.tone-amber { background: rgba(245,158,11,0.20); border-color: #f59e0b; }
    .mlab-toast-name { font-size: 11px; font-weight: 650; }
    .mlab-toast-sub { font-size: 9.5px; color: ${c}; }
  `}function va(a){let e=a?"rgba(20, 22, 29, 0.96)":"rgba(255, 255, 255, 0.98)",s=a?"rgba(255, 255, 255, 0.12)":"rgba(148, 163, 184, 0.28)",o=a?"#eceef2":"#0f172a";return`
    *, *::before, *::after { box-sizing: border-box; }
    .menu {
      position: fixed; pointer-events: auto; min-width: 184px; padding: 5px; border-radius: 12px;
      background: ${e}; border: 1px solid ${s};
      box-shadow: 0 18px 44px rgba(0, 0, 0, ${a?"0.58":"0.16"});
      color: ${o};
      font: 500 11.5px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    button {
      width: 100%; text-align: left; border: none; background: transparent; color: ${o};
      padding: 6.5px 9.5px; border-radius: 7.5px; cursor: pointer;
      display: flex; justify-content: space-between; font: inherit;
    }
    button:hover { background: rgba(20, 184, 166, 0.15); color: ${a?"#5eead4":"#0f766e"}; }
    hr { border: none; border-top: 1px solid ${s}; margin: 4px 0; }
  `}function He(){for(let a of pa)for(let e of document.querySelectorAll(`#${a}`))e.remove();for(let a of document.querySelectorAll(`[${mt}]`))a.remove()}function xa(){let a=window.__AGY_PRISM_L2_CONFIG__;if(!a)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}He();let e=[],s=(R,B,E,T)=>{R.addEventListener(B,E,T),e.push(()=>R.removeEventListener(B,E,T))},o=null,t=null,n=null,i=null,r=null,l=null,c=null,d=null,p=null,b=null,m=null,k="",x="",u=At.map(R=>R.id),w=re(Te,u,"vial"),f="comp",h="total",g=re(Le,["line","bar"],"line"),y=re(Ce,["tokens","requests","cost"],"tokens"),C="all",z="requests",F=new WeakSet,P=document.createElement("style");P.id=Ae,P.textContent=Ee(ht(a.themeMode),a.flags.theme),document.head.appendChild(P),e.push(()=>P.remove());let G=new zt;if(a.customLocalePack&&ve(a.customLocalePack),a.localization?.enabled&&a.localization.translateHostUi&&a.localization.locale!=="en"){let R=a.customLocalePack&&a.customLocalePack.code.toLowerCase()===a.localization.locale.toLowerCase()?a.customLocalePack:xe(a.localization.locale);G.apply(R)}window.__agyPrismLayer2GetI18nStats=()=>G.getStats(),e.push(()=>{G.destroy(),delete window.__agyPrismLayer2GetI18nStats});let X=()=>{let R=document.querySelector('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]');return Nt(R)?.conversationId},$=(R=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let B=X();B&&(k=B),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:a.docGen,type:"pull_metrics",forceRefresh:R,conversationId:B}))}catch{}},N=()=>{d?.destroy(),d=null,c=null,x="",n&&(n.setAttribute("aria-expanded","false"),n=null),i=null,r=null,l=null,t&&(t.remove(),t=null)},D=()=>{b?.destroy(),b=null,p&&(p.remove(),p=null);for(let R of document.querySelectorAll(`#${_t}`))R.remove()},H=()=>{m&&(m.remove(),m=null)};e.push(N,D,H);let tt=(R,B,E,T)=>{if(t&&n===R&&l===T){N();return}t&&N(),D(),H();let _=document.createElement("div");_.id=Re,_.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none;";let q=_.attachShadow({mode:"open"});document.body.appendChild(_),t=_,n=R,i=B,r=E,l=T,R.setAttribute("aria-expanded","true");let v=()=>{if(!l)return;let M=ht(a.themeMode),S=o?.session??null,O=(S?.modelName&&S.modelName!=="Unknown"?S.modelName:"")||(r?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",V=B.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),U=V?V.getBoundingClientRect():B.getBoundingClientRect(),j=Math.min(ie(l),window.innerWidth-24),Y=U.left+(U.width-j)*.5,K=Math.max(12,Math.min(window.innerWidth-j-12,Y)),Z=Math.max(12,window.innerHeight-U.top+10),J=Math.max(280,Math.min(ke,window.innerHeight-32,U.top-18)),nt=$e({kind:l,isDark:M,session:S,quotaGroups:o?.groups??[],quotaState:o?.quotaState??"unknown",modelLabel:O,vizStyle:w,subTrack:f,trendMode:h,speedChart:g,heatmapMetric:y,usageFilter:C,usageView:z,compactNotice:x});if(d?.destroy(),d=null,q.innerHTML=`
        <style>${Me(M,l)}</style>
        <section class="cv-panel" data-pop-kind="${l}" style="left:${K}px;bottom:${Z}px;height:${J}px;" role="dialog">
          <div class="cv-body">${nt}</div>
        </section>
      `,l==="context"){let L=q.querySelector('[data-viz-stage="1"]');L&&(d=new Ht(L,w),d.update({pct:S?.contextUsagePercent??0,usedTokens:S?.contextUsedTokens??0,maxTokens:S?.contextMaxTokens??0,cacheHitRate:S?.cacheHitRate??0,categories:S?.categories??[],isDark:M,animated:a.vialAnimation}))}q.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>$(!0)),q.querySelector('[data-act="close"]')?.addEventListener("click",()=>N()),q.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{let L=r||i||B;N(),at(L)}),q.querySelector('[data-act="compact"]')?.addEventListener("click",()=>{let L=ma(i||B);L.ok?N():(x=L.message,v())});for(let L of q.querySelectorAll("[data-viz]"))L.addEventListener("click",()=>{let I=L.dataset.viz;!I||I===w||(w=I,le(Te,I),v())});for(let L of q.querySelectorAll("[data-subtrack]"))L.addEventListener("click",()=>{let I=L.dataset.subtrack;!I||I===f||(f=I,v())});for(let L of q.querySelectorAll("[data-trend]"))L.addEventListener("click",()=>{let I=L.dataset.trend;!I||I===h||(h=I,v())});for(let L of q.querySelectorAll("[data-speedchart]"))L.addEventListener("click",()=>{let I=L.dataset.speedchart;!I||I===g||(g=I,le(Le,I),v())});for(let L of q.querySelectorAll("[data-hm]"))L.addEventListener("click",()=>{let I=L.dataset.hm;!I||I===y||(y=I,le(Ce,I),v())});for(let L of q.querySelectorAll("[data-ufilter]"))L.addEventListener("click",()=>{let I=L.dataset.ufilter;!I||I===C||(C=I,z!=="requests"&&(z="requests"),v())});for(let L of q.querySelectorAll("[data-uview]"))L.addEventListener("click",()=>{let I=L.dataset.uview;!I||I===z||(z=I,v())})};c=v,v(),$(!1)},at=R=>{if(p){D();return}N(),H(),R.getAttribute("aria-expanded")==="true"&&document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:!0}));for(let K of document.querySelectorAll(`#${_t}`))K.remove();let B=ht(a.themeMode),E=document.createElement("div");E.id=_t,E.style.cssText="position:fixed;inset:0;z-index:2147483050;pointer-events:none;";let T=E.attachShadow({mode:"open"}),_=document.createElement("style");_.textContent=fa(B);let q=document.createElement("div");q.className="mlab-popup";let v=R.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),M=R.getBoundingClientRect(),S=v?v.getBoundingClientRect():M,O=Math.min(548,window.innerWidth-24),V=S.left+(S.width-O)*.5,U=Math.max(12,Math.min(window.innerWidth-O-12,V)),j=Math.max(12,window.innerHeight-S.top+10);q.style.left=`${U}px`,q.style.bottom=`${j}px`,T.appendChild(_),T.appendChild(q),document.body.appendChild(E),p=E,b=new Ft(q,{onModelPicked:(K,Z,J,nt)=>{let L=ba(R,{targetLabel:K,targetModelId:nt,targetEffort:Z});return L.ok&&window.setTimeout(()=>$(!0),160),L},onClose:()=>D()}),b.setAnimated(!0);let Y=Nt(R);if(o?.models&&b.setModels(o.models),Y&&Y.modelOptions.length>0){let K=Y.modelOptions.filter(J=>!!J.label&&!J.disabled).map(J=>{let nt=J.quotaInfo,L=typeof nt?.remainingFraction=="number"?Number((Math.max(0,Math.min(1,nt.remainingFraction))*100).toFixed(1)):null;return{label:String(J.label||""),modelId:J.modelId?String(J.modelId):void 0,tagTitle:J.tagTitle?String(J.tagTitle):void 0,remainingPercent:L}}),Z=Y.selectedModel?.label||R.getAttribute("data-model-label")||(R.textContent||"").trim();b.setHostModelChoices(K,Z)}$(!1)},Q=null,et=null,ot=(R=!1)=>{if(et!==null&&(cancelAnimationFrame(et),et=null),!Q)return;let B=Q;Q=null,R&&B.shadowRoot?(B.shadowRoot.querySelector(".hold-frame")?.classList.add("is-burst"),B.shadowRoot.querySelector(".hold-pill")?.classList.add("is-burst"),window.setTimeout(()=>B.remove(),200)):B.remove()};e.push(()=>ot(!1));let ft=R=>{ot(!1);let B=ht(a.themeMode),E=R.getBoundingClientRect(),T=document.createElement("div");T.id=Be,T.style.cssText="position:fixed;inset:0;z-index:2147483080;pointer-events:none;";let _=T.attachShadow({mode:"open"}),q=6.2,v=2*Math.PI*q,M=Math.max(78,Math.min(window.innerWidth-78,E.left+E.width*.5)),S=Math.max(8,E.top-32);_.innerHTML=`
      <style>${ga(B)}</style>
      <div class="hold-frame" style="left:${E.left-2}px;top:${E.top-2}px;width:${E.width+4}px;height:${E.height+4}px;">
        <div class="hold-bar-track"><div class="hold-bar-fill"></div></div>
      </div>
      <div class="hold-pill" style="left:${M}px;top:${S}px;">
        <svg class="hold-ring" viewBox="0 0 16 16" aria-hidden="true">
          <defs>
            <linearGradient id="holdGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#38bdf8" />
              <stop offset="50%" stop-color="#8b5cf6" />
              <stop offset="100%" stop-color="#ec4899" />
            </linearGradient>
          </defs>
          <circle class="tr" cx="8" cy="8" r="${q}" />
          <circle class="fg" cx="8" cy="8" r="${q}" stroke="url(#holdGrad)" stroke-dasharray="${v.toFixed(2)}" stroke-dashoffset="${v.toFixed(2)}" transform="rotate(-90 8 8)" />
        </svg>
        <span>\u5143\u7D20\u9009\u62E9\u5668</span>
        <span class="hold-pct">0%</span>
      </div>
    `,document.body.appendChild(T),Q=T;let O=_.querySelector(".hold-bar-fill"),V=_.querySelector(".hold-ring .fg"),U=_.querySelector(".hold-pct");return j=>{let Y=Math.max(0,Math.min(1,j));O&&(O.style.width=`${(Y*100).toFixed(1)}%`),V&&V.setAttribute("stroke-dashoffset",(v*(1-Y)).toFixed(2)),U&&(U.textContent=`${Math.round(Y*100)}%`)}},$t=R=>{let B=R;for(let E=0;E<5;E++){let T=B.parentElement;if(!T||T===document.body)break;let _=getComputedStyle(T);if((_.display==="flex"||_.display==="inline-flex")&&_.flexDirection!=="column"&&_.flexDirection!=="column-reverse")return{container:T,anchorNode:B};B=T}return R.parentElement?{container:R.parentElement,anchorNode:R}:null},gt=(R,B)=>{let E=R.shadowRoot?.querySelector(".bar");if(!E)return;let T=B?.getBoundingClientRect().width||window.innerWidth;E.dataset.density=T<420?"minimal":T<520?"compact":"full"},vt=R=>{let B=R.shadowRoot;if(!B)return;let E=ht(a.themeMode),T=o?.session,_=!!(T&&T.contextMaxTokens>0),q=T?.contextUsagePercent??0,v=T?.contextUsedTokens??0,M=T?.contextMaxTokens??0,S=T?.streamingTps??null,V=2*Math.PI*6.5,U=B.querySelector(".unit-ctx"),j=B.querySelector(".ctx-ring-fg"),Y=B.querySelector(".ctx-val");if(j)if(!_)j.setAttribute("stroke-dasharray","3.4 3.41"),j.setAttribute("stroke-dashoffset","0"),j.setAttribute("stroke",E?"#d4d4d8":"#64748b");else{let I=Math.max(.02,Math.min(1,q/100)),dt=lt(q).mid;j.setAttribute("stroke-dasharray",V.toFixed(2)),j.setAttribute("stroke-dashoffset",(V*(1-I)).toFixed(2)),j.setAttribute("stroke",dt)}Y&&(Y.textContent=_?`${Math.round(q)}%`:"--%"),U&&(U.title=_?`\u5F53\u524D\u4E0A\u4E0B\u6587\uFF1A${q}%\uFF08${A(v)} / ${A(M)}\uFF09\xB7 \u7F13\u5B58\u547D\u4E2D ${T?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u4E0A\u4E0B\u6587\u76D1\u63A7`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA \xB7 \u70B9\u51FB\u67E5\u770B");let K=B.querySelector(".unit-speed"),Z=B.querySelector(".speed-val");Z&&(Z.textContent=S!==null?`${S} tok/s`:"-- tok/s"),K&&(K.title=S!==null?`\u8F93\u51FA\u901F\u5EA6\uFF1A${S} tok/s${T?.peakTps?`\uFF08\u5CF0\u503C ${T.peakTps} tok/s\uFF09`:""}${T?.avgTtftMs?` \xB7 \u9996\u5B57 ${T.avgTtftMs}ms`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u8D8B\u52BF\u56FE`:"\u7B49\u5F85\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 \xB7 \u70B9\u51FB\u67E5\u770B\u901F\u5EA6\u9762\u677F");let J=B.querySelector(".unit-tokens"),nt=B.querySelector(".tokens-val"),L=T?T.totalInputTokens+T.totalCacheReadTokens+T.totalOutputTokens:0;nt&&(nt.textContent=L>0?A(L):"--"),J&&(J.title=T&&L>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${A(L)}\uFF08\u4F30 ${it(T.estimatedCostUsd)}\uFF09\xB7 \u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6")},kt=()=>{let R=document.querySelectorAll('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]'),B=ht(a.themeMode);for(let E of R){if(E.closest('[data-testid="subagent-tab-conversation"]'))continue;let T=E.getBoundingClientRect();if(T.width===0&&T.height===0)continue;let _=Nt(E)?.conversationId;if(_&&k&&_!==k&&(k=_,$(!1)),!a.flags.vial)continue;let q=$t(E);if(!q)continue;let{container:v,anchorNode:M}=q,S=E.closest('.surface-composer-card, [data-testid="agent-input-box"]'),O=v.querySelector(`:scope > [${mt}]`);if(!O){S?.querySelectorAll(`[${mt}]`).forEach(Y=>Y.remove()),O=document.createElement("span"),O.setAttribute(mt,"1"),O.style.cssText="display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;";let V=O.attachShadow({mode:"open"});V.innerHTML=`
          <style>${Pe(B)}</style>
          <span class="bar" data-density="full">
            <button type="button" class="unit unit-ctx" aria-label="\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5360\u7528" aria-expanded="false">
              <svg class="ring-svg" viewBox="0 0 18 18" aria-hidden="true">
                <circle class="tr" cx="9" cy="9" r="6.5"/>
                <circle class="fg ctx-ring-fg" cx="9" cy="9" r="6.5" transform="rotate(-90 9 9)"/>
              </svg>
              <span class="val-strong ctx-val">--%</span>
            </button>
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
        `,M.insertAdjacentElement("afterend",O);let U=O,j=(Y,K)=>{let Z=V.querySelector(Y);Z?.addEventListener("click",J=>{J.stopPropagation(),tt(Z,U,E,K)})};if(j(".unit-ctx","context"),j(".unit-speed","speed"),j(".unit-tokens","usage"),S&&typeof ResizeObserver<"u"&&!F.has(S)){F.add(S);let Y=new ResizeObserver(()=>{let K=v.querySelector(`:scope > [${mt}]`);K&&gt(K,S)});Y.observe(S),e.push(()=>Y.disconnect())}}gt(O,S),vt(O)}};{let E=null,T=!1,_=!1,q=!1,v=!1,M=null,S=0,O=0,V=0,U=null,j=null,Y=L=>{let I=L.target;if(!(I instanceof Element))return null;let dt=I.closest('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]');return!dt||dt.closest('[data-testid="subagent-tab-conversation"]')?null:dt},K=()=>{v=!0,M!==null&&window.clearTimeout(M),M=window.setTimeout(()=>{v=!1,M=null},450)},Z=(L=!1)=>{T=!1,U!==null&&(window.clearTimeout(U),U=null),j=null,E&&(E.removeAttribute("data-agy-prism-pressing"),E=null),ot(L)},J=()=>{if(!T||q||!E)return;let L=E;q=!0,K(),j?.(1),Z(!0),at(L)};e.push(()=>{Z(!1),M!==null&&(window.clearTimeout(M),M=null)}),s(document,"mousedown",L=>{Y(L)&&L.stopPropagation()},!0),s(document,"pointerdown",L=>{let I=typeof L.composedPath=="function"?L.composedPath():[L.target],dt=t?I.includes(t):!1,ze=I.some(Lt=>Lt instanceof HTMLElement&&Lt.hasAttribute(mt)),Ie=p?I.includes(p):!1,_e=m?I.includes(m):!1,qt=Y(L);t&&!dt&&!ze&&N(),p&&!Ie&&D(),m&&!_e&&H();let Ot=L;if(!qt||Ot.button!==0)return;L.stopPropagation(),Z(!1),E=qt,T=!0,_=!1,q=!1,v=!1,S=Ot.clientX,O=Ot.clientY,V=performance.now(),qt.setAttribute("data-agy-prism-pressing","1"),U=window.setTimeout(()=>J(),460);let ce=Lt=>{if(!T||!E)return;let Gt=Lt-V;Gt>=80&&!j&&(_=!0,j=ft(E));let Ne=Math.min(1,Math.max(0,(Gt-80)/380));if(j?.(Ne),Gt>=460){J();return}et=requestAnimationFrame(ce)};et=requestAnimationFrame(ce)},!0),s(window,"pointermove",L=>{if(!T)return;let I=L;Math.hypot(I.clientX-S,I.clientY-O)>10&&(_&&K(),Z(!1))},!0);let nt=L=>{if(!(!T&&!q))if(T&&!q){let I=performance.now()-V,dt=_||I>=120;Z(!1),dt&&K()}else q&&(q=!1,L.preventDefault(),L.stopPropagation())};s(window,"pointerup",nt,!0),s(window,"mouseup",nt,!0),s(window,"pointercancel",()=>{T&&(_&&K(),Z(!1))},!0),s(window,"blur",()=>{T&&Z(!1)}),s(window,"wheel",()=>{T&&(_&&K(),Z(!1))},{capture:!0,passive:!0}),s(document,"contextmenu",()=>{T&&Z(!1)},!0),s(document,"click",L=>{if(!v)return;Y(L)&&(v=!1,M!==null&&(window.clearTimeout(M),M=null),L.preventDefault(),L.stopPropagation())},!0),s(document,"keydown",L=>{L.key==="Escape"&&(T&&Z(!1),N(),D(),H())},!0)}if(a.themeMode==="host"){let R=ht(a.themeMode),B=new MutationObserver(()=>{let E=ht(a.themeMode);if(E!==R){R=E,P.textContent=Ee(E,a.flags.theme);for(let T of document.querySelectorAll(`[${mt}]`)){let _=T.shadowRoot?.querySelector("style");_&&(_.textContent=Pe(E))}t&&c&&c()}});document.body&&B.observe(document.body,{attributes:!0,attributeFilter:["class","data-theme"]}),B.observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),e.push(()=>B.disconnect())}if(a.flags.contextMenuBtw){let R=B=>{let E=document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');if(E){E.focus();try{document.execCommand("insertText",!1,`${B} `)}catch{E.textContent=`${B} `,E.dispatchEvent(new Event("input",{bubbles:!0}))}}};s(document,"contextmenu",B=>{let E=B,T=window.getSelection?String(window.getSelection()||"").trim():"";if(!T)return;E.preventDefault(),H();let _=document.createElement("div");_.id=Fe,_.style.cssText="position:fixed;inset:0;z-index:2147483100;pointer-events:none;";let q=_.attachShadow({mode:"open"}),v=Math.min(window.innerWidth-200,E.clientX),M=Math.min(window.innerHeight-210,E.clientY);q.innerHTML=`
        <style>${va(ht(a.themeMode))}</style>
        <div class="menu" style="left:${v}px;top:${M}px;">
          <button type="button" data-act="copy"><span>\u590D\u5236\u9009\u4E2D\u6587\u672C</span><span>\u2318C</span></button>
          <button type="button" data-act="btw"><span>\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE</span><span>\u2726</span></button>
          <hr/>
          <button type="button" data-act="/plan"><span>\u586B\u5165 /plan</span><span>\u89C4\u5212</span></button>
          <button type="button" data-act="/compact"><span>\u586B\u5165 /compact</span><span>\u538B\u7F29</span></button>
          <button type="button" data-act="/learn"><span>\u586B\u5165 /learn</span><span>\u6C89\u6DC0</span></button>
          <button type="button" data-act="/grill-me"><span>\u586B\u5165 /grill-me</span><span>\u8BC4\u5BA1</span></button>
        </div>
      `,document.body.appendChild(_),m=_,q.querySelector(".menu")?.addEventListener("click",S=>{let O=S.target?.closest("button[data-act]");if(!O)return;let V=O.dataset.act||"";if(V==="copy")navigator.clipboard?.writeText(T).catch(()=>{});else if(V==="btw"){let U=document.querySelector('[data-testid="selection-btw-button"]');U?U.click():R(`/btw \u5173\u4E8E\u300C${T.slice(0,120)}\u300D\uFF1A`)}else V.startsWith("/")&&R(V);H()})})}window.__agyPrismLayer2PushTelemetry=R=>{o=R;for(let B of document.querySelectorAll(`[${mt}]`))vt(B);t&&c&&c(),b&&R.models&&b.setModels(R.models)},e.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let xt=!1,Mt=new MutationObserver(()=>{xt||(xt=!0,window.setTimeout(()=>{xt=!1,kt()},180))});Mt.observe(document.body,{childList:!0,subtree:!0}),e.push(()=>Mt.disconnect());let Tt=window.setInterval(()=>$(!1),6e4);e.push(()=>window.clearInterval(Tt)),kt(),window.setTimeout(()=>$(!1),100),window.__agyPrismLayer2Cleanup=()=>{for(;e.length>0;)try{e.pop()?.()}catch{}He();for(let R of document.querySelectorAll(`[${Se}]`))R.removeAttribute(Se);delete window.__agyPrismLayer2Cleanup}}xa();})();
