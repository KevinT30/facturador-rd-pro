import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const policy = readFileSync("drizzle/migrations/0002_restrict_profile_reads.sql", "utf8");

describe("Profile read policy", () => {
  it("requires the current user's id for non-administrator reads", () => {
    expect(policy).toMatch(/id\s*=\s*\(select auth\.uid\(\)\)/);
    expect(policy).not.toMatch(/\btrue\b/i);
    expect(policy).toMatch(/TO authenticated/);
  });

  it("retains administrator access for managing users", () => {
    expect(policy).toMatch(/OR\s*\(select public\.has_role\(\(select auth\.uid\(\)\), 'admin'::public\.app_role\)\)/);
    expect(policy.match(/ALTER POLICY/g)).toHaveLength(1);
    expect(policy).toContain('"profiles read" ON public.profiles');
  });
});