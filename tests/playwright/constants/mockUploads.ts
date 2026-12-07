// Shared between the mock API (running in the test server process) and the
// Playwright specs, so both sides agree on upload ids and where to inspect them.

export const MOCK_INSPECTION_PORT = 3001;

// Files named `isolated-<uuid>.<ext>` are given `<uuid>` as their upload id by
// the mock API, so parallel specs never share an id and can check its fate.
const ISOLATED_UPLOAD_PATTERN =
  /^isolated-(?<fileId>[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\./v;

export const buildIsolatedUploadFileName = (
  fileId: string,
  extension: string,
): string => `isolated-${fileId}.${extension}`;

export const extractIsolatedUploadFileId = (
  fileName: string,
): string | undefined => ISOLATED_UPLOAD_PATTERN.exec(fileName)?.groups?.fileId;
