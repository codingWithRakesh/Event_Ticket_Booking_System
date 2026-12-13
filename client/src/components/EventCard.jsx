import { Link } from 'react-router-dom'
import { ArrowUpRight, CalendarDays, MapPin } from 'lucide-react'
import { cover, dateTime, price } from '../utils/event'

export function EventInfo({ event }) {
  return (
    <div className="event-info">
      <p>
        <CalendarDays />
        {dateTime(event.event_date)}
      </p>
      <p>
        <MapPin />
        {event.venue}
      </p>
    </div>
  )
}

export default function EventCard({ event }) {
  return (
    <Link to={'/events/' + event.id} className="event-card panel">
      <img src={cover(event.title)} alt="" loading="lazy" />
      <div className="card-body">
        <h3>{event.title}</h3>
        <EventInfo event={event} />
        <div className="card-price">
          {event.available_tickets ? price(event.ticket_price) : 'Sold out'}
          <ArrowUpRight />
        </div>
      </div>
    </Link>
  )
}
