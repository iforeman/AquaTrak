export const tables = {
  tanks: 'tanks',
  stock: 'stock',
  plantStock: 'plant_stock',
  customKits: 'custom_kits',
  waterReadings: 'water_readings',
  careTasks: 'care_tasks',
  tankEquipment: 'tank_equipment',
  tankSupplies: 'tank_supplies',
  tankLedgerEvents: 'tank_ledger_events',
  settings: 'settings',
  tapReadings: 'tap_readings',
  suppliers: 'suppliers',
  customers: 'customers', // 35-build-01: backed up with the rest
  invoices: 'invoices', // 35-build-01
  expenseCategories: 'expense_categories',
  removalReasons: 'removal_reasons',
  removals: 'removals',
  stripKits: 'strip_kits',
  scapes: 'scapes',
  budgetItems: 'budget_items',
  budgetEntries: 'budget_entries',
  fertRecipes: 'fert_recipes',
  fertPlans: 'fert_plans',
  mySpecies: 'my_species',
  specimenPhotos: 'specimen_photos',
  specimenEdits: 'specimen_edits',
  breedingProjects: 'breeding_projects',
  conditioningLogs: 'conditioning_logs',
  spawningEvents: 'spawning_events',
  clutchesBatches: 'clutches_batches',
  fryFeedingWeaningLogs: 'fry_feeding_weaning_logs',
  cullingDistributionLogs: 'culling_distribution_logs',
  fryGrowthLogs: 'fry_growth_logs',
  speciesSexing: 'species_sexing',
  bapSubmissions: 'bap_submissions',
  financeRules: 'finance_rules',
  statementImports: 'statement_imports',
  categoryBudgets: 'category_budgets',
  contactNotes: 'contact_notes',
  contactReminders: 'contact_reminders',
  invoiceLines: 'invoice_lines',
} as const;

export type TableNames = typeof tables[keyof typeof tables];

export interface Tank {
  id: string;
  name: string;
  tank_kit_id: string;
  plants: string;
  is_quarantine: number; // INTEGER-boolean
  is_breeding: number; // INTEGER-boolean
  filtration_config: string | null;
  ledger_enabled: number; // INTEGER-boolean
  created_at: string;
  updated_at: string;
  tank_type: string | null;
  shape: string | null;
  status: string | null;
  setup_date: string | null;
  supplier_id: number | null;
  price: number | null;
  floor_type: string | null;
  substrate_height_cm: number | null;
  dims_json: string | null;
  vol_total_litres: number | null;
  vol_real_litres: number | null;
  vol_useful_litres: number | null;
  target_ph: number | null;
  target_gh: number | null;
  target_kh: number | null;
  target_temp: number | null;
  description: string | null;
  notes: string | null;
}

export interface Stock {
  tank_id: string;
  fish_id: string;
  qty: number;
  juvenile_qty: number; // INTEGER-boolean (default 0)
  is_juvenile: number; // INTEGER-boolean (default 0)
  unit_cost?: number | null; // null = cost not entered
  supplier_id?: number | null;
  source_url?: string | null;
  expense_category_id?: number | null;
  purchased_iso?: string | null;
  male_qty?: number | null;
  female_qty?: number | null;
}

export interface PlantStock {
  tank_id: string;
  plant_id: string;
  qty: number;
  unit_cost?: number | null; // null = cost not entered
  supplier_id?: number | null;
  source_url?: string | null;
  expense_category_id?: number | null;
  purchased_iso?: string | null;
}

export interface CustomKit {
  kit_id: string;
  brand: string;
  model: string;
  brand_key: string;
  model_key: string;
  litres: number;
  us_gallons: number;
  imperial_gallons: number;
  width_cm: number;
  depth_cm: number;
  height_cm: number;
  footprint_cm2: number;
  bioload_tier: string;
  max_small_fish_conservative: number;
  stocking_guidance: string;
  allow_shrimp: number; // INTEGER-boolean
  allow_small_schooling: number; // INTEGER-boolean
  allow_dwarf_cichlids: number; // INTEGER-boolean
  allow_large_cichlids: number; // INTEGER-boolean
  allow_predators: number; // INTEGER-boolean
  market_availability: string;
  kit_includes: string;
}

export interface WaterReading {
  id: number;
  tank_id: string;
  date_iso: string;
  created_at: string;
  ammonia: number | null;
  nitrite: number | null;
  nitrate: number | null;
  ph: number | null;
  temperature: number | null;
  fish_count: number;
  fish_deaths: number;
  algae_level: number;
  gh: number | null;
  kh: number | null;
  tds: number | null;
  phosphate: number | null;
  chlorine: number | null;
  conductivity: number | null;
  co2: number | null;
  iron: number | null;
  calcium: number | null;
  magnesium: number | null;
  copper: number | null;
  oxygen: number | null;
  salinity: number | null;
  iodine: number | null;
  tested_at?: string | null;
  notes?: string | null;
  tags?: string | null;
}

export interface CareTask {
  id: number;
  tank_id: string;
  task: string;
  frequency: string;
  interval_days: number;
  priority: string;
  notes: string;
  size_band: string;
  created_at: string;
  next_due: string;
  notification_base_id: number;
  notification_count: number;
  repeat_kind?: "days" | "weekly" | "monthly" | "yearly" | null;
  weekdays?: string | null;
  month_day?: number | null;
  year_date?: string | null;
  end_date?: string | null;
  log_kind?: string | null;
}

export interface TankEquipment {
  id: number;
  tank_id: string | null;
  category: string;
  name: string;
  purchase_date_iso: string | null;
  age_months: number | null;
  price_paid: number | null;
  condition: string;
  notes: string;
  created_at: string;
  is_archived: number; // INTEGER-boolean
  last_serviced_iso: string | null;
  qty: number;
}

export interface TankSupply {
  id: number;
  tank_id: string | null;
  category: string;
  product_name: string;
  opened_date_iso: string | null;
  expiry_date_iso: string | null;
  price_paid: number | null;
  notes: string;
  created_at: string;
  is_archived: number; // INTEGER-boolean
  supplier_id: number | null;
  source_url: string | null;
  expense_category_id: number | null;
  quantity_left: number | null;
  quantity_unit: string | null;
  in_stock: number;
}

export interface TankLedgerEvent {
  id: string;
  tank_id: string;
  event_type: string;
  occurred_at: string;
  title: string;
  subtitle: string | null;
  payload_json: string | null;
  photo_path: string | null;
  note: string | null;
  source_type: string | null;
  source_id: string | null;
  created_at: string;
}

export type RemovableDomain = "fauna" | "flora" | "equipment";

export interface Supplier {
  id: number;
  name: string;
  address: string | null;
  address_line2: string | null;
  postal_code: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  url: string | null;
  contact: string | null;
  notes: string | null;
  hidden: number; // INTEGER-boolean soft delete
  created_at: string;
  updated_at: string;
}
export type Customer = Supplier;

export interface ExpenseCategory {
  id: number;
  name: string;
  sort: number;
}

export interface RemovalReason {
  id: number;
  applies_to: RemovableDomain;
  name: string;
  sort: number;
}

export interface Removal {
  id: number;
  tank_id: string | null;
  item_type: RemovableDomain;
  item_ref: string | null;
  name: string | null;
  quantity: number;
  reason_id: number | null;
  note: string | null;
  removed_iso: string;
  created_at: string;
}

export type TapKind = "tap" | "tap_24h";

export interface TapReading {
  id: number;
  kind: TapKind;
  date_iso: string;
  ammonia: number | null;
  nitrite: number | null;
  nitrate: number | null;
  ph: number | null;
  kh: number | null;
  gh: number | null;
  created_at: string;
}