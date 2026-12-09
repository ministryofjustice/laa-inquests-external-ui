import type { ConfirmationSessionState } from "#src/use-cases/apply/confirmation/models/confirmationSessionState.types.js";
import type { Address } from "#src/domain/Client/Address.js";
import type { CorrespondenceRecipient } from "#src/domain/Client/CorrespondenceRecipient.js";
import type {
  PublicAuthority,
  Proceeding,
} from "#src/infrastructure/express/session/index.types.js";
import type { SubmitApplicationRequest } from "#src/adaptors/source/inquests-api/apply/SubmitApplication/models/SubmitApplication.types.js";
import type { PreviousApplicationAnswer } from "#src/utils/previousApplicationAnswer.js";

export interface BuildCheckYourAnswersOutput {
  providerDetails: {
    officeId?: string;
    officeAddress?: string;
  };
  client: {
    clientFirstName?: string;
    clientLastName?: string;
    clientLastNameAtBirth?: string | null;
    clientDobDay?: string;
    clientDobMonth?: string;
    clientDobYear?: string;
    clientNino?: string | null;
    previousApplicationAnswer?: PreviousApplicationAnswer;
    prevLaaReferenceInput?: string | null;
    clientHasNoFixedAbode?: boolean;
    clientHomeAddress?: Address | null;
    clientCorrespondenceAddressSource?: SubmitApplicationRequest["client"]["correspondenceAddressSource"];
    clientCorrespondenceAddress?: Address | null;
    clientCorrespondenceRecipient?: CorrespondenceRecipient | null;
  };
  deceasedDetails: {
    deceasedFirstName?: string;
    deceasedLastName?: string;
    dateOfBirthDay?: string;
    dateOfBirthMonth?: string;
    dateOfBirthYear?: string;
    dateOfDeathDay?: string;
    dateOfDeathMonth?: string;
    dateOfDeathYear?: string;
    deceasedClientRelationship?: string;
    deceasedCoronerReference?: string;
    deceasedFurtherInformation?: string | null;
  };
  proceeding?: Proceeding;
  publicAuthorities: PublicAuthority[];
  coronersLetterFileName: string | undefined;
}

export class BuildCheckYourAnswersUseCase {
  execute(state: ConfirmationSessionState): BuildCheckYourAnswersOutput {
    return {
      providerDetails: {
        officeId: state.officeId,
        officeAddress: state.officeAddress,
      },
      client: {
        clientFirstName: state.clientFirstName,
        clientLastName: state.clientLastName,
        clientLastNameAtBirth: state.clientLastNameAtBirth,
        clientDobDay: state.clientDobDay,
        clientDobMonth: state.clientDobMonth,
        clientDobYear: state.clientDobYear,
        clientNino: state.clientNino,
        previousApplicationAnswer: state.clientPreviousApplicationAnswer,
        prevLaaReferenceInput: state.prevLaaReferenceInput,
        clientHasNoFixedAbode: state.clientHasNoFixedAbode,
        clientHomeAddress: state.clientHomeAddress,
        clientCorrespondenceAddressSource:
          state.clientCorrespondenceAddressSource,
        clientCorrespondenceAddress: state.clientCorrespondenceAddress,
        clientCorrespondenceRecipient: state.clientCorrespondenceRecipient,
      },
      deceasedDetails: {
        deceasedFirstName: state.deceasedFirstName,
        deceasedLastName: state.deceasedLastName,
        dateOfBirthDay: state.deceasedDateOfBirthDay,
        dateOfBirthMonth: state.deceasedDateOfBirthMonth,
        dateOfBirthYear: state.deceasedDateOfBirthYear,
        dateOfDeathDay: state.deceasedDateOfDeathDay,
        dateOfDeathMonth: state.deceasedDateOfDeathMonth,
        dateOfDeathYear: state.deceasedDateOfDeathYear,
        deceasedClientRelationship: state.deceasedClientRelationship,
        deceasedCoronerReference: state.deceasedCoronerReference,
        deceasedFurtherInformation: state.deceasedFurtherInformation,
      },
      proceeding: state.selectedProceeding,
      publicAuthorities: state.selectedPublicAuthorities ?? [],
      coronersLetterFileName: state.coronersLetterFileName,
    };
  }
}
