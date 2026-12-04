export interface IHealthRepository {
  checkConnection(): Promise<void>;
}
