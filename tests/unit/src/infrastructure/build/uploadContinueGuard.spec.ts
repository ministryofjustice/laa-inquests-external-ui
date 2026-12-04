import { strict as assert } from "assert";
import { JSDOM } from "jsdom";
import { initialiseUploadContinueGuard } from "#src/infrastructure/build/uploadContinueGuard.js";

describe("initialiseUploadContinueGuard", () => {
  it("prevents form submission and displays a message while files are uploading", () => {
    const dom = new JSDOM("<form><p role='status'></p></form>");
    const form = dom.window.document.querySelector("form");
    const status =
      dom.window.document.querySelector<HTMLElement>('[role="status"]');
    assert.ok(form);
    assert.ok(status);

    initialiseUploadContinueGuard(form, status, "Wait for uploads", () => true);

    const submitted = form.dispatchEvent(
      new dom.window.Event("submit", { bubbles: true, cancelable: true }),
    );

    assert.equal(submitted, false);
    assert.equal(status.textContent, "Wait for uploads");
  });

  it("allows another submission after uploads finish without submitting automatically", () => {
    const dom = new JSDOM("<form><p role='status'></p></form>");
    const form = dom.window.document.querySelector("form");
    const status =
      dom.window.document.querySelector<HTMLElement>('[role="status"]');
    assert.ok(form);
    assert.ok(status);

    let submitCount = 0;
    form.addEventListener("submit", () => {
      submitCount += 1;
    });
    let uploading = true;
    const clearWaitingMessage = initialiseUploadContinueGuard(
      form,
      status,
      "Wait for uploads",
      () => uploading,
    );
    form.dispatchEvent(
      new dom.window.Event("submit", { bubbles: true, cancelable: true }),
    );
    assert.equal(status.textContent, "Wait for uploads");

    uploading = false;
    clearWaitingMessage();

    assert.equal(status.textContent, "");
    assert.equal(submitCount, 1);
    const submitted = form.dispatchEvent(
      new dom.window.Event("submit", { bubbles: true, cancelable: true }),
    );
    assert.equal(submitted, true);
    assert.equal(submitCount, 2);
  });

  it("keeps the waiting message visible while an upload is still pending", () => {
    const dom = new JSDOM("<form><p role='status'></p></form>");
    const form = dom.window.document.querySelector("form");
    const status =
      dom.window.document.querySelector<HTMLElement>('[role="status"]');
    assert.ok(form);
    assert.ok(status);

    const clearWaitingMessage = initialiseUploadContinueGuard(
      form,
      status,
      "Wait for uploads",
      () => true,
    );
    form.dispatchEvent(
      new dom.window.Event("submit", { bubbles: true, cancelable: true }),
    );

    clearWaitingMessage();

    assert.equal(status.textContent, "Wait for uploads");
  });
});
