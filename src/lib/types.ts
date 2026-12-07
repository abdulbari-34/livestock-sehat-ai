// Shared types for Livestock Sehat AI. Column names match supabase/schema.sql exactly.

export type AnimalType = "cow" | "buffalo" | "goat" | "sheep" | "camel";
export type AnimalStatus = "healthy" | "sick" | "sold" | "dead";
export type Gender = "male" | "female";
export type UserRole = "farmer" | "vet" | "admin";
export type Urgency = "normal" | "urgent" | "emergency";
export type HealthRecordType = "vaccination" | "deworming" | "treatment" | "vet_visit";
export type ScheduleStatus = "due" | "done" | "overdue";
export type BookingStatus = "requested" | "confirmed" | "completed" | "cancelled";
export type ListingStatus = "available" | "sold" | "expired";
export type BreedingEventType = "heat" | "insemination" | "pregnancy_check" | "calving";
export type TxnType = "income" | "expense";
export type TxnCategory =
  | "feed"
  | "medicine"
  | "vet"
  | "milk_sale"
  | "animal_sale"
  | "other";

export interface Profile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  city: string | null;
  role: UserRole;
  created_at: string;
}

export interface Animal {
  id: string;
  owner_id: string;
  type: AnimalType;
  breed: string | null;
  name_or_tag: string | null;
  age_years: number;
  age_months: number;
  gender: Gender;
  weight_kg: number | null;
  photo_url: string | null;
  purchase_date: string | null;
  purchase_price_pkr: number | null;
  status: AnimalStatus;
  created_at: string;
}

export interface HealthRecord {
  id: string;
  animal_id: string;
  record_type: HealthRecordType;
  title: string;
  record_date: string;
  medicine: string | null;
  vet_name: string | null;
  notes: string | null;
  next_due_date: string | null;
  created_at: string;
}

export interface VaccinationScheduleItem {
  id: string;
  animal_id: string;
  vaccine_name: string;
  due_date: string;
  status: ScheduleStatus;
  record_id: string | null;
  created_at: string;
}

export interface MilkRecord {
  id: string;
  animal_id: string;
  record_date: string;
  morning_litres: number;
  evening_litres: number;
  total_litres: number;
  created_at: string;
}

export interface BreedingRecord {
  id: string;
  animal_id: string;
  event_type: BreedingEventType;
  event_date: string;
  expected_calving_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  animal_id: string | null;
  type: TxnType;
  category: TxnCategory;
  amount_pkr: number;
  record_date: string;
  notes: string | null;
  created_at: string;
}

export interface Disease {
  id: string;
  name: string;
  name_urdu: string | null;
  animal_types: AnimalType[];
  symptoms: string[];
  symptoms_text: string | null;
  prevention: string | null;
  treatment_guidance: string | null;
  urgency: Urgency;
  is_verified: boolean;
  created_at: string;
}

export interface AiMatch {
  disease_id: string;
  name: string;
  name_urdu: string | null;
  confidence: "high" | "medium" | "low";
  matched_keywords: string[];
  why: string;
}

export interface AiCheckResult {
  matches: AiMatch[];
  urgency: Urgency;
  home_care: string[];
  vet_advice: string;
  ai_explanation: string | null;
  source: "kb" | "kb+gemini" | "kb+openai" | "kb+grok" | "kb+anthropic" | "kb+custom";
  ai_provider?: string | null;
  disclaimer: string;
}

export interface AiCheck {
  id: string;
  user_id: string;
  animal_id: string | null;
  symptoms_text: string;
  ai_result: AiCheckResult;
  urgency: Urgency;
  created_at: string;
}

export interface Vet {
  id: string;
  user_id: string | null;
  clinic_name: string;
  city: string;
  phone: string;
  fee_pkr: number | null;
  experience_years: number | null;
  is_verified: boolean;
  created_at: string;
}

export interface VetBooking {
  id: string;
  vet_id: string;
  farmer_id: string;
  animal_id: string | null;
  visit_date: string;
  status: BookingStatus;
  notes: string | null;
  created_at: string;
}

export interface Community {
  id: string;
  name: string;
  type: "general" | "city";
  city: string | null;
  description: string | null;
  created_at: string;
}

export interface CommunityPost {
  id: string;
  community_id: string;
  user_id: string;
  title: string;
  body: string;
  created_at: string;
  profiles?: { name: string; city: string | null; role: UserRole } | null;
  reply_count?: number;
  like_count?: number;
  liked_by_me?: boolean;
}

export interface CommunityReply {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
  profiles?: { name: string; city: string | null; role: UserRole } | null;
  is_vet_verified?: boolean;
}

export interface MarketplaceListing {
  id: string;
  seller_id: string;
  animal_type: AnimalType;
  breed: string | null;
  age_years: number;
  gender: Gender;
  price_pkr: number;
  city: string;
  description: string | null;
  photo_url: string | null;
  status: ListingStatus;
  created_at: string;
  expires_at: string;
  profiles?: { name: string; phone: string | null; city: string | null } | null;
}
