import { strict as assert } from "assert";
import { UploadEvidenceValidator } from "#src/adaptors/presenters/claim/UploadEvidence/UploadEvidence.validator.js";
import {
  CLAIM_EVIDENCE_MAX_FILE_SIZE_BYTES,
  CLAIM_EVIDENCE_MAX_FILE_SIZE_MB,
} from "#src/infrastructure/locales/constants.js";
import { copy, copyGroup } from "#tests/unit/helpers/copy.js";

const CLAIM_EVIDENCE_ERROR = copyGroup("forms.claimEvidence.errors");

describe("UploadEvidenceValidator", () => {
  describe("validateEvidenceSelection", () => {
    it("returns error when evidence files are undefined", () => {
      const validator = new UploadEvidenceValidator();

      const result = validator.validateEvidenceSelection(undefined);

      assert.deepEqual(result, {
        evidenceError: {
          text: CLAIM_EVIDENCE_ERROR.MINIMUM_ONE_FILE_REQUIRED,
        },
      });
    });

    it("returns error when evidence files are empty", () => {
      const validator = new UploadEvidenceValidator();

      const result = validator.validateEvidenceSelection([]);

      assert.deepEqual(result, {
        evidenceError: {
          text: CLAIM_EVIDENCE_ERROR.MINIMUM_ONE_FILE_REQUIRED,
        },
      });
    });

    it("returns no error when at least one evidence file exists", () => {
      const validator = new UploadEvidenceValidator();

      const result = validator.validateEvidenceSelection([
        { id: "file-id-123", fileName: "test-evidence.pdf" },
      ]);

      assert.deepEqual(result, {});
    });
  });

  describe("validateEvidenceUploadFile", () => {
    const file = (originalname: string): Express.Multer.File =>
      ({
        originalname,
        mimetype: "application/pdf",
        size: 1024,
      }) as Express.Multer.File;

    it("returns an error when no file is chosen", () => {
      const result = new UploadEvidenceValidator().validateEvidenceUploadFile(
        undefined,
      );

      assert.deepEqual(result, {
        evidenceError: { text: CLAIM_EVIDENCE_ERROR.NO_FILE_CHOSEN },
      });
    });

    it("returns an error naming the file when the type is not allowed", () => {
      const result = new UploadEvidenceValidator().validateEvidenceUploadFile({
        ...file("evidence.exe"),
        mimetype: "application/octet-stream",
      } as Express.Multer.File);

      assert.deepEqual(result, {
        evidenceError: {
          text: copy("forms.claimEvidence.errors.INVALID_FILE_TYPE", {
            filename: "evidence.exe",
          }),
        },
      });
    });

    it("returns an error naming the file and the limit when it is too large", () => {
      const result = new UploadEvidenceValidator().validateEvidenceUploadFile({
        ...file("evidence.pdf"),
        size: CLAIM_EVIDENCE_MAX_FILE_SIZE_BYTES + 1,
      } as Express.Multer.File);

      assert.deepEqual(result, {
        evidenceError: {
          text: copy("forms.claimEvidence.errors.FILE_TOO_LARGE", {
            filename: "evidence.pdf",
            maxSize: CLAIM_EVIDENCE_MAX_FILE_SIZE_MB,
          }),
        },
      });
    });

    it("returns an error naming the file when it is empty", () => {
      const result = new UploadEvidenceValidator().validateEvidenceUploadFile({
        ...file("evidence.pdf"),
        size: 0,
      } as Express.Multer.File);

      assert.deepEqual(result, {
        evidenceError: {
          text: copy("forms.claimEvidence.errors.FILE_IS_EMPTY", {
            filename: "evidence.pdf",
          }),
        },
      });
    });

    it("accepts a file whose name uses only allowed characters", () => {
      const result = new UploadEvidenceValidator().validateEvidenceUploadFile(
        file("evidence (1)!_final-v2.pdf"),
      );

      assert.deepEqual(result, {});
    });

    for (const originalname of [
      "<img src=x onerror=alert(1)>.pdf",
      "x' onmouseover='alert(1).pdf",
      "C:\\fakepath\\evidence.pdf",
    ]) {
      it(`rejects the file name ${JSON.stringify(originalname)} even though the request bypassed the browser`, () => {
        const result = new UploadEvidenceValidator().validateEvidenceUploadFile(
          file(originalname),
        );

        assert.deepEqual(result, {
          evidenceError: {
            text: copy("common.fileUpload.invalidFileName", {
              filename: originalname,
            }),
          },
        });
      });
    }
  });
});
