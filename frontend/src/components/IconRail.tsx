import {
  Building2,
  CircleDollarSign,
  Columns3,
  LayoutDashboard,
  Users,
} from "lucide-react";
import { Link, NavLink } from "react-router-dom";

const LINKS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/pipeline", label: "Pipeline", icon: Columns3, end: false },
  { to: "/deals", label: "Deals", icon: CircleDollarSign, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/organizations", label: "Organizations", icon: Building2, end: false },
];

export function IconRail() {
  return (
    <nav className="rail" aria-label="Main">
      <Link to="/" className="mark" aria-label="Accountable home">
        A
      </Link>
      {LINKS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
        >
          <Icon size={21} strokeWidth={1.8} aria-hidden />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
