import {
  Checkbox,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core'
import { ElementTag } from 'lib/optimization/engine/config/tag'
import { DamageFunctionType as Kind } from 'lib/optimization/engine/damage/damageCalculator'
import {
  combatAbilities,
  critDamageTypes,
  scalingStats,
} from 'lib/optimization/rotation/combatBuffOptions'
import { AbilityKind } from 'lib/optimization/rotation/turnAbilityConfig'
import { Assets } from 'lib/rendering/assets'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/Editor.module.css'
import {
  abilityName,
  amount,
  characterAbilities,
  damageName,
  elementName,
  formulaName,
  hitAmountField,
  hitFormulas,
  type HitKind,
  switchHitFormula,
  t,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import { Elements } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/Elements'
import { getUniqueAbilityName } from 'lib/utils/displayUtils'
import {
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { CombatActionModifier } from 'types/form'

const colors: Record<ElementTag, string> = {
  [ElementTag.None]: 'var(--text-primary)',
  [ElementTag.Physical]: '#bebebe',
  [ElementTag.Fire]: '#ea7866',
  [ElementTag.Ice]: '#5ec7db',
  [ElementTag.Lightning]: '#eb77ea',
  [ElementTag.Wind]: '#62d3a2',
  [ElementTag.Quantum]: '#9c96f4',
  [ElementTag.Imaginary]: '#e8d85d',
}
function toggle<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}
function useAbilityLabel() {
  const { t: common } = useTranslation('common')
  const characterId = useOptimizerRequestStore((s) => s.characterId)
  const uniqueName = getUniqueAbilityName(common, characterId)
  return (ability: CombatActionModifier['abilities'][number]) => ability === AbilityKind.UNIQUE && uniqueName ? uniqueName : abilityName(ability)
}
function Choice({ label, active, onChange }: { label: string, active: boolean, onChange: () => void }) {
  return <Checkbox label={label} size='xs' checked={active} onChange={onChange} classNames={{ root: css.checkRow, label: css.checkLabel }} />
}
function Numeric({ label, value, onChange, max, integer }: { label: string, value: number, onChange: (v: number) => void, max?: number, integer?: boolean }) {
  const [entry, setEntry] = useState<number | string | null>(null)
  return (
    <NumberInput
      size='sm'
      label={label}
      min={0}
      max={max}
      allowNegative={false}
      allowDecimal={!integer}
      suffix={integer ? '' : '%'}
      flex='1 1 110px'
      value={entry ?? value}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => setEntry(null)}
      onChange={(v) => {
        setEntry(v)
        onChange(Number(v) || 0)
      }}
    />
  )
}
type Props = { buff: CombatActionModifier, onChange: (hit: CombatActionModifier) => void }
function FormulaFields({ buff, onChange }: Props) {
  const field = hitAmountField(buff)
  return (
    <Stack gap={8}>
      <Group gap={8} align='flex-start'>
        <Numeric
          value={field.value}
          label={field.label}
          onChange={(value) => onChange(field.update(value))}
        />
        {buff.kind === Kind.Crit && (
          <Select
            size='sm'
            label={t(($) => $.Scaling)}
            value={buff.critScalingStat}
            data={[...scalingStats]}
            flex='1 1 100px'
            leftSection={<img src={Assets.getStatIcon(buff.critScalingStat)} alt='' width={21} height={21} />}
            renderOption={({ option }) => (
              <Group gap={8} wrap='nowrap'>
                <img src={Assets.getStatIcon(option.value)} alt='' width={21} height={21} />
                {option.label}
              </Group>
            )}
            allowDeselect={false}
            comboboxProps={{ keepMounted: false }}
            onChange={(stat) => {
              if (stat != null) onChange({ ...buff, critScalingStat: stat })
            }}
          />
        )}
        {buff.kind === Kind.Dot && (
          <Numeric
            label={t(($) => $.Chance)}
            value={buff.dotBaseChance}
            onChange={(dotBaseChance) => onChange({ ...buff, dotBaseChance })}
          />
        )}
        {buff.kind === Kind.Elation && (
          <Numeric
            integer
            label={t(($) => $.Stacks)}
            value={buff.punchlineStacks}
            onChange={(punchlineStacks) => onChange({ ...buff, punchlineStacks })}
          />
        )}
      </Group>
      {buff.kind === Kind.Additional && (
        <Group gap={8}>
          <Numeric label={t(($) => $.CR)} max={100} value={buff.critRate} onChange={(critRate) => onChange({ ...buff, critRate })} />
          <Numeric label={t(($) => $.CD)} value={buff.critDamage} onChange={(critDamage) => onChange({ ...buff, critDamage })} />
        </Group>
      )}
      {buff.kind === Kind.SuperBreak && <Text size='xs' c='dimmed'>{t(($) => $.Toughness)}</Text>}
      {field.value <= 0 && <Text size='xs' c='orange'>{t(($) => $.Positive)}</Text>}
      <Text size='xs' fw={600} mt={6}>{t(($) => $.Element)}</Text>
      <Elements single value={buff.element} onChange={(element) => onChange({ ...buff, element })} />
    </Stack>
  )
}
export function HitEditor({ buff, onChange }: Props) {
  const [saved, cache] = useState<Partial<Record<HitKind, CombatActionModifier>>>({})
  const characterId = useOptimizerRequestStore((s) => s.characterId)
  const characterEidolon = useOptimizerRequestStore((s) => s.characterEidolon)
  const characterEx = useOptimizerRequestStore((s) => s.characterEx)
  const name = useAbilityLabel()
  const ordered = useMemo(() => {
    const actions = characterAbilities({ characterId, characterEidolon, characterEx })
    return combatAbilities.toSorted((a, b) => Number(actions.includes(b)) - Number(actions.includes(a)))
  }, [characterId, characterEidolon, characterEx])
  function select(kind: HitKind) {
    if (kind === buff.kind) return
    cache({ ...saved, [buff.kind]: buff })
    onChange(switchHitFormula(buff, kind, saved))
  }
  return (
    <Stack className={css.editor} gap={18}>
      <Stack gap={6}>
        <Text size='sm' fw={650}>{t(($) => $.AddHitTo)}</Text>
        <div role='group' aria-label={t(($) => $.AddHitTo)} className={css.checks}>
          <Choice active={!buff.abilities.length} label={t(($) => $.AllAbilities)} onChange={() => onChange({ ...buff, abilities: [] })} />
          {ordered.map((a) => (
            <Choice
              key={a}
              label={name(a)}
              active={buff.abilities.includes(a)}
              onChange={() => onChange({ ...buff, abilities: toggle(buff.abilities, a) })}
            />
          ))}
        </div>
      </Stack>
      <Stack gap={14}>
        <div role='group' aria-label={t(($) => $.Formula)}>
          <Text size='sm' fw={600} mb={6}>{t(($) => $.Formula)}</Text>
          <div className={css.formulas}>
            {hitFormulas.map((kind) => (
              <UnstyledButton
                key={kind}
                className={css.choice}
                aria-pressed={kind === buff.kind}
                onClick={() => select(kind)}
              >
                {formulaName(kind)}
              </UnstyledButton>
            ))}
          </div>
        </div>
        <FormulaFields key={buff.kind} buff={buff} onChange={onChange} />
      </Stack>
      {buff.kind === Kind.Crit && (
        <Stack gap={6}>
          <Text size='sm' fw={650}>{t(($) => $.CountsAs)}</Text>
          <div role='group' aria-label={t(($) => $.CountsAs)} className={css.checks}>
            {critDamageTypes.map((tag) => (
              <Choice
                key={tag}
                label={t(($) => $.DamageType, { type: damageName(tag) })}
                active={buff.critDamageType.includes(tag)}
                onChange={() => onChange({ ...buff, critDamageType: toggle(buff.critDamageType, tag) })}
              />
            ))}
          </div>
          {!buff.critDamageType.length && <Text role='alert' c='red.3' size='xs'>{t(($) => $.NeedType)}</Text>}
        </Stack>
      )}
    </Stack>
  )
}
function previewInfo(buff: CombatActionModifier) {
  if (buff.kind === Kind.Crit) {
    return buff.critDamageType.map((tag) => t(($) => $.DamageType, { type: damageName(tag) })).join(' / ')
  }
  const formula = formulaName(buff.kind)
  if (buff.kind === Kind.Additional) return `${formula} · ${buff.critRate}% / ${buff.critDamage}%`
  if (buff.kind === Kind.Dot) return `${formula} · ${buff.dotBaseChance}% ${t(($) => $.Chance)}`
  return t(($) => $.DamageType, { type: formula })
}

export function HitPreview({ buff }: { buff: CombatActionModifier }) {
  const name = useAbilityLabel()
  const tag = buff.element
  const info = previewInfo(buff)
  return (
    <div className={css.tags} role='status' aria-label={t(($) => $.Preview)}>
      <div>
        <strong>
          {buff.abilities.map(name).join(' / ') || t(($) => $.AllAbilities)} <span>{t(($) => $.Trigger)}</span>
        </strong>
        <b style={{ color: `color-mix(in srgb, ${colors[tag]} 65%, var(--text-primary))` }}>
          +1 {tag !== ElementTag.None && <img src={Assets.getElement(ElementTag[tag])} alt='' width={18} height={18} />}
          {[elementName(tag), t(($) => $.Hit)].filter(Boolean).join(' ')}
        </b>
      </div>
      <div>
        <span>{amount(buff)}</span>
        {info && <span>{info}</span>}
        {buff.kind === Kind.SuperBreak && <span>{t(($) => $.PerHit)}</span>}
      </div>
    </div>
  )
}
