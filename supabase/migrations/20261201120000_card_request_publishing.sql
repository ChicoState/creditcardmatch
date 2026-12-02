-- Draft: protected team review required before applying to a shared environment.
BEGIN;
ALTER TABLE public.card_requests
  ADD COLUMN application_url TEXT,
  ADD COLUMN published_card_id BIGINT REFERENCES public.credit_cards(card_id) ON DELETE SET NULL,
  ADD COLUMN decision_note TEXT CHECK (char_length(decision_note) <= 2000),
  DROP CONSTRAINT card_requests_reward_types_check,
  ADD CONSTRAINT card_requests_reward_types_check CHECK (cardinality(reward_types) BETWEEN 0 AND 4),
  ALTER COLUMN reward_types SET DEFAULT '{}';

-- These functions are the only browser-accessible write boundary.
REVOKE ALL ON public.card_requests, public.app_admins FROM authenticated, anon;
GRANT SELECT ON public.card_requests, public.app_admins TO authenticated;
REVOKE USAGE, SELECT ON SEQUENCE public.card_requests_request_id_seq FROM authenticated;
DROP POLICY "Users can create their card requests" ON public.card_requests;
DROP POLICY "Admins can review card requests" ON public.card_requests;

CREATE FUNCTION public.card_request_https_url(value TEXT) RETURNS BOOLEAN
LANGUAGE SQL IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(char_length(value) BETWEEN 1 AND 255 AND
    value ~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]*(:[0-9]{1,5})?([/?#][^[:space:]]*)?$', FALSE);
$$;
REVOKE ALL ON FUNCTION public.card_request_https_url(TEXT) FROM PUBLIC;

CREATE FUNCTION public.submit_card_request(p_card_name TEXT, p_issuer TEXT, p_application_url TEXT, p_comments TEXT DEFAULT NULL)
RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result BIGINT;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF char_length(btrim(p_card_name)) NOT BETWEEN 1 AND 100 OR p_card_name IS NULL
     OR char_length(btrim(p_issuer)) NOT BETWEEN 1 AND 50 OR p_issuer IS NULL
     OR NOT public.card_request_https_url(p_application_url)
     OR char_length(p_comments) > 2000 THEN RAISE EXCEPTION 'Invalid card request'; END IF;
  INSERT INTO public.card_requests(user_id, card_name, issuer, application_url, comments)
  VALUES (auth.uid(), btrim(p_card_name), btrim(p_issuer), p_application_url, NULLIF(btrim(p_comments), ''))
  RETURNING request_id INTO result;
  RETURN result;
END;
$$;

CREATE FUNCTION public.review_card_request(p_request_id BIGINT, p_decision TEXT, p_card JSONB DEFAULT NULL, p_existing_card_id BIGINT DEFAULT NULL, p_note TEXT DEFAULT NULL)
RETURNS BIGINT LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE req public.card_requests; card public.credit_cards; result BIGINT; item JSONB; ordinal INTEGER := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Admin access required'; END IF;
  SELECT * INTO req FROM public.card_requests WHERE request_id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF req.status <> 'pending' THEN RAISE EXCEPTION 'Request already reviewed'; END IF;
  IF p_decision IS NULL OR p_decision NOT IN ('publish','link','reject') OR char_length(p_note) > 2000 THEN RAISE EXCEPTION 'Invalid decision'; END IF;
  IF p_decision = 'reject' THEN
    IF NULLIF(btrim(p_note), '') IS NULL THEN RAISE EXCEPTION 'Rejection note required'; END IF;
  ELSIF p_decision = 'link' THEN
    SELECT card_id INTO result FROM public.credit_cards WHERE card_id = p_existing_card_id AND is_active FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Choose an active catalog card'; END IF;
  ELSE
    IF p_card IS NULL OR jsonb_typeof(p_card) <> 'object' THEN RAISE EXCEPTION 'Card details required'; END IF;
    card := jsonb_populate_record(NULL::public.credit_cards, p_card);
    IF NULLIF(btrim(card.card_name),'') IS NULL OR NULLIF(btrim(card.issuer),'') IS NULL
       OR card.slug IS NULL OR char_length(card.slug) > 160 OR card.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
       OR NOT public.card_request_https_url(card.apply_url) OR NOT public.card_request_https_url(card.source_url)
       OR (card.image_url IS NOT NULL AND NOT public.card_request_https_url(card.image_url))
       OR card.annual_fee IS NULL OR card.reward_type IS NULL OR card.credit_level_required IS NULL
       OR char_length(card.description)>2000
       OR COALESCE((p_card->>'verified')::boolean,FALSE) IS NOT TRUE
       OR (card.is_secured AND card.security_deposit_min IS NULL)
       OR (card.reward_type IN ('points','miles') AND card.point_value_cents IS NULL)
       OR jsonb_typeof(p_card->'rewards') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_card->'benefits') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_card->'filter_ids') IS DISTINCT FROM 'array'
       THEN RAISE EXCEPTION 'Incomplete or invalid card details'; END IF;
    IF (card.reward_type = 'none') <> (jsonb_array_length(p_card->'rewards') = 0)
       OR jsonb_array_length(p_card->'rewards') > 100 OR jsonb_array_length(p_card->'benefits') > 30
       OR jsonb_array_length(p_card->'filter_ids') > 100 THEN RAISE EXCEPTION 'Invalid rewards or benefits'; END IF;
    INSERT INTO public.credit_cards(issuer,card_name,slug,network,apply_url,description,annual_fee,annual_fee_waived_first_year,
      one_time_fee,monthly_fee,foreign_transaction_fee_percent,is_secured,security_deposit_min,intro_offer,image_url,
      reward_type,point_value_cents,credit_level_required,source_url,is_active,is_verified,last_verified_at)
    VALUES(card.issuer,card.card_name,card.slug,card.network,card.apply_url,card.description,card.annual_fee,COALESCE(card.annual_fee_waived_first_year,FALSE),
      card.one_time_fee,card.monthly_fee,card.foreign_transaction_fee_percent,COALESCE(card.is_secured,FALSE),card.security_deposit_min,
      card.intro_offer,card.image_url,card.reward_type,card.point_value_cents,card.credit_level_required,card.source_url,TRUE,TRUE,now())
    RETURNING card_id INTO result;
    FOR item IN SELECT value FROM jsonb_array_elements(p_card->'rewards') LOOP
      INSERT INTO public.card_rewards(card_id,category_id,reward_rate,spend_cap,cap_period,rate_after_cap,notes)
      VALUES(result,(item->>'category_id')::BIGINT,(item->>'reward_rate')::NUMERIC,(item->>'spend_cap')::NUMERIC,
        item->>'cap_period',(item->>'rate_after_cap')::NUMERIC,item->>'notes');
    END LOOP;
    FOR item IN SELECT value FROM jsonb_array_elements(p_card->'filter_ids') LOOP
      INSERT INTO public.card_filters(card_id,filter_id) VALUES(result,item::TEXT::BIGINT);
    END LOOP;
    FOR item IN SELECT value FROM jsonb_array_elements(p_card->'benefits') LOOP
      IF jsonb_typeof(item) <> 'string' OR char_length(item #>> '{}') NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Invalid benefit'; END IF;
      INSERT INTO public.card_benefits(card_id,description,sort_order) VALUES(result,item #>> '{}',ordinal);
      ordinal := ordinal + 1;
    END LOOP;
  END IF;
  UPDATE public.card_requests SET status = CASE WHEN p_decision = 'reject' THEN 'rejected' ELSE 'approved' END,
    reviewed_at=now(), reviewed_by=auth.uid(), published_card_id=result, decision_note=NULLIF(btrim(p_note),'')
  WHERE request_id=p_request_id;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.submit_card_request(TEXT,TEXT,TEXT,TEXT) FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.review_card_request(BIGINT,TEXT,JSONB,BIGINT,TEXT) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.submit_card_request(TEXT,TEXT,TEXT,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_card_request(BIGINT,TEXT,JSONB,BIGINT,TEXT) TO authenticated;
COMMIT;
