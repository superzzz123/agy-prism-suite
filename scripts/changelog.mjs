#!/usr/bin/env node
// Agy Prism Suite CHANGELOG.md 校验、草稿生成、按版本提取与发版归档工具（纯 Node 22，零外部依赖）

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const defaultRootDir = resolve(__dirname, '..');

export const SEMVER_RE = /^v?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;

export function normalizeVersion(raw) {
  const m = SEMVER_RE.exec(String(raw || '').trim());
  return m ? m[1] : '';
}

/** 解析 CHANGELOG.md 中所有一级版本章节（## [Unreleased] 与 ## [X.Y.Z] - YYYY-MM-DD） */
export function parseChangelogSections(markdown) {
  const text = String(markdown || '').replace(/\r\n/g, '\n');
  const headingRe = /^##\s+\[?([^\]\n]+?)\]?(?:\s*[-–—]\s*(\d{4}-\d{2}-\d{2}))?\s*$/gm;
  const rawMatches = [];
  let m;
  while ((m = headingRe.exec(text)) !== null) {
    rawMatches.push({
      rawTitle: m[1].trim(),
      date: (m[2] || '').trim(),
      headingStart: m.index,
      bodyStart: headingRe.lastIndex
    });
  }
  return rawMatches.map((cur, idx) => {
    const end = idx + 1 < rawMatches.length ? rawMatches[idx + 1].headingStart : text.length;
    const rawBody = text.slice(cur.bodyStart, end);
    const cleanedBody = rawBody.replace(/<!--[\s\S]*?-->/g, '').trim();
    const isUnreleased = /^unreleased$/i.test(cur.rawTitle) || cur.rawTitle === '待发布';
    const bullets = cleanedBody
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^[-*+]\s+\S+/.test(l))
      .map((l) => l.replace(/^[-*+]\s+/, '').trim())
      .filter((l) => !/^(暂无|none|n\/a|待补充)$/i.test(l));
    return {
      version: isUnreleased ? 'Unreleased' : cur.rawTitle.replace(/^v/i, ''),
      date: cur.date,
      isUnreleased,
      headingStart: cur.headingStart,
      bodyStart: cur.bodyStart,
      sectionEnd: end,
      body: cleanedBody,
      bullets
    };
  });
}

/** 校验 CHANGELOG.md 格式并按需校验 [Unreleased] 非空 */
export function validateChangelog(markdown, { requireUnreleased = false } = {}) {
  const sections = parseChangelogSections(markdown);
  const errors = [];
  const unreleased = sections.find((s) => s.isUnreleased);
  if (!unreleased) {
    errors.push('缺少 `## [Unreleased]` 区块，请在 CHANGELOG.md 顶部补充待发布更新章节。');
  } else if (requireUnreleased && unreleased.bullets.length === 0) {
    errors.push('`## [Unreleased]` 中暂无任何更新条目（请先补充更新内容，或运行 `npm run changelog:draft` 自动生成草稿）。');
  }
  const seenVersions = new Set();
  for (const sec of sections) {
    if (sec.isUnreleased) continue;
    if (!SEMVER_RE.test(sec.version)) {
      errors.push(`版本号格式非法：${sec.version}`);
    }
    if (seenVersions.has(sec.version)) {
      errors.push(`发现重复版本章节：${sec.version}`);
    }
    seenVersions.add(sec.version);
  }
  return {
    ok: errors.length === 0,
    errors,
    unreleasedCount: unreleased ? unreleased.bullets.length : 0,
    versionCount: seenVersions.size,
    sections
  };
}

/** 提取指定版本（或 Unreleased）的更新说明正文 */
export function extractVersionNotes(markdown, version) {
  const sections = parseChangelogSections(markdown);
  const target = /^unreleased$/i.test(String(version || ''))
    ? 'Unreleased'
    : normalizeVersion(version);
  if (!target) return '';
  const hit = sections.find((s) => (target === 'Unreleased' ? s.isUnreleased : s.version === target));
  return hit ? hit.body : '';
}

/** 将 ## [Unreleased] 归档为 ## [X.Y.Z] - YYYY-MM-DD，并在顶部重置空的 ## [Unreleased] */
export function archiveUnreleasedSection(markdown, version, dateStr = new Date().toISOString().slice(0, 10)) {
  const normVer = normalizeVersion(version);
  if (!normVer) {
    throw new Error(`无效的目标版本号：${version}`);
  }
  const text = String(markdown || '').replace(/\r\n/g, '\n');
  const check = validateChangelog(text, { requireUnreleased: true });
  if (!check.ok) {
    throw new Error(check.errors.join('\n'));
  }
  if (check.sections.some((s) => !s.isUnreleased && s.version === normVer)) {
    throw new Error(`CHANGELOG.md 中已存在版本 ${normVer}，拒绝重复归档。`);
  }
  const unreleased = check.sections.find((s) => s.isUnreleased);
  const before = text.slice(0, unreleased.headingStart);
  const after = text.slice(unreleased.sectionEnd).replace(/^\n+/, '');
  const archivedBlock = [
    '## [Unreleased]',
    '',
    '<!-- 提交新功能、优化或修复时，请在下方对应分类补充更新条目 -->',
    '',
    `## [${normVer}] - ${dateStr}`,
    '',
    unreleased.body
  ].join('\n');

  const next = after ? `${before}${archivedBlock}\n\n${after}` : `${before}${archivedBlock}\n`;
  return {
    markdown: next.endsWith('\n') ? next : `${next}\n`,
    releaseNotes: unreleased.body
  };
}

function classifyCommitSubject(subject) {
  const s = subject.trim();
  if (/^(fix|bugfix|hotfix)(\(.+\))?:/i.test(s) || /^(修复|解决|修正)/.test(s)) return '修复';
  if (/^(feat|feature)(\(.+\))?:/i.test(s) || /^(新增|支持|增加|推出|落地|实现|升级)/.test(s)) return '新增';
  return '优化';
}

function cleanCommitSubject(subject) {
  return subject
    .trim()
    .replace(/^(feat|feature|fix|bugfix|hotfix|perf|refactor|docs|chore|style|test|build|ci)(\([^)]+\))?:\s*/i, '')
    .trim();
}

/** 从最近 git 提交生成分类后的中文更新草稿 */
export function generateChangelogDraftFromGit(rootDir = defaultRootDir, { sinceTag = '', limit = 30 } = {}) {
  let rangeArg = '';
  if (sinceTag) {
    const cleanTag = String(sinceTag).trim();
    if (!/^[A-Za-z0-9._/~^@{}]+$/.test(cleanTag) || cleanTag.startsWith('-')) {
      throw new Error(`非法的 sinceTag 参数：${sinceTag}`);
    }
    rangeArg = `${cleanTag}..HEAD`;
  } else {
    try {
      const latestTag = execFileSync('git', ['describe', '--tags', '--abbrev=0'], {
        cwd: rootDir,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore']
      }).trim();
      if (latestTag) rangeArg = `${latestTag}..HEAD`;
    } catch {
      rangeArg = '';
    }
  }

  const gitArgs = ['log', `--max-count=${Math.max(1, Math.min(100, limit))}`, '--no-merges', '--pretty=format:%h\t%s'];
  if (rangeArg) gitArgs.splice(1, 0, rangeArg);

  const stdout = execFileSync('git', gitArgs, {
    cwd: rootDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim();

  const groups = { 新增: [], 优化: [], 修复: [] };
  const lines = stdout ? stdout.split(/\r?\n/) : [];
  for (const line of lines) {
    const [hash, rawSubject] = line.split('\t');
    if (!rawSubject) continue;
    if (/^chore\(release\)|^release\s+v?\d+\.\d+\.\d+/i.test(rawSubject.trim())) continue;
    const cleaned = cleanCommitSubject(rawSubject);
    if (!cleaned) continue;
    const bucket = classifyCommitSubject(rawSubject);
    groups[bucket].push(`- ${cleaned}（\`${hash}\`）`);
  }

  const sections = [];
  for (const key of ['新增', '优化', '修复']) {
    if (groups[key].length > 0) {
      sections.push(`### ${key}\n${groups[key].join('\n')}`);
    }
  }
  return {
    range: rangeArg || `最近 ${lines.length} 条提交`,
    commitCount: lines.length,
    markdown: sections.join('\n\n')
  };
}

function atomicWrite(filePath, content) {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    writeFileSync(tmp, content, 'utf8');
    renameSync(tmp, filePath);
  } catch (err) {
    try { unlinkSync(tmp); } catch { /* 忽略临时文件清理异常 */ }
    throw err;
  }
}

function runCli() {
  const args = process.argv.slice(2);
  let rootDir = defaultRootDir;
  let mode = 'check';
  let requireUnreleased = false;
  let targetVersion = '';
  let writeDraft = false;
  let outFile = '';

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--check') mode = 'check';
    else if (a === '--require-unreleased') requireUnreleased = true;
    else if (a === '--draft') mode = 'draft';
    else if (a === '--write') writeDraft = true;
    else if (a === '--extract' && args[i + 1]) {
      mode = 'extract';
      targetVersion = args[++i];
    } else if (a === '--archive' && args[i + 1]) {
      mode = 'archive';
      targetVersion = args[++i];
    } else if (a === '--out' && args[i + 1]) {
      outFile = resolve(args[++i]);
    } else if (a === '--root-dir' && args[i + 1]) {
      rootDir = resolve(args[++i]);
    }
  }

  const changelogPath = join(rootDir, 'CHANGELOG.md');

  if (mode === 'check') {
    if (!existsSync(changelogPath)) {
      console.error(`[changelog] 未找到 ${changelogPath}`);
      process.exit(1);
    }
    const md = readFileSync(changelogPath, 'utf8');
    const res = validateChangelog(md, { requireUnreleased });
    if (!res.ok) {
      for (const e of res.errors) console.error(`[changelog] ${e}`);
      process.exit(1);
    }
    console.log(`[changelog] 校验通过：已记录 ${res.versionCount} 个正式版本，待发布（Unreleased）共 ${res.unreleasedCount} 条更新。`);
    return;
  }

  if (mode === 'extract') {
    if (!existsSync(changelogPath)) {
      console.error(`[changelog] 未找到 ${changelogPath}`);
      process.exit(1);
    }
    const md = readFileSync(changelogPath, 'utf8');
    const body = extractVersionNotes(md, targetVersion);
    if (!body) {
      console.error(`[changelog] 未找到版本 ${targetVersion} 的更新说明。`);
      process.exit(1);
    }
    if (outFile) {
      atomicWrite(outFile, `${body}\n`);
      console.log(`[changelog] 已提取 ${targetVersion} 更新说明至 ${outFile}`);
    } else {
      process.stdout.write(`${body}\n`);
    }
    return;
  }

  if (mode === 'archive') {
    if (!existsSync(changelogPath)) {
      console.error(`[changelog] 未找到 ${changelogPath}`);
      process.exit(1);
    }
    const md = readFileSync(changelogPath, 'utf8');
    const archived = archiveUnreleasedSection(md, targetVersion);
    atomicWrite(changelogPath, archived.markdown);
    console.log(`[changelog] 已将 [Unreleased] 归档为 [${normalizeVersion(targetVersion)}]`);
    return;
  }

  if (mode === 'draft') {
    const draft = generateChangelogDraftFromGit(rootDir);
    if (!draft.markdown) {
      console.log('[changelog] 未扫描到可用于生成草稿的新提交。');
      return;
    }
    if (writeDraft && existsSync(changelogPath)) {
      const md = readFileSync(changelogPath, 'utf8').replace(/\r\n/g, '\n');
      const sections = parseChangelogSections(md);
      const unreleased = sections.find((s) => s.isUnreleased);
      if (unreleased) {
        const before = md.slice(0, unreleased.bodyStart);
        const after = md.slice(unreleased.sectionEnd);
        const mergedBody = unreleased.body ? `${unreleased.body}\n\n${draft.markdown}` : draft.markdown;
        atomicWrite(changelogPath, `${before}\n\n${mergedBody}\n\n${after.replace(/^\n+/, '')}`);
        console.log(`[changelog] 已将 ${draft.commitCount} 条提交草稿追加到 CHANGELOG.md 的 [Unreleased] 区块。`);
        return;
      }
    }
    console.log(`# 基于 ${draft.range} 自动生成的更新内容草稿（请精简润色后填入 CHANGELOG.md 的 ## [Unreleased]）\n`);
    console.log(draft.markdown);
  }
}

function isExecutedDirectly() {
  if (!process.argv[1]) return false;
  try {
    return resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  try {
    runCli();
  } catch (err) {
    console.error(`[changelog] 失败：${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
