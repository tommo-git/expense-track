import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";

interface NavItem {
  path: string;
  icon: string;
  label: string;
  onClick?: () => void;
}

export default function BottomNav() {
  const [location, setLocation] = useLocation();

  const navItems: NavItem[] = [
    {
      path: "/",
      icon: "fas fa-home",
      label: "Home",
    },
    {
      path: "/weeks",
      icon: "fas fa-calendar-week", 
      label: "Weeks",
      onClick: () => {
        // TODO: Implement weeks view
        console.log("Navigate to weeks");
      }
    },
    {
      path: "/stats",
      icon: "fas fa-chart-bar",
      label: "Stats", 
      onClick: () => {
        // TODO: Implement stats view
        console.log("Navigate to stats");
      }
    },
    {
      path: "/export",
      icon: "fas fa-download",
      label: "Export",
      onClick: () => {
        // TODO: Implement export view
        console.log("Navigate to export");
      }
    },
  ];

  const handleNavClick = (item: NavItem) => {
    if (item.onClick) {
      item.onClick();
    } else {
      setLocation(item.path);
    }
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-2xl border-t border-gray-200/40 z-40 bottom-nav" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif' }}>
      <div className="max-w-md mx-auto grid grid-cols-4 px-2 py-1">
        {navItems.map((item) => {
          const isActive = location === item.path;
          return (
            <Button
              key={item.path}
              variant="ghost"
              className={`flex flex-col items-center py-3 h-auto rounded-2xl mx-1 transition-all duration-200 ${
                isActive 
                  ? "text-blue-600 bg-blue-50/80" 
                  : "text-gray-600 hover:text-blue-600 hover:bg-gray-50/80"
              }`}
              onClick={() => handleNavClick(item)}
            >
              <i className={`${item.icon} text-lg mb-1`}></i>
              <span className="text-xs font-medium">{item.label}</span>
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
