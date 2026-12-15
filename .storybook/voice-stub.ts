// runtime/voice.ts for Storybook: the overlay's import chain reaches the voice-over, which speaks through a Voice. A story
// has no voice (and the real one needs node:crypto, node:fs and child processes), so speaking is never reached.
export function speak(): never {
  throw new Error("no voice in Storybook");
}
