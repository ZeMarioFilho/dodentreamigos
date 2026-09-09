import { Link } from "@tanstack/react-router";
import { Menu, X, History, BarChart3, Trophy, Medal, Home, Map, Award } from "lucide-react";
import logoAsset from "@/assets/Logo_Principal.png.asset.json";
import { useState } from "react";

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);

  const navItems = [
    { label: "Home", to: "/", icon: Home },
    { label: "Nossa História", to: "/historia", icon: History },
    { label: "Estatísticas", to: "/estatisticas", icon: BarChart3 },
    { label: "Rankings", to: "/rankings", icon: Trophy },
    { label: "Mapas", to: "/mapas", icon: Map },
    { label: "Conquistas", to: "/conquistas", icon: Award },
    { label: "Hall da História", to: "/hall-da-historia", icon: Medal },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-coal/90 backdrop-blur-sm border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <Link to="/" className="flex items-center gap-3 group">
              <img 
                src={logoAsset.url} 
                alt="DEA Logo" 
                className="w-12 h-12 object-contain group-hover:scale-105 transition-transform duration-300"
              />
              <span className="text-off-white font-display text-2xl tracking-wider">Dod entre Amigos</span>
            </Link>
          </div>
          
          <div className="hidden md:block">
            <div className="ml-10 flex items-baseline space-x-4">
              {navItems.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className="text-muted-foreground hover:text-off-white hover:bg-military-green/20 px-3 py-2 rounded-sm text-sm font-medium transition-all duration-200 flex items-center gap-2"
                  activeProps={{ className: "text-off-white bg-military-green/30 border-b-2 border-burnt-red" }}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex items-center justify-center p-2 rounded-md text-muted-foreground hover:text-off-white focus:outline-none"
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {isOpen && (
        <div className="md:hidden bg-coal border-b border-border">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
            {navItems.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setIsOpen(false)}
                className="text-muted-foreground hover:text-off-white block px-3 py-2 rounded-md text-base font-medium flex items-center gap-3"
                activeProps={{ className: "text-off-white bg-military-green/30" }}
              >
                <item.icon className="w-5 h-5" />
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </nav>
  );
}
