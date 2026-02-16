import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Users, Ban, Search } from "lucide-react";

const BotUsers = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("bot_users")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    setUsers(data || []);
    setLoading(false);
  };

  const toggleBan = async (id: string, isBanned: boolean) => {
    await supabase.from("bot_users").update({ is_banned: !isBanned }).eq("id", id);
    toast.success(isBanned ? "User unbanned" : "User banned");
    fetchUsers();
  };

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    return (
      !q ||
      u.username?.toLowerCase().includes(q) ||
      u.first_name?.toLowerCase().includes(q) ||
      String(u.telegram_id).includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold terminal-glow">BOT USERS</h1>
        <p className="text-muted-foreground font-mono text-sm">{">> user database_"}</p>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search users..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10 bg-muted border-border font-mono"
        />
      </div>

      <Card className="card-glow border-border bg-card">
        <CardHeader>
          <CardTitle className="font-display text-lg flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" /> USERS ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border">
                  <TableHead className="text-muted-foreground font-mono">TG ID</TableHead>
                  <TableHead className="text-muted-foreground font-mono">USERNAME</TableHead>
                  <TableHead className="text-muted-foreground font-mono">NAME</TableHead>
                  <TableHead className="text-muted-foreground font-mono">REFERRALS</TableHead>
                  <TableHead className="text-muted-foreground font-mono">FREE SEARCHES</TableHead>
                  <TableHead className="text-muted-foreground font-mono">STATUS</TableHead>
                  <TableHead className="text-muted-foreground font-mono">ACTIONS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((u) => (
                  <TableRow key={u.id} className="border-border">
                    <TableCell className="font-mono text-xs">{u.telegram_id}</TableCell>
                    <TableCell className="font-mono text-sm">@{u.username || "—"}</TableCell>
                    <TableCell className="font-mono text-sm">{u.first_name || "—"}</TableCell>
                    <TableCell className="font-mono text-sm">{u.referral_count}</TableCell>
                    <TableCell className="font-mono text-sm">{u.free_searches}</TableCell>
                    <TableCell className={`font-mono text-xs ${u.is_banned ? "text-destructive" : "text-primary"}`}>
                      {u.is_banned ? "BANNED" : "ACTIVE"}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleBan(u.id, u.is_banned)}
                        className={u.is_banned ? "text-primary" : "text-destructive"}
                      >
                        <Ban className="h-4 w-4 mr-1" />
                        {u.is_banned ? "UNBAN" : "BAN"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground font-mono py-8">
                      {loading ? "Loading..." : "No users found_"}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default BotUsers;
