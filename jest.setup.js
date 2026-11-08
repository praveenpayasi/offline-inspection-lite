/* eslint-env jest */
// src/storage.ts imports AsyncStorage at module scope, and the real module throws
// ("NativeModule: AsyncStorage is null") as soon as it is required without a native
// host. Tests always inject their own KeyValueStore, but the import still has to
// resolve, so register the library's official Jest mock before any test file loads.
// Jest concatenates preset setupFiles with config setupFiles, so the jest-expo and
// react-native setup files still run.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
