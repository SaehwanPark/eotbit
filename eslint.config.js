import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

function restrictLayers(layers) {
  return [
    'error',
    {
      patterns: [
        {
          regex: '(^|/)@?(' + layers + ')(/|$)',
          message: '게임 규칙과 시뮬레이션은 상위 계층이나 렌더러를 참조할 수 없습니다.',
        },
      ],
    },
  ];
}

export default defineConfig(
  globalIgnores(['dist/', 'coverage/', '.playtest/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': restrictLayers('three|postprocessing|shell|simulation|sim|app'),
    },
  },
  {
    files: ['src/simulation/**/*.ts'],
    rules: {
      'no-restricted-imports': restrictLayers('three|postprocessing|shell|app'),
    },
  },
);
