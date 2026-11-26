// Layer 2 净室极简前端注入负载生成器（零 GPL 源码、总包 < 20 KB、自带一键无痕清理）

import type { PluginSettings } from '../shared/types.js';

export function buildLayer2InjectScript(settings: PluginSettings, docGenToken: string): string {
  const cfg = JSON.stringify({
    docGen: docGenToken,
    themeMode: settings.appearance.theme,
    vialAnimation: settings.appearance.vialAnimation,
    flags: settings.layer2Cdp
  });

  return `(function(){
  const CFG = ${cfg};
  const STYLE_ID = 'agy-prism-l2-style';
  const VIAL_ID = 'agy-prism-l2-vial';
  const MASCOT_ID = 'agy-prism-l2-mascot';
  const MENU_ID = 'agy-prism-l2-ctxmenu';
  const SLIDER_ID = 'agy-prism-l2-effort';

  // 先执行清理确保幂等热重装
  if (typeof window.__agyPrismLayer2Cleanup === 'function') {
    try { window.__agyPrismLayer2Cleanup(); } catch {}
  }

  const disposers = [];
  const addListener = (target, ev, fn, opts) => {
    target.addEventListener(ev, fn, opts);
    disposers.push(() => target.removeEventListener(ev, fn, opts));
  };

  // 1. 净室光学深浅主题 CSS
  if (CFG.flags.theme || CFG.flags.vial || CFG.flags.mascot || CFG.flags.contextMenuBtw || CFG.flags.effortSlider) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    const isCrystal = CFG.themeMode === 'crystal';
    const themeCss = CFG.flags.theme ? (isCrystal ? \`
      body { --prism-l2-glow: rgba(56, 189, 248, 0.12); }
      ::-webkit-scrollbar { width: 7px; height: 7px; }
      ::-webkit-scrollbar-thumb { background: rgba(100,116,139,0.28); border-radius: 999px; }
    \` : \`
      body::after {
        content: "";
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 0;
        background: radial-gradient(ellipse 46% 28% at 50% 4%, rgba(30, 72, 165, 0.22) 0%, transparent 72%);
      }
      ::-webkit-scrollbar { width: 7px; height: 7px; }
      ::-webkit-scrollbar-thumb { background: rgba(148,163,184,0.24); border-radius: 999px; }
      ::-webkit-scrollbar-thumb:hover { background: rgba(60,198,158,0.45); }
    \`) : '';

    style.textContent = themeCss + \`
      #\${VIAL_ID} {
        position: fixed;
        right: 18px;
        bottom: 72px;
        z-index: 9980;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 11px;
        border-radius: 14px;
        background: rgba(20, 21, 25, 0.88);
        border: 1px solid rgba(255,255,255,0.11);
        box-shadow: 0 10px 28px rgba(0,0,0,0.45);
        color: #eceef2;
        font: 500 11.5px/1.3 -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
        backdrop-filter: blur(12px);
        cursor: pointer;
        user-select: none;
        transition: transform 160ms ease, border-color 160ms ease;
      }
      #\${VIAL_ID}:hover { transform: translateY(-2px); border-color: rgba(60,198,158,0.55); }
      #\${VIAL_ID} canvas { width: 22px; height: 32px; display: block; }
      #\${MASCOT_ID} {
        position: fixed;
        right: 18px;
        bottom: 22px;
        z-index: 9979;
        width: 38px;
        height: 38px;
        border-radius: 12px;
        background: rgba(20, 21, 25, 0.84);
        border: 1px solid rgba(255,255,255,0.1);
        display: grid;
        place-items: center;
        cursor: pointer;
        box-shadow: 0 8px 20px rgba(0,0,0,0.4);
        transition: transform 200ms cubic-bezier(0.34,1.56,0.64,1);
      }
      #\${MASCOT_ID}:hover { transform: translateY(-4px) scale(1.08); }
      #\${MASCOT_ID}.is-hop { transform: translateY(-10px) rotate(-6deg) scale(1.12); }
      #\${MENU_ID} {
        position: fixed;
        z-index: 10020;
        min-width: 176px;
        padding: 5px;
        border-radius: 13px;
        background: rgba(20, 21, 25, 0.96);
        border: 1px solid rgba(255,255,255,0.13);
        box-shadow: 0 18px 44px rgba(0,0,0,0.62);
        backdrop-filter: blur(16px);
        color: #eceef2;
        font: 500 12px/1.35 -apple-system, BlinkMacSystemFont, "Inter", sans-serif;
      }
      #\${MENU_ID} button {
        width: 100%;
        text-align: left;
        border: none;
        background: transparent;
        color: #eceef2;
        padding: 7px 10px;
        border-radius: 8px;
        cursor: pointer;
        display: flex;
        justify-content: space-between;
        font-size: 12px;
      }
      #\${MENU_ID} button:hover { background: rgba(60, 198, 158, 0.18); color: #7be8c7; }
      #\${MENU_ID} hr { border: none; border-top: 1px solid rgba(255,255,255,0.08); margin: 4px 0; }
      #\${SLIDER_ID} {
        position: fixed;
        right: 148px;
        bottom: 24px;
        z-index: 9978;
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 3px;
        border-radius: 10px;
        background: rgba(20, 21, 25, 0.86);
        border: 1px solid rgba(255,255,255,0.1);
        backdrop-filter: blur(12px);
      }
      #\${SLIDER_ID} button {
        border: none;
        background: transparent;
        color: #989fae;
        font-size: 10.5px;
        font-weight: 600;
        padding: 4px 8px;
        border-radius: 7px;
        cursor: pointer;
      }
      #\${SLIDER_ID} button.is-active[data-lv="low"] { background: #21324b; color: #94bff9; }
      #\${SLIDER_ID} button.is-active[data-lv="medium"] { background: #3f331e; color: #f4c86a; }
      #\${SLIDER_ID} button.is-active[data-lv="high"] { background: #4a291f; color: #f29b7e; }
    \`;
    document.head.appendChild(style);
    disposers.push(() => style.remove());
  }

  // 2. 轻量悬浮物理水瓶挂件（复用 Layer 1 只读聚合数据，空闲 0fps）
  let vialPct = 18;
  let vialQuotaText = '5h --%';
  let vialDrawFn = null;
  if (CFG.flags.vial) {
    const box = document.createElement('div');
    box.id = VIAL_ID;
    box.title = 'Agy Prism Layer 2 水瓶（点击刷新额度）';
    box.innerHTML = '<canvas width="44" height="64"></canvas><div><div class="v-pct" style="font-weight:700">18%</div><div class="v-sub" style="font-size:10px;color:#989fae">5h --%</div></div>';
    document.body.appendChild(box);
    disposers.push(() => box.remove());

    const canvas = box.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const pctEl = box.querySelector('.v-pct');
    const subEl = box.querySelector('.v-sub');

    vialDrawFn = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, 44, 64);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(3, 3, 38, 58, 10);
      ctx.clip();
      ctx.fillStyle = 'rgba(12,14,20,0.75)';
      ctx.fillRect(3, 3, 38, 58);
      const ratio = Math.max(0.06, Math.min(0.95, vialPct / 100));
      const y = 3 + 58 * (1 - ratio);
      const color = vialPct >= 80 ? '#fb7185' : vialPct >= 58 ? '#f4c86a' : '#3cc69e';
      ctx.fillStyle = color;
      ctx.fillRect(3, y, 38, 64 - y);
      ctx.restore();
      ctx.beginPath();
      ctx.roundRect(3, 3, 38, 58, 10);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
      pctEl.textContent = Math.round(vialPct) + '%';
      subEl.textContent = vialQuotaText;
    };
    vialDrawFn();

    const askBridgeRefresh = () => {
      if (typeof window.__agyPrismLayer2Bridge === 'function') {
        try {
          window.__agyPrismLayer2Bridge(JSON.stringify({ docGen: CFG.docGen, type: 'pull_metrics' }));
        } catch {}
      }
    };
    addListener(box, 'click', askBridgeRefresh);
    const timer = window.setInterval(askBridgeRefresh, 60000);
    disposers.push(() => window.clearInterval(timer));
    window.setTimeout(askBridgeRefresh, 800);
  }

  window.__agyPrismLayer2PushMetrics = (payload) => {
    if (!payload || typeof payload !== 'object') return;
    if (typeof payload.contextPercent === 'number') vialPct = payload.contextPercent;
    if (typeof payload.quotaLabel === 'string') vialQuotaText = payload.quotaLabel;
    if (vialDrawFn) vialDrawFn();
  };
  disposers.push(() => { delete window.__agyPrismLayer2PushMetrics; });

  // 3. 原创极简 5 态像素小棱镜桌宠（零 WebGL、静态 0fps）
  if (CFG.flags.mascot) {
    const pet = document.createElement('div');
    pet.id = MASCOT_ID;
    pet.title = 'Prism 小棱镜精灵（点击互动）';
    pet.innerHTML = '<svg width="26" height="26" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="6" y="2" width="4" height="2" fill="#38bdf8"/><rect x="4" y="4" width="8" height="2" fill="#6366f1"/><rect x="3" y="6" width="10" height="5" fill="#3cc69e"/><rect x="5" y="7" width="2" height="2" fill="#0c0d10"/><rect x="9" y="7" width="2" height="2" fill="#0c0d10"/><rect x="4" y="11" width="8" height="2" fill="#2dd4bf"/><rect x="5" y="13" width="2" height="1" fill="#94a3b8"/><rect x="9" y="13" width="2" height="1" fill="#94a3b8"/></svg>';
    document.body.appendChild(pet);
    disposers.push(() => pet.remove());
    addListener(pet, 'click', () => {
      pet.classList.add('is-hop');
      window.setTimeout(() => pet.classList.remove('is-hop'), 260);
    });
  }

  // 4. 极简推理力度快捷滑块记忆条（仅记录本地偏好并尝试触发原生合法档位按钮）
  if (CFG.flags.effortSlider) {
    const bar = document.createElement('div');
    bar.id = SLIDER_ID;
    bar.title = '推理力度快捷记忆（仅触发原生合法选项）';
    const saved = window.localStorage.getItem('agy_prism_effort_pref') || 'medium';
    bar.innerHTML = ['low', 'medium', 'high'].map(lv =>
      '<button type="button" data-lv="' + lv + '" class="' + (saved === lv ? 'is-active' : '') + '">' + lv.toUpperCase() + '</button>'
    ).join('');
    document.body.appendChild(bar);
    disposers.push(() => bar.remove());

    addListener(bar, 'click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('button[data-lv]') : null;
      if (!btn) return;
      const lv = btn.dataset.lv;
      window.localStorage.setItem('agy_prism_effort_pref', lv);
      for (const b of bar.querySelectorAll('button')) b.classList.toggle('is-active', b.dataset.lv === lv);
      // 若当前页面存在宿主合法选项按钮则温和触发
      const candidate = Array.from(document.querySelectorAll('[role="menuitem"], [role="option"]'))
        .find(el => new RegExp('\\\\b' + lv + '\\\\b', 'i').test(el.textContent || ''));
      if (candidate && typeof candidate.click === 'function') candidate.click();
    });
  }

  // 5. 右键 /btw 与斜杠快捷菜单（仅操作原生输入框与原生按钮）
  if (CFG.flags.contextMenuBtw) {
    let activeMenu = null;
    const closeMenu = () => { if (activeMenu) { activeMenu.remove(); activeMenu = null; } };
    disposers.push(closeMenu);

    const fillSlashCommand = (cmd) => {
      const box = document.querySelector('[data-testid="agent-input-box"] [contenteditable="true"], [contenteditable="true"][role="textbox"]');
      if (!box) return;
      box.focus();
      try {
        document.execCommand('insertText', false, cmd + ' ');
      } catch {
        box.textContent = cmd + ' ';
        box.dispatchEvent(new Event('input', { bubbles: true }));
      }
    };

    addListener(document, 'click', closeMenu);
    addListener(document, 'keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
    addListener(document, 'contextmenu', (e) => {
      const sel = window.getSelection ? String(window.getSelection() || '').trim() : '';
      if (!sel) return;
      e.preventDefault();
      closeMenu();

      const menu = document.createElement('div');
      menu.id = MENU_ID;
      menu.style.left = Math.min(window.innerWidth - 196, e.clientX) + 'px';
      menu.style.top = Math.min(window.innerHeight - 210, e.clientY) + 'px';
      menu.innerHTML = [
        '<button data-act="copy"><span>复制选中文本</span><span>⌘C</span></button>',
        '<button data-act="btw"><span>用 /btw 侧边追问</span><span>✦</span></button>',
        '<hr/>',
        '<button data-act="/plan"><span>填入 /plan</span><span>规划</span></button>',
        '<button data-act="/compact"><span>填入 /compact</span><span>压缩</span></button>',
        '<button data-act="/learn"><span>填入 /learn</span><span>沉淀</span></button>',
        '<button data-act="/grill-me"><span>填入 /grill-me</span><span>评审</span></button>'
      ].join('');
      document.body.appendChild(menu);
      activeMenu = menu;

      menu.addEventListener('click', (ev) => {
        const btn = ev.target && ev.target.closest ? ev.target.closest('button[data-act]') : null;
        if (!btn) return;
        const act = btn.dataset.act;
        if (act === 'copy') {
          navigator.clipboard?.writeText(sel).catch(() => {});
        } else if (act === 'btw') {
          const nativeBtw = document.querySelector('[data-testid="selection-btw-button"]');
          if (nativeBtw && typeof nativeBtw.click === 'function') {
            nativeBtw.click();
          } else {
            fillSlashCommand('/btw 关于「' + sel.slice(0, 120) + '」：');
          }
        } else if (act && act.startsWith('/')) {
          fillSlashCommand(act);
        }
        closeMenu();
      });
    });
  }

  window.__agyPrismLayer2Cleanup = () => {
    while (disposers.length > 0) {
      try { disposers.pop()(); } catch {}
    }
    delete window.__agyPrismLayer2Cleanup;
  };
})();`;
}
