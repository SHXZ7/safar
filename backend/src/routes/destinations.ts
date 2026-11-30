import type { FastifyPluginAsync } from 'fastify';
import { loadDestinationCatalog } from '../services/destination-service.js';
import { catalogFacets, destinationQuerySchema, placeIndex, queryDestinations } from '../services/destination-query.js';

const unavailable = { success: false, error: 'Destination suggestions are unavailable. Please retry.' };

export const destinationRoutes: FastifyPluginAsync = async app => {
  // The facets only change with the catalog, so they are counted once for each catalog read.
  const facets = new WeakMap<object, ReturnType<typeof catalogFacets>>();

  // One page of places that match the filters.
  app.get('/api/destinations', async (request, reply) => {
    const query = destinationQuerySchema.safeParse(request.query);
    if (!query.success) return reply.code(400).send({ success: false, error: 'Check the search filters and try again.' });
    try {
      const catalog = await loadDestinationCatalog();
      if (!facets.has(catalog)) facets.set(catalog, catalogFacets(catalog.destinations));
      const data = { ...queryDestinations(catalog.destinations, catalog.towns, query.data), regions: catalog.regions, facets: facets.get(catalog) };
      return reply.header('Cache-Control', 'public, max-age=300').send({ success: true, data });
    } catch {
      return reply.code(503).send(unavailable);
    }
  });

  // Every place, cut down to name and position, for drawing a plan on the map.
  app.get('/api/destinations/index', async (_request, reply) => {
    try {
      const catalog = await loadDestinationCatalog();
      return reply.header('Cache-Control', 'public, max-age=300').send({ success: true, data: { places: placeIndex(catalog.destinations) } });
    } catch {
      return reply.code(503).send(unavailable);
    }
  });
};
