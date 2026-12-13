import { startEmailWorker } from "../modules/email/email.worker.js";
import { mail } from "../config/mail.js";
import { shutdown } from "../utils/shutdown.js";

const worker = startEmailWorker();

shutdown(async () => {
  await worker.close();
  mail.close();
});
