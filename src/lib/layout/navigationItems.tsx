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
import { NewFeatureKey } from 'lib/constants/newFeatures'
import {
  OpenCloseIDs,
  setOpen,
} from 'lib/hooks/useOpenClose'
import { AppPages } from 'lib/tabs/navigation/constants'
import { navigateTo } from 'lib/tabs/navigation/utils'

export type NavItem = {
  key: string,
  label: string,
  icon: React.ReactNode,
  newFeatureKey?: NewFeatureKey,
} & ({ href: string, onClick?: never } | { href?: never, onClick: () => void })

export type NavGroup = {
  label: string,
  items: NavItem[],
}

function pageMenuItem(page: AppPages, label: string) {
  return { key: page, label, onClick: () => navigateTo(page) }
}

export function navigationGroups(t: TFunction<'sidebar'>): NavGroup[] {
  return [
    {
      label: t(($) => $.Tools.Title),
      items: [
        { ...pageMenuItem(AppPages.SHOWCASE, t(($) => $.Tools.Showcase)), icon: <IconStarFilled size={16} /> },
        { ...pageMenuItem(AppPages.LEADERBOARD, t(($) => $.Tools.Leaderboards)), icon: <IconTrophy size={16} />, newFeatureKey: NewFeatureKey.LEADERBOARD },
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
        {
          key: OpenCloseIDs.SETTINGS_DRAWER,
          label: t(($) => $.Optimization.Settings),
          icon: <IconSettings size={16} />,
          onClick: () => setOpen(OpenCloseIDs.SETTINGS_DRAWER),
        },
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
        { ...pageMenuItem(AppPages.HOME, t(($) => $.Links.Home)), icon: <IconHome size={16} /> },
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
