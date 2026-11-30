import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { router } from 'expo-router';
import { getApiBaseUrl } from '@/services/voice-agent';
import { loadPlaceIndex } from '@/utils/home-data';
import type { TripPlanResult } from '@/utils/plan-diff';
import { openingDay, resolvePlanStops, type MapPlace } from '@/utils/plan-stops';

interface MapSession { plan: TripPlanResult; day: number; stopId?: string }
interface MapContext {
  session: MapSession | null;
  places: MapPlace[];
  catalogStatus: 'idle' | 'loading' | 'ready' | 'error';
  loadCatalog: () => Promise<void>;
  openMap: (plan: TripPlanResult, day?: number, stopId?: string) => void;
  selectMapStop: (day: number, stopId?: string) => void;
}
const Context = createContext<MapContext | null>(null);
export function PlanMapProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<MapSession | null>(null);
  const [places, setPlaces] = useState<MapPlace[]>([]);
  const [catalogStatus, setStatus] = useState<MapContext['catalogStatus']>('idle');
  const pending = useRef<Promise<void> | null>(null);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const loadCatalog = useCallback(() => {
    if (pending.current) return pending.current;
    setStatus('loading');
    const request = loadPlaceIndex(getApiBaseUrl() + '/api/destinations/index').then(result => {
      if (active.current) { setPlaces(result); setStatus('ready'); }
    }, () => { if (active.current) setStatus('error'); }).finally(() => { pending.current = null; });
    pending.current = request;
    return request;
  }, []);
  const openMap = useCallback((plan: TripPlanResult, day = 0, stopId?: string) => {
    setSession({ plan, day: stopId ? day : openingDay(plan, day), stopId });
    router.push('/plan-map');
  }, []);
  const selectMapStop = useCallback((day: number, stopId?: string) => setSession(current => current ? { ...current, day, stopId } : current), []);
  return <Context.Provider value={{ session, places, catalogStatus, loadCatalog, openMap, selectMapStop }}>{children}</Context.Provider>;
}
export function usePlanMap() {
  const context = useContext(Context);
  if (!context) throw new Error('PlanMapProvider is missing');
  return context;
}
export function useResolvedPlan(plan: TripPlanResult) {
  const { places, catalogStatus, loadCatalog } = usePlanMap();
  useEffect(() => { if (catalogStatus === 'idle') void loadCatalog(); }, [catalogStatus, loadCatalog]);
  const resolved = useMemo(() => resolvePlanStops(plan, places), [plan, places]);
  return { plan: resolved, catalogStatus, retry: loadCatalog };
}
