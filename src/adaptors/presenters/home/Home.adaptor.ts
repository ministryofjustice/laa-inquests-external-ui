import type { Request, Response } from "express";
import type { TypedRequestBody } from "#src/infrastructure/express/index.types.js";
import type { SessionFileCleaner } from "#src/adaptors/presenters/utils/SessionFileCleaner.js";
import type { WhatDoYouWantToDoFormData } from "../apply/models/form.types.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

export class HomeAdaptor {
  readonly #sessionFileCleaner: SessionFileCleaner;

  constructor(sessionFileCleaner: SessionFileCleaner) {
    this.#sessionFileCleaner = sessionFileCleaner;
  }

  async renderHome(req: Request, res: Response): Promise<void> {
    const {
      locals: { csrfToken },
    } = res;

    await this.#sessionFileCleaner.clearFormDataAndDeleteEvidenceFiles(req);
    res.render("main/index", { csrfToken });
  }

  processForm(
    req: TypedRequestBody<Partial<WhatDoYouWantToDoFormData>>,
    res: Response,
  ): void {
    const {
      locals: { csrfToken },
    } = res;
    const {
      body: { "what-do-you-want-to-do-option": selection },
    } = req;
    if (selection === "Apply") {
      res.redirect("/apply");
    } else if (selection === "Claim") {
      res.redirect("/claim");
    } else {
      const renderOptions = {
        csrfToken,
        errorSummaries: {
          noJourneySelected: {
            text: t("forms.home.errors.NO_JOURNEY_SELECTED"),
          },
        },
      };
      res.render("main/index", renderOptions);
    }
  }
}
