import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function buildLabel(version: string, status: string) {
  const oid = /^# branch\.oid ([a-f0-9]{40}(?:[a-f0-9]{24})?)$/m.exec(status)?.[1];
  const branch = /^# branch\.head (.+)$/m.exec(status)?.[1];
  const parts = [`v${version}`, `커밋 ${oid?.slice(0, 8) ?? '모름'}`];
  if (!oid || !branch || branch === '(unknown)') parts.push('출처 모름');
  else parts.push(branch === '(detached)' ? '분리된 HEAD' : `브랜치 ${branch}`);
  if (/^[12u?] /m.test(status)) parts.push('로컬 변경 있음');
  return parts.join(' · ');
}

export function readBuildLabel(root: string) {
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    version: string;
  };
  let status = '';
  try {
    // Explicit paths also accept linked worktrees and prevent a source archive
    // inside an unrelated checkout from borrowing the enclosing repository's HEAD.
    status = execFileSync(
      'git',
      [
        '--no-optional-locks',
        '--git-dir=.git',
        '--work-tree=.',
        'status',
        '--porcelain=v2',
        '--branch',
        '--no-ahead-behind',
        '--untracked-files=normal',
      ],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
  } catch {
    // Source packages can be built without Git or its metadata.
  }
  return buildLabel(version, status);
}
