import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Radio, Send } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const Broadcast = () => {
  const { session } = useAuth();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [broadcasts, setBroadcasts] = useState<any[]>([]);

  useEffect(() => {
    fetchBroadcasts();
  }, []);

  const fetchBroadcasts = async () => {
    const { data } = await supabase
      .from("broadcasts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);
    setBroadcasts(data || []);
  };

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    setSending(true);

    // Create broadcast record
    const { data: bc, error: bcError } = await supabase
      .from("broadcasts")
      .insert({ message: message.trim(), sent_by: session?.user?.id, status: "sending" })
      .select()
      .single();

    if (bcError) {
      toast.error(bcError.message);
      setSending(false);
      return;
    }

    // Call broadcast edge function
    const { data, error } = await supabase.functions.invoke("broadcast", {
      body: { message: message.trim(), broadcastId: bc.id },
    });

    if (error) {
      toast.error("Broadcast failed: " + error.message);
    } else {
      toast.success(`Broadcast sent to ${data.sent_count} users`);
      setMessage("");
    }

    fetchBroadcasts();
    setSending(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold terminal-glow">BROADCAST</h1>
        <p className="text-muted-foreground font-mono text-sm">{">> send message to all users_"}</p>
      </div>

      <Card className="card-glow border-border bg-card">
        <CardHeader>
          <CardTitle className="font-display text-lg flex items-center gap-2">
            <Send className="h-5 w-5 text-primary" /> NEW BROADCAST
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={sendBroadcast} className="space-y-4">
            <Textarea
              placeholder="Enter message (HTML supported)..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="bg-muted border-border font-mono min-h-[120px]"
              required
            />
            <Button type="submit" disabled={sending} className="font-mono">
              {sending ? "TRANSMITTING..." : ">> BROADCAST"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="card-glow border-border bg-card">
        <CardHeader>
          <CardTitle className="font-display text-lg flex items-center gap-2">
            <Radio className="h-5 w-5 text-primary" /> HISTORY
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="border-border">
                <TableHead className="text-muted-foreground font-mono">DATE</TableHead>
                <TableHead className="text-muted-foreground font-mono">MESSAGE</TableHead>
                <TableHead className="text-muted-foreground font-mono">SENT</TableHead>
                <TableHead className="text-muted-foreground font-mono">STATUS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {broadcasts.map((bc) => (
                <TableRow key={bc.id} className="border-border">
                  <TableCell className="font-mono text-xs">
                    {new Date(bc.created_at).toLocaleString()}
                  </TableCell>
                  <TableCell className="font-mono text-sm max-w-xs truncate">
                    {bc.message}
                  </TableCell>
                  <TableCell className="font-mono text-sm">{bc.sent_count}</TableCell>
                  <TableCell className={`font-mono text-xs ${bc.status === "sent" ? "text-primary" : "text-muted-foreground"}`}>
                    {bc.status?.toUpperCase()}
                  </TableCell>
                </TableRow>
              ))}
              {broadcasts.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground font-mono py-8">
                    No broadcasts yet_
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

export default Broadcast;
