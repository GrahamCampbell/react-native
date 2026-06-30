# Native Animated Mount Flash — repro

A runnable reproduction of the `useNativeDriver` mount flash fixed by
react-native#57391. This lives on the `native-animated-mount-flash-repro` branch
only — it is a review aid and is **not** meant to be merged.

## What it shows

A red 300×300 box whose `opacity` is a shared `Animated.Value` constructed at `1.0`
but driven by the native driver to `0.0` and held there. Because the value never gets
a JS listener, the JS side stays frozen at `1.0` while the live native value is `0.0`.
Pressing **Remount** unmounts the box and remounts it (fresh native tag) onto that
already mid-flight value — the "brand-new view bound to a mid-flight value" case.

- Without the connect-time seed: the box paints `opacity 1.0` for one frame (a red flash).
- With the fix: the box stays invisible.

A `useLayoutEffect` changes a real prop (`accessibilityLabel`) on the box right after
mount, which guarantees a Fabric `Update` for its tag — the only mutation the mounting
override rewrites (it leaves the initial `Insert` alone).

## Enable the C++ animated backend (required)

`cxxNativeAnimatedEnabled` is a native-only flag; it cannot be toggled from JS, so the
example self-gates and shows a hint until it is enabled. Turn it on locally — these edits
are for running the repro, don't commit them:

**iOS** — `packages/rn-tester/RNTester/AppDelegate.mm`, ~line 54:

```objc
// from:
self.reactNativeFactory = [[RCTReactNativeFactory alloc] initWithDelegate:self];
// to (Canary enables cxxNativeAnimatedEnabled):
self.reactNativeFactory = [[RCTReactNativeFactory alloc] initWithDelegate:self releaseLevel:Canary];
```

**Android** — `packages/rn-tester/android/app/src/main/java/com/facebook/react/uiapp/RNTesterApplication.kt`,
in `onCreate()` before `loadReactNative(this)`:

```kotlin
import com.facebook.react.internal.featureflags.ReactNativeFeatureFlags
import com.facebook.react.internal.featureflags.ReactNativeFeatureFlagsOverrides_RNOSS_Canary_Android

ReactNativeFeatureFlags.override(ReactNativeFeatureFlagsOverrides_RNOSS_Canary_Android())
loadReactNative(this)
```

> Canary also flips other flags. To attribute the result to this change alone, override
> only `cxxNativeAnimatedEnabled()` with a custom provider instead.

## Run

Start Metro, then build rn-tester:

- iOS: `cd packages/rn-tester && bundle exec pod install`, then run the `RNTester` scheme.
- Android: from `packages/rn-tester`, `npx react-native run-android`.

Open **APIs → Native Animated Mount Flash → Mount flash**. If it shows the
"enable cxxNativeAnimatedEnabled" hint, the flag isn't on.

## See the flash (A/B)

The fix is C++ with no runtime toggle, so it's two builds with the flag on in both:

- **Build B (fix):** this branch tip.
- **Build A (control):** the commit before the seed —
  `git worktree add ../rn-base 5fd6a79fb26^`, copy this example + the flag edits in, rebuild.

Record the screen while pressing Remount ~60 times (or point a 240fps camera at it as
ground truth), extract frames, and check the box-center ROI:

- flash frame ⇔ mean red ≈ 255 (opacity ~1.0)
- correct frame ⇔ mean red ≈ 0 (opacity ~0.0)

Expect Build A to show bright frames and Build B none.

## Deterministic proof

The on-device flash is a thread race, so the load-bearing proof is the unit test
`getManagedPropsLiveOnConnectWhileValueMidFlight` in
`packages/react-native/ReactCommon/react/renderer/animated/tests/ManagedPropsMountingOverrideTests.cpp`
— managed props are empty at connect without the fix and live with it. This example is
the on-device illustration of that test.
