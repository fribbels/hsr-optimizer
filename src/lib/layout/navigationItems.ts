import type { TFunction } from 'i18next'
import {
  OpenCloseIDs,
  setOpen,
} from 'lib/hooks/useOpenClose'
import { AppPages } from 'lib/tabs/navigation/constants'
import { navigateTo } from 'lib/tabs/navigation/utils'

export function pageMenuItem(page: AppPages, label: string) {
  return { key: page, label, onClick: () => navigateTo(page) }
}

export function primaryMenuItems(t: TFunction<'sidebar'>) {
  return {
    home: pageMenuItem(AppPages.HOME, t(($) => $.Links.Home)),
    showcase: pageMenuItem(AppPages.SHOWCASE, t(($) => $.Tools.Showcase)),
    leaderboards: pageMenuItem(AppPages.LEADERBOARD, t(($) => $.Tools.Leaderboards)),
    settings: { key: OpenCloseIDs.SETTINGS_DRAWER, label: t(($) => $.Optimization.Settings), onClick: () => setOpen(OpenCloseIDs.SETTINGS_DRAWER) },
  }
}
