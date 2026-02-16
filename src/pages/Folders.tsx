import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Plus, Trash2, FolderOpen } from "lucide-react";

const Folders = () => {
  const [folders, setFolders] = useState<any[]>([]);
  const [folderName, setFolderName] = useState("");
  const [folderLink, setFolderLink] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchFolders();
  }, []);

  const fetchFolders = async () => {
    const { data } = await supabase.from("channel_folders").select("*").order("created_at", { ascending: false });
    setFolders(data || []);
  };

  const addFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim() || !folderLink.trim()) return;

    setLoading(true);
    const { error } = await supabase.from("channel_folders").insert({
      folder_name: folderName.trim(),
      folder_link: folderLink.trim(),
    });

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Folder added");
      setFolderName("");
      setFolderLink("");
      fetchFolders();
    }
    setLoading(false);
  };

  const toggleFolder = async (id: string, isActive: boolean) => {
    await supabase.from("channel_folders").update({ is_active: !isActive }).eq("id", id);
    fetchFolders();
  };

  const deleteFolder = async (id: string) => {
    await supabase.from("channel_folders").delete().eq("id", id);
    toast.success("Folder removed");
    fetchFolders();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold terminal-glow">CHANNEL FOLDERS</h1>
        <p className="text-muted-foreground font-mono text-sm">{">> manage folder invite links_"}</p>
      </div>

      <Card className="card-glow border-border bg-card">
        <CardHeader>
          <CardTitle className="font-display text-lg flex items-center gap-2">
            <Plus className="h-5 w-5 text-primary" /> ADD FOLDER
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={addFolder} className="flex flex-col md:flex-row gap-3">
            <Input
              placeholder="Folder Name"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              className="bg-muted border-border font-mono"
              required
            />
            <Input
              placeholder="https://t.me/addlist/xxx"
              value={folderLink}
              onChange={(e) => setFolderLink(e.target.value)}
              className="bg-muted border-border font-mono"
              required
            />
            <Button type="submit" disabled={loading} className="font-mono whitespace-nowrap">
              ADD
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="card-glow border-border bg-card">
        <CardHeader>
          <CardTitle className="font-display text-lg flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-primary" /> FOLDERS ({folders.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="border-border">
                <TableHead className="text-muted-foreground font-mono">NAME</TableHead>
                <TableHead className="text-muted-foreground font-mono">LINK</TableHead>
                <TableHead className="text-muted-foreground font-mono">STATUS</TableHead>
                <TableHead className="text-muted-foreground font-mono">ACTIONS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {folders.map((f) => (
                <TableRow key={f.id} className="border-border">
                  <TableCell className="font-mono text-sm">{f.folder_name}</TableCell>
                  <TableCell className="font-mono text-sm">
                    <a href={f.folder_link} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate block max-w-[200px]">
                      {f.folder_link}
                    </a>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleFolder(f.id, f.is_active)}
                      className={`font-mono text-xs ${f.is_active ? "text-primary" : "text-destructive"}`}
                    >
                      {f.is_active ? "ACTIVE" : "DISABLED"}
                    </Button>
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteFolder(f.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {folders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground font-mono py-8">
                    No folders configured_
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

export default Folders;
