import { useEffect } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useNavigate } from 'react-router-dom'
import { Compass, LogOut, Plus, Ticket, UserRound } from 'lucide-react'
import { useSession } from './store'
import { useData } from './utils/api'
import { Loading } from './components/Shared'

function Header() {
  const { user, logout } = useSession()
  const admin = user?.role === 'ADMIN'
  const navigate = useNavigate()

  return (
    <header>
      <div className="container bar">
        <Link className="logo" to="/">
          <img src="/favicon.svg" alt="" />
          Encore
        </Link>
        <nav>
          <NavLink to="/" end>
            <Compass />
            Discover
          </NavLink>
          <NavLink to={admin ? '/admin/bookings' : '/bookings'}>
            <Ticket />
            {admin ? 'All bookings' : 'My bookings'}
          </NavLink>
          {admin && (
            <NavLink to="/admin/events/new">
              <Plus />
              New event
            </NavLink>
          )}
        </nav>
        <div className="actions">
          {user ? (
            <>
              <Link className="profile-link" to="/profile">
                <UserRound />
                <span>{user.name}</span>
              </Link>
              <button
                className="icon"
                aria-label="Log out"
                title="Log out"
                onClick={() => {
                  logout()
                  navigate('/')
                }}
              >
                <LogOut />
              </button>
            </>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link className="button" to="/register">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}

export default function App() {
  const { token, user, setUser } = useSession()
  const restoring = token && !user
  const profile = useData(restoring ? '/users/me' : null)

  useEffect(() => {
    if (profile.data) setUser(profile.data)
  }, [profile.data, setUser])

  return (
    <>
      <Header />
      <main className="container">{restoring ? <Loading {...profile} /> : <Outlet />}</main>
      <ScrollRestoration />
    </>
  )
}
