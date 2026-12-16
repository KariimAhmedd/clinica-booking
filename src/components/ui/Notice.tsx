import type { ReactNode } from 'react'
import styles from './Notice.module.css'

interface NoticeProps {
  icon: ReactNode
  title: string
  children?: ReactNode
  action?: ReactNode
  tone?: 'neutral' | 'danger'
  /** `alert` for errors so screen readers announce them right away. */
  role?: 'alert' | 'status'
  compact?: boolean
}

/** Empty, error and hint states: an icon, a short title, one sentence, one action. */
export function Notice({ icon, title, children, action, tone = 'neutral', role, compact = false }: NoticeProps) {
  return (
    <div className={`${styles.notice} ${styles[tone]} ${compact ? styles.compact : ''}`} role={role}>
      <span className={styles.icon} aria-hidden="true">
        {icon}
      </span>
      <div className={styles.copy}>
        <p className={styles.title}>{title}</p>
        {children && <p className={styles.body}>{children}</p>}
      </div>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  )
}
