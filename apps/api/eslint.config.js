import js from '@eslint/js'
import prettierConfig from 'eslint-config-prettier'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'src/generated', '.wrangler', 'worker-configuration.d.ts'] },
  {
    extends: [
      js.configs.recommended,
      ...tseslint.configs.strict,
      prettierConfig,
    ],
    files: ['**/*.ts'],
    languageOptions: { ecmaVersion: 2023, globals: globals.node },
  },
)
