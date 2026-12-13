import { checkMail, mail } from "./config/mail.js";

if (!(await checkMail())) process.exitCode = 1;
mail.close();
