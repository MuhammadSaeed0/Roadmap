import { registerTranslations } from './i18n.service';
import { designAr } from './design.ar';
import { designEn } from './design.en';

// Imported for its effect by the site design page and the concept visuals: their strings load with them.
registerTranslations(designEn, designAr);
