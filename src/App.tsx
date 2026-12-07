import { MantineProvider } from '@mantine/core'
import { ModalsProvider } from '@mantine/modals'
import { Notifications } from '@mantine/notifications'
import { ConfirmModalProvider } from 'lib/interactions/confirmModal'
import { checkForUpdatesNotification } from 'lib/interactions/notifications'
import layoutClasses from 'lib/layout/layout.module.css'
import { LayoutHeader } from 'lib/layout/LayoutHeader'
import { LayoutSider } from 'lib/layout/LayoutSider'
import { GlobalModals } from 'lib/overlays/GlobalModals'
import { Gradient } from 'lib/rendering/gradient'
import { useGlobalStore } from 'lib/stores/app/appStore'
import { useThemeStore } from 'lib/stores/themeStore'
import { Tabs } from 'lib/tabs/Tabs'
import {
  createMantineTheme,
  themeResolver,
} from 'lib/ui/theme'

import {
  useEffect,
  useMemo,
} from 'react'

// Initial gradient setup before first render
{
  const initTheme = createMantineTheme(useThemeStore.getState().seedColor)
  Gradient.setTheme(initTheme.colors!.dark![8], initTheme.colors!.primary![4])
}

export function App() {
  const seedColor = useThemeStore((s) => s.seedColor)
  const mantineTheme = useMemo(() => createMantineTheme(seedColor), [seedColor])

  useEffect(() => {
    Gradient.setTheme(mantineTheme.colors!.dark![8], mantineTheme.colors!.primary![4])
  }, [mantineTheme])

  useEffect(() => {
    const timerId = setTimeout(() => checkForUpdatesNotification(useGlobalStore.getState().version), 1000)
    return () => clearTimeout(timerId)
  }, [])

  return (
    <MantineProvider theme={mantineTheme} cssVariablesResolver={themeResolver} defaultColorScheme='dark'>
      <ModalsProvider>
        <Notifications position='top-right' />
        <ConfirmModalProvider>
          <div className={layoutClasses.app} style={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
            <LayoutHeader />
            <div style={{ display: 'flex', flex: 1 }}>
              <LayoutSider />
              <div
                className={layoutClasses.pageContent}
                style={{
                  padding: '10px 10px 0 10px',
                  margin: '0 auto',
                  minHeight: 280,
                  width: '100%',
                }}
              >
                <Tabs />
              </div>
            </div>
          </div>
          <GlobalModals />
        </ConfirmModalProvider>
      </ModalsProvider>
    </MantineProvider>
  )
}
