export function initialiseUploadContinueGuard(
  form: HTMLFormElement,
  status: HTMLElement,
  waitMessage: string,
  isUploading: () => boolean,
): () => void {
  form.addEventListener("submit", (event) => {
    if (isUploading()) {
      event.preventDefault();
      status.textContent = waitMessage;
    }
  });

  return () => {
    if (!isUploading()) {
      status.textContent = "";
    }
  };
}
