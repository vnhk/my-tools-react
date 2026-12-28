import { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../ui/Button'
import styles from './HomePage.module.css'

export interface HomePageCard {
  title: string
  description: string
  icon: ReactNode
  route: string
}

interface HomePageProps {
  welcomeText: string
  motivationText?: string
  cards: HomePageCard[]
  footerTitle?: string
  footerContent?: ReactNode
}

export function HomePage({
  welcomeText,
  motivationText,
  cards,
  footerTitle,
  footerContent,
}: HomePageProps) {
  const navigate = useNavigate()

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.welcome}>{welcomeText}</h1>
        {motivationText && <p className={styles.motivation}>{motivationText}</p>}
      </div>

      <div className={styles.grid}>
        {cards.map((card) => (
          <Button
            key={card.route}
            className={styles.card}
            onClick={() => navigate(card.route)}
            type="button"
          >
            <span className={`${styles.cardIcon} ${card.route === '/pocket' ? styles.pocketIcon : ''}`}>{card.icon}</span>
            <span className={styles.cardTitle}>{card.title}</span>
            <span className={styles.cardDesc}>{card.description}</span>
          </Button>
        ))}
      </div>

      {footerTitle && (
        <div className={styles.footer}>
          <h3 className={styles.footerTitle}>{footerTitle}</h3>
          {footerContent}
        </div>
      )}
    </div>
  )
}
