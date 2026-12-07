import type { Request, Response } from "express";
import type { Formatter } from "#src/utils/Formatter.js";
import { CORRESPONDENCE_ADDRESS_SOURCE } from "#src/infrastructure/locales/constants.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import type { ApplySubmitPort } from "#src/ports/source/inquests-api/SubmitApplication.port.js";
import type { SessionHelper } from "#src/infrastructure/express/session/sessionHelpers.js";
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
import { SubmitApplicationUseCase } from "#src/use-cases/apply/confirmation/SubmitApplication.useCase.js";
import { logger } from "#src/infrastructure/logging/logger.js";
import { completeStepAndRedirect } from "#src/adaptors/presenters/utils/journeyStepHelper.js";
import { releaseSubmittedUploads } from "#src/adaptors/presenters/utils/journeyUploads.js";

interface ConfirmationUseCases {
  buildCheckYourAnswers: BuildCheckYourAnswersUseCase;
  validateApplication: ValidateApplicationUseCase;
  validateClientDeclaration: ValidateClientDeclarationUseCase;
  submitApplication: SubmitApplicationUseCase;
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
    applySubmitPort: ApplySubmitPort,
    sessionHelper: SessionHelper,
    useCases?: Partial<ConfirmationUseCases>,
  ) {
    const resolvedUseCases = this.#resolveUseCases(applySubmitPort, useCases);
    const {
      buildCheckYourAnswers,
      validateApplication,
      validateClientDeclaration,
      submitApplication,
      confirmationSessionStateMapper,
    } = resolvedUseCases;

    this.formatter = formatter;
    this.sessionHelper = sessionHelper;
    this.buildCheckYourAnswersUseCase = buildCheckYourAnswers;
    this.validateApplicationUseCase = validateApplication;
    this.validateClientDeclarationUseCase = validateClientDeclaration;
    this.submitApplicationUseCase = submitApplication;
    this.confirmationSessionStateMapper = confirmationSessionStateMapper;
  }

  #resolveUseCases(
    applySubmitPort: ApplySubmitPort,
    useCases?: Partial<ConfirmationUseCases>,
  ): ConfirmationUseCases {
    const defaultValidateClientDeclarationUseCase =
      new ValidateClientDeclarationUseCase();
    const defaultSubmitApplicationUseCase = new SubmitApplicationUseCase(
      applySubmitPort,
    );
    const defaultUseCases: ConfirmationUseCases = {
      buildCheckYourAnswers: new BuildCheckYourAnswersUseCase(),
      validateApplication: new ValidateApplicationUseCase(),
      validateClientDeclaration: defaultValidateClientDeclarationUseCase,
      submitApplication: defaultSubmitApplicationUseCase,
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
    const { laaReference } =
      await this.submitApplicationUseCase.execute(sessionState);
    logger.logInfo({
      functionName: "confirmation_presenter",
      message: "Application submitted",
      request: req,
      extraContext: {
        event: "application_submitted",
        laa_reference: laaReference,
      },
    });
    releaseSubmittedUploads(session, JOURNEY_TYPES.APPLY);
    this.sessionHelper.clearFormData(req);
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

  renderConfirmSuccess(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    const applicationReferenceNumber =
      typeof req.session.applicationReferenceNumber === "string"
        ? req.session.applicationReferenceNumber
        : "";

    res.render("apply/confirm-success", {
      csrfToken,
      applicationReferenceNumber,
    });
    this.sessionHelper.clearFormData(req);
  }

  #getConfirmationSessionState(req: Request): ConfirmationSessionState {
    return this.confirmationSessionStateMapper.map(req.session);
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
      prevLaaReferenceInput: data.client.prevLaaReferenceInput,
      clientAddress: `${clientAddress} ${clientPostcode}`,
      clientCorrespondenceAddress:
        this.#getClientCorrespondenceAddressSummary(data),
      clientCorrespondenceRecipient:
        data.client.clientCorrespondenceRecipient?.recipientName ??
        "Correspondence will be addressed to the client",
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
      ? `${day}/${month}/${year}`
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
      return "No fixed abode";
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
      return "Same as client's home address";
    }

    if (source === CORRESPONDENCE_ADDRESS_SOURCE.USE_PROVIDER_ADDRESS) {
      return "My office address";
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
