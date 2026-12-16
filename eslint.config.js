// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  globalIgnores([
    'dist/*',
    '.expo/*',
    'ios/*',
    'android/*',
    'src/game/solver/wordList.generated.ts',
    // Local profiling output (gitignored).
    'bench/profiles/*',
  ]),
  expoConfig,
  eslintPluginPrettierRecommended,
]);
