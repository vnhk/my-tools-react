import type { ReactNode } from "react";
import { FaExternalLinkAlt } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { Button, ButtonLink } from "../../components/ui/Button";
import styles from "./AssetCard.module.css";

type AssetCardProps = {
  icon: ReactNode;
  title: string;
  subtitle?: ReactNode;
  value?: string;
  trend?: number;
} & ({ to: string; onAdd?: never } | { to?: never; onAdd: () => void });

export function AssetCard({
  icon,
  title,
  subtitle,
  value,
  trend,
  to,
  onAdd,
}: AssetCardProps) {
  const navigate = useNavigate();
  const newTabLabel = `Open ${title} in a new tab`;

  return (
    <div className={styles.tile}>
      <Button
        type="button"
        variant="ghost"
        className={onAdd ? `${styles.card} ${styles.addCard}` : styles.card}
        onClick={onAdd ?? (() => navigate(to))}
      >
        <span className={styles.icon}>{icon}</span>

        <span className={styles.body}>
          <span className={styles.title}>{title}</span>
          {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
        </span>

        {(value || typeof trend === "number") && (
          <span className={styles.meta}>
            {value && <span className={styles.value}>{value}</span>}
            {typeof trend === "number" && (
              <span className={trend >= 0 ? styles.positive : styles.negative}>
                {trend >= 0 ? "+" : ""}
                {trend.toFixed(2)}%
              </span>
            )}
          </span>
        )}
      </Button>
      {to && (
        <ButtonLink className={styles.newTab} to={to} target="_blank" rel="noopener noreferrer"
          aria-label={newTabLabel} title={newTabLabel}>
          <FaExternalLinkAlt aria-hidden />
        </ButtonLink>
      )}
    </div>
  );
}
