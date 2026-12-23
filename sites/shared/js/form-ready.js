// Submit buttons start disabled in the HTML. A form sent before the page's code runs would
// go to the server the ordinary way, with the names and numbers typed in it.

/**
 * Enable the submit buttons, once the page handles its forms itself.
 */
export function openForms() {
  for (const button of document.querySelectorAll("button[data-wait]")) {
    button.disabled = false;
  }
}
