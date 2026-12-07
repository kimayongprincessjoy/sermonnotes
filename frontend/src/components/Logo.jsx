import { useEffect, useState } from 'react'

export default function Logo({ variant = 'full', className = '' }) {
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('sn_theme')
    if (saved) return saved === 'dark'
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    const checkTheme = () => {
      const saved = localStorage.getItem('sn_theme')
      if (saved) {
        setIsDark(saved === 'dark')
      } else {
        setIsDark(window.matchMedia('(prefers-color-scheme: dark)').matches)
      }
    }

    // Check on mount and when localStorage changes
    checkTheme()
    window.addEventListener('storage', checkTheme)

    // Also watch for document class changes (theme toggle)
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'))
    })
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    return () => {
      window.removeEventListener('storage', checkTheme)
      observer.disconnect()
    }
  }, [])

  const logoPath = variant === 'full'
    ? isDark
      ? '/logo/sermonnotes-logo-dark.png'
      : '/logo/sermonnotes-logo.png'
    : isDark
      ? '/logo/sermonnotes-icon-dark.png'
      : '/logo/sermonnotes-icon.png'

  return (
    <img
      src={logoPath}
      alt="SermonNotes"
      className={className}
    />
  )
}
