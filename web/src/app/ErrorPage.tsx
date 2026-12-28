import { useRouteError } from 'react-router'
import { ApiError, UnreachableError } from '../api/errors'
import { Button } from '../ui/ui'

export function ErrorPage() {
  return <ErrorCard error={useRouteError()} />
}

export function ErrorCard({ error }: { error: unknown }) {
  const known = error instanceof ApiError || error instanceof UnreachableError
  return (
    <div className="mx-auto max-w-3xl p-4">
      <div role="alert" className="card py-10 text-center">
        <p className="mb-4">{known ? error.message : 'Something went wrong. Anything you’ve entered is still on this device.'}</p>
        <Button onClick={() => window.location.reload()}>Reload</Button>
      </div>
    </div>
  )
}
