import { createBrowserRouter, createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { ExerciseEditorPage } from '../pages/ExerciseEditorPage'
import { ExercisesPage } from '../pages/ExercisesPage'
import { HomePage } from '../pages/HomePage'
import { ProgressPage } from '../pages/ProgressPage'
import { SessionPage } from '../pages/SessionPage'
import { SettingsPage } from '../pages/SettingsPage'
import { TrainPage } from '../pages/TrainPage'
import { WorkoutEditorPage } from '../pages/WorkoutEditorPage'
import { WorkoutsPage } from '../pages/WorkoutsPage'
import { NotFound } from '../ui/ui'
import { ErrorPage } from './ErrorPage'
import { Layout } from './Layout'
import { isPreview } from './mode'

const routes = [{
  element: <Layout />,
  errorElement: <ErrorPage />,
  // The inner one keeps the navigation on screen when a page fails.
  children: [{ errorElement: <ErrorPage />, children: [
    { path: '/', element: <HomePage /> },
    { path: '/train', element: <TrainPage /> },
    { path: '/workouts', element: <WorkoutsPage /> },
    { path: '/workouts/new', element: <WorkoutEditorPage key="new" /> },
    { path: '/workouts/:id', element: <WorkoutEditorPage key="edit" /> },
    { path: '/exercises', element: <ExercisesPage /> },
    { path: '/exercises/new', element: <ExerciseEditorPage key="new" /> },
    { path: '/exercises/:id', element: <ExerciseEditorPage key="edit" /> },
    { path: '/progress', element: <ProgressPage /> },
    { path: '/progress/sessions/:id', element: <SessionPage /> },
    { path: '/settings', element: <SettingsPage /> },
    { path: '*', element: <NotFound what="page" /> },
  ] }],
}]

const router = isPreview ? createMemoryRouter(routes) : createBrowserRouter(routes)

export function AppRouter() {
  return <RouterProvider router={router} />
}
