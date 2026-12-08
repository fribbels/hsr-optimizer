import {
  ActionIcon,
  Button,
  CopyButton,
  Drawer,
} from '@mantine/core'
import {
  IconAdjustmentsHorizontal,
  IconChevronLeft,
  IconChevronRight,
} from '@tabler/icons-react'
import classes from 'lib/tabs/tabLeaderboard/trials/LeaderboardTrialPanel.module.css'
import {
  type LeaderboardTrials,
  trialOptions,
  trialPresets,
} from 'lib/tabs/tabLeaderboard/trials/leaderboardTrials'
import { useState } from 'react'

export type TrialDestination = 'header' | 'ranks' | 'build'

const groups = {
  flow: 'Opening a build',
  preview: 'Build preview',
  rows: 'Rank rows',
  strip: 'Character switcher',
  filters: 'Board filters',
  header: 'Introduction',
  aeons: 'Your Aeons',
  sample: 'Your Aeons sample',
  activity: 'Global Activity',
} satisfies Record<keyof LeaderboardTrials, string>

const groupKeys = Object.keys(groups) as (keyof LeaderboardTrials)[]

export function LeaderboardTrialPanel({ settings, onChange, onJump, width, onWidthChange }: {
  settings: LeaderboardTrials,
  onChange: (settings: LeaderboardTrials) => void,
  onJump: (destination: TrialDestination) => void,
  width: number,
  onWidthChange: (width: number) => void,
}) {
  const [opened, setOpened] = useState(false)
  const presetIndex = trialPresets.findIndex(({ settings: preset }) => groupKeys.every((key) => key === 'sample' || preset[key] === settings[key]))
  const current = trialPresets[presetIndex]?.label ?? 'Custom'
  const [destination, setDestination] = useState<TrialDestination | null>(null)
  const feedback = [
    `Preset: ${current}`,
    `Preview width: ${width ? `${width}px` : 'Available'}`,
    ...groupKeys.map((key) => `${groups[key]}: ${optionLabel(settings, key)}`),
  ].join('\n')

  function cycle(step: number) {
    const index = (Math.max(presetIndex, 0) + step + trialPresets.length) % trialPresets.length
    onChange(trialPresets[index].settings)
  }

  function jump(target: TrialDestination) {
    setDestination(target)
    setOpened(false)
  }

  return (
    <>
      <div className={classes.dock}>
        <ActionIcon variant='subtle' color='gray' size='lg' aria-label='Previous layout preset' onClick={() => cycle(-1)}>
          <IconChevronLeft size={16} />
        </ActionIcon>
        <button type='button' className={classes.launch} onClick={() => setOpened(true)}>
          <IconAdjustmentsHorizontal size={16} /> Layout trials <span>{current}</span>
        </button>
        <ActionIcon variant='subtle' color='gray' size='lg' aria-label='Next layout preset' onClick={() => cycle(1)}>
          <IconChevronRight size={16} />
        </ActionIcon>
      </div>
      <Drawer
        opened={opened}
        position='bottom'
        size='min(84dvh, 46rem)'
        title='Leaderboard layout trials'
        onClose={() => setOpened(false)}
        onExitTransitionEnd={() => {
          if (destination) onJump(destination)
          setDestination(null)
        }}
        returnFocus={!destination}
        classNames={{ content: classes.sheet, body: classes.body }}
      >
        <div className={classes.scroll}>
          <fieldset className={classes.group}>
            <legend>Presets</legend>
            <div className={classes.choices}>
              {trialPresets.map((preset, index) => (
                <button
                  type='button'
                  key={preset.label}
                  aria-pressed={index === presetIndex}
                  onClick={() => onChange(preset.settings)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className={classes.group}>
            <legend>Preview width</legend>
            <div className={classes.choices}>
              {([0, 320, 393, 430] as const).map((size) => (
                <button type='button' key={size} aria-pressed={width === size} onClick={() => onWidthChange(size)}>
                  {size === 393 ? 'iPhone 15' : size ? `${size}px` : 'Available'}
                </button>
              ))}
            </div>
          </fieldset>
          {groupKeys.map((key) => (
            <fieldset key={key} className={classes.group}>
              <legend>{groups[key]}</legend>
              <div className={classes.choices}>
                {Object.entries(trialOptions[key]).map(([value, label]) => (
                  <button
                    type='button'
                    key={value}
                    aria-pressed={settings[key] === value}
                    onClick={() => onChange({ ...settings, [key]: value })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          ))}
          <CopyButton value={feedback}>
            {({ copied, copy }) => <Button size='xs' variant='subtle' onClick={copy}>{copied ? 'Copied' : 'Copy trial choices'}</Button>}
          </CopyButton>
        </div>
        <div className={classes.jump}>
          <Button size='xs' variant='light' onClick={() => jump('header')}>View header</Button>
          <Button size='xs' variant='light' onClick={() => jump('ranks')}>View ranks</Button>
          <Button size='xs' onClick={() => jump('build')}>View build</Button>
        </div>
      </Drawer>
    </>
  )
}

function optionLabel<K extends keyof LeaderboardTrials>(settings: LeaderboardTrials, key: K) {
  return Object.entries(trialOptions[key]).find(([value]) => value === settings[key])?.[1]
}
