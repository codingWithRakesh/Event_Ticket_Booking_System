CREATE TABLE IF NOT EXISTS outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 event_type text NOT NULL CHECK(event_type IN ('BOOK','RECEIVED','CONFIRMED','CANCELLED')),
 request_id uuid REFERENCES booking_requests(id),
 booking_event_id uuid UNIQUE REFERENCES booking_events(id),
 payload jsonb NOT NULL,
 processed_at timestamptz,
 delivered_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(request_id,event_type),
 CHECK ((event_type IN ('BOOK','RECEIVED')) = (request_id IS NOT NULL)),
 CHECK ((event_type IN ('CONFIRMED','CANCELLED')) = (booking_event_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS outbox_pending ON outbox(created_at,id) WHERE processed_at IS NULL;
