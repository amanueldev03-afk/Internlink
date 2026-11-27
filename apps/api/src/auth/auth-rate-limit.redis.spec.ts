import { createServer, Server, Socket } from 'node:net';
import { ConfigService } from '@nestjs/config';
import { AuthRateLimitService } from './auth-rate-limit.service';

function parseCommand(buffer: Buffer): { parts: string[]; bytesRead: number } | undefined {
  if (buffer[0] !== 42) return undefined;
  const readLine = (start: number) => {
    const end = buffer.indexOf('\r\n', start);
    return end < 0 ? undefined : { value: buffer.toString('utf8', start, end), next: end + 2 };
  };

  const countLine = readLine(1);
  if (!countLine) return undefined;
  const count = Number(countLine.value);
  if (!Number.isInteger(count) || count < 0) return undefined;

  const parts: string[] = [];
  let cursor = countLine.next;
  for (let index = 0; index < count; index += 1) {
    if (buffer[cursor] !== 36) return undefined;
    const lengthLine = readLine(cursor + 1);
    if (!lengthLine) return undefined;
    const length = Number(lengthLine.value);
    const start = lengthLine.next;
    const end = start + length;
    if (!Number.isInteger(length) || length < 0 || buffer.length < end + 2) return undefined;
    parts.push(buffer.toString('utf8', start, end));
    cursor = end + 2;
  }
  return { parts, bytesRead: cursor };
}

/* global jest */
describe('AuthRateLimitService Redis deadlines', () => {
  jest.setTimeout(15_000);

  it('bounds a command with no reply on an established Redis connection', async () => {
    let receivedEval!: () => void;
    const evalReceived = new Promise<void>((resolve) => {
      receivedEval = resolve;
    });
    const sockets: Socket[] = [];
    let socketClosed!: Promise<void>;
    const server: Server = createServer((socket) => {
      sockets.push(socket);
      socketClosed = new Promise((resolve) => socket.once('close', resolve));
      let buffer = Buffer.alloc(0);
      socket.on('data', (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        let command = parseCommand(buffer);
        while (command) {
          buffer = buffer.subarray(command.bytesRead);
          if (command.parts[0]?.toUpperCase() === 'EVAL') {
            receivedEval();
          } else {
            socket.write('+OK\r\n');
          }
          command = parseCommand(buffer);
        }
      });
    });

    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Redis test server did not start');

    const service = new AuthRateLimitService({
      get: () => `redis://127.0.0.1:${address.port}`,
    } as unknown as ConfigService);
    const redis = service['redis'];
    redis.on('error', () => undefined);

    try {
      await new Promise<void>((resolve, reject) => {
        if (redis.status === 'ready') {
          resolve();
          return;
        }
        redis.once('ready', resolve);
        redis.once('error', reject);
      });

      const attempt = service.startAttempt('student@example.com', '127.0.0.1');
      await evalReceived;
      await expect(attempt).rejects.toThrow(/timed out/i);
      await socketClosed;
    } finally {
      service.onModuleDestroy();
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
