export interface SubmissionLockPort {
  tryAcquire: (key: string) => Promise<boolean>;
  release: (key: string) => Promise<void>;
}
