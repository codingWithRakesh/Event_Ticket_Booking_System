import { create } from 'zustand'

export const useSession = create((set) => ({
  token: sessionStorage.getItem('accessToken'),
  user: null,

  login({ accessToken, user }) {
    sessionStorage.setItem('accessToken', accessToken)
    set({ token: accessToken, user })
  },
  setUser: (user) => set({ user }),
  logout() {
    sessionStorage.removeItem('accessToken')
    set({ token: null, user: null })
  },
}))
