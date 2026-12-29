import {
  Checkbox,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core'
import { IconArrowRight } from '@tabler/icons-react'
import { Stats } from 'lib/constants/constants'
import { ElementTag } from 'lib/optimization/engine/config/tag'
import { DamageFunctionType as Kind } from 'lib/optimization/engine/damage/damageCalculator'
import {
  critDamageTypes,
  scalingStats,
} from 'lib/optimization/rotation/combatBuffOptions'
import { Assets } from 'lib/rendering/assets'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import css from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/Editor.module.css'
import {
  EffectAmount,
  HitIcon,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/EffectLabel'
import {
  abilityLabel,
  characterAbilities,
  damageName,
  formulaName,
  hitAmountField,
  hitFormulas,
  type HitKind,
  switchHitFormula,
  t,
  tCommon,
  tHit,
} from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/effects'
import { ElementPicker } from 'lib/tabs/tabOptimizer/optimizerForm/components/combatBuffsDrawer/ElementPicker'
import { toggleElement } from 'lib/utils/arrayUtils'
import { tNs } from 'lib/utils/i18nUtils'
import {
  useMemo,
  useState,
} from 'react'
import type { CombatActionModifier } from 'types/form'

const tCalculator = tNs('calculatorsTab')

const colors: Record<ElementTag, string> = {
  [ElementTag.None]: 'var(--text-primary)',
  [ElementTag.Physical]: 'var(--element-physical)',
  [ElementTag.Fire]: 'var(--element-fire)',
  [ElementTag.Ice]: 'var(--element-ice)',
  [ElementTag.Lightning]: 'var(--element-lightning)',
  [ElementTag.Wind]: 'var(--element-wind)',
  [ElementTag.Quantum]: 'var(--element-quantum)',
  [ElementTag.Imaginary]: 'var(--element-imaginary)',
}

function Choice({ label, active, onChange }: { label: string, active: boolean, onChange: () => void }) {
  return <Checkbox label={label} size='sm' checked={active} onChange={onChange} classNames={{ root: css.checkRow, label: css.checkLabel }} />
}

function Numeric({ label, value, onChange, max, integer, error }: {
  label: string,
  value: number,
  onChange: (v: number) => void,
  max?: number,
  integer?: boolean,
  error?: string,
}) {
  const [entry, setEntry] = useState<number | string | null>(null)
  return (
    <NumberInput
      size='sm'
      label={label}
      error={error}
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

function baseChanceLabel() {
  return tCalculator(($) => $.EHR.Calculator.EquationLabel.BaseChance)
}

type Props = { buff: CombatActionModifier, onChange: (hit: CombatActionModifier) => void }

function FormulaFields({ buff, onChange }: Props) {
  const field = hitAmountField(buff)
  return (
    <Stack gap={8}>
      <Group gap={8} align='flex-start'>
        <Numeric
          value={field.value}
          error={field.value <= 0 ? '> 0' : undefined}
          label={buff.kind === Kind.Dot || buff.kind === Kind.Additional ? tHit(($) => $.AtkScaling) : t(($) => $.Multiplier)}
          onChange={(value) => onChange(field.update(value))}
        />
        {buff.kind === Kind.Crit && (
          <Select
            size='sm'
            label={t(($) => $.Stat)}
            value={buff.critScalingStat}
            data={scalingStats.map((value) => ({ value, label: tCommon(($) => $.Stats[value]) }))}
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
            label={baseChanceLabel()}
            value={buff.dotBaseChance}
            onChange={(dotBaseChance) => onChange({ ...buff, dotBaseChance })}
          />
        )}
        {buff.kind === Kind.Elation && (
          <Numeric
            integer
            label={tHit(($) => $.Elation.Punchline)}
            value={buff.punchlineStacks}
            onChange={(punchlineStacks) => onChange({ ...buff, punchlineStacks })}
          />
        )}
      </Group>
      {buff.kind === Kind.Additional && (
        <Group gap={8}>
          <Numeric label={tCommon(($) => $.Stats[Stats.CR])} max={100} value={buff.critRate} onChange={(critRate) => onChange({ ...buff, critRate })} />
          <Numeric label={tCommon(($) => $.Stats[Stats.CD])} value={buff.critDamage} onChange={(critDamage) => onChange({ ...buff, critDamage })} />
        </Group>
      )}
      <Text size='xs' fw={600} mt={6}>{tCommon(($) => $.Element)}</Text>
      <ElementPicker single value={buff.element} onChange={(element) => onChange({ ...buff, element })} />
    </Stack>
  )
}

export function HitEditor({ buff, onChange }: Props) {
  const [savedByFormula, setSavedByFormula] = useState<Partial<Record<HitKind, CombatActionModifier>>>({})
  const characterId = useOptimizerRequestStore((s) => s.characterId)
  const characterEidolon = useOptimizerRequestStore((s) => s.characterEidolon)
  const characterEx = useOptimizerRequestStore((s) => s.characterEx)
  const available = useMemo(
    () => characterAbilities({ characterId, characterEidolon, characterEx }),
    [characterId, characterEidolon, characterEx],
  )
  // Keep saved targets removable even when the current character can't use them.
  const targets = [...new Set([...available, ...buff.abilities])]

  function select(kind: HitKind) {
    if (kind === buff.kind) return
    setSavedByFormula({ ...savedByFormula, [buff.kind]: buff })
    onChange(switchHitFormula(buff, kind, savedByFormula))
  }
  return (
    <Stack className={css.editor} gap={18}>
      <Stack gap={6}>
        <Text size='sm' fw={650}>{t(($) => $.Target)}</Text>
        <div role='group' aria-label={t(($) => $.Target)} className={css.checks}>
          <Choice active={!buff.abilities.length} label={t(($) => $.AllAbilities)} onChange={() => onChange({ ...buff, abilities: [] })} />
          {targets.map((a) => (
            <Choice
              key={a}
              label={available.includes(a) ? abilityLabel(a) : t(($) => $.UnavailableAbility, { ability: abilityLabel(a) })}
              active={buff.abilities.includes(a)}
              onChange={() => onChange({ ...buff, abilities: toggleElement(buff.abilities, a) })}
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
          <Text size='sm' fw={650}>{t(($) => $.Types)}</Text>
          <div role='group' aria-label={t(($) => $.Types)} className={css.checks}>
            {critDamageTypes.map((tag) => (
              <Choice
                key={tag}
                label={damageName(tag)}
                active={buff.critDamageType.includes(tag)}
                onChange={() => onChange({ ...buff, critDamageType: toggleElement(buff.critDamageType, tag) })}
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
    return buff.critDamageType.map(damageName).join(' / ')
  }
  const formula = formulaName(buff.kind)
  if (buff.kind === Kind.Additional) return `${formula} · ${buff.critRate}% / ${buff.critDamage}%`
  if (buff.kind === Kind.Dot) return `${formula} · ${buff.dotBaseChance}% ${baseChanceLabel()}`
  return formula
}

export function HitPreview({ buff }: { buff: CombatActionModifier }) {
  const tag = buff.element
  const info = previewInfo(buff)
  return (
    <div className={css.tags} role='status'>
      <div>
        <strong>{buff.abilities.map(abilityLabel).join(' / ') || t(($) => $.AllAbilities)}</strong>
        <IconArrowRight size={16} aria-hidden />
        <b style={{ color: `color-mix(in srgb, ${colors[tag]} 65%, var(--text-primary))` }}>
          {buff.kind !== Kind.SuperBreak && tag !== ElementTag.None && '+1'}
          <HitIcon element={tag} size={16} />
        </b>
      </div>
      <div>
        <EffectAmount buff={buff} />
        {info && <span>{info}</span>}
      </div>
    </div>
  )
}
