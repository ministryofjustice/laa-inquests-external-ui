import type { Request, Response, Router } from "express";
import type { NumberOfCounselAdaptor } from "#src/adaptors/presenters/claim/NumberOfCounsel/NumberOfCounsel.adaptor.js";
import type { CounselPayConfirmationAdaptor } from "#src/adaptors/presenters/claim/CounselPayConfirmation/CounselPayConfirmation.adaptor.js";

export function createCounselRouter(
  counselRouter: Router,
  numberOfCounselAdaptor: NumberOfCounselAdaptor,
  counselPayConfirmationAdaptor: CounselPayConfirmationAdaptor,
): Router {
  counselRouter.get(
    "/number-of-counsel",
    (req: Request, res: Response): void => {
      numberOfCounselAdaptor.renderForm(req, res);
    },
  );

  counselRouter.post(
    "/number-of-counsel",
    (req: Request, res: Response): void => {
      numberOfCounselAdaptor.processForm(req, res);
    },
  );

  counselRouter.get(
    "/counsel-pay-confirmation",
    (req: Request, res: Response): void => {
      counselPayConfirmationAdaptor.renderForm(req, res);
    },
  );

  counselRouter.post(
    "/counsel-pay-confirmation",
    (req: Request, res: Response): void => {
      counselPayConfirmationAdaptor.processForm(req, res);
    },
  );

  return counselRouter;
}
