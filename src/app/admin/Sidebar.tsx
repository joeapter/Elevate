// components/admin/Sidebar.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/items", label: "Items" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/showroom-orders", label: "Showroom Orders" },
  { href: "/admin/offline", label: "Offline Requests" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/gallery/upload", label: "Gallery Upload" },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      className="w-64 border-r bg-[var(--ee-sidebar)] border-[var(--ee-border)] flex flex-col p-4"
    >
      <div className="text-xl font-serif text-[var(--ee-accent)] mb-6">
        Elevate Admin
      </div>

      <nav className="space-y-2">
        {links.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "block px-3 py-2 rounded-md hover:bg-[var(--ee-border)]",
              pathname === href && "bg-[var(--ee-border)] font-medium"
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
