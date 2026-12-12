import { EventEmitter } from "node:events";
import { it, expect, vi } from "vitest";

const signals = new EventEmitter();
const dispatchOne = vi.fn(async () => false);
const recover = vi.fn(async () => {});
let close: () => Promise<void>;

vi.mock("../../src/config/redis.js", () => ({
  prefix: "test",
  redis: Object.assign(signals, { subscribe: vi.fn(async () => 1) }),
}));
vi.mock("../../src/queues/outbox.js", () => ({ dispatchOne }));
vi.mock("../../src/database/outbox.repository.js", () => ({ recover }));
vi.mock("../../src/queues/booking.queue.js", () => ({
  bookingQueue: { close: vi.fn() },
}));
vi.mock("../../src/queues/email.queue.js", () => ({
  emailQueue: { close: vi.fn() },
}));
vi.mock("../../src/utils/shutdown.js", () => ({
  shutdown: (fn: () => Promise<void>) => {
    close = fn;
  },
}));

it("sleeps between commits, catches signals during a drain and recovers missed messages", async () => {
  vi.useFakeTimers();
  try {
    await import("../../src/workers/outbox.worker.js");
    await vi.advanceTimersByTimeAsync(60000);
    expect(dispatchOne).toHaveBeenCalledTimes(1);
    dispatchOne.mockImplementationOnce(async () => {
      signals.emit("message");
      return false;
    });
    signals.emit("message");
    await vi.advanceTimersByTimeAsync(0);
    expect(dispatchOne).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(20 * 60 * 1000);
    expect(dispatchOne).toHaveBeenCalledTimes(4);
    expect(recover).toHaveBeenCalledTimes(3);
    signals.emit("ready");
    await vi.advanceTimersByTimeAsync(0);
    expect(dispatchOne).toHaveBeenCalledTimes(5);
  } finally {
    await close();
    vi.useRealTimers();
  }
});
