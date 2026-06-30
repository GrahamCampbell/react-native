/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 * @format
 */

import type {RNTesterModule} from '../../types/RNTesterTypes';

import MountFlashExample from './MountFlashExample';
import * as ReactNativeFeatureFlags from 'react-native/src/private/featureflags/ReactNativeFeatureFlags';

// The mount flash only exists under the C++ native animated backend, which is
// a native-only flag (it cannot be toggled from JS). Build with it enabled —
// see this folder's README.
const canUse = ReactNativeFeatureFlags.cxxNativeAnimatedEnabled();

export default {
  framework: 'React',
  title: 'Native Animated Mount Flash',
  category: 'UI',
  description: `Repro for the useNativeDriver mount flash under the C++ animated backend. ${
    canUse ? '' : 'Enable cxxNativeAnimatedEnabled (Canary) to see this example.'
  }`,
  showIndividualExamples: true,
  examples: canUse ? [MountFlashExample] : [],
} as RNTesterModule;
