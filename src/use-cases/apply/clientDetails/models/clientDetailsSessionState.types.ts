import type { Address } from "#src/domain/Client/Address.js";
import type { CorrespondenceRecipient } from "#src/domain/Client/CorrespondenceRecipient.js";
import type { CorrespondenceAddressSourceValue } from "#src/adaptors/presenters/apply/models/form.types.js";
import type { PreviousApplicationAnswer } from "#src/utils/previousApplicationAnswer.js";

export interface ClientDetailsSessionState {
  clientFirstName?: string;
  clientLastName?: string;
  clientLastNameAtBirth?: string;
  hasNameChanged?: string;
  clientDobDay?: string;
  clientDobMonth?: string;
  clientDobYear?: string;
  clientHasNoFixedAbode?: boolean;
  clientHomeAddress?: Address | null;
  clientCorrespondenceAddressSource?: CorrespondenceAddressSourceValue;
  clientCorrespondenceAddress?: Address | null;
  clientCorrespondenceRecipient?: CorrespondenceRecipient | null;
  clientPreviousApplicationAnswer?: PreviousApplicationAnswer;
  prevLaaReferenceInput?: string;
}
