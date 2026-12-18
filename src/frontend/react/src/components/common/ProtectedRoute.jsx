export default function ProtectedRoute({ children, allowed = true, fallback = null }) {
  if (allowed) return children
  return fallback
}
