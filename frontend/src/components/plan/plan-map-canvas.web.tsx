import React, { useEffect, useRef } from 'react';
import type * as Leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { dayColor } from '@/utils/plan-stops';
import type { PlanMapCanvasProps } from './plan-map-types';

export function PlanMapCanvas({ stops, selectedId, onSelect, fitKey, onStatus, centre }: PlanMapCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const markers = useRef(new Map<string, Leaflet.Marker>());
  const callbacks = useRef({ onSelect, selectedId });
  useEffect(() => { callbacks.current = { onSelect, selectedId }; }, [onSelect, selectedId]);
  useEffect(() => {
    let cancelled = false;
    let instance: Leaflet.Map | null = null;
    const currentMarkers = markers.current;
    onStatus('loading');
    const timer = setTimeout(() => onStatus('error'), 18000);
    // Leaflet reads window on import; load it only after web hydration.
    void import('leaflet').then(module => {
      if (cancelled || !container.current) return;
      const L = module.default || module;
      instance = L.map(container.current, { zoomControl: true, scrollWheelZoom: true });
      map.current = instance;
      let loaded = false;
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors' });
      tiles.on('tileload', () => { if (!cancelled && !loaded) { loaded = true; clearTimeout(timer); onStatus('ready'); } });
      tiles.on('tileerror', () => { if (!cancelled && !loaded) onStatus('error'); });
      tiles.addTo(instance);
      for (const stop of stops) {
        // Only numeric order and the internal palette enter HTML. Saved place
        // text uses textContent, so it cannot inject map markup.
        const icon = L.divIcon({ className: 'safar-map-pin', iconSize: [34, 34], iconAnchor: [17, 17],
          html: `<span style="display:flex;width:30px;height:30px;border:2px solid white;border-radius:50%;align-items:center;justify-content:center;color:white;font:600 12px system-ui;background:${dayColor(stop.day)};box-shadow:0 2px 5px #0004">${stop.order}</span>` });
        const marker = L.marker([stop.latitude, stop.longitude], { icon, title: `Day ${stop.day} · ${stop.name}` });
        marker.on('add', () => marker.getElement()?.setAttribute('aria-label', `Map stop ${stop.order}, ${stop.name}`));
        marker.addTo(instance);
        const label = document.createElement('span'); label.textContent = `Day ${stop.day} · Stop ${stop.order}: ${stop.name}`;
        marker.bindTooltip(label);
        marker.on('click', () => callbacks.current.onSelect(stop.id));
        currentMarkers.set(stop.id, marker);
      }
      for (const day of [...new Set(stops.map(stop => stop.day))]) {
        const points = stops.filter(stop => stop.day === day);
        if (points.length > 1) L.polyline(points.map(stop => [stop.latitude, stop.longitude] as [number, number]), { color: dayColor(day), weight: 3, dashArray: '6 6' }).addTo(instance);
      }
      if (stops.length) instance.fitBounds(stops.map(stop => [stop.latitude, stop.longitude] as [number, number]), { padding: [45, 45], maxZoom: 14 });
      // About one zoom step for each halving of the span, as on the phone map.
      else instance.setView([centre.latitude, centre.longitude], Math.round(Math.log2(360 / centre.span)));
      const observer = new ResizeObserver(() => instance?.invalidateSize());
      observer.observe(container.current);
      instance.on('unload', () => observer.disconnect());
      currentMarkers.get(callbacks.current.selectedId || '')?.openTooltip();
    }).catch(() => { if (!cancelled) onStatus('error'); });
    return () => { cancelled = true; clearTimeout(timer); instance?.remove(); map.current = null; currentMarkers.clear(); };
  }, [stops, onStatus, centre]);
  useEffect(() => {
    const stop = stops.find(item => item.id === selectedId);
    if (stop) { map.current?.panTo([stop.latitude, stop.longitude]); markers.current.get(stop.id)?.openTooltip(); }
    for (const [id, marker] of markers.current) {
      const element = marker.getElement();
      if (element) { element.style.outline = id === selectedId ? '3px solid #C6DDA0' : ''; element.style.borderRadius = '50%'; }
    }
  }, [selectedId, stops]);
  useEffect(() => { if (stops.length) map.current?.fitBounds(stops.map(stop => [stop.latitude, stop.longitude] as [number, number]), { padding: [45, 45], maxZoom: 14 }); }, [fitKey, stops]);
  return <div ref={container} role="region" aria-label="Interactive trip map" style={{ width: '100%', height: '100%', background: '#E6ECE0', zIndex: 0 }} />;
}
