import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import { INVALID_FILE_NAME_REGEX } from "#src/infrastructure/locales/constants.js";

export interface FileValidationOptions {
  allowedFileTypes: string[];
  maxFileSizeBytes: number;
  emptyFileSizeBytes: number;
  invalidFileTypeMessage: (filename: string) => string;
  fileTooLargeMessage: (filename: string) => string;
  fileIsEmptyMessage: (filename: string) => string;
}

export interface UploadedFileLike {
  mimetype: string;
  originalname: string;
  size: number;
}

// Server-side mirror of the browser filename rule, which a crafted request can bypass.
export function validateUploadedFileName(
  originalname: string,
): string | undefined {
  if (!INVALID_FILE_NAME_REGEX.test(originalname)) {
    return t("common.fileUpload.invalidFileName", { filename: originalname });
  }
}

export function validateUploadedFile(
  fileInput: UploadedFileLike,
  options: FileValidationOptions,
): string | undefined {
  const fileNameError = validateUploadedFileName(fileInput.originalname);
  if (fileNameError !== undefined) {
    return fileNameError;
  }

  if (!options.allowedFileTypes.includes(fileInput.mimetype)) {
    return options.invalidFileTypeMessage(fileInput.originalname);
  }

  if (fileInput.size > options.maxFileSizeBytes) {
    return options.fileTooLargeMessage(fileInput.originalname);
  }

  if (fileInput.size === options.emptyFileSizeBytes) {
    return options.fileIsEmptyMessage(fileInput.originalname);
  }
}
