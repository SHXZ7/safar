import type { MappedStop } from '@/utils/plan-stops';
export interface PlanMapCanvasProps {
  stops: MappedStop[];
  selectedId?: string;
  onSelect: (id: string) => void;
  fitKey: number;
  onStatus: (status: 'loading' | 'ready' | 'error') => void;
  /** Where to look when there are no pins; `span` is the visible height in degrees. */
  centre: { latitude: number; longitude: number; span: number };
}
