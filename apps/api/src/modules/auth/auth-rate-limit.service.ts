import { HttpException, HttpStatus, Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import Redis from 'ioredis';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const MAX_REGISTRATION_ATTEMPTS = 10;
const PENDING_ATTEMPT_TTL_MS = 60 * 1000;
const PENDING_ATTEMPT_RENEWAL_INTERVAL_MS = PENDING_ATTEMPT_TTL_MS / 3;
const REDIS_COMMAND_TIMEOUT_MS = 5 * 1000;

type ActiveAttempt = {
  email: string;
  ip: string;
  timer?: ReturnType<typeof setTimeout>;
  lastRenewalError?: unknown;
};

const REGISTRATION_ATTEMPTS_SCRIPT = `
  local now = tonumber(ARGV[1])
  local window = tonumber(ARGV[2])
  local limit = tonumber(ARGV[3])
  redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - window)
  if redis.call('ZCARD', KEYS[1]) >= limit then
    return 1
  end
  redis.call('ZADD', KEYS[1], now, ARGV[4])
  redis.call('PEXPIRE', KEYS[1], window)
  return 0
`;

const START_ATTEMPT_SCRIPT = `
  local now = tonumber(ARGV[1])
  local window = tonumber(ARGV[2])
  local pendingTtl = tonumber(ARGV[3])
  local limit = tonumber(ARGV[4])
  local attemptId = ARGV[5]
  for i = 1, 2 do
    redis.call('ZREMRANGEBYSCORE', KEYS[i], '-inf', now - window)
    redis.call('ZREMRANGEBYSCORE', KEYS[i + 2], '-inf', now - pendingTtl)
    if redis.call('ZCARD', KEYS[i]) + redis.call('ZCARD', KEYS[i + 2]) >= limit then
      return 1
    end
  end
  for i = 3, 4 do
    redis.call('ZADD', KEYS[i], now, attemptId)
    redis.call('PEXPIRE', KEYS[i], pendingTtl)
  end
  return 0
`;

const RECORD_FAILURE_SCRIPT = `
  local now = tonumber(ARGV[1])
  local window = tonumber(ARGV[2])
  local attemptId = ARGV[3]
  for i = 1, 2 do
    redis.call('ZREM', KEYS[i + 2], attemptId)
    redis.call('ZREMRANGEBYSCORE', KEYS[i], '-inf', now - window)
    redis.call('ZADD', KEYS[i], now, attemptId)
    redis.call('PEXPIRE', KEYS[i], window)
  end
  return 1
`;

const RENEW_PENDING_ATTEMPT_SCRIPT = `
  local now = tonumber(ARGV[1])
  local pendingTtl = tonumber(ARGV[2])
  local attemptId = ARGV[3]
  for i = 1, 2 do
    local score = redis.call('ZSCORE', KEYS[i], attemptId)
    if not score or tonumber(score) <= now - pendingTtl then
      return 0
    end
  end
  for i = 1, 2 do
    redis.call('ZADD', KEYS[i], now, attemptId)
    redis.call('PEXPIRE', KEYS[i], pendingTtl)
  end
  return 1
`;

const CLEAR_FAILURES_SCRIPT = `
  local now = tonumber(ARGV[1])
  local pendingTtl = tonumber(ARGV[2])
  local attemptId = ARGV[3]
  for i = 3, 4 do
    local score = redis.call('ZSCORE', KEYS[i], attemptId)
    if not score or tonumber(score) <= now - pendingTtl then
      return 0
    end
  end
  for i = 3, 4 do
    redis.call('ZREM', KEYS[i], attemptId)
  end
  redis.call('DEL', KEYS[1])
  return 1
`;

const REMOVE_PENDING_ATTEMPT_SCRIPT = `
  local attemptId = ARGV[1]
  redis.call('ZREM', KEYS[3], attemptId)
  redis.call('ZREM', KEYS[4], attemptId)
  return 1
`;

@Injectable()
export class AuthRateLimitService implements OnModuleDestroy {
  private readonly redis: Redis;
  private readonly activeAttempts = new Map<string, ActiveAttempt>();

  constructor(config: ConfigService) {
    this.redis = new Redis(
      config.get<string>('redis.url') ?? 'redis://:internlink@localhost:6379',
      {
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
        commandTimeout: REDIS_COMMAND_TIMEOUT_MS,
        socketTimeout: REDIS_COMMAND_TIMEOUT_MS,
      },
    );
  }

  async startAttempt(email: string, ip: string) {
    const attemptId = randomUUID();
    const result = await this.redis.eval(
      START_ATTEMPT_SCRIPT,
      4,
      ...this.keysFor(email, ip),
      Date.now(),
      WINDOW_MS,
      PENDING_ATTEMPT_TTL_MS,
      MAX_FAILURES,
      attemptId,
    );
    if (Number(result) === 1) {
      throw new HttpException(
        'Too many login attempts. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    this.startAttemptRenewal(email, ip, attemptId);
    return attemptId;
  }

  async startRegistrationAttempt(ip: string) {
    const result = await this.redis.eval(
      REGISTRATION_ATTEMPTS_SCRIPT,
      1,
      `auth:register:attempts:ip:${this.hash(ip)}`,
      Date.now(),
      WINDOW_MS,
      MAX_REGISTRATION_ATTEMPTS,
      randomUUID(),
    );
    if (Number(result) === 1) {
      throw new HttpException(
        'Too many registration attempts. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async recordFailure(email: string, ip: string, attemptId: string) {
    this.stopAttemptRenewal(attemptId);
    await this.redis.eval(
      RECORD_FAILURE_SCRIPT,
      4,
      ...this.keysFor(email, ip),
      Date.now(),
      WINDOW_MS,
      attemptId,
    );
  }

  async clearFailures(email: string, ip: string, attemptId: string) {
    const activeAttempt = this.stopAttemptRenewal(attemptId);
    const result = await this.redis.eval(
      CLEAR_FAILURES_SCRIPT,
      4,
      ...this.keysFor(email, ip),
      Date.now(),
      PENDING_ATTEMPT_TTL_MS,
      attemptId,
    );
    if (Number(result) !== 1) {
      throw new Error('Login attempt reservation expired before completion', {
        cause: activeAttempt?.lastRenewalError,
      });
    }
  }

  async removePendingAttempt(email: string, ip: string, attemptId: string) {
    this.stopAttemptRenewal(attemptId);
    await this.redis.eval(REMOVE_PENDING_ATTEMPT_SCRIPT, 4, ...this.keysFor(email, ip), attemptId);
  }

  onModuleDestroy() {
    for (const attemptId of this.activeAttempts.keys()) {
      this.stopAttemptRenewal(attemptId);
    }
    this.redis.disconnect();
  }

  private startAttemptRenewal(email: string, ip: string, attemptId: string) {
    const activeAttempt: ActiveAttempt = { email, ip };
    this.activeAttempts.set(attemptId, activeAttempt);
    this.scheduleAttemptRenewal(attemptId, activeAttempt);
  }

  private scheduleAttemptRenewal(attemptId: string, activeAttempt: ActiveAttempt) {
    activeAttempt.timer = setTimeout(() => {
      void this.renewAttempt(attemptId, activeAttempt);
    }, PENDING_ATTEMPT_RENEWAL_INTERVAL_MS);
    activeAttempt.timer.unref();
  }

  private async renewAttempt(attemptId: string, activeAttempt: ActiveAttempt) {
    if (this.activeAttempts.get(attemptId) !== activeAttempt) return;
    try {
      const result = await this.redis.eval(
        RENEW_PENDING_ATTEMPT_SCRIPT,
        2,
        ...this.keysFor(activeAttempt.email, activeAttempt.ip).slice(2),
        Date.now(),
        PENDING_ATTEMPT_TTL_MS,
        attemptId,
      );
      if (Number(result) !== 1) {
        activeAttempt.lastRenewalError = new Error(
          'Login attempt reservation expired before renewal',
        );
        this.stopAttemptRenewal(attemptId);
        return;
      }
      activeAttempt.lastRenewalError = undefined;
    } catch (error) {
      activeAttempt.lastRenewalError = error;
    } finally {
      if (this.activeAttempts.get(attemptId) === activeAttempt) {
        this.scheduleAttemptRenewal(attemptId, activeAttempt);
      }
    }
  }

  private stopAttemptRenewal(attemptId: string) {
    const activeAttempt = this.activeAttempts.get(attemptId);
    if (activeAttempt) {
      if (activeAttempt.timer) clearTimeout(activeAttempt.timer);
      this.activeAttempts.delete(attemptId);
    }
    return activeAttempt;
  }

  private keysFor(email: string, ip: string) {
    const canonicalEmail = email.trim().toLowerCase();
    const accountIpKeys = [
      `auth:login:failures:email:${this.hash(canonicalEmail)}`,
      `auth:login:failures:ip:${this.hash(ip)}`,
    ];
    return [
      ...accountIpKeys,
      ...accountIpKeys.map((key) => key.replace(':failures:', ':pending:')),
    ];
  }

  private hash(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }
}
