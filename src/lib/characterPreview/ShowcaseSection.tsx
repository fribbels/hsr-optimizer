import { IconChevronDown } from '@tabler/icons-react'
import styles from 'lib/characterPreview/ShowcaseSection.module.css'
import type { ReactNode } from 'react'

// The browser owns the open state after mount. React only writes openByDefault again when it changes, such as on a
// resize across the compact breakpoint.
export function ShowcaseSection({ title, openByDefault, helpLink, children }: {
  title: string,
  openByDefault: boolean,
  helpLink?: ReactNode,
  children: ReactNode,
}) {
  return (
    <details className={styles.section} open={openByDefault}>
      <summary className={styles.summary}>
        <span className={styles.summaryTitle}>
          <span>{title}</span>
          {helpLink}
        </span>
        <IconChevronDown size={16} aria-hidden='true' />
      </summary>
      {children}
    </details>
  )
}
