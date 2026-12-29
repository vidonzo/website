import { site } from './site';

/**
 * Search engines truncate a <title> somewhere around 60–70 characters, and Bing
 * Webmaster flags anything over 70 as "too long". The brand suffix is the first
 * thing worth dropping: the headline carries the keyword, the brand does not.
 */
export const TITLE_MAX = 65;

/** Counts characters the way a reader sees them, not UTF-16 code units. */
export const charLength = (text: string) => [...text].length;

/** `Headline | Vidonzo` when it fits within {@link TITLE_MAX}, otherwise just the headline. */
export function withBrand(headline: string): string {
  const branded = `${headline} | ${site.name}`;
  return charLength(branded) <= TITLE_MAX ? branded : headline;
}
