export interface RegionTheme {
  cardBg: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  sunColor: string;
}

export interface RegionPackItem {
  id: 'kerala' | 'himachal' | 'rajasthan' | 'goa';
  name: string;
  packTag: string;
  headline: string;
  theme: RegionTheme;
}

export const REGION_PACKS: RegionPackItem[] = [
  {
    id: 'kerala',
    name: 'Kerala',
    packTag: 'KERALA PACK',
    headline: 'Local knowledge,\nwherever you go.',
    theme: {
      cardBg: '#D7E5CE',
      primaryColor: '#204F3B',
      secondaryColor: '#528264',
      accentColor: '#E58A59',
      sunColor: '#BFE754',
    },
  },
  {
    id: 'himachal',
    name: 'Himachal',
    packTag: 'HIMACHAL PACK',
    headline: 'High passes &\nhidden valleys.',
    theme: {
      cardBg: '#D7E4EE',
      primaryColor: '#1B3754',
      secondaryColor: '#446C92',
      accentColor: '#F29C38',
      sunColor: '#87CEFA',
    },
  },
  {
    id: 'rajasthan',
    name: 'Rajasthan',
    packTag: 'RAJASTHAN PACK',
    headline: 'Forts, dunes &\nroyal heritage.',
    theme: {
      cardBg: '#F5E4CA',
      primaryColor: '#783A1B',
      secondaryColor: '#B86532',
      accentColor: '#E55838',
      sunColor: '#F5B041',
    },
  },
  {
    id: 'goa',
    name: 'Goa',
    packTag: 'GOA PACK',
    headline: 'Sun, shores &\nslow coastal roads.',
    theme: {
      cardBg: '#D2ECE6',
      primaryColor: '#144F57',
      secondaryColor: '#2F818A',
      accentColor: '#FF6F59',
      sunColor: '#F4D03F',
    },
  },
];

export function getRegionPackById(id: string): RegionPackItem {
  return REGION_PACKS.find((pack) => pack.id === id) || REGION_PACKS[0];
}

