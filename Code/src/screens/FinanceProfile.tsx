import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { settingsRepo } from "../lib/repos/settings";
import { parseProfile, PROFILE_KEY, type FinanceProfileData } from "../lib/finance/profile";
import { showMessage } from "../lib/confirm";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { FluidContainer, FormGrid, PageHeader } from "../components/ui/page";

const areaClass = "neu-inset block w-full rounded-[10px] px-3 py-2 text-[var(--neu-text)]";

function ProfileForm({ initial }: { initial: FinanceProfileData }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(false);
  const set = (patch: Partial<FinanceProfileData>) => {
    setForm((f) => ({ ...f, ...patch }));
    setSaved(false);
  };

  const readLogo = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => set({ logo: String(reader.result) });
    reader.onerror = () => void showMessage("Could not read that image.");
    reader.readAsDataURL(file);
  };

  const save = async () => {
    try {
      await settingsRepo.set(PROFILE_KEY, JSON.stringify(form));
      await queryClient.invalidateQueries({ queryKey: ["finance-profile"] });
      setSaved(true);
    } catch (e) {
      await showMessage(e instanceof Error ? e.message : "Failed to save your details");
    }
  };

  const text = (key: "name" | "email" | "phone" | "invoice_prefix", label: string, placeholder?: string) => (
    <div>
      <Label htmlFor={`profile-${key}`}>{label}</Label>
      <Input id={`profile-${key}`} placeholder={placeholder} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </div>
  );
  const area = (key: "address" | "payment_details", label: string) => (
    <div>
      <Label htmlFor={`profile-${key}`}>{label}</Label>
      <textarea id={`profile-${key}`} rows={3} className={areaClass} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </div>
  );

  return (
    <form
      className="neu-raised space-y-3 rounded-[12px] p-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <FormGrid cols={2}>
        {text("name", "Name")}
        {text("email", "Email")}
        {area("address", "Address")}
        {area("payment_details", "Payment details")}
        {text("phone", "Phone")}
        {text("invoice_prefix", "Invoice prefix", "INV")}
        <div className="space-y-2">
          <Label htmlFor="profile-logo">Logo</Label>
          <input id="profile-logo" type="file" accept="image/*" className="block text-sm" onChange={(e) => readLogo(e.target.files?.[0])} />
          {form.logo && (
            <div className="flex items-end gap-3">
              <img src={form.logo} alt="Your logo" className="max-h-[120px]" />
              <Button type="button" variant="outline" size="sm" onClick={() => set({ logo: "" })}>Remove</Button>
            </div>
          )}
        </div>
      </FormGrid>
      <div className="flex items-center gap-3">
        <Button type="submit">Save</Button>
        {saved && <p role="status" className="text-sm text-[var(--neu-text-muted)]">Saved.</p>}
      </div>
    </form>
  );
}

const FinanceProfile = () => {
  const { data, isError } = useQuery({
    queryKey: ["finance-profile"],
    queryFn: async () => parseProfile(await settingsRepo.get(PROFILE_KEY, "{}")),
  });
  return (
    <FluidContainer>
      <PageHeader title="Your details" info="These appear on the invoices you make. They stay on this computer." />
      {isError ? (
        <p className="text-sm text-destructive">Failed to load your details</p>
      ) : data ? (
        <ProfileForm initial={data} />
      ) : (
        <p>Loading your details…</p>
      )}
    </FluidContainer>
  );
};

export default FinanceProfile;
