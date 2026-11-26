"use strict";(()=>{var xt=class{constructor(e,s){this.container=e;let a=`flask-clip-${s}`,t=`flask-grad-${s}`;e.innerHTML=`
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
    `,this.wavePath=e.querySelector(".flask-wave-front"),this.waveBackPath=e.querySelector(".flask-wave-back"),this.bubbleGroup=e.querySelector(".flask-bubble-layer"),this.steamGroup=e.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(e){this.animated=e,e?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(e,s=0){if(this.state={...this.state,...e},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+s+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(e=.85){this.energy=Math.min(1.6,this.energy+e);for(let s=0;s<4;s++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let e=this.container.getBoundingClientRect();return{x:e.left+e.width*.5,y:e.top+e.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=a=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let t=Math.min(.05,(a-e)/1e3);e=a,this.step(t),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(s):this.rafId=null};this.rafId=requestAnimationFrame(s)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(e){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,e*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,e)),this.phase+=e*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<18&&Math.random()<this.state.bubbleRate*.45&&this.bubbles.push({x:28+Math.random()*54,y:110,r:1.2+Math.random()*2.1,vy:18+Math.random()*26+this.state.agitation*20,alpha:.45+Math.random()*.4});let s=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(a=>(a.y-=a.vy*e,a.x+=Math.sin(this.phase+a.y*.15)*6*e,a.y>s+2)),this.state.steamRate>.05&&this.puffs.length<16&&Math.random()<this.state.steamRate*.5&&this.puffs.push({x:55+(Math.random()-.5)*14,y:23,vx:(Math.random()-.5)*14,vy:18+Math.random()*18,r:3.5+Math.random()*4.5,alpha:.55+Math.random()*.3}),this.puffs=this.puffs.filter(a=>(a.x+=a.vx*e,a.y-=a.vy*e,a.r+=7*e,a.alpha-=.48*e,a.alpha>.02&&a.y>-18)),this.drawFrame(s)}drawFrame(e){let s=e||112-this.currentLevel*64,a=1.4+this.energy*3.2+this.state.agitation*2.2,t=(n,i)=>{let r=[];for(let l=10;l<=100;l+=6){let d=s+Math.sin(l*.095+this.phase+n)*a*i+Math.cos(l*.17-this.phase*.7+n)*(a*.42*i);r.push(`${l===10?"M":"L"} ${l.toFixed(1)} ${d.toFixed(1)}`)}return r.push("L 100 116 L 10 116 Z"),r.join(" ")};this.wavePath.setAttribute("d",t(0,1)),this.waveBackPath.setAttribute("d",t(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(255,255,255,${n.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(236,242,250,${n.alpha.toFixed(2)})" />`).join("")}};function it(o){return o>=80?{light:"#fda4af",mid:"#f43f5e",deep:"#be123c",rim:"#ffe4e6",backWave:"rgba(251, 113, 133, 0.36)",glow:"rgba(244, 63, 94, 0.36)",accent:"#fb7185",statusText:"\u4E34\u754C"}:o>=60?{light:"#fde68a",mid:"#f59e0b",deep:"#b45309",rim:"#fef3c7",backWave:"rgba(251, 191, 36, 0.34)",glow:"rgba(245, 158, 11, 0.34)",accent:"#fbbf24",statusText:"\u504F\u9AD8"}:{light:"#67e8f9",mid:"#14b8a6",deep:"#0284c7",rim:"#cffafe",backWave:"rgba(56, 189, 248, 0.32)",glow:"rgba(20, 184, 166, 0.34)",accent:"#2dd4bf",statusText:"\u5145\u88D5"}}var yt=class{constructor(e,s){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=s?.isDark??this.detectDark(),e.style.cursor="pointer",e.addEventListener("click",this.onClick),e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};onMove=e=>{if(!this.animated)return;let s=this.canvas.getBoundingClientRect();if(s.width<=0)return;let a=((e.clientX-s.left)/s.width-.5)*2;this.targetTilt=Math.max(-1,Math.min(1,a))*.22,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.targetTilt=0,this.wake()};detectDark(){let e=document.documentElement,s=e.getAttribute("data-theme");return e.classList.contains("dark")||s==="dark"||s==="obsidian"?!0:!(e.classList.contains("light")||s==="light"||s==="crystal")}setTheme(e){this.isDark=e,this.render()}setPercent(e,s){let a=Math.max(0,Math.min(100,e)),t=Math.abs(a-this.targetPct);if(this.targetPct=a,this.animated=s,this.initialized?this.energy=Math.min(1.3,this.energy+(t>1?.55:.22)):(this.initialized=!0,this.currentPct=a,this.energy=s?.68:0),!s){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<5&&a>6&&this.spawnBubbles(5),this.render(),this.wake()}ripple(e=.65,s=3){this.animated&&(this.energy=Math.min(1.5,this.energy+e),this.tiltVel+=(Math.random()>.5?1:-1)*e*1.4,this.currentPct>4&&this.spawnBubbles(s),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){let s=this.canvas.clientWidth||72,a=this.canvas.clientHeight||136,t=Math.max(28,s-22),n=(s-t)/2,i=a-10;for(let r=0;r<e&&!(this.bubbles.length>=18);r++)this.bubbles.push({x:n+7+Math.random()*Math.max(8,t-14),y:i-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*5.2);let n=this.currentPct>1?.28:.14;this.energy=Math.max(n,this.energy*Math.pow(.38,t));let r=((this.targetTilt===0?Math.sin(this.phase*.24)*.045:this.targetTilt)-this.tilt)*24;this.tiltVel=(this.tiltVel+r*t)*Math.pow(.16,t),this.tilt+=this.tiltVel*t,this.phase+=t*(2.5+this.energy*3);let l=this.canvas.clientHeight||136,d=14,c=l-10,h=Math.max(40,c-d),u=Math.max(.03,Math.min(.95,this.currentPct/100)),m=c-h*u;this.currentPct>4&&this.bubbles.length<11&&Math.random()<t*(2.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(w=>(w.y-=(w.vy+this.energy*14)*t,w.x+=Math.sin(this.phase*1.4+w.phase)*7*t,w.y>m+3)),this.render(),this.rafId=requestAnimationFrame(s)};this.rafId=requestAnimationFrame(s)}pickPalette(e){let s=it(e);return{top:s.light,mid:s.mid,bottom:s.deep,backWave:s.backWave,meniscus:s.rim,halo:s.glow}}traceTestTube(e,s,a,t,n){let i=t/2,r=Math.max(a+8,n-i);e.beginPath(),e.moveTo(s,a),e.lineTo(s,r),e.arc(s+i,r,i,Math.PI,0,!0),e.lineTo(s+t,a),e.closePath()}render(){let e=Math.min(2,window.devicePixelRatio||1),s=this.canvas.clientWidth||72,a=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(s*e)||this.canvas.height!==Math.round(a*e))&&(this.canvas.width=Math.round(s*e),this.canvas.height=Math.round(a*e));let t=this.ctx;t.save(),t.scale(e,e),t.clearRect(0,0,s,a);let n=Math.max(30,Math.min(s-20,48)),i=(s-n)/2,r=i+n,l=14,d=a-10,c=Math.max(40,d-l),h=s/2,u=this.pickPalette(this.currentPct),m=Math.max(.03,Math.min(.95,this.currentPct/100)),w=d-c*m,f=t.createRadialGradient(h,Math.max(w+12,d-n*.45),2,h,d-n*.3,n*.95);f.addColorStop(0,u.halo),f.addColorStop(1,"rgba(0, 0, 0, 0)"),t.save(),t.globalAlpha=this.isDark?.95:.45,t.fillStyle=f,t.fillRect(0,0,s,a),t.restore(),this.traceTestTube(t,i,l,n,d),t.save(),t.clip();let b=t.createLinearGradient(i,0,r,0);this.isDark?(b.addColorStop(0,"rgba(255, 255, 255, 0.08)"),b.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),b.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),b.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(b.addColorStop(0,"rgba(255, 255, 255, 0.92)"),b.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),b.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),b.addColorStop(1,"rgba(255, 255, 255, 0.88)")),t.fillStyle=b,t.fillRect(i-2,l-2,n+4,c+6);let $=1.5+this.energy*3.1,p=E=>(E-h)*this.tilt;t.beginPath(),t.moveTo(i-2,d+4);for(let E=i-2;E<=r+2;E+=2.5){let Q=w-1.2+p(E)*-.65+Math.sin(E*.13+this.phase+1.8)*($*.72);t.lineTo(E,Q)}t.lineTo(r+2,d+4),t.closePath(),t.fillStyle=u.backWave,t.fill();let g=t.createLinearGradient(0,w-4,0,d);g.addColorStop(0,u.top),g.addColorStop(.42,u.mid),g.addColorStop(1,u.bottom);let x=[];t.beginPath(),t.moveTo(i-2,d+4);for(let E=i-2;E<=r+2;E+=2){let Q=w+p(E)+Math.sin(E*.115+this.phase)*$+Math.cos(E*.21-this.phase*.72)*($*.34);x.push({x:E,y:Q}),t.lineTo(E,Q)}t.lineTo(r+2,d+4),t.closePath(),t.fillStyle=g,t.fill();let v=t.createRadialGradient(h-2,d-7,1,h,d-6,n*.56);if(v.addColorStop(0,"rgba(255, 255, 255, 0.34)"),v.addColorStop(1,"rgba(255, 255, 255, 0)"),t.fillStyle=v,t.fillRect(i,d-n,n,n),x.length>2){t.beginPath(),t.moveTo(x[0].x,x[0].y+.4);for(let E=1;E<x.length;E++)t.lineTo(x[E].x,x[E].y+.4);t.strokeStyle=u.meniscus,t.lineWidth=1.65,t.stroke()}for(let E of this.bubbles)t.beginPath(),t.arc(E.x,E.y,E.r,0,Math.PI*2),t.fillStyle=`rgba(255, 255, 255, ${(E.alpha*.42).toFixed(2)})`,t.fill(),t.strokeStyle=`rgba(255, 255, 255, ${E.alpha.toFixed(2)})`,t.lineWidth=.8,t.stroke();let S=t.createLinearGradient(i+3,0,i+13,0);S.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),S.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),S.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=S,t.fillRect(i+3,l+4,10,c-12),t.beginPath(),t.moveTo(r-4.2,l+6),t.lineTo(r-4.2,d-n*.48),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",t.lineWidth=1.15,t.lineCap="round",t.stroke(),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",t.lineWidth=1;for(let E of[.25,.5,.75]){let Q=Math.round(d-c*E)+.5,tt=E===.5?9:5.5;t.beginPath(),t.moveTo(r-tt-2,Q),t.lineTo(r-2,Q),t.stroke()}t.restore(),this.traceTestTube(t,i,l,n,d),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",t.lineWidth=1.45,t.stroke();let B=n+7,N=h-B/2;t.beginPath(),t.roundRect(N,l-4.5,B,5.5,2.8);let F=t.createLinearGradient(N,0,N+B,0);this.isDark?(F.addColorStop(0,"rgba(226, 232, 240, 0.32)"),F.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),F.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),F.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(F.addColorStop(0,"rgba(148, 163, 184, 0.38)"),F.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),F.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),F.addColorStop(1,"rgba(148, 163, 184, 0.42)")),t.fillStyle=F,t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",t.lineWidth=1,t.stroke();let K=`${Math.round(this.currentPct)}%`;t.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let X=t.measureText(K).width,k=Math.max(30,X+9),R=17,I=l+c*.46-R/2;t.beginPath(),t.roundRect(h-k/2,I,k,R,8.5),t.fillStyle=this.isDark?"rgba(11, 14, 22, 0.64)":"rgba(255, 255, 255, 0.82)",t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",t.lineWidth=.85,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(K,h,I+R/2+.5),t.restore()}};var kt=[{id:"vial",label:"\u5149\u5B66\u8BD5\u7BA1",short:"\u8BD5\u7BA1",desc:"\u787C\u7845\u5706\u5E95\u73BB\u7483\u8BD5\u7BA1\u4E0E\u5B9E\u65F6\u6DB2\u9762\u5FAE\u6F9C"},{id:"orb",label:"\u6D41\u4F53\u6C34\u7403",short:"\u6C34\u7403",desc:"\u7403\u5F62\u73BB\u7483\u7F69\u5185\u53CC\u5C42\u6D41\u4F53\u6CE2\u4E0E\u7126\u6563\u5149\u6655"},{id:"grid",label:"\u6676\u683C\u77E9\u9635",short:"\u6676\u683C",desc:"10\xD710 \u5149\u5B66\u5FAE\u6676\u683C\u6CE2\u626B\u77E9\u9635\uFF0C\u6BCF\u683C\u4EE3\u8868 1%"},{id:"gauge",label:"\u7CBE\u5BC6\u4EEA\u8868",short:"\u4EEA\u8868",desc:"240\xB0 \u523B\u5EA6\u4EEA\u8868\u5F27\u4E0E\u8109\u51B2\u6E38\u6807\u6D41\u5149"},{id:"prism",label:"\u68F1\u955C\u80FD\u91CF",short:"\u68F1\u955C",desc:"12 \u8282\u591A\u9762\u4F53\u5207\u9762\u6301\u7EED\u5145\u80FD\u6298\u5C04\u67F1"},{id:"rings",label:"\u540C\u5FC3\u53CC\u73AF",short:"\u53CC\u73AF",desc:"\u5916\u73AF\u4E0A\u4E0B\u6587\u5360\u6BD4\u4E0E\u626B\u63CF\u5149\u73AF + \u5185\u73AF\u7F13\u5B58\u547D\u4E2D"},{id:"hourglass",label:"\u6298\u5149\u6C99\u6F0F",short:"\u6C99\u6F0F",desc:"\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\u4E0E\u4E0B\u8154\u6301\u7EED\u4E0B\u843D\u5FAE\u5149\u6D41\u6C99"}];function J(o,e,s){return Math.max(e,Math.min(s,o))}function Gt(o){return String(o).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Dt(o){let e=Math.abs(o);return e>=1e6?`${(e/1e6).toFixed(1)}M`:e>=1e3?`${(e/1e3).toFixed(1)}K`:`${Math.round(e)}`}function Nt(o){let e=o.replace("#",""),s=Number.parseInt(e,16);return[s>>16&255,s>>8&255,s&255]}function Lt(o,e,s){let a=J(s,0,1),[t,n,i]=Nt(o),[r,l,d]=Nt(e),c=Math.round(t+(r-t)*a),h=Math.round(n+(l-n)*a),u=Math.round(i+(d-i)*a);return`rgb(${c}, ${h}, ${u})`}function Ht(o,e){let s=J(e,0,1);return s<=.5?Lt(o.deep,o.mid,s*2):Lt(o.mid,o.light,(s-.5)*2)}var Et=class{constructor(e,s){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=s,e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.4;tilt=0;tiltVel=0;targetTilt=0;hovering=!1;bubbles=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onMove=e=>{if(!this.animated)return;this.hovering=!0;let s=this.canvas.getBoundingClientRect();if(s.width<=0)return;let a=((e.clientX-s.left)/s.width-.5)*2;this.targetTilt=J(a,-1,1)*.24,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};onClick=()=>{this.animated&&(this.energy=Math.min(1.4,this.energy+.8),this.tiltVel+=(Math.random()>.5?1:-1)*1.4,this.spawnBubbles(5),this.wake())};update(e,s,a){this.isDark=s;let t=J(e,0,100);if(this.targetPct=t,this.animated=a,this.initialized?this.energy=Math.min(1.2,this.energy+.25):(this.initialized=!0,this.currentPct=t,this.energy=a?.62:0),!a){this.currentPct=t,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<7&&t>4&&this.spawnBubbles(7),this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){for(let s=0;s<e&&!(this.bubbles.length>=18);s++)this.bubbles.push({x:38+Math.random()*52,y:102-Math.random()*16,r:1.1+Math.random()*1.9,vy:16+Math.random()*22,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.45})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.step(t),this.render(),this.rafId=requestAnimationFrame(s)};this.rafId=requestAnimationFrame(s)}step(e){this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6.5),this.phase+=e*(2.6+this.energy*2.2),this.energy=Math.max(.32,this.energy*Math.exp(-e*1.1));let a=((this.hovering?this.targetTilt:Math.sin(this.phase*.28)*.065)-this.tilt)*24-this.tiltVel*4.8;this.tiltVel+=a*e,this.tilt+=this.tiltVel*e;let t=52,n=64,i=J(this.currentPct/100,0,1),r=n+t-i*(t*2);for(let l=this.bubbles.length-1;l>=0;l--){let d=this.bubbles[l];d.y-=d.vy*e,d.x+=Math.sin(this.phase*1.5+d.phase)*6*e,(d.y<r+4||d.y<n-t+4)&&this.bubbles.splice(l,1)}this.currentPct>4&&this.bubbles.length<9&&Math.random()<e*3&&this.spawnBubbles(1)}render(){let a=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(128*a)||this.canvas.height!==Math.round(128*a))&&(this.canvas.width=Math.round(128*a),this.canvas.height=Math.round(128*a));let t=this.ctx;t.setTransform(a,0,0,a,0,0),t.clearRect(0,0,128,128);let n=128/2,i=128/2,r=52,l=it(this.currentPct),d=J(this.currentPct/100,0,1),c=.82+Math.sin(this.phase*.8)*.18,h=t.createRadialGradient(n,i+r-4,4,n,i+r-2,r*.92);h.addColorStop(0,l.glow),h.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=c,t.fillStyle=h,t.beginPath(),t.ellipse(n,i+r+1,r*.78,9,0,0,Math.PI*2),t.fill(),t.restore();let u=t.createRadialGradient(n-14,i-16,6,n,i,r);this.isDark?(u.addColorStop(0,"rgba(255,255,255,0.08)"),u.addColorStop(.7,"rgba(15,23,42,0.48)"),u.addColorStop(1,"rgba(2,6,23,0.72)")):(u.addColorStop(0,"rgba(255,255,255,0.96)"),u.addColorStop(.7,"rgba(226,232,240,0.52)"),u.addColorStop(1,"rgba(148,163,184,0.28)")),t.beginPath(),t.arc(n,i,r,0,Math.PI*2),t.fillStyle=u,t.fill(),t.save(),t.beginPath(),t.arc(n,i,r-1.5,0,Math.PI*2),t.clip();let m=i+r-2-d*(r*2-4),w=this.animated?(2.2+this.energy*2.6)*Math.sin(Math.min(1,d*2.2)*Math.PI*.5):.8,f=(p,g,x,v)=>{t.beginPath(),t.moveTo(n-r-4,i+r+6);for(let S=n-r-2;S<=n+r+2;S+=3){let B=(S-n)/r,N=B*this.tilt*16,F=Math.sin(B*3.4+this.phase+p)*w*g+Math.cos(B*5.6-this.phase*.72+p)*w*.38*g,K=m+v+N+F;t.lineTo(S,K)}t.lineTo(n+r+4,i+r+6),t.closePath(),t.fillStyle=x,t.fill()};if(d>.005){f(1.9,.78,l.backWave,-1.8);let p=t.createLinearGradient(n,m-4,n,i+r);p.addColorStop(0,l.light),p.addColorStop(.45,l.mid),p.addColorStop(1,l.deep),f(0,1,p,0),t.beginPath();for(let x=n-r;x<=n+r;x+=3){let v=(x-n)/r,S=v*this.tilt*16,B=Math.sin(v*3.4+this.phase)*w+Math.cos(v*5.6-this.phase*.72)*w*.38,N=m+S+B;x===n-r?t.moveTo(x,N):t.lineTo(x,N)}t.strokeStyle=l.rim,t.globalAlpha=.76,t.lineWidth=1.5,t.stroke(),t.globalAlpha=1;let g=t.createRadialGradient(n+Math.sin(this.phase*.5)*6,i+r-9,2,n,i+r-7,r*.58);g.addColorStop(0,`rgba(255,255,255,${(.32+c*.16).toFixed(2)})`),g.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=g,t.beginPath(),t.ellipse(n,i+r-9,r*.46,8,0,0,Math.PI*2),t.fill();for(let x of this.bubbles)t.beginPath(),t.arc(x.x,x.y,x.r,0,Math.PI*2),t.fillStyle=`rgba(255,255,255,${x.alpha.toFixed(2)})`,t.fill()}t.restore(),t.save(),t.beginPath(),t.arc(n,i,r-3.8,Math.PI*1.08,Math.PI*1.46),t.strokeStyle=this.isDark?"rgba(255,255,255,0.48)":"rgba(255,255,255,0.92)",t.lineWidth=3.2,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(n,i,r-4.5,Math.PI*.14,Math.PI*.38),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(255,255,255,0.52)",t.lineWidth=1.5,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(n,i,r,0,Math.PI*2),t.strokeStyle=this.isDark?"rgba(255,255,255,0.22)":"rgba(100,116,139,0.34)",t.lineWidth=1.4,t.stroke();let b=50,$=23;t.beginPath(),t.roundRect(n-b/2,i-$/2,b,$,11.5),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.74)":"rgba(255, 255, 255, 0.86)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.18)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 12.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,n,i+.5),t.restore()}},Pt=class{constructor(e,s){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=s,document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;grains=[];sparks=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};update(e,s,a){this.isDark=s;let t=J(e,0,100);if(this.targetPct=t,this.animated=a,this.initialized||(this.initialized=!0,this.currentPct=t),!a){this.currentPct=t,this.grains=[],this.sparks=[],this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),document.removeEventListener("visibilitychange",this.onVisibility)}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),s=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.step(t),this.render(),this.rafId=requestAnimationFrame(s)};this.rafId=requestAnimationFrame(s)}step(e){this.phase+=e*3,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6);let s=64,a=115,t=J(this.currentPct/100,0,1),n=a-Math.sqrt(t)*42;t<.99&&this.grains.length<14&&Math.random()<e*20&&this.grains.push({y:s,xOff:(Math.random()-.5)*2.4,vy:42+Math.random()*28,r:.9+Math.random()*.85,alpha:.65+Math.random()*.35});for(let i=this.grains.length-1;i>=0;i--){let r=this.grains[i];r.y+=r.vy*e,r.y>=n&&(this.grains.splice(i,1),this.sparks.length<12&&this.sparks.push({x:62+(Math.random()-.5)*4,y:n,vx:(Math.random()-.5)*26,vy:-(10+Math.random()*14),life:1,r:.8+Math.random()*.7}))}for(let i=this.sparks.length-1;i>=0;i--){let r=this.sparks[i];r.x+=r.vx*e,r.y+=r.vy*e,r.vy+=46*e,r.life-=e*2.4,r.life<=0&&this.sparks.splice(i,1)}}render(){let a=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(124*a)||this.canvas.height!==Math.round(128*a))&&(this.canvas.width=Math.round(124*a),this.canvas.height=Math.round(128*a));let t=this.ctx;t.setTransform(a,0,0,a,0,0),t.clearRect(0,0,124,128);let n=124/2,i=13,r=64,l=115,d=34,c=3.4,h=J(this.currentPct/100,0,1),u=1-h,m=it(this.currentPct),w=.75+Math.sin(this.phase)*.25,f=()=>{t.beginPath(),t.moveTo(n-d,i),t.lineTo(n+d,i),t.bezierCurveTo(n+d,i+24,n+c,r-13,n+c,r),t.lineTo(n-c,r),t.bezierCurveTo(n-c,r-13,n-d,i+24,n-d,i),t.closePath()},b=()=>{t.beginPath(),t.moveTo(n-c,r),t.lineTo(n+c,r),t.bezierCurveTo(n+c,r+13,n+d,l-24,n+d,l),t.lineTo(n-d,l),t.bezierCurveTo(n-d,l-24,n-c,r+13,n-c,r),t.closePath()},$=t.createRadialGradient(n,l-6,4,n,l-4,38);$.addColorStop(0,m.glow),$.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=.55+w*.35,t.fillStyle=$,t.beginPath(),t.ellipse(n,l-2,34,10,0,0,Math.PI*2),t.fill(),t.restore();let p=this.isDark?"rgba(255,255,255,0.045)":"rgba(241,245,249,0.72)";if(f(),t.fillStyle=p,t.fill(),b(),t.fillStyle=p,t.fill(),u>.01){t.save(),f(),t.clip();let v=Math.pow(u,.72)*(r-i-4),S=r-v,B=t.createLinearGradient(n,S,n,r);B.addColorStop(0,this.isDark?"rgba(148,163,184,0.44)":"rgba(148,163,184,0.52)"),B.addColorStop(1,this.isDark?"rgba(100,116,139,0.22)":"rgba(100,116,139,0.26)"),t.beginPath(),t.moveTo(n-d,S),t.quadraticCurveTo(n,S+3.5+Math.sin(this.phase)*.6,n+d,S),t.lineTo(n+d,r),t.lineTo(n-d,r),t.closePath(),t.fillStyle=B,t.fill(),t.restore()}if(t.save(),b(),t.clip(),h>.01){let v=Math.sqrt(h)*(l-r-4),S=l-v,B=l-v*.56,N=t.createLinearGradient(n,S,n,l);N.addColorStop(0,m.light),N.addColorStop(.48,m.mid),N.addColorStop(1,m.deep),t.beginPath(),t.moveTo(n-d-2,l+2),t.lineTo(n-d-2,B),t.quadraticCurveTo(n,S-4,n+d+2,B),t.lineTo(n+d+2,l+2),t.closePath(),t.fillStyle=N,t.fill(),t.beginPath(),t.moveTo(n-14,B+1),t.quadraticCurveTo(n,S-2,n+14,B+1),t.strokeStyle=m.rim,t.globalAlpha=.48+w*.32,t.lineWidth=1.4,t.stroke(),t.globalAlpha=1}if(h<.99){let v=l-Math.sqrt(h)*(l-r-6);t.strokeStyle=m.light,t.globalAlpha=.36+w*.16,t.lineWidth=1.2,t.beginPath(),t.moveTo(n,r),t.lineTo(n,v),t.stroke(),t.globalAlpha=1;for(let S of this.grains)t.beginPath(),t.arc(n+S.xOff,S.y,S.r,0,Math.PI*2),t.fillStyle=m.rim,t.globalAlpha=S.alpha,t.fill();for(let S of this.sparks)t.beginPath(),t.arc(S.x,S.y,S.r,0,Math.PI*2),t.fillStyle=m.rim,t.globalAlpha=J(S.life,0,1)*.85,t.fill();t.globalAlpha=1}t.restore();let g=this.isDark?"rgba(255,255,255,0.24)":"rgba(100,116,139,0.38)";f(),t.strokeStyle=g,t.lineWidth=1.3,t.stroke(),b(),t.stroke();let x=t.createLinearGradient(n-d-5,0,n+d+5,0);this.isDark?(x.addColorStop(0,"#475569"),x.addColorStop(.5,"#cbd5e1"),x.addColorStop(1,"#475569")):(x.addColorStop(0,"#94a3b8"),x.addColorStop(.5,"#e2e8f0"),x.addColorStop(1,"#94a3b8")),t.fillStyle=x,t.beginPath(),t.roundRect(n-d-4,i-4,(d+4)*2,4,2),t.roundRect(n-d-4,l,(d+4)*2,4,2),t.fill(),t.beginPath(),t.roundRect(n-22,r-10,44,20,10),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.86)":"rgba(255, 255, 255, 0.92)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 11px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,n,r+.5)}};function ne(o){let e=J(o.pct,0,100),s=Math.round(e),a=it(e),t=o.categories,n=o.maxTokens||1,i=[];if(t.length>0&&s>0)for(let d of t){let c=Math.max(1,Math.round(d.tokens/n*100));for(let h=0;h<c&&i.length<s;h++)i.push(`${d.label} \xB7 ${Dt(d.tokens)} (${d.percent}%)`)}for(;i.length<s;)i.push(`\u5DF2\u5360\u7528 ${Math.round(e)}%`);let r=o.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-grid-box" title="10\xD710 \u5149\u5B66\u6676\u683C \xB7 \u6BCF\u683C\u4EE3\u8868 1% \u4E0A\u4E0B\u6587">
      <div class="cviz-grid-10">${Array.from({length:100},(d,c)=>{let h=c<s,u=h&&c===s-1,m=Math.floor(c/10),w=c%10,f=s>1?c/(s-1):.5,b=h?Ht(a,f):r,$=h?i[c]:`\u7A7A\u95F2\u683C #${c+1}`,p=((m+w)*.14).toFixed(2),g=h&&o.animated?u?`box-shadow:0 0 7px ${a.light};`:`animation-delay:${p}s;`:"";return`<span class="${h?u?"cviz-cell is-tip":o.animated?"cviz-cell is-wave":"cviz-cell":"cviz-cell"}" style="background:${b};${g}" title="${Gt($)}"></span>`}).join("")}</div>
      <div class="cviz-mini-foot">
        <span style="color:${a.accent};font-weight:700;">${Math.round(e)}%</span>
        <span>${s}/100 \u683C</span>
      </div>
    </div>
  `}function mt(o,e,s,a){let t=(a-90)*Math.PI/180;return{x:o+s*Math.cos(t),y:e+s*Math.sin(t)}}function $t(o,e,s,a,t){let n=mt(o,e,s,a),i=mt(o,e,s,t),l=t-a>180?1:0;return`M ${n.x.toFixed(2)} ${n.y.toFixed(2)} A ${s} ${s} 0 ${l} 1 ${i.x.toFixed(2)} ${i.y.toFixed(2)}`}function ie(o){let e=J(o.pct,0,100),s=it(e),a=64,t=68,n=48,i=-120,r=240,l=i+e/100*r,d=o.isDark?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)",c=o.isDark?"rgba(255,255,255,0.22)":"rgba(15,23,42,0.22)",h=o.isDark?"#f8fafc":"#0f172a",u=o.isDark?"#989fae":"#64748b",m=Array.from({length:21},($,p)=>{let g=i+p/20*r,x=p%5===0||p===12||p===16,v=mt(a,t,n-(x?10.5:7.5),g),S=mt(a,t,n-5,g),B=p===16?"#fb7185":p===12?"#fbbf24":c;return`<line x1="${v.x.toFixed(1)}" y1="${v.y.toFixed(1)}" x2="${S.x.toFixed(1)}" y2="${S.y.toFixed(1)}" stroke="${B}" stroke-width="${x?1.4:.85}" stroke-linecap="round" />`}).join(""),w=Math.max(i+2,l),f=$t(a,t,n,i,w),b=mt(a,t,n,w);return`
    <svg class="cviz-svg" viewBox="0 0 128 124" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${s.deep}" />
          <stop offset="55%" stop-color="${s.mid}" />
          <stop offset="100%" stop-color="${s.light}" />
        </linearGradient>
      </defs>
      <path d="${$t(a,t,n,i,i+r)}" fill="none" stroke="${d}" stroke-width="8.5" stroke-linecap="round" />
      <path d="${$t(a,t,n,i+r*.6,i+r*.8)}" fill="none" stroke="rgba(245,158,11,0.22)" stroke-width="8.5" />
      <path d="${$t(a,t,n,i+r*.8,i+r)}" fill="none" stroke="rgba(244,63,94,0.26)" stroke-width="8.5" stroke-linecap="round" />
      ${m}
      ${e>.5?`<path d="${f}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="8.5" stroke-linecap="round" />`:""}
      ${e>2&&o.animated?`<path class="cviz-arc-flow" d="${f}" fill="none" stroke="${s.rim}" stroke-width="3" stroke-linecap="round" opacity="0.65" />`:""}
      ${e>.5?`${o.animated?`<circle class="cviz-knob-ping" cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="5" fill="none" stroke="${s.light}" stroke-width="1.6" />`:""}
             <circle cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="4.8" fill="${s.rim}" stroke="${s.mid}" stroke-width="2" />`:""}
      <text x="${a}" y="${t+2}" text-anchor="middle" fill="${h}" font-size="20" font-weight="700">${Math.round(e)}%</text>
      <text x="${a}" y="${t+18}" text-anchor="middle" fill="${s.accent}" font-size="9.5" font-weight="600">${s.statusText}</text>
      <text x="22" y="112" text-anchor="middle" fill="${u}" font-size="8.5">0</text>
      <text x="106" y="112" text-anchor="middle" fill="${u}" font-size="8.5">100</text>
    </svg>
  `}function re(o){let e=J(o.pct,0,100),s=12,a=Math.round(e/100*s),t=it(e),n=o.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-prism-wrap" title="12 \u8282\u540C\u8272\u7CFB\u5149\u5B66\u68F1\u955C\u6301\u7EED\u5145\u80FD\u67F1">
      <div class="cviz-prism-col">${Array.from({length:s},(r,l)=>{let d=s-1-l,c=d<a,h=c&&d===a-1,u=s>1?d/(s-1):.5,m=Ht(t,u),w=(d*.13).toFixed(2),f=c?`background:linear-gradient(90deg, ${m}, ${Lt(m,t.rim,.25)});box-shadow:inset 0 1px 0 rgba(255,255,255,0.42)${h?`, 0 0 9px ${t.mid}`:""};${o.animated?`animation-delay:${w}s;`:""}`:`background:${n};`;return`<div class="${c?h&&o.animated?"cviz-prism-seg is-top-glow":o.animated?"cviz-prism-seg is-charge":"cviz-prism-seg":"cviz-prism-seg"}" style="${f}"></div>`}).join("")}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${t.accent};">${Math.round(e)}%</span>
        <span>0%</span>
      </div>
    </div>
  `}function le(o){let e=J(o.pct,0,100),s=J(o.cacheHitRate,0,100),a=it(e),t=64,n=64,i=49,r=35,l=2*Math.PI*i,d=2*Math.PI*r,c=o.isDark?"rgba(255,255,255,0.09)":"rgba(15,23,42,0.08)",h=o.isDark?"#f8fafc":"#0f172a",u=o.isDark?"#989fae":"#64748b",m="",w=o.categories;if(w.length>0&&o.maxTokens>0){let p=0,g=w.filter(x=>x.tokens>0);m=g.map((x,v)=>{let S=J(x.tokens/o.maxTokens,0,1-p);if(S<=.003)return"";let B=Math.max(2,S*l-(g.length>1?1.8:0)),N=-p*l;p+=S;let F=g.length>1?v/(g.length-1):.5,K=Ht(a,.15+F*.75);return`<circle cx="${t}" cy="${n}" r="${i}" fill="none" stroke="${K}" stroke-width="8.5" stroke-dasharray="${B.toFixed(2)} ${(l-B).toFixed(2)}" stroke-dashoffset="${N.toFixed(2)}" transform="rotate(-90 ${t} ${n})"><title>${Gt(x.label)}: ${Dt(x.tokens)} (${x.percent}%)</title></circle>`}).join("")}else if(e>0){let p=e/100*l;m=`<circle cx="${t}" cy="${n}" r="${i}" fill="none" stroke="${a.mid}" stroke-width="8.5" stroke-linecap="round" stroke-dasharray="${p.toFixed(2)} ${(l-p).toFixed(2)}" transform="rotate(-90 ${t} ${n})" />`}let f=s/100*d,b=e/100*360,$=mt(t,n,i,b);return`
    <svg class="cviz-svg" viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="${t}" cy="${n}" r="${i}" fill="none" stroke="${c}" stroke-width="8.5" />
      ${m}
      ${o.animated?`<g class="cviz-orbit-spin" style="transform-origin:${t}px ${n}px;">
               <circle cx="${t}" cy="${n}" r="${i}" fill="none" stroke="${a.rim}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="22 ${(l-22).toFixed(1)}" opacity="0.62" />
             </g>`:""}
      ${e>1&&o.animated?`<circle class="cviz-knob-ping" cx="${$.x.toFixed(1)}" cy="${$.y.toFixed(1)}" r="4.5" fill="none" stroke="${a.light}" stroke-width="1.4" />`:""}
      <circle cx="${t}" cy="${n}" r="${r}" fill="none" stroke="${c}" stroke-width="5.5" />
      ${s>0?`<circle class="${o.animated?"cviz-ring-breathe":""}" cx="${t}" cy="${n}" r="${r}" fill="none" stroke="${a.light}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${f.toFixed(2)} ${(d-f).toFixed(2)}" transform="rotate(-90 ${t} ${n})" opacity="0.72" />`:""}
      <text x="${t}" y="${n-1}" text-anchor="middle" fill="${h}" font-size="17" font-weight="700">${Math.round(e)}%</text>
      <text x="${t}" y="${n+14}" text-anchor="middle" fill="${a.accent}" font-size="9" font-weight="600">\u7F13\u5B58 ${Math.round(s)}%</text>
      <text x="${t}" y="${n+25}" text-anchor="middle" fill="${u}" font-size="8">\u5916\u5360 / \u5185\u7F13</text>
    </svg>
  `}var wt=class{constructor(e,s){this.container=e;this.style=s}style;vial=null;orb=null;hourglass=null;lastData=null;getStyle(){return this.style}setStyle(e,s){e!==this.style&&(this.teardownActive(),this.style=e);let a=s??this.lastData;a&&this.update(a)}update(e){if(this.lastData=e,this.style==="vial"){if(this.vial)this.vial.setTheme(e.isDark);else{this.container.innerHTML='<canvas class="cviz-vial-canvas" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>';let s=this.container.querySelector("canvas");s&&(this.vial=new yt(s,{isDark:e.isDark}))}this.vial?.setPercent(e.pct,e.animated);return}if(this.style==="orb"){if(!this.orb){this.container.innerHTML='<canvas class="cviz-orb-canvas" title="\u79FB\u52A8\u9F20\u6807\u6643\u52A8\u6C34\u6676\u7403\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6D41\u4F53\u6CE2"></canvas>';let s=this.container.querySelector("canvas");s&&(this.orb=new Et(s,e.isDark))}this.orb?.update(e.pct,e.isDark,e.animated);return}if(this.style==="hourglass"){if(!this.hourglass){this.container.innerHTML='<canvas class="cviz-hg-canvas" title="\u6298\u5149\u6C99\u6F0F\uFF1A\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\uFF0C\u4E0B\u8154\u6301\u7EED\u6D41\u6C99"></canvas>';let s=this.container.querySelector("canvas");s&&(this.hourglass=new Pt(s,e.isDark))}this.hourglass?.update(e.pct,e.isDark,e.animated);return}this.teardownActive(),this.style==="grid"?this.container.innerHTML=ne(e):this.style==="gauge"?this.container.innerHTML=ie(e):this.style==="prism"?this.container.innerHTML=re(e):this.style==="rings"&&(this.container.innerHTML=le(e))}destroy(){this.teardownActive(),this.container.innerHTML=""}teardownActive(){this.vial&&(this.vial.destroy(),this.vial=null),this.orb&&(this.orb.destroy(),this.orb=null),this.hourglass&&(this.hourglass.destroy(),this.hourglass=null)}};function Ot(o){let e=o?"#989fae":"#64748b",s=o?"rgba(255,255,255,0.08)":"rgba(148,163,184,0.22)";return`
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
      background: ${o?"rgba(0,0,0,0.26)":"rgba(241,245,249,0.9)"};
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
      background: ${o?"rgba(0,0,0,0.28)":"rgba(241,245,249,0.92)"};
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
  `}var gt=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],Vt=[{symbol:"H",tone:"mint",color:"#3cc69e",accent:"#7be8c7",displayName:"Hydrogen \xB7 Flash Lite",matchRegex:/flash[-_\s]?lite|hydrogen/i},{symbol:"He",tone:"mint",color:"#22d3ee",accent:"#7dd3fc",displayName:"Helium \xB7 \u8F7B\u5FEB\u6A21\u578B",matchRegex:/helium|2\.5.*flash/i},{symbol:"C",tone:"violet",color:"#a46ff2",accent:"#d2b4ff",displayName:"Carbon \xB7 Claude \u7CFB\u5217",matchRegex:/claude|sonnet|opus/i},{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Neon \xB7 Gemini 4 Pro / Neon",matchRegex:/neon|gemini.*pro/i},{symbol:"Ar",tone:"mint",color:"#3cc69e",accent:"#7be8c7",displayName:"Argon \xB7 Gemini 4 Flash / Argon",matchRegex:/argon|flash/i},{symbol:"Kr",tone:"violet",color:"#a478f0",accent:"#cfb6ff",displayName:"Krypton \xB7 \u9AD8\u9636\u63A8\u7406",matchRegex:/krypton|opus|thinking/i},{symbol:"Xe",tone:"amber",color:"#f4c86a",accent:"#fae0a0",displayName:"Xenon \xB7 GPT / \u7B2C\u4E09\u65B9",matchRegex:/gpt|o3|o4|xenon/i}],Mt=new Set(Vt.map(o=>o.symbol)),dt=new Map(Vt.map(o=>[o.symbol,o])),zt=new Set(["Li","Na","K","Rb","Cs","Fr"]),Bt=new Set(["F","Cl","Br","I","At","Ts"]),ce=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),Wt=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),jt=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),de=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function pe(o){return Wt.has(o)?"radioactive":Mt.has(o)?"core":zt.has(o)?"alkali":Bt.has(o)?"halogen":ce.has(o)?"noble":jt.has(o)?"metal":"other"}var ft=de.map(([o,e,s,a,t,n,i,r,l])=>({z:o,symbol:e,zhName:s,enName:a,mass:t,row:n,col:i,family:pe(e),familyLabel:r,intro:l,radioactive:Wt.has(e),heavy:jt.has(e)}));var St=class{constructor(e,s){this.callbacks=s;e.innerHTML=`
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
                  ${gt.map(t=>`<button type="button" class="mlab-heat-btn ${t.id==="low"?"is-active":""}" data-heat="${t.id}" title="${t.desc}">${t.label}</button>`).join("")}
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
    `,this.panelEl=e.querySelector(".mlab-panel"),this.badgeBtnEl=e.querySelector(".mlab-active-pill"),this.stabilityPillEl=e.querySelector(".mlab-stability-pill"),this.recessTitleEl=e.querySelector(".mlab-recess-brand"),this.recessSubEl=e.querySelector(".mlab-recess-sub"),this.bioCardEl=e.querySelector(".mlab-bio-card"),this.slotsEl=e.querySelector(".mlab-slots-row"),this.brewBtnEl=e.querySelector(".mlab-brew-btn"),this.toastEl=e.querySelector(".mlab-birth-toast"),this.flaskSlotEl=e.querySelector(".mlab-flask-slot");let a=e.querySelector(".mlab-flask-mount");this.flask=new xt(a,"mlab"),this.buildGrid(),this.renderSlots(),this.bindControls()}models=[];modelBySymbol=new Map;slots=[];heat="low";brewing=!1;activeBadgeSymbol="H";activeModelTitle="Hydrogen";flask=null;vialAnimated=!0;cellByCoord=new Map;panelEl;badgeBtnEl;recessTitleEl;recessSubEl;bioCardEl;slotsEl;brewBtnEl;toastEl;stabilityPillEl;flaskSlotEl;setAnimated(e){this.vialAnimated=e,this.flask?.setAnimated(e)}setModels(e){this.models=e,this.modelBySymbol.clear();for(let[s,a]of dt.entries()){let t=e.find(n=>a.matchRegex.test(`${n.label} ${n.modelId}`));t&&this.modelBySymbol.set(s,t)}this.refreshElementBadges()}destroy(){this.flask?.destroy()}evaluateStability(){let e=this.slots.length;if(e===0)return{unstable:!1,level:"calm",reason:"\u7A33\u5B9A"};let s=this.slots.filter(d=>d.radioactive).length,a=this.slots.filter(d=>!Mt.has(d.symbol)).length,t=this.slots.some(d=>zt.has(d.symbol)),n=this.slots.some(d=>Bt.has(d.symbol)||d.symbol==="H"||d.symbol==="O"),i=new Set(this.slots.map(d=>d.symbol)).size,r=new Set(this.slots.map(d=>d.family)).size,l=this.heat==="high"||this.heat==="xhigh";return s>=2||s>=1&&l&&e>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:t&&n?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u4E0E\u5364\u7D20/\u6C22\u6C27\u5267\u70C8\u653E\u70ED"}:a>=3||e>=4&&i>=3&&a>=2?{unstable:!0,level:"critical",reason:"\u6DF7\u6742\u5143\u7D20\u6676\u683C\u574D\u584C"}:e>=4&&r>=3?{unstable:!0,level:"critical",reason:"\u591A\u65CF\u5143\u7D20\u4EA4\u53C9\u5931\u7A33"}:a>=2||s===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3 \xB7 \u518D\u6DFB\u5F02\u65CF\u5143\u7D20\u5C06\u5931\u7A33"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let e=this.evaluateStability();return this.panelEl.dataset.stability=e.level,this.brewBtnEl.classList.toggle("is-danger",e.unstable),this.brewing||(this.brewBtnEl.textContent=e.unstable?"Brew \u26A1":"Brew"),this.stabilityPillEl.className=`mlab-stability-pill is-${e.level}`,this.stabilityPillEl.textContent=e.level==="critical"?`\u26A0 \u5931\u7A33\uFF1A${e.reason}`:`\u72B6\u6001\uFF1A${e.reason}`,e}buildGrid(){let e=this.panelEl.querySelector(".mlab-main-grid"),s=this.panelEl.querySelector(".mlab-f-grid");for(let a of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let t=document.createElement("div");t.className="mlab-range-marker",t.style.gridRow=String(a.row),t.style.gridColumn=String(a.col),t.textContent=a.text,e.appendChild(t)}for(let a of ft){let t=document.createElement("button");t.type="button",t.className="mlab-cell",t.dataset.symbol=a.symbol,t.textContent=a.symbol;let n=dt.get(a.symbol);n&&(a.symbol==="H"||a.symbol==="C"||a.symbol==="Ar"||a.symbol==="Ne"||a.symbol==="Kr")?t.classList.add("is-featured",`tone-${n.tone}`):a.radioactive&&t.classList.add("is-radioactive"),a.row<=7?(t.style.gridRow=String(a.row),t.style.gridColumn=String(a.col),e.appendChild(t)):(t.style.gridRow=String(a.row-7),t.style.gridColumn=String(a.col),s.appendChild(t)),this.cellByCoord.set(`${a.row}:${a.col}`,t),t.addEventListener("mouseenter",()=>this.onHoverElement(a)),t.addEventListener("focus",()=>this.onHoverElement(a)),t.addEventListener("click",()=>this.onPickElement(a,t))}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1;let a=this.evaluateStability();a.level==="critical"?(this.recessTitleEl.textContent="\u26A1 \u8B66\u544A\uFF1A\u914D\u65B9\u5931\u7A33",this.recessSubEl.textContent=`${a.reason} \xB7 \u70B9\u51FB Brew \u26A1 \u5C06\u5F15\u7206\u5B9E\u9A8C\u53F0\uFF01`):(this.recessTitleEl.textContent="Gemini 4",this.recessSubEl.textContent=this.models.length>0?`\u5DF2\u540C\u6B65\u672C\u673A ${this.models.length} \u4E2A\u6A21\u578B \xB7 \u9F20\u6807\u6ED1\u8FC7\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1`:"\u9F20\u6807\u6ED1\u8FC7\u4EFB\u610F\u5143\u7D20\u67E5\u770B\u767E\u79D1\u4ECB\u7ECD \xB7 \u4E71\u9009\u591A\u9897\u70B9 Brew \u5F15\u7206")})}refreshElementBadges(){for(let e of this.panelEl.querySelectorAll(".mlab-cell")){let s=e.dataset.symbol||"",a=this.modelBySymbol.get(s),t=ft.find(n=>n.symbol===s);if(a&&t){let n=a.remainingPercent!==null?`${a.remainingPercent}%`:"\u672A\u77E5";e.title=`${t.zhName} (${s}) \u2192 ${a.label} (\u5269\u4F59 ${n})`}else t&&(e.title=`#${t.z} ${t.zhName} (${t.enName})`)}this.recessSubEl.textContent=this.models.length>0?`\u5DF2\u540C\u6B65\u672C\u673A ${this.models.length} \u4E2A\u6A21\u578B \xB7 \u9F20\u6807\u6ED1\u8FC7\u5143\u7D20\u67E5\u770B\u4E2D\u6587\u767E\u79D1`:"\u70B9\u51FB\u4EFB\u610F\u5143\u7D20\u6295\u6599\u81F3\u4E0B\u65B9\u70E7\u74F6"}onHoverElement(e){let s=dt.get(e.symbol),a=this.modelBySymbol.get(e.symbol),t=e.radioactive?"tone-radio":s?`tone-${s.tone}`:"tone-neutral",n=a?`<div class="mlab-bio-quota">\u7ED1\u5B9A\u6A21\u578B\uFF1A<strong>${a.label}</strong> \xB7 \u5269\u4F59 <span class="mono">${a.remainingPercent!==null?`${a.remainingPercent}%`:"\u672A\u77E5"}</span></div>`:s?`<div class="mlab-bio-quota">\u63A8\u8350\u6838\u5FC3\u5143\u7D20\uFF1A${s.displayName}</div>`:"";this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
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
        ${n}
      </div>
    `}triggerGridRipple(e){if(this.vialAnimated)for(let s of ft){if(s.symbol===e.symbol)continue;let a=Math.hypot(s.row-e.row,s.col-e.col);if(a>3.2)continue;let t=this.cellByCoord.get(`${s.row}:${s.col}`);if(!t)continue;let n=Math.round(a*40);window.setTimeout(()=>{t.classList.add("is-ripple-pulse"),window.setTimeout(()=>t.classList.remove("is-ripple-pulse"),280)},n)}}onPickElement(e,s){if(this.brewing)return;this.slots.length>=5&&this.slots.shift(),this.slots.push(e),s.classList.add("is-picked-flash"),window.setTimeout(()=>s.classList.remove("is-picked-flash"),240),this.triggerGridRipple(e);let a=dt.get(e.symbol),t=e.radioactive?"#c8c946":e.family==="alkali"?"#fb7185":e.family==="halogen"?"#38bdf8":a?.color||"#8aa4d6";this.vialAnimated?this.launchParabolaDrop(s,e.symbol,t,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.updateStabilityUi()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let e=ft.filter(a=>!Mt.has(a.symbol)),s=[];for(let a=0;a<5;a++)s.push(e[Math.floor(Math.random()*e.length)]);s.forEach((a,t)=>{window.setTimeout(()=>{if(this.brewing)return;let n=this.cellByCoord.get(`${a.row}:${a.col}`);n&&this.onPickElement(a,n)},t*95)})}launchParabolaDrop(e,s,a,t){if(!this.flask){t();return}let n=e.getBoundingClientRect(),i=n.left+n.width/2,r=n.top+n.height/2,l=this.flask.getMouthClientPoint(),d=l.x,c=l.y,h=document.createElement("div");h.className="mlab-fly-drop",h.textContent=s,h.style.left=`${i}px`,h.style.top=`${r}px`,h.style.setProperty("--drop-color",a),document.body.appendChild(h);let u=performance.now(),m=360,w=(i+d)*.5,f=Math.min(r,c)-48,b=$=>{let p=Math.min(1,($-u)/m);if(p<.24){let g=p/.24;h.style.transform=`translate(-50%, -50%) scale(${1+g*.18}) rotate(${g*14}deg)`,h.style.borderRadius="6px"}else{let g=(p-.24)/.76,x=1-Math.pow(1-g,2.2),v=1-x,S=v*v*i+2*v*x*w+x*x*d,B=v*v*r+2*v*x*f+x*x*c;h.style.left=`${S}px`,h.style.top=`${B}px`,h.style.transform=`translate(-50%, -50%) scale(${1.18-x*.72})`,h.style.borderRadius=`${6+x*20}px`,x>.35&&(h.textContent="")}p<1?requestAnimationFrame(b):(h.remove(),t())};requestAnimationFrame(b)}syncFlaskFromSlots(e){let s=this.slots.length,a=this.evaluateStability(),t=s===0?.14:Math.min(.78,.16+s*.115),n="#3cc69e",i="#7be8c7";if(a.level==="critical")n="#d9c638",i="#f7fa8c";else if(a.level==="volatile")n="#f59e0b",i="#fde68a";else if(this.heat==="xhigh"&&s===0)n="#c084fc",i="#f0abfc";else if(s>0){let r=dt.get(this.slots[s-1].symbol);n=r?.color||"#6e8ec8",i=r?.accent||"#a4c2f4"}this.flask?.update({level:t,color:n,accentColor:i,agitation:a.level==="critical"?.68:this.heat==="xhigh"?.42:a.level==="volatile"?.35:.14,bubbleRate:a.level==="critical"?.88:this.heat==="xhigh"?.58:a.level==="volatile"?.45:.16,steamRate:a.level==="critical"?.75:this.heat==="xhigh"?.45:a.level==="volatile"?.25:0},e?.8:0),e&&this.flask?.splash(.85)}renderSlots(){let e=[];for(let s=0;s<5;s++){let a=this.slots[s];if(!a)e.push('<div class="mlab-slot is-empty"></div>');else{let t=dt.get(a.symbol),n=a.radioactive?"tone-radio":t?`tone-${t.tone}`:a.family==="alkali"?"tone-coral":"tone-neutral";e.push(`<button type="button" class="mlab-slot is-filled ${n}" data-slot-idx="${s}" title="\u70B9\u51FB\u79FB\u9664 ${a.zhName} (${a.symbol})">${a.symbol}</button>`)}}this.slotsEl.innerHTML=e.join("");for(let s of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))s.addEventListener("click",()=>{if(this.brewing)return;let a=Number(s.dataset.slotIdx);Number.isInteger(a)&&(this.slots.splice(a,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi())})}bindControls(){let e=this.panelEl.querySelectorAll(".mlab-heat-btn");for(let s of e)s.addEventListener("click",()=>{if(this.brewing)return;let a=s.dataset.heat||"low";this.heat=a,this.panelEl.dataset.heat=a,this.brewBtnEl.dataset.heat=a,this.flaskSlotEl.dataset.heat=a;for(let t of e)t.classList.toggle("is-active",t.dataset.heat===a);this.syncFlaskFromSlots(!1),this.updateStabilityUi()});this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew()})}resolveBrewOutcome(){let e=this.evaluateStability();if(e.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u7D27\u6025\u91CD\u7F6E \xB7 Hydrogen",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:e.reason};let s=this.slots.map(n=>n.symbol),a=this.heat==="high"||this.heat==="xhigh";if(s.includes("Kr")||s.includes("Ar")&&a){let n=this.modelBySymbol.get("Kr")||this.modelBySymbol.get("C");return{symbol:"Kr",name:n?.label||"Gemini 4 Krypton",tone:"violet",color:"#a07df2",accent:"#d0bcff",matchedModel:n}}if(s.includes("C")||s.includes("Ne")){let n=this.modelBySymbol.get(s.includes("C")?"C":"Ne")||this.modelBySymbol.get("Ne");return{symbol:s.includes("C")?"C":"Ne",name:n?.label||"Gemini 4 Neon",tone:s.includes("C")?"violet":"coral",color:s.includes("C")?"#a46ff2":"#de663e",accent:s.includes("C")?"#d2b4ff":"#f7a588",matchedModel:n}}if(s.includes("Xe")){let n=this.modelBySymbol.get("Xe");return{symbol:"Xe",name:n?.label||"Xenon \xB7 3P Pool",tone:"amber",color:"#e6b85c",accent:"#fae0a0",matchedModel:n}}let t=this.modelBySymbol.get(a?"Ne":"Ar")||this.modelBySymbol.get("H");return{symbol:a?"Ne":"Ar",name:t?.label||(a?"Gemini 4 Neon":"Gemini 4 Argon"),tone:a?"coral":"mint",color:a?"#de663e":"#3cc69e",accent:a?"#f7a588":"#7be8c7",matchedModel:t}}runBrew(){this.brewing=!0;let e=this.resolveBrewOutcome(),s=this.heat==="xhigh",a=this.heat==="high"||s;this.brewBtnEl.textContent=e.explosive?"Overloading!!":"Brewing...",this.brewBtnEl.classList.add("is-brewing"),e.explosive&&this.panelEl.classList.add("is-overload-shake"),this.flask?.update({level:Math.max(.48,Math.min(.78,.3+this.slots.length*.095)),color:e.explosive?"#ef4444":s?"#c084fc":a?"#88b3e8":"#e57a96",accentColor:e.explosive?"#facc15":s?"#f5d0fe":a?"#c2dcff":"#f8b4c7",agitation:e.explosive?1:s?.98:a?.9:.48,bubbleRate:e.explosive||s?1:a?.92:.62,steamRate:e.explosive?1:s?.96:a?.86:.14},1);let t=e.explosive?900:1300;window.setTimeout(()=>{if(e.explosive){this.panelEl.classList.remove("is-overload-shake"),this.triggerExplosiveReset(e.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94");return}this.brewing=!1,this.brewBtnEl.textContent="Brew",this.brewBtnEl.classList.remove("is-brewing"),this.flask?.update({color:e.color,accentColor:e.accent,agitation:.12,bubbleRate:.18,steamRate:0}),this.activeBadgeSymbol=e.symbol,this.activeModelTitle=e.name,this.updateActivePill(),this.showBirthToast(e),this.vialAnimated&&this.launchPrismSparkles(e.color,e.accent),this.callbacks?.onModelPicked?.(e.name,this.heat,e.symbol)},t)}launchPrismSparkles(e,s){let a=this.flask?.getMouthClientPoint();if(!a)return;let t=document.createElement("canvas");t.className="mlab-boom-canvas";let n=Math.min(2,window.devicePixelRatio||1);t.width=Math.round(window.innerWidth*n),t.height=Math.round(window.innerHeight*n),document.body.appendChild(t);let i=t.getContext("2d");if(!i){t.remove();return}let r=[e,s,"#ffffff","#38bdf8","#c084fc"],l=Array.from({length:34},()=>{let u=-Math.PI*.15-Math.random()*Math.PI*.7,m=120+Math.random()*260;return{x:a.x+(Math.random()-.5)*18,y:a.y,vx:Math.cos(u)*m,vy:Math.sin(u)*m-40,size:2.2+Math.random()*3.5,color:r[Math.floor(Math.random()*r.length)],life:1}}),d=performance.now(),c=d,h=u=>{let m=Math.min(.05,(u-c)/1e3);c=u,i.save(),i.scale(n,n),i.clearRect(0,0,window.innerWidth,window.innerHeight);let w=0;for(let f of l)f.vy+=420*m,f.x+=f.vx*m,f.y+=f.vy*m,f.life-=1.05*m,!(f.life<=0)&&(w++,i.globalAlpha=Math.max(0,f.life),i.fillStyle=f.color,i.beginPath(),i.arc(f.x,f.y,f.size*f.life,0,Math.PI*2),i.fill());i.restore(),w>0&&u-d<1400?requestAnimationFrame(h):t.remove()};requestAnimationFrame(h)}updateActivePill(){let e=this.badgeBtnEl.querySelector(".mlab-pill-sym"),s=this.badgeBtnEl.querySelector(".mlab-pill-name");e&&(e.textContent=this.activeBadgeSymbol),s&&(s.textContent=this.activeModelTitle)}showBirthToast(e,s){let a=gt.find(i=>i.id===this.heat)?.label||this.heat,t=e.matchedModel?.remainingPercent,n=s||(t!=null?`\u672C\u673A\u5B9E\u65F6\u5269\u4F59 ${t}% \xB7 \u529B\u5EA6\uFF1A${a}`:`\u63A8\u7406\u529B\u5EA6\uFF1A${a}`);this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${e.tone}">${e.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${e.name}</div>
        <div class="mlab-toast-sub">${n}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},280)},2600)}triggerExplosiveReset(e){let s=this.panelEl.getBoundingClientRect(),a=[],t=s.left+s.width*.5,n=s.top+s.height*.58;for(let f of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let b=f.getBoundingClientRect();if(b.width===0||b.height===0)continue;let $=b.left+b.width/2-t,p=b.top+b.height/2-n,g=Math.max(18,Math.hypot($,p)),x=380+Math.random()*620;a.push({x:b.left,y:b.top,w:b.width,h:b.height,vx:$/g*x+(Math.random()-.5)*240,vy:p/g*x-260-Math.random()*280,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(f).backgroundColor||"#22242b",text:(f.textContent||"").trim().slice(0,6)})}let i=Array.from({length:72},()=>{let f=Math.random()*Math.PI*2,b=220+Math.random()*760;return{x:t,y:n,vx:Math.cos(f)*b,vy:Math.sin(f)*b-140,life:.7+Math.random()*.7,color:Math.random()>.4?"#fde047":"#fb7185"}}),r=Array.from({length:36},()=>({x:t+(Math.random()-.5)*240,y:n+(Math.random()-.5)*110,vx:(Math.random()-.5)*56,vy:-28-Math.random()*60,r:40+Math.random()*82,alpha:.45+Math.random()*.3,warm:Math.random()>.65})),l=document.createElement("canvas");l.className="mlab-boom-canvas";let d=Math.min(2,window.devicePixelRatio||1);l.width=Math.round(window.innerWidth*d),l.height=Math.round(window.innerHeight*d),document.body.appendChild(l);let c=l.getContext("2d");this.panelEl.style.transition="none",this.panelEl.style.opacity="0";let h=performance.now(),u=2650,m=h,w=f=>{let b=f-h,$=Math.min(.05,(f-m)/1e3);if(m=f,c){if(c.save(),c.scale(d,d),c.clearRect(0,0,window.innerWidth,window.innerHeight),b<220){let p=1-b/220,g=c.createRadialGradient(t,n,4,t,n,240);g.addColorStop(0,`rgba(255, 250, 220, ${p*.9})`),g.addColorStop(.5,`rgba(251, 146, 60, ${p*.48})`),g.addColorStop(1,"rgba(251, 146, 60, 0)"),c.fillStyle=g,c.beginPath(),c.arc(t,n,240,0,Math.PI*2),c.fill()}if(b<560){let p=b/560;if(c.beginPath(),c.arc(t,n,24+p*430,0,Math.PI*2),c.strokeStyle=`rgba(250, 204, 21, ${(1-p)*.78})`,c.lineWidth=12*(1-p)+1,c.stroke(),b>70){let g=Math.min(1,(b-70)/490);c.beginPath(),c.arc(t,n,16+g*340,0,Math.PI*2),c.strokeStyle=`rgba(251, 113, 133, ${(1-g)*.55})`,c.lineWidth=6*(1-g)+1,c.stroke()}}for(let p of r){if(p.x+=p.vx*$,p.y+=p.vy*$,p.r+=28*$,p.alpha=Math.max(0,p.alpha-.2*$),p.alpha<=.01)continue;let g=c.createRadialGradient(p.x,p.y,4,p.x,p.y,p.r),x=p.warm&&b<900?"196, 132, 92":"126, 132, 146";g.addColorStop(0,`rgba(${x}, ${p.alpha})`),g.addColorStop(1,"rgba(20, 22, 28, 0)"),c.fillStyle=g,c.beginPath(),c.arc(p.x,p.y,p.r,0,Math.PI*2),c.fill()}for(let p of i)p.vy+=680*$,p.vx*=Math.pow(.45,$),p.x+=p.vx*$,p.y+=p.vy*$,p.life-=$,!(p.life<=0)&&(c.globalAlpha=Math.max(0,Math.min(1,p.life/.8)),c.strokeStyle=p.color,c.lineWidth=2.2,c.beginPath(),c.moveTo(p.x,p.y),c.lineTo(p.x-p.vx*.028,p.y-p.vy*.028),c.stroke());c.globalAlpha=1;for(let p of a){p.vy+=1350*$,p.vx*=Math.pow(.88,$),p.x+=p.vx*$,p.y+=p.vy*$,p.rot+=p.vrot*$,p.tilt+=p.vtilt*$;let g=Math.max(.18,Math.abs(Math.cos(p.tilt)));c.save(),c.translate(p.x+p.w/2,p.y+p.h/2),c.rotate(p.rot),c.scale(1,g),c.fillStyle=p.color,c.strokeStyle="rgba(255,255,255,0.22)",c.lineWidth=1,c.beginPath(),c.roundRect(-p.w/2,-p.h/2,p.w,p.h,6),c.fill(),c.stroke(),p.text&&(c.fillStyle="#f3f4f6",c.font="600 10px system-ui, sans-serif",c.textAlign="center",c.textBaseline="middle",c.fillText(p.text,0,0)),c.restore()}c.restore()}if(b<u)requestAnimationFrame(w);else{l.remove(),this.slots=[],this.heat="low",this.brewing=!1,this.panelEl.dataset.heat="low",this.brewBtnEl.dataset.heat="low",this.flaskSlotEl.dataset.heat="low",this.brewBtnEl.textContent="Brew",this.brewBtnEl.classList.remove("is-brewing","is-danger");for(let p of this.panelEl.querySelectorAll(".mlab-heat-btn"))p.classList.toggle("is-active",p.dataset.heat==="low");this.activeBadgeSymbol="H",this.activeModelTitle="Hydrogen",this.updateActivePill(),this.renderSlots(),this.syncFlaskFromSlots(!1),this.updateStabilityUi(),this.panelEl.style.transition="opacity 360ms ease",this.panelEl.style.opacity="1",this.showBirthToast({symbol:"\u{1F4A5}",name:"\u914D\u65B9\u5931\u7A33\u70B8\u7089 \xB7 \u5DF2\u7D27\u6025\u91CD\u5EFA",tone:"coral",color:"#de663e",accent:"#f7a588"},`\u8BF1\u56E0\uFF1A${e} \xB7 \u81EA\u52A8\u91CD\u7F6E\u4E3A\u5B89\u5168\u6001 Hydrogen`)}};requestAnimationFrame(w)}};var rt=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function V(o){return String(o).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function T(o){let e=Math.abs(o),s=o<0?"-":"";return e>=1e9?`${s}${(e/1e9).toFixed(2)}B`:e>=1e6?`${s}${(e/1e6).toFixed(2)}M`:e>=1e3?`${s}${(e/1e3).toFixed(1)}K`:`${s}${Math.round(e)}`}function ot(o,e=!1){return!Number.isFinite(o)||o<=0?"$0.000":e?o<.001?`$${o.toFixed(4)}`:`$${o.toFixed(3)}`:o<.01?`$${o.toFixed(4)}`:`$${o.toFixed(2)}`}function Ft(o){if(!o||o<=0)return"\u2014";if(o<1e3)return`${Math.round(o)}ms`;let e=o/1e3;return e<10?`\u2248${e.toFixed(1)} \u79D2`:`\u2248${Math.round(e)} \u79D2`}function ct(o){return!o||o<=0?"\u2014":o<1e3?`${Math.round(o)}ms`:`${(o/1e3).toFixed(1)}s`}function Tt(o){if(!o||o<=0)return"\u2014";let e=new Date(o),s=new Date,a=String(e.getHours()).padStart(2,"0"),t=String(e.getMinutes()).padStart(2,"0"),n=String(e.getSeconds()).padStart(2,"0");if(e.getFullYear()===s.getFullYear()&&e.getMonth()===s.getMonth()&&e.getDate()===s.getDate())return`${a}:${t}:${n}`;let r=String(e.getMonth()+1).padStart(2,"0"),l=String(e.getDate()).padStart(2,"0");return`${r}-${l} ${a}:${t}`}function he(o){if(!o)return"";let e=Math.max(0,Date.now()-o);return e<15e3?"\u521A\u521A":e<6e4?`${Math.floor(e/1e3)}\u79D2\u524D`:e<36e5?`${Math.floor(e/6e4)}\u5206\u524D`:`${Math.floor(e/36e5)}\u65F6\u524D`}function Rt(o){return!o||o==="Unknown"?"\u2014":o.replace(/^models\//i,"").trim()}function be(o){if(o<6e4)return`${Math.max(1,Math.round(o/1e3))}\u79D2`;let e=Math.round(o/6e4);if(e<60)return`${e}\u5206\u949F`;let s=Math.floor(e/60),a=e%60;if(s<24)return a>0?`${s}\u5C0F\u65F6${a}\u5206`:`${s}\u5C0F\u65F6`;let t=Math.floor(s/24),n=s%24;return n>0?`${t}\u5929${n}\u5C0F\u65F6`:`${t}\u5929`}function ue(o,e){let s=new Date(o),a=new Date(e),t=i=>String(i).padStart(2,"0");return s.getFullYear()===a.getFullYear()&&s.getMonth()===a.getMonth()&&s.getDate()===a.getDate()?`${t(s.getHours())}:${t(s.getMinutes())} ~ ${t(a.getHours())}:${t(a.getMinutes())}`:`${s.getMonth()+1}/${s.getDate()} ${t(s.getHours())}:${t(s.getMinutes())} ~ ${a.getMonth()+1}/${a.getDate()} ${t(a.getHours())}:${t(a.getMinutes())}`}function me(o,e,s){let a=o?.recentTurns??[];if(a.length===0)return'<div class="cv-empty">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u8F6E\u6B21\u8BB0\u5F55\u540E\u81EA\u52A8\u7ED8\u5236\u8109\u51B2\u8D8B\u52BF</div>';let t=510,n=44,i=4,r=4,l=Math.max(7,Math.min(18,Math.floor((t-i*2-r*(a.length-1))/a.length))),d=a.length*l+(a.length-1)*r,c=Math.max(i,t-i-d),h=a.map(b=>e==="total"?b.usedTokens:Math.abs(b.deltaTokens)),u=Math.max(1,...h),m=a.map((b,$)=>{let p=e==="total"?b.usedTokens:Math.abs(b.deltaTokens),g=Math.max(3.5,Math.round(p/u*(n-10))),x=c+$*(l+r),v=n-3-g,S=e==="delta"&&b.deltaTokens<0,B=$===a.length-1,N=S?"#10b981":B?"#38bdf8":s?"rgba(56, 189, 248, 0.45)":"rgba(14, 165, 233, 0.42)",F=`\u7B2C ${b.idx} \u8F6E \xB7 \u4E0A\u4E0B\u6587 ${T(b.usedTokens)} \xB7 \u53D8\u5316 ${b.deltaTokens>=0?"+":""}${T(b.deltaTokens)}${b.tps?` \xB7 ${b.tps} tok/s`:""}`;return`<rect x="${x.toFixed(1)}" y="${v.toFixed(1)}" width="${l}" height="${g}" rx="2" fill="${N}"><title>${V(F)}</title></rect>`}).join(""),w=a[a.length-1],f=`${w.deltaTokens>=0?"+":""}${T(w.deltaTokens)}`;return`
    <svg class="cv-svg-chart" style="height:44px;" viewBox="0 0 ${t} ${n}" preserveAspectRatio="none">
      <line x1="0" y1="${n-3}" x2="${t}" y2="${n-3}" stroke="${s?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="1" />
      ${m}
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${a.length} \u8F6E\u4E0A\u4E0B\u6587\u8F68\u8FF9</span>
      <span>\u6700\u65B0 #${w.idx}\uFF1A${T(w.usedTokens)}\uFF08\u0394 ${f}\uFF09</span>
    </div>
  `}function ge(o,e,s){let a=(o?.recentTurns??[]).filter(k=>k.tps!==null&&k.tps>0);if(a.length===0)return'<div class="cv-empty">\u7B49\u5F85\u6D41\u5F0F\u751F\u6210\u5B8C\u6210\u540E\u663E\u793A\u5404\u8F6E\u541E\u5410\u8D8B\u52BF</div>';let t=510,n=78,i=32,r=12,l=11,d=15,c=t-i-r,h=n-l-d,u=a.map(k=>k.tps),m=Math.max(10,...u),w=Math.min(...u),f=Math.round(u.reduce((k,R)=>k+R,0)/u.length),b=Math.max(20,Math.ceil(m*1.14/10)*10),$=s?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",p=s?"#7c8496":"#94a3b8";if(e==="bar"){let R=Math.max(8,Math.min(22,Math.floor((c-4*(a.length-1))/a.length))),I=a.length*R+(a.length-1)*4,E=i+Math.max(0,c-I),Q=a.map((U,et)=>{let nt=Math.max(4,Math.round(U.tps/b*h)),lt=E+et*(R+4),ht=l+h-nt,bt=U.tps>=95?"#22c55e":U.tps>=50?"#f59e0b":"#f97316",z=`\u7B2C ${U.idx} \u8F6E \xB7 ${U.tps} tok/s \xB7 TTFT ${ct(U.ttftMs)} \xB7 \u8017\u65F6 ${Ft(U.durationMs)}`;return`<rect x="${lt.toFixed(1)}" y="${ht.toFixed(1)}" width="${R}" height="${nt}" rx="2.5" fill="${bt}" opacity="${et===a.length-1?"1":"0.72"}"><title>${V(z)}</title></rect>`}).join(""),tt=l+h-f/b*h;return`
      <svg class="cv-svg-chart" style="height:${n}px;" viewBox="0 0 ${t} ${n}">
        <line x1="${i}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${$}" stroke-width="1" />
        <line x1="${i}" y1="${l+h}" x2="${t-r}" y2="${l+h}" stroke="${$}" stroke-width="1" />
        <line x1="${i}" y1="${tt.toFixed(1)}" x2="${t-r}" y2="${tt.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 3" />
        <text x="${i-5}" y="${l+3}" text-anchor="end" fill="${p}" font-size="8.5">${b}</text>
        <text x="${i-5}" y="${tt+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${f}</text>
        <text x="${i-5}" y="${l+h+2}" text-anchor="end" fill="${p}" font-size="8.5">0</text>
        ${Q}
      </svg>
      <div class="cv-chart-foot">
        <span>\u8FD1 ${a.length} \u8F6E\u6709\u6548\u6D41\u5F0F\u8F93\u51FA \xB7 \u5747\u503C ${f} tok/s</span>
        <span>\u8C37\u503C ${w} / \u5CF0\u503C ${m} tok/s</span>
      </div>
    `}let g=a.map((k,R)=>{let I=a.length===1?i+c*.5:i+R/(a.length-1)*c,E=l+h-k.tps/b*h;return{x:I,y:E,p:k}}),x=`M ${g[0].x.toFixed(1)} ${g[0].y.toFixed(1)}`;for(let k=0;k<g.length-1;k++){let R=g[Math.max(0,k-1)],I=g[k],E=g[k+1],Q=g[Math.min(g.length-1,k+2)],tt=I.x+(E.x-R.x)/6,U=Math.max(l,Math.min(l+h,I.y+(E.y-R.y)/6)),et=E.x-(Q.x-I.x)/6,nt=Math.max(l,Math.min(l+h,E.y-(Q.y-I.y)/6));x+=` C ${tt.toFixed(1)} ${U.toFixed(1)}, ${et.toFixed(1)} ${nt.toFixed(1)}, ${E.x.toFixed(1)} ${E.y.toFixed(1)}`}let v=l+h,S=`${x} L ${g[g.length-1].x.toFixed(1)} ${v.toFixed(1)} L ${g[0].x.toFixed(1)} ${v.toFixed(1)} Z`,B=l+h-f/b*h,N=g.map(({x:k,y:R,p:I},E)=>{let Q=E===g.length-1,tt=I.tps>=95?"#22c55e":I.tps>=50?"#f59e0b":"#f97316",U=`\u7B2C ${I.idx} \u8F6E (${Tt(I.timestampMs)}) \xB7 ${I.tps} tok/s \xB7 TTFT ${ct(I.ttftMs)} \xB7 \u8F93\u51FA ${T(I.outputTokens)}`;return Q?`<circle cx="${k.toFixed(1)}" cy="${R.toFixed(1)}" r="6" fill="${tt}" opacity="0.22" /><circle cx="${k.toFixed(1)}" cy="${R.toFixed(1)}" r="3.2" fill="${tt}" stroke="${s?"#12141b":"#ffffff"}" stroke-width="1.5"><title>${V(U)}</title></circle>`:`<circle cx="${k.toFixed(1)}" cy="${R.toFixed(1)}" r="2.3" fill="${tt}" stroke="${s?"#12141b":"#ffffff"}" stroke-width="1"><title>${V(U)}</title></circle>`}).join(""),F=g[g.length-1],K=Math.min(t-r-4,Math.max(i+26,F.x)),X=Math.max(l+9,F.y-8);return`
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
      <line x1="${i}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${$}" stroke-width="1" />
      <line x1="${i}" y1="${l+h*.5}" x2="${t-r}" y2="${l+h*.5}" stroke="${$}" stroke-width="1" />
      <line x1="${i}" y1="${v}" x2="${t-r}" y2="${v}" stroke="${$}" stroke-width="1" />
      <line x1="${i}" y1="${B.toFixed(1)}" x2="${t-r}" y2="${B.toFixed(1)}" stroke="rgba(251,191,36,0.52)" stroke-width="1" stroke-dasharray="3 3" />
      <text x="${i-5}" y="${l+3}" text-anchor="end" fill="${p}" font-size="8.5">${b}</text>
      <text x="${i-5}" y="${B+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${f}</text>
      <text x="${i-5}" y="${v+2}" text-anchor="end" fill="${p}" font-size="8.5">0</text>
      ${a.length>1?`<path d="${S}" fill="url(#cvSpeedAreaGrad)" />`:""}
      ${a.length>1?`<path d="${x}" fill="none" stroke="url(#cvSpeedLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
      ${N}
      <text x="${K.toFixed(1)}" y="${X.toFixed(1)}" text-anchor="end" fill="${s?"#fde68a":"#b45309"}" font-size="8.5" font-weight="700">${F.p.tps} t/s</text>
      <text x="${i}" y="${n-3}" fill="${p}" font-size="8">#${a[0].idx}</text>
      <text x="${t-r}" y="${n-3}" text-anchor="end" fill="${p}" font-size="8">#${a[a.length-1].idx}</text>
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${a.length} \u8F6E\u5E73\u6ED1\u8D8B\u52BF \xB7 \u865A\u7EBF\u5747\u503C ${f} tok/s</span>
      <span>\u8C37\u503C ${w} / \u5CF0\u503C ${m} tok/s</span>
    </div>
  `}function fe(o,e,s){let a=s?["#1d2030","#312e81","#4338ca","#6366f1","#818cf8"]:["#eff2f7","#c7d2fe","#a5b4fc","#7c8cf8","#4f46e5"],t=o.filter(y=>typeof y.timestampMs=="number"&&y.timestampMs>0);if(t.length===0)return{html:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u65E0\u5E26\u65F6\u95F4\u6233\u7684\u8BF7\u6C42\u8BB0\u5F55</div>',rangeLabel:"\u5F53\u524D\u4F1A\u8BDD",spanText:"",unitText:""};let n=t.map(y=>y.timestampMs),i=Math.min(...n),r=Math.max(...n),l=Math.max(1e3,r-i),d=y=>String(y).padStart(2,"0"),c=y=>{let M=new Date(y);return`${d(M.getHours())}:${d(M.getMinutes())}`},h=(y,M)=>{let L=new Date(y),O=new Date(M);return`${d(L.getHours())}:${d(L.getMinutes())}:${d(L.getSeconds())}-${d(O.getMinutes())}:${d(O.getSeconds())}`},u=(y,M)=>{let L=new Date(y),O=new Date(M);return`${L.getMonth()+1}/${L.getDate()} ${d(L.getHours())}:${d(L.getMinutes())}-${d(O.getHours())}:${d(O.getMinutes())}`},m=[{colStepMs:1e4,rows:5,unitText:"2\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+4s"},{row:4,text:"+8s"}],formatColAxis:c,formatSlotRange:h},{colStepMs:3e4,rows:5,unitText:"6\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+12s"},{row:4,text:"+24s"}],formatColAxis:c,formatSlotRange:h},{colStepMs:6e4,rows:4,unitText:"15\u79D2/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":30"},{row:3,text:":45"}],formatColAxis:c,formatSlotRange:h},{colStepMs:2*6e4,rows:4,unitText:"30\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+1\u5206"},{row:3,text:"+90s"}],formatColAxis:c,formatSlotRange:h},{colStepMs:5*6e4,rows:5,unitText:"1\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+2\u5206"},{row:4,text:"+4\u5206"}],formatColAxis:c,formatSlotRange:u},{colStepMs:10*6e4,rows:5,unitText:"2\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+4\u5206"},{row:4,text:"+8\u5206"}],formatColAxis:c,formatSlotRange:u},{colStepMs:15*6e4,rows:5,unitText:"3\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+6\u5206"},{row:4,text:"+12\u5206"}],formatColAxis:c,formatSlotRange:u},{colStepMs:30*6e4,rows:6,unitText:"5\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+10\u5206"},{row:4,text:"+20\u5206"}],formatColAxis:c,formatSlotRange:u},{colStepMs:60*6e4,rows:6,unitText:"10\u5206\u949F/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":20"},{row:4,text:":40"}],formatColAxis:y=>{let M=new Date(y);return`${M.getMonth()+1}/${M.getDate()} ${d(M.getHours())}\u65F6`},formatSlotRange:u},{colStepMs:120*6e4,rows:4,unitText:"30\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+1\u65F6"},{row:3,text:"+90\u5206"}],formatColAxis:y=>{let M=new Date(y);return`${M.getMonth()+1}/${M.getDate()} ${d(M.getHours())}\u65F6`},formatSlotRange:u},{colStepMs:360*6e4,rows:6,unitText:"1\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"+0\u65F6"},{row:2,text:"+2\u65F6"},{row:4,text:"+4\u65F6"}],formatColAxis:y=>{let M=new Date(y);return`${M.getMonth()+1}/${M.getDate()} ${d(M.getHours())}\u65F6`},formatSlotRange:u},{colStepMs:864e5,rows:6,unitText:"4\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"00\u65F6"},{row:2,text:"08\u65F6"},{row:4,text:"16\u65F6"}],formatColAxis:y=>{let M=new Date(y);return`${M.getMonth()+1}/${M.getDate()}`},formatSlotRange:u}],w=38,f=(y,M)=>{if(M===864e5){let L=new Date(y);return L.setHours(0,0,0,0),L.getTime()}return Math.floor(y/M)*M},b=m[m.length-1];for(let y of m){let M=f(i,y.colStepMs);if(Math.floor((r-M)/y.colStepMs)+1<=w){b=y;break}}let{colStepMs:$,rows:p,unitText:g,rowLabels:x,formatColAxis:v,formatSlotRange:S}=b,B=$/p,N=f(i,$),F=Math.floor((r-N)/$)+1;F>w&&(N=N+(F-w)*$,F=w);let K=Array.from({length:F*p},(y,M)=>{let L=Math.floor(M/p),O=M%p,Z=N+L*$+O*B;return{startMs:Z,endMs:Z+B,tokens:0,requests:0,costUsd:0}});for(let y of t){let L=y.timestampMs-N;if(L<0)continue;let O=Math.floor(L/$);if(O<0||O>=F)continue;let Z=Math.min(p-1,Math.floor((L-O*$)/B)),st=K[O*p+Z];st&&(st.requests+=1,st.tokens+=y.inputTokens+y.cacheReadTokens+y.outputTokens,st.costUsd+=y.costUsd)}let X=y=>e==="requests"?y.requests:e==="cost"?y.costUsd:y.tokens,k=K.filter(y=>y.requests>0),R=k.length>0?Math.max(...k.map(X),1e-4):1,I=28,E=2.4,tt=(522-I-2-E*Math.max(0,F-1))/Math.max(1,F),U=Number(Math.max(9.2,Math.min(18,tt)).toFixed(1)),et=U+E,nt=13,lt=I+F*et+2,ht=nt+p*et+2,bt=s?"#7c8496":"#94a3b8",z=$>=36e5?6:8,C=Math.max(2,Math.ceil(F/z)),P=[],H="",q=-99;for(let y=0;y<F;y++){let M=y===F-1;if(y%C!==0&&!M||M&&y-q<Math.max(3,Math.floor(C*.6)))continue;let L=v(N+y*$);if(L===H&&!M)continue;H=L,q=y;let O=M?I+F*et-E:I+y*et,Z=M?"end":"start";P.push(`<text x="${O.toFixed(1)}" y="10" text-anchor="${Z}" fill="${bt}" font-size="8.5">${L}</text>`)}let G=x.map(y=>`<text x="0" y="${(nt+y.row*et+U-2).toFixed(1)}" fill="${bt}" font-size="8.5">${y.text}</text>`).join(""),W=[];for(let y=0;y<F;y++)for(let M=0;M<p;M++){let L=K[y*p+M],O=X(L),Z=0;if(O>0){let A=O/R;Z=A>.72?4:A>.44?3:A>.18?2:1}let st=I+y*et,ut=nt+M*et,_=L.requests>0?`${S(L.startMs,L.endMs)} \xB7 ${L.requests} \u6B21\u8BF7\u6C42 \xB7 Token ${T(L.tokens)} \xB7 \u4F30 ${ot(L.costUsd,!0)}`:`${S(L.startMs,L.endMs)} \xB7 \u65E0\u8BF7\u6C42`;W.push(`<rect x="${st.toFixed(1)}" y="${ut.toFixed(1)}" width="${U}" height="${U}" rx="2.5" fill="${a[Z]}"><title>${V(_)}</title></rect>`)}let at=a.map(y=>`<span class="cv-hm-sq" style="background:${y};"></span>`).join(""),D=ue(i,r),Y=be(l);return{html:`
    <div class="cv-hm-wrap">
      <svg class="cv-hm-svg" style="max-width:${lt.toFixed(0)}px;" viewBox="0 0 ${lt.toFixed(0)} ${ht.toFixed(0)}" preserveAspectRatio="xMinYMid meet">
        ${P.join("")}
        ${G}
        ${W.join("")}
      </svg>
    </div>
    <div class="cv-hm-legend">
      <span class="cv-lbl">\u6D3B\u8DC3 ${k.length} \u4E2A\u65F6\u6BB5 \xB7 \u6301\u7EED ${Y}\uFF08${g}\uFF09</span>
      <span class="cv-hm-scale"><span>\u5C11</span>${at}<span>\u591A</span></span>
    </div>
  `,rangeLabel:D,spanText:Y,unitText:g}}function ve(o){let e=o.session,s=e?.contextUsedTokens??0,a=e?.contextMaxTokens??0,t=e?.contextUsagePercent??0,n=Math.max(0,a-s),i=e?.totalInputTokens??0,r=e?.totalCacheReadTokens??0,l=e?.totalOutputTokens??0,d=i+r+l,c=e?.recentTurns??[],h=c.length>0?c[c.length-1]:null,u=e?.categories??[],m=u.reduce((k,R)=>k+R.tokens,0)||s||1,w=a>0&&t>=80,f=c.filter(k=>k.deltaTokens>0).map(k=>k.deltaTokens),b=f.length>0?f.reduce((k,R)=>k+R,0)/f.length:0,$=a*.8,p=a<=0?"":s>=$?"\u5DF2\u8D85 80% \u8B66\u6212\u7EBF":b>500?`\u8DDD 80% \u7EA6 ~${Math.max(1,Math.floor(($-s)/b))} \u8F6E`:`\u8DDD 80% \u5C1A\u4F59 ${T($-s)}`,g=i+r,x=g>0?Math.round(r*.9/g*100):0,v=e&&e.estimatedCostUsd>0&&x>0?e.estimatedCostUsd*(x/Math.max(12,100-x)):0,S=!e||a<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:t>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:t>=60?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5145\u88D5"},B=u.length>0&&a>0?u.map((k,R)=>`<span class="cv-seg-bar" style="width:${Math.max(.8,Math.min(100,k.tokens/a*100)).toFixed(2)}%;background:${rt[R%rt.length]}" title="${V(k.label)}: ${T(k.tokens)} (${k.percent}%)"></span>`).join(""):`<span class="cv-seg-bar" style="width:${Math.min(100,t).toFixed(1)}%;background:${t>=80?"#f43f5e":t>=60?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,N=Math.max(1,i+r+l),F=o.subTrack==="comp"?u.length>0?u.map((k,R)=>`<span class="cv-seg-bar" style="width:${Math.max(1.2,k.tokens/m*100).toFixed(2)}%;background:${rt[R%rt.length]}" title="${V(k.label)}: ${T(k.tokens)}"></span>`).join(""):'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:i,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:r,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:l,col:"#a78bfa"}].filter(k=>k.val>0).map(k=>`<span class="cv-seg-bar" style="width:${(k.val/N*100).toFixed(2)}%;background:${k.col}" title="${k.lbl}: ${T(k.val)}"></span>`).join("")||'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>',K=o.subTrack==="comp"?u.length>0?u.slice(0,4).map((k,R)=>`<span class="cv-legend-item"><span class="cv-dot" style="background:${rt[R%rt.length]}"></span>${V(k.label)} ${T(k.tokens)}</span>`).join(""):'<span class="cv-legend-item">\u7B49\u5F85\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u7C7B\u660E\u7EC6</span>':`
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u65B0\u589E ${T(i)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>\u7F13\u8BFB ${T(r)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${T(l)}</span>
      `,X=kt.map(k=>`<button type="button" class="cv-viz-btn${k.id===o.vizStyle?" is-active":""}" data-viz="${k.id}" title="${V(k.label)}\uFF1A${V(k.desc)}">${k.short}</button>`).join("");return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-model-badge">${V(o.modelLabel)}</span>
        <span class="cv-pill ${S.cls}">${S.txt}</span>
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
            ${w?'<button type="button" class="cv-compact-btn" data-act="compact" title="\u4E0A\u4E0B\u6587\u5DF2\u8D85\u8FC7 80%\uFF0C\u5B89\u5168\u53D1\u9001 /compact \u538B\u7F29\uFF08\u82E5\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u4E0D\u4F1A\u8986\u76D6\uFF09">\u26A1 \u538B\u7F29</button>':`<span class="cv-eta-hint">${V(p)}</span>`}
          </div>
          <div class="cv-rem-line">
            <span>${a>0?`\u5DF2\u5360 ${t}% \xB7 \u5269\u4F59 ${T(n)}`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA"}</span>
            ${w?`<span class="cv-eta-warn">${V(p)}</span>`:""}
          </div>
          ${o.compactNotice?`<div class="cv-notice">${V(o.compactNotice)}</div>`:""}

          <div class="cv-track-head">
            <span class="cv-lbl">\u53CC\u8F68\u7ED3\u6784</span>
            <div class="cv-seg">
              <button type="button" class="${o.subTrack==="comp"?"is-active":""}" data-subtrack="comp">\u5DF2\u7528\u6784\u6210</button>
              <button type="button" class="${o.subTrack==="cache"?"is-active":""}" data-subtrack="cache">\u7F13\u5B58\u7ED3\u6784</button>
            </div>
          </div>
          <div class="cv-main-track" title="\u4E3B\u8F68\uFF1A\u5F53\u524D\u5360\u7528\u5360\u6A21\u578B\u7A97\u53E3\u4E0A\u9650\u6BD4\u4F8B\uFF0860% \u504F\u9AD8 / 80% \u8B66\u6212\uFF09">
            <div class="cv-zone-warn"></div>
            <div class="cv-zone-crit"></div>
            ${B}
          </div>
          <div class="cv-sub-track" title="\u526F\u8F68\uFF1A\u5185\u90E8\u6784\u6210\u653E\u5927\u81F3 100%">
            ${F}
          </div>
          <div class="cv-legend">${K}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="\u5207\u6362\u4E0A\u4E0B\u6587\u5360\u6BD4\u6837\u5F0F">${X}</div>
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
        <div class="cv-kpi-sub">${e?.avgTtftMs?`TTFT ${ct(e.avgTtftMs)}`:"tok/s"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u53C2\u8003\u4F30\u7B97</div>
        <div class="cv-kpi-val">${e?ot(e.estimatedCostUsd):"--"}</div>
        <div class="cv-kpi-sub">${v>.005?`\u7F13\u5B58\u7701 ${ot(v)}`:"\u672C\u5730\u6D4B\u7B97"}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u5168\u666F\u8109\u51B2\u8D8B\u52BF</span>
        <div class="cv-seg">
          <button type="button" class="${o.trendMode==="total"?"is-active":""}" data-trend="total">\u603B\u91CF</button>
          <button type="button" class="${o.trendMode==="delta"?"is-active":""}" data-trend="delta">\u589E\u91CF \u0394</button>
        </div>
      </div>
      ${me(e,o.trendMode,o.isDark)}
    </div>

    ${h?`
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>\u6700\u65B0\u7B2C ${h.idx} \u8F6E\u8C03\u7528\u660E\u7EC6</span>
          <span>${Tt(h.timestampMs)} \xB7 ${V(Rt(h.modelName!=="Unknown"?h.modelName:o.modelLabel))}</span>
        </div>
        <div class="cv-latest-grid">
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u4E0A\u4E0B\u6587\u589E\u91CF</div>
            <div class="cv-latest-v ${h.deltaTokens<0?"is-down":"is-up"}">${h.deltaTokens>=0?"+":""}${T(h.deltaTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u65B0\u589E / \u7F13\u8BFB</div>
            <div class="cv-latest-v">${T(h.inputTokens)} / ${T(h.cacheReadTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u672C\u8F6E\u4EA7\u51FA</div>
            <div class="cv-latest-v">${T(h.outputTokens)}${h.thinkingTokens>0?` (\u601D${T(h.thinkingTokens)})`:""}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u901F\u7387 / \u8017\u65F6</div>
            <div class="cv-latest-v">${h.tps?`${h.tps} t/s`:"\u2014"} \xB7 ${ct(h.durationMs??h.streamingMs)}</div>
          </div>
        </div>
      </div>`:""}
  `}function xe(o){let e=o.session,s=e?.recentTurns??[],a=e?.streamingTps??null,t=e?.peakTps??null,n=e?.avgTtftMs??null,i=e?.totalOutputTokens??0,r=e?.totalThinkingTokens??0,l=Math.max(0,i-r),d=Math.max(1,l+r),c=Math.round(l/d*100),h=100-c,u=s.map(b=>b.durationMs??b.streamingMs).filter(b=>!!(b&&b>0)),m=u.length>0?Math.round(u.reduce((b,$)=>b+$,0)/u.length):null,w=a===null?{cls:"",txt:"\u5F85\u751F\u6210"}:a>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:a>=50?{cls:"is-warn",txt:"\u9AD8\u6548\u7A33\u5065"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"},f=[...s].reverse().slice(0,10);return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-model-badge">${V(o.modelLabel)}</span>
        <span class="cv-pill ${w.cls}">\u26A1 ${w.txt}</span>
        ${e?.lastModifiedMs?`<span class="cv-lbl">\u66F4\u65B0\u4E8E ${he(e.lastModifiedMs)}</span>`:""}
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
        <div class="cv-kpi-val">${ct(n)}</div>
        <div class="cv-kpi-sub">TTFT \u54CD\u5E94</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5E73\u5747\u603B\u8017\u65F6</div>
        <div class="cv-kpi-val">${ct(m)}</div>
        <div class="cv-kpi-sub">\u7AEF\u5230\u7AEF\u5355\u8F6E</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6DF1\u5EA6\u601D\u8003</div>
        <div class="cv-kpi-val">${r>0?T(r):"--"}</div>
        <div class="cv-kpi-sub">\u5360\u8F93\u51FA ${i>0?`${h}%`:"--"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6709\u6548\u8F6E\u6B21</div>
        <div class="cv-kpi-val">${s.filter(b=>b.tps).length}/${e?.generationCount??0}</div>
        <div class="cv-kpi-sub">\u6B65\u6570 ${e?.stepCount??0}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u5404\u8F6E\u541E\u5410\u901F\u7387\u8D70\u52BF</span>
        <div class="cv-seg">
          <button type="button" class="${o.speedChart==="line"?"is-active":""}" data-speedchart="line">\u8D8B\u52BF\u56FE</button>
          <button type="button" class="${o.speedChart==="bar"?"is-active":""}" data-speedchart="bar">\u67F1\u72B6\u56FE</button>
        </div>
      </div>
      ${ge(e,o.speedChart,o.isDark)}
      <div class="cv-sub-track" style="height:5px;margin-top:6px;">
        <span class="cv-seg-bar" style="width:${i>0?c:0}%;background:#38bdf8"></span>
        <span class="cv-seg-bar" style="width:${i>0?h:0}%;background:#f59e0b"></span>
      </div>
      <div class="cv-legend">
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u6B63\u6587\u54CD\u5E94 ${T(l)} (${i>0?c:0}%)</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003 ${T(r)} (${i>0?h:0}%)</span>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u9010\u8F6E\u6027\u80FD\u660E\u7EC6</span>
        <span>\u6700\u65B0 ${f.length} \u8F6E</span>
      </div>
      ${f.length>0?`<div class="cv-speed-tbl-wrap">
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
                  ${f.map(b=>{let $=b.durationMs??b.streamingMs,p=$?$>=3e4?"slow":$>=1e4?"mid":"fast":"",g=b.tps?b.tps>=95?"fast":b.tps>=50?"mid":"slow":"";return`<tr>
                        <td class="mut">${Tt(b.timestampMs)}</td>
                        <td>#${b.idx}</td>
                        <td class="cv-mod-cell" title="${V(b.modelName)}">${V(Rt(b.modelName))}</td>
                        <td class="r">${ct(b.ttftMs)}</td>
                        <td class="r ${p}">${ct($)}</td>
                        <td class="r ${g}">${b.tps?`${b.tps} t/s`:"\u2014"}</td>
                        <td class="r">${T(b.outputTokens)} / ${b.deltaTokens>=0?"+":""}${T(b.deltaTokens)}</td>
                      </tr>`}).join("")}
                </tbody>
              </table>
            </div>`:'<div class="cv-empty">\u5C1A\u65E0\u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u8BB0\u5F55\u3002</div>'}
    </div>
  `}function ye(o,e){let s=o?.contextUsedTokens??0,a=o?.totalInputTokens??0,t=o?.totalCacheReadTokens??0,n=o?.totalOutputTokens??0,i=o?.totalThinkingTokens??0,r=a+t+n,l=o?.categories??[],d=a+t,c=d>0?Math.round(t*.9/d*100):0,h=o&&o.estimatedCostUsd>0&&c>0?o.estimatedCostUsd*(c/Math.max(12,100-c)):0,u=[{lbl:"\u65B0\u589E\u8F93\u5165",val:a,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:t,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:n,col:"#a78bfa"}],m=Math.max(1,a+t+n),w=30,f=2*Math.PI*w,b=0,$=u.map(p=>{if(p.val<=0)return"";let g=p.val/m,x=g*f,v=-b*f;return b+=g,`<circle cx="38" cy="38" r="${w}" fill="none" stroke="${p.col}" stroke-width="8.5" stroke-dasharray="${x.toFixed(2)} ${(f-x).toFixed(2)}" stroke-dashoffset="${v.toFixed(2)}" transform="rotate(-90 38 38)" />`}).join("");return`
    <div class="cv-session-stack">
      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210</span>
          <span>\u4F30 ${o?ot(o.estimatedCostUsd):"$0.00"}</span>
        </div>
        <div class="cv-donut-wide">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${w}" fill="none" stroke="${e?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="8.5" />
            ${$}
            <text x="38" y="36" text-anchor="middle" fill="${e?"#f1f5f9":"#0f172a"}" font-size="11" font-weight="700">${r>0?T(r):"--"}</text>
            <text x="38" y="47" text-anchor="middle" fill="${e?"#989fae":"#64748b"}" font-size="7.5">\u672C\u4F1A\u8BDD</text>
          </svg>
          <div class="cv-donut-metrics">
            ${u.map(p=>`
              <div class="cv-donut-cell">
                <div class="cv-legend-item"><span class="cv-dot" style="background:${p.col}"></span>${p.lbl}</div>
                <div class="cv-donut-cell-v"><strong>${T(p.val)}</strong> <span class="cv-lbl">(${r>0?Math.round(p.val/m*100):0}%)</span></div>
              </div>`).join("")}
            <div class="cv-donut-cell">
              <div class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003</div>
              <div class="cv-donut-cell-v"><strong>${T(i)}</strong></div>
            </div>
          </div>
        </div>
        ${t>0?`<div class="cv-save-strip">
                <span>\u2726 \u63D0\u793A\u8BCD\u7F13\u5B58\u547D\u4E2D\u7387 ${o?.cacheHitRate??0}%</span>
                <span>\u7701\u7EA6 ${c}% \u8F93\u5165\u8D39${h>.005?`\uFF08\u2248 ${ot(h)}\uFF09`:""}</span>
              </div>`:""}
      </div>

      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u4E0A\u4E0B\u6587\u89E3\u5256\u53F0 \xB7 \u5206\u7C7B\u6E05\u5355</span>
          <span>${l.length>0?`${l.length} \u7C7B \xB7 ${T(s)}`:"\u6682\u65E0\u660E\u7EC6"}</span>
        </div>
        ${l.length>0?`<div class="cv-cat-list">${l.map((p,g)=>`
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item" style="color:${e?"#e2e8f0":"#1e293b"};">
                      <span class="cv-dot" style="background:${rt[g%rt.length]}"></span>
                      <span>${V(p.label)}</span>
                    </span>
                    <span><strong>${T(p.tokens)}</strong> <span class="cv-lbl">(${p.percent}%)</span></span>
                  </div>
                  <div class="cv-bar-track">
                    <div class="cv-bar-fill" style="width:${Math.min(100,p.percent)}%;background:${rt[g%rt.length]}"></div>
                  </div>
                  ${p.children&&p.children.length>0?`<div class="cv-chips">${p.children.slice(0,6).map(x=>`<span class="cv-chip">${V(x.label)} \xB7 ${T(x.tokens)}</span>`).join("")}</div>`:""}
                </div>`).join("")}</div>`:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
      </div>
    </div>
  `}function $e(o,e){let s=o??(e?Date.parse(e):Number.NaN);if(!Number.isFinite(s)||s<=0)return"\u91CD\u7F6E\u65F6\u95F4\u5F85\u540C\u6B65";let a=Date.now(),t=s-a,n=new Date(s),i=f=>String(f).padStart(2,"0"),r=new Date(a),d=n.getFullYear()===r.getFullYear()&&n.getMonth()===r.getMonth()&&n.getDate()===r.getDate()?`${i(n.getHours())}:${i(n.getMinutes())}`:`${n.getMonth()+1}/${n.getDate()} ${i(n.getHours())}:${i(n.getMinutes())}`;if(t<=6e4)return`\u5373\u5C06\u91CD\u7F6E \xB7 ${d}`;let c=Math.floor(t/6e4),h=Math.floor(c/1440),u=Math.floor(c%1440/60),m=c%60,w="";return h>0?w=u>0?`${h}\u5929${u}\u65F6\u540E`:`${h}\u5929\u540E`:u>0?w=m>0?`${u}\u65F6${m}\u5206\u540E`:`${u}\u5C0F\u65F6\u540E`:w=`${m}\u5206\u540E`,`${w} \xB7 ${d}`}function we(o,e){let s=[];for(let i of o)for(let r of i.buckets??[])s.push({bucket:r,groupName:i.displayName||""});if(s.length===0)return{bucket5h:null,bucket7d:null};let a=(e||"").toLowerCase(),t=i=>{let r=`${i.groupName} ${i.bucket.bucketId} ${i.bucket.displayName}`.toLowerCase();return!!(a.includes("claude")&&r.includes("claude")||a.includes("gemini")&&r.includes("gemini")||a.includes("gpt")&&r.includes("gpt"))},n=i=>{let r=s.filter(c=>i.test(`${c.bucket.window} ${c.bucket.bucketId} ${c.bucket.displayName}`));if(r.length===0)return null;let l=r.filter(t),d=l.length>0?l:r;return d.sort((c,h)=>c.bucket.remainingPercent-h.bucket.remainingPercent),d[0].bucket};return{bucket5h:n(/5h|5\s*hour|five/i),bucket7d:n(/week|7d|7\s*day/i)}}function ke(o,e,s,a){let{bucket5h:t,bucket7d:n}=we(o,s),i=(r,l,d)=>{if(!d)return`
        <div class="cv-qcard">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
            <span class="cv-qcard-pct mut">--%</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:0%"></div></div>
          <div class="cv-qcard-reset">${e==="no_permission"?"\u65E0\u6743\u9650\u8BFB\u53D6":e==="error"?"\u6682\u672A\u8FDE\u63A5":"\u540C\u6B65\u4E2D\u2026"}</div>
        </div>
      `;let c=Math.max(0,Math.min(100,d.remainingPercent)),h=c<=20?"#f43f5e":c<=45?"#f59e0b":a?"#34d399":"#10b981",u=c<=20?"is-danger":c<=45?"is-warn":"is-ok",m=$e(d.resetAtMs,d.resetTime),w=d.pacePercentPerHour!==null&&d.pacePercentPerHour>0?`\u5F53\u524D\u6D88\u8017\u901F\u7387\u7EA6 ${d.pacePercentPerHour.toFixed(1)}%/h`:`${d.displayName||r} \u5269\u4F59 ${c}%`;return`
      <div class="cv-qcard" title="${V(w)}">
        <div class="cv-qcard-top">
          <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
          <span class="cv-qcard-pct ${u}">${c.toFixed(c%1===0?0:1)}%</span>
        </div>
        <div class="cv-qtrack">
          <div class="cv-qfill" style="width:${c.toFixed(1)}%;background:${h};"></div>
        </div>
        <div class="cv-qcard-reset">\u91CD\u7F6E ${V(m)}</div>
      </div>
    `};return`
    <div class="cv-quota-2">
      ${i("5 \u5C0F\u65F6\u989D\u5EA6","5h",t)}
      ${i("7 \u5929\u989D\u5EA6","7d",n)}
    </div>
  `}function Me(o){let e=o.session,s=e?.allTurns&&e.allTurns.length>0?e.allTurns:e?.recentTurns??[],a=[...s].reverse(),t=e?.generationCount??s.length,n=e?.totalInputTokens??0,i=e?.totalCacheReadTokens??0,r=e?.totalOutputTokens??0,l=e?.totalThinkingTokens??0,d=n+i+r,c=e?.cacheHitRate??0,h=e?.estimatedCostUsd??0,u=0,m=0,w=0,f=0,b=0,$=0;for(let v of s){let S=v.inputTokens+v.cacheReadTokens+v.outputTokens;v.cacheHitRate>=80?(u+=1,m+=S,w+=v.costUsd):(f+=1,b+=S,$+=v.costUsd)}let p=fe(s,o.heatmapMetric,o.isDark),g=o.usageFilter==="high_cache"?a.filter(v=>v.cacheHitRate>=80):o.usageFilter==="low_cache"?a.filter(v=>v.cacheHitRate<80):a,x=g.length>0?g.slice(0,100).map(v=>{let S=v.durationMs??v.streamingMs,B=S?S>=3e4?"slow":S>=1e4?"mid":"fast":"mut",N=v.inputTokens+v.cacheReadTokens,F=`\u7B2C #${v.idx} \u8F6E \xB7 \u65B0\u589E\u8F93\u5165 ${T(v.inputTokens)} + \u7F13\u5B58\u8BFB\u53D6 ${T(v.cacheReadTokens)}`,K=v.thinkingTokens>0?`\u603B\u8F93\u51FA ${T(v.outputTokens)}\uFF08\u542B\u6DF1\u5EA6\u601D\u8003 ${T(v.thinkingTokens)}\uFF09`:`\u603B\u8F93\u51FA ${T(v.outputTokens)}`,X=(v.status??"ok")==="ok";return`<tr>
              <td class="mut" title="\u7B2C #${v.idx} \u8F6E">${Tt(v.timestampMs)}</td>
              <td class="cv-mod-cell" title="${V(v.modelName)}">${V(Rt(v.modelName))}</td>
              <td class="r" title="${V(F)}">${T(N)}</td>
              <td class="r" title="${V(K)}">${T(v.outputTokens)}</td>
              <td class="r">${v.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${ot(v.costUsd,!0)}</td>
              <td class="r">${Ft(v.ttftMs)}</td>
              <td class="r ${B}">${Ft(S)}</td>
              <td class="r">${v.tps?`${v.tps} tok/s`:"\u2014"}</td>
              <td class="r"><span class="cv-st ${X?"is-ok":"is-err"}">\u25CF ${X?"\u6210\u529F":"\u5F02\u5E38"}</span></td>
            </tr>`}).join(""):'<tr><td colspan="10" class="cv-empty">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u8BF7\u6C42\u660E\u7EC6\u8BB0\u5F55</td></tr>';return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-lbl" style="font-weight:600;color:${o.isDark?"#cbd5e1":"#334155"};">\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5</span>
        ${p.rangeLabel?`<span class="cv-pill">${V(p.rangeLabel)}</span>`:""}
        <span class="cv-pill">\u547D\u4E2D ${c}%</span>
        <span class="cv-pill is-ok">\u4F30 ${ot(h)}</span>
      </div>
      <div class="cv-top-acts">
        <div class="cv-seg">
          <button type="button" class="${o.heatmapMetric==="tokens"?"is-active":""}" data-hm="tokens">Token</button>
          <button type="button" class="${o.heatmapMetric==="requests"?"is-active":""}" data-hm="requests">\u8BF7\u6C42</button>
          <button type="button" class="${o.heatmapMetric==="cost"?"is-active":""}" data-hm="cost">\u8D39\u7528</button>
        </div>
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u989D\u5EA6\u4E0E\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    ${ke(o.quotaGroups,o.quotaState,o.modelLabel,o.isDark)}

    <div class="cv-card" style="padding:6.5px 9px;">
      ${p.html}
    </div>

    <div class="cv-summary-line">
      <span>${t} \u4E2A\u8BF7\u6C42 \xB7 \u65B0\u589E\u8F93\u5165 ${T(n)} \xB7 \u8F93\u51FA ${T(r)}${l>0?`\uFF08\u601D\u8003 ${T(l)}\uFF09`:""} \xB7 \u7F13\u5B58\u8BFB\u53D6 ${T(i)}${e&&e.compactionCount>0?` \xB7 \u538B\u7F29 ${e.compactionCount} \u6B21`:""}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${o.usageFilter==="all"?" is-active":""}" data-ufilter="all">
        <div class="cv-fcard-k">\u5168\u90E8\u8BF7\u6C42</div>
        <div class="cv-fcard-v"><strong>${t}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${T(d)} token \xB7 \u4F30 ${ot(h)}</div>
      </button>
      <button type="button" class="cv-fcard${o.usageFilter==="high_cache"?" is-active":""}" data-ufilter="high_cache">
        <div class="cv-fcard-k">\u9AD8\u7F13\u5B58\u547D\u4E2D (\u226580%)</div>
        <div class="cv-fcard-v"><strong>${u}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${T(m)} token \xB7 \u4F30 ${ot(w)}</div>
      </button>
      <button type="button" class="cv-fcard${o.usageFilter==="low_cache"?" is-active":""}" data-ufilter="low_cache">
        <div class="cv-fcard-k">\u4F4E\u547D\u4E2D / \u51B7\u542F\u52A8 (&lt;80%)</div>
        <div class="cv-fcard-v"><strong>${f}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${T(b)} token \xB7 \u4F30 ${ot($)}</div>
      </button>
    </div>

    <div class="cv-view-bar">
      <span class="cv-lbl">${o.usageView==="requests"?`\u5F53\u524D\u4F1A\u8BDD ${g.length} \u6761\u8BF7\u6C42\u8BB0\u5F55\uFF08\u60AC\u505C\u8F93\u5165/\u8F93\u51FA\u53EF\u770B\u7F13\u5B58\u4E0E\u601D\u8003\u660E\u7EC6\uFF09`:"\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210\u4E0E\u4E0A\u4E0B\u6587\u5206\u7C7B\u89E3\u5256\u53F0"}</span>
      <div class="cv-seg">
        <button type="button" class="${o.usageView==="requests"?"is-active":""}" data-uview="requests">\u8BF7\u6C42\u660E\u7EC6</button>
        <button type="button" class="${o.usageView==="session"?"is-active":""}" data-uview="session">\u672C\u4F1A\u8BDD\u62C6\u89E3</button>
      </div>
    </div>

    ${o.usageView==="requests"?`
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
          <tbody>${x}</tbody>
        </table>
      </div>`:ye(e,o.isDark)}
  `}function Ut(o){return o.kind==="context"?ve(o):o.kind==="speed"?xe(o):Me(o)}var Se=564,Yt=460;function At(o){return Se}function Kt(o,e){let s=o?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",a=o?"rgba(255, 255, 255, 0.033)":"#f8fafc",t=o?"rgba(255, 255, 255, 0.032)":"#ffffff",n=o?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)",i=o?"rgba(255, 255, 255, 0.072)":"rgba(148, 163, 184, 0.18)",r=o?"#eceef2":"#0f172a",l=o?"#949cad":"#64748b",d=o?"rgba(255, 255, 255, 0.07)":"rgba(15, 23, 42, 0.045)",c=o?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)",h=o?"#818cf8":"#4f46e5",u=o?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.42) 50%, transparent 92%)";return`
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${At(e)}px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${s};
      border: 1px solid ${n};
      border-radius: 12px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${o?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${o?"0.72":"0.18"}),
        0 3px 12px rgba(15, 23, 42, ${o?"0.32":"0.05"});
      color: ${r};
      font: 10.5px/1.38 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      overflow: hidden;
    }
    .cv-panel::before {
      content: "";
      position: absolute;
      left: 24px; right: 24px; top: 0; height: 1px;
      background: ${u};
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
    .cv-icon-btn:hover { background: ${d}; color: ${r}; border-color: ${i}; }

    .cv-model-badge {
      display: inline-block;
      font-size: 9.5px;
      font-weight: 600;
      line-height: 1.25;
      padding: 1.5px 6.5px;
      border-radius: 5px;
      background: ${o?"rgba(56, 189, 248, 0.14)":"rgba(14, 165, 233, 0.10)"};
      border: 1px solid ${o?"rgba(56, 189, 248, 0.34)":"rgba(14, 165, 233, 0.28)"};
      color: ${o?"#7dd3fc":"#0369a1"};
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
      color: ${o?"#6ee7b7":"#047857"};
    }
    .cv-pill.is-warn {
      background: rgba(245, 158, 11, 0.13);
      border-color: rgba(245, 158, 11, 0.36);
      color: ${o?"#fcd34d":"#b45309"};
    }
    .cv-pill.is-danger {
      background: rgba(244, 63, 94, 0.14);
      border-color: rgba(244, 63, 94, 0.40);
      color: ${o?"#fda4af":"#be123c"};
    }

    .cv-card {
      display: block;
      background: ${a};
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
      color: ${o?"#5eead4":"#0f766e"};
      font-variant-numeric: tabular-nums;
      margin-bottom: 7px;
    }
    .cv-eta-hint { font-size: 9px; color: ${l}; white-space: nowrap; }
    .cv-eta-warn { font-size: 9px; color: ${o?"#fda4af":"#be123c"}; font-weight: 600; white-space: nowrap; }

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
      color: ${o?"#fecdd3":"#be123c"};
      font: 650 9.5px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      cursor: pointer;
      white-space: nowrap;
      transition: filter 140ms ease, transform 120ms ease;
    }
    .cv-compact-btn:hover { filter: brightness(1.12); transform: translateY(-0.5px); }
    .cv-notice {
      font-size: 9px;
      color: ${o?"#fcd34d":"#b45309"};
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
      background: ${o?"rgba(255,255,255,0.035)":"rgba(15,23,42,0.035)"};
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
      background: ${o?"rgba(56, 189, 248, 0.18)":"#ffffff"};
      border-color: ${o?"rgba(56, 189, 248, 0.42)":"rgba(99, 102, 241, 0.36)"};
      color: ${o?"#7dd3fc":h};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${o?"0.32":"0.07"});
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
      background: ${o?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)"};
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
      background: ${o?"rgba(255, 255, 255, 0.14)":"#ffffff"};
      color: ${r};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${o?"0.35":"0.08"});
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
    .cv-kpi-val.is-speed { color: ${o?"#fbbf24":"#d97706"}; }
    .cv-kpi-val.is-save { color: ${o?"#34d399":"#059669"}; }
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
    .cv-latest-v.is-up { color: ${o?"#fbbf24":"#d97706"}; }
    .cv-latest-v.is-down { color: ${o?"#34d399":"#059669"}; }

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
      border-bottom: 1px solid ${o?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.045)"};
      color: ${r};
      white-space: nowrap;
    }
    .cv-tbl tr:last-child td { border-bottom: none; }
    .cv-tbl .mut, .cv-req-tbl .mut { color: ${l}; }
    .cv-tbl .fast, .cv-req-tbl .fast { color: ${o?"#4ade80":"#16a34a"}; font-weight: 600; }
    .cv-tbl .mid, .cv-req-tbl .mid { color: ${o?"#fbbf24":"#d97706"}; font-weight: 600; }
    .cv-tbl .slow, .cv-req-tbl .slow { color: ${o?"#fb7185":"#e11d48"}; font-weight: 600; }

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
      background: ${o?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.06)"};
      color: ${l};
    }
    .cv-qcard-pct {
      font-size: 12px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .cv-qcard-pct.is-ok { color: ${o?"#34d399":"#059669"}; }
    .cv-qcard-pct.is-warn { color: ${o?"#fbbf24":"#d97706"}; }
    .cv-qcard-pct.is-danger { color: ${o?"#fb7185":"#e11d48"}; }
    .cv-qcard-pct.mut { color: ${l}; }
    .cv-qtrack {
      height: 4.5px;
      border-radius: 999px;
      background: ${c};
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
    .cv-fcard:hover { background: ${d}; }
    .cv-fcard.is-active::after {
      content: "";
      position: absolute;
      left: 0; right: 0; bottom: 0;
      height: 2px;
      background: ${h};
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
      background: ${o?"#181b24":"#f8fafc"};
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
      border-bottom: 1px solid ${o?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.048)"};
      color: ${r};
      white-space: nowrap;
    }
    .cv-req-tbl tbody tr:last-child td { border-bottom: none; }
    .cv-req-tbl tbody tr:hover td { background: ${d}; }
    .cv-mod-cell { max-width: 96px; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
    .cv-req-tbl td.cost { color: ${o?"#34d399":"#059669"}; font-weight: 600; }
    .cv-st { font-size: 9px; font-weight: 600; }
    .cv-st.is-ok { color: ${o?"#34d399":"#059669"}; }
    .cv-st.is-err { color: ${o?"#fb7185":"#e11d48"}; }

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
      font-size: 9px; color: ${o?"#6ee7b7":"#047857"}; font-variant-numeric: tabular-nums;
    }
    .cv-cat-item { margin-bottom: 6.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-bar-track { height: 4px; border-radius: 99px; background: ${c}; overflow: hidden; margin-top: 2.5px; }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 3.5px; }
    .cv-chip {
      font-size: 8.5px; line-height: 1.25; padding: 1px 5px; border-radius: 4px;
      background: ${o?"rgba(255, 255, 255, 0.06)":"rgba(15, 23, 42, 0.05)"}; color: ${l};
    }

    ${Ot(o)}
  `}var te="agy-prism-l2-style",pt="data-agy-prism-inline-monitor",Ct="data-agy-prism-lp-bound",ee="agy-prism-l2-popover-host",ae="agy-prism-l2-mlab-host",se="agy-prism-l2-ctxmenu-host",Xt="agy-prism-ctx-viz-style",Qt="agy-prism-speed-chart-mode",Zt="agy-prism-heatmap-metric",Te=[te,ee,ae,se,"agy-prism-l2-popover","agy-prism-l2-mlab-popup","agy-prism-l2-ctxmenu"];function It(o,e,s){try{let a=window.localStorage?.getItem(o);if(a&&e.includes(a))return a}catch{}return s}function qt(o,e){try{window.localStorage?.setItem(o,e)}catch{}}function Ce(){let o=document.documentElement;if(o.classList.contains("dark")||o.getAttribute("data-theme")==="dark")return!0;if(o.classList.contains("light")||o.getAttribute("data-theme")==="light")return!1;let s=(getComputedStyle(document.body).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return s?.299*Number(s[1])+.587*Number(s[2])+.114*Number(s[3])<135:!0}function vt(o){return o==="obsidian"?!0:o==="crystal"?!1:Ce()}function _t(o){if(!o)return null;let e=Object.keys(o).find(c=>c.startsWith("__reactFiber$")||c.startsWith("__reactInternalInstance$"));if(!e)return null;let s=o[e],a=[],t,n,i,r,l,d=0;for(;s&&d<420;){d++;let c=s.memoizedProps??s.pendingProps,h=s.memoizedState,u=[];c&&typeof c=="object"&&(u.push(c),c.value&&typeof c.value=="object"&&u.push(c.value)),h&&typeof h=="object"&&h.memoizedState&&typeof h.memoizedState=="object"&&u.push(h.memoizedState);for(let m of u)a.length===0&&Array.isArray(m.modelOptions)&&m.modelOptions.length>0&&(a=m.modelOptions,m.selectedModel&&typeof m.selectedModel=="object"&&(t=m.selectedModel)),!n&&typeof m.conversationId=="string"&&m.conversationId.length>8&&(n=m.conversationId),!i&&typeof m.setModelConfigByLabelForConversation=="function"&&(i=m.setModelConfigByLabelForConversation?.bind(m)),!r&&typeof m.unwrappedSetSelectedModel=="function"&&(r=m.unwrappedSetSelectedModel?.bind(m)),!l&&typeof m.setCurrentModelConfigByLabel=="function"&&(l=m.setCurrentModelConfigByLabel?.bind(m));if(a.length>0&&(i||r||l))break;s=s.return??null}return a.length===0&&!i&&!r&&!l?null:{modelOptions:a,selectedModel:t,conversationId:n,setByLabel:i,setSelected:r,setCurrentByLabel:l}}function Le(o,e){let s=_t(o);if(!s||s.modelOptions.length===0)return{ok:!1};let a=gt.find(l=>l.id===e.targetEffort)||gt[0],n=(e.targetModelHint||s.selectedModel?.label||(o?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(l=>l.length>=2),i,r=-1;for(let l of s.modelOptions){let d=String(l.label||"");if(!d)continue;let c=0,h=d.toLowerCase();for(let u of n)h.includes(u)&&(c+=10);(a.matchRegex.test(d)||e.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(d))&&(c+=25),c>r&&(r=c,i=l)}if(!i?.label)return{ok:!1};try{if(s.setByLabel)return s.setByLabel(i.label,s.conversationId,!1),{ok:!0,appliedLabel:i.label};if(s.setCurrentByLabel)return s.setCurrentByLabel(i.label),{ok:!0,appliedLabel:i.label};if(s.setSelected)return s.setSelected(i),{ok:!0,appliedLabel:i.label}}catch{return{ok:!1}}return{ok:!1}}function Ee(o){let e=o?.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]')||document.querySelector('.surface-composer-card, [data-testid="agent-input-box"]'),s=e?.querySelector('[data-lexical-editor="true"][contenteditable="true"], [contenteditable="true"][role="textbox"], [contenteditable="true"]')||document.querySelector('[data-lexical-editor="true"][contenteditable="true"], [data-testid="agent-input-box"] [contenteditable="true"]');if(!s)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u672A\u5B9A\u4F4D\u5230\u8F93\u5165\u6846\uFF0C\u5DF2\u590D\u5236 /compact \u5230\u526A\u8D34\u677F"};let a=(s.textContent||"").replace(/\u200b/g,"").trim();if(a.length>0&&a!=="/compact")return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u672A\u8986\u76D6\uFF0C\u5DF2\u590D\u5236 /compact"};if(s.focus(),a!=="/compact")try{document.execCommand("insertText",!1,"/compact")}catch{s.textContent="/compact",s.dispatchEvent(new InputEvent("input",{bubbles:!0,data:"/compact",inputType:"insertText"}))}let t=0,n=12,i=()=>{t++;let l=Array.from(document.querySelectorAll('[role="option"], [role="menuitem"], [data-testid*="slash"], [data-testid*="command"]')).find(c=>{let h=c.getBoundingClientRect();if(h.width===0||h.height===0)return!1;let u=(c.textContent||"").toLowerCase();return u.includes("/compact")||/^\s*compact\b/.test(u)});l&&l.click();let d=e?.querySelector('button[data-testid="send-button"], button[aria-label*="Send"], button[aria-label*="\u53D1\u9001"]')||document.querySelector('button[data-testid="send-button"]');if(d&&!d.disabled){window.setTimeout(()=>{d.disabled||d.click()},60);return}t<n?window.setTimeout(i,75):s.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",code:"Enter",bubbles:!0,cancelable:!0}))};return window.setTimeout(i,110),{ok:!0,message:"\u5DF2\u89E6\u53D1 /compact \u538B\u7F29\u6307\u4EE4"}}function Pe(o,e){let s=`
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
  }`;return e?o?`${s}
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
  ::-webkit-scrollbar-thumb:hover { background: rgba(59, 130, 246, 0.46); }`:s}function He(o){let e=o?"#d4d7df":"#334155",s=o?"#f1f5f9":"#0f172a";return`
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
    .unit:hover { background: ${o?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)"}; color: ${s}; }
    .unit[aria-expanded="true"] {
      background: ${o?"rgba(255, 255, 255, 0.13)":"rgba(15, 23, 42, 0.09)"};
      border-color: ${o?"rgba(255, 255, 255, 0.14)":"rgba(15, 23, 42, 0.12)"};
      color: ${s};
    }
    .ring-svg { width: 14px; height: 14px; display: block; flex-shrink: 0; overflow: visible; }
    .ring-svg .tr { fill: none; stroke: ${o?"rgba(255, 255, 255, 0.18)":"rgba(15, 23, 42, 0.14)"}; stroke-width: 2; }
    .ring-svg .fg {
      fill: none; stroke-width: 2; stroke-linecap: round;
    }
    .val-strong { font-weight: 600; color: ${s}; }
    .val-soft { font-weight: 500; color: ${e}; }
    .ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ico-purple { color: ${o?"#a78bfa":"#7c3aed"}; }

    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens { display: none; }
  `}function ze(){return`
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
  `}function Be(o){let e=o?"rgba(20, 22, 29, 0.96)":"rgba(255, 255, 255, 0.98)",s=o?"rgba(255, 255, 255, 0.12)":"rgba(148, 163, 184, 0.28)",a=o?"#eceef2":"#0f172a";return`
    *, *::before, *::after { box-sizing: border-box; }
    .menu {
      position: fixed; pointer-events: auto; min-width: 184px; padding: 5px; border-radius: 12px;
      background: ${e}; border: 1px solid ${s};
      box-shadow: 0 18px 44px rgba(0, 0, 0, ${o?"0.58":"0.16"});
      color: ${a};
      font: 500 11.5px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    button {
      width: 100%; text-align: left; border: none; background: transparent; color: ${a};
      padding: 6.5px 9.5px; border-radius: 7.5px; cursor: pointer;
      display: flex; justify-content: space-between; font: inherit;
    }
    button:hover { background: rgba(20, 184, 166, 0.15); color: ${o?"#5eead4":"#0f766e"}; }
    hr { border: none; border-top: 1px solid ${s}; margin: 4px 0; }
  `}function Jt(){for(let o of Te)for(let e of document.querySelectorAll(`#${o}`))e.remove();for(let o of document.querySelectorAll(`[${pt}]`))o.remove()}function Fe(){let o=window.__AGY_PRISM_L2_CONFIG__;if(!o)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}Jt();let e=[],s=(z,C,P,H)=>{z.addEventListener(C,P,H),e.push(()=>z.removeEventListener(C,P,H))},a=null,t=null,n=null,i=null,r=null,l=null,d=null,c=null,h=null,u=null,m=null,w="",f="",b=kt.map(z=>z.id),$=It(Xt,b,"vial"),p="comp",g="total",x=It(Qt,["line","bar"],"line"),v=It(Zt,["tokens","requests","cost"],"tokens"),S="all",B="requests",N=new WeakSet,F=document.createElement("style");F.id=te,F.textContent=Pe(vt(o.themeMode),o.flags.theme),document.head.appendChild(F),e.push(()=>F.remove());let K=()=>{let z=document.querySelector('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]');return _t(z)?.conversationId},X=(z=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let C=K();C&&(w=C),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:o.docGen,type:"pull_metrics",forceRefresh:z,conversationId:C}))}catch{}},k=()=>{c?.destroy(),c=null,d=null,f="",n&&(n.setAttribute("aria-expanded","false"),n=null),i=null,r=null,l=null,t&&(t.remove(),t=null)},R=()=>{u?.destroy(),u=null,h&&(h.remove(),h=null)},I=()=>{m&&(m.remove(),m=null)};e.push(k,R,I);let E=(z,C,P,H)=>{if(t&&n===z&&l===H){k();return}t&&k(),R(),I();let q=document.createElement("div");q.id=ee,q.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none;";let G=q.attachShadow({mode:"open"});document.body.appendChild(q),t=q,n=z,i=C,r=P,l=H,z.setAttribute("aria-expanded","true");let W=()=>{if(!l)return;let at=vt(o.themeMode),D=a?.session??null,Y=(D?.modelName&&D.modelName!=="Unknown"?D.modelName:"")||(r?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",j=C.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),y=j?j.getBoundingClientRect():C.getBoundingClientRect(),M=Math.min(At(l),window.innerWidth-24),L=y.left+(y.width-M)*.5,O=Math.max(12,Math.min(window.innerWidth-M-12,L)),Z=Math.max(12,window.innerHeight-y.top+10),st=Math.max(280,Math.min(Yt,window.innerHeight-32,y.top-18)),ut=Ut({kind:l,isDark:at,session:D,quotaGroups:a?.groups??[],quotaState:a?.quotaState??"unknown",modelLabel:Y,vizStyle:$,subTrack:p,trendMode:g,speedChart:x,heatmapMetric:v,usageFilter:S,usageView:B,compactNotice:f});if(c?.destroy(),c=null,G.innerHTML=`
        <style>${Kt(at,l)}</style>
        <section class="cv-panel" data-pop-kind="${l}" style="left:${O}px;bottom:${Z}px;height:${st}px;" role="dialog">
          <div class="cv-body">${ut}</div>
        </section>
      `,l==="context"){let _=G.querySelector('[data-viz-stage="1"]');_&&(c=new wt(_,$),c.update({pct:D?.contextUsagePercent??0,usedTokens:D?.contextUsedTokens??0,maxTokens:D?.contextMaxTokens??0,cacheHitRate:D?.cacheHitRate??0,categories:D?.categories??[],isDark:at,animated:o.vialAnimation}))}G.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>X(!0)),G.querySelector('[data-act="close"]')?.addEventListener("click",()=>k()),G.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{let _=r||i||C;k(),Q(_)}),G.querySelector('[data-act="compact"]')?.addEventListener("click",()=>{let _=Ee(i||C);_.ok?k():(f=_.message,W())});for(let _ of G.querySelectorAll("[data-viz]"))_.addEventListener("click",()=>{let A=_.dataset.viz;!A||A===$||($=A,qt(Xt,A),W())});for(let _ of G.querySelectorAll("[data-subtrack]"))_.addEventListener("click",()=>{let A=_.dataset.subtrack;!A||A===p||(p=A,W())});for(let _ of G.querySelectorAll("[data-trend]"))_.addEventListener("click",()=>{let A=_.dataset.trend;!A||A===g||(g=A,W())});for(let _ of G.querySelectorAll("[data-speedchart]"))_.addEventListener("click",()=>{let A=_.dataset.speedchart;!A||A===x||(x=A,qt(Qt,A),W())});for(let _ of G.querySelectorAll("[data-hm]"))_.addEventListener("click",()=>{let A=_.dataset.hm;!A||A===v||(v=A,qt(Zt,A),W())});for(let _ of G.querySelectorAll("[data-ufilter]"))_.addEventListener("click",()=>{let A=_.dataset.ufilter;!A||A===S||(S=A,B!=="requests"&&(B="requests"),W())});for(let _ of G.querySelectorAll("[data-uview]"))_.addEventListener("click",()=>{let A=_.dataset.uview;!A||A===B||(B=A,W())})};d=W,W(),X(!1)},Q=z=>{if(h){R();return}k(),I();let C=document.createElement("div");C.id=ae,C.style.cssText="position:fixed;inset:0;z-index:2147483050;pointer-events:none;";let P=C.attachShadow({mode:"open"}),H=document.createElement("style");H.textContent=ze();let q=document.createElement("div");q.className="mlab-popup";let G=z.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),W=z.getBoundingClientRect(),at=G?G.getBoundingClientRect():W,D=Math.min(676,window.innerWidth-24),Y=Math.max(12,Math.min(window.innerWidth-D-12,W.left-16)),j=Math.max(12,window.innerHeight-at.top+10);q.style.left=`${Y}px`,q.style.bottom=`${j}px`,P.appendChild(H),P.appendChild(q),document.body.appendChild(C),h=C,u=new St(q,{onModelPicked:(y,M)=>{Le(z,{targetModelHint:y,targetEffort:M})}}),u.setAnimated(!0),a?.models&&u.setModels(a.models),X(!1)},tt=z=>{let C=z;for(let P=0;P<5;P++){let H=C.parentElement;if(!H||H===document.body)break;let q=getComputedStyle(H);if((q.display==="flex"||q.display==="inline-flex")&&q.flexDirection!=="column"&&q.flexDirection!=="column-reverse")return{container:H,anchorNode:C};C=H}return z.parentElement?{container:z.parentElement,anchorNode:z}:null},U=(z,C)=>{let P=z.shadowRoot?.querySelector(".bar");if(!P)return;let H=C?.getBoundingClientRect().width||window.innerWidth;P.dataset.density=H<420?"minimal":H<520?"compact":"full"},et=z=>{let C=z.shadowRoot;if(!C)return;let P=vt(o.themeMode),H=a?.session,q=!!(H&&H.contextMaxTokens>0),G=H?.contextUsagePercent??0,W=H?.contextUsedTokens??0,at=H?.contextMaxTokens??0,D=H?.streamingTps??null,j=2*Math.PI*6.5,y=C.querySelector(".unit-ctx"),M=C.querySelector(".ctx-ring-fg"),L=C.querySelector(".ctx-val");if(M)if(!q)M.setAttribute("stroke-dasharray","3.4 3.41"),M.setAttribute("stroke-dashoffset","0"),M.setAttribute("stroke",P?"#d4d4d8":"#64748b");else{let A=Math.max(.02,Math.min(1,G/100)),oe=it(G).mid;M.setAttribute("stroke-dasharray",j.toFixed(2)),M.setAttribute("stroke-dashoffset",(j*(1-A)).toFixed(2)),M.setAttribute("stroke",oe)}L&&(L.textContent=q?`${Math.round(G)}%`:"--%"),y&&(y.title=q?`\u5F53\u524D\u4E0A\u4E0B\u6587\uFF1A${G}%\uFF08${T(W)} / ${T(at)}\uFF09\xB7 \u7F13\u5B58\u547D\u4E2D ${H?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u4E0A\u4E0B\u6587\u76D1\u63A7`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA \xB7 \u70B9\u51FB\u67E5\u770B");let O=C.querySelector(".unit-speed"),Z=C.querySelector(".speed-val");Z&&(Z.textContent=D!==null?`${D} tok/s`:"-- tok/s"),O&&(O.title=D!==null?`\u8F93\u51FA\u901F\u5EA6\uFF1A${D} tok/s${H?.peakTps?`\uFF08\u5CF0\u503C ${H.peakTps} tok/s\uFF09`:""}${H?.avgTtftMs?` \xB7 \u9996\u5B57 ${H.avgTtftMs}ms`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u8D8B\u52BF\u56FE`:"\u7B49\u5F85\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 \xB7 \u70B9\u51FB\u67E5\u770B\u901F\u5EA6\u9762\u677F");let st=C.querySelector(".unit-tokens"),ut=C.querySelector(".tokens-val"),_=H?H.totalInputTokens+H.totalCacheReadTokens+H.totalOutputTokens:0;ut&&(ut.textContent=_>0?T(_):"--"),st&&(st.title=H&&_>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${T(_)}\uFF08\u4F30 ${ot(H.estimatedCostUsd)}\uFF09\xB7 \u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6")},nt=()=>{let z=document.querySelectorAll('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]'),C=vt(o.themeMode);for(let P of z){if(P.closest('[data-testid="subagent-tab-conversation"]'))continue;let H=P.getBoundingClientRect();if(H.width===0&&H.height===0)continue;let q=_t(P)?.conversationId;if(q&&w&&q!==w&&(w=q,X(!1)),o.flags.effortSlider&&!P.hasAttribute(Ct)){P.setAttribute(Ct,"1");let j=null,y=!1,M=()=>{j!==null&&(window.clearTimeout(j),j=null),P.removeAttribute("data-agy-prism-pressing")};P.addEventListener("pointerdown",L=>{L.button===0&&(y=!1,P.setAttribute("data-agy-prism-pressing","1"),j=window.setTimeout(()=>{j=null,y=!0,P.removeAttribute("data-agy-prism-pressing"),Q(P)},340))}),P.addEventListener("pointerup",M),P.addEventListener("pointerleave",M),P.addEventListener("pointercancel",M),P.addEventListener("click",L=>{y&&(y=!1,L.preventDefault(),L.stopPropagation())},!0)}if(!o.flags.vial)continue;let G=tt(P);if(!G)continue;let{container:W,anchorNode:at}=G,D=P.closest('.surface-composer-card, [data-testid="agent-input-box"]'),Y=W.querySelector(`:scope > [${pt}]`);if(!Y){D?.querySelectorAll(`[${pt}]`).forEach(L=>L.remove()),Y=document.createElement("span"),Y.setAttribute(pt,"1"),Y.style.cssText="display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;";let j=Y.attachShadow({mode:"open"});j.innerHTML=`
          <style>${He(C)}</style>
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
        `,at.insertAdjacentElement("afterend",Y);let y=Y,M=(L,O)=>{let Z=j.querySelector(L);Z?.addEventListener("click",st=>{st.stopPropagation(),E(Z,y,P,O)})};if(M(".unit-ctx","context"),M(".unit-speed","speed"),M(".unit-tokens","usage"),D&&typeof ResizeObserver<"u"&&!N.has(D)){N.add(D);let L=new ResizeObserver(()=>{let O=W.querySelector(`:scope > [${pt}]`);O&&U(O,D)});L.observe(D),e.push(()=>L.disconnect())}}U(Y,D),et(Y)}};if(s(document,"mousedown",z=>{let C=typeof z.composedPath=="function"?z.composedPath():[z.target],P=t?C.includes(t):!1,H=C.some(W=>W instanceof HTMLElement&&W.hasAttribute(pt)),q=h?C.includes(h):!1,G=m?C.includes(m):!1;t&&!P&&!H&&k(),h&&!q&&R(),m&&!G&&I()}),s(document,"keydown",z=>{z.key==="Escape"&&(k(),R(),I())}),o.flags.contextMenuBtw){let z=C=>{let P=document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');if(P){P.focus();try{document.execCommand("insertText",!1,`${C} `)}catch{P.textContent=`${C} `,P.dispatchEvent(new Event("input",{bubbles:!0}))}}};s(document,"contextmenu",C=>{let P=C,H=window.getSelection?String(window.getSelection()||"").trim():"";if(!H)return;P.preventDefault(),I();let q=document.createElement("div");q.id=se,q.style.cssText="position:fixed;inset:0;z-index:2147483100;pointer-events:none;";let G=q.attachShadow({mode:"open"}),W=Math.min(window.innerWidth-200,P.clientX),at=Math.min(window.innerHeight-210,P.clientY);G.innerHTML=`
        <style>${Be(vt(o.themeMode))}</style>
        <div class="menu" style="left:${W}px;top:${at}px;">
          <button type="button" data-act="copy"><span>\u590D\u5236\u9009\u4E2D\u6587\u672C</span><span>\u2318C</span></button>
          <button type="button" data-act="btw"><span>\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE</span><span>\u2726</span></button>
          <hr/>
          <button type="button" data-act="/plan"><span>\u586B\u5165 /plan</span><span>\u89C4\u5212</span></button>
          <button type="button" data-act="/compact"><span>\u586B\u5165 /compact</span><span>\u538B\u7F29</span></button>
          <button type="button" data-act="/learn"><span>\u586B\u5165 /learn</span><span>\u6C89\u6DC0</span></button>
          <button type="button" data-act="/grill-me"><span>\u586B\u5165 /grill-me</span><span>\u8BC4\u5BA1</span></button>
        </div>
      `,document.body.appendChild(q),m=q,G.querySelector(".menu")?.addEventListener("click",D=>{let Y=D.target?.closest("button[data-act]");if(!Y)return;let j=Y.dataset.act||"";if(j==="copy")navigator.clipboard?.writeText(H).catch(()=>{});else if(j==="btw"){let y=document.querySelector('[data-testid="selection-btw-button"]');y?y.click():z(`/btw \u5173\u4E8E\u300C${H.slice(0,120)}\u300D\uFF1A`)}else j.startsWith("/")&&z(j);I()})})}window.__agyPrismLayer2PushTelemetry=z=>{a=z;for(let C of document.querySelectorAll(`[${pt}]`))et(C);t&&d&&d(),u&&z.models&&u.setModels(z.models)},e.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let lt=!1,ht=new MutationObserver(()=>{lt||(lt=!0,window.setTimeout(()=>{lt=!1,nt()},180))});ht.observe(document.body,{childList:!0,subtree:!0}),e.push(()=>ht.disconnect());let bt=window.setInterval(()=>X(!1),6e4);e.push(()=>window.clearInterval(bt)),nt(),window.setTimeout(()=>X(!1),100),window.__agyPrismLayer2Cleanup=()=>{for(;e.length>0;)try{e.pop()?.()}catch{}Jt();for(let z of document.querySelectorAll(`[${Ct}]`))z.removeAttribute(Ct);delete window.__agyPrismLayer2Cleanup}}Fe();})();
