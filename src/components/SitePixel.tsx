"use client";
// Pixel da Meta nas páginas do site oficial (VSL, upsell, downsell, mentoria, obrigado, scripts).
// PageView ao abrir, o evento da página (ViewContent, Lead…) e InitiateCheckout ao clicar num botão de checkout.
// A compra (Purchase) é marcada pela própria plataforma de pagamento (Kiwify), com o mesmo pixel.
import { useEffect } from "react";

export const SITE_PIXEL_ID = "1751766748619039";
type Fbq = (...a: unknown[]) => void;
const fbq = (...a: unknown[]) => { try { ((window as unknown as { fbq?: Fbq }).fbq)?.(...a); } catch { /* sem pixel */ } };

export function sitePixelTrack(ev: string, data?: Record<string, unknown>) {
  fbq("track", ev, data);
}

export function SitePixel({ event, data }: { event?: string; data?: Record<string, unknown> }) {
  useEffect(() => {
    if (!(window as unknown as { fbq?: Fbq }).fbq) {
      /* eslint-disable */
      (function (f: any, b: any, e: string, v: string) { if (f.fbq) return; const n: any = (f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }); if (!f._fbq) f._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = []; const t = b.createElement(e); t.async = true; t.src = v; const s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      /* eslint-enable */
      fbq("init", SITE_PIXEL_ID);
    }
    fbq("track", "PageView");
    if (event) fbq("track", event, data);
    // Clique para ir ao checkout (Kiwify, PerfectPay, Hotmart…)
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a") as HTMLAnchorElement | null;
      if (a && /pay\.kiwify|perfectpay|hotmart|pay\.|checkout/i.test(a.href)) fbq("track", "InitiateCheckout", { content_name: a.textContent?.trim().slice(0, 80) });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event]);
  return null;
}
