import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import '@fontsource-variable/manrope'
import './index.css'
import App from './App'
import ProtectedRoute from './utils/auth'
import Events from './pages/Events'
import EventDetails from './pages/EventDetails'
import EventForm from './pages/EventForm'
import Account from './pages/Account'
import Bookings, { BookingDetails, BookingStatus } from './pages/Bookings'
import { Message } from './components/Shared'

const router = createBrowserRouter([
  {
    path: '/',
    Component: App,
    children: [
      { index: true, Component: Events },
      { path: 'events/:id', Component: EventDetails },
      { path: 'login', element: <Account key="login" mode="login" /> },
      { path: 'register', element: <Account key="register" mode="register" /> },
      { path: 'verify', element: <Account key="verify" mode="verify-email" /> },
      {
        Component: ProtectedRoute,
        children: [
          { path: 'profile', element: <Account mode="profile" /> },
          {
            element: <ProtectedRoute role="USER" />,
            children: [
              { path: 'bookings', Component: Bookings },
              { path: 'bookings/:id', Component: BookingDetails },
              { path: 'requests/:id', Component: BookingStatus },
            ],
          },
          {
            element: <ProtectedRoute role="ADMIN" />,
            children: [
              { path: 'admin/bookings', Component: Bookings },
              { path: 'admin/events/new', Component: EventForm },
              { path: 'admin/events/:id/edit', Component: EventForm },
            ],
          },
        ],
      },
      { path: '*', element: <Message title="Page not found" /> },
    ],
  },
])

createRoot(document.getElementById('root')).render(<RouterProvider router={router} />)
