import { BuffRow } from 'lib/characterPreview/buffsAnalysis/BuffRow'
import styles from 'lib/characterPreview/buildAnalysis/BuffsAnalysisDisplay.module.css'
import type { SetKey } from 'lib/constants/constants'
import { Sets } from 'lib/constants/constants'
import type { Buff } from 'lib/optimization/basicStatsArray'
import { BUFF_TYPE } from 'lib/optimization/buffSource'
import { Assets } from 'lib/rendering/assets'
import { setToId } from 'lib/sets/setConfigRegistry'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { CharacterId } from 'types/character'
import type { LightConeId } from 'types/lightCone'

function getBuffSourceIcon(id: string, buffType: BUFF_TYPE) {
  if (buffType === BUFF_TYPE.PRIMARY || buffType === BUFF_TYPE.CHARACTER) return Assets.getCharacterAvatarById(id)
  if (buffType === BUFF_TYPE.LIGHTCONE) return Assets.getLightConeIconById(id)
  if (buffType === BUFF_TYPE.SETS) return Assets.getSetImage(Sets[id as SetKey])

  return Assets.getBlank()
}

export function CardShell({ avatarSrc, children }: { avatarSrc: string, children: ReactNode }) {
  return (
    <div className={styles.card}>
      <img src={avatarSrc} className={styles.avatar} alt='' />
      <div className={styles.cardBody}>
        {children}
      </div>
    </div>
  )
}

export function BuffGroup({ id, buffs, buffType }: { id: string, buffs: Buff[], buffType: BUFF_TYPE }) {
  const { t: tGameData } = useTranslation('gameData')

  const src = getBuffSourceIcon(id, buffType)
  let name: string
  if (buffType === BUFF_TYPE.PRIMARY || buffType === BUFF_TYPE.CHARACTER) {
    name = tGameData(($) => $.Characters[id as CharacterId].Name)
  } else if (buffType === BUFF_TYPE.LIGHTCONE) {
    name = tGameData(($) => $.Lightcones[id as LightConeId].Name)
  } else if (buffType === BUFF_TYPE.SETS) {
    name = tGameData(($) => $.RelicSets[setToId[Sets[id as SetKey]]].Name)
  } else {
    name = id
  }

  return (
    <CardShell avatarSrc={src}>
      <CardHeader label={name} />
      {buffs.map((buff, i) => <BuffRow key={i} buff={buff} />)}
    </CardShell>
  )
}

export function CardHeader({ label }: { label: string }) {
  return <span className={styles.cardHeader}>{label}</span>
}
