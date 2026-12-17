import {
  Flex,
  Pagination,
  Title,
  useMantineTheme,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { Assets } from 'lib/rendering/assets'
import {
  type ChangelogContent,
  getChangelogContent,
} from 'lib/tabs/tabChangelog/changelogData'
import classes from 'lib/tabs/tabChangelog/ChangelogTab.module.css'
import { ColorizedLinkWithIcon } from 'lib/ui/ColorizedLink'
import React, {
  useMemo,
  useState,
} from 'react'

const PAGE_SIZE = 3

function ChangelogEntry(props: { contentUpdate: ChangelogContent }) {
  const contentUpdate = props.contentUpdate
  const headerText = contentUpdate.date !== '' ? `Update ${contentUpdate.date}` : contentUpdate.title

  return (
    <Flex direction='column'>
      <Title className={classes.title}>
        {headerText}
      </Title>
      <ul className={classes.list}>
        {contentUpdate.content.map((entry, i) => {
          if (entry.endsWith('.webp')) {
            return (
              <li key={i} className={classes.screenshot}>
                <img
                  src={Assets.getChangelog(`${contentUpdate.date}/${entry}`)}
                  loading='lazy'
                />
              </li>
            )
          }
          if (entry.startsWith('https')) {
            return (
              <li key={i}>
                <ColorizedLinkWithIcon text={entry} url={entry} />
              </li>
            )
          }
          return <li key={i}>{entry}</li>
        })}
      </ul>
    </Flex>
  )
}

export function ChangelogTab(): React.JSX.Element {
  const changelogContent = useMemo(() => getChangelogContent(), [])
  const [page, setPage] = useState(1)
  const { breakpoints } = useMantineTheme()
  const mobile = useMediaQuery(`(max-width: ${breakpoints.sm})`, undefined, { getInitialValueInEffect: false })

  const versionEntry = changelogContent[0]
  const entries = changelogContent.slice(1)
  const totalPages = Math.ceil(entries.length / PAGE_SIZE)
  const paginatedItems = entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const pagination = totalPages > 1 && (
    <Pagination
      total={totalPages}
      value={page}
      onChange={(next) => {
        if (mobile && next !== page) window.scrollTo(0, 0)
        setPage(next)
      }}
      siblings={mobile ? 0 : 1}
      size={mobile ? 'lg' : undefined}
      gap={mobile ? 3 : 8}
      className={classes.pagination}
    />
  )

  return (
    <Flex direction='column' className={classes.page}>
      <ChangelogEntry contentUpdate={versionEntry} />
      {pagination}
      {paginatedItems.map((item, index) => (
        <div key={item.date || index}>
          <ChangelogEntry contentUpdate={item} />
        </div>
      ))}
      {pagination}
    </Flex>
  )
}
