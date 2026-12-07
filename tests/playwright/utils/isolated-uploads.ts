import { randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import { expect } from "../fixtures/index.js";
import {
  buildIsolatedUploadFileName,
  MOCK_INSPECTION_PORT,
} from "../constants/mockUploads.js";

export interface IsolatedUpload {
  fileId: string;
  fileName: string;
}

export const createIsolatedUpload = (extension: string): IsolatedUpload => {
  const fileId = randomUUID();
  return { fileId, fileName: buildIsolatedUploadFileName(fileId, extension) };
};

const checkFileWasDeleted = async (
  request: APIRequestContext,
  fileId: string,
): Promise<boolean> => {
  const response = await request.get(
    `http://localhost:${MOCK_INSPECTION_PORT}/deleted-files/${fileId}`,
  );
  const { deleted } = (await response.json()) as { deleted: boolean };
  return deleted;
};

export const expectUploadDeleted = async (
  request: APIRequestContext,
  fileId: string,
): Promise<void> => {
  await expect
    .poll(async () => await checkFileWasDeleted(request, fileId))
    .toBe(true);
};

export const expectUploadKept = async (
  request: APIRequestContext,
  fileId: string,
): Promise<void> => {
  expect(await checkFileWasDeleted(request, fileId)).toBe(false);
};
