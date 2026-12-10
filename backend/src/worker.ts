import { createContainer, Tokens } from "./container";
import { Database } from "./db/Database";

const container = createContainer();
container.resolve(Tokens.jobWorker).start();
console.log("Job worker started");

function shutdown(): void {
  void container
    .dispose()
    .then(() => Database.close())
    .then(
      () => process.exit(0),
      () => process.exit(1),
    );
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
