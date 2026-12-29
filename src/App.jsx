import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  setDoc,
  addDoc,
  updateDoc,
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
  Lock,
  LogOut,
} from 'lucide-react';

// --- Firebase Configuration ---
const firebaseConfig = {
  apiKey: "AIzaSyBfyc-kn9RTSpGegjaTziuOikdPXklihug",
  authDomain: "hindu-college-attendance.firebaseapp.com",
  projectId: "hindu-college-attendance",
  storageBucket: "hindu-college-attendance.firebasestorage.app",
  messagingSenderId: "362742028936",
  appId: "1:362742028936:web:5db7e5ac7aacf5cec8dd3d",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// --- Security & Quota Settings ---
const PRINCIPAL_PIN = '1234'; // <-- Yahan Principal View ka 4-digit PIN badal sakte hain

const DEFAULT_LEAVE_QUOTA = {
  'Casual Leave': 12,
  'Medical Leave': 10,
  'Earned Leave': 15,
  'Station Leave': 5,
  'Half Day': 6,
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
  { id: 'staff-1', empId: '101', name: 'Dr. J. P. Singh', designation: 'Professor & HOD', department: 'Teaching', staffType: 'Permanent', subject: 'Commerce' },
  { id: 'staff-2', empId: '102', name: 'Prof. Sanjay Khanna', designation: 'Associate Professor', department: 'Teaching', staffType: 'Permanent', subject: 'Economics' },
  { id: 'staff-3', empId: '103', name: 'Ritu Jaitley', designation: 'Assistant Professor', department: 'Teaching', staffType: 'Permanent', subject: 'English Literature' },
  { id: 'staff-4', empId: '104', name: 'Dr. Meenakshi Sharma', designation: 'Associate Professor', department: 'Teaching', staffType: 'Permanent', subject: 'Computer Science' },
  { id: 'staff-5', empId: '105', name: 'Lalit Sharma', designation: 'Office Superintendent', department: 'Admin', staffType: 'Permanent', subject: 'Administration' },
  { id: 'staff-6', empId: '106', name: 'Joginder Sharma', designation: 'Senior Clerk', department: 'Non-Teaching', staffType: 'Permanent', subject: 'Accounts' },
  { id: 'staff-7', empId: '107', name: 'Harpreet Kaur', designation: 'Lab Assistant', department: 'Lab Staff', staffType: 'Permanent', subject: 'Physics Lab' },
  { id: 'staff-8', empId: '108', name: 'Rajesh Verma', designation: 'Lab Technician', department: 'Lab Staff', staffType: 'Contractual', subject: 'Chemistry Lab' },
  { id: 'staff-9', empId: '109', name: 'Sunita Rani', designation: 'Library Restorer', department: 'Non-Teaching', staffType: 'Permanent', subject: 'Central Library' },
  { id: 'staff-10', empId: '110', name: 'Vikramjit Singh', designation: 'Data Entry Operator', department: 'Admin', staffType: 'Contractual', subject: 'Principal Office' },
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
  const [role, setRole] = useState('operator');
  const [operatorTab, setOperatorTab] = useState('attendance');
  const [selectedDate, setSelectedDate] = useState(getTodayString());

  // Live Firestore State
  const [staffList, setStaffList] = useState([]);
  const [attendanceDocs, setAttendanceDocs] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  // Principal PIN Lock State
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Employee Login State
  const [empIdInput, setEmpIdInput] = useState('');
  const [loggedInEmployee, setLoggedInEmployee] = useState(null);
  const [empLoginError, setEmpLoginError] = useState('');
  const [empLeaveForm, setEmpLeaveForm] = useState({
    leaveType: 'Casual Leave',
    startDate: getTodayString(),
    endDate: getTodayString(),
    reason: '',
  });
  const [submittingEmpLeave, setSubmittingEmpLeave] = useState(false);

  // Local UI State
  const [draftAttendance, setDraftAttendance] = useState({});
  const [deptFilter, setDeptFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [principalStatusFilter, setPrincipalStatusFilter] = useState('All');
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [remarksMap, setRemarksMap] = useState({});

  const [leaveForm, setLeaveForm] = useState({
    staffId: '',
    leaveType: 'Casual Leave',
    startDate: getTodayString(),
    endDate: getTodayString(),
    reason: '',
  });
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const [staffForm, setStaffForm] = useState({
    empId: '',
    name: '',
    designation: '',
    department: 'Teaching',
    staffType: 'Permanent',
    subject: '',
  });
  const [submittingStaff, setSubmittingStaff] = useState(false);

  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // Real-time Listeners (Firestore)
  useEffect(() => {
    const unsubStaff = onSnapshot(collection(db, 'staff'), async (snapshot) => {
      if (snapshot.empty) {
        for (const s of SEED_STAFF) {
          await setDoc(doc(db, 'staff', s.id), s);
        }
      } else {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        setStaffList(list);
      }
      setLoading(false);
    });

    const unsubAttendance = onSnapshot(collection(db, 'attendance'), (snapshot) => {
      const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      setAttendanceDocs(docs);
    });

    const unsubLeaves = onSnapshot(collection(db, 'leaves'), (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setLeaveRequests(list);
    });

    return () => {
      unsubStaff();
      unsubAttendance();
      unsubLeaves();
    };
  }, []);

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
        (s.empId || '').toLowerCase().includes(q) ||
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

  // Employee Leave Balance & History
  const myLeaveBalance = useMemo(() => {
    const balance = {};
    Object.keys(DEFAULT_LEAVE_QUOTA).forEach((type) => {
      balance[type] = {
        total: DEFAULT_LEAVE_QUOTA[type],
        used: 0,
        remaining: DEFAULT_LEAVE_QUOTA[type],
      };
    });

    if (!loggedInEmployee) return balance;

    leaveRequests.forEach((l) => {
      if (l.staffId === loggedInEmployee.id && l.status === 'Approved') {
        const start = new Date(l.startDate + 'T00:00:00');
        const end = new Date(l.endDate + 'T00:00:00');
        const diffDays = Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1);
        if (balance[l.leaveType]) {
          balance[l.leaveType].used += diffDays;
          balance[l.leaveType].remaining = Math.max(
            0,
            balance[l.leaveType].total - balance[l.leaveType].used
          );
        }
      }
    });
    return balance;
  }, [leaveRequests, loggedInEmployee]);

  const myLeaveHistory = useMemo(() => {
    if (!loggedInEmployee) return [];
    return leaveRequests.filter((l) => l.staffId === loggedInEmployee.id);
  }, [leaveRequests, loggedInEmployee]);

  // --- Principal PIN Handlers ---
  const handleOpenPrincipal = () => {
    if (role === 'principal') return;
    setPinInput('');
    setPinError('');
    setShowPinModal(true);
  };

  const handleVerifyPin = (e) => {
    e.preventDefault();
    if (pinInput === PRINCIPAL_PIN) {
      setShowPinModal(false);
      setPinInput('');
      setPinError('');
      setRole('principal');
    } else {
      setPinError('Incorrect PIN. Please try again.');
    }
  };

  // --- Employee Login & Leave Handlers ---
  const handleEmployeeLogin = (e) => {
    e.preventDefault();
    const code = empIdInput.trim().toUpperCase();
    const found = staffList.find(
      (s) => String(s.empId || s.id).trim().toUpperCase() === code
    );
    if (found) {
      setLoggedInEmployee(found);
      setEmpLoginError('');
      setEmpIdInput('');
    } else {
      setEmpLoginError('Invalid Employee ID. Please check with office.');
    }
  };

  const handleEmployeeLogout = () => {
    setLoggedInEmployee(null);
    setEmpIdInput('');
    setEmpLoginError('');
  };

  const handleEmpSubmitLeave = async (e) => {
    e.preventDefault();
    if (!loggedInEmployee || !empLeaveForm.reason.trim()) {
      showToast('Please enter a reason for leave.', 'error');
      return;
    }
    setSubmittingEmpLeave(true);
    try {
      await addDoc(collection(db, 'leaves'), {
        staffId: loggedInEmployee.id,
        staffName: loggedInEmployee.name,
        designation: loggedInEmployee.designation || '',
        department: loggedInEmployee.department || '',
        leaveType: empLeaveForm.leaveType,
        startDate: empLeaveForm.startDate,
        endDate: empLeaveForm.endDate,
        reason: empLeaveForm.reason.trim(),
        status: 'Pending',
        remarks: '',
        createdAt: new Date().toISOString(),
      });
      setEmpLeaveForm({
        leaveType: 'Casual Leave',
        startDate: selectedDate,
        endDate: selectedDate,
        reason: '',
      });
      showToast('Leave request sent live to Principal!', 'success');
    } catch (err) {
      showToast('Error submitting leave request.', 'error');
    }
    setSubmittingEmpLeave(false);
  };

  // --- Existing Handlers (Save to Firestore) ---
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
    setSavingAttendance(true);
    try {
      await setDoc(doc(db, 'attendance', selectedDate), {
        date: selectedDate,
        records: { ...draftAttendance },
        updatedAt: new Date().toISOString(),
        updatedBy: 'Data Feeder',
      });
      showToast(`Attendance synced live for ${selectedDate}!`, 'success');
    } catch (err) {
      showToast('Error saving attendance. Check Firestore rules.', 'error');
    }
    setSavingAttendance(false);
  };

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    if (!leaveForm.staffId || !leaveForm.reason.trim()) {
      showToast('Please select a staff member and provide a reason.', 'error');
      return;
    }
    setSubmittingLeave(true);
    try {
      const member = staffList.find((s) => s.id === leaveForm.staffId);
      await addDoc(collection(db, 'leaves'), {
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
      showToast('Leave request sent live to Principal!', 'success');
      setOperatorTab('tracker');
    } catch (err) {
      showToast('Error submitting leave request.', 'error');
    }
    setSubmittingLeave(false);
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    if (!staffForm.empId.trim() || !staffForm.name.trim() || !staffForm.designation.trim()) {
      showToast('Please enter Employee ID, name, and designation.', 'error');
      return;
    }
    const duplicate = staffList.find(
      (s) => String(s.empId || '').trim().toUpperCase() === staffForm.empId.trim().toUpperCase()
    );
    if (duplicate) {
      showToast('This Employee ID is already assigned to another staff member.', 'error');
      return;
    }
    setSubmittingStaff(true);
    try {
      const id = `staff-${Date.now()}`;
      await setDoc(doc(db, 'staff', id), {
        id,
        empId: staffForm.empId.trim().toUpperCase(),
        name: staffForm.name.trim(),
        designation: staffForm.designation.trim(),
        department: staffForm.department,
        staffType: staffForm.staffType,
        subject: staffForm.subject.trim() || staffForm.department,
        createdAt: new Date().toISOString(),
      });
      setStaffForm({
        empId: '',
        name: '',
        designation: '',
        department: 'Teaching',
        staffType: 'Permanent',
        subject: '',
      });
      showToast('Staff member added & synced to all devices!', 'success');
    } catch (err) {
      showToast('Error adding staff member.', 'error');
    }
    setSubmittingStaff(false);
  };

  const handleLeaveDecision = async (leave, decision) => {
    const remarks = (remarksMap[leave.id] || '').trim();
