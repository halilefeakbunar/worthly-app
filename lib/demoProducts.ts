export type DemoProduct = {
  id: string;
  name: string;
  category: string;
  price: string;
  monthlyUses: string;
  lifespan: string;
  image: number;
};

export const demoProducts: DemoProduct[] = [
  {
    id: 'coffee-machine',
    name: 'Kahve makinesi',
    category: 'Mutfak',
    price: '5490',
    monthlyUses: '45',
    lifespan: '48',
    image: require('../assets/test-products/coffee-machine.jpg'),
  },
  {
    id: 'vacuum-cleaner',
    name: 'Dikey süpürge',
    category: 'Ev & yaşam',
    price: '8990',
    monthlyUses: '16',
    lifespan: '60',
    image: require('../assets/test-products/vacuum-cleaner.jpg'),
  },
  {
    id: 'hoodie',
    name: 'Kapüşonlu sweatshirt',
    category: 'Giyim',
    price: '1490',
    monthlyUses: '8',
    lifespan: '36',
    image: require('../assets/test-products/hoodie.jpg'),
  },
  {
    id: 'sneakers',
    name: 'Spor ayakkabı',
    category: 'Ayakkabı',
    price: '5490',
    monthlyUses: '12',
    lifespan: '30',
    image: require('../assets/test-products/sneakers.jpg'),
  },
];
