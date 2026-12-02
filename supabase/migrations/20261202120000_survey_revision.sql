-- Expand the saved-survey vocabulary for the revised FICO and transaction
-- category questions. Legacy values remain database-valid so old rows can be
-- ignored by application validation without being silently remapped.

BEGIN;

ALTER TABLE public.user_preferences
    DROP CONSTRAINT user_preferences_credit_score_range_check,
    ADD CONSTRAINT user_preferences_credit_score_range_check
        CHECK (credit_score_range IN (
            'no_history',
            'new_to_credit',
            'poor',
            'fair',
            'good',
            'very_good',
            'exceptional',
            'unsure',
            -- Legacy values remain readable but are not valid new survey
            -- submissions.
            'none',
            'excellent'
        ));

INSERT INTO public.reward_categories (category_name, slug, display_order)
VALUES
    ('Flights', 'flights', 8),
    ('Hotels', 'hotels', 9),
    ('Rental Cars', 'rental-cars', 10),
    ('Transit and Rideshare', 'transit-rideshare', 11)
ON CONFLICT (slug) DO NOTHING;

COMMIT;
