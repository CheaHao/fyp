'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Store,
  MapPin,
  ShoppingCart,
  DollarSign,
  History,
  TrendingUp,
  FileUp,
  GitCompare,
  Search,
  Bot,
  BarChart3,
  Heart,
  Activity,
  ListChecks,
  Users,
} from 'lucide-react';

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    label: 'Overview',
    items: [{ title: 'Dashboard', href: '/admin', icon: LayoutDashboard }],
  },
  {
    label: 'Catalog',
    items: [
      { title: 'Products', href: '/admin/products', icon: Package },
      { title: 'Categories', href: '/admin/categories', icon: FolderTree },
    ],
  },
  {
    label: 'Retailers',
    items: [
      { title: 'Supermarkets', href: '/admin/supermarkets', icon: Store },
      { title: 'Stores', href: '/admin/stores', icon: MapPin },
      { title: 'Product Listings', href: '/admin/product-listings', icon: ShoppingCart },
    ],
  },
  {
    label: 'Pricing',
    items: [
      { title: 'Current Prices', href: '/admin/pricing/current', icon: DollarSign },
      { title: 'Price History', href: '/admin/pricing/history', icon: History },
      { title: 'Predictions', href: '/admin/pricing/predictions', icon: TrendingUp },
    ],
  },
  {
    label: 'Data',
    items: [
      { title: 'Imports', href: '/admin/imports', icon: FileUp },
      { title: 'Mappings', href: '/admin/imports/mappings', icon: GitCompare },
      { title: 'Discovered Products', href: '/admin/discovered-products', icon: Search },
    ],
  },
  {
    label: 'Operations',
    items: [
      { title: 'Ingestion', href: '/admin/ingestion', icon: Bot },
      { title: 'Forecast', href: '/admin/forecast', icon: BarChart3 },
    ],
  },
  {
    label: 'Programs',
    items: [{ title: 'Aid Programs', href: '/admin/aid', icon: Heart }],
  },
  {
    label: 'System',
    items: [
      { title: 'Jobs', href: '/admin/jobs', icon: Activity },
      { title: 'Queues', href: '/admin/queues', icon: ListChecks },
      { title: 'Users', href: '/admin/users', icon: Users },
    ],
  },
];

export function AppSidebar() {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === '/admin') return pathname === '/admin';
    return pathname.startsWith(href);
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border px-4 py-3">
        <Link href="/admin" className="flex items-center gap-2 font-semibold">
          <div className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground text-xs font-bold">
            V
          </div>
          <span className="truncate group-data-[collapsible=icon]:hidden">ValueTrack</span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {navSections.map((section) => (
          <SidebarGroup key={section.label}>
            <SidebarGroupLabel className="uppercase text-[11px] tracking-wider">
              {section.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={isActive(item.href)}
                      tooltip={item.title}
                      render={<Link href={item.href} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  );
}
