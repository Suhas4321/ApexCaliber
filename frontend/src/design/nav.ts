/** URL-driven view state for the /design specimen, shared by its page files. */
import { createContext, useContext } from 'react'

export type View = 'home' | 'track' | 'lesson' | 'profile' | 'components'

export const Nav = createContext<{
  view: View
  to: (v: View) => string
  focus: boolean
  setFocus: (on: boolean) => void
}>({ view: 'home', to: () => '', focus: false, setFocus: () => {} })

export const useNav = () => useContext(Nav)
