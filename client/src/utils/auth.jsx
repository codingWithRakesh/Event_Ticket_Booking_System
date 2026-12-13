import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useSession } from '../store'

export default function ProtectedRoute({ role }) {
  const user = useSession((state) => state.user)
  const { pathname, search } = useLocation()

  if (!user) return <Navigate to="/login" state={{ from: pathname + search }} replace />
  if (role && role !== user.role) return <Navigate to="/" replace />
  return <Outlet />
}
