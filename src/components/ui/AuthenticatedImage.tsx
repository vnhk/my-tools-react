import type { ImgHTMLAttributes } from 'react'
import { useAuthenticatedImage } from '../../common/hooks/useAuthenticatedImage'

interface AuthenticatedImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null
}

export function AuthenticatedImage({ src, ...imgProps }: AuthenticatedImageProps) {
  const objectUrl = useAuthenticatedImage(src)
  return <img {...imgProps} src={objectUrl} />
}
