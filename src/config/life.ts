/** What it takes to put them down. All of it is 1, and what hits them says how much of that it takes. */
export const LIFE = {
  /** How many cards it is shown as. */
  cards: 5,
  /** It comes back by itself: so long after the last time, and so much of it every second. */
  after: 8, heals: 0.045,
  /** After a blow, for how long nothing else counts. */
  spared: 0.5,
  /** Their eyes shut; they are back where they came in; and they open them. Seconds since they went down. */
  shut: 0.6, open: [2, 3.6],
  /** From here down the cards show that there is little left. */
  low: 0.36,
} as const;
