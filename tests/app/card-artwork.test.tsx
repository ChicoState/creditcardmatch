import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { CardArtwork } from '../../components/card-artwork';

afterEach(cleanup);

describe('CardArtwork', () => {
  it('loads the PNG named for the catalog slug and describes the card', () => {
    render(<CardArtwork slug="citi-double-cash" cardName="Citi Double Cash" />);
    const image = screen.getByRole('img', {
      name: 'Citi Double Cash card artwork',
    });
    expect(image).toHaveAttribute(
      'src',
      expect.stringContaining('citi-double-cash.png'),
    );
    fireEvent.load(image);
    expect(image).toBeVisible();
    expect(screen.queryByText('N/A')).not.toBeInTheDocument();
  });

  it('replaces a missing or failed image with accessible N/A text', () => {
    render(
      <CardArtwork
        slug="missing-card"
        cardName="Missing Card"
        size="thumbnail"
      />,
    );
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByText('N/A')).toBeVisible();
    expect(
      screen.getByRole('img', { name: 'Artwork unavailable for Missing Card' }),
    ).toBeVisible();
    expect(document.querySelector('img')).toBeNull();
  });

  it('tries the new artwork when a failed card is replaced', () => {
    const { rerender } = render(
      <CardArtwork slug="missing" cardName="Missing" />,
    );
    fireEvent.error(screen.getByRole('img'));
    rerender(<CardArtwork slug="other-card" cardName="Other Card" />);
    expect(screen.queryByText('N/A')).not.toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Other Card card artwork' }),
    ).toHaveAttribute('src', expect.stringContaining('other-card.png'));
  });
});
