import type { Request, Response, Router } from "express";
import type { UploadClaimCostTemplateAdaptor } from "#src/adaptors/presenters/claim/UploadClaimCostTemplate/UploadClaimCostTemplate.adaptor.js";
import { registerFileUploadRoutes } from "./fileUploadRoutes.shared.js";

export function createUploadClaimCostTemplateRouter(
  uploadClaimCostTemplateRouter: Router,
  uploadClaimCostTemplateAdaptor: UploadClaimCostTemplateAdaptor,
): Router {
  return registerFileUploadRoutes(uploadClaimCostTemplateRouter, {
    basePath: "/upload-claim-cost-template",
    renderForm: (req: Request, res: Response): void => {
      uploadClaimCostTemplateAdaptor.renderForm(req, res);
    },
    processForm: (req: Request, res: Response): void => {
      uploadClaimCostTemplateAdaptor.processForm(req, res);
    },
    processUpload: async (req: Request, res: Response): Promise<void> => {
      await uploadClaimCostTemplateAdaptor.processTemplateUpload(req, res);
    },
    processDelete: async (req: Request, res: Response): Promise<void> => {
      await uploadClaimCostTemplateAdaptor.processTemplateDelete(req, res);
    },
  });
}
