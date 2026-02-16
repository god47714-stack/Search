
CREATE TABLE public.bot_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key text NOT NULL UNIQUE,
  value text NOT NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.bot_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage bot_settings"
ON public.bot_settings
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Insert defaults from current env (empty placeholders)
INSERT INTO public.bot_settings (key, value) VALUES
  ('TELEGRAM_BOT_TOKEN', ''),
  ('LEAKOSINT_API_TOKEN', '');
