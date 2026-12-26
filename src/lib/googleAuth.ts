import supabase from './supabase'

export const demoMode = !import.meta.env.VITE_SUPABASE_URL
  || /^https?:\/\/example\.supabase\.co\/?$/i.test(import.meta.env.VITE_SUPABASE_URL)

export async function signInWithGoogle(onError: () => void, options?: { manager?: boolean }) {
  if (demoMode) return onError()
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${options?.manager ? '/?manager=1' : ''}`,
      },
    })
    if (error) return onError()
  } catch {
    onError()
  }
}
