import type { Request, Response } from "express";
import timersPromises from "node:timers/promises";
import type { Formatter } from "#src/utils/Formatter.js";
import {
  CORRESPONDENCE_ADDRESS_SOURCE,
  SUBMISSION_WAIT_POLL_INTERVAL_MS,
  SUBMISSION_WAIT_TIMEOUT_MS,
} from "#src/infrastructure/locales/constants.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import type { SessionHelper } from "#src/adaptors/presenters/utils/SessionHelper.js";
import { reloadSession } from "#src/infrastructure/express/session/sessionConcurrency.js";
import type {
  ClientDeclarationFormData,
  UploadCoronersLetterError,
} from "#src/adaptors/presenters/apply/models/form.types.js";
import type { ConfirmationSessionState } from "#src/use-cases/apply/confirmation/models/confirmationSessionState.types.js";
import {
  BuildCheckYourAnswersUseCase,
  type BuildCheckYourAnswersOutput,
} from "#src/use-cases/apply/confirmation/BuildCheckYourAnswers.useCase.js";
import { ConfirmationSessionStateMapper } from "#src/use-cases/apply/confirmation/ConfirmationSessionState.mapper.js";
import { ValidateApplicationUseCase } from "#src/use-cases/apply/confirmation/ValidateApplication.useCase.js";
import { ValidateClientDeclarationUseCase } from "#src/use-cases/apply/confirmation/ValidateClientDeclaration.useCase.js";
import type { SubmitApplicationUseCase } from "#src/use-cases/apply/confirmation/SubmitApplication.useCase.js";
import { logger } from "#src/infrastructure/logging/logger.js";
import { completeStepAndRedirect } from "#src/adaptors/presenters/utils/journeyStepHelper.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

interface ConfirmationUseCases {
  buildCheckYourAnswers: BuildCheckYourAnswersUseCase;
  validateApplication: ValidateApplicationUseCase;
  validateClientDeclaration: ValidateClientDeclarationUseCase;
  confirmationSessionStateMapper: ConfirmationSessionStateMapper;
}

export class ConfirmationAdaptor {
  formatter: Formatter;
  sessionHelper: SessionHelper;
  buildCheckYourAnswersUseCase: BuildCheckYourAnswersUseCase;
  validateApplicationUseCase: ValidateApplicationUseCase;
  validateClientDeclarationUseCase: ValidateClientDeclarationUseCase;
  submitApplicationUseCase: SubmitApplicationUseCase;
  confirmationSessionStateMapper: ConfirmationSessionStateMapper;

  constructor(
    formatter: Formatter,
    submitApplicationUseCase: SubmitApplicationUseCase,
    sessionHelper: SessionHelper,
    useCases?: Partial<ConfirmationUseCases>,
  ) {
    const resolvedUseCases = this.#resolveUseCases(useCases);
    const {
      buildCheckYourAnswers,
      validateApplication,
      validateClientDeclaration,
      confirmationSessionStateMapper,
    } = resolvedUseCases;

    this.formatter = formatter;
    this.sessionHelper = sessionHelper;
    this.buildCheckYourAnswersUseCase = buildCheckYourAnswers;
    this.validateApplicationUseCase = validateApplication;
    this.validateClientDeclarationUseCase = validateClientDeclaration;
    this.submitApplicationUseCase = submitApplicationUseCase;
    this.confirmationSessionStateMapper = confirmationSessionStateMapper;
  }

  #resolveUseCases(
    useCases?: Partial<ConfirmationUseCases>,
  ): ConfirmationUseCases {
    const defaultValidateClientDeclarationUseCase =
      new ValidateClientDeclarationUseCase();
    const defaultUseCases: ConfirmationUseCases = {
      buildCheckYourAnswers: new BuildCheckYourAnswersUseCase(),
      validateApplication: new ValidateApplicationUseCase(),
      validateClientDeclaration: defaultValidateClientDeclarationUseCase,
      confirmationSessionStateMapper: new ConfirmationSessionStateMapper(),
    };

    if (useCases === undefined) {
      return defaultUseCases;
    }

    const resolvedUseCases: ConfirmationUseCases = {
      ...defaultUseCases,
      ...useCases,
    };

    return resolvedUseCases;
  }

  renderCheckYourAnswers(
    req: Request,
    res: Response,
    params?: { errorSummaries?: UploadCoronersLetterError },
  ): void {
    const {
      locals: { csrfToken },
    } = res;

    const confirmationState = this.#getConfirmationSessionState(req);
    const checkYourAnswersData =
      this.buildCheckYourAnswersUseCase.execute(confirmationState);
    const formattedCheckYourAnswersData =
      this.#toCheckYourAnswersViewModel(checkYourAnswersData);

    res.render("apply/check-your-answers", {
      csrfToken,
      ...formattedCheckYourAnswersData,
      ...(params?.errorSummaries === undefined
        ? {}
        : { errorSummaries: params.errorSummaries }),
    });
  }

  renderClientDeclarationForm(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    res.render("apply/submit/client-declaration", {
      csrfToken,
      providerName: req.session.firmName ?? "",
      clientDetails: {
        firstName: req.session.clientFirstName ?? "",
        lastName: req.session.clientLastName ?? "",
      },
    });
  }

  async processClientDeclarationForm(
    req: Request,
    res: Response,
  ): Promise<void> {
    if (typeof req.session.applicationReferenceNumber === "string") {
      res.redirect("/apply/confirmation/success");
      return;
    }

    const { "client-declaration-confirmation": declarationConfirmation } =
      req.body as ClientDeclarationFormData;
    const sessionState = this.#getConfirmationSessionState(req);
    const result = this.validateClientDeclarationUseCase.execute(
      declarationConfirmation,
    );

    if (result.status === "VALIDATION_FAILED") {
      const {
        locals: { csrfToken },
      } = res;

      res.render("apply/submit/client-declaration", {
        csrfToken,
        providerName: req.session.firmName ?? "",
        clientDetails: {
          firstName: req.session.clientFirstName ?? "",
          lastName: req.session.clientLastName ?? "",
        },
        errorSummaries: result.errorSummaries,
      });
      return;
    }

    const { session } = req;
    const submission = await this.submitApplicationUseCase.execute(
      sessionState,
      `${req.sessionID}:${req.session.applicationId ?? ""}`,
    );
    if (submission.status === "ALREADY_IN_PROGRESS") {
      if (await this.#waitForSubmittedApplication(req)) {
        res.redirect("/apply/confirmation/success");
      } else {
        res.redirect("/apply/confirmation/client-declaration");
      }
      return;
    }

    const { laaReference } = submission;
    logger.logInfo({
      functionName: "confirmation_presenter",
      message: "Application submitted",
      request: req,
      extraContext: {
        event: "application_submitted",
        laa_reference: laaReference,
      },
    });
    const { coronersLetterId } = sessionState;
    await this.sessionHelper.clearFormData(req, {
      keepFileIds: coronersLetterId === undefined ? [] : [coronersLetterId],
    });
    session.applicationReferenceNumber = laaReference;
    completeStepAndRedirect(
      req,
      res,
      "/apply/confirmation/success",
      JOURNEY_TYPES.APPLY,
    );
  }

  processCheckYourAnswersForm(req: Request, res: Response): void {
    const result = this.validateApplicationUseCase.execute(
      this.#getConfirmationSessionState(req),
    );

    if (result.status === "VALIDATION_FAILED") {
      this.renderCheckYourAnswers(req, res, {
        errorSummaries: result.errorSummaries,
      });
      return;
    }

    completeStepAndRedirect(
      req,
      res,
      "/apply/confirmation/client-declaration",
      JOURNEY_TYPES.APPLY,
    );
  }

  async renderConfirmSuccess(req: Request, res: Response): Promise<void> {
    const {
      locals: { csrfToken },
    } = res;
    const { session } = req;

    const applicationReferenceNumber =
      typeof session.applicationReferenceNumber === "string"
        ? session.applicationReferenceNumber
        : "";

    res.render("apply/confirm-success", {
      csrfToken,
      applicationReferenceNumber,
    });
    await this.sessionHelper.clearFormData(req);
    if (applicationReferenceNumber !== "") {
      session.applicationReferenceNumber = applicationReferenceNumber;
    }
  }

  #getConfirmationSessionState(req: Request): ConfirmationSessionState {
    return this.confirmationSessionStateMapper.map(req.session);
  }

  async #waitForSubmittedApplication(req: Request): Promise<boolean> {
    const deadline = Date.now() + SUBMISSION_WAIT_TIMEOUT_MS;
    while (Date.now() < deadline) {
      // eslint-disable-next-line no-await-in-loop -- Each check must see the previous session save.
      await timersPromises.setTimeout(SUBMISSION_WAIT_POLL_INTERVAL_MS);
      // eslint-disable-next-line no-await-in-loop -- Each check must see the previous session save.
      await reloadSession(req);
      if (typeof req.session.applicationReferenceNumber === "string") {
        return true;
      }
    }
    return false;
  }

  #toCheckYourAnswersViewModel(data: BuildCheckYourAnswersOutput): {
    providerDetails: {
      officeId: string;
      officeAddress: string;
    };
    client: {
      clientFirstName: string;
      clientLastName: string;
      clientLastNameAtBirth?: string | null;
      clientDob: string;
      clientNino?: string | null;
      previousApplicationAnswer: string;
      prevLaaReferenceInput?: string | null;
      clientAddress: string;
      clientCorrespondenceAddress: string;
      clientCorrespondenceRecipient: string;
    };
    deceasedDetails: {
      deceasedFirstName: string;
      deceasedLastName: string;
      dateOfBirth: string;
      dateOfDeath: string;
      deceasedClientRelationship: string;
      deceasedCoronerReference: string;
      deceasedFurtherInformation?: string | null;
    };
    proceeding: ReturnType<Formatter["formatSelectedIntoTableRows"]> | null;
    publicAuthorities: ReturnType<Formatter["formatIntoTableRows"]>;
    coronersLetterFileName: string;
  } {
    return {
      providerDetails: {
        officeId: data.providerDetails.officeId ?? "",
        officeAddress: data.providerDetails.officeAddress ?? "",
      },
      client: this.#buildClientViewModel(data),
      deceasedDetails: this.#buildDeceasedDetailsViewModel(data),
      proceeding:
        data.proceeding === undefined
          ? null
          : this.formatter.formatSelectedIntoTableRows(data.proceeding),
      publicAuthorities: this.formatter.formatIntoTableRows(
        data.publicAuthorities,
      ),
      coronersLetterFileName: data.coronersLetterFileName ?? "",
    };
  }

  #buildClientViewModel(data: BuildCheckYourAnswersOutput): {
    clientFirstName: string;
    clientLastName: string;
    clientLastNameAtBirth?: string | null;
    clientDob: string;
    clientNino?: string | null;
    previousApplicationAnswer: string;
    prevLaaReferenceInput?: string | null;
    clientAddress: string;
    clientCorrespondenceAddress: string;
    clientCorrespondenceRecipient: string;
  } {
    const clientAddress = this.#getClientAddressSummary(data);
    const clientPostcode = this.#getClientPostcodeSummary(data);

    return {
      clientFirstName: data.client.clientFirstName ?? "",
      clientLastName: data.client.clientLastName ?? "",
      clientLastNameAtBirth: data.client.clientLastNameAtBirth,
      clientDob: this.#createDateString(
        data.client.clientDobDay,
        data.client.clientDobMonth,
        data.client.clientDobYear,
      ),
      clientNino: data.client.clientNino,
      previousApplicationAnswer: this.formatter.formatYesNoDontKnow(
        data.client.previousApplicationAnswer,
      ),
      prevLaaReferenceInput: data.client.prevLaaReferenceInput,
      clientAddress: `${clientAddress} ${clientPostcode}`,
      clientCorrespondenceAddress:
        this.#getClientCorrespondenceAddressSummary(data),
      clientCorrespondenceRecipient:
        data.client.clientCorrespondenceRecipient?.recipientName ??
        t("pages.apply.clientDetails.correspondenceRecipient.noHint"),
    };
  }

  #buildDeceasedDetailsViewModel(data: BuildCheckYourAnswersOutput): {
    deceasedFirstName: string;
    deceasedLastName: string;
    dateOfBirth: string;
    dateOfDeath: string;
    deceasedClientRelationship: string;
    deceasedCoronerReference: string;
    deceasedFurtherInformation?: string | null;
  } {
    return {
      deceasedFirstName: data.deceasedDetails.deceasedFirstName ?? "",
      deceasedLastName: data.deceasedDetails.deceasedLastName ?? "",
      dateOfBirth: this.#createDateString(
        data.deceasedDetails.dateOfBirthDay,
        data.deceasedDetails.dateOfBirthMonth,
        data.deceasedDetails.dateOfBirthYear,
      ),
      dateOfDeath: this.#createDateString(
        data.deceasedDetails.dateOfDeathDay,
        data.deceasedDetails.dateOfDeathMonth,
        data.deceasedDetails.dateOfDeathYear,
      ),
      deceasedClientRelationship:
        data.deceasedDetails.deceasedClientRelationship ?? "",
      deceasedCoronerReference:
        data.deceasedDetails.deceasedCoronerReference ?? "",
      deceasedFurtherInformation:
        data.deceasedDetails.deceasedFurtherInformation,
    };
  }

  #createDateString(day?: string, month?: string, year?: string): string {
    return typeof day === "string" &&
      typeof month === "string" &&
      typeof year === "string"
      ? `${day.trim()}/${month.trim()}/${year.trim()}`
      : "";
  }

  #createAddressString(
    addressLine1?: string,
    addressLine2?: string,
    townOrCity?: string,
    county?: string,
  ): string {
    return `${addressLine1 ?? ""}${addressLine2 ?? " "} ${townOrCity ?? ""} ${county ?? ""}`;
  }

  #getClientAddressSummary(data: BuildCheckYourAnswersOutput): string {
    const { client } = data;
    const { clientHasNoFixedAbode, clientHomeAddress } = client;

    if (clientHasNoFixedAbode === true) {
      return t("pages.apply.checkYourAnswers.values.noFixedAbode");
    }

    if (clientHomeAddress === null || clientHomeAddress === undefined) {
      return "";
    }

    return this.#createAddressString(
      clientHomeAddress.addressLine1,
      clientHomeAddress.addressLine2 ?? undefined,
      clientHomeAddress.townOrCity,
      clientHomeAddress.county ?? undefined,
    );
  }

  #getClientPostcodeSummary(data: BuildCheckYourAnswersOutput): string {
    const { client } = data;
    const { clientHasNoFixedAbode, clientHomeAddress } = client;

    if (clientHasNoFixedAbode === true) {
      return "";
    }

    if (clientHomeAddress === null || clientHomeAddress === undefined) {
      return "";
    }

    return clientHomeAddress.postcode;
  }

  #getClientCorrespondenceAddressSummary(
    data: BuildCheckYourAnswersOutput,
  ): string {
    const { client } = data;
    const {
      clientCorrespondenceAddressSource: source,
      clientCorrespondenceAddress: correspondenceAddress,
    } = client;

    if (source === CORRESPONDENCE_ADDRESS_SOURCE.USE_CLIENT_HOME_ADDRESS) {
      return t("pages.apply.checkYourAnswers.values.sameAsHomeAddress");
    }

    if (source === CORRESPONDENCE_ADDRESS_SOURCE.USE_PROVIDER_ADDRESS) {
      return t(
        "pages.apply.clientDetails.correspondenceAddressSource.providerAddressLabel",
      );
    }

    if (correspondenceAddress === null || correspondenceAddress === undefined) {
      return "";
    }

    const addressString = this.#createAddressString(
      correspondenceAddress.addressLine1,
      correspondenceAddress.addressLine2 ?? undefined,
      correspondenceAddress.townOrCity,
      correspondenceAddress.county ?? undefined,
    );

    return `${addressString} ${correspondenceAddress.postcode}`.trim();
  }
}
