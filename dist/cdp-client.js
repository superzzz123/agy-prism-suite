"use strict";(()=>{var Ct=class{constructor(e,a){this.container=e;let o=`flask-clip-${a}`,t=`flask-grad-${a}`;e.innerHTML=`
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
    `,this.wavePath=e.querySelector(".flask-wave-front"),this.waveBackPath=e.querySelector(".flask-wave-back"),this.bubbleGroup=e.querySelector(".flask-bubble-layer"),this.steamGroup=e.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(e){this.animated=e,e?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(e,a=0){if(this.state={...this.state,...e},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+a+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(e=.85){this.energy=Math.min(1.6,this.energy+e);for(let a=0;a<4;a++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let e=this.container.getBoundingClientRect();return{x:e.left+e.width*.5,y:e.top+e.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),a=o=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let t=Math.min(.05,(o-e)/1e3);e=o,this.step(t),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(a):this.rafId=null};this.rafId=requestAnimationFrame(a)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(e){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,e*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,e)),this.phase+=e*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<18&&Math.random()<this.state.bubbleRate*.45&&this.bubbles.push({x:28+Math.random()*54,y:110,r:1.2+Math.random()*2.1,vy:18+Math.random()*26+this.state.agitation*20,alpha:.45+Math.random()*.4});let a=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(o=>(o.y-=o.vy*e,o.x+=Math.sin(this.phase+o.y*.15)*6*e,o.y>a+2)),this.state.steamRate>.05&&this.puffs.length<16&&Math.random()<this.state.steamRate*.5&&this.puffs.push({x:55+(Math.random()-.5)*14,y:23,vx:(Math.random()-.5)*14,vy:18+Math.random()*18,r:3.5+Math.random()*4.5,alpha:.55+Math.random()*.3}),this.puffs=this.puffs.filter(o=>(o.x+=o.vx*e,o.y-=o.vy*e,o.r+=7*e,o.alpha-=.48*e,o.alpha>.02&&o.y>-18)),this.drawFrame(a)}drawFrame(e){let a=e||112-this.currentLevel*64,o=1.4+this.energy*3.2+this.state.agitation*2.2,t=(s,i)=>{let r=[];for(let l=10;l<=100;l+=6){let c=a+Math.sin(l*.095+this.phase+s)*o*i+Math.cos(l*.17-this.phase*.7+s)*(o*.42*i);r.push(`${l===10?"M":"L"} ${l.toFixed(1)} ${c.toFixed(1)}`)}return r.push("L 100 116 L 10 116 Z"),r.join(" ")};this.wavePath.setAttribute("d",t(0,1)),this.waveBackPath.setAttribute("d",t(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(s=>`<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${s.r.toFixed(1)}" fill="rgba(255,255,255,${s.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(s=>`<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${s.r.toFixed(1)}" fill="rgba(236,242,250,${s.alpha.toFixed(2)})" />`).join("")}};function rt(n){return n>=80?{light:"#fda4af",mid:"#f43f5e",deep:"#be123c",rim:"#ffe4e6",backWave:"rgba(251, 113, 133, 0.36)",glow:"rgba(244, 63, 94, 0.36)",accent:"#fb7185",statusText:"\u4E34\u754C"}:n>=60?{light:"#fde68a",mid:"#f59e0b",deep:"#b45309",rim:"#fef3c7",backWave:"rgba(251, 191, 36, 0.34)",glow:"rgba(245, 158, 11, 0.34)",accent:"#fbbf24",statusText:"\u504F\u9AD8"}:{light:"#67e8f9",mid:"#14b8a6",deep:"#0284c7",rim:"#cffafe",backWave:"rgba(56, 189, 248, 0.32)",glow:"rgba(20, 184, 166, 0.34)",accent:"#2dd4bf",statusText:"\u5145\u88D5"}}var Lt=class{constructor(e,a){this.canvas=e;let o=e.getContext("2d");if(!o)throw new Error("2D canvas unavailable");this.ctx=o,this.isDark=a?.isDark??this.detectDark(),e.style.cursor="pointer",e.addEventListener("click",this.onClick),e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};onMove=e=>{if(!this.animated)return;let a=this.canvas.getBoundingClientRect();if(a.width<=0)return;let o=((e.clientX-a.left)/a.width-.5)*2;this.targetTilt=Math.max(-1,Math.min(1,o))*.22,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.targetTilt=0,this.wake()};detectDark(){let e=document.documentElement,a=e.getAttribute("data-theme");return e.classList.contains("dark")||a==="dark"||a==="obsidian"?!0:!(e.classList.contains("light")||a==="light"||a==="crystal")}setTheme(e){this.isDark=e,this.render()}setPercent(e,a){let o=Math.max(0,Math.min(100,e)),t=Math.abs(o-this.targetPct);if(this.targetPct=o,this.animated=a,this.initialized?this.energy=Math.min(1.3,this.energy+(t>1?.55:.22)):(this.initialized=!0,this.currentPct=o,this.energy=a?.68:0),!a){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<5&&o>6&&this.spawnBubbles(5),this.render(),this.wake()}ripple(e=.65,a=3){this.animated&&(this.energy=Math.min(1.5,this.energy+e),this.tiltVel+=(Math.random()>.5?1:-1)*e*1.4,this.currentPct>4&&this.spawnBubbles(a),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){let a=this.canvas.clientWidth||72,o=this.canvas.clientHeight||136,t=Math.max(28,a-22),s=(a-t)/2,i=o-10;for(let r=0;r<e&&!(this.bubbles.length>=18);r++)this.bubbles.push({x:s+7+Math.random()*Math.max(8,t-14),y:i-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),a=o=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(o-e)/1e3));e=o,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*5.2);let s=this.currentPct>1?.28:.14;this.energy=Math.max(s,this.energy*Math.pow(.38,t));let r=((this.targetTilt===0?Math.sin(this.phase*.24)*.045:this.targetTilt)-this.tilt)*24;this.tiltVel=(this.tiltVel+r*t)*Math.pow(.16,t),this.tilt+=this.tiltVel*t,this.phase+=t*(2.5+this.energy*3);let l=this.canvas.clientHeight||136,c=14,d=l-10,p=Math.max(40,d-c),b=Math.max(.03,Math.min(.95,this.currentPct/100)),m=d-p*b;this.currentPct>4&&this.bubbles.length<11&&Math.random()<t*(2.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(w=>(w.y-=(w.vy+this.energy*14)*t,w.x+=Math.sin(this.phase*1.4+w.phase)*7*t,w.y>m+3)),this.render(),this.rafId=requestAnimationFrame(a)};this.rafId=requestAnimationFrame(a)}pickPalette(e){let a=rt(e);return{top:a.light,mid:a.mid,bottom:a.deep,backWave:a.backWave,meniscus:a.rim,halo:a.glow}}traceTestTube(e,a,o,t,s){let i=t/2,r=Math.max(o+8,s-i);e.beginPath(),e.moveTo(a,o),e.lineTo(a,r),e.arc(a+i,r,i,Math.PI,0,!0),e.lineTo(a+t,o),e.closePath()}render(){let e=Math.min(2,window.devicePixelRatio||1),a=this.canvas.clientWidth||72,o=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(a*e)||this.canvas.height!==Math.round(o*e))&&(this.canvas.width=Math.round(a*e),this.canvas.height=Math.round(o*e));let t=this.ctx;t.save(),t.scale(e,e),t.clearRect(0,0,a,o);let s=Math.max(30,Math.min(a-20,48)),i=(a-s)/2,r=i+s,l=14,c=o-10,d=Math.max(40,c-l),p=a/2,b=this.pickPalette(this.currentPct),m=Math.max(.03,Math.min(.95,this.currentPct/100)),w=c-d*m,x=t.createRadialGradient(p,Math.max(w+12,c-s*.45),2,p,c-s*.3,s*.95);x.addColorStop(0,b.halo),x.addColorStop(1,"rgba(0, 0, 0, 0)"),t.save(),t.globalAlpha=this.isDark?.95:.45,t.fillStyle=x,t.fillRect(0,0,a,o),t.restore(),this.traceTestTube(t,i,l,s,c),t.save(),t.clip();let u=t.createLinearGradient(i,0,r,0);this.isDark?(u.addColorStop(0,"rgba(255, 255, 255, 0.08)"),u.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),u.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),u.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(u.addColorStop(0,"rgba(255, 255, 255, 0.92)"),u.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),u.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),u.addColorStop(1,"rgba(255, 255, 255, 0.88)")),t.fillStyle=u,t.fillRect(i-2,l-2,s+4,d+6);let k=1.5+this.energy*3.1,g=A=>(A-p)*this.tilt;t.beginPath(),t.moveTo(i-2,c+4);for(let A=i-2;A<=r+2;A+=2.5){let tt=w-1.2+g(A)*-.65+Math.sin(A*.13+this.phase+1.8)*(k*.72);t.lineTo(A,tt)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=b.backWave,t.fill();let h=t.createLinearGradient(0,w-4,0,c);h.addColorStop(0,b.top),h.addColorStop(.42,b.mid),h.addColorStop(1,b.bottom);let f=[];t.beginPath(),t.moveTo(i-2,c+4);for(let A=i-2;A<=r+2;A+=2){let tt=w+g(A)+Math.sin(A*.115+this.phase)*k+Math.cos(A*.21-this.phase*.72)*(k*.34);f.push({x:A,y:tt}),t.lineTo(A,tt)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=h,t.fill();let y=t.createRadialGradient(p-2,c-7,1,p,c-6,s*.56);if(y.addColorStop(0,"rgba(255, 255, 255, 0.34)"),y.addColorStop(1,"rgba(255, 255, 255, 0)"),t.fillStyle=y,t.fillRect(i,c-s,s,s),f.length>2){t.beginPath(),t.moveTo(f[0].x,f[0].y+.4);for(let A=1;A<f.length;A++)t.lineTo(f[A].x,f[A].y+.4);t.strokeStyle=b.meniscus,t.lineWidth=1.65,t.stroke()}for(let A of this.bubbles)t.beginPath(),t.arc(A.x,A.y,A.r,0,Math.PI*2),t.fillStyle=`rgba(255, 255, 255, ${(A.alpha*.42).toFixed(2)})`,t.fill(),t.strokeStyle=`rgba(255, 255, 255, ${A.alpha.toFixed(2)})`,t.lineWidth=.8,t.stroke();let C=t.createLinearGradient(i+3,0,i+13,0);C.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),C.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),C.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=C,t.fillRect(i+3,l+4,10,d-12),t.beginPath(),t.moveTo(r-4.2,l+6),t.lineTo(r-4.2,c-s*.48),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",t.lineWidth=1.15,t.lineCap="round",t.stroke(),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",t.lineWidth=1;for(let A of[.25,.5,.75]){let tt=Math.round(c-d*A)+.5,et=A===.5?9:5.5;t.beginPath(),t.moveTo(r-et-2,tt),t.lineTo(r-2,tt),t.stroke()}t.restore(),this.traceTestTube(t,i,l,s,c),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",t.lineWidth=1.45,t.stroke();let z=s+7,G=p-z/2;t.beginPath(),t.roundRect(G,l-4.5,z,5.5,2.8);let q=t.createLinearGradient(G,0,G+z,0);this.isDark?(q.addColorStop(0,"rgba(226, 232, 240, 0.32)"),q.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),q.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),q.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(q.addColorStop(0,"rgba(148, 163, 184, 0.38)"),q.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),q.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),q.addColorStop(1,"rgba(148, 163, 184, 0.42)")),t.fillStyle=q,t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",t.lineWidth=1,t.stroke();let J=`${Math.round(this.currentPct)}%`;t.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let Z=t.measureText(J).width,M=Math.max(30,Z+9),N=17,O=l+d*.46-N/2;t.beginPath(),t.roundRect(p-M/2,O,M,N,8.5),t.fillStyle=this.isDark?"rgba(11, 14, 22, 0.64)":"rgba(255, 255, 255, 0.82)",t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",t.lineWidth=.85,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(J,p,O+N/2+.5),t.restore()}};var Pt=[{id:"vial",label:"\u5149\u5B66\u8BD5\u7BA1",short:"\u8BD5\u7BA1",desc:"\u787C\u7845\u5706\u5E95\u73BB\u7483\u8BD5\u7BA1\u4E0E\u5B9E\u65F6\u6DB2\u9762\u5FAE\u6F9C"},{id:"orb",label:"\u6D41\u4F53\u6C34\u7403",short:"\u6C34\u7403",desc:"\u7403\u5F62\u73BB\u7483\u7F69\u5185\u53CC\u5C42\u6D41\u4F53\u6CE2\u4E0E\u7126\u6563\u5149\u6655"},{id:"grid",label:"\u6676\u683C\u77E9\u9635",short:"\u6676\u683C",desc:"10\xD710 \u5149\u5B66\u5FAE\u6676\u683C\u6CE2\u626B\u77E9\u9635\uFF0C\u6BCF\u683C\u4EE3\u8868 1%"},{id:"gauge",label:"\u7CBE\u5BC6\u4EEA\u8868",short:"\u4EEA\u8868",desc:"240\xB0 \u523B\u5EA6\u4EEA\u8868\u5F27\u4E0E\u8109\u51B2\u6E38\u6807\u6D41\u5149"},{id:"prism",label:"\u68F1\u955C\u80FD\u91CF",short:"\u68F1\u955C",desc:"12 \u8282\u591A\u9762\u4F53\u5207\u9762\u6301\u7EED\u5145\u80FD\u6298\u5C04\u67F1"},{id:"rings",label:"\u540C\u5FC3\u53CC\u73AF",short:"\u53CC\u73AF",desc:"\u5916\u73AF\u4E0A\u4E0B\u6587\u5360\u6BD4\u4E0E\u626B\u63CF\u5149\u73AF + \u5185\u73AF\u7F13\u5B58\u547D\u4E2D"},{id:"hourglass",label:"\u6298\u5149\u6C99\u6F0F",short:"\u6C99\u6F0F",desc:"\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\u4E0E\u4E0B\u8154\u6301\u7EED\u4E0B\u843D\u5FAE\u5149\u6D41\u6C99"}];function ot(n,e,a){return Math.max(e,Math.min(a,n))}function ne(n){return String(n).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function se(n){let e=Math.abs(n);return e>=1e6?`${(e/1e6).toFixed(1)}M`:e>=1e3?`${(e/1e3).toFixed(1)}K`:`${Math.round(e)}`}function oe(n){let e=n.replace("#",""),a=Number.parseInt(e,16);return[a>>16&255,a>>8&255,a&255]}function Ot(n,e,a){let o=ot(a,0,1),[t,s,i]=oe(n),[r,l,c]=oe(e),d=Math.round(t+(r-t)*o),p=Math.round(s+(l-s)*o),b=Math.round(i+(c-i)*o);return`rgb(${d}, ${p}, ${b})`}function Dt(n,e){let a=ot(e,0,1);return a<=.5?Ot(n.deep,n.mid,a*2):Ot(n.mid,n.light,(a-.5)*2)}var Gt=class{constructor(e,a){this.canvas=e;let o=e.getContext("2d");if(!o)throw new Error("2D canvas unavailable");this.ctx=o,this.isDark=a,e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.4;tilt=0;tiltVel=0;targetTilt=0;hovering=!1;bubbles=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onMove=e=>{if(!this.animated)return;this.hovering=!0;let a=this.canvas.getBoundingClientRect();if(a.width<=0)return;let o=((e.clientX-a.left)/a.width-.5)*2;this.targetTilt=ot(o,-1,1)*.24,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};onClick=()=>{this.animated&&(this.energy=Math.min(1.4,this.energy+.8),this.tiltVel+=(Math.random()>.5?1:-1)*1.4,this.spawnBubbles(5),this.wake())};update(e,a,o){this.isDark=a;let t=ot(e,0,100);if(this.targetPct=t,this.animated=o,this.initialized?this.energy=Math.min(1.2,this.energy+.25):(this.initialized=!0,this.currentPct=t,this.energy=o?.62:0),!o){this.currentPct=t,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<7&&t>4&&this.spawnBubbles(7),this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){for(let a=0;a<e&&!(this.bubbles.length>=18);a++)this.bubbles.push({x:38+Math.random()*52,y:102-Math.random()*16,r:1.1+Math.random()*1.9,vy:16+Math.random()*22,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.45})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),a=o=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(o-e)/1e3));e=o,this.step(t),this.render(),this.rafId=requestAnimationFrame(a)};this.rafId=requestAnimationFrame(a)}step(e){this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6.5),this.phase+=e*(2.6+this.energy*2.2),this.energy=Math.max(.32,this.energy*Math.exp(-e*1.1));let o=((this.hovering?this.targetTilt:Math.sin(this.phase*.28)*.065)-this.tilt)*24-this.tiltVel*4.8;this.tiltVel+=o*e,this.tilt+=this.tiltVel*e;let t=52,s=64,i=ot(this.currentPct/100,0,1),r=s+t-i*(t*2);for(let l=this.bubbles.length-1;l>=0;l--){let c=this.bubbles[l];c.y-=c.vy*e,c.x+=Math.sin(this.phase*1.5+c.phase)*6*e,(c.y<r+4||c.y<s-t+4)&&this.bubbles.splice(l,1)}this.currentPct>4&&this.bubbles.length<9&&Math.random()<e*3&&this.spawnBubbles(1)}render(){let o=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(128*o)||this.canvas.height!==Math.round(128*o))&&(this.canvas.width=Math.round(128*o),this.canvas.height=Math.round(128*o));let t=this.ctx;t.setTransform(o,0,0,o,0,0),t.clearRect(0,0,128,128);let s=128/2,i=128/2,r=52,l=rt(this.currentPct),c=ot(this.currentPct/100,0,1),d=.82+Math.sin(this.phase*.8)*.18,p=t.createRadialGradient(s,i+r-4,4,s,i+r-2,r*.92);p.addColorStop(0,l.glow),p.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=d,t.fillStyle=p,t.beginPath(),t.ellipse(s,i+r+1,r*.78,9,0,0,Math.PI*2),t.fill(),t.restore();let b=t.createRadialGradient(s-14,i-16,6,s,i,r);this.isDark?(b.addColorStop(0,"rgba(255,255,255,0.08)"),b.addColorStop(.7,"rgba(15,23,42,0.48)"),b.addColorStop(1,"rgba(2,6,23,0.72)")):(b.addColorStop(0,"rgba(255,255,255,0.96)"),b.addColorStop(.7,"rgba(226,232,240,0.52)"),b.addColorStop(1,"rgba(148,163,184,0.28)")),t.beginPath(),t.arc(s,i,r,0,Math.PI*2),t.fillStyle=b,t.fill(),t.save(),t.beginPath(),t.arc(s,i,r-1.5,0,Math.PI*2),t.clip();let m=i+r-2-c*(r*2-4),w=this.animated?(2.2+this.energy*2.6)*Math.sin(Math.min(1,c*2.2)*Math.PI*.5):.8,x=(g,h,f,y)=>{t.beginPath(),t.moveTo(s-r-4,i+r+6);for(let C=s-r-2;C<=s+r+2;C+=3){let z=(C-s)/r,G=z*this.tilt*16,q=Math.sin(z*3.4+this.phase+g)*w*h+Math.cos(z*5.6-this.phase*.72+g)*w*.38*h,J=m+y+G+q;t.lineTo(C,J)}t.lineTo(s+r+4,i+r+6),t.closePath(),t.fillStyle=f,t.fill()};if(c>.005){x(1.9,.78,l.backWave,-1.8);let g=t.createLinearGradient(s,m-4,s,i+r);g.addColorStop(0,l.light),g.addColorStop(.45,l.mid),g.addColorStop(1,l.deep),x(0,1,g,0),t.beginPath();for(let f=s-r;f<=s+r;f+=3){let y=(f-s)/r,C=y*this.tilt*16,z=Math.sin(y*3.4+this.phase)*w+Math.cos(y*5.6-this.phase*.72)*w*.38,G=m+C+z;f===s-r?t.moveTo(f,G):t.lineTo(f,G)}t.strokeStyle=l.rim,t.globalAlpha=.76,t.lineWidth=1.5,t.stroke(),t.globalAlpha=1;let h=t.createRadialGradient(s+Math.sin(this.phase*.5)*6,i+r-9,2,s,i+r-7,r*.58);h.addColorStop(0,`rgba(255,255,255,${(.32+d*.16).toFixed(2)})`),h.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=h,t.beginPath(),t.ellipse(s,i+r-9,r*.46,8,0,0,Math.PI*2),t.fill();for(let f of this.bubbles)t.beginPath(),t.arc(f.x,f.y,f.r,0,Math.PI*2),t.fillStyle=`rgba(255,255,255,${f.alpha.toFixed(2)})`,t.fill()}t.restore(),t.save(),t.beginPath(),t.arc(s,i,r-3.8,Math.PI*1.08,Math.PI*1.46),t.strokeStyle=this.isDark?"rgba(255,255,255,0.48)":"rgba(255,255,255,0.92)",t.lineWidth=3.2,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(s,i,r-4.5,Math.PI*.14,Math.PI*.38),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(255,255,255,0.52)",t.lineWidth=1.5,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(s,i,r,0,Math.PI*2),t.strokeStyle=this.isDark?"rgba(255,255,255,0.22)":"rgba(100,116,139,0.34)",t.lineWidth=1.4,t.stroke();let u=50,k=23;t.beginPath(),t.roundRect(s-u/2,i-k/2,u,k,11.5),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.74)":"rgba(255, 255, 255, 0.86)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.18)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 12.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,s,i+.5),t.restore()}},Vt=class{constructor(e,a){this.canvas=e;let o=e.getContext("2d");if(!o)throw new Error("2D canvas unavailable");this.ctx=o,this.isDark=a,document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;grains=[];sparks=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};update(e,a,o){this.isDark=a;let t=ot(e,0,100);if(this.targetPct=t,this.animated=o,this.initialized||(this.initialized=!0,this.currentPct=t),!o){this.currentPct=t,this.grains=[],this.sparks=[],this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),document.removeEventListener("visibilitychange",this.onVisibility)}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),a=o=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(o-e)/1e3));e=o,this.step(t),this.render(),this.rafId=requestAnimationFrame(a)};this.rafId=requestAnimationFrame(a)}step(e){this.phase+=e*3,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6);let a=64,o=115,t=ot(this.currentPct/100,0,1),s=o-Math.sqrt(t)*42;t<.99&&this.grains.length<14&&Math.random()<e*20&&this.grains.push({y:a,xOff:(Math.random()-.5)*2.4,vy:42+Math.random()*28,r:.9+Math.random()*.85,alpha:.65+Math.random()*.35});for(let i=this.grains.length-1;i>=0;i--){let r=this.grains[i];r.y+=r.vy*e,r.y>=s&&(this.grains.splice(i,1),this.sparks.length<12&&this.sparks.push({x:62+(Math.random()-.5)*4,y:s,vx:(Math.random()-.5)*26,vy:-(10+Math.random()*14),life:1,r:.8+Math.random()*.7}))}for(let i=this.sparks.length-1;i>=0;i--){let r=this.sparks[i];r.x+=r.vx*e,r.y+=r.vy*e,r.vy+=46*e,r.life-=e*2.4,r.life<=0&&this.sparks.splice(i,1)}}render(){let o=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(124*o)||this.canvas.height!==Math.round(128*o))&&(this.canvas.width=Math.round(124*o),this.canvas.height=Math.round(128*o));let t=this.ctx;t.setTransform(o,0,0,o,0,0),t.clearRect(0,0,124,128);let s=124/2,i=13,r=64,l=115,c=34,d=3.4,p=ot(this.currentPct/100,0,1),b=1-p,m=rt(this.currentPct),w=.75+Math.sin(this.phase)*.25,x=()=>{t.beginPath(),t.moveTo(s-c,i),t.lineTo(s+c,i),t.bezierCurveTo(s+c,i+24,s+d,r-13,s+d,r),t.lineTo(s-d,r),t.bezierCurveTo(s-d,r-13,s-c,i+24,s-c,i),t.closePath()},u=()=>{t.beginPath(),t.moveTo(s-d,r),t.lineTo(s+d,r),t.bezierCurveTo(s+d,r+13,s+c,l-24,s+c,l),t.lineTo(s-c,l),t.bezierCurveTo(s-c,l-24,s-d,r+13,s-d,r),t.closePath()},k=t.createRadialGradient(s,l-6,4,s,l-4,38);k.addColorStop(0,m.glow),k.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=.55+w*.35,t.fillStyle=k,t.beginPath(),t.ellipse(s,l-2,34,10,0,0,Math.PI*2),t.fill(),t.restore();let g=this.isDark?"rgba(255,255,255,0.045)":"rgba(241,245,249,0.72)";if(x(),t.fillStyle=g,t.fill(),u(),t.fillStyle=g,t.fill(),b>.01){t.save(),x(),t.clip();let y=Math.pow(b,.72)*(r-i-4),C=r-y,z=t.createLinearGradient(s,C,s,r);z.addColorStop(0,this.isDark?"rgba(148,163,184,0.44)":"rgba(148,163,184,0.52)"),z.addColorStop(1,this.isDark?"rgba(100,116,139,0.22)":"rgba(100,116,139,0.26)"),t.beginPath(),t.moveTo(s-c,C),t.quadraticCurveTo(s,C+3.5+Math.sin(this.phase)*.6,s+c,C),t.lineTo(s+c,r),t.lineTo(s-c,r),t.closePath(),t.fillStyle=z,t.fill(),t.restore()}if(t.save(),u(),t.clip(),p>.01){let y=Math.sqrt(p)*(l-r-4),C=l-y,z=l-y*.56,G=t.createLinearGradient(s,C,s,l);G.addColorStop(0,m.light),G.addColorStop(.48,m.mid),G.addColorStop(1,m.deep),t.beginPath(),t.moveTo(s-c-2,l+2),t.lineTo(s-c-2,z),t.quadraticCurveTo(s,C-4,s+c+2,z),t.lineTo(s+c+2,l+2),t.closePath(),t.fillStyle=G,t.fill(),t.beginPath(),t.moveTo(s-14,z+1),t.quadraticCurveTo(s,C-2,s+14,z+1),t.strokeStyle=m.rim,t.globalAlpha=.48+w*.32,t.lineWidth=1.4,t.stroke(),t.globalAlpha=1}if(p<.99){let y=l-Math.sqrt(p)*(l-r-6);t.strokeStyle=m.light,t.globalAlpha=.36+w*.16,t.lineWidth=1.2,t.beginPath(),t.moveTo(s,r),t.lineTo(s,y),t.stroke(),t.globalAlpha=1;for(let C of this.grains)t.beginPath(),t.arc(s+C.xOff,C.y,C.r,0,Math.PI*2),t.fillStyle=m.rim,t.globalAlpha=C.alpha,t.fill();for(let C of this.sparks)t.beginPath(),t.arc(C.x,C.y,C.r,0,Math.PI*2),t.fillStyle=m.rim,t.globalAlpha=ot(C.life,0,1)*.85,t.fill();t.globalAlpha=1}t.restore();let h=this.isDark?"rgba(255,255,255,0.24)":"rgba(100,116,139,0.38)";x(),t.strokeStyle=h,t.lineWidth=1.3,t.stroke(),u(),t.stroke();let f=t.createLinearGradient(s-c-5,0,s+c+5,0);this.isDark?(f.addColorStop(0,"#475569"),f.addColorStop(.5,"#cbd5e1"),f.addColorStop(1,"#475569")):(f.addColorStop(0,"#94a3b8"),f.addColorStop(.5,"#e2e8f0"),f.addColorStop(1,"#94a3b8")),t.fillStyle=f,t.beginPath(),t.roundRect(s-c-4,i-4,(c+4)*2,4,2),t.roundRect(s-c-4,l,(c+4)*2,4,2),t.fill(),t.beginPath(),t.roundRect(s-22,r-10,44,20,10),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.86)":"rgba(255, 255, 255, 0.92)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 11px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,s,r+.5)}};function Ce(n){let e=ot(n.pct,0,100),a=Math.round(e),o=rt(e),t=n.categories,s=n.maxTokens||1,i=[];if(t.length>0&&a>0)for(let c of t){let d=Math.max(1,Math.round(c.tokens/s*100));for(let p=0;p<d&&i.length<a;p++)i.push(`${c.label} \xB7 ${se(c.tokens)} (${c.percent}%)`)}for(;i.length<a;)i.push(`\u5DF2\u5360\u7528 ${Math.round(e)}%`);let r=n.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-grid-box" title="10\xD710 \u5149\u5B66\u6676\u683C \xB7 \u6BCF\u683C\u4EE3\u8868 1% \u4E0A\u4E0B\u6587">
      <div class="cviz-grid-10">${Array.from({length:100},(c,d)=>{let p=d<a,b=p&&d===a-1,m=Math.floor(d/10),w=d%10,x=a>1?d/(a-1):.5,u=p?Dt(o,x):r,k=p?i[d]:`\u7A7A\u95F2\u683C #${d+1}`,g=((m+w)*.14).toFixed(2),h=p&&n.animated?b?`box-shadow:0 0 7px ${o.light};`:`animation-delay:${g}s;`:"";return`<span class="${p?b?"cviz-cell is-tip":n.animated?"cviz-cell is-wave":"cviz-cell":"cviz-cell"}" style="background:${u};${h}" title="${ne(k)}"></span>`}).join("")}</div>
      <div class="cviz-mini-foot">
        <span style="color:${o.accent};font-weight:700;">${Math.round(e)}%</span>
        <span>${a}/100 \u683C</span>
      </div>
    </div>
  `}function $t(n,e,a,o){let t=(o-90)*Math.PI/180;return{x:n+a*Math.cos(t),y:e+a*Math.sin(t)}}function Et(n,e,a,o,t){let s=$t(n,e,a,o),i=$t(n,e,a,t),l=t-o>180?1:0;return`M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${a} ${a} 0 ${l} 1 ${i.x.toFixed(2)} ${i.y.toFixed(2)}`}function Le(n){let e=ot(n.pct,0,100),a=rt(e),o=64,t=68,s=48,i=-120,r=240,l=i+e/100*r,c=n.isDark?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)",d=n.isDark?"rgba(255,255,255,0.22)":"rgba(15,23,42,0.22)",p=n.isDark?"#f8fafc":"#0f172a",b=n.isDark?"#989fae":"#64748b",m=Array.from({length:21},(k,g)=>{let h=i+g/20*r,f=g%5===0||g===12||g===16,y=$t(o,t,s-(f?10.5:7.5),h),C=$t(o,t,s-5,h),z=g===16?"#fb7185":g===12?"#fbbf24":d;return`<line x1="${y.x.toFixed(1)}" y1="${y.y.toFixed(1)}" x2="${C.x.toFixed(1)}" y2="${C.y.toFixed(1)}" stroke="${z}" stroke-width="${f?1.4:.85}" stroke-linecap="round" />`}).join(""),w=Math.max(i+2,l),x=Et(o,t,s,i,w),u=$t(o,t,s,w);return`
    <svg class="cviz-svg" viewBox="0 0 128 124" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${a.deep}" />
          <stop offset="55%" stop-color="${a.mid}" />
          <stop offset="100%" stop-color="${a.light}" />
        </linearGradient>
      </defs>
      <path d="${Et(o,t,s,i,i+r)}" fill="none" stroke="${c}" stroke-width="8.5" stroke-linecap="round" />
      <path d="${Et(o,t,s,i+r*.6,i+r*.8)}" fill="none" stroke="rgba(245,158,11,0.22)" stroke-width="8.5" />
      <path d="${Et(o,t,s,i+r*.8,i+r)}" fill="none" stroke="rgba(244,63,94,0.26)" stroke-width="8.5" stroke-linecap="round" />
      ${m}
      ${e>.5?`<path d="${x}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="8.5" stroke-linecap="round" />`:""}
      ${e>2&&n.animated?`<path class="cviz-arc-flow" d="${x}" fill="none" stroke="${a.rim}" stroke-width="3" stroke-linecap="round" opacity="0.65" />`:""}
      ${e>.5?`${n.animated?`<circle class="cviz-knob-ping" cx="${u.x.toFixed(1)}" cy="${u.y.toFixed(1)}" r="5" fill="none" stroke="${a.light}" stroke-width="1.6" />`:""}
             <circle cx="${u.x.toFixed(1)}" cy="${u.y.toFixed(1)}" r="4.8" fill="${a.rim}" stroke="${a.mid}" stroke-width="2" />`:""}
      <text x="${o}" y="${t+2}" text-anchor="middle" fill="${p}" font-size="20" font-weight="700">${Math.round(e)}%</text>
      <text x="${o}" y="${t+18}" text-anchor="middle" fill="${a.accent}" font-size="9.5" font-weight="600">${a.statusText}</text>
      <text x="22" y="112" text-anchor="middle" fill="${b}" font-size="8.5">0</text>
      <text x="106" y="112" text-anchor="middle" fill="${b}" font-size="8.5">100</text>
    </svg>
  `}function Ee(n){let e=ot(n.pct,0,100),a=12,o=Math.round(e/100*a),t=rt(e),s=n.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-prism-wrap" title="12 \u8282\u540C\u8272\u7CFB\u5149\u5B66\u68F1\u955C\u6301\u7EED\u5145\u80FD\u67F1">
      <div class="cviz-prism-col">${Array.from({length:a},(r,l)=>{let c=a-1-l,d=c<o,p=d&&c===o-1,b=a>1?c/(a-1):.5,m=Dt(t,b),w=(c*.13).toFixed(2),x=d?`background:linear-gradient(90deg, ${m}, ${Ot(m,t.rim,.25)});box-shadow:inset 0 1px 0 rgba(255,255,255,0.42)${p?`, 0 0 9px ${t.mid}`:""};${n.animated?`animation-delay:${w}s;`:""}`:`background:${s};`;return`<div class="${d?p&&n.animated?"cviz-prism-seg is-top-glow":n.animated?"cviz-prism-seg is-charge":"cviz-prism-seg":"cviz-prism-seg"}" style="${x}"></div>`}).join("")}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${t.accent};">${Math.round(e)}%</span>
        <span>0%</span>
      </div>
    </div>
  `}function He(n){let e=ot(n.pct,0,100),a=ot(n.cacheHitRate,0,100),o=rt(e),t=64,s=64,i=49,r=35,l=2*Math.PI*i,c=2*Math.PI*r,d=n.isDark?"rgba(255,255,255,0.09)":"rgba(15,23,42,0.08)",p=n.isDark?"#f8fafc":"#0f172a",b=n.isDark?"#989fae":"#64748b",m="",w=n.categories;if(w.length>0&&n.maxTokens>0){let g=0,h=w.filter(f=>f.tokens>0);m=h.map((f,y)=>{let C=ot(f.tokens/n.maxTokens,0,1-g);if(C<=.003)return"";let z=Math.max(2,C*l-(h.length>1?1.8:0)),G=-g*l;g+=C;let q=h.length>1?y/(h.length-1):.5,J=Dt(o,.15+q*.75);return`<circle cx="${t}" cy="${s}" r="${i}" fill="none" stroke="${J}" stroke-width="8.5" stroke-dasharray="${z.toFixed(2)} ${(l-z).toFixed(2)}" stroke-dashoffset="${G.toFixed(2)}" transform="rotate(-90 ${t} ${s})"><title>${ne(f.label)}: ${se(f.tokens)} (${f.percent}%)</title></circle>`}).join("")}else if(e>0){let g=e/100*l;m=`<circle cx="${t}" cy="${s}" r="${i}" fill="none" stroke="${o.mid}" stroke-width="8.5" stroke-linecap="round" stroke-dasharray="${g.toFixed(2)} ${(l-g).toFixed(2)}" transform="rotate(-90 ${t} ${s})" />`}let x=a/100*c,u=e/100*360,k=$t(t,s,i,u);return`
    <svg class="cviz-svg" viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="${t}" cy="${s}" r="${i}" fill="none" stroke="${d}" stroke-width="8.5" />
      ${m}
      ${n.animated?`<g class="cviz-orbit-spin" style="transform-origin:${t}px ${s}px;">
               <circle cx="${t}" cy="${s}" r="${i}" fill="none" stroke="${o.rim}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="22 ${(l-22).toFixed(1)}" opacity="0.62" />
             </g>`:""}
      ${e>1&&n.animated?`<circle class="cviz-knob-ping" cx="${k.x.toFixed(1)}" cy="${k.y.toFixed(1)}" r="4.5" fill="none" stroke="${o.light}" stroke-width="1.4" />`:""}
      <circle cx="${t}" cy="${s}" r="${r}" fill="none" stroke="${d}" stroke-width="5.5" />
      ${a>0?`<circle class="${n.animated?"cviz-ring-breathe":""}" cx="${t}" cy="${s}" r="${r}" fill="none" stroke="${o.light}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${x.toFixed(2)} ${(c-x).toFixed(2)}" transform="rotate(-90 ${t} ${s})" opacity="0.72" />`:""}
      <text x="${t}" y="${s-1}" text-anchor="middle" fill="${p}" font-size="17" font-weight="700">${Math.round(e)}%</text>
      <text x="${t}" y="${s+14}" text-anchor="middle" fill="${o.accent}" font-size="9" font-weight="600">\u7F13\u5B58 ${Math.round(a)}%</text>
      <text x="${t}" y="${s+25}" text-anchor="middle" fill="${b}" font-size="8">\u5916\u5360 / \u5185\u7F13</text>
    </svg>
  `}var Ht=class{constructor(e,a){this.container=e;this.style=a}style;vial=null;orb=null;hourglass=null;lastData=null;getStyle(){return this.style}setStyle(e,a){e!==this.style&&(this.teardownActive(),this.style=e);let o=a??this.lastData;o&&this.update(o)}update(e){if(this.lastData=e,this.style==="vial"){if(this.vial)this.vial.setTheme(e.isDark);else{this.container.innerHTML='<canvas class="cviz-vial-canvas" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>';let a=this.container.querySelector("canvas");a&&(this.vial=new Lt(a,{isDark:e.isDark}))}this.vial?.setPercent(e.pct,e.animated);return}if(this.style==="orb"){if(!this.orb){this.container.innerHTML='<canvas class="cviz-orb-canvas" title="\u79FB\u52A8\u9F20\u6807\u6643\u52A8\u6C34\u6676\u7403\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6D41\u4F53\u6CE2"></canvas>';let a=this.container.querySelector("canvas");a&&(this.orb=new Gt(a,e.isDark))}this.orb?.update(e.pct,e.isDark,e.animated);return}if(this.style==="hourglass"){if(!this.hourglass){this.container.innerHTML='<canvas class="cviz-hg-canvas" title="\u6298\u5149\u6C99\u6F0F\uFF1A\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\uFF0C\u4E0B\u8154\u6301\u7EED\u6D41\u6C99"></canvas>';let a=this.container.querySelector("canvas");a&&(this.hourglass=new Vt(a,e.isDark))}this.hourglass?.update(e.pct,e.isDark,e.animated);return}this.teardownActive(),this.style==="grid"?this.container.innerHTML=Ce(e):this.style==="gauge"?this.container.innerHTML=Le(e):this.style==="prism"?this.container.innerHTML=Ee(e):this.style==="rings"&&(this.container.innerHTML=He(e))}destroy(){this.teardownActive(),this.container.innerHTML=""}teardownActive(){this.vial&&(this.vial.destroy(),this.vial=null),this.orb&&(this.orb.destroy(),this.orb=null),this.hourglass&&(this.hourglass.destroy(),this.hourglass=null)}};function ie(n){let e=n?"#989fae":"#64748b",a=n?"rgba(255,255,255,0.08)":"rgba(148,163,184,0.22)";return`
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
      background: ${n?"rgba(0,0,0,0.26)":"rgba(241,245,249,0.9)"};
      border: 1px solid ${a};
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
      background: ${n?"rgba(0,0,0,0.28)":"rgba(241,245,249,0.92)"};
      border: 1px solid ${a};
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
  `}var dt=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],Bt=[{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Gemini 4 Neon",familyKey:"neon",matchRegex:/gemini.*neon|\bneon\b/i,excludeRegex:/orchestrator/i},{symbol:"C",tone:"violet",color:"#8b5cf6",accent:"#c4b5fd",displayName:"Gemini 4 Carbon",familyKey:"carbon",matchRegex:/gemini.*carbon|\bcarbon\b/i,excludeRegex:/orchestrator/i},{symbol:"Ar",tone:"mint",color:"#14b8a6",accent:"#5eead4",displayName:"Gemini 4 Argon",familyKey:"argon",matchRegex:/gemini.*argon|\bargon\b/i,excludeRegex:/orchestrator/i},{symbol:"H",tone:"sky",color:"#38bdf8",accent:"#7dd3fc",displayName:"Gemini 4 Hydrogen",familyKey:"hydrogen",matchRegex:/gemini.*hydrogen|\bhydrogen\b|flash[-_\s]?lite/i,excludeRegex:/orchestrator/i},{symbol:"F",tone:"sky",color:"#06b6d4",accent:"#67e8f9",displayName:"Gemini 3.8 Flash",familyKey:"flash",matchRegex:/\bflash\b/i,excludeRegex:/lite/i},{symbol:"O",tone:"amber",color:"#f59e0b",accent:"#fde68a",displayName:"Orchestrator \u7F16\u6392\u5668",familyKey:"orchestrator",matchRegex:/orchestrator/i},{symbol:"Kr",tone:"violet",color:"#a855f7",accent:"#d8b4fe",displayName:"Claude Opus",familyKey:"opus",matchRegex:/claude.*opus|\bopus\b/i},{symbol:"Si",tone:"mint",color:"#10b981",accent:"#6ee7b7",displayName:"Claude Sonnet",familyKey:"sonnet",matchRegex:/claude.*sonnet|\bsonnet\b/i},{symbol:"Xe",tone:"amber",color:"#eab308",accent:"#fef08a",displayName:"GPT-OSS / \u7B2C\u4E09\u65B9",familyKey:"gpt",matchRegex:/gpt|o3|o4|oss/i}],ht={He:{heat:"low",label:"\u6781\u901F\u51B7\u5374 \xB7 \u5207\u81F3 Low"},N:{heat:"low",label:"\u8F7B\u76C8\u60F0\u5316 \xB7 \u5207\u81F3 Low"},B:{heat:"medium",label:"\u7A33\u6001\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Mg:{heat:"medium",label:"\u5E73\u8861\u50AC\u5316 \xB7 \u5207\u81F3 Medium"},Al:{heat:"medium",label:"\u65E5\u5E38\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Ti:{heat:"high",label:"\u9AD8\u5F3A\u589E\u538B \xB7 \u5207\u81F3 High"},Fe:{heat:"high",label:"\u6DF1\u5EA6\u50AC\u5316 \xB7 \u5207\u81F3 High"},Co:{heat:"high",label:"\u84DD\u7130\u63A8\u7406 \xB7 \u5207\u81F3 High"},Au:{heat:"high",label:"\u9AD8\u9636\u7194\u70BC \xB7 \u5207\u81F3 High"},Pt:{heat:"xhigh",label:"\u8D85\u9891\u50AC\u5316 \xB7 \u5207\u81F3 Extra High"},W:{heat:"xhigh",label:"\u6781\u6E29\u805A\u7126 \xB7 \u5207\u81F3 Extra High"},Ir:{heat:"xhigh",label:"\u6781\u9650\u63A8\u5BFC \xB7 \u5207\u81F3 Extra High"}},At=["Ge","Cu","Zn","Ag","Sn","Ga","Zr","Nb"],Wt=new Set(Bt.map(n=>n.symbol)),Ut=new Map(Bt.map(n=>[n.symbol,n])),Yt=new Set(["Li","Na","K","Rb","Cs","Fr"]),jt=new Set(["F","Cl","Br","I","At","Ts"]),Pe=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),re=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),le=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),Be=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function Ae(n){return re.has(n)?"radioactive":Wt.has(n)?"core":Yt.has(n)?"alkali":jt.has(n)?"halogen":Pe.has(n)?"noble":le.has(n)?"metal":"other"}var Mt=Be.map(([n,e,a,o,t,s,i,r,l])=>({z:n,symbol:e,zhName:a,enName:o,mass:t,row:s,col:i,family:Ae(e),familyLabel:r,intro:l,radioactive:re.has(e),heavy:le.has(e)}));var wt=["low","medium","high","xhigh"];function Kt(n){return/\bxhigh\b|extra\s*high|\bmax\b/i.test(n)?"xhigh":/(?<!extra\s)\bhigh\b/i.test(n)?"high":/\bmedium\b|\bmed\b/i.test(n)?"medium":/\blow\b|minimal/i.test(n)?"low":null}function Xt(n){return n.replace(/\((?:extra\s*high|xhigh|high|medium|med|low|minimal|max)\)/gi,"").replace(/\b(?:extra\s*high|xhigh|high|medium|low)\b/gi,"").replace(/\s+/g," ").trim()}function gt(n){return String(n).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}var Ft=class{constructor(e,a){this.callbacks=a;e.innerHTML=`
      <div class="mlab-panel" data-heat="medium" data-stability="calm">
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
            ${a?.onClose?'<button type="button" class="mlab-close-btn" title="\u6536\u8D77">\xD7</button>':""}
          </div>
        </div>

        <div class="mlab-table-wrap">
          <div class="mlab-grid mlab-main-grid">
            <div class="mlab-recess">
              <div class="mlab-recess-brand">Model Lab</div>
              <div class="mlab-recess-sub">\u9AD8\u4EAE\u5143\u7D20\u7ED1\u5B9A\u771F\u5B9E\u6A21\u578B \xB7 \u50AC\u5316\u5242\u6216\u4E0B\u65B9\u6863\u4F4D\u5207\u601D\u8003\u7B49\u7EA7</div>
              <div class="mlab-bio-card" hidden></div>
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
                ${dt.map(t=>`<button type="button" class="mlab-heat-btn ${t.id==="medium"?"is-active":""}" data-heat="${t.id}" title="${t.label}\uFF1A${t.desc}">${t.shortLabel}</button>`).join("")}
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
    `,this.panelEl=e.querySelector(".mlab-panel"),this.activeSymEl=e.querySelector(".mlab-cur-sym"),this.activeNameEl=e.querySelector(".mlab-cur-name"),this.stabilityPillEl=e.querySelector(".mlab-stability-pill"),this.recessTitleEl=e.querySelector(".mlab-recess-brand"),this.recessSubEl=e.querySelector(".mlab-recess-sub"),this.bioCardEl=e.querySelector(".mlab-bio-card"),this.slotsEl=e.querySelector(".mlab-slots-row"),this.targetPreviewEl=e.querySelector(".mlab-target-preview"),this.brewBtnEl=e.querySelector(".mlab-brew-btn"),this.toastEl=e.querySelector(".mlab-birth-toast"),this.flaskSlotEl=e.querySelector(".mlab-flask-slot");let o=e.querySelector(".mlab-flask-mount");this.flask=new Ct(o,"mlab"),this.panelEl.querySelector(".mlab-close-btn")?.addEventListener("click",()=>{this.callbacks?.onClose?.()}),this.buildGrid(),this.rebuildBindings(),this.renderSlots(),this.bindControls(),this.refreshPreviewAndHeatSupport()}quotaModels=[];hostChoices=[];currentSelectedLabel="";bindingBySymbol=new Map;slots=[];heat="medium";brewing=!1;activeBadgeSymbol="Ne";activeModelTitle="Gemini 4 Neon";flask=null;vialAnimated=!0;autoCloseTimer=null;cellByCoord=new Map;cellBySymbol=new Map;panelEl;activeSymEl;activeNameEl;stabilityPillEl;recessTitleEl;recessSubEl;bioCardEl;slotsEl;targetPreviewEl;brewBtnEl;toastEl;flaskSlotEl;setAnimated(e){this.vialAnimated=e,this.flask?.setAnimated(e)}setModels(e){this.quotaModels=e,this.rebuildBindings(),this.refreshPreviewAndHeatSupport()}setHostModelChoices(e,a){if(this.hostChoices=e.filter(o=>!!o.label),a){this.currentSelectedLabel=a;let o=Kt(a);o&&this.applyHeatUi(o,!1)}this.rebuildBindings(),this.syncActiveBadgeFromCurrent(),this.refreshPreviewAndHeatSupport()}destroy(){this.cancelAutoClose(),this.flask?.destroy();for(let e of document.querySelectorAll(".mlab-fly-drop, .mlab-boom-canvas"))e.remove()}cancelAutoClose(){this.autoCloseTimer!==null&&(window.clearTimeout(this.autoCloseTimer),this.autoCloseTimer=null)}lookupQuotaPct(e,a){let o=e.toLowerCase(),t=(a||"").toLowerCase(),s=this.quotaModels.find(i=>{let r=i.label.toLowerCase(),l=i.modelId.toLowerCase();return r===o||t&&l===t||r.includes(Xt(o))});return s?s.remainingPercent:null}rebuildBindings(){this.bindingBySymbol.clear();let e=this.hostChoices.length>0?this.hostChoices.map(t=>({...t,remainingPercent:t.remainingPercent??this.lookupQuotaPct(t.label,t.modelId)})):this.quotaModels.map(t=>({label:t.label,modelId:t.modelId,tagTitle:t.tagTitle,remainingPercent:t.remainingPercent})),a=new Set;for(let t of Bt){let s=e.filter(l=>{if(a.has(l))return!1;let c=`${l.label} ${l.modelId||""}`;return!(!t.matchRegex.test(c)||t.excludeRegex&&t.excludeRegex.test(c))});if(s.length===0)continue;for(let l of s)a.add(l);let i=s.map(l=>({choice:l,heat:Kt(l.label),subVariant:t.symbol==="O"?l.label.match(/\(([^)]+)\)/)?.[1]?.toLowerCase():void 0})),r=Array.from(new Set(i.map(l=>l.heat).filter(l=>l!==null))).sort((l,c)=>wt.indexOf(l)-wt.indexOf(c));this.bindingBySymbol.set(t.symbol,{symbol:t.symbol,familyLabel:Xt(s[0].label)||t.displayName,tone:t.tone,color:t.color,accent:t.accent,variants:i,supportedHeats:r})}let o=e.filter(t=>!a.has(t));if(o.length>0){let t=new Map;for(let i of o){let r=Xt(i.label)||i.label,l=t.get(r)||[];l.push(i),t.set(r,l)}let s=0;for(let[i,r]of t.entries()){for(;s<At.length&&this.bindingBySymbol.has(At[s]);)s++;let l=At[s++];if(!l)break;let c=r.map(p=>({choice:p,heat:Kt(p.label)})),d=Array.from(new Set(c.map(p=>p.heat).filter(p=>p!==null))).sort((p,b)=>wt.indexOf(p)-wt.indexOf(b));this.bindingBySymbol.set(l,{symbol:l,familyLabel:i,tone:"sky",color:"#38bdf8",accent:"#7dd3fc",variants:c,supportedHeats:d})}}this.refreshElementBadges()}syncActiveBadgeFromCurrent(){if(!this.currentSelectedLabel)return;let e=this.currentSelectedLabel.toLowerCase();for(let[a,o]of this.bindingBySymbol.entries()){let t=o.variants.find(s=>s.choice.label.toLowerCase()===e);if(t){this.activeBadgeSymbol=a,this.activeModelTitle=t.choice.label,this.updateActivePill();return}}this.activeModelTitle=this.currentSelectedLabel,this.updateActivePill()}evaluateStability(){let e=this.slots.length;if(e===0)return{unstable:!1,level:"calm",reason:"\u5C31\u7EEA"};let a=this.slots.filter(r=>r.radioactive).length,o=this.slots.filter(r=>!this.bindingBySymbol.has(r.symbol)&&!Wt.has(r.symbol)&&!ht[r.symbol]).length,t=this.slots.some(r=>Yt.has(r.symbol)),s=this.slots.some(r=>jt.has(r.symbol)&&!this.bindingBySymbol.has(r.symbol)),i=this.heat==="high"||this.heat==="xhigh";return a>=2||a>=1&&i&&e>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:t&&(s||this.slots.some(r=>r.symbol==="Cl"||r.symbol==="Br"))?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u5364\u7D20\u5267\u70C8\u653E\u70ED"}:o>=3||e>=4&&o>=2?{unstable:!0,level:"critical",reason:"\u672A\u77E5\u6742\u8D28\u6676\u683C\u574D\u584C"}:o>=2||a===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let e=this.evaluateStability();return this.panelEl.dataset.stability=e.level,this.brewBtnEl.classList.toggle("is-danger",e.unstable),this.brewing||(this.brewBtnEl.textContent=e.unstable?"\u5F15\u7206 \u26A1":"\u5207\u6362"),this.stabilityPillEl.className=`mlab-stability-pill is-${e.level}`,this.stabilityPillEl.textContent=e.level==="critical"?`\u26A0 ${e.reason}`:e.reason,e}buildGrid(){let e=this.panelEl.querySelector(".mlab-main-grid"),a=this.panelEl.querySelector(".mlab-f-grid");for(let o of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let t=document.createElement("div");t.className="mlab-range-marker",t.style.gridRow=String(o.row),t.style.gridColumn=String(o.col),t.textContent=o.text,e.appendChild(t)}for(let o of Mt){let t=document.createElement("button");t.type="button",t.className="mlab-cell",t.dataset.symbol=o.symbol,t.textContent=o.symbol,o.radioactive&&t.classList.add("is-radioactive"),ht[o.symbol]&&t.classList.add("is-catalyst"),o.row<=7?(t.style.gridRow=String(o.row),t.style.gridColumn=String(o.col),e.appendChild(t)):(t.style.gridRow=String(o.row-7),t.style.gridColumn=String(o.col),a.appendChild(t)),this.cellByCoord.set(`${o.row}:${o.col}`,t),this.cellBySymbol.set(o.symbol,t),t.addEventListener("mouseenter",()=>this.onHoverElement(o)),t.addEventListener("focus",()=>this.onHoverElement(o)),t.addEventListener("click",()=>this.onPickElement(o,t)),t.addEventListener("dblclick",s=>{s.preventDefault(),!(this.brewing||!this.bindingBySymbol.has(o.symbol))&&(this.slots=[o],this.renderSlots(),this.syncFlaskFromSlots(!0),this.refreshPreviewAndHeatSupport(),this.runBrew(!0))})}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.refreshRecessDefault()})}refreshRecessDefault(){let e=this.evaluateStability();if(e.level==="critical"){this.recessTitleEl.textContent="\u26A1 \u914D\u65B9\u5931\u7A33\u9884\u8B66",this.recessSubEl.textContent=`${e.reason} \xB7 \u70B9\u51FB\u300C\u5F15\u7206 \u26A1\u300D\u89E6\u53D1\u8FC7\u8F7D\u91CD\u7F6E`;return}let a=this.bindingBySymbol.size;this.recessTitleEl.textContent="Model Lab",this.recessSubEl.textContent=a>0?`\u5DF2\u7ED1\u5B9A ${a} \u7EC4\u771F\u5B9E\u6A21\u578B\uFF08\u5171 ${this.hostChoices.length||this.quotaModels.length} \u6863\uFF09\xB7 \u6ED1\u8FC7\u67E5\u770B\u5143\u7D20\u4E0E\u5BF9\u5E94\u6A21\u578B`:"\u9AD8\u4EAE\u5143\u7D20\u9009\u6A21\u578B \xB7 \u50AC\u5316\u5242\u6216\u4E0B\u65B9\u6863\u4F4D\u5207\u601D\u8003\u7B49\u7EA7"}refreshElementBadges(){for(let[e,a]of this.cellBySymbol.entries()){a.classList.remove("is-featured","tone-mint","tone-violet","tone-coral","tone-amber","tone-sky");let o=this.bindingBySymbol.get(e),t=Ut.get(e),s=ht[e],i=Mt.find(r=>r.symbol===e);if(o){a.classList.add("is-featured",`tone-${o.tone}`);let r=o.supportedHeats.length>0?o.supportedHeats.map(l=>l.toUpperCase()).join("/"):"\u9ED8\u8BA4";a.title=`${i?.zhName||e} (${e}) \u2192 ${o.familyLabel} [${r}]\uFF08\u53CC\u51FB\u79D2\u5207\uFF09`}else t&&this.hostChoices.length===0&&this.quotaModels.length===0?(a.classList.add("is-featured",`tone-${t.tone}`),a.title=`${i?.zhName||e} (${e}) \u2192 ${t.displayName}`):s&&i?a.title=`${i.zhName} (${e}) \xB7 \u601D\u8003\u50AC\u5316\u5242\uFF1A${s.label}`:i&&(a.title=`#${i.z} ${i.zhName} (${i.enName})`)}this.refreshRecessDefault()}onHoverElement(e){let a=this.bindingBySymbol.get(e.symbol),o=ht[e.symbol],t=e.radioactive?"tone-radio":a?`tone-${a.tone}`:o?"tone-amber":"tone-neutral",s="";if(a){let i=a.supportedHeats.length>0?a.supportedHeats.map(c=>dt.find(d=>d.id===c)?.shortLabel||c).join("/"):"\u6807\u51C6",r=a.variants[0]?.choice.remainingPercent,l=r!=null?` \xB7 ${r}%`:"";s=`<div class="mlab-bio-quota">\u2726 <strong>${gt(a.familyLabel)}</strong> \xB7 ${i}${l}</div>`}else o&&(s=`<div class="mlab-bio-quota is-cat">\u26A1 \u601D\u8003\u50AC\u5316\u5242\uFF1A${gt(o.label)}</div>`);this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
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
        ${s}
      </div>
    `}triggerGridRipple(e){if(this.vialAnimated)for(let a of Mt){if(a.symbol===e.symbol)continue;let o=Math.hypot(a.row-e.row,a.col-e.col);if(o>3)continue;let t=this.cellByCoord.get(`${a.row}:${a.col}`);if(!t)continue;let s=Math.round(o*36);window.setTimeout(()=>{t.classList.add("is-ripple-pulse"),window.setTimeout(()=>t.classList.remove("is-ripple-pulse"),240)},s)}}applyHeatUi(e,a=!0){this.heat=e,this.panelEl.dataset.heat=e,this.brewBtnEl.dataset.heat=e,this.flaskSlotEl.dataset.heat=e;for(let o of this.panelEl.querySelectorAll(".mlab-heat-btn"))o.classList.toggle("is-active",o.dataset.heat===e);a&&this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport()}onPickElement(e,a){if(this.cancelAutoClose(),this.brewing)return;this.slots.length>=5&&this.slots.shift(),this.slots.push(e),a.classList.add("is-picked-flash"),window.setTimeout(()=>a.classList.remove("is-picked-flash"),220),this.triggerGridRipple(e);let o=ht[e.symbol];if(o)this.applyHeatUi(o.heat,!1);else if(this.bindingBySymbol.has(e.symbol)){let i=this.slots.filter(l=>l.symbol===e.symbol).length,r=this.bindingBySymbol.get(e.symbol);if(i>=2){let l=r.supportedHeats.includes("xhigh")?"xhigh":r.supportedHeats[r.supportedHeats.length-1]||"high";this.applyHeatUi(l,!1)}else if(r.supportedHeats.length>0&&!r.supportedHeats.includes(this.heat)){let l=this.pickVariantForHeat(r,this.heat).actualHeat;this.applyHeatUi(l,!1)}}let t=this.bindingBySymbol.get(e.symbol),s=e.radioactive?"#c8c946":t?.color||(o?"#f59e0b":e.family==="alkali"?"#fb7185":"#60a5fa");this.vialAnimated?this.launchParabolaDrop(a,e.symbol,s,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.refreshPreviewAndHeatSupport()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let e=Mt.filter(o=>!this.bindingBySymbol.has(o.symbol)&&!ht[o.symbol]),a=[];for(let o=0;o<5;o++)a.push(e[Math.floor(Math.random()*e.length)]);a.forEach((o,t)=>{window.setTimeout(()=>{if(this.brewing)return;let s=this.cellByCoord.get(`${o.row}:${o.col}`);s&&this.onPickElement(o,s)},t*75)})}launchParabolaDrop(e,a,o,t){if(!this.flask){t();return}let s=e.getBoundingClientRect(),i=s.left+s.width/2,r=s.top+s.height/2,l=this.flask.getMouthClientPoint(),c=l.x,d=l.y,p=document.createElement("div");p.className="mlab-fly-drop",p.textContent=a,p.style.left=`${i}px`,p.style.top=`${r}px`,p.style.setProperty("--drop-color",o),document.body.appendChild(p);let b=performance.now(),m=310,w=(i+c)*.5,x=Math.min(r,d)-42,u=k=>{let g=Math.min(1,(k-b)/m);if(g<.22){let h=g/.22;p.style.transform=`translate(-50%, -50%) scale(${1+h*.16}) rotate(${h*12}deg)`,p.style.borderRadius="5px"}else{let h=(g-.22)/.78,f=1-Math.pow(1-h,2.2),y=1-f,C=y*y*i+2*y*f*w+f*f*c,z=y*y*r+2*y*f*x+f*f*d;p.style.left=`${C}px`,p.style.top=`${z}px`,p.style.transform=`translate(-50%, -50%) scale(${1.16-f*.72})`,p.style.borderRadius=`${5+f*18}px`,f>.35&&(p.textContent="")}g<1&&p.isConnected?requestAnimationFrame(u):p.isConnected&&(p.remove(),t())};window.setTimeout(()=>{p.isConnected&&(p.remove(),t())},m+160),requestAnimationFrame(u)}syncFlaskFromSlots(e){let a=this.slots.length,o=this.evaluateStability(),t=a===0?.18:Math.min(.78,.2+a*.11),s=this.resolveBrewOutcome(),i=s.color,r=s.accent;o.level==="critical"?(i="#d9c638",r="#f7fa8c"):o.level==="volatile"&&(i="#f59e0b",r="#fde68a"),this.flask?.update({level:t,color:i,accentColor:r,agitation:o.level==="critical"?.68:this.heat==="xhigh"?.42:o.level==="volatile"?.35:.14,bubbleRate:o.level==="critical"?.88:this.heat==="xhigh"?.58:o.level==="volatile"?.45:.18,steamRate:o.level==="critical"?.75:this.heat==="xhigh"?.42:o.level==="volatile"?.22:0},e?.75:0),e&&this.flask?.splash(.8)}renderSlots(){let e=[];for(let a=0;a<5;a++){let o=this.slots[a];if(!o)e.push('<div class="mlab-slot is-empty"></div>');else{let t=this.bindingBySymbol.get(o.symbol),s=ht[o.symbol],i=o.radioactive?"tone-radio":t?`tone-${t.tone}`:s?"tone-amber":o.family==="alkali"?"tone-coral":"tone-neutral";e.push(`<button type="button" class="mlab-slot is-filled ${i}" data-slot-idx="${a}" title="\u70B9\u51FB\u79FB\u9664 ${o.zhName} (${o.symbol})">${o.symbol}</button>`)}}this.slotsEl.innerHTML=e.join("");for(let a of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))a.addEventListener("click",()=>{if(this.brewing)return;let o=Number(a.dataset.slotIdx);Number.isInteger(o)&&(this.slots.splice(o,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())})}bindControls(){let e=this.panelEl.querySelectorAll(".mlab-heat-btn");for(let a of e)a.addEventListener("click",()=>{if(this.brewing)return;let o=a.dataset.heat||"medium";this.applyHeatUi(o,!0)});this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew(!1)})}resolveActiveBinding(){let e=this.slots.map(o=>o.symbol);if(e.includes("O")&&this.bindingBySymbol.has("O")){let o=e.includes("Ne")?"neon":e.includes("C")?"carbon":e.includes("Ar")?"argon":void 0;return{binding:this.bindingBySymbol.get("O"),subHint:o}}for(let o=this.slots.length-1;o>=0;o--){let t=this.bindingBySymbol.get(this.slots[o].symbol);if(t)return{binding:t}}return this.bindingBySymbol.has(this.activeBadgeSymbol)?{binding:this.bindingBySymbol.get(this.activeBadgeSymbol)}:{binding:this.bindingBySymbol.values().next().value??null}}pickVariantForHeat(e,a,o){if(o){let l=e.variants.find(c=>c.subVariant===o||c.choice.label.toLowerCase().includes(o));if(l)return{choice:l.choice,actualHeat:l.heat??a}}let t=e.variants.find(l=>l.heat===a);if(t)return{choice:t.choice,actualHeat:a};let s=wt.indexOf(a),i=e.variants[0],r=99;for(let l of e.variants){let c=l.heat?wt.indexOf(l.heat):1,d=Math.abs(c-s);d<r&&(r=d,i=l)}return{choice:i.choice,actualHeat:i.heat??a}}resolveBrewOutcome(){let e=this.evaluateStability();if(e.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:e.reason};let{binding:a,subHint:o}=this.resolveActiveBinding();if(a){let{choice:i,actualHeat:r}=this.pickVariantForHeat(a,this.heat,o);return{symbol:a.symbol,name:i.label,modelId:i.modelId,appliedHeat:r,tone:a.tone,color:a.color,accent:a.accent,remainingPercent:i.remainingPercent}}let t=Ut.get("Ne"),s=dt.find(i=>i.id===this.heat)?.label||"Medium";return{symbol:t.symbol,name:`${t.displayName} (${s})`,appliedHeat:this.heat,tone:t.tone,color:t.color,accent:t.accent}}refreshPreviewAndHeatSupport(){let e=this.updateStabilityUi(),{binding:a}=this.resolveActiveBinding();for(let t of this.panelEl.querySelectorAll(".mlab-heat-btn")){let s=t.dataset.heat,i=!a||a.supportedHeats.length===0||a.supportedHeats.includes(s);t.classList.toggle("is-dim",!i)}if(e.unstable){this.targetPreviewEl.innerHTML=`<span class="mlab-prev-warn">\u26A0 ${gt(e.reason)}</span>`;return}let o=this.resolveBrewOutcome();this.targetPreviewEl.innerHTML=`<span class="mlab-prev-arrow">\u2192</span><strong title="${gt(o.name)}">${gt(o.name)}</strong>`}runBrew(e){this.cancelAutoClose(),this.brewing=!0;let a=this.resolveBrewOutcome(),o=a.appliedHeat==="xhigh",t=a.appliedHeat==="high"||o;if(a.explosive){this.brewBtnEl.textContent="\u8FC7\u8F7D!!",this.brewBtnEl.classList.add("is-brewing"),this.panelEl.classList.add("is-overload-shake"),this.flask?.update({level:Math.max(.48,Math.min(.78,.34+this.slots.length*.09)),color:"#ef4444",accentColor:"#facc15",agitation:1,bubbleRate:1,steamRate:1},1),window.setTimeout(()=>{this.panelEl.classList.remove("is-overload-shake"),this.triggerExplosiveReset(a.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94")},760);return}let s=this.callbacks?.onModelPicked?.(a.name,a.appliedHeat,a.symbol,a.modelId),i=s?s.ok!==!1:!0,r=s?.appliedLabel||a.name;this.brewBtnEl.textContent=i?"\u5DF2\u5207\u6362 \u2713":"\u672A\u751F\u6548",this.brewBtnEl.classList.add("is-brewing"),this.flask?.update({level:Math.max(.48,Math.min(.78,.34+this.slots.length*.09)),color:o?"#c084fc":t?"#f59e0b":a.color,accentColor:o?"#f5d0fe":t?"#fde68a":a.accent,agitation:o?.96:t?.85:.45,bubbleRate:.9,steamRate:t?.82:.16},1),i&&(this.currentSelectedLabel=r,this.activeBadgeSymbol=a.symbol,this.activeModelTitle=r,this.updateActivePill());let l=i?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 \u601D\u8003\uFF1A${dt.find(d=>d.id===a.appliedHeat)?.label||a.appliedHeat}`:"\u672A\u80FD\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u72B6\u6001\uFF08\u8BF7\u91CD\u8BD5\u6216\u6539\u7528\u539F\u751F\u5217\u8868\uFF09";this.showBirthToast({...a,name:r},l),i&&this.vialAnimated&&this.launchPrismSparkles(a.color,a.accent);let c=e?180:280;window.setTimeout(()=>{this.brewing=!1,this.brewBtnEl.textContent="\u5207\u6362",this.brewBtnEl.classList.remove("is-brewing"),this.flask?.update({color:a.color,accentColor:a.accent,agitation:.14,bubbleRate:.2,steamRate:0})},c),i&&this.callbacks?.onClose&&(this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.callbacks?.onClose?.()},e?520:680))}launchPrismSparkles(e,a){let o=this.flask?.getMouthClientPoint();if(!o)return;let t=document.createElement("canvas");t.className="mlab-boom-canvas";let s=Math.min(2,window.devicePixelRatio||1);t.width=Math.round(window.innerWidth*s),t.height=Math.round(window.innerHeight*s),document.body.appendChild(t);let i=t.getContext("2d");if(!i){t.remove();return}let r=[e,a,"#ffffff","#38bdf8","#c084fc"],l=Array.from({length:28},()=>{let b=-Math.PI*.15-Math.random()*Math.PI*.7,m=110+Math.random()*220;return{x:o.x+(Math.random()-.5)*16,y:o.y,vx:Math.cos(b)*m,vy:Math.sin(b)*m-35,size:2+Math.random()*3,color:r[Math.floor(Math.random()*r.length)],life:1}}),c=performance.now(),d=c,p=b=>{let m=Math.min(.05,(b-d)/1e3);d=b,i.save(),i.scale(s,s),i.clearRect(0,0,window.innerWidth,window.innerHeight);let w=0;for(let x of l)x.vy+=420*m,x.x+=x.vx*m,x.y+=x.vy*m,x.life-=1.2*m,!(x.life<=0)&&(w++,i.globalAlpha=Math.max(0,x.life),i.fillStyle=x.color,i.beginPath(),i.arc(x.x,x.y,x.size*x.life,0,Math.PI*2),i.fill());i.restore(),w>0&&b-c<1100?requestAnimationFrame(p):t.remove()};requestAnimationFrame(p)}updateActivePill(){this.activeSymEl.textContent=this.activeBadgeSymbol,this.activeNameEl.textContent=this.activeModelTitle}showBirthToast(e,a){let o=dt.find(s=>s.id===e.appliedHeat)?.label||e.appliedHeat,t=a||`\u601D\u8003\u7B49\u7EA7\uFF1A${o}`;this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${e.tone}">${e.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${gt(e.name)}</div>
        <div class="mlab-toast-sub">${gt(t)}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},240)},2200)}triggerExplosiveReset(e){let a=this.panelEl.getBoundingClientRect(),o=[],t=a.left+a.width*.5,s=a.top+a.height*.58;for(let x of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let u=x.getBoundingClientRect();if(u.width===0||u.height===0)continue;let k=u.left+u.width/2-t,g=u.top+u.height/2-s,h=Math.max(18,Math.hypot(k,g)),f=360+Math.random()*560;o.push({x:u.left,y:u.top,w:u.width,h:u.height,vx:k/h*f+(Math.random()-.5)*220,vy:g/h*f-240-Math.random()*240,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(x).backgroundColor||"#22242b",text:(x.textContent||"").trim().slice(0,6)})}let i=Array.from({length:64},()=>{let x=Math.random()*Math.PI*2,u=200+Math.random()*680;return{x:t,y:s,vx:Math.cos(x)*u,vy:Math.sin(x)*u-120,life:.7+Math.random()*.65,color:Math.random()>.4?"#fde047":"#fb7185"}}),r=Array.from({length:28},()=>({x:t+(Math.random()-.5)*200,y:s+(Math.random()-.5)*90,vx:(Math.random()-.5)*50,vy:-26-Math.random()*52,r:34+Math.random()*68,alpha:.42+Math.random()*.28,warm:Math.random()>.65})),l=document.createElement("canvas");l.className="mlab-boom-canvas";let c=Math.min(2,window.devicePixelRatio||1);l.width=Math.round(window.innerWidth*c),l.height=Math.round(window.innerHeight*c),document.body.appendChild(l);let d=l.getContext("2d");if(this.panelEl.style.transition="none",this.panelEl.style.opacity="0",!d){this.finishExplosiveReset(e),l.remove();return}let p=performance.now(),b=p,m=1350,w=x=>{let u=x-p,k=Math.min(.05,(x-b)/1e3);if(b=x,d.save(),d.scale(c,c),d.clearRect(0,0,window.innerWidth,window.innerHeight),u<180){let h=(1-u/180)*.45,f=d.createRadialGradient(t,s,8,t,s,240);f.addColorStop(0,`rgba(255, 248, 210, ${h})`),f.addColorStop(.4,`rgba(251, 113, 133, ${h*.7})`),f.addColorStop(1,"rgba(0, 0, 0, 0)"),d.fillStyle=f,d.fillRect(0,0,window.innerWidth,window.innerHeight)}for(let h of r){if(h.x+=h.vx*k,h.y+=h.vy*k,h.r+=34*k,h.alpha=Math.max(0,h.alpha-.36*k),h.alpha<=0)continue;let f=d.createRadialGradient(h.x,h.y,2,h.x,h.y,h.r);f.addColorStop(0,h.warm?`rgba(251, 146, 60, ${h.alpha*.65})`:`rgba(120, 128, 148, ${h.alpha})`),f.addColorStop(1,"rgba(0,0,0,0)"),d.fillStyle=f,d.beginPath(),d.arc(h.x,h.y,h.r,0,Math.PI*2),d.fill()}let g=u>900?Math.max(0,1-(u-900)/450):1;for(let h of o)h.vy+=1180*k,h.x+=h.vx*k,h.y+=h.vy*k,h.rot+=h.vrot*k,h.tilt+=h.vtilt*k,d.save(),d.globalAlpha=g,d.translate(h.x+h.w/2,h.y+h.h/2),d.rotate(h.rot),d.scale(1,Math.max(.25,Math.abs(Math.cos(h.tilt)))),d.fillStyle=h.color,d.fillRect(-h.w/2,-h.h/2,h.w,h.h),d.strokeStyle="rgba(255,255,255,0.22)",d.strokeRect(-h.w/2,-h.h/2,h.w,h.h),h.text&&(d.fillStyle="#fff",d.font="600 9px sans-serif",d.textAlign="center",d.textBaseline="middle",d.fillText(h.text,0,0)),d.restore();for(let h of i)h.vy+=680*k,h.x+=h.vx*k,h.y+=h.vy*k,h.life-=1.25*k,!(h.life<=0)&&(d.globalAlpha=Math.max(0,h.life),d.fillStyle=h.color,d.beginPath(),d.arc(h.x,h.y,2.2,0,Math.PI*2),d.fill());d.restore(),u<m?requestAnimationFrame(w):(l.remove(),this.finishExplosiveReset(e))};requestAnimationFrame(w)}finishExplosiveReset(e){this.slots=[],this.brewing=!1,this.renderSlots(),this.applyHeatUi("low",!1),this.syncFlaskFromSlots(!1),this.panelEl.style.transition="opacity 260ms ease",this.panelEl.style.opacity="1",this.brewBtnEl.textContent="\u5207\u6362",this.brewBtnEl.classList.remove("is-brewing"),this.refreshPreviewAndHeatSupport(),this.showBirthToast({symbol:"H",name:"\u5B9E\u9A8C\u53F0\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#3cc69e",accent:"#7be8c7"},`\u89E6\u53D1\u539F\u56E0\uFF1A${e} \xB7 \u5DF2\u5B89\u5168\u6E05\u7A7A\u914D\u65B9`)}};var lt=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function U(n){return String(n).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function H(n){let e=Math.abs(n),a=n<0?"-":"";return e>=1e9?`${a}${(e/1e9).toFixed(2)}B`:e>=1e6?`${a}${(e/1e6).toFixed(2)}M`:e>=1e3?`${a}${(e/1e3).toFixed(1)}K`:`${a}${Math.round(e)}`}function st(n,e=!1){return!Number.isFinite(n)||n<=0?"$0.000":e?n<.001?`$${n.toFixed(4)}`:`$${n.toFixed(3)}`:n<.01?`$${n.toFixed(4)}`:`$${n.toFixed(2)}`}function Qt(n){if(!n||n<=0)return"\u2014";if(n<1e3)return`${Math.round(n)}ms`;let e=n/1e3;return e<10?`\u2248${e.toFixed(1)} \u79D2`:`\u2248${Math.round(e)} \u79D2`}function bt(n){return!n||n<=0?"\u2014":n<1e3?`${Math.round(n)}ms`:`${(n/1e3).toFixed(1)}s`}function Rt(n){if(!n||n<=0)return"\u2014";let e=new Date(n),a=new Date,o=String(e.getHours()).padStart(2,"0"),t=String(e.getMinutes()).padStart(2,"0"),s=String(e.getSeconds()).padStart(2,"0");if(e.getFullYear()===a.getFullYear()&&e.getMonth()===a.getMonth()&&e.getDate()===a.getDate())return`${o}:${t}:${s}`;let r=String(e.getMonth()+1).padStart(2,"0"),l=String(e.getDate()).padStart(2,"0");return`${r}-${l} ${o}:${t}`}function Fe(n){if(!n)return"";let e=Math.max(0,Date.now()-n);return e<15e3?"\u521A\u521A":e<6e4?`${Math.floor(e/1e3)}\u79D2\u524D`:e<36e5?`${Math.floor(e/6e4)}\u5206\u524D`:`${Math.floor(e/36e5)}\u65F6\u524D`}function Zt(n){return!n||n==="Unknown"?"\u2014":n.replace(/^models\//i,"").trim()}function Re(n){if(n<6e4)return`${Math.max(1,Math.round(n/1e3))}\u79D2`;let e=Math.round(n/6e4);if(e<60)return`${e}\u5206\u949F`;let a=Math.floor(e/60),o=e%60;if(a<24)return o>0?`${a}\u5C0F\u65F6${o}\u5206`:`${a}\u5C0F\u65F6`;let t=Math.floor(a/24),s=a%24;return s>0?`${t}\u5929${s}\u5C0F\u65F6`:`${t}\u5929`}function ze(n,e){let a=new Date(n),o=new Date(e),t=i=>String(i).padStart(2,"0");return a.getFullYear()===o.getFullYear()&&a.getMonth()===o.getMonth()&&a.getDate()===o.getDate()?`${t(a.getHours())}:${t(a.getMinutes())} ~ ${t(o.getHours())}:${t(o.getMinutes())}`:`${a.getMonth()+1}/${a.getDate()} ${t(a.getHours())}:${t(a.getMinutes())} ~ ${o.getMonth()+1}/${o.getDate()} ${t(o.getHours())}:${t(o.getMinutes())}`}function Ie(n,e,a){let o=n?.recentTurns??[];if(o.length===0)return'<div class="cv-empty">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u8F6E\u6B21\u8BB0\u5F55\u540E\u81EA\u52A8\u7ED8\u5236\u8109\u51B2\u8D8B\u52BF</div>';let t=510,s=44,i=4,r=4,l=Math.max(7,Math.min(18,Math.floor((t-i*2-r*(o.length-1))/o.length))),c=o.length*l+(o.length-1)*r,d=Math.max(i,t-i-c),p=o.map(u=>e==="total"?u.usedTokens:Math.abs(u.deltaTokens)),b=Math.max(1,...p),m=o.map((u,k)=>{let g=e==="total"?u.usedTokens:Math.abs(u.deltaTokens),h=Math.max(3.5,Math.round(g/b*(s-10))),f=d+k*(l+r),y=s-3-h,C=e==="delta"&&u.deltaTokens<0,z=k===o.length-1,G=C?"#10b981":z?"#38bdf8":a?"rgba(56, 189, 248, 0.45)":"rgba(14, 165, 233, 0.42)",q=`\u7B2C ${u.idx} \u8F6E \xB7 \u4E0A\u4E0B\u6587 ${H(u.usedTokens)} \xB7 \u53D8\u5316 ${u.deltaTokens>=0?"+":""}${H(u.deltaTokens)}${u.tps?` \xB7 ${u.tps} tok/s`:""}`;return`<rect x="${f.toFixed(1)}" y="${y.toFixed(1)}" width="${l}" height="${h}" rx="2" fill="${G}"><title>${U(q)}</title></rect>`}).join(""),w=o[o.length-1],x=`${w.deltaTokens>=0?"+":""}${H(w.deltaTokens)}`;return`
    <svg class="cv-svg-chart" style="height:44px;" viewBox="0 0 ${t} ${s}" preserveAspectRatio="none">
      <line x1="0" y1="${s-3}" x2="${t}" y2="${s-3}" stroke="${a?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="1" />
      ${m}
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${o.length} \u8F6E\u4E0A\u4E0B\u6587\u8F68\u8FF9</span>
      <span>\u6700\u65B0 #${w.idx}\uFF1A${H(w.usedTokens)}\uFF08\u0394 ${x}\uFF09</span>
    </div>
  `}function qe(n,e,a){let o=(n?.recentTurns??[]).filter(M=>M.tps!==null&&M.tps>0);if(o.length===0)return'<div class="cv-empty">\u7B49\u5F85\u6D41\u5F0F\u751F\u6210\u5B8C\u6210\u540E\u663E\u793A\u5404\u8F6E\u541E\u5410\u8D8B\u52BF</div>';let t=510,s=78,i=32,r=12,l=11,c=15,d=t-i-r,p=s-l-c,b=o.map(M=>M.tps),m=Math.max(10,...b),w=Math.min(...b),x=Math.round(b.reduce((M,N)=>M+N,0)/b.length),u=Math.max(20,Math.ceil(m*1.14/10)*10),k=a?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",g=a?"#7c8496":"#94a3b8";if(e==="bar"){let N=Math.max(8,Math.min(22,Math.floor((d-4*(o.length-1))/o.length))),O=o.length*N+(o.length-1)*4,A=i+Math.max(0,d-O),tt=o.map((K,at)=>{let it=Math.max(4,Math.round(K.tps/u*p)),ft=A+at*(N+4),vt=l+p-it,mt=K.tps>=95?"#22c55e":K.tps>=50?"#f59e0b":"#f97316",xt=`\u7B2C ${K.idx} \u8F6E \xB7 ${K.tps} tok/s \xB7 TTFT ${bt(K.ttftMs)} \xB7 \u8017\u65F6 ${Qt(K.durationMs)}`;return`<rect x="${ft.toFixed(1)}" y="${vt.toFixed(1)}" width="${N}" height="${it}" rx="2.5" fill="${mt}" opacity="${at===o.length-1?"1":"0.72"}"><title>${U(xt)}</title></rect>`}).join(""),et=l+p-x/u*p;return`
      <svg class="cv-svg-chart" style="height:${s}px;" viewBox="0 0 ${t} ${s}">
        <line x1="${i}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${k}" stroke-width="1" />
        <line x1="${i}" y1="${l+p}" x2="${t-r}" y2="${l+p}" stroke="${k}" stroke-width="1" />
        <line x1="${i}" y1="${et.toFixed(1)}" x2="${t-r}" y2="${et.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 3" />
        <text x="${i-5}" y="${l+3}" text-anchor="end" fill="${g}" font-size="8.5">${u}</text>
        <text x="${i-5}" y="${et+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${x}</text>
        <text x="${i-5}" y="${l+p+2}" text-anchor="end" fill="${g}" font-size="8.5">0</text>
        ${tt}
      </svg>
      <div class="cv-chart-foot">
        <span>\u8FD1 ${o.length} \u8F6E\u6709\u6548\u6D41\u5F0F\u8F93\u51FA \xB7 \u5747\u503C ${x} tok/s</span>
        <span>\u8C37\u503C ${w} / \u5CF0\u503C ${m} tok/s</span>
      </div>
    `}let h=o.map((M,N)=>{let O=o.length===1?i+d*.5:i+N/(o.length-1)*d,A=l+p-M.tps/u*p;return{x:O,y:A,p:M}}),f=`M ${h[0].x.toFixed(1)} ${h[0].y.toFixed(1)}`;for(let M=0;M<h.length-1;M++){let N=h[Math.max(0,M-1)],O=h[M],A=h[M+1],tt=h[Math.min(h.length-1,M+2)],et=O.x+(A.x-N.x)/6,K=Math.max(l,Math.min(l+p,O.y+(A.y-N.y)/6)),at=A.x-(tt.x-O.x)/6,it=Math.max(l,Math.min(l+p,A.y-(tt.y-O.y)/6));f+=` C ${et.toFixed(1)} ${K.toFixed(1)}, ${at.toFixed(1)} ${it.toFixed(1)}, ${A.x.toFixed(1)} ${A.y.toFixed(1)}`}let y=l+p,C=`${f} L ${h[h.length-1].x.toFixed(1)} ${y.toFixed(1)} L ${h[0].x.toFixed(1)} ${y.toFixed(1)} Z`,z=l+p-x/u*p,G=h.map(({x:M,y:N,p:O},A)=>{let tt=A===h.length-1,et=O.tps>=95?"#22c55e":O.tps>=50?"#f59e0b":"#f97316",K=`\u7B2C ${O.idx} \u8F6E (${Rt(O.timestampMs)}) \xB7 ${O.tps} tok/s \xB7 TTFT ${bt(O.ttftMs)} \xB7 \u8F93\u51FA ${H(O.outputTokens)}`;return tt?`<circle cx="${M.toFixed(1)}" cy="${N.toFixed(1)}" r="6" fill="${et}" opacity="0.22" /><circle cx="${M.toFixed(1)}" cy="${N.toFixed(1)}" r="3.2" fill="${et}" stroke="${a?"#12141b":"#ffffff"}" stroke-width="1.5"><title>${U(K)}</title></circle>`:`<circle cx="${M.toFixed(1)}" cy="${N.toFixed(1)}" r="2.3" fill="${et}" stroke="${a?"#12141b":"#ffffff"}" stroke-width="1"><title>${U(K)}</title></circle>`}).join(""),q=h[h.length-1],J=Math.min(t-r-4,Math.max(i+26,q.x)),Z=Math.max(l+9,q.y-8);return`
    <svg class="cv-svg-chart" style="height:${s}px;" viewBox="0 0 ${t} ${s}">
      <defs>
        <linearGradient id="cvSpeedAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f59e0b" stop-opacity="${a?"0.32":"0.26"}" />
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.01" />
        </linearGradient>
        <linearGradient id="cvSpeedLineGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#38bdf8" />
          <stop offset="50%" stop-color="#f59e0b" />
          <stop offset="100%" stop-color="#22c55e" />
        </linearGradient>
      </defs>
      <line x1="${i}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${k}" stroke-width="1" />
      <line x1="${i}" y1="${l+p*.5}" x2="${t-r}" y2="${l+p*.5}" stroke="${k}" stroke-width="1" />
      <line x1="${i}" y1="${y}" x2="${t-r}" y2="${y}" stroke="${k}" stroke-width="1" />
      <line x1="${i}" y1="${z.toFixed(1)}" x2="${t-r}" y2="${z.toFixed(1)}" stroke="rgba(251,191,36,0.52)" stroke-width="1" stroke-dasharray="3 3" />
      <text x="${i-5}" y="${l+3}" text-anchor="end" fill="${g}" font-size="8.5">${u}</text>
      <text x="${i-5}" y="${z+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${x}</text>
      <text x="${i-5}" y="${y+2}" text-anchor="end" fill="${g}" font-size="8.5">0</text>
      ${o.length>1?`<path d="${C}" fill="url(#cvSpeedAreaGrad)" />`:""}
      ${o.length>1?`<path d="${f}" fill="none" stroke="url(#cvSpeedLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
      ${G}
      <text x="${J.toFixed(1)}" y="${Z.toFixed(1)}" text-anchor="end" fill="${a?"#fde68a":"#b45309"}" font-size="8.5" font-weight="700">${q.p.tps} t/s</text>
      <text x="${i}" y="${s-3}" fill="${g}" font-size="8">#${o[0].idx}</text>
      <text x="${t-r}" y="${s-3}" text-anchor="end" fill="${g}" font-size="8">#${o[o.length-1].idx}</text>
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${o.length} \u8F6E\u5E73\u6ED1\u8D8B\u52BF \xB7 \u865A\u7EBF\u5747\u503C ${x} tok/s</span>
      <span>\u8C37\u503C ${w} / \u5CF0\u503C ${m} tok/s</span>
    </div>
  `}function _e(n,e,a){let o=a?["#1d2030","#312e81","#4338ca","#6366f1","#818cf8"]:["#eff2f7","#c7d2fe","#a5b4fc","#7c8cf8","#4f46e5"],t=n.filter(v=>typeof v.timestampMs=="number"&&v.timestampMs>0);if(t.length===0)return{html:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u65E0\u5E26\u65F6\u95F4\u6233\u7684\u8BF7\u6C42\u8BB0\u5F55</div>',rangeLabel:"\u5F53\u524D\u4F1A\u8BDD",spanText:"",unitText:""};let s=t.map(v=>v.timestampMs),i=Math.min(...s),r=Math.max(...s),l=Math.max(1e3,r-i),c=v=>String(v).padStart(2,"0"),d=v=>{let $=new Date(v);return`${c($.getHours())}:${c($.getMinutes())}`},p=(v,$)=>{let E=new Date(v),_=new Date($);return`${c(E.getHours())}:${c(E.getMinutes())}:${c(E.getSeconds())}-${c(_.getMinutes())}:${c(_.getSeconds())}`},b=(v,$)=>{let E=new Date(v),_=new Date($);return`${E.getMonth()+1}/${E.getDate()} ${c(E.getHours())}:${c(E.getMinutes())}-${c(_.getHours())}:${c(_.getMinutes())}`},m=[{colStepMs:1e4,rows:5,unitText:"2\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+4s"},{row:4,text:"+8s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:3e4,rows:5,unitText:"6\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+12s"},{row:4,text:"+24s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:6e4,rows:4,unitText:"15\u79D2/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":30"},{row:3,text:":45"}],formatColAxis:d,formatSlotRange:p},{colStepMs:2*6e4,rows:4,unitText:"30\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+1\u5206"},{row:3,text:"+90s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:5*6e4,rows:5,unitText:"1\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+2\u5206"},{row:4,text:"+4\u5206"}],formatColAxis:d,formatSlotRange:b},{colStepMs:10*6e4,rows:5,unitText:"2\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+4\u5206"},{row:4,text:"+8\u5206"}],formatColAxis:d,formatSlotRange:b},{colStepMs:15*6e4,rows:5,unitText:"3\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+6\u5206"},{row:4,text:"+12\u5206"}],formatColAxis:d,formatSlotRange:b},{colStepMs:30*6e4,rows:6,unitText:"5\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+10\u5206"},{row:4,text:"+20\u5206"}],formatColAxis:d,formatSlotRange:b},{colStepMs:60*6e4,rows:6,unitText:"10\u5206\u949F/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":20"},{row:4,text:":40"}],formatColAxis:v=>{let $=new Date(v);return`${$.getMonth()+1}/${$.getDate()} ${c($.getHours())}\u65F6`},formatSlotRange:b},{colStepMs:120*6e4,rows:4,unitText:"30\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+1\u65F6"},{row:3,text:"+90\u5206"}],formatColAxis:v=>{let $=new Date(v);return`${$.getMonth()+1}/${$.getDate()} ${c($.getHours())}\u65F6`},formatSlotRange:b},{colStepMs:360*6e4,rows:6,unitText:"1\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"+0\u65F6"},{row:2,text:"+2\u65F6"},{row:4,text:"+4\u65F6"}],formatColAxis:v=>{let $=new Date(v);return`${$.getMonth()+1}/${$.getDate()} ${c($.getHours())}\u65F6`},formatSlotRange:b},{colStepMs:864e5,rows:6,unitText:"4\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"00\u65F6"},{row:2,text:"08\u65F6"},{row:4,text:"16\u65F6"}],formatColAxis:v=>{let $=new Date(v);return`${$.getMonth()+1}/${$.getDate()}`},formatSlotRange:b}],w=38,x=(v,$)=>{if($===864e5){let E=new Date(v);return E.setHours(0,0,0,0),E.getTime()}return Math.floor(v/$)*$},u=m[m.length-1];for(let v of m){let $=x(i,v.colStepMs);if(Math.floor((r-$)/v.colStepMs)+1<=w){u=v;break}}let{colStepMs:k,rows:g,unitText:h,rowLabels:f,formatColAxis:y,formatSlotRange:C}=u,z=k/g,G=x(i,k),q=Math.floor((r-G)/k)+1;q>w&&(G=G+(q-w)*k,q=w);let J=Array.from({length:q*g},(v,$)=>{let E=Math.floor($/g),_=$%g,V=G+E*k+_*z;return{startMs:V,endMs:V+z,tokens:0,requests:0,costUsd:0}});for(let v of t){let E=v.timestampMs-G;if(E<0)continue;let _=Math.floor(E/k);if(_<0||_>=q)continue;let V=Math.min(g-1,Math.floor((E-_*k)/z)),W=J[_*g+V];W&&(W.requests+=1,W.tokens+=v.inputTokens+v.cacheReadTokens+v.outputTokens,W.costUsd+=v.costUsd)}let Z=v=>e==="requests"?v.requests:e==="cost"?v.costUsd:v.tokens,M=J.filter(v=>v.requests>0),N=M.length>0?Math.max(...M.map(Z),1e-4):1,O=28,A=2.4,et=(522-O-2-A*Math.max(0,q-1))/Math.max(1,q),K=Number(Math.max(9.2,Math.min(18,et)).toFixed(1)),at=K+A,it=13,ft=O+q*at+2,vt=it+g*at+2,mt=a?"#7c8496":"#94a3b8",xt=k>=36e5?6:8,yt=Math.max(2,Math.ceil(q/xt)),kt=[],St="",P=-99;for(let v=0;v<q;v++){let $=v===q-1;if(v%yt!==0&&!$||$&&v-P<Math.max(3,Math.floor(yt*.6)))continue;let E=y(G+v*k);if(E===St&&!$)continue;St=E,P=v;let _=$?O+q*at-A:O+v*at,V=$?"end":"start";kt.push(`<text x="${_.toFixed(1)}" y="10" text-anchor="${V}" fill="${mt}" font-size="8.5">${E}</text>`)}let B=f.map(v=>`<text x="0" y="${(it+v.row*at+K-2).toFixed(1)}" fill="${mt}" font-size="8.5">${v.text}</text>`).join(""),L=[];for(let v=0;v<q;v++)for(let $=0;$<g;$++){let E=J[v*g+$],_=Z(E),V=0;if(_>0){let j=_/N;V=j>.72?4:j>.44?3:j>.18?2:1}let W=O+v*at,Y=it+$*at,X=E.requests>0?`${C(E.startMs,E.endMs)} \xB7 ${E.requests} \u6B21\u8BF7\u6C42 \xB7 Token ${H(E.tokens)} \xB7 \u4F30 ${st(E.costUsd,!0)}`:`${C(E.startMs,E.endMs)} \xB7 \u65E0\u8BF7\u6C42`;L.push(`<rect x="${W.toFixed(1)}" y="${Y.toFixed(1)}" width="${K}" height="${K}" rx="2.5" fill="${o[V]}"><title>${U(X)}</title></rect>`)}let S=o.map(v=>`<span class="cv-hm-sq" style="background:${v};"></span>`).join(""),I=ze(i,r),R=Re(l);return{html:`
    <div class="cv-hm-wrap">
      <svg class="cv-hm-svg" style="max-width:${ft.toFixed(0)}px;" viewBox="0 0 ${ft.toFixed(0)} ${vt.toFixed(0)}" preserveAspectRatio="xMinYMid meet">
        ${kt.join("")}
        ${B}
        ${L.join("")}
      </svg>
    </div>
    <div class="cv-hm-legend">
      <span class="cv-lbl">\u6D3B\u8DC3 ${M.length} \u4E2A\u65F6\u6BB5 \xB7 \u6301\u7EED ${R}\uFF08${h}\uFF09</span>
      <span class="cv-hm-scale"><span>\u5C11</span>${S}<span>\u591A</span></span>
    </div>
  `,rangeLabel:I,spanText:R,unitText:h}}function Ne(n){let e=n.session,a=e?.contextUsedTokens??0,o=e?.contextMaxTokens??0,t=e?.contextUsagePercent??0,s=Math.max(0,o-a),i=e?.totalInputTokens??0,r=e?.totalCacheReadTokens??0,l=e?.totalOutputTokens??0,c=i+r+l,d=e?.recentTurns??[],p=d.length>0?d[d.length-1]:null,b=e?.categories??[],m=b.reduce((M,N)=>M+N.tokens,0)||a||1,w=o>0&&t>=80,x=d.filter(M=>M.deltaTokens>0).map(M=>M.deltaTokens),u=x.length>0?x.reduce((M,N)=>M+N,0)/x.length:0,k=o*.8,g=o<=0?"":a>=k?"\u5DF2\u8D85 80% \u8B66\u6212\u7EBF":u>500?`\u8DDD 80% \u7EA6 ~${Math.max(1,Math.floor((k-a)/u))} \u8F6E`:`\u8DDD 80% \u5C1A\u4F59 ${H(k-a)}`,h=i+r,f=h>0?Math.round(r*.9/h*100):0,y=e&&e.estimatedCostUsd>0&&f>0?e.estimatedCostUsd*(f/Math.max(12,100-f)):0,C=!e||o<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:t>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:t>=60?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5145\u88D5"},z=b.length>0&&o>0?b.map((M,N)=>`<span class="cv-seg-bar" style="width:${Math.max(.8,Math.min(100,M.tokens/o*100)).toFixed(2)}%;background:${lt[N%lt.length]}" title="${U(M.label)}: ${H(M.tokens)} (${M.percent}%)"></span>`).join(""):`<span class="cv-seg-bar" style="width:${Math.min(100,t).toFixed(1)}%;background:${t>=80?"#f43f5e":t>=60?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,G=Math.max(1,i+r+l),q=n.subTrack==="comp"?b.length>0?b.map((M,N)=>`<span class="cv-seg-bar" style="width:${Math.max(1.2,M.tokens/m*100).toFixed(2)}%;background:${lt[N%lt.length]}" title="${U(M.label)}: ${H(M.tokens)}"></span>`).join(""):'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:i,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:r,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:l,col:"#a78bfa"}].filter(M=>M.val>0).map(M=>`<span class="cv-seg-bar" style="width:${(M.val/G*100).toFixed(2)}%;background:${M.col}" title="${M.lbl}: ${H(M.val)}"></span>`).join("")||'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>',J=n.subTrack==="comp"?b.length>0?b.slice(0,4).map((M,N)=>`<span class="cv-legend-item"><span class="cv-dot" style="background:${lt[N%lt.length]}"></span>${U(M.label)} ${H(M.tokens)}</span>`).join(""):'<span class="cv-legend-item">\u7B49\u5F85\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u7C7B\u660E\u7EC6</span>':`
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u65B0\u589E ${H(i)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>\u7F13\u8BFB ${H(r)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${H(l)}</span>
      `,Z=Pt.map(M=>`<button type="button" class="cv-viz-btn${M.id===n.vizStyle?" is-active":""}" data-viz="${M.id}" title="${U(M.label)}\uFF1A${U(M.desc)}">${M.short}</button>`).join("");return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-model-badge">${U(n.modelLabel)}</span>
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
              <span class="cv-used-big">${o>0?H(a):"--"}</span>
              <span class="cv-limit-sub"> / ${o>0?H(o):"--"}</span>
            </div>
            ${w?'<button type="button" class="cv-compact-btn" data-act="compact" title="\u4E0A\u4E0B\u6587\u5DF2\u8D85\u8FC7 80%\uFF0C\u5B89\u5168\u53D1\u9001 /compact \u538B\u7F29\uFF08\u82E5\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u4E0D\u4F1A\u8986\u76D6\uFF09">\u26A1 \u538B\u7F29</button>':`<span class="cv-eta-hint">${U(g)}</span>`}
          </div>
          <div class="cv-rem-line">
            <span>${o>0?`\u5DF2\u5360 ${t}% \xB7 \u5269\u4F59 ${H(s)}`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA"}</span>
            ${w?`<span class="cv-eta-warn">${U(g)}</span>`:""}
          </div>
          ${n.compactNotice?`<div class="cv-notice">${U(n.compactNotice)}</div>`:""}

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
            ${z}
          </div>
          <div class="cv-sub-track" title="\u526F\u8F68\uFF1A\u5185\u90E8\u6784\u6210\u653E\u5927\u81F3 100%">
            ${q}
          </div>
          <div class="cv-legend">${J}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="\u5207\u6362\u4E0A\u4E0B\u6587\u5360\u6BD4\u6837\u5F0F">${Z}</div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u7F13\u5B58\u547D\u4E2D</div>
        <div class="cv-kpi-val is-save">${e?`${e.cacheHitRate}%`:"--"}</div>
        <div class="cv-kpi-sub">\u7F13\u8BFB ${H(r)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u672C\u4F1A\u8BDD\u603B\u8BA1</div>
        <div class="cv-kpi-val">${c>0?H(c):"--"}</div>
        <div class="cv-kpi-sub">\u8F93\u51FA ${H(l)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6D41\u5F0F / \u9996\u5B57</div>
        <div class="cv-kpi-val is-speed">${e?.streamingTps?`${e.streamingTps}`:"--"}</div>
        <div class="cv-kpi-sub">${e?.avgTtftMs?`TTFT ${bt(e.avgTtftMs)}`:"tok/s"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u53C2\u8003\u4F30\u7B97</div>
        <div class="cv-kpi-val">${e?st(e.estimatedCostUsd):"--"}</div>
        <div class="cv-kpi-sub">${y>.005?`\u7F13\u5B58\u7701 ${st(y)}`:"\u672C\u5730\u6D4B\u7B97"}</div>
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
      ${Ie(e,n.trendMode,n.isDark)}
    </div>

    ${p?`
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>\u6700\u65B0\u7B2C ${p.idx} \u8F6E\u8C03\u7528\u660E\u7EC6</span>
          <span>${Rt(p.timestampMs)} \xB7 ${U(Zt(p.modelName!=="Unknown"?p.modelName:n.modelLabel))}</span>
        </div>
        <div class="cv-latest-grid">
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u4E0A\u4E0B\u6587\u589E\u91CF</div>
            <div class="cv-latest-v ${p.deltaTokens<0?"is-down":"is-up"}">${p.deltaTokens>=0?"+":""}${H(p.deltaTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u65B0\u589E / \u7F13\u8BFB</div>
            <div class="cv-latest-v">${H(p.inputTokens)} / ${H(p.cacheReadTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u672C\u8F6E\u4EA7\u51FA</div>
            <div class="cv-latest-v">${H(p.outputTokens)}${p.thinkingTokens>0?` (\u601D${H(p.thinkingTokens)})`:""}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u901F\u7387 / \u8017\u65F6</div>
            <div class="cv-latest-v">${p.tps?`${p.tps} t/s`:"\u2014"} \xB7 ${bt(p.durationMs??p.streamingMs)}</div>
          </div>
        </div>
      </div>`:""}
  `}function Oe(n){let e=n.session,a=e?.recentTurns??[],o=e?.streamingTps??null,t=e?.peakTps??null,s=e?.avgTtftMs??null,i=e?.totalOutputTokens??0,r=e?.totalThinkingTokens??0,l=Math.max(0,i-r),c=Math.max(1,l+r),d=Math.round(l/c*100),p=100-d,b=a.map(u=>u.durationMs??u.streamingMs).filter(u=>!!(u&&u>0)),m=b.length>0?Math.round(b.reduce((u,k)=>u+k,0)/b.length):null,w=o===null?{cls:"",txt:"\u5F85\u751F\u6210"}:o>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:o>=50?{cls:"is-warn",txt:"\u9AD8\u6548\u7A33\u5065"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"},x=[...a].reverse().slice(0,10);return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-model-badge">${U(n.modelLabel)}</span>
        <span class="cv-pill ${w.cls}">\u26A1 ${w.txt}</span>
        ${e?.lastModifiedMs?`<span class="cv-lbl">\u66F4\u65B0\u4E8E ${Fe(e.lastModifiedMs)}</span>`:""}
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
        <div class="cv-kpi-val">${bt(s)}</div>
        <div class="cv-kpi-sub">TTFT \u54CD\u5E94</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5E73\u5747\u603B\u8017\u65F6</div>
        <div class="cv-kpi-val">${bt(m)}</div>
        <div class="cv-kpi-sub">\u7AEF\u5230\u7AEF\u5355\u8F6E</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6DF1\u5EA6\u601D\u8003</div>
        <div class="cv-kpi-val">${r>0?H(r):"--"}</div>
        <div class="cv-kpi-sub">\u5360\u8F93\u51FA ${i>0?`${p}%`:"--"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6709\u6548\u8F6E\u6B21</div>
        <div class="cv-kpi-val">${a.filter(u=>u.tps).length}/${e?.generationCount??0}</div>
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
      ${qe(e,n.speedChart,n.isDark)}
      <div class="cv-sub-track" style="height:5px;margin-top:6px;">
        <span class="cv-seg-bar" style="width:${i>0?d:0}%;background:#38bdf8"></span>
        <span class="cv-seg-bar" style="width:${i>0?p:0}%;background:#f59e0b"></span>
      </div>
      <div class="cv-legend">
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u6B63\u6587\u54CD\u5E94 ${H(l)} (${i>0?d:0}%)</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003 ${H(r)} (${i>0?p:0}%)</span>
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
                  ${x.map(u=>{let k=u.durationMs??u.streamingMs,g=k?k>=3e4?"slow":k>=1e4?"mid":"fast":"",h=u.tps?u.tps>=95?"fast":u.tps>=50?"mid":"slow":"";return`<tr>
                        <td class="mut">${Rt(u.timestampMs)}</td>
                        <td>#${u.idx}</td>
                        <td class="cv-mod-cell" title="${U(u.modelName)}">${U(Zt(u.modelName))}</td>
                        <td class="r">${bt(u.ttftMs)}</td>
                        <td class="r ${g}">${bt(k)}</td>
                        <td class="r ${h}">${u.tps?`${u.tps} t/s`:"\u2014"}</td>
                        <td class="r">${H(u.outputTokens)} / ${u.deltaTokens>=0?"+":""}${H(u.deltaTokens)}</td>
                      </tr>`}).join("")}
                </tbody>
              </table>
            </div>`:'<div class="cv-empty">\u5C1A\u65E0\u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u8BB0\u5F55\u3002</div>'}
    </div>
  `}function Ge(n,e){let a=n?.contextUsedTokens??0,o=n?.totalInputTokens??0,t=n?.totalCacheReadTokens??0,s=n?.totalOutputTokens??0,i=n?.totalThinkingTokens??0,r=o+t+s,l=n?.categories??[],c=o+t,d=c>0?Math.round(t*.9/c*100):0,p=n&&n.estimatedCostUsd>0&&d>0?n.estimatedCostUsd*(d/Math.max(12,100-d)):0,b=[{lbl:"\u65B0\u589E\u8F93\u5165",val:o,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:t,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:s,col:"#a78bfa"}],m=Math.max(1,o+t+s),w=30,x=2*Math.PI*w,u=0,k=b.map(g=>{if(g.val<=0)return"";let h=g.val/m,f=h*x,y=-u*x;return u+=h,`<circle cx="38" cy="38" r="${w}" fill="none" stroke="${g.col}" stroke-width="8.5" stroke-dasharray="${f.toFixed(2)} ${(x-f).toFixed(2)}" stroke-dashoffset="${y.toFixed(2)}" transform="rotate(-90 38 38)" />`}).join("");return`
    <div class="cv-session-stack">
      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210</span>
          <span>\u4F30 ${n?st(n.estimatedCostUsd):"$0.00"}</span>
        </div>
        <div class="cv-donut-wide">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${w}" fill="none" stroke="${e?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="8.5" />
            ${k}
            <text x="38" y="36" text-anchor="middle" fill="${e?"#f1f5f9":"#0f172a"}" font-size="11" font-weight="700">${r>0?H(r):"--"}</text>
            <text x="38" y="47" text-anchor="middle" fill="${e?"#989fae":"#64748b"}" font-size="7.5">\u672C\u4F1A\u8BDD</text>
          </svg>
          <div class="cv-donut-metrics">
            ${b.map(g=>`
              <div class="cv-donut-cell">
                <div class="cv-legend-item"><span class="cv-dot" style="background:${g.col}"></span>${g.lbl}</div>
                <div class="cv-donut-cell-v"><strong>${H(g.val)}</strong> <span class="cv-lbl">(${r>0?Math.round(g.val/m*100):0}%)</span></div>
              </div>`).join("")}
            <div class="cv-donut-cell">
              <div class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003</div>
              <div class="cv-donut-cell-v"><strong>${H(i)}</strong></div>
            </div>
          </div>
        </div>
        ${t>0?`<div class="cv-save-strip">
                <span>\u2726 \u63D0\u793A\u8BCD\u7F13\u5B58\u547D\u4E2D\u7387 ${n?.cacheHitRate??0}%</span>
                <span>\u7701\u7EA6 ${d}% \u8F93\u5165\u8D39${p>.005?`\uFF08\u2248 ${st(p)}\uFF09`:""}</span>
              </div>`:""}
      </div>

      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u4E0A\u4E0B\u6587\u89E3\u5256\u53F0 \xB7 \u5206\u7C7B\u6E05\u5355</span>
          <span>${l.length>0?`${l.length} \u7C7B \xB7 ${H(a)}`:"\u6682\u65E0\u660E\u7EC6"}</span>
        </div>
        ${l.length>0?`<div class="cv-cat-list">${l.map((g,h)=>`
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item" style="color:${e?"#e2e8f0":"#1e293b"};">
                      <span class="cv-dot" style="background:${lt[h%lt.length]}"></span>
                      <span>${U(g.label)}</span>
                    </span>
                    <span><strong>${H(g.tokens)}</strong> <span class="cv-lbl">(${g.percent}%)</span></span>
                  </div>
                  <div class="cv-bar-track">
                    <div class="cv-bar-fill" style="width:${Math.min(100,g.percent)}%;background:${lt[h%lt.length]}"></div>
                  </div>
                  ${g.children&&g.children.length>0?`<div class="cv-chips">${g.children.slice(0,6).map(f=>`<span class="cv-chip">${U(f.label)} \xB7 ${H(f.tokens)}</span>`).join("")}</div>`:""}
                </div>`).join("")}</div>`:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
      </div>
    </div>
  `}function Ve(n,e){let a=n??(e?Date.parse(e):Number.NaN);if(!Number.isFinite(a)||a<=0)return"\u91CD\u7F6E\u65F6\u95F4\u5F85\u540C\u6B65";let o=Date.now(),t=a-o,s=new Date(a),i=x=>String(x).padStart(2,"0"),r=new Date(o),c=s.getFullYear()===r.getFullYear()&&s.getMonth()===r.getMonth()&&s.getDate()===r.getDate()?`${i(s.getHours())}:${i(s.getMinutes())}`:`${s.getMonth()+1}/${s.getDate()} ${i(s.getHours())}:${i(s.getMinutes())}`;if(t<=6e4)return`\u5373\u5C06\u91CD\u7F6E \xB7 ${c}`;let d=Math.floor(t/6e4),p=Math.floor(d/1440),b=Math.floor(d%1440/60),m=d%60,w="";return p>0?w=b>0?`${p}\u5929${b}\u65F6\u540E`:`${p}\u5929\u540E`:b>0?w=m>0?`${b}\u65F6${m}\u5206\u540E`:`${b}\u5C0F\u65F6\u540E`:w=`${m}\u5206\u540E`,`${w} \xB7 ${c}`}function De(n,e){let a=[];for(let i of n)for(let r of i.buckets??[])a.push({bucket:r,groupName:i.displayName||""});if(a.length===0)return{bucket5h:null,bucket7d:null};let o=(e||"").toLowerCase(),t=i=>{let r=`${i.groupName} ${i.bucket.bucketId} ${i.bucket.displayName}`.toLowerCase();return!!(o.includes("claude")&&r.includes("claude")||o.includes("gemini")&&r.includes("gemini")||o.includes("gpt")&&r.includes("gpt"))},s=i=>{let r=a.filter(d=>i.test(`${d.bucket.window} ${d.bucket.bucketId} ${d.bucket.displayName}`));if(r.length===0)return null;let l=r.filter(t),c=l.length>0?l:r;return c.sort((d,p)=>d.bucket.remainingPercent-p.bucket.remainingPercent),c[0].bucket};return{bucket5h:s(/5h|5\s*hour|five/i),bucket7d:s(/week|7d|7\s*day/i)}}function We(n,e,a,o){let{bucket5h:t,bucket7d:s}=De(n,a),i=(r,l,c)=>{if(!c)return`
        <div class="cv-qcard">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
            <span class="cv-qcard-pct mut">--%</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:0%"></div></div>
          <div class="cv-qcard-reset">${e==="no_permission"?"\u65E0\u6743\u9650\u8BFB\u53D6":e==="error"?"\u6682\u672A\u8FDE\u63A5":"\u540C\u6B65\u4E2D\u2026"}</div>
        </div>
      `;let d=Math.max(0,Math.min(100,c.remainingPercent)),p=d<=20?"#f43f5e":d<=45?"#f59e0b":o?"#34d399":"#10b981",b=d<=20?"is-danger":d<=45?"is-warn":"is-ok",m=Ve(c.resetAtMs,c.resetTime),w=c.pacePercentPerHour!==null&&c.pacePercentPerHour>0?`\u5F53\u524D\u6D88\u8017\u901F\u7387\u7EA6 ${c.pacePercentPerHour.toFixed(1)}%/h`:`${c.displayName||r} \u5269\u4F59 ${d}%`;return`
      <div class="cv-qcard" title="${U(w)}">
        <div class="cv-qcard-top">
          <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
          <span class="cv-qcard-pct ${b}">${d.toFixed(d%1===0?0:1)}%</span>
        </div>
        <div class="cv-qtrack">
          <div class="cv-qfill" style="width:${d.toFixed(1)}%;background:${p};"></div>
        </div>
        <div class="cv-qcard-reset">\u91CD\u7F6E ${U(m)}</div>
      </div>
    `};return`
    <div class="cv-quota-2">
      ${i("5 \u5C0F\u65F6\u989D\u5EA6","5h",t)}
      ${i("7 \u5929\u989D\u5EA6","7d",s)}
    </div>
  `}function Ue(n){let e=n.session,a=e?.allTurns&&e.allTurns.length>0?e.allTurns:e?.recentTurns??[],o=[...a].reverse(),t=e?.generationCount??a.length,s=e?.totalInputTokens??0,i=e?.totalCacheReadTokens??0,r=e?.totalOutputTokens??0,l=e?.totalThinkingTokens??0,c=s+i+r,d=e?.cacheHitRate??0,p=e?.estimatedCostUsd??0,b=0,m=0,w=0,x=0,u=0,k=0;for(let y of a){let C=y.inputTokens+y.cacheReadTokens+y.outputTokens;y.cacheHitRate>=80?(b+=1,m+=C,w+=y.costUsd):(x+=1,u+=C,k+=y.costUsd)}let g=_e(a,n.heatmapMetric,n.isDark),h=n.usageFilter==="high_cache"?o.filter(y=>y.cacheHitRate>=80):n.usageFilter==="low_cache"?o.filter(y=>y.cacheHitRate<80):o,f=h.length>0?h.slice(0,100).map(y=>{let C=y.durationMs??y.streamingMs,z=C?C>=3e4?"slow":C>=1e4?"mid":"fast":"mut",G=y.inputTokens+y.cacheReadTokens,q=`\u7B2C #${y.idx} \u8F6E \xB7 \u65B0\u589E\u8F93\u5165 ${H(y.inputTokens)} + \u7F13\u5B58\u8BFB\u53D6 ${H(y.cacheReadTokens)}`,J=y.thinkingTokens>0?`\u603B\u8F93\u51FA ${H(y.outputTokens)}\uFF08\u542B\u6DF1\u5EA6\u601D\u8003 ${H(y.thinkingTokens)}\uFF09`:`\u603B\u8F93\u51FA ${H(y.outputTokens)}`,Z=(y.status??"ok")==="ok";return`<tr>
              <td class="mut" title="\u7B2C #${y.idx} \u8F6E">${Rt(y.timestampMs)}</td>
              <td class="cv-mod-cell" title="${U(y.modelName)}">${U(Zt(y.modelName))}</td>
              <td class="r" title="${U(q)}">${H(G)}</td>
              <td class="r" title="${U(J)}">${H(y.outputTokens)}</td>
              <td class="r">${y.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${st(y.costUsd,!0)}</td>
              <td class="r">${Qt(y.ttftMs)}</td>
              <td class="r ${z}">${Qt(C)}</td>
              <td class="r">${y.tps?`${y.tps} tok/s`:"\u2014"}</td>
              <td class="r"><span class="cv-st ${Z?"is-ok":"is-err"}">\u25CF ${Z?"\u6210\u529F":"\u5F02\u5E38"}</span></td>
            </tr>`}).join(""):'<tr><td colspan="10" class="cv-empty">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u8BF7\u6C42\u660E\u7EC6\u8BB0\u5F55</td></tr>';return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-lbl" style="font-weight:600;color:${n.isDark?"#cbd5e1":"#334155"};">\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5</span>
        ${g.rangeLabel?`<span class="cv-pill">${U(g.rangeLabel)}</span>`:""}
        <span class="cv-pill">\u547D\u4E2D ${d}%</span>
        <span class="cv-pill is-ok">\u4F30 ${st(p)}</span>
      </div>
      <div class="cv-top-acts">
        <div class="cv-seg">
          <button type="button" class="${n.heatmapMetric==="tokens"?"is-active":""}" data-hm="tokens">Token</button>
          <button type="button" class="${n.heatmapMetric==="requests"?"is-active":""}" data-hm="requests">\u8BF7\u6C42</button>
          <button type="button" class="${n.heatmapMetric==="cost"?"is-active":""}" data-hm="cost">\u8D39\u7528</button>
        </div>
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u989D\u5EA6\u4E0E\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    ${We(n.quotaGroups,n.quotaState,n.modelLabel,n.isDark)}

    <div class="cv-card" style="padding:6.5px 9px;">
      ${g.html}
    </div>

    <div class="cv-summary-line">
      <span>${t} \u4E2A\u8BF7\u6C42 \xB7 \u65B0\u589E\u8F93\u5165 ${H(s)} \xB7 \u8F93\u51FA ${H(r)}${l>0?`\uFF08\u601D\u8003 ${H(l)}\uFF09`:""} \xB7 \u7F13\u5B58\u8BFB\u53D6 ${H(i)}${e&&e.compactionCount>0?` \xB7 \u538B\u7F29 ${e.compactionCount} \u6B21`:""}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${n.usageFilter==="all"?" is-active":""}" data-ufilter="all">
        <div class="cv-fcard-k">\u5168\u90E8\u8BF7\u6C42</div>
        <div class="cv-fcard-v"><strong>${t}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${H(c)} token \xB7 \u4F30 ${st(p)}</div>
      </button>
      <button type="button" class="cv-fcard${n.usageFilter==="high_cache"?" is-active":""}" data-ufilter="high_cache">
        <div class="cv-fcard-k">\u9AD8\u7F13\u5B58\u547D\u4E2D (\u226580%)</div>
        <div class="cv-fcard-v"><strong>${b}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${H(m)} token \xB7 \u4F30 ${st(w)}</div>
      </button>
      <button type="button" class="cv-fcard${n.usageFilter==="low_cache"?" is-active":""}" data-ufilter="low_cache">
        <div class="cv-fcard-k">\u4F4E\u547D\u4E2D / \u51B7\u542F\u52A8 (&lt;80%)</div>
        <div class="cv-fcard-v"><strong>${x}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${H(u)} token \xB7 \u4F30 ${st(k)}</div>
      </button>
    </div>

    <div class="cv-view-bar">
      <span class="cv-lbl">${n.usageView==="requests"?`\u5F53\u524D\u4F1A\u8BDD ${h.length} \u6761\u8BF7\u6C42\u8BB0\u5F55\uFF08\u60AC\u505C\u8F93\u5165/\u8F93\u51FA\u53EF\u770B\u7F13\u5B58\u4E0E\u601D\u8003\u660E\u7EC6\uFF09`:"\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210\u4E0E\u4E0A\u4E0B\u6587\u5206\u7C7B\u89E3\u5256\u53F0"}</span>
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
          <tbody>${f}</tbody>
        </table>
      </div>`:Ge(e,n.isDark)}
  `}function ce(n){return n.kind==="context"?Ne(n):n.kind==="speed"?Oe(n):Ue(n)}var Ye=564,de=460;function Jt(n){return Ye}function pe(n,e){let a=n?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",o=n?"rgba(255, 255, 255, 0.033)":"#f8fafc",t=n?"rgba(255, 255, 255, 0.032)":"#ffffff",s=n?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)",i=n?"rgba(255, 255, 255, 0.072)":"rgba(148, 163, 184, 0.18)",r=n?"#eceef2":"#0f172a",l=n?"#949cad":"#64748b",c=n?"rgba(255, 255, 255, 0.07)":"rgba(15, 23, 42, 0.045)",d=n?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)",p=n?"#818cf8":"#4f46e5",b=n?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.42) 50%, transparent 92%)";return`
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${Jt(e)}px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${a};
      border: 1px solid ${s};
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
    .cv-body::-webkit-scrollbar-thumb { background: ${s}; border-radius: 99px; }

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
      background: ${o};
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
    .cv-viz-btn:hover { background: ${c}; color: ${r}; }
    .cv-viz-btn.is-active {
      background: ${n?"rgba(56, 189, 248, 0.18)":"#ffffff"};
      border-color: ${n?"rgba(56, 189, 248, 0.42)":"rgba(99, 102, 241, 0.36)"};
      color: ${n?"#7dd3fc":p};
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
    .cv-speed-tbl-wrap {
      max-height: 116px;
      overflow-y: auto;
    }
    .cv-speed-tbl-wrap::-webkit-scrollbar { width: 4px; }
    .cv-speed-tbl-wrap::-webkit-scrollbar-thumb { background: ${s}; border-radius: 99px; }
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
      background: ${n?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.06)"};
      color: ${l};
    }
    .cv-qcard-pct {
      font-size: 12px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .cv-qcard-pct.is-ok { color: ${n?"#34d399":"#059669"}; }
    .cv-qcard-pct.is-warn { color: ${n?"#fbbf24":"#d97706"}; }
    .cv-qcard-pct.is-danger { color: ${n?"#fb7185":"#e11d48"}; }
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
    .cv-req-wrap::-webkit-scrollbar-thumb { background: ${s}; border-radius: 99px; }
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
      background: ${n?"#181b24":"#f8fafc"};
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
      border-bottom: 1px solid ${n?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.048)"};
      color: ${r};
      white-space: nowrap;
    }
    .cv-req-tbl tbody tr:last-child td { border-bottom: none; }
    .cv-req-tbl tbody tr:hover td { background: ${c}; }
    .cv-mod-cell { max-width: 96px; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
    .cv-req-tbl td.cost { color: ${n?"#34d399":"#059669"}; font-weight: 600; }
    .cv-st { font-size: 9px; font-weight: 600; }
    .cv-st.is-ok { color: ${n?"#34d399":"#059669"}; }
    .cv-st.is-err { color: ${n?"#fb7185":"#e11d48"}; }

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
    .cv-cat-list::-webkit-scrollbar-thumb { background: ${s}; border-radius: 99px; }
    .cv-save-strip {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-top: 7px; padding: 5px 7px; border-radius: 6.5px;
      background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.24);
      font-size: 9px; color: ${n?"#6ee7b7":"#047857"}; font-variant-numeric: tabular-nums;
    }
    .cv-cat-item { margin-bottom: 6.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-bar-track { height: 4px; border-radius: 99px; background: ${d}; overflow: hidden; margin-top: 2.5px; }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 3.5px; }
    .cv-chip {
      font-size: 8.5px; line-height: 1.25; padding: 1px 5px; border-radius: 4px;
      background: ${n?"rgba(255, 255, 255, 0.06)":"rgba(15, 23, 42, 0.05)"}; color: ${l};
    }

    ${ie(n)}
  `}var xe="agy-prism-l2-style",ut="data-agy-prism-inline-monitor",he="data-agy-prism-lp-bound",ye="agy-prism-l2-popover-host",zt="agy-prism-l2-mlab-host",$e="agy-prism-l2-hold-host",we="agy-prism-l2-ctxmenu-host",be="agy-prism-ctx-viz-style",ue="agy-prism-speed-chart-mode",me="agy-prism-heatmap-metric",je=[xe,ye,zt,$e,we,"agy-prism-l2-popover","agy-prism-l2-mlab-popup","agy-prism-l2-ctxmenu"];function te(n,e,a){try{let o=window.localStorage?.getItem(n);if(o&&e.includes(o))return o}catch{}return a}function ee(n,e){try{window.localStorage?.setItem(n,e)}catch{}}function Ke(){let n=document.body,e=document.documentElement;if(n?.classList.contains("theme-dark"))return!0;if(n?.classList.contains("theme-light"))return!1;if(e.classList.contains("dark")||e.getAttribute("data-theme")==="dark")return!0;if(e.classList.contains("light")||e.getAttribute("data-theme")==="light")return!1;let a=getComputedStyle(e).colorScheme||"";if(a==="dark")return!0;if(a==="light")return!1;let t=(n&&getComputedStyle(n).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return t?.299*Number(t[1])+.587*Number(t[2])+.114*Number(t[3])<135:!0}function pt(n){return n==="obsidian"?!0:n==="crystal"?!1:Ke()}function It(n){if(!n)return null;let e=Object.keys(n).find(d=>d.startsWith("__reactFiber$")||d.startsWith("__reactInternalInstance$"));if(!e)return null;let a=n[e],o=[],t,s,i,r,l,c=0;for(;a&&c<420;){c++;let d=a.memoizedProps??a.pendingProps,p=a.memoizedState,b=[];d&&typeof d=="object"&&(b.push(d),d.value&&typeof d.value=="object"&&b.push(d.value)),p&&typeof p=="object"&&p.memoizedState&&typeof p.memoizedState=="object"&&b.push(p.memoizedState);for(let m of b)o.length===0&&Array.isArray(m.modelOptions)&&m.modelOptions.length>0&&(o=m.modelOptions,m.selectedModel&&typeof m.selectedModel=="object"&&(t=m.selectedModel)),!s&&typeof m.conversationId=="string"&&m.conversationId.length>8&&(s=m.conversationId),!r&&typeof m.setSelectedModel=="function"&&(r=m.setSelectedModel?.bind(m)),!r&&typeof m.unwrappedSetSelectedModel=="function"&&(r=m.unwrappedSetSelectedModel?.bind(m)),!i&&typeof m.setModelConfigByLabelForConversation=="function"&&(i=m.setModelConfigByLabelForConversation?.bind(m)),!l&&typeof m.setCurrentModelConfigByLabel=="function"&&(l=m.setCurrentModelConfigByLabel?.bind(m));if(o.length>0&&(r||i||l))break;a=a.return??null}return o.length===0&&!i&&!r&&!l?null:{modelOptions:o,selectedModel:t,conversationId:s,setByLabel:i,setSelected:r,setCurrentByLabel:l}}function Xe(n){if(n&&n.isConnected)return n;let e=Array.from(document.querySelectorAll('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]')).filter(a=>!a.closest('[data-testid="subagent-tab-conversation"]'));return e.find(a=>{let o=a.getBoundingClientRect();return o.width>0&&o.height>0})||e[0]||null}function Qe(n,e){let a=Xe(n),o=It(a);if(!o||o.modelOptions.length===0)return{ok:!1};let t;if(e.targetModelId){let s=e.targetModelId.toLowerCase();t=o.modelOptions.find(i=>String(i.modelId||"").toLowerCase()===s)}if(!t&&e.targetLabel){let s=e.targetLabel.trim().toLowerCase();t=o.modelOptions.find(i=>String(i.label||"").trim().toLowerCase()===s)}if(!t){let s=dt.find(c=>c.id===e.targetEffort)||dt[1],r=(e.targetLabel||o.selectedModel?.label||(n?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(c=>c.length>=2),l=-1;for(let c of o.modelOptions){let d=String(c.label||"");if(!d)continue;let p=0,b=d.toLowerCase();for(let m of r)b.includes(m)&&(p+=10);(s.matchRegex.test(d)||e.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(d))&&(p+=25),p>l&&(l=p,t=c)}}if(!t?.label)return{ok:!1};try{if(o.setSelected)return o.setSelected(t),{ok:!0,appliedLabel:t.label};if(o.setByLabel)return o.setByLabel(t.label,o.conversationId,!1),{ok:!0,appliedLabel:t.label};if(o.setCurrentByLabel)return o.setCurrentByLabel(t.label),{ok:!0,appliedLabel:t.label}}catch{return{ok:!1}}return{ok:!1}}function Ze(n){let e=n?.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]')||document.querySelector('.surface-composer-card, [data-testid="agent-input-box"]'),a=e?.querySelector('[data-lexical-editor="true"][contenteditable="true"], [contenteditable="true"][role="textbox"], [contenteditable="true"]')||document.querySelector('[data-lexical-editor="true"][contenteditable="true"], [data-testid="agent-input-box"] [contenteditable="true"]');if(!a)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u672A\u5B9A\u4F4D\u5230\u8F93\u5165\u6846\uFF0C\u5DF2\u590D\u5236 /compact \u5230\u526A\u8D34\u677F"};let o=(a.textContent||"").replace(/\u200b/g,"").trim();if(o.length>0&&o!=="/compact")return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u672A\u8986\u76D6\uFF0C\u5DF2\u590D\u5236 /compact"};if(a.focus(),o!=="/compact")try{document.execCommand("insertText",!1,"/compact")}catch{a.textContent="/compact",a.dispatchEvent(new InputEvent("input",{bubbles:!0,data:"/compact",inputType:"insertText"}))}let t=0,s=12,i=()=>{t++;let l=Array.from(document.querySelectorAll('[role="option"], [role="menuitem"], [data-testid*="slash"], [data-testid*="command"]')).find(d=>{let p=d.getBoundingClientRect();if(p.width===0||p.height===0)return!1;let b=(d.textContent||"").toLowerCase();return b.includes("/compact")||/^\s*compact\b/.test(b)});l&&l.click();let c=e?.querySelector('button[data-testid="send-button"], button[aria-label*="Send"], button[aria-label*="\u53D1\u9001"]')||document.querySelector('button[data-testid="send-button"]');if(c&&!c.disabled){window.setTimeout(()=>{c.disabled||c.click()},60);return}t<s?window.setTimeout(i,75):a.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",code:"Enter",bubbles:!0,cancelable:!0}))};return window.setTimeout(i,110),{ok:!0,message:"\u5DF2\u89E6\u53D1 /compact \u538B\u7F29\u6307\u4EE4"}}function ge(n,e){let a=`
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
  }`;return e?n?`${a}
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
    ::-webkit-scrollbar-thumb:hover { background: rgba(96, 165, 250, 0.48); }`:`${a}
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
  ::-webkit-scrollbar-thumb:hover { background: rgba(59, 130, 246, 0.46); }`:a}function fe(n){let e=n?"#d4d7df":"#334155",a=n?"#f1f5f9":"#0f172a";return`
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
    .unit:hover { background: ${n?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)"}; color: ${a}; }
    .unit[aria-expanded="true"] {
      background: ${n?"rgba(255, 255, 255, 0.13)":"rgba(15, 23, 42, 0.09)"};
      border-color: ${n?"rgba(255, 255, 255, 0.14)":"rgba(15, 23, 42, 0.12)"};
      color: ${a};
    }
    .ring-svg { width: 14px; height: 14px; display: block; flex-shrink: 0; overflow: visible; }
    .ring-svg .tr { fill: none; stroke: ${n?"rgba(255, 255, 255, 0.18)":"rgba(15, 23, 42, 0.14)"}; stroke-width: 2; }
    .ring-svg .fg {
      fill: none; stroke-width: 2; stroke-linecap: round;
    }
    .val-strong { font-weight: 600; color: ${a}; }
    .val-soft { font-weight: 500; color: ${e}; }
    .ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ico-purple { color: ${n?"#a78bfa":"#7c3aed"}; }

    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens { display: none; }
  `}function Je(n){return`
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
      left: 0; right: 0; bottom: 0; height: 2.5px;
      background: ${n?"rgba(255,255,255,0.12)":"rgba(15,23,42,0.10)"};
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
      background: ${n?"rgba(17, 19, 27, 0.96)":"rgba(255, 255, 255, 0.98)"};
      border: 1px solid ${n?"rgba(139, 92, 246, 0.48)":"rgba(99, 102, 241, 0.42)"};
      box-shadow: 0 10px 26px rgba(15, 23, 42, ${n?"0.62":"0.16"}), 0 0 14px rgba(139, 92, 246, 0.22);
      color: ${n?"#f1f5f9":"#0f172a"};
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
    .hold-ring .tr { fill: none; stroke: ${n?"rgba(255,255,255,0.16)":"rgba(15,23,42,0.12)"}; stroke-width: 2.2; }
    .hold-ring .fg { fill: none; stroke-width: 2.2; stroke-linecap: round; }
    .hold-pct { font-variant-numeric: tabular-nums; color: ${n?"#94a3b8":"#64748b"}; min-width: 26px; text-align: right; }
  `}function ta(n){let e=n?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",a=n?"#1a1d26":"#f8fafc",o=n?"#1f222c":"#f1f5f9",t=n?"#2b3040":"#e2e8f0",s=n?"rgba(255, 255, 255, 0.06)":"rgba(148, 163, 184, 0.26)",i=n?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.30)",r=n?"rgba(255, 255, 255, 0.08)":"rgba(148, 163, 184, 0.20)",l=n?"#eceef2":"#0f172a",c=n?"#949cad":"#64748b",d=n?"#666c7a":"#94a3b8",p=n?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)";return`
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
        inset 0 1px 0 rgba(255, 255, 255, ${n?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${n?"0.74":"0.20"});
      overflow: hidden;
    }
    .mlab-panel::before {
      content: "";
      position: absolute; left: 22px; right: 22px; top: 0; height: 1px;
      background: ${n?"linear-gradient(90deg, transparent 8%, rgba(167, 139, 250, 0.45) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.45) 50%, transparent 92%)"}; pointer-events: none; z-index: 3;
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
    .mlab-sparkle { font-size: 11px; color: ${n?"#c4b5fd":"#6366f1"}; }
    .mlab-cur-pill {
      display: inline-flex; align-items: center; gap: 4.5px;
      padding: 2px 7px 2px 3px; border-radius: 7px;
      background: ${a}; border: 1px solid ${r};
      font-size: 10px; font-weight: 600; color: ${l};
      max-width: 210px; overflow: hidden;
    }
    .mlab-cur-sym {
      display: inline-grid; place-items: center;
      width: 17px; height: 17px; border-radius: 4.5px; flex-shrink: 0;
      background: rgba(20, 184, 166, 0.18); border: 1px solid #14b8a6;
      color: ${n?"#5eead4":"#0f766e"}; font-size: 9px; font-weight: 700;
    }
    .mlab-cur-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mlab-stability-pill {
      font-size: 9px; font-weight: 600; padding: 1.5px 6px; border-radius: 999px;
      border: 1px solid ${r}; background: ${a}; color: ${c}; white-space: nowrap;
    }
    .mlab-stability-pill.is-volatile { background: rgba(245,158,11,0.14); border-color: rgba(245,158,11,0.40); color: ${n?"#fcd34d":"#b45309"}; }
    .mlab-stability-pill.is-critical { background: rgba(244,63,94,0.16); border-color: rgba(244,63,94,0.48); color: ${n?"#fda4af":"#be123c"}; }
    .mlab-top-tip { font-size: 9px; color: ${d}; white-space: nowrap; }
    .mlab-close-btn {
      display: inline-grid; place-items: center; width: 20px; height: 20px;
      border: 1px solid transparent; border-radius: 5px; background: transparent;
      color: ${c}; font-size: 12px; cursor: pointer; padding: 0;
    }
    .mlab-close-btn:hover { background: ${t}; color: ${l}; border-color: ${r}; }

    /* \u7D27\u51D1 18 \u5217\u5468\u671F\u8868 */
    .mlab-table-wrap { overflow-x: auto; }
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
      border-radius: 8.5px; background: ${a}; border: 1px solid ${i};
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
    .mlab-bio-quota { font-size: 9px; font-weight: 600; color: ${n?"#5eead4":"#0f766e"}; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mlab-bio-quota.is-cat { color: ${n?"#fcd34d":"#b45309"}; }
    .mlab-range-marker { display: grid; place-items: center; font-size: 7px; color: ${d}; }

    .mlab-cell {
      position: relative;
      appearance: none; aspect-ratio: 1; border-radius: 4.5px;
      border: 1px solid ${s}; background: ${o}; color: ${l};
      font-size: 9px; font-weight: 550; padding: 0;
      display: grid; place-items: center; cursor: pointer;
      transition: transform 120ms ease, background 120ms ease, border-color 120ms ease, box-shadow 130ms ease;
    }
    .mlab-cell:hover { transform: translateY(-1.5px) scale(1.12); background: ${t}; border-color: ${n?"rgba(255,255,255,0.28)":"rgba(99,102,241,0.45)"}; z-index: 2; }
    .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.90); }
    .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(56,189,248,0.65); box-shadow: 0 0 8px rgba(56,189,248,0.34); }
    .mlab-cell.is-catalyst::after {
      content: ""; position: absolute; right: 2px; top: 2px; width: 3px; height: 3px;
      border-radius: 50%; background: ${n?"#fbbf24":"#d97706"}; opacity: 0.72;
    }
    .mlab-cell.is-featured { font-weight: 700; }
    .mlab-cell.is-featured.tone-mint { background: rgba(20,184,166,0.20); border-color: #14b8a6; color: ${n?"#ccfbf1":"#0f766e"}; box-shadow: 0 0 8px rgba(20,184,166,0.25); }
    .mlab-cell.is-featured.tone-sky { background: rgba(56,189,248,0.20); border-color: #38bdf8; color: ${n?"#e0f2fe":"#0369a1"}; box-shadow: 0 0 8px rgba(56,189,248,0.25); }
    .mlab-cell.is-featured.tone-violet { background: rgba(168,85,247,0.22); border-color: #a855f7; color: ${n?"#f3e8ff":"#6b21a8"}; box-shadow: 0 0 8px rgba(168,85,247,0.26); }
    .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: ${n?"#ffedd5":"#9a3412"}; box-shadow: 0 0 8px rgba(227,110,69,0.26); }
    .mlab-cell.is-featured.tone-amber { background: rgba(245,158,11,0.20); border-color: #f59e0b; color: ${n?"#fef3c7":"#92400e"}; box-shadow: 0 0 8px rgba(245,158,11,0.24); }

    /* \u5E95\u90E8\u7D27\u51D1\u63A7\u5236\u53F0 */
    .mlab-console { display: flex; align-items: flex-end; gap: 9px; margin-top: 8px; padding-top: 7px; border-top: 1px solid ${r}; }
    .mlab-flask-slot { position: relative; width: 52px; height: 60px; flex-shrink: 0; }
    .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
    .flask-svg { width: 100%; height: 100%; overflow: visible; }
    .flask-outline { stroke: ${n?"#7a7e87":"#94a3b8"}; }
    .mlab-burner-glow { position: absolute; left: 6px; right: 6px; bottom: -2px; height: 12px; border-radius: 50%; filter: blur(6px); opacity: 0; transition: opacity 200ms ease; pointer-events: none; }
    .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.55; background: radial-gradient(circle, rgba(244,200,106,0.9), transparent 70%); }
    .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.85; background: radial-gradient(circle, rgba(249,115,22,0.95), transparent 72%); }
    .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.96; background: radial-gradient(circle, rgba(192,132,252,0.98), rgba(244,114,182,0.55), transparent 72%); }

    .mlab-controls { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .mlab-slots-line { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .mlab-slots-row { display: flex; gap: 4.5px; flex-shrink: 0; }
    .mlab-slot {
      width: 26px; height: 26px; border-radius: 6.5px;
      border: 1px dashed ${i}; background: ${a};
      display: grid; place-items: center; font-size: 10px; font-weight: 700; color: ${l};
    }
    .mlab-slot.is-filled { border-style: solid; cursor: pointer; }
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
    .mlab-prev-arrow { color: ${n?"#5eead4":"#0f766e"}; font-weight: 700; flex-shrink: 0; }
    .mlab-prev-warn { color: ${n?"#fda4af":"#be123c"}; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .mlab-heat-row { display: flex; align-items: center; gap: 5px; flex-wrap: nowrap; }
    .mlab-heat-label { font-size: 9.5px; color: ${c}; font-weight: 600; flex-shrink: 0; }
    .mlab-heat-seg { display: inline-flex; background: ${p}; border: 1px solid ${r}; border-radius: 7px; padding: 1.5px; gap: 1.5px; }
    .mlab-heat-btn {
      border: 1px solid transparent; background: transparent; color: ${c};
      border-radius: 5.5px; padding: 2.5px 7px; font-size: 9.5px; font-weight: 600;
      cursor: pointer; transition: all 140ms ease; white-space: nowrap;
    }
    .mlab-heat-btn.is-dim { opacity: 0.42; border-style: dashed; }
    .mlab-heat-btn.is-active[data-heat="low"] { background: ${n?"#1e3a5f":"#e0f2fe"}; border-color: rgba(56,189,248,0.45); color: ${n?"#7dd3fc":"#0369a1"}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="medium"] { background: ${n?"#3f331e":"#fef3c7"}; border-color: rgba(245,158,11,0.45); color: ${n?"#fcd34d":"#b45309"}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="high"] { background: ${n?"#4a291f":"#ffedd5"}; border-color: rgba(249,115,22,0.45); color: ${n?"#fdba74":"#c2410c"}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="xhigh"] { background: ${n?"#3b1d52":"#f3e8ff"}; border-color: rgba(168,85,247,0.52); color: ${n?"#e9d5ff":"#7e22ce"}; opacity: 1; }
    .mlab-chaos-btn {
      border: 1px solid rgba(244,63,94,0.34); background: rgba(244,63,94,0.10);
      color: ${n?"#fda4af":"#be123c"}; border-radius: 6px; padding: 2.5px 6px;
      font-size: 9.5px; font-weight: 600; cursor: pointer; white-space: nowrap;
    }
    .mlab-clear-btn { border: none; background: transparent; color: ${d}; font-size: 9.5px; cursor: pointer; padding: 2px 4px; white-space: nowrap; }
    .mlab-clear-btn:hover { color: ${l}; }

    .mlab-action-col { flex-shrink: 0; }
    .mlab-brew-btn {
      border: none; border-radius: 999px; padding: 6.5px 15px;
      font-size: 11px; font-weight: 700; cursor: pointer; transition: all 180ms ease; white-space: nowrap;
    }
    .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #38bdf8, #60a5fa); color: #082f49; }
    .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #f59e0b, #fbbf24); color: #271704; }
    .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #fb923c, #f97316); color: #2a0d04; }
    .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #a855f7, #ec4899); color: #ffffff; }
    .mlab-brew-btn.is-danger { background: linear-gradient(135deg, #f43f5e, #f97316) !important; color: #fff !important; }

    .mlab-birth-toast {
      position: absolute; top: 8px; right: 10px;
      display: flex; align-items: center; gap: 8px;
      background: ${e}; border: 1px solid ${i};
      border-radius: 10px; padding: 7px 10px;
      box-shadow: 0 14px 36px rgba(15, 23, 42, ${n?"0.68":"0.18"});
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
  `}function ea(n){let e=n?"rgba(20, 22, 29, 0.96)":"rgba(255, 255, 255, 0.98)",a=n?"rgba(255, 255, 255, 0.12)":"rgba(148, 163, 184, 0.28)",o=n?"#eceef2":"#0f172a";return`
    *, *::before, *::after { box-sizing: border-box; }
    .menu {
      position: fixed; pointer-events: auto; min-width: 184px; padding: 5px; border-radius: 12px;
      background: ${e}; border: 1px solid ${a};
      box-shadow: 0 18px 44px rgba(0, 0, 0, ${n?"0.58":"0.16"});
      color: ${o};
      font: 500 11.5px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    button {
      width: 100%; text-align: left; border: none; background: transparent; color: ${o};
      padding: 6.5px 9.5px; border-radius: 7.5px; cursor: pointer;
      display: flex; justify-content: space-between; font: inherit;
    }
    button:hover { background: rgba(20, 184, 166, 0.15); color: ${n?"#5eead4":"#0f766e"}; }
    hr { border: none; border-top: 1px solid ${a}; margin: 4px 0; }
  `}function ve(){for(let n of je)for(let e of document.querySelectorAll(`#${n}`))e.remove();for(let n of document.querySelectorAll(`[${ut}]`))n.remove()}function aa(){let n=window.__AGY_PRISM_L2_CONFIG__;if(!n)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}ve();let e=[],a=(P,B,L,S)=>{P.addEventListener(B,L,S),e.push(()=>P.removeEventListener(B,L,S))},o=null,t=null,s=null,i=null,r=null,l=null,c=null,d=null,p=null,b=null,m=null,w="",x="",u=Pt.map(P=>P.id),k=te(be,u,"vial"),g="comp",h="total",f=te(ue,["line","bar"],"line"),y=te(me,["tokens","requests","cost"],"tokens"),C="all",z="requests",G=new WeakSet,q=document.createElement("style");q.id=xe,q.textContent=ge(pt(n.themeMode),n.flags.theme),document.head.appendChild(q),e.push(()=>q.remove());let J=()=>{let P=document.querySelector('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]');return It(P)?.conversationId},Z=(P=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let B=J();B&&(w=B),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:n.docGen,type:"pull_metrics",forceRefresh:P,conversationId:B}))}catch{}},M=()=>{d?.destroy(),d=null,c=null,x="",s&&(s.setAttribute("aria-expanded","false"),s=null),i=null,r=null,l=null,t&&(t.remove(),t=null)},N=()=>{b?.destroy(),b=null,p&&(p.remove(),p=null);for(let P of document.querySelectorAll(`#${zt}`))P.remove()},O=()=>{m&&(m.remove(),m=null)};e.push(M,N,O);let A=(P,B,L,S)=>{if(t&&s===P&&l===S){M();return}t&&M(),N(),O();let I=document.createElement("div");I.id=ye,I.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none;";let R=I.attachShadow({mode:"open"});document.body.appendChild(I),t=I,s=P,i=B,r=L,l=S,P.setAttribute("aria-expanded","true");let D=()=>{if(!l)return;let v=pt(n.themeMode),$=o?.session??null,E=($?.modelName&&$.modelName!=="Unknown"?$.modelName:"")||(r?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",_=B.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),V=_?_.getBoundingClientRect():B.getBoundingClientRect(),W=Math.min(Jt(l),window.innerWidth-24),Y=V.left+(V.width-W)*.5,X=Math.max(12,Math.min(window.innerWidth-W-12,Y)),j=Math.max(12,window.innerHeight-V.top+10),Q=Math.max(280,Math.min(de,window.innerHeight-32,V.top-18)),nt=ce({kind:l,isDark:v,session:$,quotaGroups:o?.groups??[],quotaState:o?.quotaState??"unknown",modelLabel:E,vizStyle:k,subTrack:g,trendMode:h,speedChart:f,heatmapMetric:y,usageFilter:C,usageView:z,compactNotice:x});if(d?.destroy(),d=null,R.innerHTML=`
        <style>${pe(v,l)}</style>
        <section class="cv-panel" data-pop-kind="${l}" style="left:${X}px;bottom:${j}px;height:${Q}px;" role="dialog">
          <div class="cv-body">${nt}</div>
        </section>
      `,l==="context"){let T=R.querySelector('[data-viz-stage="1"]');T&&(d=new Ht(T,k),d.update({pct:$?.contextUsagePercent??0,usedTokens:$?.contextUsedTokens??0,maxTokens:$?.contextMaxTokens??0,cacheHitRate:$?.cacheHitRate??0,categories:$?.categories??[],isDark:v,animated:n.vialAnimation}))}R.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>Z(!0)),R.querySelector('[data-act="close"]')?.addEventListener("click",()=>M()),R.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{let T=r||i||B;M(),tt(T)}),R.querySelector('[data-act="compact"]')?.addEventListener("click",()=>{let T=Ze(i||B);T.ok?M():(x=T.message,D())});for(let T of R.querySelectorAll("[data-viz]"))T.addEventListener("click",()=>{let F=T.dataset.viz;!F||F===k||(k=F,ee(be,F),D())});for(let T of R.querySelectorAll("[data-subtrack]"))T.addEventListener("click",()=>{let F=T.dataset.subtrack;!F||F===g||(g=F,D())});for(let T of R.querySelectorAll("[data-trend]"))T.addEventListener("click",()=>{let F=T.dataset.trend;!F||F===h||(h=F,D())});for(let T of R.querySelectorAll("[data-speedchart]"))T.addEventListener("click",()=>{let F=T.dataset.speedchart;!F||F===f||(f=F,ee(ue,F),D())});for(let T of R.querySelectorAll("[data-hm]"))T.addEventListener("click",()=>{let F=T.dataset.hm;!F||F===y||(y=F,ee(me,F),D())});for(let T of R.querySelectorAll("[data-ufilter]"))T.addEventListener("click",()=>{let F=T.dataset.ufilter;!F||F===C||(C=F,z!=="requests"&&(z="requests"),D())});for(let T of R.querySelectorAll("[data-uview]"))T.addEventListener("click",()=>{let F=T.dataset.uview;!F||F===z||(z=F,D())})};c=D,D(),Z(!1)},tt=P=>{if(p){N();return}M(),O(),P.getAttribute("aria-expanded")==="true"&&document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:!0}));for(let X of document.querySelectorAll(`#${zt}`))X.remove();let B=pt(n.themeMode),L=document.createElement("div");L.id=zt,L.style.cssText="position:fixed;inset:0;z-index:2147483050;pointer-events:none;";let S=L.attachShadow({mode:"open"}),I=document.createElement("style");I.textContent=ta(B);let R=document.createElement("div");R.className="mlab-popup";let D=P.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),v=P.getBoundingClientRect(),$=D?D.getBoundingClientRect():v,E=Math.min(548,window.innerWidth-24),_=$.left+($.width-E)*.5,V=Math.max(12,Math.min(window.innerWidth-E-12,_)),W=Math.max(12,window.innerHeight-$.top+10);R.style.left=`${V}px`,R.style.bottom=`${W}px`,S.appendChild(I),S.appendChild(R),document.body.appendChild(L),p=L,b=new Ft(R,{onModelPicked:(X,j,Q,nt)=>{let T=Qe(P,{targetLabel:X,targetModelId:nt,targetEffort:j});return T.ok&&window.setTimeout(()=>Z(!0),160),T},onClose:()=>N()}),b.setAnimated(!0);let Y=It(P);if(o?.models&&b.setModels(o.models),Y&&Y.modelOptions.length>0){let X=Y.modelOptions.filter(Q=>!!Q.label&&!Q.disabled).map(Q=>{let nt=Q.quotaInfo,T=typeof nt?.remainingFraction=="number"?Number((Math.max(0,Math.min(1,nt.remainingFraction))*100).toFixed(1)):null;return{label:String(Q.label||""),modelId:Q.modelId?String(Q.modelId):void 0,tagTitle:Q.tagTitle?String(Q.tagTitle):void 0,remainingPercent:T}}),j=Y.selectedModel?.label||P.getAttribute("data-model-label")||(P.textContent||"").trim();b.setHostModelChoices(X,j)}Z(!1)},et=null,K=null,at=(P=!1)=>{if(K!==null&&(cancelAnimationFrame(K),K=null),!et)return;let B=et;et=null,P&&B.shadowRoot?(B.shadowRoot.querySelector(".hold-frame")?.classList.add("is-burst"),B.shadowRoot.querySelector(".hold-pill")?.classList.add("is-burst"),window.setTimeout(()=>B.remove(),200)):B.remove()};e.push(()=>at(!1));let it=P=>{at(!1);let B=pt(n.themeMode),L=P.getBoundingClientRect(),S=document.createElement("div");S.id=$e,S.style.cssText="position:fixed;inset:0;z-index:2147483080;pointer-events:none;";let I=S.attachShadow({mode:"open"}),R=6.2,D=2*Math.PI*R,v=Math.max(78,Math.min(window.innerWidth-78,L.left+L.width*.5)),$=Math.max(8,L.top-32);I.innerHTML=`
      <style>${Je(B)}</style>
      <div class="hold-frame" style="left:${L.left-2}px;top:${L.top-2}px;width:${L.width+4}px;height:${L.height+4}px;">
        <div class="hold-bar-track"><div class="hold-bar-fill"></div></div>
      </div>
      <div class="hold-pill" style="left:${v}px;top:${$}px;">
        <svg class="hold-ring" viewBox="0 0 16 16" aria-hidden="true">
          <defs>
            <linearGradient id="holdGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#38bdf8" />
              <stop offset="50%" stop-color="#8b5cf6" />
              <stop offset="100%" stop-color="#ec4899" />
            </linearGradient>
          </defs>
          <circle class="tr" cx="8" cy="8" r="${R}" />
          <circle class="fg" cx="8" cy="8" r="${R}" stroke="url(#holdGrad)" stroke-dasharray="${D.toFixed(2)}" stroke-dashoffset="${D.toFixed(2)}" transform="rotate(-90 8 8)" />
        </svg>
        <span>\u5143\u7D20\u9009\u62E9\u5668</span>
        <span class="hold-pct">0%</span>
      </div>
    `,document.body.appendChild(S),et=S;let E=I.querySelector(".hold-bar-fill"),_=I.querySelector(".hold-ring .fg"),V=I.querySelector(".hold-pct");return W=>{let Y=Math.max(0,Math.min(1,W));E&&(E.style.width=`${(Y*100).toFixed(1)}%`),_&&_.setAttribute("stroke-dashoffset",(D*(1-Y)).toFixed(2)),V&&(V.textContent=`${Math.round(Y*100)}%`)}},ft=P=>{let B=P;for(let L=0;L<5;L++){let S=B.parentElement;if(!S||S===document.body)break;let I=getComputedStyle(S);if((I.display==="flex"||I.display==="inline-flex")&&I.flexDirection!=="column"&&I.flexDirection!=="column-reverse")return{container:S,anchorNode:B};B=S}return P.parentElement?{container:P.parentElement,anchorNode:P}:null},vt=(P,B)=>{let L=P.shadowRoot?.querySelector(".bar");if(!L)return;let S=B?.getBoundingClientRect().width||window.innerWidth;L.dataset.density=S<420?"minimal":S<520?"compact":"full"},mt=P=>{let B=P.shadowRoot;if(!B)return;let L=pt(n.themeMode),S=o?.session,I=!!(S&&S.contextMaxTokens>0),R=S?.contextUsagePercent??0,D=S?.contextUsedTokens??0,v=S?.contextMaxTokens??0,$=S?.streamingTps??null,_=2*Math.PI*6.5,V=B.querySelector(".unit-ctx"),W=B.querySelector(".ctx-ring-fg"),Y=B.querySelector(".ctx-val");if(W)if(!I)W.setAttribute("stroke-dasharray","3.4 3.41"),W.setAttribute("stroke-dashoffset","0"),W.setAttribute("stroke",L?"#d4d4d8":"#64748b");else{let F=Math.max(.02,Math.min(1,R/100)),ct=rt(R).mid;W.setAttribute("stroke-dasharray",_.toFixed(2)),W.setAttribute("stroke-dashoffset",(_*(1-F)).toFixed(2)),W.setAttribute("stroke",ct)}Y&&(Y.textContent=I?`${Math.round(R)}%`:"--%"),V&&(V.title=I?`\u5F53\u524D\u4E0A\u4E0B\u6587\uFF1A${R}%\uFF08${H(D)} / ${H(v)}\uFF09\xB7 \u7F13\u5B58\u547D\u4E2D ${S?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u4E0A\u4E0B\u6587\u76D1\u63A7`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA \xB7 \u70B9\u51FB\u67E5\u770B");let X=B.querySelector(".unit-speed"),j=B.querySelector(".speed-val");j&&(j.textContent=$!==null?`${$} tok/s`:"-- tok/s"),X&&(X.title=$!==null?`\u8F93\u51FA\u901F\u5EA6\uFF1A${$} tok/s${S?.peakTps?`\uFF08\u5CF0\u503C ${S.peakTps} tok/s\uFF09`:""}${S?.avgTtftMs?` \xB7 \u9996\u5B57 ${S.avgTtftMs}ms`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u8D8B\u52BF\u56FE`:"\u7B49\u5F85\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 \xB7 \u70B9\u51FB\u67E5\u770B\u901F\u5EA6\u9762\u677F");let Q=B.querySelector(".unit-tokens"),nt=B.querySelector(".tokens-val"),T=S?S.totalInputTokens+S.totalCacheReadTokens+S.totalOutputTokens:0;nt&&(nt.textContent=T>0?H(T):"--"),Q&&(Q.title=S&&T>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${H(T)}\uFF08\u4F30 ${st(S.estimatedCostUsd)}\uFF09\xB7 \u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6")},xt=()=>{let P=document.querySelectorAll('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]'),B=pt(n.themeMode);for(let L of P){if(L.closest('[data-testid="subagent-tab-conversation"]'))continue;let S=L.getBoundingClientRect();if(S.width===0&&S.height===0)continue;let I=It(L)?.conversationId;if(I&&w&&I!==w&&(w=I,Z(!1)),!n.flags.vial)continue;let R=ft(L);if(!R)continue;let{container:D,anchorNode:v}=R,$=L.closest('.surface-composer-card, [data-testid="agent-input-box"]'),E=D.querySelector(`:scope > [${ut}]`);if(!E){$?.querySelectorAll(`[${ut}]`).forEach(Y=>Y.remove()),E=document.createElement("span"),E.setAttribute(ut,"1"),E.style.cssText="display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;";let _=E.attachShadow({mode:"open"});_.innerHTML=`
          <style>${fe(B)}</style>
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
        `,v.insertAdjacentElement("afterend",E);let V=E,W=(Y,X)=>{let j=_.querySelector(Y);j?.addEventListener("click",Q=>{Q.stopPropagation(),A(j,V,L,X)})};if(W(".unit-ctx","context"),W(".unit-speed","speed"),W(".unit-tokens","usage"),$&&typeof ResizeObserver<"u"&&!G.has($)){G.add($);let Y=new ResizeObserver(()=>{let X=D.querySelector(`:scope > [${ut}]`);X&&vt(X,$)});Y.observe($),e.push(()=>Y.disconnect())}}vt(E,$),mt(E)}};{let L=null,S=!1,I=!1,R=!1,D=!1,v=null,$=0,E=0,_=0,V=null,W=null,Y=T=>{let F=T.target;if(!(F instanceof Element))return null;let ct=F.closest('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]');return!ct||ct.closest('[data-testid="subagent-tab-conversation"]')?null:ct},X=()=>{D=!0,v!==null&&window.clearTimeout(v),v=window.setTimeout(()=>{D=!1,v=null},450)},j=(T=!1)=>{S=!1,V!==null&&(window.clearTimeout(V),V=null),W=null,L&&(L.removeAttribute("data-agy-prism-pressing"),L=null),at(T)},Q=()=>{if(!S||R||!L)return;let T=L;R=!0,X(),W?.(1),j(!0),tt(T)};e.push(()=>{j(!1),v!==null&&(window.clearTimeout(v),v=null)}),a(document,"mousedown",T=>{Y(T)&&T.stopPropagation()},!0),a(document,"pointerdown",T=>{let F=typeof T.composedPath=="function"?T.composedPath():[T.target],ct=t?F.includes(t):!1,ke=F.some(Tt=>Tt instanceof HTMLElement&&Tt.hasAttribute(ut)),Me=p?F.includes(p):!1,Se=m?F.includes(m):!1,qt=Y(T);t&&!ct&&!ke&&M(),p&&!Me&&N(),m&&!Se&&O();let _t=T;if(!qt||_t.button!==0)return;T.stopPropagation(),j(!1),L=qt,S=!0,I=!1,R=!1,D=!1,$=_t.clientX,E=_t.clientY,_=performance.now(),qt.setAttribute("data-agy-prism-pressing","1"),V=window.setTimeout(()=>Q(),460);let ae=Tt=>{if(!S||!L)return;let Nt=Tt-_;Nt>=80&&!W&&(I=!0,W=it(L));let Te=Math.min(1,Math.max(0,(Nt-80)/380));if(W?.(Te),Nt>=460){Q();return}K=requestAnimationFrame(ae)};K=requestAnimationFrame(ae)},!0),a(window,"pointermove",T=>{if(!S)return;let F=T;Math.hypot(F.clientX-$,F.clientY-E)>10&&(I&&X(),j(!1))},!0);let nt=T=>{if(!(!S&&!R))if(S&&!R){let F=performance.now()-_,ct=I||F>=120;j(!1),ct&&X()}else R&&(R=!1,T.preventDefault(),T.stopPropagation())};a(window,"pointerup",nt,!0),a(window,"mouseup",nt,!0),a(window,"pointercancel",()=>{S&&(I&&X(),j(!1))},!0),a(window,"blur",()=>{S&&j(!1)}),a(window,"wheel",()=>{S&&(I&&X(),j(!1))},{capture:!0,passive:!0}),a(document,"contextmenu",()=>{S&&j(!1)},!0),a(document,"click",T=>{if(!D)return;Y(T)&&(D=!1,v!==null&&(window.clearTimeout(v),v=null),T.preventDefault(),T.stopPropagation())},!0),a(document,"keydown",T=>{T.key==="Escape"&&(S&&j(!1),M(),N(),O())},!0)}if(n.themeMode==="host"){let P=pt(n.themeMode),B=new MutationObserver(()=>{let L=pt(n.themeMode);if(L!==P){P=L,q.textContent=ge(L,n.flags.theme);for(let S of document.querySelectorAll(`[${ut}]`)){let I=S.shadowRoot?.querySelector("style");I&&(I.textContent=fe(L))}t&&c&&c()}});document.body&&B.observe(document.body,{attributes:!0,attributeFilter:["class","data-theme"]}),B.observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),e.push(()=>B.disconnect())}if(n.flags.contextMenuBtw){let P=B=>{let L=document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');if(L){L.focus();try{document.execCommand("insertText",!1,`${B} `)}catch{L.textContent=`${B} `,L.dispatchEvent(new Event("input",{bubbles:!0}))}}};a(document,"contextmenu",B=>{let L=B,S=window.getSelection?String(window.getSelection()||"").trim():"";if(!S)return;L.preventDefault(),O();let I=document.createElement("div");I.id=we,I.style.cssText="position:fixed;inset:0;z-index:2147483100;pointer-events:none;";let R=I.attachShadow({mode:"open"}),D=Math.min(window.innerWidth-200,L.clientX),v=Math.min(window.innerHeight-210,L.clientY);R.innerHTML=`
        <style>${ea(pt(n.themeMode))}</style>
        <div class="menu" style="left:${D}px;top:${v}px;">
          <button type="button" data-act="copy"><span>\u590D\u5236\u9009\u4E2D\u6587\u672C</span><span>\u2318C</span></button>
          <button type="button" data-act="btw"><span>\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE</span><span>\u2726</span></button>
          <hr/>
          <button type="button" data-act="/plan"><span>\u586B\u5165 /plan</span><span>\u89C4\u5212</span></button>
          <button type="button" data-act="/compact"><span>\u586B\u5165 /compact</span><span>\u538B\u7F29</span></button>
          <button type="button" data-act="/learn"><span>\u586B\u5165 /learn</span><span>\u6C89\u6DC0</span></button>
          <button type="button" data-act="/grill-me"><span>\u586B\u5165 /grill-me</span><span>\u8BC4\u5BA1</span></button>
        </div>
      `,document.body.appendChild(I),m=I,R.querySelector(".menu")?.addEventListener("click",$=>{let E=$.target?.closest("button[data-act]");if(!E)return;let _=E.dataset.act||"";if(_==="copy")navigator.clipboard?.writeText(S).catch(()=>{});else if(_==="btw"){let V=document.querySelector('[data-testid="selection-btw-button"]');V?V.click():P(`/btw \u5173\u4E8E\u300C${S.slice(0,120)}\u300D\uFF1A`)}else _.startsWith("/")&&P(_);O()})})}window.__agyPrismLayer2PushTelemetry=P=>{o=P;for(let B of document.querySelectorAll(`[${ut}]`))mt(B);t&&c&&c(),b&&P.models&&b.setModels(P.models)},e.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let yt=!1,kt=new MutationObserver(()=>{yt||(yt=!0,window.setTimeout(()=>{yt=!1,xt()},180))});kt.observe(document.body,{childList:!0,subtree:!0}),e.push(()=>kt.disconnect());let St=window.setInterval(()=>Z(!1),6e4);e.push(()=>window.clearInterval(St)),xt(),window.setTimeout(()=>Z(!1),100),window.__agyPrismLayer2Cleanup=()=>{for(;e.length>0;)try{e.pop()?.()}catch{}ve();for(let P of document.querySelectorAll(`[${he}]`))P.removeAttribute(he);delete window.__agyPrismLayer2Cleanup}}aa();})();
