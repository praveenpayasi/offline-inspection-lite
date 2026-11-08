const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

// 1) Autolinking: npm ci nests expo-asset, expo-constants and others under node_modules/expo/node_modules,
// so iOS autolinking needs both search paths (same cause as the Android plugin).
// 2) Xcode 26's clang rejects fmt's consteval format-string checks (pod 'fmt' used by
// React Native 0.76). Build the fmt pod as C++17, where fmt disables consteval (the header ignores a -D override); harmless on older Xcode.
const MARKER = '# oil-fmt-consteval-fix';
const PATCH = `
    ${MARKER}
    installer.pods_project.targets.each do |target|
      next unless target.name == 'fmt'
      target.build_configurations.each do |bc|
        bc.build_settings['CLANG_CXX_LANGUAGE_STANDARD'] = 'c++17'
      end
    end
`;

module.exports = function withIosPodfileFixes(config) {
  return withDangerousMod(config, [
    'ios',
    (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      let contents = fs.readFileSync(file, 'utf8');
      if (!contents.includes(MARKER)) {
        contents = contents.replace(
          /^(\s*)use_expo_modules!\s*$/m,
          "$1use_expo_modules!(searchPaths: [File.expand_path('../node_modules', __dir__), File.expand_path('../node_modules/expo/node_modules', __dir__)])"
        );
        // Must run after react_native_post_install, which resets the C++ standard.
        contents = contents.replace(/(react_native_post_install\([\s\S]*?\n\s*\)\n)/, `$1${PATCH}`);
        fs.writeFileSync(file, contents);
      }
      return cfg;
    },
  ]);
};
