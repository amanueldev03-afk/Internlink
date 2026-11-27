import { ConfigService } from '@nestjs/config';
import { AuthRateLimitService } from './auth-rate-limit.service';

/* global jest */
describe('AuthRateLimitService', () => {
  const createService = () => {
    const service = new AuthRateLimitService({
      get: () => 'redis://127.0.0.1:1',
    } as unknown as ConfigService);
    const redis = service['redis'];
    redis.disconnect();
    const evalCommand = jest.spyOn(redis, 'eval').mockResolvedValue(0);
    return { service, evalCommand };
  };

  it('uses the same email keys for case and whitespace variants', async () => {
    const { service, evalCommand } = createService();

    try {
      await service.startAttempt(' New@Example.com ', '127.0.0.1');
      await service.startAttempt('new@example.com', '127.0.0.1');

      expect(evalCommand.mock.calls[0].slice(2, 6)).toEqual(evalCommand.mock.calls[1].slice(2, 6));
    } finally {
      service.onModuleDestroy();
    }
  });

  it('renews an active login reservation before its expiry', async () => {
    jest.useFakeTimers();
    const { service, evalCommand } = createService();
    evalCommand.mockResolvedValueOnce(0).mockResolvedValueOnce(1).mockResolvedValueOnce(1);

    try {
      const attemptId = await service.startAttempt('student@example.com', '127.0.0.1');
      await jest.advanceTimersByTimeAsync(20_000);

      expect(evalCommand).toHaveBeenCalledTimes(2);
      const renewalScript = evalCommand.mock.calls[1][0];
      expect(renewalScript).toContain("redis.call('ZSCORE'");
      expect(renewalScript.indexOf("redis.call('ZSCORE'")).toBeLessThan(
        renewalScript.indexOf("redis.call('ZADD'"),
      );

      await service.removePendingAttempt('student@example.com', '127.0.0.1', attemptId);
      await jest.advanceTimersByTimeAsync(60_000);
      expect(evalCommand).toHaveBeenCalledTimes(3);
    } finally {
      service.onModuleDestroy();
      jest.useRealTimers();
    }
  });

  it('stops renewal and rejects completion when a pending lease is expired', async () => {
    jest.useFakeTimers();
    const { service, evalCommand } = createService();
    evalCommand.mockResolvedValueOnce(0).mockResolvedValueOnce(0);

    try {
      const attemptId = await service.startAttempt('student@example.com', '127.0.0.1');
      await jest.advanceTimersByTimeAsync(20_000);
      const renewalScript = evalCommand.mock.calls[1][0];
      expect(renewalScript).toContain("redis.call('ZSCORE'");
      expect(renewalScript).toContain('return 0');

      await jest.advanceTimersByTimeAsync(20_000);
      expect(evalCommand).toHaveBeenCalledTimes(2);

      await expect(
        service.clearFailures('student@example.com', '127.0.0.1', attemptId),
      ).rejects.toThrow('Login attempt reservation expired before completion');
      const completionScript = evalCommand.mock.calls[2][0];
      expect(completionScript).toContain("redis.call('ZSCORE'");
      expect(completionScript).toContain('pendingTtl');
    } finally {
      service.onModuleDestroy();
      jest.useRealTimers();
    }
  });

  it('clears account failures and pending reservations without clearing shared IP failures', async () => {
    const { service, evalCommand } = createService();
    evalCommand.mockResolvedValueOnce(0).mockResolvedValueOnce(1);

    try {
      const attemptId = await service.startAttempt('student@example.com', '127.0.0.1');
      await service.clearFailures('student@example.com', '127.0.0.1', attemptId);

      const [script, keyCount, emailFailures, ipFailures, emailPending, ipPending] =
        evalCommand.mock.calls[1];
      expect(keyCount).toBe(4);
      expect(script).toContain("redis.call('DEL', KEYS[1])");
      expect(script).not.toContain("redis.call('DEL', KEYS[2])");
      expect(emailFailures).toContain(':failures:email:');
      expect(ipFailures).toContain(':failures:ip:');
      expect(emailPending).toContain(':pending:email:');
      expect(ipPending).toContain(':pending:ip:');
    } finally {
      service.onModuleDestroy();
    }
  });

  it('rejects login success if its pending reservation has expired', async () => {
    const { service, evalCommand } = createService();
    evalCommand.mockResolvedValueOnce(0).mockResolvedValueOnce(0);

    try {
      const attemptId = await service.startAttempt('student@example.com', '127.0.0.1');
      await expect(
        service.clearFailures('student@example.com', '127.0.0.1', attemptId),
      ).rejects.toThrow('Login attempt reservation expired before completion');
    } finally {
      service.onModuleDestroy();
    }
  });
});
