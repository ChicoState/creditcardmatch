import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { pathname } = vi.hoisted(() => ({ pathname: { current: '/' } }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));

import { ComparisonProvider } from '../../components/comparison-provider';
import { SiteHeader } from '../../components/site-header';

describe('SiteHeader', () => {
  afterEach(cleanup);

  it('shows navigation and login without the removed help artifact', () => {
    render(
      <ComparisonProvider>
        <SiteHeader />
      </ComparisonProvider>,
    );

    expect(
      screen.getByRole('link', { name: 'Credit Card FAQ' }),
    ).toHaveAttribute('href', '/learn');
    expect(screen.getByRole('link', { name: 'Login' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.queryByText('(?)')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /help/i }),
    ).not.toBeInTheDocument();
  });

  it('shows Survey and Card Catalog in navigation order', () => {
    render(
      <ComparisonProvider>
        <SiteHeader />
      </ComparisonProvider>,
    );

    const links = screen
      .getByRole('navigation', { name: 'Primary navigation' })
      .querySelectorAll('a');

    expect(
      [...links].map((link) => link.textContent?.replace(/\s+/gu, ' ').trim()),
    ).toEqual(['Survey', 'Card Catalog', 'Credit Card FAQ', 'Legal']);
  });

  it('marks the current page and shows a fallback avatar for a signed-in user', () => {
    pathname.current = '/survey';
    render(<SiteHeader username="alex" />);

    expect(screen.getByRole('link', { name: 'Survey' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      screen.getByRole('link', { name: 'Card Catalog' }),
    ).not.toHaveAttribute('aria-current');
    expect(
      screen.getByRole('img', { name: 'alex profile picture' }),
    ).toBeInTheDocument();
    pathname.current = '/';
  });

  it('shows the provided avatar and marks the catalog route', () => {
    pathname.current = '/results';
    render(
      <SiteHeader username="alex" avatarUrl="https://example.com/avatar.png" />,
    );

    expect(screen.getByRole('link', { name: 'Card Catalog' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(
      screen.getByRole('img', { name: 'alex profile picture' }),
    ).toHaveAttribute('src', 'https://example.com/avatar.png');
    pathname.current = '/';
  });

  it('opens account actions from the avatar without showing cards in the menu', () => {
    render(<SiteHeader username="alex" />);

    const menuButton = screen.getByText('Open account menu');
    expect(menuButton).toBeInTheDocument();
    expect(menuButton.closest('summary')).not.toHaveTextContent('alex');

    fireEvent.click(menuButton);
    const menu = screen.getByRole('group', { name: 'Account menu' });
    expect(within(menu).getByText('alex')).toBeInTheDocument();
    expect(
      within(menu).getByRole('link', { name: 'Account details' }),
    ).toHaveAttribute('href', '/account');
    expect(
      within(menu).getByRole('link', { name: 'Current Cards' }),
    ).toHaveAttribute('href', '/account/current-cards');
    expect(
      within(menu).getByRole('link', { name: 'Bookmarked cards' }),
    ).toHaveAttribute('href', '/bookmarks');
    expect(
      within(menu).queryByText('Everyday Cash Card'),
    ).not.toBeInTheDocument();
    expect(
      within(menu).queryByText('Travel Rewards Card'),
    ).not.toBeInTheDocument();
    expect(
      within(menu).getByRole('button', { name: 'Log out' }),
    ).toBeInTheDocument();
    expect(menu.querySelector('.account-avatar')).toBeInTheDocument();
  });

  it('closes the account menu when clicking outside and lets it reopen', () => {
    const onOutsideClick = vi.fn();
    render(
      <>
        <SiteHeader username="alex" />
        <button onClick={onOutsideClick}>Outside the menu</button>
      </>,
    );

    const menuButton = screen.getByText('Open account menu');
    fireEvent.click(menuButton);
    const menu = screen.getByRole('group', { name: 'Account menu' });
    fireEvent.click(within(menu).getByText('alex'));
    expect(menu).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Outside the menu' }));
    expect(menu).not.toBeVisible();
    expect(onOutsideClick).toHaveBeenCalledOnce();

    fireEvent.click(menuButton);
    expect(menu).toBeVisible();
    fireEvent.click(menuButton);
    expect(menu).not.toBeVisible();
  });

  it('links to the independent current cards page without putting a message in the menu', () => {
    render(<SiteHeader username="alex" />);

    fireEvent.click(screen.getByText('Open account menu'));
    const menu = screen.getByRole('group', { name: 'Account menu' });
    expect(
      within(menu).getByRole('link', { name: 'Current Cards' }),
    ).toHaveAttribute('href', '/account/current-cards');
    expect(
      within(menu).queryByText('No current cards added.'),
    ).not.toBeInTheDocument();
  });
});

it('shows card requests to signed-in users and review only to admins', () => {
  const view = render(<SiteHeader username="alex" />);
  expect(
    screen.getByRole('link', { name: 'Request a card', hidden: true }),
  ).toHaveAttribute('href', '/account/card-requests');
  expect(
    screen.queryByRole('link', { name: 'Review card requests', hidden: true }),
  ).not.toBeInTheDocument();
  view.rerender(<SiteHeader username="alex" isAdmin />);
  expect(
    screen.getByRole('link', { name: 'Review card requests', hidden: true }),
  ).toHaveAttribute('href', '/admin/card-requests');
  view.rerender(<SiteHeader isAdmin />);
  expect(
    screen.queryByRole('link', { name: 'Review card requests', hidden: true }),
  ).not.toBeInTheDocument();
});
