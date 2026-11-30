// 多通道异步通知引擎：零外部依赖原生音效 + OS 系统通知 + 7 渠道单向出站脱敏 Webhook
// 合规红线：仅允许向用户显式配置的 Webhook URL 发起单向脱敏摘要推送，绝不读取或传输任何凭据/Token

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { pickLocaleText } from '../i18n/locale-utils.js';
import { isAllowedWebhookUrl, maskWebhookUrl, redactSecrets } from '../shared/security-utils.js';
import type { NotificationSettings, WebhookProvider } from '../shared/types.js';

const execFileAsync = promisify(execFile);

export type NotifyEventKind = 'done' | 'error' | 'waiting' | 'stalled' | 'lowQuota' | 'test';

export interface NotificationPayload {
  kind: NotifyEventKind;
  title: string;
  body: string;
  conversationId?: string;
  deepLink?: string;
  modelName?: string;
  durationText?: string;
  locale?: string;
}

export interface NotificationDispatchResult {
  sound: { attempted: boolean; ok: boolean; detail: string };
  osNotify: { attempted: boolean; ok: boolean; detail: string };
  webhook: { attempted: boolean; ok: boolean; detail: string; statusCode?: number };
}

const EVENT_BADGE: Record<NotifyEventKind, [string, string]> = {
  done: ['✅ 任务完成', '✅ Task Complete'],
  error: ['❌ 执行异常', '❌ Execution Error'],
  waiting: ['⏳ 等待确认', '⏳ Waiting for Action'],
  stalled: ['⚠️ 疑似静默卡死', '⚠️ Possibly Stalled'],
  lowQuota: ['🔋 额度偏低预警', '🔋 Low Quota Alert'],
  test: ['🔔 通知通道测试', '🔔 Notification Test']
};

function eventBadgeFor(kind: NotifyEventKind, locale?: string): string {
  const pair = EVENT_BADGE[kind];
  if (!pair) return pickLocaleText(locale, '通知', 'Notification');
  return pickLocaleText(locale, pair[0], pair[1]);
}

/**
 * 按渠道构建单向脱敏 Webhook JSON 载荷（纯本地拼装，强制经 redactSecrets 清洗）
 */
export function buildWebhookRequest(
  provider: WebhookProvider,
  rawUrl: string,
  payload: NotificationPayload
): { url: string; method: 'POST'; headers: Record<string, string>; body: string } {
  const loc = payload.locale;
  const safeTitle = redactSecrets(`${eventBadgeFor(payload.kind, loc)} · ${payload.title}`).slice(0, 120);
  const safeBody = redactSecrets(payload.body).slice(0, 500);
  const lines = [
    safeBody,
    payload.modelName ? `${pickLocaleText(loc, '模型：', 'Model: ')}${redactSecrets(payload.modelName)}` : '',
    payload.durationText ? `${pickLocaleText(loc, '耗时：', 'Duration: ')}${redactSecrets(payload.durationText)}` : '',
    payload.deepLink ? `${pickLocaleText(loc, '直达链接：', 'Deep Link: ')}${payload.deepLink}` : ''
  ].filter(Boolean);
  const textContent = `${safeTitle}\n${lines.join('\n')}`;

  if (provider === 'feishu') {
    return {
      url: rawUrl,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        msg_type: 'interactive',
        card: {
          header: {
            title: { tag: 'plain_text', content: safeTitle },
            template: payload.kind === 'error' || payload.kind === 'stalled' ? 'red' : payload.kind === 'waiting' ? 'orange' : 'blue'
          },
          elements: [
            {
              tag: 'div',
              text: { tag: 'lark_md', content: lines.join('\n') }
            }
          ]
        }
      })
    };
  }

  if (provider === 'wecom') {
    return {
      url: rawUrl,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        msgtype: 'markdown',
        markdown: { content: `**${safeTitle}**\n${lines.map((l) => `> ${l}`).join('\n')}` }
      })
    };
  }

  if (provider === 'dingtalk') {
    return {
      url: rawUrl,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        msgtype: 'markdown',
        markdown: { title: safeTitle, text: `### ${safeTitle}\n\n${lines.map((l) => `- ${l}`).join('\n')}` }
      })
    };
  }

  if (provider === 'discord') {
    return {
      url: rawUrl,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Agy Prism Suite',
        embeds: [
          {
            title: safeTitle,
            description: lines.join('\n'),
            color: payload.kind === 'error' || payload.kind === 'stalled' ? 0xf43f5e : payload.kind === 'waiting' ? 0xf59e0b : 0x38bdf8
          }
        ]
      })
    };
  }

  if (provider === 'telegram') {
    return {
      url: rawUrl,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: textContent,
        disable_web_page_preview: true
      })
    };
  }

  if (provider === 'bark') {
    return {
      url: rawUrl,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: safeTitle,
        body: lines.join(' · '),
        group: 'AgyPrismSuite'
      })
    };
  }

  return {
    url: rawUrl,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source: 'agy-prism-suite',
      event: payload.kind,
      title: safeTitle,
      body: safeBody,
      modelName: payload.modelName ? redactSecrets(payload.modelName) : undefined,
      durationText: payload.durationText ? redactSecrets(payload.durationText) : undefined,
      deepLink: payload.deepLink,
      timestampMs: Date.now()
    })
  };
}

function resolveSoundFile(dataDir: string, kind: NotifyEventKind): string {
  const customDir = join(dataDir, 'sounds');
  // Windows Media.SoundPlayer 仅支持 .wav，其余扩展名不作为候选
  const candidates =
    process.platform === 'win32'
      ? [`${kind}.wav`, 'default.wav']
      : [`${kind}.wav`, `${kind}.mp3`, `${kind}.aiff`, 'default.wav', 'default.mp3'];
  for (const name of candidates) {
    const p = join(customDir, name);
    if (existsSync(p)) return p;
  }
  if (process.platform === 'darwin') {
    const sysMap: Record<NotifyEventKind, string> = {
      done: '/System/Library/Sounds/Glass.aiff',
      error: '/System/Library/Sounds/Basso.aiff',
      waiting: '/System/Library/Sounds/Ping.aiff',
      stalled: '/System/Library/Sounds/Sosumi.aiff',
      lowQuota: '/System/Library/Sounds/Submarine.aiff',
      test: '/System/Library/Sounds/Pop.aiff'
    };
    const chosen = sysMap[kind];
    if (existsSync(chosen)) return chosen;
  }
  return '';
}

export async function playNativeSound(
  dataDir: string,
  kind: NotifyEventKind
): Promise<{ ok: boolean; detail: string }> {
  const soundFile = resolveSoundFile(dataDir, kind);
  try {
    if (process.platform === 'darwin') {
      if (!soundFile) return { ok: false, detail: 'no_sound_file' };
      await execFileAsync('afplay', [soundFile], { timeout: 4000 });
      return { ok: true, detail: soundFile };
    }
    if (process.platform === 'win32') {
      const playableWav = soundFile && soundFile.toLowerCase().endsWith('.wav') ? soundFile : '';
      const script = playableWav
        ? `(New-Object Media.SoundPlayer $env:PRISM_SND).PlaySync()`
        : `[console]::beep(880,180)`;
      await execFileAsync('powershell', ['-NoProfile', '-Command', script], {
        timeout: 4000,
        windowsHide: true,
        env: { ...process.env, PRISM_SND: playableWav }
      });
      return { ok: true, detail: playableWav || 'console_beep' };
    }
    if (soundFile) {
      await execFileAsync('paplay', [soundFile], { timeout: 4000 });
      return { ok: true, detail: soundFile };
    }
    return { ok: false, detail: 'linux_custom_sound_not_configured' };
  } catch (err) {
    return { ok: false, detail: redactSecrets(err instanceof Error ? err.message : String(err)) };
  }
}

export async function sendNativeOsNotification(
  payload: NotificationPayload
): Promise<{ ok: boolean; detail: string }> {
  const badge = eventBadgeFor(payload.kind, payload.locale);
  const title = redactSecrets(`${badge} · ${payload.title}`).slice(0, 80);
  const body = redactSecrets(payload.body).slice(0, 200);
  try {
    if (process.platform === 'darwin') {
      // 使用 argv 位置参数传入文本，避免 AppleScript 字符串注入
      const script = 'on run argv\ndisplay notification (item 2 of argv) with title (item 1 of argv)\nend run';
      await execFileAsync('osascript', ['-e', script, '--', title, body], { timeout: 4000 });
      return { ok: true, detail: 'macos_osascript' };
    }
    if (process.platform === 'linux') {
      await execFileAsync('notify-send', ['--', title, body], { timeout: 4000 });
      return { ok: true, detail: 'linux_notify_send' };
    }
    if (process.platform === 'win32') {
      const ps = [
        '[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null;',
        '$xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02);',
        '$nodes = $xml.GetElementsByTagName("text");',
        '$nodes.Item(0).AppendChild($xml.CreateTextNode($env:PRISM_N_TITLE)) > $null;',
        '$nodes.Item(1).AppendChild($xml.CreateTextNode($env:PRISM_N_BODY)) > $null;',
        '$toast = [Windows.UI.Notifications.ToastNotification]::new($xml);',
        '[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier("Agy Prism Suite").Show($toast);'
      ].join(' ');
      await execFileAsync('powershell', ['-NoProfile', '-Command', ps], {
        timeout: 4500,
        windowsHide: true,
        env: { ...process.env, PRISM_N_TITLE: title, PRISM_N_BODY: body }
      });
      return { ok: true, detail: 'windows_toast' };
    }
    return { ok: false, detail: `unsupported_platform:${process.platform}` };
  } catch (err) {
    return { ok: false, detail: redactSecrets(err instanceof Error ? err.message : String(err)) };
  }
}

export async function sendOutboundWebhook(
  provider: WebhookProvider,
  webhookUrl: string,
  payload: NotificationPayload,
  timeoutMs = 5000
): Promise<{ ok: boolean; detail: string; statusCode?: number }> {
  if (!isAllowedWebhookUrl(webhookUrl)) {
    return { ok: false, detail: 'invalid_or_disallowed_webhook_url' };
  }
  const req = buildWebhookRequest(provider, webhookUrl.trim(), payload);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const masked = maskWebhookUrl(req.url);
  try {
    const resp = await fetch(req.url, {
      method: req.method,
      headers: req.headers,
      body: req.body,
      redirect: 'error',
      signal: ctrl.signal
    });
    const ok = resp.ok;
    void resp.body?.cancel().catch(() => {});
    return {
      ok,
      statusCode: resp.status,
      detail: `${provider}:${masked} -> HTTP ${resp.status}`
    };
  } catch (err) {
    const errName = err instanceof Error ? err.name : 'Error';
    const causeCode =
      err && typeof err === 'object' && 'cause' in err && err.cause && typeof err.cause === 'object' && 'code' in err.cause
        ? String((err.cause as { code?: unknown }).code || '')
        : '';
    const errTag = redactSecrets(causeCode || errName);
    return { ok: false, detail: `webhook_error:${provider}:${masked}:${errTag}` };
  } finally {
    clearTimeout(timer);
  }
}

export function isNotificationEventEnabled(settings: NotificationSettings, kind: NotifyEventKind): boolean {
  if (kind === 'test') return true;
  if (kind === 'done') return settings.events.done;
  if (kind === 'error') return settings.events.error;
  if (kind === 'waiting') return settings.events.waiting;
  if (kind === 'stalled') return settings.events.stalled;
  return settings.events.lowQuota;
}

/**
 * 统一按设置分发多通道异步提醒（音效 / 系统通知 / 单向 Webhook），支持 forceChannels 用于测试按钮
 */
export async function dispatchNotification(
  dataDir: string,
  settings: NotificationSettings,
  payload: NotificationPayload,
  options?: { forceSound?: boolean; forceOs?: boolean; forceWebhook?: boolean }
): Promise<NotificationDispatchResult> {
  const result: NotificationDispatchResult = {
    sound: { attempted: false, ok: false, detail: 'disabled' },
    osNotify: { attempted: false, ok: false, detail: 'disabled' },
    webhook: { attempted: false, ok: false, detail: 'disabled' }
  };

  if (!isNotificationEventEnabled(settings, payload.kind) && payload.kind !== 'test') {
    return result;
  }

  const jobs: Array<Promise<void>> = [];

  if (options?.forceSound || settings.soundEnabled) {
    result.sound.attempted = true;
    jobs.push(
      playNativeSound(dataDir, payload.kind).then((r) => {
        result.sound.ok = r.ok;
        result.sound.detail = r.detail;
      })
    );
  }

  if (options?.forceOs || settings.osNotifyEnabled) {
    result.osNotify.attempted = true;
    jobs.push(
      sendNativeOsNotification(payload).then((r) => {
        result.osNotify.ok = r.ok;
        result.osNotify.detail = r.detail;
      })
    );
  }

  if ((options?.forceWebhook || settings.webhookEnabled) && settings.webhookUrl) {
    result.webhook.attempted = true;
    jobs.push(
      sendOutboundWebhook(settings.webhookProvider, settings.webhookUrl, payload).then((r) => {
        result.webhook.ok = r.ok;
        result.webhook.detail = r.detail;
        result.webhook.statusCode = r.statusCode;
      })
    );
  }

  await Promise.all(jobs);
  return result;
}
