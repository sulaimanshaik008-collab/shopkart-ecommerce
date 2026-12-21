import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { StoreDataContext, StoreDataContextValue } from '../contexts/StoreDataContext';
import { HeroBanner } from '../components/customer/HeroBanner';
import { HERO_ADVERTISEMENTS } from '../data/advertisements';

const mockStoreValue: StoreDataContextValue = {
  products: [],
  categories: [
    {
      id: '10',
      name: 'Electronics',
      slug: 'electronics',
      description: 'Gadgets',
      image: '',
      productCount: 4,
      isActive: true,
    },
    {
      id: '20',
      name: 'Home Appliances',
      slug: 'home-appliances',
      description: 'Home',
      image: '',
      productCount: 2,
      isActive: true,
    },
  ],
  categoriesLoading: false,
  categoriesError: null,
  productsLoading: false,
  productsError: null,
  reloadCatalog: vi.fn(),
  customers: [],
  orders: [],
  addProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
  updateProductStock: vi.fn(),
  addCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  updateOrderStatus: vi.fn(),
  placeDemoOrder: vi.fn(),
};

function renderHeroBanner() {
  return render(
    <MemoryRouter>
      <StoreDataContext.Provider value={mockStoreValue}>
        <HeroBanner />
      </StoreDataContext.Provider>
    </MemoryRouter>
  );
}

function getSelectedTabIndex(): number {
  const tabs = screen.getAllByRole('tab');
  return tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
}

function installMatchMediaMock(matchesReducedMotion: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)' ? matchesReducedMotion : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('HeroBanner automatic advertisement carousel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    installMatchMediaMock(false);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('auto-advances slides right-to-left every 4.5s and loops continuously', () => {
    renderHeroBanner();

    const track = screen.getByTestId('hero-carousel-track');
    expect(getSelectedTabIndex()).toBe(0);
    expect(track.style.transform).toContain('-100%');

    // Advance 4.5s -> moves from slide 0 to slide 1
    act(() => {
      vi.advanceTimersByTime(4500);
    });
    expect(getSelectedTabIndex()).toBe(1);
    expect(track.style.transform).toContain('-200%');

    // Advance through remaining slides and wrap past the last slide back to index 0
    act(() => {
      vi.advanceTimersByTime(4500 * 3);
    });
    expect(getSelectedTabIndex()).toBe(0);

    // Wait boundary snap timer so clone normalizes cleanly to index 1 (-100%)
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(getSelectedTabIndex()).toBe(0);
    expect(track.style.transform).toContain('-100%');
  });

  it('supports next/previous buttons, pagination dots, and infinite reverse wrap', () => {
    renderHeroBanner();

    const prevButton = screen.getByRole('button', { name: 'Previous advertisement' });
    const nextButton = screen.getByRole('button', { name: 'Next advertisement' });

    // Previous on slide 0 wraps seamlessly to the last slide
    fireEvent.click(prevButton);
    expect(getSelectedTabIndex()).toBe(HERO_ADVERTISEMENTS.length - 1);

    // Next on last slide wraps seamlessly back to slide 0
    act(() => {
      vi.advanceTimersByTime(600);
    });
    fireEvent.click(nextButton);
    expect(getSelectedTabIndex()).toBe(0);

    // Click pagination dot directly for Slide 3 (index 2)
    const tabs = screen.getAllByRole('tab');
    fireEvent.click(tabs[2]);
    expect(getSelectedTabIndex()).toBe(2);
  });

  it('pauses auto-advance on mouse hover and resumes when mouse leaves', () => {
    renderHeroBanner();

    const carousel = screen.getByRole('region', { name: 'Promotional advertisements' });
    expect(getSelectedTabIndex()).toBe(0);

    fireEvent.mouseEnter(carousel);
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(getSelectedTabIndex()).toBe(0);

    fireEvent.mouseLeave(carousel);
    act(() => {
      vi.advanceTimersByTime(4500);
    });
    expect(getSelectedTabIndex()).toBe(1);
  });

  it('supports keyboard ArrowRight/ArrowLeft and mobile touch swipe gestures', () => {
    renderHeroBanner();

    const carousel = screen.getByRole('region', { name: 'Promotional advertisements' });

    fireEvent.keyDown(carousel, { key: 'ArrowRight' });
    expect(getSelectedTabIndex()).toBe(1);

    fireEvent.keyDown(carousel, { key: 'ArrowLeft' });
    expect(getSelectedTabIndex()).toBe(0);

    // Swipe left (right-to-left) advances to slide 1
    fireEvent.touchStart(carousel, { touches: [{ clientX: 280 }] });
    fireEvent.touchEnd(carousel, { changedTouches: [{ clientX: 160 }] });
    expect(getSelectedTabIndex()).toBe(1);

    // Swipe right returns to slide 0
    fireEvent.touchStart(carousel, { touches: [{ clientX: 120 }] });
    fireEvent.touchEnd(carousel, { changedTouches: [{ clientX: 240 }] });
    expect(getSelectedTabIndex()).toBe(0);
  });

  it('respects prefers-reduced-motion and clears timers cleanly on unmount', () => {
    installMatchMediaMock(true);
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');

    const { unmount } = renderHeroBanner();

    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(getSelectedTabIndex()).toBe(0);

    // Manual button navigation still works with reduced motion
    fireEvent.click(screen.getByRole('button', { name: 'Next advertisement' }));
    expect(getSelectedTabIndex()).toBe(1);

    unmount();
    expect(clearIntervalSpy).toHaveBeenCalledTimes(0);

    // Verify mounted active interval is cleared on unmount when reduced motion is off
    installMatchMediaMock(false);
    const activeMount = renderHeroBanner();
    activeMount.unmount();
    expect(clearIntervalSpy).toHaveBeenCalled();
  });
});
