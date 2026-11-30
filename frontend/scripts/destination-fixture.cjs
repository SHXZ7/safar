// Stands in for the server's paged place search in the browser checks. The real rules are tested in the backend.
const NATURE = ['waterfall', 'beach', 'viewpoint', 'wildlife', 'park', 'lake'];
const CULTURE = ['heritage', 'museum', 'temple_or_worship'];
const matches = (place, theme) => theme === 'nature' ? NATURE.includes(place.category)
  : theme === 'culture' ? CULTURE.includes(place.category) || (place.tags || []).some(tag => /culture|heritage/.test(tag))
    : theme === 'food' ? (place.tags || []).some(tag => /food|cuisine/.test(tag)) : place.category === theme;

/** The `data` of an answer to /api/destinations for a fixture catalog. */
function placePage(url, catalog) {
  const ask = name => url.searchParams.get(name) || '';
  const words = ask('q').toLowerCase().split(/\s+/).filter(Boolean);
  const area = ask('area').toLowerCase();
  const categories = ask('category').split(',').filter(Boolean);
  const found = catalog.destinations.filter(place => (!ask('theme') || matches(place, ask('theme')))
    && (!categories.length || categories.includes(place.category))
    && (!area || place.area.toLowerCase() === area)
    && (!ask('photo') || place.photo)
    && words.every(word => [place.name, place.area, place.category, ...(place.tags || [])].join(' ').toLowerCase().includes(word)));
  const pageSize = Number(ask('pageSize') || 10);
  const totalPages = Math.max(1, Math.ceil(found.length / pageSize));
  const page = Math.min(Number(ask('page') || 1), totalPages);
  const count = key => catalog.destinations.reduce((all, place) => place[key] ? { ...all, [place[key]]: (all[place[key]] || 0) + 1 } : all, {});
  return {
    destinations: found.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: found.length, totalPages,
    unknownTown: false, regions: catalog.regions || [],
    facets: { categories: count('category'), districts: count('district'), withPhoto: 0, withHours: 0, free: 0, withFee: 0,
      themes: Object.fromEntries(['beach', 'nature', 'culture', 'food'].map(theme => [theme, catalog.destinations.filter(place => matches(place, theme)).length])) },
  };
}

module.exports = { placePage };
