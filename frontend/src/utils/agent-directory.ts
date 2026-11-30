import type { Agent } from '@/data/mock-agents';

export function buildAgentDirectorySummary(count: number, location: string) {
  const label = count === 1 ? 'local expert' : 'local experts';
  return location ? `${count} ${label} around ${location}` : `${count} ${label} across India`;
}

export function getAgentCategoryLabel(category: Agent['category']) {
  switch (category) {
    case 'driver': return 'DRIVER';
    case 'trek': return 'TREK GUIDE';
    case 'stay': return 'STAY';
  }
}
