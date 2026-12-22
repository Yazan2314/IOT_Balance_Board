/** Say something aloud. A browser allows sound only after a click on the page: that is why there is a Begin button. */
export function speak(words: string) {
  if (!window.speechSynthesis) return;
  const say = new SpeechSynthesisUtterance(words);
  say.lang = "en-US";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(say);
}
export const beQuiet = () => window.speechSynthesis?.cancel();
