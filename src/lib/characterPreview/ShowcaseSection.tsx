import { IconChevronDown } from '@tabler/icons-react'
import styles from 'lib/characterPreview/ShowcaseSection.module.css'
import {
  type ReactNode,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

export function ShowcaseSection({ section, defaultOpen = false, helpLink, children }: {
  section: 'Stats' | 'Customization',
  defaultOpen?: boolean,
  helpLink?: ReactNode,
  children: ReactNode,
}) {
  const { t } = useTranslation('relicScorerTab', { keyPrefix: 'MobileCard' })
  const [open, setOpen] = useState(defaultOpen)

  return (
    <details className={styles.section} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className={styles.summary}>
        <span className={styles.summaryTitle}>
          <span>{t(($) => $[section])}</span>
          {helpLink}
        </span>
        <IconChevronDown size={16} aria-hidden='true' />
      </summary>
      {children}
    </details>
  )
}
