import { PublicAuthorityValidator } from "#src/adaptors/presenters/apply/PublicAuthority/PublicAuthority.validator.js";
import en from "#src/infrastructure/locales/en.json" with { type: "json" };
import { assert } from "chai";

describe("PublicAuthorityValidator", () => {
  describe("validatePublicAuthorityInput", () => {
    it("returns expected error message when no interested party (public authority) is selected", () => {
      const formValidator = new PublicAuthorityValidator();

      const formBody: Record<string, string> = {
        _csrf: "abcdefg",
      };

      const errorSummaries =
        formValidator.validatePublicAuthorityInput(formBody);

      assert.deepEqual(errorSummaries, {
        noPublicAuthoritySelected: {
          text: en.forms.publicAuthority.errors.NO_SELECTION,
        },
      });
    });

    it("returns no error when multiple authorities are selected", () => {
      const formValidator = new PublicAuthorityValidator();

      const formBody: Record<string, unknown> = {
        publicAuthorityOption: ["cabinet-office", "moj"],
      };

      const errorSummaries =
        formValidator.validatePublicAuthorityInput(formBody);

      assert.deepEqual(errorSummaries, {});
    });
  });
});
