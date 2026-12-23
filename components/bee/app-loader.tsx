'use client'

import dynamic from 'next/dynamic'

const BeeApp = dynamic(() => import('./bee-app').then((m) => m.BeeApp), {
  ssr: false,
  loading: () => <div className="bm-backdrop min-h-dvh" />,
})

export function AppLoader() {
  return <BeeApp />
}
