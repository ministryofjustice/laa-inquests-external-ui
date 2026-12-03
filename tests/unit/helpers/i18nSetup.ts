import { initializeI18nextSync } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

// Presenters and middleware call t() at render time, so every spec needs the
// real en.json loaded.
initializeI18nextSync();
