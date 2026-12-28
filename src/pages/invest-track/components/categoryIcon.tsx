import styles from '../BudgetEntriesPage.module.css'
import type React from 'react'
import {
    LuShoppingCart,
    LuUtensils,
    LuHouse,
    LuCar,
    LuBriefcase,
    LuSparkles,
    LuClapperboard,
    LuDisc,
    LuLandmark,
    LuStethoscope,
    LuPlane,
    LuGraduationCap,
    LuTag,
} from 'react-icons/lu'

export function getCategoryIcon(name: string): React.ReactNode {
    const l = name.toLowerCase()
    if (l.includes('shop') || l.includes('shopping')) return <LuShoppingCart className={styles.catIcon} />
    if (l.includes('food') || l.includes('restaurant')) return <LuUtensils className={styles.catIcon} />
    if (l.includes('house') || l.includes('rent') || l.includes('home')) return <LuHouse className={styles.catIcon} />
    if (l.includes('car') || l.includes('fuel') || l.includes('transport')) return <LuCar className={styles.catIcon} />
    if (l.includes('work') || l.includes('salary')) return <LuBriefcase className={styles.catIcon} />
    if (l.includes('wedding')) return <LuSparkles className={styles.catIcon} />
    if (l.includes('entertainment') || l.includes('movie') || l.includes('cinema')) return <LuClapperboard className={styles.catIcon} />
    if (l.includes('subscription') || l.includes('media')) return <LuDisc className={styles.catIcon} />
    if (l.includes('loan') || l.includes('bank')) return <LuLandmark className={styles.catIcon} />
    if (l.includes('health') || l.includes('medicine') || l.includes('pharmacy')) return <LuStethoscope className={styles.catIcon} />
    if (l.includes('travel') || l.includes('vacation') || l.includes('trip') || l.includes('hotel')) return <LuPlane className={styles.catIcon} />
    if (l.includes('education') || l.includes('course') || l.includes('school')) return <LuGraduationCap className={styles.catIcon} />
    return <LuTag className={styles.catIcon} />
}
