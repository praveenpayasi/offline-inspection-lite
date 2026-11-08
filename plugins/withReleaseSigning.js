const { withAppBuildGradle } = require('@expo/config-plugins');

// Replaces the generated debug-signing fallback with an explicit release signing
// config. Provide the four properties in ~/.gradle/gradle.properties (or pass -P):
//   OIL_RELEASE_STORE_FILE, OIL_RELEASE_STORE_PASSWORD, OIL_RELEASE_KEY_ALIAS, OIL_RELEASE_KEY_PASSWORD
// Release tasks fail fast when they are missing; no debug key is ever used for release.
const SIGNING_BLOCK = `    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            // Public React Native debug-keystore credentials, used only by the debug build type.
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        release {
            if (findProperty('OIL_RELEASE_STORE_FILE')) {
                storeFile file(findProperty('OIL_RELEASE_STORE_FILE'))
                storePassword findProperty('OIL_RELEASE_STORE_PASSWORD')
                keyAlias findProperty('OIL_RELEASE_KEY_ALIAS')
                keyPassword findProperty('OIL_RELEASE_KEY_PASSWORD')
            }
        }
    }`;

const GUARD = `
gradle.taskGraph.whenReady { graph ->
    def releaseBuild = graph.allTasks.any { it.name in ['assembleRelease', 'bundleRelease', 'packageRelease'] }
    if (releaseBuild && !findProperty('OIL_RELEASE_STORE_FILE')) {
        throw new GradleException('Release signing is not configured. Set OIL_RELEASE_STORE_FILE, OIL_RELEASE_STORE_PASSWORD, OIL_RELEASE_KEY_ALIAS and OIL_RELEASE_KEY_PASSWORD (see docs/SETUP.md).')
    }
}
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes('OIL_RELEASE_STORE_FILE')) {
      contents = contents.replace(/    signingConfigs \{[\s\S]*?\n    \}\n/, SIGNING_BLOCK + '\n');
      const before = contents;
      contents = contents.replace(
        /(release \{\n)[^\n]*\n[^\n]*\n\s*signingConfig signingConfigs\.debug\n/,
        '$1            signingConfig signingConfigs.release\n'
      );
      if (contents === before) {
        throw new Error('withReleaseSigning: could not point buildTypes.release at signingConfigs.release');
      }
      contents += GUARD;
    }
    cfg.modResults.contents = contents;
    return cfg;
  });
};
