import type { Request, Response, Router } from "express";
import type { ConfirmationAdaptor } from "#src/adaptors/presenters/apply/Confirmation/Confirmation.adaptor.js";

export function createConfirmationRouter(
  confirmationRouter: Router,
  confirmationAdaptor: ConfirmationAdaptor,
): Router {
  confirmationRouter.get(
    "/check-your-answers",
    (req: Request, res: Response): void => {
      confirmationAdaptor.renderCheckYourAnswers(req, res);
    },
  );

  confirmationRouter.post(
    "/check-your-answers",
    (req: Request, res: Response): void => {
      confirmationAdaptor.processCheckYourAnswersForm(req, res);
    },
  );

  confirmationRouter.get(
    "/confirmation/client-declaration",
    (req: Request, res: Response): void => {
      confirmationAdaptor.renderClientDeclarationForm(req, res);
    },
  );

  confirmationRouter.post(
    "/confirmation/client-declaration",
    async (req: Request, res: Response): Promise<void> => {
      await confirmationAdaptor.processClientDeclarationForm(req, res);
    },
  );

  confirmationRouter.get(
    "/confirmation/success",
    async (req: Request, res: Response): Promise<void> => {
      await confirmationAdaptor.renderConfirmSuccess(req, res);
    },
  );

  return confirmationRouter;
}
