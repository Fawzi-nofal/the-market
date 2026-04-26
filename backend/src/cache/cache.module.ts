import { Module, Global, Injectable, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

export const REDIS = 'REDIS';

@Injectable()
export class CacheService {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  async getOrSet<T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> {
    try {
      const v = await this.redis.get(key);
      if (v) return JSON.parse(v);
    } catch {}
    const data = await fn();
    try {
      await this.redis.setex(key, ttl, JSON.stringify(data));
    } catch {}
    return data;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const v = await this.redis.get(key);
      return v ? JSON.parse(v) : null;
    } catch {
      return null;
    }
  }

  async set(key: string, value: any, ttl?: number) {
    try {
      const s = JSON.stringify(value);
      if (ttl) await this.redis.setex(key, ttl, s);
      else await this.redis.set(key, s);
    } catch {}
  }

  async del(key: string) {
    try {
      await this.redis.del(key);
    } catch {}
  }

  async invalidatePattern(pattern: string) {
    try {
      const keys = await this.redis.keys(pattern);
      if (keys.length) await this.redis.del(...keys);
    } catch {}
  }

  async getCart(userId: string): Promise<Record<string, number>> {
    try {
      const d = await this.redis.hgetall(`cart:${userId}`);
      return Object.fromEntries(
        Object.entries(d || {}).map(([k, v]) => [k, parseInt(v, 10)])
      );
    } catch {
      return {};
    }
  }

  async setCartItem(userId: string, productId: string, qty: number) {
    try {
      if (qty <= 0) await this.redis.hdel(`cart:${userId}`, productId);
      else await this.redis.hset(`cart:${userId}`, productId, qty.toString());
      await this.redis.expire(`cart:${userId}`, 86400);
    } catch {}
  }

  async clearCart(userId: string) {
    try {
      await this.redis.del(`cart:${userId}`);
    } catch {}
  }
}

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => {
        const client = new Redis(cfg.get('REDIS_URL', 'redis://localhost:6379'), {
          retryStrategy: (t) => Math.min(t * 100, 3000),
          maxRetriesPerRequest: 3,
          lazyConnect: true,
        });
        client.on('error', (e) => console.warn('Redis:', e.message));
        return client;
      },
    },
    CacheService,
  ],
  exports: [CacheService, REDIS],
})
export class CacheModule {}