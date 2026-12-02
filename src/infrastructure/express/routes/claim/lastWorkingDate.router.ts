import type { Request, Response, Router } from "express";
import type { LastWorkingDateAdaptor } from "#src/adaptors/presenters/claim/LastWorkingDate/LastWorkingDate.adaptor.js";

export function createLastWorkingDateRouter(
  lastWorkingDateRouter: Router,
  lastWorkingDateAdaptor: LastWorkingDateAdaptor,
): Router {
  lastWorkingDateRouter.get(
    "/end-date",
    (req: Request, res: Response): void => {
      lastWorkingDateAdaptor.renderForm(req, res);
    },
  );

  lastWorkingDateRouter.post(
    "/end-date",
    (req: Request, res: Response): void => {
      lastWorkingDateAdaptor.processForm(req, res);
    },
  );

  return lastWorkingDateRouter;
}
