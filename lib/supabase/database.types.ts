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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          color: string
          created_at: string | null
          current_balance: number | null
          id: string
          is_primary: boolean
          kind: string
          name: string
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string | null
          current_balance?: number | null
          id?: string
          is_primary?: boolean
          kind?: string
          name: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          color?: string
          created_at?: string | null
          current_balance?: number | null
          id?: string
          is_primary?: boolean
          kind?: string
          name?: string
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      budget_periods: {
        Row: {
          amount: number
          budget_id: string
          created_at: string | null
          id: string
          period_month: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          budget_id: string
          created_at?: string | null
          id?: string
          period_month: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          budget_id?: string
          created_at?: string | null
          id?: string
          period_month?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "budget_periods_budget_id_fkey"
            columns: ["budget_id"]
            isOneToOne: false
            referencedRelation: "budgets"
            referencedColumns: ["id"]
          },
        ]
      }
      budgets: {
        Row: {
          amount: number
          created_at: string | null
          id: string
          is_active: boolean
          movement_type_id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string | null
          id?: string
          is_active?: boolean
          movement_type_id: string
          updated_at?: string | null
          user_id?: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          id?: string
          is_active?: boolean
          movement_type_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_movement_type_id_fkey"
            columns: ["movement_type_id"]
            isOneToOne: false
            referencedRelation: "movement_types"
            referencedColumns: ["id"]
          },
        ]
      }
      cda_terms: {
        Row: {
          account_id: string
          annual_rate: number
          created_at: string | null
          institution: string | null
          interest_frequency: string
          maturity_date: string
          payout_account_id: string | null
          principal: number
          start_date: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          annual_rate: number
          created_at?: string | null
          institution?: string | null
          interest_frequency: string
          maturity_date: string
          payout_account_id?: string | null
          principal: number
          start_date: string
          updated_at?: string | null
          user_id?: string
        }
        Update: {
          account_id?: string
          annual_rate?: number
          created_at?: string | null
          institution?: string | null
          interest_frequency?: string
          maturity_date?: string
          payout_account_id?: string | null
          principal?: number
          start_date?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cda_terms_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: true
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cda_terms_payout_account_id_fkey"
            columns: ["payout_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      debts: {
        Row: {
          amount: number
          amount_mode: string
          created_at: string | null
          first_due_date: string
          id: string
          initial_paid_installments: number
          is_finished: boolean
          kind: string
          movement_type_id: string
          name: string
          total_installments: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          amount_mode: string
          created_at?: string | null
          first_due_date: string
          id?: string
          initial_paid_installments?: number
          is_finished?: boolean
          kind: string
          movement_type_id: string
          name: string
          total_installments?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Update: {
          amount?: number
          amount_mode?: string
          created_at?: string | null
          first_due_date?: string
          id?: string
          initial_paid_installments?: number
          is_finished?: boolean
          kind?: string
          movement_type_id?: string
          name?: string
          total_installments?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "debts_movement_type_id_fkey"
            columns: ["movement_type_id"]
            isOneToOne: false
            referencedRelation: "movement_types"
            referencedColumns: ["id"]
          },
        ]
      }
      movement_types: {
        Row: {
          color: string
          created_at: string | null
          description: string | null
          exclude_from_expense_charts: boolean
          id: string
          name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string | null
          description?: string | null
          exclude_from_expense_charts?: boolean
          id?: string
          name: string
          updated_at?: string | null
        }
        Update: {
          color?: string
          created_at?: string | null
          description?: string | null
          exclude_from_expense_charts?: boolean
          id?: string
          name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      movements: {
        Row: {
          account_id: string
          amount: number
          created_at: string | null
          date: string
          debt_id: string | null
          description: string
          external_id: string | null
          fund_unit_value: number | null
          id: string
          investment_account_id: string | null
          movement_type_id: string
          transfer_id: string | null
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          created_at?: string | null
          date?: string
          debt_id?: string | null
          description: string
          external_id?: string | null
          fund_unit_value?: number | null
          id?: string
          investment_account_id?: string | null
          movement_type_id: string
          transfer_id?: string | null
          type: string
          updated_at?: string | null
        }
        Update: {
          account_id?: string
          amount?: number
          created_at?: string | null
          date?: string
          debt_id?: string | null
          description?: string
          external_id?: string | null
          fund_unit_value?: number | null
          id?: string
          investment_account_id?: string | null
          movement_type_id?: string
          transfer_id?: string | null
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "movements_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movements_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "debts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movements_investment_account_id_fkey"
            columns: ["investment_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movements_movement_type_id_fkey"
            columns: ["movement_type_id"]
            isOneToOne: false
            referencedRelation: "movement_types"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_cda_interest_payment: {
        Args: {
          p_account_id: string
          p_amount: number
          p_cda_account_id: string
          p_date: string
          p_description: string
        }
        Returns: string
      }
      create_debt_payment: {
        Args: {
          p_account_id: string
          p_amount: number
          p_date: string
          p_debt_id: string
          p_description: string
        }
        Returns: string
      }
      create_fund_operation: {
        Args: {
          p_amount: number
          p_bank_account_id: string
          p_date: string
          p_description: string
          p_direction: string
          p_fund_account_id: string
          p_unit_value: number
        }
        Returns: string
      }
      create_investment: {
        Args: {
          p_account_id: string
          p_annual_rate: number
          p_color: string
          p_funding_account_id: string
          p_institution: string
          p_interest_frequency: string
          p_kind: string
          p_maturity_date: string
          p_name: string
          p_payout_account_id: string
          p_principal: number
          p_start_date: string
        }
        Returns: string
      }
      create_transfer: {
        Args: {
          p_amount: number
          p_date: string
          p_description: string
          p_from_account_id: string
          p_to_account_id: string
        }
        Returns: string
      }
      delete_transfer: { Args: { p_transfer_id: string }; Returns: undefined }
      ensure_budget_periods: { Args: { p_month?: string }; Returns: number }
      get_budget_history: {
        Args: { p_budget_id: string; p_months?: number }
        Returns: {
          amount_limit: number
          period_month: string
          spent: number
        }[]
      }
      get_budget_status: {
        Args: { p_month?: string }
        Returns: {
          amount_limit: number
          budget_id: string
          color: string
          is_active: boolean
          movement_type_id: string
          name: string
          spent: number
        }[]
      }
      get_daily_expenses_by_movement_type: {
        Args: {
          p_account_id?: string
          p_end_date: string
          p_start_date: string
        }
        Returns: {
          amounts: number[]
          color: string
          days: string[]
          movement_type_id: string
          name: string
          total: number
        }[]
      }
      get_debts_month_status: {
        Args: { p_month: string }
        Returns: {
          amount: number
          amount_mode: string
          debt_id: string
          due_date: string
          due_installment_number: number
          due_paid: boolean
          finished: boolean
          kind: string
          month_paid_amount: number
          month_payments_count: number
          movement_type_color: string
          name: string
          next_due_date: string
          overdue_count: number
          total_installments: number
        }[]
      }
      get_debts_status: {
        Args: { p_debt_id?: string }
        Returns: {
          amount: number
          amount_mode: string
          created_at: string
          finished: boolean
          first_due_date: string
          id: string
          initial_paid_installments: number
          is_finished: boolean
          kind: string
          movement_type_color: string
          movement_type_id: string
          movement_type_name: string
          name: string
          next_due_date: string
          paid_amount: number
          paid_installments: number
          payments_count: number
          remaining_amount: number
          remaining_installments: number
          total_installments: number
          updated_at: string
          user_id: string
        }[]
      }
      get_expenses_by_movement_type: {
        Args: {
          p_account_id?: string
          p_end_date?: string
          p_start_date?: string
        }
        Returns: {
          color: string
          movement_type_id: string
          name: string
          total: number
        }[]
      }
      get_investments_status: {
        Args: { p_account_id?: string }
        Returns: {
          account_id: string
          annual_rate: number
          color: string
          current_balance: number
          fund_last_unit_value: number
          fund_last_unit_value_date: string
          fund_missing_unit_values: number
          fund_net_invested: number
          fund_units: number
          institution: string
          interest_frequency: string
          interest_payments_count: number
          kind: string
          maturity_date: string
          name: string
          next_interest_date: string
          payout_account_id: string
          payout_account_name: string
          principal: number
          returns_total: number
          start_date: string
        }[]
      }
      get_monthly_flow: {
        Args: {
          p_account_id?: string
          p_end_date?: string
          p_start_date?: string
        }
        Returns: {
          expense: number
          income: number
          month: string
        }[]
      }
      get_movements_totals: {
        Args: {
          p_account_id?: string
          p_end_date?: string
          p_movement_type_id?: string
          p_start_date?: string
        }
        Returns: {
          expense: number
          income: number
        }[]
      }
      register_fund_valuation: {
        Args: { p_account_id: string; p_date: string; p_unit_value: number }
        Returns: string
      }
      update_investment: {
        Args: {
          p_account_id: string
          p_annual_rate: number
          p_color: string
          p_institution: string
          p_interest_frequency: string
          p_maturity_date: string
          p_name: string
          p_payout_account_id: string
          p_principal: number
          p_start_date: string
        }
        Returns: undefined
      }
      update_transfer: {
        Args: {
          p_amount: number
          p_date: string
          p_description: string
          p_from_account_id: string
          p_to_account_id: string
          p_transfer_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
