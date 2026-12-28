import { describe, expect, it } from 'vitest';
import { overlaps, dateOnlyToDay, dayToString, basicAvailableByCategory } from '../lib/inventory';

describe('legacy inventory helpers', () => {
  it('overlap is inclusive', () => {
    expect(overlaps('2027-01-01', '2027-01-03', '2027-01-03', '2027-01-05')).toBe(true);
    expect(overlaps('2027-01-01', '2027-01-02', '2027-01-03', '2027-01-05')).toBe(false);
  });
  it('date day arithmetic round-trips', () => {
    expect(dayToString(dateOnlyToDay('2027-01-01'))).toBe('2027-01-01');
  });
  it('legacy availability counts confirmed order coverage', () => {
    const gear = [{ id: 'g1', category: '机身', status: 'active' }, { id: 'g2', category: '机身', status: 'active' }];
    const orders = [{ id: 'o1', orderNo: 'x', customer: 'c', gearId: 'g1', startDate: '2027-01-01', endDate: '2027-01-02', status: 'confirmed', note: '' }];
    expect(basicAvailableByCategory(gear, orders, '机身', '2027-01-01')).toBe(1);
  });
});
