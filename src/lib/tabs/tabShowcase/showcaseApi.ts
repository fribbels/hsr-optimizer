import i18next from 'i18next'
import {
  CharacterConverter,
  type UnconvertedCharacter,
} from 'lib/importer/characterConverter'
import { Message } from 'lib/interactions/message'
import { SaveState } from 'lib/state/saveState'
import { BASE_PATH } from 'lib/tabs/navigation/constants'
import { parseHash } from 'lib/tabs/navigation/parseHash'
import { setHashParams } from 'lib/tabs/navigation/utils'
import {
  type APIResponse,
  processEnkaData,
  processMihomoData,
} from 'lib/tabs/tabShowcase/dataProcessors'
import { ShowcaseScreen } from 'lib/tabs/tabShowcase/showcaseTabTypes'
import { useShowcaseTabStore } from 'lib/tabs/tabShowcase/useShowcaseTabStore'

const API_ENDPOINT = 'https://9di5b7zvtb.execute-api.us-west-2.amazonaws.com/prod'

const THROTTLE_SECONDS = 10

export type ShowcaseTabForm = {
  scorerId: string | null,
}

export function submitForm(form: ShowcaseTabForm, options?: { skipCooldown?: boolean }) {
  if (!form.scorerId) return
  const t = i18next.getFixedT(null, 'relicScorerTab', 'Messages')
  const {
    latestRefreshDate,
    setLatestRefreshDate,
    startFetch,
    setFetchResult,
    handleFetchFailure,
    setScorerId,
  } = useShowcaseTabStore.getState()

  const id = form.scorerId.trim()
  const useFixture = import.meta.env.DEV && parseHash().params.get('fixture') === '1'

  if (id.length !== 9) {
    handleFetchFailure()
    Message.error(t(($) => $.InvalidIdWarning) /* Invalid ID */)
    return
  }

  if (!useFixture && latestRefreshDate) {
    Message.warning(t(($) => $.ThrottleWarning, /* Please wait {{seconds}} seconds before retrying */ {
      seconds: Math.max(1, Math.ceil(THROTTLE_SECONDS - (new Date().getTime() - latestRefreshDate.getTime()) / 1000)),
    }))
    handleFetchFailure()
    return
  }

  setScorerId(id)
  SaveState.delayedSave()

  startFetch()
  if (!useFixture && !options?.skipCooldown) {
    setLatestRefreshDate(new Date())
    setTimeout(() => {
      setLatestRefreshDate(null)
    }, THROTTLE_SECONDS * 1000)
  }

  setHashParams([['id', id]])

  const profileUrl = useFixture
    ? `${BASE_PATH}/plans/scratch/showcase-profile-${encodeURIComponent(id)}.json`
    : `${API_ENDPOINT}/profile/${id}`

  void fetch(profileUrl, { method: 'GET' })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP Error! Status: ${response.status}`)
      return response.json() as Promise<APIResponse>
    })
    .then((data) => {
      let characters: UnconvertedCharacter[]
      // backup
      if (data.source === 'mihomo') {
        characters = processMihomoData(data)
        // enka
      } else if (data.source === 'enka') {
        characters = processEnkaData(data)
      } else {
        handleFetchFailure()
        Message.error(t(($) => $.IdLoadError) /* Error loading ID */)
        return
      }

      // Remove duplicate characters (the same character can be placed in both one of the first 3 slots and one of the latter 5)
      const converted = characters
        .map((x) => CharacterConverter.convert(x))
        .filter((
          value,
          index,
          self,
        ) => self.map((x) => x.id).indexOf(value.id) === index)
      converted.forEach((x, index) => x.index = index)

      // Set data immediately — ShowcaseLoaded mounts hidden behind the loading spinner
      const wasOnLoadingScreen = useShowcaseTabStore.getState().screen === ShowcaseScreen.Loading
      setFetchResult(converted)

      if (wasOnLoadingScreen) {
        // First load — delay lets hidden components pre-render, images cache, and L2D animations initialize
        setTimeout(() => {
          useShowcaseTabStore.getState().setScreen(ShowcaseScreen.Loaded)
          Message.success(t(($) => $.SuccessMsg) /* Successfully loaded profile */)
        }, 1500)
      } else {
        // Re-fetch from Loaded — instant, no delay needed
        useShowcaseTabStore.getState().setScreen(ShowcaseScreen.Loaded)
        Message.success(t(($) => $.SuccessMsg) /* Successfully loaded profile */)
      }
    })
    .catch((error) => {
      setTimeout(() => {
        Message.warning(t(($) => $.LookupError) /* Error during lookup, please try again in a bit */)
        console.error('Fetch error:', error)
        handleFetchFailure()
      }, 1000 * 5)
    })
}
