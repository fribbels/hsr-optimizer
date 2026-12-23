import {
  Flex,
  UnstyledButton,
} from '@mantine/core'
import {
  type ElementName,
  ElementToDamage,
  type PathName,
  PathNames,
} from 'lib/constants/constants'
import { Assets } from 'lib/rendering/assets'
import classes from 'lib/ui/selectors/CardSelectModalComponents.module.css'
import type { ReactElement } from 'react'

type PathTag = { key: PathName, display: ReactElement }
let cachedPathTags: PathTag[] | null = null
export function generatePathTags(): PathTag[] {
  if (cachedPathTags) return cachedPathTags
  cachedPathTags = Object.keys(PathNames).map((x) => ({
    key: x as PathName,
    display: <img className={classes.pathImage} src={Assets.getPath(x)} />,
  }))
  return cachedPathTags
}

export function generateRarityTags() {
  return [5, 4, 3].map((x) => ({
    key: x,
    display: (
      <Flex flex={1} justify='center' align='center' className={classes.rarityContainer}>
        {Array.from({ length: x }, (_, i) => <img key={i} className={classes.starImage} src={Assets.getStar()} />)}
      </Flex>
    ),
  }))
}

type ElementTag = { key: ElementName, display: ReactElement }
let cachedElementTags: ElementTag[] | null = null
export function generateElementTags(): ElementTag[] {
  if (cachedElementTags) return cachedElementTags
  cachedElementTags = Object.keys(ElementToDamage).map((x) => ({
    key: x as ElementName,
    display: <img className={classes.elementImage} src={Assets.getElement(x)} />,
  }))
  return cachedElementTags
}

export function SegmentedFilterRow<T extends string | number | boolean>({
  tags,
  currentFilter,
  setCurrentFilters,
  flexBasis,
  noHeight,
}: {
  tags: { key: T, display: ReactElement, flexBasis?: string }[],
  currentFilter: NoInfer<T>[],
  setCurrentFilters(filters: NoInfer<T>[]): void,
  flexBasis?: string,
  noHeight?: boolean,
}) {
  const handleChange = (tag: T, checked: boolean) => {
    const nextSelectedTags = checked
      ? [...currentFilter, tag]
      : currentFilter.filter((t) => t !== tag)

    setCurrentFilters(nextSelectedTags)
  }

  return (
    <Flex
      className={classes.filterRow}
      data-fixed-height={noHeight ? undefined : true}
      style={{
        flexWrap: 'wrap',
        flexGrow: 1,
        backgroundColor: 'var(--layer-2)',
        boxShadow: '0px 0px 0px 1px var(--border-default) inset',
        borderRadius: 6,
        overflow: 'hidden',
      }}
    >
      {tags.map((tag) => (
        <UnstyledButton
          key={tag.key.toString()}
          onClick={() => handleChange(tag.key, !currentFilter.includes(tag.key))}
          style={{
            flex: 1,
            flexBasis: tag.flexBasis ?? flexBasis,
            boxShadow: '1px 1px 1px 0px var(--border-default)',
            backgroundColor: currentFilter.includes(tag.key) ? 'var(--primary-default)' : 'transparent',
          }}
        >
          <Flex align='center' justify='space-around' className={classes.segmentedFilterInner}>
            {tag.display}
          </Flex>
        </UnstyledButton>
      ))}
    </Flex>
  )
}
