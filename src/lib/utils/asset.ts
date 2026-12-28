/** Full address of a file of this site. The published site lives under /fantasymaps. */
export const asset = (path: string) =>
  path.startsWith("/")
    ? (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + path
    : path;
