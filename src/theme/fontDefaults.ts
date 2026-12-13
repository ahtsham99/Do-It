/** Kept apart from fonts.ts so the store can use these without loading font files. */
export interface FontChoice {
  display: string;
  text: string;
  logo: string;
}

/**
 * The app's standard fonts: the Modern style (Inter for the logo, headings and
 * text). New installs start on it and "Back to the original fonts" returns to it.
 */
export const DEFAULT_FONTS: FontChoice = { logo: 'inter', display: 'inter', text: 'inter' };

/** What every install used before Modern became the standard (schema < 10). Also the Classic style. */
export const OLD_DEFAULT_FONTS: FontChoice = { logo: 'newsreader', display: 'instrument', text: 'system' };
