import {
  Badge,
  Box,
  Indicator,
  Tooltip,
  UnstyledButton,
} from '@mantine/core'
import {
  IconBook,
  IconCalculator,
  IconChartRadar,
  IconDiamond,
  IconHome,
  IconLayoutGrid,
  IconLink,
  IconList,
  IconSettings,
  IconStarFilled,
  IconTrendingUp,
  IconTrophy,
  IconUpload,
  IconUser,
} from '@tabler/icons-react'
import type { TFunction } from 'i18next'
import { CoffeeIcon } from 'icons/CoffeeIcon'
import { DiscordIcon } from 'icons/DiscordIcon'
import { GithubIcon } from 'icons/GithubIcon'
import { officialOnly } from 'lib/constants/constants'
import { DISCORD_INVITE_URL } from 'lib/constants/constantsUi'
import {
  isNewGroupCheck,
  NewFeatureKey,
} from 'lib/constants/newFeatures'
import {
  OpenCloseIDs,
  setOpen,
  useIsOpen,
} from 'lib/hooks/useOpenClose'
import {
  pageMenuItem,
  primaryMenuItems,
} from 'lib/layout/navigationItems'
import classes from 'lib/overlays/drawers/MenuDrawer.module.css'
import { useGlobalStore } from 'lib/stores/app/appStore'
import { useNewFeatureStore } from 'lib/stores/newFeatureStore'
import {
  AppPages,
} from 'lib/tabs/navigation/constants'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

// ---- Types ----

type NavItem = {
  key: string,
  label: string,
  icon: React.ReactNode,
  newFeatureKey?: NewFeatureKey,
} & ({ href: string, onClick?: never } | { href?: never, onClick: () => void })

type NavGroup = {
  label: string,
  items: NavItem[],
}

// Drawer-opening items that should hold visual focus when clicked
const DRAWER_KEYS = new Set<string>([OpenCloseIDs.SETTINGS_DRAWER, OpenCloseIDs.GETTING_STARTED_DRAWER])

// ---- Expanded sidebar ----

function SidebarNavExpanded({ groups, activeKey, anyDrawerOpen }: {
  groups: NavGroup[],
  activeKey: string,
  anyDrawerOpen: boolean,
}) {
  const { t: tCommon } = useTranslation('common')
  const seenFeatures = useNewFeatureStore((s) => s.seenFeatures)
  const navRef = useRef<HTMLDivElement>(null)
  const indicatorRef = useRef<HTMLDivElement>(null)
  const highlightedRef = useRef<HTMLElement>(null)
  const [indicatorVisible, setIndicatorVisible] = useState(false)
  // Track which drawer item is visually focused (Settings / Get Started)
  const [focusedKey, setFocusedKey] = useState<string | null>(null)

  // Clear focused key when drawer closes
  useEffect(() => {
    if (!anyDrawerOpen) {
      setFocusedKey(null)
    }
  }, [anyDrawerOpen])

  const moveIndicator = useCallback((el: HTMLElement | null) => {
    if (!el || !navRef.current || !indicatorRef.current) return
    const navRect = navRef.current.getBoundingClientRect()
    const elRect = el.getBoundingClientRect()
    const top = elRect.top - navRect.top
    indicatorRef.current.style.transform = `translateY(${top}px)`
    indicatorRef.current.style.height = `${elRect.height}px`
    setIndicatorVisible(true)
  }, [])

  // Snap indicator to the highlighted item (active page or focused drawer item)
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      moveIndicator(highlightedRef.current)
    })
    return () => cancelAnimationFrame(frame)
  }, [activeKey, focusedKey, moveIndicator])

  // Reposition indicator when layout shifts (e.g. sidebar expand/collapse)
  useEffect(() => {
    const nav = navRef.current
    if (!nav) return
    const ro = new ResizeObserver(() => {
      moveIndicator(highlightedRef.current)
    })
    ro.observe(nav)
    // Also observe all nav items so position shifts from items above are caught
    nav.querySelectorAll('button, a').forEach((el) => ro.observe(el))
    return () => ro.disconnect()
  }, [moveIndicator])

  const handleClick = (item: NavItem) => {
    if (DRAWER_KEYS.has(item.key)) {
      setFocusedKey(item.key)
    } else {
      setFocusedKey(null)
    }
    item.onClick?.()
  }

  // The "highlighted" item is either the focused drawer item or the active page
  const highlightedKey = focusedKey ?? activeKey

  return (
    <div ref={navRef} className={classes.root}>
      <div
        ref={indicatorRef}
        className={classes.indicator}
        style={{ opacity: indicatorVisible ? 1 : 0 }}
      />

      {groups.map((group) => (
        <div key={group.label} className={classes.group}>
          <div className={classes.groupLabel}>{group.label}</div>
          <div className={classes.groupItems}>
            {group.items.map((item) => {
              const isHighlighted = item.key === highlightedKey
              const isActive = item.key === activeKey
              const isFocused = item.key === focusedKey
              const ref = isHighlighted ? highlightedRef : undefined
              const dataProps = {
                'className': classes.item,
                'data-active': isActive || undefined,
                'data-focused': isFocused || undefined,
              }
              const isNew = item.newFeatureKey ? isNewGroupCheck(item.newFeatureKey, seenFeatures) : false
              const content = (
                <>
                  <div className={classes.itemIcon}>{item.icon}</div>
                  <span className={classes.itemLabel}>{item.label}</span>
                  {isNew && <Badge size='xs' color='blue' variant='filled' className={classes.newBadgeFloat}>{tCommon(($) => $.New)}</Badge>}
                </>
              )
              return item.href
                ? (
                  <a key={item.key} ref={ref as React.Ref<HTMLAnchorElement>} {...dataProps} href={item.href} target='_blank' rel='noopener noreferrer'>
                    {content}
                  </a>
                )
                : (
                  <UnstyledButton
                    key={item.key}
                    ref={ref as React.Ref<HTMLButtonElement>}
                    {...dataProps}
                    onMouseDown={(e: React.MouseEvent) => {
                      if (e.button === 0) handleClick(item)
                    }}
                  >
                    {content}
                  </UnstyledButton>
                )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

// ---- Collapsed sidebar (icon-only with tooltips) ----

function SidebarNavCollapsed({ groups, activeKey }: {
  groups: NavGroup[],
  activeKey: string,
}) {
  const seenFeatures = useNewFeatureStore((s) => s.seenFeatures)
  return (
    <div className={classes.rootCollapsed}>
      {groups.map((group) => (
        <div key={group.label} className={classes.group}>
          <div className={classes.groupItems}>
            {group.items.map((item) => {
              const isActive = item.key === activeKey
              const isNew = item.newFeatureKey ? isNewGroupCheck(item.newFeatureKey, seenFeatures) : false
              const iconBox = <Box className={classes.itemIcon}>{item.icon}</Box>
              const iconContent = isNew
                ? <Indicator size={8} color='blue' position='top-end' offset={1}>{iconBox}</Indicator>
                : iconBox
              const tooltipLabel = isNew ? `${item.label} — New` : item.label
              return (
                <Tooltip key={item.key} label={tooltipLabel} position='right' withArrow openDelay={300}>
                  {item.href
                    ? (
                      <a
                        className={classes.itemCollapsed}
                        data-active={isActive || undefined}
                        href={item.href}
                        target='_blank'
                        rel='noopener noreferrer'
                      >
                        {iconContent}
                      </a>
                    )
                    : (
                      <UnstyledButton
                        className={classes.itemCollapsed}
                        data-active={isActive || undefined}
                        onMouseDown={(e: React.MouseEvent) => {
                          if (e.button === 0) item.onClick?.()
                        }}
                      >
                        {iconContent}
                      </UnstyledButton>
                    )}
                </Tooltip>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

// ---- Main component ----

function navigationGroups(t: TFunction<'sidebar'>): NavGroup[] {
  const { home, showcase, leaderboards, settings } = primaryMenuItems(t)
  return [
    {
      label: t(($) => $.Tools.Title),
      items: [
        { ...showcase, icon: <IconStarFilled size={16} /> },
        { ...leaderboards, icon: <IconTrophy size={16} />, newFeatureKey: NewFeatureKey.LEADERBOARD },
        { ...pageMenuItem(AppPages.BENCHMARKS, t(($) => $.Tools.Benchmarks)), icon: <IconLayoutGrid size={16} /> },
        { ...pageMenuItem(AppPages.CALCULATORS, t(($) => $.Tools.Calculators)), icon: <IconCalculator size={16} /> },
        { ...pageMenuItem(AppPages.WARP, t(($) => $.Tools.WarpPlanner)), icon: <IconDiamond size={16} /> },
      ],
    },
    {
      label: t(($) => $.Optimization.Title),
      items: [
        { ...pageMenuItem(AppPages.OPTIMIZER, t(($) => $.Optimization.Optimizer)), icon: <IconTrendingUp size={16} /> },
        { ...pageMenuItem(AppPages.CHARACTERS, t(($) => $.Optimization.Characters)), icon: <IconUser size={16} /> },
        { ...pageMenuItem(AppPages.RELICS, t(($) => $.Optimization.Relics)), icon: <IconChartRadar size={16} /> },
        { ...pageMenuItem(AppPages.IMPORT, t(($) => $.Optimization.Import)), icon: <IconUpload size={16} /> },
        { ...settings, icon: <IconSettings size={16} /> },
        {
          key: OpenCloseIDs.GETTING_STARTED_DRAWER,
          label: t(($) => $.Optimization.Start),
          icon: <IconBook size={16} />,
          onClick: () => setOpen(OpenCloseIDs.GETTING_STARTED_DRAWER),
        },
      ],
    },
    {
      label: t(($) => $.Links.Title),
      items: [
        { ...home, icon: <IconHome size={16} /> },
        { ...pageMenuItem(AppPages.CHANGELOG, t(($) => $.Links.Changelog)), icon: <IconList size={16} /> },
        { key: 'link donate', label: t(($) => $.Links.Kofi), icon: <CoffeeIcon />, href: 'https://ko-fi.com/fribbels' },
        { key: 'link discord', label: t(($) => $.Links.Discord), icon: <DiscordIcon />, href: DISCORD_INVITE_URL },
        { key: 'link github', label: t(($) => $.Links.Github), icon: <GithubIcon />, href: 'https://github.com/fribbels/hsr-optimizer' },
        officialOnly
          ? { key: 'link leaks', label: t(($) => $.Links.Leaks), icon: <IconLink size={16} />, href: 'https://fribbels.github.io/hsr-optimizer/' }
          : { key: 'link leaks free', label: t(($) => $.Links.Unleak), icon: <IconLink size={16} />, href: 'https://starrailoptimizer.github.io/' },
      ],
    },
  ]
}

export function MenuDrawer({ collapsed }: { collapsed: boolean }) {
  const { t } = useTranslation('sidebar')
  const activeKey = useGlobalStore((s) => s.activeKey)
  const groups = useMemo(() => navigationGroups(t), [t])

  const isSettingsOpen = useIsOpen(OpenCloseIDs.SETTINGS_DRAWER)
  const isGettingStartedOpen = useIsOpen(OpenCloseIDs.GETTING_STARTED_DRAWER)
  const anyDrawerOpen = isSettingsOpen || isGettingStartedOpen

  const nav = collapsed
    ? <SidebarNavCollapsed groups={groups} activeKey={activeKey} />
    : <SidebarNavExpanded groups={groups} activeKey={activeKey} anyDrawerOpen={anyDrawerOpen} />

  return (
    <div className={classes.wrapper}>
      {nav}
    </div>
  )
}
