const prefix = '/online/';

export function isInviteCode(code) {
  return /^[A-Za-z0-9_-]{24}$/.test(code);
}

export function invitePath(code) {
  return prefix + code;
}

export function inviteFromPath(path) {
  if (!path.startsWith(prefix)) return '';
  const code = path.slice(prefix.length);
  return isInviteCode(code) ? code : '';
}
