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
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import App from './App'
import Dashboard from './pages/Dashboard'
import WorldPage from './pages/WorldPage'
import PatternFinder from './pages/PatternFinder'
import NotFound from './pages/NotFound'
import LearningPathPage from './pages/LearningPathPage'
import LessonPage from './pages/LessonPage'
import { Spinner } from './components/ui'
import { AuthProvider, hostedAuthEnabled } from './lib/auth'
import SignInPage from './pages/SignInPage'
import AuthPage from './pages/AuthPage'
import AuthCallbackPage from './pages/AuthCallbackPage'
import LandingPage from './pages/LandingPage'
import StatsPage from './pages/StatsPage'

// Lazy-load heavier interactive pages
const CurriculumTocPage = lazy(() => import('./pages/CurriculumTocPage'))
const QuestionPage = lazy(() => import('./pages/QuestionPage'))
const Playground = lazy(() => import('./pages/Playground'))
const ResumeGrill = lazy(() => import('./pages/ResumeGrill'))
const SystemDesignPage = lazy(() => import('./pages/SystemDesignPage'))
// Internal design-system specimen (UI-1). Lazy so its preview fonts stay out of the main bundle.
const DesignPage = lazy(() => import('./pages/DesignPage'))

const withSpinner = (el: ReactNode) => (
  <Suspense fallback={<div className="p-8"><Spinner label="Loading workspace" /></div>}>{el}</Suspense>
)

const router = createBrowserRouter([
  { path: '/', element: <LandingPage /> },
  { path: '/design', element: withSpinner(<DesignPage />) },
  {
    element: <App />,
    children: [
      { path: 'app', element: <Dashboard /> },
      { path: 'citadel/:citadelId', element: <Dashboard /> },
      { path: 'world/:id', element: <WorldPage /> },
      { path: 'learn/:citadelId', element: <LearningPathPage /> },
      { path: 'lesson/:lessonId', element: <LessonPage /> },
      { path: 'q/:slug', element: withSpinner(<QuestionPage />) },
      { path: 'playground', element: hostedAuthEnabled ? <div className="shell py-16 text-chalk">The coding playground will return when its isolated runner is ready.</div> : withSpinner(<Playground />) },
      { path: 'finder', element: <PatternFinder /> },
      { path: 'resume-grill', element: withSpinner(<ResumeGrill />) },
      { path: 'system-design', element: withSpinner(<SystemDesignPage />) },
      { path: 'curriculum', element: withSpinner(<CurriculumTocPage />) },
      { path: 'stats', element: <StatsPage /> },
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
