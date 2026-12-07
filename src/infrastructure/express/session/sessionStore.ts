import { RedisStore } from "connect-redis";
import type { Store } from "express-session";
import { getSharedRedisClient } from "#src/infrastructure/express/session/redisClient.js";

// Returns undefined when Redis is disabled so express-session falls back to its in-memory store.
export const createSessionStore = (): Store | undefined => {
  const client = getSharedRedisClient();
  if (client === undefined) {
    return undefined;
  }

  return new RedisStore({ client, prefix: "inquests:sess:" });
};
