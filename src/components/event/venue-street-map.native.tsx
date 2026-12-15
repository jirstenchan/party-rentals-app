import { Ionicons } from "@expo/vector-icons";
import { Camera, Map, ViewAnnotation } from "@maplibre/maplibre-react-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import type { VenueStreetMapProps } from "./venue-street-map";
import { ThemedText } from "@/components/themed-text";
import { BrandColors, Radius } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { parseVenuePin } from "@/lib/venue-pin";

const mapStyle = "https://tiles.openfreemap.org/styles/liberty";
const philippinesCenter: [number, number] = [122, 12];

export function VenueStreetMap({ pin, label, onPick, onOpen }: VenueStreetMapProps) {
  const theme = useTheme();
  const [initialViewState] = useState(() => ({
    center: pin ? ([pin.longitude, pin.latitude] as [number, number]) : philippinesCenter,
    zoom: pin ? 16 : 5,
  }));
  const picking = !!onPick;

  return (
    <View style={[styles.frame, picking ? styles.picker : styles.preview, { backgroundColor: theme.surface }]}>
      <Map
        mapStyle={mapStyle}
        dragPan={picking}
        touchZoom={picking}
        doubleTapZoom={picking}
        doubleTapHoldZoom={picking}
        touchPitch={false}
        touchRotate={false}
        compass={false}
        onPress={({ nativeEvent }) => {
          if (onOpen) {
            onOpen();
          } else {
            const [longitude, latitude] = nativeEvent.lngLat;
            const wrappedLongitude = ((longitude + 180) % 360 + 360) % 360 - 180;
            const next = parseVenuePin(latitude.toFixed(6), wrappedLongitude.toFixed(6));
            if (next) onPick?.(next);
          }
        }}
      >
        <Camera initialViewState={initialViewState} />
        {pin && (
          <ViewAnnotation
            id="venue-location"
            lngLat={[pin.longitude, pin.latitude]}
            anchor="bottom"
            onPress={onOpen}
          >
            <View style={styles.annotation}>
              {!!label && (
                <ThemedText
                  numberOfLines={2}
                  style={[styles.label, { backgroundColor: theme.surface, borderColor: theme.border }]}
                >
                  {label}
                </ThemedText>
              )}
              <Ionicons name="location" size={36} color={BrandColors.purple} />
            </View>
          </ViewAnnotation>
        )}
      </Map>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: "100%", borderRadius: Radius.medium, overflow: "hidden" },
  picker: { height: 300 },
  preview: { aspectRatio: 1.44, maxHeight: 360 },
  annotation: { alignItems: "center", gap: 2 },
  label: {
    maxWidth: 176,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.small,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    textAlign: "center",
  },
});
