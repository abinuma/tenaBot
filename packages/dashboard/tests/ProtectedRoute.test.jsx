import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { useAuth, navigate } = vi.hoisted(() => ({
  useAuth: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('../src/context/AuthContext.jsx', () => ({ useAuth }));
vi.mock('react-router-dom', async () => {
  const React = await import('react');
  return {
    Navigate: props => {
      navigate(props);
      return React.createElement('div', { 'data-destination': props.to }, 'Redirecting');
    },
    Outlet: () => React.createElement('div', null, 'Protected content'),
    useLocation: () => ({ pathname: '/content', search: '?page=2', hash: '' }),
  };
});

const { default: ProtectedRoute } = await import('../src/components/layout/ProtectedRoute.jsx');

describe('ProtectedRoute sign-in redirect', () => {
  beforeEach(() => {
    useAuth.mockReturnValue({ isAuthenticated: false, isLoading: false, roles: [] });
  });

  it('redirects unauthenticated visitors to sign in and remembers their destination', () => {
    const markup = renderToStaticMarkup(createElement(ProtectedRoute));

    expect(markup).toContain('data-destination="/login"');
    expect(navigate).toHaveBeenCalledWith({
      to: '/login',
      replace: true,
      state: { from: { pathname: '/content', search: '?page=2', hash: '' } },
    });
  });
});
