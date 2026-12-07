export type CatSex = "male" | "female";
export type VerificationStatus = "pending" | "verified" | "rejected";
export type RequestStatus = "pending" | "accepted" | "declined" | "cancelled";
export type UserRole = "owner" | "admin";

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  created_at: string;
};

export type Cat = {
  id: string;
  owner_id: string;
  name: string;
  breed: string;
  sex: CatSex;
  birth_date: string | null;
  city: string;
  state: string;
  description: string | null;
  photo_url: string | null;
  vaccination_cert_url: string | null;
  vaccination_status: VerificationStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type MatchRequest = {
  id: string;
  from_cat_id: string;
  to_cat_id: string;
  from_owner_id: string;
  to_owner_id: string;
  message: string | null;
  status: RequestStatus;
  dismissed_from: boolean;
  dismissed_to: boolean;
  created_at: string;
  responded_at: string | null;
};
