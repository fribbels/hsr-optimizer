import {
  CheckIcon,
  Select,
} from '@mantine/core'
import {
  completedLocales,
  isBeta,
} from 'lib/i18n/i18n'
import classes from 'lib/i18n/LanguageSelector.module.css'
import { Assets } from 'lib/rendering/assets'
import {
  BASE_PATH,
  BasePath,
} from 'lib/tabs/navigation/constants'
import type { Languages } from 'lib/utils/i18nUtils'
import { languages } from 'lib/utils/i18nUtils'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

const optionStyle: CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }

export function LanguageSelector() {
  const { i18n, t } = useTranslation('sidebar')

  const filteredLanguages = Object.values(languages as Record<Languages, { locale: Languages, nativeName: string, shortName: string }>)
    .filter((x) => {
      if (x.locale !== 'aa_ER') return isBeta || completedLocales.includes(x.locale)
      return BASE_PATH === BasePath.BETA
      // !!do not replace this check with isBeta!!
    })

  const selectData = filteredLanguages.map(({ locale, nativeName }) => ({
    value: locale,
    label: `${nativeName}${isBeta ? ` (${locale})` : ''}${completedLocales.includes(locale) ? '' : ' - (WIP)'}`,
  }))

  return (
    <Select
      aria-label={t(($) => $.Language)}
      data={selectData}
      renderOption={({ option, checked }) => (
        <span title={option.value} style={optionStyle}>
          {option.label}
          {checked && <CheckIcon size={12} />}
        </span>
      )}
      onChange={(value) => {
        if (!value) return
        if (i18n.resolvedLanguage === 'aa_ER') window.jipt?.stop()
        i18n.changeLanguage(value)
          .then(() => {
            if (value === 'aa_ER') {
              window.jipt?.start()
              console.log('beginning inContext translation')
              return
            }
            console.log('setting language to:', i18n.resolvedLanguage)
          })
      }}
      size='xs'
      classNames={{ root: classes.selector, input: classes.input, section: classes.section }}
      style={{ '--language-width': isBeta ? '200px' : '150px' } as CSSProperties}
      maxDropdownHeight={400}
      comboboxProps={{ keepMounted: false, width: 210, position: 'bottom-end' }}
      allowDeselect={false}
      defaultValue={i18n.resolvedLanguage}
      leftSection={<img width={18} alt='' src={Assets.getGlobe()} />}
    />
  )
}
