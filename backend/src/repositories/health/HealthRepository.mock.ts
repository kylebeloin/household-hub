import type { IHealthRepository } from "./IHealthRepository";

export class MockHealthRepository implements IHealthRepository {
  calls = 0;

  constructor(private readonly error?: Error) {}

  async checkConnection(): Promise<void> {
    this.calls++;
    if (this.error) throw this.error;
  }
}
