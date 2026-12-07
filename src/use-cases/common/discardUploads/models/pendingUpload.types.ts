export type UploadKind = "CORONERS_LETTER" | "CLAIM_EVIDENCE";

export interface PendingUpload {
  kind: UploadKind;
  fileId: string;
}
