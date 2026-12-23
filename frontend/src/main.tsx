import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/sora/latin-400.css'
import '@fontsource/sora/latin-500.css'
import '@fontsource/sora/latin-600.css'
import '@fontsource/sora/latin-700.css'
import '@fontsource-variable/schibsted-grotesk'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/600.css'
import './index.css'

import { lazy, StrictMode, Suspense, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate, RouterProvider, useLocation, useParams, type Params } from 'react-router-dom'
import App from './App'
import TrackPage from './pages/TrackPage'
import PracticePage from './pages/PracticePage'
import HomePage from './pages/HomePage'
import PatternFinder from './pages/PatternFinder'
import MixedReviewPage from './pages/MixedReviewPage'
import NotFound from './pages/NotFound'
import LessonPage from './pages/LessonPage'
import { Spinner } from './components/ui'
import { topicPath } from './lib/citadels'
import { oldTopicPath } from './lib/oldTopics'
import { AuthProvider, hostedAuthEnabled } from './lib/auth'
import SignInPage from './pages/SignInPage'
import AuthPage from './pages/AuthPage'
import AuthCallbackPage from './pages/AuthCallbackPage'
import LandingPage from './pages/LandingPage'
import StatsPage from './pages/StatsPage'
import EssentialsPage from './pages/EssentialsPage'

// Lazy-load heavier interactive pages
const DataSystemsPage = lazy(() => import('./pages/DataSystemsPage'))
const CurriculumTocPage = lazy(() => import('./pages/CurriculumTocPage'))
const QuestionPage = lazy(() => import('./pages/QuestionPage'))
const Playground = lazy(() => import('./pages/Playground'))
const ResumeGrill = lazy(() => import('./pages/ResumeGrill'))
const SystemDesignTrackPage = lazy(() => import('./pages/SystemDesignTrackPage'))
// Draws on Excalidraw, which itself loads only when a board opens (components/board/loadBoard.ts).
const DesignBoardPage = lazy(() => import('./pages/DesignBoardPage'))
// Internal design-system specimen (UI-1). Lazy so its preview fonts stay out of the main bundle.
const DesignPage = lazy(() => import('./pages/DesignPage'))

/** Old addresses forward to the new ones (UI_UX_PLAN § 2.2), keeping ?query and #hash. */
function Moved({ to }: { to: (p: Params) => string }) {
  const params = useParams()
  const { search, hash } = useLocation()
  return <Navigate to={`${to(params)}${search}${hash}`} replace />
}

const withSpinner = (el: ReactNode) => (
  <Suspense fallback={<div className="p-8"><Spinner label="Loading workspace" /></div>}>{el}</Suspense>
)

const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/design', element: withSpinner(<DesignPage />) },
  {
    element: <App />,
    children: [
      { path: 'home', element: <HomePage /> },
      { path: 'tracks/system-design', element: withSpinner(<SystemDesignTrackPage />) },
      { path: 'tracks/system_design', element: <Moved to={() => '/tracks/system-design'} /> },
      // Until 23 Dec 2026 each problem had its own page here. Now a lesson teaches it.
      { path: 'tracks/system-design/:topic', element: <Moved to={(p) => oldTopicPath(p.topic ?? '')} /> },
      { path: 'tracks/:citadelId', element: <TrackPage /> },
      { path: 'tracks/:citadelId/lessons', element: <Moved to={(p) => `/tracks/${p.citadelId}`} /> },
      { path: 'tracks/:citadelId/draw/:boardId', element: withSpinner(<DesignBoardPage />) },
      { path: 'tracks/:citadelId/:lessonId', element: <LessonPage /> },
      { path: 'practice', element: <PracticePage /> },
      { path: 'practice/:slug', element: withSpinner(<QuestionPage />) },
      { path: 'progress', element: <StatsPage /> },
      { path: 'essentials', element: <EssentialsPage /> },
      { path: 'private/resume', element: withSpinner(<ResumeGrill />) },
      { path: 'world/:id', element: <Moved to={(p) => topicPath(Number(p.id))} /> },
      { path: 'playground', element: hostedAuthEnabled ? <div className="shell py-16 text-chalk">The coding playground will return when its isolated runner is ready.</div> : withSpinner(<Playground />) },
      { path: 'data-systems', element: withSpinner(<DataSystemsPage />) },
      { path: 'finder', element: <PatternFinder /> },
      { path: 'mixed-review/:track', element: <MixedReviewPage /> },
      { path: 'curriculum', element: withSpinner(<CurriculumTocPage />) },
      // Old addresses. /lesson/:id still renders; the page swaps in /tracks/:track/:lesson once it knows the track.
      { path: 'lesson/:lessonId', element: <LessonPage /> },
      { path: 'app', element: <Moved to={() => '/home'} /> },
      { path: 'citadel/:citadelId', element: <Moved to={(p) => `/tracks/${p.citadelId}`} /> },
      { path: 'learn/:citadelId', element: <Moved to={(p) => `/tracks/${p.citadelId}`} /> },
      { path: 'q/:slug', element: <Moved to={(p) => `/practice/${p.slug}`} /> },
      { path: 'stats', element: <Moved to={() => '/progress'} /> },
      { path: 'system-design', element: <Moved to={() => '/tracks/system-design'} /> },
      { path: 'resume-grill', element: <Moved to={() => '/private/resume'} /> },
      { path: 'sign-in', element: <SignInPage /> },
      { path: 'sign-up', element: <AuthPage initialMode="signup" /> },
      { path: 'auth', element: <SignInPage /> },
      { path: 'auth/callback', element: <AuthCallbackPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <div className="achilles-grain-overlay" aria-hidden="true" />
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
)
