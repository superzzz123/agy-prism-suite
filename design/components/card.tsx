import { Frame } from 'adg';

export function PanelCard({
  children,
  class: extraClass = '',
}: {
  children?: unknown;
  class?: string;
}) {
  return (
    <section class={`rounded-card border border-border bg-surface shadow-card ${extraClass}`}>
      {children}
    </section>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: unknown;
}) {
  return (
    <div class="flex items-center justify-between gap-4">
      <div class="flex min-w-0 flex-col gap-1">
        <h1 class="text-page leading-tight font-semibold text-text">{title}</h1>
        <p class="truncate text-meta text-text-secondary tabular-nums">{subtitle}</p>
      </div>
      {action ? <div class="flex shrink-0 items-center gap-3">{action}</div> : null}
    </div>
  );
}

export function SectionLabel({ title, meta }: { title: string; meta?: string }) {
  return (
    <div class="flex items-center justify-between gap-3 px-1">
      <span class="text-caption font-semibold text-text-muted">{title}</span>
      {meta ? <span class="text-caption text-text-muted tabular-nums">{meta}</span> : null}
    </div>
  );
}

export function SettingRow({
  label,
  meta,
  action,
  borderTop = false,
  disabled = false,
}: {
  label: string;
  meta?: string;
  action: unknown;
  borderTop?: boolean;
  disabled?: boolean;
}) {
  const dividerCls = borderTop ? 'border-t border-border' : '';
  const labelCls = disabled ? 'text-text-muted' : 'text-text';
  return (
    <div class={`flex min-h-[50px] items-center justify-between gap-4 px-4 py-2 ${dividerCls}`}>
      <div class="flex min-w-0 items-center gap-2">
        <span class={`text-body font-medium whitespace-nowrap ${labelCls}`}>{label}</span>
        {meta ? <span class="truncate text-meta text-text-muted">{meta}</span> : null}
      </div>
      <div class="flex shrink-0 items-center gap-3">{action}</div>
    </div>
  );
}

export function SettingGridCell({
  label,
  meta,
  action,
  borderTop = false,
  borderLeft = false,
  disabled = false,
}: {
  label: string;
  meta?: string;
  action: unknown;
  borderTop?: boolean;
  borderLeft?: boolean;
  disabled?: boolean;
}) {
  const topCls = borderTop ? 'border-t border-border' : '';
  const leftCls = borderLeft ? 'border-l border-border' : '';
  const labelCls = disabled ? 'text-text-muted' : 'text-text';
  return (
    <div class={`flex min-h-[54px] items-center justify-between gap-3 px-4 py-2 ${topCls} ${leftCls}`}>
      <div class="flex min-w-0 flex-col gap-[2px]">
        <span class={`truncate text-body font-medium ${labelCls}`}>{label}</span>
        {meta ? <span class="truncate text-caption text-text-muted">{meta}</span> : null}
      </div>
      <div class="flex shrink-0 items-center">{action}</div>
    </div>
  );
}

export default () => [
  <Frame name="panel-card" width={420} locale="zh-CN">
    <PanelCard class="p-4">
      <PageHeader title="面板容器" subtitle="用于组织设置分组与状态摘要" />
    </PanelCard>
  </Frame>,
  <Frame name="setting-row" width={520} locale="zh-CN">
    <PanelCard>
      <SettingRow
        label="外观主题"
        meta="跟随系统"
        action={<span class="text-meta text-accent-text">切换</span>}
      />
    </PanelCard>
  </Frame>,
];
