import { createBrowserRouter, createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { ExercisesPage } from '../pages/ExercisesPage'
import { HomePage } from '../pages/HomePage'
import { ProgressPage } from '../pages/ProgressPage'
import { SessionPage } from '../pages/SessionPage'
import { SettingsPage } from '../pages/SettingsPage'
import { TrainPage } from '../pages/TrainPage'
import { WorkoutEditorPage } from '../pages/WorkoutEditorPage'
import { WorkoutsPage } from '../pages/WorkoutsPage'
import { NotFound } from '../ui/ui'
import { Layout } from './Layout'

const routes = [{
  element: <Layout />,
  children: [
    { path: '/', element: <HomePage /> },
    { path: '/train', element: <TrainPage /> },
    { path: '/workouts', element: <WorkoutsPage /> },
    { path: '/workouts/new', element: <WorkoutEditorPage key="new" /> },
    { path: '/workouts/:id', element: <WorkoutEditorPage key="edit" /> },
    { path: '/exercises', element: <ExercisesPage /> },
    { path: '/progress', element: <ProgressPage /> },
    { path: '/progress/sessions/:id', element: <SessionPage /> },
    { path: '/settings', element: <SettingsPage /> },
    { path: '*', element: <NotFound what="page" /> },
  ],
}]

export const isPreview = import.meta.env.MODE === 'preview'

// The single-file preview runs inside a frame that doesn't own its URL.
const router = isPreview ? createMemoryRouter(routes) : createBrowserRouter(routes)

export function AppRouter() {
  return <RouterProvider router={router} />
}
