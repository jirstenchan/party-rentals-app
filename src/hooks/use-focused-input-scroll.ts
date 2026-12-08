import { useCallback, useRef, type ComponentRef } from "react";
import {
  Keyboard,
  Platform,
  TextInput,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
} from "react-native";

import { Spacing } from "@/constants/theme";

export function useFocusedInputScroll() {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const viewportHeight = useRef(0);
  const scrollOffset = useRef(0);

  const ref = useCallback((scroll: ComponentRef<typeof ScrollView> | null) => {
    scrollRef.current = scroll;
    viewportHeight.current = 0;
    scrollOffset.current = 0;
  }, []);

  const revealFocusedInput = useCallback(() => {
    if (Platform.OS === "web" || viewportHeight.current === 0) return;

    const scroll = scrollRef.current;
    const content = scroll?.getInnerViewRef();
    const input = TextInput.State.currentlyFocusedInput();
    if (!scroll || !content || !input) return;

    // Measuring relative to the content also checks that the input is in this form.
    input.measureLayout(content, (_x, y, _width, height) => {
      if (scrollRef.current !== scroll || TextInput.State.currentlyFocusedInput() !== input) return;

      const top = Math.max(0, y - Spacing.two);
      const bottom = y + height + Spacing.two - viewportHeight.current;
      const offset = scrollOffset.current;
      const target = Math.max(bottom, Math.min(offset, top));
      if (Math.abs(target - offset) >= 1) scroll.scrollTo({ y: target, animated: true });
    }, () => {});
  }, []);

  const onLayout = useCallback(({ nativeEvent }: LayoutChangeEvent) => {
    const previousHeight = viewportHeight.current;
    viewportHeight.current = nativeEvent.layout.height;
    if (viewportHeight.current < previousHeight) revealFocusedInput();
  }, [revealFocusedInput]);

  const onFocus = useCallback(() => {
    if (Keyboard.isVisible()) revealFocusedInput();
  }, [revealFocusedInput]);

  const onScroll = useCallback(({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffset.current = nativeEvent.contentOffset.y;
  }, []);

  return {
    scrollRef,
    scrollProps: { ref, onLayout, onFocus, onScroll, scrollEventThrottle: 16 },
  };
}
