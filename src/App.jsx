import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Plus,
  Search,
  Download,
  Printer,
  ShieldCheck,
  UserCog,
  FileText,
  Building2,
  Check,
  X,
  Save,
  ClipboardList,
  UserPlus,
} from 'lucide-react';

// --- Storage Keys (Works offline & on Vercel without Firebase setup) ---
const STORAGE_KEYS = {
  staff: 'hca_staff_v1',
  attendance: 'hca_attendance_v1',
  leaves: 'hca_leaves_v1',
};

// --- Constants & Seed Data ---
const DEPARTMENTS = ['All', 'Teaching', 'Non-Teaching', 'Admin', 'Lab Staff'];
const LEAVE_TYPES = [
  'Casual Leave',
  'Medical Leave',
  'Earned Leave',
  'Station Leave',
  'Half Day',
];
const ATTENDANCE_STATUSES = ['Present', 'On Leave', 'Absent', 'Half Day'];

const getTodayString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const SEED_STAFF = [
  {
    id: 'staff-1',
    name: 'Dr. J. P. Singh',
    designation: 'Professor & HOD',
    department: 'Teaching',
    staffType: 'Permanent',
    subject: 'Commerce',
  },
  {
    id: 'staff-2',
    name: 'Prof. Sanjay Khanna',
    designation: 'Associate Professor',
    department: 'Teaching',
    staffType: 'Permanent',
    subject: 'Economics',
  },
  {
    id: 'staff-3',
    name: 'Ritu Jaitley',
    designation: 'Assistant Professor',
    department: 'Teaching',
    staffType: 'Permanent',
    subject: 'English Literature',
  },
  {
    id: 'staff-4',
    name: 'Dr. Meenakshi Sharma',
    designation: 'Associate Professor',
    department: 'Teaching',
    staffType: 'Permanent',
    subject: 'Computer Science',
  },
  {
    id: 'staff-5',
    name: 'Lalit Sharma',
    designation: 'Office Superintendent',
    department: 'Admin',
    staffType: 'Permanent',
    subject: 'Administration',
  },
  {
    id: 'staff-6',
    name: 'Joginder Sharma',
    designation: 'Senior Clerk',
    department: 'Non-Teaching',
    staffType: 'Permanent',
    subject: 'Accounts',
  },
  {
    id: 'staff-7',
    name: 'Harpreet Kaur',
    designation: 'Lab Assistant',
    department: 'Lab Staff',
    staffType: 'Permanent',
    subject: 'Physics Lab',
  },
  {
    id: 'staff-8',
    name: 'Rajesh Verma',
    designation: 'Lab Technician',
    department: 'Lab Staff',
    staffType: 'Contractual',
    subject: 'Chemistry Lab',
  },
  {
    id: 'staff-9',
    name: 'Sunita Rani',
    designation: 'Library Restorer',
    department: 'Non-Teaching',
    staffType: 'Permanent',
    subject: 'Central Library',
  },
  {
    id: 'staff-10',
    name: 'Vikramjit Singh',
    designation: 'Data Entry Operator',
    department: 'Admin',
    staffType: 'Contractual',
    subject: 'Principal Office',
  },
];

const buildSeedLeaves = (today) => [
  {
    id: 'leave-seed-1',
    staffId: 'staff-2',
    staffName: 'Prof. Sanjay Khanna',
    designation: 'Associate Professor',
    department: 'Teaching',
    leaveType: 'Casual Leave',
    startDate: today,
    endDate: today,
    reason: 'Urgent family work in Chandigarh.',
    status: 'Pending',
    remarks: '',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'leave-seed-2',
    staffId: 'staff-6',
    staffName: 'Joginder Sharma',
    designation: 'Senior Clerk',
    department: 'Non-Teaching',
    leaveType: 'Medical Leave',
    startDate: today,
    endDate: today,
    reason: 'Routine medical checkup at Civil Hospital.',
    status: 'Pending',
    remarks: '',
    createdAt: new Date(Date.now() - 3600000).toISOString(),
  },
];

const loadFromStorage = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

// --- Helper Badge Components ---
const StatusBadge = ({ status }) => {
  const styles = {
    Present: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'On Leave': 'bg-amber-50 text-amber-800 border-amber-200',
    Pending: 'bg-amber-50 text-amber-800 border-amber-200',
    'Half Day': 'bg-sky-50 text-sky-700 border-sky-200',
    Absent: 'bg-rose-50 text-rose-700 border-rose-200',
    Disapproved: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        styles[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {status}
    </span>
  );
};

const DeptBadge = ({ dept }) => {
  const styles = {
    Teaching: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    'Non-Teaching': 'bg-slate-100 text-slate-700 border-slate-200',
    Admin: 'bg-amber-50 text-amber-900 border-amber-200',
    'Lab Staff': 'bg-teal-50 text-teal-800 border-teal-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${
        styles[dept] || 'bg-slate-50 text-slate-600 border-slate-200'
      }`}
    >
      {dept}
    </span>
  );
};

export default function App() {
  // Navigation & Roles
  const [role, setRole] = useState('operator'); // 'operator' | 'principal'
  const [operatorTab, setOperatorTab] = useState('attendance'); // 'attendance' | 'leave' | 'directory' | 'tracker'
  const [selectedDate, setSelectedDate] = useState(getTodayString());

  // State persisted in localStorage
  const [staffList, setStaffList] = useState(() =>
    loadFromStorage(STORAGE_KEYS.staff, SEED_STAFF)
  );
  const [attendanceDocs, setAttendanceDocs] = useState(() => {
    const today = getTodayString();
    const initialRecords = {};
    SEED_STAFF.forEach((s) => {
      if (s.id === 'staff-2' || s.id === 'staff-6') initialRecords[s.id] = 'On Leave';
      else if (s.id === 'staff-8') initialRecords[s.id] = 'Half Day';
      else initialRecords[s.id] = 'Present';
    });
    return loadFromStorage(STORAGE_KEYS.attendance, [
      { date: today, id: today, records: initialRecords, updatedAt: new Date().toISOString() },
    ]);
  });
  const [leaveRequests, setLeaveRequests] = useState(() =>
    loadFromStorage(STORAGE_KEYS.leaves, buildSeedLeaves(getTodayString()))
  );

  // Local draft state for attendance marking
  const [draftAttendance, setDraftAttendance] = useState({});
  const [deptFilter, setDeptFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [principalStatusFilter, setPrincipalStatusFilter] = useState('All');
  const [savingAttendance, setSavingAttendance] = useState(false);

  // Principal remarks map keyed by leaveId
  const [remarksMap, setRemarksMap] = useState({});

  // Add Leave Form state
  const [leaveForm, setLeaveForm] = useState({
    staffId: '',
    leaveType: 'Casual Leave',
    startDate: getTodayString(),
    endDate: getTodayString(),
    reason: '',
  });
  const [submittingLeave, setSubmittingLeave] = useState(false);

  // Add Staff Form state
  const [staffForm, setStaffForm] = useState({
    name: '',
    designation: '',
    department: 'Teaching',
    staffType: 'Permanent',
    subject: '',
  });
  const [submittingStaff, setSubmittingStaff] = useState(false);

  // Toast notification state
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // Persist changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.staff, JSON.stringify(staffList));
    } catch {}
  }, [staffList]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.attendance, JSON.stringify(attendanceDocs));
    } catch {}
  }, [attendanceDocs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.leaves, JSON.stringify(leaveRequests));
    } catch {}
  }, [leaveRequests]);

  // Sync draftAttendance whenever selectedDate or saved attendanceDocs change
  const savedDayRecords = useMemo(() => {
    const found = attendanceDocs.find((d) => d.id === selectedDate || d.date === selectedDate);
    return found?.records || {};
  }, [attendanceDocs, selectedDate]);

  useEffect(() => {
    const nextDraft = {};
    staffList.forEach((s) => {
      nextDraft[s.id] = savedDayRecords[s.id] || 'Present';
    });
    setDraftAttendance(nextDraft);
  }, [staffList, savedDayRecords, selectedDate]);

  // --- Computed Metrics for Selected Date ---
  const kpiStats = useMemo(() => {
    const total = staffList.length;
    let present = 0;
    let onLeave = 0;
    let absent = 0;
    let halfDay = 0;

    staffList.forEach((s) => {
      const st = savedDayRecords[s.id] || draftAttendance[s.id] || 'Present';
      if (st === 'Present') present += 1;
      else if (st === 'On Leave') onLeave += 1;
      else if (st === 'Absent') absent += 1;
      else if (st === 'Half Day') halfDay += 1;
    });

    const pendingLeaves = leaveRequests.filter((l) => l.status === 'Pending').length;
    return { total, present, onLeave, absent, halfDay, pendingLeaves };
  }, [staffList, savedDayRecords, draftAttendance, leaveRequests]);

  const filteredStaff = useMemo(() => {
    return staffList.filter((s) => {
      const matchesDept = deptFilter === 'All' || s.department === deptFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        (s.name || '').toLowerCase().includes(q) ||
        (s.designation || '').toLowerCase().includes(q) ||
        (s.subject || '').toLowerCase().includes(q);
      return matchesDept && matchesQuery;
    });
  }, [staffList, deptFilter, searchQuery]);

  const principalFilteredStaff = useMemo(() => {
    return filteredStaff.filter((s) => {
      if (principalStatusFilter === 'All') return true;
      const st = savedDayRecords[s.id] || draftAttendance[s.id] || 'Present';
      return st === principalStatusFilter;
    });
  }, [filteredStaff, principalStatusFilter, savedDayRecords, draftAttendance]);

  const pendingQueue = useMemo(
    () => leaveRequests.filter((l) => l.status === 'Pending'),
    [leaveRequests]
  );

  // --- Handlers ---
  const handleMarkStatus = (staffId, status) => {
    setDraftAttendance((prev) => ({ ...prev, [staffId]: status }));
  };

  const handleMarkAllVisible = (status) => {
    setDraftAttendance((prev) => {
      const updated = { ...prev };
      filteredStaff.forEach((s) => {
        updated[s.id] = status;
      });
      return updated;
    });
  };

  const handleSaveAttendance = () => {
    setSavingAttendance(true);
    setAttendanceDocs((prev) => {
      const exists = prev.
