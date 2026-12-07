import type { Request, Response } from "express";
import type { SessionHelper } from "#src/infrastructure/express/session/sessionHelpers.js";
import type { TypedRequestBody } from "#src/infrastructure/express/index.types.js";
import type { JourneyExitHelper } from "#src/adaptors/presenters/utils/JourneyExit.helper.js";
import type { WhatDoYouWantToDoFormData } from "../apply/models/form.types.js";

export class HomeAdaptor {
  readonly #sessionHelper: SessionHelper;
  readonly #journeyExitHelper: JourneyExitHelper;

  constructor(
    sessionHelper: SessionHelper,
    journeyExitHelper: JourneyExitHelper,
  ) {
    this.#sessionHelper = sessionHelper;
    this.#journeyExitHelper = journeyExitHelper;
  }

  async renderHome(req: Request, res: Response): Promise<void> {
    const {
      locals: { csrfToken },
    } = res;

    await this.#journeyExitHelper.exit(req, "ALL", () => {
      this.#sessionHelper.clearFormData(req);
    });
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
            text: "Select what you need to do",
          },
        },
      };
      res.render("main/index", renderOptions);
    }
  }
}
