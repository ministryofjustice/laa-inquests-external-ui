import { initAll as initGOVUK } from "govuk-frontend";
import { initAll as initMOJ } from "@ministryofjustice/frontend";
import {
  MultiFileUpload,
  type MultiFileUploadConfig,
  type MultiFileUploadInstance,
  type UploadResponseFile,
  type UploadResponseSuccess,
} from "@ministryofjustice/frontend/moj/components/multi-file-upload/multi-file-upload.mjs";
import {
  CLAIM_EVIDENCE_MAX_FILE_SIZE_BYTES,
  CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_BYTES,
  CORONERS_LETTER_MAX_FILE_SIZE_BYTES,
  EMPTY_ARR_LENGTH,
  INVALID_FILE_NAME_REGEX,
} from "#src/infrastructure/locales/constants.js";
import { escapeHtml } from "#src/utils/html.js";
import { initialiseCoronersLetterUpload } from "#src/infrastructure/build/coronersLetterUpload.js";
import { initialiseUploadContinueGuard } from "#src/infrastructure/build/uploadContinueGuard.js";

const COPY_RESET_DELAY_MS = 10000;
const DELETE_ANNOUNCEMENT_DELAY_MS = 250;

interface FileSizeLimit {
  maxFileSizeBytes: number;
}

// Texts rendered from en.json by the page template into data attributes
interface UploadCopy {
  fileTooLargeMessage: string;
  invalidFileNameMessage: string;
  fileDeletedMessage: string;
  errorTitlePrefix: string;
  deleteButtonText: string;
}

interface MultiFileUploadBehaviour {
  sizeLimit: FileSizeLimit;
  clearFailedRowsOnNewAttempt: boolean;
  copy: UploadCopy;
}

function readUploadCopy(root: HTMLElement): UploadCopy {
  const { dataset } = root;
  return {
    fileTooLargeMessage: dataset.fileTooLargeMessage ?? "",
    invalidFileNameMessage: dataset.invalidFileNameMessage ?? "",
    fileDeletedMessage: dataset.fileDeletedMessage ?? "",
    errorTitlePrefix: dataset.errorTitlePrefix ?? "",
    deleteButtonText: dataset.deleteButtonText ?? "",
  };
}

interface PendingDelete {
  button: HTMLButtonElement;
  fileName: string;
  focusTarget: HTMLElement | null;
}

interface ContinueGuardElements {
  form: HTMLFormElement;
  status: HTMLElement;
  waitMessage: string;
}

function getContinueGuardElements(): ContinueGuardElements {
  const form = document.querySelector<HTMLFormElement>(
    "[data-upload-continue-form]",
  );
  const status = form?.querySelector<HTMLElement>("[data-upload-status]");
  const waitMessage = status?.dataset.waitMessage;
  if (
    form === null ||
    status === undefined ||
    status === null ||
    waitMessage === undefined ||
    waitMessage === ""
  ) {
    throw new Error("Missing upload Continue form or waiting message");
  }
  return { form, status, waitMessage };
}

// Mirrors the row/error markup the widget renders for a server-rejected file, since the
// ingress blocks oversized or invalid files before they would reach server-side validation.
function renderClientSideUploadError(
  upload: MultiFileUploadInstance,
  file: File,
  message: string,
): void {
  const $row = upload.getFileRow(file);
  const $message = $row.querySelector(".moj-multi-file-upload__message");
  if ($message !== null) {
    $message.innerHTML = upload.getErrorHtml(new Error(message));
  }

  upload.$feedbackContainer.classList.remove("moj-hidden");
  upload.$feedbackContainer
    .querySelector(".moj-multi-file-upload__list")
    ?.append($row);
  upload.$status.textContent = message;
}

function findNeighbouringDeleteButton(
  button: HTMLButtonElement,
): HTMLElement | null {
  const $row = button.closest(".moj-multi-file-upload__row");
  const $sibling =
    $row?.nextElementSibling ?? $row?.previousElementSibling ?? null;
  return (
    $sibling?.querySelector<HTMLElement>(".moj-multi-file-upload__delete") ??
    null
  );
}

/* Clears the server-rendered "minimum/file required" validation error (summary banner, file
input error state, and title prefix) left over from a prior full-page submit */
function clearStaleValidationError(root: Element, titlePrefix: string): void {
  document.querySelector(".govuk-error-summary")?.remove();

  const $formGroup = root.querySelector(".govuk-form-group--error");
  $formGroup?.classList.remove("govuk-form-group--error");
  $formGroup?.querySelectorAll(".govuk-error-message").forEach(($message) => {
    $message.remove();
  });

  root.querySelectorAll(".govuk-file-upload--error").forEach(($input) => {
    $input.classList.remove("govuk-file-upload--error");
  });

  if (titlePrefix !== "" && document.title.startsWith(titlePrefix)) {
    document.title = document.title.slice(titlePrefix.length);
  }
}

// Rejects oversized files in the browser so they never leave the page: otherwise the request
// is sent and blocked at the ingress (ModSecurity 403) before the server can return the error.
//
// Uploads are also serialised: the widget normally fires one XHR per file concurrently, and each
// request appends to the same session-held file list. Concurrent requests read the same snapshot
// and overwrite one another's changes, so only the last upload survives. Queuing the uploads makes
// each request finish (and persist its session change) before the next one starts.
class SizeValidatedMultiFileUpload extends MultiFileUpload {
  readonly #sizeLimit: FileSizeLimit;
  readonly #copy: UploadCopy;
  readonly #clearFailedRowsOnNewAttempt: boolean;
  readonly #pendingFiles: File[] = [];
  readonly #clearWaitingMessage: () => void;
  #pendingDeletes: PendingDelete[] = [];
  #isUploading = false;

  constructor(
    root: Element,
    config: MultiFileUploadConfig,
    behaviour: MultiFileUploadBehaviour,
    continueGuard: ContinueGuardElements,
  ) {
    super(root, config);
    const { sizeLimit, clearFailedRowsOnNewAttempt, copy } = behaviour;
    this.#sizeLimit = sizeLimit;
    this.#copy = copy;
    this.#clearFailedRowsOnNewAttempt = clearFailedRowsOnNewAttempt;
    this.#clearWaitingMessage = initialiseUploadContinueGuard(
      continueGuard.form,
      continueGuard.status,
      continueGuard.waitMessage,
      () => this.#isUploading || this.#pendingFiles.length > EMPTY_ARR_LENGTH,
    );

    // Detect upload completion by wrapping the widget's own exit/error hooks, which fire once the
    // XHR resolves. The base class populates these hooks with no-ops, so wrapping is safe.
    const {
      config: { hooks },
    } = this;
    if (hooks !== undefined) {
      const {
        exitHook: originalExitHook,
        errorHook: originalErrorHook,
        deleteHook: originalDeleteHook,
      } = hooks;
      hooks.exitHook = (upload, file, xhr, textStatus): void => {
        originalExitHook?.(upload, file, xhr, textStatus);
        clearStaleValidationError(this.$root, this.#copy.errorTitlePrefix);
        this.#onUploadComplete();
      };
      hooks.errorHook = (upload, file, xhr, textStatus): void => {
        originalErrorHook?.(upload, file, xhr, textStatus);
        this.#onUploadComplete();
      };
      hooks.deleteHook = (upload, file, xhr, textStatus): void => {
        originalDeleteHook?.(upload, file, xhr, textStatus);
        this.#onDeleteComplete();
      };
    }
    this.$root.addEventListener("click", (event) => {
      this.#recordPendingDelete(event);
    });
  }

  // The widget interpolates filenames and server messages straight into innerHTML, so
  // these overrides escape them (or set them as text) before they reach the DOM.
  override getFileRow({ name }: File): HTMLElement {
    const $row = super.getFileRow(new File([], ""));
    const $filename = $row.querySelector(".moj-multi-file-upload__filename");
    if ($filename !== null) {
      $filename.textContent = name;
    }
    return $row;
  }

  override getDeleteButton(file: UploadResponseFile): HTMLElement {
    const { originalname } = file;
    const $button = super.getDeleteButton({ ...file, originalname: "" });
    const $label = $button.querySelector(".govuk-visually-hidden");
    if ($label !== null) {
      $label.textContent = originalname;
      // The widget hardcodes English "Delete" before the hidden file name
      $label.previousSibling?.replaceWith(`${this.#copy.deleteButtonText} `);
    }
    return $button;
  }

  override getSuccessHtml(success: UploadResponseSuccess): string {
    return super.getSuccessHtml({
      ...success,
      messageHtml: escapeHtml(success.messageText),
    });
  }

  override getErrorHtml(error: Error): string {
    return super.getErrorHtml(new Error(escapeHtml(error.message)));
  }

  override uploadFiles(files: FileList): void {
    if (this.#clearFailedRowsOnNewAttempt) {
      this.#clearFailedUploadRows();
    }
    this.#pendingFiles.push(...Array.from(files));
    this.#processNextFile();
  }

  // A row only gets `.moj-multi-file-upload__error` once its own XHR (or client-side check)
  // has failed; in-flight rows and successfully uploaded rows are left alone.
  #clearFailedUploadRows(): void {
    this.$feedbackContainer
      .querySelectorAll(".moj-multi-file-upload__row")
      .forEach(($row) => {
        if ($row.querySelector(".moj-multi-file-upload__error") !== null) {
          $row.remove();
        }
      });
  }

  #processNextFile(): void {
    if (this.#isUploading) {
      return;
    }

    const file = this.#pendingFiles.shift();
    if (file === undefined) {
      this.#clearWaitingMessage();
      return;
    }

    this.#isUploading = true;
    try {
      this.uploadFile(file);
    } catch {
      // entryHook rejected the file (e.g. invalid name), so no XHR was sent.
      this.#onUploadComplete();
    }
  }

  #onUploadComplete(): void {
    this.#isUploading = false;
    this.#processNextFile();
  }

  #recordPendingDelete({ target }: Event): void {
    if (
      !(target instanceof HTMLButtonElement) ||
      !target.classList.contains("moj-multi-file-upload__delete")
    ) {
      return;
    }

    const fileName =
      target.querySelector(".govuk-visually-hidden")?.textContent.trim() ?? "";
    this.#pendingDeletes.push({
      button: target,
      fileName,
      focusTarget: findNeighbouringDeleteButton(target),
    });
  }

  #onDeleteComplete(): void {
    // A disconnected button means its row was removed, i.e. that delete succeeded.
    // Matching this way stays correct when several deletes are in flight at once.
    const completed = this.#pendingDeletes.filter(
      ({ button }) => !button.isConnected,
    );
    const latest = completed.pop();
    if (latest === undefined) {
      return;
    }

    this.#pendingDeletes = this.#pendingDeletes.filter(
      ({ button }) => button.isConnected,
    );

    this.#moveFocusAfterDelete(latest.focusTarget);
    this.#announce(
      this.#copy.fileDeletedMessage.replace(
        "{filename}",
        () => latest.fileName,
      ),
    );
  }

  #moveFocusAfterDelete(focusTarget: HTMLElement | null): void {
    if (focusTarget?.isConnected === true) {
      focusTarget.focus();
    } else {
      const $fallback =
        this.$root.querySelector<HTMLElement>(
          ".moj-multi-file-upload__delete",
        ) ??
        this.$root.querySelector<HTMLElement>(".moj-multi-file-upload__input");
      $fallback?.focus();
    }
  }

  #announce(message: string): void {
    this.$status.textContent = "";
    window.setTimeout(() => {
      this.$status.textContent = message;
    }, DELETE_ANNOUNCEMENT_DELAY_MS);
  }

  override uploadFile(file: File): void {
    if (file.size > this.#sizeLimit.maxFileSizeBytes) {
      renderClientSideUploadError(
        this,
        file,
        this.#copy.fileTooLargeMessage.replace("{filename}", () => file.name),
      );
      // Rejected in the browser, so no XHR completion hook will fire.
      this.#onUploadComplete();
    } else {
      super.uploadFile(file);
    }
  }
}

function resolveUploadConfig(): {
  uploadRouteBase: string;
  behaviour: Omit<MultiFileUploadBehaviour, "copy">;
} {
  const isUploadClaimCostTemplatePage = window.location.pathname.startsWith(
    "/claim/upload-claim-cost-template",
  );
  const isCoronersLetterPage = window.location.pathname.startsWith(
    "/apply/upload-coroners-letter",
  );

  if (isUploadClaimCostTemplatePage) {
    return {
      uploadRouteBase: "/claim/upload-claim-cost-template",
      behaviour: {
        sizeLimit: {
          maxFileSizeBytes: CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_BYTES,
        },
        clearFailedRowsOnNewAttempt: true,
      },
    };
  } else if (isCoronersLetterPage) {
    return {
      uploadRouteBase: "/apply/upload-coroners-letter",
      behaviour: {
        sizeLimit: {
          maxFileSizeBytes: CORONERS_LETTER_MAX_FILE_SIZE_BYTES,
        },
        clearFailedRowsOnNewAttempt: false,
      },
    };
  } else {
    return {
      uploadRouteBase: "/claim/upload-evidence",
      behaviour: {
        sizeLimit: {
          maxFileSizeBytes: CLAIM_EVIDENCE_MAX_FILE_SIZE_BYTES,
        },
        clearFailedRowsOnNewAttempt: false,
      },
    };
  }
}

/* Keeps the server-rendered "no files uploaded yet" guidance in step with the widget, which
shows its uploaded-files container (by removing moj-hidden) once a row exists and hides it
again when the last row is deleted */
function initialiseUploadedFilesGuidance(root: Element): void {
  const $guidance = document.querySelector<HTMLElement>(
    "[data-uploaded-files-guidance]",
  );
  const $uploadedFiles = root.querySelector(".moj-multi-file__uploaded-files");
  if ($guidance === null || $uploadedFiles === null) {
    return;
  }

  const sync = (): void => {
    $guidance.classList.toggle(
      "moj-hidden",
      !$uploadedFiles.classList.contains("moj-hidden"),
    );
  };
  new MutationObserver(sync).observe($uploadedFiles, {
    attributes: true,
    attributeFilter: ["class"],
  });
  sync();
}

function initialiseMultiFileUpload(): void {
  const multiFileUploadElement = document.querySelector(
    '[data-module="moj-multi-file-upload"]',
  );

  if (multiFileUploadElement !== null) {
    // The widget uploads via XHR and cannot add fields to the request body,
    // so the CSRF token is passed in the query string instead.
    const csrfToken = document
      .querySelector('meta[name="csrf-token"]')
      ?.getAttribute("content");
    const csrfQuery =
      csrfToken !== null && csrfToken !== undefined && csrfToken !== ""
        ? `?_csrf=${encodeURIComponent(csrfToken)}`
        : "";

    const { uploadRouteBase, behaviour } = resolveUploadConfig();
    const { dataset } = multiFileUploadElement as HTMLElement;
    const copy = readUploadCopy(multiFileUploadElement as HTMLElement);

    // Constructed for its side effects (registers DOM listeners); the instance is not retained.
    // eslint-disable-next-line no-new -- see comment above
    new SizeValidatedMultiFileUpload(
      multiFileUploadElement,
      {
        uploadUrl: `${uploadRouteBase}/upload${csrfQuery}`,
        deleteUrl: `${uploadRouteBase}/delete${csrfQuery}`,
        uploadStatusText: dataset.uploadingStatusText ?? "",
        dropzoneHintText: dataset.dropzoneHintText ?? "",
        dropzoneButtonText: dataset.dropzoneButtonText ?? "",
        hooks: {
          entryHook: (upload: MultiFileUploadInstance, file: File): void => {
            /* eslint-disable-next-line require-unicode-regexp -- not expected to have unicode in filenames */
            const filepathRegex = new RegExp(INVALID_FILE_NAME_REGEX);
            if (!filepathRegex.test(file.name)) {
              const message = copy.invalidFileNameMessage.replace(
                "{filename}",
                () => file.name,
              );
              renderClientSideUploadError(upload, file, message);
              throw new Error(message);
            }
          },
        },
      },
      { ...behaviour, copy },
      getContinueGuardElements(),
    );
    initialiseUploadedFilesGuidance(multiFileUploadElement);
  }
}

function copyText(textElementId: string, copyElementId: string): void {
  const textElement = document.querySelector(textElementId);
  const copyElement = document.querySelector<HTMLButtonElement>(copyElementId);
  const screenReaderAlert = document.getElementById("copy-alert");

  if (
    textElement !== null &&
    copyElement !== null &&
    screenReaderAlert !== null
  ) {
    const { textContent: originalCopyText } = copyElement;
    const copiedText = copyElement.dataset.copiedText ?? "";
    const screenReaderAlertText = copyElement.dataset.copiedAlert ?? "";
    copyElement.addEventListener("click", (e) => {
      e.preventDefault();

      const text = textElement.textContent.trim();
      void window.navigator.clipboard.writeText(text);
      screenReaderAlert.textContent = screenReaderAlertText;
      copyElement.classList.add("disable-click");
      copyElement.textContent = copiedText;

      setTimeout(() => {
        screenReaderAlert.textContent = "";
        copyElement.classList.remove("disable-click");
        copyElement.textContent = originalCopyText;
      }, COPY_RESET_DELAY_MS);

      copyElement.blur();
    });
  }
}

const initialiseFrontendPackages = (): void => {
  if (typeof window !== "undefined") {
    try {
      initGOVUK();
      initialiseCoronersLetterUpload();
      initMOJ();
      initialiseMultiFileUpload();
      copyText("#claim-reference-number", "#copy-claim-reference-number");

      if (process.env.NODE_ENV !== "production") {
        console.log("Frontend packages loaded and initialised");
      }
    } catch (error: unknown) {
      console.error("Frontend initialization error:", error);
    }
  }
};

initialiseFrontendPackages();
