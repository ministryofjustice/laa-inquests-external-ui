// Records every file id the app asks the mock API to delete, so E2E specs can
// assert on deletions via the inspection server started in testMsw.ts.
const deletedFileIds = new Set<string>();

export const recordDeletedFile = (fileId: string): void => {
  deletedFileIds.add(fileId);
};

export const wasFileDeleted = (fileId: string): boolean =>
  deletedFileIds.has(fileId);
