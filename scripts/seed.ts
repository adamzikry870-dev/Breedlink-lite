/**
 * Seeds the BreedLink Lite demo data using the service role key.
 * Run locally with: npm run seed
 * Never expose SUPABASE_SERVICE_ROLE_KEY to the client.
 */
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

type Account = {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  role: "owner" | "admin";
};

const ACCOUNTS: Account[] = [
  {
    email: "judge@breedlink.example.com",
    password: "Judge1234!",
    fullName: "Hackathon Judge",
    phone: "+60 11-234 5678",
    role: "owner",
  },
  {
    email: "admin@breedlink.example.com",
    password: "Admin1234!",
    fullName: "BreedLink Admin",
    phone: "+60 12-345 6789",
    role: "admin",
  },
  {
    email: "aisyah@breedlink.example.com",
    password: "Demo1234!",
    fullName: "Nur Aisyah",
    phone: "+60 13-444 5555",
    role: "owner",
  },
  {
    email: "mei@breedlink.example.com",
    password: "Demo1234!",
    fullName: "Tan Mei Ling",
    phone: "+60 17-888 9999",
    role: "owner",
  },
  {
    email: "farid@breedlink.example.com",
    password: "Demo1234!",
    fullName: "Ahmad Farid",
    phone: "+60 19-222 3333",
    role: "owner",
  },
];

type SeedCat = {
  ownerEmail: string;
  name: string;
  breed: string;
  sex: "male" | "female";
  birthDate: string;
  city: string;
  state: string;
  description: string;
  photo: string;
  status: "pending" | "verified" | "rejected";
};

const CATS: SeedCat[] = [
  { ownerEmail: "aisyah@breedlink.example.com", name: "Mochi", breed: "Persian", sex: "male", birthDate: "2023-03-14", city: "Kuala Lumpur", state: "Kuala Lumpur", description: "Calm, indoor-only, fully vaccinated at Klinik Haiwan Damai. Great with other cats.", photo: "mochi", status: "verified" },
  { ownerEmail: "aisyah@breedlink.example.com", name: "Nala", breed: "Persian", sex: "female", birthDate: "2023-06-02", city: "Kuala Lumpur", state: "Kuala Lumpur", description: "Playful and gentle. Vet-checked every six months.", photo: "nala", status: "verified" },
  { ownerEmail: "aisyah@breedlink.example.com", name: "Simba", breed: "British Shorthair", sex: "male", birthDate: "2022-11-20", city: "Kuala Lumpur", state: "Kuala Lumpur", description: "Chunky, healthy boy. His previous litter had no complications.", photo: "simba", status: "verified" },
  { ownerEmail: "aisyah@breedlink.example.com", name: "Luna", breed: "Ragdoll", sex: "female", birthDate: "2024-01-09", city: "Kuala Lumpur", state: "Kuala Lumpur", description: "Sweet-natured ragdoll looking for her first match.", photo: "luna", status: "pending" },
  { ownerEmail: "mei@breedlink.example.com", name: "Oliver", breed: "Maine Coon", sex: "male", birthDate: "2022-08-17", city: "Petaling Jaya", state: "Selangor", description: "Big, fluffy, and calm. Certificate from Klinik Veterinar Ara.", photo: "oliver", status: "verified" },
  { ownerEmail: "mei@breedlink.example.com", name: "Chloe", breed: "Maine Coon", sex: "female", birthDate: "2022-09-30", city: "Petaling Jaya", state: "Selangor", description: "Gentle giantess, excellent health record.", photo: "chloe", status: "verified" },
  { ownerEmail: "mei@breedlink.example.com", name: "Milo", breed: "Siamese", sex: "male", birthDate: "2023-12-05", city: "Shah Alam", state: "Selangor", description: "Talkative and affectionate. Vaccinated this January.", photo: "milo", status: "verified" },
  { ownerEmail: "mei@breedlink.example.com", name: "Cleo", breed: "Domestic Shorthair", sex: "female", birthDate: "2024-02-21", city: "Shah Alam", state: "Selangor", description: "Rescued as a kitten, now healthy and loving.", photo: "cleo", status: "pending" },
  { ownerEmail: "farid@breedlink.example.com", name: "Tigger", breed: "Bengal", sex: "male", birthDate: "2023-04-12", city: "Ipoh", state: "Perak", description: "Energetic bengal with a spotless vet record from Ipoh ville.", photo: "tigger", status: "verified" },
  { ownerEmail: "farid@breedlink.example.com", name: "Bella", breed: "Bengal", sex: "female", birthDate: "2023-05-28", city: "Ipoh", state: "Perak", description: "Beautiful rosettes, friendly with people and cats.", photo: "bella", status: "verified" },
  { ownerEmail: "farid@breedlink.example.com", name: "Felix", breed: "Persian", sex: "male", birthDate: "2022-06-15", city: "George Town", state: "Penang", description: "Show-quality coat, calm temperament, fully vaccinated.", photo: "felix", status: "verified" },
  { ownerEmail: "farid@breedlink.example.com", name: "Daisy", breed: "Ragdoll", sex: "female", birthDate: "2023-10-03", city: "George Town", state: "Penang", description: "Softest fur on the island. Health-checked monthly.", photo: "daisy", status: "verified" },
];

async function main() {
  console.log("Clearing existing seed data…");
  await supabase.from("match_requests").delete().neq("id", randomUUID());
  await supabase.from("cats").delete().neq("id", randomUUID());
  const { data: users } = await supabase.auth.admin.listUsers({ perPage: 200 });
  for (const user of users?.users ?? []) {
    if (user.email?.endsWith("@breedlink.example.com")) {
      await supabase.auth.admin.deleteUser(user.id);
    }
  }

  const userIds = new Map<string, string>();

  console.log("Creating accounts…");
  for (const account of ACCOUNTS) {
    const { data, error } = await supabase.auth.admin.createUser({
      email: account.email,
      password: account.password,
      email_confirm: true,
      user_metadata: { full_name: account.fullName },
    });
    if (error) throw new Error(`Failed to create ${account.email}: ${error.message}`);
    userIds.set(account.email, data.user.id);

    // The signup trigger already inserted an owner-role row; the role-guard
    // trigger blocks UPDATEs that change role, so replace the row instead.
    await supabase.from("profiles").delete().eq("id", data.user.id);
    const { error: profileError } = await supabase.from("profiles").insert({
      id: data.user.id,
      full_name: account.fullName,
      phone: account.phone,
      role: account.role,
    });
    if (profileError) throw new Error(`Failed to profile ${account.email}: ${profileError.message}`);
  }

  console.log("Uploading certificate placeholders…");
  const adminId = userIds.get("admin@breedlink.example.com")!;
  const certPath = `${adminId}/cert-seed.svg`;
  const { error: certError } = await supabase.storage
    .from("vaccination-certs")
    .upload(certPath, await readFile("public/cats/mochi.svg"), {
      upsert: true,
      contentType: "image/svg+xml",
    });
  if (certError) throw new Error(`Certificate upload failed: ${certError.message}`);

  console.log("Creating cats…");
  const catIds = new Map<string, string>();
  for (const seed of CATS) {
    const ownerId = userIds.get(seed.ownerEmail)!;
    const { data, error } = await supabase
      .from("cats")
      .insert({
        owner_id: ownerId,
        name: seed.name,
        breed: seed.breed,
        sex: seed.sex,
        birth_date: seed.birthDate,
        city: seed.city,
        state: seed.state,
        description: seed.description,
        photo_url: `/cats/${seed.photo}.svg`,
        vaccination_cert_url: certPath,
        vaccination_status: seed.status,
        ...(seed.status === "verified" ? { reviewed_by: adminId, reviewed_at: new Date().toISOString() } : {}),
      })
      .select("id")
      .single();
    if (error) throw new Error(`Failed to create cat ${seed.name}: ${error.message}`);
    catIds.set(seed.name, data.id);
  }

  console.log("Creating match requests…");
  const aisyahId = userIds.get("aisyah@breedlink.example.com")!;
  const meiId = userIds.get("mei@breedlink.example.com")!;
  const faridId = userIds.get("farid@breedlink.example.com")!;

  const requests: Array<{
    fromCat: string;
    toCat: string;
    fromOwner: string;
    toOwner: string;
    message: string;
    status: "pending" | "accepted" | "declined";
  }> = [
    {
      fromCat: "Mochi",
      toCat: "Chloe",
      fromOwner: aisyahId,
      toOwner: meiId,
      message: "Hi! Mochi is a verified Persian in KL and Chloe's profile looks like a great match. Would you consider a meet-up?",
      status: "pending",
    },
    {
      fromCat: "Oliver",
      toCat: "Bella",
      fromOwner: meiId,
      toOwner: faridId,
      message: "Oliver is a healthy Maine Coon in PJ. Bella's temperament sounds perfect for him.",
      status: "accepted",
    },
    {
      fromCat: "Tigger",
      toCat: "Nala",
      fromOwner: faridId,
      toOwner: aisyahId,
      message: "Bengal boy from Ipoh here — Nala's health record is impressive!",
      status: "declined",
    },
  ];

  for (const request of requests) {
    const { error } = await supabase.from("match_requests").insert({
      from_cat_id: catIds.get(request.fromCat)!,
      to_cat_id: catIds.get(request.toCat)!,
      from_owner_id: request.fromOwner,
      to_owner_id: request.toOwner,
      message: request.message,
      status: request.status,
      ...(request.status !== "pending"
        ? { responded_at: new Date(Date.now() - 86400000).toISOString() }
        : {}),
    });
    if (error) throw new Error(`Failed to create request ${request.fromCat}->${request.toCat}: ${error.message}`);
  }

  console.log("\nSeed complete!");
  console.log("Demo accounts (all passwords shown in README):");
  for (const account of ACCOUNTS) {
    console.log(`  ${account.role.padEnd(6)} ${account.email}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
