CREATE TABLE IF NOT EXISTS events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL,
 description text NOT NULL,
 venue text NOT NULL,
 event_date timestamptz NOT NULL,
 total_tickets integer NOT NULL CHECK (total_tickets BETWEEN 1 AND 1000000),
 available_tickets integer NOT NULL CHECK (available_tickets BETWEEN 0 AND total_tickets),
 ticket_price numeric(12,2) NOT NULL CHECK (ticket_price >= 0),
 status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','CANCELLED')),
 created_by uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_upcoming ON events(event_date,id) WHERE status='ACTIVE';
CREATE INDEX IF NOT EXISTS events_creator ON events(created_by);
