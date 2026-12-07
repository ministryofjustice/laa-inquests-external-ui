import type { NextFunction, Request, Response } from "express";
import { logger } from "#src/infrastructure/logging/logger.js";
import { isApplicationError } from "#src/use-cases/common/ApplicationError.js";
import {
  HTTP_INTERNAL_SERVER_ERROR,
  HTTP_NOT_FOUND,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

const getRequestRoutePath = (req: Request): string => {
  const route = req.route as { path?: unknown } | undefined;
  if (route !== undefined && typeof route.path === "string") {
    return route.path;
  }

  return req.path;
};

const handleRouteNotFound = (req: Request, res: Response): void => {
  logger.logWarn({
    functionName: "route_not_found_middleware",
    message: "Route not found",
    request: req,
    extraContext: {
      event: "route_not_found",
      route: getRequestRoutePath(req),
      method: req.method,
      status_code: HTTP_NOT_FOUND,
    },
  });

  res.status(HTTP_NOT_FOUND).render("main/error", {
    status: HTTP_NOT_FOUND,
    message: t("pages.error.notFound"),
  });
};

const handleServerErrors = (
  err: unknown,
  req: Request,
  res: Response,
  _: NextFunction,
): void => {
  logger.logError({
    functionName: "server_error_middleware",
    message: "Internal Server Error",
    err,
    request: req,
    extraContext: {
      event: "http_request_failed",
      error_type: isApplicationError(err) ? err.type : "UNKNOWN",
      ...(isApplicationError(err)
        ? { operation: err.operation, retryable: err.retryable }
        : {}),
      route: getRequestRoutePath(req),
      method: req.method,
      status_code: HTTP_INTERNAL_SERVER_ERROR,
    },
  });
  res.status(HTTP_INTERNAL_SERVER_ERROR).render("main/error", {
    status: HTTP_INTERNAL_SERVER_ERROR,
    message: t("pages.error.internalServerError"),
  });
};

export { handleRouteNotFound, handleServerErrors };
