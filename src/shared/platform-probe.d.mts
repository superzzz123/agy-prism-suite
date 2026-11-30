import type { PlatformRuntimeKind } from './types.js';

export interface BasePlatformProbeEnv {
  platform?: NodeJS.Platform;
  arch?: string;
  env?: NodeJS.ProcessEnv;
  homeDir?: string;
  procVersion?: string;
  resolvConf?: string;
  wslConfig?: string;
  appDataDir?: string;
  cliDir?: string;
  nodeVersion?: string;
  sqliteAvailable?: boolean;
  locale?: string;
  existsSync?: (path: string) => boolean;
  readdirSync?: (path: string) => Array<string | { name: string; isDirectory(): boolean }>;
  readFileSync?: (path: string, encoding: 'utf8') => string;
}

export interface BasePlatformRuntime {
  runtimeKind: PlatformRuntimeKind;
  platform: NodeJS.Platform;
  isWsl2: boolean;
  isRemoteSsh: boolean;
  wslDistro?: string;
  wslNetworkMode?: 'mirrored' | 'nat';
  _getWinUsers?: () => string[];
}

export function readProbeText(path: string, probe?: BasePlatformProbeEnv): string;
export function probePathExists(path: string, probe?: BasePlatformProbeEnv): boolean;
export function isSafePathSegment(value: string): boolean;
export function listWindowsUsers(probe?: BasePlatformProbeEnv): string[];
export function isWslEnv(platform: NodeJS.Platform, env: NodeJS.ProcessEnv, procVersion: string): boolean;
export function isSafeCdpHost(rawHost: string): boolean;
export function extractWslHostGatewayIp(resolvConfContent: string): string | null;
export function parseCdpPort(value: string): number | null;
export function redactDiagnosticPath(path: string, home: string): string;
export function detectBasePlatformRuntime(probe?: BasePlatformProbeEnv): BasePlatformRuntime;
export function resolveCdpHostCandidatesFromRuntime(runtime: BasePlatformRuntime, probe?: BasePlatformProbeEnv): string[];
export function resolveDevToolsPortFilesFromRuntime(runtime: BasePlatformRuntime, probe?: BasePlatformProbeEnv): string[];
export function discoverDevToolsPortFromRuntime(
  runtime: BasePlatformRuntime,
  probe?: BasePlatformProbeEnv
): { port: number | null; portFile: string | null; candidates: string[] };
