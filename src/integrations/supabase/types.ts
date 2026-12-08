export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_audit: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          target: string | null
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          target?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          target?: string | null
        }
        Relationships: []
      }
      airdrop_claims: {
        Row: {
          airdrop_id: string
          claimed_at: string
          id: string
          user_id: string
        }
        Insert: {
          airdrop_id: string
          claimed_at?: string
          id?: string
          user_id: string
        }
        Update: {
          airdrop_id?: string
          claimed_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "airdrop_claims_airdrop_id_fkey"
            columns: ["airdrop_id"]
            isOneToOne: false
            referencedRelation: "airdrops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "airdrop_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      airdrops: {
        Row: {
          amount: number
          asset: string
          created_at: string
          created_by: string | null
          description: string | null
          ends_at: string | null
          id: string
          starts_at: string | null
          status: string
          title: string
        }
        Insert: {
          amount: number
          asset?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          id?: string
          starts_at?: string | null
          status?: string
          title: string
        }
        Update: {
          amount?: number
          asset?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          ends_at?: string | null
          id?: string
          starts_at?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "airdrops_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      alpha_commission_rates: {
        Row: {
          alpha_id: string
          rate: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          alpha_id: string
          rate?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          alpha_id?: string
          rate?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alpha_commission_rates_alpha_id_fkey"
            columns: ["alpha_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      alpha_nominations: {
        Row: {
          created_at: string
          id: string
          nominated_by: string
          nominee_id: string
          reason: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        Insert: {
          created_at?: string
          id?: string
          nominated_by: string
          nominee_id: string
          reason: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          nominated_by?: string
          nominee_id?: string
          reason?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "alpha_nominations_nominated_by_fkey"
            columns: ["nominated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alpha_nominations_nominee_id_fkey"
            columns: ["nominee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_configuration: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      bot_subscription_periods: {
        Row: {
          ends_at: string
          fee: number
          id: string
          kind: string
          position_id: string
          starts_at: string
          user_id: string
        }
        Insert: {
          ends_at: string
          fee?: number
          id?: string
          kind: string
          position_id: string
          starts_at: string
          user_id: string
        }
        Update: {
          ends_at?: string
          fee?: number
          id?: string
          kind?: string
          position_id?: string
          starts_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bot_subscription_periods_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bot_subscription_periods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_trial_claims: {
        Row: {
          claimed_at: string
          position_id: string
          user_id: string
        }
        Insert: {
          claimed_at?: string
          position_id: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          position_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bot_trial_claims_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: true
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bot_trial_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      commissions: {
        Row: {
          amount: number
          asset: string
          award_reason: string | null
          category: string
          created_at: string
          deposit_id: string | null
          from_user_id: string | null
          id: string
          level: number
          rate_snapshot: number | null
          status: string
          user_id: string
        }
        Insert: {
          amount: number
          asset?: string
          award_reason?: string | null
          category?: string
          created_at?: string
          deposit_id?: string | null
          from_user_id?: string | null
          id?: string
          level: number
          rate_snapshot?: number | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          asset?: string
          award_reason?: string | null
          category?: string
          created_at?: string
          deposit_id?: string | null
          from_user_id?: string | null
          id?: string
          level?: number
          rate_snapshot?: number | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "commissions_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_from_user_id_fkey"
            columns: ["from_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      deposit_commission_snapshots: {
        Row: {
          alpha_id: string | null
          asset: string
          confirmed_at: string
          deposit_amount: number
          deposit_id: string
          rate: number
          reversed_at: string | null
        }
        Insert: {
          alpha_id?: string | null
          asset: string
          confirmed_at?: string
          deposit_amount: number
          deposit_id: string
          rate?: number
          reversed_at?: string | null
        }
        Update: {
          alpha_id?: string | null
          asset?: string
          confirmed_at?: string
          deposit_amount?: number
          deposit_id?: string
          rate?: number
          reversed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deposit_commission_snapshots_alpha_id_fkey"
            columns: ["alpha_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposit_commission_snapshots_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: true
            referencedRelation: "deposits"
            referencedColumns: ["id"]
          },
        ]
      }
      deposit_wallets: {
        Row: {
          address: string
          asset: string
          enabled: boolean
          instructions: string
          network: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          address: string
          asset?: string
          enabled?: boolean
          instructions?: string
          network: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          address?: string
          asset?: string
          enabled?: boolean
          instructions?: string
          network?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: []
      }
      deposits: {
        Row: {
          amount: number
          asset: string
          created_at: string
          funded_by: string | null
          id: string
          network: string
          proof_ref: string | null
          receiving_address: string | null
          reference: string | null
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source: string
          status: string
          submitted_at: string | null
          user_id: string
          wallet_network: string | null
          wallet_version: number | null
        }
        Insert: {
          amount: number
          asset: string
          created_at?: string
          funded_by?: string | null
          id?: string
          network: string
          proof_ref?: string | null
          receiving_address?: string | null
          reference?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string
          status?: string
          submitted_at?: string | null
          user_id: string
          wallet_network?: string | null
          wallet_version?: number | null
        }
        Update: {
          amount?: number
          asset?: string
          created_at?: string
          funded_by?: string | null
          id?: string
          network?: string
          proof_ref?: string | null
          receiving_address?: string | null
          reference?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string
          status?: string
          submitted_at?: string | null
          user_id?: string
          wallet_network?: string | null
          wallet_version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "deposits_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposits_wallet_network_fkey"
            columns: ["wallet_network"]
            isOneToOne: false
            referencedRelation: "deposit_wallets"
            referencedColumns: ["network"]
          },
        ]
      }
      kyc_submissions: {
        Row: {
          document_ref: string | null
          id: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          submitted_at: string | null
          user_id: string
        }
        Insert: {
          document_ref?: string | null
          id?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          user_id: string
        }
        Update: {
          document_ref?: string | null
          id?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kyc_submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kyc_submissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_first_deposits: {
        Row: {
          deposit_id: string
          recorded_at: string
          user_id: string
        }
        Insert: {
          deposit_id: string
          recorded_at?: string
          user_id: string
        }
        Update: {
          deposit_id?: string
          recorded_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_first_deposits_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: true
            referencedRelation: "deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_first_deposits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      positions: {
        Row: {
          amount: number
          asset: string
          created_at: string
          daily_rate_snapshot: number | null
          id: string
          lock_days: number
          matures_at: string | null
          mode: string
          monthly_fee_snapshot: number | null
          network: string
          next_reward_at: string | null
          plan_name: string
          plan_slug: string
          principal_released_at: string | null
          started_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          amount: number
          asset: string
          created_at?: string
          daily_rate_snapshot?: number | null
          id?: string
          lock_days?: number
          matures_at?: string | null
          mode?: string
          monthly_fee_snapshot?: number | null
          network: string
          next_reward_at?: string | null
          plan_name: string
          plan_slug: string
          principal_released_at?: string | null
          started_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          asset?: string
          created_at?: string
          daily_rate_snapshot?: number | null
          id?: string
          lock_days?: number
          matures_at?: string | null
          mode?: string
          monthly_fee_snapshot?: number | null
          network?: string
          next_reward_at?: string | null
          plan_name?: string
          plan_slug?: string
          principal_released_at?: string | null
          started_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "positions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          country: string | null
          display_name: string | null
          email: string | null
          id: string
          phone: string | null
          leaderboard_visible: boolean
          preferred_network: string | null
          referral_code: string
          referred_by: string | null
          status: string
          team_joined_at: string | null
          updated_at: string
          username: string | null
          wallet_address: string | null
        }
        Insert: {
          created_at?: string
          country?: string | null
          display_name?: string | null
          email?: string | null
          id: string
          phone?: string | null
          leaderboard_visible?: boolean
          preferred_network?: string | null
          referral_code: string
          referred_by?: string | null
          status?: string
          team_joined_at?: string | null
          updated_at?: string
          username?: string | null
          wallet_address?: string | null
        }
        Update: {
          created_at?: string
          country?: string | null
          display_name?: string | null
          email?: string | null
          id?: string
          phone?: string | null
          leaderboard_visible?: boolean
          preferred_network?: string | null
          referral_code?: string
          referred_by?: string | null
          status?: string
          team_joined_at?: string | null
          updated_at?: string
          username?: string | null
          wallet_address?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_reserve_entries: {
        Row: {
          actor_id: string
          amount: number
          created_at: string
          id: string
          reference: string
        }
        Insert: {
          actor_id: string
          amount: number
          created_at?: string
          id?: string
          reference: string
        }
        Update: {
          actor_id?: string
          amount?: number
          created_at?: string
          id?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_reserve_entries_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staking_reward_cycles: {
        Row: {
          amount: number
          commission_id: string | null
          covered_days: number
          created_at: string
          cycle_end: string
          id: string
          position_id: string
          user_id: string
        }
        Insert: {
          amount: number
          commission_id?: string | null
          covered_days: number
          created_at?: string
          cycle_end: string
          id?: string
          position_id: string
          user_id: string
        }
        Update: {
          amount?: number
          commission_id?: string | null
          covered_days?: number
          created_at?: string
          cycle_end?: string
          id?: string
          position_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staking_reward_cycles_commission_id_fkey"
            columns: ["commission_id"]
            isOneToOne: false
            referencedRelation: "commissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staking_reward_cycles_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staking_reward_cycles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staking_terms: {
        Row: {
          daily_rate: number
          enabled: boolean
          lock_days: number
          max_amount: number
          min_amount: number
          monthly_fee: number
          name: string
          slug: string
          trial_days: number
        }
        Insert: {
          daily_rate: number
          enabled?: boolean
          lock_days: number
          max_amount: number
          min_amount: number
          monthly_fee: number
          name: string
          slug: string
          trial_days: number
        }
        Update: {
          daily_rate?: number
          enabled?: boolean
          lock_days?: number
          max_amount?: number
          min_amount?: number
          monthly_fee?: number
          name?: string
          slug?: string
          trial_days?: number
        }
        Relationships: []
      }
      team_requests: {
        Row: {
          created_at: string
          direction: string
          id: string
          leader_id: string
          member_id: string
          responded_at: string | null
          status: string
        }
        Insert: {
          created_at?: string
          direction: string
          id?: string
          leader_id: string
          member_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          direction?: string
          id?: string
          leader_id?: string
          member_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_requests_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          awarded_at: string
          badge_key: string
          badge_name: string
          id: string
          user_id: string
        }
        Insert: {
          awarded_at?: string
          badge_key: string
          badge_name: string
          id?: string
          user_id: string
        }
        Update: {
          awarded_at?: string
          badge_key?: string
          badge_name?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallet_adjustments: {
        Row: {
          admin_id: string
          amount: number
          asset: string
          created_at: string
          direction: string
          id: string
          reason: string
          user_id: string
        }
        Insert: {
          admin_id: string
          amount: number
          asset?: string
          created_at?: string
          direction: string
          id?: string
          reason: string
          user_id: string
        }
        Update: {
          admin_id?: string
          amount?: number
          asset?: string
          created_at?: string
          direction?: string
          id?: string
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_adjustments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      withdrawals: {
        Row: {
          address: string
          amount: number
          asset: string
          completed_at: string | null
          created_at: string
          id: string
          network: string
          reference: string | null
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        Insert: {
          address: string
          amount: number
          asset: string
          completed_at?: string | null
          created_at?: string
          id?: string
          network: string
          reference?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          address?: string
          amount?: number
          asset?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          network?: string
          reference?: string | null
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdrawals_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "withdrawals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      activate_staking_bot: {
        Args: {
          _amount: number
          _id: string
          _mode: string
          _slug: string
          _trial: boolean
        }
        Returns: string
      }
      admin_adjust_balance: {
        Args: {
          _amount: number
          _asset: string
          _direction: string
          _reason: string
          _user_id: string
        }
        Returns: string
      }
      admin_assign_downline: {
        Args: { _leader: string; _member: string; _reason: string }
        Returns: string
      }
      admin_configure_staking_bot: {
        Args: {
          _days: number
          _enabled: boolean
          _fee: number
          _max: number
          _min: number
          _name: string
          _rate: number
          _slug: string
          _trial: number
        }
        Returns: string
      }
      admin_fund_member: {
        Args: { _amount: number; _reference: string; _user_id: string }
        Returns: string
      }
      admin_fund_reward_reserve: {
        Args: { _amount: number; _confirmed: boolean; _reference: string }
        Returns: string
      }
      admin_process_staking_rewards: { Args: never; Returns: Json }
      admin_review_deposit: {
        Args: { _approve: boolean; _id: string; _reason: string }
        Returns: string
      }
      admin_review_identity: {
        Args: {
          _reason: string
          _status: string
          _submitted_at: string
          _user_id: string
        }
        Returns: string
      }
      admin_review_withdrawal: {
        Args: {
          _action: string
          _id: string
          _reason: string
          _reference: string
        }
        Returns: string
      }
      admin_reviewed_award: {
        Args: {
          _alpha: string
          _amount: number
          _asset: string
          _category: string
          _reason: string
        }
        Returns: string
      }
      admin_save_catalog: { Args: { _value: Json }; Returns: string }
      admin_save_deposit_wallet: {
        Args: {
          _address: string
          _enabled: boolean
          _expected_version: number
          _instructions: string
          _network: string
        }
        Returns: string
      }
      admin_set_alpha_rate: {
        Args: { _alpha: string; _rate: number; _reason: string }
        Returns: string
      }
      admin_set_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      admin_set_status: {
        Args: { _status: string; _user_id: string }
        Returns: boolean
      }
      admin_staking_workspace: { Args: never; Returns: Json }
      apply_referral_code: { Args: { _code: string }; Returns: boolean }
      continue_bot_subscription: { Args: { _id: string }; Returns: string }
      create_manual_deposit: {
        Args: { _amount: number; _network: string; _wallet_version: number }
        Returns: string
      }
      deposit_member_eligible: { Args: { _id: string }; Returns: boolean }
      deposit_proof_metadata_valid: {
        Args: { _metadata: Json }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invite_team_member: {
        Args: { _member_username: string }
        Returns: string
      }
      is_active_alpha: { Args: { _id: string }; Returns: boolean }
      is_nano_member: { Args: { _id: string }; Returns: boolean }
      is_team_member: { Args: { _id: string }; Returns: boolean }
      leadership_workspace: { Args: never; Returns: Json }
      my_active_direct_stakers: { Args: never; Returns: number }
      my_leader: {
        Args: never
        Returns: {
          leader_name: string
          leader_username: string
        }[]
      }
      my_staking_workspace: { Args: never; Returns: Json }
      my_team_requests: {
        Args: never
        Returns: {
          awaits_me: boolean
          created_at: string
          direction: string
          id: string
          other_name: string
          other_username: string
          status: string
        }[]
      }
      my_withdrawal_balance: { Args: never; Returns: Json }
      nominate_alpha: {
        Args: { _reason: string; _username: string }
        Returns: string
      }
      process_staking_rewards: { Args: never; Returns: Json }
      recognition_board: {
        Args: never
        Returns: {
          badge_count: number
          member_id: string
          member_name: string
          tier: string
          username: string
        }[]
      }
      referral_summary: {
        Args: never
        Returns: {
          direct_count: number
          total_count: number
        }[]
      }
      referral_tree: {
        Args: { _max_depth?: number }
        Returns: {
          code: string
          depth: number
          joined_at: string
          member_id: string
          member_name: string
        }[]
      }
      release_matured_principal: { Args: { _id: string }; Returns: string }
      request_earnings_withdrawal: {
        Args: {
          _address: string
          _amount: number
          _id: string
          _network: string
        }
        Returns: string
      }
      request_team: { Args: { _leader_username: string }; Returns: string }
      respond_team_request: {
        Args: { _accept: boolean; _id: string }
        Returns: string
      }
      review_alpha_nomination: {
        Args: { _approve: boolean; _id: string; _note: string }
        Returns: string
      }
      staking_reserve_balance: { Args: never; Returns: number }
      staking_wallet: { Args: { _id: string }; Returns: number }
      submit_deposit_with_proof: {
        Args: {
          _amount: number
          _id: string
          _network: string
          _proof_ref: string
          _reference: string
          _wallet_version: number
        }
        Returns: string
      }
      submit_kyc: { Args: { _document_ref: string }; Returns: string }
      submit_manual_deposit: {
        Args: { _id: string; _proof_ref: string; _reference: string }
        Returns: string
      }
      team_descendants: {
        Args: { _root: string }
        Returns: {
          depth: number
          member_id: string
        }[]
      }
      withdrawal_available: { Args: { _id: string }; Returns: number }
      withdrawal_member_eligible: { Args: { _id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "nano" | "alpha" | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["nano", "alpha", "admin"],
    },
  },
} as const
