export interface FinanceProfileData {
  name: string;
  address: string;
  email: string;
  phone: string;
  payment_details: string;
  invoice_prefix: string;
  logo: string; // data URL, or ""
}

export const PROFILE_KEY = "finance.profile";

const EMPTY: FinanceProfileData = {
  name: "", address: "", email: "", phone: "", payment_details: "", invoice_prefix: "", logo: "",
};

export function parseProfile(raw: string): FinanceProfileData {
  try {
    return { ...EMPTY, ...(JSON.parse(raw) as Partial<FinanceProfileData> | null) };
  } catch {
    return EMPTY;
  }
}
