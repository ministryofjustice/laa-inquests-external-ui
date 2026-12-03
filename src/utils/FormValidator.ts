import moment from "moment";
import {
  DATE_MONTH_INDEX_OFFSET,
  MAX_DATE_DAY_LENGTH,
  MAX_DATE_MONTH_LENGTH,
  MAX_DATE_YEAR_LENGTH,
  MAX_CHARACTER_LENGTH,
  MINIMUM_DATE_PART_VALUE,
} from "#src/infrastructure/locales/constants.js";
import {
  isPartyName,
  isWordsText,
  normaliseFreeText,
} from "#src/utils/textRules.js";

export interface DateParts {
  day?: string;
  month?: string;
  year?: string;
}

export interface TextInputMessages {
  missing: string;
  invalidCharacters: string;
  exceedsMaxLength: string;
}

export class FormValidator {
  protected exceedsMaxLength(
    inputValue: string | undefined,
    maxLength: number,
  ): boolean {
    return typeof inputValue === "string" && inputValue.length > maxLength;
  }

  /**
   * Checks a text input made of words (a person's name, a relationship) the way the API does:
   * trimmed, then required, then limited to letters, spaces, hyphens and apostrophes, then
   * capped in length. Returns the first failure.
   */
  protected validateWordsInput(
    value: string | undefined,
    messages: TextInputMessages,
    maxLength = MAX_CHARACTER_LENGTH,
  ): { text: string } | undefined {
    return this.validateTextInput(value, isWordsText, messages, maxLength);
  }

  /**
   * The same checks for the name of a person or organisation on a letter (the paying party,
   * a "care of" recipient): letters, numbers, spaces and a little punctuation.
   */
  protected validatePartyNameInput(
    value: string | undefined,
    messages: TextInputMessages,
    maxLength = MAX_CHARACTER_LENGTH,
  ): { text: string } | undefined {
    return this.validateTextInput(value, isPartyName, messages, maxLength);
  }

  private validateTextInput(
    value: string | undefined,
    isAllowed: (text: string) => boolean,
    messages: TextInputMessages,
    maxLength: number,
  ): { text: string } | undefined {
    if (typeof value !== "string") {
      return undefined;
    }

    const text = normaliseFreeText(value);

    if (text === "") {
      return { text: messages.missing };
    }

    if (!isAllowed(text)) {
      return { text: messages.invalidCharacters };
    }

    if (text.length > maxLength) {
      return { text: messages.exceedsMaxLength };
    }

    return undefined;
  }

  protected validateFormInputValue(
    inputValue: string | undefined,
    checkIsEmpty = true,
  ): boolean {
    return checkIsEmpty
      ? typeof inputValue === "string" && inputValue === ""
      : this.exceedsMaxLength(inputValue, MAX_CHARACTER_LENGTH);
  }
  protected checkDateFieldsAreEmpty(
    day: string | undefined,
    month: string | undefined,
    year: string | undefined,
  ): boolean {
    const isDayEmpty = this.validateFormInputValue(day, true);
    const isMonthEmpty = this.validateFormInputValue(month, true);
    const isYearEmpty = this.validateFormInputValue(year, true);

    return isDayEmpty || isMonthEmpty || isYearEmpty;
  }
  protected checkDateIsNotANumber(
    day: string | undefined,
    month: string | undefined,
    year: string | undefined,
  ): boolean {
    const isDayNaN = isNaN(parseInt(day ?? "", 10));
    const isMonthNaN = isNaN(parseInt(month ?? "", 10));
    const isYearNaN = isNaN(parseInt(year ?? "", 10));
    return isDayNaN || isMonthNaN || isYearNaN;
  }

  protected checkDateIsWholeNumber(
    day: string | undefined,
    month: string | undefined,
    year: string | undefined,
  ): boolean {
    return [day, month, year].every((part) =>
      Number.isInteger(Number(part ?? "")),
    );
  }

  protected checkDateIsValid(
    day: string | undefined,
    month: string | undefined,
    year: string | undefined,
  ): boolean {
    const dayNum = Number(day);
    const monthNum = Number(month);
    const yearNum = Number(year);

    return moment([
      yearNum,
      monthNum - DATE_MONTH_INDEX_OFFSET,
      dayNum,
    ]).isValid();
  }

  protected checkDateYearIsFourDigits(year: string | undefined): boolean {
    return (
      !this.exceedsMaxLength(year, MAX_DATE_YEAR_LENGTH) &&
      /^[1-9]\d{3}$/v.test((year ?? "").trim())
    );
  }

  protected checkDatePartsArePositive(
    day: string | undefined,
    month: string | undefined,
    year: string | undefined,
  ): boolean {
    return (
      Number(day) > MINIMUM_DATE_PART_VALUE &&
      Number(month) > MINIMUM_DATE_PART_VALUE &&
      Number(year) > MINIMUM_DATE_PART_VALUE
    );
  }

  protected validateDateInput(
    day: string | undefined,
    month: string | undefined,
    year: string | undefined,
    errors: {
      missing: string;
      nonNumeric: string;
      notWholeNumber: string;
      invalidYear: string;
      invalidDate: string;
      futureDate: string;
    },
  ): string | undefined {
    if (this.checkDateFieldsAreEmpty(day, month, year)) {
      return errors.missing;
    }

    if (this.checkDateIsNotANumber(day, month, year)) {
      return errors.nonNumeric;
    }

    if (!this.checkDateIsWholeNumber(day, month, year)) {
      return errors.notWholeNumber;
    }

    if (this.exceedsMaxLength(day, MAX_DATE_DAY_LENGTH)) {
      return errors.invalidDate;
    }

    if (this.exceedsMaxLength(month, MAX_DATE_MONTH_LENGTH)) {
      return errors.invalidDate;
    }

    if (!this.checkDatePartsArePositive(day, month, year)) {
      return errors.invalidDate;
    }

    if (!this.checkDateIsValid(day, month, year)) {
      return errors.invalidDate;
    }

    if (!this.checkDateYearIsFourDigits(year)) {
      return errors.invalidYear;
    }

    const date = moment([
      Number(year),
      Number(month) - DATE_MONTH_INDEX_OFFSET,
      Number(day),
    ]);
    if (date.toDate() > new Date()) {
      return errors.futureDate;
    }

    return undefined;
  }

  protected validateMinMaxLength(
    inputValue: string | undefined,
    minLength: number,
    maxLength: number,
  ): boolean {
    return (
      typeof inputValue === "string" &&
      (inputValue.length < minLength || inputValue.length > maxLength)
    );
  }

  protected isDateStrictlyAfter(first: DateParts, second: DateParts): boolean {
    const bothDatesValid =
      !this.checkDateFieldsAreEmpty(first.day, first.month, first.year) &&
      !this.checkDateIsNotANumber(first.day, first.month, first.year) &&
      this.checkDateIsValid(first.day, first.month, first.year) &&
      !this.checkDateFieldsAreEmpty(second.day, second.month, second.year) &&
      !this.checkDateIsNotANumber(second.day, second.month, second.year) &&
      this.checkDateIsValid(second.day, second.month, second.year);

    if (!bothDatesValid) {
      return false;
    }

    const firstDate = moment([
      Number(first.year),
      Number(first.month) - DATE_MONTH_INDEX_OFFSET,
      Number(first.day),
    ]);
    const secondDate = moment([
      Number(second.year),
      Number(second.month) - DATE_MONTH_INDEX_OFFSET,
      Number(second.day),
    ]);

    return firstDate.isAfter(secondDate, "day");
  }
}
