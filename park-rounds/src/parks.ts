export type Park = { id: string; name: string; street: string; items: { id: string; name: string; look: string }[] };

export const parks: Park[] = [
  {
    id: 'mill', name: 'Mill Lane', street: 'Behind the library',
    items: [
      { id: 'swings', name: 'Swings', look: 'Chains, seats and the top bolts' },
      { id: 'slide', name: 'Slide', look: 'Cracks, sharp edges, loose steps' },
      { id: 'frame', name: 'Climbing frame', look: 'Ropes and rungs' },
      { id: 'floor', name: 'Rubber floor', look: 'Holes and lifted corners' },
    ],
  },
  {
    id: 'abbot', name: 'Abbot’s Field', street: 'By the football pitch',
    items: [
      { id: 'zip', name: 'Zip line', look: 'Cable, brake spring and seat' },
      { id: 'round', name: 'Roundabout', look: 'Turns freely, no gap underneath' },
      { id: 'gate', name: 'Gate', look: 'Closes by itself, slowly' },
    ],
  },
  {
    id: 'ferry', name: 'Ferry Road', street: 'Next to the boat club',
    items: [
      { id: 'saw', name: 'See-saw', look: 'Handles and the centre pin' },
      { id: 'basket', name: 'Basket swing', look: 'Rope wear where it meets the ring' },
      { id: 'bench', name: 'Bench', look: 'Splinters and loose slats' },
    ],
  },
];
export const keyOf = (park: string, item: string) => `${park}/${item}`;
