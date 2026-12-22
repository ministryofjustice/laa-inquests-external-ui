import { strict as assert } from "assert";
import { JSDOM } from "jsdom";
import { updateUploadFileGroups } from "#src/infrastructure/build/uploadFileGroups.js";

describe("updateUploadFileGroups", () => {
  it("moves a failed upload into its group and shows both non-empty groups", () => {
    const dom = new JSDOM(`
      <section id="uploaded" class="moj-hidden">
        <div class="moj-multi-file-upload__list">
          <div class="moj-multi-file-upload__row" id="success"><span class="moj-multi-file-upload__success"></span></div>
          <div class="moj-multi-file-upload__row" id="failure"><span class="moj-multi-file-upload__error"></span></div>
        </div>
      </section>
      <section id="unsuccessful" class="moj-hidden">
        <div class="moj-multi-file-upload__list"></div>
      </section>
    `);
    const uploaded = dom.window.document.querySelector("#uploaded");
    const unsuccessful = dom.window.document.querySelector("#unsuccessful");
    assert.ok(uploaded);
    assert.ok(unsuccessful);

    updateUploadFileGroups(uploaded, unsuccessful);

    assert.equal(uploaded.classList.contains("moj-hidden"), false);
    assert.equal(unsuccessful.classList.contains("moj-hidden"), false);
    assert.deepEqual(
      Array.from(
        uploaded.querySelectorAll(".moj-multi-file-upload__row"),
        (row) => row.id,
      ),
      ["success"],
    );
    assert.deepEqual(
      Array.from(
        unsuccessful.querySelectorAll(".moj-multi-file-upload__row"),
        (row) => row.id,
      ),
      ["failure"],
    );
  });
});
