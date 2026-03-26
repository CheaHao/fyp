import {
  Bell,
  HeartHandshake,
  Home,
  MapPinned,
  Search,
  ShoppingBag,
  UserRound,
  WalletCards,
} from 'lucide-react';

export const consumerNavItems = [
  {
    href: '/dashboard',
    label: 'Overview',
    shortLabel: 'Home',
    description: 'Track savings, price drops, and today’s smart actions.',
    icon: Home,
  },
  {
    href: '/search',
    label: 'Explore Prices',
    shortLabel: 'Search',
    description: 'Search products and compare supermarkets in one place.',
    icon: Search,
  },
  {
    href: '/carts',
    label: 'Shopping Plans',
    shortLabel: 'Carts',
    description: 'Build baskets and compare the cheapest store for the trip.',
    icon: ShoppingBag,
  },
  {
    href: '/spending',
    label: 'Spending',
    shortLabel: 'Spend',
    description: 'Watch household spend and stay on top of recurring costs.',
    icon: WalletCards,
  },
  {
    href: '/alerts',
    label: 'Price Alerts',
    shortLabel: 'Alerts',
    description: 'Stay notified when important products move up or down.',
    icon: Bell,
  },
  {
    href: '/aid',
    label: 'Aid Guide',
    shortLabel: 'Aid',
    description: 'See programs, eligibility, and budget-friendly suggestions.',
    icon: HeartHandshake,
  },
  {
    href: '/stores',
    label: 'Store Map',
    shortLabel: 'Stores',
    description: 'Browse nearby stores and switch between map and list views.',
    icon: MapPinned,
  },
  {
    href: '/profile',
    label: 'Profile',
    shortLabel: 'Profile',
    description: 'Review your account and workspace preferences.',
    icon: UserRound,
  },
] as const;

export const mobileDockItems = consumerNavItems.filter((item) =>
  ['/dashboard', '/search', '/carts', '/alerts', '/profile'].includes(item.href),
);

export function isConsumerRouteActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
