import { Frame, Icon } from 'adg';

export function Switch({ checked, disabled = false }: { checked: boolean; disabled?: boolean }) {
  if (disabled) {
    const posCls = checked ? 'justify-end' : 'justify-start';
    return (
      <span
        class={`inline-flex h-[20px] w-[36px] shrink-0 items-center rounded-pill border border-switch-disabled-border bg-switch-disabled p-[2px] ${posCls}`}
      >
        <span class="h-[14px] w-[14px] rounded-pill bg-switch-disabled-knob" />
      </span>
    );
  }
  const trackCls = checked ? 'bg-switch-on justify-end' : 'bg-switch-off justify-start';
  return (
    <span class={`inline-flex h-[20px] w-[36px] shrink-0 items-center rounded-pill p-[2px] ${trackCls}`}>
      <span class="h-[16px] w-[16px] rounded-pill bg-switch-knob shadow-knob" />
    </span>
  );
}

export interface SegmentOption {
  id: string;
  label: string;
  disabled?: boolean;
}

export function SegmentedControl({
  options,
  activeId,
}: {
  options: readonly SegmentOption[];
  activeId: string;
}) {
  return (
    <div class="inline-flex shrink-0 items-center gap-[2px] rounded-control bg-segment-track p-[2px]">
      {options.map((opt) => {
        const active = opt.id === activeId;
        const itemCls = active
          ? 'border-segment-active-border bg-segment-active text-text font-medium shadow-card'
          : opt.disabled
            ? 'border-dashed border-segment-disabled-border text-text-muted'
            : 'border-transparent text-text-secondary';
        return (
          <span
            class={`inline-flex h-[24px] items-center rounded-control border px-3 text-meta leading-none whitespace-nowrap ${itemCls}`}
          >
            {opt.label}
          </span>
        );
      })}
    </div>
  );
}

export function StatusDot({ tone }: { tone: 'ok' | 'warning' | 'danger' | 'muted' }) {
  const toneCls =
    tone === 'ok'
      ? 'bg-ok'
      : tone === 'warning'
        ? 'bg-warning'
        : tone === 'danger'
          ? 'bg-danger'
          : 'bg-text-muted';
  return <span class={`inline-block h-[8px] w-[8px] shrink-0 rounded-pill ${toneCls}`} />;
}

export function StatusBadge({
  label,
  tone = 'muted',
  mono = false,
}: {
  label: string;
  tone?: 'ok' | 'warning' | 'danger' | 'muted';
  mono?: boolean;
}) {
  const toneCls =
    tone === 'ok'
      ? 'bg-ok-surface text-ok-text'
      : tone === 'warning'
        ? 'bg-warning-surface text-warning'
        : tone === 'danger'
          ? 'bg-danger-surface text-danger'
          : 'bg-surface-subtle text-text-muted';
  const fontCls = mono ? 'font-mono tabular-nums' : '';
  return (
    <span
      class={`inline-flex h-[22px] shrink-0 items-center rounded-pill px-2 text-caption leading-none font-medium whitespace-nowrap ${toneCls} ${fontCls}`}
    >
      {label}
    </span>
  );
}

export function ActionButton({
  label,
  variant = 'secondary',
  icon,
}: {
  label: string;
  variant?: 'secondary' | 'primary';
  icon?: string;
}) {
  const variantCls =
    variant === 'primary'
      ? 'border-transparent bg-accent text-accent-contrast font-medium'
      : 'border-border bg-surface-subtle text-text-secondary';
  return (
    <span
      class={`inline-flex h-[28px] shrink-0 items-center gap-1.5 rounded-control border px-3 text-meta leading-none whitespace-nowrap ${variantCls}`}
    >
      {icon ? <Icon name={icon} size={13} class="shrink-0" /> : null}
      <span>{label}</span>
    </span>
  );
}

export function SelectField({ value, widthClass = 'w-[220px]' }: { value: string; widthClass?: string }) {
  return (
    <span
      class={`inline-flex h-[30px] shrink-0 items-center justify-between gap-2 rounded-control border border-border bg-surface-subtle px-3 text-meta text-text ${widthClass}`}
    >
      <span class="truncate">{value}</span>
      <Icon name="chevron-down" size={14} class="shrink-0 text-text-muted" />
    </span>
  );
}

export function ChevronHint({ label }: { label?: string }) {
  return (
    <span class="inline-flex shrink-0 items-center gap-1 text-meta leading-none text-text-secondary whitespace-nowrap">
      {label ? <span>{label}</span> : null}
      <Icon name="chevron-right" size={14} class="shrink-0 text-text-muted" />
    </span>
  );
}

export default () => [
  <Frame name="switch-on" locale="zh-CN">
    <div class="bg-surface p-3">
      <Switch checked={true} />
    </div>
  </Frame>,
  <Frame name="switch-off" locale="zh-CN">
    <div class="bg-surface p-3">
      <Switch checked={false} />
    </div>
  </Frame>,
  <Frame name="segmented" locale="zh-CN">
    <div class="bg-surface p-3">
      <SegmentedControl
        options={[
          { id: 'full', label: '全效' },
          { id: 'focus', label: '专注' },
          { id: 'eco', label: '省电' },
        ]}
        activeId="full"
      />
    </div>
  </Frame>,
  <Frame name="actions-and-badges" locale="zh-CN">
    <div class="flex items-center gap-2 bg-surface p-3">
      <StatusDot tone="ok" />
      <StatusBadge label="5/5 通过" tone="ok" />
      <ActionButton label="检查更新" />
      <ActionButton label="同步上游" variant="primary" />
      <SelectField value="Gemini 3.8 Flash" widthClass="w-[180px]" />
    </div>
  </Frame>,
];
