export function Footer() {
  return (
    <footer className="bg-coal border-t border-border py-12 px-4 mt-20">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
        <div className="flex flex-col items-center md:items-start gap-4 text-center md:text-left">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-olive-drab flex items-center justify-center rounded-sm border border-military-green">
              <span className="text-off-white font-display text-sm">D</span>
            </div>
            <span className="text-off-white font-display text-xl tracking-wider">DEA — DOD Entre Amigos</span>
          </div>
          <p className="text-muted-foreground text-sm max-w-xs">
            Uma amizade que atravessou fronteiras. Desde o intervalo do almoço, mapa após mapa.
          </p>
        </div>

        <div className="flex flex-col items-center md:items-end gap-2">
          <div className="text-xs font-mono text-muted-foreground tracking-tighter opacity-50">
            LOC: [BR, CA, US, IE] // VER: 2026.08.14
          </div>
          <p className="text-muted-foreground text-xs uppercase tracking-widest">
            &copy; {new Date().getFullYear()} DEA Clan. All rights reserved.
          </p>
          <div className="flex gap-4 mt-2">
            <span className="text-[10px] text-burnt-red font-mono uppercase animate-pulse">
              ● Server Status: Online
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
