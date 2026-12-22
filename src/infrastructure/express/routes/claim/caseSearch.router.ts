import type { Request, Response, Router } from "express";
import type { CaseSearchAdaptor } from "#src/adaptors/presenters/claim/CaseSearch/CaseSearch.adaptor.js";

export function createCaseSearchRouter(
  caseSearchRouter: Router,
  caseSearchAdaptor: CaseSearchAdaptor,
): Router {
  caseSearchRouter.get("/search", (req: Request, res: Response): void => {
    caseSearchAdaptor.renderForm(req, res);
  });

  caseSearchRouter.post("/search", (req: Request, res: Response): void => {
    caseSearchAdaptor.processForm(req, res);
  });

  caseSearchRouter.get(
    "/results",
    async (req: Request, res: Response): Promise<void> => {
      await caseSearchAdaptor.renderResults(req, res);
    },
  );

  caseSearchRouter.get(
    "/results/select/:laaReference",
    async (req: Request, res: Response): Promise<void> => {
      await caseSearchAdaptor.selectCase(req, res);
    },
  );

  return caseSearchRouter;
}
