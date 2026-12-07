import type { Request, Response, NextFunction } from "express";
import { promisify } from "node:util";
import type { AuthPort } from "#src/ports/auth/Auth.port.js";
import { startSessionLifetime } from "#src/infrastructure/express/session/sessionExpiry.js";
import config from "#src/infrastructure/config/config.js";
import {
  type AuthFailureReason,
  logAuthLoginFailed,
  logSessionCreated,
  logSessionIdRotated,
  logSessionTerminated,
} from "#src/infrastructure/express/session/sessionAudit.js";
import { hashSessionId } from "#src/infrastructure/express/session/sessionHash.js";
import {
  AUTH_FAILURE_REASONS,
  HTTP_BAD_REQUEST,
  SESSION_TERMINATION_REASONS,
} from "#src/infrastructure/locales/constants.js";
import en from "#src/infrastructure/locales/en.json" with { type: "json" };
import type { JourneyExitHelper } from "#src/adaptors/presenters/utils/JourneyExit.helper.js";

const CALLBACK_FUNCTION_NAME = "auth_adaptor_callback";
const LOGOUT_FUNCTION_NAME = "auth_adaptor_logout";

export interface AuthRedirectSettings {
  redirectUri: string;
  postLogoutUri: string;
  authScopes: string[];
}

export class AuthAdaptor {
  constructor(
    private readonly authPort: AuthPort,
    private readonly redirectSettings: AuthRedirectSettings,
    private readonly journeyExitHelper: JourneyExitHelper,
  ) {}

  async login(_req: Request, res: Response): Promise<void> {
    const url = await this.authPort.getAuthCodeUrl(
      this.redirectSettings.authScopes,
      this.redirectSettings.redirectUri,
    );
    res.redirect(url);
  }

  async callback(req: Request, res: Response): Promise<void> {
    const code =
      typeof req.query.code === "string" ? req.query.code : undefined;
    if (code === undefined || code === "" || req.query.error !== undefined) {
      const reason =
        req.query.error === undefined
          ? AUTH_FAILURE_REASONS.MISSING_CODE
          : AUTH_FAILURE_REASONS.IDP_ERROR;
      logAuthLoginFailed(req, CALLBACK_FUNCTION_NAME, reason, req.query.error);
      res.status(HTTP_BAD_REQUEST).render("main/error", {
        status: HTTP_BAD_REQUEST,
        message: en.pages.error.invalidRequest,
      });
      return;
    }

    const user = await this.#failAs(
      req,
      AUTH_FAILURE_REASONS.TOKEN_ACQUISITION_FAILED,
      async () =>
        await this.authPort.acquireTokenByCode(
          code,
          this.redirectSettings.authScopes,
          this.redirectSettings.redirectUri,
        ),
    );
    const previousSessionHash = hashSessionId(req.sessionID);
    const previousSessionAuthenticated = req.session.userId !== undefined;
    await this.#failAs(
      req,
      AUTH_FAILURE_REASONS.SESSION_REGENERATION_FAILED,
      async () => {
        await this.#regenerateSession(req);
      },
    );
    logSessionIdRotated(
      req,
      CALLBACK_FUNCTION_NAME,
      previousSessionHash,
      previousSessionAuthenticated,
    );
    const { session } = req;
    await this.#failAs(
      req,
      AUTH_FAILURE_REASONS.INVALID_CREDENTIAL_EXPIRY,
      () => {
        startSessionLifetime(session, user.accessTokenExpiresOn, Date.now());
      },
    );
    Object.assign(session, {
      userId: user.userId,
      firmId: user.firmId,
      firmName: user.firmName,
      userOfficeAccounts: user.userOfficeAccounts,
      providerEmail: user.providerEmail,
      accessToken: user.accessToken,
      roles: user.roles,
    });
    session.user = { name: user.userName };
    logSessionCreated(req, CALLBACK_FUNCTION_NAME, "entra");
    res.redirect("/");
  }

  logout(req: Request, res: Response, next: NextFunction): void {
    const wasAuthenticated = req.session.userId !== undefined;
    const sessionHash = hashSessionId(req.sessionID);
    const discardUnsubmittedUploads = this.journeyExitHelper.snapshot(
      req,
      "ALL",
    );
    req.session.destroy((err) => {
      res.clearCookie(config.session.name);
      if (err !== undefined && err !== null) {
        next(err);
        return;
      }

      if (wasAuthenticated) {
        logSessionTerminated(
          req,
          LOGOUT_FUNCTION_NAME,
          sessionHash,
          SESSION_TERMINATION_REASONS.USER_LOGOUT,
        );
      }

      const url = `https://login.microsoftonline.com/common/oauth2/v2.0/logout?post_logout_redirect_uri=${this.redirectSettings.postLogoutUri}`;
      discardUnsubmittedUploads()
        .then(() => {
          res.redirect(url);
        })
        .catch(next);
    });
  }

  // Records the audit failure and rethrows so the error middleware still owns the response.
  async #failAs<Result>(
    req: Request,
    reason: AuthFailureReason,
    step: () => Result | Promise<Result>,
  ): Promise<Result> {
    try {
      return await step();
    } catch (err: unknown) {
      logAuthLoginFailed(req, CALLBACK_FUNCTION_NAME, reason);
      throw err;
    }
  }

  // Prevents session fixation by issuing a new session id at login.
  async #regenerateSession(req: Request): Promise<void> {
    await promisify((callback: (err: unknown) => void): void => {
      req.session.regenerate(callback);
    })();
  }
}
