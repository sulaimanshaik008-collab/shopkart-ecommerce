import '@testing-library/jest-dom/vitest';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { NotFoundPage } from '../pages/customer/NotFoundPage';

function Bomb({ shouldThrow }: { shouldThrow: boolean }): React.ReactElement {
  if (shouldThrow) {
    throw new Error('Synthetic render failure');
  }
  return <p>Recovered UI content</p>;
}

describe('ErrorBoundary and NotFoundPage', () => {
  it('renders friendly 404 navigation links for unmatched routes', () => {
    render(
      <MemoryRouter initialEntries={['/missing-shopkart-route']}>
        <Routes>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Page not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to Home/i })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: /Browse Products/i })).toHaveAttribute('href', '/products');
  });

  it('catches render errors cleanly and allows retrying recovery', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let throwFlag = true;

    function ToggleWrapper() {
      return <Bomb shouldThrow={throwFlag} />;
    }

    render(
      <ErrorBoundary>
        <ToggleWrapper />
      </ErrorBoundary>
    );

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    throwFlag = false;
    fireEvent.click(screen.getByRole('button', { name: /Try Again/i }));
    expect(screen.getByText('Recovered UI content')).toBeInTheDocument();
    consoleSpy.mockRestore();
  });
});
