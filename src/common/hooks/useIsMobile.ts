import { useEffect, useState } from 'react'

export function useIsMobile(maxWidth = 768) {
  const query = '(max-width: ' + maxWidth + 'px)'
  const [mobile, setMobile] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setMobile(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return mobile
}
