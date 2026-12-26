import { describe, expect, it, vi } from 'vitest';
import {
  generateRandomToken,
  generateUuid,
  hashPassword,
  sha256,
  verifyPassword,
} from '../../src/utils/crypto';
import { addSeconds, isExpired, nowIso } from '../../src/utils/date';
import { buildPaginationMeta, parsePagination } from '../../src/utils/pagination';
import { withRetry } from '../../src/utils/retry';

describe('Helper Utilities', () => {
  describe('pagination', () => {
    it('parses defaults and clamps maxLimit', () => {
      const result = parsePagination({ page: '2', limit: '500', sortBy: 'invalid', sortOrder: 'ASC' }, {
        maxLimit: 50,
        allowedSortFields: ['created_at', 'name'],
      });

      expect(result).toEqual({
        page: 2,
        limit: 50,
        offset: 50,
        sortBy: 'created_at',
        sortOrder: 'asc',
      });
    });

    it('builds accurate pagination metadata', () => {
      const meta = buildPaginationMeta(45, 2, 20);
      expect(meta).toEqual({
        page: 2,
        limit: 20,
        total: 45,
        totalPages: 3,
        hasNextPage: true,
        hasPrevPage: true,
      });
    });
  });

  describe('crypto', () => {
    it('hashes and verifies passwords', async () => {
      const hash = await hashPassword('StrongPass123!');
      expect(hash).not.toBe('StrongPass123!');
      expect(await verifyPassword('StrongPass123!', hash)).toBe(true);
      expect(await verifyPassword('WrongPass!', hash)).toBe(false);
    });

    it('produces deterministic sha256 and unique tokens/uuids', () => {
      expect(sha256('hello')).toBe(sha256('hello'));
      expect(sha256('hello')).not.toBe(sha256('world'));
      expect(generateRandomToken(16)).toHaveLength(32);
      expect(generateUuid()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
    });
  });

  describe('date', () => {
    it('computes ISO timestamps and expiry correctly', () => {
      expect(() => new Date(nowIso())).not.toThrow();
      const past = addSeconds(new Date(), -10);
      const future = addSeconds(new Date(), 60);
      expect(isExpired(past)).toBe(true);
      expect(isExpired(future)).toBe(false);
    });
  });

  describe('retry', () => {
    it('retries failing operation and succeeds', async () => {
      const fn = vi
        .fn<() => Promise<string>>()
        .mockRejectedValueOnce(new Error('transient'))
        .mockResolvedValueOnce('recovered');

      const result = await withRetry(fn, { maxRetries: 2, baseDelayMs: 5 });
      expect(result).toBe('recovered');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('stops immediately when shouldRetry returns false', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('fatal'));
      await expect(
        withRetry(fn, {
          maxRetries: 3,
          baseDelayMs: 5,
          shouldRetry: () => false,
        }),
      ).rejects.toThrow('fatal');
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });
});
