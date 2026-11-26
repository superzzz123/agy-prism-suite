"use strict";(()=>{var Lt=class{constructor(e,o){this.container=e;let a=`flask-clip-${o}`,t=`flask-grad-${o}`;e.innerHTML=`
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
    `,this.wavePath=e.querySelector(".flask-wave-front"),this.waveBackPath=e.querySelector(".flask-wave-back"),this.bubbleGroup=e.querySelector(".flask-bubble-layer"),this.steamGroup=e.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(e){this.animated=e,e?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(e,o=0){if(this.state={...this.state,...e},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+o+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(e=.85){this.energy=Math.min(1.6,this.energy+e);for(let o=0;o<4;o++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let e=this.container.getBoundingClientRect();return{x:e.left+e.width*.5,y:e.top+e.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=a=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let t=Math.min(.05,(a-e)/1e3);e=a,this.step(t),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(o):this.rafId=null};this.rafId=requestAnimationFrame(o)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(e){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,e*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,e)),this.phase+=e*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<18&&Math.random()<this.state.bubbleRate*.45&&this.bubbles.push({x:28+Math.random()*54,y:110,r:1.2+Math.random()*2.1,vy:18+Math.random()*26+this.state.agitation*20,alpha:.45+Math.random()*.4});let o=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(a=>(a.y-=a.vy*e,a.x+=Math.sin(this.phase+a.y*.15)*6*e,a.y>o+2)),this.state.steamRate>.05&&this.puffs.length<16&&Math.random()<this.state.steamRate*.5&&this.puffs.push({x:55+(Math.random()-.5)*14,y:23,vx:(Math.random()-.5)*14,vy:18+Math.random()*18,r:3.5+Math.random()*4.5,alpha:.55+Math.random()*.3}),this.puffs=this.puffs.filter(a=>(a.x+=a.vx*e,a.y-=a.vy*e,a.r+=7*e,a.alpha-=.48*e,a.alpha>.02&&a.y>-18)),this.drawFrame(o)}drawFrame(e){let o=e||112-this.currentLevel*64,a=1.4+this.energy*3.2+this.state.agitation*2.2,t=(i,n)=>{let r=[];for(let l=10;l<=100;l+=6){let c=o+Math.sin(l*.095+this.phase+i)*a*n+Math.cos(l*.17-this.phase*.7+i)*(a*.42*n);r.push(`${l===10?"M":"L"} ${l.toFixed(1)} ${c.toFixed(1)}`)}return r.push("L 100 116 L 10 116 Z"),r.join(" ")};this.wavePath.setAttribute("d",t(0,1)),this.waveBackPath.setAttribute("d",t(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(i=>`<circle cx="${i.x.toFixed(1)}" cy="${i.y.toFixed(1)}" r="${i.r.toFixed(1)}" fill="rgba(255,255,255,${i.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(i=>`<circle cx="${i.x.toFixed(1)}" cy="${i.y.toFixed(1)}" r="${i.r.toFixed(1)}" fill="rgba(236,242,250,${i.alpha.toFixed(2)})" />`).join("")}};function lt(s){return s>=80?{light:"#fda4af",mid:"#f43f5e",deep:"#be123c",rim:"#ffe4e6",backWave:"rgba(251, 113, 133, 0.36)",glow:"rgba(244, 63, 94, 0.36)",accent:"#fb7185",statusText:"\u4E34\u754C"}:s>=60?{light:"#fde68a",mid:"#f59e0b",deep:"#b45309",rim:"#fef3c7",backWave:"rgba(251, 191, 36, 0.34)",glow:"rgba(245, 158, 11, 0.34)",accent:"#fbbf24",statusText:"\u504F\u9AD8"}:{light:"#67e8f9",mid:"#14b8a6",deep:"#0284c7",rim:"#cffafe",backWave:"rgba(56, 189, 248, 0.32)",glow:"rgba(20, 184, 166, 0.34)",accent:"#2dd4bf",statusText:"\u5145\u88D5"}}var Ct=class{constructor(e,o){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=o?.isDark??this.detectDark(),e.style.cursor="pointer",e.addEventListener("click",this.onClick),e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};onMove=e=>{if(!this.animated)return;let o=this.canvas.getBoundingClientRect();if(o.width<=0)return;let a=((e.clientX-o.left)/o.width-.5)*2;this.targetTilt=Math.max(-1,Math.min(1,a))*.22,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.targetTilt=0,this.wake()};detectDark(){let e=document.documentElement,o=e.getAttribute("data-theme");return e.classList.contains("dark")||o==="dark"||o==="obsidian"?!0:!(e.classList.contains("light")||o==="light"||o==="crystal")}setTheme(e){this.isDark=e,this.render()}setPercent(e,o){let a=Math.max(0,Math.min(100,e)),t=Math.abs(a-this.targetPct);if(this.targetPct=a,this.animated=o,this.initialized?this.energy=Math.min(1.3,this.energy+(t>1?.55:.22)):(this.initialized=!0,this.currentPct=a,this.energy=o?.68:0),!o){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<5&&a>6&&this.spawnBubbles(5),this.render(),this.wake()}ripple(e=.65,o=3){this.animated&&(this.energy=Math.min(1.5,this.energy+e),this.tiltVel+=(Math.random()>.5?1:-1)*e*1.4,this.currentPct>4&&this.spawnBubbles(o),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){let o=this.canvas.clientWidth||72,a=this.canvas.clientHeight||136,t=Math.max(28,o-22),i=(o-t)/2,n=a-10;for(let r=0;r<e&&!(this.bubbles.length>=18);r++)this.bubbles.push({x:i+7+Math.random()*Math.max(8,t-14),y:n-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*5.2);let i=this.currentPct>1?.28:.14;this.energy=Math.max(i,this.energy*Math.pow(.38,t));let r=((this.targetTilt===0?Math.sin(this.phase*.24)*.045:this.targetTilt)-this.tilt)*24;this.tiltVel=(this.tiltVel+r*t)*Math.pow(.16,t),this.tilt+=this.tiltVel*t,this.phase+=t*(2.5+this.energy*3);let l=this.canvas.clientHeight||136,c=14,d=l-10,p=Math.max(40,d-c),u=Math.max(.03,Math.min(.95,this.currentPct/100)),m=d-p*u;this.currentPct>4&&this.bubbles.length<11&&Math.random()<t*(2.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(k=>(k.y-=(k.vy+this.energy*14)*t,k.x+=Math.sin(this.phase*1.4+k.phase)*7*t,k.y>m+3)),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}pickPalette(e){let o=lt(e);return{top:o.light,mid:o.mid,bottom:o.deep,backWave:o.backWave,meniscus:o.rim,halo:o.glow}}traceTestTube(e,o,a,t,i){let n=t/2,r=Math.max(a+8,i-n);e.beginPath(),e.moveTo(o,a),e.lineTo(o,r),e.arc(o+n,r,n,Math.PI,0,!0),e.lineTo(o+t,a),e.closePath()}render(){let e=Math.min(2,window.devicePixelRatio||1),o=this.canvas.clientWidth||72,a=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(o*e)||this.canvas.height!==Math.round(a*e))&&(this.canvas.width=Math.round(o*e),this.canvas.height=Math.round(a*e));let t=this.ctx;t.save(),t.scale(e,e),t.clearRect(0,0,o,a);let i=Math.max(30,Math.min(o-20,48)),n=(o-i)/2,r=n+i,l=14,c=a-10,d=Math.max(40,c-l),p=o/2,u=this.pickPalette(this.currentPct),m=Math.max(.03,Math.min(.95,this.currentPct/100)),k=c-d*m,v=t.createRadialGradient(p,Math.max(k+12,c-i*.45),2,p,c-i*.3,i*.95);v.addColorStop(0,u.halo),v.addColorStop(1,"rgba(0, 0, 0, 0)"),t.save(),t.globalAlpha=this.isDark?.95:.45,t.fillStyle=v,t.fillRect(0,0,o,a),t.restore(),this.traceTestTube(t,n,l,i,c),t.save(),t.clip();let b=t.createLinearGradient(n,0,r,0);this.isDark?(b.addColorStop(0,"rgba(255, 255, 255, 0.08)"),b.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),b.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),b.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(b.addColorStop(0,"rgba(255, 255, 255, 0.92)"),b.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),b.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),b.addColorStop(1,"rgba(255, 255, 255, 0.88)")),t.fillStyle=b,t.fillRect(n-2,l-2,i+4,d+6);let $=1.5+this.energy*3.1,f=F=>(F-p)*this.tilt;t.beginPath(),t.moveTo(n-2,c+4);for(let F=n-2;F<=r+2;F+=2.5){let J=k-1.2+f(F)*-.65+Math.sin(F*.13+this.phase+1.8)*($*.72);t.lineTo(F,J)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=u.backWave,t.fill();let h=t.createLinearGradient(0,k-4,0,c);h.addColorStop(0,u.top),h.addColorStop(.42,u.mid),h.addColorStop(1,u.bottom);let g=[];t.beginPath(),t.moveTo(n-2,c+4);for(let F=n-2;F<=r+2;F+=2){let J=k+f(F)+Math.sin(F*.115+this.phase)*$+Math.cos(F*.21-this.phase*.72)*($*.34);g.push({x:F,y:J}),t.lineTo(F,J)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=h,t.fill();let x=t.createRadialGradient(p-2,c-7,1,p,c-6,i*.56);if(x.addColorStop(0,"rgba(255, 255, 255, 0.34)"),x.addColorStop(1,"rgba(255, 255, 255, 0)"),t.fillStyle=x,t.fillRect(n,c-i,i,i),g.length>2){t.beginPath(),t.moveTo(g[0].x,g[0].y+.4);for(let F=1;F<g.length;F++)t.lineTo(g[F].x,g[F].y+.4);t.strokeStyle=u.meniscus,t.lineWidth=1.65,t.stroke()}for(let F of this.bubbles)t.beginPath(),t.arc(F.x,F.y,F.r,0,Math.PI*2),t.fillStyle=`rgba(255, 255, 255, ${(F.alpha*.42).toFixed(2)})`,t.fill(),t.strokeStyle=`rgba(255, 255, 255, ${F.alpha.toFixed(2)})`,t.lineWidth=.8,t.stroke();let L=t.createLinearGradient(n+3,0,n+13,0);L.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),L.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),L.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=L,t.fillRect(n+3,l+4,10,d-12),t.beginPath(),t.moveTo(r-4.2,l+6),t.lineTo(r-4.2,c-i*.48),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",t.lineWidth=1.15,t.lineCap="round",t.stroke(),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",t.lineWidth=1;for(let F of[.25,.5,.75]){let J=Math.round(c-d*F)+.5,et=F===.5?9:5.5;t.beginPath(),t.moveTo(r-et-2,J),t.lineTo(r-2,J),t.stroke()}t.restore(),this.traceTestTube(t,n,l,i,c),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",t.lineWidth=1.45,t.stroke();let R=i+7,z=p-R/2;t.beginPath(),t.roundRect(z,l-4.5,R,5.5,2.8);let H=t.createLinearGradient(z,0,z+R,0);this.isDark?(H.addColorStop(0,"rgba(226, 232, 240, 0.32)"),H.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),H.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),H.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(H.addColorStop(0,"rgba(148, 163, 184, 0.38)"),H.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),H.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),H.addColorStop(1,"rgba(148, 163, 184, 0.42)")),t.fillStyle=H,t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",t.lineWidth=1,t.stroke();let G=`${Math.round(this.currentPct)}%`;t.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let U=t.measureText(G).width,w=Math.max(30,U+9),O=17,V=l+d*.46-O/2;t.beginPath(),t.roundRect(p-w/2,V,w,O,8.5),t.fillStyle=this.isDark?"rgba(11, 14, 22, 0.64)":"rgba(255, 255, 255, 0.82)",t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",t.lineWidth=.85,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(G,p,V+O/2+.5),t.restore()}};var Pt=[{id:"vial",label:"\u5149\u5B66\u8BD5\u7BA1",short:"\u8BD5\u7BA1",desc:"\u787C\u7845\u5706\u5E95\u73BB\u7483\u8BD5\u7BA1\u4E0E\u5B9E\u65F6\u6DB2\u9762\u5FAE\u6F9C"},{id:"orb",label:"\u6D41\u4F53\u6C34\u7403",short:"\u6C34\u7403",desc:"\u7403\u5F62\u73BB\u7483\u7F69\u5185\u53CC\u5C42\u6D41\u4F53\u6CE2\u4E0E\u7126\u6563\u5149\u6655"},{id:"grid",label:"\u6676\u683C\u77E9\u9635",short:"\u6676\u683C",desc:"10\xD710 \u5149\u5B66\u5FAE\u6676\u683C\u6CE2\u626B\u77E9\u9635\uFF0C\u6BCF\u683C\u4EE3\u8868 1%"},{id:"gauge",label:"\u7CBE\u5BC6\u4EEA\u8868",short:"\u4EEA\u8868",desc:"240\xB0 \u523B\u5EA6\u4EEA\u8868\u5F27\u4E0E\u8109\u51B2\u6E38\u6807\u6D41\u5149"},{id:"prism",label:"\u68F1\u955C\u80FD\u91CF",short:"\u68F1\u955C",desc:"12 \u8282\u591A\u9762\u4F53\u5207\u9762\u6301\u7EED\u5145\u80FD\u6298\u5C04\u67F1"},{id:"rings",label:"\u540C\u5FC3\u53CC\u73AF",short:"\u53CC\u73AF",desc:"\u5916\u73AF\u4E0A\u4E0B\u6587\u5360\u6BD4\u4E0E\u626B\u63CF\u5149\u73AF + \u5185\u73AF\u7F13\u5B58\u547D\u4E2D"},{id:"hourglass",label:"\u6298\u5149\u6C99\u6F0F",short:"\u6C99\u6F0F",desc:"\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\u4E0E\u4E0B\u8154\u6301\u7EED\u4E0B\u843D\u5FAE\u5149\u6D41\u6C99"}];function ot(s,e,o){return Math.max(e,Math.min(o,s))}function se(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function ie(s){let e=Math.abs(s);return e>=1e6?`${(e/1e6).toFixed(1)}M`:e>=1e3?`${(e/1e3).toFixed(1)}K`:`${Math.round(e)}`}function oe(s){let e=s.replace("#",""),o=Number.parseInt(e,16);return[o>>16&255,o>>8&255,o&255]}function Nt(s,e,o){let a=ot(o,0,1),[t,i,n]=oe(s),[r,l,c]=oe(e),d=Math.round(t+(r-t)*a),p=Math.round(i+(l-i)*a),u=Math.round(n+(c-n)*a);return`rgb(${d}, ${p}, ${u})`}function Wt(s,e){let o=ot(e,0,1);return o<=.5?Nt(s.deep,s.mid,o*2):Nt(s.mid,s.light,(o-.5)*2)}var Gt=class{constructor(e,o){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=o,e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.4;tilt=0;tiltVel=0;targetTilt=0;hovering=!1;bubbles=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onMove=e=>{if(!this.animated)return;this.hovering=!0;let o=this.canvas.getBoundingClientRect();if(o.width<=0)return;let a=((e.clientX-o.left)/o.width-.5)*2;this.targetTilt=ot(a,-1,1)*.24,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};onClick=()=>{this.animated&&(this.energy=Math.min(1.4,this.energy+.8),this.tiltVel+=(Math.random()>.5?1:-1)*1.4,this.spawnBubbles(5),this.wake())};update(e,o,a){this.isDark=o;let t=ot(e,0,100);if(this.targetPct=t,this.animated=a,this.initialized?this.energy=Math.min(1.2,this.energy+.25):(this.initialized=!0,this.currentPct=t,this.energy=a?.62:0),!a){this.currentPct=t,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<7&&t>4&&this.spawnBubbles(7),this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){for(let o=0;o<e&&!(this.bubbles.length>=18);o++)this.bubbles.push({x:38+Math.random()*52,y:102-Math.random()*16,r:1.1+Math.random()*1.9,vy:16+Math.random()*22,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.45})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.step(t),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}step(e){this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6.5),this.phase+=e*(2.6+this.energy*2.2),this.energy=Math.max(.32,this.energy*Math.exp(-e*1.1));let a=((this.hovering?this.targetTilt:Math.sin(this.phase*.28)*.065)-this.tilt)*24-this.tiltVel*4.8;this.tiltVel+=a*e,this.tilt+=this.tiltVel*e;let t=52,i=64,n=ot(this.currentPct/100,0,1),r=i+t-n*(t*2);for(let l=this.bubbles.length-1;l>=0;l--){let c=this.bubbles[l];c.y-=c.vy*e,c.x+=Math.sin(this.phase*1.5+c.phase)*6*e,(c.y<r+4||c.y<i-t+4)&&this.bubbles.splice(l,1)}this.currentPct>4&&this.bubbles.length<9&&Math.random()<e*3&&this.spawnBubbles(1)}render(){let a=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(128*a)||this.canvas.height!==Math.round(128*a))&&(this.canvas.width=Math.round(128*a),this.canvas.height=Math.round(128*a));let t=this.ctx;t.setTransform(a,0,0,a,0,0),t.clearRect(0,0,128,128);let i=128/2,n=128/2,r=52,l=lt(this.currentPct),c=ot(this.currentPct/100,0,1),d=.82+Math.sin(this.phase*.8)*.18,p=t.createRadialGradient(i,n+r-4,4,i,n+r-2,r*.92);p.addColorStop(0,l.glow),p.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=d,t.fillStyle=p,t.beginPath(),t.ellipse(i,n+r+1,r*.78,9,0,0,Math.PI*2),t.fill(),t.restore();let u=t.createRadialGradient(i-14,n-16,6,i,n,r);this.isDark?(u.addColorStop(0,"rgba(255,255,255,0.08)"),u.addColorStop(.7,"rgba(15,23,42,0.48)"),u.addColorStop(1,"rgba(2,6,23,0.72)")):(u.addColorStop(0,"rgba(255,255,255,0.96)"),u.addColorStop(.7,"rgba(226,232,240,0.52)"),u.addColorStop(1,"rgba(148,163,184,0.28)")),t.beginPath(),t.arc(i,n,r,0,Math.PI*2),t.fillStyle=u,t.fill(),t.save(),t.beginPath(),t.arc(i,n,r-1.5,0,Math.PI*2),t.clip();let m=n+r-2-c*(r*2-4),k=this.animated?(2.2+this.energy*2.6)*Math.sin(Math.min(1,c*2.2)*Math.PI*.5):.8,v=(f,h,g,x)=>{t.beginPath(),t.moveTo(i-r-4,n+r+6);for(let L=i-r-2;L<=i+r+2;L+=3){let R=(L-i)/r,z=R*this.tilt*16,H=Math.sin(R*3.4+this.phase+f)*k*h+Math.cos(R*5.6-this.phase*.72+f)*k*.38*h,G=m+x+z+H;t.lineTo(L,G)}t.lineTo(i+r+4,n+r+6),t.closePath(),t.fillStyle=g,t.fill()};if(c>.005){v(1.9,.78,l.backWave,-1.8);let f=t.createLinearGradient(i,m-4,i,n+r);f.addColorStop(0,l.light),f.addColorStop(.45,l.mid),f.addColorStop(1,l.deep),v(0,1,f,0),t.beginPath();for(let g=i-r;g<=i+r;g+=3){let x=(g-i)/r,L=x*this.tilt*16,R=Math.sin(x*3.4+this.phase)*k+Math.cos(x*5.6-this.phase*.72)*k*.38,z=m+L+R;g===i-r?t.moveTo(g,z):t.lineTo(g,z)}t.strokeStyle=l.rim,t.globalAlpha=.76,t.lineWidth=1.5,t.stroke(),t.globalAlpha=1;let h=t.createRadialGradient(i+Math.sin(this.phase*.5)*6,n+r-9,2,i,n+r-7,r*.58);h.addColorStop(0,`rgba(255,255,255,${(.32+d*.16).toFixed(2)})`),h.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=h,t.beginPath(),t.ellipse(i,n+r-9,r*.46,8,0,0,Math.PI*2),t.fill();for(let g of this.bubbles)t.beginPath(),t.arc(g.x,g.y,g.r,0,Math.PI*2),t.fillStyle=`rgba(255,255,255,${g.alpha.toFixed(2)})`,t.fill()}t.restore(),t.save(),t.beginPath(),t.arc(i,n,r-3.8,Math.PI*1.08,Math.PI*1.46),t.strokeStyle=this.isDark?"rgba(255,255,255,0.48)":"rgba(255,255,255,0.92)",t.lineWidth=3.2,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(i,n,r-4.5,Math.PI*.14,Math.PI*.38),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(255,255,255,0.52)",t.lineWidth=1.5,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(i,n,r,0,Math.PI*2),t.strokeStyle=this.isDark?"rgba(255,255,255,0.22)":"rgba(100,116,139,0.34)",t.lineWidth=1.4,t.stroke();let b=50,$=23;t.beginPath(),t.roundRect(i-b/2,n-$/2,b,$,11.5),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.74)":"rgba(255, 255, 255, 0.86)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.18)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 12.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,i,n+.5),t.restore()}},Vt=class{constructor(e,o){this.canvas=e;let a=e.getContext("2d");if(!a)throw new Error("2D canvas unavailable");this.ctx=a,this.isDark=o,document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;grains=[];sparks=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};update(e,o,a){this.isDark=o;let t=ot(e,0,100);if(this.targetPct=t,this.animated=a,this.initialized||(this.initialized=!0,this.currentPct=t),!a){this.currentPct=t,this.grains=[],this.sparks=[],this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),document.removeEventListener("visibilitychange",this.onVisibility)}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=a=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(a-e)/1e3));e=a,this.step(t),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}step(e){this.phase+=e*3,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6);let o=64,a=115,t=ot(this.currentPct/100,0,1),i=a-Math.sqrt(t)*42;t<.99&&this.grains.length<14&&Math.random()<e*20&&this.grains.push({y:o,xOff:(Math.random()-.5)*2.4,vy:42+Math.random()*28,r:.9+Math.random()*.85,alpha:.65+Math.random()*.35});for(let n=this.grains.length-1;n>=0;n--){let r=this.grains[n];r.y+=r.vy*e,r.y>=i&&(this.grains.splice(n,1),this.sparks.length<12&&this.sparks.push({x:62+(Math.random()-.5)*4,y:i,vx:(Math.random()-.5)*26,vy:-(10+Math.random()*14),life:1,r:.8+Math.random()*.7}))}for(let n=this.sparks.length-1;n>=0;n--){let r=this.sparks[n];r.x+=r.vx*e,r.y+=r.vy*e,r.vy+=46*e,r.life-=e*2.4,r.life<=0&&this.sparks.splice(n,1)}}render(){let a=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(124*a)||this.canvas.height!==Math.round(128*a))&&(this.canvas.width=Math.round(124*a),this.canvas.height=Math.round(128*a));let t=this.ctx;t.setTransform(a,0,0,a,0,0),t.clearRect(0,0,124,128);let i=124/2,n=13,r=64,l=115,c=34,d=3.4,p=ot(this.currentPct/100,0,1),u=1-p,m=lt(this.currentPct),k=.75+Math.sin(this.phase)*.25,v=()=>{t.beginPath(),t.moveTo(i-c,n),t.lineTo(i+c,n),t.bezierCurveTo(i+c,n+24,i+d,r-13,i+d,r),t.lineTo(i-d,r),t.bezierCurveTo(i-d,r-13,i-c,n+24,i-c,n),t.closePath()},b=()=>{t.beginPath(),t.moveTo(i-d,r),t.lineTo(i+d,r),t.bezierCurveTo(i+d,r+13,i+c,l-24,i+c,l),t.lineTo(i-c,l),t.bezierCurveTo(i-c,l-24,i-d,r+13,i-d,r),t.closePath()},$=t.createRadialGradient(i,l-6,4,i,l-4,38);$.addColorStop(0,m.glow),$.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=.55+k*.35,t.fillStyle=$,t.beginPath(),t.ellipse(i,l-2,34,10,0,0,Math.PI*2),t.fill(),t.restore();let f=this.isDark?"rgba(255,255,255,0.045)":"rgba(241,245,249,0.72)";if(v(),t.fillStyle=f,t.fill(),b(),t.fillStyle=f,t.fill(),u>.01){t.save(),v(),t.clip();let x=Math.pow(u,.72)*(r-n-4),L=r-x,R=t.createLinearGradient(i,L,i,r);R.addColorStop(0,this.isDark?"rgba(148,163,184,0.44)":"rgba(148,163,184,0.52)"),R.addColorStop(1,this.isDark?"rgba(100,116,139,0.22)":"rgba(100,116,139,0.26)"),t.beginPath(),t.moveTo(i-c,L),t.quadraticCurveTo(i,L+3.5+Math.sin(this.phase)*.6,i+c,L),t.lineTo(i+c,r),t.lineTo(i-c,r),t.closePath(),t.fillStyle=R,t.fill(),t.restore()}if(t.save(),b(),t.clip(),p>.01){let x=Math.sqrt(p)*(l-r-4),L=l-x,R=l-x*.56,z=t.createLinearGradient(i,L,i,l);z.addColorStop(0,m.light),z.addColorStop(.48,m.mid),z.addColorStop(1,m.deep),t.beginPath(),t.moveTo(i-c-2,l+2),t.lineTo(i-c-2,R),t.quadraticCurveTo(i,L-4,i+c+2,R),t.lineTo(i+c+2,l+2),t.closePath(),t.fillStyle=z,t.fill(),t.beginPath(),t.moveTo(i-14,R+1),t.quadraticCurveTo(i,L-2,i+14,R+1),t.strokeStyle=m.rim,t.globalAlpha=.48+k*.32,t.lineWidth=1.4,t.stroke(),t.globalAlpha=1}if(p<.99){let x=l-Math.sqrt(p)*(l-r-6);t.strokeStyle=m.light,t.globalAlpha=.36+k*.16,t.lineWidth=1.2,t.beginPath(),t.moveTo(i,r),t.lineTo(i,x),t.stroke(),t.globalAlpha=1;for(let L of this.grains)t.beginPath(),t.arc(i+L.xOff,L.y,L.r,0,Math.PI*2),t.fillStyle=m.rim,t.globalAlpha=L.alpha,t.fill();for(let L of this.sparks)t.beginPath(),t.arc(L.x,L.y,L.r,0,Math.PI*2),t.fillStyle=m.rim,t.globalAlpha=ot(L.life,0,1)*.85,t.fill();t.globalAlpha=1}t.restore();let h=this.isDark?"rgba(255,255,255,0.24)":"rgba(100,116,139,0.38)";v(),t.strokeStyle=h,t.lineWidth=1.3,t.stroke(),b(),t.stroke();let g=t.createLinearGradient(i-c-5,0,i+c+5,0);this.isDark?(g.addColorStop(0,"#475569"),g.addColorStop(.5,"#cbd5e1"),g.addColorStop(1,"#475569")):(g.addColorStop(0,"#94a3b8"),g.addColorStop(.5,"#e2e8f0"),g.addColorStop(1,"#94a3b8")),t.fillStyle=g,t.beginPath(),t.roundRect(i-c-4,n-4,(c+4)*2,4,2),t.roundRect(i-c-4,l,(c+4)*2,4,2),t.fill(),t.beginPath(),t.roundRect(i-22,r-10,44,20,10),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.86)":"rgba(255, 255, 255, 0.92)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 11px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,i,r+.5)}};function Le(s){let e=ot(s.pct,0,100),o=Math.round(e),a=lt(e),t=s.categories,i=s.maxTokens||1,n=[];if(t.length>0&&o>0)for(let c of t){let d=Math.max(1,Math.round(c.tokens/i*100));for(let p=0;p<d&&n.length<o;p++)n.push(`${c.label} \xB7 ${ie(c.tokens)} (${c.percent}%)`)}for(;n.length<o;)n.push(`\u5DF2\u5360\u7528 ${Math.round(e)}%`);let r=s.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-grid-box" title="10\xD710 \u5149\u5B66\u6676\u683C \xB7 \u6BCF\u683C\u4EE3\u8868 1% \u4E0A\u4E0B\u6587">
      <div class="cviz-grid-10">${Array.from({length:100},(c,d)=>{let p=d<o,u=p&&d===o-1,m=Math.floor(d/10),k=d%10,v=o>1?d/(o-1):.5,b=p?Wt(a,v):r,$=p?n[d]:`\u7A7A\u95F2\u683C #${d+1}`,f=((m+k)*.14).toFixed(2),h=p&&s.animated?u?`box-shadow:0 0 7px ${a.light};`:`animation-delay:${f}s;`:"";return`<span class="${p?u?"cviz-cell is-tip":s.animated?"cviz-cell is-wave":"cviz-cell":"cviz-cell"}" style="background:${b};${h}" title="${se($)}"></span>`}).join("")}</div>
      <div class="cviz-mini-foot">
        <span style="color:${a.accent};font-weight:700;">${Math.round(e)}%</span>
        <span>${o}/100 \u683C</span>
      </div>
    </div>
  `}function wt(s,e,o,a){let t=(a-90)*Math.PI/180;return{x:s+o*Math.cos(t),y:e+o*Math.sin(t)}}function Et(s,e,o,a,t){let i=wt(s,e,o,a),n=wt(s,e,o,t),l=t-a>180?1:0;return`M ${i.x.toFixed(2)} ${i.y.toFixed(2)} A ${o} ${o} 0 ${l} 1 ${n.x.toFixed(2)} ${n.y.toFixed(2)}`}function Ce(s){let e=ot(s.pct,0,100),o=lt(e),a=64,t=68,i=48,n=-120,r=240,l=n+e/100*r,c=s.isDark?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)",d=s.isDark?"rgba(255,255,255,0.22)":"rgba(15,23,42,0.22)",p=s.isDark?"#f8fafc":"#0f172a",u=s.isDark?"#989fae":"#64748b",m=Array.from({length:21},($,f)=>{let h=n+f/20*r,g=f%5===0||f===12||f===16,x=wt(a,t,i-(g?10.5:7.5),h),L=wt(a,t,i-5,h),R=f===16?"#fb7185":f===12?"#fbbf24":d;return`<line x1="${x.x.toFixed(1)}" y1="${x.y.toFixed(1)}" x2="${L.x.toFixed(1)}" y2="${L.y.toFixed(1)}" stroke="${R}" stroke-width="${g?1.4:.85}" stroke-linecap="round" />`}).join(""),k=Math.max(n+2,l),v=Et(a,t,i,n,k),b=wt(a,t,i,k);return`
    <svg class="cviz-svg" viewBox="0 0 128 124" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${o.deep}" />
          <stop offset="55%" stop-color="${o.mid}" />
          <stop offset="100%" stop-color="${o.light}" />
        </linearGradient>
      </defs>
      <path d="${Et(a,t,i,n,n+r)}" fill="none" stroke="${c}" stroke-width="8.5" stroke-linecap="round" />
      <path d="${Et(a,t,i,n+r*.6,n+r*.8)}" fill="none" stroke="rgba(245,158,11,0.22)" stroke-width="8.5" />
      <path d="${Et(a,t,i,n+r*.8,n+r)}" fill="none" stroke="rgba(244,63,94,0.26)" stroke-width="8.5" stroke-linecap="round" />
      ${m}
      ${e>.5?`<path d="${v}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="8.5" stroke-linecap="round" />`:""}
      ${e>2&&s.animated?`<path class="cviz-arc-flow" d="${v}" fill="none" stroke="${o.rim}" stroke-width="3" stroke-linecap="round" opacity="0.65" />`:""}
      ${e>.5?`${s.animated?`<circle class="cviz-knob-ping" cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="5" fill="none" stroke="${o.light}" stroke-width="1.6" />`:""}
             <circle cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="4.8" fill="${o.rim}" stroke="${o.mid}" stroke-width="2" />`:""}
      <text x="${a}" y="${t+2}" text-anchor="middle" fill="${p}" font-size="20" font-weight="700">${Math.round(e)}%</text>
      <text x="${a}" y="${t+18}" text-anchor="middle" fill="${o.accent}" font-size="9.5" font-weight="600">${o.statusText}</text>
      <text x="22" y="112" text-anchor="middle" fill="${u}" font-size="8.5">0</text>
      <text x="106" y="112" text-anchor="middle" fill="${u}" font-size="8.5">100</text>
    </svg>
  `}function Ee(s){let e=ot(s.pct,0,100),o=12,a=Math.round(e/100*o),t=lt(e),i=s.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-prism-wrap" title="12 \u8282\u540C\u8272\u7CFB\u5149\u5B66\u68F1\u955C\u6301\u7EED\u5145\u80FD\u67F1">
      <div class="cviz-prism-col">${Array.from({length:o},(r,l)=>{let c=o-1-l,d=c<a,p=d&&c===a-1,u=o>1?c/(o-1):.5,m=Wt(t,u),k=(c*.13).toFixed(2),v=d?`background:linear-gradient(90deg, ${m}, ${Nt(m,t.rim,.25)});box-shadow:inset 0 1px 0 rgba(255,255,255,0.42)${p?`, 0 0 9px ${t.mid}`:""};${s.animated?`animation-delay:${k}s;`:""}`:`background:${i};`;return`<div class="${d?p&&s.animated?"cviz-prism-seg is-top-glow":s.animated?"cviz-prism-seg is-charge":"cviz-prism-seg":"cviz-prism-seg"}" style="${v}"></div>`}).join("")}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${t.accent};">${Math.round(e)}%</span>
        <span>0%</span>
      </div>
    </div>
  `}function He(s){let e=ot(s.pct,0,100),o=ot(s.cacheHitRate,0,100),a=lt(e),t=64,i=64,n=49,r=35,l=2*Math.PI*n,c=2*Math.PI*r,d=s.isDark?"rgba(255,255,255,0.09)":"rgba(15,23,42,0.08)",p=s.isDark?"#f8fafc":"#0f172a",u=s.isDark?"#989fae":"#64748b",m="",k=s.categories;if(k.length>0&&s.maxTokens>0){let f=0,h=k.filter(g=>g.tokens>0);m=h.map((g,x)=>{let L=ot(g.tokens/s.maxTokens,0,1-f);if(L<=.003)return"";let R=Math.max(2,L*l-(h.length>1?1.8:0)),z=-f*l;f+=L;let H=h.length>1?x/(h.length-1):.5,G=Wt(a,.15+H*.75);return`<circle cx="${t}" cy="${i}" r="${n}" fill="none" stroke="${G}" stroke-width="8.5" stroke-dasharray="${R.toFixed(2)} ${(l-R).toFixed(2)}" stroke-dashoffset="${z.toFixed(2)}" transform="rotate(-90 ${t} ${i})"><title>${se(g.label)}: ${ie(g.tokens)} (${g.percent}%)</title></circle>`}).join("")}else if(e>0){let f=e/100*l;m=`<circle cx="${t}" cy="${i}" r="${n}" fill="none" stroke="${a.mid}" stroke-width="8.5" stroke-linecap="round" stroke-dasharray="${f.toFixed(2)} ${(l-f).toFixed(2)}" transform="rotate(-90 ${t} ${i})" />`}let v=o/100*c,b=e/100*360,$=wt(t,i,n,b);return`
    <svg class="cviz-svg" viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="${t}" cy="${i}" r="${n}" fill="none" stroke="${d}" stroke-width="8.5" />
      ${m}
      ${s.animated?`<g class="cviz-orbit-spin" style="transform-origin:${t}px ${i}px;">
               <circle cx="${t}" cy="${i}" r="${n}" fill="none" stroke="${a.rim}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="22 ${(l-22).toFixed(1)}" opacity="0.62" />
             </g>`:""}
      ${e>1&&s.animated?`<circle class="cviz-knob-ping" cx="${$.x.toFixed(1)}" cy="${$.y.toFixed(1)}" r="4.5" fill="none" stroke="${a.light}" stroke-width="1.4" />`:""}
      <circle cx="${t}" cy="${i}" r="${r}" fill="none" stroke="${d}" stroke-width="5.5" />
      ${o>0?`<circle class="${s.animated?"cviz-ring-breathe":""}" cx="${t}" cy="${i}" r="${r}" fill="none" stroke="${a.light}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${v.toFixed(2)} ${(c-v).toFixed(2)}" transform="rotate(-90 ${t} ${i})" opacity="0.72" />`:""}
      <text x="${t}" y="${i-1}" text-anchor="middle" fill="${p}" font-size="17" font-weight="700">${Math.round(e)}%</text>
      <text x="${t}" y="${i+14}" text-anchor="middle" fill="${a.accent}" font-size="9" font-weight="600">\u7F13\u5B58 ${Math.round(o)}%</text>
      <text x="${t}" y="${i+25}" text-anchor="middle" fill="${u}" font-size="8">\u5916\u5360 / \u5185\u7F13</text>
    </svg>
  `}var Ht=class{constructor(e,o){this.container=e;this.style=o}style;vial=null;orb=null;hourglass=null;lastData=null;getStyle(){return this.style}setStyle(e,o){e!==this.style&&(this.teardownActive(),this.style=e);let a=o??this.lastData;a&&this.update(a)}update(e){if(this.lastData=e,this.style==="vial"){if(this.vial)this.vial.setTheme(e.isDark);else{this.container.innerHTML='<canvas class="cviz-vial-canvas" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>';let o=this.container.querySelector("canvas");o&&(this.vial=new Ct(o,{isDark:e.isDark}))}this.vial?.setPercent(e.pct,e.animated);return}if(this.style==="orb"){if(!this.orb){this.container.innerHTML='<canvas class="cviz-orb-canvas" title="\u79FB\u52A8\u9F20\u6807\u6643\u52A8\u6C34\u6676\u7403\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6D41\u4F53\u6CE2"></canvas>';let o=this.container.querySelector("canvas");o&&(this.orb=new Gt(o,e.isDark))}this.orb?.update(e.pct,e.isDark,e.animated);return}if(this.style==="hourglass"){if(!this.hourglass){this.container.innerHTML='<canvas class="cviz-hg-canvas" title="\u6298\u5149\u6C99\u6F0F\uFF1A\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\uFF0C\u4E0B\u8154\u6301\u7EED\u6D41\u6C99"></canvas>';let o=this.container.querySelector("canvas");o&&(this.hourglass=new Vt(o,e.isDark))}this.hourglass?.update(e.pct,e.isDark,e.animated);return}this.teardownActive(),this.style==="grid"?this.container.innerHTML=Le(e):this.style==="gauge"?this.container.innerHTML=Ce(e):this.style==="prism"?this.container.innerHTML=Ee(e):this.style==="rings"&&(this.container.innerHTML=He(e))}destroy(){this.teardownActive(),this.container.innerHTML=""}teardownActive(){this.vial&&(this.vial.destroy(),this.vial=null),this.orb&&(this.orb.destroy(),this.orb=null),this.hourglass&&(this.hourglass.destroy(),this.hourglass=null)}};function ne(s){let e=s?"#989fae":"#64748b",o=s?"rgba(255,255,255,0.08)":"rgba(148,163,184,0.22)";return`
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
  `}var pt=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],Bt=[{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Gemini 4 Neon",familyKey:"neon",matchRegex:/gemini.*neon|\bneon\b/i,excludeRegex:/orchestrator/i},{symbol:"C",tone:"violet",color:"#8b5cf6",accent:"#c4b5fd",displayName:"Gemini 4 Carbon",familyKey:"carbon",matchRegex:/gemini.*carbon|\bcarbon\b/i,excludeRegex:/orchestrator/i},{symbol:"Ar",tone:"mint",color:"#14b8a6",accent:"#5eead4",displayName:"Gemini 4 Argon",familyKey:"argon",matchRegex:/gemini.*argon|\bargon\b/i,excludeRegex:/orchestrator/i},{symbol:"H",tone:"sky",color:"#38bdf8",accent:"#7dd3fc",displayName:"Gemini 4 Hydrogen",familyKey:"hydrogen",matchRegex:/gemini.*hydrogen|\bhydrogen\b|flash[-_\s]?lite/i,excludeRegex:/orchestrator/i},{symbol:"F",tone:"sky",color:"#06b6d4",accent:"#67e8f9",displayName:"Gemini 3.8 Flash",familyKey:"flash",matchRegex:/\bflash\b/i,excludeRegex:/lite/i},{symbol:"O",tone:"amber",color:"#f59e0b",accent:"#fde68a",displayName:"Orchestrator \u7F16\u6392\u5668",familyKey:"orchestrator",matchRegex:/orchestrator/i},{symbol:"Kr",tone:"violet",color:"#a855f7",accent:"#d8b4fe",displayName:"Claude Opus",familyKey:"opus",matchRegex:/claude.*opus|\bopus\b/i},{symbol:"Si",tone:"mint",color:"#10b981",accent:"#6ee7b7",displayName:"Claude Sonnet",familyKey:"sonnet",matchRegex:/claude.*sonnet|\bsonnet\b/i},{symbol:"Xe",tone:"amber",color:"#eab308",accent:"#fef08a",displayName:"GPT-OSS / \u7B2C\u4E09\u65B9",familyKey:"gpt",matchRegex:/gpt|o3|o4|oss/i}],bt={He:{heat:"low",label:"\u6781\u901F\u51B7\u5374 \xB7 \u5207\u81F3 Low"},N:{heat:"low",label:"\u8F7B\u76C8\u60F0\u5316 \xB7 \u5207\u81F3 Low"},B:{heat:"medium",label:"\u7A33\u6001\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Mg:{heat:"medium",label:"\u5E73\u8861\u50AC\u5316 \xB7 \u5207\u81F3 Medium"},Al:{heat:"medium",label:"\u65E5\u5E38\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Ti:{heat:"high",label:"\u9AD8\u5F3A\u589E\u538B \xB7 \u5207\u81F3 High"},Fe:{heat:"high",label:"\u6DF1\u5EA6\u50AC\u5316 \xB7 \u5207\u81F3 High"},Co:{heat:"high",label:"\u84DD\u7130\u63A8\u7406 \xB7 \u5207\u81F3 High"},Au:{heat:"high",label:"\u9AD8\u9636\u7194\u70BC \xB7 \u5207\u81F3 High"},Pt:{heat:"xhigh",label:"\u8D85\u9891\u50AC\u5316 \xB7 \u5207\u81F3 Extra High"},W:{heat:"xhigh",label:"\u6781\u6E29\u805A\u7126 \xB7 \u5207\u81F3 Extra High"},Ir:{heat:"xhigh",label:"\u6781\u9650\u63A8\u5BFC \xB7 \u5207\u81F3 Extra High"}},At=["Ge","Cu","Zn","Ag","Sn","Ga","Zr","Nb"],Yt=new Set(Bt.map(s=>s.symbol)),Dt=new Map(Bt.map(s=>[s.symbol,s])),Ut=new Set(["Li","Na","K","Rb","Cs","Fr"]),jt=new Set(["F","Cl","Br","I","At","Ts"]),Pe=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),re=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),le=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),Be=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function Ae(s){return re.has(s)?"radioactive":Yt.has(s)?"core":Ut.has(s)?"alkali":jt.has(s)?"halogen":Pe.has(s)?"noble":le.has(s)?"metal":"other"}var Mt=Be.map(([s,e,o,a,t,i,n,r,l])=>({z:s,symbol:e,zhName:o,enName:a,mass:t,row:i,col:n,family:Ae(e),familyLabel:r,intro:l,radioactive:re.has(e),heavy:le.has(e)}));var $t=["low","medium","high","xhigh"];function Kt(s){return/\bxhigh\b|extra\s*high|\bmax\b/i.test(s)?"xhigh":/(?<!extra\s)\bhigh\b/i.test(s)?"high":/\bmedium\b|\bmed\b/i.test(s)?"medium":/\blow\b|minimal/i.test(s)?"low":null}function Xt(s){return s.replace(/\((?:extra\s*high|xhigh|high|medium|med|low|minimal|max)\)/gi,"").replace(/\b(?:extra\s*high|xhigh|high|medium|low)\b/gi,"").replace(/\s+/g," ").trim()}function nt(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}var Ft=class{constructor(e,o){this.callbacks=o;e.innerHTML=`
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
    `,this.panelEl=e.querySelector(".mlab-panel"),this.topProgressEl=e.querySelector(".mlab-top-progress"),this.topProgressFillEl=e.querySelector(".mlab-top-progress-fill"),this.activeSymEl=e.querySelector(".mlab-cur-sym"),this.activeNameEl=e.querySelector(".mlab-cur-name"),this.stabilityPillEl=e.querySelector(".mlab-stability-pill"),this.recessTitleEl=e.querySelector(".mlab-recess-brand"),this.recessSubEl=e.querySelector(".mlab-recess-sub"),this.bioCardEl=e.querySelector(".mlab-bio-card"),this.switchHudEl=e.querySelector(".mlab-switch-hud"),this.slotsEl=e.querySelector(".mlab-slots-row"),this.targetPreviewEl=e.querySelector(".mlab-target-preview"),this.brewBtnEl=e.querySelector(".mlab-brew-btn"),this.toastEl=e.querySelector(".mlab-birth-toast"),this.flaskSlotEl=e.querySelector(".mlab-flask-slot");let a=e.querySelector(".mlab-flask-mount");this.flask=new Lt(a,"mlab"),this.panelEl.querySelector(".mlab-close-btn")?.addEventListener("click",()=>{this.callbacks?.onClose?.()}),this.buildGrid(),this.rebuildBindings(),this.renderSlots(),this.bindControls(),this.refreshPreviewAndHeatSupport()}quotaModels=[];hostChoices=[];currentSelectedLabel="";bindingBySymbol=new Map;slots=[];heat="medium";brewing=!1;activeBadgeSymbol="Ne";activeModelTitle="Gemini 4 Neon";flask=null;vialAnimated=!0;autoCloseTimer=null;switchRaf=null;switchGuardTimer=null;pendingCommitOutcome=null;cellByCoord=new Map;cellBySymbol=new Map;panelEl;topProgressEl;topProgressFillEl;activeSymEl;activeNameEl;stabilityPillEl;recessTitleEl;recessSubEl;bioCardEl;switchHudEl;slotsEl;targetPreviewEl;brewBtnEl;toastEl;flaskSlotEl;setAnimated(e){this.vialAnimated=e,this.flask?.setAnimated(e)}setModels(e){this.quotaModels=e,this.rebuildBindings(),this.refreshPreviewAndHeatSupport()}setHostModelChoices(e,o){if(this.hostChoices=e.filter(a=>!!a.label),o){this.currentSelectedLabel=o;let a=Kt(o);a&&this.applyHeatUi(a,!1)}this.rebuildBindings(),this.syncActiveBadgeFromCurrent(),this.refreshPreviewAndHeatSupport()}destroy(){if(this.pendingCommitOutcome){let e=this.pendingCommitOutcome;this.pendingCommitOutcome=null,this.callbacks?.onModelPicked?.(e.name,e.appliedHeat,e.symbol,e.modelId)}this.stopSwitchAnim(),this.cancelAutoClose(),this.flask?.destroy();for(let e of document.querySelectorAll(".mlab-fly-drop, .mlab-boom-canvas"))e.remove()}stopSwitchAnim(){this.switchRaf!==null&&(cancelAnimationFrame(this.switchRaf),this.switchRaf=null),this.switchGuardTimer!==null&&(window.clearTimeout(this.switchGuardTimer),this.switchGuardTimer=null)}cancelAutoClose(){this.autoCloseTimer!==null&&(window.clearTimeout(this.autoCloseTimer),this.autoCloseTimer=null),this.panelEl.classList.remove("is-closing","is-switch-done"),!this.brewing&&!this.switchHudEl.hidden&&(this.switchHudEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.topProgressEl.classList.remove("is-active","is-done"),this.topProgressFillEl.style.width="0%",this.refreshPreviewAndHeatSupport())}lookupQuotaPct(e,o){let a=e.toLowerCase(),t=(o||"").toLowerCase(),i=this.quotaModels.find(n=>{let r=n.label.toLowerCase(),l=n.modelId.toLowerCase();return r===a||t&&l===t||r.includes(Xt(a))});return i?i.remainingPercent:null}rebuildBindings(){this.bindingBySymbol.clear();let e=this.hostChoices.length>0?this.hostChoices.map(t=>({...t,remainingPercent:t.remainingPercent??this.lookupQuotaPct(t.label,t.modelId)})):this.quotaModels.map(t=>({label:t.label,modelId:t.modelId,tagTitle:t.tagTitle,remainingPercent:t.remainingPercent})),o=new Set;for(let t of Bt){let i=e.filter(l=>{if(o.has(l))return!1;let c=`${l.label} ${l.modelId||""}`;return!(!t.matchRegex.test(c)||t.excludeRegex&&t.excludeRegex.test(c))});if(i.length===0)continue;for(let l of i)o.add(l);let n=i.map(l=>({choice:l,heat:Kt(l.label),subVariant:t.symbol==="O"?l.label.match(/\(([^)]+)\)/)?.[1]?.toLowerCase():void 0})),r=Array.from(new Set(n.map(l=>l.heat).filter(l=>l!==null))).sort((l,c)=>$t.indexOf(l)-$t.indexOf(c));this.bindingBySymbol.set(t.symbol,{symbol:t.symbol,familyLabel:Xt(i[0].label)||t.displayName,tone:t.tone,color:t.color,accent:t.accent,variants:n,supportedHeats:r})}let a=e.filter(t=>!o.has(t));if(a.length>0){let t=new Map;for(let n of a){let r=Xt(n.label)||n.label,l=t.get(r)||[];l.push(n),t.set(r,l)}let i=0;for(let[n,r]of t.entries()){for(;i<At.length&&this.bindingBySymbol.has(At[i]);)i++;let l=At[i++];if(!l)break;let c=r.map(p=>({choice:p,heat:Kt(p.label)})),d=Array.from(new Set(c.map(p=>p.heat).filter(p=>p!==null))).sort((p,u)=>$t.indexOf(p)-$t.indexOf(u));this.bindingBySymbol.set(l,{symbol:l,familyLabel:n,tone:"sky",color:"#38bdf8",accent:"#7dd3fc",variants:c,supportedHeats:d})}}this.refreshElementBadges()}syncActiveBadgeFromCurrent(){if(!this.currentSelectedLabel)return;let e=this.currentSelectedLabel.toLowerCase();for(let[o,a]of this.bindingBySymbol.entries()){let t=a.variants.find(i=>i.choice.label.toLowerCase()===e);if(t){this.activeBadgeSymbol=o,this.activeModelTitle=t.choice.label,this.updateActivePill();return}}this.activeModelTitle=this.currentSelectedLabel,this.updateActivePill()}evaluateStability(){let e=this.slots.length;if(e===0)return{unstable:!1,level:"calm",reason:"\u5C31\u7EEA"};let o=this.slots.filter(r=>r.radioactive).length,a=this.slots.filter(r=>!this.bindingBySymbol.has(r.symbol)&&!Yt.has(r.symbol)&&!bt[r.symbol]).length,t=this.slots.some(r=>Ut.has(r.symbol)),i=this.slots.some(r=>jt.has(r.symbol)&&!this.bindingBySymbol.has(r.symbol)),n=this.heat==="high"||this.heat==="xhigh";return o>=2||o>=1&&n&&e>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:t&&(i||this.slots.some(r=>r.symbol==="Cl"||r.symbol==="Br"))?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u5364\u7D20\u5267\u70C8\u653E\u70ED"}:a>=3||e>=4&&a>=2?{unstable:!0,level:"critical",reason:"\u672A\u77E5\u6742\u8D28\u6676\u683C\u574D\u584C"}:a>=2||o===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let e=this.evaluateStability();return this.panelEl.dataset.stability=e.level,this.brewBtnEl.classList.toggle("is-danger",e.unstable),this.brewing||(this.brewBtnEl.textContent=e.unstable?"\u5F15\u7206 \u26A1":"\u5207\u6362"),this.stabilityPillEl.className=`mlab-stability-pill is-${e.level}`,this.stabilityPillEl.textContent=e.level==="critical"?`\u26A0 ${e.reason}`:e.reason,e}buildGrid(){let e=this.panelEl.querySelector(".mlab-main-grid"),o=this.panelEl.querySelector(".mlab-f-grid");for(let a of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let t=document.createElement("div");t.className="mlab-range-marker",t.style.gridRow=String(a.row),t.style.gridColumn=String(a.col),t.textContent=a.text,e.appendChild(t)}for(let a of Mt){let t=document.createElement("button");t.type="button",t.className="mlab-cell",t.dataset.symbol=a.symbol,t.textContent=a.symbol,a.radioactive&&t.classList.add("is-radioactive"),bt[a.symbol]&&t.classList.add("is-catalyst"),a.row<=7?(t.style.gridRow=String(a.row),t.style.gridColumn=String(a.col),e.appendChild(t)):(t.style.gridRow=String(a.row-7),t.style.gridColumn=String(a.col),o.appendChild(t)),this.cellByCoord.set(`${a.row}:${a.col}`,t),this.cellBySymbol.set(a.symbol,t),t.addEventListener("mouseenter",()=>this.onHoverElement(a)),t.addEventListener("focus",()=>this.onHoverElement(a)),t.addEventListener("click",()=>this.onPickElement(a,t)),t.addEventListener("dblclick",i=>{i.preventDefault(),!(this.brewing||!this.bindingBySymbol.has(a.symbol))&&(this.slots=[a],this.renderSlots(),this.syncFlaskFromSlots(!0),this.refreshPreviewAndHeatSupport(),this.runBrew(!0))})}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.brewing||!this.switchHudEl.hidden||(this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.refreshRecessDefault())})}refreshRecessDefault(){let e=this.evaluateStability();if(e.level==="critical"){this.recessTitleEl.textContent="\u26A1 \u914D\u65B9\u5931\u7A33\u9884\u8B66",this.recessSubEl.textContent=`${e.reason} \xB7 \u70B9\u51FB\u300C\u5F15\u7206 \u26A1\u300D\u89E6\u53D1\u8FC7\u8F7D\u91CD\u7F6E`;return}let o=this.bindingBySymbol.size;this.recessTitleEl.textContent="Model Lab",this.recessSubEl.textContent=o>0?`\u5DF2\u7ED1\u5B9A ${o} \u7EC4\u771F\u5B9E\u6A21\u578B\uFF08\u5171 ${this.hostChoices.length||this.quotaModels.length} \u6863\uFF09\xB7 \u6ED1\u8FC7\u67E5\u770B\u5143\u7D20\u4E0E\u5BF9\u5E94\u6A21\u578B`:"\u9AD8\u4EAE\u5143\u7D20\u9009\u6A21\u578B \xB7 \u50AC\u5316\u5242\u6216\u4E0B\u65B9\u6863\u4F4D\u5207\u601D\u8003\u7B49\u7EA7"}refreshElementBadges(){for(let[e,o]of this.cellBySymbol.entries()){o.classList.remove("is-featured","tone-mint","tone-violet","tone-coral","tone-amber","tone-sky");let a=this.bindingBySymbol.get(e),t=Dt.get(e),i=bt[e],n=Mt.find(r=>r.symbol===e);if(o.removeAttribute("title"),a){o.classList.add("is-featured",`tone-${a.tone}`);let r=a.supportedHeats.length>0?a.supportedHeats.map(l=>l.toUpperCase()).join("/"):"\u9ED8\u8BA4";o.setAttribute("aria-label",`${n?.zhName||e} (${e}) \u2192 ${a.familyLabel} [${r}]\uFF08\u53CC\u51FB\u79D2\u5207\uFF09`)}else t&&this.hostChoices.length===0&&this.quotaModels.length===0?(o.classList.add("is-featured",`tone-${t.tone}`),o.setAttribute("aria-label",`${n?.zhName||e} (${e}) \u2192 ${t.displayName}`)):i&&n?o.setAttribute("aria-label",`${n.zhName} (${e}) \xB7 \u601D\u8003\u50AC\u5316\u5242\uFF1A${i.label}`):n&&o.setAttribute("aria-label",`#${n.z} ${n.zhName} (${n.enName})`)}this.refreshRecessDefault()}onHoverElement(e){if(this.brewing||!this.switchHudEl.hidden)return;let o=this.bindingBySymbol.get(e.symbol),a=bt[e.symbol],t=e.radioactive?"tone-radio":o?`tone-${o.tone}`:a?"tone-amber":"tone-neutral",i="";if(o){let n=o.supportedHeats.length>0?o.supportedHeats.map(c=>pt.find(d=>d.id===c)?.shortLabel||c).join("/"):"\u6807\u51C6",r=o.variants[0]?.choice.remainingPercent,l=r!=null?` \xB7 ${r}%`:"";i=`<div class="mlab-bio-quota">\u2726 <strong>${nt(o.familyLabel)}</strong> \xB7 ${n}${l}</div>`}else a&&(i=`<div class="mlab-bio-quota is-cat">\u26A1 \u601D\u8003\u50AC\u5316\u5242\uFF1A${nt(a.label)}</div>`);this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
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
        ${i}
      </div>
    `}triggerGridRipple(e){if(this.vialAnimated)for(let o of Mt){if(o.symbol===e.symbol)continue;let a=Math.hypot(o.row-e.row,o.col-e.col);if(a>3)continue;let t=this.cellByCoord.get(`${o.row}:${o.col}`);if(!t)continue;let i=Math.round(a*36);window.setTimeout(()=>{t.classList.add("is-ripple-pulse"),window.setTimeout(()=>t.classList.remove("is-ripple-pulse"),240)},i)}}applyHeatUi(e,o=!0){this.heat=e,this.panelEl.dataset.heat=e,this.brewBtnEl.dataset.heat=e,this.flaskSlotEl.dataset.heat=e;for(let a of this.panelEl.querySelectorAll(".mlab-heat-btn"))a.classList.toggle("is-active",a.dataset.heat===e);o&&this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport()}onPickElement(e,o){if(this.cancelAutoClose(),this.brewing)return;this.slots.length>=5&&this.slots.shift(),this.slots.push(e),o.classList.add("is-picked-flash"),window.setTimeout(()=>o.classList.remove("is-picked-flash"),220),this.triggerGridRipple(e);let a=bt[e.symbol];if(a)this.applyHeatUi(a.heat,!1);else if(this.bindingBySymbol.has(e.symbol)){let n=this.slots.filter(l=>l.symbol===e.symbol).length,r=this.bindingBySymbol.get(e.symbol);if(n>=2){let l=r.supportedHeats.includes("xhigh")?"xhigh":r.supportedHeats[r.supportedHeats.length-1]||"high";this.applyHeatUi(l,!1)}else if(r.supportedHeats.length>0&&!r.supportedHeats.includes(this.heat)){let l=this.pickVariantForHeat(r,this.heat).actualHeat;this.applyHeatUi(l,!1)}}let t=this.bindingBySymbol.get(e.symbol),i=e.radioactive?"#c8c946":t?.color||(a?"#f59e0b":e.family==="alkali"?"#fb7185":"#60a5fa");this.vialAnimated?this.launchParabolaDrop(o,e.symbol,i,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.refreshPreviewAndHeatSupport()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let e=Mt.filter(a=>!this.bindingBySymbol.has(a.symbol)&&!bt[a.symbol]),o=[];for(let a=0;a<5;a++)o.push(e[Math.floor(Math.random()*e.length)]);o.forEach((a,t)=>{window.setTimeout(()=>{if(this.brewing)return;let i=this.cellByCoord.get(`${a.row}:${a.col}`);i&&this.onPickElement(a,i)},t*75)})}launchParabolaDrop(e,o,a,t){if(!this.flask){t();return}let i=e.getBoundingClientRect(),n=i.left+i.width/2,r=i.top+i.height/2,l=this.flask.getMouthClientPoint(),c=l.x,d=l.y,p=document.createElement("div");p.className="mlab-fly-drop",p.textContent=o,p.style.left=`${n}px`,p.style.top=`${r}px`,p.style.setProperty("--drop-color",a),document.body.appendChild(p);let u=performance.now(),m=310,k=(n+c)*.5,v=Math.min(r,d)-42,b=$=>{let f=Math.min(1,($-u)/m);if(f<.22){let h=f/.22;p.style.transform=`translate(-50%, -50%) scale(${1+h*.16}) rotate(${h*12}deg)`,p.style.borderRadius="5px"}else{let h=(f-.22)/.78,g=1-Math.pow(1-h,2.2),x=1-g,L=x*x*n+2*x*g*k+g*g*c,R=x*x*r+2*x*g*v+g*g*d;p.style.left=`${L}px`,p.style.top=`${R}px`,p.style.transform=`translate(-50%, -50%) scale(${1.16-g*.72})`,p.style.borderRadius=`${5+g*18}px`,g>.35&&(p.textContent="")}f<1&&p.isConnected?requestAnimationFrame(b):p.isConnected&&(p.remove(),t())};window.setTimeout(()=>{p.isConnected&&(p.remove(),t())},m+160),requestAnimationFrame(b)}syncFlaskFromSlots(e){let o=this.slots.length,a=this.evaluateStability(),t=o===0?.18:Math.min(.78,.2+o*.11),i=this.resolveBrewOutcome(),n=i.color,r=i.accent;a.level==="critical"?(n="#d9c638",r="#f7fa8c"):a.level==="volatile"&&(n="#f59e0b",r="#fde68a"),this.flask?.update({level:t,color:n,accentColor:r,agitation:a.level==="critical"?.68:this.heat==="xhigh"?.42:a.level==="volatile"?.35:.14,bubbleRate:a.level==="critical"?.88:this.heat==="xhigh"?.58:a.level==="volatile"?.45:.18,steamRate:a.level==="critical"?.75:this.heat==="xhigh"?.42:a.level==="volatile"?.22:0},e?.75:0),e&&this.flask?.splash(.8)}renderSlots(){let e=[];for(let o=0;o<5;o++){let a=this.slots[o];if(!a)e.push('<div class="mlab-slot is-empty"></div>');else{let t=this.bindingBySymbol.get(a.symbol),i=bt[a.symbol],n=a.radioactive?"tone-radio":t?`tone-${t.tone}`:i?"tone-amber":a.family==="alkali"?"tone-coral":"tone-neutral";e.push(`<button type="button" class="mlab-slot is-filled ${n}" data-slot-idx="${o}" title="\u70B9\u51FB\u79FB\u9664 ${a.zhName} (${a.symbol})">${a.symbol}</button>`)}}this.slotsEl.innerHTML=e.join("");for(let o of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))o.addEventListener("click",()=>{if(this.brewing)return;let a=Number(o.dataset.slotIdx);Number.isInteger(a)&&(this.slots.splice(a,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())})}bindControls(){let e=this.panelEl.querySelectorAll(".mlab-heat-btn");for(let o of e)o.addEventListener("click",()=>{if(this.brewing)return;let a=o.dataset.heat||"medium";this.applyHeatUi(a,!0)});this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew(!1)})}resolveActiveBinding(){let e=this.slots.map(a=>a.symbol);if(e.includes("O")&&this.bindingBySymbol.has("O")){let a=e.includes("Ne")?"neon":e.includes("C")?"carbon":e.includes("Ar")?"argon":void 0;return{binding:this.bindingBySymbol.get("O"),subHint:a}}for(let a=this.slots.length-1;a>=0;a--){let t=this.bindingBySymbol.get(this.slots[a].symbol);if(t)return{binding:t}}return this.bindingBySymbol.has(this.activeBadgeSymbol)?{binding:this.bindingBySymbol.get(this.activeBadgeSymbol)}:{binding:this.bindingBySymbol.values().next().value??null}}pickVariantForHeat(e,o,a){if(a){let l=e.variants.find(c=>c.subVariant===a||c.choice.label.toLowerCase().includes(a));if(l)return{choice:l.choice,actualHeat:l.heat??o}}let t=e.variants.find(l=>l.heat===o);if(t)return{choice:t.choice,actualHeat:o};let i=$t.indexOf(o),n=e.variants[0],r=99;for(let l of e.variants){let c=l.heat?$t.indexOf(l.heat):1,d=Math.abs(c-i);d<r&&(r=d,n=l)}return{choice:n.choice,actualHeat:n.heat??o}}resolveBrewOutcome(){let e=this.evaluateStability();if(e.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:e.reason};let{binding:o,subHint:a}=this.resolveActiveBinding();if(o){let{choice:n,actualHeat:r}=this.pickVariantForHeat(o,this.heat,a);return{symbol:o.symbol,name:n.label,modelId:n.modelId,appliedHeat:r,tone:o.tone,color:o.color,accent:o.accent,remainingPercent:n.remainingPercent}}let t=Dt.get("Ne"),i=pt.find(n=>n.id===this.heat)?.label||"Medium";return{symbol:t.symbol,name:`${t.displayName} (${i})`,appliedHeat:this.heat,tone:t.tone,color:t.color,accent:t.accent}}refreshPreviewAndHeatSupport(){let e=this.updateStabilityUi(),{binding:o}=this.resolveActiveBinding();for(let t of this.panelEl.querySelectorAll(".mlab-heat-btn")){let i=t.dataset.heat,n=!o||o.supportedHeats.length===0||o.supportedHeats.includes(i);t.classList.toggle("is-dim",!n)}if(e.unstable){this.targetPreviewEl.innerHTML=`<span class="mlab-prev-warn">\u26A0 ${nt(e.reason)}</span>`;return}let a=this.resolveBrewOutcome();this.targetPreviewEl.innerHTML=`<span class="mlab-prev-arrow">\u2192</span><strong title="${nt(a.name)}">${nt(a.name)}</strong>`}runBrew(e){this.stopSwitchAnim(),this.cancelAutoClose(),this.brewing=!0;let o=this.resolveBrewOutcome(),a=o.appliedHeat==="xhigh",t=o.appliedHeat==="high"||a;if(o.explosive){this.brewBtnEl.textContent="\u8FC7\u8F7D!!",this.brewBtnEl.classList.add("is-brewing"),this.panelEl.classList.add("is-overload-shake"),this.flask?.update({level:Math.max(.48,Math.min(.78,.34+this.slots.length*.09)),color:"#ef4444",accentColor:"#facc15",agitation:1,bubbleRate:1,steamRate:1},1),window.setTimeout(()=>{this.panelEl.classList.remove("is-overload-shake"),this.triggerExplosiveReset(o.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94")},760);return}this.pendingCommitOutcome=o;let i=a?"#a855f7":t?"#f97316":o.color,n=a?"#ec4899":t?"#f59e0b":o.accent,r=pt.find(z=>z.id===o.appliedHeat)?.label||o.appliedHeat,l=e?820:1220;this.panelEl.style.setProperty("--sw-color",i),this.panelEl.style.setProperty("--sw-accent",n),this.panelEl.classList.remove("is-switch-done","is-closing"),this.panelEl.classList.add("is-switching"),this.topProgressEl.classList.remove("is-done"),this.topProgressEl.classList.add("is-active"),this.topProgressFillEl.style.width="0%",this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.switchHudEl.hidden=!1,this.switchHudEl.className="mlab-switch-hud is-running",this.switchHudEl.innerHTML=`
      <div class="mlab-hud-badge tone-${o.tone}">
        <span class="mlab-hud-sym">${nt(o.symbol)}</span>
      </div>
      <div class="mlab-hud-body">
        <div class="mlab-hud-top">
          <strong class="mlab-hud-name" title="${nt(o.name)}">${nt(o.name)}</strong>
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
          <span class="mlab-mini-prog-lbl">\u5207\u6362\u4E2D \u2192 ${nt(o.name)}</span>
          <span class="mlab-mini-prog-pct">0%</span>
        </div>
        <div class="mlab-mini-prog-track"><div class="mlab-mini-prog-fill"></div></div>
      </div>
    `,this.brewBtnEl.classList.remove("is-done"),this.brewBtnEl.classList.add("is-brewing","is-progressing"),this.brewBtnEl.innerHTML='<span class="mlab-brew-fill"></span><span class="mlab-brew-lbl">\u5207\u6362 0%</span>';let c=this.switchHudEl.querySelector(".mlab-hud-stage"),d=this.switchHudEl.querySelector(".mlab-hud-pct"),p=this.switchHudEl.querySelector(".mlab-hud-fill"),u=this.targetPreviewEl.querySelector(".mlab-mini-prog-pct"),m=this.targetPreviewEl.querySelector(".mlab-mini-prog-fill"),k=this.targetPreviewEl.querySelector(".mlab-mini-prog-lbl"),v=this.brewBtnEl.querySelector(".mlab-brew-fill"),b=this.brewBtnEl.querySelector(".mlab-brew-lbl"),$=Array.from(this.slotsEl.querySelectorAll(".mlab-slot.is-filled")),f=Math.max(.28,Math.min(.56,.22+this.slots.length*.08)),h=!1,g=z=>{let H=Math.max(0,Math.min(1,z)),G=H<.72?H/.72*.78:.78+Math.pow((H-.72)/.28,.82)*.22,U=Math.min(100,Math.round(G*100)),w=`${U}%`;this.topProgressFillEl.style.width=w,p&&(p.style.width=w),d&&(d.textContent=w),m&&(m.style.width=w),u&&(u.textContent=w),v&&(v.style.width=w);let O=U<36?"\u6C47\u805A\u5143\u7D20\u2026":U<74?`\u7194\u70BC\u8C03\u9891 \xB7 ${r}`:U<100?"\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u2026":"\u5DF2\u5207\u6362\u751F\u6548 \u2713";c&&(c.textContent=O),b&&(b.textContent=U<100?`\u5207\u6362 ${w}`:"\u5DF2\u5207\u6362 \u2713"),$.forEach((V,F)=>{let J=(F+.3)/Math.max(1,$.length);V.classList.toggle("is-channeling",H>=J*.75)}),this.flask?.update({level:Math.min(.84,f+G*.34),color:i,accentColor:n,agitation:.35+G*(a?.65:t?.55:.38),bubbleRate:.4+G*.58,steamRate:G>.35?(t?.82:.42)*G:.12},H===0?.9:0)},x=()=>{if(h)return;h=!0,this.stopSwitchAnim(),g(1);let z=this.pendingCommitOutcome||o;this.pendingCommitOutcome=null;let H=this.callbacks?.onModelPicked?.(z.name,z.appliedHeat,z.symbol,z.modelId),G=H?H.ok!==!1:!0,U=H?.appliedLabel||z.name;this.brewing=!1,this.panelEl.classList.remove("is-switching"),this.panelEl.classList.toggle("is-switch-done",G),this.topProgressEl.classList.add("is-done"),this.switchHudEl.classList.remove("is-running"),this.switchHudEl.classList.add(G?"is-done":"is-fail"),this.brewBtnEl.classList.remove("is-brewing"),this.brewBtnEl.classList.toggle("is-done",G),$.forEach(O=>O.classList.remove("is-channeling")),c&&(c.textContent=G?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 ${r}`:"\u5199\u5165\u672A\u751F\u6548"),k&&(k.textContent=G?`\u2713 \u5DF2\u5207\u6362\u81F3 ${U}`:"\u5207\u6362\u672A\u751F\u6548\uFF0C\u8BF7\u91CD\u8BD5"),b&&(b.textContent=G?"\u5DF2\u751F\u6548 \u2713":"\u672A\u751F\u6548"),G&&(this.currentSelectedLabel=U,this.activeBadgeSymbol=z.symbol,this.activeModelTitle=U,this.updateActivePill());let w=G?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 \u601D\u8003\uFF1A${r}`:"\u672A\u80FD\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u72B6\u6001\uFF08\u8BF7\u91CD\u8BD5\u6216\u6539\u7528\u539F\u751F\u5217\u8868\uFF09";this.showBirthToast({...z,name:U},w),this.flask?.update({level:.56,color:z.color,accentColor:z.accent,agitation:.18,bubbleRate:.25,steamRate:0},G?1:0),G&&this.vialAnimated&&this.launchPrismSparkles(i,n),G&&this.callbacks?.onClose?this.autoCloseTimer=window.setTimeout(()=>{this.panelEl.classList.add("is-closing"),this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.callbacks?.onClose?.()},220)},e?560:760):this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.brewBtnEl.classList.remove("is-progressing","is-done"),this.brewBtnEl.textContent="\u5207\u6362",this.targetPreviewEl.classList.remove("is-switching"),this.cancelAutoClose()},1200)},L=performance.now();g(0),this.switchGuardTimer=window.setTimeout(()=>x(),l+40);let R=z=>{if(h)return;let H=(z-L)/l;if(H>=1){x();return}g(H),this.switchRaf=requestAnimationFrame(R)};this.switchRaf=requestAnimationFrame(R)}launchPrismSparkles(e,o){let a=this.flask?.getMouthClientPoint();if(!a)return;let t=document.createElement("canvas");t.className="mlab-boom-canvas";let i=Math.min(2,window.devicePixelRatio||1);t.width=Math.round(window.innerWidth*i),t.height=Math.round(window.innerHeight*i),document.body.appendChild(t);let n=t.getContext("2d");if(!n){t.remove();return}let r=[e,o,"#ffffff","#38bdf8","#c084fc"],l=Array.from({length:44},()=>{let u=-Math.PI*.12-Math.random()*Math.PI*.76,m=130+Math.random()*260;return{x:a.x+(Math.random()-.5)*20,y:a.y,vx:Math.cos(u)*m,vy:Math.sin(u)*m-45,size:2.2+Math.random()*3.6,color:r[Math.floor(Math.random()*r.length)],life:1}}),c=performance.now(),d=c,p=u=>{let m=Math.min(.05,(u-d)/1e3);d=u,n.save(),n.scale(i,i),n.clearRect(0,0,window.innerWidth,window.innerHeight);let k=0;for(let v of l)v.vy+=420*m,v.x+=v.vx*m,v.y+=v.vy*m,v.life-=1.2*m,!(v.life<=0)&&(k++,n.globalAlpha=Math.max(0,v.life),n.fillStyle=v.color,n.beginPath(),n.arc(v.x,v.y,v.size*v.life,0,Math.PI*2),n.fill());n.restore(),k>0&&u-c<1100?requestAnimationFrame(p):t.remove()};requestAnimationFrame(p)}updateActivePill(){this.activeSymEl.textContent=this.activeBadgeSymbol,this.activeNameEl.textContent=this.activeModelTitle}showBirthToast(e,o){let a=pt.find(i=>i.id===e.appliedHeat)?.label||e.appliedHeat,t=o||`\u601D\u8003\u7B49\u7EA7\uFF1A${a}`;this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${e.tone}">${e.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${nt(e.name)}</div>
        <div class="mlab-toast-sub">${nt(t)}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},240)},2200)}triggerExplosiveReset(e){let o=this.panelEl.getBoundingClientRect(),a=[],t=o.left+o.width*.5,i=o.top+o.height*.58;for(let v of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let b=v.getBoundingClientRect();if(b.width===0||b.height===0)continue;let $=b.left+b.width/2-t,f=b.top+b.height/2-i,h=Math.max(18,Math.hypot($,f)),g=360+Math.random()*560;a.push({x:b.left,y:b.top,w:b.width,h:b.height,vx:$/h*g+(Math.random()-.5)*220,vy:f/h*g-240-Math.random()*240,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(v).backgroundColor||"#22242b",text:(v.textContent||"").trim().slice(0,6)})}let n=Array.from({length:64},()=>{let v=Math.random()*Math.PI*2,b=200+Math.random()*680;return{x:t,y:i,vx:Math.cos(v)*b,vy:Math.sin(v)*b-120,life:.7+Math.random()*.65,color:Math.random()>.4?"#fde047":"#fb7185"}}),r=Array.from({length:28},()=>({x:t+(Math.random()-.5)*200,y:i+(Math.random()-.5)*90,vx:(Math.random()-.5)*50,vy:-26-Math.random()*52,r:34+Math.random()*68,alpha:.42+Math.random()*.28,warm:Math.random()>.65})),l=document.createElement("canvas");l.className="mlab-boom-canvas";let c=Math.min(2,window.devicePixelRatio||1);l.width=Math.round(window.innerWidth*c),l.height=Math.round(window.innerHeight*c),document.body.appendChild(l);let d=l.getContext("2d");if(this.panelEl.style.transition="none",this.panelEl.style.opacity="0",!d){this.finishExplosiveReset(e),l.remove();return}let p=performance.now(),u=p,m=1350,k=v=>{let b=v-p,$=Math.min(.05,(v-u)/1e3);if(u=v,d.save(),d.scale(c,c),d.clearRect(0,0,window.innerWidth,window.innerHeight),b<180){let h=(1-b/180)*.45,g=d.createRadialGradient(t,i,8,t,i,240);g.addColorStop(0,`rgba(255, 248, 210, ${h})`),g.addColorStop(.4,`rgba(251, 113, 133, ${h*.7})`),g.addColorStop(1,"rgba(0, 0, 0, 0)"),d.fillStyle=g,d.fillRect(0,0,window.innerWidth,window.innerHeight)}for(let h of r){if(h.x+=h.vx*$,h.y+=h.vy*$,h.r+=34*$,h.alpha=Math.max(0,h.alpha-.36*$),h.alpha<=0)continue;let g=d.createRadialGradient(h.x,h.y,2,h.x,h.y,h.r);g.addColorStop(0,h.warm?`rgba(251, 146, 60, ${h.alpha*.65})`:`rgba(120, 128, 148, ${h.alpha})`),g.addColorStop(1,"rgba(0,0,0,0)"),d.fillStyle=g,d.beginPath(),d.arc(h.x,h.y,h.r,0,Math.PI*2),d.fill()}let f=b>900?Math.max(0,1-(b-900)/450):1;for(let h of a)h.vy+=1180*$,h.x+=h.vx*$,h.y+=h.vy*$,h.rot+=h.vrot*$,h.tilt+=h.vtilt*$,d.save(),d.globalAlpha=f,d.translate(h.x+h.w/2,h.y+h.h/2),d.rotate(h.rot),d.scale(1,Math.max(.25,Math.abs(Math.cos(h.tilt)))),d.fillStyle=h.color,d.fillRect(-h.w/2,-h.h/2,h.w,h.h),d.strokeStyle="rgba(255,255,255,0.22)",d.strokeRect(-h.w/2,-h.h/2,h.w,h.h),h.text&&(d.fillStyle="#fff",d.font="600 9px sans-serif",d.textAlign="center",d.textBaseline="middle",d.fillText(h.text,0,0)),d.restore();for(let h of n)h.vy+=680*$,h.x+=h.vx*$,h.y+=h.vy*$,h.life-=1.25*$,!(h.life<=0)&&(d.globalAlpha=Math.max(0,h.life),d.fillStyle=h.color,d.beginPath(),d.arc(h.x,h.y,2.2,0,Math.PI*2),d.fill());d.restore(),b<m?requestAnimationFrame(k):(l.remove(),this.finishExplosiveReset(e))};requestAnimationFrame(k)}finishExplosiveReset(e){this.slots=[],this.brewing=!1,this.renderSlots(),this.applyHeatUi("low",!1),this.syncFlaskFromSlots(!1),this.panelEl.style.transition="opacity 260ms ease",this.panelEl.style.opacity="1",this.brewBtnEl.textContent="\u5207\u6362",this.brewBtnEl.classList.remove("is-brewing"),this.refreshPreviewAndHeatSupport(),this.showBirthToast({symbol:"H",name:"\u5B9E\u9A8C\u53F0\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#3cc69e",accent:"#7be8c7"},`\u89E6\u53D1\u539F\u56E0\uFF1A${e} \xB7 \u5DF2\u5B89\u5168\u6E05\u7A7A\u914D\u65B9`)}};var ct=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function j(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function P(s){let e=Math.abs(s),o=s<0?"-":"";return e>=1e9?`${o}${(e/1e9).toFixed(2)}B`:e>=1e6?`${o}${(e/1e6).toFixed(2)}M`:e>=1e3?`${o}${(e/1e3).toFixed(1)}K`:`${o}${Math.round(e)}`}function it(s,e=!1){return!Number.isFinite(s)||s<=0?"$0.000":e?s<.001?`$${s.toFixed(4)}`:`$${s.toFixed(3)}`:s<.01?`$${s.toFixed(4)}`:`$${s.toFixed(2)}`}function Qt(s){if(!s||s<=0)return"\u2014";if(s<1e3)return`${Math.round(s)}ms`;let e=s/1e3;return e<10?`\u2248${e.toFixed(1)} \u79D2`:`\u2248${Math.round(e)} \u79D2`}function ut(s){return!s||s<=0?"\u2014":s<1e3?`${Math.round(s)}ms`:`${(s/1e3).toFixed(1)}s`}function zt(s){if(!s||s<=0)return"\u2014";let e=new Date(s),o=new Date,a=String(e.getHours()).padStart(2,"0"),t=String(e.getMinutes()).padStart(2,"0"),i=String(e.getSeconds()).padStart(2,"0");if(e.getFullYear()===o.getFullYear()&&e.getMonth()===o.getMonth()&&e.getDate()===o.getDate())return`${a}:${t}:${i}`;let r=String(e.getMonth()+1).padStart(2,"0"),l=String(e.getDate()).padStart(2,"0");return`${r}-${l} ${a}:${t}`}function Fe(s){if(!s)return"";let e=Math.max(0,Date.now()-s);return e<15e3?"\u521A\u521A":e<6e4?`${Math.floor(e/1e3)}\u79D2\u524D`:e<36e5?`${Math.floor(e/6e4)}\u5206\u524D`:`${Math.floor(e/36e5)}\u65F6\u524D`}function Zt(s){return!s||s==="Unknown"?"\u2014":s.replace(/^models\//i,"").trim()}function ze(s){if(s<6e4)return`${Math.max(1,Math.round(s/1e3))}\u79D2`;let e=Math.round(s/6e4);if(e<60)return`${e}\u5206\u949F`;let o=Math.floor(e/60),a=e%60;if(o<24)return a>0?`${o}\u5C0F\u65F6${a}\u5206`:`${o}\u5C0F\u65F6`;let t=Math.floor(o/24),i=o%24;return i>0?`${t}\u5929${i}\u5C0F\u65F6`:`${t}\u5929`}function Re(s,e){let o=new Date(s),a=new Date(e),t=n=>String(n).padStart(2,"0");return o.getFullYear()===a.getFullYear()&&o.getMonth()===a.getMonth()&&o.getDate()===a.getDate()?`${t(o.getHours())}:${t(o.getMinutes())} ~ ${t(a.getHours())}:${t(a.getMinutes())}`:`${o.getMonth()+1}/${o.getDate()} ${t(o.getHours())}:${t(o.getMinutes())} ~ ${a.getMonth()+1}/${a.getDate()} ${t(a.getHours())}:${t(a.getMinutes())}`}function Ie(s,e,o){let a=s?.recentTurns??[];if(a.length===0)return'<div class="cv-empty">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u8F6E\u6B21\u8BB0\u5F55\u540E\u81EA\u52A8\u7ED8\u5236\u8109\u51B2\u8D8B\u52BF</div>';let t=510,i=44,n=4,r=4,l=Math.max(7,Math.min(18,Math.floor((t-n*2-r*(a.length-1))/a.length))),c=a.length*l+(a.length-1)*r,d=Math.max(n,t-n-c),p=a.map(b=>e==="total"?b.usedTokens:Math.abs(b.deltaTokens)),u=Math.max(1,...p),m=a.map((b,$)=>{let f=e==="total"?b.usedTokens:Math.abs(b.deltaTokens),h=Math.max(3.5,Math.round(f/u*(i-10))),g=d+$*(l+r),x=i-3-h,L=e==="delta"&&b.deltaTokens<0,R=$===a.length-1,z=L?"#10b981":R?"#38bdf8":o?"rgba(56, 189, 248, 0.45)":"rgba(14, 165, 233, 0.42)",H=`\u7B2C ${b.idx} \u8F6E \xB7 \u4E0A\u4E0B\u6587 ${P(b.usedTokens)} \xB7 \u53D8\u5316 ${b.deltaTokens>=0?"+":""}${P(b.deltaTokens)}${b.tps?` \xB7 ${b.tps} tok/s`:""}`;return`<rect x="${g.toFixed(1)}" y="${x.toFixed(1)}" width="${l}" height="${h}" rx="2" fill="${z}"><title>${j(H)}</title></rect>`}).join(""),k=a[a.length-1],v=`${k.deltaTokens>=0?"+":""}${P(k.deltaTokens)}`;return`
    <svg class="cv-svg-chart" style="height:44px;" viewBox="0 0 ${t} ${i}" preserveAspectRatio="none">
      <line x1="0" y1="${i-3}" x2="${t}" y2="${i-3}" stroke="${o?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="1" />
      ${m}
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${a.length} \u8F6E\u4E0A\u4E0B\u6587\u8F68\u8FF9</span>
      <span>\u6700\u65B0 #${k.idx}\uFF1A${P(k.usedTokens)}\uFF08\u0394 ${v}\uFF09</span>
    </div>
  `}function qe(s,e,o){let a=(s?.recentTurns??[]).filter(w=>w.tps!==null&&w.tps>0);if(a.length===0)return'<div class="cv-empty">\u7B49\u5F85\u6D41\u5F0F\u751F\u6210\u5B8C\u6210\u540E\u663E\u793A\u5404\u8F6E\u541E\u5410\u8D8B\u52BF</div>';let t=510,i=78,n=32,r=12,l=11,c=15,d=t-n-r,p=i-l-c,u=a.map(w=>w.tps),m=Math.max(10,...u),k=Math.min(...u),v=Math.round(u.reduce((w,O)=>w+O,0)/u.length),b=Math.max(20,Math.ceil(m*1.14/10)*10),$=o?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",f=o?"#7c8496":"#94a3b8";if(e==="bar"){let O=Math.max(8,Math.min(22,Math.floor((d-4*(a.length-1))/a.length))),V=a.length*O+(a.length-1)*4,F=n+Math.max(0,d-V),J=a.map((Q,at)=>{let rt=Math.max(4,Math.round(Q.tps/b*p)),ft=F+at*(O+4),vt=l+p-rt,gt=Q.tps>=95?"#22c55e":Q.tps>=50?"#f59e0b":"#f97316",xt=`\u7B2C ${Q.idx} \u8F6E \xB7 ${Q.tps} tok/s \xB7 TTFT ${ut(Q.ttftMs)} \xB7 \u8017\u65F6 ${Qt(Q.durationMs)}`;return`<rect x="${ft.toFixed(1)}" y="${vt.toFixed(1)}" width="${O}" height="${rt}" rx="2.5" fill="${gt}" opacity="${at===a.length-1?"1":"0.72"}"><title>${j(xt)}</title></rect>`}).join(""),et=l+p-v/b*p;return`
      <svg class="cv-svg-chart" style="height:${i}px;" viewBox="0 0 ${t} ${i}">
        <line x1="${n}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${$}" stroke-width="1" />
        <line x1="${n}" y1="${l+p}" x2="${t-r}" y2="${l+p}" stroke="${$}" stroke-width="1" />
        <line x1="${n}" y1="${et.toFixed(1)}" x2="${t-r}" y2="${et.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 3" />
        <text x="${n-5}" y="${l+3}" text-anchor="end" fill="${f}" font-size="8.5">${b}</text>
        <text x="${n-5}" y="${et+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${v}</text>
        <text x="${n-5}" y="${l+p+2}" text-anchor="end" fill="${f}" font-size="8.5">0</text>
        ${J}
      </svg>
      <div class="cv-chart-foot">
        <span>\u8FD1 ${a.length} \u8F6E\u6709\u6548\u6D41\u5F0F\u8F93\u51FA \xB7 \u5747\u503C ${v} tok/s</span>
        <span>\u8C37\u503C ${k} / \u5CF0\u503C ${m} tok/s</span>
      </div>
    `}let h=a.map((w,O)=>{let V=a.length===1?n+d*.5:n+O/(a.length-1)*d,F=l+p-w.tps/b*p;return{x:V,y:F,p:w}}),g=`M ${h[0].x.toFixed(1)} ${h[0].y.toFixed(1)}`;for(let w=0;w<h.length-1;w++){let O=h[Math.max(0,w-1)],V=h[w],F=h[w+1],J=h[Math.min(h.length-1,w+2)],et=V.x+(F.x-O.x)/6,Q=Math.max(l,Math.min(l+p,V.y+(F.y-O.y)/6)),at=F.x-(J.x-V.x)/6,rt=Math.max(l,Math.min(l+p,F.y-(J.y-V.y)/6));g+=` C ${et.toFixed(1)} ${Q.toFixed(1)}, ${at.toFixed(1)} ${rt.toFixed(1)}, ${F.x.toFixed(1)} ${F.y.toFixed(1)}`}let x=l+p,L=`${g} L ${h[h.length-1].x.toFixed(1)} ${x.toFixed(1)} L ${h[0].x.toFixed(1)} ${x.toFixed(1)} Z`,R=l+p-v/b*p,z=h.map(({x:w,y:O,p:V},F)=>{let J=F===h.length-1,et=V.tps>=95?"#22c55e":V.tps>=50?"#f59e0b":"#f97316",Q=`\u7B2C ${V.idx} \u8F6E (${zt(V.timestampMs)}) \xB7 ${V.tps} tok/s \xB7 TTFT ${ut(V.ttftMs)} \xB7 \u8F93\u51FA ${P(V.outputTokens)}`;return J?`<circle cx="${w.toFixed(1)}" cy="${O.toFixed(1)}" r="6" fill="${et}" opacity="0.22" /><circle cx="${w.toFixed(1)}" cy="${O.toFixed(1)}" r="3.2" fill="${et}" stroke="${o?"#12141b":"#ffffff"}" stroke-width="1.5"><title>${j(Q)}</title></circle>`:`<circle cx="${w.toFixed(1)}" cy="${O.toFixed(1)}" r="2.3" fill="${et}" stroke="${o?"#12141b":"#ffffff"}" stroke-width="1"><title>${j(Q)}</title></circle>`}).join(""),H=h[h.length-1],G=Math.min(t-r-4,Math.max(n+26,H.x)),U=Math.max(l+9,H.y-8);return`
    <svg class="cv-svg-chart" style="height:${i}px;" viewBox="0 0 ${t} ${i}">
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
      <line x1="${n}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${$}" stroke-width="1" />
      <line x1="${n}" y1="${l+p*.5}" x2="${t-r}" y2="${l+p*.5}" stroke="${$}" stroke-width="1" />
      <line x1="${n}" y1="${x}" x2="${t-r}" y2="${x}" stroke="${$}" stroke-width="1" />
      <line x1="${n}" y1="${R.toFixed(1)}" x2="${t-r}" y2="${R.toFixed(1)}" stroke="rgba(251,191,36,0.52)" stroke-width="1" stroke-dasharray="3 3" />
      <text x="${n-5}" y="${l+3}" text-anchor="end" fill="${f}" font-size="8.5">${b}</text>
      <text x="${n-5}" y="${R+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${v}</text>
      <text x="${n-5}" y="${x+2}" text-anchor="end" fill="${f}" font-size="8.5">0</text>
      ${a.length>1?`<path d="${L}" fill="url(#cvSpeedAreaGrad)" />`:""}
      ${a.length>1?`<path d="${g}" fill="none" stroke="url(#cvSpeedLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
      ${z}
      <text x="${G.toFixed(1)}" y="${U.toFixed(1)}" text-anchor="end" fill="${o?"#fde68a":"#b45309"}" font-size="8.5" font-weight="700">${H.p.tps} t/s</text>
      <text x="${n}" y="${i-3}" fill="${f}" font-size="8">#${a[0].idx}</text>
      <text x="${t-r}" y="${i-3}" text-anchor="end" fill="${f}" font-size="8">#${a[a.length-1].idx}</text>
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${a.length} \u8F6E\u5E73\u6ED1\u8D8B\u52BF \xB7 \u865A\u7EBF\u5747\u503C ${v} tok/s</span>
      <span>\u8C37\u503C ${k} / \u5CF0\u503C ${m} tok/s</span>
    </div>
  `}function _e(s,e,o){let a=o?["#1d2030","#312e81","#4338ca","#6366f1","#818cf8"]:["#eff2f7","#c7d2fe","#a5b4fc","#7c8cf8","#4f46e5"],t=s.filter(y=>typeof y.timestampMs=="number"&&y.timestampMs>0);if(t.length===0)return{html:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u65E0\u5E26\u65F6\u95F4\u6233\u7684\u8BF7\u6C42\u8BB0\u5F55</div>',rangeLabel:"\u5F53\u524D\u4F1A\u8BDD",spanText:"",unitText:""};let i=t.map(y=>y.timestampMs),n=Math.min(...i),r=Math.max(...i),l=Math.max(1e3,r-n),c=y=>String(y).padStart(2,"0"),d=y=>{let M=new Date(y);return`${c(M.getHours())}:${c(M.getMinutes())}`},p=(y,M)=>{let E=new Date(y),N=new Date(M);return`${c(E.getHours())}:${c(E.getMinutes())}:${c(E.getSeconds())}-${c(N.getMinutes())}:${c(N.getSeconds())}`},u=(y,M)=>{let E=new Date(y),N=new Date(M);return`${E.getMonth()+1}/${E.getDate()} ${c(E.getHours())}:${c(E.getMinutes())}-${c(N.getHours())}:${c(N.getMinutes())}`},m=[{colStepMs:1e4,rows:5,unitText:"2\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+4s"},{row:4,text:"+8s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:3e4,rows:5,unitText:"6\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+12s"},{row:4,text:"+24s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:6e4,rows:4,unitText:"15\u79D2/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":30"},{row:3,text:":45"}],formatColAxis:d,formatSlotRange:p},{colStepMs:2*6e4,rows:4,unitText:"30\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+1\u5206"},{row:3,text:"+90s"}],formatColAxis:d,formatSlotRange:p},{colStepMs:5*6e4,rows:5,unitText:"1\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+2\u5206"},{row:4,text:"+4\u5206"}],formatColAxis:d,formatSlotRange:u},{colStepMs:10*6e4,rows:5,unitText:"2\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+4\u5206"},{row:4,text:"+8\u5206"}],formatColAxis:d,formatSlotRange:u},{colStepMs:15*6e4,rows:5,unitText:"3\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+6\u5206"},{row:4,text:"+12\u5206"}],formatColAxis:d,formatSlotRange:u},{colStepMs:30*6e4,rows:6,unitText:"5\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+10\u5206"},{row:4,text:"+20\u5206"}],formatColAxis:d,formatSlotRange:u},{colStepMs:60*6e4,rows:6,unitText:"10\u5206\u949F/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":20"},{row:4,text:":40"}],formatColAxis:y=>{let M=new Date(y);return`${M.getMonth()+1}/${M.getDate()} ${c(M.getHours())}\u65F6`},formatSlotRange:u},{colStepMs:120*6e4,rows:4,unitText:"30\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+1\u65F6"},{row:3,text:"+90\u5206"}],formatColAxis:y=>{let M=new Date(y);return`${M.getMonth()+1}/${M.getDate()} ${c(M.getHours())}\u65F6`},formatSlotRange:u},{colStepMs:360*6e4,rows:6,unitText:"1\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"+0\u65F6"},{row:2,text:"+2\u65F6"},{row:4,text:"+4\u65F6"}],formatColAxis:y=>{let M=new Date(y);return`${M.getMonth()+1}/${M.getDate()} ${c(M.getHours())}\u65F6`},formatSlotRange:u},{colStepMs:864e5,rows:6,unitText:"4\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"00\u65F6"},{row:2,text:"08\u65F6"},{row:4,text:"16\u65F6"}],formatColAxis:y=>{let M=new Date(y);return`${M.getMonth()+1}/${M.getDate()}`},formatSlotRange:u}],k=38,v=(y,M)=>{if(M===864e5){let E=new Date(y);return E.setHours(0,0,0,0),E.getTime()}return Math.floor(y/M)*M},b=m[m.length-1];for(let y of m){let M=v(n,y.colStepMs);if(Math.floor((r-M)/y.colStepMs)+1<=k){b=y;break}}let{colStepMs:$,rows:f,unitText:h,rowLabels:g,formatColAxis:x,formatSlotRange:L}=b,R=$/f,z=v(n,$),H=Math.floor((r-z)/$)+1;H>k&&(z=z+(H-k)*$,H=k);let G=Array.from({length:H*f},(y,M)=>{let E=Math.floor(M/f),N=M%f,W=z+E*$+N*R;return{startMs:W,endMs:W+R,tokens:0,requests:0,costUsd:0}});for(let y of t){let E=y.timestampMs-z;if(E<0)continue;let N=Math.floor(E/$);if(N<0||N>=H)continue;let W=Math.min(f-1,Math.floor((E-N*$)/R)),D=G[N*f+W];D&&(D.requests+=1,D.tokens+=y.inputTokens+y.cacheReadTokens+y.outputTokens,D.costUsd+=y.costUsd)}let U=y=>e==="requests"?y.requests:e==="cost"?y.costUsd:y.tokens,w=G.filter(y=>y.requests>0),O=w.length>0?Math.max(...w.map(U),1e-4):1,V=28,F=2.4,et=(522-V-2-F*Math.max(0,H-1))/Math.max(1,H),Q=Number(Math.max(9.2,Math.min(18,et)).toFixed(1)),at=Q+F,rt=13,ft=V+H*at+2,vt=rt+f*at+2,gt=o?"#7c8496":"#94a3b8",xt=$>=36e5?6:8,yt=Math.max(2,Math.ceil(H/xt)),kt=[],St="",B=-99;for(let y=0;y<H;y++){let M=y===H-1;if(y%yt!==0&&!M||M&&y-B<Math.max(3,Math.floor(yt*.6)))continue;let E=x(z+y*$);if(E===St&&!M)continue;St=E,B=y;let N=M?V+H*at-F:V+y*at,W=M?"end":"start";kt.push(`<text x="${N.toFixed(1)}" y="10" text-anchor="${W}" fill="${gt}" font-size="8.5">${E}</text>`)}let A=g.map(y=>`<text x="0" y="${(rt+y.row*at+Q-2).toFixed(1)}" fill="${gt}" font-size="8.5">${y.text}</text>`).join(""),C=[];for(let y=0;y<H;y++)for(let M=0;M<f;M++){let E=G[y*f+M],N=U(E),W=0;if(N>0){let X=N/O;W=X>.72?4:X>.44?3:X>.18?2:1}let D=V+y*at,K=rt+M*at,Z=E.requests>0?`${L(E.startMs,E.endMs)} \xB7 ${E.requests} \u6B21\u8BF7\u6C42 \xB7 Token ${P(E.tokens)} \xB7 \u4F30 ${it(E.costUsd,!0)}`:`${L(E.startMs,E.endMs)} \xB7 \u65E0\u8BF7\u6C42`;C.push(`<rect x="${D.toFixed(1)}" y="${K.toFixed(1)}" width="${Q}" height="${Q}" rx="2.5" fill="${a[W]}"><title>${j(Z)}</title></rect>`)}let S=a.map(y=>`<span class="cv-hm-sq" style="background:${y};"></span>`).join(""),_=Re(n,r),q=ze(l);return{html:`
    <div class="cv-hm-wrap">
      <svg class="cv-hm-svg" style="max-width:${ft.toFixed(0)}px;" viewBox="0 0 ${ft.toFixed(0)} ${vt.toFixed(0)}" preserveAspectRatio="xMinYMid meet">
        ${kt.join("")}
        ${A}
        ${C.join("")}
      </svg>
    </div>
    <div class="cv-hm-legend">
      <span class="cv-lbl">\u6D3B\u8DC3 ${w.length} \u4E2A\u65F6\u6BB5 \xB7 \u6301\u7EED ${q}\uFF08${h}\uFF09</span>
      <span class="cv-hm-scale"><span>\u5C11</span>${S}<span>\u591A</span></span>
    </div>
  `,rangeLabel:_,spanText:q,unitText:h}}function Oe(s){let e=s.session,o=e?.contextUsedTokens??0,a=e?.contextMaxTokens??0,t=e?.contextUsagePercent??0,i=Math.max(0,a-o),n=e?.totalInputTokens??0,r=e?.totalCacheReadTokens??0,l=e?.totalOutputTokens??0,c=n+r+l,d=e?.recentTurns??[],p=d.length>0?d[d.length-1]:null,u=e?.categories??[],m=u.reduce((w,O)=>w+O.tokens,0)||o||1,k=a>0&&t>=80,v=d.filter(w=>w.deltaTokens>0).map(w=>w.deltaTokens),b=v.length>0?v.reduce((w,O)=>w+O,0)/v.length:0,$=a*.8,f=a<=0?"":o>=$?"\u5DF2\u8D85 80% \u8B66\u6212\u7EBF":b>500?`\u8DDD 80% \u7EA6 ~${Math.max(1,Math.floor(($-o)/b))} \u8F6E`:`\u8DDD 80% \u5C1A\u4F59 ${P($-o)}`,h=n+r,g=h>0?Math.round(r*.9/h*100):0,x=e&&e.estimatedCostUsd>0&&g>0?e.estimatedCostUsd*(g/Math.max(12,100-g)):0,L=!e||a<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:t>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:t>=60?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5145\u88D5"},R=u.length>0&&a>0?u.map((w,O)=>`<span class="cv-seg-bar" style="width:${Math.max(.8,Math.min(100,w.tokens/a*100)).toFixed(2)}%;background:${ct[O%ct.length]}" title="${j(w.label)}: ${P(w.tokens)} (${w.percent}%)"></span>`).join(""):`<span class="cv-seg-bar" style="width:${Math.min(100,t).toFixed(1)}%;background:${t>=80?"#f43f5e":t>=60?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,z=Math.max(1,n+r+l),H=s.subTrack==="comp"?u.length>0?u.map((w,O)=>`<span class="cv-seg-bar" style="width:${Math.max(1.2,w.tokens/m*100).toFixed(2)}%;background:${ct[O%ct.length]}" title="${j(w.label)}: ${P(w.tokens)}"></span>`).join(""):'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:n,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:r,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:l,col:"#a78bfa"}].filter(w=>w.val>0).map(w=>`<span class="cv-seg-bar" style="width:${(w.val/z*100).toFixed(2)}%;background:${w.col}" title="${w.lbl}: ${P(w.val)}"></span>`).join("")||'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>',G=s.subTrack==="comp"?u.length>0?u.slice(0,4).map((w,O)=>`<span class="cv-legend-item"><span class="cv-dot" style="background:${ct[O%ct.length]}"></span>${j(w.label)} ${P(w.tokens)}</span>`).join(""):'<span class="cv-legend-item">\u7B49\u5F85\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u7C7B\u660E\u7EC6</span>':`
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u65B0\u589E ${P(n)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>\u7F13\u8BFB ${P(r)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${P(l)}</span>
      `,U=Pt.map(w=>`<button type="button" class="cv-viz-btn${w.id===s.vizStyle?" is-active":""}" data-viz="${w.id}" title="${j(w.label)}\uFF1A${j(w.desc)}">${w.short}</button>`).join("");return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-model-badge">${j(s.modelLabel)}</span>
        <span class="cv-pill ${L.cls}">${L.txt}</span>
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
              <span class="cv-used-big">${a>0?P(o):"--"}</span>
              <span class="cv-limit-sub"> / ${a>0?P(a):"--"}</span>
            </div>
            ${k?'<button type="button" class="cv-compact-btn" data-act="compact" title="\u4E0A\u4E0B\u6587\u5DF2\u8D85\u8FC7 80%\uFF0C\u5B89\u5168\u53D1\u9001 /compact \u538B\u7F29\uFF08\u82E5\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u4E0D\u4F1A\u8986\u76D6\uFF09">\u26A1 \u538B\u7F29</button>':`<span class="cv-eta-hint">${j(f)}</span>`}
          </div>
          <div class="cv-rem-line">
            <span>${a>0?`\u5DF2\u5360 ${t}% \xB7 \u5269\u4F59 ${P(i)}`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA"}</span>
            ${k?`<span class="cv-eta-warn">${j(f)}</span>`:""}
          </div>
          ${s.compactNotice?`<div class="cv-notice">${j(s.compactNotice)}</div>`:""}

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
            ${R}
          </div>
          <div class="cv-sub-track" title="\u526F\u8F68\uFF1A\u5185\u90E8\u6784\u6210\u653E\u5927\u81F3 100%">
            ${H}
          </div>
          <div class="cv-legend">${G}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="\u5207\u6362\u4E0A\u4E0B\u6587\u5360\u6BD4\u6837\u5F0F">${U}</div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u7F13\u5B58\u547D\u4E2D</div>
        <div class="cv-kpi-val is-save">${e?`${e.cacheHitRate}%`:"--"}</div>
        <div class="cv-kpi-sub">\u7F13\u8BFB ${P(r)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u672C\u4F1A\u8BDD\u603B\u8BA1</div>
        <div class="cv-kpi-val">${c>0?P(c):"--"}</div>
        <div class="cv-kpi-sub">\u8F93\u51FA ${P(l)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6D41\u5F0F / \u9996\u5B57</div>
        <div class="cv-kpi-val is-speed">${e?.streamingTps?`${e.streamingTps}`:"--"}</div>
        <div class="cv-kpi-sub">${e?.avgTtftMs?`TTFT ${ut(e.avgTtftMs)}`:"tok/s"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u53C2\u8003\u4F30\u7B97</div>
        <div class="cv-kpi-val">${e?it(e.estimatedCostUsd):"--"}</div>
        <div class="cv-kpi-sub">${x>.005?`\u7F13\u5B58\u7701 ${it(x)}`:"\u672C\u5730\u6D4B\u7B97"}</div>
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
      ${Ie(e,s.trendMode,s.isDark)}
    </div>

    ${p?`
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>\u6700\u65B0\u7B2C ${p.idx} \u8F6E\u8C03\u7528\u660E\u7EC6</span>
          <span>${zt(p.timestampMs)} \xB7 ${j(Zt(p.modelName!=="Unknown"?p.modelName:s.modelLabel))}</span>
        </div>
        <div class="cv-latest-grid">
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u4E0A\u4E0B\u6587\u589E\u91CF</div>
            <div class="cv-latest-v ${p.deltaTokens<0?"is-down":"is-up"}">${p.deltaTokens>=0?"+":""}${P(p.deltaTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u65B0\u589E / \u7F13\u8BFB</div>
            <div class="cv-latest-v">${P(p.inputTokens)} / ${P(p.cacheReadTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u672C\u8F6E\u4EA7\u51FA</div>
            <div class="cv-latest-v">${P(p.outputTokens)}${p.thinkingTokens>0?` (\u601D${P(p.thinkingTokens)})`:""}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u901F\u7387 / \u8017\u65F6</div>
            <div class="cv-latest-v">${p.tps?`${p.tps} t/s`:"\u2014"} \xB7 ${ut(p.durationMs??p.streamingMs)}</div>
          </div>
        </div>
      </div>`:""}
  `}function Ne(s){let e=s.session,o=e?.recentTurns??[],a=e?.streamingTps??null,t=e?.peakTps??null,i=e?.avgTtftMs??null,n=e?.totalOutputTokens??0,r=e?.totalThinkingTokens??0,l=Math.max(0,n-r),c=Math.max(1,l+r),d=Math.round(l/c*100),p=100-d,u=o.map(b=>b.durationMs??b.streamingMs).filter(b=>!!(b&&b>0)),m=u.length>0?Math.round(u.reduce((b,$)=>b+$,0)/u.length):null,k=a===null?{cls:"",txt:"\u5F85\u751F\u6210"}:a>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:a>=50?{cls:"is-warn",txt:"\u9AD8\u6548\u7A33\u5065"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"},v=[...o].reverse().slice(0,10);return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-model-badge">${j(s.modelLabel)}</span>
        <span class="cv-pill ${k.cls}">\u26A1 ${k.txt}</span>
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
        <div class="cv-kpi-val">${ut(i)}</div>
        <div class="cv-kpi-sub">TTFT \u54CD\u5E94</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5E73\u5747\u603B\u8017\u65F6</div>
        <div class="cv-kpi-val">${ut(m)}</div>
        <div class="cv-kpi-sub">\u7AEF\u5230\u7AEF\u5355\u8F6E</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6DF1\u5EA6\u601D\u8003</div>
        <div class="cv-kpi-val">${r>0?P(r):"--"}</div>
        <div class="cv-kpi-sub">\u5360\u8F93\u51FA ${n>0?`${p}%`:"--"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6709\u6548\u8F6E\u6B21</div>
        <div class="cv-kpi-val">${o.filter(b=>b.tps).length}/${e?.generationCount??0}</div>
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
      ${qe(e,s.speedChart,s.isDark)}
      <div class="cv-sub-track" style="height:5px;margin-top:6px;">
        <span class="cv-seg-bar" style="width:${n>0?d:0}%;background:#38bdf8"></span>
        <span class="cv-seg-bar" style="width:${n>0?p:0}%;background:#f59e0b"></span>
      </div>
      <div class="cv-legend">
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u6B63\u6587\u54CD\u5E94 ${P(l)} (${n>0?d:0}%)</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003 ${P(r)} (${n>0?p:0}%)</span>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span>\u9010\u8F6E\u6027\u80FD\u660E\u7EC6</span>
        <span>\u6700\u65B0 ${v.length} \u8F6E</span>
      </div>
      ${v.length>0?`<div class="cv-speed-tbl-wrap">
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
                  ${v.map(b=>{let $=b.durationMs??b.streamingMs,f=$?$>=3e4?"slow":$>=1e4?"mid":"fast":"",h=b.tps?b.tps>=95?"fast":b.tps>=50?"mid":"slow":"";return`<tr>
                        <td class="mut">${zt(b.timestampMs)}</td>
                        <td>#${b.idx}</td>
                        <td class="cv-mod-cell" title="${j(b.modelName)}">${j(Zt(b.modelName))}</td>
                        <td class="r">${ut(b.ttftMs)}</td>
                        <td class="r ${f}">${ut($)}</td>
                        <td class="r ${h}">${b.tps?`${b.tps} t/s`:"\u2014"}</td>
                        <td class="r">${P(b.outputTokens)} / ${b.deltaTokens>=0?"+":""}${P(b.deltaTokens)}</td>
                      </tr>`}).join("")}
                </tbody>
              </table>
            </div>`:'<div class="cv-empty">\u5C1A\u65E0\u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u8BB0\u5F55\u3002</div>'}
    </div>
  `}function Ge(s,e){let o=s?.contextUsedTokens??0,a=s?.totalInputTokens??0,t=s?.totalCacheReadTokens??0,i=s?.totalOutputTokens??0,n=s?.totalThinkingTokens??0,r=a+t+i,l=s?.categories??[],c=a+t,d=c>0?Math.round(t*.9/c*100):0,p=s&&s.estimatedCostUsd>0&&d>0?s.estimatedCostUsd*(d/Math.max(12,100-d)):0,u=[{lbl:"\u65B0\u589E\u8F93\u5165",val:a,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:t,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:i,col:"#a78bfa"}],m=Math.max(1,a+t+i),k=30,v=2*Math.PI*k,b=0,$=u.map(f=>{if(f.val<=0)return"";let h=f.val/m,g=h*v,x=-b*v;return b+=h,`<circle cx="38" cy="38" r="${k}" fill="none" stroke="${f.col}" stroke-width="8.5" stroke-dasharray="${g.toFixed(2)} ${(v-g).toFixed(2)}" stroke-dashoffset="${x.toFixed(2)}" transform="rotate(-90 38 38)" />`}).join("");return`
    <div class="cv-session-stack">
      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210</span>
          <span>\u4F30 ${s?it(s.estimatedCostUsd):"$0.00"}</span>
        </div>
        <div class="cv-donut-wide">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${k}" fill="none" stroke="${e?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="8.5" />
            ${$}
            <text x="38" y="36" text-anchor="middle" fill="${e?"#f1f5f9":"#0f172a"}" font-size="11" font-weight="700">${r>0?P(r):"--"}</text>
            <text x="38" y="47" text-anchor="middle" fill="${e?"#989fae":"#64748b"}" font-size="7.5">\u672C\u4F1A\u8BDD</text>
          </svg>
          <div class="cv-donut-metrics">
            ${u.map(f=>`
              <div class="cv-donut-cell">
                <div class="cv-legend-item"><span class="cv-dot" style="background:${f.col}"></span>${f.lbl}</div>
                <div class="cv-donut-cell-v"><strong>${P(f.val)}</strong> <span class="cv-lbl">(${r>0?Math.round(f.val/m*100):0}%)</span></div>
              </div>`).join("")}
            <div class="cv-donut-cell">
              <div class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003</div>
              <div class="cv-donut-cell-v"><strong>${P(n)}</strong></div>
            </div>
          </div>
        </div>
        ${t>0?`<div class="cv-save-strip">
                <span>\u2726 \u63D0\u793A\u8BCD\u7F13\u5B58\u547D\u4E2D\u7387 ${s?.cacheHitRate??0}%</span>
                <span>\u7701\u7EA6 ${d}% \u8F93\u5165\u8D39${p>.005?`\uFF08\u2248 ${it(p)}\uFF09`:""}</span>
              </div>`:""}
      </div>

      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u4E0A\u4E0B\u6587\u89E3\u5256\u53F0 \xB7 \u5206\u7C7B\u6E05\u5355</span>
          <span>${l.length>0?`${l.length} \u7C7B \xB7 ${P(o)}`:"\u6682\u65E0\u660E\u7EC6"}</span>
        </div>
        ${l.length>0?`<div class="cv-cat-list">${l.map((f,h)=>`
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item" style="color:${e?"#e2e8f0":"#1e293b"};">
                      <span class="cv-dot" style="background:${ct[h%ct.length]}"></span>
                      <span>${j(f.label)}</span>
                    </span>
                    <span><strong>${P(f.tokens)}</strong> <span class="cv-lbl">(${f.percent}%)</span></span>
                  </div>
                  <div class="cv-bar-track">
                    <div class="cv-bar-fill" style="width:${Math.min(100,f.percent)}%;background:${ct[h%ct.length]}"></div>
                  </div>
                  ${f.children&&f.children.length>0?`<div class="cv-chips">${f.children.slice(0,6).map(g=>`<span class="cv-chip">${j(g.label)} \xB7 ${P(g.tokens)}</span>`).join("")}</div>`:""}
                </div>`).join("")}</div>`:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
      </div>
    </div>
  `}function Ve(s,e){let o=s??(e?Date.parse(e):Number.NaN);if(!Number.isFinite(o)||o<=0)return"\u91CD\u7F6E\u65F6\u95F4\u5F85\u540C\u6B65";let a=Date.now(),t=o-a,i=new Date(o),n=v=>String(v).padStart(2,"0"),r=new Date(a),c=i.getFullYear()===r.getFullYear()&&i.getMonth()===r.getMonth()&&i.getDate()===r.getDate()?`${n(i.getHours())}:${n(i.getMinutes())}`:`${i.getMonth()+1}/${i.getDate()} ${n(i.getHours())}:${n(i.getMinutes())}`;if(t<=6e4)return`\u5373\u5C06\u91CD\u7F6E \xB7 ${c}`;let d=Math.floor(t/6e4),p=Math.floor(d/1440),u=Math.floor(d%1440/60),m=d%60,k="";return p>0?k=u>0?`${p}\u5929${u}\u65F6\u540E`:`${p}\u5929\u540E`:u>0?k=m>0?`${u}\u65F6${m}\u5206\u540E`:`${u}\u5C0F\u65F6\u540E`:k=`${m}\u5206\u540E`,`${k} \xB7 ${c}`}function We(s,e){let o=[];for(let n of s)for(let r of n.buckets??[])o.push({bucket:r,groupName:n.displayName||""});if(o.length===0)return{bucket5h:null,bucket7d:null};let a=(e||"").toLowerCase(),t=n=>{let r=`${n.groupName} ${n.bucket.bucketId} ${n.bucket.displayName}`.toLowerCase();return!!(a.includes("claude")&&r.includes("claude")||a.includes("gemini")&&r.includes("gemini")||a.includes("gpt")&&r.includes("gpt"))},i=n=>{let r=o.filter(d=>n.test(`${d.bucket.window} ${d.bucket.bucketId} ${d.bucket.displayName}`));if(r.length===0)return null;let l=r.filter(t),c=l.length>0?l:r;return c.sort((d,p)=>d.bucket.remainingPercent-p.bucket.remainingPercent),c[0].bucket};return{bucket5h:i(/5h|5\s*hour|five/i),bucket7d:i(/week|7d|7\s*day/i)}}function Ye(s,e,o,a){let{bucket5h:t,bucket7d:i}=We(s,o),n=(r,l,c)=>{if(!c)return`
        <div class="cv-qcard">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
            <span class="cv-qcard-pct mut">--%</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:0%"></div></div>
          <div class="cv-qcard-reset">${e==="no_permission"?"\u65E0\u6743\u9650\u8BFB\u53D6":e==="error"?"\u6682\u672A\u8FDE\u63A5":"\u540C\u6B65\u4E2D\u2026"}</div>
        </div>
      `;let d=Math.max(0,Math.min(100,c.remainingPercent)),p=d<=20?"#f43f5e":d<=45?"#f59e0b":a?"#34d399":"#10b981",u=d<=20?"is-danger":d<=45?"is-warn":"is-ok",m=Ve(c.resetAtMs,c.resetTime),k=c.pacePercentPerHour!==null&&c.pacePercentPerHour>0?`\u5F53\u524D\u6D88\u8017\u901F\u7387\u7EA6 ${c.pacePercentPerHour.toFixed(1)}%/h`:`${c.displayName||r} \u5269\u4F59 ${d}%`;return`
      <div class="cv-qcard" title="${j(k)}">
        <div class="cv-qcard-top">
          <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
          <span class="cv-qcard-pct ${u}">${d.toFixed(d%1===0?0:1)}%</span>
        </div>
        <div class="cv-qtrack">
          <div class="cv-qfill" style="width:${d.toFixed(1)}%;background:${p};"></div>
        </div>
        <div class="cv-qcard-reset">\u91CD\u7F6E ${j(m)}</div>
      </div>
    `};return`
    <div class="cv-quota-2">
      ${n("5 \u5C0F\u65F6\u989D\u5EA6","5h",t)}
      ${n("7 \u5929\u989D\u5EA6","7d",i)}
    </div>
  `}function De(s){let e=s.session,o=e?.allTurns&&e.allTurns.length>0?e.allTurns:e?.recentTurns??[],a=[...o].reverse(),t=e?.generationCount??o.length,i=e?.totalInputTokens??0,n=e?.totalCacheReadTokens??0,r=e?.totalOutputTokens??0,l=e?.totalThinkingTokens??0,c=i+n+r,d=e?.cacheHitRate??0,p=e?.estimatedCostUsd??0,u=0,m=0,k=0,v=0,b=0,$=0;for(let x of o){let L=x.inputTokens+x.cacheReadTokens+x.outputTokens;x.cacheHitRate>=80?(u+=1,m+=L,k+=x.costUsd):(v+=1,b+=L,$+=x.costUsd)}let f=_e(o,s.heatmapMetric,s.isDark),h=s.usageFilter==="high_cache"?a.filter(x=>x.cacheHitRate>=80):s.usageFilter==="low_cache"?a.filter(x=>x.cacheHitRate<80):a,g=h.length>0?h.slice(0,100).map(x=>{let L=x.durationMs??x.streamingMs,R=L?L>=3e4?"slow":L>=1e4?"mid":"fast":"mut",z=x.inputTokens+x.cacheReadTokens,H=`\u7B2C #${x.idx} \u8F6E \xB7 \u65B0\u589E\u8F93\u5165 ${P(x.inputTokens)} + \u7F13\u5B58\u8BFB\u53D6 ${P(x.cacheReadTokens)}`,G=x.thinkingTokens>0?`\u603B\u8F93\u51FA ${P(x.outputTokens)}\uFF08\u542B\u6DF1\u5EA6\u601D\u8003 ${P(x.thinkingTokens)}\uFF09`:`\u603B\u8F93\u51FA ${P(x.outputTokens)}`,U=(x.status??"ok")==="ok";return`<tr>
              <td class="mut" title="\u7B2C #${x.idx} \u8F6E">${zt(x.timestampMs)}</td>
              <td class="cv-mod-cell" title="${j(x.modelName)}">${j(Zt(x.modelName))}</td>
              <td class="r" title="${j(H)}">${P(z)}</td>
              <td class="r" title="${j(G)}">${P(x.outputTokens)}</td>
              <td class="r">${x.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${it(x.costUsd,!0)}</td>
              <td class="r">${Qt(x.ttftMs)}</td>
              <td class="r ${R}">${Qt(L)}</td>
              <td class="r">${x.tps?`${x.tps} tok/s`:"\u2014"}</td>
              <td class="r"><span class="cv-st ${U?"is-ok":"is-err"}">\u25CF ${U?"\u6210\u529F":"\u5F02\u5E38"}</span></td>
            </tr>`}).join(""):'<tr><td colspan="10" class="cv-empty">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u8BF7\u6C42\u660E\u7EC6\u8BB0\u5F55</td></tr>';return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        <span class="cv-lbl" style="font-weight:600;color:${s.isDark?"#cbd5e1":"#334155"};">\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5</span>
        ${f.rangeLabel?`<span class="cv-pill">${j(f.rangeLabel)}</span>`:""}
        <span class="cv-pill">\u547D\u4E2D ${d}%</span>
        <span class="cv-pill is-ok">\u4F30 ${it(p)}</span>
      </div>
      <div class="cv-top-acts">
        <div class="cv-seg">
          <button type="button" class="${s.heatmapMetric==="tokens"?"is-active":""}" data-hm="tokens">Token</button>
          <button type="button" class="${s.heatmapMetric==="requests"?"is-active":""}" data-hm="requests">\u8BF7\u6C42</button>
          <button type="button" class="${s.heatmapMetric==="cost"?"is-active":""}" data-hm="cost">\u8D39\u7528</button>
        </div>
        <button type="button" class="cv-icon-btn" data-act="refresh" title="\u5237\u65B0\u989D\u5EA6\u4E0E\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF">\u21BB</button>
        <button type="button" class="cv-icon-btn" data-act="close" title="\u6536\u8D77">\xD7</button>
      </div>
    </div>

    ${Ye(s.quotaGroups,s.quotaState,s.modelLabel,s.isDark)}

    <div class="cv-card" style="padding:6.5px 9px;">
      ${f.html}
    </div>

    <div class="cv-summary-line">
      <span>${t} \u4E2A\u8BF7\u6C42 \xB7 \u65B0\u589E\u8F93\u5165 ${P(i)} \xB7 \u8F93\u51FA ${P(r)}${l>0?`\uFF08\u601D\u8003 ${P(l)}\uFF09`:""} \xB7 \u7F13\u5B58\u8BFB\u53D6 ${P(n)}${e&&e.compactionCount>0?` \xB7 \u538B\u7F29 ${e.compactionCount} \u6B21`:""}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${s.usageFilter==="all"?" is-active":""}" data-ufilter="all">
        <div class="cv-fcard-k">\u5168\u90E8\u8BF7\u6C42</div>
        <div class="cv-fcard-v"><strong>${t}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${P(c)} token \xB7 \u4F30 ${it(p)}</div>
      </button>
      <button type="button" class="cv-fcard${s.usageFilter==="high_cache"?" is-active":""}" data-ufilter="high_cache">
        <div class="cv-fcard-k">\u9AD8\u7F13\u5B58\u547D\u4E2D (\u226580%)</div>
        <div class="cv-fcard-v"><strong>${u}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${P(m)} token \xB7 \u4F30 ${it(k)}</div>
      </button>
      <button type="button" class="cv-fcard${s.usageFilter==="low_cache"?" is-active":""}" data-ufilter="low_cache">
        <div class="cv-fcard-k">\u4F4E\u547D\u4E2D / \u51B7\u542F\u52A8 (&lt;80%)</div>
        <div class="cv-fcard-v"><strong>${v}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${P(b)} token \xB7 \u4F30 ${it($)}</div>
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
          <tbody>${g}</tbody>
        </table>
      </div>`:Ge(e,s.isDark)}
  `}function ce(s){return s.kind==="context"?Oe(s):s.kind==="speed"?Ne(s):De(s)}var Ue=564,de=460;function Jt(s){return Ue}function pe(s,e){let o=s?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",a=s?"rgba(255, 255, 255, 0.033)":"#f8fafc",t=s?"rgba(255, 255, 255, 0.032)":"#ffffff",i=s?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)",n=s?"rgba(255, 255, 255, 0.072)":"rgba(148, 163, 184, 0.18)",r=s?"#eceef2":"#0f172a",l=s?"#949cad":"#64748b",c=s?"rgba(255, 255, 255, 0.07)":"rgba(15, 23, 42, 0.045)",d=s?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)",p=s?"#818cf8":"#4f46e5",u=s?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.42) 50%, transparent 92%)";return`
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${Jt(e)}px;
      max-width: calc(100vw - 24px);
      display: flex;
      flex-direction: column;
      background: ${o};
      border: 1px solid ${i};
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
    .cv-body::-webkit-scrollbar-thumb { background: ${i}; border-radius: 99px; }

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
    .cv-icon-btn:hover { background: ${c}; color: ${r}; border-color: ${n}; }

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
      border: 1px solid ${n};
      background: ${a};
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
      background: ${a};
      border: 1px solid ${n};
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
      border-top: 1px solid ${n};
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
      border: 1px solid ${n};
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
      border: 1px solid ${n};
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
      border: 1px solid ${n};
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
    .cv-speed-tbl-wrap::-webkit-scrollbar-thumb { background: ${i}; border-radius: 99px; }
    .cv-tbl { width: 100%; border-collapse: collapse; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    .cv-tbl th {
      text-align: left; font-size: 8.5px; font-weight: 600; color: ${l};
      padding: 0 4px 4.5px; border-bottom: 1px solid ${n};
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
      border: 1px solid ${n};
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
      border: 1px solid ${n};
      border-radius: 9px;
      overflow: hidden;
      margin-bottom: 7px;
    }
    .cv-fcard {
      position: relative;
      text-align: left;
      border: none;
      border-right: 1px solid ${n};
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
      border: 1px solid ${n};
      border-radius: 8.5px;
      background: ${t};
    }
    .cv-req-wrap::-webkit-scrollbar { width: 4px; height: 4px; }
    .cv-req-wrap::-webkit-scrollbar-thumb { background: ${i}; border-radius: 99px; }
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
      border-bottom: 1px solid ${n};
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
      border: 1px solid ${n};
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
    .cv-cat-list::-webkit-scrollbar-thumb { background: ${i}; border-radius: 99px; }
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

    ${ne(s)}
  `}var xe="agy-prism-l2-style",mt="data-agy-prism-inline-monitor",he="data-agy-prism-lp-bound",ye="agy-prism-l2-popover-host",Rt="agy-prism-l2-mlab-host",we="agy-prism-l2-hold-host",$e="agy-prism-l2-ctxmenu-host",be="agy-prism-ctx-viz-style",ue="agy-prism-speed-chart-mode",me="agy-prism-heatmap-metric",je=[xe,ye,Rt,we,$e,"agy-prism-l2-popover","agy-prism-l2-mlab-popup","agy-prism-l2-ctxmenu"];function te(s,e,o){try{let a=window.localStorage?.getItem(s);if(a&&e.includes(a))return a}catch{}return o}function ee(s,e){try{window.localStorage?.setItem(s,e)}catch{}}function Ke(){let s=document.body,e=document.documentElement;if(s?.classList.contains("theme-dark"))return!0;if(s?.classList.contains("theme-light"))return!1;if(e.classList.contains("dark")||e.getAttribute("data-theme")==="dark")return!0;if(e.classList.contains("light")||e.getAttribute("data-theme")==="light")return!1;let o=getComputedStyle(e).colorScheme||"";if(o==="dark")return!0;if(o==="light")return!1;let t=(s&&getComputedStyle(s).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return t?.299*Number(t[1])+.587*Number(t[2])+.114*Number(t[3])<135:!0}function ht(s){return s==="obsidian"?!0:s==="crystal"?!1:Ke()}function It(s){if(!s)return null;let e=Object.keys(s).find(d=>d.startsWith("__reactFiber$")||d.startsWith("__reactInternalInstance$"));if(!e)return null;let o=s[e],a=[],t,i,n,r,l,c=0;for(;o&&c<420;){c++;let d=o.memoizedProps??o.pendingProps,p=o.memoizedState,u=[];d&&typeof d=="object"&&(u.push(d),d.value&&typeof d.value=="object"&&u.push(d.value)),p&&typeof p=="object"&&p.memoizedState&&typeof p.memoizedState=="object"&&u.push(p.memoizedState);for(let m of u)a.length===0&&Array.isArray(m.modelOptions)&&m.modelOptions.length>0&&(a=m.modelOptions,m.selectedModel&&typeof m.selectedModel=="object"&&(t=m.selectedModel)),!i&&typeof m.conversationId=="string"&&m.conversationId.length>8&&(i=m.conversationId),!r&&typeof m.setSelectedModel=="function"&&(r=m.setSelectedModel?.bind(m)),!r&&typeof m.unwrappedSetSelectedModel=="function"&&(r=m.unwrappedSetSelectedModel?.bind(m)),!n&&typeof m.setModelConfigByLabelForConversation=="function"&&(n=m.setModelConfigByLabelForConversation?.bind(m)),!l&&typeof m.setCurrentModelConfigByLabel=="function"&&(l=m.setCurrentModelConfigByLabel?.bind(m));if(a.length>0&&(r||n||l))break;o=o.return??null}return a.length===0&&!n&&!r&&!l?null:{modelOptions:a,selectedModel:t,conversationId:i,setByLabel:n,setSelected:r,setCurrentByLabel:l}}function Xe(s){if(s&&s.isConnected)return s;let e=Array.from(document.querySelectorAll('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]')).filter(o=>!o.closest('[data-testid="subagent-tab-conversation"]'));return e.find(o=>{let a=o.getBoundingClientRect();return a.width>0&&a.height>0})||e[0]||null}function Qe(s,e){let o=Xe(s),a=It(o);if(!a||a.modelOptions.length===0)return{ok:!1};let t;if(e.targetModelId){let i=e.targetModelId.toLowerCase();t=a.modelOptions.find(n=>String(n.modelId||"").toLowerCase()===i)}if(!t&&e.targetLabel){let i=e.targetLabel.trim().toLowerCase();t=a.modelOptions.find(n=>String(n.label||"").trim().toLowerCase()===i)}if(!t){let i=pt.find(c=>c.id===e.targetEffort)||pt[1],r=(e.targetLabel||a.selectedModel?.label||(s?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(c=>c.length>=2),l=-1;for(let c of a.modelOptions){let d=String(c.label||"");if(!d)continue;let p=0,u=d.toLowerCase();for(let m of r)u.includes(m)&&(p+=10);(i.matchRegex.test(d)||e.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(d))&&(p+=25),p>l&&(l=p,t=c)}}if(!t?.label)return{ok:!1};try{if(a.setSelected)return a.setSelected(t),{ok:!0,appliedLabel:t.label};if(a.setByLabel)return a.setByLabel(t.label,a.conversationId,!1),{ok:!0,appliedLabel:t.label};if(a.setCurrentByLabel)return a.setCurrentByLabel(t.label),{ok:!0,appliedLabel:t.label}}catch{return{ok:!1}}return{ok:!1}}function Ze(s){let e=s?.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]')||document.querySelector('.surface-composer-card, [data-testid="agent-input-box"]'),o=e?.querySelector('[data-lexical-editor="true"][contenteditable="true"], [contenteditable="true"][role="textbox"], [contenteditable="true"]')||document.querySelector('[data-lexical-editor="true"][contenteditable="true"], [data-testid="agent-input-box"] [contenteditable="true"]');if(!o)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u672A\u5B9A\u4F4D\u5230\u8F93\u5165\u6846\uFF0C\u5DF2\u590D\u5236 /compact \u5230\u526A\u8D34\u677F"};let a=(o.textContent||"").replace(/\u200b/g,"").trim();if(a.length>0&&a!=="/compact")return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u672A\u8986\u76D6\uFF0C\u5DF2\u590D\u5236 /compact"};if(o.focus(),a!=="/compact")try{document.execCommand("insertText",!1,"/compact")}catch{o.textContent="/compact",o.dispatchEvent(new InputEvent("input",{bubbles:!0,data:"/compact",inputType:"insertText"}))}let t=0,i=12,n=()=>{t++;let l=Array.from(document.querySelectorAll('[role="option"], [role="menuitem"], [data-testid*="slash"], [data-testid*="command"]')).find(d=>{let p=d.getBoundingClientRect();if(p.width===0||p.height===0)return!1;let u=(d.textContent||"").toLowerCase();return u.includes("/compact")||/^\s*compact\b/.test(u)});l&&l.click();let c=e?.querySelector('button[data-testid="send-button"], button[aria-label*="Send"], button[aria-label*="\u53D1\u9001"]')||document.querySelector('button[data-testid="send-button"]');if(c&&!c.disabled){window.setTimeout(()=>{c.disabled||c.click()},60);return}t<i?window.setTimeout(n,75):o.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",code:"Enter",bubbles:!0,cancelable:!0}))};return window.setTimeout(n,110),{ok:!0,message:"\u5DF2\u89E6\u53D1 /compact \u538B\u7F29\u6307\u4EE4"}}function ge(s,e){let o=`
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
  }`;return e?s?`${o}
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
    ::-webkit-scrollbar-thumb:hover { background: rgba(96, 165, 250, 0.48); }`:`${o}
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
  ::-webkit-scrollbar-thumb:hover { background: rgba(59, 130, 246, 0.46); }`:o}function fe(s){let e=s?"#d4d7df":"#334155",o=s?"#f1f5f9":"#0f172a";return`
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

    .bar[data-density="compact"] .unit { padding: 0 3.5px; gap: 3px; }
    .bar[data-density="minimal"] .unit-speed,
    .bar[data-density="minimal"] .unit-tokens { display: none; }
  `}function Je(s){return`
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
  `}function ta(s){let e=s?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",o=s?"#1a1d26":"#f8fafc",a=s?"#1f222c":"#f1f5f9",t=s?"#2b3040":"#e2e8f0",i=s?"rgba(255, 255, 255, 0.06)":"rgba(148, 163, 184, 0.26)",n=s?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.30)",r=s?"rgba(255, 255, 255, 0.08)":"rgba(148, 163, 184, 0.20)",l=s?"#eceef2":"#0f172a",c=s?"#949cad":"#64748b",d=s?"#666c7a":"#94a3b8",p=s?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)";return`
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
      border: 1px solid ${n};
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
      border-radius: 8.5px; background: ${o}; border: 1px solid ${n};
    }
    .mlab-bio-badge {
      width: 32px; height: 32px; border-radius: 7px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      flex-shrink: 0; border: 1.5px solid ${n}; background: ${a}; color: ${l};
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
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 48%, ${n});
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
      background: color-mix(in srgb, var(--sw-color, #8b5cf6) 18%, ${a});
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
      border: 1px solid ${i}; background: ${a}; color: ${l};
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
      border: 1px dashed ${n}; background: ${o};
      display: grid; place-items: center; font-size: 10px; font-weight: 700; color: ${l};
    }
    .mlab-slot.is-filled { border-style: solid; cursor: pointer; transition: transform 180ms ease, box-shadow 180ms ease; }
    .mlab-slot.is-channeling {
      transform: translateY(-2px) scale(1.09);
      box-shadow: 0 0 12px var(--sw-color, #8b5cf6), inset 0 0 8px rgba(255, 255, 255, 0.25);
    }
    .mlab-slot.tone-neutral { background: ${t}; border-color: ${n}; }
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
      background: ${e}; border: 1px solid ${n};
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
  `}function ea(s){let e=s?"rgba(20, 22, 29, 0.96)":"rgba(255, 255, 255, 0.98)",o=s?"rgba(255, 255, 255, 0.12)":"rgba(148, 163, 184, 0.28)",a=s?"#eceef2":"#0f172a";return`
    *, *::before, *::after { box-sizing: border-box; }
    .menu {
      position: fixed; pointer-events: auto; min-width: 184px; padding: 5px; border-radius: 12px;
      background: ${e}; border: 1px solid ${o};
      box-shadow: 0 18px 44px rgba(0, 0, 0, ${s?"0.58":"0.16"});
      color: ${a};
      font: 500 11.5px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    button {
      width: 100%; text-align: left; border: none; background: transparent; color: ${a};
      padding: 6.5px 9.5px; border-radius: 7.5px; cursor: pointer;
      display: flex; justify-content: space-between; font: inherit;
    }
    button:hover { background: rgba(20, 184, 166, 0.15); color: ${s?"#5eead4":"#0f766e"}; }
    hr { border: none; border-top: 1px solid ${o}; margin: 4px 0; }
  `}function ve(){for(let s of je)for(let e of document.querySelectorAll(`#${s}`))e.remove();for(let s of document.querySelectorAll(`[${mt}]`))s.remove()}function aa(){let s=window.__AGY_PRISM_L2_CONFIG__;if(!s)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}ve();let e=[],o=(B,A,C,S)=>{B.addEventListener(A,C,S),e.push(()=>B.removeEventListener(A,C,S))},a=null,t=null,i=null,n=null,r=null,l=null,c=null,d=null,p=null,u=null,m=null,k="",v="",b=Pt.map(B=>B.id),$=te(be,b,"vial"),f="comp",h="total",g=te(ue,["line","bar"],"line"),x=te(me,["tokens","requests","cost"],"tokens"),L="all",R="requests",z=new WeakSet,H=document.createElement("style");H.id=xe,H.textContent=ge(ht(s.themeMode),s.flags.theme),document.head.appendChild(H),e.push(()=>H.remove());let G=()=>{let B=document.querySelector('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]');return It(B)?.conversationId},U=(B=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let A=G();A&&(k=A),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:s.docGen,type:"pull_metrics",forceRefresh:B,conversationId:A}))}catch{}},w=()=>{d?.destroy(),d=null,c=null,v="",i&&(i.setAttribute("aria-expanded","false"),i=null),n=null,r=null,l=null,t&&(t.remove(),t=null)},O=()=>{u?.destroy(),u=null,p&&(p.remove(),p=null);for(let B of document.querySelectorAll(`#${Rt}`))B.remove()},V=()=>{m&&(m.remove(),m=null)};e.push(w,O,V);let F=(B,A,C,S)=>{if(t&&i===B&&l===S){w();return}t&&w(),O(),V();let _=document.createElement("div");_.id=ye,_.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none;";let q=_.attachShadow({mode:"open"});document.body.appendChild(_),t=_,i=B,n=A,r=C,l=S,B.setAttribute("aria-expanded","true");let Y=()=>{if(!l)return;let y=ht(s.themeMode),M=a?.session??null,E=(M?.modelName&&M.modelName!=="Unknown"?M.modelName:"")||(r?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",N=A.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),W=N?N.getBoundingClientRect():A.getBoundingClientRect(),D=Math.min(Jt(l),window.innerWidth-24),K=W.left+(W.width-D)*.5,Z=Math.max(12,Math.min(window.innerWidth-D-12,K)),X=Math.max(12,window.innerHeight-W.top+10),tt=Math.max(280,Math.min(de,window.innerHeight-32,W.top-18)),st=ce({kind:l,isDark:y,session:M,quotaGroups:a?.groups??[],quotaState:a?.quotaState??"unknown",modelLabel:E,vizStyle:$,subTrack:f,trendMode:h,speedChart:g,heatmapMetric:x,usageFilter:L,usageView:R,compactNotice:v});if(d?.destroy(),d=null,q.innerHTML=`
        <style>${pe(y,l)}</style>
        <section class="cv-panel" data-pop-kind="${l}" style="left:${Z}px;bottom:${X}px;height:${tt}px;" role="dialog">
          <div class="cv-body">${st}</div>
        </section>
      `,l==="context"){let T=q.querySelector('[data-viz-stage="1"]');T&&(d=new Ht(T,$),d.update({pct:M?.contextUsagePercent??0,usedTokens:M?.contextUsedTokens??0,maxTokens:M?.contextMaxTokens??0,cacheHitRate:M?.cacheHitRate??0,categories:M?.categories??[],isDark:y,animated:s.vialAnimation}))}q.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>U(!0)),q.querySelector('[data-act="close"]')?.addEventListener("click",()=>w()),q.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{let T=r||n||A;w(),J(T)}),q.querySelector('[data-act="compact"]')?.addEventListener("click",()=>{let T=Ze(n||A);T.ok?w():(v=T.message,Y())});for(let T of q.querySelectorAll("[data-viz]"))T.addEventListener("click",()=>{let I=T.dataset.viz;!I||I===$||($=I,ee(be,I),Y())});for(let T of q.querySelectorAll("[data-subtrack]"))T.addEventListener("click",()=>{let I=T.dataset.subtrack;!I||I===f||(f=I,Y())});for(let T of q.querySelectorAll("[data-trend]"))T.addEventListener("click",()=>{let I=T.dataset.trend;!I||I===h||(h=I,Y())});for(let T of q.querySelectorAll("[data-speedchart]"))T.addEventListener("click",()=>{let I=T.dataset.speedchart;!I||I===g||(g=I,ee(ue,I),Y())});for(let T of q.querySelectorAll("[data-hm]"))T.addEventListener("click",()=>{let I=T.dataset.hm;!I||I===x||(x=I,ee(me,I),Y())});for(let T of q.querySelectorAll("[data-ufilter]"))T.addEventListener("click",()=>{let I=T.dataset.ufilter;!I||I===L||(L=I,R!=="requests"&&(R="requests"),Y())});for(let T of q.querySelectorAll("[data-uview]"))T.addEventListener("click",()=>{let I=T.dataset.uview;!I||I===R||(R=I,Y())})};c=Y,Y(),U(!1)},J=B=>{if(p){O();return}w(),V(),B.getAttribute("aria-expanded")==="true"&&document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:!0}));for(let Z of document.querySelectorAll(`#${Rt}`))Z.remove();let A=ht(s.themeMode),C=document.createElement("div");C.id=Rt,C.style.cssText="position:fixed;inset:0;z-index:2147483050;pointer-events:none;";let S=C.attachShadow({mode:"open"}),_=document.createElement("style");_.textContent=ta(A);let q=document.createElement("div");q.className="mlab-popup";let Y=B.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),y=B.getBoundingClientRect(),M=Y?Y.getBoundingClientRect():y,E=Math.min(548,window.innerWidth-24),N=M.left+(M.width-E)*.5,W=Math.max(12,Math.min(window.innerWidth-E-12,N)),D=Math.max(12,window.innerHeight-M.top+10);q.style.left=`${W}px`,q.style.bottom=`${D}px`,S.appendChild(_),S.appendChild(q),document.body.appendChild(C),p=C,u=new Ft(q,{onModelPicked:(Z,X,tt,st)=>{let T=Qe(B,{targetLabel:Z,targetModelId:st,targetEffort:X});return T.ok&&window.setTimeout(()=>U(!0),160),T},onClose:()=>O()}),u.setAnimated(!0);let K=It(B);if(a?.models&&u.setModels(a.models),K&&K.modelOptions.length>0){let Z=K.modelOptions.filter(tt=>!!tt.label&&!tt.disabled).map(tt=>{let st=tt.quotaInfo,T=typeof st?.remainingFraction=="number"?Number((Math.max(0,Math.min(1,st.remainingFraction))*100).toFixed(1)):null;return{label:String(tt.label||""),modelId:tt.modelId?String(tt.modelId):void 0,tagTitle:tt.tagTitle?String(tt.tagTitle):void 0,remainingPercent:T}}),X=K.selectedModel?.label||B.getAttribute("data-model-label")||(B.textContent||"").trim();u.setHostModelChoices(Z,X)}U(!1)},et=null,Q=null,at=(B=!1)=>{if(Q!==null&&(cancelAnimationFrame(Q),Q=null),!et)return;let A=et;et=null,B&&A.shadowRoot?(A.shadowRoot.querySelector(".hold-frame")?.classList.add("is-burst"),A.shadowRoot.querySelector(".hold-pill")?.classList.add("is-burst"),window.setTimeout(()=>A.remove(),200)):A.remove()};e.push(()=>at(!1));let rt=B=>{at(!1);let A=ht(s.themeMode),C=B.getBoundingClientRect(),S=document.createElement("div");S.id=we,S.style.cssText="position:fixed;inset:0;z-index:2147483080;pointer-events:none;";let _=S.attachShadow({mode:"open"}),q=6.2,Y=2*Math.PI*q,y=Math.max(78,Math.min(window.innerWidth-78,C.left+C.width*.5)),M=Math.max(8,C.top-32);_.innerHTML=`
      <style>${Je(A)}</style>
      <div class="hold-frame" style="left:${C.left-2}px;top:${C.top-2}px;width:${C.width+4}px;height:${C.height+4}px;">
        <div class="hold-bar-track"><div class="hold-bar-fill"></div></div>
      </div>
      <div class="hold-pill" style="left:${y}px;top:${M}px;">
        <svg class="hold-ring" viewBox="0 0 16 16" aria-hidden="true">
          <defs>
            <linearGradient id="holdGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#38bdf8" />
              <stop offset="50%" stop-color="#8b5cf6" />
              <stop offset="100%" stop-color="#ec4899" />
            </linearGradient>
          </defs>
          <circle class="tr" cx="8" cy="8" r="${q}" />
          <circle class="fg" cx="8" cy="8" r="${q}" stroke="url(#holdGrad)" stroke-dasharray="${Y.toFixed(2)}" stroke-dashoffset="${Y.toFixed(2)}" transform="rotate(-90 8 8)" />
        </svg>
        <span>\u5143\u7D20\u9009\u62E9\u5668</span>
        <span class="hold-pct">0%</span>
      </div>
    `,document.body.appendChild(S),et=S;let E=_.querySelector(".hold-bar-fill"),N=_.querySelector(".hold-ring .fg"),W=_.querySelector(".hold-pct");return D=>{let K=Math.max(0,Math.min(1,D));E&&(E.style.width=`${(K*100).toFixed(1)}%`),N&&N.setAttribute("stroke-dashoffset",(Y*(1-K)).toFixed(2)),W&&(W.textContent=`${Math.round(K*100)}%`)}},ft=B=>{let A=B;for(let C=0;C<5;C++){let S=A.parentElement;if(!S||S===document.body)break;let _=getComputedStyle(S);if((_.display==="flex"||_.display==="inline-flex")&&_.flexDirection!=="column"&&_.flexDirection!=="column-reverse")return{container:S,anchorNode:A};A=S}return B.parentElement?{container:B.parentElement,anchorNode:B}:null},vt=(B,A)=>{let C=B.shadowRoot?.querySelector(".bar");if(!C)return;let S=A?.getBoundingClientRect().width||window.innerWidth;C.dataset.density=S<420?"minimal":S<520?"compact":"full"},gt=B=>{let A=B.shadowRoot;if(!A)return;let C=ht(s.themeMode),S=a?.session,_=!!(S&&S.contextMaxTokens>0),q=S?.contextUsagePercent??0,Y=S?.contextUsedTokens??0,y=S?.contextMaxTokens??0,M=S?.streamingTps??null,N=2*Math.PI*6.5,W=A.querySelector(".unit-ctx"),D=A.querySelector(".ctx-ring-fg"),K=A.querySelector(".ctx-val");if(D)if(!_)D.setAttribute("stroke-dasharray","3.4 3.41"),D.setAttribute("stroke-dashoffset","0"),D.setAttribute("stroke",C?"#d4d4d8":"#64748b");else{let I=Math.max(.02,Math.min(1,q/100)),dt=lt(q).mid;D.setAttribute("stroke-dasharray",N.toFixed(2)),D.setAttribute("stroke-dashoffset",(N*(1-I)).toFixed(2)),D.setAttribute("stroke",dt)}K&&(K.textContent=_?`${Math.round(q)}%`:"--%"),W&&(W.title=_?`\u5F53\u524D\u4E0A\u4E0B\u6587\uFF1A${q}%\uFF08${P(Y)} / ${P(y)}\uFF09\xB7 \u7F13\u5B58\u547D\u4E2D ${S?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u4E0A\u4E0B\u6587\u76D1\u63A7`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA \xB7 \u70B9\u51FB\u67E5\u770B");let Z=A.querySelector(".unit-speed"),X=A.querySelector(".speed-val");X&&(X.textContent=M!==null?`${M} tok/s`:"-- tok/s"),Z&&(Z.title=M!==null?`\u8F93\u51FA\u901F\u5EA6\uFF1A${M} tok/s${S?.peakTps?`\uFF08\u5CF0\u503C ${S.peakTps} tok/s\uFF09`:""}${S?.avgTtftMs?` \xB7 \u9996\u5B57 ${S.avgTtftMs}ms`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u8D8B\u52BF\u56FE`:"\u7B49\u5F85\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 \xB7 \u70B9\u51FB\u67E5\u770B\u901F\u5EA6\u9762\u677F");let tt=A.querySelector(".unit-tokens"),st=A.querySelector(".tokens-val"),T=S?S.totalInputTokens+S.totalCacheReadTokens+S.totalOutputTokens:0;st&&(st.textContent=T>0?P(T):"--"),tt&&(tt.title=S&&T>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${P(T)}\uFF08\u4F30 ${it(S.estimatedCostUsd)}\uFF09\xB7 \u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6")},xt=()=>{let B=document.querySelectorAll('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]'),A=ht(s.themeMode);for(let C of B){if(C.closest('[data-testid="subagent-tab-conversation"]'))continue;let S=C.getBoundingClientRect();if(S.width===0&&S.height===0)continue;let _=It(C)?.conversationId;if(_&&k&&_!==k&&(k=_,U(!1)),!s.flags.vial)continue;let q=ft(C);if(!q)continue;let{container:Y,anchorNode:y}=q,M=C.closest('.surface-composer-card, [data-testid="agent-input-box"]'),E=Y.querySelector(`:scope > [${mt}]`);if(!E){M?.querySelectorAll(`[${mt}]`).forEach(K=>K.remove()),E=document.createElement("span"),E.setAttribute(mt,"1"),E.style.cssText="display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;";let N=E.attachShadow({mode:"open"});N.innerHTML=`
          <style>${fe(A)}</style>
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
        `,y.insertAdjacentElement("afterend",E);let W=E,D=(K,Z)=>{let X=N.querySelector(K);X?.addEventListener("click",tt=>{tt.stopPropagation(),F(X,W,C,Z)})};if(D(".unit-ctx","context"),D(".unit-speed","speed"),D(".unit-tokens","usage"),M&&typeof ResizeObserver<"u"&&!z.has(M)){z.add(M);let K=new ResizeObserver(()=>{let Z=Y.querySelector(`:scope > [${mt}]`);Z&&vt(Z,M)});K.observe(M),e.push(()=>K.disconnect())}}vt(E,M),gt(E)}};{let C=null,S=!1,_=!1,q=!1,Y=!1,y=null,M=0,E=0,N=0,W=null,D=null,K=T=>{let I=T.target;if(!(I instanceof Element))return null;let dt=I.closest('[data-testid="model-selector-trigger"], button[aria-label^="Select model"]');return!dt||dt.closest('[data-testid="subagent-tab-conversation"]')?null:dt},Z=()=>{Y=!0,y!==null&&window.clearTimeout(y),y=window.setTimeout(()=>{Y=!1,y=null},450)},X=(T=!1)=>{S=!1,W!==null&&(window.clearTimeout(W),W=null),D=null,C&&(C.removeAttribute("data-agy-prism-pressing"),C=null),at(T)},tt=()=>{if(!S||q||!C)return;let T=C;q=!0,Z(),D?.(1),X(!0),J(T)};e.push(()=>{X(!1),y!==null&&(window.clearTimeout(y),y=null)}),o(document,"mousedown",T=>{K(T)&&T.stopPropagation()},!0),o(document,"pointerdown",T=>{let I=typeof T.composedPath=="function"?T.composedPath():[T.target],dt=t?I.includes(t):!1,ke=I.some(Tt=>Tt instanceof HTMLElement&&Tt.hasAttribute(mt)),Me=p?I.includes(p):!1,Se=m?I.includes(m):!1,qt=K(T);t&&!dt&&!ke&&w(),p&&!Me&&O(),m&&!Se&&V();let _t=T;if(!qt||_t.button!==0)return;T.stopPropagation(),X(!1),C=qt,S=!0,_=!1,q=!1,Y=!1,M=_t.clientX,E=_t.clientY,N=performance.now(),qt.setAttribute("data-agy-prism-pressing","1"),W=window.setTimeout(()=>tt(),460);let ae=Tt=>{if(!S||!C)return;let Ot=Tt-N;Ot>=80&&!D&&(_=!0,D=rt(C));let Te=Math.min(1,Math.max(0,(Ot-80)/380));if(D?.(Te),Ot>=460){tt();return}Q=requestAnimationFrame(ae)};Q=requestAnimationFrame(ae)},!0),o(window,"pointermove",T=>{if(!S)return;let I=T;Math.hypot(I.clientX-M,I.clientY-E)>10&&(_&&Z(),X(!1))},!0);let st=T=>{if(!(!S&&!q))if(S&&!q){let I=performance.now()-N,dt=_||I>=120;X(!1),dt&&Z()}else q&&(q=!1,T.preventDefault(),T.stopPropagation())};o(window,"pointerup",st,!0),o(window,"mouseup",st,!0),o(window,"pointercancel",()=>{S&&(_&&Z(),X(!1))},!0),o(window,"blur",()=>{S&&X(!1)}),o(window,"wheel",()=>{S&&(_&&Z(),X(!1))},{capture:!0,passive:!0}),o(document,"contextmenu",()=>{S&&X(!1)},!0),o(document,"click",T=>{if(!Y)return;K(T)&&(Y=!1,y!==null&&(window.clearTimeout(y),y=null),T.preventDefault(),T.stopPropagation())},!0),o(document,"keydown",T=>{T.key==="Escape"&&(S&&X(!1),w(),O(),V())},!0)}if(s.themeMode==="host"){let B=ht(s.themeMode),A=new MutationObserver(()=>{let C=ht(s.themeMode);if(C!==B){B=C,H.textContent=ge(C,s.flags.theme);for(let S of document.querySelectorAll(`[${mt}]`)){let _=S.shadowRoot?.querySelector("style");_&&(_.textContent=fe(C))}t&&c&&c()}});document.body&&A.observe(document.body,{attributes:!0,attributeFilter:["class","data-theme"]}),A.observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),e.push(()=>A.disconnect())}if(s.flags.contextMenuBtw){let B=A=>{let C=document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');if(C){C.focus();try{document.execCommand("insertText",!1,`${A} `)}catch{C.textContent=`${A} `,C.dispatchEvent(new Event("input",{bubbles:!0}))}}};o(document,"contextmenu",A=>{let C=A,S=window.getSelection?String(window.getSelection()||"").trim():"";if(!S)return;C.preventDefault(),V();let _=document.createElement("div");_.id=$e,_.style.cssText="position:fixed;inset:0;z-index:2147483100;pointer-events:none;";let q=_.attachShadow({mode:"open"}),Y=Math.min(window.innerWidth-200,C.clientX),y=Math.min(window.innerHeight-210,C.clientY);q.innerHTML=`
        <style>${ea(ht(s.themeMode))}</style>
        <div class="menu" style="left:${Y}px;top:${y}px;">
          <button type="button" data-act="copy"><span>\u590D\u5236\u9009\u4E2D\u6587\u672C</span><span>\u2318C</span></button>
          <button type="button" data-act="btw"><span>\u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE</span><span>\u2726</span></button>
          <hr/>
          <button type="button" data-act="/plan"><span>\u586B\u5165 /plan</span><span>\u89C4\u5212</span></button>
          <button type="button" data-act="/compact"><span>\u586B\u5165 /compact</span><span>\u538B\u7F29</span></button>
          <button type="button" data-act="/learn"><span>\u586B\u5165 /learn</span><span>\u6C89\u6DC0</span></button>
          <button type="button" data-act="/grill-me"><span>\u586B\u5165 /grill-me</span><span>\u8BC4\u5BA1</span></button>
        </div>
      `,document.body.appendChild(_),m=_,q.querySelector(".menu")?.addEventListener("click",M=>{let E=M.target?.closest("button[data-act]");if(!E)return;let N=E.dataset.act||"";if(N==="copy")navigator.clipboard?.writeText(S).catch(()=>{});else if(N==="btw"){let W=document.querySelector('[data-testid="selection-btw-button"]');W?W.click():B(`/btw \u5173\u4E8E\u300C${S.slice(0,120)}\u300D\uFF1A`)}else N.startsWith("/")&&B(N);V()})})}window.__agyPrismLayer2PushTelemetry=B=>{a=B;for(let A of document.querySelectorAll(`[${mt}]`))gt(A);t&&c&&c(),u&&B.models&&u.setModels(B.models)},e.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let yt=!1,kt=new MutationObserver(()=>{yt||(yt=!0,window.setTimeout(()=>{yt=!1,xt()},180))});kt.observe(document.body,{childList:!0,subtree:!0}),e.push(()=>kt.disconnect());let St=window.setInterval(()=>U(!1),6e4);e.push(()=>window.clearInterval(St)),xt(),window.setTimeout(()=>U(!1),100),window.__agyPrismLayer2Cleanup=()=>{for(;e.length>0;)try{e.pop()?.()}catch{}ve();for(let B of document.querySelectorAll(`[${he}]`))B.removeAttribute(he);delete window.__agyPrismLayer2Cleanup}}aa();})();
