// The downloadable copy uses a single file. Test clean paths on any HTTP server.
module.exports = (home, path, lang) => {
  const url = new URL(home);
  const page = new URL(path, "https://babel.tokens4humanity.com/");
  if (url.protocol === "file:") url.searchParams.set("page", page.pathname);
  else url.pathname = page.pathname;
  if (lang) url.searchParams.set("lang", lang);
  for (const [key, value] of page.searchParams)
    url.searchParams.set(key, value);
  return url.href;
};
