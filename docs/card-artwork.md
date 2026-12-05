# Credit card artwork

Drop PNG images into `public/images/cards/`. Each filename must be the card's exact catalog slug followed by lowercase `.png`. A slug is the unique identifier in the `card_slug` column of `data/card-catalog/cards.csv`; it is not necessarily the full card name.

For example, Citi Double Cash uses `public/images/cards/citi-double-cash.png`, served at `/images/cards/citi-double-cash.png`.

- Use one PNG per card. Match filenames exactly, including capitalization; do not use spaces or add another `.png` extension if your file manager hides extensions.
- Keep the complete card artwork in the image. Different image proportions and transparency are supported; the display fits the entire image without cropping or stretching.
- Card names appear above their artwork. Larger artwork is capped at 280px wide; compact lists and selectors use 64px thumbnails below the name.
- Missing or failed images display **N/A**. No database edits, image URL values, seed generation, or database reset are needed to add artwork.
- Locally, copy images into the folder and refresh the page. Commit supplied artwork with the application and use the normal deployment process to publish it. Refresh to retry an image after a previous load failure.
- Replacing an existing PNG uses the same filename. Next.js optimized image caches may retain a previous version temporarily.
- Custom uploads are future work. The existing `image_url` database field is preserved; this version selects repository artwork by slug.

## Filename reference

This reference reflects the current catalog CSV. When adding cards, use their `card_slug` values for new filenames.

| Card                                                | Issuer           | PNG filename                           |
| --------------------------------------------------- | ---------------- | -------------------------------------- |
| Citi Double Cash Card                               | Citi             | `citi-double-cash.png`                 |
| Chase Freedom Unlimited                             | Chase            | `chase-freedom-unlimited.png`          |
| Wells Fargo Active Cash Card                        | Wells Fargo      | `wells-fargo-active-cash.png`          |
| Blue Cash Everyday Card                             | American Express | `amex-blue-cash-everyday.png`          |
| Blue Cash Preferred Card                            | American Express | `amex-blue-cash-preferred.png`         |
| Savor Rewards                                       | Capital One      | `capital-one-savor.png`                |
| Discover it Cash Back                               | Discover         | `discover-it-cash-back.png`            |
| Chase Freedom Flex                                  | Chase            | `chase-freedom-flex.png`               |
| Bank of America Customized Cash Rewards             | Bank of America  | `bofa-customized-cash-rewards.png`     |
| Chase Sapphire Preferred                            | Chase            | `chase-sapphire-preferred.png`         |
| Venture Rewards                                     | Capital One      | `capital-one-venture.png`              |
| VentureOne Rewards                                  | Capital One      | `capital-one-ventureone.png`           |
| American Express Gold Card                          | American Express | `amex-gold.png`                        |
| Citi Strata Premier Card                            | Citi             | `citi-strata-premier.png`              |
| Platinum Secured                                    | Capital One      | `capital-one-platinum-secured.png`     |
| Discover it Secured Credit Card                     | Discover         | `discover-it-secured.png`              |
| Quicksilver Secured                                 | Capital One      | `capital-one-quicksilver-secured.png`  |
| Chase Freedom Rise                                  | Chase            | `chase-freedom-rise.png`               |
| Discover it Student Cash Back                       | Discover         | `discover-it-student-cash-back.png`    |
| Savor Rewards for Students                          | Capital One      | `capital-one-savor-student.png`        |
| Capital One Platinum                                | Capital One      | `capital-one-platinum.png`             |
| Opensky Secured Visa                                | OpenSky          | `opensky-secured.png`                  |
| Opensky Plus Secured Visa                           | OpenSky          | `opensky-plus-secured.png`             |
| Opensky Launch Secured Visa                         | OpenSky          | `opensky-launch-secured.png`           |
| First Progress Platinum Prestige Secured Mastercard | First Progress   | `first-progress-platinum-prestige.png` |
| First Progress Platinum Select Secured Mastercard   | First Progress   | `first-progress-platinum-select.png`   |
| Self Secured Visa Credit Card                       | Self             | `self-secured-visa.png`                |
| Chime Card                                          | Chime            | `chime-card.png`                       |
| Step Visa Card                                      | Step             | `step-visa-card.png`                   |
| Current Build Card                                  | Current          | `current-build-card.png`               |
