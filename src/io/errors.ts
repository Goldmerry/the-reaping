/** An import failure whose message is safe to show to the user as-is. */
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportError';
  }
}

export const MESSAGES = {
  notSetup: "This file isn't a setup.",
  notRecording: "This file isn't a recording.",
  newer: 'This file was made with a newer version of the simulator.',
  unreadable: "This file couldn't be read.",
  badCode: "That setup code isn't valid.",
  invalidSetup: "This setup isn't valid.",
  invalidRecording: 'This recording is damaged or incomplete.',
} as const;
