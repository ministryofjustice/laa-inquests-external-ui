/* eslint-disable max-lines -- Composition root: wires every router, adaptor and use case. */
import express from "express";
import type { Request, Response, RequestHandler } from "express";
import { createClientDetailsRouter } from "#src/infrastructure/express/routes/apply/clientDetails.router.js";
import { ClientDetailsAdaptor } from "#src/adaptors/presenters/apply/ClientDetails/ClientDetails.adaptor.js";
import { CookiesAdaptor } from "#src/adaptors/presenters/cookies/Cookies.adaptor.js";
import { createCookiesRouter } from "#src/infrastructure/express/routes/cookies.router.js";
import { ClaimDeclarationAdaptor } from "#src/adaptors/presenters/claim/ClaimDeclaration/ClaimDeclaration.adaptor.js";
import { createClaimDeclarationRouter } from "./claim/claimDeclaration.router.js";
import { createConfirmationRouter } from "./apply/confirmation.router.js";
import { createDeceasedDetailsRouter } from "./apply/deceasedDetails.router.js";
import { ClientDetailsValidator } from "#src/adaptors/presenters/apply/ClientDetails/ClientDetails.validator.js";
import { ConfirmationAdaptor } from "#src/adaptors/presenters/apply/Confirmation/Confirmation.adaptor.js";
import { DeceasedDetailsAdaptor } from "#src/adaptors/presenters/apply/DeceasedDetails/DeceasedDetails.adaptor.js";
import { DeceasedDetailsValidator } from "#src/adaptors/presenters/apply/DeceasedDetails/DeceasedDetails.validator.js";
import { ProceedingsAdaptor } from "#src/adaptors/presenters/apply/Proceedings/Proceedings.adaptor.js";
import { createProceedingsRouter } from "./apply/proceedings.router.js";
import { ProceedingsValidator } from "#src/adaptors/presenters/apply/Proceedings/Proceedings.validator.js";
import { Formatter } from "#src/utils/Formatter.js";
import { ClientDetailsFormatter } from "#src/adaptors/presenters/apply/ClientDetails/ClientDetails.formatter.js";
import { PublicAuthorityAdaptor } from "#src/adaptors/presenters/apply/PublicAuthority/PublicAuthority.adaptor.js";
import { PublicAuthorityValidator } from "#src/adaptors/presenters/apply/PublicAuthority/PublicAuthority.validator.js";
import { createPublicAuthorityRouter } from "./apply/publicAuthority.router.js";
import { SubmitApplicationAdaptor } from "#src/adaptors/source/inquests-api/apply/SubmitApplication/SubmitApplication.adaptor.js";
import { createCaseSearchRouter } from "./claim/caseSearch.router.js";
import { CaseSearchAdaptor } from "#src/adaptors/presenters/claim/CaseSearch/CaseSearch.adaptor.js";
import { CaseSearchValidator } from "#src/adaptors/presenters/claim/CaseSearch/CaseSearch.validator.js";
import { SearchCasesAdaptor } from "#src/adaptors/source/inquests-api/claim/SearchCases/SearchCases.adaptor.js";
import { ListClaimsAdaptor } from "#src/adaptors/source/inquests-api/claim/ListClaims/ListClaims.adaptor.js";
import { createCannotClaimRouter } from "./claim/cannotClaim.router.js";
import { CannotClaimAdaptor } from "#src/adaptors/presenters/claim/CannotClaim/CannotClaim.adaptor.js";
import { createClaimTypeRouter } from "./claim/claimType.router.js";
import { ClaimTypeAdaptor } from "#src/adaptors/presenters/claim/ClaimType/ClaimType.adaptor.js";
import { ClaimTypeValidator } from "#src/adaptors/presenters/claim/ClaimType/ClaimType.validator.js";
import { createConfirmAndSubmitClaimRouter } from "./claim/confirmAndSubmitClaim.router.js";
import { ConfirmAndSubmitAdaptor } from "#src/adaptors/presenters/claim/ConfirmAndSubmit/ConfirmAndSubmit.adaptor.js";
import { createLastWorkingDateRouter } from "./claim/lastWorkingDate.router.js";
import { LastWorkingDateAdaptor } from "#src/adaptors/presenters/claim/LastWorkingDate/LastWorkingDate.adaptor.js";
import { LastWorkingDateValidator } from "#src/adaptors/presenters/claim/LastWorkingDate/LastWorkingDate.validator.js";
import { createInquestOutcomeRouter } from "./claim/inquestOutcome.router.js";
import { InquestOutcomeAdaptor } from "#src/adaptors/presenters/claim/InquestOutcome/InquestOutcome.adaptor.js";
import { InquestOutcomeValidator } from "#src/adaptors/presenters/claim/InquestOutcome/InquestOutcome.validator.js";
import { createFundingPostInquestRouter } from "./claim/fundingPostInquest.router.js";
import { FundingPostInquestAdaptor } from "#src/adaptors/presenters/claim/FundingPostInquest/FundingPostInquest.adaptor.js";
import { FundingPostInquestValidator } from "#src/adaptors/presenters/claim/FundingPostInquest/FundingPostInquest.validator.js";
import { createInquestOutcomeRecoveryRouter } from "./claim/inquestOutcomeRecovery.router.js";
import { RecoveryCostMadeAdaptor } from "#src/adaptors/presenters/claim/RecoveryCostMade/RecoveryCostMade.adaptor.js";
import { RecoveryCostMadeValidator } from "#src/adaptors/presenters/claim/RecoveryCostMade/RecoveryCostMade.validator.js";
import { createRecoveryCostsRouter } from "./claim/recoveryCosts.router.js";
import { FinancialRecoveryCostsAdaptor } from "#src/adaptors/presenters/claim/FinancialRecoveryCosts/FinancialRecoveryCosts.adaptor.js";
import { FinancialRecoveryCostsValidator } from "#src/adaptors/presenters/claim/FinancialRecoveryCosts/FinancialRecoveryCosts.validator.js";
import { createPreCertCostsRouter } from "./claim/preCertCosts.router.js";
import { PreCertificateCostsAdaptor } from "#src/adaptors/presenters/claim/PreCertificateCosts/PreCertificateCosts.adaptor.js";
import { PreCertificateCostsValidator } from "#src/adaptors/presenters/claim/PreCertificateCosts/PreCertificateCosts.validator.js";
import { createPayingPartyRouter } from "./claim/payingParty.router.js";
import { PayingPartyAdaptor } from "#src/adaptors/presenters/claim/PayingParty/PayingParty.adaptor.js";
import { PayingPartyValidator } from "#src/adaptors/presenters/claim/PayingParty/PayingParty.validator.js";
import { SubmitClaimAdaptor } from "#src/adaptors/source/inquests-api/claim/SubmitClaim/SubmitClaim.adaptor.js";
import { createTotalClaimCostRouter } from "./claim/totalClaimCost.router.js";
import { TotalClaimCostAdaptor } from "#src/adaptors/presenters/claim/TotalClaimCost/TotalClaimCost.adaptor.js";
import { ClaimNavigationHelper } from "#src/adaptors/presenters/claim/ClaimNavigation.helper.js";
import { createUploadEvidenceRouter } from "./claim/uploadEvidence.router.js";
import { UploadEvidenceAdaptor } from "#src/adaptors/presenters/claim/UploadEvidence/UploadEvidence.adaptor.js";
import { UploadEvidenceValidator } from "#src/adaptors/presenters/claim/UploadEvidence/UploadEvidence.validator.js";
import { createUploadClaimCostTemplateRouter } from "./claim/uploadClaimCostTemplate.router.js";
import { UploadClaimCostTemplateAdaptor } from "#src/adaptors/presenters/claim/UploadClaimCostTemplate/UploadClaimCostTemplate.adaptor.js";
import { UploadClaimCostTemplateValidator } from "#src/adaptors/presenters/claim/UploadClaimCostTemplate/UploadClaimCostTemplate.validator.js";
import { createCounselRouter } from "./claim/counsel.router.js";
import { NumberOfCounselAdaptor } from "#src/adaptors/presenters/claim/NumberOfCounsel/NumberOfCounsel.adaptor.js";
import { NumberOfCounselValidator } from "#src/adaptors/presenters/claim/NumberOfCounsel/NumberOfCounsel.validator.js";
import { CounselPayConfirmationAdaptor } from "#src/adaptors/presenters/claim/CounselPayConfirmation/CounselPayConfirmation.adaptor.js";
import { CounselPayConfirmationValidator } from "#src/adaptors/presenters/claim/CounselPayConfirmation/CounselPayConfirmation.validator.js";
import { createAuthRouter } from "./auth.router.js";
import { AuthAdaptor } from "#src/adaptors/presenters/auth/Auth.adaptor.js";
import { EntraAuthAdaptor } from "#src/adaptors/source/auth/EntraAuth.adaptor.js";
import { createCoronersLetterRouter } from "./apply/coronersLetter.router.js";
import { CoronersLetterAdaptor } from "#src/adaptors/presenters/apply/CoronersLetter/CoronersLetter.adaptor.js";
import { UploadCoronersLetterAdaptor } from "#src/adaptors/source/inquests-api/apply/UploadCoronersLetter/UploadCoronersLetter.adaptor.js";
import { GetPublicAuthoritiesAdaptor } from "#src/adaptors/source/inquests-api/apply/GetPublicAuthorities/GetPublicAuthorities.adaptor.js";
import { GetProviderOfficesAdaptor } from "#src/adaptors/source/inquests-api/apply/GetProviderOffices/GetProviderOffices.adaptor.js";
import { OfficeAccountsAdaptor } from "#src/adaptors/presenters/apply/OfficeAccounts/OfficeAccounts.adaptor.js";
import {
  applyJourneyGuard,
  claimJourneyGuard,
} from "#src/infrastructure/express/middleware/accessControl/journeyGuard.js";
import { createOfficeAccountsRouter } from "#src/infrastructure/express/routes/apply/officeAccounts.router.js";
import { ConfidentialClientApplication } from "@azure/msal-node";
import { createAccessibilityStatementRouter } from "#src/infrastructure/express/routes/accessibilityStatement.router.js";
import { AccessibilityStatementAdaptor } from "#src/adaptors/presenters/footer/AccessibilityStatement.adaptor.js";
import { createHelpRouter } from "#src/infrastructure/express/routes/help.router.js";
import { HelpAdaptor } from "#src/adaptors/presenters/footer/Help.adaptor.js";
import axios from "axios";

import config from "#src/infrastructure/config/config.js";
import { HomeAdaptor } from "#src/adaptors/presenters/home/Home.adaptor.js";
import { requireAuth } from "../middleware/auth/requireAuth.js";
import { UploadCoronersLetterValidator } from "#src/adaptors/presenters/apply/CoronersLetter/CoronersLetter.validator.js";
import { UploadCoronersLetterUseCase } from "#src/use-cases/apply/coronersLetter/UploadCoronersLetter.useCase.js";
import { DeleteCoronersLetterAdaptor } from "#src/adaptors/source/inquests-api/apply/DeleteCoronersLetter/DeleteCoronersLetter.adaptor.js";
import { DeleteEvidenceAdaptor } from "#src/adaptors/source/inquests-api/claim/DeleteEvidence/DeleteEvidence.adaptor.js";
import { DeleteUnsubmittedEvidenceFilesUseCase } from "#src/use-cases/common/deleteEvidenceFiles/DeleteUnsubmittedEvidenceFiles.useCase.js";
import { SessionHelper } from "#src/adaptors/presenters/utils/SessionHelper.js";
import { DeleteCoronersLetterUseCase } from "#src/use-cases/apply/coronersLetter/DeleteCoronersLetter.useCase.js";
import { UploadEvidenceAdaptor as UploadEvidenceSource } from "#src/adaptors/source/inquests-api/claim/UploadEvidence/UploadEvidence.adaptor.js";
import { UploadEvidenceUseCase } from "#src/use-cases/claim/UploadEvidence.useCase.js";
import { DeleteEvidenceUseCase } from "#src/use-cases/claim/DeleteEvidence.useCase.js";
import { DownloadEvidenceAdaptor as DownloadEvidenceSource } from "#src/adaptors/source/inquests-api/claim/DownloadEvidence/DownloadEvidence.adaptor.js";
import { DownloadEvidenceUseCase } from "#src/use-cases/claim/DownloadEvidence.useCase.js";
import { DownloadEvidenceAdaptor } from "#src/adaptors/presenters/claim/DownloadEvidence/DownloadEvidence.adaptor.js";
import { ValidateBeforeYouStartDeclarationUseCase } from "#src/use-cases/common/validateDeclaration/ValidateBeforeYouStartDeclaration.useCase.js";
import { createApplicationDeclarationRouter } from "#src/infrastructure/express/routes/apply/applicationDeclaration.router.js";
import { ApplicationDeclarationAdaptor } from "#src/adaptors/presenters/apply/ApplicationDeclaration/ApplicationDeclaration.adaptor.js";
import { RedisSubmissionLockAdaptor } from "#src/adaptors/source/redis/SubmissionLock.adaptor.js";
import { InMemorySubmissionLockAdaptor } from "#src/adaptors/source/memory/SubmissionLock.adaptor.js";
import { getSharedRedisClient } from "#src/infrastructure/express/session/redisClient.js";
import { SubmitApplicationUseCase } from "#src/use-cases/apply/confirmation/SubmitApplication.useCase.js";
import {
  INQUESTS_API_DELETE_TIMEOUT_MS,
  SUBMISSION_LOCK_TTL_MS,
} from "#src/infrastructure/locales/constants.js";

const DEV_AUTH_BYPASS_MODULE_PATH =
  "#public/src/infrastructure/express/middleware/auth/devAuthBypass.js";

// Create a new router
const indexRouter = express.Router();
const clientDetailsRouter = express.Router();
const claimDeclarationRouter = express.Router();
const caseSearchRouter = express.Router();
const deceasedDetailsRouter = express.Router();
const proceedingsRouter = express.Router();
const confirmationRouter = express.Router();
const publicAuthorityRouter = express.Router();
const coronersLetterRouter = express.Router();
const officeAccountsRouter = express.Router();
const applicationDeclarationRouter = express.Router();
const claimTypeRouter = express.Router();
const cannotClaimRouter = express.Router();
const confirmAndSubmitClaimRouter = express.Router();
const totalClaimRouter = express.Router();
const lastWorkingDateRouter = express.Router();
const inquestOutcomeRouter = express.Router();
const fundingPostInquestRouter = express.Router();
const inquestOutcomeRecoveryRouter = express.Router();
const recoveryCostsRouter = express.Router();
const preCertCostsRouter = express.Router();
const payingPartyRouter = express.Router();
const uploadEvidenceRouter = express.Router();
const uploadClaimCostTemplateRouter = express.Router();
const counselRouter = express.Router();

const SUCCESSFUL_REQUEST = 200;

function createAuthSource(): EntraAuthAdaptor {
  const entraClient = new ConfidentialClientApplication({
    auth: {
      clientId: config.AUTH_CLIENT_ID,
      authority: config.AUTH_DIRECTORY_URL,
      clientSecret: config.AUTH_CLIENT_SECRET,
    },
  });
  return new EntraAuthAdaptor(entraClient, config.AUTH_TOKEN_DEBUG_ENABLED);
}

const deleteCoronersLetterSource = new DeleteCoronersLetterAdaptor(
  axios.create({ timeout: INQUESTS_API_DELETE_TIMEOUT_MS }),
  config.INQUESTS_API_URL,
);
const deleteEvidenceSource = new DeleteEvidenceAdaptor(
  axios.create({ timeout: INQUESTS_API_DELETE_TIMEOUT_MS }),
  config.INQUESTS_API_URL,
);
const sessionHelper = new SessionHelper(
  new DeleteUnsubmittedEvidenceFilesUseCase(
    deleteCoronersLetterSource,
    deleteEvidenceSource,
  ),
);

const authAdaptor = new AuthAdaptor(
  createAuthSource(),
  {
    redirectUri: config.AUTH_REDIRECT_URI,
    postLogoutUri: config.AUTH_POST_LOGOUT_URI,
    authScopes: config.AUTH_SCOPES,
  },
  sessionHelper,
);

indexRouter.use("/auth", createAuthRouter(express.Router(), authAdaptor));

// liveness and readiness probes for Helm deployments
indexRouter.get("/status", (req: Request, res: Response): void => {
  res.status(SUCCESSFUL_REQUEST).send("OK");
});

indexRouter.get("/health", (req: Request, res: Response): void => {
  res.status(SUCCESSFUL_REQUEST).send("Healthy");
});

if (process.env.NODE_ENV === "development" && config.app.skipAuthInDev) {
  const { seedDevAuthSession } = (await import(
    DEV_AUTH_BYPASS_MODULE_PATH
  )) as {
    seedDevAuthSession: RequestHandler;
  };
  indexRouter.use(seedDevAuthSession);
}

const accessibilityStatementAdaptor = new AccessibilityStatementAdaptor();

indexRouter.use(
  "/accessibility-statement",
  requireAuth,
  createAccessibilityStatementRouter(
    express.Router(),
    accessibilityStatementAdaptor,
  ),
);

const cookiesAdaptor = new CookiesAdaptor();

indexRouter.use(
  "/cookies",
  requireAuth,
  createCookiesRouter(express.Router(), cookiesAdaptor),
);

const helpAdaptor = new HelpAdaptor();

indexRouter.use(
  "/help",
  requireAuth,
  createHelpRouter(express.Router(), helpAdaptor),
);

indexRouter.use(requireAuth);

const homeAdaptor = new HomeAdaptor(sessionHelper);

/* GET home page. */
indexRouter.get("/", async (req: Request, res: Response): Promise<void> => {
  await homeAdaptor.renderHome(req, res);
});
indexRouter.post("/", (req: Request, res: Response): void => {
  homeAdaptor.processForm(req, res);
});

const applicationDeclarationAdaptor = new ApplicationDeclarationAdaptor(
  new ValidateBeforeYouStartDeclarationUseCase(),
  sessionHelper,
);

const clientDetailsFormValidator = new ClientDetailsValidator();
const clientDetailsFormatter = new ClientDetailsFormatter();
const clientDetailsAdaptor = new ClientDetailsAdaptor(
  clientDetailsFormValidator,
  clientDetailsFormatter,
);

const deceasedDetailsFormValidator = new DeceasedDetailsValidator();
const deceasedDetailsAdaptor = new DeceasedDetailsAdaptor(
  deceasedDetailsFormValidator,
);

const proceedingsFormatter = new Formatter();
const proceedingValidator = new ProceedingsValidator();
const proceedingsAdaptor = new ProceedingsAdaptor(
  proceedingValidator,
  proceedingsFormatter,
);

const publicAuthorityFormatter = new Formatter();
const publicAuthorityValidator = new PublicAuthorityValidator();
const getPublicAuthoritiesSource = new GetPublicAuthoritiesAdaptor(
  axios.create(),
  config.INQUESTS_API_URL,
);
const publicAuthorityAdaptor = new PublicAuthorityAdaptor(
  publicAuthorityValidator,
  publicAuthorityFormatter,
  getPublicAuthoritiesSource,
);

const submitApplicationSource = new SubmitApplicationAdaptor(
  axios.create(),
  config.INQUESTS_API_URL,
  config.SUBMIT_PAYLOAD_DEBUG_ENABLED,
);

const sharedRedisClient = getSharedRedisClient();
const submissionLock =
  sharedRedisClient === undefined
    ? new InMemorySubmissionLockAdaptor()
    : new RedisSubmissionLockAdaptor(sharedRedisClient, SUBMISSION_LOCK_TTL_MS);

const confirmationFormatter = new Formatter();
const submitApplicationUseCase = new SubmitApplicationUseCase(
  submitApplicationSource,
  submissionLock,
);
const confirmationAdaptor = new ConfirmationAdaptor(
  confirmationFormatter,
  submitApplicationUseCase,
  sessionHelper,
);

const uploadCoronersLetterSource = new UploadCoronersLetterAdaptor(
  axios.create(),
  config.INQUESTS_API_URL,
);
const uploadCoronersLetterUseCase = new UploadCoronersLetterUseCase(
  uploadCoronersLetterSource,
);
const uploadCoronersLetterValidator = new UploadCoronersLetterValidator();
const deleteCoronersLetterUseCase = new DeleteCoronersLetterUseCase(
  deleteCoronersLetterSource,
);
const coronersLetterAdaptor = new CoronersLetterAdaptor(
  uploadCoronersLetterValidator,
  uploadCoronersLetterUseCase,
  deleteCoronersLetterUseCase,
);
const claimDeclarationAdaptor = new ClaimDeclarationAdaptor(
  new ValidateBeforeYouStartDeclarationUseCase(),
  sessionHelper,
);
const caseSearchValidator = new CaseSearchValidator();
const searchCasesSource = new SearchCasesAdaptor(
  axios.create(),
  config.INQUESTS_API_URL,
);
const listClaimsSource = new ListClaimsAdaptor(
  axios.create(),
  config.INQUESTS_API_URL,
);
const caseSearchAdaptor = new CaseSearchAdaptor(
  caseSearchValidator,
  searchCasesSource,
  listClaimsSource,
  sessionHelper,
);

const cannotClaimAdaptor = new CannotClaimAdaptor();

const claimNavigationHelper = new ClaimNavigationHelper();

const claimTypeValidator = new ClaimTypeValidator();
const claimTypeAdaptor = new ClaimTypeAdaptor(
  claimTypeValidator,
  claimNavigationHelper,
);

const submitClaimSource = new SubmitClaimAdaptor(
  axios.create(),
  config.INQUESTS_API_URL,
);
const confirmAndSubmitFormatter = new Formatter();
const confirmAndSubmitAdaptor = new ConfirmAndSubmitAdaptor(
  confirmAndSubmitFormatter,
  submitClaimSource,
  sessionHelper,
);

const totalClaimCostAdaptor = new TotalClaimCostAdaptor();

const lastWorkingDateAdaptor = new LastWorkingDateAdaptor(
  new LastWorkingDateValidator(),
);

const claimOptionsFormatter = new Formatter();

const inquestOutcomeAdaptor = new InquestOutcomeAdaptor(
  new InquestOutcomeValidator(),
  claimNavigationHelper,
  claimOptionsFormatter,
);

const fundingPostInquestAdaptor = new FundingPostInquestAdaptor(
  new FundingPostInquestValidator(),
  claimNavigationHelper,
  claimOptionsFormatter,
);

const recoveryCostMadeAdaptor = new RecoveryCostMadeAdaptor(
  new RecoveryCostMadeValidator(),
  claimNavigationHelper,
  claimOptionsFormatter,
);

const financialRecoveryCostsAdaptor = new FinancialRecoveryCostsAdaptor(
  new FinancialRecoveryCostsValidator(),
  claimNavigationHelper,
);

const preCertificateCostsAdaptor = new PreCertificateCostsAdaptor(
  new PreCertificateCostsValidator(),
  claimNavigationHelper,
);

const payingPartyAdaptor = new PayingPartyAdaptor(
  new PayingPartyValidator(),
  claimNavigationHelper,
);

const uploadEvidenceSource = new UploadEvidenceSource(
  axios.create(),
  config.INQUESTS_API_URL,
);
const uploadEvidenceUseCase = new UploadEvidenceUseCase(uploadEvidenceSource);
const deleteEvidenceUseCase = new DeleteEvidenceUseCase(deleteEvidenceSource);
const uploadEvidenceValidator = new UploadEvidenceValidator();
const uploadEvidenceAdaptor = new UploadEvidenceAdaptor(
  uploadEvidenceValidator,
  uploadEvidenceUseCase,
  deleteEvidenceUseCase,
  claimNavigationHelper,
);

const uploadClaimCostTemplateValidator = new UploadClaimCostTemplateValidator();
const uploadClaimCostTemplateAdaptor = new UploadClaimCostTemplateAdaptor(
  uploadClaimCostTemplateValidator,
  uploadEvidenceUseCase,
  deleteEvidenceUseCase,
);

const downloadEvidenceSource = new DownloadEvidenceSource(
  axios.create(),
  config.INQUESTS_API_URL,
);
const downloadEvidenceUseCase = new DownloadEvidenceUseCase(
  downloadEvidenceSource,
);
const downloadEvidenceAdaptor = new DownloadEvidenceAdaptor(
  downloadEvidenceUseCase,
);

const numberOfCounselAdaptor = new NumberOfCounselAdaptor(
  new NumberOfCounselValidator(),
  claimNavigationHelper,
  claimOptionsFormatter,
);
const counselPayConfirmationAdaptor = new CounselPayConfirmationAdaptor(
  new CounselPayConfirmationValidator(),
  claimNavigationHelper,
);

indexRouter.use(
  "/claim",
  claimJourneyGuard,
  createClaimDeclarationRouter(claimDeclarationRouter, claimDeclarationAdaptor),
  createCaseSearchRouter(caseSearchRouter, caseSearchAdaptor),
  createCannotClaimRouter(cannotClaimRouter, cannotClaimAdaptor),
  createClaimTypeRouter(claimTypeRouter, claimTypeAdaptor),
  createTotalClaimCostRouter(totalClaimRouter, totalClaimCostAdaptor),
  createUploadClaimCostTemplateRouter(
    uploadClaimCostTemplateRouter,
    uploadClaimCostTemplateAdaptor,
  ),
  createUploadEvidenceRouter(
    uploadEvidenceRouter,
    uploadEvidenceAdaptor,
    downloadEvidenceAdaptor,
  ),
  createCounselRouter(
    counselRouter,
    numberOfCounselAdaptor,
    counselPayConfirmationAdaptor,
  ),
  createConfirmAndSubmitClaimRouter(
    confirmAndSubmitClaimRouter,
    confirmAndSubmitAdaptor,
  ),
  createLastWorkingDateRouter(lastWorkingDateRouter, lastWorkingDateAdaptor),
  createInquestOutcomeRouter(inquestOutcomeRouter, inquestOutcomeAdaptor),
  createFundingPostInquestRouter(
    fundingPostInquestRouter,
    fundingPostInquestAdaptor,
  ),
  createInquestOutcomeRecoveryRouter(
    inquestOutcomeRecoveryRouter,
    recoveryCostMadeAdaptor,
  ),
  createRecoveryCostsRouter(recoveryCostsRouter, financialRecoveryCostsAdaptor),
  createPreCertCostsRouter(preCertCostsRouter, preCertificateCostsAdaptor),
  createPayingPartyRouter(payingPartyRouter, payingPartyAdaptor),
);

const getProviderOfficesSource = new GetProviderOfficesAdaptor(
  axios.create(),
  config.INQUESTS_API_URL,
);
const officeAccountsAdaptor = new OfficeAccountsAdaptor(
  getProviderOfficesSource,
);

indexRouter.use(
  "/apply",
  applyJourneyGuard,
  createApplicationDeclarationRouter(
    applicationDeclarationRouter,
    applicationDeclarationAdaptor,
  ),
  createOfficeAccountsRouter(officeAccountsRouter, officeAccountsAdaptor),
  createClientDetailsRouter(clientDetailsRouter, clientDetailsAdaptor),
  createProceedingsRouter(proceedingsRouter, proceedingsAdaptor),
  createDeceasedDetailsRouter(deceasedDetailsRouter, deceasedDetailsAdaptor),
  createConfirmationRouter(confirmationRouter, confirmationAdaptor),
  createPublicAuthorityRouter(publicAuthorityRouter, publicAuthorityAdaptor),
  createCoronersLetterRouter(coronersLetterRouter, coronersLetterAdaptor),
);

export default indexRouter;
