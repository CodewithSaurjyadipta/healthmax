
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_logs": {
                  Row: {
                    "action": string,"actor_user_id": string | null,"created_at": string,"details": NonNullable<Json>,"entity_id": string | null,"entity_type": string,"id": string,"ip_address": unknown
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_user_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type": string,"id"?: string,"ip_address"?: unknown
                  }
                  Update: {
                    "action"?: string,"actor_user_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"ip_address"?: unknown
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_user_id_fkey"
      columns: ["actor_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"branch_services": {
                  Row: {
                    "branch_id": string,"created_at": string,"id": string,"is_available": boolean,"service_code": string,"service_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"created_at"?: string,"id"?: string,"is_available"?: boolean,"service_code": string,"service_name": string
                  }
                  Update: {
                    "branch_id"?: string,"created_at"?: string,"id"?: string,"is_available"?: boolean,"service_code"?: string,"service_name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "branch_services_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    }
                  ]
                },"branches": {
                  Row: {
                    "address_line": string | null,"city": string | null,"code": string,"created_at": string,"directions_url": string | null,"email": string | null,"id": string,"is_active": boolean,"is_published": boolean,"is_verified": boolean,"latitude": number | null,"longitude": number | null,"name": string,"opening_hours_summary": string | null,"phone": string | null,"pin_code": string | null,"state": string | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address_line"?: string | null,"city"?: string | null,"code": string,"created_at"?: string,"directions_url"?: string | null,"email"?: string | null,"id"?: string,"is_active"?: boolean,"is_published"?: boolean,"is_verified"?: boolean,"latitude"?: number | null,"longitude"?: number | null,"name": string,"opening_hours_summary"?: string | null,"phone"?: string | null,"pin_code"?: string | null,"state"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "address_line"?: string | null,"city"?: string | null,"code"?: string,"created_at"?: string,"directions_url"?: string | null,"email"?: string | null,"id"?: string,"is_active"?: boolean,"is_published"?: boolean,"is_verified"?: boolean,"latitude"?: number | null,"longitude"?: number | null,"name"?: string,"opening_hours_summary"?: string | null,"phone"?: string | null,"pin_code"?: string | null,"state"?: string | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"collection_slots": {
                  Row: {
                    "branch_id": string,"capacity": number,"collection_mode": Database["public"]['Enums']["collection_mode"],"confirmed_count": number,"created_at": string,"end_time": string,"id": string,"is_active": boolean,"reserved_count": number,"slot_date": string,"start_time": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"capacity": number,"collection_mode"?: Database["public"]['Enums']["collection_mode"],"confirmed_count"?: number,"created_at"?: string,"end_time": string,"id"?: string,"is_active"?: boolean,"reserved_count"?: number,"slot_date": string,"start_time": string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"capacity"?: number,"collection_mode"?: Database["public"]['Enums']["collection_mode"],"confirmed_count"?: number,"created_at"?: string,"end_time"?: string,"id"?: string,"is_active"?: boolean,"reserved_count"?: number,"slot_date"?: string,"start_time"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "collection_slots_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    }
                  ]
                },"contact_inquiries": {
                  Row: {
                    "created_at": string,"email": string | null,"full_name": string,"id": string,"message": string,"phone": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email"?: string | null,"full_name": string,"id"?: string,"message": string,"phone": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"message"?: string,"phone"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"diagnostic_booking_items": {
                  Row: {
                    "created_at": string,"diagnostic_booking_id": string,"diagnostic_test_id": string | null,"discount_amount": number,"health_package_id": string | null,"id": string,"item_code_snapshot": string,"item_name_snapshot": string,"item_type": string,"line_total_inr": number,"quantity": number,"unit_price_inr": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"diagnostic_booking_id": string,"diagnostic_test_id"?: string | null,"discount_amount"?: number,"health_package_id"?: string | null,"id"?: string,"item_code_snapshot": string,"item_name_snapshot": string,"item_type": string,"line_total_inr": number,"quantity"?: number,"unit_price_inr": number
                  }
                  Update: {
                    "created_at"?: string,"diagnostic_booking_id"?: string,"diagnostic_test_id"?: string | null,"discount_amount"?: number,"health_package_id"?: string | null,"id"?: string,"item_code_snapshot"?: string,"item_name_snapshot"?: string,"item_type"?: string,"line_total_inr"?: number,"quantity"?: number,"unit_price_inr"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "diagnostic_booking_items_diagnostic_booking_id_fkey"
      columns: ["diagnostic_booking_id"]
isOneToOne: false
      referencedRelation: "diagnostic_bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnostic_booking_items_diagnostic_test_id_fkey"
      columns: ["diagnostic_test_id"]
isOneToOne: false
      referencedRelation: "diagnostic_tests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnostic_booking_items_health_package_id_fkey"
      columns: ["health_package_id"]
isOneToOne: false
      referencedRelation: "health_packages"
      referencedColumns: ["id"]
    }
                  ]
                },"diagnostic_bookings": {
                  Row: {
                    "booked_by_user_id": string | null,"booking_ref": string,"branch_id": string,"cancellation_reason": string | null,"cancelled_at": string | null,"checked_in_at": string | null,"collection_mode": Database["public"]['Enums']["collection_mode"],"collection_slot_id": string,"completed_at": string | null,"created_at": string,"currency": string,"discount_amount": number,"hold_expires_at": string | null,"home_collection_address": string | null,"id": string,"notes": string | null,"patient_id": string,"payment_status": Database["public"]['Enums']["payment_state"],"status": Database["public"]['Enums']["diagnostic_booking_status"],"subtotal_amount": number,"total_amount": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booked_by_user_id"?: string | null,"booking_ref"?: string,"branch_id": string,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"checked_in_at"?: string | null,"collection_mode"?: Database["public"]['Enums']["collection_mode"],"collection_slot_id": string,"completed_at"?: string | null,"created_at"?: string,"currency"?: string,"discount_amount"?: number,"hold_expires_at"?: string | null,"home_collection_address"?: string | null,"id"?: string,"notes"?: string | null,"patient_id": string,"payment_status"?: Database["public"]['Enums']["payment_state"],"status"?: Database["public"]['Enums']["diagnostic_booking_status"],"subtotal_amount": number,"total_amount": number,"updated_at"?: string
                  }
                  Update: {
                    "booked_by_user_id"?: string | null,"booking_ref"?: string,"branch_id"?: string,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"checked_in_at"?: string | null,"collection_mode"?: Database["public"]['Enums']["collection_mode"],"collection_slot_id"?: string,"completed_at"?: string | null,"created_at"?: string,"currency"?: string,"discount_amount"?: number,"hold_expires_at"?: string | null,"home_collection_address"?: string | null,"id"?: string,"notes"?: string | null,"patient_id"?: string,"payment_status"?: Database["public"]['Enums']["payment_state"],"status"?: Database["public"]['Enums']["diagnostic_booking_status"],"subtotal_amount"?: number,"total_amount"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "diagnostic_bookings_booked_by_user_id_fkey"
      columns: ["booked_by_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnostic_bookings_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnostic_bookings_collection_slot_id_fkey"
      columns: ["collection_slot_id"]
isOneToOne: false
      referencedRelation: "collection_slots"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "diagnostic_bookings_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"diagnostic_categories": {
                  Row: {
                    "created_at": string,"description": string | null,"display_order": number,"id": string,"is_active": boolean,"is_published": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"display_order"?: number,"id"?: string,"is_active"?: boolean,"is_published"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"display_order"?: number,"id"?: string,"is_active"?: boolean,"is_published"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"diagnostic_tests": {
                  Row: {
                    "category_id": string,"code": string,"created_at": string,"currency": string,"fasting_required": boolean,"full_description": string | null,"home_collection_available": boolean,"id": string,"is_active": boolean,"is_popular": boolean,"is_published": boolean,"name": string,"preparation_instructions": string | null,"price_inr": number,"report_turnaround_note": string | null,"sample_type": string,"short_description": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"code": string,"created_at"?: string,"currency"?: string,"fasting_required"?: boolean,"full_description"?: string | null,"home_collection_available"?: boolean,"id"?: string,"is_active"?: boolean,"is_popular"?: boolean,"is_published"?: boolean,"name": string,"preparation_instructions"?: string | null,"price_inr": number,"report_turnaround_note"?: string | null,"sample_type": string,"short_description"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string,"code"?: string,"created_at"?: string,"currency"?: string,"fasting_required"?: boolean,"full_description"?: string | null,"home_collection_available"?: boolean,"id"?: string,"is_active"?: boolean,"is_popular"?: boolean,"is_published"?: boolean,"name"?: string,"preparation_instructions"?: string | null,"price_inr"?: number,"report_turnaround_note"?: string | null,"sample_type"?: string,"short_description"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "diagnostic_tests_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "diagnostic_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"doctor_appointments": {
                  Row: {
                    "appointment_ref": string,"arrived_at": string | null,"booked_by_user_id": string | null,"booking_source": Database["public"]['Enums']["booking_source"],"branch_id": string,"cancellation_reason": string | null,"cancelled_at": string | null,"checked_in_at": string | null,"chief_complaint": string | null,"completed_at": string | null,"consultation_fee_snapshot": number,"created_at": string,"currency": string,"discount_amount": number,"doctor_id": string,"ends_at": string,"hold_expires_at": string | null,"id": string,"patient_id": string,"payment_method": string | null,"payment_reference": string | null,"payment_status": Database["public"]['Enums']["payment_state"],"payment_verified_at": string | null,"payment_verified_by": string | null,"queue_status": Database["public"]['Enums']["doctor_queue_status"],"serial_no": number | null,"session_id": string | null,"slot_range": unknown,"starts_at": string,"status": Database["public"]['Enums']["appointment_status"],"total_amount": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_ref"?: string,"arrived_at"?: string | null,"booked_by_user_id"?: string | null,"booking_source"?: Database["public"]['Enums']["booking_source"],"branch_id": string,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"checked_in_at"?: string | null,"chief_complaint"?: string | null,"completed_at"?: string | null,"consultation_fee_snapshot": number,"created_at"?: string,"currency"?: string,"discount_amount"?: number,"doctor_id": string,"ends_at": string,"hold_expires_at"?: string | null,"id"?: string,"patient_id": string,"payment_method"?: string | null,"payment_reference"?: string | null,"payment_status"?: Database["public"]['Enums']["payment_state"],"payment_verified_at"?: string | null,"payment_verified_by"?: string | null,"queue_status"?: Database["public"]['Enums']["doctor_queue_status"],"serial_no"?: number | null,"session_id"?: string | null,"slot_range"?: never,"starts_at": string,"status"?: Database["public"]['Enums']["appointment_status"],"total_amount": number,"updated_at"?: string
                  }
                  Update: {
                    "appointment_ref"?: string,"arrived_at"?: string | null,"booked_by_user_id"?: string | null,"booking_source"?: Database["public"]['Enums']["booking_source"],"branch_id"?: string,"cancellation_reason"?: string | null,"cancelled_at"?: string | null,"checked_in_at"?: string | null,"chief_complaint"?: string | null,"completed_at"?: string | null,"consultation_fee_snapshot"?: number,"created_at"?: string,"currency"?: string,"discount_amount"?: number,"doctor_id"?: string,"ends_at"?: string,"hold_expires_at"?: string | null,"id"?: string,"patient_id"?: string,"payment_method"?: string | null,"payment_reference"?: string | null,"payment_status"?: Database["public"]['Enums']["payment_state"],"payment_verified_at"?: string | null,"payment_verified_by"?: string | null,"queue_status"?: Database["public"]['Enums']["doctor_queue_status"],"serial_no"?: number | null,"session_id"?: string | null,"slot_range"?: never,"starts_at"?: string,"status"?: Database["public"]['Enums']["appointment_status"],"total_amount"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctor_appointments_booked_by_user_id_fkey"
      columns: ["booked_by_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_appointments_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_appointments_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "doctors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_appointments_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_appointments_payment_verified_by_fkey"
      columns: ["payment_verified_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_appointments_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "doctor_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"doctor_booking_idempotency": {
                  Row: {
                    "appointment_id": string,"created_at": string,"expires_at": string,"idempotency_key": string,"request_hash": string,"response_payload": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_id": string,"created_at"?: string,"expires_at"?: string,"idempotency_key": string,"request_hash": string,"response_payload": NonNullable<Json>
                  }
                  Update: {
                    "appointment_id"?: string,"created_at"?: string,"expires_at"?: string,"idempotency_key"?: string,"request_hash"?: string,"response_payload"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctor_booking_idempotency_appointment_id_fkey"
      columns: ["appointment_id"]
isOneToOne: false
      referencedRelation: "doctor_appointments"
      referencedColumns: ["id"]
    }
                  ]
                },"doctor_branch_assignments": {
                  Row: {
                    "branch_id": string,"consultation_fee_override_inr": number | null,"created_at": string,"doctor_id": string,"id": string,"is_active": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"consultation_fee_override_inr"?: number | null,"created_at"?: string,"doctor_id": string,"id"?: string,"is_active"?: boolean
                  }
                  Update: {
                    "branch_id"?: string,"consultation_fee_override_inr"?: number | null,"created_at"?: string,"doctor_id"?: string,"id"?: string,"is_active"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctor_branch_assignments_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_branch_assignments_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "doctors"
      referencedColumns: ["id"]
    }
                  ]
                },"doctor_leaves": {
                  Row: {
                    "branch_id": string | null,"created_at": string,"created_by": string | null,"doctor_id": string,"ends_at": string,"id": string,"reason": string | null,"starts_at": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"doctor_id": string,"ends_at": string,"id"?: string,"reason"?: string | null,"starts_at": string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"doctor_id"?: string,"ends_at"?: string,"id"?: string,"reason"?: string | null,"starts_at"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctor_leaves_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_leaves_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_leaves_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "doctors"
      referencedColumns: ["id"]
    }
                  ]
                },"doctor_schedules": {
                  Row: {
                    "branch_id": string,"buffer_minutes": number,"created_at": string,"day_of_week": number,"doctor_id": string,"end_time": string,"id": string,"is_active": boolean,"slot_duration_minutes": number,"start_time": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"buffer_minutes"?: number,"created_at"?: string,"day_of_week": number,"doctor_id": string,"end_time": string,"id"?: string,"is_active"?: boolean,"slot_duration_minutes"?: number,"start_time": string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"buffer_minutes"?: number,"created_at"?: string,"day_of_week"?: number,"doctor_id"?: string,"end_time"?: string,"id"?: string,"is_active"?: boolean,"slot_duration_minutes"?: number,"start_time"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctor_schedules_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_schedules_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "doctors"
      referencedColumns: ["id"]
    }
                  ]
                },"doctor_session_templates": {
                  Row: {
                    "branch_id": string,"created_at": string,"day_of_week": number,"doctor_id": string,"effective_from": string,"effective_to": string | null,"id": string,"is_active": boolean,"max_bookings": number,"notes": string | null,"start_time": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"created_at"?: string,"day_of_week": number,"doctor_id": string,"effective_from"?: string,"effective_to"?: string | null,"id"?: string,"is_active"?: boolean,"max_bookings": number,"notes"?: string | null,"start_time": string,"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"created_at"?: string,"day_of_week"?: number,"doctor_id"?: string,"effective_from"?: string,"effective_to"?: string | null,"id"?: string,"is_active"?: boolean,"max_bookings"?: number,"notes"?: string | null,"start_time"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctor_session_templates_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_session_templates_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "doctors"
      referencedColumns: ["id"]
    }
                  ]
                },"doctor_sessions": {
                  Row: {
                    "booked_count": number,"branch_id": string,"cancellation_reason": string | null,"created_at": string,"doctor_id": string,"id": string,"max_bookings": number,"next_serial_no": number,"notes": string | null,"session_date": string,"start_time": string,"status": Database["public"]['Enums']["doctor_session_status"],"template_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booked_count"?: number,"branch_id": string,"cancellation_reason"?: string | null,"created_at"?: string,"doctor_id": string,"id"?: string,"max_bookings": number,"next_serial_no"?: number,"notes"?: string | null,"session_date": string,"start_time": string,"status"?: Database["public"]['Enums']["doctor_session_status"],"template_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "booked_count"?: number,"branch_id"?: string,"cancellation_reason"?: string | null,"created_at"?: string,"doctor_id"?: string,"id"?: string,"max_bookings"?: number,"next_serial_no"?: number,"notes"?: string | null,"session_date"?: string,"start_time"?: string,"status"?: Database["public"]['Enums']["doctor_session_status"],"template_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctor_sessions_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_sessions_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "doctors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_sessions_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "doctor_session_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"doctor_slot_holds": {
                  Row: {
                    "branch_id": string,"created_at": string,"doctor_id": string,"ends_at": string,"expires_at": string,"held_by_user_id": string | null,"id": string,"released_at": string | null,"slot_range": unknown,"starts_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"created_at"?: string,"doctor_id": string,"ends_at": string,"expires_at": string,"held_by_user_id"?: string | null,"id"?: string,"released_at"?: string | null,"slot_range"?: never,"starts_at": string
                  }
                  Update: {
                    "branch_id"?: string,"created_at"?: string,"doctor_id"?: string,"ends_at"?: string,"expires_at"?: string,"held_by_user_id"?: string | null,"id"?: string,"released_at"?: string | null,"slot_range"?: never,"starts_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctor_slot_holds_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_slot_holds_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "doctors"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctor_slot_holds_held_by_user_id_fkey"
      columns: ["held_by_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"doctors": {
                  Row: {
                    "biography": string | null,"consultation_fee_inr": number,"created_at": string,"default_duration_minutes": number,"experience_years": number | null,"full_name": string,"id": string,"is_active": boolean,"is_published": boolean,"is_verified": boolean,"photo_path": string | null,"profile_id": string | null,"qualifications": string | null,"registration_number": string | null,"speciality_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "biography"?: string | null,"consultation_fee_inr"?: number,"created_at"?: string,"default_duration_minutes"?: number,"experience_years"?: number | null,"full_name": string,"id"?: string,"is_active"?: boolean,"is_published"?: boolean,"is_verified"?: boolean,"photo_path"?: string | null,"profile_id"?: string | null,"qualifications"?: string | null,"registration_number"?: string | null,"speciality_id": string,"updated_at"?: string
                  }
                  Update: {
                    "biography"?: string | null,"consultation_fee_inr"?: number,"created_at"?: string,"default_duration_minutes"?: number,"experience_years"?: number | null,"full_name"?: string,"id"?: string,"is_active"?: boolean,"is_published"?: boolean,"is_verified"?: boolean,"photo_path"?: string | null,"profile_id"?: string | null,"qualifications"?: string | null,"registration_number"?: string | null,"speciality_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "doctors_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "doctors_speciality_id_fkey"
      columns: ["speciality_id"]
isOneToOne: false
      referencedRelation: "specialities"
      referencedColumns: ["id"]
    }
                  ]
                },"guest_booking_idempotency": {
                  Row: {
                    "booking_id": string,"created_at": string,"expires_at": string,"idempotency_key": string,"request_hash": string,"response_payload": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id": string,"created_at"?: string,"expires_at"?: string,"idempotency_key": string,"request_hash": string,"response_payload": NonNullable<Json>
                  }
                  Update: {
                    "booking_id"?: string,"created_at"?: string,"expires_at"?: string,"idempotency_key"?: string,"request_hash"?: string,"response_payload"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "guest_booking_idempotency_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "diagnostic_bookings"
      referencedColumns: ["id"]
    }
                  ]
                },"guest_booking_rate_limits": {
                  Row: {
                    "bucket_key": string,"expires_at": string,"request_count": number,"window_started_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket_key": string,"expires_at": string,"request_count"?: number,"window_started_at"?: string
                  }
                  Update: {
                    "bucket_key"?: string,"expires_at"?: string,"request_count"?: number,"window_started_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"health_packages": {
                  Row: {
                    "code": string,"compare_at_price_inr": number | null,"created_at": string,"currency": string,"full_description": string | null,"home_collection_available": boolean,"id": string,"is_active": boolean,"is_featured": boolean,"is_published": boolean,"name": string,"preparation_instructions": string | null,"price_inr": number,"report_turnaround_note": string | null,"short_description": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"compare_at_price_inr"?: number | null,"created_at"?: string,"currency"?: string,"full_description"?: string | null,"home_collection_available"?: boolean,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"is_published"?: boolean,"name": string,"preparation_instructions"?: string | null,"price_inr": number,"report_turnaround_note"?: string | null,"short_description"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"compare_at_price_inr"?: number | null,"created_at"?: string,"currency"?: string,"full_description"?: string | null,"home_collection_available"?: boolean,"id"?: string,"is_active"?: boolean,"is_featured"?: boolean,"is_published"?: boolean,"name"?: string,"preparation_instructions"?: string | null,"price_inr"?: number,"report_turnaround_note"?: string | null,"short_description"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"lab_samples": {
                  Row: {
                    "branch_id": string,"collected_at": string | null,"collected_by": string | null,"completed_at": string | null,"created_at": string,"diagnostic_booking_id": string,"id": string,"notes": string | null,"processed_by": string | null,"received_at": string | null,"received_by": string | null,"rejection_reason": string | null,"sample_code": string,"sample_type": string,"status": Database["public"]['Enums']["sample_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"collected_at"?: string | null,"collected_by"?: string | null,"completed_at"?: string | null,"created_at"?: string,"diagnostic_booking_id": string,"id"?: string,"notes"?: string | null,"processed_by"?: string | null,"received_at"?: string | null,"received_by"?: string | null,"rejection_reason"?: string | null,"sample_code"?: string,"sample_type": string,"status"?: Database["public"]['Enums']["sample_status"],"updated_at"?: string
                  }
                  Update: {
                    "branch_id"?: string,"collected_at"?: string | null,"collected_by"?: string | null,"completed_at"?: string | null,"created_at"?: string,"diagnostic_booking_id"?: string,"id"?: string,"notes"?: string | null,"processed_by"?: string | null,"received_at"?: string | null,"received_by"?: string | null,"rejection_reason"?: string | null,"sample_code"?: string,"sample_type"?: string,"status"?: Database["public"]['Enums']["sample_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lab_samples_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_samples_collected_by_fkey"
      columns: ["collected_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_samples_diagnostic_booking_id_fkey"
      columns: ["diagnostic_booking_id"]
isOneToOne: false
      referencedRelation: "diagnostic_bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_samples_processed_by_fkey"
      columns: ["processed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lab_samples_received_by_fkey"
      columns: ["received_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_outbox": {
                  Row: {
                    "attempts": number,"body": string,"channel": string,"created_at": string,"event_type": string,"id": string,"last_error": string | null,"payload": NonNullable<Json>,"recipient_contact": string | null,"recipient_profile_id": string | null,"scheduled_for": string,"sent_at": string | null,"status": string,"subject": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"body": string,"channel": string,"created_at"?: string,"event_type": string,"id"?: string,"last_error"?: string | null,"payload"?: NonNullable<Json>,"recipient_contact"?: string | null,"recipient_profile_id"?: string | null,"scheduled_for"?: string,"sent_at"?: string | null,"status"?: string,"subject"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"body"?: string,"channel"?: string,"created_at"?: string,"event_type"?: string,"id"?: string,"last_error"?: string | null,"payload"?: NonNullable<Json>,"recipient_contact"?: string | null,"recipient_profile_id"?: string | null,"scheduled_for"?: string,"sent_at"?: string | null,"status"?: string,"subject"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_outbox_recipient_profile_id_fkey"
      columns: ["recipient_profile_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"package_items": {
                  Row: {
                    "created_at": string,"diagnostic_test_id": string,"display_order": number,"id": string,"package_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"diagnostic_test_id": string,"display_order"?: number,"id"?: string,"package_id": string
                  }
                  Update: {
                    "created_at"?: string,"diagnostic_test_id"?: string,"display_order"?: number,"id"?: string,"package_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "package_items_diagnostic_test_id_fkey"
      columns: ["diagnostic_test_id"]
isOneToOne: false
      referencedRelation: "diagnostic_tests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "package_items_package_id_fkey"
      columns: ["package_id"]
isOneToOne: false
      referencedRelation: "health_packages"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_contacts": {
                  Row: {
                    "contact_name": string,"created_at": string,"email": string | null,"id": string,"is_primary": boolean,"patient_id": string,"phone": string,"relationship": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_name": string,"created_at"?: string,"email"?: string | null,"id"?: string,"is_primary"?: boolean,"patient_id": string,"phone": string,"relationship": string,"updated_at"?: string
                  }
                  Update: {
                    "contact_name"?: string,"created_at"?: string,"email"?: string | null,"id"?: string,"is_primary"?: boolean,"patient_id"?: string,"phone"?: string,"relationship"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patient_contacts_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"patient_report_links": {
                  Row: {
                    "created_at": string,"created_by": string | null,"external_url": string | null,"file_name": string | null,"id": string,"patient_name": string | null,"patient_phone": string,"phone_normalized": string | null,"source_type": string,"storage_path": string | null,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"external_url"?: string | null,"file_name"?: string | null,"id"?: string,"patient_name"?: string | null,"patient_phone": string,"phone_normalized"?: never,"source_type": string,"storage_path"?: string | null,"title": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"external_url"?: string | null,"file_name"?: string | null,"id"?: string,"patient_name"?: string | null,"patient_phone"?: string,"phone_normalized"?: never,"source_type"?: string,"storage_path"?: string | null,"title"?: string
                  }
                  Relationships: [
                    
                  ]
                },"patients": {
                  Row: {
                    "address_line": string | null,"city": string | null,"created_at": string,"created_by": string | null,"date_of_birth": string | null,"email": string | null,"full_name": string,"gender": string | null,"id": string,"is_active": boolean,"patient_code": string,"phone": string,"pin_code": string | null,"profile_id": string | null,"state": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address_line"?: string | null,"city"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_of_birth"?: string | null,"email"?: string | null,"full_name": string,"gender"?: string | null,"id"?: string,"is_active"?: boolean,"patient_code"?: string,"phone": string,"pin_code"?: string | null,"profile_id"?: string | null,"state"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address_line"?: string | null,"city"?: string | null,"created_at"?: string,"created_by"?: string | null,"date_of_birth"?: string | null,"email"?: string | null,"full_name"?: string,"gender"?: string | null,"id"?: string,"is_active"?: boolean,"patient_code"?: string,"phone"?: string,"pin_code"?: string | null,"profile_id"?: string | null,"state"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "patients_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "patients_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_events": {
                  Row: {
                    "created_at": string,"event_type": string,"gateway_event_id": string,"id": string,"payload": NonNullable<Json>,"payment_order_id": string | null,"processed_at": string | null,"processing_error": string | null,"provider": Database["public"]['Enums']["payment_provider"],"signature_verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_type": string,"gateway_event_id": string,"id"?: string,"payload"?: NonNullable<Json>,"payment_order_id"?: string | null,"processed_at"?: string | null,"processing_error"?: string | null,"provider": Database["public"]['Enums']["payment_provider"],"signature_verified"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"event_type"?: string,"gateway_event_id"?: string,"id"?: string,"payload"?: NonNullable<Json>,"payment_order_id"?: string | null,"processed_at"?: string | null,"processing_error"?: string | null,"provider"?: Database["public"]['Enums']["payment_provider"],"signature_verified"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_events_payment_order_id_fkey"
      columns: ["payment_order_id"]
isOneToOne: false
      referencedRelation: "payment_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_orders": {
                  Row: {
                    "amount": number,"created_at": string,"currency": string,"diagnostic_booking_id": string | null,"doctor_appointment_id": string | null,"gateway_order_id": string | null,"id": string,"idempotency_key": string,"metadata": NonNullable<Json>,"order_ref": string,"patient_id": string,"provider": Database["public"]['Enums']["payment_provider"],"status": Database["public"]['Enums']["payment_order_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"currency"?: string,"diagnostic_booking_id"?: string | null,"doctor_appointment_id"?: string | null,"gateway_order_id"?: string | null,"id"?: string,"idempotency_key": string,"metadata"?: NonNullable<Json>,"order_ref"?: string,"patient_id": string,"provider": Database["public"]['Enums']["payment_provider"],"status"?: Database["public"]['Enums']["payment_order_status"],"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"currency"?: string,"diagnostic_booking_id"?: string | null,"doctor_appointment_id"?: string | null,"gateway_order_id"?: string | null,"id"?: string,"idempotency_key"?: string,"metadata"?: NonNullable<Json>,"order_ref"?: string,"patient_id"?: string,"provider"?: Database["public"]['Enums']["payment_provider"],"status"?: Database["public"]['Enums']["payment_order_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_orders_diagnostic_booking_id_fkey"
      columns: ["diagnostic_booking_id"]
isOneToOne: false
      referencedRelation: "diagnostic_bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payment_orders_doctor_appointment_id_fkey"
      columns: ["doctor_appointment_id"]
isOneToOne: false
      referencedRelation: "doctor_appointments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payment_orders_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"captured_at": string | null,"created_at": string,"currency": string,"failure_reason": string | null,"gateway_payment_id": string,"id": string,"method": string | null,"payment_order_id": string,"provider": Database["public"]['Enums']["payment_provider"],"raw_reference": NonNullable<Json>,"status": Database["public"]['Enums']["payment_order_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"captured_at"?: string | null,"created_at"?: string,"currency"?: string,"failure_reason"?: string | null,"gateway_payment_id": string,"id"?: string,"method"?: string | null,"payment_order_id": string,"provider": Database["public"]['Enums']["payment_provider"],"raw_reference"?: NonNullable<Json>,"status": Database["public"]['Enums']["payment_order_status"],"updated_at"?: string
                  }
                  Update: {
                    "amount"?: number,"captured_at"?: string | null,"created_at"?: string,"currency"?: string,"failure_reason"?: string | null,"gateway_payment_id"?: string,"id"?: string,"method"?: string | null,"payment_order_id"?: string,"provider"?: Database["public"]['Enums']["payment_provider"],"raw_reference"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["payment_order_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_payment_order_id_fkey"
      columns: ["payment_order_id"]
isOneToOne: false
      referencedRelation: "payment_orders"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"email": string | null,"full_name": string,"id": string,"is_active": boolean,"phone": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"created_at"?: string,"email"?: string | null,"full_name": string,"id": string,"is_active"?: boolean,"phone"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_path"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"id"?: string,"is_active"?: boolean,"phone"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"report_access_challenges": {
                  Row: {
                    "attempts": number,"consumed_at": string | null,"contact_channel": string,"contact_masked": string,"created_at": string,"diagnostic_booking_id": string,"expires_at": string,"id": string,"max_attempts": number,"otp_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"consumed_at"?: string | null,"contact_channel": string,"contact_masked": string,"created_at"?: string,"diagnostic_booking_id": string,"expires_at": string,"id"?: string,"max_attempts"?: number,"otp_hash": string
                  }
                  Update: {
                    "attempts"?: number,"consumed_at"?: string | null,"contact_channel"?: string,"contact_masked"?: string,"created_at"?: string,"diagnostic_booking_id"?: string,"expires_at"?: string,"id"?: string,"max_attempts"?: number,"otp_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "report_access_challenges_diagnostic_booking_id_fkey"
      columns: ["diagnostic_booking_id"]
isOneToOne: false
      referencedRelation: "diagnostic_bookings"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "approved_at": string | null,"approved_by": string | null,"branch_id": string,"created_at": string,"diagnostic_booking_id": string,"id": string,"lab_sample_id": string | null,"patient_id": string,"rejection_reason": string | null,"released_at": string | null,"report_ref": string,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["report_status"],"stored_file_id": string | null,"title": string,"updated_at": string,"uploaded_at": string | null,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"branch_id": string,"created_at"?: string,"diagnostic_booking_id": string,"id"?: string,"lab_sample_id"?: string | null,"patient_id": string,"rejection_reason"?: string | null,"released_at"?: string | null,"report_ref"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"stored_file_id"?: string | null,"title": string,"updated_at"?: string,"uploaded_at"?: string | null,"uploaded_by"?: string | null
                  }
                  Update: {
                    "approved_at"?: string | null,"approved_by"?: string | null,"branch_id"?: string,"created_at"?: string,"diagnostic_booking_id"?: string,"id"?: string,"lab_sample_id"?: string | null,"patient_id"?: string,"rejection_reason"?: string | null,"released_at"?: string | null,"report_ref"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"stored_file_id"?: string | null,"title"?: string,"updated_at"?: string,"uploaded_at"?: string | null,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_approved_by_fkey"
      columns: ["approved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_diagnostic_booking_id_fkey"
      columns: ["diagnostic_booking_id"]
isOneToOne: false
      referencedRelation: "diagnostic_bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_lab_sample_id_fkey"
      columns: ["lab_sample_id"]
isOneToOne: false
      referencedRelation: "lab_samples"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_patient_id_fkey"
      columns: ["patient_id"]
isOneToOne: false
      referencedRelation: "patients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_stored_file_id_fkey"
      columns: ["stored_file_id"]
isOneToOne: false
      referencedRelation: "stored_files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"schedule_exceptions": {
                  Row: {
                    "branch_id": string,"created_at": string,"created_by": string | null,"doctor_id": string,"exception_date": string,"id": string,"is_closed": boolean,"override_end_time": string | null,"override_start_time": string | null,"reason": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "branch_id": string,"created_at"?: string,"created_by"?: string | null,"doctor_id": string,"exception_date": string,"id"?: string,"is_closed"?: boolean,"override_end_time"?: string | null,"override_start_time"?: string | null,"reason"?: string | null
                  }
                  Update: {
                    "branch_id"?: string,"created_at"?: string,"created_by"?: string | null,"doctor_id"?: string,"exception_date"?: string,"id"?: string,"is_closed"?: boolean,"override_end_time"?: string | null,"override_start_time"?: string | null,"reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "schedule_exceptions_branch_id_fkey"
      columns: ["branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "schedule_exceptions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "schedule_exceptions_doctor_id_fkey"
      columns: ["doctor_id"]
isOneToOne: false
      referencedRelation: "doctors"
      referencedColumns: ["id"]
    }
                  ]
                },"specialities": {
                  Row: {
                    "created_at": string,"description": string | null,"display_order": number,"id": string,"is_active": boolean,"is_published": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"display_order"?: number,"id"?: string,"is_active"?: boolean,"is_published"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"display_order"?: number,"id"?: string,"is_active"?: boolean,"is_published"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"staff_profiles": {
                  Row: {
                    "created_at": string,"designation": string | null,"employee_code": string | null,"id": string,"is_active": boolean,"primary_branch_id": string | null,"profile_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"designation"?: string | null,"employee_code"?: string | null,"id"?: string,"is_active"?: boolean,"primary_branch_id"?: string | null,"profile_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"designation"?: string | null,"employee_code"?: string | null,"id"?: string,"is_active"?: boolean,"primary_branch_id"?: string | null,"profile_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "fk_staff_profiles_primary_branch"
      columns: ["primary_branch_id"]
isOneToOne: false
      referencedRelation: "branches"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_profiles_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"stored_files": {
                  Row: {
                    "bucket_id": string,"created_at": string,"id": string,"mime_type": string,"object_path": string,"original_filename": string,"sha256_checksum": string | null,"size_bytes": number,"uploaded_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket_id"?: string,"created_at"?: string,"id"?: string,"mime_type": string,"object_path": string,"original_filename": string,"sha256_checksum"?: string | null,"size_bytes": number,"uploaded_by"?: string | null
                  }
                  Update: {
                    "bucket_id"?: string,"created_at"?: string,"id"?: string,"mime_type"?: string,"object_path"?: string,"original_filename"?: string,"sha256_checksum"?: string | null,"size_bytes"?: number,"uploaded_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "stored_files_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"user_roles": {
                  Row: {
                    "assigned_at": string,"assigned_by": string | null,"id": string,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string,"assigned_by"?: string | null,"id"?: string,"role": Database["public"]['Enums']["app_role"],"user_id": string
                  }
                  Update: {
                    "assigned_at"?: string,"assigned_by"?: string | null,"id"?: string,"role"?: Database["public"]['Enums']["app_role"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_roles_assigned_by_fkey"
      columns: ["assigned_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_roles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_register_report_file":
{ Args: { "p_booking_id": string,"p_file_name": string,"p_mime_type": string,"p_size_bytes": number,"p_storage_path": string,"p_title"?: string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"branch_id": string,
"created_at": string,
"diagnostic_booking_id": string,
"id": string,
"lab_sample_id": string | null,
"patient_id": string,
"rejection_reason": string | null,
"released_at": string | null,
"report_ref": string,
"reviewed_at": string | null,
"reviewed_by": string | null,
"status": Database["public"]['Enums']["report_status"],
"stored_file_id": string | null,
"title": string,
"updated_at": string,
"uploaded_at": string | null,
"uploaded_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "reports"
        isOneToOne: true
        isSetofReturn: false
      } },
"admin_transition_report_status":
{ Args: { "p_new_status": Database["public"]['Enums']["report_status"],"p_notes"?: string,"p_report_id": string }; Returns: {
              "approved_at": string | null,
"approved_by": string | null,
"branch_id": string,
"created_at": string,
"diagnostic_booking_id": string,
"id": string,
"lab_sample_id": string | null,
"patient_id": string,
"rejection_reason": string | null,
"released_at": string | null,
"report_ref": string,
"reviewed_at": string | null,
"reviewed_by": string | null,
"status": Database["public"]['Enums']["report_status"],
"stored_file_id": string | null,
"title": string,
"updated_at": string,
"uploaded_at": string | null,
"uploaded_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "reports"
        isOneToOne: true
        isSetofReturn: false
      } },
"admin_update_sample_status":
{ Args: { "p_booking_id": string,"p_notes"?: string,"p_status": Database["public"]['Enums']["sample_status"] }; Returns: {
              "branch_id": string,
"collected_at": string | null,
"collected_by": string | null,
"completed_at": string | null,
"created_at": string,
"diagnostic_booking_id": string,
"id": string,
"notes": string | null,
"processed_by": string | null,
"received_at": string | null,
"received_by": string | null,
"rejection_reason": string | null,
"sample_code": string,
"sample_type": string,
"status": Database["public"]['Enums']["sample_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "lab_samples"
        isOneToOne: true
        isSetofReturn: false
      } },
"assign_user_role":
{ Args: { "p_role": Database["public"]['Enums']["app_role"],"p_target_user_id": string }; Returns: undefined
                           },
"attach_gateway_order_id":
{ Args: { "p_gateway_order_id": string,"p_payment_order_id": string }; Returns: {
              "amount": number,
"created_at": string,
"currency": string,
"diagnostic_booking_id": string | null,
"doctor_appointment_id": string | null,
"gateway_order_id": string | null,
"id": string,
"idempotency_key": string,
"metadata": NonNullable<Json>,
"order_ref": string,
"patient_id": string,
"provider": Database["public"]['Enums']["payment_provider"],
"status": Database["public"]['Enums']["payment_order_status"],
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "payment_orders"
        isOneToOne: true
        isSetofReturn: false
      } },
"book_diagnostic_tests":
{ Args: { "p_branch_id": string,"p_collection_mode": Database["public"]['Enums']["collection_mode"],"p_collection_slot_id": string,"p_home_address"?: string,"p_notes"?: string,"p_package_ids"?: (string)[],"p_patient_id": string,"p_payment_status"?: Database["public"]['Enums']["payment_state"],"p_test_ids"?: (string)[] }; Returns: {
              "booked_by_user_id": string | null,
"booking_ref": string,
"branch_id": string,
"cancellation_reason": string | null,
"cancelled_at": string | null,
"checked_in_at": string | null,
"collection_mode": Database["public"]['Enums']["collection_mode"],
"collection_slot_id": string,
"completed_at": string | null,
"created_at": string,
"currency": string,
"discount_amount": number,
"hold_expires_at": string | null,
"home_collection_address": string | null,
"id": string,
"notes": string | null,
"patient_id": string,
"payment_status": Database["public"]['Enums']["payment_state"],
"status": Database["public"]['Enums']["diagnostic_booking_status"],
"subtotal_amount": number,
"total_amount": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "diagnostic_bookings"
        isOneToOne: true
        isSetofReturn: false
      } },
"book_doctor_appointment":
{ Args: { "p_branch_id": string,"p_chief_complaint"?: string,"p_doctor_id": string,"p_ends_at": string,"p_patient_id": string,"p_payment_status"?: Database["public"]['Enums']["payment_state"],"p_starts_at": string }; Returns: {
              "appointment_ref": string,
"arrived_at": string | null,
"booked_by_user_id": string | null,
"booking_source": Database["public"]['Enums']["booking_source"],
"branch_id": string,
"cancellation_reason": string | null,
"cancelled_at": string | null,
"checked_in_at": string | null,
"chief_complaint": string | null,
"completed_at": string | null,
"consultation_fee_snapshot": number,
"created_at": string,
"currency": string,
"discount_amount": number,
"doctor_id": string,
"ends_at": string,
"hold_expires_at": string | null,
"id": string,
"patient_id": string,
"payment_method": string | null,
"payment_reference": string | null,
"payment_status": Database["public"]['Enums']["payment_state"],
"payment_verified_at": string | null,
"payment_verified_by": string | null,
"queue_status": Database["public"]['Enums']["doctor_queue_status"],
"serial_no": number | null,
"session_id": string | null,
"slot_range": unknown,
"starts_at": string,
"status": Database["public"]['Enums']["appointment_status"],
"total_amount": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "doctor_appointments"
        isOneToOne: true
        isSetofReturn: false
      } },
"cancel_diagnostic_booking":
{ Args: { "p_booking_id": string,"p_reason"?: string }; Returns: {
              "booked_by_user_id": string | null,
"booking_ref": string,
"branch_id": string,
"cancellation_reason": string | null,
"cancelled_at": string | null,
"checked_in_at": string | null,
"collection_mode": Database["public"]['Enums']["collection_mode"],
"collection_slot_id": string,
"completed_at": string | null,
"created_at": string,
"currency": string,
"discount_amount": number,
"hold_expires_at": string | null,
"home_collection_address": string | null,
"id": string,
"notes": string | null,
"patient_id": string,
"payment_status": Database["public"]['Enums']["payment_state"],
"status": Database["public"]['Enums']["diagnostic_booking_status"],
"subtotal_amount": number,
"total_amount": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "diagnostic_bookings"
        isOneToOne: true
        isSetofReturn: false
      } },
"check_and_increment_booking_rate_limit":
{ Args: { "p_bucket_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"confirm_appointment_arrival":
{ Args: { "p_appointment_id": string }; Returns: {
              "appointment_ref": string,
"arrived_at": string | null,
"booked_by_user_id": string | null,
"booking_source": Database["public"]['Enums']["booking_source"],
"branch_id": string,
"cancellation_reason": string | null,
"cancelled_at": string | null,
"checked_in_at": string | null,
"chief_complaint": string | null,
"completed_at": string | null,
"consultation_fee_snapshot": number,
"created_at": string,
"currency": string,
"discount_amount": number,
"doctor_id": string,
"ends_at": string,
"hold_expires_at": string | null,
"id": string,
"patient_id": string,
"payment_method": string | null,
"payment_reference": string | null,
"payment_status": Database["public"]['Enums']["payment_state"],
"payment_verified_at": string | null,
"payment_verified_by": string | null,
"queue_status": Database["public"]['Enums']["doctor_queue_status"],
"serial_no": number | null,
"session_id": string | null,
"slot_range": unknown,
"starts_at": string,
"status": Database["public"]['Enums']["appointment_status"],
"total_amount": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "doctor_appointments"
        isOneToOne: true
        isSetofReturn: false
      } },
"create_guest_diagnostic_booking":
{ Args: { "p_branch_id": string,"p_collection_mode": Database["public"]['Enums']["collection_mode"],"p_collection_slot_id": string,"p_date_of_birth"?: string,"p_email"?: string,"p_full_name": string,"p_gender"?: string,"p_home_address"?: string,"p_notes"?: string,"p_package_ids"?: (string)[],"p_phone": string,"p_test_ids"?: (string)[] }; Returns: Json
                           },
"create_guest_diagnostic_booking_v2":
{ Args: { "p_branch_id": string,"p_collection_mode": Database["public"]['Enums']["collection_mode"],"p_collection_slot_id": string,"p_date_of_birth"?: string,"p_email"?: string,"p_full_name": string,"p_gender"?: string,"p_home_address"?: string,"p_idempotency_key": string,"p_notes"?: string,"p_package_ids"?: (string)[],"p_phone": string,"p_test_ids"?: (string)[] }; Returns: Json
                           },
"create_guest_doctor_booking":
{ Args: { "p_chief_complaint"?: string,"p_date_of_birth"?: string,"p_email"?: string,"p_full_name": string,"p_gender"?: string,"p_idempotency_key": string,"p_phone": string,"p_session_id": string }; Returns: Json
                           },
"create_report_access_challenge":
{ Args: { "p_booking_ref": string,"p_contact": string,"p_otp_hash": string,"p_ttl_minutes"?: number }; Returns: Json
                           },
"create_report_access_challenge_by_contact":
{ Args: { "p_contact": string,"p_otp_hash": string,"p_ttl_minutes"?: number }; Returns: Json
                           },
"current_doctor_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"current_patient_id":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"generate_doctor_sessions":
{ Args: { "p_branch_id"?: string,"p_doctor_id"?: string,"p_from_date": string,"p_to_date": string }; Returns: number
                           },
"has_role":
{ Args: { "_role": Database["public"]['Enums']["app_role"] }; Returns: boolean
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"issue_appointment_serial_number":
{ Args: { "p_appointment_id": string }; Returns: {
              "appointment_ref": string,
"arrived_at": string | null,
"booked_by_user_id": string | null,
"booking_source": Database["public"]['Enums']["booking_source"],
"branch_id": string,
"cancellation_reason": string | null,
"cancelled_at": string | null,
"checked_in_at": string | null,
"chief_complaint": string | null,
"completed_at": string | null,
"consultation_fee_snapshot": number,
"created_at": string,
"currency": string,
"discount_amount": number,
"doctor_id": string,
"ends_at": string,
"hold_expires_at": string | null,
"id": string,
"patient_id": string,
"payment_method": string | null,
"payment_reference": string | null,
"payment_status": Database["public"]['Enums']["payment_state"],
"payment_verified_at": string | null,
"payment_verified_by": string | null,
"queue_status": Database["public"]['Enums']["doctor_queue_status"],
"serial_no": number | null,
"session_id": string | null,
"slot_range": unknown,
"starts_at": string,
"status": Database["public"]['Enums']["appointment_status"],
"total_amount": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "doctor_appointments"
        isOneToOne: true
        isSetofReturn: false
      } },
"link_patient_profile":
{ Args: { "p_patient_id": string,"p_profile_id": string }; Returns: undefined
                           },
"lookup_patient_report_links":
{ Args: { "p_phone": string }; Returns: {
              "created_at": string,"external_url": string,"file_name": string,"id": string,"patient_name": string,"source_type": string,"storage_path": string,"title": string
            }[]
                           },
"prepare_payment_order_for_booking":
{ Args: { "p_booking_ref": string,"p_booking_type": string,"p_idempotency_key": string,"p_provider": Database["public"]['Enums']["payment_provider"] }; Returns: Json
                           },
"process_payment_webhook_event":
{ Args: { "p_amount"?: number,"p_event_type": string,"p_failure_reason"?: string,"p_gateway_event_id": string,"p_gateway_order_id": string,"p_gateway_payment_id"?: string,"p_method"?: string,"p_payload"?: Json,"p_provider": Database["public"]['Enums']["payment_provider"] }; Returns: Json
                           },
"record_payment_failure":
{ Args: { "p_failure_reason"?: string,"p_gateway_order_id": string,"p_gateway_payment_id"?: string,"p_provider": Database["public"]['Enums']["payment_provider"],"p_raw_reference"?: Json }; Returns: Json
                           },
"record_payment_refund":
{ Args: { "p_gateway_refund_id"?: string,"p_payment_order_id": string,"p_reason"?: string,"p_refund_amount": number }; Returns: Json
                           },
"record_verified_payment":
{ Args: { "p_amount": number,"p_gateway_order_id": string,"p_gateway_payment_id": string,"p_method"?: string,"p_provider": Database["public"]['Enums']["payment_provider"],"p_raw_reference"?: Json }; Returns: Json
                           },
"register_walkin_doctor_appointment":
{ Args: { "p_chief_complaint"?: string,"p_date_of_birth"?: string,"p_email"?: string,"p_full_name": string,"p_gender"?: string,"p_phone": string,"p_session_id": string }; Returns: {
              "appointment_ref": string,
"arrived_at": string | null,
"booked_by_user_id": string | null,
"booking_source": Database["public"]['Enums']["booking_source"],
"branch_id": string,
"cancellation_reason": string | null,
"cancelled_at": string | null,
"checked_in_at": string | null,
"chief_complaint": string | null,
"completed_at": string | null,
"consultation_fee_snapshot": number,
"created_at": string,
"currency": string,
"discount_amount": number,
"doctor_id": string,
"ends_at": string,
"hold_expires_at": string | null,
"id": string,
"patient_id": string,
"payment_method": string | null,
"payment_reference": string | null,
"payment_status": Database["public"]['Enums']["payment_state"],
"payment_verified_at": string | null,
"payment_verified_by": string | null,
"queue_status": Database["public"]['Enums']["doctor_queue_status"],
"serial_no": number | null,
"session_id": string | null,
"slot_range": unknown,
"starts_at": string,
"status": Database["public"]['Enums']["appointment_status"],
"total_amount": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "doctor_appointments"
        isOneToOne: true
        isSetofReturn: false
      } },
"update_appointment_queue_status":
{ Args: { "p_appointment_id": string,"p_new_status": Database["public"]['Enums']["doctor_queue_status"],"p_reason"?: string }; Returns: {
              "appointment_ref": string,
"arrived_at": string | null,
"booked_by_user_id": string | null,
"booking_source": Database["public"]['Enums']["booking_source"],
"branch_id": string,
"cancellation_reason": string | null,
"cancelled_at": string | null,
"checked_in_at": string | null,
"chief_complaint": string | null,
"completed_at": string | null,
"consultation_fee_snapshot": number,
"created_at": string,
"currency": string,
"discount_amount": number,
"doctor_id": string,
"ends_at": string,
"hold_expires_at": string | null,
"id": string,
"patient_id": string,
"payment_method": string | null,
"payment_reference": string | null,
"payment_status": Database["public"]['Enums']["payment_state"],
"payment_verified_at": string | null,
"payment_verified_by": string | null,
"queue_status": Database["public"]['Enums']["doctor_queue_status"],
"serial_no": number | null,
"session_id": string | null,
"slot_range": unknown,
"starts_at": string,
"status": Database["public"]['Enums']["appointment_status"],
"total_amount": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "doctor_appointments"
        isOneToOne: true
        isSetofReturn: false
      } },
"verify_appointment_payment":
{ Args: { "p_appointment_id": string,"p_payment_method": string,"p_payment_reference"?: string }; Returns: {
              "appointment_ref": string,
"arrived_at": string | null,
"booked_by_user_id": string | null,
"booking_source": Database["public"]['Enums']["booking_source"],
"branch_id": string,
"cancellation_reason": string | null,
"cancelled_at": string | null,
"checked_in_at": string | null,
"chief_complaint": string | null,
"completed_at": string | null,
"consultation_fee_snapshot": number,
"created_at": string,
"currency": string,
"discount_amount": number,
"doctor_id": string,
"ends_at": string,
"hold_expires_at": string | null,
"id": string,
"patient_id": string,
"payment_method": string | null,
"payment_reference": string | null,
"payment_status": Database["public"]['Enums']["payment_state"],
"payment_verified_at": string | null,
"payment_verified_by": string | null,
"queue_status": Database["public"]['Enums']["doctor_queue_status"],
"serial_no": number | null,
"session_id": string | null,
"slot_range": unknown,
"starts_at": string,
"status": Database["public"]['Enums']["appointment_status"],
"total_amount": number,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "doctor_appointments"
        isOneToOne: true
        isSetofReturn: false
      } },
"verify_report_access_challenge":
{ Args: { "p_booking_ref": string,"p_otp_hash": string }; Returns: Json
                           },
"verify_report_access_challenge_by_contact":
{ Args: { "p_contact": string,"p_otp_hash": string }; Returns: Json
                           }
          }
          Enums: {
            "app_role": "admin"|"receptionist"|"doctor"|"lab_staff"|"patient","appointment_status": "pending_payment"|"confirmed"|"checked_in"|"in_consultation"|"completed"|"cancelled"|"no_show"|"expired","booking_source": "online"|"walk_in","collection_mode": "centre_visit"|"home_collection","diagnostic_booking_status": "pending_payment"|"confirmed"|"checked_in"|"in_progress"|"completed"|"cancelled"|"no_show"|"expired","doctor_queue_status": "not_arrived"|"awaiting_payment"|"waiting"|"in_consultation"|"completed"|"no_show"|"cancelled","doctor_session_status": "scheduled"|"cancelled"|"completed","payment_order_status": "created"|"attempted"|"paid"|"failed"|"cancelled"|"refund_pending"|"refunded"|"partially_refunded","payment_provider": "razorpay"|"cashfree"|"manual","payment_state": "unpaid"|"pending"|"paid"|"failed"|"refund_pending"|"refunded"|"partially_refunded"|"pay_at_centre","report_status": "pending"|"uploaded"|"under_review"|"approved"|"released"|"rejected","sample_status": "awaiting_collection"|"collected"|"received"|"processing"|"completed"|"rejected"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_role": ["admin", "receptionist", "doctor", "lab_staff", "patient"],"appointment_status": ["pending_payment", "confirmed", "checked_in", "in_consultation", "completed", "cancelled", "no_show", "expired"],"booking_source": ["online", "walk_in"],"collection_mode": ["centre_visit", "home_collection"],"diagnostic_booking_status": ["pending_payment", "confirmed", "checked_in", "in_progress", "completed", "cancelled", "no_show", "expired"],"doctor_queue_status": ["not_arrived", "awaiting_payment", "waiting", "in_consultation", "completed", "no_show", "cancelled"],"doctor_session_status": ["scheduled", "cancelled", "completed"],"payment_order_status": ["created", "attempted", "paid", "failed", "cancelled", "refund_pending", "refunded", "partially_refunded"],"payment_provider": ["razorpay", "cashfree", "manual"],"payment_state": ["unpaid", "pending", "paid", "failed", "refund_pending", "refunded", "partially_refunded", "pay_at_centre"],"report_status": ["pending", "uploaded", "under_review", "approved", "released", "rejected"],"sample_status": ["awaiting_collection", "collected", "received", "processing", "completed", "rejected"]
          }
        }
} as const
