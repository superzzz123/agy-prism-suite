"use strict";(()=>{var pi=class{constructor(e,i){this.container=e;let s=`flask-clip-${i}`,t=`flask-grad-${i}`;e.innerHTML=`
      <svg class="flask-svg" viewBox="0 0 110 124" aria-hidden="true">
        <defs>
          <clipPath id="${s}">
            <path d="M44 28 L44 50 L17 104 Q14 111 22 112 L88 112 Q96 111 93 104 L66 50 L66 28 Z" />
          </clipPath>
          <linearGradient id="${t}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--flask-accent, #7be8c7)" stop-opacity="0.92" />
            <stop offset="100%" stop-color="var(--flask-color, #3cc69e)" stop-opacity="0.96" />
          </linearGradient>
        </defs>
        <g class="flask-steam-layer"></g>
        <g clip-path="url(#${s})">
          <path class="flask-wave-back" fill="var(--flask-accent, #7be8c7)" opacity="0.34" d="" />
          <path class="flask-wave-front" fill="url(#${t})" d="" />
          <g class="flask-bubble-layer"></g>
        </g>
        <path class="flask-outline" d="M40 24 L70 24 M44 24 L44 50 L16 105 Q13 113 22 114 L88 114 Q97 113 94 105 L66 50 L66 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        <path class="flask-gloss" d="M47 54 L27 98" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-linecap="round" />
      </svg>
    `,this.wavePath=e.querySelector(".flask-wave-front"),this.waveBackPath=e.querySelector(".flask-wave-back"),this.bubbleGroup=e.querySelector(".flask-bubble-layer"),this.steamGroup=e.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(e){this.animated=e,e?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(e,i=0){if(this.state={...this.state,...e},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+i+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(e=.85){this.energy=Math.min(1.6,this.energy+e);for(let i=0;i<4;i++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let e=this.container.getBoundingClientRect();return{x:e.left+e.width*.5,y:e.top+e.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),i=s=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let t=Math.min(.05,(s-e)/1e3);e=s,this.step(t),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(i):this.rafId=null};this.rafId=requestAnimationFrame(i)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(e){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,e*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,e)),this.phase+=e*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<28&&Math.random()<this.state.bubbleRate*.65&&this.bubbles.push({x:24+Math.random()*62,y:111,r:1.6+Math.random()*2.8,vy:22+Math.random()*32+this.state.agitation*26,alpha:.52+Math.random()*.42});let i=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(s=>(s.y-=s.vy*e,s.x+=Math.sin(this.phase+s.y*.14)*7.5*e,s.y>i+2)),this.state.steamRate>.05&&this.puffs.length<22&&Math.random()<this.state.steamRate*.68&&this.puffs.push({x:55+(Math.random()-.5)*18,y:22,vx:(Math.random()-.5)*18,vy:22+Math.random()*24,r:4.5+Math.random()*6.2,alpha:.62+Math.random()*.32}),this.puffs=this.puffs.filter(s=>(s.x+=s.vx*e,s.y-=s.vy*e,s.r+=9.5*e,s.alpha-=.44*e,s.alpha>.02&&s.y>-26)),this.drawFrame(i)}drawFrame(e){let i=e||112-this.currentLevel*64,s=2.1+this.energy*4.6+this.state.agitation*3.1,t=(n,l)=>{let o=[];for(let r=10;r<=100;r+=6){let c=i+Math.sin(r*.095+this.phase+n)*s*l+Math.cos(r*.17-this.phase*.7+n)*(s*.45*l);o.push(`${r===10?"M":"L"} ${r.toFixed(1)} ${c.toFixed(1)}`)}return o.push("L 100 116 L 10 116 Z"),o.join(" ")};this.wavePath.setAttribute("d",t(0,1)),this.waveBackPath.setAttribute("d",t(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(255,255,255,${n.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(n=>`<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.r.toFixed(1)}" fill="rgba(236,242,250,${n.alpha.toFixed(2)})" />`).join("")}};function dt(a){return a>=80?{light:"#fda4af",mid:"#f43f5e",deep:"#be123c",rim:"#ffe4e6",backWave:"rgba(251, 113, 133, 0.36)",glow:"rgba(244, 63, 94, 0.36)",accent:"#fb7185",statusText:"\u4E34\u754C"}:a>=60?{light:"#fde68a",mid:"#f59e0b",deep:"#b45309",rim:"#fef3c7",backWave:"rgba(251, 191, 36, 0.34)",glow:"rgba(245, 158, 11, 0.34)",accent:"#fbbf24",statusText:"\u504F\u9AD8"}:{light:"#67e8f9",mid:"#14b8a6",deep:"#0284c7",rim:"#cffafe",backWave:"rgba(56, 189, 248, 0.32)",glow:"rgba(20, 184, 166, 0.34)",accent:"#2dd4bf",statusText:"\u5145\u88D5"}}var ui=class{constructor(e,i){this.canvas=e;let s=e.getContext("2d");if(!s)throw new Error("2D canvas unavailable");this.ctx=s,this.isDark=i?.isDark??this.detectDark(),e.style.cursor="pointer",e.addEventListener("click",this.onClick),e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};pointerNormX=0;hovering=!1;clickRing=0;onMove=e=>{if(!this.animated)return;let i=this.canvas.getBoundingClientRect();if(i.width<=0)return;let s=((e.clientX-i.left)/i.width-.5)*2;this.pointerNormX=Math.max(-1,Math.min(1,s)),this.hovering=!0,this.targetTilt=this.pointerNormX*.25,this.energy=Math.min(1.35,this.energy+.055),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};detectDark(){let e=document.documentElement,i=e.getAttribute("data-prism-scheme");if(i==="light")return!1;if(i==="dark")return!0;let s=e.getAttribute("data-prism-theme");if(s==="crystal"||s==="paper"||s==="latte"||s==="dawn"||s==="sage")return!1;if(s==="obsidian"||s==="pine"||s==="aurora"||s==="nord")return!0;let t=e.getAttribute("data-theme");return e.classList.contains("dark")||t==="dark"||t==="obsidian"?!0:!(e.classList.contains("light")||t==="light"||t==="crystal")}setTheme(e){this.isDark=e,this.render()}setPercent(e,i){let s=Math.max(0,Math.min(100,e)),t=Math.abs(s-this.targetPct);if(this.targetPct=s,this.animated=i,this.initialized?this.energy=Math.min(1.3,this.energy+(t>1?.55:.22)):(this.initialized=!0,this.currentPct=s,this.energy=i?.68:0),!i){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<5&&s>6&&this.spawnBubbles(5),this.render(),this.wake()}ripple(e=.65,i=5){this.animated&&(this.energy=Math.min(1.65,this.energy+e),this.clickRing=1,this.tiltVel+=(Math.random()>.5?1:-1)*e*1.65,this.currentPct>4&&this.spawnBubbles(i),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){let i=this.canvas.clientWidth||72,s=this.canvas.clientHeight||136,t=Math.max(28,i-22),n=(i-t)/2,l=s-10;for(let o=0;o<e&&!(this.bubbles.length>=18);o++)this.bubbles.push({x:n+7+Math.random()*Math.max(8,t-14),y:l-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),i=s=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(s-e)/1e3));e=s,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*5.2);let n=this.currentPct>1?.28:.14;this.energy=Math.max(n,this.energy*Math.pow(.38,t));let o=((this.targetTilt===0?Math.sin(this.phase*.24)*.045:this.targetTilt)-this.tilt)*24;this.tiltVel=(this.tiltVel+o*t)*Math.pow(.16,t),this.tilt+=this.tiltVel*t,this.phase+=t*(2.5+this.energy*3),this.clickRing>0&&(this.clickRing=Math.max(0,this.clickRing-t*1.9));let r=this.canvas.clientHeight||136,c=14,d=r-10,h=Math.max(40,d-c),u=Math.max(.03,Math.min(.95,this.currentPct/100)),g=d-h*u;this.currentPct>4&&this.bubbles.length<11&&Math.random()<t*(2.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(p=>(p.y-=(p.vy+this.energy*14)*t,p.x+=Math.sin(this.phase*1.4+p.phase)*7*t,p.y>g+3)),this.render(),this.rafId=requestAnimationFrame(i)};this.rafId=requestAnimationFrame(i)}pickPalette(e){let i=dt(e);return{top:i.light,mid:i.mid,bottom:i.deep,backWave:i.backWave,meniscus:i.rim,halo:i.glow}}traceTestTube(e,i,s,t,n){let l=t/2,o=Math.max(s+8,n-l);e.beginPath(),e.moveTo(i,s),e.lineTo(i,o),e.arc(i+l,o,l,Math.PI,0,!0),e.lineTo(i+t,s),e.closePath()}render(){let e=Math.min(2,window.devicePixelRatio||1),i=this.canvas.clientWidth||72,s=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(i*e)||this.canvas.height!==Math.round(s*e))&&(this.canvas.width=Math.round(i*e),this.canvas.height=Math.round(s*e));let t=this.ctx;t.save(),t.scale(e,e),t.clearRect(0,0,i,s);let n=Math.max(30,Math.min(i-20,48)),l=(i-n)/2,o=l+n,r=14,c=s-10,d=Math.max(40,c-r),h=i/2,u=this.pickPalette(this.currentPct),g=Math.max(.03,Math.min(.95,this.currentPct/100)),p=c-d*g,m=t.createRadialGradient(h,Math.max(p+12,c-n*.45),2,h,c-n*.3,n*.95);m.addColorStop(0,u.halo),m.addColorStop(1,"rgba(0, 0, 0, 0)"),t.save(),t.globalAlpha=this.isDark?.95:.45,t.fillStyle=m,t.fillRect(0,0,i,s),t.restore(),this.traceTestTube(t,l,r,n,c),t.save(),t.clip();let f=t.createLinearGradient(l,0,o,0);this.isDark?(f.addColorStop(0,"rgba(255, 255, 255, 0.08)"),f.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),f.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),f.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(f.addColorStop(0,"rgba(255, 255, 255, 0.92)"),f.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),f.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),f.addColorStop(1,"rgba(255, 255, 255, 0.88)")),t.fillStyle=f,t.fillRect(l-2,r-2,n+4,d+6);let v=1.5+this.energy*3.1,y=H=>(H-h)*this.tilt;t.beginPath(),t.moveTo(l-2,c+4);for(let H=l-2;H<=o+2;H+=2.5){let K=p-1.2+y(H)*-.65+Math.sin(H*.13+this.phase+1.8)*(v*.72);t.lineTo(H,K)}t.lineTo(o+2,c+4),t.closePath(),t.fillStyle=u.backWave,t.fill();let b=t.createLinearGradient(0,p-4,0,c);b.addColorStop(0,u.top),b.addColorStop(.42,u.mid),b.addColorStop(1,u.bottom);let M=[];t.beginPath(),t.moveTo(l-2,c+4);for(let H=l-2;H<=o+2;H+=2){let K=p+y(H)+Math.sin(H*.115+this.phase)*v+Math.cos(H*.21-this.phase*.72)*(v*.34);M.push({x:H,y:K}),t.lineTo(H,K)}t.lineTo(o+2,c+4),t.closePath(),t.fillStyle=b,t.fill();let k=t.createRadialGradient(h-2,c-7,1,h,c-6,n*.56);if(k.addColorStop(0,"rgba(255, 255, 255, 0.34)"),k.addColorStop(1,"rgba(255, 255, 255, 0)"),t.fillStyle=k,t.fillRect(l,c-n,n,n),M.length>2){t.beginPath(),t.moveTo(M[0].x,M[0].y+.4);for(let H=1;H<M.length;H++)t.lineTo(M[H].x,M[H].y+.4);t.strokeStyle=u.meniscus,t.lineWidth=1.65,t.stroke()}for(let H of this.bubbles)t.beginPath(),t.arc(H.x,H.y,H.r,0,Math.PI*2),t.fillStyle=`rgba(255, 255, 255, ${(H.alpha*.42).toFixed(2)})`,t.fill(),t.strokeStyle=`rgba(255, 255, 255, ${H.alpha.toFixed(2)})`,t.lineWidth=.8,t.stroke();let P=t.createLinearGradient(l+3,0,l+13,0);if(P.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),P.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),P.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=P,t.fillRect(l+3,r+4,10,d-12),t.beginPath(),t.moveTo(o-4.2,r+6),t.lineTo(o-4.2,c-n*.48),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",t.lineWidth=1.15,t.lineCap="round",t.stroke(),this.animated){let H=(Math.sin(this.phase*.42)+1)*.5*d,K=t.createLinearGradient(l,r+H-18,o,r+H+18);if(K.addColorStop(0,"rgba(255,255,255,0)"),K.addColorStop(.5,this.hovering?"rgba(255,255,255,0.24)":"rgba(255,255,255,0.11)"),K.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=K,t.fillRect(l,r+H-18,n,36),this.hovering){let J=h+this.pointerNormX*(n*.34),Q=t.createRadialGradient(J,p,1,J,p,16);Q.addColorStop(0,"rgba(255,255,255,0.52)"),Q.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=Q,t.beginPath(),t.arc(J,p,16,0,Math.PI*2),t.fill()}this.clickRing>.02&&(t.save(),t.globalAlpha=this.clickRing*.72,t.strokeStyle="#ffffff",t.lineWidth=1.4,t.beginPath(),t.ellipse(h,p+4,(1-this.clickRing)*n*.6+4,4.5,0,0,Math.PI*2),t.stroke(),t.restore())}t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",t.lineWidth=1;for(let H of[.25,.5,.75]){let K=Math.round(c-d*H)+.5,J=H===.5?9:5.5;t.beginPath(),t.moveTo(o-J-2,K),t.lineTo(o-2,K),t.stroke()}t.restore(),this.traceTestTube(t,l,r,n,c),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",t.lineWidth=1.45,t.stroke();let B=n+7,I=h-B/2;t.beginPath(),t.roundRect(I,r-4.5,B,5.5,2.8);let W=t.createLinearGradient(I,0,I+B,0);this.isDark?(W.addColorStop(0,"rgba(226, 232, 240, 0.32)"),W.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),W.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),W.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(W.addColorStop(0,"rgba(148, 163, 184, 0.38)"),W.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),W.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),W.addColorStop(1,"rgba(148, 163, 184, 0.42)")),t.fillStyle=W,t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",t.lineWidth=1,t.stroke();let ee=`${Math.round(this.currentPct)}%`;t.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let L=t.measureText(ee).width,N=Math.max(30,L+9),E=17,A=r+d*.46-E/2;t.beginPath(),t.roundRect(h-N/2,A,N,E,8.5),t.fillStyle=this.isDark?"rgba(11, 14, 22, 0.64)":"rgba(255, 255, 255, 0.82)",t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",t.lineWidth=.85,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(ee,h,A+E/2+.5),t.restore()}};var gi=[{id:"prism",label:"\u54C1\u724C\u4E09\u68F1\u955C",short:"\u68F1\u955C",desc:"\u4E0E\u63D2\u4EF6\u56FE\u6807\u4E00\u81F4\u7684\u591A\u9762\u6298\u5C04\u6676\u4F53\uFF0C\u5185\u90E8\u6DB2\u9762\u5B9E\u65F6\u547C\u5438\u5E76\u6298\u5C04\u5149\u8C31"},{id:"vial",label:"\u5149\u5B66\u8BD5\u7BA1",short:"\u8BD5\u7BA1",desc:"\u787C\u7845\u5706\u5E95\u73BB\u7483\u8BD5\u7BA1\u4E0E\u5B9E\u65F6\u6DB2\u9762\u5FAE\u6F9C"},{id:"orb",label:"\u6D41\u4F53\u6C34\u7403",short:"\u6C34\u7403",desc:"\u7403\u5F62\u73BB\u7483\u7F69\u5185\u53CC\u5C42\u6D41\u4F53\u6CE2\u4E0E\u7126\u6563\u5149\u6655"},{id:"grid",label:"\u6676\u683C\u77E9\u9635",short:"\u6676\u683C",desc:"10\xD710 \u5149\u5B66\u5FAE\u6676\u683C\u6CE2\u626B\u77E9\u9635\uFF0C\u6BCF\u683C\u4EE3\u8868 1%"},{id:"gauge",label:"\u7CBE\u5BC6\u4EEA\u8868",short:"\u4EEA\u8868",desc:"240\xB0 \u523B\u5EA6\u4EEA\u8868\u5F27\u4E0E\u8109\u51B2\u6E38\u6807\u6D41\u5149"},{id:"bars",label:"\u5149\u8C31\u9636\u68AF",short:"\u5149\u9636",desc:"12 \u8282\u540C\u8272\u7CFB\u6301\u7EED\u5145\u80FD\u9636\u68AF\u80FD\u91CF\u67F1"},{id:"rings",label:"\u540C\u5FC3\u53CC\u73AF",short:"\u53CC\u73AF",desc:"\u5916\u73AF\u4E0A\u4E0B\u6587\u5360\u6BD4\u4E0E\u626B\u63CF\u5149\u73AF + \u5185\u73AF\u7F13\u5B58\u547D\u4E2D"},{id:"hourglass",label:"\u6298\u5149\u6C99\u6F0F",short:"\u6C99\u6F0F",desc:"\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\u4E0E\u4E0B\u8154\u6301\u7EED\u4E0B\u843D\u5FAE\u5149\u6D41\u6C99"}];function Se(a,e,i){return Math.max(e,Math.min(i,a))}function Zs(a){return String(a).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Qs(a){let e=Math.abs(a);return e>=1e6?`${(e/1e6).toFixed(1)}M`:e>=1e3?`${(e/1e3).toFixed(1)}K`:`${Math.round(e)}`}function os(a){let e=a.replace("#",""),i=Number.parseInt(e,16);return[i>>16&255,i>>8&255,i&255]}function as(a,e,i){let s=Se(i,0,1),[t,n,l]=os(a),[o,r,c]=os(e),d=Math.round(t+(o-t)*s),h=Math.round(n+(r-n)*s),u=Math.round(l+(c-l)*s);return`rgb(${d}, ${h}, ${u})`}function cs(a,e){let i=Se(e,0,1);return i<=.5?as(a.deep,a.mid,i*2):as(a.mid,a.light,(i-.5)*2)}var ns=class{constructor(e,i){this.canvas=e;let s=e.getContext("2d");if(!s)throw new Error("2D canvas unavailable");this.ctx=s,this.isDark=i,e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.4;tilt=0;tiltVel=0;targetTilt=0;hovering=!1;bubbles=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onMove=e=>{if(!this.animated)return;this.hovering=!0;let i=this.canvas.getBoundingClientRect();if(i.width<=0)return;let s=((e.clientX-i.left)/i.width-.5)*2;this.targetTilt=Se(s,-1,1)*.24,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};onClick=()=>{this.animated&&(this.energy=Math.min(1.4,this.energy+.8),this.tiltVel+=(Math.random()>.5?1:-1)*1.4,this.spawnBubbles(5),this.wake())};update(e,i,s){this.isDark=i;let t=Se(e,0,100);if(this.targetPct=t,this.animated=s,this.initialized?this.energy=Math.min(1.2,this.energy+.25):(this.initialized=!0,this.currentPct=t,this.energy=s?.62:0),!s){this.currentPct=t,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<7&&t>4&&this.spawnBubbles(7),this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){for(let i=0;i<e&&!(this.bubbles.length>=18);i++)this.bubbles.push({x:38+Math.random()*52,y:102-Math.random()*16,r:1.1+Math.random()*1.9,vy:16+Math.random()*22,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.45})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),i=s=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(s-e)/1e3));e=s,this.step(t),this.render(),this.rafId=requestAnimationFrame(i)};this.rafId=requestAnimationFrame(i)}step(e){this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6.5),this.phase+=e*(2.6+this.energy*2.2),this.energy=Math.max(.32,this.energy*Math.exp(-e*1.1));let s=((this.hovering?this.targetTilt:Math.sin(this.phase*.28)*.065)-this.tilt)*24-this.tiltVel*4.8;this.tiltVel+=s*e,this.tilt+=this.tiltVel*e;let t=52,n=64,l=Se(this.currentPct/100,0,1),o=n+t-l*(t*2);for(let r=this.bubbles.length-1;r>=0;r--){let c=this.bubbles[r];c.y-=c.vy*e,c.x+=Math.sin(this.phase*1.5+c.phase)*6*e,(c.y<o+4||c.y<n-t+4)&&this.bubbles.splice(r,1)}this.currentPct>4&&this.bubbles.length<9&&Math.random()<e*3&&this.spawnBubbles(1)}render(){let s=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(128*s)||this.canvas.height!==Math.round(128*s))&&(this.canvas.width=Math.round(128*s),this.canvas.height=Math.round(128*s));let t=this.ctx;t.setTransform(s,0,0,s,0,0),t.clearRect(0,0,128,128);let n=128/2,l=128/2,o=52,r=dt(this.currentPct),c=Se(this.currentPct/100,0,1),d=.82+Math.sin(this.phase*.8)*.18,h=t.createRadialGradient(n,l+o-4,4,n,l+o-2,o*.92);h.addColorStop(0,r.glow),h.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=d,t.fillStyle=h,t.beginPath(),t.ellipse(n,l+o+1,o*.78,9,0,0,Math.PI*2),t.fill(),t.restore();let u=t.createRadialGradient(n-14,l-16,6,n,l,o);this.isDark?(u.addColorStop(0,"rgba(255,255,255,0.08)"),u.addColorStop(.7,"rgba(15,23,42,0.48)"),u.addColorStop(1,"rgba(2,6,23,0.72)")):(u.addColorStop(0,"rgba(255,255,255,0.96)"),u.addColorStop(.7,"rgba(226,232,240,0.52)"),u.addColorStop(1,"rgba(148,163,184,0.28)")),t.beginPath(),t.arc(n,l,o,0,Math.PI*2),t.fillStyle=u,t.fill(),t.save(),t.beginPath(),t.arc(n,l,o-1.5,0,Math.PI*2),t.clip();let g=l+o-2-c*(o*2-4),p=this.animated?(2.2+this.energy*2.6)*Math.sin(Math.min(1,c*2.2)*Math.PI*.5):.8,m=(y,b,M,k)=>{t.beginPath(),t.moveTo(n-o-4,l+o+6);for(let P=n-o-2;P<=n+o+2;P+=3){let B=(P-n)/o,I=B*this.tilt*16,W=Math.sin(B*3.4+this.phase+y)*p*b+Math.cos(B*5.6-this.phase*.72+y)*p*.38*b,ee=g+k+I+W;t.lineTo(P,ee)}t.lineTo(n+o+4,l+o+6),t.closePath(),t.fillStyle=M,t.fill()};if(c>.005){m(1.9,.78,r.backWave,-1.8);let y=t.createLinearGradient(n,g-4,n,l+o);y.addColorStop(0,r.light),y.addColorStop(.45,r.mid),y.addColorStop(1,r.deep),m(0,1,y,0),t.beginPath();for(let M=n-o;M<=n+o;M+=3){let k=(M-n)/o,P=k*this.tilt*16,B=Math.sin(k*3.4+this.phase)*p+Math.cos(k*5.6-this.phase*.72)*p*.38,I=g+P+B;M===n-o?t.moveTo(M,I):t.lineTo(M,I)}t.strokeStyle=r.rim,t.globalAlpha=.76,t.lineWidth=1.5,t.stroke(),t.globalAlpha=1;let b=t.createRadialGradient(n+Math.sin(this.phase*.5)*6,l+o-9,2,n,l+o-7,o*.58);b.addColorStop(0,`rgba(255,255,255,${(.32+d*.16).toFixed(2)})`),b.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=b,t.beginPath(),t.ellipse(n,l+o-9,o*.46,8,0,0,Math.PI*2),t.fill();for(let M of this.bubbles)t.beginPath(),t.arc(M.x,M.y,M.r,0,Math.PI*2),t.fillStyle=`rgba(255,255,255,${M.alpha.toFixed(2)})`,t.fill()}t.restore(),t.save(),t.beginPath(),t.arc(n,l,o-3.8,Math.PI*1.08,Math.PI*1.46),t.strokeStyle=this.isDark?"rgba(255,255,255,0.48)":"rgba(255,255,255,0.92)",t.lineWidth=3.2,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(n,l,o-4.5,Math.PI*.14,Math.PI*.38),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(255,255,255,0.52)",t.lineWidth=1.5,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(n,l,o,0,Math.PI*2),t.strokeStyle=this.isDark?"rgba(255,255,255,0.22)":"rgba(100,116,139,0.34)",t.lineWidth=1.4,t.stroke();let f=50,v=23;t.beginPath(),t.roundRect(n-f/2,l-v/2,f,v,11.5),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.74)":"rgba(255, 255, 255, 0.86)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.18)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 12.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,n,l+.5),t.restore()}},rs=class{constructor(e,i){this.canvas=e;let s=e.getContext("2d");if(!s)throw new Error("2D canvas unavailable");this.ctx=s,this.isDark=i,e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;grains=[];sparks=[];isDark;animated=!0;destroyed=!1;hovering=!1;pointerNormX=0;pulseRing=0;onEnter=()=>{this.hovering=!0,this.wake()};onMove=e=>{let i=this.canvas.getBoundingClientRect();i.width>0&&(this.pointerNormX=Se(((e.clientX-i.left)/i.width-.5)*2,-1,1)),this.hovering=!0,this.wake()};onLeave=()=>{this.hovering=!1,this.pointerNormX=0};onClick=()=>{if(this.animated){this.pulseRing=1;for(let e=0;e<8;e++)this.sparks.push({x:62+(Math.random()-.5)*8,y:66+Math.random()*14,vx:(Math.random()-.5)*62,vy:-(18+Math.random()*26),life:1,r:1+Math.random()*1.1});this.wake()}};onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};update(e,i,s){this.isDark=i;let t=Se(e,0,100);if(this.targetPct=t,this.animated=s,this.initialized||(this.initialized=!0,this.currentPct=t),!s){this.currentPct=t,this.grains=[],this.sparks=[],this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),i=s=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(s-e)/1e3));e=s,this.step(t),this.render(),this.rafId=requestAnimationFrame(i)};this.rafId=requestAnimationFrame(i)}step(e){let i=this.hovering?1.85:1;this.phase+=e*3*i,this.pulseRing>0&&(this.pulseRing=Math.max(0,this.pulseRing-e*1.8)),this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6);let s=64,t=115,n=Se(this.currentPct/100,0,1),l=t-Math.sqrt(n)*42,o=this.hovering?22:14;n<.99&&this.grains.length<o&&Math.random()<e*(20*i)&&this.grains.push({y:s,xOff:(Math.random()-.5)*2.6+this.pointerNormX*1.6,vy:(44+Math.random()*28)*i,r:.9+Math.random()*.9,alpha:.65+Math.random()*.35});for(let r=this.grains.length-1;r>=0;r--){let c=this.grains[r];c.y+=c.vy*e,c.xOff+=this.pointerNormX*8*e,c.y>=l&&(this.grains.splice(r,1),this.sparks.length<18&&this.sparks.push({x:62+c.xOff*.5+(Math.random()-.5)*4,y:l,vx:(Math.random()-.5)*(this.hovering?36:26),vy:-(10+Math.random()*16),life:1,r:.8+Math.random()*.8}))}for(let r=this.sparks.length-1;r>=0;r--){let c=this.sparks[r];c.x+=c.vx*e,c.y+=c.vy*e,c.vy+=46*e,c.life-=e*2.2,c.life<=0&&this.sparks.splice(r,1)}}render(){let s=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(124*s)||this.canvas.height!==Math.round(128*s))&&(this.canvas.width=Math.round(124*s),this.canvas.height=Math.round(128*s));let t=this.ctx;t.setTransform(s,0,0,s,0,0),t.clearRect(0,0,124,128);let n=124/2,l=13,o=64,r=115,c=34,d=3.4,h=Se(this.currentPct/100,0,1),u=1-h,g=dt(this.currentPct),p=.75+Math.sin(this.phase)*.25,m=()=>{t.beginPath(),t.moveTo(n-c,l),t.lineTo(n+c,l),t.bezierCurveTo(n+c,l+24,n+d,o-13,n+d,o),t.lineTo(n-d,o),t.bezierCurveTo(n-d,o-13,n-c,l+24,n-c,l),t.closePath()},f=()=>{t.beginPath(),t.moveTo(n-d,o),t.lineTo(n+d,o),t.bezierCurveTo(n+d,o+13,n+c,r-24,n+c,r),t.lineTo(n-c,r),t.bezierCurveTo(n-c,r-24,n-d,o+13,n-d,o),t.closePath()},v=t.createRadialGradient(n+this.pointerNormX*8,r-6,4,n,r-4,this.hovering?44:38);v.addColorStop(0,g.glow),v.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=(this.hovering?.78:.55)+p*.35,t.fillStyle=v,t.beginPath(),t.ellipse(n,r-2,this.hovering?38:34,11,0,0,Math.PI*2),t.fill(),this.pulseRing>.02&&(t.globalAlpha=this.pulseRing*.75,t.strokeStyle=g.light,t.lineWidth=1.6,t.beginPath(),t.arc(n,o,(1-this.pulseRing)*46+6,0,Math.PI*2),t.stroke()),t.restore();let y=this.isDark?"rgba(255,255,255,0.045)":"rgba(241,245,249,0.72)";if(m(),t.fillStyle=y,t.fill(),f(),t.fillStyle=y,t.fill(),u>.01){t.save(),m(),t.clip();let k=Math.pow(u,.72)*(o-l-4),P=o-k,B=t.createLinearGradient(n,P,n,o);B.addColorStop(0,this.isDark?"rgba(148,163,184,0.44)":"rgba(148,163,184,0.52)"),B.addColorStop(1,this.isDark?"rgba(100,116,139,0.22)":"rgba(100,116,139,0.26)"),t.beginPath(),t.moveTo(n-c,P),t.quadraticCurveTo(n,P+3.5+Math.sin(this.phase)*.6,n+c,P),t.lineTo(n+c,o),t.lineTo(n-c,o),t.closePath(),t.fillStyle=B,t.fill(),t.restore()}if(t.save(),f(),t.clip(),h>.01){let k=Math.sqrt(h)*(r-o-4),P=r-k,B=r-k*.56,I=t.createLinearGradient(n,P,n,r);I.addColorStop(0,g.light),I.addColorStop(.48,g.mid),I.addColorStop(1,g.deep),t.beginPath(),t.moveTo(n-c-2,r+2),t.lineTo(n-c-2,B),t.quadraticCurveTo(n,P-4,n+c+2,B),t.lineTo(n+c+2,r+2),t.closePath(),t.fillStyle=I,t.fill(),t.beginPath(),t.moveTo(n-14,B+1),t.quadraticCurveTo(n,P-2,n+14,B+1),t.strokeStyle=g.rim,t.globalAlpha=.48+p*.32,t.lineWidth=1.4,t.stroke(),t.globalAlpha=1}if(h<.99){let k=r-Math.sqrt(h)*(r-o-6);t.strokeStyle=g.light,t.globalAlpha=.36+p*.16,t.lineWidth=1.2,t.beginPath(),t.moveTo(n,o),t.lineTo(n,k),t.stroke(),t.globalAlpha=1;for(let P of this.grains)t.beginPath(),t.arc(n+P.xOff,P.y,P.r,0,Math.PI*2),t.fillStyle=g.rim,t.globalAlpha=P.alpha,t.fill();for(let P of this.sparks)t.beginPath(),t.arc(P.x,P.y,P.r,0,Math.PI*2),t.fillStyle=g.rim,t.globalAlpha=Se(P.life,0,1)*.85,t.fill();t.globalAlpha=1}t.restore();let b=this.isDark?"rgba(255,255,255,0.24)":"rgba(100,116,139,0.38)";m(),t.strokeStyle=b,t.lineWidth=1.3,t.stroke(),f(),t.stroke();let M=t.createLinearGradient(n-c-5,0,n+c+5,0);this.isDark?(M.addColorStop(0,"#475569"),M.addColorStop(.5,"#cbd5e1"),M.addColorStop(1,"#475569")):(M.addColorStop(0,"#94a3b8"),M.addColorStop(.5,"#e2e8f0"),M.addColorStop(1,"#94a3b8")),t.fillStyle=M,t.beginPath(),t.roundRect(n-c-4,l-4,(c+4)*2,4,2),t.roundRect(n-c-4,r,(c+4)*2,4,2),t.fill(),t.beginPath(),t.roundRect(n-22,o-10,44,20,10),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.86)":"rgba(255, 255, 255, 0.92)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 11px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,n,o+.5)}};function ba(a){let e=Se(a.pct,0,100),i=Math.round(e),s=dt(e),t=a.categories,n=a.maxTokens||1,l=[];if(t.length>0&&i>0)for(let c of t){let d=Math.max(1,Math.round(c.tokens/n*100));for(let h=0;h<d&&l.length<i;h++)l.push(`${c.label} \xB7 ${Qs(c.tokens)} (${c.percent}%)`)}for(;l.length<i;)l.push(`\u5DF2\u5360\u7528 ${Math.round(e)}%`);let o=a.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-grid-box" title="10\xD710 \u5149\u5B66\u6676\u683C \xB7 \u6BCF\u683C\u4EE3\u8868 1% \u4E0A\u4E0B\u6587">
      <div class="cviz-grid-10">${Array.from({length:100},(c,d)=>{let h=d<i,u=h&&d===i-1,g=Math.floor(d/10),p=d%10,m=i>1?d/(i-1):.5,f=h?cs(s,m):o,v=h?l[d]:`\u7A7A\u95F2\u683C #${d+1}`,y=((g+p)*.14).toFixed(2),b=h&&a.animated?u?`box-shadow:0 0 7px ${s.light};`:`animation-delay:${y}s;`:"";return`<span class="${h?u?"cviz-cell is-tip":a.animated?"cviz-cell is-wave":"cviz-cell":"cviz-cell"}" style="background:${f};${b}" title="${Zs(v)}"></span>`}).join("")}</div>
      <div class="cviz-mini-foot">
        <span style="color:${s.accent};font-weight:700;">${Math.round(e)}%</span>
        <span>${i}/100 \u683C</span>
      </div>
    </div>
  `}function Vt(a,e,i,s){let t=(s-90)*Math.PI/180;return{x:a+i*Math.cos(t),y:e+i*Math.sin(t)}}function mi(a,e,i,s,t){let n=Vt(a,e,i,s),l=Vt(a,e,i,t),r=t-s>180?1:0;return`M ${n.x.toFixed(2)} ${n.y.toFixed(2)} A ${i} ${i} 0 ${r} 1 ${l.x.toFixed(2)} ${l.y.toFixed(2)}`}function va(a){let e=Se(a.pct,0,100),i=dt(e),s=64,t=68,n=48,l=-120,o=240,r=l+e/100*o,c=a.isDark?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)",d=a.isDark?"rgba(255,255,255,0.22)":"rgba(15,23,42,0.22)",h=a.isDark?"#f8fafc":"#0f172a",u=a.isDark?"#989fae":"#64748b",g=Array.from({length:21},(v,y)=>{let b=l+y/20*o,M=y%5===0||y===12||y===16,k=Vt(s,t,n-(M?10.5:7.5),b),P=Vt(s,t,n-5,b),B=y===16?"#fb7185":y===12?"#fbbf24":d;return`<line x1="${k.x.toFixed(1)}" y1="${k.y.toFixed(1)}" x2="${P.x.toFixed(1)}" y2="${P.y.toFixed(1)}" stroke="${B}" stroke-width="${M?1.4:.85}" stroke-linecap="round" />`}).join(""),p=Math.max(l+2,r),m=mi(s,t,n,l,p),f=Vt(s,t,n,p);return`
    <svg class="cviz-svg" viewBox="0 0 128 124" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${i.deep}" />
          <stop offset="55%" stop-color="${i.mid}" />
          <stop offset="100%" stop-color="${i.light}" />
        </linearGradient>
      </defs>
      <path d="${mi(s,t,n,l,l+o)}" fill="none" stroke="${c}" stroke-width="8.5" stroke-linecap="round" />
      <path d="${mi(s,t,n,l+o*.6,l+o*.8)}" fill="none" stroke="rgba(245,158,11,0.22)" stroke-width="8.5" />
      <path d="${mi(s,t,n,l+o*.8,l+o)}" fill="none" stroke="rgba(244,63,94,0.26)" stroke-width="8.5" stroke-linecap="round" />
      ${g}
      ${e>.5?`<path d="${m}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="8.5" stroke-linecap="round" />`:""}
      ${e>2&&a.animated?`<path class="cviz-arc-flow" d="${m}" fill="none" stroke="${i.rim}" stroke-width="3" stroke-linecap="round" opacity="0.65" />`:""}
      ${e>.5?`${a.animated?`<circle class="cviz-knob-ping" cx="${f.x.toFixed(1)}" cy="${f.y.toFixed(1)}" r="5" fill="none" stroke="${i.light}" stroke-width="1.6" />`:""}
             <circle cx="${f.x.toFixed(1)}" cy="${f.y.toFixed(1)}" r="4.8" fill="${i.rim}" stroke="${i.mid}" stroke-width="2" />`:""}
      <text x="${s}" y="${t+2}" text-anchor="middle" fill="${h}" font-size="20" font-weight="700">${Math.round(e)}%</text>
      <text x="${s}" y="${t+18}" text-anchor="middle" fill="${i.accent}" font-size="9.5" font-weight="600">${i.statusText}</text>
      <text x="22" y="112" text-anchor="middle" fill="${u}" font-size="8.5">0</text>
      <text x="106" y="112" text-anchor="middle" fill="${u}" font-size="8.5">100</text>
    </svg>
  `}var ls=class{constructor(e,i){this.canvas=e;let s=e.getContext("2d");if(!s)throw new Error("2D canvas unavailable");this.ctx=s,this.isDark=i,this.seedBubbles(),e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.45;hoverBoost=0;targetHover=0;pointerNormX=0;pointerNormY=0;sparks=[];rings=[];bubbles=[];isDark;animated=!0;destroyed=!1;seedBubbles(){this.bubbles=Array.from({length:12},(e,i)=>({x:52+i*17%40,y:78+i*13%40,r:1+i%3*.65,vy:8+i%4*4.5,wobble:i*.9,alpha:.35+i%4*.14}))}onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onMove=e=>{if(!this.animated)return;let i=this.canvas.getBoundingClientRect();i.width<=0||i.height<=0||(this.pointerNormX=Se(((e.clientX-i.left)/i.width-.5)*2,-1,1),this.pointerNormY=Se(((e.clientY-i.top)/i.height-.5)*2,-1,1),this.targetHover=1,this.energy=Math.min(1.35,this.energy+.045),this.wake())};onLeave=()=>{this.targetHover=0,this.pointerNormX=0,this.pointerNormY=0};onClick=()=>{if(!this.animated)return;this.energy=Math.min(1.8,this.energy+1.05);let e=["#38bdf8","#a78bfa","#34d399","#fbbf24","#fb7185","#60a5fa"];for(let s=0;s<16&&this.sparks.length<36;s++){let t=Math.PI*2*s/16+(Math.random()-.5)*.25,n=30+Math.random()*54;this.sparks.push({x:72,y:66,vx:Math.cos(t)*n,vy:Math.sin(t)*n-6,color:e[s%e.length],r:1.5+Math.random()*1.7,life:1,diamond:s%2===0})}let i=dt(this.currentPct);this.rings.push({x:72,y:68,r:10,maxR:62,color:i.light,life:1},{x:72,y:68,r:6,maxR:46,color:"#a78bfa",life:.92}),this.rings.length>6&&this.rings.splice(0,this.rings.length-6),this.wake()};update(e,i,s){this.isDark=i;let t=Se(e,0,100);this.targetPct=t;let n=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??!1;if(this.animated=s&&!n,this.initialized?Math.abs(t-this.currentPct)>.5&&(this.energy=Math.min(1.35,this.energy+.32)):(this.initialized=!0,this.currentPct=t),!this.animated){this.currentPct=t,this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),i=s=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(s-e)/1e3));e=s,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*6.5),this.phase+=t*(2.1+this.energy*1.45),this.energy=Math.max(.32,this.energy*Math.exp(-t*1.15)),this.hoverBoost+=(this.targetHover-this.hoverBoost)*Math.min(1,t*8);let l=119-Se(this.currentPct/100,0,1)*98;for(let o of this.bubbles)o.y-=o.vy*(1+this.hoverBoost*.45+this.energy*.3)*t,o.wobble+=t*3.1,(o.y<l+3||o.y>119)&&(o.y=114+Math.random()*5,o.x=50+Math.random()*44);for(let o=this.sparks.length-1;o>=0;o--){let r=this.sparks[o];r.x+=r.vx*t,r.y+=r.vy*t,r.vx*=Math.exp(-t*1.4),r.vy*=Math.exp(-t*1.4),r.life-=t*1.35,r.life<=0&&this.sparks.splice(o,1)}for(let o=this.rings.length-1;o>=0;o--){let r=this.rings[o];r.r+=(r.maxR-r.r)*Math.min(1,t*5.2),r.life-=t*1.65,r.life<=0&&this.rings.splice(o,1)}this.render(),this.rafId=requestAnimationFrame(i)};this.rafId=requestAnimationFrame(i)}drawDiamondStar(e,i,s,t,n){e.beginPath();for(let l=0;l<8;l++){let o=l%2===0?t:n,r=l*Math.PI/4,c=i+Math.cos(r)*o,d=s+Math.sin(r)*o;l===0?e.moveTo(c,d):e.lineTo(c,d)}e.closePath()}render(){let s=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(144*s)||this.canvas.height!==Math.round(144*s))&&(this.canvas.width=Math.round(144*s),this.canvas.height=Math.round(144*s));let t=this.ctx;t.setTransform(s,0,0,s,0,0),t.clearRect(0,0,144,144);let n=dt(this.currentPct),l=Se(this.currentPct/100,0,1),o=this.currentPct>=80,r=this.currentPct>=60,c=Math.sin(this.phase*.65)*2.4+this.pointerNormX*5.2,d=this.pointerNormY*3.2,h=.5+.5*Math.sin(this.phase*1.15),u=72+this.pointerNormX*1.6,g=17+d*.35,p=27,m=104,f=117,v=104,y=72,b=120,M=72+this.pointerNormX*3.2,k=89+d*.5,P=()=>{t.beginPath(),t.moveTo(u,g),t.lineTo(f,v),t.lineTo(y,b),t.lineTo(p,m),t.closePath()};t.save();let B=54+h*5+this.hoverBoost*8,I=t.createRadialGradient(72,74,6,72,74,B),W=os(n.mid),ee=this.isDark?(o?.28:.2)+this.hoverBoost*.1+h*.05:(o?.2:.14)+this.hoverBoost*.08+h*.04;I.addColorStop(0,`rgba(${W[0]},${W[1]},${W[2]},${ee.toFixed(3)})`),I.addColorStop(.55,`rgba(139,92,246,${(ee*.42).toFixed(3)})`),I.addColorStop(1,"rgba(56,189,248,0)"),t.fillStyle=I,t.beginPath(),t.arc(72,74,B,0,Math.PI*2),t.fill();let L=t.createRadialGradient(72+c*.4,129,4,72+c*.4,129,42);L.addColorStop(0,`rgba(${W[0]},${W[1]},${W[2]},${this.isDark?.34:.24})`),L.addColorStop(.6,this.isDark?"rgba(15,23,42,0.32)":"rgba(15,23,42,0.10)"),L.addColorStop(1,"rgba(15,23,42,0)"),t.fillStyle=L,t.beginPath(),t.ellipse(72+c*.4,129,40,8,0,0,Math.PI*2),t.fill(),t.restore();let N=-.22+Math.sin(this.phase*.42)*.035+this.pointerNormY*.04,E=se=>{t.save(),t.translate(72,80),t.rotate(N),t.beginPath(),se?t.ellipse(0,0,58,19,0,0,Math.PI):t.ellipse(0,0,58,19,0,Math.PI,Math.PI*2),t.strokeStyle=this.isDark?`rgba(148,187,255,${se?.42:.2})`:`rgba(71,85,105,${se?.32:.16})`,t.lineWidth=se?1.55:1.15,t.setLineDash([4.5,4]),t.lineDashOffset=-this.phase*6.5,t.stroke(),t.setLineDash([]),t.beginPath(),se?t.ellipse(0,0,48,13.5,0,.1,Math.PI-.1):t.ellipse(0,0,48,13.5,0,Math.PI+.1,Math.PI*2-.1),t.strokeStyle=this.isDark?`rgba(${W[0]},${W[1]},${W[2]},${se?.3:.14})`:`rgba(${W[0]},${W[1]},${W[2]},${se?.26:.12})`,t.lineWidth=.9,t.stroke();let ue=[{ang:this.phase*.85,rx:58,ry:19,col:"#38bdf8",r:2.3},{ang:this.phase*.85+Math.PI*.72,rx:58,ry:19,col:"#a78bfa",r:2},{ang:-this.phase*.62+1.4,rx:48,ry:13.5,col:n.light,r:1.8}];for(let we of ue){let Ve=Math.sin(we.ang);if(Ve>=0!==se)continue;let ze=Math.cos(we.ang)*we.rx,qt=Ve*we.ry;for(let It=1;It<=3;It++){let Wt=we.ang-(we.rx===58?.11:-.11)*It,Ji=Math.cos(Wt)*we.rx,At=Math.sin(Wt)*we.ry;t.fillStyle=we.col,t.globalAlpha=(se?.36:.18)*(1-It*.26),t.beginPath(),t.arc(Ji,At,Math.max(.7,we.r-It*.45),0,Math.PI*2),t.fill()}t.globalAlpha=se?.95:.48,t.fillStyle=we.col,t.beginPath(),t.arc(ze,qt,we.r+this.hoverBoost*.45,0,Math.PI*2),t.fill()}t.restore()};E(!1);let A=48,H=63,K=56,J=78,Q=Se(.68+this.hoverBoost*.24+h*.08,.5,.98);t.save(),t.lineCap="round";let F=6,le=74+c*.36,he=t.createLinearGradient(F,le,A,H);he.addColorStop(0,this.isDark?"rgba(226,232,240,0.08)":"rgba(51,65,85,0.08)"),he.addColorStop(.6,this.isDark?"rgba(226,232,240,0.52)":"rgba(51,65,85,0.42)"),he.addColorStop(1,this.isDark?"rgba(255,255,255,0.92)":"rgba(15,23,42,0.72)"),t.strokeStyle=he,t.lineWidth=5.4,t.globalAlpha=.28+this.hoverBoost*.16,t.beginPath(),t.moveTo(F,le),t.lineTo(A,H),t.stroke(),t.lineWidth=2.1+this.hoverBoost*.45,t.globalAlpha=.85,t.beginPath(),t.moveTo(F,le),t.lineTo(A,H),t.stroke();let ae=this.phase*.42%1,V=F+(A-F)*ae,Me=le+(H-le)*ae;t.fillStyle=this.isDark?"#ffffff":"#0ea5e9",t.globalAlpha=Math.sin(ae*Math.PI)*.9,t.beginPath(),t.arc(V,Me,2,0,Math.PI*2),t.fill();let Ce=39-c*.55,Oe=93+c*.65,ce=t.createLinearGradient(96,65,138,66);ce.addColorStop(0,`rgba(255,255,255,${this.isDark?.2:.16})`),ce.addColorStop(.35,`rgba(56,189,248,${this.isDark?.16:.13})`),ce.addColorStop(.7,`rgba(167,139,250,${this.isDark?.11:.09})`),ce.addColorStop(1,"rgba(52,211,153,0)"),t.fillStyle=ce,t.globalAlpha=.72+this.hoverBoost*.28,t.beginPath(),t.moveTo(93,K),t.lineTo(138,Ce),t.lineTo(138,Oe),t.lineTo(100,J),t.closePath(),t.fill();let xe=[{sx:92,sy:57,ey:41-c*.62,col:"#fb7185",w:1.75},{sx:94,sy:61,ey:53-c*.3,col:"#fbbf24",w:1.9},{sx:96,sy:66,ey:66+c*.05,col:"#34d399",w:2.05},{sx:98,sy:71,ey:79+c*.35,col:"#38bdf8",w:2},{sx:100,sy:76,ey:91+c*.65,col:"#a78bfa",w:1.8}];for(let se=0;se<xe.length;se++){let ue=xe[se],we=t.createLinearGradient(ue.sx,ue.sy,138,ue.ey);we.addColorStop(0,ue.col),we.addColorStop(.75,ue.col),we.addColorStop(1,"rgba(255,255,255,0)"),t.strokeStyle=we,t.globalAlpha=Q*(.86+.14*Math.sin(this.phase*1.3+se*.9)),t.lineWidth=ue.w+this.hoverBoost*.65,t.beginPath(),t.moveTo(ue.sx,ue.sy),t.lineTo(138,ue.ey),t.stroke();let Ve=(this.phase*.34+se*.21)%1,ge=ue.sx+(136-ue.sx)*Ve,ze=ue.sy+(ue.ey-ue.sy)*Ve;t.fillStyle=ue.col,t.globalAlpha=Math.sin(Ve*Math.PI)*(.72+this.hoverBoost*.22),t.beginPath(),t.arc(ge,ze,1.35+se%2*.35,0,Math.PI*2),t.fill()}t.restore(),t.save(),P();let ve=t.createLinearGradient(p,g,f,b);this.isDark?(ve.addColorStop(0,"rgba(186, 230, 253, 0.19)"),ve.addColorStop(.45,"rgba(167, 139, 250, 0.13)"),ve.addColorStop(1,"rgba(15, 23, 42, 0.62)")):(ve.addColorStop(0,"rgba(255, 255, 255, 0.94)"),ve.addColorStop(.48,"rgba(224, 242, 254, 0.66)"),ve.addColorStop(1,"rgba(226, 232, 240, 0.78)")),t.fillStyle=ve,t.fill(),t.clip();let Be=t.createLinearGradient(A,H,100,66);Be.addColorStop(0,this.isDark?"rgba(255,255,255,0.45)":"rgba(255,255,255,0.75)"),Be.addColorStop(.55,"rgba(125,211,252,0.22)"),Be.addColorStop(1,"rgba(196,181,253,0.16)"),t.fillStyle=Be,t.beginPath(),t.moveTo(A-2,H),t.lineTo(95,K-2),t.lineTo(103,J+2),t.closePath(),t.fill();let Le=b-l*(b-21),ot=Math.sin(Math.min(1,l*2.5)*Math.PI*.5),gt=this.animated?(1.8+this.energy*2.2)*ot:.7*ot;if(l>.004){t.beginPath(),t.moveTo(22,b+8);for(let ge=22;ge<=122;ge+=4){let ze=Le-1.2+Math.sin(ge*.075+this.phase*.85+1.5)*gt*.85;t.lineTo(ge,ze)}t.lineTo(122,b+8),t.closePath(),t.fillStyle=n.light,t.globalAlpha=.42,t.fill(),t.globalAlpha=.9;let se=t.createLinearGradient(72,Le-6,72,b);se.addColorStop(0,n.light),se.addColorStop(.42,n.mid),se.addColorStop(1,n.deep),t.beginPath(),t.moveTo(22,b+8);let ue=[];for(let ge=22;ge<=122;ge+=4){let ze=Le+Math.sin(ge*.088+this.phase+this.pointerNormX*1.7)*gt+Math.cos(ge*.045-this.phase*.6)*gt*.28;t.lineTo(ge,ze),ue.push([ge,ze])}t.lineTo(122,b+8),t.closePath(),t.fillStyle=se,t.fill(),t.save(),t.globalAlpha=this.isDark?.24:.28;let we=72+Math.sin(this.phase*.9)*14,Ve=t.createLinearGradient(we-18,Le,we+18,b);if(Ve.addColorStop(0,"rgba(255,255,255,0.65)"),Ve.addColorStop(.5,"rgba(255,255,255,0.12)"),Ve.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=Ve,t.beginPath(),t.moveTo(we-10,Le),t.lineTo(we+8,Le),t.lineTo(we+22,b),t.lineTo(we-18,b),t.closePath(),t.fill(),t.restore(),ue.length>1){t.save(),t.beginPath(),t.moveTo(ue[0][0],ue[0][1]);for(let ge=1;ge<ue.length;ge++)t.lineTo(ue[ge][0],ue[ge][1]);t.strokeStyle="rgba(255,255,255,0.82)",t.lineWidth=1.45,t.stroke(),t.restore()}for(let ge of this.bubbles){if(ge.y<Le+4)continue;let ze=ge.x+Math.sin(ge.wobble)*2.2,qt=Se((ge.y-Le)/14,0,1);t.save(),t.globalAlpha=ge.alpha*qt,t.fillStyle="#ffffff",t.beginPath(),t.arc(ze,ge.y,ge.r,0,Math.PI*2),t.fill(),t.restore()}}t.globalAlpha=1;let Ye=t.createLinearGradient(p,g,M,k);Ye.addColorStop(0,"rgba(255,255,255,0.28)"),Ye.addColorStop(.5,"rgba(125,211,252,0.14)"),Ye.addColorStop(1,"rgba(56,189,248,0.04)"),t.fillStyle=Ye,t.beginPath(),t.moveTo(u,g),t.lineTo(p,m),t.lineTo(M,k),t.closePath(),t.fill();let at=t.createLinearGradient(M,g,f,v);at.addColorStop(0,"rgba(196,181,253,0.14)"),at.addColorStop(1,this.isDark?"rgba(15,23,42,0.28)":"rgba(99,102,241,0.10)"),t.fillStyle=at,t.beginPath(),t.moveTo(u,g),t.lineTo(f,v),t.lineTo(M,k),t.closePath(),t.fill();let nt=t.createLinearGradient(p,k,f,b);nt.addColorStop(0,"rgba(52,211,153,0.18)"),nt.addColorStop(.5,"rgba(255,255,255,0.12)"),nt.addColorStop(1,"rgba(56,189,248,0.16)"),t.fillStyle=nt,t.beginPath(),t.moveTo(p,m),t.lineTo(M,k),t.lineTo(f,v),t.lineTo(y,b),t.closePath(),t.fill();let rt=this.phase*.22%2.4-.6,lt=this.hoverBoost>.2?.5+this.pointerNormX*.36:rt;if(lt>-.35&&lt<1.35){let se=24+lt*96,ue=t.createLinearGradient(se-18,16,se+18,118);ue.addColorStop(0,"rgba(255,255,255,0)"),ue.addColorStop(.48,`rgba(255,255,255,${this.isDark?.22:.38})`),ue.addColorStop(.52,`rgba(255,255,255,${this.isDark?.3:.48})`),ue.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=ue,t.fillRect(20,14,108,112)}t.restore(),t.save(),(o||r)&&(P(),t.strokeStyle=o?`rgba(244,63,94,${(.32+h*.34).toFixed(3)})`:`rgba(245,158,11,${(.22+h*.22).toFixed(3)})`,t.lineWidth=o?4.4:3.2,t.lineJoin="round",t.stroke()),P();let bt=t.createLinearGradient(p,g,f,b);this.isDark?(bt.addColorStop(0,"rgba(224,242,254,0.88)"),bt.addColorStop(.5,"rgba(167,139,250,0.68)"),bt.addColorStop(1,"rgba(94,234,212,0.75)")):(bt.addColorStop(0,"rgba(30,41,59,0.58)"),bt.addColorStop(.5,"rgba(79,70,229,0.52)"),bt.addColorStop(1,"rgba(13,148,136,0.58)")),t.strokeStyle=bt,t.lineWidth=2,t.lineJoin="round",t.stroke(),t.lineCap="round",t.strokeStyle=this.isDark?"rgba(255,255,255,0.72)":"rgba(255,255,255,0.88)",t.lineWidth=1.5,t.beginPath(),t.moveTo(u,g+1.5),t.lineTo(M,k),t.stroke(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.28)":"rgba(15,23,42,0.18)",t.lineWidth=1.05,t.beginPath(),t.moveTo(p+1.5,m-.5),t.lineTo(M,k),t.lineTo(f-1.5,v-.5),t.moveTo(M,k),t.lineTo(y,b-1.5),t.stroke();let U=2.6+h*.7+this.hoverBoost*.8,j=t.createRadialGradient(A,H,.5,A,H,U*2.4);j.addColorStop(0,"#ffffff"),j.addColorStop(.5,"rgba(125,211,252,0.55)"),j.addColorStop(1,"rgba(125,211,252,0)"),t.fillStyle=j,t.beginPath(),t.arc(A,H,U*2.4,0,Math.PI*2),t.fill();let pe=6.2+h*1.4+this.hoverBoost*1.8,Ee=1.7+this.hoverBoost*.35,_e=t.createRadialGradient(u,g,.5,u,g,pe*1.4);_e.addColorStop(0,"#ffffff"),_e.addColorStop(.45,"rgba(125,211,252,0.62)"),_e.addColorStop(1,"rgba(125,211,252,0)"),t.fillStyle=_e,t.beginPath(),t.arc(u,g,pe*1.4,0,Math.PI*2),t.fill(),t.fillStyle="#ffffff",this.drawDiamondStar(t,u,g,pe,Ee),t.fill(),t.restore(),E(!0),t.save();let Xe=`${Math.round(this.currentPct)}%`;t.font='800 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';let _t=t.measureText(Xe).width,Ut=Math.max(46,_t+16),$t=23,Ct=72-Ut/2,Et=72-$t/2+6;t.fillStyle=this.isDark?"rgba(12, 16, 28, 0.84)":"rgba(255, 255, 255, 0.92)",t.shadowColor=this.isDark?"rgba(2, 6, 23, 0.55)":"rgba(15, 23, 42, 0.14)",t.shadowBlur=8,t.shadowOffsetY=2,t.beginPath(),t.roundRect(Ct,Et,Ut,$t,11.5),t.fill(),t.shadowBlur=0,t.shadowOffsetY=0,t.strokeStyle=o?"rgba(244, 63, 94, 0.65)":r?"rgba(245, 158, 11, 0.55)":this.isDark?"rgba(125, 211, 252, 0.42)":"rgba(15, 23, 42, 0.16)",t.lineWidth=1.15,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(Xe,72,Et+$t/2+.5),t.restore();for(let se of this.rings)t.save(),t.globalAlpha=Se(se.life*.72,0,1),t.strokeStyle=se.color,t.lineWidth=1.6,t.beginPath(),t.arc(se.x,se.y,se.r,0,Math.PI*2),t.stroke(),t.restore();for(let se of this.sparks)t.save(),t.globalAlpha=Se(se.life,0,1),t.fillStyle=se.color,se.diamond?(this.drawDiamondStar(t,se.x,se.y,se.r*1.9,se.r*.6),t.fill()):(t.beginPath(),t.arc(se.x,se.y,se.r,0,Math.PI*2),t.fill()),t.restore()}};function ya(a){let e=Se(a.pct,0,100),i=12,s=Math.round(e/100*i),t=dt(e),n=a.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-prism-wrap" title="12 \u8282\u540C\u8272\u7CFB\u5149\u8C31\u9636\u68AF\u6301\u7EED\u5145\u80FD\u67F1">
      <div class="cviz-prism-col">${Array.from({length:i},(o,r)=>{let c=i-1-r,d=c<s,h=d&&c===s-1,u=i>1?c/(i-1):.5,g=cs(t,u),p=(c*.13).toFixed(2),m=d?`background:linear-gradient(90deg, ${g}, ${as(g,t.rim,.25)});box-shadow:inset 0 1px 0 rgba(255,255,255,0.42)${h?`, 0 0 9px ${t.mid}`:""};${a.animated?`animation-delay:${p}s;`:""}`:`background:${n};`;return`<div class="${d?h&&a.animated?"cviz-prism-seg is-top-glow":a.animated?"cviz-prism-seg is-charge":"cviz-prism-seg":"cviz-prism-seg"}" style="${m}"></div>`}).join("")}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${t.accent};">${Math.round(e)}%</span>
        <span>0%</span>
      </div>
    </div>
  `}function xa(a){let e=Se(a.pct,0,100),i=Se(a.cacheHitRate,0,100),s=dt(e),t=64,n=64,l=49,o=35,r=2*Math.PI*l,c=2*Math.PI*o,d=a.isDark?"rgba(255,255,255,0.09)":"rgba(15,23,42,0.08)",h=a.isDark?"#f8fafc":"#0f172a",u=a.isDark?"#989fae":"#64748b",g="",p=a.categories;if(p.length>0&&a.maxTokens>0){let y=0,b=p.filter(M=>M.tokens>0);g=b.map((M,k)=>{let P=Se(M.tokens/a.maxTokens,0,1-y);if(P<=.003)return"";let B=Math.max(2,P*r-(b.length>1?1.8:0)),I=-y*r;y+=P;let W=b.length>1?k/(b.length-1):.5,ee=cs(s,.15+W*.75);return`<circle cx="${t}" cy="${n}" r="${l}" fill="none" stroke="${ee}" stroke-width="8.5" stroke-dasharray="${B.toFixed(2)} ${(r-B).toFixed(2)}" stroke-dashoffset="${I.toFixed(2)}" transform="rotate(-90 ${t} ${n})"><title>${Zs(M.label)}: ${Qs(M.tokens)} (${M.percent}%)</title></circle>`}).join("")}else if(e>0){let y=e/100*r;g=`<circle cx="${t}" cy="${n}" r="${l}" fill="none" stroke="${s.mid}" stroke-width="8.5" stroke-linecap="round" stroke-dasharray="${y.toFixed(2)} ${(r-y).toFixed(2)}" transform="rotate(-90 ${t} ${n})" />`}let m=i/100*c,f=e/100*360,v=Vt(t,n,l,f);return`
    <svg class="cviz-svg" viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="${t}" cy="${n}" r="${l}" fill="none" stroke="${d}" stroke-width="8.5" />
      ${g}
      ${a.animated?`<g class="cviz-orbit-spin" style="transform-origin:${t}px ${n}px;">
               <circle cx="${t}" cy="${n}" r="${l}" fill="none" stroke="${s.rim}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="22 ${(r-22).toFixed(1)}" opacity="0.62" />
             </g>`:""}
      ${e>1&&a.animated?`<circle class="cviz-knob-ping" cx="${v.x.toFixed(1)}" cy="${v.y.toFixed(1)}" r="4.5" fill="none" stroke="${s.light}" stroke-width="1.4" />`:""}
      <circle cx="${t}" cy="${n}" r="${o}" fill="none" stroke="${d}" stroke-width="5.5" />
      ${i>0?`<circle class="${a.animated?"cviz-ring-breathe":""}" cx="${t}" cy="${n}" r="${o}" fill="none" stroke="${s.light}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${m.toFixed(2)} ${(c-m).toFixed(2)}" transform="rotate(-90 ${t} ${n})" opacity="0.72" />`:""}
      <text x="${t}" y="${n-1}" text-anchor="middle" fill="${h}" font-size="17" font-weight="700">${Math.round(e)}%</text>
      <text x="${t}" y="${n+14}" text-anchor="middle" fill="${s.accent}" font-size="9" font-weight="600">\u7F13\u5B58 ${Math.round(i)}%</text>
      <text x="${t}" y="${n+25}" text-anchor="middle" fill="${u}" font-size="8">\u5916\u5360 / \u5185\u7F13</text>
    </svg>
  `}var fi=class{constructor(e,i="prism"){this.container=e;this.style=i}style;brandPrism=null;vial=null;orb=null;hourglass=null;lastData=null;getStyle(){return this.style}setStyle(e,i){e!==this.style&&(this.teardownActive(),this.style=e);let s=i??this.lastData;s&&this.update(s)}update(e){if(this.lastData=e,this.style==="prism"){if(!this.brandPrism){this.container.innerHTML='<canvas class="cviz-prism-canvas" title="\u79FB\u52A8\u9F20\u6807\u504F\u6298\u68F1\u955C\u5149\u8C31\uFF0C\u70B9\u51FB\u8FF8\u53D1\u6298\u5C04\u661F\u5C18"></canvas>';let i=this.container.querySelector("canvas");i&&(this.brandPrism=new ls(i,e.isDark))}this.brandPrism?.update(e.pct,e.isDark,e.animated);return}if(this.style==="vial"){if(this.vial)this.vial.setTheme(e.isDark);else{this.container.innerHTML='<canvas class="cviz-vial-canvas" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>';let i=this.container.querySelector("canvas");i&&(this.vial=new ui(i,{isDark:e.isDark}))}this.vial?.setPercent(e.pct,e.animated);return}if(this.style==="orb"){if(!this.orb){this.container.innerHTML='<canvas class="cviz-orb-canvas" title="\u79FB\u52A8\u9F20\u6807\u6643\u52A8\u6C34\u6676\u7403\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6D41\u4F53\u6CE2"></canvas>';let i=this.container.querySelector("canvas");i&&(this.orb=new ns(i,e.isDark))}this.orb?.update(e.pct,e.isDark,e.animated);return}if(this.style==="hourglass"){if(!this.hourglass){this.container.innerHTML='<canvas class="cviz-hg-canvas" style="cursor:pointer;" title="\u79FB\u52A8\u9F20\u6807\u52A0\u901F\u5E76\u504F\u6298\u6D41\u6C99\uFF0C\u70B9\u51FB\u6FC0\u53D1\u6D41\u6C99\u661F\u7206"></canvas>';let i=this.container.querySelector("canvas");i&&(this.hourglass=new rs(i,e.isDark))}this.hourglass?.update(e.pct,e.isDark,e.animated);return}this.teardownActive(),this.style==="grid"?this.container.innerHTML=ba(e):this.style==="gauge"?this.container.innerHTML=va(e):this.style==="bars"?this.container.innerHTML=ya(e):this.style==="rings"&&(this.container.innerHTML=xa(e))}destroy(){this.teardownActive(),this.container.innerHTML=""}teardownActive(){this.brandPrism&&(this.brandPrism.destroy(),this.brandPrism=null),this.vial&&(this.vial.destroy(),this.vial=null),this.orb&&(this.orb.destroy(),this.orb=null),this.hourglass&&(this.hourglass.destroy(),this.hourglass=null)}};function eo(a){let e=a?"#989fae":"#64748b",i=a?"rgba(255,255,255,0.08)":"rgba(148,163,184,0.22)";return`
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
      background: ${a?"rgba(0,0,0,0.26)":"rgba(241,245,249,0.9)"};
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
      background: ${a?"rgba(0,0,0,0.28)":"rgba(241,245,249,0.92)"};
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
  `}var Ze=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],bi=[{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Gemini 4 Neon",familyKey:"neon",matchRegex:/gemini.*neon|\bneon\b/i,excludeRegex:/orchestrator/i},{symbol:"C",tone:"violet",color:"#8b5cf6",accent:"#c4b5fd",displayName:"Gemini 4 Carbon",familyKey:"carbon",matchRegex:/gemini.*carbon|\bcarbon\b/i,excludeRegex:/orchestrator/i},{symbol:"Ar",tone:"mint",color:"#14b8a6",accent:"#5eead4",displayName:"Gemini 4 Argon",familyKey:"argon",matchRegex:/gemini.*argon|\bargon\b/i,excludeRegex:/orchestrator/i},{symbol:"H",tone:"sky",color:"#38bdf8",accent:"#7dd3fc",displayName:"Gemini 4 Hydrogen",familyKey:"hydrogen",matchRegex:/gemini.*hydrogen|\bhydrogen\b|flash[-_\s]?lite/i,excludeRegex:/orchestrator/i},{symbol:"F",tone:"sky",color:"#06b6d4",accent:"#67e8f9",displayName:"Gemini 3.8 Flash",familyKey:"flash",matchRegex:/\bflash\b/i,excludeRegex:/lite/i},{symbol:"O",tone:"amber",color:"#f59e0b",accent:"#fde68a",displayName:"Orchestrator \u7F16\u6392\u5668",familyKey:"orchestrator",matchRegex:/orchestrator/i},{symbol:"Kr",tone:"violet",color:"#a855f7",accent:"#d8b4fe",displayName:"Claude Opus",familyKey:"opus",matchRegex:/claude.*opus|\bopus\b/i},{symbol:"Si",tone:"mint",color:"#10b981",accent:"#6ee7b7",displayName:"Claude Sonnet",familyKey:"sonnet",matchRegex:/claude.*sonnet|\bsonnet\b/i},{symbol:"Xe",tone:"amber",color:"#eab308",accent:"#fef08a",displayName:"GPT-OSS / \u7B2C\u4E09\u65B9",familyKey:"gpt",matchRegex:/gpt|o3|o4|oss/i}],Ht={He:{heat:"low",label:"\u6781\u901F\u51B7\u5374 \xB7 \u5207\u81F3 Low"},N:{heat:"low",label:"\u8F7B\u76C8\u60F0\u5316 \xB7 \u5207\u81F3 Low"},B:{heat:"medium",label:"\u7A33\u6001\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Mg:{heat:"medium",label:"\u5E73\u8861\u50AC\u5316 \xB7 \u5207\u81F3 Medium"},Al:{heat:"medium",label:"\u65E5\u5E38\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Ti:{heat:"high",label:"\u9AD8\u5F3A\u589E\u538B \xB7 \u5207\u81F3 High"},Fe:{heat:"high",label:"\u6DF1\u5EA6\u50AC\u5316 \xB7 \u5207\u81F3 High"},Co:{heat:"high",label:"\u84DD\u7130\u63A8\u7406 \xB7 \u5207\u81F3 High"},Au:{heat:"high",label:"\u9AD8\u9636\u7194\u70BC \xB7 \u5207\u81F3 High"},Pt:{heat:"xhigh",label:"\u8D85\u9891\u50AC\u5316 \xB7 \u5207\u81F3 Extra High"},W:{heat:"xhigh",label:"\u6781\u6E29\u805A\u7126 \xB7 \u5207\u81F3 Extra High"},Ir:{heat:"xhigh",label:"\u6781\u9650\u63A8\u5BFC \xB7 \u5207\u81F3 Extra High"}},vi=["Ge","Cu","Zn","Ag","Sn","Ga","Zr","Nb"],ds=new Set(bi.map(a=>a.symbol)),hs=new Map(bi.map(a=>[a.symbol,a])),ps=new Set(["Li","Na","K","Rb","Cs","Fr"]),us=new Set(["F","Cl","Br","I","At","Ts"]),wa=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),to=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),io=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),Ma=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function ka(a){return to.has(a)?"radioactive":ds.has(a)?"core":ps.has(a)?"alkali":us.has(a)?"halogen":wa.has(a)?"noble":io.has(a)?"metal":"other"}var Jt=Ma.map(([a,e,i,s,t,n,l,o,r])=>({z:a,symbol:e,zhName:i,enName:s,mass:t,row:n,col:l,family:ka(e),familyLabel:o,intro:r,radioactive:to.has(e),heavy:io.has(e)}));var je=["low","medium","high","xhigh"],ms=6,Sa=[{left:"6%",top:"32%",size:1.5,delay:"-0.2s",dur:"2.4s",dx:12,dy:-1.4},{left:"12%",top:"66%",size:2.2,delay:"-1.1s",dur:"2.9s",dx:15,dy:1.4,bright:!0},{left:"18%",top:"42%",size:1.3,delay:"-0.6s",dur:"2.1s",dx:11,dy:-1.1},{left:"24%",top:"60%",size:1.8,delay:"-1.6s",dur:"2.6s",dx:16,dy:1.3},{left:"30%",top:"34%",size:2.3,delay:"-0.4s",dur:"3.1s",dx:14,dy:-1.5,bright:!0},{left:"37%",top:"66%",size:1.5,delay:"-1.3s",dur:"2.2s",dx:13,dy:1.2},{left:"43%",top:"46%",size:1.9,delay:"-0.9s",dur:"2.7s",dx:15,dy:-1.3},{left:"49%",top:"56%",size:1.5,delay:"-1.8s",dur:"2.3s",dx:16,dy:1.4},{left:"56%",top:"36%",size:2.3,delay:"-0.5s",dur:"3.0s",dx:15,dy:-1.4,bright:!0},{left:"62%",top:"64%",size:1.6,delay:"-1.4s",dur:"2.5s",dx:13,dy:1.2},{left:"68%",top:"42%",size:2,delay:"-0.3s",dur:"2.8s",dx:14,dy:-1.3},{left:"74%",top:"58%",size:1.4,delay:"-1.2s",dur:"2.2s",dx:12,dy:1.1},{left:"80%",top:"38%",size:2.4,delay:"-0.8s",dur:"3.1s",dx:13,dy:-1.4,bright:!0},{left:"86%",top:"62%",size:1.6,delay:"-1.5s",dur:"2.5s",dx:11,dy:1.2},{left:"91%",top:"46%",size:1.5,delay:"-0.7s",dur:"2.3s",dx:10,dy:-1},{left:"95%",top:"54%",size:2,delay:"-1.9s",dur:"2.7s",dx:9,dy:1,bright:!0}],so={low:{title:"Low",short:"Low",badge:"\u6781\u901F\u4F4E\u5EF6\u8FDF"},medium:{title:"Medium",short:"Med",badge:"\u5747\u8861\u65E5\u5E38"},high:{title:"High",short:"High",badge:"\u6DF1\u5EA6\u63A8\u7406"},xhigh:{title:"Extra High",short:"XHigh",badge:"\u6781\u9650\u661F\u4E91"}},bs="M14 0C14 7.732 20.268 14 28 14C20.268 14 14 20.268 14 28C14 20.268 7.732 14 0 14C7.732 14 14 7.732 14 0Z",Ta="M14 5.8C14 10.33 17.67 14 22.2 14C17.67 14 14 17.67 14 22.2C14 17.67 10.33 14 5.8 14C10.33 14 14 10.33 14 5.8Z";function yt(a="mlab-gemini-star",e){return[`<svg class="${a}" viewBox="0 0 28 28" aria-hidden="true" focusable="false">`,`<path d="${bs}" fill="#5B21B6"/>`,'<path d="M14 0C14 7.732 7.732 14 0 14L14 14Z" fill="#DDD6FE"/>','<path d="M14 0C14 7.732 20.268 14 28 14L14 14Z" fill="#A855F7"/>','<path d="M0 14C7.732 14 14 20.268 14 28L14 14Z" fill="#9333EA"/>','<path d="M28 14C20.268 14 14 20.268 14 28L14 14Z" fill="#581C87"/>','<path d="M14 0L16.8 11.2L14 14L11.2 11.2Z" fill="#F3E8FF" fill-opacity="0.72"/>','<path d="M0 14L11.2 11.2L14 14L11.2 16.8Z" fill="#C4B5FD" fill-opacity="0.62"/>','<path d="M28 14L16.8 11.2L14 14L16.8 16.8Z" fill="#7E22CE" fill-opacity="0.72"/>','<path d="M14 28L16.8 16.8L14 14L11.2 16.8Z" fill="#4C1D95" fill-opacity="0.78"/>',`<path d="${Ta}" fill="#FAF5FF" fill-opacity="0.66"/>`,'<path d="M14 1.6L14.65 13.35L26.4 14L14.65 14.65L14 26.4L13.35 14.65L1.6 14L13.35 13.35Z" fill="#FFFFFF" fill-opacity="0.58"/>',`<path d="${bs}" fill="none" stroke="#EDE9FE" stroke-opacity="0.52" stroke-width="0.55"/>`,"</svg>"].join("")}function Zt(a="gfly-depth-svg",e="#6D28D9"){return[`<svg class="${a}" viewBox="0 0 28 28" aria-hidden="true" focusable="false">`,`<path d="${bs}" fill="${e}" stroke="#C4B5FD" stroke-opacity="0.42" stroke-width="0.9"/>`,"</svg>"].join("")}function fs(a){return/\bxhigh\b|extra\s*high|\bmax\b/i.test(a)?"xhigh":/(?<!extra\s)\bhigh\b/i.test(a)?"high":/\bmedium\b|\bmed\b/i.test(a)?"medium":/\blow\b|minimal/i.test(a)?"low":null}function gs(a){return a.replace(/\((?:extra\s*high|xhigh|high|medium|med|low|minimal|max)\)/gi,"").replace(/\b(?:extra\s*high|xhigh|high|medium|low)\b/gi,"").replace(/\s+/g," ").trim()}function it(a){return String(a).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}var yi=class{constructor(e,i){this.callbacks=i;this.actionLabel=i?.actionLabel||"\u5207\u6362";let s=i?.modeHint||"\u70B9\u53D1\u5149\u683C\u9009\u6A21\u578B \xB7 \u53CC\u51FB\u79D2\u5207 \xB7 \u6295\u91D1\u5C5E/\u70B9\u6863\u5207\u601D\u8003";e.innerHTML=`
      <div class="mlab-panel" data-heat="medium" data-stability="calm">
        <div class="mlab-top-progress" aria-hidden="true">
          <div class="mlab-top-progress-fill"></div>
        </div>
        <div class="mlab-top-bar">
          <div class="mlab-top-left">
            <span class="mlab-sparkle" aria-hidden="true">
              ${yt("mlab-gemini-star")}
              <span class="mlab-star-glint" aria-hidden="true"></span>
              <span class="mlab-star-landing-ring" aria-hidden="true"></span>
            </span>
            <span class="mlab-cur-pill" title="\u5F53\u524D\u751F\u6548\u6A21\u578B">
              <span class="mlab-cur-sym">Ne</span>
              <span class="mlab-cur-name">Model Lab</span>
            </span>
            <span class="mlab-stability-pill is-calm">\u7A33\u5B9A</span>
          </div>
          <div class="mlab-top-right">
            <span class="mlab-top-tip">${it(s)}</span>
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
                        ${Sa.map(n=>`<span class="mlab-codex-star${n.bright?" is-bright":""}" style="left:${n.left};top:${n.top};width:${n.size}px;height:${n.size}px;--sd:${n.delay};--st:${n.dur};--sx:${n.dx}px;--sy:${n.dy}px;"></span>`).join("")}
                      </div>
                    </div>
                    <div class="mlab-codex-dots">
                      ${Ze.map((n,l)=>`<span class="mlab-codex-dot${l<=1?" is-passed":""}${n.id==="medium"?" is-active":""}" data-heat="${n.id}" style="--stop-ratio:${(l/(Ze.length-1)).toFixed(4)};"></span>`).join("")}
                    </div>
                    <div class="mlab-codex-thumb">
                      <span class="mlab-codex-thumb-ring"></span>
                    </div>
                  </div>
                  <input
                    type="range"
                    class="mlab-effort-range"
                    min="0"
                    max="${Ze.length-1}"
                    step="1"
                    value="1"
                    aria-label="\u601D\u8003\u7B49\u7EA7"
                    aria-valuetext="Medium\uFF1A\u5747\u8861\u65E5\u5E38\u601D\u8003"
                  />
                </div>
                <button type="button" class="mlab-effort-name" title="\u70B9\u51FB\u5FAA\u73AF\u5207\u6362\u601D\u8003\u7B49\u7EA7">Med</button>
              </div>
              <div class="mlab-action-col">
                <button type="button" class="mlab-brew-btn" data-heat="medium">${it(this.actionLabel)}</button>
              </div>
            </div>
          </div>
        </div>

        <div class="mlab-birth-toast" hidden></div>
      </div>
    `,this.panelEl=e.querySelector(".mlab-panel"),this.topProgressEl=e.querySelector(".mlab-top-progress"),this.topProgressFillEl=e.querySelector(".mlab-top-progress-fill"),this.activeSymEl=e.querySelector(".mlab-cur-sym"),this.activeNameEl=e.querySelector(".mlab-cur-name"),this.stabilityPillEl=e.querySelector(".mlab-stability-pill"),this.recessTitleEl=e.querySelector(".mlab-recess-brand"),this.recessSubEl=e.querySelector(".mlab-recess-sub"),this.bioCardEl=e.querySelector(".mlab-bio-card"),this.switchHudEl=e.querySelector(".mlab-switch-hud"),this.slotsEl=e.querySelector(".mlab-slots-row"),this.targetPreviewEl=e.querySelector(".mlab-target-preview"),this.effortDeckEl=e.querySelector(".mlab-effort-deck"),this.effortSliderEl=e.querySelector(".mlab-codex-slider"),this.effortRangeEl=e.querySelector(".mlab-effort-range"),this.effortNameBtnEl=e.querySelector(".mlab-effort-name"),this.brewBtnEl=e.querySelector(".mlab-brew-btn"),this.toastEl=e.querySelector(".mlab-birth-toast"),this.flaskSlotEl=e.querySelector(".mlab-flask-slot");let t=e.querySelector(".mlab-flask-mount");this.flask=new pi(t,"mlab"),this.panelEl.querySelector(".mlab-close-btn")?.addEventListener("click",()=>{this.callbacks?.onClose?.()}),this.buildGrid(),this.rebuildBindings(),this.renderSlots(),this.bindControls(),this.applyHeatUi(this.heat,!1)}quotaModels=[];hostChoices=[];currentSelectedLabel="";bindingBySymbol=new Map;slots=[];heat="medium";brewing=!1;activeBadgeSymbol="Ne";activeModelTitle="Gemini 4 Neon";flask=null;vialAnimated=!0;autoCloseTimer=null;switchRaf=null;switchGuardTimer=null;overloadTimer=null;overloadSplashTimer=null;pendingCommitOutcome=null;cellByCoord=new Map;cellBySymbol=new Map;panelEl;topProgressEl;topProgressFillEl;activeSymEl;activeNameEl;stabilityPillEl;recessTitleEl;recessSubEl;bioCardEl;switchHudEl;slotsEl;targetPreviewEl;effortDeckEl;effortSliderEl;effortRangeEl;effortNameBtnEl;brewBtnEl;toastEl;flaskSlotEl;actionLabel;setAnimated(e){this.vialAnimated=e,this.flask?.setAnimated(e),this.syncEffortFxState()}setModels(e){this.quotaModels=e,this.rebuildBindings(),this.refreshPreviewAndHeatSupport()}setActiveModelPreview(e,i,s){e&&(this.currentSelectedLabel=e,this.activeModelTitle=e),i&&(this.activeBadgeSymbol=i),(s==="low"||s==="medium"||s==="high"||s==="xhigh")&&this.applyHeatUi(s,!1),this.updateActivePill()}setHostModelChoices(e,i){if(this.hostChoices=e.filter(s=>!!s.label),i){this.currentSelectedLabel=i;let s=fs(i);s&&this.applyHeatUi(s,!1)}this.rebuildBindings(),this.syncActiveBadgeFromCurrent(),this.refreshPreviewAndHeatSupport()}destroy(){if(this.pendingCommitOutcome){let e=this.pendingCommitOutcome;this.pendingCommitOutcome=null,this.callbacks?.onModelPicked?.(e.name,e.appliedHeat,e.symbol,e.modelId)}this.stopSwitchAnim(),this.cancelAutoClose(),this.flask?.destroy();for(let e of document.querySelectorAll(".mlab-fly-drop, .mlab-boom-canvas"))e.remove()}stopSwitchAnim(){this.switchRaf!==null&&(cancelAnimationFrame(this.switchRaf),this.switchRaf=null),this.switchGuardTimer!==null&&(window.clearTimeout(this.switchGuardTimer),this.switchGuardTimer=null),this.overloadTimer!==null&&(window.clearTimeout(this.overloadTimer),this.overloadTimer=null),this.overloadSplashTimer!==null&&(window.clearTimeout(this.overloadSplashTimer),this.overloadSplashTimer=null),this.panelEl.classList.remove("is-overload-shake","is-detonating"),this.flaskSlotEl.classList.remove("is-detonating")}cancelAutoClose(){this.autoCloseTimer!==null&&(window.clearTimeout(this.autoCloseTimer),this.autoCloseTimer=null),this.panelEl.classList.remove("is-closing","is-switch-done"),!this.brewing&&!this.switchHudEl.hidden&&(this.switchHudEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.topProgressEl.classList.remove("is-active","is-done"),this.topProgressFillEl.style.width="0%",this.refreshPreviewAndHeatSupport())}lookupQuotaPct(e,i){let s=e.toLowerCase(),t=(i||"").toLowerCase(),n=this.quotaModels.find(l=>{let o=l.label.toLowerCase(),r=l.modelId.toLowerCase();return o===s||t&&r===t||o.includes(gs(s))});return n?n.remainingPercent:null}rebuildBindings(){this.bindingBySymbol.clear();let e=this.hostChoices.length>0?this.hostChoices.map(t=>({...t,remainingPercent:t.remainingPercent??this.lookupQuotaPct(t.label,t.modelId)})):this.quotaModels.map(t=>({label:t.label,modelId:t.modelId,tagTitle:t.tagTitle,remainingPercent:t.remainingPercent})),i=new Set;for(let t of bi){let n=e.filter(r=>{if(i.has(r))return!1;let c=`${r.label} ${r.modelId||""}`;return!(!t.matchRegex.test(c)||t.excludeRegex&&t.excludeRegex.test(c))});if(n.length===0)continue;for(let r of n)i.add(r);let l=n.map(r=>({choice:r,heat:fs(r.label),subVariant:t.symbol==="O"?r.label.match(/\(([^)]+)\)/)?.[1]?.toLowerCase():void 0})),o=Array.from(new Set(l.map(r=>r.heat).filter(r=>r!==null))).sort((r,c)=>je.indexOf(r)-je.indexOf(c));this.bindingBySymbol.set(t.symbol,{symbol:t.symbol,familyLabel:gs(n[0].label)||t.displayName,tone:t.tone,color:t.color,accent:t.accent,variants:l,supportedHeats:o})}let s=e.filter(t=>!i.has(t));if(s.length>0){let t=new Map;for(let l of s){let o=gs(l.label)||l.label,r=t.get(o)||[];r.push(l),t.set(o,r)}let n=0;for(let[l,o]of t.entries()){for(;n<vi.length&&this.bindingBySymbol.has(vi[n]);)n++;let r=vi[n++];if(!r)break;let c=o.map(h=>({choice:h,heat:fs(h.label)})),d=Array.from(new Set(c.map(h=>h.heat).filter(h=>h!==null))).sort((h,u)=>je.indexOf(h)-je.indexOf(u));this.bindingBySymbol.set(r,{symbol:r,familyLabel:l,tone:"sky",color:"#38bdf8",accent:"#7dd3fc",variants:c,supportedHeats:d})}}this.refreshElementBadges()}syncActiveBadgeFromCurrent(){if(!this.currentSelectedLabel)return;let e=this.currentSelectedLabel.toLowerCase();for(let[i,s]of this.bindingBySymbol.entries()){let t=s.variants.find(n=>n.choice.label.toLowerCase()===e);if(t){this.activeBadgeSymbol=i,this.activeModelTitle=t.choice.label,this.updateActivePill();return}}this.activeModelTitle=this.currentSelectedLabel,this.updateActivePill()}evaluateStability(){let e=this.slots.length;if(e===0)return{unstable:!1,level:"calm",reason:"\u5C31\u7EEA"};let i=this.slots.filter(o=>o.radioactive).length,s=this.slots.filter(o=>!this.bindingBySymbol.has(o.symbol)&&!ds.has(o.symbol)&&!Ht[o.symbol]).length,t=this.slots.some(o=>ps.has(o.symbol)),n=this.slots.some(o=>us.has(o.symbol)&&!this.bindingBySymbol.has(o.symbol)),l=this.heat==="high"||this.heat==="xhigh";return i>=2||i>=1&&l&&e>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:t&&(n||this.slots.some(o=>o.symbol==="Cl"||o.symbol==="Br"))?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u5364\u7D20\u5267\u70C8\u653E\u70ED"}:s>=3||e>=4&&s>=2?{unstable:!0,level:"critical",reason:"\u672A\u77E5\u6742\u8D28\u6676\u683C\u574D\u584C"}:s>=2||i===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let e=this.evaluateStability();return this.panelEl.dataset.stability=e.level,this.brewBtnEl.classList.toggle("is-danger",e.unstable),this.brewing||(this.brewBtnEl.textContent=e.unstable?"\u5F15\u7206 \u26A1":this.actionLabel),this.stabilityPillEl.className=`mlab-stability-pill is-${e.level}`,this.stabilityPillEl.textContent=e.level==="critical"?`\u26A0 ${e.reason}`:e.reason,e}buildGrid(){let e=this.panelEl.querySelector(".mlab-main-grid"),i=this.panelEl.querySelector(".mlab-f-grid");for(let s of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let t=document.createElement("div");t.className="mlab-range-marker",t.style.gridRow=String(s.row),t.style.gridColumn=String(s.col),t.textContent=s.text,e.appendChild(t)}for(let s of Jt){let t=document.createElement("button");t.type="button",t.className="mlab-cell",t.dataset.symbol=s.symbol,t.textContent=s.symbol,s.radioactive&&t.classList.add("is-radioactive"),Ht[s.symbol]&&t.classList.add("is-catalyst"),s.row<=7?(t.style.gridRow=String(s.row),t.style.gridColumn=String(s.col),e.appendChild(t)):(t.style.gridRow=String(s.row-7),t.style.gridColumn=String(s.col),i.appendChild(t)),this.cellByCoord.set(`${s.row}:${s.col}`,t),this.cellBySymbol.set(s.symbol,t),t.addEventListener("mouseenter",()=>this.onHoverElement(s)),t.addEventListener("focus",()=>this.onHoverElement(s)),t.addEventListener("click",()=>this.onPickElement(s,t)),t.addEventListener("dblclick",n=>{n.preventDefault(),!(this.brewing||!this.bindingBySymbol.has(s.symbol))&&(this.slots=[s],this.renderSlots(),this.syncFlaskFromSlots(!0),this.refreshPreviewAndHeatSupport(),this.runBrew(!0))})}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.brewing||!this.switchHudEl.hidden||(this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.refreshRecessDefault())})}refreshRecessDefault(){let e=this.evaluateStability();if(e.level==="critical"){this.recessTitleEl.textContent="\u26A1 \u914D\u65B9\u5931\u7A33\u9884\u8B66",this.recessSubEl.textContent=`${e.reason} \xB7 \u70B9\u51FB\u300C\u5F15\u7206 \u26A1\u300D\u89E6\u53D1\u8FC7\u8F7D\u91CD\u7F6E`;return}let i=this.bindingBySymbol.size;this.recessTitleEl.textContent="Model Lab",this.recessSubEl.textContent=i>0?`\u5DF2\u7ED1\u5B9A ${i} \u7EC4\u771F\u5B9E\u6A21\u578B\uFF08\u5171 ${this.hostChoices.length||this.quotaModels.length} \u6863\uFF09\xB7 \u6ED1\u8FC7\u67E5\u770B\u5143\u7D20\u4E0E\u5BF9\u5E94\u6A21\u578B`:"\u9AD8\u4EAE\u5143\u7D20\u9009\u6A21\u578B \xB7 \u50AC\u5316\u5242\u6216\u4E0B\u65B9\u6863\u4F4D\u5207\u601D\u8003\u7B49\u7EA7"}refreshElementBadges(){for(let[e,i]of this.cellBySymbol.entries()){i.classList.remove("is-featured","tone-mint","tone-violet","tone-coral","tone-amber","tone-sky");let s=this.bindingBySymbol.get(e),t=hs.get(e),n=Ht[e],l=Jt.find(o=>o.symbol===e);if(i.removeAttribute("title"),s){i.classList.add("is-featured",`tone-${s.tone}`);let o=s.supportedHeats.length>0?s.supportedHeats.map(r=>r.toUpperCase()).join("/"):"\u9ED8\u8BA4";i.setAttribute("aria-label",`${l?.zhName||e} (${e}) \u2192 ${s.familyLabel} [${o}]\uFF08\u53CC\u51FB\u79D2\u5207\uFF09`)}else t&&this.hostChoices.length===0&&this.quotaModels.length===0?(i.classList.add("is-featured",`tone-${t.tone}`),i.setAttribute("aria-label",`${l?.zhName||e} (${e}) \u2192 ${t.displayName}`)):n&&l?i.setAttribute("aria-label",`${l.zhName} (${e}) \xB7 \u601D\u8003\u50AC\u5316\u5242\uFF1A${n.label}`):l&&i.setAttribute("aria-label",`#${l.z} ${l.zhName} (${l.enName})`)}this.refreshRecessDefault()}onHoverElement(e){if(this.brewing||!this.switchHudEl.hidden)return;let i=this.bindingBySymbol.get(e.symbol),s=Ht[e.symbol],t=e.radioactive?"tone-radio":i?`tone-${i.tone}`:s?"tone-amber":"tone-neutral",n="";if(i){let l=i.supportedHeats.length>0?i.supportedHeats.map(c=>Ze.find(d=>d.id===c)?.shortLabel||c).join("/"):"\u6807\u51C6",o=i.variants[0]?.choice.remainingPercent,r=o!=null?` \xB7 ${o}%`:"";n=`<div class="mlab-bio-quota">\u2726 <strong>${it(i.familyLabel)}</strong> \xB7 ${l}${r}</div>`}else s&&(n=`<div class="mlab-bio-quota is-cat">\u26A1 \u601D\u8003\u50AC\u5316\u5242\uFF1A${it(s.label)}</div>`);this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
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
    `}triggerGridRipple(e){if(this.vialAnimated)for(let i of Jt){if(i.symbol===e.symbol)continue;let s=Math.hypot(i.row-e.row,i.col-e.col);if(s>3)continue;let t=this.cellByCoord.get(`${i.row}:${i.col}`);if(!t)continue;let n=Math.round(s*36);window.setTimeout(()=>{t.classList.add("is-ripple-pulse"),window.setTimeout(()=>t.classList.remove("is-ripple-pulse"),240)},n)}}syncEffortFxState(){this.effortDeckEl.dataset.fxPaused=this.vialAnimated?"false":"true"}syncCodexEffortVisual(e){let i=Math.max(0,je.indexOf(e)),s=je.length-1,t=s>0?i/s:0,n=`${(t*100).toFixed(2)}%`,l=Ze.find(r=>r.id===e)||Ze[1],o=so[e];this.effortDeckEl.dataset.heat=e,this.effortSliderEl.dataset.heat=e,this.effortSliderEl.style.setProperty("--slider-ratio",t.toFixed(4)),this.effortSliderEl.style.setProperty("--slider-progress",n),this.effortRangeEl.value=String(i),this.effortRangeEl.setAttribute("aria-valuetext",`${l.label}\uFF1A${l.desc}`),this.effortRangeEl.style.setProperty("--attr-min","0"),this.effortRangeEl.style.setProperty("--attr-max",String(s)),this.effortRangeEl.style.setProperty("--control-value",String(i)),this.effortNameBtnEl.textContent=o.short,this.effortNameBtnEl.title=`${o.title}\uFF08${o.badge}\uFF09\xB7 \u70B9\u51FB\u5207\u6362\u4E0B\u4E00\u6863`;for(let r of this.effortSliderEl.querySelectorAll(".mlab-codex-dot")){let c=r.dataset.heat,d=je.indexOf(c);r.classList.toggle("is-passed",d<=i),r.classList.toggle("is-active",c===e)}this.syncEffortFxState()}applyHeatUi(e,i=!0){this.heat=e,this.panelEl.dataset.heat=e,this.brewBtnEl.dataset.heat=e,this.flaskSlotEl.dataset.heat=e,this.syncCodexEffortVisual(e),i&&this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport()}onPickElement(e,i){if(this.cancelAutoClose(),this.brewing)return;this.slots.length>=ms&&this.slots.shift(),this.slots.push(e),i.classList.add("is-picked-flash"),window.setTimeout(()=>i.classList.remove("is-picked-flash"),220),this.triggerGridRipple(e);let s=Ht[e.symbol];if(s)this.applyHeatUi(s.heat,!1);else if(this.bindingBySymbol.has(e.symbol)){let l=this.slots.filter(r=>r.symbol===e.symbol).length,o=this.bindingBySymbol.get(e.symbol);if(l>=2){let r=o.supportedHeats.includes("xhigh")?"xhigh":o.supportedHeats[o.supportedHeats.length-1]||"high";this.applyHeatUi(r,!1)}else if(o.supportedHeats.length>0&&!o.supportedHeats.includes(this.heat)){let r=this.pickVariantForHeat(o,this.heat).actualHeat;this.applyHeatUi(r,!1)}}let t=this.bindingBySymbol.get(e.symbol),n=e.radioactive?"#c8c946":t?.color||(s?"#f59e0b":e.family==="alkali"?"#fb7185":"#60a5fa");this.vialAnimated?this.launchParabolaDrop(i,e.symbol,n,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.refreshPreviewAndHeatSupport()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let e=Jt.filter(s=>!this.bindingBySymbol.has(s.symbol)&&!Ht[s.symbol]),i=[];for(let s=0;s<ms;s++)i.push(e[Math.floor(Math.random()*e.length)]);i.forEach((s,t)=>{window.setTimeout(()=>{if(this.brewing)return;let n=this.cellByCoord.get(`${s.row}:${s.col}`);n&&this.onPickElement(s,n)},t*75)})}launchParabolaDrop(e,i,s,t){if(!this.flask){t();return}let n=e.getBoundingClientRect(),l=n.left+n.width/2,o=n.top+n.height/2,r=this.flask.getMouthClientPoint(),c=r.x,d=r.y,h=document.createElement("div");h.className="mlab-fly-drop",h.textContent=i,h.style.left=`${l}px`,h.style.top=`${o}px`,h.style.setProperty("--drop-color",s),document.body.appendChild(h);let u=performance.now(),g=310,p=(l+c)*.5,m=Math.min(o,d)-42,f=v=>{let y=Math.min(1,(v-u)/g);if(y<.22){let b=y/.22;h.style.transform=`translate(-50%, -50%) scale(${1+b*.16}) rotate(${b*12}deg)`,h.style.borderRadius="5px"}else{let b=(y-.22)/.78,M=1-Math.pow(1-b,2.2),k=1-M,P=k*k*l+2*k*M*p+M*M*c,B=k*k*o+2*k*M*m+M*M*d;h.style.left=`${P}px`,h.style.top=`${B}px`,h.style.transform=`translate(-50%, -50%) scale(${1.16-M*.72})`,h.style.borderRadius=`${5+M*18}px`,M>.35&&(h.textContent="")}y<1&&h.isConnected?requestAnimationFrame(f):h.isConnected&&(h.remove(),t())};window.setTimeout(()=>{h.isConnected&&(h.remove(),t())},g+160),requestAnimationFrame(f)}syncFlaskFromSlots(e){let i=this.slots.length,s=this.evaluateStability(),t=i===0?.18:Math.min(.78,.2+i*.11),n=this.resolveBrewOutcome(),l=n.color,o=n.accent;s.level==="critical"?(l="#d9c638",o="#f7fa8c"):s.level==="volatile"&&(l="#f59e0b",o="#fde68a");let r=this.heat==="xhigh"?.34:this.heat==="high"?.24:this.heat==="medium"?.15:.08,c=this.heat==="xhigh"?.46:this.heat==="high"?.32:this.heat==="medium"?.2:.1,d=this.heat==="xhigh"?.32:this.heat==="high"?.16:this.heat==="medium"?.05:0;this.flask?.update({level:t,color:l,accentColor:o,agitation:s.level==="critical"?.72:s.level==="volatile"?Math.max(.38,r):r,bubbleRate:s.level==="critical"?.9:s.level==="volatile"?Math.max(.48,c):c,steamRate:s.level==="critical"?.78:s.level==="volatile"?Math.max(.24,d):d},e?.75:0),e&&this.flask?.splash(.8)}renderSlots(){let e=[];for(let i=0;i<ms;i++){let s=this.slots[i];if(!s)e.push('<div class="mlab-slot is-empty"></div>');else{let t=this.bindingBySymbol.get(s.symbol),n=Ht[s.symbol],l=s.radioactive?"tone-radio":t?`tone-${t.tone}`:n?"tone-amber":s.family==="alkali"?"tone-coral":"tone-neutral";e.push(`<button type="button" class="mlab-slot is-filled ${l}" data-slot-idx="${i}" title="\u70B9\u51FB\u79FB\u9664 ${s.zhName} (${s.symbol})">${s.symbol}</button>`)}}this.slotsEl.innerHTML=e.join("");for(let i of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))i.addEventListener("click",()=>{if(this.brewing)return;let s=Number(i.dataset.slotIdx);Number.isInteger(s)&&(this.slots.splice(s,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())})}bindControls(){this.effortRangeEl.addEventListener("pointerdown",()=>{this.effortSliderEl.classList.remove("is-kb-focus")}),this.effortRangeEl.addEventListener("keydown",()=>{this.effortSliderEl.classList.add("is-kb-focus")}),this.effortRangeEl.addEventListener("blur",()=>{this.effortSliderEl.classList.remove("is-kb-focus")}),this.effortRangeEl.addEventListener("input",()=>{if(this.brewing){this.effortRangeEl.value=String(Math.max(0,je.indexOf(this.heat)));return}let e=Number(this.effortRangeEl.value),i=je[Math.max(0,Math.min(je.length-1,Math.round(e)))]||"medium";i!==this.heat?this.applyHeatUi(i,!0):this.syncCodexEffortVisual(i)}),this.effortNameBtnEl.addEventListener("click",()=>{if(this.brewing)return;let e=Math.max(0,je.indexOf(this.heat)),i=je[(e+1)%je.length];this.applyHeatUi(i,!0)}),this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew(!1)})}resolveActiveBinding(){let e=this.slots.map(s=>s.symbol);if(e.includes("O")&&this.bindingBySymbol.has("O")){let s=e.includes("Ne")?"neon":e.includes("C")?"carbon":e.includes("Ar")?"argon":void 0;return{binding:this.bindingBySymbol.get("O"),subHint:s}}for(let s=this.slots.length-1;s>=0;s--){let t=this.bindingBySymbol.get(this.slots[s].symbol);if(t)return{binding:t}}return this.bindingBySymbol.has(this.activeBadgeSymbol)?{binding:this.bindingBySymbol.get(this.activeBadgeSymbol)}:{binding:this.bindingBySymbol.values().next().value??null}}pickVariantForHeat(e,i,s){if(s){let r=e.variants.find(c=>c.subVariant===s||c.choice.label.toLowerCase().includes(s));if(r)return{choice:r.choice,actualHeat:r.heat??i}}let t=e.variants.find(r=>r.heat===i);if(t)return{choice:t.choice,actualHeat:i};let n=je.indexOf(i),l=e.variants[0],o=99;for(let r of e.variants){let c=r.heat?je.indexOf(r.heat):1,d=Math.abs(c-n);d<o&&(o=d,l=r)}return{choice:l.choice,actualHeat:l.heat??i}}resolveBrewOutcome(){let e=this.evaluateStability();if(e.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:e.reason};let{binding:i,subHint:s}=this.resolveActiveBinding();if(i){let{choice:l,actualHeat:o}=this.pickVariantForHeat(i,this.heat,s);return{symbol:i.symbol,name:l.label,modelId:l.modelId,appliedHeat:o,tone:i.tone,color:i.color,accent:i.accent,remainingPercent:l.remainingPercent}}let t=hs.get("Ne"),n=Ze.find(l=>l.id===this.heat)?.label||"Medium";return{symbol:t.symbol,name:`${t.displayName} (${n})`,appliedHeat:this.heat,tone:t.tone,color:t.color,accent:t.accent}}refreshPreviewAndHeatSupport(){let e=this.updateStabilityUi(),{binding:i}=this.resolveActiveBinding();for(let l of this.effortSliderEl.querySelectorAll(".mlab-codex-dot")){let o=l.dataset.heat,r=!i||i.supportedHeats.length===0||i.supportedHeats.includes(o);l.classList.toggle("is-dim",!r)}let s=!i||i.supportedHeats.length===0||i.supportedHeats.includes(this.heat),t=so[this.heat];if(!s&&i){let l=this.pickVariantForHeat(i,this.heat).actualHeat,o=Ze.find(r=>r.id===l)?.shortLabel||l;this.effortNameBtnEl.textContent=`${t.short}\u2192${o}`,this.effortNameBtnEl.classList.add("is-fallback"),this.effortNameBtnEl.title=`\u5F53\u524D\u6A21\u578B\u4E0D\u652F\u6301 ${t.title}\uFF0C\u5C06\u81EA\u52A8\u56DE\u9000 ${o}`}else this.effortNameBtnEl.textContent=t.short,this.effortNameBtnEl.classList.remove("is-fallback"),this.effortNameBtnEl.title=`${t.title}\uFF08${t.badge}\uFF09\xB7 \u70B9\u51FB\u5207\u6362\u4E0B\u4E00\u6863`;if(e.unstable){this.targetPreviewEl.innerHTML=`<span class="mlab-prev-warn">\u26A0 ${it(e.reason)}</span>`;return}let n=this.resolveBrewOutcome();this.targetPreviewEl.innerHTML=`<span class="mlab-prev-arrow">\u2192</span><strong title="${it(n.name)}">${it(n.name)}</strong>`}runBrew(e){this.stopSwitchAnim(),this.cancelAutoClose(),this.brewing=!0;let i=this.resolveBrewOutcome(),s=i.appliedHeat==="xhigh",t=i.appliedHeat==="high"||s;if(i.explosive){this.brewBtnEl.textContent="\u8FC7\u8F7D!!",this.brewBtnEl.classList.add("is-brewing"),this.panelEl.classList.add("is-overload-shake","is-detonating"),this.flaskSlotEl.classList.add("is-detonating"),this.flask?.update({level:Math.max(.54,Math.min(.82,.38+this.slots.length*.09)),color:"#ef4444",accentColor:"#facc15",agitation:1,bubbleRate:1,steamRate:1},1.2),this.flask?.splash(1.35),this.overloadSplashTimer=window.setTimeout(()=>{this.overloadSplashTimer=null,this.flask?.splash(1.25)},360),this.overloadTimer=window.setTimeout(()=>{this.overloadTimer=null,this.panelEl.classList.remove("is-overload-shake","is-detonating"),this.flaskSlotEl.classList.remove("is-detonating"),this.triggerExplosiveReset(i.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94")},840);return}this.pendingCommitOutcome=i;let n=s?"#a855f7":t?"#f97316":i.color,l=s?"#ec4899":t?"#f59e0b":i.accent,o=Ze.find(I=>I.id===i.appliedHeat)?.label||i.appliedHeat,r=e?820:1220;this.panelEl.style.setProperty("--sw-color",n),this.panelEl.style.setProperty("--sw-accent",l),this.panelEl.classList.remove("is-switch-done","is-closing"),this.panelEl.classList.add("is-switching"),this.topProgressEl.classList.remove("is-done"),this.topProgressEl.classList.add("is-active"),this.topProgressFillEl.style.width="0%",this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.switchHudEl.hidden=!1,this.switchHudEl.className="mlab-switch-hud is-running",this.switchHudEl.innerHTML=`
      <div class="mlab-hud-badge tone-${i.tone}">
        <span class="mlab-hud-sym">${it(i.symbol)}</span>
      </div>
      <div class="mlab-hud-body">
        <div class="mlab-hud-top">
          <strong class="mlab-hud-name" title="${it(i.name)}">${it(i.name)}</strong>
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
          <span class="mlab-mini-prog-lbl">\u5207\u6362\u4E2D \u2192 ${it(i.name)}</span>
          <span class="mlab-mini-prog-pct">0%</span>
        </div>
        <div class="mlab-mini-prog-track"><div class="mlab-mini-prog-fill"></div></div>
      </div>
    `,this.brewBtnEl.classList.remove("is-done"),this.brewBtnEl.classList.add("is-brewing","is-progressing"),this.brewBtnEl.innerHTML='<span class="mlab-brew-fill"></span><span class="mlab-brew-lbl">\u5207\u6362 0%</span>';let c=this.switchHudEl.querySelector(".mlab-hud-stage"),d=this.switchHudEl.querySelector(".mlab-hud-pct"),h=this.switchHudEl.querySelector(".mlab-hud-fill"),u=this.targetPreviewEl.querySelector(".mlab-mini-prog-pct"),g=this.targetPreviewEl.querySelector(".mlab-mini-prog-fill"),p=this.targetPreviewEl.querySelector(".mlab-mini-prog-lbl"),m=this.brewBtnEl.querySelector(".mlab-brew-fill"),f=this.brewBtnEl.querySelector(".mlab-brew-lbl"),v=Array.from(this.slotsEl.querySelectorAll(".mlab-slot.is-filled")),y=Math.max(.28,Math.min(.56,.22+this.slots.length*.08)),b=!1,M=I=>{let W=Math.max(0,Math.min(1,I)),ee=W<.72?W/.72*.78:.78+Math.pow((W-.72)/.28,.82)*.22,L=Math.min(100,Math.round(ee*100)),N=`${L}%`;this.topProgressFillEl.style.width=N,h&&(h.style.width=N),d&&(d.textContent=N),g&&(g.style.width=N),u&&(u.textContent=N),m&&(m.style.width=N);let E=L<36?"\u6C47\u805A\u5143\u7D20\u2026":L<74?`\u7194\u70BC\u8C03\u9891 \xB7 ${o}`:L<100?"\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u2026":"\u5DF2\u5207\u6362\u751F\u6548 \u2713";c&&(c.textContent=E),f&&(f.textContent=L<100?`\u5207\u6362 ${N}`:"\u5DF2\u5207\u6362 \u2713"),v.forEach((A,H)=>{let K=(H+.3)/Math.max(1,v.length);A.classList.toggle("is-channeling",W>=K*.75)}),this.flask?.update({level:Math.min(.84,y+ee*.34),color:n,accentColor:l,agitation:.35+ee*(s?.65:t?.55:.38),bubbleRate:.4+ee*.58,steamRate:ee>.35?(t?.82:.42)*ee:.12},W===0?.9:0)},k=()=>{if(b)return;b=!0,this.stopSwitchAnim(),M(1);let I=this.pendingCommitOutcome||i;this.pendingCommitOutcome=null;let W=this.callbacks?.onModelPicked?.(I.name,I.appliedHeat,I.symbol,I.modelId),ee=W?W.ok!==!1:!0,L=W?.appliedLabel||I.name;this.brewing=!1,this.panelEl.classList.remove("is-switching"),this.panelEl.classList.toggle("is-switch-done",ee),this.topProgressEl.classList.add("is-done"),this.switchHudEl.classList.remove("is-running"),this.switchHudEl.classList.add(ee?"is-done":"is-fail"),this.brewBtnEl.classList.remove("is-brewing"),this.brewBtnEl.classList.toggle("is-done",ee),v.forEach(E=>E.classList.remove("is-channeling")),c&&(c.textContent=ee?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 ${o}`:"\u5199\u5165\u672A\u751F\u6548"),p&&(p.textContent=ee?`\u2713 \u5DF2\u5207\u6362\u81F3 ${L}`:"\u5207\u6362\u672A\u751F\u6548\uFF0C\u8BF7\u91CD\u8BD5"),f&&(f.textContent=ee?"\u5DF2\u751F\u6548 \u2713":"\u672A\u751F\u6548"),ee&&(this.currentSelectedLabel=L,this.activeBadgeSymbol=I.symbol,this.activeModelTitle=L,this.updateActivePill());let N=ee?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 \u601D\u8003\uFF1A${o}`:"\u672A\u80FD\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u72B6\u6001\uFF08\u8BF7\u91CD\u8BD5\u6216\u6539\u7528\u539F\u751F\u5217\u8868\uFF09";this.showBirthToast({...I,name:L},N),this.flask?.update({level:.56,color:I.color,accentColor:I.accent,agitation:.18,bubbleRate:.25,steamRate:0},ee?1:0),ee&&this.vialAnimated&&this.launchPrismSparkles(n,l),ee&&this.callbacks?.onClose?this.autoCloseTimer=window.setTimeout(()=>{this.panelEl.classList.add("is-closing"),this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.callbacks?.onClose?.()},220)},e?560:760):this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.brewBtnEl.classList.remove("is-progressing","is-done"),this.brewBtnEl.textContent=this.actionLabel,this.targetPreviewEl.classList.remove("is-switching"),this.cancelAutoClose()},1200)},P=performance.now();M(0),this.switchGuardTimer=window.setTimeout(()=>k(),r+40);let B=I=>{if(b)return;let W=(I-P)/r;if(W>=1){k();return}M(W),this.switchRaf=requestAnimationFrame(B)};this.switchRaf=requestAnimationFrame(B)}launchPrismSparkles(e,i){let s=this.flask?.getMouthClientPoint();if(!s)return;let t=document.createElement("canvas");t.className="mlab-boom-canvas";let n=Math.min(2,window.devicePixelRatio||1);t.width=Math.round(window.innerWidth*n),t.height=Math.round(window.innerHeight*n),document.body.appendChild(t);let l=t.getContext("2d");if(!l){t.remove();return}let o=[e,i,"#ffffff","#38bdf8","#c084fc"],r=Array.from({length:44},()=>{let u=-Math.PI*.12-Math.random()*Math.PI*.76,g=130+Math.random()*260;return{x:s.x+(Math.random()-.5)*20,y:s.y,vx:Math.cos(u)*g,vy:Math.sin(u)*g-45,size:2.2+Math.random()*3.6,color:o[Math.floor(Math.random()*o.length)],life:1}}),c=performance.now(),d=c,h=u=>{let g=Math.min(.05,(u-d)/1e3);d=u,l.save(),l.scale(n,n),l.clearRect(0,0,window.innerWidth,window.innerHeight);let p=0;for(let m of r)m.vy+=420*g,m.x+=m.vx*g,m.y+=m.vy*g,m.life-=1.2*g,!(m.life<=0)&&(p++,l.globalAlpha=Math.max(0,m.life),l.fillStyle=m.color,l.beginPath(),l.arc(m.x,m.y,m.size*m.life,0,Math.PI*2),l.fill());l.restore(),p>0&&u-c<1100?requestAnimationFrame(h):t.remove()};requestAnimationFrame(h)}updateActivePill(){this.activeSymEl.textContent=this.activeBadgeSymbol,this.activeNameEl.textContent=this.activeModelTitle}showBirthToast(e,i){let s=Ze.find(n=>n.id===e.appliedHeat)?.label||e.appliedHeat,t=i||`\u601D\u8003\u7B49\u7EA7\uFF1A${s}`;this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${e.tone}">${e.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${it(e.name)}</div>
        <div class="mlab-toast-sub">${it(t)}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},240)},2200)}triggerExplosiveReset(e){let i=this.panelEl.getBoundingClientRect(),s=[],t=i.left+i.width*.5,n=i.top+i.height*.58;for(let m of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let f=m.getBoundingClientRect();if(f.width===0||f.height===0)continue;let v=f.left+f.width/2-t,y=f.top+f.height/2-n,b=Math.max(18,Math.hypot(v,y)),M=360+Math.random()*560;s.push({x:f.left,y:f.top,w:f.width,h:f.height,vx:v/b*M+(Math.random()-.5)*220,vy:y/b*M-240-Math.random()*240,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(m).backgroundColor||"#22242b",text:(m.textContent||"").trim().slice(0,6)})}let l=Array.from({length:64},()=>{let m=Math.random()*Math.PI*2,f=200+Math.random()*680;return{x:t,y:n,vx:Math.cos(m)*f,vy:Math.sin(m)*f-120,life:.7+Math.random()*.65,color:Math.random()>.4?"#fde047":"#fb7185"}}),o=Array.from({length:28},()=>({x:t+(Math.random()-.5)*200,y:n+(Math.random()-.5)*90,vx:(Math.random()-.5)*50,vy:-26-Math.random()*52,r:34+Math.random()*68,alpha:.42+Math.random()*.28,warm:Math.random()>.65})),r=document.createElement("canvas");r.className="mlab-boom-canvas";let c=Math.min(2,window.devicePixelRatio||1);r.width=Math.round(window.innerWidth*c),r.height=Math.round(window.innerHeight*c),document.body.appendChild(r);let d=r.getContext("2d");if(this.panelEl.style.transition="none",this.panelEl.style.opacity="0",!d){this.finishExplosiveReset(e),r.remove();return}let h=performance.now(),u=h,g=1350,p=m=>{let f=m-h,v=Math.min(.05,(m-u)/1e3);if(u=m,d.save(),d.scale(c,c),d.clearRect(0,0,window.innerWidth,window.innerHeight),f<180){let b=(1-f/180)*.45,M=d.createRadialGradient(t,n,8,t,n,240);M.addColorStop(0,`rgba(255, 248, 210, ${b})`),M.addColorStop(.4,`rgba(251, 113, 133, ${b*.7})`),M.addColorStop(1,"rgba(0, 0, 0, 0)"),d.fillStyle=M,d.fillRect(0,0,window.innerWidth,window.innerHeight)}for(let b of o){if(b.x+=b.vx*v,b.y+=b.vy*v,b.r+=34*v,b.alpha=Math.max(0,b.alpha-.36*v),b.alpha<=0)continue;let M=d.createRadialGradient(b.x,b.y,2,b.x,b.y,b.r);M.addColorStop(0,b.warm?`rgba(251, 146, 60, ${b.alpha*.65})`:`rgba(120, 128, 148, ${b.alpha})`),M.addColorStop(1,"rgba(0,0,0,0)"),d.fillStyle=M,d.beginPath(),d.arc(b.x,b.y,b.r,0,Math.PI*2),d.fill()}let y=f>900?Math.max(0,1-(f-900)/450):1;for(let b of s)b.vy+=1180*v,b.x+=b.vx*v,b.y+=b.vy*v,b.rot+=b.vrot*v,b.tilt+=b.vtilt*v,d.save(),d.globalAlpha=y,d.translate(b.x+b.w/2,b.y+b.h/2),d.rotate(b.rot),d.scale(1,Math.max(.25,Math.abs(Math.cos(b.tilt)))),d.fillStyle=b.color,d.fillRect(-b.w/2,-b.h/2,b.w,b.h),d.strokeStyle="rgba(255,255,255,0.22)",d.strokeRect(-b.w/2,-b.h/2,b.w,b.h),b.text&&(d.fillStyle="#fff",d.font="600 9px sans-serif",d.textAlign="center",d.textBaseline="middle",d.fillText(b.text,0,0)),d.restore();for(let b of l)b.vy+=680*v,b.x+=b.vx*v,b.y+=b.vy*v,b.life-=1.25*v,!(b.life<=0)&&(d.globalAlpha=Math.max(0,b.life),d.fillStyle=b.color,d.beginPath(),d.arc(b.x,b.y,2.2,0,Math.PI*2),d.fill());d.restore(),f<g?requestAnimationFrame(p):(r.remove(),this.finishExplosiveReset(e))};requestAnimationFrame(p)}finishExplosiveReset(e){this.slots=[],this.brewing=!1,this.renderSlots(),this.applyHeatUi("low",!1),this.syncFlaskFromSlots(!1),this.panelEl.classList.remove("is-overload-shake","is-detonating"),this.flaskSlotEl.classList.remove("is-detonating"),this.panelEl.style.transition="opacity 260ms ease",this.panelEl.style.opacity="1",this.brewBtnEl.textContent=this.actionLabel,this.brewBtnEl.classList.remove("is-brewing"),this.refreshPreviewAndHeatSupport(),this.showBirthToast({symbol:"H",name:"\u5B9E\u9A8C\u53F0\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#3cc69e",accent:"#7be8c7"},`\u89E6\u53D1\u539F\u56E0\uFF1A${e} \xB7 \u5DF2\u5B89\u5168\u6E05\u7A7A\u914D\u65B9`)}};var oo=[{id:"crystal",scheme:"light",name:"\u51B0\u5DDD\u7409\u7483",nameTw:"\u51B0\u5DDD\u7409\u7483",nameEn:"Glacier Quartz",desc:"\u901A\u900F\u51B7\u767D\u51B0\u84DD\u6D45\u8272",swatch:"linear-gradient(135deg,#f4f7fc 0%,#e0f2fe 54%,#0d9488 100%)",dots:["#f4f7fc","#ffffff","#0d9488"],popover:{panelBg:"rgba(255, 255, 255, 0.985)",cardBg:"#f6f9fd",subCardBg:"#ffffff",border:"rgba(148, 163, 184, 0.28)",borderSub:"rgba(148, 163, 184, 0.19)",text:"#0f172a",muted:"#5b6b82",hoverBg:"rgba(15, 23, 42, 0.045)",trackBg:"rgba(15, 23, 42, 0.08)",indigo:"#0d9488",rim:"linear-gradient(90deg, transparent 8%, rgba(14, 165, 233, 0.48) 50%, transparent 92%)",theadBg:"#f3f7fc",heatEmptyBg:"#e6ecf5",heatEmptyBorder:"rgba(100, 116, 139, 0.24)"}},{id:"paper",scheme:"light",name:"\u6696\u7EB8\u4E66\u5377",nameTw:"\u6696\u7D19\u66F8\u5377",nameEn:"Flexoki Paper",desc:"\u7C73\u767D\u7F8A\u76AE\u7EB8\u6696\u8C03\u62A4\u773C",swatch:"linear-gradient(135deg,#faf7f0 0%,#efe7d6 54%,#24837b 100%)",dots:["#faf7f0","#fffdf8","#24837b"],popover:{panelBg:"rgba(253, 250, 243, 0.985)",cardBg:"#f4efe3",subCardBg:"#fffdf8",border:"rgba(92, 80, 62, 0.22)",borderSub:"rgba(92, 80, 62, 0.13)",text:"#23201c",muted:"#665e52",hoverBg:"rgba(65, 53, 36, 0.05)",trackBg:"rgba(65, 53, 36, 0.09)",indigo:"#24837b",rim:"linear-gradient(90deg, transparent 8%, rgba(188, 82, 21, 0.42) 50%, transparent 92%)",theadBg:"#f1ebe0",heatEmptyBg:"#ebe4d5",heatEmptyBorder:"rgba(92, 80, 62, 0.22)"}},{id:"latte",scheme:"light",name:"\u62FF\u94C1\u67D4\u96FE",nameTw:"\u62FF\u9435\u67D4\u9727",nameEn:"Catppuccin Latte",desc:"\u67D4\u548C\u5976\u6CB9\u7C89\u5F69\u84DD\u7D2B",swatch:"linear-gradient(135deg,#eff1f5 0%,#dce0e8 50%,#1e66f5 78%,#8839ef 100%)",dots:["#eff1f5","#fafbfd","#1e66f5"],popover:{panelBg:"rgba(248, 249, 252, 0.985)",cardBg:"#eff1f5",subCardBg:"#ffffff",border:"rgba(76, 79, 105, 0.20)",borderSub:"rgba(76, 79, 105, 0.12)",text:"#4c4f69",muted:"#6c6f85",hoverBg:"rgba(76, 79, 105, 0.055)",trackBg:"rgba(76, 79, 105, 0.10)",indigo:"#1e66f5",rim:"linear-gradient(90deg, transparent 8%, rgba(136, 57, 239, 0.44) 50%, transparent 92%)",theadBg:"#e8ebf1",heatEmptyBg:"#e4e8f0",heatEmptyBorder:"rgba(76, 79, 105, 0.22)"}},{id:"dawn",scheme:"light",name:"\u73AB\u7470\u6668\u66E6",nameTw:"\u73AB\u7470\u6668\u66E6",nameEn:"Ros\xE9 Pine Dawn",desc:"\u4F4E\u9971\u548C\u67D4\u7C89\u66AE\u7D2B\u96C5\u81F4",swatch:"linear-gradient(135deg,#faf4ed 0%,#f2e9e1 52%,#b4637a 82%,#907aa9 100%)",dots:["#faf4ed","#fffaf3","#b4637a"],popover:{panelBg:"rgba(255, 250, 244, 0.985)",cardBg:"#f5eee6",subCardBg:"#fffcf8",border:"rgba(87, 82, 121, 0.20)",borderSub:"rgba(87, 82, 121, 0.12)",text:"#464164",muted:"#6e6987",hoverBg:"rgba(87, 82, 121, 0.05)",trackBg:"rgba(87, 82, 121, 0.095)",indigo:"#b4637a",rim:"linear-gradient(90deg, transparent 8%, rgba(180, 99, 122, 0.45) 50%, transparent 92%)",theadBg:"#f2eae1",heatEmptyBg:"#eee4db",heatEmptyBorder:"rgba(87, 82, 121, 0.21)"}},{id:"sage",scheme:"light",name:"\u9752\u5C9A\u7AF9\u97F5",nameTw:"\u9752\u5D50\u7AF9\u97FB",nameEn:"Everforest Sage",desc:"\u6E05\u96C5\u6DE1\u9752\u68EE\u7CFB\u62A4\u773C",swatch:"linear-gradient(135deg,#f2f6ee 0%,#e2ecdc 52%,#2d8659 100%)",dots:["#f2f6ee","#fafdf7","#2d8659"],popover:{panelBg:"rgba(249, 252, 246, 0.985)",cardBg:"#ecf2e7",subCardBg:"#fcfef9",border:"rgba(39, 55, 45, 0.19)",borderSub:"rgba(39, 55, 45, 0.11)",text:"#27372d",muted:"#53675b",hoverBg:"rgba(39, 55, 45, 0.05)",trackBg:"rgba(39, 55, 45, 0.09)",indigo:"#2d8659",rim:"linear-gradient(90deg, transparent 8%, rgba(45, 134, 89, 0.44) 50%, transparent 92%)",theadBg:"#e7efe1",heatEmptyBg:"#e0ebda",heatEmptyBorder:"rgba(39, 55, 45, 0.21)"}},{id:"obsidian",scheme:"dark",name:"\u661F\u8680\u66DC\u77F3",nameTw:"\u661F\u8755\u66DC\u77F3",nameEn:"Eclipse Obsidian",desc:"\u51B7\u77F3\u58A8\u65D7\u8230\u6697\u8272",swatch:"linear-gradient(135deg,#0b0d12 0%,#1a1e28 55%,#2dd4bf 100%)",dots:["#0b0d12","#1a1e28","#2dd4bf"],popover:{panelBg:"rgba(17, 19, 26, 0.98)",cardBg:"rgba(255, 255, 255, 0.035)",subCardBg:"rgba(255, 255, 255, 0.032)",border:"rgba(255, 255, 255, 0.11)",borderSub:"rgba(255, 255, 255, 0.072)",text:"#eceef2",muted:"#949cad",hoverBg:"rgba(255, 255, 255, 0.07)",trackBg:"rgba(255, 255, 255, 0.09)",indigo:"#818cf8",rim:"linear-gradient(90deg, transparent 8%, rgba(45, 212, 191, 0.45) 50%, transparent 92%)",theadBg:"#181b24",heatEmptyBg:"#23283a",heatEmptyBorder:"rgba(148, 163, 184, 0.20)"}},{id:"pine",scheme:"dark",name:"\u677E\u70DF\u58A8\u97F5",nameTw:"\u677E\u7159\u58A8\u97FB",nameEn:"Smoky Pine",desc:"\u4F4E\u84DD\u5149\u6696\u70AD\u62A4\u773C",swatch:"linear-gradient(135deg,#11100e 0%,#26211a 55%,#f59e0b 100%)",dots:["#11100e","#221f1b","#f59e0b"],popover:{panelBg:"rgba(22, 20, 17, 0.98)",cardBg:"rgba(245, 232, 210, 0.04)",subCardBg:"rgba(245, 232, 210, 0.034)",border:"rgba(245, 232, 210, 0.13)",borderSub:"rgba(245, 232, 210, 0.08)",text:"#f3ede2",muted:"#aba08e",hoverBg:"rgba(245, 232, 210, 0.08)",trackBg:"rgba(245, 232, 210, 0.10)",indigo:"#fbbf24",rim:"linear-gradient(90deg, transparent 8%, rgba(245, 158, 11, 0.48) 50%, transparent 92%)",theadBg:"#1f1c18",heatEmptyBg:"#2d2720",heatEmptyBorder:"rgba(245, 232, 210, 0.19)"}},{id:"aurora",scheme:"dark",name:"\u6781\u5149\u5E7B\u5883",nameTw:"\u6975\u5149\u5E7B\u5883",nameEn:"Aurora Borealis",desc:"\u6DF1\u84DD\u591C\u5E55\u6D41\u52A8\u5149\u5E26",swatch:"linear-gradient(135deg,#070b16 0%,#1e3a8a 48%,#38bdf8 78%,#a78bfa 100%)",dots:["#070b16","#151e34","#38bdf8"],popover:{panelBg:"rgba(13, 19, 36, 0.98)",cardBg:"rgba(148, 187, 255, 0.048)",subCardBg:"rgba(148, 187, 255, 0.036)",border:"rgba(148, 187, 255, 0.16)",borderSub:"rgba(148, 187, 255, 0.10)",text:"#edf4ff",muted:"#93a7cc",hoverBg:"rgba(125, 211, 252, 0.09)",trackBg:"rgba(148, 187, 255, 0.12)",indigo:"#38bdf8",rim:"linear-gradient(90deg, transparent 8%, rgba(56, 189, 248, 0.52) 45%, rgba(167, 139, 250, 0.5) 65%, transparent 92%)",theadBg:"#131c32",heatEmptyBg:"#1d2946",heatEmptyBorder:"rgba(148, 187, 255, 0.22)"}},{id:"nord",scheme:"dark",name:"\u5317\u6B27\u6781\u591C",nameTw:"\u5317\u6B50\u6975\u591C",nameEn:"Nord Polar Night",desc:"\u7ECF\u5178\u51B0\u971C\u96FE\u84DD\u4F4E\u75B2\u52B3",swatch:"linear-gradient(135deg,#242933 0%,#3b4252 54%,#88c0d0 100%)",dots:["#242933","#2e3440","#88c0d0"],popover:{panelBg:"rgba(40, 46, 57, 0.985)",cardBg:"rgba(236, 239, 244, 0.048)",subCardBg:"rgba(236, 239, 244, 0.038)",border:"rgba(216, 222, 233, 0.15)",borderSub:"rgba(216, 222, 233, 0.09)",text:"#eceff4",muted:"#aeb9cc",hoverBg:"rgba(136, 192, 208, 0.11)",trackBg:"rgba(216, 222, 233, 0.12)",indigo:"#88c0d0",rim:"linear-gradient(90deg, transparent 8%, rgba(136, 192, 208, 0.52) 50%, transparent 92%)",theadBg:"#2c3340",heatEmptyBg:"#3c4456",heatEmptyBorder:"rgba(216, 222, 233, 0.22)"}},{id:"host",scheme:"auto",name:"\u8DDF\u968F\u7CFB\u7EDF",nameTw:"\u8DDF\u96A8\u7CFB\u7D71",nameEn:"Follow System",desc:"\u81EA\u9002\u5E94\u5F53\u524D\u4E3B\u754C\u9762",swatch:"linear-gradient(135deg,#0f172a 0%,#0f172a 50%,#f1f5f9 50%,#f1f5f9 100%)",dots:["#0f172a","#64748b","#f1f5f9"]}],Nr=oo.map(a=>a.id),xi=new Map(oo.map(a=>[a.id,a]));function vs(a){return xi.get(a)??xi.get("obsidian")}function Qt(a){return a?xi.get(a)?.scheme==="light":!1}function ao(a){return a?xi.get(a)?.scheme==="dark":!1}var ys={code:"en",name:"English",nativeName:"English",direction:"ltr",builtin:!0,exact:{},patterns:[],pluginUi:{"brand.subtitle":"Global Analytics & Prism Engine \xB7 Updated {time}","topbar.theme":"Theme: {theme}","topbar.refresh":"Refresh","topbar.refreshing":"Refreshing...","tab.overview":"Global Overview","tab.quota":"Models & Quota","tab.analytics":"Global Overview","tab.search":"Session Center","tab.hooks":"Diagnostics","tab.settings":"Preferences","settings.appearance.title":"Visual Themes & Motion","settings.appearance.theme":"Color Theme","settings.appearance.theme.desc":"10 curated light & dark themes (5 soothing light palettes) synced across panels and host","settings.theme.obsidian":"Eclipse Obsidian","settings.theme.pine":"Smoky Pine","settings.theme.aurora":"Aurora Borealis","settings.theme.nord":"Nord Polar Night","settings.theme.crystal":"Glacier Quartz","settings.theme.paper":"Flexoki Paper","settings.theme.latte":"Catppuccin Latte","settings.theme.dawn":"Ros\xE9 Pine Dawn","settings.theme.sage":"Everforest Sage","settings.theme.host":"Follow System","settings.i18n.title":"Language & Localization","settings.i18n.enabled":"Enable Global Localization","settings.i18n.enabled.desc":"Reversible live UI translation covering menus, popups & Settings options; turn off to restore original text immediately","settings.i18n.hostUi":"Translate Antigravity Main UI & Settings","settings.i18n.hostUi.desc":"Localize sidebar, system settings, dropdown options, menus & tooltips while never touching code or chat content","settings.i18n.pluginUi":"Sync Plugin Dashboard Language","settings.i18n.pluginUi.desc":"Apply the selected language to Agy Prism Suite tabs, controls and labels","settings.i18n.lang":"Display Language","settings.i18n.lang.desc":"Switch Simplified Chinese, Traditional Chinese, English, or custom extension language packs","settings.i18n.future":"Reserved Future Language Slots & Extension Pack Entry","settings.i18n.exportBtn":"Export Custom Locale Template","settings.layer1.title":"Core Monitoring & Data","settings.autoTitle.title":"Auto-Title Engine (Model / Effort / Custom Rules)","settings.fastSuite.title":"agy-fast Code Acceleration Suite","settings.layer2.title":"Desktop Experience & Prism Mascot"}};var no={Account:"\u8D26\u53F7",Accounts:"\u8D26\u53F7\u7BA1\u7406",Accessibility:"\u65E0\u969C\u788D\u8BBF\u95EE","Advanced Settings":"\u9AD8\u7EA7\u8BBE\u7F6E",Application:"\u5E94\u7528\u7A0B\u5E8F","Announcements and tips":"\u516C\u544A\u4E0E\u4F7F\u7528\u63D0\u793A","App version":"\u5E94\u7528\u7248\u672C","App update required":"\u9700\u8981\u66F4\u65B0\u5E94\u7528","Automatic check for updates":"\u81EA\u52A8\u68C0\u67E5\u66F4\u65B0","Check for Updates":"\u68C0\u67E5\u66F4\u65B0","Update Available":"\u53D1\u73B0\u65B0\u7248\u672C",Updating:"\u6B63\u5728\u66F4\u65B0",Chat:"\u5BF9\u8BDD","Chat Layout":"\u5BF9\u8BDD\u5E03\u5C40","Interface Layout":"\u754C\u9762\u5E03\u5C40",Display:"\u663E\u793A","Input Box":"\u8F93\u5165\u6846",Browser:"\u6D4F\u89C8\u5668","Built-in Browser":"\u5185\u7F6E\u6D4F\u89C8\u5668","Browser Subagent":"\u6D4F\u89C8\u5668\u5B50\u4EE3\u7406","Browser Use":"\u6D4F\u89C8\u5668\u4F7F\u7528","Browser actions":"\u6D4F\u89C8\u5668\u64CD\u4F5C","Browser actuation rules":"\u6D4F\u89C8\u5668\u81EA\u52A8\u5316\u89C4\u5219","Browser Actuation Permissions":"\u6D4F\u89C8\u5668\u64CD\u4F5C\u6743\u9650","Browser downloads":"\u6D4F\u89C8\u5668\u4E0B\u8F7D","Browser JavaScript execution policy":"\u6D4F\u89C8\u5668 JavaScript \u6267\u884C\u7B56\u7565","Browsing data":"\u6D4F\u89C8\u6570\u636E","Browsing history":"\u6D4F\u89C8\u5386\u53F2","Clear Browsing Data?":"\u6E05\u9664\u6D4F\u89C8\u6570\u636E\uFF1F","Cookies and site data":"Cookie \u4E0E\u7AD9\u70B9\u6570\u636E","Cookies by Site":"\u6309\u7AD9\u70B9\u7BA1\u7406 Cookie","Download location":"\u4E0B\u8F7D\u4FDD\u5B58\u4F4D\u7F6E",Downloads:"\u4E0B\u8F7D","Embedded web preview":"\u5185\u5D4C\u7F51\u9875\u9884\u89C8","Enable browser agent":"\u542F\u7528\u6D4F\u89C8\u5668\u4EE3\u7406","Open links in":"\u94FE\u63A5\u9ED8\u8BA4\u6253\u5F00\u65B9\u5F0F","Open in Built-in Browser":"\u5728\u5185\u7F6E\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in External Browser":"\u5728\u5916\u90E8\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in external browser":"\u5728\u5916\u90E8\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in New Tab":"\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00","Open in new tab":"\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00","Open in New Window":"\u5728\u65B0\u7A97\u53E3\u6253\u5F00","Open in Side Panel":"\u5728\u4FA7\u8FB9\u9762\u677F\u6253\u5F00","Open in side pane":"\u5728\u4FA7\u8FB9\u680F\u6253\u5F00","Open in Tab":"\u5728\u6807\u7B7E\u9875\u6253\u5F00","Open in tab":"\u5728\u6807\u7B7E\u9875\u6253\u5F00","Open in full conversation":"\u5728\u5B8C\u6574\u5BF9\u8BDD\u4E2D\u6253\u5F00","Open side-by-side view":"\u6253\u5F00\u5E76\u6392\u5206\u5C4F\u89C6\u56FE","Open on phone":"\u5728\u624B\u673A\u4E0A\u6253\u5F00","Open on another device":"\u5728\u5176\u4ED6\u8BBE\u5907\u4E0A\u6253\u5F00","Open with":"\u6253\u5F00\u65B9\u5F0F","Open In":"\u6253\u5F00\u4F4D\u7F6E","External Browser":"\u5916\u90E8\u6D4F\u89C8\u5668","New Tab":"\u65B0\u6807\u7B7E\u9875","New Window":"\u65B0\u7A97\u53E3","Side Panel":"\u4FA7\u8FB9\u9762\u677F","Side Panel Preview":"\u4FA7\u8FB9\u680F\u9884\u89C8","Bottom Panel":"\u5E95\u90E8\u9762\u677F","Light Theme":"\u6D45\u8272\u4E3B\u9898","Dark Theme":"\u6DF1\u8272\u4E3B\u9898","System default":"\u8DDF\u968F\u7CFB\u7EDF\u9ED8\u8BA4","System default app":"\u7CFB\u7EDF\u9ED8\u8BA4\u5E94\u7528",Themes:"\u4E3B\u9898",Accent:"\u5F3A\u8C03\u8272",Contrast:"\u5BF9\u6BD4\u5EA6",Font:"\u5B57\u4F53","Font size":"\u5B57\u4F53\u5927\u5C0F","Font Size":"\u5B57\u4F53\u5927\u5C0F","Font Name":"\u5B57\u4F53\u540D\u79F0","Conversation width":"\u5BF9\u8BDD\u533A\u57DF\u5BBD\u5EA6","Markdown artifact width":"Markdown \u6587\u6863\u5BBD\u5EA6",Narrow:"\u7A84\u7248",Wide:"\u5BBD\u7248",Fill:"\u94FA\u6EE1\u5168\u5BBD",Verbose:"\u8BE6\u7EC6\u6A21\u5F0F","Fit Mode":"\u81EA\u9002\u5E94\u6A21\u5F0F","Custom context menus":"\u81EA\u5B9A\u4E49\u53F3\u952E\u83DC\u5355","Screen reader mode":"\u5C4F\u5E55\u9605\u8BFB\u5668\u6A21\u5F0F","Context and quota indicator":"\u4E0A\u4E0B\u6587\u4E0E\u914D\u989D\u6307\u793A\u5668","Keep in menu bar":"\u5E38\u9A7B\u9876\u90E8\u83DC\u5355\u680F","Prevent sleep":"\u8FD0\u884C\u65F6\u963B\u6B62\u7CFB\u7EDF\u4F11\u7720","Enable telemetry":"\u542F\u7528\u533F\u540D\u9065\u6D4B",Telemetry:"\u9065\u6D4B\u4E0E\u8BCA\u65AD","Telemetry is disabled in Settings":"\u5DF2\u5728\u8BBE\u7F6E\u4E2D\u5173\u95ED\u9065\u6D4B","Global Permissions":"\u5168\u5C40\u6743\u9650","Local Permissions":"\u672C\u5730\u6743\u9650",Permission:"\u6743\u9650","Permission Details":"\u6743\u9650\u8BE6\u60C5","Permission Settings":"\u6743\u9650\u8BBE\u7F6E","Permission decision":"\u6743\u9650\u51B3\u7B56","Permission preset":"\u6743\u9650\u9884\u8BBE","Permission Preset":"\u6743\u9650\u9884\u8BBE","Security preset":"\u5B89\u5168\u9884\u8BBE",Preset:"\u9884\u8BBE",Turbo:"\u6781\u901F\u6A21\u5F0F (Turbo)","Turbo mode":"\u6781\u901F\u6A21\u5F0F",Auto:"\u667A\u80FD\u81EA\u52A8","Auto (detected)":"\u81EA\u52A8\uFF08\u5DF2\u68C0\u6D4B\uFF09","Always Proceed":"\u59CB\u7EC8\u81EA\u52A8\u6267\u884C","Request Review":"\u6BCF\u6B21\u8BF7\u6C42\u5BA1\u6838","Proceed in Sandbox":"\u4EC5\u5728\u6C99\u76D2\u5185\u81EA\u52A8\u6267\u884C","Always Ask":"\u59CB\u7EC8\u8BE2\u95EE","Inherit Global":"\u7EE7\u627F\u5168\u5C40\u8BBE\u7F6E",Allow:"\u5141\u8BB8",Deny:"\u62D2\u7EDD",Block:"\u62E6\u622A",Disabled:"\u5DF2\u7981\u7528","Disabled by organization policy":"\u5DF2\u7531\u7EC4\u7EC7\u7B56\u7565\u7981\u7528","File Permissions":"\u6587\u4EF6\u6743\u9650","File access rules":"\u6587\u4EF6\u8BBF\u95EE\u89C4\u5219","File reads":"\u6587\u4EF6\u8BFB\u53D6","File writes":"\u6587\u4EF6\u5199\u5165","Read files":"\u8BFB\u53D6\u6587\u4EF6","Write files":"\u5199\u5165\u6587\u4EF6","Outside of folders file access policy":"\u5DE5\u4F5C\u533A\u5916\u6587\u4EF6\u8BBF\u95EE\u7B56\u7565","Network Permissions":"\u7F51\u7EDC\u6743\u9650","Network access rules":"\u7F51\u7EDC\u8BBF\u95EE\u89C4\u5219","Read URLs":"\u8BFB\u53D6\u7F51\u9875\u94FE\u63A5","Execute URLs":"\u6267\u884C\u7F51\u9875\u64CD\u4F5C","Tool Permissions":"\u5DE5\u5177\u6743\u9650","Tool permissions":"\u5DE5\u5177\u6743\u9650","Plugin permissions":"\u63D2\u4EF6\u6743\u9650","Terminal & Tooling Permissions":"\u7EC8\u7AEF\u4E0E\u5DE5\u5177\u6743\u9650","Terminal Commands":"\u7EC8\u7AEF\u547D\u4EE4","Terminal commands":"\u7EC8\u7AEF\u547D\u4EE4","Terminal command auto execution":"\u7EC8\u7AEF\u547D\u4EE4\u81EA\u52A8\u6267\u884C\u7B56\u7565","Terminal placement":"\u7EC8\u7AEF\u663E\u793A\u4F4D\u7F6E","Terminal window":"\u7EC8\u7AEF\u7A97\u53E3",Terminals:"\u7EC8\u7AEF\u5217\u8868","Standalone Terminals":"\u72EC\u7ACB\u7EC8\u7AEF","Enable sandbox mode":"\u542F\u7528\u5B89\u5168\u6C99\u76D2\u6A21\u5F0F","Enable terminal sandbox":"\u542F\u7528\u7EC8\u7AEF\u6C99\u76D2\u9694\u79BB","Commands Outside Sandbox":"\u6C99\u76D2\u5916\u547D\u4EE4","Commands outside sandbox":"\u6C99\u76D2\u5916\u547D\u4EE4","Unsandboxed commands":"\u975E\u6C99\u76D2\u547D\u4EE4","Command setup script":"\u547D\u4EE4\u524D\u7F6E\u521D\u59CB\u5316\u811A\u672C","GitHub Permissions":"GitHub \u6743\u9650","GitHub Policies":"GitHub \u8BBF\u95EE\u7B56\u7565","GitHub Personal Access Token":"GitHub \u4E2A\u4EBA\u8BBF\u95EE\u4EE4\u724C","GitHub Repositories":"GitHub \u4ED3\u5E93","GitHub: not signed in":"GitHub\uFF1A\u672A\u767B\u5F55","Connect GitHub":"\u8FDE\u63A5 GitHub","Organization Allowed Domains (Read-Only)":"\u7EC4\u7EC7\u5141\u8BB8\u57DF\u540D\uFF08\u53EA\u8BFB\uFF09","Access grants":"\u8BBF\u95EE\u6388\u6743","Admin escalation":"\u7BA1\u7406\u5458\u63D0\u6743","Enter to send":"\u6309 Enter \u952E\u53D1\u9001\u6D88\u606F","Send message":"\u53D1\u9001\u6D88\u606F\u5FEB\u6377\u952E","Send Now":"\u7ACB\u5373\u53D1\u9001","Send reply":"\u53D1\u9001\u56DE\u590D","Send Immediately":"\u7ACB\u5373\u6253\u65AD\u5E76\u53D1\u9001",Queue:"\u6392\u961F\u7B49\u5F85\u5F53\u524D\u8F6E\u6B21\u5B8C\u6210","Queued messages":"\u6392\u961F\u6D88\u606F\u7B56\u7565","Submit Prompt (Alternate to Enter)":"\u63D0\u4EA4\u6D88\u606F\uFF08\u66FF\u4EE3 Enter\uFF09","Message input":"\u6D88\u606F\u8F93\u5165\u6846","Ask anything, @ to mention, / for actions":"\u968F\u4FBF\u95EE\u70B9\u4EC0\u4E48\uFF0C@ \u63D0\u53CA\u6587\u4EF6\uFF0C/ \u89E6\u53D1\u5FEB\u6377\u6307\u4EE4","Typeahead menu":"\u5FEB\u6377\u8865\u5168\u83DC\u5355","Notification Preferences":"\u901A\u77E5\u504F\u597D\u8BBE\u7F6E","Enable Notifications":"\u542F\u7528\u901A\u77E5","Enable notifications for agent":"\u5F00\u542F\u667A\u80FD\u4F53\u7CFB\u7EDF\u901A\u77E5","Enable sounds for agent":"\u5F00\u542F\u667A\u80FD\u4F53\u63D0\u793A\u97F3",Sound:"\u58F0\u97F3",Volume:"\u97F3\u91CF",Voice:"\u8BED\u97F3","Voice engine":"\u8BED\u97F3\u5F15\u64CE","Voice dictation unavailable":"\u8BED\u97F3\u542C\u5199\u6682\u4E0D\u53EF\u7528",Microphone:"\u9EA6\u514B\u98CE","Mute Voice Mic":"\u9759\u97F3\u9EA6\u514B\u98CE","Mute Voice Speaker":"\u9759\u97F3\u8BED\u97F3\u64AD\u62A5","Start Voice Recording":"\u5F00\u59CB\u8BED\u97F3\u5F55\u5236","Stop Voice Recording":"\u505C\u6B62\u8BED\u97F3\u5F55\u5236","Toggle Voice Recording":"\u5207\u6362\u8BED\u97F3\u5F55\u5236","Save audio recordings":"\u4FDD\u5B58\u8BED\u97F3\u5F55\u97F3",Recordings:"\u5F55\u97F3\u8BB0\u5F55","Delete all recordings?":"\u5220\u9664\u5168\u90E8\u5F55\u97F3\u8BB0\u5F55\uFF1F","Model Credits":"\u6A21\u578B\u79EF\u5206","Model Quota":"\u6A21\u578B\u914D\u989D","Model quota reached":"\u5DF2\u8FBE\u6A21\u578B\u914D\u989D\u4E0A\u9650","Baseline model quota reached":"\u5DF2\u8FBE\u57FA\u7840\u6A21\u578B\u914D\u989D\u4E0A\u9650","Model selection":"\u6A21\u578B\u9009\u62E9","Select Model":"\u9009\u62E9\u6A21\u578B","Select another model":"\u9009\u62E9\u5176\u4ED6\u6A21\u578B","Select Model to Send Message":"\u9009\u62E9\u6A21\u578B\u53D1\u9001\u6D88\u606F","No Model Selected":"\u672A\u9009\u62E9\u6A21\u578B","No Models Available":"\u6682\u65E0\u53EF\u7528\u6A21\u578B","Error Loading Models":"\u52A0\u8F7D\u6A21\u578B\u5217\u8868\u5931\u8D25","Enable AI credit overages":"\u5141\u8BB8\u8D85\u51FA\u914D\u989D\u540E\u4F7F\u7528 AI \u79EF\u5206","Enable Overages":"\u542F\u7528\u8D85\u989D\u8BA1\u8D39","Insufficient AI Credits":"AI \u79EF\u5206\u4E0D\u8DB3","Purchase Credits":"\u8D2D\u4E70\u79EF\u5206","Pay As You Go":"\u6309\u91CF\u4ED8\u8D39",Subscription:"\u8BA2\u9605\u8BA1\u5212","See Plans":"\u67E5\u770B\u8BA2\u9605\u65B9\u6848","Plan upgrade required":"\u9700\u8981\u5347\u7EA7\u8BA2\u9605\u65B9\u6848","Refresh quota and credits data":"\u5237\u65B0\u914D\u989D\u4E0E\u79EF\u5206\u6570\u636E",Orchestrator:"\u4EFB\u52A1\u7F16\u6392\u5668","Orchestrator Model":"\u7F16\u6392\u4E3B\u6A21\u578B","Orchestrator Settings":"\u7F16\u6392\u5668\u8BBE\u7F6E","Executor Model":"\u6267\u884C\u5B50\u6A21\u578B","Coordinator settings":"\u534F\u8C03\u5668\u8BBE\u7F6E","Best of N":"\u591A\u8DEF\u4F18\u9009 (Best of N)","Best-of-N Started":"\u5DF2\u542F\u52A8\u591A\u8DEF\u4F18\u9009","Best-of-N Ended":"\u591A\u8DEF\u4F18\u9009\u5DF2\u7ED3\u675F","Use full Git clones for Best of N":"\u591A\u8DEF\u4F18\u9009\u4F7F\u7528\u5B8C\u6574 Git \u514B\u9686","Use full VCS clones for Best of N":"\u591A\u8DEF\u4F18\u9009\u4F7F\u7528\u5B8C\u6574\u7248\u672C\u5E93\u514B\u9686","Not signed in":"\u672A\u767B\u5F55","Sign in again":"\u91CD\u65B0\u767B\u5F55","Sign-in required":"\u9700\u8981\u767B\u5F55","Log back in":"\u91CD\u65B0\u767B\u5F55",Authenticate:"\u8EAB\u4EFD\u8BA4\u8BC1","Authentication expired":"\u767B\u5F55\u51ED\u636E\u5DF2\u8FC7\u671F","Set up authentication":"\u914D\u7F6E\u8EAB\u4EFD\u8BA4\u8BC1",Unauthenticated:"\u672A\u8BA4\u8BC1","Go to Accounts":"\u524D\u5F80\u8D26\u53F7\u8BBE\u7F6E","Continue with Google":"\u4F7F\u7528 Google \u8D26\u53F7\u7EE7\u7EED","Continue with Google Cloud":"\u4F7F\u7528 Google Cloud \u7EE7\u7EED",Nickname:"\u6635\u79F0",Email:"\u90AE\u7BB1",Owner:"\u6240\u6709\u8005",Members:"\u6210\u5458","User type":"\u7528\u6237\u7C7B\u578B","Marketing emails":"\u4EA7\u54C1\u8D44\u8BAF\u90AE\u4EF6","Keybinding Scheme":"\u5FEB\u6377\u952E\u65B9\u6848","VS Code Default":"VS Code \u9ED8\u8BA4\u65B9\u6848","Antigravity (AGY) Style":"Antigravity (AGY) \u98CE\u683C","Customize Shortcuts":"\u81EA\u5B9A\u4E49\u5FEB\u6377\u952E","Open Keyboard Shortcuts":"\u6253\u5F00\u952E\u76D8\u5FEB\u6377\u952E","Add Shortcut":"\u6DFB\u52A0\u5FEB\u6377\u952E","Edit Shortcut":"\u7F16\u8F91\u5FEB\u6377\u952E","Remove Shortcut":"\u79FB\u9664\u5FEB\u6377\u952E","Reset All to Defaults":"\u5168\u90E8\u91CD\u7F6E\u4E3A\u9ED8\u8BA4","Reset to Default":"\u6062\u590D\u9ED8\u8BA4",Workspaces:"\u5DE5\u4F5C\u533A\u5217\u8868",Worktree:"\u5DE5\u4F5C\u6811 (Worktree)","New Workspace":"\u65B0\u5EFA\u5DE5\u4F5C\u533A","New Worktree":"\u65B0\u5EFA\u5DE5\u4F5C\u6811","Previous Worktrees":"\u5386\u53F2\u5DE5\u4F5C\u6811","Archive Workspace":"\u5F52\u6863\u5DE5\u4F5C\u533A","Current workspace":"\u5F53\u524D\u5DE5\u4F5C\u533A","Default workspace VCS":"\u9ED8\u8BA4\u5DE5\u4F5C\u533A\u7248\u672C\u63A7\u5236","New conversation button":"\u65B0\u5EFA\u5BF9\u8BDD\u6309\u94AE\u884C\u4E3A","Run in your current workspace":"\u5728\u5F53\u524D\u5DE5\u4F5C\u533A\u4E2D\u8FD0\u884C","Run in a new worktree":"\u5728\u72EC\u7ACB\u65B0\u5DE5\u4F5C\u6811\u4E2D\u8FD0\u884C","Sync JJ worktrees to head":"\u542F\u52A8\u65F6\u540C\u6B65 JJ \u5DE5\u4F5C\u6811\u81F3\u6700\u65B0","Local Checkout":"\u672C\u5730\u68C0\u51FA","Clone from Remote":"\u4ECE\u8FDC\u7A0B\u514B\u9686","Clone from This Computer":"\u4ECE\u672C\u673A\u514B\u9686","This Computer":"\u672C\u673A\u7535\u8111","This computer":"\u672C\u673A\u7535\u8111","Switch to This Computer":"\u5207\u6362\u5230\u672C\u673A","Runs on this computer":"\u5728\u672C\u673A\u8FD0\u884C","Runs remotely":"\u5728\u4E91\u7AEF\u8FDC\u7A0B\u8FD0\u884C","Remote Control":"\u8FDC\u7A0B\u63A7\u5236","Enable Remote Control":"\u542F\u7528\u8FDC\u7A0B\u63A7\u5236","Remote Control Instances":"\u8FDC\u7A0B\u63A7\u5236\u5B9E\u4F8B","Remote Control link":"\u8FDC\u7A0B\u63A7\u5236\u94FE\u63A5","Remote Agents Data":"\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E","Delete all Remote Agents data":"\u5220\u9664\u5168\u90E8\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E","Delete All Remote Agents Data?":"\u786E\u8BA4\u5220\u9664\u5168\u90E8\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E\uFF1F","Device name":"\u8BBE\u5907\u540D\u79F0","Enter device name...":"\u8F93\u5165\u8BBE\u5907\u540D\u79F0\u2026","Open in Remote Control":"\u5728\u8FDC\u7A0B\u63A7\u5236\u4E2D\u6253\u5F00","SSH Config":"SSH \u914D\u7F6E","SSH Host":"SSH \u4E3B\u673A",Environment:"\u8FD0\u884C\u73AF\u5883",Environments:"\u73AF\u5883\u7BA1\u7406","Host environment":"\u5BBF\u4E3B\u73AF\u5883","Operating system":"\u64CD\u4F5C\u7CFB\u7EDF","MCP Servers":"MCP \u670D\u52A1","MCP servers":"MCP \u670D\u52A1","MCP Tools":"MCP \u5DE5\u5177","MCP tools":"MCP \u5DE5\u5177","Add MCP Server":"\u6DFB\u52A0 MCP \u670D\u52A1","Add MCP Servers":"\u6DFB\u52A0 MCP \u670D\u52A1","Delete MCP Server":"\u5220\u9664 MCP \u670D\u52A1","Installed MCP Servers":"\u5DF2\u5B89\u88C5\u7684 MCP \u670D\u52A1","Refresh MCP servers":"\u5237\u65B0 MCP \u670D\u52A1","View MCP servers":"\u67E5\u770B MCP \u670D\u52A1","Search MCP servers by name":"\u6309\u540D\u79F0\u641C\u7D22 MCP \u670D\u52A1","Manage Hooks":"\u7BA1\u7406\u94A9\u5B50 (Hooks)","Manage hooks":"\u7BA1\u7406\u94A9\u5B50","Add Hook Card":"\u6DFB\u52A0\u94A9\u5B50\u5361\u7247","Delete Hook":"\u5220\u9664\u94A9\u5B50","Delete Handler":"\u5220\u9664\u5904\u7406\u5668","New hook name":"\u65B0\u94A9\u5B50\u540D\u79F0","Custom Agents":"\u81EA\u5B9A\u4E49\u667A\u80FD\u4F53","Default Customizations":"\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u9879","Include Jetski default customizations":"\u5305\u542B\u5185\u7F6E\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u6280\u80FD\u4E0E\u89C4\u5219","Customize Global Skills":"\u81EA\u5B9A\u4E49\u5168\u5C40\u6280\u80FD","Skills & Rules":"\u6280\u80FD\u4E0E\u89C4\u5219","Active Skills":"\u5DF2\u542F\u7528\u6280\u80FD","Browse rules":"\u6D4F\u89C8\u89C4\u5219","Browse MCP resources":"\u6D4F\u89C8 MCP \u8D44\u6E90","Delete Skill":"\u5220\u9664\u6280\u80FD",Marketplace:"\u6269\u5C55\u5E02\u573A","Browse the Marketplace":"\u6D4F\u89C8\u6269\u5C55\u5E02\u573A","Explore the plugin marketplace":"\u63A2\u7D22\u63D2\u4EF6\u5E02\u573A","Create a Plugin with the Agent":"\u8BA9\u667A\u80FD\u4F53\u521B\u5EFA\u63D2\u4EF6","Currently installed":"\u5F53\u524D\u5DF2\u5B89\u88C5",Installed:"\u5DF2\u5B89\u88C5","Installed separately":"\u5355\u72EC\u5B89\u88C5",Bundles:"\u7EC4\u5408\u5305","UI Plugins":"\u754C\u9762\u63D2\u4EF6","UI plugins":"\u754C\u9762\u63D2\u4EF6","More Plugins":"\u66F4\u591A\u63D2\u4EF6",Connectors:"\u8FDE\u63A5\u5668","Search connectors":"\u641C\u7D22\u8FDE\u63A5\u5668","Context Providers":"\u4E0A\u4E0B\u6587\u63D0\u4F9B\u5668","Loading installed plugins...":"\u6B63\u5728\u52A0\u8F7D\u5DF2\u5B89\u88C5\u63D2\u4EF6\u2026","Loading apps...":"\u6B63\u5728\u52A0\u8F7D\u5E94\u7528\u2026","Setup required":"\u9700\u8981\u5B8C\u6210\u914D\u7F6E","Plugin update required":"\u9700\u8981\u66F4\u65B0\u63D2\u4EF6",Labs:"\u5B9E\u9A8C\u5BA4\u529F\u80FD",Developer:"\u5F00\u53D1\u8005\u9009\u9879","Danger Zone":"\u5371\u9669\u64CD\u4F5C\u533A","Download Diagnostics":"\u4E0B\u8F7D\u8BCA\u65AD\u62A5\u544A","Print telemetry to the console":"\u5728\u63A7\u5236\u53F0\u6253\u5370\u9065\u6D4B\u65E5\u5FD7","Override feature environment":"\u8986\u76D6\u7279\u6027\u5F00\u5173\u73AF\u5883","Provide Feedback":"\u63D0\u4EA4\u53CD\u9988","Send feedback as":"\u53CD\u9988\u63D0\u4EA4\u8EAB\u4EFD","Attach Antigravity server logs":"\u9644\u5E26 Antigravity \u670D\u52A1\u65E5\u5FD7","New Project":"\u65B0\u5EFA\u9879\u76EE","Create Project":"\u521B\u5EFA\u9879\u76EE","Project Settings":"\u9879\u76EE\u8BBE\u7F6E","Project Name":"\u9879\u76EE\u540D\u79F0","Project options":"\u9879\u76EE\u9009\u9879","Open project settings":"\u6253\u5F00\u9879\u76EE\u8BBE\u7F6E","Archive project":"\u5F52\u6863\u9879\u76EE","Enter project name...":"\u8F93\u5165\u9879\u76EE\u540D\u79F0\u2026","New Group":"\u65B0\u5EFA\u5206\u7EC4","Group name":"\u5206\u7EC4\u540D\u79F0","Group By":"\u5206\u7EC4\u65B9\u5F0F","Sort By":"\u6392\u5E8F\u65B9\u5F0F","Sort Conversations":"\u6392\u5E8F\u5BF9\u8BDD","Custom Order":"\u81EA\u5B9A\u4E49\u6392\u5E8F","Manual Order":"\u624B\u52A8\u6392\u5E8F","Last Activity":"\u6309\u6700\u8FD1\u6D3B\u52A8","Last Updated":"\u6309\u6700\u540E\u66F4\u65B0","Last Prompt":"\u6309\u6700\u540E\u63D0\u95EE","Last 7 days":"\u6700\u8FD1 7 \u5929","Any time":"\u4E0D\u9650\u65F6\u95F4","Move to Group":"\u79FB\u81F3\u5206\u7EC4","Move to New Group":"\u79FB\u81F3\u65B0\u5206\u7EC4","Remove from Group":"\u79FB\u51FA\u5206\u7EC4","Rename Group":"\u91CD\u547D\u540D\u5206\u7EC4","Move Conversation Up":"\u4E0A\u79FB\u5BF9\u8BDD","Move Conversation Down":"\u4E0B\u79FB\u5BF9\u8BDD","Move Up":"\u4E0A\u79FB","Move Down":"\u4E0B\u79FB","Pin This Conversation":"\u7F6E\u9876\u6B64\u5BF9\u8BDD","Unpin This Conversation":"\u53D6\u6D88\u7F6E\u9876\u6B64\u5BF9\u8BDD","Pin / Unpin Conversation":"\u7F6E\u9876 / \u53D6\u6D88\u7F6E\u9876\u5BF9\u8BDD","Rename Conversation":"\u91CD\u547D\u540D\u5BF9\u8BDD","Rename This Conversation":"\u91CD\u547D\u540D\u6B64\u5BF9\u8BDD","Archive This Conversation":"\u5F52\u6863\u6B64\u5BF9\u8BDD","Delete Conversation":"\u5220\u9664\u5BF9\u8BDD","Conversation Archived":"\u5BF9\u8BDD\u5DF2\u5F52\u6863","Conversation Unarchived":"\u5BF9\u8BDD\u5DF2\u53D6\u6D88\u5F52\u6863","Conversation ID":"\u5BF9\u8BDD ID","Conversation Name":"\u5BF9\u8BDD\u540D\u79F0","Conversation name":"\u5BF9\u8BDD\u540D\u79F0","Conversation steps":"\u5BF9\u8BDD\u6B65\u9AA4","Copy Conversation ID":"\u590D\u5236\u5BF9\u8BDD ID","Copy Conversation Markdown":"\u590D\u5236\u5BF9\u8BDD\u4E3A Markdown","Conversation copied as Markdown to clipboard":"\u5DF2\u5C06\u5BF9\u8BDD\u590D\u5236\u4E3A Markdown","Mark All as Read":"\u5168\u90E8\u6807\u4E3A\u5DF2\u8BFB","Mark This Conversation as Read":"\u6807\u4E3A\u5DF2\u8BFB","Mark This Conversation as Unread":"\u6807\u4E3A\u672A\u8BFB",Unread:"\u672A\u8BFB",Inbox:"\u6536\u4EF6\u7BB1",Pinned:"\u5DF2\u7F6E\u9876","Pinned Actions":"\u7F6E\u9876\u64CD\u4F5C",Recent:"\u6700\u8FD1","Recent Files":"\u6700\u8FD1\u6587\u4EF6","Recent files":"\u6700\u8FD1\u6587\u4EF6",Fork:"\u521B\u5EFA\u5206\u652F\u5BF9\u8BDD","Fork conversation in this folder":"\u5728\u6B64\u76EE\u5F55\u5206\u53C9\u5BF9\u8BDD","Fork in New Workspace":"\u5728\u65B0\u5DE5\u4F5C\u533A\u4E2D\u5206\u53C9","Fork in Shared Workspace":"\u5728\u5171\u4EAB\u5DE5\u4F5C\u533A\u4E2D\u5206\u53C9","Side Question":"\u4FA7\u8FB9\u8FFD\u95EE","Side Questions":"\u4FA7\u8FB9\u8FFD\u95EE\u5217\u8868","New Side Question":"\u65B0\u5EFA\u4FA7\u8FB9\u8FFD\u95EE","Delete Side Question":"\u5220\u9664\u4FA7\u8FB9\u8FFD\u95EE","Side Question Selection":"\u9488\u5BF9\u9009\u4E2D\u5185\u5BB9\u8FFD\u95EE",Quote:"\u5F15\u7528","Quote Selection":"\u5F15\u7528\u9009\u4E2D\u5185\u5BB9","Add to Chat":"\u6DFB\u52A0\u5230\u5BF9\u8BDD","Add to Chat/Quote":"\u6DFB\u52A0\u5230\u5BF9\u8BDD / \u5F15\u7528","Add inline comment":"\u6DFB\u52A0\u884C\u5185\u6279\u6CE8","Add screenshot to conversation":"\u6DFB\u52A0\u622A\u56FE\u5230\u5BF9\u8BDD",Comment:"\u6279\u6CE8",Comments:"\u6279\u6CE8\u5217\u8868","Comment on Selection":"\u5BF9\u9009\u4E2D\u5185\u5BB9\u6279\u6CE8","Edit comment":"\u7F16\u8F91\u6279\u6CE8","Delete comment":"\u5220\u9664\u6279\u6CE8","Discard comment draft":"\u653E\u5F03\u6279\u6CE8\u8349\u7A3F","Resume comment draft":"\u7EE7\u7EED\u7F16\u8F91\u6279\u6CE8\u8349\u7A3F",Resolved:"\u5DF2\u89E3\u51B3","Copy Content":"\u590D\u5236\u5185\u5BB9","Copy Message":"\u590D\u5236\u6D88\u606F","Copy Path":"\u590D\u5236\u8DEF\u5F84","Copy File Path":"\u590D\u5236\u6587\u4EF6\u8DEF\u5F84","Copy File Name":"\u590D\u5236\u6587\u4EF6\u540D","Copy Link":"\u590D\u5236\u94FE\u63A5","Copy Link Address":"\u590D\u5236\u94FE\u63A5\u5730\u5740","Copy Image":"\u590D\u5236\u56FE\u7247","Copy Image Address":"\u590D\u5236\u56FE\u7247\u5730\u5740","Copy Config File Path":"\u590D\u5236\u914D\u7F6E\u6587\u4EF6\u8DEF\u5F84","Copy Trajectory ID":"\u590D\u5236\u8F68\u8FF9 ID","Copy command":"\u590D\u5236\u547D\u4EE4","Copy debug info":"\u590D\u5236\u8C03\u8BD5\u4FE1\u606F","Copy full URL to clipboard":"\u590D\u5236\u5B8C\u6574\u94FE\u63A5\u5230\u526A\u8D34\u677F",Cut:"\u526A\u5207",Paste:"\u7C98\u8D34","Select All":"\u5168\u9009",Undo:"\u64A4\u9500","Undo to Here":"\u64A4\u9500\u5230\u6B64\u5904","Confirm Undo":"\u786E\u8BA4\u64A4\u9500",Discard:"\u653E\u5F03","Discard unstaged changes":"\u653E\u5F03\u672A\u6682\u5B58\u66F4\u6539","Revert file changes":"\u8FD8\u539F\u6587\u4EF6\u66F4\u6539","Stage change":"\u6682\u5B58\u66F4\u6539","Unstage change":"\u53D6\u6D88\u6682\u5B58","Staged Changes":"\u5DF2\u6682\u5B58\u66F4\u6539","Include unstaged changes":"\u5305\u542B\u672A\u6682\u5B58\u66F4\u6539",Changes:"\u66F4\u6539","Files Changed":"\u5DF2\u53D8\u66F4\u6587\u4EF6","Modified Files":"\u5DF2\u4FEE\u6539\u6587\u4EF6",Branch:"\u5206\u652F","Branch Changes":"\u5206\u652F\u66F4\u6539",Commit:"\u63D0\u4EA4",Amend:"\u4FEE\u8865\u63D0\u4EA4",Push:"\u63A8\u9001","Pull Requests":"\u62C9\u53D6\u8BF7\u6C42 (PR)",Untracked:"\u672A\u8DDF\u8E2A","Untracked (Unstaged)":"\u672A\u8DDF\u8E2A\uFF08\u672A\u6682\u5B58\uFF09",Uncommitted:"\u672A\u63D0\u4EA4",Added:"\u5DF2\u65B0\u589E","Added (Staged)":"\u5DF2\u65B0\u589E\uFF08\u5DF2\u6682\u5B58\uFF09",Modified:"\u5DF2\u4FEE\u6539",Renamed:"\u5DF2\u91CD\u547D\u540D",Repo:"\u4ED3\u5E93",Repository:"\u4EE3\u7801\u4ED3\u5E93","Search branches":"\u641C\u7D22\u5206\u652F","Search Conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations...":"\u641C\u7D22\u5BF9\u8BDD\u2026","Search for conversations...":"\u641C\u7D22\u5386\u53F2\u5BF9\u8BDD\u2026","Search customizations...":"\u641C\u7D22\u81EA\u5B9A\u4E49\u9879\u2026","Search file contents...":"\u641C\u7D22\u6587\u4EF6\u5185\u5BB9\u2026","Search for commands...":"\u641C\u7D22\u547D\u4EE4\u2026","Search projects...":"\u641C\u7D22\u9879\u76EE\u2026","Search sites":"\u641C\u7D22\u7AD9\u70B9","Search sites...":"\u641C\u7D22\u7AD9\u70B9\u2026",Filter:"\u7B5B\u9009",Filters:"\u7B5B\u9009\u6761\u4EF6","Filter files...":"\u7B5B\u9009\u6587\u4EF6\u2026","Filter resources...":"\u7B5B\u9009\u8D44\u6E90\u2026","Filter rows...":"\u7B5B\u9009\u884C\u2026","Clear Search":"\u6E05\u7A7A\u641C\u7D22",Find:"\u67E5\u627E","Find in Conversation":"\u5728\u5BF9\u8BDD\u4E2D\u67E5\u627E","Find in Pane":"\u5728\u9762\u677F\u4E2D\u67E5\u627E","Find References":"\u67E5\u627E\u5F15\u7528","Next match":"\u4E0B\u4E00\u4E2A\u5339\u914D","Previous match":"\u4E0A\u4E00\u4E2A\u5339\u914D","Command Palette":"\u547D\u4EE4\u9762\u677F","Open Command Palette":"\u6253\u5F00\u547D\u4EE4\u9762\u677F","Open Settings":"\u6253\u5F00\u8BBE\u7F6E","Open Preferences":"\u6253\u5F00\u504F\u597D\u8BBE\u7F6E","Open Search":"\u6253\u5F00\u641C\u7D22","Open File":"\u6253\u5F00\u6587\u4EF6","Open File Search":"\u6253\u5F00\u6587\u4EF6\u641C\u7D22","Open Folder":"\u6253\u5F00\u6587\u4EF6\u5939","Open Folder (Interactive)":"\u6253\u5F00\u6587\u4EF6\u5939\uFF08\u4EA4\u4E92\u6A21\u5F0F\uFF09","Open Conversation Picker":"\u6253\u5F00\u5BF9\u8BDD\u9009\u62E9\u5668","Open Workspace Selector":"\u6253\u5F00\u5DE5\u4F5C\u533A\u9009\u62E9\u5668","Show in folder":"\u5728\u6587\u4EF6\u5939\u4E2D\u663E\u793A","Show Details":"\u663E\u793A\u8BE6\u60C5","Collapse All Folders":"\u6298\u53E0\u6240\u6709\u6587\u4EF6\u5939","Expand All Folders":"\u5C55\u5F00\u6240\u6709\u6587\u4EF6\u5939","Close Tab":"\u5173\u95ED\u6807\u7B7E\u9875","Close Other Tabs":"\u5173\u95ED\u5176\u4ED6\u6807\u7B7E\u9875","Close Tabs to the Left":"\u5173\u95ED\u5DE6\u4FA7\u6807\u7B7E\u9875","Close Tabs to the Right":"\u5173\u95ED\u53F3\u4FA7\u6807\u7B7E\u9875","Reopen Closed Tab":"\u91CD\u65B0\u6253\u5F00\u5DF2\u5173\u95ED\u6807\u7B7E\u9875","Close (Esc)":"\u5173\u95ED (Esc)",Split:"\u5206\u5C4F","Split Right":"\u5411\u53F3\u5206\u5C4F","Split Down":"\u5411\u4E0B\u5206\u5C4F","Split Terminal":"\u62C6\u5206\u7EC8\u7AEF","Split Conversation Horizontally":"\u6C34\u5E73\u62C6\u5206\u5BF9\u8BDD","Split Conversation Vertically":"\u5782\u76F4\u62C6\u5206\u5BF9\u8BDD","Equalize Split Panes":"\u5747\u5206\u5206\u5C4F\u5BBD\u5EA6","Remove from Split":"\u79FB\u51FA\u5206\u5C4F","New Terminal Tab":"\u65B0\u5EFA\u7EC8\u7AEF\u6807\u7B7E\u9875","Kill Terminal":"\u7EC8\u6B62\u7EC8\u7AEF","Toggle Sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle Side Panel":"\u5207\u6362\u53F3\u4FA7\u9762\u677F","Toggle Maximize Side Panel":"\u6700\u5927\u5316 / \u8FD8\u539F\u4FA7\u8FB9\u9762\u677F","Toggle Overview Panel":"\u5207\u6362\u6982\u89C8\u9762\u677F","Toggle Terminal":"\u5207\u6362\u7EC8\u7AEF","Toggle Word Wrap":"\u5207\u6362\u81EA\u52A8\u6362\u884C","Toggle Between Light/Dark Themes":"\u5207\u6362\u6D45\u8272 / \u6DF1\u8272\u4E3B\u9898","Toggle Model Selector":"\u5207\u6362\u6A21\u578B\u9009\u62E9\u5668","Toggle Project Selector":"\u5207\u6362\u9879\u76EE\u9009\u62E9\u5668","Toggle Environment Selector":"\u5207\u6362\u73AF\u5883\u9009\u62E9\u5668",Zoom:"\u7F29\u653E","Zoom In":"\u653E\u5927","Zoom Out":"\u7F29\u5C0F","Zoom in (+)":"\u653E\u5927 (+)","Zoom out (-)":"\u7F29\u5C0F (-)","Reset Zoom":"\u91CD\u7F6E\u7F29\u653E","Reset zoom (0)":"\u91CD\u7F6E\u7F29\u653E (0)",Maximize:"\u6700\u5927\u5316",Minimize:"\u6700\u5C0F\u5316","Keep Open":"\u4FDD\u6301\u6253\u5F00","Accept Step":"\u63A5\u53D7\u6B64\u6B65\u9AA4","Reject Step":"\u62D2\u7EDD\u6B64\u6B65\u9AA4",Accept:"\u63A5\u53D7","Proceed with Plan":"\u6309\u8BA1\u5212\u7EE7\u7EED\u6267\u884C","Cancel Generation":"\u53D6\u6D88\u751F\u6210","Cancel Sending Message":"\u53D6\u6D88\u53D1\u9001\u6D88\u606F","Cancel Task":"\u53D6\u6D88\u4EFB\u52A1","Cancel All Tasks":"\u53D6\u6D88\u5168\u90E8\u4EFB\u52A1","Interrupt Agent":"\u4E2D\u65AD\u667A\u80FD\u4F53","Stop Subagent":"\u505C\u6B62\u5B50\u4EE3\u7406","Stop subagent":"\u505C\u6B62\u5B50\u4EE3\u7406","Stop All Subagents":"\u505C\u6B62\u6240\u6709\u5B50\u4EE3\u7406","Stop this agent":"\u505C\u6B62\u6B64\u667A\u80FD\u4F53","Stop Editing":"\u505C\u6B62\u7F16\u8F91","Subagent ended":"\u5B50\u4EE3\u7406\u5DF2\u7ED3\u675F","Loading subagent...":"\u6B63\u5728\u52A0\u8F7D\u5B50\u4EE3\u7406\u2026",Compacting:"\u6B63\u5728\u538B\u7F29\u4E0A\u4E0B\u6587","Agent Edits":"\u667A\u80FD\u4F53\u7F16\u8F91","Agent terminated due to error":"\u667A\u80FD\u4F53\u56E0\u9519\u8BEF\u7EC8\u6B62","Main Agent":"\u4E3B\u667A\u80FD\u4F53","Good Response":"\u56DE\u590D\u6709\u5E2E\u52A9","Bad Response":"\u56DE\u590D\u4E0D\u6EE1\u610F","Action required":"\u9700\u8981\u4F60\u7684\u64CD\u4F5C","Needs Input":"\u7B49\u5F85\u8F93\u5165","Needs attention":"\u9700\u8981\u5173\u6CE8","Verification required":"\u9700\u8981\u9A8C\u8BC1","Complete verification":"\u5B8C\u6210\u9A8C\u8BC1",Ready:"\u5C31\u7EEA",Idle:"\u7A7A\u95F2",Working:"\u5904\u7406\u4E2D",Starting:"\u6B63\u5728\u542F\u52A8",Stalled:"\u5DF2\u505C\u6EDE",Stopped:"\u5DF2\u505C\u6B62",Online:"\u5728\u7EBF",Offline:"\u79BB\u7EBF",Active:"\u6D3B\u8DC3",Pending:"\u7B49\u5F85\u4E2D",Sent:"\u5DF2\u53D1\u9001",Failed:"\u5931\u8D25",Dismiss:"\u5FFD\u7565",Dismissed:"\u5DF2\u5FFD\u7565","Got it":"\u77E5\u9053\u4E86","Learn more":"\u4E86\u89E3\u66F4\u591A","Try again":"\u91CD\u8BD5",Reload:"\u91CD\u65B0\u52A0\u8F7D",Restore:"\u6062\u590D",Connect:"\u8FDE\u63A5",Disconnect:"\u65AD\u5F00\u8FDE\u63A5",Details:"\u8BE6\u60C5",More:"\u66F4\u591A","More actions":"\u66F4\u591A\u64CD\u4F5C",Actions:"\u64CD\u4F5C",Options:"\u9009\u9879",Navigation:"\u5BFC\u822A",View:"\u89C6\u56FE",Output:"\u8F93\u51FA",Logs:"\u65E5\u5FD7",Status:"\u72B6\u6001",Time:"\u65F6\u95F4","Time Zone":"\u65F6\u533A",Schedule:"\u5B9A\u65F6\u8BA1\u5212","Change schedule":"\u4FEE\u6539\u8BA1\u5212","On a schedule":"\u6309\u5B9A\u65F6\u8BA1\u5212","When something happens":"\u5F53\u4E8B\u4EF6\u53D1\u751F\u65F6","Every hour":"\u6BCF\u5C0F\u65F6","Every day":"\u6BCF\u5929","Every weekday":"\u6BCF\u4E2A\u5DE5\u4F5C\u65E5","Every week":"\u6BCF\u5468","Day of the week":"\u661F\u671F\u51E0","Day of the month":"\u6BCF\u6708\u51E0\u53F7","How often":"\u6267\u884C\u9891\u7387","Repeat unit":"\u91CD\u590D\u5355\u4F4D","Number of hours":"\u95F4\u9694\u5C0F\u65F6\u6570","New automation":"\u65B0\u5EFA\u81EA\u52A8\u5316","Capture Screenshot":"\u622A\u53D6\u5C4F\u5E55","Capture Console Logs":"\u6355\u83B7\u63A7\u5236\u53F0\u65E5\u5FD7","Download File":"\u4E0B\u8F7D\u6587\u4EF6","Download PDF":"\u4E0B\u8F7D PDF","Export as PDF":"\u5BFC\u51FA\u4E3A PDF","Upload Files":"\u4E0A\u4F20\u6587\u4EF6",Uploads:"\u4E0A\u4F20\u6587\u4EF6","No uploads":"\u6682\u65E0\u4E0A\u4F20",Documents:"\u6587\u6863","No documents":"\u6682\u65E0\u6587\u6863",Links:"\u94FE\u63A5","No links":"\u6682\u65E0\u94FE\u63A5",Artifacts:"\u4EA7\u7269\u6587\u6863",Artifact:"\u4EA7\u7269","Token Usage":"Token \u7528\u91CF",Usage:"\u7528\u91CF",Generations:"\u751F\u6210\u6B21\u6570",Task:"\u4EFB\u52A1",Goals:"\u76EE\u6807",Plan:"\u8BA1\u5212",Preview:"\u9884\u89C8",Share:"\u5206\u4EAB","Opens the New Conversation screen for this project":"\u4E3A\u6B64\u9879\u76EE\u6253\u5F00\u65B0\u5EFA\u5BF9\u8BDD\u754C\u9762","Edits the conversation title":"\u7F16\u8F91\u5F53\u524D\u5BF9\u8BDD\u6807\u9898","Configure the agent's visual theme and display preferences.":"\u914D\u7F6E\u667A\u80FD\u4F53\u7684\u89C6\u89C9\u4E3B\u9898\u4E0E\u754C\u9762\u663E\u793A\u504F\u597D\u3002","Configure agent execution, queued message delivery, and permissions.":"\u914D\u7F6E\u667A\u80FD\u4F53\u6267\u884C\u7B56\u7565\u3001\u6392\u961F\u6D88\u606F\u53D1\u9001\u65B9\u5F0F\u4E0E\u64CD\u4F5C\u6743\u9650\u3002","Configure built-in browser, link opening, and browser subagent preferences.":"\u914D\u7F6E\u5185\u7F6E\u6D4F\u89C8\u5668\u3001\u9ED8\u8BA4\u94FE\u63A5\u6253\u5F00\u65B9\u5F0F\u4E0E\u6D4F\u89C8\u5668\u5B50\u4EE3\u7406\u504F\u597D\u3002","Configure external tools via Model Context Protocol.":"\u901A\u8FC7\u6A21\u578B\u4E0A\u4E0B\u6587\u534F\u8BAE (MCP) \u914D\u7F6E\u5916\u90E8\u5DE5\u5177\u670D\u52A1\u3002","Configure hooks that run on agent lifecycle events.":"\u914D\u7F6E\u5728\u667A\u80FD\u4F53\u751F\u547D\u5468\u671F\u4E8B\u4EF6\u89E6\u53D1\u65F6\u8FD0\u884C\u7684\u94A9\u5B50\u811A\u672C\u3002","Configure workspace-specific permissions, resources, and customizations.":"\u914D\u7F6E\u5F53\u524D\u5DE5\u4F5C\u533A\u4E13\u5C5E\u6743\u9650\u3001\u8D44\u6E90\u4E0E\u81EA\u5B9A\u4E49\u8BBE\u7F6E\u3002","Configure the default width of markdown artifacts.":"\u8BBE\u7F6E Markdown \u4EA7\u7269\u6587\u6863\u7684\u9ED8\u8BA4\u9605\u8BFB\u5BBD\u5EA6\u3002","Configure the maximum width of the conversation panel.":"\u8BBE\u7F6E\u5BF9\u8BDD\u4E3B\u9762\u677F\u7684\u6700\u5927\u5185\u5BB9\u5BBD\u5EA6\u3002","Configure when follow-up messages are sent.":"\u914D\u7F6E\u5728\u667A\u80FD\u4F53\u8FD0\u884C\u671F\u95F4\u8FFD\u52A0\u53D1\u9001\u540E\u7EED\u6D88\u606F\u7684\u5904\u7406\u65B9\u5F0F\u3002","Configures how the agent tries to access files outside of its working folders.":"\u914D\u7F6E\u667A\u80FD\u4F53\u8BBF\u95EE\u5F53\u524D\u5DE5\u4F5C\u76EE\u5F55\u4E4B\u5916\u6587\u4EF6\u65F6\u7684\u6743\u9650\u7B56\u7565\u3002","Controls permissions for remote conversations.":"\u63A7\u5236\u4E91\u7AEF\u8FDC\u7A0B\u5BF9\u8BDD\u7684\u64CD\u4F5C\u6743\u9650\u3002","Controls the actions the agent can take.":"\u63A7\u5236\u667A\u80FD\u4F53\u53EF\u4EE5\u81EA\u4E3B\u6267\u884C\u7684\u64CD\u4F5C\u8303\u56F4\u3002","Controls whether terminal commands require your approval before running.":"\u63A7\u5236\u7EC8\u7AEF\u547D\u4EE4\u5728\u6267\u884C\u524D\u662F\u5426\u9700\u8981\u4F60\u7684\u624B\u52A8\u786E\u8BA4\u3002","Controls whether the agent can run custom JavaScript to automate complex browser actions.":"\u63A7\u5236\u667A\u80FD\u4F53\u662F\u5426\u53EF\u5728\u6D4F\u89C8\u5668\u4E2D\u6267\u884C\u81EA\u5B9A\u4E49 JavaScript \u4EE5\u81EA\u52A8\u5316\u590D\u6742\u64CD\u4F5C\u3002","Choose where links open by default when clicked.":"\u9009\u62E9\u70B9\u51FB\u94FE\u63A5\u65F6\u7684\u9ED8\u8BA4\u6253\u5F00\u4F4D\u7F6E\u3002","Choose where terminal sessions appear.":"\u9009\u62E9\u7EC8\u7AEF\u9762\u677F\u7684\u9ED8\u8BA4\u505C\u9760\u663E\u793A\u4F4D\u7F6E\u3002","Choose which key sends a message in the chat composer.":"\u9009\u62E9\u5728\u5BF9\u8BDD\u8F93\u5165\u6846\u4E2D\u7528\u4E8E\u53D1\u9001\u6D88\u606F\u7684\u6309\u952E\u3002","Choose how much detail is shown during a conversation.":"\u9009\u62E9\u5BF9\u8BDD\u8FC7\u7A0B\u4E2D\u5C55\u793A\u7684\u8BE6\u7EC6\u4FE1\u606F\u7A0B\u5EA6\u3002","Choose between non-colliding VS Code defaults or standalone Antigravity chords.":"\u5728\u65E0\u51B2\u7A81\u7684 VS Code \u9ED8\u8BA4\u5FEB\u6377\u952E\u6216\u72EC\u7ACB Antigravity \u7EC4\u5408\u952E\u4E4B\u95F4\u9009\u62E9\u3002","Clear history, cookies and site data from the built-in browser, or manage cookies for each site.":"\u6E05\u9664\u5185\u7F6E\u6D4F\u89C8\u5668\u7684\u5386\u53F2\u8BB0\u5F55\u3001Cookie \u4E0E\u7AD9\u70B9\u6570\u636E\uFF0C\u6216\u6309\u7AD9\u70B9\u5355\u72EC\u7BA1\u7406\u3002","Manage your plan, credentials, and general preferences.":"\u7BA1\u7406\u4F60\u7684\u8BA2\u9605\u8BA1\u5212\u3001\u8D26\u53F7\u51ED\u636E\u4E0E\u901A\u7528\u504F\u597D\u8BBE\u7F6E\u3002","Manage your model quota and credits.":"\u7BA1\u7406\u4F60\u7684\u6A21\u578B\u914D\u989D\u4E0E AI \u79EF\u5206\u4F59\u989D\u3002","Manage your notification preferences.":"\u7BA1\u7406\u684C\u9762\u901A\u77E5\u4E0E\u63D0\u793A\u97F3\u504F\u597D\u8BBE\u7F6E\u3002","Manage your keybinding scheme and customize shortcuts in VS Code.":"\u7BA1\u7406\u5FEB\u6377\u952E\u65B9\u6848\u5E76\u5728 VS Code \u4E2D\u81EA\u5B9A\u4E49\u952E\u4F4D\u3002","Manage fine-grained permissions for GitHub.":"\u7BA1\u7406 GitHub \u7EC6\u7C92\u5EA6\u4ED3\u5E93\u4E0E\u64CD\u4F5C\u6743\u9650\u3002","Manage and delete your data anytime":"\u968F\u65F6\u7BA1\u7406\u548C\u5220\u9664\u4F60\u7684\u672C\u5730\u6216\u4E91\u7AEF\u6570\u636E","Keep the app accessible from the menu bar and running in the background when all windows are closed.":"\u5173\u95ED\u6240\u6709\u7A97\u53E3\u540E\u4ECD\u5E38\u9A7B\u83DC\u5355\u680F\u5E76\u5728\u540E\u53F0\u4FDD\u6301\u8FD0\u884C\u3002","Prevent the computer from sleeping while the app is running.":"\u5E94\u7528\u8FD0\u884C\u671F\u95F4\u963B\u6B62\u7535\u8111\u81EA\u52A8\u8FDB\u5165\u4F11\u7720\u72B6\u6001\u3002","Optimize the interface and terminal output for screen readers.":"\u9488\u5BF9\u5C4F\u5E55\u9605\u8BFB\u5668\u4F18\u5316\u754C\u9762\u5143\u7D20\u4E0E\u7EC8\u7AEF\u8F93\u51FA\u3002","Replace the default browser right-click menu with quick actions.":"\u4F7F\u7528\u5FEB\u6377\u64CD\u4F5C\u83DC\u5355\u66FF\u4EE3\u9ED8\u8BA4\u6D4F\u89C8\u5668\u53F3\u952E\u83DC\u5355\u3002","Restricts agent tools to a secure, isolated local sandbox.":"\u5C06\u667A\u80FD\u4F53\u5DE5\u5177\u9650\u5236\u5728\u5B89\u5168\u9694\u79BB\u7684\u672C\u5730\u6C99\u76D2\u5185\u8FD0\u884C\u3002","Run terminal commands with sandbox restrictions.":"\u5728\u6C99\u76D2\u9694\u79BB\u9650\u5236\u4E0B\u8FD0\u884C\u7EC8\u7AEF\u547D\u4EE4\u3002","Send messages with the keyboard's Enter key instead of starting a new line.":"\u6309\u4E0B Enter \u952E\u76F4\u63A5\u53D1\u9001\u6D88\u606F\uFF0C\u800C\u4E0D\u662F\u6362\u884C\u3002","Press Enter to send, Shift+Enter for a new line.":"\u6309 Enter \u53D1\u9001\uFF0C\u6309 Shift+Enter \u6362\u884C\u3002","Enter always submits. This adds a second shortcut.":"Enter \u59CB\u7EC8\u53D1\u9001\uFF0C\u6B64\u9879\u53EF\u989D\u5916\u914D\u7F6E\u7B2C\u4E8C\u4E2A\u53D1\u9001\u5FEB\u6377\u952E\u3002","Interrupt the agent and send immediately.":"\u7ACB\u5373\u4E2D\u65AD\u667A\u80FD\u4F53\u5F53\u524D\u8F6E\u6B21\u5E76\u53D1\u9001\u65B0\u6D88\u606F\u3002","Queue until after the current turn.":"\u5C06\u6D88\u606F\u52A0\u5165\u961F\u5217\uFF0C\u7B49\u5F85\u5F53\u524D\u8F6E\u6B21\u7ED3\u675F\u540E\u81EA\u52A8\u53D1\u9001\u3002","Ask before sensitive operations.":"\u6267\u884C\u654F\u611F\u64CD\u4F5C\u524D\u5148\u8BE2\u95EE\u786E\u8BA4\u3002","Automatically decide if commands run.":"\u667A\u80FD\u5224\u65AD\u547D\u4EE4\u98CE\u9669\u5E76\u81EA\u52A8\u51B3\u5B9A\u662F\u5426\u76F4\u63A5\u6267\u884C\u3002","Every command requires approval.":"\u6BCF\u6761\u547D\u4EE4\u6267\u884C\u524D\u90FD\u5FC5\u987B\u7ECF\u8FC7\u4F60\u7684\u624B\u52A8\u6279\u51C6\u3002","Run all commands without restrictions.":"\u65E0\u9650\u5236\u81EA\u52A8\u6267\u884C\u5168\u90E8\u547D\u4EE4\u3002","Block all browser JavaScript execution.":"\u963B\u6B62\u6240\u6709\u6D4F\u89C8\u5668 JavaScript \u811A\u672C\u6267\u884C\u3002","Prompt for approval before running browser scripts.":"\u8FD0\u884C\u6D4F\u89C8\u5668\u811A\u672C\u524D\u5F39\u7A97\u8BF7\u6C42\u786E\u8BA4\u3002","Allow full browser script execution without prompting.":"\u65E0\u9700\u786E\u8BA4\u76F4\u63A5\u5141\u8BB8\u6267\u884C\u6D4F\u89C8\u5668\u811A\u672C\u3002","Play a sound when your action is needed or the agent finishes.":"\u5F53\u9700\u8981\u4F60\u7684\u786E\u8BA4\u6216\u667A\u80FD\u4F53\u5B8C\u6210\u4EFB\u52A1\u65F6\u64AD\u653E\u63D0\u793A\u97F3\u3002","Show system notifications when your action is needed or the agent finishes.":"\u5F53\u9700\u8981\u4F60\u7684\u786E\u8BA4\u6216\u667A\u80FD\u4F53\u5B8C\u6210\u4EFB\u52A1\u65F6\u63A8\u9001\u7CFB\u7EDF\u901A\u77E5\u3002","Set the volume of agent sounds.":"\u8C03\u8282\u667A\u80FD\u4F53\u63D0\u793A\u97F3\u7684\u97F3\u91CF\u5927\u5C0F\u3002","Input device for voice mode and dictation.":"\u9009\u62E9\u8BED\u97F3\u6A21\u5F0F\u4E0E\u8BED\u97F3\u542C\u5199\u4F7F\u7528\u7684\u9EA6\u514B\u98CE\u8F93\u5165\u8BBE\u5907\u3002","A shell setup script run before every command the agent executes.":"\u667A\u80FD\u4F53\u6BCF\u6B21\u6267\u884C\u7EC8\u7AEF\u547D\u4EE4\u524D\u81EA\u52A8\u8FD0\u884C\u7684 Shell \u521D\u59CB\u5316\u811A\u672C\u3002","Allow/deny agent browser actuation access to specific URLs.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5BF9\u7279\u5B9A\u7F51\u5740\u6267\u884C\u6D4F\u89C8\u5668\u81EA\u52A8\u5316\u64CD\u4F5C\u3002","Allow/deny agent browser file downloads from specific sites.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u4ECE\u7279\u5B9A\u7F51\u7AD9\u4E0B\u8F7D\u6587\u4EF6\u3002","Allow/deny agent command execution outside the sandbox.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5728\u6C99\u76D2\u5916\u6267\u884C\u547D\u4EE4\u3002","Allow/deny agent read access to specific URLs or domains.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u8BFB\u53D6\u7279\u5B9A\u7F51\u5740\u6216\u57DF\u540D\u5185\u5BB9\u3002","Allow/deny agent read access to specific files or directories.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u8BFB\u53D6\u7279\u5B9A\u6587\u4EF6\u6216\u76EE\u5F55\u3002","Allow/deny agent write access to specific files or directories.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5199\u5165\u7279\u5B9A\u6587\u4EF6\u6216\u76EE\u5F55\u3002","Allow/deny specific terminal commands.":"\u5141\u8BB8\u6216\u7981\u6B62\u7279\u5B9A\u7684\u7EC8\u7AEF\u547D\u4EE4\u3002","Configure allowed and denied URLs for reading.":"\u914D\u7F6E\u5141\u8BB8\u548C\u7981\u6B62\u8BFB\u53D6\u7684\u7F51\u5740\u89C4\u5219\u3002","Configure allowed and denied paths for file reads and writes.":"\u914D\u7F6E\u5141\u8BB8\u548C\u7981\u6B62\u8BFB\u5199\u7684\u6587\u4EF6\u8DEF\u5F84\u89C4\u5219\u3002","Configure allowed commands outside the sandbox.":"\u914D\u7F6E\u5141\u8BB8\u5728\u6C99\u76D2\u5916\u8FD0\u884C\u7684\u547D\u4EE4\u89C4\u5219\u3002","Configure allowed terminal commands.":"\u914D\u7F6E\u5141\u8BB8\u81EA\u52A8\u8FD0\u884C\u7684\u7EC8\u7AEF\u547D\u4EE4\u5217\u8868\u3002","Configure GitHub access policies.":"\u914D\u7F6E GitHub \u4ED3\u5E93\u8BBF\u95EE\u6743\u9650\u7B56\u7565\u3002","Configure what the agent can do in local and remote conversations.":"\u914D\u7F6E\u667A\u80FD\u4F53\u5728\u672C\u5730\u4E0E\u8FDC\u7A0B\u5BF9\u8BDD\u4E2D\u53EF\u6267\u884C\u7684\u64CD\u4F5C\u6743\u9650\u3002","Configure global allowed and denied resource permissions.":"\u914D\u7F6E\u5168\u5C40\u5141\u8BB8\u548C\u7981\u6B62\u7684\u8D44\u6E90\u8BBF\u95EE\u6743\u9650\u3002","Which workspace the New Conversation button and keyboard shortcut start you in.":"\u8BBE\u7F6E\u70B9\u51FB\u65B0\u5EFA\u5BF9\u8BDD\u6309\u94AE\u6216\u5FEB\u6377\u952E\u65F6\u9ED8\u8BA4\u8FDB\u5165\u7684\u5DE5\u4F5C\u533A\u6A21\u5F0F\u3002","Include default customizations, such as default skills.":"\u5305\u542B\u5B98\u65B9\u9ED8\u8BA4\u7684\u81EA\u5B9A\u4E49\u9879\u4E0E\u5185\u7F6E\u6280\u80FD\u3002","When enabled, the agent will include default customizations, including default skills.":"\u542F\u7528\u540E\uFF0C\u667A\u80FD\u4F53\u5C06\u81EA\u52A8\u52A0\u8F7D\u5185\u7F6E\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u9879\u4E0E\u9ED8\u8BA4\u6280\u80FD\u3002","Developer-only tools. These settings do not affect other users.":"\u4EC5\u4F9B\u5F00\u53D1\u8005\u8C03\u8BD5\u4F7F\u7528\u7684\u5DE5\u5177\uFF0C\u4E0D\u4F1A\u5F71\u54CD\u666E\u901A\u7528\u6237\u3002","Work with local agents from another device.":"\u901A\u8FC7\u5176\u4ED6\u8BBE\u5907\u8FDC\u7A0B\u534F\u4F5C\u63A7\u5236\u672C\u673A\u667A\u80FD\u4F53\u3002","Background tasks and terminals agents left running, across all conversations.":"\u8DE8\u5168\u90E8\u5BF9\u8BDD\u67E5\u770B\u667A\u80FD\u4F53\u4ECD\u5728\u540E\u53F0\u8FD0\u884C\u7684\u4EFB\u52A1\u4E0E\u7EC8\u7AEF\u3002","External tools the agent can call via Model Context Protocol.":"\u667A\u80FD\u4F53\u53EF\u901A\u8FC7 MCP \u534F\u8BAE\u8C03\u7528\u7684\u5916\u90E8\u5DE5\u5177\u670D\u52A1\u3002","Files modified by the agent in this conversation":"\u667A\u80FD\u4F53\u5728\u672C\u5BF9\u8BDD\u4E2D\u4FEE\u6539\u8FC7\u7684\u6587\u4EF6\u5217\u8868","Only stored on your machine.":"\u4EC5\u4FDD\u5B58\u5728\u4F60\u7684\u672C\u673A\u8BBE\u5907\u4E2D\u3002","Carries out the plan: searches, edits, builds, and tests. Pick a faster, cheaper model.":"\u8D1F\u8D23\u6267\u884C\u5177\u4F53\u8BA1\u5212\uFF08\u68C0\u7D22\u3001\u7F16\u8F91\u3001\u6784\u5EFA\u4E0E\u6D4B\u8BD5\uFF09\uFF0C\u5EFA\u8BAE\u9009\u62E9\u66F4\u5FEB\u3001\u6210\u672C\u66F4\u4F4E\u7684\u6A21\u578B\u3002","The conversation was compacted while generating this response.":"\u751F\u6210\u6B64\u56DE\u590D\u671F\u95F4\u5DF2\u81EA\u52A8\u538B\u7F29\u5BF9\u8BDD\u4E0A\u4E0B\u6587\u3002","Knowledge Work":"\u77E5\u8BC6\u5DE5\u4F5C","Simplified interface for research, writing, and everyday tasks.":"\u9762\u5411\u7814\u7A76\u3001\u5199\u4F5C\u4E0E\u65E5\u5E38\u4EFB\u52A1\u7684\u7B80\u6D01\u754C\u9762\u3002","Software Engineering":"\u8F6F\u4EF6\u5DE5\u7A0B","Full interface for coding, developer tools, and managing agents.":"\u9762\u5411\u7F16\u7801\u3001\u5F00\u53D1\u8005\u5DE5\u5177\u4E0E\u7BA1\u7406\u667A\u80FD\u4F53\u7684\u5B8C\u6574\u754C\u9762\u3002","Keyboard shortcuts":"\u952E\u76D8\u5FEB\u6377\u952E","Voice mode":"\u8BED\u97F3\u6A21\u5F0F","The voice used in Voice mode. Powered by Gemini Live.":"\u8BED\u97F3\u6A21\u5F0F\u6240\u4F7F\u7528\u7684\u97F3\u8272\uFF0C\u7531 Gemini Live \u9A71\u52A8\u3002","The voice used in Voice mode.":"\u8BED\u97F3\u6A21\u5F0F\u6240\u4F7F\u7528\u7684\u97F3\u8272\u3002","Powered by Gemini Live.":"\u7531 Gemini Live \u9A71\u52A8\u3002","Not set":"\u672A\u8BBE\u7F6E",Change:"\u66F4\u6539","Change...":"\u66F4\u6539\u2026","Show All":"\u663E\u793A\u5168\u90E8","Show Less":"\u6536\u8D77\u5217\u8868","Not in Project":"\u672A\u5F52\u5C5E\u9879\u76EE",Conversations:"\u5BF9\u8BDD","Give Feedback":"\u63D0\u4EA4\u53CD\u9988","Manage Antigravity app settings.":"\u7BA1\u7406 Antigravity \u5E94\u7528\u8BBE\u7F6E\u3002","Notification settings":"\u901A\u77E5\u8BBE\u7F6E","To modify notification settings, open your operating system's system preferences.":"\u82E5\u8981\u4FEE\u6539\u901A\u77E5\u8BBE\u7F6E\uFF0C\u8BF7\u6253\u5F00\u64CD\u4F5C\u7CFB\u7EDF\u7684\u7CFB\u7EDF\u504F\u597D\u8BBE\u7F6E\u3002","Open System Preferences":"\u6253\u5F00\u7CFB\u7EDF\u504F\u597D\u8BBE\u7F6E","Open System Settings":"\u6253\u5F00\u7CFB\u7EDF\u8BBE\u7F6E",Version:"\u7248\u672C","Keyboard shortcuts for quick navigation and control.":"\u7528\u4E8E\u5FEB\u901F\u5BFC\u822A\u4E0E\u64CD\u4F5C\u7684\u952E\u76D8\u5FEB\u6377\u952E\u3002","Search shortcuts...":"\u641C\u7D22\u5FEB\u6377\u952E\u2026","Select Previous Conversation":"\u5207\u6362\u5230\u4E0A\u4E00\u4E2A\u5BF9\u8BDD","Select Next Conversation":"\u5207\u6362\u5230\u4E0B\u4E00\u4E2A\u5BF9\u8BDD","Select Previous Tab":"\u5207\u6362\u5230\u4E0A\u4E00\u4E2A\u6807\u7B7E\u9875","Select Next Tab":"\u5207\u6362\u5230\u4E0B\u4E00\u4E2A\u6807\u7B7E\u9875","Previous Conversation":"\u4E0A\u4E00\u4E2A\u5BF9\u8BDD","Next Conversation":"\u4E0B\u4E00\u4E2A\u5BF9\u8BDD","Previous Tab":"\u4E0A\u4E00\u4E2A\u6807\u7B7E\u9875","Next Tab":"\u4E0B\u4E00\u4E2A\u6807\u7B7E\u9875","Focus Chat Input":"\u805A\u7126\u5BF9\u8BDD\u8F93\u5165\u6846","Focus Message Input":"\u805A\u7126\u6D88\u606F\u8F93\u5165\u6846","Focus Editor":"\u805A\u7126\u7F16\u8F91\u5668","Focus Terminal":"\u805A\u7126\u7EC8\u7AEF","Focus Sidebar":"\u805A\u7126\u4FA7\u8FB9\u680F","Toggle Left Sidebar":"\u5207\u6362\u5DE6\u4FA7\u8FB9\u680F","Toggle Right Sidebar":"\u5207\u6362\u53F3\u4FA7\u8FB9\u680F","Toggle Bottom Panel":"\u5207\u6362\u5E95\u90E8\u9762\u677F","Toggle Full Screen":"\u5207\u6362\u5168\u5C4F","Toggle Fullscreen":"\u5207\u6362\u5168\u5C4F","Toggle Developer Tools":"\u5207\u6362\u5F00\u53D1\u8005\u5DE5\u5177","Open Shortcuts":"\u6253\u5F00\u5FEB\u6377\u952E\u8BBE\u7F6E","Open Inbox":"\u6253\u5F00\u6536\u4EF6\u7BB1","Open Projects":"\u6253\u5F00\u9879\u76EE\u5217\u8868","Open Plugins":"\u6253\u5F00\u63D2\u4EF6\u7BA1\u7406","Open Automations":"\u6253\u5F00\u81EA\u52A8\u5316","Close Window":"\u5173\u95ED\u7A97\u53E3","Close All Tabs":"\u5173\u95ED\u5168\u90E8\u6807\u7B7E\u9875","Reload Window":"\u91CD\u65B0\u52A0\u8F7D\u7A97\u53E3","Copy Last Response":"\u590D\u5236\u6700\u540E\u4E00\u6761\u56DE\u590D","Regenerate Response":"\u91CD\u65B0\u751F\u6210\u56DE\u590D","Stop Agent":"\u505C\u6B62\u667A\u80FD\u4F53","Stop Generation":"\u505C\u6B62\u751F\u6210","Reset all shortcuts":"\u91CD\u7F6E\u5168\u90E8\u5FEB\u6377\u952E","Reset to defaults":"\u6062\u590D\u9ED8\u8BA4\u8BBE\u7F6E","Clear shortcut":"\u6E05\u9664\u5FEB\u6377\u952E","Record shortcut":"\u5F55\u5236\u5FEB\u6377\u952E","Press keys...":"\u8BF7\u6309\u4E0B\u5FEB\u6377\u952E\u2026","No shortcuts found":"\u672A\u627E\u5230\u5339\u914D\u7684\u5FEB\u6377\u952E","No matching shortcuts":"\u672A\u627E\u5230\u5339\u914D\u7684\u5FEB\u6377\u952E",Editing:"\u7F16\u8F91",Panels:"\u9762\u677F",Tabs:"\u6807\u7B7E\u9875",Window:"\u7A97\u53E3","Models & Usage":"\u6A21\u578B\u4E0E\u7528\u91CF","Your plan:":"\u5F53\u524D\u8BA2\u9605\u65B9\u6848\uFF1A","You are subscribed to the best Google AI plan.":"\u4F60\u5DF2\u8BA2\u9605\u6700\u9AD8\u7EA7\u522B\u7684 Google AI \u65B9\u6848\u3002","Upgrade plan":"\u5347\u7EA7\u65B9\u6848","Manage plan":"\u7BA1\u7406\u8BA2\u9605\u65B9\u6848","Manage subscription":"\u7BA1\u7406\u8BA2\u9605","When toggled on, Antigravity will use your AI credits to fulfill model requests once you're out of model quota. Antigravity will always use your model quota first before using AI credits.":"\u5F00\u542F\u540E\uFF0C\u5F53\u6A21\u578B\u914D\u989D\u8017\u5C3D\u65F6\uFF0CAntigravity \u5C06\u4F7F\u7528\u4F60\u7684 AI \u79EF\u5206\u7EE7\u7EED\u5904\u7406\u6A21\u578B\u8BF7\u6C42\u3002\u7CFB\u7EDF\u59CB\u7EC8\u4F18\u5148\u6D88\u8017\u6A21\u578B\u914D\u989D\uFF0C\u518D\u4F7F\u7528 AI \u79EF\u5206\u3002","Choose the models Orchestrator uses. A larger, smarter orchestrator model with a faster, cheaper executor gives high quality for fewer tokens.":"\u9009\u62E9\u7F16\u6392\u5668\u4F7F\u7528\u7684\u6A21\u578B\u7EC4\u5408\u3002\u4F7F\u7528\u66F4\u5F3A\u5927\u7684\u7F16\u6392\u4E3B\u6A21\u578B\u642D\u914D\u66F4\u5FEB\u3001\u66F4\u4F4E\u6210\u672C\u7684\u6267\u884C\u5B50\u6A21\u578B\uFF0C\u80FD\u4EE5\u66F4\u5C11 Token \u83B7\u5F97\u9AD8\u8D28\u91CF\u8F93\u51FA\u3002","Plans the work, makes design decisions, and reviews the result. Pick a top-tier model. You can also pick one per conversation from the Orchestrator row in the model menu.":"\u8D1F\u8D23\u89C4\u5212\u4EFB\u52A1\u3001\u5236\u5B9A\u8BBE\u8BA1\u51B3\u7B56\u5E76\u5BA1\u6838\u7ED3\u679C\uFF0C\u5EFA\u8BAE\u9009\u62E9\u9876\u7EA7\u6A21\u578B\u3002\u4F60\u4E5F\u53EF\u4EE5\u5728\u6A21\u578B\u83DC\u5355\u7684\u7F16\u6392\u5668\u4E00\u680F\u4E2D\u6309\u5BF9\u8BDD\u5355\u72EC\u6307\u5B9A\u3002","Gemini Models":"Gemini \u6A21\u578B","Claude Models":"Claude \u6A21\u578B","Partner Models":"\u5408\u4F5C\u6A21\u578B","Other Models":"\u5176\u4ED6\u6A21\u578B","Third-Party Models":"\u7B2C\u4E09\u65B9\u6A21\u578B","Model Quotas":"\u6A21\u578B\u914D\u989D","Weekly Limit Remaining":"\u6BCF\u5468\u5269\u4F59\u914D\u989D","Five Hour Limit Remaining":"5 \u5C0F\u65F6\u5269\u4F59\u914D\u989D","5-Hour Limit Remaining":"5 \u5C0F\u65F6\u5269\u4F59\u914D\u989D","Daily Limit Remaining":"\u6BCF\u65E5\u5269\u4F59\u914D\u989D","Monthly Limit Remaining":"\u6BCF\u6708\u5269\u4F59\u914D\u989D","You have used some of your weekly limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5B8C\u5168\u91CD\u7F6E\u5012\u8BA1\u65F6\uFF1A","You have used some of your 5-hour limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5B8C\u5168\u91CD\u7F6E\u5012\u8BA1\u65F6\uFF1A","You have used some of your five-hour limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5B8C\u5168\u91CD\u7F6E\u5012\u8BA1\u65F6\uFF1A","You have used all of your weekly limit, it will fully refresh in":"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5B8C\u5168\u91CD\u7F6E\u5012\u8BA1\u65F6\uFF1A","You have used all of your 5-hour limit, it will fully refresh in":"\u4F60\u7684 5 \u5C0F\u65F6\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5B8C\u5168\u91CD\u7F6E\u5012\u8BA1\u65F6\uFF1A","You haven't used any of your weekly limit.":"\u4F60\u5C1A\u672A\u4F7F\u7528\u6BCF\u5468\u914D\u989D\u3002","You haven't used any of your 5-hour limit.":"\u4F60\u5C1A\u672A\u4F7F\u7528 5 \u5C0F\u65F6\u914D\u989D\u3002","Folder where files downloaded in the built-in browser are saved.":"\u5185\u7F6E\u6D4F\u89C8\u5668\u4E0B\u8F7D\u6587\u4EF6\u7684\u9ED8\u8BA4\u4FDD\u5B58\u76EE\u5F55\u3002","Clear visited URLs and autocomplete suggestions from the built-in browser.":"\u6E05\u9664\u5185\u7F6E\u6D4F\u89C8\u5668\u4E2D\u5DF2\u8BBF\u95EE\u7684\u7F51\u5740\u8BB0\u5F55\u4E0E\u81EA\u52A8\u8865\u5168\u5EFA\u8BAE\u3002","Configure allowed and denied URLs for the browser subagent. It runs in the built-in browser, so no separate browser install is needed.":"\u914D\u7F6E\u6D4F\u89C8\u5668\u5B50\u4EE3\u7406\u5141\u8BB8\u548C\u7981\u6B62\u8BBF\u95EE\u7684\u7F51\u5740\u89C4\u5219\u3002\u5B83\u5728\u5185\u7F6E\u6D4F\u89C8\u5668\u4E2D\u8FD0\u884C\uFF0C\u65E0\u9700\u989D\u5916\u5B89\u88C5\u72EC\u7ACB\u6D4F\u89C8\u5668\u3002","Settings for conversations outside of projects.":"\u4E0D\u5C5E\u4E8E\u4EFB\u4F55\u9879\u76EE\u7684\u72EC\u7ACB\u5BF9\u8BDD\u8BBE\u7F6E\u3002","Settings for conversations in this project.":"\u6B64\u9879\u76EE\u5185\u5BF9\u8BDD\u7684\u4E13\u5C5E\u8BBE\u7F6E\u3002","The breakdown below shows token usage from customizations like rules, skills, and MCP. If a budget is exceeded, large rules are demoted to path pointers and large customizations are excluded automatically.":"\u4E0B\u65B9\u660E\u7EC6\u5C55\u793A\u4E86\u89C4\u5219\u3001\u6280\u80FD\u4E0E MCP \u7B49\u81EA\u5B9A\u4E49\u9879\u7684 Token \u5360\u7528\u3002\u82E5\u8D85\u51FA\u9884\u7B97\uFF0C\u8F83\u5927\u7684\u89C4\u5219\u4F1A\u964D\u7EA7\u4E3A\u8DEF\u5F84\u5F15\u7528\uFF0C\u8F83\u5927\u7684\u81EA\u5B9A\u4E49\u9879\u5C06\u88AB\u81EA\u52A8\u6392\u9664\u3002","Other Customizations":"\u5176\u4ED6\u81EA\u5B9A\u4E49\u9879","Mcp Tools":"MCP \u5DE5\u5177","Show breakdowns":"\u67E5\u770B\u660E\u7EC6","Hide breakdowns":"\u6536\u8D77\u660E\u7EC6",Global:"\u5168\u5C40","Built-in":"\u5185\u7F6E","Plugin:":"\u63D2\u4EF6\uFF1A","No rules":"\u6682\u65E0\u89C4\u5219","No skills":"\u6682\u65E0\u6280\u80FD","No subagents":"\u6682\u65E0\u5B50\u4EE3\u7406","No MCP servers":"\u6682\u65E0 MCP \u670D\u52A1","No hooks":"\u6682\u65E0\u94A9\u5B50"},ro={Account:"\u5E33\u865F",Accounts:"\u5E33\u865F\u7BA1\u7406",Accessibility:"\u7121\u969C\u7919\u5B58\u53D6","Advanced Settings":"\u9032\u968E\u8A2D\u5B9A",Application:"\u61C9\u7528\u7A0B\u5F0F","Announcements and tips":"\u516C\u544A\u8207\u4F7F\u7528\u63D0\u793A","App version":"\u61C9\u7528\u7248\u672C","App update required":"\u9700\u8981\u66F4\u65B0\u61C9\u7528","Automatic check for updates":"\u81EA\u52D5\u6AA2\u67E5\u66F4\u65B0","Check for Updates":"\u6AA2\u67E5\u66F4\u65B0","Update Available":"\u767C\u73FE\u65B0\u7248\u672C",Updating:"\u6B63\u5728\u66F4\u65B0",Chat:"\u5C0D\u8A71","Chat Layout":"\u5C0D\u8A71\u7248\u9762","Interface Layout":"\u4ECB\u9762\u7248\u9762",Display:"\u986F\u793A","Input Box":"\u8F38\u5165\u6846",Browser:"\u700F\u89BD\u5668","Built-in Browser":"\u5167\u5EFA\u700F\u89BD\u5668","Browser Subagent":"\u700F\u89BD\u5668\u5B50\u4EE3\u7406","Browser Use":"\u700F\u89BD\u5668\u4F7F\u7528","Browser actions":"\u700F\u89BD\u5668\u64CD\u4F5C","Browser actuation rules":"\u700F\u89BD\u5668\u81EA\u52D5\u5316\u898F\u5247","Browser Actuation Permissions":"\u700F\u89BD\u5668\u64CD\u4F5C\u6B0A\u9650","Browser downloads":"\u700F\u89BD\u5668\u4E0B\u8F09","Browser JavaScript execution policy":"\u700F\u89BD\u5668 JavaScript \u57F7\u884C\u539F\u5247","Browsing data":"\u700F\u89BD\u8CC7\u6599","Browsing history":"\u700F\u89BD\u7D00\u9304","Clear Browsing Data?":"\u6E05\u9664\u700F\u89BD\u8CC7\u6599\uFF1F","Cookies and site data":"Cookie \u8207\u7DB2\u7AD9\u8CC7\u6599","Cookies by Site":"\u4F9D\u7DB2\u7AD9\u7BA1\u7406 Cookie","Download location":"\u4E0B\u8F09\u5132\u5B58\u4F4D\u7F6E",Downloads:"\u4E0B\u8F09","Embedded web preview":"\u5167\u5D4C\u7DB2\u9801\u9810\u89BD","Enable browser agent":"\u555F\u7528\u700F\u89BD\u5668\u4EE3\u7406","Open links in":"\u9023\u7D50\u9810\u8A2D\u958B\u555F\u65B9\u5F0F","Open in Built-in Browser":"\u65BC\u5167\u5EFA\u700F\u89BD\u5668\u958B\u555F","Open in External Browser":"\u65BC\u5916\u90E8\u700F\u89BD\u5668\u958B\u555F","Open in external browser":"\u65BC\u5916\u90E8\u700F\u89BD\u5668\u958B\u555F","Open in New Tab":"\u65BC\u65B0\u5206\u9801\u958B\u555F","Open in new tab":"\u65BC\u65B0\u5206\u9801\u958B\u555F","Open in New Window":"\u65BC\u65B0\u8996\u7A97\u958B\u555F","Open in Side Panel":"\u65BC\u5074\u908A\u9762\u677F\u958B\u555F","Open in side pane":"\u65BC\u5074\u908A\u6B04\u958B\u555F","Open in Tab":"\u65BC\u5206\u9801\u958B\u555F","Open in tab":"\u65BC\u5206\u9801\u958B\u555F","Open in full conversation":"\u65BC\u5B8C\u6574\u5C0D\u8A71\u958B\u555F","Open side-by-side view":"\u958B\u555F\u4E26\u6392\u5206\u5272\u6AA2\u8996","Open on phone":"\u65BC\u624B\u6A5F\u958B\u555F","Open on another device":"\u65BC\u5176\u4ED6\u88DD\u7F6E\u958B\u555F","Open with":"\u958B\u555F\u65B9\u5F0F","Open In":"\u958B\u555F\u4F4D\u7F6E","External Browser":"\u5916\u90E8\u700F\u89BD\u5668","New Tab":"\u65B0\u5206\u9801","New Window":"\u65B0\u8996\u7A97","Side Panel":"\u5074\u908A\u9762\u677F","Side Panel Preview":"\u5074\u908A\u6B04\u9810\u89BD","Bottom Panel":"\u5E95\u90E8\u9762\u677F","Light Theme":"\u6DFA\u8272\u4E3B\u984C","Dark Theme":"\u6DF1\u8272\u4E3B\u984C","System default":"\u8DDF\u96A8\u7CFB\u7D71\u9810\u8A2D","System default app":"\u7CFB\u7D71\u9810\u8A2D\u61C9\u7528\u7A0B\u5F0F",Themes:"\u4F48\u666F\u4E3B\u984C",Accent:"\u5F37\u8ABF\u8272",Contrast:"\u5C0D\u6BD4\u5EA6",Font:"\u5B57\u578B","Font size":"\u5B57\u578B\u5927\u5C0F","Font Size":"\u5B57\u578B\u5927\u5C0F","Font Name":"\u5B57\u578B\u540D\u7A31","Conversation width":"\u5C0D\u8A71\u5340\u57DF\u5BEC\u5EA6","Markdown artifact width":"Markdown \u6587\u4EF6\u5BEC\u5EA6",Narrow:"\u7A84\u7248",Wide:"\u5BEC\u7248",Fill:"\u586B\u6EFF\u5168\u5BEC",Verbose:"\u8A73\u7D30\u6A21\u5F0F","Fit Mode":"\u81EA\u9069\u61C9\u6A21\u5F0F","Custom context menus":"\u81EA\u8A02\u53F3\u9375\u9078\u55AE","Screen reader mode":"\u87A2\u5E55\u95B1\u8B80\u5668\u6A21\u5F0F","Context and quota indicator":"\u4E0A\u4E0B\u6587\u8207\u914D\u984D\u6307\u793A\u5668","Keep in menu bar":"\u5E38\u99D0\u9802\u90E8\u9078\u55AE\u5217","Prevent sleep":"\u57F7\u884C\u6642\u963B\u6B62\u7CFB\u7D71\u4F11\u7720","Enable telemetry":"\u555F\u7528\u533F\u540D\u9059\u6E2C",Telemetry:"\u9059\u6E2C\u8207\u8A3A\u65B7","Telemetry is disabled in Settings":"\u5DF2\u5728\u8A2D\u5B9A\u4E2D\u95DC\u9589\u9059\u6E2C","Global Permissions":"\u5168\u57DF\u6B0A\u9650","Local Permissions":"\u672C\u6A5F\u6B0A\u9650",Permission:"\u6B0A\u9650","Permission Details":"\u6B0A\u9650\u8A73\u60C5","Permission Settings":"\u6B0A\u9650\u8A2D\u5B9A","Permission decision":"\u6B0A\u9650\u6C7A\u7B56","Permission preset":"\u6B0A\u9650\u9810\u8A2D","Permission Preset":"\u6B0A\u9650\u9810\u8A2D","Security preset":"\u5B89\u5168\u6027\u9810\u8A2D",Preset:"\u9810\u8A2D",Turbo:"\u6975\u901F\u6A21\u5F0F (Turbo)","Turbo mode":"\u6975\u901F\u6A21\u5F0F",Auto:"\u667A\u6167\u81EA\u52D5","Auto (detected)":"\u81EA\u52D5\uFF08\u5DF2\u5075\u6E2C\uFF09","Always Proceed":"\u59CB\u7D42\u81EA\u52D5\u57F7\u884C","Request Review":"\u6BCF\u6B21\u8ACB\u6C42\u5BE9\u6838","Proceed in Sandbox":"\u50C5\u65BC\u6C99\u76D2\u5167\u81EA\u52D5\u57F7\u884C","Always Ask":"\u59CB\u7D42\u8A62\u554F","Inherit Global":"\u7E7C\u627F\u5168\u57DF\u8A2D\u5B9A",Allow:"\u5141\u8A31",Deny:"\u62D2\u7D55",Block:"\u5C01\u9396",Disabled:"\u5DF2\u505C\u7528","Disabled by organization policy":"\u5DF2\u7531\u7D44\u7E54\u539F\u5247\u505C\u7528","File Permissions":"\u6A94\u6848\u6B0A\u9650","File access rules":"\u6A94\u6848\u5B58\u53D6\u898F\u5247","File reads":"\u6A94\u6848\u8B80\u53D6","File writes":"\u6A94\u6848\u5BEB\u5165","Read files":"\u8B80\u53D6\u6A94\u6848","Write files":"\u5BEB\u5165\u6A94\u6848","Outside of folders file access policy":"\u5DE5\u4F5C\u5340\u5916\u6A94\u6848\u5B58\u53D6\u539F\u5247","Network Permissions":"\u7DB2\u8DEF\u6B0A\u9650","Network access rules":"\u7DB2\u8DEF\u5B58\u53D6\u898F\u5247","Read URLs":"\u8B80\u53D6\u7DB2\u5740","Execute URLs":"\u57F7\u884C\u7DB2\u9801\u64CD\u4F5C","Tool Permissions":"\u5DE5\u5177\u6B0A\u9650","Tool permissions":"\u5DE5\u5177\u6B0A\u9650","Plugin permissions":"\u5916\u639B\u6B0A\u9650","Terminal & Tooling Permissions":"\u7D42\u7AEF\u6A5F\u8207\u5DE5\u5177\u6B0A\u9650","Terminal Commands":"\u7D42\u7AEF\u6A5F\u6307\u4EE4","Terminal commands":"\u7D42\u7AEF\u6A5F\u6307\u4EE4","Terminal command auto execution":"\u7D42\u7AEF\u6A5F\u6307\u4EE4\u81EA\u52D5\u57F7\u884C\u539F\u5247","Terminal placement":"\u7D42\u7AEF\u6A5F\u986F\u793A\u4F4D\u7F6E","Terminal window":"\u7D42\u7AEF\u6A5F\u8996\u7A97",Terminals:"\u7D42\u7AEF\u6A5F\u6E05\u55AE","Standalone Terminals":"\u7368\u7ACB\u7D42\u7AEF\u6A5F","Enable sandbox mode":"\u555F\u7528\u5B89\u5168\u6C99\u76D2\u6A21\u5F0F","Enable terminal sandbox":"\u555F\u7528\u7D42\u7AEF\u6A5F\u6C99\u76D2\u9694\u96E2","Commands Outside Sandbox":"\u6C99\u76D2\u5916\u6307\u4EE4","Commands outside sandbox":"\u6C99\u76D2\u5916\u6307\u4EE4","Unsandboxed commands":"\u975E\u6C99\u76D2\u6307\u4EE4","Command setup script":"\u6307\u4EE4\u524D\u7F6E\u521D\u59CB\u5316\u6307\u4EE4\u78BC","GitHub Permissions":"GitHub \u6B0A\u9650","GitHub Policies":"GitHub \u5B58\u53D6\u539F\u5247","GitHub Personal Access Token":"GitHub \u500B\u4EBA\u5B58\u53D6\u6B0A\u6756","GitHub Repositories":"GitHub \u5132\u5B58\u5EAB","GitHub: not signed in":"GitHub\uFF1A\u5C1A\u672A\u767B\u5165","Connect GitHub":"\u9023\u63A5 GitHub","Enter to send":"\u6309 Enter \u9375\u50B3\u9001\u8A0A\u606F","Send message":"\u50B3\u9001\u8A0A\u606F\u5FEB\u901F\u9375","Send Now":"\u7ACB\u5373\u50B3\u9001","Send reply":"\u50B3\u9001\u56DE\u8986","Send Immediately":"\u7ACB\u5373\u4E2D\u65B7\u4E26\u50B3\u9001",Queue:"\u6392\u968A\u7B49\u5F85\u76EE\u524D\u8F2A\u6B21\u5B8C\u6210","Queued messages":"\u6392\u968A\u8A0A\u606F\u539F\u5247","Submit Prompt (Alternate to Enter)":"\u63D0\u4EA4\u8A0A\u606F\uFF08\u66FF\u4EE3 Enter\uFF09","Message input":"\u8A0A\u606F\u8F38\u5165\u6846","Ask anything, @ to mention, / for actions":"\u96A8\u4FBF\u554F\u9EDE\u4EC0\u9EBC\uFF0C@ \u63D0\u53CA\u6A94\u6848\uFF0C/ \u89F8\u767C\u5FEB\u6377\u6307\u4EE4","Typeahead menu":"\u5FEB\u6377\u88DC\u5168\u9078\u55AE","Notification Preferences":"\u901A\u77E5\u504F\u597D\u8A2D\u5B9A","Enable Notifications":"\u555F\u7528\u901A\u77E5","Enable notifications for agent":"\u958B\u555F\u667A\u6167\u9AD4\u7CFB\u7D71\u901A\u77E5","Enable sounds for agent":"\u958B\u555F\u667A\u6167\u9AD4\u63D0\u793A\u97F3",Sound:"\u8072\u97F3",Volume:"\u97F3\u91CF",Voice:"\u8A9E\u97F3","Voice engine":"\u8A9E\u97F3\u5F15\u64CE",Microphone:"\u9EA5\u514B\u98A8","Model Credits":"\u6A21\u578B\u9EDE\u6578","Model Quota":"\u6A21\u578B\u914D\u984D","Model quota reached":"\u5DF2\u9054\u6A21\u578B\u914D\u984D\u4E0A\u9650","Model selection":"\u6A21\u578B\u9078\u64C7","Select Model":"\u9078\u64C7\u6A21\u578B","Enable AI credit overages":"\u5141\u8A31\u8D85\u984D\u5F8C\u4F7F\u7528 AI \u9EDE\u6578",Subscription:"\u8A02\u95B1\u65B9\u6848","See Plans":"\u6AA2\u8996\u8A02\u95B1\u65B9\u6848",Orchestrator:"\u4EFB\u52D9\u7DE8\u6392\u5668","Orchestrator Model":"\u7DE8\u6392\u4E3B\u6A21\u578B","Orchestrator Settings":"\u7DE8\u6392\u5668\u8A2D\u5B9A","Executor Model":"\u57F7\u884C\u5B50\u6A21\u578B","Keybinding Scheme":"\u5FEB\u901F\u9375\u914D\u7F6E","VS Code Default":"VS Code \u9810\u8A2D\u914D\u7F6E","Antigravity (AGY) Style":"Antigravity (AGY) \u98A8\u683C","Customize Shortcuts":"\u81EA\u8A02\u5FEB\u901F\u9375","Open Keyboard Shortcuts":"\u958B\u555F\u9375\u76E4\u5FEB\u901F\u9375","Reset All to Defaults":"\u5168\u90E8\u91CD\u8A2D\u70BA\u9810\u8A2D\u503C","Reset to Default":"\u9084\u539F\u9810\u8A2D\u503C",Workspaces:"\u5DE5\u4F5C\u5340\u6E05\u55AE",Worktree:"\u5DE5\u4F5C\u6A39 (Worktree)","New Workspace":"\u65B0\u589E\u5DE5\u4F5C\u5340","New Worktree":"\u65B0\u589E\u5DE5\u4F5C\u6A39","Current workspace":"\u76EE\u524D\u5DE5\u4F5C\u5340","Default workspace VCS":"\u9810\u8A2D\u5DE5\u4F5C\u5340\u7248\u672C\u63A7\u5236","New conversation button":"\u65B0\u589E\u5C0D\u8A71\u6309\u9215\u884C\u70BA","Run in your current workspace":"\u65BC\u76EE\u524D\u5DE5\u4F5C\u5340\u4E2D\u57F7\u884C","Run in a new worktree":"\u65BC\u7368\u7ACB\u65B0\u5DE5\u4F5C\u6A39\u4E2D\u57F7\u884C","This Computer":"\u672C\u6A5F\u96FB\u8166","This computer":"\u672C\u6A5F\u96FB\u8166","Remote Control":"\u9060\u7AEF\u63A7\u5236","Enable Remote Control":"\u555F\u7528\u9060\u7AEF\u63A7\u5236","Device name":"\u88DD\u7F6E\u540D\u7A31","MCP Servers":"MCP \u670D\u52D9","MCP servers":"MCP \u670D\u52D9","MCP Tools":"MCP \u5DE5\u5177","MCP tools":"MCP \u5DE5\u5177","Manage Hooks":"\u7BA1\u7406\u9264\u5B50 (Hooks)","Manage hooks":"\u7BA1\u7406\u9264\u5B50","Custom Agents":"\u81EA\u8A02\u667A\u6167\u9AD4","Default Customizations":"\u9810\u8A2D\u81EA\u8A02\u9805\u76EE",Marketplace:"\u64F4\u5145\u5E02\u96C6",Installed:"\u5DF2\u5B89\u88DD",Labs:"\u5BE6\u9A57\u5BA4\u529F\u80FD",Developer:"\u958B\u767C\u8005\u9078\u9805","Danger Zone":"\u5371\u96AA\u64CD\u4F5C\u5340","Provide Feedback":"\u63D0\u4F9B\u610F\u898B\u56DE\u994B","Opens the New Conversation screen for this project":"\u70BA\u6B64\u5C08\u6848\u958B\u555F\u65B0\u589E\u5C0D\u8A71\u4ECB\u9762","Edits the conversation title":"\u7DE8\u8F2F\u76EE\u524D\u5C0D\u8A71\u6A19\u984C","Configure the agent's visual theme and display preferences.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u7684\u8996\u89BA\u4E3B\u984C\u8207\u4ECB\u9762\u986F\u793A\u504F\u597D\u3002","Configure agent execution, queued message delivery, and permissions.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u57F7\u884C\u539F\u5247\u3001\u6392\u968A\u8A0A\u606F\u50B3\u9001\u65B9\u5F0F\u8207\u64CD\u4F5C\u6B0A\u9650\u3002","Configure built-in browser, link opening, and browser subagent preferences.":"\u8A2D\u5B9A\u5167\u5EFA\u700F\u89BD\u5668\u3001\u9810\u8A2D\u9023\u7D50\u958B\u555F\u65B9\u5F0F\u8207\u700F\u89BD\u5668\u5B50\u4EE3\u7406\u504F\u597D\u3002","Configure the default width of markdown artifacts.":"\u8A2D\u5B9A Markdown \u7522\u7269\u6587\u4EF6\u7684\u9810\u8A2D\u95B1\u8B80\u5BEC\u5EA6\u3002","Configure the maximum width of the conversation panel.":"\u8A2D\u5B9A\u5C0D\u8A71\u4E3B\u9762\u677F\u7684\u6700\u5927\u5167\u5BB9\u5BEC\u5EA6\u3002","Configure when follow-up messages are sent.":"\u8A2D\u5B9A\u65BC\u667A\u6167\u9AD4\u57F7\u884C\u671F\u9593\u8FFD\u52A0\u50B3\u9001\u5F8C\u7E8C\u8A0A\u606F\u7684\u8655\u7406\u65B9\u5F0F\u3002","Configures how the agent tries to access files outside of its working folders.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u5B58\u53D6\u76EE\u524D\u5DE5\u4F5C\u76EE\u9304\u5916\u6A94\u6848\u6642\u7684\u6B0A\u9650\u539F\u5247\u3002","Controls whether terminal commands require your approval before running.":"\u63A7\u5236\u7D42\u7AEF\u6A5F\u6307\u4EE4\u65BC\u57F7\u884C\u524D\u662F\u5426\u9700\u8981\u624B\u52D5\u6838\u51C6\u3002","Controls whether the agent can run custom JavaScript to automate complex browser actions.":"\u63A7\u5236\u667A\u6167\u9AD4\u662F\u5426\u53EF\u65BC\u700F\u89BD\u5668\u57F7\u884C\u81EA\u8A02 JavaScript \u4EE5\u81EA\u52D5\u5316\u8907\u96DC\u64CD\u4F5C\u3002","Choose where links open by default when clicked.":"\u9078\u64C7\u9EDE\u64CA\u9023\u7D50\u6642\u7684\u9810\u8A2D\u958B\u555F\u4F4D\u7F6E\u3002","Choose where terminal sessions appear.":"\u9078\u64C7\u7D42\u7AEF\u6A5F\u9762\u677F\u7684\u9810\u8A2D\u986F\u793A\u4F4D\u7F6E\u3002","Choose which key sends a message in the chat composer.":"\u9078\u64C7\u65BC\u5C0D\u8A71\u8F38\u5165\u6846\u50B3\u9001\u8A0A\u606F\u7684\u6309\u9375\u3002","Keep the app accessible from the menu bar and running in the background when all windows are closed.":"\u95DC\u9589\u6240\u6709\u8996\u7A97\u5F8C\u4ECD\u5E38\u99D0\u9078\u55AE\u5217\u4E26\u65BC\u80CC\u666F\u57F7\u884C\u3002","Prevent the computer from sleeping while the app is running.":"\u61C9\u7528\u7A0B\u5F0F\u57F7\u884C\u671F\u9593\u963B\u6B62\u96FB\u8166\u81EA\u52D5\u9032\u5165\u4F11\u7720\u3002","Send messages with the keyboard's Enter key instead of starting a new line.":"\u6309\u4E0B Enter \u9375\u76F4\u63A5\u50B3\u9001\u8A0A\u606F\uFF0C\u800C\u975E\u63DB\u884C\u3002","Press Enter to send, Shift+Enter for a new line.":"\u6309 Enter \u50B3\u9001\uFF0C\u6309 Shift+Enter \u63DB\u884C\u3002","Interrupt the agent and send immediately.":"\u7ACB\u5373\u4E2D\u65B7\u667A\u6167\u9AD4\u76EE\u524D\u8F2A\u6B21\u4E26\u50B3\u9001\u65B0\u8A0A\u606F\u3002","Queue until after the current turn.":"\u5C07\u8A0A\u606F\u52A0\u5165\u4F47\u5217\uFF0C\u7B49\u5F85\u76EE\u524D\u8F2A\u6B21\u7D50\u675F\u5F8C\u81EA\u52D5\u50B3\u9001\u3002","Ask before sensitive operations.":"\u57F7\u884C\u654F\u611F\u64CD\u4F5C\u524D\u5148\u8A62\u554F\u78BA\u8A8D\u3002","Automatically decide if commands run.":"\u667A\u6167\u5224\u65B7\u6307\u4EE4\u98A8\u96AA\u4E26\u81EA\u52D5\u6C7A\u5B9A\u662F\u5426\u76F4\u63A5\u57F7\u884C\u3002","Every command requires approval.":"\u6BCF\u689D\u6307\u4EE4\u57F7\u884C\u524D\u7686\u9808\u624B\u52D5\u6838\u51C6\u3002","Run all commands without restrictions.":"\u7121\u9650\u5236\u81EA\u52D5\u57F7\u884C\u5168\u90E8\u6307\u4EE4\u3002","Block all browser JavaScript execution.":"\u5C01\u9396\u6240\u6709\u700F\u89BD\u5668 JavaScript \u6307\u4EE4\u78BC\u57F7\u884C\u3002","Prompt for approval before running browser scripts.":"\u57F7\u884C\u700F\u89BD\u5668\u6307\u4EE4\u78BC\u524D\u5F48\u7A97\u8ACB\u6C42\u6838\u51C6\u3002","Allow full browser script execution without prompting.":"\u7121\u9808\u78BA\u8A8D\u76F4\u63A5\u5141\u8A31\u57F7\u884C\u700F\u89BD\u5668\u6307\u4EE4\u78BC\u3002","Play a sound when your action is needed or the agent finishes.":"\u9700\u8981\u4F60\u7684\u78BA\u8A8D\u6216\u667A\u6167\u9AD4\u5B8C\u6210\u4EFB\u52D9\u6642\u64AD\u653E\u63D0\u793A\u97F3\u3002","Show system notifications when your action is needed or the agent finishes.":"\u9700\u8981\u4F60\u7684\u78BA\u8A8D\u6216\u667A\u6167\u9AD4\u5B8C\u6210\u4EFB\u52D9\u6642\u63A8\u9001\u7CFB\u7D71\u901A\u77E5\u3002","Set the volume of agent sounds.":"\u8ABF\u6574\u667A\u6167\u9AD4\u63D0\u793A\u97F3\u7684\u97F3\u91CF\u5927\u5C0F\u3002","Only stored on your machine.":"\u50C5\u5132\u5B58\u65BC\u4F60\u7684\u672C\u6A5F\u88DD\u7F6E\u4E2D\u3002","The conversation was compacted while generating this response.":"\u7522\u751F\u6B64\u56DE\u8986\u671F\u9593\u5DF2\u81EA\u52D5\u58D3\u7E2E\u5C0D\u8A71\u4E0A\u4E0B\u6587\u3002","Controls permissions for remote conversations.":"\u63A7\u5236\u96F2\u7AEF\u9060\u7AEF\u5C0D\u8A71\u7684\u64CD\u4F5C\u6B0A\u9650\u3002","Controls the actions the agent can take.":"\u63A7\u5236\u667A\u6167\u9AD4\u53EF\u81EA\u4E3B\u57F7\u884C\u7684\u64CD\u4F5C\u7BC4\u570D\u3002","Configure what the agent can do in local and remote conversations.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u5728\u672C\u6A5F\u8207\u9060\u7AEF\u5C0D\u8A71\u4E2D\u53EF\u57F7\u884C\u7684\u64CD\u4F5C\u6B0A\u9650\u3002","Manage your model quota and credits.":"\u7BA1\u7406\u4F60\u7684\u6A21\u578B\u914D\u984D\u8207 AI \u9EDE\u6578\u9918\u984D\u3002","Manage your notification preferences.":"\u7BA1\u7406\u684C\u9762\u901A\u77E5\u8207\u63D0\u793A\u97F3\u504F\u597D\u8A2D\u5B9A\u3002","Work with local agents from another device.":"\u900F\u904E\u5176\u4ED6\u88DD\u7F6E\u9060\u7AEF\u5354\u4F5C\u63A7\u5236\u672C\u6A5F\u667A\u6167\u9AD4\u3002","Carries out the plan: searches, edits, builds, and tests. Pick a faster, cheaper model.":"\u8CA0\u8CAC\u57F7\u884C\u5177\u9AD4\u8A08\u756B\uFF08\u6AA2\u7D22\u3001\u7DE8\u8F2F\u3001\u5EFA\u7F6E\u8207\u6E2C\u8A66\uFF09\uFF0C\u5EFA\u8B70\u9078\u64C7\u66F4\u5FEB\u3001\u6210\u672C\u66F4\u4F4E\u7684\u6A21\u578B\u3002",Navigation:"\u5C0E\u89BD","Open Conversation Picker":"\u958B\u555F\u5C0D\u8A71\u9078\u64C7\u5668","Open File Search":"\u958B\u555F\u6A94\u6848\u641C\u5C0B","Open Command Palette":"\u958B\u555F\u547D\u4EE4\u9762\u677F","Close Tab":"\u95DC\u9589\u5206\u9801","Reopen Closed Tab":"\u91CD\u65B0\u958B\u555F\u5DF2\u95DC\u9589\u5206\u9801","Learn more":"\u77AD\u89E3\u66F4\u591A","Knowledge Work":"\u77E5\u8B58\u5DE5\u4F5C","Simplified interface for research, writing, and everyday tasks.":"\u9762\u5411\u7814\u7A76\u3001\u5BEB\u4F5C\u8207\u65E5\u5E38\u4EFB\u52D9\u7684\u7C21\u6F54\u4ECB\u9762\u3002","Software Engineering":"\u8EDF\u9AD4\u5DE5\u7A0B","Full interface for coding, developer tools, and managing agents.":"\u9762\u5411\u7A0B\u5F0F\u958B\u767C\u3001\u958B\u767C\u8005\u5DE5\u5177\u8207\u7BA1\u7406\u667A\u6167\u9AD4\u7684\u5B8C\u6574\u4ECB\u9762\u3002","Keyboard shortcuts":"\u9375\u76E4\u5FEB\u6377\u9375","Voice mode":"\u8A9E\u97F3\u6A21\u5F0F","The voice used in Voice mode. Powered by Gemini Live.":"\u8A9E\u97F3\u6A21\u5F0F\u6240\u4F7F\u7528\u7684\u97F3\u8272\uFF0C\u7531 Gemini Live \u9A45\u52D5\u3002","The voice used in Voice mode.":"\u8A9E\u97F3\u6A21\u5F0F\u6240\u4F7F\u7528\u7684\u97F3\u8272\u3002","Powered by Gemini Live.":"\u7531 Gemini Live \u9A45\u52D5\u3002","Not set":"\u672A\u8A2D\u5B9A",Change:"\u8B8A\u66F4","Change...":"\u8B8A\u66F4\u2026","Show All":"\u986F\u793A\u5168\u90E8","Show Less":"\u6536\u5408\u6E05\u55AE","Not in Project":"\u672A\u6B78\u5C6C\u5C08\u6848",Conversations:"\u5C0D\u8A71","Give Feedback":"\u63D0\u4F9B\u610F\u898B\u56DE\u994B","Manage Antigravity app settings.":"\u7BA1\u7406 Antigravity \u61C9\u7528\u7A0B\u5F0F\u8A2D\u5B9A\u3002","Notification settings":"\u901A\u77E5\u8A2D\u5B9A","To modify notification settings, open your operating system's system preferences.":"\u82E5\u8981\u4FEE\u6539\u901A\u77E5\u8A2D\u5B9A\uFF0C\u8ACB\u958B\u555F\u4F5C\u696D\u7CFB\u7D71\u7684\u7CFB\u7D71\u504F\u597D\u8A2D\u5B9A\u3002","Open System Preferences":"\u958B\u555F\u7CFB\u7D71\u504F\u597D\u8A2D\u5B9A","Open System Settings":"\u958B\u555F\u7CFB\u7D71\u8A2D\u5B9A",Version:"\u7248\u672C","Keyboard shortcuts for quick navigation and control.":"\u7528\u65BC\u5FEB\u901F\u5C0E\u89BD\u8207\u64CD\u4F5C\u7684\u9375\u76E4\u5FEB\u6377\u9375\u3002","Search shortcuts...":"\u641C\u5C0B\u5FEB\u6377\u9375\u2026","Select Previous Conversation":"\u5207\u63DB\u81F3\u4E0A\u4E00\u500B\u5C0D\u8A71","Select Next Conversation":"\u5207\u63DB\u81F3\u4E0B\u4E00\u500B\u5C0D\u8A71","Select Previous Tab":"\u5207\u63DB\u81F3\u4E0A\u4E00\u500B\u5206\u9801","Select Next Tab":"\u5207\u63DB\u81F3\u4E0B\u4E00\u500B\u5206\u9801","Previous Conversation":"\u4E0A\u4E00\u500B\u5C0D\u8A71","Next Conversation":"\u4E0B\u4E00\u500B\u5C0D\u8A71","Previous Tab":"\u4E0A\u4E00\u500B\u5206\u9801","Next Tab":"\u4E0B\u4E00\u500B\u5206\u9801","Focus Chat Input":"\u805A\u7126\u5C0D\u8A71\u8F38\u5165\u6846","Focus Message Input":"\u805A\u7126\u8A0A\u606F\u8F38\u5165\u6846","Focus Editor":"\u805A\u7126\u7DE8\u8F2F\u5668","Focus Terminal":"\u805A\u7126\u7D42\u7AEF\u6A5F","Focus Sidebar":"\u805A\u7126\u5074\u908A\u6B04","Toggle Left Sidebar":"\u5207\u63DB\u5DE6\u5074\u908A\u6B04","Toggle Right Sidebar":"\u5207\u63DB\u53F3\u5074\u908A\u6B04","Toggle Bottom Panel":"\u5207\u63DB\u5E95\u90E8\u9762\u677F","Toggle Full Screen":"\u5207\u63DB\u5168\u87A2\u5E55","Toggle Fullscreen":"\u5207\u63DB\u5168\u87A2\u5E55","Toggle Developer Tools":"\u5207\u63DB\u958B\u767C\u4EBA\u54E1\u5DE5\u5177","Open Shortcuts":"\u958B\u555F\u5FEB\u6377\u9375\u8A2D\u5B9A","Open Inbox":"\u958B\u555F\u6536\u4EF6\u5323","Open Projects":"\u958B\u555F\u5C08\u6848\u6E05\u55AE","Open Plugins":"\u958B\u555F\u5916\u639B\u7BA1\u7406","Open Automations":"\u958B\u555F\u81EA\u52D5\u5316","Close Window":"\u95DC\u9589\u8996\u7A97","Close All Tabs":"\u95DC\u9589\u5168\u90E8\u5206\u9801","Reload Window":"\u91CD\u65B0\u8F09\u5165\u8996\u7A97","Copy Last Response":"\u8907\u88FD\u6700\u5F8C\u4E00\u5247\u56DE\u8986","Regenerate Response":"\u91CD\u65B0\u7522\u751F\u56DE\u8986","Stop Agent":"\u505C\u6B62\u667A\u6167\u9AD4","Stop Generation":"\u505C\u6B62\u7522\u751F","Reset all shortcuts":"\u91CD\u8A2D\u5168\u90E8\u5FEB\u6377\u9375","Reset to defaults":"\u9084\u539F\u9810\u8A2D\u8A2D\u5B9A","Clear shortcut":"\u6E05\u9664\u5FEB\u6377\u9375","Record shortcut":"\u9304\u88FD\u5FEB\u6377\u9375","Press keys...":"\u8ACB\u6309\u4E0B\u5FEB\u6377\u9375\u2026","No shortcuts found":"\u627E\u4E0D\u5230\u7B26\u5408\u7684\u5FEB\u6377\u9375","No matching shortcuts":"\u627E\u4E0D\u5230\u7B26\u5408\u7684\u5FEB\u6377\u9375",Editing:"\u7DE8\u8F2F",Panels:"\u9762\u677F",Tabs:"\u5206\u9801",Window:"\u8996\u7A97","Models & Usage":"\u6A21\u578B\u8207\u7528\u91CF","Your plan:":"\u76EE\u524D\u8A02\u95B1\u65B9\u6848\uFF1A","You are subscribed to the best Google AI plan.":"\u4F60\u5DF2\u8A02\u95B1\u6700\u9AD8\u7B49\u7D1A\u7684 Google AI \u65B9\u6848\u3002","Upgrade plan":"\u5347\u7D1A\u65B9\u6848","Manage plan":"\u7BA1\u7406\u8A02\u95B1\u65B9\u6848","Manage subscription":"\u7BA1\u7406\u8A02\u95B1","When toggled on, Antigravity will use your AI credits to fulfill model requests once you're out of model quota. Antigravity will always use your model quota first before using AI credits.":"\u958B\u555F\u5F8C\uFF0C\u7576\u6A21\u578B\u914D\u984D\u7528\u76E1\u6642\uFF0CAntigravity \u5C07\u4F7F\u7528\u4F60\u7684 AI \u9EDE\u6578\u7E7C\u7E8C\u8655\u7406\u6A21\u578B\u8ACB\u6C42\u3002\u7CFB\u7D71\u59CB\u7D42\u512A\u5148\u6D88\u8017\u6A21\u578B\u914D\u984D\uFF0C\u518D\u4F7F\u7528 AI \u9EDE\u6578\u3002","Choose the models Orchestrator uses. A larger, smarter orchestrator model with a faster, cheaper executor gives high quality for fewer tokens.":"\u9078\u64C7\u7DE8\u6392\u5668\u4F7F\u7528\u7684\u6A21\u578B\u7D44\u5408\u3002\u4F7F\u7528\u66F4\u5F37\u5927\u7684\u7DE8\u6392\u4E3B\u6A21\u578B\u642D\u914D\u66F4\u5FEB\u3001\u66F4\u4F4E\u6210\u672C\u7684\u57F7\u884C\u5B50\u6A21\u578B\uFF0C\u80FD\u4EE5\u66F4\u5C11 Token \u7372\u5F97\u9AD8\u54C1\u8CEA\u8F38\u51FA\u3002","Plans the work, makes design decisions, and reviews the result. Pick a top-tier model. You can also pick one per conversation from the Orchestrator row in the model menu.":"\u8CA0\u8CAC\u898F\u5283\u4EFB\u52D9\u3001\u5236\u5B9A\u8A2D\u8A08\u6C7A\u7B56\u4E26\u5BE9\u6838\u7D50\u679C\uFF0C\u5EFA\u8B70\u9078\u64C7\u9802\u7D1A\u6A21\u578B\u3002\u4F60\u4E5F\u53EF\u4EE5\u5728\u6A21\u578B\u9078\u55AE\u7684\u7DE8\u6392\u5668\u4E00\u6B04\u4E2D\u6309\u5C0D\u8A71\u55AE\u7368\u6307\u5B9A\u3002","Gemini Models":"Gemini \u6A21\u578B","Claude Models":"Claude \u6A21\u578B","Partner Models":"\u5408\u4F5C\u6A21\u578B","Other Models":"\u5176\u4ED6\u6A21\u578B","Third-Party Models":"\u7B2C\u4E09\u65B9\u6A21\u578B","Model Quotas":"\u6A21\u578B\u914D\u984D","Weekly Limit Remaining":"\u6BCF\u9031\u5269\u9918\u914D\u984D","Five Hour Limit Remaining":"5 \u5C0F\u6642\u5269\u9918\u914D\u984D","5-Hour Limit Remaining":"5 \u5C0F\u6642\u5269\u9918\u914D\u984D","Daily Limit Remaining":"\u6BCF\u65E5\u5269\u9918\u914D\u984D","Monthly Limit Remaining":"\u6BCF\u6708\u5269\u9918\u914D\u984D","You have used some of your weekly limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5B8C\u5168\u91CD\u8A2D\u5012\u6578\uFF1A","You have used some of your 5-hour limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5B8C\u5168\u91CD\u8A2D\u5012\u6578\uFF1A","You have used some of your five-hour limit, it will fully refresh in":"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5B8C\u5168\u91CD\u8A2D\u5012\u6578\uFF1A","You have used all of your weekly limit, it will fully refresh in":"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5B8C\u5168\u91CD\u8A2D\u5012\u6578\uFF1A","You have used all of your 5-hour limit, it will fully refresh in":"\u4F60\u7684 5 \u5C0F\u6642\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5B8C\u5168\u91CD\u8A2D\u5012\u6578\uFF1A","You haven't used any of your weekly limit.":"\u4F60\u5C1A\u672A\u4F7F\u7528\u6BCF\u9031\u914D\u984D\u3002","You haven't used any of your 5-hour limit.":"\u4F60\u5C1A\u672A\u4F7F\u7528 5 \u5C0F\u6642\u914D\u984D\u3002","Folder where files downloaded in the built-in browser are saved.":"\u5167\u5EFA\u700F\u89BD\u5668\u4E0B\u8F09\u6A94\u6848\u7684\u9810\u8A2D\u5132\u5B58\u8CC7\u6599\u593E\u3002","Clear visited URLs and autocomplete suggestions from the built-in browser.":"\u6E05\u9664\u5167\u5EFA\u700F\u89BD\u5668\u4E2D\u5DF2\u9020\u8A2A\u7684\u7DB2\u5740\u7D00\u9304\u8207\u81EA\u52D5\u5B8C\u6210\u5EFA\u8B70\u3002","Configure allowed and denied URLs for the browser subagent. It runs in the built-in browser, so no separate browser install is needed.":"\u8A2D\u5B9A\u700F\u89BD\u5668\u5B50\u4EE3\u7406\u5141\u8A31\u8207\u7981\u6B62\u5B58\u53D6\u7684\u7DB2\u5740\u898F\u5247\u3002\u5B83\u65BC\u5167\u5EFA\u700F\u89BD\u5668\u57F7\u884C\uFF0C\u7121\u9808\u984D\u5916\u5B89\u88DD\u7368\u7ACB\u700F\u89BD\u5668\u3002","Settings for conversations outside of projects.":"\u4E0D\u5C6C\u65BC\u4EFB\u4F55\u5C08\u6848\u7684\u7368\u7ACB\u5C0D\u8A71\u8A2D\u5B9A\u3002","Settings for conversations in this project.":"\u6B64\u5C08\u6848\u5167\u5C0D\u8A71\u7684\u5C08\u5C6C\u8A2D\u5B9A\u3002","The breakdown below shows token usage from customizations like rules, skills, and MCP. If a budget is exceeded, large rules are demoted to path pointers and large customizations are excluded automatically.":"\u4E0B\u65B9\u660E\u7D30\u986F\u793A\u898F\u5247\u3001\u6280\u80FD\u8207 MCP \u7B49\u81EA\u8A02\u9805\u76EE\u7684 Token \u7528\u91CF\u3002\u82E5\u8D85\u51FA\u9810\u7B97\uFF0C\u8F03\u5927\u7684\u898F\u5247\u6703\u964D\u7D1A\u70BA\u8DEF\u5F91\u6307\u6A19\uFF0C\u8F03\u5927\u7684\u81EA\u8A02\u9805\u76EE\u5C07\u81EA\u52D5\u6392\u9664\u3002","Other Customizations":"\u5176\u4ED6\u81EA\u8A02\u9805\u76EE","Mcp Tools":"MCP \u5DE5\u5177","Show breakdowns":"\u6AA2\u8996\u660E\u7D30","Hide breakdowns":"\u6536\u5408\u660E\u7D30",Global:"\u5168\u57DF","Built-in":"\u5167\u5EFA","Plugin:":"\u5916\u639B\uFF1A","No rules":"\u5C1A\u7121\u898F\u5247","No skills":"\u5C1A\u7121\u6280\u80FD","No subagents":"\u5C1A\u7121\u5B50\u4EE3\u7406","No MCP servers":"\u5C1A\u7121 MCP \u670D\u52D9","No hooks":"\u5C1A\u7121\u639B\u9264"},lo=[{pattern:"^Started (\\d+) subagents?$",replace:"\u5DF2\u542F\u52A8 $1 \u4E2A\u5B50\u4EE3\u7406"},{pattern:"^Message from (.+)$",replace:"\u6765\u81EA $1 \u7684\u56DE\u62A5"},{pattern:"^Agent permissions preset: ([^,]+), Permissions cannot be changed while the agent is running$",replace:"\u6743\u9650\u9884\u8BBE\uFF1A$1\uFF08\u8FD0\u884C\u671F\u95F4\u6682\u4E0D\u53EF\u4FEE\u6539\u6743\u9650\uFF09"},{pattern:"^Agent permissions preset: (.+)$",replace:"\u6743\u9650\u9884\u8BBE\uFF1A$1"},{pattern:"^Select Sidebar Item (\\d+)$",replace:"\u5207\u6362\u4FA7\u8FB9\u680F\u7B2C $1 \u9879"},{pattern:"^(\\d+) tools? available$",replace:"$1 \u4E2A\u53EF\u7528\u5DE5\u5177"},{pattern:"^(\\d+) servers? connected$",replace:"\u5DF2\u8FDE\u63A5 $1 \u4E2A\u670D\u52A1"},{pattern:"^(\\d+) conversations?$",replace:"$1 \u4E2A\u5BF9\u8BDD"},{pattern:"^(\\d+) matches$",replace:"$1 \u5904\u5339\u914D"},{pattern:"^(\\d+) of (\\d+)$",replace:"$1 / $2"},{pattern:"^Your plan:\\s*(.+)$",replace:"\u5F53\u524D\u8BA2\u9605\u65B9\u6848\uFF1A$1"},{pattern:"^You are subscribed to the (.+) plan\\.$",replace:"\u4F60\u5F53\u524D\u8BA2\u9605\u7684\u662F $1 \u65B9\u6848\u3002"},{pattern:"^Plugin:\\s*(.+)$",replace:"\u63D2\u4EF6\uFF1A$1"},{pattern:"^Show (\\d+) breakdowns?$",replace:"\u67E5\u770B $1 \u9879\u660E\u7EC6"},{pattern:"^Hide (\\d+) breakdowns?$",replace:"\u6536\u8D77 $1 \u9879\u660E\u7EC6"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) days?, (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5929 $2 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) days?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5929\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6 $2 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) seconds?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u79D2\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in less than a minute\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728\u4E0D\u5230 1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u5468\u914D\u989D\uFF0C\u5C06\u5728 $1 \u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) days?, (\\d+) hours?\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5929 $2 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) days?\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5929\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6 $2 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u7684\u6BCF\u5468\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6 $2 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728 $1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) seconds?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728 $1 \u79D2\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in less than a minute\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728\u4E0D\u5230 1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u65F6\u914D\u989D\uFF0C\u5C06\u5728 $1 \u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u65F6\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6 $2 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u65F6\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5C0F\u65F6\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u65F6\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u5206\u949F\u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u7684 5 \u5C0F\u65F6\u914D\u989D\u5DF2\u7528\u5C3D\uFF0C\u5C06\u5728 $1 \u540E\u5B8C\u5168\u91CD\u7F6E\u3002"},{pattern:"^(\\d+) days?, (\\d+) hours?$",replace:"$1 \u5929 $2 \u5C0F\u65F6"},{pattern:"^(\\d+) hours?, (\\d+) minutes?$",replace:"$1 \u5C0F\u65F6 $2 \u5206\u949F"},{pattern:"^(\\d+) minutes?, (\\d+) seconds?$",replace:"$1 \u5206\u949F $2 \u79D2"},{pattern:"^(\\d+) days?$",replace:"$1 \u5929"},{pattern:"^(\\d+) hours?$",replace:"$1 \u5C0F\u65F6"},{pattern:"^(\\d+) minutes?$",replace:"$1 \u5206\u949F"},{pattern:"^(\\d+) seconds?$",replace:"$1 \u79D2"},{pattern:"^less than a minute$",flags:"i",replace:"\u4E0D\u5230 1 \u5206\u949F"}],co=[{pattern:"^Started (\\d+) subagents?$",replace:"\u5DF2\u555F\u52D5 $1 \u500B\u5B50\u4EE3\u7406"},{pattern:"^Message from (.+)$",replace:"\u4F86\u81EA $1 \u7684\u56DE\u5831"},{pattern:"^Agent permissions preset: ([^,]+), Permissions cannot be changed while the agent is running$",replace:"\u6B0A\u9650\u9810\u8A2D\uFF1A$1\uFF08\u57F7\u884C\u671F\u9593\u66AB\u4E0D\u53EF\u4FEE\u6539\u6B0A\u9650\uFF09"},{pattern:"^Agent permissions preset: (.+)$",replace:"\u6B0A\u9650\u9810\u8A2D\uFF1A$1"},{pattern:"^Select Sidebar Item (\\d+)$",replace:"\u5207\u63DB\u5074\u908A\u6B04\u7B2C $1 \u9805"},{pattern:"^(\\d+) tools? available$",replace:"$1 \u500B\u53EF\u7528\u5DE5\u5177"},{pattern:"^(\\d+) servers? connected$",replace:"\u5DF2\u9023\u63A5 $1 \u500B\u670D\u52D9"},{pattern:"^(\\d+) conversations?$",replace:"$1 \u500B\u5C0D\u8A71"},{pattern:"^(\\d+) matches$",replace:"$1 \u8655\u76F8\u7B26"},{pattern:"^(\\d+) of (\\d+)$",replace:"$1 / $2"},{pattern:"^Your plan:\\s*(.+)$",replace:"\u76EE\u524D\u8A02\u95B1\u65B9\u6848\uFF1A$1"},{pattern:"^You are subscribed to the (.+) plan\\.$",replace:"\u4F60\u76EE\u524D\u8A02\u95B1\u7684\u662F $1 \u65B9\u6848\u3002"},{pattern:"^Plugin:\\s*(.+)$",replace:"\u5916\u639B\uFF1A$1"},{pattern:"^Show (\\d+) breakdowns?$",replace:"\u6AA2\u8996 $1 \u9805\u660E\u7D30"},{pattern:"^Hide (\\d+) breakdowns?$",replace:"\u6536\u5408 $1 \u9805\u660E\u7D30"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) days?, (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5929 $2 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) days?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5929\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5C0F\u6642 $2 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (\\d+) seconds?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u79D2\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in less than a minute\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC\u4E0D\u5230 1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your weekly limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206\u6BCF\u9031\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) days?, (\\d+) hours?\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5929 $2 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) days?\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5929\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5C0F\u6642 $2 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your weekly limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u7684\u6BCF\u9031\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5C0F\u6642 $2 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) seconds?\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC $1 \u79D2\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in less than a minute\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC\u4E0D\u5230 1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used some of your (?:5-hour|five-hour) limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u5DF2\u4F7F\u7528\u90E8\u5206 5 \u5C0F\u6642\u914D\u984D\uFF0C\u5C07\u65BC $1 \u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?, (\\d+) minutes?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u6642\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5C0F\u6642 $2 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) hours?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u6642\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5C0F\u6642\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (\\d+) minutes?\\.$",replace:"\u4F60\u7684 5 \u5C0F\u6642\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5206\u9418\u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^You have used all of your (?:5-hour|five-hour) limit, it will fully refresh in (.+)\\.$",replace:"\u4F60\u7684 5 \u5C0F\u6642\u914D\u984D\u5DF2\u7528\u76E1\uFF0C\u5C07\u65BC $1 \u5F8C\u5B8C\u5168\u91CD\u8A2D\u3002"},{pattern:"^(\\d+) days?, (\\d+) hours?$",replace:"$1 \u5929 $2 \u5C0F\u6642"},{pattern:"^(\\d+) hours?, (\\d+) minutes?$",replace:"$1 \u5C0F\u6642 $2 \u5206\u9418"},{pattern:"^(\\d+) minutes?, (\\d+) seconds?$",replace:"$1 \u5206\u9418 $2 \u79D2"},{pattern:"^(\\d+) days?$",replace:"$1 \u5929"},{pattern:"^(\\d+) hours?$",replace:"$1 \u5C0F\u6642"},{pattern:"^(\\d+) minutes?$",replace:"$1 \u5206\u9418"},{pattern:"^(\\d+) seconds?$",replace:"$1 \u79D2"},{pattern:"^less than a minute$",flags:"i",replace:"\u4E0D\u5230 1 \u5206\u9418"}];var xs={code:"zh-CN",name:"Simplified Chinese",nativeName:"\u7B80\u4F53\u4E2D\u6587",direction:"ltr",builtin:!0,exact:{...no,Overview:"\u6982\u89C8",Projects:"\u9879\u76EE",Project:"\u9879\u76EE",Workspace:"\u5DE5\u4F5C\u533A",Workspaces:"\u5DE5\u4F5C\u533A",Inbox:"\u6536\u4EF6\u7BB1",Automations:"\u81EA\u52A8\u5316",Customizations:"\u81EA\u5B9A\u4E49",Plugins:"\u63D2\u4EF6",Plugin:"\u63D2\u4EF6",Marketplace:"\u63D2\u4EF6\u5E02\u573A",Installed:"\u5DF2\u5B89\u88C5",Browse:"\u6D4F\u89C8",Skills:"\u6280\u80FD",Rules:"\u89C4\u5219",Hooks:"\u94A9\u5B50",Workflows:"\u5DE5\u4F5C\u6D41","MCP Servers":"MCP \u670D\u52A1",Settings:"\u8BBE\u7F6E",Preferences:"\u504F\u597D\u8BBE\u7F6E",Account:"\u8D26\u53F7","Sign in":"\u767B\u5F55","Sign out":"\u9000\u51FA\u767B\u5F55",Help:"\u5E2E\u52A9",Documentation:"\u6587\u6863",Feedback:"\u53CD\u9988",Changelog:"\u66F4\u65B0\u65E5\u5FD7",About:"\u5173\u4E8E","New Conversation":"\u65B0\u5EFA\u5BF9\u8BDD","New conversation":"\u65B0\u5EFA\u5BF9\u8BDD","New Chat":"\u65B0\u5EFA\u5BF9\u8BDD","New Conversation in Project":"\u5728\u9879\u76EE\u4E2D\u65B0\u5EFA\u5BF9\u8BDD","New tab":"\u65B0\u5EFA\u6807\u7B7E\u9875","New Tab":"\u65B0\u5EFA\u6807\u7B7E\u9875","Create New Project":"\u521B\u5EFA\u65B0\u9879\u76EE","Open Project":"\u6253\u5F00\u9879\u76EE","Open Folder":"\u6253\u5F00\u6587\u4EF6\u5939",Recent:"\u6700\u8FD1",Pinned:"\u5DF2\u7F6E\u9876",Starred:"\u5DF2\u661F\u6807",Archived:"\u5DF2\u5F52\u6863","All conversations":"\u5168\u90E8\u5BF9\u8BDD","Search Conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations...":"\u641C\u7D22\u5BF9\u8BDD\u2026","No conversations yet":"\u6682\u65E0\u5BF9\u8BDD","No results found":"\u672A\u627E\u5230\u5339\u914D\u7ED3\u679C","Conversation Log":"\u5BF9\u8BDD\u65E5\u5FD7","Conversation turns":"\u5BF9\u8BDD\u8F6E\u6B21","Load older messages":"\u52A0\u8F7D\u66F4\u65E9\u7684\u6D88\u606F","Scroll to Bottom":"\u6EDA\u52A8\u5230\u5E95\u90E8","Pin conversation":"\u7F6E\u9876\u5BF9\u8BDD","Unpin conversation":"\u53D6\u6D88\u7F6E\u9876","Star conversation":"\u661F\u6807\u5BF9\u8BDD","Unstar conversation":"\u53D6\u6D88\u661F\u6807","Archive conversation":"\u5F52\u6863\u5BF9\u8BDD","Unarchive conversation":"\u53D6\u6D88\u5F52\u6863","Delete conversation":"\u5220\u9664\u5BF9\u8BDD","Rename conversation":"\u91CD\u547D\u540D\u5BF9\u8BDD","Duplicate conversation":"\u590D\u5236\u5BF9\u8BDD","Project options":"\u9879\u76EE\u9009\u9879","Customize Sections":"\u81EA\u5B9A\u4E49\u5206\u533A","Display Options":"\u663E\u793A\u9009\u9879","Show or Hide Plugins":"\u663E\u793A\u6216\u9690\u85CF\u63D2\u4EF6","Toggle Sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle Side Panel":"\u5207\u6362\u53F3\u4FA7\u9762\u677F","Toggle Overview Panel":"\u5207\u6362\u6982\u89C8\u9762\u677F","Go Back":"\u540E\u9000","Go Forward":"\u524D\u8FDB",Files:"\u6587\u4EF6",Changes:"\u53D8\u66F4",Terminal:"\u7EC8\u7AEF",Search:"\u641C\u7D22",Review:"\u5BA1\u67E5",Diff:"\u5DEE\u5F02","View Diff":"\u67E5\u770B\u5DEE\u5F02",History:"\u5386\u53F2\u8BB0\u5F55","Background Tasks":"\u540E\u53F0\u4EFB\u52A1",Subagents:"\u5B50\u4EE3\u7406",Artifacts:"\u4EA7\u7269",Plan:"\u8BA1\u5212",Planning:"\u89C4\u5212\u6A21\u5F0F",Fast:"\u6781\u901F\u6A21\u5F0F",Turbo:"\u52A0\u901F\u6A21\u5F0F",Auto:"\u81EA\u52A8\u6A21\u5F0F",Ask:"\u8BE2\u95EE\u6A21\u5F0F",Agent:"\u667A\u80FD\u4F53",Agents:"\u667A\u80FD\u4F53",Swarm:"\u8702\u7FA4\u534F\u540C",Browser:"\u6D4F\u89C8\u5668",Editor:"\u7F16\u8F91\u5668",Explorer:"\u8D44\u6E90\u7BA1\u7406\u5668",Outline:"\u5927\u7EB2",Timeline:"\u65F6\u95F4\u7EBF",Problems:"\u95EE\u9898",Output:"\u8F93\u51FA",Console:"\u63A7\u5236\u53F0",Debug:"\u8C03\u8BD5","You said":"\u4F60\u63D0\u95EE","Agent said":"\u52A9\u624B\u56DE\u590D","Agent working":"\u52A9\u624B\u5904\u7406\u4E2D",Thinking:"\u601D\u8003\u4E2D","Thinking...":"\u6B63\u5728\u601D\u8003\u2026",Working:"\u5904\u7406\u4E2D","Working...":"\u6B63\u5728\u5904\u7406\u2026",Running:"\u8FD0\u884C\u4E2D","Running...":"\u6B63\u5728\u8FD0\u884C\u2026","In progress":"\u8FDB\u884C\u4E2D","Not started":"\u672A\u5F00\u59CB",Pending:"\u7B49\u5F85\u4E2D",Queued:"\u6392\u961F\u4E2D",Completed:"\u5DF2\u5B8C\u6210",Done:"\u5B8C\u6210",Failed:"\u5931\u8D25",Error:"\u9519\u8BEF",Warning:"\u8B66\u544A",Cancelled:"\u5DF2\u53D6\u6D88",Canceled:"\u5DF2\u53D6\u6D88",Paused:"\u5DF2\u6682\u505C",Waiting:"\u7B49\u5F85\u4E2D",Idle:"\u7A7A\u95F2",Ready:"\u5C31\u7EEA",Connected:"\u5DF2\u8FDE\u63A5",Disconnected:"\u5DF2\u65AD\u5F00","Loading...":"\u52A0\u8F7D\u4E2D\u2026","Saving...":"\u4FDD\u5B58\u4E2D\u2026","Ask anything":"\u8F93\u5165\u4EFB\u4F55\u95EE\u9898","Ask anything...":"\u8F93\u5165\u4EFB\u4F55\u95EE\u9898\u2026","Ask a follow-up...":"\u7EE7\u7EED\u8FFD\u95EE\u2026","Type a message...":"\u8F93\u5165\u6D88\u606F\u2026","Message Antigravity...":"\u7ED9 Antigravity \u53D1\u6D88\u606F\u2026","Add context":"\u6DFB\u52A0\u4E0A\u4E0B\u6587","Attach file":"\u9644\u52A0\u6587\u4EF6","Upload image":"\u4E0A\u4F20\u56FE\u7247","Record voice memo":"\u5F55\u5236\u8BED\u97F3\u5907\u5FD8","Start Voice mode":"\u5F00\u542F\u8BED\u97F3\u6A21\u5F0F",Send:"\u53D1\u9001",Stop:"\u505C\u6B62","Stop execution":"\u505C\u6B62\u6267\u884C",Cancel:"\u53D6\u6D88","Cancel (\u2303C)":"\u53D6\u6D88 (\u2303C)",Confirm:"\u786E\u8BA4",Continue:"\u7EE7\u7EED",Proceed:"\u7EE7\u7EED\u6267\u884C",Submit:"\u63D0\u4EA4",Save:"\u4FDD\u5B58",Apply:"\u5E94\u7528",Reset:"\u91CD\u7F6E",Restore:"\u6062\u590D",Clear:"\u6E05\u7A7A",Close:"\u5173\u95ED",Open:"\u6253\u5F00",Edit:"\u7F16\u8F91",Delete:"\u5220\u9664",Remove:"\u79FB\u9664",Add:"\u6DFB\u52A0",Create:"\u521B\u5EFA",Update:"\u66F4\u65B0",Refresh:"\u5237\u65B0",Reload:"\u91CD\u65B0\u52A0\u8F7D",Retry:"\u91CD\u8BD5",Copy:"\u590D\u5236",Copied:"\u5DF2\u590D\u5236",Paste:"\u7C98\u8D34",Download:"\u4E0B\u8F7D",Export:"\u5BFC\u51FA",Import:"\u5BFC\u5165",Share:"\u5206\u4EAB",Enable:"\u542F\u7528",Disable:"\u505C\u7528",Enabled:"\u5DF2\u542F\u7528",Disabled:"\u5DF2\u505C\u7528",Install:"\u5B89\u88C5",Uninstall:"\u5378\u8F7D",Accept:"\u63A5\u53D7","Accept all":"\u5168\u90E8\u63A5\u53D7","Accept All":"\u5168\u90E8\u63A5\u53D7",Reject:"\u62D2\u7EDD","Reject all":"\u5168\u90E8\u62D2\u7EDD","Reject All":"\u5168\u90E8\u62D2\u7EDD",Allow:"\u5141\u8BB8","Always allow":"\u59CB\u7EC8\u5141\u8BB8",Deny:"\u62D2\u7EDD",Approve:"\u6279\u51C6",Dismiss:"\u5FFD\u7565",Skip:"\u8DF3\u8FC7",Undo:"\u64A4\u9500","Undo to this point":"\u56DE\u9000\u5230\u6B64\u6B65\u9AA4",Redo:"\u91CD\u505A",Expand:"\u5C55\u5F00",Collapse:"\u6536\u8D77","Show more":"\u5C55\u5F00\u66F4\u591A","Show less":"\u6536\u8D77\u5185\u5BB9","See all":"\u67E5\u770B\u5168\u90E8","More actions":"\u66F4\u591A\u64CD\u4F5C","More options":"\u66F4\u591A\u9009\u9879","Good response":"\u8D5E\u4E00\u4E2A","Bad response":"\u8E29\u4E00\u4E0B","Fold code block":"\u6298\u53E0\u4EE3\u7801\u5757","Unfold code block":"\u5C55\u5F00\u4EE3\u7801\u5757","Add inline comment":"\u6DFB\u52A0\u884C\u5185\u8BC4\u8BBA",Ran:"\u5DF2\u8FD0\u884C",Read:"\u5DF2\u8BFB\u53D6",Edited:"\u5DF2\u7F16\u8F91",Created:"\u5DF2\u521B\u5EFA",Deleted:"\u5DF2\u5220\u9664",Searched:"\u5DF2\u641C\u7D22",Model:"\u6A21\u578B",Models:"\u6A21\u578B","Select model":"\u9009\u62E9\u6A21\u578B",Reasoning:"\u63A8\u7406",Effort:"\u601D\u8003\u5F3A\u5EA6",Low:"\u4F4E",Medium:"\u4E2D",High:"\u9AD8","Extra High":"\u6781\u9AD8",Theme:"\u4E3B\u9898",Appearance:"\u5916\u89C2",Light:"\u6D45\u8272",Dark:"\u6DF1\u8272",System:"\u8DDF\u968F\u7CFB\u7EDF",General:"\u901A\u7528",Permissions:"\u6743\u9650",Security:"\u5B89\u5168",Privacy:"\u9690\u79C1",Notifications:"\u901A\u77E5",Shortcuts:"\u5FEB\u6377\u952E","Keyboard Shortcuts":"\u952E\u76D8\u5FEB\u6377\u952E",Language:"\u8BED\u8A00",Advanced:"\u9AD8\u7EA7",Experimental:"\u5B9E\u9A8C\u6027\u529F\u80FD","CLI Project":"CLI \u9879\u76EE",Local:"\u672C\u5730",Remote:"\u8FDC\u7A0B",Default:"\u9ED8\u8BA4",Custom:"\u81EA\u5B9A\u4E49",None:"\u65E0",On:"\u5F00",Off:"\u5173",Yes:"\u662F",No:"\u5426",OK:"\u786E\u5B9A",Analyzed:"\u5DF2\u5206\u6790",Executed:"\u5DF2\u6267\u884C",Sidebar:"\u4FA7\u8FB9\u680F",Breadcrumb:"\u9762\u5305\u5C51\u5BFC\u822A","Response actions":"\u56DE\u590D\u64CD\u4F5C","File Viewer":"\u6587\u4EF6\u67E5\u770B\u5668","File Viewer header":"\u6587\u4EF6\u67E5\u770B\u5668\u9876\u680F","File path breadcrumbs":"\u6587\u4EF6\u8DEF\u5F84\u5BFC\u822A"},patterns:[{pattern:"^See all \\((\\d+)\\)$",replace:"\u67E5\u770B\u5168\u90E8 ($1)"},{pattern:"^(\\d+) files? changed$",replace:"\u5DF2\u4FEE\u6539 $1 \u4E2A\u6587\u4EF6"},{pattern:"^Worked for (.+)$",replace:"\u5DF2\u8017\u65F6 $1"},{pattern:"^Thought for (.+)$",replace:"\u5DF2\u601D\u8003 $1"},{pattern:"^Turn (\\d+) of (\\d+)$",replace:"\u7B2C $1 / $2 \u8F6E"},{pattern:"^Plan, (\\d+) of (\\d+) steps done$",replace:"\u8BA1\u5212\u8FDB\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65"},{pattern:"^(\\d+)/(\\d+) steps\\. Show plan$",replace:"$1/$2 \u6B65 \xB7 \u67E5\u770B\u8BA1\u5212"},{pattern:"^(\\d+)/(\\d+) steps$",replace:"\u8FDB\u5EA6 $1/$2 \u6B65"},{pattern:"^(\\d+) lines? added, (\\d+) lines? removed$",replace:"\u65B0\u589E $1 \u884C\uFF0C\u5220\u9664 $2 \u884C"},{pattern:"^Load older messages, showing (\\d+) of (\\d+)$",replace:"\u52A0\u8F7D\u66F4\u65E9\u6D88\u606F\uFF08\u5F53\u524D\u663E\u793A $1 / $2\uFF09"},{pattern:"^Fold lines (\\d+)-(\\d+)$",replace:"\u6298\u53E0\u7B2C $1-$2 \u884C"},{pattern:"^Unfold lines (\\d+)-(\\d+)$",replace:"\u5C55\u5F00\u7B2C $1-$2 \u884C"},{pattern:"^Close (.+)$",replace:"\u5173\u95ED $1"},{pattern:"^Project: (.+)$",replace:"\u9879\u76EE\uFF1A$1"},{pattern:"^Conversation: (.+)$",replace:"\u5BF9\u8BDD\uFF1A$1"},{pattern:"^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$",replace:"\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1\uFF08\u5E94\u7528\u4E8E /btw \u4E0E\u4E0B\u4E00\u8F6E\u6D88\u606F\uFF09"},{pattern:"^Select model, current: (.+)$",replace:"\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1"},{pattern:"^(\\d+)s ago$",replace:"$1 \u79D2\u524D"},{pattern:"^(\\d+)m ago$",replace:"$1 \u5206\u949F\u524D"},{pattern:"^(\\d+)h ago$",replace:"$1 \u5C0F\u65F6\u524D"},{pattern:"^(\\d+)d ago$",replace:"$1 \u5929\u524D"},{pattern:"^Just now$",flags:"i",replace:"\u521A\u521A"},{pattern:"^(\\d+) results?$",replace:"$1 \u6761\u7ED3\u679C"},{pattern:"^(\\d+) items?$",replace:"$1 \u9879"},{pattern:"^(\\d+) errors?$",replace:"$1 \u4E2A\u9519\u8BEF"},{pattern:"^(\\d+) warnings?$",replace:"$1 \u4E2A\u8B66\u544A"},...lo],pluginUi:{"brand.subtitle":"\u5168\u5C40\u6D1E\u5BDF\u4E0E\u5149\u5B66\u68F1\u955C\u5DE5\u4F5C\u53F0 \xB7 \u66F4\u65B0\u4E8E {time}","topbar.theme":"\u4E3B\u9898: {theme}","topbar.refresh":"\u5237\u65B0\u6570\u636E","topbar.refreshing":"\u5237\u65B0\u4E2D...","tab.overview":"\u5168\u5C40\u603B\u89C8","tab.quota":"\u6A21\u578B\u4E0E\u989D\u5EA6","tab.analytics":"\u5168\u5C40\u603B\u89C8","tab.search":"\u4F1A\u8BDD\u4E2D\u5FC3","tab.hooks":"\u8FD0\u884C\u8BCA\u65AD","tab.settings":"\u504F\u597D\u8BBE\u7F6E","settings.appearance.title":"\u89C6\u89C9\u4E3B\u9898\u4E0E\u52A8\u6548\u8BBE\u7F6E","settings.appearance.theme":"\u754C\u9762\u914D\u8272\u4E3B\u9898","settings.appearance.theme.desc":"10 \u5957\u7CBE\u9009\u7ECF\u5178\u6DF1\u6D45\u914D\u8272\u4E3B\u9898\uFF08\u542B 5 \u5957\u62A4\u773C\u6D45\u8272\uFF09\uFF0C\u5373\u65F6\u9884\u89C8\u5E76\u540C\u6B65\u81F3\u684C\u9762\u4E3B\u754C\u9762","settings.theme.obsidian":"\u661F\u8680\u66DC\u77F3","settings.theme.pine":"\u677E\u70DF\u58A8\u97F5","settings.theme.aurora":"\u6781\u5149\u5E7B\u5883","settings.theme.nord":"\u5317\u6B27\u6781\u591C","settings.theme.crystal":"\u51B0\u5DDD\u7409\u7483","settings.theme.paper":"\u6696\u7EB8\u4E66\u5377","settings.theme.latte":"\u62FF\u94C1\u67D4\u96FE","settings.theme.dawn":"\u73AB\u7470\u6668\u66E6","settings.theme.sage":"\u9752\u5C9A\u7AF9\u97F5","settings.theme.host":"\u8DDF\u968F\u7CFB\u7EDF","settings.i18n.title":"\u754C\u9762\u8BED\u8A00\u4E0E\u5168\u91CF\u7FFB\u8BD1","settings.i18n.enabled":"\u542F\u7528\u5168\u5C40\u6C49\u5316\u4E0E\u591A\u8BED\u8A00\u5207\u6362","settings.i18n.enabled.desc":"\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5B9E\u65F6\u7FFB\u8BD1\uFF0C\u8986\u76D6\u4FA7\u680F\u3001\u7CFB\u7EDF\u8BBE\u7F6E\u4E0E\u4E0B\u62C9\u9009\u62E9\u9879\uFF1B\u5173\u95ED\u540E\u7ACB\u5373\u8FD8\u539F\u539F\u7248\u754C\u9762","settings.i18n.hostUi":"\u7FFB\u8BD1 Antigravity \u4E3B\u754C\u9762\u4E0E\u7CFB\u7EDF\u8BBE\u7F6E","settings.i18n.hostUi.desc":"\u5168\u9762\u7FFB\u8BD1\u83DC\u5355\u3001\u7CFB\u7EDF\u8BBE\u7F6E\u3001\u4E0B\u62C9\u9009\u62E9\u9879\u3001\u5360\u4F4D\u63D0\u793A\u4E0E\u6C14\u6CE1\uFF0C\u4E25\u683C\u8DF3\u8FC7\u4EE3\u7801\u533A\u4E0E\u804A\u5929\u6B63\u6587","settings.i18n.pluginUi":"\u540C\u6B65\u5207\u6362\u63D2\u4EF6\u5DE5\u4F5C\u53F0\u8BED\u8A00","settings.i18n.pluginUi.desc":"\u8BA9 Agy Prism Suite \u770B\u677F\u5BFC\u822A\u4E0E\u8BBE\u7F6E\u9762\u677F\u540C\u6B65\u5207\u6362\u4E3A\u6240\u9009\u8BED\u8A00","settings.i18n.lang":"\u5F53\u524D\u754C\u9762\u8BED\u8A00","settings.i18n.lang.desc":"\u652F\u6301\u7B80\u4F53\u4E2D\u6587\u3001\u7E41\u4F53\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u5E76\u81EA\u52A8\u8BC6\u522B\u672C\u5730\u6269\u5C55\u8BED\u8A00\u5305","settings.i18n.future":"\u9884\u7559\u5176\u4ED6\u8BED\u8A00\u6269\u5C55\u5165\u53E3\u4E0E\u81EA\u5B9A\u4E49\u8BED\u8A00\u5305","settings.i18n.exportBtn":"\u5BFC\u51FA\u81EA\u5B9A\u4E49\u8BED\u8A00\u5305\u6A21\u677F","settings.layer1.title":"\u6838\u5FC3\u76D1\u63A7\u4E0E\u6570\u636E\u6A21\u5757","settings.autoTitle.title":"\u4F1A\u8BDD\u81EA\u52A8\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7EA7 / \u81EA\u5B9A\u4E49\u89C4\u5219\uFF09","settings.fastSuite.title":"agy-fast \u4EE3\u7801\u52A0\u901F\u5F15\u64CE\u4E0E\u7248\u672C\u540C\u6B65","settings.layer2.title":"\u684C\u9762\u4F53\u9A8C\u589E\u5F3A\u4E0E\u5BA0\u7269\u4F34\u4FA3"}};var ws={code:"zh-TW",name:"Traditional Chinese",nativeName:"\u7E41\u9AD4\u4E2D\u6587",direction:"ltr",builtin:!0,exact:{...ro,Overview:"\u7E3D\u89BD",Projects:"\u5C08\u6848",Project:"\u5C08\u6848",Workspace:"\u5DE5\u4F5C\u5340",Workspaces:"\u5DE5\u4F5C\u5340",Inbox:"\u6536\u4EF6\u5323",Automations:"\u81EA\u52D5\u5316",Customizations:"\u81EA\u8A02\u9805\u76EE",Plugins:"\u5916\u639B\u7A0B\u5F0F",Plugin:"\u5916\u639B\u7A0B\u5F0F",Marketplace:"\u5916\u639B\u5E02\u96C6",Installed:"\u5DF2\u5B89\u88DD",Browse:"\u700F\u89BD",Skills:"\u6280\u80FD",Rules:"\u898F\u5247",Hooks:"\u639B\u9264",Workflows:"\u5DE5\u4F5C\u6D41\u7A0B","MCP Servers":"MCP \u670D\u52D9",Settings:"\u8A2D\u5B9A",Preferences:"\u504F\u597D\u8A2D\u5B9A",Account:"\u5E33\u6236","Sign in":"\u767B\u5165","Sign out":"\u767B\u51FA",Help:"\u8AAA\u660E",Documentation:"\u6587\u4EF6",Feedback:"\u610F\u898B\u56DE\u994B",Changelog:"\u66F4\u65B0\u65E5\u8A8C",About:"\u95DC\u65BC","New Conversation":"\u65B0\u589E\u5C0D\u8A71","New conversation":"\u65B0\u589E\u5C0D\u8A71","New Chat":"\u65B0\u589E\u5C0D\u8A71","New Conversation in Project":"\u5728\u5C08\u6848\u4E2D\u65B0\u589E\u5C0D\u8A71","New tab":"\u65B0\u5206\u9801","New Tab":"\u65B0\u5206\u9801","Create New Project":"\u5EFA\u7ACB\u65B0\u5C08\u6848","Open Project":"\u958B\u555F\u5C08\u6848","Open Folder":"\u958B\u555F\u8CC7\u6599\u593E",Recent:"\u6700\u8FD1\u4F7F\u7528",Pinned:"\u5DF2\u91D8\u9078",Starred:"\u5DF2\u52A0\u661F\u865F",Archived:"\u5DF2\u5C01\u5B58","All conversations":"\u6240\u6709\u5C0D\u8A71","Search Conversations":"\u641C\u5C0B\u5C0D\u8A71","Search conversations":"\u641C\u5C0B\u5C0D\u8A71","Search conversations...":"\u641C\u5C0B\u5C0D\u8A71\u2026","No conversations yet":"\u5C1A\u7121\u5C0D\u8A71\u7D00\u9304","No results found":"\u627E\u4E0D\u5230\u7B26\u5408\u7684\u7D50\u679C","Conversation Log":"\u5C0D\u8A71\u8A18\u9304","Conversation turns":"\u5C0D\u8A71\u8F2A\u6B21","Load older messages":"\u8F09\u5165\u8F03\u820A\u8A0A\u606F","Scroll to Bottom":"\u6372\u52D5\u81F3\u5E95\u90E8","Pin conversation":"\u91D8\u9078\u5C0D\u8A71","Unpin conversation":"\u53D6\u6D88\u91D8\u9078","Star conversation":"\u52A0\u4E0A\u661F\u865F","Unstar conversation":"\u53D6\u6D88\u661F\u865F","Archive conversation":"\u5C01\u5B58\u5C0D\u8A71","Unarchive conversation":"\u53D6\u6D88\u5C01\u5B58","Delete conversation":"\u522A\u9664\u5C0D\u8A71","Rename conversation":"\u91CD\u65B0\u547D\u540D\u5C0D\u8A71","Duplicate conversation":"\u8907\u88FD\u5C0D\u8A71","Project options":"\u5C08\u6848\u9078\u9805","Customize Sections":"\u81EA\u8A02\u5206\u5340","Display Options":"\u986F\u793A\u9078\u9805","Show or Hide Plugins":"\u986F\u793A\u6216\u96B1\u85CF\u5916\u639B","Toggle Sidebar":"\u5207\u63DB\u5074\u908A\u6B04","Toggle sidebar":"\u5207\u63DB\u5074\u908A\u6B04","Toggle Side Panel":"\u5207\u63DB\u53F3\u5074\u9762\u677F","Toggle Overview Panel":"\u5207\u63DB\u7E3D\u89BD\u9762\u677F","Go Back":"\u8FD4\u56DE","Go Forward":"\u524D\u9032",Files:"\u6A94\u6848",Changes:"\u8B8A\u66F4",Terminal:"\u7D42\u7AEF\u6A5F",Search:"\u641C\u5C0B",Review:"\u6AA2\u95B1",Diff:"\u5DEE\u7570\u6BD4\u8F03","View Diff":"\u6AA2\u8996\u5DEE\u7570",History:"\u6B77\u53F2\u7D00\u9304","Background Tasks":"\u80CC\u666F\u5DE5\u4F5C",Subagents:"\u5B50\u4EE3\u7406",Artifacts:"\u7522\u51FA\u7269",Plan:"\u8A08\u756B",Planning:"\u898F\u5283\u6A21\u5F0F",Fast:"\u6975\u901F\u6A21\u5F0F",Turbo:"\u52A0\u901F\u6A21\u5F0F",Auto:"\u81EA\u52D5\u6A21\u5F0F",Ask:"\u8A62\u554F\u6A21\u5F0F",Agent:"\u4EE3\u7406",Agents:"\u4EE3\u7406",Swarm:"\u8702\u7FA4\u5354\u4F5C",Browser:"\u700F\u89BD\u5668",Editor:"\u7DE8\u8F2F\u5668",Explorer:"\u6A94\u6848\u7E3D\u7BA1",Outline:"\u5927\u7DB1",Timeline:"\u6642\u9593\u8EF8",Problems:"\u554F\u984C",Output:"\u8F38\u51FA",Console:"\u4E3B\u63A7\u53F0",Debug:"\u5075\u932F","You said":"\u4F60\u7684\u63D0\u554F","Agent said":"\u52A9\u624B\u56DE\u8986","Agent working":"\u52A9\u624B\u8655\u7406\u4E2D",Thinking:"\u601D\u8003\u4E2D","Thinking...":"\u6B63\u5728\u601D\u8003\u2026",Working:"\u8655\u7406\u4E2D","Working...":"\u6B63\u5728\u8655\u7406\u2026",Running:"\u57F7\u884C\u4E2D","Running...":"\u6B63\u5728\u57F7\u884C\u2026","In progress":"\u9032\u884C\u4E2D","Not started":"\u5C1A\u672A\u958B\u59CB",Pending:"\u7B49\u5F85\u4E2D",Queued:"\u6392\u968A\u4E2D",Completed:"\u5DF2\u5B8C\u6210",Done:"\u5B8C\u6210",Failed:"\u5931\u6557",Error:"\u932F\u8AA4",Warning:"\u8B66\u544A",Cancelled:"\u5DF2\u53D6\u6D88",Canceled:"\u5DF2\u53D6\u6D88",Paused:"\u5DF2\u66AB\u505C",Waiting:"\u7B49\u5F85\u4E2D",Idle:"\u9592\u7F6E",Ready:"\u5C31\u7DD2",Connected:"\u5DF2\u9023\u7DDA",Disconnected:"\u5DF2\u4E2D\u65B7\u9023\u7DDA","Loading...":"\u8F09\u5165\u4E2D\u2026","Saving...":"\u5132\u5B58\u4E2D\u2026","Ask anything":"\u8F38\u5165\u4EFB\u4F55\u554F\u984C","Ask anything...":"\u8F38\u5165\u4EFB\u4F55\u554F\u984C\u2026","Ask a follow-up...":"\u7E7C\u7E8C\u8FFD\u554F\u2026","Type a message...":"\u8F38\u5165\u8A0A\u606F\u2026","Message Antigravity...":"\u50B3\u9001\u8A0A\u606F\u7D66 Antigravity\u2026","Add context":"\u52A0\u5165\u4E0A\u4E0B\u6587","Attach file":"\u9644\u52A0\u6A94\u6848","Upload image":"\u4E0A\u50B3\u5716\u7247","Record voice memo":"\u9304\u88FD\u8A9E\u97F3\u5099\u5FD8","Start Voice mode":"\u555F\u52D5\u8A9E\u97F3\u6A21\u5F0F",Send:"\u50B3\u9001",Stop:"\u505C\u6B62","Stop execution":"\u505C\u6B62\u57F7\u884C",Cancel:"\u53D6\u6D88","Cancel (\u2303C)":"\u53D6\u6D88 (\u2303C)",Confirm:"\u78BA\u8A8D",Continue:"\u7E7C\u7E8C",Proceed:"\u7E7C\u7E8C\u57F7\u884C",Submit:"\u9001\u51FA",Save:"\u5132\u5B58",Apply:"\u5957\u7528",Reset:"\u91CD\u8A2D",Restore:"\u9084\u539F",Clear:"\u6E05\u9664",Close:"\u95DC\u9589",Open:"\u958B\u555F",Edit:"\u7DE8\u8F2F",Delete:"\u522A\u9664",Remove:"\u79FB\u9664",Add:"\u65B0\u589E",Create:"\u5EFA\u7ACB",Update:"\u66F4\u65B0",Refresh:"\u91CD\u65B0\u6574\u7406",Reload:"\u91CD\u65B0\u8F09\u5165",Retry:"\u91CD\u8A66",Copy:"\u8907\u88FD",Copied:"\u5DF2\u8907\u88FD",Paste:"\u8CBC\u4E0A",Download:"\u4E0B\u8F09",Export:"\u532F\u51FA",Import:"\u532F\u5165",Share:"\u5206\u4EAB",Enable:"\u555F\u7528",Disable:"\u505C\u7528",Enabled:"\u5DF2\u555F\u7528",Disabled:"\u5DF2\u505C\u7528",Install:"\u5B89\u88DD",Uninstall:"\u89E3\u9664\u5B89\u88DD",Accept:"\u63A5\u53D7","Accept all":"\u5168\u90E8\u63A5\u53D7","Accept All":"\u5168\u90E8\u63A5\u53D7",Reject:"\u62D2\u7D55","Reject all":"\u5168\u90E8\u62D2\u7D55","Reject All":"\u5168\u90E8\u62D2\u7D55",Allow:"\u5141\u8A31","Always allow":"\u4E00\u5F8B\u5141\u8A31",Deny:"\u62D2\u7D55",Approve:"\u6838\u51C6",Dismiss:"\u7565\u904E",Skip:"\u7565\u904E",Undo:"\u5FA9\u539F","Undo to this point":"\u5FA9\u539F\u81F3\u6B64\u6B65\u9A5F",Redo:"\u91CD\u505A",Expand:"\u5C55\u958B",Collapse:"\u647A\u758A","Show more":"\u986F\u793A\u66F4\u591A","Show less":"\u986F\u793A\u8F03\u5C11","See all":"\u6AA2\u8996\u5168\u90E8","More actions":"\u66F4\u591A\u52D5\u4F5C","More options":"\u66F4\u591A\u9078\u9805","Good response":"\u512A\u8CEA\u56DE\u8986","Bad response":"\u4E0D\u4F73\u56DE\u8986","Fold code block":"\u647A\u758A\u7A0B\u5F0F\u78BC\u5340\u584A","Unfold code block":"\u5C55\u958B\u7A0B\u5F0F\u78BC\u5340\u584A","Add inline comment":"\u65B0\u589E\u884C\u5167\u8A3B\u89E3",Ran:"\u5DF2\u57F7\u884C",Read:"\u5DF2\u8B80\u53D6",Edited:"\u5DF2\u7DE8\u8F2F",Created:"\u5DF2\u5EFA\u7ACB",Deleted:"\u5DF2\u522A\u9664",Searched:"\u5DF2\u641C\u5C0B",Model:"\u6A21\u578B",Models:"\u6A21\u578B","Select model":"\u9078\u64C7\u6A21\u578B",Reasoning:"\u63A8\u7406",Effort:"\u601D\u8003\u5F37\u5EA6",Low:"\u4F4E",Medium:"\u4E2D",High:"\u9AD8","Extra High":"\u6975\u9AD8",Theme:"\u4F48\u666F\u4E3B\u984C",Appearance:"\u5916\u89C0",Light:"\u6DFA\u8272",Dark:"\u6DF1\u8272",System:"\u8DDF\u96A8\u7CFB\u7D71",General:"\u4E00\u822C",Permissions:"\u6B0A\u9650",Security:"\u5B89\u5168\u6027",Privacy:"\u96B1\u79C1\u6B0A",Notifications:"\u901A\u77E5",Shortcuts:"\u5FEB\u6377\u9375","Keyboard Shortcuts":"\u9375\u76E4\u5FEB\u6377\u9375",Language:"\u8A9E\u8A00",Advanced:"\u9032\u968E",Experimental:"\u5BE6\u9A57\u6027\u529F\u80FD","CLI Project":"CLI \u5C08\u6848",Local:"\u672C\u6A5F",Remote:"\u9060\u7AEF",Default:"\u9810\u8A2D",Custom:"\u81EA\u8A02",None:"\u7121",On:"\u958B",Off:"\u95DC",Yes:"\u662F",No:"\u5426",OK:"\u78BA\u5B9A",Analyzed:"\u5DF2\u5206\u6790",Executed:"\u5DF2\u57F7\u884C",Sidebar:"\u5074\u908A\u6B04",Breadcrumb:"\u9EB5\u5305\u5C51\u5C0E\u89BD","Response actions":"\u56DE\u8986\u64CD\u4F5C","File Viewer":"\u6A94\u6848\u6AA2\u8996\u5668","File Viewer header":"\u6A94\u6848\u6AA2\u8996\u5668\u9802\u6B04","File path breadcrumbs":"\u6A94\u6848\u8DEF\u5F91\u5C0E\u89BD"},patterns:[{pattern:"^See all \\((\\d+)\\)$",replace:"\u6AA2\u8996\u5168\u90E8 ($1)"},{pattern:"^(\\d+) files? changed$",replace:"\u5DF2\u8B8A\u66F4 $1 \u500B\u6A94\u6848"},{pattern:"^Worked for (.+)$",replace:"\u5DF2\u8017\u6642 $1"},{pattern:"^Thought for (.+)$",replace:"\u5DF2\u601D\u8003 $1"},{pattern:"^Turn (\\d+) of (\\d+)$",replace:"\u7B2C $1 / $2 \u8F2A"},{pattern:"^Plan, (\\d+) of (\\d+) steps done$",replace:"\u8A08\u756B\u9032\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65"},{pattern:"^(\\d+)/(\\d+) steps\\. Show plan$",replace:"$1/$2 \u6B65 \xB7 \u6AA2\u8996\u8A08\u756B"},{pattern:"^(\\d+)/(\\d+) steps$",replace:"\u9032\u5EA6 $1/$2 \u6B65"},{pattern:"^(\\d+) lines? added, (\\d+) lines? removed$",replace:"\u65B0\u589E $1 \u884C\uFF0C\u79FB\u9664 $2 \u884C"},{pattern:"^Load older messages, showing (\\d+) of (\\d+)$",replace:"\u8F09\u5165\u8F03\u820A\u8A0A\u606F\uFF08\u76EE\u524D\u986F\u793A $1 / $2\uFF09"},{pattern:"^Fold lines (\\d+)-(\\d+)$",replace:"\u647A\u758A\u7B2C $1-$2 \u884C"},{pattern:"^Unfold lines (\\d+)-(\\d+)$",replace:"\u5C55\u958B\u7B2C $1-$2 \u884C"},{pattern:"^Close (.+)$",replace:"\u95DC\u9589 $1"},{pattern:"^Project: (.+)$",replace:"\u5C08\u6848\uFF1A$1"},{pattern:"^Conversation: (.+)$",replace:"\u5C0D\u8A71\uFF1A$1"},{pattern:"^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$",replace:"\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1\uFF08\u5957\u7528\u65BC /btw \u8207\u4E0B\u4E00\u8F2A\u8A0A\u606F\uFF09"},{pattern:"^Select model, current: (.+)$",replace:"\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1"},{pattern:"^(\\d+)s ago$",replace:"$1 \u79D2\u524D"},{pattern:"^(\\d+)m ago$",replace:"$1 \u5206\u9418\u524D"},{pattern:"^(\\d+)h ago$",replace:"$1 \u5C0F\u6642\u524D"},{pattern:"^(\\d+)d ago$",replace:"$1 \u5929\u524D"},{pattern:"^Just now$",flags:"i",replace:"\u525B\u525B"},{pattern:"^(\\d+) results?$",replace:"$1 \u7B46\u7D50\u679C"},{pattern:"^(\\d+) items?$",replace:"$1 \u500B\u9805\u76EE"},{pattern:"^(\\d+) errors?$",replace:"$1 \u500B\u932F\u8AA4"},{pattern:"^(\\d+) warnings?$",replace:"$1 \u500B\u8B66\u544A"},...co],pluginUi:{"brand.subtitle":"\u5168\u57DF\u6D1E\u5BDF\u8207\u5149\u5B78\u7A1C\u93E1\u5DE5\u4F5C\u53F0 \xB7 \u66F4\u65B0\u65BC {time}","topbar.theme":"\u4E3B\u984C: {theme}","topbar.refresh":"\u91CD\u65B0\u6574\u7406","topbar.refreshing":"\u66F4\u65B0\u4E2D...","tab.overview":"\u5168\u57DF\u7E3D\u89BD","tab.quota":"\u6A21\u578B\u8207\u984D\u5EA6","tab.analytics":"\u5168\u57DF\u7E3D\u89BD","tab.search":"\u5C0D\u8A71\u4E2D\u5FC3","tab.hooks":"\u57F7\u884C\u8A3A\u65B7","tab.settings":"\u504F\u597D\u8A2D\u5B9A","settings.appearance.title":"\u8996\u89BA\u4E3B\u984C\u8207\u52D5\u6548\u8A2D\u5B9A","settings.appearance.theme":"\u4ECB\u9762\u914D\u8272\u4E3B\u984C","settings.appearance.theme.desc":"10 \u5957\u7CBE\u9078\u7D93\u5178\u6DF1\u6DFA\u914D\u8272\u4E3B\u984C\uFF08\u542B 5 \u5957\u8B77\u773C\u6DFA\u8272\uFF09\uFF0C\u5373\u6642\u9810\u89BD\u4E26\u540C\u6B65\u81F3\u684C\u9762\u4E3B\u4ECB\u9762","settings.theme.obsidian":"\u661F\u8755\u66DC\u77F3","settings.theme.pine":"\u677E\u7159\u58A8\u97FB","settings.theme.aurora":"\u6975\u5149\u5E7B\u5883","settings.theme.nord":"\u5317\u6B50\u6975\u591C","settings.theme.crystal":"\u51B0\u5DDD\u7409\u7483","settings.theme.paper":"\u6696\u7D19\u66F8\u5377","settings.theme.latte":"\u62FF\u9435\u67D4\u9727","settings.theme.dawn":"\u73AB\u7470\u6668\u66E6","settings.theme.sage":"\u9752\u5D50\u7AF9\u97FB","settings.theme.host":"\u8DDF\u96A8\u7CFB\u7D71","settings.i18n.title":"\u4ECB\u9762\u8A9E\u8A00\u8207\u5168\u91CF\u7FFB\u8B6F","settings.i18n.enabled":"\u555F\u7528\u5168\u57DF\u6F22\u5316\u8207\u591A\u8A9E\u8A00\u5207\u63DB","settings.i18n.enabled.desc":"\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5373\u6642\u7FFB\u8B6F\uFF0C\u6DB5\u84CB\u5074\u6B04\u3001\u7CFB\u7D71\u8A2D\u5B9A\u8207\u4E0B\u62C9\u9078\u9805\uFF1B\u95DC\u9589\u5F8C\u7ACB\u5373\u9084\u539F\u539F\u7248\u4ECB\u9762","settings.i18n.hostUi":"\u7FFB\u8B6F Antigravity \u4E3B\u4ECB\u9762\u8207\u7CFB\u7D71\u8A2D\u5B9A","settings.i18n.hostUi.desc":"\u5168\u9762\u7FFB\u8B6F\u9078\u55AE\u3001\u7CFB\u7D71\u8A2D\u5B9A\u3001\u4E0B\u62C9\u9078\u9805\u3001\u9810\u7559\u6587\u5B57\u8207\u6C23\u6CE1\uFF0C\u56B4\u683C\u8DF3\u904E\u7A0B\u5F0F\u78BC\u8207\u5C0D\u8A71\u6B63\u6587","settings.i18n.pluginUi":"\u540C\u6B65\u5207\u63DB\u5916\u639B\u5DE5\u4F5C\u53F0\u8A9E\u8A00","settings.i18n.pluginUi.desc":"\u8B93 Agy Prism Suite \u770B\u677F\u5206\u9801\u8207\u8A2D\u5B9A\u9762\u677F\u540C\u6B65\u5207\u63DB\u70BA\u6240\u9078\u8A9E\u8A00","settings.i18n.lang":"\u76EE\u524D\u4ECB\u9762\u8A9E\u8A00","settings.i18n.lang.desc":"\u652F\u63F4\u7C21\u9AD4\u4E2D\u6587\u3001\u7E41\u9AD4\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u4E26\u81EA\u52D5\u5075\u6E2C\u672C\u6A5F\u64F4\u5145\u8A9E\u8A00\u5305","settings.i18n.future":"\u9810\u7559\u5176\u4ED6\u8A9E\u8A00\u64F4\u5145\u5165\u53E3\u8207\u81EA\u8A02\u8A9E\u8A00\u5305","settings.i18n.exportBtn":"\u532F\u51FA\u81EA\u8A02\u8A9E\u8A00\u5305\u7BC4\u672C","settings.layer1.title":"\u6838\u5FC3\u76E3\u63A7\u8207\u8CC7\u6599\u6A21\u7D44","settings.autoTitle.title":"\u5C0D\u8A71\u81EA\u52D5\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7D1A / \u81EA\u8A02\u898F\u5247\uFF09","settings.fastSuite.title":"agy-fast \u7A0B\u5F0F\u78BC\u52A0\u901F\u5F15\u64CE\u8207\u7248\u672C\u540C\u6B65","settings.layer2.title":"\u684C\u9762\u9AD4\u9A57\u589E\u5F37\u8207\u5BF5\u7269\u4F34\u4FB6"}};var $a=[xs,ws,ys];var po=new Map($a.map(a=>[a.code,a])),ho=new WeakMap;function uo(a){!a||typeof a.code!="string"||!a.code.trim()||po.set(a.code.trim(),{...a,code:a.code.trim()})}function mo(a){let e=(a||"").trim(),i=po.get(e);if(i)return i;let s=e.toLowerCase();return s.startsWith("zh-tw")||s.startsWith("zh-hk")||s.startsWith("zh-mo")||s.includes("hant")?ws:s.startsWith("zh")?xs:ys}function Ca(a){let e=ho.get(a);if(e)return e;let i=[];for(let s of a.patterns||[])try{i.push({rx:new RegExp(s.pattern,s.flags||""),replace:s.replace})}catch{}return ho.set(a,i),i}var ei=360;function Ea(a){return a.replace(/[\u00A0\s]+/g," ").replace(/[\u2018\u2019]/g,"'").replace(/[\u201C\u201D]/g,'"')}function wi(a,e){if(!e||!a)return a;let i=e.exact,s=i&&Object.keys(i).length>0,t=Ca(e);if(!s&&t.length===0)return a;let n=a.length-a.trimStart().length,l=a.trimEnd().length,o=a.slice(n,l);if(!o||o.length>ei)return a;let r=a.slice(0,n),c=a.slice(l);if(s&&Object.prototype.hasOwnProperty.call(i,o)){let h=i[o];return h&&h!==o?`${r}${h}${c}`:a}let d=Ea(o);if(s&&d!==o&&Object.prototype.hasOwnProperty.call(i,d)){let h=i[d];return h&&h!==d?`${r}${h}${c}`:a}for(let{rx:h,replace:u}of t)if(h.test(d)){let g=d.replace(h,u);if(g&&g!==d)return`${r}${g}${c}`}return a}function $e(a){return new Promise(e=>window.setTimeout(e,a))}function Ft(a){return(a.textContent||"").replace(/\u200b/g,"").trim()}function Mi(a){return!!a?.closest('[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"]')}function ki(a){let e=a.getBoundingClientRect();return e.width>0&&e.height>0}function ti(a){let e=a?.closest('[data-testid="agent-input-box"]')||a?.closest(".surface-composer-card, .surface-composer")||null,i=Array.from(document.querySelectorAll('[data-testid="agent-input-box"], .surface-composer-card')).filter(r=>!Mi(r)),s=i.find(r=>ki(r))||i[0]||null,t=(e&&!Mi(e)?e:null)||s,n=t?.closest('[data-testid="agent-input-box"]')||t||null,l=['[data-lexical-editor="true"][contenteditable="true"]','[data-lexical-editor="true"]','[contenteditable="true"][role="combobox"]','[contenteditable="true"][role="textbox"]','[contenteditable="true"]'].join(", "),o=n?.querySelector(l)||Array.from(document.querySelectorAll(l)).find(r=>!Mi(r)&&ki(r))||Array.from(document.querySelectorAll(l)).find(r=>!Mi(r))||null;return{composer:n,editor:o}}function De(a){if(a.querySelector('[data-uri="slashCommand:compact"]'))return!0;let i=a.__lexicalEditor?.getEditorState?.()?.toJSON?.();if(!i||typeof i!="object")return!1;let s=[i],t=0;for(;s.length>0&&t<200;){t++;let n=s.pop();if(!n||typeof n!="object")continue;let l=n;if(l.type==="contextScopeItemMention"){let o=l.data,r=String(o?.mentionText||"").trim().toLowerCase(),c=String(o?.data||"");if(r==="compact"||c.includes("slashCommand")&&c.toLowerCase().includes('"compact"'))return!0}if(Array.isArray(l.children))for(let o of l.children)s.push(o);l.root&&typeof l.root=="object"&&s.push(l.root)}return!1}function Pa(a,e){let s=a.__lexicalEditor?._commands;if(!s||typeof s.keys!="function")return null;for(let t of s.keys())if(t&&typeof t=="object"&&t.type===e||String(t)===e)return t;return null}function Si(a,e,i){let s=a.__lexicalEditor;if(!s||typeof s.dispatchCommand!="function")return!1;let t=Pa(a,e);if(!t)return!1;try{return s.dispatchCommand(t,i),!0}catch{return!1}}async function fo(a){if(Si(a,"CLEAR_EDITOR_COMMAND",void 0)&&(await $e(80),!De(a)&&Ft(a)===""))return!0;let e=a.__lexicalEditor;if(e?.update&&e.getEditorState)try{if(e.update(()=>{let i=e.getEditorState?.()?._nodeMap?.get("root");i&&typeof i.clear=="function"&&i.clear()}),await $e(80),!De(a)&&Ft(a)==="")return!0}catch{}try{a.focus(),await $e(25),document.execCommand?.("selectAll",!1),document.execCommand?.("delete",!1),await $e(70)}catch{}return!De(a)&&Ft(a)===""}function xo(a){try{let e=window.getSelection?.();if(e){let i=document.createRange();i.selectNodeContents(a),i.collapse(!1),e.removeAllRanges(),e.addRange(i)}}catch{}}async function Ti(a,e,i="append"){let s=Ft(a),t=e.trim();if(i==="replace_if_empty"&&s.length>0&&s!==t)return{ok:!1,skippedForDraft:!0};if(i==="replace_if_empty"&&s===t)return{ok:!0};a.focus(),await $e(35),xo(a);let n=s.length,l=()=>{let o=Ft(a);return o.includes(t)&&(i==="replace_if_empty"||o.length>=n+t.length)};try{if(document.execCommand("insertText",!1,e),await $e(70),l())return{ok:!0}}catch{}try{if(typeof ClipboardEvent=="function"&&typeof DataTransfer=="function"){let o=new DataTransfer;if(o.setData("text/plain",e),a.dispatchEvent(new ClipboardEvent("paste",{clipboardData:o,bubbles:!0,cancelable:!0})),await $e(70),l())return{ok:!0}}}catch{}try{if(a.dispatchEvent(new InputEvent("beforeinput",{bubbles:!0,cancelable:!0,data:e,inputType:"insertText"})),await $e(70),l())return{ok:!0}}catch{}return{ok:l()}}function La(a){if(a.getAttribute("aria-disabled")==="true"||a.matches?.('[data-testid="menu-category-row"]')||!ki(a))return 0;let e=(a.textContent||"").replace(/\u200b/g,"").trim();if(!e.toLowerCase().includes("compact"))return 0;if(a.querySelector('svg[data-symbol-name="collapse_all"]'))return 100;let t=(a.querySelector('[data-testid="menu-option-label"]')?.textContent||"").trim().toLowerCase();if(t==="compact"||t==="/compact")return 95;for(let n of Array.from(a.querySelectorAll("span, div, p"))){if(n.children.length>0)continue;let l=(n.textContent||"").trim().toLowerCase();if(l==="compact"||l==="/compact")return 90}return/^\/?compact(?:[\s·\-:(\u4e00-\u9fa5]|compact\b|$)/i.test(e)?80:0}function xt(){let a=Array.from(document.querySelectorAll('[data-mention-menu] [role="option"], [id^="typeahead-item-"][role="option"], [role="option"], [role="menuitem"]')),e=null,i=0;for(let s of a){let t=La(s);t>i&&(i=t,e=s)}return e}function go(a){let e=a,i=Object.keys(e).find(t=>t.startsWith("__reactProps$"));if(!i)return!1;let s=e[i];return!s||typeof s!="object"?!1:typeof s.onClick=="function"||typeof s.onMouseDown=="function"}function bo(a){let i=Array.from(a.querySelectorAll("*")).find(n=>go(n));if(i)return i;if(go(a))return a;let s=a.querySelector(".cursor-pointer, button, [tabindex]");if(s)return s;let t=a.firstElementChild;return t instanceof HTMLElement?t:a}function ks(a,e,i){let s={key:e,code:e,keyCode:i,which:i,bubbles:!0,cancelable:!0},t=new KeyboardEvent("keydown",s);return a.dispatchEvent(t),a.dispatchEvent(new KeyboardEvent("keypress",s)),a.dispatchEvent(new KeyboardEvent("keyup",s)),t}function vo(a){let e={bubbles:!0,cancelable:!0,button:0,buttons:1};typeof PointerEvent=="function"&&a.dispatchEvent(new PointerEvent("pointerdown",e)),a.dispatchEvent(new MouseEvent("mousedown",e)),typeof PointerEvent=="function"&&a.dispatchEvent(new PointerEvent("pointerup",{...e,buttons:0})),a.dispatchEvent(new MouseEvent("mouseup",{...e,buttons:0})),a.click()}async function Aa(a,e){let i=bo(e);if(vo(i),await $e(110),De(a))return{pillCreated:!0,method:"inner_click"};if(i!==e&&e.isConnected&&(vo(e),await $e(100),De(a)))return{pillCreated:!0,method:"option_click"};let s=xt();if(!s)return{pillCreated:De(a)};if(s.getAttribute("aria-selected")!=="true"){let t=bo(s);typeof PointerEvent=="function"&&(t.dispatchEvent(new PointerEvent("pointerover",{bubbles:!0})),t.dispatchEvent(new PointerEvent("pointerenter",{bubbles:!1}))),t.dispatchEvent(new MouseEvent("mouseover",{bubbles:!0})),t.dispatchEvent(new MouseEvent("mousemove",{bubbles:!0})),t.dispatchEvent(new MouseEvent("mouseenter",{bubbles:!1})),await $e(70)}if(s.isConnected&&s.getAttribute("aria-selected")==="true"){a.focus();let t=ks(a,"Enter",13);if(await $e(110),De(a))return{pillCreated:!0,method:"dom_enter"};if(xt()?.getAttribute("aria-selected")==="true"&&(Si(a,"KEY_ENTER_COMMAND",t),await $e(110),De(a)))return{pillCreated:!0,method:"lexical_enter"};if(xt()?.getAttribute("aria-selected")==="true"){let n=ks(a,"Tab",9);if(await $e(100),De(a))return{pillCreated:!0,method:"dom_tab"};if(xt()?.getAttribute("aria-selected")==="true"&&(Si(a,"KEY_TAB_COMMAND",n),await $e(100),De(a)))return{pillCreated:!0,method:"lexical_tab"}}}return{pillCreated:De(a)}}function yo(a){let e=['button[data-testid="send-button"]','button[data-testid="input-send-button"]','[data-testid="agent-input-box"] button[type="submit"]','button[aria-label*="Send"]','button[aria-label*="\u53D1\u9001"]','button[aria-label*="\u50B3\u9001"]'].join(", ");return Array.from((a||document).querySelectorAll(e)).find(s=>s.disabled||s.getAttribute("aria-disabled")==="true"?!1:ki(s))||null}var Ms=!1;async function $i(a,e){if(Ms)return{ok:!1,message:"\u6B63\u5728\u6267\u884C\u4E0A\u4E0B\u6587\u538B\u7F29\uFF0C\u8BF7\u7A0D\u5019\u2026"};Ms=!0;try{return await Ha(a,e)}finally{Ms=!1}}async function Ha(a,e){let{composer:i,editor:s}=ti(a);if(!s)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u672A\u5B9A\u4F4D\u5230\u4E3B\u5BF9\u8BDD\u8F93\u5165\u6846\uFF0C\u5DF2\u590D\u5236 /compact \u5230\u526A\u8D34\u677F"};let t=De(s),n=!1,l;if(t)n=!0,l="existing_pill";else{let r=Ft(s);if(r.length>0&&r!=="/compact")return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u672A\u8986\u76D6\uFF0C\u5DF2\u590D\u5236 /compact"};if(r!=="/compact"){if(!(await Ti(s,"/compact","replace_if_empty")).ok)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u7F16\u8F91\u5668\u672A\u63A5\u53D7\u81EA\u52A8\u5199\u5165\uFF0C\u5DF2\u590D\u5236 /compact\uFF0C\u8BF7\u7C98\u8D34\u53D1\u9001"}}else if(s.focus(),await $e(35),xo(s),await $e(120),!xt()&&(await fo(s),!(await Ti(s,"/compact","replace_if_empty")).ok))return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u65E0\u6CD5\u6FC0\u6D3B\u659C\u6760\u83DC\u5355\uFF0C\u5DF2\u590D\u5236 /compact\uFF0C\u8BF7\u624B\u52A8\u952E\u5165 / \u9009\u62E9"};let c=xt();for(let d=0;d<10&&!c;d++)await $e(70),c=xt();if(c){n=!0;let d=await Aa(s,c);t=d.pillCreated,l=d.method}}if(e?.dryRun){let r=!1;if(t)for(let d=0;d<6;d++){if(yo(i)){r=!0;break}await $e(60)}let c=await fo(s);return s.blur(),{ok:t&&c,message:t&&c?`dryRun \u6210\u529F\u751F\u6210\u539F\u751F /compact \u6307\u4EE4\uFF08${l||"unknown"}\uFF09\u4E14\u5DF2\u6E05\u7A7A\u590D\u539F`:t?"dryRun \u751F\u6210\u6210\u529F\u4F46\u7F16\u8F91\u5668\u672A\u6E05\u7A7A\u590D\u539F":`dryRun \u672A\u80FD\u751F\u6210\u539F\u751F /compact \u5B9E\u4F53\u8282\u70B9\uFF08typeaheadFound=${n}\uFF09`,typeaheadFound:n,pillCreated:t,sendBtnReady:r,restoredEmpty:c,activationMethod:l}}if(!t||!De(s)){let r=n?"\u5DF2\u5C55\u5F00\u659C\u6760\u83DC\u5355\u4F46\u672A\u80FD\u81EA\u52A8\u9009\u4E2D\u539F\u751F compact\uFF0C\u8BF7\u76F4\u63A5\u5728\u83DC\u5355\u4E2D\u70B9\u9009 compact \u6267\u884C\u538B\u7F29":"\u5DF2\u586B\u5165 /compact \u4F46\u672A\u68C0\u6D4B\u5230\u539F\u751F\u659C\u6760\u83DC\u5355\uFF0C\u8BF7\u952E\u5165 / \u5E76\u70B9\u9009 compact \u6267\u884C\u538B\u7F29";return e?.onStatus?.(r),{ok:!1,message:r,typeaheadFound:n,pillCreated:!1,sendBtnReady:!1}}for(let r=0;r<5&&xt();r++)await $e(50);for(let r=0;r<14;r++){if(!De(s)&&Ft(s)===""){let d="\u5DF2\u89E6\u53D1\u539F\u751F /compact \u4E0A\u4E0B\u6587\u538B\u7F29";return e?.onStatus?.(d),{ok:!0,message:d,typeaheadFound:n,pillCreated:!0,sendBtnReady:!0,activationMethod:l}}let c=yo(i);if(c&&De(s)){if(c.click(),await $e(180),De(s)&&!xt()){s.focus();let d=ks(s,"Enter",13);await $e(140),De(s)&&!xt()&&(Si(s,"KEY_ENTER_COMMAND",d),await $e(140))}if(!De(s)){let d="\u5DF2\u89E6\u53D1\u539F\u751F /compact \u4E0A\u4E0B\u6587\u538B\u7F29";return e?.onStatus?.(d),{ok:!0,message:d,typeaheadFound:n,pillCreated:!0,sendBtnReady:!0,activationMethod:l}}break}await $e(80)}let o="\u5DF2\u63D2\u5165\u539F\u751F /compact \u6307\u4EE4\uFF0C\u8BF7\u5F85\u5F53\u524D\u4F1A\u8BDD\u5C31\u7EEA\u540E\u70B9\u51FB\u53D1\u9001";return e?.onStatus?.(o),{ok:!1,message:o,typeaheadFound:n,pillCreated:!0,sendBtnReady:!1,activationMethod:l}}var Ra="agy-prism-l2-ctx-menu",Ba="agy-prism-l2-rename-dialog";function ii(a){return String(a).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function _a(){return/win/i.test(navigator.platform||navigator.userAgent||"")}function Ia(){return/mac/i.test(navigator.platform||navigator.userAgent||"")}function wo(){return Ia()?"\u5728 Finder \u4E2D\u663E\u793A":_a()?"\u5728\u8D44\u6E90\u7BA1\u7406\u5668\u4E2D\u663E\u793A":"\u6253\u5F00\u6240\u5728\u6587\u4EF6\u5939"}function Ot(a){return navigator.clipboard?.writeText?(navigator.clipboard.writeText(a).catch(()=>{Mo(a)}),!0):Mo(a)}function Mo(a){try{let e=document.createElement("textarea");e.value=a,e.style.cssText="position:fixed;left:-9999px;top:-9999px;opacity:0;",document.body.appendChild(e),e.focus(),e.select();let i=document.execCommand("copy");return e.remove(),i}catch{return!1}}function ko(a){let e=a?"rgba(22, 25, 34, 0.97)":"rgba(255, 255, 255, 0.985)",i=a?"rgba(255, 255, 255, 0.11)":"rgba(15, 23, 42, 0.11)",s=a?"#eceff6":"#0f172a",t=a?"#8a95ab":"#64748b";return`
    *, *::before, *::after { box-sizing: border-box; }
    .menu, .submenu {
      position: fixed;
      pointer-events: auto;
      width: 206px;
      padding: 4px;
      border-radius: 10px;
      background: ${e};
      border: 1px solid ${i};
      box-shadow: 0 10px 28px rgba(0, 0, 0, ${a?"0.48":"0.16"});
      color: ${s};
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
      color: ${s};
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
      background: ${a?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)"};
    }
    button.item.is-danger {
      color: ${a?"#fda4af":"#dc2626"};
    }
    button.item.is-danger:hover {
      background: ${a?"rgba(244, 63, 94, 0.14)":"rgba(220, 38, 38, 0.08)"};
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
      box-shadow: 0 18px 46px rgba(0, 0, 0, ${a?"0.62":"0.20"});
      color: ${s};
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
      background: ${a?"rgba(255,255,255,0.06)":"#f8fafc"};
      color: ${s};
      font: inherit;
      outline: none;
      margin-bottom: 9px;
    }
    .rename-input:focus { border-color: #0ea5e9; }
    .rename-actions { display: flex; justify-content: flex-end; gap: 7px; }
    .rename-btn {
      border: 1px solid ${i};
      background: transparent;
      color: ${s};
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
  `}function Ci(a){let e=a.trim();if(!e)return null;let i,s,t=e,n=t.lastIndexOf("#");if(n>0){let c=t.slice(n+1).match(/^L?(\d+)(?:(?:C|:)(\d+))?(?:-L?\d+)?$/i);c&&(i=Number.parseInt(c[1],10),c[2]&&(s=Number.parseInt(c[2],10)),t=t.slice(0,n))}let l=t;if(l.startsWith("file://")){l=l.replace(/^file:\/\//i,"");try{l=decodeURIComponent(l)}catch{}/^\/[A-Za-z]:\//.test(l)&&(l=l.slice(1).replace(/\//g,"\\"))}if(!l||l.length<2)return null;let o=l.split(/[\\/]/).filter(Boolean).pop()||l;return{rawUri:e,filePath:l,fileName:o,line:i,col:s}}function Fa(a){let e=Object.keys(a).find(s=>s.startsWith("__reactFiber$"));if(!e)return null;let i=a[e];for(let s=0;s<6&&i;s++){let t=i.memoizedProps,l=t?.entry?.uri??t?.uri??t?.filePath??t?.path;if(typeof l=="string"&&(l.startsWith("file://")||l.startsWith("/")||/^[A-Za-z]:\\/.test(l)))return l;i=i.return??null}return null}function Oa(a){let e=a.closest("[data-uri]");if(e){let n=e.getAttribute("data-uri")||"";if(n.startsWith("file://")||n.startsWith("/")||/^[A-Za-z]:[\\/]/.test(n))return Ci(n)}let i=a.closest('a[href^="file://"]');if(i){let n=i.getAttribute("href")||"",l=Ci(n);if(l)return l}let s=a.closest('[role="treeitem"]');if(s){let n=Fa(s);if(n)return Ci(n)}let t=a.closest("code");if(t&&!t.closest("pre")){let n=(t.textContent||"").trim();if(/^(\/[A-Za-z0-9._\-\/]+|[A-Za-z]:\\[^\s]+)$/.test(n)&&n.length>=4&&n.length<=280)return Ci(n)}return null}function za(a){let e=a;for(;e&&e!==document.body;){let i=window.getComputedStyle(e);if((i.overflowY==="auto"||i.overflowY==="scroll")&&e.scrollHeight>e.clientHeight+40)return e;e=e.parentElement}return document.scrollingElement}function Na(a){let e=a.querySelector('a[href*="/c/"]')||a.closest('a[href*="/c/"]'),s=(e?.getAttribute("href")||"").match(/\/c\/([a-zA-Z0-9_-]+)/);if(!s)return null;let t=s[1],l=((a.querySelector('[data-testid="conversation-title"], span.truncate, p.truncate')||e||a).textContent||"").replace(/\s+/g," ").trim(),o=a.querySelector('button[data-testid="conversation-kebab"]');return{conversationId:t,title:l||t.slice(0,8),kebabBtn:o}}function Da(a){return!!(a.closest('textarea, input, select, [contenteditable="true"], [data-lexical-editor="true"], [data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]')||a.closest("#agy-prism-l2-ctx-menu, #agy-prism-l2-rename-dialog, #agy-prism-l2-popover-host, #agy-prism-l2-mlab-host, #agy-prism-l2-mascot-host, #agy-prism-l2-mascot-chat, [data-agy-prism-inline-monitor], [data-agy-prism-model-menu-effort]"))}var Ei=class{constructor(e){this.cb=e;let i=(s,t,n,l)=>{s.addEventListener(t,n,l),this.disposers.push(()=>s.removeEventListener(t,n,l))};i(document,"contextmenu",s=>this.handleContextMenu(s),!0),i(document,"pointerdown",s=>{let t=s.target;this.openMenuHost&&t!==this.openMenuHost&&!this.openMenuHost.contains(t)&&this.closeMenu(),this.openRenameHost&&t!==this.openRenameHost&&!this.openRenameHost.contains(t)&&this.closeRename()},!0),i(document,"keydown",s=>{s.key==="Escape"&&this.closeAll()}),i(window,"blur",()=>this.closeAll()),i(window,"resize",()=>this.closeAll()),i(window,"wheel",()=>this.closeMenu(),{passive:!0,capture:!0})}openMenuHost=null;openRenameHost=null;submenuCloseTimer=null;disposers=[];toast(e){this.cb.onShowToast?.(e)}closeMenu(){this.submenuCloseTimer!==null&&(window.clearTimeout(this.submenuCloseTimer),this.submenuCloseTimer=null),this.openMenuHost?.remove(),this.openMenuHost=null}closeRename(){this.openRenameHost?.remove(),this.openRenameHost=null}closeAll(){this.closeMenu(),this.closeRename()}openInlineRenameDialog(e,i,s,t){this.closeAll();let n=document.createElement("div");n.id=Ba,n.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483610;";let l=n.attachShadow({mode:"open"}),o=Math.max(12,Math.min(s,window.innerWidth-332)),r=Math.max(12,Math.min(t,window.innerHeight-140));l.innerHTML=`
      <style>${ko(this.cb.isDark())}</style>
      <div class="rename-box" style="left:${o}px;top:${r}px;">
        <div class="rename-title">\u91CD\u547D\u540D\u5BF9\u8BDD</div>
        <input class="rename-input" type="text" value="${ii(i)}" placeholder="\u8F93\u5165\u65B0\u7684\u5BF9\u8BDD\u6807\u9898..." />
        <div class="rename-actions">
          <button type="button" class="rename-btn cancel">\u53D6\u6D88</button>
          <button type="button" class="rename-btn primary save">\u4FDD\u5B58</button>
        </div>
      </div>
    `,document.body.appendChild(n),this.openRenameHost=n;let c=l.querySelector(".rename-input"),d=()=>{let h=c?.value.trim()||"";h&&h!==i&&(this.cb.onSessionAction({conversationId:e,title:h}),this.toast(`\u5DF2\u63D0\u4EA4\u91CD\u547D\u540D\uFF1A${h}`)),this.closeRename()};l.querySelector(".cancel")?.addEventListener("click",()=>this.closeRename()),l.querySelector(".save")?.addEventListener("click",d),c?.addEventListener("keydown",h=>{h.key==="Enter"?(h.preventDefault(),d()):h.key==="Escape"&&(h.preventDefault(),this.closeRename())}),window.setTimeout(()=>{c?.focus(),c?.select()},20)}renderMenu(e,i,s){this.closeMenu();let t=document.createElement("div");t.id=Ra,t.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483605;";let n=t.attachShadow({mode:"open"}),l=e.map((v,y)=>{if(v.divider)return"<hr />";let b=!!(v.submenu&&v.submenu.length>0),M=b?'<span class="chev">\u203A</span>':v.hint?`<span class="hint">${ii(v.hint)}</span>`:"";return`<button type="button" class="item ${v.danger?"is-danger":""}" data-idx="${y}" ${b?'data-has-sub="1"':""}><span class="lbl">${ii(v.label||"")}</span>${M}</button>`}).join("");n.innerHTML=`
      <style>${ko(this.cb.isDark())}</style>
      <div class="menu" style="left:${i}px;top:${s}px;visibility:hidden;">
        ${l}
      </div>
    `,document.body.appendChild(t),this.openMenuHost=t;let o=n.querySelector(".menu");if(!o)return;let r=o.getBoundingClientRect(),c=Math.max(8,Math.min(i,window.innerWidth-r.width-8)),d=Math.max(8,Math.min(s,window.innerHeight-r.height-8));o.style.left=`${c}px`,o.style.top=`${d}px`,o.style.visibility="visible";let h=null,u=null,g=()=>{h?.remove(),h=null,u?.classList.remove("is-sub-open"),u=null},p=()=>{this.submenuCloseTimer!==null&&window.clearTimeout(this.submenuCloseTimer),this.submenuCloseTimer=window.setTimeout(()=>{this.submenuCloseTimer=null,g()},160)},m=()=>{this.submenuCloseTimer!==null&&(window.clearTimeout(this.submenuCloseTimer),this.submenuCloseTimer=null)},f=(v,y)=>{if(m(),u===v&&h)return;g();let b=document.createElement("div");b.className="submenu",b.style.visibility="hidden",b.innerHTML=y.map((I,W)=>I.divider?"<hr />":`<button type="button" class="item" data-sidx="${W}"><span class="lbl">${ii(I.label||"")}</span>${I.hint?`<span class="hint">${ii(I.hint)}</span>`:""}</button>`).join(""),n.appendChild(b);let M=v.getBoundingClientRect(),k=b.getBoundingClientRect(),P=M.right+4;P+k.width>window.innerWidth-8&&(P=Math.max(8,M.left-k.width-4));let B=Math.max(8,Math.min(M.top-4,window.innerHeight-k.height-8));b.style.left=`${P}px`,b.style.top=`${B}px`,b.style.visibility="visible",b.addEventListener("pointerenter",m),b.addEventListener("pointerleave",p),b.addEventListener("click",I=>{let W=I.target?.closest("button[data-sidx]");if(!W)return;let ee=Number(W.dataset.sidx),L=y[ee];this.closeMenu(),L?.run?.()}),v.classList.add("is-sub-open"),h=b,u=v};o.addEventListener("pointerover",v=>{let y=v.target?.closest("button[data-idx]");if(!y)return;let b=Number(y.dataset.idx),M=e[b];M?.submenu&&M.submenu.length>0?f(y,M.submenu):p()}),o.addEventListener("click",v=>{let y=v.target?.closest("button[data-idx]");if(!y)return;let b=Number(y.dataset.idx),M=e[b];if(M?.submenu&&M.submenu.length>0){f(y,M.submenu);return}this.closeMenu(),M?.run?.()})}handleContextMenu(e){if(e.shiftKey)return;let i=e.target;if(!i||Da(i))return;let s=i.closest('[data-testid="conversation-row-sidebar"]');if(s){let l=Na(s);if(!l)return;e.preventDefault(),e.stopPropagation(),this.renderMenu(this.buildSidebarMenu(l,e.clientX,e.clientY),e.clientX,e.clientY);return}let t=Oa(i);if(t){e.preventDefault(),e.stopPropagation(),this.renderMenu(this.buildFileMenu(t),e.clientX,e.clientY);return}if(i.closest('aside, nav, header, .surface-composer-card, [data-testid="agent-input-box"], [data-testid="sidebar"]'))return;let n=this.buildContentMenu(i);!n||n.length===0||(e.preventDefault(),e.stopPropagation(),this.renderMenu(n,e.clientX,e.clientY))}buildSidebarMenu(e,i,s){return[{label:"\u91CD\u547D\u540D\u2026",run:()=>this.openInlineRenameDialog(e.conversationId,e.title,i,s)},{label:"AI \u667A\u80FD\u8D77\u540D",run:()=>{this.cb.onAutoTitleAction({conversationId:e.conversationId,action:"apply"}),this.toast("\u6B63\u5728\u4F7F\u7528 AI \u751F\u6210\u6807\u9898\u2026")}},{label:"\u5207\u6362\u81EA\u52A8\u6807\u9898\u9501",run:()=>{this.cb.onAutoTitleAction({conversationId:e.conversationId,action:"toggle_lock"}),this.toast("\u5DF2\u5207\u6362\u81EA\u52A8\u6807\u9898\u9501")}},{divider:!0},{label:"\u590D\u5236\u6807\u9898",run:()=>{Ot(e.title),this.toast("\u5DF2\u590D\u5236\u5BF9\u8BDD\u6807\u9898")}},{label:"\u590D\u5236\u4F1A\u8BDD ID",run:()=>{Ot(e.conversationId),this.toast(`\u5DF2\u590D\u5236 ID\uFF1A${e.conversationId}`)}},{divider:!0},{label:"\u5F52\u6863\u5BF9\u8BDD",danger:!0,run:()=>{this.cb.onSessionAction({conversationId:e.conversationId,archived:!0}),this.toast("\u5DF2\u5F52\u6863\u5BF9\u8BDD")}},...e.kebabBtn?[{label:"\u66F4\u591A\u539F\u751F\u9009\u9879\u2026",run:()=>e.kebabBtn?.click()}]:[]]}buildFileMenu(e){let i=(this.cb.installedApps||[]).filter(n=>n.kind==="editor"),s=(this.cb.installedApps||[]).filter(n=>n.kind==="terminal"),t=[];for(let n of i)t.push({label:n.label,hint:e.line?`L${e.line}`:void 0,run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"open_with",appId:n.id,line:e.line,col:e.col})});i.length>0&&t.push({divider:!0}),t.push({label:"\u9ED8\u8BA4\u5E94\u7528",run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"default"})}),t.push({label:wo(),run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"reveal"})});for(let n of s)t.push({label:`\u5728 ${n.label} \u4E2D\u6253\u5F00`,run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"open_with",appId:n.id})});return[{label:"\u5F15\u7528\u5230\u8F93\u5165\u6846",run:()=>{this.cb.onFillComposer(`@${e.filePath}${e.line?`#L${e.line}`:""} `,"append")}},{label:"\u7528\u9ED8\u8BA4\u5E94\u7528\u6253\u5F00",run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"default"})},{label:"\u6253\u5F00\u65B9\u5F0F",submenu:t},{label:wo(),run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"reveal"})},{divider:!0},{label:"\u590D\u5236\u6587\u4EF6",run:()=>this.cb.onFileAction({filePath:e.rawUri,action:"copy_file"})},{label:"\u590D\u5236\u8DEF\u5F84",run:()=>{Ot(e.filePath),this.toast("\u5DF2\u590D\u5236\u5B8C\u6574\u8DEF\u5F84")}},{label:"\u590D\u5236\u6587\u4EF6\u540D",hint:e.fileName.length>14?`${e.fileName.slice(0,12)}\u2026`:e.fileName,run:()=>{Ot(e.fileName),this.toast(`\u5DF2\u590D\u5236 ${e.fileName}`)}}]}buildContentMenu(e){let i=(window.getSelection()?.toString()||"").trim(),s=e.closest("pre");if(s&&i.length===0){let o=(s.innerText||s.textContent||"").trim(),c=(s.querySelector("code")?.className||"").match(/language-([a-zA-Z0-9_-]+)/)?.[1]||"",d=s.parentElement?.classList.contains("agy-prism-code-folded");return[{label:"\u590D\u5236\u4EE3\u7801",run:()=>{Ot(o),this.toast("\u5DF2\u590D\u5236\u4EE3\u7801\u5757")}},{label:"\u5F15\u7528\u4EE3\u7801\u5230\u8F93\u5165\u6846",run:()=>this.cb.onFillComposer(`
\`\`\`${c}
${o.slice(0,1200)}
\`\`\`
`,"append")},{label:"\u7528 /btw \u8FFD\u95EE\u6B64\u4EE3\u7801",run:()=>this.cb.onFillComposer(`/btw \u8BF7\u89E3\u91CA\u8FD9\u6BB5${c?` ${c}`:""} \u4EE3\u7801\u7684\u5173\u952E\u903B\u8F91\uFF1A
\`\`\`${c}
${o.slice(0,600)}
\`\`\``,"append")},{label:"\u5BA1\u67E5\u5E76\u4F18\u5316\u4EE3\u7801",run:()=>this.cb.onFillComposer(`\u8BF7\u5BA1\u67E5\u8FD9\u6BB5\u4EE3\u7801\u662F\u5426\u5B58\u5728\u9690\u60A3\u5E76\u7ED9\u51FA\u7CBE\u7B80\u4F18\u5316\u5EFA\u8BAE\uFF1A
\`\`\`${c}
${o.slice(0,800)}
\`\`\``,"append")},{divider:!0},{label:d?"\u5C55\u5F00\u4EE3\u7801\u5757":"\u6298\u53E0\u4EE3\u7801\u5757",run:()=>s.parentElement?.classList.toggle("agy-prism-code-folded")}]}if(i.length>0)return[{label:"\u590D\u5236",run:()=>{Ot(i),this.toast("\u5DF2\u590D\u5236\u9009\u4E2D\u6587\u672C")}},{label:"\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE",run:()=>{let o=document.querySelector('[data-testid="selection-btw-button"]');o?o.click():this.cb.onFillComposer(`/btw \u5173\u4E8E\u300C${i.slice(0,180)}\u300D\uFF1A`,"append")}},{label:"\u5F15\u7528\u5230\u8F93\u5165\u6846",run:()=>this.cb.onFillComposer(`> ${i.slice(0,320).replace(/\n/g,`
> `)}

`,"append")},{label:"\u89E3\u91CA\u9009\u4E2D\u5185\u5BB9",run:()=>this.cb.onFillComposer(`\u8BF7\u7528\u7B80\u660E\u4E2D\u6587\u89E3\u91CA\u4E0B\u9762\u8FD9\u6BB5\u5185\u5BB9\uFF1A
> ${i.slice(0,320)}
`,"append")},{divider:!0},{label:"\u586B\u5165 /plan",run:()=>this.cb.onFillComposer("/plan ","replace_if_empty")},{label:"\u586B\u5165 /learn",run:()=>this.cb.onFillComposer("/learn ","replace_if_empty")},{label:"\u586B\u5165 /grill-me",run:()=>this.cb.onFillComposer("/grill-me ","replace_if_empty")}];let t=e.closest('[data-testid*="message"], [data-testid*="turn"], article, .prose, main');if(!t)return null;let n=za(t),l=(t.innerText||"").trim();return[{label:"\u53D1\u8D77 /btw \u4FA7\u8FB9\u8FFD\u95EE",run:()=>this.cb.onFillComposer("/btw ","replace_if_empty")},{label:"\u538B\u7F29\u5F53\u524D\u4E0A\u4E0B\u6587",hint:"/compact",run:()=>this.cb.onTriggerCompact()},...l.length>0&&l.length<3e4?[{label:"\u590D\u5236\u5F53\u524D\u6D88\u606F",run:()=>{Ot(l),this.toast("\u5DF2\u590D\u5236\u6D88\u606F\u5185\u5BB9")}}]:[],{divider:!0},{label:"\u6EDA\u52A8\u5230\u9876\u90E8",run:()=>n?.scrollTo({top:0,behavior:"smooth"})},{label:"\u6EDA\u52A8\u5230\u6700\u65B0\u6D88\u606F",run:()=>{n&&n.scrollTo({top:n.scrollHeight,behavior:"smooth"})}}]}destroy(){for(this.closeAll();this.disposers.length>0;)try{this.disposers.pop()?.()}catch{}}};var Pt="data-agy-prism-model-menu-effort",Qe=["low","medium","high","xhigh"],Pi={low:{zh:"\u4F4E",en:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF"},medium:{zh:"\u4E2D",en:"Medium",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003"},high:{zh:"\u9AD8",en:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406"},xhigh:{zh:"\u6781\u9AD8",en:"Extra High",desc:"\u6781\u9650\u661F\u4E91\u63A8\u5BFC"}},Ga=[{left:"6%",top:"32%",size:1.5,delay:"-0.2s",dur:"2.4s",dx:12,dy:-1.4},{left:"12%",top:"66%",size:2.2,delay:"-1.1s",dur:"2.9s",dx:15,dy:1.4,bright:!0},{left:"18%",top:"42%",size:1.3,delay:"-0.6s",dur:"2.1s",dx:11,dy:-1.1},{left:"24%",top:"60%",size:1.8,delay:"-1.6s",dur:"2.6s",dx:16,dy:1.3},{left:"30%",top:"34%",size:2.3,delay:"-0.4s",dur:"3.1s",dx:14,dy:-1.5,bright:!0},{left:"37%",top:"66%",size:1.5,delay:"-1.3s",dur:"2.2s",dx:13,dy:1.2},{left:"43%",top:"46%",size:1.9,delay:"-0.9s",dur:"2.7s",dx:15,dy:-1.3},{left:"49%",top:"56%",size:1.5,delay:"-1.8s",dur:"2.3s",dx:16,dy:1.4},{left:"56%",top:"36%",size:2.3,delay:"-0.5s",dur:"3.0s",dx:15,dy:-1.4,bright:!0},{left:"62%",top:"64%",size:1.6,delay:"-1.4s",dur:"2.5s",dx:13,dy:1.2},{left:"68%",top:"42%",size:2,delay:"-0.3s",dur:"2.8s",dx:14,dy:-1.3},{left:"74%",top:"58%",size:1.4,delay:"-1.2s",dur:"2.2s",dx:12,dy:1.1},{left:"80%",top:"38%",size:2.4,delay:"-0.8s",dur:"3.1s",dx:13,dy:-1.4,bright:!0},{left:"86%",top:"62%",size:1.6,delay:"-1.5s",dur:"2.5s",dx:11,dy:1.2},{left:"91%",top:"46%",size:1.5,delay:"-0.7s",dur:"2.3s",dx:10,dy:-1},{left:"95%",top:"54%",size:2,delay:"-1.9s",dur:"2.7s",dx:9,dy:1,bright:!0}];function Ss(a){let e=String(a||"").trim();return e?/\bxhigh\b|extra\s*high|\bmax\b|极高|超高/i.test(e)?"xhigh":/(?<!extra\s)\bhigh\b|(?<![极超])高(?:\s*$|\s*[)）])/i.test(e)?"high":/\bmedium\b|\bmed\b|(?:\s|[（(])中(?:\s*$|\s*[)）])/i.test(e)?"medium":/\blow\b|minimal|(?:\s|[（(])低(?:\s*$|\s*[)）])/i.test(e)?"low":null:null}function So(a){return String(a||"").replace(/\((?:extra\s*high|xhigh|high|medium|med|low|minimal|max|极高|超高|高|中|低)\)/gi,"").replace(/\b(?:extra\s*high|xhigh|high|medium|med|low|minimal|max)\b/gi,"").replace(/(?:极高|超高)\s*$/g,"").replace(/\s+(?:高|中|低)\s*$/g,"").replace(/\s+/g," ").trim()}function To(a,e){let i=a.filter(g=>!!g.label&&!g.disabled);if(i.length===0)return null;let s=String(e||"").trim(),t=i.find(g=>String(g.label||"").trim().toLowerCase()===s.toLowerCase())||i[0],n=s||String(t.label||""),l=So(n)||n,o=l.toLowerCase(),r=i.filter(g=>So(String(g.label||"")).toLowerCase()===o),c=r.length>0?r:[t],d={};for(let g of c){let p=Ss(String(g.label||""));p&&!d[p]&&(d[p]=g)}let h=Qe.filter(g=>!!d[g]),u=Ss(n)||Ss(String(t.label||""))||h[Math.min(1,Math.max(0,h.length-1))]||"medium";return{familyLabel:l,currentHeat:u,supportedHeats:h,variantByHeat:d}}function $o(a,e){if(a.length===0||a.includes(e))return e;let i=Qe.indexOf(e),s=a[0],t=99;for(let n of a){let l=Math.abs(Qe.indexOf(n)-i);l<t&&(t=l,s=n)}return s}function Ua(a){let e=a?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)",i=a?"#e6eaf2":"#1e293b",s=a?"#94a3b8":"#64748b",t=a?"#64748b":"#94a3b8",n=a?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.06)";return`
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
      color: ${s};
      transition: color 180ms ease;
    }
    .cm-wrap[data-heat="low"] .cm-bolt { color: ${a?"#38bdf8":"#0284c7"}; }
    .cm-wrap[data-heat="medium"] .cm-bolt { color: ${a?"#60a5fa":"#2563eb"}; }
    .cm-wrap[data-heat="high"] .cm-bolt { color: ${a?"#60a5fa":"#1a6ce7"}; }
    .cm-wrap[data-heat="xhigh"] .cm-bolt { color: ${a?"#c084fc":"#7c3aed"}; }

    .cm-label {
      font-size: 11.5px;
      font-weight: 550;
      color: ${s};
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
      background: ${a?"rgba(255, 255, 255, 0.11)":"rgba(15, 23, 42, 0.09)"};
      box-shadow: inset 0 1px 1.5px rgba(15, 23, 42, ${a?"0.42":"0.09"});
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
      background: ${a?"rgba(203, 213, 225, 0.62)":"rgba(100, 116, 139, 0.62)"};
      box-shadow: 0 0 0 1.5px ${a?"rgba(15, 23, 42, 0.42)":"rgba(255, 255, 255, 0.80)"};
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
      border: 1.2px dashed ${a?"rgba(148, 163, 184, 0.52)":"rgba(100, 116, 139, 0.52)"};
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
      box-shadow: 0 1.5px 4px rgba(15, 23, 42, ${a?"0.46":"0.22"}), 0 0 0 1px rgba(15, 23, 42, 0.08);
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
      color: ${a?"#60a5fa":"#2563eb"};
      cursor: pointer;
      white-space: nowrap;
      transition: color 180ms ease, opacity 140ms ease;
    }
    .cm-level:hover { opacity: 0.80; }
    .cm-wrap[data-heat="low"] .cm-level { color: ${a?"#7dd3fc":"#0284c7"}; }
    .cm-wrap[data-heat="medium"] .cm-level { color: ${a?"#60a5fa":"#2563eb"}; }
    .cm-wrap[data-heat="high"] .cm-level { color: ${a?"#60a5fa":"#1a6ce7"}; }
    .cm-wrap[data-heat="xhigh"] .cm-level {
      background: linear-gradient(90deg, ${a?"#818cf8, #c084fc, #f472b6":"#4338ca, #7c3aed, #a855f7"});
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .cm-level.is-fallback {
      background: none !important;
      color: ${a?"#fbbf24":"#b45309"} !important;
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
  `}var Li=class{constructor(e){this.opts=e}observer=null;scanTimer=null;mountedHosts=new Set;hostCleanups=new Map;keepAliveTimers=[];keepAliveCleanup=null;start(){this.scheduleScan(40),!(typeof MutationObserver>"u"||!document.body)&&(this.observer=new MutationObserver(()=>{this.scheduleScan(16)}),this.observer.observe(document.body,{childList:!0,subtree:!0}))}clearKeepAliveGuard(){for(let e of this.keepAliveTimers)window.clearTimeout(e);this.keepAliveTimers=[],this.keepAliveCleanup?.(),this.keepAliveCleanup=null}destroy(){this.scanTimer!==null&&(window.clearTimeout(this.scanTimer),this.scanTimer=null),this.clearKeepAliveGuard(),this.observer?.disconnect(),this.observer=null;for(let e of this.hostCleanups.values())e();this.hostCleanups.clear();for(let e of this.mountedHosts)e.remove();this.mountedHosts.clear();for(let e of document.querySelectorAll(`[${Pt}]`))e.remove()}scheduleScan(e){this.scanTimer===null&&(this.scanTimer=window.setTimeout(()=>{this.scanTimer=null,this.scanOpenModelMenus()},e))}isModelSelectorMenuCandidate(e){if(e.closest('[id^="agy-prism-l2-"], [data-agy-prism-inline-monitor], ['+Pt+"]")||e.getAttribute("role")==="tooltip")return!1;let i=e.getBoundingClientRect();if(i.width<200||i.height<140)return!1;let s=(e.textContent||"").trim();if(!s||s.length<24)return!1;let t=["gemini","claude","gpt-","orchestrator","\u4EFB\u52A1\u7F16\u6392\u5668","\u7F16\u6392\u5668"],n=0,l=s.toLowerCase();for(let c of t)l.includes(c)&&n++;let o=/view\s+usage|查看用量|查看使用|用量统计/i.test(s),r=/(?:^|\s)(?:模型|models?)(?:\s|$)/i.test(s.slice(0,40));return n>=2||n>=1&&(o||r)}findUsageFooterDirectChild(e){let i=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),s=i.nextNode();for(;s;){let t=(s.nodeValue||"").trim();if(/^(?:View Usage|查看用量|查看使用情况|用量统计)$/i.test(t)){let n=s.parentElement;for(;n&&n.parentElement&&n.parentElement!==e;)n=n.parentElement;if(n&&n.parentElement===e)return n}s=i.nextNode()}return null}findBestMenuContainer(e){let s=Array.from(e.querySelectorAll('[role="menu"], [role="listbox"], [data-side] > [data-open], [data-side] > [tabindex], [data-side] > div')).filter(t=>this.isModelSelectorMenuCandidate(t));return s.length===0?null:(s.sort((t,n)=>{let l=this.findUsageFooterDirectChild(t)?1:0,o=this.findUsageFooterDirectChild(n)?1:0;return l!==o?o-l:t.contains(n)?1:n.contains(t)?-1:0}),s[0]||null)}scanOpenModelMenus(){for(let i of Array.from(this.mountedHosts))i.isConnected||(this.hostCleanups.get(i)?.(),this.hostCleanups.delete(i),this.mountedHosts.delete(i));let e=document.querySelectorAll("[data-base-ui-portal], [data-floating-ui-portal], [data-radix-popper-content-wrapper]");for(let i of e){if(i.querySelector(`[${Pt}]`))continue;let s=this.findBestMenuContainer(i);s&&this.mountEffortSection(s)}}mountEffortSection(e){let i=this.opts.getHostModelContext();if(!i||i.modelOptions.length===0)return;let s=To(i.modelOptions,String(i.selectedModel?.label||""));if(!s)return;let t=document.createElement("div");t.setAttribute(Pt,"1"),t.style.cssText="display:block;width:100%;flex-shrink:0;";let n=L=>{L.stopPropagation()},l=L=>{L.key!=="Escape"&&L.stopPropagation()};t.addEventListener("pointerdown",n),t.addEventListener("mousedown",n),t.addEventListener("pointerup",n),t.addEventListener("mouseup",n),t.addEventListener("click",n),t.addEventListener("input",n),t.addEventListener("change",n),t.addEventListener("keydown",l);let o=t.attachShadow({mode:"open"}),r=this.opts.isDark(),c=Math.max(0,Qe.indexOf(s.currentHeat)),d=c/(Qe.length-1);o.innerHTML=`
      <style>${Ua(r)}</style>
      <div class="cm-wrap" data-heat="${s.currentHeat}" data-fx-paused="${this.opts.isAnimated()?"false":"true"}">
        <div class="cm-left" title="${s.familyLabel}">
          <span class="cm-bolt" aria-hidden="true">
            <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9.4 1.6L3.6 9h4.1l-1.1 5.4L12.4 7H8.3l1.1-5.4z"/>
            </svg>
          </span>
          <span class="cm-label">\u601D\u8003</span>
        </div>
        <div class="cm-slider" data-heat="${s.currentHeat}" style="--slider-ratio:${d.toFixed(4)};">
          <div class="cm-aura" aria-hidden="true"></div>
          <div class="cm-track" aria-hidden="true">
            <div class="cm-fill">
              <div class="cm-aurora"></div>
              <div class="cm-stream"></div>
              <div class="cm-flow"></div>
              <div class="cm-flow cm-flow-b"></div>
              <div class="cm-stars">
                ${Ga.map(L=>`<span class="cm-star${L.bright?" is-bright":""}" style="left:${L.left};top:${L.top};width:${L.size}px;height:${L.size}px;--sd:${L.delay};--st:${L.dur};--sx:${L.dx}px;--sy:${L.dy}px;"></span>`).join("")}
              </div>
            </div>
            <div class="cm-dots">
              ${Qe.map((L,N)=>`<span class="cm-dot" data-heat="${L}" style="--stop-ratio:${(N/(Qe.length-1)).toFixed(4)};"></span>`).join("")}
            </div>
            <div class="cm-thumb"></div>
          </div>
          <input
            type="range"
            class="cm-range"
            min="0"
            max="${Qe.length-1}"
            step="1"
            value="${c}"
            aria-label="\u601D\u8003\u7B49\u7EA7"
            aria-valuetext="${Pi[s.currentHeat].zh}\uFF1A${Pi[s.currentHeat].desc}"
          />
        </div>
        <div class="cm-right">
          <button type="button" class="cm-level" title="\u70B9\u51FB\u5207\u6362\u4E0B\u4E00\u601D\u8003\u7B49\u7EA7"></button>
        </div>
      </div>
    `;let h=o.querySelector(".cm-wrap"),u=o.querySelector(".cm-left"),g=o.querySelector(".cm-slider"),p=o.querySelector(".cm-range"),m=o.querySelector(".cm-level"),f=s,v=s.currentHeat,y=()=>{h.dataset.fxPaused=this.opts.isAnimated()?"false":"true"},b=(L,N="")=>{v=L;let E=Math.max(0,Qe.indexOf(L)),A=Qe.length-1,H=E/A,K=Pi[L];h.dataset.heat=L,g.dataset.heat=L,g.style.setProperty("--slider-ratio",H.toFixed(4)),p.value=String(E),p.setAttribute("aria-valuetext",`${K.zh} (${K.en})\uFF1A${K.desc}`),p.style.setProperty("--attr-min","0"),p.style.setProperty("--attr-max",String(A)),p.style.setProperty("--control-value",String(E)),u.title=`\u5F53\u524D\u6A21\u578B\uFF1A${f.familyLabel}`,N?(m.textContent=N,m.classList.add("is-fallback"),m.title=`${f.familyLabel} \xB7 ${N}`):(m.textContent=K.zh,m.classList.remove("is-fallback"),m.title=`${f.familyLabel} \xB7 ${K.zh}\uFF08${K.desc}\uFF09\xB7 \u70B9\u51FB\u5207\u6362\u4E0B\u4E00\u6863`);let J=f.supportedHeats;for(let Q of o.querySelectorAll(".cm-dot")){let F=Q.dataset.heat,le=Qe.indexOf(F),he=J.length===0||J.includes(F);Q.classList.toggle("is-passed",le<=E),Q.classList.toggle("is-active",F===L),Q.classList.toggle("is-dim",!he)}y()},M=!1,k=0,P=L=>{performance.now()>k||(typeof L.composedPath=="function"?L.composedPath():[L.target]).includes(t)||(L.stopImmediatePropagation(),L.preventDefault())};window.addEventListener("click",P,!0),this.hostCleanups.set(t,()=>{window.removeEventListener("click",P,!0)});let B=(L,N)=>{this.clearKeepAliveGuard();let E=e.hasAttribute("data-open"),A=!1,H=0,K=0,J=V=>{(typeof V.composedPath=="function"?V.composedPath():[V.target]).includes(t)||(A=!0,this.clearKeepAliveGuard())},Q=V=>{V.key==="Escape"&&(A=!0,this.clearKeepAliveGuard())};window.addEventListener("pointerdown",J,!0),window.addEventListener("keydown",Q,!0);let F=()=>!!(!e.isConnected||e.hasAttribute("data-closed")||e.hasAttribute("data-ending-style")||e.hasAttribute("hidden")||E&&!e.hasAttribute("data-open")||N()),le=()=>{if(!(A||L.length===0))for(let V of L)try{V()}catch{}},he=V=>{A||F()&&(L.length>0&&H<3&&(H++,le(),!V)||V&&K<1&&F()&&(K++,this.opts.reopenModelMenu?.()))},ae=new MutationObserver(()=>{he(!1)});return ae.observe(e,{attributes:!0,attributeFilter:["data-open","data-closed","data-ending-style","hidden"]}),this.keepAliveCleanup=()=>{ae.disconnect(),window.removeEventListener("pointerdown",J,!0),window.removeEventListener("keydown",Q,!0)},queueMicrotask(()=>he(!1)),this.keepAliveTimers.push(window.setTimeout(()=>he(!1),16),window.setTimeout(()=>he(!0),90),window.setTimeout(()=>he(!0),210),window.setTimeout(()=>he(!0),330),window.setTimeout(()=>this.clearKeepAliveGuard(),420)),le},I=L=>{let N=this.opts.getHostModelContext();if(N&&N.modelOptions.length>0){let he=To(N.modelOptions,String(N.selectedModel?.label||""));he&&(f=he)}let E=f.supportedHeats,A=$o(E,L),H=f.variantByHeat[A],K=E.length===1?"\u56FA\u5B9A":"";if(b(A,K),!H?.label)return;let J=this.opts.captureOpenMenuControllers?.(e)||[],Q=this.opts.captureTriggerOpenState?.()||(()=>!1),F=B(J,Q),le=this.opts.applyModelSwitch({targetLabel:String(H.label),targetModelId:H.modelId?String(H.modelId):void 0,targetEffort:A,keepMenuOpen:!0});F(),le.ok&&this.opts.onModelSwitched?.()};p.addEventListener("pointerdown",L=>{g.classList.remove("is-kb-focus"),M=!0;try{p.setPointerCapture(L.pointerId)}catch{}}),p.addEventListener("keydown",()=>{g.classList.add("is-kb-focus")}),p.addEventListener("blur",()=>{g.classList.remove("is-kb-focus")});let W=L=>{if(M){M=!1,k=performance.now()+180;try{p.hasPointerCapture(L.pointerId)&&p.releasePointerCapture(L.pointerId)}catch{}}};p.addEventListener("pointerup",W),p.addEventListener("pointercancel",W),p.addEventListener("input",()=>{let L=Number(p.value),N=Qe[Math.max(0,Math.min(Qe.length-1,Math.round(L)))]||"medium",E=f.supportedHeats,A=E.length>0&&!E.includes(N)?`\u2192${Pi[$o(E,N)].zh}`:"";b(N,A)}),p.addEventListener("change",()=>{I(v)}),m.addEventListener("mousedown",L=>{L.preventDefault()}),m.addEventListener("click",()=>{let L=f.supportedHeats.length>0?f.supportedHeats:Qe,N=L.indexOf(v),E=L[(N+1)%L.length]||"medium";I(E)}),b(s.currentHeat,s.supportedHeats.length===1?"\u56FA\u5B9A":"");let ee=this.findUsageFooterDirectChild(e);if(ee&&ee.parentElement===e){let L=ee.previousElementSibling,N=L&&(L.getAttribute("role")==="separator"||L.tagName==="HR"||L.textContent?.trim()===""&&L.getBoundingClientRect().height<=4);e.insertBefore(t,N&&L?L:ee)}else e.appendChild(t);this.mountedHosts.add(t)}};var Co=["aria-label","title","placeholder","data-placeholder","aria-placeholder","data-tooltip","aria-valuetext"],Eo="data-agy-prism-model-trigger",Po=["script","style","noscript","template","svg","canvas","pre","code","kbd","samp","var","textarea",'[contenteditable="true"]','[contenteditable=""]',"[data-lexical-editor]",".monaco-editor",".view-lines",".xterm",".cm-editor",".ProseMirror",".prose",".markdown",".markdown-body",'[role="code"]','[class*="shiki"]','[class*="hljs"]','[data-testid*="markdown"]','[data-testid*="message-content"]','[data-testid*="code-block"]','[data-testid*="code-view"]','[data-testid*="file-view"]','[data-testid*="diff-view"]',"[data-agy-prism-inline-monitor]","[data-agy-prism-model-menu-effort]","[data-agy-prism-hold-hint]","#agy-prism-l2-popover-host","#agy-prism-l2-mlab-host","#agy-prism-l2-hold-host","#agy-prism-l2-hold-hint-host","#agy-prism-l2-ctxmenu-host","#agy-prism-l2-ctx-menu","#agy-prism-l2-mascot-host","#agy-prism-l2-fx-canvas"].join(","),Ai=["script","style","noscript","template","svg","canvas","pre","code",".monaco-editor",".view-lines",".xterm",".cm-editor",'[role="code"]','[class*="shiki"]','[class*="hljs"]','[data-testid*="code-view"]','[data-testid*="file-view"]',"[data-agy-prism-inline-monitor]","[data-agy-prism-model-menu-effort]","[data-agy-prism-hold-hint]","#agy-prism-l2-popover-host","#agy-prism-l2-mlab-host","#agy-prism-l2-hold-host","#agy-prism-l2-hold-hint-host","#agy-prism-l2-ctxmenu-host","#agy-prism-l2-ctx-menu","#agy-prism-l2-mascot-host","#agy-prism-l2-fx-canvas"].join(",");function qa(a){if(!a)return!1;let e=!!(a.exact&&Object.keys(a.exact).length>0),i=Array.isArray(a.patterns)&&a.patterns.length>0;return e||i}var Rt=1,zt=3,Wa=11,Ya=1200,Xa=600,Va=120,Ka=10,ja=16;function si(a){return a.isConnected!==!1}var Hi=class{activePack=null;observer=null;flushTimer=null;continueRafId=null;clickRescanTimer=null;clickListenerAttached=!1;pendingRoots=new Set;scanStack=[];mutating=!1;origTexts=new WeakMap;lastAppliedTexts=new WeakMap;touchedTexts=new Set;multiTextElements=new WeakSet;origAttrs=new WeakMap;lastAppliedAttrs=new WeakMap;touchedElements=new Set;preservedTriggers=new Set;onDocumentClick=e=>{if(!this.activePack)return;let i=e.target,s=i&&typeof i.nodeType=="number"?i.nodeType===Rt?i:i.parentElement:null;s&&typeof s.closest=="function"&&s.closest(Ai)||(this.clickRescanTimer!==null&&clearTimeout(this.clickRescanTimer),this.clickRescanTimer=setTimeout(()=>{if(this.clickRescanTimer=null,!this.activePack||!document.body)return;let t=s&&si(s)&&typeof s.closest=="function"?s.closest('[role="dialog"], [aria-modal="true"], [role="tabpanel"], main')??document.body:document.body;this.pendingRoots.add(t),this.scheduleFlush(16)},140))};apply(e){if(this.clearTimers(),this.pendingRoots.clear(),this.scanStack.length=0,!qa(e)){this.stopObserver(),this.activePack=null,this.restoreAll();return}this.activePack=e,this.withMutationGuard(()=>{this.retranslateTrackedNodes(),document.body&&(this.scanStack.push(document.body),this.drainScanStack(Ya,Number.POSITIVE_INFINITY)),this.scanStack.length===0&&this.pruneDisconnected()}),this.ensureObserver(),this.scanStack.length>0&&this.scheduleContinuation()}destroy(){this.apply(null)}getStats(){return this.pruneDisconnected(),{activeLocale:this.activePack?.code??null,translatedTextCount:this.touchedTexts.size,translatedElementCount:this.touchedElements.size}}withMutationGuard(e){this.mutating=!0;try{e()}finally{this.observer?.takeRecords(),this.mutating=!1}}clearTimers(){this.flushTimer!==null&&(clearTimeout(this.flushTimer),this.flushTimer=null),this.continueRafId!==null&&typeof cancelAnimationFrame=="function"&&(cancelAnimationFrame(this.continueRafId),this.continueRafId=null),this.clickRescanTimer!==null&&(clearTimeout(this.clickRescanTimer),this.clickRescanTimer=null)}stopObserver(){this.observer&&(this.observer.disconnect(),this.observer=null),this.clickListenerAttached&&typeof document<"u"&&(document.removeEventListener("click",this.onDocumentClick,!0),this.clickListenerAttached=!1)}ensureObserver(){document.body&&(!this.observer&&typeof MutationObserver=="function"&&(this.observer=new MutationObserver(e=>{if(!(this.mutating||!this.activePack)){for(let i of e)if(i.type==="childList"){let s=!1;for(let t of i.addedNodes)t.nodeType===Rt?this.pendingRoots.add(t):t.nodeType===zt&&(s=!0,this.pendingRoots.add(t));if(!s){for(let t of i.removedNodes)if(t.nodeType===zt){s=!0;break}}s&&i.target&&i.target.nodeType===Rt&&this.pendingRoots.add(i.target)}else if(i.type==="characterData"){if(i.target){let s=i.target.parentElement;s&&(this.multiTextElements.has(s)||this.isPureMultiTextElement(s))?this.pendingRoots.add(s):this.pendingRoots.add(i.target)}}else i.type==="attributes"&&i.target&&this.pendingRoots.add(i.target);this.pendingRoots.size>0&&this.scheduleFlush(32)}}),this.observer.observe(document.body,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:[...Co]})),!this.clickListenerAttached&&typeof document.addEventListener=="function"&&(document.addEventListener("click",this.onDocumentClick,{capture:!0,passive:!0}),this.clickListenerAttached=!0))}scheduleFlush(e=32){this.flushTimer!==null||this.continueRafId!==null||(this.flushTimer=setTimeout(()=>{this.flushTimer=null,this.runFlushSlice()},e))}scheduleContinuation(){if(this.continueRafId!==null||this.flushTimer!==null)return;typeof requestAnimationFrame=="function"&&(typeof document>"u"||!document.hidden)?this.continueRafId=requestAnimationFrame(()=>{this.continueRafId=null,this.runFlushSlice()}):this.flushTimer=setTimeout(()=>{this.flushTimer=null,this.runFlushSlice()},16)}enqueuePendingRootsToStack(){if(this.pendingRoots.size===0)return;let e=[...this.pendingRoots].filter(s=>si(s));if(this.pendingRoots.clear(),e.length===0)return;let i=e;if(e.length>1&&e.length<=64){let s=e.filter(t=>t.nodeType===Rt);s.length>0&&(i=e.filter(t=>{for(let n of s)if(n!==t&&typeof n.contains=="function"&&n.contains(t))return!1;return!0}))}for(let s=i.length-1;s>=0;s--)this.scanStack.push(i[s])}runFlushSlice(){if(!this.activePack){this.pendingRoots.clear(),this.scanStack.length=0;return}this.enqueuePendingRootsToStack(),this.scanStack.length!==0&&(this.withMutationGuard(()=>{this.drainScanStack(Xa,Ka),this.scanStack.length===0&&this.pendingRoots.size===0&&this.pruneDisconnected()}),(this.scanStack.length>0||this.pendingRoots.size>0)&&this.scheduleContinuation())}drainScanStack(e,i){let s=typeof performance<"u"&&typeof performance.now=="function"?performance.now():0,t=new Set,n=0;for(;this.scanStack.length>0&&n<e&&!(n>=Va&&i<Number.POSITIVE_INFINITY&&s>0&&performance.now()-s>=i);){let l=this.scanStack.pop();if(si(l)){if(l.nodeType===zt){let o=l,r=o.parentElement;r&&(this.multiTextElements.has(r)||this.isPureMultiTextElement(r))?t.has(r)||(t.add(r),this.processMultiTextElement(r)):this.processTextNode(o),n++}else if(l.nodeType===Rt){let o=l;if(typeof o.closest=="function"&&o.closest(Ai))continue;if(this.processElementAttributes(o),n++,this.isPureMultiTextElement(o)){t.add(o),this.processMultiTextElement(o);continue}let r=o.childNodes;for(let d=r.length-1;d>=0;d--){let h=r[d];if(h.nodeType===Rt){let u=h;if(typeof u.matches=="function"&&u.matches(Ai))continue;this.scanStack.push(u)}else h.nodeType===zt&&this.scanStack.push(h)}let c=o.shadowRoot;if(c&&c.childNodes)for(let d=c.childNodes.length-1;d>=0;d--){let h=c.childNodes[d];(h.nodeType===Rt||h.nodeType===zt)&&this.scanStack.push(h)}}else if(l.nodeType===Wa){let o=l.childNodes;for(let r=o.length-1;r>=0;r--){let c=o[r];(c.nodeType===Rt||c.nodeType===zt)&&this.scanStack.push(c)}}}}}retranslateTrackedNodes(){let e=new Set;for(let i of[...this.touchedTexts]){if(!si(i)){this.touchedTexts.delete(i);continue}let s=i.parentElement;s&&(this.multiTextElements.has(s)||this.isPureMultiTextElement(s))?e.has(s)||(e.add(s),this.processMultiTextElement(s)):this.processTextNode(i)}for(let i of[...this.touchedElements]){if(!si(i)){this.touchedElements.delete(i);continue}this.processElementAttributes(i)}}isPureMultiTextElement(e){let i=e.childNodes?.length??0;if(i<2||i>ja)return!1;for(let s=0;s<i;s++)if(e.childNodes[s].nodeType!==zt)return!1;return!(typeof e.closest=="function"&&e.closest(Po))}processMultiTextElement(e){let i=this.activePack;if(!i||!this.isPureMultiTextElement(e))return;let s=[],t=[];for(let o=0;o<e.childNodes.length;o++){let r=e.childNodes[o];s.push(r);let c=r.nodeValue??"",d=this.lastAppliedTexts.get(r),h;this.origTexts.has(r)&&d===c?h=this.origTexts.get(r):(h=c,this.origTexts.set(r,h)),t.push(h)}let n=t.join(""),l=n.trim();if(l&&l.length<=ei){let o=wi(n,i);if(o!==n){this.multiTextElements.add(e);for(let r=0;r<s.length;r++){let c=s[r],d=r===0?o:"";c.nodeValue!==d&&(c.nodeValue=d),this.lastAppliedTexts.set(c,d),this.touchedTexts.add(c)}return}}if(this.multiTextElements.has(e))for(let o=0;o<s.length;o++){let r=s[o],c=t[o];this.lastAppliedTexts.get(r)===(r.nodeValue??"")&&r.nodeValue!==c&&(r.nodeValue=c),this.lastAppliedTexts.delete(r),this.touchedTexts.delete(r)}for(let o of s)this.processTextNode(o)}processTextNode(e){let i=this.activePack;if(!i)return;let s=e.parentElement;if(!s||typeof s.closest=="function"&&s.closest(Po))return;let t=e.nodeValue??"",n=t.trim();if(!n||n.length>ei)return;let l=this.lastAppliedTexts.get(e),o;this.origTexts.has(e)&&l===t?o=this.origTexts.get(e):(o=t,this.origTexts.set(e,o));let r=wi(o,i);r!==t&&(e.nodeValue=r),r!==o?(this.lastAppliedTexts.set(e,r),this.touchedTexts.add(e)):(this.lastAppliedTexts.delete(e),this.touchedTexts.delete(e))}processElementAttributes(e){let i=this.activePack;if(!i||typeof e.closest=="function"&&e.closest(Ai))return;let s=!1,t=this.origAttrs.get(e),n=this.lastAppliedAttrs.get(e);for(let l of Co){if(!e.hasAttribute(l))continue;let o=e.getAttribute(l)??"",r=o.trim();if(!r||r.length>ei)continue;let c=n?.get(l),d;t?.has(l)&&c===o?d=t.get(l):(d=o,t||(t=new Map,this.origAttrs.set(e,t)),t.set(l,d));let h=wi(d,i);h!==o&&(l==="aria-label"&&d.startsWith("Select model")&&!e.hasAttribute("data-testid")&&(e.setAttribute(Eo,"1"),this.preservedTriggers.add(e)),e.setAttribute(l,h)),h!==d?(n||(n=new Map,this.lastAppliedAttrs.set(e,n)),n.set(l,h),s=!0):n&&n.delete(l)}s||n&&n.size>0?this.touchedElements.add(e):this.touchedElements.delete(e)}restoreAll(){this.withMutationGuard(()=>{for(let e of this.touchedTexts){if(!e.isConnected)continue;let i=this.origTexts.get(e),s=this.lastAppliedTexts.get(e);i!==void 0&&s!==void 0&&e.nodeValue===s&&(e.nodeValue=i),this.lastAppliedTexts.delete(e)}this.touchedTexts.clear();for(let e of this.touchedElements){if(!e.isConnected)continue;let i=this.origAttrs.get(e),s=this.lastAppliedAttrs.get(e);if(i&&s){for(let[t,n]of s.entries()){let l=i.get(t);l!==void 0&&e.getAttribute(t)===n&&e.setAttribute(t,l)}s.clear()}}this.touchedElements.clear();for(let e of this.preservedTriggers)e.isConnected&&e.removeAttribute(Eo);this.preservedTriggers.clear()})}pruneDisconnected(){for(let e of this.touchedTexts)e.isConnected||this.touchedTexts.delete(e);for(let e of this.touchedElements)e.isConnected||this.touchedElements.delete(e);for(let e of this.preservedTriggers)e.isConnected||this.preservedTriggers.delete(e)}};var Bi="agy-prism-l2-composer-aurora",Lo={prism:{primary:"#34d399",secondary:"#2dd4bf",tertiary:"#38bdf8",quaternary:"#818cf8",highlight:"#c084fc"},iris:{primary:"#a78bfa",secondary:"#ec4899",tertiary:"#38bdf8",quaternary:"#6366f1",highlight:"#f472b6"},amber:{primary:"#fbbf24",secondary:"#fb7185",tertiary:"#2dd4bf",quaternary:"#f59e0b",highlight:"#fdba74"},cobalt:{primary:"#3b82f6",secondary:"#22d3ee",tertiary:"#818cf8",quaternary:"#2dd4bf",highlight:"#93c5fd"},model:{primary:"#14b8a6",secondary:"#38bdf8",tertiary:"#a78bfa",quaternary:"#f472b6",highlight:"#34d399"}};function Ja(a){return Lo[a||"prism"]||Lo.prism}var Za=100,Qa=14,en=21,ht=64,tn=200,sn=16;function oi(a){let e=a.replace("#",""),i=Number.parseInt(e,16);return Number.isFinite(i)?[i>>16&255,i>>8&255,i&255]:[45,212,191]}function Ts(a){let e=a/255;return e<=.04045?e/12.92:Math.pow((e+.055)/1.055,2.4)}function $s(a){let e=Math.max(0,Math.min(1,a)),i=e<=.0031308?12.92*e:1.055*Math.pow(e,1/2.4)-.055;return Math.round(Math.max(0,Math.min(1,i))*255)}function Ao(a){let e=Ts(a[0]),i=Ts(a[1]),s=Ts(a[2]),t=Math.cbrt(.4122214708*e+.5363325363*i+.0514459929*s),n=Math.cbrt(.2119034982*e+.6806995451*i+.1073969566*s),l=Math.cbrt(.0883024619*e+.2817188376*i+.6299787005*s);return[.2104542553*t+.793617785*n-.0040720468*l,1.9779984951*t-2.428592205*n+.4505937099*l,.0259040371*t+.7827717662*n-.808675766*l]}function on(a){let[e,i,s]=a,t=e+.3963377774*i+.2158037573*s,n=e-.1055613458*i-.0638541728*s,l=e-.0894841775*i-1.291485548*s,o=t*t*t,r=n*n*n,c=l*l*l;return[$s(4.0767416621*o-3.3077115913*r+.2309699292*c),$s(-1.2684380046*o+2.6097574011*r-.3413193965*c),$s(-.0041960863*o-.7034186147*r+1.707614701*c)]}function an(a){return[oi(a.primary),oi(a.tertiary),oi(a.quaternary),oi(a.highlight),oi(a.secondary)]}var nn={success:[[16,185,129],[45,212,191],[52,211,153],[110,231,183],[5,150,105]],warning:[[245,158,11],[251,191,36],[251,146,60],[253,230,138],[217,119,6]],error:[[225,29,72],[244,63,94],[251,113,133],[253,164,175],[190,18,60]]};function rn(a,e){let i=a.length,t=(e%1+1)%1*i,n=Math.floor(t)%i,l=(n+1)%i,o=t-Math.floor(t),r=.5-.5*Math.cos(o*Math.PI),c=Ao(a[n]),d=Ao(a[l]);return on([c[0]+(d[0]-c[0])*r,c[1]+(d[1]-c[1])*r,c[2]+(d[2]-c[2])*r])}function ln(a,e){let i=Math.PI*2,s=3*(a-e*.95),t=5*(a-e*1.08)+.27,n=7*(a-e*1.22)+.61,l=Math.pow(.5+.5*Math.sin(s*i),1.85),o=Math.pow(.5+.5*Math.sin(t*i),2.15),r=Math.pow(.5+.5*Math.sin(n*i),2.45);return Math.min(1.2,l*.48+o*.46+r*.22)}function cn(a,e){let i=Math.PI*2,s=3*(a-e*.72)+.42,t=5*(a-e*.88)+.13,n=Math.pow(.5+.5*Math.sin(s*i),1.9),l=Math.pow(.5+.5*Math.sin(t*i),2.25);return Math.min(1.15,n*.56+l*.5)}function dn(a){return typeof a!="number"||!Number.isFinite(a)||a<=0?1:Math.max(.2,Math.min(5,Math.round(a/Za*1e3)/1e3))}function hn(a){return!!a.closest('[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"], [data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]')}function pn(){let a=document.querySelectorAll('.surface-composer-card, [data-testid="agent-input-box"], .surface-composer'),e=null;for(let i=0;i<a.length;i++){let s=a[i];if(hn(s))continue;let t=s.getBoundingClientRect();if(!(t.width<120||t.height<36)&&!(t.bottom<0||t.top>window.innerHeight||t.right<0||t.left>window.innerWidth)){if(s.classList.contains("surface-composer-card"))return s;e||(e=s)}}return e}function un(a,e,i,s,t,n){let l=Math.max(0,Math.min(t,i/2,s/2)),o=Math.max(0,i-2*l),r=Math.max(0,s-2*l),c=Math.PI*l/2,d=2*o+2*r+4*c;if(d<=0)return[];let h=[o,o+c,o+c+r,o+2*c+r,2*o+2*c+r,2*o+3*c+r,2*o+3*c+2*r,d],u=[];for(let g=0;g<n;g++){let p=g/n,m=p*d,f=a,v=e,y=0,b=-1;if(m<h[0])f=a+l+m,v=e,y=0,b=-1;else if(m<h[1]){let M=-Math.PI/2+(m-h[0])/Math.max(1e-4,c)*(Math.PI/2);y=Math.cos(M),b=Math.sin(M),f=a+i-l+y*l,v=e+l+b*l}else if(m<h[2])f=a+i,v=e+l+(m-h[1]),y=1,b=0;else if(m<h[3]){let M=(m-h[2])/Math.max(1e-4,c)*(Math.PI/2);y=Math.cos(M),b=Math.sin(M),f=a+i-l+y*l,v=e+s-l+b*l}else if(m<h[4])f=a+i-l-(m-h[3]),v=e+s,y=0,b=1;else if(m<h[5]){let M=Math.PI/2+(m-h[4])/Math.max(1e-4,c)*(Math.PI/2);y=Math.cos(M),b=Math.sin(M),f=a+l+y*l,v=e+s-l+b*l}else if(m<h[6])f=a,v=e+s-l-(m-h[5]),y=-1,b=0;else{let M=Math.PI+(m-h[6])/Math.max(1e-4,c)*(Math.PI/2);y=Math.cos(M),b=Math.sin(M),f=a+l+y*l,v=e+l+b*l}u.push({x:f,y:v,nx:y,ny:b,u:p})}return u}function Ri(a,e){let i=e.length;if(i<3)return;let s=e[i-1],t=e[0];a.moveTo((s.x+t.x)*.5,(s.y+t.y)*.5);for(let n=0;n<i;n++){let l=e[n],o=e[(n+1)%i];a.quadraticCurveTo(l.x,l.y,(l.x+o.x)*.5,(l.y+o.y)*.5)}a.closePath()}function Cs(a,e,i,s,t,n){let l=Math.max(0,Math.min(n,s/2,t/2));if(a.beginPath(),typeof a.roundRect=="function"){a.roundRect(e,i,s,t,l);return}a.moveTo(e+l,i),a.arcTo(e+s,i,e+s,i+t,l),a.arcTo(e+s,i+t,e,i+t,l),a.arcTo(e,i+t,e,i,l),a.arcTo(e,i,e+s,i,l),a.closePath()}function mn(a){let e=a.getBoundingClientRect();if(e.width<120||e.height<36)return null;let i=Number.parseFloat(window.getComputedStyle(a).borderTopLeftRadius||""),s=Number.isFinite(i)?Math.max(8,Math.min(28,Math.round(i))):16,t=null,n=a.parentElement;for(let m=0;m<3&&n&&n!==document.body;m++){let f=n.getBoundingClientRect(),v=e.left-f.left,y=f.right-e.right,b=e.top-f.top,M=f.bottom-e.bottom,k=Math.min(v,y,b,M),P=Math.max(v,y,b,M);if(k>=2&&P<=16){let B=Number.parseFloat(window.getComputedStyle(n).borderTopLeftRadius||""),I=Number.isFinite(B)&&B>0?Math.max(s+2,Math.min(36,Math.round(B))):Math.round(s+(v+b)/2);t={x:f.left,y:f.top,w:f.width,h:f.height,r:I};break}n=n.parentElement}t||(t={x:e.left-6,y:e.top-6,w:e.width+12,h:e.height+12,r:s+6});let l=Math.round(t.x*2)/2,o=Math.round(t.y*2)/2,r=Math.round(t.w*2)/2,c=Math.round(t.h*2)/2,d=Math.round(e.left*2)/2,h=Math.round(e.top*2)/2,u=Math.round(e.width*2)/2,g=Math.round(e.height*2)/2,p=Math.max(3,(d-l+(l+r-(d+u))+(h-o)+(o+c-(h+g)))/4);return{outer:{x:l,y:o,w:r,h:c,r:t.r},inner:{x:d,y:h,w:u,h:g,r:s},gapWidth:Math.round(p*2)/2}}function fn(a){let e=0,i=a;for(;i&&i!==document.body;){let l=window.getComputedStyle(i).zIndex,o=Number.parseInt(l,10);Number.isFinite(o)&&o>e&&(e=o),i=i.parentElement}let s=2147482360,t=document.querySelectorAll('[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]');for(let l=0;l<t.length;l++){let o=t[l].getBoundingClientRect();if(o.width<=0||o.height<=0)continue;let r=Number.parseInt(window.getComputedStyle(t[l]).zIndex,10);Number.isFinite(r)&&r>0&&r<s&&(s=r)}let n=Math.max(15,e+1);return Math.max(1,Math.min(n,s-1))}var Es=class{canvas=null;ctx=null;waveCanvas=null;waveCtx=null;observedEl=null;resizeObserver=null;rafId=null;layoutResumeTimer=null;layoutPauseUntilMs=0;state="idle";visualStage="idle";fadeStartMs=0;holdUntilMs=0;fadeDurationMs=1500;masterOpacity=0;phase=0;lastTickMs=0;lastGeomCheckMs=0;targetSpeedRate=1;currentSpeedRate=1;destroyed=!1;lastGeomKey="";lastZIndex=-1;canvasW=0;canvasH=0;geom=null;outerSamples=[];waveOuterPts=[];waveMidPts=[];wavePrimaryPts=[];waveRimInnerPts=[];isDark;subtle;baseLapSec;workingStops;activeStops;disposers=[];constructor(e){let i=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??!1;if(this.isDark=e.themeMode==="host"?!document.body.classList.contains("theme-light"):!Qt(e.themeMode),this.subtle=e.motionLevel==="subtle",this.baseLapSec=this.subtle?en:Qa,this.workingStops=an(Ja(e.accentPreset)),this.activeStops=this.workingStops,!e.enabled||e.motionLevel==="off"||i)return;document.getElementById(Bi)?.remove();let s=document.createElement("canvas");s.id=Bi,s.dataset.state="idle",s.setAttribute("aria-hidden","true"),s.style.cssText="position:fixed;left:0;top:0;pointer-events:none;z-index:18;display:none;will-change:transform;",s.style.setProperty("--aurora-speed-rate","1"),document.body.appendChild(s),this.canvas=s,this.ctx=s.getContext("2d");let t=document.createElement("canvas");this.waveCanvas=t,this.waveCtx=t.getContext("2d"),typeof ResizeObserver<"u"&&(this.resizeObserver=new ResizeObserver(()=>{this.isActive()&&this.syncGeometry()}));let n=()=>{this.isActive()&&this.syncGeometry()},l=()=>{document.hidden?this.suspendVisual():this.state==="working"&&this.ensureLoop()},o=(r,c,d,h)=>{r.addEventListener(c,d,h),this.disposers.push(()=>r.removeEventListener(c,d,h))};o(window,"resize",n,{passive:!0}),o(window,"scroll",n,{passive:!0,capture:!0}),o(document,"visibilitychange",l)}isActive(){return this.state!=="idle"||this.masterOpacity>.004}setVisualStage(e){this.visualStage=e,this.canvas&&(this.canvas.dataset.state=e)}setStreamingTps(e){if(this.destroyed||!this.canvas)return;let i=dn(e);this.targetSpeedRate=i,this.canvas.style.setProperty("--aurora-speed-rate",String(i))}getSpeedRate(){return this.targetSpeedRate}setState(e){if(this.destroyed||!this.canvas)return;let i=this.visualStage.startsWith("fading-")||this.visualStage==="success"||this.visualStage==="warning"||this.visualStage==="error";if(e==="idle"&&i||e===this.state&&e!=="success"&&e!=="error")return;let s=performance.now();if(this.state=e,e==="idle"){if(this.masterOpacity<=.004&&this.canvas.style.display==="none"){this.setVisualStage("idle"),this.stopLoop();return}this.holdUntilMs=0,this.fadeStartMs=s,this.fadeDurationMs=1500,this.setVisualStage("fading-idle"),this.ensureLoop();return}if(e==="working"){this.activeStops=this.workingStops,this.holdUntilMs=0,this.fadeStartMs=0,this.setVisualStage("working"),this.ensureLoop();return}this.activeStops=nn[e],this.holdUntilMs=s+(this.masterOpacity>.2?260:400),this.fadeStartMs=0,this.fadeDurationMs=e==="success"?1800:1650,this.setVisualStage(e),this.ensureLoop()}pauseForLayoutShift(e=460){if(this.destroyed||!this.canvas)return;let i=performance.now();this.layoutPauseUntilMs=Math.max(this.layoutPauseUntilMs,i+e),this.suspendVisual(),this.layoutResumeTimer!==null&&window.clearTimeout(this.layoutResumeTimer),this.layoutResumeTimer=window.setTimeout(()=>{this.layoutResumeTimer=null,!(this.destroyed||document.hidden)&&this.state==="working"&&this.ensureLoop()},e+40)}suspendVisual(){this.stopLoop()}stopLoop(){this.rafId!==null&&(window.cancelAnimationFrame(this.rafId),this.rafId=null),this.ctx&&this.ctx.clearRect(0,0,this.canvasW,this.canvasH),this.canvas&&this.canvas.style.display!=="none"&&(this.canvas.style.display="none")}ensureLoop(){if(this.destroyed||!this.canvas||!this.ctx||document.hidden||performance.now()<this.layoutPauseUntilMs||(this.syncGeometry()&&this.canvas.style.display==="none"&&(this.canvas.style.display="block"),this.rafId!==null))return;this.lastTickMs=performance.now();let i=s=>{if(this.destroyed||document.hidden||s<this.layoutPauseUntilMs){this.stopLoop();return}if(s-this.lastTickMs<sn){this.rafId=window.requestAnimationFrame(i);return}let t=Math.min(.06,Math.max(.001,(s-this.lastTickMs)/1e3));this.lastTickMs=s,s-this.lastGeomCheckMs>=140&&(this.lastGeomCheckMs=s,this.syncGeometry()),this.renderFrame(s,t)?this.rafId=window.requestAnimationFrame(i):(this.state="idle",this.setVisualStage("idle"),this.stopLoop())};this.rafId=window.requestAnimationFrame(i)}syncGeometry(){if(!this.canvas||!this.ctx)return!1;let e=pn();if(!e)return this.canvas.style.display!=="none"&&(this.canvas.style.display="none"),this.geom=null,!1;if(e!==this.observedEl){if(this.observedEl&&this.resizeObserver)try{this.resizeObserver.unobserve(this.observedEl)}catch{}this.observedEl=e,this.resizeObserver?.observe(e)}let i=mn(e);if(!i)return this.canvas.style.display!=="none"&&(this.canvas.style.display="none"),this.geom=null,!1;this.geom=i;let{outer:s,inner:t}=i,n=`${s.x}|${s.y}|${s.w}|${s.h}|${s.r}|${t.x}|${t.y}|${t.w}|${t.h}|${t.r}`;if(n!==this.lastGeomKey){this.lastGeomKey=n;let o=Math.ceil(s.w+ht*2),r=Math.ceil(s.h+ht*2),c=Math.max(1,Math.min(window.devicePixelRatio||1,1.5));this.canvasW=o,this.canvasH=r,this.canvas.style.width=`${o}px`,this.canvas.style.height=`${r}px`,this.canvas.style.transform=`translate3d(${s.x-ht}px, ${s.y-ht}px, 0)`;let d=Math.round(o*c),h=Math.round(r*c);(this.canvas.width!==d||this.canvas.height!==h)&&(this.canvas.width=d,this.canvas.height=h),this.ctx.setTransform(c,0,0,c,0,0),this.waveCanvas&&this.waveCtx&&((this.waveCanvas.width!==d||this.waveCanvas.height!==h)&&(this.waveCanvas.width=d,this.waveCanvas.height=h),this.waveCtx.setTransform(c,0,0,c,0,0));let u=ht,g=ht;this.outerSamples=un(u,g,s.w,s.h,s.r,tn);let p=()=>this.outerSamples.map(m=>({x:m.x,y:m.y}));this.waveOuterPts=p(),this.waveMidPts=p(),this.wavePrimaryPts=p(),this.waveRimInnerPts=p()}let l=fn(e);return l!==this.lastZIndex&&(this.lastZIndex=l,this.canvas.style.zIndex=String(l)),this.canvas.style.display!=="block"&&this.isActive()&&performance.now()>=this.layoutPauseUntilMs&&(this.canvas.style.display="block"),!0}renderFrame(e,i){let s=this.ctx,t=this.geom;if(!s||!t||this.outerSamples.length===0)return this.state==="working";if(this.currentSpeedRate+=(this.targetSpeedRate-this.currentSpeedRate)*Math.min(1,i*6),this.phase+=i*this.currentSpeedRate/this.baseLapSec,this.state==="working")this.masterOpacity=Math.min(1,this.masterOpacity+i*2.4);else if(this.holdUntilMs>0&&e<this.holdUntilMs)this.masterOpacity=Math.min(1,this.masterOpacity+i*3.2);else{this.fadeStartMs===0&&(this.fadeStartMs=e,(this.state==="success"||this.state==="warning"||this.state==="error")&&this.setVisualStage(`fading-${this.state}`));let ae=Math.min(1,(e-this.fadeStartMs)/Math.max(200,this.fadeDurationMs));if(this.masterOpacity=Math.pow(1-ae,2.2),ae>=1||this.masterOpacity<=.004)return this.masterOpacity=0,s.clearRect(0,0,this.canvasW,this.canvasH),!1}let n=this.masterOpacity,l=this.activeStops,o=this.phase,r=(o%1+1)%1,{outer:c,inner:d}=t,h=ht,u=ht,g=ht+(d.x-c.x),p=ht+(d.y-c.y),m=h+c.w/2,f=u+c.h/2,v=Math.max(1,c.w/2),y=Math.max(1,c.h/2),b=(v+ht)/v,M=(y+ht)/y;s.clearRect(0,0,this.canvasW,this.canvasH);let k=ae=>{if(typeof ae.createConicGradient=="function"){let Oe=ae.createConicGradient(r*Math.PI*2,0,0),ce=24;for(let xe=0;xe<=ce;xe++){let ve=xe/ce,[Be,st,Le]=rn(l,ve);Oe.addColorStop(ve,`rgb(${Be},${st},${Le})`)}return Oe}let[V,Me,Ce]=l[0];return`rgb(${V},${Me},${Ce})`},P=k(s),B=this.waveCtx,I=this.waveCanvas,W=B?k(B):P,ee=this.subtle?10:16.5,L=this.subtle?7.5:12.2,N=this.subtle?6.5:10.8,E=this.subtle?1.8:2.8,A=this.outerSamples.length;for(let ae=0;ae<A;ae++){let V=this.outerSamples[ae],Me=ln(V.u,o),Ce=cn(V.u,o),Oe=1.5+(Me*.68+Ce*.42)*ee,ce=.5+Ce*L,xe=Me*N,ve=Math.max(0,(Me-.24)/.76),Be=Math.max(0,xe-ve*E);this.waveOuterPts[ae].x=V.x+V.nx*Oe,this.waveOuterPts[ae].y=V.y+V.ny*Oe,this.waveMidPts[ae].x=V.x+V.nx*ce,this.waveMidPts[ae].y=V.y+V.ny*ce,this.wavePrimaryPts[ae].x=V.x+V.nx*xe,this.wavePrimaryPts[ae].y=V.y+V.ny*xe,this.waveRimInnerPts[ae].x=V.x+V.nx*Be,this.waveRimInnerPts[ae].y=V.y+V.ny*Be}let H=(ae,V,Me,Ce,Oe="source-over")=>{if(!(Me<=.002)){if(B&&I){B.clearRect(0,0,this.canvasW,this.canvasH),B.save(),B.beginPath(),Ri(B,ae),V?(Ri(B,V),B.clip("evenodd")):B.clip(),B.translate(m,f),B.scale(v,y),B.fillStyle=W,B.fillRect(-b,-M,b*2,M*2),B.restore(),s.save(),s.globalCompositeOperation=Oe,s.globalAlpha=Me,Ce>0&&"filter"in s&&(s.filter=`blur(${Ce}px)`),s.drawImage(I,0,0,this.canvasW,this.canvasH),s.restore();return}s.save(),s.globalCompositeOperation=Oe,s.beginPath(),Ri(s,ae),V?(Ri(s,V),s.clip("evenodd")):s.clip(),s.translate(m,f),s.scale(v,y),s.globalAlpha=Me,s.fillStyle=P,s.fillRect(-b,-M,b*2,M*2),s.restore()}},K=(this.isDark?this.subtle?.28:.42:this.subtle?.24:.36)*n;H(this.waveOuterPts,null,K,this.subtle?7.5:10.5);let J=(this.isDark?this.subtle?.34:.48:this.subtle?.28:.42)*n;H(this.waveMidPts,null,J,this.subtle?3.2:4.4);let Q=(this.isDark?this.subtle?.44:.62:this.subtle?.36:.54)*n;H(this.wavePrimaryPts,null,Q,this.subtle?1.5:2);let F=(this.isDark?this.subtle?.28:.4:this.subtle?.34:.48)*n;H(this.wavePrimaryPts,this.waveRimInnerPts,F,this.subtle?.8:1.1,this.isDark?"lighter":"source-over");let le=(this.isDark?this.subtle?.58:.82:this.subtle?.46:.66)*n;s.save(),Cs(s,h,u,c.w,c.h,c.r),s.clip(),s.translate(m,f),s.scale(v,y),s.globalAlpha=le,s.fillStyle=P,s.fillRect(-b,-M,b*2,M*2),s.restore();let he=(this.isDark?this.subtle?.28:.4:this.subtle?.24:.34)*n;return s.save(),Cs(s,g-1.5,p-1.5,d.w+3,d.h+3,d.r+1.5),s.clip(),s.translate(m,f),s.scale(v,y),s.globalAlpha=he,s.fillStyle=P,s.fillRect(-b,-M,b*2,M*2),s.restore(),s.save(),s.globalCompositeOperation="destination-out",s.globalAlpha=1,s.fillStyle="#000",Cs(s,g+.5,p+.5,d.w-1,d.h-1,Math.max(0,d.r-.5)),s.fill(),s.restore(),!0}destroy(){for(this.destroyed=!0,this.stopLoop(),this.layoutResumeTimer!==null&&(window.clearTimeout(this.layoutResumeTimer),this.layoutResumeTimer=null),this.resizeObserver?.disconnect(),this.resizeObserver=null,this.observedEl=null;this.disposers.length>0;)try{this.disposers.pop()?.()}catch{}this.canvas?.remove(),this.canvas=null,this.ctx=null,this.waveCanvas=null,this.waveCtx=null,this.waveOuterPts=[],this.waveMidPts=[],this.wavePrimaryPts=[],this.waveRimInnerPts=[]}},Ho={prism:{rgb:"45, 212, 191",hex:"#2dd4bf",hex2:"#38bdf8",rgb2:"56, 189, 248",fg:"#042f2e"},iris:{rgb:"139, 92, 246",hex:"#8b5cf6",hex2:"#ec4899",rgb2:"236, 72, 153",fg:"#ffffff"},amber:{rgb:"245, 158, 11",hex:"#f59e0b",hex2:"#fb7185",rgb2:"251, 113, 133",fg:"#1c1917"},cobalt:{rgb:"59, 130, 246",hex:"#3b82f6",hex2:"#22d3ee",rgb2:"34, 211, 238",fg:"#ffffff"},model:{rgb:"20, 184, 166",hex:"#14b8a6",hex2:"#a78bfa",rgb2:"167, 139, 250",fg:"#042f2e"}};function Kt(a){return Ho[a||"prism"]||Ho.prism}var Ps={obsidian:{isDark:!0,background:"#08090d",foreground:"#eceff6",secondary:"#12151e",secondaryFg:"#dfe5f2",muted:"#171b26",mutedFg:"#96a0b5",placeholder:"#636d83",sidebar:"#0c0e14",sidebarSecondary:"#141824",sidebarMuted:"#151926",content:"#08090d",card:"#11141d",cardBorder:"rgba(255, 255, 255, 0.085)",border:"rgba(255, 255, 255, 0.09)",shell:"#0a0c12",glass:"#11141d",glassBorder:"rgba(255, 255, 255, 0.11)",glassHighlight:"rgba(255, 255, 255, 0.06)",scrim:"rgba(4, 6, 10, 0.72)",onyxFrame:"#0f121a",onyxWell:"#0a0c11",onyxRaised:"#181c28",onyxSelected:"#1f2536",onyxKey:"#1d2230",codeBlockBg:"#0d1018",homeGlow:"radial-gradient(ellipse 68% 42% at 50% 0%, rgba(139, 92, 246, 0.14), transparent 72%)",composerBg:"#12151f",composerBorder:"rgba(255, 255, 255, 0.11)",composerFocusBorder:"rgba(139, 92, 246, 0.58)",scrollThumb:"rgba(148, 163, 184, 0.24)",scrollThumbHover:"rgba(148, 163, 184, 0.42)"},pine:{isDark:!0,background:"#0b1211",foreground:"#e4f0ec",secondary:"#121d1b",secondaryFg:"#d6e7e1",muted:"#172623",mutedFg:"#8ba89f",placeholder:"#5c7870",sidebar:"#0e1715",sidebarSecondary:"#162421",sidebarMuted:"#152420",content:"#0b1211",card:"#111c1a",cardBorder:"rgba(94, 234, 212, 0.12)",border:"rgba(94, 234, 212, 0.11)",shell:"#0c1413",glass:"#101c19",glassBorder:"rgba(94, 234, 212, 0.15)",glassHighlight:"rgba(94, 234, 212, 0.06)",scrim:"rgba(4, 11, 10, 0.72)",onyxFrame:"#101b19",onyxWell:"#09100f",onyxRaised:"#182825",onyxSelected:"#1d332e",onyxKey:"#1a2c28",codeBlockBg:"#0d1715",homeGlow:"radial-gradient(ellipse 68% 42% at 50% 0%, rgba(45, 212, 191, 0.14), transparent 72%)",composerBg:"#121f1c",composerBorder:"rgba(94, 234, 212, 0.16)",composerFocusBorder:"rgba(45, 212, 191, 0.56)",scrollThumb:"rgba(94, 234, 212, 0.22)",scrollThumbHover:"rgba(94, 234, 212, 0.40)"},aurora:{isDark:!0,background:"#090d1b",foreground:"#edf2ff",secondary:"#121932",secondaryFg:"#dce6ff",muted:"#182240",mutedFg:"#96a8cf",placeholder:"#63769f",sidebar:"#0c1224",sidebarSecondary:"#15203b",sidebarMuted:"#15203b",content:"#090d1b",card:"#111930",cardBorder:"rgba(125, 211, 252, 0.14)",border:"rgba(139, 92, 246, 0.16)",shell:"#0b1020",glass:"#111930",glassBorder:"rgba(125, 211, 252, 0.18)",glassHighlight:"rgba(167, 139, 250, 0.08)",scrim:"rgba(5, 8, 20, 0.74)",onyxFrame:"#10182e",onyxWell:"#080c19",onyxRaised:"#182342",onyxSelected:"#202e56",onyxKey:"#1b2749",codeBlockBg:"#0d1428",homeGlow:"radial-gradient(ellipse 55% 44% at 32% 0%, rgba(56, 189, 248, 0.16), transparent 68%), radial-gradient(ellipse 55% 44% at 72% 0%, rgba(167, 139, 250, 0.16), transparent 68%)",composerBg:"#121b35",composerBorder:"rgba(125, 211, 252, 0.20)",composerFocusBorder:"rgba(56, 189, 248, 0.62)",scrollThumb:"rgba(125, 211, 252, 0.25)",scrollThumbHover:"rgba(167, 139, 250, 0.44)"},crystal:{isDark:!1,background:"#f5f8fc",foreground:"#0f172a",secondary:"#ebf1f8",secondaryFg:"#1e293b",muted:"#e4ecf6",mutedFg:"#475569",placeholder:"#94a3b8",sidebar:"#eef3f9",sidebarSecondary:"#e4ecf6",sidebarMuted:"#e6edf6",content:"#f5f8fc",card:"#ffffff",cardBorder:"rgba(15, 23, 42, 0.09)",border:"rgba(15, 23, 42, 0.09)",shell:"#eff4fa",glass:"#ffffff",glassBorder:"rgba(15, 23, 42, 0.10)",glassHighlight:"rgba(255, 255, 255, 0.72)",scrim:"rgba(15, 23, 42, 0.24)",onyxFrame:"#edf2f8",onyxWell:"#e4ebf4",onyxRaised:"#ffffff",onyxSelected:"#dbeafe",onyxKey:"#e9eff7",codeBlockBg:"#eff4fa",homeGlow:"radial-gradient(ellipse 68% 40% at 50% 0%, rgba(56, 189, 248, 0.14), transparent 72%)",composerBg:"#ffffff",composerBorder:"rgba(15, 23, 42, 0.12)",composerFocusBorder:"rgba(14, 165, 233, 0.54)",scrollThumb:"rgba(100, 116, 139, 0.26)",scrollThumbHover:"rgba(100, 116, 139, 0.46)"},paper:{isDark:!1,background:"#faf7f0",foreground:"#23201c",secondary:"#f2ece0",secondaryFg:"#3a342c",muted:"#ebe3d3",mutedFg:"#665e52",placeholder:"#968d7f",sidebar:"#f4efe4",sidebarSecondary:"#ebe4d5",sidebarMuted:"#ede6d8",content:"#faf7f0",card:"#fffdf8",cardBorder:"rgba(65, 53, 36, 0.11)",border:"rgba(65, 53, 36, 0.11)",shell:"#f5f0e5",glass:"#fffdf8",glassBorder:"rgba(65, 53, 36, 0.12)",glassHighlight:"rgba(255, 255, 255, 0.78)",scrim:"rgba(35, 32, 28, 0.22)",onyxFrame:"#f2ece0",onyxWell:"#e8e0cf",onyxRaised:"#fffdf8",onyxSelected:"#e2efe9",onyxKey:"#ece5d6",codeBlockBg:"#f3ede0",homeGlow:"radial-gradient(ellipse 68% 40% at 50% 0%, rgba(188, 82, 21, 0.10), transparent 72%)",composerBg:"#fffdf8",composerBorder:"rgba(65, 53, 36, 0.14)",composerFocusBorder:"rgba(36, 131, 123, 0.56)",scrollThumb:"rgba(110, 100, 84, 0.28)",scrollThumbHover:"rgba(110, 100, 84, 0.48)"},latte:{isDark:!1,background:"#eff1f5",foreground:"#4c4f69",secondary:"#e6e9ef",secondaryFg:"#4c4f69",muted:"#dce0e8",mutedFg:"#6c6f85",placeholder:"#8c8fa1",sidebar:"#e6e9ef",sidebarSecondary:"#dce0e8",sidebarMuted:"#dfe3ec",content:"#eff1f5",card:"#fafbfd",cardBorder:"rgba(76, 79, 105, 0.12)",border:"rgba(76, 79, 105, 0.12)",shell:"#e8ebf1",glass:"#fafbfd",glassBorder:"rgba(76, 79, 105, 0.13)",glassHighlight:"rgba(255, 255, 255, 0.75)",scrim:"rgba(76, 79, 105, 0.24)",onyxFrame:"#e6e9ef",onyxWell:"#dce0e8",onyxRaised:"#fafbfd",onyxSelected:"#dbe6ff",onyxKey:"#e2e6ee",codeBlockBg:"#e8ebf1",homeGlow:"radial-gradient(ellipse 56% 38% at 32% 0%, rgba(30, 102, 245, 0.11), transparent 70%), radial-gradient(ellipse 56% 38% at 72% 0%, rgba(136, 57, 239, 0.10), transparent 70%)",composerBg:"#fafbfd",composerBorder:"rgba(76, 79, 105, 0.15)",composerFocusBorder:"rgba(30, 102, 245, 0.54)",scrollThumb:"rgba(108, 111, 133, 0.28)",scrollThumbHover:"rgba(108, 111, 133, 0.48)"},dawn:{isDark:!1,background:"#faf4ed",foreground:"#464164",secondary:"#f2e9e1",secondaryFg:"#575279",muted:"#eae0d7",mutedFg:"#6e6987",placeholder:"#9893a5",sidebar:"#f4ede8",sidebarSecondary:"#ebe2da",sidebarMuted:"#ede4dc",content:"#faf4ed",card:"#fffaf3",cardBorder:"rgba(87, 82, 121, 0.12)",border:"rgba(87, 82, 121, 0.12)",shell:"#f5eee6",glass:"#fffaf3",glassBorder:"rgba(87, 82, 121, 0.13)",glassHighlight:"rgba(255, 255, 255, 0.78)",scrim:"rgba(70, 65, 100, 0.22)",onyxFrame:"#f2e9e1",onyxWell:"#e8ded5",onyxRaised:"#fffaf3",onyxSelected:"#f3dfe6",onyxKey:"#ede3da",codeBlockBg:"#f3ebe2",homeGlow:"radial-gradient(ellipse 62% 38% at 40% 0%, rgba(180, 99, 122, 0.12), transparent 70%), radial-gradient(ellipse 52% 34% at 74% 4%, rgba(144, 122, 169, 0.10), transparent 70%)",composerBg:"#fffaf3",composerBorder:"rgba(87, 82, 121, 0.14)",composerFocusBorder:"rgba(180, 99, 122, 0.54)",scrollThumb:"rgba(121, 117, 147, 0.28)",scrollThumbHover:"rgba(121, 117, 147, 0.48)"},sage:{isDark:!1,background:"#f2f6ee",foreground:"#27372d",secondary:"#e7efe1",secondaryFg:"#314438",muted:"#dce7d4",mutedFg:"#53675b",placeholder:"#829689",sidebar:"#ebf2e5",sidebarSecondary:"#e1ebd9",sidebarMuted:"#e3ecd9",content:"#f2f6ee",card:"#fafdf7",cardBorder:"rgba(39, 55, 45, 0.11)",border:"rgba(39, 55, 45, 0.11)",shell:"#ecf3e6",glass:"#fafdf7",glassBorder:"rgba(39, 55, 45, 0.12)",glassHighlight:"rgba(255, 255, 255, 0.78)",scrim:"rgba(39, 55, 45, 0.22)",onyxFrame:"#e7efe1",onyxWell:"#dce6d4",onyxRaised:"#fafdf7",onyxSelected:"#d6ecdf",onyxKey:"#e2ebdb",codeBlockBg:"#e9f0e2",homeGlow:"radial-gradient(ellipse 68% 40% at 50% 0%, rgba(45, 134, 89, 0.12), transparent 72%)",composerBg:"#fafdf7",composerBorder:"rgba(39, 55, 45, 0.14)",composerFocusBorder:"rgba(45, 134, 89, 0.54)",scrollThumb:"rgba(83, 103, 91, 0.28)",scrollThumbHover:"rgba(83, 103, 91, 0.48)"},nord:{isDark:!0,background:"#242933",foreground:"#eceff4",secondary:"#2e3440",secondaryFg:"#e5e9f0",muted:"#3b4252",mutedFg:"#aeb9cc",placeholder:"#7b88a1",sidebar:"#282e39",sidebarSecondary:"#323946",sidebarMuted:"#343b49",content:"#242933",card:"#2e3440",cardBorder:"rgba(216, 222, 233, 0.11)",border:"rgba(216, 222, 233, 0.12)",shell:"#262c36",glass:"#2e3440",glassBorder:"rgba(216, 222, 233, 0.15)",glassHighlight:"rgba(236, 239, 244, 0.06)",scrim:"rgba(20, 24, 31, 0.70)",onyxFrame:"#2b313c",onyxWell:"#20252e",onyxRaised:"#3b4252",onyxSelected:"#434c5e",onyxKey:"#384050",codeBlockBg:"#272d38",homeGlow:"radial-gradient(ellipse 66% 42% at 50% 0%, rgba(136, 192, 208, 0.15), transparent 72%)",composerBg:"#2e3440",composerBorder:"rgba(216, 222, 233, 0.16)",composerFocusBorder:"rgba(136, 192, 208, 0.58)",scrollThumb:"rgba(216, 222, 233, 0.24)",scrollThumbHover:"rgba(216, 222, 233, 0.42)"}};function Ls(a,e){if(a!=="host"){let i=Ps[a];if(i?.glass)return i.glass}return e?"#11131a":"#ffffff"}function Bo(a,e){let i=document.documentElement,s=document.body,t=s.classList.contains("theme-dark"),n=s.classList.contains("theme-light"),l=i.getAttribute("data-agy-prism-host-theme"),o=i.style.colorScheme;if(!e||a==="host")return i.removeAttribute("data-agy-prism-host-theme"),()=>{};let r=Ps[a];return r&&(i.setAttribute("data-agy-prism-host-theme",a),i.style.colorScheme=r.isDark?"dark":"light",s.classList.toggle("theme-dark",r.isDark),s.classList.toggle("theme-light",!r.isDark)),()=>{l!==null?i.setAttribute("data-agy-prism-host-theme",l):i.removeAttribute("data-agy-prism-host-theme"),i.style.colorScheme=o,s.classList.toggle("theme-dark",t),s.classList.toggle("theme-light",n)}}function _o(a,e,i){let s=Kt(e),t=`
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
      border: 1px solid rgba(${s.rgb}, 0.35);
      background: rgba(${s.rgb}, 0.10);
      color: inherit;
      font-size: 11px;
      cursor: pointer;
    }
    .agy-prism-code-fold-btn:hover {
      background: rgba(${s.rgb}, 0.22);
    }
  `;if(!i||a==="host")return t;let n=Ps[a];return n?`
    ${t}
    :root,
    html,
    body {
      color-scheme: ${n.isDark?"dark":"light"} !important;
      --background: ${n.background} !important;
      --foreground: ${n.foreground} !important;
      --primary: ${s.hex} !important;
      --primary-foreground: ${s.fg} !important;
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
      --link: ${s.hex} !important;
      --ring: ${s.hex} !important;
      --agy-prism-accent-rgb: ${s.rgb};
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
      box-shadow: 0 0 0 1px rgba(${s.rgb}, 0.28), 0 12px 32px rgba(${s.rgb}, ${n.isDark?"0.16":"0.10"}) !important;
    }

    pre {
      background-color: ${n.codeBlockBg} !important;
      border-color: ${n.cardBorder} !important;
    }

    ::selection {
      background: rgba(${s.rgb}, ${n.isDark?"0.34":"0.24"});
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
  `:t}var Ro="agy-prism-l2-fx-canvas",gn=1200,bn=2e6,vn=24,_i=class{constructor(e){this.opts=e;if(this.accent=Kt(e.accentPreset),this.isDark=e.themeMode==="host"?!document.body.classList.contains("theme-light"):!Qt(e.themeMode),this.reducedMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??!1,this.fullMotion=e.motionLevel==="full"&&!this.reducedMotion,this.composerAurora=new Es({themeMode:e.themeMode,accentPreset:e.accentPreset,motionLevel:e.motionLevel,enabled:e.auroraEnabled??e.enabled}),!e.enabled||e.motionLevel==="off"||this.reducedMotion)return;document.getElementById(Ro)?.remove();let i=document.createElement("canvas");i.id=Ro,i.setAttribute("aria-hidden","true"),i.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147482380;display:none;",document.body.appendChild(i),this.canvas=i,this.ctx=i.getContext("2d"),this.resize(),this.refreshTargetRects();let s=u=>{let g=performance.now(),p=u.clientX,m=u.clientY,f=this.prevPointerX>-5e3?p-this.prevPointerX:0,v=this.prevPointerY>-5e3?m-this.prevPointerY:0,y=Math.hypot(f,v);if(this.prevPointerX=p,this.prevPointerY=m,this.pointerX=p,this.pointerY=m,this.pointerActive=!0,this.lastActivityMs=g,!(g<this.layoutPauseUntilMs)){if(g-this.lastRectRefreshMs>2600&&(this.lastRectRefreshMs=g,o()),this.fullMotion&&(this.trail.push({x:p,y:m,ts:g}),this.trail.length>18&&this.trail.shift(),y>7&&this.dust.length<48)){let b=y>24?2:1;for(let M=0;M<b;M++){let k=Math.atan2(v,f)+Math.PI+(Math.random()-.5)*1.4,P=14+Math.random()*28;this.dust.push({x:p+(Math.random()-.5)*6,y:m+(Math.random()-.5)*6,vx:Math.cos(k)*P,vy:Math.sin(k)*P-8,size:1.5+Math.random()*1.6,rot:Math.random()*Math.PI,vrot:(Math.random()-.5)*4,bornMs:g,ttlMs:420+Math.random()*260,useAlt:Math.random()>.45,diamond:Math.random()>.35})}}this.ensureRunning()}},t=()=>{this.pointerActive=!1,this.pointerDown=!1,this.lastActivityMs=performance.now(),this.ensureRunning()},n=u=>{if(u.button!==0)return;let g=performance.now();if(this.pointerX=u.clientX,this.pointerY=u.clientY,this.pointerActive=!0,this.pointerDown=!0,this.lastActivityMs=g,this.fullMotion){this.ripples.length>=6&&this.ripples.shift(),this.ripples.push({x:u.clientX,y:u.clientY,startMs:g,durationMs:660,maxRadius:108});let p=10;for(let m=0;m<p&&this.dust.length<64;m++){let f=Math.PI*2*m/p+(Math.random()-.5)*.3,v=42+Math.random()*64;this.dust.push({x:u.clientX,y:u.clientY,vx:Math.cos(f)*v,vy:Math.sin(f)*v,size:2+Math.random()*1.8,rot:f,vrot:(Math.random()-.5)*6,bornMs:g,ttlMs:460+Math.random()*240,useAlt:m%2===1,diamond:!0})}}this.ensureRunning()},l=()=>{this.pointerDown=!1,this.lastActivityMs=performance.now()},o=()=>{this.rectRefreshTimer!==null&&window.clearTimeout(this.rectRefreshTimer),this.rectRefreshTimer=window.setTimeout(()=>{this.rectRefreshTimer=null,performance.now()>=this.layoutPauseUntilMs&&this.refreshTargetRects()},180)},r=()=>{this.pauseForLayoutShift(420),this.resizeDebounceTimer!==null&&window.clearTimeout(this.resizeDebounceTimer),this.resizeDebounceTimer=window.setTimeout(()=>{this.resizeDebounceTimer=null,this.resize(),this.refreshTargetRects()},220)},c=()=>{document.hidden?this.stopLoop():this.refreshTargetRects()},d=()=>{this.pointerActive=!1,this.pointerDown=!1,this.stopLoop()},h=(u,g,p,m)=>{u.addEventListener(g,p,m),this.disposers.push(()=>u.removeEventListener(g,p,m))};h(window,"pointermove",s,{passive:!0}),h(document,"pointerleave",t,{passive:!0}),h(window,"pointerdown",n,{passive:!0}),h(window,"pointerup",l,{passive:!0}),h(window,"resize",r,{passive:!0}),h(window,"scroll",o,{passive:!0,capture:!0}),h(document,"visibilitychange",c),h(window,"blur",d)}canvas=null;ctx=null;rafId=null;rectRefreshTimer=null;resizeDebounceTimer=null;layoutResumeTimer=null;destroyed=!1;width=0;height=0;dpr=1;lastFrameMs=0;lastRectRefreshMs=0;lastHoldSparkMs=0;layoutPauseUntilMs=0;pointerX=-9999;pointerY=-9999;prevPointerX=-9999;prevPointerY=-9999;pointerActive=!1;pointerDown=!1;pointerOpacity=0;lastActivityMs=0;cachedRects=[];ripples=[];trail=[];dust=[];composerAurora;disposers=[];accent;isDark;fullMotion;reducedMotion;pauseForLayoutShift(e=460){if(this.destroyed||(this.composerAurora.pauseForLayoutShift(e),!this.canvas))return;let i=performance.now();this.layoutPauseUntilMs=Math.max(this.layoutPauseUntilMs,i+e),this.ripples=[],this.trail=[],this.dust=[],this.pointerOpacity=0,this.stopLoop(),this.layoutResumeTimer!==null&&window.clearTimeout(this.layoutResumeTimer),this.layoutResumeTimer=window.setTimeout(()=>{this.layoutResumeTimer=null,!(this.destroyed||document.hidden)&&this.refreshTargetRects()},e+40)}emitHoldChargeSpark(e,i,s,t,n){if(this.destroyed||!this.canvas||!this.fullMotion)return;let l=performance.now(),o=t>=.72?26:42;if(l-this.lastHoldSparkMs<o)return;this.lastHoldSparkMs=l,this.lastActivityMs=l;let r=t>=.7?2:1;for(let c=0;c<r&&this.dust.length<86;c++){let d=i+(Math.random()-.5)*Math.max(12,n*1.65),h=28+t*68+Math.random()*34,u=Math.PI+(Math.random()-.5)*1.15;this.dust.push({x:e,y:d,vx:Math.cos(u)*h,vy:Math.sin(u)*h-10,size:1.5+t*1.4+Math.random()*.9,rot:Math.random()*Math.PI,vrot:(Math.random()-.5)*9,bornMs:l,ttlMs:260+Math.random()*190,useAlt:Math.random()>.45,diamond:!0})}if(t>=.36&&this.dust.length<86){let c=t>=.76?2:1;for(let d=0;d<c&&this.dust.length<86;d++){let h=Math.random()*Math.PI*2,u=42+Math.random()*36,g=s+Math.cos(h)*u,p=i+Math.sin(h)*u,m=95+t*95;this.dust.push({x:g,y:p,vx:-Math.cos(h)*m,vy:-Math.sin(h)*m,size:1.4+t*1.2,rot:h,vrot:(Math.random()-.5)*6,bornMs:l,ttlMs:290+Math.random()*140,useAlt:d%2===1,diamond:t>=.65})}}this.ensureRunning()}triggerPrismBurst(e,i,s=28){if(this.destroyed||!this.canvas||!this.fullMotion)return;let t=performance.now();this.lastActivityMs=t,this.ripples.push({x:e,y:i,startMs:t,durationMs:1280,maxRadius:185}),this.ripples.push({x:e,y:i,startMs:t+160,durationMs:1500,maxRadius:138});for(let n=0;n<s&&this.dust.length<92;n++){let l=n%3===0,o=l?Math.PI*2*n/Math.max(1,s)+(Math.random()-.5)*.22:-Math.PI*.92+Math.PI*.84*n/Math.max(1,s-1)+(Math.random()-.5)*.24,r=(l?58:54)+Math.random()*82;this.dust.push({x:e,y:i,vx:Math.cos(o)*r,vy:Math.sin(o)*r-(l?12:30),size:2.3+Math.random()*2.5,rot:Math.random()*Math.PI,vrot:(Math.random()-.5)*4.5,bornMs:t,ttlMs:1050+Math.random()*520,useAlt:n%2===0,diamond:!0})}this.ensureRunning()}setHorizonState(e){this.destroyed||this.composerAurora.setState(e)}setStreamingTps(e){this.destroyed||this.composerAurora.setStreamingTps(e)}resize(){if(!this.canvas||!this.ctx)return;this.width=window.innerWidth,this.height=window.innerHeight;let e=window.devicePixelRatio||1,i=Math.sqrt(bn/Math.max(1,this.width*this.height)),s=Math.max(.75,Math.min(e,1.25,i)),t=Math.max(1,Math.round(this.width*s)),n=Math.max(1,Math.round(this.height*s));this.dpr=s,(this.canvas.width!==t||this.canvas.height!==n)&&(this.canvas.width=t,this.canvas.height=n),this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0)}refreshTargetRects(){if(this.destroyed||!this.canvas)return;this.lastRectRefreshMs=performance.now();let e=window.innerWidth,i=window.innerHeight,s=[".surface-composer-card",'[data-testid="conversation-row-sidebar"]',"pre",'[data-testid="assistant-message"]','[data-testid="user-message"]'].join(","),t=document.querySelectorAll(s),n=[];for(let l=0;l<t.length&&n.length<48;l++){let o=t[l];if(o.closest('[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]'))continue;let r=o.getBoundingClientRect();if(r.width<36||r.height<22||r.bottom<-40||r.top>i+40||r.right<-40||r.left>e+40)continue;let c=o.classList.contains("surface-composer-card")?16:o.tagName==="PRE"?10:8;n.push({x:r.left,y:r.top,w:r.width,h:r.height,r:c})}this.cachedRects=n}ensureRunning(){if(this.destroyed||!this.ctx||!this.canvas||document.hidden||this.rafId!==null||performance.now()<this.layoutPauseUntilMs)return;this.canvas.style.display==="none"&&(this.canvas.style.display="block");let e=i=>{if(this.destroyed||document.hidden||i<this.layoutPauseUntilMs){this.stopLoop();return}if(i-this.lastFrameMs<vn){this.rafId=window.requestAnimationFrame(e);return}this.lastFrameMs=i,this.drawFrame(i)?this.rafId=window.requestAnimationFrame(e):this.stopLoop()};this.rafId=window.requestAnimationFrame(e)}stopLoop(){this.rafId!==null&&(window.cancelAnimationFrame(this.rafId),this.rafId=null),this.ctx&&this.ctx.clearRect(0,0,this.width,this.height),this.canvas&&this.canvas.style.display!=="none"&&(this.canvas.style.display="none")}drawRoundedRectPath(e,i,s,t,n,l){let o=Math.min(l,t/2,n/2);e.beginPath(),e.moveTo(i+o,s),e.lineTo(i+t-o,s),e.quadraticCurveTo(i+t,s,i+t,s+o),e.lineTo(i+t,s+n-o),e.quadraticCurveTo(i+t,s+n,i+t-o,s+n),e.lineTo(i+o,s+n),e.quadraticCurveTo(i,s+n,i,s+n-o),e.lineTo(i,s+o),e.quadraticCurveTo(i,s,i+o,s),e.closePath()}drawFrame(e){let i=this.ctx;if(!i)return!1;i.clearRect(0,0,this.width,this.height);let s=this.pointerActive&&(this.pointerDown||e-this.lastActivityMs<gn)?1:0;if(this.pointerOpacity+=(s-this.pointerOpacity)*(s>this.pointerOpacity?.3:.14),this.pointerOpacity<.008&&(this.pointerOpacity=0),this.fullMotion&&this.pointerOpacity>.02){let c=Math.max(0,Math.floor((this.pointerX-148)/26)*26),d=Math.min(this.width,Math.ceil((this.pointerX+148)/26)*26),h=Math.max(0,Math.floor((this.pointerY-148)/26)*26),u=Math.min(this.height,Math.ceil((this.pointerY+148)/26)*26),g=this.isDark?.19:.15;for(let p=c;p<=d;p+=26)for(let m=h;m<=u;m+=26){let f=Math.hypot(p-this.pointerX,m-this.pointerY);if(f>=148)continue;let v=1-f/148,y=v*v*g*this.pointerOpacity;y<.006||(i.fillStyle=`rgba(${this.accent.rgb}, ${y.toFixed(3)})`,i.beginPath(),i.arc(p,m,1.15+v*.72,0,Math.PI*2),i.fill())}}if(this.pointerOpacity>.02&&this.cachedRects.length>0)for(let c=0;c<this.cachedRects.length;c++){let d=this.cachedRects[c],h=Math.max(d.x,Math.min(this.pointerX,d.x+d.w)),u=Math.max(d.y,Math.min(this.pointerY,d.y+d.h)),g=Math.hypot(this.pointerX-h,this.pointerY-u);if(g>112)continue;let p=(1-g/112)*this.pointerOpacity;if(i.save(),this.drawRoundedRectPath(i,d.x+.5,d.y+.5,d.w-1,d.h-1,d.r),g<=2&&this.fullMotion){let y=i.createRadialGradient(this.pointerX,this.pointerY,2,this.pointerX,this.pointerY,130);y.addColorStop(0,`rgba(${this.accent.rgb}, ${(this.isDark?.065:.045)*p})`),y.addColorStop(1,"rgba(0,0,0,0)"),i.fillStyle=y,i.fill()}let m=i.createRadialGradient(this.pointerX,this.pointerY,4,this.pointerX,this.pointerY,170),f=(this.isDark?.62:.46)*p,v=(this.isDark?.28:.2)*p;m.addColorStop(0,`rgba(${this.accent.rgb}, ${f.toFixed(3)})`),m.addColorStop(.5,`rgba(${this.accent.rgb2}, ${v.toFixed(3)})`),m.addColorStop(1,"rgba(0, 0, 0, 0)"),i.lineWidth=1.25,i.strokeStyle=m,i.stroke(),i.restore()}let t=!1;if(this.fullMotion&&this.trail.length>1){let o=e-190;for(;this.trail.length>0&&this.trail[0].ts<o;)this.trail.shift();if(this.trail.length>1){t=!0,i.save(),i.lineCap="round",i.lineJoin="round";for(let r=1;r<this.trail.length;r++){let c=this.trail[r-1],d=this.trail[r],h=Math.max(0,1-(e-d.ts)/190),u=r/this.trail.length,g=h*u*(this.isDark?.42:.3);g<.01||(i.strokeStyle=r%2===0?`rgba(${this.accent.rgb}, ${g.toFixed(3)})`:`rgba(${this.accent.rgb2}, ${g.toFixed(3)})`,i.lineWidth=.6+u*2.4,i.beginPath(),i.moveTo(c.x,c.y),i.lineTo(d.x,d.y),i.stroke())}i.restore()}}this.pointerDown&&this.pointerActive&&this.fullMotion&&(i.save(),i.translate(this.pointerX,this.pointerY),i.rotate(e*.0045),i.strokeStyle=`rgba(${this.accent.rgb}, ${this.isDark?.55:.42})`,i.lineWidth=1.4,i.setLineDash([7,5]),i.beginPath(),i.arc(0,0,16,0,Math.PI*2),i.stroke(),i.restore());let n=!1;if(this.dust.length>0){let o=[];for(let r of this.dust){let c=e-r.bornMs;if(c>=r.ttlMs)continue;o.push(r),n=!0;let d=c/r.ttlMs,h=.016;r.x+=r.vx*h,r.y+=r.vy*h,r.vx*=.94,r.vy*=.94,r.rot+=r.vrot*h;let u=(1-d)*(1-d)*(this.isDark?.62:.48),g=r.useAlt?this.accent.rgb2:this.accent.rgb;if(i.save(),i.translate(r.x,r.y),i.rotate(r.rot),i.fillStyle=`rgba(${g}, ${u.toFixed(3)})`,r.diamond){let p=r.size*(1-d*.35);i.beginPath(),i.moveTo(0,-p*1.4),i.lineTo(p*.65,0),i.lineTo(0,p*1.4),i.lineTo(-p*.65,0),i.closePath(),i.fill()}else i.beginPath(),i.arc(0,0,r.size*(1-d*.4),0,Math.PI*2),i.fill();i.restore()}this.dust=o}let l=!1;if(this.ripples.length>0){let o=[];for(let r of this.ripples){let c=e-r.startMs;if(c<0){o.push(r),l=!0;continue}if(c>=r.durationMs)continue;o.push(r),l=!0;let d=c/r.durationMs,u=6+(1-Math.pow(1-d,3))*r.maxRadius,g=(1-d)*(1-d)*(this.isDark?.48:.36);i.save(),i.beginPath(),i.arc(r.x,r.y,u,0,Math.PI*2),i.lineWidth=1.6-d*.8,i.strokeStyle=`rgba(${this.accent.rgb}, ${g.toFixed(3)})`,i.stroke(),d<.72&&(i.beginPath(),i.arc(r.x,r.y,u*.6,0,Math.PI*2),i.lineWidth=.9,i.strokeStyle=`rgba(${this.accent.rgb2}, ${(g*.72).toFixed(3)})`,i.stroke()),i.restore()}this.ripples=o}return this.pointerOpacity>.008||this.pointerDown||t||n||l}destroy(){for(this.destroyed=!0,this.composerAurora.destroy(),this.stopLoop(),this.rectRefreshTimer!==null&&(window.clearTimeout(this.rectRefreshTimer),this.rectRefreshTimer=null),this.resizeDebounceTimer!==null&&(window.clearTimeout(this.resizeDebounceTimer),this.resizeDebounceTimer=null),this.layoutResumeTimer!==null&&(window.clearTimeout(this.layoutResumeTimer),this.layoutResumeTimer=null);this.disposers.length>0;)try{this.disposers.pop()?.()}catch{}this.canvas?.remove(),this.canvas=null,this.ctx=null}};var Oi="agy-prism-l2-toast",yn=3,xn=44,wn=10,wt=16,Mn=520,Io=220;function Ii(a,e,i){return Math.max(e,Math.min(i,a))}function kn(a){return a.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Sn(a){let e=a.trim();return/(未生效|失败|未定位|无法|错误|异常|未替换)/.test(e)?"warning":/(正在.*(?:生成|压缩|处理)|请稍候|…$|\.\.\.$)/.test(e)?"loading":/(已更新标题|已锁定|已解锁|已应用|已置顶|已取消置顶|已添加星标|已归档|已复制|已提交|已打开|已显示|已发送|已触发)/.test(e)?"success":"info"}function Tn(a){let e=a.trim();return/^(正在使用 AI 生成标题|AI 已更新标题|AI 起名未生效)/.test(e)?"auto-title":/^(已切换自动标题锁|已锁定自动标题|已解锁自动标题)/.test(e)?"auto-title-lock":e.includes("\u538B\u7F29")||/^(未定位到主对话输入框|输入框已有草稿)/.test(e)?"composer-action":null}function $n(a,e){return e==="loading"?12e3:e==="warning"?4200:e==="success"&&a.trim().length>18?3800:2800}function Cn(a){let e=Math.max(320,Math.round(a.viewportWidth||1024)),i=a.headerBottom!==null&&Number.isFinite(a.headerBottom)&&a.headerBottom>=24&&a.headerBottom<=80?a.headerBottom:xn,s=Math.round(Ii(i+wn,44,88)),t=Math.max(Io,Math.min(Mn,e-wt*2)),n=t,l=e/2,o=a.composerRect;if(o&&o.width>=200&&o.height>=20&&o.right>wt&&o.left<e-wt){let u=Ii(o.left,wt,Math.max(wt,e-wt)),g=Ii(o.right,u,Math.max(u,e-wt)),p=g-u;p>=260&&(n=Math.max(Io,Math.min(t,Math.round(p-wt))),l=(u+g)/2)}let r=n/2,c=Math.min(e/2,wt+r),d=Math.max(e/2,e-wt-r),h=Math.round(Ii(l,c,d));return{top:s,left:h,maxWidth:n}}function En(){let a=window.innerWidth||1024,e=Math.min(240,a*.35),i=document.querySelectorAll('header, [role="banner"], [data-testid*="header"], [data-testid*="topbar"], [data-testid*="titlebar"]'),s=null;for(let t of i){let n=t.getBoundingClientRect();n.width<e||n.height<26||n.height>72||n.top<-4||n.top>16||n.bottom<28||n.bottom>80||(s===null||n.bottom>s)&&(s=n.bottom)}return s}var Fi;function Pn(){if(Fi!==void 0)return Fi;if(typeof window>"u"||!window.CSS?.supports?.("transition-behavior","allow-discrete")||!document.body)return!1;let a=document.createElement("div");return a.style.cssText="transition: display 1s allow-discrete !important; display: block;",document.body.appendChild(a),getComputedStyle(a).display,a.style.display="none",Fi=getComputedStyle(a).display==="block",a.remove(),Fi}function Ln(){return!!(typeof window<"u"&&window.CSS?.supports?.("overlay","auto")&&Pn())}function An(){return typeof HTMLElement<"u"&&Object.hasOwn(HTMLElement.prototype,"popover")}function As(a,e,i){let s=Kt(e),t=a?"rgba(17, 21, 31, 0.94)":"rgba(255, 255, 255, 0.96)",n=a?"#edf2f7":"#0f172a",l=a?"rgba(203, 213, 225, 0.72)":"rgba(51, 65, 85, 0.68)",o=a?`rgba(${s.rgb}, 0.34)`:`rgba(${s.rgb}, 0.30)`,r=a?"rgba(45, 212, 191, 0.42)":"rgba(13, 148, 136, 0.34)",c=a?"rgba(251, 146, 60, 0.48)":"rgba(234, 88, 12, 0.36)",d=a?"0 14px 34px rgba(0, 0, 0, 0.52), 0 2px 8px rgba(0, 0, 0, 0.32)":"0 12px 30px rgba(15, 23, 42, 0.14), 0 2px 8px rgba(15, 23, 42, 0.06)",h=a?"rgba(255, 255, 255, 0.10)":"rgba(15, 23, 42, 0.08)",u=i?"100ms":"220ms";return`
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
      transition-duration: ${u};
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
      border: 1px solid ${o};
      box-shadow: ${d};
      backdrop-filter: blur(12px);
      font: 560 12.5px/1.4 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", "Microsoft YaHei", sans-serif;
      letter-spacing: 0.01em;
      opacity: 1;
      translate: 0 0;
      transition-property: opacity, translate;
      transition-duration: ${u};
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
      border-color: ${r};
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
      color: ${s.hex};
      font-size: 12px;
      line-height: 1;
    }

    .toast-item[data-tone="success"] .toast-icon {
      color: ${a?"#2dd4bf":"#0d9488"};
    }

    .toast-item[data-tone="warning"] .toast-icon {
      color: ${a?"#fb923c":"#ea580c"};
    }

    .toast-spinner {
      width: 12px;
      height: 12px;
      border-radius: 999px;
      border: 1.8px solid ${a?`rgba(${s.rgb}, 0.28)`:`rgba(${s.rgb}, 0.24)`};
      border-top-color: ${s.hex};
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
      color: ${l};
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
      box-shadow: 0 0 0 2px ${s.hex};
    }
  `}var zi=class{opts;host=null;shadow=null;styleEl=null;stackEl=null;liveEl=null;entries=[];seq=1;stackOpen=!1;lastDark=null;nativePopover=An();onResize=()=>this.syncPosition();constructor(e){this.opts=e,typeof window<"u"&&window.addEventListener("resize",this.onResize,{passive:!0})}ensureMounted(){let e=this.opts.isDark();if(this.host&&this.host.isConnected&&this.stackEl&&this.styleEl){this.lastDark!==e&&(this.lastDark=e,this.styleEl.textContent=As(e,this.opts.accentPreset,this.opts.motionLevel==="off"));return}for(let r of document.querySelectorAll(`#${Oi}`))r.remove();let i=document.createElement("div");i.id=Oi,i.style.cssText="position:fixed;inset:0;width:0;height:0;pointer-events:none;z-index:2147483620;";let s=i.attachShadow({mode:"open"}),t=document.createElement("style");this.lastDark=e,t.textContent=As(e,this.opts.accentPreset,this.opts.motionLevel==="off");let n=document.createElement("p");n.className="sr-only",n.textContent="Prism \u901A\u77E5\u64AD\u62A5";let l=document.createElement("div");l.className="sr-only",l.setAttribute("aria-live","polite"),l.setAttribute("aria-atomic","true");let o=document.createElement("div");o.className="toast-stack",o.setAttribute("role","region"),o.setAttribute("aria-label","Prism \u901A\u77E5"),this.opts.motionLevel==="off"&&o.setAttribute("data-motion","off"),this.nativePopover&&o.setAttribute("popover","manual"),s.append(t,n,l,o),document.body.appendChild(i),this.host=i,this.shadow=s,this.styleEl=t,this.stackEl=o,this.liveEl=l}syncPosition(){if(!this.stackEl)return;let e=this.opts.getComposerEl(),i=e&&e.isConnected?e.getBoundingClientRect():null,s=Cn({composerRect:i,headerBottom:En(),viewportWidth:window.innerWidth||1024});this.stackEl.style.setProperty("--toast-top",`${s.top}px`),this.stackEl.style.setProperty("--toast-left",`${s.left}px`),this.stackEl.style.setProperty("--toast-max-w",`${s.maxWidth}px`)}refreshTheme(e){if(!this.styleEl)return;let i=typeof e=="boolean"?e:this.opts.isDark();this.lastDark=i,this.styleEl.textContent=As(i,this.opts.accentPreset,this.opts.motionLevel==="off")}openStack(){if(!(!this.stackEl||this.stackOpen)){if(this.stackEl.removeAttribute("data-closing"),this.syncPosition(),this.nativePopover&&typeof this.stackEl.showPopover=="function")try{this.stackEl.showPopover()}catch{this.stackEl.classList.add(":popover-open")}else this.stackEl.classList.add(":popover-open");this.stackOpen=!0}}closeStackIfEmpty(){if(!this.stackEl||!this.stackOpen||this.entries.length>0)return;let e=this.stackEl;if(this.stackOpen=!1,this.nativePopover&&typeof e.hidePopover=="function"){if(!Ln()){e.setAttribute("data-closing","");let i=typeof e.getAnimations=="function"?e.getAnimations({subtree:!0}):[];(i.length>0?Promise.race([Promise.allSettled(i.map(s=>s.finished)),new Promise(s=>window.setTimeout(s,260))]):Promise.resolve()).then(()=>{if(!(this.entries.length>0||!e.hasAttribute("data-closing"))){e.removeAttribute("data-closing");try{e.hidePopover()}catch{e.classList.remove(":popover-open")}}});return}try{e.hidePopover()}catch{e.classList.remove(":popover-open")}}else e.classList.remove(":popover-open")}announce(e){let i=document;if(typeof i.ariaNotify=="function")try{i.ariaNotify(e,{priority:"normal"});return}catch{}this.liveEl&&(this.liveEl.textContent="",window.setTimeout(()=>{this.liveEl&&(this.liveEl.textContent=e)},20))}renderIconMarkup(e){return e==="loading"?'<span class="toast-spinner" aria-hidden="true"></span>':e==="warning"?'<span aria-hidden="true">!</span>':'<span aria-hidden="true">\u2726</span>'}armTimer(e,i){e.timer!==null&&(window.clearTimeout(e.timer),e.timer=null),e.remainingMs=Math.max(800,i),e.startedAtMs=Date.now(),!(e.paused||e.closing)&&(e.timer=window.setTimeout(()=>{e.timer=null,this.dismiss(e.id,!1)},e.remainingMs))}pauseEntry(e){if(!(e.paused||e.closing)&&(e.paused=!0,e.timer!==null)){window.clearTimeout(e.timer),e.timer=null;let i=Date.now()-e.startedAtMs;e.remainingMs=Math.max(1200,e.remainingMs-i)}}resumeEntry(e){!e.paused||e.closing||this.shadow&&e.el.contains(this.shadow.activeElement)||(e.paused=!1,this.armTimer(e,e.remainingMs))}dismiss(e,i){let s=this.entries.findIndex(o=>o.id===e);if(s===-1)return;let t=this.entries[s];if(t.closing)return;t.closing=!0,t.timer!==null&&(window.clearTimeout(t.timer),t.timer=null);let n=!!(this.shadow&&t.el.contains(this.shadow.activeElement));if(this.entries.splice(s,1),i&&n){let r=(this.entries[s]||this.entries[s-1])?.el.querySelector(".toast-close");r?r.focus():t.previousFocus&&t.previousFocus.isConnected&&t.previousFocus.focus()}t.el.setAttribute("data-closing","1");let l=this.opts.motionLevel==="off"?90:190;window.setTimeout(()=>{t.el.remove(),this.closeStackIfEmpty()},l)}show(e){let i=e.trim();if(!i||(this.ensureMounted(),!this.stackEl))return;this.syncPosition();let s=Sn(i),t=Tn(i),n=$n(i,s),l=t?this.entries.find(h=>!h.closing&&h.groupKey===t):void 0;if(l){l.message=i,l.tone=s,l.el.setAttribute("data-tone",s);let h=l.el.querySelector(".toast-icon"),u=l.el.querySelector(".toast-msg");h&&(h.innerHTML=this.renderIconMarkup(s)),u&&(u.textContent=i),this.openStack(),this.armTimer(l,n),this.announce(i);return}for(;this.entries.length>=yn;){let h=this.entries[0];if(!h)break;this.dismiss(h.id,!1)}let o=this.seq++,r=document.activeElement instanceof HTMLElement?document.activeElement:null,c=document.createElement("div");c.className="toast-item",c.setAttribute("data-tone",s),c.innerHTML=`
      <span class="toast-icon">${this.renderIconMarkup(s)}</span>
      <span class="toast-msg">${kn(i)}</span>
      <button type="button" class="toast-close" aria-label="\u5173\u95ED\u901A\u77E5" title="\u5173\u95ED">\xD7</button>
    `;let d={id:o,groupKey:t,message:i,tone:s,el:c,timer:null,remainingMs:n,startedAtMs:Date.now(),paused:!1,closing:!1,previousFocus:r};c.addEventListener("pointerenter",()=>this.pauseEntry(d)),c.addEventListener("pointerleave",()=>this.resumeEntry(d)),c.addEventListener("focusin",()=>this.pauseEntry(d)),c.addEventListener("focusout",()=>{window.setTimeout(()=>this.resumeEntry(d),0)}),c.querySelector(".toast-close")?.addEventListener("click",h=>{h.stopPropagation(),this.dismiss(d.id,!0)}),this.entries.push(d),this.stackEl.appendChild(c),this.openStack(),this.armTimer(d,n),this.announce(i)}destroy(){typeof window<"u"&&window.removeEventListener("resize",this.onResize);for(let e of this.entries)e.timer!==null&&window.clearTimeout(e.timer),e.el.remove();this.entries=[],this.stackOpen=!1,this.host?.remove(),this.host=null,this.shadow=null,this.styleEl=null,this.stackEl=null,this.liveEl=null}};var Ni=class{constructor(e){this.cfg=e}phase="idle";activePointerId=null;downX=0;downY=0;startMs=0;triggerRect=null;visualShown=!1;suppressClickUntilMs=0;suppressMouseUpUntilMs=0;suppressAnyNonMlabClickUntilMs=0;mlabOpenedAtMs=-1;isPressing(){return this.phase==="pressing"}isTriggeredHeld(){return this.phase==="triggered_held"}hasVisualShown(){return this.visualShown}markModelLabOpened(e){this.mlabOpenedAtMs=e}resetAll(){this.phase="idle",this.activePointerId=null,this.triggerRect=null,this.visualShown=!1,this.suppressClickUntilMs=0,this.suppressMouseUpUntilMs=0,this.suppressAnyNonMlabClickUntilMs=0}clearSuppressWindows(){this.suppressClickUntilMs=0,this.suppressMouseUpUntilMs=0,this.suppressAnyNonMlabClickUntilMs=0}onMouseDown(e){return!e.isEnabled||e.isBypassed?{stopPropagation:!1,swallow:!1}:e.button!==0||e.hasModifier||!e.isModelTrigger?{stopPropagation:!1,swallow:!1}:e.isModelLabOpen||this.phase==="triggered_held"||this.phase==="absorbing_release"?{stopPropagation:!0,swallow:!0}:e.isNativeMenuOpen||e.isImeComposing?{stopPropagation:!1,swallow:!1}:{stopPropagation:!0,swallow:!1}}onPointerDown(e){return!e.isEnabled||e.isBypassed?{action:"passthrough"}:e.isModelLabOpen&&!e.isInModelLab&&e.isModelTrigger?e.button!==0||e.hasModifier||!e.isPrimary?{action:"passthrough"}:(this.phase="absorbing_release",this.activePointerId=e.pointerId,this.triggerRect=null,this.visualShown=!1,this.suppressMouseUpUntilMs=e.now+15e3,this.suppressClickUntilMs=e.now+15e3,{action:"absorb_while_mlab_open",closeModelLab:!(this.mlabOpenedAtMs>=0&&e.now-this.mlabOpenedAtMs<this.cfg.openDebounceMs),swallow:!0}):!e.isModelTrigger||e.button!==0||e.hasModifier||!e.isPrimary?{action:"passthrough"}:e.isImeComposing?{action:"passthrough"}:e.isNativeMenuOpen?(this.resetAll(),{action:"release_native_menu"}):(this.clearSuppressWindows(),this.phase="pressing",this.activePointerId=e.pointerId,this.downX=e.clientX,this.downY=e.clientY,this.startMs=e.now,this.triggerRect=e.triggerRect,this.visualShown=!1,{action:"start_hold",stopPropagation:!0})}onPointerMove(e){if(this.phase!=="pressing")return{cancelled:!1,armedSuppress:!1};if(this.activePointerId!==null&&e.pointerId!==this.activePointerId)return{cancelled:!1,armedSuppress:!1};let i=Math.hypot(e.clientX-this.downX,e.clientY-this.downY),s=this.triggerRect,t=this.cfg.boundsMarginPx,n=s!==null&&(e.clientX<s.left-t||e.clientX>s.right+t||e.clientY<s.top-t||e.clientY>s.bottom+t);if(i<=this.cfg.moveTolerancePx&&!n)return{cancelled:!1,armedSuppress:!1};let l=e.now-this.startMs,o=this.visualShown&&l>=this.cfg.suppressClickMs;return this.phase="idle",this.activePointerId=null,this.triggerRect=null,this.visualShown=!1,o&&(this.suppressMouseUpUntilMs=e.now+180,this.suppressClickUntilMs=e.now+this.cfg.suppressWindowMs),{cancelled:!0,armedSuppress:o}}onTick(e){if(this.phase!=="pressing")return{active:!1,showVisual:!1,progress:0,triggered:!1};let i=e-this.startMs;i>=this.cfg.visualDelayMs&&(this.visualShown=!0);let s=Math.max(1,this.cfg.triggerMs-this.cfg.visualDelayMs),t=Math.min(1,Math.max(0,(i-this.cfg.visualDelayMs)/s));return i>=this.cfg.triggerMs?(this.markTriggered(e),{active:!1,showVisual:!0,progress:1,triggered:!0}):{active:!0,showVisual:this.visualShown,progress:t,triggered:!1}}triggerIfPressing(e){return this.phase!=="pressing"?!1:(this.markTriggered(e),!0)}markTriggered(e){this.phase="triggered_held",this.visualShown=!0,this.triggerRect=null,this.mlabOpenedAtMs=e,this.suppressMouseUpUntilMs=e+15e3,this.suppressClickUntilMs=e+15e3}onPointerUp(e){if(this.phase==="triggered_held"||this.phase==="absorbing_release"){if(this.activePointerId!==null&&typeof e.pointerId=="number"&&e.pointerId!==this.activePointerId)return{cancelHold:!1,swallow:!1};let i=this.phase==="triggered_held";return this.phase="idle",this.activePointerId=null,this.visualShown=!1,this.suppressMouseUpUntilMs=e.now+180,this.suppressClickUntilMs=e.now+this.cfg.suppressWindowMs,i&&(this.suppressAnyNonMlabClickUntilMs=e.now+120),{cancelHold:!1,swallow:!0}}if(this.phase==="pressing"){if(this.activePointerId!==null&&typeof e.pointerId=="number"&&e.pointerId!==this.activePointerId)return{cancelHold:!1,swallow:!1};let i=e.now-this.startMs,s=this.visualShown&&i>=this.cfg.suppressClickMs;return this.phase="idle",this.activePointerId=null,this.triggerRect=null,this.visualShown=!1,s?(this.suppressMouseUpUntilMs=e.now+180,this.suppressClickUntilMs=e.now+this.cfg.suppressWindowMs,{cancelHold:!0,swallow:!0}):{cancelHold:!0,swallow:!1}}return{cancelHold:!1,swallow:!1}}onMouseUp(e){if(this.phase==="triggered_held"||this.phase==="absorbing_release"){let i=this.phase==="triggered_held";return this.phase="idle",this.activePointerId=null,this.visualShown=!1,this.suppressMouseUpUntilMs=0,this.suppressClickUntilMs=e.now+this.cfg.suppressWindowMs,i&&(this.suppressAnyNonMlabClickUntilMs=e.now+120),{cancelHold:!1,swallow:!0}}if(this.phase==="pressing"){let i=this.onPointerUp(e);return i.swallow&&(this.suppressMouseUpUntilMs=0),i}return e.now<=this.suppressMouseUpUntilMs?(this.suppressMouseUpUntilMs=0,e.isModelTrigger&&this.suppressClickUntilMs>e.now+this.cfg.suppressWindowMs&&(this.suppressClickUntilMs=e.now+this.cfg.suppressWindowMs),{cancelHold:!1,swallow:!0}):{cancelHold:!1,swallow:!1}}onClick(e){return e.isInModelLab?{swallow:!1}:this.phase==="triggered_held"||this.phase==="absorbing_release"?{swallow:!0}:e.isModelLabOpen&&e.isModelTrigger?{swallow:!0}:e.isModelTrigger&&e.now<=this.suppressClickUntilMs?{swallow:!0}:e.now<=this.suppressAnyNonMlabClickUntilMs?{swallow:!0}:{swallow:!1}}onInterrupt(e,i){if(this.phase==="pressing"){let s=i-this.startMs,t=(e==="pointercancel"||e==="wheel")&&this.visualShown&&s>=this.cfg.suppressClickMs;return this.phase="idle",this.activePointerId=null,this.triggerRect=null,this.visualShown=!1,t&&(this.suppressMouseUpUntilMs=i+180,this.suppressClickUntilMs=i+this.cfg.suppressWindowMs),{cancelHold:!0}}if((this.phase==="triggered_held"||this.phase==="absorbing_release")&&(e==="pointercancel"||e==="blur"||e==="visibilityhidden")){let s=this.phase==="triggered_held";this.phase="idle",this.activePointerId=null,this.visualShown=!1,this.suppressMouseUpUntilMs=i+180,this.suppressClickUntilMs=i+this.cfg.suppressWindowMs,s&&(this.suppressAnyNonMlabClickUntilMs=i+120)}return{cancelHold:!1}}};var Lt="data-agy-prism-hold-hint",ai="agy-prism-l2-hold-hint-host",Hn=/^(?:select\s+model|选择模型|選擇模型)(?:\s*(?:[⌘⌃⌥⇧/·•|+()（）-]|[a-z0-9]{1,6}))*$/i,Rn=['[role="tooltip"]',"[data-base-ui-portal] [data-popup]","[data-base-ui-portal] [data-side] > [data-open]",'[data-floating-ui-portal] [role="tooltip"]','[data-radix-popper-content-wrapper] [role="tooltip"]'].join(",");function Bn(a){let e=a.replace(/\s+/g," ").trim();return!e||e.length>42?!1:Hn.test(e)}function Fo(a,e){let i=a.trim();if(/選擇模型/.test(i))return"\u9577\u6309\u5143\u7D20\u9078\u64C7\u5668";if(/选择模型/.test(i))return"\u957F\u6309\u5143\u7D20\u9009\u62E9\u5668";if(/^select\s+model/i.test(i))return"Hold for Element Lab";let s=(e||"").toLowerCase();return s.startsWith("zh-tw")||s.startsWith("zh-hk")||s.startsWith("zh-hant")?"\u9577\u6309\u6253\u958B\u5143\u7D20\u9078\u64C7\u5668":s.startsWith("en")?"Hold for Element Lab":"\u957F\u6309\u6253\u5F00\u5143\u7D20\u9009\u62E9\u5668"}function _n(a){let e=a;for(let i=0;i<3;i++){let s=Array.from(e.children).filter(o=>o instanceof HTMLElement&&!o.hasAttribute(Lt));if(Array.from(e.childNodes).some(o=>o.nodeType===3&&!!(o.nodeValue||"").trim())||s.length!==1)break;let n=s[0],l=n.tagName.toUpperCase();if(l==="KBD"||l==="SVG"||l==="CODE"||l==="SPAN"&&n.childNodes.length<=1)break;e=n}return e}function Oo(a){let e=a.cloneNode(!0);return e.querySelectorAll(`[${Lt}]`).forEach(i=>i.remove()),(e.textContent||"").replace(/\s+/g," ").trim()}function zo(a){return`
  [${Lt}="1"] {
    display: inline-flex !important;
    align-items: center !important;
    gap: 3px !important;
    margin-left: 7px !important;
    padding-left: 7px !important;
    border-left: 1px solid ${a?"rgba(148, 163, 184, 0.34)":"rgba(100, 116, 139, 0.30)"} !important;
    color: ${a?"#c4b5fd":"#6366f1"} !important;
    font-size: 0.92em !important;
    font-weight: 500 !important;
    line-height: 1.2 !important;
    white-space: nowrap !important;
    letter-spacing: 0.01em !important;
    vertical-align: middle !important;
  }
  [${Lt}="1"] .agy-prism-hold-hint-star {
    color: ${a?"#38bdf8":"#7c3aed"} !important;
    font-size: 0.9em !important;
    line-height: 1 !important;
  }`}function In(a,e){return`
    *, *::before, *::after { box-sizing: border-box; }
    @keyframes hintFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes hintFloatIn {
      from { opacity: 0; transform: translate(-50%, 4px) scale(0.96); }
      to { opacity: 1; transform: translate(-50%, 0) scale(1); }
    }
    .hold-hint-pop {
      position: fixed;
      inset: auto;
      margin: 0;
      padding: 5px 11px;
      border-radius: 9999px;
      background: ${a?"#1e2230":"#ffffff"};
      border: 1px solid ${a?"rgba(148, 163, 184, 0.24)":"rgba(148, 163, 184, 0.32)"};
      box-shadow: ${a?"0 8px 24px -6px rgba(0, 0, 0, 0.60), 0 0 0 1px rgba(139, 92, 246, 0.16)":"0 8px 22px -6px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(99, 102, 241, 0.10)"};
      color: ${a?"#e2e8f0":"#334155"};
      font: 500 12px/1.25 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      white-space: nowrap;
      pointer-events: auto;
      transform: translate(-50%, 0);
      z-index: 2147483040;
      animation: hintFadeIn 130ms ease-out forwards;
    }
    ${e?`@media (prefers-reduced-motion: no-preference) {
      .hold-hint-pop {
        animation: hintFloatIn 170ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
      }
    }`:""}
    .hold-hint-pop .star {
      color: ${a?"#38bdf8":"#7c3aed"};
      font-size: 11px;
      line-height: 1;
    }
    .hold-hint-pop .accent {
      color: ${a?"#c4b5fd":"#6366f1"};
    }
  `}var Di=class{constructor(e){this.opts=e}hoveredTrigger=null;hoveringFallback=!1;fallbackHost=null;fallbackShowTimer=null;fallbackHideTimer=null;portalObserver=null;scanScheduled=!1;enhancedTooltips=new Set;disposers=[];destroyed=!1;start(){if(this.destroyed||typeof document>"u"||typeof window>"u")return;let e=o=>{if(!this.opts.isEnabled()||this.opts.isBusyOrBlocked())return;let r=this.opts.findModelTrigger(o);r&&this.enterTrigger(r)},i=o=>{if(!this.hoveredTrigger)return;let r=o,c=r.target instanceof Element?r.target:null;if(!c||!this.hoveredTrigger.contains(c))return;let d=r.relatedTarget instanceof Node?r.relatedTarget:null;d&&this.hoveredTrigger.contains(d)||d&&this.fallbackHost&&this.fallbackHost.contains(d)||this.leaveTrigger()},s=o=>{if(!this.opts.isEnabled()||this.opts.isBusyOrBlocked())return;let r=this.opts.findModelTrigger(o);if(!r)return;let c=!1;try{c=r.matches(":focus-visible")}catch{c=!1}c&&this.enterTrigger(r)},t=o=>{if(!this.hoveredTrigger)return;let r=o.target instanceof Element?o.target:null;r&&this.hoveredTrigger.contains(r)&&this.leaveTrigger()},n=o=>{o.key==="Escape"&&this.hideFallbackTooltip()},l=(o,r,c,d=!0)=>{o.addEventListener(r,c,d),this.disposers.push(()=>o.removeEventListener(r,c,d))};l(document,"pointerover",e,!0),l(document,"pointerout",i,!0),l(document,"focusin",s,!0),l(document,"focusout",t,!0),l(window,"keydown",n,!0),typeof MutationObserver<"u"&&document.body&&(this.portalObserver=new MutationObserver(()=>{if(!this.opts.isEnabled()){this.removeAllNativeBadges(),this.hideFallbackTooltip();return}this.scheduleNativeTooltipScan()}),this.portalObserver.observe(document.body,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:["data-open","data-closed","hidden","aria-hidden"]}))}dismissTransientHint(){this.clearTimers(),this.hideFallbackTooltip()}scanNativeTooltips(){if(this.destroyed||typeof document>"u")return 0;if(!this.opts.isEnabled()||this.opts.isBusyOrBlocked())return this.removeAllNativeBadges(),this.hideFallbackTooltip(),0;this.pruneDisconnectedBadges();let e=Array.from(document.querySelectorAll(Rn)).filter(t=>this.isValidModelTooltipElement(t)),i=e.filter(t=>!e.some(n=>n!==t&&t.contains(n))),s=0;for(let t of i)s++,this.enhanceNativeTooltip(t);return s>0&&(this.clearShowTimer(),this.hideFallbackTooltip()),s}destroy(){for(this.destroyed=!0,this.clearTimers(),this.hideFallbackTooltip(),this.removeAllNativeBadges(),this.portalObserver?.disconnect(),this.portalObserver=null;this.disposers.length>0;)try{this.disposers.pop()?.()}catch{}this.hoveredTrigger=null}enterTrigger(e){this.clearHideTimer(),this.hoveredTrigger=e,!(this.scanNativeTooltips()>0)&&(this.clearShowTimer(),this.fallbackShowTimer=setTimeout(()=>{this.fallbackShowTimer=null,!(this.destroyed||!this.hoveredTrigger||!this.hoveredTrigger.isConnected)&&(!this.opts.isEnabled()||this.opts.isBusyOrBlocked()||this.scanNativeTooltips()>0||this.showFallbackTooltip(this.hoveredTrigger))},420))}leaveTrigger(){this.clearShowTimer(),this.hoveredTrigger=null,this.clearHideTimer(),this.fallbackHideTimer=setTimeout(()=>{this.fallbackHideTimer=null,!this.hoveringFallback&&!this.hoveredTrigger&&this.hideFallbackTooltip()},120)}scheduleNativeTooltipScan(){this.scanScheduled||this.destroyed||(this.scanScheduled=!0,queueMicrotask(()=>{this.scanScheduled=!1,this.destroyed||this.scanNativeTooltips()}))}isValidModelTooltipElement(e){if(!e.isConnected||e.hasAttribute("data-closed")||e.hasAttribute("data-ending-style")||e.hasAttribute("hidden")||e.getAttribute("aria-hidden")==="true")return!1;let i=e.getAttribute("role")||"";if(i==="menu"||i==="listbox"||i==="dialog"||e.closest(`#${ai}, [data-agy-prism-inline-monitor], [data-agy-prism-model-menu-effort]`)||e.querySelector('[role="option"], [role="menuitem"], [data-agy-prism-model-menu-effort]'))return!1;let s=e.getBoundingClientRect();if(s.width>0&&s.height>0&&(s.height<14||s.height>68||s.width<36||s.width>520))return!1;let t=Oo(e);return Bn(t)?(e.querySelector(`[${Lt}]`),!0):!1}enhanceNativeTooltip(e){let i=Oo(e),s=Fo(i,this.opts.getLocale()),t=e.querySelector(`[${Lt}="1"]`);if(t){let r=t.querySelector(".agy-prism-hold-hint-text");r&&r.textContent!==s&&(r.textContent=s),this.enhancedTooltips.add(e);return}let n=_n(e),l=document.createElement("span");l.setAttribute(Lt,"1"),l.innerHTML='<span class="agy-prism-hold-hint-star" aria-hidden="true">\u2726</span><span class="agy-prism-hold-hint-text"></span>';let o=l.querySelector(".agy-prism-hold-hint-text");o&&(o.textContent=s),n.appendChild(l),this.enhancedTooltips.add(e)}showFallbackTooltip(e){this.hideFallbackTooltip();let i=e.getBoundingClientRect();if(i.width<=0||i.height<=0)return;let s=document.createElement("div");s.id=ai,s.style.cssText="position:fixed;inset:0;z-index:2147483040;pointer-events:none;";let t=s.attachShadow({mode:"open"}),n=Fo("",this.opts.getLocale()),l=Math.max(88,Math.min(window.innerWidth-88,i.left+i.width*.5)),o=Math.max(10,i.top-34);t.innerHTML=`
      <style>${In(this.opts.isDark(),this.opts.isMotionEnabled())}</style>
      <div class="hold-hint-pop" role="tooltip" style="left:${Math.round(l)}px;top:${Math.round(o)}px;">
        <span class="star" aria-hidden="true">\u2726</span>
        <span class="accent"></span>
      </div>
    `;let r=t.querySelector(".hold-hint-pop"),c=t.querySelector(".accent");if(c&&(c.textContent=n),r&&(r.addEventListener("pointerenter",()=>{this.hoveringFallback=!0,this.clearHideTimer()}),r.addEventListener("pointerleave",()=>{this.hoveringFallback=!1,this.hoveredTrigger||this.leaveTrigger()}),typeof HTMLElement<"u"&&Object.hasOwn(HTMLElement.prototype,"popover")))try{let d=document.createElement("div");d.setAttribute("popover","hint"),d.popover==="hint"&&r.setAttribute("popover","hint")}catch{}if(document.body.appendChild(s),r&&r.getAttribute("popover")==="hint")try{r.showPopover?.()}catch{}this.fallbackHost=s}hideFallbackTooltip(){if(this.hoveringFallback=!1,this.fallbackHost&&(this.fallbackHost.remove(),this.fallbackHost=null),typeof document<"u")for(let e of document.querySelectorAll(`#${ai}`))e.remove()}removeAllNativeBadges(){for(let e of this.enhancedTooltips)e.querySelectorAll(`[${Lt}]`).forEach(i=>i.remove());if(this.enhancedTooltips.clear(),typeof document<"u")for(let e of document.querySelectorAll(`[${Lt}]`))e.remove()}pruneDisconnectedBadges(){for(let e of Array.from(this.enhancedTooltips))e.isConnected||this.enhancedTooltips.delete(e)}clearShowTimer(){this.fallbackShowTimer!==null&&(clearTimeout(this.fallbackShowTimer),this.fallbackShowTimer=null)}clearHideTimer(){this.fallbackHideTimer!==null&&(clearTimeout(this.fallbackHideTimer),this.fallbackHideTimer=null)}clearTimers(){this.clearShowTimer(),this.clearHideTimer()}};var Fn=[{id:"gemini-3.8-flash",label:"Gemini 3.8 Flash",desc:"\u6781\u901F\u4F4E\u5F00\u9500\uFF08\u63A8\u8350\u9ED8\u8BA4\uFF09",supportedEfforts:["low","medium","high"]},{id:"gemini-4-hydrogen",label:"Gemini 4 Hydrogen",desc:"\u8F7B\u5FEB\u65B0\u4E00\u4EE3\u6A21\u578B",supportedEfforts:["low","medium","high","xhigh"]},{id:"gemini-4-argon",label:"Gemini 4 Argon",desc:"\u51C6\u786E\u5EA6\u4E0E\u901F\u5EA6\u5747\u8861",supportedEfforts:["low","medium","high"]},{id:"gemini-4-carbon",label:"Gemini 4 Carbon",desc:"\u590D\u6742\u591A\u8F6E\u8BED\u5883\u7406\u89E3\u66F4\u7A33",supportedEfforts:["low","medium","high"]},{id:"gemini-4-neon",label:"Gemini 4 Neon",desc:"\u65D7\u8230\u7EA7\u6807\u9898\u63D0\u70BC\u8D28\u91CF",supportedEfforts:["low","medium","high","xhigh"]},{id:"claude-sonnet-5-5",label:"Claude Sonnet 5.5",desc:"\u4E2D\u6587\u4E0E\u6280\u672F\u6587\u6848\u7EC6\u817B\u51C6\u786E",supportedEfforts:["low","medium","high"]},{id:"claude-opus-5-5",label:"Claude Opus 5.5",desc:"\u9876\u7EA7\u8BED\u4E49\u603B\u7ED3\u80FD\u529B",supportedEfforts:["low","medium","high"]},{id:"gpt-oss-120b",label:"GPT-OSS 120B",desc:"\u5F00\u6E90\u5927\u53C2\u6570\u6A21\u578B\uFF08\u56FA\u5B9A Medium\uFF09",supportedEfforts:["medium"]}],cl=["\u8BF7\u6309\u7167\u4EE5\u4E0B\u9ED8\u8BA4\u89C4\u8303\u4E3A\u5F53\u524D\u4F1A\u8BDD\u63D0\u70BC\u7B80\u660E\u3001\u7A33\u5B9A\u7684\u4FA7\u8FB9\u680F\u6807\u9898\uFF1A","1. \u7EDF\u4E00\u683C\u5F0F\uFF1A<\u7C7B\u522Bemoji> <\u6838\u5FC3\u5BF9\u8C61>\uFF5C<\u6301\u7EED\u76EE\u6807>","   - \u7C7B\u522B emoji \u53EA\u80FD\u4ECE\u4EE5\u4E0B 8 \u4E2A\u4E2D\u4EFB\u9009\u5176\u4E00\uFF0C\u540E\u63A5 1 \u4E2A\u534A\u89D2\u7A7A\u683C\uFF1A","     \u{1F3AC} \u5185\u5BB9\u5236\u4F5C\uFF08\u89C6\u9891/\u811A\u672C/\u526A\u8F91/\u53D1\u5E03\uFF09","     \u{1F9E9} \u5DE5\u5177\u5F00\u53D1\uFF08\u4EE3\u7801/\u529F\u80FD/\u63D2\u4EF6/Bug \u4FEE\u590D/\u811A\u672C\uFF09","     \u{1F50E} \u5BF9\u6BD4\u8C03\u7814\uFF08\u6A21\u578B\u5BF9\u6BD4/\u7ADE\u54C1\u5206\u6790/\u8D44\u6599\u6392\u67E5\uFF09","     \u{1F3A8} \u9875\u9762\u8BBE\u8BA1\uFF08\u5E03\u5C40/UI \u7F8E\u5316/\u52A8\u6548/\u6837\u5F0F\u8FD8\u539F\uFF09","     \u{1F4DD} \u65B9\u6CD5\u6574\u7406\uFF08\u6587\u6863/\u62A5\u544A/\u65B9\u6848/PPT/\u89C4\u8303\u6574\u7406\uFF09","     \u{1F4C5} \u65E5\u7A0B\u5B89\u6392\uFF08\u4F1A\u8BAE/\u65E5\u7A0B/\u63D0\u9192/\u5F85\u529E\uFF09","     \u2699\uFE0F \u73AF\u5883\u914D\u7F6E\uFF08\u5B89\u88C5/\u90E8\u7F72/\u6743\u9650/\u8FDE\u63A5\u914D\u7F6E\uFF09","     \u{1F4AC} \u4E00\u822C\u8BA8\u8BBA\uFF08\u660E\u786E\u4E3B\u9898\u4F46\u4E0D\u5C5E\u4E8E\u4E0A\u8FF0\u7C7B\u522B\uFF09","   - \u5FC5\u987B\u5305\u542B\u4E14\u4EC5\u5305\u542B 1 \u4E2A\u5168\u89D2\u7AD6\u7EBF\u300C\uFF5C\u300D\uFF0C\u5DE6\u53F3\u5747\u4E0D\u53EF\u4E3A\u7A7A\u4E14\u7AD6\u7EBF\u4E24\u4FA7\u4E0D\u52A0\u7A7A\u683C\u3002","   - \u5BF9\u8C61\u5728\u524D\uFF08\u5199\u5177\u4F53\u6A21\u5757\u3001\u4EA7\u54C1\u3001\u5DE5\u5177\u6216\u4E3B\u9898\u540D\uFF0C\u4E0D\u4EE5\u201C\u4F18\u5316/\u5236\u4F5C/\u4FEE\u590D\u201D\u7B49\u52A8\u8BCD\u5F00\u5934\uFF09\uFF1B\u76EE\u6807\u5728\u540E\uFF08\u7B80\u77ED\u81EA\u7136\u77ED\u8BED\uFF0C\u8868\u8FBE\u6301\u7EED\u4E3B\u7EBF\u76EE\u6807\uFF0C\u4E0D\u5806\u53E0\u4E34\u65F6\u6D4B\u8BD5\u6216\u63D0\u4EA4\u6B65\u9AA4\uFF09\u3002","   - \u603B\u957F\u5EA6\u63A7\u5236\u5728 8~36 \u5B57\u7B26\uFF08\u6700\u957F\u4E0D\u8D85\u8FC7 48 \u5B57\u7B26\uFF09\uFF0C\u8BED\u8A00\u8DDF\u968F\u7528\u6237\u8FD1\u671F\u4E3B\u8981\u4EA4\u6D41\u8BED\u8A00\uFF0C\u4E13\u4E1A\u672F\u8BED\u4FDD\u7559\u539F\u6587\u3002","2. \u4E3B\u7EBF\u7A33\u5B9A\u6027\uFF1A",'   - \u4EC5\u5F53\u5F53\u524D\u6807\u9898\u4E3A\u7A7A\u3001\u4E0D\u7B26\u5408\u89C4\u8303\u3001\u6216\u7528\u6237\u660E\u786E\u8F6C\u5411\u65B0\u4E3B\u7EBF\u65F6\u624D\u8FD4\u56DE action="rename"\uFF1B','   - \u82E5\u5F53\u524D\u6807\u9898\u5DF2\u7ECF\u7B26\u5408\u89C4\u8303\u4E14\u4E3B\u7EBF\u4ECD\u7136\u51C6\u786E\uFF0C\u5FC5\u987B\u8FD4\u56DE action="keep" \u5E76\u539F\u6837\u4FDD\u7559\u65E7\u6807\u9898\uFF1B','   - \u82E5\u5BF9\u8BDD\u4EC5\u542B\u95EE\u5019\u3001\u786E\u8BA4\u6216\u4FE1\u606F\u4E0D\u8DB3\uFF0C\u8FD4\u56DE action="keep"\u3002',"3. \u907F\u91CD\u4E0E\u5B89\u5168\uFF1A","   - \u907F\u514D\u4E0E\u540C\u9879\u76EE\u5DF2\u6709\u6807\u9898\u5B8C\u5168\u91CD\u540D\uFF0C\u4F18\u5148\u7528\u6709\u4F9D\u636E\u7684\u6A21\u5757\u540D\u6216\u76EE\u6807\u5DEE\u5F02\u533A\u5206\uFF1B","   - \u4E25\u7981\u5305\u542B\u7EDD\u5BF9\u8DEF\u5F84\u3001URL\u3001\u5BC6\u94A5\u3001Token\u3001\u90AE\u7BB1\u3001\u624B\u673A\u53F7\u6216\u6362\u884C\u7B26\u3002"].join(`
`),No=["low","medium","high","xhigh"];function Do(a,e){let i=(a||"gemini-3.8-flash").trim(),s=/^(.*?)-(low|medium|high|xhigh)$/i.exec(i),t=(s?s[1]:i).toLowerCase(),n=Fn.find(o=>o.id===t),l=e;if(n&&!n.supportedEfforts.includes(e)){let o=No.indexOf(e),r=n.supportedEfforts[0],c=99;for(let d of n.supportedEfforts){let h=Math.abs(No.indexOf(d)-o);h<c&&(c=h,r=d)}l=r}if(n){let o=`${n.id}-${l}`,r=l==="xhigh"?"XHigh":l[0].toUpperCase()+l.slice(1);return{cliModel:o,effectiveEffort:l,displayLabel:`${n.label} (${r})`,preset:n}}return{cliModel:i,effectiveEffort:l,displayLabel:`${i} (${l})`}}var On=["boop","toss","chase","cheer_duo","wave_jump","sing","stretch","firework_show","conga","orbit_dance","hide_peek","coffee_break","code_review","acrobatics","meteor_wish","rainbow_parade","domino_hop","group_photo","tug_of_war","nap_yawn","disco_party","rainbow_bridge","fishing_pond","spotlight_solo","campfire_story","magic_portal","kite_fly","laser_chase","standup_meeting","bug_hunt","hot_potato","trampoline","pyramid_cheer","musical_chairs","paper_plane","tai_chi"],ni=["prism-sprite","quantum-fox","astro-owl","crystal-slime","nebula-cat","cyber-shiba","aurora-dragon","star-bunny"],Ns=6,zn=Ns,Wi="agy-prism-l2-mascot-host",Ds="agy-prism-l2-mascot-chat",Xo="agy-prism-mascot-dock-side",Dt=264,Vo=52,Nn=Dt+Vo,Mt=68,$=58,Hs=34,Rs=30,Gs=['[data-testid="user-message"]','[data-testid="assistant-message"]','[data-testid="agent-response"]','[data-testid*="message"]','[data-testid*="response"]','[role="log"]','[role="feed"]',"article",".prose",".markdown-body"].join(", "),qi="table, thead, tbody, tfoot, tr, td, th, pre, blockquote, article, .prose, .markdown-body",Ko=new Set(["TABLE","THEAD","TBODY","TFOOT","TR","TD","TH","PRE","BLOCKQUOTE","ARTICLE"]),Us=["button","a[href]","input","select","textarea","summary",'[role="button"]','[role="menuitem"]','[role="tab"]','[role="option"]','[role="checkbox"]','[role="switch"]','[contenteditable="true"]'].join(", ");function pt(a,e="ui",i=15){let s=n=>`pm-${e}-${a}-${n}`,t={brand:`
      <defs>
        <linearGradient id="${s("a")}" x1="2" y1="2" x2="18" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="52%" stop-color="#818cf8"/>
          <stop offset="100%" stop-color="#34d399"/>
        </linearGradient>
      </defs>
      <path d="M10 2.2L17.4 15.6H2.6L10 2.2Z" fill="url(#${s("a")})" fill-opacity="0.22" stroke="url(#${s("a")})" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M10 2.6V15.4" stroke="url(#${s("a")})" stroke-width="1.2" stroke-opacity="0.72"/>
      <path d="M13.6 9.3L18.2 7.5M14.8 11.7L18.5 12.1" stroke="#38bdf8" stroke-width="1.25" stroke-linecap="round"/>
      <circle cx="10" cy="10.4" r="1.45" fill="#ffffff" stroke="url(#${s("a")})" stroke-width="1.1"/>
    `,summary:`
      <defs>
        <linearGradient id="${s("a")}" x1="2" y1="2" x2="18" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0ea5e9"/>
          <stop offset="100%" stop-color="#6366f1"/>
        </linearGradient>
        <linearGradient id="${s("b")}" x1="4" y1="14" x2="16" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#818cf8"/>
        </linearGradient>
      </defs>
      <rect x="2.6" y="2.6" width="14.8" height="14.8" rx="4" fill="url(#${s("a")})" fill-opacity="0.13" stroke="url(#${s("a")})" stroke-width="1.4"/>
      <path d="M5.6 7.3L6.9 8.6L9.4 5.9" stroke="#0284c7" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M11.1 7.3H14.5" stroke="url(#${s("a")})" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="6.7" cy="11.1" r="1.1" fill="#6366f1"/>
      <path d="M9.6 11.1H14.5" stroke="url(#${s("a")})" stroke-width="1.45" stroke-linecap="round" stroke-opacity="0.78"/>
      <rect x="5.3" y="13.7" width="9.4" height="1.9" rx="0.95" fill="url(#${s("b")})" fill-opacity="0.24"/>
      <rect x="5.3" y="13.7" width="6.5" height="1.9" rx="0.95" fill="url(#${s("b")})"/>
    `,usage:`
      <defs>
        <linearGradient id="${s("a")}" x1="4" y1="17" x2="4" y2="10" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#0ea5e9"/>
        </linearGradient>
        <linearGradient id="${s("b")}" x1="10" y1="17" x2="10" y2="7.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#818cf8" stop-opacity="0.38"/>
          <stop offset="100%" stop-color="#6366f1"/>
        </linearGradient>
        <linearGradient id="${s("c")}" x1="15.5" y1="17" x2="15.5" y2="5.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#34d399" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#10b981"/>
        </linearGradient>
        <linearGradient id="${s("d")}" x1="3" y1="9" x2="17" y2="3.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="55%" stop-color="#8b5cf6"/>
          <stop offset="100%" stop-color="#10b981"/>
        </linearGradient>
      </defs>
      <rect x="3" y="11.2" width="3.2" height="5.6" rx="1.2" fill="url(#${s("a")})"/>
      <rect x="8.4" y="8.8" width="3.2" height="8" rx="1.2" fill="url(#${s("b")})"/>
      <rect x="13.8" y="6.6" width="3.2" height="10.2" rx="1.2" fill="url(#${s("c")})"/>
      <path d="M3.6 8.6C6.4 8.2 8.2 5.9 10.6 5.5C12.7 5.2 14.3 4.4 16.1 3.3" stroke="url(#${s("d")})" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="16.2" cy="3.3" r="1.55" fill="#10b981"/>
      <circle cx="16.2" cy="3.3" r="0.6" fill="#ffffff"/>
    `,cheer:`
      <defs>
        <linearGradient id="${s("a")}" x1="3" y1="3" x2="16" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fbbf24"/>
          <stop offset="55%" stop-color="#fb7185"/>
          <stop offset="100%" stop-color="#a855f7"/>
        </linearGradient>
      </defs>
      <path d="M9.4 2.5L11.1 7.2L15.8 8.9L11.1 10.6L9.4 15.3L7.7 10.6L3 8.9L7.7 7.2L9.4 2.5Z" fill="url(#${s("a")})" fill-opacity="0.26" stroke="url(#${s("a")})" stroke-width="1.35" stroke-linejoin="round"/>
      <path d="M15.3 12.2L16.1 14.1L18 14.9L16.1 15.7L15.3 17.6L14.5 15.7L12.6 14.9L14.5 14.1L15.3 12.2Z" fill="#f59e0b"/>
      <circle cx="15.4" cy="4.4" r="1.05" fill="#fb7185"/>
    `,feed:`
      <defs>
        <linearGradient id="${s("a")}" x1="3" y1="4" x2="17" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#fb923c"/>
          <stop offset="100%" stop-color="#f43f5e"/>
        </linearGradient>
      </defs>
      <path d="M5.2 6.2L3 4.6L4.6 9.2M14.8 13.8L17 15.4L15.4 10.8" stroke="url(#${s("a")})" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="6" y="6" width="8" height="8" rx="3.4" transform="rotate(-45 10 10)" fill="url(#${s("a")})" fill-opacity="0.22" stroke="url(#${s("a")})" stroke-width="1.45"/>
      <path d="M8.7 8.4C9.4 7.8 10.5 7.8 11.2 8.4" stroke="#ffffff" stroke-width="1.2" stroke-linecap="round"/>
    `,play:`
      <defs>
        <linearGradient id="${s("a")}" x1="2" y1="4" x2="18" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#a855f7"/>
        </linearGradient>
      </defs>
      <ellipse cx="10" cy="10" rx="7.2" ry="3.3" transform="rotate(-28 10 10)" stroke="url(#${s("a")})" stroke-width="1.35" stroke-opacity="0.72"/>
      <ellipse cx="10" cy="10" rx="7.2" ry="3.3" transform="rotate(28 10 10)" stroke="url(#${s("a")})" stroke-width="1.35" stroke-opacity="0.45"/>
      <circle cx="10" cy="10" r="2.7" fill="url(#${s("a")})"/>
      <circle cx="9.2" cy="9.2" r="0.85" fill="#ffffff"/>
      <circle cx="15.8" cy="6.2" r="1.2" fill="#34d399"/>
    `,dock:`
      <defs>
        <linearGradient id="${s("a")}" x1="2" y1="3" x2="18" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0ea5e9"/>
          <stop offset="100%" stop-color="#14b8a6"/>
        </linearGradient>
      </defs>
      <rect x="2.6" y="4" width="14.8" height="12" rx="3.2" fill="url(#${s("a")})" fill-opacity="0.12" stroke="url(#${s("a")})" stroke-width="1.4"/>
      <path d="M6.4 10H13.6M8.4 8L6.2 10L8.4 12M11.6 8L13.8 10L11.6 12" stroke="url(#${s("a")})" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
    `,chat:`
      <defs>
        <linearGradient id="${s("a")}" x1="2.5" y1="3" x2="17.5" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#8b5cf6"/>
        </linearGradient>
      </defs>
      <path d="M4.6 4.2H15.4C16.5 4.2 17.4 5.1 17.4 6.2V12.2C17.4 13.3 16.5 14.2 15.4 14.2H9.2L5.6 16.9V14.2H4.6C3.5 14.2 2.6 13.3 2.6 12.2V6.2C2.6 5.1 3.5 4.2 4.6 4.2Z" fill="url(#${s("a")})" fill-opacity="0.16" stroke="url(#${s("a")})" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M10 6.8L10.7 8.5L12.4 9.2L10.7 9.9L10 11.6L9.3 9.9L7.6 9.2L9.3 8.5L10 6.8Z" fill="url(#${s("a")})"/>
    `,talent:`
      <defs>
        <linearGradient id="${s("a")}" x1="3" y1="3" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="50%" stop-color="#f472b6"/>
          <stop offset="100%" stop-color="#fbbf24"/>
        </linearGradient>
      </defs>
      <path d="M10 2.6V5.5M10 14.5V17.4M2.6 10H5.5M14.5 10H17.4M4.8 4.8L6.8 6.8M13.2 13.2L15.2 15.2M15.2 4.8L13.2 6.8M6.8 13.2L4.8 15.2" stroke="url(#${s("a")})" stroke-width="1.45" stroke-linecap="round"/>
      <circle cx="10" cy="10" r="2.6" fill="url(#${s("a")})"/>
      <circle cx="10" cy="10" r="0.95" fill="#ffffff"/>
    `,pause:`
      <defs>
        <linearGradient id="${s("a")}" x1="3" y1="3" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#64748b"/>
          <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="7.2" fill="url(#${s("a")})" fill-opacity="0.12" stroke="url(#${s("a")})" stroke-width="1.35"/>
      <rect x="7.4" y="6.8" width="1.9" height="6.4" rx="0.9" fill="url(#${s("a")})"/>
      <rect x="10.8" y="6.8" width="1.9" height="6.4" rx="0.9" fill="url(#${s("a")})"/>
    `,resume:`
      <defs>
        <linearGradient id="${s("a")}" x1="3" y1="3" x2="17" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#10b981"/>
          <stop offset="100%" stop-color="#38bdf8"/>
        </linearGradient>
      </defs>
      <circle cx="10" cy="10" r="7.2" fill="url(#${s("a")})" fill-opacity="0.14" stroke="url(#${s("a")})" stroke-width="1.35"/>
      <path d="M8.3 6.9L13.6 10L8.3 13.1V6.9Z" fill="url(#${s("a")})"/>
    `};return`<svg class="pm-svg-ico" width="${i}" height="${i}" viewBox="0 0 20 20" fill="none" aria-hidden="true">${t[a]}</svg>`}var Go=[["\u8D34\u8D34\u5145\u7535 \u2726","\u80FD\u91CF +100%!"],["\u4ECA\u5929\u624B\u611F\u771F\u597D","\u7F13\u5B58\u4E5F\u62C9\u6EE1\u5566~"],["\u6765\u63A5\u5149\u7403\uFF01","\u7A33\u7A33\u63A5\u4F4F \u2726"],["\u601D\u8DEF\u8D85\u987A\u7545","\u4E00\u8D77\u51B2\u51B2\u51B2!"],["\u559D\u53E3\u6C34\u5427 \u2615","\u62A4\u773C\u6700\u91CD\u8981~"],["\u78B0\u4E2A\u5934\u597D\u8FD0\u6765","Bug \u9000\u6563 \u2728"],["\u4ECA\u5929\u6548\u7387\u7206\u8868","\u5FC5\u987B\u52A0\u9E21\u817F \u2726"],["\u51FB\u638C\u5E86\u795D\uFF01","\u9ED8\u5951\u6EE1\u5206 \u2665"]],Gi=[["\u6B63\u5728\u51B2\u523A\u4E2D\u26A1","\u6211\u6765\u9012\u5496\u5561 \u2615"],["\u4E13\u6CE8\u63A8\u6F14\u4E2D\u2026","\u7A33\u4F4F\uFF0C\u80FD\u641E\u5B9A!"],["\u4EE3\u7801\u98DE\u901F\u4EA7\u51FA","\u52A0\u6CB9\u52A0\u6CB9 \u2726"],["\u903B\u8F91\u8D85\u4E1D\u6ED1","\u5355\u6D4B\u5FC5\u5168\u7EFF \u2713"],["\u601D\u8DEF\u5DF2\u5C31\u4F4D","\u540E\u52E4\u5E94\u63F4\u62C9\u6EE1 \u26A1"]],Uo=["\u5168\u5458\u5E94\u63F4 \u2726","\u4EE3\u7801\u5FC5\u8FC7 \u26A1","\u96F6\u62A5\u9519\u62A4\u4F53 \u2728","\u6C14\u52BF\u62C9\u6EE1\u5566!","\u7075\u611F +999 \u266A","\u7A33\u64CD\u80DC\u5238 \u2665"],Bs=["\u266A \u5199\u4EE3\u7801\u771F\u5FEB\u4E50~","\u266C \u96F6 Bug \u534F\u594F\u66F2","\u266A \u8282\u594F\u8D85\u7A33\u54D2","\u266B \u7F13\u5B58\u5168\u547D\u4E2D\u5566~","\u2669 \u6784\u5EFA\u4E00\u6B21\u901A\u8FC7!","\u266C \u661F\u7A7A\u4E0B\u7684\u65CB\u5F8B \u2726"],_s=["\u6478\u9C7C\u7EED\u547D 3 \u79D2 \u2615","\u51B0\u7F8E\u5F0F\u7EED\u676F!","\u9888\u690E\u8F6C\u4E00\u5708~","\u559D\u53E3\u6E29\u6C34\u6DA6\u6DA6\u5589","\u8FDC\u773A 20 \u79D2\u62A4\u773C \u2726","\u5145\u597D\u7535\u7EE7\u7EED\u51B2!"],Is=["\u8FD9\u884C\u5199\u5F97\u771F\u4F18\u96C5","LGTM \u79D2\u8FC7 \u2713","\u8FB9\u754C\u8003\u8651\u8D85\u5468\u5168","\u5355\u6D4B\u5168\u7EFF\u5566 \u2726","\u96F6\u8026\u5408\u597D\u8BC4!","\u7EDD\u65E0 Bug \u62A4\u4F53 \u2728"],Fs=["\u5FEB\u770B\u6D41\u661F \u{1F320}","\u8BB8\u613F\u96F6\u7EBF\u4E0A Bug!","\u613F\u9700\u6C42\u6C38\u4E0D\u53D8\u66F4~","\u613F\u989D\u5EA6\u7528\u4E0D\u5B8C \u2726","\u613F\u6784\u5EFA\u79D2\u8FC7 \u26A1","\u8BB8\u4E2A\u5C0F\u5C0F\u5FC3\u613F \u2665"],Os=["wave_jump","sing","stretch","firework_show","hide_peek","coffee_break","acrobatics","meteor_wish","rainbow_parade","nap_yawn","disco_party","rainbow_bridge","fishing_pond","spotlight_solo","campfire_story","magic_portal","kite_fly","laser_chase","bug_hunt","trampoline","paper_plane","tai_chi"],Dn=["toss","boop","chase","conga","orbit_dance","tug_of_war","domino_hop","group_photo","code_review","cheer_duo","standup_meeting","hot_potato","pyramid_cheer","musical_chairs","bug_hunt","laser_chase","magic_portal","campfire_story"],Gn=["firework_show","meteor_wish","acrobatics","rainbow_parade","wave_jump","sing","hide_peek","coffee_break","nap_yawn","stretch","disco_party","rainbow_bridge","fishing_pond","spotlight_solo","kite_fly","trampoline","paper_plane","tai_chi"],Un=["cheer_duo","code_review","standup_meeting","coffee_break","meteor_wish","tai_chi","campfire_story","stretch"],qn=["coffee_break","meteor_wish","tai_chi","fishing_pond","stretch"],qo={1:[1.04],2:[1.04,.92],3:[1.02,.92,.88],4:[.98,.9,.86,.84],5:[.94,.88,.85,.82,.8],6:[.9,.85,.82,.8,.78,.76]};function C(a,e,i){return Math.max(e,Math.min(i,a))}function jt(a){return String(a).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Wn(a){let e=ni.indexOf(a);return ni[(e+1)%ni.length]}function zs(a,e){let i=C(Math.floor(a)||1,1,Ns),s=i<=2?Dt:Dt+(i-2)*Vo,t=s;if(typeof e=="number"&&Number.isFinite(e)&&e>0){let p=Math.max(160,Math.floor(e));t=Math.min(s,p)}let n=24,l=Math.max(n+40,t-30),o=l-n,r=C(t/s,.78,1),c=qo[i]??qo[Ns],d=[];if(i===1){let p=t>=Dt?186:Math.round(n+o*.72);d.push({x:C(p,n,l),scale:Number((c[0]*r).toFixed(2))})}else if(i===2&&t>=Dt)d.push({x:178,scale:c[0]}),d.push({x:92,scale:c[1]});else if(i===3&&t>=Nn)d.push({x:236,scale:c[0]}),d.push({x:152,scale:c[1]}),d.push({x:68,scale:c[2]});else{let p=Math.min(20,Math.max(4,Math.round(o*.06))),m=n+p,f=Math.max(m+20,l-p),v=(f-m)/(i-1);for(let y=0;y<i;y++){let b=Math.round(f-y*v),M=Number((c[y]*r).toFixed(2));d.push({x:C(b,n,l),scale:M})}}let h=i>=2?Math.floor((o-8)/(i-1)):38,u=C(Math.min(38,h),16,38),g=C(Math.min(28,h),14,28);return{stageW:t,minGap:u,boopGap:g,slots:d}}function Wo(a){if(Array.isArray(a.roster)&&a.roster.length>0){let i=[];for(let s of a.roster)if(ni.includes(s)&&!i.includes(s)&&(i.push(s),i.length>=zn))break;if(i.length>0)return i}let e=ni.includes(a.species)?a.species:"prism-sprite";return a.duo?[e,Wn(e)]:[e]}function Ui(a){return a==="working"||a==="thinking"||a==="running_tool"||a==="waiting_subagent"}function Yn(a,e){let i=`${a||""} ${e||""}`.toLowerCase();return i.trim()?/subagent|swarm|子代理|协作/.test(i)?"subagent":/edit|write|apply|patch|修改|写入|编辑|重构|生成/.test(i)?"code":/search|read|grep|outline|list|find|检索|搜索|读取|调研|排查/.test(i)?"search":/command|check|test|build|exec|terminal|构建|测试|验证|命令|编译/.test(i)?"command":"generic":"generic"}function Xn(a,e){let i=c=>c?typeof c.percent=="number"&&Number.isFinite(c.percent)?C(c.percent/100,0,1):c.totalSteps>0?C(c.completedSteps/c.totalSteps,0,1):null:null,s=i(a),t=i(e),n=e.phase==="waiting_subagent"?"subagent":Yn(e.toolName,e.headline);if(e.phase==="completed"&&a&&a.phase!=="completed")return{event:"grand_celebrate",ratio:1,toolKind:n,label:"\u4EFB\u52A1\u5706\u6EE1\u5B8C\u6210 \u2726"};if(e.phase==="error"&&a&&a.phase!=="error")return{event:"error_comfort",ratio:t,toolKind:n,label:"\u7A33\u4F4F\u4E00\u8D77\u4FEE"};let l=a?.contextUsagePercent??0,o=e.contextUsagePercent??0;if(e.isNewChat&&a&&!a.isNewChat||a&&l>=55&&o>0&&l-o>=25&&o<=45)return{event:"context_fresh",ratio:t,toolKind:n,label:"\u7115\u7136\u4E00\u65B0 \u2726"};if(e.completedSteps>(a?.completedSteps??0)){if((s??0)<.5&&(t??0)>=.5&&(t??0)<1)return{event:"halfway",ratio:t,toolKind:n,label:"\u8FDB\u5EA6\u8FC7\u534A \u2726"};if((s??0)<.8&&(t??0)>=.8&&(t??0)<1)return{event:"sprint",ratio:t,toolKind:n,label:"\u51B2\u523A\u6536\u5C3E \u26A1"};let c=e.totalSteps>0?`${e.completedSteps}/${e.totalSteps}`:"+1 \u6B65";return{event:"step_advance",ratio:t,toolKind:n,label:c}}return(e.phase==="thinking"||e.phase==="running_tool"||e.phase==="waiting_subagent")&&(e.streamingTps??0)>=75&&(a?.streamingTps??0)<75?{event:"turbo_stream",ratio:t,toolKind:n,label:`\u26A1 ${Math.round(e.streamingTps||0)} tok/s`}:(e.generationCount??0)>(a?.generationCount??0)&&(e.cacheHitRate??0)>=85?{event:"cache_boost",ratio:t,toolKind:n,label:`\u7F13\u5B58 ${Math.round(e.cacheHitRate||0)}%`}:o>=80&&l<80?{event:"context_high",ratio:t,toolKind:n,label:`\u6C34\u4F4D ${Math.round(o)}%`}:{event:"none",ratio:t,toolKind:n,label:""}}function Vn(){try{return window.localStorage?.getItem(Xo)==="left"?"left":"right"}catch{return"right"}}function Kn(a){try{window.localStorage?.setItem(Xo,a)}catch{}}function Yi(a,e){if(!a)return!1;if(e&&(a===e||e.contains(a)))return!0;let i=a;return i.id===Wi||i.id===Ds||i.dataset?.agyPrismMascot==="1"?!0:!!a.closest?.(`#${Wi}, #${Ds}, [data-agy-prism-mascot="1"]`)}function jo(a){if(typeof window>"u"||typeof window.getComputedStyle!="function")return!1;let e=window.getComputedStyle(a).overflowY;return e==="auto"||e==="scroll"||e==="overlay"?a.scrollHeight>a.clientHeight+8?!0:a.getBoundingClientRect().height>200:!1}function jn(a){let e=a.tagName?.toUpperCase();return!!(e&&Ko.has(e)||a.matches?.(Gs)||a.matches?.(qi)||a.querySelector?.(Gs)||a.querySelector?.(qi)||a.closest?.(qi))}function Jn(a,e){let i=typeof document<"u"?document.body:null,s=typeof document<"u"?document.documentElement:null,t=a.parentElement,n=0;for(;t&&n<40&&!(t===i||t===s||t.contains(e));){if(jo(t)||t.matches?.(Gs)||t.matches?.(qi)||Ko.has(t.tagName?.toUpperCase()||""))return!0;t=t.parentElement,n++}return!1}function Zn(a){if((a.textContent||"").trim().length>0||a.querySelector?.(Us))return!0;if(typeof window<"u"&&typeof window.getComputedStyle=="function"){let e=window.getComputedStyle(a),i=!!(e.backgroundColor&&e.backgroundColor!=="transparent"&&e.backgroundColor!=="rgba(0, 0, 0, 0)"),s=Number.parseFloat(e.borderTopWidth||"0")>0||Number.parseFloat(e.borderBottomWidth||"0")>0,t=!!(e.boxShadow&&e.boxShadow!=="none");return i||s||t}return!1}function Qn(a){if(typeof window>"u"||typeof window.getComputedStyle!="function")return!1;let e=a;for(let i=0;i<3&&e;i++){let s=window.getComputedStyle(e).position;if(s==="fixed"||s==="absolute"||s==="sticky")return!0;e=e.parentElement}return!1}function Yo(a,e,i,s,t,n,l=!1){if(Yi(a,n)||a===e||a.contains(e)||e.contains(a)||jn(a)||Jn(a,e))return!1;let o=a.getBoundingClientRect();return o.width<Math.max(160,i.width*.42)||o.height<24||o.height>220||Math.min(o.right,i.right)-Math.max(o.left,i.left)<Math.min(i.width,o.width)*.4||o.bottom>s+18||o.bottom<s-28||o.top>=s-8||i.top-o.top>t||jo(a)||l&&(!Qn(a)||!a.querySelector?.(Us))?!1:Zn(a)}function er(a,e){let i=a.getBoundingClientRect(),s=typeof window<"u"&&window.innerHeight>0?window.innerHeight:900,t=Math.min(240,Math.max(120,Math.round(s*.32))),n=i.top,l=[],o=new Set,r=typeof document<"u"?document.body:null,c=typeof document<"u"?document.documentElement:null;for(let d=0;d<2;d++){let h=null,u=n,g=a;for(let p=0;p<3&&g?.parentElement;p++){let m=g.parentElement;if(m===r||m===c||m.getBoundingClientRect().height>i.height+t+60)break;let v=Array.from(m.children);for(let y of v){if(y===g||o.has(y)||!Yo(y,a,i,n,t,e,!1))continue;let b=y.getBoundingClientRect();b.top<u&&(u=b.top,h=y)}g=m}if(!h&&typeof document<"u"&&typeof document.elementsFromPoint=="function"){let p=n-16;if(p>6){let m=[C(i.right-56,i.left+20,i.right-12),C(i.right-140,i.left+20,i.right-12),i.left+i.width*.5];for(let f of m){let v=document.elementsFromPoint(f,p);for(let y of v){if(Yi(y,e))continue;let b=y;for(let M=0;M<6&&b&&!(b===r||b===c);M++){if(!o.has(b)&&Yo(b,a,i,n,t,e,!0)){let k=b.getBoundingClientRect();k.top<u&&(u=k.top,h=b);break}b=b.parentElement}if(h)break}if(h)break}}}if(!h)break;o.add(h),l.push(h),n=u}return{top:n,stackEls:l}}function Nt(a,e,i){if(typeof document>"u"||typeof document.elementsFromPoint!="function")return!1;let s=document.elementsFromPoint(a,e),t=0;for(let n of s){if(Yi(n,i))continue;let l=n;if(t++,t>8)break;let o=l.closest?.(Us);if(o&&!Yi(o,i)){let r=o.tagName?.toLowerCase();if(r==="input"||r==="textarea"||r==="select"||o.getAttribute?.("contenteditable")==="true")return!0;let c=o.getBoundingClientRect();if(c.width>0&&c.height>0&&c.width<=480&&c.height<=140)return!0}if(typeof window<"u"&&typeof window.getComputedStyle=="function"&&window.getComputedStyle(l).cursor==="pointer"){let c=l.getBoundingClientRect();if(c.width>0&&c.width<=180&&c.height>0&&c.height<=64)return!0}}return!1}var Xi=class{host=null;shadow=null;canvas=null;ctx=null;hitLayer=null;hitEls=new Map;hitTransformCache=new Map;chatBtn=null;chatHost=null;menuHost=null;rafId=null;destroyed=!1;opts;activeRoster=["prism-sprite"];stageW=Dt;minGap=38;boopGap=28;lastAvailableWidth;mood="idle";moodNote="";forceAwakeTaskRunning=!1;actors=[];sparks=[];rings=[];badges=[];meteors=[];orb=null;social=null;socialSeq=0;recentSocialKinds=[];nextSocialAt=Date.now()+5500;lastInteractAt=Date.now();hovering=!1;pointerX=Dt*.5;pointerY=Mt*.5;draggingActor=null;dragHitEl=null;dragPointerId=null;dragStartX=0;dragStartY=0;dragLastX=0;dragLastY=0;dragLastTs=0;dragThrowVx=0;dragThrowVy=0;dragMoved=!1;lastClickAt=0;celebrateUntil=0;anchorRect=null;effectiveAnchorTop=null;lastComposerEl=null;lastAnchorKey="";dockSide=Vn();stackResizeObserver=null;observedStackEls=new Set;passThroughActive=!1;passThroughTimer=null;lastProgressCue=null;activeToolKind="generic";isTurboStream=!1;isSprintPhase=!1;contextWaterlinePct=0;lastTypingNotifyAt=0;userPaused=!1;reducedMotion=!1;reducedMotionMql=null;chatLoading=!1;pendingReqId="";chatTimeoutTimer=null;timedOutReqIds=new Set;activeModel="auto";activeEffort="low";chatHistory=[];chatMsgSeq=0;chatStreamState=null;lastMenuCtx=null;trackedTimers=new Set;socialTimers=new Set;constructor(e){this.opts={...e},this.activeModel=(e.model||"auto").trim()||"auto",this.activeEffort=e.effort||"low",typeof window<"u"&&typeof window.matchMedia=="function"&&(this.reducedMotionMql=window.matchMedia("(prefers-reduced-motion: reduce)"),this.reducedMotion=this.reducedMotionMql.matches,this.reducedMotionMql.addEventListener?.("change",this.onReducedMotionChange)),this.initActors(),this.mount(),document.addEventListener("visibilitychange",this.onVisibility),document.addEventListener("pointerdown",this.onGlobalPointerDown,!0),this.isAnimationAllowed()?this.wake():this.render()}onReducedMotionChange=e=>{this.reducedMotion=e.matches,this.chatHost&&this.chatStreamState&&this.renderChatPopup()};isAnimationAllowed(){return!this.destroyed&&this.opts.animated&&!this.userPaused}getMaxSparks(){return Math.min(128,56+Math.max(0,this.actors.length-3)*18)}getMaxRings(){return Math.min(20,10+Math.max(0,this.actors.length-3)*3)}setActorBubble(e,i,s,t=Date.now()){!e||!i||(e.bubbleText=i,e.bubbleUntil=t+s,e.bubbleAt=t)}pickRandomSocialKind(e){if(e.length<=1)return e[0]??"wave_jump";let i=e.filter(n=>!this.recentSocialKinds.includes(n)),s=i.length>0?i:e.filter(n=>n!==this.recentSocialKinds[this.recentSocialKinds.length-1]),t=s.length>0?s:e;return t[Math.floor(Math.random()*t.length)]}scheduleTimer(e,i,s="stage"){if(this.destroyed)return null;let t=null;return t=window.setTimeout(()=>{t!==null&&(this.trackedTimers.delete(t),this.socialTimers.delete(t)),!this.destroyed&&e()},i),this.trackedTimers.add(t),s==="social"&&this.socialTimers.add(t),t}clearSocialTimers(){for(let e of this.socialTimers)window.clearTimeout(e),this.trackedTimers.delete(e);this.socialTimers.clear()}clearChatTimeout(){this.chatTimeoutTimer!==null&&(window.clearTimeout(this.chatTimeoutTimer),this.chatTimeoutTimer=null)}clearAllTimers(){this.clearChatTimeout(),this.clearSocialTimers();for(let e of this.trackedTimers)window.clearTimeout(e);this.trackedTimers.clear()}resolveChatTimeoutMs(){return typeof this.opts.chatTimeoutMs=="number"&&Number.isFinite(this.opts.chatTimeoutMs)&&this.opts.chatTimeoutMs>=100?Math.round(this.opts.chatTimeoutMs):this.activeEffort==="low"?45e3:this.activeEffort==="medium"?62e3:88e3}computeChairPositions(e,i){let s=Math.max(1,i-1),t=[];if(s===1)return t.push(Math.round(e*.5)),t;let n=Math.min(48,Math.max(24,Math.round(e*.14))),l=Math.max(24,e-n*2);for(let o=0;o<s;o++)t.push(Math.round(n+l*o/(s-1)));return t}clampActivePropsToStage(e,i){let s=e>0?i/e:1,t=this.social;if(t){if(t.kind==="trampoline")t.propX=i*.5;else if(t.kind==="musical_chairs"&&t.chairXs?.length)t.chairXs=this.computeChairPositions(i,Math.max(2,t.chairXs.length+1));else if(typeof t.propX=="number"){let r=t.kind==="bug_hunt"?Math.min(38,Math.floor(i*.22)):t.kind==="laser_chase"?Math.min(30,Math.floor(i*.18)):t.kind==="kite_fly"?Math.min(24,Math.floor(i*.16)):t.kind==="paper_plane"?20:18,c=Math.max(r,i-r);t.propX=C(t.propX*s,r,c)}if(t.planeTrail&&t.planeTrail.length>0){let r=Math.max(20,i-20);for(let c of t.planeTrail)c.x=C(c.x*s,20,r)}if(t.kind==="tug_of_war"){let r=Math.max(4,Math.min(14,i*.08));t.tugOffset=C(t.tugOffset,-r,r)}}if(this.orb){let r=Math.max(10,i-10);this.orb.x=C(this.orb.x*s,10,r);for(let c of this.orb.trail)c.x=C(c.x*s,10,r)}let n=Math.max(24,i-24);for(let r of this.badges)r.x=C(r.x,24,n);let l=Math.max(12,i-12);for(let r of this.rings)r.x=C(r.x,12,l);let o=Math.max(6,i-6);for(let r of this.sparks)r.x=C(r.x,6,o);for(let r of this.meteors)r.x=C(r.x,6,o)}syncStageDimensions(e=!0){let i=this.stageW,s=zs(this.activeRoster.length,this.lastAvailableWidth),t=s.stageW;this.stageW=t,this.minGap=s.minGap,this.boopGap=s.boopGap;for(let n=0;n<this.actors.length;n++){let l=this.actors[n],o=s.slots[n];o&&(l.scale=o.scale),l.x=C(l.x,24,Math.max(24,t-30))}t!==i&&this.clampActivePropsToStage(i,t),this.host&&(this.host.style.width=`${t}px`),this.canvas&&(this.canvas.width!==t*2&&(this.canvas.width=t*2),this.canvas.style.width=`${t}px`),this.syncHitBoxes(),e&&this.lastComposerEl&&(this.lastAnchorKey="",this.syncAnchor(this.lastComposerEl))}initActors(){let e=(s,t,n,l)=>({id:s,species:t,x:n,y:$,vx:0,vy:0,dir:s%2===0?1:-1,phase:Math.random()*Math.PI*2,blinkTimer:2+Math.random()*3,pokeCount:0,comboCount:0,lastPokeAt:0,sulkUntil:0,happyUntil:0,dragging:!1,bubbleText:"",bubbleUntil:0,bubbleAt:0,scale:l,scaleX:1,scaleY:1,tilt:0,spin:0,spinVel:0,shakeUntil:0,petStrokeDist:0,lastStrokeX:0,lastStrokeAt:0});this.activeRoster=Wo(this.opts);let i=zs(this.activeRoster.length,this.lastAvailableWidth);this.stageW=i.stageW,this.minGap=i.minGap,this.boopGap=i.boopGap,this.actors=this.activeRoster.map((s,t)=>{let n=i.slots[t]??i.slots[i.slots.length-1]??{x:186,scale:.84};return e(t,s,n.x,n.scale)}),this.clearSocialTimers(),this.orb=null,this.social=null,this.socialSeq++,this.meteors=[],this.syncStageDimensions(),this.rebuildHitButtons()}mount(){document.getElementById(Wi)?.remove();let e=document.createElement("div");e.id=Wi,e.dataset.agyPrismMascot="1",e.dataset.dockSide=this.dockSide,e.dataset.theme=this.opts.isDark?"dark":"light",e.style.cssText=`position:fixed;left:0;top:0;z-index:2147482600;pointer-events:none;width:${this.stageW}px;height:${Mt}px;opacity:0;transform:translate3d(-9999px,-9999px,0);will-change:transform;transition:opacity 180ms ease;`;let i=e.attachShadow({mode:"open"});i.innerHTML=`
      <style>
        :host { display:block; position:relative; pointer-events:none; }
        canvas {
          width: ${this.stageW}px;
          height: ${Mt}px;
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
          width: ${Hs}px;
          height: ${Rs}px;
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
          border: 1px solid rgba(15,23,42,0.16);
          background: rgba(255,255,255,0.92);
          color: #0284c7;
          font-size: 10px;
          line-height: 1;
          display: grid;
          place-items: center;
          cursor: pointer;
          pointer-events: auto;
          opacity: 0.72;
          transition: transform 150ms ease, opacity 150ms ease, box-shadow 150ms ease, background 150ms ease, color 150ms ease, border-color 150ms ease;
          box-shadow: 0 3px 10px rgba(0,0,0,0.12);
          padding: 0;
          -webkit-user-select: none;
          user-select: none;
        }
        :host([data-theme="dark"]) .chat-fab {
          border-color: rgba(148,187,255,0.36);
          background: rgba(17,22,34,0.88);
          color: #7dd3fc;
          box-shadow: 0 3px 10px rgba(0,0,0,0.42);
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
      <canvas width="${this.stageW*2}" height="${Mt*2}" aria-hidden="true"></canvas>
      <div class="hit-layer"></div>
      <button type="button" class="chat-fab" title="\u5524\u9192\u5BA0\u7269\u5C0F\u804A & \u6700\u4F4E\u6A21\u578B\u5FEB\u6377\u6C47\u603B" aria-label="\u6253\u5F00\u5BA0\u7269\u4F34\u4FA3\u5FEB\u804A">\u2726</button>
    `,document.body.appendChild(e),this.host=e,this.shadow=i,this.canvas=i.querySelector("canvas"),this.ctx=this.canvas?.getContext("2d")??null,this.hitLayer=i.querySelector(".hit-layer"),this.chatBtn=i.querySelector(".chat-fab"),this.rebuildHitButtons(),this.chatBtn?.addEventListener("pointerenter",this.onChatFabPointerProbe),this.chatBtn?.addEventListener("pointermove",this.onChatFabPointerProbe),this.chatBtn?.addEventListener("click",s=>{if(Nt(s.clientX,s.clientY,this.host)){this.enterPassThrough();return}s.stopPropagation(),this.toggleChatPopup()})}rebuildHitButtons(){if(this.hitLayer){this.hitLayer.innerHTML="",this.hitEls.clear(),this.hitTransformCache.clear();for(let e of this.actors){let i=document.createElement("button");i.type="button",i.className="pet-hit",i.dataset.actorId=String(e.id),i.title="\u5DE6\u952E\u6233\u4E00\u6233 \xB7 \u53CC\u51FB\u6253\u5F00\u5BA0\u7269\u95EE\u7B54/\u6C47\u603B \xB7 \u53F3\u952E\u83DC\u5355\uFF08\u6295\u5582/\u4E92\u52A8/\u5207\u6362\u505C\u9760\u4FA7\uFF09 \xB7 \u6309\u4F4F\u53EF\u62D6\u62FD",i.setAttribute("aria-label",`${e.id===0?"\u4E3B\u5BA0\u7269":"\u4F19\u4F34\u5BA0\u7269"}\u4EA4\u4E92\u624B\u67C4\uFF1A\u5DE6\u952E\u4E92\u52A8\u3001\u6309\u4F4F\u62D6\u52A8\u6216\u805A\u7126\u540E\u4F7F\u7528\u65B9\u5411\u952E\u79FB\u52A8\uFF0C\u53F3\u952E\u6253\u5F00\u83DC\u5355`),i.addEventListener("pointerenter",s=>this.onActorEnter(e,s)),i.addEventListener("pointermove",s=>this.onActorMove(e,i,s)),i.addEventListener("pointerleave",this.onLeave),i.addEventListener("pointerdown",s=>this.onActorDown(e,i,s)),i.addEventListener("pointerup",s=>this.onActorUp(i,s,!1)),i.addEventListener("pointercancel",s=>this.onActorUp(i,s,!0)),i.addEventListener("lostpointercapture",()=>this.finishDrag(!0)),i.addEventListener("contextmenu",s=>this.onActorContextMenu(e,s)),i.addEventListener("keydown",s=>this.onActorKeyDown(e,s)),this.hitLayer.appendChild(i),this.hitEls.set(e.id,i)}this.syncHitBoxes()}}syncHitBoxes(){for(let e of this.actors){let i=this.hitEls.get(e.id);if(!i)continue;let s=Math.round(C(e.x-Hs/2,0,this.stageW-Hs)),t=Math.round(C(e.y-Rs+2,0,Mt-Rs)),n=`translate3d(${s}px, ${t}px, 0)`;this.hitTransformCache.get(e.id)!==n&&(this.hitTransformCache.set(e.id,n),i.style.transform=n)}}clearStackObservers(){this.stackResizeObserver?.disconnect(),this.stackResizeObserver=null,this.observedStackEls.clear()}syncStackObservers(e){if(typeof ResizeObserver>"u")return;let i=e.length!==this.observedStackEls.size;if(!i){for(let s of e)if(!this.observedStackEls.has(s)){i=!0;break}}if(i&&(this.clearStackObservers(),e.length!==0)){this.stackResizeObserver=new ResizeObserver(()=>{!this.destroyed&&this.lastComposerEl&&this.syncAnchor(this.lastComposerEl)});for(let s of e)this.observedStackEls.add(s),this.stackResizeObserver.observe(s)}}syncAnchor(e){if(!this.host)return;if(this.lastComposerEl=e,!e||!e.isConnected){this.host.setAttribute("data-hidden","1"),this.host.style.opacity="0",this.lastAnchorKey="",this.clearStackObservers();return}let i=e.getBoundingClientRect();if(i.width<160||i.height<24){this.host.setAttribute("data-hidden","1"),this.host.style.opacity="0",this.lastAnchorKey="",this.clearStackObservers();return}this.host.removeAttribute("data-hidden"),this.anchorRect=i;let s=i.width>=220?i.width-28:Math.max(160,i.width-12),t=Math.max(160,window.innerWidth-24),n=Math.floor(Math.min(s,t));(this.lastAvailableWidth===void 0||Math.abs(this.lastAvailableWidth-n)>=4)&&(this.lastAvailableWidth=n,zs(this.activeRoster.length,n).stageW!==this.stageW&&this.syncStageDimensions(!1));let{top:l,stackEls:o}=er(e,this.host),r=this.effectiveAnchorTop;this.effectiveAnchorTop=l,this.syncStackObservers(o);let c=this.dockSide==="left"?i.left+14:i.right-this.stageW-14,d=Math.round(C(c,12,Math.max(12,window.innerWidth-this.stageW-12))),h=Math.round(Math.max(4,l-Mt+8)),u=`${d},${h},${this.dockSide},${this.stageW}`;u!==this.lastAnchorKey&&(this.lastAnchorKey=u,this.host.style.transform=`translate3d(${d}px, ${h}px, 0)`),this.host.style.opacity!=="1"&&(this.host.style.opacity="1"),this.chatHost&&r!==null&&Math.abs(r-l)>2&&this.renderChatPopup()}recheckAnchor(){this.lastComposerEl&&this.lastComposerEl.isConnected&&this.syncAnchor(this.lastComposerEl)}setTaskRunning(e){this.forceAwakeTaskRunning=e,e&&(this.lastInteractAt=Date.now(),this.wake())}syncConversationProgress(e){let i=Date.now(),s=this.lastProgressCue,{event:t,ratio:n,toolKind:l,label:o}=Xn(s,e);this.lastProgressCue={...e},this.activeToolKind=l,this.contextWaterlinePct=e.contextUsagePercent??0;let r=e.phase==="thinking"||e.phase==="running_tool"||e.phase==="waiting_subagent";if(this.isTurboStream=r&&(e.streamingTps??0)>=75,this.isSprintPhase=r&&n!==null&&n>=.8&&n<1,!s||t==="none"){r&&this.wake();return}let c=this.actors[0];if(this.lastInteractAt=i,t==="step_advance"&&c)this.launchJump(c,-135,!this.reducedMotion),c.happyUntil=i+1800,this.emitRing(c.x,$-2,"#38bdf8",26),this.emitSparks(c.x,c.y-20,6,l==="code"?"code":"star"),o&&this.emitBadge(c.x,c.y-34,o,"#38bdf8");else if(t==="halfway")this.actors.forEach((d,h)=>{this.scheduleTimer(()=>{this.actors.includes(d)&&(this.launchJump(d,-142,!this.reducedMotion),d.happyUntil=Date.now()+2600,this.emitRing(d.x,$-2,"#a78bfa",28),this.emitSparks(d.x,d.y-20,6,"petal"))},h*120)}),c&&(c.bubbleText="\u8FC7\u534A\u5566\uFF01\u7A33\u6B65\u63A8\u8FDB \u2726",c.bubbleUntil=i+2600,this.emitBadge(c.x,c.y-36,o||"50% \u2726","#a78bfa"));else if(t==="sprint")this.actors.forEach(d=>{this.launchJump(d,-120,!1),this.emitSparks(d.x,d.y-18,5,"bolt")}),c&&(c.bubbleText="\u6700\u540E\u51B2\u523A\u6536\u5C3E \u26A1",c.bubbleUntil=i+2500,this.emitBadge(c.x,c.y-35,o||"\u51B2\u523A \u26A1","#f59e0b"));else if(t==="turbo_stream"&&c)this.emitRing(c.x,$-6,"#38bdf8",30),this.emitSparks(c.x-c.dir*8,c.y-16,6,"bolt"),this.emitBadge(c.x,c.y-34,o,"#0ea5e9");else if(t==="cache_boost"&&c)this.emitRing(c.x,$-6,"#10b981",32),this.emitSparks(c.x,c.y-20,6,"star"),this.emitBadge(c.x,c.y-34,o,"#10b981");else if(t==="context_fresh")this.actors.forEach((d,h)=>{this.launchJump(d,-108-h%3*8,!1),d.sulkUntil=0,d.happyUntil=i+2400,this.emitRing(d.x,$-4,"#2dd4bf",30),this.emitSparks(d.x,d.y-20,6,"bubble")}),c&&this.setActorBubble(c,"\u6E05\u723D\u65B0\u5C40\uFF0C\u6EE1\u8840\u51FA\u53D1 \u2726",2400,i);else if(t==="context_high"&&c)this.emitRing(c.x,$-6,"#f59e0b",28),this.emitSparks(c.x,c.y-22,4,"sweat"),this.emitBadge(c.x,c.y-34,o,"#f59e0b");else if(t==="grand_celebrate")this.playGrandCelebration();else if(t==="error_comfort"){let d=["\u522B\u614C\uFF0C\u4E00\u8D77\u4FEE \u2665","\u6211\u6765\u5E2E\u4F60\u770B\u65E5\u5FD7~","\u7A33\u4F4F\u80FD\u89E3\u51B3 \u2726"];this.actors.forEach((h,u)=>{this.reducedMotion||(h.shakeUntil=i+680),u===0?this.emitSparks(h.x,h.y-22,5,"sweat"):(h.dir=c&&c.x>=h.x?1:-1,h.vx=h.dir*42,u<=2&&this.setActorBubble(h,d[(u-1)%d.length],3e3,i),this.emitSparks(h.x,h.y-20,4,"heart"))})}this.wake()}notifyUserTyping(e){if(this.destroyed||this.actors.length===0)return;let i=Date.now();if(this.lastInteractAt=i,e==="type"){if(i-this.lastTypingNotifyAt<260)return;this.lastTypingNotifyAt=i;for(let t of this.actors)t.dragging||(t.scaleX=1.07,t.scaleY=.93,t.dir=this.dockSide==="right"?-1:1);if(!this.reducedMotion&&Math.random()<.32){let t=this.actors[0];this.emitSparks(t.x,t.y-22,1,"star")}this.wake();return}let s=this.actors[0];this.launchJump(s,-122,!1),s.happyUntil=i+1600,s.bubbleText="\u6536\u5230\uFF01\u51FA\u53D1 \u2726",s.bubbleUntil=i+1700,this.emitRing(s.x,$-2,"#38bdf8",28),this.emitSparks(s.x,s.y-22,5,"star"),this.actors[1]&&!this.actors[1].dragging&&this.launchJump(this.actors[1],-96,!1),this.wake()}launchJump(e,i,s){let t=this.reducedMotion?.55:1;e.vy=i*t,e.scaleX=.87,e.scaleY=1.15,s&&!this.reducedMotion&&(e.spinVel=(e.dir>=0?1:-1)*Math.PI*5.2)}emitRing(e,i,s,t=26){let n=this.getMaxRings();for(;this.rings.length>=n;)this.rings.shift();this.rings.push({x:e,y:i,r:4,maxR:t,color:s,life:1})}emitBadge(e,i,s,t){this.badges.length>=6&&this.badges.shift(),this.badges.push({x:C(e,24,this.stageW-24),y:Math.max(12,i),vy:-18,text:s,color:t,life:1})}emitFirework(e,i){let s=["#38bdf8","#a78bfa","#34d399","#fbbf24","#f472b6"],t=this.reducedMotion?5:11,n=this.getMaxSparks();this.emitRing(e,i,s[Math.floor(Math.random()*s.length)],24);for(let l=0;l<t&&!(this.sparks.length>=n);l++){let o=Math.PI*2*l/t+(Math.random()-.5)*.25,r=28+Math.random()*34;this.sparks.push({x:e,y:i,vx:Math.cos(o)*r,vy:Math.sin(o)*r-12,color:s[l%s.length],r:1.8+Math.random()*1.2,life:1,kind:l%3===0?"petal":"star"})}}playGrandCelebration(){let e=Date.now();this.celebrateUntil=e+4600;let i=["#34d399","#a78bfa","#38bdf8","#f472b6","#fbbf24","#2dd4bf"],s=this.actors.length>=5?6:8;this.actors.forEach((t,n)=>{this.scheduleTimer(()=>{this.actors.includes(t)&&(this.launchJump(t,-144+n%3*8,!this.reducedMotion),t.happyUntil=Date.now()+4e3,this.emitRing(t.x,$-2,i[n%i.length],30),this.emitSparks(t.x,t.y-22,s,"confetti"))},Math.min(n*105,560))}),this.emitFirework(this.stageW*.25,18),this.scheduleTimer(()=>{this.emitFirework(this.stageW*.55,14)},260),this.scheduleTimer(()=>{this.emitFirework(this.stageW*.8,17)},520)}setMood(e,i=""){let s=this.mood,t=this.moodNote;this.mood=e,this.moodNote=i;let n=Date.now();if(Ui(e)){this.lastInteractAt=n;let l=this.actors[0];if(l&&i&&(i!==t||s!==e)&&(this.setActorBubble(l,i.length>18?`${i.slice(0,17)}\u2026`:i,3400,n),e==="running_tool"&&this.emitSparks(l.x,l.y-18,4,this.activeToolKind==="code"?"code":"spark")),this.actors.length>=2&&s!==e&&Math.random()<.65){let o=1+Math.floor(Math.random()*(this.actors.length-1)),r=this.actors[o]??this.actors[1],c=Gi[Math.floor(Math.random()*Gi.length)];this.setActorBubble(r,c[1],2600,n),this.launchJump(r,-82,!1)}this.wake();return}if(e==="celebrate"&&s!=="celebrate"){this.lastInteractAt=n;let l=["\u592A\u68D2\u5566\uFF01\u51FB\u638C \u{1F64C}","\u5B8C\u7F8E\u6536\u5B98 \u2726","\u5168\u573A\u6B22\u547C \u{1F389}","\u5B9E\u529B\u62C9\u6EE1 \u26A1","\u5F00\u5FC3\u8D77\u98DE~"];this.actors.forEach((o,r)=>{r===0?this.setActorBubble(o,i||"\u5927\u529F\u544A\u6210 \u2726",3200,n):r<=2&&this.setActorBubble(o,l[(r-1)%l.length],3200,n)}),this.playGrandCelebration(),this.actors.length>=2&&this.triggerSocialInteraction(Math.random()>.45?"boop":"wave_jump"),this.wake()}else if((e==="low_quota"||e==="high_ctx")&&(s!==e||i!==t)){let l=this.actors[0];l&&(this.setActorBubble(l,i||(e==="high_ctx"?"\u{1F9EA} \u5EFA\u8BAE\u538B\u7F29":"\u26A1 \u989D\u5EA6\u504F\u4F4E"),4500,n),this.launchJump(l,-85,!1)),this.wake()}else if(e==="error"&&s!=="error"){let l=this.actors[0];l&&(this.setActorBubble(l,i||"\u51FA\u9519\u5566\uFF0C\u4E00\u8D77\u6392\u67E5",4e3,n),this.reducedMotion||(l.shakeUntil=n+620),this.emitSparks(l.x,l.y-22,4,"sweat")),this.actors[1]&&this.setActorBubble(this.actors[1],"\u522B\u6025\uFF0C\u7A33\u4F4F\uFF01",3200,n),this.wake()}}nextChatMsgId(){return this.chatMsgSeq+=1,`m-${this.chatMsgSeq}`}findChatMsg(e){if(e)return this.chatHistory.find(i=>i.id===e)}trimChatHistory(){this.chatHistory.length>14&&(this.chatHistory=this.chatHistory.slice(-14))}finishActiveStream(){for(let e of this.chatHistory)e.streaming&&(e.streaming=!1);this.chatStreamState=null}celebrateLeadReply(e,i=Date.now()){let s=this.actors[0];!s||!e||(this.launchJump(s,-110,!1),s.happyUntil=i+3e3,this.setActorBubble(s,e.length>18?`${e.slice(0,17)}\u2026`:e,4800,i),this.emitSparks(s.x,s.y-22,6,"star"))}celebratePartnerReply(e){let i=this.actors[1];if(!i||!e)return;let s=Date.now();this.launchJump(i,-95,!1),i.happyUntil=s+2600,this.setActorBubble(i,e.length>16?`${e.slice(0,15)}\u2026`:e,4200,s),this.emitSparks(i.x,i.y-20,4,"heart"),this.wake()}armChatTimeout(e){this.clearChatTimeout();let i=this.resolveChatTimeoutMs();this.chatTimeoutTimer=window.setTimeout(()=>{if(this.chatTimeoutTimer=null,this.destroyed||!this.chatLoading||this.pendingReqId!==e)return;if(this.timedOutReqIds.add(e),this.timedOutReqIds.size>16){let l=this.timedOutReqIds.values().next().value;l!==void 0&&this.timedOutReqIds.delete(l)}this.chatLoading=!1,this.pendingReqId="";let s=this.chatStreamState,t=s&&s.reqId===e?this.findChatMsg(s.petMsgId):void 0;t&&t.text.trim()?(t.streaming=!1,t.meta="timeout",this.finishActiveStream()):(this.finishActiveStream(),this.chatHistory.push({id:this.nextChatMsgId(),role:"pet",text:"\u54CD\u5E94\u8D85\u65F6\u672A\u6536\u5230\u56DE\u590D\uFF08\u53EF\u80FD Sidecar \u6B63\u5728\u91CD\u8FDE\u6216\u6A21\u578B\u7E41\u5FD9\uFF09\uFF0C\u5DF2\u81EA\u52A8\u89E3\u9501\uFF0C\u8BF7\u91CD\u8BD5 \u2726",meta:"timeout"}),this.trimChatHistory());let n=this.actors[0];n&&this.setActorBubble(n,"\u8D85\u65F6\u5566\uFF0C\u70B9\u6211\u518D\u8BD5\u4E00\u6B21~",3600),this.renderChatPopup(),this.wake()},i)}patchChatStreamDom(){let e=this.chatHost?.shadowRoot;if(!e)return!0;let i=this.chatStreamState;if(!i)return!1;let s=[],t=this.findChatMsg(i.petMsgId);t&&s.push(t);let n=this.findChatMsg(i.partnerMsgId);if(n&&s.push(n),s.length===0)return!1;let l=e.querySelector(".msgs"),o=l?l.scrollHeight-l.scrollTop-l.clientHeight<48:!1;for(let c of s){let d=e.querySelector(`.msg[data-msg-id="${c.id}"]`);if(!d)return!1;let h=d.querySelector(".txt");if(!h)return!1;h.textContent=c.text;let u=!!(c.streaming&&!this.reducedMotion);d.classList?.toggle("is-streaming",u);let g=d.querySelector(".tw-caret");if(u){if(!g&&typeof document<"u"){let p=document.createElement("span");p.className="tw-caret",p.setAttribute("aria-hidden","true"),h.nextSibling?d.insertBefore(p,h.nextSibling):d.appendChild(p)}}else g&&g.remove();if(c.meta&&!c.streaming){let p=d.querySelector(".meta");!p&&typeof document<"u"&&(p=document.createElement("div"),p.className="meta",d.appendChild(p)),p&&(p.textContent=c.meta)}}let r=e.querySelector(".loading");return r&&r.remove(),o&&l&&(l.scrollTop=l.scrollHeight),!0}receiveAssistantStream(e){if(this.destroyed)return;let i=e.requestId||"";if(i&&this.timedOutReqIds.has(i)||i&&this.pendingReqId&&i!==this.pendingReqId)return;let s=(e.reply||"").trim(),t=e.partnerReply&&this.actors[1]?e.partnerReply.trim():"";if(!s&&!t)return;let n=Date.now();this.lastInteractAt=n,i&&this.chatLoading&&this.pendingReqId===i&&this.armChatTimeout(i);let l=this.chatStreamState,o=!1;if(!l||i&&l.reqId!==i){this.finishActiveStream();let c={id:this.nextChatMsgId(),role:"pet",text:s,streaming:!t};this.chatHistory.push(c),this.trimChatHistory(),l={reqId:i||`stream-${n}`,petMsgId:c.id,partnerMsgId:null,modelUsed:e.modelUsed},this.chatStreamState=l,o=!0}else{let c=this.findChatMsg(l.petMsgId);c&&s&&(c.text=s,c.streaming=!t),e.modelUsed&&(l.modelUsed=e.modelUsed)}if(t&&this.actors[1]){let c=this.findChatMsg(l.partnerMsgId);c?(c.text=t,c.streaming=!0):(c={id:this.nextChatMsgId(),role:"partner",text:t,streaming:!0},this.chatHistory.push(c),this.trimChatHistory(),l.partnerMsgId=c.id,o=!0);let d=this.actors[1];this.setActorBubble(d,t.length>16?`${t.slice(0,15)}\u2026`:t,4200,n)}let r=this.actors[0];r&&s&&this.setActorBubble(r,s.length>18?`${s.slice(0,17)}\u2026`:s,5e3,n),(o||!this.patchChatStreamDom())&&this.renderChatPopup(),this.wake()}receiveAssistantReply(e){if(this.destroyed)return;let i=e.requestId||"";if(i&&this.timedOutReqIds.has(i)||i&&this.pendingReqId&&i!==this.pendingReqId)return;this.clearChatTimeout(),this.chatLoading=!1,this.pendingReqId="";let s=Date.now();this.lastInteractAt=s;let t=(e.reply||"").trim(),n=e.partnerReply&&this.actors[1]?e.partnerReply.trim():"",l=this.chatStreamState,o=!!(l&&(!i||l.reqId===i));if(this.chatStreamState=null,t){let r=o&&l?this.findChatMsg(l.petMsgId):void 0;r?(r.text=t,r.streaming=!1,r.meta=e.modelUsed||l?.modelUsed):this.chatHistory.push({id:this.nextChatMsgId(),role:"pet",text:t,streaming:!1,meta:e.modelUsed}),this.celebrateLeadReply(t,s)}if(n&&this.actors[1]){let r=o&&l?this.findChatMsg(l.partnerMsgId):void 0;r?(r.text=n,r.streaming=!1):this.chatHistory.push({id:this.nextChatMsgId(),role:"partner",text:n,streaming:!1}),this.scheduleTimer(()=>{this.celebratePartnerReply(n)},220)}for(let r of this.chatHistory)r.streaming&&(r.streaming=!1);this.trimChatHistory(),this.renderChatPopup(),this.wake()}triggerSocialInteraction(e){let i=Date.now(),s=this.actors.length<2?Os:On,t=e&&(this.actors.length>=2||Os.includes(e))?e:this.pickRandomSocialKind(s);this.recentSocialKinds.push(t),this.recentSocialKinds.length>10&&this.recentSocialKinds.shift(),this.clearSocialTimers();let n=++this.socialSeq,l=()=>!this.destroyed&&this.social?.id===n,o=(p,m)=>this.scheduleTimer(()=>{l()&&p()},m,"social"),r={boop:3500,toss:Math.min(6400,3400+this.actors.length*480),chase:3900,cheer_duo:3600,wave_jump:3200+this.actors.length*140,sing:4400,stretch:3200,firework_show:3800,conga:4300,orbit_dance:4200,hide_peek:3400,coffee_break:3800,code_review:4100,acrobatics:3600,meteor_wish:4500,rainbow_parade:3800,domino_hop:3600+this.actors.length*120,group_photo:4100,tug_of_war:4300,nap_yawn:3600+this.actors.length*260,disco_party:4400,rainbow_bridge:4300,fishing_pond:4200,spotlight_solo:4400,campfire_story:4500,magic_portal:4400,kite_fly:4300,laser_chase:4200,standup_meeting:4100,bug_hunt:4100,hot_potato:Math.min(5400,3200+this.actors.length*360),trampoline:4400,pyramid_cheer:4200,musical_chairs:4400,paper_plane:4200,tai_chi:4600},c;if(this.actors.length>=2){let p=Math.floor(Math.random()*this.actors.length),m=(p+1+Math.floor(Math.random()*(this.actors.length-1)))%this.actors.length;m===p&&(m=(p+1)%this.actors.length),c=[p,m]}let d=Math.random()>.5?1:-1,h=this.actors.length>0?Math.floor(Math.random()*this.actors.length):0,u=t==="musical_chairs"?this.computeChairPositions(this.stageW,this.actors.length):[];this.social={id:n,kind:t,untilMs:i+(r[t]??3600),phase:0,spoken:!1,stage:0,flashAlpha:0,tugOffset:0,tugSnapped:!1,pairIndices:c,leaderIdx:h,paradeDir:d,propX:this.stageW*.5,propY:$-8,propVx:d*68,propVy:0,propActive:!0,propPhase:0,chairXs:u.length>0?u:void 0,portalCool:t==="magic_portal"?{}:void 0,planeTrail:t==="paper_plane"?[]:void 0},this.nextSocialAt=i+7200+Math.random()*5200;let g=["#38bdf8","#a78bfa","#34d399","#f472b6","#fbbf24","#2dd4bf"];if(t==="toss"&&this.actors.length>=2){let p=this.actors[0],m=this.actors[1],f=m.x-p.x,v=C(Math.abs(f)/145,.48,.85);this.orb={x:p.x,y:p.y-20,vx:f/v,vy:-135,targetActorIdx:1,bouncesLeft:Math.max(3,this.actors.length+1),color:"#38bdf8",trail:[]},p.dir=f>=0?1:-1,m.dir=f>=0?-1:1,this.setActorBubble(p,"\u63A5\u4F4F\u5149\u7403\uFF01",1900,i)}else if(t==="cheer_duo"&&this.actors.length>=2){let p=Gi[Math.floor(Math.random()*Gi.length)];this.setActorBubble(this.actors[0],p[0],2200,i),this.launchJump(this.actors[0],-105,!1),this.actors.slice(1).forEach((m,f)=>{o(()=>{if(m.dragging)return;let v=Date.now();this.launchJump(m,-110-f%2*10,!1),m.happyUntil=v+2400,f===0?(this.setActorBubble(m,p[1],2400,v),this.emitSparks(m.x,m.y-20,5,"heart")):f===1?(this.setActorBubble(m,Uo[Math.floor(Math.random()*Uo.length)],2200,v),this.emitSparks(m.x,m.y-20,4,"star")):(this.emitRing(m.x,$-2,g[(f+1)%g.length],22),this.emitSparks(m.x,m.y-20,4,"star"))},320+f*180)})}else if(t==="wave_jump"){let p=[...this.actors].sort((f,v)=>f.x-v.x),m=["\u4E00\u4E8C\u8DF3 \u2726","\u8DDF\u7740\u8D77\u98DE!","\u5B8C\u7F8E\u843D\u5730 \u266A","\u4EBA\u6D6A\u6765\u88AD!","\u4F18\u96C5\u7A7A\u7FFB~","\u538B\u8F74\u8D77\u98DE \u2726"];p.forEach((f,v)=>{o(()=>{if(f.dragging)return;let y=Date.now();this.launchJump(f,-138,!this.reducedMotion),f.happyUntil=y+2400,(v===0||v===p.length-1||v===Math.floor(p.length/2))&&this.setActorBubble(f,m[v%m.length],1900,y),this.emitRing(f.x,$-2,g[v%g.length],24),this.emitSparks(f.x,f.y-20,5,"note")},v*120)})}else if(t==="sing"){let p=Math.floor(Math.random()*Bs.length);this.actors.forEach((m,f)=>{m.happyUntil=i+3800,o(()=>{let v=Date.now();(f<3||f===this.actors.length-1)&&this.setActorBubble(m,Bs[(p+f)%Bs.length],2200,v),this.emitSparks(m.x,m.y-24,4,"note")},f*320)})}else if(t==="stretch"){for(let p of this.actors)p.dragging||(p.scaleX=.82,p.scaleY=1.24,p.happyUntil=i+2200,this.emitSparks(p.x,p.y-20,4,"bubble"));this.setActorBubble(this.actors[0],"\u4F38\u4E2A\u5927\u61D2\u8170~ \u2726",2200,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u80A9\u9888\u653E\u677E\u4E00\u4E0B~",2e3)},550)}else if(t==="firework_show")this.actors.forEach((m,f)=>{this.launchJump(m,-118-f%3*10,!1),m.happyUntil=i+3200}),this.setActorBubble(this.actors[0],"\u770B\u661F\u706B\u7EFD\u653E \u2726",2400,i),(this.actors.length>=4?[.18,.42,.64,.84]:[.28,.56,.78]).forEach((m,f)=>{o(()=>{this.emitFirework(this.stageW*m,14+f%2*6)},f*240)});else if(t==="conga"&&this.actors.length>=2){this.setActorBubble(this.actors[0],"\u5EB7\u52A0\u5C0F\u706B\u8F66\u53D1\u8F66\u5566 \u{1F682}",2200,i),this.actors.length>=2&&o(()=>{this.setActorBubble(this.actors[this.actors.length-1],"\u6EF4\u561F\u6EF4\u561F\u8DDF\u7D27~ \u266A",2100)},520);for(let p of this.actors)p.happyUntil=i+3800,this.emitSparks(p.x,p.y-20,3,"note")}else if(t==="orbit_dance"&&this.actors.length>=2){this.setActorBubble(this.actors[0],"\u4F18\u96C5\u7F16\u82B1\u7BEE\u5706\u821E\u66F2~",2300,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u6362\u4E2A\u821E\u4F34\u8F6C\u5708\u5708 \u266A",2100)},700);for(let p of this.actors)p.happyUntil=i+3800,this.emitSparks(p.x,p.y-20,4,"petal")}else if(t==="hide_peek"){for(let p of this.actors)p.dragging||(p.vx=0,p.scaleX=1.32,p.scaleY=.42);this.setActorBubble(this.actors[0],"\u5618\u2026\u85CF\u597D\u5566 \u{1F440}",1150,i)}else if(t==="coffee_break"){let p=Math.floor(Math.random()*_s.length);this.actors.forEach((m,f)=>{m.happyUntil=i+3200,this.emitSparks(m.x,m.y-22,3,"bubble"),f<3&&o(()=>{this.setActorBubble(m,_s[(p+f)%_s.length],2300),this.emitSparks(m.x,m.y-22,3,"heart")},f*450)})}else if(t==="code_review"&&this.actors.length>=2){let p=this.actors[h]??this.actors[0];this.setActorBubble(p,"\u5F00\u59CB\u840C\u5BA0\u4EE3\u7801\u8BC4\u5BA1 \u{1F50D}",1600,i);for(let m of this.actors)this.emitSparks(m.x,m.y-22,3,"code")}else if(t==="acrobatics"){for(let p of this.actors)p.dragging||(p.vx=0,p.scaleX=1.24,p.scaleY=.68);this.setActorBubble(this.actors[0],"\u6742\u6280\u84C4\u529B\u2026\u4E09\u4E8C\u4E00!",700,i)}else if(t==="meteor_wish"){let p=this.reducedMotion?3:Math.min(9,5+this.actors.length),m=["#7dd3fc","#c4b5fd","#fde68a","#f9a8d4","#6ee7b7"];for(let v=0;v<p;v++)o(()=>{this.meteors.push({x:this.stageW*(.18+Math.random()*.76),y:3+Math.random()*14,vx:-(115+Math.random()*75),vy:34+Math.random()*26,len:18+Math.random()*14,color:m[v%m.length],life:1})},v*360);let f=Math.floor(Math.random()*Fs.length);this.actors.forEach((v,y)=>{v.vx=0,v.happyUntil=i+4e3,y<3&&o(()=>{this.setActorBubble(v,Fs[(f+y)%Fs.length],2400),this.emitSparks(v.x,v.y-24,4,"star")},260+y*520)})}else if(t==="rainbow_parade"){this.setActorBubble(this.actors[0],"\u6781\u5149\u6DA1\u8F6E\u51B2\u523A \u26A1",2200,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u5403\u6211\u4E03\u5F69\u5C3E\u6C14 \u2726",2e3)},420);for(let p of this.actors)p.happyUntil=i+3400}else if(t==="domino_hop"&&this.actors.length>=2){let p=[...this.actors].sort((m,f)=>m.x-f.x);this.setActorBubble(p[0],"\u591A\u7C73\u8BFA\u63A5\u529B\u51B2\u649E!",1700,i),p.forEach((m,f)=>{o(()=>{if(m.dragging)return;let v=Date.now(),y=f===p.length-1;m.dir=y?-1:1,m.vx=y?-35:68,this.launchJump(m,y?-144:-118,y&&!this.reducedMotion),m.happyUntil=v+2400,this.emitRing(m.x,$-2,g[f%g.length],24),this.emitSparks(m.x,m.y-18,5,y?"confetti":"spark"),y?this.setActorBubble(m,"\u538B\u8F74\u8FDE\u73AF\u7A7A\u7FFB \u2726",2200,v):f===1&&this.setActorBubble(m,"\u54CE\u5440\u5F39\u98DE\u5566~",1600,v)},f*240)})}else if(t==="group_photo"&&this.actors.length>=2)this.setActorBubble(this.actors[0],"\u96C6\u5408\u62CD\u5168\u5BB6\u798F \u{1F4F8}",1500,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"C \u4F4D\u8BA9\u7ED9\u6211~",1200)},380);else if(t==="tug_of_war"&&this.actors.length>=2){let p=[...this.actors].sort((m,f)=>m.x-f.x);this.setActorBubble(p[0],"\u4E00\u4E8C\u62C9\uFF01\u5DE6\u8FB9\u51B2 \u26A1",2e3,i),this.setActorBubble(p[p.length-1],"\u53F3\u8FB9\u7EDD\u4E0D\u8BA4\u8F93!",2e3,i);for(let m of this.actors)m.happyUntil=i+3800}else if(t==="nap_yawn"){let p=[...this.actors].sort((f,v)=>f.x-v.x),m=["\u54C8\u6B20\u2026\u6709\u70B9\u56F0 \u{1F971}","\u88AB\u4F20\u67D3\u6253\u54C8\u6B20\u4E86~","\u6211\u4E5F\u56F0\u4E86\u2026\u547C"];p.forEach((f,v)=>{o(()=>{if(f.dragging)return;let y=Date.now();f.scaleX=.88,f.scaleY=1.18,f.vx=0,v<3&&this.setActorBubble(f,m[v%m.length],1700,y),this.emitSparks(f.x,f.y-24,3,"zzz")},v*360)}),o(()=>{let f=Date.now();for(let v of this.actors)v.dragging||(this.launchJump(v,-124,!1),v.happyUntil=f+2e3,this.emitSparks(v.x,v.y-20,4,"bolt"));this.setActorBubble(this.actors[0],"\u7529\u7529\u5934\u77AC\u95F4\u6E05\u9192 \u2726",2e3,f)},p.length*360+520)}else if(t==="disco_party"){let p=["\u706F\u5149\u97F3\u54CD\u5C31\u4F4D \u{1FAA9}","\u4ECA\u591C\u4E0D\u52A0\u73ED\u8E66\u8FEA!","DJ \u5207\u6B4C \u266A","\u8D5B\u535A\u821E\u738B\u5728\u6B64 \u2726"];this.setActorBubble(this.actors[0],p[0],2100,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],p[1+Math.floor(Math.random()*3)],2100)},620);for(let m of this.actors)m.happyUntil=i+4200,this.emitSparks(m.x,m.y-22,4,"confetti")}else if(t==="rainbow_bridge"){this.setActorBubble(this.actors[0],"\u5F69\u8679\u62F1\u6865\u51FA\u6765\u5566 \u{1F308}",2200,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u597D\u8FD0\u8FDE\u8FDE \u2726",2e3)},700);for(let p of this.actors)p.happyUntil=i+4e3,this.emitSparks(p.x,p.y-20,4,"petal")}else if(t==="fishing_pond")this.setActorBubble(this.actors[0],"\u613F\u8005\u4E0A\u94A9 \u{1F3A3}",1650,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u4ECA\u5929\u7EDD\u4E0D\u7A7A\u519B~",1400)},420);else if(t==="spotlight_solo"){let p=this.actors[h]??this.actors[0];this.setActorBubble(p,"\u4ECA\u65E5 C \u4F4D\u767B\u573A \u{1F31F}",2200,i);let m=this.actors.find(f=>f.id!==p.id);m&&o(()=>{this.setActorBubble(m,"\u5168\u573A\u6253 Call \u5B89\u53EF \u2665",2200)},680);for(let f of this.actors)f.happyUntil=i+4e3}else if(t==="campfire_story"){let p=["\u70E4\u706B\u804A\u4E2A\u67B6\u6784\u6545\u4E8B \u{1F525}","\u542C\u8BF4\u96F6\u70B9\u4E0A\u7EBF\u4E0D\u62A5\u9519\u2026","\u70E4\u68C9\u82B1\u7CD6\u771F\u9999 \u2726","\u597D\u6696\u548C\u5440 \u2665"];this.setActorBubble(this.actors[0],p[0],2100,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],p[1+Math.floor(Math.random()*3)],2300)},900);for(let m of this.actors)m.happyUntil=i+4200}else if(t==="magic_portal"){this.setActorBubble(this.actors[0],"\u91CF\u5B50\u4F20\u9001\u95E8\u542F\u52A8 \u{1F300}",2100,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u54BB\u2014\u77AC\u95F4\u79FB\u52A8!",2e3)},850);for(let p of this.actors)p.happyUntil=i+4e3}else if(t==="kite_fly"){let p=this.actors[0];this.social&&p&&(this.social.propX=C(p.x+26,24,Math.max(24,this.stageW-24)),this.social.propY=16),this.setActorBubble(p,"\u8D81\u7740\u5FAE\u98CE\u653E\u98CE\u7B5D \u{1FA81}",2200,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u98DE\u9AD8\u9AD8\u522B\u6302\u6811\u4E0A~",2100)},680);for(let m of this.actors)m.happyUntil=i+4e3}else if(t==="laser_chase"){if(this.social){let p=Math.min(30,Math.floor(this.stageW*.18));this.social.propX=C(this.stageW*(.25+Math.random()*.5),p,Math.max(p,this.stageW-p)),this.social.propY=$-5}this.setActorBubble(this.actors[0],"\u6293\u5230\u90A3\u4E2A\u5C0F\u7EA2\u70B9 \u{1F534}",1900,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u522B\u8DD1\uFF01\u8FD9\u6B21\u5FC5\u4E2D!",1600)},600)}else if(t==="standup_meeting"&&this.actors.length>=2){let p=["\u6BCF\u65E5\u7AD9\u4F1A 3 \u79D2\u641E\u5B9A \u{1F4CB}","\u6628\u65E5\u5DF2\u63D0\u6D4B\uFF0C\u65E0\u963B\u585E \u2713","\u4ECA\u65E5\u7EE7\u7EED\u4E1D\u6ED1\u4EA4\u4ED8 \u26A1","\u8FDB\u5EA6 100% \u7A33\u7A33\u7684!"];this.setActorBubble(this.actors[0],p[0],1700,i);let m=[...this.actors].sort((f,v)=>f.x-v.x);m.forEach((f,v)=>{o(()=>{if(f.dragging)return;let y=Date.now();this.launchJump(f,-94,!1),this.emitSparks(f.x,f.y-20,3,"code"),(v===1||v===m.length-1)&&this.setActorBubble(f,p[1+v%3],1400,y)},420+v*240)})}else if(t==="bug_hunt")this.social&&(this.social.propX=this.stageW*.5,this.social.propY=$-7,this.social.propVx=d*44),this.setActorBubble(this.actors[0],"\u53D1\u73B0\u91CE\u751F Bug\uFF01\u51B2 \u{1F41B}",1800,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u65AD\u70B9\u4E24\u9762\u5305\u6284 \u26A1",1500)},480);else if(t==="hot_potato"&&this.actors.length>=2){let p=this.actors[0],f=this.actors[1].x-p.x,v=C(Math.abs(f)/215,.26,.46);this.orb={x:p.x,y:p.y-20,vx:f/v,vy:-118,targetActorIdx:1,bouncesLeft:Math.max(4,this.actors.length+2),color:"#ef4444",hot:!0,trail:[]},this.setActorBubble(p,"\u70EB\u70EB\u70EB\u5FEB\u63A5\u4F4F \u{1F525}",1600,i)}else if(t==="trampoline"){this.social&&(this.social.propX=this.stageW*.5,this.social.propPhase=0),this.setActorBubble(this.actors[0],"\u5F39\u7C27\u5E8A\u8D77\u98DE \u{1F938}",2100,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u5F39\u5F39\u5F39\u592A\u4E0A\u5934\u5566~",2e3)},720);for(let p of this.actors)p.happyUntil=i+4e3}else if(t==="pyramid_cheer"&&this.actors.length>=2){this.setActorBubble(this.actors[0],"\u53E0\u7F57\u6C49\u5F00\u59CB\uFF01\u7A33\u4F4F \u{1F3AA}",1800,i);for(let p of this.actors)p.happyUntil=i+3800}else if(t==="musical_chairs"&&this.actors.length>=2){this.setActorBubble(this.actors[0],"\u97F3\u4E50\u505C\u5C31\u62A2\u51F3\u5B50 \u{1FA91}",1800,i);for(let p of this.actors)p.happyUntil=i+3600,this.emitSparks(p.x,p.y-22,2,"note")}else if(t==="paper_plane"){let p=this.actors[0],m=d;if(this.social&&p){let f=C(p.x,20,Math.max(20,this.stageW-20));this.social.propX=f,this.social.propY=p.y-18,this.social.propVx=m*92,this.social.propVy=-28,this.social.planeTrail=[{x:f,y:p.y-18}]}this.launchJump(p,-92,!1),this.setActorBubble(p,"\u653E\u98DE\u68A6\u60F3\u7EB8\u98DE\u673A \u2708\uFE0F",2200,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u98DE\u5F97\u597D\u7A33\uFF01\u5212\u4E2A\u5927\u5708~",2e3)},760);for(let f of this.actors)f.happyUntil=i+3800}else if(t==="tai_chi"){this.setActorBubble(this.actors[0],"\u5438\u6C14\u2026\u547C\u6C14\u2026\u653E\u8F7B\u677E \u262F",2400,i),this.actors[1]&&o(()=>{this.setActorBubble(this.actors[1],"\u4EE5\u9759\u5236\u52A8\u5199\u4EE3\u7801~",2300)},1200);for(let p of this.actors)p.vx=0,p.happyUntil=i+4200}this.wake()}setModelSelection(e,i){let s=(e||"auto").trim()||"auto",t=i||"low";this.activeModel===s&&this.activeEffort===t||(this.activeModel=s,this.activeEffort=t,this.opts.model=s,this.opts.effort=t,this.chatHost&&this.renderChatPopup())}updateOptions(e){let i=this.activeRoster.join(","),s=this.opts.isDark;this.opts={...this.opts,...e},typeof e.model=="string"&&(this.activeModel=e.model.trim()||"auto"),e.effort&&(this.activeEffort=e.effort);let t=typeof e.isDark=="boolean"&&e.isDark!==s;if(t&&this.host&&(this.host.dataset.theme=this.opts.isDark?"dark":"light"),Wo(this.opts).join(",")!==i&&this.initActors(),this.chatHost&&(e.model!==void 0||e.effort!==void 0||e.isDark!==void 0)&&this.renderChatPopup(),t&&this.menuHost&&this.lastMenuCtx){let l=this.actors.find(o=>o.id===this.lastMenuCtx.actorId)??this.actors[0];l?this.openMiniMenu(l,this.lastMenuCtx.clientX,this.lastMenuCtx.clientY):this.closeMiniMenu()}this.isAnimationAllowed()?(t&&this.render(),this.wake()):(this.stop(),this.render())}destroy(){this.destroyed=!0,this.stop(),this.clearAllTimers(),this.exitPassThrough(),this.clearStackObservers(),this.closeChatPopup(),this.closeMiniMenu(),this.chatLoading=!1,this.pendingReqId="",this.chatStreamState=null,this.timedOutReqIds.clear(),this.reducedMotionMql?.removeEventListener?.("change",this.onReducedMotionChange),this.reducedMotionMql=null,document.removeEventListener("visibilitychange",this.onVisibility),document.removeEventListener("pointerdown",this.onGlobalPointerDown,!0),this.chatBtn?.removeEventListener("pointerenter",this.onChatFabPointerProbe),this.chatBtn?.removeEventListener("pointermove",this.onChatFabPointerProbe),this.hitEls.clear(),this.hitTransformCache.clear(),this.meteors=[],this.orb=null,this.social=null,this.host?.remove(),this.host=null,this.shadow=null,this.canvas=null,this.ctx=null,this.hitLayer=null,this.chatBtn=null}onGlobalPointerDown=e=>{let i=e.target;this.menuHost&&i!==this.menuHost&&!this.menuHost.contains(i)&&this.closeMiniMenu(),this.chatHost&&i!==this.chatHost&&!this.chatHost.contains(i)&&i!==this.host&&!(this.host&&this.host.contains(i))&&this.closeChatPopup()};onVisibility=()=>{document.hidden?this.stop():this.opts.animated&&!this.destroyed&&this.wake()};toLocal(e){let i=this.canvas?.getBoundingClientRect();return i?{x:e.clientX-i.left,y:e.clientY-i.top}:{x:this.stageW/2,y:Mt/2}}onChatFabPointerProbe=e=>{this.draggingActor||Nt(e.clientX,e.clientY,this.host)&&this.enterPassThrough()};enterPassThrough(e){if(this.host){if(this.passThroughActive||(this.passThroughActive=!0,this.hovering=!1,this.host.setAttribute("data-pass-through","1"),window.addEventListener("pointermove",this.onPassThroughWatch,{passive:!0})),e&&!e.dragging){let i=e.x>=this.stageW*.5?-1:1;e.vx=i*68,e.dir=i,this.wake()}this.passThroughTimer!==null&&window.clearTimeout(this.passThroughTimer),this.passThroughTimer=window.setTimeout(()=>{this.exitPassThrough()},1800)}}exitPassThrough(){this.passThroughTimer!==null&&(window.clearTimeout(this.passThroughTimer),this.passThroughTimer=null),this.passThroughActive&&(this.passThroughActive=!1,this.host?.removeAttribute("data-pass-through"),window.removeEventListener("pointermove",this.onPassThroughWatch))}onPassThroughWatch=e=>{if(!this.passThroughActive||!this.host){this.exitPassThrough();return}let i=this.host.getBoundingClientRect(),s=6;if(!(e.clientX>=i.left-s&&e.clientX<=i.right+s&&e.clientY>=i.top-s&&e.clientY<=i.bottom+s)||!Nt(e.clientX,e.clientY,this.host)){this.exitPassThrough();return}this.passThroughTimer!==null&&window.clearTimeout(this.passThroughTimer),this.passThroughTimer=window.setTimeout(()=>{this.exitPassThrough()},1800)};onActorEnter(e,i){if(!this.draggingActor&&Nt(i.clientX,i.clientY,this.host)){this.enterPassThrough(e);return}this.hovering=!0,this.lastInteractAt=Date.now(),this.wake()}onLeave=()=>{this.draggingActor||(this.hovering=!1)};onActorMove(e,i,s){if(!this.draggingActor&&Nt(s.clientX,s.clientY,this.host)){this.enterPassThrough(e);return}let t=this.toLocal(s),n=Date.now();if(this.pointerX=t.x,this.pointerY=t.y,this.lastInteractAt=n,this.draggingActor===e){if(Math.hypot(t.x-this.dragStartX,t.y-this.dragStartY)>4&&(this.dragMoved=!0,i.classList.add("dragging")),this.dragMoved){let l=Math.max(.008,(n-this.dragLastTs)/1e3),o=(t.x-this.dragLastX)/l,r=(t.y-this.dragLastY)/l;this.dragThrowVx=this.dragThrowVx*.45+o*.55,this.dragThrowVy=this.dragThrowVy*.45+r*.55,this.dragLastX=t.x,this.dragLastY=t.y,this.dragLastTs=n,e.vx=C(this.dragThrowVx*.3,-120,120),e.x=C(t.x,24,this.stageW-28),e.y=C(t.y+10,18,$),this.syncHitBoxes()}}else if(n-e.lastStrokeAt>550?e.petStrokeDist=0:e.petStrokeDist+=Math.abs(t.x-e.lastStrokeX),e.lastStrokeX=t.x,e.lastStrokeAt=n,e.petStrokeDist>=42&&(e.petStrokeDist=0,e.sulkUntil=0,e.pokeCount=0,e.happyUntil=n+2600,e.scaleX=1.1,e.scaleY=.91,this.emitSparks(e.x,e.y-22,4,"heart"),Math.random()<.5&&this.emitSparks(e.x,e.y-20,2,"note"),n>=e.bubbleUntil)){let l=["\u547C\u565C\u565C~ \u2665","\u597D\u8212\u670D\u5440~","\u518D\u6478\u6478\u5934 \u2665","\u6EE1\u8840\u6CBB\u6108 \u2726"];e.bubbleText=l[Math.floor(Math.random()*l.length)],e.bubbleUntil=n+1900}this.wake()}onActorDown(e,i,s){if(s.button!==0)return;if(Nt(s.clientX,s.clientY,this.host)){this.enterPassThrough(e);return}let t=this.toLocal(s),n=Date.now();s.stopPropagation(),this.closeMiniMenu(),this.lastInteractAt=n,this.draggingActor=e,this.dragHitEl=i,this.dragPointerId=s.pointerId,this.dragStartX=t.x,this.dragStartY=t.y,this.dragLastX=t.x,this.dragLastY=t.y,this.dragLastTs=n,this.dragThrowVx=0,this.dragThrowVy=0,this.dragMoved=!1,e.dragging=!0;try{i.setPointerCapture(s.pointerId)}catch{}this.wake()}onActorUp(e,i,s){if(!(!this.draggingActor||this.dragPointerId!==null&&i.pointerId!==this.dragPointerId)){try{e.hasPointerCapture?.(i.pointerId)&&e.releasePointerCapture(i.pointerId)}catch{}this.finishDrag(s)}}finishDrag(e){if(!this.draggingActor)return;let i=this.draggingActor,s=this.dragHitEl,t=this.dragMoved,n=this.dragThrowVx,l=this.dragThrowVy;if(i.dragging=!1,s?.classList.remove("dragging"),this.draggingActor=null,this.dragHitEl=null,this.dragPointerId=null,e){this.wake();return}let o=Date.now();if(t)i.vx=C(n*.55,-240,240),i.vy=C(Math.min(l*.55,-75),-210,-65),i.scaleX=.88,i.scaleY=1.14,Math.abs(n)>130&&!this.reducedMotion&&(i.spinVel=(n>=0?1:-1)*Math.PI*4.5,i.bubbleText="\u8D77\u98DE\u5566~ \u2726",i.bubbleUntil=o+1500),this.emitRing(i.x,i.y-6,"#38bdf8",22),this.emitSparks(i.x,i.y-16,5,"star");else{if(o-this.lastClickAt<320){this.lastClickAt=0,this.openChatPopup();return}this.lastClickAt=o,this.pokeActor(i,o)}this.wake()}pokeActor(e,i){e.pokeCount++,e.comboCount=i-e.lastPokeAt<1300?e.comboCount+1:1,e.lastPokeAt=i;let s=e.comboCount>=3&&e.pokeCount<5;this.launchJump(e,s?-152:-135,s),this.emitRing(e.x,$-2,s?"#f472b6":"#38bdf8",24);let t=this.actors.find(n=>n.id!==e.id);if(e.pokeCount>=5)e.sulkUntil=i+7e3,e.bubbleText="\u54FC\uFF01\u987A\u6BDB\u6216\u6295\u5582\u54C4\u6211",e.bubbleUntil=i+3200,t&&(t.dir=e.x>=t.x?1:-1,t.bubbleText="\u522B\u6C14\u5566\u6478\u6478\u5934~",t.bubbleUntil=i+2600);else if(s)e.happyUntil=i+2600,e.bubbleText="\u770B\u6211\u540E\u7A7A\u7FFB \u2726",e.bubbleUntil=i+2e3,this.emitSparks(e.x,e.y-22,7,"note"),this.emitBadge(e.x,e.y-34,`${e.comboCount}x \u2726`,"#f472b6");else{e.happyUntil=i+2e3;let n=["\u5728\u5462 \u2726","\u7075\u611F\u6EE1\u6EE1!","\u6478\u6478\u6211\u6216\u53CC\u51FB\u5FEB\u804A~"];e.bubbleText=n[(e.pokeCount-1)%n.length],e.bubbleUntil=i+1900,this.emitSparks(e.x,e.y-22,5,"star"),t&&Math.random()<.7&&(t.dir=e.x>=t.x?1:-1,this.launchJump(t,-85,!1),t.bubbleText="\u6211\u4E5F\u5728\u54E6 \u2726",t.bubbleUntil=i+1700)}}onActorKeyDown(e,i){i.key==="ArrowLeft"?(i.preventDefault(),e.x=C(e.x-15,24,this.stageW-28),e.dir=-1,this.syncHitBoxes(),this.wake()):i.key==="ArrowRight"?(i.preventDefault(),e.x=C(e.x+15,24,this.stageW-28),e.dir=1,this.syncHitBoxes(),this.wake()):i.key==="ArrowUp"?(i.preventDefault(),e.vy=-120,this.wake()):i.key==="ArrowDown"?(i.preventDefault(),e.y=$,this.syncHitBoxes(),this.wake()):(i.key==="Enter"||i.key===" ")&&(i.preventDefault(),this.lastInteractAt=Date.now(),this.pokeActor(e,Date.now()),this.wake())}closeMiniMenu(){this.menuHost?.remove(),this.menuHost=null,this.lastMenuCtx=null}onActorContextMenu(e,i){if(Nt(i.clientX,i.clientY,this.host)){this.enterPassThrough(e);return}i.preventDefault(),i.stopPropagation(),this.lastInteractAt=Date.now(),this.openMiniMenu(e,i.clientX,i.clientY)}openMiniMenu(e,i,s){this.closeMiniMenu(),this.lastMenuCtx={actorId:e.id,clientX:i,clientY:s};let t=this.opts.isDark,n=document.createElement("div");n.dataset.agyPrismMascot="1",n.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483615;";let l=n.attachShadow({mode:"open"}),o=C(i,10,window.innerWidth-238),r=C(s-306,10,window.innerHeight-314),c=this.dockSide==="right"?"\u5DE6\u4FA7":"\u53F3\u4FA7",d=this.actors.length>=3?`${this.actors.length} \u5BA0\u6D3E\u5BF9 / \u968F\u673A\u5267\u672C`:this.actors.length===2?"\u53CC\u5BA0\u8D34\u8D34 / \u8DA3\u5473\u4E92\u52A8":"\u539F\u5730\u5F00\u5FC3\u8F6C\u5708";l.innerHTML=`
      <style>
        .m {
          position:fixed;left:${o}px;top:${r}px;pointer-events:auto;min-width:228px;padding:6px;border-radius:14px;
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
        <button type="button" role="menuitem" data-a="feed"><span class="mi-l"><span class="mi-ic ic-feed">${pt("feed","menu",14)}</span><span>\u6295\u5582\u661F\u7CD6 / \u5496\u5561</span></span><span class="mi-tag">\u6D88\u6C14</span></button>
        <button type="button" role="menuitem" data-a="play"><span class="mi-l"><span class="mi-ic ic-play">${pt("play","menu",14)}</span><span>${d}</span></span><span class="mi-tag">\u4E92\u52A8</span></button>
        <button type="button" role="menuitem" data-a="talent"><span class="mi-l"><span class="mi-ic ic-talent">${pt("talent","menu",14)}</span><span>\u624D\u827A\u79C0 / \u968F\u673A\u5267\u573A</span></span><span class="mi-tag">36\u5267</span></button>
        <button type="button" role="menuitem" data-a="dock"><span class="mi-l"><span class="mi-ic">${pt("dock","menu",14)}</span><span>\u79FB\u5230\u8F93\u5165\u6846${c}</span></span><span class="mi-tag">\u907F\u8BA9</span></button>
        <button type="button" role="menuitem" data-a="pause"><span class="mi-l"><span class="mi-ic">${pt(this.userPaused?"resume":"pause","menu",14)}</span><span>${this.userPaused?"\u6062\u590D\u5BA0\u7269\u52A8\u6548":"\u6682\u505C\u5BA0\u7269\u52A8\u6548"}</span></span><span class="mi-tag">${this.userPaused?"\u9759\u6B62":"\u8FD0\u884C"}</span></button>
        <hr />
        <button type="button" role="menuitem" data-a="summary"><span class="mi-l"><span class="mi-ic ic-summary">${pt("summary","menu",14)}</span><span>\u603B\u7ED3\u5F53\u524D\u4F1A\u8BDD\u8FDB\u5EA6</span></span><span class="mi-tag">Flash</span></button>
        <button type="button" role="menuitem" data-a="today"><span class="mi-l"><span class="mi-ic ic-usage">${pt("usage","menu",14)}</span><span>\u4ECA\u65E5\u7528\u91CF\u4E0E\u989D\u5EA6\u5FEB\u62A5</span></span><span class="mi-tag">Flash</span></button>
        <button type="button" role="menuitem" data-a="chat"><span class="mi-l"><span class="mi-ic ic-chat">${pt("chat","menu",14)}</span><span>\u6253\u5F00\u5BA0\u7269\u5C0F\u804A\u7A97\u53E3\u2026</span></span><span class="mi-tag">\u95EE\u7B54</span></button>
      </div>
    `,document.body.appendChild(n),this.menuHost=n;let h=l.querySelector(".m");h?.addEventListener("keydown",u=>{u.key==="Escape"&&(u.preventDefault(),this.closeMiniMenu())}),h?.addEventListener("click",u=>{let g=u.target?.closest("button[data-a]");if(!g)return;let p=g.dataset.a;if(this.closeMiniMenu(),p==="feed"){let m=Date.now();for(let y of this.actors)y.pokeCount=0,y.sulkUntil=0,y.happyUntil=m+3600,this.launchJump(y,-125,!1),this.emitRing(y.x,$-2,"#fb7185",24),this.emitSparks(y.x,y.y-22,6,"heart");this.setActorBubble(e,Math.random()>.5?"\u2615 \u771F\u9999~":"\u6EE1\u8840\u590D\u6D3B \u2726",2600,m);let f=["\u5206\u6211\u4E00\u9897~ \u2665","\u80FD\u91CF\u62C9\u6EE1 \u2726","\u8D85\u597D\u5403\u7684!","\u5E72\u996D\u771F\u5FEB\u4E50 \u266A"];this.actors.filter(y=>y.id!==e.id).slice(0,2).forEach((y,b)=>{this.setActorBubble(y,f[b%f.length],2400,m)}),this.wake()}else if(p==="play"){let m=this.actors.length>=2?Dn:Os;this.triggerSocialInteraction(this.pickRandomSocialKind(m))}else p==="talent"?this.triggerSocialInteraction(this.pickRandomSocialKind(Gn)):p==="pause"?(this.userPaused=!this.userPaused,this.userPaused?(this.stop(),this.render()):this.wake()):p==="dock"?(this.dockSide=this.dockSide==="right"?"left":"right",Kn(this.dockSide),this.host&&(this.host.dataset.dockSide=this.dockSide),this.lastAnchorKey="",this.syncAnchor(this.lastComposerEl)):p==="summary"?(this.openChatPopup(),this.dispatchAsk("session_summary")):p==="today"?(this.openChatPopup(),this.dispatchAsk("today_brief")):p==="chat"&&this.openChatPopup()})}toggleChatPopup(){this.chatHost?this.closeChatPopup():this.openChatPopup()}closeChatPopup(){this.chatHost?.remove(),this.chatHost=null}openChatPopup(){if(this.opts.onWarmupAssistant?.({model:this.activeModel,effort:this.activeEffort}),this.chatHost){this.renderChatPopup();return}let e=document.createElement("div");e.id=Ds,e.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483608;",e.attachShadow({mode:"open"}),document.body.appendChild(e),this.chatHost=e,this.renderChatPopup()}dispatchAsk(e,i){if(this.chatLoading)return;this.finishActiveStream();let s=`mreq-${Date.now()}-${Math.random().toString(36).slice(2,6)}`;this.pendingReqId=s,this.chatLoading=!0,this.lastInteractAt=Date.now();let t=e==="session_summary"?"\u5E2E\u6211\u603B\u7ED3\u4E00\u4E0B\u5F53\u524D\u4F1A\u8BDD\u8FDB\u5EA6":e==="today_brief"?"\u64AD\u62A5\u4E00\u4E0B\u4ECA\u5929\u7684\u7528\u91CF\u4E0E\u989D\u5EA6":e==="cheer"?"\u7ED9\u6211\u6253\u6253\u6C14\u804A\u4E24\u53E5":i||"";t&&(this.chatHistory.push({id:this.nextChatMsgId(),role:"user",text:t}),this.trimChatHistory());let n=this.actors[0];if(n&&(this.setActorBubble(n,"\u601D\u8003\u56DE\u7B54\u4E2D\u2026",8e3),n.vy=-80),this.renderChatPopup(),this.wake(),this.armChatTimeout(s),this.opts.onAskAssistant)try{this.opts.onAskAssistant({requestId:s,kind:e,species:this.activeRoster[0]||this.opts.species,duo:this.activeRoster.length>=2,roster:[...this.activeRoster],question:i,model:this.activeModel,effort:this.activeEffort})}catch{this.receiveAssistantReply({requestId:s,reply:"\u53D1\u9001\u8BF7\u6C42\u65F6\u53D1\u751F\u5F02\u5E38\uFF0C\u5DF2\u81EA\u52A8\u89E3\u9501\uFF0C\u8BF7\u91CD\u8BD5 \u2726",modelUsed:"error"})}else this.scheduleTimer(()=>{this.receiveAssistantReply({requestId:s,reply:"\u5BA0\u7269\u52A9\u7406\u901A\u9053\u672A\u8FDE\u63A5\uFF0C\u6253\u5F00\u589E\u5F3A\u6A21\u5F0F\u540E\u5373\u53EF\u4F7F\u7528\u6700\u4F4E\u6210\u672C\u6A21\u578B\u6C47\u603B\u95EE\u7B54 \u2726",modelUsed:"offline"})},240)}renderChatPopup(){if(!this.chatHost?.shadowRoot)return;let e=this.opts.isDark,i=this.anchorRect,s=this.effectiveAnchorTop??i?.top??null,t=342,n=i?C(this.dockSide==="left"?i.left+10:i.right-t-10,12,window.innerWidth-t-12):Math.max(12,window.innerWidth-t-24),l=s!==null?Math.max(76,window.innerHeight-s+66):96,o=this.activeModel.toLowerCase()==="auto",r=Do(o?"gemini-3.8-flash":this.activeModel,this.activeEffort),c=r.effectiveEffort==="xhigh"?"XHigh":r.effectiveEffort[0].toUpperCase()+r.effectiveEffort.slice(1),d=r.preset?r.preset.label:r.cliModel,h=o?`\u5F53\u524D\u6A21\u578B\uFF1A${d} \xB7 ${c}\uFF08\u81EA\u52A8\u4F18\u9009\uFF09`:`\u5F53\u524D\u6A21\u578B\uFF1A${d} \xB7 ${c}`,u=this.chatHistory.slice(-6),g=!!(this.chatStreamState&&this.chatLoading&&u.some(b=>b.id===this.chatStreamState?.petMsgId)),p=u.length>0?u.map(b=>{let M=b.role==="user"?"msg-u":b.role==="partner"?"msg-p2":"msg-p",k=b.role==="user"?"\u4F60":b.role==="partner"?"\u4F19\u4F34":"\u4E3B\u5BA0",P=!!(b.streaming&&!this.reducedMotion),B=P?'<span class="tw-caret" aria-hidden="true"></span>':"",I=b.meta&&!b.streaming?`<div class="meta">${jt(b.meta)}</div>`:"";return`<div class="msg ${M}${P?" is-streaming":""}" data-msg-id="${jt(b.id)}"><span class="tag">${k}</span><span class="txt">${jt(b.text)}</span>${B}${I}</div>`}).join(""):'<div class="empty">\u70B9\u4E0A\u65B9\u5FEB\u6377\u5361\u7247\uFF0C\u6216\u76F4\u63A5\u548C\u6211\u804A\u4E24\u53E5 \u2726</div>';this.chatHost.shadowRoot.innerHTML=`
      <style>
        *, *::before, *::after { box-sizing: border-box; }
        .card {
          position: fixed; left: ${n}px; bottom: ${l}px; width: ${t}px; pointer-events: auto;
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
        .msg { padding:6px 8.5px; border-radius:9px; font-size:11.5px; word-break:break-word; border:1px solid transparent; transition:border-color 180ms ease; }
        .msg-u { align-self:flex-end; background:${e?"rgba(139,92,246,0.22)":"rgba(99,102,241,0.12)"}; max-width:86%; }
        .msg-p { align-self:flex-start; background:${e?"rgba(255,255,255,0.06)":"#f1f5f9"}; max-width:92%; }
        .msg-p2 { align-self:flex-start; background:${e?"rgba(45,212,191,0.12)":"rgba(20,184,166,0.10)"}; max-width:88%; }
        .msg.is-streaming { border-color:${e?"rgba(56,189,248,0.28)":"rgba(14,165,233,0.26)"}; }
        .tag { font-size:9.5px; font-weight:700; opacity:0.7; margin-right:5px; }
        .txt { white-space:pre-wrap; }
        .tw-caret {
          display:inline-block; width:2px; height:12px; margin-left:2px; border-radius:1px; vertical-align:-1.5px;
          background:${e?"#38bdf8":"#0284c7"};
          box-shadow:0 0 6px ${e?"rgba(56,189,248,0.65)":"rgba(2,132,199,0.35)"};
          animation:tw-blink 0.85s ease-in-out infinite;
        }
        @keyframes tw-blink {
          0%, 45% { opacity: 1; }
          60%, 100% { opacity: 0.14; }
        }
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
            <span class="brand-ic">${pt("brand","chat",16)}</span>
            <div>
              <div class="title">\u5BA0\u7269\u4F34\u4FA3\u5FEB\u804A</div>
              <div class="sub" title="${jt(h)}">${jt(h)}</div>
            </div>
          </div>
          <button type="button" class="x" aria-label="\u5173\u95ED">\xD7</button>
        </div>
        <div class="chips">
          <button type="button" class="chip" data-k="session_summary" ${this.chatLoading?"disabled":""}>${pt("summary","chip",15)}<span>\u603B\u7ED3\u5F53\u524D\u8FDB\u5EA6</span></button>
          <button type="button" class="chip" data-k="today_brief" ${this.chatLoading?"disabled":""}>${pt("usage","chip",15)}<span>\u4ECA\u65E5\u7528\u91CF\u5FEB\u62A5</span></button>
          <button type="button" class="chip" data-k="cheer" ${this.chatLoading?"disabled":""}>${pt("cheer","chip",15)}<span>\u6253\u6C14\u4E92\u52A8</span></button>
        </div>
        <div class="msgs">
          ${p}
          ${this.chatLoading&&!g?`<div class="loading">\u2726 \u5BA0\u7269\u6B63\u5728\u8C03\u7528 ${jt(d)} \u6574\u7406\u4E2D\u2026</div>`:""}
        </div>
        <div class="form">
          <input class="inp" type="text" placeholder="\u95EE\u5BA0\u7269\u8FDB\u5EA6\u3001\u7528\u91CF\u6216\u968F\u4FBF\u804A\u4E00\u53E5\u2026" ${this.chatLoading?"disabled":""} />
          <button type="button" class="send" ${this.chatLoading?"disabled":""}>\u53D1\u9001</button>
        </div>
      </div>
    `;let m=this.chatHost.shadowRoot;m.querySelector(".x")?.addEventListener("click",()=>this.closeChatPopup());for(let b of m.querySelectorAll(".chip"))b.addEventListener("click",()=>{let M=b.dataset.k;M&&this.dispatchAsk(M)});let f=m.querySelector(".inp"),v=()=>{let b=f?.value.trim()||"";b&&this.dispatchAsk("custom",b)};m.querySelector(".send")?.addEventListener("click",v),f?.addEventListener("keydown",b=>{b.key==="Enter"?(b.preventDefault(),v()):b.key==="Escape"&&this.closeChatPopup()});let y=m.querySelector(".msgs");y&&(y.scrollTop=y.scrollHeight)}emitSparks(e,i,s,t){let n=this.reducedMotion?Math.max(1,Math.ceil(s*.4)):s,l=t==="heart"?["#fb7185","#f472b6"]:t==="spark"||t==="bolt"?["#fbbf24","#f97316","#fde047"]:t==="sweat"?["#38bdf8","#93c5fd"]:t==="note"?["#38bdf8","#a78bfa","#f472b6","#34d399"]:t==="code"?["#38bdf8","#818cf8","#2dd4bf"]:t==="petal"?["#f9a8d4","#c4b5fd","#7dd3fc","#fde68a"]:t==="confetti"?["#38bdf8","#a78bfa","#34d399","#fbbf24","#f472b6"]:["#38bdf8","#a78bfa","#34d399","#fbbf24"],o=["{}","</>","=>","\u2726"],r=["\u266A","\u266C"],c=this.getMaxSparks();for(let d=0;d<n&&!(this.sparks.length>=c);d++)this.sparks.push({x:e+(Math.random()-.5)*16,y:i+(Math.random()-.5)*8,vx:(Math.random()-.5)*(t==="confetti"?88:t==="note"?30:52),vy:-(24+Math.random()*(t==="confetti"?68:t==="note"?22:38)),color:l[d%l.length],r:1.9+Math.random()*1.5,life:1,kind:t,glyph:t==="code"?o[d%o.length]:t==="note"?r[d%r.length]:void 0})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}isSleeping(e){if(this.forceAwakeTaskRunning||Ui(this.mood)||this.chatLoading||this.chatHost||this.hovering||this.draggingActor||e<this.celebrateUntil||this.social||this.orb)return!1;let i=new Date(e).getHours(),s=i>=23||i<5?6e4:95e3;return e-this.lastInteractAt>s}wake(){if(!this.isAnimationAllowed()||document.hidden||this.rafId!==null)return;let e=performance.now(),i=s=>{if(!this.isAnimationAllowed()||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(s-e)/1e3));e=s,this.step(t),this.render(),this.rafId=requestAnimationFrame(i)};this.rafId=requestAnimationFrame(i)}step(e){let i=Date.now(),s=this.forceAwakeTaskRunning||Ui(this.mood)||this.chatLoading,t=this.isSleeping(i),n=(()=>{let o=new Date(i).getHours();return o>=23||o<5})();if(!t&&!this.draggingActor&&!this.social&&!this.orb&&i>=this.nextSocialAt)if(this.actors.length>=2){let o=s?this.pickRandomSocialKind(Un):void 0;this.triggerSocialInteraction(o)}else if(!s)this.triggerSocialInteraction();else{let o=this.pickRandomSocialKind(qn);this.triggerSocialInteraction(o)}if(this.social&&i>=this.social.untilMs&&(this.clearSocialTimers(),this.social=null),this.social){let o=this.social;if(o.phase+=e,o.flashAlpha>0&&(o.flashAlpha=Math.max(0,o.flashAlpha-e*1.9)),o.kind==="sing")for(let r of this.actors){if(r.dragging)continue;r.vx*=Math.pow(.08,e);let c=r.id%2===0?1:-1;r.tilt=Math.sin(o.phase*4.5+r.id*.7)*c*(this.reducedMotion?.04:.15),Math.random()<e*1.1&&this.emitSparks(r.x,r.y-24,1,"note")}else if(o.kind==="hide_peek"){if(o.stage===0&&o.phase<1.2)for(let r of this.actors)r.dragging||(r.vx=0,r.scaleX+=(1.32-r.scaleX)*Math.min(1,e*14),r.scaleY+=(.42-r.scaleY)*Math.min(1,e*14));else if(o.stage===0){o.stage=1;let r=["\u54C7\uFF01\u6293\u5230\u4F60\u4E86 \u2726","\u5413\u4F60\u4E00\u8DF3\u54C8\u54C8!","\u8EB2\u732B\u732B\u5927\u6210\u529F \u2665"];this.actors.forEach((c,d)=>{c.dragging||(this.launchJump(c,-142-d%2*10,!this.reducedMotion),c.happyUntil=i+2400,this.emitRing(c.x,$-2,d%2===0?"#f472b6":"#38bdf8",26),this.emitSparks(c.x,c.y-20,6,"confetti"),d<2&&this.setActorBubble(c,r[d%r.length],2e3,i))})}}else if(o.kind==="acrobatics"){if(o.stage===0&&o.phase<.55)for(let r of this.actors)r.dragging||(r.vx=0,r.scaleX+=(1.26-r.scaleX)*Math.min(1,e*14),r.scaleY+=(.64-r.scaleY)*Math.min(1,e*14));else if(o.stage===0){o.stage=1;let r=["#38bdf8","#a78bfa","#34d399","#f472b6","#fbbf24","#2dd4bf"];this.actors.forEach((c,d)=>{c.dragging||(this.launchJump(c,-152,!this.reducedMotion),this.reducedMotion||(c.spinVel=(d%2===0?1:-1)*Math.PI*7.2),c.happyUntil=i+2600,this.emitRing(c.x,$-2,r[d%r.length],28),this.emitSparks(c.x,c.y-22,7,"confetti"))}),this.setActorBubble(this.actors[0],"\u6EE1\u5206 10.0 \u5927\u98CE\u8F66 \u2726",2200,i),this.actors[1]&&this.setActorBubble(this.actors[1],"\u6742\u6280\u56E2\u8D77\u98DE \u{1F3AA}",2e3,i)}}else if(o.kind==="coffee_break"){let r=this.stageW*.5;for(let c of this.actors){if(c.dragging)continue;let d=r-c.x;c.vx=Math.abs(d)>46?Math.sign(d)*24:c.vx*Math.pow(.1,e),c.dir=d>=0?1:-1,Math.random()<e*.85&&this.emitSparks(c.x,c.y-22,1,"bubble")}}else if(o.kind==="meteor_wish")for(let r of this.actors)r.dragging||(r.vx*=Math.pow(.08,e),r.tilt=-.06*r.dir,Math.random()<e*.7&&this.emitSparks(r.x,r.y-24,1,"star"));else if(o.kind==="rainbow_parade"){let r=o.paradeDir??1,c=this.reducedMotion?56:112,d=["star","petal","bolt","spark"],h=!1;for(let u of this.actors)u.dragging||(u.vx=r*c,u.dir=r,(r>0&&u.x>=this.stageW-32||r<0&&u.x<=26)&&(h=!0),Math.random()<e*3.8&&this.emitSparks(u.x-r*10,u.y-12,1,d[u.id%d.length]));h&&(o.paradeDir=r*-1)}else if(o.kind==="conga"&&this.actors.length>=2){let r=o.paradeDir??1,c=this.reducedMotion?32:52,d=[...this.actors].sort((g,p)=>r>0?p.x-g.x:g.x-p.x),h=d[0];h&&!h.dragging&&(h.vx=r*c,h.dir=r,(r>0&&h.x>=this.stageW-34||r<0&&h.x<=28)&&(o.paradeDir=r*-1));let u=Math.floor(o.phase*3.6);d.forEach((g,p)=>{if(!g.dragging){if(p>0){let v=d[p-1].x-r*Math.max(24,this.minGap)-g.x;g.vx=C(v*3.6,-78,78),g.dir=r}g.y>=$&&(u+p)%2===0&&Math.random()<e*4.5&&(this.launchJump(g,-76,!1),this.emitSparks(g.x,g.y-22,1,p%2===0?"note":"petal"))}})}else if(o.kind==="orbit_dance"&&this.actors.length>=2){let r=this.stageW*.5,c=Math.max(28,(this.stageW-72)*.44),d=this.actors.length;this.actors.forEach((h,u)=>{if(h.dragging)return;let g=u*Math.PI*2/d,m=r+Math.sin(o.phase*2.1+g)*c-h.x;h.vx=C(m*3.4,-95,95),h.dir=Math.abs(h.vx)>4?h.vx>=0?1:-1:h.dir,Math.random()<e*1.1&&this.emitSparks(h.x,h.y-18,1,u%2===0?"petal":"star")})}else if(o.kind==="code_review"&&this.actors.length>=2){let r=o.leaderIdx??0,c=this.actors[r]??this.actors[0],d=this.actors.filter(p=>p.id!==c.id),h=32,u=this.stageW-36;c.dragging||(c.vx=C((u-c.x)*3.2,-72,72),c.dir=-1);let g=Math.max(40,u-h-46);if(d.forEach((p,m)=>{if(p.dragging)return;let f=d.length===1?h+g*.5:h+g*m/(d.length-1);p.vx=C((f-p.x)*3.2,-72,72),p.dir=1,Math.random()<e*.9&&this.emitSparks(p.x,p.y-22,1,"code")}),o.stage===0&&o.phase>=1.55){o.stage=1;let p=Math.floor(Math.random()*Is.length);this.setActorBubble(c,Is[p%Is.length],2200,i),d[0]&&this.setActorBubble(d[0],"LGTM \u5168\u7968\u901A\u8FC7 \u2713",2200,i);for(let m of this.actors)m.dragging||(this.launchJump(m,-118,!1),m.happyUntil=i+2400,this.emitRing(m.x,$-2,"#10b981",24),this.emitSparks(m.x,m.y-20,4,"star"))}}else if(o.kind==="group_photo"&&this.actors.length>=2){let r=this.stageW*.5,c=Math.min(34,Math.max(20,Math.floor((this.stageW-64)/Math.max(1,this.actors.length-1)))),d=r-c*(this.actors.length-1)*.5;if(this.actors.forEach((h,u)=>{if(h.dragging)return;let g=C(d+u*c,24,this.stageW-30);h.vx=C((g-h.x)*4.2,-88,88),o.phase>=.85&&(h.tilt=(u%2===0?1:-1)*(this.reducedMotion?.04:.12))}),o.stage===0&&o.phase>=1.6){o.stage=1,o.flashAlpha=this.reducedMotion?.22:.72,this.setActorBubble(this.actors[0],"3\u30012\u30011 \u8304\u5B50 \u{1F4F8}",2200,i),this.actors.length>=2&&this.setActorBubble(this.actors[this.actors.length-1],"\u7EDD\u7F8E\u5168\u5BB6\u798F \u2665",2100,i);for(let h of this.actors)h.dragging||(this.launchJump(h,-110,!1),h.happyUntil=i+2600,this.emitSparks(h.x,h.y-22,5,"heart"))}}else if(o.kind==="tug_of_war"&&this.actors.length>=2){let r=[...this.actors].sort((g,p)=>g.x-p.x),c=Math.ceil(r.length/2),d=r.slice(0,c),h=r.slice(c),u=this.stageW*.5;if(!o.tugSnapped){o.tugOffset=Math.sin(o.phase*5.2)*(this.reducedMotion?5:14);let g=Math.max(18,Math.min(28,Math.floor(this.stageW*.34/Math.max(1,c))));d.forEach((p,m)=>{if(p.dragging)return;let f=C(u-24-(d.length-1-m)*g+o.tugOffset,24,u-18);p.vx=C((f-p.x)*5.5,-90,90),p.dir=1,p.tilt=-.14}),h.forEach((p,m)=>{if(p.dragging)return;let f=C(u+24+m*g+o.tugOffset,u+18,this.stageW-30);p.vx=C((f-p.x)*5.5,-90,90),p.dir=-1,p.tilt=.14}),Math.random()<e*3.2&&this.emitSparks(u+o.tugOffset,$-12,1,"spark"),o.phase>=2.25&&(o.tugSnapped=!0,this.emitRing(u+o.tugOffset,$-12,"#f472b6",32),this.emitSparks(u+o.tugOffset,$-14,12,"confetti"),d.forEach(p=>{p.dragging||(p.vx=-65,this.launchJump(p,-118,!this.reducedMotion),p.happyUntil=i+2200)}),h.forEach(p=>{p.dragging||(p.vx=65,this.launchJump(p,-118,!this.reducedMotion),p.happyUntil=i+2200)}),this.setActorBubble(d[0],"\u54CE\u5440\u7EF3\u5B50\u65AD\u5566\u54C8\u54C8",2e3,i),this.setActorBubble(h[h.length-1],"\u5E73\u5C40\uFF01\u518D\u6765\u4E00\u5C40 \u2726",2e3,i))}}else if(this.actors.length>=2){if(o.kind==="boop"){let[r,c]=o.pairIndices??[0,1],d=this.actors[r]??this.actors[0],h=this.actors[c]??this.actors[1];if(d&&h&&!d.dragging&&!h.dragging){let u=(d.x+h.x)*.5,g=h.x-d.x;if(Math.abs(g)>this.boopGap+2){let m=g>=0?1:-1;d.vx=m*50,h.vx=-m*50,d.dir=m,h.dir=-m}else if(d.vx=0,h.vx=0,!o.spoken){o.spoken=!0,this.launchJump(d,-115,!1),this.launchJump(h,-115,!1),d.happyUntil=i+2600,h.happyUntil=i+2600;let m=Go[Math.floor(Math.random()*Go.length)];this.setActorBubble(d,m[0],2200,i);let f=o.id;this.scheduleTimer(()=>{this.social?.id===f&&this.setActorBubble(h,m[1],2300)},340,"social"),this.actors.filter(y=>y.id!==d.id&&y.id!==h.id).forEach((y,b)=>{y.dragging||(this.launchJump(y,-102-b%2*10,!1),y.dir=u>=y.x?1:-1,y.happyUntil=i+2600,b===0&&this.setActorBubble(y,"\u5E26\u4E0A\u5927\u5BB6\u4E00\u8D77\u8D34\u8D34 \u2665",2100,i),this.emitSparks(y.x,y.y-20,3,"heart"))}),this.emitRing(u,$-12,"#f472b6",28),this.emitSparks(u,$-24,8,"heart")}}}else if(o.kind==="chase"){let r=Math.sin(o.phase*1.4)>=0?1:-1,c=this.actors[0];c&&!c.dragging&&(c.vx=r*58,c.dir=r);for(let d=1;d<this.actors.length;d++){let h=this.actors[d],u=this.actors[d-1];if(h.dragging||!u)continue;let g=u.x>=h.x?1:-1,p=Math.max(38,52-d*2);h.vx=g*p,h.dir=g}c&&Math.random()<e*2.5&&this.emitSparks(c.x-r*8,$-4,1,"star")}}if(o.kind==="disco_party"){let r=Math.floor(o.phase*4.4);for(let c of this.actors)c.dragging||(c.vx=Math.sin(o.phase*3.2+c.id)*(this.reducedMotion?10:24),c.tilt=Math.sin(o.phase*7.2+c.id*1.1)*(this.reducedMotion?.05:.18),c.y>=$&&(r+c.id)%2===0&&Math.random()<e*5.2&&(this.launchJump(c,-88-c.id%2*16,!1),this.emitSparks(c.x,c.y-22,1,c.id%2===0?"note":"confetti")))}else if(o.kind==="rainbow_bridge"){let r=o.paradeDir??1;for(let c of this.actors)c.dragging||(c.vx=r*(this.reducedMotion?26:44),c.dir=r,c.y>=$&&Math.random()<e*2.4&&(this.launchJump(c,-104,!1),this.emitSparks(c.x,c.y-22,2,"petal")));this.actors.some(c=>r>0&&c.x>=this.stageW-34||r<0&&c.x<=28)&&(o.paradeDir=r*-1)}else if(o.kind==="fishing_pond")if(o.stage===0){for(let r of this.actors)r.dragging||(r.vx*=Math.pow(.08,e),r.dir=1,r.tilt=Math.sin(o.phase*2.6+r.id)*.05);if(o.phase>=1.75){o.stage=1;let r=this.actors[0];o.propX=C((r?.x??this.stageW*.5)+18,30,this.stageW-24),o.propY=$-4,o.propVx=-18,o.propVy=-148,this.emitRing(o.propX,$-2,"#38bdf8",28),this.emitSparks(o.propX,$-8,8,"star");for(let c of this.actors)c.dragging||(this.launchJump(c,-120,!1),c.happyUntil=i+2400);this.setActorBubble(this.actors[0],"\u4E0A\u5927\u8D27\u4E86\uFF01\u8D85\u7EA7\u9526\u9CA4 \u2728",2300,i),this.actors[1]&&this.setActorBubble(this.actors[1],"\u4ECA\u665A\u52A0\u9910\u5566 \u2665",2e3,i)}}else o.propVy=(o.propVy??0)+290*e,o.propX=C((o.propX??this.stageW*.5)+(o.propVx??0)*e,18,this.stageW-18),o.propY=C((o.propY??$-12)+(o.propVy??0)*e,8,$-4);else if(o.kind==="spotlight_solo"){let r=this.actors[o.leaderIdx??0]??this.actors[0],c=this.stageW*.5;if(r&&!r.dragging){o.propX=r.x;let h=c-r.x;r.vx=Math.abs(h)>10?C(h*3.4,-76,76):Math.sin(o.phase*4.5)*18,r.dir=Math.sin(o.phase*3)>=0?1:-1,r.y>=$&&Math.random()<e*2.8&&(this.launchJump(r,-132,!this.reducedMotion),this.emitSparks(r.x,r.y-22,4,"star"))}this.actors.filter(h=>h.id!==r?.id).forEach((h,u)=>{if(h.dragging)return;let g=u%2===0?-1:1,p=Math.floor(u/2)+1,m=C(c+g*(36+p*26),26,this.stageW-32);h.vx=C((m-h.x)*3.2,-70,70),h.dir=r&&r.x>=h.x?1:-1,h.tilt=Math.sin(o.phase*5.2+u)*(this.reducedMotion?.04:.12),Math.random()<e*1.1&&this.emitSparks(h.x,h.y-22,1,"heart")})}else if(o.kind==="campfire_story"){let r=this.stageW*.5;this.actors.forEach((c,d)=>{if(c.dragging)return;let h=d%2===0?-1:1,u=Math.floor(d/2),g=C(r+h*(28+u*26),24,this.stageW-30);c.vx=C((g-c.x)*3,-64,64),c.dir=r>=c.x?1:-1,c.tilt=Math.sin(o.phase*2.2+d)*.06}),Math.random()<e*3.2&&this.emitSparks(r+(Math.random()-.5)*8,$-14,1,"spark")}else if(o.kind==="magic_portal"){let c=this.stageW-34,d=o.portalCool??(o.portalCool={});for(let h of this.actors){if(h.dragging)continue;let u=o.paradeDir??-1;h.vx=u*(this.reducedMotion?58:94),h.dir=u;let g=d[h.id]??0;i>=g&&(u<0&&h.x<=32?(h.x=c-4,d[h.id]=i+900,this.launchJump(h,-96,!this.reducedMotion),this.emitRing(28,$-12,"#38bdf8",20),this.emitRing(c,$-12,"#fb923c",22),this.emitSparks(c,$-14,5,"star")):u>0&&h.x>=c-4&&(h.x=32,d[h.id]=i+900,this.launchJump(h,-96,!this.reducedMotion),this.emitRing(c,$-12,"#fb923c",20),this.emitRing(28,$-12,"#38bdf8",22),this.emitSparks(28,$-14,5,"star")))}}else if(o.kind==="kite_fly"){let r=this.actors[0];if(r&&!r.dragging){let c=Math.sin(o.phase*1.55)>=0?1:-1;r.vx=c*(this.reducedMotion?28:52),r.dir=c;let d=C(r.x-c*28+Math.sin(o.phase*3.1)*14,24,this.stageW-24),h=14+Math.sin(o.phase*3.6)*4;o.propX=(o.propX??d)+(d-(o.propX??d))*Math.min(1,e*4.5),o.propY=(o.propY??h)+(h-(o.propY??h))*Math.min(1,e*4.5)}for(let c=1;c<this.actors.length;c++){let d=this.actors[c];if(d.dragging)continue;let h=o.propX??this.stageW*.5;d.vx=C((h-d.x)*2.2,-58,58),d.dir=h>=d.x?1:-1,d.y>=$&&Math.random()<e*1.8&&this.launchJump(d,-86,!1)}}else if(o.kind==="laser_chase"){if(o.phase<3.1){Math.floor(o.phase*1.7)>o.stage&&(o.stage=Math.floor(o.phase*1.7),o.propX=C(32+Math.random()*(this.stageW-64),30,this.stageW-30),o.propY=$-(4+Math.random()*14));let r=o.propX??this.stageW*.5;for(let c of this.actors){if(c.dragging)continue;let d=r-c.x;c.dir=d>=0?1:-1,c.vx=Math.abs(d)>10?c.dir*(this.reducedMotion?52:96):0,Math.abs(d)<20&&c.y>=$&&Math.random()<e*5&&this.launchJump(c,-96,!1)}}else if(o.propActive){o.propActive=!1;for(let r of this.actors)r.dragging||(r.vx=0,this.emitSparks(r.x,r.y-24,2,"sweat"));this.setActorBubble(this.actors[0],"\u8BF6\uFF1F\u5C0F\u7EA2\u70B9\u548B\u6CA1\u4E86\uFF1F",1600,i)}}else if(o.kind==="standup_meeting"&&this.actors.length>=2){let r=this.stageW*.5,c=Math.min(36,Math.max(22,Math.floor((this.stageW-68)/Math.max(1,this.actors.length-1)))),d=r-c*(this.actors.length-1)*.5;o.phase<2.2?this.actors.forEach((h,u)=>{if(h.dragging)return;let g=C(d+u*c,24,this.stageW-30);h.vx=C((g-h.x)*4.5,-80,80)}):o.stage===0&&(o.stage=1,this.setActorBubble(this.actors[0],"\u6563\u4F1A\uFF01\u5E72\u996D\u5199\u4EE3\u7801 \u2726",1900,i),this.actors.forEach((h,u)=>{h.dragging||(h.vx=(u%2===0?-1:1)*66,this.launchJump(h,-118,!1),h.happyUntil=i+2e3,this.emitSparks(h.x,h.y-20,4,"star"))}))}else if(o.kind==="bug_hunt"){if(o.propActive){o.propX=(o.propX??this.stageW*.5)+(o.propVx??44)*e,(o.propX<=38||o.propX>=this.stageW-38)&&(o.propVx=-(o.propVx??44),o.propX=C(o.propX,38,this.stageW-38)),o.propY=$-7-Math.abs(Math.sin(o.phase*9))*6;for(let r of this.actors){if(r.dragging)continue;let c=o.propX-r.x;r.dir=c>=0?1:-1,r.vx=r.dir*(this.reducedMotion?44:78),Math.abs(c)<28&&Math.random()<e*4&&this.emitSparks(o.propX,o.propY,2,"bolt")}if(o.phase>=2.05){o.propActive=!1,o.stage=1,this.emitRing(o.propX,$-8,"#10b981",32),this.emitSparks(o.propX,$-12,12,"confetti"),this.emitBadge(o.propX,$-30,"FIXED \u2713","#10b981");for(let r of this.actors)r.dragging||(r.vx=0,this.launchJump(r,-126,!this.reducedMotion),r.happyUntil=i+2200);this.setActorBubble(this.actors[0],"Bug \u5DF2\u4FEE\u590D \u2713 \u771F\u723D!",2100,i)}}}else if(o.kind==="trampoline"){let r=o.propX??this.stageW*.5;o.propPhase=Math.max(0,(o.propPhase??0)-e*5.2);let c=Math.floor(o.phase*1.15)%this.actors.length;this.actors.forEach((d,h)=>{if(!d.dragging)if(h===c){let u=r-d.x;d.vx=C(u*3.8,-88,88),d.dir=u>=0?1:-1,Math.abs(u)<22&&d.y>=$&&(o.propPhase=1,this.launchJump(d,-152,!this.reducedMotion),this.emitRing(r,$-2,"#38bdf8",26),this.emitSparks(r,$-10,5,"star"))}else{let u=h%2===0?-1:1,g=C(r+u*(42+h%3*24),26,this.stageW-32);d.vx=C((g-d.x)*2.5,-52,52),d.dir=r>=d.x?1:-1}})}else if(o.kind==="pyramid_cheer"&&this.actors.length>=2){let r=this.stageW*.5,c=this.actors.length>=5?2:1,d=this.actors.slice(0,this.actors.length-c),h=this.actors.slice(this.actors.length-c);if(o.phase<2.6){let g=r-28*(d.length-1)*.5;d.forEach((m,f)=>{if(m.dragging)return;let v=C(g+f*28,26,this.stageW-32);m.vx=C((v-m.x)*4.6,-80,80),o.phase>=.65&&(m.scaleX+=(1.1-m.scaleX)*Math.min(1,e*10),m.scaleY+=(.88-m.scaleY)*Math.min(1,e*10))});let p=r-26*(h.length-1)*.5;h.forEach((m,f)=>{if(m.dragging)return;let v=C(p+f*26,26,this.stageW-32);m.vx=C((v-m.x)*4.8,-90,90),o.phase>=.65&&(m.y+=($-19-m.y)*Math.min(1,e*12),m.vy=0,m.tilt=Math.sin(o.phase*4.5+f)*.1)}),o.stage===0&&o.phase>=.85&&(o.stage=1,this.setActorBubble(h[0],"\u7AD9\u9AD8\u70B9\u6BD4\u8036 \u270C\uFE0F",1800,i),this.emitSparks(r,$-34,6,"star"))}else o.stage<2&&(o.stage=2,this.setActorBubble(this.actors[0],"\u53E0\u7F57\u6C49\u5927\u6210\u529F \u2726",1800,i),this.actors.forEach((u,g)=>{u.dragging||(u.vx=(g%2===0?-1:1)*58,this.launchJump(u,-118,!1),this.emitSparks(u.x,u.y-20,4,"confetti"))}))}else if(o.kind==="musical_chairs"&&this.actors.length>=2&&o.chairXs?.length){let r=o.chairXs;if(o.phase<1.8){let c=Math.max(26,r[0]-14),d=Math.min(this.stageW-32,r[r.length-1]+14),h=Math.max(40,d-c);this.actors.forEach((u,g)=>{if(u.dragging)return;let p=(o.phase*.55+g/this.actors.length)%1*2,m=p<=1?p:2-p,f=c+m*h;u.vx=C((f-u.x)*5.2,-92,92),u.dir=u.vx>=0?1:-1,Math.random()<e*.9&&this.emitSparks(u.x,u.y-22,1,"note")})}else{if(o.stage===0){o.stage=1;let c=this.actors[this.actors.length-1];this.setActorBubble(this.actors[0],"\u62A2\u5230\u51F3\u5B50\u5566\uFF01\u8036 \u266A",2100,i),c&&(this.setActorBubble(c,"\u54CE\u5440\u6162\u4E86\u534A\u62CD \u{1F605}",2100,i),this.reducedMotion||(c.shakeUntil=i+680),this.emitSparks(c.x,c.y-22,4,"sweat"))}this.actors.forEach((c,d)=>{if(!c.dragging)if(d<r.length){let h=r[d];c.vx=C((h-c.x)*6.5,-110,110),c.scaleX+=(1.14-c.scaleX)*Math.min(1,e*10),c.scaleY+=(.86-c.scaleY)*Math.min(1,e*10)}else c.vx*=Math.pow(.1,e)})}}else if(o.kind==="paper_plane"){let r=o.propX??this.stageW*.5,c=o.propY??22,d=o.paradeDir??1,h=r+(o.propVx??d*90)*e,u=C(16+Math.sin(o.phase*2.6)*9,8,34),g=o.propVx??d*90;(h<=20||h>=this.stageW-20)&&(g=-g),o.propX=C(h,20,this.stageW-20),o.propY=u,o.propVx=g,o.propVy=(u-c)/Math.max(.01,e);let p=o.planeTrail??(o.planeTrail=[]);p.push({x:o.propX,y:o.propY}),p.length>18&&p.shift();for(let m of this.actors){if(m.dragging)continue;let f=o.propX-m.x;m.dir=f>=0?1:-1,m.vx=Math.abs(f)>16?C(f*1.9,-62,62):0}}else if(o.kind==="tai_chi"){let r=Math.sin(o.phase*1.65);for(let c of this.actors)c.dragging||(c.vx=r*16,c.dir=r>=0?1:-1,c.tilt=r*(this.reducedMotion?.03:.09),c.scaleY=1+Math.sin(o.phase*2.1)*.07,c.scaleX=1-Math.sin(o.phase*2.1)*.05,Math.random()<e*.55&&this.emitSparks(c.x,c.y-22,1,"petal"))}}if(this.orb&&this.actors.length>=2){let o=this.orb;o.trail.push({x:o.x,y:o.y}),o.trail.length>10&&o.trail.shift(),o.vy+=(o.hot?460:380)*e,o.x+=o.vx*e,o.y+=o.vy*e;let r=this.actors[o.targetActorIdx];if(r&&Math.hypot(o.x-r.x,o.y-(r.y-16))<=22)if(this.launchJump(r,o.hot?-115:-105,!1),r.happyUntil=i+1800,this.emitRing(o.x,o.y,o.color,20),this.emitSparks(o.x,o.y,6,o.hot?"spark":"star"),o.bouncesLeft>0){let c=(o.targetActorIdx+1)%this.actors.length,h=this.actors[c].x-r.x,u=o.hot?C(Math.abs(h)/(215+(6-Math.min(6,o.bouncesLeft))*18),.24,.44):C(Math.abs(h)/145,.48,.85),g=o.hot?["#ef4444","#f97316","#fbbf24","#fb7185"]:["#38bdf8","#a78bfa","#34d399","#f472b6","#fbbf24","#2dd4bf","#818cf8","#fb7185"],p=o.hot?["\u597D\u70EB\u5FEB\u4F20 \u{1F525}","\u63A5\u7A33\u522B\u70B8!","\u7529\u7ED9\u4F60\u5566!","\u5FEB\u8981\u7206\u4E86 \u26A1"]:["\u63A5\u62DB~","\u6F02\u4EAE\u63A5\u6740 \u2726","\u7A7A\u4E2D\u63A5\u529B!","\u53CD\u624B\u6263\u7403 \u26A1"];o.vx=h/u,o.vy=o.hot?-118:-135,o.targetActorIdx=c,o.bouncesLeft--,o.color=g[c%g.length],r.dir=h>=0?1:-1,this.setActorBubble(r,o.bouncesLeft===0?o.hot?"\u5C0F\u5FC3\u6700\u540E\u4E00\u4E0B!":"\u5B8C\u7F8E\u6536\u7403 \u2726":p[o.bouncesLeft%p.length],1400,i)}else o.hot&&(this.emitRing(r.x,r.y-16,"#ef4444",32),this.emitSparks(r.x,r.y-20,10,"confetti"),this.emitSparks(r.x,r.y-24,4,"sweat"),this.reducedMotion||(r.shakeUntil=i+680),this.setActorBubble(r,"\u54CE\u5440\u5728\u6211\u624B\u91CC\u7206\u5566 \u{1F605}",2200,i)),this.orb=null;else(o.y>$+6||o.x<4||o.x>this.stageW-4)&&(this.orb=null)}for(let o=this.meteors.length-1;o>=0;o--){let r=this.meteors[o];r.x+=r.vx*e,r.y+=r.vy*e,r.life-=e*.95,(r.life<=0||r.x<-30||r.y>Mt)&&this.meteors.splice(o,1)}for(let o of this.actors){let r=this.reducedMotion?.55:this.isTurboStream?1.35:this.isSprintPhase?1.2:1;if(o.phase+=e*(s?6.2:t?1.4:3.5)*r,o.blinkTimer-=e,o.blinkTimer<=-.14&&(o.blinkTimer=2.2+Math.random()*3.6),o.scaleX+=(1-o.scaleX)*Math.min(1,e*11),o.scaleY+=(1-o.scaleY)*Math.min(1,e*11),(Math.abs(o.spinVel)>.1||Math.abs(o.spin)>.02)&&(o.spin+=o.spinVel*e,Math.abs(o.spin)>=Math.PI*2&&(o.spin=0,o.spinVel=0)),!(this.social?.kind==="sing"||this.social?.kind==="meteor_wish"||this.social?.kind==="group_photo"||this.social?.kind==="disco_party"||this.social?.kind==="fishing_pond"||this.social?.kind==="spotlight_solo"||this.social?.kind==="campfire_story"||this.social?.kind==="pyramid_cheer"||this.social?.kind==="tai_chi"||this.social?.kind==="tug_of_war"&&!this.social.tugSnapped)){let u=this.reducedMotion?0:o.dragging?C(o.vx*.002,-.22,.22):this.isTurboStream||this.isSprintPhase?o.dir*.11:C(o.vx*.0024,-.14,.14);o.tilt+=(u-o.tilt)*Math.min(1,e*9)}if(o.dragging)continue;!(this.social?.kind==="pyramid_cheer"&&this.social.phase>=.65&&this.social.phase<2.6&&o.id>=this.actors.length-(this.actors.length>=5?2:1))&&(o.y<$||o.vy<0)&&(o.vy+=440*e,o.y+=o.vy*e,o.y>=$&&(o.y=$,Math.abs(o.vy)>65?(o.scaleX=1.18,o.scaleY=.83,o.vy=-o.vy*.34):(o.scaleX=1.07,o.scaleY=.94,o.vy=0),o.spin=0,o.spinVel=0)),(!this.social||this.social.kind==="toss"||this.social.kind==="hot_potato"||this.social.kind==="cheer_duo"||this.social.kind==="wave_jump"||this.social.kind==="stretch"||this.social.kind==="firework_show"||this.social.kind==="domino_hop"||this.social.kind==="nap_yawn"||this.social.kind==="hide_peek"&&this.social.stage>0||this.social.kind==="acrobatics"&&this.social.stage>0||this.social.kind==="bug_hunt"&&!this.social.propActive||this.social.kind==="standup_meeting"&&this.social.stage>0||this.social.kind==="pyramid_cheer"&&this.social.stage>=2||this.social.kind==="tug_of_war"&&this.social.tugSnapped)&&(t?(o.vx*=Math.pow(.1,e),Math.random()<e*.85&&this.sparks.push({x:o.x+8,y:o.y-24,vx:6,vy:-14,color:this.opts.isDark?"#93c5fd":"#6366f1",r:2.2,life:1,kind:n?"bubble":"zzz"})):s?(o.vx*=Math.pow(.1,e),this.mood==="running_tool"?this.activeToolKind==="code"&&Math.random()<e*2.1?this.emitSparks(o.x+o.dir*8,o.y-20,1,"code"):this.activeToolKind==="search"&&Math.random()<e*1.4?this.emitSparks(o.x+o.dir*6,o.y-22,1,"star"):Math.random()<e*2.8&&this.emitSparks(o.x+o.dir*8,o.y-18,1,"spark"):this.mood==="thinking"&&Math.random()<e*1.5&&this.emitSparks(o.x,o.y-28,1,"star"),this.isTurboStream&&Math.random()<e*2.2&&this.emitSparks(o.x-o.dir*10,o.y-12,1,"bolt")):this.hovering?(o.dir=this.pointerX>=o.x?1:-1,o.vx*=Math.pow(.15,e)):o.y>=$&&Math.abs(o.vx)>45?o.vx*=Math.pow(.18,e):Math.random()<e*.48&&(Math.random()<.45?(o.vx=(Math.random()>.5?1:-1)*(16+Math.random()*16),o.dir=o.vx>=0?1:-1):o.vx=0)),o.x+=o.vx*e,o.x<24?(o.x=24,o.vx=Math.abs(o.vx)*.72,o.scaleX=.88,o.scaleY=1.12,o.dir=1):o.x>this.stageW-30&&(o.x=this.stageW-30,o.vx=-Math.abs(o.vx)*.72,o.scaleX=.88,o.scaleY=1.12,o.dir=-1)}let l=this.social?.kind==="orbit_dance"||this.social?.kind==="group_photo"||this.social?.kind==="pyramid_cheer"||this.social?.kind==="musical_chairs"||this.social?.kind==="campfire_story"||this.social?.kind==="magic_portal"||this.social?.kind==="tug_of_war"&&!this.social.tugSnapped;if(this.actors.length>=2&&!l){let o=this.social?.kind==="boop"||this.social?.kind==="conga"?this.boopGap:this.minGap,r=Math.max(24,this.stageW-30);for(let c=0;c<this.actors.length;c++)for(let d=c+1;d<this.actors.length;d++){let h=this.actors[c],u=this.actors[d];if(h.dragging||u.dragging)continue;let g=u.x-h.x;if(Math.abs(g)<o){let p=g===0?c%2===0?1:-1:g>0?1:-1,m=(o-Math.abs(g))*.5*p;h.x=C(h.x-m,24,r),u.x=C(u.x+m,24,r)}}}for(let o=this.sparks.length-1;o>=0;o--){let r=this.sparks[o];r.x+=r.vx*e,r.y+=r.vy*e,(r.kind==="star"||r.kind==="confetti"||r.kind==="spark"||r.kind==="petal")&&(r.vy+=(r.kind==="petal"?35:85)*e),r.kind==="sweat"&&(r.vy+=120*e);let c=r.kind==="zzz"||r.kind==="bubble"||r.kind==="note"?.58:r.kind==="code"||r.kind==="petal"?.85:r.kind==="confetti"?.95:1.45;r.life-=e*c,r.life<=0&&this.sparks.splice(o,1)}for(let o=this.rings.length-1;o>=0;o--){let r=this.rings[o];r.r+=(r.maxR-r.r)*Math.min(1,e*6.5),r.life-=e*1.9,r.life<=0&&this.rings.splice(o,1)}for(let o=this.badges.length-1;o>=0;o--){let r=this.badges[o];r.y+=r.vy*e,r.vy*=Math.pow(.25,e),r.life-=e*.72,r.life<=0&&this.badges.splice(o,1)}}render(){let e=this.ctx;if(!e)return;e.setTransform(2,0,0,2,0,0),e.clearRect(0,0,this.stageW,Mt);let i=Date.now(),s=this.isSleeping(i);for(let t of this.meteors){e.save(),e.globalAlpha=C(t.life,0,1);let n=Math.hypot(t.vx,t.vy)||1,l=t.x-t.vx/n*t.len,o=t.y-t.vy/n*t.len,r=e.createLinearGradient(t.x,t.y,l,o);r.addColorStop(0,"#ffffff"),r.addColorStop(.35,t.color),r.addColorStop(1,"rgba(255,255,255,0)"),e.strokeStyle=r,e.lineWidth=1.8,e.lineCap="round",e.beginPath(),e.moveTo(t.x,t.y),e.lineTo(l,o),e.stroke(),e.fillStyle="#ffffff",e.beginPath(),e.arc(t.x,t.y,1.8,0,Math.PI*2),e.fill(),e.restore()}for(let t of this.rings)e.save(),e.globalAlpha=C(t.life*.65,0,.65),e.strokeStyle=t.color,e.lineWidth=1.5,e.beginPath(),e.ellipse(t.x,t.y,t.r,t.r*.36,0,0,Math.PI*2),e.stroke(),e.restore();if(this.social?.kind==="tug_of_war"&&!this.social.tugSnapped&&this.actors.length>=2){let t=this.actors.map(d=>d.x),n=Math.min(...t),l=Math.max(...t),o=$-10,r=this.stageW*.5+this.social.tugOffset;e.save();let c=e.createLinearGradient(n,o,l,o);c.addColorStop(0,"#38bdf8"),c.addColorStop(.5,"#f472b6"),c.addColorStop(1,"#a78bfa"),e.strokeStyle=c,e.lineWidth=2.2,e.lineCap="round",e.beginPath(),e.moveTo(n,o),e.quadraticCurveTo(r,o+Math.sin(this.social.phase*14)*2.2,l,o),e.stroke(),e.fillStyle="#fbbf24",e.beginPath(),e.arc(r,o,3.2,0,Math.PI*2),e.fill(),e.strokeStyle="#ffffff",e.lineWidth=1,e.stroke(),e.restore()}this.renderSocialBackdropProps(e);for(let t of this.actors)this.drawActor(e,t,i,s);if(this.renderSocialForegroundProps(e),this.renderBubbles(e,i),this.syncHitBoxes(),this.social&&this.social.flashAlpha>.01&&(e.save(),e.globalAlpha=C(this.social.flashAlpha*.55,0,.45),e.fillStyle=this.opts.isDark?"#e0f2fe":"#ffffff",e.beginPath(),e.roundRect(6,4,this.stageW-12,Mt-8,12),e.fill(),e.restore()),this.orb){let t=this.orb;e.save();for(let l=0;l<t.trail.length;l++){let o=(l+1)/t.trail.length;e.fillStyle=t.color,e.globalAlpha=o*.35,e.beginPath(),e.arc(t.trail[l].x,t.trail[l].y,1.5+o*2.5,0,Math.PI*2),e.fill()}e.globalAlpha=1;let n=e.createRadialGradient(t.x-1,t.y-1,.5,t.x,t.y,5.5);n.addColorStop(0,"#ffffff"),n.addColorStop(.55,t.color),n.addColorStop(1,"rgba(56,189,248,0)"),e.fillStyle=n,e.beginPath(),e.arc(t.x,t.y,5.5,0,Math.PI*2),e.fill(),e.restore()}for(let t of this.sparks)e.save(),e.globalAlpha=C(t.life,0,1),e.fillStyle=t.color,t.kind==="zzz"?(e.font="700 9px -apple-system, sans-serif",e.fillText("z",t.x,t.y)):t.kind==="note"?(e.font="700 10.5px -apple-system, sans-serif",e.fillText(t.glyph||"\u266A",t.x-3,t.y+3)):t.kind==="code"?(e.font="700 8px ui-monospace, SFMono-Regular, Menlo, monospace",e.fillText(t.glyph||"</>",t.x-5,t.y+2)):t.kind==="bubble"?(e.strokeStyle=t.color,e.lineWidth=1,e.beginPath(),e.arc(t.x,t.y,t.r+.8,0,Math.PI*2),e.stroke()):t.kind==="heart"?(e.font="700 10px -apple-system, sans-serif",e.fillText("\u2665",t.x-3,t.y+3)):t.kind==="confetti"?(e.translate(t.x,t.y),e.rotate(t.life*6),e.fillRect(-t.r,-t.r*.55,t.r*2,t.r*1.1)):t.kind==="petal"?(e.translate(t.x,t.y),e.rotate(t.life*4),e.beginPath(),e.ellipse(0,0,t.r*1.25,t.r*.55,0,0,Math.PI*2),e.fill()):t.kind==="bolt"?(e.strokeStyle=t.color,e.lineWidth=1.4,e.lineCap="round",e.beginPath(),e.moveTo(t.x+1.5,t.y-3.5),e.lineTo(t.x-1.2,t.y),e.lineTo(t.x+1.2,t.y),e.lineTo(t.x-1.5,t.y+3.5),e.stroke()):t.kind==="sweat"?(e.beginPath(),e.ellipse(t.x,t.y,1.6,2.6,0,0,Math.PI*2),e.fill()):(e.beginPath(),e.arc(t.x,t.y,t.r,0,Math.PI*2),e.fill()),e.restore();for(let t of this.badges)e.save(),e.globalAlpha=C(t.life*1.25,0,1),e.font='700 9px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',e.textAlign="center",e.textBaseline="middle",e.fillStyle=t.color,e.fillText(t.text,t.x,t.y),e.restore()}renderSocialBackdropProps(e){let i=this.social;if(!i)return;let s=this.stageW*.5;if(i.kind==="disco_party"){e.save();let t=["rgba(56,189,248,0.16)","rgba(244,114,182,0.16)","rgba(167,139,250,0.16)","rgba(251,191,36,0.15)"],n=this.reducedMotion?.6:2.1;for(let o=0;o<4;o++){let r=Math.sin(i.phase*n+o*1.57)*.95,c=s+Math.sin(r)*(this.stageW*.48);e.fillStyle=t[o],e.beginPath(),e.moveTo(s,12),e.lineTo(c-16,$+2),e.lineTo(c+16,$+2),e.closePath(),e.fill()}e.strokeStyle="rgba(148,163,184,0.6)",e.lineWidth=1,e.beginPath(),e.moveTo(s,0),e.lineTo(s,8),e.stroke();let l=e.createRadialGradient(s-2,10,1,s,12,6.5);l.addColorStop(0,"#ffffff"),l.addColorStop(.55,"#93c5fd"),l.addColorStop(1,"#6366f1"),e.fillStyle=l,e.beginPath(),e.arc(s,12,6,0,Math.PI*2),e.fill(),e.restore()}else if(i.kind==="rainbow_bridge"){let t=["#f43f5e","#fb923c","#facc15","#34d399","#38bdf8","#a78bfa"],n=C(i.phase/1.1,.1,1),l=Math.max(44,Math.min(this.stageW*.44,this.stageW*.5-10));e.save(),e.globalAlpha=this.opts.isDark?.38:.44,t.forEach((o,r)=>{e.strokeStyle=o,e.lineWidth=2.4,e.beginPath(),e.ellipse(s,$+2,Math.max(12,l-r*3),44-r*2.4,0,Math.PI,Math.PI+Math.PI*n),e.stroke()}),e.restore()}else if(i.kind==="spotlight_solo"){let t=C(i.propX??s,24,Math.max(24,this.stageW-24));e.save();let n=e.createLinearGradient(t,0,t,$+4);n.addColorStop(0,"rgba(253,224,71,0.30)"),n.addColorStop(1,"rgba(253,224,71,0.04)"),e.fillStyle=n,e.beginPath(),e.moveTo(t-8,0),e.lineTo(t+8,0),e.lineTo(t+28,$+2),e.lineTo(t-28,$+2),e.closePath(),e.fill(),e.fillStyle="rgba(251,191,36,0.22)",e.beginPath(),e.ellipse(t,$+1,20,4.2,0,0,Math.PI*2),e.fill(),e.restore()}else if(i.kind==="campfire_story"){let t=Math.sin(i.phase*14)*1.6;e.save();let n=e.createRadialGradient(s,$-8,2,s,$-8,28);n.addColorStop(0,"rgba(251,146,60,0.34)"),n.addColorStop(1,"rgba(251,146,60,0)"),e.fillStyle=n,e.beginPath(),e.arc(s,$-8,28,0,Math.PI*2),e.fill(),e.strokeStyle="#92400e",e.lineWidth=2.6,e.lineCap="round",e.beginPath(),e.moveTo(s-8,$),e.lineTo(s+8,$-4),e.moveTo(s+8,$),e.lineTo(s-8,$-4),e.stroke(),e.fillStyle="#f97316",e.beginPath(),e.moveTo(s-6,$-3),e.quadraticCurveTo(s-4,$-16-t,s,$-19-t),e.quadraticCurveTo(s+4,$-16-t,s+6,$-3),e.closePath(),e.fill(),e.fillStyle="#fef08a",e.beginPath(),e.moveTo(s-3,$-3),e.quadraticCurveTo(s,$-13+t*.5,s+3,$-3),e.closePath(),e.fill(),e.restore()}else if(i.kind==="magic_portal"){let t=[{x:18,c1:"#38bdf8",c2:"#6366f1"},{x:Math.max(36,this.stageW-22),c1:"#fb923c",c2:"#f43f5e"}];e.save();for(let n of t){let l=1+Math.sin(i.phase*7)*.08;e.strokeStyle=n.c1,e.lineWidth=2.2,e.beginPath(),e.ellipse(n.x,$-13,6.5*l,15*l,0,0,Math.PI*2),e.stroke(),e.fillStyle=n.c2,e.globalAlpha=.24,e.beginPath(),e.ellipse(n.x,$-13,5*l,12.5*l,0,0,Math.PI*2),e.fill(),e.globalAlpha=1}e.restore()}else if(i.kind==="trampoline"){let t=C(i.propX??s,28,Math.max(28,this.stageW-28)),n=(i.propPhase??0)*4.5;e.save(),e.strokeStyle="#64748b",e.lineWidth=1.8,e.beginPath(),e.moveTo(t-22,$-4),e.lineTo(t-24,$+2),e.moveTo(t+22,$-4),e.lineTo(t+24,$+2),e.stroke(),e.strokeStyle="#38bdf8",e.lineWidth=2.8,e.lineCap="round",e.beginPath(),e.moveTo(t-24,$-4),e.quadraticCurveTo(t,$-4+n,t+24,$-4),e.stroke(),e.restore()}else if(i.kind==="musical_chairs"&&i.chairXs){e.save();for(let t of i.chairXs){let n=C(t,16,Math.max(16,this.stageW-16));e.fillStyle=this.opts.isDark?"rgba(167,139,250,0.42)":"rgba(99,102,241,0.34)",e.strokeStyle="#a78bfa",e.lineWidth=1.1,e.beginPath(),e.roundRect(n-8,$-4,16,5,2.5),e.fill(),e.stroke()}e.restore()}else i.kind==="tai_chi"&&(e.save(),e.translate(s,$-22),e.rotate(i.phase*(this.reducedMotion?.35:.95)),e.globalAlpha=this.opts.isDark?.28:.22,e.strokeStyle="#2dd4bf",e.lineWidth=1.4,e.beginPath(),e.arc(0,0,15,0,Math.PI*2),e.stroke(),e.fillStyle="#2dd4bf",e.beginPath(),e.arc(0,0,15,-Math.PI*.5,Math.PI*.5),e.arc(0,7.5,7.5,Math.PI*.5,-Math.PI*.5,!0),e.arc(0,-7.5,7.5,Math.PI*.5,-Math.PI*.5,!1),e.fill(),e.fillStyle="#ffffff",e.beginPath(),e.arc(0,-7.5,2.2,0,Math.PI*2),e.fill(),e.fillStyle="#0f766e",e.beginPath(),e.arc(0,7.5,2.2,0,Math.PI*2),e.fill(),e.restore())}renderSocialForegroundProps(e){let i=this.social;if(i){if(i.kind==="fishing_pond"){let s=this.actors[0];if(!s)return;e.save();let t=C(s.x+17,16,this.stageW-14),n=s.y-25+(i.stage>=1?-6:Math.sin(i.phase*4)*1.5);e.strokeStyle="#fbbf24",e.lineWidth=1.5,e.lineCap="round",e.beginPath(),e.moveTo(s.x+4,s.y-10),e.lineTo(t,n),e.stroke();let l=C(i.stage>=1?i.propX??t:t+Math.sin(i.phase*3.5)*2,12,Math.max(12,this.stageW-12)),o=i.stage>=1?i.propY??$-14:$-3+Math.sin(i.phase*5)*1.4;e.strokeStyle="rgba(186,230,253,0.75)",e.lineWidth=.85,e.beginPath(),e.moveTo(t,n),e.lineTo(l,o),e.stroke(),i.stage===0?(e.fillStyle="#f43f5e",e.beginPath(),e.arc(l,o,2.3,0,Math.PI*2),e.fill()):(e.fillStyle="#fbbf24",e.beginPath(),e.ellipse(l,o,5.5,3.1,-.35,0,Math.PI*2),e.fill(),e.fillStyle="#fb7185",e.beginPath(),e.moveTo(l+4.5,o+1),e.lineTo(l+8.5,o-1.5),e.lineTo(l+8.2,o+3.5),e.closePath(),e.fill()),e.restore()}else if(i.kind==="kite_fly"){let s=this.actors[0],t=C(i.propX??this.stageW*.5,16,Math.max(16,this.stageW-16)),n=i.propY??15;e.save(),s&&(e.strokeStyle="rgba(148,163,184,0.65)",e.lineWidth=.9,e.beginPath(),e.moveTo(s.x,s.y-12),e.quadraticCurveTo((s.x+t)*.5,(s.y+n)*.5+8,t,n+5),e.stroke()),e.strokeStyle="#f472b6",e.lineWidth=1.2,e.beginPath(),e.moveTo(t,n+5),e.quadraticCurveTo(t-6,n+10+Math.sin(i.phase*8)*2,t-12,n+13),e.stroke(),e.fillStyle="#38bdf8",e.beginPath(),e.moveTo(t,n-6),e.lineTo(t+5.5,n),e.lineTo(t,n+6),e.lineTo(t-5.5,n),e.closePath(),e.fill(),e.fillStyle="#fde047",e.beginPath(),e.moveTo(t,n-6),e.lineTo(t+5.5,n),e.lineTo(t,n),e.closePath(),e.fill(),e.restore()}else if(i.kind==="laser_chase"&&i.propActive){let s=C(i.propX??this.stageW*.5,10,Math.max(10,this.stageW-10)),t=i.propY??$-5;e.save(),e.fillStyle="rgba(239,68,68,0.34)",e.beginPath(),e.arc(s,t,5.5+Math.sin(i.phase*22)*1.2,0,Math.PI*2),e.fill(),e.fillStyle="#ef4444",e.beginPath(),e.arc(s,t,2.4,0,Math.PI*2),e.fill(),e.fillStyle="#ffffff",e.beginPath(),e.arc(s,t,.9,0,Math.PI*2),e.fill(),e.restore()}else if(i.kind==="bug_hunt"&&i.propActive){let s=C(i.propX??this.stageW*.5,12,Math.max(12,this.stageW-12)),t=i.propY??$-7;e.save(),e.fillStyle="#c026d3",e.beginPath(),e.ellipse(s,t,5.2,3.6,0,0,Math.PI*2),e.fill(),e.strokeStyle="#f0abfc",e.lineWidth=1,e.beginPath(),e.moveTo(s-2,t-3),e.lineTo(s-4.5,t-6.5),e.moveTo(s+2,t-3),e.lineTo(s+4.5,t-6.5),e.stroke(),e.fillStyle="#ffffff",e.beginPath(),e.arc(s-1.6,t-.5,.9,0,Math.PI*2),e.arc(s+1.6,t-.5,.9,0,Math.PI*2),e.fill(),e.restore()}else if(i.kind==="paper_plane"){let s=C(i.propX??this.stageW*.5,12,Math.max(12,this.stageW-12)),t=i.propY??18,n=i.planeTrail??[];if(e.save(),n.length>=2){e.strokeStyle=this.opts.isDark?"rgba(125,211,252,0.48)":"rgba(14,165,233,0.42)",e.lineWidth=1.1,e.setLineDash([3,3]),e.beginPath(),e.moveTo(n[0].x,n[0].y);for(let o=1;o<n.length;o++)e.lineTo(n[o].x,n[o].y);e.stroke(),e.setLineDash([])}let l=Math.atan2(i.propVy??0,i.propVx??1);e.translate(s,t),e.rotate(l),e.fillStyle="#ffffff",e.strokeStyle="#38bdf8",e.lineWidth=.9,e.beginPath(),e.moveTo(8,0),e.lineTo(-6,-4.5),e.lineTo(-3.2,0),e.lineTo(-6,4.5),e.closePath(),e.fill(),e.stroke(),e.restore()}}}drawActor(e,i,s,t){let n=s<i.sulkUntil,l=s<i.happyUntil||s<this.celebrateUntil,o=this.forceAwakeTaskRunning||Ui(this.mood)||this.chatLoading,r=this.reducedMotion?.35:1,c=i.dragging?Math.sin(i.phase*2)*1.6*r:t?Math.sin(i.phase)*.6*r:Math.abs(Math.sin(i.phase))*(o?-4.2:i.vx!==0?-2.8:-1.3)*r,d=s<i.shakeUntil&&!this.reducedMotion?Math.sin(s*.055)*2.2:0;if(e.save(),e.translate(i.x+d,i.y+c),e.fillStyle=this.opts.isDark?"rgba(0,0,0,0.36)":"rgba(15,23,42,0.14)",e.beginPath(),e.ellipse(0,2-c*.4,11.5*i.scale,2.8,0,0,Math.PI*2),e.fill(),o&&(this.isTurboStream||this.isSprintPhase)&&!this.reducedMotion){e.save(),e.strokeStyle=this.isTurboStream?"rgba(56, 189, 248, 0.55)":"rgba(245, 158, 11, 0.48)",e.lineWidth=1.2,e.lineCap="round";for(let u=0;u<3;u++){let g=-5-u*5.2,p=7+(Math.sin(i.phase*1.4+u)+1)*3.5;e.beginPath(),e.moveTo(-i.dir*12,g),e.lineTo(-i.dir*(12+p),g),e.stroke()}e.restore()}if(e.scale(i.scale*i.scaleX,i.scale*i.scaleY),(i.tilt!==0||i.spin!==0)&&(e.translate(0,-11),e.rotate(i.tilt+i.spin),e.translate(0,11)),o){if(e.save(),this.mood==="waiting_subagent"||this.activeToolKind==="subagent")for(let u of[0,.5]){let g=(i.phase*.38+u)%1;e.strokeStyle=`rgba(167, 139, 250, ${(1-g)*.85})`,e.lineWidth=1.35,e.beginPath(),e.arc(0,-24,4+g*11,Math.PI*1.18,Math.PI*1.82),e.stroke()}else if(this.mood==="running_tool"&&this.activeToolKind==="search"){let u=Math.sin(i.phase*.85)*6.5,g=-27+Math.cos(i.phase*.85)*1.6;e.strokeStyle="#38bdf8",e.lineWidth=1.45,e.beginPath(),e.arc(u,g,3.6,0,Math.PI*2),e.stroke(),e.beginPath(),e.moveTo(u+2.6,g+2.6),e.lineTo(u+5.1,g+5.1),e.stroke()}else if(this.mood==="running_tool"&&this.activeToolKind==="code"){e.strokeStyle="#818cf8",e.lineWidth=1.45,e.lineCap="round";let u=Math.sin(i.phase*1.1)*1.4;e.beginPath(),e.moveTo(-6,-29+u),e.lineTo(-9,-26.5+u),e.lineTo(-6,-24+u),e.moveTo(6,-29-u),e.lineTo(9,-26.5-u),e.lineTo(6,-24-u),e.stroke()}else if(this.mood==="running_tool")e.strokeStyle="#f59e0b",e.lineWidth=1.5,e.setLineDash([5,3]),e.beginPath(),e.ellipse(0,-26,10,3.2,i.phase*.45,0,Math.PI*2),e.stroke();else{let u=["#38bdf8","#a78bfa","#34d399"];for(let g=0;g<3;g++){let p=i.phase*.55+g*Math.PI*2/3,m=Math.cos(p)*9.5,f=-26.5+Math.sin(p)*2.8;e.fillStyle=u[g],e.beginPath(),e.arc(m,f,1.8,0,Math.PI*2),e.fill()}}e.restore()}else if(this.mood==="low_quota"||this.mood==="high_ctx"||this.contextWaterlinePct>=80){let u=-28+Math.sin(i.phase*1.4)*1.5;e.fillStyle="#f59e0b",e.beginPath(),e.moveTo(0,u-3),e.lineTo(2.4,u),e.lineTo(0,u+3),e.lineTo(-2.4,u),e.closePath(),e.fill()}let h=i.blinkTimer<=0||t;i.species==="prism-sprite"?this.drawPrismSprite(e,i,h,n,l):i.species==="quantum-fox"?this.drawQuantumFox(e,i,h,n,l):i.species==="astro-owl"?this.drawAstroOwl(e,i,h,n,l):i.species==="nebula-cat"?this.drawNebulaCat(e,i,h,n,l):i.species==="cyber-shiba"?this.drawCyberShiba(e,i,h,n,l):i.species==="aurora-dragon"?this.drawAuroraDragon(e,i,h,n,l):i.species==="star-bunny"?this.drawStarBunny(e,i,h,n,l):this.drawCrystalSlime(e,i,h,n,l),e.restore()}renderBubbles(e,i){let s=this.actors.filter(o=>o.bubbleText&&i<o.bubbleUntil);if(s.length===0)return;let t=this.stageW>=400?4:3,n=[...s].sort((o,r)=>(r.bubbleAt||r.bubbleUntil)-(o.bubbleAt||o.bubbleUntil)||o.id-r.id).slice(0,t).sort((o,r)=>o.x-r.x),l=[];e.save(),e.font='600 9.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';for(let o of n){let r=e.measureText(o.bubbleText).width,c=Math.min(this.stageW-10,r+12),d=17,h=C(o.x-c/2,4,this.stageW-c-4),u=Math.max(2,o.y-49),g=!1;for(let p of l){let m=h<p.right+4&&h+c>p.left-4,f=u<p.bottom+2&&u+d>p.top-2;if(m&&f){let v=C(p.right+4,4,this.stageW-c-4);if(v>=p.right+2&&v+c<=this.stageW-4)h=v;else if(p.top-d-2>=1)u=p.top-d-2;else{g=!0;break}}}g||(l.push({left:h,right:h+c,top:u,bottom:u+d}),e.fillStyle=this.opts.isDark?"rgba(17, 22, 34, 0.94)":"rgba(255, 255, 255, 0.96)",e.strokeStyle=this.opts.isDark?"rgba(125, 211, 252, 0.42)":"rgba(15, 23, 42, 0.16)",e.lineWidth=1,e.beginPath(),e.roundRect(h,u,c,d,8.5),e.fill(),e.stroke(),e.fillStyle=this.opts.isDark?"#e2e8f0":"#0f172a",e.textAlign="center",e.textBaseline="middle",e.fillText(o.bubbleText,h+c/2,u+d/2+.5,c-8))}e.restore()}drawEyes(e,i,s,t,n){e.strokeStyle="#0f172a",e.fillStyle="#0f172a",e.lineWidth=1.5,e.lineCap="round";for(let l of[-3.6,3.6])i?(e.beginPath(),e.moveTo(l-2,n),e.lineTo(l+2,n),e.stroke()):t?(e.beginPath(),e.arc(l,n+1,2,Math.PI*1.15,Math.PI*1.85),e.stroke()):(e.beginPath(),e.arc(l,n,1.55,0,Math.PI*2),e.fill(),e.fillStyle="#ffffff",e.beginPath(),e.arc(l+.45,n-.5,.55,0,Math.PI*2),e.fill(),e.fillStyle="#0f172a");s&&(e.fillStyle="rgba(251, 113, 133, 0.55)",e.beginPath(),e.arc(-6.5,n+2.5,2,0,Math.PI*2),e.arc(6.5,n+2.5,2,0,Math.PI*2),e.fill())}drawPrismSprite(e,i,s,t,n){let l=Math.sin(i.phase*2.2)*3.2;e.fillStyle="rgba(56, 189, 248, 0.58)",e.beginPath(),e.moveTo(-10,-13),e.lineTo(-18,-19+l),e.lineTo(-12,-8),e.closePath(),e.fill(),e.fillStyle="rgba(167, 139, 250, 0.58)",e.beginPath(),e.moveTo(10,-13),e.lineTo(18,-19-l),e.lineTo(12,-8),e.closePath(),e.fill();let o=e.createLinearGradient(-10,-24,10,-2);o.addColorStop(0,"#7dd3fc"),o.addColorStop(.55,"#a78bfa"),o.addColorStop(1,"#34d399"),e.fillStyle=o,e.beginPath(),e.moveTo(0,-25),e.lineTo(11,-12),e.lineTo(7,-2),e.lineTo(-7,-2),e.lineTo(-11,-12),e.closePath(),e.fill(),e.strokeStyle="rgba(255,255,255,0.75)",e.lineWidth=1.1,e.stroke(),this.drawEyes(e,s,t,n,-11)}drawQuantumFox(e,i,s,t,n){let l=Math.sin(i.phase*1.9)*3.8;e.fillStyle="#fb923c",e.beginPath(),e.ellipse(-10*i.dir,-7+l*.4,7.2,4.3,-.4*i.dir,0,Math.PI*2),e.fill(),e.fillStyle="#fef3c7",e.beginPath(),e.arc(-15.2*i.dir,-8+l*.5,2.6,0,Math.PI*2),e.fill(),e.fillStyle="#f97316",e.beginPath(),e.roundRect(-9,-15,18,14,7),e.fill(),e.beginPath(),e.moveTo(-8,-14),e.lineTo(-10,-23),e.lineTo(-2,-16),e.moveTo(8,-14),e.lineTo(10,-23),e.lineTo(2,-16),e.fill(),e.fillStyle="#fff7ed",e.beginPath(),e.ellipse(0,-6.5,7,4.6,0,0,Math.PI*2),e.fill(),this.drawEyes(e,s,t,n,-10.5)}drawAstroOwl(e,i,s,t,n){let l=e.createLinearGradient(0,-23,0,-1);l.addColorStop(0,"#6366f1"),l.addColorStop(1,"#312e81"),e.fillStyle=l,e.beginPath(),e.ellipse(0,-11,10.5,11.5,0,0,Math.PI*2),e.fill(),e.beginPath(),e.moveTo(-7,-19),e.lineTo(-10,-24),e.lineTo(-3,-21),e.moveTo(7,-19),e.lineTo(10,-24),e.lineTo(3,-21),e.fill(),e.fillStyle="#e0e7ff",e.beginPath(),e.ellipse(0,-6.5,6.2,5.2,0,0,Math.PI*2),e.fill(),e.fillStyle="#ffffff",e.beginPath(),e.arc(-3.6,-13,3.2,0,Math.PI*2),e.arc(3.6,-13,3.2,0,Math.PI*2),e.fill(),this.drawEyes(e,s,t,n,-13),e.fillStyle="#fbbf24",e.beginPath(),e.moveTo(-1.8,-10.5),e.lineTo(1.8,-10.5),e.lineTo(0,-8.2),e.closePath(),e.fill()}drawCrystalSlime(e,i,s,t,n){let l=Math.sin(i.phase*1.6)*.085;e.save(),e.scale(1+l,1-l);let o=e.createRadialGradient(-3,-15,2,0,-9,13);o.addColorStop(0,"#a5f3fc"),o.addColorStop(.55,"#2dd4bf"),o.addColorStop(1,"#0284c7"),e.fillStyle=o,e.beginPath(),e.moveTo(-11,-3),e.quadraticCurveTo(-12,-16,0,-21),e.quadraticCurveTo(12,-16,11,-3),e.quadraticCurveTo(0,0,-11,-3),e.closePath(),e.fill(),e.fillStyle="rgba(255,255,255,0.68)",e.beginPath(),e.ellipse(-4.5,-14,2.5,1.4,-.5,0,Math.PI*2),e.fill(),this.drawEyes(e,s,t,n,-9.5),e.restore()}drawNebulaCat(e,i,s,t,n){let l=Math.sin(i.phase*1.8)*3.4;e.save(),e.strokeStyle="#a855f7",e.lineWidth=3.1,e.lineCap="round",e.beginPath(),e.moveTo(-7.5*i.dir,-4.5),e.quadraticCurveTo(-15.5*i.dir,-8+l*.4,-14.2*i.dir,-16+l*.7),e.stroke(),e.fillStyle="#f5d0fe",e.beginPath(),e.arc(-14.2*i.dir,-16+l*.7,1.8,0,Math.PI*2),e.fill(),e.restore(),e.fillStyle="#9333ea",e.beginPath(),e.moveTo(-8.5,-14.5),e.lineTo(-10.2,-23.5),e.lineTo(-2.8,-17.5),e.moveTo(8.5,-14.5),e.lineTo(10.2,-23.5),e.lineTo(2.8,-17.5),e.fill(),e.fillStyle="#fbcfe8",e.beginPath(),e.moveTo(-7.6,-15.6),e.lineTo(-8.8,-21),e.lineTo(-4.2,-17.2),e.moveTo(7.6,-15.6),e.lineTo(8.8,-21),e.lineTo(4.2,-17.2),e.fill();let o=e.createLinearGradient(0,-20,0,-1);o.addColorStop(0,"#c084fc"),o.addColorStop(.6,"#e9d5ff"),o.addColorStop(1,"#faf5ff"),e.fillStyle=o,e.beginPath(),e.roundRect(-9.5,-17.5,19,16.2,8.2),e.fill(),e.strokeStyle="rgba(147, 51, 234, 0.25)",e.lineWidth=.9,e.stroke(),e.strokeStyle="#38bdf8",e.lineWidth=1.6,e.beginPath(),e.moveTo(-6.2,-4.4),e.quadraticCurveTo(0,-2.2,6.2,-4.4),e.stroke(),e.fillStyle="#fbbf24",e.beginPath(),e.arc(0,-3,1.9,0,Math.PI*2),e.fill(),e.strokeStyle="rgba(107, 33, 168, 0.45)",e.lineWidth=.85,e.beginPath(),e.moveTo(-7.2,-9.8),e.lineTo(-11.2,-10.5),e.moveTo(-7.2,-8.2),e.lineTo(-11,-8),e.moveTo(7.2,-9.8),e.lineTo(11.2,-10.5),e.moveTo(7.2,-8.2),e.lineTo(11,-8),e.stroke(),this.drawEyes(e,s,t,n,-11.4),e.fillStyle="#f472b6",e.beginPath(),e.moveTo(-1.3,-9),e.lineTo(1.3,-9),e.lineTo(0,-7.8),e.closePath(),e.fill()}drawCyberShiba(e,i,s,t,n){let l=Math.sin(i.phase*2.4)*2.6;e.fillStyle="#f59e0b",e.beginPath(),e.arc(-10.5*i.dir,-9.5+l*.45,4.3,0,Math.PI*2),e.fill(),e.fillStyle="#fef3c7",e.beginPath(),e.arc(-10.5*i.dir,-9.5+l*.45,1.8,0,Math.PI*2),e.fill(),e.fillStyle="#d97706",e.beginPath(),e.moveTo(-8.4,-15),e.lineTo(-9.6,-23.2),e.lineTo(-2.5,-17.6),e.moveTo(8.4,-15),e.lineTo(9.6,-23.2),e.lineTo(2.5,-17.6),e.fill(),e.fillStyle="#fde68a",e.beginPath(),e.moveTo(-7.3,-15.8),e.lineTo(-8.2,-20.6),e.lineTo(-4.1,-17.3),e.moveTo(7.3,-15.8),e.lineTo(8.2,-20.6),e.lineTo(4.1,-17.3),e.fill();let o=e.createLinearGradient(0,-19,0,-1);o.addColorStop(0,"#f59e0b"),o.addColorStop(1,"#ea580c"),e.fillStyle=o,e.beginPath(),e.roundRect(-10,-17.5,20,16.2,8.2),e.fill(),e.fillStyle="#fffbeb",e.beginPath(),e.ellipse(0,-6.2,7.6,5.1,0,0,Math.PI*2),e.fill(),e.beginPath(),e.ellipse(-4.6,-9.2,3.6,2.8,-.25,0,Math.PI*2),e.ellipse(4.6,-9.2,3.6,2.8,.25,0,Math.PI*2),e.fill(),e.fillStyle="#fef3c7",e.beginPath(),e.ellipse(-3.6,-14.4,1.6,.95,-.15,0,Math.PI*2),e.ellipse(3.6,-14.4,1.6,.95,.15,0,Math.PI*2),e.fill(),e.fillStyle="#0ea5e9",e.beginPath(),e.moveTo(-3.8,-3.8),e.lineTo(0,-2.5),e.lineTo(-3.8,-1.2),e.moveTo(3.8,-3.8),e.lineTo(0,-2.5),e.lineTo(3.8,-1.2),e.fill(),e.fillStyle="#e0f2fe",e.beginPath(),e.arc(0,-2.5,1.15,0,Math.PI*2),e.fill(),this.drawEyes(e,s,t,n,-11.3),e.fillStyle="#1e293b",e.beginPath(),e.ellipse(0,-8.8,1.5,1.05,0,0,Math.PI*2),e.fill(),e.strokeStyle="#1e293b",e.lineWidth=1.05,e.beginPath(),e.arc(-1.1,-7.4,1.2,0,Math.PI*.85),e.stroke(),e.beginPath(),e.arc(1.1,-7.4,1.2,Math.PI*.15,Math.PI),e.stroke()}drawAuroraDragon(e,i,s,t,n){let l=Math.sin(i.phase*2.2)*3.2;e.fillStyle="rgba(56, 189, 248, 0.48)",e.strokeStyle="rgba(167, 139, 250, 0.85)",e.lineWidth=.9,e.beginPath(),e.moveTo(-8.5,-12.5),e.lineTo(-17.8,-19.5+l),e.lineTo(-14.2,-9.8+l*.5),e.closePath(),e.fill(),e.stroke(),e.beginPath(),e.moveTo(8.5,-12.5),e.lineTo(17.8,-19.5-l),e.lineTo(14.2,-9.8-l*.5),e.closePath(),e.fill(),e.stroke();let o=-6+Math.sin(i.phase*1.7)*2.4;e.strokeStyle="#10b981",e.lineWidth=2.8,e.lineCap="round",e.beginPath(),e.moveTo(-7.8*i.dir,-4.2),e.quadraticCurveTo(-13.5*i.dir,-3.5,-15.5*i.dir,o),e.stroke(),e.fillStyle="#67e8f9",e.beginPath(),e.moveTo(-15.5*i.dir,o-2.6),e.lineTo(-18*i.dir,o),e.lineTo(-15.5*i.dir,o+2.6),e.lineTo(-13.5*i.dir,o),e.closePath(),e.fill(),e.strokeStyle="#fbbf24",e.lineWidth=2.1,e.lineCap="round",e.beginPath(),e.moveTo(-5.2,-18.5),e.quadraticCurveTo(-8,-23.5,-6,-24.5),e.moveTo(5.2,-18.5),e.quadraticCurveTo(8,-23.5,6,-24.5),e.stroke();let r=e.createLinearGradient(-8,-20,8,-1);r.addColorStop(0,"#34d399"),r.addColorStop(.55,"#10b981"),r.addColorStop(1,"#0ea5e9"),e.fillStyle=r,e.beginPath(),e.roundRect(-9.2,-19,18.4,17.8,8),e.fill(),e.fillStyle="#ecfdf5",e.beginPath(),e.ellipse(0,-6.2,5.5,4.7,0,0,Math.PI*2),e.fill(),e.strokeStyle="rgba(16, 185, 129, 0.28)",e.lineWidth=.8,e.beginPath(),e.moveTo(-3.6,-7.2),e.lineTo(3.6,-7.2),e.moveTo(-3.8,-5),e.lineTo(3.8,-5),e.stroke(),e.fillStyle="#fef08a",e.beginPath(),e.moveTo(0,-17.4),e.lineTo(1.5,-15.6),e.lineTo(0,-13.8),e.lineTo(-1.5,-15.6),e.closePath(),e.fill(),this.drawEyes(e,s,t,n,-11.5)}drawStarBunny(e,i,s,t,n){let l=Math.sin(i.phase*1.9)*.12;e.fillStyle="#fce7f3",e.beginPath(),e.arc(-9.6*i.dir,-5.8,3.3,0,Math.PI*2),e.fill();for(let r of[-1,1])e.save(),e.translate(r*3.8,-16.2),e.rotate(r*(.14+l*r)),e.fillStyle="#fff5f9",e.strokeStyle="rgba(236, 72, 153, 0.26)",e.lineWidth=.9,e.beginPath(),e.ellipse(0,-6.2,2.7,6.8,0,0,Math.PI*2),e.fill(),e.stroke(),e.fillStyle="#f9a8d4",e.beginPath(),e.ellipse(0,-6,1.35,4.4,0,0,Math.PI*2),e.fill(),e.restore();let o=e.createLinearGradient(0,-18,0,-1);o.addColorStop(0,"#ffffff"),o.addColorStop(.65,"#fdf2f8"),o.addColorStop(1,"#fbcfe8"),e.fillStyle=o,e.beginPath(),e.ellipse(0,-9.6,9.6,8.6,0,0,Math.PI*2),e.fill(),e.strokeStyle="rgba(236, 72, 153, 0.24)",e.lineWidth=.9,e.stroke(),e.fillStyle="rgba(244, 114, 182, 0.34)",e.beginPath(),e.ellipse(-5.8,-8.5,2,1.2,0,0,Math.PI*2),e.ellipse(5.8,-8.5,2,1.2,0,0,Math.PI*2),e.fill(),this.drawEyes(e,s,t,n,-10.8),e.fillStyle="#ec4899",e.beginPath(),e.arc(0,-8.6,1.05,0,Math.PI*2),e.fill(),e.strokeStyle="#db2777",e.lineWidth=.95,e.beginPath(),e.arc(-1,-7.4,1.05,0,Math.PI*.9),e.stroke(),e.beginPath(),e.arc(1,-7.4,1.05,Math.PI*.1,Math.PI),e.stroke()}};function Ki(a){return`<div class="cv-pop-switch">${[{id:"context",label:"\u4E0A\u4E0B\u6587"},{id:"speed",label:"\u901F\u5EA6"},{id:"usage",label:"\u7528\u91CF"},{id:"task",label:"\u4EFB\u52A1"}].map(i=>`<button type="button" class="cv-pop-sw-btn${i.id===a?" is-active":""}" data-pop-switch="${i.id}">${i.label}</button>`).join("")}</div>`}var kt=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function ne(a){return String(a).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function q(a){let e=Math.abs(a),i=a<0?"-":"";return e>=1e9?`${i}${(e/1e9).toFixed(2)}B`:e>=1e6?`${i}${(e/1e6).toFixed(2)}M`:e>=1e3?`${i}${(e/1e3).toFixed(1)}K`:`${i}${Math.round(e)}`}function ut(a,e=!1){return!Number.isFinite(a)||a<=0?"$0.000":e?a<.001?`$${a.toFixed(4)}`:`$${a.toFixed(3)}`:a<.01?`$${a.toFixed(4)}`:`$${a.toFixed(2)}`}function Vi(a){if(!a||a<=0)return"\u2014";if(a<1e3)return`${Math.round(a)}ms`;let e=a/1e3;return e<10?`\u2248${e.toFixed(1)} \u79D2`:`\u2248${Math.round(e)} \u79D2`}function St(a){return!a||a<=0?"\u2014":a<1e3?`${Math.round(a)}ms`:`${(a/1e3).toFixed(1)}s`}function Gt(a){if(!a||a<=0)return"\u2014";let e=new Date(a),i=new Date,s=String(e.getHours()).padStart(2,"0"),t=String(e.getMinutes()).padStart(2,"0"),n=String(e.getSeconds()).padStart(2,"0");if(e.getFullYear()===i.getFullYear()&&e.getMonth()===i.getMonth()&&e.getDate()===i.getDate())return`${s}:${t}:${n}`;let o=String(e.getMonth()+1).padStart(2,"0"),r=String(e.getDate()).padStart(2,"0");return`${o}-${r} ${s}:${t}`}function qs(a){return!a||a==="Unknown"?"\u2014":a.replace(/^models\//i,"").trim()}function tr(a){if(a<6e4)return`${Math.max(1,Math.round(a/1e3))}\u79D2`;let e=Math.round(a/6e4);if(e<60)return`${e}\u5206\u949F`;let i=Math.floor(e/60),s=e%60;if(i<24)return s>0?`${i}\u5C0F\u65F6${s}\u5206`:`${i}\u5C0F\u65F6`;let t=Math.floor(i/24),n=i%24;return n>0?`${t}\u5929${n}\u5C0F\u65F6`:`${t}\u5929`}function ir(a,e){let i=new Date(a),s=new Date(e),t=l=>String(l).padStart(2,"0");return i.getFullYear()===s.getFullYear()&&i.getMonth()===s.getMonth()&&i.getDate()===s.getDate()?`${t(i.getHours())}:${t(i.getMinutes())} ~ ${t(s.getHours())}:${t(s.getMinutes())}`:`${i.getMonth()+1}/${i.getDate()} ${t(i.getHours())}:${t(i.getMinutes())} ~ ${s.getMonth()+1}/${s.getDate()} ${t(s.getHours())}:${t(s.getMinutes())}`}function sr(a,e,i){let s=a?.recentTurns??[];if(s.length===0)return'<div class="cv-empty">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u8F6E\u6B21\u8BB0\u5F55\u540E\u81EA\u52A8\u7ED8\u5236\u4E0A\u4E0B\u6587\u53D8\u5316\u66F2\u7EBF</div>';let t=s[s.length-1],n=a?.contextEstimatedAfterCompaction&&a.contextUsedTokens>0&&a.contextUsedTokens<t.usedTokens?[...s,{idx:t.idx+1,timestampMs:a.lastCompactionTimestampMs??Date.now(),usedTokens:a.contextUsedTokens,deltaTokens:a.contextUsedTokens-t.usedTokens,inputTokens:0,cacheReadTokens:0,outputTokens:0,thinkingTokens:0,cacheHitRate:0,costUsd:0,tps:null,ttftMs:null,streamingMs:null,durationMs:null,modelName:a.modelName,status:"ok"}]:s,l=510,o=114,r=36,c=12,d=12,h=16,u=l-r-c,g=o-d-h,p=d+g,m=i?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",f=i?"#7c8496":"#94a3b8",v=a?.contextMaxTokens??0,y=n[n.length-1],b=`${y.deltaTokens>=0?"+":""}${q(y.deltaTokens)}`;if(e==="delta"){let J=n.map(ce=>ce.deltaTokens),Q=Math.max(1e3,...J,0),F=Math.min(0,...J),le=F<0,he=Math.max(1e3,Q-F),ae=le?d+Q/he*g:p,V=n.map((ce,xe)=>{let ve=n.length===1?r+u*.5:r+xe/(n.length-1)*u,Be=d+(Q-ce.deltaTokens)/he*g;return{x:ve,y:Be,t:ce}}),Me=V.map((ce,xe)=>`${xe===0?"M":"L"} ${ce.x.toFixed(1)} ${ce.y.toFixed(1)}`).join(" "),Ce=`${Me} L ${V[V.length-1].x.toFixed(1)} ${ae.toFixed(1)} L ${V[0].x.toFixed(1)} ${ae.toFixed(1)} Z`,Oe=V.map(({x:ce,y:xe,t:ve},Be)=>{let st=Be===V.length-1,Le=ve.deltaTokens<0,ot=Le?"#10b981":ve.deltaTokens>=25e3?"#f59e0b":"#38bdf8",gt=v>0?Number((ve.usedTokens/v*100).toFixed(1)):0,Ye=`data-pt-idx="${ve.idx}" data-pt-used="${ne(q(ve.usedTokens))}" data-pt-pct="${gt}" data-pt-delta="${ne(`${ve.deltaTokens>=0?"+":""}${q(ve.deltaTokens)}`)}" data-pt-drop="${Le?"1":"0"}" data-pt-clock="${ne(Gt(ve.timestampMs))}" data-pt-tps="${ve.tps?`${ve.tps} tok/s`:""}" data-pt-x="${ce.toFixed(1)}" data-pt-y="${xe.toFixed(1)}"`;return st?`<circle cx="${ce.toFixed(1)}" cy="${xe.toFixed(1)}" r="5.8" fill="${ot}" opacity="0.22" /><circle class="cv-ctx-hit cv-dot-pt" cx="${ce.toFixed(1)}" cy="${xe.toFixed(1)}" r="3.3" fill="${ot}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1.4" ${Ye} />`:`<circle class="cv-ctx-hit cv-dot-pt" cx="${ce.toFixed(1)}" cy="${xe.toFixed(1)}" r="${Le?"3.1":"2.4"}" fill="${ot}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1" ${Ye} />`}).join("");return`
      <div class="cv-speed-chart-wrap" data-ctx-interactive="1" data-vb-w="${l}" data-vb-h="${o}">
        <svg class="cv-svg-chart" style="height:${o}px;" viewBox="0 0 ${l} ${o}">
          <defs>
            <linearGradient id="cvCtxDeltaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="${i?"0.28":"0.22"}" />
              <stop offset="100%" stop-color="#10b981" stop-opacity="${i?"0.18":"0.14"}" />
            </linearGradient>
          </defs>
          <line x1="${r}" y1="${d}" x2="${l-c}" y2="${d}" stroke="${m}" stroke-width="1" />
          <line x1="${r}" y1="${p}" x2="${l-c}" y2="${p}" stroke="${m}" stroke-width="1" />
          <line x1="${r}" y1="${ae.toFixed(1)}" x2="${l-c}" y2="${ae.toFixed(1)}" stroke="${i?"rgba(148,163,184,0.34)":"rgba(100,116,139,0.34)"}" stroke-width="1" stroke-dasharray="3 3" />
          <line class="cv-crosshair" x1="0" y1="${d}" x2="0" y2="${p}" stroke="${i?"rgba(148,187,255,0.45)":"rgba(59,130,246,0.42)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <text x="${r-5}" y="${d+3}" text-anchor="end" fill="${f}" font-size="8">+${q(Q)}</text>
          <text x="${r-5}" y="${ae+3}" text-anchor="end" fill="${f}" font-size="8">0</text>
          ${le?`<text x="${r-5}" y="${p+2}" text-anchor="end" fill="#10b981" font-size="8">-${q(Math.abs(F))}</text>`:""}
          ${n.length>1?`<path d="${Ce}" fill="url(#cvCtxDeltaGrad)" />`:""}
          ${n.length>1?`<path d="${Me}" fill="none" stroke="${i?"#38bdf8":"#0284c7"}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />`:""}
          ${Oe}
          <text x="${r}" y="${o-3}" fill="${f}" font-size="8">#${n[0].idx}</text>
          <text x="${l-c}" y="${o-3}" text-anchor="end" fill="${f}" font-size="8">#${y.idx}</text>
        </svg>
        <div class="cv-speed-tip" style="display:none;"></div>
      </div>
      <div class="cv-chart-foot">
        <span>\u8FD1 ${n.length} \u8F6E\u5355\u8F6E\u51C0\u589E\u91CF \xB7 \u7EFF\u70B9\u8868\u793A\u538B\u7F29\u91CA\u653E</span>
        <span>\u6700\u65B0 #${y.idx}\uFF1A${q(y.usedTokens)}\uFF08\u672C\u8F6E ${b}\uFF09</span>
      </div>
    `}let M=n.map(J=>J.usedTokens),k=Math.max(1e3,...M),P=v>0?v*.8:0,B=v>0&&k>=v*.55?Math.max(v,k*1.04):Math.max(k*1.18,v>0?Math.min(v,k*1.32):k*1.18),I=n.map((J,Q)=>{let F=n.length===1?r+u*.5:r+Q/(n.length-1)*u,le=d+g-Math.min(1,J.usedTokens/B)*g;return{x:F,y:le,t:J}}),W=`M ${I[0].x.toFixed(1)} ${I[0].y.toFixed(1)}`;for(let J=0;J<I.length-1;J++){let Q=I[J],F=I[J+1];if(F.t.deltaTokens<=-12e3||Math.abs(F.y-Q.y)>g*.35)W+=` L ${F.x.toFixed(1)} ${F.y.toFixed(1)}`;else{let he=((Q.x+F.x)*.5).toFixed(1);W+=` C ${he} ${Q.y.toFixed(1)}, ${he} ${F.y.toFixed(1)}, ${F.x.toFixed(1)} ${F.y.toFixed(1)}`}}let ee=`${W} L ${I[I.length-1].x.toFixed(1)} ${p.toFixed(1)} L ${I[0].x.toFixed(1)} ${p.toFixed(1)} Z`,L=P>0&&P<=B,N=L?d+g-P/B*g:0,E=I.map(({x:J,y:Q,t:F},le)=>{let he=le===I.length-1,ae=F.deltaTokens<=-12e3,V=v>0?Number((F.usedTokens/v*100).toFixed(1)):0,Me=ae?"#10b981":V>=80?"#f43f5e":V>=60?"#f59e0b":"#38bdf8",Ce=`data-pt-idx="${F.idx}" data-pt-used="${ne(q(F.usedTokens))}" data-pt-pct="${V}" data-pt-delta="${ne(`${F.deltaTokens>=0?"+":""}${q(F.deltaTokens)}`)}" data-pt-drop="${ae?"1":"0"}" data-pt-clock="${ne(Gt(F.timestampMs))}" data-pt-tps="${F.tps?`${F.tps} tok/s`:""}" data-pt-x="${J.toFixed(1)}" data-pt-y="${Q.toFixed(1)}"`;return he?`<circle cx="${J.toFixed(1)}" cy="${Q.toFixed(1)}" r="6" fill="${Me}" opacity="0.22" /><circle class="cv-ctx-hit cv-dot-pt" cx="${J.toFixed(1)}" cy="${Q.toFixed(1)}" r="3.4" fill="${Me}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1.5" ${Ce} />`:`<circle class="cv-ctx-hit cv-dot-pt" cx="${J.toFixed(1)}" cy="${Q.toFixed(1)}" r="${ae?"3.1":"2.3"}" fill="${Me}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1" ${Ce} />`}).join(""),A=I[I.length-1],H=Math.min(l-c-2,Math.max(r+30,A.x)),K=Math.max(d+8,A.y-8);return`
    <div class="cv-speed-chart-wrap" data-ctx-interactive="1" data-vb-w="${l}" data-vb-h="${o}">
      <svg class="cv-svg-chart" style="height:${o}px;" viewBox="0 0 ${l} ${o}">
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
        <line x1="${r}" y1="${d}" x2="${l-c}" y2="${d}" stroke="${m}" stroke-width="1" />
        <line x1="${r}" y1="${(d+g*.5).toFixed(1)}" x2="${l-c}" y2="${(d+g*.5).toFixed(1)}" stroke="${m}" stroke-width="1" />
        <line x1="${r}" y1="${p}" x2="${l-c}" y2="${p}" stroke="${m}" stroke-width="1" />
        ${L?`<line x1="${r}" y1="${N.toFixed(1)}" x2="${l-c}" y2="${N.toFixed(1)}" stroke="rgba(244,63,94,0.45)" stroke-width="1" stroke-dasharray="3 3" /><text x="${r-5}" y="${(N+3).toFixed(1)}" text-anchor="end" fill="${i?"#fda4af":"#e11d48"}" font-size="8">80%</text>`:""}
        <line class="cv-crosshair" x1="0" y1="${d}" x2="0" y2="${p}" stroke="${i?"rgba(148,187,255,0.45)":"rgba(59,130,246,0.42)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
        <text x="${r-5}" y="${d+3}" text-anchor="end" fill="${f}" font-size="8">${q(B)}</text>
        <text x="${r-5}" y="${p+2}" text-anchor="end" fill="${f}" font-size="8">0</text>
        ${n.length>1?`<path d="${ee}" fill="url(#cvCtxAreaGrad)" />`:""}
        ${n.length>1?`<path d="${W}" fill="none" stroke="url(#cvCtxLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
        ${E}
        <text x="${H.toFixed(1)}" y="${K.toFixed(1)}" text-anchor="end" fill="${i?"#7dd3fc":"#0369a1"}" font-size="8.5" font-weight="700">${q(y.usedTokens)}</text>
        <text x="${r}" y="${o-3}" fill="${f}" font-size="8">#${n[0].idx}</text>
        <text x="${l-c}" y="${o-3}" text-anchor="end" fill="${f}" font-size="8">#${y.idx}</text>
      </svg>
      <div class="cv-speed-tip" style="display:none;"></div>
    </div>
    <div class="cv-chart-foot">
      <span>\u60AC\u505C\u66F2\u7EBF\u67E5\u770B\u5404\u8F6E\u8D70\u52BF \xB7 \u5CF0\u503C ${q(k)}</span>
      <span>\u6700\u65B0 #${y.idx}\uFF1A${q(y.usedTokens)}\uFF08\u672C\u8F6E ${b}\uFF09</span>
    </div>
  `}function or(a,e,i){let s=(a?.recentTurns??[]).filter(N=>N.tps!==null&&N.tps>0);if(s.length===0)return'<div class="cv-empty">\u7B49\u5F85\u6D41\u5F0F\u751F\u6210\u5B8C\u6210\u540E\u663E\u793A\u5404\u8F6E\u541E\u5410\u8D8B\u52BF</div>';let t=510,n=92,l=32,o=12,r=12,c=16,d=t-l-o,h=n-r-c,u=s.map(N=>N.tps),g=Math.max(10,...u),p=Math.min(...u),m=Math.round(u.reduce((N,E)=>N+E,0)/u.length),f=Math.max(20,Math.ceil(g*1.14/10)*10),v=i?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",y=i?"#7c8496":"#94a3b8";if(e==="bar"){let E=Math.max(8,Math.min(22,Math.floor((d-4*(s.length-1))/s.length))),A=s.length*E+(s.length-1)*4,H=l+Math.max(0,d-A),K=s.map((Q,F)=>{let le=Math.max(4,Math.round(Q.tps/f*h)),he=H+F*(E+4),ae=he+E*.5,V=r+h-le,Me=Q.tps>=95?"#22c55e":Q.tps>=50?"#f59e0b":"#f97316";return`<rect class="cv-speed-hit cv-bar-rect" x="${he.toFixed(1)}" y="${V.toFixed(1)}" width="${E}" height="${le}" rx="2.8" fill="${Me}" opacity="${F===s.length-1?"1":"0.78"}" data-pt-idx="${Q.idx}" data-pt-tps="${Q.tps}" data-pt-ttft="${ne(St(Q.ttftMs))}" data-pt-dur="${ne(Vi(Q.durationMs??Q.streamingMs))}" data-pt-out="${ne(q(Q.outputTokens))}" data-pt-clock="${ne(Gt(Q.timestampMs))}" data-pt-x="${ae.toFixed(1)}" data-pt-y="${V.toFixed(1)}" />`}).join(""),J=r+h-m/f*h;return`
      <div class="cv-speed-chart-wrap" data-speed-interactive="1" data-vb-w="${t}" data-vb-h="${n}">
        <svg class="cv-svg-chart" style="height:${n}px;" viewBox="0 0 ${t} ${n}">
          <line x1="${l}" y1="${r}" x2="${t-o}" y2="${r}" stroke="${v}" stroke-width="1" />
          <line x1="${l}" y1="${r+h}" x2="${t-o}" y2="${r+h}" stroke="${v}" stroke-width="1" />
          <line x1="${l}" y1="${J.toFixed(1)}" x2="${t-o}" y2="${J.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 3" />
          <line class="cv-crosshair" x1="0" y1="${r}" x2="0" y2="${r+h}" stroke="${i?"rgba(148,187,255,0.42)":"rgba(59,130,246,0.38)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <text x="${l-5}" y="${r+3}" text-anchor="end" fill="${y}" font-size="8.5">${f}</text>
          <text x="${l-5}" y="${J+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${m}</text>
          <text x="${l-5}" y="${r+h+2}" text-anchor="end" fill="${y}" font-size="8.5">0</text>
          ${K}
        </svg>
        <div class="cv-speed-tip" style="display:none;"></div>
      </div>
      <div class="cv-chart-foot">
        <span>\u60AC\u505C\u67F1\u4F53\u67E5\u770B\u5404\u8F6E\u901F\u7387 \xB7 \u5747\u503C ${m} tok/s</span>
        <span>\u8C37\u503C ${p} / \u5CF0\u503C ${g} tok/s</span>
      </div>
    `}let b=s.map((N,E)=>{let A=s.length===1?l+d*.5:l+E/(s.length-1)*d,H=r+h-N.tps/f*h;return{x:A,y:H,p:N}}),M=`M ${b[0].x.toFixed(1)} ${b[0].y.toFixed(1)}`;for(let N=0;N<b.length-1;N++){let E=b[Math.max(0,N-1)],A=b[N],H=b[N+1],K=b[Math.min(b.length-1,N+2)],J=A.x+(H.x-E.x)/6,Q=Math.max(r,Math.min(r+h,A.y+(H.y-E.y)/6)),F=H.x-(K.x-A.x)/6,le=Math.max(r,Math.min(r+h,H.y-(K.y-A.y)/6));M+=` C ${J.toFixed(1)} ${Q.toFixed(1)}, ${F.toFixed(1)} ${le.toFixed(1)}, ${H.x.toFixed(1)} ${H.y.toFixed(1)}`}let k=r+h,P=`${M} L ${b[b.length-1].x.toFixed(1)} ${k.toFixed(1)} L ${b[0].x.toFixed(1)} ${k.toFixed(1)} Z`,B=r+h-m/f*h,I=b.map(({x:N,y:E,p:A},H)=>{let K=H===b.length-1,J=A.tps>=95?"#22c55e":A.tps>=50?"#f59e0b":"#f97316",Q=`data-pt-idx="${A.idx}" data-pt-tps="${A.tps}" data-pt-ttft="${ne(St(A.ttftMs))}" data-pt-dur="${ne(Vi(A.durationMs??A.streamingMs))}" data-pt-out="${ne(q(A.outputTokens))}" data-pt-clock="${ne(Gt(A.timestampMs))}" data-pt-x="${N.toFixed(1)}" data-pt-y="${E.toFixed(1)}"`;return K?`<circle cx="${N.toFixed(1)}" cy="${E.toFixed(1)}" r="6" fill="${J}" opacity="0.22" /><circle class="cv-speed-hit cv-dot-pt" cx="${N.toFixed(1)}" cy="${E.toFixed(1)}" r="3.4" fill="${J}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1.5" ${Q} />`:`<circle class="cv-speed-hit cv-dot-pt" cx="${N.toFixed(1)}" cy="${E.toFixed(1)}" r="2.6" fill="${J}" stroke="${i?"#12141b":"#ffffff"}" stroke-width="1" ${Q} />`}).join(""),W=b[b.length-1],ee=Math.min(t-o-4,Math.max(l+26,W.x)),L=Math.max(r+9,W.y-8);return`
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
        <line x1="${l}" y1="${r}" x2="${t-o}" y2="${r}" stroke="${v}" stroke-width="1" />
        <line x1="${l}" y1="${r+h*.5}" x2="${t-o}" y2="${r+h*.5}" stroke="${v}" stroke-width="1" />
        <line x1="${l}" y1="${k}" x2="${t-o}" y2="${k}" stroke="${v}" stroke-width="1" />
        <line x1="${l}" y1="${B.toFixed(1)}" x2="${t-o}" y2="${B.toFixed(1)}" stroke="rgba(251,191,36,0.52)" stroke-width="1" stroke-dasharray="3 3" />
        <line class="cv-crosshair" x1="0" y1="${r}" x2="0" y2="${k}" stroke="${i?"rgba(148,187,255,0.45)":"rgba(59,130,246,0.42)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
        <text x="${l-5}" y="${r+3}" text-anchor="end" fill="${y}" font-size="8.5">${f}</text>
        <text x="${l-5}" y="${B+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${m}</text>
        <text x="${l-5}" y="${k+2}" text-anchor="end" fill="${y}" font-size="8.5">0</text>
        ${s.length>1?`<path d="${P}" fill="url(#cvSpeedAreaGrad)" />`:""}
        ${s.length>1?`<path d="${M}" fill="none" stroke="url(#cvSpeedLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
        ${I}
        <text x="${ee.toFixed(1)}" y="${L.toFixed(1)}" text-anchor="end" fill="${i?"#fde68a":"#b45309"}" font-size="8.5" font-weight="700">${W.p.tps} t/s</text>
        <text x="${l}" y="${n-3}" fill="${y}" font-size="8">#${s[0].idx}</text>
        <text x="${t-o}" y="${n-3}" text-anchor="end" fill="${y}" font-size="8">#${s[s.length-1].idx}</text>
      </svg>
      <div class="cv-speed-tip" style="display:none;"></div>
    </div>
    <div class="cv-chart-foot">
      <span>\u79FB\u52A8\u9F20\u6807\u60AC\u6D6E\u8FFD\u8E2A\u5404\u8F6E\u901F\u7387 \xB7 \u5747\u503C ${m} tok/s</span>
      <span>\u8C37\u503C ${p} / \u5CF0\u503C ${g} tok/s</span>
    </div>
  `}function ar(a,e,i,s="host"){let t=s!=="host"?vs(s).popover:void 0,n=t?.heatEmptyBg??(i?"#23283a":"#e5eaf2"),l=t?.heatEmptyBorder??(i?"rgba(148, 163, 184, 0.20)":"rgba(100, 116, 139, 0.24)"),o=i?"rgba(255, 255, 255, 0.10)":"rgba(79, 70, 229, 0.16)",r=i?[n,"#312e81","#4338ca","#6366f1","#818cf8"]:[n,"#c7d2fe","#a5b4fc","#7c8cf8","#4f46e5"],c=a.filter(U=>typeof U.timestampMs=="number"&&U.timestampMs>0);if(c.length===0)return{html:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u65E0\u5E26\u65F6\u95F4\u6233\u7684\u8BF7\u6C42\u8BB0\u5F55</div>',rangeLabel:"\u5F53\u524D\u4F1A\u8BDD",spanText:"",unitText:""};let d=c.map(U=>U.timestampMs),h=Math.min(...d),u=Math.max(...d),g=Math.max(1e3,u-h),p=U=>String(U).padStart(2,"0"),m=U=>{let j=new Date(U);return`${p(j.getHours())}:${p(j.getMinutes())}`},f=(U,j)=>{let pe=new Date(U),Ee=new Date(j);return`${p(pe.getHours())}:${p(pe.getMinutes())}:${p(pe.getSeconds())}-${p(Ee.getMinutes())}:${p(Ee.getSeconds())}`},v=(U,j)=>{let pe=new Date(U),Ee=new Date(j);return`${pe.getMonth()+1}/${pe.getDate()} ${p(pe.getHours())}:${p(pe.getMinutes())}-${p(Ee.getHours())}:${p(Ee.getMinutes())}`},y=[{colStepMs:1e4,rows:5,unitText:"2\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+4s"},{row:4,text:"+8s"}],formatColAxis:m,formatSlotRange:f},{colStepMs:3e4,rows:5,unitText:"6\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+12s"},{row:4,text:"+24s"}],formatColAxis:m,formatSlotRange:f},{colStepMs:6e4,rows:4,unitText:"15\u79D2/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":30"},{row:3,text:":45"}],formatColAxis:m,formatSlotRange:f},{colStepMs:2*6e4,rows:4,unitText:"30\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+1\u5206"},{row:3,text:"+90s"}],formatColAxis:m,formatSlotRange:f},{colStepMs:5*6e4,rows:5,unitText:"1\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+2\u5206"},{row:4,text:"+4\u5206"}],formatColAxis:m,formatSlotRange:v},{colStepMs:10*6e4,rows:5,unitText:"2\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+4\u5206"},{row:4,text:"+8\u5206"}],formatColAxis:m,formatSlotRange:v},{colStepMs:15*6e4,rows:5,unitText:"3\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+6\u5206"},{row:4,text:"+12\u5206"}],formatColAxis:m,formatSlotRange:v},{colStepMs:30*6e4,rows:6,unitText:"5\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+10\u5206"},{row:4,text:"+20\u5206"}],formatColAxis:m,formatSlotRange:v},{colStepMs:60*6e4,rows:6,unitText:"10\u5206\u949F/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":20"},{row:4,text:":40"}],formatColAxis:U=>{let j=new Date(U);return`${j.getMonth()+1}/${j.getDate()} ${p(j.getHours())}\u65F6`},formatSlotRange:v},{colStepMs:120*6e4,rows:4,unitText:"30\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+1\u65F6"},{row:3,text:"+90\u5206"}],formatColAxis:U=>{let j=new Date(U);return`${j.getMonth()+1}/${j.getDate()} ${p(j.getHours())}\u65F6`},formatSlotRange:v},{colStepMs:360*6e4,rows:6,unitText:"1\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"+0\u65F6"},{row:2,text:"+2\u65F6"},{row:4,text:"+4\u65F6"}],formatColAxis:U=>{let j=new Date(U);return`${j.getMonth()+1}/${j.getDate()} ${p(j.getHours())}\u65F6`},formatSlotRange:v},{colStepMs:864e5,rows:6,unitText:"4\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"00\u65F6"},{row:2,text:"08\u65F6"},{row:4,text:"16\u65F6"}],formatColAxis:U=>{let j=new Date(U);return`${j.getMonth()+1}/${j.getDate()}`},formatSlotRange:v}],b=38,M=(U,j)=>{if(j===864e5){let pe=new Date(U);return pe.setHours(0,0,0,0),pe.getTime()}return Math.floor(U/j)*j},k=y[y.length-1];for(let U of y){let j=M(h,U.colStepMs);if(Math.floor((u-j)/U.colStepMs)+1<=b){k=U;break}}let{colStepMs:P,rows:B,unitText:I,rowLabels:W,formatColAxis:ee,formatSlotRange:L}=k,N=P/B,E=M(h,P),A=Math.floor((u-E)/P)+1;A>b&&(E=E+(A-b)*P,A=b);let H=Array.from({length:A*B},(U,j)=>{let pe=Math.floor(j/B),Ee=j%B,_e=E+pe*P+Ee*N;return{startMs:_e,endMs:_e+N,tokens:0,requests:0,costUsd:0}});for(let U of c){let pe=U.timestampMs-E;if(pe<0)continue;let Ee=Math.floor(pe/P);if(Ee<0||Ee>=A)continue;let _e=Math.min(B-1,Math.floor((pe-Ee*P)/N)),Xe=H[Ee*B+_e];Xe&&(Xe.requests+=1,Xe.tokens+=U.inputTokens+U.cacheReadTokens+U.outputTokens,Xe.costUsd+=U.costUsd)}let K=U=>e==="requests"?U.requests:e==="cost"?U.costUsd:U.tokens,J=H.filter(U=>U.requests>0),Q=J.length>0?Math.max(...J.map(K),1e-4):1,F=30,le=3,he=524,V=(he-F-2-le*Math.max(0,A-1))/Math.max(1,A),Me=Math.max(9.5,Math.min(12.5,V*.68)),Ce=V+le,Oe=Me+le,ce=14,xe=ce+B*Oe+1,ve=i?"#7c8496":"#94a3b8",Be=P>=36e5?6:8,st=Math.max(2,Math.ceil(A/Be)),Le=[],ot="",gt=-99;for(let U=0;U<A;U++){let j=U===A-1;if(U%st!==0&&!j||j&&U-gt<Math.max(2,Math.floor(st*.55)))continue;let pe=ee(E+U*P);if(pe===ot&&!j)continue;ot=pe,gt=U;let Ee=j?F+A*Ce-le:F+U*Ce,_e=j?"end":"start";Le.push(`<text x="${Ee.toFixed(1)}" y="10.5" text-anchor="${_e}" fill="${ve}" font-size="8.5">${pe}</text>`)}let Ye=W.map(U=>`<text x="0" y="${(ce+U.row*Oe+Me-2).toFixed(1)}" fill="${ve}" font-size="8.5">${U.text}</text>`).join(""),at=[];for(let U=0;U<A;U++)for(let j=0;j<B;j++){let pe=H[U*B+j],Ee=K(pe),_e=0;if(Ee>0){let ze=Ee/Q;_e=ze>.72?4:ze>.44?3:ze>.18?2:1}let Xe=F+U*Ce,_t=ce+j*Oe,Ut=pe.requests>0?`${L(pe.startMs,pe.endMs)} \xB7 ${pe.requests} \u6B21\u8BF7\u6C42 \xB7 Token ${q(pe.tokens)} \xB7 \u4F30 ${ut(pe.costUsd,!0)}`:`${L(pe.startMs,pe.endMs)} \xB7 \u65E0\u8BF7\u6C42`,$t=_e===0,Ct=$t?.4:0,Et=(Xe+Ct).toFixed(1),se=(_t+Ct).toFixed(1),ue=Math.max(1,V-Ct*2).toFixed(1),we=Math.max(1,Me-Ct*2).toFixed(1),Ve=$t?l:o,ge=$t?"0.8":"0.5";at.push(`<rect x="${Et}" y="${se}" width="${ue}" height="${we}" rx="3" fill="${r[_e]}" stroke="${Ve}" stroke-width="${ge}" vector-effect="non-scaling-stroke"><title>${ne(Ut)}</title></rect>`)}let nt=r.map((U,j)=>`<span class="cv-hm-sq${j===0?" is-empty":""}" style="background:${U};${j===0?`border:1px solid ${l};`:""}"></span>`).join(""),rt=ir(h,u),lt=tr(g);return{html:`
    <div class="cv-hm-wrap">
      <svg class="cv-hm-svg" style="width:100%;max-width:100%;" viewBox="0 0 ${he} ${xe.toFixed(0)}" preserveAspectRatio="none">
        ${Le.join("")}
        ${Ye}
        ${at.join("")}
      </svg>
    </div>
    <div class="cv-hm-legend">
      <span class="cv-lbl">\u6D3B\u8DC3 ${J.length} \u4E2A\u65F6\u6BB5 \xB7 \u6301\u7EED ${lt}\uFF08${I}\uFF09</span>
      <span class="cv-hm-scale"><span>\u5C11</span>${nt}<span>\u591A</span></span>
    </div>
  `,rangeLabel:rt,spanText:lt,unitText:I}}function nr(a){let e=a.session,i=e?.contextUsedTokens??0,s=e?.contextMaxTokens??0,t=e?.contextUsagePercent??0,n=Math.max(0,s-i),l=e?.totalInputTokens??0,o=e?.totalCacheReadTokens??0,r=e?.totalOutputTokens??0,c=l+o+r,d=e?.recentTurns??[],h=d.length>0?d[d.length-1]:null,u=e?.categories??[],g=u.reduce((E,A)=>E+A.tokens,0)||i||1,p=s>0&&t>=80,m=d.filter(E=>E.deltaTokens>0).map(E=>E.deltaTokens),f=m.length>0?m.reduce((E,A)=>E+A,0)/m.length:0,v=s*.8,y=s<=0?"":i>=v?"\u5DF2\u8D85 80% \u8B66\u6212\u7EBF":f>500?`\u8DDD 80% \u7EA6 ~${Math.max(1,Math.floor((v-i)/f))} \u8F6E`:`\u8DDD 80% \u5C1A\u4F59 ${q(v-i)}`,b=l+o,M=b>0?Math.round(o*.9/b*100):0,k=e&&e.estimatedCostUsd>0&&M>0?e.estimatedCostUsd*(M/Math.max(12,100-M)):0,P=!e||s<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:e.compactingInProgress?{cls:"is-warn",txt:"\u538B\u7F29\u4E2D\u2026"}:t>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:t>=60?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5145\u88D5"},B=u.length>0&&s>0?u.map((E,A)=>`<span class="cv-seg-bar" style="width:${Math.max(.8,Math.min(100,E.tokens/s*100)).toFixed(2)}%;background:${kt[A%kt.length]}" title="${ne(E.label)}: ${q(E.tokens)} (${E.percent}%)"></span>`).join(""):`<span class="cv-seg-bar" style="width:${Math.min(100,t).toFixed(1)}%;background:${t>=80?"#f43f5e":t>=60?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,I=Math.max(1,l+o+r),W=a.subTrack==="comp"?u.length>0?u.map((E,A)=>`<span class="cv-seg-bar" style="width:${Math.max(1.2,E.tokens/g*100).toFixed(2)}%;background:${kt[A%kt.length]}" title="${ne(E.label)}: ${q(E.tokens)}"></span>`).join(""):'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:l,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:o,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:r,col:"#a78bfa"}].filter(E=>E.val>0).map(E=>`<span class="cv-seg-bar" style="width:${(E.val/I*100).toFixed(2)}%;background:${E.col}" title="${E.lbl}: ${q(E.val)}"></span>`).join("")||'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>',ee=a.subTrack==="comp"?u.length>0?u.slice(0,4).map((E,A)=>`<span class="cv-legend-item"><span class="cv-dot" style="background:${kt[A%kt.length]}"></span>${ne(E.label)} ${q(E.tokens)}</span>`).join(""):'<span class="cv-legend-item">\u7B49\u5F85\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u7C7B\u660E\u7EC6</span>':`
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u65B0\u589E ${q(l)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>\u7F13\u8BFB ${q(o)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${q(r)}</span>
      `,L=gi.map(E=>`<button type="button" class="cv-viz-btn${E.id===a.vizStyle?" is-active":""}" data-viz="${E.id}" title="${ne(E.label)}\uFF1A${ne(E.desc)}">${E.short}</button>`).join(""),N=(()=>{if(!e?.lastRequestAtMs)return"";let E=Math.max(0,Math.floor((3e5-(Date.now()-e.lastRequestAtMs))/1e3));if(E>0){let A=Math.floor(E/60),H=E%60,K=`${A}:${String(H).padStart(2,"0")}`;return`<span class="cv-pill is-ok" title="\u63D0\u793A\u7F13\u5B58 5 \u5206\u949F\u4F30\u7B97\u70ED\u7A97\uFF08\u5269\u4F59 ${K}\uFF09">\u70ED\u7A97 ${K}</span>`}return""})();return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${Ki("context")}
        <span class="cv-model-badge" title="${ne(a.modelLabel)}">${ne(a.modelLabel)}</span>
        <span class="cv-pill ${P.cls}">${P.txt}</span>
        ${N}
        ${e&&e.compactionCount>0?`<span class="cv-pill is-warn" title="\u672C\u4F1A\u8BDD\u7D2F\u8BA1\u5DF2\u89E6\u53D1 ${e.compactionCount} \u6B21\u4E0A\u4E0B\u6587\u538B\u7F29">\u538B\u7F29 ${e.compactionCount}</span>`:""}
        ${e?.contextEstimatedAfterCompaction?`<span class="cv-pill is-ok" title="\u5DF2\u4F9D\u636E\u9759\u6001\u57FA\u7840\u4E0A\u4E0B\u6587\u4E0E\u538B\u7F29\u6458\u8981\u957F\u5EA6\u5B9E\u65F6\u66F4\u65B0\uFF08\u91CA\u653E\u7EA6 ${q(e.lastCompactionFreedTokens??0)}\uFF09\uFF0C\u4E0B\u8F6E\u5BF9\u8BDD\u81EA\u52A8\u6821\u51C6">\u5B9E\u65F6\u4F30\u7B97</span>`:""}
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
              <span class="cv-used-big">${s>0?q(i):"--"}</span>
              <span class="cv-limit-sub"> / ${s>0?q(s):"--"}</span>
            </div>
            ${p?'<button type="button" class="cv-compact-btn" data-act="compact" title="\u4E0A\u4E0B\u6587\u5DF2\u8D85\u8FC7 80%\uFF0C\u5B89\u5168\u53D1\u9001 /compact \u538B\u7F29\uFF08\u82E5\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u4E0D\u4F1A\u8986\u76D6\uFF09">\u26A1 \u538B\u7F29</button>':`<span class="cv-eta-hint">${ne(e?.contextEstimatedAfterCompaction&&(e.lastCompactionFreedTokens??0)>0?`\u5DF2\u91CA\u653E ~${q(e.lastCompactionFreedTokens??0)} \xB7 \u4E0B\u8F6E\u6821\u51C6`:y)}</span>`}
          </div>
          <div class="cv-rem-line">
            <span>${s>0?`\u5DF2\u5360 ${t}% \xB7 \u5269\u4F59 ${q(n)}`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA"}</span>
            ${p?`<span class="cv-eta-warn">${ne(y)}</span>`:""}
          </div>
          ${a.compactNotice?`<div class="cv-notice">${ne(a.compactNotice)}</div>`:""}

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
            ${B}
          </div>
          <div class="cv-sub-track" title="\u526F\u8F68\uFF1A\u5185\u90E8\u6784\u6210\u653E\u5927\u81F3 100%">
            ${W}
          </div>
          <div class="cv-legend">${ee}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="\u5207\u6362\u4E0A\u4E0B\u6587\u5360\u6BD4\u6837\u5F0F">${L}</div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u7F13\u5B58\u547D\u4E2D</div>
        <div class="cv-kpi-val is-save">${e?`${e.cacheHitRate}%`:"--"}</div>
        <div class="cv-kpi-sub">\u7F13\u8BFB ${q(o)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u672C\u4F1A\u8BDD\u603B\u8BA1</div>
        <div class="cv-kpi-val">${c>0?q(c):"--"}</div>
        <div class="cv-kpi-sub">\u8F93\u51FA ${q(r)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6D41\u5F0F / \u9996\u5B57</div>
        <div class="cv-kpi-val is-speed">${e?.streamingTps?`${e.streamingTps}`:"--"}</div>
        <div class="cv-kpi-sub">${e?.avgTtftMs?`TTFT ${St(e.avgTtftMs)}`:"tok/s"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u53C2\u8003\u4F30\u7B97</div>
        <div class="cv-kpi-val">${e?ut(e.estimatedCostUsd):"--"}</div>
        <div class="cv-kpi-sub">${k>.005?`\u7F13\u5B58\u7701 ${ut(k)}`:"\u672C\u5730\u6D4B\u7B97"}</div>
      </div>
    </div>

    <div class="cv-card cv-card-grow cv-trend-card">
      <div class="cv-sec-title">
        <span title="\u5C55\u793A\u6BCF\u8F6E\u53D1\u9001\u7ED9\u6A21\u578B\u7684\u4E0A\u4E0B\u6587\u4F53\u79EF\u53D8\u5316\uFF1A\u603B\u91CF=\u7D2F\u8BA1\u4E0A\u4E0B\u6587\u4F53\u79EF\uFF0C\u5355\u8F6E\u589E\u91CF=\u6BCF\u8F6E\u51C0\u589E\u51CF\uFF08\u7EFF\u8272\u8868\u793A\u538B\u7F29\u91CA\u653E\uFF09">\u6BCF\u8F6E\u4E0A\u4E0B\u6587\u53D8\u5316</span>
        <div class="cv-seg">
          <button type="button" class="${a.trendMode==="total"?"is-active":""}" data-trend="total">\u6BCF\u8F6E\u603B\u91CF</button>
          <button type="button" class="${a.trendMode==="delta"?"is-active":""}" data-trend="delta">\u5355\u8F6E\u589E\u91CF</button>
        </div>
      </div>
      ${sr(e,a.trendMode,a.isDark)}
    </div>

    ${h?`
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>\u6700\u65B0\u7B2C ${h.idx} \u8F6E\u8C03\u7528\u660E\u7EC6</span>
          <span>${Gt(h.timestampMs)} \xB7 ${ne(qs(h.modelName!=="Unknown"?h.modelName:a.modelLabel))}</span>
        </div>
        <div class="cv-latest-grid">
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u4E0A\u4E0B\u6587\u589E\u91CF</div>
            <div class="cv-latest-v ${h.deltaTokens<0?"is-down":"is-up"}">${h.deltaTokens>=0?"+":""}${q(h.deltaTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u65B0\u589E / \u7F13\u8BFB</div>
            <div class="cv-latest-v">${q(h.inputTokens)} / ${q(h.cacheReadTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u672C\u8F6E\u4EA7\u51FA</div>
            <div class="cv-latest-v">${q(h.outputTokens)}${h.thinkingTokens>0?` (\u601D${q(h.thinkingTokens)})`:""}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u901F\u7387 / \u8017\u65F6</div>
            <div class="cv-latest-v">${h.tps?`${h.tps} t/s`:"\u2014"} \xB7 ${St(h.durationMs??h.streamingMs)}</div>
          </div>
        </div>
      </div>`:""}
  `}function rr(a){let e=a.session,i=e?.recentTurns??[],s=e?.streamingTps??null,t=e?.peakTps??null,n=e?.avgTtftMs??null,l=e?.totalOutputTokens??0,o=e?.totalThinkingTokens??0,r=Math.max(0,l-o),c=Math.max(1,r+o),d=Math.round(r/c*100),h=100-d,u=i.map(f=>f.durationMs??f.streamingMs).filter(f=>!!(f&&f>0)),g=u.length>0?Math.round(u.reduce((f,v)=>f+v,0)/u.length):null,p=s===null?{cls:"",txt:"\u5F85\u751F\u6210"}:s>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:s>=50?{cls:"is-warn",txt:"\u9AD8\u6548\u7A33\u5065"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"},m=[...i].reverse().slice(0,6);return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${Ki("speed")}
        <span class="cv-model-badge">${ne(a.modelLabel)}</span>
        <span class="cv-pill ${p.cls}">\u26A1 ${p.txt}</span>
      </div>
      <div class="cv-top-acts">
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u901F\u5EA6\u6570\u636E">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    <div class="cv-kpi-2" style="margin-bottom:7px;">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u4F1A\u8BDD\u5E73\u5747\u6D41\u5F0F\u901F\u7387</div>
        <div class="cv-kpi-val is-speed">${s!==null?`${s} tok/s`:"-- tok/s"}</div>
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
        <div class="cv-kpi-val">${St(n)}</div>
        <div class="cv-kpi-sub">TTFT \u54CD\u5E94</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5E73\u5747\u603B\u8017\u65F6</div>
        <div class="cv-kpi-val">${St(g)}</div>
        <div class="cv-kpi-sub">\u7AEF\u5230\u7AEF\u5355\u8F6E</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6DF1\u5EA6\u601D\u8003</div>
        <div class="cv-kpi-val">${o>0?q(o):"--"}</div>
        <div class="cv-kpi-sub">\u5360\u8F93\u51FA ${l>0?`${h}%`:"--"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6709\u6548\u8F6E\u6B21</div>
        <div class="cv-kpi-val">${i.filter(f=>f.tps).length}/${e?.generationCount??0}</div>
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
      ${or(e,a.speedChart,a.isDark)}
      <div class="cv-sub-track" style="height:5px;margin-top:6px;">
        <span class="cv-seg-bar" style="width:${l>0?d:0}%;background:#38bdf8"></span>
        <span class="cv-seg-bar" style="width:${l>0?h:0}%;background:#f59e0b"></span>
      </div>
      <div class="cv-legend">
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u6B63\u6587\u54CD\u5E94 ${q(r)} (${l>0?d:0}%)</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003 ${q(o)} (${l>0?h:0}%)</span>
      </div>
    </div>

    <div class="cv-card cv-card-grow">
      <div class="cv-sec-title">
        <span>\u9010\u8F6E\u6027\u80FD\u660E\u7EC6</span>
        <span>\u6700\u65B0 ${m.length} \u8F6E</span>
      </div>
      ${m.length>0?`<div class="cv-speed-tbl-wrap">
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
                  ${m.map(f=>{let v=f.durationMs??f.streamingMs,y=v?v>=3e4?"slow":v>=1e4?"mid":"fast":"",b=f.tps?f.tps>=95?"fast":f.tps>=50?"mid":"slow":"";return`<tr>
                        <td class="mut">${Gt(f.timestampMs)}</td>
                        <td>#${f.idx}</td>
                        <td class="cv-mod-cell" title="${ne(f.modelName)}">${ne(qs(f.modelName))}</td>
                        <td class="r">${St(f.ttftMs)}</td>
                        <td class="r ${y}">${St(v)}</td>
                        <td class="r ${b}">${f.tps?`${f.tps} t/s`:"\u2014"}</td>
                        <td class="r">${q(f.outputTokens)} / ${f.deltaTokens>=0?"+":""}${q(f.deltaTokens)}</td>
                      </tr>`}).join("")}
                </tbody>
              </table>
            </div>`:'<div class="cv-empty">\u5C1A\u65E0\u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u8BB0\u5F55\u3002</div>'}
    </div>
  `}function lr(a,e){let i=a?.contextUsedTokens??0,s=a?.totalInputTokens??0,t=a?.totalCacheReadTokens??0,n=a?.totalOutputTokens??0,l=a?.totalThinkingTokens??0,o=s+t+n,r=a?.categories??[],c=s+t,d=c>0?Math.round(t*.9/c*100):0,h=a&&a.estimatedCostUsd>0&&d>0?a.estimatedCostUsd*(d/Math.max(12,100-d)):0,u=[{lbl:"\u65B0\u589E\u8F93\u5165",val:s,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:t,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:n,col:"#a78bfa"}],g=Math.max(1,s+t+n),p=30,m=2*Math.PI*p,f=0,v=u.map(y=>{if(y.val<=0)return"";let b=y.val/g,M=b*m,k=-f*m;return f+=b,`<circle cx="38" cy="38" r="${p}" fill="none" stroke="${y.col}" stroke-width="8.5" stroke-dasharray="${M.toFixed(2)} ${(m-M).toFixed(2)}" stroke-dashoffset="${k.toFixed(2)}" transform="rotate(-90 38 38)" />`}).join("");return`
    <div class="cv-session-stack">
      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210</span>
          <span>\u4F30 ${a?ut(a.estimatedCostUsd):"$0.00"}</span>
        </div>
        <div class="cv-donut-wide">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${p}" fill="none" stroke="${e?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="8.5" />
            ${v}
            <text x="38" y="36" text-anchor="middle" fill="${e?"#f1f5f9":"#0f172a"}" font-size="11" font-weight="700">${o>0?q(o):"--"}</text>
            <text x="38" y="47" text-anchor="middle" fill="${e?"#989fae":"#64748b"}" font-size="7.5">\u672C\u4F1A\u8BDD</text>
          </svg>
          <div class="cv-donut-metrics">
            ${u.map(y=>`
              <div class="cv-donut-cell">
                <div class="cv-legend-item"><span class="cv-dot" style="background:${y.col}"></span>${y.lbl}</div>
                <div class="cv-donut-cell-v"><strong>${q(y.val)}</strong> <span class="cv-lbl">(${o>0?Math.round(y.val/g*100):0}%)</span></div>
              </div>`).join("")}
            <div class="cv-donut-cell">
              <div class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003</div>
              <div class="cv-donut-cell-v"><strong>${q(l)}</strong></div>
            </div>
          </div>
        </div>
        ${t>0?`<div class="cv-save-strip">
                <span>\u2726 \u63D0\u793A\u8BCD\u7F13\u5B58\u547D\u4E2D\u7387 ${a?.cacheHitRate??0}%</span>
                <span>\u7701\u7EA6 ${d}% \u8F93\u5165\u8D39${h>.005?`\uFF08\u2248 ${ut(h)}\uFF09`:""}</span>
              </div>`:""}
      </div>

      <div class="cv-card cv-card-grow" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u4E0A\u4E0B\u6587\u89E3\u5256\u53F0 \xB7 \u5206\u7C7B\u6E05\u5355</span>
          <span>${r.length>0?`${r.length} \u7C7B \xB7 ${q(i)}`:"\u6682\u65E0\u660E\u7EC6"}</span>
        </div>
        ${r.length>0?`<div class="cv-cat-list">${r.map((y,b)=>`
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item" style="color:${e?"#e2e8f0":"#1e293b"};">
                      <span class="cv-dot" style="background:${kt[b%kt.length]}"></span>
                      <span>${ne(y.label)}</span>
                    </span>
                    <span><strong>${q(y.tokens)}</strong> <span class="cv-lbl">(${y.percent}%)</span></span>
                  </div>
                  <div class="cv-bar-track">
                    <div class="cv-bar-fill" style="width:${Math.min(100,y.percent)}%;background:${kt[b%kt.length]}"></div>
                  </div>
                  ${y.children&&y.children.length>0?`<div class="cv-chips">${y.children.slice(0,6).map(M=>`<span class="cv-chip">${ne(M.label)} \xB7 ${q(M.tokens)}</span>`).join("")}</div>`:""}
                </div>`).join("")}</div>`:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
      </div>
    </div>
  `}function cr(a,e){let i=a??(e?Date.parse(e):Number.NaN);if(!Number.isFinite(i)||i<=0)return"\u91CD\u7F6E\u65F6\u95F4\u5F85\u540C\u6B65";let s=Date.now(),t=i-s,n=new Date(i),l=m=>String(m).padStart(2,"0"),o=new Date(s),c=n.getFullYear()===o.getFullYear()&&n.getMonth()===o.getMonth()&&n.getDate()===o.getDate()?`${l(n.getHours())}:${l(n.getMinutes())}`:`${n.getMonth()+1}/${n.getDate()} ${l(n.getHours())}:${l(n.getMinutes())}`;if(t<=6e4)return`\u5373\u5C06\u91CD\u7F6E \xB7 ${c}`;let d=Math.floor(t/6e4),h=Math.floor(d/1440),u=Math.floor(d%1440/60),g=d%60,p="";return h>0?p=u>0?`${h}\u5929${u}\u65F6\u540E`:`${h}\u5929\u540E`:u>0?p=g>0?`${u}\u65F6${g}\u5206\u540E`:`${u}\u5C0F\u65F6\u540E`:p=`${g}\u5206\u540E`,`${p} \xB7 ${c}`}function dr(a,e){let i=[];for(let l of a)for(let o of l.buckets??[])i.push({bucket:o,groupName:l.displayName||""});if(i.length===0)return{bucket5h:null,bucket7d:null};let s=(e||"").toLowerCase(),t=l=>{let o=`${l.groupName} ${l.bucket.bucketId} ${l.bucket.displayName}`.toLowerCase();return!!(s.includes("claude")&&o.includes("claude")||s.includes("gemini")&&o.includes("gemini")||s.includes("gpt")&&o.includes("gpt"))},n=l=>{let o=i.filter(d=>l.test(`${d.bucket.window} ${d.bucket.bucketId} ${d.bucket.displayName}`));if(o.length===0)return null;let r=o.filter(t),c=r.length>0?r:o;return c.sort((d,h)=>d.bucket.remainingPercent-h.bucket.remainingPercent),c[0].bucket};return{bucket5h:n(/5h|5\s*hour|five/i),bucket7d:n(/week|7d|7\s*day/i)}}function hr(a,e,i,s){let{bucket5h:t,bucket7d:n}=dr(a,i),l=(o,r,c)=>{if(!c)return`
        <div class="cv-qcard">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${o} <span class="cv-qbadge">${r}</span></span>
            <span class="cv-qcard-pct mut">--%</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:0%"></div></div>
          <div class="cv-qcard-reset">${e==="no_permission"?"\u65E0\u6743\u9650\u8BFB\u53D6":e==="error"?"\u6682\u672A\u8FDE\u63A5":"\u540C\u6B65\u4E2D\u2026"}</div>
        </div>
      `;let d=Math.max(0,Math.min(100,c.remainingPercent)),h=d<=20?"#f43f5e":d<=45?"#f59e0b":s?"#34d399":"#10b981",u=d<=20?"is-danger":d<=45?"is-warn":"is-ok",g=cr(c.resetAtMs,c.resetTime),p=c.pacePercentPerHour!==null&&c.pacePercentPerHour>0?`\u5F53\u524D\u6D88\u8017\u901F\u7387\u7EA6 ${c.pacePercentPerHour.toFixed(1)}%/h`:`${c.displayName||o} \u5269\u4F59 ${d}%`;return`
      <div class="cv-qcard" title="${ne(p)}">
        <div class="cv-qcard-top">
          <span class="cv-qcard-lbl">${o} <span class="cv-qbadge">${r}</span></span>
          <span class="cv-qcard-pct ${u}">${d.toFixed(d%1===0?0:1)}%</span>
        </div>
        <div class="cv-qtrack">
          <div class="cv-qfill" style="width:${d.toFixed(1)}%;background:${h};"></div>
        </div>
        <div class="cv-qcard-reset">\u91CD\u7F6E ${ne(g)}</div>
      </div>
    `};return`
    <div class="cv-quota-2">
      ${l("5 \u5C0F\u65F6\u989D\u5EA6","5h",t)}
      ${l("7 \u5929\u989D\u5EA6","7d",n)}
    </div>
  `}function pr(a){let e=a.session,i=e?.allTurns&&e.allTurns.length>0?e.allTurns:e?.recentTurns??[],s=[...i].reverse(),t=e?.generationCount??i.length,n=e?.totalInputTokens??0,l=e?.totalCacheReadTokens??0,o=e?.totalOutputTokens??0,r=e?.totalThinkingTokens??0,c=n+l+o,d=e?.cacheHitRate??0,h=e?.estimatedCostUsd??0,u=0,g=0,p=0,m=0,f=0,v=0;for(let k of i){let P=k.inputTokens+k.cacheReadTokens+k.outputTokens;k.cacheHitRate>=80?(u+=1,g+=P,p+=k.costUsd):(m+=1,f+=P,v+=k.costUsd)}let y=ar(i,a.heatmapMetric,a.isDark,a.themeMode??"host"),b=a.usageFilter==="high_cache"?s.filter(k=>k.cacheHitRate>=80):a.usageFilter==="low_cache"?s.filter(k=>k.cacheHitRate<80):s,M=b.length>0?b.slice(0,100).map(k=>{let P=k.durationMs??k.streamingMs,B=P?P>=3e4?"slow":P>=1e4?"mid":"fast":"mut",I=k.inputTokens+k.cacheReadTokens,W=`\u7B2C #${k.idx} \u8F6E \xB7 \u65B0\u589E\u8F93\u5165 ${q(k.inputTokens)} + \u7F13\u5B58\u8BFB\u53D6 ${q(k.cacheReadTokens)}`,ee=k.thinkingTokens>0?`\u603B\u8F93\u51FA ${q(k.outputTokens)}\uFF08\u542B\u6DF1\u5EA6\u601D\u8003 ${q(k.thinkingTokens)}\uFF09`:`\u603B\u8F93\u51FA ${q(k.outputTokens)}`,L=(k.status??"ok")==="ok";return`<tr>
              <td class="mut" title="\u7B2C #${k.idx} \u8F6E">${Gt(k.timestampMs)}</td>
              <td class="cv-mod-cell" title="${ne(k.modelName)}">${ne(qs(k.modelName))}</td>
              <td class="r" title="${ne(W)}">${q(I)}</td>
              <td class="r" title="${ne(ee)}">${q(k.outputTokens)}</td>
              <td class="r">${k.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${ut(k.costUsd,!0)}</td>
              <td class="r">${Vi(k.ttftMs)}</td>
              <td class="r ${B}">${Vi(P)}</td>
              <td class="r">${k.tps?`${k.tps} tok/s`:"\u2014"}</td>
              <td class="r"><span class="cv-st ${L?"is-ok":"is-err"}">\u25CF ${L?"\u6210\u529F":"\u5F02\u5E38"}</span></td>
            </tr>`}).join(""):'<tr><td colspan="10" class="cv-empty">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u8BF7\u6C42\u660E\u7EC6\u8BB0\u5F55</td></tr>';return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${Ki("usage")}
        <span class="cv-pill">\u547D\u4E2D ${d}%</span>
        <span class="cv-pill is-ok">\u4F30 ${ut(h)}</span>
      </div>
      <div class="cv-top-acts">
        <div class="cv-seg">
          <button type="button" class="${a.heatmapMetric==="tokens"?"is-active":""}" data-hm="tokens">Token</button>
          <button type="button" class="${a.heatmapMetric==="requests"?"is-active":""}" data-hm="requests">\u8BF7\u6C42</button>
          <button type="button" class="${a.heatmapMetric==="cost"?"is-active":""}" data-hm="cost">\u8D39\u7528</button>
        </div>
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u989D\u5EA6\u4E0E\u7528\u91CF">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    ${hr(a.quotaGroups,a.quotaState,a.modelLabel,a.isDark)}

    <div class="cv-card cv-hm-card" style="padding:6.5px 9px;">
      ${y.html}
    </div>

    <div class="cv-summary-line">
      <span>${t} \u4E2A\u8BF7\u6C42 \xB7 \u65B0\u589E\u8F93\u5165 ${q(n)} \xB7 \u8F93\u51FA ${q(o)}${r>0?`\uFF08\u601D\u8003 ${q(r)}\uFF09`:""} \xB7 \u7F13\u5B58\u8BFB\u53D6 ${q(l)}${e&&e.compactionCount>0?` \xB7 \u538B\u7F29 ${e.compactionCount} \u6B21`:""}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${a.usageFilter==="all"?" is-active":""}" data-ufilter="all">
        <div class="cv-fcard-k">\u5168\u90E8\u8BF7\u6C42</div>
        <div class="cv-fcard-v"><strong>${t}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${q(c)} token \xB7 \u4F30 ${ut(h)}</div>
      </button>
      <button type="button" class="cv-fcard${a.usageFilter==="high_cache"?" is-active":""}" data-ufilter="high_cache">
        <div class="cv-fcard-k">\u9AD8\u7F13\u5B58\u547D\u4E2D (\u226580%)</div>
        <div class="cv-fcard-v"><strong>${u}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${q(g)} token \xB7 \u4F30 ${ut(p)}</div>
      </button>
      <button type="button" class="cv-fcard${a.usageFilter==="low_cache"?" is-active":""}" data-ufilter="low_cache">
        <div class="cv-fcard-k">\u4F4E\u547D\u4E2D / \u51B7\u542F\u52A8 (&lt;80%)</div>
        <div class="cv-fcard-v"><strong>${m}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${q(f)} token \xB7 \u4F30 ${ut(v)}</div>
      </button>
    </div>

    <div class="cv-view-bar">
      <span class="cv-lbl">${a.usageView==="requests"?`\u5F53\u524D\u4F1A\u8BDD ${b.length} \u6761\u8BF7\u6C42\u8BB0\u5F55\uFF08\u60AC\u505C\u8F93\u5165/\u8F93\u51FA\u53EF\u770B\u7F13\u5B58\u4E0E\u601D\u8003\u660E\u7EC6\uFF09`:"\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210\u4E0E\u4E0A\u4E0B\u6587\u5206\u7C7B\u89E3\u5256\u53F0"}</span>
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
          <tbody>${M}</tbody>
        </table>
      </div>`:lr(e,a.isDark)}
  `}function ur(a){let e=Math.max(0,Math.floor(a/1e3)),i=Math.floor(e/60),s=e%60;return`${i}:${String(s).padStart(2,"0")}`}function mr(a){let e=a.taskProgress,i=e?e.phase==="thinking"||e.phase==="running_tool"||e.phase==="waiting_subagent":!1,s=18,t=2*Math.PI*s,n=e?.percent??(e?.phase==="completed"?100:i?62:0),l=t*(1-n/100),o=e?.phase==="error"?"#fb7185":e?.phase==="completed"?"#22c55e":i?"#38bdf8":"#94a3b8",r=!e||e.phase==="idle"?{cls:"",txt:"\u7A7A\u95F2\u5F85\u547D"}:e.phase==="completed"?{cls:"is-ok",txt:"\u672C\u8F6E\u5DF2\u5B8C\u6210"}:e.phase==="error"?{cls:"is-danger",txt:"\u6267\u884C\u5F02\u5E38"}:{cls:"is-warn",txt:"\u6301\u7EED\u8FD0\u884C\u4E2D"},c=e?i?Math.max(e.elapsedMs,Date.now()-e.startedAtMs):e.elapsedMs:0,d=(e?.recentTimeline??[]).map(g=>g.durationMs).filter(g=>typeof g=="number"&&g>0),h=d.length>0?Math.round(d.reduce((g,p)=>g+p,0)/d.length):null,u=!e||e.phase==="idle"?"\u7B49\u5F85\u6307\u4EE4\u89E6\u53D1":e.phase==="completed"?"\u5168\u90E8\u6B65\u9AA4\u5DF2\u6536\u655B":e.phase==="error"?"\u8BF7\u68C0\u67E5\u5F02\u5E38\u56DE\u6267":"\u6301\u7EED\u540C\u6B65\u6700\u65B0\u8FDB\u5EA6";return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${Ki("task")}
        <span class="cv-pill ${r.cls}">${r.txt}</span>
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
            <circle cx="22" cy="22" r="${s}" fill="none" stroke="${a.isDark?"rgba(255,255,255,0.1)":"rgba(15,23,42,0.1)"}" stroke-width="3.6" />
            <circle cx="22" cy="22" r="${s}" fill="none" stroke="${o}" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="${t.toFixed(1)}" stroke-dashoffset="${l.toFixed(1)}" transform="rotate(-90 22 22)" />
          </svg>
          <span class="cv-task-ring-txt">${e.percent!==null?`${e.percent}%`:e.phase==="completed"?"\u2713":i?"\u25CF":"\u2014"}</span>
        </div>
        <div style="min-width:0;flex:1;">
          <div class="cv-task-title">${ne(e.headline)}</div>
          <div class="cv-task-sub">${ne(e.subline||`\u5DE5\u5177\u8C03\u7528 ${e.toolCallCount} \u6B21 \xB7 \u72B6\u6001\u81EA\u52A8\u540C\u6B65`)}</div>
          <div class="cv-task-meta">
            <span>\u6765\u6E90 <strong>${e.source==="steps"?"\u6B65\u9AA4\u6E05\u5355":e.source==="checklist"?"\u4EFB\u52A1\u6587\u4EF6":"\u6267\u884C\u8F68\u8FF9"}</strong></span>
            <span>\xB7</span>
            <span>${u}</span>
          </div>
        </div>
      </div>

      <div class="cv-kpi-4">
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">\u6B65\u9AA4\u8FDB\u5EA6</div>
          <div class="cv-kpi-val is-save">${e.totalSteps>0?`${e.completedSteps}/${e.totalSteps}`:`${n}%`}</div>
          <div class="cv-kpi-sub">${e.totalSteps>0?`\u5B8C\u6210\u7387 ${n}%`:r.txt}</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">\u5DE5\u5177\u8C03\u7528</div>
          <div class="cv-kpi-val">${e.toolCallCount}</div>
          <div class="cv-kpi-sub">\u672C\u8F6E\u7D2F\u8BA1\u64CD\u4F5C</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">\u7D2F\u8BA1\u7528\u65F6</div>
          <div class="cv-kpi-val is-speed"><span data-task-elapsed-start="${i?e.startedAtMs:0}">${ur(c)}</span></div>
          <div class="cv-kpi-sub">${h?`\u6B65\u5747 ${St(h)}`:"\u5B9E\u65F6\u8BA1\u65F6"}</div>
        </div>
        <div class="cv-kpi">
          <div class="cv-kpi-lbl">\u72B6\u6001\u5065\u5EB7</div>
          <div class="cv-kpi-val" style="${e.errorCount>0?`color:${a.isDark?"#fb7185":"#e11d48"};`:""}">${e.errorCount>0?`\u91CD\u8BD5 ${e.errorCount}`:"\u96F6\u5F02\u5E38"}</div>
          <div class="cv-kpi-sub">${e.errorCount>0?"\u5DF2\u81EA\u52A8\u6062\u590D/\u91CD\u8BD5":"\u6267\u884C\u94FE\u8DEF\u5E73\u7A33"}</div>
        </div>
      </div>

      ${e.items.length>0?`<div class="cv-card">
              <div class="cv-sec-title"><span>\u4EFB\u52A1\u6B65\u9AA4\u6E05\u5355</span><span>${e.completedSteps} / ${e.totalSteps} \u5DF2\u5B8C\u6210</span></div>
              <div class="cv-task-list">
                ${e.items.map((g,p)=>{let m=g.status==="done"?"is-done":g.status==="in_progress"?"is-active":g.status==="failed"?"is-err":"",f=g.status==="done"?"\u2713":g.status==="in_progress"?"\u25CC":g.status==="failed"?"!":"\u25CB",v=g.status==="done"?"\u5DF2\u5B8C\u6210":g.status==="in_progress"?"\u8FDB\u884C\u4E2D":g.status==="failed"?"\u5931\u8D25":"\u5F85\u6267\u884C";return`<div class="cv-task-row ${m}"><span class="cv-task-ico">${f}</span><span class="cv-task-row-t" title="${ne(g.title)}">${p+1}. ${ne(g.title)}</span><span class="cv-task-st">${v}</span></div>`}).join("")}
              </div>
            </div>`:""}

      <div class="cv-card cv-card-grow">
        <div class="cv-sec-title"><span>\u6700\u8FD1\u6B65\u9AA4\u6D3B\u52A8\u8F68\u8FF9</span><span>\u6700\u8FD1 ${e.recentTimeline.length} \u6B65</span></div>
        ${e.recentTimeline.length>0?`<div class="cv-timeline">
                ${e.recentTimeline.map(g=>`
                  <div class="cv-tl-row ${g.status==="running"?"is-running":""}">
                    <span class="cv-tl-dot"></span>
                    <span class="cv-tl-lbl" title="${ne(g.detail)}">${ne(g.label)}</span>
                    <span class="cv-tl-dur">${g.status==="running"?"\u6267\u884C\u4E2D":St(g.durationMs)}</span>
                  </div>
                `).join("")}
              </div>`:'<div class="cv-empty">\u5F53\u524D\u8F6E\u6B21\u6682\u65E0\u5DE5\u5177\u6267\u884C\u8BB0\u5F55</div>'}
      </div>
    `:'<div class="cv-card"><div class="cv-empty">\u7B49\u5F85\u5F53\u524D\u5BF9\u8BDD\u4EFB\u52A1\u6570\u636E\u540C\u6B65...</div></div>'}
  `}function Jo(a){return a.kind==="context"?nr(a):a.kind==="speed"?rr(a):a.kind==="task"?mr(a):pr(a)}var fr=576,Zo=560;function Ws(a){return fr}function Qo(a,e,i="host"){let s=i!=="host"?vs(i).popover:void 0,t=s?.panelBg??(a?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)"),n=s?.cardBg??(a?"rgba(255, 255, 255, 0.033)":"#f8fafc"),l=s?.subCardBg??(a?"rgba(255, 255, 255, 0.032)":"#ffffff"),o=s?.border??(a?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)"),r=s?.borderSub??(a?"rgba(255, 255, 255, 0.072)":"rgba(148, 163, 184, 0.18)"),c=s?.text??(a?"#eceef2":"#0f172a"),d=s?.muted??(a?"#949cad":"#64748b"),h=s?.hoverBg??(a?"rgba(255, 255, 255, 0.07)":"rgba(15, 23, 42, 0.045)"),u=s?.trackBg??(a?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)"),g=s?.indigo??(a?"#818cf8":"#4f46e5"),p=s?.rim??(a?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.42) 50%, transparent 92%)"),m=s?.theadBg??(a?"#181b24":"#f8fafc");return`
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${Ws(e)}px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${t};
      border: 1px solid ${o};
      border-radius: 13px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${a?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${a?"0.72":"0.18"}),
        0 3px 12px rgba(15, 23, 42, ${a?"0.32":"0.05"});
      color: ${c};
      font: 10.5px/1.38 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      overflow: hidden;
    }
    .cv-panel::before {
      content: "";
      position: absolute;
      left: 24px; right: 24px; top: 0; height: 1px;
      background: ${p};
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
    .cv-body::-webkit-scrollbar-thumb { background: ${o}; border-radius: 99px; }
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
    .cv-icon-btn:hover { background: ${h}; color: ${c}; border-color: ${r}; }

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
      background: ${a?"rgba(56, 189, 248, 0.14)":"rgba(14, 165, 233, 0.10)"};
      border: 1px solid ${a?"rgba(56, 189, 248, 0.34)":"rgba(14, 165, 233, 0.28)"};
      color: ${a?"#7dd3fc":"#0369a1"};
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
      border: 1px solid ${r};
      background: ${n};
      color: ${d};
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
      background: ${n};
      border: 1px solid ${r};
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
      color: ${a?"#5eead4":"#0f766e"};
      font-variant-numeric: tabular-nums;
      margin-bottom: 7px;
    }
    .cv-eta-hint { font-size: 9px; color: ${d}; white-space: nowrap; }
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

    /* 8 \u79CD\u53EF\u89C6\u5316\u6837\u5F0F\u5207\u6362\u6761\uFF08\u542B\u9ED8\u8BA4\u54C1\u724C\u4E09\u68F1\u955C\uFF09 */
    .cv-viz-bar {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
      gap: 3px;
      margin-top: 8px;
      padding-top: 7px;
      border-top: 1px solid ${r};
    }
    .cv-viz-btn {
      border: 1px solid transparent;
      background: ${a?"rgba(255,255,255,0.035)":"rgba(15,23,42,0.035)"};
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
      background: ${a?"rgba(56, 189, 248, 0.18)":"#ffffff"};
      border-color: ${a?"rgba(56, 189, 248, 0.42)":"rgba(99, 102, 241, 0.36)"};
      color: ${a?"#7dd3fc":g};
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
      border: 1px solid ${r};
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
      background: ${a?"rgba(255, 255, 255, 0.14)":"#ffffff"};
      color: ${c};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${a?"0.35":"0.08"});
    }

    .cv-main-track {
      position: relative;
      height: 7.5px;
      border-radius: 999px;
      overflow: hidden;
      background: ${u};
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
      background: ${u};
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
      background: ${l};
      border: 1px solid ${r};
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
    .cv-kpi-val.is-speed { color: ${a?"#fbbf24":"#d97706"}; }
    .cv-kpi-val.is-save { color: ${a?"#34d399":"#059669"}; }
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
      background: ${l};
      border: 1px solid ${r};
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
    .cv-latest-v.is-up { color: ${a?"#fbbf24":"#d97706"}; }
    .cv-latest-v.is-down { color: ${a?"#34d399":"#059669"}; }

    /* \u7D27\u51D1\u6027\u80FD\u8868\uFF08\u81EA\u52A8\u5403\u6EE1\u5269\u4F59\u9AD8\u5EA6\uFF0C\u96F6\u5916\u5C42\u6EDA\u52A8\u6761\uFF09 */
    .cv-speed-tbl-wrap {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    .cv-speed-tbl-wrap::-webkit-scrollbar { width: 4px; }
    .cv-speed-tbl-wrap::-webkit-scrollbar-thumb { background: ${o}; border-radius: 99px; }
    .cv-tbl { width: 100%; border-collapse: collapse; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-tbl th {
      text-align: left; font-size: 8.5px; font-weight: 600; color: ${d};
      padding: 0 4px 4.5px; border-bottom: 1px solid ${r};
    }
    .cv-tbl th.r, .cv-tbl td.r { text-align: right; }
    .cv-tbl td {
      padding: 4px 4px;
      border-bottom: 1px solid ${a?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.045)"};
      color: ${c};
      white-space: nowrap;
    }
    .cv-tbl tr:last-child td { border-bottom: none; }
    .cv-tbl .mut, .cv-req-tbl .mut { color: ${d}; }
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
      background: ${l};
      border: 1px solid ${r};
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
      background: ${a?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.06)"};
      color: ${d};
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
    .cv-qcard-pct.mut { color: ${d}; }
    .cv-qtrack {
      height: 4.5px;
      border-radius: 999px;
      background: ${u};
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
    .cv-hm-card { background: ${l}; }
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
      background: ${l};
      border: 1px solid ${r};
      border-radius: 9px;
      overflow: hidden;
      margin-bottom: 7px;
    }
    .cv-fcard {
      position: relative;
      text-align: left;
      border: none;
      border-right: 1px solid ${r};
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
      background: ${g};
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
      border: 1px solid ${r};
      border-radius: 8.5px;
      background: ${l};
    }
    .cv-req-wrap::-webkit-scrollbar { width: 4px; height: 4px; }
    .cv-req-wrap::-webkit-scrollbar-thumb { background: ${o}; border-radius: 99px; }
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
      background: ${m};
      color: ${d};
      font-size: 8px;
      font-weight: 600;
      text-align: left;
      padding: 5px 4px;
      border-bottom: 1px solid ${r};
      white-space: nowrap;
    }
    .cv-req-tbl th.r, .cv-req-tbl td.r { text-align: right; }
    .cv-req-tbl tbody td {
      padding: 4.2px 4px;
      border-bottom: 1px solid ${a?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.048)"};
      color: ${c};
      white-space: nowrap;
    }
    .cv-req-tbl tbody tr:last-child td { border-bottom: none; }
    .cv-req-tbl tbody tr:hover td { background: ${h}; }
    .cv-mod-cell { max-width: 96px; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
    .cv-req-tbl td.cost { color: ${a?"#34d399":"#059669"}; font-weight: 600; }
    .cv-st { font-size: 9px; font-weight: 600; }
    .cv-st.is-ok { color: ${a?"#34d399":"#059669"}; }
    .cv-st.is-err { color: ${a?"#fb7185":"#e11d48"}; }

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
      background: ${l};
      border: 1px solid ${r};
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
    .cv-cat-list::-webkit-scrollbar-thumb { background: ${o}; border-radius: 99px; }
    .cv-save-strip {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-top: 7px; padding: 5px 7px; border-radius: 6.5px;
      background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.24);
      font-size: 9px; color: ${a?"#6ee7b7":"#047857"}; font-variant-numeric: tabular-nums;
    }
    .cv-cat-item { margin-bottom: 6.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-bar-track { height: 4px; border-radius: 99px; background: ${u}; overflow: hidden; margin-top: 2.5px; }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 3.5px; }
    .cv-chip {
      font-size: 8.5px; line-height: 1.25; padding: 1px 5px; border-radius: 4px;
      background: ${a?"rgba(255, 255, 255, 0.06)":"rgba(15, 23, 42, 0.05)"}; color: ${d};
    }

    /* \u9876\u90E8\u56DB\u5F39\u6846\u65E0\u7F1D\u5207\u6362\u5FAE\u80F6\u56CA */
    .cv-pop-switch {
      display: inline-flex;
      padding: 2px;
      gap: 2px;
      border-radius: 7px;
      background: ${a?"rgba(255,255,255,0.05)":"rgba(15,23,42,0.055)"};
      border: 1px solid ${r};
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
      background: ${a?"rgba(56,189,248,0.2)":"rgba(14,165,233,0.14)"};
      color: ${a?"#7dd3fc":"#0369a1"};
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
      background: ${a?"rgba(12, 16, 26, 0.96)":"rgba(255, 255, 255, 0.98)"};
      border: 1px solid ${a?"rgba(148, 187, 255, 0.34)":"rgba(15, 23, 42, 0.16)"};
      box-shadow: 0 8px 22px rgba(0,0,0,0.26);
      color: ${c};
      font-size: 9.5px;
      line-height: 1.4;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      transform: translate(-50%, -100%);
    }
    .cv-speed-tip strong { color: ${a?"#fde68a":"#b45309"}; font-size: 10.5px; }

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
      font-size: 10.5px; color: ${c}; background: ${a?"rgba(255,255,255,0.03)":"rgba(15,23,42,0.028)"};
    }
    .cv-task-row.is-active { background: ${a?"rgba(56,189,248,0.14)":"rgba(14,165,233,0.10)"}; font-weight: 600; }
    .cv-task-row.is-done { color: ${d}; }
    .cv-task-row.is-done .cv-task-ico { color: #22c55e; }
    .cv-task-row.is-active .cv-task-ico { color: #38bdf8; }
    .cv-task-row.is-err .cv-task-ico { color: #fb7185; }
    .cv-task-ico { width: 12px; text-align: center; font-weight: 700; flex-shrink: 0; }
    .cv-task-row-t { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-task-st { font-size: 8.5px; color: ${d}; flex-shrink: 0; padding: 1px 5px; border-radius: 999px; background: ${a?"rgba(255,255,255,0.05)":"rgba(15,23,42,0.05)"}; }
    .cv-task-row.is-active .cv-task-st { color: ${a?"#7dd3fc":"#0369a1"}; background: ${a?"rgba(56,189,248,0.18)":"rgba(14,165,233,0.14)"}; }
    .cv-timeline { flex: 1 1 0; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 4.5px; padding-right: 2px; }
    .cv-timeline::-webkit-scrollbar { width: 4px; }
    .cv-timeline::-webkit-scrollbar-thumb { background: ${o}; border-radius: 99px; }
    .cv-tl-row {
      display: flex; align-items: center; gap: 8px; font-size: 10px; color: ${c};
      padding: 4.5px 8px; border-radius: 6.5px;
      background: ${l}; border: 1px solid ${r};
    }
    .cv-tl-row.is-running {
      border-color: ${a?"rgba(56,189,248,0.38)":"rgba(14,165,233,0.34)"};
      background: ${a?"rgba(56,189,248,0.08)":"rgba(14,165,233,0.06)"};
    }
    .cv-tl-dot { width: 6px; height: 6px; border-radius: 50%; background: #22c55e; flex-shrink: 0; }
    .cv-tl-row.is-running .cv-tl-dot { background: #38bdf8; box-shadow: 0 0 0 3px rgba(56,189,248,0.28); }
    .cv-tl-lbl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-tl-dur { font-variant-numeric: tabular-nums; color: ${d}; flex-shrink: 0; font-size: 9px; padding: 1px 5px; border-radius: 4px; background: ${a?"rgba(255,255,255,0.045)":"rgba(15,23,42,0.045)"}; }
    .cv-tl-row.is-running .cv-tl-dur { color: #38bdf8; font-weight: 600; }

    ${eo(a)}
  `}var la="agy-prism-l2-style",Tt="data-agy-prism-inline-monitor",ea="data-agy-prism-lp-bound",ca="agy-prism-l2-popover-host",ji="agy-prism-l2-mlab-host",da="agy-prism-l2-hold-host",Ks="agy-prism-l2-gemini-fly-host",gr="agy-prism-l2-ctxmenu-host",br="agy-prism-l2-aurora-layer",vr="agy-prism-l2-mascot-host",ta="agy-prism-ctx-viz-style-v2",ia="agy-prism-speed-chart-mode",sa="agy-prism-heatmap-metric",yr=300,xr=480,oa=1024,wr=14,Mr=10,kr=480,Sr=280,Tr=520,$r=[la,ca,ji,da,Ks,ai,gr,br,Bi,vr,Oi,"agy-prism-l2-popover","agy-prism-l2-mlab-popup","agy-prism-l2-ctxmenu"];function Ys(a,e,i){try{let s=window.localStorage?.getItem(a);if(s&&e.includes(s))return s}catch{}return i}function Xs(a,e){try{window.localStorage?.setItem(a,e)}catch{}}function Cr(){let a=document.body,e=document.documentElement;if(a?.classList.contains("theme-dark"))return!0;if(a?.classList.contains("theme-light"))return!1;if(e.classList.contains("dark")||e.getAttribute("data-theme")==="dark")return!0;if(e.classList.contains("light")||e.getAttribute("data-theme")==="light")return!1;let i=getComputedStyle(e).colorScheme||"";if(i==="dark")return!0;if(i==="light")return!1;let t=(a&&getComputedStyle(a).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return t?.299*Number(t[1])+.587*Number(t[2])+.114*Number(t[3])<135:!0}function mt(a){return ao(a)?!0:Qt(a)?!1:Cr()}function di(a){if(!a)return null;let e=Object.keys(a).find(g=>g.startsWith("__reactFiber$")||g.startsWith("__reactInternalInstance$"));if(!e)return null;let i=a[e],s=[],t,n,l,o,r,c,d,h,u=0;for(;i&&u<420;){u++;let g=i.memoizedProps??i.pendingProps,p=i.memoizedState,m=[];g&&typeof g=="object"&&(m.push(g),g.value&&typeof g.value=="object"&&m.push(g.value)),p&&typeof p=="object"&&p.memoizedState&&typeof p.memoizedState=="object"&&m.push(p.memoizedState);for(let f of m){if(s.length===0&&Array.isArray(f.modelOptions)&&f.modelOptions.length>0&&(s=f.modelOptions,f.selectedModel&&typeof f.selectedModel=="object"&&(t=f.selectedModel)),!n&&typeof f.conversationId=="string"&&f.conversationId.length>8&&(n=f.conversationId),typeof f.setSelectedModel=="function"){let v=f.setSelectedModel?.bind(f);o||(o=v),r=v}if(typeof f.unwrappedSetSelectedModel=="function"){let v=f.unwrappedSetSelectedModel?.bind(f);c||(c=v),d=v}typeof f.setModelConfigByLabelForConversation=="function"&&(l=f.setModelConfigByLabelForConversation?.bind(f)),typeof f.setCurrentModelConfigByLabel=="function"&&(h=f.setCurrentModelConfigByLabel?.bind(f))}i=i.return??null}return s.length===0&&!l&&!o&&!c&&!h?null:{modelOptions:s,selectedModel:t,conversationId:n,setByLabel:l,setSelected:o,outerSetSelected:r,unwrappedSetSelected:c,outerUnwrappedSetSelected:d,setCurrentByLabel:h}}function ri(a){try{a(!0)}catch{try{a(!0,{reason:"none",event:new Event("change")})}catch{}}}function Er(a){let e=[],i=new Set,s=(t,n)=>{!t||i.has(t)||(i.add(t),e.push(n))};for(let t of a){if(!t)continue;let n=Object.keys(t).find(r=>r.startsWith("__reactFiber$")||r.startsWith("__reactInternalInstance$"));if(!n)continue;let l=t[n],o=0;for(;l&&o<90;){o++;let r=l.memoizedProps??l.pendingProps,c=[];r&&typeof r=="object"&&(c.push(r),r.value&&typeof r.value=="object"&&c.push(r.value));for(let u of c){let g=u.store,m=g?.state?.open===!0||typeof g?.select=="function"&&(()=>{try{return g.select("open")===!0}catch{return!1}})();if((u.open===!0||m)&&typeof u.setOpen=="function"){let v=u.setOpen.bind(u);s(u.setOpen,()=>ri(v))}if((u.open===!0||m)&&typeof u.onOpenChange=="function"){let v=u.onOpenChange.bind(u);s(u.onOpenChange,()=>ri(v))}let f=u.floatingRootContext;if(f&&f.open===!0&&typeof f.onOpenChange=="function"){let v=f.onOpenChange.bind(f);s(f.onOpenChange,()=>ri(v))}if(u.isOpen===!0&&typeof u.setIsOpen=="function"){let v=u.setIsOpen.bind(u);s(u.setIsOpen,()=>ri(v))}if(u.menuOpen===!0&&typeof u.setMenuOpen=="function"){let v=u.setMenuOpen.bind(u);s(u.setMenuOpen,()=>ri(v))}}let d=l.type,h=typeof d=="function"||typeof d=="object"?String(d?.displayName||d?.name||""):"";if(h&&/menu|popover|dropdown|model|select|floating/i.test(h)){let u=l.memoizedState,g=0;for(;u&&typeof u=="object"&&g<20;){g++;let p=u.queue;if(u.memoizedState===!0&&typeof p?.dispatch=="function"){let m=p.dispatch;s(m,()=>m(!0))}u=u.next}}l=l.return??null}}return e}function li(a){try{a(!1)}catch{try{a(!1,{reason:"escape-key",event:new Event("change")})}catch{}}}function Pr(a){let e=[],i=new Set,s=(t,n)=>{!t||i.has(t)||(i.add(t),e.push(n))};for(let t of a){if(!t)continue;let n=Object.keys(t).find(r=>r.startsWith("__reactFiber$")||r.startsWith("__reactInternalInstance$"));if(!n)continue;let l=t[n],o=0;for(;l&&o<90;){o++;let r=l.memoizedProps??l.pendingProps,c=[];r&&typeof r=="object"&&(c.push(r),r.value&&typeof r.value=="object"&&c.push(r.value));for(let u of c){let g=u.store,m=g?.state?.open===!0||typeof g?.select=="function"&&(()=>{try{return g.select("open")===!0}catch{return!1}})();if((u.open===!0||m)&&typeof u.setOpen=="function"){let v=u.setOpen.bind(u);s(u.setOpen,()=>li(v))}if((u.open===!0||m)&&typeof u.onOpenChange=="function"){let v=u.onOpenChange.bind(u);s(u.onOpenChange,()=>li(v))}let f=u.floatingRootContext;if(f&&f.open===!0&&typeof f.onOpenChange=="function"){let v=f.onOpenChange.bind(f);s(f.onOpenChange,()=>li(v))}if(u.isOpen===!0&&typeof u.setIsOpen=="function"){let v=u.setIsOpen.bind(u);s(u.setIsOpen,()=>li(v))}if(u.menuOpen===!0&&typeof u.setMenuOpen=="function"){let v=u.setMenuOpen.bind(u);s(u.setMenuOpen,()=>li(v))}}let d=l.type,h=typeof d=="function"||typeof d=="object"?String(d?.displayName||d?.name||""):"";if(h&&/menu|popover|dropdown|model|select|floating/i.test(h)){let u=l.memoizedState,g=0;for(;u&&typeof u=="object"&&g<20;){g++;let p=u.queue;if(u.memoizedState===!0&&typeof p?.dispatch=="function"){let m=p.dispatch;s(m,()=>m(!1))}u=u.next}}l=l.return??null}}return e}function js(){let e=document.querySelector(`[${Pt}]`)?.parentElement??null;if(e&&e.isConnected&&!e.hasAttribute("data-closed")&&!e.hasAttribute("data-ending-style")&&!e.hasAttribute("hidden")&&e.getBoundingClientRect().height>100)return e;let i=document.querySelectorAll('[data-testid="model-selector-menu"], [data-testid="model-selector-popover"], [data-base-ui-portal] [role="listbox"], [data-base-ui-portal] [role="menu"], [data-floating-ui-portal] [role="listbox"], [data-radix-popper-content-wrapper] [role="listbox"]');for(let s of i){if(!s.isConnected||s.hasAttribute("data-closed")||s.hasAttribute("data-ending-style")||s.hasAttribute("hidden")||s.getAttribute("role")==="tooltip"||s.querySelector('[role="tooltip"], [data-agy-prism-hold-hint]'))continue;let t=s.getBoundingClientRect();if(t.width<180||t.height<120)continue;let n=(s.textContent||"").toLowerCase();if(/gemini|claude|gpt|sonnet|opus|flash/.test(n))return s}return null}function ci(a){return a?a.getAttribute("aria-expanded")==="true"?!0:!!js():!1}function Bt(a){if(a&&a.isConnected)return a;let e=Array.from(document.querySelectorAll('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]')).filter(i=>!i.closest('[data-testid="subagent-tab-conversation"]'));return e.find(i=>{let s=i.getBoundingClientRect();return s.width>0&&s.height>0})||e[0]||null}function Vs(a,e){let i=Bt(a),s=di(i);if(!s||s.modelOptions.length===0)return{ok:!1};let t;if(e.targetModelId){let n=e.targetModelId.toLowerCase();t=s.modelOptions.find(l=>String(l.modelId||"").toLowerCase()===n)}if(!t&&e.targetLabel){let n=e.targetLabel.trim().toLowerCase();t=s.modelOptions.find(l=>String(l.label||"").trim().toLowerCase()===n)}if(!t){let n=Ze.find(c=>c.id===e.targetEffort)||Ze[1],o=(e.targetLabel||s.selectedModel?.label||(a?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(c=>c.length>=2),r=-1;for(let c of s.modelOptions){let d=String(c.label||"");if(!d)continue;let h=0,u=d.toLowerCase();for(let g of o)u.includes(g)&&(h+=10);(n.matchRegex.test(d)||e.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(d))&&(h+=25),h>r&&(r=h,t=c)}}if(!t?.label)return{ok:!1};try{if(e.keepMenuOpen){if(s.outerUnwrappedSetSelected)return s.outerUnwrappedSetSelected(t),{ok:!0,appliedLabel:t.label};if(s.setByLabel)return s.setByLabel(t.label,s.conversationId,!0),{ok:!0,appliedLabel:t.label};if(s.setCurrentByLabel)return s.setCurrentByLabel(t.label),{ok:!0,appliedLabel:t.label};if(s.outerSetSelected)return s.outerSetSelected(t),{ok:!0,appliedLabel:t.label}}if(s.setSelected)return s.setSelected(t),{ok:!0,appliedLabel:t.label};if(s.unwrappedSetSelected)return s.unwrappedSetSelected(t),{ok:!0,appliedLabel:t.label};if(s.setByLabel)return s.setByLabel(t.label,s.conversationId,!!e.keepMenuOpen),{ok:!0,appliedLabel:t.label};if(s.setCurrentByLabel)return s.setCurrentByLabel(t.label),{ok:!0,appliedLabel:t.label}}catch{return{ok:!1}}return{ok:!1}}function aa(a,e,i="obsidian",s){let t=Kt(s).rgb,n=Ls(i,a);return`${`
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
  }
  ${zo(a)}`}
${_o(i,s,e)}`}function na(a){let e=a?"#d4d7df":"#334155",i=a?"#f1f5f9":"#0f172a";return`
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
    .unit:hover { background: ${a?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)"}; color: ${i}; }
    .unit[aria-expanded="true"] {
      background: ${a?"rgba(255, 255, 255, 0.13)":"rgba(15, 23, 42, 0.09)"};
      border-color: ${a?"rgba(255, 255, 255, 0.14)":"rgba(15, 23, 42, 0.12)"};
      color: ${i};
    }
    .ring-svg { width: 14px; height: 14px; display: block; flex-shrink: 0; overflow: visible; }
    .ring-svg .tr { fill: none; stroke: ${a?"rgba(255, 255, 255, 0.18)":"rgba(15, 23, 42, 0.14)"}; stroke-width: 2; }
    .ring-svg .fg {
      fill: none; stroke-width: 2; stroke-linecap: round;
    }
    .val-strong { font-weight: 600; color: ${i}; }
    .val-soft { font-weight: 500; color: ${e}; }
    .ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ico-purple { color: ${a?"#a78bfa":"#7c3aed"}; }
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
  `}function Lr(a){return`
    *, *::before, *::after { box-sizing: border-box; }
    @keyframes holdRingOrbit {
      from { transform: translate(-50%, -50%) rotate(0deg); }
      to { transform: translate(-50%, -50%) rotate(360deg); }
    }
    @keyframes holdFillShimmer {
      0% { transform: translate3d(-135%, 0, 0) skewX(-24deg); opacity: 0; }
      22% { opacity: 0.92; }
      78% { opacity: 0.92; }
      100% { transform: translate3d(260%, 0, 0) skewX(-24deg); opacity: 0; }
    }
    @keyframes holdGridFlow {
      from { transform: translate3d(-24px, 0, 0); }
      to { transform: translate3d(0, 0, 0); }
    }
    @keyframes holdShockwavePrimary {
      0% { transform: translate(-50%, -50%) scale(0.32); opacity: 0.98; }
      45% { opacity: 0.84; }
      100% { transform: translate(-50%, -50%) scale(4.2); opacity: 0; }
    }
    @keyframes holdShockwaveSecondary {
      0% { transform: translate(-50%, -50%) scale(0.25) rotate(0deg); opacity: 0.90; }
      100% { transform: translate(-50%, -50%) scale(3.5) rotate(36deg); opacity: 0; }
    }
    @keyframes holdStarburst {
      0% { transform: translate(-50%, -50%) scale(0.25) rotate(0deg); opacity: 0.98; }
      45% { transform: translate(-50%, -50%) scale(1.22) rotate(24deg); opacity: 0.92; }
      100% { transform: translate(-50%, -50%) scale(1.85) rotate(52deg); opacity: 0; }
    }
    @keyframes holdFlashFade {
      0% { opacity: 0.92; }
      100% { opacity: 0; }
    }
    .hold-aura {
      position: fixed;
      pointer-events: none;
      border-radius: 14px;
      background: ${a?"radial-gradient(ellipse at 50% 50%, rgba(139, 92, 246, 0.44) 0%, rgba(56, 189, 248, 0.28) 42%, rgba(236, 72, 153, 0.16) 70%, transparent 100%)":"radial-gradient(ellipse at 50% 50%, rgba(99, 102, 241, 0.34) 0%, rgba(56, 189, 248, 0.22) 45%, rgba(236, 72, 153, 0.12) 72%, transparent 100%)"};
      opacity: 0;
      filter: blur(10px);
      will-change: transform, opacity;
      transition: opacity 160ms ease;
    }
    .hold-aura.is-hot {
      background: ${a?"radial-gradient(ellipse at 50% 50%, rgba(56, 189, 248, 0.58) 0%, rgba(168, 85, 247, 0.46) 42%, rgba(236, 72, 153, 0.30) 70%, transparent 100%)":"radial-gradient(ellipse at 50% 50%, rgba(56, 189, 248, 0.44) 0%, rgba(139, 92, 246, 0.34) 45%, rgba(236, 72, 153, 0.20) 72%, transparent 100%)"};
    }
    .hold-aura.is-burst {
      opacity: 0 !important;
      transition: opacity 280ms ease-out, transform 320ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-aura:not([data-motion="off"]).is-burst {
        transform: scale(1.55) !important;
      }
    }
    .hold-frame {
      position: fixed;
      pointer-events: none;
      border-radius: 8px;
      overflow: clip;
      background: ${a?"rgba(15, 23, 42, 0.22)":"rgba(99, 102, 241, 0.08)"};
      box-shadow: ${a?"inset 0 0 0 1px rgba(148, 163, 184, 0.22), 0 0 22px rgba(56, 189, 248, 0.34), 0 0 38px rgba(139, 92, 246, 0.22)":"inset 0 0 0 1px rgba(99, 102, 241, 0.28), 0 0 18px rgba(99, 102, 241, 0.26), 0 0 30px rgba(56, 189, 248, 0.16)"};
      will-change: transform, opacity;
      transition: opacity 220ms ease, box-shadow 150ms ease;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame {
        transition:
          transform 260ms cubic-bezier(0.22, 1, 0.36, 1),
          opacity 220ms ease,
          box-shadow 150ms ease;
      }
    }
    .hold-frame.is-hot {
      box-shadow: ${a?"inset 0 0 0 1.5px rgba(244, 114, 182, 0.56), 0 0 28px rgba(139, 92, 246, 0.58), 0 0 48px rgba(236, 72, 153, 0.36)":"inset 0 0 0 1.5px rgba(236, 72, 153, 0.48), 0 0 24px rgba(139, 92, 246, 0.40), 0 0 40px rgba(236, 72, 153, 0.24)"};
    }
    .hold-frame.is-overcharge {
      box-shadow: ${a?"inset 0 0 0 2px rgba(255, 255, 255, 0.72), 0 0 34px rgba(56, 189, 248, 0.78), 0 0 56px rgba(168, 85, 247, 0.56)":"inset 0 0 0 2px rgba(139, 92, 246, 0.72), 0 0 28px rgba(56, 189, 248, 0.56), 0 0 48px rgba(168, 85, 247, 0.40)"};
    }
    .hold-frame.is-burst {
      opacity: 0;
      box-shadow: ${a?"inset 0 0 0 2.5px rgba(255, 255, 255, 0.96), 0 0 46px rgba(56, 189, 248, 0.95), 0 0 72px rgba(168, 85, 247, 0.78)":"inset 0 0 0 2.5px rgba(56, 189, 248, 0.92), 0 0 38px rgba(139, 92, 246, 0.66), 0 0 60px rgba(236, 72, 153, 0.44)"};
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame:not([data-motion="off"]).is-burst {
        transform: scale(1.13);
        transition:
          transform 300ms cubic-bezier(0.16, 1, 0.3, 1),
          opacity 240ms ease-out,
          box-shadow 180ms ease;
        transition-timing-function:
          linear(0, 0.42 14%, 1.09 38%, 0.98 62%, 1.01 82%, 1),
          ease-out,
          ease;
      }
    }
    .hold-ring-spin {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      padding: 1.8px;
      overflow: hidden;
      pointer-events: none;
      -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      mask-composite: exclude;
      opacity: 0.92;
      z-index: 4;
    }
    .hold-ring-spin::before {
      content: "";
      position: absolute;
      left: 50%;
      top: 50%;
      width: 240%;
      aspect-ratio: 1 / 1;
      transform: translate(-50%, -50%);
      background: conic-gradient(
        from 0deg,
        rgba(56, 189, 248, 0.12) 0deg,
        rgba(56, 189, 248, 0.98) 54deg,
        rgba(129, 140, 248, 0.95) 118deg,
        rgba(236, 72, 153, 0.98) 186deg,
        rgba(251, 191, 36, 0.94) 246deg,
        rgba(255, 255, 255, 0.96) 292deg,
        rgba(56, 189, 248, 0.12) 360deg
      );
      will-change: transform;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame:not([data-motion="off"]) .hold-ring-spin::before {
        animation: holdRingOrbit 1.15s linear infinite;
      }
      .hold-frame:not([data-motion="off"]).is-hot .hold-ring-spin::before {
        animation-duration: 0.74s;
      }
      .hold-frame:not([data-motion="off"]).is-overcharge .hold-ring-spin::before {
        animation-duration: 0.48s;
      }
    }
    .hold-fill-track {
      position: absolute;
      inset: 0;
      overflow: clip;
      border-radius: inherit;
    }
    .hold-fill {
      position: absolute;
      inset: 0;
      background: ${a?"linear-gradient(180deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.04) 42%, rgba(0, 0, 0, 0.10) 100%), linear-gradient(90deg, rgba(56, 189, 248, 0.46) 0%, rgba(99, 102, 241, 0.52) 34%, rgba(168, 85, 247, 0.56) 68%, rgba(236, 72, 153, 0.58) 100%)":"linear-gradient(180deg, rgba(255, 255, 255, 0.40) 0%, rgba(255, 255, 255, 0) 46%, rgba(15, 23, 42, 0.04) 100%), linear-gradient(90deg, rgba(56, 189, 248, 0.36) 0%, rgba(99, 102, 241, 0.42) 36%, rgba(168, 85, 247, 0.46) 70%, rgba(236, 72, 153, 0.48) 100%)"};
      box-shadow:
        inset 0 1px 0 ${a?"rgba(255, 255, 255, 0.30)":"rgba(255, 255, 255, 0.62)"},
        inset 0 -1px 0 ${a?"rgba(56, 189, 248, 0.22)":"rgba(99, 102, 241, 0.20)"};
      clip-path: inset(0 100% 0 0);
      will-change: clip-path;
    }
    .hold-frame.is-hot .hold-fill,
    .hold-frame.is-overcharge .hold-fill {
      background: ${a?"linear-gradient(180deg, rgba(255, 255, 255, 0.32) 0%, rgba(255, 255, 255, 0.06) 40%, rgba(0, 0, 0, 0.06) 100%), linear-gradient(90deg, rgba(34, 211, 238, 0.56) 0%, rgba(129, 140, 248, 0.60) 32%, rgba(192, 132, 252, 0.64) 64%, rgba(244, 114, 182, 0.68) 88%, rgba(251, 191, 36, 0.62) 100%)":"linear-gradient(180deg, rgba(255, 255, 255, 0.46) 0%, rgba(255, 255, 255, 0.04) 44%, rgba(15, 23, 42, 0.04) 100%), linear-gradient(90deg, rgba(14, 165, 233, 0.44) 0%, rgba(99, 102, 241, 0.50) 34%, rgba(168, 85, 247, 0.54) 66%, rgba(236, 72, 153, 0.56) 88%, rgba(245, 158, 11, 0.52) 100%)"};
    }
    .hold-fill-shimmer {
      position: absolute;
      inset: -10% auto -10% 0;
      width: 44%;
      background: linear-gradient(
        90deg,
        transparent 0%,
        rgba(255, 255, 255, ${a?"0.32":"0.52"}) 42%,
        rgba(125, 211, 252, ${a?"0.46":"0.42"}) 58%,
        transparent 100%
      );
      opacity: 0;
      pointer-events: none;
      will-change: transform, opacity;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame:not([data-motion="off"]) .hold-fill-shimmer {
        animation: holdFillShimmer 760ms cubic-bezier(0.22, 1, 0.36, 1) infinite;
      }
      .hold-frame:not([data-motion="off"]).is-hot .hold-fill-shimmer {
        animation-duration: 540ms;
      }
    }
    .hold-prism-grid {
      position: absolute;
      inset: 0 -24px 0 0;
      background-image: repeating-linear-gradient(
        -52deg,
        rgba(255, 255, 255, ${a?"0.13":"0.24"}) 0px,
        rgba(255, 255, 255, ${a?"0.13":"0.24"}) 1px,
        transparent 1px,
        transparent 8px
      );
      opacity: 0;
      pointer-events: none;
      will-change: transform, opacity;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-frame:not([data-motion="off"]) .hold-prism-grid {
        animation: holdGridFlow 460ms linear infinite;
      }
    }
    .hold-fill-edge {
      position: absolute;
      top: 0;
      bottom: 0;
      left: 0;
      width: 3px;
      background: linear-gradient(
        180deg,
        rgba(255, 255, 255, 0.98) 0%,
        rgba(125, 211, 252, 0.98) 38%,
        rgba(192, 132, 252, 0.98) 72%,
        rgba(244, 114, 182, 0.98) 100%
      );
      box-shadow:
        -6px 0 14px rgba(139, 92, 246, 0.88),
        0 0 12px rgba(56, 189, 248, 0.96),
        0 0 4px rgba(255, 255, 255, 0.95);
      opacity: 0;
      z-index: 3;
      will-change: transform, opacity;
    }
    .hold-fill-edge::before {
      content: "";
      position: absolute;
      top: 0;
      bottom: 0;
      right: 100%;
      width: 24px;
      background: linear-gradient(90deg, transparent, rgba(56, 189, 248, 0.30) 55%, rgba(255, 255, 255, 0.56));
      pointer-events: none;
    }
    .hold-edge-flare {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 14px;
      height: 14px;
      transform: translate(-50%, -50%) scale(0.75);
      background:
        radial-gradient(circle, rgba(255, 255, 255, 0.98) 0%, rgba(125, 211, 252, 0.82) 34%, transparent 72%);
      pointer-events: none;
      will-change: transform, opacity;
    }
    .hold-frame-flash {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      background: radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.95) 0%, rgba(125, 211, 252, 0.65) 48%, rgba(168, 85, 247, 0.42) 100%);
      opacity: 0;
      pointer-events: none;
      z-index: 5;
    }
    .hold-frame.is-burst .hold-frame-flash {
      animation: holdFlashFade 760ms ease-out forwards;
    }
    .hold-shockwave {
      position: fixed;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      pointer-events: none;
      opacity: 0;
      will-change: transform, opacity;
    }
    .hold-shockwave-primary {
      border: 2.5px solid #a855f7;
      box-shadow:
        0 0 28px rgba(168, 85, 247, 0.92),
        0 0 46px rgba(139, 92, 246, 0.78),
        inset 0 0 14px rgba(243, 232, 255, 0.78);
    }
    .hold-shockwave-secondary {
      width: 36px;
      height: 36px;
      border: 2px solid #c084fc;
      box-shadow:
        0 0 24px rgba(192, 132, 252, 0.85),
        0 0 40px rgba(99, 102, 241, 0.58),
        inset 0 0 10px rgba(233, 213, 255, 0.68);
    }
    .hold-starburst {
      position: fixed;
      width: 86px;
      height: 86px;
      pointer-events: none;
      opacity: 0;
      will-change: transform, opacity;
      background:
        radial-gradient(ellipse 50% 6% at 50% 50%, rgba(255, 255, 255, 0.96) 0%, rgba(192, 132, 252, 0.84) 44%, transparent 100%),
        radial-gradient(ellipse 6% 50% at 50% 50%, rgba(255, 255, 255, 0.96) 0%, rgba(147, 51, 234, 0.86) 44%, transparent 100%),
        radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.92) 0%, rgba(168, 85, 247, 0.56) 28%, transparent 62%);
    }
    .hold-gemini-star {
      position: fixed;
      left: 0;
      top: 0;
      width: 34px;
      height: 34px;
      pointer-events: none;
      opacity: 0;
      z-index: 8;
      will-change: transform, opacity;
      filter:
        drop-shadow(0 2px 6px rgba(88, 28, 135, 0.48))
        drop-shadow(0 0 12px rgba(168, 85, 247, 0.92))
        drop-shadow(0 0 22px rgba(192, 132, 252, 0.72));
    }
    .hold-gemini-star .hold-gemini-star-svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .hold-gemini-star.is-hot {
      filter:
        drop-shadow(0 2px 8px rgba(88, 28, 135, 0.56))
        drop-shadow(0 0 16px rgba(168, 85, 247, 0.96))
        drop-shadow(0 0 28px rgba(216, 180, 254, 0.84));
    }
    .hold-gemini-star.is-burst {
      opacity: 0 !important;
      transition: opacity 110ms ease-out;
    }
    .hold-gemini-sat {
      position: fixed;
      left: 0;
      top: 0;
      pointer-events: none;
      opacity: 0;
      z-index: 7;
      will-change: transform, opacity;
      filter:
        drop-shadow(0 1px 4px rgba(88, 28, 135, 0.42))
        drop-shadow(0 0 10px rgba(168, 85, 247, 0.85));
    }
    .hold-gemini-sat-1 { width: 15px; height: 15px; }
    .hold-gemini-sat-2 { width: 11px; height: 11px; }
    .hold-gemini-sat svg { width: 100%; height: 100%; display: block; }
    .hold-gemini-sat.is-burst {
      opacity: 0 !important;
      transition: opacity 120ms ease-out;
    }
    @media (prefers-reduced-motion: no-preference) {
      .hold-shockwave-primary:not([data-motion="off"]).is-burst {
        animation: holdShockwavePrimary 1050ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
      .hold-shockwave-secondary:not([data-motion="off"]).is-burst {
        animation: holdShockwaveSecondary 1280ms cubic-bezier(0.16, 1, 0.3, 1) 160ms forwards;
      }
      .hold-starburst:not([data-motion="off"]).is-burst {
        animation: holdStarburst 980ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
    }
  `}function Ar(a,e="host"){let i=Ls(e,a),s=a?"#1a1d28":"#f8fafc",t=a?"#1a1d26":"#f8fafc",n=a?"#161923":"#f8fafd",l=a?"#242938":"#e6eaf1",o=a?"#1f222c":"#f1f5f9",r=a?"#2b3040":"#e2e8f0",c=a?"rgba(255, 255, 255, 0.06)":"rgba(148, 163, 184, 0.26)",d=a?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.30)",h=a?"rgba(255, 255, 255, 0.08)":"rgba(148, 163, 184, 0.20)",u=a?"#eceef2":"#0f172a",g=a?"#949cad":"#64748b",p=a?"#666c7a":"#94a3b8";return`
    *, *::before, *::after { box-sizing: border-box; }
    [hidden] { display: none !important; }
    @keyframes mlabFadeOnly {
      0% { opacity: 0; }
      100% { opacity: 1; }
    }
    @keyframes mlabPrismReveal {
      0% {
        opacity: 0;
        transform: translateY(20px) scale(0.84);
      }
      100% {
        opacity: 1;
        transform: translateY(0) scale(1);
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
      color: ${u};
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      animation: mlabFadeOnly 170ms ease-out forwards;
    }
    @media (prefers-reduced-motion: no-preference) {
      .mlab-popup {
        animation: mlabPrismReveal 380ms cubic-bezier(0.18, 1.24, 0.36, 1) forwards;
        animation-timing-function: linear(0, 0.38 12%, 1.07 34%, 0.98 58%, 1.01 78%, 1);
      }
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
        inset 0 1px 0 rgba(255, 255, 255, ${a?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${a?"0.74":"0.20"}),
        0 0 28px rgba(139, 92, 246, ${a?"0.24":"0.12"});
      overflow: hidden;
      transition: border-color 220ms ease, box-shadow 240ms ease, opacity 220ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .mlab-panel::after {
      content: "";
      position: absolute;
      inset: 0;
      width: 42%;
      pointer-events: none;
      background: linear-gradient(90deg, transparent, rgba(125, 211, 252, ${a?"0.22":"0.32"}), rgba(167, 139, 250, ${a?"0.24":"0.26"}), transparent);
      opacity: 0;
      z-index: 9;
    }
    @media (prefers-reduced-motion: no-preference) {
      .mlab-panel::after {
        animation: mlabRevealSheen 620ms cubic-bezier(0.22, 1, 0.36, 1) 70ms both;
      }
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
    @keyframes mlabGeminiStarLand {
      0% { transform: perspective(220px) scale(2.0) rotateY(48deg); filter: drop-shadow(0 2px 10px rgba(88, 28, 135, 0.65)) drop-shadow(0 0 22px rgba(168, 85, 247, 0.98)) drop-shadow(0 0 32px rgba(216, 180, 254, 0.92)); }
      100% { transform: perspective(220px) scale(1) rotateY(0deg); filter: drop-shadow(0 1px 4px rgba(88, 28, 135, 0.42)) drop-shadow(0 0 9px rgba(168, 85, 247, 0.72)); }
    }
    @keyframes mlabGeminiStarTwinkle {
      0%, 100% {
        transform: perspective(220px) scale(0.94) rotateY(-20deg);
        opacity: 0.86;
        filter: drop-shadow(0 1px 4px rgba(88, 28, 135, 0.38)) drop-shadow(0 0 7px rgba(147, 51, 234, 0.56));
      }
      45% {
        transform: perspective(220px) scale(1.22) rotateY(22deg);
        opacity: 1;
        filter: drop-shadow(0 2px 8px rgba(88, 28, 135, 0.52)) drop-shadow(0 0 14px rgba(168, 85, 247, 0.98)) drop-shadow(0 0 22px rgba(216, 180, 254, 0.86));
      }
      72% {
        transform: perspective(220px) scale(1.02) rotateY(0deg);
        opacity: 0.95;
        filter: drop-shadow(0 1px 5px rgba(88, 28, 135, 0.42)) drop-shadow(0 0 9px rgba(147, 51, 234, 0.70));
      }
    }
    @keyframes mlabGeminiGlintPulse {
      0%, 100% { transform: scale(0.2); opacity: 0; }
      45% { transform: scale(1.25); opacity: 0.96; }
      75% { transform: scale(0.35); opacity: 0.25; }
    }
    @keyframes mlabGeminiLandingRing {
      0% { transform: translate(-50%, -50%) scale(0.28); opacity: 0.98; }
      100% { transform: translate(-50%, -50%) scale(2.65); opacity: 0; }
    }
    .mlab-sparkle {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      flex-shrink: 0;
      transition: opacity 100ms ease, background 260ms ease;
    }
    .mlab-sparkle.is-awaiting-landing {
      opacity: 0;
    }
    .mlab-sparkle.is-landed {
      background: radial-gradient(circle, rgba(168, 85, 247, 0.26) 0%, rgba(139, 92, 246, 0.12) 56%, transparent 100%);
    }
    .mlab-gemini-star {
      width: 22px;
      height: 22px;
      display: block;
      filter: drop-shadow(0 1px 4px rgba(88, 28, 135, 0.42)) drop-shadow(0 0 8px rgba(168, 85, 247, 0.68));
      will-change: transform, opacity;
    }
    .mlab-star-glint {
      position: absolute;
      right: -3px;
      top: -3px;
      width: 11px;
      height: 11px;
      pointer-events: none;
      opacity: 0;
      will-change: transform, opacity;
      background:
        radial-gradient(ellipse 50% 10% at 50% 50%, #ffffff 0%, #e9d5ff 52%, transparent 100%),
        radial-gradient(ellipse 10% 50% at 50% 50%, #ffffff 0%, #c084fc 52%, transparent 100%);
    }
    .mlab-star-landing-ring {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 52px;
      height: 52px;
      border-radius: 50%;
      border: 2.5px solid #a855f7;
      box-shadow:
        0 0 22px rgba(168, 85, 247, 0.94),
        0 0 34px rgba(192, 132, 252, 0.78),
        inset 0 0 12px rgba(250, 245, 255, 0.90);
      pointer-events: none;
      opacity: 0;
      transform: translate(-50%, -50%) scale(0.28);
      will-change: transform, opacity;
    }
    @media (prefers-reduced-motion: no-preference) {
      .mlab-sparkle.is-landed .mlab-gemini-star {
        animation:
          mlabGeminiStarLand 520ms cubic-bezier(0.22, 1.38, 0.36, 1) forwards,
          mlabGeminiStarTwinkle 1.9s ease-in-out 520ms infinite;
        animation-timing-function:
          linear(0, 0.36 12%, 1.12 34%, 0.95 56%, 1.03 76%, 1),
          ease-in-out;
      }
      .mlab-sparkle.is-landed .mlab-star-glint {
        animation: mlabGeminiGlintPulse 1.9s ease-in-out 460ms infinite;
      }
      .mlab-sparkle.is-landed .mlab-star-landing-ring {
        animation: mlabGeminiLandingRing 620ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }
    }
    .mlab-panel.is-star-landed {
      border-color: rgba(168, 85, 247, 0.76);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${a?"0.24":"0.98"}),
        0 0 0 1.5px rgba(168, 85, 247, 0.48),
        0 20px 52px -12px rgba(15, 23, 42, ${a?"0.78":"0.22"}),
        0 0 48px rgba(147, 51, 234, ${a?"0.52":"0.34"});
    }
    .mlab-cur-pill {
      display: inline-flex; align-items: center; gap: 4.5px;
      padding: 2px 7px 2px 3px; border-radius: 7px;
      background: ${t}; border: 1px solid ${h};
      font-size: 10px; font-weight: 600; color: ${u};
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
      border: 1px solid ${h}; background: ${t}; color: ${g}; white-space: nowrap;
    }
    .mlab-stability-pill.is-volatile { background: rgba(245,158,11,0.14); border-color: rgba(245,158,11,0.40); color: ${a?"#fcd34d":"#b45309"}; }
    .mlab-stability-pill.is-critical { background: rgba(244,63,94,0.16); border-color: rgba(244,63,94,0.48); color: ${a?"#fda4af":"#be123c"}; }
    .mlab-top-tip { font-size: 9px; color: ${p}; white-space: nowrap; }
    .mlab-close-btn {
      display: inline-grid; place-items: center; width: 20px; height: 20px;
      border: 1px solid transparent; border-radius: 5px; background: transparent;
      color: ${g}; font-size: 12px; cursor: pointer; padding: 0;
    }
    .mlab-close-btn:hover { background: ${r}; color: ${u}; border-color: ${h}; }

    /* \u7D27\u51D1 18 \u5217\u5468\u671F\u8868\uFF08overflow: visible + \u7559\u767D\u9632\u6B62\u56DB\u5468\u8FB9\u7F18\u5143\u7D20 hover \u653E\u5927\u6216\u53D1\u5149\u65F6\u88AB\u88C1\u5207\uFF09 */
    .mlab-table-wrap { overflow: visible; padding: 3px 2px 2px; }
    .mlab-grid { display: grid; grid-template-columns: repeat(18, minmax(0, 1fr)); gap: 2.5px; }
    .mlab-f-grid { margin-top: 5.5px; }
    .mlab-recess {
      grid-column: 3 / 13; grid-row: 1 / 4;
      display: flex; flex-direction: column; justify-content: center;
      padding: 1px 6px 1px 8px; pointer-events: none; overflow: hidden;
    }
    .mlab-recess-brand { font-size: 15px; font-weight: 700; letter-spacing: -0.02em; color: ${u}; }
    .mlab-recess-sub { font-size: 9.5px; color: ${g}; margin-top: 2px; line-height: 1.3; }
    .mlab-bio-card {
      display: flex; align-items: center; gap: 7px; padding: 4.5px 7px;
      border-radius: 8.5px; background: ${t}; border: 1px solid ${d};
    }
    .mlab-bio-badge {
      width: 32px; height: 32px; border-radius: 7px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      flex-shrink: 0; border: 1.5px solid ${d}; background: ${o}; color: ${u};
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
    .mlab-bio-head { display: flex; align-items: baseline; gap: 4px; font-size: 10.5px; color: ${u}; }
    .mlab-bio-en { font-size: 9px; color: ${g}; }
    .mlab-bio-tag { font-size: 8.5px; padding: 0.5px 4.5px; border-radius: 99px; background: ${a?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)"}; color: ${g}; }
    .mlab-bio-mass { font-size: 8.5px; color: ${p}; margin-left: auto; font-variant-numeric: tabular-nums; }
    .mlab-bio-intro {
      font-size: 9px; color: ${g}; margin-top: 1.5px; line-height: 1.25;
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
      background: ${s};
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 48%, ${d});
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
      color: ${u};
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
      font-size: 11px; font-weight: 700; color: ${u};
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
    .mlab-range-marker { display: grid; place-items: center; font-size: 7px; color: ${p}; }

    .mlab-cell {
      position: relative;
      appearance: none; aspect-ratio: 1; border-radius: 4.5px;
      border: 1px solid ${c}; background: ${o}; color: ${u};
      font-size: 9px; font-weight: 550; padding: 0;
      display: grid; place-items: center; cursor: pointer;
      transition: transform 120ms ease, background 120ms ease, border-color 120ms ease, box-shadow 130ms ease;
    }
    .mlab-cell:hover { transform: translateY(-1.5px) scale(1.12); background: ${r}; border-color: ${a?"rgba(255,255,255,0.28)":"rgba(99,102,241,0.45)"}; z-index: 2; }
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
    .flask-outline { stroke: ${a?"#7a7e87":"#94a3b8"}; }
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
      display: grid; place-items: center; font-size: 10px; font-weight: 700; color: ${u};
    }
    .mlab-slot.is-filled { border-style: solid; cursor: pointer; transition: transform 180ms ease, box-shadow 180ms ease; }
    .mlab-slot.is-channeling {
      transform: translateY(-2px) scale(1.09);
      box-shadow: 0 0 12px var(--sw-color, #8b5cf6), inset 0 0 8px rgba(255, 255, 255, 0.25);
    }
    .mlab-slot.tone-neutral { background: ${r}; border-color: ${d}; }
    .mlab-slot.tone-mint { background: rgba(20,184,166,0.22); border-color: #14b8a6; }
    .mlab-slot.tone-sky { background: rgba(56,189,248,0.22); border-color: #38bdf8; }
    .mlab-slot.tone-violet { background: rgba(168,85,247,0.24); border-color: #a855f7; }
    .mlab-slot.tone-coral { background: rgba(227,110,69,0.24); border-color: #e36e45; }
    .mlab-slot.tone-amber { background: rgba(245,158,11,0.22); border-color: #f59e0b; }
    .mlab-slot.tone-radio { background: rgba(200,201,70,0.24); border-color: #c8c946; }

    .mlab-target-preview {
      flex: 1; min-width: 0; display: flex; align-items: center; gap: 4px;
      font-size: 10px; color: ${g}; overflow: hidden;
    }
    .mlab-target-preview strong {
      color: ${u}; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .mlab-prev-arrow { color: ${a?"#5eead4":"#0f766e"}; font-weight: 700; flex-shrink: 0; }
    .mlab-prev-warn { color: ${a?"#fda4af":"#be123c"}; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mlab-mini-prog { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .mlab-mini-prog-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; }
    .mlab-mini-prog-lbl { color: ${u}; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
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
      background: ${a?"rgba(255, 255, 255, 0.035)":"rgba(15, 23, 42, 0.032)"};
      border: 1px solid ${h};
      transition: border-color 220ms ease, background 220ms ease;
    }
    .mlab-effort-deck[data-heat="low"] { --star-speed: 2.6; }
    .mlab-effort-deck[data-heat="medium"] { --star-speed: 1.85; }
    .mlab-effort-deck[data-heat="high"] {
      --star-speed: 1.3;
      border-color: ${a?"rgba(96, 165, 250, 0.24)":"rgba(37, 99, 235, 0.16)"};
    }
    .mlab-effort-deck[data-heat="xhigh"] {
      --star-speed: 0.92;
      border-color: ${a?"rgba(167, 139, 250, 0.28)":"rgba(124, 58, 237, 0.18)"};
    }

    .mlab-effort-bolt {
      display: inline-grid;
      place-items: center;
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      color: ${g};
      transition: color 200ms ease;
    }
    .mlab-effort-bolt svg { width: 12px; height: 12px; }
    .mlab-effort-deck[data-heat="low"] .mlab-effort-bolt { color: ${a?"#38bdf8":"#0284c7"}; }
    .mlab-effort-deck[data-heat="medium"] .mlab-effort-bolt { color: ${a?"#60a5fa":"#2563eb"}; }
    .mlab-effort-deck[data-heat="high"] .mlab-effort-bolt { color: ${a?"#60a5fa":"#1d6ef2"}; }
    .mlab-effort-deck[data-heat="xhigh"] .mlab-effort-bolt { color: ${a?"#c084fc":"#7c3aed"}; }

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
      color: ${a?"#60a5fa":"#2563eb"};
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
      transition: color 180ms ease, opacity 140ms ease;
    }
    .mlab-effort-name:hover { opacity: 0.80; }
    .mlab-effort-deck[data-heat="low"] .mlab-effort-name { color: ${a?"#7dd3fc":"#0284c7"}; }
    .mlab-effort-deck[data-heat="medium"] .mlab-effort-name { color: ${a?"#60a5fa":"#2563eb"}; }
    .mlab-effort-deck[data-heat="high"] .mlab-effort-name { color: ${a?"#60a5fa":"#1a6ce7"}; }
    .mlab-effort-deck[data-heat="xhigh"] .mlab-effort-name {
      background: linear-gradient(90deg, ${a?"#818cf8, #c084fc, #f472b6":"#4338ca, #7c3aed, #a855f7"});
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }
    .mlab-effort-name.is-fallback {
      background: none !important;
      color: ${a?"#fbbf24":"#b45309"} !important;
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
      background: ${l};
      box-shadow: inset 0 1px 1.5px rgba(15, 23, 42, ${a?"0.46":"0.11"});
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
      background: ${a?"rgba(203, 213, 225, 0.62)":"rgba(100, 116, 139, 0.62)"};
      box-shadow: 0 0 0 1.5px ${a?"rgba(15, 23, 42, 0.42)":"rgba(255, 255, 255, 0.78)"};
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
      border: 1.2px dashed ${a?"rgba(148, 163, 184, 0.52)":"rgba(100, 116, 139, 0.52)"};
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
        0 1.5px 4px rgba(15, 23, 42, ${a?"0.45":"0.22"}),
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
      color: ${p};
      font-size: 10px;
      font-weight: 550;
      cursor: pointer;
      white-space: nowrap;
      transition: background 140ms ease, color 140ms ease;
    }
    .mlab-chaos-btn:hover {
      background: rgba(244, 63, 94, ${a?"0.14":"0.08"});
      color: ${a?"#fda4af":"#be123c"};
    }
    .mlab-clear-btn:hover {
      background: ${r};
      color: ${u};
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
      background: ${a?"#1e2230":"#1e293b"} !important;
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
      background: ${i}; border: 1px solid ${d};
      border-radius: 10px; padding: 7px 10px;
      box-shadow: 0 14px 36px rgba(15, 23, 42, ${a?"0.68":"0.18"});
      color: ${u}; opacity: 0; transform: translateY(-5px);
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
    .mlab-toast-sub { font-size: 9.5px; color: ${g}; }
    @media (prefers-reduced-motion: reduce) {
      .mlab-panel.is-overload-shake,
      .mlab-flask-slot.is-detonating .mlab-flask-mount { animation: none; }
      .mlab-panel.is-detonating .mlab-flask-slot.is-detonating { transition: none; }
    }
  `}function ra(){for(let a of $r)for(let e of document.querySelectorAll(`#${a}`))e.remove();for(let a of document.querySelectorAll(`[${Tt}]`))a.remove()}function Hr(){let a=window.__AGY_PRISM_L2_CONFIG__;if(!a)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}ra();let e=[],i=(w,x,S,T)=>{w.addEventListener(x,S,T),e.push(()=>w.removeEventListener(x,S,T))},s=null,t=null,n=null,l=null,o=null,r=null,c=null,d=null,h=null,u=null,g=null,p="",m="",f=null,v=()=>{f={conversationId:Ce().conversationId||s?.session?.conversationId||"",baselineCompactions:s?.session?.compactionCount??0,beforeUsed:s?.session?.contextUsedTokens??0,startedAtMs:Date.now()},window.setTimeout(()=>ce(!1),1800),window.setTimeout(()=>ce(!1),4500)},y=gi.map(w=>w.id),b=Ys(ta,y,"prism"),M="comp",k="total",P=Ys(ia,["line","bar"],"line"),B=Ys(sa,["tokens","requests","cost"],"tokens"),I="all",W="requests",ee=new WeakSet,L=Bo(a.themeMode,a.flags.theme);e.push(L);let N=mt(a.themeMode),E=document.createElement("style");E.id=la,E.textContent=aa(N,a.flags.theme,a.themeMode,a.accentPreset),document.head.appendChild(E),e.push(()=>E.remove());let A=new _i({themeMode:a.themeMode,accentPreset:a.accentPreset,motionLevel:a.motionLevel||"full",enabled:!!a.flags.theme,auroraEnabled:!!(a.flags.theme||a.flags.taskProgress)});e.push(()=>A.destroy());let H=new zi({isDark:()=>mt(a.themeMode),accentPreset:a.accentPreset,motionLevel:a.motionLevel||"full",getComposerEl:()=>ti(null).composer}),K=w=>H.show(w);e.push(()=>H.destroy());let J=0,Q=new Li({isDark:()=>mt(a.themeMode),getThemeMode:()=>a.themeMode,isAnimated:()=>a.motionLevel!=="off",getHostModelContext:()=>{let w=Bt(null);return di(w)},applyModelSwitch:w=>{let x=Bt(null);return Vs(x,w)},captureOpenMenuControllers:w=>{let x=Bt(null);return Er([w,x])},captureTriggerOpenState:()=>{let w=Bt(null);if(!w)return()=>!1;let x=w.getAttribute("aria-expanded")==="true",S=w.hasAttribute("data-popup-open"),T=w.hasAttribute("data-open");return()=>{let R=Bt(w);return R?!!(x&&R.getAttribute("aria-expanded")==="false"||S&&!R.hasAttribute("data-popup-open")||T&&!R.hasAttribute("data-open")):!1}},reopenModelMenu:()=>{if(h)return;let x=document.querySelector(`[${Pt}]`)?.parentElement;if(x&&x.isConnected&&!x.hasAttribute("data-closed")&&!x.hasAttribute("data-ending-style")&&!x.hasAttribute("hidden")&&x.getBoundingClientRect().height>40)return;let S=Bt(null);!S||S.getAttribute("aria-expanded")==="true"||(J=performance.now()+340,S.click(),window.setTimeout(()=>{if(!S.isConnected||S.getAttribute("aria-expanded")==="true")return;let T=document.querySelector(`[${Pt}]`);if(T&&T.getBoundingClientRect().height>10)return;J=performance.now()+260;let R=S.getBoundingClientRect(),O=R.left+R.width/2,z=R.top+R.height/2;S.dispatchEvent(new PointerEvent("pointerdown",{bubbles:!0,cancelable:!0,button:0,clientX:O,clientY:z})),S.dispatchEvent(new MouseEvent("mousedown",{bubbles:!0,cancelable:!0,button:0,clientX:O,clientY:z})),S.dispatchEvent(new PointerEvent("pointerup",{bubbles:!0,cancelable:!0,button:0,clientX:O,clientY:z})),S.dispatchEvent(new MouseEvent("mouseup",{bubbles:!0,cancelable:!0,button:0,clientX:O,clientY:z})),S.click()},46))},onModelSwitched:()=>{window.setTimeout(()=>ce(!0),120)}});Q.start(),e.push(()=>Q.destroy());let F=null;if(a.flags.mascot){F=new Xi({species:a.flags.mascotSpecies||"prism-sprite",duo:!!a.flags.mascotDuo,roster:Array.isArray(a.flags.mascotRoster)?a.flags.mascotRoster:void 0,model:a.flags.mascotModel||"auto",effort:a.flags.mascotEffort||"low",isDark:N,animated:a.motionLevel!=="off",onWarmupAssistant:x=>{typeof window.__agyPrismLayer2Bridge=="function"&&window.__agyPrismLayer2Bridge(JSON.stringify({docGen:a.docGen,type:"mascot_warmup",model:x.model,effort:x.effort}))},onAskAssistant:x=>{if(typeof window.__agyPrismLayer2Bridge!="function"){F?.receiveAssistantReply({requestId:x.requestId,reply:"\u5BA0\u7269\u52A9\u7406\u6865\u63A5\u6682\u672A\u5C31\u7EEA\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5 \u2726",modelUsed:"offline"});return}let S=Ce();window.__agyPrismLayer2Bridge(JSON.stringify({docGen:a.docGen,type:"mascot_ask",requestId:x.requestId,kind:x.kind,species:x.species,duo:x.duo,roster:x.roster,question:x.question,model:x.model,effort:x.effort,conversationId:S.conversationId,isNewChat:S.isNewChat}))}}),e.push(()=>{F?.destroy(),F=null});let w=x=>{let S=x;return!S?.closest||S.closest('[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"]')?!1:!!S.closest('[data-lexical-editor="true"], [contenteditable="true"]')};i(document,"input",x=>{w(x.target)&&F?.notifyUserTyping("type")},!0),i(document,"keydown",x=>{let S=x;S.key==="Enter"&&!S.shiftKey&&!S.metaKey&&!S.ctrlKey&&!S.altKey&&!S.isComposing&&w(S.target)&&F?.notifyUserTyping("submit")},!0)}let le=0,he=null,ae=()=>{let w=document.title.replace(/^\(\d+\)\s+/,"");document.title=le>0?`(${le}) ${w}`:w},V=()=>{le>0&&(le=0,ae())};i(window,"focus",V),i(document,"visibilitychange",()=>{document.hidden||V()}),e.push(()=>{le=0,ae()});let Me=new Hi;if(a.customLocalePack&&uo(a.customLocalePack),a.localization?.enabled&&a.localization.translateHostUi&&a.localization.locale!=="en"){let w=a.customLocalePack&&a.customLocalePack.code.toLowerCase()===a.localization.locale.toLowerCase()?a.customLocalePack:mo(a.localization.locale);Me.apply(w)}window.__agyPrismLayer2GetI18nStats=()=>Me.getStats(),e.push(()=>{Me.destroy(),delete window.__agyPrismLayer2GetI18nStats});let Ce=()=>{let x=location.pathname.match(/\/c\/([a-zA-Z0-9_-]{8,})/)?.[1],S=document.querySelector('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]'),T=di(S)?.conversationId,R=!!document.querySelector('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]'),O=x||T,z=!x&&!R,re=z?`new:${location.pathname}${location.search}`:`cid:${O||location.pathname}`;return{conversationId:z?void 0:O,isNewChat:z,routeKey:re}},Oe=()=>{s&&(s={...s,session:null,taskProgress:null}),he=null;for(let w of document.querySelectorAll(`[${Tt}]`))Et(w);t&&c&&c(),F?.setTaskRunning(!1),F?.setMood("idle"),F?.syncConversationProgress({phase:"idle",completedSteps:0,totalSteps:0,percent:null,toolCallCount:0,isNewChat:!0}),A.setHorizonState("idle"),A.setStreamingTps(null)},ce=(w=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let x=Ce();x.routeKey!==p&&(p=x.routeKey,Oe()),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:a.docGen,type:"pull_metrics",forceRefresh:w,conversationId:x.conversationId,isNewChat:x.isNewChat}))}catch{}},xe=()=>{d?.destroy(),d=null,c=null,m="",n&&(n.setAttribute("aria-expanded","false"),n=null),l=null,o=null,r=null,t&&(t.remove(),t=null)},ve=!1,Be=null,st=null,Le=null,ot=w=>{let x=js();if(!(!!x||ci(w)))return;let T=Pr([x,w]);for(let R of T)try{R()}catch{}if(ci(w)){ve=!0;try{document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:!0}))}finally{ve=!1}}},gt=w=>{Be?.();let x=[],S=()=>{if(!h){O();return}ci(w)&&ot(w)},T=new MutationObserver(()=>S());T.observe(w,{attributes:!0,attributeFilter:["aria-expanded"]});let R=new MutationObserver(()=>S());document.body&&R.observe(document.body,{childList:!0});let O=()=>{T.disconnect(),R.disconnect();for(let z of x)window.clearTimeout(z);x.length=0,Be===O&&(Be=null)};x.push(window.setTimeout(S,16),window.setTimeout(S,72),window.setTimeout(S,180),window.setTimeout(S,360),window.setTimeout(O,Tr)),Be=O},Ye=null,at=null,nt=null,rt=null,lt=()=>{at!==null&&(cancelAnimationFrame(at),at=null),nt!==null&&(window.clearTimeout(nt),nt=null),Ye&&(Ye.remove(),Ye=null);for(let w of document.querySelectorAll(`#${Ks}`))w.remove()};e.push(lt);let bt=(w,x,S,T)=>{lt();let R=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??!1,O=x.querySelector(".mlab-sparkle"),z=x.querySelector(".mlab-panel");if(!O)return;if(a.motionLevel==="off"||R){O.classList.remove("is-awaiting-landing"),O.classList.add("is-landed");return}let re=0,te=0,de=O;for(;de&&de!==x;)re+=de.offsetLeft,te+=de.offsetTop,de=de.offsetParent;let ie=x.offsetWidth||548,Te=x.offsetHeight||340,_=window.innerHeight-T-Te,Y=S+re+(O.offsetWidth||24)*.5,me=_+te+(O.offsetHeight||24)*.5,fe=Math.max(96,Math.min(window.innerWidth-96,S+ie*.5)),be=Math.max(96,Math.min(window.innerHeight-120,_+Te*.44));O.classList.add("is-awaiting-landing");let Pe=document.createElement("div");Pe.id=Ks,Pe.style.cssText="position:fixed;inset:0;z-index:2147483090;pointer-events:none;";let oe=Pe.attachShadow({mode:"open"});oe.innerHTML=`
      <style>
        *, *::before, *::after { box-sizing: border-box; }
        .gfly-halo {
          position: fixed;
          left: 0;
          top: 0;
          width: 210px;
          height: 210px;
          border-radius: 50%;
          pointer-events: none;
          opacity: 0;
          will-change: transform, opacity;
          background:
            radial-gradient(circle, rgba(250, 245, 255, 0.88) 0%, rgba(168, 85, 247, 0.48) 30%, rgba(124, 58, 237, 0.30) 58%, rgba(99, 102, 241, 0.14) 76%, transparent 100%);
          filter: blur(10px);
        }
        .gfly-rays {
          position: fixed;
          left: 0;
          top: 0;
          width: 240px;
          height: 240px;
          pointer-events: none;
          opacity: 0;
          will-change: transform, opacity;
          background:
            radial-gradient(ellipse 50% 2.6% at 50% 50%, rgba(255, 255, 255, 0.96) 0%, rgba(192, 132, 252, 0.78) 46%, transparent 100%),
            radial-gradient(ellipse 2.6% 50% at 50% 50%, rgba(255, 255, 255, 0.96) 0%, rgba(147, 51, 234, 0.78) 46%, transparent 100%);
        }
        /* \u5916\u5C42\u8D1F\u8D23\u5B9A\u4F4D/\u7F29\u653E/\u900F\u660E\u5EA6\u4E0E 3D \u900F\u89C6\uFF0C\u4E0D\u653E filter \u4EE5\u514D\u6241\u5E73\u5316\u5185\u90E8 preserve-3d */
        .gfly-stage {
          position: fixed;
          left: 0;
          top: 0;
          width: 140px;
          height: 140px;
          pointer-events: none;
          opacity: 0;
          perspective: 760px;
          will-change: transform, opacity;
        }
        .gfly-star-3d {
          position: relative;
          width: 100%;
          height: 100%;
          transform-style: preserve-3d;
          will-change: transform;
        }
        .gfly-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }
        /* 5 \u5C42\u771F\u5B9E Z \u8F74\u539A\u5EA6\u7D2B\u6C34\u6676\u5B9E\u4F53\u5806\u53E0\uFF1A\u4FA7\u8F6C\u81F3 90\xB0 \u65F6\u4F9D\u7136\u5448\u73B0\u6E05\u6670 12px \u7D2B\u6676\u539A\u58C1\u800C\u4E0D\u6210\u7EB8\u7247 */
        .gfly-layer-back {
          transform: translateZ(-6px) rotateY(180deg);
          filter: drop-shadow(0 6px 16px rgba(59, 7, 100, 0.46));
        }
        .gfly-layer-d1 { transform: translateZ(-3.5px); }
        .gfly-layer-core { transform: translateZ(0px); }
        .gfly-layer-d2 { transform: translateZ(3.5px); }
        .gfly-layer-front {
          transform: translateZ(6px);
          filter:
            drop-shadow(0 0 14px rgba(168, 85, 247, 0.88))
            drop-shadow(0 0 28px rgba(192, 132, 252, 0.62));
        }
        .gfly-layer-glare {
          transform: translateZ(6.8px);
          opacity: 0;
          filter: drop-shadow(0 0 12px rgba(255, 255, 255, 0.95));
        }
        .gfly-trail {
          position: fixed;
          left: 0;
          top: 0;
          width: 140px;
          height: 140px;
          pointer-events: none;
          opacity: 0;
          perspective: 760px;
          will-change: transform, opacity;
          filter:
            drop-shadow(0 0 14px rgba(168, 85, 247, 0.78))
            drop-shadow(0 0 24px rgba(139, 92, 246, 0.52));
        }
        svg { width: 100%; height: 100%; display: block; }
      </style>
      <div class="gfly-halo"></div>
      <div class="gfly-rays"></div>
      <div class="gfly-trail gfly-trail-3">${yt("gfly-svg-t3")}</div>
      <div class="gfly-trail gfly-trail-2">${yt("gfly-svg-t2")}</div>
      <div class="gfly-trail gfly-trail-1">${yt("gfly-svg-t1")}</div>
      <div class="gfly-stage">
        <div class="gfly-star-3d">
          <div class="gfly-layer gfly-layer-back">${yt("gfly-svg-back")}</div>
          <div class="gfly-layer gfly-layer-d1">${Zt("gfly-svg-d1","#4C1D95")}</div>
          <div class="gfly-layer gfly-layer-core">${Zt("gfly-svg-core","#7E22CE")}</div>
          <div class="gfly-layer gfly-layer-d2">${Zt("gfly-svg-d2","#9333EA")}</div>
          <div class="gfly-layer gfly-layer-front">${yt("gfly-svg-front")}</div>
          <div class="gfly-layer gfly-layer-glare">${Zt("gfly-svg-glare","#FAF5FF")}</div>
        </div>
      </div>
    `,document.body.appendChild(Pe),Ye=Pe;let D=oe.querySelector(".gfly-halo"),G=oe.querySelector(".gfly-rays"),Z=oe.querySelector(".gfly-stage"),X=oe.querySelector(".gfly-star-3d"),Ie=oe.querySelector(".gfly-layer-glare"),ke=oe.querySelector(".gfly-trail-1"),Ae=oe.querySelector(".gfly-trail-2"),Ne=oe.querySelector(".gfly-trail-3"),Fe=1200,et=2500,Ge=3700,Ke=performance.now(),Ue=(Je,ye,ct)=>{let ft=Math.max(0,Math.min(Ge,Je));if(ft<=Fe){let vt=ft/Fe,Xt=1-Math.pow(1-vt,3),Qi=Math.sin(vt*Math.PI)*.08,es=w.x+(fe-w.x)*Xt,ts=w.y+(be-w.y)*Xt-Math.sin(vt*Math.PI)*30,Js=.14+Xt*.99+Qi,is=0,ss=10-Xt*2,ga=Math.min(1,vt*2.2);return{x:es,y:ts,scale:Js,rotY:is,tiltX:ss,op:ga,phase:"bloom",flyT:0}}if(ft<=et){let vt=(ft-Fe)/(et-Fe),Xt=Math.sin(vt*Math.PI*2)*.04,Qi=fe,es=be-Math.sin(vt*Math.PI)*5,ts=1.13+Xt,is=(vt-Math.sin(vt*Math.PI*2)*.025)*360,ss=8+Math.sin(vt*Math.PI*2)*3.5;return{x:Qi,y:es,scale:ts,rotY:is,tiltX:ss,op:1,phase:"spin",flyT:0}}let Re=(ft-et)/(Ge-et),qe=Math.max(0,Math.min(1,Re)),We=qe<.5?2*qe*qe:1-Math.pow(-2*qe+2,2)/2,tt=1-We,Yt=(fe+ye)*.5-48,Zi=Math.min(be,ct)-68,hi=tt*tt*fe+2*tt*We*Yt+We*We*ye,ha=tt*tt*be+2*tt*We*Zi+We*We*ct,pa=1.13*Math.pow(.16/1.13,We),ua=360,ma=8*(1-We),fa=qe>.95?Math.max(0,1-(qe-.95)/.05):1;return{x:hi,y:ha,scale:pa,rotY:ua,tiltX:ma,op:fa,phase:"shrink",flyT:qe}},He=()=>{if(!h||!Ye){lt();return}let Je=performance.now()-Ke;if(Je>=360&&O.isConnected){let Re=O.getBoundingClientRect();Re.width>0&&Re.height>0&&(Y=Re.left+Re.width*.5,me=Re.top+Re.height*.5)}let ye=Ue(Je,Y,me),ct=Math.pow(Math.abs(Math.sin(ye.rotY*Math.PI/90)),3);if(D){let Re=ye.phase==="bloom"?ye.op*.8:ye.phase==="spin"?.78+ct*.18:Math.max(0,(1-ye.flyT*1.05)*.78),qe=ye.scale*(1.14+ct*.08);D.style.opacity=Re.toFixed(2),D.style.transform=`translate3d(${ye.x.toFixed(1)}px, ${ye.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${qe.toFixed(3)})`}if(G){let Re=ye.phase==="bloom"?ye.op*.78:ye.phase==="spin"?.58+ct*.36:Math.max(0,(1-ye.flyT*1.35)*.72);G.style.opacity=Re.toFixed(2),G.style.transform=`translate3d(${ye.x.toFixed(1)}px, ${ye.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(ye.scale*(.98+ct*.2)).toFixed(3)})`}Z&&(Z.style.opacity=ye.op.toFixed(2),Z.style.transform=`translate3d(${ye.x.toFixed(1)}px, ${ye.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${ye.scale.toFixed(3)})`),X&&(X.style.transform=`rotateX(${ye.tiltX.toFixed(1)}deg) rotateY(${ye.rotY.toFixed(1)}deg)`),Ie&&(Ie.style.opacity=(ct*.36).toFixed(2));let ft=[[ke,75,.48],[Ae,155,.3],[Ne,235,.18]];for(let[Re,qe,We]of ft){if(!Re)continue;if(ye.phase!=="shrink"||Je-qe<et){Re.style.opacity="0";continue}let tt=Ue(Je-qe,Y,me),Yt=Math.max(0,1-ye.flyT*.92);Re.style.opacity=(We*Yt).toFixed(2),Re.style.transform=`translate3d(${tt.x.toFixed(1)}px, ${tt.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(tt.scale*.86).toFixed(3)}) rotateY(${tt.rotY.toFixed(1)}deg)`}if(Je>=Ge){lt(),O.classList.remove("is-awaiting-landing"),O.classList.add("is-landed"),z?.classList.add("is-star-landed"),A.triggerPrismBurst(Y,me,18),nt=window.setTimeout(()=>{nt=null,z?.classList.remove("is-star-landed")},760);return}at=requestAnimationFrame(He)};at=requestAnimationFrame(He)},U=()=>{lt(),Be?.(),u?.destroy(),u=null,h&&(h.remove(),h=null);for(let w of document.querySelectorAll(`#${ji}`))w.remove()},j=()=>{g&&(g.remove(),g=null)};e.push(xe,U,j);let pe=(w,x,S,T)=>{if(t&&n===w&&r===T){xe();return}t&&xe(),U(),j();let R=document.createElement("div");R.id=ca,R.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none;";let O=R.attachShadow({mode:"open"});document.body.appendChild(R),t=R,n=w,l=x,o=S,r=T,w.setAttribute("aria-expanded","true");let z=()=>{if(!r)return;let re=mt(a.themeMode),te=s?.session??null,de=(te?.modelName&&te.modelName!=="Unknown"?te.modelName:"")||(o?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",ie=x.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),Te=ie?ie.getBoundingClientRect():x.getBoundingClientRect(),_=Math.min(Ws(r),window.innerWidth-24),Y=Te.left+(Te.width-_)*.5,me=Math.max(12,Math.min(window.innerWidth-_-12,Y)),fe=Math.max(12,window.innerHeight-Te.top+10),be=Math.max(320,Math.min(window.innerHeight-24,Te.top-14)),Pe=Math.min(Zo,be),oe=Jo({kind:r,isDark:re,themeMode:a.themeMode,session:te,taskProgress:s?.taskProgress??null,quotaGroups:s?.groups??[],quotaState:s?.quotaState??"unknown",modelLabel:de,vizStyle:b,subTrack:M,trendMode:k,speedChart:P,heatmapMetric:B,usageFilter:I,usageView:W,compactNotice:m});d?.destroy(),d=null,O.innerHTML=`
        <style>${Qo(re,r,a.themeMode)}</style>
        <section class="cv-panel" data-pop-kind="${r}" style="left:${me}px;bottom:${fe}px;height:${Pe}px;" role="dialog">
          <div class="cv-body">${oe}</div>
        </section>
      `;for(let D of O.querySelectorAll("[data-pop-switch]"))D.addEventListener("click",()=>{let G=D.dataset.popSwitch;!G||G===r||(r=G,z())});if(r==="speed"){let D=O.querySelector('[data-speed-interactive="1"]'),G=D?.querySelector("svg"),Z=D?.querySelector(".cv-speed-tip"),X=D?.querySelector(".cv-crosshair"),Ie=D?[...D.querySelectorAll(".cv-speed-hit")]:[];if(D&&G&&Z&&Ie.length>0){let ke=Number(D.dataset.vbW||"510"),Ae=Number(D.dataset.vbH||"78"),Ne=null,Fe=()=>{Ne&&(Ne.classList.remove("is-hovered"),Ne=null),X&&(X.style.display="none"),Z.style.display="none"};D.addEventListener("pointermove",et=>{let Ge=G.getBoundingClientRect();if(Ge.width<=0||Ge.height<=0)return;let Ke=(et.clientX-Ge.left)/Ge.width*ke,Ue=null,He=1/0;for(let Re of Ie){let qe=Number(Re.dataset.ptX||"0"),We=Math.abs(qe-Ke);We<He&&(He=We,Ue=Re)}if(!Ue)return;Ne!==Ue&&(Ne?.classList.remove("is-hovered"),Ne=Ue,Ne.classList.add("is-hovered"));let Je=Number(Ue.dataset.ptX||"0"),ye=Number(Ue.dataset.ptY||"20");X&&(X.setAttribute("x1",Je.toFixed(1)),X.setAttribute("x2",Je.toFixed(1)),X.style.display="");let ct=Math.max(82,Math.min(Ge.width-82,Je/ke*Ge.width)),ft=Math.max(30,ye/Ae*Ge.height-6);Z.innerHTML=`<div>\u7B2C <strong>#${Ue.dataset.ptIdx}</strong> \u8F6E ${Ue.dataset.ptClock||""} \xB7 <strong>${Ue.dataset.ptTps} tok/s</strong></div><div>\u9996\u5B57 ${Ue.dataset.ptTtft} \xB7 \u8017\u65F6 ${Ue.dataset.ptDur} \xB7 \u8F93\u51FA ${Ue.dataset.ptOut}</div>`,Z.style.left=`${ct.toFixed(1)}px`,Z.style.top=`${ft.toFixed(1)}px`,Z.style.display="block"}),D.addEventListener("pointerleave",Fe)}}if(r==="context"){let D=O.querySelector('[data-ctx-interactive="1"]'),G=D?.querySelector("svg"),Z=D?.querySelector(".cv-speed-tip"),X=D?.querySelector(".cv-crosshair"),Ie=D?[...D.querySelectorAll(".cv-ctx-hit")]:[];if(D&&G&&Z&&Ie.length>0){let Ae=Number(D.dataset.vbW||"510"),Ne=Number(D.dataset.vbH||"76"),Fe=null,et=()=>{Fe&&(Fe.classList.remove("is-hovered"),Fe=null),X&&(X.style.display="none"),Z.style.display="none"};D.addEventListener("pointermove",Ge=>{let Ke=G.getBoundingClientRect();if(Ke.width<=0||Ke.height<=0)return;let Ue=(Ge.clientX-Ke.left)/Ke.width*Ae,He=null,Je=1/0;for(let Yt of Ie){let Zi=Number(Yt.dataset.ptX||"0"),hi=Math.abs(Zi-Ue);hi<Je&&(Je=hi,He=Yt)}if(!He)return;Fe!==He&&(Fe?.classList.remove("is-hovered"),Fe=He,Fe.classList.add("is-hovered"));let ye=Number(He.dataset.ptX||"0"),ct=Number(He.dataset.ptY||"20");X&&(X.setAttribute("x1",ye.toFixed(1)),X.setAttribute("x2",ye.toFixed(1)),X.style.display="");let ft=Math.max(88,Math.min(Ke.width-88,ye/Ae*Ke.width)),Re=Math.max(30,ct/Ne*Ke.height-6),qe=Number(He.dataset.ptPct||"0")>0?` (${He.dataset.ptPct}%)`:"",We=He.dataset.ptDrop==="1"?`\u538B\u7F29\u91CA\u653E ${He.dataset.ptDelta}`:`\u672C\u8F6E\u53D8\u5316 ${He.dataset.ptDelta}`,tt=He.dataset.ptTps?` \xB7 ${He.dataset.ptTps}`:"";Z.innerHTML=`<div>\u7B2C <strong>#${He.dataset.ptIdx}</strong> \u8F6E ${He.dataset.ptClock||""} \xB7 <strong>${He.dataset.ptUsed}</strong>${qe}</div><div>${We}${tt}</div>`,Z.style.left=`${ft.toFixed(1)}px`,Z.style.top=`${Re.toFixed(1)}px`,Z.style.display="block"}),D.addEventListener("pointerleave",et)}let ke=O.querySelector('[data-viz-stage="1"]');ke&&(d=new fi(ke,b),d.update({pct:te?.contextUsagePercent??0,usedTokens:te?.contextUsedTokens??0,maxTokens:te?.contextMaxTokens??0,cacheHitRate:te?.cacheHitRate??0,categories:te?.categories??[],isDark:re,animated:a.vialAnimation}))}O.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>ce(!0)),O.querySelector('[data-act="close"]')?.addEventListener("click",()=>xe()),O.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{let D=o||l||x;xe(),Ee(D)}),O.querySelector('[data-act="compact"]')?.addEventListener("click",()=>{let D=l||x;xe(),$i(D).then(G=>{K(G.message),G.ok&&v()})});for(let D of O.querySelectorAll("[data-viz]"))D.addEventListener("click",()=>{let G=D.dataset.viz;!G||G===b||(b=G,Xs(ta,G),z())});for(let D of O.querySelectorAll("[data-subtrack]"))D.addEventListener("click",()=>{let G=D.dataset.subtrack;!G||G===M||(M=G,z())});for(let D of O.querySelectorAll("[data-trend]"))D.addEventListener("click",()=>{let G=D.dataset.trend;!G||G===k||(k=G,z())});for(let D of O.querySelectorAll("[data-speedchart]"))D.addEventListener("click",()=>{let G=D.dataset.speedchart;!G||G===P||(P=G,Xs(ia,G),z())});for(let D of O.querySelectorAll("[data-hm]"))D.addEventListener("click",()=>{let G=D.dataset.hm;!G||G===B||(B=G,Xs(sa,G),z())});for(let D of O.querySelectorAll("[data-ufilter]"))D.addEventListener("click",()=>{let G=D.dataset.ufilter;!G||G===I||(I=G,W!=="requests"&&(W="requests"),z())});for(let D of O.querySelectorAll("[data-uview]"))D.addEventListener("click",()=>{let G=D.dataset.uview;!G||G===W||(W=G,z())})};c=z,z(),ce(!1)},Ee=w=>{if(h){U();return}xe(),j(),Le?.dismissTransientHint(),ot(w),document.activeElement===w&&w.blur();for(let be of document.querySelectorAll(`#${ji}`))be.remove();let x=mt(a.themeMode),S=document.createElement("div");S.id=ji,S.style.cssText="position:fixed;inset:0;z-index:2147483050;pointer-events:none;";let T=S.attachShadow({mode:"open"}),R=document.createElement("style");R.textContent=Ar(x,a.themeMode);let O=document.createElement("div");O.className="mlab-popup";let z=w.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),re=w.getBoundingClientRect(),te=z?z.getBoundingClientRect():re,de=Math.min(548,window.innerWidth-24),ie=te.left+(te.width-de)*.5,Te=Math.max(12,Math.min(window.innerWidth-de-12,ie)),_=Math.max(12,window.innerHeight-te.top+10),Y=Math.max(24,Math.min(de-24,re.left+re.width*.5-Te));O.style.left=`${Te}px`,O.style.bottom=`${_}px`,O.style.transformOrigin=`${Math.round(Y)}px bottom`,A.triggerPrismBurst(re.left+re.width*.5,re.top+re.height*.35,28),T.appendChild(R),T.appendChild(O),document.body.appendChild(S),h=S,st?.markModelLabOpened(performance.now()),gt(w),u=new yi(O,{onModelPicked:(be,Pe,oe,D)=>{let G=Vs(w,{targetLabel:be,targetModelId:D,targetEffort:Pe});return G.ok&&window.setTimeout(()=>ce(!0),160),G},onClose:()=>U()}),u.setAnimated(!0);let me=di(w);if(s?.models&&u.setModels(s.models),me&&me.modelOptions.length>0){let be=me.modelOptions.filter(oe=>!!oe.label&&!oe.disabled).map(oe=>{let D=oe.quotaInfo,G=typeof D?.remainingFraction=="number"?Number((Math.max(0,Math.min(1,D.remainingFraction))*100).toFixed(1)):null;return{label:String(oe.label||""),modelId:oe.modelId?String(oe.modelId):void 0,tagTitle:oe.tagTitle?String(oe.tagTitle):void 0,remainingPercent:G}}),Pe=me.selectedModel?.label||w.getAttribute("data-model-label")||(w.textContent||"").trim();u.setHostModelChoices(be,Pe)}let fe=rt;rt=null,fe&&bt(fe,O,Te,_),ce(!1)},_e=null,Xe=null,_t=(w=!1)=>{if(Xe!==null&&(cancelAnimationFrame(Xe),Xe=null),!_e)return;let x=_e;_e=null,w&&x.shadowRoot?(x.shadowRoot.querySelector(".hold-aura")?.classList.add("is-burst"),x.shadowRoot.querySelector(".hold-frame")?.classList.add("is-burst"),x.shadowRoot.querySelector(".hold-gemini-star")?.classList.add("is-burst"),x.shadowRoot.querySelectorAll(".hold-gemini-sat").forEach(S=>S.classList.add("is-burst")),x.shadowRoot.querySelector(".hold-shockwave-primary")?.classList.add("is-burst"),x.shadowRoot.querySelector(".hold-shockwave-secondary")?.classList.add("is-burst"),x.shadowRoot.querySelector(".hold-starburst")?.classList.add("is-burst"),window.setTimeout(()=>x.remove(),1520)):(rt=null,x.remove())};e.push(()=>_t(!1));let Ut=w=>{_t(!1);let x=mt(a.themeMode),S=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??!1,T=a.motionLevel==="off"||S?"off":"on",R=w.getBoundingClientRect(),O=getComputedStyle(w).borderRadius?.trim()||"",z=!O||/^(?:0(?:px|%|em|rem)?\s*)+$/.test(O)?"8px":O,re=document.createElement("div");re.id=da,re.style.cssText="position:fixed;inset:0;z-index:2147483080;pointer-events:none;";let te=re.attachShadow({mode:"open"}),de=R.left+R.width*.5,ie=R.top+R.height*.5,Te=R.height*.5;te.innerHTML=`
      <style>${Lr(x)}</style>
      <div class="hold-aura" data-motion="${T}"></div>
      <div class="hold-frame" role="progressbar" aria-label="\u957F\u6309\u84C4\u80FD\u5F00\u542F\u5143\u7D20\u5B9E\u9A8C\u53F0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-motion="${T}">
        <div class="hold-ring-spin" aria-hidden="true"></div>
        <div class="hold-fill-track">
          <div class="hold-fill">
            <div class="hold-fill-shimmer"></div>
            <div class="hold-prism-grid"></div>
          </div>
          <div class="hold-fill-edge">
            <div class="hold-edge-flare"></div>
          </div>
        </div>
        <div class="hold-frame-flash" aria-hidden="true"></div>
      </div>
      <div class="hold-shockwave hold-shockwave-primary" data-motion="${T}" style="left:${de}px;top:${ie}px;"></div>
      <div class="hold-shockwave hold-shockwave-secondary" data-motion="${T}" style="left:${de}px;top:${ie}px;"></div>
      <div class="hold-starburst" data-motion="${T}" style="left:${de}px;top:${ie}px;"></div>
      <div class="hold-gemini-sat hold-gemini-sat-1" data-motion="${T}">${yt("hold-gemini-sat-svg-1")}</div>
      <div class="hold-gemini-sat hold-gemini-sat-2" data-motion="${T}">${yt("hold-gemini-sat-svg-2")}</div>
      <div class="hold-gemini-star" data-motion="${T}">${yt("hold-gemini-star-svg")}</div>
    `,document.body.appendChild(re),_e=re;let _=te.querySelector(".hold-aura"),Y=te.querySelector(".hold-frame"),me=te.querySelector(".hold-fill"),fe=te.querySelector(".hold-prism-grid"),be=te.querySelector(".hold-fill-edge"),Pe=te.querySelector(".hold-edge-flare"),oe=te.querySelector(".hold-gemini-star"),D=te.querySelector(".hold-gemini-sat-1"),G=te.querySelector(".hold-gemini-sat-2");return _&&(_.style.left=`${R.left-6}px`,_.style.top=`${R.top-6}px`,_.style.width=`${R.width+12}px`,_.style.height=`${R.height+12}px`),Y&&(Y.style.left=`${R.left}px`,Y.style.top=`${R.top}px`,Y.style.width=`${R.width}px`,Y.style.height=`${R.height}px`,Y.style.borderRadius=z),Z=>{let X=Math.max(0,Math.min(1,Z)),Ie=Math.round(X*100);if(me&&(me.style.clipPath=`inset(0 ${((1-X)*100).toFixed(2)}% 0 0)`),fe){let ke=X<.35?0:Math.min(.85,(X-.35)*1.35);fe.style.opacity=ke.toFixed(2)}if(_&&(_.style.opacity=(.14+X*.84).toFixed(2),_.classList.toggle("is-hot",X>=.55),T!=="off")){let ke=.96+X*.11;_.style.transform=`scale(${ke.toFixed(3)})`}if(be){let ke=X>.01&&X<.99;if(be.style.opacity=ke?"1":"0",ke){let Ae=X*R.width;if(be.style.transform=`translate3d(${Ae.toFixed(1)}px, 0, 0) translateX(-100%)`,Pe){let Ne=.72+X*.68;Pe.style.transform=`translate(-50%, -50%) scale(${Ne.toFixed(2)})`}T!=="off"&&A.emitHoldChargeSpark(R.left+Ae,ie,de,X,Te)}}if(oe){let ke=R.left+Math.max(12,Math.min(R.width-8,X*R.width)),Ae=R.top-12-Math.sin(X*Math.PI)*6;rt={x:ke,y:Ae};let Ne=X<=.01?0:Math.min(1,X*5),Fe=.56+X*.72+(X>.75?(X-.75)*.32:0),et=T==="off"?0:X*360;if(oe.style.opacity=Ne.toFixed(2),oe.style.transform=`translate3d(${ke.toFixed(1)}px, ${Ae.toFixed(1)}px, 0) translate(-50%, -50%) perspective(260px) scale(${Fe.toFixed(3)}) rotateY(${et.toFixed(1)}deg)`,oe.classList.toggle("is-hot",X>=.55),D){let Ge=X<.2?0:Math.min(.92,(X-.2)*1.4),Ke=.55+X*.55;D.style.opacity=Ge.toFixed(2),D.style.transform=`translate3d(${(ke-22).toFixed(1)}px, ${(Ae-12).toFixed(1)}px, 0) translate(-50%, -50%) perspective(220px) scale(${Ke.toFixed(2)}) rotateY(${(-et*.75).toFixed(1)}deg)`}if(G){let Ge=X<.42?0:Math.min(.86,(X-.42)*1.7),Ke=.5+X*.6;G.style.opacity=Ge.toFixed(2),G.style.transform=`translate3d(${(ke+20).toFixed(1)}px, ${(Ae-10).toFixed(1)}px, 0) translate(-50%, -50%) perspective(220px) scale(${Ke.toFixed(2)}) rotateY(${(et*.9).toFixed(1)}deg)`}}if(Y)if(Y.setAttribute("aria-valuenow",String(Ie)),Y.classList.toggle("is-hot",X>=.55),Y.classList.toggle("is-overcharge",X>=.78),T!=="off"&&X>.62&&X<1){let ke=1+(X-.62)*.085;Y.style.transform=`scale(${ke.toFixed(4)})`}else T!=="off"&&X<=.62&&(Y.style.transform="")}},$t=w=>{let x=w;for(let S=0;S<5;S++){let T=x.parentElement;if(!T||T===document.body)break;let R=getComputedStyle(T);if((R.display==="flex"||R.display==="inline-flex")&&R.flexDirection!=="column"&&R.flexDirection!=="column-reverse")return{container:T,anchorNode:x};x=T}return w.parentElement?{container:w.parentElement,anchorNode:w}:null},Ct=(w,x,S)=>{let T=w.shadowRoot?.querySelector(".bar");if(!T)return;let R=typeof S=="number"&&S>0?S:x?.getBoundingClientRect().width||window.innerWidth,O=R<420?"minimal":R<520?"compact":"full";T.dataset.density!==O&&(T.dataset.density=O)},Et=w=>{let x=w.shadowRoot;if(!x)return;let S=mt(a.themeMode),T=s?.session,R=!!(T&&T.contextMaxTokens>0),O=T?.contextUsagePercent??0,z=T?.contextUsedTokens??0,re=T?.contextMaxTokens??0,te=T?.streamingTps??null,ie=2*Math.PI*6.5,Te=x.querySelector(".unit-ctx"),_=x.querySelector(".ctx-ring-fg"),Y=x.querySelector(".ctx-val");if(_)if(!R)_.setAttribute("stroke-dasharray","3.4 3.41"),_.setAttribute("stroke-dashoffset","0"),_.setAttribute("stroke",S?"#d4d4d8":"#64748b");else{let X=Math.max(.02,Math.min(1,O/100)),Ie=dt(O).mid;_.setAttribute("stroke-dasharray",ie.toFixed(2)),_.setAttribute("stroke-dashoffset",(ie*(1-X)).toFixed(2)),_.setAttribute("stroke",Ie)}if(Y&&(Y.textContent=T?.compactingInProgress?"\u538B\u7F29\u4E2D":R?`${Math.round(O)}%`:"0%"),Te){let X=T?.contextEstimatedAfterCompaction?`\uFF08\u538B\u7F29\u540E\u5B9E\u65F6\u4F30\u7B97\uFF0C\u5DF2\u91CA\u653E ~${q(T.lastCompactionFreedTokens??0)}\uFF0C\u4E0B\u8F6E\u5BF9\u8BDD\u81EA\u52A8\u6821\u51C6\uFF09`:T?.compactingInProgress?"\uFF08\u6B63\u5728\u6267\u884C\u539F\u751F\u4E0A\u4E0B\u6587\u538B\u7F29\u2026\uFF09":"";Te.title=R?`\u5F53\u524D\u4E0A\u4E0B\u6587\uFF1A${O}%\uFF08${q(z)} / ${q(re)}\uFF09${X} \xB7 \u7F13\u5B58\u547D\u4E2D ${T?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u4E0A\u4E0B\u6587\u76D1\u63A7`:"\u65B0\u4F1A\u8BDD\u4E0A\u4E0B\u6587 0% \xB7 \u53D1\u9001\u9996\u6761\u6D88\u606F\u540E\u5B9E\u65F6\u7EDF\u8BA1"}let me=x.querySelector(".unit-speed"),fe=x.querySelector(".speed-val");fe&&(fe.textContent=te!==null?`${te} tok/s`:"-- tok/s"),me&&(me.title=te!==null?`\u8F93\u51FA\u901F\u5EA6\uFF1A${te} tok/s${T?.peakTps?`\uFF08\u5CF0\u503C ${T.peakTps} tok/s\uFF09`:""}${T?.avgTtftMs?` \xB7 \u9996\u5B57 ${T.avgTtftMs}ms`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u8D8B\u52BF\u56FE`:"\u7B49\u5F85\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 \xB7 \u70B9\u51FB\u67E5\u770B\u901F\u5EA6\u9762\u677F");let be=x.querySelector(".unit-tokens"),Pe=x.querySelector(".tokens-val"),oe=T?T.totalInputTokens+T.totalCacheReadTokens+T.totalOutputTokens:0;Pe&&(Pe.textContent=oe>0?q(oe):"0"),be&&(be.title=T&&oe>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${q(oe)}\uFF08\u4F30 ${ut(T.estimatedCostUsd)}\uFF09\xB7 \u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6");let D=x.querySelector(".unit-task"),G=x.querySelector(".task-val"),Z=s?.taskProgress??null;if(D){D.style.display=a.flags.taskProgress===!1?"none":"";let X=!!(Z&&(Z.phase==="thinking"||Z.phase==="running_tool"||Z.phase==="waiting_subagent"));D.classList.toggle("is-running",X),D.classList.toggle("is-done",Z?.phase==="completed"),D.classList.toggle("is-err",Z?.phase==="error");let Ie=Z?Math.max(0,Math.floor((X?Math.max(Z.elapsedMs,Date.now()-Z.startedAtMs):Z.elapsedMs)/1e3)):0,ke=`${Math.floor(Ie/60)}:${String(Ie%60).padStart(2,"0")}`;G&&(!Z||Z.phase==="idle"&&Z.totalSteps===0&&Z.toolCallCount===0?G.textContent="\u5F85\u547D":Z.totalSteps>0?G.textContent=X?`${Z.completedSteps}/${Z.totalSteps} \xB7 ${ke}`:`${Z.completedSteps}/${Z.totalSteps}`:X?G.textContent=`${Z.toolCallCount>0?`${Z.toolCallCount}\u6B65`:"\u601D\u8003"} \xB7 ${ke}`:Z.phase==="error"?G.textContent="\u5F02\u5E38":G.textContent=Z.toolCallCount>0?`\u5B8C\u6210 ${Z.toolCallCount}\u6B65`:"\u5DF2\u5B8C\u6210"),D.title=Z?`\u4EFB\u52A1\u8FDB\u5EA6\uFF1A${Z.headline}${Z.subline?`\uFF08${Z.subline}\uFF09`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u5B8C\u6574\u6E05\u5355\u4E0E\u6B65\u9AA4\u65F6\u95F4\u8F74`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u5BF9\u8BDD\u4EFB\u52A1\u8FDB\u5EA6\u4E0E\u6B65\u9AA4\u65F6\u95F4\u8F74"}},se=()=>{if(a.flags.codeFold)for(let w of document.querySelectorAll('[data-testid="agent-response"] pre')){if(w.dataset.agyFoldBound==="1")continue;let x=(w.textContent||"").split(`
`).length;if(x<36)continue;w.dataset.agyFoldBound="1";let S=w.previousElementSibling,T=document.createElement("button");T.type="button",T.className="agy-prism-code-fold-btn",T.textContent=`\u6298\u53E0 (${x}\u884C)`,T.addEventListener("click",()=>{let R=w.classList.toggle("agy-prism-code-folded");T.textContent=R?`\u5C55\u5F00 (${x}\u884C)`:`\u6298\u53E0 (${x}\u884C)`}),S&&S.tagName!=="PRE"&&S.clientHeight>0&&S.clientHeight<48?S.appendChild(T):w.parentElement?.insertBefore(T,w)}},ue=()=>{let w=document.querySelectorAll('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]'),x=mt(a.themeMode),S=null,T=Ce();p&&T.routeKey!==p?(p=T.routeKey,Oe(),ce(!1)):p||(p=T.routeKey);for(let R of w){if(R.closest('[data-testid="subagent-tab-conversation"]'))continue;let O=R.getBoundingClientRect();if(O.width===0&&O.height===0)continue;let z=R.closest('.surface-composer-card, [data-testid="agent-input-box"]');if(z&&!S&&(S=z),!a.flags.vial)continue;let re=$t(R);if(!re)continue;let{container:te,anchorNode:de}=re,ie=te.querySelector(`:scope > [${Tt}]`);if(!ie){z?.querySelectorAll(`[${Tt}]`).forEach(me=>me.remove()),ie=document.createElement("span"),ie.setAttribute(Tt,"1"),ie.style.cssText="display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;";let Te=ie.attachShadow({mode:"open"});Te.innerHTML=`
          <style>${na(x)}</style>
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
        `,de.insertAdjacentElement("afterend",ie);let _=ie,Y=(me,fe)=>{let be=Te.querySelector(me);be?.addEventListener("click",Pe=>{Pe.stopPropagation(),pe(be,_,R,fe)})};if(Y(".unit-ctx","context"),Y(".unit-speed","speed"),Y(".unit-tokens","usage"),Y(".unit-task","task"),z&&typeof ResizeObserver<"u"&&!ee.has(z)){ee.add(z);let me=z.getBoundingClientRect().width,fe=null,be=new ResizeObserver(Pe=>{let oe=Pe[0]?.contentRect?.width??0;oe>0&&Math.abs(oe-me)>=20&&(me=oe,A.pauseForLayoutShift(480));let D=te.querySelector(`:scope > [${Tt}]`);D&&Ct(D,z,oe),fe!==null&&window.clearTimeout(fe),fe=window.setTimeout(()=>{fe=null,F?.syncAnchor(z),H.syncPosition()},110)});be.observe(z),e.push(()=>{fe!==null&&window.clearTimeout(fe),be.disconnect()})}}Ct(ie,z),Et(ie)}F?.syncAnchor(S),H.syncPosition(),se(),Ve(S)},we="",Ve=w=>{let x=a.defaultModel;if(!x||!x.enabled||!x.modelLabel)return;let S=`${location.pathname}${location.search}`,T=/\/c\/[a-zA-Z0-9_-]{8,}/.test(S);if(!!document.querySelector('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]')){we="";return}let O=T?S:`blank:${S}`;if(we===O)return;let z=Bt(w?.querySelector('[data-testid="model-selector-trigger"]')||null);if(!z)return;let re=x.effort==="low"||x.effort==="high"||x.effort==="xhigh"?x.effort:"medium",te=di(z);if(!te||te.modelOptions.length===0)return;we=O;let de=String(te.selectedModel?.label||"").trim().toLowerCase();if(de&&de===x.modelLabel.trim().toLowerCase())return;let ie=Vs(z,{targetLabel:x.modelLabel,targetEffort:re});ie.ok&&ie.appliedLabel&&K(`\u65B0\u5EFA\u5BF9\u8BDD\u5DF2\u5E94\u7528\u9ED8\u8BA4\u6A21\u578B\uFF1A${ie.appliedLabel}`)};{let w=oa,x=new Ni({visualDelayMs:yr,suppressClickMs:xr,triggerMs:oa,moveTolerancePx:wr,boundsMarginPx:Mr,suppressWindowMs:kr,openDebounceMs:Sr});st=x;let S=null,T=null,R=null,O='[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]',z=_=>{let Y=_.target,fe=(Y instanceof Element?Y:Y instanceof Node?Y.parentElement:null)?.closest(O)??null;if(!fe&&typeof _.composedPath=="function"){for(let be of _.composedPath())if(be instanceof HTMLElement&&be.matches(O)){fe=be;break}}return!fe||fe.closest('[data-testid="subagent-tab-conversation"]')?null:fe},re=new Di({isEnabled:()=>!!a.flags.effortSlider,isDark:()=>mt(a.themeMode),getLocale:()=>a.localization?.locale||"zh-CN",isMotionEnabled:()=>a.motionLevel!=="off",isBusyOrBlocked:()=>!!h||x.isPressing()||x.isTriggeredHeld()||!!js(),findModelTrigger:z});Le=re,re.start(),e.push(()=>{re.destroy(),Le===re&&(Le=null)});let te=_=>h?(typeof _.composedPath=="function"?_.composedPath():[_.target]).includes(h):!1,de=_=>{_.preventDefault(),_.stopImmediatePropagation()},ie=(_=!1)=>{T!==null&&(window.clearTimeout(T),T=null),R=null,S&&(S.removeAttribute("data-agy-prism-pressing"),S=null),_t(_)},Te=()=>{if(!S||!x.triggerIfPressing(performance.now()))return;let _=S;if(!rt){let Y=_.getBoundingClientRect();rt={x:Y.right-6,y:Y.top+Y.height*.5}}R?.(1),ie(!0),Ee(_)};e.push(()=>{ie(!1),x.resetAll(),st===x&&(st=null)}),i(window,"mousedown",_=>{if(!a.flags.effortSlider)return;let Y=_,me=z(_),fe=x.onMouseDown({button:Y.button,hasModifier:Y.metaKey||Y.ctrlKey||Y.altKey||Y.shiftKey,isModelTrigger:!!me,isNativeMenuOpen:ci(me),isModelLabOpen:!!h,isBypassed:performance.now()<J,isEnabled:!!a.flags.effortSlider,isImeComposing:!1});fe.swallow?de(_):fe.stopPropagation&&_.stopPropagation()},!0),i(window,"pointerdown",_=>{let Y=typeof _.composedPath=="function"?_.composedPath():[_.target],me=t?Y.includes(t):!1,fe=Y.some(Ae=>Ae instanceof HTMLElement&&Ae.hasAttribute(Tt)),be=h?Y.includes(h):!1,Pe=g?Y.includes(g):!1,oe=z(_),D=!!h;if(t&&!me&&!fe&&xe(),g&&!Pe&&j(),h&&!be&&!oe&&U(),!a.flags.effortSlider){h&&!be&&U();return}let G=_,Z=oe?oe.getBoundingClientRect():null,X=Z?{left:Z.left,top:Z.top,right:Z.right,bottom:Z.bottom}:null,Ie=x.onPointerDown({now:performance.now(),pointerId:G.pointerId,isPrimary:G.isPrimary!==!1,button:G.button,hasModifier:G.metaKey||G.ctrlKey||G.altKey||G.shiftKey,isModelTrigger:!!oe,isNativeMenuOpen:ci(oe),isModelLabOpen:D,isInModelLab:be,isBypassed:performance.now()<J,isEnabled:!!a.flags.effortSlider,isImeComposing:!1,clientX:G.clientX,clientY:G.clientY,triggerRect:X});if(Ie.action==="absorb_while_mlab_open"){Ie.closeModelLab&&U(),de(_);return}if(Ie.action==="release_native_menu"){ie(!1);return}if(Ie.action!=="start_hold"||!oe)return;_.stopPropagation(),re.dismissTransientHint(),ie(!1),S=oe,T=window.setTimeout(()=>Te(),w);let ke=()=>{if(!S||!x.isPressing())return;let Ae=x.onTick(performance.now());if(Ae.showVisual&&!R&&(S.setAttribute("data-agy-prism-pressing","1"),R=Ut(S)),R?.(Ae.progress),Ae.triggered){let Ne=S;if(!rt){let Fe=Ne.getBoundingClientRect();rt={x:Fe.right-6,y:Fe.top+Fe.height*.5}}R?.(1),ie(!0),Ee(Ne);return}Ae.active&&(Xe=requestAnimationFrame(ke))};Xe=requestAnimationFrame(ke)},!0),i(window,"pointermove",_=>{if(!x.isPressing())return;let Y=_;x.onPointerMove({now:performance.now(),pointerId:Y.pointerId,clientX:Y.clientX,clientY:Y.clientY}).cancelled&&ie(!1)},!0),i(window,"pointerup",_=>{let Y=_,me=x.onPointerUp({now:performance.now(),pointerId:Y.pointerId,isModelTrigger:!!z(_)});me.cancelHold&&ie(!1),me.swallow&&de(_)},!0),i(window,"mouseup",_=>{let Y=x.onMouseUp({now:performance.now(),isModelTrigger:!!z(_)});Y.cancelHold&&ie(!1),Y.swallow&&de(_)},!0),i(window,"pointercancel",()=>{x.onInterrupt("pointercancel",performance.now()).cancelHold&&ie(!1)},!0),i(window,"blur",()=>{x.onInterrupt("blur",performance.now()).cancelHold&&ie(!1)}),i(document,"visibilitychange",()=>{if(!document.hidden)return;x.onInterrupt("visibilityhidden",performance.now()).cancelHold&&ie(!1)}),i(window,"wheel",()=>{x.onInterrupt("wheel",performance.now()).cancelHold&&ie(!1)},{capture:!0,passive:!0}),i(window,"contextmenu",()=>{x.onInterrupt("contextmenu",performance.now()).cancelHold&&ie(!1)},!0),i(window,"click",_=>{x.onClick({now:performance.now(),isModelTrigger:!!z(_),isInModelLab:te(_),isModelLabOpen:!!h}).swallow&&de(_)},!0),i(window,"auxclick",_=>{(x.isTriggeredHeld()||h&&z(_))&&de(_)},!0),i(window,"keydown",_=>{if(ve)return;let Y=_;x.isPressing()&&x.onInterrupt("keydown",performance.now()).cancelHold&&ie(!1),Y.key==="Escape"&&(xe(),U(),j())},!0)}if(a.themeMode==="host"){let w=mt(a.themeMode),x=()=>{let R=mt(a.themeMode);if(R!==w){w=R,E.textContent=aa(R,a.flags.theme,a.themeMode,a.accentPreset);for(let O of document.querySelectorAll(`[${Tt}]`)){let z=O.shadowRoot?.querySelector("style");z&&(z.textContent=na(R))}H.refreshTheme(R),F?.updateOptions({isDark:R}),t&&c&&c()}},S=new MutationObserver(x);document.body&&S.observe(document.body,{attributes:!0,attributeFilter:["class","data-theme"]}),S.observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]});let T=typeof window.matchMedia=="function"?window.matchMedia("(prefers-color-scheme: dark)"):null;T?.addEventListener?.("change",x),e.push(()=>{S.disconnect(),T?.removeEventListener?.("change",x)})}let ge=null;if(a.flags.contextMenuBtw){let w=x=>{typeof window.__agyPrismLayer2Bridge=="function"&&window.__agyPrismLayer2Bridge(JSON.stringify({docGen:a.docGen,...x}))};ge=new Ei({isDark:()=>mt(a.themeMode),installedApps:a.installedApps??[],onFillComposer:(x,S="append")=>{let{editor:T}=ti(null);return T?(Ti(T,x,S).then(R=>{R.skippedForDraft&&K("\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\uFF0C\u4E3A\u9632\u8986\u76D6\u672A\u66FF\u6362")}),!0):(K("\u672A\u5B9A\u4F4D\u5230\u4E3B\u5BF9\u8BDD\u8F93\u5165\u6846"),!1)},onTriggerCompact:()=>{$i(null).then(x=>{K(x.message),x.ok&&v()})},onSessionAction:x=>w({type:"session_action",...x}),onAutoTitleAction:x=>w({type:"auto_title_action",...x}),onFileAction:x=>w({type:"open_local_file",...x}),onShowToast:x=>K(x)}),e.push(()=>{ge?.destroy(),ge=null})}window.__agyPrismLayer2RunAction=async w=>{if(w?.type){if(w.type==="compact"){let x=await $i(null,{dryRun:!!w.dryRun});return w.dryRun||(K(x.message),x.ok&&v()),x}if(w.type==="mascot_stream")return F?.receiveAssistantStream({requestId:w.requestId,reply:w.reply||"",partnerReply:w.partnerReply,modelUsed:w.modelUsed}),{ok:!0,message:"mascot_stream_delivered"};if(w.type==="mascot_reply"&&w.reply)return F?.receiveAssistantReply({requestId:w.requestId,reply:w.reply,partnerReply:w.partnerReply,modelUsed:w.modelUsed}),{ok:!0,message:"mascot_reply_delivered"};if(w.type==="mascot_model_updated"&&w.model)return a.flags.mascotModel=w.model,w.effort&&(a.flags.mascotEffort=w.effort),F?.setModelSelection(w.model,w.effort||a.flags.mascotEffort||"low"),a.flags.mascot&&typeof window.__agyPrismLayer2Bridge=="function"&&window.__agyPrismLayer2Bridge(JSON.stringify({docGen:a.docGen,type:"mascot_warmup",model:w.model,effort:w.effort||a.flags.mascotEffort||"low"})),{ok:!0,message:"mascot_model_updated"};if(w.type==="toast"&&w.message)return K(w.message),{ok:!0,message:w.message}}},e.push(()=>{delete window.__agyPrismLayer2RunAction}),window.__agyPrismLayer2PushTelemetry=w=>{if(s=w,f){let z=w.session;if(Date.now()-f.startedAtMs>95e3)f=null;else if(z&&(!f.conversationId||z.conversationId===f.conversationId)&&!z.compactingInProgress&&z.compactionCount>f.baselineCompactions){let te=f.beforeUsed,de=z.contextUsedTokens,ie=Math.max(0,te>0?te-de:z.lastCompactionFreedTokens??0);f=null,te>0&&de<te?K(`\u4E0A\u4E0B\u6587\u538B\u7F29\u5B8C\u6210\uFF1A${q(te)} \u2192 ${q(de)}\uFF08${z.contextUsagePercent}%\uFF0C\u91CA\u653E ${q(ie)}\uFF09`):K(`\u4E0A\u4E0B\u6587\u538B\u7F29\u5B8C\u6210\uFF0C\u5F53\u524D\u5360\u7528 ${z.contextUsagePercent}%\uFF08${q(de)}\uFF09`)}}for(let z of document.querySelectorAll(`[${Tt}]`))Et(z);t&&c&&c(),u&&w.models&&u.setModels(w.models);let x=w.taskProgress??null,S=!!document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]'),T=S||!!(x&&(x.phase==="thinking"||x.phase==="running_tool"||x.phase==="waiting_subagent")),R=he==="thinking"||he==="running_tool"||he==="waiting_subagent";if(F?.setTaskRunning(T),A.setStreamingTps(w.session?.streamingTps??null),R&&x?.phase==="completed"&&!S)a.flags.unreadBadge&&(document.hidden||!document.hasFocus())&&(le++,ae()),F?.setMood("celebrate","\u4EFB\u52A1\u5927\u529F\u544A\u6210 \u2726"),A.setHorizonState("success");else if(T){let z=x&&x.totalSteps>0?`${x.completedSteps}/${x.totalSteps} `:"";if(x?.phase==="waiting_subagent")F?.setMood("waiting_subagent",`${z}\u7B49\u5B50\u4EE3\u7406\u56DE\u62A5`);else if(x?.phase==="running_tool"){let re=x.recentTimeline?.[0]?.label||x.headline||"\u6267\u884C\u5DE5\u5177\u4E2D";F?.setMood("running_tool",`${z}${re}`)}else F?.setMood("thinking",`${z}${x?.headline||"\u601D\u8003\u63A8\u6F14\u4E2D\u2026"}`);A.setHorizonState("working")}else if(x?.phase==="error")F?.setMood("error","\u4EFB\u52A1\u9047\u5230\u5F02\u5E38"),A.setHorizonState("error");else{let z=a.lowThresholdPercent??20,re=(w.groups??[]).reduce((Te,_)=>{let Y=_.primaryBucket?.remainingPercent;return typeof Y=="number"&&Y<Te?Y:Te},100),te=w.session?.contextUsagePercent??0,de="idle",ie="";re<=z?(de="low_quota",ie=`\u26A1 \u989D\u5EA6\u4EC5\u5269 ${Math.round(re)}%`,A.setHorizonState("warning")):te>=80?(de="high_ctx",ie=`\u{1F9EA} \u4E0A\u4E0B\u6587 ${Math.round(te)}% \u5EFA\u8BAE\u538B\u7F29`,A.setHorizonState("warning")):A.setHorizonState("idle"),F?.setMood(de,ie)}let O=R&&x?.phase==="completed"&&!S?"completed":T?x?.phase==="waiting_subagent"?"waiting_subagent":x?.phase==="running_tool"?"running_tool":"thinking":x?.phase==="error"?"error":"idle";F?.syncConversationProgress({phase:O,completedSteps:x?.completedSteps??0,totalSteps:x?.totalSteps??0,percent:x?.percent??null,toolCallCount:x?.toolCallCount??0,toolName:x?.recentTimeline?.[0]?.toolName,headline:x?.recentTimeline?.[0]?.label||x?.headline,streamingTps:w.session?.streamingTps??null,contextUsagePercent:w.session?.contextUsagePercent??0,cacheHitRate:w.session?.cacheHitRate??0,generationCount:w.session?.generationCount??0,isNewChat:!w.session}),he=x?.phase??(S?"thinking":null)},e.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let ze=!1,qt=new MutationObserver(w=>{if(ze)return;let x=!1;for(let S=0;S<w.length;S++){let T=w[S].target;if(!(T&&T.nodeType===Node.ELEMENT_NODE&&(T.id?.startsWith("agy-prism-")||T.closest?.(".monaco-editor, .view-lines, .cm-editor, .xterm, #agy-prism-l2-popover-host, #agy-prism-l2-mascot-host")))){x=!0;break}}x&&(ze=!0,window.setTimeout(()=>{ze=!1,ue()},260))});qt.observe(document.body,{childList:!0,subtree:!0}),e.push(()=>qt.disconnect());let It=window.setInterval(()=>{F?.recheckAnchor();let w=s?.taskProgress,S=!!document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]')||!!(w&&(w.phase==="thinking"||w.phase==="running_tool"||w.phase==="waiting_subagent"));if(F?.setTaskRunning(S),!!S){for(let T of document.querySelectorAll(`[${Tt}]`))Et(T);if(t&&r==="task"&&w){let T=t.shadowRoot?.querySelector("[data-task-elapsed-start]"),R=Number(T?.dataset.taskElapsedStart||"0");if(T&&R>0){let O=Math.max(0,Math.floor((Date.now()-R)/1e3));T.textContent=`${Math.floor(O/60)}:${String(O%60).padStart(2,"0")}`}}}},1e3);e.push(()=>window.clearInterval(It));let Wt=0,Ji=window.setInterval(()=>{Wt++;let w=s?.taskProgress,x=!!document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]'),S=!!s?.session?.compactingInProgress||!!(f&&Date.now()-f.startedAtMs<95e3),T=x||S||!!(w&&(w.phase==="thinking"||w.phase==="running_tool"||w.phase==="waiting_subagent"));F?.setTaskRunning(T),(T||Wt>=15)&&(Wt=0,ce(!1))},3500);e.push(()=>window.clearInterval(Ji));let At=null;i(window,"resize",()=>{A.pauseForLayoutShift(460),At!==null&&window.clearTimeout(At),At=window.setTimeout(()=>{At=null;let{composer:w}=ti(null);F?.syncAnchor(w),H.syncPosition()},140)}),e.push(()=>{At!==null&&window.clearTimeout(At)}),ue(),window.setTimeout(()=>ce(!1),120),window.__agyPrismLayer2Cleanup=w=>{if(!(w&&w!==a.docGen)){for(;e.length>0;)try{e.pop()?.()}catch{}ra();for(let x of document.querySelectorAll(`[${ea}]`))x.removeAttribute(ea);for(let x of document.querySelectorAll(`[${Pt}]`))x.remove();delete window.__agyPrismLayer2Cleanup}}}Hr();})();
