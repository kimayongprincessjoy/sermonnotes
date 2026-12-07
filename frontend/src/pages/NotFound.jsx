import { Link } from 'react-router-dom'
import { FileX } from 'lucide-react'
import { Button, EmptyState } from '../components/ui'

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream-50 dark:bg-pine-950">
      <EmptyState
        icon={FileX}
        title="Page not found"
        hint="The page you're looking for doesn't exist or has been moved."
        action={
          <Link to="/">
            <Button>Go to Dashboard</Button>
          </Link>
        }
      />
    </div>
  )
}
