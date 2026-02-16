import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { LayoutDashboard, Users, Hash, FolderOpen, Radio, Settings, LogOut, Terminal } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { path: "/", label: "DASHBOARD", icon: LayoutDashboard },
  { path: "/users", label: "USERS", icon: Users },
  { path: "/channels", label: "CHANNELS", icon: Hash },
  { path: "/folders", label: "FOLDERS", icon: FolderOpen },
  { path: "/broadcast", label: "BROADCAST", icon: Radio },
  { path: "/settings", label: "SETTINGS", icon: Settings },
];

const AdminLayout = ({ children }: { children: React.ReactNode }) => {
  const { signOut, user } = useAuth();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-background scanline flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-card flex flex-col min-h-screen">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Terminal className="h-6 w-6 text-primary terminal-glow" />
            <span className="font-display font-bold text-lg terminal-glow">LEAKBOT</span>
          </div>
          <p className="text-[10px] text-muted-foreground font-mono mt-1">admin panel v1.0</p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-mono transition-all",
                location.pathname === item.path
                  ? "bg-primary/10 text-primary border border-primary/30"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="p-3 border-t border-border">
          <p className="text-[10px] text-muted-foreground font-mono mb-2 truncate">
            {user?.email}
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={signOut}
            className="w-full justify-start font-mono text-muted-foreground hover:text-destructive"
          >
            <LogOut className="h-4 w-4 mr-2" />
            LOGOUT
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-6 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};

export default AdminLayout;
