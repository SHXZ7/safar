const words = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

export function searchSavedTrips<T extends { destination: string }>(query: string, trips: T[]): T[] {
  const typed = words(query);
  if (!typed.length) return [];
  return trips.filter(trip => typed.every(word => trip.destination.toLowerCase().includes(word)));
}
