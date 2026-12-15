const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

const source = readFileSync(require.resolve("../src/hooks/use-bottom-rubber-band.ts"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
});

function feed({ os = "android", reduced = false, hasItems = true, height = 1500 } = {}) {
  const impulses = [];
  const dependencies = {
    "react-native": { Platform: { OS: os } },
    "react-native-gesture-handler": { usePanGesture: (callbacks) => callbacks },
    "react-native-reanimated": {
      useReducedMotion: () => reduced,
      useSharedValue: (value) => ({ get: () => value, set: (next) => { value = next; } }),
      useAnimatedStyle: (style) => style,
      useAnimatedScrollHandler: (callbacks) => callbacks,
      cancelAnimation: () => {},
      withTiming: (target) => target,
      withSpring: (target) => target,
      withSequence: (peak, end) => { impulses.push(peak); return end; },
    },
  };
  const exports = {};
  new Function("exports", "require", outputText)(exports, (name) => dependencies[name]);
  const band = exports.useBottomRubberBand(hasItems);
  band.onLayout({ nativeEvent: { layout: { height: 500 } } });
  band.onContentSizeChange(320, height);
  const context = {};
  return {
    pan: band.pullGesture,
    impulses,
    offset: () => band.stretchStyle().transform[0].translateY,
    momentum: () => band.onScroll.onMomentumBegin({}, context),
    scroll: (y) => band.onScroll.onScroll({
      contentOffset: { y },
      contentSize: { height },
      layoutMeasurement: { height: 500 },
    }, context),
  };
}

test("only the extra drag past the bottom stretches the feed, then it settles", () => {
  const { pan, scroll, offset } = feed();
  pan.onBegin();
  scroll(990);
  pan.onUpdate({ changeY: -300 });
  assert.ok(offset() === 0);
  scroll(1000);
  pan.onUpdate({ changeY: -20 });
  const first = offset();
  assert.ok(first < 0 && first > -20);
  pan.onUpdate({ changeY: -400 });
  assert.ok(offset() < first && offset() > -52);
  scroll(985);
  assert.ok(offset() === 0);
  scroll(1000);
  pan.onUpdate({ changeY: -40 });
  pan.onFinalize();
  assert.ok(offset() === 0);
});

test("a flick hitting the bottom bounces once, using the speed before the clipped frame", () => {
  const { scroll, momentum, impulses } = feed();
  scroll(972);
  momentum();
  scroll(998);
  scroll(1000);
  scroll(1000);
  assert.deepEqual(impulses, [52]);
});

test("a short feed allows upward pulls and leaves downward refresh alone", () => {
  const { pan, offset } = feed({ height: 360 });
  assert.ok(pan.activeOffsetY < 0);
  pan.onUpdate({ changeY: 42 });
  assert.ok(offset() === 0);
  pan.onUpdate({ changeY: -30 });
  assert.ok(offset() < 0);
});

test("empty feeds, reduced motion and iOS skip the custom gesture", () => {
  assert.equal(feed({ hasItems: false }).pan.enabled, false);
  assert.equal(feed({ reduced: true }).pan.enabled, false);
  assert.equal(feed({ os: "ios" }).pan.enabled, false);
});
