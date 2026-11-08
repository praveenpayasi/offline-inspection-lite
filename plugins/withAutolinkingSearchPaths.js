const { withSettingsGradle } = require('expo/config-plugins');

// npm nests expo-asset, expo-constants, expo-file-system, expo-font and expo-keep-awake under
// node_modules/expo/node_modules. Gradle runs the autolinker from android/, so these paths are
// relative to android/. Pinning them also stops Gradle scanning unrelated parent node_modules.
const SEARCH_PATHS = '["../node_modules", "../node_modules/expo/node_modules"]';

module.exports = function withAutolinkingSearchPaths(config) {
  return withSettingsGradle(config, (cfg) => {
    const src = cfg.modResults.contents;
    if (!src.includes('useExpoModules(')) {
      throw new Error('withAutolinkingSearchPaths: useExpoModules() not found in settings.gradle');
    }
    cfg.modResults.contents = src.replace(
      /useExpoModules\([^)]*\)/,
      `useExpoModules(searchPaths: ${SEARCH_PATHS})`
    );
    return cfg;
  });
};
