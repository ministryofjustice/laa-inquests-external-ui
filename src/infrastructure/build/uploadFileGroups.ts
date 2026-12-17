export function updateUploadFileGroups(
  uploaded: Element,
  unsuccessful: Element,
): void {
  const uploadedList = uploaded.querySelector(".moj-multi-file-upload__list");
  const unsuccessfulList = unsuccessful.querySelector(
    ".moj-multi-file-upload__list",
  );
  if (uploadedList === null || unsuccessfulList === null) {
    throw new Error("Missing upload file group list");
  }

  uploadedList
    .querySelectorAll(":scope > .moj-multi-file-upload__row")
    .forEach((row) => {
      if (row.querySelector(".moj-multi-file-upload__error") !== null) {
        unsuccessfulList.append(row);
      }
    });

  for (const group of [uploaded, unsuccessful]) {
    group.classList.toggle(
      "moj-hidden",
      group.querySelector(".moj-multi-file-upload__row") === null,
    );
  }
}
