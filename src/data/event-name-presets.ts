export const TICKET_NAME_PRESETS = {
  "early-bird": "Early Bird Ticket",
  "gen-ad": "Gen Ad Ticket",
  vip: "VIP Ticket",
} as const;

export const TABLE_NAME_PRESETS: readonly string[] = Array.from(
  { length: 3 },
  (_, index) => `Table ${index + 1}`,
);
