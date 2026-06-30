/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 * @format
 */

import type {RNTesterModuleExample} from '../../types/RNTesterTypes';

import * as React from 'react';
import {
  Animated,
  Button,
  StyleSheet,
  Text,
  View,
  useAnimatedValue,
} from 'react-native';

// Re-renders every frame so the recording is self-labeling and native
// animation traffic stays dense (which widens the mount race). Kept separate
// from the box so the box subtree does not re-render each frame.
function FrameCounter(): React.Node {
  const [frame, setFrame] = React.useState<number>(0);
  React.useEffect(() => {
    let raf: AnimationFrameID = requestAnimationFrame(function tick() {
      setFrame(f => f + 1);
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <Text testID="frame-counter" style={styles.counter}>
      frame {frame} — the box must stay invisible (opacity is driven to 0)
    </Text>
  );
}

function MountFlashExample(): React.Node {
  // Constructed at 1.0 (bright) and never given a JS listener, so the JS value
  // stays frozen at 1.0 while the native driver holds the real value at 0.0.
  const opacity = useAnimatedValue(1);
  const [mounted, setMounted] = React.useState<boolean>(true);
  const [gen, setGen] = React.useState<number>(0);
  const [nudge, setNudge] = React.useState<number>(0);

  // Drive the shared native value to 0 and keep it pinned there.
  React.useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.delay(500),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 1,
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  // After each (re)mount, change a real prop on the box so Fabric emits a
  // governed Update for its tag — the only mutation the mounting override
  // rewrites (it leaves the initial Insert alone).
  React.useLayoutEffect(() => {
    if (mounted) {
      setNudge(n => n + 1);
    }
  }, [mounted, gen]);

  // Unmount the box, then remount it with a fresh tag onto the already
  // mid-flight value — the brand-new-view-mid-animation case.
  const remount = React.useCallback(() => {
    setMounted(false);
    requestAnimationFrame(() => {
      setGen(g => g + 1);
      setMounted(true);
    });
  }, []);

  return (
    <View style={styles.stage}>
      <FrameCounter />
      <Text style={styles.help}>
        Press Remount. On a build without the connect-time seed the red box
        flashes opacity 1 for a single frame; with the fix it stays invisible.
      </Text>
      <Button testID="flash-button" title="Remount" onPress={remount} />
      {mounted ? (
        <Animated.View
          key={gen}
          testID="flash-box"
          accessibilityLabel={'remount-' + nudge}
          style={[styles.box, {opacity}]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counter: {
    position: 'absolute',
    top: 8,
    left: 8,
    color: '#00ff00',
  },
  help: {
    color: '#ffffff',
    textAlign: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
  },
  box: {
    width: 300,
    height: 300,
    marginTop: 16,
    backgroundColor: '#ff0000',
  },
});

export default {
  title: 'Native Animated Mount Flash',
  name: 'mountFlash',
  description:
    'Remounts a view bound to a mid-flight native opacity value. Without the connect-time seed the box paints opacity 1 for one frame; with the fix it stays invisible.',
  render: (): React.Node => <MountFlashExample />,
} as RNTesterModuleExample;
