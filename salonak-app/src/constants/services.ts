import { Service } from '@/types';
import { Scissors, UserCheck, Package, Baby, Droplets, Droplet } from 'lucide-react';

export const services: Service[] = [
  {
    id: 'haircut',
    name: 'Haircut',
    nameAr: 'قص شعر',
    price: 150,
    icon: 'Scissors',
  },
  {
    id: 'beard',
    name: 'Beard Trim',
    nameAr: 'حلاقة ذقن',
    price: 100,
    icon: 'Brush',
  },
  {
    id: 'full-service',
    name: 'Hair + Beard',
    nameAr: 'شعر + ذقن',
    price: 220,
    icon: 'Package',
  },
  {
    id: 'kids',
    name: 'Kids Haircut',
    nameAr: 'حلاقة أطفال',
    price: 120,
    icon: 'Baby',
  },
  {
    id: 'mask',
    name: 'Face Mask',
    nameAr: 'ماسك وجه',
    price: 80,
    icon: 'Droplets',
  },
  {
    id: 'wash',
    name: 'Hair Wash',
    nameAr: 'غسيل شعر',
    price: 50,
    icon: 'Droplet',
  },
];
