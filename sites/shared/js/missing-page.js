// Writes the address nobody could find on a site's 404 page.
document.getElementById("missing-path").textContent = decodeURI(new URL(document.URL).pathname);
