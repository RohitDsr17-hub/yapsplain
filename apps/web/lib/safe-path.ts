/** A path on this site only ("/explainers/1"), never another site ("//evil.com", "/\\evil.com"). */
export function safeLocalPath(p: string | null | undefined, fallback = "/") {
  if (!p || !p.startsWith("/") || p.startsWith("//") || p.startsWith("/\\"))
    return fallback;
  return p;
}

/** The sign-in page, returning to `path` afterwards. */
export const signInUrl = (path: string | null | undefined) => {
  const back = safeLocalPath(path, "");
  return back && back !== "/"
    ? `/signin?callbackUrl=${encodeURIComponent(back)}`
    : "/signin";
};
