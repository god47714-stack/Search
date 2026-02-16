
CREATE TABLE public.redeem_codes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code text NOT NULL UNIQUE,
  free_searches integer NOT NULL DEFAULT 1,
  max_uses integer NOT NULL DEFAULT 1,
  used_count integer NOT NULL DEFAULT 0,
  created_by bigint,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.redeem_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service insert redeem_codes" ON public.redeem_codes FOR INSERT WITH CHECK (true);
CREATE POLICY "Service update redeem_codes" ON public.redeem_codes FOR UPDATE USING (true);
CREATE POLICY "Service select redeem_codes" ON public.redeem_codes FOR SELECT USING (true);
CREATE POLICY "Admins can manage redeem_codes" ON public.redeem_codes FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TABLE public.redeem_usage (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code_id uuid NOT NULL REFERENCES public.redeem_codes(id),
  telegram_id bigint NOT NULL,
  redeemed_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(code_id, telegram_id)
);

ALTER TABLE public.redeem_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service insert redeem_usage" ON public.redeem_usage FOR INSERT WITH CHECK (true);
CREATE POLICY "Service select redeem_usage" ON public.redeem_usage FOR SELECT USING (true);
CREATE POLICY "Admins can manage redeem_usage" ON public.redeem_usage FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));
