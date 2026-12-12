CREATE TABLE IF NOT EXISTS bookings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id),
 event_id uuid NOT NULL REFERENCES events(id),
 quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
 total_amount numeric(18,2) NOT NULL CHECK (total_amount >= 0),
 status text NOT NULL CHECK (status IN ('PENDING','CONFIRMED','CANCELLED','FAILED')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bookings_owner ON bookings(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS bookings_event ON bookings(event_id,status);
