/**
 * Load a JSON file the page cannot work without, and say so on the page when it fails.
 *
 * :param url: The file's address.
 * :param statusId: The id of the element that tells the visitor.
 * :param message: What went wrong and what to do next, in the visitor's words.
 * :return: The parsed JSON.
 * :raises Error: When the file did not load, after the message is shown.
 */
export async function loadJson(url, statusId, message) {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`${url.pathname} answered ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    document.getElementById(statusId).textContent = message;
    document.getElementById("assistant-status").textContent = "The assistant needs that list too, so it is off until the page loads fully.";
    throw error;
  }
}
