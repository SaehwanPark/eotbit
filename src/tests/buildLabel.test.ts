import { expect, it } from 'vitest';
import { buildLabel } from '../../tools/buildLabel';

const commit = '# branch.oid 1234567890abcdef1234567890abcdef12345678\n';
const label = (head: string, changes = '') =>
  buildLabel('1.2.3', commit + `# branch.head ${head}\n` + changes);

it('빌드한 브랜치와 분리된 HEAD를 구분하고 미커밋 변경을 알린다', () => {
  expect(label('main', '# branch.ab +1 -0\n')).toBe('v1.2.3 · 커밋 12345678 · 브랜치 main');
  expect(label('fix/첫화면', '? new.ts\n')).toBe(
    'v1.2.3 · 커밋 12345678 · 브랜치 fix/첫화면 · 로컬 변경 있음',
  );
  expect(label('(detached)', '1 .M N... file\n')).toBe(
    'v1.2.3 · 커밋 12345678 · 분리된 HEAD · 로컬 변경 있음',
  );
});

it('Git이나 첫 커밋이 없어도 버전을 보이고 출처를 추정하지 않는다', () => {
  const unknown = 'v1.2.3 · 커밋 모름 · 출처 모름';
  expect(buildLabel('1.2.3', '')).toBe(unknown);
  expect(buildLabel('1.2.3', '# branch.oid (initial)\n# branch.head main\n')).toBe(unknown);
});
