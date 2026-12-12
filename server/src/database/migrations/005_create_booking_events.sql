CREATE TABLE IF NOT EXISTS booking_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 booking_id uuid NOT NULL REFERENCES bookings(id),
 event_type text NOT NULL CHECK(event_type IN ('CONFIRMED','CANCELLED')),
 payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(booking_id,event_type)
);
