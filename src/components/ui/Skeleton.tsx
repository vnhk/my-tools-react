import type {CSSProperties, ReactNode} from 'react'
import styles from './Skeleton.module.css'

interface SkeletonProps {
    width?: CSSProperties['width']
    height?: CSSProperties['height']
    shape?: 'line' | 'circle' | 'block'
    className?: string
}

export function Skeleton({width, height, shape = 'line', className = ''}: SkeletonProps) {
    return <span aria-hidden="true" className={`${styles.placeholder} ${styles[shape]} ${className}`}
                 style={{width, height}}/>
}

interface SkeletonRowsProps {
    count?: number
    label?: string
    className?: string
    rowClassName?: string
    children?: ReactNode
}

export function SkeletonRows({
    count = 4, label = 'Loading', className = '', rowClassName = styles.row, children,
}: SkeletonRowsProps) {
    if (count < 1) return null
    return (
        <div role="status" aria-label={label} className={`${styles.rows} ${className}`}>
            {Array.from({length: count}, (_, index) => (
                <div key={index} aria-hidden="true" className={rowClassName}
                     style={{'--skeleton-delay': `${(index % 8) * 80}ms`} as CSSProperties}>
                    {children ?? <Skeleton/>}
                </div>
            ))}
        </div>
    )
}
