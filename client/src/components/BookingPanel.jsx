import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Minus, Plus, Ticket } from 'lucide-react'
import { useSession } from '../store'
import { api } from '../utils/api'
import { price } from '../utils/event'

export default function BookingPanel({ event }) {
  const user = useSession((state) => state.user)
  const [quantity, setQuantity] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function book() {
    setBusy(true)
    setError('')
    // Keep the same key on retry, including after a lost response or page refresh.
    const key = ['booking', user.id, event.id, quantity].join(':')
    const attempt = sessionStorage.getItem(key) || crypto.randomUUID()
    sessionStorage.setItem(key, attempt)
    try {
      const { bookingRequestId } = await api.post(
        '/events/' + event.id + '/book',
        { quantity },
        { headers: { 'Idempotency-Key': attempt } },
      )
      sessionStorage.removeItem(key)
      sessionStorage.setItem('pending:' + user.id, bookingRequestId)
      navigate('/requests/' + bookingRequestId)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <aside className="panel">
      <h2>Tickets</h2>
      <p>
        {price(event.ticket_price)} per ticket · {event.available_tickets} left
      </p>
      {event.available_tickets === 0 ? (
        <strong>Sold out</strong>
      ) : !user ? (
        <Link className="button" to="/login" state={{ from: '/events/' + event.id }}>
          Log in to book
        </Link>
      ) : (
        <>
          <div className="row">
            <span>Quantity</span>
            <div className="counter">
              <button
                className="icon"
                aria-label="Remove ticket"
                disabled={busy || quantity === 1}
                onClick={() => setQuantity(quantity - 1)}
              >
                <Minus />
              </button>
              {quantity}
              <button
                className="icon"
                aria-label="Add ticket"
                disabled={busy || quantity >= event.available_tickets}
                onClick={() => setQuantity(quantity + 1)}
              >
                <Plus />
              </button>
            </div>
          </div>
          <div className="row total">
            <strong>Total</strong>
            <strong>{price(event.ticket_price * quantity)}</strong>
          </div>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} onClick={book}>
            <Ticket />
            {busy ? 'Submitting…' : 'Book tickets'}
          </button>
        </>
      )}
    </aside>
  )
}
