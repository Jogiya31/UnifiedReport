export type ReportTab = 'overview' | 'national' | 'state' | 'district' | 'other';

export type PeriodicityType =
  | 'Daily'
  | 'Weekly'
  | 'Monthly'
  | 'Quarterly'
  | 'Half Yearly'
  | 'Yearly';

export type GranularityType = 'National' | 'State' | 'District';

export type KpiValueKind = 'Numerical' | 'Currency' | 'Percent';

export type StateChartGroup =
  | 'Numerical'
  | 'Currency'
  | 'Percent'
  | 'EmploymentNo'
  | 'EmploymentDays';

export interface KpiItem {
  id: string;
  name: string;
  kpiCategory: 'Base KPI' | 'Derived KPI';
  dataTimeRange: string;
  unit: string;
  value: number;
  kind: KpiValueKind;
  stateGroup?: StateChartGroup;
  dynDistLabel?: string;
  valueType: 'Cumulative' | 'Incremental' | 'Snapshot';
  frequency: PeriodicityType;
  isBeneficiary: boolean;
  isCritical: boolean;
  isSectoral: boolean;
  isTarget: boolean;
  isGender: boolean;
  genderGroup?: 'Completed Houses' | 'Sanctioned Houses' | 'Beneficiaries';
  genderTag?: 'Male' | 'Female' | 'Transgender';
  isSocial: boolean;
  socialGroup?: 'Active Workers' | 'Employment Generated (in PersonDays)' | 'Completed Houses';
  socialTag?: 'SC Category' | 'ST Category';
}

export interface SchemeEntry {
  id: string;
  name: string;
  sector: string;
  ministry: string;
  department: string;
  granularity: GranularityType;
  periodicity: PeriodicityType;
  dgqiSchemeScore: number;
  dgqiMinistryScore: number;
  kpis: KpiItem[];
}

export interface StateBreakdown {
  id: string;
  name: string;
  shareFactor: number;
  performanceFactor: number;
  dgqiScore: number;
}

export interface DistrictBreakdown {
  id: string;
  name: string;
  stateId: string;
  stateName: string;
  isAspirational: boolean;
  shareFactor: number;
  performanceFactor: number;
}

export interface OverviewFilterState {
  periodicity: 'All' | PeriodicityType;
  granularity: 'All' | GranularityType;
  sector: 'All' | string;
  department: 'All' | string;
  beneficiaryKpi: 'All' | 'Beneficiary KPIs' | 'Non-Beneficiary KPIs';
  criticalKpi: 'All' | 'Critical KPIs' | 'Non-Critical KPIs';
  sectoralKpi: 'All' | 'Sectoral KPIs' | 'Non-Sectoral KPIs';
  targetKpi: 'All' | 'Target KPIs' | 'Non-Target KPIs';
}

export interface SchemeKpiFilterState {
  periodicity: 'All' | PeriodicityType;
  beneficiaryKpi: 'All' | 'Beneficiary KPIs' | 'Non-Beneficiary KPIs';
  criticalKpi: 'All' | 'Critical KPIs' | 'Non-Critical KPIs';
  sectoralKpi: 'All' | 'Sectoral KPIs' | 'Non-Sectoral KPIs';
  targetKpi: 'All' | 'Target KPIs' | 'Non-Target KPIs';
}
