import {
  Chip,
  Loader,
  TextInput,
} from '@mantine/core'
import { configTypeToPublic } from 'leaderboard/shared/configTypeMapping'
import { LEADERBOARD_FILTER_ALL } from 'leaderboard/shared/eidolonConfig'
import { Assets } from 'lib/rendering/assets'
import classes from 'lib/tabs/tabLeaderboard/CharacterListPanel.module.css'
import { deriveVisibleEntries } from 'lib/tabs/tabLeaderboard/deriveVisibleEntries'
import {
  getCharacterLeaderboardConfigTypes,
  IS_LOCALHOST,
  isCharacterLeaderboardEnabled,
} from 'lib/tabs/tabLeaderboard/leaderboardCharacterHelpers'
import {
  getPublicEntryCount,
  loadCharacterData,
} from 'lib/tabs/tabLeaderboard/leaderboardDataLoader'
import { selectLeaderboardCharacter } from 'lib/tabs/tabLeaderboard/leaderboardTabController'
import { LeaderboardExFilter } from 'lib/tabs/tabLeaderboard/leaderboardTabTypes'
import { useLeaderboardTabStore } from 'lib/tabs/tabLeaderboard/useLeaderboardTabStore'
import { OVERLAY_SCROLLBAR_OPTIONS } from 'lib/ui/selectors/selectConstants'
import {
  characterNameKey,
  compactNumberToLocaleString,
  percentageToLocaleString,
} from 'lib/utils/i18nUtils'
import { truncate10ths } from 'lib/utils/mathUtils'
import { OverlayScrollbarsComponent } from 'overlayscrollbars-react'
import {
  type ReactNode,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { CharacterId } from 'types/character'
import { ScoringConfigType } from 'types/metadata'

const CONFIG_TABS = [
  ScoringConfigType.DPS,
  ScoringConfigType.BUFFER,
  ScoringConfigType.HEAL,
  ScoringConfigType.SHIELD,
]

type CharacterRow = {
  id: CharacterId,
  name: string,
  topScore: number,
  entryCount: number,
  publicEntryCount: number,
}

function CharacterRowButton({ row, selectedId, selectedType, className, children }: {
  row: CharacterRow,
  selectedId: string | null,
  selectedType: ScoringConfigType | null,
  className?: string,
  children: ReactNode,
}) {
  const selected = row.id === selectedId
  const rowClass = className ? `${classes.row} ${className}` : classes.row
  return (
    <button
      type='button'
      className={`${rowClass} ${selected ? classes.selected : ''}`}
      aria-current={selected || undefined}
      onClick={() => selectLeaderboardCharacter(row.id, selectedType ? { configType: configTypeToPublic(selectedType) } : undefined)}
    >
      {children}
    </button>
  )
}

function ActiveRow({ row, index, selectedId, selectedType }: {
  row: CharacterRow,
  index: number,
  selectedId: string | null,
  selectedType: ScoringConfigType | null,
}) {
  return (
    <CharacterRowButton row={row} selectedId={selectedId} selectedType={selectedType}>
      <span className={classes.rank}>{index + 1}</span>
      <span className={classes.nameCell}>
        <img src={Assets.getCharacterAvatarById(row.id)} className={classes.avatar} alt='' />
        <span className={classes.name}>{row.name}</span>
      </span>
      <span className={classes.score}>{row.topScore > 0 ? percentageToLocaleString(truncate10ths(row.topScore * 100), 1) : '—'}</span>
      <span className={classes.count}>
        {row.entryCount > 0
          ? `${compactNumberToLocaleString(row.publicEntryCount)} / ${compactNumberToLocaleString(row.entryCount)}`
          : '—'}
      </span>
    </CharacterRowButton>
  )
}

// Characters without enough builds for a board. Only localhost can open them, to preview a board before it goes live.
function GrowingRow({ row, selectedId, selectedType }: {
  row: CharacterRow,
  selectedId: string | null,
  selectedType: ScoringConfigType | null,
}) {
  const cells = (
    <>
      <span className={classes.rank}>—</span>
      <span className={classes.nameCell}>
        <img src={Assets.getCharacterAvatarById(row.id)} className={`${classes.avatar} ${classes.growingAvatar}`} alt='' />
        <span className={classes.name}>{row.name}</span>
      </span>
      <span className={classes.score}>—</span>
      <span className={classes.count}>{row.entryCount > 0 ? compactNumberToLocaleString(row.entryCount) : '—'}</span>
    </>
  )

  if (!IS_LOCALHOST) return <div className={`${classes.row} ${classes.growingRow}`}>{cells}</div>

  return (
    <CharacterRowButton row={row} selectedId={selectedId} selectedType={selectedType} className={classes.growingRow}>
      {cells}
    </CharacterRowButton>
  )
}

export function CharacterListPanel() {
  const loading = useLeaderboardTabStore((s) => s.loading)
  const characters = useLeaderboardTabStore((s) => s.availableCharacters)
  const selectedId = useLeaderboardTabStore((s) => s.selectedCharacterId)
  const topScores = useLeaderboardTabStore((s) => s.topScores)
  const totalEntries = useLeaderboardTabStore((s) => s.totalEntries)
  const topNPublic = useLeaderboardTabStore((s) => s.topNPublic)
  const { t } = useTranslation('gameData')
  const { t: tList } = useTranslation('leaderboardTab', { keyPrefix: 'CharacterList' })
  const { t: tConfig } = useTranslation('leaderboardTab', { keyPrefix: 'ConfigTypes' })
  const [activeType, setActiveType] = useState<ScoringConfigType | null>(null)
  const [search, setSearch] = useState('')

  const tabCounts = useMemo(() => {
    return CONFIG_TABS.map((type) => ({
      type,
      count: characters.filter((id) => getCharacterLeaderboardConfigTypes(id).includes(type)).length,
    })).filter((tab) => tab.count > 0)
  }, [characters])

  const selectedType = activeType != null && tabCounts.some((tab) => tab.type === activeType)
    ? activeType
    : null

  const { activeRows, growingRows } = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    const all = characters
      .filter((id) => selectedType == null || getCharacterLeaderboardConfigTypes(id).includes(selectedType))
      .map((id) => {
        let topScore = topScores[id] ?? 0
        let publicEntryCount = getPublicEntryCount(id, topNPublic)

        if (selectedType != null) {
          const entries = deriveVisibleEntries({
            characterData: loadCharacterData(id),
            activeConfigType: configTypeToPublic(selectedType),
            activeTeamId: LEADERBOARD_FILTER_ALL,
            filterCharacterEidolon: LEADERBOARD_FILTER_ALL,
            filterCharacterEx: LeaderboardExFilter.All,
            topNPublic,
          })
          topScore = entries[0]?.score ?? 0
          publicEntryCount = entries.length
        }

        const entryCount = totalEntries[id] ?? 0

        return {
          id,
          name: t(($) => $.Characters[id][characterNameKey(id)]),
          topScore,
          entryCount,
          publicEntryCount,
        }
      })
      .filter((row) => normalizedSearch.length === 0 || row.name.toLowerCase().includes(normalizedSearch))

    const active: CharacterRow[] = []
    const growing: CharacterRow[] = []

    for (const row of all) {
      if (isCharacterLeaderboardEnabled(row.id)) {
        active.push(row)
      } else {
        growing.push(row)
      }
    }

    active.sort((a, b) => b.topScore - a.topScore)
    growing.sort((a, b) => b.entryCount - a.entryCount)

    return { activeRows: active, growingRows: growing }
  }, [characters, search, selectedType, topScores, totalEntries, topNPublic, t])

  return (
    <div className={classes.container}>
      <div className={classes.toolbar}>
        <TextInput
          classNames={{ root: classes.search, input: classes.searchInput }}
          variant='unstyled'
          aria-label={tList(($) => $.SearchPlaceholder)}
          placeholder={tList(($) => $.SearchPlaceholder)}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <div className={classes.tabs}>
          {tabCounts.map((tab) => (
            <Chip
              key={tab.type}
              classNames={{ root: classes.chipRoot, label: classes.chipLabel, iconWrapper: classes.chipIcon }}
              checked={tab.type === selectedType}
              onChange={() => setActiveType(activeType === tab.type ? null : tab.type)}
            >
              {tList(($) => $.TabLabel, {
                label: tConfig(($) => $[configTypeToPublic(tab.type)]),
                count: tab.count,
              })}
            </Chip>
          ))}
        </div>
      </div>

      <div className={classes.header}>
        <span className={classes.rankHeader}>{tList(($) => $.Columns.Rank)}</span>
        <span>{tList(($) => $.Columns.Character)}</span>
        <span className={classes.scoreHeader}>{tList(($) => $.Columns.TopScore)}</span>
        <span className={classes.countHeader}>{tList(($) => $.Columns.Entries)}</span>
      </div>

      <OverlayScrollbarsComponent className={classes.list} options={OVERLAY_SCROLLBAR_OPTIONS} defer>
        {activeRows.map((row, index) => <ActiveRow key={row.id} row={row} index={index} selectedId={selectedId} selectedType={selectedType} />)}
        {activeRows.length === 0 && growingRows.length === 0 && (
          <div className={classes.empty}>
            {loading ? <Loader size='lg' /> : tList(($) => $.Empty)}
          </div>
        )}
        {growingRows.length > 0 && (
          <>
            <div className={classes.growingDivider}>
              <span>{tList(($) => $.InsufficientData)}</span>
            </div>
            {growingRows.map((row) => <GrowingRow key={row.id} row={row} selectedId={selectedId} selectedType={selectedType} />)}
          </>
        )}
      </OverlayScrollbarsComponent>
    </div>
  )
}
