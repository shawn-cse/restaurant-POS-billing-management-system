import {
  CalendarClock,
  Clock,
  Users,
  Landmark,
  BarChart3,
  Bike,
  Megaphone,
  Wrench,
  ChefHat,
  LayoutDashboard,
  ClipboardList,
  LayoutGrid,
  Package,
  Settings,
  ShoppingCart,
  Store,
  UsersRound,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  labelKey: string;
  href: string;
  icon: LucideIcon;
  permission?: string;
}

export const NAV_ITEMS: NavItem[] = [
  { labelKey: "nav.dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "dashboard.sales.view" },
  { labelKey: "nav.pos", href: "/pos", icon: ShoppingCart, permission: "orders.create" },
  { labelKey: "nav.orders", href: "/orders", icon: ClipboardList, permission: "orders.create" },
  { labelKey: "nav.onlineOrders", href: "/online-orders", icon: Store, permission: "storefront.manage" },
  { labelKey: "nav.rider", href: "/rider", icon: Bike, permission: "delivery.rider" },
  { labelKey: "nav.tables", href: "/tables", icon: LayoutGrid, permission: "tables.view" },
  {
    labelKey: "nav.reservations",
    href: "/reservations",
    icon: CalendarClock,
    permission: "reservations.manage",
  },
  { labelKey: "nav.menu", href: "/menu", icon: UtensilsCrossed, permission: "menu.view" },
  { labelKey: "nav.kds", href: "/kds", icon: ChefHat, permission: "kds.manage" },
  { labelKey: "nav.customers", href: "/customers", icon: UsersRound, permission: "customers.manage" },
  { labelKey: "nav.inventory", href: "/inventory", icon: Package, permission: "inventory.manage" },
  { labelKey: "nav.team", href: "/team", icon: Users, permission: "staff.manage" },
  { labelKey: "nav.accounting", href: "/accounting", icon: Landmark, permission: "accounting.manage" },
  { labelKey: "nav.reports", href: "/reports", icon: BarChart3, permission: "reports.access" },
  { labelKey: "nav.marketing", href: "/marketing", icon: Megaphone, permission: "marketing.manage" },
  { labelKey: "nav.operations", href: "/operations", icon: Wrench, permission: "operations.manage" },
  { labelKey: "nav.attendance", href: "/attendance", icon: Clock },
  { labelKey: "nav.settings", href: "/settings", icon: Settings, permission: "settings.manage" },
];
