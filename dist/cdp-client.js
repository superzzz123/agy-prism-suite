"use strict";(()=>{var Nt=class{constructor(e,i){this.container=e;let a=`flask-clip-${i}`,t=`flask-grad-${i}`;e.innerHTML=`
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
    `,this.wavePath=e.querySelector(".flask-wave-front"),this.waveBackPath=e.querySelector(".flask-wave-back"),this.bubbleGroup=e.querySelector(".flask-bubble-layer"),this.steamGroup=e.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(e){this.animated=e,e?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(e,i=0){if(this.state={...this.state,...e},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+i+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(e=.85){this.energy=Math.min(1.6,this.energy+e);for(let i=0;i<4;i++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let e=this.container.getBoundingClientRect();return{x:e.left+e.width*.5,y:e.top+e.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),i=a=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let t=Math.min(.05,(a-e)/1e3);e=a,this.step(t),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(i):this.rafId=null};this.rafId=requestAnimationFrame(i)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(e){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,e*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,e)),this.phase+=e*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<28&&Math.random()<this.state.bubbleRate*.65&&this.bubbles.push({x:24+Math.random()*62,y:111,r:1.6+Math.random()*2.8,vy:22+Math.random()*32+this.state.agitation*26,alpha:.52+Math.random()*.42});let i=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(a=>(a.y-=a.vy*e,a.x+=Math.sin(this.phase+a.y*.14)*7.5*e,a.y>i+2)),this.state.steamRate>.05&&this.puffs.length<22&&Math.random()<this.state.steamRate*.68&&this.puffs.push({x:55+(Math.random()-.5)*18,y:22,vx:(Math.random()-.5)*18,vy:22+Math.random()*24,r:4.5+Math.random()*6.2,alpha:.62+Math.random()*.32}),this.puffs=this.puffs.filter(a=>(a.x+=a.vx*e,a.y-=a.vy*e,a.r+=9.5*e,a.alpha-=.44*e,a.alpha>.02&&a.y>-26)),this.drawFrame(i)}drawFrame(e){let i=e||112-this.currentLevel*64,a=2.1+this.energy*4.6+this.state.agitation*3.1,t=(n,s)=>{let r=[];for(let l=10;l<=100;l+=6){let c=i+Math.sin(l*.095+this.phase+n)*a*s+Math.cos(l*.17-this.phase*.7+n)*(a*.45*s);r.push(`${l===10?"M":"L"} ${l.toFixed(1)} ${c.toFixed(1)}`)}return r.push("L 100 116 L 10 116 Z"),r.join(" ")};this.wavePath.setAttribute("d",t(0,1)),this.waveBackPath.setAttribute("d",t(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(255,255,255,${n.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(236,242,250,${n.alpha.toFixed(2)})" />`).join("")}};function qe(o){return o>=80?{light:"#fda4af",mid:"#f43f5e",deep:"#be123c",rim:"#ffe4e6",backWave:"rgba(251, 113, 133, 0.36)",glow:"rgba(244, 63, 94, 0.36)",accent:"#fb7185",statusText:"\u4E34\u754C"}:o>=60?{light:"#fde68a",mid:"#f59e0b",deep:"#b45309",rim:"#fef3c7",backWave:"rgba(251, 191, 36, 0.34)",glow:"rgba(245, 158, 11, 0.34)",accent:"#fbbf24",statusText:"\u504F\u9AD8"}:{light:"#67e8f9",mid:"#14b8a6",deep:"#0284c7",rim:"#cffafe",backWave:"rgba(56, 189, 248, 0.32)",glow:"rgba(20, 184, 166, 0.34)",accent:"#2dd4bf",statusText:"\u5145\u88D5"}}var Dt=class{constructor(e,i){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=i?.isDark??this.detectDark(),e.style.cursor="pointer",e.addEventListener("click",this.onClick),e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};pointerNormX=0;hovering=!1;clickRing=0;onMove=e=>{if(!this.animated)return;let i=this.canvas.getBoundingClientRect();if(i.width<=0)return;let a=((e.clientX-i.left)/i.width-.5)*2;this.pointerNormX=Math.max(-1,Math.min(1,a)),this.hovering=!0,this.targetTilt=this.pointerNormX*.25,this.energy=Math.min(1.35,this.energy+.055),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};detectDark(){let e=document.documentElement,i=e.getAttribute("data-prism-scheme");if(i==="light")return!1;if(i==="dark")return!0;let a=e.getAttribute("data-prism-theme");if(a==="crystal"||a==="paper"||a==="latte"||a==="dawn"||a==="sage")return!1;if(a==="obsidian"||a==="pine"||a==="aurora"||a==="nord")return!0;let t=e.getAttribute("data-theme");return e.classList.contains("dark")||t==="dark"||t==="obsidian"?!0:!(e.classList.contains("light")||t==="light"||t==="crystal")}setTheme(e){this.isDark=e,this.render()}setPercent(e,i){let a=Math.max(0,Math.min(100,e)),t=Math.abs(a-this.targetPct);if(this.targetPct=a,this.animated=i,this.initialized?this.energy=Math.min(1.3,this.energy+(t>1?.55:.22)):(this.initialized=!0,this.currentPct=a,this.energy=i?.68:0),!i){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<5&&a>6&&this.spawnBubbles(5),this.render(),this.wake()}ripple(e=.65,i=5){this.animated&&(this.energy=Math.min(1.65,this.energy+e),this.clickRing=1,this.tiltVel+=(Math.random()>.5?1:-1)*e*1.65,this.currentPct>4&&this.spawnBubbles(i),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){let i=this.canvas.clientWidth||72,a=this.canvas.clientHeight||136,t=Math.max(28,i-22),n=(i-t)/2,s=a-10;for(let r=0;r<e&&!(this.bubbles.length>=18);r++)this.bubbles.push({x:n+7+Math.random()*Math.max(8,t-14),y:s-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),i=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*5.2);let n=this.currentPct>1?.28:.14;this.energy=Math.max(n,this.energy*Math.pow(.38,t));let r=((this.targetTilt===0?Math.sin(this.phase*.24)*.045:this.targetTilt)-this.tilt)*24;this.tiltVel=(this.tiltVel+r*t)*Math.pow(.16,t),this.tilt+=this.tiltVel*t,this.phase+=t*(2.5+this.energy*3),this.clickRing>0&&(this.clickRing=Math.max(0,this.clickRing-t*1.9));let l=this.canvas.clientHeight||136,c=14,d=l-10,h=Math.max(40,d-c),p=Math.max(.03,Math.min(.95,this.currentPct/100)),u=d-h*p;this.currentPct>4&&this.bubbles.length<11&&Math.random()<t*(2.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(f=>(f.y-=(f.vy+this.energy*14)*t,f.x+=Math.sin(this.phase*1.4+f.phase)*7*t,f.y>u+3)),this.render(),this.rafId=requestAnimationFrame(i)};this.rafId=requestAnimationFrame(i)}pickPalette(e){let i=qe(e);return{top:i.light,mid:i.mid,bottom:i.deep,backWave:i.backWave,meniscus:i.rim,halo:i.glow}}traceTestTube(e,i,a,t,n){let s=t/2,r=Math.max(a+8,n-s);e.beginPath(),e.moveTo(i,a),e.lineTo(i,r),e.arc(i+s,r,s,Math.PI,0,!0),e.lineTo(i+t,a),e.closePath()}render(){let e=Math.min(2,window.devicePixelRatio||1),i=this.canvas.clientWidth||72,a=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(i*e)||this.canvas.height!==Math.round(a*e))&&(this.canvas.width=Math.round(i*e),this.canvas.height=Math.round(a*e));let t=this.ctx;t.save(),t.scale(e,e),t.clearRect(0,0,i,a);let n=Math.max(30,Math.min(i-20,48)),s=(i-n)/2,r=s+n,l=14,c=a-10,d=Math.max(40,c-l),h=i/2,p=this.pickPalette(this.currentPct),u=Math.max(.03,Math.min(.95,this.currentPct/100)),f=c-d*u,y=t.createRadialGradient(h,Math.max(f+12,c-n*.45),2,h,c-n*.3,n*.95);y.addColorStop(0,p.halo),y.addColorStop(1,"rgba(0, 0, 0, 0)"),t.save(),t.globalAlpha=this.isDark?.95:.45,t.fillStyle=y,t.fillRect(0,0,i,a),t.restore(),this.traceTestTube(t,s,l,n,c),t.save(),t.clip();let m=t.createLinearGradient(s,0,r,0);this.isDark?(m.addColorStop(0,"rgba(255, 255, 255, 0.08)"),m.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),m.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),m.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(m.addColorStop(0,"rgba(255, 255, 255, 0.92)"),m.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),m.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),m.addColorStop(1,"rgba(255, 255, 255, 0.88)")),t.fillStyle=m,t.fillRect(s-2,l-2,n+4,d+6);let v=1.5+this.energy*3.1,x=A=>(A-h)*this.tilt;t.beginPath(),t.moveTo(s-2,c+4);for(let A=s-2;A<=r+2;A+=2.5){let G=f-1.2+x(A)*-.65+Math.sin(A*.13+this.phase+1.8)*(v*.72);t.lineTo(A,G)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=p.backWave,t.fill();let b=t.createLinearGradient(0,f-4,0,c);b.addColorStop(0,p.top),b.addColorStop(.42,p.mid),b.addColorStop(1,p.bottom);let k=[];t.beginPath(),t.moveTo(s-2,c+4);for(let A=s-2;A<=r+2;A+=2){let G=f+x(A)+Math.sin(A*.115+this.phase)*v+Math.cos(A*.21-this.phase*.72)*(v*.34);k.push({x:A,y:G}),t.lineTo(A,G)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=b,t.fill();let S=t.createRadialGradient(h-2,c-7,1,h,c-6,n*.56);if(S.addColorStop(0,"rgba(255, 255, 255, 0.34)"),S.addColorStop(1,"rgba(255, 255, 255, 0)"),t.fillStyle=S,t.fillRect(s,c-n,n,n),k.length>2){t.beginPath(),t.moveTo(k[0].x,k[0].y+.4);for(let A=1;A<k.length;A++)t.lineTo(k[A].x,k[A].y+.4);t.strokeStyle=p.meniscus,t.lineWidth=1.65,t.stroke()}for(let A of this.bubbles)t.beginPath(),t.arc(A.x,A.y,A.r,0,Math.PI*2),t.fillStyle=`rgba(255, 255, 255, ${(A.alpha*.42).toFixed(2)})`,t.fill(),t.strokeStyle=`rgba(255, 255, 255, ${A.alpha.toFixed(2)})`,t.lineWidth=.8,t.stroke();let L=t.createLinearGradient(s+3,0,s+13,0);if(L.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),L.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),L.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=L,t.fillRect(s+3,l+4,10,d-12),t.beginPath(),t.moveTo(r-4.2,l+6),t.lineTo(r-4.2,c-n*.48),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",t.lineWidth=1.15,t.lineCap="round",t.stroke(),this.animated){let A=(Math.sin(this.phase*.42)+1)*.5*d,G=t.createLinearGradient(s,l+A-18,r,l+A+18);if(G.addColorStop(0,"rgba(255,255,255,0)"),G.addColorStop(.5,this.hovering?"rgba(255,255,255,0.24)":"rgba(255,255,255,0.11)"),G.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=G,t.fillRect(s,l+A-18,n,36),this.hovering){let q=h+this.pointerNormX*(n*.34),W=t.createRadialGradient(q,f,1,q,f,16);W.addColorStop(0,"rgba(255,255,255,0.52)"),W.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=W,t.beginPath(),t.arc(q,f,16,0,Math.PI*2),t.fill()}this.clickRing>.02&&(t.save(),t.globalAlpha=this.clickRing*.72,t.strokeStyle="#ffffff",t.lineWidth=1.4,t.beginPath(),t.ellipse(h,f+4,(1-this.clickRing)*n*.6+4,4.5,0,0,Math.PI*2),t.stroke(),t.restore())}t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",t.lineWidth=1;for(let A of[.25,.5,.75]){let G=Math.round(c-d*A)+.5,q=A===.5?9:5.5;t.beginPath(),t.moveTo(r-q-2,G),t.lineTo(r-2,G),t.stroke()}t.restore(),this.traceTestTube(t,s,l,n,c),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",t.lineWidth=1.45,t.stroke();let N=n+7,B=h-N/2;t.beginPath(),t.roundRect(B,l-4.5,N,5.5,2.8);let F=t.createLinearGradient(B,0,B+N,0);this.isDark?(F.addColorStop(0,"rgba(226, 232, 240, 0.32)"),F.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),F.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),F.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(F.addColorStop(0,"rgba(148, 163, 184, 0.38)"),F.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),F.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),F.addColorStop(1,"rgba(148, 163, 184, 0.42)")),t.fillStyle=F,t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",t.lineWidth=1,t.stroke();let Y=`${Math.round(this.currentPct)}%`;t.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let E=t.measureText(Y).width,I=Math.max(30,E+9),T=17,C=l+d*.46-T/2;t.beginPath(),t.roundRect(h-I/2,C,I,T,8.5),t.fillStyle=this.isDark?"rgba(11, 14, 22, 0.64)":"rgba(255, 255, 255, 0.82)",t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",t.lineWidth=.85,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(Y,h,C+T/2+.5),t.restore()}};var Ut=[{id:"prism",label:"\u54C1\u724C\u4E09\u68F1\u955C",short:"\u68F1\u955C",desc:"\u4E0E\u63D2\u4EF6\u56FE\u6807\u4E00\u81F4\u7684\u591A\u9762\u6298\u5C04\u6676\u4F53\uFF0C\u5185\u90E8\u6DB2\u9762\u5B9E\u65F6\u547C\u5438\u5E76\u6298\u5C04\u5149\u8C31"},{id:"vial",label:"\u5149\u5B66\u8BD5\u7BA1",short:"\u8BD5\u7BA1",desc:"\u787C\u7845\u5706\u5E95\u73BB\u7483\u8BD5\u7BA1\u4E0E\u5B9E\u65F6\u6DB2\u9762\u5FAE\u6F9C"},{id:"orb",label:"\u6D41\u4F53\u6C34\u7403",short:"\u6C34\u7403",desc:"\u7403\u5F62\u73BB\u7483\u7F69\u5185\u53CC\u5C42\u6D41\u4F53\u6CE2\u4E0E\u7126\u6563\u5149\u6655"},{id:"grid",label:"\u6676\u683C\u77E9\u9635",short:"\u6676\u683C",desc:"10\xD710 \u5149\u5B66\u5FAE\u6676\u683C\u6CE2\u626B\u77E9\u9635\uFF0C\u6BCF\u683C\u4EE3\u8868 1%"},{id:"gauge",label:"\u7CBE\u5BC6\u4EEA\u8868",short:"\u4EEA\u8868",desc:"240\xB0 \u523B\u5EA6\u4EEA\u8868\u5F27\u4E0E\u8109\u51B2\u6E38\u6807\u6D41\u5149"},{id:"bars",label:"\u5149\u8C31\u9636\u68AF",short:"\u5149\u9636",desc:"12 \u8282\u540C\u8272\u7CFB\u6301\u7EED\u5145\u80FD\u9636\u68AF\u80FD\u91CF\u67F1"},{id:"rings",label:"\u540C\u5FC3\u53CC\u73AF",short:"\u53CC\u73AF",desc:"\u5916\u73AF\u4E0A\u4E0B\u6587\u5360\u6BD4\u4E0E\u626B\u63CF\u5149\u73AF + \u5185\u73AF\u7F13\u5B58\u547D\u4E2D"},{id:"hourglass",label:"\u6298\u5149\u6C99\u6F0F",short:"\u6C99\u6F0F",desc:"\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\u4E0E\u4E0B\u8154\u6301\u7EED\u4E0B\u843D\u5FAE\u5149\u6D41\u6C99"}];function pe(o,e,i){return Math.max(e,Math.min(i,o))}function ca(o){return String(o).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function da(o){let e=Math.abs(o);return e>=1e6?`${(e/1e6).toFixed(1)}M`:e>=1e3?`${(e/1e3).toFixed(1)}K`:`${Math.round(e)}`}function Ti(o){let e=o.replace("#",""),i=Number.parseInt(e,16);return[i>>16&255,i>>8&255,i&255]}function Ci(o,e,i){let a=pe(i,0,1),[t,n,s]=Ti(o),[r,l,c]=Ti(e),d=Math.round(t+(r-t)*a),h=Math.round(n+(l-n)*a),p=Math.round(s+(c-s)*a);return`rgb(${d}, ${h}, ${p})`}function Ai(o,e){let i=pe(e,0,1);return i<=.5?Ci(o.deep,o.mid,i*2):Ci(o.mid,o.light,(i-.5)*2)}var Ei=class{constructor(e,i){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=i,e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.4;tilt=0;tiltVel=0;targetTilt=0;hovering=!1;bubbles=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onMove=e=>{if(!this.animated)return;this.hovering=!0;let i=this.canvas.getBoundingClientRect();if(i.width<=0)return;let a=((e.clientX-i.left)/i.width-.5)*2;this.targetTilt=pe(a,-1,1)*.24,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};onClick=()=>{this.animated&&(this.energy=Math.min(1.4,this.energy+.8),this.tiltVel+=(Math.random()>.5?1:-1)*1.4,this.spawnBubbles(5),this.wake())};update(e,i,a){this.isDark=i;let t=pe(e,0,100);if(this.targetPct=t,this.animated=a,this.initialized?this.energy=Math.min(1.2,this.energy+.25):(this.initialized=!0,this.currentPct=t,this.energy=a?.62:0),!a){this.currentPct=t,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<7&&t>4&&this.spawnBubbles(7),this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){for(let i=0;i<e&&!(this.bubbles.length>=18);i++)this.bubbles.push({x:38+Math.random()*52,y:102-Math.random()*16,r:1.1+Math.random()*1.9,vy:16+Math.random()*22,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.45})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),i=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.step(t),this.render(),this.rafId=requestAnimationFrame(i)};this.rafId=requestAnimationFrame(i)}step(e){this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6.5),this.phase+=e*(2.6+this.energy*2.2),this.energy=Math.max(.32,this.energy*Math.exp(-e*1.1));let a=((this.hovering?this.targetTilt:Math.sin(this.phase*.28)*.065)-this.tilt)*24-this.tiltVel*4.8;this.tiltVel+=a*e,this.tilt+=this.tiltVel*e;let t=52,n=64,s=pe(this.currentPct/100,0,1),r=n+t-s*(t*2);for(let l=this.bubbles.length-1;l>=0;l--){let c=this.bubbles[l];c.y-=c.vy*e,c.x+=Math.sin(this.phase*1.5+c.phase)*6*e,(c.y<r+4||c.y<n-t+4)&&this.bubbles.splice(l,1)}this.currentPct>4&&this.bubbles.length<9&&Math.random()<e*3&&this.spawnBubbles(1)}render(){let a=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(128*a)||this.canvas.height!==Math.round(128*a))&&(this.canvas.width=Math.round(128*a),this.canvas.height=Math.round(128*a));let t=this.ctx;t.setTransform(a,0,0,a,0,0),t.clearRect(0,0,128,128);let n=128/2,s=128/2,r=52,l=qe(this.currentPct),c=pe(this.currentPct/100,0,1),d=.82+Math.sin(this.phase*.8)*.18,h=t.createRadialGradient(n,s+r-4,4,n,s+r-2,r*.92);h.addColorStop(0,l.glow),h.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=d,t.fillStyle=h,t.beginPath(),t.ellipse(n,s+r+1,r*.78,9,0,0,Math.PI*2),t.fill(),t.restore();let p=t.createRadialGradient(n-14,s-16,6,n,s,r);this.isDark?(p.addColorStop(0,"rgba(255,255,255,0.08)"),p.addColorStop(.7,"rgba(15,23,42,0.48)"),p.addColorStop(1,"rgba(2,6,23,0.72)")):(p.addColorStop(0,"rgba(255,255,255,0.96)"),p.addColorStop(.7,"rgba(226,232,240,0.52)"),p.addColorStop(1,"rgba(148,163,184,0.28)")),t.beginPath(),t.arc(n,s,r,0,Math.PI*2),t.fillStyle=p,t.fill(),t.save(),t.beginPath(),t.arc(n,s,r-1.5,0,Math.PI*2),t.clip();let u=s+r-2-c*(r*2-4),f=this.animated?(2.2+this.energy*2.6)*Math.sin(Math.min(1,c*2.2)*Math.PI*.5):.8,y=(x,b,k,S)=>{t.beginPath(),t.moveTo(n-r-4,s+r+6);for(let L=n-r-2;L<=n+r+2;L+=3){let N=(L-n)/r,B=N*this.tilt*16,F=Math.sin(N*3.4+this.phase+x)*f*b+Math.cos(N*5.6-this.phase*.72+x)*f*.38*b,Y=u+S+B+F;t.lineTo(L,Y)}t.lineTo(n+r+4,s+r+6),t.closePath(),t.fillStyle=k,t.fill()};if(c>.005){y(1.9,.78,l.backWave,-1.8);let x=t.createLinearGradient(n,u-4,n,s+r);x.addColorStop(0,l.light),x.addColorStop(.45,l.mid),x.addColorStop(1,l.deep),y(0,1,x,0),t.beginPath();for(let k=n-r;k<=n+r;k+=3){let S=(k-n)/r,L=S*this.tilt*16,N=Math.sin(S*3.4+this.phase)*f+Math.cos(S*5.6-this.phase*.72)*f*.38,B=u+L+N;k===n-r?t.moveTo(k,B):t.lineTo(k,B)}t.strokeStyle=l.rim,t.globalAlpha=.76,t.lineWidth=1.5,t.stroke(),t.globalAlpha=1;let b=t.createRadialGradient(n+Math.sin(this.phase*.5)*6,s+r-9,2,n,s+r-7,r*.58);b.addColorStop(0,`rgba(255,255,255,${(.32+d*.16).toFixed(2)})`),b.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=b,t.beginPath(),t.ellipse(n,s+r-9,r*.46,8,0,0,Math.PI*2),t.fill();for(let k of this.bubbles)t.beginPath(),t.arc(k.x,k.y,k.r,0,Math.PI*2),t.fillStyle=`rgba(255,255,255,${k.alpha.toFixed(2)})`,t.fill()}t.restore(),t.save(),t.beginPath(),t.arc(n,s,r-3.8,Math.PI*1.08,Math.PI*1.46),t.strokeStyle=this.isDark?"rgba(255,255,255,0.48)":"rgba(255,255,255,0.92)",t.lineWidth=3.2,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(n,s,r-4.5,Math.PI*.14,Math.PI*.38),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(255,255,255,0.52)",t.lineWidth=1.5,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(n,s,r,0,Math.PI*2),t.strokeStyle=this.isDark?"rgba(255,255,255,0.22)":"rgba(100,116,139,0.34)",t.lineWidth=1.4,t.stroke();let m=50,v=23;t.beginPath(),t.roundRect(n-m/2,s-v/2,m,v,11.5),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.74)":"rgba(255, 255, 255, 0.86)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.18)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 12.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,n,s+.5),t.restore()}},Pi=class{constructor(e,i){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=i,e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;grains=[];sparks=[];isDark;animated=!0;destroyed=!1;hovering=!1;pointerNormX=0;pulseRing=0;onEnter=()=>{this.hovering=!0,this.wake()};onMove=e=>{let i=this.canvas.getBoundingClientRect();i.width>0&&(this.pointerNormX=pe(((e.clientX-i.left)/i.width-.5)*2,-1,1)),this.hovering=!0,this.wake()};onLeave=()=>{this.hovering=!1,this.pointerNormX=0};onClick=()=>{if(this.animated){this.pulseRing=1;for(let e=0;e<8;e++)this.sparks.push({x:62+(Math.random()-.5)*8,y:66+Math.random()*14,vx:(Math.random()-.5)*62,vy:-(18+Math.random()*26),life:1,r:1+Math.random()*1.1});this.wake()}};onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};update(e,i,a){this.isDark=i;let t=pe(e,0,100);if(this.targetPct=t,this.animated=a,this.initialized||(this.initialized=!0,this.currentPct=t),!a){this.currentPct=t,this.grains=[],this.sparks=[],this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),i=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.step(t),this.render(),this.rafId=requestAnimationFrame(i)};this.rafId=requestAnimationFrame(i)}step(e){let i=this.hovering?1.85:1;this.phase+=e*3*i,this.pulseRing>0&&(this.pulseRing=Math.max(0,this.pulseRing-e*1.8)),this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6);let a=64,t=115,n=pe(this.currentPct/100,0,1),s=t-Math.sqrt(n)*42,r=this.hovering?22:14;n<.99&&this.grains.length<r&&Math.random()<e*(20*i)&&this.grains.push({y:a,xOff:(Math.random()-.5)*2.6+this.pointerNormX*1.6,vy:(44+Math.random()*28)*i,r:.9+Math.random()*.9,alpha:.65+Math.random()*.35});for(let l=this.grains.length-1;l>=0;l--){let c=this.grains[l];c.y+=c.vy*e,c.xOff+=this.pointerNormX*8*e,c.y>=s&&(this.grains.splice(l,1),this.sparks.length<18&&this.sparks.push({x:62+c.xOff*.5+(Math.random()-.5)*4,y:s,vx:(Math.random()-.5)*(this.hovering?36:26),vy:-(10+Math.random()*16),life:1,r:.8+Math.random()*.8}))}for(let l=this.sparks.length-1;l>=0;l--){let c=this.sparks[l];c.x+=c.vx*e,c.y+=c.vy*e,c.vy+=46*e,c.life-=e*2.2,c.life<=0&&this.sparks.splice(l,1)}}render(){let a=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(124*a)||this.canvas.height!==Math.round(128*a))&&(this.canvas.width=Math.round(124*a),this.canvas.height=Math.round(128*a));let t=this.ctx;t.setTransform(a,0,0,a,0,0),t.clearRect(0,0,124,128);let n=124/2,s=13,r=64,l=115,c=34,d=3.4,h=pe(this.currentPct/100,0,1),p=1-h,u=qe(this.currentPct),f=.75+Math.sin(this.phase)*.25,y=()=>{t.beginPath(),t.moveTo(n-c,s),t.lineTo(n+c,s),t.bezierCurveTo(n+c,s+24,n+d,r-13,n+d,r),t.lineTo(n-d,r),t.bezierCurveTo(n-d,r-13,n-c,s+24,n-c,s),t.closePath()},m=()=>{t.beginPath(),t.moveTo(n-d,r),t.lineTo(n+d,r),t.bezierCurveTo(n+d,r+13,n+c,l-24,n+c,l),t.lineTo(n-c,l),t.bezierCurveTo(n-c,l-24,n-d,r+13,n-d,r),t.closePath()},v=t.createRadialGradient(n+this.pointerNormX*8,l-6,4,n,l-4,this.hovering?44:38);v.addColorStop(0,u.glow),v.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=(this.hovering?.78:.55)+f*.35,t.fillStyle=v,t.beginPath(),t.ellipse(n,l-2,this.hovering?38:34,11,0,0,Math.PI*2),t.fill(),this.pulseRing>.02&&(t.globalAlpha=this.pulseRing*.75,t.strokeStyle=u.light,t.lineWidth=1.6,t.beginPath(),t.arc(n,r,(1-this.pulseRing)*46+6,0,Math.PI*2),t.stroke()),t.restore();let x=this.isDark?"rgba(255,255,255,0.045)":"rgba(241,245,249,0.72)";if(y(),t.fillStyle=x,t.fill(),m(),t.fillStyle=x,t.fill(),p>.01){t.save(),y(),t.clip();let S=Math.pow(p,.72)*(r-s-4),L=r-S,N=t.createLinearGradient(n,L,n,r);N.addColorStop(0,this.isDark?"rgba(148,163,184,0.44)":"rgba(148,163,184,0.52)"),N.addColorStop(1,this.isDark?"rgba(100,116,139,0.22)":"rgba(100,116,139,0.26)"),t.beginPath(),t.moveTo(n-c,L),t.quadraticCurveTo(n,L+3.5+Math.sin(this.phase)*.6,n+c,L),t.lineTo(n+c,r),t.lineTo(n-c,r),t.closePath(),t.fillStyle=N,t.fill(),t.restore()}if(t.save(),m(),t.clip(),h>.01){let S=Math.sqrt(h)*(l-r-4),L=l-S,N=l-S*.56,B=t.createLinearGradient(n,L,n,l);B.addColorStop(0,u.light),B.addColorStop(.48,u.mid),B.addColorStop(1,u.deep),t.beginPath(),t.moveTo(n-c-2,l+2),t.lineTo(n-c-2,N),t.quadraticCurveTo(n,L-4,n+c+2,N),t.lineTo(n+c+2,l+2),t.closePath(),t.fillStyle=B,t.fill(),t.beginPath(),t.moveTo(n-14,N+1),t.quadraticCurveTo(n,L-2,n+14,N+1),t.strokeStyle=u.rim,t.globalAlpha=.48+f*.32,t.lineWidth=1.4,t.stroke(),t.globalAlpha=1}if(h<.99){let S=l-Math.sqrt(h)*(l-r-6);t.strokeStyle=u.light,t.globalAlpha=.36+f*.16,t.lineWidth=1.2,t.beginPath(),t.moveTo(n,r),t.lineTo(n,S),t.stroke(),t.globalAlpha=1;for(let L of this.grains)t.beginPath(),t.arc(n+L.xOff,L.y,L.r,0,Math.PI*2),t.fillStyle=u.rim,t.globalAlpha=L.alpha,t.fill();for(let L of this.sparks)t.beginPath(),t.arc(L.x,L.y,L.r,0,Math.PI*2),t.fillStyle=u.rim,t.globalAlpha=pe(L.life,0,1)*.85,t.fill();t.globalAlpha=1}t.restore();let b=this.isDark?"rgba(255,255,255,0.24)":"rgba(100,116,139,0.38)";y(),t.strokeStyle=b,t.lineWidth=1.3,t.stroke(),m(),t.stroke();let k=t.createLinearGradient(n-c-5,0,n+c+5,0);this.isDark?(k.addColorStop(0,"#475569"),k.addColorStop(.5,"#cbd5e1"),k.addColorStop(1,"#475569")):(k.addColorStop(0,"#94a3b8"),k.addColorStop(.5,"#e2e8f0"),k.addColorStop(1,"#94a3b8")),t.fillStyle=k,t.beginPath(),t.roundRect(n-c-4,s-4,(c+4)*2,4,2),t.roundRect(n-c-4,l,(c+4)*2,4,2),t.fill(),t.beginPath(),t.roundRect(n-22,r-10,44,20,10),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.86)":"rgba(255, 255, 255, 0.92)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 11px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,n,r+.5)}};function vo(o){let e=pe(o.pct,0,100),i=Math.round(e),a=qe(e),t=o.categories,n=o.maxTokens||1,s=[];if(t.length>0&&i>0)for(let c of t){let d=Math.max(1,Math.round(c.tokens/n*100));for(let h=0;h<d&&s.length<i;h++)s.push(`${c.label} \xB7 ${da(c.tokens)} (${c.percent}%)`)}for(;s.length<i;)s.push(`\u5DF2\u5360\u7528 ${Math.round(e)}%`);let r=o.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-grid-box" title="10\xD710 \u5149\u5B66\u6676\u683C \xB7 \u6BCF\u683C\u4EE3\u8868 1% \u4E0A\u4E0B\u6587">
      <div class="cviz-grid-10">${Array.from({length:100},(c,d)=>{let h=d<i,p=h&&d===i-1,u=Math.floor(d/10),f=d%10,y=i>1?d/(i-1):.5,m=h?Ai(a,y):r,v=h?s[d]:`\u7A7A\u95F2\u683C #${d+1}`,x=((u+f)*.14).toFixed(2),b=h&&o.animated?p?`box-shadow:0 0 7px ${a.light};`:`animation-delay:${x}s;`:"";return`<span class="${h?p?"cviz-cell is-tip":o.animated?"cviz-cell is-wave":"cviz-cell":"cviz-cell"}" style="background:${m};${b}" title="${ca(v)}"></span>`}).join("")}</div>
      <div class="cviz-mini-foot">
        <span style="color:${a.accent};font-weight:700;">${Math.round(e)}%</span>
        <span>${i}/100 \u683C</span>
      </div>
    </div>
  `}function Mt(o,e,i,a){let t=(a-90)*Math.PI/180;return{x:o+i*Math.cos(t),y:e+i*Math.sin(t)}}function Gt(o,e,i,a,t){let n=Mt(o,e,i,a),s=Mt(o,e,i,t),l=t-a>180?1:0;return`M ${n.x.toFixed(2)} ${n.y.toFixed(2)} A ${i} ${i} 0 ${l} 1 ${s.x.toFixed(2)} ${s.y.toFixed(2)}`}function yo(o){let e=pe(o.pct,0,100),i=qe(e),a=64,t=68,n=48,s=-120,r=240,l=s+e/100*r,c=o.isDark?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)",d=o.isDark?"rgba(255,255,255,0.22)":"rgba(15,23,42,0.22)",h=o.isDark?"#f8fafc":"#0f172a",p=o.isDark?"#989fae":"#64748b",u=Array.from({length:21},(v,x)=>{let b=s+x/20*r,k=x%5===0||x===12||x===16,S=Mt(a,t,n-(k?10.5:7.5),b),L=Mt(a,t,n-5,b),N=x===16?"#fb7185":x===12?"#fbbf24":d;return`<line x1="${S.x.toFixed(1)}" y1="${S.y.toFixed(1)}" x2="${L.x.toFixed(1)}" y2="${L.y.toFixed(1)}" stroke="${N}" stroke-width="${k?1.4:.85}" stroke-linecap="round" />`}).join(""),f=Math.max(s+2,l),y=Gt(a,t,n,s,f),m=Mt(a,t,n,f);return`
    <svg class="cviz-svg" viewBox="0 0 128 124" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${i.deep}" />
          <stop offset="55%" stop-color="${i.mid}" />
          <stop offset="100%" stop-color="${i.light}" />
        </linearGradient>
      </defs>
      <path d="${Gt(a,t,n,s,s+r)}" fill="none" stroke="${c}" stroke-width="8.5" stroke-linecap="round" />
      <path d="${Gt(a,t,n,s+r*.6,s+r*.8)}" fill="none" stroke="rgba(245,158,11,0.22)" stroke-width="8.5" />
      <path d="${Gt(a,t,n,s+r*.8,s+r)}" fill="none" stroke="rgba(244,63,94,0.26)" stroke-width="8.5" stroke-linecap="round" />
      ${u}
      ${e>.5?`<path d="${y}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="8.5" stroke-linecap="round" />`:""}
      ${e>2&&o.animated?`<path class="cviz-arc-flow" d="${y}" fill="none" stroke="${i.rim}" stroke-width="3" stroke-linecap="round" opacity="0.65" />`:""}
      ${e>.5?`${o.animated?`<circle class="cviz-knob-ping" cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="5" fill="none" stroke="${i.light}" stroke-width="1.6" />`:""}
             <circle cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="4.8" fill="${i.rim}" stroke="${i.mid}" stroke-width="2" />`:""}
      <text x="${a}" y="${t+2}" text-anchor="middle" fill="${h}" font-size="20" font-weight="700">${Math.round(e)}%</text>
      <text x="${a}" y="${t+18}" text-anchor="middle" fill="${i.accent}" font-size="9.5" font-weight="600">${i.statusText}</text>
      <text x="22" y="112" text-anchor="middle" fill="${p}" font-size="8.5">0</text>
      <text x="106" y="112" text-anchor="middle" fill="${p}" font-size="8.5">100</text>
    </svg>
  `}var Li=class{constructor(e,i){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=i,this.seedBubbles(),e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.45;hoverBoost=0;targetHover=0;pointerNormX=0;pointerNormY=0;sparks=[];rings=[];bubbles=[];isDark;animated=!0;destroyed=!1;seedBubbles(){this.bubbles=Array.from({length:12},(e,i)=>({x:52+i*17%40,y:78+i*13%40,r:1+i%3*.65,vy:8+i%4*4.5,wobble:i*.9,alpha:.35+i%4*.14}))}onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onMove=e=>{if(!this.animated)return;let i=this.canvas.getBoundingClientRect();i.width<=0||i.height<=0||(this.pointerNormX=pe(((e.clientX-i.left)/i.width-.5)*2,-1,1),this.pointerNormY=pe(((e.clientY-i.top)/i.height-.5)*2,-1,1),this.targetHover=1,this.energy=Math.min(1.35,this.energy+.045),this.wake())};onLeave=()=>{this.targetHover=0,this.pointerNormX=0,this.pointerNormY=0};onClick=()=>{if(!this.animated)return;this.energy=Math.min(1.8,this.energy+1.05);let e=["#38bdf8","#a78bfa","#34d399","#fbbf24","#fb7185","#60a5fa"];for(let a=0;a<16&&this.sparks.length<36;a++){let t=Math.PI*2*a/16+(Math.random()-.5)*.25,n=30+Math.random()*54;this.sparks.push({x:72,y:66,vx:Math.cos(t)*n,vy:Math.sin(t)*n-6,color:e[a%e.length],r:1.5+Math.random()*1.7,life:1,diamond:a%2===0})}let i=qe(this.currentPct);this.rings.push({x:72,y:68,r:10,maxR:62,color:i.light,life:1},{x:72,y:68,r:6,maxR:46,color:"#a78bfa",life:.92}),this.rings.length>6&&this.rings.splice(0,this.rings.length-6),this.wake()};update(e,i,a){this.isDark=i;let t=pe(e,0,100);this.targetPct=t;let n=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??!1;if(this.animated=a&&!n,this.initialized?Math.abs(t-this.currentPct)>.5&&(this.energy=Math.min(1.35,this.energy+.32)):(this.initialized=!0,this.currentPct=t),!this.animated){this.currentPct=t,this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),i=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*6.5),this.phase+=t*(2.1+this.energy*1.45),this.energy=Math.max(.32,this.energy*Math.exp(-t*1.15)),this.hoverBoost+=(this.targetHover-this.hoverBoost)*Math.min(1,t*8);let s=119-pe(this.currentPct/100,0,1)*98;for(let r of this.bubbles)r.y-=r.vy*(1+this.hoverBoost*.45+this.energy*.3)*t,r.wobble+=t*3.1,(r.y<s+3||r.y>119)&&(r.y=114+Math.random()*5,r.x=50+Math.random()*44);for(let r=this.sparks.length-1;r>=0;r--){let l=this.sparks[r];l.x+=l.vx*t,l.y+=l.vy*t,l.vx*=Math.exp(-t*1.4),l.vy*=Math.exp(-t*1.4),l.life-=t*1.35,l.life<=0&&this.sparks.splice(r,1)}for(let r=this.rings.length-1;r>=0;r--){let l=this.rings[r];l.r+=(l.maxR-l.r)*Math.min(1,t*5.2),l.life-=t*1.65,l.life<=0&&this.rings.splice(r,1)}this.render(),this.rafId=requestAnimationFrame(i)};this.rafId=requestAnimationFrame(i)}drawDiamondStar(e,i,a,t,n){e.beginPath();for(let s=0;s<8;s++){let r=s%2===0?t:n,l=s*Math.PI/4,c=i+Math.cos(l)*r,d=a+Math.sin(l)*r;s===0?e.moveTo(c,d):e.lineTo(c,d)}e.closePath()}render(){let a=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(144*a)||this.canvas.height!==Math.round(144*a))&&(this.canvas.width=Math.round(144*a),this.canvas.height=Math.round(144*a));let t=this.ctx;t.setTransform(a,0,0,a,0,0),t.clearRect(0,0,144,144);let n=qe(this.currentPct),s=pe(this.currentPct/100,0,1),r=this.currentPct>=80,l=this.currentPct>=60,c=Math.sin(this.phase*.65)*2.4+this.pointerNormX*5.2,d=this.pointerNormY*3.2,h=.5+.5*Math.sin(this.phase*1.15),p=72+this.pointerNormX*1.6,u=17+d*.35,f=27,y=104,m=117,v=104,x=72,b=120,k=72+this.pointerNormX*3.2,S=89+d*.5,L=()=>{t.beginPath(),t.moveTo(p,u),t.lineTo(m,v),t.lineTo(x,b),t.lineTo(f,y),t.closePath()};t.save();let N=54+h*5+this.hoverBoost*8,B=t.createRadialGradient(72,74,6,72,74,N),F=Ti(n.mid),Y=this.isDark?(r?.28:.2)+this.hoverBoost*.1+h*.05:(r?.2:.14)+this.hoverBoost*.08+h*.04;B.addColorStop(0,`rgba(${F[0]},${F[1]},${F[2]},${Y.toFixed(3)})`),B.addColorStop(.55,`rgba(139,92,246,${(Y*.42).toFixed(3)})`),B.addColorStop(1,"rgba(56,189,248,0)"),t.fillStyle=B,t.beginPath(),t.arc(72,74,N,0,Math.PI*2),t.fill();let E=t.createRadialGradient(72+c*.4,129,4,72+c*.4,129,42);E.addColorStop(0,`rgba(${F[0]},${F[1]},${F[2]},${this.isDark?.34:.24})`),E.addColorStop(.6,this.isDark?"rgba(15,23,42,0.32)":"rgba(15,23,42,0.10)"),E.addColorStop(1,"rgba(15,23,42,0)"),t.fillStyle=E,t.beginPath(),t.ellipse(72+c*.4,129,40,8,0,0,Math.PI*2),t.fill(),t.restore();let I=-.22+Math.sin(this.phase*.42)*.035+this.pointerNormY*.04,T=g=>{t.save(),t.translate(72,80),t.rotate(I),t.beginPath(),g?t.ellipse(0,0,58,19,0,0,Math.PI):t.ellipse(0,0,58,19,0,Math.PI,Math.PI*2),t.strokeStyle=this.isDark?`rgba(148,187,255,${g?.42:.2})`:`rgba(71,85,105,${g?.32:.16})`,t.lineWidth=g?1.55:1.15,t.setLineDash([4.5,4]),t.lineDashOffset=-this.phase*6.5,t.stroke(),t.setLineDash([]),t.beginPath(),g?t.ellipse(0,0,48,13.5,0,.1,Math.PI-.1):t.ellipse(0,0,48,13.5,0,Math.PI+.1,Math.PI*2-.1),t.strokeStyle=this.isDark?`rgba(${F[0]},${F[1]},${F[2]},${g?.3:.14})`:`rgba(${F[0]},${F[1]},${F[2]},${g?.26:.12})`,t.lineWidth=.9,t.stroke();let M=[{ang:this.phase*.85,rx:58,ry:19,col:"#38bdf8",r:2.3},{ang:this.phase*.85+Math.PI*.72,rx:58,ry:19,col:"#a78bfa",r:2},{ang:-this.phase*.62+1.4,rx:48,ry:13.5,col:n.light,r:1.8}];for(let $ of M){let R=Math.sin($.ang);if(R>=0!==g)continue;let H=Math.cos($.ang)*$.rx,J=R*$.ry;for(let X=1;X<=3;X++){let re=$.ang-($.rx===58?.11:-.11)*X,Z=Math.cos(re)*$.rx,ue=Math.sin(re)*$.ry;t.fillStyle=$.col,t.globalAlpha=(g?.36:.18)*(1-X*.26),t.beginPath(),t.arc(Z,ue,Math.max(.7,$.r-X*.45),0,Math.PI*2),t.fill()}t.globalAlpha=g?.95:.48,t.fillStyle=$.col,t.beginPath(),t.arc(H,J,$.r+this.hoverBoost*.45,0,Math.PI*2),t.fill()}t.restore()};T(!1);let C=48,A=63,G=56,q=78,W=pe(.68+this.hoverBoost*.24+h*.08,.5,.98);t.save(),t.lineCap="round";let _=6,Q=74+c*.36,ie=t.createLinearGradient(_,Q,C,A);ie.addColorStop(0,this.isDark?"rgba(226,232,240,0.08)":"rgba(51,65,85,0.08)"),ie.addColorStop(.6,this.isDark?"rgba(226,232,240,0.52)":"rgba(51,65,85,0.42)"),ie.addColorStop(1,this.isDark?"rgba(255,255,255,0.92)":"rgba(15,23,42,0.72)"),t.strokeStyle=ie,t.lineWidth=5.4,t.globalAlpha=.28+this.hoverBoost*.16,t.beginPath(),t.moveTo(_,Q),t.lineTo(C,A),t.stroke(),t.lineWidth=2.1+this.hoverBoost*.45,t.globalAlpha=.85,t.beginPath(),t.moveTo(_,Q),t.lineTo(C,A),t.stroke();let be=this.phase*.42%1,oe=_+(C-_)*be,Se=Q+(A-Q)*be;t.fillStyle=this.isDark?"#ffffff":"#0ea5e9",t.globalAlpha=Math.sin(be*Math.PI)*.9,t.beginPath(),t.arc(oe,Se,2,0,Math.PI*2),t.fill();let He=39-c*.55,Ke=93+c*.65,se=t.createLinearGradient(96,65,138,66);se.addColorStop(0,`rgba(255,255,255,${this.isDark?.2:.16})`),se.addColorStop(.35,`rgba(56,189,248,${this.isDark?.16:.13})`),se.addColorStop(.7,`rgba(167,139,250,${this.isDark?.11:.09})`),se.addColorStop(1,"rgba(52,211,153,0)"),t.fillStyle=se,t.globalAlpha=.72+this.hoverBoost*.28,t.beginPath(),t.moveTo(93,G),t.lineTo(138,He),t.lineTo(138,Ke),t.lineTo(100,q),t.closePath(),t.fill();let ge=[{sx:92,sy:57,ey:41-c*.62,col:"#fb7185",w:1.75},{sx:94,sy:61,ey:53-c*.3,col:"#fbbf24",w:1.9},{sx:96,sy:66,ey:66+c*.05,col:"#34d399",w:2.05},{sx:98,sy:71,ey:79+c*.35,col:"#38bdf8",w:2},{sx:100,sy:76,ey:91+c*.65,col:"#a78bfa",w:1.8}];for(let g=0;g<ge.length;g++){let M=ge[g],$=t.createLinearGradient(M.sx,M.sy,138,M.ey);$.addColorStop(0,M.col),$.addColorStop(.75,M.col),$.addColorStop(1,"rgba(255,255,255,0)"),t.strokeStyle=$,t.globalAlpha=W*(.86+.14*Math.sin(this.phase*1.3+g*.9)),t.lineWidth=M.w+this.hoverBoost*.65,t.beginPath(),t.moveTo(M.sx,M.sy),t.lineTo(138,M.ey),t.stroke();let R=(this.phase*.34+g*.21)%1,P=M.sx+(136-M.sx)*R,H=M.sy+(M.ey-M.sy)*R;t.fillStyle=M.col,t.globalAlpha=Math.sin(R*Math.PI)*(.72+this.hoverBoost*.22),t.beginPath(),t.arc(P,H,1.35+g%2*.35,0,Math.PI*2),t.fill()}t.restore(),t.save(),L();let ne=t.createLinearGradient(f,u,m,b);this.isDark?(ne.addColorStop(0,"rgba(186, 230, 253, 0.19)"),ne.addColorStop(.45,"rgba(167, 139, 250, 0.13)"),ne.addColorStop(1,"rgba(15, 23, 42, 0.62)")):(ne.addColorStop(0,"rgba(255, 255, 255, 0.94)"),ne.addColorStop(.48,"rgba(224, 242, 254, 0.66)"),ne.addColorStop(1,"rgba(226, 232, 240, 0.78)")),t.fillStyle=ne,t.fill(),t.clip();let Ae=t.createLinearGradient(C,A,100,66);Ae.addColorStop(0,this.isDark?"rgba(255,255,255,0.45)":"rgba(255,255,255,0.75)"),Ae.addColorStop(.55,"rgba(125,211,252,0.22)"),Ae.addColorStop(1,"rgba(196,181,253,0.16)"),t.fillStyle=Ae,t.beginPath(),t.moveTo(C-2,A),t.lineTo(95,G-2),t.lineTo(103,q+2),t.closePath(),t.fill();let Ee=b-s*(b-21),Be=Math.sin(Math.min(1,s*2.5)*Math.PI*.5),Ie=this.animated?(1.8+this.energy*2.2)*Be:.7*Be;if(s>.004){t.beginPath(),t.moveTo(22,b+8);for(let P=22;P<=122;P+=4){let H=Ee-1.2+Math.sin(P*.075+this.phase*.85+1.5)*Ie*.85;t.lineTo(P,H)}t.lineTo(122,b+8),t.closePath(),t.fillStyle=n.light,t.globalAlpha=.42,t.fill(),t.globalAlpha=.9;let g=t.createLinearGradient(72,Ee-6,72,b);g.addColorStop(0,n.light),g.addColorStop(.42,n.mid),g.addColorStop(1,n.deep),t.beginPath(),t.moveTo(22,b+8);let M=[];for(let P=22;P<=122;P+=4){let H=Ee+Math.sin(P*.088+this.phase+this.pointerNormX*1.7)*Ie+Math.cos(P*.045-this.phase*.6)*Ie*.28;t.lineTo(P,H),M.push([P,H])}t.lineTo(122,b+8),t.closePath(),t.fillStyle=g,t.fill(),t.save(),t.globalAlpha=this.isDark?.24:.28;let $=72+Math.sin(this.phase*.9)*14,R=t.createLinearGradient($-18,Ee,$+18,b);if(R.addColorStop(0,"rgba(255,255,255,0.65)"),R.addColorStop(.5,"rgba(255,255,255,0.12)"),R.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=R,t.beginPath(),t.moveTo($-10,Ee),t.lineTo($+8,Ee),t.lineTo($+22,b),t.lineTo($-18,b),t.closePath(),t.fill(),t.restore(),M.length>1){t.save(),t.beginPath(),t.moveTo(M[0][0],M[0][1]);for(let P=1;P<M.length;P++)t.lineTo(M[P][0],M[P][1]);t.strokeStyle="rgba(255,255,255,0.82)",t.lineWidth=1.45,t.stroke(),t.restore()}for(let P of this.bubbles){if(P.y<Ee+4)continue;let H=P.x+Math.sin(P.wobble)*2.2,J=pe((P.y-Ee)/14,0,1);t.save(),t.globalAlpha=P.alpha*J,t.fillStyle="#ffffff",t.beginPath(),t.arc(H,P.y,P.r,0,Math.PI*2),t.fill(),t.restore()}}t.globalAlpha=1;let Oe=t.createLinearGradient(f,u,k,S);Oe.addColorStop(0,"rgba(255,255,255,0.28)"),Oe.addColorStop(.5,"rgba(125,211,252,0.14)"),Oe.addColorStop(1,"rgba(56,189,248,0.04)"),t.fillStyle=Oe,t.beginPath(),t.moveTo(p,u),t.lineTo(f,y),t.lineTo(k,S),t.closePath(),t.fill();let nt=t.createLinearGradient(k,u,m,v);nt.addColorStop(0,"rgba(196,181,253,0.14)"),nt.addColorStop(1,this.isDark?"rgba(15,23,42,0.28)":"rgba(99,102,241,0.10)"),t.fillStyle=nt,t.beginPath(),t.moveTo(p,u),t.lineTo(m,v),t.lineTo(k,S),t.closePath(),t.fill();let rt=t.createLinearGradient(f,S,m,b);rt.addColorStop(0,"rgba(52,211,153,0.18)"),rt.addColorStop(.5,"rgba(255,255,255,0.12)"),rt.addColorStop(1,"rgba(56,189,248,0.16)"),t.fillStyle=rt,t.beginPath(),t.moveTo(f,y),t.lineTo(k,S),t.lineTo(m,v),t.lineTo(x,b),t.closePath(),t.fill();let kt=this.phase*.22%2.4-.6,Ye=this.hoverBoost>.2?.5+this.pointerNormX*.36:kt;if(Ye>-.35&&Ye<1.35){let g=24+Ye*96,M=t.createLinearGradient(g-18,16,g+18,118);M.addColorStop(0,"rgba(255,255,255,0)"),M.addColorStop(.48,`rgba(255,255,255,${this.isDark?.22:.38})`),M.addColorStop(.52,`rgba(255,255,255,${this.isDark?.3:.48})`),M.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=M,t.fillRect(20,14,108,112)}t.restore(),t.save(),(r||l)&&(L(),t.strokeStyle=r?`rgba(244,63,94,${(.32+h*.34).toFixed(3)})`:`rgba(245,158,11,${(.22+h*.22).toFixed(3)})`,t.lineWidth=r?4.4:3.2,t.lineJoin="round",t.stroke()),L();let Ze=t.createLinearGradient(f,u,m,b);this.isDark?(Ze.addColorStop(0,"rgba(224,242,254,0.88)"),Ze.addColorStop(.5,"rgba(167,139,250,0.68)"),Ze.addColorStop(1,"rgba(94,234,212,0.75)")):(Ze.addColorStop(0,"rgba(30,41,59,0.58)"),Ze.addColorStop(.5,"rgba(79,70,229,0.52)"),Ze.addColorStop(1,"rgba(13,148,136,0.58)")),t.strokeStyle=Ze,t.lineWidth=2,t.lineJoin="round",t.stroke(),t.lineCap="round",t.strokeStyle=this.isDark?"rgba(255,255,255,0.72)":"rgba(255,255,255,0.88)",t.lineWidth=1.5,t.beginPath(),t.moveTo(p,u+1.5),t.lineTo(k,S),t.stroke(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.28)":"rgba(15,23,42,0.18)",t.lineWidth=1.05,t.beginPath(),t.moveTo(f+1.5,y-.5),t.lineTo(k,S),t.lineTo(m-1.5,v-.5),t.moveTo(k,S),t.lineTo(x,b-1.5),t.stroke();let D=2.6+h*.7+this.hoverBoost*.8,V=t.createRadialGradient(C,A,.5,C,A,D*2.4);V.addColorStop(0,"#ffffff"),V.addColorStop(.5,"rgba(125,211,252,0.55)"),V.addColorStop(1,"rgba(125,211,252,0)"),t.fillStyle=V,t.beginPath(),t.arc(C,A,D*2.4,0,Math.PI*2),t.fill();let te=6.2+h*1.4+this.hoverBoost*1.8,ve=1.7+this.hoverBoost*.35,Te=t.createRadialGradient(p,u,.5,p,u,te*1.4);Te.addColorStop(0,"#ffffff"),Te.addColorStop(.45,"rgba(125,211,252,0.62)"),Te.addColorStop(1,"rgba(125,211,252,0)"),t.fillStyle=Te,t.beginPath(),t.arc(p,u,te*1.4,0,Math.PI*2),t.fill(),t.fillStyle="#ffffff",this.drawDiamondStar(t,p,u,te,ve),t.fill(),t.restore(),T(!0),t.save();let De=`${Math.round(this.currentPct)}%`;t.font='800 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';let St=t.measureText(De).width,lt=Math.max(46,St+16),st=23,ze=72-lt/2,w=72-st/2+6;t.fillStyle=this.isDark?"rgba(12, 16, 28, 0.84)":"rgba(255, 255, 255, 0.92)",t.shadowColor=this.isDark?"rgba(2, 6, 23, 0.55)":"rgba(15, 23, 42, 0.14)",t.shadowBlur=8,t.shadowOffsetY=2,t.beginPath(),t.roundRect(ze,w,lt,st,11.5),t.fill(),t.shadowBlur=0,t.shadowOffsetY=0,t.strokeStyle=r?"rgba(244, 63, 94, 0.65)":l?"rgba(245, 158, 11, 0.55)":this.isDark?"rgba(125, 211, 252, 0.42)":"rgba(15, 23, 42, 0.16)",t.lineWidth=1.15,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(De,72,w+st/2+.5),t.restore();for(let g of this.rings)t.save(),t.globalAlpha=pe(g.life*.72,0,1),t.strokeStyle=g.color,t.lineWidth=1.6,t.beginPath(),t.arc(g.x,g.y,g.r,0,Math.PI*2),t.stroke(),t.restore();for(let g of this.sparks)t.save(),t.globalAlpha=pe(g.life,0,1),t.fillStyle=g.color,g.diamond?(this.drawDiamondStar(t,g.x,g.y,g.r*1.9,g.r*.6),t.fill()):(t.beginPath(),t.arc(g.x,g.y,g.r,0,Math.PI*2),t.fill()),t.restore()}};function xo(o){let e=pe(o.pct,0,100),i=12,a=Math.round(e/100*i),t=qe(e),n=o.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-prism-wrap" title="12 \u8282\u540C\u8272\u7CFB\u5149\u8C31\u9636\u68AF\u6301\u7EED\u5145\u80FD\u67F1">
      <div class="cviz-prism-col">${Array.from({length:i},(r,l)=>{let c=i-1-l,d=c<a,h=d&&c===a-1,p=i>1?c/(i-1):.5,u=Ai(t,p),f=(c*.13).toFixed(2),y=d?`background:linear-gradient(90deg, ${u}, ${Ci(u,t.rim,.25)});box-shadow:inset 0 1px 0 rgba(255,255,255,0.42)${h?`, 0 0 9px ${t.mid}`:""};${o.animated?`animation-delay:${f}s;`:""}`:`background:${n};`;return`<div class="${d?h&&o.animated?"cviz-prism-seg is-top-glow":o.animated?"cviz-prism-seg is-charge":"cviz-prism-seg":"cviz-prism-seg"}" style="${y}"></div>`}).join("")}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${t.accent};">${Math.round(e)}%</span>
        <span>0%</span>
      </div>
    </div>
  `}function wo(o){let e=pe(o.pct,0,100),i=pe(o.cacheHitRate,0,100),a=qe(e),t=64,n=64,s=49,r=35,l=2*Math.PI*s,c=2*Math.PI*r,d=o.isDark?"rgba(255,255,255,0.09)":"rgba(15,23,42,0.08)",h=o.isDark?"#f8fafc":"#0f172a",p=o.isDark?"#989fae":"#64748b",u="",f=o.categories;if(f.length>0&&o.maxTokens>0){let x=0,b=f.filter(k=>k.tokens>0);u=b.map((k,S)=>{let L=pe(k.tokens/o.maxTokens,0,1-x);if(L<=.003)return"";let N=Math.max(2,L*l-(b.length>1?1.8:0)),B=-x*l;x+=L;let F=b.length>1?S/(b.length-1):.5,Y=Ai(a,.15+F*.75);return`<circle cx="${t}" cy="${n}" r="${s}" fill="none" stroke="${Y}" stroke-width="8.5" stroke-dasharray="${N.toFixed(2)} ${(l-N).toFixed(2)}" stroke-dashoffset="${B.toFixed(2)}" transform="rotate(-90 ${t} ${n})"><title>${ca(k.label)}: ${da(k.tokens)} (${k.percent}%)</title></circle>`}).join("")}else if(e>0){let x=e/100*l;u=`<circle cx="${t}" cy="${n}" r="${s}" fill="none" stroke="${a.mid}" stroke-width="8.5" stroke-linecap="round" stroke-dasharray="${x.toFixed(2)} ${(l-x).toFixed(2)}" transform="rotate(-90 ${t} ${n})" />`}let y=i/100*c,m=e/100*360,v=Mt(t,n,s,m);return`
    <svg class="cviz-svg" viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="${t}" cy="${n}" r="${s}" fill="none" stroke="${d}" stroke-width="8.5" />
      ${u}
      ${o.animated?`<g class="cviz-orbit-spin" style="transform-origin:${t}px ${n}px;">
               <circle cx="${t}" cy="${n}" r="${s}" fill="none" stroke="${a.rim}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="22 ${(l-22).toFixed(1)}" opacity="0.62" />
             </g>`:""}
      ${e>1&&o.animated?`<circle class="cviz-knob-ping" cx="${v.x.toFixed(1)}" cy="${v.y.toFixed(1)}" r="4.5" fill="none" stroke="${a.light}" stroke-width="1.4" />`:""}
      <circle cx="${t}" cy="${n}" r="${r}" fill="none" stroke="${d}" stroke-width="5.5" />
      ${i>0?`<circle class="${o.animated?"cviz-ring-breathe":""}" cx="${t}" cy="${n}" r="${r}" fill="none" stroke="${a.light}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${y.toFixed(2)} ${(c-y).toFixed(2)}" transform="rotate(-90 ${t} ${n})" opacity="0.72" />`:""}
      <text x="${t}" y="${n-1}" text-anchor="middle" fill="${h}" font-size="17" font-weight="700">${Math.round(e)}%</text>
      <text x="${t}" y="${n+14}" text-anchor="middle" fill="${a.accent}" font-size="9" font-weight="600">\u7F13\u5B58 ${Math.round(i)}%</text>
      <text x="${t}" y="${n+25}" text-anchor="middle" fill="${p}" font-size="8">\u5916\u5360 / \u5185\u7F13</text>
    </svg>
  `}var qt=class{constructor(e,i="prism"){this.container=e;this.style=i}style;brandPrism=null;vial=null;orb=null;hourglass=null;lastData=null;getStyle(){return this.style}setStyle(e,i){e!==this.style&&(this.teardownActive(),this.style=e);let a=i??this.lastData;a&&this.update(a)}update(e){if(this.lastData=e,this.style==="prism"){if(!this.brandPrism){this.container.innerHTML='<canvas class="cviz-prism-canvas" title="\u79FB\u52A8\u9F20\u6807\u504F\u6298\u68F1\u955C\u5149\u8C31\uFF0C\u70B9\u51FB\u8FF8\u53D1\u6298\u5C04\u661F\u5C18"></canvas>';let i=this.container.querySelector("canvas");i&&(this.brandPrism=new Li(i,e.isDark))}this.brandPrism?.update(e.pct,e.isDark,e.animated);return}if(this.style==="vial"){if(this.vial)this.vial.setTheme(e.isDark);else{this.container.innerHTML='<canvas class="cviz-vial-canvas" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>';let i=this.container.querySelector("canvas");i&&(this.vial=new Dt(i,{isDark:e.isDark}))}this.vial?.setPercent(e.pct,e.animated);return}if(this.style==="orb"){if(!this.orb){this.container.innerHTML='<canvas class="cviz-orb-canvas" title="\u79FB\u52A8\u9F20\u6807\u6643\u52A8\u6C34\u6676\u7403\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6D41\u4F53\u6CE2"></canvas>';let i=this.container.querySelector("canvas");i&&(this.orb=new Ei(i,e.isDark))}this.orb?.update(e.pct,e.isDark,e.animated);return}if(this.style==="hourglass"){if(!this.hourglass){this.container.innerHTML='<canvas class="cviz-hg-canvas" style="cursor:pointer;" title="\u79FB\u52A8\u9F20\u6807\u52A0\u901F\u5E76\u504F\u6298\u6D41\u6C99\uFF0C\u70B9\u51FB\u6FC0\u53D1\u6D41\u6C99\u661F\u7206"></canvas>';let i=this.container.querySelector("canvas");i&&(this.hourglass=new Pi(i,e.isDark))}this.hourglass?.update(e.pct,e.isDark,e.animated);return}this.teardownActive(),this.style==="grid"?this.container.innerHTML=vo(e):this.style==="gauge"?this.container.innerHTML=yo(e):this.style==="bars"?this.container.innerHTML=xo(e):this.style==="rings"&&(this.container.innerHTML=wo(e))}destroy(){this.teardownActive(),this.container.innerHTML=""}teardownActive(){this.brandPrism&&(this.brandPrism.destroy(),this.brandPrism=null),this.vial&&(this.vial.destroy(),this.vial=null),this.orb&&(this.orb.destroy(),this.orb=null),this.hourglass&&(this.hourglass.destroy(),this.hourglass=null)}};function ha(o){let e=o?"#989fae":"#64748b",i=o?"rgba(255,255,255,0.08)":"rgba(148,163,184,0.22)";return`
    .cviz-stage {
      width: 122px;
      height: 122px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    canvas.cviz-prism-canvas { width: 122px; height: 122px; display: block; }
    canvas.cviz-vial-canvas { width: 62px; height: 114px; display: block; }
    canvas.cviz-orb-canvas { width: 112px; height: 112px; display: block; }
    canvas.cviz-hg-canvas { width: 108px; height: 114px; display: block; }
    .cviz-svg { width: 112px; height: 112px; display: block; overflow: visible; }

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
      border: 1px solid ${i};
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
      border: 1px solid ${i};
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
    .cviz-grid-cell {
      transition: transform 140ms ease, filter 140ms ease;
    }
    .cviz-grid-cell:hover {
      transform: scale(1.38);
      filter: brightness(1.32);
      z-index: 2;
    }
    .cviz-prism-seg {
      transition: transform 140ms ease, filter 140ms ease;
    }
    .cviz-prism-seg:hover {
      transform: scaleX(1.09);
      filter: brightness(1.26);
    }
    .cviz-svg-gauge, .cviz-svg-rings {
      transition: transform 200ms ease, filter 200ms ease;
      cursor: pointer;
    }
    .cviz-svg-gauge:hover, .cviz-svg-rings:hover {
      transform: scale(1.035);
      filter: drop-shadow(0 0 10px rgba(56, 189, 248, 0.28));
    }
  `}var Fe=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],Wt=[{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Gemini 4 Neon",familyKey:"neon",matchRegex:/gemini.*neon|\bneon\b/i,excludeRegex:/orchestrator/i},{symbol:"C",tone:"violet",color:"#8b5cf6",accent:"#c4b5fd",displayName:"Gemini 4 Carbon",familyKey:"carbon",matchRegex:/gemini.*carbon|\bcarbon\b/i,excludeRegex:/orchestrator/i},{symbol:"Ar",tone:"mint",color:"#14b8a6",accent:"#5eead4",displayName:"Gemini 4 Argon",familyKey:"argon",matchRegex:/gemini.*argon|\bargon\b/i,excludeRegex:/orchestrator/i},{symbol:"H",tone:"sky",color:"#38bdf8",accent:"#7dd3fc",displayName:"Gemini 4 Hydrogen",familyKey:"hydrogen",matchRegex:/gemini.*hydrogen|\bhydrogen\b|flash[-_\s]?lite/i,excludeRegex:/orchestrator/i},{symbol:"F",tone:"sky",color:"#06b6d4",accent:"#67e8f9",displayName:"Gemini 3.8 Flash",familyKey:"flash",matchRegex:/\bflash\b/i,excludeRegex:/lite/i},{symbol:"O",tone:"amber",color:"#f59e0b",accent:"#fde68a",displayName:"Orchestrator \u7F16\u6392\u5668",familyKey:"orchestrator",matchRegex:/orchestrator/i},{symbol:"Kr",tone:"violet",color:"#a855f7",accent:"#d8b4fe",displayName:"Claude Opus",familyKey:"opus",matchRegex:/claude.*opus|\bopus\b/i},{symbol:"Si",tone:"mint",color:"#10b981",accent:"#6ee7b7",displayName:"Claude Sonnet",familyKey:"sonnet",matchRegex:/claude.*sonnet|\bsonnet\b/i},{symbol:"Xe",tone:"amber",color:"#eab308",accent:"#fef08a",displayName:"GPT-OSS / \u7B2C\u4E09\u65B9",familyKey:"gpt",matchRegex:/gpt|o3|o4|oss/i}],dt={He:{heat:"low",label:"\u6781\u901F\u51B7\u5374 \xB7 \u5207\u81F3 Low"},N:{heat:"low",label:"\u8F7B\u76C8\u60F0\u5316 \xB7 \u5207\u81F3 Low"},B:{heat:"medium",label:"\u7A33\u6001\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Mg:{heat:"medium",label:"\u5E73\u8861\u50AC\u5316 \xB7 \u5207\u81F3 Medium"},Al:{heat:"medium",label:"\u65E5\u5E38\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Ti:{heat:"high",label:"\u9AD8\u5F3A\u589E\u538B \xB7 \u5207\u81F3 High"},Fe:{heat:"high",label:"\u6DF1\u5EA6\u50AC\u5316 \xB7 \u5207\u81F3 High"},Co:{heat:"high",label:"\u84DD\u7130\u63A8\u7406 \xB7 \u5207\u81F3 High"},Au:{heat:"high",label:"\u9AD8\u9636\u7194\u70BC \xB7 \u5207\u81F3 High"},Pt:{heat:"xhigh",label:"\u8D85\u9891\u50AC\u5316 \xB7 \u5207\u81F3 Extra High"},W:{heat:"xhigh",label:"\u6781\u6E29\u805A\u7126 \xB7 \u5207\u81F3 Extra High"},Ir:{heat:"xhigh",label:"\u6781\u9650\u63A8\u5BFC \xB7 \u5207\u81F3 Extra High"}},Yt=["Ge","Cu","Zn","Ag","Sn","Ga","Zr","Nb"],Hi=new Set(Wt.map(o=>o.symbol)),Ri=new Map(Wt.map(o=>[o.symbol,o])),Bi=new Set(["Li","Na","K","Rb","Cs","Fr"]),Ii=new Set(["F","Cl","Br","I","At","Ts"]),ko=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),pa=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),ua=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),Mo=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function $o(o){return pa.has(o)?"radioactive":Hi.has(o)?"core":Bi.has(o)?"alkali":Ii.has(o)?"halogen":ko.has(o)?"noble":ua.has(o)?"metal":"other"}var Ct=Mo.map(([o,e,i,a,t,n,s,r,l])=>({z:o,symbol:e,zhName:i,enName:a,mass:t,row:n,col:s,family:$o(e),familyLabel:r,intro:l,radioactive:pa.has(e),heavy:ua.has(e)}));var Re=["low","medium","high","xhigh"],Fi=6,So=[{left:"6%",top:"32%",size:1.5,delay:"-0.2s",dur:"2.4s",dx:12,dy:-1.4},{left:"12%",top:"66%",size:2.2,delay:"-1.1s",dur:"2.9s",dx:15,dy:1.4,bright:!0},{left:"18%",top:"42%",size:1.3,delay:"-0.6s",dur:"2.1s",dx:11,dy:-1.1},{left:"24%",top:"60%",size:1.8,delay:"-1.6s",dur:"2.6s",dx:16,dy:1.3},{left:"30%",top:"34%",size:2.3,delay:"-0.4s",dur:"3.1s",dx:14,dy:-1.5,bright:!0},{left:"37%",top:"66%",size:1.5,delay:"-1.3s",dur:"2.2s",dx:13,dy:1.2},{left:"43%",top:"46%",size:1.9,delay:"-0.9s",dur:"2.7s",dx:15,dy:-1.3},{left:"49%",top:"56%",size:1.5,delay:"-1.8s",dur:"2.3s",dx:16,dy:1.4},{left:"56%",top:"36%",size:2.3,delay:"-0.5s",dur:"3.0s",dx:15,dy:-1.4,bright:!0},{left:"62%",top:"64%",size:1.6,delay:"-1.4s",dur:"2.5s",dx:13,dy:1.2},{left:"68%",top:"42%",size:2,delay:"-0.3s",dur:"2.8s",dx:14,dy:-1.3},{left:"74%",top:"58%",size:1.4,delay:"-1.2s",dur:"2.2s",dx:12,dy:1.1},{left:"80%",top:"38%",size:2.4,delay:"-0.8s",dur:"3.1s",dx:13,dy:-1.4,bright:!0},{left:"86%",top:"62%",size:1.6,delay:"-1.5s",dur:"2.5s",dx:11,dy:1.2},{left:"91%",top:"46%",size:1.5,delay:"-0.7s",dur:"2.3s",dx:10,dy:-1},{left:"95%",top:"54%",size:2,delay:"-1.9s",dur:"2.7s",dx:9,dy:1,bright:!0}],ma={low:{title:"Low",short:"Low",badge:"\u6781\u901F\u4F4E\u5EF6\u8FDF"},medium:{title:"Medium",short:"Med",badge:"\u5747\u8861\u65E5\u5E38"},high:{title:"High",short:"High",badge:"\u6DF1\u5EA6\u63A8\u7406"},xhigh:{title:"Extra High",short:"XHigh",badge:"\u6781\u9650\u661F\u4E91"}};function _i(o){return/\bxhigh\b|extra\s*high|\bmax\b/i.test(o)?"xhigh":/(?<!extra\s)\bhigh\b/i.test(o)?"high":/\bmedium\b|\bmed\b/i.test(o)?"medium":/\blow\b|minimal/i.test(o)?"low":null}function Oi(o){return o.replace(/\((?:extra\s*high|xhigh|high|medium|med|low|minimal|max)\)/gi,"").replace(/\b(?:extra\s*high|xhigh|high|medium|low)\b/gi,"").replace(/\s+/g," ").trim()}function Ne(o){return String(o).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}var Vt=class{constructor(e,i){this.callbacks=i;this.actionLabel=i?.actionLabel||"\u5207\u6362";let a=i?.modeHint||"\u70B9\u53D1\u5149\u683C\u9009\u6A21\u578B \xB7 \u53CC\u51FB\u79D2\u5207 \xB7 \u6295\u91D1\u5C5E/\u70B9\u6863\u5207\u601D\u8003";e.innerHTML=`
      <div class="mlab-panel" data-heat="medium" data-stability="calm">
        <div class="mlab-top-progress" aria-hidden="true">
          <div class="mlab-top-progress-fill"></div>
        </div>
        <div class="mlab-top-bar">
          <div class="mlab-top-left">
            <span class="mlab-sparkle" aria-hidden="true">\u2726</span>
            <span class="mlab-cur-pill" title="\u5F53\u524D\u751F\u6548\u6A21\u578B">
              <span class="mlab-cur-sym">Ne</span>
              <span class="mlab-cur-name">Model Lab</span>
            </span>
            <span class="mlab-stability-pill is-calm">\u7A33\u5B9A</span>
          </div>
          <div class="mlab-top-right">
            <span class="mlab-top-tip">${Ne(a)}</span>
            ${i?.onClose?'<button type="button" class="mlab-close-btn" title="\u6536\u8D77">\xD7</button>':""}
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
              <div class="mlab-target-preview" title="\u70B9\u51FB\u53F3\u4E0B\u89D2\u6309\u94AE\u7ACB\u5373\u5E94\u7528\u8BE5\u6A21\u578B\u4E0E\u601D\u8003\u7B49\u7EA7"></div>
              <div class="mlab-utility-group">
                <button type="button" class="mlab-chaos-btn" title="\u968F\u673A\u6295\u5165 6 \u9897\u4E0D\u7A33\u5B9A\u5143\u7D20\u89E6\u53D1\u70B8\u7089\u5F69\u86CB">\u4E71\u914D</button>
                <span class="mlab-utility-sep" aria-hidden="true"></span>
                <button type="button" class="mlab-clear-btn" title="\u6E05\u7A7A\u914D\u65B9\u69FD">\u6E05\u7A7A</button>
              </div>
            </div>
            <div class="mlab-heat-row">
              <div class="mlab-effort-deck" data-heat="medium" data-fx-paused="false">
                <span class="mlab-effort-bolt" aria-hidden="true">
                  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9.4 1.6L3.6 9h4.1l-1.1 5.4L12.4 7H8.3l1.1-5.4z"/>
                  </svg>
                </span>
                <div class="mlab-codex-slider" data-heat="medium" style="--slider-ratio:0.3333;--slider-progress:33.33%;">
                  <div class="mlab-codex-aura" aria-hidden="true"></div>
                  <div class="mlab-codex-track" aria-hidden="true">
                    <div class="mlab-codex-fill">
                      <div class="mlab-codex-aurora"></div>
                      <div class="mlab-codex-stream"></div>
                      <div class="mlab-codex-flow"></div>
                      <div class="mlab-codex-flow mlab-codex-flow-b"></div>
                      <div class="mlab-codex-stars">
                        ${So.map(n=>`<span class="mlab-codex-star${n.bright?" is-bright":""}" style="left:${n.left};top:${n.top};width:${n.size}px;height:${n.size}px;--sd:${n.delay};--st:${n.dur};--sx:${n.dx}px;--sy:${n.dy}px;"></span>`).join("")}
                      </div>
                    </div>
                    <div class="mlab-codex-dots">
                      ${Fe.map((n,s)=>`<span class="mlab-codex-dot${s<=1?" is-passed":""}${n.id==="medium"?" is-active":""}" data-heat="${n.id}" style="--stop-ratio:${(s/(Fe.length-1)).toFixed(4)};"></span>`).join("")}
                    </div>
                    <div class="mlab-codex-thumb">
                      <span class="mlab-codex-thumb-ring"></span>
                    </div>
                  </div>
                  <input
                    type="range"
                    class="mlab-effort-range"
                    min="0"
                    max="${Fe.length-1}"
                    step="1"
                    value="1"
                    aria-label="\u601D\u8003\u7B49\u7EA7"
                    aria-valuetext="Medium\uFF1A\u5747\u8861\u65E5\u5E38\u601D\u8003"
                  />
                </div>
                <button type="button" class="mlab-effort-name" title="\u70B9\u51FB\u5FAA\u73AF\u5207\u6362\u601D\u8003\u7B49\u7EA7">Med</button>
              </div>
              <div class="mlab-action-col">
                <button type="button" class="mlab-brew-btn" data-heat="medium">${Ne(this.actionLabel)}</button>
              </div>
            </div>
          </div>
        </div>

        <div class="mlab-birth-toast" hidden></div>
      </div>
    `,this.panelEl=e.querySelector(".mlab-panel"),this.topProgressEl=e.querySelector(".mlab-top-progress"),this.topProgressFillEl=e.querySelector(".mlab-top-progress-fill"),this.activeSymEl=e.querySelector(".mlab-cur-sym"),this.activeNameEl=e.querySelector(".mlab-cur-name"),this.stabilityPillEl=e.querySelector(".mlab-stability-pill"),this.recessTitleEl=e.querySelector(".mlab-recess-brand"),this.recessSubEl=e.querySelector(".mlab-recess-sub"),this.bioCardEl=e.querySelector(".mlab-bio-card"),this.switchHudEl=e.querySelector(".mlab-switch-hud"),this.slotsEl=e.querySelector(".mlab-slots-row"),this.targetPreviewEl=e.querySelector(".mlab-target-preview"),this.effortDeckEl=e.querySelector(".mlab-effort-deck"),this.effortSliderEl=e.querySelector(".mlab-codex-slider"),this.effortRangeEl=e.querySelector(".mlab-effort-range"),this.effortNameBtnEl=e.querySelector(".mlab-effort-name"),this.brewBtnEl=e.querySelector(".mlab-brew-btn"),this.toastEl=e.querySelector(".mlab-birth-toast"),this.flaskSlotEl=e.querySelector(".mlab-flask-slot");let t=e.querySelector(".mlab-flask-mount");this.flask=new Nt(t,"mlab"),this.panelEl.querySelector(".mlab-close-btn")?.addEventListener("click",()=>{this.callbacks?.onClose?.()}),this.buildGrid(),this.rebuildBindings(),this.renderSlots(),this.bindControls(),this.applyHeatUi(this.heat,!1)}quotaModels=[];hostChoices=[];currentSelectedLabel="";bindingBySymbol=new Map;slots=[];heat="medium";brewing=!1;activeBadgeSymbol="Ne";activeModelTitle="Gemini 4 Neon";flask=null;vialAnimated=!0;autoCloseTimer=null;switchRaf=null;switchGuardTimer=null;overloadTimer=null;overloadSplashTimer=null;pendingCommitOutcome=null;cellByCoord=new Map;cellBySymbol=new Map;panelEl;topProgressEl;topProgressFillEl;activeSymEl;activeNameEl;stabilityPillEl;recessTitleEl;recessSubEl;bioCardEl;switchHudEl;slotsEl;targetPreviewEl;effortDeckEl;effortSliderEl;effortRangeEl;effortNameBtnEl;brewBtnEl;toastEl;flaskSlotEl;actionLabel;setAnimated(e){this.vialAnimated=e,this.flask?.setAnimated(e),this.syncEffortFxState()}setModels(e){this.quotaModels=e,this.rebuildBindings(),this.refreshPreviewAndHeatSupport()}setActiveModelPreview(e,i,a){e&&(this.currentSelectedLabel=e,this.activeModelTitle=e),i&&(this.activeBadgeSymbol=i),(a==="low"||a==="medium"||a==="high"||a==="xhigh")&&this.applyHeatUi(a,!1),this.updateActivePill()}setHostModelChoices(e,i){if(this.hostChoices=e.filter(a=>!!a.label),i){this.currentSelectedLabel=i;let a=_i(i);a&&this.applyHeatUi(a,!1)}this.rebuildBindings(),this.syncActiveBadgeFromCurrent(),this.refreshPreviewAndHeatSupport()}destroy(){if(this.pendingCommitOutcome){let e=this.pendingCommitOutcome;this.pendingCommitOutcome=null,this.callbacks?.onModelPicked?.(e.name,e.appliedHeat,e.symbol,e.modelId)}this.stopSwitchAnim(),this.cancelAutoClose(),this.flask?.destroy();for(let e of document.querySelectorAll(".mlab-fly-drop, .mlab-boom-canvas"))e.remove()}stopSwitchAnim(){this.switchRaf!==null&&(cancelAnimationFrame(this.switchRaf),this.switchRaf=null),this.switchGuardTimer!==null&&(window.clearTimeout(this.switchGuardTimer),this.switchGuardTimer=null),this.overloadTimer!==null&&(window.clearTimeout(this.overloadTimer),this.overloadTimer=null),this.overloadSplashTimer!==null&&(window.clearTimeout(this.overloadSplashTimer),this.overloadSplashTimer=null),this.panelEl.classList.remove("is-overload-shake","is-detonating"),this.flaskSlotEl.classList.remove("is-detonating")}cancelAutoClose(){this.autoCloseTimer!==null&&(window.clearTimeout(this.autoCloseTimer),this.autoCloseTimer=null),this.panelEl.classList.remove("is-closing","is-switch-done"),!this.brewing&&!this.switchHudEl.hidden&&(this.switchHudEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.topProgressEl.classList.remove("is-active","is-done"),this.topProgressFillEl.style.width="0%",this.refreshPreviewAndHeatSupport())}lookupQuotaPct(e,i){let a=e.toLowerCase(),t=(i||"").toLowerCase(),n=this.quotaModels.find(s=>{let r=s.label.toLowerCase(),l=s.modelId.toLowerCase();return r===a||t&&l===t||r.includes(Oi(a))});return n?n.remainingPercent:null}rebuildBindings(){this.bindingBySymbol.clear();let e=this.hostChoices.length>0?this.hostChoices.map(t=>({...t,remainingPercent:t.remainingPercent??this.lookupQuotaPct(t.label,t.modelId)})):this.quotaModels.map(t=>({label:t.label,modelId:t.modelId,tagTitle:t.tagTitle,remainingPercent:t.remainingPercent})),i=new Set;for(let t of Wt){let n=e.filter(l=>{if(i.has(l))return!1;let c=`${l.label} ${l.modelId||""}`;return!(!t.matchRegex.test(c)||t.excludeRegex&&t.excludeRegex.test(c))});if(n.length===0)continue;for(let l of n)i.add(l);let s=n.map(l=>({choice:l,heat:_i(l.label),subVariant:t.symbol==="O"?l.label.match(/\(([^)]+)\)/)?.[1]?.toLowerCase():void 0})),r=Array.from(new Set(s.map(l=>l.heat).filter(l=>l!==null))).sort((l,c)=>Re.indexOf(l)-Re.indexOf(c));this.bindingBySymbol.set(t.symbol,{symbol:t.symbol,familyLabel:Oi(n[0].label)||t.displayName,tone:t.tone,color:t.color,accent:t.accent,variants:s,supportedHeats:r})}let a=e.filter(t=>!i.has(t));if(a.length>0){let t=new Map;for(let s of a){let r=Oi(s.label)||s.label,l=t.get(r)||[];l.push(s),t.set(r,l)}let n=0;for(let[s,r]of t.entries()){for(;n<Yt.length&&this.bindingBySymbol.has(Yt[n]);)n++;let l=Yt[n++];if(!l)break;let c=r.map(h=>({choice:h,heat:_i(h.label)})),d=Array.from(new Set(c.map(h=>h.heat).filter(h=>h!==null))).sort((h,p)=>Re.indexOf(h)-Re.indexOf(p));this.bindingBySymbol.set(l,{symbol:l,familyLabel:s,tone:"sky",color:"#38bdf8",accent:"#7dd3fc",variants:c,supportedHeats:d})}}this.refreshElementBadges()}syncActiveBadgeFromCurrent(){if(!this.currentSelectedLabel)return;let e=this.currentSelectedLabel.toLowerCase();for(let[i,a]of this.bindingBySymbol.entries()){let t=a.variants.find(n=>n.choice.label.toLowerCase()===e);if(t){this.activeBadgeSymbol=i,this.activeModelTitle=t.choice.label,this.updateActivePill();return}}this.activeModelTitle=this.currentSelectedLabel,this.updateActivePill()}evaluateStability(){let e=this.slots.length;if(e===0)return{unstable:!1,level:"calm",reason:"\u5C31\u7EEA"};let i=this.slots.filter(r=>r.radioactive).length,a=this.slots.filter(r=>!this.bindingBySymbol.has(r.symbol)&&!Hi.has(r.symbol)&&!dt[r.symbol]).length,t=this.slots.some(r=>Bi.has(r.symbol)),n=this.slots.some(r=>Ii.has(r.symbol)&&!this.bindingBySymbol.has(r.symbol)),s=this.heat==="high"||this.heat==="xhigh";return i>=2||i>=1&&s&&e>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:t&&(n||this.slots.some(r=>r.symbol==="Cl"||r.symbol==="Br"))?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u5364\u7D20\u5267\u70C8\u653E\u70ED"}:a>=3||e>=4&&a>=2?{unstable:!0,level:"critical",reason:"\u672A\u77E5\u6742\u8D28\u6676\u683C\u574D\u584C"}:a>=2||i===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let e=this.evaluateStability();return this.panelEl.dataset.stability=e.level,this.brewBtnEl.classList.toggle("is-danger",e.unstable),this.brewing||(this.brewBtnEl.textContent=e.unstable?"\u5F15\u7206 \u26A1":this.actionLabel),this.stabilityPillEl.className=`mlab-stability-pill is-${e.level}`,this.stabilityPillEl.textContent=e.level==="critical"?`\u26A0 ${e.reason}`:e.reason,e}buildGrid(){let e=this.panelEl.querySelector(".mlab-main-grid"),i=this.panelEl.querySelector(".mlab-f-grid");for(let a of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let t=document.createElement("div");t.className="mlab-range-marker",t.style.gridRow=String(a.row),t.style.gridColumn=String(a.col),t.textContent=a.text,e.appendChild(t)}for(let a of Ct){let t=document.createElement("button");t.type="button",t.className="mlab-cell",t.dataset.symbol=a.symbol,t.textContent=a.symbol,a.radioactive&&t.classList.add("is-radioactive"),dt[a.symbol]&&t.classList.add("is-catalyst"),a.row<=7?(t.style.gridRow=String(a.row),t.style.gridColumn=String(a.col),e.appendChild(t)):(t.style.gridRow=String(a.row-7),t.style.gridColumn=String(a.col),i.appendChild(t)),this.cellByCoord.set(`${a.row}:${a.col}`,t),this.cellBySymbol.set(a.symbol,t),t.addEventListener("mouseenter",()=>this.onHoverElement(a)),t.addEventListener("focus",()=>this.onHoverElement(a)),t.addEventListener("click",()=>this.onPickElement(a,t)),t.addEventListener("dblclick",n=>{n.preventDefault(),!(this.brewing||!this.bindingBySymbol.has(a.symbol))&&(this.slots=[a],this.renderSlots(),this.syncFlaskFromSlots(!0),this.refreshPreviewAndHeatSupport(),this.runBrew(!0))})}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.brewing||!this.switchHudEl.hidden||(this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.refreshRecessDefault())})}refreshRecessDefault(){let e=this.evaluateStability();if(e.level==="critical"){this.recessTitleEl.textContent="\u26A1 \u914D\u65B9\u5931\u7A33\u9884\u8B66",this.recessSubEl.textContent=`${e.reason} \xB7 \u70B9\u51FB\u300C\u5F15\u7206 \u26A1\u300D\u89E6\u53D1\u8FC7\u8F7D\u91CD\u7F6E`;return}let i=this.bindingBySymbol.size;this.recessTitleEl.textContent="Model Lab",this.recessSubEl.textContent=i>0?`\u5DF2\u7ED1\u5B9A ${i} \u7EC4\u771F\u5B9E\u6A21\u578B\uFF08\u5171 ${this.hostChoices.length||this.quotaModels.length} \u6863\uFF09\xB7 \u6ED1\u8FC7\u67E5\u770B\u5143\u7D20\u4E0E\u5BF9\u5E94\u6A21\u578B`:"\u9AD8\u4EAE\u5143\u7D20\u9009\u6A21\u578B \xB7 \u50AC\u5316\u5242\u6216\u4E0B\u65B9\u6863\u4F4D\u5207\u601D\u8003\u7B49\u7EA7"}refreshElementBadges(){for(let[e,i]of this.cellBySymbol.entries()){i.classList.remove("is-featured","tone-mint","tone-violet","tone-coral","tone-amber","tone-sky");let a=this.bindingBySymbol.get(e),t=Ri.get(e),n=dt[e],s=Ct.find(r=>r.symbol===e);if(i.removeAttribute("title"),a){i.classList.add("is-featured",`tone-${a.tone}`);let r=a.supportedHeats.length>0?a.supportedHeats.map(l=>l.toUpperCase()).join("/"):"\u9ED8\u8BA4";i.setAttribute("aria-label",`${s?.zhName||e} (${e}) \u2192 ${a.familyLabel} [${r}]\uFF08\u53CC\u51FB\u79D2\u5207\uFF09`)}else t&&this.hostChoices.length===0&&this.quotaModels.length===0?(i.classList.add("is-featured",`tone-${t.tone}`),i.setAttribute("aria-label",`${s?.zhName||e} (${e}) \u2192 ${t.displayName}`)):n&&s?i.setAttribute("aria-label",`${s.zhName} (${e}) \xB7 \u601D\u8003\u50AC\u5316\u5242\uFF1A${n.label}`):s&&i.setAttribute("aria-label",`#${s.z} ${s.zhName} (${s.enName})`)}this.refreshRecessDefault()}onHoverElement(e){if(this.brewing||!this.switchHudEl.hidden)return;let i=this.bindingBySymbol.get(e.symbol),a=dt[e.symbol],t=e.radioactive?"tone-radio":i?`tone-${i.tone}`:a?"tone-amber":"tone-neutral",n="";if(i){let s=i.supportedHeats.length>0?i.supportedHeats.map(c=>Fe.find(d=>d.id===c)?.shortLabel||c).join("/"):"\u6807\u51C6",r=i.variants[0]?.choice.remainingPercent,l=r!=null?` \xB7 ${r}%`:"";n=`<div class="mlab-bio-quota">\u2726 <strong>${Ne(i.familyLabel)}</strong> \xB7 ${s}${l}</div>`}else a&&(n=`<div class="mlab-bio-quota is-cat">\u26A1 \u601D\u8003\u50AC\u5316\u5242\uFF1A${Ne(a.label)}</div>`);this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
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
    `}triggerGridRipple(e){if(this.vialAnimated)for(let i of Ct){if(i.symbol===e.symbol)continue;let a=Math.hypot(i.row-e.row,i.col-e.col);if(a>3)continue;let t=this.cellByCoord.get(`${i.row}:${i.col}`);if(!t)continue;let n=Math.round(a*36);window.setTimeout(()=>{t.classList.add("is-ripple-pulse"),window.setTimeout(()=>t.classList.remove("is-ripple-pulse"),240)},n)}}syncEffortFxState(){this.effortDeckEl.dataset.fxPaused=this.vialAnimated?"false":"true"}syncCodexEffortVisual(e){let i=Math.max(0,Re.indexOf(e)),a=Re.length-1,t=a>0?i/a:0,n=`${(t*100).toFixed(2)}%`,s=Fe.find(l=>l.id===e)||Fe[1],r=ma[e];this.effortDeckEl.dataset.heat=e,this.effortSliderEl.dataset.heat=e,this.effortSliderEl.style.setProperty("--slider-ratio",t.toFixed(4)),this.effortSliderEl.style.setProperty("--slider-progress",n),this.effortRangeEl.value=String(i),this.effortRangeEl.setAttribute("aria-valuetext",`${s.label}\uFF1A${s.desc}`),this.effortRangeEl.style.setProperty("--attr-min","0"),this.effortRangeEl.style.setProperty("--attr-max",String(a)),this.effortRangeEl.style.setProperty("--control-value",String(i)),this.effortNameBtnEl.textContent=r.short,this.effortNameBtnEl.title=`${r.title}\uFF08${r.badge}\uFF09\xB7 \u70B9\u51FB\u5207\u6362\u4E0B\u4E00\u6863`;for(let l of this.effortSliderEl.querySelectorAll(".mlab-codex-dot")){let c=l.dataset.heat,d=Re.indexOf(c);l.classList.toggle("is-passed",d<=i),l.classList.toggle("is-active",c===e)}this.syncEffortFxState()}applyHeatUi(e,i=!0){this.heat=e,this.panelEl.dataset.heat=e,this.brewBtnEl.dataset.heat=e,this.flaskSlotEl.dataset.heat=e,this.syncCodexEffortVisual(e),i&&this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport()}onPickElement(e,i){if(this.cancelAutoClose(),this.brewing)return;this.slots.length>=Fi&&this.slots.shift(),this.slots.push(e),i.classList.add("is-picked-flash"),window.setTimeout(()=>i.classList.remove("is-picked-flash"),220),this.triggerGridRipple(e);let a=dt[e.symbol];if(a)this.applyHeatUi(a.heat,!1);else if(this.bindingBySymbol.has(e.symbol)){let s=this.slots.filter(l=>l.symbol===e.symbol).length,r=this.bindingBySymbol.get(e.symbol);if(s>=2){let l=r.supportedHeats.includes("xhigh")?"xhigh":r.supportedHeats[r.supportedHeats.length-1]||"high";this.applyHeatUi(l,!1)}else if(r.supportedHeats.length>0&&!r.supportedHeats.includes(this.heat)){let l=this.pickVariantForHeat(r,this.heat).actualHeat;this.applyHeatUi(l,!1)}}let t=this.bindingBySymbol.get(e.symbol),n=e.radioactive?"#c8c946":t?.color||(a?"#f59e0b":e.family==="alkali"?"#fb7185":"#60a5fa");this.vialAnimated?this.launchParabolaDrop(i,e.symbol,n,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.refreshPreviewAndHeatSupport()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let e=Ct.filter(a=>!this.bindingBySymbol.has(a.symbol)&&!dt[a.symbol]),i=[];for(let a=0;a<Fi;a++)i.push(e[Math.floor(Math.random()*e.length)]);i.forEach((a,t)=>{window.setTimeout(()=>{if(this.brewing)return;let n=this.cellByCoord.get(`${a.row}:${a.col}`);n&&this.onPickElement(a,n)},t*75)})}launchParabolaDrop(e,i,a,t){if(!this.flask){t();return}let n=e.getBoundingClientRect(),s=n.left+n.width/2,r=n.top+n.height/2,l=this.flask.getMouthClientPoint(),c=l.x,d=l.y,h=document.createElement("div");h.className="mlab-fly-drop",h.textContent=i,h.style.left=`${s}px`,h.style.top=`${r}px`,h.style.setProperty("--drop-color",a),document.body.appendChild(h);let p=performance.now(),u=310,f=(s+c)*.5,y=Math.min(r,d)-42,m=v=>{let x=Math.min(1,(v-p)/u);if(x<.22){let b=x/.22;h.style.transform=`translate(-50%, -50%) scale(${1+b*.16}) rotate(${b*12}deg)`,h.style.borderRadius="5px"}else{let b=(x-.22)/.78,k=1-Math.pow(1-b,2.2),S=1-k,L=S*S*s+2*S*k*f+k*k*c,N=S*S*r+2*S*k*y+k*k*d;h.style.left=`${L}px`,h.style.top=`${N}px`,h.style.transform=`translate(-50%, -50%) scale(${1.16-k*.72})`,h.style.borderRadius=`${5+k*18}px`,k>.35&&(h.textContent="")}x<1&&h.isConnected?requestAnimationFrame(m):h.isConnected&&(h.remove(),t())};window.setTimeout(()=>{h.isConnected&&(h.remove(),t())},u+160),requestAnimationFrame(m)}syncFlaskFromSlots(e){let i=this.slots.length,a=this.evaluateStability(),t=i===0?.18:Math.min(.78,.2+i*.11),n=this.resolveBrewOutcome(),s=n.color,r=n.accent;a.level==="critical"?(s="#d9c638",r="#f7fa8c"):a.level==="volatile"&&(s="#f59e0b",r="#fde68a");let l=this.heat==="xhigh"?.34:this.heat==="high"?.24:this.heat==="medium"?.15:.08,c=this.heat==="xhigh"?.46:this.heat==="high"?.32:this.heat==="medium"?.2:.1,d=this.heat==="xhigh"?.32:this.heat==="high"?.16:this.heat==="medium"?.05:0;this.flask?.update({level:t,color:s,accentColor:r,agitation:a.level==="critical"?.72:a.level==="volatile"?Math.max(.38,l):l,bubbleRate:a.level==="critical"?.9:a.level==="volatile"?Math.max(.48,c):c,steamRate:a.level==="critical"?.78:a.level==="volatile"?Math.max(.24,d):d},e?.75:0),e&&this.flask?.splash(.8)}renderSlots(){let e=[];for(let i=0;i<Fi;i++){let a=this.slots[i];if(!a)e.push('<div class="mlab-slot is-empty"></div>');else{let t=this.bindingBySymbol.get(a.symbol),n=dt[a.symbol],s=a.radioactive?"tone-radio":t?`tone-${t.tone}`:n?"tone-amber":a.family==="alkali"?"tone-coral":"tone-neutral";e.push(`<button type="button" class="mlab-slot is-filled ${s}" data-slot-idx="${i}" title="\u70B9\u51FB\u79FB\u9664 ${a.zhName} (${a.symbol})">${a.symbol}</button>`)}}this.slotsEl.innerHTML=e.join("");for(let i of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))i.addEventListener("click",()=>{if(this.brewing)return;let a=Number(i.dataset.slotIdx);Number.isInteger(a)&&(this.slots.splice(a,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())})}bindControls(){this.effortRangeEl.addEventListener("pointerdown",()=>{this.effortSliderEl.classList.remove("is-kb-focus")}),this.effortRangeEl.addEventListener("keydown",()=>{this.effortSliderEl.classList.add("is-kb-focus")}),this.effortRangeEl.addEventListener("blur",()=>{this.effortSliderEl.classList.remove("is-kb-focus")}),this.effortRangeEl.addEventListener("input",()=>{if(this.brewing){this.effortRangeEl.value=String(Math.max(0,Re.indexOf(this.heat)));return}let e=Number(this.effortRangeEl.value),i=Re[Math.max(0,Math.min(Re.length-1,Math.round(e)))]||"medium";i!==this.heat?this.applyHeatUi(i,!0):this.syncCodexEffortVisual(i)}),this.effortNameBtnEl.addEventListener("click",()=>{if(this.brewing)return;let e=Math.max(0,Re.indexOf(this.heat)),i=Re[(e+1)%Re.length];this.applyHeatUi(i,!0)}),this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew(!1)})}resolveActiveBinding(){let e=this.slots.map(a=>a.symbol);if(e.includes("O")&&this.bindingBySymbol.has("O")){let a=e.includes("Ne")?"neon":e.includes("C")?"carbon":e.includes("Ar")?"argon":void 0;return{binding:this.bindingBySymbol.get("O"),subHint:a}}for(let a=this.slots.length-1;a>=0;a--){let t=this.bindingBySymbol.get(this.slots[a].symbol);if(t)return{binding:t}}return this.bindingBySymbol.has(this.activeBadgeSymbol)?{binding:this.bindingBySymbol.get(this.activeBadgeSymbol)}:{binding:this.bindingBySymbol.values().next().value??null}}pickVariantForHeat(e,i,a){if(a){let l=e.variants.find(c=>c.subVariant===a||c.choice.label.toLowerCase().includes(a));if(l)return{choice:l.choice,actualHeat:l.heat??i}}let t=e.variants.find(l=>l.heat===i);if(t)return{choice:t.choice,actualHeat:i};let n=Re.indexOf(i),s=e.variants[0],r=99;for(let l of e.variants){let c=l.heat?Re.indexOf(l.heat):1,d=Math.abs(c-n);d<r&&(r=d,s=l)}return{choice:s.choice,actualHeat:s.heat??i}}resolveBrewOutcome(){let e=this.evaluateStability();if(e.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:e.reason};let{binding:i,subHint:a}=this.resolveActiveBinding();if(i){let{choice:s,actualHeat:r}=this.pickVariantForHeat(i,this.heat,a);return{symbol:i.symbol,name:s.label,modelId:s.modelId,appliedHeat:r,tone:i.tone,color:i.color,accent:i.accent,remainingPercent:s.remainingPercent}}let t=Ri.get("Ne"),n=Fe.find(s=>s.id===this.heat)?.label||"Medium";return{symbol:t.symbol,name:`${t.displayName} (${n})`,appliedHeat:this.heat,tone:t.tone,color:t.color,accent:t.accent}}refreshPreviewAndHeatSupport(){let e=this.updateStabilityUi(),{binding:i}=this.resolveActiveBinding();for(let s of this.effortSliderEl.querySelectorAll(".mlab-codex-dot")){let r=s.dataset.heat,l=!i||i.supportedHeats.length===0||i.supportedHeats.includes(r);s.classList.toggle("is-dim",!l)}let a=!i||i.supportedHeats.length===0||i.supportedHeats.includes(this.heat),t=ma[this.heat];if(!a&&i){let s=this.pickVariantForHeat(i,this.heat).actualHeat,r=Fe.find(l=>l.id===s)?.shortLabel||s;this.effortNameBtnEl.textContent=`${t.short}\u2192${r}`,this.effortNameBtnEl.classList.add("is-fallback"),this.effortNameBtnEl.title=`\u5F53\u524D\u6A21\u578B\u4E0D\u652F\u6301 ${t.title}\uFF0C\u5C06\u81EA\u52A8\u56DE\u9000 ${r}`}else this.effortNameBtnEl.textContent=t.short,this.effortNameBtnEl.classList.remove("is-fallback"),this.effortNameBtnEl.title=`${t.title}\uFF08${t.badge}\uFF09\xB7 \u70B9\u51FB\u5207\u6362\u4E0B\u4E00\u6863`;if(e.unstable){this.targetPreviewEl.innerHTML=`<span class="mlab-prev-warn">\u26A0 ${Ne(e.reason)}</span>`;return}let n=this.resolveBrewOutcome();this.targetPreviewEl.innerHTML=`<span class="mlab-prev-arrow">\u2192</span><strong title="${Ne(n.name)}">${Ne(n.name)}</strong>`}runBrew(e){this.stopSwitchAnim(),this.cancelAutoClose(),this.brewing=!0;let i=this.resolveBrewOutcome(),a=i.appliedHeat==="xhigh",t=i.appliedHeat==="high"||a;if(i.explosive){this.brewBtnEl.textContent="\u8FC7\u8F7D!!",this.brewBtnEl.classList.add("is-brewing"),this.panelEl.classList.add("is-overload-shake","is-detonating"),this.flaskSlotEl.classList.add("is-detonating"),this.flask?.update({level:Math.max(.54,Math.min(.82,.38+this.slots.length*.09)),color:"#ef4444",accentColor:"#facc15",agitation:1,bubbleRate:1,steamRate:1},1.2),this.flask?.splash(1.35),this.overloadSplashTimer=window.setTimeout(()=>{this.overloadSplashTimer=null,this.flask?.splash(1.25)},360),this.overloadTimer=window.setTimeout(()=>{this.overloadTimer=null,this.panelEl.classList.remove("is-overload-shake","is-detonating"),this.flaskSlotEl.classList.remove("is-detonating"),this.triggerExplosiveReset(i.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94")},840);return}this.pendingCommitOutcome=i;let n=a?"#a855f7":t?"#f97316":i.color,s=a?"#ec4899":t?"#f59e0b":i.accent,r=Fe.find(B=>B.id===i.appliedHeat)?.label||i.appliedHeat,l=e?820:1220;this.panelEl.style.setProperty("--sw-color",n),this.panelEl.style.setProperty("--sw-accent",s),this.panelEl.classList.remove("is-switch-done","is-closing"),this.panelEl.classList.add("is-switching"),this.topProgressEl.classList.remove("is-done"),this.topProgressEl.classList.add("is-active"),this.topProgressFillEl.style.width="0%",this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.switchHudEl.hidden=!1,this.switchHudEl.className="mlab-switch-hud is-running",this.switchHudEl.innerHTML=`
      <div class="mlab-hud-badge tone-${i.tone}">
        <span class="mlab-hud-sym">${Ne(i.symbol)}</span>
      </div>
      <div class="mlab-hud-body">
        <div class="mlab-hud-top">
          <strong class="mlab-hud-name" title="${Ne(i.name)}">${Ne(i.name)}</strong>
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
          <span class="mlab-mini-prog-lbl">\u5207\u6362\u4E2D \u2192 ${Ne(i.name)}</span>
          <span class="mlab-mini-prog-pct">0%</span>
        </div>
        <div class="mlab-mini-prog-track"><div class="mlab-mini-prog-fill"></div></div>
      </div>
    `,this.brewBtnEl.classList.remove("is-done"),this.brewBtnEl.classList.add("is-brewing","is-progressing"),this.brewBtnEl.innerHTML='<span class="mlab-brew-fill"></span><span class="mlab-brew-lbl">\u5207\u6362 0%</span>';let c=this.switchHudEl.querySelector(".mlab-hud-stage"),d=this.switchHudEl.querySelector(".mlab-hud-pct"),h=this.switchHudEl.querySelector(".mlab-hud-fill"),p=this.targetPreviewEl.querySelector(".mlab-mini-prog-pct"),u=this.targetPreviewEl.querySelector(".mlab-mini-prog-fill"),f=this.targetPreviewEl.querySelector(".mlab-mini-prog-lbl"),y=this.brewBtnEl.querySelector(".mlab-brew-fill"),m=this.brewBtnEl.querySelector(".mlab-brew-lbl"),v=Array.from(this.slotsEl.querySelectorAll(".mlab-slot.is-filled")),x=Math.max(.28,Math.min(.56,.22+this.slots.length*.08)),b=!1,k=B=>{let F=Math.max(0,Math.min(1,B)),Y=F<.72?F/.72*.78:.78+Math.pow((F-.72)/.28,.82)*.22,E=Math.min(100,Math.round(Y*100)),I=`${E}%`;this.topProgressFillEl.style.width=I,h&&(h.style.width=I),d&&(d.textContent=I),u&&(u.style.width=I),p&&(p.textContent=I),y&&(y.style.width=I);let T=E<36?"\u6C47\u805A\u5143\u7D20\u2026":E<74?`\u7194\u70BC\u8C03\u9891 \xB7 ${r}`:E<100?"\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u2026":"\u5DF2\u5207\u6362\u751F\u6548 \u2713";c&&(c.textContent=T),m&&(m.textContent=E<100?`\u5207\u6362 ${I}`:"\u5DF2\u5207\u6362 \u2713"),v.forEach((C,A)=>{let G=(A+.3)/Math.max(1,v.length);C.classList.toggle("is-channeling",F>=G*.75)}),this.flask?.update({level:Math.min(.84,x+Y*.34),color:n,accentColor:s,agitation:.35+Y*(a?.65:t?.55:.38),bubbleRate:.4+Y*.58,steamRate:Y>.35?(t?.82:.42)*Y:.12},F===0?.9:0)},S=()=>{if(b)return;b=!0,this.stopSwitchAnim(),k(1);let B=this.pendingCommitOutcome||i;this.pendingCommitOutcome=null;let F=this.callbacks?.onModelPicked?.(B.name,B.appliedHeat,B.symbol,B.modelId),Y=F?F.ok!==!1:!0,E=F?.appliedLabel||B.name;this.brewing=!1,this.panelEl.classList.remove("is-switching"),this.panelEl.classList.toggle("is-switch-done",Y),this.topProgressEl.classList.add("is-done"),this.switchHudEl.classList.remove("is-running"),this.switchHudEl.classList.add(Y?"is-done":"is-fail"),this.brewBtnEl.classList.remove("is-brewing"),this.brewBtnEl.classList.toggle("is-done",Y),v.forEach(T=>T.classList.remove("is-channeling")),c&&(c.textContent=Y?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 ${r}`:"\u5199\u5165\u672A\u751F\u6548"),f&&(f.textContent=Y?`\u2713 \u5DF2\u5207\u6362\u81F3 ${E}`:"\u5207\u6362\u672A\u751F\u6548\uFF0C\u8BF7\u91CD\u8BD5"),m&&(m.textContent=Y?"\u5DF2\u751F\u6548 \u2713":"\u672A\u751F\u6548"),Y&&(this.currentSelectedLabel=E,this.activeBadgeSymbol=B.symbol,this.activeModelTitle=E,this.updateActivePill());let I=Y?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 \u601D\u8003\uFF1A${r}`:"\u672A\u80FD\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u72B6\u6001\uFF08\u8BF7\u91CD\u8BD5\u6216\u6539\u7528\u539F\u751F\u5217\u8868\uFF09";this.showBirthToast({...B,name:E},I),this.flask?.update({level:.56,color:B.color,accentColor:B.accent,agitation:.18,bubbleRate:.25,steamRate:0},Y?1:0),Y&&this.vialAnimated&&this.launchPrismSparkles(n,s),Y&&this.callbacks?.onClose?this.autoCloseTimer=window.setTimeout(()=>{this.panelEl.classList.add("is-closing"),this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.callbacks?.onClose?.()},220)},e?560:760):this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.brewBtnEl.classList.remove("is-progressing","is-done"),this.brewBtnEl.textContent=this.actionLabel,this.targetPreviewEl.classList.remove("is-switching"),this.cancelAutoClose()},1200)},L=performance.now();k(0),this.switchGuardTimer=window.setTimeout(()=>S(),l+40);let N=B=>{if(b)return;let F=(B-L)/l;if(F>=1){S();return}k(F),this.switchRaf=requestAnimationFrame(N)};this.switchRaf=requestAnimationFrame(N)}launchPrismSparkles(e,i){let a=this.flask?.getMouthClientPoint();if(!a)return;let t=document.createElement("canvas");t.className="mlab-boom-canvas";let n=Math.min(2,window.devicePixelRatio||1);t.width=Math.round(window.innerWidth*n),t.height=Math.round(window.innerHeight*n),document.body.appendChild(t);let s=t.getContext("2d");if(!s){t.remove();return}let r=[e,i,"#ffffff","#38bdf8","#c084fc"],l=Array.from({length:44},()=>{let p=-Math.PI*.12-Math.random()*Math.PI*.76,u=130+Math.random()*260;return{x:a.x+(Math.random()-.5)*20,y:a.y,vx:Math.cos(p)*u,vy:Math.sin(p)*u-45,size:2.2+Math.random()*3.6,color:r[Math.floor(Math.random()*r.length)],life:1}}),c=performance.now(),d=c,h=p=>{let u=Math.min(.05,(p-d)/1e3);d=p,s.save(),s.scale(n,n),s.clearRect(0,0,window.innerWidth,window.innerHeight);let f=0;for(let y of l)y.vy+=420*u,y.x+=y.vx*u,y.y+=y.vy*u,y.life-=1.2*u,!(y.life<=0)&&(f++,s.globalAlpha=Math.max(0,y.life),s.fillStyle=y.color,s.beginPath(),s.arc(y.x,y.y,y.size*y.life,0,Math.PI*2),s.fill());s.restore(),f>0&&p-c<1100?requestAnimationFrame(h):t.remove()};requestAnimationFrame(h)}updateActivePill(){this.activeSymEl.textContent=this.activeBadgeSymbol,this.activeNameEl.textContent=this.activeModelTitle}showBirthToast(e,i){let a=Fe.find(n=>n.id===e.appliedHeat)?.label||e.appliedHeat,t=i||`\u601D\u8003\u7B49\u7EA7\uFF1A${a}`;this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${e.tone}">${e.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${Ne(e.name)}</div>
        <div class="mlab-toast-sub">${Ne(t)}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},240)},2200)}triggerExplosiveReset(e){let i=this.panelEl.getBoundingClientRect(),a=[],t=i.left+i.width*.5,n=i.top+i.height*.58;for(let y of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let m=y.getBoundingClientRect();if(m.width===0||m.height===0)continue;let v=m.left+m.width/2-t,x=m.top+m.height/2-n,b=Math.max(18,Math.hypot(v,x)),k=360+Math.random()*560;a.push({x:m.left,y:m.top,w:m.width,h:m.height,vx:v/b*k+(Math.random()-.5)*220,vy:x/b*k-240-Math.random()*240,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(y).backgroundColor||"#22242b",text:(y.textContent||"").trim().slice(0,6)})}let s=Array.from({length:64},()=>{let y=Math.random()*Math.PI*2,m=200+Math.random()*680;return{x:t,y:n,vx:Math.cos(y)*m,vy:Math.sin(y)*m-120,life:.7+Math.random()*.65,color:Math.random()>.4?"#fde047":"#fb7185"}}),r=Array.from({length:28},()=>({x:t+(Math.random()-.5)*200,y:n+(Math.random()-.5)*90,vx:(Math.random()-.5)*50,vy:-26-Math.random()*52,r:34+Math.random()*68,alpha:.42+Math.random()*.28,warm:Math.random()>.65})),l=document.createElement("canvas");l.className="mlab-boom-canvas";let c=Math.min(2,window.devicePixelRatio||1);l.width=Math.round(window.innerWidth*c),l.height=Math.round(window.innerHeight*c),document.body.appendChild(l);let d=l.getContext("2d");if(this.panelEl.style.transition="none",this.panelEl.style.opacity="0",!d){this.finishExplosiveReset(e),l.remove();return}let h=performance.now(),p=h,u=1350,f=y=>{let m=y-h,v=Math.min(.05,(y-p)/1e3);if(p=y,d.save(),d.scale(c,c),d.clearRect(0,0,window.innerWidth,window.innerHeight),m<180){let b=(1-m/180)*.45,k=d.createRadialGradient(t,n,8,t,n,240);k.addColorStop(0,`rgba(255, 248, 210, ${b})`),k.addColorStop(.4,`rgba(251, 113, 133, ${b*.7})`),k.addColorStop(1,"rgba(0, 0, 0, 0)"),d.fillStyle=k,d.fillRect(0,0,window.innerWidth,window.innerHeight)}for(let b of r){if(b.x+=b.vx*v,b.y+=b.vy*v,b.r+=34*v,b.alpha=Math.max(0,b.alpha-.36*v),b.alpha<=0)continue;let k=d.createRadialGradient(b.x,b.y,2,b.x,b.y,b.r);k.addColorStop(0,b.warm?`rgba(251, 146, 60, ${b.alpha*.65})`:`rgba(120, 128, 148, ${b.alpha})`),k.addColorStop(1,"rgba(0,0,0,0)"),d.fillStyle=k,d.beginPath(),d.arc(b.x,b.y,b.r,0,Math.PI*2),d.fill()}let x=m>900?Math.max(0,1-(m-900)/450):1;for(let b of a)b.vy+=1180*v,b.x+=b.vx*v,b.y+=b.vy*v,b.rot+=b.vrot*v,b.tilt+=b.vtilt*v,d.save(),d.globalAlpha=x,d.translate(b.x+b.w/2,b.y+b.h/2),d.rotate(b.rot),d.scale(1,Math.max(.25,Math.abs(Math.cos(b.tilt)))),d.fillStyle=b.color,d.fillRect(-b.w/2,-b.h/2,b.w,b.h),d.strokeStyle="rgba(255,255,255,0.22)",d.strokeRect(-b.w/2,-b.h/2,b.w,b.h),b.text&&(d.fillStyle="#fff",d.font="600 9px sans-serif",d.textAlign="center",d.textBaseline="middle",d.fillText(b.text,0,0)),d.restore();for(let b of s)b.vy+=680*v,b.x+=b.vx*v,b.y+=b.vy*v,b.life-=1.25*v,!(b.life<=0)&&(d.globalAlpha=Math.max(0,b.life),d.fillStyle=b.color,d.beginPath(),d.arc(b.x,b.y,2.2,0,Math.PI*2),d.fill());d.restore(),m<u?requestAnimationFrame(f):(l.remove(),this.finishExplosiveReset(e))};requestAnimationFrame(f)}finishExplosiveReset(e){this.slots=[],this.brewing=!1,this.renderSlots(),this.applyHeatUi("low",!1),this.syncFlaskFromSlots(!1),this.panelEl.classList.remove("is-overload-shake","is-detonating"),this.flaskSlotEl.classList.remove("is-detonating"),this.panelEl.style.transition="opacity 260ms ease",this.panelEl.style.opacity="1",this.brewBtnEl.textContent=this.actionLabel,this.brewBtnEl.classList.remove("is-brewing"),this.refreshPreviewAndHeatSupport(),this.showBirthToast({symbol:"H",name:"\u5B9E\u9A8C\u53F0\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#3cc69e",accent:"#7be8c7"},`\u89E6\u53D1\u539F\u56E0\uFF1A${e} \xB7 \u5DF2\u5B89\u5168\u6E05\u7A7A\u914D\u65B9`)}};var fa=[{id:"crystal",scheme:"light",name:"\u51B0\u5DDD\u7409\u7483",nameTw:"\u51B0\u5DDD\u7409\u7483",nameEn:"Glacier Quartz",desc:"\u901A\u900F\u51B7\u767D\u51B0\u84DD\u6D45\u8272",swatch:"linear-gradient(135deg,#f4f7fc 0%,#e0f2fe 54%,#0d9488 100%)",dots:["#f4f7fc","#ffffff","#0d9488"],popover:{panelBg:"rgba(255, 255, 255, 0.985)",cardBg:"#f6f9fd",subCardBg:"#ffffff",border:"rgba(148, 163, 184, 0.28)",borderSub:"rgba(148, 163, 184, 0.19)",text:"#0f172a",muted:"#5b6b82",hoverBg:"rgba(15, 23, 42, 0.045)",trackBg:"rgba(15, 23, 42, 0.08)",indigo:"#0d9488",rim:"linear-gradient(90deg, transparent 8%, rgba(14, 165, 233, 0.48) 50%, transparent 92%)",theadBg:"#f3f7fc",heatEmptyBg:"#e6ecf5",heatEmptyBorder:"rgba(100, 116, 139, 0.24)"}},{id:"paper",scheme:"light",name:"\u6696\u7EB8\u4E66\u5377",nameTw:"\u6696\u7D19\u66F8\u5377",nameEn:"Flexoki Paper",desc:"\u7C73\u767D\u7F8A\u76AE\u7EB8\u6696\u8C03\u62A4\u773C",swatch:"linear-gradient(135deg,#faf7f0 0%,#efe7d6 54%,#24837b 100%)",dots:["#faf7f0","#fffdf8","#24837b"],popover:{panelBg:"rgba(253, 250, 243, 0.985)",cardBg:"#f4efe3",subCardBg:"#fffdf8",border:"rgba(92, 80, 62, 0.22)",borderSub:"rgba(92, 80, 62, 0.13)",text:"#23201c",muted:"#665e52",hoverBg:"rgba(65, 53, 36, 0.05)",trackBg:"rgba(65, 53, 36, 0.09)",indigo:"#24837b",rim:"linear-gradient(90deg, transparent 8%, rgba(188, 82, 21, 0.42) 50%, transparent 92%)",theadBg:"#f1ebe0",heatEmptyBg:"#ebe4d5",heatEmptyBorder:"rgba(92, 80, 62, 0.22)"}},{id:"latte",scheme:"light",name:"\u62FF\u94C1\u67D4\u96FE",nameTw:"\u62FF\u9435\u67D4\u9727",nameEn:"Catppuccin Latte",desc:"\u67D4\u548C\u5976\u6CB9\u7C89\u5F69\u84DD\u7D2B",swatch:"linear-gradient(135deg,#eff1f5 0%,#dce0e8 50%,#1e66f5 78%,#8839ef 100%)",dots:["#eff1f5","#fafbfd","#1e66f5"],popover:{panelBg:"rgba(248, 249, 252, 0.985)",cardBg:"#eff1f5",subCardBg:"#ffffff",border:"rgba(76, 79, 105, 0.20)",borderSub:"rgba(76, 79, 105, 0.12)",text:"#4c4f69",muted:"#6c6f85",hoverBg:"rgba(76, 79, 105, 0.055)",trackBg:"rgba(76, 79, 105, 0.10)",indigo:"#1e66f5",rim:"linear-gradient(90deg, transparent 8%, rgba(136, 57, 239, 0.44) 50%, transparent 92%)",theadBg:"#e8ebf1",heatEmptyBg:"#e4e8f0",heatEmptyBorder:"rgba(76, 79, 105, 0.22)"}},{id:"dawn",scheme:"light",name:"\u73AB\u7470\u6668\u66E6",nameTw:"\u73AB\u7470\u6668\u66E6",nameEn:"Ros\xE9 Pine Dawn",desc:"\u4F4E\u9971\u548C\u67D4\u7C89\u66AE\u7D2B\u96C5\u81F4",swatch:"linear-gradient(135deg,#faf4ed 0%,#f2e9e1 52%,#b4637a 82%,#907aa9 100%)",dots:["#faf4ed","#fffaf3","#b4637a"],popover:{panelBg:"rgba(255, 250, 244, 0.985)",cardBg:"#f5eee6",subCardBg:"#fffcf8",border:"rgba(87, 82, 121, 0.20)",borderSub:"rgba(87, 82, 121, 0.12)",text:"#464164",muted:"#6e6987",hoverBg:"rgba(87, 82, 121, 0.05)",trackBg:"rgba(87, 82, 121, 0.095)",indigo:"#b4637a",rim:"linear-gradient(90deg, transparent 8%, rgba(180, 99, 122, 0.45) 50%, transparent 92%)",theadBg:"#f2eae1",heatEmptyBg:"#eee4db",heatEmptyBorder:"rgba(87, 82, 121, 0.21)"}},{id:"sage",scheme:"light",name:"\u9752\u5C9A\u7AF9\u97F5",nameTw:"\u9752\u5D50\u7AF9\u97FB",nameEn:"Everforest Sage",desc:"\u6E05\u96C5\u6DE1\u9752\u68EE\u7CFB\u62A4\u773C",swatch:"linear-gradient(135deg,#f2f6ee 0%,#e2ecdc 52%,#2d8659 100%)",dots:["#f2f6ee","#fafdf7","#2d8659"],popover:{panelBg:"rgba(249, 252, 246, 0.985)",cardBg:"#ecf2e7",subCardBg:"#fcfef9",border:"rgba(39, 55, 45, 0.19)",borderSub:"rgba(39, 55, 45, 0.11)",text:"#27372d",muted:"#53675b",hoverBg:"rgba(39, 55, 45, 0.05)",trackBg:"rgba(39, 55, 45, 0.09)",indigo:"#2d8659",rim:"linear-gradient(90deg, transparent 8%, rgba(45, 134, 89, 0.44) 50%, transparent 92%)",theadBg:"#e7efe1",heatEmptyBg:"#e0ebda",heatEmptyBorder:"rgba(39, 55, 45, 0.21)"}},{id:"obsidian",scheme:"dark",name:"\u661F\u8680\u66DC\u77F3",nameTw:"\u661F\u8755\u66DC\u77F3",nameEn:"Eclipse Obsidian",desc:"\u51B7\u77F3\u58A8\u65D7\u8230\u6697\u8272",swatch:"linear-gradient(135deg,#0b0d12 0%,#1a1e28 55%,#2dd4bf 100%)",dots:["#0b0d12","#1a1e28","#2dd4bf"],popover:{panelBg:"rgba(17, 19, 26, 0.98)",cardBg:"rgba(255, 255, 255, 0.035)",subCardBg:"rgba(255, 255, 255, 0.032)",border:"rgba(255, 255, 255, 0.11)",borderSub:"rgba(255, 255, 255, 0.072)",text:"#eceef2",muted:"#949cad",hoverBg:"rgba(255, 255, 255, 0.07)",trackBg:"rgba(255, 255, 255, 0.09)",indigo:"#818cf8",rim:"linear-gradient(90deg, transparent 8%, rgba(45, 212, 191, 0.45) 50%, transparent 92%)",theadBg:"#181b24",heatEmptyBg:"#23283a",heatEmptyBorder:"rgba(148, 163, 184, 0.20)"}},{id:"pine",scheme:"dark",name:"\u677E\u70DF\u58A8\u97F5",nameTw:"\u677E\u7159\u58A8\u97FB",nameEn:"Smoky Pine",desc:"\u4F4E\u84DD\u5149\u6696\u70AD\u62A4\u773C",swatch:"linear-gradient(135deg,#11100e 0%,#26211a 55%,#f59e0b 100%)",dots:["#11100e","#221f1b","#f59e0b"],popover:{panelBg:"rgba(22, 20, 17, 0.98)",cardBg:"rgba(245, 232, 210, 0.04)",subCardBg:"rgba(245, 232, 210, 0.034)",border:"rgba(245, 232, 210, 0.13)",borderSub:"rgba(245, 232, 210, 0.08)",text:"#f3ede2",muted:"#aba08e",hoverBg:"rgba(245, 232, 210, 0.08)",trackBg:"rgba(245, 232, 210, 0.10)",indigo:"#fbbf24",rim:"linear-gradient(90deg, transparent 8%, rgba(245, 158, 11, 0.48) 50%, transparent 92%)",theadBg:"#1f1c18",heatEmptyBg:"#2d2720",heatEmptyBorder:"rgba(245, 232, 210, 0.19)"}},{id:"aurora",scheme:"dark",name:"\u6781\u5149\u5E7B\u5883",nameTw:"\u6975\u5149\u5E7B\u5883",nameEn:"Aurora Borealis",desc:"\u6DF1\u84DD\u591C\u5E55\u6D41\u52A8\u5149\u5E26",swatch:"linear-gradient(135deg,#070b16 0%,#1e3a8a 48%,#38bdf8 78%,#a78bfa 100%)",dots:["#070b16","#151e34","#38bdf8"],popover:{panelBg:"rgba(13, 19, 36, 0.98)",cardBg:"rgba(148, 187, 255, 0.048)",subCardBg:"rgba(148, 187, 255, 0.036)",border:"rgba(148, 187, 255, 0.16)",borderSub:"rgba(148, 187, 255, 0.10)",text:"#edf4ff",muted:"#93a7cc",hoverBg:"rgba(125, 211, 252, 0.09)",trackBg:"rgba(148, 187, 255, 0.12)",indigo:"#38bdf8",rim:"linear-gradient(90deg, transparent 8%, rgba(56, 189, 248, 0.52) 45%, rgba(167, 139, 250, 0.5) 65%, transparent 92%)",theadBg:"#131c32",heatEmptyBg:"#1d2946",heatEmptyBorder:"rgba(148, 187, 255, 0.22)"}},{id:"nord",scheme:"dark",name:"\u5317\u6B27\u6781\u591C",nameTw:"\u5317\u6B50\u6975\u591C",nameEn:"Nord Polar Night",desc:"\u7ECF\u5178\u51B0\u971C\u96FE\u84DD\u4F4E\u75B2\u52B3",swatch:"linear-gradient(135deg,#242933 0%,#3b4252 54%,#88c0d0 100%)",dots:["#242933","#2e3440","#88c0d0"],popover:{panelBg:"rgba(40, 46, 57, 0.985)",cardBg:"rgba(236, 239, 244, 0.048)",subCardBg:"rgba(236, 239, 244, 0.038)",border:"rgba(216, 222, 233, 0.15)",borderSub:"rgba(216, 222, 233, 0.09)",text:"#eceff4",muted:"#aeb9cc",hoverBg:"rgba(136, 192, 208, 0.11)",trackBg:"rgba(216, 222, 233, 0.12)",indigo:"#88c0d0",rim:"linear-gradient(90deg, transparent 8%, rgba(136, 192, 208, 0.52) 50%, transparent 92%)",theadBg:"#2c3340",heatEmptyBg:"#3c4456",heatEmptyBorder:"rgba(216, 222, 233, 0.22)"}},{id:"host",scheme:"auto",name:"\u8DDF\u968F\u7CFB\u7EDF",nameTw:"\u8DDF\u96A8\u7CFB\u7D71",nameEn:"Follow System",desc:"\u81EA\u9002\u5E94\u5F53\u524D\u4E3B\u754C\u9762",swatch:"linear-gradient(135deg,#0f172a 0%,#0f172a 50%,#f1f5f9 50%,#f1f5f9 100%)",dots:["#0f172a","#64748b","#f1f5f9"]}],wn=fa.map(o=>o.id),jt=new Map(fa.map(o=>[o.id,o]));function zi(o){return jt.get(o)??jt.get("obsidian")}function Et(o){return o?jt.get(o)?.scheme==="light":!1}function ba(o){return o?jt.get(o)?.scheme==="dark":!1}var Ni={code:"en",name:"English",nativeName:"English",direction:"ltr",builtin:!0,exact:{},patterns:[],pluginUi:{"brand.subtitle":"Global Analytics & Prism Engine \xB7 Updated {time}","topbar.theme":"Theme: {theme}","topbar.refresh":"Refresh","topbar.refreshing":"Refreshing...","tab.overview":"Global Overview","tab.quota":"Models & Quota","tab.analytics":"Global Overview","tab.search":"Session Center","tab.hooks":"Diagnostics","tab.settings":"Preferences","settings.appearance.title":"Visual Themes & Motion","settings.appearance.theme":"Color Theme","settings.appearance.theme.desc":"10 curated light & dark themes (5 soothing light palettes) synced across panels and host","settings.theme.obsidian":"Eclipse Obsidian","settings.theme.pine":"Smoky Pine","settings.theme.aurora":"Aurora Borealis","settings.theme.nord":"Nord Polar Night","settings.theme.crystal":"Glacier Quartz","settings.theme.paper":"Flexoki Paper","settings.theme.latte":"Catppuccin Latte","settings.theme.dawn":"Ros\xE9 Pine Dawn","settings.theme.sage":"Everforest Sage","settings.theme.host":"Follow System","settings.i18n.title":"Language & Localization","settings.i18n.enabled":"Enable Global Localization","settings.i18n.enabled.desc":"Reversible live UI translation covering menus, popups & Settings options; turn off to restore original text immediately","settings.i18n.hostUi":"Translate Antigravity Main UI & Settings","settings.i18n.hostUi.desc":"Localize sidebar, system settings, dropdown options, menus & tooltips while never touching code or chat content","settings.i18n.pluginUi":"Sync Plugin Dashboard Language","settings.i18n.pluginUi.desc":"Apply the selected language to Agy Prism Suite tabs, controls and labels","settings.i18n.lang":"Display Language","settings.i18n.lang.desc":"Switch Simplified Chinese, Traditional Chinese, English, or custom extension language packs","settings.i18n.future":"Reserved Future Language Slots & Extension Pack Entry","settings.i18n.exportBtn":"Export Custom Locale Template","settings.layer1.title":"Core Monitoring & Data","settings.autoTitle.title":"Auto-Title Engine (Model / Effort / Custom Rules)","settings.fastSuite.title":"agy-fast Code Acceleration Suite","settings.layer2.title":"Desktop Experience & Prism Mascot"}};var ga={Account:"\u8D26\u53F7",Accounts:"\u8D26\u53F7\u7BA1\u7406",Accessibility:"\u65E0\u969C\u788D\u8BBF\u95EE","Advanced Settings":"\u9AD8\u7EA7\u8BBE\u7F6E",Application:"\u5E94\u7528\u7A0B\u5E8F","Announcements and tips":"\u516C\u544A\u4E0E\u4F7F\u7528\u63D0\u793A","App version":"\u5E94\u7528\u7248\u672C","App update required":"\u9700\u8981\u66F4\u65B0\u5E94\u7528","Automatic check for updates":"\u81EA\u52A8\u68C0\u67E5\u66F4\u65B0","Check for Updates":"\u68C0\u67E5\u66F4\u65B0","Update Available":"\u53D1\u73B0\u65B0\u7248\u672C",Updating:"\u6B63\u5728\u66F4\u65B0",Chat:"\u5BF9\u8BDD","Chat Layout":"\u5BF9\u8BDD\u5E03\u5C40","Interface Layout":"\u754C\u9762\u5E03\u5C40",Display:"\u663E\u793A","Input Box":"\u8F93\u5165\u6846",Browser:"\u6D4F\u89C8\u5668","Built-in Browser":"\u5185\u7F6E\u6D4F\u89C8\u5668","Browser Subagent":"\u6D4F\u89C8\u5668\u5B50\u4EE3\u7406","Browser Use":"\u6D4F\u89C8\u5668\u4F7F\u7528","Browser actions":"\u6D4F\u89C8\u5668\u64CD\u4F5C","Browser actuation rules":"\u6D4F\u89C8\u5668\u81EA\u52A8\u5316\u89C4\u5219","Browser Actuation Permissions":"\u6D4F\u89C8\u5668\u64CD\u4F5C\u6743\u9650","Browser downloads":"\u6D4F\u89C8\u5668\u4E0B\u8F7D","Browser JavaScript execution policy":"\u6D4F\u89C8\u5668 JavaScript \u6267\u884C\u7B56\u7565","Browsing data":"\u6D4F\u89C8\u6570\u636E","Browsing history":"\u6D4F\u89C8\u5386\u53F2","Clear Browsing Data?":"\u6E05\u9664\u6D4F\u89C8\u6570\u636E\uFF1F","Cookies and site data":"Cookie \u4E0E\u7AD9\u70B9\u6570\u636E","Cookies by Site":"\u6309\u7AD9\u70B9\u7BA1\u7406 Cookie","Download location":"\u4E0B\u8F7D\u4FDD\u5B58\u4F4D\u7F6E",Downloads:"\u4E0B\u8F7D","Embedded web preview":"\u5185\u5D4C\u7F51\u9875\u9884\u89C8","Enable browser agent":"\u542F\u7528\u6D4F\u89C8\u5668\u4EE3\u7406","Open links in":"\u94FE\u63A5\u9ED8\u8BA4\u6253\u5F00\u65B9\u5F0F","Open in Built-in Browser":"\u5728\u5185\u7F6E\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in External Browser":"\u5728\u5916\u90E8\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in external browser":"\u5728\u5916\u90E8\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in New Tab":"\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00","Open in new tab":"\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00","Open in New Window":"\u5728\u65B0\u7A97\u53E3\u6253\u5F00","Open in Side Panel":"\u5728\u4FA7\u8FB9\u9762\u677F\u6253\u5F00","Open in side pane":"\u5728\u4FA7\u8FB9\u680F\u6253\u5F00","Open in Tab":"\u5728\u6807\u7B7E\u9875\u6253\u5F00","Open in tab":"\u5728\u6807\u7B7E\u9875\u6253\u5F00","Open in full conversation":"\u5728\u5B8C\u6574\u5BF9\u8BDD\u4E2D\u6253\u5F00","Open side-by-side view":"\u6253\u5F00\u5E76\u6392\u5206\u5C4F\u89C6\u56FE","Open on phone":"\u5728\u624B\u673A\u4E0A\u6253\u5F00","Open on another device":"\u5728\u5176\u4ED6\u8BBE\u5907\u4E0A\u6253\u5F00","Open with":"\u6253\u5F00\u65B9\u5F0F","Open In":"\u6253\u5F00\u4F4D\u7F6E","External Browser":"\u5916\u90E8\u6D4F\u89C8\u5668","New Tab":"\u65B0\u6807\u7B7E\u9875","New Window":"\u65B0\u7A97\u53E3","Side Panel":"\u4FA7\u8FB9\u9762\u677F","Side Panel Preview":"\u4FA7\u8FB9\u680F\u9884\u89C8","Bottom Panel":"\u5E95\u90E8\u9762\u677F","Light Theme":"\u6D45\u8272\u4E3B\u9898","Dark Theme":"\u6DF1\u8272\u4E3B\u9898","System default":"\u8DDF\u968F\u7CFB\u7EDF\u9ED8\u8BA4","System default app":"\u7CFB\u7EDF\u9ED8\u8BA4\u5E94\u7528",Themes:"\u4E3B\u9898",Accent:"\u5F3A\u8C03\u8272",Contrast:"\u5BF9\u6BD4\u5EA6",Font:"\u5B57\u4F53","Font size":"\u5B57\u4F53\u5927\u5C0F","Font Size":"\u5B57\u4F53\u5927\u5C0F","Font Name":"\u5B57\u4F53\u540D\u79F0","Conversation width":"\u5BF9\u8BDD\u533A\u57DF\u5BBD\u5EA6","Markdown artifact width":"Markdown \u6587\u6863\u5BBD\u5EA6",Narrow:"\u7A84\u7248",Wide:"\u5BBD\u7248",Fill:"\u94FA\u6EE1\u5168\u5BBD",Verbose:"\u8BE6\u7EC6\u6A21\u5F0F","Fit Mode":"\u81EA\u9002\u5E94\u6A21\u5F0F","Custom context menus":"\u81EA\u5B9A\u4E49\u53F3\u952E\u83DC\u5355","Screen reader mode":"\u5C4F\u5E55\u9605\u8BFB\u5668\u6A21\u5F0F","Context and quota indicator":"\u4E0A\u4E0B\u6587\u4E0E\u914D\u989D\u6307\u793A\u5668","Keep in menu bar":"\u5E38\u9A7B\u9876\u90E8\u83DC\u5355\u680F","Prevent sleep":"\u8FD0\u884C\u65F6\u963B\u6B62\u7CFB\u7EDF\u4F11\u7720","Enable telemetry":"\u542F\u7528\u533F\u540D\u9065\u6D4B",Telemetry:"\u9065\u6D4B\u4E0E\u8BCA\u65AD","Telemetry is disabled in Settings":"\u5DF2\u5728\u8BBE\u7F6E\u4E2D\u5173\u95ED\u9065\u6D4B","Global Permissions":"\u5168\u5C40\u6743\u9650","Local Permissions":"\u672C\u5730\u6743\u9650",Permission:"\u6743\u9650","Permission Details":"\u6743\u9650\u8BE6\u60C5","Permission Settings":"\u6743\u9650\u8BBE\u7F6E","Permission decision":"\u6743\u9650\u51B3\u7B56","Permission preset":"\u6743\u9650\u9884\u8BBE","Permission Preset":"\u6743\u9650\u9884\u8BBE","Security preset":"\u5B89\u5168\u9884\u8BBE",Preset:"\u9884\u8BBE",Turbo:"\u6781\u901F\u6A21\u5F0F (Turbo)","Turbo mode":"\u6781\u901F\u6A21\u5F0F",Auto:"\u667A\u80FD\u81EA\u52A8","Auto (detected)":"\u81EA\u52A8\uFF08\u5DF2\u68C0\u6D4B\uFF09","Always Proceed":"\u59CB\u7EC8\u81EA\u52A8\u6267\u884C","Request Review":"\u6BCF\u6B21\u8BF7\u6C42\u5BA1\u6838","Proceed in Sandbox":"\u4EC5\u5728\u6C99\u76D2\u5185\u81EA\u52A8\u6267\u884C","Always Ask":"\u59CB\u7EC8\u8BE2\u95EE","Inherit Global":"\u7EE7\u627F\u5168\u5C40\u8BBE\u7F6E",Allow:"\u5141\u8BB8",Deny:"\u62D2\u7EDD",Block:"\u62E6\u622A",Disabled:"\u5DF2\u7981\u7528","Disabled by organization policy":"\u5DF2\u7531\u7EC4\u7EC7\u7B56\u7565\u7981\u7528","File Permissions":"\u6587\u4EF6\u6743\u9650","File access rules":"\u6587\u4EF6\u8BBF\u95EE\u89C4\u5219","File reads":"\u6587\u4EF6\u8BFB\u53D6","File writes":"\u6587\u4EF6\u5199\u5165","Read files":"\u8BFB\u53D6\u6587\u4EF6","Write files":"\u5199\u5165\u6587\u4EF6","Outside of folders file access policy":"\u5DE5\u4F5C\u533A\u5916\u6587\u4EF6\u8BBF\u95EE\u7B56\u7565","Network Permissions":"\u7F51\u7EDC\u6743\u9650","Network access rules":"\u7F51\u7EDC\u8BBF\u95EE\u89C4\u5219","Read URLs":"\u8BFB\u53D6\u7F51\u9875\u94FE\u63A5","Execute URLs":"\u6267\u884C\u7F51\u9875\u64CD\u4F5C","Tool Permissions":"\u5DE5\u5177\u6743\u9650","Tool permissions":"\u5DE5\u5177\u6743\u9650","Plugin permissions":"\u63D2\u4EF6\u6743\u9650","Terminal & Tooling Permissions":"\u7EC8\u7AEF\u4E0E\u5DE5\u5177\u6743\u9650","Terminal Commands":"\u7EC8\u7AEF\u547D\u4EE4","Terminal commands":"\u7EC8\u7AEF\u547D\u4EE4","Terminal command auto execution":"\u7EC8\u7AEF\u547D\u4EE4\u81EA\u52A8\u6267\u884C\u7B56\u7565","Terminal placement":"\u7EC8\u7AEF\u663E\u793A\u4F4D\u7F6E","Terminal window":"\u7EC8\u7AEF\u7A97\u53E3",Terminals:"\u7EC8\u7AEF\u5217\u8868","Standalone Terminals":"\u72EC\u7ACB\u7EC8\u7AEF","Enable sandbox mode":"\u542F\u7528\u5B89\u5168\u6C99\u76D2\u6A21\u5F0F","Enable terminal sandbox":"\u542F\u7528\u7EC8\u7AEF\u6C99\u76D2\u9694\u79BB","Commands Outside Sandbox":"\u6C99\u76D2\u5916\u547D\u4EE4","Commands outside sandbox":"\u6C99\u76D2\u5916\u547D\u4EE4","Unsandboxed commands":"\u975E\u6C99\u76D2\u547D\u4EE4","Command setup script":"\u547D\u4EE4\u524D\u7F6E\u521D\u59CB\u5316\u811A\u672C","GitHub Permissions":"GitHub \u6743\u9650","GitHub Policies":"GitHub \u8BBF\u95EE\u7B56\u7565","GitHub Personal Access Token":"GitHub \u4E2A\u4EBA\u8BBF\u95EE\u4EE4\u724C","GitHub Repositories":"GitHub \u4ED3\u5E93","GitHub: not signed in":"GitHub\uFF1A\u672A\u767B\u5F55","Connect GitHub":"\u8FDE\u63A5 GitHub","Organization Allowed Domains (Read-Only)":"\u7EC4\u7EC7\u5141\u8BB8\u57DF\u540D\uFF08\u53EA\u8BFB\uFF09","Access grants":"\u8BBF\u95EE\u6388\u6743","Admin escalation":"\u7BA1\u7406\u5458\u63D0\u6743","Enter to send":"\u6309 Enter \u952E\u53D1\u9001\u6D88\u606F","Send message":"\u53D1\u9001\u6D88\u606F\u5FEB\u6377\u952E","Send Now":"\u7ACB\u5373\u53D1\u9001","Send reply":"\u53D1\u9001\u56DE\u590D","Send Immediately":"\u7ACB\u5373\u6253\u65AD\u5E76\u53D1\u9001",Queue:"\u6392\u961F\u7B49\u5F85\u5F53\u524D\u8F6E\u6B21\u5B8C\u6210","Queued messages":"\u6392\u961F\u6D88\u606F\u7B56\u7565","Submit Prompt (Alternate to Enter)":"\u63D0\u4EA4\u6D88\u606F\uFF08\u66FF\u4EE3 Enter\uFF09","Message input":"\u6D88\u606F\u8F93\u5165\u6846","Ask anything, @ to mention, / for actions":"\u968F\u4FBF\u95EE\u70B9\u4EC0\u4E48\uFF0C@ \u63D0\u53CA\u6587\u4EF6\uFF0C/ \u89E6\u53D1\u5FEB\u6377\u6307\u4EE4","Typeahead menu":"\u5FEB\u6377\u8865\u5168\u83DC\u5355","Notification Preferences":"\u901A\u77E5\u504F\u597D\u8BBE\u7F6E","Enable Notifications":"\u542F\u7528\u901A\u77E5","Enable notifications for agent":"\u5F00\u542F\u667A\u80FD\u4F53\u7CFB\u7EDF\u901A\u77E5","Enable sounds for agent":"\u5F00\u542F\u667A\u80FD\u4F53\u63D0\u793A\u97F3",Sound:"\u58F0\u97F3",Volume:"\u97F3\u91CF",Voice:"\u8BED\u97F3","Voice engine":"\u8BED\u97F3\u5F15\u64CE","Voice dictation unavailable":"\u8BED\u97F3\u542C\u5199\u6682\u4E0D\u53EF\u7528",Microphone:"\u9EA6\u514B\u98CE","Mute Voice Mic":"\u9759\u97F3\u9EA6\u514B\u98CE","Mute Voice Speaker":"\u9759\u97F3\u8BED\u97F3\u64AD\u62A5","Start Voice Recording":"\u5F00\u59CB\u8BED\u97F3\u5F55\u5236","Stop Voice Recording":"\u505C\u6B62\u8BED\u97F3\u5F55\u5236","Toggle Voice Recording":"\u5207\u6362\u8BED\u97F3\u5F55\u5236","Save audio recordings":"\u4FDD\u5B58\u8BED\u97F3\u5F55\u97F3",Recordings:"\u5F55\u97F3\u8BB0\u5F55","Delete all recordings?":"\u5220\u9664\u5168\u90E8\u5F55\u97F3\u8BB0\u5F55\uFF1F","Model Credits":"\u6A21\u578B\u79EF\u5206","Model Quota":"\u6A21\u578B\u914D\u989D","Model quota reached":"\u5DF2\u8FBE\u6A21\u578B\u914D\u989D\u4E0A\u9650","Baseline model quota reached":"\u5DF2\u8FBE\u57FA\u7840\u6A21\u578B\u914D\u989D\u4E0A\u9650","Model selection":"\u6A21\u578B\u9009\u62E9","Select Model":"\u9009\u62E9\u6A21\u578B","Select another model":"\u9009\u62E9\u5176\u4ED6\u6A21\u578B","Select Model to Send Message":"\u9009\u62E9\u6A21\u578B\u53D1\u9001\u6D88\u606F","No Model Selected":"\u672A\u9009\u62E9\u6A21\u578B","No Models Available":"\u6682\u65E0\u53EF\u7528\u6A21\u578B","Error Loading Models":"\u52A0\u8F7D\u6A21\u578B\u5217\u8868\u5931\u8D25","Enable AI credit overages":"\u5141\u8BB8\u8D85\u51FA\u914D\u989D\u540E\u4F7F\u7528 AI \u79EF\u5206","Enable Overages":"\u542F\u7528\u8D85\u989D\u8BA1\u8D39","Insufficient AI Credits":"AI \u79EF\u5206\u4E0D\u8DB3","Purchase Credits":"\u8D2D\u4E70\u79EF\u5206","Pay As You Go":"\u6309\u91CF\u4ED8\u8D39",Subscription:"\u8BA2\u9605\u8BA1\u5212","See Plans":"\u67E5\u770B\u8BA2\u9605\u65B9\u6848","Plan upgrade required":"\u9700\u8981\u5347\u7EA7\u8BA2\u9605\u65B9\u6848","Refresh quota and credits data":"\u5237\u65B0\u914D\u989D\u4E0E\u79EF\u5206\u6570\u636E",Orchestrator:"\u4EFB\u52A1\u7F16\u6392\u5668","Orchestrator Model":"\u7F16\u6392\u4E3B\u6A21\u578B","Orchestrator Settings":"\u7F16\u6392\u5668\u8BBE\u7F6E","Executor Model":"\u6267\u884C\u5B50\u6A21\u578B","Coordinator settings":"\u534F\u8C03\u5668\u8BBE\u7F6E","Best of N":"\u591A\u8DEF\u4F18\u9009 (Best of N)","Best-of-N Started":"\u5DF2\u542F\u52A8\u591A\u8DEF\u4F18\u9009","Best-of-N Ended":"\u591A\u8DEF\u4F18\u9009\u5DF2\u7ED3\u675F","Use full Git clones for Best of N":"\u591A\u8DEF\u4F18\u9009\u4F7F\u7528\u5B8C\u6574 Git \u514B\u9686","Use full VCS clones for Best of N":"\u591A\u8DEF\u4F18\u9009\u4F7F\u7528\u5B8C\u6574\u7248\u672C\u5E93\u514B\u9686","Not signed in":"\u672A\u767B\u5F55","Sign in again":"\u91CD\u65B0\u767B\u5F55","Sign-in required":"\u9700\u8981\u767B\u5F55","Log back in":"\u91CD\u65B0\u767B\u5F55",Authenticate:"\u8EAB\u4EFD\u8BA4\u8BC1","Authentication expired":"\u767B\u5F55\u51ED\u636E\u5DF2\u8FC7\u671F","Set up authentication":"\u914D\u7F6E\u8EAB\u4EFD\u8BA4\u8BC1",Unauthenticated:"\u672A\u8BA4\u8BC1","Go to Accounts":"\u524D\u5F80\u8D26\u53F7\u8BBE\u7F6E","Continue with Google":"\u4F7F\u7528 Google \u8D26\u53F7\u7EE7\u7EED","Continue with Google Cloud":"\u4F7F\u7528 Google Cloud \u7EE7\u7EED",Nickname:"\u6635\u79F0",Email:"\u90AE\u7BB1",Owner:"\u6240\u6709\u8005",Members:"\u6210\u5458","User type":"\u7528\u6237\u7C7B\u578B","Marketing emails":"\u4EA7\u54C1\u8D44\u8BAF\u90AE\u4EF6","Keybinding Scheme":"\u5FEB\u6377\u952E\u65B9\u6848","VS Code Default":"VS Code \u9ED8\u8BA4\u65B9\u6848","Antigravity (AGY) Style":"Antigravity (AGY) \u98CE\u683C","Customize Shortcuts":"\u81EA\u5B9A\u4E49\u5FEB\u6377\u952E","Open Keyboard Shortcuts":"\u6253\u5F00\u952E\u76D8\u5FEB\u6377\u952E","Add Shortcut":"\u6DFB\u52A0\u5FEB\u6377\u952E","Edit Shortcut":"\u7F16\u8F91\u5FEB\u6377\u952E","Remove Shortcut":"\u79FB\u9664\u5FEB\u6377\u952E","Reset All to Defaults":"\u5168\u90E8\u91CD\u7F6E\u4E3A\u9ED8\u8BA4","Reset to Default":"\u6062\u590D\u9ED8\u8BA4",Workspaces:"\u5DE5\u4F5C\u533A\u5217\u8868",Worktree:"\u5DE5\u4F5C\u6811 (Worktree)","New Workspace":"\u65B0\u5EFA\u5DE5\u4F5C\u533A","New Worktree":"\u65B0\u5EFA\u5DE5\u4F5C\u6811","Previous Worktrees":"\u5386\u53F2\u5DE5\u4F5C\u6811","Archive Workspace":"\u5F52\u6863\u5DE5\u4F5C\u533A","Current workspace":"\u5F53\u524D\u5DE5\u4F5C\u533A","Default workspace VCS":"\u9ED8\u8BA4\u5DE5\u4F5C\u533A\u7248\u672C\u63A7\u5236","New conversation button":"\u65B0\u5EFA\u5BF9\u8BDD\u6309\u94AE\u884C\u4E3A","Run in your current workspace":"\u5728\u5F53\u524D\u5DE5\u4F5C\u533A\u4E2D\u8FD0\u884C","Run in a new worktree":"\u5728\u72EC\u7ACB\u65B0\u5DE5\u4F5C\u6811\u4E2D\u8FD0\u884C","Sync JJ worktrees to head":"\u542F\u52A8\u65F6\u540C\u6B65 JJ \u5DE5\u4F5C\u6811\u81F3\u6700\u65B0","Local Checkout":"\u672C\u5730\u68C0\u51FA","Clone from Remote":"\u4ECE\u8FDC\u7A0B\u514B\u9686","Clone from This Computer":"\u4ECE\u672C\u673A\u514B\u9686","This Computer":"\u672C\u673A\u7535\u8111","This computer":"\u672C\u673A\u7535\u8111","Switch to This Computer":"\u5207\u6362\u5230\u672C\u673A","Runs on this computer":"\u5728\u672C\u673A\u8FD0\u884C","Runs remotely":"\u5728\u4E91\u7AEF\u8FDC\u7A0B\u8FD0\u884C","Remote Control":"\u8FDC\u7A0B\u63A7\u5236","Enable Remote Control":"\u542F\u7528\u8FDC\u7A0B\u63A7\u5236","Remote Control Instances":"\u8FDC\u7A0B\u63A7\u5236\u5B9E\u4F8B","Remote Control link":"\u8FDC\u7A0B\u63A7\u5236\u94FE\u63A5","Remote Agents Data":"\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E","Delete all Remote Agents data":"\u5220\u9664\u5168\u90E8\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E","Delete All Remote Agents Data?":"\u786E\u8BA4\u5220\u9664\u5168\u90E8\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E\uFF1F","Device name":"\u8BBE\u5907\u540D\u79F0","Enter device name...":"\u8F93\u5165\u8BBE\u5907\u540D\u79F0\u2026","Open in Remote Control":"\u5728\u8FDC\u7A0B\u63A7\u5236\u4E2D\u6253\u5F00","SSH Config":"SSH \u914D\u7F6E","SSH Host":"SSH \u4E3B\u673A",Environment:"\u8FD0\u884C\u73AF\u5883",Environments:"\u73AF\u5883\u7BA1\u7406","Host environment":"\u5BBF\u4E3B\u73AF\u5883","Operating system":"\u64CD\u4F5C\u7CFB\u7EDF","MCP Servers":"MCP \u670D\u52A1","MCP servers":"MCP \u670D\u52A1","MCP Tools":"MCP \u5DE5\u5177","MCP tools":"MCP \u5DE5\u5177","Add MCP Server":"\u6DFB\u52A0 MCP \u670D\u52A1","Add MCP Servers":"\u6DFB\u52A0 MCP \u670D\u52A1","Delete MCP Server":"\u5220\u9664 MCP \u670D\u52A1","Installed MCP Servers":"\u5DF2\u5B89\u88C5\u7684 MCP \u670D\u52A1","Refresh MCP servers":"\u5237\u65B0 MCP \u670D\u52A1","View MCP servers":"\u67E5\u770B MCP \u670D\u52A1","Search MCP servers by name":"\u6309\u540D\u79F0\u641C\u7D22 MCP \u670D\u52A1","Manage Hooks":"\u7BA1\u7406\u94A9\u5B50 (Hooks)","Manage hooks":"\u7BA1\u7406\u94A9\u5B50","Add Hook Card":"\u6DFB\u52A0\u94A9\u5B50\u5361\u7247","Delete Hook":"\u5220\u9664\u94A9\u5B50","Delete Handler":"\u5220\u9664\u5904\u7406\u5668","New hook name":"\u65B0\u94A9\u5B50\u540D\u79F0","Custom Agents":"\u81EA\u5B9A\u4E49\u667A\u80FD\u4F53","Default Customizations":"\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u9879","Include Jetski default customizations":"\u5305\u542B\u5185\u7F6E\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u6280\u80FD\u4E0E\u89C4\u5219","Customize Global Skills":"\u81EA\u5B9A\u4E49\u5168\u5C40\u6280\u80FD","Skills & Rules":"\u6280\u80FD\u4E0E\u89C4\u5219","Active Skills":"\u5DF2\u542F\u7528\u6280\u80FD","Browse rules":"\u6D4F\u89C8\u89C4\u5219","Browse MCP resources":"\u6D4F\u89C8 MCP \u8D44\u6E90","Delete Skill":"\u5220\u9664\u6280\u80FD",Marketplace:"\u6269\u5C55\u5E02\u573A","Browse the Marketplace":"\u6D4F\u89C8\u6269\u5C55\u5E02\u573A","Explore the plugin marketplace":"\u63A2\u7D22\u63D2\u4EF6\u5E02\u573A","Create a Plugin with the Agent":"\u8BA9\u667A\u80FD\u4F53\u521B\u5EFA\u63D2\u4EF6","Currently installed":"\u5F53\u524D\u5DF2\u5B89\u88C5",Installed:"\u5DF2\u5B89\u88C5","Installed separately":"\u5355\u72EC\u5B89\u88C5",Bundles:"\u7EC4\u5408\u5305","UI Plugins":"\u754C\u9762\u63D2\u4EF6","UI plugins":"\u754C\u9762\u63D2\u4EF6","More Plugins":"\u66F4\u591A\u63D2\u4EF6",Connectors:"\u8FDE\u63A5\u5668","Search connectors":"\u641C\u7D22\u8FDE\u63A5\u5668","Context Providers":"\u4E0A\u4E0B\u6587\u63D0\u4F9B\u5668","Loading installed plugins...":"\u6B63\u5728\u52A0\u8F7D\u5DF2\u5B89\u88C5\u63D2\u4EF6\u2026","Loading apps...":"\u6B63\u5728\u52A0\u8F7D\u5E94\u7528\u2026","Setup required":"\u9700\u8981\u5B8C\u6210\u914D\u7F6E","Plugin update required":"\u9700\u8981\u66F4\u65B0\u63D2\u4EF6",Labs:"\u5B9E\u9A8C\u5BA4\u529F\u80FD",Developer:"\u5F00\u53D1\u8005\u9009\u9879","Danger Zone":"\u5371\u9669\u64CD\u4F5C\u533A","Download Diagnostics":"\u4E0B\u8F7D\u8BCA\u65AD\u62A5\u544A","Print telemetry to the console":"\u5728\u63A7\u5236\u53F0\u6253\u5370\u9065\u6D4B\u65E5\u5FD7","Override feature environment":"\u8986\u76D6\u7279\u6027\u5F00\u5173\u73AF\u5883","Provide Feedback":"\u63D0\u4EA4\u53CD\u9988","Send feedback as":"\u53CD\u9988\u63D0\u4EA4\u8EAB\u4EFD","Attach Antigravity server logs":"\u9644\u5E26 Antigravity \u670D\u52A1\u65E5\u5FD7","New Project":"\u65B0\u5EFA\u9879\u76EE","Create Project":"\u521B\u5EFA\u9879\u76EE","Project Settings":"\u9879\u76EE\u8BBE\u7F6E","Project Name":"\u9879\u76EE\u540D\u79F0","Project options":"\u9879\u76EE\u9009\u9879","Open project settings":"\u6253\u5F00\u9879\u76EE\u8BBE\u7F6E","Archive project":"\u5F52\u6863\u9879\u76EE","Enter project name...":"\u8F93\u5165\u9879\u76EE\u540D\u79F0\u2026","New Group":"\u65B0\u5EFA\u5206\u7EC4","Group name":"\u5206\u7EC4\u540D\u79F0","Group By":"\u5206\u7EC4\u65B9\u5F0F","Sort By":"\u6392\u5E8F\u65B9\u5F0F","Sort Conversations":"\u6392\u5E8F\u5BF9\u8BDD","Custom Order":"\u81EA\u5B9A\u4E49\u6392\u5E8F","Manual Order":"\u624B\u52A8\u6392\u5E8F","Last Activity":"\u6309\u6700\u8FD1\u6D3B\u52A8","Last Updated":"\u6309\u6700\u540E\u66F4\u65B0","Last Prompt":"\u6309\u6700\u540E\u63D0\u95EE","Last 7 days":"\u6700\u8FD1 7 \u5929","Any time":"\u4E0D\u9650\u65F6\u95F4","Move to Group":"\u79FB\u81F3\u5206\u7EC4","Move to New Group":"\u79FB\u81F3\u65B0\u5206\u7EC4","Remove from Group":"\u79FB\u51FA\u5206\u7EC4","Rename Group":"\u91CD\u547D\u540D\u5206\u7EC4","Move Conversation Up":"\u4E0A\u79FB\u5BF9\u8BDD","Move Conversation Down":"\u4E0B\u79FB\u5BF9\u8BDD","Move Up":"\u4E0A\u79FB","Move Down":"\u4E0B\u79FB","Pin This Conversation":"\u7F6E\u9876\u6B64\u5BF9\u8BDD","Unpin This Conversation":"\u53D6\u6D88\u7F6E\u9876\u6B64\u5BF9\u8BDD","Pin / Unpin Conversation":"\u7F6E\u9876 / \u53D6\u6D88\u7F6E\u9876\u5BF9\u8BDD","Rename Conversation":"\u91CD\u547D\u540D\u5BF9\u8BDD","Rename This Conversation":"\u91CD\u547D\u540D\u6B64\u5BF9\u8BDD","Archive This Conversation":"\u5F52\u6863\u6B64\u5BF9\u8BDD","Delete Conversation":"\u5220\u9664\u5BF9\u8BDD","Conversation Archived":"\u5BF9\u8BDD\u5DF2\u5F52\u6863","Conversation Unarchived":"\u5BF9\u8BDD\u5DF2\u53D6\u6D88\u5F52\u6863","Conversation ID":"\u5BF9\u8BDD ID","Conversation Name":"\u5BF9\u8BDD\u540D\u79F0","Conversation name":"\u5BF9\u8BDD\u540D\u79F0","Conversation steps":"\u5BF9\u8BDD\u6B65\u9AA4","Copy Conversation ID":"\u590D\u5236\u5BF9\u8BDD ID","Copy Conversation Markdown":"\u590D\u5236\u5BF9\u8BDD\u4E3A Markdown","Conversation copied as Markdown to clipboard":"\u5DF2\u5C06\u5BF9\u8BDD\u590D\u5236\u4E3A Markdown","Mark All as Read":"\u5168\u90E8\u6807\u4E3A\u5DF2\u8BFB","Mark This Conversation as Read":"\u6807\u4E3A\u5DF2\u8BFB","Mark This Conversation as Unread":"\u6807\u4E3A\u672A\u8BFB",Unread:"\u672A\u8BFB",Inbox:"\u6536\u4EF6\u7BB1",Pinned:"\u5DF2\u7F6E\u9876","Pinned Actions":"\u7F6E\u9876\u64CD\u4F5C",Recent:"\u6700\u8FD1","Recent Files":"\u6700\u8FD1\u6587\u4EF6","Recent files":"\u6700\u8FD1\u6587\u4EF6",Fork:"\u521B\u5EFA\u5206\u652F\u5BF9\u8BDD","Fork conversation in this folder":"\u5728\u6B64\u76EE\u5F55\u5206\u53C9\u5BF9\u8BDD","Fork in New Workspace":"\u5728\u65B0\u5DE5\u4F5C\u533A\u4E2D\u5206\u53C9","Fork in Shared Workspace":"\u5728\u5171\u4EAB\u5DE5\u4F5C\u533A\u4E2D\u5206\u53C9","Side Question":"\u4FA7\u8FB9\u8FFD\u95EE","Side Questions":"\u4FA7\u8FB9\u8FFD\u95EE\u5217\u8868","New Side Question":"\u65B0\u5EFA\u4FA7\u8FB9\u8FFD\u95EE","Delete Side Question":"\u5220\u9664\u4FA7\u8FB9\u8FFD\u95EE","Side Question Selection":"\u9488\u5BF9\u9009\u4E2D\u5185\u5BB9\u8FFD\u95EE",Quote:"\u5F15\u7528","Quote Selection":"\u5F15\u7528\u9009\u4E2D\u5185\u5BB9","Add to Chat":"\u6DFB\u52A0\u5230\u5BF9\u8BDD","Add to Chat/Quote":"\u6DFB\u52A0\u5230\u5BF9\u8BDD / \u5F15\u7528","Add inline comment":"\u6DFB\u52A0\u884C\u5185\u6279\u6CE8","Add screenshot to conversation":"\u6DFB\u52A0\u622A\u56FE\u5230\u5BF9\u8BDD",Comment:"\u6279\u6CE8",Comments:"\u6279\u6CE8\u5217\u8868","Comment on Selection":"\u5BF9\u9009\u4E2D\u5185\u5BB9\u6279\u6CE8","Edit comment":"\u7F16\u8F91\u6279\u6CE8","Delete comment":"\u5220\u9664\u6279\u6CE8","Discard comment draft":"\u653E\u5F03\u6279\u6CE8\u8349\u7A3F","Resume comment draft":"\u7EE7\u7EED\u7F16\u8F91\u6279\u6CE8\u8349\u7A3F",Resolved:"\u5DF2\u89E3\u51B3","Copy Content":"\u590D\u5236\u5185\u5BB9","Copy Message":"\u590D\u5236\u6D88\u606F","Copy Path":"\u590D\u5236\u8DEF\u5F84","Copy File Path":"\u590D\u5236\u6587\u4EF6\u8DEF\u5F84","Copy File Name":"\u590D\u5236\u6587\u4EF6\u540D","Copy Link":"\u590D\u5236\u94FE\u63A5","Copy Link Address":"\u590D\u5236\u94FE\u63A5\u5730\u5740","Copy Image":"\u590D\u5236\u56FE\u7247","Copy Image Address":"\u590D\u5236\u56FE\u7247\u5730\u5740","Copy Config File Path":"\u590D\u5236\u914D\u7F6E\u6587\u4EF6\u8DEF\u5F84","Copy Trajectory ID":"\u590D\u5236\u8F68\u8FF9 ID","Copy command":"\u590D\u5236\u547D\u4EE4","Copy debug info":"\u590D\u5236\u8C03\u8BD5\u4FE1\u606F","Copy full URL to clipboard":"\u590D\u5236\u5B8C\u6574\u94FE\u63A5\u5230\u526A\u8D34\u677F",Cut:"\u526A\u5207",Paste:"\u7C98\u8D34","Select All":"\u5168\u9009",Undo:"\u64A4\u9500","Undo to Here":"\u64A4\u9500\u5230\u6B64\u5904","Confirm Undo":"\u786E\u8BA4\u64A4\u9500",Discard:"\u653E\u5F03","Discard unstaged changes":"\u653E\u5F03\u672A\u6682\u5B58\u66F4\u6539","Revert file changes":"\u8FD8\u539F\u6587\u4EF6\u66F4\u6539","Stage change":"\u6682\u5B58\u66F4\u6539","Unstage change":"\u53D6\u6D88\u6682\u5B58","Staged Changes":"\u5DF2\u6682\u5B58\u66F4\u6539","Include unstaged changes":"\u5305\u542B\u672A\u6682\u5B58\u66F4\u6539",Changes:"\u66F4\u6539","Files Changed":"\u5DF2\u53D8\u66F4\u6587\u4EF6","Modified Files":"\u5DF2\u4FEE\u6539\u6587\u4EF6",Branch:"\u5206\u652F","Branch Changes":"\u5206\u652F\u66F4\u6539",Commit:"\u63D0\u4EA4",Amend:"\u4FEE\u8865\u63D0\u4EA4",Push:"\u63A8\u9001","Pull Requests":"\u62C9\u53D6\u8BF7\u6C42 (PR)",Untracked:"\u672A\u8DDF\u8E2A","Untracked (Unstaged)":"\u672A\u8DDF\u8E2A\uFF08\u672A\u6682\u5B58\uFF09",Uncommitted:"\u672A\u63D0\u4EA4",Added:"\u5DF2\u65B0\u589E","Added (Staged)":"\u5DF2\u65B0\u589E\uFF08\u5DF2\u6682\u5B58\uFF09",Modified:"\u5DF2\u4FEE\u6539",Renamed:"\u5DF2\u91CD\u547D\u540D",Repo:"\u4ED3\u5E93",Repository:"\u4EE3\u7801\u4ED3\u5E93","Search branches":"\u641C\u7D22\u5206\u652F","Search Conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations...":"\u641C\u7D22\u5BF9\u8BDD\u2026","Search for conversations...":"\u641C\u7D22\u5386\u53F2\u5BF9\u8BDD\u2026","Search customizations...":"\u641C\u7D22\u81EA\u5B9A\u4E49\u9879\u2026","Search file contents...":"\u641C\u7D22\u6587\u4EF6\u5185\u5BB9\u2026","Search for commands...":"\u641C\u7D22\u547D\u4EE4\u2026","Search projects...":"\u641C\u7D22\u9879\u76EE\u2026","Search sites":"\u641C\u7D22\u7AD9\u70B9","Search sites...":"\u641C\u7D22\u7AD9\u70B9\u2026",Filter:"\u7B5B\u9009",Filters:"\u7B5B\u9009\u6761\u4EF6","Filter files...":"\u7B5B\u9009\u6587\u4EF6\u2026","Filter resources...":"\u7B5B\u9009\u8D44\u6E90\u2026","Filter rows...":"\u7B5B\u9009\u884C\u2026","Clear Search":"\u6E05\u7A7A\u641C\u7D22",Find:"\u67E5\u627E","Find in Conversation":"\u5728\u5BF9\u8BDD\u4E2D\u67E5\u627E","Find in Pane":"\u5728\u9762\u677F\u4E2D\u67E5\u627E","Find References":"\u67E5\u627E\u5F15\u7528","Next match":"\u4E0B\u4E00\u4E2A\u5339\u914D","Previous match":"\u4E0A\u4E00\u4E2A\u5339\u914D","Command Palette":"\u547D\u4EE4\u9762\u677F","Open Command Palette":"\u6253\u5F00\u547D\u4EE4\u9762\u677F","Open Settings":"\u6253\u5F00\u8BBE\u7F6E","Open Preferences":"\u6253\u5F00\u504F\u597D\u8BBE\u7F6E","Open Search":"\u6253\u5F00\u641C\u7D22","Open File":"\u6253\u5F00\u6587\u4EF6","Open File Search":"\u6253\u5F00\u6587\u4EF6\u641C\u7D22","Open Folder":"\u6253\u5F00\u6587\u4EF6\u5939","Open Folder (Interactive)":"\u6253\u5F00\u6587\u4EF6\u5939\uFF08\u4EA4\u4E92\u6A21\u5F0F\uFF09","Open Conversation Picker":"\u6253\u5F00\u5BF9\u8BDD\u9009\u62E9\u5668","Open Workspace Selector":"\u6253\u5F00\u5DE5\u4F5C\u533A\u9009\u62E9\u5668","Show in folder":"\u5728\u6587\u4EF6\u5939\u4E2D\u663E\u793A","Show Details":"\u663E\u793A\u8BE6\u60C5","Collapse All Folders":"\u6298\u53E0\u6240\u6709\u6587\u4EF6\u5939","Expand All Folders":"\u5C55\u5F00\u6240\u6709\u6587\u4EF6\u5939","Close Tab":"\u5173\u95ED\u6807\u7B7E\u9875","Close Other Tabs":"\u5173\u95ED\u5176\u4ED6\u6807\u7B7E\u9875","Close Tabs to the Left":"\u5173\u95ED\u5DE6\u4FA7\u6807\u7B7E\u9875","Close Tabs to the Right":"\u5173\u95ED\u53F3\u4FA7\u6807\u7B7E\u9875","Reopen Closed Tab":"\u91CD\u65B0\u6253\u5F00\u5DF2\u5173\u95ED\u6807\u7B7E\u9875","Close (Esc)":"\u5173\u95ED (Esc)",Split:"\u5206\u5C4F","Split Right":"\u5411\u53F3\u5206\u5C4F","Split Down":"\u5411\u4E0B\u5206\u5C4F","Split Terminal":"\u62C6\u5206\u7EC8\u7AEF","Split Conversation Horizontally":"\u6C34\u5E73\u62C6\u5206\u5BF9\u8BDD","Split Conversation Vertically":"\u5782\u76F4\u62C6\u5206\u5BF9\u8BDD","Equalize Split Panes":"\u5747\u5206\u5206\u5C4F\u5BBD\u5EA6","Remove from Split":"\u79FB\u51FA\u5206\u5C4F","New Terminal Tab":"\u65B0\u5EFA\u7EC8\u7AEF\u6807\u7B7E\u9875","Kill Terminal":"\u7EC8\u6B62\u7EC8\u7AEF","Toggle Sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle Side Panel":"\u5207\u6362\u53F3\u4FA7\u9762\u677F","Toggle Maximize Side Panel":"\u6700\u5927\u5316 / \u8FD8\u539F\u4FA7\u8FB9\u9762\u677F","Toggle Overview Panel":"\u5207\u6362\u6982\u89C8\u9762\u677F","Toggle Terminal":"\u5207\u6362\u7EC8\u7AEF","Toggle Word Wrap":"\u5207\u6362\u81EA\u52A8\u6362\u884C","Toggle Between Light/Dark Themes":"\u5207\u6362\u6D45\u8272 / \u6DF1\u8272\u4E3B\u9898","Toggle Model Selector":"\u5207\u6362\u6A21\u578B\u9009\u62E9\u5668","Toggle Project Selector":"\u5207\u6362\u9879\u76EE\u9009\u62E9\u5668","Toggle Environment Selector":"\u5207\u6362\u73AF\u5883\u9009\u62E9\u5668",Zoom:"\u7F29\u653E","Zoom In":"\u653E\u5927","Zoom Out":"\u7F29\u5C0F","Zoom in (+)":"\u653E\u5927 (+)","Zoom out (-)":"\u7F29\u5C0F (-)","Reset Zoom":"\u91CD\u7F6E\u7F29\u653E","Reset zoom (0)":"\u91CD\u7F6E\u7F29\u653E (0)",Maximize:"\u6700\u5927\u5316",Minimize:"\u6700\u5C0F\u5316","Keep Open":"\u4FDD\u6301\u6253\u5F00","Accept Step":"\u63A5\u53D7\u6B64\u6B65\u9AA4","Reject Step":"\u62D2\u7EDD\u6B64\u6B65\u9AA4",Accept:"\u63A5\u53D7","Proceed with Plan":"\u6309\u8BA1\u5212\u7EE7\u7EED\u6267\u884C","Cancel Generation":"\u53D6\u6D88\u751F\u6210","Cancel Sending Message":"\u53D6\u6D88\u53D1\u9001\u6D88\u606F","Cancel Task":"\u53D6\u6D88\u4EFB\u52A1","Cancel All Tasks":"\u53D6\u6D88\u5168\u90E8\u4EFB\u52A1","Interrupt Agent":"\u4E2D\u65AD\u667A\u80FD\u4F53","Stop Subagent":"\u505C\u6B62\u5B50\u4EE3\u7406","Stop subagent":"\u505C\u6B62\u5B50\u4EE3\u7406","Stop All Subagents":"\u505C\u6B62\u6240\u6709\u5B50\u4EE3\u7406","Stop this agent":"\u505C\u6B62\u6B64\u667A\u80FD\u4F53","Stop Editing":"\u505C\u6B62\u7F16\u8F91","Subagent ended":"\u5B50\u4EE3\u7406\u5DF2\u7ED3\u675F","Loading subagent...":"\u6B63\u5728\u52A0\u8F7D\u5B50\u4EE3\u7406\u2026",Compacting:"\u6B63\u5728\u538B\u7F29\u4E0A\u4E0B\u6587","Agent Edits":"\u667A\u80FD\u4F53\u7F16\u8F91","Agent terminated due to error":"\u667A\u80FD\u4F53\u56E0\u9519\u8BEF\u7EC8\u6B62","Main Agent":"\u4E3B\u667A\u80FD\u4F53","Good Response":"\u56DE\u590D\u6709\u5E2E\u52A9","Bad Response":"\u56DE\u590D\u4E0D\u6EE1\u610F","Action required":"\u9700\u8981\u4F60\u7684\u64CD\u4F5C","Needs Input":"\u7B49\u5F85\u8F93\u5165","Needs attention":"\u9700\u8981\u5173\u6CE8","Verification required":"\u9700\u8981\u9A8C\u8BC1","Complete verification":"\u5B8C\u6210\u9A8C\u8BC1",Ready:"\u5C31\u7EEA",Idle:"\u7A7A\u95F2",Working:"\u5904\u7406\u4E2D",Starting:"\u6B63\u5728\u542F\u52A8",Stalled:"\u5DF2\u505C\u6EDE",Stopped:"\u5DF2\u505C\u6B62",Online:"\u5728\u7EBF",Offline:"\u79BB\u7EBF",Active:"\u6D3B\u8DC3",Pending:"\u7B49\u5F85\u4E2D",Sent:"\u5DF2\u53D1\u9001",Failed:"\u5931\u8D25",Dismiss:"\u5FFD\u7565",Dismissed:"\u5DF2\u5FFD\u7565","Got it":"\u77E5\u9053\u4E86","Learn more":"\u4E86\u89E3\u66F4\u591A","Try again":"\u91CD\u8BD5",Reload:"\u91CD\u65B0\u52A0\u8F7D",Restore:"\u6062\u590D",Connect:"\u8FDE\u63A5",Disconnect:"\u65AD\u5F00\u8FDE\u63A5",Details:"\u8BE6\u60C5",More:"\u66F4\u591A","More actions":"\u66F4\u591A\u64CD\u4F5C",Actions:"\u64CD\u4F5C",Options:"\u9009\u9879",Navigation:"\u5BFC\u822A",View:"\u89C6\u56FE",Output:"\u8F93\u51FA",Logs:"\u65E5\u5FD7",Status:"\u72B6\u6001",Time:"\u65F6\u95F4","Time Zone":"\u65F6\u533A",Schedule:"\u5B9A\u65F6\u8BA1\u5212","Change schedule":"\u4FEE\u6539\u8BA1\u5212","On a schedule":"\u6309\u5B9A\u65F6\u8BA1\u5212","When something happens":"\u5F53\u4E8B\u4EF6\u53D1\u751F\u65F6","Every hour":"\u6BCF\u5C0F\u65F6","Every day":"\u6BCF\u5929","Every weekday":"\u6BCF\u4E2A\u5DE5\u4F5C\u65E5","Every week":"\u6BCF\u5468","Day of the week":"\u661F\u671F\u51E0","Day of the month":"\u6BCF\u6708\u51E0\u53F7","How often":"\u6267\u884C\u9891\u7387","Repeat unit":"\u91CD\u590D\u5355\u4F4D","Number of hours":"\u95F4\u9694\u5C0F\u65F6\u6570","New automation":"\u65B0\u5EFA\u81EA\u52A8\u5316","Capture Screenshot":"\u622A\u53D6\u5C4F\u5E55","Capture Console Logs":"\u6355\u83B7\u63A7\u5236\u53F0\u65E5\u5FD7","Download File":"\u4E0B\u8F7D\u6587\u4EF6","Download PDF":"\u4E0B\u8F7D PDF","Export as PDF":"\u5BFC\u51FA\u4E3A PDF","Upload Files":"\u4E0A\u4F20\u6587\u4EF6",Uploads:"\u4E0A\u4F20\u6587\u4EF6","No uploads":"\u6682\u65E0\u4E0A\u4F20",Documents:"\u6587\u6863","No documents":"\u6682\u65E0\u6587\u6863",Links:"\u94FE\u63A5","No links":"\u6682\u65E0\u94FE\u63A5",Artifacts:"\u4EA7\u7269\u6587\u6863",Artifact:"\u4EA7\u7269","Token Usage":"Token \u7528\u91CF",Usage:"\u7528\u91CF",Generations:"\u751F\u6210\u6B21\u6570",Task:"\u4EFB\u52A1",Goals:"\u76EE\u6807",Plan:"\u8BA1\u5212",Preview:"\u9884\u89C8",Share:"\u5206\u4EAB","Opens the New Conversation screen for this project":"\u4E3A\u6B64\u9879\u76EE\u6253\u5F00\u65B0\u5EFA\u5BF9\u8BDD\u754C\u9762","Edits the conversation title":"\u7F16\u8F91\u5F53\u524D\u5BF9\u8BDD\u6807\u9898","Configure the agent's visual theme and display preferences.":"\u914D\u7F6E\u667A\u80FD\u4F53\u7684\u89C6\u89C9\u4E3B\u9898\u4E0E\u754C\u9762\u663E\u793A\u504F\u597D\u3002","Configure agent execution, queued message delivery, and permissions.":"\u914D\u7F6E\u667A\u80FD\u4F53\u6267\u884C\u7B56\u7565\u3001\u6392\u961F\u6D88\u606F\u53D1\u9001\u65B9\u5F0F\u4E0E\u64CD\u4F5C\u6743\u9650\u3002","Configure built-in browser, link opening, and browser subagent preferences.":"\u914D\u7F6E\u5185\u7F6E\u6D4F\u89C8\u5668\u3001\u9ED8\u8BA4\u94FE\u63A5\u6253\u5F00\u65B9\u5F0F\u4E0E\u6D4F\u89C8\u5668\u5B50\u4EE3\u7406\u504F\u597D\u3002","Configure external tools via Model Context Protocol.":"\u901A\u8FC7\u6A21\u578B\u4E0A\u4E0B\u6587\u534F\u8BAE (MCP) \u914D\u7F6E\u5916\u90E8\u5DE5\u5177\u670D\u52A1\u3002","Configure hooks that run on agent lifecycle events.":"\u914D\u7F6E\u5728\u667A\u80FD\u4F53\u751F\u547D\u5468\u671F\u4E8B\u4EF6\u89E6\u53D1\u65F6\u8FD0\u884C\u7684\u94A9\u5B50\u811A\u672C\u3002","Configure workspace-specific permissions, resources, and customizations.":"\u914D\u7F6E\u5F53\u524D\u5DE5\u4F5C\u533A\u4E13\u5C5E\u6743\u9650\u3001\u8D44\u6E90\u4E0E\u81EA\u5B9A\u4E49\u8BBE\u7F6E\u3002","Configure the default width of markdown artifacts.":"\u8BBE\u7F6E Markdown \u4EA7\u7269\u6587\u6863\u7684\u9ED8\u8BA4\u9605\u8BFB\u5BBD\u5EA6\u3002","Configure the maximum width of the conversation panel.":"\u8BBE\u7F6E\u5BF9\u8BDD\u4E3B\u9762\u677F\u7684\u6700\u5927\u5185\u5BB9\u5BBD\u5EA6\u3002","Configure when follow-up messages are sent.":"\u914D\u7F6E\u5728\u667A\u80FD\u4F53\u8FD0\u884C\u671F\u95F4\u8FFD\u52A0\u53D1\u9001\u540E\u7EED\u6D88\u606F\u7684\u5904\u7406\u65B9\u5F0F\u3002","Configures how the agent tries to access files outside of its working folders.":"\u914D\u7F6E\u667A\u80FD\u4F53\u8BBF\u95EE\u5F53\u524D\u5DE5\u4F5C\u76EE\u5F55\u4E4B\u5916\u6587\u4EF6\u65F6\u7684\u6743\u9650\u7B56\u7565\u3002","Controls permissions for remote conversations.":"\u63A7\u5236\u4E91\u7AEF\u8FDC\u7A0B\u5BF9\u8BDD\u7684\u64CD\u4F5C\u6743\u9650\u3002","Controls the actions the agent can take.":"\u63A7\u5236\u667A\u80FD\u4F53\u53EF\u4EE5\u81EA\u4E3B\u6267\u884C\u7684\u64CD\u4F5C\u8303\u56F4\u3002","Controls whether terminal commands require your approval before running.":"\u63A7\u5236\u7EC8\u7AEF\u547D\u4EE4\u5728\u6267\u884C\u524D\u662F\u5426\u9700\u8981\u4F60\u7684\u624B\u52A8\u786E\u8BA4\u3002","Controls whether the agent can run custom JavaScript to automate complex browser actions.":"\u63A7\u5236\u667A\u80FD\u4F53\u662F\u5426\u53EF\u5728\u6D4F\u89C8\u5668\u4E2D\u6267\u884C\u81EA\u5B9A\u4E49 JavaScript \u4EE5\u81EA\u52A8\u5316\u590D\u6742\u64CD\u4F5C\u3002","Choose where links open by default when clicked.":"\u9009\u62E9\u70B9\u51FB\u94FE\u63A5\u65F6\u7684\u9ED8\u8BA4\u6253\u5F00\u4F4D\u7F6E\u3002","Choose where terminal sessions appear.":"\u9009\u62E9\u7EC8\u7AEF\u9762\u677F\u7684\u9ED8\u8BA4\u505C\u9760\u663E\u793A\u4F4D\u7F6E\u3002","Choose which key sends a message in the chat composer.":"\u9009\u62E9\u5728\u5BF9\u8BDD\u8F93\u5165\u6846\u4E2D\u7528\u4E8E\u53D1\u9001\u6D88\u606F\u7684\u6309\u952E\u3002","Choose how much detail is shown during a conversation.":"\u9009\u62E9\u5BF9\u8BDD\u8FC7\u7A0B\u4E2D\u5C55\u793A\u7684\u8BE6\u7EC6\u4FE1\u606F\u7A0B\u5EA6\u3002","Choose between non-colliding VS Code defaults or standalone Antigravity chords.":"\u5728\u65E0\u51B2\u7A81\u7684 VS Code \u9ED8\u8BA4\u5FEB\u6377\u952E\u6216\u72EC\u7ACB Antigravity \u7EC4\u5408\u952E\u4E4B\u95F4\u9009\u62E9\u3002","Clear history, cookies and site data from the built-in browser, or manage cookies for each site.":"\u6E05\u9664\u5185\u7F6E\u6D4F\u89C8\u5668\u7684\u5386\u53F2\u8BB0\u5F55\u3001Cookie \u4E0E\u7AD9\u70B9\u6570\u636E\uFF0C\u6216\u6309\u7AD9\u70B9\u5355\u72EC\u7BA1\u7406\u3002","Manage your plan, credentials, and general preferences.":"\u7BA1\u7406\u4F60\u7684\u8BA2\u9605\u8BA1\u5212\u3001\u8D26\u53F7\u51ED\u636E\u4E0E\u901A\u7528\u504F\u597D\u8BBE\u7F6E\u3002","Manage your model quota and credits.":"\u7BA1\u7406\u4F60\u7684\u6A21\u578B\u914D\u989D\u4E0E AI \u79EF\u5206\u4F59\u989D\u3002","Manage your notification preferences.":"\u7BA1\u7406\u684C\u9762\u901A\u77E5\u4E0E\u63D0\u793A\u97F3\u504F\u597D\u8BBE\u7F6E\u3002","Manage your keybinding scheme and customize shortcuts in VS Code.":"\u7BA1\u7406\u5FEB\u6377\u952E\u65B9\u6848\u5E76\u5728 VS Code \u4E2D\u81EA\u5B9A\u4E49\u952E\u4F4D\u3002","Manage fine-grained permissions for GitHub.":"\u7BA1\u7406 GitHub \u7EC6\u7C92\u5EA6\u4ED3\u5E93\u4E0E\u64CD\u4F5C\u6743\u9650\u3002","Manage and delete your data anytime":"\u968F\u65F6\u7BA1\u7406\u548C\u5220\u9664\u4F60\u7684\u672C\u5730\u6216\u4E91\u7AEF\u6570\u636E","Keep the app accessible from the menu bar and running in the background when all windows are closed.":"\u5173\u95ED\u6240\u6709\u7A97\u53E3\u540E\u4ECD\u5E38\u9A7B\u83DC\u5355\u680F\u5E76\u5728\u540E\u53F0\u4FDD\u6301\u8FD0\u884C\u3002","Prevent the computer from sleeping while the app is running.":"\u5E94\u7528\u8FD0\u884C\u671F\u95F4\u963B\u6B62\u7535\u8111\u81EA\u52A8\u8FDB\u5165\u4F11\u7720\u72B6\u6001\u3002","Optimize the interface and terminal output for screen readers.":"\u9488\u5BF9\u5C4F\u5E55\u9605\u8BFB\u5668\u4F18\u5316\u754C\u9762\u5143\u7D20\u4E0E\u7EC8\u7AEF\u8F93\u51FA\u3002","Replace the default browser right-click menu with quick actions.":"\u4F7F\u7528\u5FEB\u6377\u64CD\u4F5C\u83DC\u5355\u66FF\u4EE3\u9ED8\u8BA4\u6D4F\u89C8\u5668\u53F3\u952E\u83DC\u5355\u3002","Restricts agent tools to a secure, isolated local sandbox.":"\u5C06\u667A\u80FD\u4F53\u5DE5\u5177\u9650\u5236\u5728\u5B89\u5168\u9694\u79BB\u7684\u672C\u5730\u6C99\u76D2\u5185\u8FD0\u884C\u3002","Run terminal commands with sandbox restrictions.":"\u5728\u6C99\u76D2\u9694\u79BB\u9650\u5236\u4E0B\u8FD0\u884C\u7EC8\u7AEF\u547D\u4EE4\u3002","Send messages with the keyboard's Enter key instead of starting a new line.":"\u6309\u4E0B Enter \u952E\u76F4\u63A5\u53D1\u9001\u6D88\u606F\uFF0C\u800C\u4E0D\u662F\u6362\u884C\u3002","Press Enter to send, Shift+Enter for a new line.":"\u6309 Enter \u53D1\u9001\uFF0C\u6309 Shift+Enter \u6362\u884C\u3002","Enter always submits. This adds a second shortcut.":"Enter \u59CB\u7EC8\u53D1\u9001\uFF0C\u6B64\u9879\u53EF\u989D\u5916\u914D\u7F6E\u7B2C\u4E8C\u4E2A\u53D1\u9001\u5FEB\u6377\u952E\u3002","Interrupt the agent and send immediately.":"\u7ACB\u5373\u4E2D\u65AD\u667A\u80FD\u4F53\u5F53\u524D\u8F6E\u6B21\u5E76\u53D1\u9001\u65B0\u6D88\u606F\u3002","Queue until after the current turn.":"\u5C06\u6D88\u606F\u52A0\u5165\u961F\u5217\uFF0C\u7B49\u5F85\u5F53\u524D\u8F6E\u6B21\u7ED3\u675F\u540E\u81EA\u52A8\u53D1\u9001\u3002","Ask before sensitive operations.":"\u6267\u884C\u654F\u611F\u64CD\u4F5C\u524D\u5148\u8BE2\u95EE\u786E\u8BA4\u3002","Automatically decide if commands run.":"\u667A\u80FD\u5224\u65AD\u547D\u4EE4\u98CE\u9669\u5E76\u81EA\u52A8\u51B3\u5B9A\u662F\u5426\u76F4\u63A5\u6267\u884C\u3002","Every command requires approval.":"\u6BCF\u6761\u547D\u4EE4\u6267\u884C\u524D\u90FD\u5FC5\u987B\u7ECF\u8FC7\u4F60\u7684\u624B\u52A8\u6279\u51C6\u3002","Run all commands without restrictions.":"\u65E0\u9650\u5236\u81EA\u52A8\u6267\u884C\u5168\u90E8\u547D\u4EE4\u3002","Block all browser JavaScript execution.":"\u963B\u6B62\u6240\u6709\u6D4F\u89C8\u5668 JavaScript \u811A\u672C\u6267\u884C\u3002","Prompt for approval before running browser scripts.":"\u8FD0\u884C\u6D4F\u89C8\u5668\u811A\u672C\u524D\u5F39\u7A97\u8BF7\u6C42\u786E\u8BA4\u3002","Allow full browser script execution without prompting.":"\u65E0\u9700\u786E\u8BA4\u76F4\u63A5\u5141\u8BB8\u6267\u884C\u6D4F\u89C8\u5668\u811A\u672C\u3002","Play a sound when your action is needed or the agent finishes.":"\u5F53\u9700\u8981\u4F60\u7684\u786E\u8BA4\u6216\u667A\u80FD\u4F53\u5B8C\u6210\u4EFB\u52A1\u65F6\u64AD\u653E\u63D0\u793A\u97F3\u3002","Show system notifications when your action is needed or the agent finishes.":"\u5F53\u9700\u8981\u4F60\u7684\u786E\u8BA4\u6216\u667A\u80FD\u4F53\u5B8C\u6210\u4EFB\u52A1\u65F6\u63A8\u9001\u7CFB\u7EDF\u901A\u77E5\u3002","Set the volume of agent sounds.":"\u8C03\u8282\u667A\u80FD\u4F53\u63D0\u793A\u97F3\u7684\u97F3\u91CF\u5927\u5C0F\u3002","Input device for voice mode and dictation.":"\u9009\u62E9\u8BED\u97F3\u6A21\u5F0F\u4E0E\u8BED\u97F3\u542C\u5199\u4F7F\u7528\u7684\u9EA6\u514B\u98CE\u8F93\u5165\u8BBE\u5907\u3002","A shell setup script run before every command the agent executes.":"\u667A\u80FD\u4F53\u6BCF\u6B21\u6267\u884C\u7EC8\u7AEF\u547D\u4EE4\u524D\u81EA\u52A8\u8FD0\u884C\u7684 Shell \u521D\u59CB\u5316\u811A\u672C\u3002","Allow/deny agent browser actuation access to specific URLs.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5BF9\u7279\u5B9A\u7F51\u5740\u6267\u884C\u6D4F\u89C8\u5668\u81EA\u52A8\u5316\u64CD\u4F5C\u3002","Allow/deny agent browser file downloads from specific sites.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u4ECE\u7279\u5B9A\u7F51\u7AD9\u4E0B\u8F7D\u6587\u4EF6\u3002","Allow/deny agent command execution outside the sandbox.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5728\u6C99\u76D2\u5916\u6267\u884C\u547D\u4EE4\u3002","Allow/deny agent read access to specific URLs or domains.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u8BFB\u53D6\u7279\u5B9A\u7F51\u5740\u6216\u57DF\u540D\u5185\u5BB9\u3002","Allow/deny agent read access to specific files or directories.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u8BFB\u53D6\u7279\u5B9A\u6587\u4EF6\u6216\u76EE\u5F55\u3002","Allow/deny agent write access to specific files or directories.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5199\u5165\u7279\u5B9A\u6587\u4EF6\u6216\u76EE\u5F55\u3002","Allow/deny specific terminal commands.":"\u5141\u8BB8\u6216\u7981\u6B62\u7279\u5B9A\u7684\u7EC8\u7AEF\u547D\u4EE4\u3002","Configure allowed and denied URLs for reading.":"\u914D\u7F6E\u5141\u8BB8\u548C\u7981\u6B62\u8BFB\u53D6\u7684\u7F51\u5740\u89C4\u5219\u3002","Configure allowed and denied paths for file reads and writes.":"\u914D\u7F6E\u5141\u8BB8\u548C\u7981\u6B62\u8BFB\u5199\u7684\u6587\u4EF6\u8DEF\u5F84\u89C4\u5219\u3002","Configure allowed commands outside the sandbox.":"\u914D\u7F6E\u5141\u8BB8\u5728\u6C99\u76D2\u5916\u8FD0\u884C\u7684\u547D\u4EE4\u89C4\u5219\u3002","Configure allowed terminal commands.":"\u914D\u7F6E\u5141\u8BB8\u81EA\u52A8\u8FD0\u884C\u7684\u7EC8\u7AEF\u547D\u4EE4\u5217\u8868\u3002","Configure GitHub access policies.":"\u914D\u7F6E GitHub \u4ED3\u5E93\u8BBF\u95EE\u6743\u9650\u7B56\u7565\u3002","Configure what the agent can do in local and remote conversations.":"\u914D\u7F6E\u667A\u80FD\u4F53\u5728\u672C\u5730\u4E0E\u8FDC\u7A0B\u5BF9\u8BDD\u4E2D\u53EF\u6267\u884C\u7684\u64CD\u4F5C\u6743\u9650\u3002","Configure global allowed and denied resource permissions.":"\u914D\u7F6E\u5168\u5C40\u5141\u8BB8\u548C\u7981\u6B62\u7684\u8D44\u6E90\u8BBF\u95EE\u6743\u9650\u3002","Which workspace the New Conversation button and keyboard shortcut start you in.":"\u8BBE\u7F6E\u70B9\u51FB\u65B0\u5EFA\u5BF9\u8BDD\u6309\u94AE\u6216\u5FEB\u6377\u952E\u65F6\u9ED8\u8BA4\u8FDB\u5165\u7684\u5DE5\u4F5C\u533A\u6A21\u5F0F\u3002","Include default customizations, such as default skills.":"\u5305\u542B\u5B98\u65B9\u9ED8\u8BA4\u7684\u81EA\u5B9A\u4E49\u9879\u4E0E\u5185\u7F6E\u6280\u80FD\u3002","When enabled, the agent will include default customizations, including default skills.":"\u542F\u7528\u540E\uFF0C\u667A\u80FD\u4F53\u5C06\u81EA\u52A8\u52A0\u8F7D\u5185\u7F6E\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u9879\u4E0E\u9ED8\u8BA4\u6280\u80FD\u3002","Developer-only tools. These settings do not affect other users.":"\u4EC5\u4F9B\u5F00\u53D1\u8005\u8C03\u8BD5\u4F7F\u7528\u7684\u5DE5\u5177\uFF0C\u4E0D\u4F1A\u5F71\u54CD\u666E\u901A\u7528\u6237\u3002","Work with local agents from another device.":"\u901A\u8FC7\u5176\u4ED6\u8BBE\u5907\u8FDC\u7A0B\u534F\u4F5C\u63A7\u5236\u672C\u673A\u667A\u80FD\u4F53\u3002","Background tasks and terminals agents left running, across all conversations.":"\u8DE8\u5168\u90E8\u5BF9\u8BDD\u67E5\u770B\u667A\u80FD\u4F53\u4ECD\u5728\u540E\u53F0\u8FD0\u884C\u7684\u4EFB\u52A1\u4E0E\u7EC8\u7AEF\u3002","External tools the agent can call via Model Context Protocol.":"\u667A\u80FD\u4F53\u53EF\u901A\u8FC7 MCP \u534F\u8BAE\u8C03\u7528\u7684\u5916\u90E8\u5DE5\u5177\u670D\u52A1\u3002","Files modified by the agent in this conversation":"\u667A\u80FD\u4F53\u5728\u672C\u5BF9\u8BDD\u4E2D\u4FEE\u6539\u8FC7\u7684\u6587\u4EF6\u5217\u8868","Only stored on your machine.":"\u4EC5\u4FDD\u5B58\u5728\u4F60\u7684\u672C\u673A\u8BBE\u5907\u4E2D\u3002","Carries out the plan: searches, edits, builds, and tests. Pick a faster, cheaper model.":"\u8D1F\u8D23\u6267\u884C\u5177\u4F53\u8BA1\u5212\uFF08\u68C0\u7D22\u3001\u7F16\u8F91\u3001\u6784\u5EFA\u4E0E\u6D4B\u8BD5\uFF09\uFF0C\u5EFA\u8BAE\u9009\u62E9\u66F4\u5FEB\u3001\u6210\u672C\u66F4\u4F4E\u7684\u6A21\u578B\u3002","The conversation was compacted while generating this response.":"\u751F\u6210\u6B64\u56DE\u590D\u671F\u95F4\u5DF2\u81EA\u52A8\u538B\u7F29\u5BF9\u8BDD\u4E0A\u4E0B\u6587\u3002","Knowledge Work":"\u77E5\u8BC6\u5DE5\u4F5C","Simplified interface for research, writing, and everyday tasks.":"\u9762\u5411\u7814\u7A76\u3001\u5199\u4F5C\u4E0E\u65E5\u5E38\u4EFB\u52A1\u7684\u7B80\u6D01\u754C\u9762\u3002","Software Engineering":"\u8F6F\u4EF6\u5DE5\u7A0B","Full interface for coding, developer tools, and managing agents.":"\u9762\u5411\u7F16\u7801\u3001\u5F00\u53D1\u8005\u5DE5\u5177\u4E0E\u7BA1\u7406\u667A\u80FD\u4F53\u7684\u5B8C\u6574\u754C\u9762\u3002","Keyboard shortcuts":"\u952E\u76D8\u5FEB\u6377\u952E","Voice mode":"\u8BED\u97F3\u6A21\u5F0F","The voice used in Voice mode. Powered by Gemini Live.":"\u8BED\u97F3\u6A21\u5F0F\u6240\u4F7F\u7528\u7684\u97F3\u8272\uFF0C\u7531 Gemini Live \u9A71\u52A8\u3002","The voice used in Voice mode.":"\u8BED\u97F3\u6A21\u5F0F\u6240\u4F7F\u7528\u7684\u97F3\u8272\u3002","Powered by Gemini Live.":"\u7531 Gemini Live \u9A71\u52A8\u3002","Not set":"\u672A\u8BBE\u7F6E",Change:"\u66F4\u6539","Change...":"\u66F4\u6539\u2026","Show All":"\u663E\u793A\u5168\u90E8","Show Less":"\u6536\u8D77\u5217\u8868","Not in Project":"\u672A\u5F52\u5C5E\u9879\u76EE",Conversations:"\u5BF9\u8BDD","Give Feedback":"\u63D0\u4EA4\u53CD\u9988","Manage Antigravity app settings.":"\u7BA1\u7406 Antigravity \u5E94\u7528\u8BBE\u7F6E\u3002","Notification settings":"\u901A\u77E5\u8BBE\u7F6E","To modify notification settings, open your operating system's system preferences.":"\u82E5\u8981\u4FEE\u6539\u901A\u77E5\u8BBE\u7F6E\uFF0C\u8BF7\u6253\u5F00\u64CD\u4F5C\u7CFB\u7EDF\u7684\u7CFB\u7EDF\u504F\u597D\u8BBE\u7F6E\u3002","Open System Preferences":"\u6253\u5F00\u7CFB\u7EDF\u504F\u597D\u8BBE\u7F6E","Open System Settings":"\u6253\u5F00\u7CFB\u7EDF\u8BBE\u7F6E",Version:"\u7248\u672C","Keyboard shortcuts for quick navigation and control.":"\u7528\u4E8E\u5FEB\u901F\u5BFC\u822A\u4E0E\u64CD\u4F5C\u7684\u952E\u76D8\u5FEB\u6377\u952E\u3002","Search shortcuts...":"\u641C\u7D22\u5FEB\u6377\u952E\u2026","Select Previous Conversation":"\u5207\u6362\u5230\u4E0A\u4E00\u4E2A\u5BF9\u8BDD","Select Next Conversation":"\u5207\u6362\u5230\u4E0B\u4E00\u4E2A\u5BF9\u8BDD","Select Previous Tab":"\u5207\u6362\u5230\u4E0A\u4E00\u4E2A\u6807\u7B7E\u9875","Select Next Tab":"\u5207\u6362\u5230\u4E0B\u4E00\u4E2A\u6807\u7B7E\u9875","Previous Conversation":"\u4E0A\u4E00\u4E2A\u5BF9\u8BDD","Next Conversation":"\u4E0B\u4E00\u4E2A\u5BF9\u8BDD","Previous Tab":"\u4E0A\u4E00\u4E2A\u6807\u7B7E\u9875","Next Tab":"\u4E0B\u4E00\u4E2A\u6807\u7B7E\u9875","Focus Chat Input":"\u805A\u7126\u5BF9\u8BDD\u8F93\u5165\u6846","Focus Message Input":"\u805A\u7126\u6D88\u606F\u8F93\u5165\u6846","Focus Editor":"\u805A\u7126\u7F16\u8F91\u5668","Focus Terminal":"\u805A\u7126\u7EC8\u7AEF","Focus Sidebar":"\u805A\u7126\u4FA7\u8FB9\u680F","Toggle Left Sidebar":"\u5207\u6362\u5DE6\u4FA7\u8FB9\u680F","Toggle Right Sidebar":"\u5207\u6362\u53F3\u4FA7\u8FB9\u680F","Toggle Bottom Panel":"\u5207\u6362\u5E95\u90E8\u9762\u677F","Toggle Full Screen":"\u5207\u6362\u5168\u5C4F","Toggle Fullscreen":"\u5207\u6362\u5168\u5C4F","Toggle Developer Tools":"\u5207\u6362\u5F00\u53D1\u8005\u5DE5\u5177","Open Shortcuts":"\u6253\u5F00\u5FEB\u6377\u952E\u8BBE\u7F6E","Open Inbox":"\u6253\u5F00\u6536\u4EF6\u7BB1","Open Projects":"\u6253\u5F00\u9879\u76EE\u5217\u8868","Open Plugins":"\u6253\u5F00\u63D2\u4EF6\u7BA1\u7406","Open Automations":"\u6253\u5F00\u81EA\u52A8\u5316","Close Window":"\u5173\u95ED\u7A97\u53E3","Close All Tabs":"\u5173\u95ED\u5168\u90E8\u6807\u7B7E\u9875","Reload Window":"\u91CD\u65B0\u52A0\u8F7D\u7A97\u53E3","Copy Last Response":"\u590D\u5236\u6700\u540E\u4E00\u6761\u56DE\u590D","Regenerate Response":"\u91CD\u65B0\u751F\u6210\u56DE\u590D","Stop Agent":"\u505C\u6B62\u667A\u80FD\u4F53","Stop Generation":"\u505C\u6B62\u751F\u6210","Reset all shortcuts":"\u91CD\u7F6E\u5168\u90E8\u5FEB\u6377\u952E","Reset to defaults":"\u6062\u590D\u9ED8\u8BA4\u8BBE\u7F6E","Clear shortcut":"\u6E05\u9664\u5FEB\u6377\u952E","Record shortcut":"\u5F55\u5236\u5FEB\u6377\u952E","Press keys...":"\u8BF7\u6309\u4E0B\u5FEB\u6377\u952E\u2026","No shortcuts found":"\u672A\u627E\u5230\u5339\u914D\u7684\u5FEB\u6377\u952E","No matching shortcuts":"\u672A\u627E\u5230\u5339\u914D\u7684\u5FEB\u6377\u952E",Editing:"\u7F16\u8F91",Panels:"\u9762\u677F",Tabs:"\u6807\u7B7E\u9875",Window:"\u7A97\u53E3","Models & Usage":"\u6A21\u578B\u4E0E\u7528\u91CF","Your plan:":"\u5F53\u524D\u8BA2\u9605\u65B9\u6848\uFF1A","You are subscribed to the best Google AI plan.":"\u4F60\u5DF2\u8BA2\u9605\u6700\u9AD8\u7EA7\u522B\u7684 Google AI \u65B9\u6848\u3002","Upgrade plan":"\u5347\u7EA7\u65B9\u6848","Manage plan":"\u7BA1\u7406\u8BA2\u9605\u65B9\u6848","Manage subscription":"\u7BA1\u7406\u8BA2\u9605","When toggled on, Antigravity will use your AI credits to fulfill model requests once you're out of model quota. Antigravity will always use your model quota first before using AI credits.":"\u5F00\u542F\u540E\uFF0C\u5F53\u6A21\u578B\u914D\u989D\u8017\u5C3D\u65F6\uFF0CAntigravity \u5C06\u4F7F\u7528\u4F60\u7684 AI \u79EF\u5206\u7EE7\u7EED\u5904\u7406\u6A21\u578B\u8BF7\u6C42\u3002\u7CFB\u7EDF\u59CB\u7EC8\u4F18\u5148\u6D88\u8017\u6A21\u578B\u914D\u989D\uFF0C\u518D\u4F7F\u7528 AI \u79EF\u5206\u3002","Choose the models Orchestrator uses. A larger, smarter orchestrator model with a faster, cheaper executor gives high quality for fewer tokens.":"\u9009\u62E9\u7F16\u6392\u5668\u4F7F\u7528\u7684\u6A21\u578B\u7EC4\u5408\u3002\u4F7F\u7528\u66F4\u5F3A\u5927\u7684\u7F16\u6392\u4E3B\u6A21\u578B\u642D\u914D\u66F4\u5FEB\u3001\u66F4\u4F4E\u6210\u672C\u7684\u6267\u884C\u5B50\u6A21\u578B\uFF0C\u80FD\u4EE5\u66F4\u5C11 Token \u83B7\u5F97\u9AD8\u8D28\u91CF\u8F93\u51FA\u3002","Plans the work, makes design decisions, and reviews the result. Pick a top-tier model. You can also pick one per conversation from the Orchestrator row in the model menu.":"\u8D1F\u8D23\u89C4\u5212\u4EFB\u52A1\u3001\u5236\u5B9A\u8BBE\u8BA1\u51B3\u7B56\u5E76\u5BA1\u6838\u7ED3\u679C\uFF0C\u5EFA\u8BAE\u9009\u62E9\u9876\u7EA7\u6A21\u578B\u3002\u4F60\u4E5F\u53EF\u4EE5\u5728\u6A21\u578B\u83DC\u5355\u7684\u7F16\u6392\u5668\u4E00\u680F\u4E2D\u6309\u5BF9\u8BDD\u5355\u72EC\u6307\u5B9A\u3002","Gemini Models":"Gemini \u6A21\u578B","Claude Models":"Claude \u6A21\u578B","Partner Models":"\u5408\u4F5C\u6A21\u578B","Other Models":"\u5176\u4ED6\u6A21\u578B","Third-Party Models":"\u7B2C\u4E09\u65B9\u6A21\u578B","Model Quotas":"\u6A21\u578B\u914D\u989D","Weekly Limit Remaining":"\u6BCF\u5468\u5269\u4F59\u914D\u989D","Five Hour Limit Remaining":"5 \u5C0F\u65F6\u5269\u4F59\u914D\u989D","5-Hour Limit Remaining":"5 \u5C0F\u65F6\u5269\u4F59\u914D\u989D","Daily Limit Remaining":"\u6BCF\u65E5\u5269\u4F59\u914D\u989D","Monthly Limit Remaining":"\u6BCF\u6708\u5269\u4F59\u914D\u989D","You have used some of your weekly limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5B8C\u5168\u91CD\u7F6E\u5012\u8BA1\u65F6\uFF1A","You have used some of your 5-hour limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5B8C\u5168\u91CD\u7F6E\u5012\u8BA1\u65F6\uFF1A","You have used some of your five-hour limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5B8C\u5168\u91CD\u7F6E\u5012\u8BA1\u65F6\uFF1A","You have used all of your weekly limit, it will fully refresh in":"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5B8C\u5168\u91CD\u7F6E\u5012\u8BA1\u65F6\uFF1A","You have used all of your 5-hour limit, it will fully refresh in":"\u4F60\u7684 5 \u5C0F\u65F6\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5B8C\u5168\u91CD\u7F6E\u5012\u8BA1\u65F6\uFF1A","You haven't used any of your weekly limit.":"\u4F60\u5C1A\u672A\u4F7F\u7528\u6BCF\u5468\u914D\u989D\u3002","You haven't used any of your 5-hour limit.":"\u4F60\u5C1A\u672A\u4F7F\u7528 5 \u5C0F\u65F6\u914D\u989D\u3002","Folder where files downloaded in the built-in browser are saved.":"\u5185\u7F6E\u6D4F\u89C8\u5668\u4E0B\u8F7D\u6587\u4EF6\u7684\u9ED8\u8BA4\u4FDD\u5B58\u76EE\u5F55\u3002","Clear visited URLs and autocomplete suggestions from the built-in browser.":"\u6E05\u9664\u5185\u7F6E\u6D4F\u89C8\u5668\u4E2D\u5DF2\u8BBF\u95EE\u7684\u7F51\u5740\u8BB0\u5F55\u4E0E\u81EA\u52A8\u8865\u5168\u5EFA\u8BAE\u3002","Configure allowed and denied URLs for the browser subagent. It runs in the built-in browser, so no separate browser install is needed.":"\u914D\u7F6E\u6D4F\u89C8\u5668\u5B50\u4EE3\u7406\u5141\u8BB8\u548C\u7981\u6B62\u8BBF\u95EE\u7684\u7F51\u5740\u89C4\u5219\u3002\u5B83\u5728\u5185\u7F6E\u6D4F\u89C8\u5668\u4E2D\u8FD0\u884C\uFF0C\u65E0\u9700\u989D\u5916\u5B89\u88C5\u72EC\u7ACB\u6D4F\u89C8\u5668\u3002","Settings for conversations outside of projects.":"\u4E0D\u5C5E\u4E8E\u4EFB\u4F55\u9879\u76EE\u7684\u72EC\u7ACB\u5BF9\u8BDD\u8BBE\u7F6E\u3002","Settings for conversations in this project.":"\u6B64\u9879\u76EE\u5185\u5BF9\u8BDD\u7684\u4E13\u5C5E\u8BBE\u7F6E\u3002","The breakdown below shows token usage from customizations like rules, skills, and MCP. If a budget is exceeded, large rules are demoted to path pointers and large customizations are excluded automatically.":"\u4E0B\u65B9\u660E\u7EC6\u5C55\u793A\u4E86\u89C4\u5219\u3001\u6280\u80FD\u4E0E MCP \u7B49\u81EA\u5B9A\u4E49\u9879\u7684 Token \u5360\u7528\u3002\u82E5\u8D85\u51FA\u9884\u7B97\uFF0C\u8F83\u5927\u7684\u89C4\u5219\u4F1A\u964D\u7EA7\u4E3A\u8DEF\u5F84\u5F15\u7528\uFF0C\u8F83\u5927\u7684\u81EA\u5B9A\u4E49\u9879\u5C06\u88AB\u81EA\u52A8\u6392\u9664\u3002","Other Customizations":"\u5176\u4ED6\u81EA\u5B9A\u4E49\u9879","Mcp Tools":"MCP \u5DE5\u5177","Show breakdowns":"\u67E5\u770B\u660E\u7EC6","Hide breakdowns":"\u6536\u8D77\u660E\u7EC6",Global:"\u5168\u5C40","Built-in":"\u5185\u7F6E","Plugin:":"\u63D2\u4EF6\uFF1A","No rules":"\u6682\u65E0\u89C4\u5219","No skills":"\u6682\u65E0\u6280\u80FD","No subagents":"\u6682\u65E0\u5B50\u4EE3\u7406","No MCP servers":"\u6682\u65E0 MCP \u670D\u52A1","No hooks":"\u6682\u65E0\u94A9\u5B50"},va={Account:"\u5E33\u865F",Accounts:"\u5E33\u865F\u7BA1\u7406",Accessibility:"\u7121\u969C\u7919\u5B58\u53D6","Advanced Settings":"\u9032\u968E\u8A2D\u5B9A",Application:"\u61C9\u7528\u7A0B\u5F0F","Announcements and tips":"\u516C\u544A\u8207\u4F7F\u7528\u63D0\u793A","App version":"\u61C9\u7528\u7248\u672C","App update required":"\u9700\u8981\u66F4\u65B0\u61C9\u7528","Automatic check for updates":"\u81EA\u52D5\u6AA2\u67E5\u66F4\u65B0","Check for Updates":"\u6AA2\u67E5\u66F4\u65B0","Update Available":"\u767C\u73FE\u65B0\u7248\u672C",Updating:"\u6B63\u5728\u66F4\u65B0",Chat:"\u5C0D\u8A71","Chat Layout":"\u5C0D\u8A71\u7248\u9762","Interface Layout":"\u4ECB\u9762\u7248\u9762",Display:"\u986F\u793A","Input Box":"\u8F38\u5165\u6846",Browser:"\u700F\u89BD\u5668","Built-in Browser":"\u5167\u5EFA\u700F\u89BD\u5668","Browser Subagent":"\u700F\u89BD\u5668\u5B50\u4EE3\u7406","Browser Use":"\u700F\u89BD\u5668\u4F7F\u7528","Browser actions":"\u700F\u89BD\u5668\u64CD\u4F5C","Browser actuation rules":"\u700F\u89BD\u5668\u81EA\u52D5\u5316\u898F\u5247","Browser Actuation Permissions":"\u700F\u89BD\u5668\u64CD\u4F5C\u6B0A\u9650","Browser downloads":"\u700F\u89BD\u5668\u4E0B\u8F09","Browser JavaScript execution policy":"\u700F\u89BD\u5668 JavaScript \u57F7\u884C\u539F\u5247","Browsing data":"\u700F\u89BD\u8CC7\u6599","Browsing history":"\u700F\u89BD\u7D00\u9304","Clear Browsing Data?":"\u6E05\u9664\u700F\u89BD\u8CC7\u6599\uFF1F","Cookies and site data":"Cookie \u8207\u7DB2\u7AD9\u8CC7\u6599","Cookies by Site":"\u4F9D\u7DB2\u7AD9\u7BA1\u7406 Cookie","Download location":"\u4E0B\u8F09\u5132\u5B58\u4F4D\u7F6E",Downloads:"\u4E0B\u8F09","Embedded web preview":"\u5167\u5D4C\u7DB2\u9801\u9810\u89BD","Enable browser agent":"\u555F\u7528\u700F\u89BD\u5668\u4EE3\u7406","Open links in":"\u9023\u7D50\u9810\u8A2D\u958B\u555F\u65B9\u5F0F","Open in Built-in Browser":"\u65BC\u5167\u5EFA\u700F\u89BD\u5668\u958B\u555F","Open in External Browser":"\u65BC\u5916\u90E8\u700F\u89BD\u5668\u958B\u555F","Open in external browser":"\u65BC\u5916\u90E8\u700F\u89BD\u5668\u958B\u555F","Open in New Tab":"\u65BC\u65B0\u5206\u9801\u958B\u555F","Open in new tab":"\u65BC\u65B0\u5206\u9801\u958B\u555F","Open in New Window":"\u65BC\u65B0\u8996\u7A97\u958B\u555F","Open in Side Panel":"\u65BC\u5074\u908A\u9762\u677F\u958B\u555F","Open in side pane":"\u65BC\u5074\u908A\u6B04\u958B\u555F","Open in Tab":"\u65BC\u5206\u9801\u958B\u555F","Open in tab":"\u65BC\u5206\u9801\u958B\u555F","Open in full conversation":"\u65BC\u5B8C\u6574\u5C0D\u8A71\u958B\u555F","Open side-by-side view":"\u958B\u555F\u4E26\u6392\u5206\u5272\u6AA2\u8996","Open on phone":"\u65BC\u624B\u6A5F\u958B\u555F","Open on another device":"\u65BC\u5176\u4ED6\u88DD\u7F6E\u958B\u555F","Open with":"\u958B\u555F\u65B9\u5F0F","Open In":"\u958B\u555F\u4F4D\u7F6E","External Browser":"\u5916\u90E8\u700F\u89BD\u5668","New Tab":"\u65B0\u5206\u9801","New Window":"\u65B0\u8996\u7A97","Side Panel":"\u5074\u908A\u9762\u677F","Side Panel Preview":"\u5074\u908A\u6B04\u9810\u89BD","Bottom Panel":"\u5E95\u90E8\u9762\u677F","Light Theme":"\u6DFA\u8272\u4E3B\u984C","Dark Theme":"\u6DF1\u8272\u4E3B\u984C","System default":"\u8DDF\u96A8\u7CFB\u7D71\u9810\u8A2D","System default app":"\u7CFB\u7D71\u9810\u8A2D\u61C9\u7528\u7A0B\u5F0F",Themes:"\u4F48\u666F\u4E3B\u984C",Accent:"\u5F37\u8ABF\u8272",Contrast:"\u5C0D\u6BD4\u5EA6",Font:"\u5B57\u578B","Font size":"\u5B57\u578B\u5927\u5C0F","Font Size":"\u5B57\u578B\u5927\u5C0F","Font Name":"\u5B57\u578B\u540D\u7A31","Conversation width":"\u5C0D\u8A71\u5340\u57DF\u5BEC\u5EA6","Markdown artifact width":"Markdown \u6587\u4EF6\u5BEC\u5EA6",Narrow:"\u7A84\u7248",Wide:"\u5BEC\u7248",Fill:"\u586B\u6EFF\u5168\u5BEC",Verbose:"\u8A73\u7D30\u6A21\u5F0F","Fit Mode":"\u81EA\u9069\u61C9\u6A21\u5F0F","Custom context menus":"\u81EA\u8A02\u53F3\u9375\u9078\u55AE","Screen reader mode":"\u87A2\u5E55\u95B1\u8B80\u5668\u6A21\u5F0F","Context and quota indicator":"\u4E0A\u4E0B\u6587\u8207\u914D\u984D\u6307\u793A\u5668","Keep in menu bar":"\u5E38\u99D0\u9802\u90E8\u9078\u55AE\u5217","Prevent sleep":"\u57F7\u884C\u6642\u963B\u6B62\u7CFB\u7D71\u4F11\u7720","Enable telemetry":"\u555F\u7528\u533F\u540D\u9059\u6E2C",Telemetry:"\u9059\u6E2C\u8207\u8A3A\u65B7","Telemetry is disabled in Settings":"\u5DF2\u5728\u8A2D\u5B9A\u4E2D\u95DC\u9589\u9059\u6E2C","Global Permissions":"\u5168\u57DF\u6B0A\u9650","Local Permissions":"\u672C\u6A5F\u6B0A\u9650",Permission:"\u6B0A\u9650","Permission Details":"\u6B0A\u9650\u8A73\u60C5","Permission Settings":"\u6B0A\u9650\u8A2D\u5B9A","Permission decision":"\u6B0A\u9650\u6C7A\u7B56","Permission preset":"\u6B0A\u9650\u9810\u8A2D","Permission Preset":"\u6B0A\u9650\u9810\u8A2D","Security preset":"\u5B89\u5168\u6027\u9810\u8A2D",Preset:"\u9810\u8A2D",Turbo:"\u6975\u901F\u6A21\u5F0F (Turbo)","Turbo mode":"\u6975\u901F\u6A21\u5F0F",Auto:"\u667A\u6167\u81EA\u52D5","Auto (detected)":"\u81EA\u52D5\uFF08\u5DF2\u5075\u6E2C\uFF09","Always Proceed":"\u59CB\u7D42\u81EA\u52D5\u57F7\u884C","Request Review":"\u6BCF\u6B21\u8ACB\u6C42\u5BE9\u6838","Proceed in Sandbox":"\u50C5\u65BC\u6C99\u76D2\u5167\u81EA\u52D5\u57F7\u884C","Always Ask":"\u59CB\u7D42\u8A62\u554F","Inherit Global":"\u7E7C\u627F\u5168\u57DF\u8A2D\u5B9A",Allow:"\u5141\u8A31",Deny:"\u62D2\u7D55",Block:"\u5C01\u9396",Disabled:"\u5DF2\u505C\u7528","Disabled by organization policy":"\u5DF2\u7531\u7D44\u7E54\u539F\u5247\u505C\u7528","File Permissions":"\u6A94\u6848\u6B0A\u9650","File access rules":"\u6A94\u6848\u5B58\u53D6\u898F\u5247","File reads":"\u6A94\u6848\u8B80\u53D6","File writes":"\u6A94\u6848\u5BEB\u5165","Read files":"\u8B80\u53D6\u6A94\u6848","Write files":"\u5BEB\u5165\u6A94\u6848","Outside of folders file access policy":"\u5DE5\u4F5C\u5340\u5916\u6A94\u6848\u5B58\u53D6\u539F\u5247","Network Permissions":"\u7DB2\u8DEF\u6B0A\u9650","Network access rules":"\u7DB2\u8DEF\u5B58\u53D6\u898F\u5247","Read URLs":"\u8B80\u53D6\u7DB2\u5740","Execute URLs":"\u57F7\u884C\u7DB2\u9801\u64CD\u4F5C","Tool Permissions":"\u5DE5\u5177\u6B0A\u9650","Tool permissions":"\u5DE5\u5177\u6B0A\u9650","Plugin permissions":"\u5916\u639B\u6B0A\u9650","Terminal & Tooling Permissions":"\u7D42\u7AEF\u6A5F\u8207\u5DE5\u5177\u6B0A\u9650","Terminal Commands":"\u7D42\u7AEF\u6A5F\u6307\u4EE4","Terminal commands":"\u7D42\u7AEF\u6A5F\u6307\u4EE4","Terminal command auto execution":"\u7D42\u7AEF\u6A5F\u6307\u4EE4\u81EA\u52D5\u57F7\u884C\u539F\u5247","Terminal placement":"\u7D42\u7AEF\u6A5F\u986F\u793A\u4F4D\u7F6E","Terminal window":"\u7D42\u7AEF\u6A5F\u8996\u7A97",Terminals:"\u7D42\u7AEF\u6A5F\u6E05\u55AE","Standalone Terminals":"\u7368\u7ACB\u7D42\u7AEF\u6A5F","Enable sandbox mode":"\u555F\u7528\u5B89\u5168\u6C99\u76D2\u6A21\u5F0F","Enable terminal sandbox":"\u555F\u7528\u7D42\u7AEF\u6A5F\u6C99\u76D2\u9694\u96E2","Commands Outside Sandbox":"\u6C99\u76D2\u5916\u6307\u4EE4","Commands outside sandbox":"\u6C99\u76D2\u5916\u6307\u4EE4","Unsandboxed commands":"\u975E\u6C99\u76D2\u6307\u4EE4","Command setup script":"\u6307\u4EE4\u524D\u7F6E\u521D\u59CB\u5316\u6307\u4EE4\u78BC","GitHub Permissions":"GitHub \u6B0A\u9650","GitHub Policies":"GitHub \u5B58\u53D6\u539F\u5247","GitHub Personal Access Token":"GitHub \u500B\u4EBA\u5B58\u53D6\u6B0A\u6756","GitHub Repositories":"GitHub \u5132\u5B58\u5EAB","GitHub: not signed in":"GitHub\uFF1A\u5C1A\u672A\u767B\u5165","Connect GitHub":"\u9023\u63A5 GitHub","Enter to send":"\u6309 Enter \u9375\u50B3\u9001\u8A0A\u606F","Send message":"\u50B3\u9001\u8A0A\u606F\u5FEB\u901F\u9375","Send Now":"\u7ACB\u5373\u50B3\u9001","Send reply":"\u50B3\u9001\u56DE\u8986","Send Immediately":"\u7ACB\u5373\u4E2D\u65B7\u4E26\u50B3\u9001",Queue:"\u6392\u968A\u7B49\u5F85\u76EE\u524D\u8F2A\u6B21\u5B8C\u6210","Queued messages":"\u6392\u968A\u8A0A\u606F\u539F\u5247","Submit Prompt (Alternate to Enter)":"\u63D0\u4EA4\u8A0A\u606F\uFF08\u66FF\u4EE3 Enter\uFF09","Message input":"\u8A0A\u606F\u8F38\u5165\u6846","Ask anything, @ to mention, / for actions":"\u96A8\u4FBF\u554F\u9EDE\u4EC0\u9EBC\uFF0C@ \u63D0\u53CA\u6A94\u6848\uFF0C/ \u89F8\u767C\u5FEB\u6377\u6307\u4EE4","Typeahead menu":"\u5FEB\u6377\u88DC\u5168\u9078\u55AE","Notification Preferences":"\u901A\u77E5\u504F\u597D\u8A2D\u5B9A","Enable Notifications":"\u555F\u7528\u901A\u77E5","Enable notifications for agent":"\u958B\u555F\u667A\u6167\u9AD4\u7CFB\u7D71\u901A\u77E5","Enable sounds for agent":"\u958B\u555F\u667A\u6167\u9AD4\u63D0\u793A\u97F3",Sound:"\u8072\u97F3",Volume:"\u97F3\u91CF",Voice:"\u8A9E\u97F3","Voice engine":"\u8A9E\u97F3\u5F15\u64CE",Microphone:"\u9EA5\u514B\u98A8","Model Credits":"\u6A21\u578B\u9EDE\u6578","Model Quota":"\u6A21\u578B\u914D\u984D","Model quota reached":"\u5DF2\u9054\u6A21\u578B\u914D\u984D\u4E0A\u9650","Model selection":"\u6A21\u578B\u9078\u64C7","Select Model":"\u9078\u64C7\u6A21\u578B","Enable AI credit overages":"\u5141\u8A31\u8D85\u984D\u5F8C\u4F7F\u7528 AI \u9EDE\u6578",Subscription:"\u8A02\u95B1\u65B9\u6848","See Plans":"\u6AA2\u8996\u8A02\u95B1\u65B9\u6848",Orchestrator:"\u4EFB\u52D9\u7DE8\u6392\u5668","Orchestrator Model":"\u7DE8\u6392\u4E3B\u6A21\u578B","Orchestrator Settings":"\u7DE8\u6392\u5668\u8A2D\u5B9A","Executor Model":"\u57F7\u884C\u5B50\u6A21\u578B","Keybinding Scheme":"\u5FEB\u901F\u9375\u914D\u7F6E","VS Code Default":"VS Code \u9810\u8A2D\u914D\u7F6E","Antigravity (AGY) Style":"Antigravity (AGY) \u98A8\u683C","Customize Shortcuts":"\u81EA\u8A02\u5FEB\u901F\u9375","Open Keyboard Shortcuts":"\u958B\u555F\u9375\u76E4\u5FEB\u901F\u9375","Reset All to Defaults":"\u5168\u90E8\u91CD\u8A2D\u70BA\u9810\u8A2D\u503C","Reset to Default":"\u9084\u539F\u9810\u8A2D\u503C",Workspaces:"\u5DE5\u4F5C\u5340\u6E05\u55AE",Worktree:"\u5DE5\u4F5C\u6A39 (Worktree)","New Workspace":"\u65B0\u589E\u5DE5\u4F5C\u5340","New Worktree":"\u65B0\u589E\u5DE5\u4F5C\u6A39","Current workspace":"\u76EE\u524D\u5DE5\u4F5C\u5340","Default workspace VCS":"\u9810\u8A2D\u5DE5\u4F5C\u5340\u7248\u672C\u63A7\u5236","New conversation button":"\u65B0\u589E\u5C0D\u8A71\u6309\u9215\u884C\u70BA","Run in your current workspace":"\u65BC\u76EE\u524D\u5DE5\u4F5C\u5340\u4E2D\u57F7\u884C","Run in a new worktree":"\u65BC\u7368\u7ACB\u65B0\u5DE5\u4F5C\u6A39\u4E2D\u57F7\u884C","This Computer":"\u672C\u6A5F\u96FB\u8166","This computer":"\u672C\u6A5F\u96FB\u8166","Remote Control":"\u9060\u7AEF\u63A7\u5236","Enable Remote Control":"\u555F\u7528\u9060\u7AEF\u63A7\u5236","Device name":"\u88DD\u7F6E\u540D\u7A31","MCP Servers":"MCP \u670D\u52D9","MCP servers":"MCP \u670D\u52D9","MCP Tools":"MCP \u5DE5\u5177","MCP tools":"MCP \u5DE5\u5177","Manage Hooks":"\u7BA1\u7406\u9264\u5B50 (Hooks)","Manage hooks":"\u7BA1\u7406\u9264\u5B50","Custom Agents":"\u81EA\u8A02\u667A\u6167\u9AD4","Default Customizations":"\u9810\u8A2D\u81EA\u8A02\u9805\u76EE",Marketplace:"\u64F4\u5145\u5E02\u96C6",Installed:"\u5DF2\u5B89\u88DD",Labs:"\u5BE6\u9A57\u5BA4\u529F\u80FD",Developer:"\u958B\u767C\u8005\u9078\u9805","Danger Zone":"\u5371\u96AA\u64CD\u4F5C\u5340","Provide Feedback":"\u63D0\u4F9B\u610F\u898B\u56DE\u994B","Opens the New Conversation screen for this project":"\u70BA\u6B64\u5C08\u6848\u958B\u555F\u65B0\u589E\u5C0D\u8A71\u4ECB\u9762","Edits the conversation title":"\u7DE8\u8F2F\u76EE\u524D\u5C0D\u8A71\u6A19\u984C","Configure the agent's visual theme and display preferences.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u7684\u8996\u89BA\u4E3B\u984C\u8207\u4ECB\u9762\u986F\u793A\u504F\u597D\u3002","Configure agent execution, queued message delivery, and permissions.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u57F7\u884C\u539F\u5247\u3001\u6392\u968A\u8A0A\u606F\u50B3\u9001\u65B9\u5F0F\u8207\u64CD\u4F5C\u6B0A\u9650\u3002","Configure built-in browser, link opening, and browser subagent preferences.":"\u8A2D\u5B9A\u5167\u5EFA\u700F\u89BD\u5668\u3001\u9810\u8A2D\u9023\u7D50\u958B\u555F\u65B9\u5F0F\u8207\u700F\u89BD\u5668\u5B50\u4EE3\u7406\u504F\u597D\u3002","Configure the default width of markdown artifacts.":"\u8A2D\u5B9A Markdown \u7522\u7269\u6587\u4EF6\u7684\u9810\u8A2D\u95B1\u8B80\u5BEC\u5EA6\u3002","Configure the maximum width of the conversation panel.":"\u8A2D\u5B9A\u5C0D\u8A71\u4E3B\u9762\u677F\u7684\u6700\u5927\u5167\u5BB9\u5BEC\u5EA6\u3002","Configure when follow-up messages are sent.":"\u8A2D\u5B9A\u65BC\u667A\u6167\u9AD4\u57F7\u884C\u671F\u9593\u8FFD\u52A0\u50B3\u9001\u5F8C\u7E8C\u8A0A\u606F\u7684\u8655\u7406\u65B9\u5F0F\u3002","Configures how the agent tries to access files outside of its working folders.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u5B58\u53D6\u76EE\u524D\u5DE5\u4F5C\u76EE\u9304\u5916\u6A94\u6848\u6642\u7684\u6B0A\u9650\u539F\u5247\u3002","Controls whether terminal commands require your approval before running.":"\u63A7\u5236\u7D42\u7AEF\u6A5F\u6307\u4EE4\u65BC\u57F7\u884C\u524D\u662F\u5426\u9700\u8981\u624B\u52D5\u6838\u51C6\u3002","Controls whether the agent can run custom JavaScript to automate complex browser actions.":"\u63A7\u5236\u667A\u6167\u9AD4\u662F\u5426\u53EF\u65BC\u700F\u89BD\u5668\u57F7\u884C\u81EA\u8A02 JavaScript \u4EE5\u81EA\u52D5\u5316\u8907\u96DC\u64CD\u4F5C\u3002","Choose where links open by default when clicked.":"\u9078\u64C7\u9EDE\u64CA\u9023\u7D50\u6642\u7684\u9810\u8A2D\u958B\u555F\u4F4D\u7F6E\u3002","Choose where terminal sessions appear.":"\u9078\u64C7\u7D42\u7AEF\u6A5F\u9762\u677F\u7684\u9810\u8A2D\u986F\u793A\u4F4D\u7F6E\u3002","Choose which key sends a message in the chat composer.":"\u9078\u64C7\u65BC\u5C0D\u8A71\u8F38\u5165\u6846\u50B3\u9001\u8A0A\u606F\u7684\u6309\u9375\u3002","Keep the app accessible from the menu bar and running in the background when all windows are closed.":"\u95DC\u9589\u6240\u6709\u8996\u7A97\u5F8C\u4ECD\u5E38\u99D0\u9078\u55AE\u5217\u4E26\u65BC\u80CC\u666F\u57F7\u884C\u3002","Prevent the computer from sleeping while the app is running.":"\u61C9\u7528\u7A0B\u5F0F\u57F7\u884C\u671F\u9593\u963B\u6B62\u96FB\u8166\u81EA\u52D5\u9032\u5165\u4F11\u7720\u3002","Send messages with the keyboard's Enter key instead of starting a new line.":"\u6309\u4E0B Enter \u9375\u76F4\u63A5\u50B3\u9001\u8A0A\u606F\uFF0C\u800C\u975E\u63DB\u884C\u3002","Press Enter to send, Shift+Enter for a new line.":"\u6309 Enter \u50B3\u9001\uFF0C\u6309 Shift+Enter \u63DB\u884C\u3002","Interrupt the agent and send immediately.":"\u7ACB\u5373\u4E2D\u65B7\u667A\u6167\u9AD4\u76EE\u524D\u8F2A\u6B21\u4E26\u50B3\u9001\u65B0\u8A0A\u606F\u3002","Queue until after the current turn.":"\u5C07\u8A0A\u606F\u52A0\u5165\u4F47\u5217\uFF0C\u7B49\u5F85\u76EE\u524D\u8F2A\u6B21\u7D50\u675F\u5F8C\u81EA\u52D5\u50B3\u9001\u3002","Ask before sensitive operations.":"\u57F7\u884C\u654F\u611F\u64CD\u4F5C\u524D\u5148\u8A62\u554F\u78BA\u8A8D\u3002","Automatically decide if commands run.":"\u667A\u6167\u5224\u65B7\u6307\u4EE4\u98A8\u96AA\u4E26\u81EA\u52D5\u6C7A\u5B9A\u662F\u5426\u76F4\u63A5\u57F7\u884C\u3002","Every command requires approval.":"\u6BCF\u689D\u6307\u4EE4\u57F7\u884C\u524D\u7686\u9808\u624B\u52D5\u6838\u51C6\u3002","Run all commands without restrictions.":"\u7121\u9650\u5236\u81EA\u52D5\u57F7\u884C\u5168\u90E8\u6307\u4EE4\u3002","Block all browser JavaScript execution.":"\u5C01\u9396\u6240\u6709\u700F\u89BD\u5668 JavaScript \u6307\u4EE4\u78BC\u57F7\u884C\u3002","Prompt for approval before running browser scripts.":"\u57F7\u884C\u700F\u89BD\u5668\u6307\u4EE4\u78BC\u524D\u5F48\u7A97\u8ACB\u6C42\u6838\u51C6\u3002","Allow full browser script execution without prompting.":"\u7121\u9808\u78BA\u8A8D\u76F4\u63A5\u5141\u8A31\u57F7\u884C\u700F\u89BD\u5668\u6307\u4EE4\u78BC\u3002","Play a sound when your action is needed or the agent finishes.":"\u9700\u8981\u4F60\u7684\u78BA\u8A8D\u6216\u667A\u6167\u9AD4\u5B8C\u6210\u4EFB\u52D9\u6642\u64AD\u653E\u63D0\u793A\u97F3\u3002","Show system notifications when your action is needed or the agent finishes.":"\u9700\u8981\u4F60\u7684\u78BA\u8A8D\u6216\u667A\u6167\u9AD4\u5B8C\u6210\u4EFB\u52D9\u6642\u63A8\u9001\u7CFB\u7D71\u901A\u77E5\u3002","Set the volume of agent sounds.":"\u8ABF\u6574\u667A\u6167\u9AD4\u63D0\u793A\u97F3\u7684\u97F3\u91CF\u5927\u5C0F\u3002","Only stored on your machine.":"\u50C5\u5132\u5B58\u65BC\u4F60\u7684\u672C\u6A5F\u88DD\u7F6E\u4E2D\u3002","The conversation was compacted while generating this response.":"\u7522\u751F\u6B64\u56DE\u8986\u671F\u9593\u5DF2\u81EA\u52D5\u58D3\u7E2E\u5C0D\u8A71\u4E0A\u4E0B\u6587\u3002","Controls permissions for remote conversations.":"\u63A7\u5236\u96F2\u7AEF\u9060\u7AEF\u5C0D\u8A71\u7684\u64CD\u4F5C\u6B0A\u9650\u3002","Controls the actions the agent can take.":"\u63A7\u5236\u667A\u6167\u9AD4\u53EF\u81EA\u4E3B\u57F7\u884C\u7684\u64CD\u4F5C\u7BC4\u570D\u3002","Configure what the agent can do in local and remote conversations.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u5728\u672C\u6A5F\u8207\u9060\u7AEF\u5C0D\u8A71\u4E2D\u53EF\u57F7\u884C\u7684\u64CD\u4F5C\u6B0A\u9650\u3002","Manage your model quota and credits.":"\u7BA1\u7406\u4F60\u7684\u6A21\u578B\u914D\u984D\u8207 AI \u9EDE\u6578\u9918\u984D\u3002","Manage your notification preferences.":"\u7BA1\u7406\u684C\u9762\u901A\u77E5\u8207\u63D0\u793A\u97F3\u504F\u597D\u8A2D\u5B9A\u3002","Work with local agents from another device.":"\u900F\u904E\u5176\u4ED6\u88DD\u7F6E\u9060\u7AEF\u5354\u4F5C\u63A7\u5236\u672C\u6A5F\u667A\u6167\u9AD4\u3002","Carries out the plan: searches, edits, builds, and tests. Pick a faster, cheaper model.":"\u8CA0\u8CAC\u57F7\u884C\u5177\u9AD4\u8A08\u756B\uFF08\u6AA2\u7D22\u3001\u7DE8\u8F2F\u3001\u5EFA\u7F6E\u8207\u6E2C\u8A66\uFF09\uFF0C\u5EFA\u8B70\u9078\u64C7\u66F4\u5FEB\u3001\u6210\u672C\u66F4\u4F4E\u7684\u6A21\u578B\u3002",Navigation:"\u5C0E\u89BD","Open Conversation Picker":"\u958B\u555F\u5C0D\u8A71\u9078\u64C7\u5668","Open File Search":"\u958B\u555F\u6A94\u6848\u641C\u5C0B","Open Command Palette":"\u958B\u555F\u547D\u4EE4\u9762\u677F","Close Tab":"\u95DC\u9589\u5206\u9801","Reopen Closed Tab":"\u91CD\u65B0\u958B\u555F\u5DF2\u95DC\u9589\u5206\u9801","Learn more":"\u77AD\u89E3\u66F4\u591A","Knowledge Work":"\u77E5\u8B58\u5DE5\u4F5C","Simplified interface for research, writing, and everyday tasks.":"\u9762\u5411\u7814\u7A76\u3001\u5BEB\u4F5C\u8207\u65E5\u5E38\u4EFB\u52D9\u7684\u7C21\u6F54\u4ECB\u9762\u3002","Software Engineering":"\u8EDF\u9AD4\u5DE5\u7A0B","Full interface for coding, developer tools, and managing agents.":"\u9762\u5411\u7A0B\u5F0F\u958B\u767C\u3001\u958B\u767C\u8005\u5DE5\u5177\u8207\u7BA1\u7406\u667A\u6167\u9AD4\u7684\u5B8C\u6574\u4ECB\u9762\u3002","Keyboard shortcuts":"\u9375\u76E4\u5FEB\u6377\u9375","Voice mode":"\u8A9E\u97F3\u6A21\u5F0F","The voice used in Voice mode. Powered by Gemini Live.":"\u8A9E\u97F3\u6A21\u5F0F\u6240\u4F7F\u7528\u7684\u97F3\u8272\uFF0C\u7531 Gemini Live \u9A45\u52D5\u3002","The voice used in Voice mode.":"\u8A9E\u97F3\u6A21\u5F0F\u6240\u4F7F\u7528\u7684\u97F3\u8272\u3002","Powered by Gemini Live.":"\u7531 Gemini Live \u9A45\u52D5\u3002","Not set":"\u672A\u8A2D\u5B9A",Change:"\u8B8A\u66F4","Change...":"\u8B8A\u66F4\u2026","Show All":"\u986F\u793A\u5168\u90E8","Show Less":"\u6536\u5408\u6E05\u55AE","Not in Project":"\u672A\u6B78\u5C6C\u5C08\u6848",Conversations:"\u5C0D\u8A71","Give Feedback":"\u63D0\u4F9B\u610F\u898B\u56DE\u994B","Manage Antigravity app settings.":"\u7BA1\u7406 Antigravity \u61C9\u7528\u7A0B\u5F0F\u8A2D\u5B9A\u3002","Notification settings":"\u901A\u77E5\u8A2D\u5B9A","To modify notification settings, open your operating system's system preferences.":"\u82E5\u8981\u4FEE\u6539\u901A\u77E5\u8A2D\u5B9A\uFF0C\u8ACB\u958B\u555F\u4F5C\u696D\u7CFB\u7D71\u7684\u7CFB\u7D71\u504F\u597D\u8A2D\u5B9A\u3002","Open System Preferences":"\u958B\u555F\u7CFB\u7D71\u504F\u597D\u8A2D\u5B9A","Open System Settings":"\u958B\u555F\u7CFB\u7D71\u8A2D\u5B9A",Version:"\u7248\u672C","Keyboard shortcuts for quick navigation and control.":"\u7528\u65BC\u5FEB\u901F\u5C0E\u89BD\u8207\u64CD\u4F5C\u7684\u9375\u76E4\u5FEB\u6377\u9375\u3002","Search shortcuts...":"\u641C\u5C0B\u5FEB\u6377\u9375\u2026","Select Previous Conversation":"\u5207\u63DB\u81F3\u4E0A\u4E00\u500B\u5C0D\u8A71","Select Next Conversation":"\u5207\u63DB\u81F3\u4E0B\u4E00\u500B\u5C0D\u8A71","Select Previous Tab":"\u5207\u63DB\u81F3\u4E0A\u4E00\u500B\u5206\u9801","Select Next Tab":"\u5207\u63DB\u81F3\u4E0B\u4E00\u500B\u5206\u9801","Previous Conversation":"\u4E0A\u4E00\u500B\u5C0D\u8A71","Next Conversation":"\u4E0B\u4E00\u500B\u5C0D\u8A71","Previous Tab":"\u4E0A\u4E00\u500B\u5206\u9801","Next Tab":"\u4E0B\u4E00\u500B\u5206\u9801","Focus Chat Input":"\u805A\u7126\u5C0D\u8A71\u8F38\u5165\u6846","Focus Message Input":"\u805A\u7126\u8A0A\u606F\u8F38\u5165\u6846","Focus Editor":"\u805A\u7126\u7DE8\u8F2F\u5668","Focus Terminal":"\u805A\u7126\u7D42\u7AEF\u6A5F","Focus Sidebar":"\u805A\u7126\u5074\u908A\u6B04","Toggle Left Sidebar":"\u5207\u63DB\u5DE6\u5074\u908A\u6B04","Toggle Right Sidebar":"\u5207\u63DB\u53F3\u5074\u908A\u6B04","Toggle Bottom Panel":"\u5207\u63DB\u5E95\u90E8\u9762\u677F","Toggle Full Screen":"\u5207\u63DB\u5168\u87A2\u5E55","Toggle Fullscreen":"\u5207\u63DB\u5168\u87A2\u5E55","Toggle Developer Tools":"\u5207\u63DB\u958B\u767C\u4EBA\u54E1\u5DE5\u5177","Open Shortcuts":"\u958B\u555F\u5FEB\u6377\u9375\u8A2D\u5B9A","Open Inbox":"\u958B\u555F\u6536\u4EF6\u5323","Open Projects":"\u958B\u555F\u5C08\u6848\u6E05\u55AE","Open Plugins":"\u958B\u555F\u5916\u639B\u7BA1\u7406","Open Automations":"\u958B\u555F\u81EA\u52D5\u5316","Close Window":"\u95DC\u9589\u8996\u7A97","Close All Tabs":"\u95DC\u9589\u5168\u90E8\u5206\u9801","Reload Window":"\u91CD\u65B0\u8F09\u5165\u8996\u7A97","Copy Last Response":"\u8907\u88FD\u6700\u5F8C\u4E00\u5247\u56DE\u8986","Regenerate Response":"\u91CD\u65B0\u7522\u751F\u56DE\u8986","Stop Agent":"\u505C\u6B62\u667A\u6167\u9AD4","Stop Generation":"\u505C\u6B62\u7522\u751F","Reset all shortcuts":"\u91CD\u8A2D\u5168\u90E8\u5FEB\u6377\u9375","Reset to defaults":"\u9084\u539F\u9810\u8A2D\u8A2D\u5B9A","Clear shortcut":"\u6E05\u9664\u5FEB\u6377\u9375","Record shortcut":"\u9304\u88FD\u5FEB\u6377\u9375","Press keys...":"\u8ACB\u6309\u4E0B\u5FEB\u6377\u9375\u2026","No shortcuts found":"\u627E\u4E0D\u5230\u7B26\u5408\u7684\u5FEB\u6377\u9375","No matching shortcuts":"\u627E\u4E0D\u5230\u7B26\u5408\u7684\u5FEB\u6377\u9375",Editing:"\u7DE8\u8F2F",Panels:"\u9762\u677F",Tabs:"\u5206\u9801",Window:"\u8996\u7A97","Models & Usage":"\u6A21\u578B\u8207\u7528\u91CF","Your plan:":"\u76EE\u524D\u8A02\u95B1\u65B9\u6848\uFF1A","You are subscribed to the best Google AI plan.":"\u4F60\u5DF2\u8A02\u95B1\u6700\u9AD8\u7B49\u7D1A\u7684 Google AI \u65B9\u6848\u3002","Upgrade plan":"\u5347\u7D1A\u65B9\u6848","Manage plan":"\u7BA1\u7406\u8A02\u95B1\u65B9\u6848","Manage subscription":"\u7BA1\u7406\u8A02\u95B1","When toggled on, Antigravity will use your AI credits to fulfill model requests once you're out of model quota. Antigravity will always use your model quota first before using AI credits.":"\u958B\u555F\u5F8C\uFF0C\u7576\u6A21\u578B\u914D\u984D\u7528\u76E1\u6642\uFF0CAntigravity \u5C07\u4F7F\u7528\u4F60\u7684 AI \u9EDE\u6578\u7E7C\u7E8C\u8655\u7406\u6A21\u578B\u8ACB\u6C42\u3002\u7CFB\u7D71\u59CB\u7D42\u512A\u5148\u6D88\u8017\u6A21\u578B\u914D\u984D\uFF0C\u518D\u4F7F\u7528 AI \u9EDE\u6578\u3002","Choose the models Orchestrator uses. A larger, smarter orchestrator model with a faster, cheaper executor gives high quality for fewer tokens.":"\u9078\u64C7\u7DE8\u6392\u5668\u4F7F\u7528\u7684\u6A21\u578B\u7D44\u5408\u3002\u4F7F\u7528\u66F4\u5F37\u5927\u7684\u7DE8\u6392\u4E3B\u6A21\u578B\u642D\u914D\u66F4\u5FEB\u3001\u66F4\u4F4E\u6210\u672C\u7684\u57F7\u884C\u5B50\u6A21\u578B\uFF0C\u80FD\u4EE5\u66F4\u5C11 Token \u7372\u5F97\u9AD8\u54C1\u8CEA\u8F38\u51FA\u3002","Plans the work, makes design decisions, and reviews the result. Pick a top-tier model. You can also pick one per conversation from the Orchestrator row in the model menu.":"\u8CA0\u8CAC\u898F\u5283\u4EFB\u52D9\u3001\u5236\u5B9A\u8A2D\u8A08\u6C7A\u7B56\u4E26\u5BE9\u6838\u7D50\u679C\uFF0C\u5EFA\u8B70\u9078\u64C7\u9802\u7D1A\u6A21\u578B\u3002\u4F60\u4E5F\u53EF\u4EE5\u5728\u6A21\u578B\u9078\u55AE\u7684\u7DE8\u6392\u5668\u4E00\u6B04\u4E2D\u6309\u5C0D\u8A71\u55AE\u7368\u6307\u5B9A\u3002","Gemini Models":"Gemini \u6A21\u578B","Claude Models":"Claude \u6A21\u578B","Partner Models":"\u5408\u4F5C\u6A21\u578B","Other Models":"\u5176\u4ED6\u6A21\u578B","Third-Party Models":"\u7B2C\u4E09\u65B9\u6A21\u578B","Model Quotas":"\u6A21\u578B\u914D\u984D","Weekly Limit Remaining":"\u6BCF\u9031\u5269\u9918\u914D\u984D","Five Hour Limit Remaining":"5 \u5C0F\u6642\u5269\u9918\u914D\u984D","5-Hour Limit Remaining":"5 \u5C0F\u6642\u5269\u9918\u914D\u984D","Daily Limit Remaining":"\u6BCF\u65E5\u5269\u9918\u914D\u984D","Monthly Limit Remaining":"\u6BCF\u6708\u5269\u9918\u914D\u984D","You have used some of your weekly limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5B8C\u5168\u91CD\u8A2D\u5012\u6578\uFF1A","You have used some of your 5-hour limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5B8C\u5168\u91CD\u8A2D\u5012\u6578\uFF1A","You have used some of your five-hour limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5B8C\u5168\u91CD\u8A2D\u5012\u6578\uFF1A","You have used all of your weekly limit, it will fully refresh in":"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5B8C\u5168\u91CD\u8A2D\u5012\u6578\uFF1A","You have used all of your 5-hour limit, it will fully refresh in":"\u4F60\u7684 5 \u5C0F\u6642\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5B8C\u5168\u91CD\u8A2D\u5012\u6578\uFF1A","You haven't used any of your weekly limit.":"\u4F60\u5C1A\u672A\u4F7F\u7528\u6BCF\u9031\u914D\u984D\u3002","You haven't used any of your 5-hour limit.":"\u4F60\u5C1A\u672A\u4F7F\u7528 5 \u5C0F\u6642\u914D\u984D\u3002","Folder where files downloaded in the built-in browser are saved.":"\u5167\u5EFA\u700F\u89BD\u5668\u4E0B\u8F09\u6A94\u6848\u7684\u9810\u8A2D\u5132\u5B58\u8CC7\u6599\u593E\u3002","Clear visited URLs and autocomplete suggestions from the built-in browser.":"\u6E05\u9664\u5167\u5EFA\u700F\u89BD\u5668\u4E2D\u5DF2\u9020\u8A2A\u7684\u7DB2\u5740\u7D00\u9304\u8207\u81EA\u52D5\u5B8C\u6210\u5EFA\u8B70\u3002","Configure allowed and denied URLs for the browser subagent. It runs in the built-in browser, so no separate browser install is needed.":"\u8A2D\u5B9A\u700F\u89BD\u5668\u5B50\u4EE3\u7406\u5141\u8A31\u8207\u7981\u6B62\u5B58\u53D6\u7684\u7DB2\u5740\u898F\u5247\u3002\u5B83\u65BC\u5167\u5EFA\u700F\u89BD\u5668\u57F7\u884C\uFF0C\u7121\u9808\u984D\u5916\u5B89\u88DD\u7368\u7ACB\u700F\u89BD\u5668\u3002","Settings for conversations outside of projects.":"\u4E0D\u5C6C\u65BC\u4EFB\u4F55\u5C08\u6848\u7684\u7368\u7ACB\u5C0D\u8A71\u8A2D\u5B9A\u3002","Settings for conversations in this project.":"\u6B64\u5C08\u6848\u5167\u5C0D\u8A71\u7684\u5C08\u5C6C\u8A2D\u5B9A\u3002","The breakdown below shows token usage from customizations like rules, skills, and MCP. If a budget is exceeded, large rules are demoted to path pointers and large customizations are excluded automatically.":"\u4E0B\u65B9\u660E\u7D30\u986F\u793A\u898F\u5247\u3001\u6280\u80FD\u8207 MCP \u7B49\u81EA\u8A02\u9805\u76EE\u7684 Token \u7528\u91CF\u3002\u82E5\u8D85\u51FA\u9810\u7B97\uFF0C\u8F03\u5927\u7684\u898F\u5247\u6703\u964D\u7D1A\u70BA\u8DEF\u5F91\u6307\u6A19\uFF0C\u8F03\u5927\u7684\u81EA\u8A02\u9805\u76EE\u5C07\u81EA\u52D5\u6392\u9664\u3002","Other Customizations":"\u5176\u4ED6\u81EA\u8A02\u9805\u76EE","Mcp Tools":"MCP \u5DE5\u5177","Show breakdowns":"\u6AA2\u8996\u660E\u7D30","Hide breakdowns":"\u6536\u5408\u660E\u7D30",Global:"\u5168\u57DF","Built-in":"\u5167\u5EFA","Plugin:":"\u5916\u639B\uFF1A","No rules":"\u5C1A\u7121\u898F\u5247","No skills":"\u5C1A\u7121\u6280\u80FD","No subagents":"\u5C1A\u7121\u5B50\u4EE3\u7406","No MCP servers":"\u5C1A\u7121 MCP \u670D\u52D9","No hooks":"\u5C1A\u7121\u639B\u9264"},ya=[{pattern:"^Started (\\d+) subagents?$",replace:"\u5DF2\u542F\u52A8 $1 \u4E2A\u5B50\u4EE3\u7406"},{pattern:"^Message from (.+)$",replace:"\u6765\u81EA $1 \u7684\u56DE\u62A5"},{pattern:"^Agent permissions preset: ([^,]+), Permissions cannot be changed while the agent is running$",replace:"\u6743\u9650\u9884\u8BBE\uFF1A$1\uFF08\u8FD0\u884C\u671F\u95F4\u6682\u4E0D\u53EF\u4FEE\u6539\u6743\u9650\uFF09"},{pattern:"^Agent permissions preset: (.+)$",replace:"\u6743\u9650\u9884\u8BBE\uFF1A$1"},{pattern:"^Select Sidebar Item (\\d+)$",replace:"\u5207\u6362\u4FA7\u8FB9\u680F\u7B2C $1 \u9879"},{pattern:"^(\\d+) tools? available$",replace:"$1 \u4E2A\u53EF\u7528\u5DE5\u5177"},{pattern:"^(\\d+) servers? connected$",replace:"\u5DF2\u8FDE\u63A5 $1 \u4E2A\u670D\u52A1"},{pattern:"^(\\d+) conversations?$",replace:"$1 \u4E2A\u5BF9\u8BDD"},{pattern:"^(\\d+) matches$",replace:"$1 \u5904\u5339\u914D"},{pattern:"^(\\d+) of (\\d+)$",replace:"$1 / $2"},{pattern:"^Your plan:\\s*(.+)$",replace:"\u5F53\u524D\u8BA2\u9605\u65B9\u6848\uFF1A$1"},{pattern:"^You are subscribed to the (.+) plan\\.$",replace:"\u4F60\u5F53\u524D\u8BA2\u9605\u7684\u662F $1 \u65B9\u6848\u3002"},{pattern:"^Plugin:\\s*(.+)$",replace:"\u63D2\u4EF6\uFF1A$1"},{pattern:"^Show (\\d+) breakdowns?$",replace:"\u67E5\u770B $1 \u9879\u660E\u7EC6"},{pattern:"^Hide (\\d+) breakdowns?$",replace:"\u6536\u8D77 $1 \u9879\u660E\u7EC6"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) days?, (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5929 $2 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) days?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5929\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6 $2 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) seconds?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u79D2\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in less than a minute\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728\u4E0D\u5230 1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) days?, (\\d+) hours?\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5929 $2 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) days?\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5929\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6 $2 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6 $2 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) seconds?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728 $1 \u79D2\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in less than a minute\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728\u4E0D\u5230 1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728 $1 \u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u65F6\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6 $2 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u65F6\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u65F6\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u7684 5 \u5C0F\u65F6\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^(\\d+) days?, (\\d+) hours?$",replace:"$1 \u5929 $2 \u5C0F\u65F6"},{pattern:"^(\\d+) hours?, (\\d+) minutes?$",replace:"$1 \u5C0F\u65F6 $2 \u5206\u949F"},{pattern:"^(\\d+) minutes?, (\\d+) seconds?$",replace:"$1 \u5206\u949F $2 \u79D2"},{pattern:"^(\\d+) days?$",replace:"$1 \u5929"},{pattern:"^(\\d+) hours?$",replace:"$1 \u5C0F\u65F6"},{pattern:"^(\\d+) minutes?$",replace:"$1 \u5206\u949F"},{pattern:"^(\\d+) seconds?$",replace:"$1 \u79D2"},{pattern:"^less than a minute$",flags:"i",replace:"\u4E0D\u5230 1 \u5206\u949F"}],xa=[{pattern:"^Started (\\d+) subagents?$",replace:"\u5DF2\u555F\u52D5 $1 \u500B\u5B50\u4EE3\u7406"},{pattern:"^Message from (.+)$",replace:"\u4F86\u81EA $1 \u7684\u56DE\u5831"},{pattern:"^Agent permissions preset: ([^,]+), Permissions cannot be changed while the agent is running$",replace:"\u6B0A\u9650\u9810\u8A2D\uFF1A$1\uFF08\u57F7\u884C\u671F\u9593\u66AB\u4E0D\u53EF\u4FEE\u6539\u6B0A\u9650\uFF09"},{pattern:"^Agent permissions preset: (.+)$",replace:"\u6B0A\u9650\u9810\u8A2D\uFF1A$1"},{pattern:"^Select Sidebar Item (\\d+)$",replace:"\u5207\u63DB\u5074\u908A\u6B04\u7B2C $1 \u9805"},{pattern:"^(\\d+) tools? available$",replace:"$1 \u500B\u53EF\u7528\u5DE5\u5177"},{pattern:"^(\\d+) servers? connected$",replace:"\u5DF2\u9023\u63A5 $1 \u500B\u670D\u52D9"},{pattern:"^(\\d+) conversations?$",replace:"$1 \u500B\u5C0D\u8A71"},{pattern:"^(\\d+) matches$",replace:"$1 \u8655\u76F8\u7B26"},{pattern:"^(\\d+) of (\\d+)$",replace:"$1 / $2"},{pattern:"^Your plan:\\s*(.+)$",replace:"\u76EE\u524D\u8A02\u95B1\u65B9\u6848\uFF1A$1"},{pattern:"^You are subscribed to the (.+) plan\\.$",replace:"\u4F60\u76EE\u524D\u8A02\u95B1\u7684\u662F $1 \u65B9\u6848\u3002"},{pattern:"^Plugin:\\s*(.+)$",replace:"\u5916\u639B\uFF1A$1"},{pattern:"^Show (\\d+) breakdowns?$",replace:"\u6AA2\u8996 $1 \u9805\u660E\u7D30"},{pattern:"^Hide (\\d+) breakdowns?$",replace:"\u6536\u5408 $1 \u9805\u660E\u7D30"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) days?, (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5929 $2 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) days?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5929\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5C0F\u6642 $2 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) seconds?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u79D2\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in less than a minute\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC\u4E0D\u5230 1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) days?, (\\d+) hours?\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5929 $2 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) days?\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5929\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5C0F\u6642 $2 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5C0F\u6642 $2 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) seconds?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC $1 \u79D2\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in less than a minute\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC\u4E0D\u5230 1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u6642\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5C0F\u6642 $2 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u6642\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u6642\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u7684 5 \u5C0F\u6642\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^(\\d+) days?, (\\d+) hours?$",replace:"$1 \u5929 $2 \u5C0F\u6642"},{pattern:"^(\\d+) hours?, (\\d+) minutes?$",replace:"$1 \u5C0F\u6642 $2 \u5206\u9418"},{pattern:"^(\\d+) minutes?, (\\d+) seconds?$",replace:"$1 \u5206\u9418 $2 \u79D2"},{pattern:"^(\\d+) days?$",replace:"$1 \u5929"},{pattern:"^(\\d+) hours?$",replace:"$1 \u5C0F\u6642"},{pattern:"^(\\d+) minutes?$",replace:"$1 \u5206\u9418"},{pattern:"^(\\d+) seconds?$",replace:"$1 \u79D2"},{pattern:"^less than a minute$",flags:"i",replace:"\u4E0D\u5230 1 \u5206\u9418"}];var Di={code:"zh-CN",name:"Simplified Chinese",nativeName:"\u7B80\u4F53\u4E2D\u6587",direction:"ltr",builtin:!0,exact:{...ga,Overview:"\u6982\u89C8",Projects:"\u9879\u76EE",Project:"\u9879\u76EE",Workspace:"\u5DE5\u4F5C\u533A",Workspaces:"\u5DE5\u4F5C\u533A",Inbox:"\u6536\u4EF6\u7BB1",Automations:"\u81EA\u52A8\u5316",Customizations:"\u81EA\u5B9A\u4E49",Plugins:"\u63D2\u4EF6",Plugin:"\u63D2\u4EF6",Marketplace:"\u63D2\u4EF6\u5E02\u573A",Installed:"\u5DF2\u5B89\u88C5",Browse:"\u6D4F\u89C8",Skills:"\u6280\u80FD",Rules:"\u89C4\u5219",Hooks:"\u94A9\u5B50",Workflows:"\u5DE5\u4F5C\u6D41","MCP Servers":"MCP \u670D\u52A1",Settings:"\u8BBE\u7F6E",Preferences:"\u504F\u597D\u8BBE\u7F6E",Account:"\u8D26\u53F7","Sign in":"\u767B\u5F55","Sign out":"\u9000\u51FA\u767B\u5F55",Help:"\u5E2E\u52A9",Documentation:"\u6587\u6863",Feedback:"\u53CD\u9988",Changelog:"\u66F4\u65B0\u65E5\u5FD7",About:"\u5173\u4E8E","New Conversation":"\u65B0\u5EFA\u5BF9\u8BDD","New conversation":"\u65B0\u5EFA\u5BF9\u8BDD","New Chat":"\u65B0\u5EFA\u5BF9\u8BDD","New Conversation in Project":"\u5728\u9879\u76EE\u4E2D\u65B0\u5EFA\u5BF9\u8BDD","New tab":"\u65B0\u5EFA\u6807\u7B7E\u9875","New Tab":"\u65B0\u5EFA\u6807\u7B7E\u9875","Create New Project":"\u521B\u5EFA\u65B0\u9879\u76EE","Open Project":"\u6253\u5F00\u9879\u76EE","Open Folder":"\u6253\u5F00\u6587\u4EF6\u5939",Recent:"\u6700\u8FD1",Pinned:"\u5DF2\u7F6E\u9876",Starred:"\u5DF2\u661F\u6807",Archived:"\u5DF2\u5F52\u6863","All conversations":"\u5168\u90E8\u5BF9\u8BDD","Search Conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations...":"\u641C\u7D22\u5BF9\u8BDD\u2026","No conversations yet":"\u6682\u65E0\u5BF9\u8BDD","No results found":"\u672A\u627E\u5230\u5339\u914D\u7ED3\u679C","Conversation Log":"\u5BF9\u8BDD\u65E5\u5FD7","Conversation turns":"\u5BF9\u8BDD\u8F6E\u6B21","Load older messages":"\u52A0\u8F7D\u66F4\u65E9\u7684\u6D88\u606F","Scroll to Bottom":"\u6EDA\u52A8\u5230\u5E95\u90E8","Pin conversation":"\u7F6E\u9876\u5BF9\u8BDD","Unpin conversation":"\u53D6\u6D88\u7F6E\u9876","Star conversation":"\u661F\u6807\u5BF9\u8BDD","Unstar conversation":"\u53D6\u6D88\u661F\u6807","Archive conversation":"\u5F52\u6863\u5BF9\u8BDD","Unarchive conversation":"\u53D6\u6D88\u5F52\u6863","Delete conversation":"\u5220\u9664\u5BF9\u8BDD","Rename conversation":"\u91CD\u547D\u540D\u5BF9\u8BDD","Duplicate conversation":"\u590D\u5236\u5BF9\u8BDD","Project options":"\u9879\u76EE\u9009\u9879","Customize Sections":"\u81EA\u5B9A\u4E49\u5206\u533A","Display Options":"\u663E\u793A\u9009\u9879","Show or Hide Plugins":"\u663E\u793A\u6216\u9690\u85CF\u63D2\u4EF6","Toggle Sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle Side Panel":"\u5207\u6362\u53F3\u4FA7\u9762\u677F","Toggle Overview Panel":"\u5207\u6362\u6982\u89C8\u9762\u677F","Go Back":"\u540E\u9000","Go Forward":"\u524D\u8FDB",Files:"\u6587\u4EF6",Changes:"\u53D8\u66F4",Terminal:"\u7EC8\u7AEF",Search:"\u641C\u7D22",Review:"\u5BA1\u67E5",Diff:"\u5DEE\u5F02","View Diff":"\u67E5\u770B\u5DEE\u5F02",History:"\u5386\u53F2\u8BB0\u5F55","Background Tasks":"\u540E\u53F0\u4EFB\u52A1",Subagents:"\u5B50\u4EE3\u7406",Artifacts:"\u4EA7\u7269",Plan:"\u8BA1\u5212",Planning:"\u89C4\u5212\u6A21\u5F0F",Fast:"\u6781\u901F\u6A21\u5F0F",Turbo:"\u52A0\u901F\u6A21\u5F0F",Auto:"\u81EA\u52A8\u6A21\u5F0F",Ask:"\u8BE2\u95EE\u6A21\u5F0F",Agent:"\u667A\u80FD\u4F53",Agents:"\u667A\u80FD\u4F53",Swarm:"\u8702\u7FA4\u534F\u540C",Browser:"\u6D4F\u89C8\u5668",Editor:"\u7F16\u8F91\u5668",Explorer:"\u8D44\u6E90\u7BA1\u7406\u5668",Outline:"\u5927\u7EB2",Timeline:"\u65F6\u95F4\u7EBF",Problems:"\u95EE\u9898",Output:"\u8F93\u51FA",Console:"\u63A7\u5236\u53F0",Debug:"\u8C03\u8BD5","You said":"\u4F60\u63D0\u95EE","Agent said":"\u52A9\u624B\u56DE\u590D","Agent working":"\u52A9\u624B\u5904\u7406\u4E2D",Thinking:"\u601D\u8003\u4E2D","Thinking...":"\u6B63\u5728\u601D\u8003\u2026",Working:"\u5904\u7406\u4E2D","Working...":"\u6B63\u5728\u5904\u7406\u2026",Running:"\u8FD0\u884C\u4E2D","Running...":"\u6B63\u5728\u8FD0\u884C\u2026","In progress":"\u8FDB\u884C\u4E2D","Not started":"\u672A\u5F00\u59CB",Pending:"\u7B49\u5F85\u4E2D",Queued:"\u6392\u961F\u4E2D",Completed:"\u5DF2\u5B8C\u6210",Done:"\u5B8C\u6210",Failed:"\u5931\u8D25",Error:"\u9519\u8BEF",Warning:"\u8B66\u544A",Cancelled:"\u5DF2\u53D6\u6D88",Canceled:"\u5DF2\u53D6\u6D88",Paused:"\u5DF2\u6682\u505C",Waiting:"\u7B49\u5F85\u4E2D",Idle:"\u7A7A\u95F2",Ready:"\u5C31\u7EEA",Connected:"\u5DF2\u8FDE\u63A5",Disconnected:"\u5DF2\u65AD\u5F00","Loading...":"\u52A0\u8F7D\u4E2D\u2026","Saving...":"\u4FDD\u5B58\u4E2D\u2026","Ask anything":"\u8F93\u5165\u4EFB\u4F55\u95EE\u9898","Ask anything...":"\u8F93\u5165\u4EFB\u4F55\u95EE\u9898\u2026","Ask a follow-up...":"\u7EE7\u7EED\u8FFD\u95EE\u2026","Type a message...":"\u8F93\u5165\u6D88\u606F\u2026","Message Antigravity...":"\u7ED9 Antigravity \u53D1\u6D88\u606F\u2026","Add context":"\u6DFB\u52A0\u4E0A\u4E0B\u6587","Attach file":"\u9644\u52A0\u6587\u4EF6","Upload image":"\u4E0A\u4F20\u56FE\u7247","Record voice memo":"\u5F55\u5236\u8BED\u97F3\u5907\u5FD8","Start Voice mode":"\u5F00\u542F\u8BED\u97F3\u6A21\u5F0F",Send:"\u53D1\u9001",Stop:"\u505C\u6B62","Stop execution":"\u505C\u6B62\u6267\u884C",Cancel:"\u53D6\u6D88","Cancel (\u2303C)":"\u53D6\u6D88 (\u2303C)",Confirm:"\u786E\u8BA4",Continue:"\u7EE7\u7EED",Proceed:"\u7EE7\u7EED\u6267\u884C",Submit:"\u63D0\u4EA4",Save:"\u4FDD\u5B58",Apply:"\u5E94\u7528",Reset:"\u91CD\u7F6E",Restore:"\u6062\u590D",Clear:"\u6E05\u7A7A",Close:"\u5173\u95ED",Open:"\u6253\u5F00",Edit:"\u7F16\u8F91",Delete:"\u5220\u9664",Remove:"\u79FB\u9664",Add:"\u6DFB\u52A0",Create:"\u521B\u5EFA",Update:"\u66F4\u65B0",Refresh:"\u5237\u65B0",Reload:"\u91CD\u65B0\u52A0\u8F7D",Retry:"\u91CD\u8BD5",Copy:"\u590D\u5236",Copied:"\u5DF2\u590D\u5236",Paste:"\u7C98\u8D34",Download:"\u4E0B\u8F7D",Export:"\u5BFC\u51FA",Import:"\u5BFC\u5165",Share:"\u5206\u4EAB",Enable:"\u542F\u7528",Disable:"\u505C\u7528",Enabled:"\u5DF2\u542F\u7528",Disabled:"\u5DF2\u505C\u7528",Install:"\u5B89\u88C5",Uninstall:"\u5378\u8F7D",Accept:"\u63A5\u53D7","Accept all":"\u5168\u90E8\u63A5\u53D7","Accept All":"\u5168\u90E8\u63A5\u53D7",Reject:"\u62D2\u7EDD","Reject all":"\u5168\u90E8\u62D2\u7EDD","Reject All":"\u5168\u90E8\u62D2\u7EDD",Allow:"\u5141\u8BB8","Always allow":"\u59CB\u7EC8\u5141\u8BB8",Deny:"\u62D2\u7EDD",Approve:"\u6279\u51C6",Dismiss:"\u5FFD\u7565",Skip:"\u8DF3\u8FC7",Undo:"\u64A4\u9500","Undo to this point":"\u56DE\u9000\u5230\u6B64\u6B65\u9AA4",Redo:"\u91CD\u505A",Expand:"\u5C55\u5F00",Collapse:"\u6536\u8D77","Show more":"\u5C55\u5F00\u66F4\u591A","Show less":"\u6536\u8D77\u5185\u5BB9","See all":"\u67E5\u770B\u5168\u90E8","More actions":"\u66F4\u591A\u64CD\u4F5C","More options":"\u66F4\u591A\u9009\u9879","Good response":"\u8D5E\u4E00\u4E2A","Bad response":"\u8E29\u4E00\u4E0B","Fold code block":"\u6298\u53E0\u4EE3\u7801\u5757","Unfold code block":"\u5C55\u5F00\u4EE3\u7801\u5757","Add inline comment":"\u6DFB\u52A0\u884C\u5185\u8BC4\u8BBA",Ran:"\u5DF2\u8FD0\u884C",Read:"\u5DF2\u8BFB\u53D6",Edited:"\u5DF2\u7F16\u8F91",Created:"\u5DF2\u521B\u5EFA",Deleted:"\u5DF2\u5220\u9664",Searched:"\u5DF2\u641C\u7D22",Model:"\u6A21\u578B",Models:"\u6A21\u578B","Select model":"\u9009\u62E9\u6A21\u578B",Reasoning:"\u63A8\u7406",Effort:"\u601D\u8003\u5F3A\u5EA6",Low:"\u4F4E",Medium:"\u4E2D",High:"\u9AD8","Extra High":"\u6781\u9AD8",Theme:"\u4E3B\u9898",Appearance:"\u5916\u89C2",Light:"\u6D45\u8272",Dark:"\u6DF1\u8272",System:"\u8DDF\u968F\u7CFB\u7EDF",General:"\u901A\u7528",Permissions:"\u6743\u9650",Security:"\u5B89\u5168",Privacy:"\u9690\u79C1",Notifications:"\u901A\u77E5",Shortcuts:"\u5FEB\u6377\u952E","Keyboard Shortcuts":"\u952E\u76D8\u5FEB\u6377\u952E",Language:"\u8BED\u8A00",Advanced:"\u9AD8\u7EA7",Experimental:"\u5B9E\u9A8C\u6027\u529F\u80FD","CLI Project":"CLI \u9879\u76EE",Local:"\u672C\u5730",Remote:"\u8FDC\u7A0B",Default:"\u9ED8\u8BA4",Custom:"\u81EA\u5B9A\u4E49",None:"\u65E0",On:"\u5F00",Off:"\u5173",Yes:"\u662F",No:"\u5426",OK:"\u786E\u5B9A",Analyzed:"\u5DF2\u5206\u6790",Executed:"\u5DF2\u6267\u884C",Sidebar:"\u4FA7\u8FB9\u680F",Breadcrumb:"\u9762\u5305\u5C51\u5BFC\u822A","Response actions":"\u56DE\u590D\u64CD\u4F5C","File Viewer":"\u6587\u4EF6\u67E5\u770B\u5668","File Viewer header":"\u6587\u4EF6\u67E5\u770B\u5668\u9876\u680F","File path breadcrumbs":"\u6587\u4EF6\u8DEF\u5F84\u5BFC\u822A"},patterns:[{pattern:"^See all \\((\\d+)\\)$",replace:"\u67E5\u770B\u5168\u90E8 ($1)"},{pattern:"^(\\d+) files? changed$",replace:"\u5DF2\u4FEE\u6539 $1 \u4E2A\u6587\u4EF6"},{pattern:"^Worked for (.+)$",replace:"\u5DF2\u8017\u65F6 $1"},{pattern:"^Thought for (.+)$",replace:"\u5DF2\u601D\u8003 $1"},{pattern:"^Turn (\\d+) of (\\d+)$",replace:"\u7B2C $1 / $2 \u8F6E"},{pattern:"^Plan, (\\d+) of (\\d+) steps done$",replace:"\u8BA1\u5212\u8FDB\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65"},{pattern:"^(\\d+)/(\\d+) steps\\. Show plan$",replace:"$1/$2 \u6B65 \xB7 \u67E5\u770B\u8BA1\u5212"},{pattern:"^(\\d+)/(\\d+) steps$",replace:"\u8FDB\u5EA6 $1/$2 \u6B65"},{pattern:"^(\\d+) lines? added, (\\d+) lines? removed$",replace:"\u65B0\u589E $1 \u884C\uFF0C\u5220\u9664 $2 \u884C"},{pattern:"^Load older messages, showing (\\d+) of (\\d+)$",replace:"\u52A0\u8F7D\u66F4\u65E9\u6D88\u606F\uFF08\u5F53\u524D\u663E\u793A $1 / $2\uFF09"},{pattern:"^Fold lines (\\d+)-(\\d+)$",replace:"\u6298\u53E0\u7B2C $1-$2 \u884C"},{pattern:"^Unfold lines (\\d+)-(\\d+)$",replace:"\u5C55\u5F00\u7B2C $1-$2 \u884C"},{pattern:"^Close (.+)$",replace:"\u5173\u95ED $1"},{pattern:"^Project: (.+)$",replace:"\u9879\u76EE\uFF1A$1"},{pattern:"^Conversation: (.+)$",replace:"\u5BF9\u8BDD\uFF1A$1"},{pattern:"^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$",replace:"\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1\uFF08\u5E94\u7528\u4E8E /btw \u4E0E\u4E0B\u4E00\u8F6E\u6D88\u606F\uFF09"},{pattern:"^Select model, current: (.+)$",replace:"\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1"},{pattern:"^(\\d+)s ago$",replace:"$1 \u79D2\u524D"},{pattern:"^(\\d+)m ago$",replace:"$1 \u5206\u949F\u524D"},{pattern:"^(\\d+)h ago$",replace:"$1 \u5C0F\u65F6\u524D"},{pattern:"^(\\d+)d ago$",replace:"$1 \u5929\u524D"},{pattern:"^Just now$",flags:"i",replace:"\u521A\u521A"},{pattern:"^(\\d+) results?$",replace:"$1 \u6761\u7ED3\u679C"},{pattern:"^(\\d+) items?$",replace:"$1 \u9879"},{pattern:"^(\\d+) errors?$",replace:"$1 \u4E2A\u9519\u8BEF"},{pattern:"^(\\d+) warnings?$",replace:"$1 \u4E2A\u8B66\u544A"},...ya],pluginUi:{"brand.subtitle":"\u5168\u5C40\u6D1E\u5BDF\u4E0E\u5149\u5B66\u68F1\u955C\u5DE5\u4F5C\u53F0 \xB7 \u66F4\u65B0\u4E8E {time}","topbar.theme":"\u4E3B\u9898: {theme}","topbar.refresh":"\u5237\u65B0\u6570\u636E","topbar.refreshing":"\u5237\u65B0\u4E2D...","tab.overview":"\u5168\u5C40\u603B\u89C8","tab.quota":"\u6A21\u578B\u4E0E\u989D\u5EA6","tab.analytics":"\u5168\u5C40\u603B\u89C8","tab.search":"\u4F1A\u8BDD\u4E2D\u5FC3","tab.hooks":"\u8FD0\u884C\u8BCA\u65AD","tab.settings":"\u504F\u597D\u8BBE\u7F6E","settings.appearance.title":"\u89C6\u89C9\u4E3B\u9898\u4E0E\u52A8\u6548\u8BBE\u7F6E","settings.appearance.theme":"\u754C\u9762\u914D\u8272\u4E3B\u9898","settings.appearance.theme.desc":"10 \u5957\u7CBE\u9009\u7ECF\u5178\u6DF1\u6D45\u914D\u8272\u4E3B\u9898\uFF08\u542B 5 \u5957\u62A4\u773C\u6D45\u8272\uFF09\uFF0C\u5373\u65F6\u9884\u89C8\u5E76\u540C\u6B65\u81F3\u684C\u9762\u4E3B\u754C\u9762","settings.theme.obsidian":"\u661F\u8680\u66DC\u77F3","settings.theme.pine":"\u677E\u70DF\u58A8\u97F5","settings.theme.aurora":"\u6781\u5149\u5E7B\u5883","settings.theme.nord":"\u5317\u6B27\u6781\u591C","settings.theme.crystal":"\u51B0\u5DDD\u7409\u7483","settings.theme.paper":"\u6696\u7EB8\u4E66\u5377","settings.theme.latte":"\u62FF\u94C1\u67D4\u96FE","settings.theme.dawn":"\u73AB\u7470\u6668\u66E6","settings.theme.sage":"\u9752\u5C9A\u7AF9\u97F5","settings.theme.host":"\u8DDF\u968F\u7CFB\u7EDF","settings.i18n.title":"\u754C\u9762\u8BED\u8A00\u4E0E\u5168\u91CF\u7FFB\u8BD1","settings.i18n.enabled":"\u542F\u7528\u5168\u5C40\u6C49\u5316\u4E0E\u591A\u8BED\u8A00\u5207\u6362","settings.i18n.enabled.desc":"\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5B9E\u65F6\u7FFB\u8BD1\uFF0C\u8986\u76D6\u4FA7\u680F\u3001\u7CFB\u7EDF\u8BBE\u7F6E\u4E0E\u4E0B\u62C9\u9009\u62E9\u9879\uFF1B\u5173\u95ED\u540E\u7ACB\u5373\u8FD8\u539F\u539F\u7248\u754C\u9762","settings.i18n.hostUi":"\u7FFB\u8BD1 Antigravity \u4E3B\u754C\u9762\u4E0E\u7CFB\u7EDF\u8BBE\u7F6E","settings.i18n.hostUi.desc":"\u5168\u9762\u7FFB\u8BD1\u83DC\u5355\u3001\u7CFB\u7EDF\u8BBE\u7F6E\u3001\u4E0B\u62C9\u9009\u62E9\u9879\u3001\u5360\u4F4D\u63D0\u793A\u4E0E\u6C14\u6CE1\uFF0C\u4E25\u683C\u8DF3\u8FC7\u4EE3\u7801\u533A\u4E0E\u804A\u5929\u6B63\u6587","settings.i18n.pluginUi":"\u540C\u6B65\u5207\u6362\u63D2\u4EF6\u5DE5\u4F5C\u53F0\u8BED\u8A00","settings.i18n.pluginUi.desc":"\u8BA9 Agy Prism Suite \u770B\u677F\u5BFC\u822A\u4E0E\u8BBE\u7F6E\u9762\u677F\u540C\u6B65\u5207\u6362\u4E3A\u6240\u9009\u8BED\u8A00","settings.i18n.lang":"\u5F53\u524D\u754C\u9762\u8BED\u8A00","settings.i18n.lang.desc":"\u652F\u6301\u7B80\u4F53\u4E2D\u6587\u3001\u7E41\u4F53\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u5E76\u81EA\u52A8\u8BC6\u522B\u672C\u5730\u6269\u5C55\u8BED\u8A00\u5305","settings.i18n.future":"\u9884\u7559\u5176\u4ED6\u8BED\u8A00\u6269\u5C55\u5165\u53E3\u4E0E\u81EA\u5B9A\u4E49\u8BED\u8A00\u5305","settings.i18n.exportBtn":"\u5BFC\u51FA\u81EA\u5B9A\u4E49\u8BED\u8A00\u5305\u6A21\u677F","settings.layer1.title":"\u6838\u5FC3\u76D1\u63A7\u4E0E\u6570\u636E\u6A21\u5757","settings.autoTitle.title":"\u4F1A\u8BDD\u81EA\u52A8\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7EA7 / \u81EA\u5B9A\u4E49\u89C4\u5219\uFF09","settings.fastSuite.title":"agy-fast \u4EE3\u7801\u52A0\u901F\u5F15\u64CE\u4E0E\u7248\u672C\u540C\u6B65","settings.layer2.title":"\u684C\u9762\u4F53\u9A8C\u589E\u5F3A\u4E0E\u5BA0\u7269\u4F34\u4FA3"}};var Gi={code:"zh-TW",name:"Traditional Chinese",nativeName:"\u7E41\u9AD4\u4E2D\u6587",direction:"ltr",builtin:!0,exact:{...va,Overview:"\u7E3D\u89BD",Projects:"\u5C08\u6848",Project:"\u5C08\u6848",Workspace:"\u5DE5\u4F5C\u5340",Workspaces:"\u5DE5\u4F5C\u5340",Inbox:"\u6536\u4EF6\u5323",Automations:"\u81EA\u52D5\u5316",Customizations:"\u81EA\u8A02\u9805\u76EE",Plugins:"\u5916\u639B\u7A0B\u5F0F",Plugin:"\u5916\u639B\u7A0B\u5F0F",Marketplace:"\u5916\u639B\u5E02\u96C6",Installed:"\u5DF2\u5B89\u88DD",Browse:"\u700F\u89BD",Skills:"\u6280\u80FD",Rules:"\u898F\u5247",Hooks:"\u639B\u9264",Workflows:"\u5DE5\u4F5C\u6D41\u7A0B","MCP Servers":"MCP \u670D\u52D9",Settings:"\u8A2D\u5B9A",Preferences:"\u504F\u597D\u8A2D\u5B9A",Account:"\u5E33\u6236","Sign in":"\u767B\u5165","Sign out":"\u767B\u51FA",Help:"\u8AAA\u660E",Documentation:"\u6587\u4EF6",Feedback:"\u610F\u898B\u56DE\u994B",Changelog:"\u66F4\u65B0\u65E5\u8A8C",About:"\u95DC\u65BC","New Conversation":"\u65B0\u589E\u5C0D\u8A71","New conversation":"\u65B0\u589E\u5C0D\u8A71","New Chat":"\u65B0\u589E\u5C0D\u8A71","New Conversation in Project":"\u5728\u5C08\u6848\u4E2D\u65B0\u589E\u5C0D\u8A71","New tab":"\u65B0\u5206\u9801","New Tab":"\u65B0\u5206\u9801","Create New Project":"\u5EFA\u7ACB\u65B0\u5C08\u6848","Open Project":"\u958B\u555F\u5C08\u6848","Open Folder":"\u958B\u555F\u8CC7\u6599\u593E",Recent:"\u6700\u8FD1\u4F7F\u7528",Pinned:"\u5DF2\u91D8\u9078",Starred:"\u5DF2\u52A0\u661F\u865F",Archived:"\u5DF2\u5C01\u5B58","All conversations":"\u6240\u6709\u5C0D\u8A71","Search Conversations":"\u641C\u5C0B\u5C0D\u8A71","Search conversations":"\u641C\u5C0B\u5C0D\u8A71","Search conversations...":"\u641C\u5C0B\u5C0D\u8A71\u2026","No conversations yet":"\u5C1A\u7121\u5C0D\u8A71\u7D00\u9304","No results found":"\u627E\u4E0D\u5230\u7B26\u5408\u7684\u7D50\u679C","Conversation Log":"\u5C0D\u8A71\u8A18\u9304","Conversation turns":"\u5C0D\u8A71\u8F2A\u6B21","Load older messages":"\u8F09\u5165\u8F03\u820A\u8A0A\u606F","Scroll to Bottom":"\u6372\u52D5\u81F3\u5E95\u90E8","Pin conversation":"\u91D8\u9078\u5C0D\u8A71","Unpin conversation":"\u53D6\u6D88\u91D8\u9078","Star conversation":"\u52A0\u4E0A\u661F\u865F","Unstar conversation":"\u53D6\u6D88\u661F\u865F","Archive conversation":"\u5C01\u5B58\u5C0D\u8A71","Unarchive conversation":"\u53D6\u6D88\u5C01\u5B58","Delete conversation":"\u522A\u9664\u5C0D\u8A71","Rename conversation":"\u91CD\u65B0\u547D\u540D\u5C0D\u8A71","Duplicate conversation":"\u8907\u88FD\u5C0D\u8A71","Project options":"\u5C08\u6848\u9078\u9805","Customize Sections":"\u81EA\u8A02\u5206\u5340","Display Options":"\u986F\u793A\u9078\u9805","Show or Hide Plugins":"\u986F\u793A\u6216\u96B1\u85CF\u5916\u639B","Toggle Sidebar":"\u5207\u63DB\u5074\u908A\u6B04","Toggle sidebar":"\u5207\u63DB\u5074\u908A\u6B04","Toggle Side Panel":"\u5207\u63DB\u53F3\u5074\u9762\u677F","Toggle Overview Panel":"\u5207\u63DB\u7E3D\u89BD\u9762\u677F","Go Back":"\u8FD4\u56DE","Go Forward":"\u524D\u9032",Files:"\u6A94\u6848",Changes:"\u8B8A\u66F4",Terminal:"\u7D42\u7AEF\u6A5F",Search:"\u641C\u5C0B",Review:"\u6AA2\u95B1",Diff:"\u5DEE\u7570\u6BD4\u8F03","View Diff":"\u6AA2\u8996\u5DEE\u7570",History:"\u6B77\u53F2\u7D00\u9304","Background Tasks":"\u80CC\u666F\u5DE5\u4F5C",Subagents:"\u5B50\u4EE3\u7406",Artifacts:"\u7522\u51FA\u7269",Plan:"\u8A08\u756B",Planning:"\u898F\u5283\u6A21\u5F0F",Fast:"\u6975\u901F\u6A21\u5F0F",Turbo:"\u52A0\u901F\u6A21\u5F0F",Auto:"\u81EA\u52D5\u6A21\u5F0F",Ask:"\u8A62\u554F\u6A21\u5F0F",Agent:"\u4EE3\u7406",Agents:"\u4EE3\u7406",Swarm:"\u8702\u7FA4\u5354\u4F5C",Browser:"\u700F\u89BD\u5668",Editor:"\u7DE8\u8F2F\u5668",Explorer:"\u6A94\u6848\u7E3D\u7BA1",Outline:"\u5927\u7DB1",Timeline:"\u6642\u9593\u8EF8",Problems:"\u554F\u984C",Output:"\u8F38\u51FA",Console:"\u4E3B\u63A7\u53F0",Debug:"\u5075\u932F","You said":"\u4F60\u7684\u63D0\u554F","Agent said":"\u52A9\u624B\u56DE\u8986","Agent working":"\u52A9\u624B\u8655\u7406\u4E2D",Thinking:"\u601D\u8003\u4E2D","Thinking...":"\u6B63\u5728\u601D\u8003\u2026",Working:"\u8655\u7406\u4E2D","Working...":"\u6B63\u5728\u8655\u7406\u2026",Running:"\u57F7\u884C\u4E2D","Running...":"\u6B63\u5728\u57F7\u884C\u2026","In progress":"\u9032\u884C\u4E2D","Not started":"\u5C1A\u672A\u958B\u59CB",Pending:"\u7B49\u5F85\u4E2D",Queued:"\u6392\u968A\u4E2D",Completed:"\u5DF2\u5B8C\u6210",Done:"\u5B8C\u6210",Failed:"\u5931\u6557",Error:"\u932F\u8AA4",Warning:"\u8B66\u544A",Cancelled:"\u5DF2\u53D6\u6D88",Canceled:"\u5DF2\u53D6\u6D88",Paused:"\u5DF2\u66AB\u505C",Waiting:"\u7B49\u5F85\u4E2D",Idle:"\u9592\u7F6E",Ready:"\u5C31\u7DD2",Connected:"\u5DF2\u9023\u7DDA",Disconnected:"\u5DF2\u4E2D\u65B7\u9023\u7DDA","Loading...":"\u8F09\u5165\u4E2D\u2026","Saving...":"\u5132\u5B58\u4E2D\u2026","Ask anything":"\u8F38\u5165\u4EFB\u4F55\u554F\u984C","Ask anything...":"\u8F38\u5165\u4EFB\u4F55\u554F\u984C\u2026","Ask a follow-up...":"\u7E7C\u7E8C\u8FFD\u554F\u2026","Type a message...":"\u8F38\u5165\u8A0A\u606F\u2026","Message Antigravity...":"\u50B3\u9001\u8A0A\u606F\u7D66 Antigravity\u2026","Add context":"\u52A0\u5165\u4E0A\u4E0B\u6587","Attach file":"\u9644\u52A0\u6A94\u6848","Upload image":"\u4E0A\u50B3\u5716\u7247","Record voice memo":"\u9304\u88FD\u8A9E\u97F3\u5099\u5FD8","Start Voice mode":"\u555F\u52D5\u8A9E\u97F3\u6A21\u5F0F",Send:"\u50B3\u9001",Stop:"\u505C\u6B62","Stop execution":"\u505C\u6B62\u57F7\u884C",Cancel:"\u53D6\u6D88","Cancel (\u2303C)":"\u53D6\u6D88 (\u2303C)",Confirm:"\u78BA\u8A8D",Continue:"\u7E7C\u7E8C",Proceed:"\u7E7C\u7E8C\u57F7\u884C",Submit:"\u9001\u51FA",Save:"\u5132\u5B58",Apply:"\u5957\u7528",Reset:"\u91CD\u8A2D",Restore:"\u9084\u539F",Clear:"\u6E05\u9664",Close:"\u95DC\u9589",Open:"\u958B\u555F",Edit:"\u7DE8\u8F2F",Delete:"\u522A\u9664",Remove:"\u79FB\u9664",Add:"\u65B0\u589E",Create:"\u5EFA\u7ACB",Update:"\u66F4\u65B0",Refresh:"\u91CD\u65B0\u6574\u7406",Reload:"\u91CD\u65B0\u8F09\u5165",Retry:"\u91CD\u8A66",Copy:"\u8907\u88FD",Copied:"\u5DF2\u8907\u88FD",Paste:"\u8CBC\u4E0A",Download:"\u4E0B\u8F09",Export:"\u532F\u51FA",Import:"\u532F\u5165",Share:"\u5206\u4EAB",Enable:"\u555F\u7528",Disable:"\u505C\u7528",Enabled:"\u5DF2\u555F\u7528",Disabled:"\u5DF2\u505C\u7528",Install:"\u5B89\u88DD",Uninstall:"\u89E3\u9664\u5B89\u88DD",Accept:"\u63A5\u53D7","Accept all":"\u5168\u90E8\u63A5\u53D7","Accept All":"\u5168\u90E8\u63A5\u53D7",Reject:"\u62D2\u7D55","Reject all":"\u5168\u90E8\u62D2\u7D55","Reject All":"\u5168\u90E8\u62D2\u7D55",Allow:"\u5141\u8A31","Always allow":"\u4E00\u5F8B\u5141\u8A31",Deny:"\u62D2\u7D55",Approve:"\u6838\u51C6",Dismiss:"\u7565\u904E",Skip:"\u7565\u904E",Undo:"\u5FA9\u539F","Undo to this point":"\u5FA9\u539F\u81F3\u6B64\u6B65\u9A5F",Redo:"\u91CD\u505A",Expand:"\u5C55\u958B",Collapse:"\u647A\u758A","Show more":"\u986F\u793A\u66F4\u591A","Show less":"\u986F\u793A\u8F03\u5C11","See all":"\u6AA2\u8996\u5168\u90E8","More actions":"\u66F4\u591A\u52D5\u4F5C","More options":"\u66F4\u591A\u9078\u9805","Good response":"\u512A\u8CEA\u56DE\u8986","Bad response":"\u4E0D\u4F73\u56DE\u8986","Fold code block":"\u647A\u758A\u7A0B\u5F0F\u78BC\u5340\u584A","Unfold code block":"\u5C55\u958B\u7A0B\u5F0F\u78BC\u5340\u584A","Add inline comment":"\u65B0\u589E\u884C\u5167\u8A3B\u89E3",Ran:"\u5DF2\u57F7\u884C",Read:"\u5DF2\u8B80\u53D6",Edited:"\u5DF2\u7DE8\u8F2F",Created:"\u5DF2\u5EFA\u7ACB",Deleted:"\u5DF2\u522A\u9664",Searched:"\u5DF2\u641C\u5C0B",Model:"\u6A21\u578B",Models:"\u6A21\u578B","Select model":"\u9078\u64C7\u6A21\u578B",Reasoning:"\u63A8\u7406",Effort:"\u601D\u8003\u5F37\u5EA6",Low:"\u4F4E",Medium:"\u4E2D",High:"\u9AD8","Extra High":"\u6975\u9AD8",Theme:"\u4F48\u666F\u4E3B\u984C",Appearance:"\u5916\u89C0",Light:"\u6DFA\u8272",Dark:"\u6DF1\u8272",System:"\u8DDF\u96A8\u7CFB\u7D71",General:"\u4E00\u822C",Permissions:"\u6B0A\u9650",Security:"\u5B89\u5168\u6027",Privacy:"\u96B1\u79C1\u6B0A",Notifications:"\u901A\u77E5",Shortcuts:"\u5FEB\u6377\u9375","Keyboard Shortcuts":"\u9375\u76E4\u5FEB\u6377\u9375",Language:"\u8A9E\u8A00",Advanced:"\u9032\u968E",Experimental:"\u5BE6\u9A57\u6027\u529F\u80FD","CLI Project":"CLI \u5C08\u6848",Local:"\u672C\u6A5F",Remote:"\u9060\u7AEF",Default:"\u9810\u8A2D",Custom:"\u81EA\u8A02",None:"\u7121",On:"\u958B",Off:"\u95DC",Yes:"\u662F",No:"\u5426",OK:"\u78BA\u5B9A",Analyzed:"\u5DF2\u5206\u6790",Executed:"\u5DF2\u57F7\u884C",Sidebar:"\u5074\u908A\u6B04",Breadcrumb:"\u9EB5\u5305\u5C51\u5C0E\u89BD","Response actions":"\u56DE\u8986\u64CD\u4F5C","File Viewer":"\u6A94\u6848\u6AA2\u8996\u5668","File Viewer header":"\u6A94\u6848\u6AA2\u8996\u5668\u9802\u6B04","File path breadcrumbs":"\u6A94\u6848\u8DEF\u5F91\u5C0E\u89BD"},patterns:[{pattern:"^See all \\((\\d+)\\)$",replace:"\u6AA2\u8996\u5168\u90E8 ($1)"},{pattern:"^(\\d+) files? changed$",replace:"\u5DF2\u8B8A\u66F4 $1 \u500B\u6A94\u6848"},{pattern:"^Worked for (.+)$",replace:"\u5DF2\u8017\u6642 $1"},{pattern:"^Thought for (.+)$",replace:"\u5DF2\u601D\u8003 $1"},{pattern:"^Turn (\\d+) of (\\d+)$",replace:"\u7B2C $1 / $2 \u8F2A"},{pattern:"^Plan, (\\d+) of (\\d+) steps done$",replace:"\u8A08\u756B\u9032\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65"},{pattern:"^(\\d+)/(\\d+) steps\\. Show plan$",replace:"$1/$2 \u6B65 \xB7 \u6AA2\u8996\u8A08\u756B"},{pattern:"^(\\d+)/(\\d+) steps$",replace:"\u9032\u5EA6 $1/$2 \u6B65"},{pattern:"^(\\d+) lines? added, (\\d+) lines? removed$",replace:"\u65B0\u589E $1 \u884C\uFF0C\u79FB\u9664 $2 \u884C"},{pattern:"^Load older messages, showing (\\d+) of (\\d+)$",replace:"\u8F09\u5165\u8F03\u820A\u8A0A\u606F\uFF08\u76EE\u524D\u986F\u793A $1 / $2\uFF09"},{pattern:"^Fold lines (\\d+)-(\\d+)$",replace:"\u647A\u758A\u7B2C $1-$2 \u884C"},{pattern:"^Unfold lines (\\d+)-(\\d+)$",replace:"\u5C55\u958B\u7B2C $1-$2 \u884C"},{pattern:"^Close (.+)$",replace:"\u95DC\u9589 $1"},{pattern:"^Project: (.+)$",replace:"\u5C08\u6848\uFF1A$1"},{pattern:"^Conversation: (.+)$",replace:"\u5C0D\u8A71\uFF1A$1"},{pattern:"^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$",replace:"\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1\uFF08\u5957\u7528\u65BC /btw \u8207\u4E0B\u4E00\u8F2A\u8A0A\u606F\uFF09"},{pattern:"^Select model, current: (.+)$",replace:"\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1"},{pattern:"^(\\d+)s ago$",replace:"$1 \u79D2\u524D"},{pattern:"^(\\d+)m ago$",replace:"$1 \u5206\u9418\u524D"},{pattern:"^(\\d+)h ago$",replace:"$1 \u5C0F\u6642\u524D"},{pattern:"^(\\d+)d ago$",replace:"$1 \u5929\u524D"},{pattern:"^Just now$",flags:"i",replace:"\u525B\u525B"},{pattern:"^(\\d+) results?$",replace:"$1 \u7B46\u7D50\u679C"},{pattern:"^(\\d+) items?$",replace:"$1 \u500B\u9805\u76EE"},{pattern:"^(\\d+) errors?$",replace:"$1 \u500B\u932F\u8AA4"},{pattern:"^(\\d+) warnings?$",replace:"$1 \u500B\u8B66\u544A"},...xa],pluginUi:{"brand.subtitle":"\u5168\u57DF\u6D1E\u5BDF\u8207\u5149\u5B78\u7A1C\u93E1\u5DE5\u4F5C\u53F0 \xB7 \u66F4\u65B0\u65BC {time}","topbar.theme":"\u4E3B\u984C: {theme}","topbar.refresh":"\u91CD\u65B0\u6574\u7406","topbar.refreshing":"\u66F4\u65B0\u4E2D...","tab.overview":"\u5168\u57DF\u7E3D\u89BD","tab.quota":"\u6A21\u578B\u8207\u984D\u5EA6","tab.analytics":"\u5168\u57DF\u7E3D\u89BD","tab.search":"\u5C0D\u8A71\u4E2D\u5FC3","tab.hooks":"\u57F7\u884C\u8A3A\u65B7","tab.settings":"\u504F\u597D\u8A2D\u5B9A","settings.appearance.title":"\u8996\u89BA\u4E3B\u984C\u8207\u52D5\u6548\u8A2D\u5B9A","settings.appearance.theme":"\u4ECB\u9762\u914D\u8272\u4E3B\u984C","settings.appearance.theme.desc":"10 \u5957\u7CBE\u9078\u7D93\u5178\u6DF1\u6DFA\u914D\u8272\u4E3B\u984C\uFF08\u542B 5 \u5957\u8B77\u773C\u6DFA\u8272\uFF09\uFF0C\u5373\u6642\u9810\u89BD\u4E26\u540C\u6B65\u81F3\u684C\u9762\u4E3B\u4ECB\u9762","settings.theme.obsidian":"\u661F\u8755\u66DC\u77F3","settings.theme.pine":"\u677E\u7159\u58A8\u97FB","settings.theme.aurora":"\u6975\u5149\u5E7B\u5883","settings.theme.nord":"\u5317\u6B50\u6975\u591C","settings.theme.crystal":"\u51B0\u5DDD\u7409\u7483","settings.theme.paper":"\u6696\u7D19\u66F8\u5377","settings.theme.latte":"\u62FF\u9435\u67D4\u9727","settings.theme.dawn":"\u73AB\u7470\u6668\u66E6","settings.theme.sage":"\u9752\u5D50\u7AF9\u97FB","settings.theme.host":"\u8DDF\u96A8\u7CFB\u7D71","settings.i18n.title":"\u4ECB\u9762\u8A9E\u8A00\u8207\u5168\u91CF\u7FFB\u8B6F","settings.i18n.enabled":"\u555F\u7528\u5168\u57DF\u6F22\u5316\u8207\u591A\u8A9E\u8A00\u5207\u63DB","settings.i18n.enabled.desc":"\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5373\u6642\u7FFB\u8B6F\uFF0C\u6DB5\u84CB\u5074\u6B04\u3001\u7CFB\u7D71\u8A2D\u5B9A\u8207\u4E0B\u62C9\u9078\u9805\uFF1B\u95DC\u9589\u5F8C\u7ACB\u5373\u9084\u539F\u539F\u7248\u4ECB\u9762","settings.i18n.hostUi":"\u7FFB\u8B6F Antigravity \u4E3B\u4ECB\u9762\u8207\u7CFB\u7D71\u8A2D\u5B9A","settings.i18n.hostUi.desc":"\u5168\u9762\u7FFB\u8B6F\u9078\u55AE\u3001\u7CFB\u7D71\u8A2D\u5B9A\u3001\u4E0B\u62C9\u9078\u9805\u3001\u9810\u7559\u6587\u5B57\u8207\u6C23\u6CE1\uFF0C\u56B4\u683C\u8DF3\u904E\u7A0B\u5F0F\u78BC\u8207\u5C0D\u8A71\u6B63\u6587","settings.i18n.pluginUi":"\u540C\u6B65\u5207\u63DB\u5916\u639B\u5DE5\u4F5C\u53F0\u8A9E\u8A00","settings.i18n.pluginUi.desc":"\u8B93 Agy Prism Suite \u770B\u677F\u5206\u9801\u8207\u8A2D\u5B9A\u9762\u677F\u540C\u6B65\u5207\u63DB\u70BA\u6240\u9078\u8A9E\u8A00","settings.i18n.lang":"\u76EE\u524D\u4ECB\u9762\u8A9E\u8A00","settings.i18n.lang.desc":"\u652F\u63F4\u7C21\u9AD4\u4E2D\u6587\u3001\u7E41\u9AD4\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u4E26\u81EA\u52D5\u5075\u6E2C\u672C\u6A5F\u64F4\u5145\u8A9E\u8A00\u5305","settings.i18n.future":"\u9810\u7559\u5176\u4ED6\u8A9E\u8A00\u64F4\u5145\u5165\u53E3\u8207\u81EA\u8A02\u8A9E\u8A00\u5305","settings.i18n.exportBtn":"\u532F\u51FA\u81EA\u8A02\u8A9E\u8A00\u5305\u7BC4\u672C","settings.layer1.title":"\u6838\u5FC3\u76E3\u63A7\u8207\u8CC7\u6599\u6A21\u7D44","settings.autoTitle.title":"\u5C0D\u8A71\u81EA\u52D5\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7D1A / \u81EA\u8A02\u898F\u5247\uFF09","settings.fastSuite.title":"agy-fast \u7A0B\u5F0F\u78BC\u52A0\u901F\u5F15\u64CE\u8207\u7248\u672C\u540C\u6B65","settings.layer2.title":"\u684C\u9762\u9AD4\u9A57\u589E\u5F37\u8207\u5BF5\u7269\u4F34\u4FB6"}};var To=[Di,Gi,Ni];var ka=new Map(To.map(o=>[o.code,o])),wa=new WeakMap;function Ma(o){!o||typeof o.code!="string"||!o.code.trim()||ka.set(o.code.trim(),{...o,code:o.code.trim()})}function $a(o){let e=(o||"").trim(),i=ka.get(e);if(i)return i;let a=e.toLowerCase();return a.startsWith("zh-tw")||a.startsWith("zh-hk")||a.startsWith("zh-mo")||a.includes("hant")?Gi:a.startsWith("zh")?Di:Ni}function Co(o){let e=wa.get(o);if(e)return e;let i=[];for(let a of o.patterns||[])try{i.push({rx:new RegExp(a.pattern,a.flags||""),replace:a.replace})}catch{}return wa.set(o,i),i}var Pt=360;function Eo(o){return o.replace(/[\u00A0\s]+/g," ").replace(/[\u2018\u2019]/g,"'").replace(/[\u201C\u201D]/g,'"')}function Xt(o,e){if(!e||!o)return o;let i=e.exact,a=i&&Object.keys(i).length>0,t=Co(e);if(!a&&t.length===0)return o;let n=o.length-o.trimStart().length,s=o.trimEnd().length,r=o.slice(n,s);if(!r||r.length>Pt)return o;let l=o.slice(0,n),c=o.slice(s);if(a&&Object.prototype.hasOwnProperty.call(i,r)){let h=i[r];return h&&h!==r?`${l}${h}${c}`:o}let d=Eo(r);if(a&&d!==r&&Object.prototype.hasOwnProperty.call(i,d)){let h=i[d];return h&&h!==d?`${l}${h}${c}`:o}for(let{rx:h,replace:p}of t)if(h.test(d)){let u=d.replace(h,p);if(u&&u!==d)return`${l}${u}${c}`}return o}function fe(o){return new Promise(e=>window.setTimeout(e,o))}function gt(o){return(o.textContent||"").replace(/\u200b/g,"").trim()}function Kt(o){return!!o?.closest('[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"]')}function Zt(o){let e=o.getBoundingClientRect();return e.width>0&&e.height>0}function Lt(o){let e=o?.closest('[data-testid="agent-input-box"]')||o?.closest(".surface-composer-card, .surface-composer")||null,i=Array.from(document.querySelectorAll('[data-testid="agent-input-box"], .surface-composer-card')).filter(l=>!Kt(l)),a=i.find(l=>Zt(l))||i[0]||null,t=(e&&!Kt(e)?e:null)||a,n=t?.closest('[data-testid="agent-input-box"]')||t||null,s=['[data-lexical-editor="true"][contenteditable="true"]','[data-lexical-editor="true"]','[contenteditable="true"][role="combobox"]','[contenteditable="true"][role="textbox"]','[contenteditable="true"]'].join(", "),r=n?.querySelector(s)||Array.from(document.querySelectorAll(s)).find(l=>!Kt(l)&&Zt(l))||Array.from(document.querySelectorAll(s)).find(l=>!Kt(l))||null;return{composer:n,editor:r}}function Pe(o){if(o.querySelector('[data-uri="slashCommand:compact"]'))return!0;let i=o.__lexicalEditor?.getEditorState?.()?.toJSON?.();if(!i||typeof i!="object")return!1;let a=[i],t=0;for(;a.length>0&&t<200;){t++;let n=a.pop();if(!n||typeof n!="object")continue;let s=n;if(s.type==="contextScopeItemMention"){let r=s.data,l=String(r?.mentionText||"").trim().toLowerCase(),c=String(r?.data||"");if(l==="compact"||c.includes("slashCommand")&&c.toLowerCase().includes('"compact"'))return!0}if(Array.isArray(s.children))for(let r of s.children)a.push(r);s.root&&typeof s.root=="object"&&a.push(s.root)}return!1}function Po(o,e){let a=o.__lexicalEditor?._commands;if(!a||typeof a.keys!="function")return null;for(let t of a.keys())if(t&&typeof t=="object"&&t.type===e||String(t)===e)return t;return null}function Qt(o,e,i){let a=o.__lexicalEditor;if(!a||typeof a.dispatchCommand!="function")return!1;let t=Po(o,e);if(!t)return!1;try{return a.dispatchCommand(t,i),!0}catch{return!1}}async function Sa(o){if(Qt(o,"CLEAR_EDITOR_COMMAND",void 0)&&(await fe(80),!Pe(o)&&gt(o)===""))return!0;let e=o.__lexicalEditor;if(e?.update&&e.getEditorState)try{if(e.update(()=>{let i=e.getEditorState?.()?._nodeMap?.get("root");i&&typeof i.clear=="function"&&i.clear()}),await fe(80),!Pe(o)&&gt(o)==="")return!0}catch{}try{o.focus(),await fe(25),document.execCommand?.("selectAll",!1),document.execCommand?.("delete",!1),await fe(70)}catch{}return!Pe(o)&&gt(o)===""}function La(o){try{let e=window.getSelection?.();if(e){let i=document.createRange();i.selectNodeContents(o),i.collapse(!1),e.removeAllRanges(),e.addRange(i)}}catch{}}async function Jt(o,e,i="append"){let a=gt(o),t=e.trim();if(i==="replace_if_empty"&&a.length>0&&a!==t)return{ok:!1,skippedForDraft:!0};if(i==="replace_if_empty"&&a===t)return{ok:!0};o.focus(),await fe(35),La(o);let n=a.length,s=()=>{let r=gt(o);return r.includes(t)&&(i==="replace_if_empty"||r.length>=n+t.length)};try{if(document.execCommand("insertText",!1,e),await fe(70),s())return{ok:!0}}catch{}try{if(typeof ClipboardEvent=="function"&&typeof DataTransfer=="function"){let r=new DataTransfer;if(r.setData("text/plain",e),o.dispatchEvent(new ClipboardEvent("paste",{clipboardData:r,bubbles:!0,cancelable:!0})),await fe(70),s())return{ok:!0}}}catch{}try{if(o.dispatchEvent(new InputEvent("beforeinput",{bubbles:!0,cancelable:!0,data:e,inputType:"insertText"})),await fe(70),s())return{ok:!0}}catch{}return{ok:s()}}function Lo(o){if(o.getAttribute("aria-disabled")==="true"||o.matches?.('[data-testid="menu-category-row"]')||!Zt(o))return 0;let e=(o.textContent||"").replace(/\u200b/g,"").trim();if(!e.toLowerCase().includes("compact"))return 0;if(o.querySelector('svg[data-symbol-name="collapse_all"]'))return 100;let t=(o.querySelector('[data-testid="menu-option-label"]')?.textContent||"").trim().toLowerCase();if(t==="compact"||t==="/compact")return 95;for(let n of Array.from(o.querySelectorAll("span, div, p"))){if(n.children.length>0)continue;let s=(n.textContent||"").trim().toLowerCase();if(s==="compact"||s==="/compact")return 90}return/^\/?compact(?:[\s·\-:(\u4e00-\u9fa5]|compact\b|$)/i.test(e)?80:0}function Je(){let o=Array.from(document.querySelectorAll('[data-mention-menu] [role="option"], [id^="typeahead-item-"][role="option"], [role="option"], [role="menuitem"]')),e=null,i=0;for(let a of o){let t=Lo(a);t>i&&(i=t,e=a)}return e}function Ta(o){let e=o,i=Object.keys(e).find(t=>t.startsWith("__reactProps$"));if(!i)return!1;let a=e[i];return!a||typeof a!="object"?!1:typeof a.onClick=="function"||typeof a.onMouseDown=="function"}function Ca(o){let i=Array.from(o.querySelectorAll("*")).find(n=>Ta(n));if(i)return i;if(Ta(o))return o;let a=o.querySelector(".cursor-pointer, button, [tabindex]");if(a)return a;let t=o.firstElementChild;return t instanceof HTMLElement?t:o}function Ui(o,e,i){let a={key:e,code:e,keyCode:i,which:i,bubbles:!0,cancelable:!0},t=new KeyboardEvent("keydown",a);return o.dispatchEvent(t),o.dispatchEvent(new KeyboardEvent("keypress",a)),o.dispatchEvent(new KeyboardEvent("keyup",a)),t}function Ea(o){let e={bubbles:!0,cancelable:!0,button:0,buttons:1};typeof PointerEvent=="function"&&o.dispatchEvent(new PointerEvent("pointerdown",e)),o.dispatchEvent(new MouseEvent("mousedown",e)),typeof PointerEvent=="function"&&o.dispatchEvent(new PointerEvent("pointerup",{...e,buttons:0})),o.dispatchEvent(new MouseEvent("mouseup",{...e,buttons:0})),o.click()}async function Ao(o,e){let i=Ca(e);if(Ea(i),await fe(110),Pe(o))return{pillCreated:!0,method:"inner_click"};if(i!==e&&e.isConnected&&(Ea(e),await fe(100),Pe(o)))return{pillCreated:!0,method:"option_click"};let a=Je();if(!a)return{pillCreated:Pe(o)};if(a.getAttribute("aria-selected")!=="true"){let t=Ca(a);typeof PointerEvent=="function"&&(t.dispatchEvent(new PointerEvent("pointerover",{bubbles:!0})),t.dispatchEvent(new PointerEvent("pointerenter",{bubbles:!1}))),t.dispatchEvent(new MouseEvent("mouseover",{bubbles:!0})),t.dispatchEvent(new MouseEvent("mousemove",{bubbles:!0})),t.dispatchEvent(new MouseEvent("mouseenter",{bubbles:!1})),await fe(70)}if(a.isConnected&&a.getAttribute("aria-selected")==="true"){o.focus();let t=Ui(o,"Enter",13);if(await fe(110),Pe(o))return{pillCreated:!0,method:"dom_enter"};if(Je()?.getAttribute("aria-selected")==="true"&&(Qt(o,"KEY_ENTER_COMMAND",t),await fe(110),Pe(o)))return{pillCreated:!0,method:"lexical_enter"};if(Je()?.getAttribute("aria-selected")==="true"){let n=Ui(o,"Tab",9);if(await fe(100),Pe(o))return{pillCreated:!0,method:"dom_tab"};if(Je()?.getAttribute("aria-selected")==="true"&&(Qt(o,"KEY_TAB_COMMAND",n),await fe(100),Pe(o)))return{pillCreated:!0,method:"lexical_tab"}}}return{pillCreated:Pe(o)}}function Pa(o){let e=['button[data-testid="send-button"]','button[data-testid="input-send-button"]','[data-testid="agent-input-box"] button[type="submit"]','button[aria-label*="Send"]','button[aria-label*="\u53D1\u9001"]','button[aria-label*="\u50B3\u9001"]'].join(", ");return Array.from((o||document).querySelectorAll(e)).find(a=>a.disabled||a.getAttribute("aria-disabled")==="true"?!1:Zt(a))||null}var qi=!1;async function ei(o,e){if(qi)return{ok:!1,message:"\u6B63\u5728\u6267\u884C\u4E0A\u4E0B\u6587\u538B\u7F29\uFF0C\u8BF7\u7A0D\u5019\u2026"};qi=!0;try{return await Ho(o,e)}finally{qi=!1}}async function Ho(o,e){let{composer:i,editor:a}=Lt(o);if(!a)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u672A\u5B9A\u4F4D\u5230\u4E3B\u5BF9\u8BDD\u8F93\u5165\u6846\uFF0C\u5DF2\u590D\u5236 /compact \u5230\u526A\u8D34\u677F"};let t=Pe(a),n=!1,s;if(t)n=!0,s="existing_pill";else{let l=gt(a);if(l.length>0&&l!=="/compact")return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u672A\u8986\u76D6\uFF0C\u5DF2\u590D\u5236 /compact"};if(l!=="/compact"){if(!(await Jt(a,"/compact","replace_if_empty")).ok)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u7F16\u8F91\u5668\u672A\u63A5\u53D7\u81EA\u52A8\u5199\u5165\uFF0C\u5DF2\u590D\u5236 /compact\uFF0C\u8BF7\u7C98\u8D34\u53D1\u9001"}}else if(a.focus(),await fe(35),La(a),await fe(120),!Je()&&(await Sa(a),!(await Jt(a,"/compact","replace_if_empty")).ok))return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u65E0\u6CD5\u6FC0\u6D3B\u659C\u6760\u83DC\u5355\uFF0C\u5DF2\u590D\u5236 /compact\uFF0C\u8BF7\u624B\u52A8\u952E\u5165 / \u9009\u62E9"};let c=Je();for(let d=0;d<10&&!c;d++)await fe(70),c=Je();if(c){n=!0;let d=await Ao(a,c);t=d.pillCreated,s=d.method}}if(e?.dryRun){let l=!1;if(t)for(let d=0;d<6;d++){if(Pa(i)){l=!0;break}await fe(60)}let c=await Sa(a);return a.blur(),{ok:t&&c,message:t&&c?`dryRun \u6210\u529F\u751F\u6210\u539F\u751F /compact \u6307\u4EE4\uFF08${s||"unknown"}\uFF09\u4E14\u5DF2\u6E05\u7A7A\u590D\u539F`:t?"dryRun \u751F\u6210\u6210\u529F\u4F46\u7F16\u8F91\u5668\u672A\u6E05\u7A7A\u590D\u539F":`dryRun \u672A\u80FD\u751F\u6210\u539F\u751F /compact \u5B9E\u4F53\u8282\u70B9\uFF08typeaheadFound=${n}\uFF09`,typeaheadFound:n,pillCreated:t,sendBtnReady:l,restoredEmpty:c,activationMethod:s}}if(!t||!Pe(a)){let l=n?"\u5DF2\u5C55\u5F00\u659C\u6760\u83DC\u5355\u4F46\u672A\u80FD\u81EA\u52A8\u9009\u4E2D\u539F\u751F compact\uFF0C\u8BF7\u76F4\u63A5\u5728\u83DC\u5355\u4E2D\u70B9\u9009 compact \u6267\u884C\u538B\u7F29":"\u5DF2\u586B\u5165 /compact \u4F46\u672A\u68C0\u6D4B\u5230\u539F\u751F\u659C\u6760\u83DC\u5355\uFF0C\u8BF7\u952E\u5165 / \u5E76\u70B9\u9009 compact \u6267\u884C\u538B\u7F29";return e?.onStatus?.(l),{ok:!1,message:l,typeaheadFound:n,pillCreated:!1,sendBtnReady:!1}}for(let l=0;l<5&&Je();l++)await fe(50);for(let l=0;l<14;l++){if(!Pe(a)&&gt(a)===""){let d="\u5DF2\u89E6\u53D1\u539F\u751F /compact \u4E0A\u4E0B\u6587\u538B\u7F29";return e?.onStatus?.(d),{ok:!0,message:d,typeaheadFound:n,pillCreated:!0,sendBtnReady:!0,activationMethod:s}}let c=Pa(i);if(c&&Pe(a)){if(c.click(),await fe(180),Pe(a)&&!Je()){a.focus();let d=Ui(a,"Enter",13);await fe(140),Pe(a)&&!Je()&&(Qt(a,"KEY_ENTER_COMMAND",d),await fe(140))}if(!Pe(a)){let d="\u5DF2\u89E6\u53D1\u539F\u751F /compact \u4E0A\u4E0B\u6587\u538B\u7F29";return e?.onStatus?.(d),{ok:!0,message:d,typeaheadFound:n,pillCreated:!0,sendBtnReady:!0,activationMethod:s}}break}await fe(80)}let r="\u5DF2\u63D2\u5165\u539F\u751F /compact \u6307\u4EE4\uFF0C\u8BF7\u5F85\u5F53\u524D\u4F1A\u8BDD\u5C31\u7EEA\u540E\u70B9\u51FB\u53D1\u9001";return e?.onStatus?.(r),{ok:!1,message:r,typeaheadFound:n,pillCreated:!0,sendBtnReady:!1,activationMethod:s}}var Ro="agy-prism-l2-ctx-menu",Bo="agy-prism-l2-rename-dialog";function At(o){return String(o).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Io(){return/win/i.test(navigator.platform||navigator.userAgent||"")}function Fo(){return/mac/i.test(navigator.platform||navigator.userAgent||"")}function Aa(){return Fo()?"\u5728 Finder \u4E2D\u663E\u793A":Io()?"\u5728\u8D44\u6E90\u7BA1\u7406\u5668\u4E2D\u663E\u793A":"\u6253\u5F00\u6240\u5728\u6587\u4EF6\u5939"}function vt(o){return navigator.clipboard?.writeText?(navigator.clipboard.writeText(o).catch(()=>{Ha(o)}),!0):Ha(o)}function Ha(o){try{let e=document.createElement("textarea");e.value=o,e.style.cssText="position:fixed;left:-9999px;top:-9999px;opacity:0;",document.body.appendChild(e),e.focus(),e.select();let i=document.execCommand("copy");return e.remove(),i}catch{return!1}}function Ra(o){let e=o?"rgba(22, 25, 34, 0.97)":"rgba(255, 255, 255, 0.985)",i=o?"rgba(255, 255, 255, 0.11)":"rgba(15, 23, 42, 0.11)",a=o?"#eceff6":"#0f172a",t=o?"#8a95ab":"#64748b";return`
    *, *::before, *::after { box-sizing: border-box; }
    .menu, .submenu {
      position: fixed;
      pointer-events: auto;
      width: 206px;
      padding: 4px;
      border-radius: 10px;
      background: ${e};
      border: 1px solid ${i};
      box-shadow: 0 10px 28px rgba(0, 0, 0, ${o?"0.48":"0.16"});
      color: ${a};
      font: 450 12.5px/18px -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      animation: prismMenuIn 95ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .submenu {
      min-width: 192px;
      max-width: 244px;
      width: auto;
      max-height: 340px;
      overflow-y: auto;
    }
    @keyframes prismMenuIn {
      from { opacity: 0; transform: scale(0.97); }
      to { opacity: 1; transform: scale(1); }
    }
    button.item {
      width: 100%;
      min-height: 30px;
      border: none;
      background: transparent;
      color: ${a};
      padding: 6px 10px;
      border-radius: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font: inherit;
      text-align: left;
      white-space: nowrap;
      transition: background 90ms ease;
    }
    button.item .lbl {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    button.item:hover,
    button.item.is-sub-open {
      background: ${o?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)"};
    }
    button.item.is-danger {
      color: ${o?"#fda4af":"#dc2626"};
    }
    button.item.is-danger:hover {
      background: ${o?"rgba(244, 63, 94, 0.14)":"rgba(220, 38, 38, 0.08)"};
    }
    .hint {
      font-size: 11px;
      color: ${t};
      flex-shrink: 0;
    }
    .chev {
      font-size: 13px;
      line-height: 1;
      color: ${t};
      flex-shrink: 0;
    }
    hr {
      border: none;
      border-top: 1px solid ${i};
      margin: 4px 6px;
    }
    .rename-box {
      position: fixed;
      pointer-events: auto;
      width: 316px;
      padding: 12px;
      border-radius: 12px;
      background: ${e};
      border: 1px solid ${i};
      box-shadow: 0 18px 46px rgba(0, 0, 0, ${o?"0.62":"0.20"});
      color: ${a};
      font: 500 12.5px/1.4 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    .rename-title {
      font-weight: 600;
      margin-bottom: 8px;
      font-size: 12.5px;
    }
    .rename-input {
      width: 100%;
      padding: 7px 10px;
      border-radius: 7px;
      border: 1px solid ${i};
      background: ${o?"rgba(255,255,255,0.06)":"#f8fafc"};
      color: ${a};
      font: inherit;
      outline: none;
      margin-bottom: 9px;
    }
    .rename-input:focus { border-color: #0ea5e9; }
    .rename-actions { display: flex; justify-content: flex-end; gap: 7px; }
    .rename-btn {
      border: 1px solid ${i};
      background: transparent;
      color: ${a};
      padding: 5px 11px;
      border-radius: 7px;
      cursor: pointer;
      font: inherit;
      font-size: 12px;
    }
    .rename-btn.primary {
      background: #0f766e;
      border-color: #0f766e;
      color: #ffffff;
      font-weight: 600;
    }
  `}function ti(o){let e=o.trim();if(!e)return null;let i,a,t=e,n=t.lastIndexOf("#");if(n>0){let c=t.slice(n+1).match(/^L?(\d+)(?:(?:C|:)(\d+))?(?:-L?\d+)?$/i);c&&(i=Number.parseInt(c[1],10),c[2]&&(a=Number.parseInt(c[2],10)),t=t.slice(0,n))}let s=t;if(s.startsWith("file://")){s=s.replace(/^file:\/\//i,"");try{s=decodeURIComponent(s)}catch{}/^\/[A-Za-z]:\//.test(s)&&(s=s.slice(1).replace(/\//g,"\\"))}if(!s||s.length<2)return null;let r=s.split(/[\\/]/).filter(Boolean).pop()||s;return{rawUri:e,filePath:s,fileName:r,line:i,col:a}}function _o(o){let e=Object.keys(o).find(a=>a.startsWith("__reactFiber$"));if(!e)return null;let i=o[e];for(let a=0;a<6&&i;a++){let t=i.memoizedProps,s=t?.entry?.uri??t?.uri??t?.filePath??t?.path;if(typeof s=="string"&&(s.startsWith("file://")||s.startsWith("/")||/^[A-Za-z]:\\/.test(s)))return s;i=i.return??null}return null}function Oo(o){let e=o.closest("[data-uri]");if(e){let n=e.getAttribute("data-uri")||"";if(n.startsWith("file://")||n.startsWith("/")||/^[A-Za-z]:[\\/]/.test(n))return ti(n)}let i=o.closest('a[href^="file://"]');if(i){let n=i.getAttribute("href")||"",s=ti(n);if(s)return s}let a=o.closest('[role="treeitem"]');if(a){let n=_o(a);if(n)return ti(n)}let t=o.closest("code");if(t&&!t.closest("pre")){let n=(t.textContent||"").trim();if(/^(\/[A-Za-z0-9._\-\/]+|[A-Za-z]:\\[^\s]+)$/.test(n)&&n.length>=4&&n.length<=280)return ti(n)}return null}function zo(o){let e=o;for(;e&&e!==document.body;){let i=window.getComputedStyle(e);if((i.overflowY==="auto"||i.overflowY==="scroll")&&e.scrollHeight>e.clientHeight+40)return e;e=e.parentElement}return document.scrollingElement}function No(o){let e=o.querySelector('a[href*="/c/"]')||o.closest('a[href*="/c/"]'),a=(e?.getAttribute("href")||"").match(/\/c\/([a-zA-Z0-9_-]+)/);if(!a)return null;let t=a[1],s=((o.querySelector('[data-testid="conversation-title"], span.truncate, p.truncate')||e||o).textContent||"").replace(/\s+/g," ").trim(),r=o.querySelector('button[data-testid="conversation-kebab"]');return{conversationId:t,title:s||t.slice(0,8),kebabBtn:r}}function Do(o){return!!(o.closest('textarea, input, select, [contenteditable="true"], [data-lexical-editor="true"], [data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]')||o.closest("#agy-prism-l2-ctx-menu, #agy-prism-l2-rename-dialog, #agy-prism-l2-popover-host, #agy-prism-l2-mlab-host, #agy-prism-l2-mascot-host, #agy-prism-l2-mascot-chat, [data-agy-prism-inline-monitor], [data-agy-prism-model-menu-effort]"))}var ii=class{constructor(e){this.cb=e;let i=(a,t,n,s)=>{a.addEventListener(t,n,s),this.disposers.push(()=>a.removeEventListener(t,n,s))};i(document,"contextmenu",a=>this.handleContextMenu(a),!0),i(document,"pointerdown",a=>{let t=a.target;this.openMenuHost&&t!==this.openMenuHost&&!this.openMenuHost.contains(t)&&this.closeMenu(),this.openRenameHost&&t!==this.openRenameHost&&!this.openRenameHost.contains(t)&&this.closeRename()},!0),i(document,"keydown",a=>{a.key==="Escape"&&this.closeAll()}),i(window,"blur",()=>this.closeAll()),i(window,"resize",()=>this.closeAll()),i(window,"wheel",()=>this.closeMenu(),{passive:!0,capture:!0})}openMenuHost=null;openRenameHost=null;submenuCloseTimer=null;disposers=[];toast(e){this.cb.onShowToast?.(e)}closeMenu(){this.submenuCloseTimer!==null&&(window.clearTimeout(this.submenuCloseTimer),this.submenuCloseTimer=null),this.openMenuHost?.remove(),this.openMenuHost=null}closeRename(){this.openRenameHost?.remove(),this.openRenameHost=null}closeAll(){this.closeMenu(),this.closeRename()}openInlineRenameDialog(e,i,a,t){this.closeAll();let n=document.createElement("div");n.id=Bo,n.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483610;";let s=n.attachShadow({mode:"open"}),r=Math.max(12,Math.min(a,window.innerWidth-332)),l=Math.max(12,Math.min(t,window.innerHeight-140));s.innerHTML=`
      <style>${Ra(this.cb.isDark())}</style>
      <div class="rename-box" style="left:${r}px;top:${l}px;">
        <div class="rename-title">\u91CD\u547D\u540D\u5BF9\u8BDD</div>
        <input class="rename-input" type="text" value="${At(i)}" placeholder="\u8F93\u5165\u65B0\u7684\u5BF9\u8BDD\u6807\u9898..." />
        <div class="rename-actions">
          <button type="button" class="rename-btn cancel">\u53D6\u6D88</button>
          <button type="button" class="rename-btn primary save">\u4FDD\u5B58</button>
        </div>
      </div>
    `,document.body.appendChild(n),this.openRenameHost=n;let c=s.querySelector(".rename-input"),d=()=>{let h=c?.value.trim()||"";h&&h!==i&&(this.cb.onSessionAction({conversationId:e,title:h}),this.toast(`\u5DF2\u63D0\u4EA4\u91CD\u547D\u540D\uFF1A${h}`)),this.closeRename()};s.querySelector(".cancel")?.addEventListener("click",()=>this.closeRename()),s.querySelector(".save")?.addEventListener("click",d),c?.addEventListener("keydown",h=>{h.key==="Enter"?(h.preventDefault(),d()):h.key==="Escape"&&(h.preventDefault(),this.closeRename())}),window.setTimeout(()=>{c?.focus(),c?.select()},20)}renderMenu(e,i,a){this.closeMenu();let t=document.createElement("div");t.id=Ro,t.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483605;";let n=t.attachShadow({mode:"open"}),s=e.map((v,x)=>{if(v.divider)return"<hr />";let b=!!(v.submenu&&v.submenu.length>0),k=b?'<span class="chev">\u203A</span>':v.hint?`<span class="hint">${At(v.hint)}</span>`:"";return`<button type="button" class="item ${v.danger?"is-danger":""}" data-idx="${x}" ${b?'data-has-sub="1"':""}><span class="lbl">${At(v.label||"")}</span>${k}</button>`}).join("");n.innerHTML=`
      <style>${Ra(this.cb.isDark())}</style>
      <div class="menu" style="left:${i}px;top:${a}px;visibility:hidden;">
        ${s}
      </div>
    `,document.body.appendChild(t),this.openMenuHost=t;let r=n.querySelector(".menu");if(!r)return;let l=r.getBoundingClientRect(),c=Math.max(8,Math.min(i,window.innerWidth-l.width-8)),d=Math.max(8,Math.min(a,window.innerHeight-l.height-8));r.style.left=`${c}px`,r.style.top=`${d}px`,r.style.visibility="visible";let h=null,p=null,u=()=>{h?.remove(),h=null,p?.classList.remove("is-sub-open"),p=null},f=()=>{this.submenuCloseTimer!==null&&window.clearTimeout(this.submenuCloseTimer),this.submenuCloseTimer=window.setTimeout(()=>{this.submenuCloseTimer=null,u()},160)},y=()=>{this.submenuCloseTimer!==null&&(window.clearTimeout(this.submenuCloseTimer),this.submenuCloseTimer=null)},m=(v,x)=>{if(y(),p===v&&h)return;u();let b=document.createElement("div");b.className="submenu",b.style.visibility="hidden",b.innerHTML=x.map((B,F)=>B.divider?"<hr />":`<button type="button" class="item" data-sidx="${F}"><span class="lbl">${At(B.label||"")}</span>${B.hint?`<span class="hint">${At(B.hint)}</span>`:""}</button>`).join(""),n.appendChild(b);let k=v.getBoundingClientRect(),S=b.getBoundingClientRect(),L=k.right+4;L+S.width>window.innerWidth-8&&(L=Math.max(8,k.left-S.width-4));let N=Math.max(8,Math.min(k.top-4,window.innerHeight-S.height-8));b.style.left=`${L}px`,b.style.top=`${N}px`,b.style.visibility="visible",b.addEventListener("pointerenter",y),b.addEventListener("pointerleave",f),b.addEventListener("click",B=>{let F=B.target?.closest("button[data-sidx]");if(!F)return;let Y=Number(F.dataset.sidx),E=x[Y];this.closeMenu(),E?.run?.()}),v.classList.add("is-sub-open"),h=b,p=v};r.addEventListener("pointerover",v=>{let x=v.target?.closest("button[data-idx]");if(!x)return;let b=Number(x.dataset.idx),k=e[b];k?.submenu&&k.submenu.length>0?m(x,k.submenu):f()}),r.addEventListener("click",v=>{let x=v.target?.closest("button[data-idx]");if(!x)return;let b=Number(x.dataset.idx),k=e[b];if(k?.submenu&&k.submenu.length>0){m(x,k.submenu);return}this.closeMenu(),k?.run?.()})}handleContextMenu(e){if(e.shiftKey)return;let i=e.target;if(!i||Do(i))return;let a=i.closest('[data-testid="conversation-row-sidebar"]');if(a){let s=No(a);if(!s)return;e.preventDefault(),e.stopPropagation(),this.renderMenu(this.buildSidebarMenu(s,e.clientX,e.clientY),e.clientX,e.clientY);return}let t=Oo(i);if(t){e.preventDefault(),e.stopPropagation(),this.renderMenu(this.buildFileMenu(t),e.clientX,e.clientY);return}if(i.closest('aside, nav, header, .surface-composer-card, [data-testid="agent-input-box"], [data-testid="sidebar"]'))return;let n=this.buildContentMenu(i);!n||n.length===0||(e.preventDefault(),e.stopPropagation(),this.renderMenu(n,e.clientX,e.clientY))}buildSidebarMenu(e,i,a){return[{label:"\u91CD\u547D\u540D\u2026",run:()=>this.openInlineRenameDialog(e.conversationId,e.title,i,a)},{label:"AI \u667A\u80FD\u8D77\u540D",run:()=>{this.cb.onAutoTitleAction({conversationId:e.conversationId,action:"apply"}),this.toast("\u6B63\u5728\u4F7F\u7528 AI \u751F\u6210\u6807\u9898\u2026")}},{label:"\u5207\u6362\u81EA\u52A8\u6807\u9898\u9501",run:()=>{this.cb.onAutoTitleAction({conversationId:e.conversationId,action:"toggle_lock"}),this.toast("\u5DF2\u5207\u6362\u81EA\u52A8\u6807\u9898\u9501")}},{divider:!0},{label:"\u590D\u5236\u6807\u9898",run:()=>{vt(e.title),this.toast("\u5DF2\u590D\u5236\u5BF9\u8BDD\u6807\u9898")}},{label:"\u590D\u5236\u4F1A\u8BDD ID",run:()=>{vt(e.conversationId),this.toast(`\u5DF2\u590D\u5236 ID\uFF1A${e.conversationId}`)}},{divider:!0},{label:"\u5F52\u6863\u5BF9\u8BDD",danger:!0,run:()=>{this.cb.onSessionAction({conversationId:e.conversationId,archived:!0}),this.toast("\u5DF2\u5F52\u6863\u5BF9\u8BDD")}},...e.kebabBtn?[{label:"\u66F4\u591A\u539F\u751F\u9009\u9879\u2026",run:()=>e.kebabBtn?.click()}]:[]]}buildFileMenu(e){let i=(this.cb.installedApps||[]).filter(n=>n.kind==="editor"),a=(this.cb.installedApps||[]).filter(n=>n.kind==="terminal"),t=[];for(let n of i)t.push({label:n.label,hint:e.line?`L${e.line}`:void 0,run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"open_with",appId:n.id,line:e.line,col:e.col})});i.length>0&&t.push({divider:!0}),t.push({label:"\u9ED8\u8BA4\u5E94\u7528",run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"default"})}),t.push({label:Aa(),run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"reveal"})});for(let n of a)t.push({label:`\u5728 ${n.label} \u4E2D\u6253\u5F00`,run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"open_with",appId:n.id})});return[{label:"\u5F15\u7528\u5230\u8F93\u5165\u6846",run:()=>{this.cb.onFillComposer(`@${e.filePath}${e.line?`#L${e.line}`:""} `,"append")}},{label:"\u7528\u9ED8\u8BA4\u5E94\u7528\u6253\u5F00",run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"default"})},{label:"\u6253\u5F00\u65B9\u5F0F",submenu:t},{label:Aa(),run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"reveal"})},{divider:!0},{label:"\u590D\u5236\u6587\u4EF6",run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"copy_file"})},{label:"\u590D\u5236\u8DEF\u5F84",run:()=>{vt(e.filePath),this.toast("\u5DF2\u590D\u5236\u5B8C\u6574\u8DEF\u5F84")}},{label:"\u590D\u5236\u6587\u4EF6\u540D",hint:e.fileName.length>14?`${e.fileName.slice(0,12)}\u2026`:e.fileName,run:()=>{vt(e.fileName),this.toast(`\u5DF2\u590D\u5236 ${e.fileName}`)}}]}buildContentMenu(e){let i=(window.getSelection()?.toString()||"").trim(),a=e.closest("pre");if(a&&i.length===0){let r=(a.innerText||a.textContent||"").trim(),c=(a.querySelector("code")?.className||"").match(/language-([a-zA-Z0-9_-]+)/)?.[1]||"",d=a.parentElement?.classList.contains("agy-prism-code-folded");return[{label:"\u590D\u5236\u4EE3\u7801",run:()=>{vt(r),this.toast("\u5DF2\u590D\u5236\u4EE3\u7801\u5757")}},{label:"\u5F15\u7528\u4EE3\u7801\u5230\u8F93\u5165\u6846",run:()=>this.cb.onFillComposer(`
\`\`\`${c}
${r.slice(0,1200)}
\`\`\`
`,"append")},{label:"\u7528 /btw \u8FFD\u95EE\u6B64\u4EE3\u7801",run:()=>this.cb.onFillComposer(`/btw \u8BF7\u89E3\u91CA\u8FD9\u6BB5${c?` ${c}`:""} \u4EE3\u7801\u7684\u5173\u952E\u903B\u8F91\uFF1A
\`\`\`${c}
${r.slice(0,600)}
\`\`\``,"append")},{label:"\u5BA1\u67E5\u5E76\u4F18\u5316\u4EE3\u7801",run:()=>this.cb.onFillComposer(`\u8BF7\u5BA1\u67E5\u8FD9\u6BB5\u4EE3\u7801\u662F\u5426\u5B58\u5728\u9690\u60A3\u5E76\u7ED9\u51FA\u7CBE\u7B80\u4F18\u5316\u5EFA\u8BAE\uFF1A
\`\`\`${c}
${r.slice(0,800)}
\`\`\``,"append")},{divider:!0},{label:d?"\u5C55\u5F00\u4EE3\u7801\u5757":"\u6298\u53E0\u4EE3\u7801\u5757",run:()=>a.parentElement?.classList.toggle("agy-prism-code-folded")}]}if(i.length>0)return[{label:"\u590D\u5236",run:()=>{vt(i),this.toast("\u5DF2\u590D\u5236\u9009\u4E2D\u6587\u672C")}},{label:"\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE",run:()=>{let r=document.querySelector('[data-testid="selection-btw-button"]');r?r.click():this.cb.onFillComposer(`/btw \u5173\u4E8E\u300C${i.slice(0,180)}\u300D\uFF1A`,"append")}},{label:"\u5F15\u7528\u5230\u8F93\u5165\u6846",run:()=>this.cb.onFillComposer(`> ${i.slice(0,320).replace(/\n/g,`
> `)}

`,"append")},{label:"\u89E3\u91CA\u9009\u4E2D\u5185\u5BB9",run:()=>this.cb.onFillComposer(`\u8BF7\u7528\u7B80\u660E\u4E2D\u6587\u89E3\u91CA\u4E0B\u9762\u8FD9\u6BB5\u5185\u5BB9\uFF1A
> ${i.slice(0,320)}
`,"append")},{divider:!0},{label:"\u586B\u5165 /plan",run:()=>this.cb.onFillComposer("/plan ","replace_if_empty")},{label:"\u586B\u5165 /learn",run:()=>this.cb.onFillComposer("/learn ","replace_if_empty")},{label:"\u586B\u5165 /grill-me",run:()=>this.cb.onFillComposer("/grill-me ","replace_if_empty")}];let t=e.closest('[data-testid*="message"], [data-testid*="turn"], article, .prose, main');if(!t)return null;let n=zo(t),s=(t.innerText||"").trim();return[{label:"\u53D1\u8D77 /btw \u4FA7\u8FB9\u8FFD\u95EE",run:()=>this.cb.onFillComposer("/btw ","replace_if_empty")},{label:"\u538B\u7F29\u5F53\u524D\u4E0A\u4E0B\u6587",hint:"/compact",run:()=>this.cb.onTriggerCompact()},...s.length>0&&s.length<3e4?[{label:"\u590D\u5236\u5F53\u524D\u6D88\u606F",run:()=>{vt(s),this.toast("\u5DF2\u590D\u5236\u6D88\u606F\u5185\u5BB9")}}]:[],{divider:!0},{label:"\u6EDA\u52A8\u5230\u9876\u90E8",run:()=>n?.scrollTo({top:0,behavior:"smooth"})},{label:"\u6EDA\u52A8\u5230\u6700\u65B0\u6D88\u606F",run:()=>{n&&n.scrollTo({top:n.scrollHeight,behavior:"smooth"})}}]}destroy(){for(this.closeAll();this.disposers.length>0;)try{this.disposers.pop()?.()}catch{}}};var ht="data-agy-prism-model-menu-effort",_e=["low","medium","high","xhigh"],ai={low:{zh:"\u4F4E",en:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF"},medium:{zh:"\u4E2D",en:"Medium",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003"},high:{zh:"\u9AD8",en:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406"},xhigh:{zh:"\u6781\u9AD8",en:"Extra High",desc:"\u6781\u9650\u661F\u4E91\u63A8\u5BFC"}},Go=[{left:"6%",top:"32%",size:1.5,delay:"-0.2s",dur:"2.4s",dx:12,dy:-1.4},{left:"12%",top:"66%",size:2.2,delay:"-1.1s",dur:"2.9s",dx:15,dy:1.4,bright:!0},{left:"18%",top:"42%",size:1.3,delay:"-0.6s",dur:"2.1s",dx:11,dy:-1.1},{left:"24%",top:"60%",size:1.8,delay:"-1.6s",dur:"2.6s",dx:16,dy:1.3},{left:"30%",top:"34%",size:2.3,delay:"-0.4s",dur:"3.1s",dx:14,dy:-1.5,bright:!0},{left:"37%",top:"66%",size:1.5,delay:"-1.3s",dur:"2.2s",dx:13,dy:1.2},{left:"43%",top:"46%",size:1.9,delay:"-0.9s",dur:"2.7s",dx:15,dy:-1.3},{left:"49%",top:"56%",size:1.5,delay:"-1.8s",dur:"2.3s",dx:16,dy:1.4},{left:"56%",top:"36%",size:2.3,delay:"-0.5s",dur:"3.0s",dx:15,dy:-1.4,bright:!0},{left:"62%",top:"64%",size:1.6,delay:"-1.4s",dur:"2.5s",dx:13,dy:1.2},{left:"68%",top:"42%",size:2,delay:"-0.3s",dur:"2.8s",dx:14,dy:-1.3},{left:"74%",top:"58%",size:1.4,delay:"-1.2s",dur:"2.2s",dx:12,dy:1.1},{left:"80%",top:"38%",size:2.4,delay:"-0.8s",dur:"3.1s",dx:13,dy:-1.4,bright:!0},{left:"86%",top:"62%",size:1.6,delay:"-1.5s",dur:"2.5s",dx:11,dy:1.2},{left:"91%",top:"46%",size:1.5,delay:"-0.7s",dur:"2.3s",dx:10,dy:-1},{left:"95%",top:"54%",size:2,delay:"-1.9s",dur:"2.7s",dx:9,dy:1,bright:!0}];function Wi(o){let e=String(o||"").trim();return e?/\bxhigh\b|extra\s*high|\bmax\b|极高|超高/i.test(e)?"xhigh":/(?<!extra\s)\bhigh\b|(?<![极超])高(?:\s*$|\s*[)）])/i.test(e)?"high":/\bmedium\b|\bmed\b|(?:\s|[（(])中(?:\s*$|\s*[)）])/i.test(e)?"medium":/\blow\b|minimal|(?:\s|[（(])低(?:\s*$|\s*[)）])/i.test(e)?"low":null:null}function Ba(o){return String(o||"").replace(/\((?:extra\s*high|xhigh|high|medium|med|low|minimal|max|极高|超高|高|中|低)\)/gi,"").replace(/\b(?:extra\s*high|xhigh|high|medium|med|low|minimal|max)\b/gi,"").replace(/(?:极高|超高)\s*$/g,"").replace(/\s+(?:高|中|低)\s*$/g,"").replace(/\s+/g," ").trim()}function Ia(o,e){let i=o.filter(u=>!!u.label&&!u.disabled);if(i.length===0)return null;let a=String(e||"").trim(),t=i.find(u=>String(u.label||"").trim().toLowerCase()===a.toLowerCase())||i[0],n=a||String(t.label||""),s=Ba(n)||n,r=s.toLowerCase(),l=i.filter(u=>Ba(String(u.label||"")).toLowerCase()===r),c=l.length>0?l:[t],d={};for(let u of c){let f=Wi(String(u.label||""));f&&!d[f]&&(d[f]=u)}let h=_e.filter(u=>!!d[u]),p=Wi(n)||Wi(String(t.label||""))||h[Math.min(1,Math.max(0,h.length-1))]||"medium";return{familyLabel:s,currentHeat:p,supportedHeats:h,variantByHeat:d}}function Fa(o,e){if(o.length===0||o.includes(e))return e;let i=_e.indexOf(e),a=o[0],t=99;for(let n of o){let s=Math.abs(_e.indexOf(n)-i);s<t&&(t=s,a=n)}return a}function qo(o){let e=o?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)",i=o?"#e6eaf2":"#1e293b",a=o?"#94a3b8":"#64748b",t=o?"#64748b":"#94a3b8",n=o?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.06)";return`
    *, *::before, *::after { box-sizing: border-box; }
    :host {
      display: block;
      width: 100%;
    }
    @keyframes cmAuroraDrift {
      0% { transform: translate3d(-44%, 0, 0) scale(1); }
      50% { transform: translate3d(0%, 0, 0) scale(1.08); }
      100% { transform: translate3d(-44%, 0, 0) scale(1); }
    }
    @keyframes cmStreamFlow {
      0% { transform: translate3d(-50%, 0, 0); }
      100% { transform: translate3d(0%, 0, 0); }
    }
    @keyframes cmSheenSweep {
      0% { transform: translate3d(-140%, 0, 0) skewX(-24deg); opacity: 0; }
      18% { opacity: 0.96; }
      78% { opacity: 0.85; }
      100% { transform: translate3d(320%, 0, 0) skewX(-24deg); opacity: 0; }
    }
    @keyframes cmStarDrift {
      0% {
        transform: translate3d(calc(var(--sx, 12px) * -0.55), calc(var(--sy, -1.2px) * -0.5), 0) scale(0.55);
        opacity: 0.14;
      }
      35% {
        transform: translate3d(calc(var(--sx, 12px) * 0.15), var(--sy, -1.2px), 0) scale(1.28);
        opacity: 1;
      }
      72% {
        transform: translate3d(calc(var(--sx, 12px) * 0.72), calc(var(--sy, -1.2px) * -0.4), 0) scale(0.95);
        opacity: 0.82;
      }
      100% {
        transform: translate3d(var(--sx, 12px), calc(var(--sy, -1.2px) * 0.6), 0) scale(0.50);
        opacity: 0.12;
      }
    }
    @keyframes cmAuraPulse {
      0%, 100% { opacity: 0.28; transform: scale(0.98, 0.88); }
      50% { opacity: 0.80; transform: scale(1.03, 1.18); }
    }
    @keyframes cmThumbPulse {
      0%, 100% { transform: translate(-50%, -50%) scale(1); }
      50% { transform: translate(-50%, -50%) scale(1.08); }
    }
    @keyframes cmBoltPulse {
      0%, 100% { opacity: 0.72; transform: scale(0.95); }
      50% { opacity: 1; transform: scale(1.18); }
    }

    /* \u5355\u884C\u548C\u8C10\u52A0\u5BBD\u5D4C\u5165\u5F0F\u601D\u8003\u7B49\u7EA7\u6761\uFF1A\u9AD8\u5EA6 ~40px\uFF0C\u8F68\u9053 14px + \u70ED\u533A 28px \u4FBF\u4E8E\u7CBE\u51C6\u70B9\u51FB */
    .cm-wrap {
      --star-speed: 1.85;
      display: flex;
      align-items: center;
      gap: 9px;
      min-height: 40px;
      padding: 7px 12px;
      border-top: 1px solid ${e};
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      color: ${i};
      user-select: none;
    }
    .cm-wrap[data-heat="low"] { --star-speed: 2.6; }
    .cm-wrap[data-heat="medium"] { --star-speed: 1.85; }
    .cm-wrap[data-heat="high"] { --star-speed: 1.3; }
    .cm-wrap[data-heat="xhigh"] { --star-speed: 0.92; }

    .cm-left {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }
    .cm-bolt {
      display: inline-grid;
      place-items: center;
      width: 14px;
      height: 14px;
      color: ${a};
      transition: color 180ms ease;
    }
    .cm-wrap[data-heat="low"] .cm-bolt { color: ${o?"#38bdf8":"#0284c7"}; }
    .cm-wrap[data-heat="medium"] .cm-bolt { color: ${o?"#60a5fa":"#2563eb"}; }
    .cm-wrap[data-heat="high"] .cm-bolt { color: ${o?"#60a5fa":"#1a6ce7"}; }
    .cm-wrap[data-heat="xhigh"] .cm-bolt { color: ${o?"#c084fc":"#7c3aed"}; }

    .cm-label {
      font-size: 11.5px;
      font-weight: 550;
      color: ${a};
      white-space: nowrap;
    }

    .cm-slider {
      --track-h: 14px;
      --thumb-size: 18px;
      --slider-ratio: 0.3333;
      --effort-accent: #2563eb;
      position: relative;
      flex: 1 1 auto;
      min-width: 112px;
      height: 28px;
      display: flex;
      align-items: center;
    }
    .cm-slider.is-kb-focus .cm-track {
      box-shadow: 0 0 0 2px var(--effort-accent, #2563eb);
    }
    .cm-slider[data-heat="low"] { --effort-accent: #0ea5e9; }
    .cm-slider[data-heat="medium"] { --effort-accent: #2563eb; }
    .cm-slider[data-heat="high"] { --effort-accent: #1a6ce7; }
    .cm-slider[data-heat="xhigh"] { --effort-accent: #8b5cf6; }

    .cm-aura {
      position: absolute;
      left: 1px;
      right: 1px;
      top: 2px;
      bottom: 2px;
      border-radius: 999px;
      pointer-events: none;
      filter: blur(5px);
      opacity: 0.24;
      background: linear-gradient(90deg, rgba(56, 189, 248, 0.48), rgba(37, 99, 235, 0.42));
      transition: background 220ms ease, opacity 220ms ease;
    }
    .cm-slider[data-heat="high"] .cm-aura {
      background: linear-gradient(90deg, rgba(29, 78, 216, 0.62), rgba(59, 130, 246, 0.56));
      opacity: 0.44;
    }
    .cm-slider[data-heat="xhigh"] .cm-aura {
      background: linear-gradient(90deg, rgba(37, 99, 235, 0.72), rgba(124, 58, 237, 0.82), rgba(236, 72, 153, 0.66));
      opacity: 0.64;
    }

    .cm-track {
      position: relative;
      width: 100%;
      height: var(--track-h);
      border-radius: 999px;
      background: ${o?"rgba(255, 255, 255, 0.11)":"rgba(15, 23, 42, 0.09)"};
      box-shadow: inset 0 1px 1.5px rgba(15, 23, 42, ${o?"0.42":"0.09"});
      pointer-events: none;
    }
    .cm-fill {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: calc(var(--thumb-size) + (100% - var(--thumb-size)) * var(--slider-ratio));
      border-radius: 999px;
      overflow: hidden;
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 54%, #38bdf8 100%);
      transition: width 200ms cubic-bezier(0.22, 1, 0.36, 1), background 200ms ease;
    }
    .cm-slider[data-heat="low"] .cm-fill {
      background: linear-gradient(90deg, #0284c7 0%, #0ea5e9 55%, #38bdf8 100%);
    }
    .cm-slider[data-heat="medium"] .cm-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 52%, #3b82f6 100%);
    }
    .cm-slider[data-heat="high"] .cm-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 42%, #3b82f6 76%, #60a5fa 100%);
    }
    .cm-slider[data-heat="xhigh"] .cm-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #4338ca 24%, #7c3aed 54%, #a855f7 80%, #c084fc 100%);
    }

    .cm-aurora {
      position: absolute;
      inset: 0;
      width: 210%;
      background: linear-gradient(90deg, rgba(125, 211, 252, 0.12) 0%, rgba(125, 211, 252, 0.46) 28%, rgba(56, 189, 248, 0.16) 52%, rgba(196, 181, 253, 0.46) 76%, rgba(125, 211, 252, 0.12) 100%);
      opacity: 0.54;
      will-change: transform;
    }
    .cm-slider[data-heat="high"] .cm-aurora {
      background: linear-gradient(90deg, rgba(96, 165, 250, 0.14) 0%, rgba(147, 197, 253, 0.58) 32%, rgba(59, 130, 246, 0.18) 58%, rgba(125, 211, 252, 0.56) 84%, rgba(96, 165, 250, 0.14) 100%);
      opacity: 0.76;
    }
    .cm-slider[data-heat="xhigh"] .cm-aurora {
      background: linear-gradient(90deg, rgba(59, 130, 246, 0.22) 0%, rgba(192, 132, 252, 0.68) 26%, rgba(244, 114, 182, 0.54) 52%, rgba(96, 165, 250, 0.62) 76%, rgba(192, 132, 252, 0.22) 100%);
      opacity: 0.96;
    }

    .cm-stream {
      position: absolute;
      inset: 0;
      width: 200%;
      background: repeating-linear-gradient(
        -58deg,
        rgba(255, 255, 255, 0) 0 10px,
        rgba(255, 255, 255, 0.20) 10px 14px,
        rgba(255, 255, 255, 0) 14px 24px
      );
      opacity: 0.14;
      will-change: transform;
    }
    .cm-slider[data-heat="medium"] .cm-stream { opacity: 0.22; }
    .cm-slider[data-heat="high"] .cm-stream { opacity: 0.32; }
    .cm-slider[data-heat="xhigh"] .cm-stream {
      background: repeating-linear-gradient(
        -58deg,
        rgba(255, 255, 255, 0) 0 8px,
        rgba(255, 255, 255, 0.24) 8px 12px,
        rgba(244, 114, 182, 0.20) 12px 16px,
        rgba(255, 255, 255, 0) 16px 24px
      );
      opacity: 0.44;
    }

    .cm-flow {
      position: absolute;
      top: -1px;
      bottom: -1px;
      left: 0;
      width: 36%;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.56), transparent);
      opacity: 0;
      will-change: transform, opacity;
    }
    .cm-flow-b {
      width: 24%;
      background: linear-gradient(90deg, transparent, rgba(224, 242, 254, 0.62), transparent);
    }

    .cm-stars {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    .cm-star {
      position: absolute;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 0 4px rgba(255, 255, 255, 0.95), 0 0 7px rgba(196, 181, 253, 0.82);
      opacity: 0.28;
      will-change: transform, opacity;
    }
    .cm-star.is-bright {
      box-shadow: 0 0 6px #ffffff, 0 0 11px rgba(216, 180, 254, 0.98);
    }
    .cm-slider[data-heat="low"] .cm-star:nth-child(n+5) { display: none; }
    .cm-slider[data-heat="low"] .cm-star { opacity: 0.48; }
    .cm-slider[data-heat="medium"] .cm-star:nth-child(n+9) { display: none; }
    .cm-slider[data-heat="medium"] .cm-star { opacity: 0.66; }
    .cm-slider[data-heat="high"] .cm-star:nth-child(n+13) { display: none; }
    .cm-slider[data-heat="high"] .cm-star { opacity: 0.84; }
    .cm-slider[data-heat="xhigh"] .cm-star { opacity: 1; }

    .cm-dots {
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
    }
    .cm-dot {
      position: absolute;
      top: 50%;
      left: calc(var(--thumb-size) / 2 + (100% - var(--thumb-size)) * var(--stop-ratio));
      width: 5.5px;
      height: 5.5px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      background: ${o?"rgba(203, 213, 225, 0.62)":"rgba(100, 116, 139, 0.62)"};
      box-shadow: 0 0 0 1.5px ${o?"rgba(15, 23, 42, 0.42)":"rgba(255, 255, 255, 0.80)"};
      transition: background 160ms ease, opacity 160ms ease, transform 160ms ease, box-shadow 160ms ease;
    }
    .cm-slider:hover .cm-dot:not(.is-active) {
      transform: translate(-50%, -50%) scale(1.16);
    }
    .cm-dot.is-passed {
      background: rgba(255, 255, 255, 0.94);
      box-shadow: 0 0 0 1.5px rgba(15, 23, 42, 0.22), 0 0 6px rgba(255, 255, 255, 0.52);
    }
    .cm-slider[data-heat="xhigh"] .cm-dot.is-passed {
      background: rgba(255, 255, 255, 0.92);
      box-shadow: 0 0 0 1.5px rgba(49, 16, 94, 0.34), 0 0 6px rgba(255, 255, 255, 0.55);
    }
    .cm-dot.is-dim {
      background: transparent;
      border: 1.2px dashed ${o?"rgba(148, 163, 184, 0.52)":"rgba(100, 116, 139, 0.52)"};
      box-shadow: none;
    }
    .cm-dot.is-active { opacity: 0; }

    .cm-thumb {
      position: absolute;
      top: 50%;
      left: calc(var(--thumb-size) / 2 + (100% - var(--thumb-size)) * var(--slider-ratio));
      width: var(--thumb-size);
      height: var(--thumb-size);
      border-radius: 50%;
      background: #ffffff;
      z-index: 3;
      transform: translate(-50%, -50%) scale(1);
      box-shadow: 0 1.5px 4px rgba(15, 23, 42, ${o?"0.46":"0.22"}), 0 0 0 1px rgba(15, 23, 42, 0.08);
      transition: left 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 160ms ease, box-shadow 200ms ease;
    }
    .cm-slider[data-heat="low"] .cm-thumb {
      box-shadow: 0 1.5px 5px rgba(14, 165, 233, 0.40), 0 0 8px rgba(56, 189, 248, 0.36), 0 0 0 1px rgba(255, 255, 255, 0.94);
    }
    .cm-slider[data-heat="high"] .cm-thumb {
      box-shadow: 0 1.5px 6px rgba(37, 99, 235, 0.46), 0 0 10px rgba(59, 130, 246, 0.38), 0 0 0 1px rgba(255, 255, 255, 0.94);
    }
    .cm-slider[data-heat="xhigh"] .cm-thumb {
      box-shadow: 0 1.5px 8px rgba(139, 92, 246, 0.64), 0 0 14px rgba(192, 132, 252, 0.56), 0 0 0 1.2px rgba(255, 255, 255, 0.98);
    }
    .cm-slider:hover .cm-thumb {
      transform: translate(-50%, -50%) scale(1.08);
    }

    .cm-range {
      --attr-min: 0;
      --attr-max: 3;
      --control-value: 1;
      --slider-progress: calc((var(--control-value) - var(--attr-min)) / (var(--attr-max) - var(--attr-min)) * 100%);
      position: absolute;
      inset: 0;
      z-index: 4;
      appearance: none;
      -webkit-appearance: none;
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: 999px;
      background: transparent;
      cursor: pointer;
    }
    .cm-range:focus,
    .cm-range:focus-visible {
      outline: none;
    }
    .cm-range::-webkit-slider-runnable-track {
      height: var(--track-h);
      border: 0;
      border-radius: 999px;
      background: transparent;
    }
    .cm-range::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: var(--thumb-size);
      height: var(--thumb-size);
      margin-block-start: calc((var(--track-h) - var(--thumb-size)) / 2);
      border: 0;
      border-radius: 50%;
      background: transparent;
    }
    .cm-range::-moz-range-track {
      height: var(--track-h);
      border: 0;
      border-radius: 999px;
      background: transparent;
    }
    .cm-range::-moz-range-thumb {
      width: var(--thumb-size);
      height: var(--thumb-size);
      border: 0;
      border-radius: 50%;
      background: transparent;
    }

    .cm-right {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      flex-shrink: 0;
    }
    .cm-level {
      appearance: none;
      border: 0;
      background: transparent;
      padding: 0 3px;
      min-width: 28px;
      text-align: center;
      font-size: 11px;
      font-weight: 750;
      letter-spacing: -0.01em;
      color: ${o?"#60a5fa":"#2563eb"};
      cursor: pointer;
      white-space: nowrap;
      transition: color 180ms ease, opacity 140ms ease;
    }
    .cm-level:hover { opacity: 0.80; }
    .cm-wrap[data-heat="low"] .cm-level { color: ${o?"#7dd3fc":"#0284c7"}; }
    .cm-wrap[data-heat="medium"] .cm-level { color: ${o?"#60a5fa":"#2563eb"}; }
    .cm-wrap[data-heat="high"] .cm-level { color: ${o?"#60a5fa":"#1a6ce7"}; }
    .cm-wrap[data-heat="xhigh"] .cm-level {
      background: linear-gradient(90deg, ${o?"#818cf8, #c084fc, #f472b6":"#4338ca, #7c3aed, #a855f7"});
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .cm-level.is-fallback {
      background: none !important;
      color: ${o?"#fbbf24":"#b45309"} !important;
      font-size: 9.5px;
    }

    @media (prefers-reduced-motion: no-preference) {
      .cm-wrap[data-fx-paused="false"] .cm-aurora {
        animation: cmAuroraDrift 14s ease-in-out infinite;
      }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-aurora { animation-duration: 10s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-aurora { animation-duration: 6.8s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-aurora { animation-duration: 4.5s; }

      .cm-wrap[data-fx-paused="false"] .cm-stream {
        animation: cmStreamFlow 11s linear infinite;
      }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-stream { animation-duration: 7.5s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-stream { animation-duration: 5.0s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-stream { animation-duration: 3.2s; }

      .cm-wrap[data-fx-paused="false"] .cm-flow {
        animation: cmSheenSweep 10.5s cubic-bezier(0.25, 0.1, 0.25, 1) infinite;
      }
      .cm-wrap[data-fx-paused="false"] .cm-flow-b {
        animation: cmSheenSweep 10.5s cubic-bezier(0.25, 0.1, 0.25, 1) -5.25s infinite;
      }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-flow { animation-duration: 7.2s; }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-flow-b { animation-duration: 7.2s; animation-delay: -3.6s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-flow { animation-duration: 4.8s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-flow-b { animation-duration: 4.8s; animation-delay: -2.4s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-flow { animation-duration: 3.1s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-flow-b { animation-duration: 3.1s; animation-delay: -1.55s; }

      .cm-wrap[data-fx-paused="false"] .cm-star {
        animation: cmStarDrift calc(var(--st, 2.6s) * var(--star-speed, 1.85)) linear calc(var(--sd, 0s) * var(--star-speed, 1.85)) infinite;
      }

      .cm-wrap[data-fx-paused="false"] .cm-aura {
        animation: cmAuraPulse 8.5s ease-in-out infinite;
      }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-aura { animation-duration: 6.2s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-aura { animation-duration: 4.4s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-aura { animation-duration: 3.0s; }

      .cm-wrap[data-fx-paused="false"] .cm-thumb {
        animation: cmThumbPulse 7.5s ease-in-out infinite;
      }
      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-thumb { animation-duration: 5.5s; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-thumb { animation-duration: 4.0s; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-thumb { animation-duration: 2.8s; }

      .cm-wrap[data-fx-paused="false"][data-heat="medium"] .cm-bolt { animation: cmBoltPulse 6.0s ease-in-out infinite; }
      .cm-wrap[data-fx-paused="false"][data-heat="high"] .cm-bolt { animation: cmBoltPulse 4.2s ease-in-out infinite; }
      .cm-wrap[data-fx-paused="false"][data-heat="xhigh"] .cm-bolt { animation: cmBoltPulse 2.8s ease-in-out infinite; }
    }
  `}var oi=class{constructor(e){this.opts=e}observer=null;scanTimer=null;mountedHosts=new Set;hostCleanups=new Map;keepAliveTimers=[];keepAliveCleanup=null;start(){this.scheduleScan(40),!(typeof MutationObserver>"u"||!document.body)&&(this.observer=new MutationObserver(()=>{this.scheduleScan(16)}),this.observer.observe(document.body,{childList:!0,subtree:!0}))}clearKeepAliveGuard(){for(let e of this.keepAliveTimers)window.clearTimeout(e);this.keepAliveTimers=[],this.keepAliveCleanup?.(),this.keepAliveCleanup=null}destroy(){this.scanTimer!==null&&(window.clearTimeout(this.scanTimer),this.scanTimer=null),this.clearKeepAliveGuard(),this.observer?.disconnect(),this.observer=null;for(let e of this.hostCleanups.values())e();this.hostCleanups.clear();for(let e of this.mountedHosts)e.remove();this.mountedHosts.clear();for(let e of document.querySelectorAll(`[${ht}]`))e.remove()}scheduleScan(e){this.scanTimer===null&&(this.scanTimer=window.setTimeout(()=>{this.scanTimer=null,this.scanOpenModelMenus()},e))}isModelSelectorMenuCandidate(e){if(e.closest('[id^="agy-prism-l2-"], [data-agy-prism-inline-monitor], ['+ht+"]")||e.getAttribute("role")==="tooltip")return!1;let i=e.getBoundingClientRect();if(i.width<200||i.height<140)return!1;let a=(e.textContent||"").trim();if(!a||a.length<24)return!1;let t=["gemini","claude","gpt-","orchestrator","\u4EFB\u52A1\u7F16\u6392\u5668","\u7F16\u6392\u5668"],n=0,s=a.toLowerCase();for(let c of t)s.includes(c)&&n++;let r=/view\s+usage|查看用量|查看使用|用量统计/i.test(a),l=/(?:^|\s)(?:模型|models?)(?:\s|$)/i.test(a.slice(0,40));return n>=2||n>=1&&(r||l)}findUsageFooterDirectChild(e){let i=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),a=i.nextNode();for(;a;){let t=(a.nodeValue||"").trim();if(/^(?:View Usage|查看用量|查看使用情况|用量统计)$/i.test(t)){let n=a.parentElement;for(;n&&n.parentElement&&n.parentElement!==e;)n=n.parentElement;if(n&&n.parentElement===e)return n}a=i.nextNode()}return null}findBestMenuContainer(e){let a=Array.from(e.querySelectorAll('[role="menu"], [role="listbox"], [data-side] > [data-open], [data-side] > [tabindex], [data-side] > div')).filter(t=>this.isModelSelectorMenuCandidate(t));return a.length===0?null:(a.sort((t,n)=>{let s=this.findUsageFooterDirectChild(t)?1:0,r=this.findUsageFooterDirectChild(n)?1:0;return s!==r?r-s:t.contains(n)?1:n.contains(t)?-1:0}),a[0]||null)}scanOpenModelMenus(){for(let i of Array.from(this.mountedHosts))i.isConnected||(this.hostCleanups.get(i)?.(),this.hostCleanups.delete(i),this.mountedHosts.delete(i));let e=document.querySelectorAll("[data-base-ui-portal], [data-floating-ui-portal], [data-radix-popper-content-wrapper]");for(let i of e){if(i.querySelector(`[${ht}]`))continue;let a=this.findBestMenuContainer(i);a&&this.mountEffortSection(a)}}mountEffortSection(e){let i=this.opts.getHostModelContext();if(!i||i.modelOptions.length===0)return;let a=Ia(i.modelOptions,String(i.selectedModel?.label||""));if(!a)return;let t=document.createElement("div");t.setAttribute(ht,"1"),t.style.cssText="display:block;width:100%;flex-shrink:0;";let n=E=>{E.stopPropagation()},s=E=>{E.key!=="Escape"&&E.stopPropagation()};t.addEventListener("pointerdown",n),t.addEventListener("mousedown",n),t.addEventListener("pointerup",n),t.addEventListener("mouseup",n),t.addEventListener("click",n),t.addEventListener("input",n),t.addEventListener("change",n),t.addEventListener("keydown",s);let r=t.attachShadow({mode:"open"}),l=this.opts.isDark(),c=Math.max(0,_e.indexOf(a.currentHeat)),d=c/(_e.length-1);r.innerHTML=`
      <style>${qo(l)}</style>
      <div class="cm-wrap" data-heat="${a.currentHeat}" data-fx-paused="${this.opts.isAnimated()?"false":"true"}">
        <div class="cm-left" title="${a.familyLabel}">
          <span class="cm-bolt" aria-hidden="true">
            <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9.4 1.6L3.6 9h4.1l-1.1 5.4L12.4 7H8.3l1.1-5.4z"/>
            </svg>
          </span>
          <span class="cm-label">\u601D\u8003</span>
        </div>
        <div class="cm-slider" data-heat="${a.currentHeat}" style="--slider-ratio:${d.toFixed(4)};">
          <div class="cm-aura" aria-hidden="true"></div>
          <div class="cm-track" aria-hidden="true">
            <div class="cm-fill">
              <div class="cm-aurora"></div>
              <div class="cm-stream"></div>
              <div class="cm-flow"></div>
              <div class="cm-flow cm-flow-b"></div>
              <div class="cm-stars">
                ${Go.map(E=>`<span class="cm-star${E.bright?" is-bright":""}" style="left:${E.left};top:${E.top};width:${E.size}px;height:${E.size}px;--sd:${E.delay};--st:${E.dur};--sx:${E.dx}px;--sy:${E.dy}px;"></span>`).join("")}
              </div>
            </div>
            <div class="cm-dots">
              ${_e.map((E,I)=>`<span class="cm-dot" data-heat="${E}" style="--stop-ratio:${(I/(_e.length-1)).toFixed(4)};"></span>`).join("")}
            </div>
            <div class="cm-thumb"></div>
          </div>
          <input
            type="range"
            class="cm-range"
            min="0"
            max="${_e.length-1}"
            step="1"
            value="${c}"
            aria-label="\u601D\u8003\u7B49\u7EA7"
            aria-valuetext="${ai[a.currentHeat].zh}\uFF1A${ai[a.currentHeat].desc}"
          />
        </div>
        <div class="cm-right">
          <button type="button" class="cm-level" title="\u70B9\u51FB\u5207\u6362\u4E0B\u4E00\u601D\u8003\u7B49\u7EA7"></button>
        </div>
      </div>
    `;let h=r.querySelector(".cm-wrap"),p=r.querySelector(".cm-left"),u=r.querySelector(".cm-slider"),f=r.querySelector(".cm-range"),y=r.querySelector(".cm-level"),m=a,v=a.currentHeat,x=()=>{h.dataset.fxPaused=this.opts.isAnimated()?"false":"true"},b=(E,I="")=>{v=E;let T=Math.max(0,_e.indexOf(E)),C=_e.length-1,A=T/C,G=ai[E];h.dataset.heat=E,u.dataset.heat=E,u.style.setProperty("--slider-ratio",A.toFixed(4)),f.value=String(T),f.setAttribute("aria-valuetext",`${G.zh} (${G.en})\uFF1A${G.desc}`),f.style.setProperty("--attr-min","0"),f.style.setProperty("--attr-max",String(C)),f.style.setProperty("--control-value",String(T)),p.title=`\u5F53\u524D\u6A21\u578B\uFF1A${m.familyLabel}`,I?(y.textContent=I,y.classList.add("is-fallback"),y.title=`${m.familyLabel} \xB7 ${I}`):(y.textContent=G.zh,y.classList.remove("is-fallback"),y.title=`${m.familyLabel} \xB7 ${G.zh}\uFF08${G.desc}\uFF09\xB7 \u70B9\u51FB\u5207\u6362\u4E0B\u4E00\u6863`);let q=m.supportedHeats;for(let W of r.querySelectorAll(".cm-dot")){let _=W.dataset.heat,Q=_e.indexOf(_),ie=q.length===0||q.includes(_);W.classList.toggle("is-passed",Q<=T),W.classList.toggle("is-active",_===E),W.classList.toggle("is-dim",!ie)}x()},k=!1,S=0,L=E=>{performance.now()>S||(typeof E.composedPath=="function"?E.composedPath():[E.target]).includes(t)||(E.stopImmediatePropagation(),E.preventDefault())};window.addEventListener("click",L,!0),this.hostCleanups.set(t,()=>{window.removeEventListener("click",L,!0)});let N=(E,I)=>{this.clearKeepAliveGuard();let T=e.hasAttribute("data-open"),C=!1,A=0,G=0,q=oe=>{(typeof oe.composedPath=="function"?oe.composedPath():[oe.target]).includes(t)||(C=!0,this.clearKeepAliveGuard())},W=oe=>{oe.key==="Escape"&&(C=!0,this.clearKeepAliveGuard())};window.addEventListener("pointerdown",q,!0),window.addEventListener("keydown",W,!0);let _=()=>!!(!e.isConnected||e.hasAttribute("data-closed")||e.hasAttribute("data-ending-style")||e.hasAttribute("hidden")||T&&!e.hasAttribute("data-open")||I()),Q=()=>{if(!(C||E.length===0))for(let oe of E)try{oe()}catch{}},ie=oe=>{C||_()&&(E.length>0&&A<3&&(A++,Q(),!oe)||oe&&G<1&&_()&&(G++,this.opts.reopenModelMenu?.()))},be=new MutationObserver(()=>{ie(!1)});return be.observe(e,{attributes:!0,attributeFilter:["data-open","data-closed","data-ending-style","hidden"]}),this.keepAliveCleanup=()=>{be.disconnect(),window.removeEventListener("pointerdown",q,!0),window.removeEventListener("keydown",W,!0)},queueMicrotask(()=>ie(!1)),this.keepAliveTimers.push(window.setTimeout(()=>ie(!1),16),window.setTimeout(()=>ie(!0),90),window.setTimeout(()=>ie(!0),210),window.setTimeout(()=>ie(!0),330),window.setTimeout(()=>this.clearKeepAliveGuard(),420)),Q},B=E=>{let I=this.opts.getHostModelContext();if(I&&I.modelOptions.length>0){let ie=Ia(I.modelOptions,String(I.selectedModel?.label||""));ie&&(m=ie)}let T=m.supportedHeats,C=Fa(T,E),A=m.variantByHeat[C],G=T.length===1?"\u56FA\u5B9A":"";if(b(C,G),!A?.label)return;let q=this.opts.captureOpenMenuControllers?.(e)||[],W=this.opts.captureTriggerOpenState?.()||(()=>!1),_=N(q,W),Q=this.opts.applyModelSwitch({targetLabel:String(A.label),targetModelId:A.modelId?String(A.modelId):void 0,targetEffort:C,keepMenuOpen:!0});_(),Q.ok&&this.opts.onModelSwitched?.()};f.addEventListener("pointerdown",E=>{u.classList.remove("is-kb-focus"),k=!0;try{f.setPointerCapture(E.pointerId)}catch{}}),f.addEventListener("keydown",()=>{u.classList.add("is-kb-focus")}),f.addEventListener("blur",()=>{u.classList.remove("is-kb-focus")});let F=E=>{if(k){k=!1,S=performance.now()+180;try{f.hasPointerCapture(E.pointerId)&&f.releasePointerCapture(E.pointerId)}catch{}}};f.addEventListener("pointerup",F),f.addEventListener("pointercancel",F),f.addEventListener("input",()=>{let E=Number(f.value),I=_e[Math.max(0,Math.min(_e.length-1,Math.round(E)))]||"medium",T=m.supportedHeats,C=T.length>0&&!T.includes(I)?`\u2192${ai[Fa(T,I)].zh}`:"";b(I,C)}),f.addEventListener("change",()=>{B(v)}),y.addEventListener("mousedown",E=>{E.preventDefault()}),y.addEventListener("click",()=>{let E=m.supportedHeats.length>0?m.supportedHeats:_e,I=E.indexOf(v),T=E[(I+1)%E.length]||"medium";B(T)}),b(a.currentHeat,a.supportedHeats.length===1?"\u56FA\u5B9A":"");let Y=this.findUsageFooterDirectChild(e);if(Y&&Y.parentElement===e){let E=Y.previousElementSibling,I=E&&(E.getAttribute("role")==="separator"||E.tagName==="HR"||E.textContent?.trim()===""&&E.getBoundingClientRect().height<=4);e.insertBefore(t,I&&E?E:Y)}else e.appendChild(t);this.mountedHosts.add(t)}};var _a=["aria-label","title","placeholder","data-placeholder","aria-placeholder","data-tooltip","aria-valuetext"],Oa="data-agy-prism-model-trigger",za=["script","style","noscript","template","svg","canvas","pre","code","kbd","samp","var","textarea",'[contenteditable="true"]','[contenteditable=""]',"[data-lexical-editor]",".monaco-editor",".view-lines",".xterm",".cm-editor",".ProseMirror",".prose",".markdown",".markdown-body",'[role="code"]','[class*="shiki"]','[class*="hljs"]','[data-testid*="markdown"]','[data-testid*="message-content"]','[data-testid*="code-block"]','[data-testid*="code-view"]','[data-testid*="file-view"]','[data-testid*="diff-view"]',"[data-agy-prism-inline-monitor]","[data-agy-prism-model-menu-effort]","#agy-prism-l2-popover-host","#agy-prism-l2-mlab-host","#agy-prism-l2-hold-host","#agy-prism-l2-ctxmenu-host","#agy-prism-l2-ctx-menu","#agy-prism-l2-mascot-host","#agy-prism-l2-fx-canvas"].join(","),si=["script","style","noscript","template","svg","canvas","pre","code",".monaco-editor",".view-lines",".xterm",".cm-editor",'[role="code"]','[class*="shiki"]','[class*="hljs"]','[data-testid*="code-view"]','[data-testid*="file-view"]',"[data-agy-prism-inline-monitor]","[data-agy-prism-model-menu-effort]","#agy-prism-l2-popover-host","#agy-prism-l2-mlab-host","#agy-prism-l2-hold-host","#agy-prism-l2-ctxmenu-host","#agy-prism-l2-ctx-menu","#agy-prism-l2-mascot-host","#agy-prism-l2-fx-canvas"].join(",");function Uo(o){if(!o)return!1;let e=!!(o.exact&&Object.keys(o.exact).length>0),i=Array.isArray(o.patterns)&&o.patterns.length>0;return e||i}var pt=1,yt=3,Wo=11,Yo=1200,Vo=600,jo=120,Xo=10,Ko=16;function Ht(o){return o.isConnected!==!1}var ni=class{activePack=null;observer=null;flushTimer=null;continueRafId=null;clickRescanTimer=null;clickListenerAttached=!1;pendingRoots=new Set;scanStack=[];mutating=!1;origTexts=new WeakMap;lastAppliedTexts=new WeakMap;touchedTexts=new Set;multiTextElements=new WeakSet;origAttrs=new WeakMap;lastAppliedAttrs=new WeakMap;touchedElements=new Set;preservedTriggers=new Set;onDocumentClick=e=>{if(!this.activePack)return;let i=e.target,a=i&&typeof i.nodeType=="number"?i.nodeType===pt?i:i.parentElement:null;a&&typeof a.closest=="function"&&a.closest(si)||(this.clickRescanTimer!==null&&clearTimeout(this.clickRescanTimer),this.clickRescanTimer=setTimeout(()=>{if(this.clickRescanTimer=null,!this.activePack||!document.body)return;let t=a&&Ht(a)&&typeof a.closest=="function"?a.closest('[role="dialog"], [aria-modal="true"], [role="tabpanel"], main')??document.body:document.body;this.pendingRoots.add(t),this.scheduleFlush(16)},140))};apply(e){if(this.clearTimers(),this.pendingRoots.clear(),this.scanStack.length=0,!Uo(e)){this.stopObserver(),this.activePack=null,this.restoreAll();return}this.activePack=e,this.withMutationGuard(()=>{this.retranslateTrackedNodes(),document.body&&(this.scanStack.push(document.body),this.drainScanStack(Yo,Number.POSITIVE_INFINITY)),this.scanStack.length===0&&this.pruneDisconnected()}),this.ensureObserver(),this.scanStack.length>0&&this.scheduleContinuation()}destroy(){this.apply(null)}getStats(){return this.pruneDisconnected(),{activeLocale:this.activePack?.code??null,translatedTextCount:this.touchedTexts.size,translatedElementCount:this.touchedElements.size}}withMutationGuard(e){this.mutating=!0;try{e()}finally{this.observer?.takeRecords(),this.mutating=!1}}clearTimers(){this.flushTimer!==null&&(clearTimeout(this.flushTimer),this.flushTimer=null),this.continueRafId!==null&&typeof cancelAnimationFrame=="function"&&(cancelAnimationFrame(this.continueRafId),this.continueRafId=null),this.clickRescanTimer!==null&&(clearTimeout(this.clickRescanTimer),this.clickRescanTimer=null)}stopObserver(){this.observer&&(this.observer.disconnect(),this.observer=null),this.clickListenerAttached&&typeof document<"u"&&(document.removeEventListener("click",this.onDocumentClick,!0),this.clickListenerAttached=!1)}ensureObserver(){document.body&&(!this.observer&&typeof MutationObserver=="function"&&(this.observer=new MutationObserver(e=>{if(!(this.mutating||!this.activePack)){for(let i of e)if(i.type==="childList"){let a=!1;for(let t of i.addedNodes)t.nodeType===pt?this.pendingRoots.add(t):t.nodeType===yt&&(a=!0,this.pendingRoots.add(t));if(!a){for(let t of i.removedNodes)if(t.nodeType===yt){a=!0;break}}a&&i.target&&i.target.nodeType===pt&&this.pendingRoots.add(i.target)}else if(i.type==="characterData"){if(i.target){let a=i.target.parentElement;a&&(this.multiTextElements.has(a)||this.isPureMultiTextElement(a))?this.pendingRoots.add(a):this.pendingRoots.add(i.target)}}else i.type==="attributes"&&i.target&&this.pendingRoots.add(i.target);this.pendingRoots.size>0&&this.scheduleFlush(32)}}),this.observer.observe(document.body,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:[..._a]})),!this.clickListenerAttached&&typeof document.addEventListener=="function"&&(document.addEventListener("click",this.onDocumentClick,{capture:!0,passive:!0}),this.clickListenerAttached=!0))}scheduleFlush(e=32){this.flushTimer!==null||this.continueRafId!==null||(this.flushTimer=setTimeout(()=>{this.flushTimer=null,this.runFlushSlice()},e))}scheduleContinuation(){if(this.continueRafId!==null||this.flushTimer!==null)return;typeof requestAnimationFrame=="function"&&(typeof document>"u"||!document.hidden)?this.continueRafId=requestAnimationFrame(()=>{this.continueRafId=null,this.runFlushSlice()}):this.flushTimer=setTimeout(()=>{this.flushTimer=null,this.runFlushSlice()},16)}enqueuePendingRootsToStack(){if(this.pendingRoots.size===0)return;let e=[...this.pendingRoots].filter(a=>Ht(a));if(this.pendingRoots.clear(),e.length===0)return;let i=e;if(e.length>1&&e.length<=64){let a=e.filter(t=>t.nodeType===pt);a.length>0&&(i=e.filter(t=>{for(let n of a)if(n!==t&&typeof n.contains=="function"&&n.contains(t))return!1;return!0}))}for(let a=i.length-1;a>=0;a--)this.scanStack.push(i[a])}runFlushSlice(){if(!this.activePack){this.pendingRoots.clear(),this.scanStack.length=0;return}this.enqueuePendingRootsToStack(),this.scanStack.length!==0&&(this.withMutationGuard(()=>{this.drainScanStack(Vo,Xo),this.scanStack.length===0&&this.pendingRoots.size===0&&this.pruneDisconnected()}),(this.scanStack.length>0||this.pendingRoots.size>0)&&this.scheduleContinuation())}drainScanStack(e,i){let a=typeof performance<"u"&&typeof performance.now=="function"?performance.now():0,t=new Set,n=0;for(;this.scanStack.length>0&&n<e&&!(n>=jo&&i<Number.POSITIVE_INFINITY&&a>0&&performance.now()-a>=i);){let s=this.scanStack.pop();if(Ht(s)){if(s.nodeType===yt){let r=s,l=r.parentElement;l&&(this.multiTextElements.has(l)||this.isPureMultiTextElement(l))?t.has(l)||(t.add(l),this.processMultiTextElement(l)):this.processTextNode(r),n++}else if(s.nodeType===pt){let r=s;if(typeof r.closest=="function"&&r.closest(si))continue;if(this.processElementAttributes(r),n++,this.isPureMultiTextElement(r)){t.add(r),this.processMultiTextElement(r);continue}let l=r.childNodes;for(let d=l.length-1;d>=0;d--){let h=l[d];if(h.nodeType===pt){let p=h;if(typeof p.matches=="function"&&p.matches(si))continue;this.scanStack.push(p)}else h.nodeType===yt&&this.scanStack.push(h)}let c=r.shadowRoot;if(c&&c.childNodes)for(let d=c.childNodes.length-1;d>=0;d--){let h=c.childNodes[d];(h.nodeType===pt||h.nodeType===yt)&&this.scanStack.push(h)}}else if(s.nodeType===Wo){let r=s.childNodes;for(let l=r.length-1;l>=0;l--){let c=r[l];(c.nodeType===pt||c.nodeType===yt)&&this.scanStack.push(c)}}}}}retranslateTrackedNodes(){let e=new Set;for(let i of[...this.touchedTexts]){if(!Ht(i)){this.touchedTexts.delete(i);continue}let a=i.parentElement;a&&(this.multiTextElements.has(a)||this.isPureMultiTextElement(a))?e.has(a)||(e.add(a),this.processMultiTextElement(a)):this.processTextNode(i)}for(let i of[...this.touchedElements]){if(!Ht(i)){this.touchedElements.delete(i);continue}this.processElementAttributes(i)}}isPureMultiTextElement(e){let i=e.childNodes?.length??0;if(i<2||i>Ko)return!1;for(let a=0;a<i;a++)if(e.childNodes[a].nodeType!==yt)return!1;return!(typeof e.closest=="function"&&e.closest(za))}processMultiTextElement(e){let i=this.activePack;if(!i||!this.isPureMultiTextElement(e))return;let a=[],t=[];for(let r=0;r<e.childNodes.length;r++){let l=e.childNodes[r];a.push(l);let c=l.nodeValue??"",d=this.lastAppliedTexts.get(l),h;this.origTexts.has(l)&&d===c?h=this.origTexts.get(l):(h=c,this.origTexts.set(l,h)),t.push(h)}let n=t.join(""),s=n.trim();if(s&&s.length<=Pt){let r=Xt(n,i);if(r!==n){this.multiTextElements.add(e);for(let l=0;l<a.length;l++){let c=a[l],d=l===0?r:"";c.nodeValue!==d&&(c.nodeValue=d),this.lastAppliedTexts.set(c,d),this.touchedTexts.add(c)}return}}if(this.multiTextElements.has(e))for(let r=0;r<a.length;r++){let l=a[r],c=t[r];this.lastAppliedTexts.get(l)===(l.nodeValue??"")&&l.nodeValue!==c&&(l.nodeValue=c),this.lastAppliedTexts.delete(l),this.touchedTexts.delete(l)}for(let r of a)this.processTextNode(r)}processTextNode(e){let i=this.activePack;if(!i)return;let a=e.parentElement;if(!a||typeof a.closest=="function"&&a.closest(za))return;let t=e.nodeValue??"",n=t.trim();if(!n||n.length>Pt)return;let s=this.lastAppliedTexts.get(e),r;this.origTexts.has(e)&&s===t?r=this.origTexts.get(e):(r=t,this.origTexts.set(e,r));let l=Xt(r,i);l!==t&&(e.nodeValue=l),l!==r?(this.lastAppliedTexts.set(e,l),this.touchedTexts.add(e)):(this.lastAppliedTexts.delete(e),this.touchedTexts.delete(e))}processElementAttributes(e){let i=this.activePack;if(!i||typeof e.closest=="function"&&e.closest(si))return;let a=!1,t=this.origAttrs.get(e),n=this.lastAppliedAttrs.get(e);for(let s of _a){if(!e.hasAttribute(s))continue;let r=e.getAttribute(s)??"",l=r.trim();if(!l||l.length>Pt)continue;let c=n?.get(s),d;t?.has(s)&&c===r?d=t.get(s):(d=r,t||(t=new Map,this.origAttrs.set(e,t)),t.set(s,d));let h=Xt(d,i);h!==r&&(s==="aria-label"&&d.startsWith("Select model")&&!e.hasAttribute("data-testid")&&(e.setAttribute(Oa,"1"),this.preservedTriggers.add(e)),e.setAttribute(s,h)),h!==d?(n||(n=new Map,this.lastAppliedAttrs.set(e,n)),n.set(s,h),a=!0):n&&n.delete(s)}a||n&&n.size>0?this.touchedElements.add(e):this.touchedElements.delete(e)}restoreAll(){this.withMutationGuard(()=>{for(let e of this.touchedTexts){if(!e.isConnected)continue;let i=this.origTexts.get(e),a=this.lastAppliedTexts.get(e);i!==void 0&&a!==void 0&&e.nodeValue===a&&(e.nodeValue=i),this.lastAppliedTexts.delete(e)}this.touchedTexts.clear();for(let e of this.touchedElements){if(!e.isConnected)continue;let i=this.origAttrs.get(e),a=this.lastAppliedAttrs.get(e);if(i&&a){for(let[t,n]of a.entries()){let s=i.get(t);s!==void 0&&e.getAttribute(t)===n&&e.setAttribute(t,s)}a.clear()}}this.touchedElements.clear();for(let e of this.preservedTriggers)e.isConnected&&e.removeAttribute(Oa);this.preservedTriggers.clear()})}pruneDisconnected(){for(let e of this.touchedTexts)e.isConnected||this.touchedTexts.delete(e);for(let e of this.touchedElements)e.isConnected||this.touchedElements.delete(e);for(let e of this.preservedTriggers)e.isConnected||this.preservedTriggers.delete(e)}};var ri="agy-prism-l2-composer-aurora",Na={prism:{primary:"#34d399",secondary:"#2dd4bf",tertiary:"#38bdf8",quaternary:"#818cf8",highlight:"#c084fc"},iris:{primary:"#a78bfa",secondary:"#ec4899",tertiary:"#38bdf8",quaternary:"#6366f1",highlight:"#f472b6"},amber:{primary:"#fbbf24",secondary:"#fb7185",tertiary:"#2dd4bf",quaternary:"#f59e0b",highlight:"#fdba74"},cobalt:{primary:"#3b82f6",secondary:"#22d3ee",tertiary:"#818cf8",quaternary:"#2dd4bf",highlight:"#93c5fd"},model:{primary:"#14b8a6",secondary:"#38bdf8",tertiary:"#a78bfa",quaternary:"#f472b6",highlight:"#34d399"}};function Zo(o){return Na[o||"prism"]||Na.prism}var Qo=100,et=64,Jo=180,es=22;function Rt(o){let e=o.replace("#",""),i=Number.parseInt(e,16);return Number.isFinite(i)?[i>>16&255,i>>8&255,i&255]:[45,212,191]}function ts(o){return[Rt(o.primary),Rt(o.tertiary),Rt(o.quaternary),Rt(o.highlight),Rt(o.secondary)]}var is={success:[[16,185,129],[45,212,191],[52,211,153],[110,231,183],[5,150,105]],warning:[[245,158,11],[251,191,36],[251,146,60],[253,230,138],[217,119,6]],error:[[225,29,72],[244,63,94],[251,113,133],[253,164,175],[190,18,60]]};function Da(o,e){let i=o.length,t=(e%1+1)%1*i,n=Math.floor(t)%i,s=(n+1)%i,r=t-Math.floor(t),l=.5-.5*Math.cos(r*Math.PI),c=o[n],d=o[s];return[Math.round(c[0]+(d[0]-c[0])*l),Math.round(c[1]+(d[1]-c[1])*l),Math.round(c[2]+(d[2]-c[2])*l)]}function as(o,e){let i=Math.PI*2,a=(o-e)*2+.14*Math.sin(e*i*.37),t=(o-e*.81)*3+.39,n=(o-e*1.23)*5+.71,s=Math.pow(Math.max(0,.5+.5*Math.sin(a*i)),3.2),r=Math.pow(Math.max(0,.5+.5*Math.sin(t*i)),3.8),l=Math.pow(Math.max(0,.5+.5*Math.sin(n*i)),4.6);return Math.min(1.15,s*.62+r*.48+l*.34)}function os(o){return typeof o!="number"||!Number.isFinite(o)||o<=0?1:Math.max(.2,Math.min(5,Math.round(o/Qo*1e3)/1e3))}function ss(o){return!!o.closest('[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"], [data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]')}function ns(){let o=document.querySelectorAll('.surface-composer-card, [data-testid="agent-input-box"], .surface-composer'),e=null;for(let i=0;i<o.length;i++){let a=o[i];if(ss(a))continue;let t=a.getBoundingClientRect();if(!(t.width<120||t.height<36)&&!(t.bottom<0||t.top>window.innerHeight||t.right<0||t.left>window.innerWidth)){if(a.classList.contains("surface-composer-card"))return a;e||(e=a)}}return e}function rs(o,e,i,a,t,n){let s=Math.max(0,Math.min(t,i/2,a/2)),r=Math.max(0,i-2*s),l=Math.max(0,a-2*s),c=Math.PI*s/2,d=2*r+2*l+4*c;if(d<=0)return[];let h=[r,r+c,r+c+l,r+2*c+l,2*r+2*c+l,2*r+3*c+l,2*r+3*c+2*l,d],p=[];for(let u=0;u<n;u++){let f=u/n,y=f*d,m=o,v=e,x=0,b=-1;if(y<h[0])m=o+s+y,v=e,x=0,b=-1;else if(y<h[1]){let k=-Math.PI/2+(y-h[0])/Math.max(1e-4,c)*(Math.PI/2);x=Math.cos(k),b=Math.sin(k),m=o+i-s+x*s,v=e+s+b*s}else if(y<h[2])m=o+i,v=e+s+(y-h[1]),x=1,b=0;else if(y<h[3]){let k=(y-h[2])/Math.max(1e-4,c)*(Math.PI/2);x=Math.cos(k),b=Math.sin(k),m=o+i-s+x*s,v=e+a-s+b*s}else if(y<h[4])m=o+i-s-(y-h[3]),v=e+a,x=0,b=1;else if(y<h[5]){let k=Math.PI/2+(y-h[4])/Math.max(1e-4,c)*(Math.PI/2);x=Math.cos(k),b=Math.sin(k),m=o+s+x*s,v=e+a-s+b*s}else if(y<h[6])m=o,v=e+a-s-(y-h[5]),x=-1,b=0;else{let k=Math.PI+(y-h[6])/Math.max(1e-4,c)*(Math.PI/2);x=Math.cos(k),b=Math.sin(k),m=o+s+x*s,v=e+s+b*s}p.push({x:m,y:v,nx:x,ny:b,u:f})}return p}function Yi(o,e,i,a,t,n){let s=Math.max(0,Math.min(n,a/2,t/2));if(o.beginPath(),typeof o.roundRect=="function"){o.roundRect(e,i,a,t,s);return}o.moveTo(e+s,i),o.arcTo(e+a,i,e+a,i+t,s),o.arcTo(e+a,i+t,e,i+t,s),o.arcTo(e,i+t,e,i,s),o.arcTo(e,i,e+a,i,s),o.closePath()}function ls(o){let e=o.getBoundingClientRect();if(e.width<120||e.height<36)return null;let i=Number.parseFloat(window.getComputedStyle(o).borderTopLeftRadius||""),a=Number.isFinite(i)?Math.max(8,Math.min(28,Math.round(i))):16,t=null,n=o.parentElement;for(let y=0;y<3&&n&&n!==document.body;y++){let m=n.getBoundingClientRect(),v=e.left-m.left,x=m.right-e.right,b=e.top-m.top,k=m.bottom-e.bottom,S=Math.min(v,x,b,k),L=Math.max(v,x,b,k);if(S>=2&&L<=16){let N=Number.parseFloat(window.getComputedStyle(n).borderTopLeftRadius||""),B=Number.isFinite(N)&&N>0?Math.max(a+2,Math.min(36,Math.round(N))):Math.round(a+(v+b)/2);t={x:m.left,y:m.top,w:m.width,h:m.height,r:B};break}n=n.parentElement}t||(t={x:e.left-6,y:e.top-6,w:e.width+12,h:e.height+12,r:a+6});let s=Math.round(t.x*2)/2,r=Math.round(t.y*2)/2,l=Math.round(t.w*2)/2,c=Math.round(t.h*2)/2,d=Math.round(e.left*2)/2,h=Math.round(e.top*2)/2,p=Math.round(e.width*2)/2,u=Math.round(e.height*2)/2,f=Math.max(3,(d-s+(s+l-(d+p))+(h-r)+(r+c-(h+u)))/4);return{outer:{x:s,y:r,w:l,h:c,r:t.r},inner:{x:d,y:h,w:p,h:u,r:a},gapWidth:Math.round(f*2)/2}}function cs(o){let e=0,i=o;for(;i&&i!==document.body;){let s=window.getComputedStyle(i).zIndex,r=Number.parseInt(s,10);Number.isFinite(r)&&r>e&&(e=r),i=i.parentElement}let a=2147482360,t=document.querySelectorAll('[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]');for(let s=0;s<t.length;s++){let r=t[s].getBoundingClientRect();if(r.width<=0||r.height<=0)continue;let l=Number.parseInt(window.getComputedStyle(t[s]).zIndex,10);Number.isFinite(l)&&l>0&&l<a&&(a=l)}let n=Math.max(15,e+1);return Math.max(1,Math.min(n,a-1))}var Vi=class{canvas=null;ctx=null;observedEl=null;resizeObserver=null;rafId=null;layoutResumeTimer=null;layoutPauseUntilMs=0;state="idle";visualStage="idle";fadeStartMs=0;holdUntilMs=0;fadeDurationMs=1500;masterOpacity=0;phase=0;lastTickMs=0;lastGeomCheckMs=0;targetSpeedRate=1;currentSpeedRate=1;destroyed=!1;lastGeomKey="";lastZIndex=-1;canvasW=0;canvasH=0;geom=null;outerSamples=[];isDark;subtle;baseLapSec;workingStops;activeStops;disposers=[];constructor(e){let i=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??!1;if(this.isDark=e.themeMode==="host"?!document.body.classList.contains("theme-light"):!Et(e.themeMode),this.subtle=e.motionLevel==="subtle",this.baseLapSec=this.subtle?28:18,this.workingStops=ts(Zo(e.accentPreset)),this.activeStops=this.workingStops,!e.enabled||e.motionLevel==="off"||i)return;document.getElementById(ri)?.remove();let a=document.createElement("canvas");a.id=ri,a.dataset.state="idle",a.setAttribute("aria-hidden","true"),a.style.cssText="position:fixed;left:0;top:0;pointer-events:none;z-index:18;display:none;will-change:transform;",a.style.setProperty("--aurora-speed-rate","1"),document.body.appendChild(a),this.canvas=a,this.ctx=a.getContext("2d"),typeof ResizeObserver<"u"&&(this.resizeObserver=new ResizeObserver(()=>{this.isActive()&&this.syncGeometry()}));let t=()=>{this.isActive()&&this.syncGeometry()},n=()=>{document.hidden?this.suspendVisual():this.state==="working"&&this.ensureLoop()},s=(r,l,c,d)=>{r.addEventListener(l,c,d),this.disposers.push(()=>r.removeEventListener(l,c,d))};s(window,"resize",t,{passive:!0}),s(window,"scroll",t,{passive:!0,capture:!0}),s(document,"visibilitychange",n)}isActive(){return this.state!=="idle"||this.masterOpacity>.004}setVisualStage(e){this.visualStage=e,this.canvas&&(this.canvas.dataset.state=e)}setStreamingTps(e){if(this.destroyed||!this.canvas)return;let i=os(e);this.targetSpeedRate=i,this.canvas.style.setProperty("--aurora-speed-rate",String(i))}getSpeedRate(){return this.targetSpeedRate}setState(e){if(this.destroyed||!this.canvas)return;let i=this.visualStage.startsWith("fading-")||this.visualStage==="success"||this.visualStage==="warning"||this.visualStage==="error";if(e==="idle"&&i||e===this.state&&e!=="success"&&e!=="error")return;let a=performance.now();if(this.state=e,e==="idle"){if(this.masterOpacity<=.004&&this.canvas.style.display==="none"){this.setVisualStage("idle"),this.stopLoop();return}this.holdUntilMs=0,this.fadeStartMs=a,this.fadeDurationMs=1500,this.setVisualStage("fading-idle"),this.ensureLoop();return}if(e==="working"){this.activeStops=this.workingStops,this.holdUntilMs=0,this.fadeStartMs=0,this.setVisualStage("working"),this.ensureLoop();return}this.activeStops=is[e],this.holdUntilMs=a+(this.masterOpacity>.2?260:400),this.fadeStartMs=0,this.fadeDurationMs=e==="success"?1800:1650,this.setVisualStage(e),this.ensureLoop()}pauseForLayoutShift(e=460){if(this.destroyed||!this.canvas)return;let i=performance.now();this.layoutPauseUntilMs=Math.max(this.layoutPauseUntilMs,i+e),this.suspendVisual(),this.layoutResumeTimer!==null&&window.clearTimeout(this.layoutResumeTimer),this.layoutResumeTimer=window.setTimeout(()=>{this.layoutResumeTimer=null,!(this.destroyed||document.hidden)&&this.state==="working"&&this.ensureLoop()},e+40)}suspendVisual(){this.stopLoop()}stopLoop(){this.rafId!==null&&(window.cancelAnimationFrame(this.rafId),this.rafId=null),this.ctx&&this.ctx.clearRect(0,0,this.canvasW,this.canvasH),this.canvas&&this.canvas.style.display!=="none"&&(this.canvas.style.display="none")}ensureLoop(){if(this.destroyed||!this.canvas||!this.ctx||document.hidden||performance.now()<this.layoutPauseUntilMs||(this.syncGeometry()&&this.canvas.style.display==="none"&&(this.canvas.style.display="block"),this.rafId!==null))return;this.lastTickMs=performance.now();let i=a=>{if(this.destroyed||document.hidden||a<this.layoutPauseUntilMs){this.stopLoop();return}if(a-this.lastTickMs<es){this.rafId=window.requestAnimationFrame(i);return}let t=Math.min(.06,Math.max(.001,(a-this.lastTickMs)/1e3));this.lastTickMs=a,a-this.lastGeomCheckMs>=140&&(this.lastGeomCheckMs=a,this.syncGeometry()),this.renderFrame(a,t)?this.rafId=window.requestAnimationFrame(i):(this.state="idle",this.setVisualStage("idle"),this.stopLoop())};this.rafId=window.requestAnimationFrame(i)}syncGeometry(){if(!this.canvas||!this.ctx)return!1;let e=ns();if(!e)return this.canvas.style.display!=="none"&&(this.canvas.style.display="none"),this.geom=null,!1;if(e!==this.observedEl){if(this.observedEl&&this.resizeObserver)try{this.resizeObserver.unobserve(this.observedEl)}catch{}this.observedEl=e,this.resizeObserver?.observe(e)}let i=ls(e);if(!i)return this.canvas.style.display!=="none"&&(this.canvas.style.display="none"),this.geom=null,!1;this.geom=i;let{outer:a,inner:t}=i,n=`${a.x}|${a.y}|${a.w}|${a.h}|${a.r}|${t.x}|${t.y}|${t.w}|${t.h}|${t.r}`;if(n!==this.lastGeomKey){this.lastGeomKey=n;let r=Math.ceil(a.w+et*2),l=Math.ceil(a.h+et*2),c=Math.max(1,Math.min(window.devicePixelRatio||1,1.5));this.canvasW=r,this.canvasH=l,this.canvas.style.width=`${r}px`,this.canvas.style.height=`${l}px`,this.canvas.style.transform=`translate3d(${a.x-et}px, ${a.y-et}px, 0)`;let d=Math.round(r*c),h=Math.round(l*c);(this.canvas.width!==d||this.canvas.height!==h)&&(this.canvas.width=d,this.canvas.height=h),this.ctx.setTransform(c,0,0,c,0,0);let p=et,u=et;this.outerSamples=rs(p,u,a.w,a.h,a.r,Jo)}let s=cs(e);return s!==this.lastZIndex&&(this.lastZIndex=s,this.canvas.style.zIndex=String(s)),this.canvas.style.display!=="block"&&this.isActive()&&performance.now()>=this.layoutPauseUntilMs&&(this.canvas.style.display="block"),!0}renderFrame(e,i){let a=this.ctx,t=this.geom;if(!a||!t||this.outerSamples.length===0)return this.state==="working";if(this.currentSpeedRate+=(this.targetSpeedRate-this.currentSpeedRate)*Math.min(1,i*6),this.phase=(this.phase+i*this.currentSpeedRate/this.baseLapSec)%1,this.state==="working")this.masterOpacity=Math.min(1,this.masterOpacity+i*2.4);else if(this.holdUntilMs>0&&e<this.holdUntilMs)this.masterOpacity=Math.min(1,this.masterOpacity+i*3.2);else{this.fadeStartMs===0&&(this.fadeStartMs=e,(this.state==="success"||this.state==="warning"||this.state==="error")&&this.setVisualStage(`fading-${this.state}`));let B=Math.min(1,(e-this.fadeStartMs)/Math.max(200,this.fadeDurationMs));if(this.masterOpacity=Math.pow(1-B,2.2),B>=1||this.masterOpacity<=.004)return this.masterOpacity=0,a.clearRect(0,0,this.canvasW,this.canvasH),!1}let n=this.masterOpacity,s=this.activeStops,r=this.phase,{outer:l,inner:c}=t,d=et,h=et,p=et+(c.x-l.x),u=et+(c.y-l.y),f=d+l.w/2,y=h+l.h/2,m=Math.max(1,l.w/2),v=Math.max(1,l.h/2);a.clearRect(0,0,this.canvasW,this.canvasH);let x=(this.isDark?this.subtle?.009:.014:this.subtle?.006:.01)*n,b=(this.isDark?this.subtle?.03:.048:this.subtle?.02:.034)*n;for(let B=0;B<this.outerSamples.length;B++){let F=this.outerSamples[B],Y=as(F.u,r),E=(Math.atan2((F.y-y)/v,(F.x-f)/m)/(Math.PI*2)+1)%1,[I,T,C]=Da(s,E-r),A=Y*(this.subtle?5.5:8.5),G=14+Y*(this.subtle?16:22),q=F.x+F.nx*A,W=F.y+F.ny*A,_=x+Y*b,Q=a.createRadialGradient(q,W,0,q,W,G);Q.addColorStop(0,`rgba(${I},${T},${C},${_.toFixed(4)})`),Q.addColorStop(.42,`rgba(${I},${T},${C},${(_*.42).toFixed(4)})`),Q.addColorStop(.76,`rgba(${I},${T},${C},${(_*.1).toFixed(4)})`),Q.addColorStop(1,`rgba(${I},${T},${C},0)`),a.fillStyle=Q,a.beginPath(),a.arc(q,W,G,0,Math.PI*2),a.fill()}let S=(()=>{if(typeof a.createConicGradient=="function"){let E=a.createConicGradient(r*Math.PI*2,0,0),I=20;for(let T=0;T<=I;T++){let C=T/I,[A,G,q]=Da(s,C);E.addColorStop(C,`rgb(${A},${G},${q})`)}return E}let[B,F,Y]=s[0];return`rgb(${B},${F},${Y})`})(),L=(this.isDark?this.subtle?.5:.72:this.subtle?.34:.48)*n;a.save(),Yi(a,d,h,l.w,l.h,l.r),a.clip(),a.translate(f,y),a.scale(m,v),a.globalAlpha=L,a.fillStyle=S,a.fillRect(-1.25,-1.25,2.5,2.5),a.restore();let N=(this.isDark?this.subtle?.24:.34:this.subtle?.18:.26)*n;return a.save(),Yi(a,p-1.25,u-1.25,c.w+2.5,c.h+2.5,c.r+1.25),a.clip(),a.translate(f,y),a.scale(m,v),a.globalAlpha=N,a.fillStyle=S,a.fillRect(-1.25,-1.25,2.5,2.5),a.restore(),a.save(),a.globalCompositeOperation="destination-out",a.globalAlpha=1,a.fillStyle="#000",Yi(a,p+.5,u+.5,c.w-1,c.h-1,Math.max(0,c.r-.5)),a.fill(),a.restore(),!0}destroy(){for(this.destroyed=!0,this.stopLoop(),this.layoutResumeTimer!==null&&(window.clearTimeout(this.layoutResumeTimer),this.layoutResumeTimer=null),this.resizeObserver?.disconnect(),this.resizeObserver=null,this.observedEl=null;this.disposers.length>0;)try{this.disposers.pop()?.()}catch{}this.canvas?.remove(),this.canvas=null,this.ctx=null}},Ga={prism:{rgb:"45, 212, 191",hex:"#2dd4bf",hex2:"#38bdf8",rgb2:"56, 189, 248",fg:"#042f2e"},iris:{rgb:"139, 92, 246",hex:"#8b5cf6",hex2:"#ec4899",rgb2:"236, 72, 153",fg:"#ffffff"},amber:{rgb:"245, 158, 11",hex:"#f59e0b",hex2:"#fb7185",rgb2:"251, 113, 133",fg:"#1c1917"},cobalt:{rgb:"59, 130, 246",hex:"#3b82f6",hex2:"#22d3ee",rgb2:"34, 211, 238",fg:"#ffffff"},model:{rgb:"20, 184, 166",hex:"#14b8a6",hex2:"#a78bfa",rgb2:"167, 139, 250",fg:"#042f2e"}};function $t(o){return Ga[o||"prism"]||Ga.prism}var ji={obsidian:{isDark:!0,background:"#08090d",foreground:"#eceff6",secondary:"#12151e",secondaryFg:"#dfe5f2",muted:"#171b26",mutedFg:"#96a0b5",placeholder:"#636d83",sidebar:"#0c0e14",sidebarSecondary:"#141824",sidebarMuted:"#151926",content:"#08090d",card:"#11141d",cardBorder:"rgba(255, 255, 255, 0.085)",border:"rgba(255, 255, 255, 0.09)",shell:"#0a0c12",glass:"#11141d",glassBorder:"rgba(255, 255, 255, 0.11)",glassHighlight:"rgba(255, 255, 255, 0.06)",scrim:"rgba(4, 6, 10, 0.72)",onyxFrame:"#0f121a",onyxWell:"#0a0c11",onyxRaised:"#181c28",onyxSelected:"#1f2536",onyxKey:"#1d2230",codeBlockBg:"#0d1018",homeGlow:"radial-gradient(ellipse 68% 42% at 50% 0%, rgba(139, 92, 246, 0.14), transparent 72%)",composerBg:"#12151f",composerBorder:"rgba(255, 255, 255, 0.11)",composerFocusBorder:"rgba(139, 92, 246, 0.58)",scrollThumb:"rgba(148, 163, 184, 0.24)",scrollThumbHover:"rgba(148, 163, 184, 0.42)"},pine:{isDark:!0,background:"#0b1211",foreground:"#e4f0ec",secondary:"#121d1b",secondaryFg:"#d6e7e1",muted:"#172623",mutedFg:"#8ba89f",placeholder:"#5c7870",sidebar:"#0e1715",sidebarSecondary:"#162421",sidebarMuted:"#152420",content:"#0b1211",card:"#111c1a",cardBorder:"rgba(94, 234, 212, 0.12)",border:"rgba(94, 234, 212, 0.11)",shell:"#0c1413",glass:"#101c19",glassBorder:"rgba(94, 234, 212, 0.15)",glassHighlight:"rgba(94, 234, 212, 0.06)",scrim:"rgba(4, 11, 10, 0.72)",onyxFrame:"#101b19",onyxWell:"#09100f",onyxRaised:"#182825",onyxSelected:"#1d332e",onyxKey:"#1a2c28",codeBlockBg:"#0d1715",homeGlow:"radial-gradient(ellipse 68% 42% at 50% 0%, rgba(45, 212, 191, 0.14), transparent 72%)",composerBg:"#121f1c",composerBorder:"rgba(94, 234, 212, 0.16)",composerFocusBorder:"rgba(45, 212, 191, 0.56)",scrollThumb:"rgba(94, 234, 212, 0.22)",scrollThumbHover:"rgba(94, 234, 212, 0.40)"},aurora:{isDark:!0,background:"#090d1b",foreground:"#edf2ff",secondary:"#121932",secondaryFg:"#dce6ff",muted:"#182240",mutedFg:"#96a8cf",placeholder:"#63769f",sidebar:"#0c1224",sidebarSecondary:"#15203b",sidebarMuted:"#15203b",content:"#090d1b",card:"#111930",cardBorder:"rgba(125, 211, 252, 0.14)",border:"rgba(139, 92, 246, 0.16)",shell:"#0b1020",glass:"#111930",glassBorder:"rgba(125, 211, 252, 0.18)",glassHighlight:"rgba(167, 139, 250, 0.08)",scrim:"rgba(5, 8, 20, 0.74)",onyxFrame:"#10182e",onyxWell:"#080c19",onyxRaised:"#182342",onyxSelected:"#202e56",onyxKey:"#1b2749",codeBlockBg:"#0d1428",homeGlow:"radial-gradient(ellipse 55% 44% at 32% 0%, rgba(56, 189, 248, 0.16), transparent 68%), radial-gradient(ellipse 55% 44% at 72% 0%, rgba(167, 139, 250, 0.16), transparent 68%)",composerBg:"#121b35",composerBorder:"rgba(125, 211, 252, 0.20)",composerFocusBorder:"rgba(56, 189, 248, 0.62)",scrollThumb:"rgba(125, 211, 252, 0.25)",scrollThumbHover:"rgba(167, 139, 250, 0.44)"},crystal:{isDark:!1,background:"#f5f8fc",foreground:"#0f172a",secondary:"#ebf1f8",secondaryFg:"#1e293b",muted:"#e4ecf6",mutedFg:"#475569",placeholder:"#94a3b8",sidebar:"#eef3f9",sidebarSecondary:"#e4ecf6",sidebarMuted:"#e6edf6",content:"#f5f8fc",card:"#ffffff",cardBorder:"rgba(15, 23, 42, 0.09)",border:"rgba(15, 23, 42, 0.09)",shell:"#eff4fa",glass:"#ffffff",glassBorder:"rgba(15, 23, 42, 0.10)",glassHighlight:"rgba(255, 255, 255, 0.72)",scrim:"rgba(15, 23, 42, 0.24)",onyxFrame:"#edf2f8",onyxWell:"#e4ebf4",onyxRaised:"#ffffff",onyxSelected:"#dbeafe",onyxKey:"#e9eff7",codeBlockBg:"#eff4fa",homeGlow:"radial-gradient(ellipse 68% 40% at 50% 0%, rgba(56, 189, 248, 0.14), transparent 72%)",composerBg:"#ffffff",composerBorder:"rgba(15, 23, 42, 0.12)",composerFocusBorder:"rgba(14, 165, 233, 0.54)",scrollThumb:"rgba(100, 116, 139, 0.26)",scrollThumbHover:"rgba(100, 116, 139, 0.46)"},paper:{isDark:!1,background:"#faf7f0",foreground:"#23201c",secondary:"#f2ece0",secondaryFg:"#3a342c",muted:"#ebe3d3",mutedFg:"#665e52",placeholder:"#968d7f",sidebar:"#f4efe4",sidebarSecondary:"#ebe4d5",sidebarMuted:"#ede6d8",content:"#faf7f0",card:"#fffdf8",cardBorder:"rgba(65, 53, 36, 0.11)",border:"rgba(65, 53, 36, 0.11)",shell:"#f5f0e5",glass:"#fffdf8",glassBorder:"rgba(65, 53, 36, 0.12)",glassHighlight:"rgba(255, 255, 255, 0.78)",scrim:"rgba(35, 32, 28, 0.22)",onyxFrame:"#f2ece0",onyxWell:"#e8e0cf",onyxRaised:"#fffdf8",onyxSelected:"#e2efe9",onyxKey:"#ece5d6",codeBlockBg:"#f3ede0",homeGlow:"radial-gradient(ellipse 68% 40% at 50% 0%, rgba(188, 82, 21, 0.10), transparent 72%)",composerBg:"#fffdf8",composerBorder:"rgba(65, 53, 36, 0.14)",composerFocusBorder:"rgba(36, 131, 123, 0.56)",scrollThumb:"rgba(110, 100, 84, 0.28)",scrollThumbHover:"rgba(110, 100, 84, 0.48)"},latte:{isDark:!1,background:"#eff1f5",foreground:"#4c4f69",secondary:"#e6e9ef",secondaryFg:"#4c4f69",muted:"#dce0e8",mutedFg:"#6c6f85",placeholder:"#8c8fa1",sidebar:"#e6e9ef",sidebarSecondary:"#dce0e8",sidebarMuted:"#dfe3ec",content:"#eff1f5",card:"#fafbfd",cardBorder:"rgba(76, 79, 105, 0.12)",border:"rgba(76, 79, 105, 0.12)",shell:"#e8ebf1",glass:"#fafbfd",glassBorder:"rgba(76, 79, 105, 0.13)",glassHighlight:"rgba(255, 255, 255, 0.75)",scrim:"rgba(76, 79, 105, 0.24)",onyxFrame:"#e6e9ef",onyxWell:"#dce0e8",onyxRaised:"#fafbfd",onyxSelected:"#dbe6ff",onyxKey:"#e2e6ee",codeBlockBg:"#e8ebf1",homeGlow:"radial-gradient(ellipse 56% 38% at 32% 0%, rgba(30, 102, 245, 0.11), transparent 70%), radial-gradient(ellipse 56% 38% at 72% 0%, rgba(136, 57, 239, 0.10), transparent 70%)",composerBg:"#fafbfd",composerBorder:"rgba(76, 79, 105, 0.15)",composerFocusBorder:"rgba(30, 102, 245, 0.54)",scrollThumb:"rgba(108, 111, 133, 0.28)",scrollThumbHover:"rgba(108, 111, 133, 0.48)"},dawn:{isDark:!1,background:"#faf4ed",foreground:"#464164",secondary:"#f2e9e1",secondaryFg:"#575279",muted:"#eae0d7",mutedFg:"#6e6987",placeholder:"#9893a5",sidebar:"#f4ede8",sidebarSecondary:"#ebe2da",sidebarMuted:"#ede4dc",content:"#faf4ed",card:"#fffaf3",cardBorder:"rgba(87, 82, 121, 0.12)",border:"rgba(87, 82, 121, 0.12)",shell:"#f5eee6",glass:"#fffaf3",glassBorder:"rgba(87, 82, 121, 0.13)",glassHighlight:"rgba(255, 255, 255, 0.78)",scrim:"rgba(70, 65, 100, 0.22)",onyxFrame:"#f2e9e1",onyxWell:"#e8ded5",onyxRaised:"#fffaf3",onyxSelected:"#f3dfe6",onyxKey:"#ede3da",codeBlockBg:"#f3ebe2",homeGlow:"radial-gradient(ellipse 62% 38% at 40% 0%, rgba(180, 99, 122, 0.12), transparent 70%), radial-gradient(ellipse 52% 34% at 74% 4%, rgba(144, 122, 169, 0.10), transparent 70%)",composerBg:"#fffaf3",composerBorder:"rgba(87, 82, 121, 0.14)",composerFocusBorder:"rgba(180, 99, 122, 0.54)",scrollThumb:"rgba(121, 117, 147, 0.28)",scrollThumbHover:"rgba(121, 117, 147, 0.48)"},sage:{isDark:!1,background:"#f2f6ee",foreground:"#27372d",secondary:"#e7efe1",secondaryFg:"#314438",muted:"#dce7d4",mutedFg:"#53675b",placeholder:"#829689",sidebar:"#ebf2e5",sidebarSecondary:"#e1ebd9",sidebarMuted:"#e3ecd9",content:"#f2f6ee",card:"#fafdf7",cardBorder:"rgba(39, 55, 45, 0.11)",border:"rgba(39, 55, 45, 0.11)",shell:"#ecf3e6",glass:"#fafdf7",glassBorder:"rgba(39, 55, 45, 0.12)",glassHighlight:"rgba(255, 255, 255, 0.78)",scrim:"rgba(39, 55, 45, 0.22)",onyxFrame:"#e7efe1",onyxWell:"#dce6d4",onyxRaised:"#fafdf7",onyxSelected:"#d6ecdf",onyxKey:"#e2ebdb",codeBlockBg:"#e9f0e2",homeGlow:"radial-gradient(ellipse 68% 40% at 50% 0%, rgba(45, 134, 89, 0.12), transparent 72%)",composerBg:"#fafdf7",composerBorder:"rgba(39, 55, 45, 0.14)",composerFocusBorder:"rgba(45, 134, 89, 0.54)",scrollThumb:"rgba(83, 103, 91, 0.28)",scrollThumbHover:"rgba(83, 103, 91, 0.48)"},nord:{isDark:!0,background:"#242933",foreground:"#eceff4",secondary:"#2e3440",secondaryFg:"#e5e9f0",muted:"#3b4252",mutedFg:"#aeb9cc",placeholder:"#7b88a1",sidebar:"#282e39",sidebarSecondary:"#323946",sidebarMuted:"#343b49",content:"#242933",card:"#2e3440",cardBorder:"rgba(216, 222, 233, 0.11)",border:"rgba(216, 222, 233, 0.12)",shell:"#262c36",glass:"#2e3440",glassBorder:"rgba(216, 222, 233, 0.15)",glassHighlight:"rgba(236, 239, 244, 0.06)",scrim:"rgba(20, 24, 31, 0.70)",onyxFrame:"#2b313c",onyxWell:"#20252e",onyxRaised:"#3b4252",onyxSelected:"#434c5e",onyxKey:"#384050",codeBlockBg:"#272d38",homeGlow:"radial-gradient(ellipse 66% 42% at 50% 0%, rgba(136, 192, 208, 0.15), transparent 72%)",composerBg:"#2e3440",composerBorder:"rgba(216, 222, 233, 0.16)",composerFocusBorder:"rgba(136, 192, 208, 0.58)",scrollThumb:"rgba(216, 222, 233, 0.24)",scrollThumbHover:"rgba(216, 222, 233, 0.42)"}};function Xi(o,e){if(o!=="host"){let i=ji[o];if(i?.glass)return i.glass}return e?"#11131a":"#ffffff"}function Ua(o,e){let i=document.documentElement,a=document.body,t=a.classList.contains("theme-dark"),n=a.classList.contains("theme-light"),s=i.getAttribute("data-agy-prism-host-theme"),r=i.style.colorScheme;if(!e||o==="host")return i.removeAttribute("data-agy-prism-host-theme"),()=>{};let l=ji[o];return l&&(i.setAttribute("data-agy-prism-host-theme",o),i.style.colorScheme=l.isDark?"dark":"light",a.classList.toggle("theme-dark",l.isDark),a.classList.toggle("theme-light",!l.isDark)),()=>{s!==null?i.setAttribute("data-agy-prism-host-theme",s):i.removeAttribute("data-agy-prism-host-theme"),i.style.colorScheme=r,a.classList.toggle("theme-dark",t),a.classList.toggle("theme-light",n)}}function Wa(o,e,i){let a=$t(e),t=`
    .agy-prism-code-folded pre {
      max-height: 156px !important;
      overflow: hidden !important;
    }
    .agy-prism-code-fold-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin: 4px 0 2px;
      padding: 2px 9px;
      border-radius: 999px;
      border: 1px solid rgba(${a.rgb}, 0.35);
      background: rgba(${a.rgb}, 0.10);
      color: inherit;
      font-size: 11px;
      cursor: pointer;
    }
    .agy-prism-code-fold-btn:hover {
      background: rgba(${a.rgb}, 0.22);
    }
  `;if(!i||o==="host")return t;let n=ji[o];return n?`
    ${t}
    :root,
    html,
    body {
      color-scheme: ${n.isDark?"dark":"light"} !important;
      --background: ${n.background} !important;
      --foreground: ${n.foreground} !important;
      --primary: ${a.hex} !important;
      --primary-foreground: ${a.fg} !important;
      --secondary: ${n.secondary} !important;
      --secondary-foreground: ${n.secondaryFg} !important;
      --muted: ${n.muted} !important;
      --muted-foreground: ${n.mutedFg} !important;
      --placeholder: ${n.placeholder} !important;
      --sidebar: ${n.sidebar} !important;
      --color-sidebar: ${n.sidebar} !important;
      --sidebar-secondary: ${n.sidebarSecondary} !important;
      --sidebar-muted: ${n.sidebarMuted} !important;
      --content: ${n.content} !important;
      --card: ${n.card} !important;
      --card-border: ${n.cardBorder} !important;
      --border: ${n.border} !important;
      --shell: ${n.shell} !important;
      --glass: ${n.glass} !important;
      --glass-border: ${n.glassBorder} !important;
      --glass-highlight: ${n.glassHighlight} !important;
      --scrim: ${n.scrim} !important;
      --onyx-frame: ${n.onyxFrame} !important;
      --onyx-well: ${n.onyxWell} !important;
      --onyx-raised: ${n.onyxRaised} !important;
      --onyx-selected: ${n.onyxSelected} !important;
      --onyx-key: ${n.onyxKey} !important;
      --editor-code-block-background: ${n.codeBlockBg} !important;
      --home-glow: ${n.homeGlow} !important;
      --link: ${a.hex} !important;
      --ring: ${a.hex} !important;
      --agy-prism-accent-rgb: ${a.rgb};
    }

    html,
    body {
      background-color: ${n.background} !important;
      color: ${n.foreground} !important;
    }

    .surface-composer-card {
      background-color: ${n.composerBg} !important;
      border-color: ${n.composerBorder} !important;
      box-shadow: 0 10px 28px rgba(0, 0, 0, ${n.isDark?"0.32":"0.07"}), inset 0 1px 0 rgba(255, 255, 255, ${n.isDark?"0.05":"0.65"}) !important;
      transition: border-color 180ms ease, box-shadow 200ms ease !important;
    }
    .surface-composer-card:focus-within {
      border-color: ${n.composerFocusBorder} !important;
      box-shadow: 0 0 0 1px rgba(${a.rgb}, 0.28), 0 12px 32px rgba(${a.rgb}, ${n.isDark?"0.16":"0.10"}) !important;
    }

    pre {
      background-color: ${n.codeBlockBg} !important;
      border-color: ${n.cardBorder} !important;
    }

    ::selection {
      background: rgba(${a.rgb}, ${n.isDark?"0.34":"0.24"});
    }

    ::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    ::-webkit-scrollbar-track {
      background: transparent;
    }
    ::-webkit-scrollbar-thumb {
      background: ${n.scrollThumb};
      border-radius: 999px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: ${n.scrollThumbHover};
    }
  `:t}var qa="agy-prism-l2-fx-canvas",ds=1200,hs=2e6,ps=24,li=class{constructor(e){this.opts=e;if(this.accent=$t(e.accentPreset),this.isDark=e.themeMode==="host"?!document.body.classList.contains("theme-light"):!Et(e.themeMode),this.reducedMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??!1,this.fullMotion=e.motionLevel==="full"&&!this.reducedMotion,this.composerAurora=new Vi({themeMode:e.themeMode,accentPreset:e.accentPreset,motionLevel:e.motionLevel,enabled:e.auroraEnabled??e.enabled}),!e.enabled||e.motionLevel==="off"||this.reducedMotion)return;document.getElementById(qa)?.remove();let i=document.createElement("canvas");i.id=qa,i.setAttribute("aria-hidden","true"),i.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147482380;display:none;",document.body.appendChild(i),this.canvas=i,this.ctx=i.getContext("2d"),this.resize(),this.refreshTargetRects();let a=p=>{let u=performance.now(),f=p.clientX,y=p.clientY,m=this.prevPointerX>-5e3?f-this.prevPointerX:0,v=this.prevPointerY>-5e3?y-this.prevPointerY:0,x=Math.hypot(m,v);if(this.prevPointerX=f,this.prevPointerY=y,this.pointerX=f,this.pointerY=y,this.pointerActive=!0,this.lastActivityMs=u,!(u<this.layoutPauseUntilMs)){if(u-this.lastRectRefreshMs>2600&&(this.lastRectRefreshMs=u,r()),this.fullMotion&&(this.trail.push({x:f,y,ts:u}),this.trail.length>18&&this.trail.shift(),x>7&&this.dust.length<48)){let b=x>24?2:1;for(let k=0;k<b;k++){let S=Math.atan2(v,m)+Math.PI+(Math.random()-.5)*1.4,L=14+Math.random()*28;this.dust.push({x:f+(Math.random()-.5)*6,y:y+(Math.random()-.5)*6,vx:Math.cos(S)*L,vy:Math.sin(S)*L-8,size:1.5+Math.random()*1.6,rot:Math.random()*Math.PI,vrot:(Math.random()-.5)*4,bornMs:u,ttlMs:420+Math.random()*260,useAlt:Math.random()>.45,diamond:Math.random()>.35})}}this.ensureRunning()}},t=()=>{this.pointerActive=!1,this.pointerDown=!1,this.lastActivityMs=performance.now(),this.ensureRunning()},n=p=>{if(p.button!==0)return;let u=performance.now();if(this.pointerX=p.clientX,this.pointerY=p.clientY,this.pointerActive=!0,this.pointerDown=!0,this.lastActivityMs=u,this.fullMotion){this.ripples.length>=6&&this.ripples.shift(),this.ripples.push({x:p.clientX,y:p.clientY,startMs:u,durationMs:660,maxRadius:108});let f=10;for(let y=0;y<f&&this.dust.length<64;y++){let m=Math.PI*2*y/f+(Math.random()-.5)*.3,v=42+Math.random()*64;this.dust.push({x:p.clientX,y:p.clientY,vx:Math.cos(m)*v,vy:Math.sin(m)*v,size:2+Math.random()*1.8,rot:m,vrot:(Math.random()-.5)*6,bornMs:u,ttlMs:460+Math.random()*240,useAlt:y%2===1,diamond:!0})}}this.ensureRunning()},s=()=>{this.pointerDown=!1,this.lastActivityMs=performance.now()},r=()=>{this.rectRefreshTimer!==null&&window.clearTimeout(this.rectRefreshTimer),this.rectRefreshTimer=window.setTimeout(()=>{this.rectRefreshTimer=null,performance.now()>=this.layoutPauseUntilMs&&this.refreshTargetRects()},180)},l=()=>{this.pauseForLayoutShift(420),this.resizeDebounceTimer!==null&&window.clearTimeout(this.resizeDebounceTimer),this.resizeDebounceTimer=window.setTimeout(()=>{this.resizeDebounceTimer=null,this.resize(),this.refreshTargetRects()},220)},c=()=>{document.hidden?this.stopLoop():this.refreshTargetRects()},d=()=>{this.pointerActive=!1,this.pointerDown=!1,this.stopLoop()},h=(p,u,f,y)=>{p.addEventListener(u,f,y),this.disposers.push(()=>p.removeEventListener(u,f,y))};h(window,"pointermove",a,{passive:!0}),h(document,"pointerleave",t,{passive:!0}),h(window,"pointerdown",n,{passive:!0}),h(window,"pointerup",s,{passive:!0}),h(window,"resize",l,{passive:!0}),h(window,"scroll",r,{passive:!0,capture:!0}),h(document,"visibilitychange",c),h(window,"blur",d)}canvas=null;ctx=null;rafId=null;rectRefreshTimer=null;resizeDebounceTimer=null;layoutResumeTimer=null;destroyed=!1;width=0;height=0;dpr=1;lastFrameMs=0;lastRectRefreshMs=0;layoutPauseUntilMs=0;pointerX=-9999;pointerY=-9999;prevPointerX=-9999;prevPointerY=-9999;pointerActive=!1;pointerDown=!1;pointerOpacity=0;lastActivityMs=0;cachedRects=[];ripples=[];trail=[];dust=[];composerAurora;disposers=[];accent;isDark;fullMotion;reducedMotion;pauseForLayoutShift(e=460){if(this.destroyed||(this.composerAurora.pauseForLayoutShift(e),!this.canvas))return;let i=performance.now();this.layoutPauseUntilMs=Math.max(this.layoutPauseUntilMs,i+e),this.ripples=[],this.trail=[],this.dust=[],this.pointerOpacity=0,this.stopLoop(),this.layoutResumeTimer!==null&&window.clearTimeout(this.layoutResumeTimer),this.layoutResumeTimer=window.setTimeout(()=>{this.layoutResumeTimer=null,!(this.destroyed||document.hidden)&&this.refreshTargetRects()},e+40)}triggerPrismBurst(e,i,a=18){if(this.destroyed||!this.canvas||!this.fullMotion)return;let t=performance.now();this.lastActivityMs=t,this.ripples.push({x:e,y:i,startMs:t,durationMs:740,maxRadius:145});for(let n=0;n<a&&this.dust.length<72;n++){let s=-Math.PI*.9+Math.PI*.8*n/Math.max(1,a-1)+(Math.random()-.5)*.25,r=75+Math.random()*115;this.dust.push({x:e,y:i,vx:Math.cos(s)*r,vy:Math.sin(s)*r-35,size:2.4+Math.random()*2.2,rot:Math.random()*Math.PI,vrot:(Math.random()-.5)*7,bornMs:t,ttlMs:560+Math.random()*320,useAlt:n%2===0,diamond:!0})}this.ensureRunning()}setHorizonState(e){this.destroyed||this.composerAurora.setState(e)}setStreamingTps(e){this.destroyed||this.composerAurora.setStreamingTps(e)}resize(){if(!this.canvas||!this.ctx)return;this.width=window.innerWidth,this.height=window.innerHeight;let e=window.devicePixelRatio||1,i=Math.sqrt(hs/Math.max(1,this.width*this.height)),a=Math.max(.75,Math.min(e,1.25,i)),t=Math.max(1,Math.round(this.width*a)),n=Math.max(1,Math.round(this.height*a));this.dpr=a,(this.canvas.width!==t||this.canvas.height!==n)&&(this.canvas.width=t,this.canvas.height=n),this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0)}refreshTargetRects(){if(this.destroyed||!this.canvas)return;this.lastRectRefreshMs=performance.now();let e=window.innerWidth,i=window.innerHeight,a=[".surface-composer-card",'[data-testid="conversation-row-sidebar"]',"pre",'[data-testid="assistant-message"]','[data-testid="user-message"]'].join(","),t=document.querySelectorAll(a),n=[];for(let s=0;s<t.length&&n.length<48;s++){let r=t[s];if(r.closest('[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]'))continue;let l=r.getBoundingClientRect();if(l.width<36||l.height<22||l.bottom<-40||l.top>i+40||l.right<-40||l.left>e+40)continue;let c=r.classList.contains("surface-composer-card")?16:r.tagName==="PRE"?10:8;n.push({x:l.left,y:l.top,w:l.width,h:l.height,r:c})}this.cachedRects=n}ensureRunning(){if(this.destroyed||!this.ctx||!this.canvas||document.hidden||this.rafId!==null||performance.now()<this.layoutPauseUntilMs)return;this.canvas.style.display==="none"&&(this.canvas.style.display="block");let e=i=>{if(this.destroyed||document.hidden||i<this.layoutPauseUntilMs){this.stopLoop();return}if(i-this.lastFrameMs<ps){this.rafId=window.requestAnimationFrame(e);return}this.lastFrameMs=i,this.drawFrame(i)?this.rafId=window.requestAnimationFrame(e):this.stopLoop()};this.rafId=window.requestAnimationFrame(e)}stopLoop(){this.rafId!==null&&(window.cancelAnimationFrame(this.rafId),this.rafId=null),this.ctx&&this.ctx.clearRect(0,0,this.width,this.height),this.canvas&&this.canvas.style.display!=="none"&&(this.canvas.style.display="none")}drawRoundedRectPath(e,i,a,t,n,s){let r=Math.min(s,t/2,n/2);e.beginPath(),e.moveTo(i+r,a),e.lineTo(i+t-r,a),e.quadraticCurveTo(i+t,a,i+t,a+r),e.lineTo(i+t,a+n-r),e.quadraticCurveTo(i+t,a+n,i+t-r,a+n),e.lineTo(i+r,a+n),e.quadraticCurveTo(i,a+n,i,a+n-r),e.lineTo(i,a+r),e.quadraticCurveTo(i,a,i+r,a),e.closePath()}drawFrame(e){let i=this.ctx;if(!i)return!1;i.clearRect(0,0,this.width,this.height);let a=this.pointerActive&&(this.pointerDown||e-this.lastActivityMs<ds)?1:0;if(this.pointerOpacity+=(a-this.pointerOpacity)*(a>this.pointerOpacity?.3:.14),this.pointerOpacity<.008&&(this.pointerOpacity=0),this.fullMotion&&this.pointerOpacity>.02){let c=Math.max(0,Math.floor((this.pointerX-148)/26)*26),d=Math.min(this.width,Math.ceil((this.pointerX+148)/26)*26),h=Math.max(0,Math.floor((this.pointerY-148)/26)*26),p=Math.min(this.height,Math.ceil((this.pointerY+148)/26)*26),u=this.isDark?.19:.15;for(let f=c;f<=d;f+=26)for(let y=h;y<=p;y+=26){let m=Math.hypot(f-this.pointerX,y-this.pointerY);if(m>=148)continue;let v=1-m/148,x=v*v*u*this.pointerOpacity;x<.006||(i.fillStyle=`rgba(${this.accent.rgb}, ${x.toFixed(3)})`,i.beginPath(),i.arc(f,y,1.15+v*.72,0,Math.PI*2),i.fill())}}if(this.pointerOpacity>.02&&this.cachedRects.length>0)for(let c=0;c<this.cachedRects.length;c++){let d=this.cachedRects[c],h=Math.max(d.x,Math.min(this.pointerX,d.x+d.w)),p=Math.max(d.y,Math.min(this.pointerY,d.y+d.h)),u=Math.hypot(this.pointerX-h,this.pointerY-p);if(u>112)continue;let f=(1-u/112)*this.pointerOpacity;if(i.save(),this.drawRoundedRectPath(i,d.x+.5,d.y+.5,d.w-1,d.h-1,d.r),u<=2&&this.fullMotion){let x=i.createRadialGradient(this.pointerX,this.pointerY,2,this.pointerX,this.pointerY,130);x.addColorStop(0,`rgba(${this.accent.rgb}, ${(this.isDark?.065:.045)*f})`),x.addColorStop(1,"rgba(0,0,0,0)"),i.fillStyle=x,i.fill()}let y=i.createRadialGradient(this.pointerX,this.pointerY,4,this.pointerX,this.pointerY,170),m=(this.isDark?.62:.46)*f,v=(this.isDark?.28:.2)*f;y.addColorStop(0,`rgba(${this.accent.rgb}, ${m.toFixed(3)})`),y.addColorStop(.5,`rgba(${this.accent.rgb2}, ${v.toFixed(3)})`),y.addColorStop(1,"rgba(0, 0, 0, 0)"),i.lineWidth=1.25,i.strokeStyle=y,i.stroke(),i.restore()}let t=!1;if(this.fullMotion&&this.trail.length>1){let r=e-190;for(;this.trail.length>0&&this.trail[0].ts<r;)this.trail.shift();if(this.trail.length>1){t=!0,i.save(),i.lineCap="round",i.lineJoin="round";for(let l=1;l<this.trail.length;l++){let c=this.trail[l-1],d=this.trail[l],h=Math.max(0,1-(e-d.ts)/190),p=l/this.trail.length,u=h*p*(this.isDark?.42:.3);u<.01||(i.strokeStyle=l%2===0?`rgba(${this.accent.rgb}, ${u.toFixed(3)})`:`rgba(${this.accent.rgb2}, ${u.toFixed(3)})`,i.lineWidth=.6+p*2.4,i.beginPath(),i.moveTo(c.x,c.y),i.lineTo(d.x,d.y),i.stroke())}i.restore()}}this.pointerDown&&this.pointerActive&&this.fullMotion&&(i.save(),i.translate(this.pointerX,this.pointerY),i.rotate(e*.0045),i.strokeStyle=`rgba(${this.accent.rgb}, ${this.isDark?.55:.42})`,i.lineWidth=1.4,i.setLineDash([7,5]),i.beginPath(),i.arc(0,0,16,0,Math.PI*2),i.stroke(),i.restore());let n=!1;if(this.dust.length>0){let r=[];for(let l of this.dust){let c=e-l.bornMs;if(c>=l.ttlMs)continue;r.push(l),n=!0;let d=c/l.ttlMs,h=.016;l.x+=l.vx*h,l.y+=l.vy*h,l.vx*=.94,l.vy*=.94,l.rot+=l.vrot*h;let p=(1-d)*(1-d)*(this.isDark?.62:.48),u=l.useAlt?this.accent.rgb2:this.accent.rgb;if(i.save(),i.translate(l.x,l.y),i.rotate(l.rot),i.fillStyle=`rgba(${u}, ${p.toFixed(3)})`,l.diamond){let f=l.size*(1-d*.35);i.beginPath(),i.moveTo(0,-f*1.4),i.lineTo(f*.65,0),i.lineTo(0,f*1.4),i.lineTo(-f*.65,0),i.closePath(),i.fill()}else i.beginPath(),i.arc(0,0,l.size*(1-d*.4),0,Math.PI*2),i.fill();i.restore()}this.dust=r}let s=!1;if(this.ripples.length>0){let r=[];for(let l of this.ripples){let c=e-l.startMs;if(c>=l.durationMs)continue;r.push(l),s=!0;let d=c/l.durationMs,p=6+(1-Math.pow(1-d,3))*l.maxRadius,u=(1-d)*(1-d)*(this.isDark?.48:.36);i.save(),i.beginPath(),i.arc(l.x,l.y,p,0,Math.PI*2),i.lineWidth=1.6-d*.8,i.strokeStyle=`rgba(${this.accent.rgb}, ${u.toFixed(3)})`,i.stroke(),d<.72&&(i.beginPath(),i.arc(l.x,l.y,p*.6,0,Math.PI*2),i.lineWidth=.9,i.strokeStyle=`rgba(${this.accent.rgb2}, ${(u*.72).toFixed(3)})`,i.stroke()),i.restore()}this.ripples=r}return this.pointerOpacity>.008||this.pointerDown||t||n||s}destroy(){for(this.destroyed=!0,this.composerAurora.destroy(),this.stopLoop(),this.rectRefreshTimer!==null&&(window.clearTimeout(this.rectRefreshTimer),this.rectRefreshTimer=null),this.resizeDebounceTimer!==null&&(window.clearTimeout(this.resizeDebounceTimer),this.resizeDebounceTimer=null),this.layoutResumeTimer!==null&&(window.clearTimeout(this.layoutResumeTimer),this.layoutResumeTimer=null);this.disposers.length>0;)try{this.disposers.pop()?.()}catch{}this.canvas?.remove(),this.canvas=null,this.ctx=null}};var hi="agy-prism-l2-toast",us=3,ms=44,fs=10,tt=16,bs=520,Ya=220;function ci(o,e,i){return Math.max(e,Math.min(i,o))}function gs(o){return o.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function vs(o){let e=o.trim();return/(未生效|失败|未定位|无法|错误|异常|未替换)/.test(e)?"warning":/(正在.*(?:生成|压缩|处理)|请稍候|…$|\.\.\.$)/.test(e)?"loading":/(已更新标题|已锁定|已解锁|已应用|已置顶|已取消置顶|已添加星标|已归档|已复制|已提交|已打开|已显示|已发送|已触发)/.test(e)?"success":"info"}function ys(o){let e=o.trim();return/^(正在使用 AI 生成标题|AI 已更新标题|AI 起名未生效)/.test(e)?"auto-title":/^(已切换自动标题锁|已锁定自动标题|已解锁自动标题)/.test(e)?"auto-title-lock":e.includes("\u538B\u7F29")||/^(未定位到主对话输入框|输入框已有草稿)/.test(e)?"composer-action":null}function xs(o,e){return e==="loading"?12e3:e==="warning"?4200:e==="success"&&o.trim().length>18?3800:2800}function ws(o){let e=Math.max(320,Math.round(o.viewportWidth||1024)),i=o.headerBottom!==null&&Number.isFinite(o.headerBottom)&&o.headerBottom>=24&&o.headerBottom<=80?o.headerBottom:ms,a=Math.round(ci(i+fs,44,88)),t=Math.max(Ya,Math.min(bs,e-tt*2)),n=t,s=e/2,r=o.composerRect;if(r&&r.width>=200&&r.height>=20&&r.right>tt&&r.left<e-tt){let p=ci(r.left,tt,Math.max(tt,e-tt)),u=ci(r.right,p,Math.max(p,e-tt)),f=u-p;f>=260&&(n=Math.max(Ya,Math.min(t,Math.round(f-tt))),s=(p+u)/2)}let l=n/2,c=Math.min(e/2,tt+l),d=Math.max(e/2,e-tt-l),h=Math.round(ci(s,c,d));return{top:a,left:h,maxWidth:n}}function ks(){let o=window.innerWidth||1024,e=Math.min(240,o*.35),i=document.querySelectorAll('header, [role="banner"], [data-testid*="header"], [data-testid*="topbar"], [data-testid*="titlebar"]'),a=null;for(let t of i){let n=t.getBoundingClientRect();n.width<e||n.height<26||n.height>72||n.top<-4||n.top>16||n.bottom<28||n.bottom>80||(a===null||n.bottom>a)&&(a=n.bottom)}return a}var di;function Ms(){if(di!==void 0)return di;if(typeof window>"u"||!window.CSS?.supports?.("transition-behavior","allow-discrete")||!document.body)return!1;let o=document.createElement("div");return o.style.cssText="transition: display 1s allow-discrete !important; display: block;",document.body.appendChild(o),getComputedStyle(o).display,o.style.display="none",di=getComputedStyle(o).display==="block",o.remove(),di}function $s(){return!!(typeof window<"u"&&window.CSS?.supports?.("overlay","auto")&&Ms())}function Ss(){return typeof HTMLElement<"u"&&Object.hasOwn(HTMLElement.prototype,"popover")}function Ki(o,e,i){let a=$t(e),t=o?"rgba(17, 21, 31, 0.94)":"rgba(255, 255, 255, 0.96)",n=o?"#edf2f7":"#0f172a",s=o?"rgba(203, 213, 225, 0.72)":"rgba(51, 65, 85, 0.68)",r=o?`rgba(${a.rgb}, 0.34)`:`rgba(${a.rgb}, 0.30)`,l=o?"rgba(45, 212, 191, 0.42)":"rgba(13, 148, 136, 0.34)",c=o?"rgba(251, 146, 60, 0.48)":"rgba(234, 88, 12, 0.36)",d=o?"0 14px 34px rgba(0, 0, 0, 0.52), 0 2px 8px rgba(0, 0, 0, 0.32)":"0 12px 30px rgba(15, 23, 42, 0.14), 0 2px 8px rgba(15, 23, 42, 0.06)",h=o?"rgba(255, 255, 255, 0.10)":"rgba(15, 23, 42, 0.08)",p=i?"100ms":"220ms";return`
    *, *::before, *::after { box-sizing: border-box; }

    .sr-only {
      position: fixed;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
      pointer-events: none;
    }

    @supports not selector(:popover-open) {
      .toast-stack[popover]:not(.\\:popover-open) {
        display: none;
      }
    }

    .toast-stack {
      display: none;
      position: fixed;
      inset: auto;
      top: var(--toast-top, 54px);
      left: var(--toast-left, 50%);
      transform: translateX(-50%);
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
      color: ${n};
      overflow: visible;
      pointer-events: none;
      width: max-content;
      max-width: var(--toast-max-w, min(520px, calc(100vw - 32px)));
      z-index: 2147483620;
      opacity: 0;
      transition-property: opacity, display, overlay;
      transition-duration: ${p};
      transition-timing-function: ease-out;
      transition-behavior: allow-discrete;
    }

    .toast-stack:is(:popover-open, .\\:popover-open) {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }

    .toast-stack:is(:popover-open, .\\:popover-open):where(:not([data-closing])) {
      opacity: 1;
    }

    @starting-style {
      .toast-stack:is(:popover-open, .\\:popover-open):where(:not([data-closing])) {
        opacity: 0;
      }
    }

    .toast-item {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      max-width: 100%;
      padding: 7px 10px 7px 13px;
      border-radius: 999px;
      background: ${t};
      color: ${n};
      border: 1px solid ${r};
      box-shadow: ${d};
      backdrop-filter: blur(12px);
      font: 560 12.5px/1.4 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", "Microsoft YaHei", sans-serif;
      letter-spacing: 0.01em;
      opacity: 1;
      translate: 0 0;
      transition-property: opacity, translate;
      transition-duration: ${p};
      transition-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
    }

    @media (prefers-reduced-motion: no-preference) {
      @starting-style {
        .toast-item {
          opacity: 0;
          translate: 0 -8px;
        }
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .toast-stack,
      .toast-item {
        transition-duration: 100ms;
      }
      @starting-style {
        .toast-item {
          opacity: 0;
        }
      }
    }

    .toast-stack[data-motion="off"] .toast-item {
      translate: 0 0;
      transition-duration: 100ms;
    }

    .toast-item[data-closing="1"] {
      opacity: 0;
      translate: 0 -6px;
      pointer-events: none;
    }

    .toast-item[data-tone="success"] {
      border-color: ${l};
    }

    .toast-item[data-tone="warning"] {
      border-color: ${c};
    }

    .toast-icon {
      flex: 0 0 auto;
      display: inline-grid;
      place-items: center;
      width: 16px;
      height: 16px;
      color: ${a.hex};
      font-size: 12px;
      line-height: 1;
    }

    .toast-item[data-tone="success"] .toast-icon {
      color: ${o?"#2dd4bf":"#0d9488"};
    }

    .toast-item[data-tone="warning"] .toast-icon {
      color: ${o?"#fb923c":"#ea580c"};
    }

    .toast-spinner {
      width: 12px;
      height: 12px;
      border-radius: 999px;
      border: 1.8px solid ${o?`rgba(${a.rgb}, 0.28)`:`rgba(${a.rgb}, 0.24)`};
      border-top-color: ${a.hex};
      animation: prismToastSpin 760ms linear infinite;
    }

    @keyframes prismToastSpin {
      to { transform: rotate(360deg); }
    }

    @media (prefers-reduced-motion: reduce) {
      .toast-spinner { animation: none; }
    }

    .toast-stack[data-motion="off"] .toast-spinner {
      animation: none;
    }

    .toast-msg {
      min-width: 0;
      overflow-wrap: anywhere;
      word-break: break-word;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .toast-close {
      flex: 0 0 auto;
      appearance: none;
      border: 0;
      background: transparent;
      color: ${s};
      width: 20px;
      height: 20px;
      border-radius: 999px;
      display: inline-grid;
      place-items: center;
      font-size: 13px;
      line-height: 1;
      cursor: pointer;
      padding: 0;
      transition: background-color 140ms ease, color 140ms ease;
    }

    .toast-close:hover,
    .toast-close:focus-visible {
      background: ${h};
      color: ${n};
      outline: none;
    }

    .toast-close:focus-visible {
      box-shadow: 0 0 0 2px ${a.hex};
    }
  `}var pi=class{opts;host=null;shadow=null;styleEl=null;stackEl=null;liveEl=null;entries=[];seq=1;stackOpen=!1;lastDark=null;nativePopover=Ss();onResize=()=>this.syncPosition();constructor(e){this.opts=e,typeof window<"u"&&window.addEventListener("resize",this.onResize,{passive:!0})}ensureMounted(){let e=this.opts.isDark();if(this.host&&this.host.isConnected&&this.stackEl&&this.styleEl){this.lastDark!==e&&(this.lastDark=e,this.styleEl.textContent=Ki(e,this.opts.accentPreset,this.opts.motionLevel==="off"));return}for(let l of document.querySelectorAll(`#${hi}`))l.remove();let i=document.createElement("div");i.id=hi,i.style.cssText="position:fixed;inset:0;width:0;height:0;pointer-events:none;z-index:2147483620;";let a=i.attachShadow({mode:"open"}),t=document.createElement("style");this.lastDark=e,t.textContent=Ki(e,this.opts.accentPreset,this.opts.motionLevel==="off");let n=document.createElement("p");n.className="sr-only",n.textContent="Prism \u901A\u77E5\u64AD\u62A5";let s=document.createElement("div");s.className="sr-only",s.setAttribute("aria-live","polite"),s.setAttribute("aria-atomic","true");let r=document.createElement("div");r.className="toast-stack",r.setAttribute("role","region"),r.setAttribute("aria-label","Prism \u901A\u77E5"),this.opts.motionLevel==="off"&&r.setAttribute("data-motion","off"),this.nativePopover&&r.setAttribute("popover","manual"),a.append(t,n,s,r),document.body.appendChild(i),this.host=i,this.shadow=a,this.styleEl=t,this.stackEl=r,this.liveEl=s}syncPosition(){if(!this.stackEl)return;let e=this.opts.getComposerEl(),i=e&&e.isConnected?e.getBoundingClientRect():null,a=ws({composerRect:i,headerBottom:ks(),viewportWidth:window.innerWidth||1024});this.stackEl.style.setProperty("--toast-top",`${a.top}px`),this.stackEl.style.setProperty("--toast-left",`${a.left}px`),this.stackEl.style.setProperty("--toast-max-w",`${a.maxWidth}px`)}refreshTheme(e){if(!this.styleEl)return;let i=typeof e=="boolean"?e:this.opts.isDark();this.lastDark=i,this.styleEl.textContent=Ki(i,this.opts.accentPreset,this.opts.motionLevel==="off")}openStack(){if(!(!this.stackEl||this.stackOpen)){if(this.stackEl.removeAttribute("data-closing"),this.syncPosition(),this.nativePopover&&typeof this.stackEl.showPopover=="function")try{this.stackEl.showPopover()}catch{this.stackEl.classList.add(":popover-open")}else this.stackEl.classList.add(":popover-open");this.stackOpen=!0}}closeStackIfEmpty(){if(!this.stackEl||!this.stackOpen||this.entries.length>0)return;let e=this.stackEl;if(this.stackOpen=!1,this.nativePopover&&typeof e.hidePopover=="function"){if(!$s()){e.setAttribute("data-closing","");let i=typeof e.getAnimations=="function"?e.getAnimations({subtree:!0}):[];(i.length>0?Promise.race([Promise.allSettled(i.map(a=>a.finished)),new Promise(a=>window.setTimeout(a,260))]):Promise.resolve()).then(()=>{if(!(this.entries.length>0||!e.hasAttribute("data-closing"))){e.removeAttribute("data-closing");try{e.hidePopover()}catch{e.classList.remove(":popover-open")}}});return}try{e.hidePopover()}catch{e.classList.remove(":popover-open")}}else e.classList.remove(":popover-open")}announce(e){let i=document;if(typeof i.ariaNotify=="function")try{i.ariaNotify(e,{priority:"normal"});return}catch{}this.liveEl&&(this.liveEl.textContent="",window.setTimeout(()=>{this.liveEl&&(this.liveEl.textContent=e)},20))}renderIconMarkup(e){return e==="loading"?'<span class="toast-spinner" aria-hidden="true"></span>':e==="warning"?'<span aria-hidden="true">!</span>':'<span aria-hidden="true">\u2726</span>'}armTimer(e,i){e.timer!==null&&(window.clearTimeout(e.timer),e.timer=null),e.remainingMs=Math.max(800,i),e.startedAtMs=Date.now(),!(e.paused||e.closing)&&(e.timer=window.setTimeout(()=>{e.timer=null,this.dismiss(e.id,!1)},e.remainingMs))}pauseEntry(e){if(!(e.paused||e.closing)&&(e.paused=!0,e.timer!==null)){window.clearTimeout(e.timer),e.timer=null;let i=Date.now()-e.startedAtMs;e.remainingMs=Math.max(1200,e.remainingMs-i)}}resumeEntry(e){!e.paused||e.closing||this.shadow&&e.el.contains(this.shadow.activeElement)||(e.paused=!1,this.armTimer(e,e.remainingMs))}dismiss(e,i){let a=this.entries.findIndex(r=>r.id===e);if(a===-1)return;let t=this.entries[a];if(t.closing)return;t.closing=!0,t.timer!==null&&(window.clearTimeout(t.timer),t.timer=null);let n=!!(this.shadow&&t.el.contains(this.shadow.activeElement));if(this.entries.splice(a,1),i&&n){let l=(this.entries[a]||this.entries[a-1])?.el.querySelector(".toast-close");l?l.focus():t.previousFocus&&t.previousFocus.isConnected&&t.previousFocus.focus()}t.el.setAttribute("data-closing","1");let s=this.opts.motionLevel==="off"?90:190;window.setTimeout(()=>{t.el.remove(),this.closeStackIfEmpty()},s)}show(e){let i=e.trim();if(!i||(this.ensureMounted(),!this.stackEl))return;this.syncPosition();let a=vs(i),t=ys(i),n=xs(i,a),s=t?this.entries.find(h=>!h.closing&&h.groupKey===t):void 0;if(s){s.message=i,s.tone=a,s.el.setAttribute("data-tone",a);let h=s.el.querySelector(".toast-icon"),p=s.el.querySelector(".toast-msg");h&&(h.innerHTML=this.renderIconMarkup(a)),p&&(p.textContent=i),this.openStack(),this.armTimer(s,n),this.announce(i);return}for(;this.entries.length>=us;){let h=this.entries[0];if(!h)break;this.dismiss(h.id,!1)}let r=this.seq++,l=document.activeElement instanceof HTMLElement?document.activeElement:null,c=document.createElement("div");c.className="toast-item",c.setAttribute("data-tone",a),c.innerHTML=`
      <span class="toast-icon">${this.renderIconMarkup(a)}</span>
      <span class="toast-msg">${gs(i)}</span>
      <button type="button" class="toast-close" aria-label="\u5173\u95ED\u901A\u77E5" title="\u5173\u95ED">\xD7</button>
    `;let d={id:r,groupKey:t,message:i,tone:a,el:c,timer:null,remainingMs:n,startedAtMs:Date.now(),paused:!1,closing:!1,previousFocus:l};c.addEventListener("pointerenter",()=>this.pauseEntry(d)),c.addEventListener("pointerleave",()=>this.resumeEntry(d)),c.addEventListener("focusin",()=>this.pauseEntry(d)),c.addEventListener("focusout",()=>{window.setTimeout(()=>this.resumeEntry(d),0)}),c.querySelector(".toast-close")?.addEventListener("click",h=>{h.stopPropagation(),this.dismiss(d.id,!0)}),this.entries.push(d),this.stackEl.appendChild(c),this.openStack(),this.armTimer(d,n),this.announce(i)}destroy(){typeof window<"u"&&window.removeEventListener("resize",this.onResize);for(let e of this.entries)e.timer!==null&&window.clearTimeout(e.timer),e.el.remove();this.entries=[],this.stackOpen=!1,this.host?.remove(),this.host=null,this.shadow=null,this.styleEl=null,this.stackEl=null,this.liveEl=null}};var Ts=[{id:"gemini-3.8-flash",label:"Gemini 3.8 Flash",desc:"\u6781\u901F\u4F4E\u5F00\u9500\uFF08\u63A8\u8350\u9ED8\u8BA4\uFF09",supportedEfforts:["low","medium","high"]},{id:"gemini-4-hydrogen",label:"Gemini 4 Hydrogen",desc:"\u8F7B\u5FEB\u65B0\u4E00\u4EE3\u6A21\u578B",supportedEfforts:["low","medium","high","xhigh"]},{id:"gemini-4-argon",label:"Gemini 4 Argon",desc:"\u51C6\u786E\u5EA6\u4E0E\u901F\u5EA6\u5747\u8861",supportedEfforts:["low","medium","high"]},{id:"gemini-4-carbon",label:"Gemini 4 Carbon",desc:"\u590D\u6742\u591A\u8F6E\u8BED\u5883\u7406\u89E3\u66F4\u7A33",supportedEfforts:["low","medium","high"]},{id:"gemini-4-neon",label:"Gemini 4 Neon",desc:"\u65D7\u8230\u7EA7\u6807\u9898\u63D0\u70BC\u8D28\u91CF",supportedEfforts:["low","medium","high","xhigh"]},{id:"claude-sonnet-5-5",label:"Claude Sonnet 5.5",desc:"\u4E2D\u6587\u4E0E\u6280\u672F\u6587\u6848\u7EC6\u817B\u51C6\u786E",supportedEfforts:["low","medium","high"]},{id:"claude-opus-5-5",label:"Claude Opus 5.5",desc:"\u9876\u7EA7\u8BED\u4E49\u603B\u7ED3\u80FD\u529B",supportedEfforts:["low","medium","high"]},{id:"gpt-oss-120b",label:"GPT-OSS 120B",desc:"\u5F00\u6E90\u5927\u53C2\u6570\u6A21\u578B\uFF08\u56FA\u5B9A Medium\uFF09",supportedEfforts:["medium"]}],Gn=["\u8BF7\u6309\u7167\u4EE5\u4E0B\u9ED8\u8BA4\u89C4\u8303\u4E3A\u5F53\u524D\u4F1A\u8BDD\u63D0\u70BC\u7B80\u660E\u3001\u7A33\u5B9A\u7684\u4FA7\u8FB9\u680F\u6807\u9898\uFF1A","1. \u7EDF\u4E00\u683C\u5F0F\uFF1A<\u7C7B\u522Bemoji> <\u6838\u5FC3\u5BF9\u8C61>\uFF5C<\u6301\u7EED\u76EE\u6807>","   - \u7C7B\u522B emoji \u53EA\u80FD\u4ECE\u4EE5\u4E0B 8 \u4E2A\u4E2D\u4EFB\u9009\u5176\u4E00\uFF0C\u540E\u63A5 1 \u4E2A\u534A\u89D2\u7A7A\u683C\uFF1A","     \u{1F3AC} \u5185\u5BB9\u5236\u4F5C\uFF08\u89C6\u9891/\u811A\u672C/\u526A\u8F91/\u53D1\u5E03\uFF09","     \u{1F9E9} \u5DE5\u5177\u5F00\u53D1\uFF08\u4EE3\u7801/\u529F\u80FD/\u63D2\u4EF6/Bug \u4FEE\u590D/\u811A\u672C\uFF09","     \u{1F50E} \u5BF9\u6BD4\u8C03\u7814\uFF08\u6A21\u578B\u5BF9\u6BD4/\u7ADE\u54C1\u5206\u6790/\u8D44\u6599\u6392\u67E5\uFF09","     \u{1F3A8} \u9875\u9762\u8BBE\u8BA1\uFF08\u5E03\u5C40/UI \u7F8E\u5316/\u52A8\u6548/\u6837\u5F0F\u8FD8\u539F\uFF09","     \u{1F4DD} \u65B9\u6CD5\u6574\u7406\uFF08\u6587\u6863/\u62A5\u544A/\u65B9\u6848/PPT/\u89C4\u8303\u6574\u7406\uFF09","     \u{1F4C5} \u65E5\u7A0B\u5B89\u6392\uFF08\u4F1A\u8BAE/\u65E5\u7A0B/\u63D0\u9192/\u5F85\u529E\uFF09","     \u2699\uFE0F \u73AF\u5883\u914D\u7F6E\uFF08\u5B89\u88C5/\u90E8\u7F72/\u6743\u9650/\u8FDE\u63A5\u914D\u7F6E\uFF09","     \u{1F4AC} \u4E00\u822C\u8BA8\u8BBA\uFF08\u660E\u786E\u4E3B\u9898\u4F46\u4E0D\u5C5E\u4E8E\u4E0A\u8FF0\u7C7B\u522B\uFF09","   - \u5FC5\u987B\u5305\u542B\u4E14\u4EC5\u5305\u542B 1 \u4E2A\u5168\u89D2\u7AD6\u7EBF\u300C\uFF5C\u300D\uFF0C\u5DE6\u53F3\u5747\u4E0D\u53EF\u4E3A\u7A7A\u4E14\u7AD6\u7EBF\u4E24\u4FA7\u4E0D\u52A0\u7A7A\u683C\u3002","   - \u5BF9\u8C61\u5728\u524D\uFF08\u5199\u5177\u4F53\u6A21\u5757\u3001\u4EA7\u54C1\u3001\u5DE5\u5177\u6216\u4E3B\u9898\u540D\uFF0C\u4E0D\u4EE5\u201C\u4F18\u5316/\u5236\u4F5C/\u4FEE\u590D\u201D\u7B49\u52A8\u8BCD\u5F00\u5934\uFF09\uFF1B\u76EE\u6807\u5728\u540E\uFF08\u7B80\u77ED\u81EA\u7136\u77ED\u8BED\uFF0C\u8868\u8FBE\u6301\u7EED\u4E3B\u7EBF\u76EE\u6807\uFF0C\u4E0D\u5806\u53E0\u4E34\u65F6\u6D4B\u8BD5\u6216\u63D0\u4EA4\u6B65\u9AA4\uFF09\u3002","   - \u603B\u957F\u5EA6\u63A7\u5236\u5728 8~36 \u5B57\u7B26\uFF08\u6700\u957F\u4E0D\u8D85\u8FC7 48 \u5B57\u7B26\uFF09\uFF0C\u8BED\u8A00\u8DDF\u968F\u7528\u6237\u8FD1\u671F\u4E3B\u8981\u4EA4\u6D41\u8BED\u8A00\uFF0C\u4E13\u4E1A\u672F\u8BED\u4FDD\u7559\u539F\u6587\u3002","2. \u4E3B\u7EBF\u7A33\u5B9A\u6027\uFF1A",'   - \u4EC5\u5F53\u5F53\u524D\u6807\u9898\u4E3A\u7A7A\u3001\u4E0D\u7B26\u5408\u89C4\u8303\u3001\u6216\u7528\u6237\u660E\u786E\u8F6C\u5411\u65B0\u4E3B\u7EBF\u65F6\u624D\u8FD4\u56DE action="rename"\uFF1B','   - \u82E5\u5F53\u524D\u6807\u9898\u5DF2\u7ECF\u7B26\u5408\u89C4\u8303\u4E14\u4E3B\u7EBF\u4ECD\u7136\u51C6\u786E\uFF0C\u5FC5\u987B\u8FD4\u56DE action="keep" \u5E76\u539F\u6837\u4FDD\u7559\u65E7\u6807\u9898\uFF1B','   - \u82E5\u5BF9\u8BDD\u4EC5\u542B\u95EE\u5019\u3001\u786E\u8BA4\u6216\u4FE1\u606F\u4E0D\u8DB3\uFF0C\u8FD4\u56DE action="keep"\u3002',"3. \u907F\u91CD\u4E0E\u5B89\u5168\uFF1A","   - \u907F\u514D\u4E0E\u540C\u9879\u76EE\u5DF2\u6709\u6807\u9898\u5B8C\u5168\u91CD\u540D\uFF0C\u4F18\u5148\u7528\u6709\u4F9D\u636E\u7684\u6A21\u5757\u540D\u6216\u76EE\u6807\u5DEE\u5F02\u533A\u5206\uFF1B","   - \u4E25\u7981\u5305\u542B\u7EDD\u5BF9\u8DEF\u5F84\u3001URL\u3001\u5BC6\u94A5\u3001Token\u3001\u90AE\u7BB1\u3001\u624B\u673A\u53F7\u6216\u6362\u884C\u7B26\u3002"].join(`
`),Va=["low","medium","high","xhigh"];function ja(o,e){let i=(o||"gemini-3.8-flash").trim(),a=/^(.*?)-(low|medium|high|xhigh)$/i.exec(i),t=(a?a[1]:i).toLowerCase(),n=Ts.find(r=>r.id===t),s=e;if(n&&!n.supportedEfforts.includes(e)){let r=Va.indexOf(e),l=n.supportedEfforts[0],c=99;for(let d of n.supportedEfforts){let h=Math.abs(Va.indexOf(d)-r);h<c&&(c=h,l=d)}s=l}if(n){let r=`${n.id}-${s}`,l=s==="xhigh"?"XHigh":s[0].toUpperCase()+s.slice(1);return{cliModel:r,effectiveEffort:s,displayLabel:`${n.label} (${l})`,preset:n}}return{cliModel:i,effectiveEffort:s,displayLabel:`${i} (${s})`}}var It=["prism-sprite","quantum-fox","astro-owl","crystal-slime","nebula-cat","cyber-shiba","aurora-dragon","star-bunny"],Cs=3,gi="agy-prism-l2-mascot-host",Ji="agy-prism-l2-mascot-chat",Ja="agy-prism-mascot-dock-side",ui=264,Xa=316,ut=68,ke=58,Zi=34,Qi=30,ea=['[data-testid="user-message"]','[data-testid="assistant-message"]','[data-testid="agent-response"]','[data-testid*="message"]','[data-testid*="response"]','[role="log"]','[role="feed"]',"article",".prose",".markdown-body"].join(", "),bi="table, thead, tbody, tfoot, tr, td, th, pre, blockquote, article, .prose, .markdown-body",eo=new Set(["TABLE","THEAD","TBODY","TFOOT","TR","TD","TH","PRE","BLOCKQUOTE","ARTICLE"]),ta=["button","a[href]","input","select","textarea","summary",'[role="button"]','[role="menuitem"]','[role="tab"]','[role="option"]','[role="checkbox"]','[role="switch"]','[contenteditable="true"]'].join(", ");function Ue(o,e="ui",i=15){let a=n=>`pm-${e}-${o}-${n}`,t={brand:`
      <defs>
        <linearGradient id="${a("a")}" x1="2" y1="2" x2="18" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="52%" stop-color="#818cf8"/>
          <stop offset="100%" stop-color="#34d399"/>
        </linearGradient>
      </defs>
      <path d="M10 2.2L17.4 15.6H2.6L10 2.2Z" fill="url(#${a("a")})" fill-opacity="0.22" stroke="url(#${a("a")})" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M10 2.6V15.4" stroke="url(#${a("a")})" stroke-width="1.2" stroke-opacity="0.72"/>
      <path d="M13.6 9.3L18.2 7.5M14.8 11.7L18.5 12.1" stroke="#38bdf8" stroke-width="1.25" stroke-linecap="round"/>
      <circle cx="10" cy="10.4" r="1.45" fill="#ffffff" stroke="url(#${a("a")})" stroke-width="1.1"/>
    `,summary:`
      <defs>
        <linearGradient id="${a("a")}" x1="2" y1="2" x2="18" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0ea5e9"/>
          <stop offset="100%" stop-color="#6366f1"/>
        </linearGradient>
        <linearGradient id="${a("b")}" x1="4" y1="14" x2="16" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#818cf8"/>
        </linearGradient>
      </defs>
      <rect x="2.6" y="2.6" width="14.8" height="14.8" rx="4" fill="url(#${a("a")})" fill-opacity="0.13" stroke="url(#${a("a")})" stroke-width="1.4"/>
      <path d="M5.6 7.3L6.9 8.6L9.4 5.9" stroke="#0284c7" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M11.1 7.3H14.5" stroke="url(#${a("a")})" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="6.7" cy="11.1" r="1.1" fill="#6366f1"/>
      <path d="M9.6 11.1H14.5" stroke="url(#${a("a")})" stroke-width="1.45" stroke-linecap="round" stroke-opacity="0.78"/>
      <rect x="5.3" y="13.7" width="9.4" height="1.9" rx="0.95" fill="url(#${a("b")})" fill-opacity="0.24"/>
      <rect x="5.3" y="13.7" width="6.5" height="1.9" rx="0.95" fill="url(#${a("b")})"/>
    `,usage:`
      <defs>
        <linearGradient id="${a("a")}" x1="4" y1="17" x2="4" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#0ea5e9"/>
        </linearGradient>
        <linearGradient id="${a("b")}" x1="10" y1="17" x2="10" y2="7.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#818cf8" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#6366f1"/>
        </linearGradient>
        <linearGradient id="${a("c")}" x1="15.5" y1="17" x2="15.5" y2="5.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#34d399" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#10b981"/>
        </linearGradient>
        <linearGradient id="${a("d")}" x1="3" y1="9" x2="17" y2="3.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="55%" stop-color="#8b5cf6"/>
          <stop offset="100%" stop-color="#10b981"/>
        </linearGradient>
      </defs>
      <rect x="3" y="11.2" width="3.2" height="5.6" rx="1.2" fill="url(#${a("a")})"/>
      <rect x="8.4" y="8.8" width="3.2" height="8" rx="1.2" fill="url(#${a("b")})"/>
      <rect x="13.8" y="6.6" width="3.2" height="10.2" rx="1.2" fill="url(#${a("c")})"/>
      <path d="M3.6 8.6C6.4 8.2 8.2 5.9 10.6 5.5C12.7 5.2 14.3 4.4 16.1 3.3" stroke="url(#${a("d")})" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="16.2" cy="3.3" r="1.55" fill="#10b981"/>
      <circle cx="16.2" cy="3.3" r="0.6" fill="#ffffff"/>
    `,cheer:`
      <defs>
        <linearGradient id="${a("a")}" x1="3" y1="3" x2="16" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fbbf24"/>
          <stop offset="55%" stop-color="#fb7185"/>
          <stop offset="100%" stop-color="#a855f7"/>
        </linearGradient>
      </defs>
      <path d="M9.4 2.5L11.1 7.2L15.8 8.9L11.1 10.6L9.4 15.3L7.7 10.6L3 8.9L7.7 7.2L9.4 2.5Z" fill="url(#${a("a")})" fill-opacity="0.26" stroke="url(#${a("a")})" stroke-width="1.35" stroke-linejoin="round"/>
      <path d="M15.3 12.2L16.1 14.1L18 14.9L16.1 15.7L15.3 17.6L14.5 15.7L12.6 14.9L14.5 14.1L15.3 12.2Z" fill="#f59e0b"/>
      <circle cx="15.4" cy="4.4" r="1.05" fill="#fb7185"/>
    `,feed:`
      <defs>
        <linearGradient id="${a("a")}" x1="3" y1="4" x2="17" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fb923c"/>
          <stop offset="100%" stop-color="#f43f5e"/>
        </linearGradient>
      </defs>
      <path d="M5.2 6.2L3 4.6L4.6 9.2M14.8 13.8L17 15.4L15.4 10.8" stroke="url(#${a("a")})" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="6" y="6" width="8" height="8" rx="3.4" transform="rotate(-45 10 10)" fill="url(#${a("a")})" fill-opacity="0.22" stroke="url(#${a("a")})" stroke-width="1.45"/>
      <path d="M8.7 8.4C9.4 7.8 10.5 7.8 11.2 8.4" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>
    `,play:`
      <defs>
        <linearGradient id="${a("a")}" x1="2" y1="4" x2="18" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#a855f7"/>
        </linearGradient>
      </defs>
      <ellipse cx="10" cy="10" rx="7.2" ry="3.3" transform="rotate(-28 10 10)" stroke="url(#${a("a")})" stroke-width="1.35" stroke-opacity="0.72"/>
      <ellipse cx="10" cy="10" rx="7.2" ry="3.3" transform="rotate(28 10 10)" stroke="url(#${a("a")})" stroke-width="1.35" stroke-opacity="0.45"/>
      <circle cx="10" cy="10" r="2.7" fill="url(#${a("a")})"/>
      <circle cx="9.2" cy="9.2" r="0.85" fill="#ffffff"/>
      <circle cx="15.8" cy="6.2" r="1.2" fill="#34d399"/>
    `,dock:`
      <defs>
        <linearGradient id="${a("a")}" x1="2" y1="3" x2="18" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0ea5e9"/>
          <stop offset="100%" stop-color="#14b8a6"/>
        </linearGradient>
      </defs>
      <rect x="2.6" y="4" width="14.8" height="12" rx="3.2" fill="url(#${a("a")})" fill-opacity="0.12" stroke="url(#${a("a")})" stroke-width="1.4"/>
      <path d="M6.4 10H13.6M8.4 8L6.2 10L8.4 12M11.6 8L13.8 10L11.6 12" stroke="url(#${a("a")})" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
    `,chat:`
      <defs>
        <linearGradient id="${a("a")}" x1="2.5" y1="3" x2="17.5" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#8b5cf6"/>
        </linearGradient>
      </defs>
      <path d="M4.6 4.2H15.4C16.5 4.2 17.4 5.1 17.4 6.2V12.2C17.4 13.3 16.5 14.2 15.4 14.2H9.2L5.6 16.9V14.2H4.6C3.5 14.2 2.6 13.3 2.6 12.2V6.2C2.6 5.1 3.5 4.2 4.6 4.2Z" fill="url(#${a("a")})" fill-opacity="0.16" stroke="url(#${a("a")})" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M10 6.8L10.7 8.5L12.4 9.2L10.7 9.9L10 11.6L9.3 9.9L7.6 9.2L9.3 8.5L10 6.8Z" fill="url(#${a("a")})"/>
    `,talent:`
      <defs>
        <linearGradient id="${a("a")}" x1="3" y1="3" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="50%" stop-color="#f472b6"/>
          <stop offset="100%" stop-color="#fbbf24"/>
        </linearGradient>
      </defs>
      <path d="M10 2.6V5.5M10 14.5V17.4M2.6 10H5.5M14.5 10H17.4M4.8 4.8L6.8 6.8M13.2 13.2L15.2 15.2M15.2 4.8L13.2 6.8M6.8 13.2L4.8 15.2" stroke="url(#${a("a")})" stroke-width="1.45" stroke-linecap="round"/>
      <circle cx="10" cy="10" r="2.6" fill="url(#${a("a")})"/>
      <circle cx="10" cy="10" r="0.95" fill="#ffffff"/>
    `,pause:`
      <defs>
        <linearGradient id="${a("a")}" x1="3" y1="3" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#64748b"/>
          <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="7.2" fill="url(#${a("a")})" fill-opacity="0.12" stroke="url(#${a("a")})" stroke-width="1.35"/>
      <rect x="7.4" y="6.8" width="1.9" height="6.4" rx="0.9" fill="url(#${a("a")})"/>
      <rect x="10.8" y="6.8" width="1.9" height="6.4" rx="0.9" fill="url(#${a("a")})"/>
    `,resume:`
      <defs>
        <linearGradient id="${a("a")}" x1="3" y1="3" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#10b981"/>
          <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="7.2" fill="url(#${a("a")})" fill-opacity="0.14" stroke="url(#${a("a")})" stroke-width="1.35"/>
      <path d="M8.3 6.9L13.6 10L8.3 13.1V6.9Z" fill="url(#${a("a")})"/>
    `};return`<svg class="pm-svg-ico" width="${i}" height="${i}" viewBox="0 0 20 20" fill="none" aria-hidden="true">${t[o]}</svg>`}var Ka=[["\u8D34\u8D34\u5145\u7535 \u2726","\u80FD\u91CF +100%!"],["\u4ECA\u5929\u624B\u611F\u771F\u597D","\u7F13\u5B58\u4E5F\u62C9\u6EE1\u5566~"],["\u6765\u63A5\u5149\u7403\uFF01","\u7A33\u7A33\u63A5\u4F4F \u2726"],["\u601D\u8DEF\u8D85\u987A\u7545","\u4E00\u8D77\u51B2\u51B2\u51B2!"],["\u559D\u53E3\u6C34\u5427 \u2615","\u62A4\u773C\u6700\u91CD\u8981~"]],mi=[["\u6B63\u5728\u51B2\u523A\u4E2D\u26A1","\u6211\u6765\u9012\u5496\u5561 \u2615"],["\u4E13\u6CE8\u63A8\u6F14\u4E2D\u2026","\u7A33\u4F4F\uFF0C\u80FD\u641E\u5B9A!"],["\u4EE3\u7801\u98DE\u901F\u4EA7\u51FA","\u52A0\u6CB9\u52A0\u6CB9 \u2726"]];function de(o,e,i){return Math.max(e,Math.min(i,o))}function Bt(o){return String(o).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Es(o){let e=It.indexOf(o);return It[(e+1)%It.length]}function Za(o){if(Array.isArray(o.roster)&&o.roster.length>0){let i=[];for(let a of o.roster)if(It.includes(a)&&!i.includes(a)&&(i.push(a),i.length>=Cs))break;if(i.length>0)return i}let e=It.includes(o.species)?o.species:"prism-sprite";return o.duo?[e,Es(e)]:[e]}function fi(o){return o==="working"||o==="thinking"||o==="running_tool"||o==="waiting_subagent"}function Ps(o,e){let i=`${o||""} ${e||""}`.toLowerCase();return i.trim()?/subagent|swarm|子代理|协作/.test(i)?"subagent":/edit|write|apply|patch|修改|写入|编辑|重构|生成/.test(i)?"code":/search|read|grep|outline|list|find|检索|搜索|读取|调研|排查/.test(i)?"search":/command|check|test|build|exec|terminal|构建|测试|验证|命令|编译/.test(i)?"command":"generic":"generic"}function Ls(o,e){let i=c=>c?typeof c.percent=="number"&&Number.isFinite(c.percent)?de(c.percent/100,0,1):c.totalSteps>0?de(c.completedSteps/c.totalSteps,0,1):null:null,a=i(o),t=i(e),n=e.phase==="waiting_subagent"?"subagent":Ps(e.toolName,e.headline);if(e.phase==="completed"&&o&&o.phase!=="completed")return{event:"grand_celebrate",ratio:1,toolKind:n,label:"\u4EFB\u52A1\u5706\u6EE1\u5B8C\u6210 \u2726"};if(e.phase==="error"&&o&&o.phase!=="error")return{event:"error_comfort",ratio:t,toolKind:n,label:"\u7A33\u4F4F\u4E00\u8D77\u4FEE"};let s=o?.contextUsagePercent??0,r=e.contextUsagePercent??0;if(e.isNewChat&&o&&!o.isNewChat||o&&s>=55&&r>0&&s-r>=25&&r<=45)return{event:"context_fresh",ratio:t,toolKind:n,label:"\u7115\u7136\u4E00\u65B0 \u2726"};if(e.completedSteps>(o?.completedSteps??0)){if((a??0)<.5&&(t??0)>=.5&&(t??0)<1)return{event:"halfway",ratio:t,toolKind:n,label:"\u8FDB\u5EA6\u8FC7\u534A \u2726"};if((a??0)<.8&&(t??0)>=.8&&(t??0)<1)return{event:"sprint",ratio:t,toolKind:n,label:"\u51B2\u523A\u6536\u5C3E \u26A1"};let c=e.totalSteps>0?`${e.completedSteps}/${e.totalSteps}`:"+1 \u6B65";return{event:"step_advance",ratio:t,toolKind:n,label:c}}return(e.phase==="thinking"||e.phase==="running_tool"||e.phase==="waiting_subagent")&&(e.streamingTps??0)>=75&&(o?.streamingTps??0)<75?{event:"turbo_stream",ratio:t,toolKind:n,label:`\u26A1 ${Math.round(e.streamingTps||0)} tok/s`}:(e.generationCount??0)>(o?.generationCount??0)&&(e.cacheHitRate??0)>=85?{event:"cache_boost",ratio:t,toolKind:n,label:`\u7F13\u5B58 ${Math.round(e.cacheHitRate||0)}%`}:r>=80&&s<80?{event:"context_high",ratio:t,toolKind:n,label:`\u6C34\u4F4D ${Math.round(r)}%`}:{event:"none",ratio:t,toolKind:n,label:""}}function As(){try{return window.localStorage?.getItem(Ja)==="left"?"left":"right"}catch{return"right"}}function Hs(o){try{window.localStorage?.setItem(Ja,o)}catch{}}function vi(o,e){if(!o)return!1;if(e&&(o===e||e.contains(o)))return!0;let i=o;return i.id===gi||i.id===Ji||i.dataset?.agyPrismMascot==="1"?!0:!!o.closest?.(`#${gi}, #${Ji}, [data-agy-prism-mascot="1"]`)}function to(o){if(typeof window>"u"||typeof window.getComputedStyle!="function")return!1;let e=window.getComputedStyle(o).overflowY;return e==="auto"||e==="scroll"||e==="overlay"?o.scrollHeight>o.clientHeight+8?!0:o.getBoundingClientRect().height>200:!1}function Rs(o){let e=o.tagName?.toUpperCase();return!!(e&&eo.has(e)||o.matches?.(ea)||o.matches?.(bi)||o.querySelector?.(ea)||o.querySelector?.(bi)||o.closest?.(bi))}function Bs(o,e){let i=typeof document<"u"?document.body:null,a=typeof document<"u"?document.documentElement:null,t=o.parentElement,n=0;for(;t&&n<40&&!(t===i||t===a||t.contains(e));){if(to(t)||t.matches?.(ea)||t.matches?.(bi)||eo.has(t.tagName?.toUpperCase()||""))return!0;t=t.parentElement,n++}return!1}function Is(o){if((o.textContent||"").trim().length>0||o.querySelector?.(ta))return!0;if(typeof window<"u"&&typeof window.getComputedStyle=="function"){let e=window.getComputedStyle(o),i=!!(e.backgroundColor&&e.backgroundColor!=="transparent"&&e.backgroundColor!=="rgba(0, 0, 0, 0)"),a=Number.parseFloat(e.borderTopWidth||"0")>0||Number.parseFloat(e.borderBottomWidth||"0")>0,t=!!(e.boxShadow&&e.boxShadow!=="none");return i||a||t}return!1}function Fs(o){if(typeof window>"u"||typeof window.getComputedStyle!="function")return!1;let e=o;for(let i=0;i<3&&e;i++){let a=window.getComputedStyle(e).position;if(a==="fixed"||a==="absolute"||a==="sticky")return!0;e=e.parentElement}return!1}function Qa(o,e,i,a,t,n,s=!1){if(vi(o,n)||o===e||o.contains(e)||e.contains(o)||Rs(o)||Bs(o,e))return!1;let r=o.getBoundingClientRect();return r.width<Math.max(160,i.width*.42)||r.height<24||r.height>220||Math.min(r.right,i.right)-Math.max(r.left,i.left)<Math.min(i.width,r.width)*.4||r.bottom>a+18||r.bottom<a-28||r.top>=a-8||i.top-r.top>t||to(o)||s&&(!Fs(o)||!o.querySelector?.(ta))?!1:Is(o)}function _s(o,e){let i=o.getBoundingClientRect(),a=typeof window<"u"&&window.innerHeight>0?window.innerHeight:900,t=Math.min(240,Math.max(120,Math.round(a*.32))),n=i.top,s=[],r=new Set,l=typeof document<"u"?document.body:null,c=typeof document<"u"?document.documentElement:null;for(let d=0;d<2;d++){let h=null,p=n,u=o;for(let f=0;f<3&&u?.parentElement;f++){let y=u.parentElement;if(y===l||y===c||y.getBoundingClientRect().height>i.height+t+60)break;let v=Array.from(y.children);for(let x of v){if(x===u||r.has(x)||!Qa(x,o,i,n,t,e,!1))continue;let b=x.getBoundingClientRect();b.top<p&&(p=b.top,h=x)}u=y}if(!h&&typeof document<"u"&&typeof document.elementsFromPoint=="function"){let f=n-16;if(f>6){let y=[de(i.right-56,i.left+20,i.right-12),de(i.right-140,i.left+20,i.right-12),i.left+i.width*.5];for(let m of y){let v=document.elementsFromPoint(m,f);for(let x of v){if(vi(x,e))continue;let b=x;for(let k=0;k<6&&b&&!(b===l||b===c);k++){if(!r.has(b)&&Qa(b,o,i,n,t,e,!0)){let S=b.getBoundingClientRect();S.top<p&&(p=S.top,h=b);break}b=b.parentElement}if(h)break}if(h)break}}}if(!h)break;r.add(h),s.push(h),n=p}return{top:n,stackEls:s}}function xt(o,e,i){if(typeof document>"u"||typeof document.elementsFromPoint!="function")return!1;let a=document.elementsFromPoint(o,e),t=0;for(let n of a){if(vi(n,i))continue;let s=n;if(t++,t>8)break;let r=s.closest?.(ta);if(r&&!vi(r,i)){let l=r.tagName?.toLowerCase();if(l==="input"||l==="textarea"||l==="select"||r.getAttribute?.("contenteditable")==="true")return!0;let c=r.getBoundingClientRect();if(c.width>0&&c.height>0&&c.width<=480&&c.height<=140)return!0}if(typeof window<"u"&&typeof window.getComputedStyle=="function"&&window.getComputedStyle(s).cursor==="pointer"){let c=s.getBoundingClientRect();if(c.width>0&&c.width<=180&&c.height>0&&c.height<=64)return!0}}return!1}var yi=class{host=null;shadow=null;canvas=null;ctx=null;hitLayer=null;hitEls=new Map;hitTransformCache=new Map;chatBtn=null;chatHost=null;menuHost=null;rafId=null;destroyed=!1;opts;activeRoster=["prism-sprite"];stageW=ui;mood="idle";moodNote="";forceAwakeTaskRunning=!1;actors=[];sparks=[];rings=[];badges=[];orb=null;social=null;nextSocialAt=Date.now()+5500;lastInteractAt=Date.now();hovering=!1;pointerX=ui*.5;pointerY=ut*.5;draggingActor=null;dragHitEl=null;dragPointerId=null;dragStartX=0;dragStartY=0;dragLastX=0;dragLastY=0;dragLastTs=0;dragThrowVx=0;dragThrowVy=0;dragMoved=!1;lastClickAt=0;celebrateUntil=0;anchorRect=null;effectiveAnchorTop=null;lastComposerEl=null;lastAnchorKey="";dockSide=As();stackResizeObserver=null;observedStackEls=new Set;passThroughActive=!1;passThroughTimer=null;lastProgressCue=null;activeToolKind="generic";isTurboStream=!1;isSprintPhase=!1;contextWaterlinePct=0;lastTypingNotifyAt=0;userPaused=!1;reducedMotion=!1;reducedMotionMql=null;chatLoading=!1;pendingReqId="";activeModel="auto";activeEffort="low";chatHistory=[];constructor(e){this.opts={...e},this.activeModel=(e.model||"auto").trim()||"auto",this.activeEffort=e.effort||"low",typeof window<"u"&&typeof window.matchMedia=="function"&&(this.reducedMotionMql=window.matchMedia("(prefers-reduced-motion: reduce)"),this.reducedMotion=this.reducedMotionMql.matches,this.reducedMotionMql.addEventListener?.("change",this.onReducedMotionChange)),this.initActors(),this.mount(),document.addEventListener("visibilitychange",this.onVisibility),document.addEventListener("pointerdown",this.onGlobalPointerDown,!0),this.isAnimationAllowed()?this.wake():this.render()}onReducedMotionChange=e=>{this.reducedMotion=e.matches};isAnimationAllowed(){return!this.destroyed&&this.opts.animated&&!this.userPaused}syncStageDimensions(){let e=this.activeRoster.length>=3?Xa:ui;this.stageW=e,this.host&&(this.host.style.width=`${e}px`),this.canvas&&(this.canvas.width!==e*2&&(this.canvas.width=e*2),this.canvas.style.width=`${e}px`),this.lastComposerEl&&(this.lastAnchorKey="",this.syncAnchor(this.lastComposerEl))}initActors(){let e=(t,n,s,r)=>({id:t,species:n,x:s,y:ke,vx:0,vy:0,dir:t%2===0?1:-1,phase:Math.random()*Math.PI*2,blinkTimer:2+Math.random()*3,pokeCount:0,comboCount:0,lastPokeAt:0,sulkUntil:0,happyUntil:0,dragging:!1,bubbleText:"",bubbleUntil:0,scale:r,scaleX:1,scaleY:1,tilt:0,spin:0,spinVel:0,shakeUntil:0,petStrokeDist:0,lastStrokeX:0,lastStrokeAt:0});this.activeRoster=Za(this.opts),this.stageW=this.activeRoster.length>=3?Xa:ui;let i={1:[{x:186,scale:1.04}],2:[{x:178,scale:1.04},{x:92,scale:.92}],3:[{x:236,scale:1.02},{x:152,scale:.92},{x:68,scale:.88}]},a=i[this.activeRoster.length]??i[3];this.actors=this.activeRoster.map((t,n)=>e(n,t,a[n].x,a[n].scale)),this.orb=null,this.social=null,this.syncStageDimensions(),this.rebuildHitButtons()}mount(){document.getElementById(gi)?.remove();let e=document.createElement("div");e.id=gi,e.dataset.agyPrismMascot="1",e.dataset.dockSide=this.dockSide,e.style.cssText=`position:fixed;left:0;top:0;z-index:2147482600;pointer-events:none;width:${this.stageW}px;height:${ut}px;opacity:0;transform:translate3d(-9999px,-9999px,0);will-change:transform;transition:opacity 180ms ease;`;let i=e.attachShadow({mode:"open"});i.innerHTML=`
      <style>
        :host { display:block; position:relative; pointer-events:none; }
        canvas {
          width: ${this.stageW}px;
          height: ${ut}px;
          display: block;
          pointer-events: none;
          background: transparent;
          transition: opacity 150ms ease;
        }
        :host([data-pass-through="1"]) canvas {
          opacity: 0.28;
        }
        :host([data-pass-through="1"]) .pet-hit,
        :host([data-pass-through="1"]) .chat-fab,
        :host([data-hidden="1"]) .pet-hit,
        :host([data-hidden="1"]) .chat-fab {
          pointer-events: none !important;
        }
        :host([data-pass-through="1"]) .chat-fab {
          opacity: 0.2;
        }
        .hit-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }
        .pet-hit {
          position: absolute;
          left: 0;
          top: 0;
          width: ${Zi}px;
          height: ${Qi}px;
          margin: 0;
          padding: 0;
          border: none;
          border-radius: 14px;
          background: transparent;
          pointer-events: auto;
          cursor: grab;
          touch-action: none;
          -webkit-user-select: none;
          user-select: none;
          outline: none;
        }
        .pet-hit.dragging {
          cursor: grabbing;
        }
        .pet-hit:focus-visible {
          box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.72);
        }
        .chat-fab {
          position: absolute;
          right: 2px;
          bottom: 10px;
          width: 20px;
          height: 20px;
          border-radius: 999px;
          border: 1px solid ${this.opts.isDark?"rgba(148,187,255,0.36)":"rgba(15,23,42,0.16)"};
          background: ${this.opts.isDark?"rgba(17,22,34,0.88)":"rgba(255,255,255,0.92)"};
          color: ${this.opts.isDark?"#7dd3fc":"#0284c7"};
          font-size: 10px;
          line-height: 1;
          display: grid;
          place-items: center;
          cursor: pointer;
          pointer-events: auto;
          opacity: 0.72;
          transition: transform 150ms ease, opacity 150ms ease, box-shadow 150ms ease;
          box-shadow: 0 3px 10px rgba(0,0,0,${this.opts.isDark?"0.42":"0.12"});
          padding: 0;
          -webkit-user-select: none;
          user-select: none;
        }
        :host([data-dock-side="left"]) .chat-fab {
          right: auto;
          left: 2px;
        }
        .chat-fab:hover {
          opacity: 1;
          transform: scale(1.14);
          box-shadow: 0 0 12px rgba(56,189,248,0.45);
        }
      </style>
      <canvas width="${this.stageW*2}" height="${ut*2}" aria-hidden="true"></canvas>
      <div class="hit-layer"></div>
      <button type="button" class="chat-fab" title="\u5524\u9192\u5BA0\u7269\u5C0F\u804A & \u6700\u4F4E\u6A21\u578B\u5FEB\u6377\u6C47\u603B" aria-label="\u6253\u5F00\u5BA0\u7269\u4F34\u4FA3\u5FEB\u804A">\u2726</button>
    `,document.body.appendChild(e),this.host=e,this.shadow=i,this.canvas=i.querySelector("canvas"),this.ctx=this.canvas?.getContext("2d")??null,this.hitLayer=i.querySelector(".hit-layer"),this.chatBtn=i.querySelector(".chat-fab"),this.rebuildHitButtons(),this.chatBtn?.addEventListener("pointerenter",this.onChatFabPointerProbe),this.chatBtn?.addEventListener("pointermove",this.onChatFabPointerProbe),this.chatBtn?.addEventListener("click",a=>{if(xt(a.clientX,a.clientY,this.host)){this.enterPassThrough();return}a.stopPropagation(),this.toggleChatPopup()})}rebuildHitButtons(){if(this.hitLayer){this.hitLayer.innerHTML="",this.hitEls.clear(),this.hitTransformCache.clear();for(let e of this.actors){let i=document.createElement("button");i.type="button",i.className="pet-hit",i.dataset.actorId=String(e.id),i.title="\u5DE6\u952E\u6233\u4E00\u6233 \xB7 \u53CC\u51FB\u6253\u5F00\u5BA0\u7269\u95EE\u7B54/\u6C47\u603B \xB7 \u53F3\u952E\u83DC\u5355\uFF08\u6295\u5582/\u4E92\u52A8/\u5207\u6362\u505C\u9760\u4FA7\uFF09 \xB7 \u6309\u4F4F\u53EF\u62D6\u62FD",i.setAttribute("aria-label",`${e.id===0?"\u4E3B\u5BA0\u7269":"\u4F19\u4F34\u5BA0\u7269"}\u4EA4\u4E92\u624B\u67C4\uFF1A\u5DE6\u952E\u4E92\u52A8\u3001\u6309\u4F4F\u62D6\u52A8\u6216\u805A\u7126\u540E\u4F7F\u7528\u65B9\u5411\u952E\u79FB\u52A8\uFF0C\u53F3\u952E\u6253\u5F00\u83DC\u5355`),i.addEventListener("pointerenter",a=>this.onActorEnter(e,a)),i.addEventListener("pointermove",a=>this.onActorMove(e,i,a)),i.addEventListener("pointerleave",this.onLeave),i.addEventListener("pointerdown",a=>this.onActorDown(e,i,a)),i.addEventListener("pointerup",a=>this.onActorUp(i,a,!1)),i.addEventListener("pointercancel",a=>this.onActorUp(i,a,!0)),i.addEventListener("lostpointercapture",()=>this.finishDrag(!0)),i.addEventListener("contextmenu",a=>this.onActorContextMenu(e,a)),i.addEventListener("keydown",a=>this.onActorKeyDown(e,a)),this.hitLayer.appendChild(i),this.hitEls.set(e.id,i)}this.syncHitBoxes()}}syncHitBoxes(){for(let e of this.actors){let i=this.hitEls.get(e.id);if(!i)continue;let a=Math.round(de(e.x-Zi/2,0,this.stageW-Zi)),t=Math.round(de(e.y-Qi+2,0,ut-Qi)),n=`translate3d(${a}px, ${t}px, 0)`;this.hitTransformCache.get(e.id)!==n&&(this.hitTransformCache.set(e.id,n),i.style.transform=n)}}clearStackObservers(){this.stackResizeObserver?.disconnect(),this.stackResizeObserver=null,this.observedStackEls.clear()}syncStackObservers(e){if(typeof ResizeObserver>"u")return;let i=e.length!==this.observedStackEls.size;if(!i){for(let a of e)if(!this.observedStackEls.has(a)){i=!0;break}}if(i&&(this.clearStackObservers(),e.length!==0)){this.stackResizeObserver=new ResizeObserver(()=>{!this.destroyed&&this.lastComposerEl&&this.syncAnchor(this.lastComposerEl)});for(let a of e)this.observedStackEls.add(a),this.stackResizeObserver.observe(a)}}syncAnchor(e){if(!this.host)return;if(this.lastComposerEl=e,!e||!e.isConnected){this.host.setAttribute("data-hidden","1"),this.host.style.opacity="0",this.lastAnchorKey="",this.clearStackObservers();return}let i=e.getBoundingClientRect();if(i.width<160||i.height<24){this.host.setAttribute("data-hidden","1"),this.host.style.opacity="0",this.lastAnchorKey="",this.clearStackObservers();return}this.host.removeAttribute("data-hidden"),this.anchorRect=i;let{top:a,stackEls:t}=_s(e,this.host),n=this.effectiveAnchorTop;this.effectiveAnchorTop=a,this.syncStackObservers(t);let s=this.dockSide==="left"?i.left+14:i.right-this.stageW-14,r=Math.round(de(s,12,Math.max(12,window.innerWidth-this.stageW-12))),l=Math.round(Math.max(4,a-ut+8)),c=`${r},${l},${this.dockSide},${this.stageW}`;c!==this.lastAnchorKey&&(this.lastAnchorKey=c,this.host.style.transform=`translate3d(${r}px, ${l}px, 0)`),this.host.style.opacity!=="1"&&(this.host.style.opacity="1"),this.chatHost&&n!==null&&Math.abs(n-a)>2&&this.renderChatPopup()}recheckAnchor(){this.lastComposerEl&&this.lastComposerEl.isConnected&&this.syncAnchor(this.lastComposerEl)}setTaskRunning(e){this.forceAwakeTaskRunning=e,e&&(this.lastInteractAt=Date.now(),this.wake())}syncConversationProgress(e){let i=Date.now(),a=this.lastProgressCue,{event:t,ratio:n,toolKind:s,label:r}=Ls(a,e);this.lastProgressCue={...e},this.activeToolKind=s,this.contextWaterlinePct=e.contextUsagePercent??0;let l=e.phase==="thinking"||e.phase==="running_tool"||e.phase==="waiting_subagent";if(this.isTurboStream=l&&(e.streamingTps??0)>=75,this.isSprintPhase=l&&n!==null&&n>=.8&&n<1,!a||t==="none"){l&&this.wake();return}let c=this.actors[0];this.lastInteractAt=i,t==="step_advance"&&c?(this.launchJump(c,-135,!this.reducedMotion),c.happyUntil=i+1800,this.emitRing(c.x,ke-2,"#38bdf8",26),this.emitSparks(c.x,c.y-20,6,s==="code"?"code":"star"),r&&this.emitBadge(c.x,c.y-34,r,"#38bdf8")):t==="halfway"?(this.actors.forEach((d,h)=>{window.setTimeout(()=>{this.destroyed||(this.launchJump(d,-142,!this.reducedMotion),d.happyUntil=Date.now()+2600,this.emitRing(d.x,ke-2,"#a78bfa",28),this.emitSparks(d.x,d.y-20,6,"petal"))},h*120)}),c&&(c.bubbleText="\u8FC7\u534A\u5566\uFF01\u7A33\u6B65\u63A8\u8FDB \u2726",c.bubbleUntil=i+2600,this.emitBadge(c.x,c.y-36,r||"50% \u2726","#a78bfa"))):t==="sprint"?(this.actors.forEach(d=>{this.launchJump(d,-120,!1),this.emitSparks(d.x,d.y-18,5,"bolt")}),c&&(c.bubbleText="\u6700\u540E\u51B2\u523A\u6536\u5C3E \u26A1",c.bubbleUntil=i+2500,this.emitBadge(c.x,c.y-35,r||"\u51B2\u523A \u26A1","#f59e0b"))):t==="turbo_stream"&&c?(this.emitRing(c.x,ke-6,"#38bdf8",30),this.emitSparks(c.x-c.dir*8,c.y-16,6,"bolt"),this.emitBadge(c.x,c.y-34,r,"#0ea5e9")):t==="cache_boost"&&c?(this.emitRing(c.x,ke-6,"#10b981",32),this.emitSparks(c.x,c.y-20,6,"star"),this.emitBadge(c.x,c.y-34,r,"#10b981")):t==="context_fresh"?(this.actors.forEach((d,h)=>{this.launchJump(d,-108-h*8,!1),d.sulkUntil=0,d.happyUntil=i+2400,this.emitRing(d.x,ke-4,"#2dd4bf",32),this.emitSparks(d.x,d.y-20,7,"bubble")}),c&&(c.bubbleText="\u6E05\u723D\u65B0\u5C40\uFF0C\u6EE1\u8840\u51FA\u53D1 \u2726",c.bubbleUntil=i+2400)):t==="context_high"&&c?(this.emitRing(c.x,ke-6,"#f59e0b",28),this.emitSparks(c.x,c.y-22,4,"sweat"),this.emitBadge(c.x,c.y-34,r,"#f59e0b")):t==="grand_celebrate"?this.playGrandCelebration():t==="error_comfort"&&this.actors.forEach((d,h)=>{this.reducedMotion||(d.shakeUntil=i+680),h===0?this.emitSparks(d.x,d.y-22,5,"sweat"):(d.dir=c&&c.x>=d.x?1:-1,d.vx=d.dir*42,d.bubbleText="\u522B\u614C\uFF0C\u4E00\u8D77\u4FEE \u2665",d.bubbleUntil=i+3e3,this.emitSparks(d.x,d.y-20,4,"heart"))}),this.wake()}notifyUserTyping(e){if(this.destroyed||this.actors.length===0)return;let i=Date.now();if(this.lastInteractAt=i,e==="type"){if(i-this.lastTypingNotifyAt<260)return;this.lastTypingNotifyAt=i;for(let t of this.actors)t.dragging||(t.scaleX=1.07,t.scaleY=.93,t.dir=this.dockSide==="right"?-1:1);if(!this.reducedMotion&&Math.random()<.32){let t=this.actors[0];this.emitSparks(t.x,t.y-22,1,"star")}this.wake();return}let a=this.actors[0];this.launchJump(a,-122,!1),a.happyUntil=i+1600,a.bubbleText="\u6536\u5230\uFF01\u51FA\u53D1 \u2726",a.bubbleUntil=i+1700,this.emitRing(a.x,ke-2,"#38bdf8",28),this.emitSparks(a.x,a.y-22,5,"star"),this.actors[1]&&!this.actors[1].dragging&&this.launchJump(this.actors[1],-96,!1),this.wake()}launchJump(e,i,a){let t=this.reducedMotion?.55:1;e.vy=i*t,e.scaleX=.87,e.scaleY=1.15,a&&!this.reducedMotion&&(e.spinVel=(e.dir>=0?1:-1)*Math.PI*5.2)}emitRing(e,i,a,t=26){this.rings.length>=10&&this.rings.shift(),this.rings.push({x:e,y:i,r:4,maxR:t,color:a,life:1})}emitBadge(e,i,a,t){this.badges.length>=6&&this.badges.shift(),this.badges.push({x:de(e,24,this.stageW-24),y:Math.max(12,i),vy:-18,text:a,color:t,life:1})}emitFirework(e,i){let a=["#38bdf8","#a78bfa","#34d399","#fbbf24","#f472b6"],t=this.reducedMotion?5:11;this.emitRing(e,i,a[Math.floor(Math.random()*a.length)],24);for(let n=0;n<t&&!(this.sparks.length>=56);n++){let s=Math.PI*2*n/t+(Math.random()-.5)*.25,r=28+Math.random()*34;this.sparks.push({x:e,y:i,vx:Math.cos(s)*r,vy:Math.sin(s)*r-12,color:a[n%a.length],r:1.8+Math.random()*1.2,life:1,kind:n%3===0?"petal":"star"})}}playGrandCelebration(){let e=Date.now();this.celebrateUntil=e+4600,this.actors.forEach((i,a)=>{window.setTimeout(()=>{this.destroyed||(this.launchJump(i,-158+a*8,!this.reducedMotion),i.happyUntil=Date.now()+4e3,this.emitRing(i.x,ke-2,a===0?"#34d399":"#a78bfa",32),this.emitSparks(i.x,i.y-22,8,"confetti"))},a*140)}),this.emitFirework(this.stageW*.3,18),window.setTimeout(()=>{this.destroyed||this.emitFirework(this.stageW*.72,16)},340)}setMood(e,i=""){let a=this.mood,t=this.moodNote;this.mood=e,this.moodNote=i;let n=Date.now();if(fi(e)){this.lastInteractAt=n;let s=this.actors[0];if(s&&i&&(i!==t||a!==e)&&(s.bubbleText=i.length>18?`${i.slice(0,17)}\u2026`:i,s.bubbleUntil=n+3400,e==="running_tool"&&this.emitSparks(s.x,s.y-18,4,this.activeToolKind==="code"?"code":"spark")),this.actors.length>=2&&a!==e&&Math.random()<.65){let r=this.actors[1],l=mi[Math.floor(Math.random()*mi.length)];r.bubbleText=l[1],r.bubbleUntil=n+2600,this.launchJump(r,-82,!1)}this.wake();return}if(e==="celebrate"&&a!=="celebrate")this.lastInteractAt=n,this.actors.forEach((s,r)=>{s.bubbleText=r===0?i||"\u5927\u529F\u544A\u6210 \u2726":r===1?"\u592A\u68D2\u5566\uFF01\u51FB\u638C \u{1F64C}":"\u5B8C\u7F8E\u6536\u5B98 \u2726",s.bubbleUntil=n+3200}),this.playGrandCelebration(),this.actors.length>=2&&this.triggerSocialInteraction("boop"),this.wake();else if((e==="low_quota"||e==="high_ctx")&&(a!==e||i!==t)){let s=this.actors[0];s&&(s.bubbleText=i||(e==="high_ctx"?"\u{1F9EA} \u5EFA\u8BAE\u538B\u7F29":"\u26A1 \u989D\u5EA6\u504F\u4F4E"),s.bubbleUntil=n+4500,this.launchJump(s,-85,!1)),this.wake()}else if(e==="error"&&a!=="error"){let s=this.actors[0];s&&(s.bubbleText=i||"\u51FA\u9519\u5566\uFF0C\u4E00\u8D77\u6392\u67E5",s.bubbleUntil=n+4e3,this.reducedMotion||(s.shakeUntil=n+620),this.emitSparks(s.x,s.y-22,4,"sweat")),this.actors[1]&&(this.actors[1].bubbleText="\u522B\u6025\uFF0C\u7A33\u4F4F\uFF01",this.actors[1].bubbleUntil=n+3200),this.wake()}}receiveAssistantReply(e){if(e.requestId&&this.pendingReqId&&e.requestId!==this.pendingReqId)return;this.chatLoading=!1,this.pendingReqId="";let i=Date.now();if(this.lastInteractAt=i,e.reply){this.chatHistory.push({role:"pet",text:e.reply,meta:e.modelUsed});let a=this.actors[0];a&&(this.launchJump(a,-110,!1),a.happyUntil=i+3e3,a.bubbleText=e.reply.length>18?`${e.reply.slice(0,17)}\u2026`:e.reply,a.bubbleUntil=i+4800,this.emitSparks(a.x,a.y-22,6,"star"))}if(e.partnerReply&&this.actors[1]){this.chatHistory.push({role:"partner",text:e.partnerReply});let a=this.actors[1];window.setTimeout(()=>{this.destroyed||(this.launchJump(a,-95,!1),a.happyUntil=Date.now()+2600,a.bubbleText=e.partnerReply.length>16?`${e.partnerReply.slice(0,15)}\u2026`:e.partnerReply,a.bubbleUntil=Date.now()+4200,this.emitSparks(a.x,a.y-20,4,"heart"),this.wake())},420)}this.chatHistory.length>14&&(this.chatHistory=this.chatHistory.slice(-14)),this.renderChatPopup(),this.wake()}triggerSocialInteraction(e){let i=Date.now(),a=["wave_jump","sing","stretch","firework_show"],t=["boop","toss","chase","cheer_duo","wave_jump","sing","stretch","firework_show"],n=this.actors.length<2?a:t,s=e&&(this.actors.length>=2||a.includes(e))?e:n[Math.floor(Math.random()*n.length)];if(this.social={kind:s,untilMs:i+(s==="toss"||s==="sing"?4200:3400),phase:0,spoken:!1},this.nextSocialAt=i+7500+Math.random()*5500,s==="toss"&&this.actors.length>=2){let r=this.actors[0],l=this.actors[1],c=l.x-r.x;this.orb={x:r.x,y:r.y-20,vx:c/.72,vy:-135,targetActorIdx:1,bouncesLeft:this.actors.length>=3?4:3,color:"#38bdf8",trail:[]},r.dir=c>=0?1:-1,l.dir=c>=0?-1:1,r.bubbleText="\u63A5\u4F4F\u5149\u7403\uFF01",r.bubbleUntil=i+1900}else if(s==="cheer_duo"&&this.actors.length>=2){let r=mi[Math.floor(Math.random()*mi.length)];this.actors[0].bubbleText=r[0],this.actors[0].bubbleUntil=i+2200,this.launchJump(this.actors[0],-105,!1),window.setTimeout(()=>{this.destroyed||this.actors.length<2||(this.actors[1].bubbleText=r[1],this.actors[1].bubbleUntil=Date.now()+2400,this.launchJump(this.actors[1],-115,!1),this.emitSparks(this.actors[1].x,this.actors[1].y-20,5,"heart"),this.actors[2]&&(this.launchJump(this.actors[2],-105,!1),this.actors[2].bubbleText="\u4E09\u5BA0\u52A9\u5A01 \u2726",this.actors[2].bubbleUntil=Date.now()+2200,this.emitSparks(this.actors[2].x,this.actors[2].y-20,4,"star")))},420)}else if(s==="wave_jump"){let r=["\u4E00\u4E8C\u8DF3 \u2726","\u8DDF\u7740\u8D77\u98DE!","\u5B8C\u7F8E\u843D\u5730 \u266A"];this.actors.forEach((l,c)=>{window.setTimeout(()=>{this.destroyed||l.dragging||(this.launchJump(l,-142,!this.reducedMotion),l.happyUntil=Date.now()+2400,l.bubbleText=r[c%r.length],l.bubbleUntil=Date.now()+1900,this.emitRing(l.x,ke-2,c===0?"#38bdf8":c===1?"#a78bfa":"#34d399",24),this.emitSparks(l.x,l.y-20,5,"note"))},c*150)})}else if(s==="sing"){let r=["\u266A \u5199\u4EE3\u7801\u771F\u5FEB\u4E50~","\u266C \u96F6 Bug \u534F\u594F\u66F2","\u266A \u8282\u594F\u8D85\u7A33\u54D2"];this.actors.forEach((l,c)=>{l.happyUntil=i+3600,window.setTimeout(()=>{this.destroyed||(l.bubbleText=r[c%r.length],l.bubbleUntil=Date.now()+2300,this.emitSparks(l.x,l.y-24,4,"note"))},c*360)})}else if(s==="stretch"){for(let r of this.actors)r.dragging||(r.scaleX=.84,r.scaleY=1.2,r.happyUntil=i+2200,this.emitSparks(r.x,r.y-20,4,"bubble"));this.actors[0]&&(this.actors[0].bubbleText="\u4F38\u4E2A\u5927\u61D2\u8170~ \u2726",this.actors[0].bubbleUntil=i+2200)}else s==="firework_show"&&(this.actors.forEach((r,l)=>{this.launchJump(r,-125-l*8,!1),r.happyUntil=i+3200}),this.actors[0]&&(this.actors[0].bubbleText="\u770B\u661F\u706B\u7EFD\u653E \u2726",this.actors[0].bubbleUntil=i+2400),this.emitFirework(this.stageW*.28,18),window.setTimeout(()=>{this.destroyed||this.emitFirework(this.stageW*.56,14)},260),window.setTimeout(()=>{this.destroyed||this.emitFirework(this.stageW*.78,20)},540));this.wake()}setModelSelection(e,i){let a=(e||"auto").trim()||"auto",t=i||"low";this.activeModel===a&&this.activeEffort===t||(this.activeModel=a,this.activeEffort=t,this.opts.model=a,this.opts.effort=t,this.chatHost&&this.renderChatPopup())}updateOptions(e){let i=this.activeRoster.join(",");this.opts={...this.opts,...e},typeof e.model=="string"&&(this.activeModel=e.model.trim()||"auto"),e.effort&&(this.activeEffort=e.effort),Za(this.opts).join(",")!==i&&this.initActors(),this.chatHost&&(e.model!==void 0||e.effort!==void 0||e.isDark!==void 0)&&this.renderChatPopup(),this.isAnimationAllowed()?this.wake():(this.stop(),this.render())}destroy(){this.destroyed=!0,this.stop(),this.exitPassThrough(),this.clearStackObservers(),this.closeChatPopup(),this.closeMiniMenu(),this.reducedMotionMql?.removeEventListener?.("change",this.onReducedMotionChange),this.reducedMotionMql=null,document.removeEventListener("visibilitychange",this.onVisibility),document.removeEventListener("pointerdown",this.onGlobalPointerDown,!0),this.chatBtn?.removeEventListener("pointerenter",this.onChatFabPointerProbe),this.chatBtn?.removeEventListener("pointermove",this.onChatFabPointerProbe),this.hitEls.clear(),this.hitTransformCache.clear(),this.host?.remove(),this.host=null,this.shadow=null,this.canvas=null,this.ctx=null,this.hitLayer=null,this.chatBtn=null}onGlobalPointerDown=e=>{let i=e.target;this.menuHost&&i!==this.menuHost&&!this.menuHost.contains(i)&&this.closeMiniMenu(),this.chatHost&&i!==this.chatHost&&!this.chatHost.contains(i)&&i!==this.host&&!(this.host&&this.host.contains(i))&&this.closeChatPopup()};onVisibility=()=>{document.hidden?this.stop():this.opts.animated&&!this.destroyed&&this.wake()};toLocal(e){let i=this.canvas?.getBoundingClientRect();return i?{x:e.clientX-i.left,y:e.clientY-i.top}:{x:this.stageW/2,y:ut/2}}onChatFabPointerProbe=e=>{this.draggingActor||xt(e.clientX,e.clientY,this.host)&&this.enterPassThrough()};enterPassThrough(e){if(this.host){if(this.passThroughActive||(this.passThroughActive=!0,this.hovering=!1,this.host.setAttribute("data-pass-through","1"),window.addEventListener("pointermove",this.onPassThroughWatch,{passive:!0})),e&&!e.dragging){let i=e.x>=this.stageW*.5?-1:1;e.vx=i*68,e.dir=i,this.wake()}this.passThroughTimer!==null&&window.clearTimeout(this.passThroughTimer),this.passThroughTimer=window.setTimeout(()=>{this.exitPassThrough()},1800)}}exitPassThrough(){this.passThroughTimer!==null&&(window.clearTimeout(this.passThroughTimer),this.passThroughTimer=null),this.passThroughActive&&(this.passThroughActive=!1,this.host?.removeAttribute("data-pass-through"),window.removeEventListener("pointermove",this.onPassThroughWatch))}onPassThroughWatch=e=>{if(!this.passThroughActive||!this.host){this.exitPassThrough();return}let i=this.host.getBoundingClientRect(),a=6;if(!(e.clientX>=i.left-a&&e.clientX<=i.right+a&&e.clientY>=i.top-a&&e.clientY<=i.bottom+a)||!xt(e.clientX,e.clientY,this.host)){this.exitPassThrough();return}this.passThroughTimer!==null&&window.clearTimeout(this.passThroughTimer),this.passThroughTimer=window.setTimeout(()=>{this.exitPassThrough()},1800)};onActorEnter(e,i){if(!this.draggingActor&&xt(i.clientX,i.clientY,this.host)){this.enterPassThrough(e);return}this.hovering=!0,this.lastInteractAt=Date.now(),this.wake()}onLeave=()=>{this.draggingActor||(this.hovering=!1)};onActorMove(e,i,a){if(!this.draggingActor&&xt(a.clientX,a.clientY,this.host)){this.enterPassThrough(e);return}let t=this.toLocal(a),n=Date.now();if(this.pointerX=t.x,this.pointerY=t.y,this.lastInteractAt=n,this.draggingActor===e){if(Math.hypot(t.x-this.dragStartX,t.y-this.dragStartY)>4&&(this.dragMoved=!0,i.classList.add("dragging")),this.dragMoved){let s=Math.max(.008,(n-this.dragLastTs)/1e3),r=(t.x-this.dragLastX)/s,l=(t.y-this.dragLastY)/s;this.dragThrowVx=this.dragThrowVx*.45+r*.55,this.dragThrowVy=this.dragThrowVy*.45+l*.55,this.dragLastX=t.x,this.dragLastY=t.y,this.dragLastTs=n,e.vx=de(this.dragThrowVx*.3,-120,120),e.x=de(t.x,24,this.stageW-28),e.y=de(t.y+10,18,ke),this.syncHitBoxes()}}else if(n-e.lastStrokeAt>550?e.petStrokeDist=0:e.petStrokeDist+=Math.abs(t.x-e.lastStrokeX),e.lastStrokeX=t.x,e.lastStrokeAt=n,e.petStrokeDist>=42&&(e.petStrokeDist=0,e.sulkUntil=0,e.pokeCount=0,e.happyUntil=n+2600,e.scaleX=1.1,e.scaleY=.91,this.emitSparks(e.x,e.y-22,4,"heart"),Math.random()<.5&&this.emitSparks(e.x,e.y-20,2,"note"),n>=e.bubbleUntil)){let s=["\u547C\u565C\u565C~ \u2665","\u597D\u8212\u670D\u5440~","\u518D\u6478\u6478\u5934 \u2665","\u6EE1\u8840\u6CBB\u6108 \u2726"];e.bubbleText=s[Math.floor(Math.random()*s.length)],e.bubbleUntil=n+1900}this.wake()}onActorDown(e,i,a){if(a.button!==0)return;if(xt(a.clientX,a.clientY,this.host)){this.enterPassThrough(e);return}let t=this.toLocal(a),n=Date.now();a.stopPropagation(),this.closeMiniMenu(),this.lastInteractAt=n,this.draggingActor=e,this.dragHitEl=i,this.dragPointerId=a.pointerId,this.dragStartX=t.x,this.dragStartY=t.y,this.dragLastX=t.x,this.dragLastY=t.y,this.dragLastTs=n,this.dragThrowVx=0,this.dragThrowVy=0,this.dragMoved=!1,e.dragging=!0;try{i.setPointerCapture(a.pointerId)}catch{}this.wake()}onActorUp(e,i,a){if(!(!this.draggingActor||this.dragPointerId!==null&&i.pointerId!==this.dragPointerId)){try{e.hasPointerCapture?.(i.pointerId)&&e.releasePointerCapture(i.pointerId)}catch{}this.finishDrag(a)}}finishDrag(e){if(!this.draggingActor)return;let i=this.draggingActor,a=this.dragHitEl,t=this.dragMoved,n=this.dragThrowVx,s=this.dragThrowVy;if(i.dragging=!1,a?.classList.remove("dragging"),this.draggingActor=null,this.dragHitEl=null,this.dragPointerId=null,e){this.wake();return}let r=Date.now();if(t)i.vx=de(n*.55,-240,240),i.vy=de(Math.min(s*.55,-75),-210,-65),i.scaleX=.88,i.scaleY=1.14,Math.abs(n)>130&&!this.reducedMotion&&(i.spinVel=(n>=0?1:-1)*Math.PI*4.5,i.bubbleText="\u8D77\u98DE\u5566~ \u2726",i.bubbleUntil=r+1500),this.emitRing(i.x,i.y-6,"#38bdf8",22),this.emitSparks(i.x,i.y-16,5,"star");else{if(r-this.lastClickAt<320){this.lastClickAt=0,this.openChatPopup();return}this.lastClickAt=r,this.pokeActor(i,r)}this.wake()}pokeActor(e,i){e.pokeCount++,e.comboCount=i-e.lastPokeAt<1300?e.comboCount+1:1,e.lastPokeAt=i;let a=e.comboCount>=3&&e.pokeCount<5;this.launchJump(e,a?-152:-135,a),this.emitRing(e.x,ke-2,a?"#f472b6":"#38bdf8",24);let t=this.actors.find(n=>n.id!==e.id);if(e.pokeCount>=5)e.sulkUntil=i+7e3,e.bubbleText="\u54FC\uFF01\u987A\u6BDB\u6216\u6295\u5582\u54C4\u6211",e.bubbleUntil=i+3200,t&&(t.dir=e.x>=t.x?1:-1,t.bubbleText="\u522B\u6C14\u5566\u6478\u6478\u5934~",t.bubbleUntil=i+2600);else if(a)e.happyUntil=i+2600,e.bubbleText="\u770B\u6211\u540E\u7A7A\u7FFB \u2726",e.bubbleUntil=i+2e3,this.emitSparks(e.x,e.y-22,7,"note"),this.emitBadge(e.x,e.y-34,`${e.comboCount}x \u2726`,"#f472b6");else{e.happyUntil=i+2e3;let n=["\u5728\u5462 \u2726","\u7075\u611F\u6EE1\u6EE1!","\u6478\u6478\u6211\u6216\u53CC\u51FB\u5FEB\u804A~"];e.bubbleText=n[(e.pokeCount-1)%n.length],e.bubbleUntil=i+1900,this.emitSparks(e.x,e.y-22,5,"star"),t&&Math.random()<.7&&(t.dir=e.x>=t.x?1:-1,this.launchJump(t,-85,!1),t.bubbleText="\u6211\u4E5F\u5728\u54E6 \u2726",t.bubbleUntil=i+1700)}}onActorKeyDown(e,i){i.key==="ArrowLeft"?(i.preventDefault(),e.x=de(e.x-15,24,this.stageW-28),e.dir=-1,this.syncHitBoxes(),this.wake()):i.key==="ArrowRight"?(i.preventDefault(),e.x=de(e.x+15,24,this.stageW-28),e.dir=1,this.syncHitBoxes(),this.wake()):i.key==="ArrowUp"?(i.preventDefault(),e.vy=-120,this.wake()):i.key==="ArrowDown"?(i.preventDefault(),e.y=ke,this.syncHitBoxes(),this.wake()):(i.key==="Enter"||i.key===" ")&&(i.preventDefault(),this.lastInteractAt=Date.now(),this.pokeActor(e,Date.now()),this.wake())}closeMiniMenu(){this.menuHost?.remove(),this.menuHost=null}onActorContextMenu(e,i){if(xt(i.clientX,i.clientY,this.host)){this.enterPassThrough(e);return}i.preventDefault(),i.stopPropagation(),this.lastInteractAt=Date.now(),this.openMiniMenu(e,i.clientX,i.clientY)}openMiniMenu(e,i,a){this.closeMiniMenu();let t=this.opts.isDark,n=document.createElement("div");n.dataset.agyPrismMascot="1",n.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483615;";let s=n.attachShadow({mode:"open"}),r=de(i,10,window.innerWidth-238),l=de(a-306,10,window.innerHeight-314),c=this.dockSide==="right"?"\u5DE6\u4FA7":"\u53F3\u4FA7",d=this.actors.length>=3?"\u4E09\u5BA0\u63A5\u529B / \u629B\u5149\u7403":this.actors.length===2?"\u53CC\u5BA0\u8D34\u8D34 / \u629B\u5149\u7403":"\u539F\u5730\u5F00\u5FC3\u8F6C\u5708";s.innerHTML=`
      <style>
        .m {
          position:fixed;left:${r}px;top:${l}px;pointer-events:auto;min-width:228px;padding:6px;border-radius:14px;
          background:${t?"rgba(16,20,30,0.96)":"rgba(255,255,255,0.98)"};
          border:1px solid ${t?"rgba(148,187,255,0.18)":"rgba(15,23,42,0.12)"};
          box-shadow:0 20px 48px rgba(0,0,0,${t?"0.62":"0.16"}), 0 1px 0 rgba(255,255,255,${t?"0.06":"0.9"}) inset;
          color:${t?"#eceff6":"#0f172a"};
          font:500 12px/1.35 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;
          backdrop-filter:blur(16px);
        }
        button {
          width:100%;border:none;background:transparent;color:inherit;text-align:left;
          padding:6px 8px;border-radius:9px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;font:inherit;
          transition:background 130ms ease, color 130ms ease;
        }
        button:hover, button:focus-visible {
          outline:none;
          background:${t?"rgba(56,189,248,0.14)":"rgba(14,165,233,0.09)"};
          color:${t?"#e0f2fe":"#0c4a6e"};
        }
        .mi-l { display:inline-flex;align-items:center;gap:8px;min-width:0; }
        .mi-ic {
          width:22px;height:22px;border-radius:7px;flex-shrink:0;display:grid;place-items:center;
          background:${t?"rgba(255,255,255,0.05)":"rgba(15,23,42,0.04)"};
          border:1px solid ${t?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.07)"};
        }
        .mi-ic.ic-summary { background:${t?"rgba(14,165,233,0.14)":"rgba(14,165,233,0.09)"}; border-color:${t?"rgba(56,189,248,0.28)":"rgba(14,165,233,0.2)"}; }
        .mi-ic.ic-usage { background:${t?"rgba(16,185,129,0.14)":"rgba(16,185,129,0.09)"}; border-color:${t?"rgba(52,211,153,0.28)":"rgba(16,185,129,0.2)"}; }
        .mi-ic.ic-feed { background:${t?"rgba(251,146,60,0.14)":"rgba(251,146,60,0.09)"}; border-color:${t?"rgba(251,146,60,0.26)":"rgba(251,146,60,0.2)"}; }
        .mi-ic.ic-play { background:${t?"rgba(168,85,247,0.14)":"rgba(168,85,247,0.09)"}; border-color:${t?"rgba(168,85,247,0.26)":"rgba(168,85,247,0.2)"}; }
        .mi-ic.ic-talent { background:${t?"rgba(244,114,182,0.14)":"rgba(244,114,182,0.09)"}; border-color:${t?"rgba(244,114,182,0.26)":"rgba(244,114,182,0.2)"}; }
        .mi-ic.ic-chat { background:${t?"rgba(99,102,241,0.14)":"rgba(99,102,241,0.09)"}; border-color:${t?"rgba(129,140,248,0.26)":"rgba(99,102,241,0.2)"}; }
        .mi-tag {
          font-size:10px;font-weight:600;padding:1.5px 6px;border-radius:999px;flex-shrink:0;
          color:${t?"#94a3b8":"#64748b"};
          background:${t?"rgba(255,255,255,0.06)":"rgba(15,23,42,0.05)"};
        }
        .pm-svg-ico { display:block; flex-shrink:0; }
        hr { border:none;border-top:1px solid ${t?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)"}; margin:5px 4px; }
      </style>
      <div class="m" role="menu" aria-label="\u5BA0\u7269\u4E92\u52A8\u5FEB\u6377\u83DC\u5355">
        <button type="button" role="menuitem" data-a="feed"><span class="mi-l"><span class="mi-ic ic-feed">${Ue("feed","menu",14)}</span><span>\u6295\u5582\u661F\u7CD6 / \u5496\u5561</span></span><span class="mi-tag">\u6D88\u6C14</span></button>
        <button type="button" role="menuitem" data-a="play"><span class="mi-l"><span class="mi-ic ic-play">${Ue("play","menu",14)}</span><span>${d}</span></span><span class="mi-tag">\u4E92\u52A8</span></button>
        <button type="button" role="menuitem" data-a="talent"><span class="mi-l"><span class="mi-ic ic-talent">${Ue("talent","menu",14)}</span><span>\u624D\u827A\u8868\u6F14 / \u653E\u661F\u706B</span></span><span class="mi-tag">\u7279\u6548</span></button>
        <button type="button" role="menuitem" data-a="dock"><span class="mi-l"><span class="mi-ic">${Ue("dock","menu",14)}</span><span>\u79FB\u5230\u8F93\u5165\u6846${c}</span></span><span class="mi-tag">\u907F\u8BA9</span></button>
        <button type="button" role="menuitem" data-a="pause"><span class="mi-l"><span class="mi-ic">${Ue(this.userPaused?"resume":"pause","menu",14)}</span><span>${this.userPaused?"\u6062\u590D\u5BA0\u7269\u52A8\u6548":"\u6682\u505C\u5BA0\u7269\u52A8\u6548"}</span></span><span class="mi-tag">${this.userPaused?"\u9759\u6B62":"\u8FD0\u884C"}</span></button>
        <hr />
        <button type="button" role="menuitem" data-a="summary"><span class="mi-l"><span class="mi-ic ic-summary">${Ue("summary","menu",14)}</span><span>\u603B\u7ED3\u5F53\u524D\u4F1A\u8BDD\u8FDB\u5EA6</span></span><span class="mi-tag">Flash</span></button>
        <button type="button" role="menuitem" data-a="today"><span class="mi-l"><span class="mi-ic ic-usage">${Ue("usage","menu",14)}</span><span>\u4ECA\u65E5\u7528\u91CF\u4E0E\u989D\u5EA6\u5FEB\u62A5</span></span><span class="mi-tag">Flash</span></button>
        <button type="button" role="menuitem" data-a="chat"><span class="mi-l"><span class="mi-ic ic-chat">${Ue("chat","menu",14)}</span><span>\u6253\u5F00\u5BA0\u7269\u5C0F\u804A\u7A97\u53E3\u2026</span></span><span class="mi-tag">\u95EE\u7B54</span></button>
      </div>
    `,document.body.appendChild(n),this.menuHost=n;let h=s.querySelector(".m");h?.addEventListener("keydown",p=>{p.key==="Escape"&&(p.preventDefault(),this.closeMiniMenu())}),h?.addEventListener("click",p=>{let u=p.target?.closest("button[data-a]");if(!u)return;let f=u.dataset.a;if(this.closeMiniMenu(),f==="feed"){let y=Date.now();for(let v of this.actors)v.pokeCount=0,v.sulkUntil=0,v.happyUntil=y+3600,this.launchJump(v,-125,!1),this.emitRing(v.x,ke-2,"#fb7185",24),this.emitSparks(v.x,v.y-22,6,"heart");e.bubbleText=Math.random()>.5?"\u2615 \u771F\u9999~":"\u6EE1\u8840\u590D\u6D3B \u2726",e.bubbleUntil=y+2600,this.actors.filter(v=>v.id!==e.id).forEach((v,x)=>{v.bubbleText=x===0?"\u5206\u6211\u4E00\u9897~ \u2665":"\u80FD\u91CF\u62C9\u6EE1 \u2726",v.bubbleUntil=y+2400}),this.wake()}else if(f==="play")this.triggerSocialInteraction(this.actors.length>=2?Math.random()>.45?"toss":"boop":"wave_jump");else if(f==="talent"){let y=["firework_show","wave_jump","sing"];this.triggerSocialInteraction(y[Math.floor(Math.random()*y.length)])}else f==="pause"?(this.userPaused=!this.userPaused,this.userPaused?(this.stop(),this.render()):this.wake()):f==="dock"?(this.dockSide=this.dockSide==="right"?"left":"right",Hs(this.dockSide),this.host&&(this.host.dataset.dockSide=this.dockSide),this.lastAnchorKey="",this.syncAnchor(this.lastComposerEl)):f==="summary"?(this.openChatPopup(),this.dispatchAsk("session_summary")):f==="today"?(this.openChatPopup(),this.dispatchAsk("today_brief")):f==="chat"&&this.openChatPopup()})}toggleChatPopup(){this.chatHost?this.closeChatPopup():this.openChatPopup()}closeChatPopup(){this.chatHost?.remove(),this.chatHost=null}openChatPopup(){if(this.chatHost){this.renderChatPopup();return}let e=document.createElement("div");e.id=Ji,e.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483608;",e.attachShadow({mode:"open"}),document.body.appendChild(e),this.chatHost=e,this.renderChatPopup()}dispatchAsk(e,i){if(this.chatLoading)return;let a=`mreq-${Date.now()}-${Math.random().toString(36).slice(2,6)}`;this.pendingReqId=a,this.chatLoading=!0,this.lastInteractAt=Date.now();let t=e==="session_summary"?"\u5E2E\u6211\u603B\u7ED3\u4E00\u4E0B\u5F53\u524D\u4F1A\u8BDD\u8FDB\u5EA6":e==="today_brief"?"\u64AD\u62A5\u4E00\u4E0B\u4ECA\u5929\u7684\u7528\u91CF\u4E0E\u989D\u5EA6":e==="cheer"?"\u7ED9\u6211\u6253\u6253\u6C14\u804A\u4E24\u53E5":i||"";t&&this.chatHistory.push({role:"user",text:t});let n=this.actors[0];n&&(n.bubbleText="\u601D\u8003\u56DE\u7B54\u4E2D\u2026",n.bubbleUntil=Date.now()+8e3,n.vy=-80),this.renderChatPopup(),this.wake(),this.opts.onAskAssistant?this.opts.onAskAssistant({requestId:a,kind:e,species:this.activeRoster[0]||this.opts.species,duo:this.activeRoster.length>=2,roster:[...this.activeRoster],question:i,model:this.activeModel,effort:this.activeEffort}):window.setTimeout(()=>{this.receiveAssistantReply({requestId:a,reply:"\u5BA0\u7269\u52A9\u7406\u901A\u9053\u672A\u8FDE\u63A5\uFF0C\u6253\u5F00\u589E\u5F3A\u6A21\u5F0F\u540E\u5373\u53EF\u4F7F\u7528\u6700\u4F4E\u6210\u672C\u6A21\u578B\u6C47\u603B\u95EE\u7B54 \u2726",modelUsed:"offline"})},240)}renderChatPopup(){if(!this.chatHost?.shadowRoot)return;let e=this.opts.isDark,i=this.anchorRect,a=this.effectiveAnchorTop??i?.top??null,t=342,n=i?de(this.dockSide==="left"?i.left+10:i.right-t-10,12,window.innerWidth-t-12):Math.max(12,window.innerWidth-t-24),s=a!==null?Math.max(76,window.innerHeight-a+66):96,r=this.activeModel.toLowerCase()==="auto",l=ja(r?"gemini-3.8-flash":this.activeModel,this.activeEffort),c=l.effectiveEffort==="xhigh"?"XHigh":l.effectiveEffort[0].toUpperCase()+l.effectiveEffort.slice(1),d=l.preset?l.preset.label:l.cliModel,h=r?`\u5F53\u524D\u6A21\u578B\uFF1A${d} \xB7 ${c}\uFF08\u81EA\u52A8\u4F18\u9009\uFF09`:`\u5F53\u524D\u6A21\u578B\uFF1A${d} \xB7 ${c}`,p=this.chatHistory.length>0?this.chatHistory.slice(-6).map(v=>{let x=v.role==="user"?"msg-u":v.role==="partner"?"msg-p2":"msg-p",b=v.role==="user"?"\u4F60":v.role==="partner"?"\u4F19\u4F34":"\u4E3B\u5BA0";return`<div class="msg ${x}"><span class="tag">${b}</span><span class="txt">${Bt(v.text)}</span>${v.meta?`<div class="meta">${Bt(v.meta)}</div>`:""}</div>`}).join(""):'<div class="empty">\u70B9\u4E0A\u65B9\u5FEB\u6377\u5361\u7247\uFF0C\u6216\u76F4\u63A5\u548C\u6211\u804A\u4E24\u53E5 \u2726</div>';this.chatHost.shadowRoot.innerHTML=`
      <style>
        *, *::before, *::after { box-sizing: border-box; }
        .card {
          position: fixed; left: ${n}px; bottom: ${s}px; width: ${t}px; pointer-events: auto;
          border-radius: 15px; padding: 12px 13px;
          background: ${e?"rgba(15, 19, 30, 0.96)":"rgba(255, 255, 255, 0.98)"};
          border: 1px solid ${e?"rgba(125, 211, 252, 0.22)":"rgba(15, 23, 42, 0.12)"};
          box-shadow: 0 22px 54px rgba(0, 0, 0, ${e?"0.64":"0.16"}), 0 1px 0 rgba(255,255,255,${e?"0.06":"0.9"}) inset;
          color: ${e?"#e2e8f0":"#0f172a"};
          font: 500 12px/1.45 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
          backdrop-filter: blur(16px);
        }
        .head { display:flex; align-items:flex-start; justify-content:space-between; gap:8px; margin-bottom:9px; }
        .head-l { display:flex; align-items:center; gap:8px; min-width:0; }
        .brand-ic {
          width:26px; height:26px; border-radius:8px; flex-shrink:0; display:grid; place-items:center;
          background:${e?"linear-gradient(135deg, rgba(56,189,248,0.18), rgba(129,140,248,0.22))":"linear-gradient(135deg, rgba(14,165,233,0.12), rgba(99,102,241,0.14))"};
          border:1px solid ${e?"rgba(125,211,252,0.26)":"rgba(56,189,248,0.26)"};
        }
        .title { font-weight:700; font-size:12.5px; line-height:1.25; }
        .sub { font-size:10px; color:${e?"#94a3b8":"#64748b"}; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:254px; }
        .x { border:none; background:transparent; color:inherit; cursor:pointer; font-size:16px; line-height:1; opacity:0.65; padding:2px 5px; border-radius:6px; }
        .x:hover { opacity:1; background:${e?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.06)"}; }
        .chips { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:9px; }
        .chip {
          display:inline-flex; align-items:center; gap:5px;
          border:1px solid ${e?"rgba(56,189,248,0.26)":"rgba(14,165,233,0.24)"};
          background:${e?"linear-gradient(180deg, rgba(30,41,59,0.78), rgba(15,23,42,0.88))":"linear-gradient(180deg, #ffffff, #f8fbff)"};
          color:${e?"#e0f2fe":"#0f172a"};
          border-radius:10px; padding:4.5px 9px 4.5px 7px; font-size:11px; font-weight:600; cursor:pointer;
          box-shadow:0 1px 2px rgba(15,23,42,${e?"0.28":"0.06"});
          transition:transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
        }
        .chip[data-k="session_summary"] {
          border-color:${e?"rgba(56,189,248,0.32)":"rgba(14,165,233,0.28)"};
        }
        .chip[data-k="today_brief"] {
          border-color:${e?"rgba(52,211,153,0.30)":"rgba(16,185,129,0.28)"};
        }
        .chip[data-k="cheer"] {
          border-color:${e?"rgba(251,191,36,0.30)":"rgba(245,158,11,0.28)"};
        }
        .chip:hover:not(:disabled) {
          transform:translateY(-1px);
          border-color:${e?"rgba(125,211,252,0.55)":"rgba(14,165,233,0.52)"};
          box-shadow:0 4px 12px rgba(14,165,233,${e?"0.20":"0.14"});
        }
        .chip:disabled { opacity:0.5; cursor:wait; }
        .pm-svg-ico { display:block; flex-shrink:0; }
        .msgs { min-height:112px; max-height:260px; overflow-y:auto; display:flex; flex-direction:column; gap:6px; margin-bottom:10px; padding-right:2px; }
        .empty { flex:1; display:flex; align-items:center; justify-content:center; font-size:11.5px; color:${e?"#94a3b8":"#64748b"}; padding:16px 8px; text-align:center; }
        .msg { padding:6px 8.5px; border-radius:9px; font-size:11.5px; word-break:break-word; }
        .msg-u { align-self:flex-end; background:${e?"rgba(139,92,246,0.22)":"rgba(99,102,241,0.12)"}; max-width:86%; }
        .msg-p { align-self:flex-start; background:${e?"rgba(255,255,255,0.06)":"#f1f5f9"}; max-width:92%; }
        .msg-p2 { align-self:flex-start; background:${e?"rgba(45,212,191,0.12)":"rgba(20,184,166,0.10)"}; max-width:88%; }
        .tag { font-size:9.5px; font-weight:700; opacity:0.7; margin-right:5px; }
        .meta { font-size:9.5px; opacity:0.58; margin-top:2px; }
        .loading { font-size:11px; color:#38bdf8; padding:4px 2px; }
        .form { display:flex; gap:6px; }
        .inp {
          flex:1; min-width:0; border-radius:9px; padding:6px 9px; font:inherit; font-size:11.5px; outline:none;
          border:1px solid ${e?"rgba(255,255,255,0.14)":"rgba(15,23,42,0.15)"};
          background:${e?"rgba(255,255,255,0.06)":"#f8fafc"}; color:inherit;
        }
        .inp:focus { border-color:#38bdf8; }
        .send {
          border:none; border-radius:9px; padding:0 12px; font-weight:600; font-size:11.5px; cursor:pointer;
          background:linear-gradient(135deg,#0ea5e9,#8b5cf6); color:#fff;
        }
        .send:disabled { opacity:0.5; cursor:wait; }
      </style>
      <div class="card">
        <div class="head">
          <div class="head-l">
            <span class="brand-ic">${Ue("brand","chat",16)}</span>
            <div>
              <div class="title">\u5BA0\u7269\u4F34\u4FA3\u5FEB\u804A</div>
              <div class="sub" title="${Bt(h)}">${Bt(h)}</div>
            </div>
          </div>
          <button type="button" class="x" aria-label="\u5173\u95ED">\xD7</button>
        </div>
        <div class="chips">
          <button type="button" class="chip" data-k="session_summary" ${this.chatLoading?"disabled":""}>${Ue("summary","chip",15)}<span>\u603B\u7ED3\u5F53\u524D\u8FDB\u5EA6</span></button>
          <button type="button" class="chip" data-k="today_brief" ${this.chatLoading?"disabled":""}>${Ue("usage","chip",15)}<span>\u4ECA\u65E5\u7528\u91CF\u5FEB\u62A5</span></button>
          <button type="button" class="chip" data-k="cheer" ${this.chatLoading?"disabled":""}>${Ue("cheer","chip",15)}<span>\u6253\u6C14\u4E92\u52A8</span></button>
        </div>
        <div class="msgs">
          ${p}
          ${this.chatLoading?`<div class="loading">\u2726 \u5BA0\u7269\u6B63\u5728\u8C03\u7528 ${Bt(d)} \u6574\u7406\u4E2D\u2026</div>`:""}
        </div>
        <div class="form">
          <input class="inp" type="text" placeholder="\u95EE\u5BA0\u7269\u8FDB\u5EA6\u3001\u7528\u91CF\u6216\u968F\u4FBF\u804A\u4E00\u53E5\u2026" ${this.chatLoading?"disabled":""} />
          <button type="button" class="send" ${this.chatLoading?"disabled":""}>\u53D1\u9001</button>
        </div>
      </div>
    `;let u=this.chatHost.shadowRoot;u.querySelector(".x")?.addEventListener("click",()=>this.closeChatPopup());for(let v of u.querySelectorAll(".chip"))v.addEventListener("click",()=>{let x=v.dataset.k;x&&this.dispatchAsk(x)});let f=u.querySelector(".inp"),y=()=>{let v=f?.value.trim()||"";v&&this.dispatchAsk("custom",v)};u.querySelector(".send")?.addEventListener("click",y),f?.addEventListener("keydown",v=>{v.key==="Enter"?(v.preventDefault(),y()):v.key==="Escape"&&this.closeChatPopup()});let m=u.querySelector(".msgs");m&&(m.scrollTop=m.scrollHeight)}emitSparks(e,i,a,t){let n=this.reducedMotion?Math.max(1,Math.ceil(a*.4)):a,s=t==="heart"?["#fb7185","#f472b6"]:t==="spark"||t==="bolt"?["#fbbf24","#f97316","#fde047"]:t==="sweat"?["#38bdf8","#93c5fd"]:t==="note"?["#38bdf8","#a78bfa","#f472b6","#34d399"]:t==="code"?["#38bdf8","#818cf8","#2dd4bf"]:t==="petal"?["#f9a8d4","#c4b5fd","#7dd3fc","#fde68a"]:t==="confetti"?["#38bdf8","#a78bfa","#34d399","#fbbf24","#f472b6"]:["#38bdf8","#a78bfa","#34d399","#fbbf24"],r=["{}","</>","=>","\u2726"],l=["\u266A","\u266C"];for(let c=0;c<n&&!(this.sparks.length>=56);c++)this.sparks.push({x:e+(Math.random()-.5)*16,y:i+(Math.random()-.5)*8,vx:(Math.random()-.5)*(t==="confetti"?88:t==="note"?30:52),vy:-(24+Math.random()*(t==="confetti"?68:t==="note"?22:38)),color:s[c%s.length],r:1.9+Math.random()*1.5,life:1,kind:t,glyph:t==="code"?r[c%r.length]:t==="note"?l[c%l.length]:void 0})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}isSleeping(e){if(this.forceAwakeTaskRunning||fi(this.mood)||this.chatLoading||this.chatHost||this.hovering||this.draggingActor||e<this.celebrateUntil||this.social||this.orb)return!1;let i=new Date(e).getHours(),a=i>=23||i<5?6e4:95e3;return e-this.lastInteractAt>a}wake(){if(!this.isAnimationAllowed()||document.hidden||this.rafId!==null)return;let e=performance.now(),i=a=>{if(!this.isAnimationAllowed()||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.step(t),this.render(),this.rafId=requestAnimationFrame(i)};this.rafId=requestAnimationFrame(i)}step(e){let i=Date.now(),a=this.forceAwakeTaskRunning||fi(this.mood)||this.chatLoading,t=this.isSleeping(i),n=(()=>{let s=new Date(i).getHours();return s>=23||s<5})();if(!t&&!this.draggingActor&&!this.social&&!this.orb&&i>=this.nextSocialAt&&(this.actors.length>=2?this.triggerSocialInteraction(a?"cheer_duo":void 0):a?this.nextSocialAt=i+9e3:this.triggerSocialInteraction()),this.social&&i>=this.social.untilMs&&(this.social=null),this.social){if(this.social.phase+=e,this.social.kind==="sing")for(let s of this.actors)s.dragging||(s.vx*=Math.pow(.08,e),s.tilt=Math.sin(this.social.phase*4.2+s.id)*(this.reducedMotion?.04:.14),Math.random()<e*1.4&&this.emitSparks(s.x,s.y-24,1,"note"));else if(this.actors.length>=2&&!this.actors[0].dragging&&!this.actors[1].dragging){let[s,r,l]=this.actors;if(this.social.kind==="boop"){let c=(s.x+r.x)*.5,d=r.x-s.x;if(Math.abs(d)>30){let p=d>=0?1:-1;s.vx=p*48,r.vx=-p*48,s.dir=p,r.dir=-p}else if(s.vx=0,r.vx=0,!this.social.spoken){this.social.spoken=!0,this.launchJump(s,-115,!1),this.launchJump(r,-115,!1),s.happyUntil=i+2600,r.happyUntil=i+2600;let p=Ka[Math.floor(Math.random()*Ka.length)];s.bubbleText=p[0],s.bubbleUntil=i+2200,window.setTimeout(()=>{!this.destroyed&&this.actors[1]&&(this.actors[1].bubbleText=p[1],this.actors[1].bubbleUntil=Date.now()+2300)},340),l&&!l.dragging&&(this.launchJump(l,-110,!1),l.dir=c>=l.x?1:-1,l.happyUntil=i+2600,l.bubbleText="\u5E26\u4E0A\u6211~ \u2665",l.bubbleUntil=i+2100),this.emitRing(c,ke-12,"#f472b6",28),this.emitSparks(c,ke-24,8,"heart")}}else if(this.social.kind==="chase"){let c=Math.sin(this.social.phase*1.4)>=0?1:-1;s.vx=c*56,s.dir=c;let d=s.x>=r.x?1:-1;if(r.vx=d*50,r.dir=d,l&&!l.dragging){let h=r.x>=l.x?1:-1;l.vx=h*46,l.dir=h}Math.random()<e*2.5&&this.emitSparks(s.x-c*8,ke-4,1,"star")}}}if(this.orb&&this.actors.length>=2){let s=this.orb;s.trail.push({x:s.x,y:s.y}),s.trail.length>10&&s.trail.shift(),s.vy+=380*e,s.x+=s.vx*e,s.y+=s.vy*e;let r=this.actors[s.targetActorIdx];if(r&&Math.hypot(s.x-r.x,s.y-(r.y-16))<=22)if(this.launchJump(r,-105,!1),r.happyUntil=i+1800,this.emitRing(s.x,s.y,s.color,20),this.emitSparks(s.x,s.y,6,"star"),s.bouncesLeft>0){let l=(s.targetActorIdx+1)%this.actors.length,d=this.actors[l].x-r.x,h=["#38bdf8","#a78bfa","#34d399","#f472b6"];s.vx=d/.72,s.vy=-135,s.targetActorIdx=l,s.bouncesLeft--,s.color=h[l%h.length],r.dir=d>=0?1:-1,r.bubbleText=s.bouncesLeft===0?"\u6F02\u4EAE\uFF01\u2726":"\u63A5\u62DB~",r.bubbleUntil=i+1500}else this.orb=null;else(s.y>ke+6||s.x<4||s.x>this.stageW-4)&&(this.orb=null)}for(let s of this.actors){let r=this.reducedMotion?.55:this.isTurboStream?1.35:this.isSprintPhase?1.2:1;if(s.phase+=e*(a?6.2:t?1.4:3.5)*r,s.blinkTimer-=e,s.blinkTimer<=-.14&&(s.blinkTimer=2.2+Math.random()*3.6),s.scaleX+=(1-s.scaleX)*Math.min(1,e*11),s.scaleY+=(1-s.scaleY)*Math.min(1,e*11),(Math.abs(s.spinVel)>.1||Math.abs(s.spin)>.02)&&(s.spin+=s.spinVel*e,Math.abs(s.spin)>=Math.PI*2&&(s.spin=0,s.spinVel=0)),this.social?.kind!=="sing"){let c=this.reducedMotion?0:s.dragging?de(s.vx*.002,-.22,.22):this.isTurboStream||this.isSprintPhase?s.dir*.11:de(s.vx*.0024,-.14,.14);s.tilt+=(c-s.tilt)*Math.min(1,e*9)}if(s.dragging)continue;(s.y<ke||s.vy<0)&&(s.vy+=440*e,s.y+=s.vy*e,s.y>=ke&&(s.y=ke,Math.abs(s.vy)>65?(s.scaleX=1.18,s.scaleY=.83,s.vy=-s.vy*.34):(s.scaleX=1.07,s.scaleY=.94,s.vy=0),s.spin=0,s.spinVel=0)),(!this.social||this.social.kind==="toss"||this.social.kind==="cheer_duo"||this.social.kind==="wave_jump"||this.social.kind==="stretch"||this.social.kind==="firework_show")&&(t?(s.vx*=Math.pow(.1,e),Math.random()<e*.85&&this.sparks.push({x:s.x+8,y:s.y-24,vx:6,vy:-14,color:this.opts.isDark?"#93c5fd":"#6366f1",r:2.2,life:1,kind:n?"bubble":"zzz"})):a?(s.vx*=Math.pow(.1,e),this.mood==="running_tool"?this.activeToolKind==="code"&&Math.random()<e*2.1?this.emitSparks(s.x+s.dir*8,s.y-20,1,"code"):this.activeToolKind==="search"&&Math.random()<e*1.4?this.emitSparks(s.x+s.dir*6,s.y-22,1,"star"):Math.random()<e*2.8&&this.emitSparks(s.x+s.dir*8,s.y-18,1,"spark"):this.mood==="thinking"&&Math.random()<e*1.5&&this.emitSparks(s.x,s.y-28,1,"star"),this.isTurboStream&&Math.random()<e*2.2&&this.emitSparks(s.x-s.dir*10,s.y-12,1,"bolt")):this.hovering?(s.dir=this.pointerX>=s.x?1:-1,s.vx*=Math.pow(.15,e)):s.y>=ke&&Math.abs(s.vx)>45?s.vx*=Math.pow(.18,e):Math.random()<e*.48&&(Math.random()<.45?(s.vx=(Math.random()>.5?1:-1)*(16+Math.random()*16),s.dir=s.vx>=0?1:-1):s.vx=0)),s.x+=s.vx*e,s.x<24?(s.x=24,s.vx=Math.abs(s.vx)*.72,s.scaleX=.88,s.scaleY=1.12,s.dir=1):s.x>this.stageW-30&&(s.x=this.stageW-30,s.vx=-Math.abs(s.vx)*.72,s.scaleX=.88,s.scaleY=1.12,s.dir=-1)}if(this.actors.length>=2){let s=this.social?.kind==="boop"?28:38;for(let r=0;r<this.actors.length;r++)for(let l=r+1;l<this.actors.length;l++){let c=this.actors[r],d=this.actors[l];if(c.dragging||d.dragging)continue;let h=d.x-c.x;if(Math.abs(h)<s){let p=h===0?r%2===0?1:-1:h>0?1:-1,u=(s-Math.abs(h))*.5*p;c.x=de(c.x-u,24,this.stageW-30),d.x=de(d.x+u,24,this.stageW-30)}}}for(let s=this.sparks.length-1;s>=0;s--){let r=this.sparks[s];r.x+=r.vx*e,r.y+=r.vy*e,(r.kind==="star"||r.kind==="confetti"||r.kind==="spark"||r.kind==="petal")&&(r.vy+=(r.kind==="petal"?35:85)*e),r.kind==="sweat"&&(r.vy+=120*e);let l=r.kind==="zzz"||r.kind==="bubble"||r.kind==="note"?.58:r.kind==="code"||r.kind==="petal"?.85:r.kind==="confetti"?.95:1.45;r.life-=e*l,r.life<=0&&this.sparks.splice(s,1)}for(let s=this.rings.length-1;s>=0;s--){let r=this.rings[s];r.r+=(r.maxR-r.r)*Math.min(1,e*6.5),r.life-=e*1.9,r.life<=0&&this.rings.splice(s,1)}for(let s=this.badges.length-1;s>=0;s--){let r=this.badges[s];r.y+=r.vy*e,r.vy*=Math.pow(.25,e),r.life-=e*.72,r.life<=0&&this.badges.splice(s,1)}}render(){let e=this.ctx;if(!e)return;e.setTransform(2,0,0,2,0,0),e.clearRect(0,0,this.stageW,ut);let i=Date.now(),a=this.isSleeping(i);for(let t of this.rings)e.save(),e.globalAlpha=de(t.life*.65,0,.65),e.strokeStyle=t.color,e.lineWidth=1.5,e.beginPath(),e.ellipse(t.x,t.y,t.r,t.r*.36,0,0,Math.PI*2),e.stroke(),e.restore();for(let t of this.actors)this.drawActor(e,t,i,a);if(this.renderBubbles(e,i),this.syncHitBoxes(),this.orb){let t=this.orb;e.save();for(let s=0;s<t.trail.length;s++){let r=(s+1)/t.trail.length;e.fillStyle=t.color,e.globalAlpha=r*.35,e.beginPath(),e.arc(t.trail[s].x,t.trail[s].y,1.5+r*2.5,0,Math.PI*2),e.fill()}e.globalAlpha=1;let n=e.createRadialGradient(t.x-1,t.y-1,.5,t.x,t.y,5.5);n.addColorStop(0,"#ffffff"),n.addColorStop(.55,t.color),n.addColorStop(1,"rgba(56,189,248,0)"),e.fillStyle=n,e.beginPath(),e.arc(t.x,t.y,5.5,0,Math.PI*2),e.fill(),e.restore()}for(let t of this.sparks)e.save(),e.globalAlpha=de(t.life,0,1),e.fillStyle=t.color,t.kind==="zzz"?(e.font="700 9px -apple-system, sans-serif",e.fillText("z",t.x,t.y)):t.kind==="note"?(e.font="700 10.5px -apple-system, sans-serif",e.fillText(t.glyph||"\u266A",t.x-3,t.y+3)):t.kind==="code"?(e.font="700 8px ui-monospace, SFMono-Regular, Menlo, monospace",e.fillText(t.glyph||"</>",t.x-5,t.y+2)):t.kind==="bubble"?(e.strokeStyle=t.color,e.lineWidth=1,e.beginPath(),e.arc(t.x,t.y,t.r+.8,0,Math.PI*2),e.stroke()):t.kind==="heart"?(e.font="700 10px -apple-system, sans-serif",e.fillText("\u2665",t.x-3,t.y+3)):t.kind==="confetti"?(e.translate(t.x,t.y),e.rotate(t.life*6),e.fillRect(-t.r,-t.r*.55,t.r*2,t.r*1.1)):t.kind==="petal"?(e.translate(t.x,t.y),e.rotate(t.life*4),e.beginPath(),e.ellipse(0,0,t.r*1.25,t.r*.55,0,0,Math.PI*2),e.fill()):t.kind==="bolt"?(e.strokeStyle=t.color,e.lineWidth=1.4,e.lineCap="round",e.beginPath(),e.moveTo(t.x+1.5,t.y-3.5),e.lineTo(t.x-1.2,t.y),e.lineTo(t.x+1.2,t.y),e.lineTo(t.x-1.5,t.y+3.5),e.stroke()):t.kind==="sweat"?(e.beginPath(),e.ellipse(t.x,t.y,1.6,2.6,0,0,Math.PI*2),e.fill()):(e.beginPath(),e.arc(t.x,t.y,t.r,0,Math.PI*2),e.fill()),e.restore();for(let t of this.badges)e.save(),e.globalAlpha=de(t.life*1.25,0,1),e.font='700 9px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',e.textAlign="center",e.textBaseline="middle",e.fillStyle=t.color,e.fillText(t.text,t.x,t.y),e.restore()}drawActor(e,i,a,t){let n=a<i.sulkUntil,s=a<i.happyUntil||a<this.celebrateUntil,r=this.forceAwakeTaskRunning||fi(this.mood)||this.chatLoading,l=this.reducedMotion?.35:1,c=i.dragging?Math.sin(i.phase*2)*1.6*l:t?Math.sin(i.phase)*.6*l:Math.abs(Math.sin(i.phase))*(r?-4.2:i.vx!==0?-2.8:-1.3)*l,d=a<i.shakeUntil&&!this.reducedMotion?Math.sin(a*.055)*2.2:0;if(e.save(),e.translate(i.x+d,i.y+c),e.fillStyle=this.opts.isDark?"rgba(0,0,0,0.36)":"rgba(15,23,42,0.14)",e.beginPath(),e.ellipse(0,2-c*.4,11.5*i.scale,2.8,0,0,Math.PI*2),e.fill(),r&&(this.isTurboStream||this.isSprintPhase)&&!this.reducedMotion){e.save(),e.strokeStyle=this.isTurboStream?"rgba(56, 189, 248, 0.55)":"rgba(245, 158, 11, 0.48)",e.lineWidth=1.2,e.lineCap="round";for(let p=0;p<3;p++){let u=-5-p*5.2,f=7+(Math.sin(i.phase*1.4+p)+1)*3.5;e.beginPath(),e.moveTo(-i.dir*12,u),e.lineTo(-i.dir*(12+f),u),e.stroke()}e.restore()}if(e.scale(i.scale*i.scaleX,i.scale*i.scaleY),(i.tilt!==0||i.spin!==0)&&(e.translate(0,-11),e.rotate(i.tilt+i.spin),e.translate(0,11)),r){if(e.save(),this.mood==="waiting_subagent"||this.activeToolKind==="subagent")for(let p of[0,.5]){let u=(i.phase*.38+p)%1;e.strokeStyle=`rgba(167, 139, 250, ${(1-u)*.85})`,e.lineWidth=1.35,e.beginPath(),e.arc(0,-24,4+u*11,Math.PI*1.18,Math.PI*1.82),e.stroke()}else if(this.mood==="running_tool"&&this.activeToolKind==="search"){let p=Math.sin(i.phase*.85)*6.5,u=-27+Math.cos(i.phase*.85)*1.6;e.strokeStyle="#38bdf8",e.lineWidth=1.45,e.beginPath(),e.arc(p,u,3.6,0,Math.PI*2),e.stroke(),e.beginPath(),e.moveTo(p+2.6,u+2.6),e.lineTo(p+5.1,u+5.1),e.stroke()}else if(this.mood==="running_tool"&&this.activeToolKind==="code"){e.strokeStyle="#818cf8",e.lineWidth=1.45,e.lineCap="round";let p=Math.sin(i.phase*1.1)*1.4;e.beginPath(),e.moveTo(-6,-29+p),e.lineTo(-9,-26.5+p),e.lineTo(-6,-24+p),e.moveTo(6,-29-p),e.lineTo(9,-26.5-p),e.lineTo(6,-24-p),e.stroke()}else if(this.mood==="running_tool")e.strokeStyle="#f59e0b",e.lineWidth=1.5,e.setLineDash([5,3]),e.beginPath(),e.ellipse(0,-26,10,3.2,i.phase*.45,0,Math.PI*2),e.stroke();else{let p=["#38bdf8","#a78bfa","#34d399"];for(let u=0;u<3;u++){let f=i.phase*.55+u*Math.PI*2/3,y=Math.cos(f)*9.5,m=-26.5+Math.sin(f)*2.8;e.fillStyle=p[u],e.beginPath(),e.arc(y,m,1.8,0,Math.PI*2),e.fill()}}e.restore()}else if(this.mood==="low_quota"||this.mood==="high_ctx"||this.contextWaterlinePct>=80){let p=-28+Math.sin(i.phase*1.4)*1.5;e.fillStyle="#f59e0b",e.beginPath(),e.moveTo(0,p-3),e.lineTo(2.4,p),e.lineTo(0,p+3),e.lineTo(-2.4,p),e.closePath(),e.fill()}let h=i.blinkTimer<=0||t;i.species==="prism-sprite"?this.drawPrismSprite(e,i,h,n,s):i.species==="quantum-fox"?this.drawQuantumFox(e,i,h,n,s):i.species==="astro-owl"?this.drawAstroOwl(e,i,h,n,s):i.species==="nebula-cat"?this.drawNebulaCat(e,i,h,n,s):i.species==="cyber-shiba"?this.drawCyberShiba(e,i,h,n,s):i.species==="aurora-dragon"?this.drawAuroraDragon(e,i,h,n,s):i.species==="star-bunny"?this.drawStarBunny(e,i,h,n,s):this.drawCrystalSlime(e,i,h,n,s),e.restore()}renderBubbles(e,i){let a=[],t=this.actors.filter(n=>n.bubbleText&&i<n.bubbleUntil).sort((n,s)=>n.x-s.x);if(t.length!==0){e.save(),e.font='600 9.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';for(let n of t){let s=e.measureText(n.bubbleText).width,r=Math.min(this.stageW-10,s+12),l=17,c=de(n.x-r/2,4,this.stageW-r-4),d=Math.max(2,n.y-49);for(let h of a){let p=c<h.right+4&&c+r>h.left-4,u=d<h.bottom+2&&d+l>h.top-2;if(p&&u){let f=de(h.right+4,4,this.stageW-r-4);f>=h.right+2?c=f:d=Math.max(1,h.top-l-2)}}a.push({left:c,right:c+r,top:d,bottom:d+l}),e.fillStyle=this.opts.isDark?"rgba(17, 22, 34, 0.94)":"rgba(255, 255, 255, 0.96)",e.strokeStyle=this.opts.isDark?"rgba(125, 211, 252, 0.42)":"rgba(15, 23, 42, 0.16)",e.lineWidth=1,e.beginPath(),e.roundRect(c,d,r,l,8.5),e.fill(),e.stroke(),e.fillStyle=this.opts.isDark?"#e2e8f0":"#0f172a",e.textAlign="center",e.textBaseline="middle",e.fillText(n.bubbleText,c+r/2,d+l/2+.5,r-8)}e.restore()}}drawEyes(e,i,a,t,n){e.strokeStyle="#0f172a",e.fillStyle="#0f172a",e.lineWidth=1.5,e.lineCap="round";for(let s of[-3.6,3.6])i?(e.beginPath(),e.moveTo(s-2,n),e.lineTo(s+2,n),e.stroke()):t?(e.beginPath(),e.arc(s,n+1,2,Math.PI*1.15,Math.PI*1.85),e.stroke()):(e.beginPath(),e.arc(s,n,1.55,0,Math.PI*2),e.fill(),e.fillStyle="#ffffff",e.beginPath(),e.arc(s+.45,n-.5,.55,0,Math.PI*2),e.fill(),e.fillStyle="#0f172a");a&&(e.fillStyle="rgba(251, 113, 133, 0.55)",e.beginPath(),e.arc(-6.5,n+2.5,2,0,Math.PI*2),e.arc(6.5,n+2.5,2,0,Math.PI*2),e.fill())}drawPrismSprite(e,i,a,t,n){let s=Math.sin(i.phase*2.2)*3.2;e.fillStyle="rgba(56, 189, 248, 0.58)",e.beginPath(),e.moveTo(-10,-13),e.lineTo(-18,-19+s),e.lineTo(-12,-8),e.closePath(),e.fill(),e.fillStyle="rgba(167, 139, 250, 0.58)",e.beginPath(),e.moveTo(10,-13),e.lineTo(18,-19-s),e.lineTo(12,-8),e.closePath(),e.fill();let r=e.createLinearGradient(-10,-24,10,-2);r.addColorStop(0,"#7dd3fc"),r.addColorStop(.55,"#a78bfa"),r.addColorStop(1,"#34d399"),e.fillStyle=r,e.beginPath(),e.moveTo(0,-25),e.lineTo(11,-12),e.lineTo(7,-2),e.lineTo(-7,-2),e.lineTo(-11,-12),e.closePath(),e.fill(),e.strokeStyle="rgba(255,255,255,0.75)",e.lineWidth=1.1,e.stroke(),this.drawEyes(e,a,t,n,-11)}drawQuantumFox(e,i,a,t,n){let s=Math.sin(i.phase*1.9)*3.8;e.fillStyle="#fb923c",e.beginPath(),e.ellipse(-10*i.dir,-7+s*.4,7.2,4.3,-.4*i.dir,0,Math.PI*2),e.fill(),e.fillStyle="#fef3c7",e.beginPath(),e.arc(-15.2*i.dir,-8+s*.5,2.6,0,Math.PI*2),e.fill(),e.fillStyle="#f97316",e.beginPath(),e.roundRect(-9,-15,18,14,7),e.fill(),e.beginPath(),e.moveTo(-8,-14),e.lineTo(-10,-23),e.lineTo(-2,-16),e.moveTo(8,-14),e.lineTo(10,-23),e.lineTo(2,-16),e.fill(),e.fillStyle="#fff7ed",e.beginPath(),e.ellipse(0,-6.5,7,4.6,0,0,Math.PI*2),e.fill(),this.drawEyes(e,a,t,n,-10.5)}drawAstroOwl(e,i,a,t,n){let s=e.createLinearGradient(0,-23,0,-1);s.addColorStop(0,"#6366f1"),s.addColorStop(1,"#312e81"),e.fillStyle=s,e.beginPath(),e.ellipse(0,-11,10.5,11.5,0,0,Math.PI*2),e.fill(),e.beginPath(),e.moveTo(-7,-19),e.lineTo(-10,-24),e.lineTo(-3,-21),e.moveTo(7,-19),e.lineTo(10,-24),e.lineTo(3,-21),e.fill(),e.fillStyle="#e0e7ff",e.beginPath(),e.ellipse(0,-6.5,6.2,5.2,0,0,Math.PI*2),e.fill(),e.fillStyle="#ffffff",e.beginPath(),e.arc(-3.6,-13,3.2,0,Math.PI*2),e.arc(3.6,-13,3.2,0,Math.PI*2),e.fill(),this.drawEyes(e,a,t,n,-13),e.fillStyle="#fbbf24",e.beginPath(),e.moveTo(-1.8,-10.5),e.lineTo(1.8,-10.5),e.lineTo(0,-8.2),e.closePath(),e.fill()}drawCrystalSlime(e,i,a,t,n){let s=Math.sin(i.phase*1.6)*.085;e.save(),e.scale(1+s,1-s);let r=e.createRadialGradient(-3,-15,2,0,-9,13);r.addColorStop(0,"#a5f3fc"),r.addColorStop(.55,"#2dd4bf"),r.addColorStop(1,"#0284c7"),e.fillStyle=r,e.beginPath(),e.moveTo(-11,-3),e.quadraticCurveTo(-12,-16,0,-21),e.quadraticCurveTo(12,-16,11,-3),e.quadraticCurveTo(0,0,-11,-3),e.closePath(),e.fill(),e.fillStyle="rgba(255,255,255,0.68)",e.beginPath(),e.ellipse(-4.5,-14,2.5,1.4,-.5,0,Math.PI*2),e.fill(),this.drawEyes(e,a,t,n,-9.5),e.restore()}drawNebulaCat(e,i,a,t,n){let s=Math.sin(i.phase*1.8)*3.4;e.save(),e.strokeStyle="#a855f7",e.lineWidth=3.1,e.lineCap="round",e.beginPath(),e.moveTo(-7.5*i.dir,-4.5),e.quadraticCurveTo(-15.5*i.dir,-8+s*.4,-14.2*i.dir,-16+s*.7),e.stroke(),e.fillStyle="#f5d0fe",e.beginPath(),e.arc(-14.2*i.dir,-16+s*.7,1.8,0,Math.PI*2),e.fill(),e.restore(),e.fillStyle="#9333ea",e.beginPath(),e.moveTo(-8.5,-14.5),e.lineTo(-10.2,-23.5),e.lineTo(-2.8,-17.5),e.moveTo(8.5,-14.5),e.lineTo(10.2,-23.5),e.lineTo(2.8,-17.5),e.fill(),e.fillStyle="#fbcfe8",e.beginPath(),e.moveTo(-7.6,-15.6),e.lineTo(-8.8,-21),e.lineTo(-4.2,-17.2),e.moveTo(7.6,-15.6),e.lineTo(8.8,-21),e.lineTo(4.2,-17.2),e.fill();let r=e.createLinearGradient(0,-20,0,-1);r.addColorStop(0,"#c084fc"),r.addColorStop(.6,"#e9d5ff"),r.addColorStop(1,"#faf5ff"),e.fillStyle=r,e.beginPath(),e.roundRect(-9.5,-17.5,19,16.2,8.2),e.fill(),e.strokeStyle="rgba(147, 51, 234, 0.25)",e.lineWidth=.9,e.stroke(),e.strokeStyle="#38bdf8",e.lineWidth=1.6,e.beginPath(),e.moveTo(-6.2,-4.4),e.quadraticCurveTo(0,-2.2,6.2,-4.4),e.stroke(),e.fillStyle="#fbbf24",e.beginPath(),e.arc(0,-3,1.9,0,Math.PI*2),e.fill(),e.strokeStyle="rgba(107, 33, 168, 0.45)",e.lineWidth=.85,e.beginPath(),e.moveTo(-7.2,-9.8),e.lineTo(-11.2,-10.5),e.moveTo(-7.2,-8.2),e.lineTo(-11,-8),e.moveTo(7.2,-9.8),e.lineTo(11.2,-10.5),e.moveTo(7.2,-8.2),e.lineTo(11,-8),e.stroke(),this.drawEyes(e,a,t,n,-11.4),e.fillStyle="#f472b6",e.beginPath(),e.moveTo(-1.3,-9),e.lineTo(1.3,-9),e.lineTo(0,-7.8),e.closePath(),e.fill()}drawCyberShiba(e,i,a,t,n){let s=Math.sin(i.phase*2.4)*2.6;e.fillStyle="#f59e0b",e.beginPath(),e.arc(-10.5*i.dir,-9.5+s*.45,4.3,0,Math.PI*2),e.fill(),e.fillStyle="#fef3c7",e.beginPath(),e.arc(-10.5*i.dir,-9.5+s*.45,1.8,0,Math.PI*2),e.fill(),e.fillStyle="#d97706",e.beginPath(),e.moveTo(-8.4,-15),e.lineTo(-9.6,-23.2),e.lineTo(-2.5,-17.6),e.moveTo(8.4,-15),e.lineTo(9.6,-23.2),e.lineTo(2.5,-17.6),e.fill(),e.fillStyle="#fde68a",e.beginPath(),e.moveTo(-7.3,-15.8),e.lineTo(-8.2,-20.6),e.lineTo(-4.1,-17.3),e.moveTo(7.3,-15.8),e.lineTo(8.2,-20.6),e.lineTo(4.1,-17.3),e.fill();let r=e.createLinearGradient(0,-19,0,-1);r.addColorStop(0,"#f59e0b"),r.addColorStop(1,"#ea580c"),e.fillStyle=r,e.beginPath(),e.roundRect(-10,-17.5,20,16.2,8.2),e.fill(),e.fillStyle="#fffbeb",e.beginPath(),e.ellipse(0,-6.2,7.6,5.1,0,0,Math.PI*2),e.fill(),e.beginPath(),e.ellipse(-4.6,-9.2,3.6,2.8,-.25,0,Math.PI*2),e.ellipse(4.6,-9.2,3.6,2.8,.25,0,Math.PI*2),e.fill(),e.fillStyle="#fef3c7",e.beginPath(),e.ellipse(-3.6,-14.4,1.6,.95,-.15,0,Math.PI*2),e.ellipse(3.6,-14.4,1.6,.95,.15,0,Math.PI*2),e.fill(),e.fillStyle="#0ea5e9",e.beginPath(),e.moveTo(-3.8,-3.8),e.lineTo(0,-2.5),e.lineTo(-3.8,-1.2),e.moveTo(3.8,-3.8),e.lineTo(0,-2.5),e.lineTo(3.8,-1.2),e.fill(),e.fillStyle="#e0f2fe",e.beginPath(),e.arc(0,-2.5,1.15,0,Math.PI*2),e.fill(),this.drawEyes(e,a,t,n,-11.3),e.fillStyle="#1e293b",e.beginPath(),e.ellipse(0,-8.8,1.5,1.05,0,0,Math.PI*2),e.fill(),e.strokeStyle="#1e293b",e.lineWidth=1.05,e.beginPath(),e.arc(-1.1,-7.4,1.2,0,Math.PI*.85),e.stroke(),e.beginPath(),e.arc(1.1,-7.4,1.2,Math.PI*.15,Math.PI),e.stroke()}drawAuroraDragon(e,i,a,t,n){let s=Math.sin(i.phase*2.2)*3.2;e.fillStyle="rgba(56, 189, 248, 0.48)",e.strokeStyle="rgba(167, 139, 250, 0.85)",e.lineWidth=.9,e.beginPath(),e.moveTo(-8.5,-12.5),e.lineTo(-17.8,-19.5+s),e.lineTo(-14.2,-9.8+s*.5),e.closePath(),e.fill(),e.stroke(),e.beginPath(),e.moveTo(8.5,-12.5),e.lineTo(17.8,-19.5-s),e.lineTo(14.2,-9.8-s*.5),e.closePath(),e.fill(),e.stroke();let r=-6+Math.sin(i.phase*1.7)*2.4;e.strokeStyle="#10b981",e.lineWidth=2.8,e.lineCap="round",e.beginPath(),e.moveTo(-7.8*i.dir,-4.2),e.quadraticCurveTo(-13.5*i.dir,-3.5,-15.5*i.dir,r),e.stroke(),e.fillStyle="#67e8f9",e.beginPath(),e.moveTo(-15.5*i.dir,r-2.6),e.lineTo(-18*i.dir,r),e.lineTo(-15.5*i.dir,r+2.6),e.lineTo(-13.5*i.dir,r),e.closePath(),e.fill(),e.strokeStyle="#fbbf24",e.lineWidth=2.1,e.lineCap="round",e.beginPath(),e.moveTo(-5.2,-18.5),e.quadraticCurveTo(-8,-23.5,-6,-24.5),e.moveTo(5.2,-18.5),e.quadraticCurveTo(8,-23.5,6,-24.5),e.stroke();let l=e.createLinearGradient(-8,-20,8,-1);l.addColorStop(0,"#34d399"),l.addColorStop(.55,"#10b981"),l.addColorStop(1,"#0ea5e9"),e.fillStyle=l,e.beginPath(),e.roundRect(-9.2,-19,18.4,17.8,8),e.fill(),e.fillStyle="#ecfdf5",e.beginPath(),e.ellipse(0,-6.2,5.5,4.7,0,0,Math.PI*2),e.fill(),e.strokeStyle="rgba(16, 185, 129, 0.28)",e.lineWidth=.8,e.beginPath(),e.moveTo(-3.6,-7.2),e.lineTo(3.6,-7.2),e.moveTo(-3.8,-5),e.lineTo(3.8,-5),e.stroke(),e.fillStyle="#fef08a",e.beginPath(),e.moveTo(0,-17.4),e.lineTo(1.5,-15.6),e.lineTo(0,-13.8),e.lineTo(-1.5,-15.6),e.closePath(),e.fill(),this.drawEyes(e,a,t,n,-11.5)}drawStarBunny(e,i,a,t,n){let s=Math.sin(i.phase*1.9)*.12;e.fillStyle="#fce7f3",e.beginPath(),e.arc(-9.6*i.dir,-5.8,3.3,0,Math.PI*2),e.fill();for(let l of[-1,1])e.save(),e.translate(l*3.8,-16.2),e.rotate(l*(.14+s*l)),e.fillStyle="#fff5f9",e.strokeStyle="rgba(236, 72, 153, 0.26)",e.lineWidth=.9,e.beginPath(),e.ellipse(0,-6.2,2.7,6.8,0,0,Math.PI*2),e.fill(),e.stroke(),e.fillStyle="#f9a8d4",e.beginPath(),e.ellipse(0,-6,1.35,4.4,0,0,Math.PI*2),e.fill(),e.restore();let r=e.createLinearGradient(0,-18,0,-1);r.addColorStop(0,"#ffffff"),r.addColorStop(.65,"#fdf2f8"),r.addColorStop(1,"#fbcfe8"),e.fillStyle=r,e.beginPath(),e.ellipse(0,-9.6,9.6,8.6,0,0,Math.PI*2),e.fill(),e.strokeStyle="rgba(236, 72, 153, 0.24)",e.lineWidth=.9,e.stroke(),e.fillStyle="rgba(244, 114, 182, 0.34)",e.beginPath(),e.ellipse(-5.8,-8.5,2,1.2,0,0,Math.PI*2),e.ellipse(5.8,-8.5,2,1.2,0,0,Math.PI*2),e.fill(),this.drawEyes(e,a,t,n,-10.8),e.fillStyle="#ec4899",e.beginPath(),e.arc(0,-8.6,1.05,0,Math.PI*2),e.fill(),e.strokeStyle="#db2777",e.lineWidth=.95,e.beginPath(),e.arc(-1,-7.4,1.05,0,Math.PI*.9),e.stroke(),e.beginPath(),e.arc(1,-7.4,1.05,Math.PI*.1,Math.PI),e.stroke()}};function wi(o){return`<div class="cv-pop-switch">${[{id:"context",label:"\u4E0A\u4E0B\u6587"},{id:"speed",label:"\u901F\u5EA6"},{id:"usage",label:"\u7528\u91CF"},{id:"task",label:"\u4EFB\u52A1"}].map(i=>`<button type="button" class="cv-pop-sw-btn${i.id===o?" is-active":""}" data-pop-switch="${i.id}">${i.label}</button>`).join("")}</div>`}var it=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function ee(o){return String(o).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function z(o){let e=Math.abs(o),i=o<0?"-":"";return e>=1e9?`${i}${(e/1e9).toFixed(2)}B`:e>=1e6?`${i}${(e/1e6).toFixed(2)}M`:e>=1e3?`${i}${(e/1e3).toFixed(1)}K`:`${i}${Math.round(e)}`}function We(o,e=!1){return!Number.isFinite(o)||o<=0?"$0.000":e?o<.001?`$${o.toFixed(4)}`:`$${o.toFixed(3)}`:o<.01?`$${o.toFixed(4)}`:`$${o.toFixed(2)}`}function xi(o){if(!o||o<=0)return"\u2014";if(o<1e3)return`${Math.round(o)}ms`;let e=o/1e3;return e<10?`\u2248${e.toFixed(1)} \u79D2`:`\u2248${Math.round(e)} \u79D2`}function at(o){return!o||o<=0?"\u2014":o<1e3?`${Math.round(o)}ms`:`${(o/1e3).toFixed(1)}s`}function wt(o){if(!o||o<=0)return"\u2014";let e=new Date(o),i=new Date,a=String(e.getHours()).padStart(2,"0"),t=String(e.getMinutes()).padStart(2,"0"),n=String(e.getSeconds()).padStart(2,"0");if(e.getFullYear()===i.getFullYear()&&e.getMonth()===i.getMonth()&&e.getDate()===i.getDate())return`${a}:${t}:${n}`;let r=String(e.getMonth()+1).padStart(2,"0"),l=String(e.getDate()).padStart(2,"0");return`${r}-${l} ${a}:${t}`}function ia(o){return!o||o==="Unknown"?"\u2014":o.replace(/^models\//i,"").trim()}function Os(o){if(o<6e4)return`${Math.max(1,Math.round(o/1e3))}\u79D2`;let e=Math.round(o/6e4);if(e<60)return`${e}\u5206\u949F`;let i=Math.floor(e/60),a=e%60;if(i<24)return a>0?`${i}\u5C0F\u65F6${a}\u5206`:`${i}\u5C0F\u65F6`;let t=Math.floor(i/24),n=i%24;return n>0?`${t}\u5929${n}\u5C0F\u65F6`:`${t}\u5929`}function zs(o,e){let i=new Date(o),a=new Date(e),t=s=>String(s).padStart(2,"0");return i.getFullYear()===a.getFullYear()&&i.getMonth()===a.getMonth()&&i.getDate()===a.getDate()?`${t(i.getHours())}:${t(i.getMinutes())} ~ ${t(a.getHours())}:${t(a.getMinutes())}`:`${i.getMonth()+1}/${i.getDate()} ${t(i.getHours())}:${t(i.getMinutes())} ~ ${a.getMonth()+1}/${a.getDate()} ${t(a.getHours())}:${t(a.getMinutes())}`}function Ns(o,e,i){let a=o?.recentTurns??[];if(a.length===0)return'<div class="cv-empty">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u8F6E\u6B21\u8BB0\u5F55\u540E\u81EA\u52A8\u7ED8\u5236\u4E0A\u4E0B\u6587\u53D8\u5316\u66F2\u7EBF</div>';let t=a[a.length-1],n=o?.contextEstimatedAfterCompaction&&o.contextUsedTokens>0&&o.contextUsedTokens<t.usedTokens?[...a,{idx:t.idx+1,timestampMs:o.lastCompactionTimestampMs??Date.now(),usedTokens:o.contextUsedTokens,deltaTokens:o.contextUsedTokens-t.usedTokens,inputTokens:0,cacheReadTokens:0,outputTokens:0,thinkingTokens:0,cacheHitRate:0,costUsd:0,tps:null,ttftMs:null,streamingMs:null,durationMs:null,modelName:o.modelName,status:"ok"}]:a,s=510,r=114,l=36,c=12,d=12,h=16,p=s-l-c,u=r-d-h,f=d+u,y=i?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",m=i?"#7c8496":"#94a3b8",v=o?.contextMaxTokens??0,x=n[n.length-1],b=`${x.deltaTokens>=0?"+":""}${z(x.deltaTokens)}`;if(e==="delta"){let q=n.map(se=>se.deltaTokens),W=Math.max(1e3,...q,0),_=Math.min(0,...q),Q=_<0,ie=Math.max(1e3,W-_),be=Q?d+W/ie*u:f,oe=n.map((se,ge)=>{let ne=n.length===1?l+p*.5:l+ge/(n.length-1)*p,Ae=d+(W-se.deltaTokens)/ie*u;return{x:ne,y:Ae,t:se}}),Se=oe.map((se,ge)=>`${ge===0?"M":"L"} ${se.x.toFixed(1)} ${se.y.toFixed(1)}`).join(" "),He=`${Se} L ${oe[oe.length-1].x.toFixed(1)} ${be.toFixed(1)} L ${oe[0].x.toFixed(1)} ${be.toFixed(1)} Z`,Ke=oe.map(({x:se,y:ge,t:ne},Ae)=>{let ft=Ae===oe.length-1,Ee=ne.deltaTokens<0,Be=Ee?"#10b981":ne.deltaTokens>=25e3?"#f59e0b":"#38bdf8",Ie=v>0?Number((ne.usedTokens/v*100).toFixed(1)):0,Oe=`data-pt-idx="${ne.idx}" data-pt-used="${ee(z(ne.usedTokens))}" data-pt-pct="${Ie}" data-pt-delta="${ee(`${ne.deltaTokens>=0?"+":""}${z(ne.deltaTokens)}`)}" data-pt-drop="${Ee?"1":"0"}" data-pt-clock="${ee(wt(ne.timestampMs))}" data-pt-tps="${ne.tps?`${ne.tps} tok/s`:""}" data-pt-x="${se.toFixed(1)}" data-pt-y="${ge.toFixed(1)}"`;return ft?`<circle cx="${se.toFixed(1)}" cy="${ge.toFixed(1)}" r="5.8" fill="${Be}" opacity="0.22" /><circle class="cv-ctx-hit cv-dot-pt" cx="${se.toFixed(1)}" cy="${ge.toFixed(1)}" r="3.3" fill="${Be}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1.4" ${Oe} />`:`<circle class="cv-ctx-hit cv-dot-pt" cx="${se.toFixed(1)}" cy="${ge.toFixed(1)}" r="${Ee?"3.1":"2.4"}" fill="${Be}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1" ${Oe} />`}).join("");return`
      <div class="cv-speed-chart-wrap" data-ctx-interactive="1" data-vb-w="${s}" data-vb-h="${r}">
        <svg class="cv-svg-chart" style="height:${r}px;" viewBox="0 0 ${s} ${r}">
          <defs>
            <linearGradient id="cvCtxDeltaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="${i?"0.28":"0.22"}" />
              <stop offset="100%" stop-color="#10b981" stop-opacity="${i?"0.18":"0.14"}" />
            </linearGradient>
          </defs>
          <line x1="${l}" y1="${d}" x2="${s-c}" y2="${d}" stroke="${y}" stroke-width="1" />
          <line x1="${l}" y1="${f}" x2="${s-c}" y2="${f}" stroke="${y}" stroke-width="1" />
          <line x1="${l}" y1="${be.toFixed(1)}" x2="${s-c}" y2="${be.toFixed(1)}" stroke="${i?"rgba(148,163,184,0.34)":"rgba(100,116,139,0.34)"}" stroke-width="1" stroke-dasharray="3 3" />
          <line class="cv-crosshair" x1="0" y1="${d}" x2="0" y2="${f}" stroke="${i?"rgba(148,187,255,0.45)":"rgba(59,130,246,0.42)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <text x="${l-5}" y="${d+3}" text-anchor="end" fill="${m}" font-size="8">+${z(W)}</text>
          <text x="${l-5}" y="${be+3}" text-anchor="end" fill="${m}" font-size="8">0</text>
          ${Q?`<text x="${l-5}" y="${f+2}" text-anchor="end" fill="#10b981" font-size="8">-${z(Math.abs(_))}</text>`:""}
          ${n.length>1?`<path d="${He}" fill="url(#cvCtxDeltaGrad)" />`:""}
          ${n.length>1?`<path d="${Se}" fill="none" stroke="${i?"#38bdf8":"#0284c7"}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />`:""}
          ${Ke}
          <text x="${l}" y="${r-3}" fill="${m}" font-size="8">#${n[0].idx}</text>
          <text x="${s-c}" y="${r-3}" text-anchor="end" fill="${m}" font-size="8">#${x.idx}</text>
        </svg>
        <div class="cv-speed-tip" style="display:none;"></div>
      </div>
      <div class="cv-chart-foot">
        <span>\u8FD1 ${n.length} \u8F6E\u5355\u8F6E\u51C0\u589E\u91CF \xB7 \u7EFF\u70B9\u8868\u793A\u538B\u7F29\u91CA\u653E</span>
        <span>\u6700\u65B0 #${x.idx}\uFF1A${z(x.usedTokens)}\uFF08\u672C\u8F6E ${b}\uFF09</span>
      </div>
    `}let k=n.map(q=>q.usedTokens),S=Math.max(1e3,...k),L=v>0?v*.8:0,N=v>0&&S>=v*.55?Math.max(v,S*1.04):Math.max(S*1.18,v>0?Math.min(v,S*1.32):S*1.18),B=n.map((q,W)=>{let _=n.length===1?l+p*.5:l+W/(n.length-1)*p,Q=d+u-Math.min(1,q.usedTokens/N)*u;return{x:_,y:Q,t:q}}),F=`M ${B[0].x.toFixed(1)} ${B[0].y.toFixed(1)}`;for(let q=0;q<B.length-1;q++){let W=B[q],_=B[q+1];if(_.t.deltaTokens<=-12e3||Math.abs(_.y-W.y)>u*.35)F+=` L ${_.x.toFixed(1)} ${_.y.toFixed(1)}`;else{let ie=((W.x+_.x)*.5).toFixed(1);F+=` C ${ie} ${W.y.toFixed(1)}, ${ie} ${_.y.toFixed(1)}, ${_.x.toFixed(1)} ${_.y.toFixed(1)}`}}let Y=`${F} L ${B[B.length-1].x.toFixed(1)} ${f.toFixed(1)} L ${B[0].x.toFixed(1)} ${f.toFixed(1)} Z`,E=L>0&&L<=N,I=E?d+u-L/N*u:0,T=B.map(({x:q,y:W,t:_},Q)=>{let ie=Q===B.length-1,be=_.deltaTokens<=-12e3,oe=v>0?Number((_.usedTokens/v*100).toFixed(1)):0,Se=be?"#10b981":oe>=80?"#f43f5e":oe>=60?"#f59e0b":"#38bdf8",He=`data-pt-idx="${_.idx}" data-pt-used="${ee(z(_.usedTokens))}" data-pt-pct="${oe}" data-pt-delta="${ee(`${_.deltaTokens>=0?"+":""}${z(_.deltaTokens)}`)}" data-pt-drop="${be?"1":"0"}" data-pt-clock="${ee(wt(_.timestampMs))}" data-pt-tps="${_.tps?`${_.tps} tok/s`:""}" data-pt-x="${q.toFixed(1)}" data-pt-y="${W.toFixed(1)}"`;return ie?`<circle cx="${q.toFixed(1)}" cy="${W.toFixed(1)}" r="6" fill="${Se}" opacity="0.22" /><circle class="cv-ctx-hit cv-dot-pt" cx="${q.toFixed(1)}" cy="${W.toFixed(1)}" r="3.4" fill="${Se}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1.5" ${He} />`:`<circle class="cv-ctx-hit cv-dot-pt" cx="${q.toFixed(1)}" cy="${W.toFixed(1)}" r="${be?"3.1":"2.3"}" fill="${Se}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1" ${He} />`}).join(""),C=B[B.length-1],A=Math.min(s-c-2,Math.max(l+30,C.x)),G=Math.max(d+8,C.y-8);return`
    <div class="cv-speed-chart-wrap" data-ctx-interactive="1" data-vb-w="${s}" data-vb-h="${r}">
      <svg class="cv-svg-chart" style="height:${r}px;" viewBox="0 0 ${s} ${r}">
        <defs>
          <linearGradient id="cvCtxAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="${i?"0.32":"0.26"}" />
            <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.02" />
          </linearGradient>
          <linearGradient id="cvCtxLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#38bdf8" />
            <stop offset="55%" stop-color="#6366f1" />
            <stop offset="100%" stop-color="#0ea5e9" />
          </linearGradient>
        </defs>
        <line x1="${l}" y1="${d}" x2="${s-c}" y2="${d}" stroke="${y}" stroke-width="1" />
        <line x1="${l}" y1="${(d+u*.5).toFixed(1)}" x2="${s-c}" y2="${(d+u*.5).toFixed(1)}" stroke="${y}" stroke-width="1" />
        <line x1="${l}" y1="${f}" x2="${s-c}" y2="${f}" stroke="${y}" stroke-width="1" />
        ${E?`<line x1="${l}" y1="${I.toFixed(1)}" x2="${s-c}" y2="${I.toFixed(1)}" stroke="rgba(244,63,94,0.45)" stroke-width="1" stroke-dasharray="3 3" /><text x="${l-5}" y="${(I+3).toFixed(1)}" text-anchor="end" fill="${i?"#fda4af":"#e11d48"}" font-size="8">80%</text>`:""}
        <line class="cv-crosshair" x1="0" y1="${d}" x2="0" y2="${f}" stroke="${i?"rgba(148,187,255,0.45)":"rgba(59,130,246,0.42)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
        <text x="${l-5}" y="${d+3}" text-anchor="end" fill="${m}" font-size="8">${z(N)}</text>
        <text x="${l-5}" y="${f+2}" text-anchor="end" fill="${m}" font-size="8">0</text>
        ${n.length>1?`<path d="${Y}" fill="url(#cvCtxAreaGrad)" />`:""}
        ${n.length>1?`<path d="${F}" fill="none" stroke="url(#cvCtxLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
        ${T}
        <text x="${A.toFixed(1)}" y="${G.toFixed(1)}" text-anchor="end" fill="${i?"#7dd3fc":"#0369a1"}" font-size="8.5" font-weight="700">${z(x.usedTokens)}</text>
        <text x="${l}" y="${r-3}" fill="${m}" font-size="8">#${n[0].idx}</text>
        <text x="${s-c}" y="${r-3}" text-anchor="end" fill="${m}" font-size="8">#${x.idx}</text>
      </svg>
      <div class="cv-speed-tip" style="display:none;"></div>
    </div>
    <div class="cv-chart-foot">
      <span>\u60AC\u505C\u66F2\u7EBF\u67E5\u770B\u5404\u8F6E\u8D70\u52BF \xB7 \u5CF0\u503C ${z(S)}</span>
      <span>\u6700\u65B0 #${x.idx}\uFF1A${z(x.usedTokens)}\uFF08\u672C\u8F6E ${b}\uFF09</span>
    </div>
  `}function Ds(o,e,i){let a=(o?.recentTurns??[]).filter(I=>I.tps!==null&&I.tps>0);if(a.length===0)return'<div class="cv-empty">\u7B49\u5F85\u6D41\u5F0F\u751F\u6210\u5B8C\u6210\u540E\u663E\u793A\u5404\u8F6E\u541E\u5410\u8D8B\u52BF</div>';let t=510,n=92,s=32,r=12,l=12,c=16,d=t-s-r,h=n-l-c,p=a.map(I=>I.tps),u=Math.max(10,...p),f=Math.min(...p),y=Math.round(p.reduce((I,T)=>I+T,0)/p.length),m=Math.max(20,Math.ceil(u*1.14/10)*10),v=i?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",x=i?"#7c8496":"#94a3b8";if(e==="bar"){let T=Math.max(8,Math.min(22,Math.floor((d-4*(a.length-1))/a.length))),C=a.length*T+(a.length-1)*4,A=s+Math.max(0,d-C),G=a.map((W,_)=>{let Q=Math.max(4,Math.round(W.tps/m*h)),ie=A+_*(T+4),be=ie+T*.5,oe=l+h-Q,Se=W.tps>=95?"#22c55e":W.tps>=50?"#f59e0b":"#f97316";return`<rect class="cv-speed-hit cv-bar-rect" x="${ie.toFixed(1)}" y="${oe.toFixed(1)}" width="${T}" height="${Q}" rx="2.8" fill="${Se}" opacity="${_===a.length-1?"1":"0.78"}" data-pt-idx="${W.idx}" data-pt-tps="${W.tps}" data-pt-ttft="${ee(at(W.ttftMs))}" data-pt-dur="${ee(xi(W.durationMs??W.streamingMs))}" data-pt-out="${ee(z(W.outputTokens))}" data-pt-clock="${ee(wt(W.timestampMs))}" data-pt-x="${be.toFixed(1)}" data-pt-y="${oe.toFixed(1)}" />`}).join(""),q=l+h-y/m*h;return`
      <div class="cv-speed-chart-wrap" data-speed-interactive="1" data-vb-w="${t}" data-vb-h="${n}">
        <svg class="cv-svg-chart" style="height:${n}px;" viewBox="0 0 ${t} ${n}">
          <line x1="${s}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${v}" stroke-width="1" />
          <line x1="${s}" y1="${l+h}" x2="${t-r}" y2="${l+h}" stroke="${v}" stroke-width="1" />
          <line x1="${s}" y1="${q.toFixed(1)}" x2="${t-r}" y2="${q.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 3" />
          <line class="cv-crosshair" x1="0" y1="${l}" x2="0" y2="${l+h}" stroke="${i?"rgba(148,187,255,0.42)":"rgba(59,130,246,0.38)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <text x="${s-5}" y="${l+3}" text-anchor="end" fill="${x}" font-size="8.5">${m}</text>
          <text x="${s-5}" y="${q+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${y}</text>
          <text x="${s-5}" y="${l+h+2}" text-anchor="end" fill="${x}" font-size="8.5">0</text>
          ${G}
        </svg>
        <div class="cv-speed-tip" style="display:none;"></div>
      </div>
      <div class="cv-chart-foot">
        <span>\u60AC\u505C\u67F1\u4F53\u67E5\u770B\u5404\u8F6E\u901F\u7387 \xB7 \u5747\u503C ${y} tok/s</span>
        <span>\u8C37\u503C ${f} / \u5CF0\u503C ${u} tok/s</span>
      </div>
    `}let b=a.map((I,T)=>{let C=a.length===1?s+d*.5:s+T/(a.length-1)*d,A=l+h-I.tps/m*h;return{x:C,y:A,p:I}}),k=`M ${b[0].x.toFixed(1)} ${b[0].y.toFixed(1)}`;for(let I=0;I<b.length-1;I++){let T=b[Math.max(0,I-1)],C=b[I],A=b[I+1],G=b[Math.min(b.length-1,I+2)],q=C.x+(A.x-T.x)/6,W=Math.max(l,Math.min(l+h,C.y+(A.y-T.y)/6)),_=A.x-(G.x-C.x)/6,Q=Math.max(l,Math.min(l+h,A.y-(G.y-C.y)/6));k+=` C ${q.toFixed(1)} ${W.toFixed(1)}, ${_.toFixed(1)} ${Q.toFixed(1)}, ${A.x.toFixed(1)} ${A.y.toFixed(1)}`}let S=l+h,L=`${k} L ${b[b.length-1].x.toFixed(1)} ${S.toFixed(1)} L ${b[0].x.toFixed(1)} ${S.toFixed(1)} Z`,N=l+h-y/m*h,B=b.map(({x:I,y:T,p:C},A)=>{let G=A===b.length-1,q=C.tps>=95?"#22c55e":C.tps>=50?"#f59e0b":"#f97316",W=`data-pt-idx="${C.idx}" data-pt-tps="${C.tps}" data-pt-ttft="${ee(at(C.ttftMs))}" data-pt-dur="${ee(xi(C.durationMs??C.streamingMs))}" data-pt-out="${ee(z(C.outputTokens))}" data-pt-clock="${ee(wt(C.timestampMs))}" data-pt-x="${I.toFixed(1)}" data-pt-y="${T.toFixed(1)}"`;return G?`<circle cx="${I.toFixed(1)}" cy="${T.toFixed(1)}" r="6" fill="${q}" opacity="0.22" /><circle class="cv-speed-hit cv-dot-pt" cx="${I.toFixed(1)}" cy="${T.toFixed(1)}" r="3.4" fill="${q}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1.5" ${W} />`:`<circle class="cv-speed-hit cv-dot-pt" cx="${I.toFixed(1)}" cy="${T.toFixed(1)}" r="2.6" fill="${q}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1" ${W} />`}).join(""),F=b[b.length-1],Y=Math.min(t-r-4,Math.max(s+26,F.x)),E=Math.max(l+9,F.y-8);return`
    <div class="cv-speed-chart-wrap" data-speed-interactive="1" data-vb-w="${t}" data-vb-h="${n}">
      <svg class="cv-svg-chart" style="height:${n}px;" viewBox="0 0 ${t} ${n}">
        <defs>
          <linearGradient id="cvSpeedAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="${i?"0.32":"0.26"}" />
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.01" />
          </linearGradient>
          <linearGradient id="cvSpeedLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#38bdf8" />
            <stop offset="50%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#22c55e" />
          </linearGradient>
        </defs>
        <line x1="${s}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${v}" stroke-width="1" />
        <line x1="${s}" y1="${l+h*.5}" x2="${t-r}" y2="${l+h*.5}" stroke="${v}" stroke-width="1" />
        <line x1="${s}" y1="${S}" x2="${t-r}" y2="${S}" stroke="${v}" stroke-width="1" />
        <line x1="${s}" y1="${N.toFixed(1)}" x2="${t-r}" y2="${N.toFixed(1)}" stroke="rgba(251,191,36,0.52)" stroke-width="1" stroke-dasharray="3 3" />
        <line class="cv-crosshair" x1="0" y1="${l}" x2="0" y2="${S}" stroke="${i?"rgba(148,187,255,0.45)":"rgba(59,130,246,0.42)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
        <text x="${s-5}" y="${l+3}" text-anchor="end" fill="${x}" font-size="8.5">${m}</text>
        <text x="${s-5}" y="${N+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${y}</text>
        <text x="${s-5}" y="${S+2}" text-anchor="end" fill="${x}" font-size="8.5">0</text>
        ${a.length>1?`<path d="${L}" fill="url(#cvSpeedAreaGrad)" />`:""}
        ${a.length>1?`<path d="${k}" fill="none" stroke="url(#cvSpeedLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
        ${B}
        <text x="${Y.toFixed(1)}" y="${E.toFixed(1)}" text-anchor="end" fill="${i?"#fde68a":"#b45309"}" font-size="8.5" font-weight="700">${F.p.tps} t/s</text>
        <text x="${s}" y="${n-3}" fill="${x}" font-size="8">#${a[0].idx}</text>
        <text x="${t-r}" y="${n-3}" text-anchor="end" fill="${x}" font-size="8">#${a[a.length-1].idx}</text>
      </svg>
      <div class="cv-speed-tip" style="display:none;"></div>
    </div>
    <div class="cv-chart-foot">
      <span>\u79FB\u52A8\u9F20\u6807\u60AC\u6D6E\u8FFD\u8E2A\u5404\u8F6E\u901F\u7387 \xB7 \u5747\u503C ${y} tok/s</span>
      <span>\u8C37\u503C ${f} / \u5CF0\u503C ${u} tok/s</span>
    </div>
  `}function Gs(o,e,i,a="host"){let t=a!=="host"?zi(a).popover:void 0,n=t?.heatEmptyBg??(i?"#23283a":"#e5eaf2"),s=t?.heatEmptyBorder??(i?"rgba(148, 163, 184, 0.20)":"rgba(100, 116, 139, 0.24)"),r=i?"rgba(255, 255, 255, 0.10)":"rgba(79, 70, 229, 0.16)",l=i?[n,"#312e81","#4338ca","#6366f1","#818cf8"]:[n,"#c7d2fe","#a5b4fc","#7c8cf8","#4f46e5"],c=o.filter(D=>typeof D.timestampMs=="number"&&D.timestampMs>0);if(c.length===0)return{html:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u65E0\u5E26\u65F6\u95F4\u6233\u7684\u8BF7\u6C42\u8BB0\u5F55</div>',rangeLabel:"\u5F53\u524D\u4F1A\u8BDD",spanText:"",unitText:""};let d=c.map(D=>D.timestampMs),h=Math.min(...d),p=Math.max(...d),u=Math.max(1e3,p-h),f=D=>String(D).padStart(2,"0"),y=D=>{let V=new Date(D);return`${f(V.getHours())}:${f(V.getMinutes())}`},m=(D,V)=>{let te=new Date(D),ve=new Date(V);return`${f(te.getHours())}:${f(te.getMinutes())}:${f(te.getSeconds())}-${f(ve.getMinutes())}:${f(ve.getSeconds())}`},v=(D,V)=>{let te=new Date(D),ve=new Date(V);return`${te.getMonth()+1}/${te.getDate()} ${f(te.getHours())}:${f(te.getMinutes())}-${f(ve.getHours())}:${f(ve.getMinutes())}`},x=[{colStepMs:1e4,rows:5,unitText:"2\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+4s"},{row:4,text:"+8s"}],formatColAxis:y,formatSlotRange:m},{colStepMs:3e4,rows:5,unitText:"6\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+12s"},{row:4,text:"+24s"}],formatColAxis:y,formatSlotRange:m},{colStepMs:6e4,rows:4,unitText:"15\u79D2/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":30"},{row:3,text:":45"}],formatColAxis:y,formatSlotRange:m},{colStepMs:2*6e4,rows:4,unitText:"30\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+1\u5206"},{row:3,text:"+90s"}],formatColAxis:y,formatSlotRange:m},{colStepMs:5*6e4,rows:5,unitText:"1\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+2\u5206"},{row:4,text:"+4\u5206"}],formatColAxis:y,formatSlotRange:v},{colStepMs:10*6e4,rows:5,unitText:"2\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+4\u5206"},{row:4,text:"+8\u5206"}],formatColAxis:y,formatSlotRange:v},{colStepMs:15*6e4,rows:5,unitText:"3\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+6\u5206"},{row:4,text:"+12\u5206"}],formatColAxis:y,formatSlotRange:v},{colStepMs:30*6e4,rows:6,unitText:"5\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+10\u5206"},{row:4,text:"+20\u5206"}],formatColAxis:y,formatSlotRange:v},{colStepMs:60*6e4,rows:6,unitText:"10\u5206\u949F/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":20"},{row:4,text:":40"}],formatColAxis:D=>{let V=new Date(D);return`${V.getMonth()+1}/${V.getDate()} ${f(V.getHours())}\u65F6`},formatSlotRange:v},{colStepMs:120*6e4,rows:4,unitText:"30\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+1\u65F6"},{row:3,text:"+90\u5206"}],formatColAxis:D=>{let V=new Date(D);return`${V.getMonth()+1}/${V.getDate()} ${f(V.getHours())}\u65F6`},formatSlotRange:v},{colStepMs:360*6e4,rows:6,unitText:"1\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"+0\u65F6"},{row:2,text:"+2\u65F6"},{row:4,text:"+4\u65F6"}],formatColAxis:D=>{let V=new Date(D);return`${V.getMonth()+1}/${V.getDate()} ${f(V.getHours())}\u65F6`},formatSlotRange:v},{colStepMs:864e5,rows:6,unitText:"4\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"00\u65F6"},{row:2,text:"08\u65F6"},{row:4,text:"16\u65F6"}],formatColAxis:D=>{let V=new Date(D);return`${V.getMonth()+1}/${V.getDate()}`},formatSlotRange:v}],b=38,k=(D,V)=>{if(V===864e5){let te=new Date(D);return te.setHours(0,0,0,0),te.getTime()}return Math.floor(D/V)*V},S=x[x.length-1];for(let D of x){let V=k(h,D.colStepMs);if(Math.floor((p-V)/D.colStepMs)+1<=b){S=D;break}}let{colStepMs:L,rows:N,unitText:B,rowLabels:F,formatColAxis:Y,formatSlotRange:E}=S,I=L/N,T=k(h,L),C=Math.floor((p-T)/L)+1;C>b&&(T=T+(C-b)*L,C=b);let A=Array.from({length:C*N},(D,V)=>{let te=Math.floor(V/N),ve=V%N,Te=T+te*L+ve*I;return{startMs:Te,endMs:Te+I,tokens:0,requests:0,costUsd:0}});for(let D of c){let te=D.timestampMs-T;if(te<0)continue;let ve=Math.floor(te/L);if(ve<0||ve>=C)continue;let Te=Math.min(N-1,Math.floor((te-ve*L)/I)),De=A[ve*N+Te];De&&(De.requests+=1,De.tokens+=D.inputTokens+D.cacheReadTokens+D.outputTokens,De.costUsd+=D.costUsd)}let G=D=>e==="requests"?D.requests:e==="cost"?D.costUsd:D.tokens,q=A.filter(D=>D.requests>0),W=q.length>0?Math.max(...q.map(G),1e-4):1,_=30,Q=3,ie=524,oe=(ie-_-2-Q*Math.max(0,C-1))/Math.max(1,C),Se=Math.max(9.5,Math.min(12.5,oe*.68)),He=oe+Q,Ke=Se+Q,se=14,ge=se+N*Ke+1,ne=i?"#7c8496":"#94a3b8",Ae=L>=36e5?6:8,ft=Math.max(2,Math.ceil(C/Ae)),Ee=[],Be="",Ie=-99;for(let D=0;D<C;D++){let V=D===C-1;if(D%ft!==0&&!V||V&&D-Ie<Math.max(2,Math.floor(ft*.55)))continue;let te=Y(T+D*L);if(te===Be&&!V)continue;Be=te,Ie=D;let ve=V?_+C*He-Q:_+D*He,Te=V?"end":"start";Ee.push(`<text x="${ve.toFixed(1)}" y="10.5" text-anchor="${Te}" fill="${ne}" font-size="8.5">${te}</text>`)}let Oe=F.map(D=>`<text x="0" y="${(se+D.row*Ke+Se-2).toFixed(1)}" fill="${ne}" font-size="8.5">${D.text}</text>`).join(""),nt=[];for(let D=0;D<C;D++)for(let V=0;V<N;V++){let te=A[D*N+V],ve=G(te),Te=0;if(ve>0){let H=ve/W;Te=H>.72?4:H>.44?3:H>.18?2:1}let De=_+D*He,St=se+V*Ke,lt=te.requests>0?`${E(te.startMs,te.endMs)} \xB7 ${te.requests} \u6B21\u8BF7\u6C42 \xB7 Token ${z(te.tokens)} \xB7 \u4F30 ${We(te.costUsd,!0)}`:`${E(te.startMs,te.endMs)} \xB7 \u65E0\u8BF7\u6C42`,st=Te===0,ze=st?.4:0,w=(De+ze).toFixed(1),g=(St+ze).toFixed(1),M=Math.max(1,oe-ze*2).toFixed(1),$=Math.max(1,Se-ze*2).toFixed(1),R=st?s:r,P=st?"0.8":"0.5";nt.push(`<rect x="${w}" y="${g}" width="${M}" height="${$}" rx="3" fill="${l[Te]}" stroke="${R}" stroke-width="${P}" vector-effect="non-scaling-stroke"><title>${ee(lt)}</title></rect>`)}let rt=l.map((D,V)=>`<span class="cv-hm-sq${V===0?" is-empty":""}" style="background:${D};${V===0?`border:1px solid ${s};`:""}"></span>`).join(""),kt=zs(h,p),Ye=Os(u);return{html:`
    <div class="cv-hm-wrap">
      <svg class="cv-hm-svg" style="width:100%;max-width:100%;" viewBox="0 0 ${ie} ${ge.toFixed(0)}" preserveAspectRatio="none">
        ${Ee.join("")}
        ${Oe}
        ${nt.join("")}
      </svg>
    </div>
    <div class="cv-hm-legend">
      <span class="cv-lbl">\u6D3B\u8DC3 ${q.length} \u4E2A\u65F6\u6BB5 \xB7 \u6301\u7EED ${Ye}\uFF08${B}\uFF09</span>
      <span class="cv-hm-scale"><span>\u5C11</span>${rt}<span>\u591A</span></span>
    </div>
  `,rangeLabel:kt,spanText:Ye,unitText:B}}function qs(o){let e=o.session,i=e?.contextUsedTokens??0,a=e?.contextMaxTokens??0,t=e?.contextUsagePercent??0,n=Math.max(0,a-i),s=e?.totalInputTokens??0,r=e?.totalCacheReadTokens??0,l=e?.totalOutputTokens??0,c=s+r+l,d=e?.recentTurns??[],h=d.length>0?d[d.length-1]:null,p=e?.categories??[],u=p.reduce((T,C)=>T+C.tokens,0)||i||1,f=a>0&&t>=80,y=d.filter(T=>T.deltaTokens>0).map(T=>T.deltaTokens),m=y.length>0?y.reduce((T,C)=>T+C,0)/y.length:0,v=a*.8,x=a<=0?"":i>=v?"\u5DF2\u8D85 80% \u8B66\u6212\u7EBF":m>500?`\u8DDD 80% \u7EA6 ~${Math.max(1,Math.floor((v-i)/m))} \u8F6E`:`\u8DDD 80% \u5C1A\u4F59 ${z(v-i)}`,b=s+r,k=b>0?Math.round(r*.9/b*100):0,S=e&&e.estimatedCostUsd>0&&k>0?e.estimatedCostUsd*(k/Math.max(12,100-k)):0,L=!e||a<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:e.compactingInProgress?{cls:"is-warn",txt:"\u538B\u7F29\u4E2D\u2026"}:t>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:t>=60?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5145\u88D5"},N=p.length>0&&a>0?p.map((T,C)=>`<span class="cv-seg-bar" style="width:${Math.max(.8,Math.min(100,T.tokens/a*100)).toFixed(2)}%;background:${it[C%it.length]}" title="${ee(T.label)}: ${z(T.tokens)} (${T.percent}%)"></span>`).join(""):`<span class="cv-seg-bar" style="width:${Math.min(100,t).toFixed(1)}%;background:${t>=80?"#f43f5e":t>=60?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,B=Math.max(1,s+r+l),F=o.subTrack==="comp"?p.length>0?p.map((T,C)=>`<span class="cv-seg-bar" style="width:${Math.max(1.2,T.tokens/u*100).toFixed(2)}%;background:${it[C%it.length]}" title="${ee(T.label)}: ${z(T.tokens)}"></span>`).join(""):'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:s,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:r,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:l,col:"#a78bfa"}].filter(T=>T.val>0).map(T=>`<span class="cv-seg-bar" style="width:${(T.val/B*100).toFixed(2)}%;background:${T.col}" title="${T.lbl}: ${z(T.val)}"></span>`).join("")||'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>',Y=o.subTrack==="comp"?p.length>0?p.slice(0,4).map((T,C)=>`<span class="cv-legend-item"><span class="cv-dot" style="background:${it[C%it.length]}"></span>${ee(T.label)} ${z(T.tokens)}</span>`).join(""):'<span class="cv-legend-item">\u7B49\u5F85\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u7C7B\u660E\u7EC6</span>':`
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u65B0\u589E ${z(s)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>\u7F13\u8BFB ${z(r)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${z(l)}</span>
      `,E=Ut.map(T=>`<button type="button" class="cv-viz-btn${T.id===o.vizStyle?" is-active":""}" data-viz="${T.id}" title="${ee(T.label)}\uFF1A${ee(T.desc)}">${T.short}</button>`).join(""),I=(()=>{if(!e?.lastRequestAtMs)return"";let T=Math.max(0,Math.floor((3e5-(Date.now()-e.lastRequestAtMs))/1e3));if(T>0){let C=Math.floor(T/60),A=T%60,G=`${C}:${String(A).padStart(2,"0")}`;return`<span class="cv-pill is-ok" title="\u63D0\u793A\u7F13\u5B58 5 \u5206\u949F\u4F30\u7B97\u70ED\u7A97\uFF08\u5269\u4F59 ${G}\uFF09">\u70ED\u7A97 ${G}</span>`}return""})();return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${wi("context")}
        <span class="cv-model-badge" title="${ee(o.modelLabel)}">${ee(o.modelLabel)}</span>
        <span class="cv-pill ${L.cls}">${L.txt}</span>
        ${I}
        ${e&&e.compactionCount>0?`<span class="cv-pill is-warn" title="\u672C\u4F1A\u8BDD\u7D2F\u8BA1\u5DF2\u89E6\u53D1 ${e.compactionCount} \u6B21\u4E0A\u4E0B\u6587\u538B\u7F29">\u538B\u7F29 ${e.compactionCount}</span>`:""}
        ${e?.contextEstimatedAfterCompaction?`<span class="cv-pill is-ok" title="\u5DF2\u4F9D\u636E\u9759\u6001\u57FA\u7840\u4E0A\u4E0B\u6587\u4E0E\u538B\u7F29\u6458\u8981\u957F\u5EA6\u5B9E\u65F6\u66F4\u65B0\uFF08\u91CA\u653E\u7EA6 ${z(e.lastCompactionFreedTokens??0)}\uFF09\uFF0C\u4E0B\u8F6E\u5BF9\u8BDD\u81EA\u52A8\u6821\u51C6">\u5B9E\u65F6\u4F30\u7B97</span>`:""}
      </div>
      <div class="cv-top-acts">
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u6570\u636E">\u21BB</button>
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
              <span class="cv-used-big">${a>0?z(i):"--"}</span>
              <span class="cv-limit-sub"> / ${a>0?z(a):"--"}</span>
            </div>
            ${f?'<button type="button" class="cv-compact-btn" data-act="compact" title="\u4E0A\u4E0B\u6587\u5DF2\u8D85\u8FC7 80%\uFF0C\u5B89\u5168\u53D1\u9001 /compact \u538B\u7F29\uFF08\u82E5\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u4E0D\u4F1A\u8986\u76D6\uFF09">\u26A1 \u538B\u7F29</button>':`<span class="cv-eta-hint">${ee(e?.contextEstimatedAfterCompaction&&(e.lastCompactionFreedTokens??0)>0?`\u5DF2\u91CA\u653E ~${z(e.lastCompactionFreedTokens??0)} \xB7 \u4E0B\u8F6E\u6821\u51C6`:x)}</span>`}
          </div>
          <div class="cv-rem-line">
            <span>${a>0?`\u5DF2\u5360 ${t}% \xB7 \u5269\u4F59 ${z(n)}`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA"}</span>
            ${f?`<span class="cv-eta-warn">${ee(x)}</span>`:""}
          </div>
          ${o.compactNotice?`<div class="cv-notice">${ee(o.compactNotice)}</div>`:""}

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
            ${N}
          </div>
          <div class="cv-sub-track" title="\u526F\u8F68\uFF1A\u5185\u90E8\u6784\u6210\u653E\u5927\u81F3 100%">
            ${F}
          </div>
          <div class="cv-legend">${Y}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="\u5207\u6362\u4E0A\u4E0B\u6587\u5360\u6BD4\u6837\u5F0F">${E}</div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u7F13\u5B58\u547D\u4E2D</div>
        <div class="cv-kpi-val is-save">${e?`${e.cacheHitRate}%`:"--"}</div>
        <div class="cv-kpi-sub">\u7F13\u8BFB ${z(r)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u672C\u4F1A\u8BDD\u603B\u8BA1</div>
        <div class="cv-kpi-val">${c>0?z(c):"--"}</div>
        <div class="cv-kpi-sub">\u8F93\u51FA ${z(l)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6D41\u5F0F / \u9996\u5B57</div>
        <div class="cv-kpi-val is-speed">${e?.streamingTps?`${e.streamingTps}`:"--"}</div>
        <div class="cv-kpi-sub">${e?.avgTtftMs?`TTFT ${at(e.avgTtftMs)}`:"tok/s"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u53C2\u8003\u4F30\u7B97</div>
        <div class="cv-kpi-val">${e?We(e.estimatedCostUsd):"--"}</div>
        <div class="cv-kpi-sub">${S>.005?`\u7F13\u5B58\u7701 ${We(S)}`:"\u672C\u5730\u6D4B\u7B97"}</div>
      </div>
    </div>

    <div class="cv-card cv-card-grow cv-trend-card">
      <div class="cv-sec-title">
        <span title="\u5C55\u793A\u6BCF\u8F6E\u53D1\u9001\u7ED9\u6A21\u578B\u7684\u4E0A\u4E0B\u6587\u4F53\u79EF\u53D8\u5316\uFF1A\u603B\u91CF=\u7D2F\u8BA1\u4E0A\u4E0B\u6587\u4F53\u79EF\uFF0C\u5355\u8F6E\u589E\u91CF=\u6BCF\u8F6E\u51C0\u589E\u51CF\uFF08\u7EFF\u8272\u8868\u793A\u538B\u7F29\u91CA\u653E\uFF09">\u6BCF\u8F6E\u4E0A\u4E0B\u6587\u53D8\u5316</span>
        <div class="cv-seg">
          <button type="button" class="${o.trendMode==="total"?"is-active":""}" data-trend="total">\u6BCF\u8F6E\u603B\u91CF</button>
          <button type="button" class="${o.trendMode==="delta"?"is-active":""}" data-trend="delta">\u5355\u8F6E\u589E\u91CF</button>
        </div>
      </div>
      ${Ns(e,o.trendMode,o.isDark)}
    </div>

    ${h?`
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>\u6700\u65B0\u7B2C ${h.idx} \u8F6E\u8C03\u7528\u660E\u7EC6</span>
          <span>${wt(h.timestampMs)} \xB7 ${ee(ia(h.modelName!=="Unknown"?h.modelName:o.modelLabel))}</span>
        </div>
        <div class="cv-latest-grid">
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u4E0A\u4E0B\u6587\u589E\u91CF</div>
            <div class="cv-latest-v ${h.deltaTokens<0?"is-down":"is-up"}">${h.deltaTokens>=0?"+":""}${z(h.deltaTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u65B0\u589E / \u7F13\u8BFB</div>
            <div class="cv-latest-v">${z(h.inputTokens)} / ${z(h.cacheReadTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u672C\u8F6E\u4EA7\u51FA</div>
            <div class="cv-latest-v">${z(h.outputTokens)}${h.thinkingTokens>0?` (\u601D${z(h.thinkingTokens)})`:""}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u901F\u7387 / \u8017\u65F6</div>
            <div class="cv-latest-v">${h.tps?`${h.tps} t/s`:"\u2014"} \xB7 ${at(h.durationMs??h.streamingMs)}</div>
          </div>
        </div>
      </div>`:""}
  `}function Us(o){let e=o.session,i=e?.recentTurns??[],a=e?.streamingTps??null,t=e?.peakTps??null,n=e?.avgTtftMs??null,s=e?.totalOutputTokens??0,r=e?.totalThinkingTokens??0,l=Math.max(0,s-r),c=Math.max(1,l+r),d=Math.round(l/c*100),h=100-d,p=i.map(m=>m.durationMs??m.streamingMs).filter(m=>!!(m&&m>0)),u=p.length>0?Math.round(p.reduce((m,v)=>m+v,0)/p.length):null,f=a===null?{cls:"",txt:"\u5F85\u751F\u6210"}:a>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:a>=50?{cls:"is-warn",txt:"\u9AD8\u6548\u7A33\u5065"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"},y=[...i].reverse().slice(0,6);return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${wi("speed")}
        <span class="cv-model-badge">${ee(o.modelLabel)}</span>
        <span class="cv-pill ${f.cls}">\u26A1 ${f.txt}</span>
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
        <div class="cv-kpi-val">${at(n)}</div>
        <div class="cv-kpi-sub">TTFT \u54CD\u5E94</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5E73\u5747\u603B\u8017\u65F6</div>
        <div class="cv-kpi-val">${at(u)}</div>
        <div class="cv-kpi-sub">\u7AEF\u5230\u7AEF\u5355\u8F6E</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6DF1\u5EA6\u601D\u8003</div>
        <div class="cv-kpi-val">${r>0?z(r):"--"}</div>
        <div class="cv-kpi-sub">\u5360\u8F93\u51FA ${s>0?`${h}%`:"--"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6709\u6548\u8F6E\u6B21</div>
        <div class="cv-kpi-val">${i.filter(m=>m.tps).length}/${e?.generationCount??0}</div>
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
      ${Ds(e,o.speedChart,o.isDark)}
      <div class="cv-sub-track" style="height:5px;margin-top:6px;">
        <span class="cv-seg-bar" style="width:${s>0?d:0}%;background:#38bdf8"></span>
        <span class="cv-seg-bar" style="width:${s>0?h:0}%;background:#f59e0b"></span>
      </div>
      <div class="cv-legend">
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u6B63\u6587\u54CD\u5E94 ${z(l)} (${s>0?d:0}%)</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003 ${z(r)} (${s>0?h:0}%)</span>
      </div>
    </div>

    <div class="cv-card cv-card-grow">
      <div class="cv-sec-title">
        <span>\u9010\u8F6E\u6027\u80FD\u660E\u7EC6</span>
        <span>\u6700\u65B0 ${y.length} \u8F6E</span>
      </div>
      ${y.length>0?`<div class="cv-speed-tbl-wrap">
              <table class="cv-tbl">
                <thead>
                  <tr>
                    <th>\u65F6\u95F4</th>
                    <th>\u8F6E\u6B21</th>
                    <th>\u6A21\u578B</th>
                    <th class="r">\u9996\u5B57</th>
                    <th class="r">\u8017\u65F6</th>
                    <th class="r">\u901F\u7387</th>
                    <th class="r">\u4EA7\u51FA / \u589E\u91CF</th>
                  </tr>
                </thead>
                <tbody>
                  ${y.map(m=>{let v=m.durationMs??m.streamingMs,x=v?v>=3e4?"slow":v>=1e4?"mid":"fast":"",b=m.tps?m.tps>=95?"fast":m.tps>=50?"mid":"slow":"";return`<tr>
                        <td class="mut">${wt(m.timestampMs)}</td>
                        <td>#${m.idx}</td>
                        <td class="cv-mod-cell" title="${ee(m.modelName)}">${ee(ia(m.modelName))}</td>
                        <td class="r">${at(m.ttftMs)}</td>
                        <td class="r ${x}">${at(v)}</td>
                        <td class="r ${b}">${m.tps?`${m.tps} t/s`:"\u2014"}</td>
                        <td class="r">${z(m.outputTokens)} / ${m.deltaTokens>=0?"+":""}${z(m.deltaTokens)}</td>
                      </tr>`}).join("")}
                </tbody>
              </table>
            </div>`:'<div class="cv-empty">\u5C1A\u65E0\u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u8BB0\u5F55\u3002</div>'}
    </div>
  `}function Ws(o,e){let i=o?.contextUsedTokens??0,a=o?.totalInputTokens??0,t=o?.totalCacheReadTokens??0,n=o?.totalOutputTokens??0,s=o?.totalThinkingTokens??0,r=a+t+n,l=o?.categories??[],c=a+t,d=c>0?Math.round(t*.9/c*100):0,h=o&&o.estimatedCostUsd>0&&d>0?o.estimatedCostUsd*(d/Math.max(12,100-d)):0,p=[{lbl:"\u65B0\u589E\u8F93\u5165",val:a,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:t,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:n,col:"#a78bfa"}],u=Math.max(1,a+t+n),f=30,y=2*Math.PI*f,m=0,v=p.map(x=>{if(x.val<=0)return"";let b=x.val/u,k=b*y,S=-m*y;return m+=b,`<circle cx="38" cy="38" r="${f}" fill="none" stroke="${x.col}" stroke-width="8.5" stroke-dasharray="${k.toFixed(2)} ${(y-k).toFixed(2)}" stroke-dashoffset="${S.toFixed(2)}" transform="rotate(-90 38 38)" />`}).join("");return`
    <div class="cv-session-stack">
      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210</span>
          <span>\u4F30 ${o?We(o.estimatedCostUsd):"$0.00"}</span>
        </div>
        <div class="cv-donut-wide">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${f}" fill="none" stroke="${e?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="8.5" />
            ${v}
            <text x="38" y="36" text-anchor="middle" fill="${e?"#f1f5f9":"#0f172a"}" font-size="11" font-weight="700">${r>0?z(r):"--"}</text>
            <text x="38" y="47" text-anchor="middle" fill="${e?"#989fae":"#64748b"}" font-size="7.5">\u672C\u4F1A\u8BDD</text>
          </svg>
          <div class="cv-donut-metrics">
            ${p.map(x=>`
              <div class="cv-donut-cell">
                <div class="cv-legend-item"><span class="cv-dot" style="background:${x.col}"></span>${x.lbl}</div>
                <div class="cv-donut-cell-v"><strong>${z(x.val)}</strong> <span class="cv-lbl">(${r>0?Math.round(x.val/u*100):0}%)</span></div>
              </div>`).join("")}
            <div class="cv-donut-cell">
              <div class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003</div>
              <div class="cv-donut-cell-v"><strong>${z(s)}</strong></div>
            </div>
          </div>
        </div>
        ${t>0?`<div class="cv-save-strip">
                <span>\u2726 \u63D0\u793A\u8BCD\u7F13\u5B58\u547D\u4E2D\u7387 ${o?.cacheHitRate??0}%</span>
                <span>\u7701\u7EA6 ${d}% \u8F93\u5165\u8D39${h>.005?`\uFF08\u2248 ${We(h)}\uFF09`:""}</span>
              </div>`:""}
      </div>

      <div class="cv-card cv-card-grow" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u4E0A\u4E0B\u6587\u89E3\u5256\u53F0 \xB7 \u5206\u7C7B\u6E05\u5355</span>
          <span>${l.length>0?`${l.length} \u7C7B \xB7 ${z(i)}`:"\u6682\u65E0\u660E\u7EC6"}</span>
        </div>
        ${l.length>0?`<div class="cv-cat-list">${l.map((x,b)=>`
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item" style="color:${e?"#e2e8f0":"#1e293b"};">
                      <span class="cv-dot" style="background:${it[b%it.length]}"></span>
                      <span>${ee(x.label)}</span>
                    </span>
                    <span><strong>${z(x.tokens)}</strong> <span class="cv-lbl">(${x.percent}%)</span></span>
                  </div>
                  <div class="cv-bar-track">
                    <div class="cv-bar-fill" style="width:${Math.min(100,x.percent)}%;background:${it[b%it.length]}"></div>
                  </div>
                  ${x.children&&x.children.length>0?`<div class="cv-chips">${x.children.slice(0,6).map(k=>`<span class="cv-chip">${ee(k.label)} \xB7 ${z(k.tokens)}</span>`).join("")}</div>`:""}
                </div>`).join("")}</div>`:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
      </div>
    </div>
  `}function Ys(o,e){let i=o??(e?Date.parse(e):Number.NaN);if(!Number.isFinite(i)||i<=0)return"\u91CD\u7F6E\u65F6\u95F4\u5F85\u540C\u6B65";let a=Date.now(),t=i-a,n=new Date(i),s=y=>String(y).padStart(2,"0"),r=new Date(a),c=n.getFullYear()===r.getFullYear()&&n.getMonth()===r.getMonth()&&n.getDate()===r.getDate()?`${s(n.getHours())}:${s(n.getMinutes())}`:`${n.getMonth()+1}/${n.getDate()} ${s(n.getHours())}:${s(n.getMinutes())}`;if(t<=6e4)return`\u5373\u5C06\u91CD\u7F6E \xB7 ${c}`;let d=Math.floor(t/6e4),h=Math.floor(d/1440),p=Math.floor(d%1440/60),u=d%60,f="";return h>0?f=p>0?`${h}\u5929${p}\u65F6\u540E`:`${h}\u5929\u540E`:p>0?f=u>0?`${p}\u65F6${u}\u5206\u540E`:`${p}\u5C0F\u65F6\u540E`:f=`${u}\u5206\u540E`,`${f} \xB7 ${c}`}function Vs(o,e){let i=[];for(let s of o)for(let r of s.buckets??[])i.push({bucket:r,groupName:s.displayName||""});if(i.length===0)return{bucket5h:null,bucket7d:null};let a=(e||"").toLowerCase(),t=s=>{let r=`${s.groupName} ${s.bucket.bucketId} ${s.bucket.displayName}`.toLowerCase();return!!(a.includes("claude")&&r.includes("claude")||a.includes("gemini")&&r.includes("gemini")||a.includes("gpt")&&r.includes("gpt"))},n=s=>{let r=i.filter(d=>s.test(`${d.bucket.window} ${d.bucket.bucketId} ${d.bucket.displayName}`));if(r.length===0)return null;let l=r.filter(t),c=l.length>0?l:r;return c.sort((d,h)=>d.bucket.remainingPercent-h.bucket.remainingPercent),c[0].bucket};return{bucket5h:n(/5h|5\s*hour|five/i),bucket7d:n(/week|7d|7\s*day/i)}}function js(o,e,i,a){let{bucket5h:t,bucket7d:n}=Vs(o,i),s=(r,l,c)=>{if(!c)return`
        <div class="cv-qcard">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
            <span class="cv-qcard-pct mut">--%</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:0%"></div></div>
          <div class="cv-qcard-reset">${e==="no_permission"?"\u65E0\u6743\u9650\u8BFB\u53D6":e==="error"?"\u6682\u672A\u8FDE\u63A5":"\u540C\u6B65\u4E2D\u2026"}</div>
        </div>
      `;let d=Math.max(0,Math.min(100,c.remainingPercent)),h=d<=20?"#f43f5e":d<=45?"#f59e0b":a?"#34d399":"#10b981",p=d<=20?"is-danger":d<=45?"is-warn":"is-ok",u=Ys(c.resetAtMs,c.resetTime),f=c.pacePercentPerHour!==null&&c.pacePercentPerHour>0?`\u5F53\u524D\u6D88\u8017\u901F\u7387\u7EA6 ${c.pacePercentPerHour.toFixed(1)}%/h`:`${c.displayName||r} \u5269\u4F59 ${d}%`;return`
      <div class="cv-qcard" title="${ee(f)}">
        <div class="cv-qcard-top">
          <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
          <span class="cv-qcard-pct ${p}">${d.toFixed(d%1===0?0:1)}%</span>
        </div>
        <div class="cv-qtrack">
          <div class="cv-qfill" style="width:${d.toFixed(1)}%;background:${h};"></div>
        </div>
        <div class="cv-qcard-reset">\u91CD\u7F6E ${ee(u)}</div>
      </div>
    `};return`
    <div class="cv-quota-2">
      ${s("5 \u5C0F\u65F6\u989D\u5EA6","5h",t)}
      ${s("7 \u5929\u989D\u5EA6","7d",n)}
    </div>
  `}function Xs(o){let e=o.session,i=e?.allTurns&&e.allTurns.length>0?e.allTurns:e?.recentTurns??[],a=[...i].reverse(),t=e?.generationCount??i.length,n=e?.totalInputTokens??0,s=e?.totalCacheReadTokens??0,r=e?.totalOutputTokens??0,l=e?.totalThinkingTokens??0,c=n+s+r,d=e?.cacheHitRate??0,h=e?.estimatedCostUsd??0,p=0,u=0,f=0,y=0,m=0,v=0;for(let S of i){let L=S.inputTokens+S.cacheReadTokens+S.outputTokens;S.cacheHitRate>=80?(p+=1,u+=L,f+=S.costUsd):(y+=1,m+=L,v+=S.costUsd)}let x=Gs(i,o.heatmapMetric,o.isDark,o.themeMode??"host"),b=o.usageFilter==="high_cache"?a.filter(S=>S.cacheHitRate>=80):o.usageFilter==="low_cache"?a.filter(S=>S.cacheHitRate<80):a,k=b.length>0?b.slice(0,100).map(S=>{let L=S.durationMs??S.streamingMs,N=L?L>=3e4?"slow":L>=1e4?"mid":"fast":"mut",B=S.inputTokens+S.cacheReadTokens,F=`\u7B2C #${S.idx} \u8F6E \xB7 \u65B0\u589E\u8F93\u5165 ${z(S.inputTokens)} + \u7F13\u5B58\u8BFB\u53D6 ${z(S.cacheReadTokens)}`,Y=S.thinkingTokens>0?`\u603B\u8F93\u51FA ${z(S.outputTokens)}\uFF08\u542B\u6DF1\u5EA6\u601D\u8003 ${z(S.thinkingTokens)}\uFF09`:`\u603B\u8F93\u51FA ${z(S.outputTokens)}`,E=(S.status??"ok")==="ok";return`<tr>
              <td class="mut" title="\u7B2C #${S.idx} \u8F6E">${wt(S.timestampMs)}</td>
              <td class="cv-mod-cell" title="${ee(S.modelName)}">${ee(ia(S.modelName))}</td>
              <td class="r" title="${ee(F)}">${z(B)}</td>
              <td class="r" title="${ee(Y)}">${z(S.outputTokens)}</td>
              <td class="r">${S.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${We(S.costUsd,!0)}</td>
              <td class="r">${xi(S.ttftMs)}</td>
              <td class="r ${N}">${xi(L)}</td>
              <td class="r">${S.tps?`${S.tps} tok/s`:"\u2014"}</td>
              <td class="r"><span class="cv-st ${E?"is-ok":"is-err"}">\u25CF ${E?"\u6210\u529F":"\u5F02\u5E38"}</span></td>
            </tr>`}).join(""):'<tr><td colspan="10" class="cv-empty">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u8BF7\u6C42\u660E\u7EC6\u8BB0\u5F55</td></tr>';return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${wi("usage")}
        <span class="cv-pill">\u547D\u4E2D ${d}%</span>
        <span class="cv-pill is-ok">\u4F30 ${We(h)}</span>
      </div>
      <div class="cv-top-acts">
        <div class="cv-seg">
          <button type="button" class="${o.heatmapMetric==="tokens"?"is-active":""}" data-hm="tokens">Token</button>
          <button type="button" class="${o.heatmapMetric==="requests"?"is-active":""}" data-hm="requests">\u8BF7\u6C42</button>
          <button type="button" class="${o.heatmapMetric==="cost"?"is-active":""}" data-hm="cost">\u8D39\u7528</button>
        </div>
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u989D\u5EA6\u4E0E\u7528\u91CF">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    ${js(o.quotaGroups,o.quotaState,o.modelLabel,o.isDark)}

    <div class="cv-card cv-hm-card" style="padding:6.5px 9px;">
      ${x.html}
    </div>

    <div class="cv-summary-line">
      <span>${t} \u4E2A\u8BF7\u6C42 \xB7 \u65B0\u589E\u8F93\u5165 ${z(n)} \xB7 \u8F93\u51FA ${z(r)}${l>0?`\uFF08\u601D\u8003 ${z(l)}\uFF09`:""} \xB7 \u7F13\u5B58\u8BFB\u53D6 ${z(s)}${e&&e.compactionCount>0?` \xB7 \u538B\u7F29 ${e.compactionCount} \u6B21`:""}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${o.usageFilter==="all"?" is-active":""}" data-ufilter="all">
        <div class="cv-fcard-k">\u5168\u90E8\u8BF7\u6C42</div>
        <div class="cv-fcard-v"><strong>${t}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${z(c)} token \xB7 \u4F30 ${We(h)}</div>
      </button>
      <button type="button" class="cv-fcard${o.usageFilter==="high_cache"?" is-active":""}" data-ufilter="high_cache">
        <div class="cv-fcard-k">\u9AD8\u7F13\u5B58\u547D\u4E2D (\u226580%)</div>
        <div class="cv-fcard-v"><strong>${p}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${z(u)} token \xB7 \u4F30 ${We(f)}</div>
      </button>
      <button type="button" class="cv-fcard${o.usageFilter==="low_cache"?" is-active":""}" data-ufilter="low_cache">
        <div class="cv-fcard-k">\u4F4E\u547D\u4E2D / \u51B7\u542F\u52A8 (&lt;80%)</div>
        <div class="cv-fcard-v"><strong>${y}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${z(m)} token \xB7 \u4F30 ${We(v)}</div>
      </button>
    </div>

    <div class="cv-view-bar">
      <span class="cv-lbl">${o.usageView==="requests"?`\u5F53\u524D\u4F1A\u8BDD ${b.length} \u6761\u8BF7\u6C42\u8BB0\u5F55\uFF08\u60AC\u505C\u8F93\u5165/\u8F93\u51FA\u53EF\u770B\u7F13\u5B58\u4E0E\u601D\u8003\u660E\u7EC6\uFF09`:"\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210\u4E0E\u4E0A\u4E0B\u6587\u5206\u7C7B\u89E3\u5256\u53F0"}</span>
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
          <tbody>${k}</tbody>
        </table>
      </div>`:Ws(e,o.isDark)}
  `}function Ks(o){let e=Math.max(0,Math.floor(o/1e3)),i=Math.floor(e/60),a=e%60;return`${i}:${String(a).padStart(2,"0")}`}function Zs(o){let e=o.taskProgress,i=e?e.phase==="thinking"||e.phase==="running_tool"||e.phase==="waiting_subagent":!1,a=18,t=2*Math.PI*a,n=e?.percent??(e?.phase==="completed"?100:i?62:0),s=t*(1-n/100),r=e?.phase==="error"?"#fb7185":e?.phase==="completed"?"#22c55e":i?"#38bdf8":"#94a3b8",l=!e||e.phase==="idle"?{cls:"",txt:"\u7A7A\u95F2\u5F85\u547D"}:e.phase==="completed"?{cls:"is-ok",txt:"\u672C\u8F6E\u5DF2\u5B8C\u6210"}:e.phase==="error"?{cls:"is-danger",txt:"\u6267\u884C\u5F02\u5E38"}:{cls:"is-warn",txt:"\u6301\u7EED\u8FD0\u884C\u4E2D"},c=e?i?Math.max(e.elapsedMs,Date.now()-e.startedAtMs):e.elapsedMs:0,d=(e?.recentTimeline??[]).map(u=>u.durationMs).filter(u=>typeof u=="number"&&u>0),h=d.length>0?Math.round(d.reduce((u,f)=>u+f,0)/d.length):null,p=!e||e.phase==="idle"?"\u7B49\u5F85\u6307\u4EE4\u89E6\u53D1":e.phase==="completed"?"\u5168\u90E8\u6B65\u9AA4\u5DF2\u6536\u655B":e.phase==="error"?"\u8BF7\u68C0\u67E5\u5F02\u5E38\u56DE\u6267":"\u6301\u7EED\u540C\u6B65\u6700\u65B0\u8FDB\u5EA6";return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${wi("task")}
        <span class="cv-pill ${l.cls}">${l.txt}</span>
        ${e&&e.totalSteps>0?`<span class="cv-pill">${e.completedSteps}/${e.totalSteps} \u6B65</span>`:""}
      </div>
      <div class="cv-top-acts">
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u4EFB\u52A1\u8FDB\u5EA6">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    ${e?`
      <div class="cv-card cv-task-hero">
        <div class="cv-task-ring-wrap">
          <svg width="44" height="44" viewBox="0 0 44 44">
            <circle cx="22" cy="22" r="${a}" fill="none" stroke="${o.isDark?"rgba(255,255,255,0.1)":"rgba(15,23,42,0.1)"}" stroke-width="3.6" />
            <circle cx="22" cy="22" r="${a}" fill="none" stroke="${r}" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="${t.toFixed(1)}" stroke-dashoffset="${s.toFixed(1)}" transform="rotate(-90 22 22)" />
          </svg>
          <span class="cv-task-ring-txt">${e.percent!==null?`${e.percent}%`:e.phase==="completed"?"\u2713":i?"\u25CF":"\u2014"}</span>
        </div>
        <div style="min-width:0;flex:1;">
          <div class="cv-task-title">${ee(e.headline)}</div>
          <div class="cv-task-sub">${ee(e.subline||`\u5DE5\u5177\u8C03\u7528 ${e.toolCallCount} \u6B21 \xB7 \u72B6\u6001\u81EA\u52A8\u540C\u6B65`)}</div>
          <div class="cv-task-meta">
            <span>\u6765\u6E90 <strong>${e.source==="steps"?"\u6B65\u9AA4\u6E05\u5355":e.source==="checklist"?"\u4EFB\u52A1\u6587\u4EF6":"\u6267\u884C\u8F68\u8FF9"}</strong></span>
            <span>\xB7</span>
            <span>${p}</span>
          </div>
        </div>
      </div>

      <div class="cv-kpi-4">
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">\u6B65\u9AA4\u8FDB\u5EA6</div>
          <div class="cv-kpi-val is-save">${e.totalSteps>0?`${e.completedSteps}/${e.totalSteps}`:`${n}%`}</div>
          <div class="cv-kpi-sub">${e.totalSteps>0?`\u5B8C\u6210\u7387 ${n}%`:l.txt}</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">\u5DE5\u5177\u8C03\u7528</div>
          <div class="cv-kpi-val">${e.toolCallCount}</div>
          <div class="cv-kpi-sub">\u672C\u8F6E\u7D2F\u8BA1\u64CD\u4F5C</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">\u7D2F\u8BA1\u7528\u65F6</div>
          <div class="cv-kpi-val is-speed"><span data-task-elapsed-start="${i?e.startedAtMs:0}">${Ks(c)}</span></div>
          <div class="cv-kpi-sub">${h?`\u6B65\u5747 ${at(h)}`:"\u5B9E\u65F6\u8BA1\u65F6"}</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">\u72B6\u6001\u5065\u5EB7</div>
          <div class="cv-kpi-val" style="${e.errorCount>0?`color:${o.isDark?"#fb7185":"#e11d48"};`:""}">${e.errorCount>0?`\u91CD\u8BD5 ${e.errorCount}`:"\u96F6\u5F02\u5E38"}</div>
          <div class="cv-kpi-sub">${e.errorCount>0?"\u5DF2\u81EA\u52A8\u6062\u590D/\u91CD\u8BD5":"\u6267\u884C\u94FE\u8DEF\u5E73\u7A33"}</div>
        </div>
      </div>

      ${e.items.length>0?`<div class="cv-card">
              <div class="cv-sec-title"><span>\u4EFB\u52A1\u6B65\u9AA4\u6E05\u5355</span><span>${e.completedSteps} / ${e.totalSteps} \u5DF2\u5B8C\u6210</span></div>
              <div class="cv-task-list">
                ${e.items.map((u,f)=>{let y=u.status==="done"?"is-done":u.status==="in_progress"?"is-active":u.status==="failed"?"is-err":"",m=u.status==="done"?"\u2713":u.status==="in_progress"?"\u25CC":u.status==="failed"?"!":"\u25CB",v=u.status==="done"?"\u5DF2\u5B8C\u6210":u.status==="in_progress"?"\u8FDB\u884C\u4E2D":u.status==="failed"?"\u5931\u8D25":"\u5F85\u6267\u884C";return`<div class="cv-task-row ${y}"><span class="cv-task-ico">${m}</span><span class="cv-task-row-t" title="${ee(u.title)}">${f+1}. ${ee(u.title)}</span><span class="cv-task-st">${v}</span></div>`}).join("")}
              </div>
            </div>`:""}

      <div class="cv-card cv-card-grow">
        <div class="cv-sec-title"><span>\u6700\u8FD1\u6B65\u9AA4\u6D3B\u52A8\u8F68\u8FF9</span><span>\u6700\u8FD1 ${e.recentTimeline.length} \u6B65</span></div>
        ${e.recentTimeline.length>0?`<div class="cv-timeline">
                ${e.recentTimeline.map(u=>`
                  <div class="cv-tl-row ${u.status==="running"?"is-running":""}">
                    <span class="cv-tl-dot"></span>
                    <span class="cv-tl-lbl" title="${ee(u.detail)}">${ee(u.label)}</span>
                    <span class="cv-tl-dur">${u.status==="running"?"\u6267\u884C\u4E2D":at(u.durationMs)}</span>
                  </div>
                `).join("")}
              </div>`:'<div class="cv-empty">\u5F53\u524D\u8F6E\u6B21\u6682\u65E0\u5DE5\u5177\u6267\u884C\u8BB0\u5F55</div>'}
      </div>
    `:'<div class="cv-card"><div class="cv-empty">\u7B49\u5F85\u5F53\u524D\u5BF9\u8BDD\u4EFB\u52A1\u6570\u636E\u540C\u6B65...</div></div>'}
  `}function io(o){return o.kind==="context"?qs(o):o.kind==="speed"?Us(o):o.kind==="task"?Zs(o):Xs(o)}var Qs=576,ao=560;function aa(o){return Qs}function oo(o,e,i="host"){let a=i!=="host"?zi(i).popover:void 0,t=a?.panelBg??(o?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)"),n=a?.cardBg??(o?"rgba(255, 255, 255, 0.033)":"#f8fafc"),s=a?.subCardBg??(o?"rgba(255, 255, 255, 0.032)":"#ffffff"),r=a?.border??(o?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)"),l=a?.borderSub??(o?"rgba(255, 255, 255, 0.072)":"rgba(148, 163, 184, 0.18)"),c=a?.text??(o?"#eceef2":"#0f172a"),d=a?.muted??(o?"#949cad":"#64748b"),h=a?.hoverBg??(o?"rgba(255, 255, 255, 0.07)":"rgba(15, 23, 42, 0.045)"),p=a?.trackBg??(o?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)"),u=a?.indigo??(o?"#818cf8":"#4f46e5"),f=a?.rim??(o?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.42) 50%, transparent 92%)"),y=a?.theadBg??(o?"#181b24":"#f8fafc");return`
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${aa(e)}px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${t};
      border: 1px solid ${r};
      border-radius: 13px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${o?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${o?"0.72":"0.18"}),
        0 3px 12px rgba(15, 23, 42, ${o?"0.32":"0.05"});
      color: ${c};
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
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      overflow-x: hidden;
      overscroll-behavior: contain;
      padding: 9px 11px 10px;
    }
    .cv-body > * {
      flex-shrink: 0;
    }
    .cv-body::-webkit-scrollbar { width: 4px; height: 4px; }
    .cv-body::-webkit-scrollbar-thumb { background: ${r}; border-radius: 99px; }
    .cv-card-grow {
      flex: 1 1 0;
      min-height: 0;
      display: flex !important;
      flex-direction: column;
    }
    .cv-trend-card {
      min-height: 132px;
      justify-content: space-between;
    }
    .cv-trend-card .cv-speed-chart-wrap {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      align-items: center;
    }

    /* \u65E0\u5927\u6807\u9898\u680F\uFF1A\u4E25\u683C\u5355\u884C\u4E0D\u6362\u884C\u9996\u884C\u4FE1\u606F\u4E0E\u5FAE\u6309\u94AE */
    .cv-top-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: nowrap;
      gap: 6px;
      margin-bottom: 7px;
      min-width: 0;
    }
    .cv-top-pills {
      display: flex;
      align-items: center;
      flex-wrap: nowrap;
      gap: 4px;
      flex: 1 1 auto;
      min-width: 0;
      overflow: hidden;
    }
    .cv-top-pills > .cv-pop-switch {
      flex-shrink: 0;
    }
    .cv-top-acts {
      display: flex;
      align-items: center;
      gap: 2.5px;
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
      color: ${d};
      font-size: 11.5px;
      line-height: 1;
      cursor: pointer;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .cv-icon-btn:hover { background: ${h}; color: ${c}; border-color: ${l}; }

    .cv-model-badge {
      display: inline-block;
      flex: 0 1 auto;
      min-width: 56px;
      max-width: 152px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: 9.5px;
      font-weight: 600;
      line-height: 1.25;
      padding: 1.5px 6px;
      border-radius: 5px;
      background: ${o?"rgba(56, 189, 248, 0.14)":"rgba(14, 165, 233, 0.10)"};
      border: 1px solid ${o?"rgba(56, 189, 248, 0.34)":"rgba(14, 165, 233, 0.28)"};
      color: ${o?"#7dd3fc":"#0369a1"};
    }
    .cv-pill {
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
      gap: 3px;
      font-size: 9px;
      font-weight: 600;
      line-height: 1.25;
      padding: 1.5px 5.5px;
      border-radius: 999px;
      border: 1px solid ${l};
      background: ${n};
      color: ${d};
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
      background: ${n};
      border: 1px solid ${l};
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
      color: ${d};
    }
    .cv-lbl { font-size: 9px; color: ${d}; }
    .cv-empty { font-size: 9.5px; color: ${d}; text-align: center; padding: 10px 0; }

    /* \u4E0A\u4E0B\u6587\u53EF\u89C6\u5316\u53CC\u5217\u5E03\u5C40\uFF08\u5339\u914D 122x122 \u5149\u5B66\u6C34\u6676\u4E09\u68F1\u955C\u821E\u53F0\uFF09 */
    .cv-ctx-grid {
      display: grid;
      grid-template-columns: 124px minmax(0, 1fr);
      gap: 12px;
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
      color: ${c};
    }
    .cv-limit-sub { font-size: 10px; font-weight: 500; color: ${d}; font-variant-numeric: tabular-nums; }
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
    .cv-eta-hint { font-size: 9px; color: ${d}; white-space: nowrap; }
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

    /* 8 \u79CD\u53EF\u89C6\u5316\u6837\u5F0F\u5207\u6362\u6761\uFF08\u542B\u9ED8\u8BA4\u54C1\u724C\u4E09\u68F1\u955C\uFF09 */
    .cv-viz-bar {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
      gap: 3px;
      margin-top: 8px;
      padding-top: 7px;
      border-top: 1px solid ${l};
    }
    .cv-viz-btn {
      border: 1px solid transparent;
      background: ${o?"rgba(255,255,255,0.035)":"rgba(15,23,42,0.035)"};
      color: ${d};
      border-radius: 5.5px;
      padding: 3.5px 2px;
      font: 600 9px/1.15 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      cursor: pointer;
      white-space: nowrap;
      text-align: center;
      transition: background-color 140ms ease, color 140ms ease, border-color 140ms ease;
    }
    .cv-viz-btn:hover { background: ${h}; color: ${c}; }
    .cv-viz-btn.is-active {
      background: ${o?"rgba(56, 189, 248, 0.18)":"#ffffff"};
      border-color: ${o?"rgba(56, 189, 248, 0.42)":"rgba(99, 102, 241, 0.36)"};
      color: ${o?"#7dd3fc":u};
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
      border: 1px solid ${l};
      flex-shrink: 0;
    }
    .cv-seg button {
      border: none;
      margin: 0;
      background: transparent;
      color: ${d};
      font: 600 9px/1.2 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      padding: 2px 6px;
      border-radius: 4px;
      cursor: pointer;
      white-space: nowrap;
    }
    .cv-seg button.is-active {
      background: ${o?"rgba(255, 255, 255, 0.14)":"#ffffff"};
      color: ${c};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${o?"0.35":"0.08"});
    }

    .cv-main-track {
      position: relative;
      height: 7.5px;
      border-radius: 999px;
      overflow: hidden;
      background: ${p};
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
      background: ${p};
      margin-top: 3.5px;
      width: 100%;
    }
    .cv-legend { display: flex; flex-wrap: wrap; gap: 3px 8px; margin-top: 5px; }
    .cv-legend-item {
      display: inline-flex;
      align-items: center;
      gap: 3.5px;
      font-size: 9px;
      color: ${d};
      font-variant-numeric: tabular-nums;
      line-height: 1.25;
    }
    .cv-dot { width: 5.5px; height: 5.5px; border-radius: 50%; flex-shrink: 0; display: inline-block; }

    /* KPI \u5361\u7247 */
    .cv-kpi-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-bottom: 7px; }
    .cv-kpi-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6.5px; }
    .cv-kpi {
      background: ${s};
      border: 1px solid ${l};
      border-radius: 8.5px;
      padding: 7px 9px;
      min-width: 0;
    }
    .cv-kpi-lbl { font-size: 9px; color: ${d}; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cv-kpi-val {
      font-size: 13px;
      font-weight: 700;
      color: ${c};
      line-height: 1.25;
      margin-top: 2px;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .cv-kpi-val.is-speed { color: ${o?"#fbbf24":"#d97706"}; }
    .cv-kpi-val.is-save { color: ${o?"#34d399":"#059669"}; }
    .cv-kpi-sub { font-size: 8.5px; color: ${d}; line-height: 1.25; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .cv-svg-chart { width: 100%; display: block; }
    .cv-chart-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 3px;
      font-size: 9px;
      color: ${d};
      font-variant-numeric: tabular-nums;
    }

    /* \u6700\u65B0\u4E00\u8F6E\u660E\u7EC6 */
    .cv-latest-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; margin-top: 4px; }
    .cv-latest-cell {
      background: ${s};
      border: 1px solid ${l};
      border-radius: 6.5px;
      padding: 4.5px 6.5px;
      min-width: 0;
    }
    .cv-latest-k { font-size: 8.5px; color: ${d}; line-height: 1.2; }
    .cv-latest-v {
      font-size: 10.5px;
      font-weight: 650;
      color: ${c};
      margin-top: 1.5px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-latest-v.is-up { color: ${o?"#fbbf24":"#d97706"}; }
    .cv-latest-v.is-down { color: ${o?"#34d399":"#059669"}; }

    /* \u7D27\u51D1\u6027\u80FD\u8868\uFF08\u81EA\u52A8\u5403\u6EE1\u5269\u4F59\u9AD8\u5EA6\uFF0C\u96F6\u5916\u5C42\u6EDA\u52A8\u6761\uFF09 */
    .cv-speed-tbl-wrap {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    .cv-speed-tbl-wrap::-webkit-scrollbar { width: 4px; }
    .cv-speed-tbl-wrap::-webkit-scrollbar-thumb { background: ${r}; border-radius: 99px; }
    .cv-tbl { width: 100%; border-collapse: collapse; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-tbl th {
      text-align: left; font-size: 8.5px; font-weight: 600; color: ${d};
      padding: 0 4px 4.5px; border-bottom: 1px solid ${l};
    }
    .cv-tbl th.r, .cv-tbl td.r { text-align: right; }
    .cv-tbl td {
      padding: 4px 4px;
      border-bottom: 1px solid ${o?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.045)"};
      color: ${c};
      white-space: nowrap;
    }
    .cv-tbl tr:last-child td { border-bottom: none; }
    .cv-tbl .mut, .cv-req-tbl .mut { color: ${d}; }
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
      background: ${s};
      border: 1px solid ${l};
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
      color: ${c};
      white-space: nowrap;
    }
    .cv-qbadge {
      font-size: 8px;
      font-weight: 600;
      padding: 0.5px 4px;
      border-radius: 4px;
      background: ${o?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.06)"};
      color: ${d};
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
    .cv-qcard-pct.mut { color: ${d}; }
    .cv-qtrack {
      height: 4.5px;
      border-radius: 999px;
      background: ${p};
      overflow: hidden;
    }
    .cv-qfill {
      height: 100%;
      border-radius: 999px;
    }
    .cv-qcard-reset {
      margin-top: 3.5px;
      font-size: 8.5px;
      color: ${d};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* \u7528\u91CF\u70ED\u529B\u56FE + 3 \u683C\u7B5B\u9009\u5361 + 10 \u5217\u660E\u7EC6\u8868 */
    .cv-hm-card { background: ${s}; }
    .cv-hm-wrap { width: 100%; overflow-x: auto; }
    .cv-hm-svg { width: 100%; height: auto; display: block; }
    .cv-hm-legend {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 5px;
      font-size: 9px;
      color: ${d};
    }
    .cv-hm-scale { display: inline-flex; align-items: center; gap: 3px; }
    .cv-hm-sq { width: 9px; height: 9px; border-radius: 2.5px; display: inline-block; box-sizing: border-box; }

    .cv-summary-line {
      font-size: 9.5px;
      color: ${d};
      padding: 1px 2px 6px;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-filter-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      background: ${s};
      border: 1px solid ${l};
      border-radius: 9px;
      overflow: hidden;
      margin-bottom: 7px;
    }
    .cv-fcard {
      position: relative;
      text-align: left;
      border: none;
      border-right: 1px solid ${l};
      background: transparent;
      padding: 8px 11px 9px;
      cursor: pointer;
      color: ${c};
      font: inherit;
      transition: background-color 140ms ease;
    }
    .cv-fcard:last-child { border-right: none; }
    .cv-fcard:hover { background: ${h}; }
    .cv-fcard.is-active::after {
      content: "";
      position: absolute;
      left: 0; right: 0; bottom: 0;
      height: 2px;
      background: ${u};
    }
    .cv-fcard-k { font-size: 9.5px; color: ${d}; }
    .cv-fcard-v { margin-top: 2px; font-variant-numeric: tabular-nums; }
    .cv-fcard-v strong { font-size: 16px; font-weight: 700; letter-spacing: -0.02em; color: ${c}; }
    .cv-fcard-v span { font-size: 9.5px; color: ${d}; margin-left: 2px; }
    .cv-fcard-s {
      margin-top: 2px;
      font-size: 9px;
      color: ${d};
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
      flex: 1 1 0;
      min-height: 112px;
      overflow: auto;
      overscroll-behavior: contain;
      border: 1px solid ${l};
      border-radius: 8.5px;
      background: ${s};
    }
    .cv-req-wrap::-webkit-scrollbar { width: 4px; height: 4px; }
    .cv-req-wrap::-webkit-scrollbar-thumb { background: ${r}; border-radius: 99px; }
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
      background: ${y};
      color: ${d};
      font-size: 8px;
      font-weight: 600;
      text-align: left;
      padding: 5px 4px;
      border-bottom: 1px solid ${l};
      white-space: nowrap;
    }
    .cv-req-tbl th.r, .cv-req-tbl td.r { text-align: right; }
    .cv-req-tbl tbody td {
      padding: 4.2px 4px;
      border-bottom: 1px solid ${o?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.048)"};
      color: ${c};
      white-space: nowrap;
    }
    .cv-req-tbl tbody tr:last-child td { border-bottom: none; }
    .cv-req-tbl tbody tr:hover td { background: ${h}; }
    .cv-mod-cell { max-width: 96px; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
    .cv-req-tbl td.cost { color: ${o?"#34d399":"#059669"}; font-weight: 600; }
    .cv-st { font-size: 9px; font-weight: 600; }
    .cv-st.is-ok { color: ${o?"#34d399":"#059669"}; }
    .cv-st.is-err { color: ${o?"#fb7185":"#e11d48"}; }

    /* \u672C\u4F1A\u8BDD\u62C6\u89E3\u4E0A\u4E0B\u7ED3\u6784\uFF08\u5F39\u6027\u5360\u6EE1\u5269\u4F59\u9AD8\u5EA6\uFF0C\u96F6\u5916\u5C42\u6EDA\u52A8\u6761\uFF09 */
    .cv-session-stack { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: 7px; }
    .cv-session-stack > .cv-card:not(.cv-card-grow) { flex-shrink: 0; }
    .cv-donut-wide { display: grid; grid-template-columns: 68px minmax(0, 1fr); gap: 10px; align-items: center; }
    .cv-donut-svg { width: 68px; height: 68px; display: block; }
    .cv-donut-metrics {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 5px;
    }
    .cv-donut-cell {
      background: ${s};
      border: 1px solid ${l};
      border-radius: 7px;
      padding: 5px 7px;
      min-width: 0;
    }
    .cv-donut-cell-v {
      margin-top: 2px;
      font-size: 11px;
      color: ${c};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cv-cat-list {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      padding-right: 2px;
    }
    .cv-cat-list::-webkit-scrollbar { width: 4px; }
    .cv-cat-list::-webkit-scrollbar-thumb { background: ${r}; border-radius: 99px; }
    .cv-save-strip {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-top: 7px; padding: 5px 7px; border-radius: 6.5px;
      background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.24);
      font-size: 9px; color: ${o?"#6ee7b7":"#047857"}; font-variant-numeric: tabular-nums;
    }
    .cv-cat-item { margin-bottom: 6.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-bar-track { height: 4px; border-radius: 99px; background: ${p}; overflow: hidden; margin-top: 2.5px; }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 3.5px; }
    .cv-chip {
      font-size: 8.5px; line-height: 1.25; padding: 1px 5px; border-radius: 4px;
      background: ${o?"rgba(255, 255, 255, 0.06)":"rgba(15, 23, 42, 0.05)"}; color: ${d};
    }

    /* \u9876\u90E8\u56DB\u5F39\u6846\u65E0\u7F1D\u5207\u6362\u5FAE\u80F6\u56CA */
    .cv-pop-switch {
      display: inline-flex;
      padding: 2px;
      gap: 2px;
      border-radius: 7px;
      background: ${o?"rgba(255,255,255,0.05)":"rgba(15,23,42,0.055)"};
      border: 1px solid ${l};
    }
    .cv-pop-sw-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: ${d};
      font-size: 9.5px;
      font-weight: 600;
      padding: 2.5px 7px;
      border-radius: 5px;
      cursor: pointer;
      transition: all 140ms ease;
    }
    .cv-pop-sw-btn:hover { color: ${c}; }
    .cv-pop-sw-btn.is-active {
      background: ${o?"rgba(56,189,248,0.2)":"rgba(14,165,233,0.14)"};
      color: ${o?"#7dd3fc":"#0369a1"};
    }

    /* \u901F\u5EA6\u56FE\u5B9E\u65F6\u4EA4\u4E92\u60AC\u6D6E\u901F\u7387\u6C14\u6CE1 */
    .cv-speed-chart-wrap {
      position: relative;
      width: 100%;
      cursor: crosshair;
    }
    .cv-bar-rect { transition: opacity 120ms ease, filter 120ms ease; cursor: pointer; }
    .cv-bar-rect.is-hovered { opacity: 1 !important; filter: brightness(1.24); }
    .cv-dot-pt { transition: r 120ms ease, filter 120ms ease; cursor: pointer; }
    .cv-dot-pt.is-hovered { filter: drop-shadow(0 0 5px rgba(251,191,36,0.85)); }
    .cv-speed-tip {
      position: absolute;
      z-index: 20;
      pointer-events: none;
      padding: 5px 8px;
      border-radius: 8px;
      background: ${o?"rgba(12, 16, 26, 0.96)":"rgba(255, 255, 255, 0.98)"};
      border: 1px solid ${o?"rgba(148, 187, 255, 0.34)":"rgba(15, 23, 42, 0.16)"};
      box-shadow: 0 8px 22px rgba(0,0,0,0.26);
      color: ${c};
      font-size: 9.5px;
      line-height: 1.4;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      transform: translate(-50%, -100%);
    }
    .cv-speed-tip strong { color: ${o?"#fde68a":"#b45309"}; font-size: 10.5px; }

    /* \u4EFB\u52A1\u8FDB\u5EA6\u5F39\u6846\u6837\u5F0F */
    .cv-task-hero { display: flex; align-items: center; gap: 11px; padding: 9px 11px; }
    .cv-task-ring-wrap { position: relative; width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; }
    .cv-task-ring-txt { position: absolute; font-size: 10px; font-weight: 700; color: ${c}; font-variant-numeric: tabular-nums; }
    .cv-task-title { font-size: 12px; font-weight: 700; color: ${c}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-task-sub { font-size: 10px; color: ${d}; margin-top: 1.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-task-meta { display: flex; gap: 6px; font-size: 9px; color: ${d}; margin-top: 3.5px; font-variant-numeric: tabular-nums; }
    .cv-task-meta strong { color: ${c}; }
    .cv-task-list { display: flex; flex-direction: column; gap: 4px; max-height: 158px; overflow-y: auto; overscroll-behavior: contain; }
    .cv-task-row {
      display: flex; align-items: center; gap: 7px; padding: 4.5px 8px; border-radius: 6.5px;
      font-size: 10.5px; color: ${c}; background: ${o?"rgba(255,255,255,0.03)":"rgba(15,23,42,0.028)"};
    }
    .cv-task-row.is-active { background: ${o?"rgba(56,189,248,0.14)":"rgba(14,165,233,0.10)"}; font-weight: 600; }
    .cv-task-row.is-done { color: ${d}; }
    .cv-task-row.is-done .cv-task-ico { color: #22c55e; }
    .cv-task-row.is-active .cv-task-ico { color: #38bdf8; }
    .cv-task-row.is-err .cv-task-ico { color: #fb7185; }
    .cv-task-ico { width: 12px; text-align: center; font-weight: 700; flex-shrink: 0; }
    .cv-task-row-t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-task-st { font-size: 8.5px; color: ${d}; flex-shrink: 0; padding: 1px 5px; border-radius: 999px; background: ${o?"rgba(255,255,255,0.05)":"rgba(15,23,42,0.05)"}; }
    .cv-task-row.is-active .cv-task-st { color: ${o?"#7dd3fc":"#0369a1"}; background: ${o?"rgba(56,189,248,0.18)":"rgba(14,165,233,0.14)"}; }
    .cv-timeline { flex: 1 1 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 4.5px; padding-right: 2px; }
    .cv-timeline::-webkit-scrollbar { width: 4px; }
    .cv-timeline::-webkit-scrollbar-thumb { background: ${r}; border-radius: 99px; }
    .cv-tl-row {
      display: flex; align-items: center; gap: 8px; font-size: 10px; color: ${c};
      padding: 4.5px 8px; border-radius: 6.5px;
      background: ${s}; border: 1px solid ${l};
    }
    .cv-tl-row.is-running {
      border-color: ${o?"rgba(56,189,248,0.38)":"rgba(14,165,233,0.34)"};
      background: ${o?"rgba(56,189,248,0.08)":"rgba(14,165,233,0.06)"};
    }
    .cv-tl-dot { width: 6px; height: 6px; border-radius: 50%; background: #22c55e; flex-shrink: 0; }
    .cv-tl-row.is-running .cv-tl-dot { background: #38bdf8; box-shadow: 0 0 0 3px rgba(56,189,248,0.28); }
    .cv-tl-lbl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-tl-dur { font-variant-numeric: tabular-nums; color: ${d}; flex-shrink: 0; font-size: 9px; padding: 1px 5px; border-radius: 4px; background: ${o?"rgba(255,255,255,0.045)":"rgba(15,23,42,0.045)"}; }
    .cv-tl-row.is-running .cv-tl-dur { color: #38bdf8; font-weight: 600; }

    ${ha(o)}
  `}var uo="agy-prism-l2-style",ot="data-agy-prism-inline-monitor",so="data-agy-prism-lp-bound",mo="agy-prism-l2-popover-host",ki="agy-prism-l2-mlab-host",fo="agy-prism-l2-hold-host",Js="agy-prism-l2-ctxmenu-host",en="agy-prism-l2-aurora-layer",tn="agy-prism-l2-mascot-host",no="agy-prism-ctx-viz-style-v2",ro="agy-prism-speed-chart-mode",lo="agy-prism-heatmap-metric",an=340,on=540,sn=1280,nn=14,rn=260,ln=[uo,mo,ki,fo,Js,en,ri,tn,hi,"agy-prism-l2-popover","agy-prism-l2-mlab-popup","agy-prism-l2-ctxmenu"];function oa(o,e,i){try{let a=window.localStorage?.getItem(o);if(a&&e.includes(a))return a}catch{}return i}function sa(o,e){try{window.localStorage?.setItem(o,e)}catch{}}function cn(){let o=document.body,e=document.documentElement;if(o?.classList.contains("theme-dark"))return!0;if(o?.classList.contains("theme-light"))return!1;if(e.classList.contains("dark")||e.getAttribute("data-theme")==="dark")return!0;if(e.classList.contains("light")||e.getAttribute("data-theme")==="light")return!1;let i=getComputedStyle(e).colorScheme||"";if(i==="dark")return!0;if(i==="light")return!1;let t=(o&&getComputedStyle(o).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return t?.299*Number(t[1])+.587*Number(t[2])+.114*Number(t[3])<135:!0}function Xe(o){return ba(o)?!0:Et(o)?!1:cn()}function _t(o){if(!o)return null;let e=Object.keys(o).find(u=>u.startsWith("__reactFiber$")||u.startsWith("__reactInternalInstance$"));if(!e)return null;let i=o[e],a=[],t,n,s,r,l,c,d,h,p=0;for(;i&&p<420;){p++;let u=i.memoizedProps??i.pendingProps,f=i.memoizedState,y=[];u&&typeof u=="object"&&(y.push(u),u.value&&typeof u.value=="object"&&y.push(u.value)),f&&typeof f=="object"&&f.memoizedState&&typeof f.memoizedState=="object"&&y.push(f.memoizedState);for(let m of y){if(a.length===0&&Array.isArray(m.modelOptions)&&m.modelOptions.length>0&&(a=m.modelOptions,m.selectedModel&&typeof m.selectedModel=="object"&&(t=m.selectedModel)),!n&&typeof m.conversationId=="string"&&m.conversationId.length>8&&(n=m.conversationId),typeof m.setSelectedModel=="function"){let v=m.setSelectedModel?.bind(m);r||(r=v),l=v}if(typeof m.unwrappedSetSelectedModel=="function"){let v=m.unwrappedSetSelectedModel?.bind(m);c||(c=v),d=v}typeof m.setModelConfigByLabelForConversation=="function"&&(s=m.setModelConfigByLabelForConversation?.bind(m)),typeof m.setCurrentModelConfigByLabel=="function"&&(h=m.setCurrentModelConfigByLabel?.bind(m))}i=i.return??null}return a.length===0&&!s&&!r&&!c&&!h?null:{modelOptions:a,selectedModel:t,conversationId:n,setByLabel:s,setSelected:r,outerSetSelected:l,unwrappedSetSelected:c,outerUnwrappedSetSelected:d,setCurrentByLabel:h}}function Ft(o){try{o(!0)}catch{try{o(!0,{reason:"none",event:new Event("change")})}catch{}}}function dn(o){let e=[],i=new Set,a=(t,n)=>{!t||i.has(t)||(i.add(t),e.push(n))};for(let t of o){if(!t)continue;let n=Object.keys(t).find(l=>l.startsWith("__reactFiber$")||l.startsWith("__reactInternalInstance$"));if(!n)continue;let s=t[n],r=0;for(;s&&r<90;){r++;let l=s.memoizedProps??s.pendingProps,c=[];l&&typeof l=="object"&&(c.push(l),l.value&&typeof l.value=="object"&&c.push(l.value));for(let p of c){let u=p.store,y=u?.state?.open===!0||typeof u?.select=="function"&&(()=>{try{return u.select("open")===!0}catch{return!1}})();if((p.open===!0||y)&&typeof p.setOpen=="function"){let v=p.setOpen.bind(p);a(p.setOpen,()=>Ft(v))}if((p.open===!0||y)&&typeof p.onOpenChange=="function"){let v=p.onOpenChange.bind(p);a(p.onOpenChange,()=>Ft(v))}let m=p.floatingRootContext;if(m&&m.open===!0&&typeof m.onOpenChange=="function"){let v=m.onOpenChange.bind(m);a(m.onOpenChange,()=>Ft(v))}if(p.isOpen===!0&&typeof p.setIsOpen=="function"){let v=p.setIsOpen.bind(p);a(p.setIsOpen,()=>Ft(v))}if(p.menuOpen===!0&&typeof p.setMenuOpen=="function"){let v=p.setMenuOpen.bind(p);a(p.setMenuOpen,()=>Ft(v))}}let d=s.type,h=typeof d=="function"||typeof d=="object"?String(d?.displayName||d?.name||""):"";if(h&&/menu|popover|dropdown|model|select|floating/i.test(h)){let p=s.memoizedState,u=0;for(;p&&typeof p=="object"&&u<20;){u++;let f=p.queue;if(p.memoizedState===!0&&typeof f?.dispatch=="function"){let y=f.dispatch;a(y,()=>y(!0))}p=p.next}}s=s.return??null}}return e}function mt(o){if(o&&o.isConnected)return o;let e=Array.from(document.querySelectorAll('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]')).filter(i=>!i.closest('[data-testid="subagent-tab-conversation"]'));return e.find(i=>{let a=i.getBoundingClientRect();return a.width>0&&a.height>0})||e[0]||null}function na(o,e){let i=mt(o),a=_t(i);if(!a||a.modelOptions.length===0)return{ok:!1};let t;if(e.targetModelId){let n=e.targetModelId.toLowerCase();t=a.modelOptions.find(s=>String(s.modelId||"").toLowerCase()===n)}if(!t&&e.targetLabel){let n=e.targetLabel.trim().toLowerCase();t=a.modelOptions.find(s=>String(s.label||"").trim().toLowerCase()===n)}if(!t){let n=Fe.find(c=>c.id===e.targetEffort)||Fe[1],r=(e.targetLabel||a.selectedModel?.label||(o?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(c=>c.length>=2),l=-1;for(let c of a.modelOptions){let d=String(c.label||"");if(!d)continue;let h=0,p=d.toLowerCase();for(let u of r)p.includes(u)&&(h+=10);(n.matchRegex.test(d)||e.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(d))&&(h+=25),h>l&&(l=h,t=c)}}if(!t?.label)return{ok:!1};try{if(e.keepMenuOpen){if(a.outerUnwrappedSetSelected)return a.outerUnwrappedSetSelected(t),{ok:!0,appliedLabel:t.label};if(a.setByLabel)return a.setByLabel(t.label,a.conversationId,!0),{ok:!0,appliedLabel:t.label};if(a.setCurrentByLabel)return a.setCurrentByLabel(t.label),{ok:!0,appliedLabel:t.label};if(a.outerSetSelected)return a.outerSetSelected(t),{ok:!0,appliedLabel:t.label}}if(a.setSelected)return a.setSelected(t),{ok:!0,appliedLabel:t.label};if(a.unwrappedSetSelected)return a.unwrappedSetSelected(t),{ok:!0,appliedLabel:t.label};if(a.setByLabel)return a.setByLabel(t.label,a.conversationId,!!e.keepMenuOpen),{ok:!0,appliedLabel:t.label};if(a.setCurrentByLabel)return a.setCurrentByLabel(t.label),{ok:!0,appliedLabel:t.label}}catch{return{ok:!1}}return{ok:!1}}function co(o,e,i="obsidian",a){let t=$t(a).rgb,n=Xi(i,o);return`${`
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 1.5px rgba(${t}, 0.42) !important;
  }
  /* \u6A21\u578B\u9009\u62E9\u5F39\u6846\u4E0E\u539F\u751F\u83DC\u5355\u6D6E\u5C42\u5F3A\u5236 100% \u4E0D\u900F\u660E\u5B9E\u5E95\uFF0C\u5B8C\u5168\u906E\u6321\u80CC\u540E\u5BF9\u8BDD\u4E0E\u8F93\u5165\u5185\u5BB9\uFF08\u7EDD\u4E0D\u89E6\u78B0\u5B9A\u4F4D/\u53D8\u6362\u5C5E\u6027\uFF09 */
  [data-base-ui-portal],
  [data-floating-ui-portal],
  [data-radix-popper-content-wrapper] {
    --glass: ${n} !important;
    --popover: ${n} !important;
    --card: ${n} !important;
  }
  [data-base-ui-portal] [role="menu"],
  [data-base-ui-portal] [role="listbox"],
  [data-base-ui-portal] [role="dialog"],
  [data-base-ui-portal] [data-side] > [data-open]:not([role="tooltip"]),
  [data-base-ui-portal] [data-side] > [tabindex]:not([role="tooltip"]),
  [data-base-ui-portal] [data-side] > div:not([role="tooltip"]),
  [data-base-ui-portal] [data-popup]:not([role="tooltip"]),
  [data-floating-ui-portal] [role="menu"],
  [data-floating-ui-portal] [role="listbox"],
  [data-floating-ui-portal] [role="dialog"],
  [data-radix-popper-content-wrapper] [role="menu"],
  [data-radix-popper-content-wrapper] [role="listbox"],
  [data-radix-popper-content-wrapper] [data-state="open"],
  [data-testid*="model-selector"][role="menu"],
  [data-testid*="model-selector"][role="listbox"],
  [data-testid*="model-selector"][role="dialog"],
  [data-testid="model-selector-menu"],
  [data-testid="model-selector-popover"] {
    --glass: ${n} !important;
    background-color: ${n} !important;
    background-image: none !important;
  }
  [data-base-ui-portal] [role="menu"]:not([data-starting-style]):not([data-ending-style]),
  [data-base-ui-portal] [role="listbox"]:not([data-starting-style]):not([data-ending-style]),
  [data-base-ui-portal] [data-side] > [data-open]:not([role="tooltip"]):not([data-starting-style]):not([data-ending-style]),
  [data-base-ui-portal] [data-side] > [tabindex]:not([role="tooltip"]):not([data-starting-style]):not([data-ending-style]),
  [data-base-ui-portal] [data-popup]:not([role="tooltip"]):not([data-starting-style]):not([data-ending-style]),
  [data-testid="model-selector-menu"],
  [data-testid="model-selector-popover"] {
    opacity: 1 !important;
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
  }`}
${Wa(i,a,e)}`}function ho(o){let e=o?"#d4d7df":"#334155",i=o?"#f1f5f9":"#0f172a";return`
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
    .unit:hover { background: ${o?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)"}; color: ${i}; }
    .unit[aria-expanded="true"] {
      background: ${o?"rgba(255, 255, 255, 0.13)":"rgba(15, 23, 42, 0.09)"};
      border-color: ${o?"rgba(255, 255, 255, 0.14)":"rgba(15, 23, 42, 0.12)"};
      color: ${i};
    }
    .ring-svg { width: 14px; height: 14px; display: block; flex-shrink: 0; overflow: visible; }
    .ring-svg .tr { fill: none; stroke: ${o?"rgba(255, 255, 255, 0.18)":"rgba(15, 23, 42, 0.14)"}; stroke-width: 2; }
    .ring-svg .fg {
      fill: none; stroke-width: 2; stroke-linecap: round;
    }
    .val-strong { font-weight: 600; color: ${i}; }
    .val-soft { font-weight: 500; color: ${e}; }
    .ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ico-purple { color: ${o?"#a78bfa":"#7c3aed"}; }
    .task-dot {
      width: 6.5px; height: 6.5px; border-radius: 50%; background: #94a3b8; flex-shrink: 0;
      transition: background 180ms ease;
    }
    .unit-task.is-running .task-dot {
      background: #38bdf8;
      box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.26);
      animation: taskPulse 1.5s ease-in-out infinite;
    }
    .unit-task.is-done .task-dot { background: #22c55e; }
    .unit-task.is-err .task-dot { background: #fb7185; }
    @keyframes taskPulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.25); opacity: 0.72; }
    }

    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens,
    .bar[data-density="minimal"] .unit-task { display: none; }
  `}function hn(o){return`
    *, *::before, *::after { box-sizing: border-box; }
    @keyframes holdShockwave {
      0% { transform: translate(-50%, -50%) scale(0.4); opacity: 0.9; }
      100% { transform: translate(-50%, -50%) scale(3.2); opacity: 0; }
    }
    .hold-frame {
      position: fixed;
      pointer-events: none;
      border-radius: 8px;
      overflow: clip;
      background: ${o?"rgba(139, 92, 246, 0.10)":"rgba(99, 102, 241, 0.08)"};
      box-shadow: ${o?"inset 0 0 0 1.5px rgba(139, 92, 246, 0.72), 0 0 18px rgba(56, 189, 248, 0.30)":"inset 0 0 0 1.5px rgba(99, 102, 241, 0.62), 0 0 14px rgba(99, 102, 241, 0.22)"};
      transition: opacity 200ms ease, box-shadow 180ms ease;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame {
        transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease, box-shadow 180ms ease;
      }
    }
    .hold-frame.is-hot {
      box-shadow: ${o?"inset 0 0 0 2px rgba(236, 72, 153, 0.85), 0 0 28px rgba(139, 92, 246, 0.56)":"inset 0 0 0 2px rgba(236, 72, 153, 0.75), 0 0 22px rgba(139, 92, 246, 0.38)"};
    }
    .hold-frame.is-burst {
      opacity: 0;
      box-shadow: ${o?"inset 0 0 0 2.5px rgba(56, 189, 248, 0.95), 0 0 36px rgba(168, 85, 247, 0.78)":"inset 0 0 0 2.5px rgba(56, 189, 248, 0.90), 0 0 30px rgba(139, 92, 246, 0.56)"};
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame:not([data-motion="off"]).is-burst {
        transform: scale(1.08);
      }
    }
    .hold-fill-track {
      position: absolute;
      inset: 0;
      overflow: clip;
    }
    .hold-fill {
      position: absolute;
      inset: 0;
      background: ${o?"linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.03) 45%, rgba(0, 0, 0, 0.08) 100%), linear-gradient(90deg, rgba(56, 189, 248, 0.42) 0%, rgba(139, 92, 246, 0.48) 52%, rgba(236, 72, 153, 0.52) 100%)":"linear-gradient(180deg, rgba(255, 255, 255, 0.30) 0%, rgba(255, 255, 255, 0) 48%, rgba(15, 23, 42, 0.04) 100%), linear-gradient(90deg, rgba(56, 189, 248, 0.34) 0%, rgba(139, 92, 246, 0.40) 52%, rgba(236, 72, 153, 0.44) 100%)"};
      box-shadow: inset 0 1px 0 ${o?"rgba(255, 255, 255, 0.18)":"rgba(255, 255, 255, 0.45)"};
      clip-path: inset(0 100% 0 0);
      will-change: clip-path;
    }
    .hold-frame.is-hot .hold-fill {
      background: ${o?"linear-gradient(180deg, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.04) 45%, rgba(0, 0, 0, 0.06) 100%), linear-gradient(90deg, rgba(56, 189, 248, 0.50) 0%, rgba(139, 92, 246, 0.56) 52%, rgba(236, 72, 153, 0.60) 100%)":"linear-gradient(180deg, rgba(255, 255, 255, 0.34) 0%, rgba(255, 255, 255, 0) 48%, rgba(15, 23, 42, 0.04) 100%), linear-gradient(90deg, rgba(56, 189, 248, 0.42) 0%, rgba(139, 92, 246, 0.48) 52%, rgba(236, 72, 153, 0.52) 100%)"};
    }
    .hold-fill-edge {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: 2.5px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.92), rgba(125, 211, 252, 0.95) 45%, rgba(236, 72, 153, 0.95));
      box-shadow: 0 0 10px rgba(139, 92, 246, 0.85), 0 0 4px rgba(255, 255, 255, 0.75);
      opacity: 0;
      will-change: transform, opacity;
    }
    .hold-shockwave {
      position: fixed;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 2.5px solid #38bdf8;
      box-shadow: 0 0 22px rgba(139, 92, 246, 0.85), inset 0 0 12px rgba(56, 189, 248, 0.65);
      pointer-events: none;
      opacity: 0;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-shockwave:not([data-motion="off"]).is-burst {
        animation: holdShockwave 360ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
    }
  `}function pn(o,e="host"){let i=Xi(e,o),a=o?"#1a1d28":"#f8fafc",t=o?"#1a1d26":"#f8fafc",n=o?"#161923":"#f8fafd",s=o?"#242938":"#e6eaf1",r=o?"#1f222c":"#f1f5f9",l=o?"#2b3040":"#e2e8f0",c=o?"rgba(255, 255, 255, 0.06)":"rgba(148, 163, 184, 0.26)",d=o?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.30)",h=o?"rgba(255, 255, 255, 0.08)":"rgba(148, 163, 184, 0.20)",p=o?"#eceef2":"#0f172a",u=o?"#949cad":"#64748b",f=o?"#666c7a":"#94a3b8";return`
    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }
    @keyframes mlabPrismReveal {
      0% {
        opacity: 0;
        transform: translateY(24px) scale(0.80);
        filter: blur(4px);
      }
      65% {
        opacity: 1;
        transform: translateY(-4px) scale(1.022);
        filter: blur(0px);
      }
      100% {
        opacity: 1;
        transform: translateY(0) scale(1);
        filter: blur(0px);
      }
    }
    @keyframes mlabRevealSheen {
      0% { transform: translateX(-120%) skewX(-24deg); opacity: 0; }
      20% { opacity: 0.85; }
      100% { transform: translateX(220%) skewX(-24deg); opacity: 0; }
    }
    .mlab-popup {
      position: fixed;
      pointer-events: auto;
      width: 548px;
      max-width: calc(100vw - 24px);
      color: ${p};
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      animation: mlabPrismReveal 360ms cubic-bezier(0.18, 1.24, 0.36, 1) forwards;
    }
    .mlab-panel {
      position: relative;
      isolation: isolate;
      background: ${i};
      opacity: 1;
      border: 1px solid ${d};
      border-radius: 13px;
      padding: 9px 11px 10px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${o?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${o?"0.74":"0.20"}),
        0 0 28px rgba(139, 92, 246, ${o?"0.24":"0.12"});
      overflow: hidden;
      transition: border-color 220ms ease, box-shadow 240ms ease, opacity 220ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .mlab-panel::after {
      content: "";
      position: absolute;
      inset: 0;
      width: 42%;
      pointer-events: none;
      background: linear-gradient(90deg, transparent, rgba(125, 211, 252, ${o?"0.22":"0.32"}), rgba(167, 139, 250, ${o?"0.24":"0.26"}), transparent);
      animation: mlabRevealSheen 620ms cubic-bezier(0.22, 1, 0.36, 1) 70ms both;
      z-index: 9;
    }
    .mlab-panel.is-switching {
      border-color: var(--sw-color, #6366f1);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${o?"0.14":"0.98"}),
        0 0 0 1px color-mix(in srgb, var(--sw-color, #6366f1) 36%, transparent),
        0 0 28px color-mix(in srgb, var(--sw-color, #6366f1) 28%, transparent),
        0 20px 52px -12px rgba(15, 23, 42, ${o?"0.78":"0.22"});
    }
    .mlab-panel.is-switch-done {
      border-color: #10b981;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${o?"0.16":"0.98"}),
        0 0 0 1.5px rgba(16, 185, 129, 0.42),
        0 0 30px rgba(16, 185, 129, 0.26),
        0 20px 52px -12px rgba(15, 23, 42, ${o?"0.76":"0.22"});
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
      background: ${o?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.07)"};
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
      background: ${o?"linear-gradient(90deg, transparent 8%, rgba(167, 139, 250, 0.45) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.45) 50%, transparent 92%)"}; pointer-events: none; z-index: 3;
    }
    .mlab-panel[data-stability="critical"] {
      border-color: rgba(244, 63, 94, 0.52);
      box-shadow: 0 0 22px rgba(244, 63, 94, 0.22), 0 20px 52px -12px rgba(15, 23, 42, 0.72);
    }
    .mlab-panel.is-overload-shake { animation: apShake 80ms linear infinite; }
    .mlab-panel.is-detonating { overflow: visible; }
    .mlab-panel.is-detonating::after { animation: none; opacity: 0; }
    @keyframes apShake { 0%{transform:translate(0,0)} 25%{transform:translate(-2.5px,1.5px)} 50%{transform:translate(2.5px,-1.5px)} 75%{transform:translate(-1.5px,-1px)} 100%{transform:translate(1.5px,1.5px)} }
    @keyframes mlabFlaskDetonateShake {
      0%   { translate: 0 0; rotate: 0deg; scale: 1; }
      8%   { translate: -3px -1px; rotate: -8deg; scale: 1.02; }
      16%  { translate: 3.5px 1px; rotate: 9deg; scale: 1.01; }
      25%  { translate: -4.5px -2px; rotate: -11deg; scale: 1.04; }
      34%  { translate: 4.5px 1.5px; rotate: 12deg; scale: 1.02; }
      43%  { translate: -5.5px -2px; rotate: -14deg; scale: 1.05; }
      52%  { translate: 5.5px 2px; rotate: 15deg; scale: 1.04; }
      61%  { translate: -6.5px -2.5px; rotate: -16deg; scale: 1.07; }
      70%  { translate: 6.5px 2px; rotate: 17deg; scale: 1.06; }
      79%  { translate: -7px -3px; rotate: -18deg; scale: 1.09; }
      88%  { translate: 7px 2.5px; rotate: 18deg; scale: 1.08; }
      94%  { translate: -4.5px -2px; rotate: -12deg; scale: 1.1; }
      100% { translate: 0 -2px; rotate: 0deg; scale: 1.12; }
    }

    /* \u6781\u7B80\u9996\u884C */
    .mlab-top-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-bottom: 7px;
    }
    .mlab-top-left { display: flex; align-items: center; gap: 5px; min-width: 0; }
    .mlab-top-right { display: flex; align-items: center; gap: 5px; flex-shrink: 0; }
    .mlab-sparkle { font-size: 11px; color: ${o?"#c4b5fd":"#6366f1"}; }
    .mlab-cur-pill {
      display: inline-flex; align-items: center; gap: 4.5px;
      padding: 2px 7px 2px 3px; border-radius: 7px;
      background: ${t}; border: 1px solid ${h};
      font-size: 10px; font-weight: 600; color: ${p};
      max-width: 210px; overflow: hidden;
    }
    .mlab-cur-sym {
      display: inline-grid; place-items: center;
      width: 17px; height: 17px; border-radius: 4.5px; flex-shrink: 0;
      background: rgba(20, 184, 166, 0.18); border: 1px solid #14b8a6;
      color: ${o?"#5eead4":"#0f766e"}; font-size: 9px; font-weight: 700;
    }
    .mlab-cur-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mlab-stability-pill {
      font-size: 9px; font-weight: 600; padding: 1.5px 6px; border-radius: 999px;
      border: 1px solid ${h}; background: ${t}; color: ${u}; white-space: nowrap;
    }
    .mlab-stability-pill.is-volatile { background: rgba(245,158,11,0.14); border-color: rgba(245,158,11,0.40); color: ${o?"#fcd34d":"#b45309"}; }
    .mlab-stability-pill.is-critical { background: rgba(244,63,94,0.16); border-color: rgba(244,63,94,0.48); color: ${o?"#fda4af":"#be123c"}; }
    .mlab-top-tip { font-size: 9px; color: ${f}; white-space: nowrap; }
    .mlab-close-btn {
      display: inline-grid; place-items: center; width: 20px; height: 20px;
      border: 1px solid transparent; border-radius: 5px; background: transparent;
      color: ${u}; font-size: 12px; cursor: pointer; padding: 0;
    }
    .mlab-close-btn:hover { background: ${l}; color: ${p}; border-color: ${h}; }

    /* \u7D27\u51D1 18 \u5217\u5468\u671F\u8868\uFF08overflow: visible + \u7559\u767D\u9632\u6B62\u56DB\u5468\u8FB9\u7F18\u5143\u7D20 hover \u653E\u5927\u6216\u53D1\u5149\u65F6\u88AB\u88C1\u5207\uFF09 */
    .mlab-table-wrap { overflow: visible; padding: 3px 2px 2px; }
    .mlab-grid { display: grid; grid-template-columns: repeat(18, minmax(0, 1fr)); gap: 2.5px; }
    .mlab-f-grid { margin-top: 5.5px; }
    .mlab-recess {
      grid-column: 3 / 13; grid-row: 1 / 4;
      display: flex; flex-direction: column; justify-content: center;
      padding: 1px 6px 1px 8px; pointer-events: none; overflow: hidden;
    }
    .mlab-recess-brand { font-size: 15px; font-weight: 700; letter-spacing: -0.02em; color: ${p}; }
    .mlab-recess-sub { font-size: 9.5px; color: ${u}; margin-top: 2px; line-height: 1.3; }
    .mlab-bio-card {
      display: flex; align-items: center; gap: 7px; padding: 4.5px 7px;
      border-radius: 8.5px; background: ${t}; border: 1px solid ${d};
    }
    .mlab-bio-badge {
      width: 32px; height: 32px; border-radius: 7px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      flex-shrink: 0; border: 1.5px solid ${d}; background: ${r}; color: ${p};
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
    .mlab-bio-head { display: flex; align-items: baseline; gap: 4px; font-size: 10.5px; color: ${p}; }
    .mlab-bio-en { font-size: 9px; color: ${u}; }
    .mlab-bio-tag { font-size: 8.5px; padding: 0.5px 4.5px; border-radius: 99px; background: ${o?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)"}; color: ${u}; }
    .mlab-bio-mass { font-size: 8.5px; color: ${f}; margin-left: auto; font-variant-numeric: tabular-nums; }
    .mlab-bio-intro {
      font-size: 9px; color: ${u}; margin-top: 1.5px; line-height: 1.25;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .mlab-bio-quota { font-size: 9px; font-weight: 600; color: ${o?"#5eead4":"#0f766e"}; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mlab-bio-quota.is-cat { color: ${o?"#fcd34d":"#b45309"}; }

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
      background: ${a};
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 48%, ${d});
      box-shadow: 0 8px 22px rgba(15, 23, 42, ${o?"0.42":"0.10"}), 0 0 16px color-mix(in srgb, var(--sw-color, #8b5cf6) 18%, transparent);
    }
    .mlab-switch-hud.is-done {
      border-color: rgba(16, 185, 129, 0.65);
      box-shadow: 0 8px 22px rgba(16, 185, 129, 0.18);
    }
    .mlab-hud-badge {
      width: 34px; height: 34px; border-radius: 8px; flex-shrink: 0;
      display: grid; place-items: center; font-size: 13px; font-weight: 800;
      border: 1.5px solid var(--sw-color, #8b5cf6);
      background: color-mix(in srgb, var(--sw-color, #8b5cf6) 18%, ${r});
      color: ${p};
      animation: mlabHudPulse 1.1s ease-in-out infinite;
    }
    .mlab-switch-hud.is-done .mlab-hud-badge {
      border-color: #10b981;
      background: rgba(16, 185, 129, 0.20);
      color: ${o?"#6ee7b7":"#047857"};
      animation: none;
    }
    .mlab-hud-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
    .mlab-hud-top { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
    .mlab-hud-name {
      font-size: 11px; font-weight: 700; color: ${p};
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .mlab-hud-stage {
      font-size: 9.5px; font-weight: 600;
      color: ${o?"#cbd5e1":"#475569"};
      white-space: nowrap; flex-shrink: 0;
    }
    .mlab-switch-hud.is-done .mlab-hud-stage { color: ${o?"#34d399":"#059669"}; }
    .mlab-hud-pct {
      margin-left: auto; font-size: 12px; font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: ${o?"#f8fafc":"#0f172a"};
      min-width: 34px; text-align: right; flex-shrink: 0;
    }
    .mlab-hud-track {
      position: relative; width: 100%; height: 8px; border-radius: 999px;
      background: ${o?"rgba(255, 255, 255, 0.10)":"rgba(15, 23, 42, 0.10)"};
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
    .mlab-range-marker { display: grid; place-items: center; font-size: 7px; color: ${f}; }

    .mlab-cell {
      position: relative;
      appearance: none; aspect-ratio: 1; border-radius: 4.5px;
      border: 1px solid ${c}; background: ${r}; color: ${p};
      font-size: 9px; font-weight: 550; padding: 0;
      display: grid; place-items: center; cursor: pointer;
      transition: transform 120ms ease, background 120ms ease, border-color 120ms ease, box-shadow 130ms ease;
    }
    .mlab-cell:hover { transform: translateY(-1.5px) scale(1.12); background: ${l}; border-color: ${o?"rgba(255,255,255,0.28)":"rgba(99,102,241,0.45)"}; z-index: 2; }
    .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.90); }
    .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(56,189,248,0.65); box-shadow: 0 0 8px rgba(56,189,248,0.34); }
    .mlab-cell.is-catalyst::after {
      content: ""; position: absolute; right: 2px; top: 2px; width: 3px; height: 3px;
      border-radius: 50%; background: ${o?"#fbbf24":"#d97706"}; opacity: 0.72;
    }
    .mlab-cell.is-featured { font-weight: 700; }
    .mlab-cell.is-featured.tone-mint { background: rgba(20,184,166,0.20); border-color: #14b8a6; color: ${o?"#ccfbf1":"#0f766e"}; box-shadow: 0 0 8px rgba(20,184,166,0.25); }
    .mlab-cell.is-featured.tone-sky { background: rgba(56,189,248,0.20); border-color: #38bdf8; color: ${o?"#e0f2fe":"#0369a1"}; box-shadow: 0 0 8px rgba(56,189,248,0.25); }
    .mlab-cell.is-featured.tone-violet { background: rgba(168,85,247,0.22); border-color: #a855f7; color: ${o?"#f3e8ff":"#6b21a8"}; box-shadow: 0 0 8px rgba(168,85,247,0.26); }
    .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: ${o?"#ffedd5":"#9a3412"}; box-shadow: 0 0 8px rgba(227,110,69,0.26); }
    .mlab-cell.is-featured.tone-amber { background: rgba(245,158,11,0.20); border-color: #f59e0b; color: ${o?"#fef3c7":"#92400e"}; box-shadow: 0 0 8px rgba(245,158,11,0.24); }

    /* \u5E95\u90E8\u7D27\u51D1\u63A7\u5236\u53F0\uFF08\u70E7\u74F6 / \u4E24\u884C\u89C4\u6574\u5DE5\u4F5C\u533A / \u4E3B\u64CD\u4F5C\u6309\u94AE\u4E09\u6BB5\u5782\u76F4\u5C45\u4E2D\u5BF9\u79F0\uFF09 */
    .mlab-console { display: flex; align-items: center; gap: 12px; margin-top: 8px; padding-top: 9px; border-top: 1px solid ${h}; }
    .mlab-flask-slot {
      position: relative; width: 62px; height: 70px; flex-shrink: 0;
      translate: 0 0; rotate: 0deg; scale: 1;
      transition: scale 300ms cubic-bezier(0.22, 1, 0.36, 1), translate 300ms cubic-bezier(0.22, 1, 0.36, 1), filter 300ms ease;
      transform-origin: center bottom;
    }
    .mlab-flask-slot:hover { scale: 1.12; }
    .mlab-panel.is-switching .mlab-flask-slot,
    .mlab-panel[data-stability="volatile"] .mlab-flask-slot,
    .mlab-panel[data-stability="chaos"] .mlab-flask-slot { scale: 1.24; translate: 0 -4px; filter: drop-shadow(0 0 16px rgba(139, 92, 246, 0.45)); }
    .mlab-panel.is-detonating .mlab-flask-slot.is-detonating {
      z-index: 15;
      transform-origin: 42% 84%;
      scale: 1.52;
      translate: 6px -12px;
      transition: scale 440ms cubic-bezier(0.22, 1.4, 0.36, 1), translate 440ms cubic-bezier(0.22, 1.4, 0.36, 1), filter 260ms ease;
      transition-timing-function:
        linear(0, 0.08 4%, 0.34 11%, 0.78 20%, 1.09 30%, 1.18 37%, 1.15 44%, 1.03 55%, 0.96 64%, 0.98 73%, 1.02 83%, 1.005 92%, 1),
        linear(0, 0.08 4%, 0.34 11%, 0.78 20%, 1.09 30%, 1.18 37%, 1.15 44%, 1.03 55%, 0.96 64%, 0.98 73%, 1.02 83%, 1.005 92%, 1),
        ease;
      filter: drop-shadow(0 0 18px rgba(239, 68, 68, 0.85)) drop-shadow(0 0 34px rgba(250, 204, 21, 0.55));
    }
    .mlab-flask-mount {
      position: relative; z-index: 1; width: 100%; height: 100%;
      translate: 0 0; rotate: 0deg; scale: 1;
      transform-origin: 50% 78%;
    }
    .mlab-flask-slot.is-detonating .mlab-flask-mount {
      animation: mlabFlaskDetonateShake 840ms linear forwards;
    }
    .flask-svg { width: 100%; height: 100%; overflow: visible; }
    .flask-outline { stroke: ${o?"#7a7e87":"#94a3b8"}; }
    .mlab-burner-glow { position: absolute; left: 8px; right: 8px; bottom: -2px; height: 12px; border-radius: 50%; filter: blur(6px); opacity: 0; scale: 1; transition: opacity 200ms ease, scale 220ms ease; pointer-events: none; }
    .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.45; background: radial-gradient(circle, rgba(244,200,106,0.82), transparent 72%); }
    .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.65; background: radial-gradient(circle, rgba(59,130,246,0.78), transparent 72%); }
    .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.78; background: radial-gradient(circle, rgba(168,85,247,0.85), rgba(236,72,153,0.42), transparent 74%); }
    .mlab-flask-slot.is-detonating .mlab-burner-glow { opacity: 1; scale: 1.35; background: radial-gradient(circle, rgba(250, 204, 21, 0.98), rgba(239, 68, 68, 0.82), transparent 72%); }

    .mlab-controls { --mlab-pair-w: 229px; flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 7px; }
    .mlab-slots-line { display: flex; align-items: center; gap: 10px; min-width: 0; min-height: 26px; }
    .mlab-slots-row {
      box-sizing: border-box;
      width: var(--mlab-pair-w);
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 5px;
      flex-shrink: 0;
    }
    .mlab-slot {
      box-sizing: border-box;
      width: 100%; height: 26px; border-radius: 6.5px;
      border: 1px dashed ${d}; background: ${t};
      display: grid; place-items: center; font-size: 10px; font-weight: 700; color: ${p};
    }
    .mlab-slot.is-filled { border-style: solid; cursor: pointer; transition: transform 180ms ease, box-shadow 180ms ease; }
    .mlab-slot.is-channeling {
      transform: translateY(-2px) scale(1.09);
      box-shadow: 0 0 12px var(--sw-color, #8b5cf6), inset 0 0 8px rgba(255, 255, 255, 0.25);
    }
    .mlab-slot.tone-neutral { background: ${l}; border-color: ${d}; }
    .mlab-slot.tone-mint { background: rgba(20,184,166,0.22); border-color: #14b8a6; }
    .mlab-slot.tone-sky { background: rgba(56,189,248,0.22); border-color: #38bdf8; }
    .mlab-slot.tone-violet { background: rgba(168,85,247,0.24); border-color: #a855f7; }
    .mlab-slot.tone-coral { background: rgba(227,110,69,0.24); border-color: #e36e45; }
    .mlab-slot.tone-amber { background: rgba(245,158,11,0.22); border-color: #f59e0b; }
    .mlab-slot.tone-radio { background: rgba(200,201,70,0.24); border-color: #c8c946; }

    .mlab-target-preview {
      flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px;
      font-size: 10px; color: ${u}; overflow: hidden;
    }
    .mlab-target-preview strong {
      color: ${p}; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .mlab-prev-arrow { color: ${o?"#5eead4":"#0f766e"}; font-weight: 700; flex-shrink: 0; }
    .mlab-prev-warn { color: ${o?"#fda4af":"#be123c"}; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mlab-mini-prog { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .mlab-mini-prog-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; }
    .mlab-mini-prog-lbl { color: ${p}; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mlab-mini-prog-pct { color: var(--sw-color, #6366f1); font-weight: 800; font-variant-numeric: tabular-nums; flex-shrink: 0; }
    .mlab-mini-prog-track {
      width: 100%; height: 4.5px; border-radius: 999px;
      background: ${o?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.10)"}; overflow: hidden;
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

    .mlab-heat-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: nowrap;
      min-width: 0;
    }

    /* \u5355\u884C\u52A0\u5BBD Codex \u601D\u8003\u7B49\u7EA7\u6761 + \u8212\u7F13\u56DB\u6863\u9012\u589E\u52A0\u901F\u661F\u4E91\u6D41\u5149\u7279\u6548\uFF08\u9AD8\u5BF9\u6BD4\u8282\u70B9\u5706\u70B9 + \u5BBD\u5927\u70B9\u51FB\u70ED\u533A\uFF09 */
    @keyframes codexAuroraDrift {
      0% { transform: translate3d(-44%, 0, 0) scale(1); }
      50% { transform: translate3d(0%, 0, 0) scale(1.06); }
      100% { transform: translate3d(-44%, 0, 0) scale(1); }
    }
    @keyframes codexStreamFlow {
      0% { transform: translate3d(-50%, 0, 0); }
      100% { transform: translate3d(0%, 0, 0); }
    }
    @keyframes codexSheenSweep {
      0% { transform: translate3d(-140%, 0, 0) skewX(-24deg); opacity: 0; }
      20% { opacity: 0.78; }
      78% { opacity: 0.68; }
      100% { transform: translate3d(320%, 0, 0) skewX(-24deg); opacity: 0; }
    }
    @keyframes codexStarDrift {
      0% {
        transform: translate3d(calc(var(--sx, 12px) * -0.55), calc(var(--sy, -1.2px) * -0.5), 0) scale(0.55);
        opacity: 0.14;
      }
      35% {
        transform: translate3d(calc(var(--sx, 12px) * 0.15), var(--sy, -1.2px), 0) scale(1.22);
        opacity: 0.96;
      }
      72% {
        transform: translate3d(calc(var(--sx, 12px) * 0.72), calc(var(--sy, -1.2px) * -0.4), 0) scale(0.92);
        opacity: 0.76;
      }
      100% {
        transform: translate3d(var(--sx, 12px), calc(var(--sy, -1.2px) * 0.6), 0) scale(0.50);
        opacity: 0.12;
      }
    }
    @keyframes codexAuraPulse {
      0%, 100% { opacity: 0.22; transform: scale(0.98, 0.90); }
      50% { opacity: 0.58; transform: scale(1.02, 1.12); }
    }
    @keyframes codexBoltPulse {
      0%, 100% { opacity: 0.78; transform: scale(0.96); }
      50% { opacity: 1; transform: scale(1.12); }
    }
    @keyframes codexThumbPulse {
      0%, 100% { transform: translate(-50%, -50%) scale(1); }
      50% { transform: translate(-50%, -50%) scale(1.05); }
    }

    .mlab-effort-deck {
      --star-speed: 1.85;
      box-sizing: border-box;
      position: relative;
      flex: 0 0 var(--mlab-pair-w);
      width: var(--mlab-pair-w);
      display: flex;
      align-items: center;
      gap: 7px;
      height: 32px;
      padding: 0 9px 0 8px;
      border-radius: 9px;
      background: ${o?"rgba(255, 255, 255, 0.035)":"rgba(15, 23, 42, 0.032)"};
      border: 1px solid ${h};
      transition: border-color 220ms ease, background 220ms ease;
    }
    .mlab-effort-deck[data-heat="low"] { --star-speed: 2.6; }
    .mlab-effort-deck[data-heat="medium"] { --star-speed: 1.85; }
    .mlab-effort-deck[data-heat="high"] {
      --star-speed: 1.3;
      border-color: ${o?"rgba(96, 165, 250, 0.24)":"rgba(37, 99, 235, 0.16)"};
    }
    .mlab-effort-deck[data-heat="xhigh"] {
      --star-speed: 0.92;
      border-color: ${o?"rgba(167, 139, 250, 0.28)":"rgba(124, 58, 237, 0.18)"};
    }

    .mlab-effort-bolt {
      display: inline-grid;
      place-items: center;
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      color: ${u};
      transition: color 200ms ease;
    }
    .mlab-effort-bolt svg { width: 12px; height: 12px; }
    .mlab-effort-deck[data-heat="low"] .mlab-effort-bolt { color: ${o?"#38bdf8":"#0284c7"}; }
    .mlab-effort-deck[data-heat="medium"] .mlab-effort-bolt { color: ${o?"#60a5fa":"#2563eb"}; }
    .mlab-effort-deck[data-heat="high"] .mlab-effort-bolt { color: ${o?"#60a5fa":"#1d6ef2"}; }
    .mlab-effort-deck[data-heat="xhigh"] .mlab-effort-bolt { color: ${o?"#c084fc":"#7c3aed"}; }

    .mlab-effort-name {
      appearance: none;
      border: 0;
      background: transparent;
      padding: 2px 3px;
      min-width: 38px;
      text-align: center;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: -0.01em;
      line-height: 1.1;
      color: ${o?"#60a5fa":"#2563eb"};
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      transition: color 180ms ease, opacity 140ms ease;
    }
    .mlab-effort-name:hover { opacity: 0.80; }
    .mlab-effort-deck[data-heat="low"] .mlab-effort-name { color: ${o?"#7dd3fc":"#0284c7"}; }
    .mlab-effort-deck[data-heat="medium"] .mlab-effort-name { color: ${o?"#60a5fa":"#2563eb"}; }
    .mlab-effort-deck[data-heat="high"] .mlab-effort-name { color: ${o?"#60a5fa":"#1a6ce7"}; }
    .mlab-effort-deck[data-heat="xhigh"] .mlab-effort-name {
      background: linear-gradient(90deg, ${o?"#818cf8, #c084fc, #f472b6":"#4338ca, #7c3aed, #a855f7"});
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .mlab-effort-name.is-fallback {
      background: none !important;
      color: ${o?"#fbbf24":"#b45309"} !important;
      font-size: 9.5px;
    }

    .mlab-codex-slider {
      --track-h: 14px;
      --thumb-size: 18px;
      --slider-ratio: 0.3333;
      --effort-accent: #2563eb;
      position: relative;
      flex: 1 1 auto;
      min-width: 0;
      height: 28px;
      display: flex;
      align-items: center;
      user-select: none;
    }
    .mlab-codex-slider.is-kb-focus .mlab-codex-track {
      box-shadow: 0 0 0 2px var(--effort-accent, #2563eb);
    }
    .mlab-codex-slider[data-heat="low"] { --effort-accent: #0ea5e9; }
    .mlab-codex-slider[data-heat="medium"] { --effort-accent: #2563eb; }
    .mlab-codex-slider[data-heat="high"] { --effort-accent: #1d6ef2; }
    .mlab-codex-slider[data-heat="xhigh"] { --effort-accent: #8b5cf6; }

    .mlab-codex-aura {
      position: absolute;
      left: 1px;
      right: 1px;
      top: 2px;
      bottom: 2px;
      border-radius: 999px;
      pointer-events: none;
      filter: blur(5px);
      opacity: 0.24;
      background: linear-gradient(90deg, rgba(56, 189, 248, 0.50), rgba(37, 99, 235, 0.44));
      transition: background 220ms ease, opacity 220ms ease;
    }
    .mlab-codex-slider[data-heat="low"] .mlab-codex-aura {
      background: linear-gradient(90deg, rgba(14, 165, 233, 0.45), rgba(56, 189, 248, 0.28));
      opacity: 0.22;
    }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-aura {
      background: linear-gradient(90deg, rgba(29, 78, 216, 0.62), rgba(59, 130, 246, 0.56));
      opacity: 0.44;
    }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-aura {
      background: linear-gradient(90deg, rgba(37, 99, 235, 0.72), rgba(124, 58, 237, 0.82), rgba(236, 72, 153, 0.66));
      opacity: 0.64;
    }

    .mlab-codex-track {
      position: relative;
      width: 100%;
      height: var(--track-h);
      border-radius: 999px;
      background: ${s};
      box-shadow: inset 0 1px 1.5px rgba(15, 23, 42, ${o?"0.46":"0.11"});
      pointer-events: none;
    }
    .mlab-codex-fill {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: calc(var(--thumb-size) + (100% - var(--thumb-size)) * var(--slider-ratio));
      border-radius: 999px;
      overflow: hidden;
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 54%, #38bdf8 100%);
      transition: width 220ms cubic-bezier(0.22, 1, 0.36, 1), background 220ms ease;
    }
    .mlab-codex-slider[data-heat="low"] .mlab-codex-fill {
      background: linear-gradient(90deg, #0284c7 0%, #0ea5e9 55%, #38bdf8 100%);
    }
    .mlab-codex-slider[data-heat="medium"] .mlab-codex-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 52%, #3b82f6 100%);
    }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #2563eb 42%, #3b82f6 76%, #60a5fa 100%);
    }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-fill {
      background: linear-gradient(90deg, #1d4ed8 0%, #4338ca 24%, #7c3aed 54%, #a855f7 80%, #c084fc 100%);
    }

    .mlab-codex-aurora {
      position: absolute;
      inset: 0;
      width: 210%;
      background: linear-gradient(90deg, rgba(125, 211, 252, 0.12) 0%, rgba(125, 211, 252, 0.46) 28%, rgba(56, 189, 248, 0.16) 52%, rgba(196, 181, 253, 0.46) 76%, rgba(125, 211, 252, 0.12) 100%);
      opacity: 0.54;
      will-change: transform;
    }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-aurora {
      background: linear-gradient(90deg, rgba(96, 165, 250, 0.14) 0%, rgba(147, 197, 253, 0.58) 32%, rgba(59, 130, 246, 0.18) 58%, rgba(125, 211, 252, 0.56) 84%, rgba(96, 165, 250, 0.14) 100%);
      opacity: 0.76;
    }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-aurora {
      background: linear-gradient(90deg, rgba(59, 130, 246, 0.22) 0%, rgba(192, 132, 252, 0.68) 26%, rgba(244, 114, 182, 0.54) 52%, rgba(96, 165, 250, 0.62) 76%, rgba(192, 132, 252, 0.22) 100%);
      opacity: 0.96;
    }

    /* \u67D4\u548C\u659C\u5411\u80FD\u91CF\u6D41\u7EB9\uFF08\u968F\u601D\u8003\u7B49\u7EA7\u63D0\u5347\u5E73\u7F13\u63D0\u901F\uFF09 */
    .mlab-codex-stream {
      position: absolute;
      inset: 0;
      width: 200%;
      background: repeating-linear-gradient(
        -58deg,
        rgba(255, 255, 255, 0) 0 10px,
        rgba(255, 255, 255, 0.20) 10px 14px,
        rgba(255, 255, 255, 0) 14px 24px
      );
      opacity: 0.14;
      will-change: transform;
    }
    .mlab-codex-slider[data-heat="medium"] .mlab-codex-stream { opacity: 0.22; }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-stream { opacity: 0.32; }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-stream {
      background: repeating-linear-gradient(
        -58deg,
        rgba(255, 255, 255, 0) 0 8px,
        rgba(255, 255, 255, 0.24) 8px 12px,
        rgba(244, 114, 182, 0.20) 12px 16px,
        rgba(255, 255, 255, 0) 16px 24px
      );
      opacity: 0.44;
    }

    .mlab-codex-flow {
      position: absolute;
      top: -1px;
      bottom: -1px;
      left: 0;
      width: 36%;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.56), transparent);
      opacity: 0;
      will-change: transform, opacity;
    }
    .mlab-codex-flow-b {
      width: 24%;
      background: linear-gradient(90deg, transparent, rgba(224, 242, 254, 0.62), transparent);
    }

    .mlab-codex-stars {
      position: absolute;
      inset: 0;
      pointer-events: none;
    }
    .mlab-codex-star {
      position: absolute;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 0 4px rgba(255, 255, 255, 0.95), 0 0 7px rgba(196, 181, 253, 0.82);
      opacity: 0.28;
      will-change: transform, opacity;
    }
    .mlab-codex-star.is-bright {
      box-shadow: 0 0 6px #ffffff, 0 0 11px rgba(216, 180, 254, 0.98);
    }
    .mlab-codex-slider[data-heat="low"] .mlab-codex-star:nth-child(n+5) { display: none; }
    .mlab-codex-slider[data-heat="low"] .mlab-codex-star { opacity: 0.48; }
    .mlab-codex-slider[data-heat="medium"] .mlab-codex-star:nth-child(n+9) { display: none; }
    .mlab-codex-slider[data-heat="medium"] .mlab-codex-star { opacity: 0.66; }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-star:nth-child(n+13) { display: none; }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-star { opacity: 0.84; }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-star { opacity: 1; }

    .mlab-codex-dots {
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
    }
    .mlab-codex-dot {
      position: absolute;
      top: 50%;
      left: calc(var(--thumb-size) / 2 + (100% - var(--thumb-size)) * var(--stop-ratio));
      width: 5.5px;
      height: 5.5px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      background: ${o?"rgba(203, 213, 225, 0.62)":"rgba(100, 116, 139, 0.62)"};
      box-shadow: 0 0 0 1.5px ${o?"rgba(15, 23, 42, 0.42)":"rgba(255, 255, 255, 0.78)"};
      transition: background 160ms ease, opacity 160ms ease, transform 160ms ease, box-shadow 160ms ease;
    }
    .mlab-codex-slider:hover .mlab-codex-dot:not(.is-active) {
      transform: translate(-50%, -50%) scale(1.16);
    }
    .mlab-codex-dot.is-passed {
      background: rgba(255, 255, 255, 0.94);
      box-shadow: 0 0 0 1.5px rgba(15, 23, 42, 0.22), 0 0 6px rgba(255, 255, 255, 0.52);
    }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-dot.is-passed {
      background: rgba(255, 255, 255, 0.92);
      box-shadow: 0 0 0 1.5px rgba(49, 16, 94, 0.34), 0 0 6px rgba(255, 255, 255, 0.55);
    }
    .mlab-codex-dot.is-dim {
      background: transparent;
      border: 1.2px dashed ${o?"rgba(148, 163, 184, 0.52)":"rgba(100, 116, 139, 0.52)"};
      box-shadow: none;
    }
    .mlab-codex-dot.is-active { opacity: 0; }

    .mlab-codex-thumb {
      position: absolute;
      top: 50%;
      left: calc(var(--thumb-size) / 2 + (100% - var(--thumb-size)) * var(--slider-ratio));
      width: var(--thumb-size);
      height: var(--thumb-size);
      border-radius: 50%;
      background: #ffffff;
      z-index: 3;
      transform: translate(-50%, -50%) scale(1);
      box-shadow:
        0 1.5px 4px rgba(15, 23, 42, ${o?"0.45":"0.22"}),
        0 0 0 1px rgba(15, 23, 42, 0.08);
      transition: left 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 160ms ease, box-shadow 200ms ease;
    }
    .mlab-codex-slider[data-heat="low"] .mlab-codex-thumb {
      box-shadow: 0 1.5px 5px rgba(14, 165, 233, 0.40), 0 0 8px rgba(56, 189, 248, 0.36), 0 0 0 1px rgba(255, 255, 255, 0.94);
    }
    .mlab-codex-slider[data-heat="high"] .mlab-codex-thumb {
      box-shadow: 0 1.5px 6px rgba(37, 99, 235, 0.46), 0 0 10px rgba(59, 130, 246, 0.38), 0 0 0 1px rgba(255, 255, 255, 0.94);
    }
    .mlab-codex-slider[data-heat="xhigh"] .mlab-codex-thumb {
      box-shadow: 0 1.5px 8px rgba(139, 92, 246, 0.64), 0 0 14px rgba(192, 132, 252, 0.56), 0 0 0 1.2px rgba(255, 255, 255, 0.98);
    }
    .mlab-codex-slider:hover .mlab-codex-thumb {
      transform: translate(-50%, -50%) scale(1.08);
    }
    .mlab-codex-thumb-ring {
      position: absolute;
      inset: 2.5px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, rgba(255, 255, 255, 1), rgba(241, 245, 249, 0.72));
    }

    /* \u539F\u751F <input type="range"> \u900F\u660E\u53E0\u5C42\uFF08\u5BBD\u5927 28px \u70B9\u51FB\u70ED\u533A + WebKit/Firefox \u4F2A\u5143\u7D20\u72EC\u7ACB\u5206\u5757\uFF09 */
    .mlab-effort-range {
      --attr-min: 0;
      --attr-max: 3;
      --control-value: 1;
      --slider-progress: calc((var(--control-value) - var(--attr-min)) / (var(--attr-max) - var(--attr-min)) * 100%);
      position: absolute;
      inset: 0;
      z-index: 4;
      appearance: none;
      -webkit-appearance: none;
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: 999px;
      background: transparent;
      cursor: pointer;
    }
    .mlab-effort-range:focus,
    .mlab-effort-range:focus-visible {
      outline: none;
    }
    .mlab-effort-range::-webkit-slider-runnable-track {
      height: var(--track-h);
      border: 0;
      border-radius: 999px;
      background: transparent;
    }
    .mlab-effort-range::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: var(--thumb-size);
      height: var(--thumb-size);
      margin-block-start: calc((var(--track-h) - var(--thumb-size)) / 2);
      border: 0;
      border-radius: 50%;
      background: transparent;
    }
    .mlab-effort-range::-moz-range-track {
      height: var(--track-h);
      border: 0;
      border-radius: 999px;
      background: transparent;
    }
    .mlab-effort-range::-moz-range-thumb {
      width: var(--thumb-size);
      height: var(--thumb-size);
      border: 0;
      border-radius: 50%;
      background: transparent;
    }

    /* \u8212\u7F13\u56DB\u6863\u9012\u8FDB\u52A0\u901F\u52A8\u6548\uFF08Low -> Medium -> High -> XHigh \u4F18\u96C5\u9010\u7EA7\u63D0\u901F\uFF09 */
    @media (prefers-reduced-motion: no-preference) {
      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-aurora {
        animation: codexAuroraDrift 14s ease-in-out infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-aurora { animation-duration: 10s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-aurora { animation-duration: 6.8s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-aurora { animation-duration: 4.5s; }

      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-stream {
        animation: codexStreamFlow 11s linear infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-stream { animation-duration: 7.5s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-stream { animation-duration: 5.0s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-stream { animation-duration: 3.2s; }

      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-flow {
        animation: codexSheenSweep 10.5s cubic-bezier(0.25, 0.1, 0.25, 1) infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-flow-b {
        animation: codexSheenSweep 10.5s cubic-bezier(0.25, 0.1, 0.25, 1) -5.25s infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-flow { animation-duration: 7.2s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-flow-b { animation-duration: 7.2s; animation-delay: -3.6s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-flow { animation-duration: 4.8s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-flow-b { animation-duration: 4.8s; animation-delay: -2.4s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-flow { animation-duration: 3.1s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-flow-b { animation-duration: 3.1s; animation-delay: -1.55s; }

      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-star {
        animation: codexStarDrift calc(var(--st, 2.6s) * var(--star-speed, 1.85)) linear calc(var(--sd, 0s) * var(--star-speed, 1.85)) infinite;
      }

      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-aura {
        animation: codexAuraPulse 8.5s ease-in-out infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-aura { animation-duration: 6.2s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-aura { animation-duration: 4.4s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-aura { animation-duration: 3.0s; }

      .mlab-effort-deck[data-fx-paused="false"] .mlab-codex-thumb {
        animation: codexThumbPulse 7.5s ease-in-out infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-codex-thumb { animation-duration: 5.5s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-codex-thumb { animation-duration: 4.0s; }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-codex-thumb { animation-duration: 2.8s; }

      .mlab-effort-deck[data-fx-paused="false"][data-heat="medium"] .mlab-effort-bolt {
        animation: codexBoltPulse 6.0s ease-in-out infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="high"] .mlab-effort-bolt {
        animation: codexBoltPulse 4.2s ease-in-out infinite;
      }
      .mlab-effort-deck[data-fx-paused="false"][data-heat="xhigh"] .mlab-effort-bolt {
        animation: codexBoltPulse 2.8s ease-in-out infinite;
      }
    }

    .mlab-utility-group {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      gap: 2px;
      flex-shrink: 0;
    }
    .mlab-utility-sep {
      width: 1px;
      height: 10px;
      background: ${h};
      margin: 0 1px;
    }
    .mlab-chaos-btn,
    .mlab-clear-btn {
      appearance: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 22px;
      padding: 0 6px;
      border-radius: 6px;
      border: 0;
      background: transparent;
      color: ${f};
      font-size: 10px;
      font-weight: 550;
      cursor: pointer;
      white-space: nowrap;
      transition: background 140ms ease, color 140ms ease;
    }
    .mlab-chaos-btn:hover {
      background: rgba(244, 63, 94, ${o?"0.14":"0.08"});
      color: ${o?"#fda4af":"#be123c"};
    }
    .mlab-clear-btn:hover {
      background: ${l};
      color: ${p};
    }

    .mlab-action-col { margin-left: auto; flex-shrink: 0; display: flex; align-items: center; }
    .mlab-brew-btn {
      position: relative; overflow: hidden;
      border: none; border-radius: 9px; height: 32px; padding: 0 18px; min-width: 76px;
      font-size: 11px; font-weight: 650; cursor: pointer; transition: all 180ms ease; white-space: nowrap;
    }
    .mlab-brew-btn:hover { filter: brightness(1.06); transform: translateY(-0.5px); }
    .mlab-brew-btn:active { transform: scale(0.97); }
    .mlab-brew-btn[data-heat="low"] { background: linear-gradient(135deg, #0ea5e9, #38bdf8); color: #ffffff; box-shadow: 0 2px 10px rgba(14, 165, 233, 0.28); }
    .mlab-brew-btn[data-heat="medium"] { background: linear-gradient(135deg, #2563eb, #3b82f6); color: #ffffff; box-shadow: 0 2px 10px rgba(37, 99, 235, 0.28); }
    .mlab-brew-btn[data-heat="high"] { background: linear-gradient(135deg, #1d4ed8, #3b82f6); color: #ffffff; box-shadow: 0 3px 12px rgba(37, 99, 235, 0.34); }
    .mlab-brew-btn[data-heat="xhigh"] { background: linear-gradient(135deg, #4f46e5, #7c3aed, #c026d3); color: #ffffff; box-shadow: 0 3px 14px rgba(124, 58, 237, 0.36); }
    .mlab-brew-btn.is-progressing {
      min-width: 82px; padding: 6.5px 12px;
      background: ${o?"#1e2230":"#1e293b"} !important;
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 55%, transparent);
      color: #ffffff !important;
      box-shadow: 0 0 16px color-mix(in srgb, var(--sw-color, #8b5cf6) 28%, transparent);
    }
    .mlab-brew-btn.is-progressing .mlab-brew-fill {
      position: absolute; left: 0; top: 0; bottom: 0; width: 0%;
      background: linear-gradient(90deg, #38bdf8, var(--sw-color, #8b5cf6), var(--sw-accent, #ec4899));
      opacity: ${o?"0.92":"0.88"};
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
      background: ${i}; border: 1px solid ${d};
      border-radius: 10px; padding: 7px 10px;
      box-shadow: 0 14px 36px rgba(15, 23, 42, ${o?"0.68":"0.18"});
      color: ${p}; opacity: 0; transform: translateY(-5px);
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
    .mlab-toast-sub { font-size: 9.5px; color: ${u}; }
    @media (prefers-reduced-motion: reduce) {
      .mlab-panel.is-overload-shake,
      .mlab-flask-slot.is-detonating .mlab-flask-mount { animation: none; }
      .mlab-panel.is-detonating .mlab-flask-slot.is-detonating { transition: none; }
    }
  `}function po(){for(let o of ln)for(let e of document.querySelectorAll(`#${o}`))e.remove();for(let o of document.querySelectorAll(`[${ot}]`))o.remove()}function un(){let o=window.__AGY_PRISM_L2_CONFIG__;if(!o)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}po();let e=[],i=(w,g,M,$)=>{w.addEventListener(g,M,$),e.push(()=>w.removeEventListener(g,M,$))},a=null,t=null,n=null,s=null,r=null,l=null,c=null,d=null,h=null,p=null,u=null,f="",y="",m=null,v=()=>{m={conversationId:He().conversationId||a?.session?.conversationId||"",baselineCompactions:a?.session?.compactionCount??0,beforeUsed:a?.session?.contextUsedTokens??0,startedAtMs:Date.now()},window.setTimeout(()=>se(!1),1800),window.setTimeout(()=>se(!1),4500)},x=Ut.map(w=>w.id),b=oa(no,x,"prism"),k="comp",S="total",L=oa(ro,["line","bar"],"line"),N=oa(lo,["tokens","requests","cost"],"tokens"),B="all",F="requests",Y=new WeakSet,E=Ua(o.themeMode,o.flags.theme);e.push(E);let I=Xe(o.themeMode),T=document.createElement("style");T.id=uo,T.textContent=co(I,o.flags.theme,o.themeMode,o.accentPreset),document.head.appendChild(T),e.push(()=>T.remove());let C=new li({themeMode:o.themeMode,accentPreset:o.accentPreset,motionLevel:o.motionLevel||"full",enabled:!!o.flags.theme,auroraEnabled:!!(o.flags.theme||o.flags.taskProgress)});e.push(()=>C.destroy());let A=new pi({isDark:()=>Xe(o.themeMode),accentPreset:o.accentPreset,motionLevel:o.motionLevel||"full",getComposerEl:()=>Lt(null).composer}),G=w=>A.show(w);e.push(()=>A.destroy());let q=0,W=new oi({isDark:()=>Xe(o.themeMode),getThemeMode:()=>o.themeMode,isAnimated:()=>o.motionLevel!=="off",getHostModelContext:()=>{let w=mt(null);return _t(w)},applyModelSwitch:w=>{let g=mt(null);return na(g,w)},captureOpenMenuControllers:w=>{let g=mt(null);return dn([w,g])},captureTriggerOpenState:()=>{let w=mt(null);if(!w)return()=>!1;let g=w.getAttribute("aria-expanded")==="true",M=w.hasAttribute("data-popup-open"),$=w.hasAttribute("data-open");return()=>{let R=mt(w);return R?!!(g&&R.getAttribute("aria-expanded")==="false"||M&&!R.hasAttribute("data-popup-open")||$&&!R.hasAttribute("data-open")):!1}},reopenModelMenu:()=>{let g=document.querySelector(`[${ht}]`)?.parentElement;if(g&&g.isConnected&&!g.hasAttribute("data-closed")&&!g.hasAttribute("data-ending-style")&&!g.hasAttribute("hidden")&&g.getBoundingClientRect().height>40)return;let M=mt(null);!M||M.getAttribute("aria-expanded")==="true"||(q=performance.now()+340,M.click(),window.setTimeout(()=>{if(!M.isConnected||M.getAttribute("aria-expanded")==="true")return;let $=document.querySelector(`[${ht}]`);if($&&$.getBoundingClientRect().height>10)return;q=performance.now()+260;let R=M.getBoundingClientRect(),P=R.left+R.width/2,H=R.top+R.height/2;M.dispatchEvent(new PointerEvent("pointerdown",{bubbles:!0,cancelable:!0,button:0,clientX:P,clientY:H})),M.dispatchEvent(new MouseEvent("mousedown",{bubbles:!0,cancelable:!0,button:0,clientX:P,clientY:H})),M.dispatchEvent(new PointerEvent("pointerup",{bubbles:!0,cancelable:!0,button:0,clientX:P,clientY:H})),M.dispatchEvent(new MouseEvent("mouseup",{bubbles:!0,cancelable:!0,button:0,clientX:P,clientY:H})),M.click()},46))},onModelSwitched:()=>{window.setTimeout(()=>se(!0),120)}});W.start(),e.push(()=>W.destroy());let _=null;if(o.flags.mascot){_=new yi({species:o.flags.mascotSpecies||"prism-sprite",duo:!!o.flags.mascotDuo,roster:Array.isArray(o.flags.mascotRoster)?o.flags.mascotRoster:void 0,model:o.flags.mascotModel||"auto",effort:o.flags.mascotEffort||"low",isDark:I,animated:o.motionLevel!=="off",onAskAssistant:g=>{if(typeof window.__agyPrismLayer2Bridge!="function")return;let M=He();window.__agyPrismLayer2Bridge(JSON.stringify({docGen:o.docGen,type:"mascot_ask",requestId:g.requestId,kind:g.kind,species:g.species,duo:g.duo,roster:g.roster,question:g.question,model:g.model,effort:g.effort,conversationId:M.conversationId,isNewChat:M.isNewChat}))}}),e.push(()=>{_?.destroy(),_=null});let w=g=>{let M=g;return!M?.closest||M.closest('[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"]')?!1:!!M.closest('[data-lexical-editor="true"], [contenteditable="true"]')};i(document,"input",g=>{w(g.target)&&_?.notifyUserTyping("type")},!0),i(document,"keydown",g=>{let M=g;M.key==="Enter"&&!M.shiftKey&&!M.metaKey&&!M.ctrlKey&&!M.altKey&&!M.isComposing&&w(M.target)&&_?.notifyUserTyping("submit")},!0)}let Q=0,ie=null,be=()=>{let w=document.title.replace(/^\(\d+\)\s+/,"");document.title=Q>0?`(${Q}) ${w}`:w},oe=()=>{Q>0&&(Q=0,be())};i(window,"focus",oe),i(document,"visibilitychange",()=>{document.hidden||oe()}),e.push(()=>{Q=0,be()});let Se=new ni;if(o.customLocalePack&&Ma(o.customLocalePack),o.localization?.enabled&&o.localization.translateHostUi&&o.localization.locale!=="en"){let w=o.customLocalePack&&o.customLocalePack.code.toLowerCase()===o.localization.locale.toLowerCase()?o.customLocalePack:$a(o.localization.locale);Se.apply(w)}window.__agyPrismLayer2GetI18nStats=()=>Se.getStats(),e.push(()=>{Se.destroy(),delete window.__agyPrismLayer2GetI18nStats});let He=()=>{let g=location.pathname.match(/\/c\/([a-zA-Z0-9_-]{8,})/)?.[1],M=document.querySelector('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]'),$=_t(M)?.conversationId,R=!!document.querySelector('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]'),P=g||$,H=!g&&!R,J=H?`new:${location.pathname}${location.search}`:`cid:${P||location.pathname}`;return{conversationId:H?void 0:P,isNewChat:H,routeKey:J}},Ke=()=>{a&&(a={...a,session:null,taskProgress:null}),ie=null;for(let w of document.querySelectorAll(`[${ot}]`))Ye(w);t&&c&&c(),_?.setTaskRunning(!1),_?.setMood("idle"),_?.syncConversationProgress({phase:"idle",completedSteps:0,totalSteps:0,percent:null,toolCallCount:0,isNewChat:!0}),C.setHorizonState("idle"),C.setStreamingTps(null)},se=(w=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let g=He();g.routeKey!==f&&(f=g.routeKey,Ke()),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:o.docGen,type:"pull_metrics",forceRefresh:w,conversationId:g.conversationId,isNewChat:g.isNewChat}))}catch{}},ge=()=>{d?.destroy(),d=null,c=null,y="",n&&(n.setAttribute("aria-expanded","false"),n=null),s=null,r=null,l=null,t&&(t.remove(),t=null)},ne=()=>{p?.destroy(),p=null,h&&(h.remove(),h=null);for(let w of document.querySelectorAll(`#${ki}`))w.remove()},Ae=()=>{u&&(u.remove(),u=null)};e.push(ge,ne,Ae);let ft=(w,g,M,$)=>{if(t&&n===w&&l===$){ge();return}t&&ge(),ne(),Ae();let R=document.createElement("div");R.id=mo,R.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none;";let P=R.attachShadow({mode:"open"});document.body.appendChild(R),t=R,n=w,s=g,r=M,l=$,w.setAttribute("aria-expanded","true");let H=()=>{if(!l)return;let J=Xe(o.themeMode),X=a?.session??null,re=(X?.modelName&&X.modelName!=="Unknown"?X.modelName:"")||(r?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",Z=g.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),ue=Z?Z.getBoundingClientRect():g.getBoundingClientRect(),ye=Math.min(aa(l),window.innerWidth-24),me=ue.left+(ue.width-ye)*.5,le=Math.max(12,Math.min(window.innerWidth-ye-12,me)),ce=Math.max(12,window.innerHeight-ue.top+10),Me=Math.max(320,Math.min(window.innerHeight-24,ue.top-14)),he=Math.min(ao,Me),we=io({kind:l,isDark:J,themeMode:o.themeMode,session:X,taskProgress:a?.taskProgress??null,quotaGroups:a?.groups??[],quotaState:a?.quotaState??"unknown",modelLabel:re,vizStyle:b,subTrack:k,trendMode:S,speedChart:L,heatmapMetric:N,usageFilter:B,usageView:F,compactNotice:y});d?.destroy(),d=null,P.innerHTML=`
        <style>${oo(J,l,o.themeMode)}</style>
        <section class="cv-panel" data-pop-kind="${l}" style="left:${le}px;bottom:${ce}px;height:${he}px;" role="dialog">
          <div class="cv-body">${we}</div>
        </section>
      `;for(let O of P.querySelectorAll("[data-pop-switch]"))O.addEventListener("click",()=>{let j=O.dataset.popSwitch;!j||j===l||(l=j,H())});if(l==="speed"){let O=P.querySelector('[data-speed-interactive="1"]'),j=O?.querySelector("svg"),K=O?.querySelector(".cv-speed-tip"),U=O?.querySelector(".cv-crosshair"),ae=O?[...O.querySelectorAll(".cv-speed-hit")]:[];if(O&&j&&K&&ae.length>0){let $e=Number(O.dataset.vbW||"510"),Qe=Number(O.dataset.vbH||"78"),Ve=null,je=()=>{Ve&&(Ve.classList.remove("is-hovered"),Ve=null),U&&(U.style.display="none"),K.style.display="none"};O.addEventListener("pointermove",bt=>{let Le=j.getBoundingClientRect();if(Le.width<=0||Le.height<=0)return;let Ge=(bt.clientX-Le.left)/Le.width*$e,Ce=null,xe=1/0;for(let Ot of ae){let Si=Number(Ot.dataset.ptX||"0"),zt=Math.abs(Si-Ge);zt<xe&&(xe=zt,Ce=Ot)}if(!Ce)return;Ve!==Ce&&(Ve?.classList.remove("is-hovered"),Ve=Ce,Ve.classList.add("is-hovered"));let ct=Number(Ce.dataset.ptX||"0"),Tt=Number(Ce.dataset.ptY||"20");U&&(U.setAttribute("x1",ct.toFixed(1)),U.setAttribute("x2",ct.toFixed(1)),U.style.display="");let Mi=Math.max(82,Math.min(Le.width-82,ct/$e*Le.width)),$i=Math.max(30,Tt/Qe*Le.height-6);K.innerHTML=`<div>\u7B2C <strong>#${Ce.dataset.ptIdx}</strong> \u8F6E ${Ce.dataset.ptClock||""} \xB7 <strong>${Ce.dataset.ptTps} tok/s</strong></div><div>\u9996\u5B57 ${Ce.dataset.ptTtft} \xB7 \u8017\u65F6 ${Ce.dataset.ptDur} \xB7 \u8F93\u51FA ${Ce.dataset.ptOut}</div>`,K.style.left=`${Mi.toFixed(1)}px`,K.style.top=`${$i.toFixed(1)}px`,K.style.display="block"}),O.addEventListener("pointerleave",je)}}if(l==="context"){let O=P.querySelector('[data-ctx-interactive="1"]'),j=O?.querySelector("svg"),K=O?.querySelector(".cv-speed-tip"),U=O?.querySelector(".cv-crosshair"),ae=O?[...O.querySelectorAll(".cv-ctx-hit")]:[];if(O&&j&&K&&ae.length>0){let Qe=Number(O.dataset.vbW||"510"),Ve=Number(O.dataset.vbH||"76"),je=null,bt=()=>{je&&(je.classList.remove("is-hovered"),je=null),U&&(U.style.display="none"),K.style.display="none"};O.addEventListener("pointermove",Le=>{let Ge=j.getBoundingClientRect();if(Ge.width<=0||Ge.height<=0)return;let Ce=(Le.clientX-Ge.left)/Ge.width*Qe,xe=null,ct=1/0;for(let ra of ae){let go=Number(ra.dataset.ptX||"0"),la=Math.abs(go-Ce);la<ct&&(ct=la,xe=ra)}if(!xe)return;je!==xe&&(je?.classList.remove("is-hovered"),je=xe,je.classList.add("is-hovered"));let Tt=Number(xe.dataset.ptX||"0"),Mi=Number(xe.dataset.ptY||"20");U&&(U.setAttribute("x1",Tt.toFixed(1)),U.setAttribute("x2",Tt.toFixed(1)),U.style.display="");let $i=Math.max(88,Math.min(Ge.width-88,Tt/Qe*Ge.width)),Ot=Math.max(30,Mi/Ve*Ge.height-6),Si=Number(xe.dataset.ptPct||"0")>0?` (${xe.dataset.ptPct}%)`:"",zt=xe.dataset.ptDrop==="1"?`\u538B\u7F29\u91CA\u653E ${xe.dataset.ptDelta}`:`\u672C\u8F6E\u53D8\u5316 ${xe.dataset.ptDelta}`,bo=xe.dataset.ptTps?` \xB7 ${xe.dataset.ptTps}`:"";K.innerHTML=`<div>\u7B2C <strong>#${xe.dataset.ptIdx}</strong> \u8F6E ${xe.dataset.ptClock||""} \xB7 <strong>${xe.dataset.ptUsed}</strong>${Si}</div><div>${zt}${bo}</div>`,K.style.left=`${$i.toFixed(1)}px`,K.style.top=`${Ot.toFixed(1)}px`,K.style.display="block"}),O.addEventListener("pointerleave",bt)}let $e=P.querySelector('[data-viz-stage="1"]');$e&&(d=new qt($e,b),d.update({pct:X?.contextUsagePercent??0,usedTokens:X?.contextUsedTokens??0,maxTokens:X?.contextMaxTokens??0,cacheHitRate:X?.cacheHitRate??0,categories:X?.categories??[],isDark:J,animated:o.vialAnimation}))}P.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>se(!0)),P.querySelector('[data-act="close"]')?.addEventListener("click",()=>ge()),P.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{let O=r||s||g;ge(),Ee(O)}),P.querySelector('[data-act="compact"]')?.addEventListener("click",()=>{let O=s||g;ge(),ei(O).then(j=>{G(j.message),j.ok&&v()})});for(let O of P.querySelectorAll("[data-viz]"))O.addEventListener("click",()=>{let j=O.dataset.viz;!j||j===b||(b=j,sa(no,j),H())});for(let O of P.querySelectorAll("[data-subtrack]"))O.addEventListener("click",()=>{let j=O.dataset.subtrack;!j||j===k||(k=j,H())});for(let O of P.querySelectorAll("[data-trend]"))O.addEventListener("click",()=>{let j=O.dataset.trend;!j||j===S||(S=j,H())});for(let O of P.querySelectorAll("[data-speedchart]"))O.addEventListener("click",()=>{let j=O.dataset.speedchart;!j||j===L||(L=j,sa(ro,j),H())});for(let O of P.querySelectorAll("[data-hm]"))O.addEventListener("click",()=>{let j=O.dataset.hm;!j||j===N||(N=j,sa(lo,j),H())});for(let O of P.querySelectorAll("[data-ufilter]"))O.addEventListener("click",()=>{let j=O.dataset.ufilter;!j||j===B||(B=j,F!=="requests"&&(F="requests"),H())});for(let O of P.querySelectorAll("[data-uview]"))O.addEventListener("click",()=>{let j=O.dataset.uview;!j||j===F||(F=j,H())})};c=H,H(),se(!1)},Ee=w=>{if(h){ne();return}ge(),Ae(),w.getAttribute("aria-expanded")==="true"&&document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:!0}));for(let ce of document.querySelectorAll(`#${ki}`))ce.remove();let g=Xe(o.themeMode),M=document.createElement("div");M.id=ki,M.style.cssText="position:fixed;inset:0;z-index:2147483050;pointer-events:none;";let $=M.attachShadow({mode:"open"}),R=document.createElement("style");R.textContent=pn(g,o.themeMode);let P=document.createElement("div");P.className="mlab-popup";let H=w.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),J=w.getBoundingClientRect(),X=H?H.getBoundingClientRect():J,re=Math.min(548,window.innerWidth-24),Z=X.left+(X.width-re)*.5,ue=Math.max(12,Math.min(window.innerWidth-re-12,Z)),ye=Math.max(12,window.innerHeight-X.top+10),me=Math.max(24,Math.min(re-24,J.left+J.width*.5-ue));P.style.left=`${ue}px`,P.style.bottom=`${ye}px`,P.style.transformOrigin=`${Math.round(me)}px bottom`,C.triggerPrismBurst(J.left+J.width*.5,J.top+J.height*.35,18),$.appendChild(R),$.appendChild(P),document.body.appendChild(M),h=M,p=new Vt(P,{onModelPicked:(ce,Me,he,we)=>{let O=na(w,{targetLabel:ce,targetModelId:we,targetEffort:Me});return O.ok&&window.setTimeout(()=>se(!0),160),O},onClose:()=>ne()}),p.setAnimated(!0);let le=_t(w);if(a?.models&&p.setModels(a.models),le&&le.modelOptions.length>0){let ce=le.modelOptions.filter(he=>!!he.label&&!he.disabled).map(he=>{let we=he.quotaInfo,O=typeof we?.remainingFraction=="number"?Number((Math.max(0,Math.min(1,we.remainingFraction))*100).toFixed(1)):null;return{label:String(he.label||""),modelId:he.modelId?String(he.modelId):void 0,tagTitle:he.tagTitle?String(he.tagTitle):void 0,remainingPercent:O}}),Me=le.selectedModel?.label||w.getAttribute("data-model-label")||(w.textContent||"").trim();p.setHostModelChoices(ce,Me)}se(!1)},Be=null,Ie=null,Oe=(w=!1)=>{if(Ie!==null&&(cancelAnimationFrame(Ie),Ie=null),!Be)return;let g=Be;Be=null,w&&g.shadowRoot?(g.shadowRoot.querySelector(".hold-frame")?.classList.add("is-burst"),g.shadowRoot.querySelector(".hold-shockwave")?.classList.add("is-burst"),window.setTimeout(()=>g.remove(),380)):g.remove()};e.push(()=>Oe(!1));let nt=w=>{Oe(!1);let g=Xe(o.themeMode),M=o.motionLevel==="off"?"off":"on",$=w.getBoundingClientRect(),R=getComputedStyle(w).borderRadius?.trim()||"",P=!R||/^(?:0(?:px|%|em|rem)?\s*)+$/.test(R)?"8px":R,H=document.createElement("div");H.id=fo,H.style.cssText="position:fixed;inset:0;z-index:2147483080;pointer-events:none;";let J=H.attachShadow({mode:"open"}),X=$.left+$.width*.5,re=$.top+$.height*.5;J.innerHTML=`
      <style>${hn(g)}</style>
      <div class="hold-frame" role="progressbar" aria-label="\u957F\u6309\u84C4\u80FD\u5F00\u542F\u5143\u7D20\u5B9E\u9A8C\u53F0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-motion="${M}">
        <div class="hold-fill-track">
          <div class="hold-fill"></div>
          <div class="hold-fill-edge"></div>
        </div>
      </div>
      <div class="hold-shockwave" data-motion="${M}" style="left:${X}px;top:${re}px;"></div>
    `,document.body.appendChild(H),Be=H;let Z=J.querySelector(".hold-frame"),ue=J.querySelector(".hold-fill"),ye=J.querySelector(".hold-fill-edge");return Z&&(Z.style.left=`${$.left}px`,Z.style.top=`${$.top}px`,Z.style.width=`${$.width}px`,Z.style.height=`${$.height}px`,Z.style.borderRadius=P),me=>{let le=Math.max(0,Math.min(1,me)),ce=Math.round(le*100);if(ue&&(ue.style.clipPath=`inset(0 ${((1-le)*100).toFixed(2)}% 0 0)`),ye){let Me=le>.01&&le<.99;ye.style.opacity=Me?"1":"0",Me&&(ye.style.transform=`translate3d(${(le*$.width).toFixed(1)}px, 0, 0) translateX(-100%)`)}Z&&(Z.setAttribute("aria-valuenow",String(ce)),Z.classList.toggle("is-hot",le>=.65))}},rt=w=>{let g=w;for(let M=0;M<5;M++){let $=g.parentElement;if(!$||$===document.body)break;let R=getComputedStyle($);if((R.display==="flex"||R.display==="inline-flex")&&R.flexDirection!=="column"&&R.flexDirection!=="column-reverse")return{container:$,anchorNode:g};g=$}return w.parentElement?{container:w.parentElement,anchorNode:w}:null},kt=(w,g,M)=>{let $=w.shadowRoot?.querySelector(".bar");if(!$)return;let R=typeof M=="number"&&M>0?M:g?.getBoundingClientRect().width||window.innerWidth,P=R<420?"minimal":R<520?"compact":"full";$.dataset.density!==P&&($.dataset.density=P)},Ye=w=>{let g=w.shadowRoot;if(!g)return;let M=Xe(o.themeMode),$=a?.session,R=!!($&&$.contextMaxTokens>0),P=$?.contextUsagePercent??0,H=$?.contextUsedTokens??0,J=$?.contextMaxTokens??0,X=$?.streamingTps??null,Z=2*Math.PI*6.5,ue=g.querySelector(".unit-ctx"),ye=g.querySelector(".ctx-ring-fg"),me=g.querySelector(".ctx-val");if(ye)if(!R)ye.setAttribute("stroke-dasharray","3.4 3.41"),ye.setAttribute("stroke-dashoffset","0"),ye.setAttribute("stroke",M?"#d4d4d8":"#64748b");else{let U=Math.max(.02,Math.min(1,P/100)),ae=qe(P).mid;ye.setAttribute("stroke-dasharray",Z.toFixed(2)),ye.setAttribute("stroke-dashoffset",(Z*(1-U)).toFixed(2)),ye.setAttribute("stroke",ae)}if(me&&(me.textContent=$?.compactingInProgress?"\u538B\u7F29\u4E2D":R?`${Math.round(P)}%`:"0%"),ue){let U=$?.contextEstimatedAfterCompaction?`\uFF08\u538B\u7F29\u540E\u5B9E\u65F6\u4F30\u7B97\uFF0C\u5DF2\u91CA\u653E ~${z($.lastCompactionFreedTokens??0)}\uFF0C\u4E0B\u8F6E\u5BF9\u8BDD\u81EA\u52A8\u6821\u51C6\uFF09`:$?.compactingInProgress?"\uFF08\u6B63\u5728\u6267\u884C\u539F\u751F\u4E0A\u4E0B\u6587\u538B\u7F29\u2026\uFF09":"";ue.title=R?`\u5F53\u524D\u4E0A\u4E0B\u6587\uFF1A${P}%\uFF08${z(H)} / ${z(J)}\uFF09${U} \xB7 \u7F13\u5B58\u547D\u4E2D ${$?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u4E0A\u4E0B\u6587\u76D1\u63A7`:"\u65B0\u4F1A\u8BDD\u4E0A\u4E0B\u6587 0% \xB7 \u53D1\u9001\u9996\u6761\u6D88\u606F\u540E\u5B9E\u65F6\u7EDF\u8BA1"}let le=g.querySelector(".unit-speed"),ce=g.querySelector(".speed-val");ce&&(ce.textContent=X!==null?`${X} tok/s`:"-- tok/s"),le&&(le.title=X!==null?`\u8F93\u51FA\u901F\u5EA6\uFF1A${X} tok/s${$?.peakTps?`\uFF08\u5CF0\u503C ${$.peakTps} tok/s\uFF09`:""}${$?.avgTtftMs?` \xB7 \u9996\u5B57 ${$.avgTtftMs}ms`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u8D8B\u52BF\u56FE`:"\u7B49\u5F85\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 \xB7 \u70B9\u51FB\u67E5\u770B\u901F\u5EA6\u9762\u677F");let Me=g.querySelector(".unit-tokens"),he=g.querySelector(".tokens-val"),we=$?$.totalInputTokens+$.totalCacheReadTokens+$.totalOutputTokens:0;he&&(he.textContent=we>0?z(we):"0"),Me&&(Me.title=$&&we>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${z(we)}\uFF08\u4F30 ${We($.estimatedCostUsd)}\uFF09\xB7 \u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6");let O=g.querySelector(".unit-task"),j=g.querySelector(".task-val"),K=a?.taskProgress??null;if(O){O.style.display=o.flags.taskProgress===!1?"none":"";let U=!!(K&&(K.phase==="thinking"||K.phase==="running_tool"||K.phase==="waiting_subagent"));O.classList.toggle("is-running",U),O.classList.toggle("is-done",K?.phase==="completed"),O.classList.toggle("is-err",K?.phase==="error");let ae=K?Math.max(0,Math.floor((U?Math.max(K.elapsedMs,Date.now()-K.startedAtMs):K.elapsedMs)/1e3)):0,$e=`${Math.floor(ae/60)}:${String(ae%60).padStart(2,"0")}`;j&&(!K||K.phase==="idle"&&K.totalSteps===0&&K.toolCallCount===0?j.textContent="\u5F85\u547D":K.totalSteps>0?j.textContent=U?`${K.completedSteps}/${K.totalSteps} \xB7 ${$e}`:`${K.completedSteps}/${K.totalSteps}`:U?j.textContent=`${K.toolCallCount>0?`${K.toolCallCount}\u6B65`:"\u601D\u8003"} \xB7 ${$e}`:K.phase==="error"?j.textContent="\u5F02\u5E38":j.textContent=K.toolCallCount>0?`\u5B8C\u6210 ${K.toolCallCount}\u6B65`:"\u5DF2\u5B8C\u6210"),O.title=K?`\u4EFB\u52A1\u8FDB\u5EA6\uFF1A${K.headline}${K.subline?`\uFF08${K.subline}\uFF09`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u5B8C\u6574\u6E05\u5355\u4E0E\u6B65\u9AA4\u65F6\u95F4\u8F74`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u5BF9\u8BDD\u4EFB\u52A1\u8FDB\u5EA6\u4E0E\u6B65\u9AA4\u65F6\u95F4\u8F74"}},Ze=()=>{if(o.flags.codeFold)for(let w of document.querySelectorAll('[data-testid="agent-response"] pre')){if(w.dataset.agyFoldBound==="1")continue;let g=(w.textContent||"").split(`
`).length;if(g<36)continue;w.dataset.agyFoldBound="1";let M=w.previousElementSibling,$=document.createElement("button");$.type="button",$.className="agy-prism-code-fold-btn",$.textContent=`\u6298\u53E0 (${g}\u884C)`,$.addEventListener("click",()=>{let R=w.classList.toggle("agy-prism-code-folded");$.textContent=R?`\u5C55\u5F00 (${g}\u884C)`:`\u6298\u53E0 (${g}\u884C)`}),M&&M.tagName!=="PRE"&&M.clientHeight>0&&M.clientHeight<48?M.appendChild($):w.parentElement?.insertBefore($,w)}},D=()=>{let w=document.querySelectorAll('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]'),g=Xe(o.themeMode),M=null,$=He();f&&$.routeKey!==f?(f=$.routeKey,Ke(),se(!1)):f||(f=$.routeKey);for(let R of w){if(R.closest('[data-testid="subagent-tab-conversation"]'))continue;let P=R.getBoundingClientRect();if(P.width===0&&P.height===0)continue;let H=R.closest('.surface-composer-card, [data-testid="agent-input-box"]');if(H&&!M&&(M=H),!o.flags.vial)continue;let J=rt(R);if(!J)continue;let{container:X,anchorNode:re}=J,Z=X.querySelector(`:scope > [${ot}]`);if(!Z){H?.querySelectorAll(`[${ot}]`).forEach(le=>le.remove()),Z=document.createElement("span"),Z.setAttribute(ot,"1"),Z.style.cssText="display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;";let ue=Z.attachShadow({mode:"open"});ue.innerHTML=`
          <style>${ho(g)}</style>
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
            <button type="button" class="unit unit-task" aria-label="\u5B9E\u65F6\u4EFB\u52A1\u8FDB\u5EA6" aria-expanded="false">
              <span class="task-dot" aria-hidden="true"></span>
              <span class="val-soft task-val">\u5F85\u547D</span>
            </button>
          </span>
        `,re.insertAdjacentElement("afterend",Z);let ye=Z,me=(le,ce)=>{let Me=ue.querySelector(le);Me?.addEventListener("click",he=>{he.stopPropagation(),ft(Me,ye,R,ce)})};if(me(".unit-ctx","context"),me(".unit-speed","speed"),me(".unit-tokens","usage"),me(".unit-task","task"),H&&typeof ResizeObserver<"u"&&!Y.has(H)){Y.add(H);let le=H.getBoundingClientRect().width,ce=null,Me=new ResizeObserver(he=>{let we=he[0]?.contentRect?.width??0;we>0&&Math.abs(we-le)>=20&&(le=we,C.pauseForLayoutShift(480));let O=X.querySelector(`:scope > [${ot}]`);O&&kt(O,H,we),ce!==null&&window.clearTimeout(ce),ce=window.setTimeout(()=>{ce=null,_?.syncAnchor(H),A.syncPosition()},110)});Me.observe(H),e.push(()=>{ce!==null&&window.clearTimeout(ce),Me.disconnect()})}}kt(Z,H),Ye(Z)}_?.syncAnchor(M),A.syncPosition(),Ze(),te(M)},V="",te=w=>{let g=o.defaultModel;if(!g||!g.enabled||!g.modelLabel)return;let M=`${location.pathname}${location.search}`,$=/\/c\/[a-zA-Z0-9_-]{8,}/.test(M);if(!!document.querySelector('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]')){V="";return}let P=$?M:`blank:${M}`;if(V===P)return;let H=mt(w?.querySelector('[data-testid="model-selector-trigger"]')||null);if(!H)return;let J=g.effort==="low"||g.effort==="high"||g.effort==="xhigh"?g.effort:"medium",X=_t(H);if(!X||X.modelOptions.length===0)return;V=P;let re=String(X.selectedModel?.label||"").trim().toLowerCase();if(re&&re===g.modelLabel.trim().toLowerCase())return;let Z=na(H,{targetLabel:g.modelLabel,targetEffort:J});Z.ok&&Z.appliedLabel&&G(`\u65B0\u5EFA\u5BF9\u8BDD\u5DF2\u5E94\u7528\u9ED8\u8BA4\u6A21\u578B\uFF1A${Z.appliedLabel}`)};{let w=sn,g=an,M=on,$=nn,R=null,P=!1,H=!1,J=!1,X=!1,re=null,Z=null,ue=0,ye=0,me=0,le=null,ce=null,Me=U=>{let ae=U.target;if(!(ae instanceof Element))return null;let $e=ae.closest('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]');return!$e||$e.closest('[data-testid="subagent-tab-conversation"]')?null:$e},he=()=>{X=!1,re=null,Z!==null&&(window.clearTimeout(Z),Z=null)},we=U=>{he(),X=!0,re=U,Z=window.setTimeout(()=>{he()},rn)},O=(U=!1)=>{P=!1,le!==null&&(window.clearTimeout(le),le=null),ce=null,R&&(R.removeAttribute("data-agy-prism-pressing"),R=null),Oe(U)},j=()=>{if(!P||J||!R)return;let U=R;J=!0,we(U),ce?.(1),O(!0),Ee(U)};e.push(()=>{O(!1),he()}),i(document,"mousedown",U=>{if(!o.flags.effortSlider||performance.now()<q)return;let ae=U;if(ae.button!==0||ae.metaKey||ae.ctrlKey||ae.altKey||ae.shiftKey)return;let $e=Me(U);$e&&$e.getAttribute("aria-expanded")!=="true"&&U.stopPropagation()},!0),i(document,"pointerdown",U=>{let ae=typeof U.composedPath=="function"?U.composedPath():[U.target],$e=t?ae.includes(t):!1,Qe=ae.some(Ce=>Ce instanceof HTMLElement&&Ce.hasAttribute(ot)),Ve=h?ae.includes(h):!1,je=u?ae.includes(u):!1,bt=Me(U);t&&!$e&&!Qe&&ge(),h&&!Ve&&ne(),u&&!je&&Ae();let Le=U;if(!o.flags.effortSlider||performance.now()<q||!bt||Le.button!==0||Le.metaKey||Le.ctrlKey||Le.altKey||Le.shiftKey)return;if(bt.getAttribute("aria-expanded")==="true"){O(!1),he();return}U.stopPropagation(),O(!1),he(),R=bt,P=!0,H=!1,J=!1,ue=Le.clientX,ye=Le.clientY,me=performance.now(),le=window.setTimeout(()=>j(),w);let Ge=Ce=>{if(!P||!R)return;let xe=Ce-me;xe>=g&&!ce&&(H=!0,R.setAttribute("data-agy-prism-pressing","1"),ce=nt(R));let ct=Math.min(1,Math.max(0,(xe-g)/(w-g)));if(ce?.(ct),xe>=w){j();return}Ie=requestAnimationFrame(Ge)};Ie=requestAnimationFrame(Ge)},!0),i(window,"pointermove",U=>{if(!P)return;let ae=U;if(Math.hypot(ae.clientX-ue,ae.clientY-ye)>$){let $e=performance.now()-me,Qe=R;O(!1),H&&$e>=M&&we(Qe)}},!0);let K=U=>{if(!(!P&&!J))if(P&&!J){let ae=performance.now()-me,$e=R,Qe=H&&ae>=M;O(!1),Qe&&we($e)}else J&&(J=!1,U.preventDefault(),U.stopPropagation())};i(window,"pointerup",K,!0),i(window,"mouseup",K,!0),i(window,"pointercancel",()=>{if(P){let U=performance.now()-me,ae=R;O(!1),H&&U>=M&&we(ae)}},!0),i(window,"blur",()=>{P&&O(!1)}),i(window,"wheel",()=>{if(P){let U=performance.now()-me,ae=R;O(!1),H&&U>=M&&we(ae)}},{capture:!0,passive:!0}),i(document,"contextmenu",()=>{P&&O(!1)},!0),i(document,"click",U=>{if(!X)return;let ae=Me(U);ae&&(!re||re===ae)&&(he(),U.preventDefault(),U.stopPropagation())},!0),i(document,"keydown",U=>{U.key==="Escape"&&(P&&O(!1),ge(),ne(),Ae())},!0)}if(o.themeMode==="host"){let w=Xe(o.themeMode),g=new MutationObserver(()=>{let M=Xe(o.themeMode);if(M!==w){w=M,T.textContent=co(M,o.flags.theme,o.themeMode,o.accentPreset);for(let $ of document.querySelectorAll(`[${ot}]`)){let R=$.shadowRoot?.querySelector("style");R&&(R.textContent=ho(M))}A.refreshTheme(M),t&&c&&c()}});document.body&&g.observe(document.body,{attributes:!0,attributeFilter:["class","data-theme"]}),g.observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),e.push(()=>g.disconnect())}let ve=null;if(o.flags.contextMenuBtw){let w=g=>{typeof window.__agyPrismLayer2Bridge=="function"&&window.__agyPrismLayer2Bridge(JSON.stringify({docGen:o.docGen,...g}))};ve=new ii({isDark:()=>Xe(o.themeMode),installedApps:o.installedApps??[],onFillComposer:(g,M="append")=>{let{editor:$}=Lt(null);return $?(Jt($,g,M).then(R=>{R.skippedForDraft&&G("\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\uFF0C\u4E3A\u9632\u8986\u76D6\u672A\u66FF\u6362")}),!0):(G("\u672A\u5B9A\u4F4D\u5230\u4E3B\u5BF9\u8BDD\u8F93\u5165\u6846"),!1)},onTriggerCompact:()=>{ei(null).then(g=>{G(g.message),g.ok&&v()})},onSessionAction:g=>w({type:"session_action",...g}),onAutoTitleAction:g=>w({type:"auto_title_action",...g}),onFileAction:g=>w({type:"open_local_file",...g}),onShowToast:g=>G(g)}),e.push(()=>{ve?.destroy(),ve=null})}window.__agyPrismLayer2RunAction=async w=>{if(w?.type){if(w.type==="compact"){let g=await ei(null,{dryRun:!!w.dryRun});return w.dryRun||(G(g.message),g.ok&&v()),g}if(w.type==="mascot_reply"&&w.reply)return _?.receiveAssistantReply({requestId:w.requestId,reply:w.reply,partnerReply:w.partnerReply,modelUsed:w.modelUsed}),{ok:!0,message:"mascot_reply_delivered"};if(w.type==="mascot_model_updated"&&w.model)return o.flags.mascotModel=w.model,w.effort&&(o.flags.mascotEffort=w.effort),_?.setModelSelection(w.model,w.effort||o.flags.mascotEffort||"low"),{ok:!0,message:"mascot_model_updated"};if(w.type==="toast"&&w.message)return G(w.message),{ok:!0,message:w.message}}},e.push(()=>{delete window.__agyPrismLayer2RunAction}),window.__agyPrismLayer2PushTelemetry=w=>{if(a=w,m){let H=w.session;if(Date.now()-m.startedAtMs>95e3)m=null;else if(H&&(!m.conversationId||H.conversationId===m.conversationId)&&!H.compactingInProgress&&H.compactionCount>m.baselineCompactions){let X=m.beforeUsed,re=H.contextUsedTokens,Z=Math.max(0,X>0?X-re:H.lastCompactionFreedTokens??0);m=null,X>0&&re<X?G(`\u4E0A\u4E0B\u6587\u538B\u7F29\u5B8C\u6210\uFF1A${z(X)} \u2192 ${z(re)}\uFF08${H.contextUsagePercent}%\uFF0C\u91CA\u653E ${z(Z)}\uFF09`):G(`\u4E0A\u4E0B\u6587\u538B\u7F29\u5B8C\u6210\uFF0C\u5F53\u524D\u5360\u7528 ${H.contextUsagePercent}%\uFF08${z(re)}\uFF09`)}}for(let H of document.querySelectorAll(`[${ot}]`))Ye(H);t&&c&&c(),p&&w.models&&p.setModels(w.models);let g=w.taskProgress??null,M=!!document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]'),$=M||!!(g&&(g.phase==="thinking"||g.phase==="running_tool"||g.phase==="waiting_subagent")),R=ie==="thinking"||ie==="running_tool"||ie==="waiting_subagent";if(_?.setTaskRunning($),C.setStreamingTps(w.session?.streamingTps??null),R&&g?.phase==="completed"&&!M)o.flags.unreadBadge&&(document.hidden||!document.hasFocus())&&(Q++,be()),_?.setMood("celebrate","\u4EFB\u52A1\u5927\u529F\u544A\u6210 \u2726"),C.setHorizonState("success");else if($){let H=g&&g.totalSteps>0?`${g.completedSteps}/${g.totalSteps} `:"";if(g?.phase==="waiting_subagent")_?.setMood("waiting_subagent",`${H}\u7B49\u5B50\u4EE3\u7406\u56DE\u62A5`);else if(g?.phase==="running_tool"){let J=g.recentTimeline?.[0]?.label||g.headline||"\u6267\u884C\u5DE5\u5177\u4E2D";_?.setMood("running_tool",`${H}${J}`)}else _?.setMood("thinking",`${H}${g?.headline||"\u601D\u8003\u63A8\u6F14\u4E2D\u2026"}`);C.setHorizonState("working")}else if(g?.phase==="error")_?.setMood("error","\u4EFB\u52A1\u9047\u5230\u5F02\u5E38"),C.setHorizonState("error");else{let H=o.lowThresholdPercent??20,J=(w.groups??[]).reduce((ue,ye)=>{let me=ye.primaryBucket?.remainingPercent;return typeof me=="number"&&me<ue?me:ue},100),X=w.session?.contextUsagePercent??0,re="idle",Z="";J<=H?(re="low_quota",Z=`\u26A1 \u989D\u5EA6\u4EC5\u5269 ${Math.round(J)}%`,C.setHorizonState("warning")):X>=80?(re="high_ctx",Z=`\u{1F9EA} \u4E0A\u4E0B\u6587 ${Math.round(X)}% \u5EFA\u8BAE\u538B\u7F29`,C.setHorizonState("warning")):C.setHorizonState("idle"),_?.setMood(re,Z)}let P=R&&g?.phase==="completed"&&!M?"completed":$?g?.phase==="waiting_subagent"?"waiting_subagent":g?.phase==="running_tool"?"running_tool":"thinking":g?.phase==="error"?"error":"idle";_?.syncConversationProgress({phase:P,completedSteps:g?.completedSteps??0,totalSteps:g?.totalSteps??0,percent:g?.percent??null,toolCallCount:g?.toolCallCount??0,toolName:g?.recentTimeline?.[0]?.toolName,headline:g?.recentTimeline?.[0]?.label||g?.headline,streamingTps:w.session?.streamingTps??null,contextUsagePercent:w.session?.contextUsagePercent??0,cacheHitRate:w.session?.cacheHitRate??0,generationCount:w.session?.generationCount??0,isNewChat:!w.session}),ie=g?.phase??(M?"thinking":null)},e.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let Te=!1,De=new MutationObserver(w=>{if(Te)return;let g=!1;for(let M=0;M<w.length;M++){let $=w[M].target;if(!($&&$.nodeType===Node.ELEMENT_NODE&&($.id?.startsWith("agy-prism-")||$.closest?.(".monaco-editor, .view-lines, .cm-editor, .xterm, #agy-prism-l2-popover-host, #agy-prism-l2-mascot-host")))){g=!0;break}}g&&(Te=!0,window.setTimeout(()=>{Te=!1,D()},260))});De.observe(document.body,{childList:!0,subtree:!0}),e.push(()=>De.disconnect());let St=window.setInterval(()=>{_?.recheckAnchor();let w=a?.taskProgress,M=!!document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]')||!!(w&&(w.phase==="thinking"||w.phase==="running_tool"||w.phase==="waiting_subagent"));if(_?.setTaskRunning(M),!!M){for(let $ of document.querySelectorAll(`[${ot}]`))Ye($);if(t&&l==="task"&&w){let $=t.shadowRoot?.querySelector("[data-task-elapsed-start]"),R=Number($?.dataset.taskElapsedStart||"0");if($&&R>0){let P=Math.max(0,Math.floor((Date.now()-R)/1e3));$.textContent=`${Math.floor(P/60)}:${String(P%60).padStart(2,"0")}`}}}},1e3);e.push(()=>window.clearInterval(St));let lt=0,st=window.setInterval(()=>{lt++;let w=a?.taskProgress,g=!!document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]'),M=!!a?.session?.compactingInProgress||!!(m&&Date.now()-m.startedAtMs<95e3),$=g||M||!!(w&&(w.phase==="thinking"||w.phase==="running_tool"||w.phase==="waiting_subagent"));_?.setTaskRunning($),($||lt>=15)&&(lt=0,se(!1))},3500);e.push(()=>window.clearInterval(st));let ze=null;i(window,"resize",()=>{C.pauseForLayoutShift(460),ze!==null&&window.clearTimeout(ze),ze=window.setTimeout(()=>{ze=null;let{composer:w}=Lt(null);_?.syncAnchor(w),A.syncPosition()},140)}),e.push(()=>{ze!==null&&window.clearTimeout(ze)}),D(),window.setTimeout(()=>se(!1),120),window.__agyPrismLayer2Cleanup=w=>{if(!(w&&w!==o.docGen)){for(;e.length>0;)try{e.pop()?.()}catch{}po();for(let g of document.querySelectorAll(`[${so}]`))g.removeAttribute(so);for(let g of document.querySelectorAll(`[${ht}]`))g.remove();delete window.__agyPrismLayer2Cleanup}}}un();})();
