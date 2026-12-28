import { supabase } from '@/services/supabase';
import type {
  AttendanceCorrectionRequest,
  AttendanceRecord,
  BreakRecord,
  BreakType,
  CompanySettings,
} from '@/types/database.types';

export const attendanceService = {
  async getCompanySettings(): Promise<CompanySettings | null> {
    const { data, error } = await supabase.from('company_settings').select('*').limit(1).maybeSingle();
    if (error) throw error;
    return data as CompanySettings | null;
  },

  async updateCompanySettings(
    id: string,
    payload: Partial<
      Pick<
        CompanySettings,
        | 'company_name'
        | 'work_start_time'
        | 'work_end_time'
        | 'late_threshold_minutes'
        | 'half_day_threshold_minutes'
        | 'auto_pause_task_on_break'
      >
    >
  ): Promise<CompanySettings> {
    const { data, error } = await supabase
      .from('company_settings')
      .update(payload)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return data as CompanySettings;
  },

  async getOpenAttendance(userId: string): Promise<AttendanceRecord | null> {
    const { data, error } = await supabase
      .from('attendance')
      .select('*, breaks(*)')
      .eq('user_id', userId)
      .is('check_out_at', null)
      .maybeSingle();
    if (error) throw error;
    return data as AttendanceRecord | null;
  },

  async getActiveBreak(userId: string): Promise<BreakRecord | null> {
    const { data, error } = await supabase
      .from('breaks')
      .select('*')
      .eq('user_id', userId)
      .is('end_at', null)
      .maybeSingle();
    if (error) throw error;
    return data as BreakRecord | null;
  },

  async checkIn(notes?: string): Promise<AttendanceRecord> {
    const { data, error } = await supabase.rpc('check_in', { p_notes: notes ?? null });
    if (error) throw error;
    return data as AttendanceRecord;
  },

  async startBreak(breakType: BreakType = 'short', notes?: string): Promise<BreakRecord> {
    const { data, error } = await supabase.rpc('start_break', {
      p_break_type: breakType,
      p_notes: notes ?? null,
    });
    if (error) throw error;
    return data as BreakRecord;
  },

  async endBreak(): Promise<BreakRecord> {
    const { data, error } = await supabase.rpc('end_break');
    if (error) throw error;
    return data as BreakRecord;
  },

  async checkOut(notes?: string): Promise<AttendanceRecord> {
    const { data, error } = await supabase.rpc('check_out', { p_notes: notes ?? null });
    if (error) throw error;
    return data as AttendanceRecord;
  },

  async getMyAttendanceHistory(userId: string, limit = 500): Promise<AttendanceRecord[]> {
    const { data, error } = await supabase
      .from('attendance')
      .select('*, breaks(*)')
      .eq('user_id', userId)
      .order('work_date', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as AttendanceRecord[];
  },

  async getAllAttendance(filters?: {
    fromDate?: string;
    toDate?: string;
    userId?: string;
    limit?: number;
  }): Promise<AttendanceRecord[]> {
    let query = supabase
      .from('attendance')
      .select('*, profile:profiles(*), breaks(*)')
      .order('work_date', { ascending: false })
      .limit(filters?.limit ?? 1000);

    if (filters?.fromDate) query = query.gte('work_date', filters.fromDate);
    if (filters?.toDate) query = query.lte('work_date', filters.toDate);
    if (filters?.userId) query = query.eq('user_id', filters.userId);

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as AttendanceRecord[];
  },

  async createCorrectionRequest(payload: {
    attendance_id: string;
    user_id: string;
    requested_check_in: string;
    requested_check_out: string | null;
    reason: string;
  }): Promise<AttendanceCorrectionRequest> {
    const { data, error } = await supabase
      .from('attendance_correction_requests')
      .insert({
        attendance_id: payload.attendance_id,
        user_id: payload.user_id,
        requested_check_in: payload.requested_check_in,
        requested_check_out: payload.requested_check_out,
        reason: payload.reason,
        status: 'pending',
      })
      .select('*')
      .single();
    if (error) throw error;
    return data as AttendanceCorrectionRequest;
  },

  async getCorrectionRequests(userId?: string): Promise<AttendanceCorrectionRequest[]> {
    let query = supabase
      .from('attendance_correction_requests')
      .select('*, profile:profiles!attendance_correction_requests_user_id_fkey(*), attendance:attendance(*)')
      .order('created_at', { ascending: false });

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as AttendanceCorrectionRequest[];
  },

  async reviewCorrectionRequest(
    requestId: string,
    decision: 'approved' | 'rejected',
    reviewNotes?: string
  ): Promise<AttendanceCorrectionRequest> {
    const { data, error } = await supabase.rpc('review_attendance_correction', {
      p_request_id: requestId,
      p_decision: decision,
      p_review_notes: reviewNotes ?? null,
    });
    if (error) throw error;
    return data as AttendanceCorrectionRequest;
  },
};
