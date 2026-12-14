import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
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

import { BrandColors, Radius, Spacing } from "@/constants/theme";

function clampOffset(offset: number, imageSize: number, viewportSize: number, scale: number) {
  "worklet";
  const limit = Math.max(0, (imageSize * scale - viewportSize) / 2);
  return Math.min(limit, Math.max(-limit, offset));
}

type Props = {
  uri: string;
  aspectRatio: number;
  dialogLabel: string;
  imageLabel: string;
  closeLabel: string;
  onClose: () => void;
};

export function ImageZoomPreview({ uri, aspectRatio, dialogLabel, imageLabel, closeLabel, onClose }: Props) {
  const window = useWindowDimensions();
  const [viewport, setViewport] = useState<{ width: number; height: number } | null>(null);
  const { width, height } = viewport ?? window;
  const maxWidth = Math.max(1, Math.min(width - Spacing.three * 2, 760));
  const imageHeight = Math.max(1, Math.min(height * 0.78, maxWidth / aspectRatio));
  const imageWidth = imageHeight * aspectRatio;
  const screenFillScale = Math.max(width / imageWidth, height / imageHeight);
  const maxZoom = Math.max(4, Math.min(8, screenFillScale * 1.25));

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
      const { scale, x, y } = transform.get();
      pinchStart.set({
        scale,
        x: clampOffset(x, imageWidth, width, scale),
        y: clampOffset(y, imageHeight, height, scale),
        factor: factor > 0 ? factor : 1,
        focalX: focalX - width / 2,
        focalY: focalY - height / 2,
      });
    },
    onUpdate: ({ focalX, focalY, scale: factor }) => {
      "worklet";
      const start = pinchStart.get();
      const scale = Math.min(maxZoom, Math.max(1, start.scale * factor / start.factor));
      const ratio = scale / start.scale;
      transform.set({
        scale,
        x: clampOffset(
          focalX - width / 2 - (start.focalX - start.x) * ratio,
          imageWidth,
          width,
          scale,
        ),
        y: clampOffset(
          focalY - height / 2 - (start.focalY - start.y) * ratio,
          imageHeight,
          height,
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
        x: clampOffset(clampOffset(x, imageWidth, width, scale) + changeX, imageWidth, width, scale),
        y: clampOffset(clampOffset(y, imageHeight, height, scale) + changeY, imageHeight, height, scale),
      });
    },
  });
  const gesture = useSimultaneousGestures(pinch, pan);
  const imageTransform = useAnimatedStyle(() => {
    const { scale, x, y } = transform.get();
    return {
      transform: [
        { translateX: clampOffset(x, imageWidth, width, scale) },
        { translateY: clampOffset(y, imageHeight, height, scale) },
        { scale },
      ],
    };
  });

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.fill}>
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          role="dialog"
          aria-label={dialogLabel}
          style={styles.viewer}
        >
          <GestureDetector gesture={gesture} touchAction="none">
            <View
              collapsable={false}
              onLayout={({ nativeEvent: { layout } }) =>
                setViewport({ width: layout.width, height: layout.height })
              }
              style={styles.viewport}
            >
              <Pressable
                style={StyleSheet.absoluteFill}
                onPress={onClose}
                accessible={false}
                focusable={false}
              />
              <Animated.View style={[{ width: imageWidth, height: imageHeight }, imageTransform]}>
                <Image
                  source={{ uri }}
                  style={styles.image}
                  resizeMode="contain"
                  accessibilityLabel={imageLabel}
                />
              </Animated.View>
            </View>
          </GestureDetector>
          <SafeAreaView
            edges={["top", "left", "right"]}
            pointerEvents="box-none"
            style={styles.controls}
          >
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              style={styles.close}
            >
              <Ionicons name="close" size={24} color={BrandColors.white} />
            </Pressable>
          </SafeAreaView>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  viewer: { flex: 1, backgroundColor: "rgba(0,0,0,0.93)" },
  viewport: {
    flex: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  image: { width: "100%", height: "100%" },
  controls: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "flex-end" },
  close: {
    width: 44,
    height: 44,
    marginTop: Spacing.two,
    marginEnd: Spacing.three,
    borderRadius: Radius.full,
    backgroundColor: "rgba(0,0,0,0.74)",
    alignItems: "center",
    justifyContent: "center",
  },
});
