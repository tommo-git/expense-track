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
    <nav className="fixed bottom-0 left-0 right-0 bg-receipt-surface border-t border-gray-200 z-40 bottom-nav">
      <div className="max-w-md mx-auto grid grid-cols-4">
        {navItems.map((item) => {
          const isActive = location === item.path;
          return (
            <Button
              key={item.path}
              variant="ghost"
              className={`flex flex-col items-center py-3 h-auto rounded-none ${
                isActive 
                  ? "text-receipt-primary" 
                  : "text-receipt-text-secondary hover:text-receipt-primary"
              }`}
              onClick={() => handleNavClick(item)}
            >
              <i className={`${item.icon} text-xl mb-1`}></i>
              <span className="text-xs font-medium">{item.label}</span>
            </Button>
          );
        })}
      </div>
    </nav>
  );
}
