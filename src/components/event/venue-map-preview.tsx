import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { Radius, Spacing } from "@/constants/theme";

const MAX_ZOOM = 4;

function clampZoom(value: number) {
  "worklet";
  return Math.min(MAX_ZOOM, Math.max(1, value));
}

function clampOffset(offset: number, frameSize: number, scale: number) {
  "worklet";
  const limit = (frameSize * (scale - 1)) / 2;
  return Math.min(limit, Math.max(-limit, offset));
}

type Props = { uri: string; aspectRatio: number; onClose: () => void };

export function VenueMapPreview({ uri, aspectRatio, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  const maxWidth = Math.max(1, Math.min(width - Spacing.three * 2, 760));
  const frameHeight = Math.min(height * 0.6, maxWidth / aspectRatio);
  const frameWidth = frameHeight * aspectRatio;

  const transform = useSharedValue({ scale: 1, x: 0, y: 0 });
  const pinching = useSharedValue(false);
  const pinchStart = useSharedValue({
    scale: 1,
    factor: 1,
    x: 0,
    y: 0,
    focalX: 0,
    focalY: 0,
  });

  const pinch = usePinchGesture({
    runOnJS: Platform.OS === "web",
    onActivate: ({ focalX, focalY, scale: factor }) => {
      "worklet";
      pinching.set(true);
      pinchStart.set({
        ...transform.get(),
        factor: factor > 0 ? factor : 1,
        focalX: focalX - frameWidth / 2,
        focalY: focalY - frameHeight / 2,
      });
    },
    onUpdate: ({ scale: factor }) => {
      "worklet";
      const start = pinchStart.get();
      const scale = clampZoom(start.scale * (factor / start.factor));
      const ratio = scale / start.scale;
      transform.set({
        scale,
        x: clampOffset(
          start.focalX - (start.focalX - start.x) * ratio,
          frameWidth,
          scale,
        ),
        y: clampOffset(
          start.focalY - (start.focalY - start.y) * ratio,
          frameHeight,
          scale,
        ),
      });
    },
    onDeactivate: () => {
      "worklet";
      pinching.set(false);
    },
  });
  const pan = usePanGesture({
    runOnJS: Platform.OS === "web",
    maxPointers: 1,
    activeCursor: "grabbing",
    onUpdate: ({ changeX, changeY, numberOfPointers }) => {
      "worklet";
      if (pinching.get() || numberOfPointers !== 1) return;
      const { scale, x, y } = transform.get();
      if (scale <= 1) return;
      transform.set({
        scale,
        x: clampOffset(x + changeX, frameWidth, scale),
        y: clampOffset(y + changeY, frameHeight, scale),
      });
    },
  });
  const gesture = useSimultaneousGestures(pinch, pan);
  const imageTransform = useAnimatedStyle(() => {
    const { scale, x, y } = transform.get();
    return {
      transform: [
        { translateX: clampOffset(x, frameWidth, scale) },
        { translateY: clampOffset(y, frameHeight, scale) },
        { scale },
      ],
    };
  });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={styles.fill}>
        <SafeAreaView
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          role="dialog"
          aria-label="Venue map preview"
          style={styles.backdrop}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close venue map preview"
          />
          <GestureDetector gesture={gesture} touchAction="none">
            <View
              collapsable={false}
              style={[styles.frame, { width: frameWidth, height: frameHeight }]}
            >
              <Animated.View style={[StyleSheet.absoluteFill, imageTransform]}>
                <Image
                  source={{ uri }}
                  style={styles.image}
                  resizeMode="contain"
                  accessibilityLabel="Venue floor plan"
                />
              </Animated.View>
            </View>
          </GestureDetector>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  frame: {
    overflow: "hidden",
    borderRadius: Radius.large,
  },
  image: { width: "100%", height: "100%" },
});
