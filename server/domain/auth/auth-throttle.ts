export interface AuthThrottle {
  reserve(fingerprint: string, now: number): Promise<boolean>
  clear(fingerprint: string): Promise<void>
  cleanup(now: number): Promise<void>
}
