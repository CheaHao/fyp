// Mock for p-queue ESM-only package
class PQueue {
  private concurrency: number;

  constructor(opts?: { concurrency?: number; interval?: number; intervalCap?: number }) {
    this.concurrency = opts?.concurrency ?? 1;
  }

  async add<T>(fn: () => Promise<T>): Promise<T> {
    return fn();
  }

  get size(): number {
    return 0;
  }

  get pending(): number {
    return 0;
  }
}

export default PQueue;
