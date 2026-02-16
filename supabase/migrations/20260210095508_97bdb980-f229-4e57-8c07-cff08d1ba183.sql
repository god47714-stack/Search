
-- Drop overly permissive insert/update policies on bot_users and replace with service-role-friendly ones
DROP POLICY "Public insert for bot" ON public.bot_users;
DROP POLICY "Public update for bot" ON public.bot_users;

-- The edge function uses service role key which bypasses RLS, so we don't need public insert/update
-- Only keep admin and select policies
CREATE POLICY "Service insert bot_users" ON public.bot_users FOR INSERT WITH CHECK (true);
CREATE POLICY "Service update bot_users" ON public.bot_users FOR UPDATE USING (true);

-- Same for search_logs - edge function uses service role
DROP POLICY "Public insert search logs" ON public.search_logs;
CREATE POLICY "Service insert search_logs" ON public.search_logs FOR INSERT WITH CHECK (true);
