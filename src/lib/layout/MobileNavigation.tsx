import {
  ActionIcon,
  Drawer,
} from '@mantine/core'
import {
  IconArrowUpRight,
  IconMenu2,
} from '@tabler/icons-react'
import classes from 'lib/layout/MobileNavigation.module.css'
import {
  navigationGroups,
  type NavItem,
} from 'lib/layout/navigationItems'
import { useGlobalStore } from 'lib/stores/app/appStore'
import {
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

export function MobileNavigation() {
  const { t } = useTranslation('sidebar')
  const groups = useMemo(() => navigationGroups(t), [t])
  const active = useGlobalStore((s) => s.activeKey)
  const [opened, setOpened] = useState(false)
  const pendingAction = useRef<(() => void) | undefined>(undefined)
  const title = t(($) => $.Navigation)

  function select(item: NavItem) {
    pendingAction.current = item.onClick
    setOpened(false)
  }

  function afterClose() {
    const action = pendingAction.current
    pendingAction.current = undefined
    action?.()
  }

  return (
    <>
      <ActionIcon variant='subtle' color='gray' size={44} aria-label={title} aria-expanded={opened} aria-haspopup='dialog' onClick={() => setOpened(true)}>
        <IconMenu2 size={22} />
      </ActionIcon>
      <Drawer
        opened={opened}
        onClose={() => setOpened(false)}
        onExitTransitionEnd={afterClose}
        title={title}
        position='bottom'
        size='min(82dvh, 44rem)'
        classNames={{ content: classes.sheet, header: classes.heading, title: classes.title, body: classes.body }}
      >
        <nav aria-label={title}>
          {groups.map((group) => (
            <section key={group.label} className={classes.group}>
              <h3>{group.label}</h3>
              <div className={classes.grid}>
                {group.items.map((item) => {
                  const content = (
                    <>
                      <span className={classes.icon}>{item.icon}</span>
                      <span>{item.label}</span>
                    </>
                  )
                  return item.href
                    ? (
                      <a className={classes.item} key={item.key} href={item.href} target='_blank' rel='noopener noreferrer' onClick={() => setOpened(false)}>
                        {content}
                        <IconArrowUpRight size={13} className={classes.external} />
                      </a>
                    )
                    : (
                      <button
                        type='button'
                        className={classes.item}
                        key={item.key}
                        aria-current={item.key === active ? 'page' : undefined}
                        onClick={() => select(item)}
                      >
                        {content}
                      </button>
                    )
                })}
              </div>
            </section>
          ))}
        </nav>
      </Drawer>
    </>
  )
}
