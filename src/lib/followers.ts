/** Shown until Instagram has answered for the first time. */
export const STARTING_FOLLOWERS = 16400;

/** 16,412 as "16.4K". Rounded down, like Instagram does, so the store never claims more than there are. */
export function formatFollowers(n: number) {
  const count = Math.max(0, Math.floor(n));
  if (count < 1000) return String(count);
  const [size, unit] = count < 1_000_000 ? [1000, "K"] : [1_000_000, "M"];
  return `${Math.floor(count / (size / 10)) / 10}${unit}`;
}

/** The account a profile address belongs to, in lower case. Empty for any other address. */
export function instagramHandle(url: string) {
  if (!URL.canParse(url)) return "";
  const { hostname, pathname } = new URL(url);
  if (!/^(www\.)?instagram\.com$/.test(hostname)) return "";
  const name = pathname.split("/")[1]?.toLowerCase() ?? "";
  return /^[a-z0-9._]{1,30}$/.test(name) ? name : "";
}
