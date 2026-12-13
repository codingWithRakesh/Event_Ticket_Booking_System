import { startBookingWorker } from "../modules/bookings/booking.worker.js";
import { shutdown } from "../utils/shutdown.js";

const worker = startBookingWorker();

shutdown(() => worker.close());
