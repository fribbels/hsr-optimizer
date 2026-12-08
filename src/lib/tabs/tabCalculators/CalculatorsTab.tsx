import {
  Flex,
  Tabs,
} from '@mantine/core'
import { Stats } from 'lib/constants/constants'
import { TabVisibilityContext } from 'lib/hooks/useTabVisibility'
import { Assets } from 'lib/rendering/assets'
import { useHashNavigation } from 'lib/tabs/navigation/useHashNavigation'
import { AhaPanel } from 'lib/tabs/tabCalculators/AhaPanel'
import classes from 'lib/tabs/tabCalculators/CalculatorPanel.module.css'
import {
  CALCULATOR_PANELS,
  CalculatorPanel,
  HashToPanel,
  pushCalculatorHash,
  replaceCalculatorHash,
  resolveCalculatorPanel,
} from 'lib/tabs/tabCalculators/calculatorPanels'
import { EhrPanel } from 'lib/tabs/tabCalculators/EhrPanel'
import {
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

const PANEL_ICONS: Record<CalculatorPanel, string> = {
  [CalculatorPanel.AHA]: Stats.Elation,
  [CalculatorPanel.EHR]: Stats.EHR,
}

export function CalculatorsTab() {
  const { t } = useTranslation('calculatorsTab')
  const [activePanel, setActivePanel] = useState<CalculatorPanel>(resolveCalculatorPanel)
  const { addActivationListener } = useContext(TabVisibilityContext)

  const updateActivePanel = useCallback((hash: string) => {
    const panel = HashToPanel[hash]
    if (panel) setActivePanel(panel)
  }, [setActivePanel])

  useHashNavigation(updateActivePanel)

  useEffect(() => {
    return addActivationListener(() => {
      replaceCalculatorHash(activePanel)
    })
  }, [addActivationListener, activePanel])

  function handleTabChange(value: string | null) {
    if (!value || !(CALCULATOR_PANELS as readonly string[]).includes(value)) return
    const panel = value as typeof CALCULATOR_PANELS[number]
    if (panel === activePanel) return
    setActivePanel(panel)
    pushCalculatorHash(panel)
  }

  return (
    <div className={classes.calculatorViewport}>
      <Tabs
        className={activePanel === CalculatorPanel.AHA ? classes.ahaLayout : undefined}
        value={activePanel}
        onChange={handleTabChange}
        variant='outline'
        mb={32}
        styles={{ tab: { height: 42, paddingInline: 32 }, panel: { paddingTop: 10 } }}
      >
        <Tabs.List>
          {CALCULATOR_PANELS.map((panel) => (
            <Tabs.Tab key={panel} value={panel}>
              <Flex align='center' gap={8}>
                <img src={Assets.getStatIcon(PANEL_ICONS[panel])} alt='' style={{ height: 20 }} />
                {t(($) => $[panel].Label)}
              </Flex>
            </Tabs.Tab>
          ))}
        </Tabs.List>

        <Tabs.Panel value={CalculatorPanel.AHA}>
          <AhaPanel />
        </Tabs.Panel>
        <Tabs.Panel value={CalculatorPanel.EHR}>
          <EhrPanel />
        </Tabs.Panel>
      </Tabs>
    </div>
  )
}
