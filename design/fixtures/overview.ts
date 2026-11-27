export type ChartSeriesIndex = 1 | 2 | 3 | 4 | 5;

export interface QuotaWindowFixture {
  label: string;
  paceVerdict?: string;
  remainingPercent: number;
  usedPercent: number;
  elapsedPercent: number | null;
  resetText: string;
  rateText: string;
}

export interface QuotaPoolFixture {
  name: string;
  statusLabel: string;
  tone: 'ok' | 'warning' | 'danger';
  windows: readonly [QuotaWindowFixture, QuotaWindowFixture];
}

export interface OverviewModelRowFixture {
  key: string;
  label: string;
  series: ChartSeriesIndex;
  tokensLabel: string;
  requests: number;
  requestsLabel: string;
  costUsd: number;
  costLabel: string;
  tps: number;
  speedLabel: string;
  ttftLabel: string;
  cacheHitRate: number;
  cacheRateLabel: string;
  sharePercent: number;
  speedPercent: number;
}

export interface TrendBarBucketFixture {
  dateLabel: string;
  showTick: boolean;
  /** Heights in 0..100 scale of chart ceiling (400M) per series 1..5 */
  segments: readonly [number, number, number, number, number];
}

export interface OverviewRequestRowFixture {
  time: string;
  model: string;
  input: string;
  output: string;
  cacheHit: string;
  cost: string;
  ttft: string;
  duration: string;
  speed: string;
  ok: boolean;
}

export interface OverviewFixture {
  syncedAt: string;
  activeThemeLabel: string;
  emailMasked: string;
  planTier: string;
  sessionCoverage: string;
  activeRange: 'today' | '7d' | '30d' | 'all';
  pools: readonly [QuotaPoolFixture, QuotaPoolFixture];
  kpis: {
    tokens: string;
    tokensBreakdown: string;
    requests: string;
    failedCount: number;
    requestSplit: string;
    cost: string;
    cacheSaved: string;
    cacheHitRate: string;
    cacheHitPercent: number;
    speedValue: string;
    speedUnit: string;
    speedSub: string;
  };
  trendSummary: string;
  yAxisLabels: readonly string[];
  trendBuckets: readonly TrendBarBucketFixture[];
  models: readonly OverviewModelRowFixture[];
  heatmapMonths: readonly { weekIndex: number; label: string }[];
  heatmapWeeks: readonly (readonly (0 | 1 | 2 | 3 | 4)[])[];
  activitySummary: string;
  requestsCountLabel: string;
  modelsCountLabel: string;
  recentRequests: readonly OverviewRequestRowFixture[];
}

export const OVERVIEW_RANGE_OPTIONS = [
  { id: 'today', label: '今天' },
  { id: '7d', label: '近 7 天' },
  { id: '30d', label: '近 30 天' },
  { id: 'all', label: '全部' },
] as const;

export const OVERVIEW_CHART_METRICS = [
  { id: 'tokens', label: 'Token' },
  { id: 'cost', label: '费用' },
  { id: 'requests', label: '请求' },
  { id: 'speed', label: '速度' },
  { id: 'flow', label: '流量' },
] as const;

export const OVERVIEW_HEAT_METRICS = [
  { id: 'tokens', label: 'Token' },
  { id: 'requests', label: '请求' },
  { id: 'cost', label: '费用' },
] as const;

function build53WeekFixture(): (0 | 1 | 2 | 3 | 4)[][] {
  const weeks: (0 | 1 | 2 | 3 | 4)[][] = [];
  for (let w = 0; w < 53; w++) {
    const col: (0 | 1 | 2 | 3 | 4)[] = [];
    for (let d = 0; d < 7; d++) {
      if (w < 43) {
        const seed = (w * 13 + d * 7) % 19;
        col.push(seed === 0 ? 1 : 0);
      } else if (w < 49) {
        const v = (w * 5 + d * 3) % 5;
        col.push(v >= 3 ? 2 : v === 2 ? 1 : 0);
      } else {
        const raw = (w * 7 + d * 11) % 6;
        const lv = raw >= 4 ? 4 : raw === 3 ? 3 : raw === 2 ? 2 : raw === 1 ? 1 : 0;
        col.push(lv as 0 | 1 | 2 | 3 | 4);
      }
    }
    weeks.push(col);
  }
  return weeks;
}

export const OVERVIEW_DEFAULT: OverviewFixture = {
  syncedAt: '02:02',
  activeThemeLabel: '跟随系统',
  emailMasked: 'wh***@outlook.com',
  planTier: 'Google AI Ultra · Pro',
  sessionCoverage: '118 会话',
  activeRange: '30d',
  pools: [
    {
      name: 'Gemini Models',
      statusLabel: '充裕',
      tone: 'ok',
      windows: [
        {
          label: '7 天周窗口',
          paceVerdict: '节奏平稳',
          remainingPercent: 80,
          usedPercent: 20,
          elapsedPercent: 24,
          resetText: '5 天 21 时后重置',
          rateText: '~1.31%/h',
        },
        {
          label: '5 小时窗口',
          paceVerdict: '余量宽裕',
          remainingPercent: 90,
          usedPercent: 10,
          elapsedPercent: 36,
          resetText: '3 时 13 分后重置',
          rateText: '~6.55%/h',
        },
      ],
    },
    {
      name: 'Claude & GPT Models',
      statusLabel: '充裕',
      tone: 'ok',
      windows: [
        {
          label: '7 天周窗口',
          paceVerdict: '满额待用',
          remainingPercent: 100,
          usedPercent: 0,
          elapsedPercent: null,
          resetText: '未计重置',
          rateText: '采样累积中',
        },
        {
          label: '5 小时窗口',
          paceVerdict: '满额待用',
          remainingPercent: 100,
          usedPercent: 0,
          elapsedPercent: null,
          resetText: '未计重置',
          rateText: '采样累积中',
        },
      ],
    },
  ],
  kpis: {
    tokens: '1.76B',
    tokensBreakdown: '入 242M · 出 10.9M · 缓 1.51B',
    requests: '7.5K',
    failedCount: 12,
    requestSplit: '桌面 7.2K · CLI 312',
    cost: '$603.23',
    cacheSaved: '缓存节省 $1,684.15',
    cacheHitRate: '86.16%',
    cacheHitPercent: 86,
    speedValue: '141',
    speedUnit: 'tok/s',
    speedSub: '峰值 2,463 · 首字 13s',
  },
  trendSummary: '近 30 天合计 1.76B · 峰值 11/25',
  yAxisLabels: ['400M', '300M', '200M', '100M', '0'],
  trendBuckets: [
    { dateLabel: '10/29', showTick: true, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '10/30', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '10/31', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/1', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/2', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/3', showTick: true, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/4', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/5', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/6', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/7', showTick: false, segments: [2, 0, 0, 0, 0] },
    { dateLabel: '11/8', showTick: true, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/9', showTick: false, segments: [8, 3, 0, 0, 0] },
    { dateLabel: '11/10', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/11', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/12', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/13', showTick: true, segments: [3, 0, 0, 0, 0] },
    { dateLabel: '11/14', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/15', showTick: false, segments: [6, 2, 0, 0, 0] },
    { dateLabel: '11/16', showTick: false, segments: [2, 1, 0, 0, 0] },
    { dateLabel: '11/17', showTick: false, segments: [0, 0, 0, 0, 0] },
    { dateLabel: '11/18', showTick: true, segments: [31, 24, 18, 12, 7] },
    { dateLabel: '11/19', showTick: false, segments: [18, 12, 8, 5, 0] },
    { dateLabel: '11/20', showTick: false, segments: [6, 5, 4, 0, 0] },
    { dateLabel: '11/21', showTick: false, segments: [5, 4, 2, 0, 0] },
    { dateLabel: '11/22', showTick: false, segments: [11, 8, 2, 0, 0] },
    { dateLabel: '11/23', showTick: true, segments: [24, 9, 4, 0, 0] },
    { dateLabel: '11/24', showTick: false, segments: [22, 11, 6, 4, 0] },
    { dateLabel: '11/25', showTick: false, segments: [46, 26, 15, 7, 5] },
    { dateLabel: '11/26', showTick: false, segments: [26, 12, 9, 3, 0] },
    { dateLabel: '11/27', showTick: true, segments: [6, 4, 0, 0, 0] },
  ],
  models: [
    {
      key: 'gemini-4-neon-xhigh',
      label: 'Gemini 4 Neon (XHigh)',
      series: 1,
      tokensLabel: '756M',
      requests: 2700,
      requestsLabel: '2.7K',
      costUsd: 179.3,
      costLabel: '$179.30',
      tps: 135,
      speedLabel: '135 tok/s',
      ttftLabel: '8.2s',
      cacheHitRate: 94.9,
      cacheRateLabel: '94.9%',
      sharePercent: 43,
      speedPercent: 72,
    },
    {
      key: 'gemini-4-neon-high',
      label: 'Gemini 4 Neon (High)',
      series: 2,
      tokensLabel: '317M',
      requests: 1100,
      requestsLabel: '1.1K',
      costUsd: 155.97,
      costLabel: '$155.97',
      tps: 143,
      speedLabel: '143 tok/s',
      ttftLabel: '16.0s',
      cacheHitRate: 63.1,
      cacheRateLabel: '63.1%',
      sharePercent: 18,
      speedPercent: 77,
    },
    {
      key: 'gemini-4-carbon-high',
      label: 'Gemini 4 Carbon (High)',
      series: 3,
      tokensLabel: '264M',
      requests: 846,
      requestsLabel: '846',
      costUsd: 54.67,
      costLabel: '$54.67',
      tps: 100,
      speedLabel: '100 tok/s',
      ttftLabel: '23.0s',
      cacheHitRate: 88.7,
      cacheRateLabel: '88.7%',
      sharePercent: 15,
      speedPercent: 54,
    },
    {
      key: 'gemini-4-hydrogen',
      label: 'Gemini 4 Hydrogen',
      series: 4,
      tokensLabel: '246M',
      requests: 1400,
      requestsLabel: '1.4K',
      costUsd: 92.4,
      costLabel: '$92.40',
      tps: 186,
      speedLabel: '186 tok/s',
      ttftLabel: '4.1s',
      cacheHitRate: 82.4,
      cacheRateLabel: '82.4%',
      sharePercent: 14,
      speedPercent: 100,
    },
    {
      key: 'claude-sonnet-4',
      label: 'Claude Sonnet 4',
      series: 5,
      tokensLabel: '177M',
      requests: 612,
      requestsLabel: '612',
      costUsd: 68.1,
      costLabel: '$68.10',
      tps: 92,
      speedLabel: '92 tok/s',
      ttftLabel: '3.6s',
      cacheHitRate: 96.2,
      cacheRateLabel: '96.2%',
      sharePercent: 10,
      speedPercent: 49,
    },
  ],
  heatmapMonths: [
    { weekIndex: 0, label: '12月' },
    { weekIndex: 4, label: '1月' },
    { weekIndex: 9, label: '2月' },
    { weekIndex: 13, label: '3月' },
    { weekIndex: 17, label: '4月' },
    { weekIndex: 22, label: '5月' },
    { weekIndex: 26, label: '6月' },
    { weekIndex: 30, label: '7月' },
    { weekIndex: 35, label: '8月' },
    { weekIndex: 39, label: '9月' },
    { weekIndex: 44, label: '10月' },
    { weekIndex: 48, label: '11月' },
  ],
  heatmapWeeks: build53WeekFixture(),
  activitySummary: '入 242M · 出 10.9M · 缓 1.51B',
  requestsCountLabel: '请求明细 · 7.5K',
  modelsCountLabel: '模型速度 · 5',
  recentRequests: [
    {
      time: '02:01:44',
      model: 'Gemini 4 Neon (XHigh)',
      input: '148.2K',
      output: '2.4K',
      cacheHit: '96.4%',
      cost: '$0.042',
      ttft: '6.1s',
      duration: '24.2s',
      speed: '138 tok/s',
      ok: true,
    },
    {
      time: '01:58:12',
      model: 'Gemini 4 Neon (High)',
      input: '92.6K',
      output: '1.8K',
      cacheHit: '89.1%',
      cost: '$0.031',
      ttft: '9.4s',
      duration: '21.8s',
      speed: '146 tok/s',
      ok: true,
    },
    {
      time: '01:53:09',
      model: 'Gemini 4 Hydrogen',
      input: '64.0K',
      output: '1.1K',
      cacheHit: '84.5%',
      cost: '$0.014',
      ttft: '3.2s',
      duration: '9.4s',
      speed: '192 tok/s',
      ok: true,
    },
    {
      time: '01:47:28',
      model: 'Gemini 4 Carbon (High)',
      input: '118.4K',
      output: '3.1K',
      cacheHit: '91.0%',
      cost: '$0.058',
      ttft: '18.5s',
      duration: '49.1s',
      speed: '102 tok/s',
      ok: true,
    },
    {
      time: '01:41:05',
      model: 'Claude Sonnet 4',
      input: '52.8K',
      output: '0.4K',
      cacheHit: '78.2%',
      cost: '$0.019',
      ttft: '4.0s',
      duration: '12.6s',
      speed: '88 tok/s',
      ok: false,
    },
  ],
};
