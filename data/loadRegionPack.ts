import * as fs from 'node:fs/promises';
import {
  RegionPackSchema,
  isRecommendable,
  type RecommendablePlace,
} from './regionPack.schema.js';

/**
 * Loads a region pack JSON file, validates its structure against the RegionPack Zod schema,
 * and filters out uncurated places, returning only recommendable places.
 *
 * @param filePath Absolute or relative path to the region pack JSON file.
 * @returns Promise resolving to an array of validated RecommendablePlace objects.
 * @throws Error if file cannot be read, JSON is invalid, or schema validation fails.
 */
export async function loadRegionPack(filePath: string): Promise<RecommendablePlace[]> {
  const fileContent = await fs.readFile(filePath, 'utf-8');
  const rawData: unknown = JSON.parse(fileContent);

  // Validate entire structure against RegionPackSchema
  const validatedPack = RegionPackSchema.parse(rawData);

  // Filter only recommendable places
  const recommendablePlaces = validatedPack.places.filter(isRecommendable);

  return recommendablePlaces;
}

