import { Navigate, useLocation } from 'react-router-dom'
import { devBypassLogin } from '../../config/devBypass'
import useAuthStore from '../../store/authStore'

export default function AuthGuard({ children }) {
  const location = useLocation()
  const isAuthenticated = useAuthStore((state) => Boolean(state.token))

  if (devBypassLogin) return children

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return children
}
