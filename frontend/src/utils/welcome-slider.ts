const UNLOCK_PROGRESS = 0.6;
const FLICK_PROGRESS = 0.25;
const FLICK_VELOCITY = 0.8;

export function clampDrag(distance: number, travel: number) {
  return Math.min(Math.max(distance, 0), Math.max(travel, 0));
}

export function shouldUnlock(distance: number, travel: number, velocity: number) {
  if (travel <= 0) return false;
  const progress = clampDrag(distance, travel) / travel;
  return progress >= UNLOCK_PROGRESS || (velocity >= FLICK_VELOCITY && progress >= FLICK_PROGRESS);
}

export function slideAt(offset: number, width: number, count: number) {
  if (width <= 0 || count <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(offset / width)));
}

export function nextSlide(index: number, count: number) {
  return count > 0 ? (index + 1) % count : 0;
}
