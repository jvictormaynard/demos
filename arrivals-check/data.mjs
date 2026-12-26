// Invented villas, guests and records. Shapes imitate four separate systems that don't talk to each other.
export const villas = [
  { id: "olmo", name: "Villa Olmo", place: "Chianti", sleeps: 10, cleanHours: 6 },
  { id: "salvia", name: "Casa Salvia", place: "Chianti", sleeps: 6, cleanHours: 4 },
  { id: "marea", name: "Villa Marea", place: "Amalfi Coast", sleeps: 8, cleanHours: 5 },
  { id: "limonaia", name: "La Limonaia", place: "Amalfi Coast", sleeps: 8, cleanHours: 5 },
  { id: "pini", name: "Attico dei Pini", place: "Rome", sleeps: 4, cleanHours: 3 },
  { id: "torre", name: "Torre Bianca", place: "Puglia", sleeps: 12, cleanHours: 7 },
];

const B = (id, villa, guest, people, from, to, channel, bookedAt, extra = {}) =>
  ({ id, villa, guest, people, from, to, channel, bookedAt, status: "confirmed", checkOut: "10:00", checkIn: "16:00", ...extra });

// Channel manager
export const bookings = [
  B("B-1041", "olmo", "Harper", 9, "2027-06-12", "2027-06-19", "Direct", "2027-01-20"),
  B("B-1077", "olmo", "Lindqvist", 8, "2027-06-19", "2027-06-26", "Airbnb", "2027-03-02", { checkIn: "15:00" }),
  B("B-1052", "salvia", "Moreau", 5, "2027-06-14", "2027-06-18", "Booking.com", "2027-02-11"),
  B("B-1090", "salvia", "Tanaka", 4, "2027-06-20", "2027-06-25", "Direct", "2027-04-05"),
  B("B-1063", "marea", "Okafor", 7, "2027-06-16", "2027-06-21", "Direct", "2027-02-20"),
  B("B-1112", "marea", "Weiss", 6, "2027-06-19", "2027-06-23", "Booking.com", "2027-05-30"),
  B("B-1060", "limonaia", "Duarte", 8, "2027-06-12", "2027-06-18", "Airbnb", "2027-02-18"),
  B("B-1071", "pini", "Novak", 2, "2027-06-15", "2027-06-19", "Direct", "2027-02-27", { checkOut: "13:00" }),
  B("B-1085", "pini", "Bennett", 4, "2027-06-19", "2027-06-22", "Airbnb", "2027-03-19", { checkIn: "15:00" }),
  B("B-1049", "torre", "Castillo", 11, "2027-06-13", "2027-06-17", "Direct", "2027-02-02"),
  B("B-1099", "torre", "Van Dijk", 12, "2027-06-18", "2027-06-25", "Direct", "2027-04-22", { status: "cancelled", cancelledAt: "2027-06-10", refundDue: 3000 }),
];

// Payment provider, in euros
export const payments = [
  { booking: "B-1041", due: 9800, paid: 9800 }, { booking: "B-1077", due: 9100, paid: 9100 },
  { booking: "B-1052", due: 2600, paid: 2600 }, { booking: "B-1090", due: 3200, paid: 960 },
  { booking: "B-1063", due: 7400, paid: 7400 }, { booking: "B-1112", due: 5600, paid: 5600 },
  { booking: "B-1060", due: 7100, paid: 7100 }, { booking: "B-1071", due: 1500, paid: 1500 },
  { booking: "B-1085", due: 1750, paid: 1750 }, { booking: "B-1049", due: 6900, paid: 6900 },
  { booking: "B-1099", due: 10000, paid: 3000, refunded: 0 },
];

// Guest form: how many people have sent their ID details
export const guestForms = {
  "B-1041": 9, "B-1077": 8, "B-1052": 5, "B-1090": 4, "B-1063": 7, "B-1112": 2, "B-1060": 8, "B-1071": 2, "B-1085": 4, "B-1049": 11,
};

// Transfers, from the operations calendar, next to the flight each guest wrote in the form
export const transfers = [
  { booking: "B-1077", pickup: "2027-06-19T13:30", flightLands: "2027-06-19T13:05" },
  { booking: "B-1090", pickup: "2027-06-20T11:00", flightLands: "2027-06-20T14:20" },
];
