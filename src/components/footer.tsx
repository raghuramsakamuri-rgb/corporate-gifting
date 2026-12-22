import Link from "next/link";
import { emptySections } from "@/lib/nav-sections";
import { site, whatsappLink } from "@/lib/site";
import { BrandMark, Placeholder } from "./brand";

export async function Footer() {
  const hidden = await emptySections();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="row" style={{ marginBottom: "1rem" }}>
              <BrandMark />
              <strong style={{ fontFamily: "var(--font-display)", fontSize: "1.4rem", color: "var(--white)" }}>ARV Gifting & Co</strong>
            </div>
            <p className="small">{site.tagline} {site.promise}</p>
            <p className="small">
              {site.email && <><a href={`mailto:${site.email}`}>{site.email}</a><br /></>}
              {site.phone ? <a href={`tel:${site.phone.replace(/\s/g, "")}`}>{site.phone}</a> : <Placeholder>Add phone number</Placeholder>}
              {site.whatsapp && <><br /><a href={whatsappLink()} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></>}
              {site.city && <><br />{site.city}</>}
            </p>
          </div>
          <div>
            <h4>Discover</h4>
            <ul>
              <li><Link href="/catalogue">Catalogue</Link></li>
              <li><Link href="/stories-from-india">Stories from India</Link></li>
              {!hidden.includes("/beyond-the-ordinary") && <li><Link href="/beyond-the-ordinary">Beyond the Ordinary</Link></li>}
              {!hidden.includes("/makers") && <li><Link href="/makers">Makers</Link></li>}
            </ul>
          </div>
          <div>
            <h4>Gifting</h4>
            <ul>
              {!hidden.includes("/consultant") && <li><Link href="/consultant">AI gifting consultant</Link></li>}
              <li><Link href="/gift-box">Build a gift box</Link></li>
              <li><Link href="/enquire">Get a free quote</Link></li>
              <li><Link href="/events">Events</Link> · <Link href="/weddings">Weddings</Link></li>
              <li><Link href="/yearly-plan">Yearly festival plan</Link></li>
              <li><Link href="/occasions">Upcoming occasions</Link></li>
              <li><Link href="/gifts">Gift guides</Link></li>
              <li><a href="/catalogue.pdf" download>Catalogue (PDF)</a></li>
            </ul>
          </div>
          <div>
            <h4>Company</h4>
            <ul>
              <li><Link href="/about">About us</Link></li>
              <li><Link href="/contact">Contact</Link></li>
              <li><Link href="/faq">FAQs</Link></li>
            </ul>
          </div>
          <div>
            <h4>Customers</h4>
            <ul>
              <li><Link href="/account">My orders</Link></li>
              <li><Link href="/account/orders">Track an order</Link></li>
              <li><Link href="/login">Sign in</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} ARV Gifting & Co</span>
          <span className="footer-legal"><Link href="/privacy">Privacy Policy</Link> · <Link href="/terms">Terms</Link></span>
        </div>
      </div>
    </footer>
  );
}
