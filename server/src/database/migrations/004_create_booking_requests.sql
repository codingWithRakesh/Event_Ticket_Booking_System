CREATE TABLE IF NOT EXISTS booking_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id),
 event_id uuid NOT NULL REFERENCES events(id),
 quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
 idempotency_key text NOT NULL CHECK(length(idempotency_key) BETWEEN 1 AND 128),
 status text NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED','PROCESSING','COMPLETED','FAILED')),
 booking_id uuid UNIQUE REFERENCES bookings(id),
 failure_reason text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,idempotency_key),
 CHECK ((status='COMPLETED') = (booking_id IS NOT NULL)),
 CHECK ((status='FAILED') = (failure_reason IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS requests_event ON booking_requests(event_id);
CREATE INDEX IF NOT EXISTS requests_open ON booking_requests(updated_at) WHERE status IN ('QUEUED','PROCESSING');
