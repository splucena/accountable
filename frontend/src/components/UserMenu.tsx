import {
  Check,
  LogOut,
  Monitor,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useAuth } from "../lib/AuthProvider";
import { setTheme, useThemeChoice, type ThemeChoice } from "../lib/theme";
import "./UserMenu.css";

const THEMES: { value: ThemeChoice; label: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/**
 * The first letters of the first two parts of the email before the @, split at `.`, `_` and
 * `-`; or the first two letters when there is one part. In capitals (R55).
 */
export function initialsOf(email: string): string {
  const name = email.split("@")[0] ?? "";
  const parts = name.split(/[._-]+/).filter(Boolean);
  const letters =
    parts.length >= 2
      ? parts[0][0] + parts[1][0]
      : (parts[0] ?? "").slice(0, 2);
  return letters.toUpperCase();
}

/** The button with the person's initials, and the menu: email, theme, Sign out (R55, R62). */
export function UserMenu() {
  const { session, signOut } = useAuth();
  const choice = useThemeChoice();
  if (!session) return null;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" className="user-button" aria-label="Account menu">
          {initialsOf(session.email)}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="user-menu" align="end" sideOffset={8}>
          <DropdownMenu.Label className="user-menu-email" title={session.email}>
            {session.email}
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            value={choice}
            onValueChange={(value) => setTheme(value as ThemeChoice)}
            aria-label="Theme"
          >
            {THEMES.map(({ value, label, icon: Icon }) => (
              <DropdownMenu.RadioItem
                key={value}
                value={value}
                className="user-menu-item"
              >
                <Icon size={16} aria-hidden />
                <span>{label}</span>
                <DropdownMenu.ItemIndicator className="user-menu-check">
                  <Check size={16} aria-hidden />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Item
            className="user-menu-item user-menu-out"
            onSelect={() => void signOut()}
          >
            <LogOut size={16} aria-hidden />
            <span>Sign out</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
