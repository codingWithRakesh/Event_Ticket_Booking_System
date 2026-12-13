import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, useData } from '../utils/api'
import { dateTime, price } from '../utils/event'
import { EventInfo } from './EventCard'

export default function BookingCard({ booking, details, admin, reload }) {
  const event = useData('/events/' + booking.event_id)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const confirmed = booking.status === 'CONFIRMED'

  async function cancel() {
    if (!window.confirm('Cancel this booking and release the tickets?')) return
    setBusy(true)
    try {
      await api.post('/bookings/' + booking.id + '/cancel')
      reload()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <article className="panel booking">
      <div>
        <span className={confirmed ? 'badge confirmed' : 'badge'}>{booking.status}</span>
        <h2>{event.data?.title || 'Booking #' + booking.id.slice(0, 8)}</h2>
        {event.data && <EventInfo event={event.data} />}
        <p>
          {booking.quantity} {booking.quantity === 1 ? 'ticket' : 'tickets'} ·{' '}
          {price(booking.total_amount)}
        </p>
        {(details || admin) && (
          <>
            <p>Booked {dateTime(booking.created_at)}</p>
            <p>Booking ID · {booking.id}</p>
            {admin && <p>User ID · {booking.user_id}</p>}
            {!event.data && <p>Event ID · {booking.event_id}</p>}
          </>
        )}
      </div>
      <div className="booking-actions">
        {event.data && (
          <Link className="accent" to={'/events/' + booking.event_id}>
            View event
          </Link>
        )}
        {!admin && !details && (
          <Link className="secondary" to={'/bookings/' + booking.id}>
            View booking
          </Link>
        )}
        {(admin || details) && confirmed && (
          <button className="danger" disabled={busy} onClick={cancel}>
            {busy ? 'Cancelling…' : 'Cancel booking'}
          </button>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </article>
  )
}
