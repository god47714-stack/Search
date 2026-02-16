
-- Create channel_folders table
CREATE TABLE public.channel_folders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  folder_name TEXT NOT NULL,
  folder_link TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.channel_folders ENABLE ROW LEVEL SECURITY;

-- Admin full access
CREATE POLICY "Admins can manage folders"
ON public.channel_folders
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Public read for bot
CREATE POLICY "Anyone can read folders"
ON public.channel_folders
FOR SELECT
USING (true);
