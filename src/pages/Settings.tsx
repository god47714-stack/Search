import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Webhook, CheckCircle, Loader2, Key, Save, Eye, EyeOff } from "lucide-react";

const API_KEYS = [
  { key: "TELEGRAM_BOT_TOKEN", label: "Telegram Bot Token" },
  { key: "LEAKOSINT_API_TOKEN", label: "LeakOSINT API Token" },
];

const Settings = () => {
  const [webhookLoading, setWebhookLoading] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({});
  const [visibility, setVisibility] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchApiKeys();
  }, []);

  const fetchApiKeys = async () => {
    const { data } = await supabase
      .from("bot_settings")
      .select("key, value");
    if (data) {
      const map: Record<string, string> = {};
      data.forEach((row: any) => {
        map[row.key] = row.value;
      });
      setApiKeys(map);
    }
  };

  const saveApiKey = async (settingKey: string) => {
    const value = apiKeys[settingKey];
    if (!value || !value.trim()) {
      toast.error("Value cannot be empty");
      return;
    }

    setSaving((prev) => ({ ...prev, [settingKey]: true }));
    const { error } = await supabase
      .from("bot_settings")
      .update({ value: value.trim(), updated_at: new Date().toISOString() })
      .eq("key", settingKey);

    if (error) {
      toast.error("Failed to save: " + error.message);
    } else {
      toast.success(`${settingKey} updated successfully`);
    }
    setSaving((prev) => ({ ...prev, [settingKey]: false }));
  };

  const setupWebhook = async () => {
    setWebhookLoading(true);
    const { data, error } = await supabase.functions.invoke("setup-webhook");

    if (error) {
      toast.error("Failed to setup webhook: " + error.message);
    } else if (data?.success) {
      setWebhookUrl(data.webhook_url);
      toast.success("Webhook configured successfully!");
    } else {
      toast.error("Webhook setup failed");
    }
    setWebhookLoading(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold terminal-glow">SETTINGS</h1>
        <p className="text-muted-foreground font-mono text-sm">{">> system configuration_"}</p>
      </div>

      <Card className="card-glow border-border bg-card">
        <CardHeader>
          <CardTitle className="font-display text-lg flex items-center gap-2">
            <Key className="h-5 w-5 text-primary" /> API KEYS
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground font-mono">
            Update your API keys. Changes take effect immediately for the bot.
          </p>
          {API_KEYS.map(({ key, label }) => (
            <div key={key} className="space-y-1">
              <label className="text-xs font-mono text-muted-foreground">{label}</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    type={visibility[key] ? "text" : "password"}
                    value={apiKeys[key] || ""}
                    onChange={(e) => setApiKeys((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="bg-muted border-border font-mono pr-10"
                    placeholder={`Enter ${label}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
                    onClick={() => setVisibility((prev) => ({ ...prev, [key]: !prev[key] }))}
                  >
                    {visibility[key] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <Button
                  onClick={() => saveApiKey(key)}
                  disabled={saving[key]}
                  className="font-mono whitespace-nowrap"
                >
                  {saving[key] ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <><Save className="h-4 w-4 mr-1" /> SAVE</>
                  )}
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="card-glow border-border bg-card">
        <CardHeader>
          <CardTitle className="font-display text-lg flex items-center gap-2">
            <Webhook className="h-5 w-5 text-primary" /> TELEGRAM WEBHOOK
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground font-mono">
            Set the Telegram webhook to enable 24/7 bot operation.
          </p>
          <Button onClick={setupWebhook} disabled={webhookLoading} className="font-mono">
            {webhookLoading ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> CONFIGURING...</>
            ) : (
              <><Webhook className="h-4 w-4 mr-2" /> SETUP WEBHOOK</>
            )}
          </Button>
          {webhookUrl && (
            <div className="mt-4 p-3 bg-muted rounded-md border border-border">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="h-4 w-4 text-primary" />
                <span className="text-sm font-mono text-primary">WEBHOOK ACTIVE</span>
              </div>
              <code className="text-xs text-muted-foreground break-all">{webhookUrl}</code>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Settings;
