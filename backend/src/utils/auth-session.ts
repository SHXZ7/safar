import type { FastifyRequest } from 'fastify';
import { AuthService } from '../services/auth-service.js';

export function bearerToken(request: FastifyRequest): string | null {
  const match = /^Bearer (\S+)$/i.exec(request.headers.authorization || '');
  return match?.[1] || null;
}
export async function authenticatedUser(request: FastifyRequest) {
  const token = bearerToken(request);
  return token ? AuthService.getUser(token) : null;
}
