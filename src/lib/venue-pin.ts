export type VenuePin = { latitude: number; longitude: number };

export function googleMapsUrl({ latitude, longitude }: VenuePin) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${latitude},${longitude}`)}`;
}

export function androidVenueMapUrl({ latitude, longitude }: VenuePin, name: string) {
  const label = encodeURIComponent(name.trim()).replaceAll("(", "%28").replaceAll(")", "%29");
  return `geo:0,0?q=${latitude},${longitude}(${label})`;
}

export function parseVenuePin(latitude: string, longitude: string): VenuePin | null {
  if (!latitude.trim() || !longitude.trim()) return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85.051129 || Math.abs(lng) > 180) {
    return null;
  }
  return { latitude: lat, longitude: lng };
}
