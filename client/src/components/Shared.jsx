import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, LoaderCircle, Ticket } from 'lucide-react'

export function Message({ title, children }) {
  return (
    <section className="message panel">
      <Ticket size={36} />
      <h2>{title}</h2>
      {children ?? (
        <Link className="accent" to="/">
          Discover events
        </Link>
      )}
    </section>
  )
}

export function Loading({ error, reload }) {
  if (error)
    return (
      <Message title={error}>
        <button className="secondary" onClick={reload}>
          Try again
        </button>
      </Message>
    )
  return (
    <p className="loading" role="status">
      <LoaderCircle />
      Loading…
    </p>
  )
}

export function Back({ to = '/', children = 'All events' }) {
  return (
    <Link className="back" to={to}>
      <ArrowLeft />
      {children}
    </Link>
  )
}

export function Pagination({ page, more }) {
  const [params, setParams] = useSearchParams()
  function go(number) {
    const next = new URLSearchParams(params)
    next.set('page', number)
    setParams(next)
  }
  if (page === 1 && !more) return null
  return (
    <div className="pagination">
      <button className="secondary" disabled={page === 1} onClick={() => go(page - 1)}>
        <ChevronLeft />
        Previous
      </button>
      <span>Page {page}</span>
      <button className="secondary" disabled={!more} onClick={() => go(page + 1)}>
        Next
        <ChevronRight />
      </button>
    </div>
  )
}
