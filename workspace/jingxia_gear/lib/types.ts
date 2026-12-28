export type Role = 'assistant' | 'keeper' | 'viewer';

export interface PublicUser {
  username: string;
  name: string;
  role: Role;
}

export interface GearRow {
  id: string;
  serialNo: string;
  name: string;
  category: string;
  status: string;
}

export interface DirectOrderRow {
  id: string;
  orderNo: string;
  customer: string;
  gearId: string;
  startDate: string;
  endDate: string;
  status: string;
  note: string;
}

export interface MaintenanceRow {
  id: string;
  gearId: string;
  startDate: string;
  endDate: string;
  reason: string;
}
