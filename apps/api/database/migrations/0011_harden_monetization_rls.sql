-- Restrict account-owned monetization data to read-only access and reserve
-- verification, pricing, campaign, and financial mutations for administrators.

DROP POLICY IF EXISTS reader_premium_owner ON public.reader_premium_subscriptions;
DROP POLICY IF EXISTS reader_premium_read_own ON public.reader_premium_subscriptions;
CREATE POLICY reader_premium_read_own ON public.reader_premium_subscriptions
  FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS reader_premium_admin_manage ON public.reader_premium_subscriptions;
CREATE POLICY reader_premium_admin_manage ON public.reader_premium_subscriptions
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS monetization_application_owner_read ON public.monetization_applications;
CREATE POLICY monetization_application_owner_read ON public.monetization_applications
  FOR SELECT
  USING (writer_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS monetization_application_owner_submit ON public.monetization_applications;
CREATE POLICY monetization_application_owner_submit ON public.monetization_applications
  FOR INSERT
  WITH CHECK (
    writer_id = auth.uid()
    AND status = 'pending_review'
    AND (author_id IS NULL OR EXISTS (
      SELECT 1
      FROM public.author_profiles a
      WHERE a.id = author_id AND a.user_id = auth.uid()
    ))
    AND human_authored_declaration IS TRUE
    AND copyright_ownership_declaration IS TRUE
    AND identity_verified = FALSE
    AND tax_verified = FALSE
    AND payout_verified = FALSE
    AND original_work_verified = FALSE
    AND compliance_score = 0
    AND review_note IS NULL
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

DROP POLICY IF EXISTS monetization_application_owner_update ON public.monetization_applications;
CREATE POLICY monetization_application_owner_update ON public.monetization_applications
  FOR UPDATE
  USING (writer_id = auth.uid())
  WITH CHECK (
    writer_id = auth.uid()
    AND status = 'pending_review'
    AND human_authored_declaration IS TRUE
    AND copyright_ownership_declaration IS TRUE
  );

DROP POLICY IF EXISTS monetization_application_admin_manage ON public.monetization_applications;
CREATE POLICY monetization_application_admin_manage ON public.monetization_applications
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE OR REPLACE FUNCTION public.guard_monetization_application_owner_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL
    OR OLD.writer_id IS DISTINCT FROM auth.uid()
    OR NEW.writer_id IS DISTINCT FROM OLD.writer_id
    OR NEW.author_id IS DISTINCT FROM OLD.author_id
    OR NEW.identity_verified IS DISTINCT FROM OLD.identity_verified
    OR NEW.tax_verified IS DISTINCT FROM OLD.tax_verified
    OR NEW.payout_verified IS DISTINCT FROM OLD.payout_verified
    OR NEW.original_work_verified IS DISTINCT FROM OLD.original_work_verified
    OR NEW.compliance_score IS DISTINCT FROM OLD.compliance_score
    OR NEW.review_note IS DISTINCT FROM OLD.review_note
    OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
    OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
    OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
    OR NEW.status <> 'pending_review'
    OR NEW.human_authored_declaration IS NOT TRUE
    OR NEW.copyright_ownership_declaration IS NOT TRUE THEN
    RAISE EXCEPTION 'Writers may only update their own submitted dossier fields.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_monetization_application_owner_update ON public.monetization_applications;
CREATE TRIGGER trg_monetization_application_owner_update
  BEFORE UPDATE ON public.monetization_applications
  FOR EACH ROW EXECUTE FUNCTION public.guard_monetization_application_owner_update();

DROP POLICY IF EXISTS ad_pricing_plans_public_read ON public.ad_pricing_plans;
CREATE POLICY ad_pricing_plans_public_read ON public.ad_pricing_plans
  FOR SELECT
  USING (active OR public.is_admin());

DROP POLICY IF EXISTS ad_pricing_plans_admin_manage ON public.ad_pricing_plans;
CREATE POLICY ad_pricing_plans_admin_manage ON public.ad_pricing_plans
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS ad_campaigns_admin_manage ON public.ad_campaigns;
CREATE POLICY ad_campaigns_admin_manage ON public.ad_campaigns
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS ad_revenue_share_owner_read ON public.ad_revenue_share_settings;
CREATE POLICY ad_revenue_share_owner_read ON public.ad_revenue_share_settings
  FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.author_profiles a
      WHERE a.id = writer_id AND a.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS ad_revenue_share_admin_manage ON public.ad_revenue_share_settings;
CREATE POLICY ad_revenue_share_admin_manage ON public.ad_revenue_share_settings
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS ad_revenue_entries_owner_read ON public.ad_revenue_entries;
CREATE POLICY ad_revenue_entries_owner_read ON public.ad_revenue_entries
  FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.author_profiles a
      WHERE a.id = writer_id AND a.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS ad_revenue_entries_admin_manage ON public.ad_revenue_entries;
CREATE POLICY ad_revenue_entries_admin_manage ON public.ad_revenue_entries
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS ad_frequency_events_admin_manage ON public.ad_frequency_events;
CREATE POLICY ad_frequency_events_admin_manage ON public.ad_frequency_events
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
