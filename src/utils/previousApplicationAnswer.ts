import { PREVIOUS_APPLICATION_VALUE } from "#src/infrastructure/locales/constants.js";

export type PreviousApplicationAnswer =
  (typeof PREVIOUS_APPLICATION_VALUE)[keyof typeof PREVIOUS_APPLICATION_VALUE];

const ANSWERS: readonly string[] = Object.values(PREVIOUS_APPLICATION_VALUE);

export function isPreviousApplicationAnswer(
  value: unknown,
): value is PreviousApplicationAnswer {
  return typeof value === "string" && ANSWERS.includes(value);
}

export const getPreviousApplicationAnswer = (
  value: unknown,
): PreviousApplicationAnswer | undefined =>
  isPreviousApplicationAnswer(value) ? value : undefined;
