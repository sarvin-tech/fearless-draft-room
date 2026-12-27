"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Nav() {
  const p = usePathname();
  const items = [
    { href: "/", label: "Scout" },
    { href: "/draft", label: "Draft Room" },
    { href: "/method", label: "Method" },
  ];
  return (
    <header className="top">
      <span className="brand">⛅ Fearless Draft Room</span>
      <nav>
        {items.map((i) => (
          <Link key={i.href} href={i.href} className={p === i.href || p === i.href + "/" ? "on" : ""}>
            {i.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
