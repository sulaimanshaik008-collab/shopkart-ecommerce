import React, { useState } from 'react';
import { CheckCircle2, Edit3, MapPin, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { AddressType, CustomerAddress } from '../../types';
import { IS_MOCK_MODE, normalizeAxiosError } from '../../services/apiClient';
import { addressService, SaveAddressPayload } from '../../services/addressService';
import { isRequired, isValidPhone } from '../../utils/validators';
import { Button, Input, Modal } from '../common';

export interface AddressBookSectionProps {
  addresses: CustomerAddress[];
  defaultRecipientName: string;
  isLoading: boolean;
  error: string | null;
  onRefresh: () => Promise<void>;
}

interface AddressFormErrors {
  recipientName?: string;
  phone?: string;
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

const EMPTY_FORM: SaveAddressPayload = {
  recipientName: '',
  phone: '',
  street: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
  addressType: 'HOME',
  isDefault: false,
};

export const AddressBookSection: React.FC<AddressBookSectionProps> = ({
  addresses,
  defaultRecipientName,
  isLoading,
  error,
  onRefresh,
}) => {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<SaveAddressPayload>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<AddressFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deletingAddress, setDeletingAddress] = useState<CustomerAddress | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, recipientName: defaultRecipientName, isDefault: addresses.length === 0 });
    setFormErrors({});
    setSubmitError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (addr: CustomerAddress) => {
    setEditingId(addr.id ?? null);
    setForm({
      recipientName: addr.recipientName || defaultRecipientName,
      phone: addr.phone || '',
      street: addr.street,
      addressLine2: addr.addressLine2 || '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country,
      addressType: addr.addressType || 'HOME',
      isDefault: Boolean(addr.isDefault),
    });
    setFormErrors({});
    setSubmitError(null);
    setIsFormOpen(true);
  };

  const validate = (): boolean => {
    const next: AddressFormErrors = {};
    if (!isRequired(form.recipientName)) next.recipientName = 'Recipient name is required.';
    if (!isRequired(form.phone) || !isValidPhone(form.phone)) {
      next.phone = 'Valid phone number is required.';
    }
    if (!isRequired(form.street)) next.street = 'Address line 1 is required.';
    if (!isRequired(form.city)) next.city = 'City is required.';
    if (!isRequired(form.state)) next.state = 'State is required.';
    if (!isRequired(form.postalCode) || !/^[A-Za-z0-9\s-]{4,12}$/.test(form.postalCode.trim())) {
      next.postalCode = 'Valid postal code (4-12 characters) is required.';
    }
    if (!isRequired(form.country)) next.country = 'Country is required.';
    setFormErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSaving || IS_MOCK_MODE) return;
    setSubmitError(null);
    setActionFeedback(null);
    setActionError(null);
    if (!validate()) return;

    setIsSaving(true);
    try {
      if (editingId) {
        await addressService.updateAddress(editingId, form);
        setActionFeedback('Address updated.');
      } else {
        await addressService.createAddress(form);
        setActionFeedback('New address added to your address book.');
      }
      setIsFormOpen(false);
      await onRefresh();
    } catch (err) {
      const normalized = normalizeAxiosError(err);
      setSubmitError(normalized.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (addressId: string) => {
    if (IS_MOCK_MODE || settingDefaultId) return;
    setSettingDefaultId(addressId);
    setActionFeedback(null);
    setActionError(null);
    try {
      await addressService.setDefaultAddress(addressId);
      setActionFeedback('Default delivery address updated.');
      await onRefresh();
    } catch (err) {
      setActionError(normalizeAxiosError(err).message);
    } finally {
      setSettingDefaultId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingAddress?.id || isDeleting || IS_MOCK_MODE) return;
    setIsDeleting(true);
    setActionFeedback(null);
    setActionError(null);
    try {
      await addressService.deleteAddress(deletingAddress.id);
      setDeletingAddress(null);
      setActionFeedback('Address deleted.');
      await onRefresh();
    } catch (err) {
      setActionError(normalizeAxiosError(err).message);
      setDeletingAddress(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#111827]">Saved Addresses</h2>
        <div className="flex items-center gap-2">
          {isLoading && <span className="text-xs text-[#6B7280]">Loading...</span>}
          {!IS_MOCK_MODE && (
            <Button
              variant="outline"
              size="sm"
              onClick={openCreateModal}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Add Address
            </Button>
          )}
        </div>
      </div>

      {actionFeedback && (
        <div
          role="status"
          className="mt-3 flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-xs font-medium text-[#15803D]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="mt-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
        >
          {actionError}
        </div>
      )}

      {error ? (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#B45309]"
        >
          <span>{error}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void onRefresh()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Retry
          </Button>
        </div>
      ) : addresses.length === 0 ? (
        <p className="mt-3 text-xs text-[#4B5563]">
          No saved addresses on file. Add one here or enter a shipping address during checkout.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {addresses.map((addr, idx) => (
            <li
              key={addr.id ?? idx}
              className="rounded-xl border border-gray-200 bg-[#F9FAFB] p-4 text-[13px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-[#111827]">
                  <MapPin className="h-4 w-4 text-[#4F46E5]" />
                  <span>{addr.recipientName || defaultRecipientName}</span>
                  {addr.addressType && (
                    <span className="rounded bg-gray-200 px-2 py-0.5 text-xs font-semibold text-[#374151]">
                      {addr.addressType}
                    </span>
                  )}
                </span>
                {addr.isDefault && (
                  <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-xs font-semibold text-[#4338CA]">
                    Default
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-[#4B5563]">
                {addr.street}
                {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}, {addr.city},{' '}
                {addr.state} {addr.postalCode}
              </p>
              <p className="mt-0.5 text-[#4B5563]">
                {addr.country}
                {addr.phone ? ` • ${addr.phone}` : ''}
              </p>
              {!IS_MOCK_MODE && addr.id && (
                <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-gray-200 pt-2.5">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      disabled={settingDefaultId === addr.id}
                      onClick={() => void handleSetDefault(addr.id!)}
                      className="min-h-10 rounded-lg px-2 text-xs font-semibold text-[#4338CA] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] disabled:opacity-50"
                    >
                      {settingDefaultId === addr.id ? 'Updating...' : 'Set Default'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditModal(addr)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#374151] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingAddress(addr)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[#B91C1C] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Add / Edit Address Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => {
          if (!isSaving) setIsFormOpen(false);
        }}
        preventClose={isSaving}
        title={editingId ? 'Edit Saved Address' : 'Add Delivery Address'}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsFormOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" form="address-book-form" isLoading={isSaving}>
              {editingId ? 'Save Changes' : 'Save Address'}
            </Button>
          </>
        }
      >
        <form
          id="address-book-form"
          onSubmit={(e) => void handleSave(e)}
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
        >
          {submitError && (
            <div
              role="alert"
              className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]"
            >
              {submitError}
            </div>
          )}
          <Input
            label="Recipient Full Name"
            required
            value={form.recipientName}
            onChange={(e) => setForm((p) => ({ ...p, recipientName: e.target.value }))}
            error={formErrors.recipientName}
          />
          <Input
            label="Phone Number"
            required
            value={form.phone}
            onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            error={formErrors.phone}
          />
          <div className="sm:col-span-2">
            <Input
              label="Address Line 1"
              required
              value={form.street}
              onChange={(e) => setForm((p) => ({ ...p, street: e.target.value }))}
              error={formErrors.street}
            />
          </div>
          <div className="sm:col-span-2">
            <Input
              label="Address Line 2 (Optional)"
              value={form.addressLine2 || ''}
              onChange={(e) => setForm((p) => ({ ...p, addressLine2: e.target.value }))}
              placeholder="Apartment, floor, landmark"
            />
          </div>
          <Input
            label="City"
            required
            value={form.city}
            onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
            error={formErrors.city}
          />
          <Input
            label="State / Province"
            required
            value={form.state}
            onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
            error={formErrors.state}
          />
          <Input
            label="Postal Code"
            required
            value={form.postalCode}
            onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
            error={formErrors.postalCode}
          />
          <Input
            label="Country"
            required
            value={form.country}
            onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
            error={formErrors.country}
          />
          <div>
            <label htmlFor="address-type-select" className="mb-1.5 block text-sm font-medium text-[#1F2937]">
              Address Type
            </label>
            <select
              id="address-type-select"
              value={form.addressType || 'HOME'}
              onChange={(e) => setForm((p) => ({ ...p, addressType: e.target.value as AddressType }))}
              className="sk-select w-full"
            >
              <option value="HOME">Home</option>
              <option value="WORK">Work</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-[#1F2937]">
            <input
              type="checkbox"
              checked={Boolean(form.isDefault)}
              onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
              className="h-4 w-4 rounded border-gray-300 text-[#4F46E5]"
            />
            <span>Set as default delivery address</span>
          </label>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <Modal
        isOpen={Boolean(deletingAddress)}
        onClose={() => {
          if (!isDeleting) setDeletingAddress(null);
        }}
        title="Delete Saved Address?"
        description="Addresses linked to active orders cannot be deleted; historical order snapshots remain intact."
        size="sm"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDeletingAddress(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleConfirmDelete()}
              isLoading={isDeleting}
            >
              Confirm Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#4B5563]">
          Delete{' '}
          <strong className="text-[#111827]">
            {deletingAddress?.recipientName} — {deletingAddress?.street}
          </strong>
          ?
        </p>
      </Modal>
    </section>
  );
};
