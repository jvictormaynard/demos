// Invented week at an invented teamwear maker. Field names follow a CRM export, a shop export and a payment list.
export const week = { from: "2026-11-30", to: "2026-12-06" };

export const deals = [
  { id: "D-311", name: "Ridgeway All-Stars, 24 uniforms", rep: "Dana", stage: "Won", amount: 3120, order: "#5012", email: "coach@ridgeway-allstars.example" },
  { id: "D-312", name: "Pine Hollow High, shoes", rep: "Marcus", stage: "Won", amount: 1890, order: "#5015", email: "athletics@pinehollow.example" },
  { id: "D-314", name: "Tidewater Gym, backpacks", rep: "Dana", stage: "Won", amount: 960, order: "", email: "orders@tidewatergym.example" },
  { id: "D-315", name: "Copper Creek Cheer, warm-ups", rep: "Priya", stage: "Won", amount: 2240, order: "#5019", email: "hello@coppercreek.example" },
  { id: "D-316", name: "Copper Creek Cheer, warm-ups", rep: "Marcus", stage: "Won", amount: 2240, order: "#5019", email: "hello@coppercreek.example" },
  { id: "D-318", name: "Lakeside Middle School, shoes", rep: "Priya", stage: "Negotiation", amount: 1375, order: "", email: "office@lakeside-ms.example" },
  { id: "D-319", name: "Summit Spirit, 40 uniforms", rep: "Marcus", stage: "Won", amount: 5200, order: "", email: "team@summitspirit.example" },
  { id: "D-320", name: "Harbor Elite, bows and bags", rep: "Dana", stage: "Won", amount: 780, order: "#5023", email: "harbor@harborelite.example" },
];

export const orders = [
  { name: "#5012", email: "coach@ridgeway-allstars.example", total: 3120, refunded: 0, shipped: "2026-12-04" },
  { name: "#5015", email: "athletics@pinehollow.example", total: 1701, refunded: 0, shipped: "2026-12-03", note: "Code SCHOOL10, 10% off" },
  { name: "#5017", email: "orders@tidewatergym.example", total: 960, refunded: 0, shipped: "" },
  { name: "#5019", email: "hello@coppercreek.example", total: 2240, refunded: 0, shipped: "2026-12-05" },
  { name: "#5021", email: "office@lakeside-ms.example", total: 1375, refunded: 0, shipped: "" },
  { name: "#5023", email: "harbor@harborelite.example", total: 780, refunded: 195, shipped: "2026-12-02", note: "5 bags returned" },
  { name: "#5024", email: "boosters@northgate.example", total: 640, refunded: 0, shipped: "" },
];

export const payments = [
  { id: "P-88", order: "#5012", amount: 3120, date: "2026-12-01" },
  { id: "P-89", order: "#5015", amount: 1701, date: "2026-12-02" },
  { id: "P-90", order: "#5017", amount: 960, date: "2026-12-03" },
  { id: "P-91", order: "#5019", amount: 1120, date: "2026-12-03" },
  { id: "P-92", order: "#5021", amount: 1375, date: "2026-12-04" },
  { id: "P-93", order: "#5023", amount: 780, date: "2026-12-01" },
  { id: "P-94", order: "#5023", amount: -195, date: "2026-12-05" },
  { id: "P-95", order: "#5024", amount: 640, date: "2026-12-05" },
];
