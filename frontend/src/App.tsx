import { lazy, Suspense } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Loader } from './components/ui'
import Home from './pages/Home'
import Story from './pages/Story'
import { RoomPage, RoomsList } from './pages/Rooms'
import Catalog, { InnovationPage } from './pages/Catalog'
import Timeline from './pages/Timeline'
import Passport from './pages/Passport'
import Invent2050 from './pages/Invent2050'
import { AssistantPage, ChangePassword, GuidedTour, Login, NotFound, Register } from './pages/Misc'
import { QuizList, QuizPlay } from './quizzes/QuizPages'

// Pages lourdes chargées à la demande (Three.js, administration)
const MuseumPage = lazy(() => import('./pages/MuseumPage'))
const AdminApp = lazy(() => import('./admin/AdminApp'))

const wrap = (el: React.ReactNode) => <Suspense fallback={<Loader />}>{el}</Suspense>

export const routes = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'histoire', element: <Story /> },
      { path: 'musee', element: wrap(<MuseumPage />) },
      { path: 'salles', element: <RoomsList /> },
      { path: 'salles/:slug', element: <RoomPage /> },
      { path: 'innovations', element: <Catalog /> },
      { path: 'innovations/:slug', element: <InnovationPage /> },
      { path: 'frise', element: <Timeline /> },
      { path: 'aura', element: <AssistantPage /> },
      { path: 'visite', element: <GuidedTour /> },
      { path: 'quiz', element: <QuizList /> },
      { path: 'quiz/:slug', element: <QuizPlay /> },
      { path: 'passeport', element: <Passport /> },
      { path: 'inventer-2050', element: <Invent2050 /> },
      { path: 'connexion', element: <Login /> },
      { path: 'inscription', element: <Register /> },
      { path: 'mot-de-passe', element: <ChangePassword /> },
      { path: 'admin/*', element: wrap(<AdminApp />) },
      { path: '*', element: <NotFound /> },
    ],
  },
]

const router = createBrowserRouter(routes)

export default function App() {
  return <RouterProvider router={router} />
}
