import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  onSnapshot,
  writeBatch,
} from 'firebase/firestore';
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
  GraduationCap,
} from 'lucide-react';

// --- Firebase Initialization (Mandatory Pattern) ---
const firebaseConfig = JSON.parse(__firebase_config);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'hindu-college-amritsar';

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
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  // Navigation & Roles
  const [role, setRole] = useState('operator'); // 'operator' | 'principal'
  const [operatorTab, setOperatorTab] = useState('attendance'); // 'attendance' | 'leave' | 'directory' | 'tracker'
  const [selectedDate, setSelectedDate] = useState(getTodayString());

  // Firestore synced state
  const [staffList, setStaffList] = useState([]);
  const [attendanceDocs, setAttendanceDocs] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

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

  // Toast notification state (replaces alert/confirm)
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // --- 1. One-time Firebase Auth Initialization ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Auth error:', err);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // --- 2. Real-time Firestore Subscriptions & Auto-Seeding ---
  useEffect(() => {
    if (!user) return;

    const staffCol = collection(db, 'artifacts', appId, 'public', 'data', 'staff');
    const attendanceCol = collection(db, 'artifacts', appId, 'public', 'data', 'attendance');
    const leavesCol = collection(db, 'artifacts', appId, 'public', 'data', 'leaves');

    let seededOnce = false;

    const unsubStaff = onSnapshot(
      staffCol,
      async (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (items.length === 0 && !seededOnce) {
          seededOnce = true;
          try {
            const batch = writeBatch(db);
            SEED_STAFF.forEach((s) => {
              const ref = doc(db, 'artifacts', appId, 'public', 'data', 'staff', s.id);
              batch.set(ref, s);
            });
            const today = getTodayString();
            const initialRecords = {};
            SEED_STAFF.forEach((s) => {
              if (s.id === 'staff-2' || s.id === 'staff-6') {
                initialRecords[s.id] = 'On Leave';
              } else if (s.id === 'staff-8') {
                initialRecords[s.id] = 'Half Day';
              } else {
                initialRecords[s.id] = 'Present';
              }
            });
            const attRef = doc(db, 'artifacts', appId, 'public', 'data', 'attendance', today);
            batch.set(attRef, {
              date: today,
              records: initialRecords,
              updatedAt: new Date().toISOString(),
            });
            buildSeedLeaves(today).forEach((l) => {
              const lRef = doc(db, 'artifacts', appId, 'public', 'data', 'leaves', l.id);
              batch.set(lRef, l);
            });
            await batch.commit();
          } catch (seedErr) {
            console.error('Seed error:', seedErr);
          }
        } else {
          items.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
          setStaffList(items);
          setLoadingData(false);
        }
      },
      (err) => {
        console.error('Staff snapshot error:', err);
        setLoadingData(false);
      }
    );

    const unsubAtt = onSnapshot(
      attendanceCol,
      (snap) => {
        const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setAttendanceDocs(docs);
      },
      (err) => console.error('Attendance snapshot error:', err)
    );

    const unsubLeaves = onSnapshot(
      leavesCol,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setLeaveRequests(items);
      },
      (err) => console.error('Leaves snapshot error:', err)
    );

    return () => {
      unsubStaff();
      unsubAtt();
      unsubLeaves();
    };
  }, [user]);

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

  const handleSaveAttendance = async () => {
    if (!user) return;
    setSavingAttendance(true);
    try {
      const ref = doc(db, 'artifacts', appId, 'public', 'data', 'attendance', selectedDate);
      await setDoc(ref, {
        date: selectedDate,
        records: draftAttendance,
        updatedAt: new Date().toISOString(),
        updatedBy: 'Data Feeder',
      });
      showToast(`Attendance saved for ${selectedDate}!`, 'success');
    } catch (err) {
      console.error('Save attendance error:', err);
      showToast('Failed to save attendance. Please try again.', 'error');
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    if (!user || !leaveForm.staffId || !leaveForm.reason.trim()) {
      showToast('Please select a staff member and provide a reason.', 'error');
      return;
    }
    setSubmittingLeave(true);
    try {
      const member = staffList.find((s) => s.id === leaveForm.staffId);
      const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'leaves');
      await addDoc(colRef, {
        staffId: leaveForm.staffId,
        staffName: member?.name || 'Unknown',
        designation: member?.designation || '',
        department: member?.department || '',
        leaveType: leaveForm.leaveType,
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        reason: leaveForm.reason.trim(),
        status: 'Pending',
        remarks: '',
        createdAt: new Date().toISOString(),
      });
      setLeaveForm({
        staffId: '',
        leaveType: 'Casual Leave',
        startDate: selectedDate,
        endDate: selectedDate,
        reason: '',
      });
      showToast('Leave request sent to Principal for approval.', 'success');
      setOperatorTab('tracker');
    } catch (err) {
      console.error('Submit leave error:', err);
      showToast('Failed to submit leave request.', 'error');
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    if (!user || !staffForm.name.trim() || !staffForm.designation.trim()) {
      showToast('Please enter staff name and designation.', 'error');
      return;
    }
    setSubmittingStaff(true);
    try {
      const colRef = collection(db, 'artifacts', appId, 'public', 'data', 'staff');
      await addDoc(colRef, {
        name: staffForm.name.trim(),
        designation: staffForm.designation.trim(),
        department: staffForm.department,
        staffType: staffForm.staffType,
        subject: staffForm.subject.trim() || staffForm.department,
        createdAt: new Date().toISOString(),
      });
      setStaffForm({
        name: '',
        designation: '',
        department: 'Teaching',
        staffType: 'Permanent',
        subject: '',
      });
      showToast('New staff member added to directory.', 'success');
    } catch (err) {
      console.error('Add staff error:', err);
      showToast('Failed to add staff member.', 'error');
    } finally {
      setSubmittingStaff(false);
    }
  };

  const handleLeaveDecision = async (leave, decision) => {
    if (!user) return;
    const remarks = (remarksMap[leave.id] || '').trim();
    try {
      const ref = doc(db, 'artifacts', appId, 'public', 'data', 'leaves', leave.id);
      await updateDoc(ref, {
        status: decision,
        remarks:
          remarks ||
          (decision === 'Approved'
            ? 'Approved by Principal.'
            : 'Disapproved by Principal.'),
        decidedAt: new Date().toISOString(),
        decidedBy: 'Dr. Rakesh Kumar (Principal)',
      });
      // If approved and leave covers selected date, auto-mark On Leave in attendance
      if (
        decision === 'Approved' &&
        leave.startDate <= selectedDate &&
        leave.endDate >= selectedDate
      ) {
        const updatedRecords = {
          ...savedDayRecords,
          ...draftAttendance,
          [leave.staffId]: leave.leaveType === 'Half Day' ? 'Half Day' : 'On Leave',
        };
        const attRef = doc(db, 'artifacts', appId, 'public', 'data', 'attendance', selectedDate);
        await setDoc(attRef, {
          date: selectedDate,
          records: updatedRecords,
          updatedAt: new Date().toISOString(),
        });
      }
      showToast(
        `Leave ${decision.toLowerCase()} for ${leave.staffName}.`,
        decision === 'Approved' ? 'success' : 'error'
      );
    } catch (err) {
      console.error('Leave decision error:', err);
      showToast('Could not update leave status.', 'error');
    }
  };

  const handleExportCSV = () => {
    const headers = ['Date', 'Staff Name', 'Designation', 'Department', 'Staff Type', 'Status'];
    const rows = staffList.map((s) => {
      const status = savedDayRecords[s.id] || draftAttendance[s.id] || 'Present';
      return [
        selectedDate,
        `"${s.name}"`,
        `"${s.designation}"`,
        s.department,
        s.staffType || 'Permanent',
        status,
      ].join(',');
    });
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Hindu_College_Amritsar_Attendance_${selectedDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('CSV Report downloaded successfully!', 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  if (!authReady || loadingData) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-[#0F2547]">
        <div className="w-12 h-12 border-4 border-[#0F2547] border-t-[#C59B27] rounded-full animate-spin mb-4" />
        <p className="text-sm font-semibold tracking-wide uppercase">
          Loading Hindu College, Amritsar Portal...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-800 font-sans">
      {/* Custom Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-xl border text-sm font-medium transition-all print:hidden ${
            toast.type === 'error'
              ? 'bg-rose-900 text-white border-rose-700'
              : 'bg-[#0F2547] text-white border-[#C59B27]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#C59B27] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Institutional Header */}
      <header className="bg-[#0F2547] text-white border-b-4 border-[#C59B27] shadow-md print:bg-white print:text-[#0F2547] print:shadow-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            {/* College Emblem & Name */}
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-white/10 border border-[#C59B27]/60 flex items-center justify-center shrink-0">
                <GraduationCap className="w-7 h-7 text-[#C59B27]" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white print:text-[#0F2547]">
                  Hindu College, Amritsar
                </h1>
                <p className="text-xs text-[#E8D5A3] font-medium print:text-slate-600">
                  Daily Staff Attendance & Leave Management System
                </p>
              </div>
            </div>

            {/* Role Switcher */}
            <div className="flex items-center bg-[#091830] p-1 rounded-xl border border-white/10 self-start md:self-auto print:hidden">
              <button
                onClick={() => setRole('operator')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  role === 'operator'
                    ? 'bg-[#C59B27] text-[#0F2547] shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <UserCog className="w-4 h-4" />
                <span>Data Feeder</span>
              </button>
              <button
                onClick={() => setRole('principal')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  role === 'principal'
                    ? 'bg-[#C59B27] text-[#0F2547] shadow-sm'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Principal View</span>
                {kpiStats.pendingLeaves > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-600 text-white">
                    {kpiStats.pendingLeaves}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Global Date Bar */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[#0F2547]/5 text-[#0F2547]">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                {role === 'principal'
                  ? 'Principal Dashboard — Dr. Rakesh Kumar'
                  : 'Operator / Data Feeder Console'}
              </p>
              <p className="text-sm font-bold text-[#0F2547]">
                Date: {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <label htmlFor="datePicker" className="text-xs font-semibold text-slate-600">
              Change Date:
            </label>
            <input
              id="datePicker"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2547] bg-slate-50"
            />
          </div>
        </div>

        {/* ============================================================ */}
        {/* 1. OPERATOR / DATA FEEDER VIEW                               */}
        {/* ============================================================ */}
        {role === 'operator' && (
          <div className="space-y-5">
            {/* Operator Sub-Navigation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 print:hidden">
              {[
                { id: 'attendance', label: 'Daily Attendance', icon: ClipboardList },
                { id: 'leave', label: 'Add Leave Entry', icon: FileText },
                { id: 'tracker', label: 'Leave Status Tracker', icon: Clock },
                { id: 'directory', label: 'Manage Staff', icon: UserPlus },
              ].map((t) => {
                const Icon = t.icon;
                const active = operatorTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setOperatorTab(t.id)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0F2547] text-white shadow-sm'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* --- TAB A: Daily Attendance Sheet --- */}
            {operatorTab === 'attendance' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-slate-50/60">
                  <div className="flex flex-wrap items-center gap-2">
                    {DEPARTMENTS.map((dept) => (
                      <button
                        key={dept}
                        onClick={() => setDeptFilter(dept)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          deptFilter === dept
                            ? 'bg-[#0F2547] text-white'
                            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {dept}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search staff..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                      />
                    </div>
                    <button
                      onClick={() => handleMarkAllVisible('Present')}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                    >
                      Mark All Present
                    </button>
                    <button
                      onClick={handleSaveAttendance}
                      disabled={savingAttendance}
                      className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-semibold rounded-lg bg-[#0F2547] text-white hover:bg-[#163461] shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      <Save className="w-4 h-4 text-[#C59B27]" />
                      {savingAttendance ? 'Saving...' : 'Save Attendance'}
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4 font-semibold">Staff Member</th>
                        <th className="py-3 px-4 font-semibold">Department</th>
                        <th className="py-3 px-4 font-semibold text-right">Mark Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStaff.map((staff) => {
                        const current = draftAttendance[staff.id] || 'Present';
                        return (
                          <tr key={staff.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-sm text-[#0F2547]">
                                {staff.name}
                              </div>
                              <div className="text-xs text-slate-500">
                                {staff.designation}
                                {staff.subject ? ` • ${staff.subject}` : ''}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <DeptBadge dept={staff.department} />
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                {ATTENDANCE_STATUSES.map((st) => {
                                  const active = current === st;
                                  let activeClass = 'bg-[#0F2547] text-white border-[#0F2547]';
                                  if (st === 'Present')
                                    activeClass = 'bg-emerald-600 text-white border-emerald-600';
                                  if (st === 'On Leave')
                                    activeClass = 'bg-amber-500 text-white border-amber-500';
                                  if (st === 'Absent')
                                    activeClass = 'bg-rose-600 text-white border-rose-600';
                                  if (st === 'Half Day')
                                    activeClass = 'bg-sky-600 text-white border-sky-600';

                                  return (
                                    <button
                                      key={st}
                                      onClick={() => handleMarkStatus(staff.id, st)}
                                      className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-all cursor-pointer ${
                                        active
                                          ? activeClass + ' shadow-sm'
                                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                      }`}
                                    >
                                      {st}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {filteredStaff.length === 0 && (
                        <tr>
                          <td colSpan={3} className="py-10 text-center text-sm text-slate-500">
                            No staff members match your current filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* --- TAB B: Add Leave Entry Form --- */}
            {operatorTab === 'leave' && (
              <div className="max-w-2xl bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                <h2 className="text-lg font-bold text-[#0F2547] mb-1">
                  Submit Staff Leave Entry
                </h2>
                <p className="text-xs text-slate-500 mb-5">
                  Entries submitted here are immediately sent to Dr. Rakesh Kumar (Principal) for approval.
                </p>
                <form onSubmit={handleSubmitLeave} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Select Staff Member *
                    </label>
                    <select
                      required
                      value={leaveForm.staffId}
                      onChange={(e) => setLeaveForm({ ...leaveForm, staffId: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                    >
                      <option value="">-- Choose Staff Member --</option>
                      {staffList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.designation} - {s.department})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Leave Type *
                      </label>
                      <select
                        value={leaveForm.leaveType}
                        onChange={(e) =>
                          setLeaveForm({ ...leaveForm, leaveType: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                      >
                        {LEAVE_TYPES.map((lt) => (
                          <option key={lt} value={lt}>
                            {lt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Start Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={leaveForm.startDate}
                        onChange={(e) =>
                          setLeaveForm({ ...leaveForm, startDate: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        End Date *
                      </label>
                      <input
                        type="date"
                        required
                        min={leaveForm.startDate}
                        value={leaveForm.endDate}
                        onChange={(e) =>
                          setLeaveForm({ ...leaveForm, endDate: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reason / Application Summary *
                    </label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Enter reason for leave..."
                      value={leaveForm.reason}
                      onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingLeave}
                    className="w-full sm:w-auto px-6 py-2.5 bg-[#0F2547] text-white text-sm font-semibold rounded-lg hover:bg-[#163461] shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {submittingLeave ? 'Submitting...' : 'Submit to Principal Queue'}
                  </button>
                </form>
              </div>
            )}

            {/* --- TAB C: Leave Status Tracker --- */}
            {operatorTab === 'tracker' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50/60">
                  <h2 className="text-base font-bold text-[#0F2547]">Leave Status Tracker</h2>
                  <p className="text-xs text-slate-500">
                    Real-time view of all submitted leave entries and Principal remarks.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                        <th className="py-3 px-4 font-semibold">Staff Member</th>
                        <th className="py-3 px-4 font-semibold">Leave Details</th>
                        <th className="py-3 px-4 font-semibold">Reason</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold">Principal Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {leaveRequests.map((l) => (
                        <tr key={l.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-sm text-[#0F2547]">
                              {l.staffName}
                            </div>
                            <div className="text-xs text-slate-500">{l.department}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-xs font-semibold text-slate-800">
                              {l.leaveType}
                            </div>
                            <div className="text-xs text-slate-500">
                              {l.startDate}
                              {l.endDate !== l.startDate ? ` to ${l.endDate}` : ''}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">
                            {l.reason}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={l.status} />
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600 italic">
                            {l.remarks || 'Awaiting review'}
                          </td>
                        </tr>
                      ))}
                      {leaveRequests.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                            No leave entries submitted yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* --- TAB D: Manage Staff Directory --- */}
            {operatorTab === 'directory' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 h-fit">
                  <h2 className="text-base font-bold text-[#0F2547] mb-1">
                    Add New Staff Member
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    Add teaching or non-teaching staff to the college directory.
                  </p>
                  <form onSubmit={handleAddStaff} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Dr. Amit Kumar"
                        value={staffForm.name}
                        onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Designation *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Assistant Professor"
                        value={staffForm.designation}
                        onChange={(e) =>
                          setStaffForm({ ...staffForm, designation: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Department
                        </label>
                        <select
                          value={staffForm.department}
                          onChange={(e) =>
                            setStaffForm({ ...staffForm, department: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                        >
                          {DEPARTMENTS.filter((d) => d !== 'All').map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Staff Type
                        </label>
                        <select
                          value={staffForm.staffType}
                          onChange={(e) =>
                            setStaffForm({ ...staffForm, staffType: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                        >
                          <option value="Permanent">Permanent</option>
                          <option value="Contractual">Contractual</option>
                          <option value="Ad-hoc">Ad-hoc</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Subject / Section
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Mathematics / Accounts"
                        value={staffForm.subject}
                        onChange={(e) =>
                          setStaffForm({ ...staffForm, subject: e.target.value })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingStaff}
                      className="w-full flex items-center justify-center gap-2 py-2.5 bg-[#0F2547] text-white text-sm font-semibold rounded-lg hover:bg-[#163461] cursor-pointer disabled:opacity-60"
                    >
                      <Plus className="w-4 h-4 text-[#C59B27]" />
                      {submittingStaff ? 'Adding...' : 'Add to Directory'}
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-4 border-b border-slate-200 bg-slate-50/60 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#0F2547]">
                      Staff Directory ({staffList.length})
                    </h3>
                  </div>
                  <div className="overflow-x-auto max-h-[460px]">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-slate-50">
                        <tr className="text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                          <th className="py-2.5 px-4 font-semibold">Name</th>
                          <th className="py-2.5 px-4 font-semibold">Designation</th>
                          <th className="py-2.5 px-4 font-semibold">Department</th>
                          <th className="py-2.5 px-4 font-semibold">Type</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {staffList.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-4 font-semibold text-[#0F2547]">
                              {s.name}
                            </td>
                            <td className="py-2.5 px-4 text-slate-600 text-xs">
                              {s.designation}
                            </td>
                            <td className="py-2.5 px-4">
                              <DeptBadge dept={s.department} />
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-500">
                              {s.staffType || 'Permanent'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* 2. PRINCIPAL DASHBOARD (Dr. Rakesh Kumar)                    */}
        {/* ============================================================ */}
        {role === 'principal' && (
          <div className="space-y-6">
            {/* Top Summary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-slate-500 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Total Staff
                  </span>
                  <Users className="w-4 h-4 text-[#0F2547]" />
                </div>
                <div className="text-2xl font-bold text-[#0F2547]">{kpiStats.total}</div>
              </div>

              <div className="bg-white rounded-xl border border-emerald-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-emerald-700 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Present Today
                  </span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl font-bold text-emerald-700">{kpiStats.present}</div>
              </div>

              <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-amber-800 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    On Leave
                  </span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <div className="text-2xl font-bold text-amber-700">{kpiStats.onLeave}</div>
              </div>

              <div className="bg-white rounded-xl border border-rose-200 p-4 shadow-sm">
                <div className="flex items-center justify-between text-rose-700 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Absent / Half
                  </span>
                  <XCircle className="w-4 h-4 text-rose-600" />
                </div>
                <div className="text-2xl font-bold text-rose-700">
                  {kpiStats.absent + kpiStats.halfDay}
                </div>
              </div>

              <div className="col-span-2 lg:col-span-1 bg-[#0F2547] text-white rounded-xl border border-[#C59B27] p-4 shadow-sm">
                <div className="flex items-center justify-between text-[#E8D5A3] mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Pending Leaves
                  </span>
                  <AlertCircle className="w-4 h-4 text-[#C59B27]" />
                </div>
                <div className="text-2xl font-bold text-white">{kpiStats.pendingLeaves}</div>
              </div>
            </div>

            {/* Pending Leave Approvals Queue */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden print:hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 bg-amber-50/60 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#0F2547]">
                    Pending Leave Approvals Queue ({pendingQueue.length})
                  </h2>
                  <p className="text-xs text-slate-600">
                    Review staff leave requests and approve or disapprove with optional remarks.
                  </p>
                </div>
              </div>

              {pendingQueue.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  All leave requests have been reviewed. No pending approvals!
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {pendingQueue.map((leave) => (
                    <div
                      key={leave.id}
                      className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-slate-50/50"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#0F2547] text-sm">
                            {leave.staffName}
                          </span>
                          <DeptBadge dept={leave.department} />
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {leave.leaveType}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {leave.designation} •{' '}
                          <span className="font-semibold text-slate-700">
                            {leave.startDate}
                            {leave.endDate !== leave.startDate ? ` to ${leave.endDate}` : ''}
                          </span>
                        </p>
                        <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                          {leave.reason}
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 lg:w-[400px] shrink-0">
                        <input
                          type="text"
                          placeholder="Optional remarks..."
                          value={remarksMap[leave.id] || ''}
                          onChange={(e) =>
                            setRemarksMap((prev) => ({
                              ...prev,
                              [leave.id]: e.target.value,
                            }))
                          }
                          className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2547]"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleLeaveDecision(leave, 'Approved')}
                            className="flex-1 sm:flex-none flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            Approve
                          </button>
                          <button
                            onClick={() => handleLeaveDecision(leave, 'Disapproved')}
                            className="flex-1 sm:flex-none flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                            Disapprove
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Daily Attendance Overview & Export */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-slate-50/60">
                <div>
                  <h2 className="text-base font-bold text-[#0F2547]">
                    Daily Attendance Overview
                  </h2>
                  <p className="text-xs text-slate-500">
                    Showing staff status for {selectedDate}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search staff..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  <select
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d === 'All' ? 'All Departments' : d}
                      </option>
                    ))}
                  </select>
                  <select
                    value={principalStatusFilter}
                    onChange={(e) => setPrincipalStatusFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="All">All Statuses</option>
                    {ATTENDANCE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleExportCSV}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                  <button
                    onClick={handlePrint}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0F2547] text-white hover:bg-[#163461] cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#C59B27]" />
                    Print Sheet
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                      <th className="py-3 px-4 font-semibold">Staff Member</th>
                      <th className="py-3 px-4 font-semibold">Designation</th>
                      <th className="py-3 px-4 font-semibold">Department</th>
                      <th className="py-3 px-4 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {principalFilteredStaff.map((s) => {
                      const st = savedDayRecords[s.id] || draftAttendance[s.id] || 'Present';
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-semibold text-sm text-[#0F2547]">
                            {s.name}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">{s.designation}</td>
                          <td className="py-3 px-4">
                            <DeptBadge dept={s.department} />
                          </td>
                          <td className="py-3 px-4 text-right">
                            <StatusBadge status={st} />
                          </td>
                        </tr>
                      );
                    })}
                    {principalFilteredStaff.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-10 text-center text-sm text-slate-500">
                          No records match the selected filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 text-center text-xs text-slate-500 print:hidden">
        <div className="flex items-center justify-center gap-1.5">
          <Building2 className="w-3.5 h-3.5 text-[#C59B27]" />
          <span>Hindu College, Amritsar • Institutional Attendance & Leave Portal</span>
        </div>
      </footer>
    </div>
  );
}
