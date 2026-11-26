"use strict";(()=>{var We=class{constructor(e,o){this.container=e;let n=`flask-clip-${o}`,t=`flask-grad-${o}`;e.innerHTML=`
      <svg class="flask-svg" viewBox="0 0 110 124" aria-hidden="true">
        <defs>
          <clipPath id="${n}">
            <path d="M44 28 L44 50 L17 104 Q14 111 22 112 L88 112 Q96 111 93 104 L66 50 L66 28 Z" />
          </clipPath>
          <linearGradient id="${t}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--flask-accent, #7be8c7)" stop-opacity="0.92" />
            <stop offset="100%" stop-color="var(--flask-color, #3cc69e)" stop-opacity="0.96" />
          </linearGradient>
        </defs>
        <g class="flask-steam-layer"></g>
        <g clip-path="url(#${n})">
          <path class="flask-wave-back" fill="var(--flask-accent, #7be8c7)" opacity="0.34" d="" />
          <path class="flask-wave-front" fill="url(#${t})" d="" />
          <g class="flask-bubble-layer"></g>
        </g>
        <path class="flask-outline" d="M40 24 L70 24 M44 24 L44 50 L16 105 Q13 113 22 114 L88 114 Q97 113 94 105 L66 50 L66 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        <path class="flask-gloss" d="M47 54 L27 98" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-linecap="round" />
      </svg>
    `,this.wavePath=e.querySelector(".flask-wave-front"),this.waveBackPath=e.querySelector(".flask-wave-back"),this.bubbleGroup=e.querySelector(".flask-bubble-layer"),this.steamGroup=e.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(e){this.animated=e,e?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(e,o=0){if(this.state={...this.state,...e},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+o+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(e=.85){this.energy=Math.min(1.6,this.energy+e);for(let o=0;o<4;o++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let e=this.container.getBoundingClientRect();return{x:e.left+e.width*.5,y:e.top+e.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=n=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let t=Math.min(.05,(n-e)/1e3);e=n,this.step(t),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(o):this.rafId=null};this.rafId=requestAnimationFrame(o)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(e){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,e*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,e)),this.phase+=e*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<18&&Math.random()<this.state.bubbleRate*.45&&this.bubbles.push({x:28+Math.random()*54,y:110,r:1.2+Math.random()*2.1,vy:18+Math.random()*26+this.state.agitation*20,alpha:.45+Math.random()*.4});let o=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(n=>(n.y-=n.vy*e,n.x+=Math.sin(this.phase+n.y*.15)*6*e,n.y>o+2)),this.state.steamRate>.05&&this.puffs.length<16&&Math.random()<this.state.steamRate*.5&&this.puffs.push({x:55+(Math.random()-.5)*14,y:23,vx:(Math.random()-.5)*14,vy:18+Math.random()*18,r:3.5+Math.random()*4.5,alpha:.55+Math.random()*.3}),this.puffs=this.puffs.filter(n=>(n.x+=n.vx*e,n.y-=n.vy*e,n.r+=7*e,n.alpha-=.48*e,n.alpha>.02&&n.y>-18)),this.drawFrame(o)}drawFrame(e){let o=e||112-this.currentLevel*64,n=1.4+this.energy*3.2+this.state.agitation*2.2,t=(a,i)=>{let r=[];for(let l=10;l<=100;l+=6){let c=o+Math.sin(l*.095+this.phase+a)*n*i+Math.cos(l*.17-this.phase*.7+a)*(n*.42*i);r.push(`${l===10?"M":"L"} ${l.toFixed(1)} ${c.toFixed(1)}`)}return r.push("L 100 116 L 10 116 Z"),r.join(" ")};this.wavePath.setAttribute("d",t(0,1)),this.waveBackPath.setAttribute("d",t(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(a=>`<circle cx="${a.x.toFixed(1)}" cy="${a.y.toFixed(1)}" r="${a.r.toFixed(1)}" fill="rgba(255,255,255,${a.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(a=>`<circle cx="${a.x.toFixed(1)}" cy="${a.y.toFixed(1)}" r="${a.r.toFixed(1)}" fill="rgba(236,242,250,${a.alpha.toFixed(2)})" />`).join("")}};function ve(s){return s>=80?{light:"#fda4af",mid:"#f43f5e",deep:"#be123c",rim:"#ffe4e6",backWave:"rgba(251, 113, 133, 0.36)",glow:"rgba(244, 63, 94, 0.36)",accent:"#fb7185",statusText:"\u4E34\u754C"}:s>=60?{light:"#fde68a",mid:"#f59e0b",deep:"#b45309",rim:"#fef3c7",backWave:"rgba(251, 191, 36, 0.34)",glow:"rgba(245, 158, 11, 0.34)",accent:"#fbbf24",statusText:"\u504F\u9AD8"}:{light:"#67e8f9",mid:"#14b8a6",deep:"#0284c7",rim:"#cffafe",backWave:"rgba(56, 189, 248, 0.32)",glow:"rgba(20, 184, 166, 0.34)",accent:"#2dd4bf",statusText:"\u5145\u88D5"}}var Ve=class{constructor(e,o){this.canvas=e;let n=e.getContext("2d");if(!n)throw new Error("2D canvas unavailable");this.ctx=n,this.isDark=o?.isDark??this.detectDark(),e.style.cursor="pointer",e.addEventListener("click",this.onClick),e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};pointerNormX=0;hovering=!1;clickRing=0;onMove=e=>{if(!this.animated)return;let o=this.canvas.getBoundingClientRect();if(o.width<=0)return;let n=((e.clientX-o.left)/o.width-.5)*2;this.pointerNormX=Math.max(-1,Math.min(1,n)),this.hovering=!0,this.targetTilt=this.pointerNormX*.25,this.energy=Math.min(1.35,this.energy+.055),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};detectDark(){let e=document.documentElement,o=e.getAttribute("data-prism-theme");if(o==="crystal")return!1;if(o==="obsidian"||o==="pine"||o==="aurora")return!0;let n=e.getAttribute("data-theme");return e.classList.contains("dark")||n==="dark"||n==="obsidian"?!0:!(e.classList.contains("light")||n==="light"||n==="crystal")}setTheme(e){this.isDark=e,this.render()}setPercent(e,o){let n=Math.max(0,Math.min(100,e)),t=Math.abs(n-this.targetPct);if(this.targetPct=n,this.animated=o,this.initialized?this.energy=Math.min(1.3,this.energy+(t>1?.55:.22)):(this.initialized=!0,this.currentPct=n,this.energy=o?.68:0),!o){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<5&&n>6&&this.spawnBubbles(5),this.render(),this.wake()}ripple(e=.65,o=5){this.animated&&(this.energy=Math.min(1.65,this.energy+e),this.clickRing=1,this.tiltVel+=(Math.random()>.5?1:-1)*e*1.65,this.currentPct>4&&this.spawnBubbles(o),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){let o=this.canvas.clientWidth||72,n=this.canvas.clientHeight||136,t=Math.max(28,o-22),a=(o-t)/2,i=n-10;for(let r=0;r<e&&!(this.bubbles.length>=18);r++)this.bubbles.push({x:a+7+Math.random()*Math.max(8,t-14),y:i-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=n=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(n-e)/1e3));e=n,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*5.2);let a=this.currentPct>1?.28:.14;this.energy=Math.max(a,this.energy*Math.pow(.38,t));let r=((this.targetTilt===0?Math.sin(this.phase*.24)*.045:this.targetTilt)-this.tilt)*24;this.tiltVel=(this.tiltVel+r*t)*Math.pow(.16,t),this.tilt+=this.tiltVel*t,this.phase+=t*(2.5+this.energy*3),this.clickRing>0&&(this.clickRing=Math.max(0,this.clickRing-t*1.9));let l=this.canvas.clientHeight||136,c=14,d=l-10,p=Math.max(40,d-c),u=Math.max(.03,Math.min(.95,this.currentPct/100)),b=d-p*u;this.currentPct>4&&this.bubbles.length<11&&Math.random()<t*(2.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(x=>(x.y-=(x.vy+this.energy*14)*t,x.x+=Math.sin(this.phase*1.4+x.phase)*7*t,x.y>b+3)),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}pickPalette(e){let o=ve(e);return{top:o.light,mid:o.mid,bottom:o.deep,backWave:o.backWave,meniscus:o.rim,halo:o.glow}}traceTestTube(e,o,n,t,a){let i=t/2,r=Math.max(n+8,a-i);e.beginPath(),e.moveTo(o,n),e.lineTo(o,r),e.arc(o+i,r,i,Math.PI,0,!0),e.lineTo(o+t,n),e.closePath()}render(){let e=Math.min(2,window.devicePixelRatio||1),o=this.canvas.clientWidth||72,n=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(o*e)||this.canvas.height!==Math.round(n*e))&&(this.canvas.width=Math.round(o*e),this.canvas.height=Math.round(n*e));let t=this.ctx;t.save(),t.scale(e,e),t.clearRect(0,0,o,n);let a=Math.max(30,Math.min(o-20,48)),i=(o-a)/2,r=i+a,l=14,c=n-10,d=Math.max(40,c-l),p=o/2,u=this.pickPalette(this.currentPct),b=Math.max(.03,Math.min(.95,this.currentPct/100)),x=c-d*b,w=t.createRadialGradient(p,Math.max(x+12,c-a*.45),2,p,c-a*.3,a*.95);w.addColorStop(0,u.halo),w.addColorStop(1,"rgba(0, 0, 0, 0)"),t.save(),t.globalAlpha=this.isDark?.95:.45,t.fillStyle=w,t.fillRect(0,0,o,n),t.restore(),this.traceTestTube(t,i,l,a,c),t.save(),t.clip();let m=t.createLinearGradient(i,0,r,0);this.isDark?(m.addColorStop(0,"rgba(255, 255, 255, 0.08)"),m.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),m.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),m.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(m.addColorStop(0,"rgba(255, 255, 255, 0.92)"),m.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),m.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),m.addColorStop(1,"rgba(255, 255, 255, 0.88)")),t.fillStyle=m,t.fillRect(i-2,l-2,a+4,d+6);let $=1.5+this.energy*3.1,v=L=>(L-p)*this.tilt;t.beginPath(),t.moveTo(i-2,c+4);for(let L=i-2;L<=r+2;L+=2.5){let Z=x-1.2+v(L)*-.65+Math.sin(L*.13+this.phase+1.8)*($*.72);t.lineTo(L,Z)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=u.backWave,t.fill();let h=t.createLinearGradient(0,x-4,0,c);h.addColorStop(0,u.top),h.addColorStop(.42,u.mid),h.addColorStop(1,u.bottom);let f=[];t.beginPath(),t.moveTo(i-2,c+4);for(let L=i-2;L<=r+2;L+=2){let Z=x+v(L)+Math.sin(L*.115+this.phase)*$+Math.cos(L*.21-this.phase*.72)*($*.34);f.push({x:L,y:Z}),t.lineTo(L,Z)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=h,t.fill();let y=t.createRadialGradient(p-2,c-7,1,p,c-6,a*.56);if(y.addColorStop(0,"rgba(255, 255, 255, 0.34)"),y.addColorStop(1,"rgba(255, 255, 255, 0)"),t.fillStyle=y,t.fillRect(i,c-a,a,a),f.length>2){t.beginPath(),t.moveTo(f[0].x,f[0].y+.4);for(let L=1;L<f.length;L++)t.lineTo(f[L].x,f[L].y+.4);t.strokeStyle=u.meniscus,t.lineWidth=1.65,t.stroke()}for(let L of this.bubbles)t.beginPath(),t.arc(L.x,L.y,L.r,0,Math.PI*2),t.fillStyle=`rgba(255, 255, 255, ${(L.alpha*.42).toFixed(2)})`,t.fill(),t.strokeStyle=`rgba(255, 255, 255, ${L.alpha.toFixed(2)})`,t.lineWidth=.8,t.stroke();let E=t.createLinearGradient(i+3,0,i+13,0);if(E.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),E.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),E.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=E,t.fillRect(i+3,l+4,10,d-12),t.beginPath(),t.moveTo(r-4.2,l+6),t.lineTo(r-4.2,c-a*.48),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",t.lineWidth=1.15,t.lineCap="round",t.stroke(),this.animated){let L=(Math.sin(this.phase*.42)+1)*.5*d,Z=t.createLinearGradient(i,l+L-18,r,l+L+18);if(Z.addColorStop(0,"rgba(255,255,255,0)"),Z.addColorStop(.5,this.hovering?"rgba(255,255,255,0.24)":"rgba(255,255,255,0.11)"),Z.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=Z,t.fillRect(i,l+L-18,a,36),this.hovering){let ie=p+this.pointerNormX*(a*.34),j=t.createRadialGradient(ie,x,1,ie,x,16);j.addColorStop(0,"rgba(255,255,255,0.52)"),j.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=j,t.beginPath(),t.arc(ie,x,16,0,Math.PI*2),t.fill()}this.clickRing>.02&&(t.save(),t.globalAlpha=this.clickRing*.72,t.strokeStyle="#ffffff",t.lineWidth=1.4,t.beginPath(),t.ellipse(p,x+4,(1-this.clickRing)*a*.6+4,4.5,0,0,Math.PI*2),t.stroke(),t.restore())}t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",t.lineWidth=1;for(let L of[.25,.5,.75]){let Z=Math.round(c-d*L)+.5,ie=L===.5?9:5.5;t.beginPath(),t.moveTo(r-ie-2,Z),t.lineTo(r-2,Z),t.stroke()}t.restore(),this.traceTestTube(t,i,l,a,c),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",t.lineWidth=1.45,t.stroke();let z=a+7,I=p-z/2;t.beginPath(),t.roundRect(I,l-4.5,z,5.5,2.8);let R=t.createLinearGradient(I,0,I+z,0);this.isDark?(R.addColorStop(0,"rgba(226, 232, 240, 0.32)"),R.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),R.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),R.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(R.addColorStop(0,"rgba(148, 163, 184, 0.38)"),R.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),R.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),R.addColorStop(1,"rgba(148, 163, 184, 0.42)")),t.fillStyle=R,t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",t.lineWidth=1,t.stroke();let G=`${Math.round(this.currentPct)}%`;t.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let V=t.measureText(G).width,_=Math.max(30,V+9),C=17,O=l+d*.46-C/2;t.beginPath(),t.roundRect(p-_/2,O,_,C,8.5),t.fillStyle=this.isDark?"rgba(11, 14, 22, 0.64)":"rgba(255, 255, 255, 0.82)",t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",t.lineWidth=.85,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(G,p,O+C/2+.5),t.restore()}};var Ke=[{id:"vial",label:"\u5149\u5B66\u8BD5\u7BA1",short:"\u8BD5\u7BA1",desc:"\u787C\u7845\u5706\u5E95\u73BB\u7483\u8BD5\u7BA1\u4E0E\u5B9E\u65F6\u6DB2\u9762\u5FAE\u6F9C"},{id:"orb",label:"\u6D41\u4F53\u6C34\u7403",short:"\u6C34\u7403",desc:"\u7403\u5F62\u73BB\u7483\u7F69\u5185\u53CC\u5C42\u6D41\u4F53\u6CE2\u4E0E\u7126\u6563\u5149\u6655"},{id:"grid",label:"\u6676\u683C\u77E9\u9635",short:"\u6676\u683C",desc:"10\xD710 \u5149\u5B66\u5FAE\u6676\u683C\u6CE2\u626B\u77E9\u9635\uFF0C\u6BCF\u683C\u4EE3\u8868 1%"},{id:"gauge",label:"\u7CBE\u5BC6\u4EEA\u8868",short:"\u4EEA\u8868",desc:"240\xB0 \u523B\u5EA6\u4EEA\u8868\u5F27\u4E0E\u8109\u51B2\u6E38\u6807\u6D41\u5149"},{id:"prism",label:"\u68F1\u955C\u80FD\u91CF",short:"\u68F1\u955C",desc:"12 \u8282\u591A\u9762\u4F53\u5207\u9762\u6301\u7EED\u5145\u80FD\u6298\u5C04\u67F1"},{id:"rings",label:"\u540C\u5FC3\u53CC\u73AF",short:"\u53CC\u73AF",desc:"\u5916\u73AF\u4E0A\u4E0B\u6587\u5360\u6BD4\u4E0E\u626B\u63CF\u5149\u73AF + \u5185\u73AF\u7F13\u5B58\u547D\u4E2D"},{id:"hourglass",label:"\u6298\u5149\u6C99\u6F0F",short:"\u6C99\u6F0F",desc:"\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\u4E0E\u4E0B\u8154\u6301\u7EED\u4E0B\u843D\u5FAE\u5149\u6D41\u6C99"}];function le(s,e,o){return Math.max(e,Math.min(o,s))}function Rt(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Bt(s){let e=Math.abs(s);return e>=1e6?`${(e/1e6).toFixed(1)}M`:e>=1e3?`${(e/1e3).toFixed(1)}K`:`${Math.round(e)}`}function Ht(s){let e=s.replace("#",""),o=Number.parseInt(e,16);return[o>>16&255,o>>8&255,o&255]}function ct(s,e,o){let n=le(o,0,1),[t,a,i]=Ht(s),[r,l,c]=Ht(e),d=Math.round(t+(r-t)*n),p=Math.round(a+(l-a)*n),u=Math.round(i+(c-i)*n);return`rgb(${d}, ${p}, ${u})`}function ht(s,e){let o=le(e,0,1);return o<=.5?ct(s.deep,s.mid,o*2):ct(s.mid,s.light,(o-.5)*2)}var dt=class{constructor(e,o){this.canvas=e;let n=e.getContext("2d");if(!n)throw new Error("2D canvas unavailable");this.ctx=n,this.isDark=o,e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.4;tilt=0;tiltVel=0;targetTilt=0;hovering=!1;bubbles=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onMove=e=>{if(!this.animated)return;this.hovering=!0;let o=this.canvas.getBoundingClientRect();if(o.width<=0)return;let n=((e.clientX-o.left)/o.width-.5)*2;this.targetTilt=le(n,-1,1)*.24,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};onClick=()=>{this.animated&&(this.energy=Math.min(1.4,this.energy+.8),this.tiltVel+=(Math.random()>.5?1:-1)*1.4,this.spawnBubbles(5),this.wake())};update(e,o,n){this.isDark=o;let t=le(e,0,100);if(this.targetPct=t,this.animated=n,this.initialized?this.energy=Math.min(1.2,this.energy+.25):(this.initialized=!0,this.currentPct=t,this.energy=n?.62:0),!n){this.currentPct=t,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<7&&t>4&&this.spawnBubbles(7),this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){for(let o=0;o<e&&!(this.bubbles.length>=18);o++)this.bubbles.push({x:38+Math.random()*52,y:102-Math.random()*16,r:1.1+Math.random()*1.9,vy:16+Math.random()*22,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.45})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=n=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(n-e)/1e3));e=n,this.step(t),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}step(e){this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6.5),this.phase+=e*(2.6+this.energy*2.2),this.energy=Math.max(.32,this.energy*Math.exp(-e*1.1));let n=((this.hovering?this.targetTilt:Math.sin(this.phase*.28)*.065)-this.tilt)*24-this.tiltVel*4.8;this.tiltVel+=n*e,this.tilt+=this.tiltVel*e;let t=52,a=64,i=le(this.currentPct/100,0,1),r=a+t-i*(t*2);for(let l=this.bubbles.length-1;l>=0;l--){let c=this.bubbles[l];c.y-=c.vy*e,c.x+=Math.sin(this.phase*1.5+c.phase)*6*e,(c.y<r+4||c.y<a-t+4)&&this.bubbles.splice(l,1)}this.currentPct>4&&this.bubbles.length<9&&Math.random()<e*3&&this.spawnBubbles(1)}render(){let n=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(128*n)||this.canvas.height!==Math.round(128*n))&&(this.canvas.width=Math.round(128*n),this.canvas.height=Math.round(128*n));let t=this.ctx;t.setTransform(n,0,0,n,0,0),t.clearRect(0,0,128,128);let a=128/2,i=128/2,r=52,l=ve(this.currentPct),c=le(this.currentPct/100,0,1),d=.82+Math.sin(this.phase*.8)*.18,p=t.createRadialGradient(a,i+r-4,4,a,i+r-2,r*.92);p.addColorStop(0,l.glow),p.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=d,t.fillStyle=p,t.beginPath(),t.ellipse(a,i+r+1,r*.78,9,0,0,Math.PI*2),t.fill(),t.restore();let u=t.createRadialGradient(a-14,i-16,6,a,i,r);this.isDark?(u.addColorStop(0,"rgba(255,255,255,0.08)"),u.addColorStop(.7,"rgba(15,23,42,0.48)"),u.addColorStop(1,"rgba(2,6,23,0.72)")):(u.addColorStop(0,"rgba(255,255,255,0.96)"),u.addColorStop(.7,"rgba(226,232,240,0.52)"),u.addColorStop(1,"rgba(148,163,184,0.28)")),t.beginPath(),t.arc(a,i,r,0,Math.PI*2),t.fillStyle=u,t.fill(),t.save(),t.beginPath(),t.arc(a,i,r-1.5,0,Math.PI*2),t.clip();let b=i+r-2-c*(r*2-4),x=this.animated?(2.2+this.energy*2.6)*Math.sin(Math.min(1,c*2.2)*Math.PI*.5):.8,w=(v,h,f,y)=>{t.beginPath(),t.moveTo(a-r-4,i+r+6);for(let E=a-r-2;E<=a+r+2;E+=3){let z=(E-a)/r,I=z*this.tilt*16,R=Math.sin(z*3.4+this.phase+v)*x*h+Math.cos(z*5.6-this.phase*.72+v)*x*.38*h,G=b+y+I+R;t.lineTo(E,G)}t.lineTo(a+r+4,i+r+6),t.closePath(),t.fillStyle=f,t.fill()};if(c>.005){w(1.9,.78,l.backWave,-1.8);let v=t.createLinearGradient(a,b-4,a,i+r);v.addColorStop(0,l.light),v.addColorStop(.45,l.mid),v.addColorStop(1,l.deep),w(0,1,v,0),t.beginPath();for(let f=a-r;f<=a+r;f+=3){let y=(f-a)/r,E=y*this.tilt*16,z=Math.sin(y*3.4+this.phase)*x+Math.cos(y*5.6-this.phase*.72)*x*.38,I=b+E+z;f===a-r?t.moveTo(f,I):t.lineTo(f,I)}t.strokeStyle=l.rim,t.globalAlpha=.76,t.lineWidth=1.5,t.stroke(),t.globalAlpha=1;let h=t.createRadialGradient(a+Math.sin(this.phase*.5)*6,i+r-9,2,a,i+r-7,r*.58);h.addColorStop(0,`rgba(255,255,255,${(.32+d*.16).toFixed(2)})`),h.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=h,t.beginPath(),t.ellipse(a,i+r-9,r*.46,8,0,0,Math.PI*2),t.fill();for(let f of this.bubbles)t.beginPath(),t.arc(f.x,f.y,f.r,0,Math.PI*2),t.fillStyle=`rgba(255,255,255,${f.alpha.toFixed(2)})`,t.fill()}t.restore(),t.save(),t.beginPath(),t.arc(a,i,r-3.8,Math.PI*1.08,Math.PI*1.46),t.strokeStyle=this.isDark?"rgba(255,255,255,0.48)":"rgba(255,255,255,0.92)",t.lineWidth=3.2,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(a,i,r-4.5,Math.PI*.14,Math.PI*.38),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(255,255,255,0.52)",t.lineWidth=1.5,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(a,i,r,0,Math.PI*2),t.strokeStyle=this.isDark?"rgba(255,255,255,0.22)":"rgba(100,116,139,0.34)",t.lineWidth=1.4,t.stroke();let m=50,$=23;t.beginPath(),t.roundRect(a-m/2,i-$/2,m,$,11.5),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.74)":"rgba(255, 255, 255, 0.86)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.18)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 12.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,a,i+.5),t.restore()}},pt=class{constructor(e,o){this.canvas=e;let n=e.getContext("2d");if(!n)throw new Error("2D canvas unavailable");this.ctx=n,this.isDark=o,e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;grains=[];sparks=[];isDark;animated=!0;destroyed=!1;hovering=!1;pointerNormX=0;pulseRing=0;onEnter=()=>{this.hovering=!0,this.wake()};onMove=e=>{let o=this.canvas.getBoundingClientRect();o.width>0&&(this.pointerNormX=le(((e.clientX-o.left)/o.width-.5)*2,-1,1)),this.hovering=!0,this.wake()};onLeave=()=>{this.hovering=!1,this.pointerNormX=0};onClick=()=>{if(this.animated){this.pulseRing=1;for(let e=0;e<8;e++)this.sparks.push({x:62+(Math.random()-.5)*8,y:66+Math.random()*14,vx:(Math.random()-.5)*62,vy:-(18+Math.random()*26),life:1,r:1+Math.random()*1.1});this.wake()}};onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};update(e,o,n){this.isDark=o;let t=le(e,0,100);if(this.targetPct=t,this.animated=n,this.initialized||(this.initialized=!0,this.currentPct=t),!n){this.currentPct=t,this.grains=[],this.sparks=[],this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=n=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(n-e)/1e3));e=n,this.step(t),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}step(e){let o=this.hovering?1.85:1;this.phase+=e*3*o,this.pulseRing>0&&(this.pulseRing=Math.max(0,this.pulseRing-e*1.8)),this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6);let n=64,t=115,a=le(this.currentPct/100,0,1),i=t-Math.sqrt(a)*42,r=this.hovering?22:14;a<.99&&this.grains.length<r&&Math.random()<e*(20*o)&&this.grains.push({y:n,xOff:(Math.random()-.5)*2.6+this.pointerNormX*1.6,vy:(44+Math.random()*28)*o,r:.9+Math.random()*.9,alpha:.65+Math.random()*.35});for(let l=this.grains.length-1;l>=0;l--){let c=this.grains[l];c.y+=c.vy*e,c.xOff+=this.pointerNormX*8*e,c.y>=i&&(this.grains.splice(l,1),this.sparks.length<18&&this.sparks.push({x:62+c.xOff*.5+(Math.random()-.5)*4,y:i,vx:(Math.random()-.5)*(this.hovering?36:26),vy:-(10+Math.random()*16),life:1,r:.8+Math.random()*.8}))}for(let l=this.sparks.length-1;l>=0;l--){let c=this.sparks[l];c.x+=c.vx*e,c.y+=c.vy*e,c.vy+=46*e,c.life-=e*2.2,c.life<=0&&this.sparks.splice(l,1)}}render(){let n=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(124*n)||this.canvas.height!==Math.round(128*n))&&(this.canvas.width=Math.round(124*n),this.canvas.height=Math.round(128*n));let t=this.ctx;t.setTransform(n,0,0,n,0,0),t.clearRect(0,0,124,128);let a=124/2,i=13,r=64,l=115,c=34,d=3.4,p=le(this.currentPct/100,0,1),u=1-p,b=ve(this.currentPct),x=.75+Math.sin(this.phase)*.25,w=()=>{t.beginPath(),t.moveTo(a-c,i),t.lineTo(a+c,i),t.bezierCurveTo(a+c,i+24,a+d,r-13,a+d,r),t.lineTo(a-d,r),t.bezierCurveTo(a-d,r-13,a-c,i+24,a-c,i),t.closePath()},m=()=>{t.beginPath(),t.moveTo(a-d,r),t.lineTo(a+d,r),t.bezierCurveTo(a+d,r+13,a+c,l-24,a+c,l),t.lineTo(a-c,l),t.bezierCurveTo(a-c,l-24,a-d,r+13,a-d,r),t.closePath()},$=t.createRadialGradient(a+this.pointerNormX*8,l-6,4,a,l-4,this.hovering?44:38);$.addColorStop(0,b.glow),$.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=(this.hovering?.78:.55)+x*.35,t.fillStyle=$,t.beginPath(),t.ellipse(a,l-2,this.hovering?38:34,11,0,0,Math.PI*2),t.fill(),this.pulseRing>.02&&(t.globalAlpha=this.pulseRing*.75,t.strokeStyle=b.light,t.lineWidth=1.6,t.beginPath(),t.arc(a,r,(1-this.pulseRing)*46+6,0,Math.PI*2),t.stroke()),t.restore();let v=this.isDark?"rgba(255,255,255,0.045)":"rgba(241,245,249,0.72)";if(w(),t.fillStyle=v,t.fill(),m(),t.fillStyle=v,t.fill(),u>.01){t.save(),w(),t.clip();let y=Math.pow(u,.72)*(r-i-4),E=r-y,z=t.createLinearGradient(a,E,a,r);z.addColorStop(0,this.isDark?"rgba(148,163,184,0.44)":"rgba(148,163,184,0.52)"),z.addColorStop(1,this.isDark?"rgba(100,116,139,0.22)":"rgba(100,116,139,0.26)"),t.beginPath(),t.moveTo(a-c,E),t.quadraticCurveTo(a,E+3.5+Math.sin(this.phase)*.6,a+c,E),t.lineTo(a+c,r),t.lineTo(a-c,r),t.closePath(),t.fillStyle=z,t.fill(),t.restore()}if(t.save(),m(),t.clip(),p>.01){let y=Math.sqrt(p)*(l-r-4),E=l-y,z=l-y*.56,I=t.createLinearGradient(a,E,a,l);I.addColorStop(0,b.light),I.addColorStop(.48,b.mid),I.addColorStop(1,b.deep),t.beginPath(),t.moveTo(a-c-2,l+2),t.lineTo(a-c-2,z),t.quadraticCurveTo(a,E-4,a+c+2,z),t.lineTo(a+c+2,l+2),t.closePath(),t.fillStyle=I,t.fill(),t.beginPath(),t.moveTo(a-14,z+1),t.quadraticCurveTo(a,E-2,a+14,z+1),t.strokeStyle=b.rim,t.globalAlpha=.48+x*.32,t.lineWidth=1.4,t.stroke(),t.globalAlpha=1}if(p<.99){let y=l-Math.sqrt(p)*(l-r-6);t.strokeStyle=b.light,t.globalAlpha=.36+x*.16,t.lineWidth=1.2,t.beginPath(),t.moveTo(a,r),t.lineTo(a,y),t.stroke(),t.globalAlpha=1;for(let E of this.grains)t.beginPath(),t.arc(a+E.xOff,E.y,E.r,0,Math.PI*2),t.fillStyle=b.rim,t.globalAlpha=E.alpha,t.fill();for(let E of this.sparks)t.beginPath(),t.arc(E.x,E.y,E.r,0,Math.PI*2),t.fillStyle=b.rim,t.globalAlpha=le(E.life,0,1)*.85,t.fill();t.globalAlpha=1}t.restore();let h=this.isDark?"rgba(255,255,255,0.24)":"rgba(100,116,139,0.38)";w(),t.strokeStyle=h,t.lineWidth=1.3,t.stroke(),m(),t.stroke();let f=t.createLinearGradient(a-c-5,0,a+c+5,0);this.isDark?(f.addColorStop(0,"#475569"),f.addColorStop(.5,"#cbd5e1"),f.addColorStop(1,"#475569")):(f.addColorStop(0,"#94a3b8"),f.addColorStop(.5,"#e2e8f0"),f.addColorStop(1,"#94a3b8")),t.fillStyle=f,t.beginPath(),t.roundRect(a-c-4,i-4,(c+4)*2,4,2),t.roundRect(a-c-4,l,(c+4)*2,4,2),t.fill(),t.beginPath(),t.roundRect(a-22,r-10,44,20,10),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.86)":"rgba(255, 255, 255, 0.92)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 11px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,a,r+.5)}};function bo(s){let e=le(s.pct,0,100),o=Math.round(e),n=ve(e),t=s.categories,a=s.maxTokens||1,i=[];if(t.length>0&&o>0)for(let c of t){let d=Math.max(1,Math.round(c.tokens/a*100));for(let p=0;p<d&&i.length<o;p++)i.push(`${c.label} \xB7 ${Bt(c.tokens)} (${c.percent}%)`)}for(;i.length<o;)i.push(`\u5DF2\u5360\u7528 ${Math.round(e)}%`);let r=s.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-grid-box" title="10\xD710 \u5149\u5B66\u6676\u683C \xB7 \u6BCF\u683C\u4EE3\u8868 1% \u4E0A\u4E0B\u6587">
      <div class="cviz-grid-10">${Array.from({length:100},(c,d)=>{let p=d<o,u=p&&d===o-1,b=Math.floor(d/10),x=d%10,w=o>1?d/(o-1):.5,m=p?ht(n,w):r,$=p?i[d]:`\u7A7A\u95F2\u683C #${d+1}`,v=((b+x)*.14).toFixed(2),h=p&&s.animated?u?`box-shadow:0 0 7px ${n.light};`:`animation-delay:${v}s;`:"";return`<span class="${p?u?"cviz-cell is-tip":s.animated?"cviz-cell is-wave":"cviz-cell":"cviz-cell"}" style="background:${m};${h}" title="${Rt($)}"></span>`}).join("")}</div>
      <div class="cviz-mini-foot">
        <span style="color:${n.accent};font-weight:700;">${Math.round(e)}%</span>
        <span>${o}/100 \u683C</span>
      </div>
    </div>
  `}function Fe(s,e,o,n){let t=(n-90)*Math.PI/180;return{x:s+o*Math.cos(t),y:e+o*Math.sin(t)}}function je(s,e,o,n,t){let a=Fe(s,e,o,n),i=Fe(s,e,o,t),l=t-n>180?1:0;return`M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${o} ${o} 0 ${l} 1 ${i.x.toFixed(2)} ${i.y.toFixed(2)}`}function go(s){let e=le(s.pct,0,100),o=ve(e),n=64,t=68,a=48,i=-120,r=240,l=i+e/100*r,c=s.isDark?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)",d=s.isDark?"rgba(255,255,255,0.22)":"rgba(15,23,42,0.22)",p=s.isDark?"#f8fafc":"#0f172a",u=s.isDark?"#989fae":"#64748b",b=Array.from({length:21},($,v)=>{let h=i+v/20*r,f=v%5===0||v===12||v===16,y=Fe(n,t,a-(f?10.5:7.5),h),E=Fe(n,t,a-5,h),z=v===16?"#fb7185":v===12?"#fbbf24":d;return`<line x1="${y.x.toFixed(1)}" y1="${y.y.toFixed(1)}" x2="${E.x.toFixed(1)}" y2="${E.y.toFixed(1)}" stroke="${z}" stroke-width="${f?1.4:.85}" stroke-linecap="round" />`}).join(""),x=Math.max(i+2,l),w=je(n,t,a,i,x),m=Fe(n,t,a,x);return`
    <svg class="cviz-svg" viewBox="0 0 128 124" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${o.deep}" />
          <stop offset="55%" stop-color="${o.mid}" />
          <stop offset="100%" stop-color="${o.light}" />
        </linearGradient>
      </defs>
      <path d="${je(n,t,a,i,i+r)}" fill="none" stroke="${c}" stroke-width="8.5" stroke-linecap="round" />
      <path d="${je(n,t,a,i+r*.6,i+r*.8)}" fill="none" stroke="rgba(245,158,11,0.22)" stroke-width="8.5" />
      <path d="${je(n,t,a,i+r*.8,i+r)}" fill="none" stroke="rgba(244,63,94,0.26)" stroke-width="8.5" stroke-linecap="round" />
      ${b}
      ${e>.5?`<path d="${w}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="8.5" stroke-linecap="round" />`:""}
      ${e>2&&s.animated?`<path class="cviz-arc-flow" d="${w}" fill="none" stroke="${o.rim}" stroke-width="3" stroke-linecap="round" opacity="0.65" />`:""}
      ${e>.5?`${s.animated?`<circle class="cviz-knob-ping" cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="5" fill="none" stroke="${o.light}" stroke-width="1.6" />`:""}
             <circle cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="4.8" fill="${o.rim}" stroke="${o.mid}" stroke-width="2" />`:""}
      <text x="${n}" y="${t+2}" text-anchor="middle" fill="${p}" font-size="20" font-weight="700">${Math.round(e)}%</text>
      <text x="${n}" y="${t+18}" text-anchor="middle" fill="${o.accent}" font-size="9.5" font-weight="600">${o.statusText}</text>
      <text x="22" y="112" text-anchor="middle" fill="${u}" font-size="8.5">0</text>
      <text x="106" y="112" text-anchor="middle" fill="${u}" font-size="8.5">100</text>
    </svg>
  `}function fo(s){let e=le(s.pct,0,100),o=12,n=Math.round(e/100*o),t=ve(e),a=s.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-prism-wrap" title="12 \u8282\u540C\u8272\u7CFB\u5149\u5B66\u68F1\u955C\u6301\u7EED\u5145\u80FD\u67F1">
      <div class="cviz-prism-col">${Array.from({length:o},(r,l)=>{let c=o-1-l,d=c<n,p=d&&c===n-1,u=o>1?c/(o-1):.5,b=ht(t,u),x=(c*.13).toFixed(2),w=d?`background:linear-gradient(90deg, ${b}, ${ct(b,t.rim,.25)});box-shadow:inset 0 1px 0 rgba(255,255,255,0.42)${p?`, 0 0 9px ${t.mid}`:""};${s.animated?`animation-delay:${x}s;`:""}`:`background:${a};`;return`<div class="${d?p&&s.animated?"cviz-prism-seg is-top-glow":s.animated?"cviz-prism-seg is-charge":"cviz-prism-seg":"cviz-prism-seg"}" style="${w}"></div>`}).join("")}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${t.accent};">${Math.round(e)}%</span>
        <span>0%</span>
      </div>
    </div>
  `}function vo(s){let e=le(s.pct,0,100),o=le(s.cacheHitRate,0,100),n=ve(e),t=64,a=64,i=49,r=35,l=2*Math.PI*i,c=2*Math.PI*r,d=s.isDark?"rgba(255,255,255,0.09)":"rgba(15,23,42,0.08)",p=s.isDark?"#f8fafc":"#0f172a",u=s.isDark?"#989fae":"#64748b",b="",x=s.categories;if(x.length>0&&s.maxTokens>0){let v=0,h=x.filter(f=>f.tokens>0);b=h.map((f,y)=>{let E=le(f.tokens/s.maxTokens,0,1-v);if(E<=.003)return"";let z=Math.max(2,E*l-(h.length>1?1.8:0)),I=-v*l;v+=E;let R=h.length>1?y/(h.length-1):.5,G=ht(n,.15+R*.75);return`<circle cx="${t}" cy="${a}" r="${i}" fill="none" stroke="${G}" stroke-width="8.5" stroke-dasharray="${z.toFixed(2)} ${(l-z).toFixed(2)}" stroke-dashoffset="${I.toFixed(2)}" transform="rotate(-90 ${t} ${a})"><title>${Rt(f.label)}: ${Bt(f.tokens)} (${f.percent}%)</title></circle>`}).join("")}else if(e>0){let v=e/100*l;b=`<circle cx="${t}" cy="${a}" r="${i}" fill="none" stroke="${n.mid}" stroke-width="8.5" stroke-linecap="round" stroke-dasharray="${v.toFixed(2)} ${(l-v).toFixed(2)}" transform="rotate(-90 ${t} ${a})" />`}let w=o/100*c,m=e/100*360,$=Fe(t,a,i,m);return`
    <svg class="cviz-svg" viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="${t}" cy="${a}" r="${i}" fill="none" stroke="${d}" stroke-width="8.5" />
      ${b}
      ${s.animated?`<g class="cviz-orbit-spin" style="transform-origin:${t}px ${a}px;">
               <circle cx="${t}" cy="${a}" r="${i}" fill="none" stroke="${n.rim}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="22 ${(l-22).toFixed(1)}" opacity="0.62" />
             </g>`:""}
      ${e>1&&s.animated?`<circle class="cviz-knob-ping" cx="${$.x.toFixed(1)}" cy="${$.y.toFixed(1)}" r="4.5" fill="none" stroke="${n.light}" stroke-width="1.4" />`:""}
      <circle cx="${t}" cy="${a}" r="${r}" fill="none" stroke="${d}" stroke-width="5.5" />
      ${o>0?`<circle class="${s.animated?"cviz-ring-breathe":""}" cx="${t}" cy="${a}" r="${r}" fill="none" stroke="${n.light}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${w.toFixed(2)} ${(c-w).toFixed(2)}" transform="rotate(-90 ${t} ${a})" opacity="0.72" />`:""}
      <text x="${t}" y="${a-1}" text-anchor="middle" fill="${p}" font-size="17" font-weight="700">${Math.round(e)}%</text>
      <text x="${t}" y="${a+14}" text-anchor="middle" fill="${n.accent}" font-size="9" font-weight="600">\u7F13\u5B58 ${Math.round(o)}%</text>
      <text x="${t}" y="${a+25}" text-anchor="middle" fill="${u}" font-size="8">\u5916\u5360 / \u5185\u7F13</text>
    </svg>
  `}var Ye=class{constructor(e,o){this.container=e;this.style=o}style;vial=null;orb=null;hourglass=null;lastData=null;getStyle(){return this.style}setStyle(e,o){e!==this.style&&(this.teardownActive(),this.style=e);let n=o??this.lastData;n&&this.update(n)}update(e){if(this.lastData=e,this.style==="vial"){if(this.vial)this.vial.setTheme(e.isDark);else{this.container.innerHTML='<canvas class="cviz-vial-canvas" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>';let o=this.container.querySelector("canvas");o&&(this.vial=new Ve(o,{isDark:e.isDark}))}this.vial?.setPercent(e.pct,e.animated);return}if(this.style==="orb"){if(!this.orb){this.container.innerHTML='<canvas class="cviz-orb-canvas" title="\u79FB\u52A8\u9F20\u6807\u6643\u52A8\u6C34\u6676\u7403\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6D41\u4F53\u6CE2"></canvas>';let o=this.container.querySelector("canvas");o&&(this.orb=new dt(o,e.isDark))}this.orb?.update(e.pct,e.isDark,e.animated);return}if(this.style==="hourglass"){if(!this.hourglass){this.container.innerHTML='<canvas class="cviz-hg-canvas" style="cursor:pointer;" title="\u79FB\u52A8\u9F20\u6807\u52A0\u901F\u5E76\u504F\u6298\u6D41\u6C99\uFF0C\u70B9\u51FB\u6FC0\u53D1\u6D41\u6C99\u661F\u7206"></canvas>';let o=this.container.querySelector("canvas");o&&(this.hourglass=new pt(o,e.isDark))}this.hourglass?.update(e.pct,e.isDark,e.animated);return}this.teardownActive(),this.style==="grid"?this.container.innerHTML=bo(e):this.style==="gauge"?this.container.innerHTML=go(e):this.style==="prism"?this.container.innerHTML=fo(e):this.style==="rings"&&(this.container.innerHTML=vo(e))}destroy(){this.teardownActive(),this.container.innerHTML=""}teardownActive(){this.vial&&(this.vial.destroy(),this.vial=null),this.orb&&(this.orb.destroy(),this.orb=null),this.hourglass&&(this.hourglass.destroy(),this.hourglass=null)}};function Ft(s){let e=s?"#989fae":"#64748b",o=s?"rgba(255,255,255,0.08)":"rgba(148,163,184,0.22)";return`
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
      background: ${s?"rgba(0,0,0,0.26)":"rgba(241,245,249,0.9)"};
      border: 1px solid ${o};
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
      background: ${s?"rgba(0,0,0,0.28)":"rgba(241,245,249,0.92)"};
      border: 1px solid ${o};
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
  `}var we=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],Xe=[{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Gemini 4 Neon",familyKey:"neon",matchRegex:/gemini.*neon|\bneon\b/i,excludeRegex:/orchestrator/i},{symbol:"C",tone:"violet",color:"#8b5cf6",accent:"#c4b5fd",displayName:"Gemini 4 Carbon",familyKey:"carbon",matchRegex:/gemini.*carbon|\bcarbon\b/i,excludeRegex:/orchestrator/i},{symbol:"Ar",tone:"mint",color:"#14b8a6",accent:"#5eead4",displayName:"Gemini 4 Argon",familyKey:"argon",matchRegex:/gemini.*argon|\bargon\b/i,excludeRegex:/orchestrator/i},{symbol:"H",tone:"sky",color:"#38bdf8",accent:"#7dd3fc",displayName:"Gemini 4 Hydrogen",familyKey:"hydrogen",matchRegex:/gemini.*hydrogen|\bhydrogen\b|flash[-_\s]?lite/i,excludeRegex:/orchestrator/i},{symbol:"F",tone:"sky",color:"#06b6d4",accent:"#67e8f9",displayName:"Gemini 3.8 Flash",familyKey:"flash",matchRegex:/\bflash\b/i,excludeRegex:/lite/i},{symbol:"O",tone:"amber",color:"#f59e0b",accent:"#fde68a",displayName:"Orchestrator \u7F16\u6392\u5668",familyKey:"orchestrator",matchRegex:/orchestrator/i},{symbol:"Kr",tone:"violet",color:"#a855f7",accent:"#d8b4fe",displayName:"Claude Opus",familyKey:"opus",matchRegex:/claude.*opus|\bopus\b/i},{symbol:"Si",tone:"mint",color:"#10b981",accent:"#6ee7b7",displayName:"Claude Sonnet",familyKey:"sonnet",matchRegex:/claude.*sonnet|\bsonnet\b/i},{symbol:"Xe",tone:"amber",color:"#eab308",accent:"#fef08a",displayName:"GPT-OSS / \u7B2C\u4E09\u65B9",familyKey:"gpt",matchRegex:/gpt|o3|o4|oss/i}],Pe={He:{heat:"low",label:"\u6781\u901F\u51B7\u5374 \xB7 \u5207\u81F3 Low"},N:{heat:"low",label:"\u8F7B\u76C8\u60F0\u5316 \xB7 \u5207\u81F3 Low"},B:{heat:"medium",label:"\u7A33\u6001\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Mg:{heat:"medium",label:"\u5E73\u8861\u50AC\u5316 \xB7 \u5207\u81F3 Medium"},Al:{heat:"medium",label:"\u65E5\u5E38\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Ti:{heat:"high",label:"\u9AD8\u5F3A\u589E\u538B \xB7 \u5207\u81F3 High"},Fe:{heat:"high",label:"\u6DF1\u5EA6\u50AC\u5316 \xB7 \u5207\u81F3 High"},Co:{heat:"high",label:"\u84DD\u7130\u63A8\u7406 \xB7 \u5207\u81F3 High"},Au:{heat:"high",label:"\u9AD8\u9636\u7194\u70BC \xB7 \u5207\u81F3 High"},Pt:{heat:"xhigh",label:"\u8D85\u9891\u50AC\u5316 \xB7 \u5207\u81F3 Extra High"},W:{heat:"xhigh",label:"\u6781\u6E29\u805A\u7126 \xB7 \u5207\u81F3 Extra High"},Ir:{heat:"xhigh",label:"\u6781\u9650\u63A8\u5BFC \xB7 \u5207\u81F3 Extra High"}},Qe=["Ge","Cu","Zn","Ag","Sn","Ga","Zr","Nb"],ut=new Set(Xe.map(s=>s.symbol)),mt=new Map(Xe.map(s=>[s.symbol,s])),bt=new Set(["Li","Na","K","Rb","Cs","Fr"]),gt=new Set(["F","Cl","Br","I","At","Ts"]),xo=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),It=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),zt=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),yo=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function wo(s){return It.has(s)?"radioactive":ut.has(s)?"core":bt.has(s)?"alkali":gt.has(s)?"halogen":xo.has(s)?"noble":zt.has(s)?"metal":"other"}var _e=yo.map(([s,e,o,n,t,a,i,r,l])=>({z:s,symbol:e,zhName:o,enName:n,mass:t,row:a,col:i,family:wo(e),familyLabel:r,intro:l,radioactive:It.has(e),heavy:zt.has(e)}));var Ie=["low","medium","high","xhigh"];function ft(s){return/\bxhigh\b|extra\s*high|\bmax\b/i.test(s)?"xhigh":/(?<!extra\s)\bhigh\b/i.test(s)?"high":/\bmedium\b|\bmed\b/i.test(s)?"medium":/\blow\b|minimal/i.test(s)?"low":null}function vt(s){return s.replace(/\((?:extra\s*high|xhigh|high|medium|med|low|minimal|max)\)/gi,"").replace(/\b(?:extra\s*high|xhigh|high|medium|low)\b/gi,"").replace(/\s+/g," ").trim()}function fe(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}var Ze=class{constructor(e,o){this.callbacks=o;e.innerHTML=`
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
            ${o?.onClose?'<button type="button" class="mlab-close-btn" title="\u6536\u8D77">\xD7</button>':""}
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
                ${we.map(t=>`<button type="button" class="mlab-heat-btn ${t.id==="medium"?"is-active":""}" data-heat="${t.id}" title="${t.label}\uFF1A${t.desc}">${t.shortLabel}</button>`).join("")}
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
    `,this.panelEl=e.querySelector(".mlab-panel"),this.topProgressEl=e.querySelector(".mlab-top-progress"),this.topProgressFillEl=e.querySelector(".mlab-top-progress-fill"),this.activeSymEl=e.querySelector(".mlab-cur-sym"),this.activeNameEl=e.querySelector(".mlab-cur-name"),this.stabilityPillEl=e.querySelector(".mlab-stability-pill"),this.recessTitleEl=e.querySelector(".mlab-recess-brand"),this.recessSubEl=e.querySelector(".mlab-recess-sub"),this.bioCardEl=e.querySelector(".mlab-bio-card"),this.switchHudEl=e.querySelector(".mlab-switch-hud"),this.slotsEl=e.querySelector(".mlab-slots-row"),this.targetPreviewEl=e.querySelector(".mlab-target-preview"),this.brewBtnEl=e.querySelector(".mlab-brew-btn"),this.toastEl=e.querySelector(".mlab-birth-toast"),this.flaskSlotEl=e.querySelector(".mlab-flask-slot");let n=e.querySelector(".mlab-flask-mount");this.flask=new We(n,"mlab"),this.panelEl.querySelector(".mlab-close-btn")?.addEventListener("click",()=>{this.callbacks?.onClose?.()}),this.buildGrid(),this.rebuildBindings(),this.renderSlots(),this.bindControls(),this.refreshPreviewAndHeatSupport()}quotaModels=[];hostChoices=[];currentSelectedLabel="";bindingBySymbol=new Map;slots=[];heat="medium";brewing=!1;activeBadgeSymbol="Ne";activeModelTitle="Gemini 4 Neon";flask=null;vialAnimated=!0;autoCloseTimer=null;switchRaf=null;switchGuardTimer=null;pendingCommitOutcome=null;cellByCoord=new Map;cellBySymbol=new Map;panelEl;topProgressEl;topProgressFillEl;activeSymEl;activeNameEl;stabilityPillEl;recessTitleEl;recessSubEl;bioCardEl;switchHudEl;slotsEl;targetPreviewEl;brewBtnEl;toastEl;flaskSlotEl;setAnimated(e){this.vialAnimated=e,this.flask?.setAnimated(e)}setModels(e){this.quotaModels=e,this.rebuildBindings(),this.refreshPreviewAndHeatSupport()}setHostModelChoices(e,o){if(this.hostChoices=e.filter(n=>!!n.label),o){this.currentSelectedLabel=o;let n=ft(o);n&&this.applyHeatUi(n,!1)}this.rebuildBindings(),this.syncActiveBadgeFromCurrent(),this.refreshPreviewAndHeatSupport()}destroy(){if(this.pendingCommitOutcome){let e=this.pendingCommitOutcome;this.pendingCommitOutcome=null,this.callbacks?.onModelPicked?.(e.name,e.appliedHeat,e.symbol,e.modelId)}this.stopSwitchAnim(),this.cancelAutoClose(),this.flask?.destroy();for(let e of document.querySelectorAll(".mlab-fly-drop, .mlab-boom-canvas"))e.remove()}stopSwitchAnim(){this.switchRaf!==null&&(cancelAnimationFrame(this.switchRaf),this.switchRaf=null),this.switchGuardTimer!==null&&(window.clearTimeout(this.switchGuardTimer),this.switchGuardTimer=null)}cancelAutoClose(){this.autoCloseTimer!==null&&(window.clearTimeout(this.autoCloseTimer),this.autoCloseTimer=null),this.panelEl.classList.remove("is-closing","is-switch-done"),!this.brewing&&!this.switchHudEl.hidden&&(this.switchHudEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.topProgressEl.classList.remove("is-active","is-done"),this.topProgressFillEl.style.width="0%",this.refreshPreviewAndHeatSupport())}lookupQuotaPct(e,o){let n=e.toLowerCase(),t=(o||"").toLowerCase(),a=this.quotaModels.find(i=>{let r=i.label.toLowerCase(),l=i.modelId.toLowerCase();return r===n||t&&l===t||r.includes(vt(n))});return a?a.remainingPercent:null}rebuildBindings(){this.bindingBySymbol.clear();let e=this.hostChoices.length>0?this.hostChoices.map(t=>({...t,remainingPercent:t.remainingPercent??this.lookupQuotaPct(t.label,t.modelId)})):this.quotaModels.map(t=>({label:t.label,modelId:t.modelId,tagTitle:t.tagTitle,remainingPercent:t.remainingPercent})),o=new Set;for(let t of Xe){let a=e.filter(l=>{if(o.has(l))return!1;let c=`${l.label} ${l.modelId||""}`;return!(!t.matchRegex.test(c)||t.excludeRegex&&t.excludeRegex.test(c))});if(a.length===0)continue;for(let l of a)o.add(l);let i=a.map(l=>({choice:l,heat:ft(l.label),subVariant:t.symbol==="O"?l.label.match(/\(([^)]+)\)/)?.[1]?.toLowerCase():void 0})),r=Array.from(new Set(i.map(l=>l.heat).filter(l=>l!==null))).sort((l,c)=>Ie.indexOf(l)-Ie.indexOf(c));this.bindingBySymbol.set(t.symbol,{symbol:t.symbol,familyLabel:vt(a[0].label)||t.displayName,tone:t.tone,color:t.color,accent:t.accent,variants:i,supportedHeats:r})}let n=e.filter(t=>!o.has(t));if(n.length>0){let t=new Map;for(let i of n){let r=vt(i.label)||i.label,l=t.get(r)||[];l.push(i),t.set(r,l)}let a=0;for(let[i,r]of t.entries()){for(;a<Qe.length&&this.bindingBySymbol.has(Qe[a]);)a++;let l=Qe[a++];if(!l)break;let c=r.map(p=>({choice:p,heat:ft(p.label)})),d=Array.from(new Set(c.map(p=>p.heat).filter(p=>p!==null))).sort((p,u)=>Ie.indexOf(p)-Ie.indexOf(u));this.bindingBySymbol.set(l,{symbol:l,familyLabel:i,tone:"sky",color:"#38bdf8",accent:"#7dd3fc",variants:c,supportedHeats:d})}}this.refreshElementBadges()}syncActiveBadgeFromCurrent(){if(!this.currentSelectedLabel)return;let e=this.currentSelectedLabel.toLowerCase();for(let[o,n]of this.bindingBySymbol.entries()){let t=n.variants.find(a=>a.choice.label.toLowerCase()===e);if(t){this.activeBadgeSymbol=o,this.activeModelTitle=t.choice.label,this.updateActivePill();return}}this.activeModelTitle=this.currentSelectedLabel,this.updateActivePill()}evaluateStability(){let e=this.slots.length;if(e===0)return{unstable:!1,level:"calm",reason:"\u5C31\u7EEA"};let o=this.slots.filter(r=>r.radioactive).length,n=this.slots.filter(r=>!this.bindingBySymbol.has(r.symbol)&&!ut.has(r.symbol)&&!Pe[r.symbol]).length,t=this.slots.some(r=>bt.has(r.symbol)),a=this.slots.some(r=>gt.has(r.symbol)&&!this.bindingBySymbol.has(r.symbol)),i=this.heat==="high"||this.heat==="xhigh";return o>=2||o>=1&&i&&e>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:t&&(a||this.slots.some(r=>r.symbol==="Cl"||r.symbol==="Br"))?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u5364\u7D20\u5267\u70C8\u653E\u70ED"}:n>=3||e>=4&&n>=2?{unstable:!0,level:"critical",reason:"\u672A\u77E5\u6742\u8D28\u6676\u683C\u574D\u584C"}:n>=2||o===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let e=this.evaluateStability();return this.panelEl.dataset.stability=e.level,this.brewBtnEl.classList.toggle("is-danger",e.unstable),this.brewing||(this.brewBtnEl.textContent=e.unstable?"\u5F15\u7206 \u26A1":"\u5207\u6362"),this.stabilityPillEl.className=`mlab-stability-pill is-${e.level}`,this.stabilityPillEl.textContent=e.level==="critical"?`\u26A0 ${e.reason}`:e.reason,e}buildGrid(){let e=this.panelEl.querySelector(".mlab-main-grid"),o=this.panelEl.querySelector(".mlab-f-grid");for(let n of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let t=document.createElement("div");t.className="mlab-range-marker",t.style.gridRow=String(n.row),t.style.gridColumn=String(n.col),t.textContent=n.text,e.appendChild(t)}for(let n of _e){let t=document.createElement("button");t.type="button",t.className="mlab-cell",t.dataset.symbol=n.symbol,t.textContent=n.symbol,n.radioactive&&t.classList.add("is-radioactive"),Pe[n.symbol]&&t.classList.add("is-catalyst"),n.row<=7?(t.style.gridRow=String(n.row),t.style.gridColumn=String(n.col),e.appendChild(t)):(t.style.gridRow=String(n.row-7),t.style.gridColumn=String(n.col),o.appendChild(t)),this.cellByCoord.set(`${n.row}:${n.col}`,t),this.cellBySymbol.set(n.symbol,t),t.addEventListener("mouseenter",()=>this.onHoverElement(n)),t.addEventListener("focus",()=>this.onHoverElement(n)),t.addEventListener("click",()=>this.onPickElement(n,t)),t.addEventListener("dblclick",a=>{a.preventDefault(),!(this.brewing||!this.bindingBySymbol.has(n.symbol))&&(this.slots=[n],this.renderSlots(),this.syncFlaskFromSlots(!0),this.refreshPreviewAndHeatSupport(),this.runBrew(!0))})}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.brewing||!this.switchHudEl.hidden||(this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.refreshRecessDefault())})}refreshRecessDefault(){let e=this.evaluateStability();if(e.level==="critical"){this.recessTitleEl.textContent="\u26A1 \u914D\u65B9\u5931\u7A33\u9884\u8B66",this.recessSubEl.textContent=`${e.reason} \xB7 \u70B9\u51FB\u300C\u5F15\u7206 \u26A1\u300D\u89E6\u53D1\u8FC7\u8F7D\u91CD\u7F6E`;return}let o=this.bindingBySymbol.size;this.recessTitleEl.textContent="Model Lab",this.recessSubEl.textContent=o>0?`\u5DF2\u7ED1\u5B9A ${o} \u7EC4\u771F\u5B9E\u6A21\u578B\uFF08\u5171 ${this.hostChoices.length||this.quotaModels.length} \u6863\uFF09\xB7 \u6ED1\u8FC7\u67E5\u770B\u5143\u7D20\u4E0E\u5BF9\u5E94\u6A21\u578B`:"\u9AD8\u4EAE\u5143\u7D20\u9009\u6A21\u578B \xB7 \u50AC\u5316\u5242\u6216\u4E0B\u65B9\u6863\u4F4D\u5207\u601D\u8003\u7B49\u7EA7"}refreshElementBadges(){for(let[e,o]of this.cellBySymbol.entries()){o.classList.remove("is-featured","tone-mint","tone-violet","tone-coral","tone-amber","tone-sky");let n=this.bindingBySymbol.get(e),t=mt.get(e),a=Pe[e],i=_e.find(r=>r.symbol===e);if(o.removeAttribute("title"),n){o.classList.add("is-featured",`tone-${n.tone}`);let r=n.supportedHeats.length>0?n.supportedHeats.map(l=>l.toUpperCase()).join("/"):"\u9ED8\u8BA4";o.setAttribute("aria-label",`${i?.zhName||e} (${e}) \u2192 ${n.familyLabel} [${r}]\uFF08\u53CC\u51FB\u79D2\u5207\uFF09`)}else t&&this.hostChoices.length===0&&this.quotaModels.length===0?(o.classList.add("is-featured",`tone-${t.tone}`),o.setAttribute("aria-label",`${i?.zhName||e} (${e}) \u2192 ${t.displayName}`)):a&&i?o.setAttribute("aria-label",`${i.zhName} (${e}) \xB7 \u601D\u8003\u50AC\u5316\u5242\uFF1A${a.label}`):i&&o.setAttribute("aria-label",`#${i.z} ${i.zhName} (${i.enName})`)}this.refreshRecessDefault()}onHoverElement(e){if(this.brewing||!this.switchHudEl.hidden)return;let o=this.bindingBySymbol.get(e.symbol),n=Pe[e.symbol],t=e.radioactive?"tone-radio":o?`tone-${o.tone}`:n?"tone-amber":"tone-neutral",a="";if(o){let i=o.supportedHeats.length>0?o.supportedHeats.map(c=>we.find(d=>d.id===c)?.shortLabel||c).join("/"):"\u6807\u51C6",r=o.variants[0]?.choice.remainingPercent,l=r!=null?` \xB7 ${r}%`:"";a=`<div class="mlab-bio-quota">\u2726 <strong>${fe(o.familyLabel)}</strong> \xB7 ${i}${l}</div>`}else n&&(a=`<div class="mlab-bio-quota is-cat">\u26A1 \u601D\u8003\u50AC\u5316\u5242\uFF1A${fe(n.label)}</div>`);this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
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
        ${a}
      </div>
    `}triggerGridRipple(e){if(this.vialAnimated)for(let o of _e){if(o.symbol===e.symbol)continue;let n=Math.hypot(o.row-e.row,o.col-e.col);if(n>3)continue;let t=this.cellByCoord.get(`${o.row}:${o.col}`);if(!t)continue;let a=Math.round(n*36);window.setTimeout(()=>{t.classList.add("is-ripple-pulse"),window.setTimeout(()=>t.classList.remove("is-ripple-pulse"),240)},a)}}applyHeatUi(e,o=!0){this.heat=e,this.panelEl.dataset.heat=e,this.brewBtnEl.dataset.heat=e,this.flaskSlotEl.dataset.heat=e;for(let n of this.panelEl.querySelectorAll(".mlab-heat-btn"))n.classList.toggle("is-active",n.dataset.heat===e);o&&this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport()}onPickElement(e,o){if(this.cancelAutoClose(),this.brewing)return;this.slots.length>=5&&this.slots.shift(),this.slots.push(e),o.classList.add("is-picked-flash"),window.setTimeout(()=>o.classList.remove("is-picked-flash"),220),this.triggerGridRipple(e);let n=Pe[e.symbol];if(n)this.applyHeatUi(n.heat,!1);else if(this.bindingBySymbol.has(e.symbol)){let i=this.slots.filter(l=>l.symbol===e.symbol).length,r=this.bindingBySymbol.get(e.symbol);if(i>=2){let l=r.supportedHeats.includes("xhigh")?"xhigh":r.supportedHeats[r.supportedHeats.length-1]||"high";this.applyHeatUi(l,!1)}else if(r.supportedHeats.length>0&&!r.supportedHeats.includes(this.heat)){let l=this.pickVariantForHeat(r,this.heat).actualHeat;this.applyHeatUi(l,!1)}}let t=this.bindingBySymbol.get(e.symbol),a=e.radioactive?"#c8c946":t?.color||(n?"#f59e0b":e.family==="alkali"?"#fb7185":"#60a5fa");this.vialAnimated?this.launchParabolaDrop(o,e.symbol,a,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.refreshPreviewAndHeatSupport()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let e=_e.filter(n=>!this.bindingBySymbol.has(n.symbol)&&!Pe[n.symbol]),o=[];for(let n=0;n<5;n++)o.push(e[Math.floor(Math.random()*e.length)]);o.forEach((n,t)=>{window.setTimeout(()=>{if(this.brewing)return;let a=this.cellByCoord.get(`${n.row}:${n.col}`);a&&this.onPickElement(n,a)},t*75)})}launchParabolaDrop(e,o,n,t){if(!this.flask){t();return}let a=e.getBoundingClientRect(),i=a.left+a.width/2,r=a.top+a.height/2,l=this.flask.getMouthClientPoint(),c=l.x,d=l.y,p=document.createElement("div");p.className="mlab-fly-drop",p.textContent=o,p.style.left=`${i}px`,p.style.top=`${r}px`,p.style.setProperty("--drop-color",n),document.body.appendChild(p);let u=performance.now(),b=310,x=(i+c)*.5,w=Math.min(r,d)-42,m=$=>{let v=Math.min(1,($-u)/b);if(v<.22){let h=v/.22;p.style.transform=`translate(-50%, -50%) scale(${1+h*.16}) rotate(${h*12}deg)`,p.style.borderRadius="5px"}else{let h=(v-.22)/.78,f=1-Math.pow(1-h,2.2),y=1-f,E=y*y*i+2*y*f*x+f*f*c,z=y*y*r+2*y*f*w+f*f*d;p.style.left=`${E}px`,p.style.top=`${z}px`,p.style.transform=`translate(-50%, -50%) scale(${1.16-f*.72})`,p.style.borderRadius=`${5+f*18}px`,f>.35&&(p.textContent="")}v<1&&p.isConnected?requestAnimationFrame(m):p.isConnected&&(p.remove(),t())};window.setTimeout(()=>{p.isConnected&&(p.remove(),t())},b+160),requestAnimationFrame(m)}syncFlaskFromSlots(e){let o=this.slots.length,n=this.evaluateStability(),t=o===0?.18:Math.min(.78,.2+o*.11),a=this.resolveBrewOutcome(),i=a.color,r=a.accent;n.level==="critical"?(i="#d9c638",r="#f7fa8c"):n.level==="volatile"&&(i="#f59e0b",r="#fde68a"),this.flask?.update({level:t,color:i,accentColor:r,agitation:n.level==="critical"?.68:this.heat==="xhigh"?.42:n.level==="volatile"?.35:.14,bubbleRate:n.level==="critical"?.88:this.heat==="xhigh"?.58:n.level==="volatile"?.45:.18,steamRate:n.level==="critical"?.75:this.heat==="xhigh"?.42:n.level==="volatile"?.22:0},e?.75:0),e&&this.flask?.splash(.8)}renderSlots(){let e=[];for(let o=0;o<5;o++){let n=this.slots[o];if(!n)e.push('<div class="mlab-slot is-empty"></div>');else{let t=this.bindingBySymbol.get(n.symbol),a=Pe[n.symbol],i=n.radioactive?"tone-radio":t?`tone-${t.tone}`:a?"tone-amber":n.family==="alkali"?"tone-coral":"tone-neutral";e.push(`<button type="button" class="mlab-slot is-filled ${i}" data-slot-idx="${o}" title="\u70B9\u51FB\u79FB\u9664 ${n.zhName} (${n.symbol})">${n.symbol}</button>`)}}this.slotsEl.innerHTML=e.join("");for(let o of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))o.addEventListener("click",()=>{if(this.brewing)return;let n=Number(o.dataset.slotIdx);Number.isInteger(n)&&(this.slots.splice(n,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())})}bindControls(){let e=this.panelEl.querySelectorAll(".mlab-heat-btn");for(let o of e)o.addEventListener("click",()=>{if(this.brewing)return;let n=o.dataset.heat||"medium";this.applyHeatUi(n,!0)});this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew(!1)})}resolveActiveBinding(){let e=this.slots.map(n=>n.symbol);if(e.includes("O")&&this.bindingBySymbol.has("O")){let n=e.includes("Ne")?"neon":e.includes("C")?"carbon":e.includes("Ar")?"argon":void 0;return{binding:this.bindingBySymbol.get("O"),subHint:n}}for(let n=this.slots.length-1;n>=0;n--){let t=this.bindingBySymbol.get(this.slots[n].symbol);if(t)return{binding:t}}return this.bindingBySymbol.has(this.activeBadgeSymbol)?{binding:this.bindingBySymbol.get(this.activeBadgeSymbol)}:{binding:this.bindingBySymbol.values().next().value??null}}pickVariantForHeat(e,o,n){if(n){let l=e.variants.find(c=>c.subVariant===n||c.choice.label.toLowerCase().includes(n));if(l)return{choice:l.choice,actualHeat:l.heat??o}}let t=e.variants.find(l=>l.heat===o);if(t)return{choice:t.choice,actualHeat:o};let a=Ie.indexOf(o),i=e.variants[0],r=99;for(let l of e.variants){let c=l.heat?Ie.indexOf(l.heat):1,d=Math.abs(c-a);d<r&&(r=d,i=l)}return{choice:i.choice,actualHeat:i.heat??o}}resolveBrewOutcome(){let e=this.evaluateStability();if(e.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:e.reason};let{binding:o,subHint:n}=this.resolveActiveBinding();if(o){let{choice:i,actualHeat:r}=this.pickVariantForHeat(o,this.heat,n);return{symbol:o.symbol,name:i.label,modelId:i.modelId,appliedHeat:r,tone:o.tone,color:o.color,accent:o.accent,remainingPercent:i.remainingPercent}}let t=mt.get("Ne"),a=we.find(i=>i.id===this.heat)?.label||"Medium";return{symbol:t.symbol,name:`${t.displayName} (${a})`,appliedHeat:this.heat,tone:t.tone,color:t.color,accent:t.accent}}refreshPreviewAndHeatSupport(){let e=this.updateStabilityUi(),{binding:o}=this.resolveActiveBinding();for(let t of this.panelEl.querySelectorAll(".mlab-heat-btn")){let a=t.dataset.heat,i=!o||o.supportedHeats.length===0||o.supportedHeats.includes(a);t.classList.toggle("is-dim",!i)}if(e.unstable){this.targetPreviewEl.innerHTML=`<span class="mlab-prev-warn">\u26A0 ${fe(e.reason)}</span>`;return}let n=this.resolveBrewOutcome();this.targetPreviewEl.innerHTML=`<span class="mlab-prev-arrow">\u2192</span><strong title="${fe(n.name)}">${fe(n.name)}</strong>`}runBrew(e){this.stopSwitchAnim(),this.cancelAutoClose(),this.brewing=!0;let o=this.resolveBrewOutcome(),n=o.appliedHeat==="xhigh",t=o.appliedHeat==="high"||n;if(o.explosive){this.brewBtnEl.textContent="\u8FC7\u8F7D!!",this.brewBtnEl.classList.add("is-brewing"),this.panelEl.classList.add("is-overload-shake"),this.flask?.update({level:Math.max(.48,Math.min(.78,.34+this.slots.length*.09)),color:"#ef4444",accentColor:"#facc15",agitation:1,bubbleRate:1,steamRate:1},1),window.setTimeout(()=>{this.panelEl.classList.remove("is-overload-shake"),this.triggerExplosiveReset(o.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94")},760);return}this.pendingCommitOutcome=o;let a=n?"#a855f7":t?"#f97316":o.color,i=n?"#ec4899":t?"#f59e0b":o.accent,r=we.find(I=>I.id===o.appliedHeat)?.label||o.appliedHeat,l=e?820:1220;this.panelEl.style.setProperty("--sw-color",a),this.panelEl.style.setProperty("--sw-accent",i),this.panelEl.classList.remove("is-switch-done","is-closing"),this.panelEl.classList.add("is-switching"),this.topProgressEl.classList.remove("is-done"),this.topProgressEl.classList.add("is-active"),this.topProgressFillEl.style.width="0%",this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.switchHudEl.hidden=!1,this.switchHudEl.className="mlab-switch-hud is-running",this.switchHudEl.innerHTML=`
      <div class="mlab-hud-badge tone-${o.tone}">
        <span class="mlab-hud-sym">${fe(o.symbol)}</span>
      </div>
      <div class="mlab-hud-body">
        <div class="mlab-hud-top">
          <strong class="mlab-hud-name" title="${fe(o.name)}">${fe(o.name)}</strong>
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
          <span class="mlab-mini-prog-lbl">\u5207\u6362\u4E2D \u2192 ${fe(o.name)}</span>
          <span class="mlab-mini-prog-pct">0%</span>
        </div>
        <div class="mlab-mini-prog-track"><div class="mlab-mini-prog-fill"></div></div>
      </div>
    `,this.brewBtnEl.classList.remove("is-done"),this.brewBtnEl.classList.add("is-brewing","is-progressing"),this.brewBtnEl.innerHTML='<span class="mlab-brew-fill"></span><span class="mlab-brew-lbl">\u5207\u6362 0%</span>';let c=this.switchHudEl.querySelector(".mlab-hud-stage"),d=this.switchHudEl.querySelector(".mlab-hud-pct"),p=this.switchHudEl.querySelector(".mlab-hud-fill"),u=this.targetPreviewEl.querySelector(".mlab-mini-prog-pct"),b=this.targetPreviewEl.querySelector(".mlab-mini-prog-fill"),x=this.targetPreviewEl.querySelector(".mlab-mini-prog-lbl"),w=this.brewBtnEl.querySelector(".mlab-brew-fill"),m=this.brewBtnEl.querySelector(".mlab-brew-lbl"),$=Array.from(this.slotsEl.querySelectorAll(".mlab-slot.is-filled")),v=Math.max(.28,Math.min(.56,.22+this.slots.length*.08)),h=!1,f=I=>{let R=Math.max(0,Math.min(1,I)),G=R<.72?R/.72*.78:.78+Math.pow((R-.72)/.28,.82)*.22,V=Math.min(100,Math.round(G*100)),_=`${V}%`;this.topProgressFillEl.style.width=_,p&&(p.style.width=_),d&&(d.textContent=_),b&&(b.style.width=_),u&&(u.textContent=_),w&&(w.style.width=_);let C=V<36?"\u6C47\u805A\u5143\u7D20\u2026":V<74?`\u7194\u70BC\u8C03\u9891 \xB7 ${r}`:V<100?"\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u2026":"\u5DF2\u5207\u6362\u751F\u6548 \u2713";c&&(c.textContent=C),m&&(m.textContent=V<100?`\u5207\u6362 ${_}`:"\u5DF2\u5207\u6362 \u2713"),$.forEach((O,L)=>{let Z=(L+.3)/Math.max(1,$.length);O.classList.toggle("is-channeling",R>=Z*.75)}),this.flask?.update({level:Math.min(.84,v+G*.34),color:a,accentColor:i,agitation:.35+G*(n?.65:t?.55:.38),bubbleRate:.4+G*.58,steamRate:G>.35?(t?.82:.42)*G:.12},R===0?.9:0)},y=()=>{if(h)return;h=!0,this.stopSwitchAnim(),f(1);let I=this.pendingCommitOutcome||o;this.pendingCommitOutcome=null;let R=this.callbacks?.onModelPicked?.(I.name,I.appliedHeat,I.symbol,I.modelId),G=R?R.ok!==!1:!0,V=R?.appliedLabel||I.name;this.brewing=!1,this.panelEl.classList.remove("is-switching"),this.panelEl.classList.toggle("is-switch-done",G),this.topProgressEl.classList.add("is-done"),this.switchHudEl.classList.remove("is-running"),this.switchHudEl.classList.add(G?"is-done":"is-fail"),this.brewBtnEl.classList.remove("is-brewing"),this.brewBtnEl.classList.toggle("is-done",G),$.forEach(C=>C.classList.remove("is-channeling")),c&&(c.textContent=G?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 ${r}`:"\u5199\u5165\u672A\u751F\u6548"),x&&(x.textContent=G?`\u2713 \u5DF2\u5207\u6362\u81F3 ${V}`:"\u5207\u6362\u672A\u751F\u6548\uFF0C\u8BF7\u91CD\u8BD5"),m&&(m.textContent=G?"\u5DF2\u751F\u6548 \u2713":"\u672A\u751F\u6548"),G&&(this.currentSelectedLabel=V,this.activeBadgeSymbol=I.symbol,this.activeModelTitle=V,this.updateActivePill());let _=G?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 \u601D\u8003\uFF1A${r}`:"\u672A\u80FD\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u72B6\u6001\uFF08\u8BF7\u91CD\u8BD5\u6216\u6539\u7528\u539F\u751F\u5217\u8868\uFF09";this.showBirthToast({...I,name:V},_),this.flask?.update({level:.56,color:I.color,accentColor:I.accent,agitation:.18,bubbleRate:.25,steamRate:0},G?1:0),G&&this.vialAnimated&&this.launchPrismSparkles(a,i),G&&this.callbacks?.onClose?this.autoCloseTimer=window.setTimeout(()=>{this.panelEl.classList.add("is-closing"),this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.callbacks?.onClose?.()},220)},e?560:760):this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.brewBtnEl.classList.remove("is-progressing","is-done"),this.brewBtnEl.textContent="\u5207\u6362",this.targetPreviewEl.classList.remove("is-switching"),this.cancelAutoClose()},1200)},E=performance.now();f(0),this.switchGuardTimer=window.setTimeout(()=>y(),l+40);let z=I=>{if(h)return;let R=(I-E)/l;if(R>=1){y();return}f(R),this.switchRaf=requestAnimationFrame(z)};this.switchRaf=requestAnimationFrame(z)}launchPrismSparkles(e,o){let n=this.flask?.getMouthClientPoint();if(!n)return;let t=document.createElement("canvas");t.className="mlab-boom-canvas";let a=Math.min(2,window.devicePixelRatio||1);t.width=Math.round(window.innerWidth*a),t.height=Math.round(window.innerHeight*a),document.body.appendChild(t);let i=t.getContext("2d");if(!i){t.remove();return}let r=[e,o,"#ffffff","#38bdf8","#c084fc"],l=Array.from({length:44},()=>{let u=-Math.PI*.12-Math.random()*Math.PI*.76,b=130+Math.random()*260;return{x:n.x+(Math.random()-.5)*20,y:n.y,vx:Math.cos(u)*b,vy:Math.sin(u)*b-45,size:2.2+Math.random()*3.6,color:r[Math.floor(Math.random()*r.length)],life:1}}),c=performance.now(),d=c,p=u=>{let b=Math.min(.05,(u-d)/1e3);d=u,i.save(),i.scale(a,a),i.clearRect(0,0,window.innerWidth,window.innerHeight);let x=0;for(let w of l)w.vy+=420*b,w.x+=w.vx*b,w.y+=w.vy*b,w.life-=1.2*b,!(w.life<=0)&&(x++,i.globalAlpha=Math.max(0,w.life),i.fillStyle=w.color,i.beginPath(),i.arc(w.x,w.y,w.size*w.life,0,Math.PI*2),i.fill());i.restore(),x>0&&u-c<1100?requestAnimationFrame(p):t.remove()};requestAnimationFrame(p)}updateActivePill(){this.activeSymEl.textContent=this.activeBadgeSymbol,this.activeNameEl.textContent=this.activeModelTitle}showBirthToast(e,o){let n=we.find(a=>a.id===e.appliedHeat)?.label||e.appliedHeat,t=o||`\u601D\u8003\u7B49\u7EA7\uFF1A${n}`;this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${e.tone}">${e.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${fe(e.name)}</div>
        <div class="mlab-toast-sub">${fe(t)}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},240)},2200)}triggerExplosiveReset(e){let o=this.panelEl.getBoundingClientRect(),n=[],t=o.left+o.width*.5,a=o.top+o.height*.58;for(let w of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let m=w.getBoundingClientRect();if(m.width===0||m.height===0)continue;let $=m.left+m.width/2-t,v=m.top+m.height/2-a,h=Math.max(18,Math.hypot($,v)),f=360+Math.random()*560;n.push({x:m.left,y:m.top,w:m.width,h:m.height,vx:$/h*f+(Math.random()-.5)*220,vy:v/h*f-240-Math.random()*240,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(w).backgroundColor||"#22242b",text:(w.textContent||"").trim().slice(0,6)})}let i=Array.from({length:64},()=>{let w=Math.random()*Math.PI*2,m=200+Math.random()*680;return{x:t,y:a,vx:Math.cos(w)*m,vy:Math.sin(w)*m-120,life:.7+Math.random()*.65,color:Math.random()>.4?"#fde047":"#fb7185"}}),r=Array.from({length:28},()=>({x:t+(Math.random()-.5)*200,y:a+(Math.random()-.5)*90,vx:(Math.random()-.5)*50,vy:-26-Math.random()*52,r:34+Math.random()*68,alpha:.42+Math.random()*.28,warm:Math.random()>.65})),l=document.createElement("canvas");l.className="mlab-boom-canvas";let c=Math.min(2,window.devicePixelRatio||1);l.width=Math.round(window.innerWidth*c),l.height=Math.round(window.innerHeight*c),document.body.appendChild(l);let d=l.getContext("2d");if(this.panelEl.style.transition="none",this.panelEl.style.opacity="0",!d){this.finishExplosiveReset(e),l.remove();return}let p=performance.now(),u=p,b=1350,x=w=>{let m=w-p,$=Math.min(.05,(w-u)/1e3);if(u=w,d.save(),d.scale(c,c),d.clearRect(0,0,window.innerWidth,window.innerHeight),m<180){let h=(1-m/180)*.45,f=d.createRadialGradient(t,a,8,t,a,240);f.addColorStop(0,`rgba(255, 248, 210, ${h})`),f.addColorStop(.4,`rgba(251, 113, 133, ${h*.7})`),f.addColorStop(1,"rgba(0, 0, 0, 0)"),d.fillStyle=f,d.fillRect(0,0,window.innerWidth,window.innerHeight)}for(let h of r){if(h.x+=h.vx*$,h.y+=h.vy*$,h.r+=34*$,h.alpha=Math.max(0,h.alpha-.36*$),h.alpha<=0)continue;let f=d.createRadialGradient(h.x,h.y,2,h.x,h.y,h.r);f.addColorStop(0,h.warm?`rgba(251, 146, 60, ${h.alpha*.65})`:`rgba(120, 128, 148, ${h.alpha})`),f.addColorStop(1,"rgba(0,0,0,0)"),d.fillStyle=f,d.beginPath(),d.arc(h.x,h.y,h.r,0,Math.PI*2),d.fill()}let v=m>900?Math.max(0,1-(m-900)/450):1;for(let h of n)h.vy+=1180*$,h.x+=h.vx*$,h.y+=h.vy*$,h.rot+=h.vrot*$,h.tilt+=h.vtilt*$,d.save(),d.globalAlpha=v,d.translate(h.x+h.w/2,h.y+h.h/2),d.rotate(h.rot),d.scale(1,Math.max(.25,Math.abs(Math.cos(h.tilt)))),d.fillStyle=h.color,d.fillRect(-h.w/2,-h.h/2,h.w,h.h),d.strokeStyle="rgba(255,255,255,0.22)",d.strokeRect(-h.w/2,-h.h/2,h.w,h.h),h.text&&(d.fillStyle="#fff",d.font="600 9px sans-serif",d.textAlign="center",d.textBaseline="middle",d.fillText(h.text,0,0)),d.restore();for(let h of i)h.vy+=680*$,h.x+=h.vx*$,h.y+=h.vy*$,h.life-=1.25*$,!(h.life<=0)&&(d.globalAlpha=Math.max(0,h.life),d.fillStyle=h.color,d.beginPath(),d.arc(h.x,h.y,2.2,0,Math.PI*2),d.fill());d.restore(),m<b?requestAnimationFrame(x):(l.remove(),this.finishExplosiveReset(e))};requestAnimationFrame(x)}finishExplosiveReset(e){this.slots=[],this.brewing=!1,this.renderSlots(),this.applyHeatUi("low",!1),this.syncFlaskFromSlots(!1),this.panelEl.style.transition="opacity 260ms ease",this.panelEl.style.opacity="1",this.brewBtnEl.textContent="\u5207\u6362",this.brewBtnEl.classList.remove("is-brewing"),this.refreshPreviewAndHeatSupport(),this.showBirthToast({symbol:"H",name:"\u5B9E\u9A8C\u53F0\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#3cc69e",accent:"#7be8c7"},`\u89E6\u53D1\u539F\u56E0\uFF1A${e} \xB7 \u5DF2\u5B89\u5168\u6E05\u7A7A\u914D\u65B9`)}};var xt={code:"en",name:"English",nativeName:"English",direction:"ltr",builtin:!0,exact:{},patterns:[],pluginUi:{"brand.subtitle":"Global Analytics & Prism Engine \xB7 Updated {time}","topbar.theme":"Theme: {theme}","topbar.refresh":"Refresh","topbar.refreshing":"Refreshing...","tab.overview":"Global Overview","tab.monitor":"Live Workspace","tab.quota":"Models & Quota","tab.analytics":"Global Overview","tab.search":"Session Center","tab.hooks":"Diagnostics","tab.settings":"Preferences","settings.appearance.title":"Visual Themes & Motion","settings.appearance.theme":"Color Theme","settings.appearance.theme.desc":"5 curated optical themes persisted immediately across panels and host","settings.theme.obsidian":"Eclipse Obsidian","settings.theme.crystal":"Glacier Quartz","settings.theme.host":"Follow System","settings.i18n.title":"Language & Localization","settings.i18n.enabled":"Enable Global Localization","settings.i18n.enabled.desc":"Reversible live UI translation covering menus, popups & Settings options; turn off to restore original text immediately","settings.i18n.hostUi":"Translate Antigravity Main UI & Settings","settings.i18n.hostUi.desc":"Localize sidebar, system settings, dropdown options, menus & tooltips while never touching code or chat content","settings.i18n.pluginUi":"Sync Plugin Dashboard Language","settings.i18n.pluginUi.desc":"Apply the selected language to Agy Prism Suite tabs, controls and labels","settings.i18n.lang":"Display Language","settings.i18n.lang.desc":"Switch Simplified Chinese, Traditional Chinese, English, or custom extension language packs","settings.i18n.future":"Reserved Future Language Slots & Extension Pack Entry","settings.i18n.exportBtn":"Export Custom Locale Template","settings.layer1.title":"Core Monitoring & Data","settings.autoTitle.title":"Auto-Title Engine (Model / Effort / Custom Rules)","settings.fastSuite.title":"agy-fast Code Acceleration Suite","settings.layer2.title":"Desktop Experience & Prism Mascot"}};var _t={Account:"\u8D26\u53F7",Accounts:"\u8D26\u53F7\u7BA1\u7406",Accessibility:"\u65E0\u969C\u788D\u8BBF\u95EE","Advanced Settings":"\u9AD8\u7EA7\u8BBE\u7F6E",Application:"\u5E94\u7528\u7A0B\u5E8F","Announcements and tips":"\u516C\u544A\u4E0E\u4F7F\u7528\u63D0\u793A","App version":"\u5E94\u7528\u7248\u672C","App update required":"\u9700\u8981\u66F4\u65B0\u5E94\u7528","Automatic check for updates":"\u81EA\u52A8\u68C0\u67E5\u66F4\u65B0","Check for Updates":"\u68C0\u67E5\u66F4\u65B0","Update Available":"\u53D1\u73B0\u65B0\u7248\u672C",Updating:"\u6B63\u5728\u66F4\u65B0",Chat:"\u5BF9\u8BDD","Chat Layout":"\u5BF9\u8BDD\u5E03\u5C40","Interface Layout":"\u754C\u9762\u5E03\u5C40",Display:"\u663E\u793A","Input Box":"\u8F93\u5165\u6846",Browser:"\u6D4F\u89C8\u5668","Built-in Browser":"\u5185\u7F6E\u6D4F\u89C8\u5668","Browser Subagent":"\u6D4F\u89C8\u5668\u5B50\u4EE3\u7406","Browser Use":"\u6D4F\u89C8\u5668\u4F7F\u7528","Browser actions":"\u6D4F\u89C8\u5668\u64CD\u4F5C","Browser actuation rules":"\u6D4F\u89C8\u5668\u81EA\u52A8\u5316\u89C4\u5219","Browser Actuation Permissions":"\u6D4F\u89C8\u5668\u64CD\u4F5C\u6743\u9650","Browser downloads":"\u6D4F\u89C8\u5668\u4E0B\u8F7D","Browser JavaScript execution policy":"\u6D4F\u89C8\u5668 JavaScript \u6267\u884C\u7B56\u7565","Browsing data":"\u6D4F\u89C8\u6570\u636E","Browsing history":"\u6D4F\u89C8\u5386\u53F2","Clear Browsing Data?":"\u6E05\u9664\u6D4F\u89C8\u6570\u636E\uFF1F","Cookies and site data":"Cookie \u4E0E\u7AD9\u70B9\u6570\u636E","Cookies by Site":"\u6309\u7AD9\u70B9\u7BA1\u7406 Cookie","Download location":"\u4E0B\u8F7D\u4FDD\u5B58\u4F4D\u7F6E",Downloads:"\u4E0B\u8F7D","Embedded web preview":"\u5185\u5D4C\u7F51\u9875\u9884\u89C8","Enable browser agent":"\u542F\u7528\u6D4F\u89C8\u5668\u4EE3\u7406","Open links in":"\u94FE\u63A5\u9ED8\u8BA4\u6253\u5F00\u65B9\u5F0F","Open in Built-in Browser":"\u5728\u5185\u7F6E\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in External Browser":"\u5728\u5916\u90E8\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in external browser":"\u5728\u5916\u90E8\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in New Tab":"\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00","Open in new tab":"\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00","Open in New Window":"\u5728\u65B0\u7A97\u53E3\u6253\u5F00","Open in Side Panel":"\u5728\u4FA7\u8FB9\u9762\u677F\u6253\u5F00","Open in side pane":"\u5728\u4FA7\u8FB9\u680F\u6253\u5F00","Open in Tab":"\u5728\u6807\u7B7E\u9875\u6253\u5F00","Open in tab":"\u5728\u6807\u7B7E\u9875\u6253\u5F00","Open in full conversation":"\u5728\u5B8C\u6574\u5BF9\u8BDD\u4E2D\u6253\u5F00","Open side-by-side view":"\u6253\u5F00\u5E76\u6392\u5206\u5C4F\u89C6\u56FE","Open on phone":"\u5728\u624B\u673A\u4E0A\u6253\u5F00","Open on another device":"\u5728\u5176\u4ED6\u8BBE\u5907\u4E0A\u6253\u5F00","Open with":"\u6253\u5F00\u65B9\u5F0F","Open In":"\u6253\u5F00\u4F4D\u7F6E","External Browser":"\u5916\u90E8\u6D4F\u89C8\u5668","New Tab":"\u65B0\u6807\u7B7E\u9875","New Window":"\u65B0\u7A97\u53E3","Side Panel":"\u4FA7\u8FB9\u9762\u677F","Side Panel Preview":"\u4FA7\u8FB9\u680F\u9884\u89C8","Bottom Panel":"\u5E95\u90E8\u9762\u677F","Light Theme":"\u6D45\u8272\u4E3B\u9898","Dark Theme":"\u6DF1\u8272\u4E3B\u9898","System default":"\u8DDF\u968F\u7CFB\u7EDF\u9ED8\u8BA4","System default app":"\u7CFB\u7EDF\u9ED8\u8BA4\u5E94\u7528",Themes:"\u4E3B\u9898",Accent:"\u5F3A\u8C03\u8272",Contrast:"\u5BF9\u6BD4\u5EA6",Font:"\u5B57\u4F53","Font size":"\u5B57\u4F53\u5927\u5C0F","Font Size":"\u5B57\u4F53\u5927\u5C0F","Font Name":"\u5B57\u4F53\u540D\u79F0","Conversation width":"\u5BF9\u8BDD\u533A\u57DF\u5BBD\u5EA6","Markdown artifact width":"Markdown \u6587\u6863\u5BBD\u5EA6",Narrow:"\u7A84\u7248",Wide:"\u5BBD\u7248",Fill:"\u94FA\u6EE1\u5168\u5BBD",Verbose:"\u8BE6\u7EC6\u6A21\u5F0F","Fit Mode":"\u81EA\u9002\u5E94\u6A21\u5F0F","Custom context menus":"\u81EA\u5B9A\u4E49\u53F3\u952E\u83DC\u5355","Screen reader mode":"\u5C4F\u5E55\u9605\u8BFB\u5668\u6A21\u5F0F","Context and quota indicator":"\u4E0A\u4E0B\u6587\u4E0E\u914D\u989D\u6307\u793A\u5668","Keep in menu bar":"\u5E38\u9A7B\u9876\u90E8\u83DC\u5355\u680F","Prevent sleep":"\u8FD0\u884C\u65F6\u963B\u6B62\u7CFB\u7EDF\u4F11\u7720","Enable telemetry":"\u542F\u7528\u533F\u540D\u9065\u6D4B",Telemetry:"\u9065\u6D4B\u4E0E\u8BCA\u65AD","Telemetry is disabled in Settings":"\u5DF2\u5728\u8BBE\u7F6E\u4E2D\u5173\u95ED\u9065\u6D4B","Global Permissions":"\u5168\u5C40\u6743\u9650","Local Permissions":"\u672C\u5730\u6743\u9650",Permission:"\u6743\u9650","Permission Details":"\u6743\u9650\u8BE6\u60C5","Permission Settings":"\u6743\u9650\u8BBE\u7F6E","Permission decision":"\u6743\u9650\u51B3\u7B56","Permission preset":"\u6743\u9650\u9884\u8BBE","Permission Preset":"\u6743\u9650\u9884\u8BBE","Security preset":"\u5B89\u5168\u9884\u8BBE",Preset:"\u9884\u8BBE",Turbo:"\u6781\u901F\u6A21\u5F0F (Turbo)","Turbo mode":"\u6781\u901F\u6A21\u5F0F",Auto:"\u667A\u80FD\u81EA\u52A8","Auto (detected)":"\u81EA\u52A8\uFF08\u5DF2\u68C0\u6D4B\uFF09","Always Proceed":"\u59CB\u7EC8\u81EA\u52A8\u6267\u884C","Request Review":"\u6BCF\u6B21\u8BF7\u6C42\u5BA1\u6838","Proceed in Sandbox":"\u4EC5\u5728\u6C99\u76D2\u5185\u81EA\u52A8\u6267\u884C","Always Ask":"\u59CB\u7EC8\u8BE2\u95EE","Inherit Global":"\u7EE7\u627F\u5168\u5C40\u8BBE\u7F6E",Allow:"\u5141\u8BB8",Deny:"\u62D2\u7EDD",Block:"\u62E6\u622A",Disabled:"\u5DF2\u7981\u7528","Disabled by organization policy":"\u5DF2\u7531\u7EC4\u7EC7\u7B56\u7565\u7981\u7528","File Permissions":"\u6587\u4EF6\u6743\u9650","File access rules":"\u6587\u4EF6\u8BBF\u95EE\u89C4\u5219","File reads":"\u6587\u4EF6\u8BFB\u53D6","File writes":"\u6587\u4EF6\u5199\u5165","Read files":"\u8BFB\u53D6\u6587\u4EF6","Write files":"\u5199\u5165\u6587\u4EF6","Outside of folders file access policy":"\u5DE5\u4F5C\u533A\u5916\u6587\u4EF6\u8BBF\u95EE\u7B56\u7565","Network Permissions":"\u7F51\u7EDC\u6743\u9650","Network access rules":"\u7F51\u7EDC\u8BBF\u95EE\u89C4\u5219","Read URLs":"\u8BFB\u53D6\u7F51\u9875\u94FE\u63A5","Execute URLs":"\u6267\u884C\u7F51\u9875\u64CD\u4F5C","Tool Permissions":"\u5DE5\u5177\u6743\u9650","Tool permissions":"\u5DE5\u5177\u6743\u9650","Plugin permissions":"\u63D2\u4EF6\u6743\u9650","Terminal & Tooling Permissions":"\u7EC8\u7AEF\u4E0E\u5DE5\u5177\u6743\u9650","Terminal Commands":"\u7EC8\u7AEF\u547D\u4EE4","Terminal commands":"\u7EC8\u7AEF\u547D\u4EE4","Terminal command auto execution":"\u7EC8\u7AEF\u547D\u4EE4\u81EA\u52A8\u6267\u884C\u7B56\u7565","Terminal placement":"\u7EC8\u7AEF\u663E\u793A\u4F4D\u7F6E","Terminal window":"\u7EC8\u7AEF\u7A97\u53E3",Terminals:"\u7EC8\u7AEF\u5217\u8868","Standalone Terminals":"\u72EC\u7ACB\u7EC8\u7AEF","Enable sandbox mode":"\u542F\u7528\u5B89\u5168\u6C99\u76D2\u6A21\u5F0F","Enable terminal sandbox":"\u542F\u7528\u7EC8\u7AEF\u6C99\u76D2\u9694\u79BB","Commands Outside Sandbox":"\u6C99\u76D2\u5916\u547D\u4EE4","Commands outside sandbox":"\u6C99\u76D2\u5916\u547D\u4EE4","Unsandboxed commands":"\u975E\u6C99\u76D2\u547D\u4EE4","Command setup script":"\u547D\u4EE4\u524D\u7F6E\u521D\u59CB\u5316\u811A\u672C","GitHub Permissions":"GitHub \u6743\u9650","GitHub Policies":"GitHub \u8BBF\u95EE\u7B56\u7565","GitHub Personal Access Token":"GitHub \u4E2A\u4EBA\u8BBF\u95EE\u4EE4\u724C","GitHub Repositories":"GitHub \u4ED3\u5E93","GitHub: not signed in":"GitHub\uFF1A\u672A\u767B\u5F55","Connect GitHub":"\u8FDE\u63A5 GitHub","Organization Allowed Domains (Read-Only)":"\u7EC4\u7EC7\u5141\u8BB8\u57DF\u540D\uFF08\u53EA\u8BFB\uFF09","Access grants":"\u8BBF\u95EE\u6388\u6743","Admin escalation":"\u7BA1\u7406\u5458\u63D0\u6743","Enter to send":"\u6309 Enter \u952E\u53D1\u9001\u6D88\u606F","Send message":"\u53D1\u9001\u6D88\u606F\u5FEB\u6377\u952E","Send Now":"\u7ACB\u5373\u53D1\u9001","Send reply":"\u53D1\u9001\u56DE\u590D","Send Immediately":"\u7ACB\u5373\u6253\u65AD\u5E76\u53D1\u9001",Queue:"\u6392\u961F\u7B49\u5F85\u5F53\u524D\u8F6E\u6B21\u5B8C\u6210","Queued messages":"\u6392\u961F\u6D88\u606F\u7B56\u7565","Submit Prompt (Alternate to Enter)":"\u63D0\u4EA4\u6D88\u606F\uFF08\u66FF\u4EE3 Enter\uFF09","Message input":"\u6D88\u606F\u8F93\u5165\u6846","Ask anything, @ to mention, / for actions":"\u968F\u4FBF\u95EE\u70B9\u4EC0\u4E48\uFF0C@ \u63D0\u53CA\u6587\u4EF6\uFF0C/ \u89E6\u53D1\u5FEB\u6377\u6307\u4EE4","Typeahead menu":"\u5FEB\u6377\u8865\u5168\u83DC\u5355","Notification Preferences":"\u901A\u77E5\u504F\u597D\u8BBE\u7F6E","Enable Notifications":"\u542F\u7528\u901A\u77E5","Enable notifications for agent":"\u5F00\u542F\u667A\u80FD\u4F53\u7CFB\u7EDF\u901A\u77E5","Enable sounds for agent":"\u5F00\u542F\u667A\u80FD\u4F53\u63D0\u793A\u97F3",Sound:"\u58F0\u97F3",Volume:"\u97F3\u91CF",Voice:"\u8BED\u97F3","Voice engine":"\u8BED\u97F3\u5F15\u64CE","Voice dictation unavailable":"\u8BED\u97F3\u542C\u5199\u6682\u4E0D\u53EF\u7528",Microphone:"\u9EA6\u514B\u98CE","Mute Voice Mic":"\u9759\u97F3\u9EA6\u514B\u98CE","Mute Voice Speaker":"\u9759\u97F3\u8BED\u97F3\u64AD\u62A5","Start Voice Recording":"\u5F00\u59CB\u8BED\u97F3\u5F55\u5236","Stop Voice Recording":"\u505C\u6B62\u8BED\u97F3\u5F55\u5236","Toggle Voice Recording":"\u5207\u6362\u8BED\u97F3\u5F55\u5236","Save audio recordings":"\u4FDD\u5B58\u8BED\u97F3\u5F55\u97F3",Recordings:"\u5F55\u97F3\u8BB0\u5F55","Delete all recordings?":"\u5220\u9664\u5168\u90E8\u5F55\u97F3\u8BB0\u5F55\uFF1F","Model Credits":"\u6A21\u578B\u79EF\u5206","Model Quota":"\u6A21\u578B\u914D\u989D","Model quota reached":"\u5DF2\u8FBE\u6A21\u578B\u914D\u989D\u4E0A\u9650","Baseline model quota reached":"\u5DF2\u8FBE\u57FA\u7840\u6A21\u578B\u914D\u989D\u4E0A\u9650","Model selection":"\u6A21\u578B\u9009\u62E9","Select Model":"\u9009\u62E9\u6A21\u578B","Select another model":"\u9009\u62E9\u5176\u4ED6\u6A21\u578B","Select Model to Send Message":"\u9009\u62E9\u6A21\u578B\u53D1\u9001\u6D88\u606F","No Model Selected":"\u672A\u9009\u62E9\u6A21\u578B","No Models Available":"\u6682\u65E0\u53EF\u7528\u6A21\u578B","Error Loading Models":"\u52A0\u8F7D\u6A21\u578B\u5217\u8868\u5931\u8D25","Enable AI credit overages":"\u5141\u8BB8\u8D85\u51FA\u914D\u989D\u540E\u4F7F\u7528 AI \u79EF\u5206","Enable Overages":"\u542F\u7528\u8D85\u989D\u8BA1\u8D39","Insufficient AI Credits":"AI \u79EF\u5206\u4E0D\u8DB3","Purchase Credits":"\u8D2D\u4E70\u79EF\u5206","Pay As You Go":"\u6309\u91CF\u4ED8\u8D39",Subscription:"\u8BA2\u9605\u8BA1\u5212","See Plans":"\u67E5\u770B\u8BA2\u9605\u65B9\u6848","Plan upgrade required":"\u9700\u8981\u5347\u7EA7\u8BA2\u9605\u65B9\u6848","Refresh quota and credits data":"\u5237\u65B0\u914D\u989D\u4E0E\u79EF\u5206\u6570\u636E",Orchestrator:"\u4EFB\u52A1\u7F16\u6392\u5668","Orchestrator Model":"\u7F16\u6392\u4E3B\u6A21\u578B","Orchestrator Settings":"\u7F16\u6392\u5668\u8BBE\u7F6E","Executor Model":"\u6267\u884C\u5B50\u6A21\u578B","Coordinator settings":"\u534F\u8C03\u5668\u8BBE\u7F6E","Best of N":"\u591A\u8DEF\u4F18\u9009 (Best of N)","Best-of-N Started":"\u5DF2\u542F\u52A8\u591A\u8DEF\u4F18\u9009","Best-of-N Ended":"\u591A\u8DEF\u4F18\u9009\u5DF2\u7ED3\u675F","Use full Git clones for Best of N":"\u591A\u8DEF\u4F18\u9009\u4F7F\u7528\u5B8C\u6574 Git \u514B\u9686","Use full VCS clones for Best of N":"\u591A\u8DEF\u4F18\u9009\u4F7F\u7528\u5B8C\u6574\u7248\u672C\u5E93\u514B\u9686","Not signed in":"\u672A\u767B\u5F55","Sign in again":"\u91CD\u65B0\u767B\u5F55","Sign-in required":"\u9700\u8981\u767B\u5F55","Log back in":"\u91CD\u65B0\u767B\u5F55",Authenticate:"\u8EAB\u4EFD\u8BA4\u8BC1","Authentication expired":"\u767B\u5F55\u51ED\u636E\u5DF2\u8FC7\u671F","Set up authentication":"\u914D\u7F6E\u8EAB\u4EFD\u8BA4\u8BC1",Unauthenticated:"\u672A\u8BA4\u8BC1","Go to Accounts":"\u524D\u5F80\u8D26\u53F7\u8BBE\u7F6E","Continue with Google":"\u4F7F\u7528 Google \u8D26\u53F7\u7EE7\u7EED","Continue with Google Cloud":"\u4F7F\u7528 Google Cloud \u7EE7\u7EED",Nickname:"\u6635\u79F0",Email:"\u90AE\u7BB1",Owner:"\u6240\u6709\u8005",Members:"\u6210\u5458","User type":"\u7528\u6237\u7C7B\u578B","Marketing emails":"\u4EA7\u54C1\u8D44\u8BAF\u90AE\u4EF6","Keybinding Scheme":"\u5FEB\u6377\u952E\u65B9\u6848","VS Code Default":"VS Code \u9ED8\u8BA4\u65B9\u6848","Antigravity (AGY) Style":"Antigravity (AGY) \u98CE\u683C","Customize Shortcuts":"\u81EA\u5B9A\u4E49\u5FEB\u6377\u952E","Open Keyboard Shortcuts":"\u6253\u5F00\u952E\u76D8\u5FEB\u6377\u952E","Add Shortcut":"\u6DFB\u52A0\u5FEB\u6377\u952E","Edit Shortcut":"\u7F16\u8F91\u5FEB\u6377\u952E","Remove Shortcut":"\u79FB\u9664\u5FEB\u6377\u952E","Reset All to Defaults":"\u5168\u90E8\u91CD\u7F6E\u4E3A\u9ED8\u8BA4","Reset to Default":"\u6062\u590D\u9ED8\u8BA4",Workspaces:"\u5DE5\u4F5C\u533A\u5217\u8868",Worktree:"\u5DE5\u4F5C\u6811 (Worktree)","New Workspace":"\u65B0\u5EFA\u5DE5\u4F5C\u533A","New Worktree":"\u65B0\u5EFA\u5DE5\u4F5C\u6811","Previous Worktrees":"\u5386\u53F2\u5DE5\u4F5C\u6811","Archive Workspace":"\u5F52\u6863\u5DE5\u4F5C\u533A","Current workspace":"\u5F53\u524D\u5DE5\u4F5C\u533A","Default workspace VCS":"\u9ED8\u8BA4\u5DE5\u4F5C\u533A\u7248\u672C\u63A7\u5236","New conversation button":"\u65B0\u5EFA\u5BF9\u8BDD\u6309\u94AE\u884C\u4E3A","Run in your current workspace":"\u5728\u5F53\u524D\u5DE5\u4F5C\u533A\u4E2D\u8FD0\u884C","Run in a new worktree":"\u5728\u72EC\u7ACB\u65B0\u5DE5\u4F5C\u6811\u4E2D\u8FD0\u884C","Sync JJ worktrees to head":"\u542F\u52A8\u65F6\u540C\u6B65 JJ \u5DE5\u4F5C\u6811\u81F3\u6700\u65B0","Local Checkout":"\u672C\u5730\u68C0\u51FA","Clone from Remote":"\u4ECE\u8FDC\u7A0B\u514B\u9686","Clone from This Computer":"\u4ECE\u672C\u673A\u514B\u9686","This Computer":"\u672C\u673A\u7535\u8111","This computer":"\u672C\u673A\u7535\u8111","Switch to This Computer":"\u5207\u6362\u5230\u672C\u673A","Runs on this computer":"\u5728\u672C\u673A\u8FD0\u884C","Runs remotely":"\u5728\u4E91\u7AEF\u8FDC\u7A0B\u8FD0\u884C","Remote Control":"\u8FDC\u7A0B\u63A7\u5236","Enable Remote Control":"\u542F\u7528\u8FDC\u7A0B\u63A7\u5236","Remote Control Instances":"\u8FDC\u7A0B\u63A7\u5236\u5B9E\u4F8B","Remote Control link":"\u8FDC\u7A0B\u63A7\u5236\u94FE\u63A5","Remote Agents Data":"\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E","Delete all Remote Agents data":"\u5220\u9664\u5168\u90E8\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E","Delete All Remote Agents Data?":"\u786E\u8BA4\u5220\u9664\u5168\u90E8\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E\uFF1F","Device name":"\u8BBE\u5907\u540D\u79F0","Enter device name...":"\u8F93\u5165\u8BBE\u5907\u540D\u79F0\u2026","Open in Remote Control":"\u5728\u8FDC\u7A0B\u63A7\u5236\u4E2D\u6253\u5F00","SSH Config":"SSH \u914D\u7F6E","SSH Host":"SSH \u4E3B\u673A",Environment:"\u8FD0\u884C\u73AF\u5883",Environments:"\u73AF\u5883\u7BA1\u7406","Host environment":"\u5BBF\u4E3B\u73AF\u5883","Operating system":"\u64CD\u4F5C\u7CFB\u7EDF","MCP Servers":"MCP \u670D\u52A1","MCP servers":"MCP \u670D\u52A1","MCP Tools":"MCP \u5DE5\u5177","MCP tools":"MCP \u5DE5\u5177","Add MCP Server":"\u6DFB\u52A0 MCP \u670D\u52A1","Add MCP Servers":"\u6DFB\u52A0 MCP \u670D\u52A1","Delete MCP Server":"\u5220\u9664 MCP \u670D\u52A1","Installed MCP Servers":"\u5DF2\u5B89\u88C5\u7684 MCP \u670D\u52A1","Refresh MCP servers":"\u5237\u65B0 MCP \u670D\u52A1","View MCP servers":"\u67E5\u770B MCP \u670D\u52A1","Search MCP servers by name":"\u6309\u540D\u79F0\u641C\u7D22 MCP \u670D\u52A1","Manage Hooks":"\u7BA1\u7406\u94A9\u5B50 (Hooks)","Manage hooks":"\u7BA1\u7406\u94A9\u5B50","Add Hook Card":"\u6DFB\u52A0\u94A9\u5B50\u5361\u7247","Delete Hook":"\u5220\u9664\u94A9\u5B50","Delete Handler":"\u5220\u9664\u5904\u7406\u5668","New hook name":"\u65B0\u94A9\u5B50\u540D\u79F0","Custom Agents":"\u81EA\u5B9A\u4E49\u667A\u80FD\u4F53","Default Customizations":"\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u9879","Include Jetski default customizations":"\u5305\u542B\u5185\u7F6E\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u6280\u80FD\u4E0E\u89C4\u5219","Customize Global Skills":"\u81EA\u5B9A\u4E49\u5168\u5C40\u6280\u80FD","Skills & Rules":"\u6280\u80FD\u4E0E\u89C4\u5219","Active Skills":"\u5DF2\u542F\u7528\u6280\u80FD","Browse rules":"\u6D4F\u89C8\u89C4\u5219","Browse MCP resources":"\u6D4F\u89C8 MCP \u8D44\u6E90","Delete Skill":"\u5220\u9664\u6280\u80FD",Marketplace:"\u6269\u5C55\u5E02\u573A","Browse the Marketplace":"\u6D4F\u89C8\u6269\u5C55\u5E02\u573A","Explore the plugin marketplace":"\u63A2\u7D22\u63D2\u4EF6\u5E02\u573A","Create a Plugin with the Agent":"\u8BA9\u667A\u80FD\u4F53\u521B\u5EFA\u63D2\u4EF6","Currently installed":"\u5F53\u524D\u5DF2\u5B89\u88C5",Installed:"\u5DF2\u5B89\u88C5","Installed separately":"\u5355\u72EC\u5B89\u88C5",Bundles:"\u7EC4\u5408\u5305","UI Plugins":"\u754C\u9762\u63D2\u4EF6","UI plugins":"\u754C\u9762\u63D2\u4EF6","More Plugins":"\u66F4\u591A\u63D2\u4EF6",Connectors:"\u8FDE\u63A5\u5668","Search connectors":"\u641C\u7D22\u8FDE\u63A5\u5668","Context Providers":"\u4E0A\u4E0B\u6587\u63D0\u4F9B\u5668","Loading installed plugins...":"\u6B63\u5728\u52A0\u8F7D\u5DF2\u5B89\u88C5\u63D2\u4EF6\u2026","Loading apps...":"\u6B63\u5728\u52A0\u8F7D\u5E94\u7528\u2026","Setup required":"\u9700\u8981\u5B8C\u6210\u914D\u7F6E","Plugin update required":"\u9700\u8981\u66F4\u65B0\u63D2\u4EF6",Labs:"\u5B9E\u9A8C\u5BA4\u529F\u80FD",Developer:"\u5F00\u53D1\u8005\u9009\u9879","Danger Zone":"\u5371\u9669\u64CD\u4F5C\u533A","Download Diagnostics":"\u4E0B\u8F7D\u8BCA\u65AD\u62A5\u544A","Print telemetry to the console":"\u5728\u63A7\u5236\u53F0\u6253\u5370\u9065\u6D4B\u65E5\u5FD7","Override feature environment":"\u8986\u76D6\u7279\u6027\u5F00\u5173\u73AF\u5883","Provide Feedback":"\u63D0\u4EA4\u53CD\u9988","Send feedback as":"\u53CD\u9988\u63D0\u4EA4\u8EAB\u4EFD","Attach Antigravity server logs":"\u9644\u5E26 Antigravity \u670D\u52A1\u65E5\u5FD7","New Project":"\u65B0\u5EFA\u9879\u76EE","Create Project":"\u521B\u5EFA\u9879\u76EE","Project Settings":"\u9879\u76EE\u8BBE\u7F6E","Project Name":"\u9879\u76EE\u540D\u79F0","Project options":"\u9879\u76EE\u9009\u9879","Open project settings":"\u6253\u5F00\u9879\u76EE\u8BBE\u7F6E","Archive project":"\u5F52\u6863\u9879\u76EE","Enter project name...":"\u8F93\u5165\u9879\u76EE\u540D\u79F0\u2026","New Group":"\u65B0\u5EFA\u5206\u7EC4","Group name":"\u5206\u7EC4\u540D\u79F0","Group By":"\u5206\u7EC4\u65B9\u5F0F","Sort By":"\u6392\u5E8F\u65B9\u5F0F","Sort Conversations":"\u6392\u5E8F\u5BF9\u8BDD","Custom Order":"\u81EA\u5B9A\u4E49\u6392\u5E8F","Manual Order":"\u624B\u52A8\u6392\u5E8F","Last Activity":"\u6309\u6700\u8FD1\u6D3B\u52A8","Last Updated":"\u6309\u6700\u540E\u66F4\u65B0","Last Prompt":"\u6309\u6700\u540E\u63D0\u95EE","Last 7 days":"\u6700\u8FD1 7 \u5929","Any time":"\u4E0D\u9650\u65F6\u95F4","Move to Group":"\u79FB\u81F3\u5206\u7EC4","Move to New Group":"\u79FB\u81F3\u65B0\u5206\u7EC4","Remove from Group":"\u79FB\u51FA\u5206\u7EC4","Rename Group":"\u91CD\u547D\u540D\u5206\u7EC4","Move Conversation Up":"\u4E0A\u79FB\u5BF9\u8BDD","Move Conversation Down":"\u4E0B\u79FB\u5BF9\u8BDD","Move Up":"\u4E0A\u79FB","Move Down":"\u4E0B\u79FB","Pin This Conversation":"\u7F6E\u9876\u6B64\u5BF9\u8BDD","Unpin This Conversation":"\u53D6\u6D88\u7F6E\u9876\u6B64\u5BF9\u8BDD","Pin / Unpin Conversation":"\u7F6E\u9876 / \u53D6\u6D88\u7F6E\u9876\u5BF9\u8BDD","Rename Conversation":"\u91CD\u547D\u540D\u5BF9\u8BDD","Rename This Conversation":"\u91CD\u547D\u540D\u6B64\u5BF9\u8BDD","Archive This Conversation":"\u5F52\u6863\u6B64\u5BF9\u8BDD","Delete Conversation":"\u5220\u9664\u5BF9\u8BDD","Conversation Archived":"\u5BF9\u8BDD\u5DF2\u5F52\u6863","Conversation Unarchived":"\u5BF9\u8BDD\u5DF2\u53D6\u6D88\u5F52\u6863","Conversation ID":"\u5BF9\u8BDD ID","Conversation Name":"\u5BF9\u8BDD\u540D\u79F0","Conversation name":"\u5BF9\u8BDD\u540D\u79F0","Conversation steps":"\u5BF9\u8BDD\u6B65\u9AA4","Copy Conversation ID":"\u590D\u5236\u5BF9\u8BDD ID","Copy Conversation Markdown":"\u590D\u5236\u5BF9\u8BDD\u4E3A Markdown","Conversation copied as Markdown to clipboard":"\u5DF2\u5C06\u5BF9\u8BDD\u590D\u5236\u4E3A Markdown","Mark All as Read":"\u5168\u90E8\u6807\u4E3A\u5DF2\u8BFB","Mark This Conversation as Read":"\u6807\u4E3A\u5DF2\u8BFB","Mark This Conversation as Unread":"\u6807\u4E3A\u672A\u8BFB",Unread:"\u672A\u8BFB",Inbox:"\u6536\u4EF6\u7BB1",Pinned:"\u5DF2\u7F6E\u9876","Pinned Actions":"\u7F6E\u9876\u64CD\u4F5C",Recent:"\u6700\u8FD1","Recent Files":"\u6700\u8FD1\u6587\u4EF6","Recent files":"\u6700\u8FD1\u6587\u4EF6",Fork:"\u521B\u5EFA\u5206\u652F\u5BF9\u8BDD","Fork conversation in this folder":"\u5728\u6B64\u76EE\u5F55\u5206\u53C9\u5BF9\u8BDD","Fork in New Workspace":"\u5728\u65B0\u5DE5\u4F5C\u533A\u4E2D\u5206\u53C9","Fork in Shared Workspace":"\u5728\u5171\u4EAB\u5DE5\u4F5C\u533A\u4E2D\u5206\u53C9","Side Question":"\u4FA7\u8FB9\u8FFD\u95EE","Side Questions":"\u4FA7\u8FB9\u8FFD\u95EE\u5217\u8868","New Side Question":"\u65B0\u5EFA\u4FA7\u8FB9\u8FFD\u95EE","Delete Side Question":"\u5220\u9664\u4FA7\u8FB9\u8FFD\u95EE","Side Question Selection":"\u9488\u5BF9\u9009\u4E2D\u5185\u5BB9\u8FFD\u95EE",Quote:"\u5F15\u7528","Quote Selection":"\u5F15\u7528\u9009\u4E2D\u5185\u5BB9","Add to Chat":"\u6DFB\u52A0\u5230\u5BF9\u8BDD","Add to Chat/Quote":"\u6DFB\u52A0\u5230\u5BF9\u8BDD / \u5F15\u7528","Add inline comment":"\u6DFB\u52A0\u884C\u5185\u6279\u6CE8","Add screenshot to conversation":"\u6DFB\u52A0\u622A\u56FE\u5230\u5BF9\u8BDD",Comment:"\u6279\u6CE8",Comments:"\u6279\u6CE8\u5217\u8868","Comment on Selection":"\u5BF9\u9009\u4E2D\u5185\u5BB9\u6279\u6CE8","Edit comment":"\u7F16\u8F91\u6279\u6CE8","Delete comment":"\u5220\u9664\u6279\u6CE8","Discard comment draft":"\u653E\u5F03\u6279\u6CE8\u8349\u7A3F","Resume comment draft":"\u7EE7\u7EED\u7F16\u8F91\u6279\u6CE8\u8349\u7A3F",Resolved:"\u5DF2\u89E3\u51B3","Copy Content":"\u590D\u5236\u5185\u5BB9","Copy Message":"\u590D\u5236\u6D88\u606F","Copy Path":"\u590D\u5236\u8DEF\u5F84","Copy File Path":"\u590D\u5236\u6587\u4EF6\u8DEF\u5F84","Copy File Name":"\u590D\u5236\u6587\u4EF6\u540D","Copy Link":"\u590D\u5236\u94FE\u63A5","Copy Link Address":"\u590D\u5236\u94FE\u63A5\u5730\u5740","Copy Image":"\u590D\u5236\u56FE\u7247","Copy Image Address":"\u590D\u5236\u56FE\u7247\u5730\u5740","Copy Config File Path":"\u590D\u5236\u914D\u7F6E\u6587\u4EF6\u8DEF\u5F84","Copy Trajectory ID":"\u590D\u5236\u8F68\u8FF9 ID","Copy command":"\u590D\u5236\u547D\u4EE4","Copy debug info":"\u590D\u5236\u8C03\u8BD5\u4FE1\u606F","Copy full URL to clipboard":"\u590D\u5236\u5B8C\u6574\u94FE\u63A5\u5230\u526A\u8D34\u677F",Cut:"\u526A\u5207",Paste:"\u7C98\u8D34","Select All":"\u5168\u9009",Undo:"\u64A4\u9500","Undo to Here":"\u64A4\u9500\u5230\u6B64\u5904","Confirm Undo":"\u786E\u8BA4\u64A4\u9500",Discard:"\u653E\u5F03","Discard unstaged changes":"\u653E\u5F03\u672A\u6682\u5B58\u66F4\u6539","Revert file changes":"\u8FD8\u539F\u6587\u4EF6\u66F4\u6539","Stage change":"\u6682\u5B58\u66F4\u6539","Unstage change":"\u53D6\u6D88\u6682\u5B58","Staged Changes":"\u5DF2\u6682\u5B58\u66F4\u6539","Include unstaged changes":"\u5305\u542B\u672A\u6682\u5B58\u66F4\u6539",Changes:"\u66F4\u6539","Files Changed":"\u5DF2\u53D8\u66F4\u6587\u4EF6","Modified Files":"\u5DF2\u4FEE\u6539\u6587\u4EF6",Branch:"\u5206\u652F","Branch Changes":"\u5206\u652F\u66F4\u6539",Commit:"\u63D0\u4EA4",Amend:"\u4FEE\u8865\u63D0\u4EA4",Push:"\u63A8\u9001","Pull Requests":"\u62C9\u53D6\u8BF7\u6C42 (PR)",Untracked:"\u672A\u8DDF\u8E2A","Untracked (Unstaged)":"\u672A\u8DDF\u8E2A\uFF08\u672A\u6682\u5B58\uFF09",Uncommitted:"\u672A\u63D0\u4EA4",Added:"\u5DF2\u65B0\u589E","Added (Staged)":"\u5DF2\u65B0\u589E\uFF08\u5DF2\u6682\u5B58\uFF09",Modified:"\u5DF2\u4FEE\u6539",Renamed:"\u5DF2\u91CD\u547D\u540D",Repo:"\u4ED3\u5E93",Repository:"\u4EE3\u7801\u4ED3\u5E93","Search branches":"\u641C\u7D22\u5206\u652F","Search Conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations...":"\u641C\u7D22\u5BF9\u8BDD\u2026","Search for conversations...":"\u641C\u7D22\u5386\u53F2\u5BF9\u8BDD\u2026","Search customizations...":"\u641C\u7D22\u81EA\u5B9A\u4E49\u9879\u2026","Search file contents...":"\u641C\u7D22\u6587\u4EF6\u5185\u5BB9\u2026","Search for commands...":"\u641C\u7D22\u547D\u4EE4\u2026","Search projects...":"\u641C\u7D22\u9879\u76EE\u2026","Search sites":"\u641C\u7D22\u7AD9\u70B9","Search sites...":"\u641C\u7D22\u7AD9\u70B9\u2026",Filter:"\u7B5B\u9009",Filters:"\u7B5B\u9009\u6761\u4EF6","Filter files...":"\u7B5B\u9009\u6587\u4EF6\u2026","Filter resources...":"\u7B5B\u9009\u8D44\u6E90\u2026","Filter rows...":"\u7B5B\u9009\u884C\u2026","Clear Search":"\u6E05\u7A7A\u641C\u7D22",Find:"\u67E5\u627E","Find in Conversation":"\u5728\u5BF9\u8BDD\u4E2D\u67E5\u627E","Find in Pane":"\u5728\u9762\u677F\u4E2D\u67E5\u627E","Find References":"\u67E5\u627E\u5F15\u7528","Next match":"\u4E0B\u4E00\u4E2A\u5339\u914D","Previous match":"\u4E0A\u4E00\u4E2A\u5339\u914D","Command Palette":"\u547D\u4EE4\u9762\u677F","Open Command Palette":"\u6253\u5F00\u547D\u4EE4\u9762\u677F","Open Settings":"\u6253\u5F00\u8BBE\u7F6E","Open Preferences":"\u6253\u5F00\u504F\u597D\u8BBE\u7F6E","Open Search":"\u6253\u5F00\u641C\u7D22","Open File":"\u6253\u5F00\u6587\u4EF6","Open File Search":"\u6253\u5F00\u6587\u4EF6\u641C\u7D22","Open Folder":"\u6253\u5F00\u6587\u4EF6\u5939","Open Folder (Interactive)":"\u6253\u5F00\u6587\u4EF6\u5939\uFF08\u4EA4\u4E92\u6A21\u5F0F\uFF09","Open Conversation Picker":"\u6253\u5F00\u5BF9\u8BDD\u9009\u62E9\u5668","Open Workspace Selector":"\u6253\u5F00\u5DE5\u4F5C\u533A\u9009\u62E9\u5668","Show in folder":"\u5728\u6587\u4EF6\u5939\u4E2D\u663E\u793A","Show Details":"\u663E\u793A\u8BE6\u60C5","Collapse All Folders":"\u6298\u53E0\u6240\u6709\u6587\u4EF6\u5939","Expand All Folders":"\u5C55\u5F00\u6240\u6709\u6587\u4EF6\u5939","Close Tab":"\u5173\u95ED\u6807\u7B7E\u9875","Close Other Tabs":"\u5173\u95ED\u5176\u4ED6\u6807\u7B7E\u9875","Close Tabs to the Left":"\u5173\u95ED\u5DE6\u4FA7\u6807\u7B7E\u9875","Close Tabs to the Right":"\u5173\u95ED\u53F3\u4FA7\u6807\u7B7E\u9875","Reopen Closed Tab":"\u91CD\u65B0\u6253\u5F00\u5DF2\u5173\u95ED\u6807\u7B7E\u9875","Close (Esc)":"\u5173\u95ED (Esc)",Split:"\u5206\u5C4F","Split Right":"\u5411\u53F3\u5206\u5C4F","Split Down":"\u5411\u4E0B\u5206\u5C4F","Split Terminal":"\u62C6\u5206\u7EC8\u7AEF","Split Conversation Horizontally":"\u6C34\u5E73\u62C6\u5206\u5BF9\u8BDD","Split Conversation Vertically":"\u5782\u76F4\u62C6\u5206\u5BF9\u8BDD","Equalize Split Panes":"\u5747\u5206\u5206\u5C4F\u5BBD\u5EA6","Remove from Split":"\u79FB\u51FA\u5206\u5C4F","New Terminal Tab":"\u65B0\u5EFA\u7EC8\u7AEF\u6807\u7B7E\u9875","Kill Terminal":"\u7EC8\u6B62\u7EC8\u7AEF","Toggle Sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle Side Panel":"\u5207\u6362\u53F3\u4FA7\u9762\u677F","Toggle Maximize Side Panel":"\u6700\u5927\u5316 / \u8FD8\u539F\u4FA7\u8FB9\u9762\u677F","Toggle Overview Panel":"\u5207\u6362\u6982\u89C8\u9762\u677F","Toggle Terminal":"\u5207\u6362\u7EC8\u7AEF","Toggle Word Wrap":"\u5207\u6362\u81EA\u52A8\u6362\u884C","Toggle Between Light/Dark Themes":"\u5207\u6362\u6D45\u8272 / \u6DF1\u8272\u4E3B\u9898","Toggle Model Selector":"\u5207\u6362\u6A21\u578B\u9009\u62E9\u5668","Toggle Project Selector":"\u5207\u6362\u9879\u76EE\u9009\u62E9\u5668","Toggle Environment Selector":"\u5207\u6362\u73AF\u5883\u9009\u62E9\u5668",Zoom:"\u7F29\u653E","Zoom In":"\u653E\u5927","Zoom Out":"\u7F29\u5C0F","Zoom in (+)":"\u653E\u5927 (+)","Zoom out (-)":"\u7F29\u5C0F (-)","Reset Zoom":"\u91CD\u7F6E\u7F29\u653E","Reset zoom (0)":"\u91CD\u7F6E\u7F29\u653E (0)",Maximize:"\u6700\u5927\u5316",Minimize:"\u6700\u5C0F\u5316","Keep Open":"\u4FDD\u6301\u6253\u5F00","Accept Step":"\u63A5\u53D7\u6B64\u6B65\u9AA4","Reject Step":"\u62D2\u7EDD\u6B64\u6B65\u9AA4",Accept:"\u63A5\u53D7","Proceed with Plan":"\u6309\u8BA1\u5212\u7EE7\u7EED\u6267\u884C","Cancel Generation":"\u53D6\u6D88\u751F\u6210","Cancel Sending Message":"\u53D6\u6D88\u53D1\u9001\u6D88\u606F","Cancel Task":"\u53D6\u6D88\u4EFB\u52A1","Cancel All Tasks":"\u53D6\u6D88\u5168\u90E8\u4EFB\u52A1","Interrupt Agent":"\u4E2D\u65AD\u667A\u80FD\u4F53","Stop Subagent":"\u505C\u6B62\u5B50\u4EE3\u7406","Stop subagent":"\u505C\u6B62\u5B50\u4EE3\u7406","Stop All Subagents":"\u505C\u6B62\u6240\u6709\u5B50\u4EE3\u7406","Stop this agent":"\u505C\u6B62\u6B64\u667A\u80FD\u4F53","Stop Editing":"\u505C\u6B62\u7F16\u8F91","Subagent ended":"\u5B50\u4EE3\u7406\u5DF2\u7ED3\u675F","Loading subagent...":"\u6B63\u5728\u52A0\u8F7D\u5B50\u4EE3\u7406\u2026",Compacting:"\u6B63\u5728\u538B\u7F29\u4E0A\u4E0B\u6587","Agent Edits":"\u667A\u80FD\u4F53\u7F16\u8F91","Agent terminated due to error":"\u667A\u80FD\u4F53\u56E0\u9519\u8BEF\u7EC8\u6B62","Main Agent":"\u4E3B\u667A\u80FD\u4F53","Good Response":"\u56DE\u590D\u6709\u5E2E\u52A9","Bad Response":"\u56DE\u590D\u4E0D\u6EE1\u610F","Action required":"\u9700\u8981\u4F60\u7684\u64CD\u4F5C","Needs Input":"\u7B49\u5F85\u8F93\u5165","Needs attention":"\u9700\u8981\u5173\u6CE8","Verification required":"\u9700\u8981\u9A8C\u8BC1","Complete verification":"\u5B8C\u6210\u9A8C\u8BC1",Ready:"\u5C31\u7EEA",Idle:"\u7A7A\u95F2",Working:"\u5904\u7406\u4E2D",Starting:"\u6B63\u5728\u542F\u52A8",Stalled:"\u5DF2\u505C\u6EDE",Stopped:"\u5DF2\u505C\u6B62",Online:"\u5728\u7EBF",Offline:"\u79BB\u7EBF",Active:"\u6D3B\u8DC3",Pending:"\u7B49\u5F85\u4E2D",Sent:"\u5DF2\u53D1\u9001",Failed:"\u5931\u8D25",Dismiss:"\u5FFD\u7565",Dismissed:"\u5DF2\u5FFD\u7565","Got it":"\u77E5\u9053\u4E86","Learn more":"\u4E86\u89E3\u66F4\u591A","Try again":"\u91CD\u8BD5",Reload:"\u91CD\u65B0\u52A0\u8F7D",Restore:"\u6062\u590D",Connect:"\u8FDE\u63A5",Disconnect:"\u65AD\u5F00\u8FDE\u63A5",Details:"\u8BE6\u60C5",More:"\u66F4\u591A","More actions":"\u66F4\u591A\u64CD\u4F5C",Actions:"\u64CD\u4F5C",Options:"\u9009\u9879",Navigation:"\u5BFC\u822A",View:"\u89C6\u56FE",Output:"\u8F93\u51FA",Logs:"\u65E5\u5FD7",Status:"\u72B6\u6001",Time:"\u65F6\u95F4","Time Zone":"\u65F6\u533A",Schedule:"\u5B9A\u65F6\u8BA1\u5212","Change schedule":"\u4FEE\u6539\u8BA1\u5212","On a schedule":"\u6309\u5B9A\u65F6\u8BA1\u5212","When something happens":"\u5F53\u4E8B\u4EF6\u53D1\u751F\u65F6","Every hour":"\u6BCF\u5C0F\u65F6","Every day":"\u6BCF\u5929","Every weekday":"\u6BCF\u4E2A\u5DE5\u4F5C\u65E5","Every week":"\u6BCF\u5468","Day of the week":"\u661F\u671F\u51E0","Day of the month":"\u6BCF\u6708\u51E0\u53F7","How often":"\u6267\u884C\u9891\u7387","Repeat unit":"\u91CD\u590D\u5355\u4F4D","Number of hours":"\u95F4\u9694\u5C0F\u65F6\u6570","New automation":"\u65B0\u5EFA\u81EA\u52A8\u5316","Capture Screenshot":"\u622A\u53D6\u5C4F\u5E55","Capture Console Logs":"\u6355\u83B7\u63A7\u5236\u53F0\u65E5\u5FD7","Download File":"\u4E0B\u8F7D\u6587\u4EF6","Download PDF":"\u4E0B\u8F7D PDF","Export as PDF":"\u5BFC\u51FA\u4E3A PDF","Upload Files":"\u4E0A\u4F20\u6587\u4EF6",Uploads:"\u4E0A\u4F20\u6587\u4EF6","No uploads":"\u6682\u65E0\u4E0A\u4F20",Documents:"\u6587\u6863","No documents":"\u6682\u65E0\u6587\u6863",Links:"\u94FE\u63A5","No links":"\u6682\u65E0\u94FE\u63A5",Artifacts:"\u4EA7\u7269\u6587\u6863",Artifact:"\u4EA7\u7269","Token Usage":"Token \u7528\u91CF",Usage:"\u7528\u91CF",Generations:"\u751F\u6210\u6B21\u6570",Task:"\u4EFB\u52A1",Goals:"\u76EE\u6807",Plan:"\u8BA1\u5212",Preview:"\u9884\u89C8",Share:"\u5206\u4EAB","Opens the New Conversation screen for this project":"\u4E3A\u6B64\u9879\u76EE\u6253\u5F00\u65B0\u5EFA\u5BF9\u8BDD\u754C\u9762","Edits the conversation title":"\u7F16\u8F91\u5F53\u524D\u5BF9\u8BDD\u6807\u9898","Configure the agent's visual theme and display preferences.":"\u914D\u7F6E\u667A\u80FD\u4F53\u7684\u89C6\u89C9\u4E3B\u9898\u4E0E\u754C\u9762\u663E\u793A\u504F\u597D\u3002","Configure agent execution, queued message delivery, and permissions.":"\u914D\u7F6E\u667A\u80FD\u4F53\u6267\u884C\u7B56\u7565\u3001\u6392\u961F\u6D88\u606F\u53D1\u9001\u65B9\u5F0F\u4E0E\u64CD\u4F5C\u6743\u9650\u3002","Configure built-in browser, link opening, and browser subagent preferences.":"\u914D\u7F6E\u5185\u7F6E\u6D4F\u89C8\u5668\u3001\u9ED8\u8BA4\u94FE\u63A5\u6253\u5F00\u65B9\u5F0F\u4E0E\u6D4F\u89C8\u5668\u5B50\u4EE3\u7406\u504F\u597D\u3002","Configure external tools via Model Context Protocol.":"\u901A\u8FC7\u6A21\u578B\u4E0A\u4E0B\u6587\u534F\u8BAE (MCP) \u914D\u7F6E\u5916\u90E8\u5DE5\u5177\u670D\u52A1\u3002","Configure hooks that run on agent lifecycle events.":"\u914D\u7F6E\u5728\u667A\u80FD\u4F53\u751F\u547D\u5468\u671F\u4E8B\u4EF6\u89E6\u53D1\u65F6\u8FD0\u884C\u7684\u94A9\u5B50\u811A\u672C\u3002","Configure workspace-specific permissions, resources, and customizations.":"\u914D\u7F6E\u5F53\u524D\u5DE5\u4F5C\u533A\u4E13\u5C5E\u6743\u9650\u3001\u8D44\u6E90\u4E0E\u81EA\u5B9A\u4E49\u8BBE\u7F6E\u3002","Configure the default width of markdown artifacts.":"\u8BBE\u7F6E Markdown \u4EA7\u7269\u6587\u6863\u7684\u9ED8\u8BA4\u9605\u8BFB\u5BBD\u5EA6\u3002","Configure the maximum width of the conversation panel.":"\u8BBE\u7F6E\u5BF9\u8BDD\u4E3B\u9762\u677F\u7684\u6700\u5927\u5185\u5BB9\u5BBD\u5EA6\u3002","Configure when follow-up messages are sent.":"\u914D\u7F6E\u5728\u667A\u80FD\u4F53\u8FD0\u884C\u671F\u95F4\u8FFD\u52A0\u53D1\u9001\u540E\u7EED\u6D88\u606F\u7684\u5904\u7406\u65B9\u5F0F\u3002","Configures how the agent tries to access files outside of its working folders.":"\u914D\u7F6E\u667A\u80FD\u4F53\u8BBF\u95EE\u5F53\u524D\u5DE5\u4F5C\u76EE\u5F55\u4E4B\u5916\u6587\u4EF6\u65F6\u7684\u6743\u9650\u7B56\u7565\u3002","Controls permissions for remote conversations.":"\u63A7\u5236\u4E91\u7AEF\u8FDC\u7A0B\u5BF9\u8BDD\u7684\u64CD\u4F5C\u6743\u9650\u3002","Controls the actions the agent can take.":"\u63A7\u5236\u667A\u80FD\u4F53\u53EF\u4EE5\u81EA\u4E3B\u6267\u884C\u7684\u64CD\u4F5C\u8303\u56F4\u3002","Controls whether terminal commands require your approval before running.":"\u63A7\u5236\u7EC8\u7AEF\u547D\u4EE4\u5728\u6267\u884C\u524D\u662F\u5426\u9700\u8981\u4F60\u7684\u624B\u52A8\u786E\u8BA4\u3002","Controls whether the agent can run custom JavaScript to automate complex browser actions.":"\u63A7\u5236\u667A\u80FD\u4F53\u662F\u5426\u53EF\u5728\u6D4F\u89C8\u5668\u4E2D\u6267\u884C\u81EA\u5B9A\u4E49 JavaScript \u4EE5\u81EA\u52A8\u5316\u590D\u6742\u64CD\u4F5C\u3002","Choose where links open by default when clicked.":"\u9009\u62E9\u70B9\u51FB\u94FE\u63A5\u65F6\u7684\u9ED8\u8BA4\u6253\u5F00\u4F4D\u7F6E\u3002","Choose where terminal sessions appear.":"\u9009\u62E9\u7EC8\u7AEF\u9762\u677F\u7684\u9ED8\u8BA4\u505C\u9760\u663E\u793A\u4F4D\u7F6E\u3002","Choose which key sends a message in the chat composer.":"\u9009\u62E9\u5728\u5BF9\u8BDD\u8F93\u5165\u6846\u4E2D\u7528\u4E8E\u53D1\u9001\u6D88\u606F\u7684\u6309\u952E\u3002","Choose how much detail is shown during a conversation.":"\u9009\u62E9\u5BF9\u8BDD\u8FC7\u7A0B\u4E2D\u5C55\u793A\u7684\u8BE6\u7EC6\u4FE1\u606F\u7A0B\u5EA6\u3002","Choose between non-colliding VS Code defaults or standalone Antigravity chords.":"\u5728\u65E0\u51B2\u7A81\u7684 VS Code \u9ED8\u8BA4\u5FEB\u6377\u952E\u6216\u72EC\u7ACB Antigravity \u7EC4\u5408\u952E\u4E4B\u95F4\u9009\u62E9\u3002","Clear history, cookies and site data from the built-in browser, or manage cookies for each site.":"\u6E05\u9664\u5185\u7F6E\u6D4F\u89C8\u5668\u7684\u5386\u53F2\u8BB0\u5F55\u3001Cookie \u4E0E\u7AD9\u70B9\u6570\u636E\uFF0C\u6216\u6309\u7AD9\u70B9\u5355\u72EC\u7BA1\u7406\u3002","Manage your plan, credentials, and general preferences.":"\u7BA1\u7406\u4F60\u7684\u8BA2\u9605\u8BA1\u5212\u3001\u8D26\u53F7\u51ED\u636E\u4E0E\u901A\u7528\u504F\u597D\u8BBE\u7F6E\u3002","Manage your model quota and credits.":"\u7BA1\u7406\u4F60\u7684\u6A21\u578B\u914D\u989D\u4E0E AI \u79EF\u5206\u4F59\u989D\u3002","Manage your notification preferences.":"\u7BA1\u7406\u684C\u9762\u901A\u77E5\u4E0E\u63D0\u793A\u97F3\u504F\u597D\u8BBE\u7F6E\u3002","Manage your keybinding scheme and customize shortcuts in VS Code.":"\u7BA1\u7406\u5FEB\u6377\u952E\u65B9\u6848\u5E76\u5728 VS Code \u4E2D\u81EA\u5B9A\u4E49\u952E\u4F4D\u3002","Manage fine-grained permissions for GitHub.":"\u7BA1\u7406 GitHub \u7EC6\u7C92\u5EA6\u4ED3\u5E93\u4E0E\u64CD\u4F5C\u6743\u9650\u3002","Manage and delete your data anytime":"\u968F\u65F6\u7BA1\u7406\u548C\u5220\u9664\u4F60\u7684\u672C\u5730\u6216\u4E91\u7AEF\u6570\u636E","Keep the app accessible from the menu bar and running in the background when all windows are closed.":"\u5173\u95ED\u6240\u6709\u7A97\u53E3\u540E\u4ECD\u5E38\u9A7B\u83DC\u5355\u680F\u5E76\u5728\u540E\u53F0\u4FDD\u6301\u8FD0\u884C\u3002","Prevent the computer from sleeping while the app is running.":"\u5E94\u7528\u8FD0\u884C\u671F\u95F4\u963B\u6B62\u7535\u8111\u81EA\u52A8\u8FDB\u5165\u4F11\u7720\u72B6\u6001\u3002","Optimize the interface and terminal output for screen readers.":"\u9488\u5BF9\u5C4F\u5E55\u9605\u8BFB\u5668\u4F18\u5316\u754C\u9762\u5143\u7D20\u4E0E\u7EC8\u7AEF\u8F93\u51FA\u3002","Replace the default browser right-click menu with quick actions.":"\u4F7F\u7528\u5FEB\u6377\u64CD\u4F5C\u83DC\u5355\u66FF\u4EE3\u9ED8\u8BA4\u6D4F\u89C8\u5668\u53F3\u952E\u83DC\u5355\u3002","Restricts agent tools to a secure, isolated local sandbox.":"\u5C06\u667A\u80FD\u4F53\u5DE5\u5177\u9650\u5236\u5728\u5B89\u5168\u9694\u79BB\u7684\u672C\u5730\u6C99\u76D2\u5185\u8FD0\u884C\u3002","Run terminal commands with sandbox restrictions.":"\u5728\u6C99\u76D2\u9694\u79BB\u9650\u5236\u4E0B\u8FD0\u884C\u7EC8\u7AEF\u547D\u4EE4\u3002","Send messages with the keyboard's Enter key instead of starting a new line.":"\u6309\u4E0B Enter \u952E\u76F4\u63A5\u53D1\u9001\u6D88\u606F\uFF0C\u800C\u4E0D\u662F\u6362\u884C\u3002","Press Enter to send, Shift+Enter for a new line.":"\u6309 Enter \u53D1\u9001\uFF0C\u6309 Shift+Enter \u6362\u884C\u3002","Enter always submits. This adds a second shortcut.":"Enter \u59CB\u7EC8\u53D1\u9001\uFF0C\u6B64\u9879\u53EF\u989D\u5916\u914D\u7F6E\u7B2C\u4E8C\u4E2A\u53D1\u9001\u5FEB\u6377\u952E\u3002","Interrupt the agent and send immediately.":"\u7ACB\u5373\u4E2D\u65AD\u667A\u80FD\u4F53\u5F53\u524D\u8F6E\u6B21\u5E76\u53D1\u9001\u65B0\u6D88\u606F\u3002","Queue until after the current turn.":"\u5C06\u6D88\u606F\u52A0\u5165\u961F\u5217\uFF0C\u7B49\u5F85\u5F53\u524D\u8F6E\u6B21\u7ED3\u675F\u540E\u81EA\u52A8\u53D1\u9001\u3002","Ask before sensitive operations.":"\u6267\u884C\u654F\u611F\u64CD\u4F5C\u524D\u5148\u8BE2\u95EE\u786E\u8BA4\u3002","Automatically decide if commands run.":"\u667A\u80FD\u5224\u65AD\u547D\u4EE4\u98CE\u9669\u5E76\u81EA\u52A8\u51B3\u5B9A\u662F\u5426\u76F4\u63A5\u6267\u884C\u3002","Every command requires approval.":"\u6BCF\u6761\u547D\u4EE4\u6267\u884C\u524D\u90FD\u5FC5\u987B\u7ECF\u8FC7\u4F60\u7684\u624B\u52A8\u6279\u51C6\u3002","Run all commands without restrictions.":"\u65E0\u9650\u5236\u81EA\u52A8\u6267\u884C\u5168\u90E8\u547D\u4EE4\u3002","Block all browser JavaScript execution.":"\u963B\u6B62\u6240\u6709\u6D4F\u89C8\u5668 JavaScript \u811A\u672C\u6267\u884C\u3002","Prompt for approval before running browser scripts.":"\u8FD0\u884C\u6D4F\u89C8\u5668\u811A\u672C\u524D\u5F39\u7A97\u8BF7\u6C42\u786E\u8BA4\u3002","Allow full browser script execution without prompting.":"\u65E0\u9700\u786E\u8BA4\u76F4\u63A5\u5141\u8BB8\u6267\u884C\u6D4F\u89C8\u5668\u811A\u672C\u3002","Play a sound when your action is needed or the agent finishes.":"\u5F53\u9700\u8981\u4F60\u7684\u786E\u8BA4\u6216\u667A\u80FD\u4F53\u5B8C\u6210\u4EFB\u52A1\u65F6\u64AD\u653E\u63D0\u793A\u97F3\u3002","Show system notifications when your action is needed or the agent finishes.":"\u5F53\u9700\u8981\u4F60\u7684\u786E\u8BA4\u6216\u667A\u80FD\u4F53\u5B8C\u6210\u4EFB\u52A1\u65F6\u63A8\u9001\u7CFB\u7EDF\u901A\u77E5\u3002","Set the volume of agent sounds.":"\u8C03\u8282\u667A\u80FD\u4F53\u63D0\u793A\u97F3\u7684\u97F3\u91CF\u5927\u5C0F\u3002","Input device for voice mode and dictation.":"\u9009\u62E9\u8BED\u97F3\u6A21\u5F0F\u4E0E\u8BED\u97F3\u542C\u5199\u4F7F\u7528\u7684\u9EA6\u514B\u98CE\u8F93\u5165\u8BBE\u5907\u3002","A shell setup script run before every command the agent executes.":"\u667A\u80FD\u4F53\u6BCF\u6B21\u6267\u884C\u7EC8\u7AEF\u547D\u4EE4\u524D\u81EA\u52A8\u8FD0\u884C\u7684 Shell \u521D\u59CB\u5316\u811A\u672C\u3002","Allow/deny agent browser actuation access to specific URLs.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5BF9\u7279\u5B9A\u7F51\u5740\u6267\u884C\u6D4F\u89C8\u5668\u81EA\u52A8\u5316\u64CD\u4F5C\u3002","Allow/deny agent browser file downloads from specific sites.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u4ECE\u7279\u5B9A\u7F51\u7AD9\u4E0B\u8F7D\u6587\u4EF6\u3002","Allow/deny agent command execution outside the sandbox.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5728\u6C99\u76D2\u5916\u6267\u884C\u547D\u4EE4\u3002","Allow/deny agent read access to specific URLs or domains.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u8BFB\u53D6\u7279\u5B9A\u7F51\u5740\u6216\u57DF\u540D\u5185\u5BB9\u3002","Allow/deny agent read access to specific files or directories.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u8BFB\u53D6\u7279\u5B9A\u6587\u4EF6\u6216\u76EE\u5F55\u3002","Allow/deny agent write access to specific files or directories.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5199\u5165\u7279\u5B9A\u6587\u4EF6\u6216\u76EE\u5F55\u3002","Allow/deny specific terminal commands.":"\u5141\u8BB8\u6216\u7981\u6B62\u7279\u5B9A\u7684\u7EC8\u7AEF\u547D\u4EE4\u3002","Configure allowed and denied URLs for reading.":"\u914D\u7F6E\u5141\u8BB8\u548C\u7981\u6B62\u8BFB\u53D6\u7684\u7F51\u5740\u89C4\u5219\u3002","Configure allowed and denied paths for file reads and writes.":"\u914D\u7F6E\u5141\u8BB8\u548C\u7981\u6B62\u8BFB\u5199\u7684\u6587\u4EF6\u8DEF\u5F84\u89C4\u5219\u3002","Configure allowed commands outside the sandbox.":"\u914D\u7F6E\u5141\u8BB8\u5728\u6C99\u76D2\u5916\u8FD0\u884C\u7684\u547D\u4EE4\u89C4\u5219\u3002","Configure allowed terminal commands.":"\u914D\u7F6E\u5141\u8BB8\u81EA\u52A8\u8FD0\u884C\u7684\u7EC8\u7AEF\u547D\u4EE4\u5217\u8868\u3002","Configure GitHub access policies.":"\u914D\u7F6E GitHub \u4ED3\u5E93\u8BBF\u95EE\u6743\u9650\u7B56\u7565\u3002","Configure what the agent can do in local and remote conversations.":"\u914D\u7F6E\u667A\u80FD\u4F53\u5728\u672C\u5730\u4E0E\u8FDC\u7A0B\u5BF9\u8BDD\u4E2D\u53EF\u6267\u884C\u7684\u64CD\u4F5C\u6743\u9650\u3002","Configure global allowed and denied resource permissions.":"\u914D\u7F6E\u5168\u5C40\u5141\u8BB8\u548C\u7981\u6B62\u7684\u8D44\u6E90\u8BBF\u95EE\u6743\u9650\u3002","Which workspace the New Conversation button and keyboard shortcut start you in.":"\u8BBE\u7F6E\u70B9\u51FB\u65B0\u5EFA\u5BF9\u8BDD\u6309\u94AE\u6216\u5FEB\u6377\u952E\u65F6\u9ED8\u8BA4\u8FDB\u5165\u7684\u5DE5\u4F5C\u533A\u6A21\u5F0F\u3002","Include default customizations, such as default skills.":"\u5305\u542B\u5B98\u65B9\u9ED8\u8BA4\u7684\u81EA\u5B9A\u4E49\u9879\u4E0E\u5185\u7F6E\u6280\u80FD\u3002","When enabled, the agent will include default customizations, including default skills.":"\u542F\u7528\u540E\uFF0C\u667A\u80FD\u4F53\u5C06\u81EA\u52A8\u52A0\u8F7D\u5185\u7F6E\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u9879\u4E0E\u9ED8\u8BA4\u6280\u80FD\u3002","Developer-only tools. These settings do not affect other users.":"\u4EC5\u4F9B\u5F00\u53D1\u8005\u8C03\u8BD5\u4F7F\u7528\u7684\u5DE5\u5177\uFF0C\u4E0D\u4F1A\u5F71\u54CD\u666E\u901A\u7528\u6237\u3002","Work with local agents from another device.":"\u901A\u8FC7\u5176\u4ED6\u8BBE\u5907\u8FDC\u7A0B\u534F\u4F5C\u63A7\u5236\u672C\u673A\u667A\u80FD\u4F53\u3002","Background tasks and terminals agents left running, across all conversations.":"\u8DE8\u5168\u90E8\u5BF9\u8BDD\u67E5\u770B\u667A\u80FD\u4F53\u4ECD\u5728\u540E\u53F0\u8FD0\u884C\u7684\u4EFB\u52A1\u4E0E\u7EC8\u7AEF\u3002","External tools the agent can call via Model Context Protocol.":"\u667A\u80FD\u4F53\u53EF\u901A\u8FC7 MCP \u534F\u8BAE\u8C03\u7528\u7684\u5916\u90E8\u5DE5\u5177\u670D\u52A1\u3002","Files modified by the agent in this conversation":"\u667A\u80FD\u4F53\u5728\u672C\u5BF9\u8BDD\u4E2D\u4FEE\u6539\u8FC7\u7684\u6587\u4EF6\u5217\u8868","Only stored on your machine.":"\u4EC5\u4FDD\u5B58\u5728\u4F60\u7684\u672C\u673A\u8BBE\u5907\u4E2D\u3002","Carries out the plan: searches, edits, builds, and tests. Pick a faster, cheaper model.":"\u8D1F\u8D23\u6267\u884C\u5177\u4F53\u8BA1\u5212\uFF08\u68C0\u7D22\u3001\u7F16\u8F91\u3001\u6784\u5EFA\u4E0E\u6D4B\u8BD5\uFF09\uFF0C\u5EFA\u8BAE\u9009\u62E9\u66F4\u5FEB\u3001\u6210\u672C\u66F4\u4F4E\u7684\u6A21\u578B\u3002","The conversation was compacted while generating this response.":"\u751F\u6210\u6B64\u56DE\u590D\u671F\u95F4\u5DF2\u81EA\u52A8\u538B\u7F29\u5BF9\u8BDD\u4E0A\u4E0B\u6587\u3002"},Nt={Account:"\u5E33\u865F",Accounts:"\u5E33\u865F\u7BA1\u7406",Accessibility:"\u7121\u969C\u7919\u5B58\u53D6","Advanced Settings":"\u9032\u968E\u8A2D\u5B9A",Application:"\u61C9\u7528\u7A0B\u5F0F","Announcements and tips":"\u516C\u544A\u8207\u4F7F\u7528\u63D0\u793A","App version":"\u61C9\u7528\u7248\u672C","App update required":"\u9700\u8981\u66F4\u65B0\u61C9\u7528","Automatic check for updates":"\u81EA\u52D5\u6AA2\u67E5\u66F4\u65B0","Check for Updates":"\u6AA2\u67E5\u66F4\u65B0","Update Available":"\u767C\u73FE\u65B0\u7248\u672C",Updating:"\u6B63\u5728\u66F4\u65B0",Chat:"\u5C0D\u8A71","Chat Layout":"\u5C0D\u8A71\u7248\u9762","Interface Layout":"\u4ECB\u9762\u7248\u9762",Display:"\u986F\u793A","Input Box":"\u8F38\u5165\u6846",Browser:"\u700F\u89BD\u5668","Built-in Browser":"\u5167\u5EFA\u700F\u89BD\u5668","Browser Subagent":"\u700F\u89BD\u5668\u5B50\u4EE3\u7406","Browser Use":"\u700F\u89BD\u5668\u4F7F\u7528","Browser actions":"\u700F\u89BD\u5668\u64CD\u4F5C","Browser actuation rules":"\u700F\u89BD\u5668\u81EA\u52D5\u5316\u898F\u5247","Browser Actuation Permissions":"\u700F\u89BD\u5668\u64CD\u4F5C\u6B0A\u9650","Browser downloads":"\u700F\u89BD\u5668\u4E0B\u8F09","Browser JavaScript execution policy":"\u700F\u89BD\u5668 JavaScript \u57F7\u884C\u539F\u5247","Browsing data":"\u700F\u89BD\u8CC7\u6599","Browsing history":"\u700F\u89BD\u7D00\u9304","Clear Browsing Data?":"\u6E05\u9664\u700F\u89BD\u8CC7\u6599\uFF1F","Cookies and site data":"Cookie \u8207\u7DB2\u7AD9\u8CC7\u6599","Cookies by Site":"\u4F9D\u7DB2\u7AD9\u7BA1\u7406 Cookie","Download location":"\u4E0B\u8F09\u5132\u5B58\u4F4D\u7F6E",Downloads:"\u4E0B\u8F09","Embedded web preview":"\u5167\u5D4C\u7DB2\u9801\u9810\u89BD","Enable browser agent":"\u555F\u7528\u700F\u89BD\u5668\u4EE3\u7406","Open links in":"\u9023\u7D50\u9810\u8A2D\u958B\u555F\u65B9\u5F0F","Open in Built-in Browser":"\u65BC\u5167\u5EFA\u700F\u89BD\u5668\u958B\u555F","Open in External Browser":"\u65BC\u5916\u90E8\u700F\u89BD\u5668\u958B\u555F","Open in external browser":"\u65BC\u5916\u90E8\u700F\u89BD\u5668\u958B\u555F","Open in New Tab":"\u65BC\u65B0\u5206\u9801\u958B\u555F","Open in new tab":"\u65BC\u65B0\u5206\u9801\u958B\u555F","Open in New Window":"\u65BC\u65B0\u8996\u7A97\u958B\u555F","Open in Side Panel":"\u65BC\u5074\u908A\u9762\u677F\u958B\u555F","Open in side pane":"\u65BC\u5074\u908A\u6B04\u958B\u555F","Open in Tab":"\u65BC\u5206\u9801\u958B\u555F","Open in tab":"\u65BC\u5206\u9801\u958B\u555F","Open in full conversation":"\u65BC\u5B8C\u6574\u5C0D\u8A71\u958B\u555F","Open side-by-side view":"\u958B\u555F\u4E26\u6392\u5206\u5272\u6AA2\u8996","Open on phone":"\u65BC\u624B\u6A5F\u958B\u555F","Open on another device":"\u65BC\u5176\u4ED6\u88DD\u7F6E\u958B\u555F","Open with":"\u958B\u555F\u65B9\u5F0F","Open In":"\u958B\u555F\u4F4D\u7F6E","External Browser":"\u5916\u90E8\u700F\u89BD\u5668","New Tab":"\u65B0\u5206\u9801","New Window":"\u65B0\u8996\u7A97","Side Panel":"\u5074\u908A\u9762\u677F","Side Panel Preview":"\u5074\u908A\u6B04\u9810\u89BD","Bottom Panel":"\u5E95\u90E8\u9762\u677F","Light Theme":"\u6DFA\u8272\u4E3B\u984C","Dark Theme":"\u6DF1\u8272\u4E3B\u984C","System default":"\u8DDF\u96A8\u7CFB\u7D71\u9810\u8A2D","System default app":"\u7CFB\u7D71\u9810\u8A2D\u61C9\u7528\u7A0B\u5F0F",Themes:"\u4F48\u666F\u4E3B\u984C",Accent:"\u5F37\u8ABF\u8272",Contrast:"\u5C0D\u6BD4\u5EA6",Font:"\u5B57\u578B","Font size":"\u5B57\u578B\u5927\u5C0F","Font Size":"\u5B57\u578B\u5927\u5C0F","Font Name":"\u5B57\u578B\u540D\u7A31","Conversation width":"\u5C0D\u8A71\u5340\u57DF\u5BEC\u5EA6","Markdown artifact width":"Markdown \u6587\u4EF6\u5BEC\u5EA6",Narrow:"\u7A84\u7248",Wide:"\u5BEC\u7248",Fill:"\u586B\u6EFF\u5168\u5BEC",Verbose:"\u8A73\u7D30\u6A21\u5F0F","Fit Mode":"\u81EA\u9069\u61C9\u6A21\u5F0F","Custom context menus":"\u81EA\u8A02\u53F3\u9375\u9078\u55AE","Screen reader mode":"\u87A2\u5E55\u95B1\u8B80\u5668\u6A21\u5F0F","Context and quota indicator":"\u4E0A\u4E0B\u6587\u8207\u914D\u984D\u6307\u793A\u5668","Keep in menu bar":"\u5E38\u99D0\u9802\u90E8\u9078\u55AE\u5217","Prevent sleep":"\u57F7\u884C\u6642\u963B\u6B62\u7CFB\u7D71\u4F11\u7720","Enable telemetry":"\u555F\u7528\u533F\u540D\u9059\u6E2C",Telemetry:"\u9059\u6E2C\u8207\u8A3A\u65B7","Telemetry is disabled in Settings":"\u5DF2\u5728\u8A2D\u5B9A\u4E2D\u95DC\u9589\u9059\u6E2C","Global Permissions":"\u5168\u57DF\u6B0A\u9650","Local Permissions":"\u672C\u6A5F\u6B0A\u9650",Permission:"\u6B0A\u9650","Permission Details":"\u6B0A\u9650\u8A73\u60C5","Permission Settings":"\u6B0A\u9650\u8A2D\u5B9A","Permission decision":"\u6B0A\u9650\u6C7A\u7B56","Permission preset":"\u6B0A\u9650\u9810\u8A2D","Permission Preset":"\u6B0A\u9650\u9810\u8A2D","Security preset":"\u5B89\u5168\u6027\u9810\u8A2D",Preset:"\u9810\u8A2D",Turbo:"\u6975\u901F\u6A21\u5F0F (Turbo)","Turbo mode":"\u6975\u901F\u6A21\u5F0F",Auto:"\u667A\u6167\u81EA\u52D5","Auto (detected)":"\u81EA\u52D5\uFF08\u5DF2\u5075\u6E2C\uFF09","Always Proceed":"\u59CB\u7D42\u81EA\u52D5\u57F7\u884C","Request Review":"\u6BCF\u6B21\u8ACB\u6C42\u5BE9\u6838","Proceed in Sandbox":"\u50C5\u65BC\u6C99\u76D2\u5167\u81EA\u52D5\u57F7\u884C","Always Ask":"\u59CB\u7D42\u8A62\u554F","Inherit Global":"\u7E7C\u627F\u5168\u57DF\u8A2D\u5B9A",Allow:"\u5141\u8A31",Deny:"\u62D2\u7D55",Block:"\u5C01\u9396",Disabled:"\u5DF2\u505C\u7528","Disabled by organization policy":"\u5DF2\u7531\u7D44\u7E54\u539F\u5247\u505C\u7528","File Permissions":"\u6A94\u6848\u6B0A\u9650","File access rules":"\u6A94\u6848\u5B58\u53D6\u898F\u5247","File reads":"\u6A94\u6848\u8B80\u53D6","File writes":"\u6A94\u6848\u5BEB\u5165","Read files":"\u8B80\u53D6\u6A94\u6848","Write files":"\u5BEB\u5165\u6A94\u6848","Outside of folders file access policy":"\u5DE5\u4F5C\u5340\u5916\u6A94\u6848\u5B58\u53D6\u539F\u5247","Network Permissions":"\u7DB2\u8DEF\u6B0A\u9650","Network access rules":"\u7DB2\u8DEF\u5B58\u53D6\u898F\u5247","Read URLs":"\u8B80\u53D6\u7DB2\u5740","Execute URLs":"\u57F7\u884C\u7DB2\u9801\u64CD\u4F5C","Tool Permissions":"\u5DE5\u5177\u6B0A\u9650","Tool permissions":"\u5DE5\u5177\u6B0A\u9650","Plugin permissions":"\u5916\u639B\u6B0A\u9650","Terminal & Tooling Permissions":"\u7D42\u7AEF\u6A5F\u8207\u5DE5\u5177\u6B0A\u9650","Terminal Commands":"\u7D42\u7AEF\u6A5F\u6307\u4EE4","Terminal commands":"\u7D42\u7AEF\u6A5F\u6307\u4EE4","Terminal command auto execution":"\u7D42\u7AEF\u6A5F\u6307\u4EE4\u81EA\u52D5\u57F7\u884C\u539F\u5247","Terminal placement":"\u7D42\u7AEF\u6A5F\u986F\u793A\u4F4D\u7F6E","Terminal window":"\u7D42\u7AEF\u6A5F\u8996\u7A97",Terminals:"\u7D42\u7AEF\u6A5F\u6E05\u55AE","Standalone Terminals":"\u7368\u7ACB\u7D42\u7AEF\u6A5F","Enable sandbox mode":"\u555F\u7528\u5B89\u5168\u6C99\u76D2\u6A21\u5F0F","Enable terminal sandbox":"\u555F\u7528\u7D42\u7AEF\u6A5F\u6C99\u76D2\u9694\u96E2","Commands Outside Sandbox":"\u6C99\u76D2\u5916\u6307\u4EE4","Commands outside sandbox":"\u6C99\u76D2\u5916\u6307\u4EE4","Unsandboxed commands":"\u975E\u6C99\u76D2\u6307\u4EE4","Command setup script":"\u6307\u4EE4\u524D\u7F6E\u521D\u59CB\u5316\u6307\u4EE4\u78BC","GitHub Permissions":"GitHub \u6B0A\u9650","GitHub Policies":"GitHub \u5B58\u53D6\u539F\u5247","GitHub Personal Access Token":"GitHub \u500B\u4EBA\u5B58\u53D6\u6B0A\u6756","GitHub Repositories":"GitHub \u5132\u5B58\u5EAB","GitHub: not signed in":"GitHub\uFF1A\u5C1A\u672A\u767B\u5165","Connect GitHub":"\u9023\u63A5 GitHub","Enter to send":"\u6309 Enter \u9375\u50B3\u9001\u8A0A\u606F","Send message":"\u50B3\u9001\u8A0A\u606F\u5FEB\u901F\u9375","Send Now":"\u7ACB\u5373\u50B3\u9001","Send reply":"\u50B3\u9001\u56DE\u8986","Send Immediately":"\u7ACB\u5373\u4E2D\u65B7\u4E26\u50B3\u9001",Queue:"\u6392\u968A\u7B49\u5F85\u76EE\u524D\u8F2A\u6B21\u5B8C\u6210","Queued messages":"\u6392\u968A\u8A0A\u606F\u539F\u5247","Submit Prompt (Alternate to Enter)":"\u63D0\u4EA4\u8A0A\u606F\uFF08\u66FF\u4EE3 Enter\uFF09","Message input":"\u8A0A\u606F\u8F38\u5165\u6846","Ask anything, @ to mention, / for actions":"\u96A8\u4FBF\u554F\u9EDE\u4EC0\u9EBC\uFF0C@ \u63D0\u53CA\u6A94\u6848\uFF0C/ \u89F8\u767C\u5FEB\u6377\u6307\u4EE4","Typeahead menu":"\u5FEB\u6377\u88DC\u5168\u9078\u55AE","Notification Preferences":"\u901A\u77E5\u504F\u597D\u8A2D\u5B9A","Enable Notifications":"\u555F\u7528\u901A\u77E5","Enable notifications for agent":"\u958B\u555F\u667A\u6167\u9AD4\u7CFB\u7D71\u901A\u77E5","Enable sounds for agent":"\u958B\u555F\u667A\u6167\u9AD4\u63D0\u793A\u97F3",Sound:"\u8072\u97F3",Volume:"\u97F3\u91CF",Voice:"\u8A9E\u97F3","Voice engine":"\u8A9E\u97F3\u5F15\u64CE",Microphone:"\u9EA5\u514B\u98A8","Model Credits":"\u6A21\u578B\u9EDE\u6578","Model Quota":"\u6A21\u578B\u914D\u984D","Model quota reached":"\u5DF2\u9054\u6A21\u578B\u914D\u984D\u4E0A\u9650","Model selection":"\u6A21\u578B\u9078\u64C7","Select Model":"\u9078\u64C7\u6A21\u578B","Enable AI credit overages":"\u5141\u8A31\u8D85\u984D\u5F8C\u4F7F\u7528 AI \u9EDE\u6578",Subscription:"\u8A02\u95B1\u65B9\u6848","See Plans":"\u6AA2\u8996\u8A02\u95B1\u65B9\u6848",Orchestrator:"\u4EFB\u52D9\u7DE8\u6392\u5668","Orchestrator Model":"\u7DE8\u6392\u4E3B\u6A21\u578B","Orchestrator Settings":"\u7DE8\u6392\u5668\u8A2D\u5B9A","Executor Model":"\u57F7\u884C\u5B50\u6A21\u578B","Keybinding Scheme":"\u5FEB\u901F\u9375\u914D\u7F6E","VS Code Default":"VS Code \u9810\u8A2D\u914D\u7F6E","Antigravity (AGY) Style":"Antigravity (AGY) \u98A8\u683C","Customize Shortcuts":"\u81EA\u8A02\u5FEB\u901F\u9375","Open Keyboard Shortcuts":"\u958B\u555F\u9375\u76E4\u5FEB\u901F\u9375","Reset All to Defaults":"\u5168\u90E8\u91CD\u8A2D\u70BA\u9810\u8A2D\u503C","Reset to Default":"\u9084\u539F\u9810\u8A2D\u503C",Workspaces:"\u5DE5\u4F5C\u5340\u6E05\u55AE",Worktree:"\u5DE5\u4F5C\u6A39 (Worktree)","New Workspace":"\u65B0\u589E\u5DE5\u4F5C\u5340","New Worktree":"\u65B0\u589E\u5DE5\u4F5C\u6A39","Current workspace":"\u76EE\u524D\u5DE5\u4F5C\u5340","Default workspace VCS":"\u9810\u8A2D\u5DE5\u4F5C\u5340\u7248\u672C\u63A7\u5236","New conversation button":"\u65B0\u589E\u5C0D\u8A71\u6309\u9215\u884C\u70BA","Run in your current workspace":"\u65BC\u76EE\u524D\u5DE5\u4F5C\u5340\u4E2D\u57F7\u884C","Run in a new worktree":"\u65BC\u7368\u7ACB\u65B0\u5DE5\u4F5C\u6A39\u4E2D\u57F7\u884C","This Computer":"\u672C\u6A5F\u96FB\u8166","This computer":"\u672C\u6A5F\u96FB\u8166","Remote Control":"\u9060\u7AEF\u63A7\u5236","Enable Remote Control":"\u555F\u7528\u9060\u7AEF\u63A7\u5236","Device name":"\u88DD\u7F6E\u540D\u7A31","MCP Servers":"MCP \u670D\u52D9","MCP servers":"MCP \u670D\u52D9","MCP Tools":"MCP \u5DE5\u5177","MCP tools":"MCP \u5DE5\u5177","Manage Hooks":"\u7BA1\u7406\u9264\u5B50 (Hooks)","Manage hooks":"\u7BA1\u7406\u9264\u5B50","Custom Agents":"\u81EA\u8A02\u667A\u6167\u9AD4","Default Customizations":"\u9810\u8A2D\u81EA\u8A02\u9805\u76EE",Marketplace:"\u64F4\u5145\u5E02\u96C6",Installed:"\u5DF2\u5B89\u88DD",Labs:"\u5BE6\u9A57\u5BA4\u529F\u80FD",Developer:"\u958B\u767C\u8005\u9078\u9805","Danger Zone":"\u5371\u96AA\u64CD\u4F5C\u5340","Provide Feedback":"\u63D0\u4F9B\u610F\u898B\u56DE\u994B","Opens the New Conversation screen for this project":"\u70BA\u6B64\u5C08\u6848\u958B\u555F\u65B0\u589E\u5C0D\u8A71\u4ECB\u9762","Edits the conversation title":"\u7DE8\u8F2F\u76EE\u524D\u5C0D\u8A71\u6A19\u984C","Configure the agent's visual theme and display preferences.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u7684\u8996\u89BA\u4E3B\u984C\u8207\u4ECB\u9762\u986F\u793A\u504F\u597D\u3002","Configure agent execution, queued message delivery, and permissions.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u57F7\u884C\u539F\u5247\u3001\u6392\u968A\u8A0A\u606F\u50B3\u9001\u65B9\u5F0F\u8207\u64CD\u4F5C\u6B0A\u9650\u3002","Configure built-in browser, link opening, and browser subagent preferences.":"\u8A2D\u5B9A\u5167\u5EFA\u700F\u89BD\u5668\u3001\u9810\u8A2D\u9023\u7D50\u958B\u555F\u65B9\u5F0F\u8207\u700F\u89BD\u5668\u5B50\u4EE3\u7406\u504F\u597D\u3002","Configure the default width of markdown artifacts.":"\u8A2D\u5B9A Markdown \u7522\u7269\u6587\u4EF6\u7684\u9810\u8A2D\u95B1\u8B80\u5BEC\u5EA6\u3002","Configure the maximum width of the conversation panel.":"\u8A2D\u5B9A\u5C0D\u8A71\u4E3B\u9762\u677F\u7684\u6700\u5927\u5167\u5BB9\u5BEC\u5EA6\u3002","Configure when follow-up messages are sent.":"\u8A2D\u5B9A\u65BC\u667A\u6167\u9AD4\u57F7\u884C\u671F\u9593\u8FFD\u52A0\u50B3\u9001\u5F8C\u7E8C\u8A0A\u606F\u7684\u8655\u7406\u65B9\u5F0F\u3002","Configures how the agent tries to access files outside of its working folders.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u5B58\u53D6\u76EE\u524D\u5DE5\u4F5C\u76EE\u9304\u5916\u6A94\u6848\u6642\u7684\u6B0A\u9650\u539F\u5247\u3002","Controls whether terminal commands require your approval before running.":"\u63A7\u5236\u7D42\u7AEF\u6A5F\u6307\u4EE4\u65BC\u57F7\u884C\u524D\u662F\u5426\u9700\u8981\u624B\u52D5\u6838\u51C6\u3002","Controls whether the agent can run custom JavaScript to automate complex browser actions.":"\u63A7\u5236\u667A\u6167\u9AD4\u662F\u5426\u53EF\u65BC\u700F\u89BD\u5668\u57F7\u884C\u81EA\u8A02 JavaScript \u4EE5\u81EA\u52D5\u5316\u8907\u96DC\u64CD\u4F5C\u3002","Choose where links open by default when clicked.":"\u9078\u64C7\u9EDE\u64CA\u9023\u7D50\u6642\u7684\u9810\u8A2D\u958B\u555F\u4F4D\u7F6E\u3002","Choose where terminal sessions appear.":"\u9078\u64C7\u7D42\u7AEF\u6A5F\u9762\u677F\u7684\u9810\u8A2D\u986F\u793A\u4F4D\u7F6E\u3002","Choose which key sends a message in the chat composer.":"\u9078\u64C7\u65BC\u5C0D\u8A71\u8F38\u5165\u6846\u50B3\u9001\u8A0A\u606F\u7684\u6309\u9375\u3002","Keep the app accessible from the menu bar and running in the background when all windows are closed.":"\u95DC\u9589\u6240\u6709\u8996\u7A97\u5F8C\u4ECD\u5E38\u99D0\u9078\u55AE\u5217\u4E26\u65BC\u80CC\u666F\u57F7\u884C\u3002","Prevent the computer from sleeping while the app is running.":"\u61C9\u7528\u7A0B\u5F0F\u57F7\u884C\u671F\u9593\u963B\u6B62\u96FB\u8166\u81EA\u52D5\u9032\u5165\u4F11\u7720\u3002","Send messages with the keyboard's Enter key instead of starting a new line.":"\u6309\u4E0B Enter \u9375\u76F4\u63A5\u50B3\u9001\u8A0A\u606F\uFF0C\u800C\u975E\u63DB\u884C\u3002","Press Enter to send, Shift+Enter for a new line.":"\u6309 Enter \u50B3\u9001\uFF0C\u6309 Shift+Enter \u63DB\u884C\u3002","Interrupt the agent and send immediately.":"\u7ACB\u5373\u4E2D\u65B7\u667A\u6167\u9AD4\u76EE\u524D\u8F2A\u6B21\u4E26\u50B3\u9001\u65B0\u8A0A\u606F\u3002","Queue until after the current turn.":"\u5C07\u8A0A\u606F\u52A0\u5165\u4F47\u5217\uFF0C\u7B49\u5F85\u76EE\u524D\u8F2A\u6B21\u7D50\u675F\u5F8C\u81EA\u52D5\u50B3\u9001\u3002","Ask before sensitive operations.":"\u57F7\u884C\u654F\u611F\u64CD\u4F5C\u524D\u5148\u8A62\u554F\u78BA\u8A8D\u3002","Automatically decide if commands run.":"\u667A\u6167\u5224\u65B7\u6307\u4EE4\u98A8\u96AA\u4E26\u81EA\u52D5\u6C7A\u5B9A\u662F\u5426\u76F4\u63A5\u57F7\u884C\u3002","Every command requires approval.":"\u6BCF\u689D\u6307\u4EE4\u57F7\u884C\u524D\u7686\u9808\u624B\u52D5\u6838\u51C6\u3002","Run all commands without restrictions.":"\u7121\u9650\u5236\u81EA\u52D5\u57F7\u884C\u5168\u90E8\u6307\u4EE4\u3002","Block all browser JavaScript execution.":"\u5C01\u9396\u6240\u6709\u700F\u89BD\u5668 JavaScript \u6307\u4EE4\u78BC\u57F7\u884C\u3002","Prompt for approval before running browser scripts.":"\u57F7\u884C\u700F\u89BD\u5668\u6307\u4EE4\u78BC\u524D\u5F48\u7A97\u8ACB\u6C42\u6838\u51C6\u3002","Allow full browser script execution without prompting.":"\u7121\u9808\u78BA\u8A8D\u76F4\u63A5\u5141\u8A31\u57F7\u884C\u700F\u89BD\u5668\u6307\u4EE4\u78BC\u3002","Play a sound when your action is needed or the agent finishes.":"\u9700\u8981\u4F60\u7684\u78BA\u8A8D\u6216\u667A\u6167\u9AD4\u5B8C\u6210\u4EFB\u52D9\u6642\u64AD\u653E\u63D0\u793A\u97F3\u3002","Show system notifications when your action is needed or the agent finishes.":"\u9700\u8981\u4F60\u7684\u78BA\u8A8D\u6216\u667A\u6167\u9AD4\u5B8C\u6210\u4EFB\u52D9\u6642\u63A8\u9001\u7CFB\u7D71\u901A\u77E5\u3002","Set the volume of agent sounds.":"\u8ABF\u6574\u667A\u6167\u9AD4\u63D0\u793A\u97F3\u7684\u97F3\u91CF\u5927\u5C0F\u3002","Only stored on your machine.":"\u50C5\u5132\u5B58\u65BC\u4F60\u7684\u672C\u6A5F\u88DD\u7F6E\u4E2D\u3002","The conversation was compacted while generating this response.":"\u7522\u751F\u6B64\u56DE\u8986\u671F\u9593\u5DF2\u81EA\u52D5\u58D3\u7E2E\u5C0D\u8A71\u4E0A\u4E0B\u6587\u3002"},Ot=[{pattern:"^Started (\\d+) subagents?$",replace:"\u5DF2\u542F\u52A8 $1 \u4E2A\u5B50\u4EE3\u7406"},{pattern:"^Message from (.+)$",replace:"\u6765\u81EA $1 \u7684\u56DE\u62A5"},{pattern:"^Agent permissions preset: ([^,]+), Permissions cannot be changed while the agent is running$",replace:"\u6743\u9650\u9884\u8BBE\uFF1A$1\uFF08\u8FD0\u884C\u671F\u95F4\u6682\u4E0D\u53EF\u4FEE\u6539\u6743\u9650\uFF09"},{pattern:"^Agent permissions preset: (.+)$",replace:"\u6743\u9650\u9884\u8BBE\uFF1A$1"},{pattern:"^Select Sidebar Item (\\d+)$",replace:"\u5207\u6362\u4FA7\u8FB9\u680F\u7B2C $1 \u9879"},{pattern:"^(\\d+) tools? available$",replace:"$1 \u4E2A\u53EF\u7528\u5DE5\u5177"},{pattern:"^(\\d+) servers? connected$",replace:"\u5DF2\u8FDE\u63A5 $1 \u4E2A\u670D\u52A1"},{pattern:"^(\\d+) conversations?$",replace:"$1 \u4E2A\u5BF9\u8BDD"},{pattern:"^(\\d+) matches$",replace:"$1 \u5904\u5339\u914D"},{pattern:"^(\\d+) of (\\d+)$",replace:"$1 / $2"}],qt=[{pattern:"^Started (\\d+) subagents?$",replace:"\u5DF2\u555F\u52D5 $1 \u500B\u5B50\u4EE3\u7406"},{pattern:"^Message from (.+)$",replace:"\u4F86\u81EA $1 \u7684\u56DE\u5831"},{pattern:"^Agent permissions preset: ([^,]+), Permissions cannot be changed while the agent is running$",replace:"\u6B0A\u9650\u9810\u8A2D\uFF1A$1\uFF08\u57F7\u884C\u671F\u9593\u66AB\u4E0D\u53EF\u4FEE\u6539\u6B0A\u9650\uFF09"},{pattern:"^Agent permissions preset: (.+)$",replace:"\u6B0A\u9650\u9810\u8A2D\uFF1A$1"},{pattern:"^Select Sidebar Item (\\d+)$",replace:"\u5207\u63DB\u5074\u908A\u6B04\u7B2C $1 \u9805"},{pattern:"^(\\d+) tools? available$",replace:"$1 \u500B\u53EF\u7528\u5DE5\u5177"},{pattern:"^(\\d+) servers? connected$",replace:"\u5DF2\u9023\u63A5 $1 \u500B\u670D\u52D9"},{pattern:"^(\\d+) conversations?$",replace:"$1 \u500B\u5C0D\u8A71"},{pattern:"^(\\d+) matches$",replace:"$1 \u8655\u76F8\u7B26"},{pattern:"^(\\d+) of (\\d+)$",replace:"$1 / $2"}];var yt={code:"zh-CN",name:"Simplified Chinese",nativeName:"\u7B80\u4F53\u4E2D\u6587",direction:"ltr",builtin:!0,exact:{..._t,Overview:"\u6982\u89C8",Projects:"\u9879\u76EE",Project:"\u9879\u76EE",Workspace:"\u5DE5\u4F5C\u533A",Workspaces:"\u5DE5\u4F5C\u533A",Inbox:"\u6536\u4EF6\u7BB1",Automations:"\u81EA\u52A8\u5316",Customizations:"\u81EA\u5B9A\u4E49",Plugins:"\u63D2\u4EF6",Plugin:"\u63D2\u4EF6",Marketplace:"\u63D2\u4EF6\u5E02\u573A",Installed:"\u5DF2\u5B89\u88C5",Browse:"\u6D4F\u89C8",Skills:"\u6280\u80FD",Rules:"\u89C4\u5219",Hooks:"\u94A9\u5B50",Workflows:"\u5DE5\u4F5C\u6D41","MCP Servers":"MCP \u670D\u52A1",Settings:"\u8BBE\u7F6E",Preferences:"\u504F\u597D\u8BBE\u7F6E",Account:"\u8D26\u53F7","Sign in":"\u767B\u5F55","Sign out":"\u9000\u51FA\u767B\u5F55",Help:"\u5E2E\u52A9",Documentation:"\u6587\u6863",Feedback:"\u53CD\u9988",Changelog:"\u66F4\u65B0\u65E5\u5FD7",About:"\u5173\u4E8E","New Conversation":"\u65B0\u5EFA\u5BF9\u8BDD","New conversation":"\u65B0\u5EFA\u5BF9\u8BDD","New Chat":"\u65B0\u5EFA\u5BF9\u8BDD","New Conversation in Project":"\u5728\u9879\u76EE\u4E2D\u65B0\u5EFA\u5BF9\u8BDD","New tab":"\u65B0\u5EFA\u6807\u7B7E\u9875","New Tab":"\u65B0\u5EFA\u6807\u7B7E\u9875","Create New Project":"\u521B\u5EFA\u65B0\u9879\u76EE","Open Project":"\u6253\u5F00\u9879\u76EE","Open Folder":"\u6253\u5F00\u6587\u4EF6\u5939",Recent:"\u6700\u8FD1",Pinned:"\u5DF2\u7F6E\u9876",Starred:"\u5DF2\u661F\u6807",Archived:"\u5DF2\u5F52\u6863","All conversations":"\u5168\u90E8\u5BF9\u8BDD","Search Conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations...":"\u641C\u7D22\u5BF9\u8BDD\u2026","No conversations yet":"\u6682\u65E0\u5BF9\u8BDD","No results found":"\u672A\u627E\u5230\u5339\u914D\u7ED3\u679C","Conversation Log":"\u5BF9\u8BDD\u65E5\u5FD7","Conversation turns":"\u5BF9\u8BDD\u8F6E\u6B21","Load older messages":"\u52A0\u8F7D\u66F4\u65E9\u7684\u6D88\u606F","Scroll to Bottom":"\u6EDA\u52A8\u5230\u5E95\u90E8","Pin conversation":"\u7F6E\u9876\u5BF9\u8BDD","Unpin conversation":"\u53D6\u6D88\u7F6E\u9876","Star conversation":"\u661F\u6807\u5BF9\u8BDD","Unstar conversation":"\u53D6\u6D88\u661F\u6807","Archive conversation":"\u5F52\u6863\u5BF9\u8BDD","Unarchive conversation":"\u53D6\u6D88\u5F52\u6863","Delete conversation":"\u5220\u9664\u5BF9\u8BDD","Rename conversation":"\u91CD\u547D\u540D\u5BF9\u8BDD","Duplicate conversation":"\u590D\u5236\u5BF9\u8BDD","Project options":"\u9879\u76EE\u9009\u9879","Customize Sections":"\u81EA\u5B9A\u4E49\u5206\u533A","Display Options":"\u663E\u793A\u9009\u9879","Show or Hide Plugins":"\u663E\u793A\u6216\u9690\u85CF\u63D2\u4EF6","Toggle Sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle Side Panel":"\u5207\u6362\u53F3\u4FA7\u9762\u677F","Toggle Overview Panel":"\u5207\u6362\u6982\u89C8\u9762\u677F","Go Back":"\u540E\u9000","Go Forward":"\u524D\u8FDB",Files:"\u6587\u4EF6",Changes:"\u53D8\u66F4",Terminal:"\u7EC8\u7AEF",Search:"\u641C\u7D22",Review:"\u5BA1\u67E5",Diff:"\u5DEE\u5F02","View Diff":"\u67E5\u770B\u5DEE\u5F02",History:"\u5386\u53F2\u8BB0\u5F55","Background Tasks":"\u540E\u53F0\u4EFB\u52A1",Subagents:"\u5B50\u4EE3\u7406",Artifacts:"\u4EA7\u7269",Plan:"\u8BA1\u5212",Planning:"\u89C4\u5212\u6A21\u5F0F",Fast:"\u6781\u901F\u6A21\u5F0F",Turbo:"\u52A0\u901F\u6A21\u5F0F",Auto:"\u81EA\u52A8\u6A21\u5F0F",Ask:"\u8BE2\u95EE\u6A21\u5F0F",Agent:"\u667A\u80FD\u4F53",Agents:"\u667A\u80FD\u4F53",Swarm:"\u8702\u7FA4\u534F\u540C",Browser:"\u6D4F\u89C8\u5668",Editor:"\u7F16\u8F91\u5668",Explorer:"\u8D44\u6E90\u7BA1\u7406\u5668",Outline:"\u5927\u7EB2",Timeline:"\u65F6\u95F4\u7EBF",Problems:"\u95EE\u9898",Output:"\u8F93\u51FA",Console:"\u63A7\u5236\u53F0",Debug:"\u8C03\u8BD5","You said":"\u4F60\u63D0\u95EE","Agent said":"\u52A9\u624B\u56DE\u590D","Agent working":"\u52A9\u624B\u5904\u7406\u4E2D",Thinking:"\u601D\u8003\u4E2D","Thinking...":"\u6B63\u5728\u601D\u8003\u2026",Working:"\u5904\u7406\u4E2D","Working...":"\u6B63\u5728\u5904\u7406\u2026",Running:"\u8FD0\u884C\u4E2D","Running...":"\u6B63\u5728\u8FD0\u884C\u2026","In progress":"\u8FDB\u884C\u4E2D","Not started":"\u672A\u5F00\u59CB",Pending:"\u7B49\u5F85\u4E2D",Queued:"\u6392\u961F\u4E2D",Completed:"\u5DF2\u5B8C\u6210",Done:"\u5B8C\u6210",Failed:"\u5931\u8D25",Error:"\u9519\u8BEF",Warning:"\u8B66\u544A",Cancelled:"\u5DF2\u53D6\u6D88",Canceled:"\u5DF2\u53D6\u6D88",Paused:"\u5DF2\u6682\u505C",Waiting:"\u7B49\u5F85\u4E2D",Idle:"\u7A7A\u95F2",Ready:"\u5C31\u7EEA",Connected:"\u5DF2\u8FDE\u63A5",Disconnected:"\u5DF2\u65AD\u5F00","Loading...":"\u52A0\u8F7D\u4E2D\u2026","Saving...":"\u4FDD\u5B58\u4E2D\u2026","Ask anything":"\u8F93\u5165\u4EFB\u4F55\u95EE\u9898","Ask anything...":"\u8F93\u5165\u4EFB\u4F55\u95EE\u9898\u2026","Ask a follow-up...":"\u7EE7\u7EED\u8FFD\u95EE\u2026","Type a message...":"\u8F93\u5165\u6D88\u606F\u2026","Message Antigravity...":"\u7ED9 Antigravity \u53D1\u6D88\u606F\u2026","Add context":"\u6DFB\u52A0\u4E0A\u4E0B\u6587","Attach file":"\u9644\u52A0\u6587\u4EF6","Upload image":"\u4E0A\u4F20\u56FE\u7247","Record voice memo":"\u5F55\u5236\u8BED\u97F3\u5907\u5FD8","Start Voice mode":"\u5F00\u542F\u8BED\u97F3\u6A21\u5F0F",Send:"\u53D1\u9001",Stop:"\u505C\u6B62","Stop execution":"\u505C\u6B62\u6267\u884C",Cancel:"\u53D6\u6D88","Cancel (\u2303C)":"\u53D6\u6D88 (\u2303C)",Confirm:"\u786E\u8BA4",Continue:"\u7EE7\u7EED",Proceed:"\u7EE7\u7EED\u6267\u884C",Submit:"\u63D0\u4EA4",Save:"\u4FDD\u5B58",Apply:"\u5E94\u7528",Reset:"\u91CD\u7F6E",Restore:"\u6062\u590D",Clear:"\u6E05\u7A7A",Close:"\u5173\u95ED",Open:"\u6253\u5F00",Edit:"\u7F16\u8F91",Delete:"\u5220\u9664",Remove:"\u79FB\u9664",Add:"\u6DFB\u52A0",Create:"\u521B\u5EFA",Update:"\u66F4\u65B0",Refresh:"\u5237\u65B0",Reload:"\u91CD\u65B0\u52A0\u8F7D",Retry:"\u91CD\u8BD5",Copy:"\u590D\u5236",Copied:"\u5DF2\u590D\u5236",Paste:"\u7C98\u8D34",Download:"\u4E0B\u8F7D",Export:"\u5BFC\u51FA",Import:"\u5BFC\u5165",Share:"\u5206\u4EAB",Enable:"\u542F\u7528",Disable:"\u505C\u7528",Enabled:"\u5DF2\u542F\u7528",Disabled:"\u5DF2\u505C\u7528",Install:"\u5B89\u88C5",Uninstall:"\u5378\u8F7D",Accept:"\u63A5\u53D7","Accept all":"\u5168\u90E8\u63A5\u53D7","Accept All":"\u5168\u90E8\u63A5\u53D7",Reject:"\u62D2\u7EDD","Reject all":"\u5168\u90E8\u62D2\u7EDD","Reject All":"\u5168\u90E8\u62D2\u7EDD",Allow:"\u5141\u8BB8","Always allow":"\u59CB\u7EC8\u5141\u8BB8",Deny:"\u62D2\u7EDD",Approve:"\u6279\u51C6",Dismiss:"\u5FFD\u7565",Skip:"\u8DF3\u8FC7",Undo:"\u64A4\u9500","Undo to this point":"\u56DE\u9000\u5230\u6B64\u6B65\u9AA4",Redo:"\u91CD\u505A",Expand:"\u5C55\u5F00",Collapse:"\u6536\u8D77","Show more":"\u5C55\u5F00\u66F4\u591A","Show less":"\u6536\u8D77\u5185\u5BB9","See all":"\u67E5\u770B\u5168\u90E8","More actions":"\u66F4\u591A\u64CD\u4F5C","More options":"\u66F4\u591A\u9009\u9879","Good response":"\u8D5E\u4E00\u4E2A","Bad response":"\u8E29\u4E00\u4E0B","Fold code block":"\u6298\u53E0\u4EE3\u7801\u5757","Unfold code block":"\u5C55\u5F00\u4EE3\u7801\u5757","Add inline comment":"\u6DFB\u52A0\u884C\u5185\u8BC4\u8BBA",Ran:"\u5DF2\u8FD0\u884C",Read:"\u5DF2\u8BFB\u53D6",Edited:"\u5DF2\u7F16\u8F91",Created:"\u5DF2\u521B\u5EFA",Deleted:"\u5DF2\u5220\u9664",Searched:"\u5DF2\u641C\u7D22",Model:"\u6A21\u578B",Models:"\u6A21\u578B","Select model":"\u9009\u62E9\u6A21\u578B",Reasoning:"\u63A8\u7406",Effort:"\u601D\u8003\u5F3A\u5EA6",Low:"\u4F4E",Medium:"\u4E2D",High:"\u9AD8","Extra High":"\u6781\u9AD8",Theme:"\u4E3B\u9898",Appearance:"\u5916\u89C2",Light:"\u6D45\u8272",Dark:"\u6DF1\u8272",System:"\u8DDF\u968F\u7CFB\u7EDF",General:"\u901A\u7528",Permissions:"\u6743\u9650",Security:"\u5B89\u5168",Privacy:"\u9690\u79C1",Notifications:"\u901A\u77E5",Shortcuts:"\u5FEB\u6377\u952E","Keyboard Shortcuts":"\u952E\u76D8\u5FEB\u6377\u952E",Language:"\u8BED\u8A00",Advanced:"\u9AD8\u7EA7",Experimental:"\u5B9E\u9A8C\u6027\u529F\u80FD","CLI Project":"CLI \u9879\u76EE",Local:"\u672C\u5730",Remote:"\u8FDC\u7A0B",Default:"\u9ED8\u8BA4",Custom:"\u81EA\u5B9A\u4E49",None:"\u65E0",On:"\u5F00",Off:"\u5173",Yes:"\u662F",No:"\u5426",OK:"\u786E\u5B9A",Analyzed:"\u5DF2\u5206\u6790",Executed:"\u5DF2\u6267\u884C",Sidebar:"\u4FA7\u8FB9\u680F",Breadcrumb:"\u9762\u5305\u5C51\u5BFC\u822A","Response actions":"\u56DE\u590D\u64CD\u4F5C","File Viewer":"\u6587\u4EF6\u67E5\u770B\u5668","File Viewer header":"\u6587\u4EF6\u67E5\u770B\u5668\u9876\u680F","File path breadcrumbs":"\u6587\u4EF6\u8DEF\u5F84\u5BFC\u822A"},patterns:[{pattern:"^See all \\((\\d+)\\)$",replace:"\u67E5\u770B\u5168\u90E8 ($1)"},{pattern:"^(\\d+) files? changed$",replace:"\u5DF2\u4FEE\u6539 $1 \u4E2A\u6587\u4EF6"},{pattern:"^Worked for (.+)$",replace:"\u5DF2\u8017\u65F6 $1"},{pattern:"^Thought for (.+)$",replace:"\u5DF2\u601D\u8003 $1"},{pattern:"^Turn (\\d+) of (\\d+)$",replace:"\u7B2C $1 / $2 \u8F6E"},{pattern:"^Plan, (\\d+) of (\\d+) steps done$",replace:"\u8BA1\u5212\u8FDB\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65"},{pattern:"^(\\d+)/(\\d+) steps\\. Show plan$",replace:"$1/$2 \u6B65 \xB7 \u67E5\u770B\u8BA1\u5212"},{pattern:"^(\\d+)/(\\d+) steps$",replace:"\u8FDB\u5EA6 $1/$2 \u6B65"},{pattern:"^(\\d+) lines? added, (\\d+) lines? removed$",replace:"\u65B0\u589E $1 \u884C\uFF0C\u5220\u9664 $2 \u884C"},{pattern:"^Load older messages, showing (\\d+) of (\\d+)$",replace:"\u52A0\u8F7D\u66F4\u65E9\u6D88\u606F\uFF08\u5F53\u524D\u663E\u793A $1 / $2\uFF09"},{pattern:"^Fold lines (\\d+)-(\\d+)$",replace:"\u6298\u53E0\u7B2C $1-$2 \u884C"},{pattern:"^Unfold lines (\\d+)-(\\d+)$",replace:"\u5C55\u5F00\u7B2C $1-$2 \u884C"},{pattern:"^Close (.+)$",replace:"\u5173\u95ED $1"},{pattern:"^Project: (.+)$",replace:"\u9879\u76EE\uFF1A$1"},{pattern:"^Conversation: (.+)$",replace:"\u5BF9\u8BDD\uFF1A$1"},{pattern:"^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$",replace:"\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1\uFF08\u5E94\u7528\u4E8E /btw \u4E0E\u4E0B\u4E00\u8F6E\u6D88\u606F\uFF09"},{pattern:"^Select model, current: (.+)$",replace:"\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1"},{pattern:"^(\\d+)s ago$",replace:"$1 \u79D2\u524D"},{pattern:"^(\\d+)m ago$",replace:"$1 \u5206\u949F\u524D"},{pattern:"^(\\d+)h ago$",replace:"$1 \u5C0F\u65F6\u524D"},{pattern:"^(\\d+)d ago$",replace:"$1 \u5929\u524D"},{pattern:"^Just now$",flags:"i",replace:"\u521A\u521A"},{pattern:"^(\\d+) results?$",replace:"$1 \u6761\u7ED3\u679C"},{pattern:"^(\\d+) items?$",replace:"$1 \u9879"},{pattern:"^(\\d+) errors?$",replace:"$1 \u4E2A\u9519\u8BEF"},{pattern:"^(\\d+) warnings?$",replace:"$1 \u4E2A\u8B66\u544A"},...Ot],pluginUi:{"brand.subtitle":"\u5168\u5C40\u6D1E\u5BDF\u4E0E\u5149\u5B66\u68F1\u955C\u5DE5\u4F5C\u53F0 \xB7 \u66F4\u65B0\u4E8E {time}","topbar.theme":"\u4E3B\u9898: {theme}","topbar.refresh":"\u5237\u65B0\u6570\u636E","topbar.refreshing":"\u5237\u65B0\u4E2D...","tab.overview":"\u5168\u5C40\u603B\u89C8","tab.monitor":"\u4FA7\u8FB9\u5DE5\u4F5C\u8231","tab.quota":"\u6A21\u578B\u4E0E\u989D\u5EA6","tab.analytics":"\u5168\u5C40\u603B\u89C8","tab.search":"\u4F1A\u8BDD\u4E2D\u5FC3","tab.hooks":"\u8FD0\u884C\u8BCA\u65AD","tab.settings":"\u504F\u597D\u8BBE\u7F6E","settings.appearance.title":"\u89C6\u89C9\u4E3B\u9898\u4E0E\u52A8\u6548\u8BBE\u7F6E","settings.appearance.theme":"\u754C\u9762\u914D\u8272\u4E3B\u9898","settings.appearance.theme.desc":"5 \u5957\u5149\u5B66\u98CE\u683C\u4E3B\u9898\uFF0C\u652F\u6301\u5373\u65F6\u9884\u89C8\u5207\u6362\u5E76\u540C\u6B65\u81F3\u684C\u9762\u4E3B\u754C\u9762","settings.theme.obsidian":"\u661F\u8680\u66DC\u77F3","settings.theme.crystal":"\u51B0\u5DDD\u7409\u7483","settings.theme.host":"\u8DDF\u968F\u7CFB\u7EDF","settings.i18n.title":"\u754C\u9762\u8BED\u8A00\u4E0E\u5168\u91CF\u7FFB\u8BD1","settings.i18n.enabled":"\u542F\u7528\u5168\u5C40\u6C49\u5316\u4E0E\u591A\u8BED\u8A00\u5207\u6362","settings.i18n.enabled.desc":"\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5B9E\u65F6\u7FFB\u8BD1\uFF0C\u8986\u76D6\u4FA7\u680F\u3001\u7CFB\u7EDF\u8BBE\u7F6E\u4E0E\u4E0B\u62C9\u9009\u62E9\u9879\uFF1B\u5173\u95ED\u540E\u7ACB\u5373\u8FD8\u539F\u539F\u7248\u754C\u9762","settings.i18n.hostUi":"\u7FFB\u8BD1 Antigravity \u4E3B\u754C\u9762\u4E0E\u7CFB\u7EDF\u8BBE\u7F6E","settings.i18n.hostUi.desc":"\u5168\u9762\u7FFB\u8BD1\u83DC\u5355\u3001\u7CFB\u7EDF\u8BBE\u7F6E\u3001\u4E0B\u62C9\u9009\u62E9\u9879\u3001\u5360\u4F4D\u63D0\u793A\u4E0E\u6C14\u6CE1\uFF0C\u4E25\u683C\u8DF3\u8FC7\u4EE3\u7801\u533A\u4E0E\u804A\u5929\u6B63\u6587","settings.i18n.pluginUi":"\u540C\u6B65\u5207\u6362\u63D2\u4EF6\u5DE5\u4F5C\u53F0\u8BED\u8A00","settings.i18n.pluginUi.desc":"\u8BA9 Agy Prism Suite \u770B\u677F\u5BFC\u822A\u4E0E\u8BBE\u7F6E\u9762\u677F\u540C\u6B65\u5207\u6362\u4E3A\u6240\u9009\u8BED\u8A00","settings.i18n.lang":"\u5F53\u524D\u754C\u9762\u8BED\u8A00","settings.i18n.lang.desc":"\u652F\u6301\u7B80\u4F53\u4E2D\u6587\u3001\u7E41\u4F53\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u5E76\u81EA\u52A8\u8BC6\u522B\u672C\u5730\u6269\u5C55\u8BED\u8A00\u5305","settings.i18n.future":"\u9884\u7559\u5176\u4ED6\u8BED\u8A00\u6269\u5C55\u5165\u53E3\u4E0E\u81EA\u5B9A\u4E49\u8BED\u8A00\u5305","settings.i18n.exportBtn":"\u5BFC\u51FA\u81EA\u5B9A\u4E49\u8BED\u8A00\u5305\u6A21\u677F","settings.layer1.title":"\u6838\u5FC3\u76D1\u63A7\u4E0E\u6570\u636E\u6A21\u5757","settings.autoTitle.title":"\u4F1A\u8BDD\u81EA\u52A8\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7EA7 / \u81EA\u5B9A\u4E49\u89C4\u5219\uFF09","settings.fastSuite.title":"agy-fast \u4EE3\u7801\u52A0\u901F\u5F15\u64CE\u4E0E\u7248\u672C\u540C\u6B65","settings.layer2.title":"\u684C\u9762\u4F53\u9A8C\u589E\u5F3A\u4E0E\u5BA0\u7269\u4F34\u4FA3"}};var wt={code:"zh-TW",name:"Traditional Chinese",nativeName:"\u7E41\u9AD4\u4E2D\u6587",direction:"ltr",builtin:!0,exact:{...Nt,Overview:"\u7E3D\u89BD",Projects:"\u5C08\u6848",Project:"\u5C08\u6848",Workspace:"\u5DE5\u4F5C\u5340",Workspaces:"\u5DE5\u4F5C\u5340",Inbox:"\u6536\u4EF6\u5323",Automations:"\u81EA\u52D5\u5316",Customizations:"\u81EA\u8A02\u9805\u76EE",Plugins:"\u5916\u639B\u7A0B\u5F0F",Plugin:"\u5916\u639B\u7A0B\u5F0F",Marketplace:"\u5916\u639B\u5E02\u96C6",Installed:"\u5DF2\u5B89\u88DD",Browse:"\u700F\u89BD",Skills:"\u6280\u80FD",Rules:"\u898F\u5247",Hooks:"\u639B\u9264",Workflows:"\u5DE5\u4F5C\u6D41\u7A0B","MCP Servers":"MCP \u670D\u52D9",Settings:"\u8A2D\u5B9A",Preferences:"\u504F\u597D\u8A2D\u5B9A",Account:"\u5E33\u6236","Sign in":"\u767B\u5165","Sign out":"\u767B\u51FA",Help:"\u8AAA\u660E",Documentation:"\u6587\u4EF6",Feedback:"\u610F\u898B\u56DE\u994B",Changelog:"\u66F4\u65B0\u65E5\u8A8C",About:"\u95DC\u65BC","New Conversation":"\u65B0\u589E\u5C0D\u8A71","New conversation":"\u65B0\u589E\u5C0D\u8A71","New Chat":"\u65B0\u589E\u5C0D\u8A71","New Conversation in Project":"\u5728\u5C08\u6848\u4E2D\u65B0\u589E\u5C0D\u8A71","New tab":"\u65B0\u5206\u9801","New Tab":"\u65B0\u5206\u9801","Create New Project":"\u5EFA\u7ACB\u65B0\u5C08\u6848","Open Project":"\u958B\u555F\u5C08\u6848","Open Folder":"\u958B\u555F\u8CC7\u6599\u593E",Recent:"\u6700\u8FD1\u4F7F\u7528",Pinned:"\u5DF2\u91D8\u9078",Starred:"\u5DF2\u52A0\u661F\u865F",Archived:"\u5DF2\u5C01\u5B58","All conversations":"\u6240\u6709\u5C0D\u8A71","Search Conversations":"\u641C\u5C0B\u5C0D\u8A71","Search conversations":"\u641C\u5C0B\u5C0D\u8A71","Search conversations...":"\u641C\u5C0B\u5C0D\u8A71\u2026","No conversations yet":"\u5C1A\u7121\u5C0D\u8A71\u7D00\u9304","No results found":"\u627E\u4E0D\u5230\u7B26\u5408\u7684\u7D50\u679C","Conversation Log":"\u5C0D\u8A71\u8A18\u9304","Conversation turns":"\u5C0D\u8A71\u8F2A\u6B21","Load older messages":"\u8F09\u5165\u8F03\u820A\u8A0A\u606F","Scroll to Bottom":"\u6372\u52D5\u81F3\u5E95\u90E8","Pin conversation":"\u91D8\u9078\u5C0D\u8A71","Unpin conversation":"\u53D6\u6D88\u91D8\u9078","Star conversation":"\u52A0\u4E0A\u661F\u865F","Unstar conversation":"\u53D6\u6D88\u661F\u865F","Archive conversation":"\u5C01\u5B58\u5C0D\u8A71","Unarchive conversation":"\u53D6\u6D88\u5C01\u5B58","Delete conversation":"\u522A\u9664\u5C0D\u8A71","Rename conversation":"\u91CD\u65B0\u547D\u540D\u5C0D\u8A71","Duplicate conversation":"\u8907\u88FD\u5C0D\u8A71","Project options":"\u5C08\u6848\u9078\u9805","Customize Sections":"\u81EA\u8A02\u5206\u5340","Display Options":"\u986F\u793A\u9078\u9805","Show or Hide Plugins":"\u986F\u793A\u6216\u96B1\u85CF\u5916\u639B","Toggle Sidebar":"\u5207\u63DB\u5074\u908A\u6B04","Toggle sidebar":"\u5207\u63DB\u5074\u908A\u6B04","Toggle Side Panel":"\u5207\u63DB\u53F3\u5074\u9762\u677F","Toggle Overview Panel":"\u5207\u63DB\u7E3D\u89BD\u9762\u677F","Go Back":"\u8FD4\u56DE","Go Forward":"\u524D\u9032",Files:"\u6A94\u6848",Changes:"\u8B8A\u66F4",Terminal:"\u7D42\u7AEF\u6A5F",Search:"\u641C\u5C0B",Review:"\u6AA2\u95B1",Diff:"\u5DEE\u7570\u6BD4\u8F03","View Diff":"\u6AA2\u8996\u5DEE\u7570",History:"\u6B77\u53F2\u7D00\u9304","Background Tasks":"\u80CC\u666F\u5DE5\u4F5C",Subagents:"\u5B50\u4EE3\u7406",Artifacts:"\u7522\u51FA\u7269",Plan:"\u8A08\u756B",Planning:"\u898F\u5283\u6A21\u5F0F",Fast:"\u6975\u901F\u6A21\u5F0F",Turbo:"\u52A0\u901F\u6A21\u5F0F",Auto:"\u81EA\u52D5\u6A21\u5F0F",Ask:"\u8A62\u554F\u6A21\u5F0F",Agent:"\u4EE3\u7406",Agents:"\u4EE3\u7406",Swarm:"\u8702\u7FA4\u5354\u4F5C",Browser:"\u700F\u89BD\u5668",Editor:"\u7DE8\u8F2F\u5668",Explorer:"\u6A94\u6848\u7E3D\u7BA1",Outline:"\u5927\u7DB1",Timeline:"\u6642\u9593\u8EF8",Problems:"\u554F\u984C",Output:"\u8F38\u51FA",Console:"\u4E3B\u63A7\u53F0",Debug:"\u5075\u932F","You said":"\u4F60\u7684\u63D0\u554F","Agent said":"\u52A9\u624B\u56DE\u8986","Agent working":"\u52A9\u624B\u8655\u7406\u4E2D",Thinking:"\u601D\u8003\u4E2D","Thinking...":"\u6B63\u5728\u601D\u8003\u2026",Working:"\u8655\u7406\u4E2D","Working...":"\u6B63\u5728\u8655\u7406\u2026",Running:"\u57F7\u884C\u4E2D","Running...":"\u6B63\u5728\u57F7\u884C\u2026","In progress":"\u9032\u884C\u4E2D","Not started":"\u5C1A\u672A\u958B\u59CB",Pending:"\u7B49\u5F85\u4E2D",Queued:"\u6392\u968A\u4E2D",Completed:"\u5DF2\u5B8C\u6210",Done:"\u5B8C\u6210",Failed:"\u5931\u6557",Error:"\u932F\u8AA4",Warning:"\u8B66\u544A",Cancelled:"\u5DF2\u53D6\u6D88",Canceled:"\u5DF2\u53D6\u6D88",Paused:"\u5DF2\u66AB\u505C",Waiting:"\u7B49\u5F85\u4E2D",Idle:"\u9592\u7F6E",Ready:"\u5C31\u7DD2",Connected:"\u5DF2\u9023\u7DDA",Disconnected:"\u5DF2\u4E2D\u65B7\u9023\u7DDA","Loading...":"\u8F09\u5165\u4E2D\u2026","Saving...":"\u5132\u5B58\u4E2D\u2026","Ask anything":"\u8F38\u5165\u4EFB\u4F55\u554F\u984C","Ask anything...":"\u8F38\u5165\u4EFB\u4F55\u554F\u984C\u2026","Ask a follow-up...":"\u7E7C\u7E8C\u8FFD\u554F\u2026","Type a message...":"\u8F38\u5165\u8A0A\u606F\u2026","Message Antigravity...":"\u50B3\u9001\u8A0A\u606F\u7D66 Antigravity\u2026","Add context":"\u52A0\u5165\u4E0A\u4E0B\u6587","Attach file":"\u9644\u52A0\u6A94\u6848","Upload image":"\u4E0A\u50B3\u5716\u7247","Record voice memo":"\u9304\u88FD\u8A9E\u97F3\u5099\u5FD8","Start Voice mode":"\u555F\u52D5\u8A9E\u97F3\u6A21\u5F0F",Send:"\u50B3\u9001",Stop:"\u505C\u6B62","Stop execution":"\u505C\u6B62\u57F7\u884C",Cancel:"\u53D6\u6D88","Cancel (\u2303C)":"\u53D6\u6D88 (\u2303C)",Confirm:"\u78BA\u8A8D",Continue:"\u7E7C\u7E8C",Proceed:"\u7E7C\u7E8C\u57F7\u884C",Submit:"\u9001\u51FA",Save:"\u5132\u5B58",Apply:"\u5957\u7528",Reset:"\u91CD\u8A2D",Restore:"\u9084\u539F",Clear:"\u6E05\u9664",Close:"\u95DC\u9589",Open:"\u958B\u555F",Edit:"\u7DE8\u8F2F",Delete:"\u522A\u9664",Remove:"\u79FB\u9664",Add:"\u65B0\u589E",Create:"\u5EFA\u7ACB",Update:"\u66F4\u65B0",Refresh:"\u91CD\u65B0\u6574\u7406",Reload:"\u91CD\u65B0\u8F09\u5165",Retry:"\u91CD\u8A66",Copy:"\u8907\u88FD",Copied:"\u5DF2\u8907\u88FD",Paste:"\u8CBC\u4E0A",Download:"\u4E0B\u8F09",Export:"\u532F\u51FA",Import:"\u532F\u5165",Share:"\u5206\u4EAB",Enable:"\u555F\u7528",Disable:"\u505C\u7528",Enabled:"\u5DF2\u555F\u7528",Disabled:"\u5DF2\u505C\u7528",Install:"\u5B89\u88DD",Uninstall:"\u89E3\u9664\u5B89\u88DD",Accept:"\u63A5\u53D7","Accept all":"\u5168\u90E8\u63A5\u53D7","Accept All":"\u5168\u90E8\u63A5\u53D7",Reject:"\u62D2\u7D55","Reject all":"\u5168\u90E8\u62D2\u7D55","Reject All":"\u5168\u90E8\u62D2\u7D55",Allow:"\u5141\u8A31","Always allow":"\u4E00\u5F8B\u5141\u8A31",Deny:"\u62D2\u7D55",Approve:"\u6838\u51C6",Dismiss:"\u7565\u904E",Skip:"\u7565\u904E",Undo:"\u5FA9\u539F","Undo to this point":"\u5FA9\u539F\u81F3\u6B64\u6B65\u9A5F",Redo:"\u91CD\u505A",Expand:"\u5C55\u958B",Collapse:"\u647A\u758A","Show more":"\u986F\u793A\u66F4\u591A","Show less":"\u986F\u793A\u8F03\u5C11","See all":"\u6AA2\u8996\u5168\u90E8","More actions":"\u66F4\u591A\u52D5\u4F5C","More options":"\u66F4\u591A\u9078\u9805","Good response":"\u512A\u8CEA\u56DE\u8986","Bad response":"\u4E0D\u4F73\u56DE\u8986","Fold code block":"\u647A\u758A\u7A0B\u5F0F\u78BC\u5340\u584A","Unfold code block":"\u5C55\u958B\u7A0B\u5F0F\u78BC\u5340\u584A","Add inline comment":"\u65B0\u589E\u884C\u5167\u8A3B\u89E3",Ran:"\u5DF2\u57F7\u884C",Read:"\u5DF2\u8B80\u53D6",Edited:"\u5DF2\u7DE8\u8F2F",Created:"\u5DF2\u5EFA\u7ACB",Deleted:"\u5DF2\u522A\u9664",Searched:"\u5DF2\u641C\u5C0B",Model:"\u6A21\u578B",Models:"\u6A21\u578B","Select model":"\u9078\u64C7\u6A21\u578B",Reasoning:"\u63A8\u7406",Effort:"\u601D\u8003\u5F37\u5EA6",Low:"\u4F4E",Medium:"\u4E2D",High:"\u9AD8","Extra High":"\u6975\u9AD8",Theme:"\u4F48\u666F\u4E3B\u984C",Appearance:"\u5916\u89C0",Light:"\u6DFA\u8272",Dark:"\u6DF1\u8272",System:"\u8DDF\u96A8\u7CFB\u7D71",General:"\u4E00\u822C",Permissions:"\u6B0A\u9650",Security:"\u5B89\u5168\u6027",Privacy:"\u96B1\u79C1\u6B0A",Notifications:"\u901A\u77E5",Shortcuts:"\u5FEB\u6377\u9375","Keyboard Shortcuts":"\u9375\u76E4\u5FEB\u6377\u9375",Language:"\u8A9E\u8A00",Advanced:"\u9032\u968E",Experimental:"\u5BE6\u9A57\u6027\u529F\u80FD","CLI Project":"CLI \u5C08\u6848",Local:"\u672C\u6A5F",Remote:"\u9060\u7AEF",Default:"\u9810\u8A2D",Custom:"\u81EA\u8A02",None:"\u7121",On:"\u958B",Off:"\u95DC",Yes:"\u662F",No:"\u5426",OK:"\u78BA\u5B9A",Analyzed:"\u5DF2\u5206\u6790",Executed:"\u5DF2\u57F7\u884C",Sidebar:"\u5074\u908A\u6B04",Breadcrumb:"\u9EB5\u5305\u5C51\u5C0E\u89BD","Response actions":"\u56DE\u8986\u64CD\u4F5C","File Viewer":"\u6A94\u6848\u6AA2\u8996\u5668","File Viewer header":"\u6A94\u6848\u6AA2\u8996\u5668\u9802\u6B04","File path breadcrumbs":"\u6A94\u6848\u8DEF\u5F91\u5C0E\u89BD"},patterns:[{pattern:"^See all \\((\\d+)\\)$",replace:"\u6AA2\u8996\u5168\u90E8 ($1)"},{pattern:"^(\\d+) files? changed$",replace:"\u5DF2\u8B8A\u66F4 $1 \u500B\u6A94\u6848"},{pattern:"^Worked for (.+)$",replace:"\u5DF2\u8017\u6642 $1"},{pattern:"^Thought for (.+)$",replace:"\u5DF2\u601D\u8003 $1"},{pattern:"^Turn (\\d+) of (\\d+)$",replace:"\u7B2C $1 / $2 \u8F2A"},{pattern:"^Plan, (\\d+) of (\\d+) steps done$",replace:"\u8A08\u756B\u9032\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65"},{pattern:"^(\\d+)/(\\d+) steps\\. Show plan$",replace:"$1/$2 \u6B65 \xB7 \u6AA2\u8996\u8A08\u756B"},{pattern:"^(\\d+)/(\\d+) steps$",replace:"\u9032\u5EA6 $1/$2 \u6B65"},{pattern:"^(\\d+) lines? added, (\\d+) lines? removed$",replace:"\u65B0\u589E $1 \u884C\uFF0C\u79FB\u9664 $2 \u884C"},{pattern:"^Load older messages, showing (\\d+) of (\\d+)$",replace:"\u8F09\u5165\u8F03\u820A\u8A0A\u606F\uFF08\u76EE\u524D\u986F\u793A $1 / $2\uFF09"},{pattern:"^Fold lines (\\d+)-(\\d+)$",replace:"\u647A\u758A\u7B2C $1-$2 \u884C"},{pattern:"^Unfold lines (\\d+)-(\\d+)$",replace:"\u5C55\u958B\u7B2C $1-$2 \u884C"},{pattern:"^Close (.+)$",replace:"\u95DC\u9589 $1"},{pattern:"^Project: (.+)$",replace:"\u5C08\u6848\uFF1A$1"},{pattern:"^Conversation: (.+)$",replace:"\u5C0D\u8A71\uFF1A$1"},{pattern:"^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$",replace:"\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1\uFF08\u5957\u7528\u65BC /btw \u8207\u4E0B\u4E00\u8F2A\u8A0A\u606F\uFF09"},{pattern:"^Select model, current: (.+)$",replace:"\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1"},{pattern:"^(\\d+)s ago$",replace:"$1 \u79D2\u524D"},{pattern:"^(\\d+)m ago$",replace:"$1 \u5206\u9418\u524D"},{pattern:"^(\\d+)h ago$",replace:"$1 \u5C0F\u6642\u524D"},{pattern:"^(\\d+)d ago$",replace:"$1 \u5929\u524D"},{pattern:"^Just now$",flags:"i",replace:"\u525B\u525B"},{pattern:"^(\\d+) results?$",replace:"$1 \u7B46\u7D50\u679C"},{pattern:"^(\\d+) items?$",replace:"$1 \u500B\u9805\u76EE"},{pattern:"^(\\d+) errors?$",replace:"$1 \u500B\u932F\u8AA4"},{pattern:"^(\\d+) warnings?$",replace:"$1 \u500B\u8B66\u544A"},...qt],pluginUi:{"brand.subtitle":"\u5168\u57DF\u6D1E\u5BDF\u8207\u5149\u5B78\u7A1C\u93E1\u5DE5\u4F5C\u53F0 \xB7 \u66F4\u65B0\u65BC {time}","topbar.theme":"\u4E3B\u984C: {theme}","topbar.refresh":"\u91CD\u65B0\u6574\u7406","topbar.refreshing":"\u66F4\u65B0\u4E2D...","tab.overview":"\u5168\u57DF\u7E3D\u89BD","tab.monitor":"\u5074\u908A\u5DE5\u4F5C\u8259","tab.quota":"\u6A21\u578B\u8207\u984D\u5EA6","tab.analytics":"\u5168\u57DF\u7E3D\u89BD","tab.search":"\u5C0D\u8A71\u4E2D\u5FC3","tab.hooks":"\u57F7\u884C\u8A3A\u65B7","tab.settings":"\u504F\u597D\u8A2D\u5B9A","settings.appearance.title":"\u8996\u89BA\u4E3B\u984C\u8207\u52D5\u6548\u8A2D\u5B9A","settings.appearance.theme":"\u4ECB\u9762\u914D\u8272\u4E3B\u984C","settings.appearance.theme.desc":"5 \u5957\u5149\u5B78\u98A8\u683C\u4E3B\u984C\uFF0C\u652F\u63F4\u5373\u6642\u9810\u89BD\u5207\u63DB\u4E26\u540C\u6B65\u81F3\u684C\u9762\u4E3B\u4ECB\u9762","settings.theme.obsidian":"\u661F\u8755\u66DC\u77F3","settings.theme.crystal":"\u51B0\u5DDD\u7409\u7483","settings.theme.host":"\u8DDF\u96A8\u7CFB\u7D71","settings.i18n.title":"\u4ECB\u9762\u8A9E\u8A00\u8207\u5168\u91CF\u7FFB\u8B6F","settings.i18n.enabled":"\u555F\u7528\u5168\u57DF\u6F22\u5316\u8207\u591A\u8A9E\u8A00\u5207\u63DB","settings.i18n.enabled.desc":"\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5373\u6642\u7FFB\u8B6F\uFF0C\u6DB5\u84CB\u5074\u6B04\u3001\u7CFB\u7D71\u8A2D\u5B9A\u8207\u4E0B\u62C9\u9078\u9805\uFF1B\u95DC\u9589\u5F8C\u7ACB\u5373\u9084\u539F\u539F\u7248\u4ECB\u9762","settings.i18n.hostUi":"\u7FFB\u8B6F Antigravity \u4E3B\u4ECB\u9762\u8207\u7CFB\u7D71\u8A2D\u5B9A","settings.i18n.hostUi.desc":"\u5168\u9762\u7FFB\u8B6F\u9078\u55AE\u3001\u7CFB\u7D71\u8A2D\u5B9A\u3001\u4E0B\u62C9\u9078\u9805\u3001\u9810\u7559\u6587\u5B57\u8207\u6C23\u6CE1\uFF0C\u56B4\u683C\u8DF3\u904E\u7A0B\u5F0F\u78BC\u8207\u5C0D\u8A71\u6B63\u6587","settings.i18n.pluginUi":"\u540C\u6B65\u5207\u63DB\u5916\u639B\u5DE5\u4F5C\u53F0\u8A9E\u8A00","settings.i18n.pluginUi.desc":"\u8B93 Agy Prism Suite \u770B\u677F\u5206\u9801\u8207\u8A2D\u5B9A\u9762\u677F\u540C\u6B65\u5207\u63DB\u70BA\u6240\u9078\u8A9E\u8A00","settings.i18n.lang":"\u76EE\u524D\u4ECB\u9762\u8A9E\u8A00","settings.i18n.lang.desc":"\u652F\u63F4\u7C21\u9AD4\u4E2D\u6587\u3001\u7E41\u9AD4\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u4E26\u81EA\u52D5\u5075\u6E2C\u672C\u6A5F\u64F4\u5145\u8A9E\u8A00\u5305","settings.i18n.future":"\u9810\u7559\u5176\u4ED6\u8A9E\u8A00\u64F4\u5145\u5165\u53E3\u8207\u81EA\u8A02\u8A9E\u8A00\u5305","settings.i18n.exportBtn":"\u532F\u51FA\u81EA\u8A02\u8A9E\u8A00\u5305\u7BC4\u672C","settings.layer1.title":"\u6838\u5FC3\u76E3\u63A7\u8207\u8CC7\u6599\u6A21\u7D44","settings.autoTitle.title":"\u5C0D\u8A71\u81EA\u52D5\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7D1A / \u81EA\u8A02\u898F\u5247\uFF09","settings.fastSuite.title":"agy-fast \u7A0B\u5F0F\u78BC\u52A0\u901F\u5F15\u64CE\u8207\u7248\u672C\u540C\u6B65","settings.layer2.title":"\u684C\u9762\u9AD4\u9A57\u589E\u5F37\u8207\u5BF5\u7269\u4F34\u4FB6"}};var ko=[yt,wt,xt];var Dt=new Map(ko.map(s=>[s.code,s])),Gt=new WeakMap;function Ut(s){!s||typeof s.code!="string"||!s.code.trim()||Dt.set(s.code.trim(),{...s,code:s.code.trim()})}function Wt(s){let e=(s||"").trim(),o=Dt.get(e);if(o)return o;let n=e.toLowerCase();return n.startsWith("zh-tw")||n.startsWith("zh-hk")||n.startsWith("zh-mo")||n.includes("hant")?wt:n.startsWith("zh")?yt:xt}function $o(s){let e=Gt.get(s);if(e)return e;let o=[];for(let n of s.patterns||[])try{o.push({rx:new RegExp(n.pattern,n.flags||""),replace:n.replace})}catch{}return Gt.set(s,o),o}function kt(s,e){if(!e||!s)return s;let o=e.exact,n=o&&Object.keys(o).length>0,t=$o(e);if(!n&&t.length===0)return s;let a=s.trim();if(!a||a.length>240)return s;if(n&&Object.prototype.hasOwnProperty.call(o,a)){let i=o[a];return i&&i!==a?s.replace(a,i):s}for(let{rx:i,replace:r}of t)if(i.test(a)){let l=a.replace(i,r);if(l&&l!==a)return s.replace(a,l)}return s}var Vt=["aria-label","title","placeholder","data-placeholder","aria-placeholder","data-tooltip","aria-valuetext"],jt="data-agy-prism-model-trigger",So=["script","style","noscript","template","svg","canvas","pre","code","kbd","samp","var","textarea",'[contenteditable="true"]','[contenteditable=""]',"[data-lexical-editor]",".monaco-editor",".xterm",".cm-editor",".ProseMirror",".prose",".markdown",".markdown-body",'[data-testid*="markdown"]','[data-testid*="message-content"]','[data-testid*="code-block"]',"[data-agy-prism-inline-monitor]","#agy-prism-l2-popover-host","#agy-prism-l2-mlab-host","#agy-prism-l2-hold-host","#agy-prism-l2-ctxmenu-host","#agy-prism-l2-mascot-host"].join(","),$t=["script","style","noscript","template","svg","canvas","pre","code",".monaco-editor",".xterm",".cm-editor","[data-agy-prism-inline-monitor]","#agy-prism-l2-popover-host","#agy-prism-l2-mlab-host","#agy-prism-l2-hold-host","#agy-prism-l2-ctxmenu-host","#agy-prism-l2-mascot-host"].join(",");function Mo(s){if(!s)return!1;let e=!!(s.exact&&Object.keys(s.exact).length>0),o=Array.isArray(s.patterns)&&s.patterns.length>0;return e||o}var Je=class{activePack=null;observer=null;flushTimer=null;pendingRoots=new Set;mutating=!1;origTexts=new WeakMap;lastAppliedTexts=new WeakMap;touchedTexts=new Set;origAttrs=new WeakMap;lastAppliedAttrs=new WeakMap;touchedElements=new Set;preservedTriggers=new Set;apply(e){if(this.clearFlushTimer(),this.pendingRoots.clear(),!Mo(e)){this.stopObserver(),this.activePack=null,this.restoreAll();return}this.activePack=e,this.withMutationGuard(()=>{this.retranslateTrackedNodes(),document.body&&this.scanSubtree(document.body),this.pruneDisconnected()}),this.ensureObserver()}destroy(){this.apply(null)}getStats(){return this.pruneDisconnected(),{activeLocale:this.activePack?.code??null,translatedTextCount:this.touchedTexts.size,translatedElementCount:this.touchedElements.size}}withMutationGuard(e){this.mutating=!0;try{e()}finally{this.mutating=!1}}clearFlushTimer(){this.flushTimer!==null&&(window.clearTimeout(this.flushTimer),this.flushTimer=null)}stopObserver(){this.observer&&(this.observer.disconnect(),this.observer=null)}ensureObserver(){this.observer||!document.body||(this.observer=new MutationObserver(e=>{if(!(this.mutating||!this.activePack)){for(let o of e)if(o.type==="childList")for(let n of o.addedNodes)(n.nodeType===Node.ELEMENT_NODE||n.nodeType===Node.TEXT_NODE)&&this.pendingRoots.add(n);else(o.type==="characterData"||o.type==="attributes")&&o.target&&this.pendingRoots.add(o.target);this.pendingRoots.size>0&&this.scheduleFlush()}}),this.observer.observe(document.body,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:[...Vt]}))}scheduleFlush(){this.flushTimer===null&&(this.flushTimer=window.setTimeout(()=>{if(this.flushTimer=null,!this.activePack||this.pendingRoots.size===0){this.pendingRoots.clear();return}let e=[...this.pendingRoots];this.pendingRoots.clear(),this.withMutationGuard(()=>{for(let o of e)o.isConnected&&(o.nodeType===Node.TEXT_NODE?this.processTextNode(o):o.nodeType===Node.ELEMENT_NODE&&this.scanSubtree(o));this.pruneDisconnected()})},24))}retranslateTrackedNodes(){for(let e of[...this.touchedTexts]){if(!e.isConnected){this.touchedTexts.delete(e);continue}this.processTextNode(e)}for(let e of[...this.touchedElements]){if(!e.isConnected){this.touchedElements.delete(e);continue}this.processElementAttributes(e)}}scanSubtree(e){if(e.closest($t))return;this.processElementAttributes(e);let o=document.createTreeWalker(e,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:t=>t.nodeType===Node.ELEMENT_NODE&&t.matches($t)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}),n=o.nextNode();for(;n;)n.nodeType===Node.TEXT_NODE?this.processTextNode(n):n.nodeType===Node.ELEMENT_NODE&&this.processElementAttributes(n),n=o.nextNode()}processTextNode(e){let o=this.activePack;if(!o)return;let n=e.parentElement;if(!n||n.closest(So))return;let t=e.nodeValue??"",a=t.trim();if(!a||a.length>240)return;let i=this.lastAppliedTexts.get(e),r;this.origTexts.has(e)&&i===t?r=this.origTexts.get(e):(r=t,this.origTexts.set(e,r));let l=kt(r,o);l!==t&&(e.nodeValue=l),l!==r?(this.lastAppliedTexts.set(e,l),this.touchedTexts.add(e)):(this.lastAppliedTexts.delete(e),this.touchedTexts.delete(e))}processElementAttributes(e){let o=this.activePack;if(!o||e.closest($t))return;let n=!1,t=this.origAttrs.get(e),a=this.lastAppliedAttrs.get(e);for(let i of Vt){if(!e.hasAttribute(i))continue;let r=e.getAttribute(i)??"",l=r.trim();if(!l||l.length>240)continue;let c=a?.get(i),d;t?.has(i)&&c===r?d=t.get(i):(d=r,t||(t=new Map,this.origAttrs.set(e,t)),t.set(i,d));let p=kt(d,o);p!==r&&(i==="aria-label"&&d.startsWith("Select model")&&!e.hasAttribute("data-testid")&&(e.setAttribute(jt,"1"),this.preservedTriggers.add(e)),e.setAttribute(i,p)),p!==d?(a||(a=new Map,this.lastAppliedAttrs.set(e,a)),a.set(i,p),n=!0):a&&a.delete(i)}n||a&&a.size>0?this.touchedElements.add(e):this.touchedElements.delete(e)}restoreAll(){this.withMutationGuard(()=>{for(let e of this.touchedTexts){if(!e.isConnected)continue;let o=this.origTexts.get(e),n=this.lastAppliedTexts.get(e);o!==void 0&&n!==void 0&&e.nodeValue===n&&(e.nodeValue=o),this.lastAppliedTexts.delete(e)}this.touchedTexts.clear();for(let e of this.touchedElements){if(!e.isConnected)continue;let o=this.origAttrs.get(e),n=this.lastAppliedAttrs.get(e);if(o&&n){for(let[t,a]of n.entries()){let i=o.get(t);i!==void 0&&e.getAttribute(t)===a&&e.setAttribute(t,i)}n.clear()}}this.touchedElements.clear();for(let e of this.preservedTriggers)e.isConnected&&e.removeAttribute(jt);this.preservedTriggers.clear()})}pruneDisconnected(){for(let e of this.touchedTexts)e.isConnected||this.touchedTexts.delete(e);for(let e of this.touchedElements)e.isConnected||this.touchedElements.delete(e);for(let e of this.preservedTriggers)e.isConnected||this.preservedTriggers.delete(e)}};var St=["prism-sprite","quantum-fox","astro-owl","crystal-slime"],Yt="agy-prism-l2-mascot-host";function Le(s,e,o){return Math.max(e,Math.min(o,s))}function To(s){let e=St.indexOf(s);return St[(e+1)%St.length]}var et=class{host=null;canvas=null;ctx=null;rafId=null;destroyed=!1;opts;mood="idle";moodNote="";actors=[];sparks=[];lastInteractAt=Date.now();hovering=!1;pointerX=228*.5;pointerY=52*.5;draggingActor=null;dragStartX=0;dragMoved=!1;celebrateUntil=0;anchorRect=null;constructor(e){this.opts={...e},this.initActors(),this.mount(),document.addEventListener("visibilitychange",this.onVisibility),this.opts.animated?this.wake():this.render()}initActors(){let e=(o,n,t)=>({species:o,x:n,y:44,vx:0,vy:0,dir:1,phase:Math.random()*Math.PI*2,blinkTimer:2+Math.random()*3,pokeCount:0,sulkUntil:0,happyUntil:0,dragging:!1,bubbleText:"",bubbleUntil:0,scale:t});this.actors=[e(this.opts.species,this.opts.duo?148:172,1)],this.opts.duo&&this.actors.push(e(To(this.opts.species),86,.84))}mount(){document.getElementById(Yt)?.remove();let e=document.createElement("div");e.id=Yt,e.style.cssText="position:fixed;z-index:2147482600;pointer-events:none;width:228px;height:52px;transition:opacity 180ms ease;";let o=e.attachShadow({mode:"open"});o.innerHTML=`
      <style>
        :host { display:block; user-select:none; }
        canvas {
          width: 228px;
          height: 52px;
          display: block;
          pointer-events: auto;
          cursor: grab;
          background: transparent;
        }
        canvas:active { cursor: grabbing; }
      </style>
      <canvas width="456" height="104" title="\u5DE6\u952E\u6233\u4E00\u6233\u4E92\u52A8 \xB7 \u53F3\u952E\u6295\u5582\u6D88\u6C14 \xB7 \u6309\u4F4F\u53EF\u62D6\u62FD\u629B\u8D77"></canvas>
    `,document.body.appendChild(e),this.host=e,this.canvas=o.querySelector("canvas"),this.ctx=this.canvas?.getContext("2d")??null,this.canvas&&(this.canvas.addEventListener("pointerenter",this.onEnter),this.canvas.addEventListener("pointermove",this.onMove),this.canvas.addEventListener("pointerleave",this.onLeave),this.canvas.addEventListener("pointerdown",this.onDown),this.canvas.addEventListener("contextmenu",this.onContextMenu),window.addEventListener("pointerup",this.onUp))}syncAnchor(e){if(!this.host)return;if(!e||!e.isConnected){this.host.style.opacity="0",this.host.style.pointerEvents="none";return}let o=e.getBoundingClientRect();if(o.width<160||o.height<24){this.host.style.opacity="0";return}this.anchorRect=o;let n=Le(o.right-228-18,12,window.innerWidth-228-12),t=Math.max(6,o.top-52+8);this.host.style.left=`${Math.round(n)}px`,this.host.style.top=`${Math.round(t)}px`,this.host.style.opacity="1"}setMood(e,o=""){let n=this.mood;if(this.mood=e,this.moodNote=o,e==="celebrate"&&n!=="celebrate"){this.celebrateUntil=Date.now()+3600,this.lastInteractAt=Date.now();for(let t of this.actors)t.vy=-130,t.happyUntil=Date.now()+3200,t.bubbleText=o||"\u5B8C\u6210\u5566 \u2726",t.bubbleUntil=Date.now()+2800,this.emitSparks(t.x,t.y-20,7,"star");this.wake()}else if(e==="low_quota"&&n!=="low_quota"){let t=this.actors[0];t&&(t.bubbleText=o||"\u26A1 \u989D\u5EA6\u504F\u4F4E",t.bubbleUntil=Date.now()+4200),this.wake()}else e==="working"&&(this.lastInteractAt=Date.now(),this.wake())}updateOptions(e){let o=e.species&&e.species!==this.opts.species||typeof e.duo=="boolean"&&e.duo!==this.opts.duo;this.opts={...this.opts,...e},o&&this.initActors(),this.opts.animated?this.wake():(this.stop(),this.render())}destroy(){this.destroyed=!0,this.stop(),document.removeEventListener("visibilitychange",this.onVisibility),window.removeEventListener("pointerup",this.onUp),this.canvas&&(this.canvas.removeEventListener("pointerenter",this.onEnter),this.canvas.removeEventListener("pointermove",this.onMove),this.canvas.removeEventListener("pointerleave",this.onLeave),this.canvas.removeEventListener("pointerdown",this.onDown),this.canvas.removeEventListener("contextmenu",this.onContextMenu)),this.host?.remove(),this.host=null,this.canvas=null,this.ctx=null}onVisibility=()=>{document.hidden?this.stop():this.opts.animated&&!this.destroyed&&this.wake()};hitActor(e,o){for(let n=this.actors.length-1;n>=0;n--){let t=this.actors[n];if(Math.hypot(e-t.x,o-(t.y-14))<=20*t.scale)return t}return null}toLocal(e){let o=this.canvas?.getBoundingClientRect();return o?{x:e.clientX-o.left,y:e.clientY-o.top}:{x:228/2,y:52/2}}onEnter=()=>{this.hovering=!0,this.lastInteractAt=Date.now(),this.wake()};onLeave=()=>{this.hovering=!1};onMove=e=>{let o=this.toLocal(e);this.pointerX=o.x,this.pointerY=o.y,this.lastInteractAt=Date.now(),this.draggingActor&&(Math.abs(o.x-this.dragStartX)>4&&(this.dragMoved=!0),this.draggingActor.vx=(o.x-this.draggingActor.x)*8,this.draggingActor.x=Le(o.x,22,206),this.draggingActor.y=Le(o.y+10,18,44)),this.wake()};onDown=e=>{if(e.button!==0)return;let o=this.toLocal(e),n=this.hitActor(o.x,o.y)??this.actors[0];n&&(e.stopPropagation(),this.lastInteractAt=Date.now(),this.draggingActor=n,this.dragStartX=o.x,this.dragMoved=!1,n.dragging=!0,this.wake())};onUp=()=>{if(!this.draggingActor)return;let e=this.draggingActor;if(e.dragging=!1,this.draggingActor=null,this.dragMoved)e.vy=-65,this.emitSparks(e.x,e.y-14,3,"star");else if(e.pokeCount++,e.vy=-125,e.pokeCount>=4)e.sulkUntil=Date.now()+7e3,e.bubbleText="\u54FC\uFF01\u53F3\u952E\u6295\u5582\u6211",e.bubbleUntil=Date.now()+3e3;else{e.happyUntil=Date.now()+1800;let o=["\u5728\u5462 \u2726","\u7075\u611F\u6EE1\u6EE1!","\u7EE7\u7EED\u51B2~"];e.bubbleText=o[(e.pokeCount-1)%o.length],e.bubbleUntil=Date.now()+1600,this.emitSparks(e.x,e.y-20,4,"star")}this.wake()};onContextMenu=e=>{e.preventDefault(),e.stopPropagation();let o=this.toLocal(e),n=this.hitActor(o.x,o.y)??this.actors[0];n&&(this.lastInteractAt=Date.now(),n.pokeCount=0,n.sulkUntil=0,n.happyUntil=Date.now()+3400,n.vy=-115,n.bubbleText=Math.random()>.5?"\u2615 \u771F\u9999~":"\u{1F36C} \u5F00\u5FC3!",n.bubbleUntil=Date.now()+2400,this.emitSparks(n.x,n.y-20,6,"heart"),this.wake())};emitSparks(e,o,n,t){let a=t==="heart"?["#fb7185","#f472b6"]:["#38bdf8","#a78bfa","#34d399","#fbbf24"];for(let i=0;i<n&&!(this.sparks.length>=26);i++)this.sparks.push({x:e+(Math.random()-.5)*14,y:o+(Math.random()-.5)*6,vx:(Math.random()-.5)*44,vy:-(24+Math.random()*34),color:a[i%a.length],r:1.8+Math.random()*1.4,life:1,kind:t})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}isSleeping(e){if(this.mood==="working"||this.hovering||this.draggingActor||e<this.celebrateUntil)return!1;let o=new Date(e).getHours(),n=o>=23||o<5?3e4:45e3;return e-this.lastInteractAt>n}wake(){if(this.destroyed||!this.opts.animated||document.hidden||this.rafId!==null)return;let e=performance.now(),o=n=>{if(this.destroyed||!this.opts.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(n-e)/1e3));e=n,this.step(t),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}step(e){let o=Date.now(),n=this.isSleeping(o),t=(()=>{let a=new Date(o).getHours();return a>=23||a<5})();for(let a of this.actors)a.phase+=e*(this.mood==="working"?5.6:n?1.5:3.2),a.blinkTimer-=e,a.blinkTimer<=-.14&&(a.blinkTimer=2.4+Math.random()*3.8),!a.dragging&&((a.y<44||a.vy<0)&&(a.vy+=420*e,a.y+=a.vy*e,a.y>=44&&(a.y=44,Math.abs(a.vy)>55?a.vy=-a.vy*.28:a.vy=0)),n?(a.vx*=Math.pow(.1,e),Math.random()<e*.9&&this.sparks.push({x:a.x+8,y:a.y-20,vx:6,vy:-14,color:this.opts.isDark?"#93c5fd":"#6366f1",r:2.2,life:1,kind:t?"bubble":"zzz"})):this.mood==="working"?a.vx*=Math.pow(.1,e):this.hovering?(a.dir=this.pointerX>=a.x?1:-1,a.vx*=Math.pow(.15,e)):Math.random()<e*.45&&(Math.random()<.42?(a.vx=(Math.random()>.5?1:-1)*(14+Math.random()*14),a.dir=a.vx>=0?1:-1):a.vx=0),a.x+=a.vx*e,a.x<24?(a.x=24,a.vx=Math.abs(a.vx),a.dir=1):a.x>204&&(a.x=204,a.vx=-Math.abs(a.vx),a.dir=-1));if(this.actors.length===2&&!this.actors[0].dragging&&!this.actors[1].dragging){let a=this.actors[1].x-this.actors[0].x;if(Math.abs(a)<34){let i=(34-Math.abs(a))*.5*(a>=0?1:-1);this.actors[0].x=Le(this.actors[0].x-i,24,204),this.actors[1].x=Le(this.actors[1].x+i,24,204)}}for(let a=this.sparks.length-1;a>=0;a--){let i=this.sparks[a];i.x+=i.vx*e,i.y+=i.vy*e,i.kind==="star"&&(i.vy+=60*e),i.life-=e*(i.kind==="zzz"||i.kind==="bubble"?.6:1.45),i.life<=0&&this.sparks.splice(a,1)}}render(){let e=this.ctx;if(!e)return;let o=2;e.setTransform(o,0,0,o,0,0),e.clearRect(0,0,228,52);let n=Date.now(),t=this.isSleeping(n);for(let a of this.actors)this.drawActor(e,a,n,t);for(let a of this.sparks)e.save(),e.globalAlpha=Le(a.life,0,1),e.fillStyle=a.color,a.kind==="zzz"?(e.font="700 8.5px -apple-system, sans-serif",e.fillText("z",a.x,a.y)):a.kind==="bubble"?(e.strokeStyle=a.color,e.lineWidth=1,e.beginPath(),e.arc(a.x,a.y,a.r+.8,0,Math.PI*2),e.stroke()):a.kind==="heart"?(e.font="700 9px -apple-system, sans-serif",e.fillText("\u2665",a.x-3,a.y+3)):(e.beginPath(),e.arc(a.x,a.y,a.r,0,Math.PI*2),e.fill()),e.restore()}drawActor(e,o,n,t){let a=n<o.sulkUntil,i=n<o.happyUntil||n<this.celebrateUntil,r=this.mood==="working",l=o.dragging?Math.sin(o.phase*2)*1.5:t?Math.sin(o.phase)*.6:Math.abs(Math.sin(o.phase))*(r?-3.4:o.vx!==0?-2.4:-1.2);e.save(),e.translate(o.x,o.y+l),e.scale(o.scale,o.scale),e.fillStyle=this.opts.isDark?"rgba(0,0,0,0.34)":"rgba(15,23,42,0.14)",e.beginPath(),e.ellipse(0,2-l*.4,11,2.8,0,0,Math.PI*2),e.fill(),r&&(e.save(),e.strokeStyle="#38bdf8",e.lineWidth=1.4,e.setLineDash([4,3]),e.beginPath(),e.ellipse(0,-24,9,3,o.phase*.35,0,Math.PI*2),e.stroke(),e.restore());let c=o.blinkTimer<=0||t;if(o.species==="prism-sprite"?this.drawPrismSprite(e,o,c,a,i):o.species==="quantum-fox"?this.drawQuantumFox(e,o,c,a,i):o.species==="astro-owl"?this.drawAstroOwl(e,o,c,a,i):this.drawCrystalSlime(e,o,c,a,i),e.restore(),o.bubbleText&&n<o.bubbleUntil){e.save(),e.font='600 9.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';let p=e.measureText(o.bubbleText).width+11,u=16,b=Le(o.x-p/2,4,228-p-4),x=Math.max(2,o.y-42);e.fillStyle=this.opts.isDark?"rgba(17, 22, 34, 0.92)":"rgba(255, 255, 255, 0.95)",e.strokeStyle=this.opts.isDark?"rgba(148, 187, 255, 0.35)":"rgba(15, 23, 42, 0.16)",e.lineWidth=1,e.beginPath(),e.roundRect(b,x,p,u,8),e.fill(),e.stroke(),e.fillStyle=this.opts.isDark?"#e2e8f0":"#0f172a",e.textAlign="center",e.textBaseline="middle",e.fillText(o.bubbleText,b+p/2,x+u/2+.5),e.restore()}}drawEyes(e,o,n,t,a){e.strokeStyle="#0f172a",e.fillStyle="#0f172a",e.lineWidth=1.5,e.lineCap="round";for(let i of[-3.6,3.6])o?(e.beginPath(),e.moveTo(i-2,a),e.lineTo(i+2,a),e.stroke()):t?(e.beginPath(),e.arc(i,a+1,2,Math.PI*1.15,Math.PI*1.85),e.stroke()):(e.beginPath(),e.arc(i,a,1.55,0,Math.PI*2),e.fill(),e.fillStyle="#ffffff",e.beginPath(),e.arc(i+.45,a-.5,.55,0,Math.PI*2),e.fill(),e.fillStyle="#0f172a");n&&(e.fillStyle="rgba(251, 113, 133, 0.55)",e.beginPath(),e.arc(-6.5,a+2.5,2,0,Math.PI*2),e.arc(6.5,a+2.5,2,0,Math.PI*2),e.fill())}drawPrismSprite(e,o,n,t,a){let i=Math.sin(o.phase*2.2)*3;e.fillStyle="rgba(56, 189, 248, 0.55)",e.beginPath(),e.moveTo(-10,-13),e.lineTo(-17,-18+i),e.lineTo(-12,-8),e.closePath(),e.fill(),e.fillStyle="rgba(167, 139, 250, 0.55)",e.beginPath(),e.moveTo(10,-13),e.lineTo(17,-18-i),e.lineTo(12,-8),e.closePath(),e.fill();let r=e.createLinearGradient(-10,-24,10,-2);r.addColorStop(0,"#7dd3fc"),r.addColorStop(.55,"#a78bfa"),r.addColorStop(1,"#34d399"),e.fillStyle=r,e.beginPath(),e.moveTo(0,-25),e.lineTo(11,-12),e.lineTo(7,-2),e.lineTo(-7,-2),e.lineTo(-11,-12),e.closePath(),e.fill(),e.strokeStyle="rgba(255,255,255,0.72)",e.lineWidth=1.1,e.stroke(),this.drawEyes(e,n,t,a,-11)}drawQuantumFox(e,o,n,t,a){let i=Math.sin(o.phase*1.8)*3.5;e.fillStyle="#fb923c",e.beginPath(),e.ellipse(-10*o.dir,-7+i*.4,7,4.2,-.4*o.dir,0,Math.PI*2),e.fill(),e.fillStyle="#fef3c7",e.beginPath(),e.arc(-15*o.dir,-8+i*.5,2.5,0,Math.PI*2),e.fill(),e.fillStyle="#f97316",e.beginPath(),e.roundRect(-9,-15,18,14,7),e.fill(),e.beginPath(),e.moveTo(-8,-14),e.lineTo(-10,-23),e.lineTo(-2,-16),e.moveTo(8,-14),e.lineTo(10,-23),e.lineTo(2,-16),e.fill(),e.fillStyle="#fff7ed",e.beginPath(),e.ellipse(0,-6.5,7,4.6,0,0,Math.PI*2),e.fill(),this.drawEyes(e,n,t,a,-10.5)}drawAstroOwl(e,o,n,t,a){let i=e.createLinearGradient(0,-23,0,-1);i.addColorStop(0,"#6366f1"),i.addColorStop(1,"#312e81"),e.fillStyle=i,e.beginPath(),e.ellipse(0,-11,10.5,11.5,0,0,Math.PI*2),e.fill(),e.beginPath(),e.moveTo(-7,-19),e.lineTo(-10,-24),e.lineTo(-3,-21),e.moveTo(7,-19),e.lineTo(10,-24),e.lineTo(3,-21),e.fill(),e.fillStyle="#e0e7ff",e.beginPath(),e.ellipse(0,-6.5,6.2,5.2,0,0,Math.PI*2),e.fill(),e.fillStyle="#ffffff",e.beginPath(),e.arc(-3.6,-13,3.2,0,Math.PI*2),e.arc(3.6,-13,3.2,0,Math.PI*2),e.fill(),this.drawEyes(e,n,t,a,-13),e.fillStyle="#fbbf24",e.beginPath(),e.moveTo(-1.8,-10.5),e.lineTo(1.8,-10.5),e.lineTo(0,-8.2),e.closePath(),e.fill()}drawCrystalSlime(e,o,n,t,a){let i=Math.sin(o.phase*1.6)*.08;e.save(),e.scale(1+i,1-i);let r=e.createRadialGradient(-3,-15,2,0,-9,13);r.addColorStop(0,"#a5f3fc"),r.addColorStop(.55,"#2dd4bf"),r.addColorStop(1,"#0284c7"),e.fillStyle=r,e.beginPath(),e.moveTo(-11,-3),e.quadraticCurveTo(-12,-16,0,-21),e.quadraticCurveTo(12,-16,11,-3),e.quadraticCurveTo(0,0,-11,-3),e.closePath(),e.fill(),e.fillStyle="rgba(255,255,255,0.68)",e.beginPath(),e.ellipse(-4.5,-14,2.5,1.4,-.5,0,Math.PI*2),e.fill(),this.drawEyes(e,n,t,a,-9.5),e.restore()}};function ot(s){return`<div class="cv-pop-switch">${[{id:"context",label:"\u4E0A\u4E0B\u6587"},{id:"speed",label:"\u901F\u5EA6"},{id:"usage",label:"\u7528\u91CF"},{id:"task",label:"\u4EFB\u52A1"}].map(o=>`<button type="button" class="cv-pop-sw-btn${o.id===s?" is-active":""}" data-pop-switch="${o.id}">${o.label}</button>`).join("")}</div>`}var xe=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function U(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function H(s){let e=Math.abs(s),o=s<0?"-":"";return e>=1e9?`${o}${(e/1e9).toFixed(2)}B`:e>=1e6?`${o}${(e/1e6).toFixed(2)}M`:e>=1e3?`${o}${(e/1e3).toFixed(1)}K`:`${o}${Math.round(e)}`}function ue(s,e=!1){return!Number.isFinite(s)||s<=0?"$0.000":e?s<.001?`$${s.toFixed(4)}`:`$${s.toFixed(3)}`:s<.01?`$${s.toFixed(4)}`:`$${s.toFixed(2)}`}function tt(s){if(!s||s<=0)return"\u2014";if(s<1e3)return`${Math.round(s)}ms`;let e=s/1e3;return e<10?`\u2248${e.toFixed(1)} \u79D2`:`\u2248${Math.round(e)} \u79D2`}function ke(s){return!s||s<=0?"\u2014":s<1e3?`${Math.round(s)}ms`:`${(s/1e3).toFixed(1)}s`}function Ne(s){if(!s||s<=0)return"\u2014";let e=new Date(s),o=new Date,n=String(e.getHours()).padStart(2,"0"),t=String(e.getMinutes()).padStart(2,"0"),a=String(e.getSeconds()).padStart(2,"0");if(e.getFullYear()===o.getFullYear()&&e.getMonth()===o.getMonth()&&e.getDate()===o.getDate())return`${n}:${t}:${a}`;let r=String(e.getMonth()+1).padStart(2,"0"),l=String(e.getDate()).padStart(2,"0");return`${r}-${l} ${n}:${t}`}function Mt(s){return!s||s==="Unknown"?"\u2014":s.replace(/^models\//i,"").trim()}function Co(s){if(s<6e4)return`${Math.max(1,Math.round(s/1e3))}\u79D2`;let e=Math.round(s/6e4);if(e<60)return`${e}\u5206\u949F`;let o=Math.floor(e/60),n=e%60;if(o<24)return n>0?`${o}\u5C0F\u65F6${n}\u5206`:`${o}\u5C0F\u65F6`;let t=Math.floor(o/24),a=o%24;return a>0?`${t}\u5929${a}\u5C0F\u65F6`:`${t}\u5929`}function Eo(s,e){let o=new Date(s),n=new Date(e),t=i=>String(i).padStart(2,"0");return o.getFullYear()===n.getFullYear()&&o.getMonth()===n.getMonth()&&o.getDate()===n.getDate()?`${t(o.getHours())}:${t(o.getMinutes())} ~ ${t(n.getHours())}:${t(n.getMinutes())}`:`${o.getMonth()+1}/${o.getDate()} ${t(o.getHours())}:${t(o.getMinutes())} ~ ${n.getMonth()+1}/${n.getDate()} ${t(n.getHours())}:${t(n.getMinutes())}`}function Po(s,e,o){let n=s?.recentTurns??[];if(n.length===0)return'<div class="cv-empty">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u8F6E\u6B21\u8BB0\u5F55\u540E\u81EA\u52A8\u7ED8\u5236\u8109\u51B2\u8D8B\u52BF</div>';let t=510,a=44,i=4,r=4,l=Math.max(7,Math.min(18,Math.floor((t-i*2-r*(n.length-1))/n.length))),c=n.length*l+(n.length-1)*r,d=Math.max(i,t-i-c),p=n.map(m=>e==="total"?m.usedTokens:Math.abs(m.deltaTokens)),u=Math.max(1,...p),b=n.map((m,$)=>{let v=e==="total"?m.usedTokens:Math.abs(m.deltaTokens),h=Math.max(3.5,Math.round(v/u*(a-10))),f=d+$*(l+r),y=a-3-h,E=e==="delta"&&m.deltaTokens<0,z=$===n.length-1,I=E?"#10b981":z?"#38bdf8":o?"rgba(56, 189, 248, 0.45)":"rgba(14, 165, 233, 0.42)",R=`\u7B2C ${m.idx} \u8F6E \xB7 \u4E0A\u4E0B\u6587 ${H(m.usedTokens)} \xB7 \u53D8\u5316 ${m.deltaTokens>=0?"+":""}${H(m.deltaTokens)}${m.tps?` \xB7 ${m.tps} tok/s`:""}`;return`<rect x="${f.toFixed(1)}" y="${y.toFixed(1)}" width="${l}" height="${h}" rx="2" fill="${I}"><title>${U(R)}</title></rect>`}).join(""),x=n[n.length-1],w=`${x.deltaTokens>=0?"+":""}${H(x.deltaTokens)}`;return`
    <svg class="cv-svg-chart" style="height:44px;" viewBox="0 0 ${t} ${a}" preserveAspectRatio="none">
      <line x1="0" y1="${a-3}" x2="${t}" y2="${a-3}" stroke="${o?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="1" />
      ${b}
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${n.length} \u8F6E\u4E0A\u4E0B\u6587\u8F68\u8FF9</span>
      <span>\u6700\u65B0 #${x.idx}\uFF1A${H(x.usedTokens)}\uFF08\u0394 ${w}\uFF09</span>
    </div>
  `}function Lo(s,e,o){let n=(s?.recentTurns??[]).filter(_=>_.tps!==null&&_.tps>0);if(n.length===0)return'<div class="cv-empty">\u7B49\u5F85\u6D41\u5F0F\u751F\u6210\u5B8C\u6210\u540E\u663E\u793A\u5404\u8F6E\u541E\u5410\u8D8B\u52BF</div>';let t=510,a=78,i=32,r=12,l=11,c=15,d=t-i-r,p=a-l-c,u=n.map(_=>_.tps),b=Math.max(10,...u),x=Math.min(...u),w=Math.round(u.reduce((_,C)=>_+C,0)/u.length),m=Math.max(20,Math.ceil(b*1.14/10)*10),$=o?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",v=o?"#7c8496":"#94a3b8";if(e==="bar"){let C=Math.max(8,Math.min(22,Math.floor((d-4*(n.length-1))/n.length))),O=n.length*C+(n.length-1)*4,L=i+Math.max(0,d-O),Z=n.map((j,te)=>{let ce=Math.max(4,Math.round(j.tps/m*p)),pe=L+te*(C+4),ze=pe+C*.5,Me=l+p-ce,Te=j.tps>=95?"#22c55e":j.tps>=50?"#f59e0b":"#f97316";return`<rect class="cv-speed-hit cv-bar-rect" x="${pe.toFixed(1)}" y="${Me.toFixed(1)}" width="${C}" height="${ce}" rx="2.8" fill="${Te}" opacity="${te===n.length-1?"1":"0.78"}" data-pt-idx="${j.idx}" data-pt-tps="${j.tps}" data-pt-ttft="${U(ke(j.ttftMs))}" data-pt-dur="${U(tt(j.durationMs??j.streamingMs))}" data-pt-out="${U(H(j.outputTokens))}" data-pt-clock="${U(Ne(j.timestampMs))}" data-pt-x="${ze.toFixed(1)}" data-pt-y="${Me.toFixed(1)}" />`}).join(""),ie=l+p-w/m*p;return`
      <div class="cv-speed-chart-wrap" data-speed-interactive="1" data-vb-w="${t}" data-vb-h="${a}">
        <svg class="cv-svg-chart" style="height:${a}px;" viewBox="0 0 ${t} ${a}">
          <line x1="${i}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${$}" stroke-width="1" />
          <line x1="${i}" y1="${l+p}" x2="${t-r}" y2="${l+p}" stroke="${$}" stroke-width="1" />
          <line x1="${i}" y1="${ie.toFixed(1)}" x2="${t-r}" y2="${ie.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 3" />
          <line class="cv-crosshair" x1="0" y1="${l}" x2="0" y2="${l+p}" stroke="${o?"rgba(148,187,255,0.42)":"rgba(59,130,246,0.38)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <text x="${i-5}" y="${l+3}" text-anchor="end" fill="${v}" font-size="8.5">${m}</text>
          <text x="${i-5}" y="${ie+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${w}</text>
          <text x="${i-5}" y="${l+p+2}" text-anchor="end" fill="${v}" font-size="8.5">0</text>
          ${Z}
        </svg>
        <div class="cv-speed-tip" style="display:none;"></div>
      </div>
      <div class="cv-chart-foot">
        <span>\u60AC\u505C\u67F1\u4F53\u67E5\u770B\u5404\u8F6E\u901F\u7387 \xB7 \u5747\u503C ${w} tok/s</span>
        <span>\u8C37\u503C ${x} / \u5CF0\u503C ${b} tok/s</span>
      </div>
    `}let h=n.map((_,C)=>{let O=n.length===1?i+d*.5:i+C/(n.length-1)*d,L=l+p-_.tps/m*p;return{x:O,y:L,p:_}}),f=`M ${h[0].x.toFixed(1)} ${h[0].y.toFixed(1)}`;for(let _=0;_<h.length-1;_++){let C=h[Math.max(0,_-1)],O=h[_],L=h[_+1],Z=h[Math.min(h.length-1,_+2)],ie=O.x+(L.x-C.x)/6,j=Math.max(l,Math.min(l+p,O.y+(L.y-C.y)/6)),te=L.x-(Z.x-O.x)/6,ce=Math.max(l,Math.min(l+p,L.y-(Z.y-O.y)/6));f+=` C ${ie.toFixed(1)} ${j.toFixed(1)}, ${te.toFixed(1)} ${ce.toFixed(1)}, ${L.x.toFixed(1)} ${L.y.toFixed(1)}`}let y=l+p,E=`${f} L ${h[h.length-1].x.toFixed(1)} ${y.toFixed(1)} L ${h[0].x.toFixed(1)} ${y.toFixed(1)} Z`,z=l+p-w/m*p,I=h.map(({x:_,y:C,p:O},L)=>{let Z=L===h.length-1,ie=O.tps>=95?"#22c55e":O.tps>=50?"#f59e0b":"#f97316",j=`data-pt-idx="${O.idx}" data-pt-tps="${O.tps}" data-pt-ttft="${U(ke(O.ttftMs))}" data-pt-dur="${U(tt(O.durationMs??O.streamingMs))}" data-pt-out="${U(H(O.outputTokens))}" data-pt-clock="${U(Ne(O.timestampMs))}" data-pt-x="${_.toFixed(1)}" data-pt-y="${C.toFixed(1)}"`;return Z?`<circle cx="${_.toFixed(1)}" cy="${C.toFixed(1)}" r="6" fill="${ie}" opacity="0.22" /><circle class="cv-speed-hit cv-dot-pt" cx="${_.toFixed(1)}" cy="${C.toFixed(1)}" r="3.4" fill="${ie}" stroke="${o?"#12141b":"#ffffff"}" stroke-width="1.5" ${j} />`:`<circle class="cv-speed-hit cv-dot-pt" cx="${_.toFixed(1)}" cy="${C.toFixed(1)}" r="2.6" fill="${ie}" stroke="${o?"#12141b":"#ffffff"}" stroke-width="1" ${j} />`}).join(""),R=h[h.length-1],G=Math.min(t-r-4,Math.max(i+26,R.x)),V=Math.max(l+9,R.y-8);return`
    <div class="cv-speed-chart-wrap" data-speed-interactive="1" data-vb-w="${t}" data-vb-h="${a}">
      <svg class="cv-svg-chart" style="height:${a}px;" viewBox="0 0 ${t} ${a}">
        <defs>
          <linearGradient id="cvSpeedAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="${o?"0.32":"0.26"}" />
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.01" />
          </linearGradient>
          <linearGradient id="cvSpeedLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#38bdf8" />
            <stop offset="50%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#22c55e" />
          </linearGradient>
        </defs>
        <line x1="${i}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${$}" stroke-width="1" />
        <line x1="${i}" y1="${l+p*.5}" x2="${t-r}" y2="${l+p*.5}" stroke="${$}" stroke-width="1" />
        <line x1="${i}" y1="${y}" x2="${t-r}" y2="${y}" stroke="${$}" stroke-width="1" />
        <line x1="${i}" y1="${z.toFixed(1)}" x2="${t-r}" y2="${z.toFixed(1)}" stroke="rgba(251,191,36,0.52)" stroke-width="1" stroke-dasharray="3 3" />
        <line class="cv-crosshair" x1="0" y1="${l}" x2="0" y2="${y}" stroke="${o?"rgba(148,187,255,0.45)":"rgba(59,130,246,0.42)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
        <text x="${i-5}" y="${l+3}" text-anchor="end" fill="${v}" font-size="8.5">${m}</text>
        <text x="${i-5}" y="${z+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${w}</text>
        <text x="${i-5}" y="${y+2}" text-anchor="end" fill="${v}" font-size="8.5">0</text>
        ${n.length>1?`<path d="${E}" fill="url(#cvSpeedAreaGrad)" />`:""}
        ${n.length>1?`<path d="${f}" fill="none" stroke="url(#cvSpeedLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
        ${I}
        <text x="${G.toFixed(1)}" y="${V.toFixed(1)}" text-anchor="end" fill="${o?"#fde68a":"#b45309"}" font-size="8.5" font-weight="700">${R.p.tps} t/s</text>
        <text x="${i}" y="${a-3}" fill="${v}" font-size="8">#${n[0].idx}</text>
        <text x="${t-r}" y="${a-3}" text-anchor="end" fill="${v}" font-size="8">#${n[n.length-1].idx}</text>
      </svg>
      <div class="cv-speed-tip" style="display:none;"></div>
    </div>
    <div class="cv-chart-foot">
      <span>\u79FB\u52A8\u9F20\u6807\u60AC\u6D6E\u8FFD\u8E2A\u5404\u8F6E\u901F\u7387 \xB7 \u5747\u503C ${w} tok/s</span>
      <span>\u8C37\u503C ${x} / \u5CF0\u503C ${b} tok/s</span>
    </div>
  `}function Ao(s,e,o){let n=o?["#1d2030","#312e81","#4338ca","#6366f1","#818cf8"]:["#eff2f7","#c7d2fe","#a5b4fc","#7c8cf8","#4f46e5"],t=s.filter(P=>typeof P.timestampMs=="number"&&P.timestampMs>0);if(t.length===0)return{html:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u65E0\u5E26\u65F6\u95F4\u6233\u7684\u8BF7\u6C42\u8BB0\u5F55</div>',rangeLabel:"\u5F53\u524D\u4F1A\u8BDD",spanText:"",unitText:""};let a=t.map(P=>P.timestampMs),i=Math.min(...a),r=Math.max(...a),l=Math.max(1e3,r-i),c=P=>String(P).padStart(2,"0"),d=P=>{let N=new Date(P);return`${c(N.getHours())}:${c(N.getMinutes())}`},p=(P,N)=>{let W=new Date(P),g=new Date(N);return`${c(W.getHours())}:${c(W.getMinutes())}:${c(W.getSeconds())}-${c(g.getMinutes())}:${c(g.getSeconds())}`},u=(P,N)=>{let W=new Date(P),g=new Date(N);return`${W.getMonth()+1}/${W.getDate()} ${c(W.getHours())}:${c(W.getMinutes())}-${c(g.getHours())}:${c(g.getMinutes())}`},b=[{colStepMs:1e4,rows:5,unitText:"2\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+4s"},{row:4,text:"+8s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:3e4,rows:5,unitText:"6\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+12s"},{row:4,text:"+24s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:6e4,rows:4,unitText:"15\u79D2/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":30"},{row:3,text:":45"}],formatColAxis:d,formatSlotRange:p},{colStepMs:2*6e4,rows:4,unitText:"30\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+1\u5206"},{row:3,text:"+90s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:5*6e4,rows:5,unitText:"1\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+2\u5206"},{row:4,text:"+4\u5206"}],formatColAxis:d,formatSlotRange:u},{colStepMs:10*6e4,rows:5,unitText:"2\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+4\u5206"},{row:4,text:"+8\u5206"}],formatColAxis:d,formatSlotRange:u},{colStepMs:15*6e4,rows:5,unitText:"3\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+6\u5206"},{row:4,text:"+12\u5206"}],formatColAxis:d,formatSlotRange:u},{colStepMs:30*6e4,rows:6,unitText:"5\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+10\u5206"},{row:4,text:"+20\u5206"}],formatColAxis:d,formatSlotRange:u},{colStepMs:60*6e4,rows:6,unitText:"10\u5206\u949F/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":20"},{row:4,text:":40"}],formatColAxis:P=>{let N=new Date(P);return`${N.getMonth()+1}/${N.getDate()} ${c(N.getHours())}\u65F6`},formatSlotRange:u},{colStepMs:120*6e4,rows:4,unitText:"30\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+1\u65F6"},{row:3,text:"+90\u5206"}],formatColAxis:P=>{let N=new Date(P);return`${N.getMonth()+1}/${N.getDate()} ${c(N.getHours())}\u65F6`},formatSlotRange:u},{colStepMs:360*6e4,rows:6,unitText:"1\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"+0\u65F6"},{row:2,text:"+2\u65F6"},{row:4,text:"+4\u65F6"}],formatColAxis:P=>{let N=new Date(P);return`${N.getMonth()+1}/${N.getDate()} ${c(N.getHours())}\u65F6`},formatSlotRange:u},{colStepMs:864e5,rows:6,unitText:"4\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"00\u65F6"},{row:2,text:"08\u65F6"},{row:4,text:"16\u65F6"}],formatColAxis:P=>{let N=new Date(P);return`${N.getMonth()+1}/${N.getDate()}`},formatSlotRange:u}],x=38,w=(P,N)=>{if(N===864e5){let W=new Date(P);return W.setHours(0,0,0,0),W.getTime()}return Math.floor(P/N)*N},m=b[b.length-1];for(let P of b){let N=w(i,P.colStepMs);if(Math.floor((r-N)/P.colStepMs)+1<=x){m=P;break}}let{colStepMs:$,rows:v,unitText:h,rowLabels:f,formatColAxis:y,formatSlotRange:E}=m,z=$/v,I=w(i,$),R=Math.floor((r-I)/$)+1;R>x&&(I=I+(R-x)*$,R=x);let G=Array.from({length:R*v},(P,N)=>{let W=Math.floor(N/v),g=N%v,M=I+W*$+g*z;return{startMs:M,endMs:M+z,tokens:0,requests:0,costUsd:0}});for(let P of t){let W=P.timestampMs-I;if(W<0)continue;let g=Math.floor(W/$);if(g<0||g>=R)continue;let M=Math.min(v-1,Math.floor((W-g*$)/z)),T=G[g*v+M];T&&(T.requests+=1,T.tokens+=P.inputTokens+P.cacheReadTokens+P.outputTokens,T.costUsd+=P.costUsd)}let V=P=>e==="requests"?P.requests:e==="cost"?P.costUsd:P.tokens,_=G.filter(P=>P.requests>0),C=_.length>0?Math.max(..._.map(V),1e-4):1,O=28,L=2.4,ie=(522-O-2-L*Math.max(0,R-1))/Math.max(1,R),j=Number(Math.max(9.2,Math.min(18,ie)).toFixed(1)),te=j+L,ce=13,pe=O+R*te+2,ze=ce+v*te+2,Me=o?"#7c8496":"#94a3b8",Te=$>=36e5?6:8,Ce=Math.max(2,Math.ceil(R/Te)),Ae=[],Oe="",qe=-99;for(let P=0;P<R;P++){let N=P===R-1;if(P%Ce!==0&&!N||N&&P-qe<Math.max(3,Math.floor(Ce*.6)))continue;let W=y(I+P*$);if(W===Oe&&!N)continue;Oe=W,qe=P;let g=N?O+R*te-L:O+P*te,M=N?"end":"start";Ae.push(`<text x="${g.toFixed(1)}" y="10" text-anchor="${M}" fill="${Me}" font-size="8.5">${W}</text>`)}let Ge=f.map(P=>`<text x="0" y="${(ce+P.row*te+j-2).toFixed(1)}" fill="${Me}" font-size="8.5">${P.text}</text>`).join(""),He=[];for(let P=0;P<R;P++)for(let N=0;N<v;N++){let W=G[P*v+N],g=V(W),M=0;if(g>0){let B=g/C;M=B>.72?4:B>.44?3:B>.18?2:1}let T=O+P*te,k=ce+N*te,F=W.requests>0?`${E(W.startMs,W.endMs)} \xB7 ${W.requests} \u6B21\u8BF7\u6C42 \xB7 Token ${H(W.tokens)} \xB7 \u4F30 ${ue(W.costUsd,!0)}`:`${E(W.startMs,W.endMs)} \xB7 \u65E0\u8BF7\u6C42`;He.push(`<rect x="${T.toFixed(1)}" y="${k.toFixed(1)}" width="${j}" height="${j}" rx="2.5" fill="${n[M]}"><title>${U(F)}</title></rect>`)}let at=n.map(P=>`<span class="cv-hm-sq" style="background:${P};"></span>`).join(""),De=Eo(i,r),Re=Co(l);return{html:`
    <div class="cv-hm-wrap">
      <svg class="cv-hm-svg" style="max-width:${pe.toFixed(0)}px;" viewBox="0 0 ${pe.toFixed(0)} ${ze.toFixed(0)}" preserveAspectRatio="xMinYMid meet">
        ${Ae.join("")}
        ${Ge}
        ${He.join("")}
      </svg>
    </div>
    <div class="cv-hm-legend">
      <span class="cv-lbl">\u6D3B\u8DC3 ${_.length} \u4E2A\u65F6\u6BB5 \xB7 \u6301\u7EED ${Re}\uFF08${h}\uFF09</span>
      <span class="cv-hm-scale"><span>\u5C11</span>${at}<span>\u591A</span></span>
    </div>
  `,rangeLabel:De,spanText:Re,unitText:h}}function Ho(s){let e=s.session,o=e?.contextUsedTokens??0,n=e?.contextMaxTokens??0,t=e?.contextUsagePercent??0,a=Math.max(0,n-o),i=e?.totalInputTokens??0,r=e?.totalCacheReadTokens??0,l=e?.totalOutputTokens??0,c=i+r+l,d=e?.recentTurns??[],p=d.length>0?d[d.length-1]:null,u=e?.categories??[],b=u.reduce((C,O)=>C+O.tokens,0)||o||1,x=n>0&&t>=80,w=d.filter(C=>C.deltaTokens>0).map(C=>C.deltaTokens),m=w.length>0?w.reduce((C,O)=>C+O,0)/w.length:0,$=n*.8,v=n<=0?"":o>=$?"\u5DF2\u8D85 80% \u8B66\u6212\u7EBF":m>500?`\u8DDD 80% \u7EA6 ~${Math.max(1,Math.floor(($-o)/m))} \u8F6E`:`\u8DDD 80% \u5C1A\u4F59 ${H($-o)}`,h=i+r,f=h>0?Math.round(r*.9/h*100):0,y=e&&e.estimatedCostUsd>0&&f>0?e.estimatedCostUsd*(f/Math.max(12,100-f)):0,E=!e||n<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:t>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:t>=60?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5145\u88D5"},z=u.length>0&&n>0?u.map((C,O)=>`<span class="cv-seg-bar" style="width:${Math.max(.8,Math.min(100,C.tokens/n*100)).toFixed(2)}%;background:${xe[O%xe.length]}" title="${U(C.label)}: ${H(C.tokens)} (${C.percent}%)"></span>`).join(""):`<span class="cv-seg-bar" style="width:${Math.min(100,t).toFixed(1)}%;background:${t>=80?"#f43f5e":t>=60?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,I=Math.max(1,i+r+l),R=s.subTrack==="comp"?u.length>0?u.map((C,O)=>`<span class="cv-seg-bar" style="width:${Math.max(1.2,C.tokens/b*100).toFixed(2)}%;background:${xe[O%xe.length]}" title="${U(C.label)}: ${H(C.tokens)}"></span>`).join(""):'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:i,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:r,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:l,col:"#a78bfa"}].filter(C=>C.val>0).map(C=>`<span class="cv-seg-bar" style="width:${(C.val/I*100).toFixed(2)}%;background:${C.col}" title="${C.lbl}: ${H(C.val)}"></span>`).join("")||'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>',G=s.subTrack==="comp"?u.length>0?u.slice(0,4).map((C,O)=>`<span class="cv-legend-item"><span class="cv-dot" style="background:${xe[O%xe.length]}"></span>${U(C.label)} ${H(C.tokens)}</span>`).join(""):'<span class="cv-legend-item">\u7B49\u5F85\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u7C7B\u660E\u7EC6</span>':`
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u65B0\u589E ${H(i)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>\u7F13\u8BFB ${H(r)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${H(l)}</span>
      `,V=Ke.map(C=>`<button type="button" class="cv-viz-btn${C.id===s.vizStyle?" is-active":""}" data-viz="${C.id}" title="${U(C.label)}\uFF1A${U(C.desc)}">${C.short}</button>`).join(""),_=(()=>{if(!e?.lastRequestAtMs)return"";let C=Math.max(0,Math.floor((3e5-(Date.now()-e.lastRequestAtMs))/1e3));if(C>0){let O=Math.floor(C/60),L=C%60;return`<span class="cv-pill is-ok" title="\u63D0\u793A\u7F13\u5B58 5 \u5206\u949F\u4F30\u7B97\u70ED\u7A97">\u7F13\u5B58\u70ED\u7A97 ${O}:${String(L).padStart(2,"0")}</span>`}return""})();return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${ot("context")}
        <span class="cv-model-badge">${U(s.modelLabel)}</span>
        <span class="cv-pill ${E.cls}">${E.txt}</span>
        ${_}
        ${e&&e.compactionCount>0?`<span class="cv-pill is-warn">\u5DF2\u538B\u7F29 ${e.compactionCount}</span>`:""}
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
              <span class="cv-used-big">${n>0?H(o):"--"}</span>
              <span class="cv-limit-sub"> / ${n>0?H(n):"--"}</span>
            </div>
            ${x?'<button type="button" class="cv-compact-btn" data-act="compact" title="\u4E0A\u4E0B\u6587\u5DF2\u8D85\u8FC7 80%\uFF0C\u5B89\u5168\u53D1\u9001 /compact \u538B\u7F29\uFF08\u82E5\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u4E0D\u4F1A\u8986\u76D6\uFF09">\u26A1 \u538B\u7F29</button>':`<span class="cv-eta-hint">${U(v)}</span>`}
          </div>
          <div class="cv-rem-line">
            <span>${n>0?`\u5DF2\u5360 ${t}% \xB7 \u5269\u4F59 ${H(a)}`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA"}</span>
            ${x?`<span class="cv-eta-warn">${U(v)}</span>`:""}
          </div>
          ${s.compactNotice?`<div class="cv-notice">${U(s.compactNotice)}</div>`:""}

          <div class="cv-track-head">
            <span class="cv-lbl">\u53CC\u8F68\u7ED3\u6784</span>
            <div class="cv-seg">
              <button type="button" class="${s.subTrack==="comp"?"is-active":""}" data-subtrack="comp">\u5DF2\u7528\u6784\u6210</button>
              <button type="button" class="${s.subTrack==="cache"?"is-active":""}" data-subtrack="cache">\u7F13\u5B58\u7ED3\u6784</button>
            </div>
          </div>
          <div class="cv-main-track" title="\u4E3B\u8F68\uFF1A\u5F53\u524D\u5360\u7528\u5360\u6A21\u578B\u7A97\u53E3\u4E0A\u9650\u6BD4\u4F8B\uFF0860% \u504F\u9AD8 / 80% \u8B66\u6212\uFF09">
            <div class="cv-zone-warn"></div>
            <div class="cv-zone-crit"></div>
            ${z}
          </div>
          <div class="cv-sub-track" title="\u526F\u8F68\uFF1A\u5185\u90E8\u6784\u6210\u653E\u5927\u81F3 100%">
            ${R}
          </div>
          <div class="cv-legend">${G}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="\u5207\u6362\u4E0A\u4E0B\u6587\u5360\u6BD4\u6837\u5F0F">${V}</div>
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
        <div class="cv-kpi-sub">${e?.avgTtftMs?`TTFT ${ke(e.avgTtftMs)}`:"tok/s"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u53C2\u8003\u4F30\u7B97</div>
        <div class="cv-kpi-val">${e?ue(e.estimatedCostUsd):"--"}</div>
        <div class="cv-kpi-sub">${y>.005?`\u7F13\u5B58\u7701 ${ue(y)}`:"\u672C\u5730\u6D4B\u7B97"}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u5168\u666F\u8109\u51B2\u8D8B\u52BF</span>
        <div class="cv-seg">
          <button type="button" class="${s.trendMode==="total"?"is-active":""}" data-trend="total">\u603B\u91CF</button>
          <button type="button" class="${s.trendMode==="delta"?"is-active":""}" data-trend="delta">\u589E\u91CF \u0394</button>
        </div>
      </div>
      ${Po(e,s.trendMode,s.isDark)}
    </div>

    ${p?`
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>\u6700\u65B0\u7B2C ${p.idx} \u8F6E\u8C03\u7528\u660E\u7EC6</span>
          <span>${Ne(p.timestampMs)} \xB7 ${U(Mt(p.modelName!=="Unknown"?p.modelName:s.modelLabel))}</span>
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
            <div class="cv-latest-v">${p.tps?`${p.tps} t/s`:"\u2014"} \xB7 ${ke(p.durationMs??p.streamingMs)}</div>
          </div>
        </div>
      </div>`:""}
  `}function Ro(s){let e=s.session,o=e?.recentTurns??[],n=e?.streamingTps??null,t=e?.peakTps??null,a=e?.avgTtftMs??null,i=e?.totalOutputTokens??0,r=e?.totalThinkingTokens??0,l=Math.max(0,i-r),c=Math.max(1,l+r),d=Math.round(l/c*100),p=100-d,u=o.map(m=>m.durationMs??m.streamingMs).filter(m=>!!(m&&m>0)),b=u.length>0?Math.round(u.reduce((m,$)=>m+$,0)/u.length):null,x=n===null?{cls:"",txt:"\u5F85\u751F\u6210"}:n>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:n>=50?{cls:"is-warn",txt:"\u9AD8\u6548\u7A33\u5065"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"},w=[...o].reverse().slice(0,10);return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${ot("speed")}
        <span class="cv-model-badge">${U(s.modelLabel)}</span>
        <span class="cv-pill ${x.cls}">\u26A1 ${x.txt}</span>
      </div>
      <div class="cv-top-acts">
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u901F\u5EA6\u6570\u636E">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    <div class="cv-kpi-2" style="margin-bottom:7px;">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u4F1A\u8BDD\u5E73\u5747\u6D41\u5F0F\u901F\u7387</div>
        <div class="cv-kpi-val is-speed">${n!==null?`${n} tok/s`:"-- tok/s"}</div>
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
        <div class="cv-kpi-val">${ke(a)}</div>
        <div class="cv-kpi-sub">TTFT \u54CD\u5E94</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5E73\u5747\u603B\u8017\u65F6</div>
        <div class="cv-kpi-val">${ke(b)}</div>
        <div class="cv-kpi-sub">\u7AEF\u5230\u7AEF\u5355\u8F6E</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6DF1\u5EA6\u601D\u8003</div>
        <div class="cv-kpi-val">${r>0?H(r):"--"}</div>
        <div class="cv-kpi-sub">\u5360\u8F93\u51FA ${i>0?`${p}%`:"--"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6709\u6548\u8F6E\u6B21</div>
        <div class="cv-kpi-val">${o.filter(m=>m.tps).length}/${e?.generationCount??0}</div>
        <div class="cv-kpi-sub">\u6B65\u6570 ${e?.stepCount??0}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u5404\u8F6E\u541E\u5410\u901F\u7387\u8D70\u52BF</span>
        <div class="cv-seg">
          <button type="button" class="${s.speedChart==="line"?"is-active":""}" data-speedchart="line">\u8D8B\u52BF\u56FE</button>
          <button type="button" class="${s.speedChart==="bar"?"is-active":""}" data-speedchart="bar">\u67F1\u72B6\u56FE</button>
        </div>
      </div>
      ${Lo(e,s.speedChart,s.isDark)}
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
        <span>\u6700\u65B0 ${w.length} \u8F6E</span>
      </div>
      ${w.length>0?`<div class="cv-speed-tbl-wrap">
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
                  ${w.map(m=>{let $=m.durationMs??m.streamingMs,v=$?$>=3e4?"slow":$>=1e4?"mid":"fast":"",h=m.tps?m.tps>=95?"fast":m.tps>=50?"mid":"slow":"";return`<tr>
                        <td class="mut">${Ne(m.timestampMs)}</td>
                        <td>#${m.idx}</td>
                        <td class="cv-mod-cell" title="${U(m.modelName)}">${U(Mt(m.modelName))}</td>
                        <td class="r">${ke(m.ttftMs)}</td>
                        <td class="r ${v}">${ke($)}</td>
                        <td class="r ${h}">${m.tps?`${m.tps} t/s`:"\u2014"}</td>
                        <td class="r">${H(m.outputTokens)} / ${m.deltaTokens>=0?"+":""}${H(m.deltaTokens)}</td>
                      </tr>`}).join("")}
                </tbody>
              </table>
            </div>`:'<div class="cv-empty">\u5C1A\u65E0\u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u8BB0\u5F55\u3002</div>'}
    </div>
  `}function Bo(s,e){let o=s?.contextUsedTokens??0,n=s?.totalInputTokens??0,t=s?.totalCacheReadTokens??0,a=s?.totalOutputTokens??0,i=s?.totalThinkingTokens??0,r=n+t+a,l=s?.categories??[],c=n+t,d=c>0?Math.round(t*.9/c*100):0,p=s&&s.estimatedCostUsd>0&&d>0?s.estimatedCostUsd*(d/Math.max(12,100-d)):0,u=[{lbl:"\u65B0\u589E\u8F93\u5165",val:n,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:t,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:a,col:"#a78bfa"}],b=Math.max(1,n+t+a),x=30,w=2*Math.PI*x,m=0,$=u.map(v=>{if(v.val<=0)return"";let h=v.val/b,f=h*w,y=-m*w;return m+=h,`<circle cx="38" cy="38" r="${x}" fill="none" stroke="${v.col}" stroke-width="8.5" stroke-dasharray="${f.toFixed(2)} ${(w-f).toFixed(2)}" stroke-dashoffset="${y.toFixed(2)}" transform="rotate(-90 38 38)" />`}).join("");return`
    <div class="cv-session-stack">
      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210</span>
          <span>\u4F30 ${s?ue(s.estimatedCostUsd):"$0.00"}</span>
        </div>
        <div class="cv-donut-wide">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${x}" fill="none" stroke="${e?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="8.5" />
            ${$}
            <text x="38" y="36" text-anchor="middle" fill="${e?"#f1f5f9":"#0f172a"}" font-size="11" font-weight="700">${r>0?H(r):"--"}</text>
            <text x="38" y="47" text-anchor="middle" fill="${e?"#989fae":"#64748b"}" font-size="7.5">\u672C\u4F1A\u8BDD</text>
          </svg>
          <div class="cv-donut-metrics">
            ${u.map(v=>`
              <div class="cv-donut-cell">
                <div class="cv-legend-item"><span class="cv-dot" style="background:${v.col}"></span>${v.lbl}</div>
                <div class="cv-donut-cell-v"><strong>${H(v.val)}</strong> <span class="cv-lbl">(${r>0?Math.round(v.val/b*100):0}%)</span></div>
              </div>`).join("")}
            <div class="cv-donut-cell">
              <div class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003</div>
              <div class="cv-donut-cell-v"><strong>${H(i)}</strong></div>
            </div>
          </div>
        </div>
        ${t>0?`<div class="cv-save-strip">
                <span>\u2726 \u63D0\u793A\u8BCD\u7F13\u5B58\u547D\u4E2D\u7387 ${s?.cacheHitRate??0}%</span>
                <span>\u7701\u7EA6 ${d}% \u8F93\u5165\u8D39${p>.005?`\uFF08\u2248 ${ue(p)}\uFF09`:""}</span>
              </div>`:""}
      </div>

      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u4E0A\u4E0B\u6587\u89E3\u5256\u53F0 \xB7 \u5206\u7C7B\u6E05\u5355</span>
          <span>${l.length>0?`${l.length} \u7C7B \xB7 ${H(o)}`:"\u6682\u65E0\u660E\u7EC6"}</span>
        </div>
        ${l.length>0?`<div class="cv-cat-list">${l.map((v,h)=>`
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item" style="color:${e?"#e2e8f0":"#1e293b"};">
                      <span class="cv-dot" style="background:${xe[h%xe.length]}"></span>
                      <span>${U(v.label)}</span>
                    </span>
                    <span><strong>${H(v.tokens)}</strong> <span class="cv-lbl">(${v.percent}%)</span></span>
                  </div>
                  <div class="cv-bar-track">
                    <div class="cv-bar-fill" style="width:${Math.min(100,v.percent)}%;background:${xe[h%xe.length]}"></div>
                  </div>
                  ${v.children&&v.children.length>0?`<div class="cv-chips">${v.children.slice(0,6).map(f=>`<span class="cv-chip">${U(f.label)} \xB7 ${H(f.tokens)}</span>`).join("")}</div>`:""}
                </div>`).join("")}</div>`:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
      </div>
    </div>
  `}function Fo(s,e){let o=s??(e?Date.parse(e):Number.NaN);if(!Number.isFinite(o)||o<=0)return"\u91CD\u7F6E\u65F6\u95F4\u5F85\u540C\u6B65";let n=Date.now(),t=o-n,a=new Date(o),i=w=>String(w).padStart(2,"0"),r=new Date(n),c=a.getFullYear()===r.getFullYear()&&a.getMonth()===r.getMonth()&&a.getDate()===r.getDate()?`${i(a.getHours())}:${i(a.getMinutes())}`:`${a.getMonth()+1}/${a.getDate()} ${i(a.getHours())}:${i(a.getMinutes())}`;if(t<=6e4)return`\u5373\u5C06\u91CD\u7F6E \xB7 ${c}`;let d=Math.floor(t/6e4),p=Math.floor(d/1440),u=Math.floor(d%1440/60),b=d%60,x="";return p>0?x=u>0?`${p}\u5929${u}\u65F6\u540E`:`${p}\u5929\u540E`:u>0?x=b>0?`${u}\u65F6${b}\u5206\u540E`:`${u}\u5C0F\u65F6\u540E`:x=`${b}\u5206\u540E`,`${x} \xB7 ${c}`}function Io(s,e){let o=[];for(let i of s)for(let r of i.buckets??[])o.push({bucket:r,groupName:i.displayName||""});if(o.length===0)return{bucket5h:null,bucket7d:null};let n=(e||"").toLowerCase(),t=i=>{let r=`${i.groupName} ${i.bucket.bucketId} ${i.bucket.displayName}`.toLowerCase();return!!(n.includes("claude")&&r.includes("claude")||n.includes("gemini")&&r.includes("gemini")||n.includes("gpt")&&r.includes("gpt"))},a=i=>{let r=o.filter(d=>i.test(`${d.bucket.window} ${d.bucket.bucketId} ${d.bucket.displayName}`));if(r.length===0)return null;let l=r.filter(t),c=l.length>0?l:r;return c.sort((d,p)=>d.bucket.remainingPercent-p.bucket.remainingPercent),c[0].bucket};return{bucket5h:a(/5h|5\s*hour|five/i),bucket7d:a(/week|7d|7\s*day/i)}}function zo(s,e,o,n){let{bucket5h:t,bucket7d:a}=Io(s,o),i=(r,l,c)=>{if(!c)return`
        <div class="cv-qcard">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
            <span class="cv-qcard-pct mut">--%</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:0%"></div></div>
          <div class="cv-qcard-reset">${e==="no_permission"?"\u65E0\u6743\u9650\u8BFB\u53D6":e==="error"?"\u6682\u672A\u8FDE\u63A5":"\u540C\u6B65\u4E2D\u2026"}</div>
        </div>
      `;let d=Math.max(0,Math.min(100,c.remainingPercent)),p=d<=20?"#f43f5e":d<=45?"#f59e0b":n?"#34d399":"#10b981",u=d<=20?"is-danger":d<=45?"is-warn":"is-ok",b=Fo(c.resetAtMs,c.resetTime),x=c.pacePercentPerHour!==null&&c.pacePercentPerHour>0?`\u5F53\u524D\u6D88\u8017\u901F\u7387\u7EA6 ${c.pacePercentPerHour.toFixed(1)}%/h`:`${c.displayName||r} \u5269\u4F59 ${d}%`;return`
      <div class="cv-qcard" title="${U(x)}">
        <div class="cv-qcard-top">
          <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
          <span class="cv-qcard-pct ${u}">${d.toFixed(d%1===0?0:1)}%</span>
        </div>
        <div class="cv-qtrack">
          <div class="cv-qfill" style="width:${d.toFixed(1)}%;background:${p};"></div>
        </div>
        <div class="cv-qcard-reset">\u91CD\u7F6E ${U(b)}</div>
      </div>
    `};return`
    <div class="cv-quota-2">
      ${i("5 \u5C0F\u65F6\u989D\u5EA6","5h",t)}
      ${i("7 \u5929\u989D\u5EA6","7d",a)}
    </div>
  `}function _o(s){let e=s.session,o=e?.allTurns&&e.allTurns.length>0?e.allTurns:e?.recentTurns??[],n=[...o].reverse(),t=e?.generationCount??o.length,a=e?.totalInputTokens??0,i=e?.totalCacheReadTokens??0,r=e?.totalOutputTokens??0,l=e?.totalThinkingTokens??0,c=a+i+r,d=e?.cacheHitRate??0,p=e?.estimatedCostUsd??0,u=0,b=0,x=0,w=0,m=0,$=0;for(let y of o){let E=y.inputTokens+y.cacheReadTokens+y.outputTokens;y.cacheHitRate>=80?(u+=1,b+=E,x+=y.costUsd):(w+=1,m+=E,$+=y.costUsd)}let v=Ao(o,s.heatmapMetric,s.isDark),h=s.usageFilter==="high_cache"?n.filter(y=>y.cacheHitRate>=80):s.usageFilter==="low_cache"?n.filter(y=>y.cacheHitRate<80):n,f=h.length>0?h.slice(0,100).map(y=>{let E=y.durationMs??y.streamingMs,z=E?E>=3e4?"slow":E>=1e4?"mid":"fast":"mut",I=y.inputTokens+y.cacheReadTokens,R=`\u7B2C #${y.idx} \u8F6E \xB7 \u65B0\u589E\u8F93\u5165 ${H(y.inputTokens)} + \u7F13\u5B58\u8BFB\u53D6 ${H(y.cacheReadTokens)}`,G=y.thinkingTokens>0?`\u603B\u8F93\u51FA ${H(y.outputTokens)}\uFF08\u542B\u6DF1\u5EA6\u601D\u8003 ${H(y.thinkingTokens)}\uFF09`:`\u603B\u8F93\u51FA ${H(y.outputTokens)}`,V=(y.status??"ok")==="ok";return`<tr>
              <td class="mut" title="\u7B2C #${y.idx} \u8F6E">${Ne(y.timestampMs)}</td>
              <td class="cv-mod-cell" title="${U(y.modelName)}">${U(Mt(y.modelName))}</td>
              <td class="r" title="${U(R)}">${H(I)}</td>
              <td class="r" title="${U(G)}">${H(y.outputTokens)}</td>
              <td class="r">${y.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${ue(y.costUsd,!0)}</td>
              <td class="r">${tt(y.ttftMs)}</td>
              <td class="r ${z}">${tt(E)}</td>
              <td class="r">${y.tps?`${y.tps} tok/s`:"\u2014"}</td>
              <td class="r"><span class="cv-st ${V?"is-ok":"is-err"}">\u25CF ${V?"\u6210\u529F":"\u5F02\u5E38"}</span></td>
            </tr>`}).join(""):'<tr><td colspan="10" class="cv-empty">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u8BF7\u6C42\u660E\u7EC6\u8BB0\u5F55</td></tr>';return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${ot("usage")}
        <span class="cv-pill">\u547D\u4E2D ${d}%</span>
        <span class="cv-pill is-ok">\u4F30 ${ue(p)}</span>
      </div>
      <div class="cv-top-acts">
        <div class="cv-seg">
          <button type="button" class="${s.heatmapMetric==="tokens"?"is-active":""}" data-hm="tokens">Token</button>
          <button type="button" class="${s.heatmapMetric==="requests"?"is-active":""}" data-hm="requests">\u8BF7\u6C42</button>
          <button type="button" class="${s.heatmapMetric==="cost"?"is-active":""}" data-hm="cost">\u8D39\u7528</button>
        </div>
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u989D\u5EA6\u4E0E\u7528\u91CF">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    ${zo(s.quotaGroups,s.quotaState,s.modelLabel,s.isDark)}

    <div class="cv-card" style="padding:6.5px 9px;">
      ${v.html}
    </div>

    <div class="cv-summary-line">
      <span>${t} \u4E2A\u8BF7\u6C42 \xB7 \u65B0\u589E\u8F93\u5165 ${H(a)} \xB7 \u8F93\u51FA ${H(r)}${l>0?`\uFF08\u601D\u8003 ${H(l)}\uFF09`:""} \xB7 \u7F13\u5B58\u8BFB\u53D6 ${H(i)}${e&&e.compactionCount>0?` \xB7 \u538B\u7F29 ${e.compactionCount} \u6B21`:""}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${s.usageFilter==="all"?" is-active":""}" data-ufilter="all">
        <div class="cv-fcard-k">\u5168\u90E8\u8BF7\u6C42</div>
        <div class="cv-fcard-v"><strong>${t}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${H(c)} token \xB7 \u4F30 ${ue(p)}</div>
      </button>
      <button type="button" class="cv-fcard${s.usageFilter==="high_cache"?" is-active":""}" data-ufilter="high_cache">
        <div class="cv-fcard-k">\u9AD8\u7F13\u5B58\u547D\u4E2D (\u226580%)</div>
        <div class="cv-fcard-v"><strong>${u}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${H(b)} token \xB7 \u4F30 ${ue(x)}</div>
      </button>
      <button type="button" class="cv-fcard${s.usageFilter==="low_cache"?" is-active":""}" data-ufilter="low_cache">
        <div class="cv-fcard-k">\u4F4E\u547D\u4E2D / \u51B7\u542F\u52A8 (&lt;80%)</div>
        <div class="cv-fcard-v"><strong>${w}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${H(m)} token \xB7 \u4F30 ${ue($)}</div>
      </button>
    </div>

    <div class="cv-view-bar">
      <span class="cv-lbl">${s.usageView==="requests"?`\u5F53\u524D\u4F1A\u8BDD ${h.length} \u6761\u8BF7\u6C42\u8BB0\u5F55\uFF08\u60AC\u505C\u8F93\u5165/\u8F93\u51FA\u53EF\u770B\u7F13\u5B58\u4E0E\u601D\u8003\u660E\u7EC6\uFF09`:"\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210\u4E0E\u4E0A\u4E0B\u6587\u5206\u7C7B\u89E3\u5256\u53F0"}</span>
      <div class="cv-seg">
        <button type="button" class="${s.usageView==="requests"?"is-active":""}" data-uview="requests">\u8BF7\u6C42\u660E\u7EC6</button>
        <button type="button" class="${s.usageView==="session"?"is-active":""}" data-uview="session">\u672C\u4F1A\u8BDD\u62C6\u89E3</button>
      </div>
    </div>

    ${s.usageView==="requests"?`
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
      </div>`:Bo(e,s.isDark)}
  `}function No(s){let e=Math.max(0,Math.floor(s/1e3)),o=Math.floor(e/60),n=e%60;return`${o}:${String(n).padStart(2,"0")}`}function Oo(s){let e=s.taskProgress,o=e?e.phase==="thinking"||e.phase==="running_tool"||e.phase==="waiting_subagent":!1,n=18,t=2*Math.PI*n,a=e?.percent??(e?.phase==="completed"?100:o?62:0),i=t*(1-a/100),r=e?.phase==="error"?"#fb7185":e?.phase==="completed"?"#22c55e":o?"#38bdf8":"#94a3b8",l=!e||e.phase==="idle"?{cls:"",txt:"\u7A7A\u95F2\u5F85\u547D"}:e.phase==="completed"?{cls:"is-ok",txt:"\u672C\u8F6E\u5DF2\u5B8C\u6210"}:e.phase==="error"?{cls:"is-danger",txt:"\u6267\u884C\u5F02\u5E38"}:{cls:"is-warn",txt:"\u6301\u7EED\u8FD0\u884C\u4E2D"},c=e?o?Math.max(e.elapsedMs,Date.now()-e.startedAtMs):e.elapsedMs:0;return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${ot("task")}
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
            <circle cx="22" cy="22" r="${n}" fill="none" stroke="${s.isDark?"rgba(255,255,255,0.1)":"rgba(15,23,42,0.1)"}" stroke-width="3.6" />
            <circle cx="22" cy="22" r="${n}" fill="none" stroke="${r}" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="${t.toFixed(1)}" stroke-dashoffset="${i.toFixed(1)}" transform="rotate(-90 22 22)" />
          </svg>
          <span class="cv-task-ring-txt">${e.percent!==null?`${e.percent}%`:e.phase==="completed"?"\u2713":o?"\u25CF":"\u2014"}</span>
        </div>
        <div style="min-width:0;flex:1;">
          <div class="cv-task-title">${U(e.headline)}</div>
          <div class="cv-task-sub">${U(e.subline||`\u5DE5\u5177\u8C03\u7528 ${e.toolCallCount} \u6B21 \xB7 \u72B6\u6001\u81EA\u52A8\u540C\u6B65`)}</div>
          <div class="cv-task-meta">
            <span>\u5DE5\u5177\u8C03\u7528 <strong>${e.toolCallCount}</strong></span>
            <span>\xB7</span>
            <span>\u7D2F\u8BA1\u7528\u65F6 <strong data-task-elapsed-start="${o?e.startedAtMs:0}">${No(c)}</strong></span>
            ${e.errorCount>0?`<span>\xB7</span><span style="color:#fb7185;">\u91CD\u8BD5/\u5F02\u5E38 ${e.errorCount}</span>`:""}
          </div>
        </div>
      </div>

      ${e.items.length>0?`<div class="cv-card">
              <div class="cv-sec-title"><span>\u4EFB\u52A1\u6B65\u9AA4\u6E05\u5355</span><span>${e.completedSteps} / ${e.totalSteps} \u5DF2\u5B8C\u6210</span></div>
              <div class="cv-task-list">
                ${e.items.map(d=>{let p=d.status==="done"?"is-done":d.status==="in_progress"?"is-active":d.status==="failed"?"is-err":"",u=d.status==="done"?"\u2713":d.status==="in_progress"?"\u25CC":d.status==="failed"?"!":"\u25CB";return`<div class="cv-task-row ${p}"><span class="cv-task-ico">${u}</span><span class="cv-task-row-t" title="${U(d.title)}">${U(d.title)}</span></div>`}).join("")}
              </div>
            </div>`:""}

      <div class="cv-card">
        <div class="cv-sec-title"><span>\u6700\u8FD1\u6B65\u9AA4\u6D3B\u52A8\u8F68\u8FF9</span><span>\u6700\u8FD1 ${e.recentTimeline.length} \u6B65</span></div>
        ${e.recentTimeline.length>0?`<div class="cv-timeline">
                ${e.recentTimeline.map(d=>`
                  <div class="cv-tl-row ${d.status==="running"?"is-running":""}">
                    <span class="cv-tl-dot"></span>
                    <span class="cv-tl-lbl" title="${U(d.detail)}">${U(d.label)}</span>
                    <span class="cv-tl-dur">${d.status==="running"?"\u6267\u884C\u4E2D":ke(d.durationMs)}</span>
                  </div>
                `).join("")}
              </div>`:'<div class="cv-empty">\u5F53\u524D\u8F6E\u6B21\u6682\u65E0\u5DE5\u5177\u6267\u884C\u8BB0\u5F55</div>'}
      </div>
    `:'<div class="cv-card"><div class="cv-empty">\u7B49\u5F85\u5F53\u524D\u5BF9\u8BDD\u4EFB\u52A1\u6570\u636E\u540C\u6B65...</div></div>'}
  `}function Kt(s){return s.kind==="context"?Ho(s):s.kind==="speed"?Ro(s):s.kind==="task"?Oo(s):_o(s)}var qo=564,Xt=460;function Tt(s){return qo}function Qt(s,e){let o=s?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",n=s?"rgba(255, 255, 255, 0.033)":"#f8fafc",t=s?"rgba(255, 255, 255, 0.032)":"#ffffff",a=s?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)",i=s?"rgba(255, 255, 255, 0.072)":"rgba(148, 163, 184, 0.18)",r=s?"#eceef2":"#0f172a",l=s?"#949cad":"#64748b",c=s?"rgba(255, 255, 255, 0.07)":"rgba(15, 23, 42, 0.045)",d=s?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)",p=s?"#818cf8":"#4f46e5",u=s?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.42) 50%, transparent 92%)";return`
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${Tt(e)}px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${o};
      border: 1px solid ${a};
      border-radius: 12px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${s?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${s?"0.72":"0.18"}),
        0 3px 12px rgba(15, 23, 42, ${s?"0.32":"0.05"});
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
    .cv-body::-webkit-scrollbar-thumb { background: ${a}; border-radius: 99px; }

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
      background: ${s?"rgba(56, 189, 248, 0.14)":"rgba(14, 165, 233, 0.10)"};
      border: 1px solid ${s?"rgba(56, 189, 248, 0.34)":"rgba(14, 165, 233, 0.28)"};
      color: ${s?"#7dd3fc":"#0369a1"};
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
      background: ${n};
      color: ${l};
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .cv-pill.is-ok {
      background: rgba(16, 185, 129, 0.13);
      border-color: rgba(16, 185, 129, 0.32);
      color: ${s?"#6ee7b7":"#047857"};
    }
    .cv-pill.is-warn {
      background: rgba(245, 158, 11, 0.13);
      border-color: rgba(245, 158, 11, 0.36);
      color: ${s?"#fcd34d":"#b45309"};
    }
    .cv-pill.is-danger {
      background: rgba(244, 63, 94, 0.14);
      border-color: rgba(244, 63, 94, 0.40);
      color: ${s?"#fda4af":"#be123c"};
    }

    .cv-card {
      display: block;
      background: ${n};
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
      color: ${s?"#5eead4":"#0f766e"};
      font-variant-numeric: tabular-nums;
      margin-bottom: 7px;
    }
    .cv-eta-hint { font-size: 9px; color: ${l}; white-space: nowrap; }
    .cv-eta-warn { font-size: 9px; color: ${s?"#fda4af":"#be123c"}; font-weight: 600; white-space: nowrap; }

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
      color: ${s?"#fecdd3":"#be123c"};
      font: 650 9.5px/1 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      cursor: pointer;
      white-space: nowrap;
      transition: filter 140ms ease, transform 120ms ease;
    }
    .cv-compact-btn:hover { filter: brightness(1.12); transform: translateY(-0.5px); }
    .cv-notice {
      font-size: 9px;
      color: ${s?"#fcd34d":"#b45309"};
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
      background: ${s?"rgba(255,255,255,0.035)":"rgba(15,23,42,0.035)"};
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
      background: ${s?"rgba(56, 189, 248, 0.18)":"#ffffff"};
      border-color: ${s?"rgba(56, 189, 248, 0.42)":"rgba(99, 102, 241, 0.36)"};
      color: ${s?"#7dd3fc":p};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${s?"0.32":"0.07"});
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
      background: ${s?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)"};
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
      background: ${s?"rgba(255, 255, 255, 0.14)":"#ffffff"};
      color: ${r};
      box-shadow: 0 1px 2px rgba(15, 23, 42, ${s?"0.35":"0.08"});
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
    .cv-kpi-val.is-speed { color: ${s?"#fbbf24":"#d97706"}; }
    .cv-kpi-val.is-save { color: ${s?"#34d399":"#059669"}; }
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
    .cv-latest-v.is-up { color: ${s?"#fbbf24":"#d97706"}; }
    .cv-latest-v.is-down { color: ${s?"#34d399":"#059669"}; }

    /* \u7D27\u51D1\u6027\u80FD\u8868 */
    .cv-speed-tbl-wrap {
      max-height: 116px;
      overflow-y: auto;
    }
    .cv-speed-tbl-wrap::-webkit-scrollbar { width: 4px; }
    .cv-speed-tbl-wrap::-webkit-scrollbar-thumb { background: ${a}; border-radius: 99px; }
    .cv-tbl { width: 100%; border-collapse: collapse; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-tbl th {
      text-align: left; font-size: 8.5px; font-weight: 600; color: ${l};
      padding: 0 4px 4.5px; border-bottom: 1px solid ${i};
    }
    .cv-tbl th.r, .cv-tbl td.r { text-align: right; }
    .cv-tbl td {
      padding: 4px 4px;
      border-bottom: 1px solid ${s?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.045)"};
      color: ${r};
      white-space: nowrap;
    }
    .cv-tbl tr:last-child td { border-bottom: none; }
    .cv-tbl .mut, .cv-req-tbl .mut { color: ${l}; }
    .cv-tbl .fast, .cv-req-tbl .fast { color: ${s?"#4ade80":"#16a34a"}; font-weight: 600; }
    .cv-tbl .mid, .cv-req-tbl .mid { color: ${s?"#fbbf24":"#d97706"}; font-weight: 600; }
    .cv-tbl .slow, .cv-req-tbl .slow { color: ${s?"#fb7185":"#e11d48"}; font-weight: 600; }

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
      background: ${s?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.06)"};
      color: ${l};
    }
    .cv-qcard-pct {
      font-size: 12px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .cv-qcard-pct.is-ok { color: ${s?"#34d399":"#059669"}; }
    .cv-qcard-pct.is-warn { color: ${s?"#fbbf24":"#d97706"}; }
    .cv-qcard-pct.is-danger { color: ${s?"#fb7185":"#e11d48"}; }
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
    .cv-req-wrap::-webkit-scrollbar-thumb { background: ${a}; border-radius: 99px; }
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
      background: ${s?"#181b24":"#f8fafc"};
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
      border-bottom: 1px solid ${s?"rgba(255,255,255,0.04)":"rgba(15,23,42,0.048)"};
      color: ${r};
      white-space: nowrap;
    }
    .cv-req-tbl tbody tr:last-child td { border-bottom: none; }
    .cv-req-tbl tbody tr:hover td { background: ${c}; }
    .cv-mod-cell { max-width: 96px; overflow: hidden; text-overflow: ellipsis; font-weight: 500; }
    .cv-req-tbl td.cost { color: ${s?"#34d399":"#059669"}; font-weight: 600; }
    .cv-st { font-size: 9px; font-weight: 600; }
    .cv-st.is-ok { color: ${s?"#34d399":"#059669"}; }
    .cv-st.is-err { color: ${s?"#fb7185":"#e11d48"}; }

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
    .cv-cat-list::-webkit-scrollbar-thumb { background: ${a}; border-radius: 99px; }
    .cv-save-strip {
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      margin-top: 7px; padding: 5px 7px; border-radius: 6.5px;
      background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(16, 185, 129, 0.24);
      font-size: 9px; color: ${s?"#6ee7b7":"#047857"}; font-variant-numeric: tabular-nums;
    }
    .cv-cat-item { margin-bottom: 6.5px; }
    .cv-cat-item:last-child { margin-bottom: 0; }
    .cv-cat-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-bar-track { height: 4px; border-radius: 99px; background: ${d}; overflow: hidden; margin-top: 2.5px; }
    .cv-bar-fill { height: 100%; border-radius: 99px; }
    .cv-chips { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 3.5px; }
    .cv-chip {
      font-size: 8.5px; line-height: 1.25; padding: 1px 5px; border-radius: 4px;
      background: ${s?"rgba(255, 255, 255, 0.06)":"rgba(15, 23, 42, 0.05)"}; color: ${l};
    }

    /* \u9876\u90E8\u56DB\u5F39\u6846\u65E0\u7F1D\u5207\u6362\u5FAE\u80F6\u56CA */
    .cv-pop-switch {
      display: inline-flex;
      padding: 2px;
      gap: 2px;
      border-radius: 7px;
      background: ${s?"rgba(255,255,255,0.05)":"rgba(15,23,42,0.055)"};
      border: 1px solid ${i};
    }
    .cv-pop-sw-btn {
      appearance: none;
      border: none;
      background: transparent;
      color: ${l};
      font-size: 9.5px;
      font-weight: 600;
      padding: 2.5px 7px;
      border-radius: 5px;
      cursor: pointer;
      transition: all 140ms ease;
    }
    .cv-pop-sw-btn:hover { color: ${r}; }
    .cv-pop-sw-btn.is-active {
      background: ${s?"rgba(56,189,248,0.2)":"rgba(14,165,233,0.14)"};
      color: ${s?"#7dd3fc":"#0369a1"};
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
      background: ${s?"rgba(12, 16, 26, 0.96)":"rgba(255, 255, 255, 0.98)"};
      border: 1px solid ${s?"rgba(148, 187, 255, 0.34)":"rgba(15, 23, 42, 0.16)"};
      box-shadow: 0 8px 22px rgba(0,0,0,0.26);
      color: ${r};
      font-size: 9.5px;
      line-height: 1.4;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      transform: translate(-50%, -100%);
    }
    .cv-speed-tip strong { color: ${s?"#fde68a":"#b45309"}; font-size: 10.5px; }

    /* \u4EFB\u52A1\u8FDB\u5EA6\u5F39\u6846\u6837\u5F0F */
    .cv-task-hero { display: flex; align-items: center; gap: 12px; padding: 10px 12px; }
    .cv-task-ring-wrap { position: relative; width: 44px; height: 44px; flex-shrink: 0; display: grid; place-items: center; }
    .cv-task-ring-txt { position: absolute; font-size: 10px; font-weight: 700; color: ${r}; font-variant-numeric: tabular-nums; }
    .cv-task-title { font-size: 12px; font-weight: 700; color: ${r}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-task-sub { font-size: 10px; color: ${l}; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-task-meta { display: flex; gap: 6px; font-size: 9.5px; color: ${l}; margin-top: 5px; font-variant-numeric: tabular-nums; }
    .cv-task-meta strong { color: ${r}; }
    .cv-task-list { display: flex; flex-direction: column; gap: 4px; max-height: 118px; overflow-y: auto; }
    .cv-task-row {
      display: flex; align-items: center; gap: 7px; padding: 4px 7px; border-radius: 6px;
      font-size: 10.5px; color: ${r}; background: ${s?"rgba(255,255,255,0.025)":"rgba(15,23,42,0.025)"};
    }
    .cv-task-row.is-active { background: ${s?"rgba(56,189,248,0.14)":"rgba(14,165,233,0.10)"}; font-weight: 600; }
    .cv-task-row.is-done { color: ${l}; }
    .cv-task-row.is-done .cv-task-ico { color: #22c55e; }
    .cv-task-row.is-active .cv-task-ico { color: #38bdf8; }
    .cv-task-row.is-err .cv-task-ico { color: #fb7185; }
    .cv-task-ico { width: 12px; text-align: center; font-weight: 700; flex-shrink: 0; }
    .cv-task-row-t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-timeline { display: flex; flex-direction: column; gap: 5px; padding-left: 4px; }
    .cv-tl-row { display: flex; align-items: center; gap: 8px; font-size: 10px; color: ${r}; }
    .cv-tl-dot { width: 6px; height: 6px; border-radius: 50%; background: #22c55e; flex-shrink: 0; }
    .cv-tl-row.is-running .cv-tl-dot { background: #38bdf8; box-shadow: 0 0 0 3px rgba(56,189,248,0.28); }
    .cv-tl-lbl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .cv-tl-dur { font-variant-numeric: tabular-nums; color: ${l}; flex-shrink: 0; font-size: 9.5px; }
    .cv-tl-row.is-running .cv-tl-dur { color: #38bdf8; font-weight: 600; }

    ${Ft(s)}
  `}var ao="agy-prism-l2-style",Se="data-agy-prism-inline-monitor",Zt="data-agy-prism-lp-bound",io="agy-prism-l2-popover-host",nt="agy-prism-l2-mlab-host",ro="agy-prism-l2-hold-host",lo="agy-prism-l2-ctxmenu-host",co="agy-prism-l2-aurora-layer",Go="agy-prism-l2-mascot-host",Jt="agy-prism-ctx-viz-style",eo="agy-prism-speed-chart-mode",to="agy-prism-heatmap-metric",Do=[ao,io,nt,ro,lo,co,Go,"agy-prism-l2-popover","agy-prism-l2-mlab-popup","agy-prism-l2-ctxmenu"];function Ct(s,e,o){try{let n=window.localStorage?.getItem(s);if(n&&e.includes(n))return n}catch{}return o}function Et(s,e){try{window.localStorage?.setItem(s,e)}catch{}}function Uo(){let s=document.body,e=document.documentElement;if(s?.classList.contains("theme-dark"))return!0;if(s?.classList.contains("theme-light"))return!1;if(e.classList.contains("dark")||e.getAttribute("data-theme")==="dark")return!0;if(e.classList.contains("light")||e.getAttribute("data-theme")==="light")return!1;let o=getComputedStyle(e).colorScheme||"";if(o==="dark")return!0;if(o==="light")return!1;let t=(s&&getComputedStyle(s).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return t?.299*Number(t[1])+.587*Number(t[2])+.114*Number(t[3])<135:!0}function $e(s){return s==="obsidian"||s==="pine"||s==="aurora"?!0:s==="crystal"?!1:Uo()}function st(s){if(!s)return null;let e=Object.keys(s).find(d=>d.startsWith("__reactFiber$")||d.startsWith("__reactInternalInstance$"));if(!e)return null;let o=s[e],n=[],t,a,i,r,l,c=0;for(;o&&c<420;){c++;let d=o.memoizedProps??o.pendingProps,p=o.memoizedState,u=[];d&&typeof d=="object"&&(u.push(d),d.value&&typeof d.value=="object"&&u.push(d.value)),p&&typeof p=="object"&&p.memoizedState&&typeof p.memoizedState=="object"&&u.push(p.memoizedState);for(let b of u)n.length===0&&Array.isArray(b.modelOptions)&&b.modelOptions.length>0&&(n=b.modelOptions,b.selectedModel&&typeof b.selectedModel=="object"&&(t=b.selectedModel)),!a&&typeof b.conversationId=="string"&&b.conversationId.length>8&&(a=b.conversationId),!r&&typeof b.setSelectedModel=="function"&&(r=b.setSelectedModel?.bind(b)),!r&&typeof b.unwrappedSetSelectedModel=="function"&&(r=b.unwrappedSetSelectedModel?.bind(b)),!i&&typeof b.setModelConfigByLabelForConversation=="function"&&(i=b.setModelConfigByLabelForConversation?.bind(b)),!l&&typeof b.setCurrentModelConfigByLabel=="function"&&(l=b.setCurrentModelConfigByLabel?.bind(b));if(n.length>0&&(r||i||l))break;o=o.return??null}return n.length===0&&!i&&!r&&!l?null:{modelOptions:n,selectedModel:t,conversationId:a,setByLabel:i,setSelected:r,setCurrentByLabel:l}}function Wo(s){if(s&&s.isConnected)return s;let e=Array.from(document.querySelectorAll('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]')).filter(o=>!o.closest('[data-testid="subagent-tab-conversation"]'));return e.find(o=>{let n=o.getBoundingClientRect();return n.width>0&&n.height>0})||e[0]||null}function Vo(s,e){let o=Wo(s),n=st(o);if(!n||n.modelOptions.length===0)return{ok:!1};let t;if(e.targetModelId){let a=e.targetModelId.toLowerCase();t=n.modelOptions.find(i=>String(i.modelId||"").toLowerCase()===a)}if(!t&&e.targetLabel){let a=e.targetLabel.trim().toLowerCase();t=n.modelOptions.find(i=>String(i.label||"").trim().toLowerCase()===a)}if(!t){let a=we.find(c=>c.id===e.targetEffort)||we[1],r=(e.targetLabel||n.selectedModel?.label||(s?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(c=>c.length>=2),l=-1;for(let c of n.modelOptions){let d=String(c.label||"");if(!d)continue;let p=0,u=d.toLowerCase();for(let b of r)u.includes(b)&&(p+=10);(a.matchRegex.test(d)||e.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(d))&&(p+=25),p>l&&(l=p,t=c)}}if(!t?.label)return{ok:!1};try{if(n.setSelected)return n.setSelected(t),{ok:!0,appliedLabel:t.label};if(n.setByLabel)return n.setByLabel(t.label,n.conversationId,!1),{ok:!0,appliedLabel:t.label};if(n.setCurrentByLabel)return n.setCurrentByLabel(t.label),{ok:!0,appliedLabel:t.label}}catch{return{ok:!1}}return{ok:!1}}function jo(s){let e=s?.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]')||document.querySelector('.surface-composer-card, [data-testid="agent-input-box"]'),o=e?.querySelector('[data-lexical-editor="true"][contenteditable="true"], [contenteditable="true"][role="textbox"], [contenteditable="true"]')||document.querySelector('[data-lexical-editor="true"][contenteditable="true"], [data-testid="agent-input-box"] [contenteditable="true"]');if(!o)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u672A\u5B9A\u4F4D\u5230\u8F93\u5165\u6846\uFF0C\u5DF2\u590D\u5236 /compact \u5230\u526A\u8D34\u677F"};let n=(o.textContent||"").replace(/\u200b/g,"").trim();if(n.length>0&&n!=="/compact")return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u672A\u8986\u76D6\uFF0C\u5DF2\u590D\u5236 /compact"};if(o.focus(),n!=="/compact")try{document.execCommand("insertText",!1,"/compact")}catch{o.textContent="/compact",o.dispatchEvent(new InputEvent("input",{bubbles:!0,data:"/compact",inputType:"insertText"}))}let t=0,a=12,i=()=>{t++;let l=Array.from(document.querySelectorAll('[role="option"], [role="menuitem"], [data-testid*="slash"], [data-testid*="command"]')).find(d=>{let p=d.getBoundingClientRect();if(p.width===0||p.height===0)return!1;let u=(d.textContent||"").toLowerCase();return u.includes("/compact")||/^\s*compact\b/.test(u)});l&&l.click();let c=e?.querySelector('button[data-testid="send-button"], button[aria-label*="Send"], button[aria-label*="\u53D1\u9001"], button[aria-label*="\u50B3\u9001"]')||document.querySelector('button[data-testid="send-button"]');if(c&&!c.disabled){window.setTimeout(()=>{c.disabled||c.click()},60);return}t<a?window.setTimeout(i,75):o.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",code:"Enter",bubbles:!0,cancelable:!0}))};return window.setTimeout(i,110),{ok:!0,message:"\u5DF2\u89E6\u53D1 /compact \u538B\u7F29\u6307\u4EE4"}}function Yo(s){return s==="iris"?"139, 92, 246":s==="amber"?"245, 158, 11":s==="cobalt"?"59, 130, 246":"45, 212, 191"}function oo(s,e,o="obsidian",n){let t=Yo(n),a=`
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 2px rgba(${t}, 0.58), 0 0 14px rgba(56, 189, 248, 0.30) !important;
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
  }
  .agy-prism-code-fold-btn {
    margin-left: auto;
    padding: 2px 8px;
    border-radius: 6px;
    border: 1px solid rgba(${t}, 0.34);
    background: rgba(${t}, 0.12);
    color: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    line-height: 1.4;
  }
  .agy-prism-code-folded {
    max-height: 220px !important;
    overflow: hidden !important;
    mask-image: linear-gradient(180deg, #000 68%, transparent 100%);
  }`;if(!e)return a;if(s){let i=o==="pine"?"linear-gradient(180deg, rgba(31, 27, 23, 0.96) 0%, rgba(22, 19, 16, 0.98) 100%)":o==="aurora"?"linear-gradient(180deg, rgba(16, 24, 44, 0.95) 0%, rgba(10, 15, 29, 0.98) 100%)":"linear-gradient(180deg, rgba(24, 26, 33, 0.96) 0%, rgba(16, 17, 22, 0.98) 100%)",r=o==="pine"?"rgba(245, 226, 196, 0.13)":o==="aurora"?"rgba(148, 187, 255, 0.16)":"rgba(255, 255, 255, 0.11)";return`${a}
    .surface-composer-card {
      border-radius: 18px !important;
      background: ${i} !important;
      border: 1px solid ${r} !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 12px 32px -8px rgba(0, 0, 0, 0.54) !important;
    }
    .surface-composer-card:focus-within {
      border-color: rgba(${t}, 0.50) !important;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 0 0 2px rgba(${t}, 0.16), 0 14px 36px -8px rgba(0, 0, 0, 0.62) !important;
    }
    .surface-composer-card [data-testid="agent-input-box"] {
      border-color: transparent !important;
      box-shadow: none !important;
      background: transparent !important;
    }
    [data-testid="user-message-bubble"] {
      border-radius: 14px !important;
      border: 1px solid ${r} !important;
    }
    [data-testid="agent-response"] pre {
      border-radius: 12px !important;
      border: 1px solid ${r} !important;
    }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.24); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(${t}, 0.52); }`}return`${a}
  .surface-composer-card {
    border-radius: 18px !important;
    background: linear-gradient(180deg, #ffffff 0%, #f6faff 100%) !important;
    border: 1px solid rgba(148, 163, 184, 0.28) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 10px 28px -8px rgba(15, 23, 42, 0.08), 0 2px 6px rgba(15, 23, 42, 0.03) !important;
  }
  .surface-composer-card:focus-within {
    border-color: rgba(${t}, 0.48) !important;
    box-shadow: inset 0 1px 0 #ffffff, 0 0 0 3px rgba(${t}, 0.12), 0 12px 32px -8px rgba(15, 23, 42, 0.11) !important;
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
  ::-webkit-scrollbar-thumb:hover { background: rgba(${t}, 0.48); }`}function no(s){let e=s?"#d4d7df":"#334155",o=s?"#f1f5f9":"#0f172a";return`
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
    .unit:hover { background: ${s?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.055)"}; color: ${o}; }
    .unit[aria-expanded="true"] {
      background: ${s?"rgba(255, 255, 255, 0.13)":"rgba(15, 23, 42, 0.09)"};
      border-color: ${s?"rgba(255, 255, 255, 0.14)":"rgba(15, 23, 42, 0.12)"};
      color: ${o};
    }
    .ring-svg { width: 14px; height: 14px; display: block; flex-shrink: 0; overflow: visible; }
    .ring-svg .tr { fill: none; stroke: ${s?"rgba(255, 255, 255, 0.18)":"rgba(15, 23, 42, 0.14)"}; stroke-width: 2; }
    .ring-svg .fg {
      fill: none; stroke-width: 2; stroke-linecap: round;
    }
    .val-strong { font-weight: 600; color: ${o}; }
    .val-soft { font-weight: 500; color: ${e}; }
    .ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ico-purple { color: ${s?"#a78bfa":"#7c3aed"}; }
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
  `}function Ko(s){return`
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
      background: ${s?"rgba(255,255,255,0.12)":"rgba(15,23,42,0.10)"};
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
      background: ${s?"rgba(17, 19, 27, 0.96)":"rgba(255, 255, 255, 0.98)"};
      border: 1px solid ${s?"rgba(139, 92, 246, 0.48)":"rgba(99, 102, 241, 0.42)"};
      box-shadow: 0 10px 26px rgba(15, 23, 42, ${s?"0.62":"0.16"}), 0 0 14px rgba(139, 92, 246, 0.22);
      color: ${s?"#f1f5f9":"#0f172a"};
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
    .hold-ring .tr { fill: none; stroke: ${s?"rgba(255,255,255,0.16)":"rgba(15,23,42,0.12)"}; stroke-width: 2.2; }
    .hold-ring .fg { fill: none; stroke-width: 2.2; stroke-linecap: round; }
    .hold-pct { font-variant-numeric: tabular-nums; color: ${s?"#94a3b8":"#64748b"}; min-width: 26px; text-align: right; }
  `}function Xo(s){let e=s?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",o=s?"#1a1d26":"#f8fafc",n=s?"#1f222c":"#f1f5f9",t=s?"#2b3040":"#e2e8f0",a=s?"rgba(255, 255, 255, 0.06)":"rgba(148, 163, 184, 0.26)",i=s?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.30)",r=s?"rgba(255, 255, 255, 0.08)":"rgba(148, 163, 184, 0.20)",l=s?"#eceef2":"#0f172a",c=s?"#949cad":"#64748b",d=s?"#666c7a":"#94a3b8",p=s?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)";return`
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
        inset 0 1px 0 rgba(255, 255, 255, ${s?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${s?"0.74":"0.20"});
      overflow: hidden;
      transition: border-color 220ms ease, box-shadow 240ms ease, opacity 220ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .mlab-panel.is-switching {
      border-color: var(--sw-color, #6366f1);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${s?"0.14":"0.98"}),
        0 0 0 1px color-mix(in srgb, var(--sw-color, #6366f1) 36%, transparent),
        0 0 28px color-mix(in srgb, var(--sw-color, #6366f1) 28%, transparent),
        0 20px 52px -12px rgba(15, 23, 42, ${s?"0.78":"0.22"});
    }
    .mlab-panel.is-switch-done {
      border-color: #10b981;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${s?"0.16":"0.98"}),
        0 0 0 1.5px rgba(16, 185, 129, 0.42),
        0 0 30px rgba(16, 185, 129, 0.26),
        0 20px 52px -12px rgba(15, 23, 42, ${s?"0.76":"0.22"});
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
      background: ${s?"rgba(255, 255, 255, 0.08)":"rgba(15, 23, 42, 0.07)"};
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
      background: ${s?"linear-gradient(90deg, transparent 8%, rgba(167, 139, 250, 0.45) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.45) 50%, transparent 92%)"}; pointer-events: none; z-index: 3;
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
    .mlab-sparkle { font-size: 11px; color: ${s?"#c4b5fd":"#6366f1"}; }
    .mlab-cur-pill {
      display: inline-flex; align-items: center; gap: 4.5px;
      padding: 2px 7px 2px 3px; border-radius: 7px;
      background: ${o}; border: 1px solid ${r};
      font-size: 10px; font-weight: 600; color: ${l};
      max-width: 210px; overflow: hidden;
    }
    .mlab-cur-sym {
      display: inline-grid; place-items: center;
      width: 17px; height: 17px; border-radius: 4.5px; flex-shrink: 0;
      background: rgba(20, 184, 166, 0.18); border: 1px solid #14b8a6;
      color: ${s?"#5eead4":"#0f766e"}; font-size: 9px; font-weight: 700;
    }
    .mlab-cur-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mlab-stability-pill {
      font-size: 9px; font-weight: 600; padding: 1.5px 6px; border-radius: 999px;
      border: 1px solid ${r}; background: ${o}; color: ${c}; white-space: nowrap;
    }
    .mlab-stability-pill.is-volatile { background: rgba(245,158,11,0.14); border-color: rgba(245,158,11,0.40); color: ${s?"#fcd34d":"#b45309"}; }
    .mlab-stability-pill.is-critical { background: rgba(244,63,94,0.16); border-color: rgba(244,63,94,0.48); color: ${s?"#fda4af":"#be123c"}; }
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
      border-radius: 8.5px; background: ${o}; border: 1px solid ${i};
    }
    .mlab-bio-badge {
      width: 32px; height: 32px; border-radius: 7px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      flex-shrink: 0; border: 1.5px solid ${i}; background: ${n}; color: ${l};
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
    .mlab-bio-quota { font-size: 9px; font-weight: 600; color: ${s?"#5eead4":"#0f766e"}; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mlab-bio-quota.is-cat { color: ${s?"#fcd34d":"#b45309"}; }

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
      background: ${s?"rgba(26, 29, 40, 0.94)":"rgba(248, 250, 252, 0.98)"};
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 48%, ${i});
      box-shadow: 0 8px 22px rgba(15, 23, 42, ${s?"0.42":"0.10"}), 0 0 16px color-mix(in srgb, var(--sw-color, #8b5cf6) 18%, transparent);
    }
    .mlab-switch-hud.is-done {
      border-color: rgba(16, 185, 129, 0.65);
      box-shadow: 0 8px 22px rgba(16, 185, 129, 0.18);
    }
    .mlab-hud-badge {
      width: 34px; height: 34px; border-radius: 8px; flex-shrink: 0;
      display: grid; place-items: center; font-size: 13px; font-weight: 800;
      border: 1.5px solid var(--sw-color, #8b5cf6);
      background: color-mix(in srgb, var(--sw-color, #8b5cf6) 18%, ${n});
      color: ${l};
      animation: mlabHudPulse 1.1s ease-in-out infinite;
    }
    .mlab-switch-hud.is-done .mlab-hud-badge {
      border-color: #10b981;
      background: rgba(16, 185, 129, 0.20);
      color: ${s?"#6ee7b7":"#047857"};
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
      color: ${s?"#cbd5e1":"#475569"};
      white-space: nowrap; flex-shrink: 0;
    }
    .mlab-switch-hud.is-done .mlab-hud-stage { color: ${s?"#34d399":"#059669"}; }
    .mlab-hud-pct {
      margin-left: auto; font-size: 12px; font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: ${s?"#f8fafc":"#0f172a"};
      min-width: 34px; text-align: right; flex-shrink: 0;
    }
    .mlab-hud-track {
      position: relative; width: 100%; height: 8px; border-radius: 999px;
      background: ${s?"rgba(255, 255, 255, 0.10)":"rgba(15, 23, 42, 0.10)"};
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
      border: 1px solid ${a}; background: ${n}; color: ${l};
      font-size: 9px; font-weight: 550; padding: 0;
      display: grid; place-items: center; cursor: pointer;
      transition: transform 120ms ease, background 120ms ease, border-color 120ms ease, box-shadow 130ms ease;
    }
    .mlab-cell:hover { transform: translateY(-1.5px) scale(1.12); background: ${t}; border-color: ${s?"rgba(255,255,255,0.28)":"rgba(99,102,241,0.45)"}; z-index: 2; }
    .mlab-cell.is-picked-flash { opacity: 0.22; transform: scale(0.90); }
    .mlab-cell.is-ripple-pulse { transform: scale(1.08); border-color: rgba(56,189,248,0.65); box-shadow: 0 0 8px rgba(56,189,248,0.34); }
    .mlab-cell.is-catalyst::after {
      content: ""; position: absolute; right: 2px; top: 2px; width: 3px; height: 3px;
      border-radius: 50%; background: ${s?"#fbbf24":"#d97706"}; opacity: 0.72;
    }
    .mlab-cell.is-featured { font-weight: 700; }
    .mlab-cell.is-featured.tone-mint { background: rgba(20,184,166,0.20); border-color: #14b8a6; color: ${s?"#ccfbf1":"#0f766e"}; box-shadow: 0 0 8px rgba(20,184,166,0.25); }
    .mlab-cell.is-featured.tone-sky { background: rgba(56,189,248,0.20); border-color: #38bdf8; color: ${s?"#e0f2fe":"#0369a1"}; box-shadow: 0 0 8px rgba(56,189,248,0.25); }
    .mlab-cell.is-featured.tone-violet { background: rgba(168,85,247,0.22); border-color: #a855f7; color: ${s?"#f3e8ff":"#6b21a8"}; box-shadow: 0 0 8px rgba(168,85,247,0.26); }
    .mlab-cell.is-featured.tone-coral { background: rgba(227,110,69,0.22); border-color: #e36e45; color: ${s?"#ffedd5":"#9a3412"}; box-shadow: 0 0 8px rgba(227,110,69,0.26); }
    .mlab-cell.is-featured.tone-amber { background: rgba(245,158,11,0.20); border-color: #f59e0b; color: ${s?"#fef3c7":"#92400e"}; box-shadow: 0 0 8px rgba(245,158,11,0.24); }

    /* \u5E95\u90E8\u7D27\u51D1\u63A7\u5236\u53F0 */
    .mlab-console { display: flex; align-items: flex-end; gap: 9px; margin-top: 8px; padding-top: 7px; border-top: 1px solid ${r}; }
    .mlab-flask-slot { position: relative; width: 52px; height: 60px; flex-shrink: 0; }
    .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
    .flask-svg { width: 100%; height: 100%; overflow: visible; }
    .flask-outline { stroke: ${s?"#7a7e87":"#94a3b8"}; }
    .mlab-burner-glow { position: absolute; left: 6px; right: 6px; bottom: -2px; height: 12px; border-radius: 50%; filter: blur(6px); opacity: 0; transition: opacity 200ms ease; pointer-events: none; }
    .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.55; background: radial-gradient(circle, rgba(244,200,106,0.9), transparent 70%); }
    .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.85; background: radial-gradient(circle, rgba(249,115,22,0.95), transparent 72%); }
    .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 0.96; background: radial-gradient(circle, rgba(192,132,252,0.98), rgba(244,114,182,0.55), transparent 72%); }

    .mlab-controls { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .mlab-slots-line { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .mlab-slots-row { display: flex; gap: 4.5px; flex-shrink: 0; }
    .mlab-slot {
      width: 26px; height: 26px; border-radius: 6.5px;
      border: 1px dashed ${i}; background: ${o};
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
    .mlab-prev-arrow { color: ${s?"#5eead4":"#0f766e"}; font-weight: 700; flex-shrink: 0; }
    .mlab-prev-warn { color: ${s?"#fda4af":"#be123c"}; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .mlab-mini-prog { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .mlab-mini-prog-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 9.5px; }
    .mlab-mini-prog-lbl { color: ${l}; font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .mlab-mini-prog-pct { color: var(--sw-color, #6366f1); font-weight: 800; font-variant-numeric: tabular-nums; flex-shrink: 0; }
    .mlab-mini-prog-track {
      width: 100%; height: 4.5px; border-radius: 999px;
      background: ${s?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.10)"}; overflow: hidden;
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
    .mlab-heat-btn.is-active[data-heat="low"] { background: ${s?"#1e3a5f":"#e0f2fe"}; border-color: rgba(56,189,248,0.45); color: ${s?"#7dd3fc":"#0369a1"}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="medium"] { background: ${s?"#3f331e":"#fef3c7"}; border-color: rgba(245,158,11,0.45); color: ${s?"#fcd34d":"#b45309"}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="high"] { background: ${s?"#4a291f":"#ffedd5"}; border-color: rgba(249,115,22,0.45); color: ${s?"#fdba74":"#c2410c"}; opacity: 1; }
    .mlab-heat-btn.is-active[data-heat="xhigh"] { background: ${s?"#3b1d52":"#f3e8ff"}; border-color: rgba(168,85,247,0.52); color: ${s?"#e9d5ff":"#7e22ce"}; opacity: 1; }
    .mlab-chaos-btn {
      border: 1px solid rgba(244,63,94,0.34); background: rgba(244,63,94,0.10);
      color: ${s?"#fda4af":"#be123c"}; border-radius: 6px; padding: 2.5px 6px;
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
      background: ${s?"rgba(30, 34, 48, 0.96)":"rgba(30, 41, 59, 0.84)"} !important;
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 55%, transparent);
      color: #ffffff !important;
      box-shadow: 0 0 16px color-mix(in srgb, var(--sw-color, #8b5cf6) 28%, transparent);
    }
    .mlab-brew-btn.is-progressing .mlab-brew-fill {
      position: absolute; left: 0; top: 0; bottom: 0; width: 0%;
      background: linear-gradient(90deg, #38bdf8, var(--sw-color, #8b5cf6), var(--sw-accent, #ec4899));
      opacity: ${s?"0.92":"0.88"};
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
      box-shadow: 0 14px 36px rgba(15, 23, 42, ${s?"0.68":"0.18"});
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
  `}function Qo(s){let e=s?"rgba(20, 22, 29, 0.96)":"rgba(255, 255, 255, 0.98)",o=s?"rgba(255, 255, 255, 0.12)":"rgba(148, 163, 184, 0.28)",n=s?"#eceef2":"#0f172a";return`
    *, *::before, *::after { box-sizing: border-box; }
    .menu {
      position: fixed; pointer-events: auto; min-width: 184px; padding: 5px; border-radius: 12px;
      background: ${e}; border: 1px solid ${o};
      box-shadow: 0 18px 44px rgba(0, 0, 0, ${s?"0.58":"0.16"});
      color: ${n};
      font: 500 11.5px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    button {
      width: 100%; text-align: left; border: none; background: transparent; color: ${n};
      padding: 6.5px 9.5px; border-radius: 7.5px; cursor: pointer;
      display: flex; justify-content: space-between; font: inherit;
    }
    button:hover { background: rgba(20, 184, 166, 0.15); color: ${s?"#5eead4":"#0f766e"}; }
    hr { border: none; border-top: 1px solid ${o}; margin: 4px 0; }
  `}function so(){for(let s of Do)for(let e of document.querySelectorAll(`#${s}`))e.remove();for(let s of document.querySelectorAll(`[${Se}]`))s.remove()}function Zo(){let s=window.__AGY_PRISM_L2_CONFIG__;if(!s)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}so();let e=[],o=(g,M,T,k)=>{g.addEventListener(M,T,k),e.push(()=>g.removeEventListener(M,T,k))},n=null,t=null,a=null,i=null,r=null,l=null,c=null,d=null,p=null,u=null,b=null,x="",w="",m=Ke.map(g=>g.id),$=Ct(Jt,m,"vial"),v="comp",h="total",f=Ct(eo,["line","bar"],"line"),y=Ct(to,["tokens","requests","cost"],"tokens"),E="all",z="requests",I=new WeakSet,R=$e(s.themeMode),G=document.createElement("style");if(G.id=ao,G.textContent=oo(R,s.flags.theme,s.themeMode,s.accentPreset),document.head.appendChild(G),e.push(()=>G.remove()),s.flags.theme&&s.themeMode==="aurora"&&s.motionLevel!=="off"){let g=document.createElement("div");g.id=co,g.style.cssText="position:fixed;inset:0 0 auto 0;height:2px;pointer-events:none;z-index:2147482400;background:linear-gradient(90deg,transparent 0%,#38bdf8 26%,#a78bfa 52%,#34d399 78%,transparent 100%);opacity:0.75;filter:drop-shadow(0 0 8px rgba(56,189,248,0.45));",document.body.appendChild(g),e.push(()=>g.remove())}let V=null;s.flags.mascot&&(V=new et({species:s.flags.mascotSpecies||"prism-sprite",duo:!!s.flags.mascotDuo,isDark:R,animated:s.motionLevel!=="off"}),e.push(()=>{V?.destroy(),V=null}));let _=0,C=null,O=()=>{let g=document.title.replace(/^\(\d+\)\s+/,"");document.title=_>0?`(${_}) ${g}`:g},L=()=>{_>0&&(_=0,O())};o(window,"focus",L),o(document,"visibilitychange",()=>{document.hidden||L()}),e.push(()=>{_=0,O()});let Z=new Je;if(s.customLocalePack&&Ut(s.customLocalePack),s.localization?.enabled&&s.localization.translateHostUi&&s.localization.locale!=="en"){let g=s.customLocalePack&&s.customLocalePack.code.toLowerCase()===s.localization.locale.toLowerCase()?s.customLocalePack:Wt(s.localization.locale);Z.apply(g)}window.__agyPrismLayer2GetI18nStats=()=>Z.getStats(),e.push(()=>{Z.destroy(),delete window.__agyPrismLayer2GetI18nStats});let ie=()=>{let g=document.querySelector('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]');return st(g)?.conversationId},j=(g=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let M=ie();M&&(x=M),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:s.docGen,type:"pull_metrics",forceRefresh:g,conversationId:M}))}catch{}},te=()=>{d?.destroy(),d=null,c=null,w="",a&&(a.setAttribute("aria-expanded","false"),a=null),i=null,r=null,l=null,t&&(t.remove(),t=null)},ce=()=>{u?.destroy(),u=null,p&&(p.remove(),p=null);for(let g of document.querySelectorAll(`#${nt}`))g.remove()},pe=()=>{b&&(b.remove(),b=null)};e.push(te,ce,pe);let ze=(g,M,T,k)=>{if(t&&a===g&&l===k){te();return}t&&te(),ce(),pe();let F=document.createElement("div");F.id=io,F.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none;";let B=F.attachShadow({mode:"open"});document.body.appendChild(F),t=F,a=g,i=M,r=T,l=k,g.setAttribute("aria-expanded","true");let q=()=>{if(!l)return;let X=$e(s.themeMode),Y=n?.session??null,re=(Y?.modelName&&Y.modelName!=="Unknown"?Y.modelName:"")||(r?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",K=M.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),Q=K?K.getBoundingClientRect():M.getBoundingClientRect(),oe=Math.min(Tt(l),window.innerWidth-24),ne=Q.left+(Q.width-oe)*.5,ee=Math.max(12,Math.min(window.innerWidth-oe-12,ne)),J=Math.max(12,window.innerHeight-Q.top+10),se=Math.max(280,Math.min(Xt,window.innerHeight-32,Q.top-18)),de=Kt({kind:l,isDark:X,session:Y,taskProgress:n?.taskProgress??null,quotaGroups:n?.groups??[],quotaState:n?.quotaState??"unknown",modelLabel:re,vizStyle:$,subTrack:v,trendMode:h,speedChart:f,heatmapMetric:y,usageFilter:E,usageView:z,compactNotice:w});d?.destroy(),d=null,B.innerHTML=`
        <style>${Qt(X,l)}</style>
        <section class="cv-panel" data-pop-kind="${l}" style="left:${ee}px;bottom:${J}px;height:${se}px;" role="dialog">
          <div class="cv-body">${de}</div>
        </section>
      `;for(let S of B.querySelectorAll("[data-pop-switch]"))S.addEventListener("click",()=>{let A=S.dataset.popSwitch;!A||A===l||(l=A,q())});if(l==="speed"){let S=B.querySelector('[data-speed-interactive="1"]'),A=S?.querySelector("svg"),ae=S?.querySelector(".cv-speed-tip"),D=S?.querySelector(".cv-crosshair"),me=S?[...S.querySelectorAll(".cv-speed-hit")]:[];if(S&&A&&ae&&me.length>0){let ye=Number(S.dataset.vbW||"510"),Ee=Number(S.dataset.vbH||"78"),be=null,Ue=()=>{be&&(be.classList.remove("is-hovered"),be=null),D&&(D.style.display="none"),ae.style.display="none"};S.addEventListener("pointermove",Be=>{let ge=A.getBoundingClientRect();if(ge.width<=0||ge.height<=0)return;let rt=(Be.clientX-ge.left)/ge.width*ye,he=null,Pt=1/0;for(let Lt of me){let mo=Number(Lt.dataset.ptX||"0"),At=Math.abs(mo-rt);At<Pt&&(Pt=At,he=Lt)}if(!he)return;be!==he&&(be?.classList.remove("is-hovered"),be=he,be.classList.add("is-hovered"));let lt=Number(he.dataset.ptX||"0"),po=Number(he.dataset.ptY||"20");D&&(D.setAttribute("x1",lt.toFixed(1)),D.setAttribute("x2",lt.toFixed(1)),D.style.display="");let ho=Math.max(82,Math.min(ge.width-82,lt/ye*ge.width)),uo=Math.max(30,po/Ee*ge.height-6);ae.innerHTML=`<div>\u7B2C <strong>#${he.dataset.ptIdx}</strong> \u8F6E ${he.dataset.ptClock||""} \xB7 <strong>${he.dataset.ptTps} tok/s</strong></div><div>\u9996\u5B57 ${he.dataset.ptTtft} \xB7 \u8017\u65F6 ${he.dataset.ptDur} \xB7 \u8F93\u51FA ${he.dataset.ptOut}</div>`,ae.style.left=`${ho.toFixed(1)}px`,ae.style.top=`${uo.toFixed(1)}px`,ae.style.display="block"}),S.addEventListener("pointerleave",Ue)}}if(l==="context"){let S=B.querySelector('[data-viz-stage="1"]');S&&(d=new Ye(S,$),d.update({pct:Y?.contextUsagePercent??0,usedTokens:Y?.contextUsedTokens??0,maxTokens:Y?.contextMaxTokens??0,cacheHitRate:Y?.cacheHitRate??0,categories:Y?.categories??[],isDark:X,animated:s.vialAnimation}))}B.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>j(!0)),B.querySelector('[data-act="close"]')?.addEventListener("click",()=>te()),B.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{let S=r||i||M;te(),Me(S)}),B.querySelector('[data-act="compact"]')?.addEventListener("click",()=>{let S=jo(i||M);S.ok?te():(w=S.message,q())});for(let S of B.querySelectorAll("[data-viz]"))S.addEventListener("click",()=>{let A=S.dataset.viz;!A||A===$||($=A,Et(Jt,A),q())});for(let S of B.querySelectorAll("[data-subtrack]"))S.addEventListener("click",()=>{let A=S.dataset.subtrack;!A||A===v||(v=A,q())});for(let S of B.querySelectorAll("[data-trend]"))S.addEventListener("click",()=>{let A=S.dataset.trend;!A||A===h||(h=A,q())});for(let S of B.querySelectorAll("[data-speedchart]"))S.addEventListener("click",()=>{let A=S.dataset.speedchart;!A||A===f||(f=A,Et(eo,A),q())});for(let S of B.querySelectorAll("[data-hm]"))S.addEventListener("click",()=>{let A=S.dataset.hm;!A||A===y||(y=A,Et(to,A),q())});for(let S of B.querySelectorAll("[data-ufilter]"))S.addEventListener("click",()=>{let A=S.dataset.ufilter;!A||A===E||(E=A,z!=="requests"&&(z="requests"),q())});for(let S of B.querySelectorAll("[data-uview]"))S.addEventListener("click",()=>{let A=S.dataset.uview;!A||A===z||(z=A,q())})};c=q,q(),j(!1)},Me=g=>{if(p){ce();return}te(),pe(),g.getAttribute("aria-expanded")==="true"&&document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:!0}));for(let ee of document.querySelectorAll(`#${nt}`))ee.remove();let M=$e(s.themeMode),T=document.createElement("div");T.id=nt,T.style.cssText="position:fixed;inset:0;z-index:2147483050;pointer-events:none;";let k=T.attachShadow({mode:"open"}),F=document.createElement("style");F.textContent=Xo(M);let B=document.createElement("div");B.className="mlab-popup";let q=g.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),X=g.getBoundingClientRect(),Y=q?q.getBoundingClientRect():X,re=Math.min(548,window.innerWidth-24),K=Y.left+(Y.width-re)*.5,Q=Math.max(12,Math.min(window.innerWidth-re-12,K)),oe=Math.max(12,window.innerHeight-Y.top+10);B.style.left=`${Q}px`,B.style.bottom=`${oe}px`,k.appendChild(F),k.appendChild(B),document.body.appendChild(T),p=T,u=new Ze(B,{onModelPicked:(ee,J,se,de)=>{let S=Vo(g,{targetLabel:ee,targetModelId:de,targetEffort:J});return S.ok&&window.setTimeout(()=>j(!0),160),S},onClose:()=>ce()}),u.setAnimated(!0);let ne=st(g);if(n?.models&&u.setModels(n.models),ne&&ne.modelOptions.length>0){let ee=ne.modelOptions.filter(se=>!!se.label&&!se.disabled).map(se=>{let de=se.quotaInfo,S=typeof de?.remainingFraction=="number"?Number((Math.max(0,Math.min(1,de.remainingFraction))*100).toFixed(1)):null;return{label:String(se.label||""),modelId:se.modelId?String(se.modelId):void 0,tagTitle:se.tagTitle?String(se.tagTitle):void 0,remainingPercent:S}}),J=ne.selectedModel?.label||g.getAttribute("data-model-label")||(g.textContent||"").trim();u.setHostModelChoices(ee,J)}j(!1)},Te=null,Ce=null,Ae=(g=!1)=>{if(Ce!==null&&(cancelAnimationFrame(Ce),Ce=null),!Te)return;let M=Te;Te=null,g&&M.shadowRoot?(M.shadowRoot.querySelector(".hold-frame")?.classList.add("is-burst"),M.shadowRoot.querySelector(".hold-pill")?.classList.add("is-burst"),window.setTimeout(()=>M.remove(),200)):M.remove()};e.push(()=>Ae(!1));let Oe=g=>{Ae(!1);let M=$e(s.themeMode),T=g.getBoundingClientRect(),k=document.createElement("div");k.id=ro,k.style.cssText="position:fixed;inset:0;z-index:2147483080;pointer-events:none;";let F=k.attachShadow({mode:"open"}),B=6.2,q=2*Math.PI*B,X=Math.max(78,Math.min(window.innerWidth-78,T.left+T.width*.5)),Y=Math.max(8,T.top-32);F.innerHTML=`
      <style>${Ko(M)}</style>
      <div class="hold-frame" style="left:${T.left-2}px;top:${T.top-2}px;width:${T.width+4}px;height:${T.height+4}px;">
        <div class="hold-bar-track"><div class="hold-bar-fill"></div></div>
      </div>
      <div class="hold-pill" style="left:${X}px;top:${Y}px;">
        <svg class="hold-ring" viewBox="0 0 16 16" aria-hidden="true">
          <defs>
            <linearGradient id="holdGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#38bdf8" />
              <stop offset="50%" stop-color="#8b5cf6" />
              <stop offset="100%" stop-color="#ec4899" />
            </linearGradient>
          </defs>
          <circle class="tr" cx="8" cy="8" r="${B}" />
          <circle class="fg" cx="8" cy="8" r="${B}" stroke="url(#holdGrad)" stroke-dasharray="${q.toFixed(2)}" stroke-dashoffset="${q.toFixed(2)}" transform="rotate(-90 8 8)" />
        </svg>
        <span>\u5143\u7D20\u9009\u62E9\u5668</span>
        <span class="hold-pct">0%</span>
      </div>
    `,document.body.appendChild(k),Te=k;let re=F.querySelector(".hold-bar-fill"),K=F.querySelector(".hold-ring .fg"),Q=F.querySelector(".hold-pct");return oe=>{let ne=Math.max(0,Math.min(1,oe));re&&(re.style.width=`${(ne*100).toFixed(1)}%`),K&&K.setAttribute("stroke-dashoffset",(q*(1-ne)).toFixed(2)),Q&&(Q.textContent=`${Math.round(ne*100)}%`)}},qe=g=>{let M=g;for(let T=0;T<5;T++){let k=M.parentElement;if(!k||k===document.body)break;let F=getComputedStyle(k);if((F.display==="flex"||F.display==="inline-flex")&&F.flexDirection!=="column"&&F.flexDirection!=="column-reverse")return{container:k,anchorNode:M};M=k}return g.parentElement?{container:g.parentElement,anchorNode:g}:null},Ge=(g,M)=>{let T=g.shadowRoot?.querySelector(".bar");if(!T)return;let k=M?.getBoundingClientRect().width||window.innerWidth;T.dataset.density=k<420?"minimal":k<520?"compact":"full"},He=g=>{let M=g.shadowRoot;if(!M)return;let T=$e(s.themeMode),k=n?.session,F=!!(k&&k.contextMaxTokens>0),B=k?.contextUsagePercent??0,q=k?.contextUsedTokens??0,X=k?.contextMaxTokens??0,Y=k?.streamingTps??null,K=2*Math.PI*6.5,Q=M.querySelector(".unit-ctx"),oe=M.querySelector(".ctx-ring-fg"),ne=M.querySelector(".ctx-val");if(oe)if(!F)oe.setAttribute("stroke-dasharray","3.4 3.41"),oe.setAttribute("stroke-dashoffset","0"),oe.setAttribute("stroke",T?"#d4d4d8":"#64748b");else{let me=Math.max(.02,Math.min(1,B/100)),ye=ve(B).mid;oe.setAttribute("stroke-dasharray",K.toFixed(2)),oe.setAttribute("stroke-dashoffset",(K*(1-me)).toFixed(2)),oe.setAttribute("stroke",ye)}ne&&(ne.textContent=F?`${Math.round(B)}%`:"--%"),Q&&(Q.title=F?`\u5F53\u524D\u4E0A\u4E0B\u6587\uFF1A${B}%\uFF08${H(q)} / ${H(X)}\uFF09\xB7 \u7F13\u5B58\u547D\u4E2D ${k?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u4E0A\u4E0B\u6587\u76D1\u63A7`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA \xB7 \u70B9\u51FB\u67E5\u770B");let ee=M.querySelector(".unit-speed"),J=M.querySelector(".speed-val");J&&(J.textContent=Y!==null?`${Y} tok/s`:"-- tok/s"),ee&&(ee.title=Y!==null?`\u8F93\u51FA\u901F\u5EA6\uFF1A${Y} tok/s${k?.peakTps?`\uFF08\u5CF0\u503C ${k.peakTps} tok/s\uFF09`:""}${k?.avgTtftMs?` \xB7 \u9996\u5B57 ${k.avgTtftMs}ms`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u8D8B\u52BF\u56FE`:"\u7B49\u5F85\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 \xB7 \u70B9\u51FB\u67E5\u770B\u901F\u5EA6\u9762\u677F");let se=M.querySelector(".unit-tokens"),de=M.querySelector(".tokens-val"),S=k?k.totalInputTokens+k.totalCacheReadTokens+k.totalOutputTokens:0;de&&(de.textContent=S>0?H(S):"--"),se&&(se.title=k&&S>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${H(S)}\uFF08\u4F30 ${ue(k.estimatedCostUsd)}\uFF09\xB7 \u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6");let A=M.querySelector(".unit-task"),ae=M.querySelector(".task-val"),D=n?.taskProgress??null;if(A){A.style.display=s.flags.taskProgress===!1?"none":"";let me=!!(D&&(D.phase==="thinking"||D.phase==="running_tool"||D.phase==="waiting_subagent"));A.classList.toggle("is-running",me),A.classList.toggle("is-done",D?.phase==="completed"),A.classList.toggle("is-err",D?.phase==="error");let ye=D?Math.max(0,Math.floor((me?Math.max(D.elapsedMs,Date.now()-D.startedAtMs):D.elapsedMs)/1e3)):0,Ee=`${Math.floor(ye/60)}:${String(ye%60).padStart(2,"0")}`;ae&&(!D||D.phase==="idle"&&D.totalSteps===0&&D.toolCallCount===0?ae.textContent="\u5F85\u547D":D.totalSteps>0?ae.textContent=me?`${D.completedSteps}/${D.totalSteps} \xB7 ${Ee}`:`${D.completedSteps}/${D.totalSteps}`:me?ae.textContent=`${D.toolCallCount>0?`${D.toolCallCount}\u6B65`:"\u601D\u8003"} \xB7 ${Ee}`:D.phase==="error"?ae.textContent="\u5F02\u5E38":ae.textContent=D.toolCallCount>0?`\u5B8C\u6210 ${D.toolCallCount}\u6B65`:"\u5DF2\u5B8C\u6210"),A.title=D?`\u4EFB\u52A1\u8FDB\u5EA6\uFF1A${D.headline}${D.subline?`\uFF08${D.subline}\uFF09`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u5B8C\u6574\u6E05\u5355\u4E0E\u6B65\u9AA4\u65F6\u95F4\u8F74`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u5BF9\u8BDD\u4EFB\u52A1\u8FDB\u5EA6\u4E0E\u6B65\u9AA4\u65F6\u95F4\u8F74"}},at=()=>{if(s.flags.codeFold)for(let g of document.querySelectorAll('[data-testid="agent-response"] pre')){if(g.dataset.agyFoldBound==="1")continue;let M=(g.textContent||"").split(`
`).length;if(M<36)continue;g.dataset.agyFoldBound="1";let T=g.previousElementSibling,k=document.createElement("button");k.type="button",k.className="agy-prism-code-fold-btn",k.textContent=`\u6298\u53E0 (${M}\u884C)`,k.addEventListener("click",()=>{let F=g.classList.toggle("agy-prism-code-folded");k.textContent=F?`\u5C55\u5F00 (${M}\u884C)`:`\u6298\u53E0 (${M}\u884C)`}),T&&T.tagName!=="PRE"&&T.clientHeight>0&&T.clientHeight<48?T.appendChild(k):g.parentElement?.insertBefore(k,g)}},De=()=>{let g=document.querySelectorAll('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]'),M=$e(s.themeMode),T=null;for(let k of g){if(k.closest('[data-testid="subagent-tab-conversation"]'))continue;let F=k.getBoundingClientRect();if(F.width===0&&F.height===0)continue;let B=st(k)?.conversationId;B&&x&&B!==x&&(x=B,j(!1));let q=k.closest('.surface-composer-card, [data-testid="agent-input-box"]');if(q&&!T&&(T=q),!s.flags.vial)continue;let X=qe(k);if(!X)continue;let{container:Y,anchorNode:re}=X,K=Y.querySelector(`:scope > [${Se}]`);if(!K){q?.querySelectorAll(`[${Se}]`).forEach(ee=>ee.remove()),K=document.createElement("span"),K.setAttribute(Se,"1"),K.style.cssText="display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;";let Q=K.attachShadow({mode:"open"});Q.innerHTML=`
          <style>${no(M)}</style>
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
        `,re.insertAdjacentElement("afterend",K);let oe=K,ne=(ee,J)=>{let se=Q.querySelector(ee);se?.addEventListener("click",de=>{de.stopPropagation(),ze(se,oe,k,J)})};if(ne(".unit-ctx","context"),ne(".unit-speed","speed"),ne(".unit-tokens","usage"),ne(".unit-task","task"),q&&typeof ResizeObserver<"u"&&!I.has(q)){I.add(q);let ee=new ResizeObserver(()=>{let J=Y.querySelector(`:scope > [${Se}]`);J&&Ge(J,q),V?.syncAnchor(q)});ee.observe(q),e.push(()=>ee.disconnect())}}Ge(K,q),He(K)}V?.syncAnchor(T),at()};{let T=null,k=!1,F=!1,B=!1,q=!1,X=null,Y=0,re=0,K=0,Q=null,oe=null,ne=S=>{let A=S.target;if(!(A instanceof Element))return null;let ae=A.closest('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]');return!ae||ae.closest('[data-testid="subagent-tab-conversation"]')?null:ae},ee=()=>{q=!0,X!==null&&window.clearTimeout(X),X=window.setTimeout(()=>{q=!1,X=null},450)},J=(S=!1)=>{k=!1,Q!==null&&(window.clearTimeout(Q),Q=null),oe=null,T&&(T.removeAttribute("data-agy-prism-pressing"),T=null),Ae(S)},se=()=>{if(!k||B||!T)return;let S=T;B=!0,ee(),oe?.(1),J(!0),Me(S)};e.push(()=>{J(!1),X!==null&&(window.clearTimeout(X),X=null)}),o(document,"mousedown",S=>{ne(S)&&S.stopPropagation()},!0),o(document,"pointerdown",S=>{let A=typeof S.composedPath=="function"?S.composedPath():[S.target],ae=t?A.includes(t):!1,D=A.some(Be=>Be instanceof HTMLElement&&Be.hasAttribute(Se)),me=p?A.includes(p):!1,ye=b?A.includes(b):!1,Ee=ne(S);t&&!ae&&!D&&te(),p&&!me&&ce(),b&&!ye&&pe();let be=S;if(!Ee||be.button!==0)return;S.stopPropagation(),J(!1),T=Ee,k=!0,F=!1,B=!1,q=!1,Y=be.clientX,re=be.clientY,K=performance.now(),Ee.setAttribute("data-agy-prism-pressing","1"),Q=window.setTimeout(()=>se(),460);let Ue=Be=>{if(!k||!T)return;let ge=Be-K;ge>=80&&!oe&&(F=!0,oe=Oe(T));let rt=Math.min(1,Math.max(0,(ge-80)/380));if(oe?.(rt),ge>=460){se();return}Ce=requestAnimationFrame(Ue)};Ce=requestAnimationFrame(Ue)},!0),o(window,"pointermove",S=>{if(!k)return;let A=S;Math.hypot(A.clientX-Y,A.clientY-re)>10&&(F&&ee(),J(!1))},!0);let de=S=>{if(!(!k&&!B))if(k&&!B){let A=performance.now()-K,ae=F||A>=120;J(!1),ae&&ee()}else B&&(B=!1,S.preventDefault(),S.stopPropagation())};o(window,"pointerup",de,!0),o(window,"mouseup",de,!0),o(window,"pointercancel",()=>{k&&(F&&ee(),J(!1))},!0),o(window,"blur",()=>{k&&J(!1)}),o(window,"wheel",()=>{k&&(F&&ee(),J(!1))},{capture:!0,passive:!0}),o(document,"contextmenu",()=>{k&&J(!1)},!0),o(document,"click",S=>{if(!q)return;ne(S)&&(q=!1,X!==null&&(window.clearTimeout(X),X=null),S.preventDefault(),S.stopPropagation())},!0),o(document,"keydown",S=>{S.key==="Escape"&&(k&&J(!1),te(),ce(),pe())},!0)}if(s.themeMode==="host"){let g=$e(s.themeMode),M=new MutationObserver(()=>{let T=$e(s.themeMode);if(T!==g){g=T,G.textContent=oo(T,s.flags.theme);for(let k of document.querySelectorAll(`[${Se}]`)){let F=k.shadowRoot?.querySelector("style");F&&(F.textContent=no(T))}t&&c&&c()}});document.body&&M.observe(document.body,{attributes:!0,attributeFilter:["class","data-theme"]}),M.observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),e.push(()=>M.disconnect())}if(s.flags.contextMenuBtw){let g=M=>{let T=document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');if(T){T.focus();try{document.execCommand("insertText",!1,`${M} `)}catch{T.textContent=`${M} `,T.dispatchEvent(new Event("input",{bubbles:!0}))}}};o(document,"contextmenu",M=>{let T=M,k=window.getSelection?String(window.getSelection()||"").trim():"";if(!k)return;T.preventDefault(),pe();let F=document.createElement("div");F.id=lo,F.style.cssText="position:fixed;inset:0;z-index:2147483100;pointer-events:none;";let B=F.attachShadow({mode:"open"}),q=Math.min(window.innerWidth-200,T.clientX),X=Math.min(window.innerHeight-210,T.clientY);B.innerHTML=`
        <style>${Qo($e(s.themeMode))}</style>
        <div class="menu" style="left:${q}px;top:${X}px;">
          <button type="button" data-act="copy"><span>\u590D\u5236\u9009\u4E2D\u6587\u672C</span><span>\u2318C</span></button>
          <button type="button" data-act="btw"><span>\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE</span><span>\u2726</span></button>
          <hr/>
          <button type="button" data-act="/plan"><span>\u586B\u5165 /plan</span><span>\u89C4\u5212</span></button>
          <button type="button" data-act="/compact"><span>\u586B\u5165 /compact</span><span>\u538B\u7F29</span></button>
          <button type="button" data-act="/learn"><span>\u586B\u5165 /learn</span><span>\u6C89\u6DC0</span></button>
          <button type="button" data-act="/grill-me"><span>\u586B\u5165 /grill-me</span><span>\u8BC4\u5BA1</span></button>
        </div>
      `,document.body.appendChild(F),b=F,B.querySelector(".menu")?.addEventListener("click",Y=>{let re=Y.target?.closest("button[data-act]");if(!re)return;let K=re.dataset.act||"";if(K==="copy")navigator.clipboard?.writeText(k).catch(()=>{});else if(K==="btw"){let Q=document.querySelector('[data-testid="selection-btw-button"]');Q?Q.click():g(`/btw \u5173\u4E8E\u300C${k.slice(0,120)}\u300D\uFF1A`)}else K.startsWith("/")&&g(K);pe()})})}window.__agyPrismLayer2PushTelemetry=g=>{n=g;for(let F of document.querySelectorAll(`[${Se}]`))He(F);t&&c&&c(),u&&g.models&&u.setModels(g.models);let M=g.taskProgress??null,T=!!(M&&(M.phase==="thinking"||M.phase==="running_tool"||M.phase==="waiting_subagent"));if((C==="thinking"||C==="running_tool"||C==="waiting_subagent")&&M?.phase==="completed")s.flags.unreadBadge&&(document.hidden||!document.hasFocus())&&(_++,O()),V?.setMood("celebrate","\u4EFB\u52A1\u5B8C\u6210 \u2726");else if(T)V?.setMood("working");else{let F=s.lowThresholdPercent??20,B=(g.groups??[]).reduce((re,K)=>{let Q=K.primaryBucket?.remainingPercent;return typeof Q=="number"&&Q<re?Q:re},100),q=g.session?.contextUsagePercent??0,X="idle",Y="";B<=F?(X="low_quota",Y=`\u26A1 \u989D\u5EA6\u4EC5\u5269 ${Math.round(B)}%`):q>=80&&(X="low_quota",Y=`\u{1F4A7} \u4E0A\u4E0B\u6587 ${Math.round(q)}% \u5EFA\u8BAE\u538B\u7F29`),V?.setMood(X,Y)}C=M?.phase??null},e.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let Re=!1,it=new MutationObserver(()=>{Re||(Re=!0,window.setTimeout(()=>{Re=!1,De()},180))});it.observe(document.body,{childList:!0,subtree:!0}),e.push(()=>it.disconnect());let P=window.setInterval(()=>{let g=n?.taskProgress;if(g&&(g.phase==="thinking"||g.phase==="running_tool"||g.phase==="waiting_subagent")){for(let T of document.querySelectorAll(`[${Se}]`))He(T);if(t&&l==="task"&&g){let T=t.shadowRoot?.querySelector("[data-task-elapsed-start]"),k=Number(T?.dataset.taskElapsedStart||"0");if(T&&k>0){let F=Math.max(0,Math.floor((Date.now()-k)/1e3));T.textContent=`${Math.floor(F/60)}:${String(F%60).padStart(2,"0")}`}}}},1e3);e.push(()=>window.clearInterval(P));let N=0,W=window.setInterval(()=>{N++;let g=n?.taskProgress;(!!document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]')||!!(g&&(g.phase==="thinking"||g.phase==="running_tool"||g.phase==="waiting_subagent"))||N>=15)&&(N=0,j(!1))},3500);e.push(()=>window.clearInterval(W)),o(window,"resize",()=>{let g=document.querySelector('.surface-composer-card, [data-testid="agent-input-box"]');V?.syncAnchor(g)}),De(),window.setTimeout(()=>j(!1),120),window.__agyPrismLayer2Cleanup=()=>{for(;e.length>0;)try{e.pop()?.()}catch{}so();for(let g of document.querySelectorAll(`[${Zt}]`))g.removeAttribute(Zt);delete window.__agyPrismLayer2Cleanup}}Zo();})();
