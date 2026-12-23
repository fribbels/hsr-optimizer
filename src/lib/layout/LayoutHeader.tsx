import {
  Button,
  Flex,
  useMantineTheme,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import {
  IconMenu2,
  IconX,
} from '@tabler/icons-react'
import { SavedSessionKeys } from 'lib/constants/constantsSession'
import { DISCORD_INVITE_URL } from 'lib/constants/constantsUi'
import {
  OpenCloseIDs,
  useOpenClose,
} from 'lib/hooks/useOpenClose'
import { LanguageSelector } from 'lib/i18n/LanguageSelector'
import classes from 'lib/layout/layout.module.css'
import { MobileNavigation } from 'lib/layout/MobileNavigation'
import { Assets } from 'lib/rendering/assets'
import { SaveState } from 'lib/state/saveState'
import { useGlobalStore } from 'lib/stores/app/appStore'
import {
  AppPages,
  BASE_PATH,
} from 'lib/tabs/navigation/constants'
import { navigateTo } from 'lib/tabs/navigation/utils'

export const HEADER_HEIGHT = 48
const APP_TITLE = 'Fribbels Star Rail Optimizer'

export function LayoutHeader() {
  // Same boundary as layout.module.css ($mantine-breakpoint-sm), which hides the desktop menu below it.
  const { breakpoints } = useMantineTheme()
  const mobile = useMediaQuery(`(max-width: ${breakpoints.sm})`, undefined, { getInitialValueInEffect: false })
  const { isOpen: isOpenMenuSidebar, toggle: toggleMenuSidebar } = useOpenClose(OpenCloseIDs.MENU_SIDEBAR)

  const handleToggleSidebar = () => {
    toggleMenuSidebar()
    // Persist the new collapsed state (toggled = opposite of current)
    useGlobalStore.getState().setSavedSessionKey(SavedSessionKeys.sidebarCollapsed, isOpenMenuSidebar)
    SaveState.delayedSave()
  }

  return (
    <header className={classes.header} style={{ height: HEADER_HEIGHT }}>
      <Flex align='center' justify='space-between' className={classes.headerInner}>
        <Flex gap={8} align='center' className={classes.brandGroup}>
          {mobile && <MobileNavigation />}
          <Flex className={classes.desktopMenu} align='center' justify='center' style={{ width: 56, minWidth: 56 }}>
            <Button
              variant='transparent'
              onClick={handleToggleSidebar}
              className={classes.menuButton}
            >
              {isOpenMenuSidebar ? <IconX size={16} /> : <IconMenu2 size={16} />}
            </Button>
          </Flex>
          <a
            href={BASE_PATH}
            className={classes.brandLink}
            aria-label={APP_TITLE}
            onClick={(e) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey) return
              e.preventDefault()
              navigateTo(AppPages.HOME)
            }}
          >
            <Flex align='center'>
              <img src={Assets.getLogo()} className={classes.logo} alt='' />
              <div className={classes.title}>
                {APP_TITLE}
              </div>
            </Flex>
          </a>
        </Flex>
        <Flex align='center' gap={6}>
          <a className={classes.discordLink} href={DISCORD_INVITE_URL} target='_blank' rel='noreferrer'>
            <img src={Assets.getDiscord()} style={{ height: 32, borderRadius: 5, display: 'block' }} />
          </a>
          <LanguageSelector />
        </Flex>
      </Flex>
    </header>
  )
}
