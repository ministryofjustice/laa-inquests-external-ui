import { z } from "zod";

export const SearchCaseSchema = z.object({
  laaReference: z.string(),
  clientFirstName: z.string(),
  clientLastName: z.string(),
  clientDateOfBirth: z.string(),
  dateSubmitted: z.string(),
  firmName: z.string().nullable(),
  firmCode: z.string(),
  overallDecision: z.string(),
  officeId: z.string(),
});

export const SearchCasesResponseSchema = z.array(SearchCaseSchema);
