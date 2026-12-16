// Logos dos canais (WhatsApp, Instagram e Facebook) em SVG, para os botões de conexão do painel
export function WhatsAppLogo({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="WhatsApp">
      <circle cx="24" cy="24" r="22" fill="#25D366" />
      <path fill="#fff" d="M24.1 11.5c-6.9 0-12.5 5.5-12.5 12.4 0 2.4.7 4.7 1.9 6.7l-2 7.3 7.5-2c1.9 1 4 1.6 6.2 1.6h.1c6.9 0 12.5-5.6 12.5-12.4 0-3.3-1.3-6.5-3.7-8.8a12.6 12.6 0 0 0-10-4.8zm0 22.8c-1.9 0-3.7-.5-5.3-1.4l-.4-.2-4.5 1.2 1.2-4.3-.3-.4a10.3 10.3 0 0 1 8.7-15.8c2.8 0 5.4 1.1 7.3 3a10.2 10.2 0 0 1-6.7 17.9zm5.7-7.7c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1c-.3-.2-1.3-.5-2.5-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.5 1.1 2.9 1.2 3.1c.1.2 2.1 3.3 5.2 4.6 2.6 1 3.1.8 3.7.8.6-.1 1.8-.7 2-1.5.3-.7.3-1.3.2-1.5-.1 0-.3-.1-.6-.3z" />
    </svg>
  );
}

export function InstagramLogo({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="Instagram">
      <defs>
        <radialGradient id="ig-g" cx="30%" cy="107%" r="150%">
          <stop offset="0" stopColor="#fdf497" /><stop offset=".05" stopColor="#fdf497" /><stop offset=".45" stopColor="#fd5949" /><stop offset=".6" stopColor="#d6249f" /><stop offset=".9" stopColor="#285AEB" />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="12" fill="url(#ig-g)" />
      <rect x="12" y="12" width="24" height="24" rx="7" fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="24" cy="24" r="5.6" fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="31.4" cy="16.6" r="1.8" fill="#fff" />
    </svg>
  );
}

export function FacebookLogo({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="Facebook">
      <circle cx="24" cy="24" r="22" fill="#1877F2" />
      <path fill="#fff" d="M26.6 38V26.4h3.9l.6-4.5h-4.5v-2.9c0-1.3.4-2.2 2.2-2.2h2.4v-4a32 32 0 0 0-3.5-.2c-3.4 0-5.8 2.1-5.8 6v3.3h-3.9v4.5h3.9V38h4.7z" />
    </svg>
  );
}

// Faixa dos canais em que a IA atende (cards de planos)
export function PlanChannels({ wa = 1, dark = false, social = true }: { wa?: number; dark?: boolean; social?: boolean }) {
  const items: [React.ReactNode, string][] = [
    [<WhatsAppLogo key="w" className="h-4 w-4" />, wa > 1 ? `${wa} WhatsApps` : "WhatsApp"],
    ...(social ? [[<InstagramLogo key="i" className="h-4 w-4" />, "Instagram"], [<FacebookLogo key="f" className="h-4 w-4" />, "Messenger"]] as [React.ReactNode, string][] : []),
  ];
  return (
    <div className="mt-3">
      <div className={`text-[10px] font-bold uppercase tracking-wider ${dark ? "text-muted" : "text-slate-400"}`}>IA atendendo 24h no</div>
      <div className="mt-1 flex flex-wrap gap-1">
        {items.map(([icon, label]) => (
          <span key={label} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${dark ? "border-line bg-panel-2" : "border-slate-200 bg-white text-slate-700"}`}>{icon}{label}</span>
        ))}
      </div>
    </div>
  );
}
