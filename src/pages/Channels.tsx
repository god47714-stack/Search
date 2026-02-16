import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Trash2, Hash } from "lucide-react";

const Channels = () => {
  const [channels, setChannels] = useState<any[]>([]);
  const [channelId, setChannelId] = useState("");
  const [channelName, setChannelName] = useState("");
  const [channelUrl, setChannelUrl] = useState("");
  const [showButton, setShowButton] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchChannels();
  }, []);

  const fetchChannels = async () => {
    const { data } = await supabase.from("force_channels").select("*").order("created_at", { ascending: false });
    setChannels(data || []);
  };

  const addChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelId.trim() || !channelName.trim()) return;

    setLoading(true);
    const { error } = await supabase.from("force_channels").insert({
      channel_id: channelId.trim(),
      channel_name: channelName.trim(),
      channel_url: channelUrl.trim() || null,
      show_button: showButton,
    });

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Channel added");
      setChannelId("");
      setChannelName("");
      setChannelUrl("");
      setShowButton(true);
      fetchChannels();
    }
    setLoading(false);
  };

  const toggleChannel = async (id: string, isActive: boolean) => {
    await supabase.from("force_channels").update({ is_active: !isActive }).eq("id", id);
    fetchChannels();
  };

  const deleteChannel = async (id: string) => {
    await supabase.from("force_channels").delete().eq("id", id);
    toast.success("Channel removed");
    fetchChannels();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold terminal-glow">FORCE JOIN CHANNELS</h1>
        <p className="text-muted-foreground font-mono text-sm">{">> manage required channels_"}</p>
      </div>

      <Card className="card-glow border-border bg-card">
        <CardHeader>
          <CardTitle className="font-display text-lg flex items-center gap-2">
            <Plus className="h-5 w-5 text-primary" /> ADD CHANNEL
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={addChannel} className="flex flex-col md:flex-row gap-3">
            <Input
              placeholder="@channelname or -100xxx"
              value={channelId}
              onChange={(e) => setChannelId(e.target.value)}
              className="bg-muted border-border font-mono"
              required
            />
            <Input
              placeholder="Display Name"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              className="bg-muted border-border font-mono"
              required
            />
            <Input
              placeholder="https://t.me/channel (optional)"
              value={channelUrl}
              onChange={(e) => setChannelUrl(e.target.value)}
              className="bg-muted border-border font-mono"
            />
            <label className="flex items-center gap-2 font-mono text-xs text-muted-foreground whitespace-nowrap cursor-pointer">
              <input
                type="checkbox"
                checked={showButton}
                onChange={(e) => setShowButton(e.target.checked)}
                className="accent-primary"
              />
              Show button
            </label>
            <Button type="submit" disabled={loading} className="font-mono whitespace-nowrap">
              ADD
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="card-glow border-border bg-card">
        <CardHeader>
          <CardTitle className="font-display text-lg flex items-center gap-2">
            <Hash className="h-5 w-5 text-primary" /> CHANNELS ({channels.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="border-border">
                <TableHead className="text-muted-foreground font-mono">ID</TableHead>
                <TableHead className="text-muted-foreground font-mono">NAME</TableHead>
                <TableHead className="text-muted-foreground font-mono">VISIBLE</TableHead>
                <TableHead className="text-muted-foreground font-mono">STATUS</TableHead>
                <TableHead className="text-muted-foreground font-mono">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {channels.map((ch) => (
                <TableRow key={ch.id} className="border-border">
                  <TableCell className="font-mono text-sm">{ch.channel_id}</TableCell>
                  <TableCell className="font-mono text-sm">{ch.channel_name}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {ch.show_button ? <span className="text-primary">BUTTON</span> : <span className="text-muted-foreground">HIDDEN</span>}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleChannel(ch.id, ch.is_active)}
                      className={`font-mono text-xs ${ch.is_active ? "text-primary" : "text-destructive"}`}
                    >
                      {ch.is_active ? "ACTIVE" : "DISABLED"}
                    </Button>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteChannel(ch.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {channels.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground font-mono py-8">
                    No channels configured_
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default Channels;
