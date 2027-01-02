// Before everything else, and not a module, so that it is there if one of those is missing: then the
// page says so, in English, since the languages are files too. It isn't written into the page itself,
// whose policy lets no script stand there (U79).
addEventListener("error", (e) => {
  const status = document.getElementById("status");
  if (e.target instanceof HTMLScriptElement && status) status.textContent = "The simulator could not start: a file is missing. Reload the page to try again.";
}, true);
