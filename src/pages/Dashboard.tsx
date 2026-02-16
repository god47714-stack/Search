import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Search, Radio, Hash } from "lucide-react";

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalSearches: 0,
    totalBroadcasts: 0,
    totalChannels: 0,
  });

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    const [usersRes, searchesRes, broadcastsRes, channelsRes] = await Promise.all([
      supabase.from("bot_users").select("id", { count: "exact", head: true }),
      supabase.from("search_logs").select("id", { count: "exact", head: true }),
      supabase.from("broadcasts").select("id", { count: "exact", head: true }),
      supabase.from("force_channels").select("id", { count: "exact", head: true }),
    ]);

    setStats({
      totalUsers: usersRes.count ?? 0,
      totalSearches: searchesRes.count ?? 0,
      totalBroadcasts: broadcastsRes.count ?? 0,
      totalChannels: channelsRes.count ?? 0,
    });
  };

  const statCards = [
    { label: "BOT USERS", value: stats.totalUsers, icon: Users, color: "text-primary" },
    { label: "SEARCHES", value: stats.totalSearches, icon: Search, color: "text-primary" },
    { label: "BROADCASTS", value: stats.totalBroadcasts, icon: Radio, color: "text-primary" },
    { label: "CHANNELS", value: stats.totalChannels, icon: Hash, color: "text-primary" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold terminal-glow">DASHBOARD</h1>
        <p className="text-muted-foreground font-mono text-sm">
          {">> system overview_"}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <Card key={stat.label} className="card-glow border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-mono text-muted-foreground">
                {stat.label}
              </CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-display font-bold terminal-glow">
                {stat.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="card-glow border-border bg-card">
        <CardHeader>
          <CardTitle className="font-display text-lg">SYSTEM LOG</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 font-mono text-sm">
            <p className="text-muted-foreground">[{new Date().toISOString()}] System initialized</p>
            <p className="text-muted-foreground">[{new Date().toISOString()}] Admin: {user?.email}</p>
            <p className="text-primary terminal-glow">[{new Date().toISOString()}] All systems operational_</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;
