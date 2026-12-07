/* eslint-disable max-lines -- Want to keep constants in singular location. */

export const MAX_CHARACTER_LENGTH = 100;
export const MAX_MONETARY_INPUT_LENGTH = 35;

export const SUBMISSION_LOCK_KEY_PREFIX = "inquests:submit-lock";
export const SUBMISSION_LOCK_TTL_MS = 60000;
export const SUBMISSION_WAIT_TIMEOUT_MS = 30000;
export const SUBMISSION_WAIT_POLL_INTERVAL_MS = 250;

export const SUBMISSION_LOCK_KEY_PREFIX = "inquests:submit-lock";
export const SUBMISSION_LOCK_TTL_MS = 60000;
export const SUBMISSION_WAIT_TIMEOUT_MS = 30000;
export const SUBMISSION_WAIT_POLL_INTERVAL_MS = 250;

export const SERVICE_UNAVAILABLE_MESSAGE =
  "Service unavailable. Please try again later.";

export const BEFORE_YOU_START_DECLARATION_ERROR =
  "Confirm you have read and agree to the declaration";

export const CASE_REFERENCE_MAX_CHARACTER_LENGTH = 50;

export const CASE_SEARCH_ERROR = {
  MISSING_CASE_REFERENCE: "Case reference is required",
  CASE_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH:
    "Case reference must be 50 characters or less",
  CASE_REFERENCE_INVALID_CHARACTERS:
    "Case reference must not contain line breaks or control characters",
  NO_RESULTS: "There are no results that match the search criteria",
  SELECTION_FAILED:
    "There was a problem selecting the case. Select the case again.",
};

export const PAYING_PARTY_ERROR = {
  MISSING_PAYING_PARTY: "Enter the name of the paying party",
  PAYING_PARTY_EXCEEDS_MAX_CHARACTER_LENGTH:
    "Paying party must be 100 characters or less",
  INVALID_PAYING_PARTY_CHARACTERS:
    "Paying party must include a letter or number, and only use letters, numbers, spaces, apostrophes, commas, full stops, hyphens and ampersands",
};

export const CLAIM_TYPE_ERROR = {
  MISSING_CLAIM_TYPE: "Please select a claim type",
  MISSING_CLAIM_SUBTYPE: "Please select a Payment on Account claim type",
};

export const COUNSEL_NUMBER_ERROR = {
  MISSING_COUNSEL_NUMBER:
    "Select how many counsel were instructed on this case",
};

export const COUNSEL_PAY_CONFIRMATION_ERROR = {
  MISSING_CONFIRMATION: "Confirm that all counsel bills have been paid",
};

export const COUNSEL_NUMBER_ZERO = "0";

export const CHECK_YOUR_ANSWERS_ORIGIN = "check-your-answers";

export const COUNSEL_NUMBER_OPTIONS = [
  { value: "0", text: "0" },
  { value: "1", text: "1" },
  { value: "2", text: "2" },
  { value: "3", text: "3" },
  { value: "4", text: "4" },
  { value: "5", text: "5" },
  { value: "6_OR_MORE", text: "6 or more" },
] as const;

export const TOTAL_CLAIM_ERROR = {
  MISSING_TOTAL_CLAIM_COST:
    "Please complete the total value of your claim to continue",
  ZERO_VAT_TOTAL_TOO_LONG:
    "Total for costs charged at 0% VAT must be 35 characters or fewer",
  INVALID_ZERO_VAT_TOTAL:
    "Total for costs charged at 0% VAT must be a valid amount with up to 2 decimal places",
  NET_TOTAL_TOO_LONG: "Net total excluding VAT must be 35 characters or fewer",
  INVALID_NET_TOTAL:
    "Net total excluding VAT must be a valid amount with up to 2 decimal places",
  GROSS_TOTAL_TOO_LONG:
    "Gross total of claim including VAT must be 35 characters or fewer",
  INVALID_GROSS_TOTAL:
    "Gross total of claim including VAT must be a valid amount with up to 2 decimal places",
  MISSING_GROSS_TOTAL_WHEN_NET_ENTERED:
    "Please complete the gross total value of your claim",
  PROFIT_COST_MIXED_VAT:
    "You cannot submit a profit cost claim with both 0% and 20% VAT",
  NET_TOTAL_HIGHER_THAN_GROSS_TOTAL:
    "Net total cannot be higher than the gross total value",
  FINAL_BILL_GROSS_TOTAL_TOO_LONG:
    "Total gross amount must be 35 characters or fewer",
  MISSING_FINAL_BILL_GROSS_TOTAL: "Enter the total gross amount",
  INVALID_FINAL_BILL_GROSS_TOTAL: "Total gross amount must be a number",
};

export const CLAIM_TYPE_VALUE = {
  PAYMENT_ON_ACCOUNT: "PAYMENT_ON_ACCOUNT",
  NIL_BILL: "NIL_BILL",
  FINAL_BILL: "FINAL_BILL",
};

// A submitted or pay-in-full final/nil bill blocks any further claim.
export const BLOCKING_CLAIM_TYPES = ["FINAL_BILL", "NIL_BILL"] as const;
export const BLOCKING_CLAIM_STATUSES = ["SUBMITTED", "PAY_IN_FULL"] as const;

export const CLAIM_TYPE_LABEL: Record<string, string> = {
  PAYMENT_ON_ACCOUNT: "Payment on account (POA)",
  NIL_BILL: "Nil bill",
  FINAL_BILL: "Final bill",
};

export const CLAIM_TYPE_HEADING_LABEL: Record<string, string> = {
  PAYMENT_ON_ACCOUNT: "Payment on account",
  FINAL_BILL: "Final bill",
};

export const CLAIM_SUBTYPE_LABEL: Record<string, string> = {
  PROFIT_COST: "Profit cost",
  EXPERT_COST: "Expert cost",
  NON_EXPERT_DISBURSEMENT: "Non-expert disbursement",
};

export const CLAIM_REJECTION_REASON_CODES = [
  "MAX_POA_CLAIMS_EXCEEDED",
  "CLAIM_EXCEEDS_SUBSTANTIVE_COST_LIMIT",
  "APPLICATION_CLAIMS_EXCEED_COST_LIMIT",
  "PROFIT_COST_POA_CLAIM_SUBMITTED_TOO_EARLY",
] as const;

export type ClaimRejectionReasonCode =
  (typeof CLAIM_REJECTION_REASON_CODES)[number];

export const CLAIM_REJECTION_REASON_LABEL: Record<
  ClaimRejectionReasonCode,
  string
> = {
  MAX_POA_CLAIMS_EXCEEDED: "Maximum number of POAs exceeded",
  CLAIM_EXCEEDS_SUBSTANTIVE_COST_LIMIT: "Claim exceeds cost limit",
  APPLICATION_CLAIMS_EXCEED_COST_LIMIT: "Aggregate cost limit exceeded",
  PROFIT_COST_POA_CLAIM_SUBMITTED_TOO_EARLY:
    "Submitted too early, claim is less than 3 calendar months after certificate was issued",
};

export const SUBMIT_CLAIM_FALLBACK_ERROR =
  "Your claim could not be submitted. Please check your answers and try again.";

export const CLAIM_SUBMIT_ERROR = {
  MISSING_CLAIM_EVIDENCE: "Claim evidence is required",
  APPLICATION_NOT_GRANTED:
    "Claims may only be submitted for applications that have been granted.",
  MISSING_INQUEST_OUTCOMES:
    "Select at least one inquest outcome to continue submitting your claim.",
  INQUEST_OUTCOMES_NOT_ALLOWED:
    "Inquest outcomes can only be provided for final bill and nil bill claims.",
  MISSING_COST_TEMPLATE_FILE:
    "Upload the LAA cost claim evidence template to continue submitting your claim.",
  COST_TEMPLATE_FILE_NOT_ALLOWED:
    "A cost claim evidence template can only be provided for final bill and nil bill claims.",
  MISSING_FINAL_BILL_DETAILS:
    "Complete all final bill details before submitting your claim.",
  FINAL_BILL_DETAILS_NOT_ALLOWED:
    "Final bill details can only be provided for final bill and nil bill claims.",
  MISSING_COUNSEL_DETAILS:
    "Complete all counsel details before submitting your claim.",
  COUNSEL_DETAILS_NOT_ALLOWED:
    "Counsel details can only be provided for final bill claims.",
  LAST_WORKING_DATE_IN_FUTURE:
    "Last working date must be today or in the past.",
};

export const CLAIM_NET_TOTAL_VALUE = 1000;
export const CLAIM_GROSS_TOTAL_VALUE = 1200;

export const CONFIRM_CLAIM_PLACEHOLDER = {
  NET_TOTAL_VALUE: CLAIM_NET_TOTAL_VALUE,
  GROSS_TOTAL_VALUE: CLAIM_GROSS_TOTAL_VALUE,
  UPLOADED_FILES: [
    { name: "evidence-document-1.png", type: "png", size: "57KB" },
    { name: "evidence-document-2.pdf", type: "pdf", size: "112KB" },
  ],
};

export const DECEASED_RELATIONSHIP_MAX_CHARACTER_LENGTH = 70;

export const DECEASED_CORONER_REFERENCE_MAX_CHARACTER_LENGTH = 50;

export const DECEASED_FURTHER_INFORMATION_MIN_CHARACTER_LENGTH = 2;

export const DECEASED_FURTHER_INFORMATION_MAX_CHARACTER_LENGTH = 500;

export const HOME_ADDRESS_MIN_LENGTH = 2;

export const HOME_ADDRESS_MAX_LENGTH = 100;

export const HOME_TOWN_OR_CITY_MAX_LENGTH = 100;

export const HOME_COUNTY_MIN_LENGTH = 3;

export const HOME_COUNTY_MAX_LENGTH = 50;

export const HOME_POSTCODE_MIN_LENGTH = 5;

export const HOME_POSTCODE_MAX_LENGTH = 8;

export const CORRESPONDENCE_TOWN_OR_CITY_MAX_LENGTH = 100;

export const HOME_ADDRESS_ALLOWED_CHARACTERS_REGEX =
  /^(?:[A-Z0-9\s'.,\/\-]|&)+$/iv;

export const HOME_TOWN_OR_CITY_ALLOWED_CHARACTERS_REGEX = /^[A-Z\s\-']+$/iv;

export const HOME_POSTCODE_ALLOWED_CHARACTERS_REGEX = /^[A-Z0-9\s]+$/iv;

export const ALPHANUMERIC_CHARACTER_REGEX = /[A-Z0-9]/iv;

// Shared free-text rules, mirrored by the API's validated types. A letter keeps its
// combining marks so an accent typed as a separate mark passes, but a bare mark does not.
// Words: letters, spaces, hyphens and apostrophes, starting with a letter (which also rules
// out spreadsheet formula prefixes). Used for people's names and relationship descriptions.
export const WORDS_ALLOWED_CHARACTERS_REGEX =
  /^\p{L}\p{M}*(?:\p{L}\p{M}*|[ '\-])*$/v;

// Party names (the paying party, a "care of" recipient, whether a person or an organisation)
// allow a little punctuation ("Smith & Co., Ltd") but need a letter or number.
export const PARTY_NAME_ALLOWED_CHARACTERS_REGEX =
  /^(?:[ '.,\-]|&)*(?:\p{L}\p{M}*|\p{N})(?:\p{L}\p{M}*|\p{N}|[ '.,\-]|&)*$/v;

// Prose keeps its line breaks and tabs but rejects angle brackets and other control or format characters.
export const PROSE_UNSAFE_CHARACTERS_REGEX = /[<>]|[[\p{Cc}\p{Cf}]--[\n\r\t]]/v;

// Any control or format character (line breaks, tabs, zero-width and direction marks), for single-line values.
export const CONTROL_CHARACTERS_REGEX = /[\p{Cc}\p{Cf}]/v;

// Reference text (coroner's reference): empty, or starting with a letter or digit. No `i` flag,
// so "ſ" is not folded to "s" and the rule matches the API's ASCII-only one.
export const REFERENCE_TEXT_ALLOWED_CHARACTERS_REGEX =
  /^(?:[A-Za-z0-9][A-Za-z0-9 .\/\-]*)?$/v;

export const MAX_APP_REF_LENGTH = 11;

export const DATE_MONTH_INDEX_OFFSET = 1;
export const MAX_DATE_DAY_LENGTH = 2;
export const MAX_DATE_MONTH_LENGTH = 2;
export const MAX_DATE_YEAR_LENGTH = 4;

export const MINIMUM_DATE_PART_VALUE = 0;

export const EMPTY_ARR_LENGTH = 0;

export const NIL_BILL_GROSS_TOTAL = 0;

export const CLIENT_DETAILS_ERROR = {
  INVALID_DATE: "Please enter a valid date",
  NON_NUMERIC_DATE: "Please enter date of birth in the format expected",
  NOT_WHOLE_NUMBER_DATE: "Date of birth must be made up of whole numbers",
  INVALID_YEAR: "Year of birth must include 4 numbers",
  MISSING_DOB_INPUT: "Please enter date of birth",
  FUTURE_DATE: "Date of birth must not be in the future",
  FIRST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH:
    "First name(s) cannot exceed 100 characters",
  LAST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH:
    "Last name cannot exceed 100 characters",
  FIRST_NAME_INVALID_CHARACTERS:
    "First name(s) must only include letters, spaces, hyphens and apostrophes",
  LAST_NAME_INVALID_CHARACTERS:
    "Last name must only include letters, spaces, hyphens and apostrophes",
  LAST_NAME_AT_BIRTH_EXCEEDS_MAX_CHARACTER_LENGTH:
    "Last name at birth cannot exceed 100 characters",
  LAST_NAME_AT_BIRTH_INVALID_CHARACTERS:
    "Last name at birth must only include letters, spaces, hyphens and apostrophes",
  MISSING_FIRST_NAME: "Please enter your client's first name",
  MISSING_LAST_NAME: "Please enter your client's last name",
  MISSING_LAST_NAME_AT_BIRTH: "Please enter the client's birth name",
  NAME_CHANGE_NOT_SELECTED:
    "Select yes if your client has ever changed their last name",
  HAS_NINO_NOT_SELECTED:
    "Select yes if your client has a National Insurance number",
  HAS_PREV_APPLICATION_NOT_SELECTED:
    "Select whether your client has applied for legal aid for an inquest before",
  CORRESPONDENCE_ADDRESS_SOURCE_NOT_SELECTED:
    "Select where we should send your client's correspondence",
  CORRESPONDENCE_RECIPIENT_NOT_SELECTED:
    "Select if you want to add a 'care of' recipient for your client's mail",
  MISSING_NINO: "You must enter the client's National Insurance Number",
  INVALID_NINO: "You must enter a valid National Insurance Number",
  APPLICATION_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH:
    "Application cannot exceed 11 characters",
  APPLICATION_REFERENCE_INVALID_CHARACTERS:
    "Reference must start with a letter or number and only include letters, numbers, spaces, full stops, forward slashes and hyphens",
  CONFLICTING_NO_FIXED_ABODE_AND_HOME_ADDRESS:
    "Either select if your client has no fixed abode or enter the client's home address",
  MISSING_HOME_ADDRESS_LINE_1:
    "Enter address line 1, typically the building and street",
  HOME_ADDRESS_LINE_1_MIN_MAX_LENGTH:
    "Address line 1 must be between 2 and 100 characters",
  HOME_ADDRESS_LINE_1_REQUIRES_ALPHANUMERIC_CHARACTER:
    "Address line 1 must include at least 1 letter or number",
  HOME_ADDRESS_LINE_1_INVALID_CHARACTERS:
    "Address line 1 must only include letters, numbers, spaces, hyphens, apostrophes, commas, full stops, forward slashes and ampersands",
  HOME_ADDRESS_LINE_2_MIN_MAX_LENGTH:
    "Address line 2 must be between 2 and 100 characters",
  HOME_ADDRESS_LINE_2_REQUIRES_ALPHANUMERIC_CHARACTER:
    "Address line 2 must include at least 1 letter or number",
  HOME_ADDRESS_LINE_2_INVALID_CHARACTERS:
    "Address line 2 must only include letters, numbers, spaces, hyphens, apostrophes, commas, full stops, forward slashes and ampersands",
  MISSING_HOME_TOWN_OR_CITY: "Enter town or city",
  HOME_TOWN_OR_CITY_MIN_MAX_LENGTH:
    "Town or city must be between 2 and 100 characters",
  HOME_TOWN_OR_CITY_INVALID_CHARACTERS:
    "Town or city must only include letters, spaces, hyphens and apostrophes",
  HOME_COUNTY_MIN_MAX_LENGTH: "County must be between 3 and 50 characters",
  HOME_COUNTY_INVALID_CHARACTERS:
    "County must only include letters, spaces, hyphens and apostrophes",
  MISSING_HOME_POSTCODE: "Enter postcode",
  HOME_POSTCODE_MIN_MAX_LENGTH: "Postcode must be between 5 and 8 characters",
  HOME_POSTCODE_INVALID_CHARACTERS:
    "Postcode must only include letters, numbers and spaces",
  INVALID_HOME_POSTCODE: "Please enter a valid UK postcode",
  INVALID_CORRESPONDENCE_SOURCE_FOR_NO_FIXED_ABODE:
    "You cannot select your client's UK home address when they have no fixed abode",
  MISSING_CORRESPONDENCE_ADDRESS_LINE_1: "Please enter address line 1",
  CORRESPONDENCE_ADDRESS_LINE_1_MIN_MAX_LENGTH:
    "Address line 1 must be between 2 and 100 characters",
  CORRESPONDENCE_ADDRESS_LINE_1_REQUIRES_ALPHANUMERIC_CHARACTER:
    "Address line 1 must include at least 1 letter or number",
  CORRESPONDENCE_ADDRESS_LINE_1_INVALID_CHARACTERS:
    "Address line 1 must only include letters, numbers, spaces, hyphens, apostrophes, commas, full stops, forward slashes and ampersands",
  CORRESPONDENCE_ADDRESS_LINE_2_MIN_MAX_LENGTH:
    "Address line 2 must be between 2 and 100 characters",
  CORRESPONDENCE_ADDRESS_LINE_2_REQUIRES_ALPHANUMERIC_CHARACTER:
    "Address line 2 must include at least 1 letter or number",
  CORRESPONDENCE_ADDRESS_LINE_2_INVALID_CHARACTERS:
    "Address line 2 must only include letters, numbers, spaces, hyphens, apostrophes, commas, full stops, forward slashes and ampersands",
  MISSING_CORRESPONDENCE_TOWN_OR_CITY: "Please enter town or city",
  CORRESPONDENCE_TOWN_OR_CITY_MIN_MAX_LENGTH:
    "Town or city must be between 2 and 100 characters",
  CORRESPONDENCE_TOWN_OR_CITY_INVALID_CHARACTERS:
    "Town or city must only include letters, spaces, hyphens and apostrophes",
  CORRESPONDENCE_COUNTY_MIN_MAX_LENGTH:
    "County must be between 3 and 50 characters",
  CORRESPONDENCE_COUNTY_INVALID_CHARACTERS:
    "County must only include letters, spaces, hyphens and apostrophes",
  MISSING_CORRESPONDENCE_POSTCODE: "Please enter postcode",
  CORRESPONDENCE_POSTCODE_MIN_MAX_LENGTH:
    "Postcode must be between 5 and 8 characters",
  CORRESPONDENCE_POSTCODE_INVALID_CHARACTERS:
    "Postcode must only include letters, numbers and spaces",
  INVALID_CORRESPONDENCE_POSTCODE: "Please enter a valid UK postcode",
  MISSING_CORRESPONDENCE_RECIPIENT_PERSON_NAME:
    "Please enter the person's name",
  CORRESPONDENCE_RECIPIENT_PERSON_NAME_EXCEEDS_MAX_CHARACTER_LENGTH:
    "Person's name must be 100 characters or less",
  CORRESPONDENCE_RECIPIENT_PERSON_NAME_INVALID_CHARACTERS:
    "Person's name must include a letter or number, and only use letters, numbers, spaces, apostrophes, commas, full stops, hyphens and ampersands",
  MISSING_CORRESPONDENCE_RECIPIENT_ORGANISATION_NAME:
    "Please enter the organisation name",
  CORRESPONDENCE_RECIPIENT_ORGANISATION_NAME_EXCEEDS_MAX_CHARACTER_LENGTH:
    "Organisation name must be 100 characters or less",
  CORRESPONDENCE_RECIPIENT_ORGANISATION_NAME_INVALID_CHARACTERS:
    "Organisation name must include a letter or number, and only use letters, numbers, spaces, apostrophes, commas, full stops, hyphens and ampersands",
};

export const CORRESPONDENCE_ADDRESS_SOURCE = {
  USE_CLIENT_HOME_ADDRESS: "USE_CLIENT_HOME_ADDRESS",
  USE_SPECIFIED_ADDRESS: "USE_SPECIFIED_ADDRESS",
  USE_PROVIDER_ADDRESS: "USE_PROVIDER_ADDRESS",
} as const;

export const CORRESPONDENCE_RECIPIENT_TYPE = {
  PERSON: "PERSON",
  ORGANISATION: "ORGANISATION",
} as const;

export const DECEASED_DETAILS_ERROR = {
  MISSING_FIRST_NAME: "Enter the deceased's first name",
  MISSING_LAST_NAME: "Enter the deceased's last name",
  FIRST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH:
    "First name must be 100 characters or less",
  LAST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH:
    "Last name must be 100 characters or less",
  FIRST_NAME_INVALID_CHARACTERS:
    "First name must only include letters, spaces, hyphens and apostrophes",
  LAST_NAME_INVALID_CHARACTERS:
    "Last name must only include letters, spaces, hyphens and apostrophes",
  MISSING_DATE_OF_DEATH_INPUT: "Please enter date of death",
  NON_NUMERIC_DATE_OF_DEATH:
    "Please enter date of death in the format expected",
  NOT_WHOLE_NUMBER_DATE_OF_DEATH:
    "Date of death must be made up of whole numbers",
  INVALID_YEAR_OF_DEATH: "Year of death must include 4 numbers",
  FUTURE_DATE_OF_DEATH: "Date of death must not be in the future",
  MISSING_DATE_OF_BIRTH_INPUT: "Please enter date of birth",
  NON_NUMERIC_DATE_OF_BIRTH:
    "Please enter date of birth in the format expected",
  NOT_WHOLE_NUMBER_DATE_OF_BIRTH:
    "Date of birth must be made up of whole numbers",
  INVALID_YEAR_OF_BIRTH: "Year of birth must include 4 numbers",
  FUTURE_DATE_OF_BIRTH: "Date of birth must not be in the future",
  DATE_OF_BIRTH_AFTER_DATE_OF_DEATH:
    "Date of birth must not be after date of death",
  DATE_OF_DEATH_BEFORE_DATE_OF_BIRTH:
    "Date of death must not be before date of birth",
  INVALID_DATE: "Please enter a valid date",
  RELATIONSHIP_SELECTION_REQUIRED:
    "Select yes if your client meets the definition of a family member",
  RELATIONSHIP_REQUIRED_MIN_MAX:
    "Relationship to deceased must be a maximum of 70 characters and a minimum of 1.",
  RELATIONSHIP_EXCEEDS_MAX_CHARACTER_LENGTH:
    "Relationship must be 70 characters or less",
  RELATIONSHIP_INVALID_CHARACTERS:
    "Relationship must only include letters, spaces, hyphens and apostrophes",
  CORONER_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH:
    "Coroner reference must be 50 characters or less",
  CORONER_REFERENCE_INVALID_CHARACTERS:
    "Coroner reference must start with a letter or number and only include letters, numbers, spaces, full stops, forward slashes and hyphens",
  FURTHER_INFORMATION_SELECTION_REQUIRED:
    "Select yes if there are any other applications for legal aid being made by family members for an inquest arising from this same incident",
  FURTHER_INFORMATION_MIN_MAX:
    "Linked case details must be between 2 and 500 characters",
  FURTHER_INFORMATION_INVALID_CHARACTERS:
    "Linked case details must not include < or > or control characters",
};

export const LAST_WORKING_DATE_ERROR = {
  MISSING_LAST_WORKING_DATE: "Enter the last working date",
  NON_NUMERIC_LAST_WORKING_DATE:
    "Enter the last working date in the format expected",
  NOT_WHOLE_NUMBER_LAST_WORKING_DATE:
    "Last working date must be made up of whole numbers",
  INVALID_YEAR_LAST_WORKING_DATE:
    "Year of last working date must include 4 numbers",
  INVALID_LAST_WORKING_DATE: "Enter a valid last working date",
  FUTURE_LAST_WORKING_DATE: "Last working date must be today or in the past",
};

export const INQUEST_OUTCOME_ERROR = {
  MISSING_SELECTION: "You must select at least one inquest outcome",
};

export const FUNDING_POST_INQUEST_ERROR = {
  MISSING_SELECTION:
    "Select whether the matter has progressed to alternate funding post-inquest",
};

export const RECOVERY_COST_ERROR = {
  MISSING_SELECTION: "Select whether the recovery cost has been made",
};

export const RECOVERY_COST_VALUE = {
  YES: "YES",
  NO: "NO",
  DONT_KNOW: "DONT_KNOW",
} as const;

export const FINANCIAL_RECOVERY_COSTS_ERROR = {
  COSTS_TOO_LONG: "Costs must be 35 characters or fewer",
  DAMAGES_TOO_LONG: "Damages must be 35 characters or fewer",
  INTEREST_TOO_LONG: "Interest must be 35 characters or fewer",
  PREVIOUS_PRE_CERTIFICATE_COSTS_TOO_LONG:
    "Previous pre-certificate costs must be 35 characters or fewer",
  MISSING_COSTS: "Enter the costs",
  INVALID_COSTS: "Costs must be a valid amount with up to 2 decimal places",
  MISSING_DAMAGES: "Enter the damages",
  INVALID_DAMAGES: "Damages must be a valid amount with up to 2 decimal places",
  MISSING_INTEREST: "Enter the interest",
  INVALID_INTEREST:
    "Interest must be a valid amount with up to 2 decimal places",
  MISSING_PREVIOUS_PRE_CERTIFICATE_COSTS:
    "Enter the previous pre-certificate costs",
  INVALID_PREVIOUS_PRE_CERTIFICATE_COSTS:
    "Previous pre-certificate costs must be a valid amount with up to 2 decimal places",
};

export const PRE_CERTIFICATE_COSTS_ERROR = {
  TOO_LONG: "Pre-certificate costs must be 35 characters or fewer",
  MISSING: "Enter the previous pre-certificate costs",
  INVALID:
    "Previous pre-certificate costs must be a valid amount with up to 2 decimal places",
};

export const FUNDING_POST_INQUEST_VALUE = {
  YES: "YES",
  NO: "NO",
  DONT_KNOW: "DONT_KNOW",
} as const;

export const FUNDING_POST_INQUEST_OPTIONS = [
  { value: "YES", text: "Yes" },
  { value: "NO", text: "No" },
  { value: "DONT_KNOW", text: "Don't know" },
] as const;

export const RECOVERY_COST_OPTIONS = [
  { value: "YES", text: "Yes" },
  { value: "NO", text: "No" },
  { value: "DONT_KNOW", text: "Don't know" },
] as const;

export const INQUEST_OUTCOME_OPTIONS = [
  {
    value: "ACCIDENT_OR_MISADVENTURE",
    text: "Accident or misadventure",
    hint: "An unintended or unexpected outcome, with misadventure occasionally involving a deliberate risk that unfortunately turned fatal.",
  },
  {
    value: "ALCOHOL_OR_DRUGS_RELATED",
    text: "Alcohol or drugs related",
    hint: "Alcohol, drugs or both has been the ultimate cause of death.",
  },
  {
    value: "INDUSTRIAL_DISEASE",
    text: "Industrial disease",
    hint: "Death resulting from an illness contracted at work.",
  },
  {
    value: "NARRATIVE_CONCLUSION",
    text: "Narrative conclusion",
    hint: "A number of words that make up a brief factual statement of how the deceased came by their death.",
  },
  {
    value: "NATURAL_CAUSES",
    text: "Natural causes",
    hint: "Death without outside triggers or suspicious circumstances.",
  },
  {
    value: "OPEN_CONCLUSION",
    text: "Open conclusion",
    hint: "Used when there is insufficient evidence to safely conclude any other specific outcome.",
  },
  {
    value: "ROAD_TRAFFIC_COLLISION",
    text: "Road traffic collision",
    hint: "Deaths that arise from collisions involving vehicles on a public road from other accidental events involving vehicles.",
  },
  {
    value: "STILLBIRTH",
    text: "Stillbirth",
    hint: "The death of a baby before or during birth after a defined number of weeks of pregnancy.",
  },
  {
    value: "SUICIDE",
    text: "Suicide",
    hint: "A conclusion confirming an individual or their actions deliberately ended their own life.",
  },
  {
    value: "UNLAWFUL_OR_LAWFUL_KILLING",
    text: "Unlawful or lawful killing",
    hint: "Findings of homicide (such as murder or manslaughter) or justifiable deaths (such as lawful self-defense).",
  },
] as const;

export type InquestOutcomeValue =
  (typeof INQUEST_OUTCOME_OPTIONS)[number]["value"];

export const DECEASED_NAME_PAGE = {
  HEADING: "What is the name of the deceased?",
  FORM_PATH: "/apply/deceased-details/name",
  BACK_PATH: "/apply/proceeding",
  NEXT_PATH: "apply/deceased-details/dod",
  FIRST_NAME_LABEL: "First name",
  LAST_NAME_LABEL: "Last name",
};

export const PROCEEDING_ERROR = {
  NO_PROCEEDING_SPECIFIED: "Select what your client wants legal aid for",
  NO_CONFIRMATION_SPECIFIED: "Please select either yes or no to continue.",
  NO_PROCEEDINGS_IN_LIST: "A case must have a minimum of 1 proceeding",
};

// Anchored at both ends, ASCII only and with spaces only between the blocks, as in the API.
// `i` with `v` would otherwise let "ſ" pass as "s". At most 3 spaces per gap keeps a value
// within the API's 15 character limit. Callers normalise (NFC, trim) first, as the API does.
export const NINO_REGEX =
  /^(?=\p{ASCII}+$)(?!BG)(?!GB)(?!NK)(?!KN)(?!TN)(?!NT)(?!ZZ)[A-CEG-HJ-TW-Z]{2}[ ]{0,3}[0-9]{6}[ ]{0,3}[A-D]$/iv;

export const UK_POSTCODE_REGEX =
  /^(GIR\s?0AA|[A-Z]{1,2}[0-9][A-Z0-9]?\s?[0-9][A-Z]{2})$/iv;

export const PROCEEDING_OPTIONS = [
  {
    proceedingId: "IQ011",
    proceedingName: "An individual has died in police custody",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ012",
    proceedingName: "An individual has died during police pursuit",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ013",
    proceedingName: "An individual has died following a police shooting",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ014",
    proceedingName: "An individual has died in prison",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ015",
    proceedingName:
      "An individual has died following release from custody / prison",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ016",
    proceedingName: "An individual has died in a young offender’s institution",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ017",
    proceedingName:
      "An individual has died in detention under the Mental Health Act 1983",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ018",
    proceedingName:
      "An individual has died during or following medical care or treatment",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ019",
    proceedingName:
      "An individual has died following failure, or alleged failure, to provide medical treatment",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ020",
    proceedingName:
      "An individual has died while receiving mental health care in the community",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ021",
    proceedingName:
      "An individual has died while receiving care in the community (non-mental health)",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ022",
    proceedingName: "An individual has died while in supported living",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ023",
    proceedingName:
      "An individual has died following failure, or alleged failure, to provide care services",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ024",
    proceedingName: "An individual has died from alleged safeguarding failures",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ025",
    proceedingName:
      "A child has died that was subject to a care or interim care order",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ026",
    proceedingName:
      "A child has died following from failure, or alleged failure, to take a child into care",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ027",
    proceedingName:
      "A child has died from alleged deliberate abuse of a child in care",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ028",
    proceedingName: "A child has died by alleged suicide",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ029",
    proceedingName:
      "A child has died that was subject to safeguarding concerns",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ030",
    proceedingName: "A child has died that was referred to social services",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ031",
    proceedingName:
      "A child has died with Special Educational Needs and Disabilities (SEND)",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ032",
    proceedingName: "An individual has died in an educational setting",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ033",
    proceedingName:
      "An individual has died from failures, or alleged failures, of an educational institution",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ034",
    proceedingName: "An individual has died in immigration detention",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ035",
    proceedingName:
      "An individual has died that was seeking asylum in the country",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ036",
    proceedingName:
      "An individual has died from alleged issues with the condition of housing",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ037",
    proceedingName:
      "An individual has died in connection with their lack of housing",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ038",
    proceedingName:
      "An individual has died following the termination of disability benefits",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ039",
    proceedingName:
      "An individual has died following alleged mental health issues while in the military",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ040",
    proceedingName: "An individual has died from a road traffic collision",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ041",
    proceedingName:
      "An individual has died in an incident involving public transport",
    matterType: "INQUEST",
  },
  {
    proceedingId: "IQ042",
    proceedingName: "A family member has died (Other)",
    matterType: "INQUEST",
  },
];

export const PUBLIC_AUTHORITY_ERROR = {
  NO_SELECTION: "Please select an interested party",
};

export const CORONERS_LETTER_ERROR = {
  NO_FILE_CHOSEN: "Select a file",
  FILE_TOO_LARGE: "{filename} must be smaller than 10MB",
  FILE_IS_EMPTY: "{filename} is empty",
  INVALID_FILE_TYPE: "{filename} must be a JPG, PNG, BMP or PDF",
  FILE_SCAN_FOUND_VIRUS: "{filename} contains a virus",
  ONLY_ONE_FILE_ALLOWED:
    "You can only upload one file. Delete the existing file before uploading a new one",
};

export const INVALID_FILE_NAME_REGEX = /^[A-Za-z0-9.!\(\)_ \-]+$/iv;
export const INVALID_FILE_NAME =
  "{filename} has an invalid filename. Filenames should only include the letters a-z and A-Z, numbers 0-9, spaces, and the characters .!()_-";
export const CORONERS_LETTER_MAX_FILE_SIZE_BYTES = 10485760; // 10 * 1024 * 1024 (10MB)
export const CORONERS_LETTER_TOO_SMALL_FILE_SIZE_BYTES = 0;

export const CORONERS_LETTER_ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/bmp",
  "application/pdf",
];

export const CLAIM_EVIDENCE_ERROR = {
  NO_FILE_CHOSEN: "Select a file",
  MINIMUM_ONE_FILE_REQUIRED: "Minimum of one evidence file required",
  FILE_TOO_LARGE: "{filename} must be smaller than 10MB",
  FILE_IS_EMPTY: "{filename} is empty",
  INVALID_FILE_TYPE: "{filename} must be a JPG, PNG, BMP or PDF",
  FILE_SCAN_FOUND_VIRUS: "{filename} contains a virus",
};

export const CLAIM_EVIDENCE_MAX_FILE_SIZE_BYTES = 10485760; // 10 * 1024 * 1024 (10MB)
export const CLAIM_EVIDENCE_TOO_SMALL_FILE_SIZE_BYTES = 0;

export const CLAIM_EVIDENCE_ALLOWED_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/bmp",
  "application/pdf",
];

export const CLAIM_FINAL_BILL_TEMPLATE_ERROR = {
  NO_FILE_CHOSEN: "Select a file",
  FILE_REQUIRED: "Upload the LAA cost claim evidence template",
  FILE_TOO_LARGE: "{filename} must be smaller than 10MB",
  FILE_IS_EMPTY: "{filename} is empty",
  INVALID_FILE_TYPE: "{filename} must be a valid .xlsx file",
  FILE_SCAN_FOUND_VIRUS: "{filename} contains a virus",
  MACROS_NOT_ALLOWED: "{filename} must not contain macros",
  ONLY_ONE_FILE_ALLOWED:
    "You can only upload one file. Delete the existing file before uploading a new one",
};

export const CLAIM_FINAL_BILL_TEMPLATE_MAX_FILE_SIZE_BYTES = 10485760; // 10 * 1024 * 1024 (10MB)
export const CLAIM_FINAL_BILL_TEMPLATE_TOO_SMALL_FILE_SIZE_BYTES = 0;

export const CLAIM_FINAL_BILL_TEMPLATE_ALLOWED_FILE_TYPES = [
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
];

export const FILE_DELETED_MESSAGE = "{filename} has been deleted successfully";

// Code the inquests API returns when an uploaded spreadsheet contains macros.
export const MACROS_NOT_ALLOWED_REJECTION_CODE = "MACROS_NOT_ALLOWED";

export const CLIENT_DECLARATION_ERROR = {
  NO_CONFIRMATION:
    "You need to confirm the declaration to submit this application",
};

export const VALIDATE_APPLICATION_ERROR = {
  NO_CORONERS_LETTER:
    "A coroner's letter is required to submit this application",
};

export const OFFICE_ACCOUNTS_ERROR = {
  NO_OFFICE_SELECTED: "Select an office",
};

// Buffer before the Entra access-token expiry at which the session is treated as expired.
export const SESSION_EXPIRY_BUFFER_MS = 60_000;
// 20 minutes.
export const SESSION_IDLE_TIMEOUT_MS = 1_200_000;
// 12 hours from login.
export const SESSION_ABSOLUTE_TIMEOUT_MS = 43_200_000;

export const SESSION_TERMINATION_REASONS = {
  USER_LOGOUT: "user_logout",
  IDLE_TIMEOUT: "idle_timeout",
  ABSOLUTE_TIMEOUT: "absolute_timeout",
  CREDENTIAL_EXPIRY: "credential_expiry",
  INVALID_SESSION: "invalid_session",
  CREDENTIAL_REJECTED: "credential_rejected",
} as const;

export const AUTH_FAILURE_REASONS = {
  IDP_ERROR: "idp_error",
  MISSING_CODE: "missing_code",
  TOKEN_ACQUISITION_FAILED: "token_acquisition_failed",
  SESSION_REGENERATION_FAILED: "session_regeneration_failed",
  INVALID_CREDENTIAL_EXPIRY: "invalid_credential_expiry",
} as const;

// OAuth 2.0 / OIDC error codes; anything else is logged as "other" to keep free text out of logs.
export const ALLOWED_IDP_ERROR_CODES: readonly string[] = [
  "access_denied",
  "invalid_request",
  "unauthorized_client",
  "unsupported_response_type",
  "invalid_scope",
  "server_error",
  "temporarily_unavailable",
  "interaction_required",
  "login_required",
  "consent_required",
];

export const UNRECOGNISED_IDP_ERROR_CODE = "other";

export const HTTP_CREATED = 201;

export const HTTP_OK = 200;
export const HTTP_BAD_REQUEST = 400;
export const HTTP_UNAUTHORIZED = 401;
export const HTTP_FORBIDDEN = 403;
export const HTTP_NOT_FOUND = 404;
export const HTTP_REQUEST_TIMEOUT = 408;
export const HTTP_UNPROCESSABLE_CONTENT = 422;
export const HTTP_TOO_MANY_REQUESTS = 429;
export const HTTP_INTERNAL_SERVER_ERROR = 500;
export const HTTP_BAD_GATEWAY = 502;
export const HTTP_SERVICE_UNAVAILABLE = 503;
export const HTTP_GATEWAY_TIMEOUT = 504;

export const ERROR_PAGE_MESSAGE = {
  FORBIDDEN: "Forbidden",
  NOT_FOUND: "Page not found",
  INTERNAL_SERVER_ERROR: "Internal Server Error",
};
