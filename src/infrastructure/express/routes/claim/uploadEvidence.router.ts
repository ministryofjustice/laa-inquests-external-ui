import type { Request, Response, Router } from "express";
import type { UploadEvidenceAdaptor } from "#src/adaptors/presenters/claim/UploadEvidence/UploadEvidence.adaptor.js";
import type { DownloadEvidenceAdaptor } from "#src/adaptors/presenters/claim/DownloadEvidence/DownloadEvidence.adaptor.js";
import { registerFileUploadRoutes } from "./fileUploadRoutes.shared.js";

export function createUploadEvidenceRouter(
  uploadEvidenceRouter: Router,
  uploadEvidenceAdaptor: UploadEvidenceAdaptor,
  downloadEvidenceAdaptor: DownloadEvidenceAdaptor,
): Router {
  return registerFileUploadRoutes(uploadEvidenceRouter, {
    basePath: "/upload-evidence",
    renderForm: (req: Request, res: Response): void => {
      uploadEvidenceAdaptor.renderForm(req, res);
    },
    processForm: (req: Request, res: Response): void => {
      uploadEvidenceAdaptor.processForm(req, res);
    },
    processUpload: async (req: Request, res: Response): Promise<void> => {
      await uploadEvidenceAdaptor.processEvidenceUpload(req, res);
    },
    processDelete: async (req: Request, res: Response): Promise<void> => {
      await uploadEvidenceAdaptor.processEvidenceDelete(req, res);
    },
    viewFile: async (req: Request, res: Response): Promise<void> => {
      await downloadEvidenceAdaptor.viewEvidence(req, res);
    },
    downloadFile: async (req: Request, res: Response): Promise<void> => {
      await downloadEvidenceAdaptor.downloadEvidence(req, res);
    },
  });
}
