import { useState } from "react";
import { View } from "react-native";

import { AccountField } from "@/components/settings/account-controls";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { parseVenuePin, type VenuePin } from "@/lib/venue-pin";

export type VenueStreetMapProps = { label?: string } & (
  | { pin: VenuePin | null; onPick: (pin: VenuePin | null) => void; onOpen?: never }
  | { pin: VenuePin; onPick?: never; onOpen: () => void }
);

// Web keeps the same stored coordinates and directions link.
export function VenueStreetMap({ pin, onPick }: VenueStreetMapProps) {
  const [latitude, setLatitude] = useState(pin?.latitude.toString() ?? "");
  const [longitude, setLongitude] = useState(pin?.longitude.toString() ?? "");
  if (!onPick) return null;

  return (
    <View style={{ gap: Spacing.two }}>
      <ThemedText>Enter the venue coordinates or use the mobile app to place the pin on a map.</ThemedText>
      <AccountField
        label="Latitude"
        value={latitude}
        onChangeText={(value) => {
          setLatitude(value);
          onPick(parseVenuePin(value, longitude));
        }}
      />
      <AccountField
        label="Longitude"
        value={longitude}
        onChangeText={(value) => {
          setLongitude(value);
          onPick(parseVenuePin(latitude, value));
        }}
      />
    </View>
  );
}
