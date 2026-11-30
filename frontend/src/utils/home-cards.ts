/** A short, readable name for a catalog category. */
export function categoryName(category: string) {
  return category === 'temple_or_worship' ? 'Place of worship' : sentenceCase(category.replace(/_/g, ' '));
}

export function formatVisitTime(minutes: number) {
  return minutes < 60 ? `${minutes} min` : `${Math.round((minutes / 60) * 10) / 10} h`;
}

export function categoryLabelKey(category: string) {
  return category === 'waterfall' ? 'WATER & WILDERNESS' : category === 'beach' ? 'BY THE SEA' : 'LOCAL DISCOVERIES';
}

export function sentenceCase(label: string) {
  return label ? label[0].toUpperCase() + label.slice(1).toLowerCase() : '';
}

/** Catalog seasons such as "year-round" or "oct-mar", ready to read. */
export function seasonLabel(seasons: string[]) {
  return seasons.map(season => season.toLowerCase() === 'year-round'
    ? 'Year-round' : season.split('-').map(sentenceCase).join(' – ')).join(', ');
}
