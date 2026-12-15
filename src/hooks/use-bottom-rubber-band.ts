import { Platform, type LayoutChangeEvent } from "react-native";
import { usePanGesture } from "react-native-gesture-handler";
import {
  cancelAnimation,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

const MAX_STRETCH = 52;
const RESISTANCE = 64;
const RETURN_SPRING = {
  damping: 22,
  stiffness: 240,
  mass: 0.75,
  overshootClamping: true,
};

export function useBottomRubberBand(hasItems: boolean) {
  const reduceMotion = useReducedMotion();
  const useCustomBounce = Platform.OS === "android" && !reduceMotion;
  const viewportHeight = useSharedValue(0);
  const contentHeight = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const pullDistance = useSharedValue(0);
  const momentum = useSharedValue(false);

  const pullGesture = usePanGesture({
    enabled: useCustomBounce && hasItems,
    cancelsJSResponder: false,
    activeOffsetY: -8,
    maxPointers: 1,
    onBegin: () => {
      momentum.set(false);
    },
    onUpdate: ({ changeY }) => {
      const viewport = viewportHeight.get();
      const content = contentHeight.get();
      if (viewport <= 0 || content <= 0 || scrollY.get() < content - viewport - 1) return;
      cancelAnimation(pullDistance);
      pullDistance.set(Math.max(0, Math.min(240, pullDistance.get() - changeY)));
    },
    onFinalize: () => {
      if (pullDistance.get() > 0) pullDistance.set(withSpring(0, RETURN_SPRING));
    },
  });
  const onScroll = useAnimatedScrollHandler<{ lastStep: number }>({
    onMomentumBegin: (_, context) => {
      context.lastStep = 0;
      momentum.set(true);
    },
    onMomentumEnd: () => { momentum.set(false); },
    onScroll: ({ contentOffset, contentSize, layoutMeasurement }, context) => {
      const previous = scrollY.get();
      const y = contentOffset.y;
      scrollY.set(y);
      const bottom = contentSize.height - layoutMeasurement.height;
      if (y < bottom - 1) {
        context.lastStep = y - previous;
        // A direction change should let the list settle even before release.
        if (previous >= bottom - 1 && pullDistance.get() > 0) {
          pullDistance.set(withSpring(0, RETURN_SPRING));
        }
        return;
      }
      // A flick can reach the edge after the pan has already finished.
      if (hasItems && momentum.get() && previous < bottom - 1 && y > previous) {
        momentum.set(false);
        // The final frame is clipped by the edge, so include the preceding step.
        const impulse = Math.min(60, Math.max(context.lastStep, y - previous) * 2);
        pullDistance.set(withSequence(
          withTiming(impulse, { duration: 75 }),
          withSpring(0, RETURN_SPRING),
        ));
      }
    },
  });
  const stretchStyle = useAnimatedStyle(() => {
    const pull = hasItems ? pullDistance.get() : 0;
    return { transform: [{ translateY: -MAX_STRETCH * pull / (pull + RESISTANCE) }] };
  });

  return {
    useCustomBounce,
    pullGesture,
    onScroll,
    stretchStyle,
    onLayout: ({ nativeEvent }: LayoutChangeEvent) => viewportHeight.set(nativeEvent.layout.height),
    onContentSizeChange: (_width: number, height: number) => contentHeight.set(height),
  };
}
