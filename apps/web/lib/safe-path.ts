/** A path on this site only ("/explainers/1"), never another site ("//evil.com", "/\\evil.com", "/\t/evil.com"). */
export function safeLocalPath(p: string | null | undefined, fallback = "/") {
  if (!p || !p.startsWith("/") || /[\\\u0000-\u001f\u007f]/.test(p))
    return fallback;
  try {
    const base = "http://local.invalid";
    const url = new URL(p, base);
    const out = url.pathname + url.search;
    if (url.origin !== base || out.startsWith("//")) return fallback;
    return out;
  } catch {
    return fallback;
  }
}

/** The sign-in page, returning to `path` afterwards. */
export const signInUrl = (path: string | null | undefined) => {
  const back = safeLocalPath(path, "");
  return back && back !== "/"
    ? `/signin?callbackUrl=${encodeURIComponent(back)}`
    : "/signin";
};
