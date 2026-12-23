import type { Request } from 'express';

export function getClientIp(request: Request): string {
  return request.ip ?? request.socket.remoteAddress ?? 'unknown';
}

export function getUserAgent(request: Request): string | undefined {
  const header = request.headers['user-agent'];
  return typeof header === 'string' ? header : undefined;
}

