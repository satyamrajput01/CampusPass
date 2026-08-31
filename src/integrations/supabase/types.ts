export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      exit_logs: {
        Row: {
          id: string;
          request_id: string;
          scanned_at: string;
          scanned_by: string | null;
        };
        Insert: {
          id?: string;
          request_id: string;
          scanned_at?: string;
          scanned_by?: string | null;
        };
        Update: {
          id?: string;
          request_id?: string;
          scanned_at?: string;
          scanned_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "exit_logs_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "outpass_requests";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exit_logs_scanned_by_fkey";
            columns: ["scanned_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string | null;
          created_at: string;
          id: string;
          is_read: boolean;
          message: string | null;
          read: boolean;
          title: string;
          user_id: string;
        };
        Insert: {
          body?: string | null;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          message?: string | null;
          read?: boolean;
          title: string;
          user_id: string;
        };
        Update: {
          body?: string | null;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          message?: string | null;
          read?: boolean;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      outpass_requests: {
        Row: {
          approved_at: string | null;
          category: Database["public"]["Enums"]["request_category"];
          created_at: string;
          exit_date: string;
          exit_time: string;
          expected_return: string | null;
          expires_at: string | null;
          hod_id: string;
          hod_remarks: string | null;
          id: string;
          mentor_id: string;
          mentor_remarks: string | null;
          parent_contact_status: string | null;
          parent_contact_time: string | null;
          pass_id: string | null;
          reason: string;
          revoke_reason: string | null;
          revoked_at: string | null;
          secure_token: string | null;
          status: Database["public"]["Enums"]["request_status"];
          student_email: string;
          student_id: string;
          updated_at: string;
          used_at: string | null;
        };
        Insert: {
          approved_at?: string | null;
          category: Database["public"]["Enums"]["request_category"];
          created_at?: string;
          exit_date: string;
          exit_time: string;
          expected_return?: string | null;
          expires_at?: string | null;
          hod_id: string;
          hod_remarks?: string | null;
          id?: string;
          mentor_id: string;
          mentor_remarks?: string | null;
          parent_contact_status?: string | null;
          parent_contact_time?: string | null;
          pass_id?: string | null;
          reason: string;
          revoke_reason?: string | null;
          revoked_at?: string | null;
          secure_token?: string | null;
          status?: Database["public"]["Enums"]["request_status"];
          student_email?: string;
          student_id: string;
          updated_at?: string;
          used_at?: string | null;
        };
        Update: {
          approved_at?: string | null;
          category?: Database["public"]["Enums"]["request_category"];
          created_at?: string;
          exit_date?: string;
          exit_time?: string;
          expected_return?: string | null;
          expires_at?: string | null;
          hod_id?: string;
          hod_remarks?: string | null;
          id?: string;
          mentor_id?: string;
          mentor_remarks?: string | null;
          parent_contact_status?: string | null;
          parent_contact_time?: string | null;
          pass_id?: string | null;
          reason?: string;
          revoke_reason?: string | null;
          revoked_at?: string | null;
          secure_token?: string | null;
          status?: Database["public"]["Enums"]["request_status"];
          student_email?: string;
          student_id?: string;
          updated_at?: string;
          used_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "outpass_requests_hod_id_fkey";
            columns: ["hod_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "outpass_requests_mentor_id_fkey";
            columns: ["mentor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "outpass_requests_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          department: string | null;
          email: string;
          full_name: string;
          hod_id: string | null;
          id: string;
          mentor_id: string | null;
          parent_mobile: string | null;
          parent_name: string | null;
          roll_number: string | null;
          section: string | null;
          student_mobile: string | null;
        };
        Insert: {
          created_at?: string;
          department?: string | null;
          email: string;
          full_name: string;
          hod_id?: string | null;
          id: string;
          mentor_id?: string | null;
          parent_mobile?: string | null;
          parent_name?: string | null;
          roll_number?: string | null;
          section?: string | null;
          student_mobile?: string | null;
        };
        Update: {
          created_at?: string;
          department?: string | null;
          email?: string;
          full_name?: string;
          hod_id?: string | null;
          id?: string;
          mentor_id?: string | null;
          parent_mobile?: string | null;
          parent_name?: string | null;
          roll_number?: string | null;
          section?: string | null;
          student_mobile?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_hod_id_fkey";
            columns: ["hod_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "profiles_mentor_id_fkey";
            columns: ["mentor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      request_timeline: {
        Row: {
          actor_id: string | null;
          actor_name: string | null;
          created_at: string;
          event: string;
          id: string;
          note: string | null;
          request_id: string;
        };
        Insert: {
          actor_id?: string | null;
          actor_name?: string | null;
          created_at?: string;
          event: string;
          id?: string;
          note?: string | null;
          request_id: string;
        };
        Update: {
          actor_id?: string | null;
          actor_name?: string | null;
          created_at?: string;
          event?: string;
          id?: string;
          note?: string | null;
          request_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "request_timeline_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "request_timeline_request_id_fkey";
            columns: ["request_id"];
            isOneToOne: false;
            referencedRelation: "outpass_requests";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      current_user_has_role: {
        Args: { _role: Database["public"]["Enums"]["app_role"] };
        Returns: boolean;
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: "student" | "mentor" | "hod" | "security" | "admin";
      request_category: "emergency" | "medical" | "personal" | "academic" | "other";
      request_status:
        | "PENDING_MENTOR"
        | "REJECTED_BY_MENTOR"
        | "PENDING_HOD"
        | "REJECTED_BY_HOD"
        | "ACTIVE"
        | "USED"
        | "EXPIRED"
        | "REVOKED";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "mentor", "hod", "security", "admin"],
      request_category: ["emergency", "medical", "personal", "academic", "other"],
      request_status: [
        "PENDING_MENTOR",
        "REJECTED_BY_MENTOR",
        "PENDING_HOD",
        "REJECTED_BY_HOD",
        "ACTIVE",
        "USED",
        "EXPIRED",
        "REVOKED",
      ],
    },
  },
} as const;
