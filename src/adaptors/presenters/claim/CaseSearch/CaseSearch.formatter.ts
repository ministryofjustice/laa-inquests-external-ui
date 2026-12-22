import type { SearchCase } from "#src/adaptors/source/inquests-api/claim/SearchCases/models/SearchCases.types.js";
import type { ClaimSearchResult } from "#src/infrastructure/express/session/index.types.js";
import { formatISODateDDMMYYYY } from "#src/utils/dateFormatter.js";

export interface FormattedCase {
  laaReference: string;
  clientName: string;
  clientFirstName: string;
  clientLastName: string;
  dateOfBirth: string;
  dateSubmitted: string;
  firmNameAndCode: string;
  overallDecision: string;
}

export class CaseSearchFormatter {
  formatCases(cases: SearchCase[]): FormattedCase[] {
    return cases.map((c) => ({
      laaReference: c.laaReference,
      clientName: [c.clientFirstName, c.clientLastName]
        .filter(Boolean)
        .join(" "),
      clientFirstName: c.clientFirstName,
      clientLastName: c.clientLastName,
      dateOfBirth: formatISODateDDMMYYYY(c.clientDateOfBirth),
      dateSubmitted: formatISODateDDMMYYYY(c.dateSubmitted),
      firmNameAndCode: [c.firmName, c.firmCode].filter(Boolean).join(" "),
      overallDecision: c.overallDecision,
    }));
  }

  formatSearchResults(cases: SearchCase[]): ClaimSearchResult[] {
    return this.formatCases(cases).map((c, index) => ({
      laaReference: c.laaReference,
      clientName: c.clientName,
      clientFirstName: c.clientFirstName,
      clientLastName: c.clientLastName,
      dateOfBirth: c.dateOfBirth,
      officeId: cases[index].officeId,
    }));
  }
}
