import { createClient, type RedisClientType } from "@redis/client";
import config from "#src/infrastructure/config/config.js";
import { logger } from "#src/infrastructure/logging/logger.js";

export const createRedisClient = (): RedisClientType => {
  const url =
    config.REDIS_AUTH_TOKEN === ""
      ? `redis://${config.REDIS_HOST_NAME}:6379`
      : `rediss://:${encodeURIComponent(config.REDIS_AUTH_TOKEN)}@${config.REDIS_HOST_NAME}:6379`;

  const client: RedisClientType = createClient({
    url,
  });

  client.on("error", (err: unknown) => {
    logger.logError({
      functionName: "createRedisClient",
      message: "Redis client error",
      err,
    });
  });

  return client;
};

let sharedRedisClient: RedisClientType | undefined = undefined;

// One connection shared by the session store and the submission lock.
// Undefined when Redis is disabled, so callers fall back to in-memory implementations.
export const getSharedRedisClient = (): RedisClientType | undefined => {
  if (config.app.environment === "test" || !config.USE_REDIS) {
    return undefined;
  }

  if (sharedRedisClient === undefined) {
    sharedRedisClient = createRedisClient();
    sharedRedisClient.connect().catch((err: unknown) => {
      logger.logError({
        functionName: "getSharedRedisClient",
        message: "Failed to connect to Redis",
        err,
      });
    });
  }

  return sharedRedisClient;
};
