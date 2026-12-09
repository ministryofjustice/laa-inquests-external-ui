import { randomUUID } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";

export const DELETED_FILES_INSPECTION_PORT = 3001;

// Used by the SessionHelper e2e spec (tests/playwright/e2e/session-helper.spec.ts)
const TRACKED_UPLOAD_FILE_NAME_PATTERN =
  /^tracked-(?<fileId>[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\./v;

interface TrackedUpload {
  fileId: string;
  fileName: string;
}

export const createTrackedUpload = (extension: string): TrackedUpload => {
  const fileId = randomUUID();
  return { fileId, fileName: `tracked-${fileId}.${extension}` };
};

export const extractTrackedUploadFileId = (
  fileName: string,
): string | undefined =>
  TRACKED_UPLOAD_FILE_NAME_PATTERN.exec(fileName)?.groups?.fileId;

const wasTrackedUploadDeleted = async (
  request: APIRequestContext,
  fileId: string,
): Promise<boolean> => {
  const response = await request.get(
    `http://localhost:${DELETED_FILES_INSPECTION_PORT}/deleted-files/${fileId}`,
  );
  const { deleted } = (await response.json()) as { deleted: boolean };
  return deleted;
};

export const expectTrackedUploadDeleted = async (
  request: APIRequestContext,
  fileId: string,
): Promise<void> => {
  await expect
    .poll(async () => await wasTrackedUploadDeleted(request, fileId))
    .toBe(true);
};

export const expectTrackedUploadKept = async (
  request: APIRequestContext,
  fileId: string,
): Promise<void> => {
  expect(await wasTrackedUploadDeleted(request, fileId)).toBe(false);
};
