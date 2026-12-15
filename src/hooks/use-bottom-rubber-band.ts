import { Platform, type LayoutChangeEvent } from "react-native";
import { useNativeGesture, usePanGesture } from "react-native-gesture-handler";
import {
  cancelAnimation,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

const MAX_STRETCH = 52;
const RESISTANCE = 64;

export function useBottomRubberBand(hasItems: boolean) {
  const reduceMotion = useReducedMotion();
  const useCustomBounce = Platform.OS === "android" && !reduceMotion;
  const viewportHeight = useSharedValue(0);
  const contentHeight = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const pullDistance = useSharedValue(0);
  const previousTranslation = useSharedValue(0);

  const scrollGesture = useNativeGesture({});
  const pullGesture = usePanGesture({
    enabled: useCustomBounce && hasItems,
    simultaneousWith: scrollGesture,
    cancelsJSResponder: false,
    activeOffsetY: [-8, 8],
    onBegin: () => {
      cancelAnimation(pullDistance);
      previousTranslation.set(0);
    },
    onUpdate: ({ translationY }) => {
      const delta = previousTranslation.get() - translationY;
      previousTranslation.set(translationY);
      const viewport = viewportHeight.get();
      const bottom = Math.max(0, contentHeight.get() - viewport);
      if (viewport <= 0 || scrollY.get() < bottom - 1) {
        pullDistance.set(0);
        return;
      }
      pullDistance.set(Math.max(0, Math.min(240, pullDistance.get() + delta)));
    },
    onFinalize: () => {
      pullDistance.set(withSpring(0, {
        damping: 22,
        stiffness: 240,
        mass: 0.75,
        overshootClamping: true,
      }));
    },
  });
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => {
    scrollY.set(contentOffset.y);
  });
  const stretchStyle = useAnimatedStyle(() => {
    const pull = hasItems ? pullDistance.get() : 0;
    return { transform: [{ translateY: -MAX_STRETCH * pull / (pull + RESISTANCE) }] };
  });

  return {
    useCustomBounce,
    pullGesture,
    scrollGesture,
    onScroll,
    stretchStyle,
    onLayout: ({ nativeEvent }: LayoutChangeEvent) => viewportHeight.set(nativeEvent.layout.height),
    onContentSizeChange: (_width: number, height: number) => contentHeight.set(height),
  };
}
