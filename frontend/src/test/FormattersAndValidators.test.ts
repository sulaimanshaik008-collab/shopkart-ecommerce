import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatDate,
  getDiscountPercent,
  getStockStatus,
  slugify,
} from '../utils/formatters';
import {
  isRequired,
  isValidEmail,
  isValidPassword,
  isValidPhone,
} from '../utils/validators';
import {
  mapCategoryDto,
  mapProductDto,
  mapUserDtoToAuthUser,
} from '../services/mappers';

describe('formatters and inventory/discount helpers', () => {
  it('formats INR amounts with en-IN grouping and currency symbol', () => {
    const formatted = formatCurrency(149999.5);
    expect(formatted).toContain('₹');
    expect(formatted).toContain('1,49,999.50');
  });

  it('formats valid ISO timestamps and passes invalid dates through unchanged', () => {
    expect(formatDate('2026-12-14T10:00:00Z')).toContain('2026');
    expect(formatDate('not-a-date')).toBe('not-a-date');
  });

  it('slugifies headings and computes stock statuses and discount percentages', () => {
    expect(slugify('  Modern Home Craft & Audio!  ')).toBe('modern-home-craft-audio');
    expect(getStockStatus(0)).toBe('OUT_OF_STOCK');
    expect(getStockStatus(5, 10)).toBe('LOW_STOCK');
    expect(getStockStatus(25, 10)).toBe('IN_STOCK');
    expect(getDiscountPercent(750, 1000)).toBe(25);
    expect(getDiscountPercent(1000, 1000)).toBeUndefined();
    expect(getDiscountPercent(1000, undefined)).toBeUndefined();
  });
});

describe('input validators', () => {
  it('validates email, password length, required fields, and phone numbers', () => {
    expect(isValidEmail('aarav.mehta@example.com')).toBe(true);
    expect(isValidEmail('invalid-email')).toBe(false);
    expect(isValidPassword('Secret12')).toBe(true);
    expect(isValidPassword('short')).toBe(false);
    expect(isRequired('  ShopKart  ')).toBe(true);
    expect(isRequired('   ')).toBe(false);
    expect(isValidPhone('+91 98765 43210')).toBe(true);
    expect(isValidPhone('123')).toBe(false);
  });
});

describe('API DTO mappers', () => {
  it('maps backend user roles, numeric IDs, and nullable properties safely', () => {
    const customer = mapUserDtoToAuthUser({
      id: 2,
      fullName: 'Aarav Mehta',
      email: 'aarav.mehta@example.com',
      phone: null,
      avatarUrl: null,
      role: 'ROLE_CUSTOMER',
      status: 'ACTIVE',
      totalOrders: 3,
      totalSpent: 4599,
      createdAt: '2026-12-01T00:00:00Z',
      addresses: [],
    });

    expect(customer.id).toBe('2');
    expect(customer.name).toBe('Aarav Mehta');
    expect(customer.role).toBe('CUSTOMER');
    expect(customer.phone).toBeUndefined();

    const admin = mapUserDtoToAuthUser({
      id: 1,
      fullName: 'Admin User',
      email: 'admin@shopkart.example',
      phone: '+91 99999 00000',
      avatarUrl: null,
      role: 'ROLE_ADMIN',
      status: 'ACTIVE',
      totalOrders: 0,
      totalSpent: 0,
      createdAt: '2026-12-01T00:00:00Z',
      addresses: [],
    });
    expect(admin.role).toBe('ADMIN');

    const category = mapCategoryDto({
      id: 10,
      name: 'Electronics',
      slug: 'electronics',
      description: null,
      imageUrl: 'https://cdn.example/cat.jpg',
      productCount: 12,
      isActive: true,
      createdAt: '2026-12-01T00:00:00Z',
    });
    expect(category.id).toBe('10');
    expect(category.image).toBe('https://cdn.example/cat.jpg');
    expect(category.description).toBe('');

    const product = mapProductDto({
      id: 55,
      sku: 'SK-055',
      name: 'Studio Headphones',
      slug: 'studio-headphones',
      categoryId: 10,
      categoryName: 'Electronics',
      brand: 'Sonic',
      shortDescription: 'Clean audio',
      description: 'Detailed soundstage',
      price: 4999,
      originalPrice: null,
      discountPercent: null,
      rating: 4.7,
      reviewCount: 18,
      stock: 15,
      lowStockThreshold: 5,
      stockStatus: 'IN_STOCK',
      images: [],
      specifications: [],
      isFeatured: true,
      isTrending: false,
      isActive: true,
      createdAt: '2026-12-01T00:00:00Z',
    });
    expect(product.id).toBe('55');
    expect(product.categoryId).toBe('10');
    expect(product.originalPrice).toBeUndefined();
  });
});
