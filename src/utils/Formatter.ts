import type {
  Proceeding,
  PublicAuthority,
} from "#src/infrastructure/express/session/index.types.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import {
  CLAIM_SUBTYPE_VALUES,
  CLAIM_TYPE_VALUE,
  NUMBER_OF_COUNSEL_VALUES,
  FUNDING_POST_INQUEST_VALUE,
  INQUEST_OUTCOME_VALUES,
  RECOVERY_COST_VALUE,
} from "#src/infrastructure/locales/constants.js";
import type { Option } from "../adaptors/presenters/apply/models/form.types.js";
import type { SummaryListRow } from "../adaptors/presenters/apply/models/summaryList.types.js";

const TWO_DECIMAL_PLACES = 2;

const YES_NO_DONT_KNOW_COPY_KEYS: Record<string, string> = {
  YES: "common.yes",
  NO: "common.no",
  DONT_KNOW: "common.dontKnow",
};
const NUMBER_OF_COUNSEL_COPY_PREFIX = "pages.claim.numberOfCounsel.options";
const INQUEST_OUTCOME_COPY_PREFIX = "pages.claim.inquestOutcome.options";

interface InquestOutcomeOption extends Option {
  hint: { text: string };
  checked: boolean;
}

const BYTES_PER_KB = 1024;
const MIN_DISPLAY_KB = 1;

const GBP_CURRENCY_FORMATTER = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  minimumFractionDigits: TWO_DECIMAL_PLACES,
  maximumFractionDigits: TWO_DECIMAL_PLACES,
});

export class Formatter {
  formatCurrency(inputValue: string | undefined): string {
    const parsedValue = Number(inputValue);
    if (typeof inputValue === "string" && Number.isFinite(parsedValue)) {
      return GBP_CURRENCY_FORMATTER.format(parsedValue);
    } else {
      return "";
    }
  }

  formatFileSize(fileSize: number | undefined): string {
    if (typeof fileSize !== "number" || !Number.isFinite(fileSize)) {
      return "";
    } else {
      const filesizeInKB = Math.max(
        MIN_DISPLAY_KB,
        Math.round(fileSize / BYTES_PER_KB),
      );
      return `${filesizeInKB}KB`;
    }
  }

  filterAvailableOptions(
    selectedProceedings: Proceeding[] | [],
    allProceedings: Proceeding[],
  ): Proceeding[] {
    const formattedProceedingOptions = allProceedings.filter(
      (option) =>
        !selectedProceedings.some(
          (selectedOption) =>
            selectedOption.proceedingId === option.proceedingId,
        ),
    );

    return formattedProceedingOptions;
  }

  formatOptionsIntoList(proceedingOptions: Proceeding[]): Option[] {
    return proceedingOptions.map((proceeding) => ({
      text: t("pages.apply.proceedings.optionLabel", {
        id: proceeding.proceedingId,
        name: proceeding.proceedingName,
      }),
      value: proceeding.proceedingId,
    }));
  }

  formatSelectedIntoTableRows(selectedProceeding: Proceeding): SummaryListRow {
    return {
      key: { text: selectedProceeding.proceedingName },
    };
  }

  formatIntoTableRows(
    selectedPublicAuthorities: PublicAuthority[],
  ): SummaryListRow[] {
    const formattedPublicAuthorities = selectedPublicAuthorities.map(
      (publicAuthority) => ({
        key: { text: publicAuthority.publicAuthorityDescription },
      }),
    );
    return formattedPublicAuthorities;
  }

  formatNumberOfCounselOptions(): Option[] {
    return NUMBER_OF_COUNSEL_VALUES.map((value) => ({
      value,
      text: t(`${NUMBER_OF_COUNSEL_COPY_PREFIX}.${value}`),
    }));
  }

  formatNumberOfCounsel(value?: string): string {
    const known = NUMBER_OF_COUNSEL_VALUES.find((option) => option === value);
    return known === undefined
      ? ""
      : t(`${NUMBER_OF_COUNSEL_COPY_PREFIX}.${known}`);
  }

  // Unknown values are shown as they were stored
  formatClaimType(value?: string): string {
    if (typeof value !== "string") {
      return "";
    }
    const known = Object.values(CLAIM_TYPE_VALUE).find(
      (type) => type === value,
    );
    return known === undefined
      ? value
      : t(`pages.claim.claimType.options.${known}`);
  }

  // Unknown values are shown as they were stored
  formatClaimSubtype(value?: string): string {
    if (typeof value !== "string") {
      return "";
    }
    const known = CLAIM_SUBTYPE_VALUES.find((subtype) => subtype === value);
    return known === undefined
      ? value
      : t(`pages.claim.claimType.claimSubtype.options.${known}`);
  }

  formatFundingPostInquestOptions(): Option[] {
    return this.#yesNoDontKnowOptions(
      Object.values(FUNDING_POST_INQUEST_VALUE),
    );
  }

  formatRecoveryCostOptions(): Option[] {
    return this.#yesNoDontKnowOptions(Object.values(RECOVERY_COST_VALUE));
  }

  // Unknown values are shown as they were stored
  formatYesNoDontKnow(value?: string): string {
    if (typeof value !== "string") {
      return "";
    }
    const copyKey = YES_NO_DONT_KNOW_COPY_KEYS[value] as string | undefined;
    return copyKey === undefined ? value : t(copyKey);
  }

  formatInquestOutcomeOptions(
    selectedOutcomes: readonly string[],
  ): InquestOutcomeOption[] {
    return INQUEST_OUTCOME_VALUES.map((value) => ({
      value,
      text: t(`${INQUEST_OUTCOME_COPY_PREFIX}.${value}.text`),
      hint: { text: t(`${INQUEST_OUTCOME_COPY_PREFIX}.${value}.hint`) },
      checked: selectedOutcomes.includes(value),
    }));
  }

  // Unknown values are shown as they were stored
  formatInquestOutcome(value: string): string {
    const known = INQUEST_OUTCOME_VALUES.find((outcome) => outcome === value);
    return known === undefined
      ? value
      : t(`${INQUEST_OUTCOME_COPY_PREFIX}.${known}.text`);
  }

  formatPublicAuthorityOptionsIntoList(
    publicAuthorityOptions: PublicAuthority[],
  ): Option[] {
    return publicAuthorityOptions.map((authority) => ({
      text: authority.publicAuthorityDescription,
      value: authority.publicAuthorityId,
    }));
  }

  #yesNoDontKnowOptions(values: readonly string[]): Option[] {
    return values.map((value) => ({
      value,
      text: t(YES_NO_DONT_KNOW_COPY_KEYS[value]),
    }));
  }
}
