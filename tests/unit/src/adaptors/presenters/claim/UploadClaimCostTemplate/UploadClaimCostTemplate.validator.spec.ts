import { strict as assert } from "assert";
import { UploadClaimCostTemplateValidator } from "#src/adaptors/presenters/claim/UploadClaimCostTemplate/UploadClaimCostTemplate.validator.js";
import { CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_MB } from "#src/infrastructure/locales/constants.js";
import { copy, copyGroup } from "#tests/unit/helpers/copy.js";

const CLAIM_COST_TEMPLATE_ERROR = copyGroup(
  "forms.uploadClaimCostTemplate.errors",
);
const templateError = (code: string, filename: string): string =>
  copy(`forms.uploadClaimCostTemplate.errors.${code}`, { filename });

describe("UploadClaimCostTemplateValidator", () => {
  describe("validateTemplateSelection", () => {
    it("returns error when no template has been uploaded", () => {
      const validator = new UploadClaimCostTemplateValidator();

      const result = validator.validateTemplateSelection(undefined);

      assert.deepEqual(result, {
        templateError: {
          text: CLAIM_COST_TEMPLATE_ERROR.FILE_REQUIRED,
        },
      });
    });

    it("returns no error when a template has been uploaded", () => {
      const validator = new UploadClaimCostTemplateValidator();

      const result = validator.validateTemplateSelection({
        costTemplateId: "template-id-123",
        costTemplateFilename: "cost-template.xlsx",
      });

      assert.deepEqual(result, {});
    });
  });

  describe("validateTemplateUploadFile", () => {
    it("returns error when no file is chosen", () => {
      const validator = new UploadClaimCostTemplateValidator();

      const result = validator.validateTemplateUploadFile(undefined);

      assert.deepEqual(result, {
        templateError: { text: CLAIM_COST_TEMPLATE_ERROR.NO_FILE_CHOSEN },
      });
    });

    it("returns error when the file type is not an excel spreadsheet", () => {
      const validator = new UploadClaimCostTemplateValidator();

      const result = validator.validateTemplateUploadFile({
        mimetype: "application/pdf",
        originalname: "file1.pdf",
        size: 100,
      } as Express.Multer.File);

      assert.deepEqual(result, {
        templateError: {
          text: templateError("INVALID_FILE_TYPE", "file1.pdf"),
        },
      });
    });

    it("returns error when the file is larger than 10MB", () => {
      const validator = new UploadClaimCostTemplateValidator();

      const result = validator.validateTemplateUploadFile({
        mimetype:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        originalname: "cost-template.xlsx",
        size: 11 * 1024 * 1024,
      } as Express.Multer.File);

      assert.deepEqual(result, {
        templateError: {
          text: copy("forms.uploadClaimCostTemplate.errors.FILE_TOO_LARGE", {
            filename: "cost-template.xlsx",
            maxSize: CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_MB,
          }),
        },
      });
    });

    it("returns error when the file is empty", () => {
      const validator = new UploadClaimCostTemplateValidator();

      const result = validator.validateTemplateUploadFile({
        mimetype:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size: 0,
        originalname: "cost-template.xlsx",
      } as Express.Multer.File);

      assert.deepEqual(result, {
        templateError: {
          text: templateError("FILE_IS_EMPTY", "cost-template.xlsx"),
        },
      });
    });

    it("returns no error for a valid xlsx file", () => {
      const validator = new UploadClaimCostTemplateValidator();

      const result = validator.validateTemplateUploadFile({
        mimetype:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size: 100,
      } as Express.Multer.File);

      assert.deepEqual(result, {});
    });

    it("returns an invalid file type error for a legacy xls file", () => {
      const validator = new UploadClaimCostTemplateValidator();

      const result = validator.validateTemplateUploadFile({
        mimetype: "application/vnd.ms-excel",
        originalname: "cost-template.xls",
        size: 100,
      } as Express.Multer.File);

      assert.deepEqual(result, {
        templateError: {
          text: templateError("INVALID_FILE_TYPE", "cost-template.xls"),
        },
      });
    });

    it("returns error when a template has already been uploaded", () => {
      const validator = new UploadClaimCostTemplateValidator();

      const result = validator.validateTemplateUploadFile(
        {
          mimetype:
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          size: 100,
        } as Express.Multer.File,
        {
          costTemplateId: "template-id-123",
          costTemplateFilename: "cost-template.xlsx",
        },
      );

      assert.deepEqual(result, {
        templateError: {
          text: CLAIM_COST_TEMPLATE_ERROR.ONLY_ONE_FILE_ALLOWED,
        },
      });
    });

    it("rejects a template whose file name contains HTML even though the request bypassed the browser", () => {
      const validator = new UploadClaimCostTemplateValidator();
      const originalname = "<img src=x onerror=alert(1)>.xlsx";

      const result = validator.validateTemplateUploadFile({
        originalname,
        mimetype:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size: 100,
      } as Express.Multer.File);

      assert.deepEqual(result, {
        templateError: {
          text: copy("common.fileUpload.invalidFileName", {
            filename: originalname,
          }),
        },
      });
    });
  });
});
