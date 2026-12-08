import { IconUsers } from '@tabler/icons-react'
import componentClasses from 'lib/characterPreview/CharacterPreviewComponents.module.css'
import { Assets } from 'lib/rendering/assets'
import { getGameMetadata } from 'lib/state/gameMetadata'
import {
  DEFAULT_EIDOLON_IMAGE,
  getEidolonCrop,
  getEidolonCropStyle,
} from 'lib/tabs/tabLeaderboard/leaderboardEidolonCrop'
import headerClasses from 'lib/tabs/tabLeaderboard/LeaderboardHeader.module.css'
import { useLeaderboardTrials } from 'lib/tabs/tabLeaderboard/trials/leaderboardTrials'
import {
  LIGHT_CONE_STRIP_ASPECT,
  type LightConeStripTransform,
} from 'lib/tabs/tabLeaderboard/userRankBuildDetails'
import classes from 'lib/tabs/tabLeaderboard/UserRanksLineup.module.css'
import {
  type CSSProperties,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { CharacterId } from 'types/character'

export type UserRankColumn = {
  key: string,
  characterId: CharacterId,
  name: string,
  roleLabel: string,
  rank: number,
  rankLabel: string,
  scoreLabel: string,
  tierColor: string,
  /** Set when the rank is on a team board rather than the all-teams board. */
  teamRankTitle: string | undefined,
  lightConeId: string | null,
  /** Eidolon and superimposition, e.g. "E0 S1". */
  buildLabel: string,
  lightConeStrip: LightConeStripTransform,
  onSelect: () => void,
}

/** Ranks this high or better (the top 3 and top 10 tiers) color all of the column's text in the tier color. */
const TOP_TIER_MAX_RANK = 10

/** Zoom around the safe crop's center to keep the transparent edges outside the frame. */
const PORTRAIT_ZOOM = 1.1

function getEidolonImage(characterId: CharacterId): number {
  return getGameMetadata().characters[characterId]?.scoringMetadata?.eidolonImage ?? DEFAULT_EIDOLON_IMAGE
}

/** The leaderboard banner's own crop, in a frame of the banner portrait's shape. The frame's center is the crop's (cx, cy). */
function EidolonPortrait({ characterId }: { characterId: CharacterId }) {
  const eidolonImage = getEidolonImage(characterId)
  const crop = getEidolonCrop(eidolonImage)
  return (
    <img
      className={classes.portraitImg}
      src={Assets.getCharacterRankImageById(characterId, eidolonImage)}
      style={{ ...getEidolonCropStyle(crop), transformOrigin: `${crop.cxPct}% ${crop.cyPct}%` }}
      alt=''
      decoding='async'
    />
  )
}

const NAME_SEPARATOR = /\s*[•★]\s*/

/**
 * Compound names use one line per part. For other names, watch both the available width and the width of the
 * unwrapped text so a font change can update the layout even when the column stays the same width.
 */
function ColumnName({ text }: { text: string }) {
  const textRef = useRef<HTMLSpanElement>(null)
  const measureRef = useRef<HTMLSpanElement>(null)
  const [fitsOneLine, setFitsOneLine] = useState(true)
  const [firstPart, ...remainingParts] = text.split(NAME_SEPARATOR)
  const isCompound = remainingParts.length > 0

  useLayoutEffect(() => {
    const textElement = textRef.current
    const measureElement = measureRef.current
    if (!textElement || !measureElement) return
    const updateFit = () => {
      setFitsOneLine(measureElement.getBoundingClientRect().width <= textElement.getBoundingClientRect().width)
    }
    updateFit()
    const observer = new ResizeObserver(updateFit)
    observer.observe(textElement)
    observer.observe(measureElement)
    return () => observer.disconnect()
  }, [text, isCompound])

  if (isCompound) {
    return (
      <span className={classes.name}>
        <span className={classes.namePart}>{firstPart}</span>
        <span className={classes.namePart}>{remainingParts.join(' ')}</span>
      </span>
    )
  }

  return (
    <span className={`${classes.name} ${fitsOneLine ? classes.nameOneLine : ''}`}>
      <span ref={textRef} className={classes.nameText}>{text}</span>
      <span ref={measureRef} className={classes.nameMeasure} aria-hidden='true'>{text}</span>
    </span>
  )
}

/**
 * Slides a column's text toward its art. The art slot takes all the height the text leaves and centers the portrait and
 * strip in it; when narrow columns shrink the portrait, the spare height would push the name, score, and rank away from
 * the art. Half the spare height is applied as a translate (no reflow): text above the slot moves down by it, text below
 * moves up, so both keep a fixed distance from the art.
 */
function hugArt(slot: HTMLElement) {
  const stack = slot.firstElementChild
  const column = slot.parentElement
  if (!(stack instanceof HTMLElement) || !column) return
  const shift = Math.max(0, (slot.getBoundingClientRect().height - stack.getBoundingClientRect().height) / 2)
  for (const item of column.children) {
    if (item === slot || !(item instanceof HTMLElement)) continue
    item.style.setProperty('--hug-shift', `${item.offsetTop < slot.offsetTop ? shift : -shift}px`)
  }
}

/** The "Your Aeons" panel: one column per rank with the name and score above the portrait, then the light cone, rank, and role. */
export function UserRanksLineup({ columns, title }: {
  columns: UserRankColumn[],
  title: string,
}) {
  const lineupRef = useRef<HTMLDivElement>(null)
  const { aeons } = useLeaderboardTrials()

  useLayoutEffect(() => {
    const lineup = lineupRef.current
    if (!lineup) return
    // Re-attached after every render: any render can replace a column (ranks arriving or changing), and a watcher left
    // on a replaced column would leave the new one unshifted. Fires once on observe, then on resize.
    const slots = [...lineup.querySelectorAll<HTMLElement>(`.${classes.artwork}`)]
    const observer = new ResizeObserver(() => slots.forEach(hugArt))
    slots.forEach((slot) => observer.observe(slot))
    return () => observer.disconnect()
  })

  return (
    <div
      ref={lineupRef}
      className={classes.lineup}
      data-aeons={aeons}
      style={{ '--column-count': columns.length, '--portrait-zoom': PORTRAIT_ZOOM, '--lc-aspect': LIGHT_CONE_STRIP_ASPECT } as CSSProperties}
    >
      <span className={`${headerClasses.feedHeader} ${classes.heading}`}>{title}</span>
      <div className={classes.rail} tabIndex={0} role='region' aria-label={title}>
        <div className={classes.columns}>
          {columns.map((column) => (
            <button
              type='button'
              className={`${classes.column} ${column.rank <= TOP_TIER_MAX_RANK ? classes.topTier : ''}`}
              key={column.key}
              style={{ '--tier': column.tierColor } as CSSProperties}
              aria-label={[column.name, column.scoreLabel, column.buildLabel, column.rankLabel, column.roleLabel].filter(Boolean).join(', ')}
              onClick={column.onSelect}
            >
              <ColumnName text={column.name} />
              <span className={classes.score}>{column.scoreLabel}</span>
              <span className={classes.artwork}>
                <span className={classes.artStack}>
                  <span className={classes.portraitFrame}>
                    <EidolonPortrait characterId={column.characterId} />
                  </span>
                  <span
                    className={classes.lightConeStrip}
                    style={{ '--lc-dy': `${column.lightConeStrip.dyPct}%`, '--lc-scale': column.lightConeStrip.scale } as CSSProperties}
                  >
                    {column.lightConeId && <img className={classes.lightConeImg} src={Assets.getLightConePortraitById(column.lightConeId)} alt='' />}
                    <span className={`${componentClasses.overlayLabel} ${classes.lightConeLabel}`}>{column.buildLabel}</span>
                  </span>
                </span>
              </span>
              <span className={classes.rank} title={column.teamRankTitle}>
                #{column.rank}
                {column.teamRankTitle && (
                  <span className={classes.teamMark} aria-hidden='true'>
                    <IconUsers size='0.62em' stroke={2.2} />
                  </span>
                )}
              </span>
              <span className={classes.role}>{column.roleLabel}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
