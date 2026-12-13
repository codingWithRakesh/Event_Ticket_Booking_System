import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, Search, Plus } from 'lucide-react'
import { useSession } from '../store'
import { useData } from '../utils/api'
import EventCard from '../components/EventCard'
import { Loading, Message, Pagination } from '../components/Shared'

export default function Events() {
  const [params, setParams] = useSearchParams()
  const [list, setList] = useState(false)
  const admin = useSession((state) => state.user?.role === 'ADMIN')
  const page = Number(params.get('page')) || 1
  const query = params.get('q') || ''
  const result = useData(
    '/events?page=' + page + '&limit=9' + (query ? '&q=' + encodeURIComponent(query) : ''),
  )
  const events = result.data?.events

  function search(e) {
    e.preventDefault()
    const q = e.currentTarget.q.value.trim()
    setParams(q ? { q } : {})
  }

  return (
    <>
      <section className="hero">
        <h1>
          Find your next
          <br />
          <span>live event.</span>
        </h1>
        <form role="search" onSubmit={search}>
          <Search />
          <input
            key={query}
            name="q"
            type="search"
            defaultValue={query}
            maxLength={200}
            aria-label="Search events or venues"
            placeholder="Search events or venues"
          />
          <button>Search</button>
        </form>
      </section>
      <div className="section-title">
        <h2>{query ? 'Search results' : 'Upcoming events'}</h2>
        {query && (
          <Link className="accent" to="/">
            Clear search
          </Link>
        )}
        <div className="views">
          <button
            className="icon"
            aria-label="Grid view"
            aria-pressed={!list}
            onClick={() => setList(false)}
          >
            <LayoutGrid />
          </button>
          <button
            className="icon"
            aria-label="List view"
            aria-pressed={list}
            onClick={() => setList(true)}
          >
            <List />
          </button>
        </div>
      </div>
      {!events ? (
        <Loading {...result} />
      ) : (
        <>
          {events.length ? (
            <div className={list ? 'event-list' : 'grid'}>
              {events.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <Message
              title={
                query
                  ? 'No events match your search'
                  : page > 1
                    ? 'No more events'
                    : 'No upcoming events yet'
              }
            >
              {query ? (
                <Link to="/" className="accent">
                  View all events
                </Link>
              ) : admin ? (
                <Link className="button" to="/admin/events/new">
                  <Plus />
                  Create event
                </Link>
              ) : (
                <p>Check back soon for new events.</p>
              )}
            </Message>
          )}
          <Pagination page={page} more={events.length === result.data.limit} />
        </>
      )}
    </>
  )
}
