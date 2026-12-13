import { Link, useNavigate, useParams } from 'react-router-dom'
import { useState } from 'react'
import { useSession } from '../store'
import { api, useData } from '../utils/api'
import { cover } from '../utils/event'
import { EventInfo } from '../components/EventCard'
import { Back, Loading } from '../components/Shared'
import BookingPanel from '../components/BookingPanel'

function ManageEvent({ event }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function cancel() {
    if (!window.confirm('Cancel ' + event.title + '?')) return
    setBusy(true)
    try {
      await api.delete('/events/' + event.id)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <aside className="panel">
      <h2>Manage event</h2>
      <p>
        {event.available_tickets} of {event.total_tickets} tickets available
      </p>
      <Link className="button" to={'/admin/events/' + event.id + '/edit'}>
        Edit event
      </Link>
      <button className="danger" disabled={busy} onClick={cancel}>
        Cancel event
      </button>
      {error && <p role="alert">{error}</p>}
    </aside>
  )
}

export default function EventDetails() {
  const { id } = useParams()
  const result = useData('/events/' + id)
  const admin = useSession((state) => state.user?.role === 'ADMIN')
  const event = result.data

  return (
    <>
      <Back />
      {!event ? (
        <Loading {...result} />
      ) : (
        <div className="detail">
          <article>
            <img className="cover" src={cover(event.title)} alt="" />
            <h1>{event.title}</h1>
            <EventInfo event={event} />
            <p className="description">{event.description}</p>
          </article>
          {admin ? <ManageEvent event={event} /> : <BookingPanel event={event} />}
        </div>
      )}
    </>
  )
}
