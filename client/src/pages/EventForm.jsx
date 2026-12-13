import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, useData } from '../utils/api'
import { Back, Loading } from '../components/Shared'

function localDate(value) {
  const date = new Date(value)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

export default function EventForm() {
  const { id } = useParams()
  const result = useData(id ? '/events/' + id : null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const event = result.data

  async function submit(e) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    fields.event_date = new Date(fields.event_date).toISOString()
    fields.ticket_price = Number(fields.ticket_price)
    fields.total_tickets = Number(fields.total_tickets)
    setBusy(true)
    try {
      const saved = id ? await api.put('/events/' + id, fields) : await api.post('/events', fields)
      navigate('/events/' + saved.id, { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  if (id && !event) return <Loading {...result} />
  return (
    <section className="panel form-card wide">
      <Back to={id ? '/events/' + id : '/'}>{id ? 'Back to event' : 'All events'}</Back>
      <h1>{id ? 'Edit event' : 'Create event'}</h1>
      <form onSubmit={submit} key={id || 'new'}>
        <label>
          Title
          <input name="title" defaultValue={event?.title} required maxLength={200} />
        </label>
        <label>
          Description
          <textarea
            name="description"
            defaultValue={event?.description}
            required
            maxLength={5000}
            rows={4}
          />
        </label>
        <label>
          Venue
          <input name="venue" defaultValue={event?.venue} required maxLength={200} />
        </label>
        <label>
          Date and time
          <input
            name="event_date"
            type="datetime-local"
            defaultValue={event && localDate(event.event_date)}
            min={localDate(new Date())}
            required
          />
        </label>
        <div className="row">
          <label>
            Total tickets
            <input
              name="total_tickets"
              type="number"
              min="1"
              max="1000000"
              required
              defaultValue={event?.total_tickets}
            />
          </label>
          <label>
            Ticket price (₹)
            <input
              name="ticket_price"
              type="number"
              min="0"
              step="0.01"
              max="9999999999.99"
              required
              defaultValue={event?.ticket_price}
            />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Create event'}</button>
      </form>
    </section>
  )
}
