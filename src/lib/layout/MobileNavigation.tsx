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
  type NavGroup,
  navigationGroups,
  type NavItem,
} from 'lib/layout/navigationItems'
import { useGlobalStore } from 'lib/stores/app/appStore'
import type { AppPages } from 'lib/tabs/navigation/constants'
import {
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

export function MobileNavigation() {
  const { t } = useTranslation('sidebar')
  const groups = useMemo(() => navigationGroups(t), [t])
  const activeKey = useGlobalStore((s) => s.activeKey)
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
          {groups.map((group) => <NavigationGroup key={group.label} group={group} activeKey={activeKey} onSelect={select} onLeave={() => setOpened(false)} />)}
        </nav>
      </Drawer>
    </>
  )
}

type NavigationTargetProps = {
  activeKey: AppPages,
  /** Runs the item's action (switching page, or opening a drawer) once the sheet has finished closing. */
  onSelect: (item: NavItem) => void,
  /** Closes the sheet as an external link opens in a new tab. */
  onLeave: () => void,
}

function NavigationGroup({ group, ...targetProps }: NavigationTargetProps & { group: NavGroup }) {
  return (
    <section className={classes.group}>
      <h3>{group.label}</h3>
      <div className={classes.grid}>
        {group.items.map((item) => <NavigationItem key={item.key} item={item} {...targetProps} />)}
      </div>
    </section>
  )
}

function NavigationItem({ item, activeKey, onSelect, onLeave }: NavigationTargetProps & { item: NavItem }) {
  const content = (
    <>
      <span className={classes.icon}>{item.icon}</span>
      <span>{item.label}</span>
    </>
  )

  if (item.href) {
    return (
      <a className={classes.item} href={item.href} target='_blank' rel='noopener noreferrer' onClick={onLeave}>
        {content}
        <IconArrowUpRight size={13} className={classes.external} />
      </a>
    )
  }

  return (
    <button type='button' className={classes.item} aria-current={item.key === activeKey ? 'page' : undefined} onClick={() => onSelect(item)}>
      {content}
    </button>
  )
}
