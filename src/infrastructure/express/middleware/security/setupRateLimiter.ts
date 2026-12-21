import rateLimit, { type RateLimitRequestHandler } from "express-rate-limit";
import type { Config } from "#src/infrastructure/config/config.types.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import { HTTP_TOO_MANY_REQUESTS } from "#src/infrastructure/locales/constants.js";
import { logger } from "#src/infrastructure/logging/logger.js";

export const setupRateLimiter = (config: Config): RateLimitRequestHandler[] => {
  /**
   * Rate limiter for general routes.
   * Limits globally to configurable number of requests per time window.
   */
  const globalLimiter = rateLimit({
    windowMs: config.RATE_WINDOW_MS,
    limit: config.RATE_LIMIT_GLOBAL_MAX,
    keyGenerator: () => "service",
    skip: () => process.env.NODE_ENV === "test",
    handler: (req, res) => {
      logger.logError({
        functionName: "app",
        message: "Rate limit has been exceeded for global use",
      });
      res.status(HTTP_TOO_MANY_REQUESTS).render("main/error-rate-limit.njk", {
        tryAgainMessage: t("pages.error.rateLimitError.tryAgainMessageGlobal"),
        rateLimitMessage: t("pages.error.rateLimitError.globalLimitMessage"),
        config,
      });
    },
  });
  /**
   * Rate limiter for general routes.
   * Limits each IP to a configurable number of requests per time window.
   */
  const perIpLimiter = rateLimit({
    windowMs: config.RATE_WINDOW_MS,
    limit: config.RATE_LIMIT_IP_MAX,
    skip: () => process.env.NODE_ENV === "test",
    handler: (req, res) => {
      logger.logError({
        functionName: "app",
        message: "Rate limit has been exceeded per Ip by user",
      });
      res.status(HTTP_TOO_MANY_REQUESTS).render("main/error-rate-limit.njk", {
        tryAgainMessage: t("pages.error.rateLimitError.tryAgainMessageIp"),
        rateLimitMessage: t("pages.error.rateLimitError.IpLimitMessage"),
        config,
      });
    },
  });

  // Apply the global and per Ip limiter to service requests
  return [perIpLimiter, globalLimiter];
};
