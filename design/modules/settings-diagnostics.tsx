import { Frame } from 'adg';
import { PageHeader, PanelCard, SectionLabel } from '../components/card';
import { ActionButton, StatusBadge, StatusDot } from '../components/controls';
import { COMPLIANCE_CHECKS, HOOK_AUDITS } from '../fixtures/settings-sections';

export function SettingsDiagnosticsModule({ connected = true }: { connected?: boolean }) {
  return (
    <div class="flex flex-col gap-4">
      <PageHeader
        title="运行诊断"
        subtitle={`v0.1.0 · 合规 5/5 通过 · 桌面增强${connected ? '已连接' : '等待连接'}`}
      />

      <div class="grid grid-cols-2 gap-3">
        <PanelCard class="flex flex-col gap-3 p-4">
          <div class="flex items-center justify-between gap-2">
            <span class="text-section font-semibold text-text">安全与合规自检</span>
            <StatusBadge label="5/5 通过" tone="ok" />
          </div>
          <div class="flex flex-col gap-2.5">
            {COMPLIANCE_CHECKS.map((chk) => (
              <div class="flex items-start gap-2.5">
                <span class="mt-[6px] flex shrink-0">
                  <StatusDot tone={chk.passed ? 'ok' : 'danger'} />
                </span>
                <div class="min-w-0">
                  <div class="text-body font-medium text-text">{chk.label}</div>
                  <div class="truncate text-caption text-text-muted">{chk.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </PanelCard>

        <PanelCard class="flex flex-col justify-between gap-3 p-4">
          <div class="flex flex-col gap-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-section font-semibold text-text">桌面增强连接</span>
              <StatusBadge
                label={connected ? '已连接' : '等待连接'}
                tone={connected ? 'ok' : 'warning'}
              />
            </div>
            <p class="text-meta text-text-secondary">
              {connected
                ? '已连接 Antigravity 桌面主窗口，皮肤、统计胶囊与宠物实时同步中。'
                : '未探测到调试端口，可温和重启主进程开启桥接。'}
            </p>
            {connected ? (
              <div class="grid grid-cols-3 gap-2">
                <div class="rounded-control border border-border bg-surface-subtle px-2.5 py-2">
                  <div class="text-caption text-text-muted">调试端口</div>
                  <div class="mt-0.5 font-mono text-body font-semibold text-text tabular-nums">9222</div>
                </div>
                <div class="rounded-control border border-border bg-surface-subtle px-2.5 py-2">
                  <div class="text-caption text-text-muted">挂载窗口</div>
                  <div class="mt-0.5 font-mono text-body font-semibold text-ok-text tabular-nums">1</div>
                </div>
                <div class="rounded-control border border-border bg-surface-subtle px-2.5 py-2">
                  <div class="text-caption text-text-muted">启用模块</div>
                  <div class="mt-0.5 font-mono text-body font-semibold text-text tabular-nums">8 / 9</div>
                </div>
              </div>
            ) : (
              <div class="flex items-center gap-2 pt-0.5">
                <ActionButton label="立即温和重启并开启桥接" variant="primary" />
              </div>
            )}
          </div>

          <div class="flex flex-col gap-2">
            <div class="rounded-control border border-border bg-surface-subtle p-2.5">
              <div class="text-caption text-text-muted">备用启动命令</div>
              <div class="mt-1 truncate font-mono text-caption text-text">
                open -a Antigravity --args --remote-debugging-port=9222
              </div>
            </div>
            <div class="truncate font-mono text-caption text-text-muted">
              v0.1.0 · ~/.gemini/config/plugins/agy-prism-suite/data
            </div>
          </div>
        </PanelCard>
      </div>

      <div class="flex flex-col gap-2">
        <SectionLabel title="自动化执行日志" meta={`最近 ${HOOK_AUDITS.length} 条`} />
        <PanelCard class="overflow-hidden">
          <div class="grid grid-cols-[100px_112px_72px_1fr] gap-3 border-b border-border bg-surface-subtle px-4 py-2 text-caption font-semibold text-text-muted">
            <span>时间</span>
            <span>钩子</span>
            <span>状态</span>
            <span>摘要</span>
          </div>
          {HOOK_AUDITS.map((row, idx) => {
            const tone =
              row.status === 'applied'
                ? 'ok'
                : row.status === 'error'
                  ? 'danger'
                  : 'muted';
            return (
              <div
                class={`grid grid-cols-[100px_112px_72px_1fr] items-center gap-3 px-4 py-2.5 ${
                  idx > 0 ? 'border-t border-border' : ''
                }`}
              >
                <span class="font-mono text-caption text-text-secondary tabular-nums">{row.time}</span>
                <span class="font-mono text-caption text-text">{row.hook}</span>
                <div>
                  <StatusBadge label={row.status} tone={tone} mono={true} />
                </div>
                <span class="truncate text-meta text-text-secondary">{row.summary}</span>
              </div>
            );
          })}
        </PanelCard>
      </div>
    </div>
  );
}

export default () => [
  <Frame name="default" width={892} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsDiagnosticsModule connected={true} />
    </div>
  </Frame>,
  <Frame name="disconnected" width={892} locale="zh-CN">
    <div class="bg-canvas p-4">
      <SettingsDiagnosticsModule connected={false} />
    </div>
  </Frame>,
];
