/**
 * Compares two semantic version strings (e.g. "v1.3.1" vs "v1.2.0").
 * Returns true strictly when candidate is newer than current.
 */
export function isNewerVersion(candidate: string, current: string): boolean {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split(/[-+]/)[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);

  const [cMaj = 0, cMin = 0, cPat = 0] = parse(candidate);
  const [curMaj = 0, curMin = 0, curPat = 0] = parse(current);

  if (cMaj !== curMaj) return cMaj > curMaj;
  if (cMin !== curMin) return cMin > curMin;
  return cPat > curPat;
}
