import { createApp } from "./app";
import { bootstrap, processStartFields, shutdownOnSignal } from "./bootstrap";
import { Tokens } from "./container";

const { container, logger } = bootstrap("api");
const app = createApp(container);
const { port } = container.resolve(Tokens.config);

app.listen(port, () =>
  logger.info("process.start", {
    ...processStartFields(),
    "server.port": port,
  }),
);

shutdownOnSignal(
  container,
  logger,
  () =>
    new Promise((resolve, reject) =>
      app.close((error) => (error ? reject(error) : resolve())),
    ),
);
