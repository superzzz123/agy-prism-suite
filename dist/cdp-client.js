"use strict";(()=>{var et=class{constructor(e,o){this.container=e;let n=`flask-clip-${o}`,t=`flask-grad-${o}`;e.innerHTML=`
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
    `,this.wavePath=e.querySelector(".flask-wave-front"),this.waveBackPath=e.querySelector(".flask-wave-back"),this.bubbleGroup=e.querySelector(".flask-bubble-layer"),this.steamGroup=e.querySelector(".flask-steam-layer"),this.applyColors(),this.drawFrame(0),this.wake()}wavePath;waveBackPath;bubbleGroup;steamGroup;rafId=null;phase=0;currentLevel=.22;targetLevel=.22;energy=.2;animated=!0;state={level:.22,color:"#3cc69e",accentColor:"#7be8c7",agitation:.15,bubbleRate:.15,steamRate:0};bubbles=[];puffs=[];destroyed=!1;setAnimated(e){this.animated=e,e?this.wake():(this.stopLoop(),this.currentLevel=this.targetLevel,this.drawFrame(0))}update(e,o=0){if(this.state={...this.state,...e},this.targetLevel=Math.max(.06,Math.min(.86,this.state.level)),this.energy=Math.min(1.5,this.energy+o+this.state.agitation*.5),this.applyColors(),!this.animated){this.currentLevel=this.targetLevel,this.drawFrame(0);return}this.wake()}splash(e=.85){this.energy=Math.min(1.6,this.energy+e);for(let o=0;o<4;o++)this.bubbles.push({x:34+Math.random()*42,y:108-Math.random()*12,r:1.5+Math.random()*2.2,vy:.7+Math.random()*.9,alpha:.75});this.wake()}getMouthClientPoint(){let e=this.container.getBoundingClientRect();return{x:e.left+e.width*.5,y:e.top+e.height*.22}}destroy(){this.destroyed=!0,this.stopLoop()}applyColors(){this.container.style.setProperty("--flask-color",this.state.color),this.container.style.setProperty("--flask-accent",this.state.accentColor)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=n=>{if(this.destroyed||!this.animated){this.rafId=null;return}if(document.hidden){this.rafId=null;return}let t=Math.min(.05,(n-e)/1e3);e=n,this.step(t),Math.abs(this.targetLevel-this.currentLevel)>.002||this.energy>.06||this.state.agitation>.1||this.state.bubbleRate>.05||this.state.steamRate>.02||this.bubbles.length>0||this.puffs.length>0?this.rafId=requestAnimationFrame(o):this.rafId=null};this.rafId=requestAnimationFrame(o)}stopLoop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}step(e){this.currentLevel+=(this.targetLevel-this.currentLevel)*Math.min(1,e*6),this.energy=Math.max(this.state.agitation*.4,this.energy*Math.pow(.28,e)),this.phase+=e*(2.6+this.energy*3.8+this.state.agitation*3.2),this.state.bubbleRate>.05&&this.bubbles.length<28&&Math.random()<this.state.bubbleRate*.65&&this.bubbles.push({x:24+Math.random()*62,y:111,r:1.6+Math.random()*2.8,vy:22+Math.random()*32+this.state.agitation*26,alpha:.52+Math.random()*.42});let o=112-this.currentLevel*64;this.bubbles=this.bubbles.filter(n=>(n.y-=n.vy*e,n.x+=Math.sin(this.phase+n.y*.14)*7.5*e,n.y>o+2)),this.state.steamRate>.05&&this.puffs.length<22&&Math.random()<this.state.steamRate*.68&&this.puffs.push({x:55+(Math.random()-.5)*18,y:22,vx:(Math.random()-.5)*18,vy:22+Math.random()*24,r:4.5+Math.random()*6.2,alpha:.62+Math.random()*.32}),this.puffs=this.puffs.filter(n=>(n.x+=n.vx*e,n.y-=n.vy*e,n.r+=9.5*e,n.alpha-=.44*e,n.alpha>.02&&n.y>-26)),this.drawFrame(o)}drawFrame(e){let o=e||112-this.currentLevel*64,n=2.1+this.energy*4.6+this.state.agitation*3.1,t=(i,a)=>{let r=[];for(let l=10;l<=100;l+=6){let c=o+Math.sin(l*.095+this.phase+i)*n*a+Math.cos(l*.17-this.phase*.7+i)*(n*.45*a);r.push(`${l===10?"M":"L"} ${l.toFixed(1)} ${c.toFixed(1)}`)}return r.push("L 100 116 L 10 116 Z"),r.join(" ")};this.wavePath.setAttribute("d",t(0,1)),this.waveBackPath.setAttribute("d",t(1.8,.8)),this.bubbleGroup.innerHTML=this.bubbles.map(i=>`<circle cx="${i.x.toFixed(1)}" cy="${i.y.toFixed(1)}" r="${i.r.toFixed(1)}" fill="rgba(255,255,255,${i.alpha.toFixed(2)})" />`).join(""),this.steamGroup.innerHTML=this.puffs.map(i=>`<circle cx="${i.x.toFixed(1)}" cy="${i.y.toFixed(1)}" r="${i.r.toFixed(1)}" fill="rgba(236,242,250,${i.alpha.toFixed(2)})" />`).join("")}};function we(s){return s>=80?{light:"#fda4af",mid:"#f43f5e",deep:"#be123c",rim:"#ffe4e6",backWave:"rgba(251, 113, 133, 0.36)",glow:"rgba(244, 63, 94, 0.36)",accent:"#fb7185",statusText:"\u4E34\u754C"}:s>=60?{light:"#fde68a",mid:"#f59e0b",deep:"#b45309",rim:"#fef3c7",backWave:"rgba(251, 191, 36, 0.34)",glow:"rgba(245, 158, 11, 0.34)",accent:"#fbbf24",statusText:"\u504F\u9AD8"}:{light:"#67e8f9",mid:"#14b8a6",deep:"#0284c7",rim:"#cffafe",backWave:"rgba(56, 189, 248, 0.32)",glow:"rgba(20, 184, 166, 0.34)",accent:"#2dd4bf",statusText:"\u5145\u88D5"}}var tt=class{constructor(e,o){this.canvas=e;let n=e.getContext("2d");if(!n)throw new Error("2D canvas unavailable");this.ctx=n,this.isDark=o?.isDark??this.detectDark(),e.style.cursor="pointer",e.addEventListener("click",this.onClick),e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.28;tilt=0;tiltVel=0;targetTilt=0;bubbles=[];animated=!0;destroyed=!1;isDark;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onClick=()=>{this.ripple(1.05,6)};onEnter=()=>{this.ripple(.45,2)};pointerNormX=0;hovering=!1;clickRing=0;onMove=e=>{if(!this.animated)return;let o=this.canvas.getBoundingClientRect();if(o.width<=0)return;let n=((e.clientX-o.left)/o.width-.5)*2;this.pointerNormX=Math.max(-1,Math.min(1,n)),this.hovering=!0,this.targetTilt=this.pointerNormX*.25,this.energy=Math.min(1.35,this.energy+.055),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};detectDark(){let e=document.documentElement,o=e.getAttribute("data-prism-theme");if(o==="crystal")return!1;if(o==="obsidian"||o==="pine"||o==="aurora")return!0;let n=e.getAttribute("data-theme");return e.classList.contains("dark")||n==="dark"||n==="obsidian"?!0:!(e.classList.contains("light")||n==="light"||n==="crystal")}setTheme(e){this.isDark=e,this.render()}setPercent(e,o){let n=Math.max(0,Math.min(100,e)),t=Math.abs(n-this.targetPct);if(this.targetPct=n,this.animated=o,this.initialized?this.energy=Math.min(1.3,this.energy+(t>1?.55:.22)):(this.initialized=!0,this.currentPct=n,this.energy=o?.68:0),!o){this.currentPct=this.targetPct,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<5&&n>6&&this.spawnBubbles(5),this.render(),this.wake()}ripple(e=.65,o=5){this.animated&&(this.energy=Math.min(1.65,this.energy+e),this.clickRing=1,this.tiltVel+=(Math.random()>.5?1:-1)*e*1.65,this.currentPct>4&&this.spawnBubbles(o),this.wake())}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("click",this.onClick),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){let o=this.canvas.clientWidth||72,n=this.canvas.clientHeight||136,t=Math.max(28,o-22),i=(o-t)/2,a=n-10;for(let r=0;r<e&&!(this.bubbles.length>=18);r++)this.bubbles.push({x:i+7+Math.random()*Math.max(8,t-14),y:a-6-Math.random()*14,r:1.1+Math.random()*1.9,vy:16+Math.random()*24,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.42})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=n=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(n-e)/1e3));e=n,this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,t*5.2);let i=this.currentPct>1?.28:.14;this.energy=Math.max(i,this.energy*Math.pow(.38,t));let r=((this.targetTilt===0?Math.sin(this.phase*.24)*.045:this.targetTilt)-this.tilt)*24;this.tiltVel=(this.tiltVel+r*t)*Math.pow(.16,t),this.tilt+=this.tiltVel*t,this.phase+=t*(2.5+this.energy*3),this.clickRing>0&&(this.clickRing=Math.max(0,this.clickRing-t*1.9));let l=this.canvas.clientHeight||136,c=14,p=l-10,d=Math.max(40,p-c),m=Math.max(.03,Math.min(.95,this.currentPct/100)),h=p-d*m;this.currentPct>4&&this.bubbles.length<11&&Math.random()<t*(2.2+this.energy*2.5)&&this.spawnBubbles(1),this.bubbles=this.bubbles.filter(g=>(g.y-=(g.vy+this.energy*14)*t,g.x+=Math.sin(this.phase*1.4+g.phase)*7*t,g.y>h+3)),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}pickPalette(e){let o=we(e);return{top:o.light,mid:o.mid,bottom:o.deep,backWave:o.backWave,meniscus:o.rim,halo:o.glow}}traceTestTube(e,o,n,t,i){let a=t/2,r=Math.max(n+8,i-a);e.beginPath(),e.moveTo(o,n),e.lineTo(o,r),e.arc(o+a,r,a,Math.PI,0,!0),e.lineTo(o+t,n),e.closePath()}render(){let e=Math.min(2,window.devicePixelRatio||1),o=this.canvas.clientWidth||72,n=this.canvas.clientHeight||136;(this.canvas.width!==Math.round(o*e)||this.canvas.height!==Math.round(n*e))&&(this.canvas.width=Math.round(o*e),this.canvas.height=Math.round(n*e));let t=this.ctx;t.save(),t.scale(e,e),t.clearRect(0,0,o,n);let i=Math.max(30,Math.min(o-20,48)),a=(o-i)/2,r=a+i,l=14,c=n-10,p=Math.max(40,c-l),d=o/2,m=this.pickPalette(this.currentPct),h=Math.max(.03,Math.min(.95,this.currentPct/100)),g=c-p*h,v=t.createRadialGradient(d,Math.max(g+12,c-i*.45),2,d,c-i*.3,i*.95);v.addColorStop(0,m.halo),v.addColorStop(1,"rgba(0, 0, 0, 0)"),t.save(),t.globalAlpha=this.isDark?.95:.45,t.fillStyle=v,t.fillRect(0,0,o,n),t.restore(),this.traceTestTube(t,a,l,i,c),t.save(),t.clip();let b=t.createLinearGradient(a,0,r,0);this.isDark?(b.addColorStop(0,"rgba(255, 255, 255, 0.08)"),b.addColorStop(.28,"rgba(13, 18, 30, 0.62)"),b.addColorStop(.76,"rgba(10, 14, 24, 0.72)"),b.addColorStop(1,"rgba(255, 255, 255, 0.09)")):(b.addColorStop(0,"rgba(255, 255, 255, 0.92)"),b.addColorStop(.28,"rgba(226, 236, 248, 0.62)"),b.addColorStop(.78,"rgba(214, 226, 242, 0.56)"),b.addColorStop(1,"rgba(255, 255, 255, 0.88)")),t.fillStyle=b,t.fillRect(a-2,l-2,i+4,p+6);let k=1.5+this.energy*3.1,y=P=>(P-d)*this.tilt;t.beginPath(),t.moveTo(a-2,c+4);for(let P=a-2;P<=r+2;P+=2.5){let q=g-1.2+y(P)*-.65+Math.sin(P*.13+this.phase+1.8)*(k*.72);t.lineTo(P,q)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=m.backWave,t.fill();let u=t.createLinearGradient(0,g-4,0,c);u.addColorStop(0,m.top),u.addColorStop(.42,m.mid),u.addColorStop(1,m.bottom);let w=[];t.beginPath(),t.moveTo(a-2,c+4);for(let P=a-2;P<=r+2;P+=2){let q=g+y(P)+Math.sin(P*.115+this.phase)*k+Math.cos(P*.21-this.phase*.72)*(k*.34);w.push({x:P,y:q}),t.lineTo(P,q)}t.lineTo(r+2,c+4),t.closePath(),t.fillStyle=u,t.fill();let $=t.createRadialGradient(d-2,c-7,1,d,c-6,i*.56);if($.addColorStop(0,"rgba(255, 255, 255, 0.34)"),$.addColorStop(1,"rgba(255, 255, 255, 0)"),t.fillStyle=$,t.fillRect(a,c-i,i,i),w.length>2){t.beginPath(),t.moveTo(w[0].x,w[0].y+.4);for(let P=1;P<w.length;P++)t.lineTo(w[P].x,w[P].y+.4);t.strokeStyle=m.meniscus,t.lineWidth=1.65,t.stroke()}for(let P of this.bubbles)t.beginPath(),t.arc(P.x,P.y,P.r,0,Math.PI*2),t.fillStyle=`rgba(255, 255, 255, ${(P.alpha*.42).toFixed(2)})`,t.fill(),t.strokeStyle=`rgba(255, 255, 255, ${P.alpha.toFixed(2)})`,t.lineWidth=.8,t.stroke();let L=t.createLinearGradient(a+3,0,a+13,0);if(L.addColorStop(0,this.isDark?"rgba(255,255,255,0.30)":"rgba(255,255,255,0.72)"),L.addColorStop(.55,this.isDark?"rgba(255,255,255,0.10)":"rgba(255,255,255,0.22)"),L.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=L,t.fillRect(a+3,l+4,10,p-12),t.beginPath(),t.moveTo(r-4.2,l+6),t.lineTo(r-4.2,c-i*.48),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.24)":"rgba(255, 255, 255, 0.65)",t.lineWidth=1.15,t.lineCap="round",t.stroke(),this.animated){let P=(Math.sin(this.phase*.42)+1)*.5*p,q=t.createLinearGradient(a,l+P-18,r,l+P+18);if(q.addColorStop(0,"rgba(255,255,255,0)"),q.addColorStop(.5,this.hovering?"rgba(255,255,255,0.24)":"rgba(255,255,255,0.11)"),q.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=q,t.fillRect(a,l+P-18,i,36),this.hovering){let oe=d+this.pointerNormX*(i*.34),X=t.createRadialGradient(oe,g,1,oe,g,16);X.addColorStop(0,"rgba(255,255,255,0.52)"),X.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=X,t.beginPath(),t.arc(oe,g,16,0,Math.PI*2),t.fill()}this.clickRing>.02&&(t.save(),t.globalAlpha=this.clickRing*.72,t.strokeStyle="#ffffff",t.lineWidth=1.4,t.beginPath(),t.ellipse(d,g+4,(1-this.clickRing)*i*.6+4,4.5,0,0,Math.PI*2),t.stroke(),t.restore())}t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.32)":"rgba(51, 65, 85, 0.26)",t.lineWidth=1;for(let P of[.25,.5,.75]){let q=Math.round(c-p*P)+.5,oe=P===.5?9:5.5;t.beginPath(),t.moveTo(r-oe-2,q),t.lineTo(r-2,q),t.stroke()}t.restore(),this.traceTestTube(t,a,l,i,c),t.strokeStyle=this.isDark?"rgba(226, 232, 240, 0.26)":"rgba(100, 116, 139, 0.34)",t.lineWidth=1.45,t.stroke();let I=i+7,N=d-I/2;t.beginPath(),t.roundRect(N,l-4.5,I,5.5,2.8);let F=t.createLinearGradient(N,0,N+I,0);this.isDark?(F.addColorStop(0,"rgba(226, 232, 240, 0.32)"),F.addColorStop(.32,"rgba(255, 255, 255, 0.55)"),F.addColorStop(.72,"rgba(148, 163, 184, 0.22)"),F.addColorStop(1,"rgba(226, 232, 240, 0.36)")):(F.addColorStop(0,"rgba(148, 163, 184, 0.38)"),F.addColorStop(.32,"rgba(255, 255, 255, 0.95)"),F.addColorStop(.72,"rgba(148, 163, 184, 0.32)"),F.addColorStop(1,"rgba(148, 163, 184, 0.42)")),t.fillStyle=F,t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.28)":"rgba(100, 116, 139, 0.36)",t.lineWidth=1,t.stroke();let U=`${Math.round(this.currentPct)}%`;t.font='700 10.5px -apple-system, BlinkMacSystemFont, "Inter", ui-monospace, monospace';let Z=t.measureText(U).width,z=Math.max(30,Z+9),C=17,O=l+p*.46-C/2;t.beginPath(),t.roundRect(d-z/2,O,z,C,8.5),t.fillStyle=this.isDark?"rgba(11, 14, 22, 0.64)":"rgba(255, 255, 255, 0.82)",t.fill(),t.strokeStyle=this.isDark?"rgba(255, 255, 255, 0.16)":"rgba(15, 23, 42, 0.12)",t.lineWidth=.85,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.textAlign="center",t.textBaseline="middle",t.fillText(U,d,O+C/2+.5),t.restore()}};var st=[{id:"vial",label:"\u5149\u5B66\u8BD5\u7BA1",short:"\u8BD5\u7BA1",desc:"\u787C\u7845\u5706\u5E95\u73BB\u7483\u8BD5\u7BA1\u4E0E\u5B9E\u65F6\u6DB2\u9762\u5FAE\u6F9C"},{id:"orb",label:"\u6D41\u4F53\u6C34\u7403",short:"\u6C34\u7403",desc:"\u7403\u5F62\u73BB\u7483\u7F69\u5185\u53CC\u5C42\u6D41\u4F53\u6CE2\u4E0E\u7126\u6563\u5149\u6655"},{id:"grid",label:"\u6676\u683C\u77E9\u9635",short:"\u6676\u683C",desc:"10\xD710 \u5149\u5B66\u5FAE\u6676\u683C\u6CE2\u626B\u77E9\u9635\uFF0C\u6BCF\u683C\u4EE3\u8868 1%"},{id:"gauge",label:"\u7CBE\u5BC6\u4EEA\u8868",short:"\u4EEA\u8868",desc:"240\xB0 \u523B\u5EA6\u4EEA\u8868\u5F27\u4E0E\u8109\u51B2\u6E38\u6807\u6D41\u5149"},{id:"prism",label:"\u68F1\u955C\u80FD\u91CF",short:"\u68F1\u955C",desc:"12 \u8282\u591A\u9762\u4F53\u5207\u9762\u6301\u7EED\u5145\u80FD\u6298\u5C04\u67F1"},{id:"rings",label:"\u540C\u5FC3\u53CC\u73AF",short:"\u53CC\u73AF",desc:"\u5916\u73AF\u4E0A\u4E0B\u6587\u5360\u6BD4\u4E0E\u626B\u63CF\u5149\u73AF + \u5185\u73AF\u7F13\u5B58\u547D\u4E2D"},{id:"hourglass",label:"\u6298\u5149\u6C99\u6F0F",short:"\u6C99\u6F0F",desc:"\u4E0A\u8154\u5269\u4F59\u7A7A\u95F4\u4E0E\u4E0B\u8154\u6301\u7EED\u4E0B\u843D\u5FAE\u5149\u6D41\u6C99"}];function ce(s,e,o){return Math.max(e,Math.min(o,s))}function Xt(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Kt(s){let e=Math.abs(s);return e>=1e6?`${(e/1e6).toFixed(1)}M`:e>=1e3?`${(e/1e3).toFixed(1)}K`:`${Math.round(e)}`}function Yt(s){let e=s.replace("#",""),o=Number.parseInt(e,16);return[o>>16&255,o>>8&255,o&255]}function $t(s,e,o){let n=ce(o,0,1),[t,i,a]=Yt(s),[r,l,c]=Yt(e),p=Math.round(t+(r-t)*n),d=Math.round(i+(l-i)*n),m=Math.round(a+(c-a)*n);return`rgb(${p}, ${d}, ${m})`}function Tt(s,e){let o=ce(e,0,1);return o<=.5?$t(s.deep,s.mid,o*2):$t(s.mid,s.light,(o-.5)*2)}var Mt=class{constructor(e,o){this.canvas=e;let n=e.getContext("2d");if(!n)throw new Error("2D canvas unavailable");this.ctx=n,this.isDark=o,e.style.cursor="pointer",e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;energy=.4;tilt=0;tiltVel=0;targetTilt=0;hovering=!1;bubbles=[];isDark;animated=!0;destroyed=!1;onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};onMove=e=>{if(!this.animated)return;this.hovering=!0;let o=this.canvas.getBoundingClientRect();if(o.width<=0)return;let n=((e.clientX-o.left)/o.width-.5)*2;this.targetTilt=ce(n,-1,1)*.24,this.energy=Math.min(1.2,this.energy+.04),this.wake()};onLeave=()=>{this.hovering=!1,this.targetTilt=0,this.wake()};onClick=()=>{this.animated&&(this.energy=Math.min(1.4,this.energy+.8),this.tiltVel+=(Math.random()>.5?1:-1)*1.4,this.spawnBubbles(5),this.wake())};update(e,o,n){this.isDark=o;let t=ce(e,0,100);if(this.targetPct=t,this.animated=n,this.initialized?this.energy=Math.min(1.2,this.energy+.25):(this.initialized=!0,this.currentPct=t,this.energy=n?.62:0),!n){this.currentPct=t,this.bubbles=[],this.stop(),this.render();return}this.bubbles.length<7&&t>4&&this.spawnBubbles(7),this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}spawnBubbles(e){for(let o=0;o<e&&!(this.bubbles.length>=18);o++)this.bubbles.push({x:38+Math.random()*52,y:102-Math.random()*16,r:1.1+Math.random()*1.9,vy:16+Math.random()*22,phase:Math.random()*Math.PI*2,alpha:.42+Math.random()*.45})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=n=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(n-e)/1e3));e=n,this.step(t),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}step(e){this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6.5),this.phase+=e*(2.6+this.energy*2.2),this.energy=Math.max(.32,this.energy*Math.exp(-e*1.1));let n=((this.hovering?this.targetTilt:Math.sin(this.phase*.28)*.065)-this.tilt)*24-this.tiltVel*4.8;this.tiltVel+=n*e,this.tilt+=this.tiltVel*e;let t=52,i=64,a=ce(this.currentPct/100,0,1),r=i+t-a*(t*2);for(let l=this.bubbles.length-1;l>=0;l--){let c=this.bubbles[l];c.y-=c.vy*e,c.x+=Math.sin(this.phase*1.5+c.phase)*6*e,(c.y<r+4||c.y<i-t+4)&&this.bubbles.splice(l,1)}this.currentPct>4&&this.bubbles.length<9&&Math.random()<e*3&&this.spawnBubbles(1)}render(){let n=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(128*n)||this.canvas.height!==Math.round(128*n))&&(this.canvas.width=Math.round(128*n),this.canvas.height=Math.round(128*n));let t=this.ctx;t.setTransform(n,0,0,n,0,0),t.clearRect(0,0,128,128);let i=128/2,a=128/2,r=52,l=we(this.currentPct),c=ce(this.currentPct/100,0,1),p=.82+Math.sin(this.phase*.8)*.18,d=t.createRadialGradient(i,a+r-4,4,i,a+r-2,r*.92);d.addColorStop(0,l.glow),d.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=p,t.fillStyle=d,t.beginPath(),t.ellipse(i,a+r+1,r*.78,9,0,0,Math.PI*2),t.fill(),t.restore();let m=t.createRadialGradient(i-14,a-16,6,i,a,r);this.isDark?(m.addColorStop(0,"rgba(255,255,255,0.08)"),m.addColorStop(.7,"rgba(15,23,42,0.48)"),m.addColorStop(1,"rgba(2,6,23,0.72)")):(m.addColorStop(0,"rgba(255,255,255,0.96)"),m.addColorStop(.7,"rgba(226,232,240,0.52)"),m.addColorStop(1,"rgba(148,163,184,0.28)")),t.beginPath(),t.arc(i,a,r,0,Math.PI*2),t.fillStyle=m,t.fill(),t.save(),t.beginPath(),t.arc(i,a,r-1.5,0,Math.PI*2),t.clip();let h=a+r-2-c*(r*2-4),g=this.animated?(2.2+this.energy*2.6)*Math.sin(Math.min(1,c*2.2)*Math.PI*.5):.8,v=(y,u,w,$)=>{t.beginPath(),t.moveTo(i-r-4,a+r+6);for(let L=i-r-2;L<=i+r+2;L+=3){let I=(L-i)/r,N=I*this.tilt*16,F=Math.sin(I*3.4+this.phase+y)*g*u+Math.cos(I*5.6-this.phase*.72+y)*g*.38*u,U=h+$+N+F;t.lineTo(L,U)}t.lineTo(i+r+4,a+r+6),t.closePath(),t.fillStyle=w,t.fill()};if(c>.005){v(1.9,.78,l.backWave,-1.8);let y=t.createLinearGradient(i,h-4,i,a+r);y.addColorStop(0,l.light),y.addColorStop(.45,l.mid),y.addColorStop(1,l.deep),v(0,1,y,0),t.beginPath();for(let w=i-r;w<=i+r;w+=3){let $=(w-i)/r,L=$*this.tilt*16,I=Math.sin($*3.4+this.phase)*g+Math.cos($*5.6-this.phase*.72)*g*.38,N=h+L+I;w===i-r?t.moveTo(w,N):t.lineTo(w,N)}t.strokeStyle=l.rim,t.globalAlpha=.76,t.lineWidth=1.5,t.stroke(),t.globalAlpha=1;let u=t.createRadialGradient(i+Math.sin(this.phase*.5)*6,a+r-9,2,i,a+r-7,r*.58);u.addColorStop(0,`rgba(255,255,255,${(.32+p*.16).toFixed(2)})`),u.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=u,t.beginPath(),t.ellipse(i,a+r-9,r*.46,8,0,0,Math.PI*2),t.fill();for(let w of this.bubbles)t.beginPath(),t.arc(w.x,w.y,w.r,0,Math.PI*2),t.fillStyle=`rgba(255,255,255,${w.alpha.toFixed(2)})`,t.fill()}t.restore(),t.save(),t.beginPath(),t.arc(i,a,r-3.8,Math.PI*1.08,Math.PI*1.46),t.strokeStyle=this.isDark?"rgba(255,255,255,0.48)":"rgba(255,255,255,0.92)",t.lineWidth=3.2,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(i,a,r-4.5,Math.PI*.14,Math.PI*.38),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(255,255,255,0.52)",t.lineWidth=1.5,t.lineCap="round",t.stroke(),t.beginPath(),t.arc(i,a,r,0,Math.PI*2),t.strokeStyle=this.isDark?"rgba(255,255,255,0.22)":"rgba(100,116,139,0.34)",t.lineWidth=1.4,t.stroke();let b=50,k=23;t.beginPath(),t.roundRect(i-b/2,a-k/2,b,k,11.5),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.74)":"rgba(255, 255, 255, 0.86)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.18)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 12.5px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,i,a+.5),t.restore()}},St=class{constructor(e,o){this.canvas=e;let n=e.getContext("2d");if(!n)throw new Error("2D canvas unavailable");this.ctx=n,this.isDark=o,e.addEventListener("mouseenter",this.onEnter),e.addEventListener("mousemove",this.onMove),e.addEventListener("mouseleave",this.onLeave),e.addEventListener("click",this.onClick),document.addEventListener("visibilitychange",this.onVisibility),this.render()}ctx;rafId=null;currentPct=0;targetPct=0;initialized=!1;phase=0;grains=[];sparks=[];isDark;animated=!0;destroyed=!1;hovering=!1;pointerNormX=0;pulseRing=0;onEnter=()=>{this.hovering=!0,this.wake()};onMove=e=>{let o=this.canvas.getBoundingClientRect();o.width>0&&(this.pointerNormX=ce(((e.clientX-o.left)/o.width-.5)*2,-1,1)),this.hovering=!0,this.wake()};onLeave=()=>{this.hovering=!1,this.pointerNormX=0};onClick=()=>{if(this.animated){this.pulseRing=1;for(let e=0;e<8;e++)this.sparks.push({x:62+(Math.random()-.5)*8,y:66+Math.random()*14,vx:(Math.random()-.5)*62,vy:-(18+Math.random()*26),life:1,r:1+Math.random()*1.1});this.wake()}};onVisibility=()=>{!document.hidden&&this.animated&&!this.destroyed&&this.wake()};update(e,o,n){this.isDark=o;let t=ce(e,0,100);if(this.targetPct=t,this.animated=n,this.initialized||(this.initialized=!0,this.currentPct=t),!n){this.currentPct=t,this.grains=[],this.sparks=[],this.stop(),this.render();return}this.render(),this.wake()}destroy(){this.destroyed=!0,this.stop(),this.canvas.removeEventListener("mouseenter",this.onEnter),this.canvas.removeEventListener("mousemove",this.onMove),this.canvas.removeEventListener("mouseleave",this.onLeave),this.canvas.removeEventListener("click",this.onClick),document.removeEventListener("visibilitychange",this.onVisibility)}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}wake(){if(this.destroyed||!this.animated||this.rafId!==null)return;let e=performance.now(),o=n=>{if(this.destroyed||!this.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(n-e)/1e3));e=n,this.step(t),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}step(e){let o=this.hovering?1.85:1;this.phase+=e*3*o,this.pulseRing>0&&(this.pulseRing=Math.max(0,this.pulseRing-e*1.8)),this.currentPct+=(this.targetPct-this.currentPct)*Math.min(1,e*6);let n=64,t=115,i=ce(this.currentPct/100,0,1),a=t-Math.sqrt(i)*42,r=this.hovering?22:14;i<.99&&this.grains.length<r&&Math.random()<e*(20*o)&&this.grains.push({y:n,xOff:(Math.random()-.5)*2.6+this.pointerNormX*1.6,vy:(44+Math.random()*28)*o,r:.9+Math.random()*.9,alpha:.65+Math.random()*.35});for(let l=this.grains.length-1;l>=0;l--){let c=this.grains[l];c.y+=c.vy*e,c.xOff+=this.pointerNormX*8*e,c.y>=a&&(this.grains.splice(l,1),this.sparks.length<18&&this.sparks.push({x:62+c.xOff*.5+(Math.random()-.5)*4,y:a,vx:(Math.random()-.5)*(this.hovering?36:26),vy:-(10+Math.random()*16),life:1,r:.8+Math.random()*.8}))}for(let l=this.sparks.length-1;l>=0;l--){let c=this.sparks[l];c.x+=c.vx*e,c.y+=c.vy*e,c.vy+=46*e,c.life-=e*2.2,c.life<=0&&this.sparks.splice(l,1)}}render(){let n=Math.min(2,window.devicePixelRatio||1);(this.canvas.width!==Math.round(124*n)||this.canvas.height!==Math.round(128*n))&&(this.canvas.width=Math.round(124*n),this.canvas.height=Math.round(128*n));let t=this.ctx;t.setTransform(n,0,0,n,0,0),t.clearRect(0,0,124,128);let i=124/2,a=13,r=64,l=115,c=34,p=3.4,d=ce(this.currentPct/100,0,1),m=1-d,h=we(this.currentPct),g=.75+Math.sin(this.phase)*.25,v=()=>{t.beginPath(),t.moveTo(i-c,a),t.lineTo(i+c,a),t.bezierCurveTo(i+c,a+24,i+p,r-13,i+p,r),t.lineTo(i-p,r),t.bezierCurveTo(i-p,r-13,i-c,a+24,i-c,a),t.closePath()},b=()=>{t.beginPath(),t.moveTo(i-p,r),t.lineTo(i+p,r),t.bezierCurveTo(i+p,r+13,i+c,l-24,i+c,l),t.lineTo(i-c,l),t.bezierCurveTo(i-c,l-24,i-p,r+13,i-p,r),t.closePath()},k=t.createRadialGradient(i+this.pointerNormX*8,l-6,4,i,l-4,this.hovering?44:38);k.addColorStop(0,h.glow),k.addColorStop(1,"rgba(0,0,0,0)"),t.save(),t.globalAlpha=(this.hovering?.78:.55)+g*.35,t.fillStyle=k,t.beginPath(),t.ellipse(i,l-2,this.hovering?38:34,11,0,0,Math.PI*2),t.fill(),this.pulseRing>.02&&(t.globalAlpha=this.pulseRing*.75,t.strokeStyle=h.light,t.lineWidth=1.6,t.beginPath(),t.arc(i,r,(1-this.pulseRing)*46+6,0,Math.PI*2),t.stroke()),t.restore();let y=this.isDark?"rgba(255,255,255,0.045)":"rgba(241,245,249,0.72)";if(v(),t.fillStyle=y,t.fill(),b(),t.fillStyle=y,t.fill(),m>.01){t.save(),v(),t.clip();let $=Math.pow(m,.72)*(r-a-4),L=r-$,I=t.createLinearGradient(i,L,i,r);I.addColorStop(0,this.isDark?"rgba(148,163,184,0.44)":"rgba(148,163,184,0.52)"),I.addColorStop(1,this.isDark?"rgba(100,116,139,0.22)":"rgba(100,116,139,0.26)"),t.beginPath(),t.moveTo(i-c,L),t.quadraticCurveTo(i,L+3.5+Math.sin(this.phase)*.6,i+c,L),t.lineTo(i+c,r),t.lineTo(i-c,r),t.closePath(),t.fillStyle=I,t.fill(),t.restore()}if(t.save(),b(),t.clip(),d>.01){let $=Math.sqrt(d)*(l-r-4),L=l-$,I=l-$*.56,N=t.createLinearGradient(i,L,i,l);N.addColorStop(0,h.light),N.addColorStop(.48,h.mid),N.addColorStop(1,h.deep),t.beginPath(),t.moveTo(i-c-2,l+2),t.lineTo(i-c-2,I),t.quadraticCurveTo(i,L-4,i+c+2,I),t.lineTo(i+c+2,l+2),t.closePath(),t.fillStyle=N,t.fill(),t.beginPath(),t.moveTo(i-14,I+1),t.quadraticCurveTo(i,L-2,i+14,I+1),t.strokeStyle=h.rim,t.globalAlpha=.48+g*.32,t.lineWidth=1.4,t.stroke(),t.globalAlpha=1}if(d<.99){let $=l-Math.sqrt(d)*(l-r-6);t.strokeStyle=h.light,t.globalAlpha=.36+g*.16,t.lineWidth=1.2,t.beginPath(),t.moveTo(i,r),t.lineTo(i,$),t.stroke(),t.globalAlpha=1;for(let L of this.grains)t.beginPath(),t.arc(i+L.xOff,L.y,L.r,0,Math.PI*2),t.fillStyle=h.rim,t.globalAlpha=L.alpha,t.fill();for(let L of this.sparks)t.beginPath(),t.arc(L.x,L.y,L.r,0,Math.PI*2),t.fillStyle=h.rim,t.globalAlpha=ce(L.life,0,1)*.85,t.fill();t.globalAlpha=1}t.restore();let u=this.isDark?"rgba(255,255,255,0.24)":"rgba(100,116,139,0.38)";v(),t.strokeStyle=u,t.lineWidth=1.3,t.stroke(),b(),t.stroke();let w=t.createLinearGradient(i-c-5,0,i+c+5,0);this.isDark?(w.addColorStop(0,"#475569"),w.addColorStop(.5,"#cbd5e1"),w.addColorStop(1,"#475569")):(w.addColorStop(0,"#94a3b8"),w.addColorStop(.5,"#e2e8f0"),w.addColorStop(1,"#94a3b8")),t.fillStyle=w,t.beginPath(),t.roundRect(i-c-4,a-4,(c+4)*2,4,2),t.roundRect(i-c-4,l,(c+4)*2,4,2),t.fill(),t.beginPath(),t.roundRect(i-22,r-10,44,20,10),t.fillStyle=this.isDark?"rgba(15, 18, 26, 0.86)":"rgba(255, 255, 255, 0.92)",t.fill(),t.strokeStyle=this.isDark?"rgba(255,255,255,0.16)":"rgba(148,163,184,0.34)",t.lineWidth=1,t.stroke(),t.fillStyle=this.isDark?"#f8fafc":"#0f172a",t.font='700 11px -apple-system, BlinkMacSystemFont, "Inter", sans-serif',t.textAlign="center",t.textBaseline="middle",t.fillText(`${Math.round(this.currentPct)}%`,i,r+.5)}};function Uo(s){let e=ce(s.pct,0,100),o=Math.round(e),n=we(e),t=s.categories,i=s.maxTokens||1,a=[];if(t.length>0&&o>0)for(let c of t){let p=Math.max(1,Math.round(c.tokens/i*100));for(let d=0;d<p&&a.length<o;d++)a.push(`${c.label} \xB7 ${Kt(c.tokens)} (${c.percent}%)`)}for(;a.length<o;)a.push(`\u5DF2\u5360\u7528 ${Math.round(e)}%`);let r=s.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-grid-box" title="10\xD710 \u5149\u5B66\u6676\u683C \xB7 \u6BCF\u683C\u4EE3\u8868 1% \u4E0A\u4E0B\u6587">
      <div class="cviz-grid-10">${Array.from({length:100},(c,p)=>{let d=p<o,m=d&&p===o-1,h=Math.floor(p/10),g=p%10,v=o>1?p/(o-1):.5,b=d?Tt(n,v):r,k=d?a[p]:`\u7A7A\u95F2\u683C #${p+1}`,y=((h+g)*.14).toFixed(2),u=d&&s.animated?m?`box-shadow:0 0 7px ${n.light};`:`animation-delay:${y}s;`:"";return`<span class="${d?m?"cviz-cell is-tip":s.animated?"cviz-cell is-wave":"cviz-cell":"cviz-cell"}" style="background:${b};${u}" title="${Xt(k)}"></span>`}).join("")}</div>
      <div class="cviz-mini-foot">
        <span style="color:${n.accent};font-weight:700;">${Math.round(e)}%</span>
        <span>${o}/100 \u683C</span>
      </div>
    </div>
  `}function Ge(s,e,o,n){let t=(n-90)*Math.PI/180;return{x:s+o*Math.cos(t),y:e+o*Math.sin(t)}}function ot(s,e,o,n,t){let i=Ge(s,e,o,n),a=Ge(s,e,o,t),l=t-n>180?1:0;return`M ${i.x.toFixed(2)} ${i.y.toFixed(2)} A ${o} ${o} 0 ${l} 1 ${a.x.toFixed(2)} ${a.y.toFixed(2)}`}function Wo(s){let e=ce(s.pct,0,100),o=we(e),n=64,t=68,i=48,a=-120,r=240,l=a+e/100*r,c=s.isDark?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)",p=s.isDark?"rgba(255,255,255,0.22)":"rgba(15,23,42,0.22)",d=s.isDark?"#f8fafc":"#0f172a",m=s.isDark?"#989fae":"#64748b",h=Array.from({length:21},(k,y)=>{let u=a+y/20*r,w=y%5===0||y===12||y===16,$=Ge(n,t,i-(w?10.5:7.5),u),L=Ge(n,t,i-5,u),I=y===16?"#fb7185":y===12?"#fbbf24":p;return`<line x1="${$.x.toFixed(1)}" y1="${$.y.toFixed(1)}" x2="${L.x.toFixed(1)}" y2="${L.y.toFixed(1)}" stroke="${I}" stroke-width="${w?1.4:.85}" stroke-linecap="round" />`}).join(""),g=Math.max(a+2,l),v=ot(n,t,i,a,g),b=Ge(n,t,i,g);return`
    <svg class="cviz-svg" viewBox="0 0 128 124" aria-hidden="true">
      <defs>
        <linearGradient id="cvizGaugeGrad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stop-color="${o.deep}" />
          <stop offset="55%" stop-color="${o.mid}" />
          <stop offset="100%" stop-color="${o.light}" />
        </linearGradient>
      </defs>
      <path d="${ot(n,t,i,a,a+r)}" fill="none" stroke="${c}" stroke-width="8.5" stroke-linecap="round" />
      <path d="${ot(n,t,i,a+r*.6,a+r*.8)}" fill="none" stroke="rgba(245,158,11,0.22)" stroke-width="8.5" />
      <path d="${ot(n,t,i,a+r*.8,a+r)}" fill="none" stroke="rgba(244,63,94,0.26)" stroke-width="8.5" stroke-linecap="round" />
      ${h}
      ${e>.5?`<path d="${v}" fill="none" stroke="url(#cvizGaugeGrad)" stroke-width="8.5" stroke-linecap="round" />`:""}
      ${e>2&&s.animated?`<path class="cviz-arc-flow" d="${v}" fill="none" stroke="${o.rim}" stroke-width="3" stroke-linecap="round" opacity="0.65" />`:""}
      ${e>.5?`${s.animated?`<circle class="cviz-knob-ping" cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="5" fill="none" stroke="${o.light}" stroke-width="1.6" />`:""}
             <circle cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="4.8" fill="${o.rim}" stroke="${o.mid}" stroke-width="2" />`:""}
      <text x="${n}" y="${t+2}" text-anchor="middle" fill="${d}" font-size="20" font-weight="700">${Math.round(e)}%</text>
      <text x="${n}" y="${t+18}" text-anchor="middle" fill="${o.accent}" font-size="9.5" font-weight="600">${o.statusText}</text>
      <text x="22" y="112" text-anchor="middle" fill="${m}" font-size="8.5">0</text>
      <text x="106" y="112" text-anchor="middle" fill="${m}" font-size="8.5">100</text>
    </svg>
  `}function Vo(s){let e=ce(s.pct,0,100),o=12,n=Math.round(e/100*o),t=we(e),i=s.isDark?"rgba(255,255,255,0.075)":"rgba(15,23,42,0.075)";return`
    <div class="cviz-prism-wrap" title="12 \u8282\u540C\u8272\u7CFB\u5149\u5B66\u68F1\u955C\u6301\u7EED\u5145\u80FD\u67F1">
      <div class="cviz-prism-col">${Array.from({length:o},(r,l)=>{let c=o-1-l,p=c<n,d=p&&c===n-1,m=o>1?c/(o-1):.5,h=Tt(t,m),g=(c*.13).toFixed(2),v=p?`background:linear-gradient(90deg, ${h}, ${$t(h,t.rim,.25)});box-shadow:inset 0 1px 0 rgba(255,255,255,0.42)${d?`, 0 0 9px ${t.mid}`:""};${s.animated?`animation-delay:${g}s;`:""}`:`background:${i};`;return`<div class="${p?d&&s.animated?"cviz-prism-seg is-top-glow":s.animated?"cviz-prism-seg is-charge":"cviz-prism-seg":"cviz-prism-seg"}" style="${v}"></div>`}).join("")}</div>
      <div class="cviz-prism-scale">
        <span>100%</span>
        <span style="color:#fb7185;">80%</span>
        <span class="cviz-prism-pct" style="color:${t.accent};">${Math.round(e)}%</span>
        <span>0%</span>
      </div>
    </div>
  `}function jo(s){let e=ce(s.pct,0,100),o=ce(s.cacheHitRate,0,100),n=we(e),t=64,i=64,a=49,r=35,l=2*Math.PI*a,c=2*Math.PI*r,p=s.isDark?"rgba(255,255,255,0.09)":"rgba(15,23,42,0.08)",d=s.isDark?"#f8fafc":"#0f172a",m=s.isDark?"#989fae":"#64748b",h="",g=s.categories;if(g.length>0&&s.maxTokens>0){let y=0,u=g.filter(w=>w.tokens>0);h=u.map((w,$)=>{let L=ce(w.tokens/s.maxTokens,0,1-y);if(L<=.003)return"";let I=Math.max(2,L*l-(u.length>1?1.8:0)),N=-y*l;y+=L;let F=u.length>1?$/(u.length-1):.5,U=Tt(n,.15+F*.75);return`<circle cx="${t}" cy="${i}" r="${a}" fill="none" stroke="${U}" stroke-width="8.5" stroke-dasharray="${I.toFixed(2)} ${(l-I).toFixed(2)}" stroke-dashoffset="${N.toFixed(2)}" transform="rotate(-90 ${t} ${i})"><title>${Xt(w.label)}: ${Kt(w.tokens)} (${w.percent}%)</title></circle>`}).join("")}else if(e>0){let y=e/100*l;h=`<circle cx="${t}" cy="${i}" r="${a}" fill="none" stroke="${n.mid}" stroke-width="8.5" stroke-linecap="round" stroke-dasharray="${y.toFixed(2)} ${(l-y).toFixed(2)}" transform="rotate(-90 ${t} ${i})" />`}let v=o/100*c,b=e/100*360,k=Ge(t,i,a,b);return`
    <svg class="cviz-svg" viewBox="0 0 128 128" aria-hidden="true">
      <circle cx="${t}" cy="${i}" r="${a}" fill="none" stroke="${p}" stroke-width="8.5" />
      ${h}
      ${s.animated?`<g class="cviz-orbit-spin" style="transform-origin:${t}px ${i}px;">
               <circle cx="${t}" cy="${i}" r="${a}" fill="none" stroke="${n.rim}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="22 ${(l-22).toFixed(1)}" opacity="0.62" />
             </g>`:""}
      ${e>1&&s.animated?`<circle class="cviz-knob-ping" cx="${k.x.toFixed(1)}" cy="${k.y.toFixed(1)}" r="4.5" fill="none" stroke="${n.light}" stroke-width="1.4" />`:""}
      <circle cx="${t}" cy="${i}" r="${r}" fill="none" stroke="${p}" stroke-width="5.5" />
      ${o>0?`<circle class="${s.animated?"cviz-ring-breathe":""}" cx="${t}" cy="${i}" r="${r}" fill="none" stroke="${n.light}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${v.toFixed(2)} ${(c-v).toFixed(2)}" transform="rotate(-90 ${t} ${i})" opacity="0.72" />`:""}
      <text x="${t}" y="${i-1}" text-anchor="middle" fill="${d}" font-size="17" font-weight="700">${Math.round(e)}%</text>
      <text x="${t}" y="${i+14}" text-anchor="middle" fill="${n.accent}" font-size="9" font-weight="600">\u7F13\u5B58 ${Math.round(o)}%</text>
      <text x="${t}" y="${i+25}" text-anchor="middle" fill="${m}" font-size="8">\u5916\u5360 / \u5185\u7F13</text>
    </svg>
  `}var nt=class{constructor(e,o){this.container=e;this.style=o}style;vial=null;orb=null;hourglass=null;lastData=null;getStyle(){return this.style}setStyle(e,o){e!==this.style&&(this.teardownActive(),this.style=e);let n=o??this.lastData;n&&this.update(n)}update(e){if(this.lastData=e,this.style==="vial"){if(this.vial)this.vial.setTheme(e.isDark);else{this.container.innerHTML='<canvas class="cviz-vial-canvas" title="\u79FB\u52A8\u9F20\u6807\u8F7B\u6643\u8BD5\u7BA1\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6C14\u6CE1"></canvas>';let o=this.container.querySelector("canvas");o&&(this.vial=new tt(o,{isDark:e.isDark}))}this.vial?.setPercent(e.pct,e.animated);return}if(this.style==="orb"){if(!this.orb){this.container.innerHTML='<canvas class="cviz-orb-canvas" title="\u79FB\u52A8\u9F20\u6807\u6643\u52A8\u6C34\u6676\u7403\uFF0C\u70B9\u51FB\u6FC0\u8D77\u6D41\u4F53\u6CE2"></canvas>';let o=this.container.querySelector("canvas");o&&(this.orb=new Mt(o,e.isDark))}this.orb?.update(e.pct,e.isDark,e.animated);return}if(this.style==="hourglass"){if(!this.hourglass){this.container.innerHTML='<canvas class="cviz-hg-canvas" style="cursor:pointer;" title="\u79FB\u52A8\u9F20\u6807\u52A0\u901F\u5E76\u504F\u6298\u6D41\u6C99\uFF0C\u70B9\u51FB\u6FC0\u53D1\u6D41\u6C99\u661F\u7206"></canvas>';let o=this.container.querySelector("canvas");o&&(this.hourglass=new St(o,e.isDark))}this.hourglass?.update(e.pct,e.isDark,e.animated);return}this.teardownActive(),this.style==="grid"?this.container.innerHTML=Uo(e):this.style==="gauge"?this.container.innerHTML=Wo(e):this.style==="prism"?this.container.innerHTML=Vo(e):this.style==="rings"&&(this.container.innerHTML=jo(e))}destroy(){this.teardownActive(),this.container.innerHTML=""}teardownActive(){this.vial&&(this.vial.destroy(),this.vial=null),this.orb&&(this.orb.destroy(),this.orb=null),this.hourglass&&(this.hourglass.destroy(),this.hourglass=null)}};function Qt(s){let e=s?"#989fae":"#64748b",o=s?"rgba(255,255,255,0.08)":"rgba(148,163,184,0.22)";return`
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
  `}var Pe=[{id:"low",label:"Low",shortLabel:"Low",desc:"\u6781\u901F\u4F4E\u5EF6\u8FDF\u54CD\u5E94",matchRegex:/\blow\b|minimal/i},{id:"medium",label:"Medium",shortLabel:"Med",desc:"\u5747\u8861\u65E5\u5E38\u601D\u8003",matchRegex:/\bmedium\b|\bmed\b/i},{id:"high",label:"High",shortLabel:"High",desc:"\u6DF1\u5EA6\u590D\u6742\u63A8\u7406",matchRegex:/(?<!extra\s)\bhigh\b/i},{id:"xhigh",label:"Extra High",shortLabel:"XHigh",desc:"\u6781\u9650\u67B6\u6784\u4E0E\u6DF1\u5EA6\u63A8\u5BFC",matchRegex:/extra\s*high|\bxhigh\b|\bmax\b/i}],it=[{symbol:"Ne",tone:"coral",color:"#e36e45",accent:"#f7a588",displayName:"Gemini 4 Neon",familyKey:"neon",matchRegex:/gemini.*neon|\bneon\b/i,excludeRegex:/orchestrator/i},{symbol:"C",tone:"violet",color:"#8b5cf6",accent:"#c4b5fd",displayName:"Gemini 4 Carbon",familyKey:"carbon",matchRegex:/gemini.*carbon|\bcarbon\b/i,excludeRegex:/orchestrator/i},{symbol:"Ar",tone:"mint",color:"#14b8a6",accent:"#5eead4",displayName:"Gemini 4 Argon",familyKey:"argon",matchRegex:/gemini.*argon|\bargon\b/i,excludeRegex:/orchestrator/i},{symbol:"H",tone:"sky",color:"#38bdf8",accent:"#7dd3fc",displayName:"Gemini 4 Hydrogen",familyKey:"hydrogen",matchRegex:/gemini.*hydrogen|\bhydrogen\b|flash[-_\s]?lite/i,excludeRegex:/orchestrator/i},{symbol:"F",tone:"sky",color:"#06b6d4",accent:"#67e8f9",displayName:"Gemini 3.8 Flash",familyKey:"flash",matchRegex:/\bflash\b/i,excludeRegex:/lite/i},{symbol:"O",tone:"amber",color:"#f59e0b",accent:"#fde68a",displayName:"Orchestrator \u7F16\u6392\u5668",familyKey:"orchestrator",matchRegex:/orchestrator/i},{symbol:"Kr",tone:"violet",color:"#a855f7",accent:"#d8b4fe",displayName:"Claude Opus",familyKey:"opus",matchRegex:/claude.*opus|\bopus\b/i},{symbol:"Si",tone:"mint",color:"#10b981",accent:"#6ee7b7",displayName:"Claude Sonnet",familyKey:"sonnet",matchRegex:/claude.*sonnet|\bsonnet\b/i},{symbol:"Xe",tone:"amber",color:"#eab308",accent:"#fef08a",displayName:"GPT-OSS / \u7B2C\u4E09\u65B9",familyKey:"gpt",matchRegex:/gpt|o3|o4|oss/i}],Ie={He:{heat:"low",label:"\u6781\u901F\u51B7\u5374 \xB7 \u5207\u81F3 Low"},N:{heat:"low",label:"\u8F7B\u76C8\u60F0\u5316 \xB7 \u5207\u81F3 Low"},B:{heat:"medium",label:"\u7A33\u6001\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Mg:{heat:"medium",label:"\u5E73\u8861\u50AC\u5316 \xB7 \u5207\u81F3 Medium"},Al:{heat:"medium",label:"\u65E5\u5E38\u5747\u8861 \xB7 \u5207\u81F3 Medium"},Ti:{heat:"high",label:"\u9AD8\u5F3A\u589E\u538B \xB7 \u5207\u81F3 High"},Fe:{heat:"high",label:"\u6DF1\u5EA6\u50AC\u5316 \xB7 \u5207\u81F3 High"},Co:{heat:"high",label:"\u84DD\u7130\u63A8\u7406 \xB7 \u5207\u81F3 High"},Au:{heat:"high",label:"\u9AD8\u9636\u7194\u70BC \xB7 \u5207\u81F3 High"},Pt:{heat:"xhigh",label:"\u8D85\u9891\u50AC\u5316 \xB7 \u5207\u81F3 Extra High"},W:{heat:"xhigh",label:"\u6781\u6E29\u805A\u7126 \xB7 \u5207\u81F3 Extra High"},Ir:{heat:"xhigh",label:"\u6781\u9650\u63A8\u5BFC \xB7 \u5207\u81F3 Extra High"}},at=["Ge","Cu","Zn","Ag","Sn","Ga","Zr","Nb"],Ct=new Set(it.map(s=>s.symbol)),Et=new Map(it.map(s=>[s.symbol,s])),Pt=new Set(["Li","Na","K","Rb","Cs","Fr"]),Lt=new Set(["F","Cl","Br","I","At","Ts"]),Yo=new Set(["He","Ne","Ar","Kr","Xe","Rn","Og"]),Zt=new Set(["Tc","Pm","Po","At","Rn","Fr","Ra","Ac","Th","Pa","U","Np","Pu","Am","Cm","Bk","Cf","Es","Fm","Md","No","Lr","Rf","Db","Sg","Bh","Hs","Mt","Ds","Rg","Cn","Nh","Fl","Mc","Lv","Ts","Og"]),Jt=new Set(["Fe","Cu","Zn","Ag","W","Os","Ir","Pt","Au","Hg","Pb"]),Xo=[[1,"H","\u6C22","Hydrogen","1.008",1,1,"\u975E\u91D1\u5C5E","\u5B87\u5B99\u6700\u8F7B\u4E14\u6700\u4E30\u5BCC\u7684\u5143\u7D20\uFF0C\u6052\u661F\u6838\u805A\u53D8\u7684\u8D77\u70B9\uFF0C\u8C61\u5F81\u6781\u901F\u8F7B\u76C8\u54CD\u5E94\u3002"],[2,"He","\u6C26","Helium","4.003",1,18,"\u7A00\u6709\u6C14\u4F53","\u6781\u5176\u7A33\u5B9A\u7684\u60F0\u6027\u8F7B\u6C14\u4F53\uFF0C\u6CB8\u70B9\u5168\u5B87\u5B99\u6700\u4F4E\uFF0C\u9002\u5408\u51B7\u9759\u9AD8\u901F\u4EFB\u52A1\u3002"],[3,"Li","\u9502","Lithium","6.94",2,1,"\u78B1\u91D1\u5C5E","\u6700\u8F7B\u7684\u91D1\u5C5E\uFF0C\u50A8\u80FD\u5BC6\u5EA6\u6781\u9AD8\uFF0C\u9047\u6C34\u53CD\u5E94\u5267\u70C8\u3002"],[4,"Be","\u94CD","Beryllium","9.012",2,2,"\u78B1\u571F\u91D1\u5C5E","\u8F7B\u8D28\u9AD8\u521A\u5EA6\u91D1\u5C5E\uFF0C\u5E38\u7528\u4E8E\u822A\u5929\u671B\u8FDC\u955C\u955C\u576F\u4E0E X \u5C04\u7EBF\u7A97\u3002"],[5,"B","\u787C","Boron","10.81",2,13,"\u7C7B\u91D1\u5C5E","\u9AD8\u786C\u5EA6\u8010\u9AD8\u6E29\uFF0C\u662F\u787C\u7845\u5B9E\u9A8C\u73BB\u7483\u70E7\u74F6\u7684\u6838\u5FC3\u6210\u5206\u3002"],[6,"C","\u78B3","Carbon","12.01",2,14,"\u975E\u91D1\u5C5E","\u751F\u547D\u4E0E\u6709\u673A\u4E16\u754C\u7684\u9AA8\u67B6\uFF0C\u4ECE\u67D4\u8F6F\u77F3\u58A8\u5230\u7480\u74A8\u91D1\u521A\u77F3\u7686\u7531\u5176\u6784\u7B51\u3002"],[7,"N","\u6C2E","Nitrogen","14.01",2,15,"\u975E\u91D1\u5C5E","\u5360\u5730\u7403\u5927\u6C14\u7EA6 78%\uFF0C\u6DB2\u6C2E\u5E38\u7528\u4E8E\u8D85\u5BFC\u4E0E\u4F4E\u6E29\u51B7\u5374\u3002"],[8,"O","\u6C27","Oxygen","16.00",2,16,"\u975E\u91D1\u5C5E","\u5F3A\u6C27\u5316\u6027\u4E0E\u751F\u547D\u547C\u5438\u4E4B\u6E90\uFF0C\u52A9\u71C3\u51E0\u4E4E\u4E00\u5207\u5267\u70C8\u5316\u5B66\u53CD\u5E94\u3002"],[9,"F","\u6C1F","Fluorine","19.00",2,17,"\u5364\u7D20","\u7535\u8D1F\u6027\u6700\u5F3A\u3001\u6700\u51F6\u731B\u7684\u975E\u91D1\u5C5E\uFF0C\u51E0\u4E4E\u80FD\u4E0E\u6240\u6709\u5143\u7D20\u53D1\u751F\u5267\u70C8\u53CD\u5E94\u3002"],[10,"Ne","\u6C16","Neon","20.18",2,18,"\u7A00\u6709\u6C14\u4F53","\u901A\u7535\u7EFD\u653E\u70BD\u70ED\u7EA2\u6A59\u9713\u8679\u5149\u8292\uFF0C\u8C61\u5F81\u4E3B\u529B\u65D7\u8230\u7EA7\u521B\u9020\u529B\u4E0E\u950B\u8292\u3002"],[11,"Na","\u94A0","Sodium","22.99",3,1,"\u78B1\u91D1\u5C5E","\u8D28\u8F6F\u94F6\u767D\u91D1\u5C5E\uFF0C\u9047\u6C34\u5373\u5267\u70C8\u71C3\u70E7\u7206\u54CD\u5E76\u91CA\u653E\u8000\u773C\u9EC4\u5149\u3002"],[12,"Mg","\u9541","Magnesium","24.31",3,2,"\u78B1\u571F\u91D1\u5C5E","\u71C3\u70E7\u65F6\u53D1\u51FA\u523A\u76EE\u767D\u5149\uFF0C\u5E7F\u6CDB\u7528\u4E8E\u8F7B\u91CF\u5316\u5408\u91D1\u4E0E\u5149\u5B66\u95EA\u5149\u3002"],[13,"Al","\u94DD","Aluminium","26.98",3,13,"\u8D2B\u91D1\u5C5E","\u5730\u58F3\u6700\u4E30\u5BCC\u7684\u91D1\u5C5E\uFF0C\u8868\u9762\u81F4\u5BC6\u6C27\u5316\u819C\u8D4B\u4E88\u5176\u5353\u8D8A\u6297\u8680\u6027\u3002"],[14,"Si","\u7845","Silicon","28.09",3,14,"\u7C7B\u91D1\u5C5E","\u73B0\u4EE3\u82AF\u7247\u3001\u4EBA\u5DE5\u667A\u80FD\u7B97\u529B\u4E0E\u77F3\u82F1\u73BB\u7483\u7684\u57FA\u77F3\u5143\u7D20\u3002"],[15,"P","\u78F7","Phosphorus","30.97",3,15,"\u975E\u91D1\u5C5E","\u767D\u78F7\u5728\u7A7A\u6C14\u4E2D\u6781\u6613\u81EA\u71C3\u53D1\u5FAE\u5149\uFF0C\u4EA6\u662F DNA \u9AA8\u67B6\u5173\u952E\u6210\u5206\u3002"],[16,"S","\u786B","Sulfur","32.06",3,16,"\u975E\u91D1\u5C5E","\u706B\u5C71\u53E3\u5E38\u89C1\u7684\u660E\u9EC4\u8272\u7ED3\u6676\uFF0C\u71C3\u70E7\u4EA7\u751F\u72EC\u7279\u84DD\u8272\u706B\u7130\u3002"],[17,"Cl","\u6C2F","Chlorine","35.45",3,17,"\u5364\u7D20","\u9EC4\u7EFF\u8272\u5F3A\u6C27\u5316\u6027\u6D3B\u6027\u6C14\u4F53\uFF0C\u4E0E\u78B1\u91D1\u5C5E\u76F8\u9047\u77AC\u95F4\u5267\u70C8\u5316\u5408\u3002"],[18,"Ar","\u6C29","Argon","39.95",3,18,"\u7A00\u6709\u6C14\u4F53","\u7A33\u5B9A\u7684\u4FDD\u62A4\u6C14\u4F53\uFF0C\u901A\u7535\u5448\u51B7\u51BD\u9752\u7D2B\u5FAE\u5149\uFF0C\u9002\u5408\u53EF\u9760\u9AD8\u9891\u7F16\u6392\u3002"],[19,"K","\u94BE","Potassium","39.10",4,1,"\u78B1\u91D1\u5C5E","\u6BD4\u94A0\u66F4\u6D3B\u6CFC\uFF0C\u843D\u6C34\u5373\u71C3\u8D77\u4E01\u9999\u7D2B\u8272\u706B\u7130\u5E76\u8FF8\u88C2\u706B\u82B1\u3002"],[20,"Ca","\u9499","Calcium","40.08",4,2,"\u78B1\u571F\u91D1\u5C5E","\u6784\u7B51\u9AA8\u9ABC\u4E0E\u5927\u7406\u77F3\u7684\u575A\u56FA\u7ED3\u6784\u5143\u7D20\u3002"],[21,"Sc","\u94AA","Scandium","44.96",4,3,"\u8FC7\u6E21\u91D1\u5C5E","\u822A\u7A7A\u7EA7\u94DD\u94AA\u5408\u91D1\u7684\u5173\u952E\u5F3A\u5316\u5FAE\u91CF\u91D1\u5C5E\u3002"],[22,"Ti","\u949B","Titanium","47.87",4,4,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u5F3A\u8F7B\u8D28\u8010\u8680\u7684\u822A\u5929\u91D1\u5C5E\uFF0C\u62E5\u6709\u51B7\u51BD\u91D1\u5C5E\u5149\u6CFD\u3002"],[23,"V","\u9492","Vanadium","50.94",4,5,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u7279\u79CD\u94A2\u6750\u6781\u5F3A\u97E7\u6027\uFF0C\u79BB\u5B50\u6EB6\u6DB2\u53EF\u5448\u73B0\u4E94\u5F69\u6591\u6593\u8272\u6CFD\u3002"],[24,"Cr","\u94EC","Chromium","52.00",4,6,"\u8FC7\u6E21\u91D1\u5C5E","\u786C\u5EA6\u6781\u9AD8\u7684\u91D1\u5C5E\uFF0C\u7EA2\u5B9D\u77F3\u4E0E\u7956\u6BCD\u7EFF\u7684\u8FF7\u4EBA\u8272\u6CFD\u7686\u6E90\u81EA\u5B83\u3002"],[25,"Mn","\u9530","Manganese","54.94",4,7,"\u8FC7\u6E21\u91D1\u5C5E","\u70BC\u94A2\u8131\u6C27\u4E0E\u9AD8\u80FD\u7535\u6C60\u6B63\u6781\u4E0D\u53EF\u6216\u7F3A\u7684\u8FC7\u6E21\u91D1\u5C5E\u3002"],[26,"Fe","\u94C1","Iron","55.85",4,8,"\u8FC7\u6E21\u91D1\u5C5E","\u6052\u661F\u6838\u805A\u53D8\u7684\u7EC8\u70B9\u5143\u7D20\uFF0C\u6784\u7B51\u73B0\u4EE3\u6587\u660E\u7684\u94A2\u94C1\u810A\u6881\u3002"],[27,"Co","\u94B4","Cobalt","58.93",4,9,"\u8FC7\u6E21\u91D1\u5C5E","\u8D4B\u4E88\u91C9\u6599\u6DF1\u9083\u94B4\u84DD\u8272\u6CFD\uFF0C\u4E5F\u662F\u9AD8\u6E29\u6DA1\u8F6E\u5408\u91D1\u6838\u5FC3\u6210\u5206\u3002"],[28,"Ni","\u954D","Nickel","58.69",4,10,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u8680\u4E14\u5177\u94C1\u78C1\u6027\uFF0C\u5E38\u4E0E\u94C1\u5171\u540C\u6784\u6210\u884C\u661F\u5730\u6838\u3002"],[29,"Cu","\u94DC","Copper","63.55",4,11,"\u8FC7\u6E21\u91D1\u5C5E","\u4F18\u5F02\u7684\u5BFC\u7535\u5BFC\u70ED\u7EA2\u94DC\u91D1\u5C5E\uFF0C\u627F\u8F7D\u7535\u80FD\u4E0E\u4FE1\u53F7\u9AD8\u901F\u6D41\u52A8\u3002"],[30,"Zn","\u950C","Zinc","65.38",4,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u7528\u4E8E\u9540\u5C42\u9632\u8150\u4E0E\u7CBE\u5BC6\u538B\u94F8\u5408\u91D1\u3002"],[31,"Ga","\u9553","Gallium","69.72",4,13,"\u8D2B\u91D1\u5C5E","\u7194\u70B9\u4EC5 29.8\xB0C\uFF0C\u653E\u5728\u638C\u5FC3\u5373\u5316\u4E3A\u6DB2\u6001\u91D1\u5C5E\uFF0C\u4E5F\u662F\u534A\u5BFC\u4F53\u6838\u5FC3\u3002"],[32,"Ge","\u9517","Germanium","72.63",4,14,"\u7C7B\u91D1\u5C5E","\u4E16\u754C\u4E0A\u7B2C\u4E00\u53EA\u6676\u4F53\u7BA1\u7684\u8BDE\u751F\u5730\uFF0C\u7EA2\u5916\u5149\u5B66\u955C\u7247\u826F\u6750\u3002"],[33,"As","\u7837","Arsenic","74.92",4,15,"\u7C7B\u91D1\u5C5E","\u7837\u5316\u9553\u9AD8\u9891\u5C04\u9891\u82AF\u7247\u7684\u6838\u5FC3\u63BA\u6742\u5143\u7D20\u3002"],[34,"Se","\u7852","Selenium","78.97",4,16,"\u975E\u91D1\u5C5E","\u5177\u5907\u72EC\u7279\u5149\u7535\u5BFC\u6548\u5E94\uFF0C\u5149\u7EBF\u4E0B\u5BFC\u7535\u80FD\u529B\u5267\u589E\u3002"],[35,"Br","\u6EB4","Bromine","79.90",4,17,"\u5364\u7D20","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DF1\u7EA2\u68D5\u8272\u6DB2\u6001\u975E\u91D1\u5C5E\uFF0C\u6325\u53D1\u6027\u4E0E\u6D3B\u6027\u6781\u5F3A\u3002"],[36,"Kr","\u6C2A","Krypton","83.80",4,18,"\u7A00\u6709\u6C14\u4F53","\u7535\u79BB\u95EA\u8000\u9510\u5229\u7D2B\u767D\u5F3A\u5149\uFF0C\u66FE\u7528\u4E8E\u5B9A\u4E49\u56FD\u9645\u201C\u7C73\u201D\u57FA\u51C6\uFF0C\u8C61\u5F81\u6DF1\u5EA6\u63A8\u7406\u3002"],[37,"Rb","\u94F7","Rubidium","85.47",5,1,"\u78B1\u91D1\u5C5E","\u8D85\u7CBE\u5BC6\u539F\u5B50\u949F\u5FC3\u810F\u5143\u7D20\uFF0C\u9047\u7A7A\u6C14\u5373\u53EF\u81EA\u71C3\u3002"],[38,"Sr","\u9536","Strontium","87.62",5,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u53CD\u5E94\u5448\u6DF1\u7EEF\u7EA2\uFF0C\u5E38\u7528\u4E8E\u70DF\u82B1\u4E0E\u8D85\u9AD8\u7CBE\u5EA6\u5149\u6676\u683C\u949F\u3002"],[39,"Y","\u9487","Yttrium","88.91",5,3,"\u8FC7\u6E21\u91D1\u5C5E","YAG \u56FA\u4F53\u6FC0\u5149\u6676\u4F53\u4E0E\u9AD8\u6E29\u8D85\u5BFC\u9676\u74F7\u6838\u5FC3\u6210\u5458\u3002"],[40,"Zr","\u9506","Zirconium","91.22",5,4,"\u8FC7\u6E21\u91D1\u5C5E","\u8010\u6781\u7AEF\u9AD8\u6E29\u8150\u8680\uFF0C\u6C27\u5316\u9506\u4EBA\u9020\u94BB\u77F3\u6298\u5C04\u7387\u6781\u9AD8\u3002"],[41,"Nb","\u94CC","Niobium","92.91",5,5,"\u8FC7\u6E21\u91D1\u5C5E","\u7C92\u5B50\u5BF9\u649E\u673A\u4E0E\u6838\u78C1\u5171\u632F\u8D85\u5BFC\u78C1\u4F53\u5173\u952E\u6750\u6599\u3002"],[42,"Mo","\u94BC","Molybdenum","95.95",5,6,"\u8FC7\u6E21\u91D1\u5C5E","\u9AD8\u7194\u70B9\u96BE\u7194\u91D1\u5C5E\uFF0C\u53EF\u5728\u70BD\u70ED\u73AF\u5883\u4E0B\u4FDD\u6301\u7ED3\u6784\u521A\u6027\u3002"],[43,"Tc","\u951D","Technetium","[98]",5,7,"\u8FC7\u6E21\u91D1\u5C5E","\u9996\u4E2A\u7531\u4EBA\u5DE5\u5408\u6210\u7684\u653E\u5C04\u6027\u8FC7\u6E21\u5143\u7D20\uFF0C\u7528\u4E8E\u533B\u5B66\u663E\u50CF\u3002"],[44,"Ru","\u948C","Ruthenium","101.1",5,8,"\u8FC7\u6E21\u91D1\u5C5E","\u94C2\u65CF\u8D35\u91D1\u5C5E\u50AC\u5316\u5242\uFF0C\u53EF\u663E\u8457\u63D0\u5347\u82AF\u7247\u4E92\u8FDE\u4E0E\u78C1\u76D8\u5BC6\u5EA6\u3002"],[45,"Rh","\u94D1","Rhodium","102.9",5,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u9AD8\u53CD\u5C04\u7387\u4E0E\u6781\u5EA6\u7A00\u6709\u7684\u94F6\u767D\u8D35\u91D1\u5C5E\u3002"],[46,"Pd","\u94AF","Palladium","106.4",5,10,"\u8FC7\u6E21\u91D1\u5C5E","\u80FD\u5438\u6536\u81EA\u8EAB\u4F53\u79EF\u6570\u767E\u500D\u6C22\u6C14\uFF0C\u9876\u7EA7\u50AC\u5316\u8D35\u91D1\u5C5E\u3002"],[47,"Ag","\u94F6","Silver","107.9",5,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5168\u5143\u7D20\u5BFC\u7535\u7387\u4E0E\u5149\u5B66\u53CD\u5C04\u7387\u51A0\u519B\u3002"],[48,"Cd","\u9549","Cadmium","112.4",5,12,"\u8FC7\u6E21\u91D1\u5C5E","\u91CF\u5B50\u70B9\u8272\u5F69\u8C03\u63A7\u4E0E\u6838\u53CD\u5E94\u5806\u4E2D\u5B50\u5438\u6536\u63A7\u5236\u68D2\u6750\u8D28\u3002"],[49,"In","\u94DF","Indium","114.8",5,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u4F4E\u7194\u70B9\u91D1\u5C5E\uFF0C\u6C27\u5316\u94DF\u9521\u900F\u660E\u5BFC\u7535\u819C\u6491\u8D77\u89E6\u63A7\u5C4F\u3002"],[50,"Sn","\u9521","Tin","118.7",5,14,"\u8D2B\u91D1\u5C5E","\u7535\u5B50\u710A\u6599\u6838\u5FC3\u91D1\u5C5E\uFF0C\u4F4E\u6E29\u4E0B\u53EF\u53D1\u751F\u5947\u7279\u201C\u9521\u75AB\u201D\u76F8\u53D8\u3002"],[51,"Sb","\u9511","Antimony","121.8",5,15,"\u7C7B\u91D1\u5C5E","\u51DD\u56FA\u65F6\u4F53\u79EF\u5FAE\u81A8\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u94F8\u9020\u4E0E\u963B\u71C3\u6750\u6599\u3002"],[52,"Te","\u78B2","Tellurium","127.6",5,16,"\u7C7B\u91D1\u5C5E","\u70ED\u7535\u5236\u51B7\u82AF\u7247\u4E0E\u76F8\u53D8\u5B58\u50A8\u5668\u7684\u5173\u952E\u6210\u5458\u3002"],[53,"I","\u7898","Iodine","126.9",5,17,"\u5364\u7D20","\u7D2B\u9ED1\u8272\u91D1\u5C5E\u5149\u6CFD\u7247\u6676\uFF0C\u53D7\u70ED\u76F4\u63A5\u5347\u534E\u4E3A\u7470\u4E3D\u7D2B\u8272\u84B8\u6C7D\u3002"],[54,"Xe","\u6C19","Xenon","131.3",5,18,"\u7A00\u6709\u6C14\u4F53","\u6DF1\u7A7A\u79BB\u5B50\u63A8\u8FDB\u5668\u5DE5\u8D28\u4E0E\u9AD8\u5F3A\u95EA\u5149\u706F\u6838\u5FC3\uFF0C\u4EE3\u8868\u8DE8\u754C\u878D\u5408\u80FD\u529B\u3002"],[55,"Cs","\u94EF","Cesium","132.9",6,1,"\u78B1\u91D1\u5C5E","\u91D1\u9EC4\u8272\u6781\u6D3B\u6CFC\u91D1\u5C5E\uFF0C\u5B9A\u4E49\u56FD\u9645\u201C\u79D2\u201D\u57FA\u51C6\uFF0C\u9047\u6C34\u5267\u70C8\u7206\u70B8\u3002"],[56,"Ba","\u94A1","Barium","137.3",6,2,"\u78B1\u571F\u91D1\u5C5E","\u7130\u8272\u7FE0\u7EFF\uFF0C\u786B\u9178\u94A1\u5E7F\u6CDB\u7528\u4E8E\u533B\u5B66 X \u5149\u9020\u5F71\u3002"],[72,"Hf","\u94EA","Hafnium","178.5",6,4,"\u8FC7\u6E21\u91D1\u5C5E","\u73B0\u4EE3\u5148\u8FDB\u5236\u7A0B\u6676\u4F53\u7BA1\u9AD8\u4ECB\u7535\u6805\u6781\uFF08High-K\uFF09\u529F\u81E3\u3002"],[73,"Ta","\u94BD","Tantalum","180.9",6,5,"\u8FC7\u6E21\u91D1\u5C5E","\u6297\u5F3A\u9178\u4FB5\u8680\u4E4B\u738B\uFF0C\u9AD8\u53EF\u9760\u56FA\u6001\u7535\u5BB9\u5E38\u7528\u6750\u8D28\u3002"],[74,"W","\u94A8","Tungsten","183.8",6,6,"\u8FC7\u6E21\u91D1\u5C5E","\u7EAF\u91D1\u5C5E\u6700\u9AD8\u7194\u70B9\uFF083422\xB0C\uFF09\uFF0C\u575A\u786C\u6C89\u91CD\u7684\u8010\u706B\u4E4B\u738B\u3002"],[75,"Re","\u94FC","Rhenium","186.2",6,7,"\u8FC7\u6E21\u91D1\u5C5E","\u6700\u7A00\u6709\u7684\u96BE\u7194\u91D1\u5C5E\u4E4B\u4E00\uFF0C\u62A4\u822A\u55B7\u6C14\u53D1\u52A8\u673A\u9AD8\u6E29\u53F6\u7247\u3002"],[76,"Os","\u9507","Osmium","190.2",6,8,"\u8FC7\u6E21\u91D1\u5C5E","\u81EA\u7136\u754C\u5BC6\u5EA6\u6700\u9AD8\u7684\u81F4\u5BC6\u84DD\u7070\u8D35\u91D1\u5C5E\u3002"],[77,"Ir","\u94F1","Iridium","192.2",6,9,"\u8FC7\u6E21\u91D1\u5C5E","\u6781\u5EA6\u8010\u8150\u8680\u7684\u9668\u77F3\u6307\u7EB9\u5143\u7D20\uFF0C\u89C1\u8BC1\u4E86\u767D\u57A9\u7EAA\u5C0F\u884C\u661F\u649E\u51FB\u3002"],[78,"Pt","\u94C2","Platinum","195.1",6,10,"\u8FC7\u6E21\u91D1\u5C5E","\u6C89\u7A33\u9AD8\u8D35\u7684\u50AC\u5316\u5242\u4E4B\u738B\uFF0C\u5386\u4E45\u5F25\u65B0\u4E0D\u6613\u6C27\u5316\u3002"],[79,"Au","\u91D1","Gold","197.0",6,11,"\u8FC7\u6E21\u91D1\u5C5E","\u5EF6\u5C55\u6027\u6781\u81F4\u7684\u7480\u74A8\u8D35\u91D1\u5C5E\uFF0C\u4E2D\u5B50\u661F\u5E76\u5408\u94F8\u5C31\u7684\u6C38\u6052\u5149\u8292\u3002"],[80,"Hg","\u6C5E","Mercury","200.6",6,12,"\u8FC7\u6E21\u91D1\u5C5E","\u5E38\u6E29\u4E0B\u552F\u4E00\u7684\u6DB2\u6001\u91D1\u5C5E\uFF0C\u8868\u9762\u5F20\u529B\u6781\u5F3A\u5982\u94F6\u73E0\u6EDA\u52A8\u3002"],[81,"Tl","\u94CA","Thallium","204.4",6,13,"\u8D2B\u91D1\u5C5E","\u67D4\u8F6F\u84DD\u7070\u91D1\u5C5E\uFF0C\u7279\u5B9A\u5149\u8C31\u5448\u9C9C\u660E\u7FE0\u7EFF\u8272\u3002"],[82,"Pb","\u94C5","Lead","207.2",6,14,"\u8D2B\u91D1\u5C5E","\u81F4\u5BC6\u67D4\u8F6F\uFF0C\u51FA\u8272\u7684\u7535\u79BB\u8F90\u5C04\u4E0E\u58F0\u6CE2\u5C4F\u853D\u5C4F\u969C\u3002"],[83,"Bi","\u94CB","Bismuth","209.0",6,15,"\u8D2B\u91D1\u5C5E","\u7F13\u6162\u7ED3\u6676\u65F6\u80FD\u957F\u51FA\u9636\u68AF\u72B6\u5F69\u8679\u6C27\u5316\u819C\u51E0\u4F55\u6676\u4F53\u3002"],[84,"Po","\u948B","Polonium","[209]",6,16,"\u653E\u5C04\u6027\u7C7B\u91D1\u5C5E","\u5C45\u91CC\u592B\u4EBA\u53D1\u73B0\u7684\u9AD8\u80FD \u03B1 \u653E\u5C04\u6027\u5143\u7D20\uFF0C\u5FAE\u514B\u5373\u53EF\u70BD\u70ED\u53D1\u5149\u3002"],[85,"At","\u7839","Astatine","[210]",6,17,"\u653E\u5C04\u6027\u5364\u7D20","\u5730\u58F3\u4E2D\u6700\u7A00\u6709\u7684\u5929\u7136\u653E\u5C04\u6027\u5364\u7D20\uFF0C\u77AC\u606F\u8870\u53D8\u3002"],[86,"Rn","\u6C21","Radon","[222]",6,18,"\u653E\u5C04\u6027\u7A00\u6709\u6C14\u4F53","\u81F4\u5BC6\u653E\u5C04\u6027\u60F0\u6027\u6C14\u4F53\uFF0C\u4F4E\u6E29\u51DD\u56FA\u65F6\u4F1A\u53D1\u51FA\u6697\u7EA2\u78F7\u5149\u3002"],[87,"Fr","\u94AB","Francium","[223]",7,1,"\u653E\u5C04\u6027\u78B1\u91D1\u5C5E","\u534A\u8870\u671F\u4EC5 22 \u5206\u949F\u7684\u6781\u7AEF\u6D3B\u6CFC\u78B1\u91D1\u5C5E\uFF0C\u6781\u5EA6\u72C2\u66B4\u4E0D\u7A33\u3002"],[88,"Ra","\u956D","Radium","[226]",7,2,"\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E","\u9ED1\u6697\u4E2D\u81EA\u53D1\u6CDB\u8D77\u5E7D\u84DD\u5FAE\u5149\u7684\u5F3A\u653E\u5C04\u6027\u78B1\u571F\u91D1\u5C5E\u3002"],[104,"Rf","\u{2CB3B}","Rutherfordium","[267]",7,4,"\u8D85\u91CD\u5143\u7D20","\u4EBA\u5DE5\u5408\u6210\u8D85\u91CD\u8FC7\u6E21\u5143\u7D20\uFF0C\u5411\u539F\u5B50\u6838\u7269\u7406\u4E4B\u7236\u5362\u745F\u798F\u81F4\u656C\u3002"],[105,"Db","\u{2CB4A}","Dubnium","[268]",7,5,"\u8D85\u91CD\u5143\u7D20","\u5B9E\u9A8C\u5BA4\u7C92\u5B50\u52A0\u901F\u5668\u78B0\u649E\u8BDE\u751F\u7684\u77ED\u5BFF\u547D\u8D85\u91CD\u6838\u3002"],[106,"Sg","\u{2CB73}","Seaborgium","[269]",7,6,"\u8D85\u91CD\u5143\u7D20","\u4EE5\u6838\u5316\u5B66\u6CF0\u6597\u897F\u535A\u683C\u547D\u540D\u7684\u8D85\u91CD\u91D1\u5C5E\u5143\u7D20\u3002"],[107,"Bh","\u{2CB5B}","Bohrium","[270]",7,7,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u91CF\u5B50\u529B\u5B66\u5960\u57FA\u4EBA\u73BB\u5C14\u7684\u6781\u7AEF\u4E0D\u7A33\u5B9A\u8D85\u91CD\u6838\u3002"],[108,"Hs","\u{2CB76}","Hassium","[277]",7,8,"\u8D85\u91CD\u5143\u7D20","\u63A8\u6D4B\u5BC6\u5EA6\u6781\u9AD8\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u4EC5\u5B58\u6570\u79D2\u5373\u88C2\u53D8\u3002"],[109,"Mt","\u9FCF","Meitnerium","[278]",7,9,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C\u6838\u88C2\u53D8\u5148\u9A71\u8FC8\u7279\u7EB3\u7684\u4EBA\u5DE5\u8D85\u91CD\u5143\u7D20\u3002"],[110,"Ds","\u{2B7FC}","Darmstadtium","[281]",7,10,"\u8D85\u91CD\u5143\u7D20","\u6BEB\u79D2\u7EA7\u8870\u53D8\u7684\u9AD8\u80FD\u4EBA\u5DE5\u5408\u6210\u5143\u7D20\u3002"],[111,"Rg","\u{2CB2D}","Roentgenium","[282]",7,11,"\u8D85\u91CD\u5143\u7D20","\u81F4\u656C X \u5C04\u7EBF\u53D1\u73B0\u8005\u4F26\u7434\u7684\u8D85\u91CD\u8D35\u91D1\u5C5E\u65CF\u6210\u5458\u3002"],[112,"Cn","\u9FD4","Copernicium","[285]",7,12,"\u8D85\u91CD\u5143\u7D20","\u76F8\u5BF9\u8BBA\u6548\u5E94\u6781\u5F3A\uFF0C\u63A8\u6D4B\u5E38\u6E29\u53EF\u80FD\u5448\u6C14\u6001\u7684\u5947\u7279\u8D85\u91CD\u91D1\u5C5E\u3002"],[113,"Nh","\u9FED","Nihonium","[286]",7,13,"\u8D85\u91CD\u5143\u7D20","\u4E9A\u6D32\u56E2\u961F\u9996\u6B21\u547D\u540D\u7684\u8D85\u91CD\u5143\u7D20\uFF0C\u5BFF\u547D\u4EE5\u79D2\u8BA1\u3002"],[114,"Fl","\u{2B4E7}","Flerovium","[289]",7,14,"\u8D85\u91CD\u5143\u7D20","\u9760\u8FD1\u7406\u8BBA\u201C\u7A33\u5B9A\u5C9B\u201D\u8FB9\u7F18\u7684\u9AD8\u80FD\u8D85\u91CD\u6838\u3002"],[115,"Mc","\u9546","Moscovium","[290]",7,15,"\u8D85\u91CD\u5143\u7D20","\u77AC\u606F\u4E4B\u95F4\u91CA\u653E \u03B1 \u7C92\u5B50\u94FE\u5F0F\u8870\u53D8\u7684\u8D85\u91CD\u5143\u7D20\u3002"],[116,"Lv","\u{2B7F7}","Livermorium","[293]",7,16,"\u8D85\u91CD\u5143\u7D20","\u6781\u4E0D\u7A33\u5B9A\u7684\u8D85\u91CD\u6C27\u65CF\u6210\u5458\uFF0C\u4EC5\u5B58\u6570\u5341\u6BEB\u79D2\u3002"],[117,"Ts","\u9FEC","Tennessine","[294]",7,17,"\u8D85\u91CD\u5364\u7D20","\u5143\u7D20\u5468\u671F\u8868\u6700\u91CD\u7684\u5364\u7D20\u4F4D\u8D85\u91CD\u6838\uFF0C\u6613\u5931\u7A33\u88C2\u89E3\u3002"],[118,"Og","\u9FEB","Oganesson","[294]",7,18,"\u8D85\u91CD\u7A00\u6709\u4F4D","\u5DF2\u77E5\u539F\u5B50\u5E8F\u6570\u4E4B\u5DC5\uFF08118 \u53F7\uFF09\uFF0C\u5F3A\u70C8\u76F8\u5BF9\u8BBA\u6548\u5E94\u4EE4\u5176\u6781\u5EA6\u72C2\u66B4\u96BE\u6D4B\uFF01"],[57,"La","\u9567","Lanthanum","138.9",8,3,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E4B\u9996\uFF0C\u9AD8\u6298\u5C04\u7387\u4F4E\u8272\u6563\u4E13\u4E1A\u76F8\u673A\u955C\u5934\u73BB\u7483\u529F\u81E3\u3002"],[58,"Ce","\u94C8","Cerium","140.1",8,4,"\u9567\u7CFB\u7A00\u571F","\u6700\u4E30\u5BCC\u7684\u7A00\u571F\uFF0C\u7CBE\u5BC6\u5149\u5B66\u73BB\u7483\u629B\u5149\u4E0E\u6253\u706B\u77F3\u706B\u6E90\u3002"],[59,"Pr","\u9568","Praseodymium","140.9",8,5,"\u9567\u7CFB\u7A00\u571F","\u62A4\u76EE\u955C\u9EC4\u7EFF\u6EE4\u5149\u73BB\u7483\u4E0E\u9AD8\u5F3A\u78C1\u4F53\u6DFB\u52A0\u5242\u3002"],[60,"Nd","\u9495","Neodymium","144.2",8,6,"\u9567\u7CFB\u7A00\u571F","\u9495\u94C1\u787C\u6C38\u78C1\u4E4B\u738B\uFF0C\u652F\u6491\u73B0\u4EE3\u7535\u673A\u4E0E\u58F0\u5B66\u5668\u4EF6\u3002"],[61,"Pm","\u94B7","Promethium","[145]",8,7,"\u653E\u5C04\u6027\u7A00\u571F","\u9567\u7CFB\u4E2D\u552F\u4E00\u7684\u5F3A\u653E\u5C04\u6027\u6838\u7D20\uFF0C\u4EE5\u76D7\u706B\u8005\u666E\u7F57\u7C73\u4FEE\u65AF\u547D\u540D\u3002"],[62,"Sm","\u9490","Samarium","150.4",8,8,"\u9567\u7CFB\u7A00\u571F","\u8010\u9AD8\u6E29\u9490\u94B4\u6C38\u78C1\u4F53\u7684\u6838\u5FC3\u7A00\u571F\u5143\u7D20\u3002"],[63,"Eu","\u94D5","Europium","152.0",8,9,"\u9567\u7CFB\u7A00\u571F","\u7D2B\u5916\u5149\u4E0B\u7EFD\u653E\u6781\u7EAF\u6B63\u7EA2\u5149\u4E0E\u84DD\u5149\uFF0C\u9632\u4F2A\u8367\u5149\u6807\u914D\u3002"],[64,"Gd","\u9486","Gadolinium","157.3",8,10,"\u9567\u7CFB\u7A00\u571F","\u6781\u9AD8\u78C1\u77E9\u4E0E\u70ED\u4E2D\u5B50\u5438\u6536\u622A\u9762\uFF0CMRI \u9020\u5F71\u5242\u6838\u5FC3\u3002"],[65,"Tb","\u94FD","Terbium","158.9",8,11,"\u9567\u7CFB\u7A00\u571F","\u7EAF\u6B63\u7FE0\u7EFF\u8367\u5149\u7C89\u4E0E\u8D85\u78C1\u81F4\u4F38\u7F29\u6750\u6599\u5173\u952E\u5143\u7D20\u3002"],[66,"Dy","\u955D","Dysprosium","162.5",8,12,"\u9567\u7CFB\u7A00\u571F","\u9632\u6B62\u9AD8\u6027\u80FD\u6C38\u78C1\u4F53\u5728\u9AD8\u6E29\u4E0B\u9000\u78C1\u7684\u5B88\u62A4\u7A00\u571F\u3002"],[67,"Ho","\u94AC","Holmium","164.9",8,13,"\u9567\u7CFB\u7A00\u571F","\u5929\u7136\u5143\u7D20\u4E2D\u78C1\u77E9\u6700\u5F3A\uFF0C\u5E38\u7528\u4E8E\u7CBE\u5BC6\u533B\u7528\u6FC0\u5149\u5668\u3002"],[68,"Er","\u94D2","Erbium","167.3",8,14,"\u9567\u7CFB\u7A00\u571F","\u63BA\u94D2\u5149\u7EA4\u653E\u5927\u5668\u8BA9\u8DE8\u8D8A\u6D77\u6D0B\u7684\u4E92\u8054\u7F51\u5149\u8109\u51B2\u6C38\u4E0D\u8870\u51CF\u3002"],[69,"Tm","\u94E5","Thulium","168.9",8,15,"\u9567\u7CFB\u7A00\u571F","\u7A00\u571F\u5BB6\u65CF\u6700\u7A00\u6709\u6210\u5458\u4E4B\u4E00\uFF0C\u7528\u4E8E\u4FBF\u643A\u5FAE\u7126\u70B9\u5C04\u7EBF\u6E90\u3002"],[70,"Yb","\u9571","Ytterbium","173.0",8,16,"\u9567\u7CFB\u7A00\u571F","\u8D85\u9AD8\u529F\u7387\u5149\u7EA4\u6FC0\u5149\u5668\u4E0E\u5149\u6676\u683C\u539F\u5B50\u949F\u4F18\u9009\u5143\u7D20\u3002"],[71,"Lu","\u9565","Lutetium","175.0",8,17,"\u9567\u7CFB\u7A00\u571F","\u9567\u7CFB\u4E2D\u6700\u81F4\u5BC6\u575A\u786C\uFF0C\u7528\u4E8E PET \u533B\u5B66\u95EA\u70C1\u6676\u4F53\u3002"],[89,"Ac","\u9515","Actinium","[227]",9,3,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u4E4B\u9996\uFF0C\u5728\u6697\u5904\u6CDB\u8D77\u6E05\u51B7\u84DD\u767D\u5207\u4F26\u79D1\u592B\u5F0F\u5FAE\u5149\u3002"],[90,"Th","\u948D","Thorium","232.0",9,4,"\u9515\u7CFB\u653E\u5C04\u6027","\u4E30\u5EA6\u9AD8\u4E8E\u94C0\u7684\u4E0B\u4E00\u4EE3\u7194\u76D0\u6838\u80FD\u6F5C\u529B\u71C3\u6599\u3002"],[91,"Pa","\u9564","Protactinium","231.0",9,5,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5176\u7A00\u6709\u4E14\u5177\u5F3A\u653E\u5C04\u6027\u7684\u8FC7\u6E21\u9515\u7CFB\u91D1\u5C5E\u3002"],[92,"U","\u94C0","Uranium","238.0",9,6,"\u9515\u7CFB\u653E\u5C04\u6027","\u7ECF\u5178\u88C2\u53D8\u6838\u71C3\u6599\uFF0C\u8FC7\u91CF\u805A\u96C6\u6216\u9AD8\u6E29\u6DF7\u914D\u77AC\u95F4\u5F15\u7206\u94FE\u5F0F\u53CD\u5E94\uFF01"],[93,"Np","\u954E","Neptunium","[237]",9,7,"\u9515\u7CFB\u653E\u5C04\u6027","\u9996\u4E2A\u8D85\u94C0\u5143\u7D20\uFF0C\u4EE5\u6D77\u738B\u661F\u547D\u540D\u3002"],[94,"Pu","\u949A","Plutonium","[244]",9,8,"\u9515\u7CFB\u653E\u5C04\u6027","\u6DF1\u7A7A\u63A2\u6D4B\u5668\u6838\u7535\u6C60\u6838\u5FC3\uFF0C\u4EA6\u662F\u6781\u5EA6\u5371\u9669\u7684\u4E34\u754C\u70B8\u7089\u50AC\u5316\u5242\uFF01"],[95,"Am","\u9545","Americium","[243]",9,9,"\u9515\u7CFB\u653E\u5C04\u6027","\u6781\u5FAE\u91CF\u9690\u85CF\u4E8E\u79BB\u5B50\u5F0F\u70DF\u96FE\u62A5\u8B66\u5668\u4E2D\u7684\u653E\u5C04\u6027\u5143\u7D20\u3002"],[96,"Cm","\u9514","Curium","[247]",9,10,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u5C45\u91CC\u592B\u5987\uFF0C\u706B\u661F\u8F66 \u03B1 \u7C92\u5B50 X \u5C04\u7EBF\u5149\u8C31\u4EEA\u6838\u5FC3\u3002"],[97,"Bk","\u952B","Berkelium","[247]",9,11,"\u9515\u7CFB\u653E\u5C04\u6027","\u5408\u6210\u66F4\u91CD\u8D85\u94C0\u5143\u7D20\u7684\u5173\u952E\u9776\u6750\u3002"],[98,"Cf","\u950E","Californium","[251]",9,12,"\u9515\u7CFB\u653E\u5C04\u6027","\u8D85\u5F3A\u4E2D\u5B50\u53D1\u5C04\u6E90\uFF0C\u5FAE\u514B\u7EA7\u5373\u53EF\u70B9\u4EAE\u53CD\u5E94\u5806\u542F\u52A8\u4E2D\u5B50\u3002"],[99,"Es","\u953F","Einsteinium","[252]",9,13,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u7231\u56E0\u65AF\u5766\uFF0C\u5728\u5F3A\u653E\u5C04\u6027\u84DD\u5149\u4E2D\u6025\u901F\u8870\u53D8\u3002"],[100,"Fm","\u9544","Fermium","[257]",9,14,"\u9515\u7CFB\u653E\u5C04\u6027","\u81F4\u656C\u6838\u53CD\u5E94\u5806\u5148\u9A71\u8D39\u7C73\u7684\u767E\u53F7\u4EBA\u5DE5\u5143\u7D20\u3002"],[101,"Md","\u9494","Mendelevium","[258]",9,15,"\u9515\u7CFB\u653E\u5C04\u6027","\u5411\u5143\u7D20\u5468\u671F\u8868\u7F14\u9020\u8005\u95E8\u6377\u5217\u592B\u81F4\u656C\u7684\u7B2C 101 \u53F7\u5143\u7D20\u3002"],[102,"No","\u9518","Nobelium","[259]",9,16,"\u9515\u7CFB\u653E\u5C04\u6027","\u4EE5\u8BFA\u8D1D\u5C14\u547D\u540D\u7684\u77ED\u5BFF\u547D\u4EBA\u5DE5\u9515\u7CFB\u6838\u7D20\u3002"],[103,"Lr","\u94F9","Lawrencium","[266]",9,17,"\u9515\u7CFB\u653E\u5C04\u6027","\u9515\u7CFB\u538B\u8F74\u5143\u7D20\uFF0C\u4EE5\u56DE\u65CB\u52A0\u901F\u5668\u53D1\u660E\u8005\u52B3\u4F26\u65AF\u547D\u540D\u3002"]];function Ko(s){return Zt.has(s)?"radioactive":Ct.has(s)?"core":Pt.has(s)?"alkali":Lt.has(s)?"halogen":Yo.has(s)?"noble":Jt.has(s)?"metal":"other"}var Ye=Xo.map(([s,e,o,n,t,i,a,r,l])=>({z:s,symbol:e,zhName:o,enName:n,mass:t,row:i,col:a,family:Ko(e),familyLabel:r,intro:l,radioactive:Zt.has(e),heavy:Jt.has(e)}));var Ue=["low","medium","high","xhigh"];function At(s){return/\bxhigh\b|extra\s*high|\bmax\b/i.test(s)?"xhigh":/(?<!extra\s)\bhigh\b/i.test(s)?"high":/\bmedium\b|\bmed\b/i.test(s)?"medium":/\blow\b|minimal/i.test(s)?"low":null}function Ht(s){return s.replace(/\((?:extra\s*high|xhigh|high|medium|med|low|minimal|max)\)/gi,"").replace(/\b(?:extra\s*high|xhigh|high|medium|low)\b/gi,"").replace(/\s+/g," ").trim()}function he(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}var rt=class{constructor(e,o){this.callbacks=o;this.actionLabel=o?.actionLabel||"\u5207\u6362";let n=o?.modeHint||"\u70B9\u53D1\u5149\u683C\u9009\u6A21\u578B \xB7 \u53CC\u51FB\u79D2\u5207 \xB7 \u6295\u91D1\u5C5E/\u70B9\u6863\u5207\u601D\u8003";e.innerHTML=`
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
            <span class="mlab-top-tip">${he(n)}</span>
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
              <div class="mlab-target-preview" title="\u70B9\u51FB\u53F3\u4FA7\u6309\u94AE\u7ACB\u5373\u5E94\u7528\u8BE5\u6A21\u578B\u4E0E\u601D\u8003\u7B49\u7EA7"></div>
            </div>
            <div class="mlab-heat-row">
              <span class="mlab-heat-label">\u601D\u8003</span>
              <div class="mlab-heat-seg" role="group" aria-label="\u601D\u8003\u7B49\u7EA7">
                ${Pe.map(i=>`<button type="button" class="mlab-heat-btn ${i.id==="medium"?"is-active":""}" data-heat="${i.id}" title="${i.label}\uFF1A${i.desc}">${i.shortLabel}</button>`).join("")}
              </div>
              <button type="button" class="mlab-chaos-btn" title="\u968F\u673A\u6295\u5165 5 \u9897\u4E0D\u7A33\u5B9A\u5143\u7D20\u89E6\u53D1\u70B8\u7089\u5F69\u86CB">\u{1F3B2} \u4E71\u914D</button>
              <button type="button" class="mlab-clear-btn" title="\u6E05\u7A7A\u914D\u65B9\u69FD">\u6E05\u7A7A</button>
            </div>
          </div>
          <div class="mlab-action-col">
            <button type="button" class="mlab-brew-btn" data-heat="medium">${he(this.actionLabel)}</button>
          </div>
        </div>

        <div class="mlab-birth-toast" hidden></div>
      </div>
    `,this.panelEl=e.querySelector(".mlab-panel"),this.topProgressEl=e.querySelector(".mlab-top-progress"),this.topProgressFillEl=e.querySelector(".mlab-top-progress-fill"),this.activeSymEl=e.querySelector(".mlab-cur-sym"),this.activeNameEl=e.querySelector(".mlab-cur-name"),this.stabilityPillEl=e.querySelector(".mlab-stability-pill"),this.recessTitleEl=e.querySelector(".mlab-recess-brand"),this.recessSubEl=e.querySelector(".mlab-recess-sub"),this.bioCardEl=e.querySelector(".mlab-bio-card"),this.switchHudEl=e.querySelector(".mlab-switch-hud"),this.slotsEl=e.querySelector(".mlab-slots-row"),this.targetPreviewEl=e.querySelector(".mlab-target-preview"),this.brewBtnEl=e.querySelector(".mlab-brew-btn"),this.toastEl=e.querySelector(".mlab-birth-toast"),this.flaskSlotEl=e.querySelector(".mlab-flask-slot");let t=e.querySelector(".mlab-flask-mount");this.flask=new et(t,"mlab"),this.panelEl.querySelector(".mlab-close-btn")?.addEventListener("click",()=>{this.callbacks?.onClose?.()}),this.buildGrid(),this.rebuildBindings(),this.renderSlots(),this.bindControls(),this.refreshPreviewAndHeatSupport()}quotaModels=[];hostChoices=[];currentSelectedLabel="";bindingBySymbol=new Map;slots=[];heat="medium";brewing=!1;activeBadgeSymbol="Ne";activeModelTitle="Gemini 4 Neon";flask=null;vialAnimated=!0;autoCloseTimer=null;switchRaf=null;switchGuardTimer=null;pendingCommitOutcome=null;cellByCoord=new Map;cellBySymbol=new Map;panelEl;topProgressEl;topProgressFillEl;activeSymEl;activeNameEl;stabilityPillEl;recessTitleEl;recessSubEl;bioCardEl;switchHudEl;slotsEl;targetPreviewEl;brewBtnEl;toastEl;flaskSlotEl;actionLabel;setAnimated(e){this.vialAnimated=e,this.flask?.setAnimated(e)}setModels(e){this.quotaModels=e,this.rebuildBindings(),this.refreshPreviewAndHeatSupport()}setActiveModelPreview(e,o,n){e&&(this.currentSelectedLabel=e,this.activeModelTitle=e),o&&(this.activeBadgeSymbol=o),(n==="low"||n==="medium"||n==="high"||n==="xhigh")&&this.applyHeatUi(n,!1),this.updateActivePill()}setHostModelChoices(e,o){if(this.hostChoices=e.filter(n=>!!n.label),o){this.currentSelectedLabel=o;let n=At(o);n&&this.applyHeatUi(n,!1)}this.rebuildBindings(),this.syncActiveBadgeFromCurrent(),this.refreshPreviewAndHeatSupport()}destroy(){if(this.pendingCommitOutcome){let e=this.pendingCommitOutcome;this.pendingCommitOutcome=null,this.callbacks?.onModelPicked?.(e.name,e.appliedHeat,e.symbol,e.modelId)}this.stopSwitchAnim(),this.cancelAutoClose(),this.flask?.destroy();for(let e of document.querySelectorAll(".mlab-fly-drop, .mlab-boom-canvas"))e.remove()}stopSwitchAnim(){this.switchRaf!==null&&(cancelAnimationFrame(this.switchRaf),this.switchRaf=null),this.switchGuardTimer!==null&&(window.clearTimeout(this.switchGuardTimer),this.switchGuardTimer=null)}cancelAutoClose(){this.autoCloseTimer!==null&&(window.clearTimeout(this.autoCloseTimer),this.autoCloseTimer=null),this.panelEl.classList.remove("is-closing","is-switch-done"),!this.brewing&&!this.switchHudEl.hidden&&(this.switchHudEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.topProgressEl.classList.remove("is-active","is-done"),this.topProgressFillEl.style.width="0%",this.refreshPreviewAndHeatSupport())}lookupQuotaPct(e,o){let n=e.toLowerCase(),t=(o||"").toLowerCase(),i=this.quotaModels.find(a=>{let r=a.label.toLowerCase(),l=a.modelId.toLowerCase();return r===n||t&&l===t||r.includes(Ht(n))});return i?i.remainingPercent:null}rebuildBindings(){this.bindingBySymbol.clear();let e=this.hostChoices.length>0?this.hostChoices.map(t=>({...t,remainingPercent:t.remainingPercent??this.lookupQuotaPct(t.label,t.modelId)})):this.quotaModels.map(t=>({label:t.label,modelId:t.modelId,tagTitle:t.tagTitle,remainingPercent:t.remainingPercent})),o=new Set;for(let t of it){let i=e.filter(l=>{if(o.has(l))return!1;let c=`${l.label} ${l.modelId||""}`;return!(!t.matchRegex.test(c)||t.excludeRegex&&t.excludeRegex.test(c))});if(i.length===0)continue;for(let l of i)o.add(l);let a=i.map(l=>({choice:l,heat:At(l.label),subVariant:t.symbol==="O"?l.label.match(/\(([^)]+)\)/)?.[1]?.toLowerCase():void 0})),r=Array.from(new Set(a.map(l=>l.heat).filter(l=>l!==null))).sort((l,c)=>Ue.indexOf(l)-Ue.indexOf(c));this.bindingBySymbol.set(t.symbol,{symbol:t.symbol,familyLabel:Ht(i[0].label)||t.displayName,tone:t.tone,color:t.color,accent:t.accent,variants:a,supportedHeats:r})}let n=e.filter(t=>!o.has(t));if(n.length>0){let t=new Map;for(let a of n){let r=Ht(a.label)||a.label,l=t.get(r)||[];l.push(a),t.set(r,l)}let i=0;for(let[a,r]of t.entries()){for(;i<at.length&&this.bindingBySymbol.has(at[i]);)i++;let l=at[i++];if(!l)break;let c=r.map(d=>({choice:d,heat:At(d.label)})),p=Array.from(new Set(c.map(d=>d.heat).filter(d=>d!==null))).sort((d,m)=>Ue.indexOf(d)-Ue.indexOf(m));this.bindingBySymbol.set(l,{symbol:l,familyLabel:a,tone:"sky",color:"#38bdf8",accent:"#7dd3fc",variants:c,supportedHeats:p})}}this.refreshElementBadges()}syncActiveBadgeFromCurrent(){if(!this.currentSelectedLabel)return;let e=this.currentSelectedLabel.toLowerCase();for(let[o,n]of this.bindingBySymbol.entries()){let t=n.variants.find(i=>i.choice.label.toLowerCase()===e);if(t){this.activeBadgeSymbol=o,this.activeModelTitle=t.choice.label,this.updateActivePill();return}}this.activeModelTitle=this.currentSelectedLabel,this.updateActivePill()}evaluateStability(){let e=this.slots.length;if(e===0)return{unstable:!1,level:"calm",reason:"\u5C31\u7EEA"};let o=this.slots.filter(r=>r.radioactive).length,n=this.slots.filter(r=>!this.bindingBySymbol.has(r.symbol)&&!Ct.has(r.symbol)&&!Ie[r.symbol]).length,t=this.slots.some(r=>Pt.has(r.symbol)),i=this.slots.some(r=>Lt.has(r.symbol)&&!this.bindingBySymbol.has(r.symbol)),a=this.heat==="high"||this.heat==="xhigh";return o>=2||o>=1&&a&&e>=2?{unstable:!0,level:"critical",reason:"\u653E\u5C04\u6027\u4E34\u754C\u8FC7\u8F7D"}:t&&(i||this.slots.some(r=>r.symbol==="Cl"||r.symbol==="Br"))?{unstable:!0,level:"critical",reason:"\u78B1\u91D1\u5C5E\u5364\u7D20\u5267\u70C8\u653E\u70ED"}:n>=3||e>=4&&n>=2?{unstable:!0,level:"critical",reason:"\u672A\u77E5\u6742\u8D28\u6676\u683C\u574D\u584C"}:n>=2||o===1?{unstable:!1,level:"volatile",reason:"\u53CD\u5E94\u6D3B\u8DC3"}:{unstable:!1,level:"calm",reason:"\u914D\u65B9\u7A33\u5B9A"}}updateStabilityUi(){let e=this.evaluateStability();return this.panelEl.dataset.stability=e.level,this.brewBtnEl.classList.toggle("is-danger",e.unstable),this.brewing||(this.brewBtnEl.textContent=e.unstable?"\u5F15\u7206 \u26A1":this.actionLabel),this.stabilityPillEl.className=`mlab-stability-pill is-${e.level}`,this.stabilityPillEl.textContent=e.level==="critical"?`\u26A0 ${e.reason}`:e.reason,e}buildGrid(){let e=this.panelEl.querySelector(".mlab-main-grid"),o=this.panelEl.querySelector(".mlab-f-grid");for(let n of[{row:6,col:3,text:"57-71"},{row:7,col:3,text:"89-103"}]){let t=document.createElement("div");t.className="mlab-range-marker",t.style.gridRow=String(n.row),t.style.gridColumn=String(n.col),t.textContent=n.text,e.appendChild(t)}for(let n of Ye){let t=document.createElement("button");t.type="button",t.className="mlab-cell",t.dataset.symbol=n.symbol,t.textContent=n.symbol,n.radioactive&&t.classList.add("is-radioactive"),Ie[n.symbol]&&t.classList.add("is-catalyst"),n.row<=7?(t.style.gridRow=String(n.row),t.style.gridColumn=String(n.col),e.appendChild(t)):(t.style.gridRow=String(n.row-7),t.style.gridColumn=String(n.col),o.appendChild(t)),this.cellByCoord.set(`${n.row}:${n.col}`,t),this.cellBySymbol.set(n.symbol,t),t.addEventListener("mouseenter",()=>this.onHoverElement(n)),t.addEventListener("focus",()=>this.onHoverElement(n)),t.addEventListener("click",()=>this.onPickElement(n,t)),t.addEventListener("dblclick",i=>{i.preventDefault(),!(this.brewing||!this.bindingBySymbol.has(n.symbol))&&(this.slots=[n],this.renderSlots(),this.syncFlaskFromSlots(!0),this.refreshPreviewAndHeatSupport(),this.runBrew(!0))})}this.panelEl.querySelector(".mlab-table-wrap")?.addEventListener("mouseleave",()=>{this.brewing||!this.switchHudEl.hidden||(this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!1,this.recessSubEl.hidden=!1,this.refreshRecessDefault())})}refreshRecessDefault(){let e=this.evaluateStability();if(e.level==="critical"){this.recessTitleEl.textContent="\u26A1 \u914D\u65B9\u5931\u7A33\u9884\u8B66",this.recessSubEl.textContent=`${e.reason} \xB7 \u70B9\u51FB\u300C\u5F15\u7206 \u26A1\u300D\u89E6\u53D1\u8FC7\u8F7D\u91CD\u7F6E`;return}let o=this.bindingBySymbol.size;this.recessTitleEl.textContent="Model Lab",this.recessSubEl.textContent=o>0?`\u5DF2\u7ED1\u5B9A ${o} \u7EC4\u771F\u5B9E\u6A21\u578B\uFF08\u5171 ${this.hostChoices.length||this.quotaModels.length} \u6863\uFF09\xB7 \u6ED1\u8FC7\u67E5\u770B\u5143\u7D20\u4E0E\u5BF9\u5E94\u6A21\u578B`:"\u9AD8\u4EAE\u5143\u7D20\u9009\u6A21\u578B \xB7 \u50AC\u5316\u5242\u6216\u4E0B\u65B9\u6863\u4F4D\u5207\u601D\u8003\u7B49\u7EA7"}refreshElementBadges(){for(let[e,o]of this.cellBySymbol.entries()){o.classList.remove("is-featured","tone-mint","tone-violet","tone-coral","tone-amber","tone-sky");let n=this.bindingBySymbol.get(e),t=Et.get(e),i=Ie[e],a=Ye.find(r=>r.symbol===e);if(o.removeAttribute("title"),n){o.classList.add("is-featured",`tone-${n.tone}`);let r=n.supportedHeats.length>0?n.supportedHeats.map(l=>l.toUpperCase()).join("/"):"\u9ED8\u8BA4";o.setAttribute("aria-label",`${a?.zhName||e} (${e}) \u2192 ${n.familyLabel} [${r}]\uFF08\u53CC\u51FB\u79D2\u5207\uFF09`)}else t&&this.hostChoices.length===0&&this.quotaModels.length===0?(o.classList.add("is-featured",`tone-${t.tone}`),o.setAttribute("aria-label",`${a?.zhName||e} (${e}) \u2192 ${t.displayName}`)):i&&a?o.setAttribute("aria-label",`${a.zhName} (${e}) \xB7 \u601D\u8003\u50AC\u5316\u5242\uFF1A${i.label}`):a&&o.setAttribute("aria-label",`#${a.z} ${a.zhName} (${a.enName})`)}this.refreshRecessDefault()}onHoverElement(e){if(this.brewing||!this.switchHudEl.hidden)return;let o=this.bindingBySymbol.get(e.symbol),n=Ie[e.symbol],t=e.radioactive?"tone-radio":o?`tone-${o.tone}`:n?"tone-amber":"tone-neutral",i="";if(o){let a=o.supportedHeats.length>0?o.supportedHeats.map(c=>Pe.find(p=>p.id===c)?.shortLabel||c).join("/"):"\u6807\u51C6",r=o.variants[0]?.choice.remainingPercent,l=r!=null?` \xB7 ${r}%`:"";i=`<div class="mlab-bio-quota">\u2726 <strong>${he(o.familyLabel)}</strong> \xB7 ${a}${l}</div>`}else n&&(i=`<div class="mlab-bio-quota is-cat">\u26A1 \u601D\u8003\u50AC\u5316\u5242\uFF1A${he(n.label)}</div>`);this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.bioCardEl.hidden=!1,this.bioCardEl.innerHTML=`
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
    `}triggerGridRipple(e){if(this.vialAnimated)for(let o of Ye){if(o.symbol===e.symbol)continue;let n=Math.hypot(o.row-e.row,o.col-e.col);if(n>3)continue;let t=this.cellByCoord.get(`${o.row}:${o.col}`);if(!t)continue;let i=Math.round(n*36);window.setTimeout(()=>{t.classList.add("is-ripple-pulse"),window.setTimeout(()=>t.classList.remove("is-ripple-pulse"),240)},i)}}applyHeatUi(e,o=!0){this.heat=e,this.panelEl.dataset.heat=e,this.brewBtnEl.dataset.heat=e,this.flaskSlotEl.dataset.heat=e;for(let n of this.panelEl.querySelectorAll(".mlab-heat-btn"))n.classList.toggle("is-active",n.dataset.heat===e);o&&this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport()}onPickElement(e,o){if(this.cancelAutoClose(),this.brewing)return;this.slots.length>=5&&this.slots.shift(),this.slots.push(e),o.classList.add("is-picked-flash"),window.setTimeout(()=>o.classList.remove("is-picked-flash"),220),this.triggerGridRipple(e);let n=Ie[e.symbol];if(n)this.applyHeatUi(n.heat,!1);else if(this.bindingBySymbol.has(e.symbol)){let a=this.slots.filter(l=>l.symbol===e.symbol).length,r=this.bindingBySymbol.get(e.symbol);if(a>=2){let l=r.supportedHeats.includes("xhigh")?"xhigh":r.supportedHeats[r.supportedHeats.length-1]||"high";this.applyHeatUi(l,!1)}else if(r.supportedHeats.length>0&&!r.supportedHeats.includes(this.heat)){let l=this.pickVariantForHeat(r,this.heat).actualHeat;this.applyHeatUi(l,!1)}}let t=this.bindingBySymbol.get(e.symbol),i=e.radioactive?"#c8c946":t?.color||(n?"#f59e0b":e.family==="alkali"?"#fb7185":"#60a5fa");this.vialAnimated?this.launchParabolaDrop(o,e.symbol,i,()=>this.syncFlaskFromSlots(!0)):this.syncFlaskFromSlots(!1),this.renderSlots(),this.refreshPreviewAndHeatSupport()}fillRandomChaos(){if(this.brewing)return;this.slots=[];let e=Ye.filter(n=>!this.bindingBySymbol.has(n.symbol)&&!Ie[n.symbol]),o=[];for(let n=0;n<5;n++)o.push(e[Math.floor(Math.random()*e.length)]);o.forEach((n,t)=>{window.setTimeout(()=>{if(this.brewing)return;let i=this.cellByCoord.get(`${n.row}:${n.col}`);i&&this.onPickElement(n,i)},t*75)})}launchParabolaDrop(e,o,n,t){if(!this.flask){t();return}let i=e.getBoundingClientRect(),a=i.left+i.width/2,r=i.top+i.height/2,l=this.flask.getMouthClientPoint(),c=l.x,p=l.y,d=document.createElement("div");d.className="mlab-fly-drop",d.textContent=o,d.style.left=`${a}px`,d.style.top=`${r}px`,d.style.setProperty("--drop-color",n),document.body.appendChild(d);let m=performance.now(),h=310,g=(a+c)*.5,v=Math.min(r,p)-42,b=k=>{let y=Math.min(1,(k-m)/h);if(y<.22){let u=y/.22;d.style.transform=`translate(-50%, -50%) scale(${1+u*.16}) rotate(${u*12}deg)`,d.style.borderRadius="5px"}else{let u=(y-.22)/.78,w=1-Math.pow(1-u,2.2),$=1-w,L=$*$*a+2*$*w*g+w*w*c,I=$*$*r+2*$*w*v+w*w*p;d.style.left=`${L}px`,d.style.top=`${I}px`,d.style.transform=`translate(-50%, -50%) scale(${1.16-w*.72})`,d.style.borderRadius=`${5+w*18}px`,w>.35&&(d.textContent="")}y<1&&d.isConnected?requestAnimationFrame(b):d.isConnected&&(d.remove(),t())};window.setTimeout(()=>{d.isConnected&&(d.remove(),t())},h+160),requestAnimationFrame(b)}syncFlaskFromSlots(e){let o=this.slots.length,n=this.evaluateStability(),t=o===0?.18:Math.min(.78,.2+o*.11),i=this.resolveBrewOutcome(),a=i.color,r=i.accent;n.level==="critical"?(a="#d9c638",r="#f7fa8c"):n.level==="volatile"&&(a="#f59e0b",r="#fde68a"),this.flask?.update({level:t,color:a,accentColor:r,agitation:n.level==="critical"?.68:this.heat==="xhigh"?.42:n.level==="volatile"?.35:.14,bubbleRate:n.level==="critical"?.88:this.heat==="xhigh"?.58:n.level==="volatile"?.45:.18,steamRate:n.level==="critical"?.75:this.heat==="xhigh"?.42:n.level==="volatile"?.22:0},e?.75:0),e&&this.flask?.splash(.8)}renderSlots(){let e=[];for(let o=0;o<5;o++){let n=this.slots[o];if(!n)e.push('<div class="mlab-slot is-empty"></div>');else{let t=this.bindingBySymbol.get(n.symbol),i=Ie[n.symbol],a=n.radioactive?"tone-radio":t?`tone-${t.tone}`:i?"tone-amber":n.family==="alkali"?"tone-coral":"tone-neutral";e.push(`<button type="button" class="mlab-slot is-filled ${a}" data-slot-idx="${o}" title="\u70B9\u51FB\u79FB\u9664 ${n.zhName} (${n.symbol})">${n.symbol}</button>`)}}this.slotsEl.innerHTML=e.join("");for(let o of this.slotsEl.querySelectorAll(".mlab-slot.is-filled"))o.addEventListener("click",()=>{if(this.brewing)return;let n=Number(o.dataset.slotIdx);Number.isInteger(n)&&(this.slots.splice(n,1),this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())})}bindControls(){let e=this.panelEl.querySelectorAll(".mlab-heat-btn");for(let o of e)o.addEventListener("click",()=>{if(this.brewing)return;let n=o.dataset.heat||"medium";this.applyHeatUi(n,!0)});this.panelEl.querySelector(".mlab-chaos-btn")?.addEventListener("click",()=>this.fillRandomChaos()),this.panelEl.querySelector(".mlab-clear-btn")?.addEventListener("click",()=>{this.brewing||(this.slots=[],this.renderSlots(),this.syncFlaskFromSlots(!1),this.refreshPreviewAndHeatSupport())}),this.brewBtnEl.addEventListener("click",()=>{this.brewing||this.runBrew(!1)})}resolveActiveBinding(){let e=this.slots.map(n=>n.symbol);if(e.includes("O")&&this.bindingBySymbol.has("O")){let n=e.includes("Ne")?"neon":e.includes("C")?"carbon":e.includes("Ar")?"argon":void 0;return{binding:this.bindingBySymbol.get("O"),subHint:n}}for(let n=this.slots.length-1;n>=0;n--){let t=this.bindingBySymbol.get(this.slots[n].symbol);if(t)return{binding:t}}return this.bindingBySymbol.has(this.activeBadgeSymbol)?{binding:this.bindingBySymbol.get(this.activeBadgeSymbol)}:{binding:this.bindingBySymbol.values().next().value??null}}pickVariantForHeat(e,o,n){if(n){let l=e.variants.find(c=>c.subVariant===n||c.choice.label.toLowerCase().includes(n));if(l)return{choice:l.choice,actualHeat:l.heat??o}}let t=e.variants.find(l=>l.heat===o);if(t)return{choice:t.choice,actualHeat:o};let i=Ue.indexOf(o),a=e.variants[0],r=99;for(let l of e.variants){let c=l.heat?Ue.indexOf(l.heat):1,p=Math.abs(c-i);p<r&&(r=p,a=l)}return{choice:a.choice,actualHeat:a.heat??o}}resolveBrewOutcome(){let e=this.evaluateStability();if(e.unstable)return{symbol:"H",name:"\u5B9E\u9A8C\u5BA4\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#dec952",accent:"#f7fa8c",explosive:!0,explodeReason:e.reason};let{binding:o,subHint:n}=this.resolveActiveBinding();if(o){let{choice:a,actualHeat:r}=this.pickVariantForHeat(o,this.heat,n);return{symbol:o.symbol,name:a.label,modelId:a.modelId,appliedHeat:r,tone:o.tone,color:o.color,accent:o.accent,remainingPercent:a.remainingPercent}}let t=Et.get("Ne"),i=Pe.find(a=>a.id===this.heat)?.label||"Medium";return{symbol:t.symbol,name:`${t.displayName} (${i})`,appliedHeat:this.heat,tone:t.tone,color:t.color,accent:t.accent}}refreshPreviewAndHeatSupport(){let e=this.updateStabilityUi(),{binding:o}=this.resolveActiveBinding();for(let t of this.panelEl.querySelectorAll(".mlab-heat-btn")){let i=t.dataset.heat,a=!o||o.supportedHeats.length===0||o.supportedHeats.includes(i);t.classList.toggle("is-dim",!a)}if(e.unstable){this.targetPreviewEl.innerHTML=`<span class="mlab-prev-warn">\u26A0 ${he(e.reason)}</span>`;return}let n=this.resolveBrewOutcome();this.targetPreviewEl.innerHTML=`<span class="mlab-prev-arrow">\u2192</span><strong title="${he(n.name)}">${he(n.name)}</strong>`}runBrew(e){this.stopSwitchAnim(),this.cancelAutoClose(),this.brewing=!0;let o=this.resolveBrewOutcome(),n=o.appliedHeat==="xhigh",t=o.appliedHeat==="high"||n;if(o.explosive){this.brewBtnEl.textContent="\u8FC7\u8F7D!!",this.brewBtnEl.classList.add("is-brewing"),this.panelEl.classList.add("is-overload-shake"),this.flask?.update({level:Math.max(.48,Math.min(.78,.34+this.slots.length*.09)),color:"#ef4444",accentColor:"#facc15",agitation:1,bubbleRate:1,steamRate:1},1),window.setTimeout(()=>{this.panelEl.classList.remove("is-overload-shake"),this.triggerExplosiveReset(o.explodeReason||"\u672A\u77E5\u4E0D\u7A33\u5B9A\u53CD\u5E94")},760);return}this.pendingCommitOutcome=o;let i=n?"#a855f7":t?"#f97316":o.color,a=n?"#ec4899":t?"#f59e0b":o.accent,r=Pe.find(N=>N.id===o.appliedHeat)?.label||o.appliedHeat,l=e?820:1220;this.panelEl.style.setProperty("--sw-color",i),this.panelEl.style.setProperty("--sw-accent",a),this.panelEl.classList.remove("is-switch-done","is-closing"),this.panelEl.classList.add("is-switching"),this.topProgressEl.classList.remove("is-done"),this.topProgressEl.classList.add("is-active"),this.topProgressFillEl.style.width="0%",this.bioCardEl.hidden=!0,this.recessTitleEl.hidden=!0,this.recessSubEl.hidden=!0,this.switchHudEl.hidden=!1,this.switchHudEl.className="mlab-switch-hud is-running",this.switchHudEl.innerHTML=`
      <div class="mlab-hud-badge tone-${o.tone}">
        <span class="mlab-hud-sym">${he(o.symbol)}</span>
      </div>
      <div class="mlab-hud-body">
        <div class="mlab-hud-top">
          <strong class="mlab-hud-name" title="${he(o.name)}">${he(o.name)}</strong>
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
          <span class="mlab-mini-prog-lbl">\u5207\u6362\u4E2D \u2192 ${he(o.name)}</span>
          <span class="mlab-mini-prog-pct">0%</span>
        </div>
        <div class="mlab-mini-prog-track"><div class="mlab-mini-prog-fill"></div></div>
      </div>
    `,this.brewBtnEl.classList.remove("is-done"),this.brewBtnEl.classList.add("is-brewing","is-progressing"),this.brewBtnEl.innerHTML='<span class="mlab-brew-fill"></span><span class="mlab-brew-lbl">\u5207\u6362 0%</span>';let c=this.switchHudEl.querySelector(".mlab-hud-stage"),p=this.switchHudEl.querySelector(".mlab-hud-pct"),d=this.switchHudEl.querySelector(".mlab-hud-fill"),m=this.targetPreviewEl.querySelector(".mlab-mini-prog-pct"),h=this.targetPreviewEl.querySelector(".mlab-mini-prog-fill"),g=this.targetPreviewEl.querySelector(".mlab-mini-prog-lbl"),v=this.brewBtnEl.querySelector(".mlab-brew-fill"),b=this.brewBtnEl.querySelector(".mlab-brew-lbl"),k=Array.from(this.slotsEl.querySelectorAll(".mlab-slot.is-filled")),y=Math.max(.28,Math.min(.56,.22+this.slots.length*.08)),u=!1,w=N=>{let F=Math.max(0,Math.min(1,N)),U=F<.72?F/.72*.78:.78+Math.pow((F-.72)/.28,.82)*.22,Z=Math.min(100,Math.round(U*100)),z=`${Z}%`;this.topProgressFillEl.style.width=z,d&&(d.style.width=z),p&&(p.textContent=z),h&&(h.style.width=z),m&&(m.textContent=z),v&&(v.style.width=z);let C=Z<36?"\u6C47\u805A\u5143\u7D20\u2026":Z<74?`\u7194\u70BC\u8C03\u9891 \xB7 ${r}`:Z<100?"\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u2026":"\u5DF2\u5207\u6362\u751F\u6548 \u2713";c&&(c.textContent=C),b&&(b.textContent=Z<100?`\u5207\u6362 ${z}`:"\u5DF2\u5207\u6362 \u2713"),k.forEach((O,P)=>{let q=(P+.3)/Math.max(1,k.length);O.classList.toggle("is-channeling",F>=q*.75)}),this.flask?.update({level:Math.min(.84,y+U*.34),color:i,accentColor:a,agitation:.35+U*(n?.65:t?.55:.38),bubbleRate:.4+U*.58,steamRate:U>.35?(t?.82:.42)*U:.12},F===0?.9:0)},$=()=>{if(u)return;u=!0,this.stopSwitchAnim(),w(1);let N=this.pendingCommitOutcome||o;this.pendingCommitOutcome=null;let F=this.callbacks?.onModelPicked?.(N.name,N.appliedHeat,N.symbol,N.modelId),U=F?F.ok!==!1:!0,Z=F?.appliedLabel||N.name;this.brewing=!1,this.panelEl.classList.remove("is-switching"),this.panelEl.classList.toggle("is-switch-done",U),this.topProgressEl.classList.add("is-done"),this.switchHudEl.classList.remove("is-running"),this.switchHudEl.classList.add(U?"is-done":"is-fail"),this.brewBtnEl.classList.remove("is-brewing"),this.brewBtnEl.classList.toggle("is-done",U),k.forEach(C=>C.classList.remove("is-channeling")),c&&(c.textContent=U?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 ${r}`:"\u5199\u5165\u672A\u751F\u6548"),g&&(g.textContent=U?`\u2713 \u5DF2\u5207\u6362\u81F3 ${Z}`:"\u5207\u6362\u672A\u751F\u6548\uFF0C\u8BF7\u91CD\u8BD5"),b&&(b.textContent=U?"\u5DF2\u751F\u6548 \u2713":"\u672A\u751F\u6548"),U&&(this.currentSelectedLabel=Z,this.activeBadgeSymbol=N.symbol,this.activeModelTitle=Z,this.updateActivePill());let z=U?`\u5DF2\u5207\u6362\u751F\u6548 \xB7 \u601D\u8003\uFF1A${r}`:"\u672A\u80FD\u5199\u5165\u5BBF\u4E3B\u6A21\u578B\u72B6\u6001\uFF08\u8BF7\u91CD\u8BD5\u6216\u6539\u7528\u539F\u751F\u5217\u8868\uFF09";this.showBirthToast({...N,name:Z},z),this.flask?.update({level:.56,color:N.color,accentColor:N.accent,agitation:.18,bubbleRate:.25,steamRate:0},U?1:0),U&&this.vialAnimated&&this.launchPrismSparkles(i,a),U&&this.callbacks?.onClose?this.autoCloseTimer=window.setTimeout(()=>{this.panelEl.classList.add("is-closing"),this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.callbacks?.onClose?.()},220)},e?560:760):this.autoCloseTimer=window.setTimeout(()=>{this.autoCloseTimer=null,this.brewBtnEl.classList.remove("is-progressing","is-done"),this.brewBtnEl.textContent=this.actionLabel,this.targetPreviewEl.classList.remove("is-switching"),this.cancelAutoClose()},1200)},L=performance.now();w(0),this.switchGuardTimer=window.setTimeout(()=>$(),l+40);let I=N=>{if(u)return;let F=(N-L)/l;if(F>=1){$();return}w(F),this.switchRaf=requestAnimationFrame(I)};this.switchRaf=requestAnimationFrame(I)}launchPrismSparkles(e,o){let n=this.flask?.getMouthClientPoint();if(!n)return;let t=document.createElement("canvas");t.className="mlab-boom-canvas";let i=Math.min(2,window.devicePixelRatio||1);t.width=Math.round(window.innerWidth*i),t.height=Math.round(window.innerHeight*i),document.body.appendChild(t);let a=t.getContext("2d");if(!a){t.remove();return}let r=[e,o,"#ffffff","#38bdf8","#c084fc"],l=Array.from({length:44},()=>{let m=-Math.PI*.12-Math.random()*Math.PI*.76,h=130+Math.random()*260;return{x:n.x+(Math.random()-.5)*20,y:n.y,vx:Math.cos(m)*h,vy:Math.sin(m)*h-45,size:2.2+Math.random()*3.6,color:r[Math.floor(Math.random()*r.length)],life:1}}),c=performance.now(),p=c,d=m=>{let h=Math.min(.05,(m-p)/1e3);p=m,a.save(),a.scale(i,i),a.clearRect(0,0,window.innerWidth,window.innerHeight);let g=0;for(let v of l)v.vy+=420*h,v.x+=v.vx*h,v.y+=v.vy*h,v.life-=1.2*h,!(v.life<=0)&&(g++,a.globalAlpha=Math.max(0,v.life),a.fillStyle=v.color,a.beginPath(),a.arc(v.x,v.y,v.size*v.life,0,Math.PI*2),a.fill());a.restore(),g>0&&m-c<1100?requestAnimationFrame(d):t.remove()};requestAnimationFrame(d)}updateActivePill(){this.activeSymEl.textContent=this.activeBadgeSymbol,this.activeNameEl.textContent=this.activeModelTitle}showBirthToast(e,o){let n=Pe.find(i=>i.id===e.appliedHeat)?.label||e.appliedHeat,t=o||`\u601D\u8003\u7B49\u7EA7\uFF1A${n}`;this.toastEl.innerHTML=`
      <div class="mlab-toast-badge tone-${e.tone}">${e.symbol}</div>
      <div class="mlab-toast-copy">
        <div class="mlab-toast-name">${he(e.name)}</div>
        <div class="mlab-toast-sub">${he(t)}</div>
      </div>
    `,this.toastEl.hidden=!1,this.toastEl.classList.add("is-visible"),window.setTimeout(()=>{this.toastEl.classList.remove("is-visible"),window.setTimeout(()=>{this.toastEl.hidden=!0},240)},2200)}triggerExplosiveReset(e){let o=this.panelEl.getBoundingClientRect(),n=[],t=o.left+o.width*.5,i=o.top+o.height*.58;for(let v of this.panelEl.querySelectorAll(".mlab-cell, .mlab-slot, .mlab-heat-btn, .mlab-brew-btn")){let b=v.getBoundingClientRect();if(b.width===0||b.height===0)continue;let k=b.left+b.width/2-t,y=b.top+b.height/2-i,u=Math.max(18,Math.hypot(k,y)),w=360+Math.random()*560;n.push({x:b.left,y:b.top,w:b.width,h:b.height,vx:k/u*w+(Math.random()-.5)*220,vy:y/u*w-240-Math.random()*240,rot:0,vrot:(Math.random()-.5)*14,tilt:Math.random()*Math.PI,vtilt:6+Math.random()*10,color:getComputedStyle(v).backgroundColor||"#22242b",text:(v.textContent||"").trim().slice(0,6)})}let a=Array.from({length:64},()=>{let v=Math.random()*Math.PI*2,b=200+Math.random()*680;return{x:t,y:i,vx:Math.cos(v)*b,vy:Math.sin(v)*b-120,life:.7+Math.random()*.65,color:Math.random()>.4?"#fde047":"#fb7185"}}),r=Array.from({length:28},()=>({x:t+(Math.random()-.5)*200,y:i+(Math.random()-.5)*90,vx:(Math.random()-.5)*50,vy:-26-Math.random()*52,r:34+Math.random()*68,alpha:.42+Math.random()*.28,warm:Math.random()>.65})),l=document.createElement("canvas");l.className="mlab-boom-canvas";let c=Math.min(2,window.devicePixelRatio||1);l.width=Math.round(window.innerWidth*c),l.height=Math.round(window.innerHeight*c),document.body.appendChild(l);let p=l.getContext("2d");if(this.panelEl.style.transition="none",this.panelEl.style.opacity="0",!p){this.finishExplosiveReset(e),l.remove();return}let d=performance.now(),m=d,h=1350,g=v=>{let b=v-d,k=Math.min(.05,(v-m)/1e3);if(m=v,p.save(),p.scale(c,c),p.clearRect(0,0,window.innerWidth,window.innerHeight),b<180){let u=(1-b/180)*.45,w=p.createRadialGradient(t,i,8,t,i,240);w.addColorStop(0,`rgba(255, 248, 210, ${u})`),w.addColorStop(.4,`rgba(251, 113, 133, ${u*.7})`),w.addColorStop(1,"rgba(0, 0, 0, 0)"),p.fillStyle=w,p.fillRect(0,0,window.innerWidth,window.innerHeight)}for(let u of r){if(u.x+=u.vx*k,u.y+=u.vy*k,u.r+=34*k,u.alpha=Math.max(0,u.alpha-.36*k),u.alpha<=0)continue;let w=p.createRadialGradient(u.x,u.y,2,u.x,u.y,u.r);w.addColorStop(0,u.warm?`rgba(251, 146, 60, ${u.alpha*.65})`:`rgba(120, 128, 148, ${u.alpha})`),w.addColorStop(1,"rgba(0,0,0,0)"),p.fillStyle=w,p.beginPath(),p.arc(u.x,u.y,u.r,0,Math.PI*2),p.fill()}let y=b>900?Math.max(0,1-(b-900)/450):1;for(let u of n)u.vy+=1180*k,u.x+=u.vx*k,u.y+=u.vy*k,u.rot+=u.vrot*k,u.tilt+=u.vtilt*k,p.save(),p.globalAlpha=y,p.translate(u.x+u.w/2,u.y+u.h/2),p.rotate(u.rot),p.scale(1,Math.max(.25,Math.abs(Math.cos(u.tilt)))),p.fillStyle=u.color,p.fillRect(-u.w/2,-u.h/2,u.w,u.h),p.strokeStyle="rgba(255,255,255,0.22)",p.strokeRect(-u.w/2,-u.h/2,u.w,u.h),u.text&&(p.fillStyle="#fff",p.font="600 9px sans-serif",p.textAlign="center",p.textBaseline="middle",p.fillText(u.text,0,0)),p.restore();for(let u of a)u.vy+=680*k,u.x+=u.vx*k,u.y+=u.vy*k,u.life-=1.25*k,!(u.life<=0)&&(p.globalAlpha=Math.max(0,u.life),p.fillStyle=u.color,p.beginPath(),p.arc(u.x,u.y,2.2,0,Math.PI*2),p.fill());p.restore(),b<h?requestAnimationFrame(g):(l.remove(),this.finishExplosiveReset(e))};requestAnimationFrame(g)}finishExplosiveReset(e){this.slots=[],this.brewing=!1,this.renderSlots(),this.applyHeatUi("low",!1),this.syncFlaskFromSlots(!1),this.panelEl.style.transition="opacity 260ms ease",this.panelEl.style.opacity="1",this.brewBtnEl.textContent=this.actionLabel,this.brewBtnEl.classList.remove("is-brewing"),this.refreshPreviewAndHeatSupport(),this.showBirthToast({symbol:"H",name:"\u5B9E\u9A8C\u53F0\u8FC7\u8F7D\u91CD\u7F6E",appliedHeat:"low",tone:"mint",color:"#3cc69e",accent:"#7be8c7"},`\u89E6\u53D1\u539F\u56E0\uFF1A${e} \xB7 \u5DF2\u5B89\u5168\u6E05\u7A7A\u914D\u65B9`)}};var Rt={code:"en",name:"English",nativeName:"English",direction:"ltr",builtin:!0,exact:{},patterns:[],pluginUi:{"brand.subtitle":"Global Analytics & Prism Engine \xB7 Updated {time}","topbar.theme":"Theme: {theme}","topbar.refresh":"Refresh","topbar.refreshing":"Refreshing...","tab.overview":"Global Overview","tab.monitor":"Live Workspace","tab.quota":"Models & Quota","tab.analytics":"Global Overview","tab.search":"Session Center","tab.hooks":"Diagnostics","tab.settings":"Preferences","settings.appearance.title":"Visual Themes & Motion","settings.appearance.theme":"Color Theme","settings.appearance.theme.desc":"5 curated optical themes persisted immediately across panels and host","settings.theme.obsidian":"Eclipse Obsidian","settings.theme.crystal":"Glacier Quartz","settings.theme.host":"Follow System","settings.i18n.title":"Language & Localization","settings.i18n.enabled":"Enable Global Localization","settings.i18n.enabled.desc":"Reversible live UI translation covering menus, popups & Settings options; turn off to restore original text immediately","settings.i18n.hostUi":"Translate Antigravity Main UI & Settings","settings.i18n.hostUi.desc":"Localize sidebar, system settings, dropdown options, menus & tooltips while never touching code or chat content","settings.i18n.pluginUi":"Sync Plugin Dashboard Language","settings.i18n.pluginUi.desc":"Apply the selected language to Agy Prism Suite tabs, controls and labels","settings.i18n.lang":"Display Language","settings.i18n.lang.desc":"Switch Simplified Chinese, Traditional Chinese, English, or custom extension language packs","settings.i18n.future":"Reserved Future Language Slots & Extension Pack Entry","settings.i18n.exportBtn":"Export Custom Locale Template","settings.layer1.title":"Core Monitoring & Data","settings.autoTitle.title":"Auto-Title Engine (Model / Effort / Custom Rules)","settings.fastSuite.title":"agy-fast Code Acceleration Suite","settings.layer2.title":"Desktop Experience & Prism Mascot"}};var eo={Account:"\u8D26\u53F7",Accounts:"\u8D26\u53F7\u7BA1\u7406",Accessibility:"\u65E0\u969C\u788D\u8BBF\u95EE","Advanced Settings":"\u9AD8\u7EA7\u8BBE\u7F6E",Application:"\u5E94\u7528\u7A0B\u5E8F","Announcements and tips":"\u516C\u544A\u4E0E\u4F7F\u7528\u63D0\u793A","App version":"\u5E94\u7528\u7248\u672C","App update required":"\u9700\u8981\u66F4\u65B0\u5E94\u7528","Automatic check for updates":"\u81EA\u52A8\u68C0\u67E5\u66F4\u65B0","Check for Updates":"\u68C0\u67E5\u66F4\u65B0","Update Available":"\u53D1\u73B0\u65B0\u7248\u672C",Updating:"\u6B63\u5728\u66F4\u65B0",Chat:"\u5BF9\u8BDD","Chat Layout":"\u5BF9\u8BDD\u5E03\u5C40","Interface Layout":"\u754C\u9762\u5E03\u5C40",Display:"\u663E\u793A","Input Box":"\u8F93\u5165\u6846",Browser:"\u6D4F\u89C8\u5668","Built-in Browser":"\u5185\u7F6E\u6D4F\u89C8\u5668","Browser Subagent":"\u6D4F\u89C8\u5668\u5B50\u4EE3\u7406","Browser Use":"\u6D4F\u89C8\u5668\u4F7F\u7528","Browser actions":"\u6D4F\u89C8\u5668\u64CD\u4F5C","Browser actuation rules":"\u6D4F\u89C8\u5668\u81EA\u52A8\u5316\u89C4\u5219","Browser Actuation Permissions":"\u6D4F\u89C8\u5668\u64CD\u4F5C\u6743\u9650","Browser downloads":"\u6D4F\u89C8\u5668\u4E0B\u8F7D","Browser JavaScript execution policy":"\u6D4F\u89C8\u5668 JavaScript \u6267\u884C\u7B56\u7565","Browsing data":"\u6D4F\u89C8\u6570\u636E","Browsing history":"\u6D4F\u89C8\u5386\u53F2","Clear Browsing Data?":"\u6E05\u9664\u6D4F\u89C8\u6570\u636E\uFF1F","Cookies and site data":"Cookie \u4E0E\u7AD9\u70B9\u6570\u636E","Cookies by Site":"\u6309\u7AD9\u70B9\u7BA1\u7406 Cookie","Download location":"\u4E0B\u8F7D\u4FDD\u5B58\u4F4D\u7F6E",Downloads:"\u4E0B\u8F7D","Embedded web preview":"\u5185\u5D4C\u7F51\u9875\u9884\u89C8","Enable browser agent":"\u542F\u7528\u6D4F\u89C8\u5668\u4EE3\u7406","Open links in":"\u94FE\u63A5\u9ED8\u8BA4\u6253\u5F00\u65B9\u5F0F","Open in Built-in Browser":"\u5728\u5185\u7F6E\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in External Browser":"\u5728\u5916\u90E8\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in external browser":"\u5728\u5916\u90E8\u6D4F\u89C8\u5668\u4E2D\u6253\u5F00","Open in New Tab":"\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00","Open in new tab":"\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00","Open in New Window":"\u5728\u65B0\u7A97\u53E3\u6253\u5F00","Open in Side Panel":"\u5728\u4FA7\u8FB9\u9762\u677F\u6253\u5F00","Open in side pane":"\u5728\u4FA7\u8FB9\u680F\u6253\u5F00","Open in Tab":"\u5728\u6807\u7B7E\u9875\u6253\u5F00","Open in tab":"\u5728\u6807\u7B7E\u9875\u6253\u5F00","Open in full conversation":"\u5728\u5B8C\u6574\u5BF9\u8BDD\u4E2D\u6253\u5F00","Open side-by-side view":"\u6253\u5F00\u5E76\u6392\u5206\u5C4F\u89C6\u56FE","Open on phone":"\u5728\u624B\u673A\u4E0A\u6253\u5F00","Open on another device":"\u5728\u5176\u4ED6\u8BBE\u5907\u4E0A\u6253\u5F00","Open with":"\u6253\u5F00\u65B9\u5F0F","Open In":"\u6253\u5F00\u4F4D\u7F6E","External Browser":"\u5916\u90E8\u6D4F\u89C8\u5668","New Tab":"\u65B0\u6807\u7B7E\u9875","New Window":"\u65B0\u7A97\u53E3","Side Panel":"\u4FA7\u8FB9\u9762\u677F","Side Panel Preview":"\u4FA7\u8FB9\u680F\u9884\u89C8","Bottom Panel":"\u5E95\u90E8\u9762\u677F","Light Theme":"\u6D45\u8272\u4E3B\u9898","Dark Theme":"\u6DF1\u8272\u4E3B\u9898","System default":"\u8DDF\u968F\u7CFB\u7EDF\u9ED8\u8BA4","System default app":"\u7CFB\u7EDF\u9ED8\u8BA4\u5E94\u7528",Themes:"\u4E3B\u9898",Accent:"\u5F3A\u8C03\u8272",Contrast:"\u5BF9\u6BD4\u5EA6",Font:"\u5B57\u4F53","Font size":"\u5B57\u4F53\u5927\u5C0F","Font Size":"\u5B57\u4F53\u5927\u5C0F","Font Name":"\u5B57\u4F53\u540D\u79F0","Conversation width":"\u5BF9\u8BDD\u533A\u57DF\u5BBD\u5EA6","Markdown artifact width":"Markdown \u6587\u6863\u5BBD\u5EA6",Narrow:"\u7A84\u7248",Wide:"\u5BBD\u7248",Fill:"\u94FA\u6EE1\u5168\u5BBD",Verbose:"\u8BE6\u7EC6\u6A21\u5F0F","Fit Mode":"\u81EA\u9002\u5E94\u6A21\u5F0F","Custom context menus":"\u81EA\u5B9A\u4E49\u53F3\u952E\u83DC\u5355","Screen reader mode":"\u5C4F\u5E55\u9605\u8BFB\u5668\u6A21\u5F0F","Context and quota indicator":"\u4E0A\u4E0B\u6587\u4E0E\u914D\u989D\u6307\u793A\u5668","Keep in menu bar":"\u5E38\u9A7B\u9876\u90E8\u83DC\u5355\u680F","Prevent sleep":"\u8FD0\u884C\u65F6\u963B\u6B62\u7CFB\u7EDF\u4F11\u7720","Enable telemetry":"\u542F\u7528\u533F\u540D\u9065\u6D4B",Telemetry:"\u9065\u6D4B\u4E0E\u8BCA\u65AD","Telemetry is disabled in Settings":"\u5DF2\u5728\u8BBE\u7F6E\u4E2D\u5173\u95ED\u9065\u6D4B","Global Permissions":"\u5168\u5C40\u6743\u9650","Local Permissions":"\u672C\u5730\u6743\u9650",Permission:"\u6743\u9650","Permission Details":"\u6743\u9650\u8BE6\u60C5","Permission Settings":"\u6743\u9650\u8BBE\u7F6E","Permission decision":"\u6743\u9650\u51B3\u7B56","Permission preset":"\u6743\u9650\u9884\u8BBE","Permission Preset":"\u6743\u9650\u9884\u8BBE","Security preset":"\u5B89\u5168\u9884\u8BBE",Preset:"\u9884\u8BBE",Turbo:"\u6781\u901F\u6A21\u5F0F (Turbo)","Turbo mode":"\u6781\u901F\u6A21\u5F0F",Auto:"\u667A\u80FD\u81EA\u52A8","Auto (detected)":"\u81EA\u52A8\uFF08\u5DF2\u68C0\u6D4B\uFF09","Always Proceed":"\u59CB\u7EC8\u81EA\u52A8\u6267\u884C","Request Review":"\u6BCF\u6B21\u8BF7\u6C42\u5BA1\u6838","Proceed in Sandbox":"\u4EC5\u5728\u6C99\u76D2\u5185\u81EA\u52A8\u6267\u884C","Always Ask":"\u59CB\u7EC8\u8BE2\u95EE","Inherit Global":"\u7EE7\u627F\u5168\u5C40\u8BBE\u7F6E",Allow:"\u5141\u8BB8",Deny:"\u62D2\u7EDD",Block:"\u62E6\u622A",Disabled:"\u5DF2\u7981\u7528","Disabled by organization policy":"\u5DF2\u7531\u7EC4\u7EC7\u7B56\u7565\u7981\u7528","File Permissions":"\u6587\u4EF6\u6743\u9650","File access rules":"\u6587\u4EF6\u8BBF\u95EE\u89C4\u5219","File reads":"\u6587\u4EF6\u8BFB\u53D6","File writes":"\u6587\u4EF6\u5199\u5165","Read files":"\u8BFB\u53D6\u6587\u4EF6","Write files":"\u5199\u5165\u6587\u4EF6","Outside of folders file access policy":"\u5DE5\u4F5C\u533A\u5916\u6587\u4EF6\u8BBF\u95EE\u7B56\u7565","Network Permissions":"\u7F51\u7EDC\u6743\u9650","Network access rules":"\u7F51\u7EDC\u8BBF\u95EE\u89C4\u5219","Read URLs":"\u8BFB\u53D6\u7F51\u9875\u94FE\u63A5","Execute URLs":"\u6267\u884C\u7F51\u9875\u64CD\u4F5C","Tool Permissions":"\u5DE5\u5177\u6743\u9650","Tool permissions":"\u5DE5\u5177\u6743\u9650","Plugin permissions":"\u63D2\u4EF6\u6743\u9650","Terminal & Tooling Permissions":"\u7EC8\u7AEF\u4E0E\u5DE5\u5177\u6743\u9650","Terminal Commands":"\u7EC8\u7AEF\u547D\u4EE4","Terminal commands":"\u7EC8\u7AEF\u547D\u4EE4","Terminal command auto execution":"\u7EC8\u7AEF\u547D\u4EE4\u81EA\u52A8\u6267\u884C\u7B56\u7565","Terminal placement":"\u7EC8\u7AEF\u663E\u793A\u4F4D\u7F6E","Terminal window":"\u7EC8\u7AEF\u7A97\u53E3",Terminals:"\u7EC8\u7AEF\u5217\u8868","Standalone Terminals":"\u72EC\u7ACB\u7EC8\u7AEF","Enable sandbox mode":"\u542F\u7528\u5B89\u5168\u6C99\u76D2\u6A21\u5F0F","Enable terminal sandbox":"\u542F\u7528\u7EC8\u7AEF\u6C99\u76D2\u9694\u79BB","Commands Outside Sandbox":"\u6C99\u76D2\u5916\u547D\u4EE4","Commands outside sandbox":"\u6C99\u76D2\u5916\u547D\u4EE4","Unsandboxed commands":"\u975E\u6C99\u76D2\u547D\u4EE4","Command setup script":"\u547D\u4EE4\u524D\u7F6E\u521D\u59CB\u5316\u811A\u672C","GitHub Permissions":"GitHub \u6743\u9650","GitHub Policies":"GitHub \u8BBF\u95EE\u7B56\u7565","GitHub Personal Access Token":"GitHub \u4E2A\u4EBA\u8BBF\u95EE\u4EE4\u724C","GitHub Repositories":"GitHub \u4ED3\u5E93","GitHub: not signed in":"GitHub\uFF1A\u672A\u767B\u5F55","Connect GitHub":"\u8FDE\u63A5 GitHub","Organization Allowed Domains (Read-Only)":"\u7EC4\u7EC7\u5141\u8BB8\u57DF\u540D\uFF08\u53EA\u8BFB\uFF09","Access grants":"\u8BBF\u95EE\u6388\u6743","Admin escalation":"\u7BA1\u7406\u5458\u63D0\u6743","Enter to send":"\u6309 Enter \u952E\u53D1\u9001\u6D88\u606F","Send message":"\u53D1\u9001\u6D88\u606F\u5FEB\u6377\u952E","Send Now":"\u7ACB\u5373\u53D1\u9001","Send reply":"\u53D1\u9001\u56DE\u590D","Send Immediately":"\u7ACB\u5373\u6253\u65AD\u5E76\u53D1\u9001",Queue:"\u6392\u961F\u7B49\u5F85\u5F53\u524D\u8F6E\u6B21\u5B8C\u6210","Queued messages":"\u6392\u961F\u6D88\u606F\u7B56\u7565","Submit Prompt (Alternate to Enter)":"\u63D0\u4EA4\u6D88\u606F\uFF08\u66FF\u4EE3 Enter\uFF09","Message input":"\u6D88\u606F\u8F93\u5165\u6846","Ask anything, @ to mention, / for actions":"\u968F\u4FBF\u95EE\u70B9\u4EC0\u4E48\uFF0C@ \u63D0\u53CA\u6587\u4EF6\uFF0C/ \u89E6\u53D1\u5FEB\u6377\u6307\u4EE4","Typeahead menu":"\u5FEB\u6377\u8865\u5168\u83DC\u5355","Notification Preferences":"\u901A\u77E5\u504F\u597D\u8BBE\u7F6E","Enable Notifications":"\u542F\u7528\u901A\u77E5","Enable notifications for agent":"\u5F00\u542F\u667A\u80FD\u4F53\u7CFB\u7EDF\u901A\u77E5","Enable sounds for agent":"\u5F00\u542F\u667A\u80FD\u4F53\u63D0\u793A\u97F3",Sound:"\u58F0\u97F3",Volume:"\u97F3\u91CF",Voice:"\u8BED\u97F3","Voice engine":"\u8BED\u97F3\u5F15\u64CE","Voice dictation unavailable":"\u8BED\u97F3\u542C\u5199\u6682\u4E0D\u53EF\u7528",Microphone:"\u9EA6\u514B\u98CE","Mute Voice Mic":"\u9759\u97F3\u9EA6\u514B\u98CE","Mute Voice Speaker":"\u9759\u97F3\u8BED\u97F3\u64AD\u62A5","Start Voice Recording":"\u5F00\u59CB\u8BED\u97F3\u5F55\u5236","Stop Voice Recording":"\u505C\u6B62\u8BED\u97F3\u5F55\u5236","Toggle Voice Recording":"\u5207\u6362\u8BED\u97F3\u5F55\u5236","Save audio recordings":"\u4FDD\u5B58\u8BED\u97F3\u5F55\u97F3",Recordings:"\u5F55\u97F3\u8BB0\u5F55","Delete all recordings?":"\u5220\u9664\u5168\u90E8\u5F55\u97F3\u8BB0\u5F55\uFF1F","Model Credits":"\u6A21\u578B\u79EF\u5206","Model Quota":"\u6A21\u578B\u914D\u989D","Model quota reached":"\u5DF2\u8FBE\u6A21\u578B\u914D\u989D\u4E0A\u9650","Baseline model quota reached":"\u5DF2\u8FBE\u57FA\u7840\u6A21\u578B\u914D\u989D\u4E0A\u9650","Model selection":"\u6A21\u578B\u9009\u62E9","Select Model":"\u9009\u62E9\u6A21\u578B","Select another model":"\u9009\u62E9\u5176\u4ED6\u6A21\u578B","Select Model to Send Message":"\u9009\u62E9\u6A21\u578B\u53D1\u9001\u6D88\u606F","No Model Selected":"\u672A\u9009\u62E9\u6A21\u578B","No Models Available":"\u6682\u65E0\u53EF\u7528\u6A21\u578B","Error Loading Models":"\u52A0\u8F7D\u6A21\u578B\u5217\u8868\u5931\u8D25","Enable AI credit overages":"\u5141\u8BB8\u8D85\u51FA\u914D\u989D\u540E\u4F7F\u7528 AI \u79EF\u5206","Enable Overages":"\u542F\u7528\u8D85\u989D\u8BA1\u8D39","Insufficient AI Credits":"AI \u79EF\u5206\u4E0D\u8DB3","Purchase Credits":"\u8D2D\u4E70\u79EF\u5206","Pay As You Go":"\u6309\u91CF\u4ED8\u8D39",Subscription:"\u8BA2\u9605\u8BA1\u5212","See Plans":"\u67E5\u770B\u8BA2\u9605\u65B9\u6848","Plan upgrade required":"\u9700\u8981\u5347\u7EA7\u8BA2\u9605\u65B9\u6848","Refresh quota and credits data":"\u5237\u65B0\u914D\u989D\u4E0E\u79EF\u5206\u6570\u636E",Orchestrator:"\u4EFB\u52A1\u7F16\u6392\u5668","Orchestrator Model":"\u7F16\u6392\u4E3B\u6A21\u578B","Orchestrator Settings":"\u7F16\u6392\u5668\u8BBE\u7F6E","Executor Model":"\u6267\u884C\u5B50\u6A21\u578B","Coordinator settings":"\u534F\u8C03\u5668\u8BBE\u7F6E","Best of N":"\u591A\u8DEF\u4F18\u9009 (Best of N)","Best-of-N Started":"\u5DF2\u542F\u52A8\u591A\u8DEF\u4F18\u9009","Best-of-N Ended":"\u591A\u8DEF\u4F18\u9009\u5DF2\u7ED3\u675F","Use full Git clones for Best of N":"\u591A\u8DEF\u4F18\u9009\u4F7F\u7528\u5B8C\u6574 Git \u514B\u9686","Use full VCS clones for Best of N":"\u591A\u8DEF\u4F18\u9009\u4F7F\u7528\u5B8C\u6574\u7248\u672C\u5E93\u514B\u9686","Not signed in":"\u672A\u767B\u5F55","Sign in again":"\u91CD\u65B0\u767B\u5F55","Sign-in required":"\u9700\u8981\u767B\u5F55","Log back in":"\u91CD\u65B0\u767B\u5F55",Authenticate:"\u8EAB\u4EFD\u8BA4\u8BC1","Authentication expired":"\u767B\u5F55\u51ED\u636E\u5DF2\u8FC7\u671F","Set up authentication":"\u914D\u7F6E\u8EAB\u4EFD\u8BA4\u8BC1",Unauthenticated:"\u672A\u8BA4\u8BC1","Go to Accounts":"\u524D\u5F80\u8D26\u53F7\u8BBE\u7F6E","Continue with Google":"\u4F7F\u7528 Google \u8D26\u53F7\u7EE7\u7EED","Continue with Google Cloud":"\u4F7F\u7528 Google Cloud \u7EE7\u7EED",Nickname:"\u6635\u79F0",Email:"\u90AE\u7BB1",Owner:"\u6240\u6709\u8005",Members:"\u6210\u5458","User type":"\u7528\u6237\u7C7B\u578B","Marketing emails":"\u4EA7\u54C1\u8D44\u8BAF\u90AE\u4EF6","Keybinding Scheme":"\u5FEB\u6377\u952E\u65B9\u6848","VS Code Default":"VS Code \u9ED8\u8BA4\u65B9\u6848","Antigravity (AGY) Style":"Antigravity (AGY) \u98CE\u683C","Customize Shortcuts":"\u81EA\u5B9A\u4E49\u5FEB\u6377\u952E","Open Keyboard Shortcuts":"\u6253\u5F00\u952E\u76D8\u5FEB\u6377\u952E","Add Shortcut":"\u6DFB\u52A0\u5FEB\u6377\u952E","Edit Shortcut":"\u7F16\u8F91\u5FEB\u6377\u952E","Remove Shortcut":"\u79FB\u9664\u5FEB\u6377\u952E","Reset All to Defaults":"\u5168\u90E8\u91CD\u7F6E\u4E3A\u9ED8\u8BA4","Reset to Default":"\u6062\u590D\u9ED8\u8BA4",Workspaces:"\u5DE5\u4F5C\u533A\u5217\u8868",Worktree:"\u5DE5\u4F5C\u6811 (Worktree)","New Workspace":"\u65B0\u5EFA\u5DE5\u4F5C\u533A","New Worktree":"\u65B0\u5EFA\u5DE5\u4F5C\u6811","Previous Worktrees":"\u5386\u53F2\u5DE5\u4F5C\u6811","Archive Workspace":"\u5F52\u6863\u5DE5\u4F5C\u533A","Current workspace":"\u5F53\u524D\u5DE5\u4F5C\u533A","Default workspace VCS":"\u9ED8\u8BA4\u5DE5\u4F5C\u533A\u7248\u672C\u63A7\u5236","New conversation button":"\u65B0\u5EFA\u5BF9\u8BDD\u6309\u94AE\u884C\u4E3A","Run in your current workspace":"\u5728\u5F53\u524D\u5DE5\u4F5C\u533A\u4E2D\u8FD0\u884C","Run in a new worktree":"\u5728\u72EC\u7ACB\u65B0\u5DE5\u4F5C\u6811\u4E2D\u8FD0\u884C","Sync JJ worktrees to head":"\u542F\u52A8\u65F6\u540C\u6B65 JJ \u5DE5\u4F5C\u6811\u81F3\u6700\u65B0","Local Checkout":"\u672C\u5730\u68C0\u51FA","Clone from Remote":"\u4ECE\u8FDC\u7A0B\u514B\u9686","Clone from This Computer":"\u4ECE\u672C\u673A\u514B\u9686","This Computer":"\u672C\u673A\u7535\u8111","This computer":"\u672C\u673A\u7535\u8111","Switch to This Computer":"\u5207\u6362\u5230\u672C\u673A","Runs on this computer":"\u5728\u672C\u673A\u8FD0\u884C","Runs remotely":"\u5728\u4E91\u7AEF\u8FDC\u7A0B\u8FD0\u884C","Remote Control":"\u8FDC\u7A0B\u63A7\u5236","Enable Remote Control":"\u542F\u7528\u8FDC\u7A0B\u63A7\u5236","Remote Control Instances":"\u8FDC\u7A0B\u63A7\u5236\u5B9E\u4F8B","Remote Control link":"\u8FDC\u7A0B\u63A7\u5236\u94FE\u63A5","Remote Agents Data":"\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E","Delete all Remote Agents data":"\u5220\u9664\u5168\u90E8\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E","Delete All Remote Agents Data?":"\u786E\u8BA4\u5220\u9664\u5168\u90E8\u8FDC\u7A0B\u667A\u80FD\u4F53\u6570\u636E\uFF1F","Device name":"\u8BBE\u5907\u540D\u79F0","Enter device name...":"\u8F93\u5165\u8BBE\u5907\u540D\u79F0\u2026","Open in Remote Control":"\u5728\u8FDC\u7A0B\u63A7\u5236\u4E2D\u6253\u5F00","SSH Config":"SSH \u914D\u7F6E","SSH Host":"SSH \u4E3B\u673A",Environment:"\u8FD0\u884C\u73AF\u5883",Environments:"\u73AF\u5883\u7BA1\u7406","Host environment":"\u5BBF\u4E3B\u73AF\u5883","Operating system":"\u64CD\u4F5C\u7CFB\u7EDF","MCP Servers":"MCP \u670D\u52A1","MCP servers":"MCP \u670D\u52A1","MCP Tools":"MCP \u5DE5\u5177","MCP tools":"MCP \u5DE5\u5177","Add MCP Server":"\u6DFB\u52A0 MCP \u670D\u52A1","Add MCP Servers":"\u6DFB\u52A0 MCP \u670D\u52A1","Delete MCP Server":"\u5220\u9664 MCP \u670D\u52A1","Installed MCP Servers":"\u5DF2\u5B89\u88C5\u7684 MCP \u670D\u52A1","Refresh MCP servers":"\u5237\u65B0 MCP \u670D\u52A1","View MCP servers":"\u67E5\u770B MCP \u670D\u52A1","Search MCP servers by name":"\u6309\u540D\u79F0\u641C\u7D22 MCP \u670D\u52A1","Manage Hooks":"\u7BA1\u7406\u94A9\u5B50 (Hooks)","Manage hooks":"\u7BA1\u7406\u94A9\u5B50","Add Hook Card":"\u6DFB\u52A0\u94A9\u5B50\u5361\u7247","Delete Hook":"\u5220\u9664\u94A9\u5B50","Delete Handler":"\u5220\u9664\u5904\u7406\u5668","New hook name":"\u65B0\u94A9\u5B50\u540D\u79F0","Custom Agents":"\u81EA\u5B9A\u4E49\u667A\u80FD\u4F53","Default Customizations":"\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u9879","Include Jetski default customizations":"\u5305\u542B\u5185\u7F6E\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u6280\u80FD\u4E0E\u89C4\u5219","Customize Global Skills":"\u81EA\u5B9A\u4E49\u5168\u5C40\u6280\u80FD","Skills & Rules":"\u6280\u80FD\u4E0E\u89C4\u5219","Active Skills":"\u5DF2\u542F\u7528\u6280\u80FD","Browse rules":"\u6D4F\u89C8\u89C4\u5219","Browse MCP resources":"\u6D4F\u89C8 MCP \u8D44\u6E90","Delete Skill":"\u5220\u9664\u6280\u80FD",Marketplace:"\u6269\u5C55\u5E02\u573A","Browse the Marketplace":"\u6D4F\u89C8\u6269\u5C55\u5E02\u573A","Explore the plugin marketplace":"\u63A2\u7D22\u63D2\u4EF6\u5E02\u573A","Create a Plugin with the Agent":"\u8BA9\u667A\u80FD\u4F53\u521B\u5EFA\u63D2\u4EF6","Currently installed":"\u5F53\u524D\u5DF2\u5B89\u88C5",Installed:"\u5DF2\u5B89\u88C5","Installed separately":"\u5355\u72EC\u5B89\u88C5",Bundles:"\u7EC4\u5408\u5305","UI Plugins":"\u754C\u9762\u63D2\u4EF6","UI plugins":"\u754C\u9762\u63D2\u4EF6","More Plugins":"\u66F4\u591A\u63D2\u4EF6",Connectors:"\u8FDE\u63A5\u5668","Search connectors":"\u641C\u7D22\u8FDE\u63A5\u5668","Context Providers":"\u4E0A\u4E0B\u6587\u63D0\u4F9B\u5668","Loading installed plugins...":"\u6B63\u5728\u52A0\u8F7D\u5DF2\u5B89\u88C5\u63D2\u4EF6\u2026","Loading apps...":"\u6B63\u5728\u52A0\u8F7D\u5E94\u7528\u2026","Setup required":"\u9700\u8981\u5B8C\u6210\u914D\u7F6E","Plugin update required":"\u9700\u8981\u66F4\u65B0\u63D2\u4EF6",Labs:"\u5B9E\u9A8C\u5BA4\u529F\u80FD",Developer:"\u5F00\u53D1\u8005\u9009\u9879","Danger Zone":"\u5371\u9669\u64CD\u4F5C\u533A","Download Diagnostics":"\u4E0B\u8F7D\u8BCA\u65AD\u62A5\u544A","Print telemetry to the console":"\u5728\u63A7\u5236\u53F0\u6253\u5370\u9065\u6D4B\u65E5\u5FD7","Override feature environment":"\u8986\u76D6\u7279\u6027\u5F00\u5173\u73AF\u5883","Provide Feedback":"\u63D0\u4EA4\u53CD\u9988","Send feedback as":"\u53CD\u9988\u63D0\u4EA4\u8EAB\u4EFD","Attach Antigravity server logs":"\u9644\u5E26 Antigravity \u670D\u52A1\u65E5\u5FD7","New Project":"\u65B0\u5EFA\u9879\u76EE","Create Project":"\u521B\u5EFA\u9879\u76EE","Project Settings":"\u9879\u76EE\u8BBE\u7F6E","Project Name":"\u9879\u76EE\u540D\u79F0","Project options":"\u9879\u76EE\u9009\u9879","Open project settings":"\u6253\u5F00\u9879\u76EE\u8BBE\u7F6E","Archive project":"\u5F52\u6863\u9879\u76EE","Enter project name...":"\u8F93\u5165\u9879\u76EE\u540D\u79F0\u2026","New Group":"\u65B0\u5EFA\u5206\u7EC4","Group name":"\u5206\u7EC4\u540D\u79F0","Group By":"\u5206\u7EC4\u65B9\u5F0F","Sort By":"\u6392\u5E8F\u65B9\u5F0F","Sort Conversations":"\u6392\u5E8F\u5BF9\u8BDD","Custom Order":"\u81EA\u5B9A\u4E49\u6392\u5E8F","Manual Order":"\u624B\u52A8\u6392\u5E8F","Last Activity":"\u6309\u6700\u8FD1\u6D3B\u52A8","Last Updated":"\u6309\u6700\u540E\u66F4\u65B0","Last Prompt":"\u6309\u6700\u540E\u63D0\u95EE","Last 7 days":"\u6700\u8FD1 7 \u5929","Any time":"\u4E0D\u9650\u65F6\u95F4","Move to Group":"\u79FB\u81F3\u5206\u7EC4","Move to New Group":"\u79FB\u81F3\u65B0\u5206\u7EC4","Remove from Group":"\u79FB\u51FA\u5206\u7EC4","Rename Group":"\u91CD\u547D\u540D\u5206\u7EC4","Move Conversation Up":"\u4E0A\u79FB\u5BF9\u8BDD","Move Conversation Down":"\u4E0B\u79FB\u5BF9\u8BDD","Move Up":"\u4E0A\u79FB","Move Down":"\u4E0B\u79FB","Pin This Conversation":"\u7F6E\u9876\u6B64\u5BF9\u8BDD","Unpin This Conversation":"\u53D6\u6D88\u7F6E\u9876\u6B64\u5BF9\u8BDD","Pin / Unpin Conversation":"\u7F6E\u9876 / \u53D6\u6D88\u7F6E\u9876\u5BF9\u8BDD","Rename Conversation":"\u91CD\u547D\u540D\u5BF9\u8BDD","Rename This Conversation":"\u91CD\u547D\u540D\u6B64\u5BF9\u8BDD","Archive This Conversation":"\u5F52\u6863\u6B64\u5BF9\u8BDD","Delete Conversation":"\u5220\u9664\u5BF9\u8BDD","Conversation Archived":"\u5BF9\u8BDD\u5DF2\u5F52\u6863","Conversation Unarchived":"\u5BF9\u8BDD\u5DF2\u53D6\u6D88\u5F52\u6863","Conversation ID":"\u5BF9\u8BDD ID","Conversation Name":"\u5BF9\u8BDD\u540D\u79F0","Conversation name":"\u5BF9\u8BDD\u540D\u79F0","Conversation steps":"\u5BF9\u8BDD\u6B65\u9AA4","Copy Conversation ID":"\u590D\u5236\u5BF9\u8BDD ID","Copy Conversation Markdown":"\u590D\u5236\u5BF9\u8BDD\u4E3A Markdown","Conversation copied as Markdown to clipboard":"\u5DF2\u5C06\u5BF9\u8BDD\u590D\u5236\u4E3A Markdown","Mark All as Read":"\u5168\u90E8\u6807\u4E3A\u5DF2\u8BFB","Mark This Conversation as Read":"\u6807\u4E3A\u5DF2\u8BFB","Mark This Conversation as Unread":"\u6807\u4E3A\u672A\u8BFB",Unread:"\u672A\u8BFB",Inbox:"\u6536\u4EF6\u7BB1",Pinned:"\u5DF2\u7F6E\u9876","Pinned Actions":"\u7F6E\u9876\u64CD\u4F5C",Recent:"\u6700\u8FD1","Recent Files":"\u6700\u8FD1\u6587\u4EF6","Recent files":"\u6700\u8FD1\u6587\u4EF6",Fork:"\u521B\u5EFA\u5206\u652F\u5BF9\u8BDD","Fork conversation in this folder":"\u5728\u6B64\u76EE\u5F55\u5206\u53C9\u5BF9\u8BDD","Fork in New Workspace":"\u5728\u65B0\u5DE5\u4F5C\u533A\u4E2D\u5206\u53C9","Fork in Shared Workspace":"\u5728\u5171\u4EAB\u5DE5\u4F5C\u533A\u4E2D\u5206\u53C9","Side Question":"\u4FA7\u8FB9\u8FFD\u95EE","Side Questions":"\u4FA7\u8FB9\u8FFD\u95EE\u5217\u8868","New Side Question":"\u65B0\u5EFA\u4FA7\u8FB9\u8FFD\u95EE","Delete Side Question":"\u5220\u9664\u4FA7\u8FB9\u8FFD\u95EE","Side Question Selection":"\u9488\u5BF9\u9009\u4E2D\u5185\u5BB9\u8FFD\u95EE",Quote:"\u5F15\u7528","Quote Selection":"\u5F15\u7528\u9009\u4E2D\u5185\u5BB9","Add to Chat":"\u6DFB\u52A0\u5230\u5BF9\u8BDD","Add to Chat/Quote":"\u6DFB\u52A0\u5230\u5BF9\u8BDD / \u5F15\u7528","Add inline comment":"\u6DFB\u52A0\u884C\u5185\u6279\u6CE8","Add screenshot to conversation":"\u6DFB\u52A0\u622A\u56FE\u5230\u5BF9\u8BDD",Comment:"\u6279\u6CE8",Comments:"\u6279\u6CE8\u5217\u8868","Comment on Selection":"\u5BF9\u9009\u4E2D\u5185\u5BB9\u6279\u6CE8","Edit comment":"\u7F16\u8F91\u6279\u6CE8","Delete comment":"\u5220\u9664\u6279\u6CE8","Discard comment draft":"\u653E\u5F03\u6279\u6CE8\u8349\u7A3F","Resume comment draft":"\u7EE7\u7EED\u7F16\u8F91\u6279\u6CE8\u8349\u7A3F",Resolved:"\u5DF2\u89E3\u51B3","Copy Content":"\u590D\u5236\u5185\u5BB9","Copy Message":"\u590D\u5236\u6D88\u606F","Copy Path":"\u590D\u5236\u8DEF\u5F84","Copy File Path":"\u590D\u5236\u6587\u4EF6\u8DEF\u5F84","Copy File Name":"\u590D\u5236\u6587\u4EF6\u540D","Copy Link":"\u590D\u5236\u94FE\u63A5","Copy Link Address":"\u590D\u5236\u94FE\u63A5\u5730\u5740","Copy Image":"\u590D\u5236\u56FE\u7247","Copy Image Address":"\u590D\u5236\u56FE\u7247\u5730\u5740","Copy Config File Path":"\u590D\u5236\u914D\u7F6E\u6587\u4EF6\u8DEF\u5F84","Copy Trajectory ID":"\u590D\u5236\u8F68\u8FF9 ID","Copy command":"\u590D\u5236\u547D\u4EE4","Copy debug info":"\u590D\u5236\u8C03\u8BD5\u4FE1\u606F","Copy full URL to clipboard":"\u590D\u5236\u5B8C\u6574\u94FE\u63A5\u5230\u526A\u8D34\u677F",Cut:"\u526A\u5207",Paste:"\u7C98\u8D34","Select All":"\u5168\u9009",Undo:"\u64A4\u9500","Undo to Here":"\u64A4\u9500\u5230\u6B64\u5904","Confirm Undo":"\u786E\u8BA4\u64A4\u9500",Discard:"\u653E\u5F03","Discard unstaged changes":"\u653E\u5F03\u672A\u6682\u5B58\u66F4\u6539","Revert file changes":"\u8FD8\u539F\u6587\u4EF6\u66F4\u6539","Stage change":"\u6682\u5B58\u66F4\u6539","Unstage change":"\u53D6\u6D88\u6682\u5B58","Staged Changes":"\u5DF2\u6682\u5B58\u66F4\u6539","Include unstaged changes":"\u5305\u542B\u672A\u6682\u5B58\u66F4\u6539",Changes:"\u66F4\u6539","Files Changed":"\u5DF2\u53D8\u66F4\u6587\u4EF6","Modified Files":"\u5DF2\u4FEE\u6539\u6587\u4EF6",Branch:"\u5206\u652F","Branch Changes":"\u5206\u652F\u66F4\u6539",Commit:"\u63D0\u4EA4",Amend:"\u4FEE\u8865\u63D0\u4EA4",Push:"\u63A8\u9001","Pull Requests":"\u62C9\u53D6\u8BF7\u6C42 (PR)",Untracked:"\u672A\u8DDF\u8E2A","Untracked (Unstaged)":"\u672A\u8DDF\u8E2A\uFF08\u672A\u6682\u5B58\uFF09",Uncommitted:"\u672A\u63D0\u4EA4",Added:"\u5DF2\u65B0\u589E","Added (Staged)":"\u5DF2\u65B0\u589E\uFF08\u5DF2\u6682\u5B58\uFF09",Modified:"\u5DF2\u4FEE\u6539",Renamed:"\u5DF2\u91CD\u547D\u540D",Repo:"\u4ED3\u5E93",Repository:"\u4EE3\u7801\u4ED3\u5E93","Search branches":"\u641C\u7D22\u5206\u652F","Search Conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations...":"\u641C\u7D22\u5BF9\u8BDD\u2026","Search for conversations...":"\u641C\u7D22\u5386\u53F2\u5BF9\u8BDD\u2026","Search customizations...":"\u641C\u7D22\u81EA\u5B9A\u4E49\u9879\u2026","Search file contents...":"\u641C\u7D22\u6587\u4EF6\u5185\u5BB9\u2026","Search for commands...":"\u641C\u7D22\u547D\u4EE4\u2026","Search projects...":"\u641C\u7D22\u9879\u76EE\u2026","Search sites":"\u641C\u7D22\u7AD9\u70B9","Search sites...":"\u641C\u7D22\u7AD9\u70B9\u2026",Filter:"\u7B5B\u9009",Filters:"\u7B5B\u9009\u6761\u4EF6","Filter files...":"\u7B5B\u9009\u6587\u4EF6\u2026","Filter resources...":"\u7B5B\u9009\u8D44\u6E90\u2026","Filter rows...":"\u7B5B\u9009\u884C\u2026","Clear Search":"\u6E05\u7A7A\u641C\u7D22",Find:"\u67E5\u627E","Find in Conversation":"\u5728\u5BF9\u8BDD\u4E2D\u67E5\u627E","Find in Pane":"\u5728\u9762\u677F\u4E2D\u67E5\u627E","Find References":"\u67E5\u627E\u5F15\u7528","Next match":"\u4E0B\u4E00\u4E2A\u5339\u914D","Previous match":"\u4E0A\u4E00\u4E2A\u5339\u914D","Command Palette":"\u547D\u4EE4\u9762\u677F","Open Command Palette":"\u6253\u5F00\u547D\u4EE4\u9762\u677F","Open Settings":"\u6253\u5F00\u8BBE\u7F6E","Open Preferences":"\u6253\u5F00\u504F\u597D\u8BBE\u7F6E","Open Search":"\u6253\u5F00\u641C\u7D22","Open File":"\u6253\u5F00\u6587\u4EF6","Open File Search":"\u6253\u5F00\u6587\u4EF6\u641C\u7D22","Open Folder":"\u6253\u5F00\u6587\u4EF6\u5939","Open Folder (Interactive)":"\u6253\u5F00\u6587\u4EF6\u5939\uFF08\u4EA4\u4E92\u6A21\u5F0F\uFF09","Open Conversation Picker":"\u6253\u5F00\u5BF9\u8BDD\u9009\u62E9\u5668","Open Workspace Selector":"\u6253\u5F00\u5DE5\u4F5C\u533A\u9009\u62E9\u5668","Show in folder":"\u5728\u6587\u4EF6\u5939\u4E2D\u663E\u793A","Show Details":"\u663E\u793A\u8BE6\u60C5","Collapse All Folders":"\u6298\u53E0\u6240\u6709\u6587\u4EF6\u5939","Expand All Folders":"\u5C55\u5F00\u6240\u6709\u6587\u4EF6\u5939","Close Tab":"\u5173\u95ED\u6807\u7B7E\u9875","Close Other Tabs":"\u5173\u95ED\u5176\u4ED6\u6807\u7B7E\u9875","Close Tabs to the Left":"\u5173\u95ED\u5DE6\u4FA7\u6807\u7B7E\u9875","Close Tabs to the Right":"\u5173\u95ED\u53F3\u4FA7\u6807\u7B7E\u9875","Reopen Closed Tab":"\u91CD\u65B0\u6253\u5F00\u5DF2\u5173\u95ED\u6807\u7B7E\u9875","Close (Esc)":"\u5173\u95ED (Esc)",Split:"\u5206\u5C4F","Split Right":"\u5411\u53F3\u5206\u5C4F","Split Down":"\u5411\u4E0B\u5206\u5C4F","Split Terminal":"\u62C6\u5206\u7EC8\u7AEF","Split Conversation Horizontally":"\u6C34\u5E73\u62C6\u5206\u5BF9\u8BDD","Split Conversation Vertically":"\u5782\u76F4\u62C6\u5206\u5BF9\u8BDD","Equalize Split Panes":"\u5747\u5206\u5206\u5C4F\u5BBD\u5EA6","Remove from Split":"\u79FB\u51FA\u5206\u5C4F","New Terminal Tab":"\u65B0\u5EFA\u7EC8\u7AEF\u6807\u7B7E\u9875","Kill Terminal":"\u7EC8\u6B62\u7EC8\u7AEF","Toggle Sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle Side Panel":"\u5207\u6362\u53F3\u4FA7\u9762\u677F","Toggle Maximize Side Panel":"\u6700\u5927\u5316 / \u8FD8\u539F\u4FA7\u8FB9\u9762\u677F","Toggle Overview Panel":"\u5207\u6362\u6982\u89C8\u9762\u677F","Toggle Terminal":"\u5207\u6362\u7EC8\u7AEF","Toggle Word Wrap":"\u5207\u6362\u81EA\u52A8\u6362\u884C","Toggle Between Light/Dark Themes":"\u5207\u6362\u6D45\u8272 / \u6DF1\u8272\u4E3B\u9898","Toggle Model Selector":"\u5207\u6362\u6A21\u578B\u9009\u62E9\u5668","Toggle Project Selector":"\u5207\u6362\u9879\u76EE\u9009\u62E9\u5668","Toggle Environment Selector":"\u5207\u6362\u73AF\u5883\u9009\u62E9\u5668",Zoom:"\u7F29\u653E","Zoom In":"\u653E\u5927","Zoom Out":"\u7F29\u5C0F","Zoom in (+)":"\u653E\u5927 (+)","Zoom out (-)":"\u7F29\u5C0F (-)","Reset Zoom":"\u91CD\u7F6E\u7F29\u653E","Reset zoom (0)":"\u91CD\u7F6E\u7F29\u653E (0)",Maximize:"\u6700\u5927\u5316",Minimize:"\u6700\u5C0F\u5316","Keep Open":"\u4FDD\u6301\u6253\u5F00","Accept Step":"\u63A5\u53D7\u6B64\u6B65\u9AA4","Reject Step":"\u62D2\u7EDD\u6B64\u6B65\u9AA4",Accept:"\u63A5\u53D7","Proceed with Plan":"\u6309\u8BA1\u5212\u7EE7\u7EED\u6267\u884C","Cancel Generation":"\u53D6\u6D88\u751F\u6210","Cancel Sending Message":"\u53D6\u6D88\u53D1\u9001\u6D88\u606F","Cancel Task":"\u53D6\u6D88\u4EFB\u52A1","Cancel All Tasks":"\u53D6\u6D88\u5168\u90E8\u4EFB\u52A1","Interrupt Agent":"\u4E2D\u65AD\u667A\u80FD\u4F53","Stop Subagent":"\u505C\u6B62\u5B50\u4EE3\u7406","Stop subagent":"\u505C\u6B62\u5B50\u4EE3\u7406","Stop All Subagents":"\u505C\u6B62\u6240\u6709\u5B50\u4EE3\u7406","Stop this agent":"\u505C\u6B62\u6B64\u667A\u80FD\u4F53","Stop Editing":"\u505C\u6B62\u7F16\u8F91","Subagent ended":"\u5B50\u4EE3\u7406\u5DF2\u7ED3\u675F","Loading subagent...":"\u6B63\u5728\u52A0\u8F7D\u5B50\u4EE3\u7406\u2026",Compacting:"\u6B63\u5728\u538B\u7F29\u4E0A\u4E0B\u6587","Agent Edits":"\u667A\u80FD\u4F53\u7F16\u8F91","Agent terminated due to error":"\u667A\u80FD\u4F53\u56E0\u9519\u8BEF\u7EC8\u6B62","Main Agent":"\u4E3B\u667A\u80FD\u4F53","Good Response":"\u56DE\u590D\u6709\u5E2E\u52A9","Bad Response":"\u56DE\u590D\u4E0D\u6EE1\u610F","Action required":"\u9700\u8981\u4F60\u7684\u64CD\u4F5C","Needs Input":"\u7B49\u5F85\u8F93\u5165","Needs attention":"\u9700\u8981\u5173\u6CE8","Verification required":"\u9700\u8981\u9A8C\u8BC1","Complete verification":"\u5B8C\u6210\u9A8C\u8BC1",Ready:"\u5C31\u7EEA",Idle:"\u7A7A\u95F2",Working:"\u5904\u7406\u4E2D",Starting:"\u6B63\u5728\u542F\u52A8",Stalled:"\u5DF2\u505C\u6EDE",Stopped:"\u5DF2\u505C\u6B62",Online:"\u5728\u7EBF",Offline:"\u79BB\u7EBF",Active:"\u6D3B\u8DC3",Pending:"\u7B49\u5F85\u4E2D",Sent:"\u5DF2\u53D1\u9001",Failed:"\u5931\u8D25",Dismiss:"\u5FFD\u7565",Dismissed:"\u5DF2\u5FFD\u7565","Got it":"\u77E5\u9053\u4E86","Learn more":"\u4E86\u89E3\u66F4\u591A","Try again":"\u91CD\u8BD5",Reload:"\u91CD\u65B0\u52A0\u8F7D",Restore:"\u6062\u590D",Connect:"\u8FDE\u63A5",Disconnect:"\u65AD\u5F00\u8FDE\u63A5",Details:"\u8BE6\u60C5",More:"\u66F4\u591A","More actions":"\u66F4\u591A\u64CD\u4F5C",Actions:"\u64CD\u4F5C",Options:"\u9009\u9879",Navigation:"\u5BFC\u822A",View:"\u89C6\u56FE",Output:"\u8F93\u51FA",Logs:"\u65E5\u5FD7",Status:"\u72B6\u6001",Time:"\u65F6\u95F4","Time Zone":"\u65F6\u533A",Schedule:"\u5B9A\u65F6\u8BA1\u5212","Change schedule":"\u4FEE\u6539\u8BA1\u5212","On a schedule":"\u6309\u5B9A\u65F6\u8BA1\u5212","When something happens":"\u5F53\u4E8B\u4EF6\u53D1\u751F\u65F6","Every hour":"\u6BCF\u5C0F\u65F6","Every day":"\u6BCF\u5929","Every weekday":"\u6BCF\u4E2A\u5DE5\u4F5C\u65E5","Every week":"\u6BCF\u5468","Day of the week":"\u661F\u671F\u51E0","Day of the month":"\u6BCF\u6708\u51E0\u53F7","How often":"\u6267\u884C\u9891\u7387","Repeat unit":"\u91CD\u590D\u5355\u4F4D","Number of hours":"\u95F4\u9694\u5C0F\u65F6\u6570","New automation":"\u65B0\u5EFA\u81EA\u52A8\u5316","Capture Screenshot":"\u622A\u53D6\u5C4F\u5E55","Capture Console Logs":"\u6355\u83B7\u63A7\u5236\u53F0\u65E5\u5FD7","Download File":"\u4E0B\u8F7D\u6587\u4EF6","Download PDF":"\u4E0B\u8F7D PDF","Export as PDF":"\u5BFC\u51FA\u4E3A PDF","Upload Files":"\u4E0A\u4F20\u6587\u4EF6",Uploads:"\u4E0A\u4F20\u6587\u4EF6","No uploads":"\u6682\u65E0\u4E0A\u4F20",Documents:"\u6587\u6863","No documents":"\u6682\u65E0\u6587\u6863",Links:"\u94FE\u63A5","No links":"\u6682\u65E0\u94FE\u63A5",Artifacts:"\u4EA7\u7269\u6587\u6863",Artifact:"\u4EA7\u7269","Token Usage":"Token \u7528\u91CF",Usage:"\u7528\u91CF",Generations:"\u751F\u6210\u6B21\u6570",Task:"\u4EFB\u52A1",Goals:"\u76EE\u6807",Plan:"\u8BA1\u5212",Preview:"\u9884\u89C8",Share:"\u5206\u4EAB","Opens the New Conversation screen for this project":"\u4E3A\u6B64\u9879\u76EE\u6253\u5F00\u65B0\u5EFA\u5BF9\u8BDD\u754C\u9762","Edits the conversation title":"\u7F16\u8F91\u5F53\u524D\u5BF9\u8BDD\u6807\u9898","Configure the agent's visual theme and display preferences.":"\u914D\u7F6E\u667A\u80FD\u4F53\u7684\u89C6\u89C9\u4E3B\u9898\u4E0E\u754C\u9762\u663E\u793A\u504F\u597D\u3002","Configure agent execution, queued message delivery, and permissions.":"\u914D\u7F6E\u667A\u80FD\u4F53\u6267\u884C\u7B56\u7565\u3001\u6392\u961F\u6D88\u606F\u53D1\u9001\u65B9\u5F0F\u4E0E\u64CD\u4F5C\u6743\u9650\u3002","Configure built-in browser, link opening, and browser subagent preferences.":"\u914D\u7F6E\u5185\u7F6E\u6D4F\u89C8\u5668\u3001\u9ED8\u8BA4\u94FE\u63A5\u6253\u5F00\u65B9\u5F0F\u4E0E\u6D4F\u89C8\u5668\u5B50\u4EE3\u7406\u504F\u597D\u3002","Configure external tools via Model Context Protocol.":"\u901A\u8FC7\u6A21\u578B\u4E0A\u4E0B\u6587\u534F\u8BAE (MCP) \u914D\u7F6E\u5916\u90E8\u5DE5\u5177\u670D\u52A1\u3002","Configure hooks that run on agent lifecycle events.":"\u914D\u7F6E\u5728\u667A\u80FD\u4F53\u751F\u547D\u5468\u671F\u4E8B\u4EF6\u89E6\u53D1\u65F6\u8FD0\u884C\u7684\u94A9\u5B50\u811A\u672C\u3002","Configure workspace-specific permissions, resources, and customizations.":"\u914D\u7F6E\u5F53\u524D\u5DE5\u4F5C\u533A\u4E13\u5C5E\u6743\u9650\u3001\u8D44\u6E90\u4E0E\u81EA\u5B9A\u4E49\u8BBE\u7F6E\u3002","Configure the default width of markdown artifacts.":"\u8BBE\u7F6E Markdown \u4EA7\u7269\u6587\u6863\u7684\u9ED8\u8BA4\u9605\u8BFB\u5BBD\u5EA6\u3002","Configure the maximum width of the conversation panel.":"\u8BBE\u7F6E\u5BF9\u8BDD\u4E3B\u9762\u677F\u7684\u6700\u5927\u5185\u5BB9\u5BBD\u5EA6\u3002","Configure when follow-up messages are sent.":"\u914D\u7F6E\u5728\u667A\u80FD\u4F53\u8FD0\u884C\u671F\u95F4\u8FFD\u52A0\u53D1\u9001\u540E\u7EED\u6D88\u606F\u7684\u5904\u7406\u65B9\u5F0F\u3002","Configures how the agent tries to access files outside of its working folders.":"\u914D\u7F6E\u667A\u80FD\u4F53\u8BBF\u95EE\u5F53\u524D\u5DE5\u4F5C\u76EE\u5F55\u4E4B\u5916\u6587\u4EF6\u65F6\u7684\u6743\u9650\u7B56\u7565\u3002","Controls permissions for remote conversations.":"\u63A7\u5236\u4E91\u7AEF\u8FDC\u7A0B\u5BF9\u8BDD\u7684\u64CD\u4F5C\u6743\u9650\u3002","Controls the actions the agent can take.":"\u63A7\u5236\u667A\u80FD\u4F53\u53EF\u4EE5\u81EA\u4E3B\u6267\u884C\u7684\u64CD\u4F5C\u8303\u56F4\u3002","Controls whether terminal commands require your approval before running.":"\u63A7\u5236\u7EC8\u7AEF\u547D\u4EE4\u5728\u6267\u884C\u524D\u662F\u5426\u9700\u8981\u4F60\u7684\u624B\u52A8\u786E\u8BA4\u3002","Controls whether the agent can run custom JavaScript to automate complex browser actions.":"\u63A7\u5236\u667A\u80FD\u4F53\u662F\u5426\u53EF\u5728\u6D4F\u89C8\u5668\u4E2D\u6267\u884C\u81EA\u5B9A\u4E49 JavaScript \u4EE5\u81EA\u52A8\u5316\u590D\u6742\u64CD\u4F5C\u3002","Choose where links open by default when clicked.":"\u9009\u62E9\u70B9\u51FB\u94FE\u63A5\u65F6\u7684\u9ED8\u8BA4\u6253\u5F00\u4F4D\u7F6E\u3002","Choose where terminal sessions appear.":"\u9009\u62E9\u7EC8\u7AEF\u9762\u677F\u7684\u9ED8\u8BA4\u505C\u9760\u663E\u793A\u4F4D\u7F6E\u3002","Choose which key sends a message in the chat composer.":"\u9009\u62E9\u5728\u5BF9\u8BDD\u8F93\u5165\u6846\u4E2D\u7528\u4E8E\u53D1\u9001\u6D88\u606F\u7684\u6309\u952E\u3002","Choose how much detail is shown during a conversation.":"\u9009\u62E9\u5BF9\u8BDD\u8FC7\u7A0B\u4E2D\u5C55\u793A\u7684\u8BE6\u7EC6\u4FE1\u606F\u7A0B\u5EA6\u3002","Choose between non-colliding VS Code defaults or standalone Antigravity chords.":"\u5728\u65E0\u51B2\u7A81\u7684 VS Code \u9ED8\u8BA4\u5FEB\u6377\u952E\u6216\u72EC\u7ACB Antigravity \u7EC4\u5408\u952E\u4E4B\u95F4\u9009\u62E9\u3002","Clear history, cookies and site data from the built-in browser, or manage cookies for each site.":"\u6E05\u9664\u5185\u7F6E\u6D4F\u89C8\u5668\u7684\u5386\u53F2\u8BB0\u5F55\u3001Cookie \u4E0E\u7AD9\u70B9\u6570\u636E\uFF0C\u6216\u6309\u7AD9\u70B9\u5355\u72EC\u7BA1\u7406\u3002","Manage your plan, credentials, and general preferences.":"\u7BA1\u7406\u4F60\u7684\u8BA2\u9605\u8BA1\u5212\u3001\u8D26\u53F7\u51ED\u636E\u4E0E\u901A\u7528\u504F\u597D\u8BBE\u7F6E\u3002","Manage your model quota and credits.":"\u7BA1\u7406\u4F60\u7684\u6A21\u578B\u914D\u989D\u4E0E AI \u79EF\u5206\u4F59\u989D\u3002","Manage your notification preferences.":"\u7BA1\u7406\u684C\u9762\u901A\u77E5\u4E0E\u63D0\u793A\u97F3\u504F\u597D\u8BBE\u7F6E\u3002","Manage your keybinding scheme and customize shortcuts in VS Code.":"\u7BA1\u7406\u5FEB\u6377\u952E\u65B9\u6848\u5E76\u5728 VS Code \u4E2D\u81EA\u5B9A\u4E49\u952E\u4F4D\u3002","Manage fine-grained permissions for GitHub.":"\u7BA1\u7406 GitHub \u7EC6\u7C92\u5EA6\u4ED3\u5E93\u4E0E\u64CD\u4F5C\u6743\u9650\u3002","Manage and delete your data anytime":"\u968F\u65F6\u7BA1\u7406\u548C\u5220\u9664\u4F60\u7684\u672C\u5730\u6216\u4E91\u7AEF\u6570\u636E","Keep the app accessible from the menu bar and running in the background when all windows are closed.":"\u5173\u95ED\u6240\u6709\u7A97\u53E3\u540E\u4ECD\u5E38\u9A7B\u83DC\u5355\u680F\u5E76\u5728\u540E\u53F0\u4FDD\u6301\u8FD0\u884C\u3002","Prevent the computer from sleeping while the app is running.":"\u5E94\u7528\u8FD0\u884C\u671F\u95F4\u963B\u6B62\u7535\u8111\u81EA\u52A8\u8FDB\u5165\u4F11\u7720\u72B6\u6001\u3002","Optimize the interface and terminal output for screen readers.":"\u9488\u5BF9\u5C4F\u5E55\u9605\u8BFB\u5668\u4F18\u5316\u754C\u9762\u5143\u7D20\u4E0E\u7EC8\u7AEF\u8F93\u51FA\u3002","Replace the default browser right-click menu with quick actions.":"\u4F7F\u7528\u5FEB\u6377\u64CD\u4F5C\u83DC\u5355\u66FF\u4EE3\u9ED8\u8BA4\u6D4F\u89C8\u5668\u53F3\u952E\u83DC\u5355\u3002","Restricts agent tools to a secure, isolated local sandbox.":"\u5C06\u667A\u80FD\u4F53\u5DE5\u5177\u9650\u5236\u5728\u5B89\u5168\u9694\u79BB\u7684\u672C\u5730\u6C99\u76D2\u5185\u8FD0\u884C\u3002","Run terminal commands with sandbox restrictions.":"\u5728\u6C99\u76D2\u9694\u79BB\u9650\u5236\u4E0B\u8FD0\u884C\u7EC8\u7AEF\u547D\u4EE4\u3002","Send messages with the keyboard's Enter key instead of starting a new line.":"\u6309\u4E0B Enter \u952E\u76F4\u63A5\u53D1\u9001\u6D88\u606F\uFF0C\u800C\u4E0D\u662F\u6362\u884C\u3002","Press Enter to send, Shift+Enter for a new line.":"\u6309 Enter \u53D1\u9001\uFF0C\u6309 Shift+Enter \u6362\u884C\u3002","Enter always submits. This adds a second shortcut.":"Enter \u59CB\u7EC8\u53D1\u9001\uFF0C\u6B64\u9879\u53EF\u989D\u5916\u914D\u7F6E\u7B2C\u4E8C\u4E2A\u53D1\u9001\u5FEB\u6377\u952E\u3002","Interrupt the agent and send immediately.":"\u7ACB\u5373\u4E2D\u65AD\u667A\u80FD\u4F53\u5F53\u524D\u8F6E\u6B21\u5E76\u53D1\u9001\u65B0\u6D88\u606F\u3002","Queue until after the current turn.":"\u5C06\u6D88\u606F\u52A0\u5165\u961F\u5217\uFF0C\u7B49\u5F85\u5F53\u524D\u8F6E\u6B21\u7ED3\u675F\u540E\u81EA\u52A8\u53D1\u9001\u3002","Ask before sensitive operations.":"\u6267\u884C\u654F\u611F\u64CD\u4F5C\u524D\u5148\u8BE2\u95EE\u786E\u8BA4\u3002","Automatically decide if commands run.":"\u667A\u80FD\u5224\u65AD\u547D\u4EE4\u98CE\u9669\u5E76\u81EA\u52A8\u51B3\u5B9A\u662F\u5426\u76F4\u63A5\u6267\u884C\u3002","Every command requires approval.":"\u6BCF\u6761\u547D\u4EE4\u6267\u884C\u524D\u90FD\u5FC5\u987B\u7ECF\u8FC7\u4F60\u7684\u624B\u52A8\u6279\u51C6\u3002","Run all commands without restrictions.":"\u65E0\u9650\u5236\u81EA\u52A8\u6267\u884C\u5168\u90E8\u547D\u4EE4\u3002","Block all browser JavaScript execution.":"\u963B\u6B62\u6240\u6709\u6D4F\u89C8\u5668 JavaScript \u811A\u672C\u6267\u884C\u3002","Prompt for approval before running browser scripts.":"\u8FD0\u884C\u6D4F\u89C8\u5668\u811A\u672C\u524D\u5F39\u7A97\u8BF7\u6C42\u786E\u8BA4\u3002","Allow full browser script execution without prompting.":"\u65E0\u9700\u786E\u8BA4\u76F4\u63A5\u5141\u8BB8\u6267\u884C\u6D4F\u89C8\u5668\u811A\u672C\u3002","Play a sound when your action is needed or the agent finishes.":"\u5F53\u9700\u8981\u4F60\u7684\u786E\u8BA4\u6216\u667A\u80FD\u4F53\u5B8C\u6210\u4EFB\u52A1\u65F6\u64AD\u653E\u63D0\u793A\u97F3\u3002","Show system notifications when your action is needed or the agent finishes.":"\u5F53\u9700\u8981\u4F60\u7684\u786E\u8BA4\u6216\u667A\u80FD\u4F53\u5B8C\u6210\u4EFB\u52A1\u65F6\u63A8\u9001\u7CFB\u7EDF\u901A\u77E5\u3002","Set the volume of agent sounds.":"\u8C03\u8282\u667A\u80FD\u4F53\u63D0\u793A\u97F3\u7684\u97F3\u91CF\u5927\u5C0F\u3002","Input device for voice mode and dictation.":"\u9009\u62E9\u8BED\u97F3\u6A21\u5F0F\u4E0E\u8BED\u97F3\u542C\u5199\u4F7F\u7528\u7684\u9EA6\u514B\u98CE\u8F93\u5165\u8BBE\u5907\u3002","A shell setup script run before every command the agent executes.":"\u667A\u80FD\u4F53\u6BCF\u6B21\u6267\u884C\u7EC8\u7AEF\u547D\u4EE4\u524D\u81EA\u52A8\u8FD0\u884C\u7684 Shell \u521D\u59CB\u5316\u811A\u672C\u3002","Allow/deny agent browser actuation access to specific URLs.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5BF9\u7279\u5B9A\u7F51\u5740\u6267\u884C\u6D4F\u89C8\u5668\u81EA\u52A8\u5316\u64CD\u4F5C\u3002","Allow/deny agent browser file downloads from specific sites.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u4ECE\u7279\u5B9A\u7F51\u7AD9\u4E0B\u8F7D\u6587\u4EF6\u3002","Allow/deny agent command execution outside the sandbox.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5728\u6C99\u76D2\u5916\u6267\u884C\u547D\u4EE4\u3002","Allow/deny agent read access to specific URLs or domains.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u8BFB\u53D6\u7279\u5B9A\u7F51\u5740\u6216\u57DF\u540D\u5185\u5BB9\u3002","Allow/deny agent read access to specific files or directories.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u8BFB\u53D6\u7279\u5B9A\u6587\u4EF6\u6216\u76EE\u5F55\u3002","Allow/deny agent write access to specific files or directories.":"\u5141\u8BB8\u6216\u7981\u6B62\u667A\u80FD\u4F53\u5199\u5165\u7279\u5B9A\u6587\u4EF6\u6216\u76EE\u5F55\u3002","Allow/deny specific terminal commands.":"\u5141\u8BB8\u6216\u7981\u6B62\u7279\u5B9A\u7684\u7EC8\u7AEF\u547D\u4EE4\u3002","Configure allowed and denied URLs for reading.":"\u914D\u7F6E\u5141\u8BB8\u548C\u7981\u6B62\u8BFB\u53D6\u7684\u7F51\u5740\u89C4\u5219\u3002","Configure allowed and denied paths for file reads and writes.":"\u914D\u7F6E\u5141\u8BB8\u548C\u7981\u6B62\u8BFB\u5199\u7684\u6587\u4EF6\u8DEF\u5F84\u89C4\u5219\u3002","Configure allowed commands outside the sandbox.":"\u914D\u7F6E\u5141\u8BB8\u5728\u6C99\u76D2\u5916\u8FD0\u884C\u7684\u547D\u4EE4\u89C4\u5219\u3002","Configure allowed terminal commands.":"\u914D\u7F6E\u5141\u8BB8\u81EA\u52A8\u8FD0\u884C\u7684\u7EC8\u7AEF\u547D\u4EE4\u5217\u8868\u3002","Configure GitHub access policies.":"\u914D\u7F6E GitHub \u4ED3\u5E93\u8BBF\u95EE\u6743\u9650\u7B56\u7565\u3002","Configure what the agent can do in local and remote conversations.":"\u914D\u7F6E\u667A\u80FD\u4F53\u5728\u672C\u5730\u4E0E\u8FDC\u7A0B\u5BF9\u8BDD\u4E2D\u53EF\u6267\u884C\u7684\u64CD\u4F5C\u6743\u9650\u3002","Configure global allowed and denied resource permissions.":"\u914D\u7F6E\u5168\u5C40\u5141\u8BB8\u548C\u7981\u6B62\u7684\u8D44\u6E90\u8BBF\u95EE\u6743\u9650\u3002","Which workspace the New Conversation button and keyboard shortcut start you in.":"\u8BBE\u7F6E\u70B9\u51FB\u65B0\u5EFA\u5BF9\u8BDD\u6309\u94AE\u6216\u5FEB\u6377\u952E\u65F6\u9ED8\u8BA4\u8FDB\u5165\u7684\u5DE5\u4F5C\u533A\u6A21\u5F0F\u3002","Include default customizations, such as default skills.":"\u5305\u542B\u5B98\u65B9\u9ED8\u8BA4\u7684\u81EA\u5B9A\u4E49\u9879\u4E0E\u5185\u7F6E\u6280\u80FD\u3002","When enabled, the agent will include default customizations, including default skills.":"\u542F\u7528\u540E\uFF0C\u667A\u80FD\u4F53\u5C06\u81EA\u52A8\u52A0\u8F7D\u5185\u7F6E\u9ED8\u8BA4\u81EA\u5B9A\u4E49\u9879\u4E0E\u9ED8\u8BA4\u6280\u80FD\u3002","Developer-only tools. These settings do not affect other users.":"\u4EC5\u4F9B\u5F00\u53D1\u8005\u8C03\u8BD5\u4F7F\u7528\u7684\u5DE5\u5177\uFF0C\u4E0D\u4F1A\u5F71\u54CD\u666E\u901A\u7528\u6237\u3002","Work with local agents from another device.":"\u901A\u8FC7\u5176\u4ED6\u8BBE\u5907\u8FDC\u7A0B\u534F\u4F5C\u63A7\u5236\u672C\u673A\u667A\u80FD\u4F53\u3002","Background tasks and terminals agents left running, across all conversations.":"\u8DE8\u5168\u90E8\u5BF9\u8BDD\u67E5\u770B\u667A\u80FD\u4F53\u4ECD\u5728\u540E\u53F0\u8FD0\u884C\u7684\u4EFB\u52A1\u4E0E\u7EC8\u7AEF\u3002","External tools the agent can call via Model Context Protocol.":"\u667A\u80FD\u4F53\u53EF\u901A\u8FC7 MCP \u534F\u8BAE\u8C03\u7528\u7684\u5916\u90E8\u5DE5\u5177\u670D\u52A1\u3002","Files modified by the agent in this conversation":"\u667A\u80FD\u4F53\u5728\u672C\u5BF9\u8BDD\u4E2D\u4FEE\u6539\u8FC7\u7684\u6587\u4EF6\u5217\u8868","Only stored on your machine.":"\u4EC5\u4FDD\u5B58\u5728\u4F60\u7684\u672C\u673A\u8BBE\u5907\u4E2D\u3002","Carries out the plan: searches, edits, builds, and tests. Pick a faster, cheaper model.":"\u8D1F\u8D23\u6267\u884C\u5177\u4F53\u8BA1\u5212\uFF08\u68C0\u7D22\u3001\u7F16\u8F91\u3001\u6784\u5EFA\u4E0E\u6D4B\u8BD5\uFF09\uFF0C\u5EFA\u8BAE\u9009\u62E9\u66F4\u5FEB\u3001\u6210\u672C\u66F4\u4F4E\u7684\u6A21\u578B\u3002","The conversation was compacted while generating this response.":"\u751F\u6210\u6B64\u56DE\u590D\u671F\u95F4\u5DF2\u81EA\u52A8\u538B\u7F29\u5BF9\u8BDD\u4E0A\u4E0B\u6587\u3002"},to={Account:"\u5E33\u865F",Accounts:"\u5E33\u865F\u7BA1\u7406",Accessibility:"\u7121\u969C\u7919\u5B58\u53D6","Advanced Settings":"\u9032\u968E\u8A2D\u5B9A",Application:"\u61C9\u7528\u7A0B\u5F0F","Announcements and tips":"\u516C\u544A\u8207\u4F7F\u7528\u63D0\u793A","App version":"\u61C9\u7528\u7248\u672C","App update required":"\u9700\u8981\u66F4\u65B0\u61C9\u7528","Automatic check for updates":"\u81EA\u52D5\u6AA2\u67E5\u66F4\u65B0","Check for Updates":"\u6AA2\u67E5\u66F4\u65B0","Update Available":"\u767C\u73FE\u65B0\u7248\u672C",Updating:"\u6B63\u5728\u66F4\u65B0",Chat:"\u5C0D\u8A71","Chat Layout":"\u5C0D\u8A71\u7248\u9762","Interface Layout":"\u4ECB\u9762\u7248\u9762",Display:"\u986F\u793A","Input Box":"\u8F38\u5165\u6846",Browser:"\u700F\u89BD\u5668","Built-in Browser":"\u5167\u5EFA\u700F\u89BD\u5668","Browser Subagent":"\u700F\u89BD\u5668\u5B50\u4EE3\u7406","Browser Use":"\u700F\u89BD\u5668\u4F7F\u7528","Browser actions":"\u700F\u89BD\u5668\u64CD\u4F5C","Browser actuation rules":"\u700F\u89BD\u5668\u81EA\u52D5\u5316\u898F\u5247","Browser Actuation Permissions":"\u700F\u89BD\u5668\u64CD\u4F5C\u6B0A\u9650","Browser downloads":"\u700F\u89BD\u5668\u4E0B\u8F09","Browser JavaScript execution policy":"\u700F\u89BD\u5668 JavaScript \u57F7\u884C\u539F\u5247","Browsing data":"\u700F\u89BD\u8CC7\u6599","Browsing history":"\u700F\u89BD\u7D00\u9304","Clear Browsing Data?":"\u6E05\u9664\u700F\u89BD\u8CC7\u6599\uFF1F","Cookies and site data":"Cookie \u8207\u7DB2\u7AD9\u8CC7\u6599","Cookies by Site":"\u4F9D\u7DB2\u7AD9\u7BA1\u7406 Cookie","Download location":"\u4E0B\u8F09\u5132\u5B58\u4F4D\u7F6E",Downloads:"\u4E0B\u8F09","Embedded web preview":"\u5167\u5D4C\u7DB2\u9801\u9810\u89BD","Enable browser agent":"\u555F\u7528\u700F\u89BD\u5668\u4EE3\u7406","Open links in":"\u9023\u7D50\u9810\u8A2D\u958B\u555F\u65B9\u5F0F","Open in Built-in Browser":"\u65BC\u5167\u5EFA\u700F\u89BD\u5668\u958B\u555F","Open in External Browser":"\u65BC\u5916\u90E8\u700F\u89BD\u5668\u958B\u555F","Open in external browser":"\u65BC\u5916\u90E8\u700F\u89BD\u5668\u958B\u555F","Open in New Tab":"\u65BC\u65B0\u5206\u9801\u958B\u555F","Open in new tab":"\u65BC\u65B0\u5206\u9801\u958B\u555F","Open in New Window":"\u65BC\u65B0\u8996\u7A97\u958B\u555F","Open in Side Panel":"\u65BC\u5074\u908A\u9762\u677F\u958B\u555F","Open in side pane":"\u65BC\u5074\u908A\u6B04\u958B\u555F","Open in Tab":"\u65BC\u5206\u9801\u958B\u555F","Open in tab":"\u65BC\u5206\u9801\u958B\u555F","Open in full conversation":"\u65BC\u5B8C\u6574\u5C0D\u8A71\u958B\u555F","Open side-by-side view":"\u958B\u555F\u4E26\u6392\u5206\u5272\u6AA2\u8996","Open on phone":"\u65BC\u624B\u6A5F\u958B\u555F","Open on another device":"\u65BC\u5176\u4ED6\u88DD\u7F6E\u958B\u555F","Open with":"\u958B\u555F\u65B9\u5F0F","Open In":"\u958B\u555F\u4F4D\u7F6E","External Browser":"\u5916\u90E8\u700F\u89BD\u5668","New Tab":"\u65B0\u5206\u9801","New Window":"\u65B0\u8996\u7A97","Side Panel":"\u5074\u908A\u9762\u677F","Side Panel Preview":"\u5074\u908A\u6B04\u9810\u89BD","Bottom Panel":"\u5E95\u90E8\u9762\u677F","Light Theme":"\u6DFA\u8272\u4E3B\u984C","Dark Theme":"\u6DF1\u8272\u4E3B\u984C","System default":"\u8DDF\u96A8\u7CFB\u7D71\u9810\u8A2D","System default app":"\u7CFB\u7D71\u9810\u8A2D\u61C9\u7528\u7A0B\u5F0F",Themes:"\u4F48\u666F\u4E3B\u984C",Accent:"\u5F37\u8ABF\u8272",Contrast:"\u5C0D\u6BD4\u5EA6",Font:"\u5B57\u578B","Font size":"\u5B57\u578B\u5927\u5C0F","Font Size":"\u5B57\u578B\u5927\u5C0F","Font Name":"\u5B57\u578B\u540D\u7A31","Conversation width":"\u5C0D\u8A71\u5340\u57DF\u5BEC\u5EA6","Markdown artifact width":"Markdown \u6587\u4EF6\u5BEC\u5EA6",Narrow:"\u7A84\u7248",Wide:"\u5BEC\u7248",Fill:"\u586B\u6EFF\u5168\u5BEC",Verbose:"\u8A73\u7D30\u6A21\u5F0F","Fit Mode":"\u81EA\u9069\u61C9\u6A21\u5F0F","Custom context menus":"\u81EA\u8A02\u53F3\u9375\u9078\u55AE","Screen reader mode":"\u87A2\u5E55\u95B1\u8B80\u5668\u6A21\u5F0F","Context and quota indicator":"\u4E0A\u4E0B\u6587\u8207\u914D\u984D\u6307\u793A\u5668","Keep in menu bar":"\u5E38\u99D0\u9802\u90E8\u9078\u55AE\u5217","Prevent sleep":"\u57F7\u884C\u6642\u963B\u6B62\u7CFB\u7D71\u4F11\u7720","Enable telemetry":"\u555F\u7528\u533F\u540D\u9059\u6E2C",Telemetry:"\u9059\u6E2C\u8207\u8A3A\u65B7","Telemetry is disabled in Settings":"\u5DF2\u5728\u8A2D\u5B9A\u4E2D\u95DC\u9589\u9059\u6E2C","Global Permissions":"\u5168\u57DF\u6B0A\u9650","Local Permissions":"\u672C\u6A5F\u6B0A\u9650",Permission:"\u6B0A\u9650","Permission Details":"\u6B0A\u9650\u8A73\u60C5","Permission Settings":"\u6B0A\u9650\u8A2D\u5B9A","Permission decision":"\u6B0A\u9650\u6C7A\u7B56","Permission preset":"\u6B0A\u9650\u9810\u8A2D","Permission Preset":"\u6B0A\u9650\u9810\u8A2D","Security preset":"\u5B89\u5168\u6027\u9810\u8A2D",Preset:"\u9810\u8A2D",Turbo:"\u6975\u901F\u6A21\u5F0F (Turbo)","Turbo mode":"\u6975\u901F\u6A21\u5F0F",Auto:"\u667A\u6167\u81EA\u52D5","Auto (detected)":"\u81EA\u52D5\uFF08\u5DF2\u5075\u6E2C\uFF09","Always Proceed":"\u59CB\u7D42\u81EA\u52D5\u57F7\u884C","Request Review":"\u6BCF\u6B21\u8ACB\u6C42\u5BE9\u6838","Proceed in Sandbox":"\u50C5\u65BC\u6C99\u76D2\u5167\u81EA\u52D5\u57F7\u884C","Always Ask":"\u59CB\u7D42\u8A62\u554F","Inherit Global":"\u7E7C\u627F\u5168\u57DF\u8A2D\u5B9A",Allow:"\u5141\u8A31",Deny:"\u62D2\u7D55",Block:"\u5C01\u9396",Disabled:"\u5DF2\u505C\u7528","Disabled by organization policy":"\u5DF2\u7531\u7D44\u7E54\u539F\u5247\u505C\u7528","File Permissions":"\u6A94\u6848\u6B0A\u9650","File access rules":"\u6A94\u6848\u5B58\u53D6\u898F\u5247","File reads":"\u6A94\u6848\u8B80\u53D6","File writes":"\u6A94\u6848\u5BEB\u5165","Read files":"\u8B80\u53D6\u6A94\u6848","Write files":"\u5BEB\u5165\u6A94\u6848","Outside of folders file access policy":"\u5DE5\u4F5C\u5340\u5916\u6A94\u6848\u5B58\u53D6\u539F\u5247","Network Permissions":"\u7DB2\u8DEF\u6B0A\u9650","Network access rules":"\u7DB2\u8DEF\u5B58\u53D6\u898F\u5247","Read URLs":"\u8B80\u53D6\u7DB2\u5740","Execute URLs":"\u57F7\u884C\u7DB2\u9801\u64CD\u4F5C","Tool Permissions":"\u5DE5\u5177\u6B0A\u9650","Tool permissions":"\u5DE5\u5177\u6B0A\u9650","Plugin permissions":"\u5916\u639B\u6B0A\u9650","Terminal & Tooling Permissions":"\u7D42\u7AEF\u6A5F\u8207\u5DE5\u5177\u6B0A\u9650","Terminal Commands":"\u7D42\u7AEF\u6A5F\u6307\u4EE4","Terminal commands":"\u7D42\u7AEF\u6A5F\u6307\u4EE4","Terminal command auto execution":"\u7D42\u7AEF\u6A5F\u6307\u4EE4\u81EA\u52D5\u57F7\u884C\u539F\u5247","Terminal placement":"\u7D42\u7AEF\u6A5F\u986F\u793A\u4F4D\u7F6E","Terminal window":"\u7D42\u7AEF\u6A5F\u8996\u7A97",Terminals:"\u7D42\u7AEF\u6A5F\u6E05\u55AE","Standalone Terminals":"\u7368\u7ACB\u7D42\u7AEF\u6A5F","Enable sandbox mode":"\u555F\u7528\u5B89\u5168\u6C99\u76D2\u6A21\u5F0F","Enable terminal sandbox":"\u555F\u7528\u7D42\u7AEF\u6A5F\u6C99\u76D2\u9694\u96E2","Commands Outside Sandbox":"\u6C99\u76D2\u5916\u6307\u4EE4","Commands outside sandbox":"\u6C99\u76D2\u5916\u6307\u4EE4","Unsandboxed commands":"\u975E\u6C99\u76D2\u6307\u4EE4","Command setup script":"\u6307\u4EE4\u524D\u7F6E\u521D\u59CB\u5316\u6307\u4EE4\u78BC","GitHub Permissions":"GitHub \u6B0A\u9650","GitHub Policies":"GitHub \u5B58\u53D6\u539F\u5247","GitHub Personal Access Token":"GitHub \u500B\u4EBA\u5B58\u53D6\u6B0A\u6756","GitHub Repositories":"GitHub \u5132\u5B58\u5EAB","GitHub: not signed in":"GitHub\uFF1A\u5C1A\u672A\u767B\u5165","Connect GitHub":"\u9023\u63A5 GitHub","Enter to send":"\u6309 Enter \u9375\u50B3\u9001\u8A0A\u606F","Send message":"\u50B3\u9001\u8A0A\u606F\u5FEB\u901F\u9375","Send Now":"\u7ACB\u5373\u50B3\u9001","Send reply":"\u50B3\u9001\u56DE\u8986","Send Immediately":"\u7ACB\u5373\u4E2D\u65B7\u4E26\u50B3\u9001",Queue:"\u6392\u968A\u7B49\u5F85\u76EE\u524D\u8F2A\u6B21\u5B8C\u6210","Queued messages":"\u6392\u968A\u8A0A\u606F\u539F\u5247","Submit Prompt (Alternate to Enter)":"\u63D0\u4EA4\u8A0A\u606F\uFF08\u66FF\u4EE3 Enter\uFF09","Message input":"\u8A0A\u606F\u8F38\u5165\u6846","Ask anything, @ to mention, / for actions":"\u96A8\u4FBF\u554F\u9EDE\u4EC0\u9EBC\uFF0C@ \u63D0\u53CA\u6A94\u6848\uFF0C/ \u89F8\u767C\u5FEB\u6377\u6307\u4EE4","Typeahead menu":"\u5FEB\u6377\u88DC\u5168\u9078\u55AE","Notification Preferences":"\u901A\u77E5\u504F\u597D\u8A2D\u5B9A","Enable Notifications":"\u555F\u7528\u901A\u77E5","Enable notifications for agent":"\u958B\u555F\u667A\u6167\u9AD4\u7CFB\u7D71\u901A\u77E5","Enable sounds for agent":"\u958B\u555F\u667A\u6167\u9AD4\u63D0\u793A\u97F3",Sound:"\u8072\u97F3",Volume:"\u97F3\u91CF",Voice:"\u8A9E\u97F3","Voice engine":"\u8A9E\u97F3\u5F15\u64CE",Microphone:"\u9EA5\u514B\u98A8","Model Credits":"\u6A21\u578B\u9EDE\u6578","Model Quota":"\u6A21\u578B\u914D\u984D","Model quota reached":"\u5DF2\u9054\u6A21\u578B\u914D\u984D\u4E0A\u9650","Model selection":"\u6A21\u578B\u9078\u64C7","Select Model":"\u9078\u64C7\u6A21\u578B","Enable AI credit overages":"\u5141\u8A31\u8D85\u984D\u5F8C\u4F7F\u7528 AI \u9EDE\u6578",Subscription:"\u8A02\u95B1\u65B9\u6848","See Plans":"\u6AA2\u8996\u8A02\u95B1\u65B9\u6848",Orchestrator:"\u4EFB\u52D9\u7DE8\u6392\u5668","Orchestrator Model":"\u7DE8\u6392\u4E3B\u6A21\u578B","Orchestrator Settings":"\u7DE8\u6392\u5668\u8A2D\u5B9A","Executor Model":"\u57F7\u884C\u5B50\u6A21\u578B","Keybinding Scheme":"\u5FEB\u901F\u9375\u914D\u7F6E","VS Code Default":"VS Code \u9810\u8A2D\u914D\u7F6E","Antigravity (AGY) Style":"Antigravity (AGY) \u98A8\u683C","Customize Shortcuts":"\u81EA\u8A02\u5FEB\u901F\u9375","Open Keyboard Shortcuts":"\u958B\u555F\u9375\u76E4\u5FEB\u901F\u9375","Reset All to Defaults":"\u5168\u90E8\u91CD\u8A2D\u70BA\u9810\u8A2D\u503C","Reset to Default":"\u9084\u539F\u9810\u8A2D\u503C",Workspaces:"\u5DE5\u4F5C\u5340\u6E05\u55AE",Worktree:"\u5DE5\u4F5C\u6A39 (Worktree)","New Workspace":"\u65B0\u589E\u5DE5\u4F5C\u5340","New Worktree":"\u65B0\u589E\u5DE5\u4F5C\u6A39","Current workspace":"\u76EE\u524D\u5DE5\u4F5C\u5340","Default workspace VCS":"\u9810\u8A2D\u5DE5\u4F5C\u5340\u7248\u672C\u63A7\u5236","New conversation button":"\u65B0\u589E\u5C0D\u8A71\u6309\u9215\u884C\u70BA","Run in your current workspace":"\u65BC\u76EE\u524D\u5DE5\u4F5C\u5340\u4E2D\u57F7\u884C","Run in a new worktree":"\u65BC\u7368\u7ACB\u65B0\u5DE5\u4F5C\u6A39\u4E2D\u57F7\u884C","This Computer":"\u672C\u6A5F\u96FB\u8166","This computer":"\u672C\u6A5F\u96FB\u8166","Remote Control":"\u9060\u7AEF\u63A7\u5236","Enable Remote Control":"\u555F\u7528\u9060\u7AEF\u63A7\u5236","Device name":"\u88DD\u7F6E\u540D\u7A31","MCP Servers":"MCP \u670D\u52D9","MCP servers":"MCP \u670D\u52D9","MCP Tools":"MCP \u5DE5\u5177","MCP tools":"MCP \u5DE5\u5177","Manage Hooks":"\u7BA1\u7406\u9264\u5B50 (Hooks)","Manage hooks":"\u7BA1\u7406\u9264\u5B50","Custom Agents":"\u81EA\u8A02\u667A\u6167\u9AD4","Default Customizations":"\u9810\u8A2D\u81EA\u8A02\u9805\u76EE",Marketplace:"\u64F4\u5145\u5E02\u96C6",Installed:"\u5DF2\u5B89\u88DD",Labs:"\u5BE6\u9A57\u5BA4\u529F\u80FD",Developer:"\u958B\u767C\u8005\u9078\u9805","Danger Zone":"\u5371\u96AA\u64CD\u4F5C\u5340","Provide Feedback":"\u63D0\u4F9B\u610F\u898B\u56DE\u994B","Opens the New Conversation screen for this project":"\u70BA\u6B64\u5C08\u6848\u958B\u555F\u65B0\u589E\u5C0D\u8A71\u4ECB\u9762","Edits the conversation title":"\u7DE8\u8F2F\u76EE\u524D\u5C0D\u8A71\u6A19\u984C","Configure the agent's visual theme and display preferences.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u7684\u8996\u89BA\u4E3B\u984C\u8207\u4ECB\u9762\u986F\u793A\u504F\u597D\u3002","Configure agent execution, queued message delivery, and permissions.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u57F7\u884C\u539F\u5247\u3001\u6392\u968A\u8A0A\u606F\u50B3\u9001\u65B9\u5F0F\u8207\u64CD\u4F5C\u6B0A\u9650\u3002","Configure built-in browser, link opening, and browser subagent preferences.":"\u8A2D\u5B9A\u5167\u5EFA\u700F\u89BD\u5668\u3001\u9810\u8A2D\u9023\u7D50\u958B\u555F\u65B9\u5F0F\u8207\u700F\u89BD\u5668\u5B50\u4EE3\u7406\u504F\u597D\u3002","Configure the default width of markdown artifacts.":"\u8A2D\u5B9A Markdown \u7522\u7269\u6587\u4EF6\u7684\u9810\u8A2D\u95B1\u8B80\u5BEC\u5EA6\u3002","Configure the maximum width of the conversation panel.":"\u8A2D\u5B9A\u5C0D\u8A71\u4E3B\u9762\u677F\u7684\u6700\u5927\u5167\u5BB9\u5BEC\u5EA6\u3002","Configure when follow-up messages are sent.":"\u8A2D\u5B9A\u65BC\u667A\u6167\u9AD4\u57F7\u884C\u671F\u9593\u8FFD\u52A0\u50B3\u9001\u5F8C\u7E8C\u8A0A\u606F\u7684\u8655\u7406\u65B9\u5F0F\u3002","Configures how the agent tries to access files outside of its working folders.":"\u8A2D\u5B9A\u667A\u6167\u9AD4\u5B58\u53D6\u76EE\u524D\u5DE5\u4F5C\u76EE\u9304\u5916\u6A94\u6848\u6642\u7684\u6B0A\u9650\u539F\u5247\u3002","Controls whether terminal commands require your approval before running.":"\u63A7\u5236\u7D42\u7AEF\u6A5F\u6307\u4EE4\u65BC\u57F7\u884C\u524D\u662F\u5426\u9700\u8981\u624B\u52D5\u6838\u51C6\u3002","Controls whether the agent can run custom JavaScript to automate complex browser actions.":"\u63A7\u5236\u667A\u6167\u9AD4\u662F\u5426\u53EF\u65BC\u700F\u89BD\u5668\u57F7\u884C\u81EA\u8A02 JavaScript \u4EE5\u81EA\u52D5\u5316\u8907\u96DC\u64CD\u4F5C\u3002","Choose where links open by default when clicked.":"\u9078\u64C7\u9EDE\u64CA\u9023\u7D50\u6642\u7684\u9810\u8A2D\u958B\u555F\u4F4D\u7F6E\u3002","Choose where terminal sessions appear.":"\u9078\u64C7\u7D42\u7AEF\u6A5F\u9762\u677F\u7684\u9810\u8A2D\u986F\u793A\u4F4D\u7F6E\u3002","Choose which key sends a message in the chat composer.":"\u9078\u64C7\u65BC\u5C0D\u8A71\u8F38\u5165\u6846\u50B3\u9001\u8A0A\u606F\u7684\u6309\u9375\u3002","Keep the app accessible from the menu bar and running in the background when all windows are closed.":"\u95DC\u9589\u6240\u6709\u8996\u7A97\u5F8C\u4ECD\u5E38\u99D0\u9078\u55AE\u5217\u4E26\u65BC\u80CC\u666F\u57F7\u884C\u3002","Prevent the computer from sleeping while the app is running.":"\u61C9\u7528\u7A0B\u5F0F\u57F7\u884C\u671F\u9593\u963B\u6B62\u96FB\u8166\u81EA\u52D5\u9032\u5165\u4F11\u7720\u3002","Send messages with the keyboard's Enter key instead of starting a new line.":"\u6309\u4E0B Enter \u9375\u76F4\u63A5\u50B3\u9001\u8A0A\u606F\uFF0C\u800C\u975E\u63DB\u884C\u3002","Press Enter to send, Shift+Enter for a new line.":"\u6309 Enter \u50B3\u9001\uFF0C\u6309 Shift+Enter \u63DB\u884C\u3002","Interrupt the agent and send immediately.":"\u7ACB\u5373\u4E2D\u65B7\u667A\u6167\u9AD4\u76EE\u524D\u8F2A\u6B21\u4E26\u50B3\u9001\u65B0\u8A0A\u606F\u3002","Queue until after the current turn.":"\u5C07\u8A0A\u606F\u52A0\u5165\u4F47\u5217\uFF0C\u7B49\u5F85\u76EE\u524D\u8F2A\u6B21\u7D50\u675F\u5F8C\u81EA\u52D5\u50B3\u9001\u3002","Ask before sensitive operations.":"\u57F7\u884C\u654F\u611F\u64CD\u4F5C\u524D\u5148\u8A62\u554F\u78BA\u8A8D\u3002","Automatically decide if commands run.":"\u667A\u6167\u5224\u65B7\u6307\u4EE4\u98A8\u96AA\u4E26\u81EA\u52D5\u6C7A\u5B9A\u662F\u5426\u76F4\u63A5\u57F7\u884C\u3002","Every command requires approval.":"\u6BCF\u689D\u6307\u4EE4\u57F7\u884C\u524D\u7686\u9808\u624B\u52D5\u6838\u51C6\u3002","Run all commands without restrictions.":"\u7121\u9650\u5236\u81EA\u52D5\u57F7\u884C\u5168\u90E8\u6307\u4EE4\u3002","Block all browser JavaScript execution.":"\u5C01\u9396\u6240\u6709\u700F\u89BD\u5668 JavaScript \u6307\u4EE4\u78BC\u57F7\u884C\u3002","Prompt for approval before running browser scripts.":"\u57F7\u884C\u700F\u89BD\u5668\u6307\u4EE4\u78BC\u524D\u5F48\u7A97\u8ACB\u6C42\u6838\u51C6\u3002","Allow full browser script execution without prompting.":"\u7121\u9808\u78BA\u8A8D\u76F4\u63A5\u5141\u8A31\u57F7\u884C\u700F\u89BD\u5668\u6307\u4EE4\u78BC\u3002","Play a sound when your action is needed or the agent finishes.":"\u9700\u8981\u4F60\u7684\u78BA\u8A8D\u6216\u667A\u6167\u9AD4\u5B8C\u6210\u4EFB\u52D9\u6642\u64AD\u653E\u63D0\u793A\u97F3\u3002","Show system notifications when your action is needed or the agent finishes.":"\u9700\u8981\u4F60\u7684\u78BA\u8A8D\u6216\u667A\u6167\u9AD4\u5B8C\u6210\u4EFB\u52D9\u6642\u63A8\u9001\u7CFB\u7D71\u901A\u77E5\u3002","Set the volume of agent sounds.":"\u8ABF\u6574\u667A\u6167\u9AD4\u63D0\u793A\u97F3\u7684\u97F3\u91CF\u5927\u5C0F\u3002","Only stored on your machine.":"\u50C5\u5132\u5B58\u65BC\u4F60\u7684\u672C\u6A5F\u88DD\u7F6E\u4E2D\u3002","The conversation was compacted while generating this response.":"\u7522\u751F\u6B64\u56DE\u8986\u671F\u9593\u5DF2\u81EA\u52D5\u58D3\u7E2E\u5C0D\u8A71\u4E0A\u4E0B\u6587\u3002"},oo=[{pattern:"^Started (\\d+) subagents?$",replace:"\u5DF2\u542F\u52A8 $1 \u4E2A\u5B50\u4EE3\u7406"},{pattern:"^Message from (.+)$",replace:"\u6765\u81EA $1 \u7684\u56DE\u62A5"},{pattern:"^Agent permissions preset: ([^,]+), Permissions cannot be changed while the agent is running$",replace:"\u6743\u9650\u9884\u8BBE\uFF1A$1\uFF08\u8FD0\u884C\u671F\u95F4\u6682\u4E0D\u53EF\u4FEE\u6539\u6743\u9650\uFF09"},{pattern:"^Agent permissions preset: (.+)$",replace:"\u6743\u9650\u9884\u8BBE\uFF1A$1"},{pattern:"^Select Sidebar Item (\\d+)$",replace:"\u5207\u6362\u4FA7\u8FB9\u680F\u7B2C $1 \u9879"},{pattern:"^(\\d+) tools? available$",replace:"$1 \u4E2A\u53EF\u7528\u5DE5\u5177"},{pattern:"^(\\d+) servers? connected$",replace:"\u5DF2\u8FDE\u63A5 $1 \u4E2A\u670D\u52A1"},{pattern:"^(\\d+) conversations?$",replace:"$1 \u4E2A\u5BF9\u8BDD"},{pattern:"^(\\d+) matches$",replace:"$1 \u5904\u5339\u914D"},{pattern:"^(\\d+) of (\\d+)$",replace:"$1 / $2"}],no=[{pattern:"^Started (\\d+) subagents?$",replace:"\u5DF2\u555F\u52D5 $1 \u500B\u5B50\u4EE3\u7406"},{pattern:"^Message from (.+)$",replace:"\u4F86\u81EA $1 \u7684\u56DE\u5831"},{pattern:"^Agent permissions preset: ([^,]+), Permissions cannot be changed while the agent is running$",replace:"\u6B0A\u9650\u9810\u8A2D\uFF1A$1\uFF08\u57F7\u884C\u671F\u9593\u66AB\u4E0D\u53EF\u4FEE\u6539\u6B0A\u9650\uFF09"},{pattern:"^Agent permissions preset: (.+)$",replace:"\u6B0A\u9650\u9810\u8A2D\uFF1A$1"},{pattern:"^Select Sidebar Item (\\d+)$",replace:"\u5207\u63DB\u5074\u908A\u6B04\u7B2C $1 \u9805"},{pattern:"^(\\d+) tools? available$",replace:"$1 \u500B\u53EF\u7528\u5DE5\u5177"},{pattern:"^(\\d+) servers? connected$",replace:"\u5DF2\u9023\u63A5 $1 \u500B\u670D\u52D9"},{pattern:"^(\\d+) conversations?$",replace:"$1 \u500B\u5C0D\u8A71"},{pattern:"^(\\d+) matches$",replace:"$1 \u8655\u76F8\u7B26"},{pattern:"^(\\d+) of (\\d+)$",replace:"$1 / $2"}];var Bt={code:"zh-CN",name:"Simplified Chinese",nativeName:"\u7B80\u4F53\u4E2D\u6587",direction:"ltr",builtin:!0,exact:{...eo,Overview:"\u6982\u89C8",Projects:"\u9879\u76EE",Project:"\u9879\u76EE",Workspace:"\u5DE5\u4F5C\u533A",Workspaces:"\u5DE5\u4F5C\u533A",Inbox:"\u6536\u4EF6\u7BB1",Automations:"\u81EA\u52A8\u5316",Customizations:"\u81EA\u5B9A\u4E49",Plugins:"\u63D2\u4EF6",Plugin:"\u63D2\u4EF6",Marketplace:"\u63D2\u4EF6\u5E02\u573A",Installed:"\u5DF2\u5B89\u88C5",Browse:"\u6D4F\u89C8",Skills:"\u6280\u80FD",Rules:"\u89C4\u5219",Hooks:"\u94A9\u5B50",Workflows:"\u5DE5\u4F5C\u6D41","MCP Servers":"MCP \u670D\u52A1",Settings:"\u8BBE\u7F6E",Preferences:"\u504F\u597D\u8BBE\u7F6E",Account:"\u8D26\u53F7","Sign in":"\u767B\u5F55","Sign out":"\u9000\u51FA\u767B\u5F55",Help:"\u5E2E\u52A9",Documentation:"\u6587\u6863",Feedback:"\u53CD\u9988",Changelog:"\u66F4\u65B0\u65E5\u5FD7",About:"\u5173\u4E8E","New Conversation":"\u65B0\u5EFA\u5BF9\u8BDD","New conversation":"\u65B0\u5EFA\u5BF9\u8BDD","New Chat":"\u65B0\u5EFA\u5BF9\u8BDD","New Conversation in Project":"\u5728\u9879\u76EE\u4E2D\u65B0\u5EFA\u5BF9\u8BDD","New tab":"\u65B0\u5EFA\u6807\u7B7E\u9875","New Tab":"\u65B0\u5EFA\u6807\u7B7E\u9875","Create New Project":"\u521B\u5EFA\u65B0\u9879\u76EE","Open Project":"\u6253\u5F00\u9879\u76EE","Open Folder":"\u6253\u5F00\u6587\u4EF6\u5939",Recent:"\u6700\u8FD1",Pinned:"\u5DF2\u7F6E\u9876",Starred:"\u5DF2\u661F\u6807",Archived:"\u5DF2\u5F52\u6863","All conversations":"\u5168\u90E8\u5BF9\u8BDD","Search Conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations":"\u641C\u7D22\u5BF9\u8BDD","Search conversations...":"\u641C\u7D22\u5BF9\u8BDD\u2026","No conversations yet":"\u6682\u65E0\u5BF9\u8BDD","No results found":"\u672A\u627E\u5230\u5339\u914D\u7ED3\u679C","Conversation Log":"\u5BF9\u8BDD\u65E5\u5FD7","Conversation turns":"\u5BF9\u8BDD\u8F6E\u6B21","Load older messages":"\u52A0\u8F7D\u66F4\u65E9\u7684\u6D88\u606F","Scroll to Bottom":"\u6EDA\u52A8\u5230\u5E95\u90E8","Pin conversation":"\u7F6E\u9876\u5BF9\u8BDD","Unpin conversation":"\u53D6\u6D88\u7F6E\u9876","Star conversation":"\u661F\u6807\u5BF9\u8BDD","Unstar conversation":"\u53D6\u6D88\u661F\u6807","Archive conversation":"\u5F52\u6863\u5BF9\u8BDD","Unarchive conversation":"\u53D6\u6D88\u5F52\u6863","Delete conversation":"\u5220\u9664\u5BF9\u8BDD","Rename conversation":"\u91CD\u547D\u540D\u5BF9\u8BDD","Duplicate conversation":"\u590D\u5236\u5BF9\u8BDD","Project options":"\u9879\u76EE\u9009\u9879","Customize Sections":"\u81EA\u5B9A\u4E49\u5206\u533A","Display Options":"\u663E\u793A\u9009\u9879","Show or Hide Plugins":"\u663E\u793A\u6216\u9690\u85CF\u63D2\u4EF6","Toggle Sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle sidebar":"\u5207\u6362\u4FA7\u8FB9\u680F","Toggle Side Panel":"\u5207\u6362\u53F3\u4FA7\u9762\u677F","Toggle Overview Panel":"\u5207\u6362\u6982\u89C8\u9762\u677F","Go Back":"\u540E\u9000","Go Forward":"\u524D\u8FDB",Files:"\u6587\u4EF6",Changes:"\u53D8\u66F4",Terminal:"\u7EC8\u7AEF",Search:"\u641C\u7D22",Review:"\u5BA1\u67E5",Diff:"\u5DEE\u5F02","View Diff":"\u67E5\u770B\u5DEE\u5F02",History:"\u5386\u53F2\u8BB0\u5F55","Background Tasks":"\u540E\u53F0\u4EFB\u52A1",Subagents:"\u5B50\u4EE3\u7406",Artifacts:"\u4EA7\u7269",Plan:"\u8BA1\u5212",Planning:"\u89C4\u5212\u6A21\u5F0F",Fast:"\u6781\u901F\u6A21\u5F0F",Turbo:"\u52A0\u901F\u6A21\u5F0F",Auto:"\u81EA\u52A8\u6A21\u5F0F",Ask:"\u8BE2\u95EE\u6A21\u5F0F",Agent:"\u667A\u80FD\u4F53",Agents:"\u667A\u80FD\u4F53",Swarm:"\u8702\u7FA4\u534F\u540C",Browser:"\u6D4F\u89C8\u5668",Editor:"\u7F16\u8F91\u5668",Explorer:"\u8D44\u6E90\u7BA1\u7406\u5668",Outline:"\u5927\u7EB2",Timeline:"\u65F6\u95F4\u7EBF",Problems:"\u95EE\u9898",Output:"\u8F93\u51FA",Console:"\u63A7\u5236\u53F0",Debug:"\u8C03\u8BD5","You said":"\u4F60\u63D0\u95EE","Agent said":"\u52A9\u624B\u56DE\u590D","Agent working":"\u52A9\u624B\u5904\u7406\u4E2D",Thinking:"\u601D\u8003\u4E2D","Thinking...":"\u6B63\u5728\u601D\u8003\u2026",Working:"\u5904\u7406\u4E2D","Working...":"\u6B63\u5728\u5904\u7406\u2026",Running:"\u8FD0\u884C\u4E2D","Running...":"\u6B63\u5728\u8FD0\u884C\u2026","In progress":"\u8FDB\u884C\u4E2D","Not started":"\u672A\u5F00\u59CB",Pending:"\u7B49\u5F85\u4E2D",Queued:"\u6392\u961F\u4E2D",Completed:"\u5DF2\u5B8C\u6210",Done:"\u5B8C\u6210",Failed:"\u5931\u8D25",Error:"\u9519\u8BEF",Warning:"\u8B66\u544A",Cancelled:"\u5DF2\u53D6\u6D88",Canceled:"\u5DF2\u53D6\u6D88",Paused:"\u5DF2\u6682\u505C",Waiting:"\u7B49\u5F85\u4E2D",Idle:"\u7A7A\u95F2",Ready:"\u5C31\u7EEA",Connected:"\u5DF2\u8FDE\u63A5",Disconnected:"\u5DF2\u65AD\u5F00","Loading...":"\u52A0\u8F7D\u4E2D\u2026","Saving...":"\u4FDD\u5B58\u4E2D\u2026","Ask anything":"\u8F93\u5165\u4EFB\u4F55\u95EE\u9898","Ask anything...":"\u8F93\u5165\u4EFB\u4F55\u95EE\u9898\u2026","Ask a follow-up...":"\u7EE7\u7EED\u8FFD\u95EE\u2026","Type a message...":"\u8F93\u5165\u6D88\u606F\u2026","Message Antigravity...":"\u7ED9 Antigravity \u53D1\u6D88\u606F\u2026","Add context":"\u6DFB\u52A0\u4E0A\u4E0B\u6587","Attach file":"\u9644\u52A0\u6587\u4EF6","Upload image":"\u4E0A\u4F20\u56FE\u7247","Record voice memo":"\u5F55\u5236\u8BED\u97F3\u5907\u5FD8","Start Voice mode":"\u5F00\u542F\u8BED\u97F3\u6A21\u5F0F",Send:"\u53D1\u9001",Stop:"\u505C\u6B62","Stop execution":"\u505C\u6B62\u6267\u884C",Cancel:"\u53D6\u6D88","Cancel (\u2303C)":"\u53D6\u6D88 (\u2303C)",Confirm:"\u786E\u8BA4",Continue:"\u7EE7\u7EED",Proceed:"\u7EE7\u7EED\u6267\u884C",Submit:"\u63D0\u4EA4",Save:"\u4FDD\u5B58",Apply:"\u5E94\u7528",Reset:"\u91CD\u7F6E",Restore:"\u6062\u590D",Clear:"\u6E05\u7A7A",Close:"\u5173\u95ED",Open:"\u6253\u5F00",Edit:"\u7F16\u8F91",Delete:"\u5220\u9664",Remove:"\u79FB\u9664",Add:"\u6DFB\u52A0",Create:"\u521B\u5EFA",Update:"\u66F4\u65B0",Refresh:"\u5237\u65B0",Reload:"\u91CD\u65B0\u52A0\u8F7D",Retry:"\u91CD\u8BD5",Copy:"\u590D\u5236",Copied:"\u5DF2\u590D\u5236",Paste:"\u7C98\u8D34",Download:"\u4E0B\u8F7D",Export:"\u5BFC\u51FA",Import:"\u5BFC\u5165",Share:"\u5206\u4EAB",Enable:"\u542F\u7528",Disable:"\u505C\u7528",Enabled:"\u5DF2\u542F\u7528",Disabled:"\u5DF2\u505C\u7528",Install:"\u5B89\u88C5",Uninstall:"\u5378\u8F7D",Accept:"\u63A5\u53D7","Accept all":"\u5168\u90E8\u63A5\u53D7","Accept All":"\u5168\u90E8\u63A5\u53D7",Reject:"\u62D2\u7EDD","Reject all":"\u5168\u90E8\u62D2\u7EDD","Reject All":"\u5168\u90E8\u62D2\u7EDD",Allow:"\u5141\u8BB8","Always allow":"\u59CB\u7EC8\u5141\u8BB8",Deny:"\u62D2\u7EDD",Approve:"\u6279\u51C6",Dismiss:"\u5FFD\u7565",Skip:"\u8DF3\u8FC7",Undo:"\u64A4\u9500","Undo to this point":"\u56DE\u9000\u5230\u6B64\u6B65\u9AA4",Redo:"\u91CD\u505A",Expand:"\u5C55\u5F00",Collapse:"\u6536\u8D77","Show more":"\u5C55\u5F00\u66F4\u591A","Show less":"\u6536\u8D77\u5185\u5BB9","See all":"\u67E5\u770B\u5168\u90E8","More actions":"\u66F4\u591A\u64CD\u4F5C","More options":"\u66F4\u591A\u9009\u9879","Good response":"\u8D5E\u4E00\u4E2A","Bad response":"\u8E29\u4E00\u4E0B","Fold code block":"\u6298\u53E0\u4EE3\u7801\u5757","Unfold code block":"\u5C55\u5F00\u4EE3\u7801\u5757","Add inline comment":"\u6DFB\u52A0\u884C\u5185\u8BC4\u8BBA",Ran:"\u5DF2\u8FD0\u884C",Read:"\u5DF2\u8BFB\u53D6",Edited:"\u5DF2\u7F16\u8F91",Created:"\u5DF2\u521B\u5EFA",Deleted:"\u5DF2\u5220\u9664",Searched:"\u5DF2\u641C\u7D22",Model:"\u6A21\u578B",Models:"\u6A21\u578B","Select model":"\u9009\u62E9\u6A21\u578B",Reasoning:"\u63A8\u7406",Effort:"\u601D\u8003\u5F3A\u5EA6",Low:"\u4F4E",Medium:"\u4E2D",High:"\u9AD8","Extra High":"\u6781\u9AD8",Theme:"\u4E3B\u9898",Appearance:"\u5916\u89C2",Light:"\u6D45\u8272",Dark:"\u6DF1\u8272",System:"\u8DDF\u968F\u7CFB\u7EDF",General:"\u901A\u7528",Permissions:"\u6743\u9650",Security:"\u5B89\u5168",Privacy:"\u9690\u79C1",Notifications:"\u901A\u77E5",Shortcuts:"\u5FEB\u6377\u952E","Keyboard Shortcuts":"\u952E\u76D8\u5FEB\u6377\u952E",Language:"\u8BED\u8A00",Advanced:"\u9AD8\u7EA7",Experimental:"\u5B9E\u9A8C\u6027\u529F\u80FD","CLI Project":"CLI \u9879\u76EE",Local:"\u672C\u5730",Remote:"\u8FDC\u7A0B",Default:"\u9ED8\u8BA4",Custom:"\u81EA\u5B9A\u4E49",None:"\u65E0",On:"\u5F00",Off:"\u5173",Yes:"\u662F",No:"\u5426",OK:"\u786E\u5B9A",Analyzed:"\u5DF2\u5206\u6790",Executed:"\u5DF2\u6267\u884C",Sidebar:"\u4FA7\u8FB9\u680F",Breadcrumb:"\u9762\u5305\u5C51\u5BFC\u822A","Response actions":"\u56DE\u590D\u64CD\u4F5C","File Viewer":"\u6587\u4EF6\u67E5\u770B\u5668","File Viewer header":"\u6587\u4EF6\u67E5\u770B\u5668\u9876\u680F","File path breadcrumbs":"\u6587\u4EF6\u8DEF\u5F84\u5BFC\u822A"},patterns:[{pattern:"^See all \\((\\d+)\\)$",replace:"\u67E5\u770B\u5168\u90E8 ($1)"},{pattern:"^(\\d+) files? changed$",replace:"\u5DF2\u4FEE\u6539 $1 \u4E2A\u6587\u4EF6"},{pattern:"^Worked for (.+)$",replace:"\u5DF2\u8017\u65F6 $1"},{pattern:"^Thought for (.+)$",replace:"\u5DF2\u601D\u8003 $1"},{pattern:"^Turn (\\d+) of (\\d+)$",replace:"\u7B2C $1 / $2 \u8F6E"},{pattern:"^Plan, (\\d+) of (\\d+) steps done$",replace:"\u8BA1\u5212\u8FDB\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65"},{pattern:"^(\\d+)/(\\d+) steps\\. Show plan$",replace:"$1/$2 \u6B65 \xB7 \u67E5\u770B\u8BA1\u5212"},{pattern:"^(\\d+)/(\\d+) steps$",replace:"\u8FDB\u5EA6 $1/$2 \u6B65"},{pattern:"^(\\d+) lines? added, (\\d+) lines? removed$",replace:"\u65B0\u589E $1 \u884C\uFF0C\u5220\u9664 $2 \u884C"},{pattern:"^Load older messages, showing (\\d+) of (\\d+)$",replace:"\u52A0\u8F7D\u66F4\u65E9\u6D88\u606F\uFF08\u5F53\u524D\u663E\u793A $1 / $2\uFF09"},{pattern:"^Fold lines (\\d+)-(\\d+)$",replace:"\u6298\u53E0\u7B2C $1-$2 \u884C"},{pattern:"^Unfold lines (\\d+)-(\\d+)$",replace:"\u5C55\u5F00\u7B2C $1-$2 \u884C"},{pattern:"^Close (.+)$",replace:"\u5173\u95ED $1"},{pattern:"^Project: (.+)$",replace:"\u9879\u76EE\uFF1A$1"},{pattern:"^Conversation: (.+)$",replace:"\u5BF9\u8BDD\uFF1A$1"},{pattern:"^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$",replace:"\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1\uFF08\u5E94\u7528\u4E8E /btw \u4E0E\u4E0B\u4E00\u8F6E\u6D88\u606F\uFF09"},{pattern:"^Select model, current: (.+)$",replace:"\u9009\u62E9\u6A21\u578B\uFF0C\u5F53\u524D\uFF1A$1"},{pattern:"^(\\d+)s ago$",replace:"$1 \u79D2\u524D"},{pattern:"^(\\d+)m ago$",replace:"$1 \u5206\u949F\u524D"},{pattern:"^(\\d+)h ago$",replace:"$1 \u5C0F\u65F6\u524D"},{pattern:"^(\\d+)d ago$",replace:"$1 \u5929\u524D"},{pattern:"^Just now$",flags:"i",replace:"\u521A\u521A"},{pattern:"^(\\d+) results?$",replace:"$1 \u6761\u7ED3\u679C"},{pattern:"^(\\d+) items?$",replace:"$1 \u9879"},{pattern:"^(\\d+) errors?$",replace:"$1 \u4E2A\u9519\u8BEF"},{pattern:"^(\\d+) warnings?$",replace:"$1 \u4E2A\u8B66\u544A"},...oo],pluginUi:{"brand.subtitle":"\u5168\u5C40\u6D1E\u5BDF\u4E0E\u5149\u5B66\u68F1\u955C\u5DE5\u4F5C\u53F0 \xB7 \u66F4\u65B0\u4E8E {time}","topbar.theme":"\u4E3B\u9898: {theme}","topbar.refresh":"\u5237\u65B0\u6570\u636E","topbar.refreshing":"\u5237\u65B0\u4E2D...","tab.overview":"\u5168\u5C40\u603B\u89C8","tab.monitor":"\u4FA7\u8FB9\u5DE5\u4F5C\u8231","tab.quota":"\u6A21\u578B\u4E0E\u989D\u5EA6","tab.analytics":"\u5168\u5C40\u603B\u89C8","tab.search":"\u4F1A\u8BDD\u4E2D\u5FC3","tab.hooks":"\u8FD0\u884C\u8BCA\u65AD","tab.settings":"\u504F\u597D\u8BBE\u7F6E","settings.appearance.title":"\u89C6\u89C9\u4E3B\u9898\u4E0E\u52A8\u6548\u8BBE\u7F6E","settings.appearance.theme":"\u754C\u9762\u914D\u8272\u4E3B\u9898","settings.appearance.theme.desc":"5 \u5957\u5149\u5B66\u98CE\u683C\u4E3B\u9898\uFF0C\u652F\u6301\u5373\u65F6\u9884\u89C8\u5207\u6362\u5E76\u540C\u6B65\u81F3\u684C\u9762\u4E3B\u754C\u9762","settings.theme.obsidian":"\u661F\u8680\u66DC\u77F3","settings.theme.crystal":"\u51B0\u5DDD\u7409\u7483","settings.theme.host":"\u8DDF\u968F\u7CFB\u7EDF","settings.i18n.title":"\u754C\u9762\u8BED\u8A00\u4E0E\u5168\u91CF\u7FFB\u8BD1","settings.i18n.enabled":"\u542F\u7528\u5168\u5C40\u6C49\u5316\u4E0E\u591A\u8BED\u8A00\u5207\u6362","settings.i18n.enabled.desc":"\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5B9E\u65F6\u7FFB\u8BD1\uFF0C\u8986\u76D6\u4FA7\u680F\u3001\u7CFB\u7EDF\u8BBE\u7F6E\u4E0E\u4E0B\u62C9\u9009\u62E9\u9879\uFF1B\u5173\u95ED\u540E\u7ACB\u5373\u8FD8\u539F\u539F\u7248\u754C\u9762","settings.i18n.hostUi":"\u7FFB\u8BD1 Antigravity \u4E3B\u754C\u9762\u4E0E\u7CFB\u7EDF\u8BBE\u7F6E","settings.i18n.hostUi.desc":"\u5168\u9762\u7FFB\u8BD1\u83DC\u5355\u3001\u7CFB\u7EDF\u8BBE\u7F6E\u3001\u4E0B\u62C9\u9009\u62E9\u9879\u3001\u5360\u4F4D\u63D0\u793A\u4E0E\u6C14\u6CE1\uFF0C\u4E25\u683C\u8DF3\u8FC7\u4EE3\u7801\u533A\u4E0E\u804A\u5929\u6B63\u6587","settings.i18n.pluginUi":"\u540C\u6B65\u5207\u6362\u63D2\u4EF6\u5DE5\u4F5C\u53F0\u8BED\u8A00","settings.i18n.pluginUi.desc":"\u8BA9 Agy Prism Suite \u770B\u677F\u5BFC\u822A\u4E0E\u8BBE\u7F6E\u9762\u677F\u540C\u6B65\u5207\u6362\u4E3A\u6240\u9009\u8BED\u8A00","settings.i18n.lang":"\u5F53\u524D\u754C\u9762\u8BED\u8A00","settings.i18n.lang.desc":"\u652F\u6301\u7B80\u4F53\u4E2D\u6587\u3001\u7E41\u4F53\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u5E76\u81EA\u52A8\u8BC6\u522B\u672C\u5730\u6269\u5C55\u8BED\u8A00\u5305","settings.i18n.future":"\u9884\u7559\u5176\u4ED6\u8BED\u8A00\u6269\u5C55\u5165\u53E3\u4E0E\u81EA\u5B9A\u4E49\u8BED\u8A00\u5305","settings.i18n.exportBtn":"\u5BFC\u51FA\u81EA\u5B9A\u4E49\u8BED\u8A00\u5305\u6A21\u677F","settings.layer1.title":"\u6838\u5FC3\u76D1\u63A7\u4E0E\u6570\u636E\u6A21\u5757","settings.autoTitle.title":"\u4F1A\u8BDD\u81EA\u52A8\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7EA7 / \u81EA\u5B9A\u4E49\u89C4\u5219\uFF09","settings.fastSuite.title":"agy-fast \u4EE3\u7801\u52A0\u901F\u5F15\u64CE\u4E0E\u7248\u672C\u540C\u6B65","settings.layer2.title":"\u684C\u9762\u4F53\u9A8C\u589E\u5F3A\u4E0E\u5BA0\u7269\u4F34\u4FA3"}};var Ft={code:"zh-TW",name:"Traditional Chinese",nativeName:"\u7E41\u9AD4\u4E2D\u6587",direction:"ltr",builtin:!0,exact:{...to,Overview:"\u7E3D\u89BD",Projects:"\u5C08\u6848",Project:"\u5C08\u6848",Workspace:"\u5DE5\u4F5C\u5340",Workspaces:"\u5DE5\u4F5C\u5340",Inbox:"\u6536\u4EF6\u5323",Automations:"\u81EA\u52D5\u5316",Customizations:"\u81EA\u8A02\u9805\u76EE",Plugins:"\u5916\u639B\u7A0B\u5F0F",Plugin:"\u5916\u639B\u7A0B\u5F0F",Marketplace:"\u5916\u639B\u5E02\u96C6",Installed:"\u5DF2\u5B89\u88DD",Browse:"\u700F\u89BD",Skills:"\u6280\u80FD",Rules:"\u898F\u5247",Hooks:"\u639B\u9264",Workflows:"\u5DE5\u4F5C\u6D41\u7A0B","MCP Servers":"MCP \u670D\u52D9",Settings:"\u8A2D\u5B9A",Preferences:"\u504F\u597D\u8A2D\u5B9A",Account:"\u5E33\u6236","Sign in":"\u767B\u5165","Sign out":"\u767B\u51FA",Help:"\u8AAA\u660E",Documentation:"\u6587\u4EF6",Feedback:"\u610F\u898B\u56DE\u994B",Changelog:"\u66F4\u65B0\u65E5\u8A8C",About:"\u95DC\u65BC","New Conversation":"\u65B0\u589E\u5C0D\u8A71","New conversation":"\u65B0\u589E\u5C0D\u8A71","New Chat":"\u65B0\u589E\u5C0D\u8A71","New Conversation in Project":"\u5728\u5C08\u6848\u4E2D\u65B0\u589E\u5C0D\u8A71","New tab":"\u65B0\u5206\u9801","New Tab":"\u65B0\u5206\u9801","Create New Project":"\u5EFA\u7ACB\u65B0\u5C08\u6848","Open Project":"\u958B\u555F\u5C08\u6848","Open Folder":"\u958B\u555F\u8CC7\u6599\u593E",Recent:"\u6700\u8FD1\u4F7F\u7528",Pinned:"\u5DF2\u91D8\u9078",Starred:"\u5DF2\u52A0\u661F\u865F",Archived:"\u5DF2\u5C01\u5B58","All conversations":"\u6240\u6709\u5C0D\u8A71","Search Conversations":"\u641C\u5C0B\u5C0D\u8A71","Search conversations":"\u641C\u5C0B\u5C0D\u8A71","Search conversations...":"\u641C\u5C0B\u5C0D\u8A71\u2026","No conversations yet":"\u5C1A\u7121\u5C0D\u8A71\u7D00\u9304","No results found":"\u627E\u4E0D\u5230\u7B26\u5408\u7684\u7D50\u679C","Conversation Log":"\u5C0D\u8A71\u8A18\u9304","Conversation turns":"\u5C0D\u8A71\u8F2A\u6B21","Load older messages":"\u8F09\u5165\u8F03\u820A\u8A0A\u606F","Scroll to Bottom":"\u6372\u52D5\u81F3\u5E95\u90E8","Pin conversation":"\u91D8\u9078\u5C0D\u8A71","Unpin conversation":"\u53D6\u6D88\u91D8\u9078","Star conversation":"\u52A0\u4E0A\u661F\u865F","Unstar conversation":"\u53D6\u6D88\u661F\u865F","Archive conversation":"\u5C01\u5B58\u5C0D\u8A71","Unarchive conversation":"\u53D6\u6D88\u5C01\u5B58","Delete conversation":"\u522A\u9664\u5C0D\u8A71","Rename conversation":"\u91CD\u65B0\u547D\u540D\u5C0D\u8A71","Duplicate conversation":"\u8907\u88FD\u5C0D\u8A71","Project options":"\u5C08\u6848\u9078\u9805","Customize Sections":"\u81EA\u8A02\u5206\u5340","Display Options":"\u986F\u793A\u9078\u9805","Show or Hide Plugins":"\u986F\u793A\u6216\u96B1\u85CF\u5916\u639B","Toggle Sidebar":"\u5207\u63DB\u5074\u908A\u6B04","Toggle sidebar":"\u5207\u63DB\u5074\u908A\u6B04","Toggle Side Panel":"\u5207\u63DB\u53F3\u5074\u9762\u677F","Toggle Overview Panel":"\u5207\u63DB\u7E3D\u89BD\u9762\u677F","Go Back":"\u8FD4\u56DE","Go Forward":"\u524D\u9032",Files:"\u6A94\u6848",Changes:"\u8B8A\u66F4",Terminal:"\u7D42\u7AEF\u6A5F",Search:"\u641C\u5C0B",Review:"\u6AA2\u95B1",Diff:"\u5DEE\u7570\u6BD4\u8F03","View Diff":"\u6AA2\u8996\u5DEE\u7570",History:"\u6B77\u53F2\u7D00\u9304","Background Tasks":"\u80CC\u666F\u5DE5\u4F5C",Subagents:"\u5B50\u4EE3\u7406",Artifacts:"\u7522\u51FA\u7269",Plan:"\u8A08\u756B",Planning:"\u898F\u5283\u6A21\u5F0F",Fast:"\u6975\u901F\u6A21\u5F0F",Turbo:"\u52A0\u901F\u6A21\u5F0F",Auto:"\u81EA\u52D5\u6A21\u5F0F",Ask:"\u8A62\u554F\u6A21\u5F0F",Agent:"\u4EE3\u7406",Agents:"\u4EE3\u7406",Swarm:"\u8702\u7FA4\u5354\u4F5C",Browser:"\u700F\u89BD\u5668",Editor:"\u7DE8\u8F2F\u5668",Explorer:"\u6A94\u6848\u7E3D\u7BA1",Outline:"\u5927\u7DB1",Timeline:"\u6642\u9593\u8EF8",Problems:"\u554F\u984C",Output:"\u8F38\u51FA",Console:"\u4E3B\u63A7\u53F0",Debug:"\u5075\u932F","You said":"\u4F60\u7684\u63D0\u554F","Agent said":"\u52A9\u624B\u56DE\u8986","Agent working":"\u52A9\u624B\u8655\u7406\u4E2D",Thinking:"\u601D\u8003\u4E2D","Thinking...":"\u6B63\u5728\u601D\u8003\u2026",Working:"\u8655\u7406\u4E2D","Working...":"\u6B63\u5728\u8655\u7406\u2026",Running:"\u57F7\u884C\u4E2D","Running...":"\u6B63\u5728\u57F7\u884C\u2026","In progress":"\u9032\u884C\u4E2D","Not started":"\u5C1A\u672A\u958B\u59CB",Pending:"\u7B49\u5F85\u4E2D",Queued:"\u6392\u968A\u4E2D",Completed:"\u5DF2\u5B8C\u6210",Done:"\u5B8C\u6210",Failed:"\u5931\u6557",Error:"\u932F\u8AA4",Warning:"\u8B66\u544A",Cancelled:"\u5DF2\u53D6\u6D88",Canceled:"\u5DF2\u53D6\u6D88",Paused:"\u5DF2\u66AB\u505C",Waiting:"\u7B49\u5F85\u4E2D",Idle:"\u9592\u7F6E",Ready:"\u5C31\u7DD2",Connected:"\u5DF2\u9023\u7DDA",Disconnected:"\u5DF2\u4E2D\u65B7\u9023\u7DDA","Loading...":"\u8F09\u5165\u4E2D\u2026","Saving...":"\u5132\u5B58\u4E2D\u2026","Ask anything":"\u8F38\u5165\u4EFB\u4F55\u554F\u984C","Ask anything...":"\u8F38\u5165\u4EFB\u4F55\u554F\u984C\u2026","Ask a follow-up...":"\u7E7C\u7E8C\u8FFD\u554F\u2026","Type a message...":"\u8F38\u5165\u8A0A\u606F\u2026","Message Antigravity...":"\u50B3\u9001\u8A0A\u606F\u7D66 Antigravity\u2026","Add context":"\u52A0\u5165\u4E0A\u4E0B\u6587","Attach file":"\u9644\u52A0\u6A94\u6848","Upload image":"\u4E0A\u50B3\u5716\u7247","Record voice memo":"\u9304\u88FD\u8A9E\u97F3\u5099\u5FD8","Start Voice mode":"\u555F\u52D5\u8A9E\u97F3\u6A21\u5F0F",Send:"\u50B3\u9001",Stop:"\u505C\u6B62","Stop execution":"\u505C\u6B62\u57F7\u884C",Cancel:"\u53D6\u6D88","Cancel (\u2303C)":"\u53D6\u6D88 (\u2303C)",Confirm:"\u78BA\u8A8D",Continue:"\u7E7C\u7E8C",Proceed:"\u7E7C\u7E8C\u57F7\u884C",Submit:"\u9001\u51FA",Save:"\u5132\u5B58",Apply:"\u5957\u7528",Reset:"\u91CD\u8A2D",Restore:"\u9084\u539F",Clear:"\u6E05\u9664",Close:"\u95DC\u9589",Open:"\u958B\u555F",Edit:"\u7DE8\u8F2F",Delete:"\u522A\u9664",Remove:"\u79FB\u9664",Add:"\u65B0\u589E",Create:"\u5EFA\u7ACB",Update:"\u66F4\u65B0",Refresh:"\u91CD\u65B0\u6574\u7406",Reload:"\u91CD\u65B0\u8F09\u5165",Retry:"\u91CD\u8A66",Copy:"\u8907\u88FD",Copied:"\u5DF2\u8907\u88FD",Paste:"\u8CBC\u4E0A",Download:"\u4E0B\u8F09",Export:"\u532F\u51FA",Import:"\u532F\u5165",Share:"\u5206\u4EAB",Enable:"\u555F\u7528",Disable:"\u505C\u7528",Enabled:"\u5DF2\u555F\u7528",Disabled:"\u5DF2\u505C\u7528",Install:"\u5B89\u88DD",Uninstall:"\u89E3\u9664\u5B89\u88DD",Accept:"\u63A5\u53D7","Accept all":"\u5168\u90E8\u63A5\u53D7","Accept All":"\u5168\u90E8\u63A5\u53D7",Reject:"\u62D2\u7D55","Reject all":"\u5168\u90E8\u62D2\u7D55","Reject All":"\u5168\u90E8\u62D2\u7D55",Allow:"\u5141\u8A31","Always allow":"\u4E00\u5F8B\u5141\u8A31",Deny:"\u62D2\u7D55",Approve:"\u6838\u51C6",Dismiss:"\u7565\u904E",Skip:"\u7565\u904E",Undo:"\u5FA9\u539F","Undo to this point":"\u5FA9\u539F\u81F3\u6B64\u6B65\u9A5F",Redo:"\u91CD\u505A",Expand:"\u5C55\u958B",Collapse:"\u647A\u758A","Show more":"\u986F\u793A\u66F4\u591A","Show less":"\u986F\u793A\u8F03\u5C11","See all":"\u6AA2\u8996\u5168\u90E8","More actions":"\u66F4\u591A\u52D5\u4F5C","More options":"\u66F4\u591A\u9078\u9805","Good response":"\u512A\u8CEA\u56DE\u8986","Bad response":"\u4E0D\u4F73\u56DE\u8986","Fold code block":"\u647A\u758A\u7A0B\u5F0F\u78BC\u5340\u584A","Unfold code block":"\u5C55\u958B\u7A0B\u5F0F\u78BC\u5340\u584A","Add inline comment":"\u65B0\u589E\u884C\u5167\u8A3B\u89E3",Ran:"\u5DF2\u57F7\u884C",Read:"\u5DF2\u8B80\u53D6",Edited:"\u5DF2\u7DE8\u8F2F",Created:"\u5DF2\u5EFA\u7ACB",Deleted:"\u5DF2\u522A\u9664",Searched:"\u5DF2\u641C\u5C0B",Model:"\u6A21\u578B",Models:"\u6A21\u578B","Select model":"\u9078\u64C7\u6A21\u578B",Reasoning:"\u63A8\u7406",Effort:"\u601D\u8003\u5F37\u5EA6",Low:"\u4F4E",Medium:"\u4E2D",High:"\u9AD8","Extra High":"\u6975\u9AD8",Theme:"\u4F48\u666F\u4E3B\u984C",Appearance:"\u5916\u89C0",Light:"\u6DFA\u8272",Dark:"\u6DF1\u8272",System:"\u8DDF\u96A8\u7CFB\u7D71",General:"\u4E00\u822C",Permissions:"\u6B0A\u9650",Security:"\u5B89\u5168\u6027",Privacy:"\u96B1\u79C1\u6B0A",Notifications:"\u901A\u77E5",Shortcuts:"\u5FEB\u6377\u9375","Keyboard Shortcuts":"\u9375\u76E4\u5FEB\u6377\u9375",Language:"\u8A9E\u8A00",Advanced:"\u9032\u968E",Experimental:"\u5BE6\u9A57\u6027\u529F\u80FD","CLI Project":"CLI \u5C08\u6848",Local:"\u672C\u6A5F",Remote:"\u9060\u7AEF",Default:"\u9810\u8A2D",Custom:"\u81EA\u8A02",None:"\u7121",On:"\u958B",Off:"\u95DC",Yes:"\u662F",No:"\u5426",OK:"\u78BA\u5B9A",Analyzed:"\u5DF2\u5206\u6790",Executed:"\u5DF2\u57F7\u884C",Sidebar:"\u5074\u908A\u6B04",Breadcrumb:"\u9EB5\u5305\u5C51\u5C0E\u89BD","Response actions":"\u56DE\u8986\u64CD\u4F5C","File Viewer":"\u6A94\u6848\u6AA2\u8996\u5668","File Viewer header":"\u6A94\u6848\u6AA2\u8996\u5668\u9802\u6B04","File path breadcrumbs":"\u6A94\u6848\u8DEF\u5F91\u5C0E\u89BD"},patterns:[{pattern:"^See all \\((\\d+)\\)$",replace:"\u6AA2\u8996\u5168\u90E8 ($1)"},{pattern:"^(\\d+) files? changed$",replace:"\u5DF2\u8B8A\u66F4 $1 \u500B\u6A94\u6848"},{pattern:"^Worked for (.+)$",replace:"\u5DF2\u8017\u6642 $1"},{pattern:"^Thought for (.+)$",replace:"\u5DF2\u601D\u8003 $1"},{pattern:"^Turn (\\d+) of (\\d+)$",replace:"\u7B2C $1 / $2 \u8F2A"},{pattern:"^Plan, (\\d+) of (\\d+) steps done$",replace:"\u8A08\u756B\u9032\u5EA6\uFF1A\u5DF2\u5B8C\u6210 $1 / $2 \u6B65"},{pattern:"^(\\d+)/(\\d+) steps\\. Show plan$",replace:"$1/$2 \u6B65 \xB7 \u6AA2\u8996\u8A08\u756B"},{pattern:"^(\\d+)/(\\d+) steps$",replace:"\u9032\u5EA6 $1/$2 \u6B65"},{pattern:"^(\\d+) lines? added, (\\d+) lines? removed$",replace:"\u65B0\u589E $1 \u884C\uFF0C\u79FB\u9664 $2 \u884C"},{pattern:"^Load older messages, showing (\\d+) of (\\d+)$",replace:"\u8F09\u5165\u8F03\u820A\u8A0A\u606F\uFF08\u76EE\u524D\u986F\u793A $1 / $2\uFF09"},{pattern:"^Fold lines (\\d+)-(\\d+)$",replace:"\u647A\u758A\u7B2C $1-$2 \u884C"},{pattern:"^Unfold lines (\\d+)-(\\d+)$",replace:"\u5C55\u958B\u7B2C $1-$2 \u884C"},{pattern:"^Close (.+)$",replace:"\u95DC\u9589 $1"},{pattern:"^Project: (.+)$",replace:"\u5C08\u6848\uFF1A$1"},{pattern:"^Conversation: (.+)$",replace:"\u5C0D\u8A71\uFF1A$1"},{pattern:"^Select model, current: (.+)\\. Applies to /btw and messages sent after this turn$",replace:"\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1\uFF08\u5957\u7528\u65BC /btw \u8207\u4E0B\u4E00\u8F2A\u8A0A\u606F\uFF09"},{pattern:"^Select model, current: (.+)$",replace:"\u9078\u64C7\u6A21\u578B\uFF0C\u76EE\u524D\uFF1A$1"},{pattern:"^(\\d+)s ago$",replace:"$1 \u79D2\u524D"},{pattern:"^(\\d+)m ago$",replace:"$1 \u5206\u9418\u524D"},{pattern:"^(\\d+)h ago$",replace:"$1 \u5C0F\u6642\u524D"},{pattern:"^(\\d+)d ago$",replace:"$1 \u5929\u524D"},{pattern:"^Just now$",flags:"i",replace:"\u525B\u525B"},{pattern:"^(\\d+) results?$",replace:"$1 \u7B46\u7D50\u679C"},{pattern:"^(\\d+) items?$",replace:"$1 \u500B\u9805\u76EE"},{pattern:"^(\\d+) errors?$",replace:"$1 \u500B\u932F\u8AA4"},{pattern:"^(\\d+) warnings?$",replace:"$1 \u500B\u8B66\u544A"},...no],pluginUi:{"brand.subtitle":"\u5168\u57DF\u6D1E\u5BDF\u8207\u5149\u5B78\u7A1C\u93E1\u5DE5\u4F5C\u53F0 \xB7 \u66F4\u65B0\u65BC {time}","topbar.theme":"\u4E3B\u984C: {theme}","topbar.refresh":"\u91CD\u65B0\u6574\u7406","topbar.refreshing":"\u66F4\u65B0\u4E2D...","tab.overview":"\u5168\u57DF\u7E3D\u89BD","tab.monitor":"\u5074\u908A\u5DE5\u4F5C\u8259","tab.quota":"\u6A21\u578B\u8207\u984D\u5EA6","tab.analytics":"\u5168\u57DF\u7E3D\u89BD","tab.search":"\u5C0D\u8A71\u4E2D\u5FC3","tab.hooks":"\u57F7\u884C\u8A3A\u65B7","tab.settings":"\u504F\u597D\u8A2D\u5B9A","settings.appearance.title":"\u8996\u89BA\u4E3B\u984C\u8207\u52D5\u6548\u8A2D\u5B9A","settings.appearance.theme":"\u4ECB\u9762\u914D\u8272\u4E3B\u984C","settings.appearance.theme.desc":"5 \u5957\u5149\u5B78\u98A8\u683C\u4E3B\u984C\uFF0C\u652F\u63F4\u5373\u6642\u9810\u89BD\u5207\u63DB\u4E26\u540C\u6B65\u81F3\u684C\u9762\u4E3B\u4ECB\u9762","settings.theme.obsidian":"\u661F\u8755\u66DC\u77F3","settings.theme.crystal":"\u51B0\u5DDD\u7409\u7483","settings.theme.host":"\u8DDF\u96A8\u7CFB\u7D71","settings.i18n.title":"\u4ECB\u9762\u8A9E\u8A00\u8207\u5168\u91CF\u7FFB\u8B6F","settings.i18n.enabled":"\u555F\u7528\u5168\u57DF\u6F22\u5316\u8207\u591A\u8A9E\u8A00\u5207\u63DB","settings.i18n.enabled.desc":"\u96F6\u4FB5\u5165\u3001100% \u53EF\u9006\u5373\u6642\u7FFB\u8B6F\uFF0C\u6DB5\u84CB\u5074\u6B04\u3001\u7CFB\u7D71\u8A2D\u5B9A\u8207\u4E0B\u62C9\u9078\u9805\uFF1B\u95DC\u9589\u5F8C\u7ACB\u5373\u9084\u539F\u539F\u7248\u4ECB\u9762","settings.i18n.hostUi":"\u7FFB\u8B6F Antigravity \u4E3B\u4ECB\u9762\u8207\u7CFB\u7D71\u8A2D\u5B9A","settings.i18n.hostUi.desc":"\u5168\u9762\u7FFB\u8B6F\u9078\u55AE\u3001\u7CFB\u7D71\u8A2D\u5B9A\u3001\u4E0B\u62C9\u9078\u9805\u3001\u9810\u7559\u6587\u5B57\u8207\u6C23\u6CE1\uFF0C\u56B4\u683C\u8DF3\u904E\u7A0B\u5F0F\u78BC\u8207\u5C0D\u8A71\u6B63\u6587","settings.i18n.pluginUi":"\u540C\u6B65\u5207\u63DB\u5916\u639B\u5DE5\u4F5C\u53F0\u8A9E\u8A00","settings.i18n.pluginUi.desc":"\u8B93 Agy Prism Suite \u770B\u677F\u5206\u9801\u8207\u8A2D\u5B9A\u9762\u677F\u540C\u6B65\u5207\u63DB\u70BA\u6240\u9078\u8A9E\u8A00","settings.i18n.lang":"\u76EE\u524D\u4ECB\u9762\u8A9E\u8A00","settings.i18n.lang.desc":"\u652F\u63F4\u7C21\u9AD4\u4E2D\u6587\u3001\u7E41\u9AD4\u4E2D\u6587\u3001\u82F1\u6587\uFF0C\u4E26\u81EA\u52D5\u5075\u6E2C\u672C\u6A5F\u64F4\u5145\u8A9E\u8A00\u5305","settings.i18n.future":"\u9810\u7559\u5176\u4ED6\u8A9E\u8A00\u64F4\u5145\u5165\u53E3\u8207\u81EA\u8A02\u8A9E\u8A00\u5305","settings.i18n.exportBtn":"\u532F\u51FA\u81EA\u8A02\u8A9E\u8A00\u5305\u7BC4\u672C","settings.layer1.title":"\u6838\u5FC3\u76E3\u63A7\u8207\u8CC7\u6599\u6A21\u7D44","settings.autoTitle.title":"\u5C0D\u8A71\u81EA\u52D5\u547D\u540D\u5F15\u64CE\uFF08\u6A21\u578B / \u601D\u8003\u7B49\u7D1A / \u81EA\u8A02\u898F\u5247\uFF09","settings.fastSuite.title":"agy-fast \u7A0B\u5F0F\u78BC\u52A0\u901F\u5F15\u64CE\u8207\u7248\u672C\u540C\u6B65","settings.layer2.title":"\u684C\u9762\u9AD4\u9A57\u589E\u5F37\u8207\u5BF5\u7269\u4F34\u4FB6"}};var Qo=[Bt,Ft,Rt];var io=new Map(Qo.map(s=>[s.code,s])),so=new WeakMap;function ao(s){!s||typeof s.code!="string"||!s.code.trim()||io.set(s.code.trim(),{...s,code:s.code.trim()})}function ro(s){let e=(s||"").trim(),o=io.get(e);if(o)return o;let n=e.toLowerCase();return n.startsWith("zh-tw")||n.startsWith("zh-hk")||n.startsWith("zh-mo")||n.includes("hant")?Ft:n.startsWith("zh")?Bt:Rt}function Zo(s){let e=so.get(s);if(e)return e;let o=[];for(let n of s.patterns||[])try{o.push({rx:new RegExp(n.pattern,n.flags||""),replace:n.replace})}catch{}return so.set(s,o),o}function It(s,e){if(!e||!s)return s;let o=e.exact,n=o&&Object.keys(o).length>0,t=Zo(e);if(!n&&t.length===0)return s;let i=s.trim();if(!i||i.length>240)return s;if(n&&Object.prototype.hasOwnProperty.call(o,i)){let a=o[i];return a&&a!==i?s.replace(i,a):s}for(let{rx:a,replace:r}of t)if(a.test(i)){let l=i.replace(a,r);if(l&&l!==i)return s.replace(i,l)}return s}var Jo="agy-prism-l2-ctx-menu",en="agy-prism-l2-rename-dialog";function lt(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function Oe(s){return navigator.clipboard?.writeText?(navigator.clipboard.writeText(s).catch(()=>{lo(s)}),!0):lo(s)}function lo(s){try{let e=document.createElement("textarea");e.value=s,e.style.cssText="position:fixed;left:-9999px;top:-9999px;opacity:0;",document.body.appendChild(e),e.focus(),e.select();let o=document.execCommand("copy");return e.remove(),o}catch{return!1}}function co(s){let e=s?"rgba(18, 21, 30, 0.96)":"rgba(255, 255, 255, 0.98)",o=s?"rgba(255, 255, 255, 0.12)":"rgba(15, 23, 42, 0.14)",n=s?"#eceff6":"#0f172a",t=s?"#8a95ab":"#64748b";return`
    *, *::before, *::after { box-sizing: border-box; }
    .menu {
      position: fixed;
      pointer-events: auto;
      min-width: 212px;
      max-width: 290px;
      padding: 6px;
      border-radius: 13px;
      background: ${e};
      border: 1px solid ${o};
      box-shadow: 0 20px 48px rgba(0, 0, 0, ${s?"0.60":"0.18"});
      color: ${n};
      font: 500 12px/1.35 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      backdrop-filter: blur(18px);
      animation: prismCtxPop 110ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes prismCtxPop {
      from { opacity: 0; transform: scale(0.96) translateY(-3px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
    .menu-header {
      padding: 4px 9px 6px;
      font-size: 10.5px;
      font-weight: 700;
      color: ${t};
      letter-spacing: 0.02em;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    button.item {
      width: 100%;
      border: none;
      background: transparent;
      color: ${n};
      padding: 6.5px 9.5px;
      border-radius: 8px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font: inherit;
      text-align: left;
      transition: background 100ms ease, color 100ms ease;
    }
    button.item:hover {
      background: ${s?"rgba(45, 212, 191, 0.16)":"rgba(13, 148, 136, 0.11)"};
      color: ${s?"#5eead4":"#0f766e"};
    }
    button.item.is-danger:hover {
      background: rgba(244, 63, 94, 0.16);
      color: ${s?"#fda4af":"#be123c"};
    }
    .hint {
      font-size: 10.5px;
      color: ${t};
      flex-shrink: 0;
    }
    hr {
      border: none;
      border-top: 1px solid ${o};
      margin: 4px 2px;
    }
    .menu-foot {
      padding: 4px 9px 2px;
      font-size: 10px;
      color: ${t};
      opacity: 0.85;
    }
    .rename-box {
      position: fixed;
      pointer-events: auto;
      width: 320px;
      padding: 12px;
      border-radius: 14px;
      background: ${e};
      border: 1px solid ${o};
      box-shadow: 0 22px 54px rgba(0, 0, 0, ${s?"0.65":"0.22"});
      color: ${n};
      font: 500 12.5px/1.4 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
    }
    .rename-title {
      font-weight: 700;
      margin-bottom: 8px;
      font-size: 12.5px;
    }
    .rename-input {
      width: 100%;
      padding: 7px 10px;
      border-radius: 8px;
      border: 1px solid ${o};
      background: ${s?"rgba(255,255,255,0.06)":"#f8fafc"};
      color: ${n};
      font: inherit;
      outline: none;
      margin-bottom: 9px;
    }
    .rename-input:focus {
      border-color: #2dd4bf;
    }
    .rename-actions {
      display: flex;
      justify-content: flex-end;
      gap: 7px;
    }
    .rename-btn {
      border: 1px solid ${o};
      background: transparent;
      color: ${n};
      padding: 5px 11px;
      border-radius: 8px;
      cursor: pointer;
      font: inherit;
      font-size: 11.5px;
    }
    .rename-btn.primary {
      background: #0d9488;
      border-color: #0d9488;
      color: #ffffff;
      font-weight: 600;
    }
  `}function tn(s){let e=s.closest("a[href]");if(e){let n=e.getAttribute("href")||"";if(n.startsWith("file://"))try{return decodeURIComponent(n.replace(/^file:\/\//,"").split("#")[0].split("?")[0])}catch{return n.replace(/^file:\/\//,"").split("#")[0]}}let o=s.closest("code");if(o&&!o.closest("pre")){let n=(o.textContent||"").trim();if(/^(\/[A-Za-z0-9._\-\/]+|[A-Za-z]:\\[^\s]+)$/.test(n)&&n.length>=4&&n.length<=260)return n.split("#")[0]}return null}function on(s){let e=s;for(;e&&e!==document.body;){let o=window.getComputedStyle(e);if((o.overflowY==="auto"||o.overflowY==="scroll")&&e.scrollHeight>e.clientHeight+40)return e;e=e.parentElement}return document.scrollingElement}function nn(s){let e=s.querySelector('a[href*="/c/"]')||s.closest('a[href*="/c/"]'),n=(e?.getAttribute("href")||"").match(/\/c\/([a-zA-Z0-9_-]+)/);if(!n)return null;let t=n[1],a=((s.querySelector('[data-testid="conversation-title"], span.truncate, p.truncate')||e||s).textContent||"").replace(/\s+/g," ").trim(),r=s.querySelector('[data-testid="conversation-pin-button"]'),l=`${r?.getAttribute("aria-label")||""} ${r?.getAttribute("title")||""}`.toLowerCase(),c=l.includes("unpin")||l.includes("\u53D6\u6D88\u7F6E\u9876")||r?.getAttribute("aria-pressed")==="true",p=s.querySelector('button[data-testid="conversation-kebab"]');return{conversationId:t,title:a||t.slice(0,8),isPinned:c,kebabBtn:p}}function sn(s){return!!(s.closest('textarea, input, select, [contenteditable="true"], [data-lexical-editor="true"], [data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]')||s.closest("#agy-prism-l2-ctx-menu, #agy-prism-l2-rename-dialog, #agy-prism-l2-popover, #agy-prism-l2-model-lab, #agy-prism-l2-mascot, [data-agy-prism-inline-bar]"))}var ct=class{constructor(e){this.cb=e;let o=(n,t,i,a)=>{n.addEventListener(t,i,a),this.disposers.push(()=>n.removeEventListener(t,i,a))};o(document,"contextmenu",n=>this.handleContextMenu(n),!0),o(document,"pointerdown",n=>{let t=n.target;this.openMenuHost&&t!==this.openMenuHost&&!this.openMenuHost.contains(t)&&this.closeMenu(),this.openRenameHost&&t!==this.openRenameHost&&!this.openRenameHost.contains(t)&&this.closeRename()},!0),o(document,"keydown",n=>{n.key==="Escape"&&(this.closeMenu(),this.closeRename())}),o(window,"blur",()=>this.closeAll()),o(window,"resize",()=>this.closeAll()),o(window,"wheel",()=>this.closeMenu(),{passive:!0,capture:!0})}openMenuHost=null;openRenameHost=null;disposers=[];toast(e){this.cb.onShowToast?.(e)}closeMenu(){this.openMenuHost?.remove(),this.openMenuHost=null}closeRename(){this.openRenameHost?.remove(),this.openRenameHost=null}closeAll(){this.closeMenu(),this.closeRename()}openInlineRenameDialog(e,o,n,t){this.closeAll();let i=document.createElement("div");i.id=en,i.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483610;";let a=i.attachShadow({mode:"open"}),r=Math.max(12,Math.min(n,window.innerWidth-336)),l=Math.max(12,Math.min(t,window.innerHeight-140));a.innerHTML=`
      <style>${co(this.cb.isDark())}</style>
      <div class="rename-box" style="left:${r}px;top:${l}px;">
        <div class="rename-title">\u270F\uFE0F \u91CD\u547D\u540D\u5BF9\u8BDD</div>
        <input class="rename-input" type="text" value="${lt(o)}" placeholder="\u8F93\u5165\u65B0\u7684\u5BF9\u8BDD\u6807\u9898..." />
        <div class="rename-actions">
          <button type="button" class="rename-btn cancel">\u53D6\u6D88</button>
          <button type="button" class="rename-btn primary save">\u4FDD\u5B58\u6807\u9898</button>
        </div>
      </div>
    `,document.body.appendChild(i),this.openRenameHost=i;let c=a.querySelector(".rename-input"),p=()=>{let d=c?.value.trim()||"";d&&d!==o&&(this.cb.onSessionAction({conversationId:e,title:d}),this.toast(`\u5DF2\u63D0\u4EA4\u91CD\u547D\u540D\uFF1A${d}`)),this.closeRename()};a.querySelector(".cancel")?.addEventListener("click",()=>this.closeRename()),a.querySelector(".save")?.addEventListener("click",p),c?.addEventListener("keydown",d=>{d.key==="Enter"?(d.preventDefault(),p()):d.key==="Escape"&&(d.preventDefault(),this.closeRename())}),window.setTimeout(()=>{c?.focus(),c?.select()},20)}renderMenu(e,o,n){this.closeMenu();let t=document.createElement("div");t.id=Jo,t.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483605;";let i=t.attachShadow({mode:"open"}),a=e.map((l,c)=>l.divider?"<hr />":l.header?`<div class="menu-header">${lt(l.header)}</div>`:`<button type="button" class="item ${l.danger?"is-danger":""}" data-idx="${c}"><span>${lt(l.label||"")}</span>${l.hint?`<span class="hint">${lt(l.hint)}</span>`:""}</button>`).join("");i.innerHTML=`
      <style>${co(this.cb.isDark())}</style>
      <div class="menu" style="left:${o}px;top:${n}px;visibility:hidden;">
        ${a}
        <div class="menu-foot">\u63D0\u793A\uFF1A\u6309\u4F4F Shift + \u53F3\u952E\u6253\u5F00\u539F\u751F\u83DC\u5355</div>
      </div>
    `,document.body.appendChild(t),this.openMenuHost=t;let r=i.querySelector(".menu");if(r){let l=r.getBoundingClientRect(),c=Math.max(8,Math.min(o,window.innerWidth-l.width-10)),p=Math.max(8,Math.min(n,window.innerHeight-l.height-10));r.style.left=`${c}px`,r.style.top=`${p}px`,r.style.visibility="visible",r.addEventListener("click",d=>{let m=d.target?.closest("button[data-idx]");if(!m)return;let h=Number(m.dataset.idx),g=e[h];this.closeMenu(),g?.run?.()})}}handleContextMenu(e){if(e.shiftKey)return;let o=e.target;if(!o||sn(o))return;let n=o.closest('[data-testid="conversation-row-sidebar"]');if(n){let i=nn(n);if(!i)return;e.preventDefault(),e.stopPropagation(),this.renderMenu(this.buildSidebarMenu(i,e.clientX,e.clientY),e.clientX,e.clientY);return}if(o.closest('aside, nav, header, .surface-composer-card, [data-testid="agent-input-box"], [data-testid="sidebar"]'))return;let t=this.buildContentMenu(o);!t||t.length===0||(e.preventDefault(),e.stopPropagation(),this.renderMenu(t,e.clientX,e.clientY))}buildSidebarMenu(e,o,n){return[{header:`\u5BF9\u8BDD \xB7 ${e.title.length>22?`${e.title.slice(0,22)}\u2026`:e.title}`},{label:e.isPinned?"\u{1F4CC} \u53D6\u6D88\u7F6E\u9876\u5BF9\u8BDD":"\u{1F4CC} \u7F6E\u9876\u5BF9\u8BDD",hint:"Pin",run:()=>{this.cb.onSessionAction({conversationId:e.conversationId,pinned:!e.isPinned}),this.toast(e.isPinned?"\u5DF2\u53D6\u6D88\u7F6E\u9876":"\u5DF2\u7F6E\u9876\u5BF9\u8BDD")}},{label:"\u2B50 \u6807\u8BB0\u661F\u6807",hint:"Star",run:()=>{this.cb.onSessionAction({conversationId:e.conversationId,starred:!0}),this.toast("\u5DF2\u6DFB\u52A0\u661F\u6807")}},{label:"\u270F\uFE0F \u5FEB\u901F\u91CD\u547D\u540D...",hint:"\u7F16\u8F91",run:()=>this.openInlineRenameDialog(e.conversationId,e.title,o,n)},{label:"\u2728 AI \u4E00\u952E\u667A\u80FD\u8D77\u540D",hint:"\u81EA\u52A8",run:()=>{this.cb.onAutoTitleAction({conversationId:e.conversationId,action:"apply"}),this.toast("\u6B63\u5728\u4F7F\u7528 AI \u751F\u6210\u6807\u9898...")}},{label:"\u{1F512} \u5207\u6362\u81EA\u52A8\u6807\u9898\u9501",hint:"\u9632\u8986\u76D6",run:()=>{this.cb.onAutoTitleAction({conversationId:e.conversationId,action:"toggle_lock"}),this.toast("\u5DF2\u5207\u6362\u81EA\u52A8\u6807\u9898\u9501\u72B6\u6001")}},{divider:!0},{label:"\u{1F4CB} \u590D\u5236\u5BF9\u8BDD\u6807\u9898",run:()=>{Oe(e.title),this.toast("\u5DF2\u590D\u5236\u5BF9\u8BDD\u6807\u9898")}},{label:"\u{1F517} \u590D\u5236\u5BF9\u8BDD ID",hint:e.conversationId.slice(0,6),run:()=>{Oe(e.conversationId),this.toast(`\u5DF2\u590D\u5236 ID\uFF1A${e.conversationId}`)}},{divider:!0},{label:"\u{1F4E6} \u5F52\u6863\u6B64\u5BF9\u8BDD",danger:!0,run:()=>{this.cb.onSessionAction({conversationId:e.conversationId,archived:!0}),this.toast("\u5DF2\u5F52\u6863\u5BF9\u8BDD")}},...e.kebabBtn?[{label:"\u22EF \u5C55\u5F00\u539F\u751F\u66F4\u591A\u83DC\u5355",run:()=>e.kebabBtn?.click()}]:[]]}buildContentMenu(e){let o=(window.getSelection()?.toString()||"").trim(),n=tn(e),t=e.closest("pre");if(n){let l=n.split(/[\\/]/).pop()||n;return[{header:`\u6587\u4EF6 \xB7 ${l}`},{label:"\u{1F4C2} \u5728 Finder \u4E2D\u663E\u793A",hint:"\u5B9A\u4F4D",run:()=>this.cb.onOpenLocalFile({filePath:n,reveal:!0})},{label:"\u2197 \u7528\u9ED8\u8BA4\u5E94\u7528\u6253\u5F00",hint:"\u6253\u5F00",run:()=>this.cb.onOpenLocalFile({filePath:n,reveal:!1})},{divider:!0},{label:"\u{1F4CB} \u590D\u5236\u5B8C\u6574\u8DEF\u5F84",run:()=>{Oe(n),this.toast("\u5DF2\u590D\u5236\u5B8C\u6574\u8DEF\u5F84")}},{label:"\u{1F3F7}\uFE0F \u590D\u5236\u6587\u4EF6\u540D",run:()=>{Oe(l),this.toast(`\u5DF2\u590D\u5236 ${l}`)}},{label:"\u{1F4AC} \u5F15\u7528\u8DEF\u5F84\u5230\u8F93\u5165\u6846",hint:"@\u5F15\u7528",run:()=>{this.cb.onFillComposer(`@${n} `,"append")}}]}if(t&&o.length===0){let l=(t.innerText||t.textContent||"").trim(),d=(t.querySelector("code")?.className||"").match(/language-([a-zA-Z0-9_-]+)/)?.[1]||"",m=t.parentElement?.classList.contains("agy-prism-code-folded");return[{header:`\u4EE3\u7801\u5757${d?` \xB7 ${d}`:""}`},{label:"\u{1F4CB} \u590D\u5236\u4EE3\u7801\u5757\u5185\u5BB9",hint:"\u2318C",run:()=>{Oe(l),this.toast("\u5DF2\u590D\u5236\u4EE3\u7801\u5757")}},{label:"\u{1F4AC} \u5F15\u7528\u6B64\u4EE3\u7801\u5757\u8FFD\u95EE",hint:"\u5F15\u7528",run:()=>{let h=l.slice(0,1200);this.cb.onFillComposer(`
\`\`\`${d}
${h}
\`\`\`
`,"append")}},{label:"\u2726 \u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE\u6B64\u4EE3\u7801",hint:"\u4FA7\u680F",run:()=>{this.cb.onFillComposer(`/btw \u8BF7\u89E3\u91CA\u8FD9\u6BB5${d?` ${d}`:""} \u4EE3\u7801\u7684\u5173\u952E\u903B\u8F91\uFF1A
\`\`\`${d}
${l.slice(0,600)}
\`\`\``,"append")}},{label:"\u{1F50D} \u5BA1\u67E5\u5E76\u4F18\u5316\u6B64\u4EE3\u7801",run:()=>{this.cb.onFillComposer(`\u8BF7\u5BA1\u67E5\u8FD9\u6BB5\u4EE3\u7801\u662F\u5426\u5B58\u5728\u9690\u60A3\u5E76\u7ED9\u51FA\u7CBE\u7B80\u4F18\u5316\u5EFA\u8BAE\uFF1A
\`\`\`${d}
${l.slice(0,800)}
\`\`\``,"append")}},{divider:!0},{label:m?"\u2195 \u5C55\u5F00\u5F53\u524D\u4EE3\u7801\u5757":"\u2195 \u6298\u53E0\u5F53\u524D\u4EE3\u7801\u5757",run:()=>{t.parentElement?.classList.toggle("agy-prism-code-folded")}}]}if(o.length>0)return[{header:`\u9009\u4E2D \xB7 \u300C${o.replace(/\s+/g," ").slice(0,22)}${o.length>22?"\u2026":""}\u300D`},{label:"\u{1F4CB} \u590D\u5236\u9009\u4E2D\u6587\u672C",hint:"\u2318C",run:()=>{Oe(o),this.toast("\u5DF2\u590D\u5236\u9009\u4E2D\u6587\u672C")}},{label:"\u2726 \u7528 /btw \u4FA7\u8FB9\u8FFD\u95EE",hint:"\u4E0D\u6253\u65AD\u4E3B\u7EBF",run:()=>{let c=document.querySelector('[data-testid="selection-btw-button"]');c?c.click():this.cb.onFillComposer(`/btw \u5173\u4E8E\u300C${o.slice(0,180)}\u300D\uFF1A`,"append")}},{label:"\u{1F4AC} \u5F15\u7528\u5230\u8F93\u5165\u6846",run:()=>this.cb.onFillComposer(`> ${o.slice(0,320).replace(/\n/g,`
> `)}

`,"append")},{label:"\u{1F4A1} \u89E3\u91CA\u8FD9\u6BB5\u5185\u5BB9",run:()=>this.cb.onFillComposer(`\u8BF7\u7528\u7B80\u660E\u4E2D\u6587\u89E3\u91CA\u4E0B\u9762\u8FD9\u6BB5\u5185\u5BB9\uFF1A
> ${o.slice(0,320)}
`,"append")},{divider:!0},{label:"\u{1F4D0} \u586B\u5165 /plan \u5236\u5B9A\u65B9\u6848",run:()=>this.cb.onFillComposer("/plan ","replace_if_empty")},{label:"\u{1F9E0} \u586B\u5165 /learn \u6C89\u6DC0\u7ECF\u9A8C",run:()=>this.cb.onFillComposer("/learn ","replace_if_empty")},{label:"\u{1F3AF} \u586B\u5165 /grill-me \u6DF1\u5EA6\u8BBF\u8C08",run:()=>this.cb.onFillComposer("/grill-me ","replace_if_empty")}];let i=e.closest('[data-testid*="message"], [data-testid*="turn"], article, .prose, main');if(!i)return null;let a=on(i),r=(i.innerText||"").trim();return[{header:"\u5F53\u524D\u5BF9\u8BDD\u5FEB\u6377\u64CD\u4F5C"},{label:"\u2726 \u53D1\u8D77 /btw \u4FA7\u8FB9\u8FFD\u95EE",hint:"\u4FA7\u680F",run:()=>this.cb.onFillComposer("/btw ","replace_if_empty")},{label:"\u26A1 \u4E00\u952E\u5B89\u5168\u538B\u7F29\u4E0A\u4E0B\u6587",hint:"/compact",run:()=>this.cb.onTriggerCompact()},...r.length>0&&r.length<3e4?[{label:"\u{1F4CB} \u590D\u5236\u6574\u5757\u5BF9\u8BDD\u5185\u5BB9",run:()=>{Oe(r),this.toast("\u5DF2\u590D\u5236\u5F53\u524D\u6D88\u606F\u5185\u5BB9")}}]:[],{divider:!0},{label:"\u2B06 \u6EDA\u52A8\u5230\u5BF9\u8BDD\u9876\u90E8",run:()=>a?.scrollTo({top:0,behavior:"smooth"})},{label:"\u2B07 \u6EDA\u52A8\u5230\u6700\u65B0\u6D88\u606F",run:()=>{a&&a.scrollTo({top:a.scrollHeight,behavior:"smooth"})}}]}destroy(){for(this.closeAll();this.disposers.length>0;)try{this.disposers.pop()?.()}catch{}}};var po=["aria-label","title","placeholder","data-placeholder","aria-placeholder","data-tooltip","aria-valuetext"],ho="data-agy-prism-model-trigger",an=["script","style","noscript","template","svg","canvas","pre","code","kbd","samp","var","textarea",'[contenteditable="true"]','[contenteditable=""]',"[data-lexical-editor]",".monaco-editor",".xterm",".cm-editor",".ProseMirror",".prose",".markdown",".markdown-body",'[data-testid*="markdown"]','[data-testid*="message-content"]','[data-testid*="code-block"]',"[data-agy-prism-inline-monitor]","#agy-prism-l2-popover-host","#agy-prism-l2-mlab-host","#agy-prism-l2-hold-host","#agy-prism-l2-ctxmenu-host","#agy-prism-l2-mascot-host"].join(","),zt=["script","style","noscript","template","svg","canvas","pre","code",".monaco-editor",".xterm",".cm-editor","[data-agy-prism-inline-monitor]","#agy-prism-l2-popover-host","#agy-prism-l2-mlab-host","#agy-prism-l2-hold-host","#agy-prism-l2-ctxmenu-host","#agy-prism-l2-mascot-host"].join(",");function rn(s){if(!s)return!1;let e=!!(s.exact&&Object.keys(s.exact).length>0),o=Array.isArray(s.patterns)&&s.patterns.length>0;return e||o}var dt=class{activePack=null;observer=null;flushTimer=null;pendingRoots=new Set;mutating=!1;origTexts=new WeakMap;lastAppliedTexts=new WeakMap;touchedTexts=new Set;origAttrs=new WeakMap;lastAppliedAttrs=new WeakMap;touchedElements=new Set;preservedTriggers=new Set;apply(e){if(this.clearFlushTimer(),this.pendingRoots.clear(),!rn(e)){this.stopObserver(),this.activePack=null,this.restoreAll();return}this.activePack=e,this.withMutationGuard(()=>{this.retranslateTrackedNodes(),document.body&&this.scanSubtree(document.body),this.pruneDisconnected()}),this.ensureObserver()}destroy(){this.apply(null)}getStats(){return this.pruneDisconnected(),{activeLocale:this.activePack?.code??null,translatedTextCount:this.touchedTexts.size,translatedElementCount:this.touchedElements.size}}withMutationGuard(e){this.mutating=!0;try{e()}finally{this.mutating=!1}}clearFlushTimer(){this.flushTimer!==null&&(window.clearTimeout(this.flushTimer),this.flushTimer=null)}stopObserver(){this.observer&&(this.observer.disconnect(),this.observer=null)}ensureObserver(){this.observer||!document.body||(this.observer=new MutationObserver(e=>{if(!(this.mutating||!this.activePack)){for(let o of e)if(o.type==="childList")for(let n of o.addedNodes)(n.nodeType===Node.ELEMENT_NODE||n.nodeType===Node.TEXT_NODE)&&this.pendingRoots.add(n);else(o.type==="characterData"||o.type==="attributes")&&o.target&&this.pendingRoots.add(o.target);this.pendingRoots.size>0&&this.scheduleFlush()}}),this.observer.observe(document.body,{childList:!0,subtree:!0,characterData:!0,attributes:!0,attributeFilter:[...po]}))}scheduleFlush(){this.flushTimer===null&&(this.flushTimer=window.setTimeout(()=>{if(this.flushTimer=null,!this.activePack||this.pendingRoots.size===0){this.pendingRoots.clear();return}let e=[...this.pendingRoots];this.pendingRoots.clear(),this.withMutationGuard(()=>{for(let o of e)o.isConnected&&(o.nodeType===Node.TEXT_NODE?this.processTextNode(o):o.nodeType===Node.ELEMENT_NODE&&this.scanSubtree(o));this.pruneDisconnected()})},24))}retranslateTrackedNodes(){for(let e of[...this.touchedTexts]){if(!e.isConnected){this.touchedTexts.delete(e);continue}this.processTextNode(e)}for(let e of[...this.touchedElements]){if(!e.isConnected){this.touchedElements.delete(e);continue}this.processElementAttributes(e)}}scanSubtree(e){if(e.closest(zt))return;this.processElementAttributes(e);let o=document.createTreeWalker(e,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:t=>t.nodeType===Node.ELEMENT_NODE&&t.matches(zt)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}),n=o.nextNode();for(;n;)n.nodeType===Node.TEXT_NODE?this.processTextNode(n):n.nodeType===Node.ELEMENT_NODE&&this.processElementAttributes(n),n=o.nextNode()}processTextNode(e){let o=this.activePack;if(!o)return;let n=e.parentElement;if(!n||n.closest(an))return;let t=e.nodeValue??"",i=t.trim();if(!i||i.length>240)return;let a=this.lastAppliedTexts.get(e),r;this.origTexts.has(e)&&a===t?r=this.origTexts.get(e):(r=t,this.origTexts.set(e,r));let l=It(r,o);l!==t&&(e.nodeValue=l),l!==r?(this.lastAppliedTexts.set(e,l),this.touchedTexts.add(e)):(this.lastAppliedTexts.delete(e),this.touchedTexts.delete(e))}processElementAttributes(e){let o=this.activePack;if(!o||e.closest(zt))return;let n=!1,t=this.origAttrs.get(e),i=this.lastAppliedAttrs.get(e);for(let a of po){if(!e.hasAttribute(a))continue;let r=e.getAttribute(a)??"",l=r.trim();if(!l||l.length>240)continue;let c=i?.get(a),p;t?.has(a)&&c===r?p=t.get(a):(p=r,t||(t=new Map,this.origAttrs.set(e,t)),t.set(a,p));let d=It(p,o);d!==r&&(a==="aria-label"&&p.startsWith("Select model")&&!e.hasAttribute("data-testid")&&(e.setAttribute(ho,"1"),this.preservedTriggers.add(e)),e.setAttribute(a,d)),d!==p?(i||(i=new Map,this.lastAppliedAttrs.set(e,i)),i.set(a,d),n=!0):i&&i.delete(a)}n||i&&i.size>0?this.touchedElements.add(e):this.touchedElements.delete(e)}restoreAll(){this.withMutationGuard(()=>{for(let e of this.touchedTexts){if(!e.isConnected)continue;let o=this.origTexts.get(e),n=this.lastAppliedTexts.get(e);o!==void 0&&n!==void 0&&e.nodeValue===n&&(e.nodeValue=o),this.lastAppliedTexts.delete(e)}this.touchedTexts.clear();for(let e of this.touchedElements){if(!e.isConnected)continue;let o=this.origAttrs.get(e),n=this.lastAppliedAttrs.get(e);if(o&&n){for(let[t,i]of n.entries()){let a=o.get(t);a!==void 0&&e.getAttribute(t)===i&&e.setAttribute(t,a)}n.clear()}}this.touchedElements.clear();for(let e of this.preservedTriggers)e.isConnected&&e.removeAttribute(ho);this.preservedTriggers.clear()})}pruneDisconnected(){for(let e of this.touchedTexts)e.isConnected||this.touchedTexts.delete(e);for(let e of this.touchedElements)e.isConnected||this.touchedElements.delete(e);for(let e of this.preservedTriggers)e.isConnected||this.preservedTriggers.delete(e)}};var uo={prism:{rgb:"45, 212, 191",hex:"#2dd4bf",hex2:"#38bdf8",rgb2:"56, 189, 248",fg:"#042f2e"},iris:{rgb:"139, 92, 246",hex:"#8b5cf6",hex2:"#ec4899",rgb2:"236, 72, 153",fg:"#ffffff"},amber:{rgb:"245, 158, 11",hex:"#f59e0b",hex2:"#fb7185",rgb2:"251, 113, 133",fg:"#1c1917"},cobalt:{rgb:"59, 130, 246",hex:"#3b82f6",hex2:"#22d3ee",rgb2:"34, 211, 238",fg:"#ffffff"},model:{rgb:"20, 184, 166",hex:"#14b8a6",hex2:"#a78bfa",rgb2:"167, 139, 250",fg:"#042f2e"}};function ht(s){return uo[s||"prism"]||uo.prism}var bo={obsidian:{isDark:!0,background:"#08090d",foreground:"#eceff6",secondary:"#12151e",secondaryFg:"#dfe5f2",muted:"#171b26",mutedFg:"#96a0b5",placeholder:"#636d83",sidebar:"#0c0e14",sidebarSecondary:"#141824",sidebarMuted:"#8893ab",content:"#08090d",card:"#11141d",cardBorder:"rgba(255, 255, 255, 0.085)",border:"rgba(255, 255, 255, 0.09)",shell:"#0a0c12",glass:"rgba(17, 20, 29, 0.88)",glassBorder:"rgba(255, 255, 255, 0.11)",glassHighlight:"rgba(255, 255, 255, 0.06)",scrim:"rgba(4, 6, 10, 0.72)",onyxFrame:"#0f121a",onyxWell:"#0a0c11",onyxRaised:"#181c28",onyxSelected:"#1f2536",onyxKey:"#1d2230",codeBlockBg:"#0d1018",homeGlow:"radial-gradient(ellipse 68% 42% at 50% 0%, rgba(139, 92, 246, 0.14), transparent 72%)",composerBg:"#12151f",composerBorder:"rgba(255, 255, 255, 0.11)",composerFocusBorder:"rgba(139, 92, 246, 0.58)",scrollThumb:"rgba(148, 163, 184, 0.24)",scrollThumbHover:"rgba(148, 163, 184, 0.42)"},pine:{isDark:!0,background:"#0b1211",foreground:"#e4f0ec",secondary:"#121d1b",secondaryFg:"#d6e7e1",muted:"#172623",mutedFg:"#8ba89f",placeholder:"#5c7870",sidebar:"#0e1715",sidebarSecondary:"#162421",sidebarMuted:"#7f9d94",content:"#0b1211",card:"#111c1a",cardBorder:"rgba(94, 234, 212, 0.12)",border:"rgba(94, 234, 212, 0.11)",shell:"#0c1413",glass:"rgba(16, 28, 25, 0.88)",glassBorder:"rgba(94, 234, 212, 0.15)",glassHighlight:"rgba(94, 234, 212, 0.06)",scrim:"rgba(4, 11, 10, 0.72)",onyxFrame:"#101b19",onyxWell:"#09100f",onyxRaised:"#182825",onyxSelected:"#1d332e",onyxKey:"#1a2c28",codeBlockBg:"#0d1715",homeGlow:"radial-gradient(ellipse 68% 42% at 50% 0%, rgba(45, 212, 191, 0.14), transparent 72%)",composerBg:"#121f1c",composerBorder:"rgba(94, 234, 212, 0.16)",composerFocusBorder:"rgba(45, 212, 191, 0.56)",scrollThumb:"rgba(94, 234, 212, 0.22)",scrollThumbHover:"rgba(94, 234, 212, 0.40)"},aurora:{isDark:!0,background:"#090d1b",foreground:"#edf2ff",secondary:"#121932",secondaryFg:"#dce6ff",muted:"#182240",mutedFg:"#96a8cf",placeholder:"#63769f",sidebar:"#0c1224",sidebarSecondary:"#15203b",sidebarMuted:"#899dc8",content:"#090d1b",card:"#111930",cardBorder:"rgba(125, 211, 252, 0.14)",border:"rgba(139, 92, 246, 0.16)",shell:"#0b1020",glass:"rgba(17, 25, 48, 0.88)",glassBorder:"rgba(125, 211, 252, 0.18)",glassHighlight:"rgba(167, 139, 250, 0.08)",scrim:"rgba(5, 8, 20, 0.74)",onyxFrame:"#10182e",onyxWell:"#080c19",onyxRaised:"#182342",onyxSelected:"#202e56",onyxKey:"#1b2749",codeBlockBg:"#0d1428",homeGlow:"radial-gradient(ellipse 55% 44% at 32% 0%, rgba(56, 189, 248, 0.16), transparent 68%), radial-gradient(ellipse 55% 44% at 72% 0%, rgba(167, 139, 250, 0.16), transparent 68%)",composerBg:"#121b35",composerBorder:"rgba(125, 211, 252, 0.20)",composerFocusBorder:"rgba(56, 189, 248, 0.62)",scrollThumb:"rgba(125, 211, 252, 0.25)",scrollThumbHover:"rgba(167, 139, 250, 0.44)"},crystal:{isDark:!1,background:"#f5f8fc",foreground:"#0f172a",secondary:"#ebf1f8",secondaryFg:"#1e293b",muted:"#e4ecf6",mutedFg:"#475569",placeholder:"#94a3b8",sidebar:"#eef3f9",sidebarSecondary:"#e2ebf5",sidebarMuted:"#64748b",content:"#f5f8fc",card:"#ffffff",cardBorder:"rgba(15, 23, 42, 0.09)",border:"rgba(15, 23, 42, 0.09)",shell:"#eff4fa",glass:"rgba(255, 255, 255, 0.88)",glassBorder:"rgba(15, 23, 42, 0.10)",glassHighlight:"rgba(255, 255, 255, 0.72)",scrim:"rgba(15, 23, 42, 0.24)",onyxFrame:"#edf2f8",onyxWell:"#e4ebf4",onyxRaised:"#ffffff",onyxSelected:"#dbeafe",onyxKey:"#e9eff7",codeBlockBg:"#eff4fa",homeGlow:"radial-gradient(ellipse 68% 40% at 50% 0%, rgba(56, 189, 248, 0.14), transparent 72%)",composerBg:"#ffffff",composerBorder:"rgba(15, 23, 42, 0.12)",composerFocusBorder:"rgba(14, 165, 233, 0.54)",scrollThumb:"rgba(100, 116, 139, 0.26)",scrollThumbHover:"rgba(100, 116, 139, 0.46)"}};function go(s,e){let o=document.documentElement,n=document.body,t=n.classList.contains("theme-dark"),i=n.classList.contains("theme-light"),a=o.getAttribute("data-agy-prism-host-theme"),r=o.style.colorScheme;if(!e||s==="host")return o.removeAttribute("data-agy-prism-host-theme"),()=>{};let l=bo[s];return l&&(o.setAttribute("data-agy-prism-host-theme",s),o.style.colorScheme=l.isDark?"dark":"light",n.classList.toggle("theme-dark",l.isDark),n.classList.toggle("theme-light",!l.isDark)),()=>{a!==null?o.setAttribute("data-agy-prism-host-theme",a):o.removeAttribute("data-agy-prism-host-theme"),o.style.colorScheme=r,n.classList.toggle("theme-dark",t),n.classList.toggle("theme-light",i)}}function fo(s,e,o){let n=ht(e),t=`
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
      border: 1px solid rgba(${n.rgb}, 0.35);
      background: rgba(${n.rgb}, 0.10);
      color: inherit;
      font-size: 11px;
      cursor: pointer;
    }
    .agy-prism-code-fold-btn:hover {
      background: rgba(${n.rgb}, 0.22);
    }
  `;if(!o||s==="host")return t;let i=bo[s];return i?`
    ${t}
    :root,
    html,
    body {
      color-scheme: ${i.isDark?"dark":"light"} !important;
      --background: ${i.background} !important;
      --foreground: ${i.foreground} !important;
      --primary: ${n.hex} !important;
      --primary-foreground: ${n.fg} !important;
      --secondary: ${i.secondary} !important;
      --secondary-foreground: ${i.secondaryFg} !important;
      --muted: ${i.muted} !important;
      --muted-foreground: ${i.mutedFg} !important;
      --placeholder: ${i.placeholder} !important;
      --sidebar: ${i.sidebar} !important;
      --color-sidebar: ${i.sidebar} !important;
      --sidebar-secondary: ${i.sidebarSecondary} !important;
      --sidebar-muted: ${i.sidebarMuted} !important;
      --content: ${i.content} !important;
      --card: ${i.card} !important;
      --card-border: ${i.cardBorder} !important;
      --border: ${i.border} !important;
      --shell: ${i.shell} !important;
      --glass: ${i.glass} !important;
      --glass-border: ${i.glassBorder} !important;
      --glass-highlight: ${i.glassHighlight} !important;
      --scrim: ${i.scrim} !important;
      --onyx-frame: ${i.onyxFrame} !important;
      --onyx-well: ${i.onyxWell} !important;
      --onyx-raised: ${i.onyxRaised} !important;
      --onyx-selected: ${i.onyxSelected} !important;
      --onyx-key: ${i.onyxKey} !important;
      --editor-code-block-background: ${i.codeBlockBg} !important;
      --home-glow: ${i.homeGlow} !important;
      --link: ${n.hex} !important;
      --ring: ${n.hex} !important;
      --agy-prism-accent-rgb: ${n.rgb};
    }

    html,
    body {
      background-color: ${i.background} !important;
      color: ${i.foreground} !important;
    }

    .surface-composer-card {
      background-color: ${i.composerBg} !important;
      border-color: ${i.composerBorder} !important;
      box-shadow: 0 10px 28px rgba(0, 0, 0, ${i.isDark?"0.32":"0.07"}), inset 0 1px 0 rgba(255, 255, 255, ${i.isDark?"0.05":"0.65"}) !important;
      transition: border-color 180ms ease, box-shadow 200ms ease !important;
    }
    .surface-composer-card:focus-within {
      border-color: ${i.composerFocusBorder} !important;
      box-shadow: 0 0 0 1px rgba(${n.rgb}, 0.28), 0 12px 32px rgba(${n.rgb}, ${i.isDark?"0.16":"0.10"}) !important;
    }

    [data-testid="conversation-row-sidebar"]:hover {
      background-color: ${i.onyxRaised} !important;
    }
    [data-testid="conversation-row-sidebar"][aria-current="page"],
    [data-testid="conversation-row-sidebar"][data-active="true"] {
      background-color: ${i.onyxSelected} !important;
    }

    pre {
      background-color: ${i.codeBlockBg} !important;
      border-color: ${i.cardBorder} !important;
    }

    ::selection {
      background: rgba(${n.rgb}, ${i.isDark?"0.34":"0.24"});
    }

    ::-webkit-scrollbar {
      width: 6px;
      height: 6px;
    }
    ::-webkit-scrollbar-track {
      background: transparent;
    }
    ::-webkit-scrollbar-thumb {
      background: ${i.scrollThumb};
      border-radius: 999px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: ${i.scrollThumbHover};
    }
  `:t}var mo="agy-prism-l2-fx-canvas",ln=1200,pt=class{constructor(e){this.opts=e;if(this.accent=ht(e.accentPreset),this.isDark=e.themeMode!=="crystal",this.reducedMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??!1,this.fullMotion=e.motionLevel==="full"&&!this.reducedMotion,!e.enabled||e.motionLevel==="off"||this.reducedMotion)return;document.getElementById(mo)?.remove();let o=document.createElement("canvas");o.id=mo,o.setAttribute("aria-hidden","true"),o.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147482380;",document.body.appendChild(o),this.canvas=o,this.ctx=o.getContext("2d"),this.resize(),this.refreshTargetRects();let n=h=>{let g=performance.now(),v=h.clientX,b=h.clientY,k=this.prevPointerX>-5e3?v-this.prevPointerX:0,y=this.prevPointerY>-5e3?b-this.prevPointerY:0,u=Math.hypot(k,y);if(this.prevPointerX=v,this.prevPointerY=b,this.pointerX=v,this.pointerY=b,this.pointerActive=!0,this.lastActivityMs=g,this.fullMotion&&(this.trail.push({x:v,y:b,ts:g}),this.trail.length>18&&this.trail.shift(),u>7&&this.dust.length<48)){let w=u>24?2:1;for(let $=0;$<w;$++){let L=Math.atan2(y,k)+Math.PI+(Math.random()-.5)*1.4,I=14+Math.random()*28;this.dust.push({x:v+(Math.random()-.5)*6,y:b+(Math.random()-.5)*6,vx:Math.cos(L)*I,vy:Math.sin(L)*I-8,size:1.5+Math.random()*1.6,rot:Math.random()*Math.PI,vrot:(Math.random()-.5)*4,bornMs:g,ttlMs:420+Math.random()*260,useAlt:Math.random()>.45,diamond:Math.random()>.35})}}this.ensureRunning()},t=()=>{this.pointerActive=!1,this.pointerDown=!1,this.lastActivityMs=performance.now(),this.ensureRunning()},i=h=>{if(h.button!==0)return;let g=performance.now();if(this.pointerX=h.clientX,this.pointerY=h.clientY,this.pointerActive=!0,this.pointerDown=!0,this.lastActivityMs=g,this.fullMotion){this.ripples.length>=6&&this.ripples.shift(),this.ripples.push({x:h.clientX,y:h.clientY,startMs:g,durationMs:660,maxRadius:108});let v=10;for(let b=0;b<v&&this.dust.length<64;b++){let k=Math.PI*2*b/v+(Math.random()-.5)*.3,y=42+Math.random()*64;this.dust.push({x:h.clientX,y:h.clientY,vx:Math.cos(k)*y,vy:Math.sin(k)*y,size:2+Math.random()*1.8,rot:k,vrot:(Math.random()-.5)*6,bornMs:g,ttlMs:460+Math.random()*240,useAlt:b%2===1,diamond:!0})}}this.ensureRunning()},a=()=>{this.pointerDown=!1,this.lastActivityMs=performance.now()},r=()=>{this.rectRefreshTimer!==null&&window.clearTimeout(this.rectRefreshTimer),this.rectRefreshTimer=window.setTimeout(()=>{this.rectRefreshTimer=null,this.refreshTargetRects()},140)},l=()=>{this.resize(),r()},c=()=>{document.hidden?this.stopLoop():(this.refreshTargetRects(),this.horizonState==="working"&&this.ensureRunning())},p=()=>{this.pointerActive=!1,this.pointerDown=!1,this.stopLoop()},d=(h,g,v,b)=>{h.addEventListener(g,v,b),this.disposers.push(()=>h.removeEventListener(g,v,b))};d(window,"pointermove",n,{passive:!0}),d(document,"pointerleave",t,{passive:!0}),d(window,"pointerdown",i,{passive:!0}),d(window,"pointerup",a,{passive:!0}),d(window,"resize",l,{passive:!0}),d(window,"scroll",r,{passive:!0,capture:!0}),d(document,"visibilitychange",c),d(window,"blur",p);let m=window.setInterval(()=>{document.hidden||this.refreshTargetRects()},3500);this.disposers.push(()=>window.clearInterval(m))}canvas=null;ctx=null;rafId=null;rectRefreshTimer=null;destroyed=!1;width=0;height=0;dpr=1;pointerX=-9999;pointerY=-9999;prevPointerX=-9999;prevPointerY=-9999;pointerActive=!1;pointerDown=!1;pointerOpacity=0;lastActivityMs=0;cachedRects=[];ripples=[];trail=[];dust=[];horizonState="idle";horizonFlashUntilMs=0;disposers=[];accent;isDark;fullMotion;reducedMotion;triggerPrismBurst(e,o,n=18){if(this.destroyed||!this.canvas||!this.fullMotion)return;let t=performance.now();this.lastActivityMs=t,this.ripples.push({x:e,y:o,startMs:t,durationMs:740,maxRadius:145});for(let i=0;i<n&&this.dust.length<72;i++){let a=-Math.PI*.9+Math.PI*.8*i/Math.max(1,n-1)+(Math.random()-.5)*.25,r=75+Math.random()*115;this.dust.push({x:e,y:o,vx:Math.cos(a)*r,vy:Math.sin(a)*r-35,size:2.4+Math.random()*2.2,rot:Math.random()*Math.PI,vrot:(Math.random()-.5)*7,bornMs:t,ttlMs:560+Math.random()*320,useAlt:i%2===0,diamond:!0})}this.ensureRunning()}setHorizonState(e){if(this.destroyed||!this.canvas||e===this.horizonState&&e!=="success"&&e!=="error")return;this.horizonState=e;let o=performance.now();e==="success"||e==="warning"||e==="error"?(this.horizonFlashUntilMs=o+2400,this.lastActivityMs=o,this.ensureRunning()):e==="working"&&(this.lastActivityMs=o,this.ensureRunning())}resize(){!this.canvas||!this.ctx||(this.dpr=Math.min(window.devicePixelRatio||1,2),this.width=window.innerWidth,this.height=window.innerHeight,this.canvas.width=Math.max(1,Math.round(this.width*this.dpr)),this.canvas.height=Math.max(1,Math.round(this.height*this.dpr)),this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0))}refreshTargetRects(){if(this.destroyed||!this.canvas)return;let e=window.innerWidth,o=window.innerHeight,n=[".surface-composer-card",'[data-testid="conversation-row-sidebar"]',"pre",'[data-testid="assistant-message"]','[data-testid="user-message"]'].join(","),t=document.querySelectorAll(n),i=[];for(let a=0;a<t.length&&i.length<48;a++){let r=t[a];if(r.closest('[data-base-ui-portal], [role="menu"], [role="listbox"], [role="dialog"]'))continue;let l=r.getBoundingClientRect();if(l.width<36||l.height<22||l.bottom<-40||l.top>o+40||l.right<-40||l.left>e+40)continue;let c=r.classList.contains("surface-composer-card")?16:r.tagName==="PRE"?10:8;i.push({x:l.left,y:l.top,w:l.width,h:l.height,r:c})}this.cachedRects=i}ensureRunning(){if(this.destroyed||!this.ctx||document.hidden||this.rafId!==null)return;let e=o=>{if(this.destroyed||document.hidden){this.rafId=null;return}this.drawFrame(o)?this.rafId=window.requestAnimationFrame(e):this.rafId=null};this.rafId=window.requestAnimationFrame(e)}stopLoop(){this.rafId!==null&&(window.cancelAnimationFrame(this.rafId),this.rafId=null),this.ctx&&this.ctx.clearRect(0,0,this.width,this.height)}drawRoundedRectPath(e,o,n,t,i,a){let r=Math.min(a,t/2,i/2);e.beginPath(),e.moveTo(o+r,n),e.lineTo(o+t-r,n),e.quadraticCurveTo(o+t,n,o+t,n+r),e.lineTo(o+t,n+i-r),e.quadraticCurveTo(o+t,n+i,o+t-r,n+i),e.lineTo(o+r,n+i),e.quadraticCurveTo(o,n+i,o,n+i-r),e.lineTo(o,n+r),e.quadraticCurveTo(o,n,o+r,n),e.closePath()}drawFrame(e){let o=this.ctx;if(!o)return!1;o.clearRect(0,0,this.width,this.height);let n=this.pointerActive&&(this.pointerDown||e-this.lastActivityMs<ln)?1:0;if(this.pointerOpacity+=(n-this.pointerOpacity)*(n>this.pointerOpacity?.3:.14),this.pointerOpacity<.008&&(this.pointerOpacity=0),this.fullMotion&&this.pointerOpacity>.02){let p=Math.max(0,Math.floor((this.pointerX-148)/26)*26),d=Math.min(this.width,Math.ceil((this.pointerX+148)/26)*26),m=Math.max(0,Math.floor((this.pointerY-148)/26)*26),h=Math.min(this.height,Math.ceil((this.pointerY+148)/26)*26),g=this.isDark?.19:.15;for(let v=p;v<=d;v+=26)for(let b=m;b<=h;b+=26){let k=Math.hypot(v-this.pointerX,b-this.pointerY);if(k>=148)continue;let y=1-k/148,u=y*y*g*this.pointerOpacity;u<.006||(o.fillStyle=`rgba(${this.accent.rgb}, ${u.toFixed(3)})`,o.beginPath(),o.arc(v,b,1.15+y*.72,0,Math.PI*2),o.fill())}}if(this.pointerOpacity>.02&&this.cachedRects.length>0)for(let p=0;p<this.cachedRects.length;p++){let d=this.cachedRects[p],m=Math.max(d.x,Math.min(this.pointerX,d.x+d.w)),h=Math.max(d.y,Math.min(this.pointerY,d.y+d.h)),g=Math.hypot(this.pointerX-m,this.pointerY-h);if(g>112)continue;let v=(1-g/112)*this.pointerOpacity;if(o.save(),this.drawRoundedRectPath(o,d.x+.5,d.y+.5,d.w-1,d.h-1,d.r),g<=2&&this.fullMotion){let u=o.createRadialGradient(this.pointerX,this.pointerY,2,this.pointerX,this.pointerY,130);u.addColorStop(0,`rgba(${this.accent.rgb}, ${(this.isDark?.065:.045)*v})`),u.addColorStop(1,"rgba(0,0,0,0)"),o.fillStyle=u,o.fill()}let b=o.createRadialGradient(this.pointerX,this.pointerY,4,this.pointerX,this.pointerY,170),k=(this.isDark?.62:.46)*v,y=(this.isDark?.28:.2)*v;b.addColorStop(0,`rgba(${this.accent.rgb}, ${k.toFixed(3)})`),b.addColorStop(.5,`rgba(${this.accent.rgb2}, ${y.toFixed(3)})`),b.addColorStop(1,"rgba(0, 0, 0, 0)"),o.lineWidth=1.25,o.strokeStyle=b,o.stroke(),o.restore()}let t=!1;if(this.fullMotion&&this.trail.length>1){let l=e-190;for(;this.trail.length>0&&this.trail[0].ts<l;)this.trail.shift();if(this.trail.length>1){t=!0,o.save(),o.lineCap="round",o.lineJoin="round";for(let c=1;c<this.trail.length;c++){let p=this.trail[c-1],d=this.trail[c],m=Math.max(0,1-(e-d.ts)/190),h=c/this.trail.length,g=m*h*(this.isDark?.42:.3);g<.01||(o.strokeStyle=c%2===0?`rgba(${this.accent.rgb}, ${g.toFixed(3)})`:`rgba(${this.accent.rgb2}, ${g.toFixed(3)})`,o.lineWidth=.6+h*2.4,o.beginPath(),o.moveTo(p.x,p.y),o.lineTo(d.x,d.y),o.stroke())}o.restore()}}this.pointerDown&&this.pointerActive&&this.fullMotion&&(o.save(),o.translate(this.pointerX,this.pointerY),o.rotate(e*.0045),o.strokeStyle=`rgba(${this.accent.rgb}, ${this.isDark?.55:.42})`,o.lineWidth=1.4,o.setLineDash([7,5]),o.beginPath(),o.arc(0,0,16,0,Math.PI*2),o.stroke(),o.restore());let i=!1;if(this.dust.length>0){let l=[];for(let c of this.dust){let p=e-c.bornMs;if(p>=c.ttlMs)continue;l.push(c),i=!0;let d=p/c.ttlMs,m=.016;c.x+=c.vx*m,c.y+=c.vy*m,c.vx*=.94,c.vy*=.94,c.rot+=c.vrot*m;let h=(1-d)*(1-d)*(this.isDark?.62:.48),g=c.useAlt?this.accent.rgb2:this.accent.rgb;if(o.save(),o.translate(c.x,c.y),o.rotate(c.rot),o.fillStyle=`rgba(${g}, ${h.toFixed(3)})`,c.diamond){let v=c.size*(1-d*.35);o.beginPath(),o.moveTo(0,-v*1.4),o.lineTo(v*.65,0),o.lineTo(0,v*1.4),o.lineTo(-v*.65,0),o.closePath(),o.fill()}else o.beginPath(),o.arc(0,0,c.size*(1-d*.4),0,Math.PI*2),o.fill();o.restore()}this.dust=l}let a=!1;if(this.ripples.length>0){let l=[];for(let c of this.ripples){let p=e-c.startMs;if(p>=c.durationMs)continue;l.push(c),a=!0;let d=p/c.durationMs,h=6+(1-Math.pow(1-d,3))*c.maxRadius,g=(1-d)*(1-d)*(this.isDark?.48:.36);o.save(),o.beginPath(),o.arc(c.x,c.y,h,0,Math.PI*2),o.lineWidth=1.6-d*.8,o.strokeStyle=`rgba(${this.accent.rgb}, ${g.toFixed(3)})`,o.stroke(),d<.72&&(o.beginPath(),o.arc(c.x,c.y,h*.6,0,Math.PI*2),o.lineWidth=.9,o.strokeStyle=`rgba(${this.accent.rgb2}, ${(g*.72).toFixed(3)})`,o.stroke()),o.restore()}this.ripples=l}let r=!1;if(this.horizonState==="working"){r=!0;let l=e*55e-5%1*this.width,c=Math.max(220,this.width*.34),p=o.createLinearGradient(l-c,0,l+c,0);p.addColorStop(0,"rgba(0,0,0,0)"),p.addColorStop(.32,`rgba(${this.accent.rgb}, 0.78)`),p.addColorStop(.52,`rgba(${this.accent.rgb2}, 0.92)`),p.addColorStop(.75,`rgba(${this.accent.rgb}, 0.55)`),p.addColorStop(1,"rgba(0,0,0,0)"),o.fillStyle=p,o.fillRect(0,this.height-2.5,this.width,2.5)}else if(this.horizonState!=="idle"&&e<this.horizonFlashUntilMs){r=!0;let l=Math.max(0,(this.horizonFlashUntilMs-e)/2400),c=this.horizonState==="success"?"52, 211, 153":this.horizonState==="warning"?"245, 158, 11":"244, 63, 94",p=o.createLinearGradient(0,0,this.width,0);p.addColorStop(0,"rgba(0,0,0,0)"),p.addColorStop(.2,`rgba(${c}, ${(l*.65).toFixed(3)})`),p.addColorStop(.5,`rgba(${c}, ${(l*.92).toFixed(3)})`),p.addColorStop(.8,`rgba(${c}, ${(l*.65).toFixed(3)})`),p.addColorStop(1,"rgba(0,0,0,0)"),o.fillStyle=p,o.fillRect(0,this.height-2.5,this.width,2.5)}else this.horizonState!=="idle"&&(this.horizonState="idle");return this.pointerOpacity>.008||this.pointerDown||t||i||a||r}destroy(){for(this.destroyed=!0,this.stopLoop(),this.rectRefreshTimer!==null&&(window.clearTimeout(this.rectRefreshTimer),this.rectRefreshTimer=null);this.disposers.length>0;)try{this.disposers.pop()?.()}catch{}this.canvas?.remove(),this.canvas=null,this.ctx=null}};var _t=["prism-sprite","quantum-fox","astro-owl","crystal-slime"],vo="agy-prism-l2-mascot-host",cn="agy-prism-l2-mascot-chat";var xo=[["\u8D34\u8D34\u5145\u7535 \u2726","\u80FD\u91CF +100%!"],["\u4ECA\u5929\u624B\u611F\u771F\u597D","\u7F13\u5B58\u4E5F\u62C9\u6EE1\u5566~"],["\u6765\u63A5\u5149\u7403\uFF01","\u7A33\u7A33\u63A5\u4F4F \u2726"],["\u601D\u8DEF\u8D85\u987A\u7545","\u4E00\u8D77\u51B2\u51B2\u51B2!"],["\u559D\u53E3\u6C34\u5427 \u2615","\u62A4\u773C\u6700\u91CD\u8981~"]],ut=[["\u6B63\u5728\u51B2\u523A\u4E2D\u26A1","\u6211\u6765\u9012\u5496\u5561 \u2615"],["\u4E13\u6CE8\u63A8\u6F14\u4E2D\u2026","\u7A33\u4F4F\uFF0C\u80FD\u641E\u5B9A!"],["\u4EE3\u7801\u98DE\u901F\u4EA7\u51FA","\u52A0\u6CB9\u52A0\u6CB9 \u2726"]];function ke(s,e,o){return Math.max(e,Math.min(o,s))}function yo(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function dn(s){let e=_t.indexOf(s);return _t[(e+1)%_t.length]}function mt(s){return s==="working"||s==="thinking"||s==="running_tool"||s==="waiting_subagent"}var bt=class{host=null;shadow=null;canvas=null;ctx=null;chatBtn=null;chatHost=null;menuHost=null;rafId=null;destroyed=!1;opts;mood="idle";moodNote="";forceAwakeTaskRunning=!1;actors=[];sparks=[];orb=null;social=null;nextSocialAt=Date.now()+5500;lastInteractAt=Date.now();hovering=!1;pointerX=264*.5;pointerY=68*.5;draggingActor=null;dragStartX=0;dragMoved=!1;lastClickAt=0;celebrateUntil=0;anchorRect=null;chatLoading=!1;pendingReqId="";chatHistory=[];constructor(e){this.opts={...e},this.initActors(),this.mount(),document.addEventListener("visibilitychange",this.onVisibility),document.addEventListener("pointerdown",this.onGlobalPointerDown,!0),this.opts.animated?this.wake():this.render()}initActors(){let e=(o,n,t,i)=>({id:o,species:n,x:t,y:58,vx:0,vy:0,dir:1,phase:Math.random()*Math.PI*2,blinkTimer:2+Math.random()*3,pokeCount:0,sulkUntil:0,happyUntil:0,dragging:!1,bubbleText:"",bubbleUntil:0,scale:i});this.actors=[e(0,this.opts.species,this.opts.duo?176:196,1.04)],this.opts.duo&&this.actors.push(e(1,dn(this.opts.species),92,.9)),this.orb=null,this.social=null}mount(){document.getElementById(vo)?.remove();let e=document.createElement("div");e.id=vo,e.style.cssText="position:fixed;z-index:2147482600;pointer-events:none;width:264px;height:68px;transition:opacity 180ms ease;";let o=e.attachShadow({mode:"open"});o.innerHTML=`
      <style>
        :host { display:block; user-select:none; position:relative; }
        canvas {
          width: 264px;
          height: 68px;
          display: block;
          pointer-events: auto;
          cursor: grab;
          background: transparent;
        }
        canvas:active { cursor: grabbing; }
        .chat-fab {
          position: absolute;
          right: 2px;
          bottom: 4px;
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
        }
        .chat-fab:hover {
          opacity: 1;
          transform: scale(1.14);
          box-shadow: 0 0 12px rgba(56,189,248,0.45);
        }
      </style>
      <canvas width="${264*2}" height="136" title="\u5DE6\u952E\u6233\u4E00\u6233 \xB7 \u53CC\u51FB\u6253\u5F00\u5BA0\u7269\u95EE\u7B54/\u6C47\u603B \xB7 \u53F3\u952E\u83DC\u5355\uFF08\u6295\u5582/\u4E92\u52A8/\u901F\u62A5\uFF09 \xB7 \u6309\u4F4F\u53EF\u62D6\u62FD"></canvas>
      <button type="button" class="chat-fab" title="\u5524\u9192\u5BA0\u7269\u5C0F\u804A & \u6700\u4F4E\u6A21\u578B\u5FEB\u6377\u6C47\u603B">\u2726</button>
    `,document.body.appendChild(e),this.host=e,this.shadow=o,this.canvas=o.querySelector("canvas"),this.ctx=this.canvas?.getContext("2d")??null,this.chatBtn=o.querySelector(".chat-fab"),this.canvas&&(this.canvas.addEventListener("pointerenter",this.onEnter),this.canvas.addEventListener("pointermove",this.onMove),this.canvas.addEventListener("pointerleave",this.onLeave),this.canvas.addEventListener("pointerdown",this.onDown),this.canvas.addEventListener("contextmenu",this.onContextMenu),window.addEventListener("pointerup",this.onUp)),this.chatBtn?.addEventListener("click",n=>{n.stopPropagation(),this.toggleChatPopup()})}syncAnchor(e){if(!this.host)return;if(!e||!e.isConnected){this.host.style.opacity="0",this.host.style.pointerEvents="none";return}let o=e.getBoundingClientRect();if(o.width<160||o.height<24){this.host.style.opacity="0";return}this.anchorRect=o;let n=ke(o.right-264-14,12,window.innerWidth-264-12),t=Math.max(4,o.top-68+10);this.host.style.left=`${Math.round(n)}px`,this.host.style.top=`${Math.round(t)}px`,this.host.style.opacity="1"}setTaskRunning(e){this.forceAwakeTaskRunning=e,e&&(this.lastInteractAt=Date.now(),this.wake())}setMood(e,o=""){let n=this.mood,t=this.moodNote;this.mood=e,this.moodNote=o;let i=Date.now();if(mt(e)){this.lastInteractAt=i;let a=this.actors[0];if(a&&o&&(o!==t||n!==e)&&(a.bubbleText=o.length>18?`${o.slice(0,17)}\u2026`:o,a.bubbleUntil=i+3400,e==="running_tool"&&this.emitSparks(a.x,a.y-18,4,"spark")),this.actors.length>=2&&n!==e&&Math.random()<.65){let r=this.actors[1],l=ut[Math.floor(Math.random()*ut.length)];r.bubbleText=l[1],r.bubbleUntil=i+2600,r.vy=-80}this.wake();return}if(e==="celebrate"&&n!=="celebrate")this.celebrateUntil=i+4200,this.lastInteractAt=i,this.actors.forEach((a,r)=>{a.vy=r===0?-160:-145,a.happyUntil=i+3800,a.bubbleText=r===0?o||"\u5927\u529F\u544A\u6210 \u2726":"\u592A\u68D2\u5566\uFF01\u51FB\u638C \u{1F64C}",a.bubbleUntil=i+3200,this.emitSparks(a.x,a.y-22,9,"confetti")}),this.actors.length>=2&&this.triggerSocialInteraction("boop"),this.wake();else if((e==="low_quota"||e==="high_ctx")&&(n!==e||o!==t)){let a=this.actors[0];a&&(a.bubbleText=o||(e==="high_ctx"?"\u{1F9EA} \u5EFA\u8BAE\u538B\u7F29":"\u26A1 \u989D\u5EA6\u504F\u4F4E"),a.bubbleUntil=i+4500,a.vy=-85),this.wake()}else if(e==="error"&&n!=="error"){let a=this.actors[0];a&&(a.bubbleText=o||"\u51FA\u9519\u5566\uFF0C\u4E00\u8D77\u6392\u67E5",a.bubbleUntil=i+4e3,this.emitSparks(a.x,a.y-22,4,"sweat")),this.actors[1]&&(this.actors[1].bubbleText="\u522B\u6025\uFF0C\u7A33\u4F4F\uFF01",this.actors[1].bubbleUntil=i+3200),this.wake()}}receiveAssistantReply(e){if(e.requestId&&this.pendingReqId&&e.requestId!==this.pendingReqId)return;this.chatLoading=!1,this.pendingReqId="";let o=Date.now();if(this.lastInteractAt=o,e.reply){this.chatHistory.push({role:"pet",text:e.reply,meta:e.modelUsed});let n=this.actors[0];n&&(n.vy=-110,n.happyUntil=o+3e3,n.bubbleText=e.reply.length>18?`${e.reply.slice(0,17)}\u2026`:e.reply,n.bubbleUntil=o+4800,this.emitSparks(n.x,n.y-22,6,"star"))}if(e.partnerReply&&this.actors[1]){this.chatHistory.push({role:"partner",text:e.partnerReply});let n=this.actors[1];window.setTimeout(()=>{this.destroyed||(n.vy=-95,n.happyUntil=Date.now()+2600,n.bubbleText=e.partnerReply.length>16?`${e.partnerReply.slice(0,15)}\u2026`:e.partnerReply,n.bubbleUntil=Date.now()+4200,this.emitSparks(n.x,n.y-20,4,"heart"),this.wake())},420)}this.chatHistory.length>14&&(this.chatHistory=this.chatHistory.slice(-14)),this.renderChatPopup(),this.wake()}triggerSocialInteraction(e){if(this.actors.length<2){let i=this.actors[0];i&&(i.vy=-135,i.happyUntil=Date.now()+2400,i.bubbleText="\u8F6C\u5708\u5708 \u2726",i.bubbleUntil=Date.now()+2200,this.emitSparks(i.x,i.y-22,7,"star")),this.wake();return}let o=Date.now(),n=["boop","toss","chase","cheer_duo"],t=e||n[Math.floor(Math.random()*n.length)];if(this.social={kind:t,untilMs:o+(t==="toss"?4200:3400),phase:0,spoken:!1},this.nextSocialAt=o+7500+Math.random()*5500,t==="toss"){let i=this.actors[0],a=this.actors[1],r=a.x-i.x;this.orb={x:i.x,y:i.y-20,vx:r/.72,vy:-135,targetActorIdx:1,bouncesLeft:3,color:"#38bdf8",trail:[]},i.dir=r>=0?1:-1,a.dir=r>=0?-1:1,i.bubbleText="\u63A5\u4F4F\u5149\u7403\uFF01",i.bubbleUntil=o+1900}else if(t==="cheer_duo"){let i=ut[Math.floor(Math.random()*ut.length)];this.actors[0].bubbleText=i[0],this.actors[0].bubbleUntil=o+2200,this.actors[0].vy=-105,window.setTimeout(()=>{this.destroyed||this.actors.length<2||(this.actors[1].bubbleText=i[1],this.actors[1].bubbleUntil=Date.now()+2400,this.actors[1].vy=-115,this.emitSparks(this.actors[1].x,this.actors[1].y-20,5,"heart"))},420)}this.wake()}updateOptions(e){let o=e.species&&e.species!==this.opts.species||typeof e.duo=="boolean"&&e.duo!==this.opts.duo;this.opts={...this.opts,...e},o&&this.initActors(),this.opts.animated?this.wake():(this.stop(),this.render())}destroy(){this.destroyed=!0,this.stop(),this.closeChatPopup(),this.closeMiniMenu(),document.removeEventListener("visibilitychange",this.onVisibility),document.removeEventListener("pointerdown",this.onGlobalPointerDown,!0),window.removeEventListener("pointerup",this.onUp),this.canvas&&(this.canvas.removeEventListener("pointerenter",this.onEnter),this.canvas.removeEventListener("pointermove",this.onMove),this.canvas.removeEventListener("pointerleave",this.onLeave),this.canvas.removeEventListener("pointerdown",this.onDown),this.canvas.removeEventListener("contextmenu",this.onContextMenu)),this.host?.remove(),this.host=null,this.shadow=null,this.canvas=null,this.ctx=null}onGlobalPointerDown=e=>{let o=e.target;this.menuHost&&o!==this.menuHost&&!this.menuHost.contains(o)&&this.closeMiniMenu(),this.chatHost&&o!==this.chatHost&&!this.chatHost.contains(o)&&o!==this.host&&!(this.host&&this.host.contains(o))&&this.closeChatPopup()};onVisibility=()=>{document.hidden?this.stop():this.opts.animated&&!this.destroyed&&this.wake()};hitActor(e,o){for(let n=this.actors.length-1;n>=0;n--){let t=this.actors[n];if(Math.hypot(e-t.x,o-(t.y-16))<=24*t.scale)return t}return null}toLocal(e){let o=this.canvas?.getBoundingClientRect();return o?{x:e.clientX-o.left,y:e.clientY-o.top}:{x:264/2,y:68/2}}onEnter=()=>{this.hovering=!0,this.lastInteractAt=Date.now(),this.wake()};onLeave=()=>{this.hovering=!1};onMove=e=>{let o=this.toLocal(e);this.pointerX=o.x,this.pointerY=o.y,this.lastInteractAt=Date.now(),this.draggingActor&&(Math.abs(o.x-this.dragStartX)>4&&(this.dragMoved=!0),this.draggingActor.vx=(o.x-this.draggingActor.x)*8,this.draggingActor.x=ke(o.x,24,236),this.draggingActor.y=ke(o.y+10,18,58)),this.wake()};onDown=e=>{if(e.button!==0)return;let o=this.toLocal(e),n=this.hitActor(o.x,o.y)??this.actors[0];n&&(e.stopPropagation(),this.closeMiniMenu(),this.lastInteractAt=Date.now(),this.draggingActor=n,this.dragStartX=o.x,this.dragMoved=!1,n.dragging=!0,this.wake())};onUp=()=>{if(!this.draggingActor)return;let e=this.draggingActor;e.dragging=!1,this.draggingActor=null;let o=Date.now();if(this.dragMoved)e.vy=-75,this.emitSparks(e.x,e.y-16,4,"star");else{if(o-this.lastClickAt<320){this.lastClickAt=0,this.openChatPopup();return}this.lastClickAt=o,e.pokeCount++,e.vy=-135;let n=this.actors.find(t=>t.id!==e.id);if(e.pokeCount>=4)e.sulkUntil=o+7e3,e.bubbleText="\u54FC\uFF01\u53F3\u952E\u6295\u5582\u6211",e.bubbleUntil=o+3200,n&&(n.dir=e.x>=n.x?1:-1,n.bubbleText="\u522B\u6C14\u5566\u6478\u6478\u5934~",n.bubbleUntil=o+2600);else{e.happyUntil=o+2e3;let t=["\u5728\u5462 \u2726","\u7075\u611F\u6EE1\u6EE1!","\u53CC\u51FB\u627E\u6211\u804A\u5929~"];e.bubbleText=t[(e.pokeCount-1)%t.length],e.bubbleUntil=o+1900,this.emitSparks(e.x,e.y-22,5,"star"),n&&Math.random()<.7&&(n.dir=e.x>=n.x?1:-1,n.vy=-85,n.bubbleText="\u6211\u4E5F\u5728\u54E6 \u2726",n.bubbleUntil=o+1700)}}this.wake()};closeMiniMenu(){this.menuHost?.remove(),this.menuHost=null}onContextMenu=e=>{e.preventDefault(),e.stopPropagation();let o=this.toLocal(e),n=this.hitActor(o.x,o.y)??this.actors[0];n&&(this.lastInteractAt=Date.now(),this.openMiniMenu(n,e.clientX,e.clientY))};openMiniMenu(e,o,n){this.closeMiniMenu();let t=this.opts.isDark,i=document.createElement("div");i.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483615;";let a=i.attachShadow({mode:"open"}),r=ke(o,10,window.innerWidth-210),l=ke(n-190,10,window.innerHeight-210);a.innerHTML=`
      <style>
        .m {
          position:fixed;left:${r}px;top:${l}px;pointer-events:auto;min-width:194px;padding:5px;border-radius:12px;
          background:${t?"rgba(18,21,30,0.96)":"rgba(255,255,255,0.98)"};
          border:1px solid ${t?"rgba(255,255,255,0.14)":"rgba(15,23,42,0.14)"};
          box-shadow:0 18px 44px rgba(0,0,0,${t?"0.60":"0.18"});
          color:${t?"#eceff6":"#0f172a"};
          font:500 12px/1.35 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;
        }
        button {
          width:100%;border:none;background:transparent;color:inherit;text-align:left;
          padding:6.5px 9px;border-radius:8px;cursor:pointer;display:flex;justify-content:space-between;font:inherit;
        }
        button:hover { background:${t?"rgba(45,212,191,0.16)":"rgba(13,148,136,0.10)"}; color:${t?"#5eead4":"#0f766e"}; }
        hr { border:none;border-top:1px solid ${t?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.10)"}; margin:4px 2px; }
      </style>
      <div class="m">
        <button type="button" data-a="feed"><span>\u{1F36C} \u6295\u5582\u661F\u7CD6 / \u5496\u5561</span><span>\u6D88\u6C14</span></button>
        <button type="button" data-a="play"><span>\u{1F3AE} ${this.actors.length>=2?"\u53CC\u5BA0\u8D34\u8D34 / \u629B\u5149\u7403":"\u539F\u5730\u5F00\u5FC3\u8F6C\u5708"}</span><span>\u4E92\u52A8</span></button>
        <hr />
        <button type="button" data-a="summary"><span>\u{1F4CA} \u603B\u7ED3\u5F53\u524D\u4F1A\u8BDD\u8FDB\u5EA6</span><span>Flash</span></button>
        <button type="button" data-a="today"><span>\u{1F4C8} \u4ECA\u65E5\u7528\u91CF\u4E0E\u989D\u5EA6\u5FEB\u62A5</span><span>Flash</span></button>
        <button type="button" data-a="chat"><span>\u{1F4AC} \u6253\u5F00\u5BA0\u7269\u5C0F\u804A\u7A97\u53E3\u2026</span><span>\u95EE\u7B54</span></button>
      </div>
    `,document.body.appendChild(i),this.menuHost=i,a.querySelector(".m")?.addEventListener("click",c=>{let p=c.target?.closest("button[data-a]");if(!p)return;let d=p.dataset.a;if(this.closeMiniMenu(),d==="feed"){let m=Date.now();for(let h of this.actors)h.pokeCount=0,h.sulkUntil=0,h.happyUntil=m+3600,h.vy=-125,this.emitSparks(h.x,h.y-22,6,"heart");if(e.bubbleText=Math.random()>.5?"\u2615 \u771F\u9999~":"\u{1F36C} \u6EE1\u8840\u590D\u6D3B!",e.bubbleUntil=m+2600,this.actors.length>=2){let h=this.actors.find(g=>g.id!==e.id);h&&(h.bubbleText="\u5206\u6211\u4E00\u9897~ \u2665",h.bubbleUntil=m+2400)}this.wake()}else d==="play"?this.triggerSocialInteraction(this.actors.length>=2?Math.random()>.45?"toss":"boop":void 0):d==="summary"?(this.openChatPopup(),this.dispatchAsk("session_summary")):d==="today"?(this.openChatPopup(),this.dispatchAsk("today_brief")):d==="chat"&&this.openChatPopup()})}toggleChatPopup(){this.chatHost?this.closeChatPopup():this.openChatPopup()}closeChatPopup(){this.chatHost?.remove(),this.chatHost=null}openChatPopup(){if(this.chatHost){this.renderChatPopup();return}let e=document.createElement("div");e.id=cn,e.style.cssText="position:fixed;inset:0;pointer-events:none;z-index:2147483608;",e.attachShadow({mode:"open"}),document.body.appendChild(e),this.chatHost=e,this.renderChatPopup()}dispatchAsk(e,o){if(this.chatLoading)return;let n=`mreq-${Date.now()}-${Math.random().toString(36).slice(2,6)}`;this.pendingReqId=n,this.chatLoading=!0,this.lastInteractAt=Date.now();let t=e==="session_summary"?"\u5E2E\u6211\u603B\u7ED3\u4E00\u4E0B\u5F53\u524D\u4F1A\u8BDD\u8FDB\u5EA6":e==="today_brief"?"\u64AD\u62A5\u4E00\u4E0B\u4ECA\u5929\u7684\u7528\u91CF\u4E0E\u989D\u5EA6":e==="cheer"?"\u7ED9\u6211\u6253\u6253\u6C14\u804A\u4E24\u53E5":o||"";t&&this.chatHistory.push({role:"user",text:t});let i=this.actors[0];i&&(i.bubbleText="\u601D\u8003\u56DE\u7B54\u4E2D\u2026",i.bubbleUntil=Date.now()+8e3,i.vy=-80),this.renderChatPopup(),this.wake(),this.opts.onAskAssistant?this.opts.onAskAssistant({requestId:n,kind:e,species:this.opts.species,duo:this.opts.duo,question:o}):window.setTimeout(()=>{this.receiveAssistantReply({requestId:n,reply:"\u5BA0\u7269\u52A9\u7406\u901A\u9053\u672A\u8FDE\u63A5\uFF0C\u6253\u5F00\u589E\u5F3A\u6A21\u5F0F\u540E\u5373\u53EF\u4F7F\u7528\u6700\u4F4E\u6210\u672C\u6A21\u578B\u6C47\u603B\u95EE\u7B54 \u2726",modelUsed:"offline"})},240)}renderChatPopup(){if(!this.chatHost?.shadowRoot)return;let e=this.opts.isDark,o=this.anchorRect,n=320,t=o?ke(o.right-n-10,12,window.innerWidth-n-12):Math.max(12,window.innerWidth-n-24),i=o?Math.max(76,window.innerHeight-o.top+66):96,a=this.chatHistory.length>0?this.chatHistory.slice(-6).map(d=>{let m=d.role==="user"?"msg-u":d.role==="partner"?"msg-p2":"msg-p",h=d.role==="user"?"\u4F60":d.role==="partner"?"\u4F19\u4F34":"\u4E3B\u5BA0";return`<div class="msg ${m}"><span class="tag">${h}</span><span class="txt">${yo(d.text)}</span>${d.meta?`<div class="meta">${yo(d.meta)}</div>`:""}</div>`}).join(""):'<div class="empty">\u70B9\u4E0B\u65B9\u5FEB\u6377\u6309\u94AE\uFF0C\u6216\u8F93\u5165\u4E00\u53E5\u8BDD\u76F4\u63A5\u8BA9\u5BA0\u7269\u8C03\u7528\u6700\u4F4E\u6210\u672C\u6A21\u578B\u5E2E\u4F60\u6C47\u603B\u4E0E\u966A\u804A \u2726</div>';this.chatHost.shadowRoot.innerHTML=`
      <style>
        *, *::before, *::after { box-sizing: border-box; }
        .card {
          position: fixed; left: ${t}px; bottom: ${i}px; width: ${n}px; pointer-events: auto;
          border-radius: 14px; padding: 10px 11px;
          background: ${e?"rgba(15, 18, 28, 0.96)":"rgba(255, 255, 255, 0.98)"};
          border: 1px solid ${e?"rgba(125, 211, 252, 0.25)":"rgba(15, 23, 42, 0.14)"};
          box-shadow: 0 22px 52px rgba(0, 0, 0, ${e?"0.62":"0.18"});
          color: ${e?"#e2e8f0":"#0f172a"};
          font: 500 12px/1.45 -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
          backdrop-filter: blur(16px);
        }
        .head { display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; }
        .title { font-weight:700; font-size:12.5px; display:flex; align-items:center; gap:5px; }
        .sub { font-size:10px; color:${e?"#94a3b8":"#64748b"}; }
        .x { border:none; background:transparent; color:inherit; cursor:pointer; font-size:15px; opacity:0.7; padding:0 4px; }
        .x:hover { opacity:1; }
        .chips { display:flex; gap:5px; flex-wrap:wrap; margin-bottom:8px; }
        .chip {
          border:1px solid ${e?"rgba(56,189,248,0.30)":"rgba(14,165,233,0.32)"};
          background:${e?"rgba(56,189,248,0.12)":"rgba(14,165,233,0.08)"};
          color:${e?"#7dd3fc":"#0369a1"};
          border-radius:999px; padding:3.5px 9px; font-size:11px; font-weight:600; cursor:pointer;
        }
        .chip:hover { filter:brightness(1.12); }
        .chip:disabled { opacity:0.5; cursor:wait; }
        .msgs { max-height:172px; overflow-y:auto; display:flex; flex-direction:column; gap:6px; margin-bottom:8px; padding-right:2px; }
        .empty { font-size:11px; color:${e?"#94a3b8":"#64748b"}; padding:10px 6px; text-align:center; }
        .msg { padding:6px 8.5px; border-radius:9px; font-size:11.5px; word-break:break-word; }
        .msg-u { align-self:flex-end; background:${e?"rgba(139,92,246,0.22)":"rgba(99,102,241,0.12)"}; max-width:86%; }
        .msg-p { align-self:flex-start; background:${e?"rgba(255,255,255,0.06)":"#f1f5f9"}; max-width:92%; }
        .msg-p2 { align-self:flex-start; background:${e?"rgba(45,212,191,0.12)":"rgba(20,184,166,0.10)"}; max-width:88%; }
        .tag { font-size:9.5px; font-weight:700; opacity:0.7; margin-right:5px; }
        .meta { font-size:9.5px; opacity:0.58; margin-top:2px; }
        .loading { font-size:11px; color:#38bdf8; padding:4px 2px; }
        .form { display:flex; gap:6px; }
        .inp {
          flex:1; min-width:0; border-radius:8px; padding:6px 9px; font:inherit; font-size:11.5px; outline:none;
          border:1px solid ${e?"rgba(255,255,255,0.14)":"rgba(15,23,42,0.15)"};
          background:${e?"rgba(255,255,255,0.06)":"#f8fafc"}; color:inherit;
        }
        .inp:focus { border-color:#38bdf8; }
        .send {
          border:none; border-radius:8px; padding:0 11px; font-weight:600; font-size:11.5px; cursor:pointer;
          background:linear-gradient(135deg,#0ea5e9,#8b5cf6); color:#fff;
        }
        .send:disabled { opacity:0.5; cursor:wait; }
      </style>
      <div class="card">
        <div class="head">
          <div>
            <div class="title">\u2726 \u5BA0\u7269\u4F34\u4FA3\u5FEB\u804A</div>
            <div class="sub">\u81EA\u52A8\u4F7F\u7528\u6700\u4F4E\u6210\u672C\u5FEB\u901F\u6A21\u578B\u6C47\u603B\u4E0E\u4E92\u52A8</div>
          </div>
          <button type="button" class="x" aria-label="\u5173\u95ED">\xD7</button>
        </div>
        <div class="chips">
          <button type="button" class="chip" data-k="session_summary" ${this.chatLoading?"disabled":""}>\u{1F4CA} \u603B\u7ED3\u5F53\u524D\u8FDB\u5EA6</button>
          <button type="button" class="chip" data-k="today_brief" ${this.chatLoading?"disabled":""}>\u{1F4C8} \u4ECA\u65E5\u7528\u91CF\u5FEB\u62A5</button>
          <button type="button" class="chip" data-k="cheer" ${this.chatLoading?"disabled":""}>\u2728 \u6253\u6C14\u4E92\u52A8</button>
        </div>
        <div class="msgs">
          ${a}
          ${this.chatLoading?'<div class="loading">\u2726 \u5BA0\u7269\u6B63\u5728\u8C03\u7528\u6781\u901F\u5C0F\u6A21\u578B\u6574\u7406\u4E2D\u2026</div>':""}
        </div>
        <div class="form">
          <input class="inp" type="text" placeholder="\u95EE\u5BA0\u7269\u8FDB\u5EA6\u3001\u7528\u91CF\u6216\u968F\u4FBF\u804A\u4E00\u53E5\u2026" ${this.chatLoading?"disabled":""} />
          <button type="button" class="send" ${this.chatLoading?"disabled":""}>\u53D1\u9001</button>
        </div>
      </div>
    `;let r=this.chatHost.shadowRoot;r.querySelector(".x")?.addEventListener("click",()=>this.closeChatPopup());for(let d of r.querySelectorAll(".chip"))d.addEventListener("click",()=>{let m=d.dataset.k;m&&this.dispatchAsk(m)});let l=r.querySelector(".inp"),c=()=>{let d=l?.value.trim()||"";d&&this.dispatchAsk("custom",d)};r.querySelector(".send")?.addEventListener("click",c),l?.addEventListener("keydown",d=>{d.key==="Enter"?(d.preventDefault(),c()):d.key==="Escape"&&this.closeChatPopup()});let p=r.querySelector(".msgs");p&&(p.scrollTop=p.scrollHeight)}emitSparks(e,o,n,t){let i=t==="heart"?["#fb7185","#f472b6"]:t==="spark"?["#fbbf24","#f97316","#fde047"]:t==="sweat"?["#38bdf8","#93c5fd"]:t==="confetti"?["#38bdf8","#a78bfa","#34d399","#fbbf24","#f472b6"]:["#38bdf8","#a78bfa","#34d399","#fbbf24"];for(let a=0;a<n&&!(this.sparks.length>=42);a++)this.sparks.push({x:e+(Math.random()-.5)*16,y:o+(Math.random()-.5)*8,vx:(Math.random()-.5)*(t==="confetti"?85:52),vy:-(28+Math.random()*(t==="confetti"?68:38)),color:i[a%i.length],r:1.9+Math.random()*1.5,life:1,kind:t})}stop(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}isSleeping(e){if(this.forceAwakeTaskRunning||mt(this.mood)||this.chatLoading||this.chatHost||this.hovering||this.draggingActor||e<this.celebrateUntil||this.social||this.orb)return!1;let o=new Date(e).getHours(),n=o>=23||o<5?6e4:95e3;return e-this.lastInteractAt>n}wake(){if(this.destroyed||!this.opts.animated||document.hidden||this.rafId!==null)return;let e=performance.now(),o=n=>{if(this.destroyed||!this.opts.animated||document.hidden){this.rafId=null;return}let t=Math.min(.05,Math.max(.004,(n-e)/1e3));e=n,this.step(t),this.render(),this.rafId=requestAnimationFrame(o)};this.rafId=requestAnimationFrame(o)}step(e){let o=Date.now(),n=this.forceAwakeTaskRunning||mt(this.mood)||this.chatLoading,t=this.isSleeping(o),i=(()=>{let a=new Date(o).getHours();return a>=23||a<5})();if(this.actors.length>=2&&!t&&!this.draggingActor&&!this.social&&!this.orb&&o>=this.nextSocialAt&&this.triggerSocialInteraction(n?"cheer_duo":void 0),this.social&&o>=this.social.untilMs&&(this.social=null),this.social&&this.actors.length>=2&&!this.actors[0].dragging&&!this.actors[1].dragging){let[a,r]=this.actors;if(this.social.phase+=e,this.social.kind==="boop"){let l=(a.x+r.x)*.5,c=r.x-a.x;if(Math.abs(c)>30){let d=c>=0?1:-1;a.vx=d*48,r.vx=-d*48,a.dir=d,r.dir=-d}else if(a.vx=0,r.vx=0,!this.social.spoken){this.social.spoken=!0,a.vy=-115,r.vy=-115,a.happyUntil=o+2600,r.happyUntil=o+2600;let d=xo[Math.floor(Math.random()*xo.length)];a.bubbleText=d[0],a.bubbleUntil=o+2200,window.setTimeout(()=>{!this.destroyed&&this.actors[1]&&(this.actors[1].bubbleText=d[1],this.actors[1].bubbleUntil=Date.now()+2300)},340),this.emitSparks(l,34,8,"heart")}}else if(this.social.kind==="chase"){let l=Math.sin(this.social.phase*1.4)>=0?1:-1;a.vx=l*56,a.dir=l;let c=a.x>=r.x?1:-1;r.vx=c*50,r.dir=c,Math.random()<e*2.5&&this.emitSparks(a.x-l*8,54,1,"star")}}if(this.orb&&this.actors.length>=2){let a=this.orb;a.trail.push({x:a.x,y:a.y}),a.trail.length>10&&a.trail.shift(),a.vy+=380*e,a.x+=a.vx*e,a.y+=a.vy*e;let r=this.actors[a.targetActorIdx];if(r&&Math.hypot(a.x-r.x,a.y-(r.y-16))<=22)if(r.vy=-105,r.happyUntil=o+1800,this.emitSparks(a.x,a.y,6,"star"),a.bouncesLeft>0){let l=a.targetActorIdx===0?1:0,p=this.actors[l].x-r.x;a.vx=p/.72,a.vy=-135,a.targetActorIdx=l,a.bouncesLeft--,a.color=l===0?"#a78bfa":"#34d399",r.dir=p>=0?1:-1,r.bubbleText=a.bouncesLeft===0?"\u6F02\u4EAE\uFF01\u2726":"\u63A5\u62DB~",r.bubbleUntil=o+1500}else this.orb=null;else(a.y>64||a.x<4||a.x>260)&&(this.orb=null)}for(let a of this.actors)a.phase+=e*(n?6.4:t?1.4:3.5),a.blinkTimer-=e,a.blinkTimer<=-.14&&(a.blinkTimer=2.2+Math.random()*3.6),!a.dragging&&((a.y<58||a.vy<0)&&(a.vy+=440*e,a.y+=a.vy*e,a.y>=58&&(a.y=58,Math.abs(a.vy)>55?a.vy=-a.vy*.3:a.vy=0)),(!this.social||this.social.kind==="toss"||this.social.kind==="cheer_duo")&&(t?(a.vx*=Math.pow(.1,e),Math.random()<e*.85&&this.sparks.push({x:a.x+8,y:a.y-24,vx:6,vy:-14,color:this.opts.isDark?"#93c5fd":"#6366f1",r:2.2,life:1,kind:i?"bubble":"zzz"})):n?(a.vx*=Math.pow(.1,e),this.mood==="running_tool"&&Math.random()<e*3.2?this.emitSparks(a.x+a.dir*8,a.y-18,1,"spark"):this.mood==="thinking"&&Math.random()<e*1.4&&this.emitSparks(a.x,a.y-28,1,"star")):this.hovering?(a.dir=this.pointerX>=a.x?1:-1,a.vx*=Math.pow(.15,e)):Math.random()<e*.48&&(Math.random()<.45?(a.vx=(Math.random()>.5?1:-1)*(16+Math.random()*16),a.dir=a.vx>=0?1:-1):a.vx=0)),a.x+=a.vx*e,a.x<24?(a.x=24,a.vx=Math.abs(a.vx),a.dir=1):a.x>234&&(a.x=234,a.vx=-Math.abs(a.vx),a.dir=-1));if(this.actors.length===2&&!this.actors[0].dragging&&!this.actors[1].dragging){let a=this.social?.kind==="boop"?28:38,r=this.actors[1].x-this.actors[0].x;if(Math.abs(r)<a){let l=(a-Math.abs(r))*.5*(r>=0?1:-1);this.actors[0].x=ke(this.actors[0].x-l,24,234),this.actors[1].x=ke(this.actors[1].x+l,24,234)}}for(let a=this.sparks.length-1;a>=0;a--){let r=this.sparks[a];r.x+=r.vx*e,r.y+=r.vy*e,(r.kind==="star"||r.kind==="confetti"||r.kind==="spark")&&(r.vy+=85*e),r.kind==="sweat"&&(r.vy+=120*e),r.life-=e*(r.kind==="zzz"||r.kind==="bubble"?.55:r.kind==="confetti"?.95:1.45),r.life<=0&&this.sparks.splice(a,1)}}render(){let e=this.ctx;if(!e)return;e.setTransform(2,0,0,2,0,0),e.clearRect(0,0,264,68);let o=Date.now(),n=this.isSleeping(o);for(let t of this.actors)this.drawActor(e,t,o,n);if(this.orb){let t=this.orb;e.save();for(let a=0;a<t.trail.length;a++){let r=(a+1)/t.trail.length;e.fillStyle=t.color,e.globalAlpha=r*.35,e.beginPath(),e.arc(t.trail[a].x,t.trail[a].y,1.5+r*2.5,0,Math.PI*2),e.fill()}e.globalAlpha=1;let i=e.createRadialGradient(t.x-1,t.y-1,.5,t.x,t.y,5.5);i.addColorStop(0,"#ffffff"),i.addColorStop(.55,t.color),i.addColorStop(1,"rgba(56,189,248,0)"),e.fillStyle=i,e.beginPath(),e.arc(t.x,t.y,5.5,0,Math.PI*2),e.fill(),e.restore()}for(let t of this.sparks)e.save(),e.globalAlpha=ke(t.life,0,1),e.fillStyle=t.color,t.kind==="zzz"?(e.font="700 9px -apple-system, sans-serif",e.fillText("z",t.x,t.y)):t.kind==="bubble"?(e.strokeStyle=t.color,e.lineWidth=1,e.beginPath(),e.arc(t.x,t.y,t.r+.8,0,Math.PI*2),e.stroke()):t.kind==="heart"?(e.font="700 10px -apple-system, sans-serif",e.fillText("\u2665",t.x-3,t.y+3)):t.kind==="confetti"?(e.translate(t.x,t.y),e.rotate(t.life*6),e.fillRect(-t.r,-t.r*.55,t.r*2,t.r*1.1)):t.kind==="sweat"?(e.beginPath(),e.ellipse(t.x,t.y,1.6,2.6,0,0,Math.PI*2),e.fill()):(e.beginPath(),e.arc(t.x,t.y,t.r,0,Math.PI*2),e.fill()),e.restore()}drawActor(e,o,n,t){let i=n<o.sulkUntil,a=n<o.happyUntil||n<this.celebrateUntil,r=this.forceAwakeTaskRunning||mt(this.mood)||this.chatLoading,l=o.dragging?Math.sin(o.phase*2)*1.6:t?Math.sin(o.phase)*.6:Math.abs(Math.sin(o.phase))*(r?-4.2:o.vx!==0?-2.8:-1.3);if(e.save(),e.translate(o.x,o.y+l),e.scale(o.scale,o.scale),e.fillStyle=this.opts.isDark?"rgba(0,0,0,0.36)":"rgba(15,23,42,0.14)",e.beginPath(),e.ellipse(0,2-l*.4,11.5,2.8,0,0,Math.PI*2),e.fill(),r){if(e.save(),this.mood==="waiting_subagent"){let p=o.phase*.45%1;e.strokeStyle=`rgba(167, 139, 250, ${(1-p)*.85})`,e.lineWidth=1.4,e.beginPath(),e.arc(0,-25,5+p*10,Math.PI*1.18,Math.PI*1.82),e.stroke()}else this.mood==="running_tool"?(e.strokeStyle="#f59e0b",e.lineWidth=1.5,e.setLineDash([5,3]),e.beginPath(),e.ellipse(0,-26,10,3.2,o.phase*.6,0,Math.PI*2),e.stroke()):(e.strokeStyle="#38bdf8",e.lineWidth=1.4,e.setLineDash([4,3]),e.beginPath(),e.ellipse(0,-26,9.5,3,o.phase*.4,0,Math.PI*2),e.stroke());e.restore()}else(this.mood==="low_quota"||this.mood==="high_ctx")&&(e.fillStyle="#f59e0b",e.beginPath(),e.arc(0,-28+Math.sin(o.phase*2)*1.5,2.4,0,Math.PI*2),e.fill());let c=o.blinkTimer<=0||t;if(o.species==="prism-sprite"?this.drawPrismSprite(e,o,c,i,a):o.species==="quantum-fox"?this.drawQuantumFox(e,o,c,i,a):o.species==="astro-owl"?this.drawAstroOwl(e,o,c,i,a):this.drawCrystalSlime(e,o,c,i,a),e.restore(),o.bubbleText&&n<o.bubbleUntil){e.save(),e.font='600 9.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';let p=e.measureText(o.bubbleText).width,d=Math.min(254,p+12),m=17,h=ke(o.x-d/2,4,264-d-4),g=Math.max(2,o.y-49);e.fillStyle=this.opts.isDark?"rgba(17, 22, 34, 0.94)":"rgba(255, 255, 255, 0.96)",e.strokeStyle=this.opts.isDark?"rgba(125, 211, 252, 0.42)":"rgba(15, 23, 42, 0.16)",e.lineWidth=1,e.beginPath(),e.roundRect(h,g,d,m,8.5),e.fill(),e.stroke(),e.fillStyle=this.opts.isDark?"#e2e8f0":"#0f172a",e.textAlign="center",e.textBaseline="middle",e.fillText(o.bubbleText,h+d/2,g+m/2+.5,d-8),e.restore()}}drawEyes(e,o,n,t,i){e.strokeStyle="#0f172a",e.fillStyle="#0f172a",e.lineWidth=1.5,e.lineCap="round";for(let a of[-3.6,3.6])o?(e.beginPath(),e.moveTo(a-2,i),e.lineTo(a+2,i),e.stroke()):t?(e.beginPath(),e.arc(a,i+1,2,Math.PI*1.15,Math.PI*1.85),e.stroke()):(e.beginPath(),e.arc(a,i,1.55,0,Math.PI*2),e.fill(),e.fillStyle="#ffffff",e.beginPath(),e.arc(a+.45,i-.5,.55,0,Math.PI*2),e.fill(),e.fillStyle="#0f172a");n&&(e.fillStyle="rgba(251, 113, 133, 0.55)",e.beginPath(),e.arc(-6.5,i+2.5,2,0,Math.PI*2),e.arc(6.5,i+2.5,2,0,Math.PI*2),e.fill())}drawPrismSprite(e,o,n,t,i){let a=Math.sin(o.phase*2.2)*3.2;e.fillStyle="rgba(56, 189, 248, 0.58)",e.beginPath(),e.moveTo(-10,-13),e.lineTo(-18,-19+a),e.lineTo(-12,-8),e.closePath(),e.fill(),e.fillStyle="rgba(167, 139, 250, 0.58)",e.beginPath(),e.moveTo(10,-13),e.lineTo(18,-19-a),e.lineTo(12,-8),e.closePath(),e.fill();let r=e.createLinearGradient(-10,-24,10,-2);r.addColorStop(0,"#7dd3fc"),r.addColorStop(.55,"#a78bfa"),r.addColorStop(1,"#34d399"),e.fillStyle=r,e.beginPath(),e.moveTo(0,-25),e.lineTo(11,-12),e.lineTo(7,-2),e.lineTo(-7,-2),e.lineTo(-11,-12),e.closePath(),e.fill(),e.strokeStyle="rgba(255,255,255,0.75)",e.lineWidth=1.1,e.stroke(),this.drawEyes(e,n,t,i,-11)}drawQuantumFox(e,o,n,t,i){let a=Math.sin(o.phase*1.9)*3.8;e.fillStyle="#fb923c",e.beginPath(),e.ellipse(-10*o.dir,-7+a*.4,7.2,4.3,-.4*o.dir,0,Math.PI*2),e.fill(),e.fillStyle="#fef3c7",e.beginPath(),e.arc(-15.2*o.dir,-8+a*.5,2.6,0,Math.PI*2),e.fill(),e.fillStyle="#f97316",e.beginPath(),e.roundRect(-9,-15,18,14,7),e.fill(),e.beginPath(),e.moveTo(-8,-14),e.lineTo(-10,-23),e.lineTo(-2,-16),e.moveTo(8,-14),e.lineTo(10,-23),e.lineTo(2,-16),e.fill(),e.fillStyle="#fff7ed",e.beginPath(),e.ellipse(0,-6.5,7,4.6,0,0,Math.PI*2),e.fill(),this.drawEyes(e,n,t,i,-10.5)}drawAstroOwl(e,o,n,t,i){let a=e.createLinearGradient(0,-23,0,-1);a.addColorStop(0,"#6366f1"),a.addColorStop(1,"#312e81"),e.fillStyle=a,e.beginPath(),e.ellipse(0,-11,10.5,11.5,0,0,Math.PI*2),e.fill(),e.beginPath(),e.moveTo(-7,-19),e.lineTo(-10,-24),e.lineTo(-3,-21),e.moveTo(7,-19),e.lineTo(10,-24),e.lineTo(3,-21),e.fill(),e.fillStyle="#e0e7ff",e.beginPath(),e.ellipse(0,-6.5,6.2,5.2,0,0,Math.PI*2),e.fill(),e.fillStyle="#ffffff",e.beginPath(),e.arc(-3.6,-13,3.2,0,Math.PI*2),e.arc(3.6,-13,3.2,0,Math.PI*2),e.fill(),this.drawEyes(e,n,t,i,-13),e.fillStyle="#fbbf24",e.beginPath(),e.moveTo(-1.8,-10.5),e.lineTo(1.8,-10.5),e.lineTo(0,-8.2),e.closePath(),e.fill()}drawCrystalSlime(e,o,n,t,i){let a=Math.sin(o.phase*1.6)*.085;e.save(),e.scale(1+a,1-a);let r=e.createRadialGradient(-3,-15,2,0,-9,13);r.addColorStop(0,"#a5f3fc"),r.addColorStop(.55,"#2dd4bf"),r.addColorStop(1,"#0284c7"),e.fillStyle=r,e.beginPath(),e.moveTo(-11,-3),e.quadraticCurveTo(-12,-16,0,-21),e.quadraticCurveTo(12,-16,11,-3),e.quadraticCurveTo(0,0,-11,-3),e.closePath(),e.fill(),e.fillStyle="rgba(255,255,255,0.68)",e.beginPath(),e.ellipse(-4.5,-14,2.5,1.4,-.5,0,Math.PI*2),e.fill(),this.drawEyes(e,n,t,i,-9.5),e.restore()}};function ft(s){return`<div class="cv-pop-switch">${[{id:"context",label:"\u4E0A\u4E0B\u6587"},{id:"speed",label:"\u901F\u5EA6"},{id:"usage",label:"\u7528\u91CF"},{id:"task",label:"\u4EFB\u52A1"}].map(o=>`<button type="button" class="cv-pop-sw-btn${o.id===s?" is-active":""}" data-pop-switch="${o.id}">${o.label}</button>`).join("")}</div>`}var $e=["#38bdf8","#a78bfa","#14b8a6","#f59e0b","#fb7185","#60a5fa"];function V(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function R(s){let e=Math.abs(s),o=s<0?"-":"";return e>=1e9?`${o}${(e/1e9).toFixed(2)}B`:e>=1e6?`${o}${(e/1e6).toFixed(2)}M`:e>=1e3?`${o}${(e/1e3).toFixed(1)}K`:`${o}${Math.round(e)}`}function be(s,e=!1){return!Number.isFinite(s)||s<=0?"$0.000":e?s<.001?`$${s.toFixed(4)}`:`$${s.toFixed(3)}`:s<.01?`$${s.toFixed(4)}`:`$${s.toFixed(2)}`}function gt(s){if(!s||s<=0)return"\u2014";if(s<1e3)return`${Math.round(s)}ms`;let e=s/1e3;return e<10?`\u2248${e.toFixed(1)} \u79D2`:`\u2248${Math.round(e)} \u79D2`}function Le(s){return!s||s<=0?"\u2014":s<1e3?`${Math.round(s)}ms`:`${(s/1e3).toFixed(1)}s`}function Xe(s){if(!s||s<=0)return"\u2014";let e=new Date(s),o=new Date,n=String(e.getHours()).padStart(2,"0"),t=String(e.getMinutes()).padStart(2,"0"),i=String(e.getSeconds()).padStart(2,"0");if(e.getFullYear()===o.getFullYear()&&e.getMonth()===o.getMonth()&&e.getDate()===o.getDate())return`${n}:${t}:${i}`;let r=String(e.getMonth()+1).padStart(2,"0"),l=String(e.getDate()).padStart(2,"0");return`${r}-${l} ${n}:${t}`}function Nt(s){return!s||s==="Unknown"?"\u2014":s.replace(/^models\//i,"").trim()}function pn(s){if(s<6e4)return`${Math.max(1,Math.round(s/1e3))}\u79D2`;let e=Math.round(s/6e4);if(e<60)return`${e}\u5206\u949F`;let o=Math.floor(e/60),n=e%60;if(o<24)return n>0?`${o}\u5C0F\u65F6${n}\u5206`:`${o}\u5C0F\u65F6`;let t=Math.floor(o/24),i=o%24;return i>0?`${t}\u5929${i}\u5C0F\u65F6`:`${t}\u5929`}function hn(s,e){let o=new Date(s),n=new Date(e),t=a=>String(a).padStart(2,"0");return o.getFullYear()===n.getFullYear()&&o.getMonth()===n.getMonth()&&o.getDate()===n.getDate()?`${t(o.getHours())}:${t(o.getMinutes())} ~ ${t(n.getHours())}:${t(n.getMinutes())}`:`${o.getMonth()+1}/${o.getDate()} ${t(o.getHours())}:${t(o.getMinutes())} ~ ${n.getMonth()+1}/${n.getDate()} ${t(n.getHours())}:${t(n.getMinutes())}`}function un(s,e,o){let n=s?.recentTurns??[];if(n.length===0)return'<div class="cv-empty">\u7B49\u5F85\u672C\u4F1A\u8BDD\u4EA7\u751F\u8F6E\u6B21\u8BB0\u5F55\u540E\u81EA\u52A8\u7ED8\u5236\u8109\u51B2\u8D8B\u52BF</div>';let t=510,i=44,a=4,r=4,l=Math.max(7,Math.min(18,Math.floor((t-a*2-r*(n.length-1))/n.length))),c=n.length*l+(n.length-1)*r,p=Math.max(a,t-a-c),d=n.map(b=>e==="total"?b.usedTokens:Math.abs(b.deltaTokens)),m=Math.max(1,...d),h=n.map((b,k)=>{let y=e==="total"?b.usedTokens:Math.abs(b.deltaTokens),u=Math.max(3.5,Math.round(y/m*(i-10))),w=p+k*(l+r),$=i-3-u,L=e==="delta"&&b.deltaTokens<0,I=k===n.length-1,N=L?"#10b981":I?"#38bdf8":o?"rgba(56, 189, 248, 0.45)":"rgba(14, 165, 233, 0.42)",F=`\u7B2C ${b.idx} \u8F6E \xB7 \u4E0A\u4E0B\u6587 ${R(b.usedTokens)} \xB7 \u53D8\u5316 ${b.deltaTokens>=0?"+":""}${R(b.deltaTokens)}${b.tps?` \xB7 ${b.tps} tok/s`:""}`;return`<rect x="${w.toFixed(1)}" y="${$.toFixed(1)}" width="${l}" height="${u}" rx="2" fill="${N}"><title>${V(F)}</title></rect>`}).join(""),g=n[n.length-1],v=`${g.deltaTokens>=0?"+":""}${R(g.deltaTokens)}`;return`
    <svg class="cv-svg-chart" style="height:44px;" viewBox="0 0 ${t} ${i}" preserveAspectRatio="none">
      <line x1="0" y1="${i-3}" x2="${t}" y2="${i-3}" stroke="${o?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="1" />
      ${h}
    </svg>
    <div class="cv-chart-foot">
      <span>\u8FD1 ${n.length} \u8F6E\u4E0A\u4E0B\u6587\u8F68\u8FF9</span>
      <span>\u6700\u65B0 #${g.idx}\uFF1A${R(g.usedTokens)}\uFF08\u672C\u8F6E ${v}\uFF09</span>
    </div>
  `}function mn(s,e,o){let n=(s?.recentTurns??[]).filter(z=>z.tps!==null&&z.tps>0);if(n.length===0)return'<div class="cv-empty">\u7B49\u5F85\u6D41\u5F0F\u751F\u6210\u5B8C\u6210\u540E\u663E\u793A\u5404\u8F6E\u541E\u5410\u8D8B\u52BF</div>';let t=510,i=78,a=32,r=12,l=11,c=15,p=t-a-r,d=i-l-c,m=n.map(z=>z.tps),h=Math.max(10,...m),g=Math.min(...m),v=Math.round(m.reduce((z,C)=>z+C,0)/m.length),b=Math.max(20,Math.ceil(h*1.14/10)*10),k=o?"rgba(255,255,255,0.07)":"rgba(15,23,42,0.07)",y=o?"#7c8496":"#94a3b8";if(e==="bar"){let C=Math.max(8,Math.min(22,Math.floor((p-4*(n.length-1))/n.length))),O=n.length*C+(n.length-1)*4,P=a+Math.max(0,p-O),q=n.map((X,de)=>{let ge=Math.max(4,Math.round(X.tps/b*d)),Te=P+de*(C+4),ze=Te+C*.5,He=l+d-ge,fe=X.tps>=95?"#22c55e":X.tps>=50?"#f59e0b":"#f97316";return`<rect class="cv-speed-hit cv-bar-rect" x="${Te.toFixed(1)}" y="${He.toFixed(1)}" width="${C}" height="${ge}" rx="2.8" fill="${fe}" opacity="${de===n.length-1?"1":"0.78"}" data-pt-idx="${X.idx}" data-pt-tps="${X.tps}" data-pt-ttft="${V(Le(X.ttftMs))}" data-pt-dur="${V(gt(X.durationMs??X.streamingMs))}" data-pt-out="${V(R(X.outputTokens))}" data-pt-clock="${V(Xe(X.timestampMs))}" data-pt-x="${ze.toFixed(1)}" data-pt-y="${He.toFixed(1)}" />`}).join(""),oe=l+d-v/b*d;return`
      <div class="cv-speed-chart-wrap" data-speed-interactive="1" data-vb-w="${t}" data-vb-h="${i}">
        <svg class="cv-svg-chart" style="height:${i}px;" viewBox="0 0 ${t} ${i}">
          <line x1="${a}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${k}" stroke-width="1" />
          <line x1="${a}" y1="${l+d}" x2="${t-r}" y2="${l+d}" stroke="${k}" stroke-width="1" />
          <line x1="${a}" y1="${oe.toFixed(1)}" x2="${t-r}" y2="${oe.toFixed(1)}" stroke="rgba(251,191,36,0.48)" stroke-width="1" stroke-dasharray="3 3" />
          <line class="cv-crosshair" x1="0" y1="${l}" x2="0" y2="${l+d}" stroke="${o?"rgba(148,187,255,0.42)":"rgba(59,130,246,0.38)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
          <text x="${a-5}" y="${l+3}" text-anchor="end" fill="${y}" font-size="8.5">${b}</text>
          <text x="${a-5}" y="${oe+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${v}</text>
          <text x="${a-5}" y="${l+d+2}" text-anchor="end" fill="${y}" font-size="8.5">0</text>
          ${q}
        </svg>
        <div class="cv-speed-tip" style="display:none;"></div>
      </div>
      <div class="cv-chart-foot">
        <span>\u60AC\u505C\u67F1\u4F53\u67E5\u770B\u5404\u8F6E\u901F\u7387 \xB7 \u5747\u503C ${v} tok/s</span>
        <span>\u8C37\u503C ${g} / \u5CF0\u503C ${h} tok/s</span>
      </div>
    `}let u=n.map((z,C)=>{let O=n.length===1?a+p*.5:a+C/(n.length-1)*p,P=l+d-z.tps/b*d;return{x:O,y:P,p:z}}),w=`M ${u[0].x.toFixed(1)} ${u[0].y.toFixed(1)}`;for(let z=0;z<u.length-1;z++){let C=u[Math.max(0,z-1)],O=u[z],P=u[z+1],q=u[Math.min(u.length-1,z+2)],oe=O.x+(P.x-C.x)/6,X=Math.max(l,Math.min(l+d,O.y+(P.y-C.y)/6)),de=P.x-(q.x-O.x)/6,ge=Math.max(l,Math.min(l+d,P.y-(q.y-O.y)/6));w+=` C ${oe.toFixed(1)} ${X.toFixed(1)}, ${de.toFixed(1)} ${ge.toFixed(1)}, ${P.x.toFixed(1)} ${P.y.toFixed(1)}`}let $=l+d,L=`${w} L ${u[u.length-1].x.toFixed(1)} ${$.toFixed(1)} L ${u[0].x.toFixed(1)} ${$.toFixed(1)} Z`,I=l+d-v/b*d,N=u.map(({x:z,y:C,p:O},P)=>{let q=P===u.length-1,oe=O.tps>=95?"#22c55e":O.tps>=50?"#f59e0b":"#f97316",X=`data-pt-idx="${O.idx}" data-pt-tps="${O.tps}" data-pt-ttft="${V(Le(O.ttftMs))}" data-pt-dur="${V(gt(O.durationMs??O.streamingMs))}" data-pt-out="${V(R(O.outputTokens))}" data-pt-clock="${V(Xe(O.timestampMs))}" data-pt-x="${z.toFixed(1)}" data-pt-y="${C.toFixed(1)}"`;return q?`<circle cx="${z.toFixed(1)}" cy="${C.toFixed(1)}" r="6" fill="${oe}" opacity="0.22" /><circle class="cv-speed-hit cv-dot-pt" cx="${z.toFixed(1)}" cy="${C.toFixed(1)}" r="3.4" fill="${oe}" stroke="${o?"#12141b":"#ffffff"}" stroke-width="1.5" ${X} />`:`<circle class="cv-speed-hit cv-dot-pt" cx="${z.toFixed(1)}" cy="${C.toFixed(1)}" r="2.6" fill="${oe}" stroke="${o?"#12141b":"#ffffff"}" stroke-width="1" ${X} />`}).join(""),F=u[u.length-1],U=Math.min(t-r-4,Math.max(a+26,F.x)),Z=Math.max(l+9,F.y-8);return`
    <div class="cv-speed-chart-wrap" data-speed-interactive="1" data-vb-w="${t}" data-vb-h="${i}">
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
        <line x1="${a}" y1="${l}" x2="${t-r}" y2="${l}" stroke="${k}" stroke-width="1" />
        <line x1="${a}" y1="${l+d*.5}" x2="${t-r}" y2="${l+d*.5}" stroke="${k}" stroke-width="1" />
        <line x1="${a}" y1="${$}" x2="${t-r}" y2="${$}" stroke="${k}" stroke-width="1" />
        <line x1="${a}" y1="${I.toFixed(1)}" x2="${t-r}" y2="${I.toFixed(1)}" stroke="rgba(251,191,36,0.52)" stroke-width="1" stroke-dasharray="3 3" />
        <line class="cv-crosshair" x1="0" y1="${l}" x2="0" y2="${$}" stroke="${o?"rgba(148,187,255,0.45)":"rgba(59,130,246,0.42)"}" stroke-width="1" stroke-dasharray="2 2" style="display:none;" />
        <text x="${a-5}" y="${l+3}" text-anchor="end" fill="${y}" font-size="8.5">${b}</text>
        <text x="${a-5}" y="${I+3}" text-anchor="end" fill="#f59e0b" font-size="8.5">${v}</text>
        <text x="${a-5}" y="${$+2}" text-anchor="end" fill="${y}" font-size="8.5">0</text>
        ${n.length>1?`<path d="${L}" fill="url(#cvSpeedAreaGrad)" />`:""}
        ${n.length>1?`<path d="${w}" fill="none" stroke="url(#cvSpeedLineGrad)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />`:""}
        ${N}
        <text x="${U.toFixed(1)}" y="${Z.toFixed(1)}" text-anchor="end" fill="${o?"#fde68a":"#b45309"}" font-size="8.5" font-weight="700">${F.p.tps} t/s</text>
        <text x="${a}" y="${i-3}" fill="${y}" font-size="8">#${n[0].idx}</text>
        <text x="${t-r}" y="${i-3}" text-anchor="end" fill="${y}" font-size="8">#${n[n.length-1].idx}</text>
      </svg>
      <div class="cv-speed-tip" style="display:none;"></div>
    </div>
    <div class="cv-chart-foot">
      <span>\u79FB\u52A8\u9F20\u6807\u60AC\u6D6E\u8FFD\u8E2A\u5404\u8F6E\u901F\u7387 \xB7 \u5747\u503C ${v} tok/s</span>
      <span>\u8C37\u503C ${g} / \u5CF0\u503C ${h} tok/s</span>
    </div>
  `}function bn(s,e,o){let n=o?["#1d2030","#312e81","#4338ca","#6366f1","#818cf8"]:["#eff2f7","#c7d2fe","#a5b4fc","#7c8cf8","#4f46e5"],t=s.filter(A=>typeof A.timestampMs=="number"&&A.timestampMs>0);if(t.length===0)return{html:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u65E0\u5E26\u65F6\u95F4\u6233\u7684\u8BF7\u6C42\u8BB0\u5F55</div>',rangeLabel:"\u5F53\u524D\u4F1A\u8BDD",spanText:"",unitText:""};let i=t.map(A=>A.timestampMs),a=Math.min(...i),r=Math.max(...i),l=Math.max(1e3,r-a),c=A=>String(A).padStart(2,"0"),p=A=>{let D=new Date(A);return`${c(D.getHours())}:${c(D.getMinutes())}`},d=(A,D)=>{let j=new Date(A),ie=new Date(D);return`${c(j.getHours())}:${c(j.getMinutes())}:${c(j.getSeconds())}-${c(ie.getMinutes())}:${c(ie.getSeconds())}`},m=(A,D)=>{let j=new Date(A),ie=new Date(D);return`${j.getMonth()+1}/${j.getDate()} ${c(j.getHours())}:${c(j.getMinutes())}-${c(ie.getHours())}:${c(ie.getMinutes())}`},h=[{colStepMs:1e4,rows:5,unitText:"2\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+4s"},{row:4,text:"+8s"}],formatColAxis:p,formatSlotRange:d},{colStepMs:3e4,rows:5,unitText:"6\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+12s"},{row:4,text:"+24s"}],formatColAxis:p,formatSlotRange:d},{colStepMs:6e4,rows:4,unitText:"15\u79D2/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":30"},{row:3,text:":45"}],formatColAxis:p,formatSlotRange:d},{colStepMs:2*6e4,rows:4,unitText:"30\u79D2/\u683C",rowLabels:[{row:0,text:"+0s"},{row:2,text:"+1\u5206"},{row:3,text:"+90s"}],formatColAxis:p,formatSlotRange:d},{colStepMs:5*6e4,rows:5,unitText:"1\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+2\u5206"},{row:4,text:"+4\u5206"}],formatColAxis:p,formatSlotRange:m},{colStepMs:10*6e4,rows:5,unitText:"2\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+4\u5206"},{row:4,text:"+8\u5206"}],formatColAxis:p,formatSlotRange:m},{colStepMs:15*6e4,rows:5,unitText:"3\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+6\u5206"},{row:4,text:"+12\u5206"}],formatColAxis:p,formatSlotRange:m},{colStepMs:30*6e4,rows:6,unitText:"5\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+10\u5206"},{row:4,text:"+20\u5206"}],formatColAxis:p,formatSlotRange:m},{colStepMs:60*6e4,rows:6,unitText:"10\u5206\u949F/\u683C",rowLabels:[{row:0,text:":00"},{row:2,text:":20"},{row:4,text:":40"}],formatColAxis:A=>{let D=new Date(A);return`${D.getMonth()+1}/${D.getDate()} ${c(D.getHours())}\u65F6`},formatSlotRange:m},{colStepMs:120*6e4,rows:4,unitText:"30\u5206\u949F/\u683C",rowLabels:[{row:0,text:"+0\u5206"},{row:2,text:"+1\u65F6"},{row:3,text:"+90\u5206"}],formatColAxis:A=>{let D=new Date(A);return`${D.getMonth()+1}/${D.getDate()} ${c(D.getHours())}\u65F6`},formatSlotRange:m},{colStepMs:360*6e4,rows:6,unitText:"1\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"+0\u65F6"},{row:2,text:"+2\u65F6"},{row:4,text:"+4\u65F6"}],formatColAxis:A=>{let D=new Date(A);return`${D.getMonth()+1}/${D.getDate()} ${c(D.getHours())}\u65F6`},formatSlotRange:m},{colStepMs:864e5,rows:6,unitText:"4\u5C0F\u65F6/\u683C",rowLabels:[{row:0,text:"00\u65F6"},{row:2,text:"08\u65F6"},{row:4,text:"16\u65F6"}],formatColAxis:A=>{let D=new Date(A);return`${D.getMonth()+1}/${D.getDate()}`},formatSlotRange:m}],g=38,v=(A,D)=>{if(D===864e5){let j=new Date(A);return j.setHours(0,0,0,0),j.getTime()}return Math.floor(A/D)*D},b=h[h.length-1];for(let A of h){let D=v(a,A.colStepMs);if(Math.floor((r-D)/A.colStepMs)+1<=g){b=A;break}}let{colStepMs:k,rows:y,unitText:u,rowLabels:w,formatColAxis:$,formatSlotRange:L}=b,I=k/y,N=v(a,k),F=Math.floor((r-N)/k)+1;F>g&&(N=N+(F-g)*k,F=g);let U=Array.from({length:F*y},(A,D)=>{let j=Math.floor(D/y),ie=D%y,pe=N+j*k+ie*I;return{startMs:pe,endMs:pe+I,tokens:0,requests:0,costUsd:0}});for(let A of t){let j=A.timestampMs-N;if(j<0)continue;let ie=Math.floor(j/k);if(ie<0||ie>=F)continue;let pe=Math.min(y-1,Math.floor((j-ie*k)/I)),Be=U[ie*y+pe];Be&&(Be.requests+=1,Be.tokens+=A.inputTokens+A.cacheReadTokens+A.outputTokens,Be.costUsd+=A.costUsd)}let Z=A=>e==="requests"?A.requests:e==="cost"?A.costUsd:A.tokens,z=U.filter(A=>A.requests>0),C=z.length>0?Math.max(...z.map(Z),1e-4):1,O=28,P=2.4,oe=(522-O-2-P*Math.max(0,F-1))/Math.max(1,F),X=Number(Math.max(9.2,Math.min(18,oe)).toFixed(1)),de=X+P,ge=13,Te=O+F*de+2,ze=ge+y*de+2,He=o?"#7c8496":"#94a3b8",fe=k>=36e5?6:8,ue=Math.max(2,Math.ceil(F/fe)),Ce=[],Re="",Ke=-99;for(let A=0;A<F;A++){let D=A===F-1;if(A%ue!==0&&!D||D&&A-Ke<Math.max(3,Math.floor(ue*.6)))continue;let j=$(N+A*k);if(j===Re&&!D)continue;Re=j,Ke=A;let ie=D?O+F*de-P:O+A*de,pe=D?"end":"start";Ce.push(`<text x="${ie.toFixed(1)}" y="10" text-anchor="${pe}" fill="${He}" font-size="8.5">${j}</text>`)}let Qe=w.map(A=>`<text x="0" y="${(ge+A.row*de+X-2).toFixed(1)}" fill="${He}" font-size="8.5">${A.text}</text>`).join(""),_e=[];for(let A=0;A<F;A++)for(let D=0;D<y;D++){let j=U[A*y+D],ie=Z(j),pe=0;if(ie>0){let De=ie/C;pe=De>.72?4:De>.44?3:De>.18?2:1}let Be=O+A*de,Ve=ge+D*de,je=j.requests>0?`${L(j.startMs,j.endMs)} \xB7 ${j.requests} \u6B21\u8BF7\u6C42 \xB7 Token ${R(j.tokens)} \xB7 \u4F30 ${be(j.costUsd,!0)}`:`${L(j.startMs,j.endMs)} \xB7 \u65E0\u8BF7\u6C42`;_e.push(`<rect x="${Be.toFixed(1)}" y="${Ve.toFixed(1)}" width="${X}" height="${X}" rx="2.5" fill="${n[pe]}"><title>${V(je)}</title></rect>`)}let Ne=n.map(A=>`<span class="cv-hm-sq" style="background:${A};"></span>`).join(""),We=hn(a,r),Ze=pn(l);return{html:`
    <div class="cv-hm-wrap">
      <svg class="cv-hm-svg" style="max-width:${Te.toFixed(0)}px;" viewBox="0 0 ${Te.toFixed(0)} ${ze.toFixed(0)}" preserveAspectRatio="xMinYMid meet">
        ${Ce.join("")}
        ${Qe}
        ${_e.join("")}
      </svg>
    </div>
    <div class="cv-hm-legend">
      <span class="cv-lbl">\u6D3B\u8DC3 ${z.length} \u4E2A\u65F6\u6BB5 \xB7 \u6301\u7EED ${Ze}\uFF08${u}\uFF09</span>
      <span class="cv-hm-scale"><span>\u5C11</span>${Ne}<span>\u591A</span></span>
    </div>
  `,rangeLabel:We,spanText:Ze,unitText:u}}function gn(s){let e=s.session,o=e?.contextUsedTokens??0,n=e?.contextMaxTokens??0,t=e?.contextUsagePercent??0,i=Math.max(0,n-o),a=e?.totalInputTokens??0,r=e?.totalCacheReadTokens??0,l=e?.totalOutputTokens??0,c=a+r+l,p=e?.recentTurns??[],d=p.length>0?p[p.length-1]:null,m=e?.categories??[],h=m.reduce((C,O)=>C+O.tokens,0)||o||1,g=n>0&&t>=80,v=p.filter(C=>C.deltaTokens>0).map(C=>C.deltaTokens),b=v.length>0?v.reduce((C,O)=>C+O,0)/v.length:0,k=n*.8,y=n<=0?"":o>=k?"\u5DF2\u8D85 80% \u8B66\u6212\u7EBF":b>500?`\u8DDD 80% \u7EA6 ~${Math.max(1,Math.floor((k-o)/b))} \u8F6E`:`\u8DDD 80% \u5C1A\u4F59 ${R(k-o)}`,u=a+r,w=u>0?Math.round(r*.9/u*100):0,$=e&&e.estimatedCostUsd>0&&w>0?e.estimatedCostUsd*(w/Math.max(12,100-w)):0,L=!e||n<=0?{cls:"",txt:"\u8BFB\u53D6\u4E2D"}:t>=80?{cls:"is-danger",txt:"\u4E34\u754C\u8B66\u6212"}:t>=60?{cls:"is-warn",txt:"\u6C34\u4F4D\u504F\u9AD8"}:{cls:"is-ok",txt:"\u5145\u88D5"},I=m.length>0&&n>0?m.map((C,O)=>`<span class="cv-seg-bar" style="width:${Math.max(.8,Math.min(100,C.tokens/n*100)).toFixed(2)}%;background:${$e[O%$e.length]}" title="${V(C.label)}: ${R(C.tokens)} (${C.percent}%)"></span>`).join(""):`<span class="cv-seg-bar" style="width:${Math.min(100,t).toFixed(1)}%;background:${t>=80?"#f43f5e":t>=60?"#f59e0b":"linear-gradient(90deg,#14b8a6,#38bdf8)"}"></span>`,N=Math.max(1,a+r+l),F=s.subTrack==="comp"?m.length>0?m.map((C,O)=>`<span class="cv-seg-bar" style="width:${Math.max(1.2,C.tokens/h*100).toFixed(2)}%;background:${$e[O%$e.length]}" title="${V(C.label)}: ${R(C.tokens)}"></span>`).join(""):'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>':[{lbl:"\u65B0\u589E\u8F93\u5165",val:a,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:r,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:l,col:"#a78bfa"}].filter(C=>C.val>0).map(C=>`<span class="cv-seg-bar" style="width:${(C.val/N*100).toFixed(2)}%;background:${C.col}" title="${C.lbl}: ${R(C.val)}"></span>`).join("")||'<span class="cv-seg-bar" style="width:100%;background:rgba(148,163,184,0.26)"></span>',U=s.subTrack==="comp"?m.length>0?m.slice(0,4).map((C,O)=>`<span class="cv-legend-item"><span class="cv-dot" style="background:${$e[O%$e.length]}"></span>${V(C.label)} ${R(C.tokens)}</span>`).join(""):'<span class="cv-legend-item">\u7B49\u5F85\u4F1A\u8BDD\u4EA7\u751F\u4E0A\u4E0B\u6587\u5206\u7C7B\u660E\u7EC6</span>':`
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u65B0\u589E ${R(a)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#10b981"></span>\u7F13\u8BFB ${R(r)}</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#a78bfa"></span>\u8F93\u51FA ${R(l)}</span>
      `,Z=st.map(C=>`<button type="button" class="cv-viz-btn${C.id===s.vizStyle?" is-active":""}" data-viz="${C.id}" title="${V(C.label)}\uFF1A${V(C.desc)}">${C.short}</button>`).join(""),z=(()=>{if(!e?.lastRequestAtMs)return"";let C=Math.max(0,Math.floor((3e5-(Date.now()-e.lastRequestAtMs))/1e3));if(C>0){let O=Math.floor(C/60),P=C%60;return`<span class="cv-pill is-ok" title="\u63D0\u793A\u7F13\u5B58 5 \u5206\u949F\u4F30\u7B97\u70ED\u7A97">\u7F13\u5B58\u70ED\u7A97 ${O}:${String(P).padStart(2,"0")}</span>`}return""})();return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${ft("context")}
        <span class="cv-model-badge">${V(s.modelLabel)}</span>
        <span class="cv-pill ${L.cls}">${L.txt}</span>
        ${z}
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
              <span class="cv-used-big">${n>0?R(o):"--"}</span>
              <span class="cv-limit-sub"> / ${n>0?R(n):"--"}</span>
            </div>
            ${g?'<button type="button" class="cv-compact-btn" data-act="compact" title="\u4E0A\u4E0B\u6587\u5DF2\u8D85\u8FC7 80%\uFF0C\u5B89\u5168\u53D1\u9001 /compact \u538B\u7F29\uFF08\u82E5\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u4E0D\u4F1A\u8986\u76D6\uFF09">\u26A1 \u538B\u7F29</button>':`<span class="cv-eta-hint">${V(y)}</span>`}
          </div>
          <div class="cv-rem-line">
            <span>${n>0?`\u5DF2\u5360 ${t}% \xB7 \u5269\u4F59 ${R(i)}`:"\u5F53\u524D\u4F1A\u8BDD\u4E0A\u4E0B\u6587\u5C1A\u672A\u5C31\u7EEA"}</span>
            ${g?`<span class="cv-eta-warn">${V(y)}</span>`:""}
          </div>
          ${s.compactNotice?`<div class="cv-notice">${V(s.compactNotice)}</div>`:""}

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
            ${I}
          </div>
          <div class="cv-sub-track" title="\u526F\u8F68\uFF1A\u5185\u90E8\u6784\u6210\u653E\u5927\u81F3 100%">
            ${F}
          </div>
          <div class="cv-legend">${U}</div>
        </div>
      </div>
      <div class="cv-viz-bar" role="group" aria-label="\u5207\u6362\u4E0A\u4E0B\u6587\u5360\u6BD4\u6837\u5F0F">${Z}</div>
    </div>

    <div class="cv-kpi-4">
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u7F13\u5B58\u547D\u4E2D</div>
        <div class="cv-kpi-val is-save">${e?`${e.cacheHitRate}%`:"--"}</div>
        <div class="cv-kpi-sub">\u7F13\u8BFB ${R(r)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u672C\u4F1A\u8BDD\u603B\u8BA1</div>
        <div class="cv-kpi-val">${c>0?R(c):"--"}</div>
        <div class="cv-kpi-sub">\u8F93\u51FA ${R(l)}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6D41\u5F0F / \u9996\u5B57</div>
        <div class="cv-kpi-val is-speed">${e?.streamingTps?`${e.streamingTps}`:"--"}</div>
        <div class="cv-kpi-sub">${e?.avgTtftMs?`TTFT ${Le(e.avgTtftMs)}`:"tok/s"}</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u53C2\u8003\u4F30\u7B97</div>
        <div class="cv-kpi-val">${e?be(e.estimatedCostUsd):"--"}</div>
        <div class="cv-kpi-sub">${$>.005?`\u7F13\u5B58\u7701 ${be($)}`:"\u672C\u5730\u6D4B\u7B97"}</div>
      </div>
    </div>

    <div class="cv-card">
      <div class="cv-sec-title">
        <span title="\u5C55\u793A\u6BCF\u8F6E\u53D1\u9001\u7ED9\u6A21\u578B\u7684\u4E0A\u4E0B\u6587\u4F53\u79EF\u53D8\u5316\uFF1A\u603B\u91CF=\u7D2F\u8BA1\u4E0A\u4E0B\u6587\u4F53\u79EF\uFF0C\u5355\u8F6E\u589E\u91CF=\u6BCF\u8F6E\u51C0\u589E\u51CF\uFF08\u7EFF\u8272\u8868\u793A\u538B\u7F29\u91CA\u653E\uFF09">\u6BCF\u8F6E\u4E0A\u4E0B\u6587\u53D8\u5316</span>
        <div class="cv-seg">
          <button type="button" class="${s.trendMode==="total"?"is-active":""}" data-trend="total">\u6BCF\u8F6E\u603B\u91CF</button>
          <button type="button" class="${s.trendMode==="delta"?"is-active":""}" data-trend="delta">\u5355\u8F6E\u589E\u91CF</button>
        </div>
      </div>
      ${un(e,s.trendMode,s.isDark)}
    </div>

    ${d?`
      <div class="cv-card">
        <div class="cv-sec-title" style="margin-bottom:4px;">
          <span>\u6700\u65B0\u7B2C ${d.idx} \u8F6E\u8C03\u7528\u660E\u7EC6</span>
          <span>${Xe(d.timestampMs)} \xB7 ${V(Nt(d.modelName!=="Unknown"?d.modelName:s.modelLabel))}</span>
        </div>
        <div class="cv-latest-grid">
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u4E0A\u4E0B\u6587\u589E\u91CF</div>
            <div class="cv-latest-v ${d.deltaTokens<0?"is-down":"is-up"}">${d.deltaTokens>=0?"+":""}${R(d.deltaTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u65B0\u589E / \u7F13\u8BFB</div>
            <div class="cv-latest-v">${R(d.inputTokens)} / ${R(d.cacheReadTokens)}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u672C\u8F6E\u4EA7\u51FA</div>
            <div class="cv-latest-v">${R(d.outputTokens)}${d.thinkingTokens>0?` (\u601D${R(d.thinkingTokens)})`:""}</div>
          </div>
          <div class="cv-latest-cell">
            <div class="cv-latest-k">\u901F\u7387 / \u8017\u65F6</div>
            <div class="cv-latest-v">${d.tps?`${d.tps} t/s`:"\u2014"} \xB7 ${Le(d.durationMs??d.streamingMs)}</div>
          </div>
        </div>
      </div>`:""}
  `}function fn(s){let e=s.session,o=e?.recentTurns??[],n=e?.streamingTps??null,t=e?.peakTps??null,i=e?.avgTtftMs??null,a=e?.totalOutputTokens??0,r=e?.totalThinkingTokens??0,l=Math.max(0,a-r),c=Math.max(1,l+r),p=Math.round(l/c*100),d=100-p,m=o.map(b=>b.durationMs??b.streamingMs).filter(b=>!!(b&&b>0)),h=m.length>0?Math.round(m.reduce((b,k)=>b+k,0)/m.length):null,g=n===null?{cls:"",txt:"\u5F85\u751F\u6210"}:n>=95?{cls:"is-ok",txt:"\u6781\u901F\u6D41\u7545"}:n>=50?{cls:"is-warn",txt:"\u9AD8\u6548\u7A33\u5065"}:{cls:"is-danger",txt:"\u6DF1\u5EA6\u601D\u8003 / \u504F\u6162"},v=[...o].reverse().slice(0,10);return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${ft("speed")}
        <span class="cv-model-badge">${V(s.modelLabel)}</span>
        <span class="cv-pill ${g.cls}">\u26A1 ${g.txt}</span>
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
        <div class="cv-kpi-val">${Le(i)}</div>
        <div class="cv-kpi-sub">TTFT \u54CD\u5E94</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u5E73\u5747\u603B\u8017\u65F6</div>
        <div class="cv-kpi-val">${Le(h)}</div>
        <div class="cv-kpi-sub">\u7AEF\u5230\u7AEF\u5355\u8F6E</div>
      </div>
      <div class="cv-kpi">
        <div class="cv-kpi-lbl">\u6DF1\u5EA6\u601D\u8003</div>
        <div class="cv-kpi-val">${r>0?R(r):"--"}</div>
        <div class="cv-kpi-sub">\u5360\u8F93\u51FA ${a>0?`${d}%`:"--"}</div>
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
      ${mn(e,s.speedChart,s.isDark)}
      <div class="cv-sub-track" style="height:5px;margin-top:6px;">
        <span class="cv-seg-bar" style="width:${a>0?p:0}%;background:#38bdf8"></span>
        <span class="cv-seg-bar" style="width:${a>0?d:0}%;background:#f59e0b"></span>
      </div>
      <div class="cv-legend">
        <span class="cv-legend-item"><span class="cv-dot" style="background:#38bdf8"></span>\u6B63\u6587\u54CD\u5E94 ${R(l)} (${a>0?p:0}%)</span>
        <span class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003 ${R(r)} (${a>0?d:0}%)</span>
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
                    <th class="r">\u4EA7\u51FA / \u589E\u91CF</th>
                  </tr>
                </thead>
                <tbody>
                  ${v.map(b=>{let k=b.durationMs??b.streamingMs,y=k?k>=3e4?"slow":k>=1e4?"mid":"fast":"",u=b.tps?b.tps>=95?"fast":b.tps>=50?"mid":"slow":"";return`<tr>
                        <td class="mut">${Xe(b.timestampMs)}</td>
                        <td>#${b.idx}</td>
                        <td class="cv-mod-cell" title="${V(b.modelName)}">${V(Nt(b.modelName))}</td>
                        <td class="r">${Le(b.ttftMs)}</td>
                        <td class="r ${y}">${Le(k)}</td>
                        <td class="r ${u}">${b.tps?`${b.tps} t/s`:"\u2014"}</td>
                        <td class="r">${R(b.outputTokens)} / ${b.deltaTokens>=0?"+":""}${R(b.deltaTokens)}</td>
                      </tr>`}).join("")}
                </tbody>
              </table>
            </div>`:'<div class="cv-empty">\u5C1A\u65E0\u9010\u8F6E\u6027\u80FD\u660E\u7EC6\u8BB0\u5F55\u3002</div>'}
    </div>
  `}function vn(s,e){let o=s?.contextUsedTokens??0,n=s?.totalInputTokens??0,t=s?.totalCacheReadTokens??0,i=s?.totalOutputTokens??0,a=s?.totalThinkingTokens??0,r=n+t+i,l=s?.categories??[],c=n+t,p=c>0?Math.round(t*.9/c*100):0,d=s&&s.estimatedCostUsd>0&&p>0?s.estimatedCostUsd*(p/Math.max(12,100-p)):0,m=[{lbl:"\u65B0\u589E\u8F93\u5165",val:n,col:"#38bdf8"},{lbl:"\u7F13\u5B58\u8BFB\u53D6",val:t,col:"#10b981"},{lbl:"\u6A21\u578B\u8F93\u51FA",val:i,col:"#a78bfa"}],h=Math.max(1,n+t+i),g=30,v=2*Math.PI*g,b=0,k=m.map(y=>{if(y.val<=0)return"";let u=y.val/h,w=u*v,$=-b*v;return b+=u,`<circle cx="38" cy="38" r="${g}" fill="none" stroke="${y.col}" stroke-width="8.5" stroke-dasharray="${w.toFixed(2)} ${(v-w).toFixed(2)}" stroke-dashoffset="${$.toFixed(2)}" transform="rotate(-90 38 38)" />`}).join("");return`
    <div class="cv-session-stack">
      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210</span>
          <span>\u4F30 ${s?be(s.estimatedCostUsd):"$0.00"}</span>
        </div>
        <div class="cv-donut-wide">
          <svg class="cv-donut-svg" viewBox="0 0 76 76" aria-hidden="true">
            <circle cx="38" cy="38" r="${g}" fill="none" stroke="${e?"rgba(255,255,255,0.08)":"rgba(15,23,42,0.08)"}" stroke-width="8.5" />
            ${k}
            <text x="38" y="36" text-anchor="middle" fill="${e?"#f1f5f9":"#0f172a"}" font-size="11" font-weight="700">${r>0?R(r):"--"}</text>
            <text x="38" y="47" text-anchor="middle" fill="${e?"#989fae":"#64748b"}" font-size="7.5">\u672C\u4F1A\u8BDD</text>
          </svg>
          <div class="cv-donut-metrics">
            ${m.map(y=>`
              <div class="cv-donut-cell">
                <div class="cv-legend-item"><span class="cv-dot" style="background:${y.col}"></span>${y.lbl}</div>
                <div class="cv-donut-cell-v"><strong>${R(y.val)}</strong> <span class="cv-lbl">(${r>0?Math.round(y.val/h*100):0}%)</span></div>
              </div>`).join("")}
            <div class="cv-donut-cell">
              <div class="cv-legend-item"><span class="cv-dot" style="background:#f59e0b"></span>\u6DF1\u5EA6\u601D\u8003</div>
              <div class="cv-donut-cell-v"><strong>${R(a)}</strong></div>
            </div>
          </div>
        </div>
        ${t>0?`<div class="cv-save-strip">
                <span>\u2726 \u63D0\u793A\u8BCD\u7F13\u5B58\u547D\u4E2D\u7387 ${s?.cacheHitRate??0}%</span>
                <span>\u7701\u7EA6 ${p}% \u8F93\u5165\u8D39${d>.005?`\uFF08\u2248 ${be(d)}\uFF09`:""}</span>
              </div>`:""}
      </div>

      <div class="cv-card" style="margin-bottom:0;">
        <div class="cv-sec-title">
          <span>\u4E0A\u4E0B\u6587\u89E3\u5256\u53F0 \xB7 \u5206\u7C7B\u6E05\u5355</span>
          <span>${l.length>0?`${l.length} \u7C7B \xB7 ${R(o)}`:"\u6682\u65E0\u660E\u7EC6"}</span>
        </div>
        ${l.length>0?`<div class="cv-cat-list">${l.map((y,u)=>`
                <div class="cv-cat-item">
                  <div class="cv-cat-head">
                    <span class="cv-legend-item" style="color:${e?"#e2e8f0":"#1e293b"};">
                      <span class="cv-dot" style="background:${$e[u%$e.length]}"></span>
                      <span>${V(y.label)}</span>
                    </span>
                    <span><strong>${R(y.tokens)}</strong> <span class="cv-lbl">(${y.percent}%)</span></span>
                  </div>
                  <div class="cv-bar-track">
                    <div class="cv-bar-fill" style="width:${Math.min(100,y.percent)}%;background:${$e[u%$e.length]}"></div>
                  </div>
                  ${y.children&&y.children.length>0?`<div class="cv-chips">${y.children.slice(0,6).map(w=>`<span class="cv-chip">${V(w.label)} \xB7 ${R(w.tokens)}</span>`).join("")}</div>`:""}
                </div>`).join("")}</div>`:'<div class="cv-empty">\u5F53\u524D\u4F1A\u8BDD\u5C1A\u672A\u8BB0\u5F55\u4E0A\u4E0B\u6587\u5206\u7C7B\u62C6\u89E3\u3002</div>'}
      </div>
    </div>
  `}function xn(s,e){let o=s??(e?Date.parse(e):Number.NaN);if(!Number.isFinite(o)||o<=0)return"\u91CD\u7F6E\u65F6\u95F4\u5F85\u540C\u6B65";let n=Date.now(),t=o-n,i=new Date(o),a=v=>String(v).padStart(2,"0"),r=new Date(n),c=i.getFullYear()===r.getFullYear()&&i.getMonth()===r.getMonth()&&i.getDate()===r.getDate()?`${a(i.getHours())}:${a(i.getMinutes())}`:`${i.getMonth()+1}/${i.getDate()} ${a(i.getHours())}:${a(i.getMinutes())}`;if(t<=6e4)return`\u5373\u5C06\u91CD\u7F6E \xB7 ${c}`;let p=Math.floor(t/6e4),d=Math.floor(p/1440),m=Math.floor(p%1440/60),h=p%60,g="";return d>0?g=m>0?`${d}\u5929${m}\u65F6\u540E`:`${d}\u5929\u540E`:m>0?g=h>0?`${m}\u65F6${h}\u5206\u540E`:`${m}\u5C0F\u65F6\u540E`:g=`${h}\u5206\u540E`,`${g} \xB7 ${c}`}function yn(s,e){let o=[];for(let a of s)for(let r of a.buckets??[])o.push({bucket:r,groupName:a.displayName||""});if(o.length===0)return{bucket5h:null,bucket7d:null};let n=(e||"").toLowerCase(),t=a=>{let r=`${a.groupName} ${a.bucket.bucketId} ${a.bucket.displayName}`.toLowerCase();return!!(n.includes("claude")&&r.includes("claude")||n.includes("gemini")&&r.includes("gemini")||n.includes("gpt")&&r.includes("gpt"))},i=a=>{let r=o.filter(p=>a.test(`${p.bucket.window} ${p.bucket.bucketId} ${p.bucket.displayName}`));if(r.length===0)return null;let l=r.filter(t),c=l.length>0?l:r;return c.sort((p,d)=>p.bucket.remainingPercent-d.bucket.remainingPercent),c[0].bucket};return{bucket5h:i(/5h|5\s*hour|five/i),bucket7d:i(/week|7d|7\s*day/i)}}function wn(s,e,o,n){let{bucket5h:t,bucket7d:i}=yn(s,o),a=(r,l,c)=>{if(!c)return`
        <div class="cv-qcard">
          <div class="cv-qcard-top">
            <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
            <span class="cv-qcard-pct mut">--%</span>
          </div>
          <div class="cv-qtrack"><div class="cv-qfill" style="width:0%"></div></div>
          <div class="cv-qcard-reset">${e==="no_permission"?"\u65E0\u6743\u9650\u8BFB\u53D6":e==="error"?"\u6682\u672A\u8FDE\u63A5":"\u540C\u6B65\u4E2D\u2026"}</div>
        </div>
      `;let p=Math.max(0,Math.min(100,c.remainingPercent)),d=p<=20?"#f43f5e":p<=45?"#f59e0b":n?"#34d399":"#10b981",m=p<=20?"is-danger":p<=45?"is-warn":"is-ok",h=xn(c.resetAtMs,c.resetTime),g=c.pacePercentPerHour!==null&&c.pacePercentPerHour>0?`\u5F53\u524D\u6D88\u8017\u901F\u7387\u7EA6 ${c.pacePercentPerHour.toFixed(1)}%/h`:`${c.displayName||r} \u5269\u4F59 ${p}%`;return`
      <div class="cv-qcard" title="${V(g)}">
        <div class="cv-qcard-top">
          <span class="cv-qcard-lbl">${r} <span class="cv-qbadge">${l}</span></span>
          <span class="cv-qcard-pct ${m}">${p.toFixed(p%1===0?0:1)}%</span>
        </div>
        <div class="cv-qtrack">
          <div class="cv-qfill" style="width:${p.toFixed(1)}%;background:${d};"></div>
        </div>
        <div class="cv-qcard-reset">\u91CD\u7F6E ${V(h)}</div>
      </div>
    `};return`
    <div class="cv-quota-2">
      ${a("5 \u5C0F\u65F6\u989D\u5EA6","5h",t)}
      ${a("7 \u5929\u989D\u5EA6","7d",i)}
    </div>
  `}function kn(s){let e=s.session,o=e?.allTurns&&e.allTurns.length>0?e.allTurns:e?.recentTurns??[],n=[...o].reverse(),t=e?.generationCount??o.length,i=e?.totalInputTokens??0,a=e?.totalCacheReadTokens??0,r=e?.totalOutputTokens??0,l=e?.totalThinkingTokens??0,c=i+a+r,p=e?.cacheHitRate??0,d=e?.estimatedCostUsd??0,m=0,h=0,g=0,v=0,b=0,k=0;for(let $ of o){let L=$.inputTokens+$.cacheReadTokens+$.outputTokens;$.cacheHitRate>=80?(m+=1,h+=L,g+=$.costUsd):(v+=1,b+=L,k+=$.costUsd)}let y=bn(o,s.heatmapMetric,s.isDark),u=s.usageFilter==="high_cache"?n.filter($=>$.cacheHitRate>=80):s.usageFilter==="low_cache"?n.filter($=>$.cacheHitRate<80):n,w=u.length>0?u.slice(0,100).map($=>{let L=$.durationMs??$.streamingMs,I=L?L>=3e4?"slow":L>=1e4?"mid":"fast":"mut",N=$.inputTokens+$.cacheReadTokens,F=`\u7B2C #${$.idx} \u8F6E \xB7 \u65B0\u589E\u8F93\u5165 ${R($.inputTokens)} + \u7F13\u5B58\u8BFB\u53D6 ${R($.cacheReadTokens)}`,U=$.thinkingTokens>0?`\u603B\u8F93\u51FA ${R($.outputTokens)}\uFF08\u542B\u6DF1\u5EA6\u601D\u8003 ${R($.thinkingTokens)}\uFF09`:`\u603B\u8F93\u51FA ${R($.outputTokens)}`,Z=($.status??"ok")==="ok";return`<tr>
              <td class="mut" title="\u7B2C #${$.idx} \u8F6E">${Xe($.timestampMs)}</td>
              <td class="cv-mod-cell" title="${V($.modelName)}">${V(Nt($.modelName))}</td>
              <td class="r" title="${V(F)}">${R(N)}</td>
              <td class="r" title="${V(U)}">${R($.outputTokens)}</td>
              <td class="r">${$.cacheHitRate.toFixed(2)}%</td>
              <td class="r cost">${be($.costUsd,!0)}</td>
              <td class="r">${gt($.ttftMs)}</td>
              <td class="r ${I}">${gt(L)}</td>
              <td class="r">${$.tps?`${$.tps} tok/s`:"\u2014"}</td>
              <td class="r"><span class="cv-st ${Z?"is-ok":"is-err"}">\u25CF ${Z?"\u6210\u529F":"\u5F02\u5E38"}</span></td>
            </tr>`}).join(""):'<tr><td colspan="10" class="cv-empty">\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6682\u65E0\u8BF7\u6C42\u660E\u7EC6\u8BB0\u5F55</td></tr>';return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${ft("usage")}
        <span class="cv-pill">\u547D\u4E2D ${p}%</span>
        <span class="cv-pill is-ok">\u4F30 ${be(d)}</span>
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

    ${wn(s.quotaGroups,s.quotaState,s.modelLabel,s.isDark)}

    <div class="cv-card" style="padding:6.5px 9px;">
      ${y.html}
    </div>

    <div class="cv-summary-line">
      <span>${t} \u4E2A\u8BF7\u6C42 \xB7 \u65B0\u589E\u8F93\u5165 ${R(i)} \xB7 \u8F93\u51FA ${R(r)}${l>0?`\uFF08\u601D\u8003 ${R(l)}\uFF09`:""} \xB7 \u7F13\u5B58\u8BFB\u53D6 ${R(a)}${e&&e.compactionCount>0?` \xB7 \u538B\u7F29 ${e.compactionCount} \u6B21`:""}</span>
    </div>

    <div class="cv-filter-3">
      <button type="button" class="cv-fcard${s.usageFilter==="all"?" is-active":""}" data-ufilter="all">
        <div class="cv-fcard-k">\u5168\u90E8\u8BF7\u6C42</div>
        <div class="cv-fcard-v"><strong>${t}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${R(c)} token \xB7 \u4F30 ${be(d)}</div>
      </button>
      <button type="button" class="cv-fcard${s.usageFilter==="high_cache"?" is-active":""}" data-ufilter="high_cache">
        <div class="cv-fcard-k">\u9AD8\u7F13\u5B58\u547D\u4E2D (\u226580%)</div>
        <div class="cv-fcard-v"><strong>${m}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${R(h)} token \xB7 \u4F30 ${be(g)}</div>
      </button>
      <button type="button" class="cv-fcard${s.usageFilter==="low_cache"?" is-active":""}" data-ufilter="low_cache">
        <div class="cv-fcard-k">\u4F4E\u547D\u4E2D / \u51B7\u542F\u52A8 (&lt;80%)</div>
        <div class="cv-fcard-v"><strong>${v}</strong> <span>\u8BF7\u6C42</span></div>
        <div class="cv-fcard-s">${R(b)} token \xB7 \u4F30 ${be(k)}</div>
      </button>
    </div>

    <div class="cv-view-bar">
      <span class="cv-lbl">${s.usageView==="requests"?`\u5F53\u524D\u4F1A\u8BDD ${u.length} \u6761\u8BF7\u6C42\u8BB0\u5F55\uFF08\u60AC\u505C\u8F93\u5165/\u8F93\u51FA\u53EF\u770B\u7F13\u5B58\u4E0E\u601D\u8003\u660E\u7EC6\uFF09`:"\u5F53\u524D\u4F1A\u8BDD Token \u6784\u6210\u4E0E\u4E0A\u4E0B\u6587\u5206\u7C7B\u89E3\u5256\u53F0"}</span>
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
          <tbody>${w}</tbody>
        </table>
      </div>`:vn(e,s.isDark)}
  `}function $n(s){let e=Math.max(0,Math.floor(s/1e3)),o=Math.floor(e/60),n=e%60;return`${o}:${String(n).padStart(2,"0")}`}function Mn(s){let e=s.taskProgress,o=e?e.phase==="thinking"||e.phase==="running_tool"||e.phase==="waiting_subagent":!1,n=18,t=2*Math.PI*n,i=e?.percent??(e?.phase==="completed"?100:o?62:0),a=t*(1-i/100),r=e?.phase==="error"?"#fb7185":e?.phase==="completed"?"#22c55e":o?"#38bdf8":"#94a3b8",l=!e||e.phase==="idle"?{cls:"",txt:"\u7A7A\u95F2\u5F85\u547D"}:e.phase==="completed"?{cls:"is-ok",txt:"\u672C\u8F6E\u5DF2\u5B8C\u6210"}:e.phase==="error"?{cls:"is-danger",txt:"\u6267\u884C\u5F02\u5E38"}:{cls:"is-warn",txt:"\u6301\u7EED\u8FD0\u884C\u4E2D"},c=e?o?Math.max(e.elapsedMs,Date.now()-e.startedAtMs):e.elapsedMs:0;return`
    <div class="cv-top-strip">
      <div class="cv-top-pills">
        ${ft("task")}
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
            <circle cx="22" cy="22" r="${n}" fill="none" stroke="${r}" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="${t.toFixed(1)}" stroke-dashoffset="${a.toFixed(1)}" transform="rotate(-90 22 22)" />
          </svg>
          <span class="cv-task-ring-txt">${e.percent!==null?`${e.percent}%`:e.phase==="completed"?"\u2713":o?"\u25CF":"\u2014"}</span>
        </div>
        <div style="min-width:0;flex:1;">
          <div class="cv-task-title">${V(e.headline)}</div>
          <div class="cv-task-sub">${V(e.subline||`\u5DE5\u5177\u8C03\u7528 ${e.toolCallCount} \u6B21 \xB7 \u72B6\u6001\u81EA\u52A8\u540C\u6B65`)}</div>
          <div class="cv-task-meta">
            <span>\u5DE5\u5177\u8C03\u7528 <strong>${e.toolCallCount}</strong></span>
            <span>\xB7</span>
            <span>\u7D2F\u8BA1\u7528\u65F6 <strong data-task-elapsed-start="${o?e.startedAtMs:0}">${$n(c)}</strong></span>
            ${e.errorCount>0?`<span>\xB7</span><span style="color:#fb7185;">\u91CD\u8BD5/\u5F02\u5E38 ${e.errorCount}</span>`:""}
          </div>
        </div>
      </div>

      ${e.items.length>0?`<div class="cv-card">
              <div class="cv-sec-title"><span>\u4EFB\u52A1\u6B65\u9AA4\u6E05\u5355</span><span>${e.completedSteps} / ${e.totalSteps} \u5DF2\u5B8C\u6210</span></div>
              <div class="cv-task-list">
                ${e.items.map(p=>{let d=p.status==="done"?"is-done":p.status==="in_progress"?"is-active":p.status==="failed"?"is-err":"",m=p.status==="done"?"\u2713":p.status==="in_progress"?"\u25CC":p.status==="failed"?"!":"\u25CB";return`<div class="cv-task-row ${d}"><span class="cv-task-ico">${m}</span><span class="cv-task-row-t" title="${V(p.title)}">${V(p.title)}</span></div>`}).join("")}
              </div>
            </div>`:""}

      <div class="cv-card">
        <div class="cv-sec-title"><span>\u6700\u8FD1\u6B65\u9AA4\u6D3B\u52A8\u8F68\u8FF9</span><span>\u6700\u8FD1 ${e.recentTimeline.length} \u6B65</span></div>
        ${e.recentTimeline.length>0?`<div class="cv-timeline">
                ${e.recentTimeline.map(p=>`
                  <div class="cv-tl-row ${p.status==="running"?"is-running":""}">
                    <span class="cv-tl-dot"></span>
                    <span class="cv-tl-lbl" title="${V(p.detail)}">${V(p.label)}</span>
                    <span class="cv-tl-dur">${p.status==="running"?"\u6267\u884C\u4E2D":Le(p.durationMs)}</span>
                  </div>
                `).join("")}
              </div>`:'<div class="cv-empty">\u5F53\u524D\u8F6E\u6B21\u6682\u65E0\u5DE5\u5177\u6267\u884C\u8BB0\u5F55</div>'}
      </div>
    `:'<div class="cv-card"><div class="cv-empty">\u7B49\u5F85\u5F53\u524D\u5BF9\u8BDD\u4EFB\u52A1\u6570\u636E\u540C\u6B65...</div></div>'}
  `}function wo(s){return s.kind==="context"?gn(s):s.kind==="speed"?fn(s):s.kind==="task"?Mn(s):kn(s)}var Sn=564,ko=460;function Ot(s){return Sn}function $o(s,e){let o=s?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",n=s?"rgba(255, 255, 255, 0.033)":"#f8fafc",t=s?"rgba(255, 255, 255, 0.032)":"#ffffff",i=s?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.28)",a=s?"rgba(255, 255, 255, 0.072)":"rgba(148, 163, 184, 0.18)",r=s?"#eceef2":"#0f172a",l=s?"#949cad":"#64748b",c=s?"rgba(255, 255, 255, 0.07)":"rgba(15, 23, 42, 0.045)",p=s?"rgba(255, 255, 255, 0.09)":"rgba(15, 23, 42, 0.08)",d=s?"#818cf8":"#4f46e5",m=s?"linear-gradient(90deg, transparent 8%, rgba(147, 197, 253, 0.42) 50%, transparent 92%)":"linear-gradient(90deg, transparent 8%, rgba(99, 102, 241, 0.42) 50%, transparent 92%)";return`
    *, *::before, *::after { box-sizing: border-box; }
    .cv-panel {
      position: fixed;
      pointer-events: auto;
      width: ${Ot(e)}px;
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
      background: ${m};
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
    .cv-icon-btn:hover { background: ${c}; color: ${r}; border-color: ${a}; }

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
      border: 1px solid ${a};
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
      border: 1px solid ${a};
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
      border-top: 1px solid ${a};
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
      color: ${s?"#7dd3fc":d};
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
      border: 1px solid ${a};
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
      border: 1px solid ${a};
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
      border: 1px solid ${a};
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
      padding: 0 4px 4.5px; border-bottom: 1px solid ${a};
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
      border: 1px solid ${a};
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
      border: 1px solid ${a};
      border-radius: 9px;
      overflow: hidden;
      margin-bottom: 7px;
    }
    .cv-fcard {
      position: relative;
      text-align: left;
      border: none;
      border-right: 1px solid ${a};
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
      background: ${d};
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
      border: 1px solid ${a};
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
      border-bottom: 1px solid ${a};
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
      border: 1px solid ${a};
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
    .cv-bar-track { height: 4px; border-radius: 99px; background: ${p}; overflow: hidden; margin-top: 2.5px; }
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
      border: 1px solid ${a};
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

    ${Qt(s)}
  `}var Ho="agy-prism-l2-style",Se="data-agy-prism-inline-monitor",Mo="data-agy-prism-lp-bound",Ro="agy-prism-l2-popover-host",vt="agy-prism-l2-mlab-host",Bo="agy-prism-l2-hold-host",Tn="agy-prism-l2-ctxmenu-host",Cn="agy-prism-l2-aurora-layer",En="agy-prism-l2-mascot-host",So="agy-prism-ctx-viz-style",To="agy-prism-speed-chart-mode",Co="agy-prism-heatmap-metric",Pn=[Ho,Ro,vt,Bo,Tn,Cn,En,"agy-prism-l2-popover","agy-prism-l2-mlab-popup","agy-prism-l2-ctxmenu"];function Dt(s,e,o){try{let n=window.localStorage?.getItem(s);if(n&&e.includes(n))return n}catch{}return o}function qt(s,e){try{window.localStorage?.setItem(s,e)}catch{}}function Ln(){let s=document.body,e=document.documentElement;if(s?.classList.contains("theme-dark"))return!0;if(s?.classList.contains("theme-light"))return!1;if(e.classList.contains("dark")||e.getAttribute("data-theme")==="dark")return!0;if(e.classList.contains("light")||e.getAttribute("data-theme")==="light")return!1;let o=getComputedStyle(e).colorScheme||"";if(o==="dark")return!0;if(o==="light")return!1;let t=(s&&getComputedStyle(s).backgroundColor||"").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return t?.299*Number(t[1])+.587*Number(t[2])+.114*Number(t[3])<135:!0}function Me(s){return s==="obsidian"||s==="pine"||s==="aurora"?!0:s==="crystal"?!1:Ln()}function xt(s){if(!s)return null;let e=Object.keys(s).find(p=>p.startsWith("__reactFiber$")||p.startsWith("__reactInternalInstance$"));if(!e)return null;let o=s[e],n=[],t,i,a,r,l,c=0;for(;o&&c<420;){c++;let p=o.memoizedProps??o.pendingProps,d=o.memoizedState,m=[];p&&typeof p=="object"&&(m.push(p),p.value&&typeof p.value=="object"&&m.push(p.value)),d&&typeof d=="object"&&d.memoizedState&&typeof d.memoizedState=="object"&&m.push(d.memoizedState);for(let h of m)n.length===0&&Array.isArray(h.modelOptions)&&h.modelOptions.length>0&&(n=h.modelOptions,h.selectedModel&&typeof h.selectedModel=="object"&&(t=h.selectedModel)),!i&&typeof h.conversationId=="string"&&h.conversationId.length>8&&(i=h.conversationId),!r&&typeof h.setSelectedModel=="function"&&(r=h.setSelectedModel?.bind(h)),!r&&typeof h.unwrappedSetSelectedModel=="function"&&(r=h.unwrappedSetSelectedModel?.bind(h)),!a&&typeof h.setModelConfigByLabelForConversation=="function"&&(a=h.setModelConfigByLabelForConversation?.bind(h)),!l&&typeof h.setCurrentModelConfigByLabel=="function"&&(l=h.setCurrentModelConfigByLabel?.bind(h));if(n.length>0&&(r||a||l))break;o=o.return??null}return n.length===0&&!a&&!r&&!l?null:{modelOptions:n,selectedModel:t,conversationId:i,setByLabel:a,setSelected:r,setCurrentByLabel:l}}function Fo(s){if(s&&s.isConnected)return s;let e=Array.from(document.querySelectorAll('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]')).filter(o=>!o.closest('[data-testid="subagent-tab-conversation"]'));return e.find(o=>{let n=o.getBoundingClientRect();return n.width>0&&n.height>0})||e[0]||null}function Eo(s,e){let o=Fo(s),n=xt(o);if(!n||n.modelOptions.length===0)return{ok:!1};let t;if(e.targetModelId){let i=e.targetModelId.toLowerCase();t=n.modelOptions.find(a=>String(a.modelId||"").toLowerCase()===i)}if(!t&&e.targetLabel){let i=e.targetLabel.trim().toLowerCase();t=n.modelOptions.find(a=>String(a.label||"").trim().toLowerCase()===i)}if(!t){let i=Pe.find(c=>c.id===e.targetEffort)||Pe[1],r=(e.targetLabel||n.selectedModel?.label||(s?.textContent||"").replace(/Extra High|High|Medium|Low|∨/gi,"").trim()).replace(/\(.*?\)|Extra High|High|Medium|Low/gi,"").trim().toLowerCase().split(/[\s·-]+/).filter(c=>c.length>=2),l=-1;for(let c of n.modelOptions){let p=String(c.label||"");if(!p)continue;let d=0,m=p.toLowerCase();for(let h of r)m.includes(h)&&(d+=10);(i.matchRegex.test(p)||e.targetEffort==="xhigh"&&/\(extra\)|extra\s*high|xhigh/i.test(p))&&(d+=25),d>l&&(l=d,t=c)}}if(!t?.label)return{ok:!1};try{if(n.setSelected)return n.setSelected(t),{ok:!0,appliedLabel:t.label};if(n.setByLabel)return n.setByLabel(t.label,n.conversationId,!1),{ok:!0,appliedLabel:t.label};if(n.setCurrentByLabel)return n.setCurrentByLabel(t.label),{ok:!0,appliedLabel:t.label}}catch{return{ok:!1}}return{ok:!1}}function Io(s){let e=r=>!!r?.closest('[data-testid="side-question-panel"], [data-side-panel-focus-scope="true"], [data-testid="subagent-tab-conversation"]'),o=s?.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]')||null,n=Array.from(document.querySelectorAll('.surface-composer-card, [data-testid="agent-input-box"]')).filter(r=>!e(r)),t=(o&&!e(o)?o:null)||n[0]||null,i=['[data-lexical-editor="true"][contenteditable="true"]','[data-lexical-editor="true"]','[contenteditable="true"][role="combobox"]','[contenteditable="true"][role="textbox"]','[contenteditable="true"]'].join(", "),a=t?.querySelector(i)||Array.from(document.querySelectorAll(i)).find(r=>!e(r))||null;return{composer:t,editor:a}}function Ae(s){return new Promise(e=>window.setTimeout(e,s))}async function zo(s,e,o="append"){let n=(s.textContent||"").replace(/\u200b/g,"").trim(),t=e.trim();if(o==="replace_if_empty"&&n.length>0&&n!==t)return{ok:!1,skippedForDraft:!0};if(o==="replace_if_empty"&&n===t)return{ok:!0};s.focus();try{let r=window.getSelection();if(r){let l=document.createRange();l.selectNodeContents(s),l.collapse(!1),r.removeAllRanges(),r.addRange(l)}}catch{}let i=n.length,a=()=>{let r=(s.textContent||"").replace(/\u200b/g,"").trim();return r.includes(t)&&(o==="replace_if_empty"||r.length>=i+t.length)};try{if(document.execCommand("insertText",!1,e),await Ae(65),a())return{ok:!0}}catch{}try{if(typeof ClipboardEvent=="function"&&typeof DataTransfer=="function"){let r=new DataTransfer;if(r.setData("text/plain",e),s.dispatchEvent(new ClipboardEvent("paste",{clipboardData:r,bubbles:!0,cancelable:!0})),await Ae(65),a())return{ok:!0}}}catch{}try{if(s.dispatchEvent(new InputEvent("beforeinput",{bubbles:!0,cancelable:!0,data:e,inputType:"insertText"})),await Ae(65),a())return{ok:!0}}catch{}return{ok:a()}}async function Gt(s,e){let{composer:o,editor:n}=Io(s);if(!n)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u672A\u5B9A\u4F4D\u5230\u4E3B\u5BF9\u8BDD\u8F93\u5165\u6846\uFF0C\u5DF2\u590D\u5236 /compact \u5230\u526A\u8D34\u677F"};let t=(n.textContent||"").replace(/\u200b/g,"").trim();if(t.length>0&&t!=="/compact")return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\u672A\u8986\u76D6\uFF0C\u5DF2\u590D\u5236 /compact"};if(t!=="/compact"&&!(await zo(n,"/compact","replace_if_empty")).ok)return navigator.clipboard?.writeText("/compact").catch(()=>{}),{ok:!1,message:"\u7F16\u8F91\u5668\u672A\u63A5\u53D7\u81EA\u52A8\u5199\u5165\uFF0C\u5DF2\u590D\u5236 /compact\uFF0C\u8BF7\u7C98\u8D34\u53D1\u9001"};let i=()=>Array.from(document.querySelectorAll('[id^="typeahead-item-"][role="option"], [role="option"], [role="menuitem"]')).find(p=>{if(p.getAttribute("aria-disabled")==="true"||p.matches('[data-testid="menu-category-row"]'))return!1;let d=p.getBoundingClientRect();if(d.width===0||d.height===0)return!1;let h=(p.querySelector('[data-testid="menu-option-label"]')?.textContent||p.textContent||"").trim().toLowerCase();return h==="compact"||h==="/compact"||/^\s*\/?compact\b/.test(h)})||null,a=()=>{let c=['button[data-testid="send-button"]','button[data-testid="input-send-button"]','[data-testid="agent-input-box"] button[type="submit"]','button[aria-label*="Send"]','button[aria-label*="\u53D1\u9001"]','button[aria-label*="\u50B3\u9001"]'].join(", ");return Array.from((o||document).querySelectorAll(c)).find(d=>{if(d.disabled||d.getAttribute("aria-disabled")==="true")return!1;let m=d.getBoundingClientRect();return m.width>0&&m.height>0})||null};if(e?.dryRun){await Ae(200);let c=(n.textContent||"").replace(/\u200b/g,"").trim(),p=!!i(),d=!!a();return n.focus(),document.execCommand("selectAll",!1),document.execCommand("delete",!1),await Ae(70),{ok:c==="/compact",message:c==="/compact"?"dryRun \u5199\u5165\u7CBE\u786E\u4E3A /compact \u4E14\u5DF2\u6E05\u7A7A\u590D\u539F":`dryRun \u5199\u5165\u5F02\u5E38: ${c}`,typeaheadFound:p,sendBtnReady:d}}let r=c=>{let p={key:"Enter",code:"Enter",keyCode:13,which:13,bubbles:!0,cancelable:!0};c.dispatchEvent(new KeyboardEvent("keydown",p)),c.dispatchEvent(new KeyboardEvent("keypress",p)),c.dispatchEvent(new KeyboardEvent("keyup",p))},l=!1;for(let c=0;c<8;c++){await Ae(75);let p=i();if(p){l=!0,p.dispatchEvent(new MouseEvent("mousedown",{bubbles:!0,cancelable:!0})),p.click(),await Ae(120);break}}for(let c=0;c<12;c++){let p=(n.textContent||"").replace(/\u200b/g,"").trim();if(l&&p.length===0)return e?.onStatus?.("\u5DF2\u5411\u5F53\u524D\u5BF9\u8BDD\u53D1\u9001 /compact \u538B\u7F29\u6307\u4EE4"),{ok:!0,message:"\u5DF2\u89E6\u53D1 /compact \u4E0A\u4E0B\u6587\u538B\u7F29"};let d=a();if(d)return d.click(),await Ae(140),(n.textContent||"").replace(/\u200b/g,"").trim().includes("/compact")&&(n.focus(),r(n)),e?.onStatus?.("\u5DF2\u5411\u5F53\u524D\u5BF9\u8BDD\u53D1\u9001 /compact \u538B\u7F29\u6307\u4EE4"),{ok:!0,message:"\u5DF2\u89E6\u53D1 /compact \u4E0A\u4E0B\u6587\u538B\u7F29"};await Ae(80)}return n.focus(),r(n),e?.onStatus?.("\u5DF2\u89E6\u53D1 /compact \u538B\u7F29\u6307\u4EE4"),{ok:!0,message:"\u5DF2\u89E6\u53D1 /compact \u4E0A\u4E0B\u6587\u538B\u7F29"}}function Po(s,e,o="obsidian",n){return`${`
  [data-agy-prism-pressing="1"] {
    box-shadow: 0 0 0 2px rgba(${ht(n).rgb}, 0.58), 0 0 14px rgba(56, 189, 248, 0.30) !important;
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
  }`}
${fo(o,n,e)}`}function Lo(s){let e=s?"#d4d7df":"#334155",o=s?"#f1f5f9":"#0f172a";return`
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
  `}function An(s){return`
    *, *::before, *::after { box-sizing: border-box; }
    @keyframes holdSpinOrbit {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes holdShockwave {
      0% { transform: translate(-50%, -50%) scale(0.4); opacity: 0.95; }
      100% { transform: translate(-50%, -50%) scale(3.4); opacity: 0; }
    }
    .hold-frame {
      position: fixed;
      pointer-events: none;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.65), 0 0 22px rgba(56, 189, 248, 0.36);
      transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease, box-shadow 180ms ease;
    }
    .hold-frame.is-hot {
      box-shadow: 0 0 0 2.5px rgba(236, 72, 153, 0.82), 0 0 32px rgba(139, 92, 246, 0.62);
    }
    .hold-frame.is-burst {
      transform: scale(1.16);
      opacity: 0;
      box-shadow: 0 0 0 3.5px rgba(56, 189, 248, 0.95), 0 0 40px rgba(168, 85, 247, 0.85);
    }
    .hold-bar-track {
      position: absolute;
      left: 0; right: 0; bottom: 0; height: 4.5px;
      background: ${s?"rgba(255,255,255,0.14)":"rgba(15,23,42,0.10)"};
    }
    .hold-bar-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #38bdf8, #8b5cf6, #ec4899);
      box-shadow: 0 0 12px rgba(139, 92, 246, 0.85);
    }
    .hold-pill {
      position: fixed;
      pointer-events: none;
      display: inline-flex;
      flex-direction: column;
      gap: 5px;
      min-width: 158px;
      padding: 7px 12px 7px 9px;
      border-radius: 13px;
      background: ${s?"rgba(13, 16, 25, 0.96)":"rgba(255, 255, 255, 0.985)"};
      border: 1.5px solid ${s?"rgba(139, 92, 246, 0.56)":"rgba(99, 102, 241, 0.48)"};
      box-shadow: 0 14px 36px rgba(15, 23, 42, ${s?"0.68":"0.18"}), 0 0 22px rgba(139, 92, 246, 0.28);
      color: ${s?"#f8fafc":"#0f172a"};
      font: 600 11px/1.15 -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      white-space: nowrap;
      transform: translate(-50%, 0);
      transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease, border-color 180ms ease;
    }
    .hold-pill.is-hot {
      border-color: rgba(236, 72, 153, 0.72);
      box-shadow: 0 16px 40px rgba(139, 92, 246, 0.36), 0 0 26px rgba(56, 189, 248, 0.32);
    }
    .hold-pill.is-burst {
      transform: translate(-50%, -10px) scale(1.12);
      opacity: 0;
    }
    .hold-pill-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .hold-ring-box {
      position: relative;
      width: 24px;
      height: 24px;
      flex-shrink: 0;
    }
    .hold-ring { width: 24px; height: 24px; display: block; }
    .hold-ring .tr { fill: none; stroke: ${s?"rgba(255,255,255,0.16)":"rgba(15,23,42,0.12)"}; stroke-width: 2.6; }
    .hold-ring .fg { fill: none; stroke-width: 2.8; stroke-linecap: round; }
    .hold-orbit {
      position: absolute; inset: -2px;
      border-radius: 50%;
      border: 1px dashed rgba(56, 189, 248, 0.55);
      animation: holdSpinOrbit 1.4s linear infinite;
    }
    .hold-stage { flex: 1; font-size: 11px; letter-spacing: -0.01em; }
    .hold-pct { font-variant-numeric: tabular-nums; font-weight: 800; font-size: 12px; color: ${s?"#7dd3fc":"#4f46e5"}; min-width: 34px; text-align: right; }
    .hold-pill-bar {
      width: 100%; height: 4px; border-radius: 999px; overflow: hidden;
      background: ${s?"rgba(255,255,255,0.10)":"rgba(15,23,42,0.09)"};
    }
    .hold-pill-fill {
      height: 100%; width: 0%; border-radius: 999px;
      background: linear-gradient(90deg, #38bdf8, #8b5cf6, #ec4899);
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
    .hold-shockwave.is-burst {
      animation: holdShockwave 360ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
  `}function Hn(s){let e=s?"rgba(17, 19, 26, 0.98)":"rgba(255, 255, 255, 0.985)",o=s?"#1a1d26":"#f8fafc",n=s?"#1f222c":"#f1f5f9",t=s?"#2b3040":"#e2e8f0",i=s?"rgba(255, 255, 255, 0.06)":"rgba(148, 163, 184, 0.26)",a=s?"rgba(255, 255, 255, 0.11)":"rgba(148, 163, 184, 0.30)",r=s?"rgba(255, 255, 255, 0.08)":"rgba(148, 163, 184, 0.20)",l=s?"#eceef2":"#0f172a",c=s?"#949cad":"#64748b",p=s?"#666c7a":"#94a3b8",d=s?"rgba(0, 0, 0, 0.28)":"rgba(15, 23, 42, 0.055)";return`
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
      color: ${l};
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "PingFang SC", sans-serif;
      animation: mlabPrismReveal 360ms cubic-bezier(0.18, 1.24, 0.36, 1) forwards;
    }
    .mlab-panel {
      position: relative;
      background: ${e};
      border: 1px solid ${a};
      border-radius: 13px;
      padding: 9px 11px 10px;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, ${s?"0.09":"0.96"}),
        0 20px 52px -12px rgba(15, 23, 42, ${s?"0.74":"0.20"}),
        0 0 28px rgba(139, 92, 246, ${s?"0.24":"0.12"});
      overflow: hidden;
      transition: border-color 220ms ease, box-shadow 240ms ease, opacity 220ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .mlab-panel::after {
      content: "";
      position: absolute;
      inset: 0;
      width: 42%;
      pointer-events: none;
      background: linear-gradient(90deg, transparent, rgba(125, 211, 252, ${s?"0.22":"0.32"}), rgba(167, 139, 250, ${s?"0.24":"0.26"}), transparent);
      animation: mlabRevealSheen 620ms cubic-bezier(0.22, 1, 0.36, 1) 70ms both;
      z-index: 9;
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
    .mlab-top-tip { font-size: 9px; color: ${p}; white-space: nowrap; }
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
      border-radius: 8.5px; background: ${o}; border: 1px solid ${a};
    }
    .mlab-bio-badge {
      width: 32px; height: 32px; border-radius: 7px;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      flex-shrink: 0; border: 1.5px solid ${a}; background: ${n}; color: ${l};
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
    .mlab-bio-tag { font-size: 8.5px; padding: 0.5px 4.5px; border-radius: 99px; background: ${d}; color: ${c}; }
    .mlab-bio-mass { font-size: 8.5px; color: ${p}; margin-left: auto; font-variant-numeric: tabular-nums; }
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
      border: 1px solid color-mix(in srgb, var(--sw-color, #8b5cf6) 48%, ${a});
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
    .mlab-range-marker { display: grid; place-items: center; font-size: 7px; color: ${p}; }

    .mlab-cell {
      position: relative;
      appearance: none; aspect-ratio: 1; border-radius: 4.5px;
      border: 1px solid ${i}; background: ${n}; color: ${l};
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

    /* \u5E95\u90E8\u7D27\u51D1\u63A7\u5236\u53F0\uFF08\u653E\u5927\u70E7\u74F6\u5C3A\u5BF8\u5E76\u5728\u60AC\u505C/\u53CD\u5E94\u6001\u653E\u5927\u7A81\u51FA\u89C6\u89C9\u51B2\u51FB\u529B\uFF09 */
    .mlab-console { display: flex; align-items: flex-end; gap: 11px; margin-top: 8px; padding-top: 8px; border-top: 1px solid ${r}; }
    .mlab-flask-slot { position: relative; width: 76px; height: 88px; flex-shrink: 0; transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1), filter 300ms ease; transform-origin: center bottom; }
    .mlab-flask-slot:hover { transform: scale(1.12); }
    .mlab-panel.is-switching .mlab-flask-slot,
    .mlab-panel[data-stability="volatile"] .mlab-flask-slot,
    .mlab-panel[data-stability="chaos"] .mlab-flask-slot { transform: scale(1.25) translateY(-4px); filter: drop-shadow(0 0 18px rgba(139, 92, 246, 0.52)); }
    .mlab-flask-mount { position: relative; z-index: 1; width: 100%; height: 100%; }
    .flask-svg { width: 100%; height: 100%; overflow: visible; }
    .flask-outline { stroke: ${s?"#7a7e87":"#94a3b8"}; }
    .mlab-burner-glow { position: absolute; left: 6px; right: 6px; bottom: -4px; height: 16px; border-radius: 50%; filter: blur(7px); opacity: 0; transition: opacity 200ms ease; pointer-events: none; }
    .mlab-flask-slot[data-heat="medium"] .mlab-burner-glow { opacity: 0.65; background: radial-gradient(circle, rgba(244,200,106,0.92), transparent 70%); }
    .mlab-flask-slot[data-heat="high"] .mlab-burner-glow { opacity: 0.90; background: radial-gradient(circle, rgba(249,115,22,0.96), transparent 72%); }
    .mlab-flask-slot[data-heat="xhigh"] .mlab-burner-glow { opacity: 1.0; background: radial-gradient(circle, rgba(192,132,252,1), rgba(244,114,182,0.62), transparent 72%); }

    .mlab-controls { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .mlab-slots-line { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .mlab-slots-row { display: flex; gap: 4.5px; flex-shrink: 0; }
    .mlab-slot {
      width: 26px; height: 26px; border-radius: 6.5px;
      border: 1px dashed ${a}; background: ${o};
      display: grid; place-items: center; font-size: 10px; font-weight: 700; color: ${l};
    }
    .mlab-slot.is-filled { border-style: solid; cursor: pointer; transition: transform 180ms ease, box-shadow 180ms ease; }
    .mlab-slot.is-channeling {
      transform: translateY(-2px) scale(1.09);
      box-shadow: 0 0 12px var(--sw-color, #8b5cf6), inset 0 0 8px rgba(255, 255, 255, 0.25);
    }
    .mlab-slot.tone-neutral { background: ${t}; border-color: ${a}; }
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
    .mlab-heat-seg { display: inline-flex; background: ${d}; border: 1px solid ${r}; border-radius: 7px; padding: 1.5px; gap: 1.5px; }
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
    .mlab-clear-btn { border: none; background: transparent; color: ${p}; font-size: 9.5px; cursor: pointer; padding: 2px 4px; white-space: nowrap; }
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
      background: ${e}; border: 1px solid ${a};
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
  `}function Ao(){for(let s of Pn)for(let e of document.querySelectorAll(`#${s}`))e.remove();for(let s of document.querySelectorAll(`[${Se}]`))s.remove()}function Rn(){let s=window.__AGY_PRISM_L2_CONFIG__;if(!s)return;if(typeof window.__agyPrismLayer2Cleanup=="function")try{window.__agyPrismLayer2Cleanup()}catch{}Ao();let e=[],o=(x,f,T,M)=>{x.addEventListener(f,T,M),e.push(()=>x.removeEventListener(f,T,M))},n=null,t=null,i=null,a=null,r=null,l=null,c=null,p=null,d=null,m=null,h=null,g="",v="",b=st.map(x=>x.id),k=Dt(So,b,"vial"),y="comp",u="total",w=Dt(To,["line","bar"],"line"),$=Dt(Co,["tokens","requests","cost"],"tokens"),L="all",I="requests",N=new WeakSet,F=go(s.themeMode,s.flags.theme);e.push(F);let U=Me(s.themeMode),Z=document.createElement("style");Z.id=Ho,Z.textContent=Po(U,s.flags.theme,s.themeMode,s.accentPreset),document.head.appendChild(Z),e.push(()=>Z.remove());let z=new pt({themeMode:s.themeMode,accentPreset:s.accentPreset,motionLevel:s.motionLevel||"full",enabled:!!s.flags.theme});e.push(()=>z.destroy());let C=null,O=null,P=x=>{if(!x)return;O?.remove(),C!==null&&window.clearTimeout(C);let f=Me(s.themeMode),T=document.createElement("div");T.id="agy-prism-l2-toast",T.style.cssText="position:fixed;left:50%;bottom:24px;transform:translateX(-50%);pointer-events:none;z-index:2147483620;";let M=T.attachShadow({mode:"open"});M.innerHTML=`<div style="padding:7px 14px;border-radius:999px;background:${f?"rgba(17,20,29,0.94)":"rgba(255,255,255,0.96)"};color:${f?"#eceff6":"#0f172a"};border:1px solid ${f?"rgba(94,234,212,0.35)":"rgba(13,148,136,0.32)"};box-shadow:0 12px 30px rgba(0,0,0,${f?"0.5":"0.16"});font:600 12px/1.3 -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;white-space:nowrap;">\u2726 ${x.replace(/</g,"&lt;")}</div>`,document.body.appendChild(T),O=T,C=window.setTimeout(()=>{O?.remove(),O=null,C=null},2600)};e.push(()=>{C!==null&&window.clearTimeout(C),O?.remove()});let q=null;s.flags.mascot&&(q=new bt({species:s.flags.mascotSpecies||"prism-sprite",duo:!!s.flags.mascotDuo,isDark:U,animated:s.motionLevel!=="off",onAskAssistant:x=>{if(typeof window.__agyPrismLayer2Bridge!="function")return;let f=ze();window.__agyPrismLayer2Bridge(JSON.stringify({docGen:s.docGen,type:"mascot_ask",requestId:x.requestId,kind:x.kind,species:x.species,duo:x.duo,question:x.question,conversationId:f.conversationId,isNewChat:f.isNewChat}))}}),e.push(()=>{q?.destroy(),q=null}));let oe=0,X=null,de=()=>{let x=document.title.replace(/^\(\d+\)\s+/,"");document.title=oe>0?`(${oe}) ${x}`:x},ge=()=>{oe>0&&(oe=0,de())};o(window,"focus",ge),o(document,"visibilitychange",()=>{document.hidden||ge()}),e.push(()=>{oe=0,de()});let Te=new dt;if(s.customLocalePack&&ao(s.customLocalePack),s.localization?.enabled&&s.localization.translateHostUi&&s.localization.locale!=="en"){let x=s.customLocalePack&&s.customLocalePack.code.toLowerCase()===s.localization.locale.toLowerCase()?s.customLocalePack:ro(s.localization.locale);Te.apply(x)}window.__agyPrismLayer2GetI18nStats=()=>Te.getStats(),e.push(()=>{Te.destroy(),delete window.__agyPrismLayer2GetI18nStats});let ze=()=>{let f=location.pathname.match(/\/c\/([a-zA-Z0-9_-]{8,})/)?.[1],T=document.querySelector('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]'),M=xt(T)?.conversationId,B=!!document.querySelector('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]'),H=f||M,_=!f&&!B,W=_?`new:${location.pathname}${location.search}`:`cid:${H||location.pathname}`;return{conversationId:_?void 0:H,isNewChat:_,routeKey:W}},He=()=>{n&&(n={...n,session:null,taskProgress:null}),X=null;for(let x of document.querySelectorAll(`[${Se}]`))D(x);t&&c&&c(),q?.setTaskRunning(!1),q?.setMood("idle"),z.setHorizonState("idle")},fe=(x=!1)=>{if(typeof window.__agyPrismLayer2Bridge=="function")try{let f=ze();f.routeKey!==g&&(g=f.routeKey,He()),window.__agyPrismLayer2Bridge(JSON.stringify({docGen:s.docGen,type:"pull_metrics",forceRefresh:x,conversationId:f.conversationId,isNewChat:f.isNewChat}))}catch{}},ue=()=>{p?.destroy(),p=null,c=null,v="",i&&(i.setAttribute("aria-expanded","false"),i=null),a=null,r=null,l=null,t&&(t.remove(),t=null)},Ce=()=>{m?.destroy(),m=null,d&&(d.remove(),d=null);for(let x of document.querySelectorAll(`#${vt}`))x.remove()},Re=()=>{h&&(h.remove(),h=null)};e.push(ue,Ce,Re);let Ke=(x,f,T,M)=>{if(t&&i===x&&l===M){ue();return}t&&ue(),Ce(),Re();let B=document.createElement("div");B.id=Ro,B.style.cssText="position:fixed;inset:0;z-index:2147483000;pointer-events:none;";let H=B.attachShadow({mode:"open"});document.body.appendChild(B),t=B,i=x,a=f,r=T,l=M,x.setAttribute("aria-expanded","true");let _=()=>{if(!l)return;let W=Me(s.themeMode),Y=n?.session??null,ae=(Y?.modelName&&Y.modelName!=="Unknown"?Y.modelName:"")||(r?.textContent||"").replace(/∨/g,"").trim()||"\u5F53\u524D\u6A21\u578B",K=f.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),se=K?K.getBoundingClientRect():f.getBoundingClientRect(),J=Math.min(Ot(l),window.innerWidth-24),re=se.left+(se.width-J)*.5,ee=Math.max(12,Math.min(window.innerWidth-J-12,re)),Q=Math.max(12,window.innerHeight-se.top+10),le=Math.max(280,Math.min(ko,window.innerHeight-32,se.top-18)),ne=wo({kind:l,isDark:W,session:Y,taskProgress:n?.taskProgress??null,quotaGroups:n?.groups??[],quotaState:n?.quotaState??"unknown",modelLabel:ae,vizStyle:k,subTrack:y,trendMode:u,speedChart:w,heatmapMetric:$,usageFilter:L,usageView:I,compactNotice:v});p?.destroy(),p=null,H.innerHTML=`
        <style>${$o(W,l)}</style>
        <section class="cv-panel" data-pop-kind="${l}" style="left:${ee}px;bottom:${Q}px;height:${le}px;" role="dialog">
          <div class="cv-body">${ne}</div>
        </section>
      `;for(let S of H.querySelectorAll("[data-pop-switch]"))S.addEventListener("click",()=>{let E=S.dataset.popSwitch;!E||E===l||(l=E,_())});if(l==="speed"){let S=H.querySelector('[data-speed-interactive="1"]'),E=S?.querySelector("svg"),te=S?.querySelector(".cv-speed-tip"),G=S?.querySelector(".cv-crosshair"),ve=S?[...S.querySelectorAll(".cv-speed-hit")]:[];if(S&&E&&te&&ve.length>0){let Ee=Number(S.dataset.vbW||"510"),Fe=Number(S.dataset.vbH||"78"),xe=null,Je=()=>{xe&&(xe.classList.remove("is-hovered"),xe=null),G&&(G.style.display="none"),te.style.display="none"};S.addEventListener("pointermove",qe=>{let ye=E.getBoundingClientRect();if(ye.width<=0||ye.height<=0)return;let wt=(qe.clientX-ye.left)/ye.width*Ee,me=null,Wt=1/0;for(let Vt of ve){let Go=Number(Vt.dataset.ptX||"0"),jt=Math.abs(Go-wt);jt<Wt&&(Wt=jt,me=Vt)}if(!me)return;xe!==me&&(xe?.classList.remove("is-hovered"),xe=me,xe.classList.add("is-hovered"));let kt=Number(me.dataset.ptX||"0"),Oo=Number(me.dataset.ptY||"20");G&&(G.setAttribute("x1",kt.toFixed(1)),G.setAttribute("x2",kt.toFixed(1)),G.style.display="");let Do=Math.max(82,Math.min(ye.width-82,kt/Ee*ye.width)),qo=Math.max(30,Oo/Fe*ye.height-6);te.innerHTML=`<div>\u7B2C <strong>#${me.dataset.ptIdx}</strong> \u8F6E ${me.dataset.ptClock||""} \xB7 <strong>${me.dataset.ptTps} tok/s</strong></div><div>\u9996\u5B57 ${me.dataset.ptTtft} \xB7 \u8017\u65F6 ${me.dataset.ptDur} \xB7 \u8F93\u51FA ${me.dataset.ptOut}</div>`,te.style.left=`${Do.toFixed(1)}px`,te.style.top=`${qo.toFixed(1)}px`,te.style.display="block"}),S.addEventListener("pointerleave",Je)}}if(l==="context"){let S=H.querySelector('[data-viz-stage="1"]');S&&(p=new nt(S,k),p.update({pct:Y?.contextUsagePercent??0,usedTokens:Y?.contextUsedTokens??0,maxTokens:Y?.contextMaxTokens??0,cacheHitRate:Y?.cacheHitRate??0,categories:Y?.categories??[],isDark:W,animated:s.vialAnimation}))}H.querySelector('[data-act="refresh"]')?.addEventListener("click",()=>fe(!0)),H.querySelector('[data-act="close"]')?.addEventListener("click",()=>ue()),H.querySelector('[data-act="open-lab"]')?.addEventListener("click",()=>{let S=r||a||f;ue(),Qe(S)}),H.querySelector('[data-act="compact"]')?.addEventListener("click",()=>{Gt(a||f,{onStatus:S=>P(S)}).then(S=>{S.ok?(P(S.message),ue()):(v=S.message,_())})});for(let S of H.querySelectorAll("[data-viz]"))S.addEventListener("click",()=>{let E=S.dataset.viz;!E||E===k||(k=E,qt(So,E),_())});for(let S of H.querySelectorAll("[data-subtrack]"))S.addEventListener("click",()=>{let E=S.dataset.subtrack;!E||E===y||(y=E,_())});for(let S of H.querySelectorAll("[data-trend]"))S.addEventListener("click",()=>{let E=S.dataset.trend;!E||E===u||(u=E,_())});for(let S of H.querySelectorAll("[data-speedchart]"))S.addEventListener("click",()=>{let E=S.dataset.speedchart;!E||E===w||(w=E,qt(To,E),_())});for(let S of H.querySelectorAll("[data-hm]"))S.addEventListener("click",()=>{let E=S.dataset.hm;!E||E===$||($=E,qt(Co,E),_())});for(let S of H.querySelectorAll("[data-ufilter]"))S.addEventListener("click",()=>{let E=S.dataset.ufilter;!E||E===L||(L=E,I!=="requests"&&(I="requests"),_())});for(let S of H.querySelectorAll("[data-uview]"))S.addEventListener("click",()=>{let E=S.dataset.uview;!E||E===I||(I=E,_())})};c=_,_(),fe(!1)},Qe=x=>{if(d){Ce();return}ue(),Re(),x.getAttribute("aria-expanded")==="true"&&document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",code:"Escape",bubbles:!0}));for(let Q of document.querySelectorAll(`#${vt}`))Q.remove();let f=Me(s.themeMode),T=document.createElement("div");T.id=vt,T.style.cssText="position:fixed;inset:0;z-index:2147483050;pointer-events:none;";let M=T.attachShadow({mode:"open"}),B=document.createElement("style");B.textContent=Hn(f);let H=document.createElement("div");H.className="mlab-popup";let _=x.closest('.surface-composer-card, .surface-composer, [data-testid="agent-input-box"]'),W=x.getBoundingClientRect(),Y=_?_.getBoundingClientRect():W,ae=Math.min(548,window.innerWidth-24),K=Y.left+(Y.width-ae)*.5,se=Math.max(12,Math.min(window.innerWidth-ae-12,K)),J=Math.max(12,window.innerHeight-Y.top+10),re=Math.max(24,Math.min(ae-24,W.left+W.width*.5-se));H.style.left=`${se}px`,H.style.bottom=`${J}px`,H.style.transformOrigin=`${Math.round(re)}px bottom`,z.triggerPrismBurst(W.left+W.width*.5,W.top+W.height*.35,18),M.appendChild(B),M.appendChild(H),document.body.appendChild(T),d=T,m=new rt(H,{onModelPicked:(Q,le,ne,S)=>{let E=Eo(x,{targetLabel:Q,targetModelId:S,targetEffort:le});return E.ok&&window.setTimeout(()=>fe(!0),160),E},onClose:()=>Ce()}),m.setAnimated(!0);let ee=xt(x);if(n?.models&&m.setModels(n.models),ee&&ee.modelOptions.length>0){let Q=ee.modelOptions.filter(ne=>!!ne.label&&!ne.disabled).map(ne=>{let S=ne.quotaInfo,E=typeof S?.remainingFraction=="number"?Number((Math.max(0,Math.min(1,S.remainingFraction))*100).toFixed(1)):null;return{label:String(ne.label||""),modelId:ne.modelId?String(ne.modelId):void 0,tagTitle:ne.tagTitle?String(ne.tagTitle):void 0,remainingPercent:E}}),le=ee.selectedModel?.label||x.getAttribute("data-model-label")||(x.textContent||"").trim();m.setHostModelChoices(Q,le)}fe(!1)},_e=null,Ne=null,We=(x=!1)=>{if(Ne!==null&&(cancelAnimationFrame(Ne),Ne=null),!_e)return;let f=_e;_e=null,x&&f.shadowRoot?(f.shadowRoot.querySelector(".hold-frame")?.classList.add("is-burst"),f.shadowRoot.querySelector(".hold-pill")?.classList.add("is-burst"),f.shadowRoot.querySelector(".hold-shockwave")?.classList.add("is-burst"),window.setTimeout(()=>f.remove(),380)):f.remove()};e.push(()=>We(!1));let Ze=x=>{We(!1);let f=Me(s.themeMode),T=x.getBoundingClientRect(),M=document.createElement("div");M.id=Bo,M.style.cssText="position:fixed;inset:0;z-index:2147483080;pointer-events:none;";let B=M.attachShadow({mode:"open"}),H=9.2,_=2*Math.PI*H,W=T.left+T.width*.5,Y=T.top+T.height*.5,ae=Math.max(94,Math.min(window.innerWidth-94,W)),K=Math.max(8,T.top-56);B.innerHTML=`
      <style>${An(f)}</style>
      <div class="hold-frame" style="left:${T.left-3}px;top:${T.top-3}px;width:${T.width+6}px;height:${T.height+6}px;">
        <div class="hold-bar-track"><div class="hold-bar-fill"></div></div>
      </div>
      <div class="hold-shockwave" style="left:${W}px;top:${Y}px;"></div>
      <div class="hold-pill" style="left:${ae}px;top:${K}px;">
        <div class="hold-pill-row">
          <div class="hold-ring-box">
            <div class="hold-orbit"></div>
            <svg class="hold-ring" viewBox="0 0 24 24" aria-hidden="true">
              <defs>
                <linearGradient id="holdGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#38bdf8" />
                  <stop offset="50%" stop-color="#8b5cf6" />
                  <stop offset="100%" stop-color="#ec4899" />
                </linearGradient>
              </defs>
              <circle class="tr" cx="12" cy="12" r="${H}" />
              <circle class="fg" cx="12" cy="12" r="${H}" stroke="url(#holdGrad)" stroke-dasharray="${_.toFixed(2)}" stroke-dashoffset="${_.toFixed(2)}" transform="rotate(-90 12 12)" />
            </svg>
          </div>
          <span class="hold-stage">\u5143\u7D20\u5B9E\u9A8C\u53F0\u84C4\u80FD\u4E2D\u2026</span>
          <span class="hold-pct">0%</span>
        </div>
        <div class="hold-pill-bar"><div class="hold-pill-fill"></div></div>
      </div>
    `,document.body.appendChild(M),_e=M;let se=B.querySelector(".hold-frame"),J=B.querySelector(".hold-pill"),re=B.querySelector(".hold-bar-fill"),ee=B.querySelector(".hold-pill-fill"),Q=B.querySelector(".hold-ring .fg"),le=B.querySelector(".hold-stage"),ne=B.querySelector(".hold-pct");return S=>{let E=Math.max(0,Math.min(1,S)),te=Math.round(E*100);re&&(re.style.width=`${(E*100).toFixed(1)}%`),ee&&(ee.style.width=`${(E*100).toFixed(1)}%`),Q&&Q.setAttribute("stroke-dashoffset",(_*(1-E)).toFixed(2)),ne&&(ne.textContent=`${te}%`),le&&(le.textContent=te>=98?"\u80FD\u91CF\u6EE1\u8F7D \xB7 \u5C55\u5F00 \u2726":te>=65?"\u5373\u5C06\u5F00\u542F\u5143\u7D20\u5B9E\u9A8C\u53F0\u2026":"\u5143\u7D20\u5B9E\u9A8C\u53F0\u84C4\u80FD\u4E2D\u2026");let G=E>=.65;se?.classList.toggle("is-hot",G),J?.classList.toggle("is-hot",G)}},Ut=x=>{let f=x;for(let T=0;T<5;T++){let M=f.parentElement;if(!M||M===document.body)break;let B=getComputedStyle(M);if((B.display==="flex"||B.display==="inline-flex")&&B.flexDirection!=="column"&&B.flexDirection!=="column-reverse")return{container:M,anchorNode:f};f=M}return x.parentElement?{container:x.parentElement,anchorNode:x}:null},A=(x,f)=>{let T=x.shadowRoot?.querySelector(".bar");if(!T)return;let M=f?.getBoundingClientRect().width||window.innerWidth;T.dataset.density=M<420?"minimal":M<520?"compact":"full"},D=x=>{let f=x.shadowRoot;if(!f)return;let T=Me(s.themeMode),M=n?.session,B=!!(M&&M.contextMaxTokens>0),H=M?.contextUsagePercent??0,_=M?.contextUsedTokens??0,W=M?.contextMaxTokens??0,Y=M?.streamingTps??null,K=2*Math.PI*6.5,se=f.querySelector(".unit-ctx"),J=f.querySelector(".ctx-ring-fg"),re=f.querySelector(".ctx-val");if(J)if(!B)J.setAttribute("stroke-dasharray","3.4 3.41"),J.setAttribute("stroke-dashoffset","0"),J.setAttribute("stroke",T?"#d4d4d8":"#64748b");else{let ve=Math.max(.02,Math.min(1,H/100)),Ee=we(H).mid;J.setAttribute("stroke-dasharray",K.toFixed(2)),J.setAttribute("stroke-dashoffset",(K*(1-ve)).toFixed(2)),J.setAttribute("stroke",Ee)}re&&(re.textContent=B?`${Math.round(H)}%`:"0%"),se&&(se.title=B?`\u5F53\u524D\u4E0A\u4E0B\u6587\uFF1A${H}%\uFF08${R(_)} / ${R(W)}\uFF09\xB7 \u7F13\u5B58\u547D\u4E2D ${M?.cacheHitRate??0}% \xB7 \u70B9\u51FB\u5C55\u5F00\u4E0A\u4E0B\u6587\u76D1\u63A7`:"\u65B0\u4F1A\u8BDD\u4E0A\u4E0B\u6587 0% \xB7 \u53D1\u9001\u9996\u6761\u6D88\u606F\u540E\u5B9E\u65F6\u7EDF\u8BA1");let ee=f.querySelector(".unit-speed"),Q=f.querySelector(".speed-val");Q&&(Q.textContent=Y!==null?`${Y} tok/s`:"-- tok/s"),ee&&(ee.title=Y!==null?`\u8F93\u51FA\u901F\u5EA6\uFF1A${Y} tok/s${M?.peakTps?`\uFF08\u5CF0\u503C ${M.peakTps} tok/s\uFF09`:""}${M?.avgTtftMs?` \xB7 \u9996\u5B57 ${M.avgTtftMs}ms`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u8D8B\u52BF\u56FE`:"\u7B49\u5F85\u6D41\u5F0F\u8F93\u51FA\u4EE5\u7EDF\u8BA1\u901F\u5EA6 \xB7 \u70B9\u51FB\u67E5\u770B\u901F\u5EA6\u9762\u677F");let le=f.querySelector(".unit-tokens"),ne=f.querySelector(".tokens-val"),S=M?M.totalInputTokens+M.totalCacheReadTokens+M.totalOutputTokens:0;ne&&(ne.textContent=S>0?R(S):"0"),le&&(le.title=M&&S>0?`\u672C\u6B21\u4F1A\u8BDD\u603B\u8BA1\uFF1A${R(S)}\uFF08\u4F30 ${be(M.estimatedCostUsd)}\uFF09\xB7 \u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u65F6\u6BB5\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u4F1A\u8BDD\u7528\u91CF\u70ED\u529B\u56FE\u4E0E\u8BF7\u6C42\u660E\u7EC6");let E=f.querySelector(".unit-task"),te=f.querySelector(".task-val"),G=n?.taskProgress??null;if(E){E.style.display=s.flags.taskProgress===!1?"none":"";let ve=!!(G&&(G.phase==="thinking"||G.phase==="running_tool"||G.phase==="waiting_subagent"));E.classList.toggle("is-running",ve),E.classList.toggle("is-done",G?.phase==="completed"),E.classList.toggle("is-err",G?.phase==="error");let Ee=G?Math.max(0,Math.floor((ve?Math.max(G.elapsedMs,Date.now()-G.startedAtMs):G.elapsedMs)/1e3)):0,Fe=`${Math.floor(Ee/60)}:${String(Ee%60).padStart(2,"0")}`;te&&(!G||G.phase==="idle"&&G.totalSteps===0&&G.toolCallCount===0?te.textContent="\u5F85\u547D":G.totalSteps>0?te.textContent=ve?`${G.completedSteps}/${G.totalSteps} \xB7 ${Fe}`:`${G.completedSteps}/${G.totalSteps}`:ve?te.textContent=`${G.toolCallCount>0?`${G.toolCallCount}\u6B65`:"\u601D\u8003"} \xB7 ${Fe}`:G.phase==="error"?te.textContent="\u5F02\u5E38":te.textContent=G.toolCallCount>0?`\u5B8C\u6210 ${G.toolCallCount}\u6B65`:"\u5DF2\u5B8C\u6210"),E.title=G?`\u4EFB\u52A1\u8FDB\u5EA6\uFF1A${G.headline}${G.subline?`\uFF08${G.subline}\uFF09`:""} \xB7 \u70B9\u51FB\u67E5\u770B\u5B8C\u6574\u6E05\u5355\u4E0E\u6B65\u9AA4\u65F6\u95F4\u8F74`:"\u70B9\u51FB\u67E5\u770B\u5F53\u524D\u5BF9\u8BDD\u4EFB\u52A1\u8FDB\u5EA6\u4E0E\u6B65\u9AA4\u65F6\u95F4\u8F74"}},j=()=>{if(s.flags.codeFold)for(let x of document.querySelectorAll('[data-testid="agent-response"] pre')){if(x.dataset.agyFoldBound==="1")continue;let f=(x.textContent||"").split(`
`).length;if(f<36)continue;x.dataset.agyFoldBound="1";let T=x.previousElementSibling,M=document.createElement("button");M.type="button",M.className="agy-prism-code-fold-btn",M.textContent=`\u6298\u53E0 (${f}\u884C)`,M.addEventListener("click",()=>{let B=x.classList.toggle("agy-prism-code-folded");M.textContent=B?`\u5C55\u5F00 (${f}\u884C)`:`\u6298\u53E0 (${f}\u884C)`}),T&&T.tagName!=="PRE"&&T.clientHeight>0&&T.clientHeight<48?T.appendChild(M):x.parentElement?.insertBefore(M,x)}},ie=()=>{let x=document.querySelectorAll('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]'),f=Me(s.themeMode),T=null,M=ze();g&&M.routeKey!==g?(g=M.routeKey,He(),fe(!1)):g||(g=M.routeKey);for(let B of x){if(B.closest('[data-testid="subagent-tab-conversation"]'))continue;let H=B.getBoundingClientRect();if(H.width===0&&H.height===0)continue;let _=B.closest('.surface-composer-card, [data-testid="agent-input-box"]');if(_&&!T&&(T=_),!s.flags.vial)continue;let W=Ut(B);if(!W)continue;let{container:Y,anchorNode:ae}=W,K=Y.querySelector(`:scope > [${Se}]`);if(!K){_?.querySelectorAll(`[${Se}]`).forEach(ee=>ee.remove()),K=document.createElement("span"),K.setAttribute(Se,"1"),K.style.cssText="display:inline-flex;align-items:center;vertical-align:middle;flex-shrink:0;margin-left:6px;line-height:normal;";let se=K.attachShadow({mode:"open"});se.innerHTML=`
          <style>${Lo(f)}</style>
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
        `,ae.insertAdjacentElement("afterend",K);let J=K,re=(ee,Q)=>{let le=se.querySelector(ee);le?.addEventListener("click",ne=>{ne.stopPropagation(),Ke(le,J,B,Q)})};if(re(".unit-ctx","context"),re(".unit-speed","speed"),re(".unit-tokens","usage"),re(".unit-task","task"),_&&typeof ResizeObserver<"u"&&!N.has(_)){N.add(_);let ee=new ResizeObserver(()=>{let Q=Y.querySelector(`:scope > [${Se}]`);Q&&A(Q,_),q?.syncAnchor(_)});ee.observe(_),e.push(()=>ee.disconnect())}}A(K,_),D(K)}q?.syncAnchor(T),j(),Be(T)},pe="",Be=x=>{let f=s.defaultModel;if(!f||!f.enabled||!f.modelLabel)return;let T=`${location.pathname}${location.search}`,M=/\/c\/[a-zA-Z0-9_-]{8,}/.test(T);if(!!document.querySelector('[data-testid="user-message"], [data-testid="assistant-message"], [data-testid="agent-response"]')){pe="";return}let H=M?T:`blank:${T}`;if(pe===H)return;let _=Fo(x?.querySelector('[data-testid="model-selector-trigger"]')||null);if(!_)return;let W=f.effort==="low"||f.effort==="high"||f.effort==="xhigh"?f.effort:"medium",Y=xt(_);if(!Y||Y.modelOptions.length===0)return;pe=H;let ae=String(Y.selectedModel?.label||"").trim().toLowerCase();if(ae&&ae===f.modelLabel.trim().toLowerCase())return;let K=Eo(_,{targetLabel:f.modelLabel,targetEffort:W});K.ok&&K.appliedLabel&&P(`\u65B0\u5EFA\u5BF9\u8BDD\u5DF2\u5E94\u7528\u9ED8\u8BA4\u6A21\u578B\uFF1A${K.appliedLabel}`)};{let T=null,M=!1,B=!1,H=!1,_=!1,W=null,Y=0,ae=0,K=0,se=null,J=null,re=S=>{let E=S.target;if(!(E instanceof Element))return null;let te=E.closest('[data-testid="model-selector-trigger"], button[data-agy-prism-model-trigger="1"], button[aria-label^="Select model"], button[aria-label^="\u9009\u62E9\u6A21\u578B"], button[aria-label^="\u9078\u64C7\u6A21\u578B"]');return!te||te.closest('[data-testid="subagent-tab-conversation"]')?null:te},ee=()=>{_=!0,W!==null&&window.clearTimeout(W),W=window.setTimeout(()=>{_=!1,W=null},450)},Q=(S=!1)=>{M=!1,se!==null&&(window.clearTimeout(se),se=null),J=null,T&&(T.removeAttribute("data-agy-prism-pressing"),T=null),We(S)},le=()=>{if(!M||H||!T)return;let S=T;H=!0,ee(),J?.(1),Q(!0),Qe(S)};e.push(()=>{Q(!1),W!==null&&(window.clearTimeout(W),W=null)}),o(document,"mousedown",S=>{re(S)&&S.stopPropagation()},!0),o(document,"pointerdown",S=>{let E=typeof S.composedPath=="function"?S.composedPath():[S.target],te=t?E.includes(t):!1,G=E.some(qe=>qe instanceof HTMLElement&&qe.hasAttribute(Se)),ve=d?E.includes(d):!1,Ee=h?E.includes(h):!1,Fe=re(S);t&&!te&&!G&&ue(),d&&!ve&&Ce(),h&&!Ee&&Re();let xe=S;if(!Fe||xe.button!==0)return;S.stopPropagation(),Q(!1),T=Fe,M=!0,B=!1,H=!1,_=!1,Y=xe.clientX,ae=xe.clientY,K=performance.now(),Fe.setAttribute("data-agy-prism-pressing","1"),se=window.setTimeout(()=>le(),920);let Je=qe=>{if(!M||!T)return;let ye=qe-K;ye>=85&&!J&&(B=!0,J=Ze(T));let wt=Math.min(1,Math.max(0,(ye-85)/835));if(J?.(wt),ye>=920){le();return}Ne=requestAnimationFrame(Je)};Ne=requestAnimationFrame(Je)},!0),o(window,"pointermove",S=>{if(!M)return;let E=S;Math.hypot(E.clientX-Y,E.clientY-ae)>10&&(B&&ee(),Q(!1))},!0);let ne=S=>{if(!(!M&&!H))if(M&&!H){let E=performance.now()-K,te=B||E>=125;Q(!1),te&&ee()}else H&&(H=!1,S.preventDefault(),S.stopPropagation())};o(window,"pointerup",ne,!0),o(window,"mouseup",ne,!0),o(window,"pointercancel",()=>{M&&(B&&ee(),Q(!1))},!0),o(window,"blur",()=>{M&&Q(!1)}),o(window,"wheel",()=>{M&&(B&&ee(),Q(!1))},{capture:!0,passive:!0}),o(document,"contextmenu",()=>{M&&Q(!1)},!0),o(document,"click",S=>{if(!_)return;re(S)&&(_=!1,W!==null&&(window.clearTimeout(W),W=null),S.preventDefault(),S.stopPropagation())},!0),o(document,"keydown",S=>{S.key==="Escape"&&(M&&Q(!1),ue(),Ce(),Re())},!0)}if(s.themeMode==="host"){let x=Me(s.themeMode),f=new MutationObserver(()=>{let T=Me(s.themeMode);if(T!==x){x=T,Z.textContent=Po(T,s.flags.theme);for(let M of document.querySelectorAll(`[${Se}]`)){let B=M.shadowRoot?.querySelector("style");B&&(B.textContent=Lo(T))}t&&c&&c()}});document.body&&f.observe(document.body,{attributes:!0,attributeFilter:["class","data-theme"]}),f.observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),e.push(()=>f.disconnect())}let Ve=null;if(s.flags.contextMenuBtw){let x=f=>{typeof window.__agyPrismLayer2Bridge=="function"&&window.__agyPrismLayer2Bridge(JSON.stringify({docGen:s.docGen,...f}))};Ve=new ct({isDark:()=>Me(s.themeMode),onFillComposer:(f,T="append")=>{let{editor:M}=Io(null);return M?(zo(M,f,T).then(B=>{B.skippedForDraft&&P("\u8F93\u5165\u6846\u5DF2\u6709\u8349\u7A3F\uFF0C\u4E3A\u9632\u8986\u76D6\u672A\u66FF\u6362")}),!0):(P("\u672A\u5B9A\u4F4D\u5230\u4E3B\u5BF9\u8BDD\u8F93\u5165\u6846"),!1)},onTriggerCompact:()=>{Gt(null,{onStatus:f=>P(f)}).then(f=>{P(f.message)})},onSessionAction:f=>x({type:"session_action",...f}),onAutoTitleAction:f=>x({type:"auto_title_action",...f}),onOpenLocalFile:f=>x({type:"open_local_file",...f}),onShowToast:f=>P(f)}),e.push(()=>{Ve?.destroy(),Ve=null})}window.__agyPrismLayer2RunAction=async x=>{if(x?.type){if(x.type==="compact"){let f=await Gt(null,{dryRun:!!x.dryRun,onStatus:T=>P(T)});return x.dryRun||P(f.message),f}if(x.type==="mascot_reply"&&x.reply)return q?.receiveAssistantReply({requestId:x.requestId,reply:x.reply,partnerReply:x.partnerReply,modelUsed:x.modelUsed}),{ok:!0,message:"mascot_reply_delivered"};if(x.type==="toast"&&x.message)return P(x.message),{ok:!0,message:x.message}}},e.push(()=>{delete window.__agyPrismLayer2RunAction}),window.__agyPrismLayer2PushTelemetry=x=>{n=x;for(let H of document.querySelectorAll(`[${Se}]`))D(H);t&&c&&c(),m&&x.models&&m.setModels(x.models);let f=x.taskProgress??null,T=!!document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]'),M=T||!!(f&&(f.phase==="thinking"||f.phase==="running_tool"||f.phase==="waiting_subagent")),B=X==="thinking"||X==="running_tool"||X==="waiting_subagent";if(q?.setTaskRunning(M),B&&f?.phase==="completed"&&!T)s.flags.unreadBadge&&(document.hidden||!document.hasFocus())&&(oe++,de()),q?.setMood("celebrate","\u4EFB\u52A1\u5927\u529F\u544A\u6210 \u2726"),z.setHorizonState("success");else if(M){let H=f&&f.totalSteps>0?`${f.completedSteps}/${f.totalSteps} `:"";if(f?.phase==="waiting_subagent")q?.setMood("waiting_subagent",`${H}\u7B49\u5B50\u4EE3\u7406\u56DE\u62A5`);else if(f?.phase==="running_tool"){let _=f.recentTimeline?.[0]?.label||f.headline||"\u6267\u884C\u5DE5\u5177\u4E2D";q?.setMood("running_tool",`${H}${_}`)}else q?.setMood("thinking",`${H}${f?.headline||"\u601D\u8003\u63A8\u6F14\u4E2D\u2026"}`);z.setHorizonState("working")}else if(f?.phase==="error")q?.setMood("error","\u4EFB\u52A1\u9047\u5230\u5F02\u5E38"),z.setHorizonState("error");else{let H=s.lowThresholdPercent??20,_=(x.groups??[]).reduce((K,se)=>{let J=se.primaryBucket?.remainingPercent;return typeof J=="number"&&J<K?J:K},100),W=x.session?.contextUsagePercent??0,Y="idle",ae="";_<=H?(Y="low_quota",ae=`\u26A1 \u989D\u5EA6\u4EC5\u5269 ${Math.round(_)}%`,z.setHorizonState("warning")):W>=80?(Y="high_ctx",ae=`\u{1F9EA} \u4E0A\u4E0B\u6587 ${Math.round(W)}% \u5EFA\u8BAE\u538B\u7F29`,z.setHorizonState("warning")):z.setHorizonState("idle"),q?.setMood(Y,ae)}X=f?.phase??(T?"thinking":null)},e.push(()=>{delete window.__agyPrismLayer2PushTelemetry});let je=!1,De=new MutationObserver(()=>{je||(je=!0,window.setTimeout(()=>{je=!1,ie()},180))});De.observe(document.body,{childList:!0,subtree:!0}),e.push(()=>De.disconnect());let _o=window.setInterval(()=>{let x=n?.taskProgress,T=!!document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]')||!!(x&&(x.phase==="thinking"||x.phase==="running_tool"||x.phase==="waiting_subagent"));if(q?.setTaskRunning(T),!!T){for(let M of document.querySelectorAll(`[${Se}]`))D(M);if(t&&l==="task"&&x){let M=t.shadowRoot?.querySelector("[data-task-elapsed-start]"),B=Number(M?.dataset.taskElapsedStart||"0");if(M&&B>0){let H=Math.max(0,Math.floor((Date.now()-B)/1e3));M.textContent=`${Math.floor(H/60)}:${String(H%60).padStart(2,"0")}`}}}},1e3);e.push(()=>window.clearInterval(_o));let yt=0,No=window.setInterval(()=>{yt++;let x=n?.taskProgress,T=!!document.querySelector('button[aria-label*="Stop"], [data-testid="stop-button"]')||!!(x&&(x.phase==="thinking"||x.phase==="running_tool"||x.phase==="waiting_subagent"));q?.setTaskRunning(T),(T||yt>=15)&&(yt=0,fe(!1))},3500);e.push(()=>window.clearInterval(No)),o(window,"resize",()=>{let x=document.querySelector('.surface-composer-card, [data-testid="agent-input-box"]');q?.syncAnchor(x)}),ie(),window.setTimeout(()=>fe(!1),120),window.__agyPrismLayer2Cleanup=()=>{for(;e.length>0;)try{e.pop()?.()}catch{}Ao();for(let x of document.querySelectorAll(`[${Mo}]`))x.removeAttribute(Mo);delete window.__agyPrismLayer2Cleanup}}Rn();})();
