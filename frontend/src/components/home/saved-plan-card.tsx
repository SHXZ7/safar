import React from 'react';
import type { GestureResponderEvent } from 'react-native';
import { usePlacePage } from '@/hooks/use-place-page';
import { getApiBaseUrl } from '@/services/voice-agent';
import { placePageUrl } from '@/utils/place-query';
import { PhotoRowCard } from './place-cards';

/** A saved plan, pictured with a photographed place in its town. */
export function SavedPlanCard({ destination, fallbackImageId = null, eyebrow, lines, onPress }: {
  destination: string; fallbackImageId?: string | null; eyebrow: string; lines: string[];
  onPress: (event: GestureResponderEvent) => void;
}) {
  const town = destination.split(',')[0]!.trim();
  const { page } = usePlacePage(placePageUrl(getApiBaseUrl(), { area: town, photo: true, pageSize: 1 }));
  const place = page?.destinations[0];
  return (
    <PhotoRowCard
      imageId={place?.id ?? fallbackImageId}
      photo={place?.photo}
      eyebrow={eyebrow}
      title={destination}
      lines={lines}
      onPress={onPress}
      accessibilityLabel={`Open saved plan for ${destination}`}
    />
  );
}
