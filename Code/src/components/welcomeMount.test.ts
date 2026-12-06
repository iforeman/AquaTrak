import { describe, it, expect } from "vitest";
import myTanks from "../screens/MyTanks.tsx?raw";
import addTank from "./AddTankDialog.tsx?raw";
import settings from "../screens/Settings.tsx?raw";
import welcome from "./Welcome.tsx?raw";

describe("units welcome mounts (20-issues-01)", () => {

  it("the aquarium list and the add-aquarium dialog never open it", () => {
    expect(myTanks).not.toMatch(/Welcome/);
    expect(addTank).not.toMatch(/Welcome/);
  });

  it("the welcome no longer adds an aquarium", () => {
    expect(welcome).not.toMatch(/AddTankDialog|Add your first aquarium/);
  });

  it("Settings › Unit Settings reopens it with a button", () => {
    expect(settings).toMatch(/import \{ WelcomeDialog \} from ['"]@\/components\/Welcome['"]/);
    expect(settings).toContain("Show the welcome again");
    expect(settings).toMatch(/<WelcomeDialog open=\{welcomeOpen\} onOpenChange=\{setWelcomeOpen\} \/>/);
  });
});
