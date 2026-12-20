import { bootstrap, processStartFields, shutdownOnSignal } from "./bootstrap";
import { Tokens } from "./container";

const { container, logger } = bootstrap("worker");
container.resolve(Tokens.jobWorker).start();
logger.info("process.start", processStartFields());

shutdownOnSignal(container, logger);
