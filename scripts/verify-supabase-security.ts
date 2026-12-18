import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !publishableKey || !serviceKey) throw new Error("Supabase-miljövariabler saknas.");

const runId = randomUUID().replaceAll("-", "");
const workspaceId = "31a188dc-4da3-4f4e-9dcf-bca0832e3b24";
const brandId = "884e1a58-f8a9-4bf8-ac0f-1e287a2e8dd8";
const testWorkspaceId = randomUUID();
const storagePath = `${workspaceId}/security-test/${runId}.png`;
const password = `${randomBytes(24).toString("base64url")}Aa1!`;
const service = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const anon = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
let userA: User | null = null;
let userB: User | null = null;
let unexpectedSignupUser: User | null = null;

function client() {
  assert(url && publishableKey);
  return createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function createTestUser(label: string) {
  const result = await service.auth.admin.createUser({
    email: `security-${label}-${runId}@example.com`,
    password,
    email_confirm: true,
    user_metadata: { display_name: `Security Test ${label}` },
  });
  if (result.error) throw result.error;
  return result.data.user;
}

async function signIn(api: SupabaseClient, user: User) {
  const result = await api.auth.signInWithPassword({ email: user.email!, password });
  if (result.error) throw result.error;
}

try {
  const signup = await anon.auth.signUp({ email: `public-signup-${runId}@example.com`, password });
  unexpectedSignupUser = signup.data.user;
  assert(signup.error, "Publik sign-up måste vara avstängd.");
  console.log("PASS public signup disabled");

  const anonRead = await anon.from("brands").select("id");
  assert(anonRead.error, "Anon får inte kunna läsa brands.");
  console.log("PASS anonymous table access denied");

  userA = await createTestUser("member");
  userB = await createTestUser("outsider");
  const profileRows = await service.from("profiles").select("id").in("id", [userA.id, userB.id]);
  if (profileRows.error) throw profileRows.error;
  assert.equal(profileRows.data.length, 2, "Auth-triggern ska skapa båda profilerna.");
  console.log("PASS Auth profile trigger");

  const createWorkspace = await service.from("workspaces").insert({ id: testWorkspaceId, name: "Security Test Workspace", slug: `security-${runId}` });
  if (createWorkspace.error) throw createWorkspace.error;
  const memberships = await service.from("workspace_members").insert([
    { workspace_id: workspaceId, user_id: userA.id, role: "reviewer" },
    { workspace_id: testWorkspaceId, user_id: userB.id, role: "owner" },
  ]);
  if (memberships.error) throw memberships.error;

  const member = client();
  const outsider = client();
  await Promise.all([signIn(member, userA), signIn(outsider, userB)]);
  console.log("PASS password authentication");

  const ownBrand = await member.from("brands").select("id").eq("id", brandId);
  if (ownBrand.error) throw ownBrand.error;
  assert.equal(ownBrand.data.length, 1, "Workspace-medlemmen ska se Spendly.");
  const hiddenBrand = await outsider.from("brands").select("id").eq("id", brandId);
  if (hiddenBrand.error) throw hiddenBrand.error;
  assert.equal(hiddenBrand.data.length, 0, "Annan workspace får inte se Spendly.");
  console.log("PASS cross-workspace reads isolated");

  const crossWorkspaceInsert = await outsider.from("media_assets").insert({
    workspace_id: workspaceId,
    brand_id: brandId,
    uploaded_by: userB.id,
    kind: "image",
    storage_bucket: "media-originals",
    storage_path: `${workspaceId}/forbidden/${runId}.png`,
    original_filename: "forbidden.png",
    mime_type: "image/png",
    bytes: 68,
  });
  assert(crossWorkspaceInsert.error, "Cross-workspace insert måste nekas.");
  console.log("PASS cross-workspace writes denied");

  const spoofedAudit = await member.from("audit_logs").insert({
    workspace_id: workspaceId,
    actor_id: userB.id,
    action: "security_test",
    entity_type: "test",
  });
  assert(spoofedAudit.error, "Actor spoofing måste nekas.");
  console.log("PASS actor spoofing denied");

  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nWQAAAAASUVORK5CYII=", "base64");
  const upload = await member.storage.from("media-originals").upload(storagePath, png, { contentType: "image/png", upsert: false });
  if (upload.error) throw upload.error;
  const memberDownload = await member.storage.from("media-originals").download(storagePath);
  if (memberDownload.error) throw memberDownload.error;
  const outsiderDownload = await outsider.storage.from("media-originals").download(storagePath);
  assert(outsiderDownload.error, "Annan workspace får inte läsa originalet.");
  console.log("PASS private Storage reads isolated");

  const overwrite = await member.storage.from("media-originals").upload(storagePath, png, { contentType: "image/png", upsert: true });
  assert(overwrite.error, "Klienten får inte skriva över originalet.");
  await member.storage.from("media-originals").remove([storagePath]);
  const afterRemoveAttempt = await member.storage.from("media-originals").download(storagePath);
  assert.equal(afterRemoveAttempt.error, null, "Originalet måste finnas kvar efter klientens delete-försök.");
  console.log("PASS original media immutable to clients");

  const serviceRead = await service.from("brands").select("id").eq("id", brandId).single();
  if (serviceRead.error) throw serviceRead.error;
  console.log("PASS service role backend access");
} finally {
  await service.storage.from("media-originals").remove([storagePath]);
  await service.from("workspaces").delete().eq("id", testWorkspaceId);
  for (const user of [userA, userB, unexpectedSignupUser]) {
    if (user) await service.auth.admin.deleteUser(user.id);
  }
}
