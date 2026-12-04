const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{1,22}[a-z0-9]$/;
const MAX_USERNAME_LENGTH = 24;
const MAX_USERNAME_CANDIDATES = 100;

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username);
}

export function getUsernameCandidates(preferredUsername: string): string[] {
  const cleanedUsername = normalizeUsername(preferredUsername)
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, MAX_USERNAME_LENGTH);
  const baseUsername = isValidUsername(cleanedUsername) ? cleanedUsername : 'siswa';
  const candidates = [baseUsername];

  for (let suffixNumber = 2; suffixNumber <= MAX_USERNAME_CANDIDATES; suffixNumber += 1) {
    const suffix = `-${suffixNumber}`;
    const prefix = baseUsername
      .slice(0, MAX_USERNAME_LENGTH - suffix.length)
      .replace(/[._-]+$/g, '');
    const candidate = `${prefix || 's'}${suffix}`;
    if (isValidUsername(candidate)) {
      candidates.push(candidate);
    }
  }

  return candidates;
}
