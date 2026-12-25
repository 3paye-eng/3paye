import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { devApi } from './scripts/dev-api'

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const plugins: Plugin[] = [react(), tailwindcss(), devApi()].flat();
  const env = loadEnv(mode, process.cwd(), ['VITE_', 'NEXT_PUBLIC_']);
  const processEnvDefines: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    processEnvDefines[`process.env.${key}`] = JSON.stringify(value);
  }

  return {
    server: { allowedHosts: true as const },
    plugins:[...plugins,{
      name:'private-production-page',
      apply:'build',
      transformIndexHtml:{order:'pre',handler(html:string){
        const origin=new URL(env.VITE_SUPABASE_URL).origin
        const policy=[
          "default-src 'self'", "script-src 'self'", "script-src-attr 'none'", "base-uri 'none'",
          "object-src 'none'", "form-action 'self'", "frame-src 'none'", "font-src 'self' data:",
          "style-src 'self'", "style-src-attr 'unsafe-inline'", `img-src 'self' data: blob: ${origin}/storage/v1/`,
          `connect-src 'self' ${origin} ${origin.replace('https:', 'wss:')}`,
        ].join('; ')
        // Ship only the bundled application scripts. Preview-only inline scripts
        // must not observe sign-in, customer records or the authenticator setup.
        return {html:html.replace(/<script\b(?![^>]*\bsrc\s*=)[^>]*>[\s\S]*?<\/script\s*>/gi,''),tags:[{
          tag:'meta',injectTo:'head-prepend',attrs:{'http-equiv':'Content-Security-Policy',content:policy}
        }]}
      }}
    } satisfies Plugin],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-supabase': ['@supabase/supabase-js'],
          },
        },
      },
    },
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: processEnvDefines,
  };
})
