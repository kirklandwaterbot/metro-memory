import { i18n, resolveI18nLocaleCode } from '@/lib/i18n'
import { GLOBAL_ACHIEVEMENT_SLUGS } from '@/lib/globalAchievements'
import { formatLocalizedCityName } from '@/lib/cityNameDisplay'

type AchievementDisplayInput = {
  slug: string
  cityName: string
  title: string
  description: string
  secretDescription?: string
}

type AchievementDisplayOutput = {
  cityName: string
  title: string
  description: string
  secretDescription?: string
}

const globalAwards = new Set(GLOBAL_ACHIEVEMENT_SLUGS)

export const formatAchievementDisplayMeta = (
  meta: AchievementDisplayInput,
  language?: string,
): AchievementDisplayOutput => {
  const locale = resolveI18nLocaleCode(language)
  const cityName = globalAwards.has(meta.slug) && ['Main', 'Secret & Fun'].includes(meta.cityName)
    ? i18n.t(meta.cityName === 'Main' ? 'achievementCategoryMain' : 'achievementCategorySecretFun', {}, locale)
    : formatLocalizedCityName(meta.cityName, meta.slug, language)
  const original = {
    cityName,
    title: meta.title,
    description: meta.description,
    secretDescription: meta.secretDescription,
  }
  if (locale === 'en') return original

  const key = meta.slug === 'metro-memory-master'
    ? 'awardMaster'
    : 'award' + meta.slug.replace(/(^|-)(\w)/g, (_, _separator, letter) => letter.toUpperCase())
  const title = i18n.t(key + 'Title', {}, locale)
  const description = i18n.t(key + 'Description', {}, locale)
  if (title && description) {
    // Locked secrets must also stay out of the search index.
    return meta.secretDescription
      ? { cityName, title, description: '???', secretDescription: description }
      : { cityName, title, description, secretDescription: undefined }
  }
  if (globalAwards.has(meta.slug)) return original
  return {
    cityName,
    title: i18n.t('awardMapTitle', { map: cityName }, locale),
    description: i18n.t('awardMapDescription', {}, locale),
    secretDescription: undefined,
  }
}
