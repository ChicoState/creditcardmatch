import type { CatalogSnapshot } from '../lib/catalog/types';
import type { CardRequest } from '../lib/card-requests/types';

function Field({
  name,
  label,
  value,
  type = 'text',
  required = false,
  maxLength,
}: {
  name: string;
  label: string;
  value?: string;
  type?: string;
  required?: boolean;
  maxLength?: number;
}) {
  return (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        required={required}
        maxLength={maxLength}
        min={type === 'number' ? 0 : undefined}
        step={type === 'number' ? 'any' : undefined}
      />
    </label>
  );
}
function Select({
  name,
  label,
  options,
  required = false,
}: {
  name: string;
  label: string;
  options: readonly string[];
  required?: boolean;
}) {
  return (
    <label htmlFor={name}>
      <span id={`${name}-label`}>{label}</span>
      <select
        id={name}
        aria-labelledby={`${name}-label`}
        name={name}
        required={required}
        defaultValue=""
      >
        <option value="">Select…</option>
        {options.map((value) => (
          <option key={value} value={value}>
            {value}
          </option>
        ))}
      </select>
    </label>
  );
}
export function CardCatalogEditor({
  request,
  catalog,
}: {
  request: CardRequest;
  catalog: CatalogSnapshot;
}) {
  return (
    <>
      <fieldset className="editor-section">
        <legend>Card information</legend>
        <div className="editor-grid">
          <Field
            name="issuer"
            label="Card issuer"
            value={request.issuer}
            required
            maxLength={50}
          />
          <Field
            name="card_name"
            label="Card name"
            value={request.card_name}
            required
            maxLength={100}
          />
          <Field
            name="slug"
            label="URL slug"
            value={`${request.issuer}-${request.card_name}`
              .toLowerCase()
              .replace(/[^a-z0-9]+/gu, '-')
              .replace(/^-|-$/gu, '')}
            required
            maxLength={160}
          />
          <Select
            name="network"
            label="Network (optional)"
            options={['visa', 'mastercard', 'amex', 'discover']}
          />
          <Field
            name="application_url"
            label="Card application link"
            value={request.application_url ?? ''}
            type="url"
            required
            maxLength={255}
          />
          <Field
            name="image_url"
            label="Image URL (optional)"
            type="url"
            maxLength={255}
          />
          <label className="editor-wide">
            Card description (optional)
            <textarea
              name="comments"
              defaultValue={request.comments ?? ''}
              rows={3}
              maxLength={2000}
            />
          </label>
          <Field
            name="intro_offer"
            label="Introductory offer (optional)"
            maxLength={255}
          />
        </div>
      </fieldset>
      <details className="editor-section" open>
        <summary>Fees and eligibility</summary>
        <div className="editor-grid">
          <Field
            name="annual_fee"
            label="Annual fee ($)"
            type="number"
            required
          />
          <Select
            name="credit_level_required"
            label="Credit requirement"
            options={['none', 'fair', 'good', 'excellent']}
            required
          />
          <label className="request-check">
            <input type="checkbox" name="annual_fee_waived_first_year" />
            Annual fee waived in first year
          </label>
          <label className="request-check">
            <input type="checkbox" name="is_secured" />
            Secured card
          </label>
          <Field
            name="one_time_fee"
            label="One-time fee ($, optional)"
            type="number"
          />
          <Field
            name="monthly_fee"
            label="Monthly fee ($, optional)"
            type="number"
          />
          <Field
            name="foreign_transaction_fee_percent"
            label="Foreign transaction fee (%, optional)"
            type="number"
          />
          <Field
            name="security_deposit_min"
            label="Minimum security deposit ($, required if secured)"
            type="number"
          />
        </div>
        <small>
          Leave unknown optional fees blank. Enter 0 only when there is no fee.
        </small>
      </details>
      <details className="editor-section" open>
        <summary>Rewards</summary>
        <div className="editor-grid">
          <Select
            name="reward_type"
            label="Reward type"
            options={['none', 'cashback', 'points', 'miles']}
            required
          />
          <Field
            name="point_value_cents"
            label="Point/mile value (cents per unit)"
            type="number"
          />
        </div>
        <p>
          Cashback rates are percentages; points and miles are units per $1.
          Leave unused categories blank.
        </p>
        {catalog.rewardCategories.map((category) => (
          <details className="reward-editor" key={category.category_id}>
            <summary>{category.category_name}</summary>
            <div className="editor-grid">
              <Field
                name={`reward_rate_${category.category_id}`}
                label={`${category.category_name} reward rate`}
                type="number"
              />
              <Field
                name={`spend_cap_${category.category_id}`}
                label={`${category.category_name} spending cap ($)`}
                type="number"
              />
              <Select
                name={`cap_period_${category.category_id}`}
                label={`${category.category_name} cap period`}
                options={['month', 'quarter', 'year']}
              />
              <Field
                name={`rate_after_cap_${category.category_id}`}
                label={`${category.category_name} rate after cap`}
                type="number"
              />
              <Field
                name={`notes_${category.category_id}`}
                label={`${category.category_name} reward notes`}
                maxLength={2000}
              />
            </div>
          </details>
        ))}
      </details>
      <details className="editor-section">
        <summary>Benefits and filters</summary>
        <label>
          Benefits (one per line, in display order)
          <textarea name="benefits" rows={5} maxLength={30030} />
        </label>
        <fieldset>
          <legend>Catalog filters</legend>
          {catalog.filters.map((filter) => (
            <label className="request-check" key={filter.filter_id}>
              <input
                type="checkbox"
                name="filter_id"
                value={filter.filter_id}
              />
              {filter.label}
            </label>
          ))}
        </fieldset>
      </details>
      <fieldset className="editor-section">
        <legend>Verification</legend>
        <Field
          name="source_url"
          label="Official issuer source URL"
          value={request.application_url ?? ''}
          required
          type="url"
          maxLength={255}
        />
        <label className="request-check">
          <input type="checkbox" name="verified" required />I checked the
          issuer’s current disclosures, fees, eligibility, and rewards. Point
          values are my explicit estimate.
        </label>
      </fieldset>
    </>
  );
}
