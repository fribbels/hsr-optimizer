import type {
  CellClickedEvent,
  IHeaderParams,
  IRowNode,
  NavigateToNextCellParams,
} from 'ag-grid-community'
import { TooltipModule } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'
import {
  useGridLocale,
  useGridLocaleRebuild,
} from 'lib/hooks/useGridLocale'
import { arrowKeyGridNavigation } from 'lib/interactions/arrowKeyGridNavigation'
import type { OptimizerDisplayDataStatSim } from 'lib/optimization/bufferPacker'
import { isFlatStat } from 'lib/optimization/engine/config/keys'
import {
  AbilityKind,
  AbilityMeta,
} from 'lib/optimization/rotation/turnAbilityConfig'
import { SortOption } from 'lib/optimization/sortOptions'
import { Gradient } from 'lib/rendering/gradient'
import { Renderer } from 'lib/rendering/renderer'
import { getGameMetadata } from 'lib/state/gameMetadata'
import { gridStore } from 'lib/stores/gridStore'
import { useOptimizerRequestStore } from 'lib/stores/optimizerForm/useOptimizerRequestStore'
import { useOptimizerDisplayStore } from 'lib/stores/optimizerUI/useOptimizerDisplayStore'
import classes from 'lib/tabs/tabOptimizer/optimizerForm/grid/OptimizerGrid.module.css'
import {
  DIGITS_5,
  getActionColumnHeader,
  getBasicColumnDefs,
  getCombatColumnDefs,
  getMemoBasicColumnDefs,
  getMemoCombatColumnDefs,
  type OptimizerGridColumnDef,
  optimizerGridDefaultColDef,
  optimizerGridOptions,
  optimizerRowSelection,
} from 'lib/tabs/tabOptimizer/optimizerForm/grid/optimizerGridColumns'
import { OptimizerTabController } from 'lib/tabs/tabOptimizer/optimizerTabController'
import { isRemembrance } from 'lib/tabs/tabOptimizer/sidebar/MemoViewSelect'
import { getUniqueAbilityName } from 'lib/utils/displayUtils'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react'
import { useTranslation } from 'react-i18next'

const defaultHiddenColumns = [
  SortOption.OHB,
]

const optimizerGridModules = [TooltipModule]

const GRID_DIMENSIONS = {
  WIDTH: 1302,
  HEIGHT: 600,
  MIN_HEIGHT: 300,
}

const GRID_PLACEHOLDER_STYLE = { width: GRID_DIMENSIONS.WIDTH, height: GRID_DIMENSIONS.HEIGHT } as const
const GRID_CONTAINER_STYLE = {
  width: GRID_DIMENSIONS.WIDTH,
  minHeight: GRID_DIMENSIONS.MIN_HEIGHT,
  height: GRID_DIMENSIONS.HEIGHT,
  resize: 'vertical' as const,
  overflow: 'hidden' as const,
  boxShadow: 'var(--shadow-card-flat)',
}

function UniqueAbilityHeader({ displayName }: Pick<IHeaderParams, 'displayName'>) {
  return displayName.split('\n').map((line, index) => <span key={index} className={classes.headerLine}>{line}</span>)
}

export function OptimizerGrid() {
  const { getLocaleText, paginationNumberFormatter } = useGridLocale('optimizerTab', 'Grid')
  const { t } = useTranslation('optimizerTab', { keyPrefix: 'Grid' })
  const { t: tGameData } = useTranslation('gameData')
  const { gridDestroyed } = useGridLocaleRebuild()
  const optimizerGrid = useRef<AgGridReact<OptimizerDisplayDataStatSim> | null>(null)
  const optimizerTabFocusCharacter = useOptimizerDisplayStore((s) => s.focusCharacterId)

  const context = useOptimizerDisplayStore((s) => s.context)

  useEffect(() => {
    gridStore.setOptimizerGrid(optimizerGrid)
  }, [optimizerGrid])

  const datasource = useMemo(() => {
    return OptimizerTabController.getDataSource()
  }, [])

  const statDisplay = useOptimizerRequestStore((s) => s.statDisplay)
  const memoDisplay = useOptimizerRequestStore((s) => s.memoDisplay)
  const showMemo = memoDisplay === 'memo' && isRemembrance(optimizerTabFocusCharacter)

  const columnDefs = useMemo(() => {
    let columnDefinitions: OptimizerGridColumnDef = statDisplay === 'combat'
      ? (showMemo ? getMemoCombatColumnDefs(t) : getCombatColumnDefs(t))
      : (showMemo ? getMemoBasicColumnDefs(t) : getBasicColumnDefs(t))

    if (optimizerTabFocusCharacter) {
      const scoringMetadata = getGameMetadata().characters[optimizerTabFocusCharacter].scoringMetadata
      const hiddenColumns = new Set([...(scoringMetadata.hiddenColumns ?? []), ...defaultHiddenColumns])
      const addedColumns = new Set(scoringMetadata.addedColumns ?? [])

      const hiddenFields = Array.from(hiddenColumns)
        .filter((column) => !addedColumns.has(column)).map((column) =>
          statDisplay === 'combat'
            ? (showMemo ? column.memoCombatGridColumn : column.combatGridColumn)
            : (showMemo ? column.memoBasicGridColumn : column.basicGridColumn)
        )

      columnDefinitions = columnDefinitions.filter((column) => !hiddenFields.includes(column.field))
    }

    if (context) {
      // Insert dynamic ability columns before COMBO (last column)
      const comboColumn = columnDefinitions.pop()
      const uniqueAbilityName = getUniqueAbilityName(tGameData, context.characterId)

      for (const action of context.defaultActions) {
        if (!AbilityMeta[action.actionType] || action.actionType === AbilityKind.NULL) continue

        const { buffStat } = action
        const isPercentBuff = buffStat != null && !isFlatStat(buffStat)
        const headerName = getActionColumnHeader(action, t, uniqueAbilityName)
        const hasNamedDamageHeader = action.actionType === AbilityKind.UNIQUE && buffStat == null && uniqueAbilityName != null

        columnDefinitions.push({
          field: action.actionName as any,
          headerName,
          ...(hasNamedDamageHeader && {
            headerClass: classes.uniqueAbilityHeader,
            headerComponentParams: { innerHeaderComponent: UniqueAbilityHeader },
            headerTooltip: headerName.replaceAll('\n', ' '),
          }),
          valueFormatter: isPercentBuff ? Renderer.x100Tenths : Renderer.floor,
          cellStyle: Gradient.getOptimizerColumnGradient,
          minWidth: DIGITS_5,
          flex: 12,
        })
      }

      if (comboColumn) {
        columnDefinitions.push(comboColumn)
      }
    }

    return columnDefinitions
  }, [optimizerTabFocusCharacter, statDisplay, memoDisplay, context, t, tGameData])

  const navigateToNextCell = useCallback((params: NavigateToNextCellParams) => {
    return arrowKeyGridNavigation(
      params,
      optimizerGrid,
      (selectedNode: IRowNode<OptimizerDisplayDataStatSim>) => OptimizerTabController.cellClicked(selectedNode),
    )
  }, [])

  const onCellClicked = useCallback((event: CellClickedEvent<OptimizerDisplayDataStatSim>) => {
    return OptimizerTabController.cellClicked(event.node)
  }, [])

  return (
    <>
      {gridDestroyed && <div style={GRID_PLACEHOLDER_STYLE} />}
      {!gridDestroyed && (
        <div
          id='optimizerGridContainer'
          className='ag-theme-balham-dark'
          style={GRID_CONTAINER_STYLE}
        >
          <AgGridReact
            animateRows={false}
            modules={optimizerGridModules}
            columnDefs={columnDefs}
            defaultColDef={optimizerGridDefaultColDef}
            gridOptions={optimizerGridOptions}
            datasource={datasource}
            headerHeight={36}
            onCellClicked={onCellClicked}
            ref={optimizerGrid}
            paginationNumberFormatter={paginationNumberFormatter}
            getLocaleText={getLocaleText}
            navigateToNextCell={navigateToNextCell}
            rowSelection={optimizerRowSelection}
          />
        </div>
      )}
    </>
  )
}
