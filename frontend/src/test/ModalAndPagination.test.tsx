import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Modal } from '../components/common/Modal';
import { Pagination } from '../components/common/Pagination';

describe('Modal behavior and body scroll lock', () => {
  it('closes on Escape key and backdrop click while locking body overflow', () => {
    const onClose = vi.fn();
    document.body.style.overflow = 'auto';

    const { rerender } = render(
      <Modal isOpen title="Order Details" description="Check shipment" onClose={onClose}>
        <p>Inner modal content</p>
      </Modal>
    );

    expect(document.body.style.overflow).toBe('hidden');
    const dialog = screen.getByRole('dialog');

    fireEvent.click(screen.getByText('Inner modal content'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);

    rerender(
      <Modal isOpen={false} title="Order Details" onClose={onClose}>
        <p>Inner modal content</p>
      </Modal>
    );
    expect(document.body.style.overflow).toBe('auto');
  });
});

describe('Pagination controls', () => {
  it('hides when totalPages is 1 and enforces boundary disabled states', () => {
    const onPageChange = vi.fn();
    const { container, rerender } = render(
      <Pagination currentPage={1} totalPages={1} onPageChange={onPageChange} />
    );
    expect(container.firstChild).toBeNull();

    rerender(<Pagination currentPage={1} totalPages={3} onPageChange={onPageChange} />);
    expect(screen.getByLabelText('Previous page')).toBeDisabled();
    expect(screen.getByLabelText('Next page')).not.toBeDisabled();
    expect(screen.getByText('1')).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByText('2'));
    expect(onPageChange).toHaveBeenCalledWith(2);

    fireEvent.click(screen.getByLabelText('Next page'));
    expect(onPageChange).toHaveBeenCalledWith(2);

    rerender(<Pagination currentPage={3} totalPages={3} onPageChange={onPageChange} />);
    expect(screen.getByLabelText('Next page')).toBeDisabled();
    expect(screen.getByLabelText('Previous page')).not.toBeDisabled();
  });
});
