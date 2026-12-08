CREATE TABLE "public"."cda_terms" (
  "account_id"         uuid                     NOT NULL,
  "institution"        text,
  "principal"          numeric(15,2)            NOT NULL,
  "annual_rate"        numeric(7,4)             NOT NULL,
  "start_date"         date                     NOT NULL,
  "maturity_date"      date                     NOT NULL,
  "interest_frequency" text                     NOT NULL,
  "payout_account_id"  uuid,
  "created_at"         timestamp with time zone DEFAULT now(),
  "updated_at"         timestamp with time zone DEFAULT now(),
  CONSTRAINT "cda_terms_account_id_fkey" FOREIGN KEY (account_id) REFERENCES public.accounts(id) ON DELETE CASCADE,
  CONSTRAINT "cda_terms_annual_rate_check" CHECK (((annual_rate > (0)::numeric) AND (annual_rate <= (100)::numeric))),
  CONSTRAINT "cda_terms_dates_check" CHECK ((maturity_date > start_date)),
  CONSTRAINT "cda_terms_frequency_check" CHECK ((interest_frequency = ANY (ARRAY['monthly'::text, 'quarterly'::text, 'semiannual'::text, 'annual'::text, 'at_maturity'::text]))),
  CONSTRAINT "cda_terms_payout_account_id_fkey" FOREIGN KEY (payout_account_id) REFERENCES public.accounts(id) ON DELETE SET NULL,
  CONSTRAINT "cda_terms_pkey" PRIMARY KEY (account_id),
  CONSTRAINT "cda_terms_principal_check" CHECK ((principal > (0)::numeric)),
  "user_id"            uuid                     NOT NULL DEFAULT auth.uid(),
  CONSTRAINT "cda_terms_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id)
);

ALTER TABLE "public"."cda_terms"
  ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trigger_cda_terms_updated_at
  BEFORE UPDATE ON public.cda_terms
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."cda_terms" TO "anon", "authenticated", "postgres", "service_role";

CREATE INDEX idx_cda_terms_user ON public.cda_terms USING btree (user_id);

CREATE POLICY "Users can create own cda_terms" ON "public"."cda_terms"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Users can delete own cda_terms" ON "public"."cda_terms"
  FOR DELETE
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Users can update own cda_terms" ON "public"."cda_terms"
  FOR UPDATE
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "Users can view own cda_terms" ON "public"."cda_terms"
  FOR SELECT
  TO "authenticated"
  USING ((user_id = ( SELECT auth.uid() AS uid)));
