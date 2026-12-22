/**
 * Hands a text to the phone's share sheet, or copies it where there is none.
 * Says whether it was copied, because only that needs a message on the page.
 */
export async function shareText(text: string): Promise<boolean> {
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return false;
    }
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Closing the share sheet is not an error.
    return false;
  }
}
