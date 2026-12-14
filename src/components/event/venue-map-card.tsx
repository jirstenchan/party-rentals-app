import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ImageZoomPreview } from "@/components/image-zoom-preview";
import { ThemedText } from "@/components/themed-text";
import { BrandColors, Colors, Radius, Spacing } from "@/constants/theme";
import { createThemeStyles } from "@/hooks/use-theme";

type Props = {
  uri: string;
  eventName: string;
};

export function VenueMapCard({ uri, eventName }: Props) {
  const { styles, theme } = useStyles();
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  if (failed) {
    return (
      <View style={[styles.frame, styles.error]}>
        <ThemedText type="small" themeColor="textSecondary">
          The venue map could not be loaded.
        </ThemedText>
      </View>
    );
  }

  return (
    <>
      <Pressable
        onPress={() => setPreviewOpen(true)}
        disabled={aspectRatio === null}
        accessibilityRole="button"
        accessibilityLabel={`Zoom ${eventName} venue map`}
        style={({ pressed }) => [styles.frame, pressed && styles.pressed]}
      >
        <Image
          source={{ uri }}
          style={[styles.image, { aspectRatio: aspectRatio ?? 3 / 2 }]}
          contentFit="contain"
          onLoad={({ source: { width, height } }) => {
            if (width > 0 && height > 0) setAspectRatio(width / height);
          }}
          onError={() => setFailed(true)}
        />
        {aspectRatio !== null && (
          <View pointerEvents="none" style={styles.expand}>
            <Ionicons name="expand-outline" size={18} color={theme.accent} />
          </View>
        )}
      </Pressable>
      {previewOpen && aspectRatio !== null && (
        <ImageZoomPreview
          dialogLabel="Venue map preview"
          imageLabel="Venue floor plan"
          closeLabel="Close venue map preview"
          uri={uri}
          aspectRatio={aspectRatio}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </>
  );
}

const useStyles = createThemeStyles((theme) =>
  StyleSheet.create({
    frame: {
      borderWidth: 1,
      borderColor: BrandColors.purple,
      borderRadius: Radius.medium,
      overflow: "hidden",
      backgroundColor: theme === Colors.dark ? "#232023" : theme.backgroundElement,
    },
    image: { width: "100%" },
    error: { minHeight: 96, padding: Spacing.three, justifyContent: "center", alignItems: "center" },
    expand: {
      position: "absolute",
      right: Spacing.two,
      top: Spacing.two,
      padding: Spacing.two,
      borderRadius: Radius.small,
      backgroundColor: theme.background,
    },
    pressed: { opacity: 0.85 },
  }),
);
