import { createThemeStyles } from "@/hooks/use-theme";
import * as ImagePicker from "expo-image-picker";
import type { ReactNode } from "react";
import { Alert, Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import type { PickedImage } from "@/data/image";

type Props = {
  value: PickedImage | null;
  /** Label when no image is selected, e.g. "+ Add Venue Map" */
  text: string;
  /** Label when an image is selected. Defaults to "Edit" */
  changeText?: string;
  onChange: (image: PickedImage | null) => void;
  /** Width / height ratio as [width, height]. Defaults to [16, 9]. */
  aspect?: [number, number];
  /** Show the inline preview inside the field. Defaults to true. */
  showPreview?: boolean;
  allowsEditing?: boolean;
  children?: ReactNode;
};

export function ImagePickerField({
  value,
  onChange,
  text,
  changeText = "Edit",
  aspect = [16, 9],
  showPreview = true,
  allowsEditing = true,
  children,
}: Props) {
  const { styles } = useStyles();
  async function pick() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing,
      aspect,
      quality: 0.7,
      base64: true,
    });
    if (result.canceled) return;

    const asset = result.assets[0];
    if (!asset.base64) return;
    onChange({
      uri: asset.uri,
      base64: asset.base64,
      mimeType: asset.mimeType ?? "image/jpeg",
      width: asset.width,
      height: asset.height,
    });
  }

  function handlePress() {
    if (!value || Platform.OS === "web") {
      pick();
      return;
    }
    Alert.alert("Edit image", undefined, [
      { text: "Change image", onPress: pick },
      {
        text: "Remove image",
        style: "destructive",
        onPress: () => onChange(null),
      },
      { text: "Cancel", style: "cancel" },
    ]);
  }

  return (
    <View style={[styles.container, children ? styles.containerFill : null]}>
      {showPreview && value ? (
        <Image
          source={{ uri: value.uri }}
          style={[styles.preview, { aspectRatio: aspect[0] / aspect[1] }]}
        />
      ) : null}

      <Pressable
        onPress={handlePress}
        hitSlop={8}
        style={({ pressed }) => [
          children ? styles.pressableFill : null,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={value ? "Edit image" : text}
      >
        {children ?? (
          <Text style={styles.action}>{value ? changeText : text}</Text>
        )}
      </Pressable>
    </View>
  );
}


const useStyles = createThemeStyles((theme) => StyleSheet.create({
  container: { alignItems: "flex-end", gap: 8 },
  containerFill: { alignItems: "stretch", alignSelf: "stretch" },
  pressableFill: { width: "100%" },
  preview: { width: "100%", borderRadius: 8 },
  action: {
    fontSize: 16,
    fontWeight: "500",
    color: theme.accent,
  },
  pressed: { opacity: 0.6 },
}));
