import classes from 'lib/characterPreview/card/ShowcaseCharacterHeader.module.css'
import { ShowcaseRarity } from 'lib/characterPreview/card/ShowcaseRarity'
import { type ShowcaseMetadata } from 'lib/characterPreview/characterPreviewController'
import { StatText } from 'lib/characterPreview/StatText'
import { hasExEidolon } from 'lib/conditionals/exEidolons'
import { Assets } from 'lib/rendering/assets'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { ExEidolon } from 'types/character'

export const ShowcaseCharacterHeader = memo(function ShowcaseCharacterHeader({ showcaseMetadata }: {
  showcaseMetadata: ShowcaseMetadata,
}) {
  const { t } = useTranslation('common')

  const {
    characterLevel,
    characterEidolon,
    characterEx,
    characterName,
    characterPath,
    characterElement,
    characterMetadata,
  } = showcaseMetadata
  const levelLabel = t(($) => $.LevelShort, { level: characterLevel })
  const eidolonLabel = t(($) => $.EidolonNShort, { eidolon: characterEidolon })
  const exSuffix = hasExEidolon(characterEx, ExEidolon.EX1) ? ' · EX1' : ''

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div
        className={classes.headerRow}
        style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', marginBottom: 4, marginTop: 4 }}
      >
        <img
          className={classes.elementIcon}
          src={Assets.getElement(characterElement)}
        />
        <ShowcaseRarity rarity={characterMetadata.rarity} />
        <img
          className={classes.elementIcon}
          src={Assets.getPathFromClass(characterPath)}
        />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <StatText className={classes.characterName}>
          {characterName}
        </StatText>
        <StatText className={classes.characterLevel}>
          {`${levelLabel} · ${eidolonLabel}${exSuffix}`}
        </StatText>
      </div>
    </div>
  );
})
