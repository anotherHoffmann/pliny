import i18n from 'i18next';
import {initReactI18next} from "react-i18next"


// TODO [17/08/2026]: load from json
const resources = {
  en: {
    translations: {

    }
  },
  de: {
    translations: {

    }
  }
}

i18n.use(
  initReactI18next
)
.init({
  resources,
  // TODO [17/08/2026]:
  lng: "en",
  interpolation: {
    escapeValue: false // react already safes from xss
  }
})

export default i18n;