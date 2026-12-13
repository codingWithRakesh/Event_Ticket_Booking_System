import { startEmailWorker } from "../modules/email/email.worker.js";
import { checkMail, mail } from "../config/mail.js";
import { shutdown } from "../utils/shutdown.js";

const worker = startEmailWorker();
worker.on("ready", () => console.log("Email worker connected to Redis"));
void checkMail();

shutdown(async () => {
  await worker.close();
  mail.close();
});
