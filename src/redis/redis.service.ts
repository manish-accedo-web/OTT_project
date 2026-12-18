
import {
  Injectable,
  OnModuleDestroy,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import  { Redis } from 'ioredis';
import type { Redis as RedisClient } from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client: RedisClient;

  constructor(configService: ConfigService) {
    this.client = new Redis({
      host: process.env.REDIS_HOST as string,
      port: process.env.REDIS_PORT ? parseInt(process.env.REDIS_PORT, 10) : undefined,
      password:
        process.env.REDIS_PASSWORD || undefined,
      maxRetriesPerRequest: 3,
    });
  }

  async set(
    key: string,
    value: string,
    ttl: number,
  ): Promise<void> {
    await this.client.set(key, value, 'EX', ttl);
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async del(key: string): Promise<number> {
    return this.client.del(key);
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.quit();
  }

  //atomic operation to rotate session keys

  async rotateSession(
    oldKey: string,
    oldHash: string,
    newKey: string,
    newHash: string,
    ttl: number,
  ): Promise<boolean> {
    const script = `
      local currentHash = redis.call('GET', KEYS[1])

      if not currentHash or currentHash ~= ARGV[1] then
        return 0
      end

      redis.call('DEL', KEYS[1])

      redis.call(
        'SET',
        KEYS[2],
        ARGV[2],
        'EX',
        ARGV[3]
      )

      return 1
    `;

    const result = await this.client.eval(
      script,
      2,
      oldKey,
      newKey,
      oldHash,
      newHash,
      ttl.toString(),
    );

    return result === 1;
  }

  //atomic operation to revoke session keys
  async revokeSession(
  key: string,
  tokenHash: string,
    ): Promise<boolean> {
    const script = `
        local storedHash = redis.call('GET', KEYS[1])

        if not storedHash or storedHash ~= ARGV[1] then
        return 0
        end

        redis.call('DEL', KEYS[1])
        return 1
    `;

    const result = await this.client.eval(
        script,
        1,
        key,
        tokenHash,
    );

    return result === 1;
    }

}
