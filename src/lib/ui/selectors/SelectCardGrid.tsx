import classes from 'lib/ui/selectors/SelectCardGrid.module.css'
import {
  type MouseEvent,
  useMemo,
} from 'react'

const rarityClass: Record<number, string> = {
  5: classes.rarity5Card,
  4: classes.rarity4Card,
  3: classes.rarity3Card,
}

enum CardKind {
  SIGNATURE = 'SIGNATURE',
  STANDARD = 'STANDARD',
  DEPRECATED = 'DEPRECATED',
}

// The signature card floats to the top and deprecated cards sink below all live cards.
const CARD_KIND_ORDER: Record<CardKind, number> = {
  [CardKind.SIGNATURE]: 0,
  [CardKind.STANDARD]: 1,
  [CardKind.DEPRECATED]: 2,
}

type CardOption = { id: string, rarity: number, deprecated?: boolean }

function cardKind(option: CardOption, signatureId: string | undefined): CardKind {
  if (option.id === signatureId && option.rarity === 5) return CardKind.SIGNATURE
  if (option.deprecated) return CardKind.DEPRECATED
  return CardKind.STANDARD
}

function cardModifierClass(option: CardOption, signatureId: string | undefined): string {
  switch (cardKind(option, signatureId)) {
    case CardKind.SIGNATURE:
      return classes.signatureCard
    case CardKind.DEPRECATED:
      return classes.deprecatedCard
    case CardKind.STANDARD:
      return rarityClass[option.rarity] ?? ''
  }
}

export function SelectCardGrid<TId extends string>({
  options,
  onSelect,
  getImageSrc,
  cardImageHeight,
  imageWidth,
  imageYOffset,
  textRows = 1,
  excludedIds,
  signatureId,
}: {
  options: Array<{ id: TId, label: string, rarity: number, deprecated?: boolean }>,
  onSelect: (id: TId) => void,
  getImageSrc: (id: TId) => string,
  cardImageHeight: string,
  imageWidth?: string,
  imageYOffset?: string,
  textRows?: 1 | 2,
  excludedIds?: Set<TId>,
  signatureId?: TId,
}) {
  // Sorted by card kind, then by higher rarity first within a kind.
  const sortedOptions = useMemo(() => {
    const order = (option: CardOption) => CARD_KIND_ORDER[cardKind(option, signatureId)]
    return [...options].sort((a, b) => order(a) - order(b) || b.rarity - a.rarity)
  }, [options, signatureId])

  // Stable base classNames — only recomputed when sort order changes, not on every toggle
  const baseClassNames = useMemo(
    () => sortedOptions.map((o) => `${classes.card} ${cardModifierClass(o, signatureId)}`),
    [sortedOptions, signatureId],
  )

  const textOverlayStyle = useMemo(() => ({ height: 18 * textRows }), [textRows])
  const textInnerStyle = useMemo(() => ({
    WebkitLineClamp: textRows,
    maxHeight: 18 * textRows,
    wordBreak: textRows > 1 ? 'break-word' as const : undefined,
  }), [textRows])

  // Event delegation: single handler on the grid, read data-id from clicked card
  const handleGridMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')
    if (card?.dataset.id) {
      onSelect(card.dataset.id as TId)
    }
  }

  return (
    <div
      className={classes.cardGrid}
      style={{
        '--card-image-height': cardImageHeight,
        '--card-image-width': imageWidth ?? '150px',
        '--card-image-y-offset': imageYOffset ?? '10%',
      } as React.CSSProperties}
      onMouseDown={handleGridMouseDown}
    >
      {sortedOptions.map((option, i) => (
        <div
          key={option.id}
          className={`${baseClassNames[i]} ${excludedIds?.has(option.id) ? classes.cardExcluded : ''}`}
          data-id={option.id}
        >
          <img
            className={classes.cardImage}
            src={getImageSrc(option.id)}
            alt={option.label}
            loading='lazy'
          />
          <div className={classes.textOverlay} style={textOverlayStyle}>
            <div className={classes.textInner} style={textInnerStyle}>
              {option.label}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
