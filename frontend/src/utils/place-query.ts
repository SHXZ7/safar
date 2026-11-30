import type { DestinationFilter } from './home-data.ts';

export const PAGE_SIZE = 10;

export type PlaceSort = 'recommended' | 'popular' | 'name' | 'distance';
export type FeeFilter = 'any' | 'free' | 'known';
export interface PlaceFilters {
  categories: string[];
  districts: string[];
  photo: boolean;
  hours: boolean;
  fee: FeeFilter;
  /** A town to search around; empty means anywhere. */
  near: string;
  within: number;
  sort: PlaceSort;
}

export const NO_FILTERS: PlaceFilters = { categories: [], districts: [], photo: false, hours: false, fee: 'any', near: '', within: 25, sort: 'recommended' };
export const DISTANCES = [10, 25, 50, 100] as const;
export const SORTS: { value: PlaceSort; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'popular', label: 'Most read about' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'distance', label: 'Nearest' },
];

/** How many choices differ from the plain list. */
export function countFilters(filters: PlaceFilters) {
  return filters.categories.length + filters.districts.length + Number(filters.photo) + Number(filters.hours)
    + Number(filters.fee !== 'any') + Number(!!filters.near.trim()) + Number(filters.sort !== 'recommended');
}

export interface ActiveFilter { id: string; label: string; values?: Record<string, string>; without: PlaceFilters }

/** Each choice in force, with the filters that remain once it is removed. */
export function activeFilters(filters: PlaceFilters, categoryLabel: (category: string) => string): ActiveFilter[] {
  const near = filters.near.trim();
  return [
    ...filters.categories.map(category => ({ id: `category:${category}`, label: categoryLabel(category),
      without: { ...filters, categories: filters.categories.filter(item => item !== category) } })),
    ...filters.districts.map(district => ({ id: `district:${district}`, label: district,
      without: { ...filters, districts: filters.districts.filter(item => item !== district) } })),
    ...(near ? [{ id: 'near', label: 'Within {km} km of {town}', values: { km: String(filters.within), town: near.replace(/(^|\s)\p{Ll}/gu, letter => letter.toUpperCase()) },
      without: { ...filters, near: '' } }] : []),
    ...(filters.photo ? [{ id: 'photo', label: 'With a photo', without: { ...filters, photo: false } }] : []),
    ...(filters.hours ? [{ id: 'hours', label: 'Hours on record', without: { ...filters, hours: false } }] : []),
    ...(filters.fee === 'any' ? [] : [{ id: 'fee', label: filters.fee === 'free' ? 'Free entry' : 'Fee on record', without: { ...filters, fee: 'any' as const } }]),
    ...(filters.sort === 'recommended' ? [] : [{ id: 'sort', label: SORTS.find(sort => sort.value === filters.sort)!.label,
      without: { ...filters, sort: 'recommended' as const } }]),
  ];
}

export interface PlaceRequest {
  page?: number;
  pageSize?: number;
  query?: string;
  theme?: DestinationFilter;
  filters?: PlaceFilters;
  interests?: string[];
  homeCity?: string;
  budgetStyle?: string;
  area?: string;
  photo?: boolean;
}

/** The address of one page of places. Choices left at their defaults are not sent. */
export function placePageUrl(base: string, request: PlaceRequest) {
  const filters = request.filters ?? NO_FILTERS;
  // A day trip changes how a plan is made, not which places can be browsed.
  const theme = !request.theme || request.theme === 'day-trip' || request.theme === 'all' ? '' : request.theme;
  const near = filters.near.trim();
  const parts: [string, string | number | undefined][] = [
    ['page', request.page ?? 1],
    ['pageSize', request.pageSize ?? PAGE_SIZE],
    ['q', request.query?.trim()],
    ['theme', theme],
    ['category', [...filters.categories].sort().join(',')],
    ['district', [...filters.districts].sort().join(',')],
    ['photo', filters.photo || request.photo ? '1' : ''],
    ['hours', filters.hours ? '1' : ''],
    ['fee', filters.fee === 'any' ? '' : filters.fee],
    ['near', near],
    ['within', near ? filters.within : ''],
    ['sort', filters.sort === 'recommended' ? '' : filters.sort],
    ['area', request.area?.trim()],
    ['interests', [...(request.interests ?? [])].sort().join(',')],
    ['homeCity', request.homeCity?.trim()],
    ['budgetStyle', request.budgetStyle],
  ];
  const query = parts.filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`).join('&');
  return `${base}/api/destinations?${query}`;
}
