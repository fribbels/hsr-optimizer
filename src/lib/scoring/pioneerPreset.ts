import { Feixiao } from 'lib/conditionals/character/1200/Feixiao'
import { March7thImaginary } from 'lib/conditionals/character/1200/March7thImaginary'
import { Yanqing } from 'lib/conditionals/character/1200/Yanqing'
import { WorrisomeBlissful } from 'lib/conditionals/lightcone/5star/WorrisomeBlissful'
import type { SetConditionals } from 'lib/optimization/combo/comboTypes'
import { PioneerDiverOfDeadWaters } from 'lib/sets/relics/PioneerDiverOfDeadWaters'
import type { CharacterId } from 'types/character'
import type { LightConeId } from 'types/lightCone'

type Wearer = {
  characterId: CharacterId | undefined,
  characterEidolon: number,
  lightCone: LightConeId | undefined,
}

// Hunt characters with a follow-up who don't already have the enhanced Pioneer preset.
function appliesTame({ characterId, characterEidolon, lightCone }: Wearer) {
  return lightCone === WorrisomeBlissful.id && (
    characterId === Feixiao.id
    || characterId === Yanqing.id
    || (characterId === March7thImaginary.id && characterEidolon >= 2)
  )
}

export function resolvePioneerPreset(sets: SetConditionals, wearer: Wearer, previous?: Wearer): SetConditionals {
  const active = appliesTame(wearer)
  const { id, display } = PioneerDiverOfDeadWaters
  const enhanced = 4 // 3 debuffs, including one applied by the wearer

  if (previous) {
    const wasActive = appliesTame(previous)
    if (previous.characterId !== wearer.characterId || active === wasActive) return sets
    // Only replace the previous default on equipment or eidolon changes.
    const saved = sets?.[id]?.[1]
    if (saved != null && saved !== (wasActive ? enhanced : display.defaultValue)) return sets
  } else if (!active) {
    return sets
  }

  return { ...sets, [id]: [undefined, active ? enhanced : display.defaultValue] }
}
