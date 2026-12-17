import {
  Badge,
  Box,
  Indicator,
  Tooltip,
  UnstyledButton,
} from '@mantine/core'
import { isNewGroupCheck } from 'lib/constants/newFeatures'
import {
  OpenCloseIDs,
  useIsOpen,
} from 'lib/hooks/useOpenClose'
import {
  type NavGroup,
  navigationGroups,
  type NavItem,
} from 'lib/layout/navigationItems'
import classes from 'lib/overlays/drawers/MenuDrawer.module.css'
import { useGlobalStore } from 'lib/stores/app/appStore'
import { useNewFeatureStore } from 'lib/stores/newFeatureStore'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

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
