import { site, whatsappLink } from "@/lib/site";

const WhatsAppIcon = () => (
  <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true" fill="currentColor">
    <path d="M16.04 3C9.1 3 3.47 8.6 3.47 15.5c0 2.2.58 4.36 1.69 6.26L3.4 28.5l6.94-1.8a12.6 12.6 0 0 0 5.7 1.38h.01c6.93 0 12.56-5.6 12.56-12.5 0-3.34-1.31-6.48-3.69-8.84A12.5 12.5 0 0 0 16.04 3Zm0 22.9h-.01a10.4 10.4 0 0 1-5.3-1.45l-.38-.22-4.12 1.07 1.1-4-.25-.41a10.3 10.3 0 0 1-1.6-5.5c0-5.73 4.68-10.4 10.45-10.4 2.79 0 5.41 1.08 7.38 3.05a10.3 10.3 0 0 1 3.06 7.35c0 5.73-4.69 10.4-10.43 10.4Zm5.72-7.78c-.31-.16-1.85-.91-2.14-1.01-.29-.11-.5-.16-.71.15-.21.31-.81 1.01-.99 1.22-.18.21-.37.23-.68.08-.31-.16-1.32-.48-2.51-1.54-.93-.82-1.56-1.84-1.74-2.15-.18-.31-.02-.48.14-.63.14-.14.31-.37.47-.55.16-.18.21-.31.31-.52.1-.21.05-.39-.03-.55-.08-.16-.71-1.7-.97-2.33-.26-.61-.52-.53-.71-.54h-.6c-.21 0-.55.08-.84.39-.29.31-1.1 1.07-1.1 2.6 0 1.54 1.12 3.02 1.28 3.23.16.21 2.21 3.37 5.36 4.72.75.32 1.33.51 1.79.66.75.24 1.44.2 1.98.12.6-.09 1.85-.75 2.11-1.48.26-.73.26-1.35.18-1.48-.08-.13-.29-.21-.6-.37Z" />
  </svg>
);

/** Floating "chat on WhatsApp" button on public pages. Hidden when no number is configured. */
export function WhatsAppButton() {
  if (!site.whatsapp) return null;
  return (
    <a className="wa-float" href={whatsappLink()} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp">
      <WhatsAppIcon />
      <span className="wa-float__label">Chat with us</span>
    </a>
  );
}

/** Opens a chat with the product already named in the message. */
export function WhatsAppProduct({ name, url }: { name: string; url: string }) {
  if (!site.whatsapp) return null;
  return (
    <a className="btn btn--outline" href={whatsappLink(`Hi ${site.brand}, I'd like to know more about the ${name}. ${url}`)} target="_blank" rel="noopener noreferrer">
      <WhatsAppIcon />Ask on WhatsApp
    </a>
  );
}

/** The same link as an item in the phone bottom bar, which replaces the floating button. */
export function WhatsAppTab() {
  if (!site.whatsapp) return null;
  return (
    <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="bottom-bar__wa"><WhatsAppIcon /><span>WhatsApp</span></a>
  );
}
