import { createApp } from "./app";
import { createContainer, Tokens } from "./container";
import { DatabaseService } from "./db/DatabaseService";

const container = createContainer();
const app = createApp(container);
const { port } = container.resolve(Tokens.config);

app.listen(port, () => console.log(`Backend listening on port ${port}`));

function shutdown(): void {
  app.close(() => {
    void container
      .dispose()
      .then(() => DatabaseService.close())
      .then(
        () => process.exit(0),
        () => process.exit(1),
      );
  });
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
