import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { accountTranslations } from '@/features/auth/translations'
import { messageResources } from '@/features/messages/translations'
import { translations } from './translations'

export const languages = [
  { id: 'uz', label: 'O‘zbekcha' },
  { id: 'en', label: 'English' },
  { id: 'ru', label: 'Русский' },
] as const

const savedLanguage = localStorage.getItem('mini-telegram:language')
const lang = languages.find((language) => language.id === savedLanguage)?.id ?? 'uz'

i18n.use(initReactI18next).init({
  resources: {
    uz: { translation: { ...translations.uz, ...accountTranslations.uz, ...messageResources.uz } },
    en: { translation: { ...translations.en, ...accountTranslations.en, ...messageResources.en } },
    ru: { translation: { ...translations.ru, ...accountTranslations.ru, ...messageResources.ru } },
  },
  lng: lang,
  fallbackLng: 'uz',
  interpolation: { escapeValue: false },
  initAsync: false,
})

function updateLanguage(language: string) {
  document.documentElement.lang = language
  localStorage.setItem('mini-telegram:language', language)
}

updateLanguage(lang)
i18n.on('languageChanged', updateLanguage)
export default i18n
