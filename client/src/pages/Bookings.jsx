import { useEffect } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useSession } from '../store'
import { useData } from '../utils/api'
import { Back, Loading, Message, Pagination } from '../components/Shared'
import BookingCard from '../components/BookingCard'

export default function Bookings() {
  const user = useSession((state) => state.user)
  const admin = user.role === 'ADMIN'
  const pending = sessionStorage.getItem('pending:' + user.id)
  const [params] = useSearchParams()
  const page = Number(params.get('page')) || 1
  const path = admin ? '/admin/bookings' : '/bookings/me'
  const result = useData(path + '?page=' + page + '&limit=6')
  const bookings = result.data

  return (
    <>
      <div className="section-title">
        <h1>{admin ? 'All bookings' : 'My bookings'}</h1>
      </div>
      {pending && (
        <Link className="accent back" to={'/requests/' + pending}>
          View latest booking request
        </Link>
      )}
      {!bookings ? (
        <Loading {...result} />
      ) : (
        <>
          {bookings.length ? (
            <div className="booking-list">
              {bookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  admin={admin}
                  reload={result.reload}
                />
              ))}
            </div>
          ) : (
            <Message title={page === 1 ? 'No bookings yet' : 'No more bookings'} />
          )}
          <Pagination page={page} more={bookings.length === 6} />
        </>
      )}
    </>
  )
}

export function BookingDetails() {
  const { id } = useParams()
  const result = useData('/bookings/' + id)

  return (
    <>
      <Back to="/bookings">My bookings</Back>
      {result.data ? (
        <BookingCard booking={result.data} details reload={result.reload} />
      ) : (
        <Loading {...result} />
      )}
    </>
  )
}

export function BookingStatus() {
  const { id } = useParams()
  const user = useSession((state) => state.user)
  const { data, error, reload, attempt } = useData('/bookings/requests/' + id)
  const pending = data?.status === 'QUEUED' || data?.status === 'PROCESSING'

  useEffect(() => {
    if (data && !pending) {
      const key = 'pending:' + user.id
      if (sessionStorage.getItem(key) === id) sessionStorage.removeItem(key)
    }
    // Start the next check only after the previous one has finished.
    if (!pending || attempt >= 20) return
    const timer = setTimeout(reload, 3000)
    return () => clearTimeout(timer)
  }, [data, pending, attempt, id, user.id, reload])

  if (!data) return <Loading error={error} reload={reload} />
  if (data.status === 'COMPLETED') return <Navigate replace to={'/bookings/' + data.booking_id} />
  if (data.status === 'FAILED')
    return (
      <Message title="Booking unsuccessful">
        <p>{data.failure_reason}</p>
        <Link className="accent" to="/">
          Browse events
        </Link>
      </Message>
    )
  return (
    <Message title="Booking request received">
      <p>Waiting for confirmation. You can check this request again in My bookings.</p>
      {attempt >= 20 && <button onClick={reload}>Check status</button>}
      <Link className="accent" to="/bookings">
        My bookings
      </Link>
    </Message>
  )
}
