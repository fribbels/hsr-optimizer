import {
  Button,
  Text,
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconAlertTriangle } from '@tabler/icons-react'
import type { TFunction } from 'i18next'
import i18next from 'i18next'
import styles from 'lib/characterPreview/DPSScoreDisclaimer.module.css'
import { SettingOptions } from 'lib/constants/settingsConstants'
import { SaveState } from 'lib/state/saveState'
import { useGlobalStore } from 'lib/stores/app/appStore'
import { useTranslation } from 'react-i18next'

function handleDismiss() {
  useGlobalStore.getState().setSettings({
    ...useGlobalStore.getState().settings,
    ShowComboDmgWarning: SettingOptions.ShowComboDmgWarning.Hide,
  })
  SaveState.delayedSave()
}

function openConfirmModal(t: TFunction<'relicScorerTab', 'DPSScoreDisclaimer'>) {
  const tCommon = i18next.getFixedT(null, 'common')
  modals.openConfirmModal({
    title: (
      <Text fw={600} size='lg' style={{ color: '#f87171' }}>
        {t(($) => $.Confirmation.Title)}
        {/* Acknowledge and hide warning */}
      </Text>
    ),
    children: (
      <Text size='md' style={{ padding: '8px 0' }}>
        {t(($) => $.Confirmation.Body)}
        {/* I will not compare Combo DMG or DPS Score against different teams, light cones, eidolons, or versions. */}
      </Text>
    ),
    labels: { confirm: tCommon(($) => $.Confirm), cancel: tCommon(($) => $.Cancel) },
    centered: true,
    cancelProps: { variant: 'subtle' },
    styles: {
      content: { backgroundColor: '#2a1215', borderLeft: '4px solid #ef4444' },
      header: { backgroundColor: 'transparent' },
      body: { backgroundColor: 'transparent' },
    },
    onConfirm: handleDismiss,
  })
}

export function DPSScoreDisclaimer({ collapsible = false }: { collapsible?: boolean }) {
  const showComboDmgWarning = useGlobalStore((s) => s.settings.ShowComboDmgWarning)
  const { t } = useTranslation('relicScorerTab', { keyPrefix: 'DPSScoreDisclaimer' })

  if (showComboDmgWarning === SettingOptions.ShowComboDmgWarning.Hide) return null

  const header = (
    <>
      <IconAlertTriangle size={20} color='#ef4444' />
      <Text fw={600} size='md' style={{ color: '#f0d0d0' }}>
        {t(($) => $.Title)}
      </Text>
    </>
  )

  const content = (
    <div className={styles.content}>
      <ul className={styles.bulletList}>
        <li>
          <Text size='md'>
            {t(($) => $.Body.l1)}
          </Text>
        </li>
        <li>
          <Text size='md'>
            {t(($) => $.Body.l2)}
          </Text>
        </li>
        <li>
          <Text size='md'>
            {t(($) => $.Body.l3)}
          </Text>
        </li>
        <li>
          <Text size='md'>
            {t(($) => $.Body.l4)}
          </Text>
        </li>
      </ul>

      <Button
        size='sm'
        fullWidth
        onClick={() => openConfirmModal(t)}
      >
        {t(($) => $.ButtonText)}
      </Button>
    </div>
  )

  if (collapsible) {
    return (
      <details className={styles.wrapper}>
        <summary className={styles.header}>{header}</summary>
        {content}
      </details>
    )
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>{header}</div>
      {content}
    </div>
  )
}
