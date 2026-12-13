import { spawn } from "node:child_process";

// Keep the API and its three workers in one Render web service.
const entries = [
  "dist/index.js",
  "dist/workers/outbox.worker.js",
  "dist/workers/booking.worker.js",
  "dist/workers/email.worker.js",
];
const children = entries.map((entry) =>
  spawn(process.execPath, [entry], { stdio: "inherit" }),
);

let stopping = false;
function stop(exitCode: number) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) child.kill("SIGTERM");
}

process.once("SIGINT", () => stop(0));
process.once("SIGTERM", () => stop(0));

// Fail the service if a worker dies so the platform can restart the whole set.
children.forEach((child, index) => {
  child.once("error", () => {
    console.error("Could not start", entries[index]);
    stop(1);
  });
  child.once("exit", (code, signal) => {
    if (stopping) return;
    console.error(entries[index], "exited unexpectedly", signal ?? code);
    stop(1);
  });
});
