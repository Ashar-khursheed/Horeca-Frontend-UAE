/** App / Expo Go deep links used as `?redirect=` after Google sign-in. */
export function isAppAuthRedirect(redirect: string | null | undefined) {
  return !!redirect && /^(horecastore|exp):\/\//i.test(redirect);
}

/** Bounce the session back into the native app (Expo Go or standalone). */
export function goToAppAuthRedirect(
  redirect: string,
  payload: { token: string; user: unknown },
) {
  const join = redirect.includes("?") ? "&" : "?";
  const token = encodeURIComponent(payload.token);
  const user = encodeURIComponent(JSON.stringify(payload.user ?? {}));
  window.location.href = `${redirect}${join}token=${token}&user=${user}`;
}
