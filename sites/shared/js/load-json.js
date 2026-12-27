/**
 * Load a JSON file the page cannot work without, and say so on the page when it fails.
 *
 * :param url: The file's address.
 * :param statusId: The id of the element that tells the visitor.
 * :param message: What went wrong and what to do next, in the visitor's words.
 * :param usable: Tells whether the parsed file has what the page needs.
 * :return: The parsed JSON.
 * :raises Error: When the file did not load, after the message is shown.
 */
export async function loadJson(url, statusId, message, usable) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) {
      throw new Error(`${url.pathname} answered ${response.status}`);
    }
    const data = await response.json();
    if (!usable(data)) {
      throw new Error(`${url.pathname} does not have the expected contents`);
    }
    return data;
  } catch (error) {
    document.getElementById(statusId).textContent = message;
    document.getElementById("assistant-status").textContent = "The assistant needs that list too, so it is off until the page loads fully.";
    throw error;
  }
}
