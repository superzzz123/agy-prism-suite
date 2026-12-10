export interface ResolveWindowsCmdShimDeps {
  execPath?: string;
  existsSyncImpl?: (path: string) => boolean;
  readFileSyncImpl?: (path: string, encoding: BufferEncoding) => string;
}

export function getEnvValue(env: NodeJS.ProcessEnv | undefined, key: string, platform: NodeJS.Platform): string;
export function isExplicitCliPath(candidate: string, platform: NodeJS.Platform): boolean;
export function resolveExplicitCliCandidate(candidate: string, platform: NodeJS.Platform): string;
export function resolveWindowsCmdShim(
  cmdPath: string,
  deps?: ResolveWindowsCmdShimDeps
): { command: string; prefixArgs: string[] } | null;
export function buildWindowsRawCliPaths(env: NodeJS.ProcessEnv, home: string, execPath: string): string[];
export function buildPosixExtraCliPaths(
  env: NodeJS.ProcessEnv,
  home: string,
  execPath: string,
  platform: NodeJS.Platform
): string[];
