// Everything here is invented: Alder Lane Foods sells to a distributor called Northway.
export const remittance = { number: "R-7781", from: "Northway Distribution", date: "2026-12-10", paid: 14093.45 };

export const invoices = {
  "2041": { item: "Oat cookies, 12 per case", cases: 240, price: 18.5 },
  "2042": { item: "Lentil bowls, 8 per case", cases: 120, price: 31.2 },
  "2044": { item: "Rice bowls, 8 per case", cases: 96, price: 24 },
  "2047": { item: "Oat cookies, 12 per case", cases: 300, price: 18.5 },
  "1990": { item: "Rice bowls, 8 per case", cases: 100, price: 24, paidOn: "R-7702" },
};

// What the warehouse signed at the door.
export const deliveries = {
  "2041": { due: "2026-11-12T09:00", arrived: "2026-11-12T08:52", received: 240, note: "240 cases received. No exceptions." },
  "2042": { due: "2026-11-13T11:00", arrived: "2026-11-13T10:47", received: 114, note: "114 cases received. 6 cases crushed, refused." },
  "2044": { due: "2026-11-16T09:30", arrived: "2026-11-16T09:10", received: 96, note: "96 cases received. No exceptions." },
  "2047": { due: "2026-11-18T10:00", arrived: "2026-11-18T09:41", received: 292, note: "292 cases received. 8 cases short on pallet 3." },
};

export const agreement = {
  promo: { rate: 0.1, items: ["Rice bowls, 8 per case"], text: "10% off rice bowls invoiced in November 2026." },
  spoilage: { rate: 0.02, items: ["Oat cookies, 12 per case"], text: "2% spoilage allowance on cookies." },
  disputeDays: 30,
};

export const earlier = [{ remittance: "R-7702", kind: "promo", invoice: "1990", amount: 240 }];

export const deductions = [
  { id: "1", kind: "shortage", invoice: "2041", cases: 12, amount: 222, label: "Short 12 cases" },
  { id: "2", kind: "shortage", invoice: "2042", cases: 6, amount: 187.2, label: "Short 6 cases" },
  { id: "3", kind: "promo", invoice: "2044", amount: 345.6, label: "Promotion, 15%" },
  { id: "4", kind: "promo", invoice: "1990", amount: 240, label: "Promotion, 10%" },
  { id: "5", kind: "late", invoice: "2047", amount: 250, label: "Late delivery fine" },
  { id: "6", kind: "spoilage", invoice: "2047", amount: 111, label: "Spoilage allowance" },
  { id: "7", kind: "shortage", invoice: "2047", cases: 8, amount: 176, label: "Short 8 cases" },
  { id: "8", kind: "other", invoice: null, amount: 412.75, label: "Misc. adjustment" },
];
