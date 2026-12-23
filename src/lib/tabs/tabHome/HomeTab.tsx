import {
  Button,
  TextInput,
} from '@mantine/core'
import {
  IconBrandDiscord,
  IconBrandGithub,
  IconHistory,
  IconLayoutKanban,
  IconSearch,
} from '@tabler/icons-react'
import { DISCORD_INVITE_URL } from 'lib/constants/constantsUi'
import { Message } from 'lib/interactions/message'
import { Assets } from 'lib/rendering/assets'
import {
  AppPages,
  BASE_PATH,
  PageToHash,
} from 'lib/tabs/navigation/constants'
import { navigateTo } from 'lib/tabs/navigation/utils'
import classes from 'lib/tabs/tabHome/HomeTab.module.css'
import { useShowcaseTabStore } from 'lib/tabs/tabShowcase/useShowcaseTabStore'
import { validateUuid } from 'lib/utils/miscUtils'
import {
  type SubmitEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

const EMPTY_FEATURES: string[] = []

// width and height are each feature screenshot's pixel size, so the lazy image reserves its space before it loads.
const HOME_FEATURES = [
  { feature: 'Showcase', background: 'blackswan', image: 'showcase', width: 1095, height: 874 },
  { feature: 'Optimizer', background: 'nous', image: 'optimizer', width: 1295, height: 1019 },
  { feature: 'Warp', background: 'ruanmeibloom', image: 'warp', width: 922, height: 927 },
  { feature: 'DamageCalculator', background: 'sparkle', image: 'damage', width: 1099, height: 1147 },
  { feature: 'Benchmarks', background: 'silverwolf', image: 'benchmark', width: 1139, height: 1164 },
  { feature: 'RarityAnalysis', background: 'ciphergem', image: 'rarity', width: 1093, height: 938 },
] as const

type HomeFeature = typeof HOME_FEATURES[number]

export function HomeTab() {
  return (
    <div className={classes.root}>
      <div className={classes.container}>
        <HeroSection />
        {HOME_FEATURES.map((entry) => <FeatureCard key={entry.feature} {...entry} />)}
        <CommunitySection />
      </div>
    </div>
  )
}

function HeroSection() {
  const { t } = useTranslation('hometab')

  return (
    <section className={classes.hero}>
      <div className={classes.heroBackgroundContainer}>
        <img
          src={Assets.getHomeBackground('evernight')}
          alt=''
          className={classes.heroBackground}
        />
        <div className={classes.heroOverlay} />
      </div>

      <div className={classes.heroContent}>
        <div className={classes.heroHeading}>
          <p className={classes.heroWelcome}>{t(($) => $.Hero.Welcome)}</p>
          <h1 className={classes.heroTitle}>{t(($) => $.Hero.Title)}</h1>
        </div>

        <ShowcaseUidSearch />
      </div>
    </section>
  )
}

function ShowcaseUidSearch() {
  const { t } = useTranslation('hometab')
  const inputRef = useRef<HTMLInputElement>(null)
  const scorerId = useShowcaseTabStore((s) => s.savedSession.scorerId)

  function handleSearchSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const uuid = inputRef.current?.value
    if (!uuid) return

    const validated = validateUuid(uuid)
    if (!validated) {
      return Message.warning(t(($) => $.SearchBar.Message))
    }

    navigateTo(AppPages.SHOWCASE, new URLSearchParams({ id: validated }))
  }

  return (
    <form className={classes.searchBarContainer} onSubmit={handleSearchSubmit}>
      <div className={classes.searchBarHeader}>
        <label className={classes.searchBarLabel} htmlFor='home-showcase-uid'>
          <span className={classes.fullLabel}>{t(($) => $.SearchBar.Label)}</span>
          <span className={classes.compactLabel}>{t(($) => $.SearchBar.CompactLabel)}</span>
        </label>
        <span className={classes.searchBarApi}>
          <a href='https://enka.network/?hsr' target='_blank' rel='noreferrer'>
            {t(($) => $.SearchBar.Api)}
          </a>
        </span>
      </div>
      <div className={classes.searchBarInputRow}>
        <Button type='submit' size='md' className={classes.uidSubmit} aria-label={t(($) => $.SearchBar.Search)}>
          <IconSearch size={20} />
        </Button>
        <TextInput
          id='home-showcase-uid'
          ref={inputRef}
          inputMode='numeric'
          enterKeyHint='search'
          placeholder={t(($) => $.SearchBar.Placeholder)}
          size='md'
          className={classes.uidField}
          defaultValue={scorerId ?? ''}
        />
      </div>
    </form>
  )
}

interface FadeSectionProps {
  children: React.ReactNode
  className?: string
}

function FadeSection({ children, className = '' }: FadeSectionProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0, rootMargin: '100px' },
    )

    if (ref.current) {
      observer.observe(ref.current)
    }

    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`${classes.fadeSection} ${isVisible ? classes.visible : ''} ${className}`}
    >
      {children}
    </div>
  )
}

function FeatureCard({ feature, background, image, width, height }: HomeFeature) {
  const { t } = useTranslation('hometab', { keyPrefix: `FeatureCard.${feature}` })
  const translatedFeatures = t(($) => $.Features, {
    returnObjects: true,
  })
  const features = Array.isArray(translatedFeatures)
    ? translatedFeatures
    : EMPTY_FEATURES

  return (
    <section className={classes.featureSection}>
      <div className={classes.featureCard}>
        <div className={classes.featureArt} style={{ backgroundImage: `url(${Assets.getHomeBackground(background)})` }} />
        <h2 className={classes.sectionTitle}>{t(($) => $.Title)}</h2>
        <p className={classes.sectionDescription}>{t(($) => $.Description)}</p>
        <FeatureList features={features} />
        <img src={Assets.getHomeFeature(image)} alt='' width={width} height={height} loading='lazy' className={classes.sectionImage} />
      </div>
    </section>
  )
}

function FeatureList({ features }: { features: string[] }) {
  return (
    <ul className={classes.featureBulletDividers}>
      {features.map((text) => (
        <li key={text} className={classes.featureBulletDividerItem}>
          <span aria-hidden='true' className={classes.bullet}>•</span>
          <span>{text}</span>
        </li>
      ))}
    </ul>
  )
}

function CommunitySection() {
  const { t } = useTranslation('hometab', { keyPrefix: 'CommunityCard' })
  return (
    <section className={classes.communitySection}>
      <FadeSection>
        <div className={classes.communityGrid}>
          <CommunityCard
            icon={<IconBrandDiscord size={28} />}
            title={t(($) => $.Discord.Title)}
            description={t(($) => $.Discord.Description)}
            href={DISCORD_INVITE_URL}
            iconColor='#ffffff'
            iconBg='#5865F2'
          />
          <CommunityCard
            icon={<IconBrandGithub size={28} />}
            title={t(($) => $.Github.Title)}
            description={t(($) => $.Github.Description)}
            href='https://github.com/fribbels/hsr-optimizer'
            iconColor='#ffffff'
            iconBg='#24292f'
          />
          <CommunityCard
            icon={<IconLayoutKanban size={28} />}
            title={t(($) => $.Roadmap.Title)}
            description={t(($) => $.Roadmap.Description)}
            href='https://github.com/users/fribbels/projects/2'
            iconColor='#ffffff'
            iconBg='#2d8a85'
          />
          <CommunityCard
            icon={<IconHistory size={28} />}
            title={t(($) => $.Changelog.Title)}
            description={t(($) => $.Changelog.Description)}
            href={BASE_PATH + PageToHash[AppPages.CHANGELOG]}
            iconColor='#ffffff'
            iconBg='#b8863b'
            external={false}
            appPage={AppPages.CHANGELOG}
          />
        </div>
      </FadeSection>

      <FadeSection>
        <ContributorsSection />
      </FadeSection>
    </section>
  )
}

function ContributorsSection() {
  const { t } = useTranslation('hometab')

  return (
    <div className={classes.contributorsSection}>
      <div className={classes.contributorsHeader}>
        <h3 className={classes.contributorsTitle}>{t(($) => $.Contributors.Title)}</h3>
        <p className={classes.contributorsSubtitle}>{t(($) => $.CommunityCollapse)}</p>
      </div>
      <a href='https://github.com/fribbels/hsr-optimizer/graphs/contributors' target='_blank' rel='noreferrer' className={classes.contributorsLink}>
        <img
          src='https://contrib.rocks/image?repo=fribbels/hsr-optimizer&columns=10&anon=1'
          alt={t(($) => $.Contributors.Title)}
          className={classes.contributorsImage}
          loading='lazy'
        />
      </a>
    </div>
  )
}

interface CommunityCardProps {
  icon: React.ReactNode
  title: string
  description: string
  href: string
  iconColor?: string
  iconBg?: string
  external?: boolean
  appPage?: AppPages
}

function CommunityCard({ icon, title, description, href, iconColor, iconBg, external = true, appPage }: CommunityCardProps) {
  const iconStyle = {
    '--icon-color': iconColor,
    '--icon-bg': iconBg,
  } as React.CSSProperties

  return (
    <a
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noreferrer' : undefined}
      className={classes.communityCard}
      onClick={!external && appPage != null
        ? (e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey) return
          e.preventDefault()
          navigateTo(appPage)
        }
        : undefined}
    >
      <div className={classes.communityCardHeader}>
        <div className={classes.communityCardIcon} style={iconStyle}>{icon}</div>
        <h4 className={classes.communityCardTitle}>{title}</h4>
      </div>
      <p className={classes.communityCardDescription}>{description}</p>
    </a>
  )
}
