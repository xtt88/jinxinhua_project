import { Navigate, useLocation } from 'react-router-dom'
import useAuthStore from '../../store/authStore'

const isDev = import.meta.env.DEV

export default function AuthGuard({ children }) {
  const location = useLocation()
  const isAuthenticated = useAuthStore((state) => Boolean(state.token))

  if (isDev) return children

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return children
}
