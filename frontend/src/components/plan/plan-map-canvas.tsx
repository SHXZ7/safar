import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { dayColor } from '@/utils/plan-stops';
import type { PlanMapCanvasProps } from './plan-map-types';

export function PlanMapCanvas({ stops, selectedId, onSelect, fitKey, onStatus, centre }: PlanMapCanvasProps) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    onStatus('loading');
    const timer = setTimeout(() => onStatus('error'), 18000);
    if (loaded || (ready && Platform.OS === 'ios')) { clearTimeout(timer); onStatus('ready'); }
    return () => clearTimeout(timer);
  }, [ready, loaded, onStatus]);
  useEffect(() => {
    if (!ready || !stops.length) return;
    map.current?.fitToCoordinates(stops, { edgePadding: { top: 65, right: 50, bottom: 65, left: 50 }, animated: true });
  }, [ready, stops, fitKey]);
  useEffect(() => {
    const stop = stops.find(item => item.id === selectedId);
    if (stop && ready) map.current?.animateCamera({ center: stop }, { duration: 350 });
  }, [selectedId, stops, ready]);
  const first = stops[0];
  const span = first ? .08 : centre.span;
  const days = [...new Set(stops.map(stop => stop.day))];
  return <MapView ref={map} style={StyleSheet.absoluteFill} onMapReady={() => setReady(true)} onMapLoaded={() => setLoaded(true)}
    initialRegion={{ latitude: (first ?? centre).latitude, longitude: (first ?? centre).longitude, latitudeDelta: span, longitudeDelta: span }}
    showsUserLocation={false} showsCompass rotateEnabled={false} toolbarEnabled={false}>
    {days.map(day => <Polyline key={day} coordinates={stops.filter(stop => stop.day === day)}
      strokeColor={dayColor(day)} strokeWidth={3} lineDashPattern={[6, 6]} />)}
    {stops.map(stop => <Marker key={`${stop.id}:${selectedId === stop.id}`} identifier={stop.id} coordinate={stop} tracksViewChanges={false}
      title={`Day ${stop.day} · Stop ${stop.order}: ${stop.name}`}
      description="Catalog location · planned visit order" pinColor={selectedId === stop.id ? '#A44359' : dayColor(stop.day)}
      onPress={() => onSelect(stop.id)}>
      <View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: selectedId === stop.id ? '#D8EBAF' : '#FFFFFF', backgroundColor: dayColor(stop.day), alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>{stop.order}</Text>
      </View>
    </Marker>)}
  </MapView>;
}
