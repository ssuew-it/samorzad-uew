/**
 * Portret 4:5 i kontakt osób spoza Samorządu (Dziekan i Prodziekani, Władze
 * Uczelni). Dyżur z plakietką „dziś / trwa” jest w OfficeHours.tsx.
 */
import Image from "next/image";
import { EnvelopeSimple, Phone } from "@phosphor-icons/react/ssr";
import { InitialsAvatar } from "../InitialsAvatar";

export function Portrait({ photo, name, role, className, sizes }: { photo?: string; name: string; role: string; className: string; sizes: string }) {
  return (
    <div className={`relative aspect-[4/5] shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-bg-elevated ${className}`}>
      {photo ? (
        <Image src={photo} alt={`${name} - ${role}`} fill sizes={sizes} className="object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <InitialsAvatar name={name} size={56} />
        </div>
      )}
    </div>
  );
}

export function EmailLink({ email, small }: { email: string; small?: boolean }) {
  return (
    <a
      href={`mailto:${email}`}
      className={`mt-2 inline-flex min-h-8 items-center gap-1.5 break-all text-ink-secondary transition-colors hover:text-accent ${small ? "text-[0.8125rem]" : "text-[0.9375rem]"}`}
    >
      <EnvelopeSimple size={small ? 14 : 16} aria-hidden="true" className="shrink-0" />
      {email}
    </a>
  );
}

export function PhoneLink({ phone, small }: { phone: string; small?: boolean }) {
  return (
    <a
      href={`tel:+48${phone.replace(/\s/g, "")}`}
      className={`inline-flex min-h-8 items-center gap-1.5 text-ink-secondary transition-colors hover:text-accent ${small ? "text-[0.8125rem]" : "text-[0.9375rem]"}`}
    >
      <Phone size={small ? 14 : 16} aria-hidden="true" className="shrink-0" />
      {phone}
    </a>
  );
}
