export const HOUSES = [
  {
    id: 'astra',
    name: 'Astra',
    crest: '/assets/house-astra.webp',
    accent: '#c2494d',
    subtle: 'Crimson crest',
  },
  {
    id: 'eclipse',
    name: 'Eclipse',
    crest: '/assets/house-eclipse.webp',
    accent: '#4f7fc4',
    subtle: 'Cobalt crest',
  },
  {
    id: 'phantom',
    name: 'Phantom',
    crest: '/assets/house-phantom.webp',
    accent: '#9a78c2',
    subtle: 'Violet crest',
  },
  {
    id: 'orion',
    name: 'Orion',
    crest: '/assets/house-orion.webp',
    accent: '#cfa049',
    subtle: 'Gilded crest',
  },
];

export const HOUSE_MAP = Object.fromEntries(HOUSES.map((h) => [h.id, h]));

export const BATCH_YEARS = ['1st Year', '2nd Year', '3rd Year', 'Final Year', 'Intern', 'PG / Faculty'];
