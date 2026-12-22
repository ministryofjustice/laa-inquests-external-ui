import { PROCEEDING_OPTIONS as PROCEEDING_IDS } from "#src/infrastructure/locales/constants.js";
import { Formatter } from "#src/utils/Formatter.js";
import { copy } from "#tests/unit/helpers/copy.js";
import { expect } from "chai";

// The constant holds ids only; names are read from en.json like the adaptor does
const PROCEEDING_OPTIONS = PROCEEDING_IDS.map((option) => ({
  ...option,
  proceedingName: copy(
    `pages.apply.proceedings.options.${option.proceedingId}.name`,
  ),
}));

describe("Formatter", () => {
  describe("formatCurrency", () => {
    it("formats a numeric string as GBP currency", () => {
      const formatter = new Formatter();

      const formattedValue = formatter.formatCurrency("1200");

      expect(formattedValue).to.equal("£1,200.00");
    });

    it("returns an empty string when the input is missing or invalid", () => {
      const formatter = new Formatter();

      expect(formatter.formatCurrency(undefined)).to.equal("");
      expect(formatter.formatCurrency("not-a-number")).to.equal("");
    });
  });

  describe("filterAvailableOptions", () => {
    it("returns a full list of proceedings when no proceedings selected", () => {
      const formatter = new Formatter();
      const selectedProceedings: [] = [];

      const allProceedings = PROCEEDING_OPTIONS;
      expect(allProceedings.length).to.equal(32);
      const filteredList = formatter.filterAvailableOptions(
        selectedProceedings,
        allProceedings,
      );
      expect(filteredList.length).to.equal(32);
      expect(filteredList).to.deep.equal(allProceedings);
    });
    it("returns a filtered list of proceedings when one proceeding selected", () => {
      const formatter = new Formatter();
      const selectedProceedings = [
        {
          proceedingId: "IQ011",
          proceedingName: "An individual has died in police custody",
          matterType: "INQUEST",
        },
      ];

      const allProceedings = PROCEEDING_OPTIONS;
      expect(allProceedings.length).to.equal(32);
      const filteredList = formatter.filterAvailableOptions(
        selectedProceedings,
        allProceedings,
      );
      expect(filteredList.length).to.equal(31);
      filteredList.forEach((proceeding) => {
        expect(proceeding.proceedingId).not.to.equal(
          selectedProceedings[0].proceedingId,
        );
      });
    });
    it("returns a filtered list of proceedings when multiple proceedings selected", () => {
      const formatter = new Formatter();
      const selectedProceedings = [
        {
          proceedingId: "IQ011",
          proceedingName: "An individual has died in police custody",
          matterType: "INQUEST",
        },
        {
          proceedingId: "IQ014",
          proceedingName: "An individual has died in prison",
          matterType: "INQUEST",
        },
      ];

      const allProceedings = PROCEEDING_OPTIONS;
      expect(allProceedings.length).to.equal(32);
      const filteredList = formatter.filterAvailableOptions(
        selectedProceedings,
        allProceedings,
      );
      expect(filteredList.length).to.equal(30);
      filteredList.forEach((proceeding) => {
        expect(proceeding.proceedingId).not.to.equal(
          selectedProceedings[0].proceedingId,
        );
        expect(proceeding.proceedingId).not.to.equal(
          selectedProceedings[1].proceedingId,
        );
      });
    });
    it("filters out duplicate values", () => {
      const formatter = new Formatter();
      const selectedProceedings = [
        {
          proceedingId: "IQ011",
          proceedingName: "An individual has died in police custody",
          matterType: "INQUEST",
        },
        {
          proceedingId: "IQ011",
          proceedingName: "An individual has died in police custody",
          matterType: "INQUEST",
        },
      ];

      const allProceedings = PROCEEDING_OPTIONS;
      expect(allProceedings.length).to.equal(32);
      const filteredList = formatter.filterAvailableOptions(
        selectedProceedings,
        allProceedings,
      );
      expect(filteredList.length).to.equal(31);
      filteredList.forEach((proceeding) => {
        expect(proceeding.proceedingId).not.to.equal(
          selectedProceedings[0].proceedingId,
        );
      });
    });
  });
  describe("formatSelectedIntoTableRows", () => {
    it("returns the proceeding description text in the key property of the returned row object", () => {
      const formatter = new Formatter();
      const selectedProceeding = {
        proceedingId: "IQ011",
        proceedingName: "An individual has died in police custody",
        matterType: "INQUEST",
      };

      const tableRow =
        formatter.formatSelectedIntoTableRows(selectedProceeding);

      expect(tableRow.key).to.deep.equal({
        text: "An individual has died in police custody",
      });
      expect(tableRow.value).to.equal(undefined);
    });
    it("does not include an actions property (no remove link)", () => {
      const formatter = new Formatter();
      const selectedProceeding = {
        proceedingId: "IQ011",
        proceedingName: "An individual has died in police custody",
        matterType: "INQUEST",
      };

      const tableRow =
        formatter.formatSelectedIntoTableRows(selectedProceeding);

      expect(tableRow.actions).to.equal(undefined);
    });
  });
  describe("formatOptionsIntoList", () => {
    it("return a list containing an options object with text equal to a proceedingName and value equal to proceedingId when one proceeding provided", () => {
      const formatter = new Formatter();
      const proceedinglist = [
        {
          proceedingId: "IQ011",
          proceedingName: "An individual has died in police custody",
          matterType: "INQUEST",
        },
      ];

      const options = formatter.formatOptionsIntoList(proceedinglist);

      expect(options.length).to.equal(1);
      const [selectedOption] = options;
      expect(selectedOption.text).to.equal(
        "IQ011 - An individual has died in police custody",
      );
      expect(selectedOption.value).to.equal("IQ011");
    });
    it("returns multiple option objects with text equal to the proceedingName and value equal to proceedingIds", () => {
      const formatter = new Formatter();

      const allProceedings = PROCEEDING_OPTIONS;

      const options = formatter.formatOptionsIntoList(allProceedings);

      expect(options.length).to.equal(32);
      options.forEach((option, i) => {
        expect(option.text).to.equal(
          copy("pages.apply.proceedings.optionLabel", {
            id: allProceedings[i].proceedingId,
            name: allProceedings[i].proceedingName,
          }),
        );
        expect(option.value).to.equal(allProceedings[i].proceedingId);
      });
    });
  });

  describe("claim option formatting", () => {
    describe("formatNumberOfCounselOptions / formatNumberOfCounsel", () => {
      it("lists every number of counsel with its en.json text", () => {
        const options = new Formatter().formatNumberOfCounselOptions();

        expect(options).to.have.length(7);
        expect(options[0]).to.deep.equal({ value: "0", text: "0" });
        expect(options[6]).to.deep.equal({
          value: "6_OR_MORE",
          text: copy("pages.claim.numberOfCounsel.options.6_OR_MORE"),
        });
      });

      it("returns the text for a known value and nothing for an unknown one", () => {
        const formatter = new Formatter();

        expect(formatter.formatNumberOfCounsel("6_OR_MORE")).to.equal(
          copy("pages.claim.numberOfCounsel.options.6_OR_MORE"),
        );
        expect(formatter.formatNumberOfCounsel("99")).to.equal("");
        expect(formatter.formatNumberOfCounsel(undefined)).to.equal("");
      });
    });

    describe("yes / no / don't know", () => {
      it("labels funding and recovery options from the shared copy", () => {
        const formatter = new Formatter();
        const expected = [
          { value: "YES", text: copy("common.yes") },
          { value: "NO", text: copy("common.no") },
          { value: "DONT_KNOW", text: copy("common.dontKnow") },
        ];

        expect(formatter.formatFundingPostInquestOptions()).to.deep.equal(
          expected,
        );
        expect(formatter.formatRecoveryCostOptions()).to.deep.equal(expected);
      });

      it("shows unknown values as stored and nothing when absent", () => {
        const formatter = new Formatter();

        expect(formatter.formatYesNoDontKnow("DONT_KNOW")).to.equal(
          copy("common.dontKnow"),
        );
        expect(formatter.formatYesNoDontKnow("MAYBE")).to.equal("MAYBE");
        expect(formatter.formatYesNoDontKnow(undefined)).to.equal("");
      });
    });

    describe("formatInquestOutcomeOptions / formatInquestOutcome", () => {
      it("marks only the selected outcomes as checked and adds hints", () => {
        const options = new Formatter().formatInquestOutcomeOptions([
          "SUICIDE",
        ]);
        const suicide = options.find((option) => option.value === "SUICIDE");
        const stillbirth = options.find(
          (option) => option.value === "STILLBIRTH",
        );

        expect(options).to.have.length(10);
        expect(suicide?.checked).to.equal(true);
        expect(suicide?.hint.text).to.equal(
          copy("pages.claim.inquestOutcome.options.SUICIDE.hint"),
        );
        expect(stillbirth?.checked).to.equal(false);
      });

      it("shows unknown outcomes as stored", () => {
        const formatter = new Formatter();

        expect(formatter.formatInquestOutcome("NATURAL_CAUSES")).to.equal(
          copy("pages.claim.inquestOutcome.options.NATURAL_CAUSES.text"),
        );
        expect(formatter.formatInquestOutcome("OTHER")).to.equal("OTHER");
      });
    });

    describe("formatClaimType / formatClaimSubtype", () => {
      it("returns the en.json text for known claim types and subtypes", () => {
        const formatter = new Formatter();

        expect(formatter.formatClaimType("NIL_BILL")).to.equal(
          copy("pages.claim.claimType.options.NIL_BILL"),
        );
        expect(formatter.formatClaimSubtype("PROFIT_COST")).to.equal(
          copy("pages.claim.claimType.claimSubtype.options.PROFIT_COST"),
        );
      });

      it("shows unknown values as stored and nothing when absent", () => {
        const formatter = new Formatter();

        expect(formatter.formatClaimType("OTHER")).to.equal("OTHER");
        expect(formatter.formatClaimType(undefined)).to.equal("");
        expect(formatter.formatClaimSubtype("OTHER")).to.equal("OTHER");
        expect(formatter.formatClaimSubtype(undefined)).to.equal("");
      });
    });
  });
});
