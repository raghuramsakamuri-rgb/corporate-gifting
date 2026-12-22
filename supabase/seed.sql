-- =============================================================================
-- ARV Gifting platform · reference data
-- Contains NO products, makers, vendors, prices or impact claims: those are
-- business data your team enters in the admin dashboard. Regional collection
-- text describes publicly documented craft traditions only, and makes no claim
-- that any supplier from that region has been onboarded. Review before launch.
-- =============================================================================

-- Fulfilment workflow ---------------------------------------------------------
insert into public.milestone_definitions (code, position, label, customer_label, description, default_days) values
  ('order_confirmed',     1,  'Order confirmed',        'Order confirmed',  'Quotation accepted and order created.', 0),
  ('vendor_procurement',  2,  'Vendor procurement',     'Product sourcing', 'Products ordered from makers and vendors.', 3),
  ('products_received',   3,  'Products received',      'Product sourcing', 'All products received at the studio.', 1),
  ('quality_inspection',  4,  'Quality inspection',     'Quality check',    'Incoming quality inspection of every product.', 1),
  ('personalisation',     5,  'Personalisation & branding', 'Personalisation', 'Names, engraving, printing and branding applied.', 2),
  ('packaging',           6,  'Packaging',              'Packaging',        'Boxes assembled with inserts and story cards.', 2),
  ('final_qc',            7,  'Final quality approval', 'Final quality approval',    'Final box-level inspection and approval.', 1),
  ('dispatched',          8,  'Dispatch',               'Dispatched',       'Handed to the courier partner.', 0),
  ('in_transit',          9,  'In transit',             'Dispatched',       'On the way to the delivery location(s).', 2),
  ('delivered',           10, 'Delivered',              'Delivered',        'Delivered and confirmed.', 0)
on conflict (code) do nothing;

-- Delivery estimator inputs (operational defaults — review these) -------------
insert into public.app_settings (key, value, description) values
  ('estimator', '{
     "default_dispatch_city": null,
     "working_days": [1, 2, 3, 4, 5, 6],
     "stock_pick_days": 1,
     "quality_inspection_days": 1,
     "personalisation_units_per_day": 200,
     "personalisation_min_days": 1,
     "packing_boxes_per_day": 150,
     "final_qc_days": 1,
     "dispatch_buffer_days": 1,
     "extra_days_per_10_destinations": 1
   }', 'Inputs used to estimate delivery dates. Estimates are never shown as commitments.'),
  ('recipient_data', '{"retention_days": 180}', 'How long recipient personal data is kept after upload.'),
  ('notifications', '{"email_enabled": true, "whatsapp_enabled": true}', 'Channels the team wants to use when integrations are configured.')
on conflict (key) do nothing;

-- Categories ------------------------------------------------------------------
insert into public.categories (slug, name, description, group_key, sort_order) values
  ('hampers',            'Curated hampers',          'Ready-curated gift hampers.', 'core', 10),
  ('gourmet',            'Gourmet & dry fruits',     'Dry fruits, teas, coffees and artisanal food.', 'core', 20),
  ('home-decor',         'Home & décor',             'Décor, lighting and keepsakes for the home.', 'core', 30),
  ('textiles',           'Textiles & accessories',   'Stoles, throws, bags and wearable craft.', 'core', 40),
  ('desk-and-work',      'Desk & work',              'Useful things for the workday.', 'core', 50),
  ('wellness',           'Wellness',                 'Self-care and wellbeing.', 'core', 60),
  ('puzzles-brain-games','Puzzles & brain games',    'Jigsaws, logic puzzles and brain teasers.', 'beyond_the_ordinary', 110),
  ('art-painting-kits',  'Art & painting kits',      'Everything needed to make something beautiful.', 'beyond_the_ordinary', 120),
  ('diy-creative-kits',  'DIY creative kits',        'Make-it-yourself craft kits.', 'beyond_the_ordinary', 130),
  ('card-games-rummy',   'Card games & rummy sets',  'Card games and premium rummy sets.', 'beyond_the_ordinary', 140),
  ('board-games',        'Board games',              'Board games for teams, families and friends.', 'beyond_the_ordinary', 150),
  ('personalised-games', 'Personalised games',       'Games made around your brand, team or story.', 'beyond_the_ordinary', 160),
  ('interactive-experiences', 'Interactive experiences', 'Workshops, sessions and experiences to share.', 'beyond_the_ordinary', 170),
  ('creative-desk',      'Creative desk accessories','Desk objects that spark play and focus.', 'beyond_the_ordinary', 180),
  ('hobby-kits',         'Hobby kits',               'Start a new hobby: gardening, brewing, journaling and more.', 'beyond_the_ordinary', 190),
  ('team-activity-kits', 'Team activity kits',       'Kits designed for groups to do together.', 'beyond_the_ordinary', 200)
on conflict (slug) do nothing;

-- Stories from India: regional collections ------------------------------------
insert into public.collections (slug, kind, name, tagline, region_name, introduction, cultural_background, packaging_inspiration, relevant_occasions, is_published, sort_order) values
  ('rajasthan', 'regional', 'Rajasthan', 'Colour, pattern and the patience of the hand block.', 'Rajasthan',
   'A collection inspired by Rajasthan''s textile and craft traditions, where pattern is carved, printed and dyed by hand.',
   'Rajasthan is known for hand block printing — towns such as Sanganer and Bagru have long been associated with it — where carved wooden blocks stamp repeating motifs onto cloth. The region is also known for bandhani tie-dye and for Jaipur''s blue pottery.',
   'Indigo and madder tones, block-printed fabric wraps, a carved-block motif on the lid.',
   array['Diwali', 'Client appreciation', 'Weddings', 'Conferences'], true, 10),
  ('kashmir', 'regional', 'Kashmir', 'Painted papier-mâché and the warmth of the valley.', 'Kashmir',
   'A collection inspired by Kashmir''s fine, detailed crafts.',
   'Kashmiri papier-mâché is made by layering paper pulp into forms, then painting it by hand with intricate floral motifs. The region is also known for walnut-wood carving, sozni needlework and pashmina weaving.',
   'Deep jewel tones, floral chinar-leaf motifs, a lined keepsake box.',
   array['Winter gifting', 'Leadership gifting', 'Weddings'], true, 20),
  ('karnataka', 'regional', 'Karnataka', 'Lacquered toys, sandalwood and the art of play.', 'Karnataka',
   'A collection inspired by Karnataka''s craft towns and their playful, polished objects.',
   'Channapatna, near Bengaluru, is known for turned wooden toys finished with lacquer — a craft recognised with a Geographical Indication. Karnataka is also associated with Mysuru sandalwood carving and Bidriware, a metal inlay craft from Bidar.',
   'Bright lacquer colours, a wooden toy as the box closure, sandalwood-toned tissue.',
   array['Employee onboarding', 'Family days', 'Return gifts'], true, 30),
  ('andhra-pradesh', 'regional', 'Andhra Pradesh', 'Stories drawn in natural dye.', 'Andhra Pradesh',
   'A collection inspired by Andhra Pradesh''s storytelling textiles and toy-making traditions.',
   'Kalamkari is a textile art made with natural dyes, either drawn freehand with a pen (associated with Srikalahasti) or block-printed (associated with Machilipatnam). The state is also known for Kondapalli and Etikoppaka wooden toys.',
   'Earthy natural-dye palette, a Kalamkari-style illustrated sleeve, cotton pouches.',
   array['Festive gifting', 'Client appreciation', 'Weddings'], true, 40),
  ('tamil-nadu', 'regional', 'Tamil Nadu', 'Gold leaf, temple towns and bronze.', 'Tamil Nadu',
   'A collection inspired by the arts of Tamil Nadu''s temple towns.',
   'Thanjavur (Tanjore) painting is a classical style known for rich colours and gold-foil relief. Thanjavur art plates, Swamimalai bronze casting and Kanchipuram silk weaving are among the region''s other well-known traditions.',
   'Temple-gold accents, deep red and green, a framed card insert.',
   array['Pongal', 'Leadership gifting', 'Weddings'], true, 50),
  ('kerala', 'regional', 'Kerala', 'Coconut, coir and the coast.', 'Kerala',
   'A collection inspired by Kerala''s coastal, coconut-based crafts.',
   'Coir — fibre from coconut husk — has long been spun and woven in Kerala into mats and products, and coconut shell is carved into utensils and décor. Kerala is also known for the Aranmula metal mirror.',
   'Natural coir textures, banana-fibre ties, green and cream palette.',
   array['Onam', 'Sustainable gifting', 'Conferences'], true, 60),
  ('northeast-india', 'regional', 'Northeast India', 'Bamboo, cane and woven colour.', 'Northeast India',
   'A collection inspired by the textiles and bamboo crafts of India''s northeastern states.',
   'The northeastern states have rich handloom traditions — Assam is known for muga and eri silk, and many communities across the region weave distinctive shawls and textiles. Bamboo and cane craft is practised widely across the region.',
   'Woven bamboo baskets as boxes, handloom fabric ties, earthy reds and blacks.',
   array['Sustainable gifting', 'Client appreciation', 'Winter gifting'], true, 70),
  ('bengal', 'regional', 'Bengal', 'Terracotta, kantha and quiet artistry.', 'West Bengal',
   'A collection inspired by Bengal''s artistic and craft traditions.',
   'Bengal''s craft traditions include Bishnupur terracotta (the Bankura horse is a well-known form), kantha — running-stitch embroidery that layers cloth — and dokra, a lost-wax metal casting technique.',
   'Terracotta tones, kantha-stitch borders, hand-lettered Bengali typography.',
   array['Durga Puja', 'Client appreciation', 'Weddings'], true, 80)
on conflict (slug) do nothing;

-- Beyond the Ordinary: experiential collections by use case ---------------------
insert into public.collections (slug, kind, name, tagline, introduction, use_case, is_published, sort_order) values
  ('onboarding-experiences', 'experiential', 'Employee onboarding', 'A first day they''ll talk about.', 'Welcome kits that mix the useful with something to do, make or solve.', 'employee_onboarding', true, 110),
  ('team-celebrations', 'experiential', 'Team celebrations', 'Celebrate together, not just with a cake.', 'Games and kits built for shared moments.', 'team_celebrations', true, 120),
  ('employee-engagement', 'experiential', 'Employee engagement', 'Gifts that start conversations.', 'Hobby kits, creative challenges and team activities for engaged teams.', 'employee_engagement', true, 130),
  ('corporate-retreats', 'experiential', 'Corporate retreats', 'Unplug, play, make.', 'Games and creative kits for offsites and retreats.', 'corporate_retreats', true, 140),
  ('client-appreciation-experiences', 'experiential', 'Client appreciation', 'Thank-yous they''ll actually use.', 'Elegant games and creative gifts for clients and partners.', 'client_appreciation', true, 150),
  ('conference-experiences', 'experiential', 'Conferences', 'Delegate kits that don''t end up in a drawer.', 'Interactive and memorable kits for conferences and events.', 'conferences', true, 160),
  ('celebration-experiences', 'experiential', 'Weddings & celebrations', 'Play is part of the party.', 'Personalised games and keepsakes for weddings and celebrations.', 'weddings_celebrations', true, 170)
on conflict (slug) do nothing;

-- Personalisation options (prices left blank = quoted per order) ---------------
insert into public.personalisation_options (code, name, scope, kind, input_type, max_chars, requires_artwork, price_basis, sort_order) values
  ('recipient_name',   'Recipient name',       'product',   'name',          'text',     40,   false, 'per_unit', 10),
  ('initials',         'Initials',             'product',   'initials',      'text',     4,    false, 'per_unit', 20),
  ('product_message',  'Personal message',     'product',   'message',       'textarea', 240,  false, 'per_unit', 30),
  ('engraving',        'Engraving',            'product',   'engraving',     'text',     30,   false, 'per_unit', 40),
  ('printing',         'Printing',             'product',   'printing',      'text',     60,   false, 'per_unit', 50),
  ('embroidery',       'Embroidery',           'product',   'embroidery',    'text',     24,   false, 'per_unit', 60),
  ('company_logo',     'Company logo',         'product',   'logo',          'file',     null, true,  'per_unit', 70),
  ('brand_colours',    'Brand colours',        'packaging', 'brand_colours', 'colour',   null, false, 'per_order', 110),
  ('custom_box',       'Custom box design',    'packaging', 'custom_box',    'file',     null, true,  'per_order', 120),
  ('printed_sleeve',   'Printed sleeve',       'packaging', 'printed_sleeve','file',     null, true,  'per_unit', 130),
  ('custom_stickers',  'Custom stickers',      'packaging', 'sticker',       'file',     null, true,  'per_unit', 140),
  ('personalised_insert','Personalised insert','packaging', 'insert',        'textarea', 400,  false, 'per_unit', 150),
  ('greeting_card',    'Greeting card',        'packaging', 'greeting_card', 'textarea', 300,  false, 'per_unit', 160),
  ('story_cards',      'Story cards',          'packaging', 'story_card',    'toggle',   null, false, 'per_unit', 170),
  ('per_recipient_message', 'Per-recipient message', 'recipient', 'message', 'textarea', 240, false, 'per_unit', 210)
on conflict (code) do nothing;
